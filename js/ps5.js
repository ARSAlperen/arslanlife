import { state, saveLocal, escapeHtml } from "./state.js?v=4.2";
import { pushPersonalToCloud } from "./firebase.js?v=4.2";
import { callGemini, extractJsonObject } from "./gemini.js?v=4.2";
import { showToast, fetchWithTimeout } from "./ui.js?v=4.2";

let currentPs5Tab = "takip"; // "takip" | "firsat" | "oner"
let ps5DealsData = { updatedAt: null, source: "PlayStation Store TR", deals: [] };
let ps5DealsLoaded = false;
let ps5DealsLoading = false;
let ps5DealFilter = "Tümü"; // "Tümü" | "50+" | "500" | "1000"
let ps5DealSearch = "";
let ps5RecGenre = "Tümü";
let ps5RecHtml = "";
let onHomeRefresh = () => {};

export function registerPs5Hook(cb) {
  onHomeRefresh = cb;
}

export function isPs5EnabledForProfile() {
  return (state.config.profile || "alperen") === "alperen";
}

function ensurePs5State() {
  if (!state.ps5 || typeof state.ps5 !== "object") state.ps5 = { games: [] };
  if (!Array.isArray(state.ps5.games)) state.ps5.games = [];
  return state.ps5;
}

function normTitle(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[™®:–—\-'"!?.,()]/g, " ")
    .replace(/\b(ps5|ps4|edition|standard|deluxe|remastered|director s cut)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchDealForGame(gameName, deals) {
  const target = normTitle(gameName);
  if (!target || !Array.isArray(deals) || !deals.length) return null;
  let best = null;
  let bestScore = 0;
  const tWords = target.split(" ").filter(w => w.length > 1);
  for (const d of deals) {
    const dn = normTitle(d.name);
    if (!dn) continue;
    if (dn === target || dn.includes(target) || target.includes(dn)) {
      return d;
    }
    if (tWords.length) {
      const hits = tWords.filter(w => dn.includes(w)).length;
      const ratio = hits / tWords.length;
      if (ratio >= 0.75 && ratio > bestScore) {
        bestScore = ratio;
        best = d;
      }
    }
  }
  return best;
}

export async function loadPs5Deals(force = false) {
  if (!isPs5EnabledForProfile()) return;
  if (ps5DealsLoading) return;
  if (ps5DealsLoaded && !force) return;
  ps5DealsLoading = true;
  try {
    const r = await fetchWithTimeout(`./data/ps5-prices.json?t=${Date.now()}`, {}, 8000);
    if (r.ok) {
      const data = await r.json();
      if (data && Array.isArray(data.deals)) {
        ps5DealsData = data;
        ps5DealsLoaded = true;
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
  ["takip", "firsat", "oner"].forEach(t => {
    document.getElementById("ps5Tab-" + t)?.classList.toggle("active", t === tab);
  });
  renderPs5();
  if (!ps5DealsLoaded) loadPs5Deals(false);
}

export function setPs5DealFilter(f) {
  ps5DealFilter = f;
  renderPs5();
}

export function setPs5DealSearch(val) {
  ps5DealSearch = val || "";
  renderPs5();
}

export function setPs5RecGenre(g) {
  ps5RecGenre = g;
  renderPs5();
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
  ps.games.unshift({
    id: Date.now(),
    name,
    targetPrice,
    owned: false,
    note: ""
  });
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
  ps.games.unshift({
    id: Date.now(),
    name,
    targetPrice: suggestedTarget,
    owned: false,
    note: ""
  });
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
        icon: "🎮",
        title: `${g.name} • ${d.discountedPriceText || (d.discountedPrice + " ₺")}`,
        badge: hitTarget ? `🔥 Hedef! -%${d.discountPct}` : `-%${d.discountPct}`,
        urgent: hitTarget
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
  const owned = ps.games.filter(g => g.owned).map(g => g.name);
  const wanted = ps.games.filter(g => !g.owned).map(g => g.name);
  const genreNote = ps5RecGenre !== "Tümü" ? `Tercih edilen tür: ${ps5RecGenre}.` : "";

  box.innerHTML = `<div class="muted">🤖 Gemini PS5 kataloğunu analiz ediyor...</div>`;
  try {
    const prompt = `Aktif bir PS5 oyuncusu için henüz sahip olmadığı, PlayStation Store TR indirimlerinde mutlaka takip etmesi gereken 5 harika PS5 oyunu öner.
Sahip olduğu / bitirdiği oyunlar: ${owned.join(", ") || "Henüz belirtilmedi"}
Zaten takip listesinde olanlar (bunları tekrar önerme): ${wanted.join(", ") || "Yok"}
${genreNote}
SADECE şu JSON formatında yanıt ver:
{"games":[{"name":"Oyunun orijinal adı","genre":"Tür","hours":"~25 saat","why":"Neden PS5'te mutlaka oynamalı ve indirimde yakalamalı? (1-2 kısa cümle)","idealDiscount":"%40+"}]}`;

    const raw = await callGemini([{ text: prompt }], true);
    const parsed = extractJsonObject(raw);
    const list = Array.isArray(parsed) ? parsed : (parsed.games || []);
    if (!list.length) throw new Error("Öneri üretilemedi");

    const html = list.slice(0, 5).map(g => {
      const storeUrl = `https://store.playstation.com/tr-tr/search/${encodeURIComponent(g.name)}`;
      const psPricesUrl = `https://psprices.com/region-tr/search/?q=${encodeURIComponent(g.name)}`;
      return `
        <div class="rec-card">
          <div class="row" style="align-items:flex-start;">
            <div>
              <div style="font-weight:700;font-size:15px;">🎮 ${escapeHtml(g.name)}</div>
              <div class="muted" style="margin-top:2px;">${escapeHtml(g.genre || "")}${g.hours ? ` • ⏱️ ${escapeHtml(g.hours)}` : ""}</div>
            </div>
            ${g.idealDiscount ? `<span class="badge green">Hedef ${escapeHtml(g.idealDiscount)}</span>` : ""}
          </div>
          ${g.why ? `<div class="rec-why">${escapeHtml(g.why)}</div>` : ""}
          <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">
            <button class="btn btn-xs btn-green" onclick="addPs5GameFromDeal('${encodeURIComponent(g.name)}', 0)">+ Takibe Al</button>
            <a href="${storeUrl}" target="_blank" class="btn btn-xs btn-ghost">🛒 PS Store TR</a>
            <a href="${psPricesUrl}" target="_blank" class="btn btn-xs btn-ghost">📉 PSPrices</a>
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

  if (currentPs5Tab === "takip") {
    const wanted = ps.games.filter(g => !g.owned);
    const owned = ps.games.filter(g => g.owned);

    const renderGameCard = (g) => {
      const deal = matchDealForGame(g.name, deals);
      const hitTarget = deal && g.targetPrice > 0 && deal.discountedPrice != null && deal.discountedPrice <= g.targetPrice;
      const storeUrl = deal?.url || `https://store.playstation.com/tr-tr/search/${encodeURIComponent(g.name)}`;
      const psPricesUrl = `https://psprices.com/region-tr/search/?q=${encodeURIComponent(g.name)}`;
      return `
        <div class="card" style="${hitTarget ? "border-color:rgba(16,185,129,0.65);background:rgba(16,185,129,0.09);" : ""}">
          <div style="display:flex;gap:12px;align-items:flex-start;">
            ${deal?.cover ? `<img src="${escapeHtml(deal.cover)}" alt="" style="width:60px;height:60px;border-radius:12px;object-fit:cover;flex-shrink:0;" />` : `<div style="width:60px;height:60px;border-radius:12px;background:rgba(59,130,246,0.18);display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0;">🎮</div>`}
            <div style="flex:1;min-width:0;">
              <div class="row" style="align-items:flex-start;">
                <div style="font-weight:700;font-size:15px;">${escapeHtml(g.name)}</div>
                <div style="display:flex;gap:4px;">
                  <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editPs5Game(${g.id})">✏️</button>
                  <button class="btn btn-xs btn-ghost" onclick="deletePs5Game(${g.id})">✕</button>
                </div>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:5px;align-items:center;">
                ${deal ? `
                  <span class="badge ${hitTarget ? "green" : "amber"}">-%${deal.discountPct} • ${escapeHtml(deal.discountedPriceText || (deal.discountedPrice + " ₺"))}</span>
                  ${deal.isAllTimeLow ? `<span class="badge green">🏆 Tarihi Dip</span>` : (deal.lowestPrice != null && deal.discountedPrice != null && deal.lowestPrice < deal.discountedPrice ? `<span class="muted">En düşük: ${Number(deal.lowestPrice).toLocaleString("tr-TR")} ₺</span>` : "")}
                  ${deal.basePriceText ? `<span class="muted" style="text-decoration:line-through;">${escapeHtml(deal.basePriceText)}</span>` : ""}
                ` : `<span class="muted">Güncel indirim listesinde eşleşmedi</span>`}
                ${g.targetPrice > 0 ? `<span class="badge">Hedef: ${g.targetPrice.toLocaleString("tr-TR")} ₺</span>` : ""}
              </div>
              ${hitTarget ? `<div style="font-size:12px;color:#6ee7b7;font-weight:700;margin-top:5px;">🔥 Hedef fiyatının altına düştü!</div>` : ""}
              ${g.note ? `<div class="muted" style="margin-top:4px;">📝 ${escapeHtml(g.note)}</div>` : ""}
            </div>
          </div>
          <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">
            <a href="${storeUrl}" target="_blank" class="btn btn-xs">🛒 PS Store TR</a>
            <a href="${psPricesUrl}" target="_blank" class="btn btn-xs btn-ghost">📉 Fiyat Geçmişi</a>
            <button class="btn btn-xs ${g.owned ? "btn-green" : "btn-ghost"}" onclick="togglePs5Owned(${g.id})">${g.owned ? "✅ Kütüphanemde" : "✓ Aldım"}</button>
          </div>
        </div>`;
    };

    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;">🎯 PS5 Oyun Radarına Ekle</div>
          <button class="btn btn-xs btn-ghost" onclick="loadPs5Deals(true)">↻ ${escapeHtml(formatUpdatedLabel(ps5DealsData.updatedAt))}</button>
        </div>
        <input id="ps5NameInput" placeholder="Oyun adı (örn. Astro Bot, Stellar Blade, Silent Hill 2)" onkeydown="if(event.key==='Enter')addPs5Game()" />
        <div class="row">
          <input id="ps5TargetInput" type="number" inputmode="numeric" placeholder="Hedef fiyat ₺ (opsiyonel, örn. 1200)" style="margin:0;flex:1;" onkeydown="if(event.key==='Enter')addPs5Game()" />
          <button class="btn btn-sm btn-green" onclick="addPs5Game()">Ekle</button>
        </div>
      </div>

      ${wanted.length ? wanted.map(renderGameCard).join("") : `<div class="card muted">Henüz takip listende PS5 oyunu yok. Yukarıdan ekleyebilir veya 🔥 TR Fırsatları sekmesinden tek tıkla radara alabilirsin.</div>`}

      ${owned.length ? `
      <div class="card">
        <div style="font-weight:700;font-size:14px;margin-bottom:8px;">✅ Kütüphanem / Aldıklarım (${owned.length})</div>
        ${owned.map(g => `
          <div class="list-item">
            <span style="font-size:13px;">🎮 ${escapeHtml(g.name)}</span>
            <div style="display:flex;gap:5px;">
              <button class="btn btn-xs btn-ghost" onclick="togglePs5Owned(${g.id})">Geri Al</button>
              <button class="btn btn-xs btn-ghost" onclick="deletePs5Game(${g.id})">✕</button>
            </div>
          </div>`).join("")}
      </div>` : ""}`;
  } else if (currentPs5Tab === "firsat") {
    const filters = [
      ["Tümü", "Tümü"],
      ["50+", "%50+ İndirim"],
      ["500", "500 ₺ Altı"],
      ["1000", "1.000 ₺ Altı"]
    ];
    const q = ps5DealSearch.trim().toLowerCase();
    const filtered = deals.filter(d => {
      if (q && !(d.name || "").toLowerCase().includes(q)) return false;
      if (ps5DealFilter === "50+" && (d.discountPct || 0) < 50) return false;
      if (ps5DealFilter === "500" && (d.discountedPrice == null || d.discountedPrice > 500)) return false;
      if (ps5DealFilter === "1000" && (d.discountedPrice == null || d.discountedPrice > 1000)) return false;
      return true;
    });

    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div>
            <div style="font-weight:700;">🔥 PS Store TR Fırsatları (${deals.length})</div>
            <div class="muted">Son güncelleme: ${escapeHtml(formatUpdatedLabel(ps5DealsData.updatedAt))}</div>
          </div>
          <button class="btn btn-xs btn-ghost" onclick="loadPs5Deals(true)">↻ Yenile</button>
        </div>
        <input placeholder="İndirimlerde ara..." value="${escapeHtml(ps5DealSearch)}" oninput="setPs5DealSearch(this.value)" />
        <div class="chip-row" style="margin-bottom:0;">
          ${filters.map(([v, l]) => `<div class="chip ${ps5DealFilter === v ? "active" : ""}" onclick="setPs5DealFilter('${v}')">${l}</div>`).join("")}
        </div>
      </div>

      ${!deals.length ? `
        <div class="card" style="border-color:rgba(245,158,11,0.45);">
          <div style="font-weight:700;font-size:14px;margin-bottom:6px;">⚡ İlk Otomatik Tarama Bekleniyor</div>
          <div class="muted" style="line-height:1.5;">
            GitHub depona yükledikten sonra <b>GitHub → Actions → PS5 TR Fiyat Güncelle → Run workflow</b> butonuna bir kez basman yeterli. Sonrasında her gün 10:00 ve 20:00'de otomatik güncellenir.
          </div>
        </div>` : filtered.slice(0, 40).map(d => {
          const inList = ps.games.some(g => g.name.toLowerCase() === (d.name || "").toLowerCase());
          const psPricesUrl = `https://psprices.com/region-tr/search/?q=${encodeURIComponent(d.name)}`;
          return `
            <div class="card" style="padding:12px;">
              <div style="display:flex;gap:12px;align-items:center;">
                ${d.cover ? `<img src="${escapeHtml(d.cover)}" alt="" style="width:56px;height:56px;border-radius:12px;object-fit:cover;flex-shrink:0;" />` : `<div style="width:56px;height:56px;border-radius:12px;background:rgba(59,130,246,0.18);display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;">🎮</div>`}
                <div style="flex:1;min-width:0;">
                  <div style="font-weight:700;font-size:14px;line-height:1.25;">${escapeHtml(d.name)}</div>
                  <div style="display:flex;gap:6px;align-items:center;margin-top:5px;flex-wrap:wrap;">
                    <span class="badge green">-%${d.discountPct}</span>
                    <b style="font-size:14px;color:#6ee7b7;">${escapeHtml(d.discountedPriceText || (d.discountedPrice + " ₺"))}</b>
                    ${d.basePriceText ? `<span class="muted" style="text-decoration:line-through;">${escapeHtml(d.basePriceText)}</span>` : ""}
                  </div>
                </div>
              </div>
              <div style="display:flex;gap:6px;margin-top:10px;">
                <a href="${escapeHtml(d.url)}" target="_blank" class="btn btn-xs" style="flex:1;">🛒 PS Store TR</a>
                <a href="${psPricesUrl}" target="_blank" class="btn btn-xs btn-ghost">📉 Geçmiş</a>
                <button class="btn btn-xs ${inList ? "btn-ghost" : "btn-green"}" onclick="addPs5GameFromDeal('${encodeURIComponent(d.name)}', ${Number(d.discountedPrice) || 0})">${inList ? "✓ Listede" : "+ Takip"}</button>
              </div>
            </div>`;
        }).join("") || `<div class="card muted">Bu filtrede fırsat bulunamadı.</div>`}`;
  } else {
    const genres = ["Tümü", "Aksiyon / RPG", "Hikaye Odaklı", "Co-op / 2 Kişilik", "Indie / Platform", "Korku / Gerilim"];
    box.innerHTML = `
      <div class="card">
        <div style="font-weight:700;margin-bottom:6px;">✨ AI PS5 Oyun Önerisi</div>
        <div class="muted" style="margin-bottom:8px;">Takip listen ve kütüphanene göre indirimde mutlaka yakalaman gereken PS5 oyunları.</div>
        <div class="chip-row">
          ${genres.map(g => `<div class="chip ${ps5RecGenre === g ? "active" : ""}" onclick="setPs5RecGenre('${g}')">${g}</div>`).join("")}
        </div>
        <button class="btn btn-purple" onclick="generatePs5Recommendations()">✨ 5 PS5 Oyunu Öner</button>
      </div>
      <div id="ps5RecBox">${ps5RecHtml || ""}</div>`;
  }
}
