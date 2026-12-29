// Film bölümünün tam ekranı: kart destesi, gizli seçim, fragman akışı, defter gibi sayfalar aynı kutuda açılır.
import { cagir, filmIs } from "./film-veri.js?v=9.48.10";

// Buluttan gelen değişiklikte ekran baştan yazılmaz: eski ve yeni çizim karşılaştırılır, yalnız değişen parça yerine konur.
// Böylece parmağın altındaki kart, afişler, kaydırma ve yazılan metin olduğu gibi kalır.
const ayniKutu = (a, b) => a.nodeType === 1 && b.nodeType === 1 && a.cloneNode(false).isEqualNode(b.cloneNode(false));
function parcaDegis(canli, eski, yeni) {
  if (eski.isEqualNode(yeni)) return;
  const c = [...canli.childNodes], e = [...eski.childNodes], y = [...yeni.childNodes];
  if ((eski.nodeType === 11 || ayniKutu(eski, yeni)) && e.length === y.length && c.length === e.length) { e.forEach((x, i) => parcaDegis(c[i], x, y[i])); return; }
  if (eski.nodeType === 11) canli.replaceChildren(yeni.cloneNode(true)); else canli.replaceWith(yeni.cloneNode(true));
}
const parca = (html) => { const t = document.createElement("template"); t.innerHTML = html; return t.content; };
export function yaz(kap, html) { kap.innerHTML = html; kap._cizim = html; }
export function yamala(kap, html) {
  if (kap._cizim === html) return false;
  if (kap._cizim === undefined) kap.innerHTML = html; else parcaDegis(kap, parca(kap._cizim), parca(html));
  kap._cizim = html;
  return true;
}

let acik = null; // { ad, ciz, kapan }
const kutu = () => document.getElementById("filmTam");
export const tamAd = () => acik?.ad || "";
export function tamAc(ad, ciz, { kapan, sinif = "" } = {}) {
  if (acik && acik.ad !== ad) acik.kapan?.();
  acik = { ad, ciz, kapan };
  const k = kutu();
  if (!k) return;
  k.className = `tam-${ad} ${sinif}`;
  document.body.classList.add("film-tam");
  tamCiz();
  k.scrollTop = 0;
}
export function tamCiz() {
  const k = kutu();
  if (!acik || !k) return;
  const y = k.scrollTop;
  yaz(k, acik.ciz());
  k.scrollTop = y;
  acik.sonra?.();
}
// Eşin yazdığı bir şey gelince: açık ekranda yalnız değişen yer güncellenir.
export function tamTazele() {
  const k = kutu();
  if (acik && k && yamala(k, acik.ciz())) acik.sonra?.();
}
// Çizimden sonra elle bağlanacak iş (sürükleme gibi).
export function tamSonra(f) { if (acik) { acik.sonra = f; f(); } }
let kapaninca = null;
export const tamKapaninca = (f) => { kapaninca = f; };
export function tamKapat() {
  const a = acik, k = kutu();
  acik = null;
  a?.kapan?.();
  if (k) { k.className = "hidden"; k.innerHTML = ""; }
  document.body.classList.remove("film-tam");
  kapaninca?.();
  document.dispatchEvent(new CustomEvent("tam-kapandi"));
}
export const tamBaslik = (ad, alt = "", sag = "") => `<header class="ft-bas"><button aria-label="Kapat" onclick="${cagir("tamKapat")}">✕</button><div><b>${ad}</b>${alt ? `<small>${alt}</small>` : ""}</div>${sag}</header>`;
filmIs({ tamKapat });
