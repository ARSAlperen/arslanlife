// Yarım okunan: haberin metnini paragraflara böler, en son hangi paragrafta kalındığını saklar, açınca oradan devam ettirir.
// state.akis.yarim = [{ id, p, n, ts, kart }] kişiseldir, en çok altı kayıt, on dört gün. Kartın kısa kopyası da saklanır: haber akıştan düşse de açılır.
import { state, saveLocal, escapeHtml as e } from "./state.js?v=9.48.10";
import { pushPersonalToCloud } from "./firebase.js?v=9.48.10";
import { akisAlan } from "./akis-sayi.js?v=9.48.10";
import { kartKonuMu } from "./suzgec.js?v=9.48.10";

const OMUR = 14 * 86400000, EN_COK = 6;
export function yarimlar() {
  const a = akisAlan();
  if (!Array.isArray(a.yarim)) a.yarim = [];
  return a.yarim.filter(x => x?.id && x.kart?.title && Date.now() - x.ts < OMUR && !kartKonuMu(x.kart));
}
export const yarimKart = (id) => yarimlar().find(x => x.id === id)?.kart || null;

// Metinde satır boşluğu varsa oradan, yoksa iki üç cümlede bir bölünür. Bölüm sayısı metne bağlıdır, aynı metin hep aynı bölünür.
export function paragraflar(metin) {
  const l = [];
  String(metin || "").split(/\n+/).map(x => x.trim()).filter(Boolean).forEach(p => {
    let b = "";
    // Cümle sonu: noktalamadan sonra boşluk. "3.5" ve "10. bölüm" bölünmez.
    p.split(/(?<=(?<!\d)[.!?…]["”')]*)\s+/).forEach(c => { b += `${b ? " " : ""}${c}`; if (b.length > 210) { l.push(b); b = ""; } });
    if (b.trim()) { if (b.trim().length < 60 && l.length) l[l.length - 1] += ` ${b.trim()}`; else l.push(b.trim()); }
  });
  return l;
}
export function metinHtml(c, sozluk) {
  const k = yarimlar().find(x => x.id === c.id), l = paragraflar(c.deep || c.summary), p = k ? Math.min(k.p, l.length - 1) : -1;
  return `<div class="ay-metin" data-yarim="${e(c.id)}"${c.dil === "en" ? ' lang="en"' : ""}>${l.map((x, i) => `${i === p && p > 0 ? '<small class="ay-isaret">Burada kalmıştın</small>' : ""}<p data-par="${i}">${sozluk(x, c.glossary)}</p>`).join("")}</div>`;
}

let zaman = null, bekliyor = false;
const yaz = () => { bekliyor = true; clearTimeout(zaman); zaman = setTimeout(yarimYaz, 1500); };
export function yarimYaz() { clearTimeout(zaman); if (!bekliyor) return; bekliyor = false; saveLocal(); pushPersonalToCloud(); }
export function yarimSil(id) {
  const a = akisAlan(), n = (a.yarim || []).length;
  a.yarim = (a.yarim || []).filter(x => x.id !== id);
  if (a.yarim.length !== n) yaz();
}
// Kaydırma kutusunda görünen yere bakar. Son paragrafın sonu göründüyse haber okunmuştur ve kayıt silinir.
// okundu: kapatırken ilk ekran okunmuş sayılacak kadar açık kaldıysa, hiç kaydırılmasa da sığmayan ilk paragraf kalınan yerdir.
export function yarimBak(kutu, kart, okundu = false) {
  const ic = kutu?.querySelector("[data-yarim]"), l = ic ? [...ic.querySelectorAll("[data-par]")] : [];
  if (!kart || !l.length || !kutu.clientHeight) return;
  const k = kutu.getBoundingClientRect();
  if (l.at(-1).getBoundingClientRect().bottom <= k.bottom + 12) { yarimSil(kart.id); return; }
  let p = l.findIndex(x => x.getBoundingClientRect().bottom > k.top + 24);
  if (p === 0 && okundu) p = l.findIndex(x => x.getBoundingClientRect().bottom > k.bottom);
  if (p < 1) return;
  const a = akisAlan(), eski = yarimlar(), var1 = eski.find(x => x.id === kart.id);
  if (var1?.p === p) return;
  const { id, title, summary, deep, image, url, source, category, isNews, publishedAt, why, glossary, tags, konu } = kart;
  a.yarim = [{ id, p, n: l.length, ts: Date.now(), kart: JSON.parse(JSON.stringify({ id, title, summary, deep, image, url, source, category, isNews, publishedAt, why, glossary, tags, konu })) }, ...eski.filter(x => x.id !== id)].slice(0, EN_COK);
  yaz();
}
export function yarimGit(kutu, id) {
  const k = yarimlar().find(x => x.id === id), hedef = kutu?.querySelector(".ay-isaret") || (k?.p > 0 ? kutu?.querySelector(`[data-par="${k.p}"]`) : null);
  if (hedef) kutu.scrollTop += hedef.getBoundingClientRect().top - kutu.getBoundingClientRect().top - 14;
}
// Akışın başındaki küçük satır: en son yarım kalan haber.
export function yarimSatir() {
  const k = yarimlar()[0];
  if (!k || !state.akis) return "";
  return `<div class="ay-satir"><button onclick="event.stopPropagation();openAkisDetail('${e(k.id)}')"><small>Yarım kaldı, ${Math.max(1, k.n - k.p)} paragraf var</small><b>${e(k.kart.title)}</b></button><button onclick="event.stopPropagation();akisYarimSil('${e(k.id)}')" aria-label="Devam etmeyeceğim">✕</button></div>`;
}
