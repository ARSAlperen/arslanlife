// Son Nöbet durakları ve tehditleri (yağ, karanlıktaki el, dalga). Ekran ve ağ bilmez; tools/nobet_testi.mjs sınar.
// Her durakta: gölgesi basamak olan gerçek nesneler, sabit sahanlıklar ve çıkış (sabitlerin sonuncusu).
import * as F from "./nobet-fizik.js?v=9.93.0";

export const DURAKLAR = [
  {
    ad: "Korkuluk", hedef: "Yukarı çık", yag: 150,
    nesne: [{ x1: 330, x2: 470, y: 890, parca: "korkuluk" }, { x1: 500, x2: 610, y: 800, parca: "seki" }],
    sabit: [{ x1: 570, x2: 756, y: 650 }],
    ipucu: ["Fenerci: lamba yükseldikçe gölgeler alçalır.", "Gölge: basamak yetişecek kadar inince zıpla.", "İki gölge basamak var, ikincisi sağ yukarıda."]
  },
  {
    ad: "Uçurum", hedef: "Karşıya geç", yag: 140, karanlik: true,
    nesne: [{ x1: 330, x2: 410, y: 900, parca: "kiris" }],
    sabit: [{ x1: 660, x2: 756, y: 860 }],
    ipucu: ["Gölge bir sal gibi taşınabilir.", "Fenerci: sağ çubuğu sağa it, üstündeki Gölge'yle birlikte gölge kayar.", "Gölge: ışıktan uzakta 5 saniyeden fazla kalma. Sonunda zıpla ve süzül."]
  },
  {
    ad: "Kırık pencere", hedef: "Kapıya ulaş", yag: 160, dalga: true,
    nesne: [{ x1: 340, x2: 450, y: 900, parca: "seki" }, { x1: 470, x2: 560, y: 810, parca: "seki" }, { x1: 300, x2: 390, y: 740, parca: "korkuluk" }],
    sabit: [{ x1: 520, x2: 756, y: 545 }],
    ipucu: ["Dalga sesi gelince Fenerci \"Siper et\"i basılı tutmalı, yoksa lamba söner.", "Siperdeyken ışık daralır, gölgeler kaybolur: Gölge o an \"Dondur\"a basmalı.", "Yol zikzak: sağa, sonra sola, sonra yine sağa."]
  },
  { ad: "Vinç", hedef: "Vinci çalıştır, kapıya ulaş", vinc: true }
];

// Gölge'nin basabildiği yüzeyler: nesne gölgeleri, ardından sabit sahanlıklar. don: dondurulmuş gölge.
export function basamaklar(D, L, don) {
  const b = D.nesne.map((o) => ({ ...F.golge(o.x1, o.x2, o.y, L), isik: F.isik({ x: (o.x1 + o.x2) / 2, y: o.y }, L) }));
  if (don) b[don.i] = { x1: don.x1, x2: don.x2, y: don.y };
  return b.concat(D.sabit.map((s) => ({ ...s })));
}
export const cikisNo = (D) => D.nesne.length + D.sabit.length - 1;
export const cikista = (D, g) => g.on === cikisNo(D);

// Karanlıktaki: lambadan bu kadar uzakta kalınca saymaya başlar; süre dolunca yakalar.
export const KARANLIK = { uzak: 370, sure: 5 };
export function karanlikta(g, L) {
  return Math.hypot(g.x - L.x, g.y - 70 - L.y) > KARANLIK.uzak * (L.carpan ?? 1);
}

// Dalga: "ara" saniyede bir vurur, "uyari" saniye önce sesi gelir. Siper edilmezse lamba "sonme" saniye söner.
export const DALGA = { ara: 13, uyari: 3.5, suren: 1.2, sonme: 3, yag: 0.12 };
export const yeniTehdit = () => ({ yag: 1, karanlik: 0, dalga: DALGA.ara, sonuk: 0 });
// Fenerci'nin telefonu hesaplar. Dönen olay: "yakalandi" | "yag" | "sondu" | "kurtuldu" | null.
export function tehditAdim(D, t, { g, L, siper }, dt) {
  const o = { ...t };
  let olay = null;
  if (D.yag) o.yag = Math.max(0, o.yag - dt / D.yag);
  if (D.dalga) {
    o.sonuk = Math.max(0, o.sonuk - dt);
    const once = o.dalga;
    o.dalga -= dt;
    if (once > 0 && o.dalga <= 0) {
      if (siper) olay = "kurtuldu";
      else { olay = "sondu"; o.sonuk = DALGA.sonme; o.yag = Math.max(0, o.yag - DALGA.yag); }
    }
    if (o.dalga <= -DALGA.suren) o.dalga = DALGA.ara;
  }
  if (D.karanlik) {
    o.karanlik = g.on !== cikisNo(D) && karanlikta(g, L) ? o.karanlik + dt : Math.max(0, o.karanlik - dt * 2);
    if (o.karanlik >= KARANLIK.sure) olay = "yakalandi";
  }
  if (D.yag && o.yag <= 0) olay = "yag";
  return { t: o, olay };
}
