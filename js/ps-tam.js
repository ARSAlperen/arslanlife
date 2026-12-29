// PlayStation bölümünün tam ekran sayfaları: film bölümünün kutusunu kullanır, geri dönülecek sayfaları sırada tutar.
import { escapeHtml } from "./state.js?v=9.48.10";
import { filmIs, tik, cagir } from "./film-veri.js?v=9.48.10";
import { tamAc, tamCiz, tamKapat, tamSonra, tamAd } from "./film-tam.js?v=9.48.10";
import { kapak, psCiz, paketli, indirimde, tl, kalanGun, gunSoz } from "./ps-veri.js?v=9.48.10";

let yigin = []; // [{ ad, ciz, sonra }]
const goster = () => { const s = yigin.at(-1); tamAc(`ps${s.ad}`, s.ciz, { sinif: "ps-tam", kapan: kapandi }); tamSonra(s.sonra || (() => {})); };
let gecis = false;
function kapandi() { if (gecis) return; yigin = []; setTimeout(psCiz, 0); }
export function psAc(ad, ciz, { sonra } = {}) {
  gecis = true;
  if (yigin.at(-1)?.ad === ad) yigin.pop();
  yigin.push({ ad, ciz, sonra });
  goster();
  gecis = false;
  const k = document.getElementById("filmTam");
  if (k) k.scrollTop = 0;
}
export const psTamCiz = () => { if (yigin.length && tamAd() === `ps${yigin.at(-1).ad}`) tamCiz(); };
export const psTamAd = () => (tamAd().startsWith("ps") && yigin.length ? yigin.at(-1).ad : "");
filmIs({ psGeri: () => { yigin.pop(); if (!yigin.length) { tamKapat(); return; } gecis = true; goster(); gecis = false; } });
export const psBas = (ad, alt = "", sag = "") => `<header class="ft-bas"><button aria-label="${yigin.length > 1 ? "Geri" : "Kapat"}" ${tik("psGeri")}>${yigin.length > 1 ? "‹" : "✕"}</button><div><b>${escapeHtml(ad)}</b>${alt ? `<small>${escapeHtml(alt)}</small>` : ""}</div>${sag}</header>`;

// ---------- ortak parçalar ----------
export const rozet = (o) => {
  if (o.gidis && kalanGun(o.gidis) >= 0) return `<i class="git">${gunSoz(kalanGun(o.gidis))}</i>`;
  if (o.sahip === "satin") return "<i>✓</i>";
  if (paketli(o) || o.sahip === "plus") return '<i class="plus" aria-label="PS Plus">+</i>';
  return indirimde(o) ? `<i class="ind">%${o.f.yuzde}</i>` : "";
};
export const karo = (o, alt = "") => `<button class="pg-karo" aria-label="${escapeHtml(o.ad)}" ${tik("psOyun", o.kod, o.ad)}>${kapak(o)}${rozet(o)}<small>${escapeHtml(alt || o.ad)}</small></button>`;
export const raf = (baslik, l, { sag = "", alt = () => "", git = "" } = {}) => (l.length ? `<section class="fv-raf"><h3>${git ? `<button class="pg-baslik" onclick="${git}">${baslik} ›</button>` : baslik}${sag ? `<span>${sag}</span>` : ""}</h3><div class="fv-sira">${l.map(o => karo(o, alt(o))).join("")}</div></section>` : "");
export const satir = (o, alt = "", sag = "") => `<div class="fv-satir" data-kayit="ps-${escapeHtml(o.kod)}"><div class="ac" role="button" tabindex="0" ${tik("psOyun", o.kod, o.ad)}><span class="pg-kucuk">${kapak(o, 160)}</span><span><b>${escapeHtml(o.ad)}</b>${alt ? `<small>${alt}</small>` : ""}</span></div>${sag}</div>`;
export const fiyatSoz = (o) => (o.f ? (indirimde(o) ? `<em class="pg-f">${tl(o.f.fiyat)}</em> <s>${tl(o.f.taban)}</s>` : tl(o.f.taban)) : "");
export const cip = (l, sec, is) => `<div class="fv-cip">${l.map(([k, ad]) => `<button class="${k === sec ? "sec" : ""}" ${tik(is, k)}>${ad}</button>`).join("")}</div>`;
// Kutuya yazılanı düğme işine taşır.
export const girdi = (ad, ...a) => cagir(ad, ...a).replace(/\)$/, ",encodeURIComponent(this.value))");
export { tik, cagir, filmIs as psIs, escapeHtml };
