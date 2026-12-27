// Oyunların ortak kabı. Oyun dosyaları kendini YENI içine yazar; oyunlar.js D'yi kayıt ve çizim işlevleriyle doldurur.
// Böylece oyun dosyaları oyunlar.js'yi içe aktarmaz, yükleme sırası dert olmaz.
// YENI[ad] = { ikon, ad, alt, hafta?, html(t), yap: { eylem(...) }, puan(a, b, t, k), durum?(t) → [yazı, sıra bende mi] }
export const YENI = {};
export const D = {};
export const oyunYap = (ad, eylem, ...x) => YENI[ad]?.yap?.[eylem]?.(...x);
export const dugme = (ad, eylem, yazi, x = "", ek = "dolu tam") => `<button class="kk-d ${ek}" onclick="oyunYap('${ad}','${eylem}'${x === "" ? "" : `,${x}`})">${yazi}</button>`;
export const sureYaz = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
export const karsi = (k) => (k === "alperen" ? "zeynep" : "alperen");
// Yüksek olan kazanır: tek başına 1, yenen ya da berabere kalan 3, geride kalan 1.
export const yaris = (a, b) => (b?.puan === undefined ? 1 : Number(a.v) >= Number(b.v) ? 3 : 1);
export const skor = (a, b, es) => `<div class="oy-skor"><b>${a}</b><span>Sen</span><b>${b}</b><span>${es}</span></div>`;
