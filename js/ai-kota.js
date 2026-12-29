// Ayarlar'daki yapay zekâ kotası kartı: bugün kaç istek ve kaç saat video harcandı, günde kaç kanal videosu izlensin.
// Google kalan hakkı söylemez; üç yerin sayaçları toplanır: bu telefon (kota.js), uygulama kapalıyken çalışan sunucu (bildirim/jarvis.js) ve GitHub taramaları (scripts/ai_kota.py).
import { state, saveLocal, escapeHtml as e } from "./state.js?v=9.48.10";
import { pushPersonalToCloud, radarOku } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { kotaGun, kotaListe } from "./kota.js?v=9.48.10";
import { kapiAl, kapiKota } from "./jarvis-kapi.js?v=9.48.10";
import { akisAlan } from "./akis-sayi.js?v=9.48.10";

const VIDEO_SN = 8 * 3600, SECENEK = [0, 5, 10, 15, 20, 30], VARSAYILAN = 15;
let tarama = null, iz = "", bak = 0, acik = false, ciz = () => {};
export const aiKotaHook = (f) => { ciz = f; };
// Kapalı başlar: tek satır özet görünür, dokununca bütün detay gelir.
export function aiKotaAc() { acik = !acik; ciz(); }
export const videoGunluk = () => { const n = akisAlan().videoGunluk; return SECENEK.includes(n) ? n : VARSAYILAN; };
export function videoGunlukYaz(n) {
  if (!SECENEK.includes(n)) return;
  akisAlan().videoGunluk = n;
  saveLocal(); pushPersonalToCloud(true); ciz();
  showToast(n ? `Günde en çok ${n} kanal videosu. Sonraki taramada geçerli.` : "Kanal videoları durdu. Paylaştıkların yine izlenir.", { type: "success" });
}
async function getir() {
  bak = Date.now();
  const anahtar = String(state.config.geminiKey || "").trim();
  if (anahtar && crypto.subtle) iz = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(anahtar)))].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 10);
  const [d] = await Promise.all([radarOku("aikota"), kapiAl()]);
  if (d) tarama = d; else bak = Date.now() - 240000;
  ciz();
}

// Hesap ekrandan ayrıdır: { ayni, satir: [{ ad, n, sinir, doldu, tarama }], video: { n, sn } }
export function kotaTopla({ telefon, kapi, tarama: t, iz: benim, gun }) {
  const taze = t?.gun === gun ? t : null, ayni = !t?.iz || !benim || t.iz === benim, m = new Map();
  const koy = (ad, n, ek = {}) => { const x = m.get(ad) || { ad, n: 0, sinir: 0, doldu: false, tarama: 0 }; m.set(ad, { ...x, n: x.n + n, sinir: x.sinir || ek.sinir || 0, doldu: x.doldu || Boolean(ek.doldu) }); };
  telefon.filter(x => x.ad.startsWith("gemini-")).forEach(x => koy(x.ad, x.n, x));
  Object.entries(kapi).filter(([ad]) => ad.startsWith("gemini-")).forEach(([ad, n]) => koy(ad, n));
  // Taramanın anahtarı başka bir projedense hakkı da ayrıdır, toplanmaz.
  if (ayni) Object.entries(taze?.n || {}).forEach(([ad, n]) => { koy(ad, n); m.get(ad).tarama = n; });
  if (ayni) m.forEach(x => { x.sinir ||= Number(t?.sinir?.[x.ad]) || 0; x.doldu ||= Boolean(taze?.doldu?.includes(x.ad)); });
  const ayri = ayni ? [] : Object.entries(taze?.n || {}).map(([ad, n]) => ({ ad, n, sinir: Number(t.sinir?.[ad]) || 0, doldu: Boolean(taze.doldu?.includes(ad)), tarama: n }));
  const tSn = Number(taze?.video?.sn) || 0, kSn = Number(kapi.videosn) || 0;
  const sirala = (l) => l.sort((a, b) => b.n - a.n);
  return { ayni, satir: sirala([...m.values()]), ayri: sirala(ayri), video: { n: Number(taze?.video?.video) || 0, sn: ayni ? tSn + kSn : Math.max(tSn, kSn) } };
}
const ad = (m) => e(m.replace(/^gemini-/, "Gemini ").replace(/-/g, " "));
const saat = (sn) => { const d = Math.round(sn / 60), s = Math.floor(d / 60); return s ? `${s} sa${d % 60 ? ` ${d % 60} dk` : ""}` : `${d} dk`; };
const renk = (y) => (y >= 90 ? "kotu" : y >= 70 ? "orta" : "iyi");
const cubuk = (y) => `<div class="ay-cubuk"><u class="${renk(y)}" style="width:${Math.min(100, Math.max(1.5, y))}%"></u></div>`;
const satir = (x) => { const y = x.doldu ? 100 : x.sinir ? x.n / x.sinir * 100 : 0; return `<div class="ay-kota"><div><span>${ad(x.ad)}</span><small>${x.doldu ? "bugün doldu" : x.sinir ? `${x.n} / ${x.sinir}` : `${x.n} istek`}</small></div>${x.sinir || x.doldu ? cubuk(y) : ""}</div>`; };

export function aiKotaHtml() {
  if (Date.now() - bak > 300000) getir().catch(h => console.warn("Yapay zekâ kotası:", h?.message));
  const t = kotaTopla({ telefon: kotaListe(), kapi: kapiKota(), tarama, iz, gun: kotaGun() }), hepsi = [...t.satir, ...t.ayri], vy = t.video.sn / VIDEO_SN * 100;
  const dolan = hepsi.filter(x => x.doldu).length, enCok = Math.max(vy, ...hepsi.map(x => (x.doldu ? 100 : x.sinir ? x.n / x.sinir * 100 : 0))), n = hepsi.reduce((a, x) => a + x.n, 0), secili = videoGunluk();
  return `<div class="card ay-dolu${acik ? "" : " kapali"}"><div class="mk-satir ay-durum" role="button" aria-expanded="${acik}" onclick="aiKotaAc()"><i class="${renk(enCok)}"></i><b>Yapay zekâ kotası</b><small>${dolan && !acik ? `${dolan} model doldu` : `bugün ${n} istek`}</small><span class="ay-ok${acik ? " acik" : ""}">›</span></div>${!acik ? "</div>" : `
    ${t.satir.map(satir).join("")}${t.ayri.length ? `<p class="muted">Taramalar ayrı anahtarla çalışıyor:</p>${t.ayri.map(satir).join("")}` : ""}
    <div class="ay-kota"><div><span>YouTube videosu izleme</span><small>${saat(t.video.sn)} / 8 saat</small></div>${cubuk(vy)}</div>
    ${(state.config.profile || "alperen") === "alperen" ? `<div class="ay-video"><b>Günde kaç kanal videosu izleyeyim?</b><div class="ay-sec">${SECENEK.map(s => `<button type="button"${s === secili ? ' class="acik"' : ""} aria-pressed="${s === secili}" onclick="videoGunlukYaz(${s})">${s || "Kapalı"}</button>`).join("")}</div>${secili > 15 ? `<p class="muted">Ücretsiz hesapta videolara günde 7 saat ayırıyorum, 1 saat paylaştıklarına kalıyor. Videolar uzunsa sayı ${secili} olmadan süre dolabilir.</p>` : ""}</div>` : ""}
    <p class="muted">Google kalan hakkı söylemediği için kendim sayıyorum. Sınırı, ilk dolduğu gün öğrenip yazarım. Haklar sabah 10 ya da 11'de yenilenir.</p></div>`}`;
}
