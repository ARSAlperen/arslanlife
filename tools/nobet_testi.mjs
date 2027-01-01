// Son Nöbet, İskele odası: bulmaca çözülebiliyor mu, tek lamba ayarıyla geçilemiyor mu? Gerçek fizik kodu sınanır.
// Çalıştırma: node tools/nobet_testi.mjs
import { readFileSync } from "node:fs";
const KOK = new URL("../js/", import.meta.url).href, V = "?v=" + readFileSync(new URL("state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const F = await import(KOK + "nobet-fizik.js" + V);
let hata = 0;
const ok = (k, ad) => { console.log(k ? "TAMAM" : "HATA ", ad); if (!k) hata++; };
const DT = 1 / 60, XS = [70, 130, 190, 250, 310];
const lamba = (x, h, d) => F.isik(XS[x], F.YUKSEKLIK[h], F.UZAKLIK[d]);
const ustunde = (i, L, oran) => { const b = F.basamaklar(L)[i]; return { x: Math.max(20, Math.min(F.EN - 20, b.x1 + (b.x2 - b.x1) * oran)), y: b.y, vy: 0, on: i, yon: 1 }; };

// Bir yüzeyden ötekine oyuncunun tuşlarıyla (yürü, zıpla) gerçekten geçilebiliyor mu?
function gecer(a, b, L) {
  const B = F.basamaklar(L);
  if (b >= 0 && !F.gecerli(B[b])) return false;
  for (const oran of [0.02, 0.25, 0.5, 0.75, 0.98]) for (const yon of [-1, 0, 1]) for (const sure of [0, 0.2, 0.4]) {
    let g = a < 0 ? { x: 20 + oran * 310, y: F.ZEMIN_Y, vy: 0, on: -1, yon: 1 } : ustunde(a, L, oran);
    for (let i = 0; i < 100; i++) {
      g = F.adim(g, { yon: i * DT >= sure ? yon : 0, zipla: i === 0 }, DT, B, B);
      if (g.y > F.BOY) break;
      if (i > 3 && g.vy === 0) { if (g.on === b && (b >= 0 || g.y === F.ZEMIN_Y)) return true; if (g.on !== a) break; }
    }
  }
  return false;
}
const onbellek = new Map();
const yol = (a, b, x, h, d) => { const k = `${a},${b},${x},${h},${d}`; if (!onbellek.has(k)) onbellek.set(k, gecer(a, b, lamba(x, h, d))); return onbellek.get(k); };
// Lamba bir kademe değişirken üstünde durulan gölge gölgeyi taşır mı?
function tasinir(p, once, sonra) {
  if (p < 0) return true;
  let L = lamba(...once), B = F.basamaklar(L);
  const H = lamba(...sonra), g0 = ustunde(p, L, 0.5);
  let g = g0;
  for (let i = 1; i <= 60; i++) {
    const t = i / 60, ara = { x: L.x + (H.x - L.x) * t, y: L.y + (H.y - L.y) * t, s: L.s + (H.s - L.s) * t }, Y = F.basamaklar(ara);
    g = F.adim(g, { yon: 0, zipla: false }, DT, Y, B);
    B = Y;
  }
  return g.on === p;
}
function coz(basla) {
  const ad = (x, h, d, p) => `${x},${h},${d},${p}`, uzak = new Map([[ad(...basla, -1), 0]]), kuyruk = [[...basla, -1, 0, 0]];
  while (kuyruk.length) {
    const [x, h, d, p, c, ustte] = kuyruk.shift();
    if (p === F.KIRIS_NESNE && d === 2) return { c, ustte };
    const ekle = (n, bedel, u) => { const k = ad(...n), y = c + bedel; if (!uzak.has(k) || uzak.get(k) > y) { uzak.set(k, y); const e = [...n, y, ustte + u]; if (bedel) kuyruk.push(e); else kuyruk.unshift(e); } };
    for (let b = -1; b < 3; b++) if (b !== p && yol(p, b, x, h, d)) ekle([x, h, d, b], 0, 0);
    for (const [ex, eh, ed] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const n = [x + ex, h + eh, d + ed];
      if (n[0] < 0 || n[0] > 4 || n[1] < 0 || n[1] > 3 || n[2] < 0 || n[2] > 2) continue;
      const kalir = tasinir(p, [x, h, d], n);
      ekle([...n, kalir ? p : -1], 1, p >= 0 && kalir ? 1 : 0);
    }
  }
  return null;
}
// İlk adım cömert olmalı: lamba yukarıdayken (yakın ya da orta) zeminden korkuluğun gölgesine çıkılır.
ok([1, 2, 3, 4].every((x) => yol(-1, 0, x, 3, 1)), "ilk basamak: lamba yukarı ve orta iken fenercinin çoğu yerinden çıkılır");
const r = coz([1, 2, 1]);
ok(!!r, `bulmaca çözülüyor ${r ? `(${r.c} lamba ayarı, ${r.ustte} tanesi gölge basamaktayken)` : ""}`);
ok(r && r.c >= 5 && r.ustte >= 2, "en az beş ayar, ikisi gölge üstündeyken: iki kişi birlikte çalışmalı");
// Hiç lambaya dokunmadan (tek ayar) kirişe ulaşılamaz.
let tek = [];
for (let x = 0; x < 5; x++) for (let h = 0; h < 4; h++) {
  const gorulen = new Set([-1]), s = [-1];
  while (s.length) { const a = s.pop(); for (let b = -1; b < 3; b++) if (!gorulen.has(b) && yol(a, b, x, h, 2)) { gorulen.add(b); s.push(b); } }
  if (gorulen.has(F.KIRIS_NESNE)) tek.push(`${x}/${h}`);
}
ok(!tek.length, `hiçbir tek lamba ayarı yetmiyor ${tek.join(" ")}`);
ok(F.itme({ on: 2 }, lamba(4, 3, 2)).olur && !F.itme({ on: 2 }, lamba(4, 3, 0)).olur && !F.itme({ on: 1 }, lamba(4, 3, 2)).olur, "kiriş yalnız sekinin gölgesinde ve lamba uzaktayken itilir");
process.exit(hata ? 1 : 0);
