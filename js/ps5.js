import { internetteAra } from "./internet.js?v=8.84.0";
import { state, saveLocal, todayISO, escapeHtml, uzunTarih } from "./state.js?v=8.84.0";
import { pushPersonalToCloud } from "./firebase.js?v=8.84.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.84.0";
import { showToast, odakKoruyarak, fetchWithTimeout, sadeYazi } from "./ui.js?v=8.84.0";

let currentPs5Tab = "takip"; // "takip" | "firsat" | "oner"
let ps5DealsData = { updatedAt: null, source: "PlayStation Store TR", deals: [] };
let ps5OwnedData = { profile: "AlperenARS", updatedAt: null, games: [] };
let ps5DealsLoaded = false;
let ps5DealsLoading = false;
let ps5DealFilter = "Tümü"; // "Tümü" | "yeni" | "dip" | "50+" | "500" | "1000"
let ps5DealSearch = "";
let ps5HideAddOns = true;
let ps5ShowIgnoredBox = false;
let ps5ShowOwnedBox = false;
let ps5RecGenre = "Tümü";
let ps5RecPace = "Tümü";
let ps5RecHtml = "";
let onHomeRefresh = () => {};

export function registerPs5Hook(cb) {
  onHomeRefresh = cb;
}

export function isPs5EnabledForProfile() {
  return (state.config.profile || "alperen") === "alperen";
}

function ensurePs5State() {
  if (!state.ps5 || typeof state.ps5 !== "object") state.ps5 = { games: [], ignored: [], releases: [] };
  if (!Array.isArray(state.ps5.games)) state.ps5.games = [];
  if (!Array.isArray(state.ps5.ignored)) state.ps5.ignored = [];
  if (!Array.isArray(state.ps5.releases)) state.ps5.releases = [];
  if (!Array.isArray(state.ps5.oynanan)) state.ps5.oynanan = [];
  return state.ps5;
}

function normTitle(s) {
  return String(s || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[™®:–—\-'"!?.,()&+/]/g, " ")
    .replace(/\b(ps5|ps4|edition|standard|deluxe|ultimate|complete|gold|digital|definitive|remastered|remake|director s cut|directors cut|game of the year|goty|bundle|cross gen|crossgen|ps4 ps5)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function titlesMatchSmart(ownedOrIgnoredName, dealName) {
  const a = normTitle(ownedOrIgnoredName);
  const b = normTitle(dealName);
  if (!a || !b) return false;
  if (a === b) return true;
  // Prevent "mafia" matching "mafia ii" or "mafia 2" or "batman arkham city" matching "arkham knight"
  const seqRe = /\b(ii|iii|iv|v|vi|2|3|4|5|6|part 2|part ii)\b/g;
  const seqA = (a.match(seqRe) || []).join(" ");
  const seqB = (b.match(seqRe) || []).join(" ");
  if (seqA !== seqB) return false;
  if (b.startsWith(a + " ") || a.startsWith(b + " ")) return true;
  return false;
}

function getAllOwnedTitles() {
  const ps = ensurePs5State();
  const manualOwned = ps.games.filter(g => g.owned).map(g => g.name);
  const fileOwned = Array.isArray(ps5OwnedData.games) ? ps5OwnedData.games : [];
  const seen = new Set();
  const out = [];
  [...manualOwned, ...fileOwned].forEach(name => {
    const k = normTitle(name);
    if (k && !seen.has(k)) {
      seen.add(k);
      out.push(name);
    }
  });
  return out;
}

function isDealOwned(dealName, ownedList) {
  return ownedList.some(o => titlesMatchSmart(o, dealName));
}

function isDealIgnored(dealName, ignoredList) {
  return ignoredList.some(ig => titlesMatchSmart(ig, dealName));
}

function isDealAddOn(d) {
  if (d.isAddOn) return true;
  const low = String(d.name || "").toLowerCase();
  return /\b(dlc|add-on|season pass|expansion pass|soundtrack|artbook|art book|coin|points|credits|currency|vc|fc points|cod points|upgrade pack|starter pack|costume|skin pack|outfit|weapon pack|eklenti|paket|avatar)\b/i.test(low);
}

function matchDealForGame(gameName, deals) {
  const target = normTitle(gameName);
  if (!target || !Array.isArray(deals) || !deals.length) return null;
  let best = null;
  let bestScore = 0;
  const tWords = target.split(" ").filter(w => w.length > 1);
  for (const d of deals) {
    if (titlesMatchSmart(gameName, d.name)) return d;
    const dn = normTitle(d.name);
    if (!dn) continue;
    if (tWords.length) {
      const hits = tWords.filter(w => dn.includes(w)).length;
      const ratio = hits / tWords.length;
      if (ratio >= 0.8 && ratio > bestScore) {
        bestScore = ratio;
        best = d;
      }
    }
  }
  return best;
}

// En düşük fiyat ancak daha önce daha pahalı görülmüşse bir şey söyler; fiyatı hiç değişmemiş oyun dip sayılmaz.
const fiyatlar = (d) => (Array.isArray(d.priceHistory) ? d.priceHistory.map(Number).filter(n => n > 0) : []);
export const gercekDip = (d) => { const l = fiyatlar(d), p = Number(d.discountedPrice) || 0; return p > 0 && l.some(x => x > p) && p <= Math.min(...l, Number(d.lowestPrice) || Infinity); };
function renderPriceSparkline(d) {
  const gun = fiyatlar(d);
  if (gun.length < 2 || new Set(gun).size < 2) return gun.length > 6 ? `<span class="muted" style="font-size:10px;flex-shrink:0;max-width:74px;text-align:right;">Fiyatı ${gun.length} gündür aynı</span>` : "";
  const pts = gun;
  const w = 78, h = 24, pad = 3;
  const min = Math.min(...pts, Number(d.lowestPrice) || Infinity);
  const max = Math.max(...pts, Number(d.basePrice) || 0);
  const span = (max - min) || 1;
  const coords = pts.map((v, i) => {
    const x = pad + (i / Math.max(1, pts.length - 1)) * (w - pad * 2);
    const y = (h - pad) - ((v - min) / span) * (h - pad * 2);
    return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  });
  const poly = coords.map(c => `${c[0]},${c[1]}`).join(" ");
  const last = coords[coords.length - 1];
  const isAtl = gercekDip(d);
  const stroke = isAtl ? "#10b981" : "#38bdf8";
  const area = `${coords[0][0]},${h - pad} ${poly} ${last[0]},${h - pad}`;
  const lowTxt = d.lowestPrice != null ? `Dip: ${Math.round(d.lowestPrice).toLocaleString("tr-TR")} ₺` : "";
  return `
    <div style="display:flex;flex-direction:column;align-items:flex-end;flex-shrink:0;">
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="overflow:visible;">
        <polygon points="${area}" fill="${stroke}" fill-opacity="0.14" />
        <polyline fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />
        <circle cx="${last[0]}" cy="${last[1]}" r="2.6" fill="${stroke}" />
      </svg>
      <span style="font-size:10px;color:${isAtl ? "#6ee7b7" : "var(--muted)"};margin-top:1px;">${isAtl ? "🏆 En düşüğü" : escapeHtml(lowTxt)}</span>
    </div>`;
}

function getDealEndBadge(d) {
  if (!d.dealEndsAt) return "";
  try {
    const diffMs = new Date(d.dealEndsAt).getTime() - Date.now();
    if (Number.isNaN(diffMs) || diffMs <= 0) return "";
    const days = Math.ceil(diffMs / 86400000);
    if (days > 5) return "";
    const cls = days <= 2 ? "rose" : "amber";
    return `<span class="badge ${cls}" style="font-size:10px;">⏳ ${days === 1 ? "Son gün" : `${days} gün`}</span>`;
  } catch {
    return "";
  }
}

// Sahip olunan oyunların serisinden olan, tarihi dipteki ve çok inen oyunlar öne gelir.
const GENEL_SOZ = new Set(["game", "games", "world", "star", "super", "dead", "dark", "last", "legend", "legends", "marvel", "marvels", "tales", "shadow", "metal", "black", "great", "between"]);
function sanaGoreBes(deals, sahip) {
  const kok = (ad) => { const l = normTitle(ad).split(" ").filter(x => !/^(the|a|an|of|s|\d+)$/.test(x)); return GENEL_SOZ.has(l[0]) ? l.slice(0, 2).join(" ") : l[0] || ""; };
  const seriler = new Map(sahip.map(o => [kok(o), o]).filter(([k]) => k.length > 3));
  return deals.map(d => {
    const seri = seriler.get(kok(d.name)), p = (seri ? 4 : 0) + (gercekDip(d) ? 1.5 : 0) + Math.min(1, (d.discountPct || 0) / 100);
    return { d, p, neden: [seri ? `${seri} sende var` : "", gercekDip(d) ? "gördüğüm en düşük fiyatında" : `%${d.discountPct} indirimli`].filter(Boolean).join(", ") };
  }).sort((a, b) => b.p - a.p).slice(0, 5);
}

export async function loadPs5Deals(force = false) {
  if (!isPs5EnabledForProfile()) return;
  if (ps5DealsLoading) return;
  if (ps5DealsLoaded && !force) return;
  ps5DealsLoading = true;
  try {
    const ts = Date.now();
    const [rDeals, rOwned] = await Promise.all([
      fetchWithTimeout(`./data/ps5-prices.json?t=${ts}`, {}, 8000).catch(() => null),
      fetchWithTimeout(`./data/ps5-owned.json?t=${ts}`, {}, 8000).catch(() => null)
    ]);
    if (rDeals && rDeals.ok) {
      const data = await rDeals.json();
      if (data && Array.isArray(data.deals)) {
        ps5DealsData = data;
        ps5DealsLoaded = true;
      }
    }
    if (rOwned && rOwned.ok) {
      const oData = await rOwned.json();
      if (oData && Array.isArray(oData.games)) {
        ps5OwnedData = oData;
      }
    }
  } catch (e) {
    console.warn("PS5 deals load warning:", e);
  } finally {
    ps5DealsLoading = false;
    onHomeRefresh();
    if (document.getElementById("view-ps5") && !document.getElementById("view-ps5").classList.contains("hidden")) {
      renderPs5();
    }
  }
}

export function setPs5Tab(tab) {
  currentPs5Tab = tab;
  ["takip", "firsat", "takvim", "oner"].forEach(t => {
    document.getElementById("ps5Tab-" + t)?.classList.toggle("active", t === tab);
  });
  renderPs5();
  if (!ps5DealsLoaded) loadPs5Deals(false);
}

let tarihAraniyor = false;
// Çıkış tarihini internette arar ve kutuya yazar; kaydetmeden önce kişi görür.
// Cevaptaki ilk kesin gün: "2027-03-19" ya da "19 Mart 2027". Yalnız ay ya da yıl varsa boş döner.
const AYLAR = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];
export function tarihBul(metin) {
  const s = String(metin || "").toLocaleLowerCase("tr-TR");
  const m = s.match(new RegExp(`(20\\d{2})-(\\d{2})-(\\d{2})|(\\d{1,2})\\s+(${AYLAR.join("|")})\\s+(20\\d{2})`));
  if (!m) return null;
  return m[1] ? [m[1], m[2], m[3]] : [m[6], String(AYLAR.indexOf(m[5]) + 1).padStart(2, "0"), m[4].padStart(2, "0")];
}

export async function findPs5ReleaseDate() {
  const ad = (document.getElementById("ps5RelName")?.value || "").trim();
  if (!ad || tarihAraniyor) { if (!ad) showToast("Önce oyunun adını yaz.", { type: "error" }); return; }
  const dugme = document.getElementById("ps5RelBul");
  tarihAraniyor = true;
  if (dugme) dugme.textContent = "⏳ Aranıyor...";
  try {
    const r = await internetteAra(`"${ad}" oyununun PlayStation 5 resmî çıkış tarihi nedir? Kesin gün açıklandıysa cevabın ilk satırına yalnız YYYY-MM-DD yaz. Kesin gün yoksa ilk satıra YOK yaz.`, { sorgu: `${ad} PS5 çıkış tarihi` });
    const t = /^\W*yok\b/i.test(r.metin) ? null : tarihBul(r.metin);
    if (!t) { showToast(`${ad} için kesin çıkış günü bulamadım.`, { duration: 4000 }); return; }
    const kutu = document.getElementById("ps5RelDate");
    if (kutu) kutu.value = t.join("-");
    showToast(`${ad}: ${t[2]}.${t[1]}.${t[0]}${r.kaynak?.[0]?.ad ? ` (${r.kaynak[0].ad})` : ""}. Doğruysa ekle.`, { type: "success", duration: 6000 });
  } catch (e) { showToast(e.message || "Tarih bulunamadı.", { type: "error" }); }
  finally { tarihAraniyor = false; const b = document.getElementById("ps5RelBul"); if (b) b.textContent = "🔎 Tarihi bul"; }
}

export function addPs5Release() {
  const name = (document.getElementById("ps5RelName")?.value || "").trim();
  const date = (document.getElementById("ps5RelDate")?.value || "").trim();
  const note = (document.getElementById("ps5RelNote")?.value || "").trim();
  if (!name || !date) {
    showToast("Oyun adı ve çıkış tarihi gerekli.", { type: "error" });
    return;
  }
  const ps = ensurePs5State();
  ps.releases.unshift({ id: Date.now(), name, date, note });
  saveLocal();
  pushPersonalToCloud();
  renderPs5();
  showToast(`📅 "${name}" çıkış takvimine eklendi!`, { type: "success" });
}

export function deletePs5Release(id) {
  const ps = ensurePs5State();
  ps.releases = ps.releases.filter(r => r.id !== id);
  saveLocal();
  pushPersonalToCloud();
  renderPs5();
}

const ADIM = 12;
let gosterilen = ADIM;
export function ps5Daha() { gosterilen += ADIM; renderPs5(); }
export function setPs5DealFilter(f) {
  gosterilen = ADIM;
  ps5DealFilter = f;
  renderPs5();
}

export function setPs5DealSearch(val) {
  gosterilen = ADIM;
  ps5DealSearch = val || "";
  odakKoruyarak(renderPs5);
}

export function togglePs5HideAddOns() {
  ps5HideAddOns = !ps5HideAddOns;
  renderPs5();
}

export function togglePs5IgnoredBox() {
  ps5ShowIgnoredBox = !ps5ShowIgnoredBox;
  renderPs5();
}

export function togglePs5OwnedBox() {
  ps5ShowOwnedBox = !ps5ShowOwnedBox;
  renderPs5();
}

export function setPs5RecGenre(g) {
  ps5RecGenre = g;
  renderPs5();
}

export function setPs5RecPace(p) {
  ps5RecPace = p;
  renderPs5();
}

export function markPs5DealOwned(encodedName) {
  const name = decodeURIComponent(encodedName);
  const ps = ensurePs5State();
  const existing = ps.games.find(g => normTitle(g.name) === normTitle(name));
  const prevOwned = existing ? existing.owned : null;
  if (existing) {
    existing.owned = true;
  } else {
    ps.games.unshift({ id: Date.now(), name, targetPrice: 0, owned: true, note: "" });
  }
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderPs5();
  showToast(`✅ "${name}" kütüphanene eklendi ve fırsatlardan gizlendi`, {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      if (existing) existing.owned = prevOwned;
      else ps.games = ps.games.filter(g => g.name !== name);
      saveLocal();
      pushPersonalToCloud();
      onHomeRefresh();
      renderPs5();
    }
  });
}

export function ignorePs5Deal(encodedName) {
  const name = decodeURIComponent(encodedName);
  const ps = ensurePs5State();
  if (!ps.ignored.some(x => normTitle(x) === normTitle(name))) {
    ps.ignored.unshift(name);
    saveLocal();
    pushPersonalToCloud();
    renderPs5();
    showToast(`🙈 "${name}" gizlendi`, {
      duration: 4500,
      undoLabel: "Geri Al",
      onUndo: () => {
        ps.ignored = ps.ignored.filter(x => x !== name);
        saveLocal();
        pushPersonalToCloud();
        renderPs5();
      }
    });
  }
}

export function unignorePs5Deal(encodedName) {
  const name = decodeURIComponent(encodedName);
  const ps = ensurePs5State();
  ps.ignored = ps.ignored.filter(x => x !== name);
  saveLocal();
  pushPersonalToCloud();
  renderPs5();
  showToast(`👁️ "${name}" tekrar fırsatlara alındı`, { type: "success" });
}

export function bulkAddPs5Owned() {
  const raw = prompt("Kütüphanene eklemek istediğin oyunları virgülle veya alt alta yapıştır:");
  if (!raw || !raw.trim()) return;
  const names = raw.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
  if (!names.length) return;
  const ps = ensurePs5State();
  let added = 0;
  const existingOwned = getAllOwnedTitles();
  names.forEach((name, idx) => {
    if (!isDealOwned(name, existingOwned)) {
      ps.games.unshift({ id: Date.now() + idx, name, targetPrice: 0, owned: true, note: "" });
      existingOwned.push(name);
      added++;
    }
  });
  saveLocal();
  pushPersonalToCloud();
  renderPs5();
  showToast(added ? `✅ ${added} oyun kütüphanene eklendi!` : "Girilen oyunlar zaten kütüphanende.", { type: added ? "success" : "info" });
}

export function addPs5Game() {
  const nameInp = document.getElementById("ps5NameInput");
  const targetInp = document.getElementById("ps5TargetInput");
  const name = (nameInp ? nameInp.value : "").trim();
  const targetPrice = Math.max(0, Math.round(parseFloat(targetInp ? targetInp.value : "") || 0));
  if (!name) return;
  const ps = ensurePs5State();
  if (ps.games.some(g => g.name.toLowerCase() === name.toLowerCase())) {
    showToast(`"${name}" zaten takip listende.`);
    return;
  }
  ps.games.unshift({ id: Date.now(), name, targetPrice, owned: false, note: "" });
  if (nameInp) nameInp.value = "";
  if (targetInp) targetInp.value = "";
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderPs5();
  showToast(`🎮 "${name}" radara eklendi!`, { type: "success" });
}

export function addPs5GameFromDeal(encodedName, currentPrice) {
  const name = decodeURIComponent(encodedName);
  const ps = ensurePs5State();
  if (ps.games.some(g => g.name.toLowerCase() === name.toLowerCase())) {
    showToast(`"${name}" zaten takip listende.`);
    return;
  }
  const suggestedTarget = currentPrice ? Math.round(currentPrice) : 0;
  ps.games.unshift({ id: Date.now(), name, targetPrice: suggestedTarget, owned: false, note: "" });
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderPs5();
  showToast(`🎮 "${name}" takip listene eklendi!`, { type: "success" });
}

export function editPs5Game(id) {
  const ps = ensurePs5State();
  const g = ps.games.find(x => x.id === id);
  if (!g) return;
  const newTarget = prompt(`"${g.name}" için hedef fiyat (₺, 0 = limit yok):`, String(g.targetPrice || 0));
  if (newTarget === null) return;
  const newNote = prompt("Not (isteğe bağlı):", g.note || "");
  if (newNote === null) return;
  g.targetPrice = Math.max(0, Math.round(parseFloat(newTarget) || 0));
  g.note = newNote.trim();
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderPs5();
  showToast("Oyun güncellendi.", { type: "success" });
}

// ---- şu an oynuyorum: ps5.oynanan [{ id, ad, basladi, not, durum: "" | "bitti" | "birakti", bitis }] ----
export const ps5Oynanan = () => (state.ps5?.oynanan || []).filter(o => o?.ad && !o.durum);
const oynaKaydet = () => { saveLocal(); pushPersonalToCloud(); onHomeRefresh(); renderPs5(); };
export function ps5Oyna(ad = document.getElementById("ps5OynaYaz")?.value || "") {
  ad = String(ad).trim().slice(0, 80);
  if (!ad) { showToast("Oyunun adını yaz."); return; }
  const ps = ensurePs5State();
  if (ps5Oynanan().some(o => normTitle(o.ad) === normTitle(ad))) { showToast(`"${ad}" zaten oynadıkların arasında.`); return; }
  ps.oynanan.unshift({ id: Date.now(), ad, basladi: todayISO(), not: "", durum: "" });
  document.activeElement?.blur?.();
  oynaKaydet();
}
export function ps5OynaNot(id) {
  const o = ensurePs5State().oynanan.find(x => x.id === id), y = o ? prompt(`${o.ad}: nerede kaldın?`, o.not || "") : null;
  if (y === null) return;
  o.not = y.trim().slice(0, 160);
  oynaKaydet();
}
export function ps5OynaBitir(id, durum) {
  const o = ensurePs5State().oynanan.find(x => x.id === id);
  if (!o) return;
  Object.assign(o, { durum: durum === "bitti" ? "bitti" : "birakti", bitis: todayISO() });
  oynaKaydet();
  showToast(o.durum === "bitti" ? `🏆 ${o.ad} bitti, eline sağlık.` : `${o.ad} kenara kondu.`, { undoLabel: "Geri Al", onUndo: () => { Object.assign(o, { durum: "", bitis: "" }); oynaKaydet(); } });
}
function oynananHtml(sahip) {
  const l = ps5Oynanan(), biten = (state.ps5.oynanan || []).filter(o => o.durum === "bitti").length;
  const gun = (o) => Math.max(0, Math.round((Date.parse(todayISO()) - Date.parse(o.basladi)) / 86400000));
  return `<div class="card"><div class="row"><div style="font-weight:700;">🎮 Şu an oynuyorum</div>${biten ? `<span class="muted">${biten} oyun bitti</span>` : ""}</div>
    ${l.map(o => `<div class="hd-satir" data-kayit="oyna-${o.id}"><span onclick="ps5OynaNot(${o.id})">${escapeHtml(o.ad)}<small>${gun(o) ? `${gun(o)} gündür` : "Bugün başladın"} • ${o.not ? escapeHtml(o.not) : "Nerede kaldığını yaz"}</small></span><button class="btn btn-sm btn-green" onclick="ps5OynaBitir(${o.id}, 'bitti')">Bitti</button><button class="btn btn-sm btn-ghost" onclick="ps5OynaBitir(${o.id}, 'birakti')">Bıraktım</button></div>`).join("")}
    <div class="row" style="gap:8px;margin-top:10px;"><input id="ps5OynaYaz" list="ps5Sahip" placeholder="${l.length ? "Bir oyun daha" : "Hangi oyundasın?"}" style="margin:0;flex:1;" enterkeyhint="done" onkeydown="if(event.key==='Enter')ps5Oyna()" /><button class="btn btn-sm btn-purple" onclick="ps5Oyna()">Başladım</button></div>
    <datalist id="ps5Sahip">${sahip.map(a => `<option value="${escapeHtml(a)}"></option>`).join("")}</datalist></div>`;
}

export function togglePs5Owned(id) {
  const ps = ensurePs5State();
  const g = ps.games.find(x => x.id === id);
  if (!g) return;
  g.owned = !g.owned;
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderPs5();
  showToast(g.owned ? `✅ "${g.name}" kütüphanene taşındı` : `🎯 "${g.name}" tekrar takibe alındı`, { type: "success" });
}

export function deletePs5Game(id) {
  const ps = ensurePs5State();
  const idx = ps.games.findIndex(x => x.id === id);
  if (idx === -1) return;
  const removed = ps.games.splice(idx, 1)[0];
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderPs5();
  showToast(`"${removed.name}" kaldırıldı.`, {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      ps.games.splice(idx, 0, removed);
      saveLocal();
      pushPersonalToCloud();
      onHomeRefresh();
      renderPs5();
    }
  });
}

// Home Alerts integration (only for Alperen profile)
export function getPs5DealAlerts() {
  if (!isPs5EnabledForProfile()) return [];
  const ps = ensurePs5State();
  const deals = ps5DealsData.deals || [];
  if (!deals.length) return [];
  const alerts = [];
  ps.games.filter(g => !g.owned).forEach(g => {
    const d = matchDealForGame(g.name, deals);
    if (!d) return;
    const hitTarget = g.targetPrice > 0 && d.discountedPrice != null && d.discountedPrice <= g.targetPrice;
    if (hitTarget || d.discountPct >= 40) {
      alerts.push({
        kind: "ps5",
        git: ["ps5", "takip"],
        icon: "🎮",
        title: `${g.name} • ${d.discountedPriceText || (d.discountedPrice + " ₺")}`,
        badge: hitTarget ? `🔥 Hedef! -%${d.discountPct}` : `-%${d.discountPct}`,
        urgent: hitTarget
      });
    }
  });
  const nowD = new Date();
  const todayMid = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate());
  (ps.releases || []).forEach(rel => {
    if (!rel.date) return;
    const t = new Date(rel.date + "T00:00:00");
    if (isNaN(t)) return;
    const diff = Math.round((t - todayMid) / 86400000);
    if (diff >= 0 && diff <= 7) {
      alerts.push({
        kind: "ps5",
        git: ["ps5", "takvim"],
        icon: "🎮",
        title: `PS5 Çıkış: ${rel.name}`,
        badge: diff === 0 ? "BUGÜN ÇIKTI! 🎉" : `${diff} gün kaldı`,
        urgent: diff <= 2,
        sortD: diff
      });
    }
  });
  return alerts;
}

export async function generatePs5Recommendations() {
  const box = document.getElementById("ps5RecBox");
  if (!box) return;
  if (!state.config.geminiKey) {
    box.innerHTML = `<div class="muted">AI oyun önerisi için Ayarlar'dan Gemini API anahtarını ekle.</div>`;
    return;
  }
  const ps = ensurePs5State();
  const ownedAll = getAllOwnedTitles();
  const wanted = ps.games.filter(g => !g.owned).map(g => g.name);
  const ignored = ps.ignored || [];
  const profileGames = Array.isArray(ps5OwnedData.profileGames) ? ps5OwnedData.profileGames : [];
  const topCompleted = profileGames
    .filter(g => g.platinum || (typeof g.progressPct === "number" && g.progressPct >= 60))
    .sort((a, b) => (b.platinum ? 1 : 0) - (a.platinum ? 1 : 0) || (b.progressPct || 0) - (a.progressPct || 0))
    .slice(0, 25)
    .map(g => `${g.title}${g.platinum ? " (Platin)" : (g.progressPct != null ? ` (%${g.progressPct})` : "")}`);

  const genreNote = ps5RecGenre !== "Tümü" ? `Tercih edilen tür: ${ps5RecGenre}.` : "";
  const paceNote = ps5RecPace !== "Tümü" ? `Tercih edilen tempo/süre: ${ps5RecPace}.` : "";

  box.innerHTML = `<div class="muted">🤖 Gemini PSN profilini (${ownedAll.length} oyun${topCompleted.length ? `, ${topCompleted.length} yüksek kupa` : ""}) analiz ediyor...</div>`;
  try {
    const prompt = `Aktif bir PS5 oyuncusunun (PSN: ${ps5OwnedData.profile || "AlperenARS"}) oynadığı oyunlara, kupa/bitirme oranlarına ve tür zevkine bakarak HENÜZ HİÇ OYNAMADIĞI 8 harika PS5 oyunu öner (en iyi 5'ini seçeceğiz).
En çok bitirdiği / yüksek kupa aldığı favori tarz oyunları: ${topCompleted.join(", ") || ownedAll.slice(0, 25).join(", ")}
Oynadığı / sahip olduğu TÜM oyunlar (bunları ve bunların remaster/definitive sürümlerini KESİNLİKLE önerme): ${ownedAll.join(", ") || "Henüz belirtilmedi"}
Zaten takip listesinde olanlar (tekrar önerme): ${wanted.join(", ") || "Yok"}
İlgilenmediği / gizlediği oyunlar (bu tarzları önerme): ${ignored.slice(0, 40).join(", ") || "Yok"}
${genreNote}
${paceNote}
SADECE şu JSON formatında yanıt ver:
{"tasteSummary":"Oyuncunun kupa ve oyun geçmişine göre 1 cümlelik oyun zevki profili","games":[{"name":"Oyunun orijinal adı","genre":"Tür","hours":"~25 saat","matchReason":"Hangi oynadığı oyun(lar)a benzediği için sevecek?","why":"Neden PS5'te mutlaka oynamalı? (1-2 kısa cümle)","idealDiscount":"%40+"}]}`;

    const raw = await callGemini([{ text: prompt }], true, { zor: true });
    const parsed = extractJsonObject(raw);
    const rawList = Array.isArray(parsed) ? parsed : (parsed.games || []);
    const tasteSummary = (!Array.isArray(parsed) && parsed.tasteSummary) ? String(parsed.tasteSummary) : "";

    // Strict client-side exclusion so already-owned/played/ignored games NEVER appear
    const wantedNorm = new Set(wanted.map(normTitle));
    const filtered = rawList.filter(g => {
      if (!g || !g.name) return false;
      if (isDealOwned(g.name, ownedAll) || isDealIgnored(g.name, ignored)) return false;
      if (wantedNorm.has(normTitle(g.name))) return false;
      return true;
    }).slice(0, 5);

    if (!filtered.length) throw new Error("Yeni (oynanmamış) öneri üretilemedi, tekrar dene.");

    const deals = ps5DealsData.deals || [];
    const findLiveDeal = (name) => {
      const n = normTitle(name);
      return deals.find(d => {
        const dn = normTitle(d.name);
        return dn === n || (n.length >= 6 && (dn.includes(n) || n.includes(dn)));
      });
    };

    const summaryHtml = tasteSummary
      ? `<div class="card" style="padding:10px 12px;border-color:rgba(139,92,246,0.35);background:rgba(139,92,246,0.08);font-size:12.5px;margin-bottom:10px;">🎯 <b>PSN Zevk Profilin:</b> ${escapeHtml(tasteSummary)}</div>`
      : "";

    const html = summaryHtml + filtered.map(g => {
      const liveDeal = findLiveDeal(g.name);
      const storeUrl = liveDeal?.url || `https://store.playstation.com/tr-tr/search/${encodeURIComponent(g.name)}`;
      return `
        <div class="rec-card">
          <div class="row" style="align-items:flex-start;">
            <div style="flex:1;min-width:0;">
              <div style="font-weight:700;font-size:15px;">🎮 ${escapeHtml(g.name)}</div>
              <div class="muted" style="margin-top:2px;">${escapeHtml(g.genre || "")}${g.hours ? ` • ⏱️ ${escapeHtml(g.hours)}` : ""}</div>
            </div>
            ${liveDeal
              ? `<span class="badge green">🔥 ${Math.round(liveDeal.discountedPrice).toLocaleString("tr-TR")} ₺ (-%${liveDeal.discountPct})</span>`
              : (g.idealDiscount ? `<span class="badge cyan">Hedef ${escapeHtml(g.idealDiscount)}</span>` : "")}
          </div>
          ${g.matchReason ? `<div style="font-size:11.5px;color:#c4b5fd;margin-top:5px;">🔗 ${escapeHtml(g.matchReason)}</div>` : ""}
          ${g.why ? `<div class="rec-why">${escapeHtml(g.why)}</div>` : ""}
          <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">
            <button class="btn btn-xs btn-green" onclick="addPs5GameFromDeal('${encodeURIComponent(g.name)}', ${liveDeal ? Math.round(liveDeal.discountedPrice) : 0})">+ Takibe Al</button>
            <a href="${storeUrl}" target="_blank" class="btn btn-xs btn-ghost">🛒 PS Store TR</a>
          </div>
        </div>`;
    }).join("");
    ps5RecHtml = html;
    box.innerHTML = html;
  } catch (e) {
    box.innerHTML = `<div class="muted" style="color:#fda4af;">Öneri alınamadı: ${escapeHtml(e.message || "")}</div>`;
  }
}

function formatUpdatedLabel(iso) {
  if (!iso) return "Henüz güncellenmedi";
  try {
    const d = new Date(iso);
    return d.toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

export function renderPs5() {
  const box = document.getElementById("ps5-content");
  if (!box) return;
  const ps = ensurePs5State();
  const deals = ps5DealsData.deals || [];
  const allOwned = getAllOwnedTitles();

  if (currentPs5Tab === "takip") {
    const wanted = ps.games.filter(g => !g.owned);
    const manualOwned = ps.games.filter(g => g.owned);

    const renderGameCard = (g) => {
      const deal = matchDealForGame(g.name, deals);
      const hitTarget = deal && g.targetPrice > 0 && deal.discountedPrice != null && deal.discountedPrice <= g.targetPrice;
      const storeUrl = deal?.url || `https://store.playstation.com/tr-tr/search/${encodeURIComponent(g.name)}`;
      return `
        <div class="card" data-kayit="oyun-${g.id}" style="${hitTarget ? "border-color:rgba(16,185,129,0.65);background:rgba(16,185,129,0.09);" : ""}">
          <div style="display:flex;gap:12px;align-items:flex-start;">
            ${deal?.cover ? `<a href="${escapeHtml(storeUrl)}" target="_blank"><img src="${escapeHtml(deal.cover)}" alt="" style="width:60px;height:60px;border-radius:12px;object-fit:cover;flex-shrink:0;" /></a>` : `<div style="width:60px;height:60px;border-radius:12px;background:rgba(59,130,246,0.18);display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0;">🎮</div>`}
            <div style="flex:1;min-width:0;">
              <div class="row" style="align-items:flex-start;">
                <a href="${escapeHtml(storeUrl)}" target="_blank" style="font-weight:700;font-size:15px;color:inherit;text-decoration:none;">${escapeHtml(g.name)}</a>
                <div style="display:flex;gap:4px;">
                  <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editPs5Game(${g.id})">✏️</button>
                  <button class="btn btn-xs btn-ghost" onclick="deletePs5Game(${g.id})">✕</button>
                </div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:5px;align-items:center;justify-content:space-between;">
                <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                  ${deal ? `
                    <span class="badge ${hitTarget ? "green" : "amber"}">-%${deal.discountPct} • ${escapeHtml(deal.discountedPriceText || (deal.discountedPrice + " ₺"))}</span>
                    ${deal.basePriceText ? `<span class="muted" style="text-decoration:line-through;">${escapeHtml(deal.basePriceText)}</span>` : ""}
                    ${getDealEndBadge(deal)}
                  ` : `<span class="muted">Güncel indirim listesinde eşleşmedi</span>`}
                  ${g.targetPrice > 0 ? `<span class="badge">Hedef: ${g.targetPrice.toLocaleString("tr-TR")} ₺</span>` : ""}
                </div>
                ${deal ? renderPriceSparkline(deal) : ""}
              </div>
              ${hitTarget ? `<div style="font-size:12px;color:#6ee7b7;font-weight:700;margin-top:5px;">🔥 Hedef fiyatının altına düştü!</div>` : ""}
              ${g.note ? `<div class="muted" style="margin-top:4px;">📝 ${escapeHtml(g.note)}</div>` : ""}
            </div>
          </div>
          <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">
            <a href="${escapeHtml(storeUrl)}" target="_blank" class="btn btn-xs">🛒 PS Store TR</a>
            <button class="btn btn-xs ${g.owned ? "btn-green" : "btn-ghost"}" onclick="togglePs5Owned(${g.id})">${g.owned ? "✅ Kütüphanemde" : "✓ Aldım"}</button>
          </div>
        </div>`;
    };

    box.innerHTML = `
      ${oynananHtml(allOwned)}
      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;">🎯 PS5 Oyun Radarına Ekle</div>
          <button class="btn btn-xs btn-ghost" onclick="loadPs5Deals(true)">↻ ${escapeHtml(formatUpdatedLabel(ps5DealsData.updatedAt))}</button>
        </div>
        <input id="ps5NameInput" placeholder="Oyun adı (örn. Stellar Blade, Silent Hill 2)" onkeydown="if(event.key==='Enter')addPs5Game()" />
        <div class="row">
          <input id="ps5TargetInput" type="number" inputmode="numeric" placeholder="Hedef fiyat ₺ (opsiyonel, örn. 1200)" style="margin:0;flex:1;" onkeydown="if(event.key==='Enter')addPs5Game()" />
          <button class="btn btn-sm btn-green" onclick="addPs5Game()">Ekle</button>
        </div>
      </div>

      ${wanted.length ? wanted.map(renderGameCard).join("") : `<div class="card muted">Henüz takip listende PS5 oyunu yok. Yukarıdan ekleyebilir veya 🔥 TR Fırsatları sekmesinden tek tıkla radara alabilirsin.</div>`}

      <div class="card">
        <div class="row" style="margin-bottom:${ps5ShowOwnedBox || manualOwned.length ? "8px" : "0"};">
          <div>
            <div style="font-weight:700;font-size:14px;">📚 Kütüphanem (${allOwned.length} oyun)</div>
            <div class="muted" style="font-size:11px;">PSNProfiles (${escapeHtml(ps5OwnedData.profile || "AlperenARS")}) + manuel eklediklerin fırsatlardan otomatik gizlenir.</div>
          </div>
          <div style="display:flex;gap:5px;">
            <button class="btn btn-xs btn-cyan" onclick="bulkAddPs5Owned()">+ Toplu</button>
            <button class="btn btn-xs btn-ghost" onclick="togglePs5OwnedBox()">${ps5ShowOwnedBox ? "Gizle" : "Göster"}</button>
          </div>
        </div>
        ${manualOwned.length ? manualOwned.map(g => `
          <div class="list-item" data-kayit="oyun-${g.id}">
            <span style="font-size:13px;">✅ ${escapeHtml(g.name)}</span>
            <div style="display:flex;gap:5px;">
              <button class="btn btn-xs btn-ghost" onclick="togglePs5Owned(${g.id})">Geri Al</button>
              <button class="btn btn-xs btn-ghost" onclick="deletePs5Game(${g.id})">✕</button>
            </div>
          </div>`).join("") : ""}
        ${ps5ShowOwnedBox ? `
          <div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.08);max-height:220px;overflow-y:auto;">
            <div class="muted" style="font-size:11px;margin-bottom:6px;">PSNProfiles senkron liste (${(ps5OwnedData.games || []).length}):</div>
            <div style="display:flex;flex-wrap:wrap;gap:4px;">
              ${(ps5OwnedData.games || []).map(name => `<span class="badge" style="font-size:10px;">${escapeHtml(name)}</span>`).join("")}
            </div>
          </div>` : ""}
      </div>`;
  } else if (currentPs5Tab === "firsat") {
    const filters = [
      ["Tümü", "Tümü"],
      ["yeni", "🆕 Yeni"],
      ["dip", "🏆 En düşüğü"],
      ["50+", "%50+"],
      ["500", "500 ₺↓"],
      ["1000", "1.000 ₺↓"]
    ];
    const q = sadeYazi(ps5DealSearch);
    let hiddenOwnedCount = 0;
    let hiddenIgnoredCount = 0;
    let hiddenAddonCount = 0;

    const filtered = deals.filter(d => {
      if (isDealOwned(d.name, allOwned)) { hiddenOwnedCount++; return false; }
      if (isDealIgnored(d.name, ps.ignored)) { hiddenIgnoredCount++; return false; }
      if (ps5HideAddOns && isDealAddOn(d)) { hiddenAddonCount++; return false; }
      if (q && !sadeYazi(d.name).includes(q)) return false;
      if (ps5DealFilter === "yeni" && !d.isNewDeal) return false;
      if (ps5DealFilter === "dip" && !gercekDip(d)) return false;
      if (ps5DealFilter === "50+" && (d.discountPct || 0) < 50) return false;
      if (ps5DealFilter === "500" && (d.discountedPrice == null || d.discountedPrice > 500)) return false;
      if (ps5DealFilter === "1000" && (d.discountedPrice == null || d.discountedPrice > 1000)) return false;
      return true;
    });

    // Süzgeçsiz bakışta en uygun beşi başta, nedeniyle birlikte.
    const bes = ps5DealFilter === "Tümü" && !q && filtered.length > 8 ? sanaGoreBes(filtered, allOwned) : [];
    if (bes.length) filtered.splice(0, filtered.length, ...bes.map(x => x.d), ...filtered.filter(d => !bes.some(x => x.d === d)));

    const hideSummary = [];
    if (hiddenOwnedCount) hideSummary.push(`${hiddenOwnedCount} sahip olduğun`);
    if (hiddenIgnoredCount) hideSummary.push(`${hiddenIgnoredCount} gizlenen`);
    if (hiddenAddonCount) hideSummary.push(`${hiddenAddonCount} DLC/eklenti`);

    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div>
            <div style="font-weight:700;">🔥 TR Fırsatları (${filtered.length})</div>
            <div class="muted" style="font-size:11px;">Güncelleme: ${escapeHtml(formatUpdatedLabel(ps5DealsData.updatedAt))}${hideSummary.length ? ` • ${hideSummary.join(", ")} gizlendi` : ""}</div>
          </div>
          <button class="btn btn-xs btn-ghost" onclick="loadPs5Deals(true)">↻ Yenile</button>
        </div>
        <input placeholder="İndirimlerde ara..." value="${escapeHtml(ps5DealSearch)}" oninput="setPs5DealSearch(this.value)" />
        <div class="chip-row" style="margin-bottom:8px;">
          ${filters.map(([v, l]) => `<div class="chip ${ps5DealFilter === v ? "active" : ""}" onclick="setPs5DealFilter('${v}')">${l}</div>`).join("")}
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-xs ${ps5HideAddOns ? "btn-cyan" : "btn-ghost"}" onclick="togglePs5HideAddOns()">🎮 ${ps5HideAddOns ? "Sadece Tam Oyun ✓" : "DLC Dahil"}</button>
          ${ps.ignored.length ? `<button class="btn btn-xs ${ps5ShowIgnoredBox ? "btn-amber" : "btn-ghost"}" onclick="togglePs5IgnoredBox()">🙈 Gizlenenler (${ps.ignored.length})</button>` : ""}
        </div>
      </div>

      ${ps5ShowIgnoredBox && ps.ignored.length ? `
      <div class="card" style="border-color:rgba(245,158,11,0.4);">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;font-size:13px;">🙈 Gizlediğin Oyunlar (${ps.ignored.length})</div>
          <button class="btn btn-xs btn-ghost" onclick="togglePs5IgnoredBox()">Kapat</button>
        </div>
        ${ps.ignored.map(name => `
          <div class="list-item">
            <span style="font-size:13px;">${escapeHtml(name)}</span>
            <button class="btn btn-xs btn-ghost" onclick="unignorePs5Deal('${encodeURIComponent(name)}')">👁️ Geri Al</button>
          </div>`).join("")}
      </div>` : ""}

      ${!deals.length ? `
        <div class="card" style="border-color:rgba(245,158,11,0.45);">
          <div style="font-weight:700;font-size:14px;margin-bottom:6px;">İndirimler bekleniyor</div>
          <div class="muted" style="line-height:1.5;">
            Fiyat listesi henüz gelmedi. Her gün 10.00 ve 20.00'de kendiliğinden yenilenir, biraz sonra yeniden bak.
          </div>
        </div>` : filtered.slice(0, gosterilen).map((d, sira) => {
          const inList = ps.games.some(g => !g.owned && normTitle(g.name) === normTitle(d.name));
          const encName = encodeURIComponent(d.name);
          const endBadge = getDealEndBadge(d);
          return `
            ${bes.length && sira === 0 ? `<div style="font-weight:700;font-size:13.5px;margin:4px 2px 8px;">🎯 Sana göre beş tanesi</div>` : bes.length && sira === bes.length ? `<div style="font-weight:700;font-size:13.5px;margin:14px 2px 8px;">Diğer indirimler</div>` : ""}
            ${bes[sira] ? `<div class="muted" style="font-size:11.5px;margin:0 2px 4px;">${escapeHtml(bes[sira].neden)}</div>` : ""}
            <div class="card" style="padding:12px;">
              <div style="display:flex;gap:10px;align-items:center;">
                <a href="${escapeHtml(d.url)}" target="_blank" style="flex-shrink:0;">
                  ${d.cover ? `<img src="${escapeHtml(d.cover)}" alt="" style="width:56px;height:56px;border-radius:12px;object-fit:cover;display:block;" />` : `<div style="width:56px;height:56px;border-radius:12px;background:rgba(59,130,246,0.18);display:flex;align-items:center;justify-content:center;font-size:22px;">🎮</div>`}
                </a>
                <a href="${escapeHtml(d.url)}" target="_blank" style="flex:1;min-width:0;text-decoration:none;color:inherit;">
                  <div style="font-weight:700;font-size:14px;line-height:1.25;">${escapeHtml(d.name)}</div>
                  <div style="display:flex;gap:5px;align-items:center;margin-top:4px;flex-wrap:wrap;">
                    <span class="badge green">-%${d.discountPct}</span>
                    <b style="font-size:14px;color:#6ee7b7;">${escapeHtml(d.discountedPriceText || (d.discountedPrice + " ₺"))}</b>
                    ${d.basePriceText ? `<span class="muted" style="text-decoration:line-through;font-size:11px;">${escapeHtml(d.basePriceText)}</span>` : ""}
                  </div>
                  <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;">
                    ${d.isNewDeal ? `<span class="badge cyan" style="font-size:10px;">🆕 Yeni</span>` : ""}
                    ${d.isPsPlus ? `<span class="badge superset" style="font-size:10px;">➕ Plus</span>` : ""}
                    ${endBadge}
                  </div>
                </a>
                ${renderPriceSparkline(d)}
              </div>
              <div style="display:flex;gap:6px;margin-top:10px;">
                <button class="btn btn-xs ${inList ? "btn-ghost" : "btn-green"}" style="flex:1;" onclick="addPs5GameFromDeal('${encName}', ${Number(d.discountedPrice) || 0})">${inList ? "✓ Takipte" : "🎯 Takip"}</button>
                <button class="btn btn-xs btn-ghost" style="flex:1;" onclick="markPs5DealOwned('${encName}')">✓ Bende Var</button>
                <button class="btn btn-xs btn-ghost" title="İlgimi çekmiyor, gizle" onclick="ignorePs5Deal('${encName}')">🙈</button>
              </div>
            </div>`;
        }).join("") || `<div class="card muted">${ps5DealFilter === "dip" ? "Fiyatı düşüp en ucuz hâline gelen oyun şu an yok." : "Bu filtrede fırsat bulunamadı."}</div>`}
      ${filtered.length > gosterilen ? `<button class="btn btn-ghost" style="width:100%;margin-bottom:14px;" onclick="ps5Daha()">${Math.min(ADIM, filtered.length - gosterilen)} oyun daha göster (${filtered.length - gosterilen} kaldı)</button>` : ""}`;
  } else if (currentPs5Tab === "takvim") {
    const nowD = new Date();
    const todayMid = new Date(nowD.getFullYear(), nowD.getMonth(), nowD.getDate());
    const rels = [...(ps.releases || [])].map(r => {
      const t = new Date(r.date + "T00:00:00");
      const diff = isNaN(t) ? 9999 : Math.round((t - todayMid) / 86400000);
      return { ...r, diff };
    }).sort((a, b) => a.diff - b.diff);

    box.innerHTML = `
      <div class="card" style="border-color:rgba(99,102,241,0.4);background:linear-gradient(135deg,rgba(99,102,241,0.12),rgba(34,211,238,0.08));">
        <div style="font-weight:700;margin-bottom:8px;">📅 Yeni PS5 Çıkış Tarihi Ekle</div>
        <input id="ps5RelName" placeholder="Oyun adı (örn: GTA VI, Wolverine, Saros...)" style="margin-bottom:8px;font-size:13px;" />
        <div class="grid-2" style="gap:8px;margin-bottom:8px;">
          <input id="ps5RelDate" type="date" style="margin:0;font-size:13px;" />
          <input id="ps5RelNote" placeholder="Not (örn: Day 1, İndirim bekle)" style="margin:0;font-size:13px;" />
        </div>
        <button id="ps5RelBul" class="btn btn-sm btn-ghost" style="width:100%;margin-bottom:8px;" onclick="findPs5ReleaseDate()">🔎 Tarihi bul</button>
        <button class="btn btn-purple" style="width:100%;" onclick="addPs5Release()">+ Çıkış Takvimine Ekle</button>
      </div>
      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;">🚀 Beklenen PS5 Çıkışları (${rels.length})</div>
          <span class="muted" style="font-size:11px;">7 gün kala Ana Sayfa uyarısı</span>
        </div>
        ${rels.map(r => {
          const badgeCls = r.diff <= 0 ? "green" : (r.diff <= 14 ? "amber" : "cyan");
          const badgeTxt = r.diff < 0 ? "Çıktı 🎉" : (r.diff === 0 ? "BUGÜN! 🎉" : `⏳ ${r.diff} gün`);
          return `
            <div class="list-item">
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:14px;">🎮 ${escapeHtml(r.name)} <span class="badge ${badgeCls}" style="font-size:10px;">${badgeTxt}</span></div>
                <div class="muted" style="font-size:11.5px;margin-top:2px;">📅 ${uzunTarih(r.date)}${r.note ? ` • ${escapeHtml(r.note)}` : ""}</div>
              </div>
              <div style="display:flex;gap:4px;">
                <button class="btn btn-xs btn-green" onclick="addPs5GameFromDeal('${encodeURIComponent(r.name)}', 0)" title="Takibe Al">+</button>
                <button class="btn btn-xs btn-danger" onclick="deletePs5Release(${r.id})">✕</button>
              </div>
            </div>`;
        }).join("") || `<div class="muted">Henüz beklenen oyun eklenmedi. Merakla beklediğin oyunların çıkış tarihini ekle, geri sayım başlasın.</div>`}
      </div>`;
  } else {
    const genres = ["Tümü", "Aksiyon / RPG", "Hikaye Odaklı", "Co-op / 2 Kişilik", "Indie / Platform", "Korku / Gerilim"];
    const paces = ["Tümü", "⏱️ 8-15 saat", "🏔️ 30+ saat", "🏆 Platin Keyfi"];
    const profCount = Array.isArray(ps5OwnedData.profileGames) ? ps5OwnedData.profileGames.length : 0;
    box.innerHTML = `
      <div class="card">
        <div style="font-weight:700;margin-bottom:6px;">✨ PSN Zevk & Kupa Bazlı AI Danışmanı</div>
        <div class="muted" style="margin-bottom:8px;">PSN (${escapeHtml(ps5OwnedData.profile || "AlperenARS")}) kütüphanendeki <b>${allOwned.length} oyun</b>${profCount ? ` + kupa oranların` : ""} analiz edilir; oynadığın hiçbir oyun tekrar önerilmez.</div>
        <div class="chip-row">
          ${genres.map(g => `<div class="chip ${ps5RecGenre === g ? "active" : ""}" onclick="setPs5RecGenre('${g}')">${g}</div>`).join("")}
        </div>
        <div class="chip-row" style="margin-top:4px;">
          ${paces.map(p => `<div class="chip ${ps5RecPace === p ? "active" : ""}" onclick="setPs5RecPace('${p}')">${p}</div>`).join("")}
        </div>
        <button class="btn btn-purple" onclick="generatePs5Recommendations()">✨ Zevkime Göre 5 Yeni Oyun Öner</button>
      </div>
      <div id="ps5RecBox">${ps5RecHtml || ""}</div>`;
  }
}
