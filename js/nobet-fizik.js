// Son Nöbet, İskele odası: ışık, gölge ve hareket hesabı. Ekran ve ağ bilmez; tools/nobet_testi.mjs aynı kodu sınar.
// Dünya 756x1344 (arka plan görseli). Duvardaki gölge, gerçek nesnenin lambadan dışarı büyütülmüş kopyasıdır:
// gölge = lamba + S * (nesne - lamba). Lamba alçalınca gölgeler yükselir, yaklaşınca büyür.
export const EN = 756, BOY = 1344, ZEMIN_Y = 1040;
export const UZAKLIK = [2.0, 1.55, 1.2]; // yakın, orta, uzak
export const YUKSEKLIK = [{ dx: 60, h: 31 }, { dx: -20, h: 73 }, { dx: 67, h: 120 }, { dx: 63, h: 217 }]; // yere, aşağı, bel, yukarı (görseldeki lamba yeri)
export const KAPAK_X = 70, SOL_X = 310, SAG_X = 690, KAPI_X = 640;
export const ZIPLAMA = 165, HIZ = 230, YERCEKIMI = 2200;

export const ZEMIN = { x1: 0, x2: 330, y: ZEMIN_Y };
export const SAG_SEKI = { x1: 540, x2: EN, y: ZEMIN_Y };
// Gölge düşüren üç gerçek nesne (üst yüzeyleri). Yerleri bilgisayarla arandı: hiçbir tek lamba ayarı yetmiyor.
export const NESNE = [
  { ad: "korkuluk", x1: 340, x2: 520, y: 870 },
  { ad: "konsol", x1: 610, x2: 756, y: 770 },
  { ad: "seki", x1: 560, x2: 710, y: 680 }
];
export const KIRIS_NESNE = 2; // kiriş sekinin üstünde durur

export function isik(kx, h, s) {
  return { x: kx + h.dx, y: ZEMIN_Y - h.h, s };
}
export function golgesi(p, L) {
  return { x1: L.x + L.s * (p.x1 - L.x), x2: L.x + L.s * (p.x2 - L.x), y: L.y + L.s * (p.y - L.y) };
}
export const gecerli = (g) => g.y >= 260 && g.y <= 1010 && Math.min(g.x2, EN) - Math.max(g.x1, 0) >= 90;
export const basamaklar = (L) => NESNE.map((p) => golgesi(p, L));

export const yeniGolge = (kx = 130) => ({ x: kx > 150 ? kx - 100 : kx + 120, y: ZEMIN_Y, vy: 0, on: -1, yon: 1, yurur: false });

// giris: { yon: -1|0|1, zipla: bool }. onceki: bir önceki karedeki basamaklar (üstünde durulan gölge kayınca taşır).
export function adim(g, giris, dt, simdi, onceki) {
  const o = { ...g };
  let yer = null; // üstünde durulan yüzey
  if (o.on >= 0) {
    const a = onceki[o.on], b = simdi[o.on];
    if (gecerli(b)) {
      o.x = b.x1 + ((o.x - a.x1) * (b.x2 - b.x1)) / (a.x2 - a.x1);
      o.y = b.y;
      if (o.x >= b.x1 - 18 && o.x <= b.x2 + 18) yer = b;
    }
    if (!yer) o.on = -1;
  } else if (o.vy === 0 && o.y === ZEMIN_Y && o.x <= ZEMIN.x2 + 10) yer = ZEMIN;
  o.yurur = giris.yon !== 0;
  if (giris.yon) o.yon = giris.yon;
  o.x = Math.max(20, Math.min(EN - 20, o.x + giris.yon * HIZ * dt));
  if (yer) {
    if (giris.zipla) { o.vy = -Math.sqrt(2 * YERCEKIMI * ZIPLAMA); o.on = -1; yer = null; }
    else if (o.x < yer.x1 - 18 || o.x > yer.x2 + (yer === ZEMIN ? 10 : 18)) { o.on = -1; yer = null; }
    else o.vy = 0;
  }
  if (!yer) {
    const y0 = o.y;
    o.vy += YERCEKIMI * dt;
    o.y += o.vy * dt;
    if (o.vy > 0) {
      let en = null;
      simdi.forEach((b, i) => {
        if (gecerli(b) && y0 <= b.y + 2 && o.y >= b.y && o.x >= b.x1 - 15 && o.x <= b.x2 + 15 && (!en || b.y < en.y)) en = { y: b.y, i };
      });
      if (!en && y0 <= ZEMIN_Y + 2 && o.y >= ZEMIN_Y && o.x <= ZEMIN.x2 + 10) en = { y: ZEMIN_Y, i: -1 };
      if (en) { o.y = en.y; o.vy = 0; o.on = en.i; }
    }
  }
  return o;
}

// Kirişi itebilir mi? Gölgesi ancak lamba uzaktayken ondan küçüktür.
export function itme(g, L) {
  if (g.on !== KIRIS_NESNE) return { olur: false, neden: "Kirişin gölgesine ulaşman gerek." };
  if (L.s > 1.25) return { olur: false, neden: "Kirişin gölgesi senden büyük. Lamba uzaklaşmalı." };
  return { olur: true, neden: "" };
}
