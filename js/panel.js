// Ana ekranda alttan açılan ek paneller ve küçük kutular. Hiçbir modülü içe aktarmaz; böylece her modül yüklenme sırasını dert etmeden ekler.
export const EK_PANEL = {}, EK_KUTU = {};
export function panelEkle(ad, ciz) { EK_PANEL[ad] = ciz; }
export function kutuEkle(ad, oku) { EK_KUTU[ad] = oku; } // oku() → [ikon, ad, alt yazı]; dokununca aynı adlı panel açılır
