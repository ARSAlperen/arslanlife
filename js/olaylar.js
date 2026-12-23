// Olay günlüğü: her modülün önemli kayıtlarını tek bir ortak zaman çizgisine yazar.
// Firestore: rooms/{oda}/olaylar/{olayId} = { ts, by, modul, tip, baslik, ayrinti }
// Eklemeli ve güvenlidir: mevcut verilere dokunmaz. Bağlantı yoksa olaylar cihazda bekler,
// bağlantı gelince gönderilir. Yazma hatası uygulamanın hiçbir işlevini engellemez.
import { state, saveLocal, escapeHtml } from "./state.js?v=8.54.0";
import { getCloudHandles } from "./firebase.js?v=8.54.0";
import { konuMu } from "./suzgec.js?v=8.54.0";

const YEREL_SINIR = 300;
const MODUL_SIMGE = {
  spor: "🏋️", beslenme: "🥗", liste: "✅", ev: "🏠", film: "🎬", muzik: "🎵",
  kitap: "📚", seyahat: "✈️", etkinlik: "🎟️", jarvis: "🤖", akis: "⚡", mekan: "📍", ilac: "💊", diger: "•"
};
let gonderiliyor = false;
let filtre = "hepsi";
let sonYuklenen = [];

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

// Gönderilmemiş olayları buluta yazar. Bağlantı yoksa sessizce çıkar, sonraki çağrıda dener.
export async function flushOlaylar() {
  if (gonderiliyor) return;
  const h = getCloudHandles();
  if (!h) return;
  const bekleyen = (state.olaylar || []).filter(o => !o.synced).slice(0, 25);
  if (!bekleyen.length) return;
  gonderiliyor = true;
  try {
    for (const o of bekleyen) {
      await h.sdk.setDoc(h.sdk.doc(h.db, "rooms", h.room, "olaylar", o.id), {
        ts: o.ts, by: o.by, modul: o.modul, tip: o.tip, baslik: o.baslik, ayrinti: o.ayrinti || ""
      });
      o.synced = true;
    }
    saveLocal();
  } catch (e) {
    console.warn("Olaylar buluta yazılamadı (sonra denenecek):", e?.code || e?.message || e);
  } finally {
    gonderiliyor = false;
  }
}

export async function olaylariGetir(adet = 150) {
  const gorunur = (o) => o.modul !== "gebelik" && !konuMu(`${o.baslik} | ${o.ayrinti}`), yerel = (state.olaylar || []).filter(gorunur).map(o => ({ ...o }));
  const h = getCloudHandles();
  if (!h) return yerel;
  try {
    const q = h.sdk.query(h.sdk.collection(h.db, "rooms", h.room, "olaylar"), h.sdk.orderBy("ts", "desc"), h.sdk.limit(adet));
    const snap = await h.sdk.getDocs(q);
    const harita = new Map();
    snap.forEach(d => harita.set(d.id, { id: d.id, ...d.data(), synced: true }));
    yerel.forEach(o => { if (!harita.has(o.id)) harita.set(o.id, o); });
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
  return by === "zeynep" ? "Zeynep" : by === "alperen" ? "Alperen" : (by || "");
}

function ciz() {
  const kutu = document.getElementById("olayListe");
  const chipKutu = document.getElementById("olayFiltre");
  if (!kutu) return;
  const moduller = Array.from(new Set(sonYuklenen.map(o => o.modul))).sort();
  if (chipKutu) {
    chipKutu.innerHTML = ["hepsi", ...moduller].map(m =>
      `<button type="button" class="btn btn-xs ${filtre === m ? "btn-green" : "btn-ghost"}" onclick="setOlayFilter('${escapeHtml(m)}')">${m === "hepsi" ? "Hepsi" : (MODUL_SIMGE[m] || MODUL_SIMGE.diger) + " " + escapeHtml(m)}</button>`
    ).join("");
  }
  const liste = sonYuklenen.filter(o => filtre === "hepsi" || o.modul === filtre);
  if (!liste.length) {
    kutu.innerHTML = `<div class="muted" style="padding:14px 4px;">Henüz kayıt yok. Antrenman bitirdiğinde, görev tamamladığında ya da öğün eklediğinde burada görünür.</div>`;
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
      <div style="flex:1;min-width:0;">
        <div style="font-size:13px;font-weight:600;">${escapeHtml(o.baslik || "")}</div>
        ${o.ayrinti ? `<div style="font-size:11.5px;color:var(--muted);margin-top:1px;">${escapeHtml(o.ayrinti)}</div>` : ""}
      </div>
      <div style="text-align:right;flex-shrink:0;">
        <div style="font-size:11px;color:var(--muted);">${escapeHtml(saat)}</div>
        <div style="font-size:10.5px;color:var(--muted);">${escapeHtml(kisiAdi(o.by))}</div>
      </div>
    </div>`;
  }).join("");
}

export async function openZamanCizgisi() {
  const modal = document.getElementById("olayModal");
  if (!modal) return;
  modal.classList.remove("hidden");
  filtre = "hepsi";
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
