// Olay günlüğü: her modülün önemli kayıtlarını tek bir ortak zaman çizgisine yazar.
// Firestore: rooms/{oda}/olaylar/{olayId} = { ts, by, modul, tip, baslik, ayrinti }
// Eklemeli ve güvenlidir: mevcut verilere dokunmaz. Bağlantı yoksa olaylar cihazda bekler,
// bağlantı gelince gönderilir. Yazma hatası uygulamanın hiçbir işlevini engellemez.
import { state, saveLocal, escapeHtml } from "./state.js?v=8.97.2";
import { getCloudHandles, pushSharedToCloud } from "./firebase.js?v=8.97.2";
import { eseBildir } from "./jarvis-beyin.js?v=8.97.2";
import { konuMu } from "./suzgec.js?v=8.97.2";

const YEREL_SINIR = 300;
const MODUL_SIMGE = {
  spor: "🏋️", beslenme: "🥗", liste: "✅", ev: "🏠", film: "🎬", muzik: "🎵",
  kitap: "📚", seyahat: "✈️", etkinlik: "🎟️", jarvis: "🤖", akis: "⚡", mekan: "📍", ilac: "💊", diger: "•"
};
const MODUL_ADI = { spor: "Spor", beslenme: "Beslenme", liste: "İşler", ev: "Para", film: "Film", muzik: "Müzik", kitap: "Kitap", seyahat: "Gezi", etkinlik: "Ajanda", jarvis: "JARVIS", akis: "Akış", mekan: "Mekan", ilac: "İlaç" };
let gonderiliyor = false;
let filtre = "hepsi";
let gunSec = "";
let sonYuklenen = [];
const gunNo = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const YER = { spor: ["spor"], beslenme: ["beslenme"], liste: ["liste", "gorev"], ev: ["ev", "fatura"], harcama: ["ev", "harcama"], film: ["film"], muzik: ["muzik"], kitap: ["kitap"], seyahat: ["seyahat"], etkinlik: ["etkinlik"], jarvis: ["jarvis"], akis: ["akis"], mekan: ["mekan"], ilac: ["araclar", "ilac"] };
const olayYeri = (o) => YER[o.tip] || YER[o.modul];
let gitFn = () => {};
export const olayGitKur = (fn) => { gitFn = fn; };
export function olayaGit(id) {
  const y = olayYeri(sonYuklenen.find(o => o.id === id) || {});
  if (!y) return;
  closeZamanCizgisi();
  gitFn(y);
}
// Kalp: shared.olayKalp [{ id: "<olay>_<kişi>", updatedAt, olay, by, deleted }]; 60 günden eskiler düşer.
const kalpler = () => (Array.isArray(state.shared.olayKalp) ? state.shared.olayKalp : []);
const kalpVar = (id, by) => kalpler().some(k => k.olay === id && k.by === by && !k.deleted);
export function olayKalp(id) {
  const o = sonYuklenen.find(x => x.id === id), ben = profil(), now = Date.now();
  if (!o) return;
  const k = kalpler().find(x => x.olay === id && x.by === ben), ilk = !k;
  if (k) Object.assign(k, { deleted: !k.deleted, updatedAt: now });
  else state.shared.olayKalp = [...kalpler().filter(x => x.updatedAt > now - 60 * 86400000), { id: `${id}_${ben}`, updatedAt: now, olay: id, by: ben, deleted: false }];
  saveLocal();
  pushSharedToCloud();
  if (ilk && o.by && o.by !== ben && o.by !== "ikimiz") eseBildir(`❤️ ${kisiAdi(ben)}`, o.baslik || "Bir şeyini beğendi", { git: "zaman" });
  ciz();
}
export function setOlayGun(g) { gunSec = gunSec === g ? "" : g; ciz(); }

function profil() {
  return state.config?.profile || "alperen";
}

function kisalt(t, n) {
  const s = String(t == null ? "" : t).replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

// Bir modülde önemli bir şey olunca çağır: logOlay("spor", "antrenman", "Üst A", "54 dk • 7.200 kg")
export function logOlay(modul, tip, baslik, ayrinti = "") {
  try {
    if (!Array.isArray(state.olaylar)) state.olaylar = [];
    const ts = Date.now();
    state.olaylar.unshift({
      id: `${ts}-${Math.random().toString(36).slice(2, 7)}`,
      ts,
      by: profil(),
      modul: String(modul || "diger"),
      tip: String(tip || "kayit"),
      baslik: kisalt(baslik, 120),
      ayrinti: kisalt(ayrinti, 240),
      synced: false
    });
    if (state.olaylar.length > YEREL_SINIR) state.olaylar.length = YEREL_SINIR;
    saveLocal();
    flushOlaylar();
  } catch (e) {
    console.warn("Olay kaydedilemedi:", e);
  }
}

// Kimliği belli olayları işler (js/cizgi.js): aynı kimlik varsa üstüne yazılır, deleted olan listede görünmez.
export function olaylariIsle(l) {
  const kalan = (Array.isArray(state.olaylar) ? state.olaylar : []).filter(o => !l.some(x => x.id === o.id));
  const yeni = l.map(o => ({ ...o, baslik: kisalt(o.baslik, 120), ayrinti: kisalt(o.ayrinti, 240), synced: false }));
  state.olaylar = [...yeni, ...kalan].sort((a, b) => (!!a.synced - !!b.synced) || (b.ts || 0) - (a.ts || 0)).slice(0, YEREL_SINIR).sort((a, b) => (b.ts || 0) - (a.ts || 0));
  saveLocal();
  flushOlaylar();
}

// Gönderilmemiş olayları buluta yazar. Bağlantı yoksa sessizce çıkar, sonraki çağrıda dener.
export async function flushOlaylar() {
  if (gonderiliyor) return;
  const h = getCloudHandles();
  if (!h) return;
  const bekleyen = (state.olaylar || []).filter(o => !o.synced).slice(0, 25);
  if (!bekleyen.length) return;
  gonderiliyor = true;
  let bitti = false;
  try {
    for (const o of bekleyen) {
      await h.sdk.setDoc(h.sdk.doc(h.db, "rooms", h.room, "olaylar", o.id), {
        ts: o.ts, by: o.by, modul: o.modul, tip: o.tip, baslik: o.baslik, ayrinti: o.ayrinti || "", ...(o.deleted ? { deleted: true } : {})
      });
      o.synced = true;
    }
    saveLocal();
    bitti = true;
  } catch (e) {
    console.warn("Olaylar buluta yazılamadı (sonra denenecek):", e?.code || e?.message || e);
  } finally {
    gonderiliyor = false;
  }
  if (bitti && (state.olaylar || []).some(o => !o.synced)) return flushOlaylar();
}

export async function olaylariGetir(adet = 150) {
  const gorunur = (o) => !o.deleted && o.modul !== "gebelik" && !konuMu(`${o.baslik} | ${o.ayrinti}`), hepsi = (state.olaylar || []).map(o => ({ ...o })), yerel = hepsi.filter(gorunur);
  const h = getCloudHandles();
  if (!h) return yerel;
  try {
    const q = h.sdk.query(h.sdk.collection(h.db, "rooms", h.room, "olaylar"), h.sdk.orderBy("ts", "desc"), h.sdk.limit(adet));
    const snap = await h.sdk.getDocs(q);
    const harita = new Map();
    snap.forEach(d => harita.set(d.id, { id: d.id, ...d.data(), synced: true }));
    hepsi.forEach(o => { if (!o.synced || !harita.has(o.id)) harita.set(o.id, o); }); // gönderilmemiş yerel hâl buluttakinden yenidir
    return Array.from(harita.values()).filter(gorunur).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, adet);
  } catch (e) {
    console.warn("Olaylar okunamadı, yerel liste gösteriliyor:", e?.code || e?.message || e);
    return yerel.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  }
}

function gunEtiketi(ts) {
  const d = new Date(ts);
  const bugun = new Date();
  const dun = new Date(Date.now() - 86400000);
  const ayni = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (ayni(d, bugun)) return "Bugün";
  if (ayni(d, dun)) return "Dün";
  return d.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });
}

function kisiAdi(by) {
  return by === "zeynep" ? "Zeynep" : by === "alperen" ? "Alperen" : by === "ikimiz" ? "İkiniz" : (by || "");
}

function ciz() {
  const kutu = document.getElementById("olayListe");
  const chipKutu = document.getElementById("olayFiltre");
  if (!kutu) return;
  const serit = document.getElementById("olaySerit");
  if (serit) serit.innerHTML = [...Array(7)].map((_, i) => { const t = Date.now() - (6 - i) * 86400000, g = gunNo(t), n = sonYuklenen.filter(o => gunNo(o.ts) === g).length; return `<button type="button" class="${gunSec === g ? "sec" : ""}" ${n ? "" : "disabled"} onclick="setOlayGun('${g}')"><small>${i === 6 ? "Bugün" : new Date(t).toLocaleDateString("tr-TR", { weekday: "short" })}</small><b>${n || "·"}</b></button>`; }).join("");
  const moduller = Array.from(new Set(sonYuklenen.map(o => o.modul))).sort();
  if (chipKutu) {
    chipKutu.innerHTML = ["hepsi", ...moduller].map(m =>
      `<button type="button" class="btn btn-xs ${filtre === m ? "btn-green" : "btn-ghost"}" onclick="setOlayFilter('${escapeHtml(m)}')">${m === "hepsi" ? "Hepsi" : (MODUL_SIMGE[m] || MODUL_SIMGE.diger) + " " + (MODUL_ADI[m] || "Diğer")}</button>`
    ).join("");
  }
  const liste = sonYuklenen.filter(o => (filtre === "hepsi" || o.modul === filtre) && (!gunSec || gunNo(o.ts) === gunSec));
  if (!liste.length) {
    kutu.innerHTML = `<div class="muted" style="padding:14px 4px;">Henüz kayıt yok. Antrenman bitirdiğinde, görev tamamladığında, film izlediğinde, bir yere gittiğinde ya da şarkı gönderdiğinde burada görünür.</div>`;
    return;
  }
  let sonGun = "";
  kutu.innerHTML = liste.map(o => {
    const gun = gunEtiketi(o.ts);
    const baslik = gun !== sonGun ? `<div style="margin:12px 0 4px;font-weight:700;font-size:12.5px;color:var(--muted);">${escapeHtml(gun)}</div>` : "";
    sonGun = gun;
    const saat = new Date(o.ts).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    return `${baslik}<div class="home-task-row" style="gap:8px;align-items:flex-start;">
      <span style="font-size:17px;line-height:1.3;">${MODUL_SIMGE[o.modul] || MODUL_SIMGE.diger}</span>
      <div style="flex:1;min-width:0;" ${olayYeri(o) ? `role="button" onclick="olayaGit('${escapeHtml(o.id)}')"` : ""}>
        <div style="font-size:13px;font-weight:600;">${escapeHtml(o.baslik || "")}</div>
        ${o.ayrinti ? `<div style="font-size:11.5px;color:var(--muted);margin-top:1px;">${escapeHtml(o.ayrinti)}</div>` : ""}
      </div>
      <div style="text-align:right;flex-shrink:0;">
        <div style="font-size:11px;color:var(--muted);">${escapeHtml(saat)}</div>
        <div style="font-size:10.5px;color:var(--muted);">${escapeHtml(kisiAdi(o.by))}</div>
      </div>
      <button type="button" class="olay-kalp" aria-label="Beğen" onclick="olayKalp('${escapeHtml(o.id)}')">${kalpVar(o.id, "alperen") && kalpVar(o.id, "zeynep") ? "💞" : kalpVar(o.id, profil()) ? "❤️" : kalpVar(o.id, "alperen") || kalpVar(o.id, "zeynep") ? "💗" : "🤍"}</button>
    </div>`;
  }).join("");
}

export async function openZamanCizgisi() {
  const modal = document.getElementById("olayModal");
  if (!modal) return;
  modal.classList.remove("hidden");
  filtre = "hepsi";
  gunSec = "";
  const kutu = document.getElementById("olayListe");
  if (kutu) kutu.innerHTML = `<div class="muted" style="padding:14px 4px;">Yükleniyor...</div>`;
  sonYuklenen = await olaylariGetir();
  ciz();
  flushOlaylar();
}

export function closeZamanCizgisi() {
  document.getElementById("olayModal")?.classList.add("hidden");
}

export function setOlayFilter(m) {
  filtre = m || "hepsi";
  ciz();
}
