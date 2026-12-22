// Yer bilinci: kayıtlı bir yerdeyken uygulama açılınca işe yarayan ekran öne gelir.
// Koordinatlar yalnız bu telefonda (localStorage) durur: buluta, Gemini'ye ve depoya gitmez.
import { state, todayISO, escapeHtml } from "./state.js?v=8.29.0";
import { showToast } from "./ui.js?v=8.29.0";

const SAKLA = "arslanlife_yerler", MENZIL = 150, SESSIZ = 3 * 3600000;
export const YER_TUR = { market: { ikon: "🛒", ad: "Market", ekran: "liste" }, salon: { ikon: "🏋️", ad: "Spor salonu", ekran: "spor" }, hastane: { ikon: "🩺", ad: "Hastane", ekran: "gebelik" } };
let burasi = null, acBak = () => {};
export function yerHook(cb) { acBak = cb; }
export function yerler() { try { const l = JSON.parse(localStorage.getItem(SAKLA)); return Array.isArray(l) ? l.filter(y => y && YER_TUR[y.tur]) : []; } catch { return []; } }
function yaz(l) { try { localStorage.setItem(SAKLA, JSON.stringify(l.slice(0, 30))); } catch { throw new Error("Yer kaydedilemedi"); } }
const konum = (kesin) => new Promise((ok, no) => {
  if (!navigator.geolocation) { no(new Error("Bu cihazda konum yok")); return; }
  navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude, sapma: p.coords.accuracy || 0 }),
    e => no(new Error(e.code === 1 ? "Konum izni kapalı. iPhone Ayarlar'dan izin vermelisin" : "Konum alınamadı, biraz sonra tekrar dene")), { enableHighAccuracy: kesin, timeout: 9000, maximumAge: kesin ? 0 : 20000 });
});
export function metre(a, b) {
  const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r;
  return Math.sqrt(x * x + y * y) * 6371000;
}
export async function yerKaydet(tur, ad = "") {
  if (!YER_TUR[tur]) throw new Error("Burası market mi, spor salonu mu, hastane mi?");
  const k = await konum(true);
  if (k.sapma > 200) throw new Error("Konum yeterince kesin değil, açık bir yerde tekrar dene");
  const l = yerler(), v = l.find(y => y.tur === tur && metre(y, k) < MENZIL), y = { id: v?.id || Date.now(), tur, ad: String(ad || v?.ad || YER_TUR[tur].ad).slice(0, 40), lat: k.lat, lng: k.lng };
  yaz([y, ...l.filter(x => x.id !== y.id)]);
  return y;
}
export function yerSil(id) { yaz(yerler().filter(y => y.id !== id)); burasi = burasi?.id === id ? null : burasi; yerCiz(); }

function soz(y) {
  if (y.tur === "market") {
    const n = Object.values(state.shared.alisveris || {}).flat().filter(x => x && !x.deleted && !x.done).length;
    return n ? { metin: `${y.ad}: listede ${n} ürün var`, dugme: "Listeyi aç" } : null;
  }
  if (y.tur === "salon") {
    if (state.spor?.activeSession || (state.spor?.history || []).some(h => h && !h.deleted && h.date === todayISO())) return null;
    return { metin: `${y.ad}: bugünün programı hazır`, dugme: "Programı aç" };
  }
  const q = (state.shared.pregnancy?.questions || []).filter(x => x && !x.done).length;
  return q ? { metin: `${y.ad}: doktora ${q} sorunuz var`, dugme: "Soruları aç" } : null;
}
// Kayıtlı yer yoksa konum hiç istenmez. anaEkran: kişi ana ekranda bekliyorsa ilgili ekran kendiliğinden açılır.
let sonBakis = 0;
export async function yerBak(anaEkran) {
  const l = yerler();
  if (!l.length || Date.now() - sonBakis < 60000) return;
  sonBakis = Date.now();
  let k = null;
  try { k = await konum(false); } catch { return; }
  // Sapma büyükse tahmin yürütülmez.
  const y = k.sapma > 300 ? null : l.map(x => ({ x, m: metre(x, k) })).filter(z => z.m <= MENZIL + Math.min(100, k.sapma)).sort((a, b) => a.m - b.m)[0]?.x;
  burasi = y && soz(y) ? y : null;
  yerCiz();
  if (!burasi) return;
  let acilan = {};
  try { acilan = JSON.parse(localStorage.getItem(`${SAKLA}_son`)) || {}; } catch {}
  if (Date.now() - (acilan[y.id] || 0) < SESSIZ || !anaEkran()) return;
  try { localStorage.setItem(`${SAKLA}_son`, JSON.stringify({ ...acilan, [y.id]: Date.now() })); } catch {}
  yerAc();
  showToast(`${YER_TUR[y.tur].ikon} ${soz(y)?.metin || y.ad}`);
}
export function yerAc() { if (burasi) acBak(YER_TUR[burasi.tur].ekran, burasi.tur); }
export function yerCiz() {
  const el = document.getElementById("yerKart"), s = burasi && soz(burasi);
  if (el) el.innerHTML = s ? `<button class="jv-sirada" onclick="yerAc()"><b>${YER_TUR[burasi.tur].ikon}</b><span></span><span>${escapeHtml(s.metin)}</span><b style="color:var(--accent);">${s.dugme}</b></button>` : "";
}
export function yerHtml() {
  return `<b>📍 Yerlerim</b><div class="muted" style="margin-top:4px;">Kayıtlı bir yerdeyken uygulamayı açarsan ilgili ekran öne gelir. Konumun yalnız bu telefonda kalır; uygulama kapalıyken bakamam.</div>
    ${yerler().map(y => `<div class="jv-not"><span>${YER_TUR[y.tur].ikon} ${escapeHtml(y.ad)}</span><button class="btn btn-xs btn-ghost" title="Sil" onclick="yerSil(${y.id})">🗑️</button></div>`).join("")}
    <div class="muted" style="margin-top:10px;">Şu an oradaysan dokun:</div><div class="chip-wrap" style="margin-top:6px;">${Object.entries(YER_TUR).map(([k, t]) => `<button class="chip" onclick="jarvisYerEkle('${k}')">${t.ikon} Burası ${t.ad.toLocaleLowerCase("tr-TR")}</button>`).join("")}</div>`;
}
