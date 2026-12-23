// Ana ekranda alttan açılan ek paneller ve küçük kutular. Hiçbir modülü içe aktarmaz; böylece her modül yüklenme sırasını dert etmeden ekler.
export const EK_PANEL = {}, EK_KUTU = {};
export const ORTAK_PANEL = new Set(); // eşten kayıt gelince açıkken yeniden çizilen paneller
export function panelEkle(ad, ciz, { ortak = false } = {}) { EK_PANEL[ad] = ciz; if (ortak) ORTAK_PANEL.add(ad); }
export function kutuEkle(ad, oku) { EK_KUTU[ad] = oku; } // oku() → [ikon, ad, alt yazı]; dokununca aynı adlı panel açılır
