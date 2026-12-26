// Film bölümünün tam ekranı: kart destesi, gizli seçim, fragman akışı, defter gibi sayfalar aynı kutuda açılır.
import { cagir, filmIs } from "./film-veri.js?v=9.2.2";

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
  k.innerHTML = acik.ciz();
  k.scrollTop = y;
  acik.sonra?.();
}
// Çizimden sonra elle bağlanacak iş (sürükleme gibi).
export function tamSonra(f) { if (acik) { acik.sonra = f; f(); } }
export function tamKapat() {
  const a = acik, k = kutu();
  acik = null;
  a?.kapan?.();
  if (k) { k.className = "hidden"; k.innerHTML = ""; }
  document.body.classList.remove("film-tam");
}
export const tamBaslik = (ad, alt = "", sag = "") => `<header class="ft-bas"><button aria-label="Kapat" onclick="${cagir("tamKapat")}">✕</button><div><b>${ad}</b>${alt ? `<small>${alt}</small>` : ""}</div>${sag}</header>`;
filmIs({ tamKapat });
