// Günlük hak sayacı: hangi modele ve aramaya bugün kaç istek gitti, sınırı kaç. Yalnız bu telefonda durur, hiçbir modülü içe aktarmaz.
// Sınır tahmin edilmez: Google "doldu" derken söylediği sayı öğrenilip saklanır. Google'ın günü Kaliforniya gece yarısında yenilenir.
const DEPO = "arslanlife_kota";
export const kotaGun = () => gunAdi();
const gunAdi = () => new Date().toLocaleDateString("sv", { timeZone: "America/Los_Angeles" });
function oku() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(DEPO)); } catch {}
  o = o && typeof o === "object" ? o : {};
  return o.gun === gunAdi() ? o : { gun: gunAdi(), n: {}, doldu: {}, sinir: o.sinir || {} };
}
const yaz = (o) => { try { localStorage.setItem(DEPO, JSON.stringify(o)); } catch {} };
export function kotaSay(ad) { const o = oku(); o.n[ad] = (o.n[ad] || 0) + 1; yaz(o); }
export function kotaDoldu(ad, hata) {
  const v = (hata?.error?.details || []).flatMap(d => d?.violations || []).find(x => /PerDay/i.test(x?.quotaId || "")), o = oku(), s = Number(v?.quotaValue);
  o.doldu[ad] = 1;
  if (s > 0) o.sinir[ad] = s;
  yaz(o);
}
// Günlük hakkın %85'i geçildiyse ya da bugün dolduysa true: çağıran hafif modele geçer.
export function kotaAz(ad) { const o = oku(); return Boolean(o.doldu[ad]) || (o.sinir[ad] > 0 && (o.n[ad] || 0) >= o.sinir[ad] * 0.85); }
export function kotaListe() {
  const o = oku();
  return [...new Set([...Object.keys(o.n), ...Object.keys(o.doldu)])].map(ad => ({ ad, n: o.n[ad] || 0, sinir: o.sinir[ad] || 0, doldu: Boolean(o.doldu[ad]) })).sort((a, b) => b.n - a.n);
}
