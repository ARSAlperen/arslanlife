// Satın almanın tam ekran sayfaları: film bölümünün kutusunu kullanır, geri dönülecek sayfaları sırada tutar.
import { escapeHtml as e } from "./state.js?v=9.48.10";
import { filmIs, tik, cagir } from "./film-veri.js?v=9.48.10";
import { tamAc, tamCiz, tamTazele, tamKapat, tamAd } from "./film-tam.js?v=9.48.10";
import { satinCiz } from "./satin-veri.js?v=9.48.10";

let yigin = [], gecis = false; // [{ ad, ciz }]
const goster = () => { const s = yigin.at(-1); gecis = true; tamAc(`sa${s.ad}`, s.ciz, { sinif: "sa-tam", kapan: () => { if (!gecis) { yigin = []; setTimeout(satinCiz, 0); } } }); gecis = false; };
export function saAc(ad, ciz) {
  if (yigin.at(-1)?.ad === ad) yigin.pop();
  yigin.push({ ad, ciz });
  goster();
}
export const saAcik = () => (tamAd().startsWith("sa") && yigin.length ? yigin.at(-1).ad : "");
export const saCiz = () => { if (saAcik()) tamCiz(); };
export const saTazele = () => { if (saAcik()) tamTazele(); };
export function saGeri() { yigin.pop(); if (yigin.length) goster(); else tamKapat(); }
filmIs({ saGeri });
export const bas = (ad, alt = "", sag = "") => `<header class="ft-bas"><button aria-label="${yigin.length > 1 ? "Geri" : "Kapat"}" ${tik("saGeri")}>${yigin.length > 1 ? "‹" : "✕"}</button><div><b>${e(ad)}</b>${alt ? `<small>${e(alt)}</small>` : ""}</div>${sag}</header>`;
// Kutuya yazılanı düğme işine taşır.
export const girdi = (ad, ...a) => cagir(ad, ...a).replace(/\)$/, ",encodeURIComponent(this.value))");
export const deger = (id) => (document.getElementById(id)?.value || "").trim();
export { e, tik, cagir, filmIs as saIs };
