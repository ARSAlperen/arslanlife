// Akıllı ev: durum, Luna, sahneler, odalar ve bakım.
// Veri rooms/{oda}/radar altından okunur (scripts/ev_veri.py yazar); depo herkese açık olduğu için dosyada durmaz.
// Komut da oraya bırakılır, GitHub'a yalnız rastgele kimliği gider: çalıştırma kayıtları herkese açık.
// Ortak ayarlar shared.smartHomeCare içindedir: {cihaz} bakım tarihi, sahne_{ad} adımlar, oda_{no} ad, liste_{parça} listeye eklendiği gün.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName } from "./state.js?v=9.78.3";
import { pushSharedToCloud, radarOku, radarYaz, ortakHazir } from "./firebase.js?v=9.78.3";
import { showToast } from "./ui.js?v=9.78.3";
import { sendNtfy } from "./notify.js?v=9.78.3";
import { renderBitkiPanelHtml } from "./bitki.js?v=9.78.3";
import { alisveriseEkle } from "./liste.js?v=9.78.3";

const CIHAZLAR = [
  { key: "neakasa", icon: "🚽", name: "Kum kabı", careLabel: "Kum kabı torbası ve derin temizlik", defaultDays: 14, urun: "Kum kabı çöp torbası", esik: 3 },
  { key: "petkit", icon: "⛲", name: "Su pınarı", careLabel: "Su pınarı filtresi", defaultDays: 30, urun: "Su pınarı filtresi (PetKit)", esik: 5 },
  { key: "petzero", icon: "🍗", name: "Mama kabı", careLabel: "Mama kabı nem alıcısı", defaultDays: 30, urun: "Mama kabı nem alıcısı", esik: 5 },
  { key: "roborock", icon: "🧹", name: "Süpürge" },
  { key: "xiaomi", icon: "🌬️", name: "Hava temizleyici" }
];
const KOMUT = {
  neakasa: [["clean", "🧹 Temizle"], ["level", "⚖️ Düzleştir"]],
  roborock: [["start", "🧹 Her yeri süpür"], ["pause", "⏸️ Duraklat"], ["dock", "🏠 İstasyona dön"]],
  xiaomi: [["power_toggle", "⚡ Aç/Kapa"], ["mode_auto", "🌀 Otomatik"], ["mode_sleep", "🌙 Uyku"]],
  petzero: [["feed_pick", "🍽️ Mama ver"]]
};
const GH = "https://api.github.com/repos/arsalperen/arslanlife/actions/workflows";
// Adı, süresi ve tek yetkisi (Actions: yazma) hazır dolu gelir; kişi yalnız depoyu seçer.
const ANAHTAR_YENI = "https://github.com/settings/personal-access-tokens/new?name=ArslanLife+telefon&description=Ev+taramasi+ve+cihaz+komutlari&expires_in=366&actions=write";
const GH_PAT_KEY = "arslanlife_gh_pat", SON_KEY = "arslanlife_ev_son", TAZELE_KEY = "arslanlife_ev_tazele";
const SAAT = 3600000, GUN = 86400000;
const tr = (n, k = 0) => (Math.round(n * 10 ** k) / 10 ** k).toLocaleString("tr-TR");
const adi = (key) => CIHAZLAR.find(c => c.key === key)?.name || key;

let durum = { updatedAt: null, devices: {}, catAnomalies: [] }, gecmis = {}, kanca = () => {}, sonOkuma = 0, anahtarBozuk = "", taraniyor = 0;
let sekme = "cihazlar", grafik = "tuvalet", secili = new Set(), bekleyen = null;
try {
  const s = JSON.parse(localStorage.getItem(SON_KEY) || "null");
  if (s?.durum?.devices) { durum = s.durum; gecmis = s.gecmis || {}; }
} catch {}

export const evKancasi = (f) => { kanca = f; };
export const evVerisi = () => durum;
// Verinin yaşı, dakika.
export const smartHomeYasi = () => { const t = Date.parse(durum.updatedAt || ""); return t ? Math.max(0, Math.round((Date.now() - t) / 60000)) : null; };
export const smartHomeAnahtarBozuk = () => Boolean(anahtarBozuk);
const anahtar = () => { try { return (localStorage.getItem(GH_PAT_KEY) || "").trim(); } catch { return ""; } };
// 401: anahtar silinmiş ya da süresi dolmuş. 403/404: anahtar geçerli ama bu depoya ya da Actions'a yetkisi yok.
const anahtarHatasi = (r) => r.status === 401 ? "Kontrol anahtarının süresi dolmuş ya da silinmiş" : r.status === 403 || r.status === 404 ? "Kontrol anahtarının yetkisi eksik" : "";
const once = (ms) => { const d = Math.max(0, Math.round(ms / 60000)); return d < 1 ? "az önce" : d < 60 ? `${d} dk önce` : d < 1440 ? `${Math.round(d / 60)} sa önce` : `${Math.round(d / 1440)} gün önce`; };
const coz = (b) => { try { return b?.json ? JSON.parse(b.json) : null; } catch { return null; } };
function cizHepsi() { renderSmartHomeView(); kanca(); }

// ---- veri ----
export async function loadSmartHomeData(force = false) {
  if (!force && Date.now() - sonOkuma < 30000) return durum;
  const [d, g] = (await Promise.all([radarOku("evdurum"), radarOku("evgecmis")])).map(coz);
  if (d?.devices) {
    sonOkuma = Date.now();
    durum = { ...d, catAnomalies: Array.isArray(d.catAnomalies) ? d.catAnomalies : [] };
    if (g?.daily) gecmis = g.daily;
    try { localStorage.setItem(SON_KEY, JSON.stringify({ durum, gecmis })); } catch {}
    setTimeout(() => bakimListeye(), 12000); // eşin eklediği ürünler önce gelsin
  }
  canliTazele();
  cizHepsi();
  return durum;
}

// Akış da haberler eskiyince aynı anahtarla kendi taramasını başlatır (akis.js haberTara).
export const taramaAnahtari = () => Boolean(anahtar());
export function taramaIste(is = "smarthome.yml") {
  return fetch(`${GH}/${is}/dispatches`, { method: "POST", headers: { Authorization: `Bearer ${anahtar()}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" }, body: JSON.stringify({ ref: "main" }) });
}
// Tarama 40-60 saniye sürer; veri değişince beklemeyi bırakır.
function yeniVeriyiBekle(soz = "") {
  const eski = durum.updatedAt;
  taraniyor = Date.now();
  [35000, 50000, 70000, 100000, 150000].forEach((ms, i, l) => setTimeout(async () => {
    if (!taraniyor) return;
    await loadSmartHomeData(true);
    if (durum.updatedAt !== eski) { taraniyor = 0; if (soz) showToast(soz); cizHepsi(); }
    else if (i === l.length - 1) { taraniyor = 0; if (soz) showToast("Tarama cevap vermedi, son bilinen durum gösteriliyor.", { type: "error" }); cizHepsi(); }
  }, ms));
}
// Uygulama açıkken veri 40 dakikadan eskiyse tarama kendiliğinden başlar; en çok 20 dakikada bir, anahtar varsa.
async function canliTazele() {
  const yas = smartHomeYasi();
  let son = 0;
  try { son = Number(localStorage.getItem(TAZELE_KEY)) || 0; } catch {}
  if (!anahtar() || document.hidden || taraniyor || (yas != null && yas < 40) || Date.now() - son < 20 * 60000) return;
  try { localStorage.setItem(TAZELE_KEY, String(Date.now())); } catch {}
  try {
    const r = await taramaIste();
    anahtarBozuk = anahtarHatasi(r);
    if (r.ok) yeniVeriyiBekle(); else console.warn("Akıllı ev taraması başlatılamadı:", r.status);
    cizHepsi();
  } catch (e) { console.warn("Akıllı ev taraması:", e); }
}
export async function triggerLiveSmartHomeFetch() {
  if (!anahtar()) { await loadSmartHomeData(true); anahtarIste("Cihazlara şimdi sordurmak için kontrol anahtarı gerekli."); return; }
  if (taraniyor) return;
  taraniyor = Date.now();
  renderSmartHomeView();
  try {
    const r = await taramaIste();
    anahtarBozuk = anahtarHatasi(r);
    if (!r.ok) throw new Error(anahtarBozuk ? `${anahtarBozuk}, sayfanın altından yenile.` : "Tarama başlatılamadı.");
    yeniVeriyiBekle("Ev verisi tazelendi.");
  } catch (e) { taraniyor = 0; showToast(anahtarBozuk ? e.message : "Tarama başlatılamadı, bağlantını kontrol et.", { type: "error" }); renderSmartHomeView(); }
}

// ---- kontrol anahtarı (yalnız bu telefonda durur) ----
function anahtarIste(soz) {
  showToast(soz, { type: "info" });
  const d = document.getElementById("smarthomeControlSettings");
  if (d) { d.open = true; d.scrollIntoView({ behavior: "smooth", block: "center" }); }
}
export async function saveSmartHomePat() {
  const v = (document.getElementById("smarthomePatInput")?.value || "").trim();
  if (!v) { showToast("Önce anahtarı yapıştır.", { type: "info" }); return; }
  try { localStorage.setItem(GH_PAT_KEY, v); localStorage.removeItem(TAZELE_KEY); } catch {}
  anahtarBozuk = "";
  document.getElementById("smarthomePatInput").blur();
  showToast("Anahtar kaydedildi, deniyorum…", { type: "info" });
  // Yeni anahtar hemen bir taramayla sınanır; çalışmıyorsa kişi burada öğrenir.
  try {
    const r = await taramaIste();
    anahtarBozuk = anahtarHatasi(r);
    if (r.ok) { showToast("Anahtar çalışıyor, evden haber geliyor. Diğer telefona ayrıca girilmeli."); yeniVeriyiBekle("Ev verisi tazelendi."); }
    else showToast(anahtarBozuk ? `${anahtarBozuk}, adımlara yeniden bak.` : "Anahtar kaydedildi ama GitHub şu an cevap vermiyor.", { type: "error" });
  } catch { showToast("Anahtar kaydedildi ama denenemedi, bağlantını kontrol et.", { type: "error" }); }
  renderSmartHomeView();
}
export function clearSmartHomePat() {
  try { localStorage.removeItem(GH_PAT_KEY); } catch {}
  if (state.shared && "ghControlPat" in state.shared) { state.shared.ghControlPat = ""; saveLocal(); pushSharedToCloud(); }
  showToast("Anahtar bu telefondan silindi.", { type: "info" });
  renderSmartHomeView();
}

// ---- ortak ayarlar ve işlem kaydı ----
const ayar = (k) => (state.shared.smartHomeCare || {})[k] || null;
function ayarYaz(k, v) {
  state.shared.smartHomeCare = { ...(state.shared.smartHomeCare || {}), [k]: { ...v, by: profileDisplayName(), updatedAt: Date.now() } };
  saveLocal();
  pushSharedToCloud();
}
function logla(device, title, type = "command") {
  const l = Array.isArray(state.shared.smartHomeActionLogs) ? state.shared.smartHomeActionLogs : [];
  state.shared.smartHomeActionLogs = [{ id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, ts: new Date().toISOString(), by: profileDisplayName(), device, title, type }, ...l].slice(0, 60);
  saveLocal();
  pushSharedToCloud();
}

// ---- odalar ----
const odalar = () => (durum.devices?.roborock?.odalar || []).map(o => ({ id: o.id, ad: ayar(`oda_${o.id}`)?.ad || o.ad || `Oda ${o.id}` }));
export function evOdaSec(id) { if (secili.has(id)) secili.delete(id); else secili.add(id); renderSmartHomeView(); }
export function evOdaAdi(id, ad) { ayarYaz(`oda_${id}`, { ad: String(ad || "").trim().slice(0, 30) }); renderSmartHomeView(); }
export function evOdaSupur() {
  const l = odalar().filter(o => secili.has(o.id));
  if (l.length) openSmartHomeConfirmModal("roborock", `oda_${l.map(o => o.id).join("_")}`, `${l.map(o => o.ad).join(", ")} süpürülsün`, "🧹");
}
const duz = (s) => String(s || "").toLocaleLowerCase("tr-TR").replace(/[ığüşöç]/g, c => ({ ı: "i", ğ: "g", ü: "u", ş: "s", ö: "o", ç: "c" })[c]).trim();
// "salon" ya da "mutfağı" gibi söylenen adları oda numarasına çevirir; bulunamayan varsa null.
// Sayılar birebir tutmalı ("oda 99" başka odaya gitmez) ve eksik söylenen ad tek bir odaya uymalı.
const sayilari = (s) => (s.match(/\d+/g) || []).join();
function odaBulAdla(ad) {
  const s = duz(ad), l = odalar().filter(o => sayilari(duz(o.ad)) === sayilari(s)), tam = l.find(o => duz(o.ad) === s);
  if (tam) return tam;
  // "salonu", "yatak odasını": söz oda adıyla başlıyorsa en uzun ad.
  const ekli = l.filter(o => duz(o.ad).length > 2 && s.startsWith(duz(o.ad))).sort((a, b) => b.ad.length - a.ad.length)[0];
  if (ekli) return ekli;
  // "mutfağı" → Mutfak: ilk dört harf, yalnız tek oda uyuyorsa.
  const yakin = s.length < 4 ? [] : l.filter(o => duz(o.ad).startsWith(s.slice(0, 4)));
  return yakin.length === 1 ? yakin[0] : null;
}
export function odaKomutu(adlar) {
  const l = (Array.isArray(adlar) ? adlar : [adlar]).filter(Boolean).map(odaBulAdla);
  return l.length && l.every(Boolean) ? `oda_${[...new Set(l.map(o => o.id))].join("_")}` : null;
}
export const odaAdlari = (komut = "") => odalar().filter(o => !komut || komut.split("_").includes(String(o.id))).map(o => o.ad);

// ---- sahneler ----
const SAHNE = {
  evden: { ikon: "🚪", ad: "Evden çıkıyoruz", adimlar: ["roborock:start", "xiaomi:mode_auto"] },
  uyku: { ikon: "🌙", ad: "Uyku", adimlar: ["roborock:dock", "xiaomi:mode_sleep"] },
  misafir: { ikon: "🛎️", ad: "Misafir geliyor", adimlar: ["roborock:start", "xiaomi:mode_auto", "neakasa:clean"] }
};
const salon = () => odalar().find(o => /salon|oturma|living/.test(duz(o.ad)));
const adimSecenek = () => [["roborock:start", "🧹 Süpürge bütün evi süpürsün"], ...(salon() ? [[`roborock:oda_${salon().id}`, `🧹 Süpürge yalnız bir yeri süpürsün: ${salon().ad}`]] : []), ["roborock:dock", "🏠 Süpürge istasyona dönsün"],
  ["xiaomi:mode_auto", "🌀 Hava temizleyici otomatikte çalışsın"], ["xiaomi:mode_sleep", "🌙 Hava temizleyici sessiz çalışsın"], ["xiaomi:power_off", "⚡ Hava temizleyici kapansın"],
  ["neakasa:clean", "🚽 Kum kabı temizlensin"], ["petzero:feed_1", "🍗 Luna'ya bir porsiyon mama"]];
const sahneAdimlari = (id) => ayar(`sahne_${id}`)?.adimlar || SAHNE[id].adimlar;
export function evSahneAc(id) {
  if (!anahtar()) { anahtarIste("Sahneler için kontrol anahtarı gerekli."); return; }
  bekleyen = { sahne: id, adimlar: [...sahneAdimlari(id)] };
  onayCiz();
}
// Aynı cihazdan tek adım seçilir: süpürge hem süpürüp hem istasyona dönemez.
export function evSahneAdim(k) {
  const l = bekleyen?.adimlar;
  if (!l) return;
  bekleyen.adimlar = l.includes(k) ? l.filter(x => x !== k) : [...l.filter(x => x.split(":")[0] !== k.split(":")[0]), k];
  onayCiz();
}
export async function evSahneCalistir() {
  const { sahne: id, adimlar } = bekleyen || {};
  if (!id || !adimlar.length) return;
  closeSmartHomeConfirmModal();
  if (adimlar.join() !== sahneAdimlari(id).join()) ayarYaz(`sahne_${id}`, { adimlar });
  await komutGonder("sahne", adimlar, SAHNE[id].ad);
}

// ---- komut ----
const genislet = (l) => l.flatMap(a => (a.startsWith("xiaomi:mode_") ? ["xiaomi:power_on", a] : [a]));
async function komutGonder(device, adimlar, ad) {
  if (!anahtar()) { anahtarIste("Komut göndermek için kontrol anahtarı gerekli."); return false; }
  const kimlik = `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  showToast(`📡 ${ad} gönderiliyor…`, { type: "info" });
  const komut = { id: kimlik, adimlar: genislet(adimlar), ts: Date.now() };
  // Eşin telefonu aynı anda yazarsa liste ezilebilir: yazdıktan sonra bakılır, komut düşmüşse yeniden eklenir.
  for (let deneme = 0; deneme < 3; deneme++) {
    const belge = await radarOku("evkomut"), eski = belge?.l || [];
    if (eski.some(x => x.id === kimlik) || (deneme && !belge)) break;
    if (!(await radarYaz("evkomut", { l: [...eski.filter(x => Date.now() - x.ts < 15 * 60000).slice(-9), komut] }))) {
      showToast("Buluta ulaşamadım, komut gönderilmedi.", { type: "error" });
      return false;
    }
  }
  try {
    const r = await fetch(`${GH}/smarthome-control.yml/dispatches`, { method: "POST", headers: { Authorization: `Bearer ${anahtar()}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" }, body: JSON.stringify({ ref: "main", inputs: { device: "komut", action: kimlik } }) });
    anahtarBozuk = anahtarHatasi(r);
    if (!r.ok) { showToast(anahtarBozuk ? `${anahtarBozuk}, sayfanın altından yenile.` : "Komut gönderilemedi.", { type: "error" }); renderSmartHomeView(); return false; }
  } catch { showToast("Komut gönderilemedi, bağlantını kontrol et.", { type: "error" }); return false; }
  logla(device, ad);
  showToast(`✅ ${ad}: yola çıktı, yaklaşık bir dakika sürer.`);
  renderSmartHomeView();
  sonucuBekle(kimlik, ad);
  return true;
}
function sonucuBekle(kimlik, ad) {
  let bitti = false;
  [25000, 35000, 45000, 60000, 80000, 110000, 160000].forEach((ms, i, l) => setTimeout(async () => {
    if (bitti) return;
    const s = coz(await radarOku("evsonuc"));
    if (s?.id === kimlik) {
      bitti = true;
      const olmayan = [...new Map((s.adimlar || []).filter(a => !a.tamam).map(a => [a.cihaz, a])).values()];
      showToast(olmayan.length ? `${ad}: ${olmayan.map(a => `${adi(a.cihaz)} yapamadı (${a.neden})`).join(", ")}` : `✅ ${ad}: tamam.`, olmayan.length ? { type: "error", duration: 8000 } : undefined);
      yeniVeriyiBekle();
    } else if (i === l.length - 1) { bitti = true; showToast(`${ad}: cihazdan cevap gelmedi, bir kez kontrol et.`, { type: "error", duration: 8000 }); }
  }, ms));
}
export const sahneOzeti = (id) => `${SAHNE[id].ad}: ${sahneAdimlari(id).map(k => adimSecenek().find(([a]) => a === k)?.[1].replace(/^\S+\s/, "") || k).join(", ")}`;
// JARVIS ve eski düğmeler buradan geçer.
export function sendSmartHomeCommand(device, action, label) {
  return SAHNE[action] && device === "sahne" ? komutGonder("sahne", sahneAdimlari(action), SAHNE[action].ad) : komutGonder(device, [`${device}:${action}`], label);
}

// ---- onay penceresi ----
function onayCiz() {
  let el = document.getElementById("shConfirmModal");
  if (!bekleyen) { if (el) el.innerHTML = ""; return; }
  if (!el) { el = document.createElement("div"); el.id = "shConfirmModal"; document.body.appendChild(el); }
  const { sahne: id, adimlar, device, action, label, icon, portion } = bekleyen, mama = device === "petzero" && action === "feed_pick", s = SAHNE[id];
  el.innerHTML = `<div class="sh-confirm-backdrop" onclick="if(event.target===this)closeSmartHomeConfirmModal()"><div class="sh-confirm-sheet">
    <div class="sh-confirm-icon">${s ? s.ikon : icon}</div>
    <div class="sh-confirm-title">${s ? s.ad : mama ? "Kaç porsiyon mama verilsin?" : escapeHtml(label)}</div>
    ${s ? `<div class="ev-adimlar">${adimSecenek().map(([k, ad]) => `<button class="${adimlar.includes(k) ? "acik" : ""}" onclick="evSahneAdim('${k}')"><i>${adimlar.includes(k) ? "✓" : ""}</i>${escapeHtml(ad)}</button>`).join("")}</div>` : ""}
    ${mama ? `<div class="ev-porsiyon">${[1, 2, 3, 4, 5, 6].map(n => `<button class="${portion === n ? "acik" : ""}" onclick="selectPetZeroPortion(${n})">${n}</button>`).join("")}</div>` : ""}
    <div class="sh-confirm-desc">${s ? "Seçimin bir dahaki sefere hatırlanır. " : ""}Cihaza ulaşması yaklaşık bir dakika sürer.</div>
    <div class="sh-confirm-actions"><button class="sh-confirm-cancel" onclick="closeSmartHomeConfirmModal()">Vazgeç</button><button class="sh-confirm-ok" ${s && !adimlar.length ? "disabled" : ""} onclick="${s ? "evSahneCalistir()" : "confirmSmartHomeAction()"}">${s ? "Başlat" : mama ? `${portion} porsiyon ver` : "Evet, gönder"}</button></div></div></div>`;
}
export function selectPetZeroPortion(n) { if (bekleyen) { bekleyen.portion = Math.max(1, Math.min(6, Number(n) || 1)); onayCiz(); } }
export function openSmartHomeConfirmModal(device, action, label, icon = "⚡") {
  if (!anahtar()) { anahtarIste("Komut göndermek için kontrol anahtarı gerekli."); return; }
  bekleyen = { device, action, label, icon, portion: 1 };
  onayCiz();
}
export function closeSmartHomeConfirmModal() { bekleyen = null; onayCiz(); }
export async function confirmSmartHomeAction() {
  if (!bekleyen?.device) return;
  const { device, action, label, portion } = bekleyen;
  closeSmartHomeConfirmModal();
  if (action.startsWith("oda_")) secili = new Set();
  await (action === "feed_pick" ? sendSmartHomeCommand(device, `feed_${portion}`, `${portion} porsiyon mama`) : sendSmartHomeCommand(device, action, label));
}

// ---- bakım ----
// Süpürgenin parçaları aynı anda çalışır: en hassas sayaç (30 saatlik sensör) günlük kullanımı verir, diğerleri ondan hesaplanır.
const PARCA = [
  { k: "robo_filtre", alan: "filter_pct", saat: 150, ad: "Süpürge filtresi", urun: "Roborock S8 filtresi" },
  { k: "robo_ana", alan: "main_brush_pct", saat: 300, ad: "Süpürge ana fırçası", urun: "Roborock S8 ana fırça" },
  { k: "robo_yan", alan: "side_brush_pct", saat: 200, ad: "Süpürge yan fırçası", urun: "Roborock S8 yan fırça" },
  { k: "robo_sensor", alan: "sensor_pct", saat: 30, ad: "Süpürge sensörlerini silme", urun: "" }
];
export function supurgeHizi() {
  const l = Object.keys(gecmis).sort().map(g => [Date.parse(g), gecmis[g]?.roborock?.sensor_pct]).filter(x => typeof x[1] === "number");
  let bas = 0;
  l.forEach((x, i) => { if (i && x[1] > l[i - 1][1] + 1) bas = i; }); // sayaç sıfırlandıysa ölçüm oradan başlar
  const s = l.slice(bas).slice(-30), gun = s.length > 1 ? (s.at(-1)[0] - s[0][0]) / GUN : 0, dus = s.length ? s[0][1] - s.at(-1)[1] : 0;
  return gun >= 3 && dus >= 2 ? dus * 0.3 / gun : null; // günde kaç saat
}
function getCareInfo(c) {
  const b = ayar(c.key), sure = Number(b?.cycleDays) || c.defaultDays;
  if (!b?.lastDate) return { sure, son: "", kalan: null };
  return { sure, son: b.lastDate, kalan: sure - Math.round((Date.parse(todayISO()) - Date.parse(b.lastDate)) / GUN) };
}
export function bakimTahmini() {
  const x = durum.devices?.xiaomi?.olcum, r = durum.devices?.roborock?.olcum, hiz = supurgeHizi(), l = [], gecen = Math.floor((smartHomeYasi() || 0) / 1440);
  if (typeof x?.filter_days === "number") l.push({ k: "xiaomi_filtre", ad: "Hava temizleyici filtresi", yuzde: x.filter_pct, kalan: x.filter_days - gecen, urun: "HEPA filtre (Xiaomi 4 Compact)", esik: 21 });
  PARCA.forEach(p => { const y = r?.[p.alan]; if (typeof y === "number") l.push({ k: p.k, ad: p.ad, yuzde: y, kalan: hiz ? Math.round(y / 100 * p.saat / hiz) - gecen : null, urun: p.urun, esik: 14 }); });
  CIHAZLAR.filter(c => c.careLabel).forEach(c => { const b = getCareInfo(c); l.push({ k: c.key, elle: true, ad: c.careLabel, kalan: b.kalan, sure: b.sure, son: b.son, urun: c.urun, esik: c.esik }); });
  return l.sort((a, b) => (a.kalan ?? 9999) - (b.kalan ?? 9999));
}
const bugundenSonra = (n) => new Date(Date.now() + n * GUN).toLocaleDateString("tr-TR", { day: "numeric", month: "long", ...(n > 300 ? { year: "numeric" } : {}) });
// Bitmeden listeye ekler. Her parça kendi döneminde bir kez eklenir; kişi listeden silerse yeniden gelmez.
function bakimListeye() {
  if (!ortakHazir() || (smartHomeYasi() ?? 9999) > 2880) return;
  const d = durum.devices || {}, l = bakimTahmini().filter(b => b.urun && b.kalan != null && b.kalan <= b.esik).map(b => ({ k: b.k, urun: b.urun, ara: b.elle ? Math.max(7, b.sure - b.esik - 1) : 45 }));
  if (d.petzero?.olcum?.food_low) l.push({ k: "mama", urun: "Kedi maması", ara: 7 });
  if (typeof d.neakasa?.olcum?.sand_percent === "number" && d.neakasa.olcum.sand_percent <= 25) l.push({ k: "kum", urun: "Kedi kumu", ara: 7 });
  const yeni = l.filter(b => { const t = ayar(`liste_${b.k}`)?.tarih; return !t || Date.parse(todayISO()) - Date.parse(t) > b.ara * GUN; });
  if (!yeni.length) return;
  yeni.forEach(b => ayarYaz(`liste_${b.k}`, { tarih: todayISO() }));
  const n = alisveriseEkle(yeni.map(b => ({ text: b.urun })));
  if (n) { saveLocal(); pushSharedToCloud(true); showToast(`🛒 ${yeni.map(b => b.urun).join(", ")} listeye eklendi, bitmek üzere.`); kanca(); }
}
export function resetDeviceCare(key) {
  const c = CIHAZLAR.find(x => x.key === key);
  if (!c) return;
  ayarYaz(key, { lastDate: todayISO(), cycleDays: getCareInfo(c).sure });
  logla(key, c.careLabel, "care");
  cizHepsi();
  showToast(`✅ ${c.careLabel} bugün yapıldı, ${getCareInfo(c).sure} gün sonra hatırlatırım.`);
}
export function editDeviceCareCycle(key) {
  const c = CIHAZLAR.find(x => x.key === key);
  if (!c) return;
  const v = prompt(`${c.careLabel} kaç günde bir yapılsın?`, String(getCareInfo(c).sure));
  if (v === null) return;
  ayarYaz(key, { lastDate: ayar(key)?.lastDate || todayISO(), cycleDays: Math.max(1, Math.min(365, Math.round(Number(v) || c.defaultDays))) });
  cizHepsi();
}

// ---- uyarılar ve tek cümle ----
const goruldu = (k, saat = 18) => { const t = Date.parse((state.shared?.smartHomeTaskAcks || {})[k]?.doneAt || ""); return t && Date.now() - t < saat * SAAT; };
export function completeSmartHomeTask(taskKey, deviceKey, title) {
  state.shared.smartHomeTaskAcks = { ...(state.shared.smartHomeTaskAcks || {}), [taskKey]: { doneAt: new Date().toISOString(), by: profileDisplayName() } };
  logla(deviceKey, title, "care");
  showToast("✅ Tamamlandı.");
  cizHepsi();
}
// Düz kesme işareti ("Luna'nın") düğmelerin onclick yazısını bozar; kıvrık olanı kullanılır.
export function getSmartHomeAlerts() {
  return CIHAZLAR.flatMap(c => {
    const d = durum.devices?.[c.key];
    if (!d?.connected || !["alert", "warn"].includes(d.status) || !d.alertText) return [];
    const title = d.alertText.replace(/^[^\wğüşıöçĞÜŞİÖÇ]+/, "").replace(/\\/g, "").replace(/'/g, "’").trim(), actionTaskKey = `${c.key}:${title.slice(0, 48)}`;
    if (goruldu(actionTaskKey)) return [];
    return [{ kind: "akilliev", icon: c.icon, title, badge: d.status === "alert" ? "🔴 Acil" : "🟡 Görev", urgent: d.status === "alert", actionTaskKey, deviceKey: c.key }];
  });
}
const donukGun = () => { const t = Date.parse(durum.devices?.petkit?.donuk || ""); return t ? Math.max(1, Math.floor((Date.now() - t) / GUN)) : 0; };
// Luna'nın olağandışı durumu; yalnız taze ölçümden söylenir.
export function lunaDurumu() {
  const n = durum.devices?.neakasa, o = n?.olcum || {}, son = Date.parse(o.last_visit || ""), taze = n?.connected && !n.eski && (smartHomeYasi() ?? 9999) < 360, saat = son ? (Date.now() - son) / SAAT : null, uyari = [];
  if (taze && saat >= 24) uyari.push(`Luna ${Math.floor(saat)} saattir kum kabını kullanmadı`);
  else if (taze && o.visits_avg && o.visits_24h != null && Math.abs(o.visits_24h - o.visits_avg) >= 2 && Math.abs(o.visits_24h - o.visits_avg) / o.visits_avg >= 0.4) uyari.push(`Luna son 24 saatte ${o.visits_24h} kez tuvalete gitti, olağanı ${tr(o.visits_avg)}`);
  if (o.weight_now && o.weight_before && Math.abs(o.weight_now - o.weight_before) >= 0.35) uyari.push(`Luna bir haftada ${tr(Math.abs(o.weight_now - o.weight_before), 1)} kg ${o.weight_now > o.weight_before ? "aldı" : "verdi"}`);
  return { o, son, saat, taze, uyari };
}
// Evin duruşu: ölçümlerden tek cümle. Bilinmeyen şey söylenmez; derece yalnız cihaz veriyorsa geçer.
export function evDurusu() {
  const y = smartHomeYasi(), x = durum.devices?.xiaomi, taze = (d) => d?.connected && !d.eski, l = lunaDurumu(), dert = getSmartHomeAlerts().length + l.uyari.length;
  if (y == null || y > 360) return y == null ? "Evden henüz haber yok" : "Evin sesi uzaktan geliyor, son hâli bu";
  const c = [dert > 1 ? "Ev biraz dertli" : dert ? "Evin bir isteği var" : "Ev sakin"], derece = taze(x) ? olcu(x, "Sıcaklık").match(/-?\d+(?:[.,]\d+)?/)?.[0] : "", pm = taze(x) ? x.olcum?.pm25 : null, r = durum.devices?.roborock;
  if (derece) c.push(`${Math.round(Number(derece.replace(",", ".")))} derece`);
  if (pm != null) c.push(pm <= 12 ? "havası pırıl pırıl" : pm <= 35 ? "havası temiz" : pm <= 75 ? "havası biraz ağır" : "havası ağır, pencere istiyor");
  if (taze(r) && /süpür|temizl/i.test(olcu(r, "Durum"))) c.push("süpürge iş başında");
  else if (l.taze && l.saat != null && l.saat < 1) c.push("Luna az önce ayaktaydı");
  return c.slice(0, 4).join(", ");
}
export const evGecmisi = () => gecmis;
export function evOzeti() {
  const y = smartHomeYasi(), u = getSmartHomeAlerts(), luna = lunaDurumu().uyari[0], yas = y == null ? "" : once(y * 60000), l = Object.values(durum.devices || {});
  if (y == null) return { ton: "eski", soz: "Evden henüz haber yok", alt: anahtar() ? "İlk tarama yaklaşık bir dakika sürer." : "Kontrol anahtarını girince cihazlar burada görünür." };
  if (u.length) return { ton: "is", soz: u[0].title.replace(/!+$/, ""), alt: `${u.length > 1 ? `${u.length - 1} konu daha var, ` : ""}bilgi ${yas}`, d: "Hallettim", i: `completeSmartHomeTask('${escapeHtml(u[0].actionTaskKey)}', '${u[0].deviceKey}', '${escapeHtml(u[0].title.replace(/['\\]/g, " "))}')` };
  if (luna && !goruldu("luna:uyari")) return { ton: "is", soz: luna, alt: "Bir kerelik olabilir. Zorlanıyorsa bekletme, yarın da sürerse özetini veterinere göster.", d: "Gördüm", i: "completeSmartHomeTask('luna:uyari', 'neakasa', 'Luna kontrol edildi')" };
  if (y > 180) return { ton: "eski", soz: `Evden ${y < 2880 ? `${Math.round(y / 60)} saattir` : `${Math.round(y / 1440)} gündür`} haber yok`, alt: anahtarBozuk ? `${anahtarBozuk}, sayfanın altından yenile.` : "Aşağıdakiler son bilinen durum.", d: "Şimdi sor", i: "triggerLiveSmartHomeFetch()" };
  const b = bakimTahmini().find(x => x.elle && x.kalan != null && x.kalan <= 0);
  if (b) return { ton: "is", soz: `${b.ad} vakti geldi`, alt: b.kalan ? `${-b.kalan} gün geçti` : "Son gün bugün", d: "Yaptım", i: `resetDeviceCare('${b.k}')` };
  if (donukGun() && !goruldu("petkit:donuk", 72)) return { ton: "is", soz: "Su pınarına gözünle bir bak", alt: `${donukGun()} gündür yeni bilgi göndermiyor. Yanındayken PetKit uygulamasını açarsan tazelenebilir.`, d: "Baktım", i: "completeSmartHomeTask('petkit:donuk', 'petkit', 'Su pınarına bakıldı')" };
  const n = l.filter(d => d.connected && !d.eski).length;
  return { ton: "iyi", soz: evDurusu(), alt: `${n === l.length ? "Bütün cihazlar" : `${l.length} cihazın ${n} tanesi`} cevap verdi, ${yas}` };
}
export async function sendCatSummaryNtfy() {
  const { o, uyari } = lunaDurumu(), z = durum.devices?.petzero;
  const ok = await sendNtfy({ title: "🐈 Luna'nın günü", message: [`Tuvalet: bugün ${o.visits_today ?? "?"} kez, olağanı ${o.visits_avg ? tr(o.visits_avg, 1) : "?"}`, o.weight_now ? `Kilo: ${tr(o.weight_now, 1)} kg` : "", z?.connected ? z.summary : "", donukGun() ? `Su: pınar ${donukGun()} gündür bilgi göndermiyor` : "", ...uyari].filter(Boolean).join("\n"), priority: uyari.length ? 4 : 3, tags: ["cat"] });
  showToast(ok ? "📲 Özet telefonuna gönderildi." : "Bildirim gönderilemedi, Ayarlar'dan bu telefonun bildirimini aç.", { type: ok ? "success" : "error" });
}

// ---- ekran ----
export function setSmartHomeSubTab(s) { sekme = s === "bitkiler" ? "bitkiler" : "cihazlar"; renderSmartHomeView(); }
export function setSmartHomeTrendMetric(m) { grafik = m; renderSmartHomeView(); }
const olcu = (d, ad) => { const m = (d?.metrics || []).find(x => String(x).includes(ad)); return m ? String(m).split(":").slice(1).join(":").trim() : ""; };
function cumle(key, d) {
  const o = d.olcum || {};
  if (d.alertText) return d.alertText.replace(/^[^\wğüşıöçĞÜŞİÖÇ]+/, "");
  if (key === "neakasa") return `${o.sand_percent != null ? `Kum %${o.sand_percent}, ` : ""}çöp haznesi ${o.bucket_full ? "dolu" : "dolmadı"}${o.needs_cleaning ? ", temizlik sırası bekliyor" : ""}`;
  if (key === "petkit") return donukGun() ? `Su durumu bilinmiyor. ${donukGun()} gündür aynı değerler geliyor; PetKit uygulamasını pınarın yanında açınca tazelenir.` : `Su ${o.lack_water ? "azaldı" : "var"}${o.battery_percent != null ? `, pil %${o.battery_percent}` : ""}`;
  if (key === "roborock") return `${olcu(d, "Durum").replace(/^[^\wğüşıöçĞÜŞİÖÇ]+/, "")}, pil %${o.battery ?? "?"}${olcu(d, "Son") ? `, son tur ${olcu(d, "Son")}` : ""}`;
  if (key === "xiaomi") return o.power_on === false ? "Kapalı" : `Hava ${o.pm25 == null ? "ölçülmedi" : o.pm25 <= 15 ? "çok iyi" : o.pm25 <= 35 ? "iyi" : o.pm25 <= 75 ? "orta" : "kötü"}${o.pm25 != null ? ` (PM2.5 ${o.pm25})` : ""}, ${(o.mode || "").toLocaleLowerCase("tr-TR")} modda`;
  return `Hazne ${o.food_low ? "boşalıyor" : (olcu(d, "Mama Haznesi") || "normal").toLocaleLowerCase("tr-TR")}, pil ${(olcu(d, "Pil") || "?").toLocaleLowerCase("tr-TR")}`;
}
function rozet(key, d) {
  if (!d?.connected) return ["", d?.status === "unconfigured" ? "Bağlı değil" : "Cevap yok"];
  const t = Date.parse(d.olculdu || durum.updatedAt || ""), eski = d.eski || Date.now() - t > 3 * SAAT;
  if (d.status === "alert") return ["kotu", "Bakılmalı"];
  if (key === "petkit" && donukGun()) return ["eski", "Bilgi eski"];
  return [eski ? "eski" : d.status === "warn" ? "eski" : "iyi", once(Date.now() - t)];
}
function lunaHtml() {
  const { o, son, saat, uyari } = lunaDurumu(), z = durum.devices?.petzero, fark = o.weight_now && o.weight_before ? o.weight_now - o.weight_before : null, porsiyon = olcu(z, "Otomatik");
  if (!durum.devices?.neakasa) return "";
  return `<div class="card ev-luna ${uyari.length ? "uyari" : ""}"><div class="row"><div><b>🐈 Luna</b><small>${uyari.length ? "Haber vereyim dedim: " + escapeHtml(uyari.join(". ")) + "." : o.visits_avg ? "Her şey olağan görünüyor" : "Olağan düzenini öğreniyorum"}</small></div><button class="kk-d ${uyari.length ? "dolu" : ""}" onclick="kkPanel('lunavet')">Veterinere özet</button></div>
    <div class="ev-uc"><div><b>${o.visits_today ?? "–"}</b><small>bugün tuvalet</small><small>${o.visits_avg ? `olağanı ${tr(o.visits_avg, 1)}` : ""}</small></div><div><b>${son ? new Date(son).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "–"}</b><small>son ziyaret</small><small>${saat != null ? once(saat * SAAT) : ""}</small></div><div><b>${o.weight_now || o.cat_weight_kg ? tr(o.weight_now || o.cat_weight_kg, 1) : "–"}</b><small>kg</small><small>${fark == null ? "" : Math.abs(fark) < 0.05 ? "değişmedi" : `haftada ${fark > 0 ? "+" : "−"}${tr(Math.abs(fark), 1)}`}</small></div></div>
    <div class="ev-satir"><span>🍗 Mama</span><b>${z?.connected ? `${o.food_low || z.olcum?.food_low ? "azaldı" : "var"}${porsiyon ? `, son otomatik öğün ${escapeHtml(porsiyon)}` : ""}` : "bilinmiyor"}</b></div>
    <div class="ev-satir"><span>💧 Su</span><b>${donukGun() ? `bilinmiyor, bilgi ${donukGun()} günlük` : durum.devices?.petkit?.connected ? (durum.devices.petkit.olcum?.lack_water ? "azaldı" : "var") : "bilinmiyor"}</b></div></div>`;
}
const GRAFIK = { tuvalet: ["🚽 Tuvalet", (g) => g?.neakasa?.visitsMax, 0], kilo: ["⚖️ Kilo", (g) => g?.neakasa?.weightLast, 1], su: ["💧 Su", (g) => g?.petkit?.drinksMax, 0], hava: ["🌬️ Hava (PM2.5)", (g) => g?.xiaomi?.pm25Avg, 0] };
function grafikHtml() {
  const gunler = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * GUN + 3 * SAAT).toISOString().slice(0, 10)), var_ = Object.keys(GRAFIK).filter(k => gunler.some(g => GRAFIK[k][1](gecmis[g]) != null));
  if (!var_.length) return "";
  const k = var_.includes(grafik) ? grafik : var_[0], [, oku, basamak] = GRAFIK[k], v = gunler.map(g => oku(gecmis[g]) ?? null), dolu = v.filter(x => x != null), en = Math.max(...dolu), az = k === "kilo" ? Math.min(...dolu) - 0.5 : 0;
  return `<div class="card sh-trend-card"><div class="row"><b>Son 14 gün</b><small class="muted">ortalama ${tr(dolu.reduce((a, b) => a + b, 0) / dolu.length, 1)}</small></div><div class="chip-wrap" style="margin-top:8px;">${var_.map(x => `<button class="chip ${x === k ? "active-cyan" : ""}" onclick="setSmartHomeTrendMetric('${x}')">${GRAFIK[x][0]}</button>`).join("")}</div>
    <div class="ev-cubuk">${v.map((x, i) => `<div><small>${x == null ? "" : tr(x, basamak)}</small><i class="${i === 13 ? "bugun" : ""}" style="height:${x == null ? 2 : Math.max(5, Math.round((x - az) / ((en - az) || 1) * 62))}px"></i><small>${Number(gunler[i].slice(8))}</small></div>`).join("")}</div></div>`;
}
function odaHtml() {
  const l = odalar();
  if (!l.length) return `<small class="muted">Odalar bir sonraki taramada gelir. Gelmezse Roborock uygulamasında harita odalara bölünmemiş demektir.</small>`;
  return `<div class="ev-odalar">${l.map(o => `<button class="chip ${secili.has(o.id) ? "active-cyan" : ""}" onclick="evOdaSec(${o.id})">${escapeHtml(o.ad)}</button>`).join("")}</div>${secili.size ? `<button class="btn btn-primary ev-genis" onclick="evOdaSupur()">🧹 Seçili ${secili.size} odayı süpür</button>` : ""}
    <details class="ev-ayrinti"><summary>Oda adlarını düzelt</summary>${l.map(o => `<label>${o.id}<input value="${escapeHtml(o.ad)}" maxlength="30" onchange="evOdaAdi(${o.id}, this.value)" /></label>`).join("")}</details>`;
}
function cihazHtml(c) {
  const d = durum.devices?.[c.key];
  if (!d) return "";
  const [ton, soz] = rozet(c.key, d);
  return `<div class="card ev-cihaz"><div class="ev-bas"><i>${c.icon}</i><div><b>${c.name}</b><small>${escapeHtml(d.connected ? cumle(c.key, d) : d.summary || "")}</small></div><span class="ev-rozet ${ton}">${soz}</span></div>
    ${d.connected ? `<div class="ev-dugme">${(KOMUT[c.key] || []).map(([a, ad]) => `<button class="kk-d" onclick="openSmartHomeConfirmModal('${c.key}','${a}','${escapeHtml(`${c.name}: ${ad.replace(/^\S+\s/, "")}`)}','${c.icon}')">${ad}</button>`).join("")}${c.key === "petzero" ? `<a class="kk-d" href="smartlife://">📹 Kamera</a>` : ""}${c.key === "petkit" ? `<a class="kk-d" href="petkit://">PetKit'i aç</a>` : ""}</div>` : ""}
    ${c.key === "roborock" && d.connected ? odaHtml() : ""}
    ${(d.metrics || []).length ? `<details class="ev-ayrinti"><summary>Bütün ölçümler</summary>${d.metrics.map(m => { const [a, ...b] = String(m).split(":"); return `<div class="ev-satir"><span>${escapeHtml(a)}</span><b>${escapeHtml(b.join(":").trim())}</b></div>`; }).join("")}</details>` : ""}</div>`;
}
function bakimHtml() {
  const l = bakimTahmini();
  if (!l.length) return "";
  const satir = (b) => `<div class="ev-bakim"><div><b>${b.ad}</b><small class="${b.kalan != null && b.kalan <= 3 ? "gecti" : ""}">${b.kalan == null ? (b.elle ? "Son değişimi bilmiyorum" : `%${b.yuzde}, kullanım hızını ölçüyorum`) : b.kalan < 0 ? `${-b.kalan} gün geçti` : b.kalan === 0 ? "Bugün" : `yaklaşık ${bugundenSonra(b.kalan)}${b.kalan < 60 ? `, ${b.kalan} gün` : ""}${b.yuzde != null ? ` (%${b.yuzde})` : ""}`}</small></div>${b.elle ? `<button class="kk-d" onclick="editDeviceCareCycle('${b.k}')">${b.sure} günde bir</button><button class="kk-d dolu" onclick="resetDeviceCare('${b.k}')">Yaptım</button>` : ""}</div>`;
  const uzak = l.filter(b => b.kalan > 90 && !b.elle), yakin = l.filter(b => !uzak.includes(b));
  return `<div class="card" id="evBakim"><b>🧰 Bakım</b><small class="muted" style="display:block;">Bitmeden alışveriş listesine kendim eklerim.</small>${yakin.map(satir).join("")}${uzak.length ? `<details class="ev-ayrinti"><summary>Üç aydan uzun süre yeten ${uzak.length} parça</summary>${uzak.map(satir).join("")}</details>` : ""}</div>`;
}
function ekranHtml() {
  const bar = `<div class="ev-sekme"><button class="chip ${sekme === "cihazlar" ? "active" : ""}" onclick="setSmartHomeSubTab('cihazlar')">🏠 Ev</button><button class="chip ${sekme === "bitkiler" ? "active" : ""}" onclick="setSmartHomeSubTab('bitkiler')">🪴 Bitki doktoru</button></div>`;
  if (sekme === "bitkiler") return bar + renderBitkiPanelHtml();
  const o = evOzeti(), log = Array.isArray(state.shared?.smartHomeActionLogs) ? state.shared.smartHomeActionLogs : [], pat = anahtar();
  return `${bar}${o.ton === "iyi" ? "" : `<p class="ev-durus">${escapeHtml(evDurusu())}.</p>`}<div class="card ev-durum ${o.ton}"><div><b>${escapeHtml(o.soz)}</b><small>${escapeHtml(o.alt || "")}</small></div><div class="ev-dugme">${o.d ? `<button class="kk-d dolu" onclick="${o.i}">${o.d}</button>` : ""}${o.d !== "Şimdi sor" ? `<button class="kk-d" ${taraniyor ? "disabled" : ""} onclick="triggerLiveSmartHomeFetch()">${taraniyor ? "Cihazlara soruluyor…" : "🔄 Tazele"}</button>` : ""}</div></div>
    <div class="ev-sahneler">${Object.entries(SAHNE).map(([k, s]) => `<button onclick="evSahneAc('${k}')"><i>${s.ikon}</i>${s.ad}</button>`).join("")}</div>
    ${lunaHtml()}${CIHAZLAR.slice().sort((a, b) => ["roborock", "xiaomi", "neakasa", "petzero", "petkit"].indexOf(a.key) - ["roborock", "xiaomi", "neakasa", "petzero", "petkit"].indexOf(b.key)).map(cihazHtml).join("")}
    ${bakimHtml()}${grafikHtml()}${window.evGrubuKarti?.() || ""}
    <div class="card"><details><summary><b>Son işlemler</b></summary>${log.slice(0, 12).map(l => `<div class="ev-satir"><span>${l.type === "care" ? "✅" : "📡"} ${escapeHtml(l.by || "")}: ${escapeHtml(l.title || "")}</span><b>${l.ts ? new Date(l.ts).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""}</b></div>`).join("") || `<small class="muted">Henüz kayıt yok.</small>`}</details></div>
    <div class="card"><details id="smarthomeControlSettings" ${pat && !anahtarBozuk ? "" : "open"}><summary><b>🔑 Kontrol anahtarı ${anahtarBozuk ? "yenilenmeli" : pat ? "kayıtlı" : "gerekli"}</b></summary><small class="muted" style="display:block;margin:8px 0;">Cihaza komut vermek ve hemen sormak için gerekir, yalnız bu telefonda durur. Kimseye gönderme, sohbete yazma.</small>
      <ol class="muted" style="margin:0 0 10px;padding-left:20px;font-size:13px;line-height:1.5;"><li><a href="${ANAHTAR_YENI}" target="_blank" rel="noopener" style="color:#93c5fd;font-weight:700;">GitHub'da yeni anahtar aç</a>, ad ve yetki hazır gelir.</li><li>Repository access altında Only select repositories'e dokun, arslanlife'ı seç.</li><li>Generate token'a bas, çıkan anahtarı kopyala, aşağıya yapıştır.</li></ol>
      <div class="row" style="gap:6px;"><input id="smarthomePatInput" type="password" placeholder="${pat ? "Yenisini yapıştır" : "github_pat_..."}" style="flex:1;min-width:0;" /><button class="kk-d dolu" onclick="saveSmartHomePat()">Kaydet</button>${pat ? `<button class="kk-d" onclick="clearSmartHomePat()">Sil</button>` : ""}</div></details></div>`;
}
export function renderSmartHomeView() {
  const view = document.getElementById("view-akilliev");
  if (!view) return;
  let box = document.getElementById("akilliev-content");
  if (!box) { box = document.createElement("div"); box.id = "akilliev-content"; view.appendChild(box); }
  if (box.contains(document.activeElement) && document.activeElement.tagName === "INPUT") return; // yazarken ekran değişmesin
  const acik = [...box.querySelectorAll("details")].map(d => d.open);
  try {
    box.innerHTML = ekranHtml();
    const d = box.querySelectorAll("details");
    if (d.length === acik.length) d.forEach((x, i) => { x.open = acik[i] || (x.id === "smarthomeControlSettings" && x.open); });
  } catch (e) { console.warn("Akıllı ev ekranı:", e); box.innerHTML = `<div class="card"><b>Akıllı ev ekranı yüklenemedi</b><small class="muted" style="display:block;">${escapeHtml(e?.message || "")}</small></div>`; }
}

// Uygulama yeniden açılınca aynı sekmeye dönmek için (js/son-yer.js).
export const akillievYeri = () => [["setSmartHomeSubTab", sekme]];
