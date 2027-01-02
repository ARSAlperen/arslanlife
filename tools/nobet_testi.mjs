// Son Nöbet, İskele odası: oda baştan sona oynanabiliyor mu? Gerçek fizik ve kural kodu sınanır.
// Çalıştırma: node tools/nobet_testi.mjs
import { readFileSync } from "node:fs";
const KOK = new URL("../js/", import.meta.url).href, V = "?v=" + readFileSync(new URL("state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const F = await import(KOK + "nobet-fizik.js" + V);
let hata = 0;
const ok = (k, ad) => { console.log(k ? "TAMAM" : "HATA ", ad); if (!k) hata++; };
const DT = 1 / 60;

// Gölge bir yerden zıplayıp istenen basamağa konabiliyor mu? Oyuncu gibi: yürü, zıpla.
function ziplar(g0, hedef, L, p, koprulu) {
  const B = F.basamaklar(L, p);
  for (const yon of [1, -1, 0]) for (let bekle = 0; bekle < 2.2; bekle += 0.05) {
    let g = { ...g0 };
    for (let i = 0; i < 240; i++) {
      g = F.adim(g, { yon, zipla: Math.abs(i * DT - bekle) < DT / 2 }, DT, B, B, koprulu);
      if (g.y > F.BOY) break;
      if (i * DT > bekle + 0.1 && g.vy === 0) { if (g.on === hedef) return g; break; }
    }
  }
  return null;
}
const yurutSure = (f, yon, el, sn, koprulu) => { for (let t = 0; t < sn; t += DT) f = F.yurut(f, yon, el, DT, koprulu); return f; };
const sifir = { x: 0, y: 0 };

let f = F.yeniFenerci(), g = F.yeniGolge(f.x);
ok(!ziplar(g, 0, F.lamba(f), 0, false), "başta lamba alçak: korkuluğun gölgesine yetişilmiyor");
f = yurutSure(f, sifir, { x: 0, y: 1 }, 1.2);
ok(!!ziplar(g, 0, F.lamba(f), 0, false), "lamba kaldırılınca ilk basamağa çıkılıyor");
let kolay = 0;
for (let x = 60; x <= 250; x += 38) for (const z of [0.2, 0.6, 1]) {
  const a = { ...F.yeniFenerci(), x, z, hy: 190 };
  if (ziplar(F.yeniGolge(x), 0, F.lamba(a), 0, false)) kolay++;
}
ok(kolay >= 13, `ilk basamak cömert: fenercinin 18 yerinden ${kolay}'inde çıkılıyor`);

// Süzülme: daha uzağa götürür ama daha yükseğe çıkarmaz ve sınırlıdır.
const ucus = (suzul) => { let o = F.yeniGolge(0), n = 0, tepe = o.y; o.x = 60; for (; n < 600; n++) { o = F.adim(o, { yon: 1, zipla: n === 0, suzul }, DT, [], [], true); tepe = Math.min(tepe, o.y); if (n > 3 && o.vy === 0) break; } return { x: o.x, sure: n * DT, tepe, suz: o.suz }; };
const duz = ucus(false), suzen = ucus(true);
ok(suzen.x > duz.x + 80 && suzen.sure < duz.sure + F.SUZULME + 0.1, "basılı tutunca sınırlı süre süzülüyor");
ok(Math.abs(suzen.tepe - duz.tepe) < 1 && suzen.suz === F.SUZULME, "süzülme yükseltmiyor, yere basınca yenileniyor");

// Sağ çubuk sağa itilince lamba sola, gölgeler sağa gider (iki bakış yönünde de).
for (const bak of [1, -1]) {
  let a = { ...F.yeniFenerci(), x: bak > 0 ? 130 : 600, yon: bak, hx: 60, hy: 150 };
  const b = F.yurut(a, { x: 0, y: 0 }, { x: 1, y: 0 }, 0.1, false);
  ok(F.lamba(b).x < F.lamba(a).x && F.golge(330, 470, 890, F.lamba(b)).x1 > F.golge(330, 470, 890, F.lamba(a)).x1, "çubuk sağa: gölge sağa (bakış " + bak + ")");
}

// Sağ çubuk aşağı: lamba yükselir, gölge aşağı iner.
{
  const a = { ...F.yeniFenerci(), hy: 100 }, b = F.yurut(a, { x: 0, y: 0 }, { x: 0, y: 1 }, 0.1, false);
  ok(F.basamaklar(F.lamba(b), 0)[0].y > F.basamaklar(F.lamba(a), 0)[0].y, "çubuk aşağı: gölge aşağı");
}
// Işık yetmeyen nesnenin gölgesine basılamaz.
{
  const uzak = F.basamaklar(F.lamba(F.yeniFenerci()), 0), asili = F.basamaklar(F.lamba({ asili: true }), 0);
  ok(F.gecerli(uzak[0]) && !F.gecerli(uzak[F.VINC_NO]), "baştaki lamba yalnız korkuluğu aydınlatıyor");
  ok(F.gecerli(asili[0]) && F.gecerli(asili[F.VINC_NO]) && F.isik(F.MANDAL, F.lamba({ asili: true })) === 1, "kancadaki lamba vinci ve mandalı da aydınlatıyor");
}

// Yüz platformların tarafında kalır: ne yürümek ne sağ çubuk döndürür; platformların öbür yanına geçince döner.
{
  const a = { ...F.yeniFenerci(), x: 200, hx: 70, hy: 120 };
  ok(yurutSure(a, { x: -1, y: 0 }, sifir, 0.5).yon === 1, "sola yürürken yüzü platformlarda (geri geri)");
  ok([1, -1].every((d) => yurutSure(a, sifir, { x: d, y: 0 }, 2).yon === 1), "sağ çubuk onu döndürmüyor");
  ok(yurutSure({ ...a, x: 600 }, { x: 1, y: 0 }, sifir, 0.2, true).yon === -1, "platformları geçince onlara dönüyor");
}

// Köprüde ayaklar yerden yukarıda kalmaz.
{
  const a = yurutSure({ ...F.yeniFenerci(), x: 250, z: 0 }, { x: 1, y: -1 }, sifir, 2, true);
  ok(a.x > 400 && F.ayakY(a.z) >= F.ZEMIN_Y - 1, "köprüde yer hizasında yürüyor");
}

// Kanca: ışık sabitlenir.
f = yurutSure({ ...f }, { x: 1, y: 0 }, sifir, 0.3);
ok(F.kancada(f), "fenerci kancaya ulaşıyor");
f = { ...f, asili: true };
const L = F.lamba(f);
g = ziplar(F.yeniGolge(f.x), 0, L, 0, false);
ok(!!g, "ışık kancadayken korkuluğun gölgesine çıkılıyor");
const B = F.basamaklar(L, 0);
let mandal = false;
for (let i = 0; i < 120 && g && !mandal; i++) { g = F.adim(g, { yon: 1, zipla: false }, DT, B, B, false); mandal = g.on === 0 && F.mandalda(g, L); }
ok(mandal, "korkuluğun gölgesinden mandalın gölgesine uzanılıyor");
g = g && ziplar(g, F.VINC_NO, L, 0, false);
ok(!!g, "korkuluktan vincin gölgesine zıplanıyor");
f = yurutSure(f, { x: -1, y: 0 }, sifir, 1);
ok(F.carkta(f), "fenerci çarka ulaşıyor");
ok(g && !F.kiriste(g, L), "vinç dönmeden kirişe yetişilmiyor");
let p = 0, once = F.basamaklar(L, 0);
while (g && p < 1) { p = Math.min(1, p + F.VINC.hiz * DT); const s = F.basamaklar(L, p); g = F.adim(g, { yon: 0, zipla: false }, DT, s, once, false); once = s; }
ok(g && g.on === F.VINC_NO, "vinç dönerken gölge üstünde kalıyor");
let kiris = false;
for (let i = 0; i < 90 && g && !kiris; i++) { g = F.adim(g, { yon: 0.4, zipla: false }, DT, once, once, false); kiris = g.on === F.VINC_NO && F.kiriste(g, L); }
ok(kiris, "vincin gölgesinden kiriş itiliyor");

// Lambayı al, köprüden geç. Gölge dondurunca basamağı yerinde kalıyor.
const don = g && { i: g.on, ...F.basamaklar(L, p)[g.on] };
f = { ...f, asili: false };
while (f.x < F.KAPI_X) { f = F.yurut(f, { x: 1, y: 0 }, sifir, DT, true); const s = F.basamaklar(F.lamba(f), p, don); g = F.adim(g, { yon: 0, zipla: false }, DT, s, once, true); once = s; }
ok(g.on === F.VINC_NO && g.y === don.y, "donmuş basamakta beklerken fenerci kapıya varıyor");
const geri = F.donus(f, F.lamba(f), p, true);
ok(geri.y <= F.ZEMIN_Y && geri.x > 0 && geri.x < F.EN, "düşen gölge güvenli bir yerden devam ediyor");
// Duraklar: her biri gerçek kurallarla oynanabiliyor mu?
const U = await import(KOK + "nobet-durak.js" + V);
const coz = (D, fen) => F.lamba({ ...F.yeniFenerci(), ...fen });
// g'den hedef yüzeye yürüyüp zıplayarak (istenirse süzülerek) konulabiliyor mu?
function git(D, L, g0, hedef) {
  const B = U.basamaklar(D, L);
  for (const suzul of [false, true]) for (const yon of [1, -1]) for (let bekle = 0; bekle < 1.6; bekle += 0.04) for (const birak of [9, 0.5, 0.35, 0.2]) {
    let g = { ...g0 };
    for (let i = 0; i < 300; i++) {
      const t = i * DT;
      g = F.adim(g, { yon: t > bekle + birak ? 0 : yon, zipla: Math.abs(t - bekle) < DT / 2, suzul: suzul && t > bekle }, DT, B, B, false);
      if (g.y > F.BOY) break;
      if (t > bekle + 0.1 && g.vy === 0) { if (g.on === hedef) return g; break; }
    }
  }
  return null;
}
const basla = () => F.yeniGolge(130);
{
  const D = U.DURAKLAR[0], alcak = coz(D, {}), L = coz(D, { x: 180, hx: 80, hy: 180 });
  ok(!git(D, alcak, basla(), 0), "1. durak: lamba alçakken çıkılmıyor");
  let g = git(D, L, basla(), 0); ok(!!g, "1. durak: ilk gölge");
  g = g && git(D, L, g, 1); ok(!!g, "1. durak: ikinci gölge");
  ok(!!g && !!git(D, L, g, U.cikisNo(D)), "1. durak: çıkış");
  ok(!git(D, L, basla(), U.cikisNo(D)), "1. durak: yerden çıkışa atlanamıyor");
}
{
  const D = U.DURAKLAR[1], sag = coz(D, { x: 250, hx: 100, hy: 150 }), sol = coz(D, { x: 60, hx: 40, hy: 150 });
  ok(!git(D, sag, basla(), U.cikisNo(D)) && !git(D, sol, basla(), U.cikisNo(D)), "2. durak: yerden karşıya atlanamıyor");
  let g = git(D, sag, basla(), 0); ok(!!g, "2. durak: sala biniliyor");
  // Sal taşınır: lamba yavaşça sola gider, Gölge üstünde kalır.
  let once = U.basamaklar(D, sag);
  for (let i = 1; g && i <= 180; i++) {
    const L = coz(D, { x: 250 - (190 * i) / 180, hx: 100 - (60 * i) / 180, hy: 150 }), s = U.basamaklar(D, L);
    g = F.adim(g, { yon: 0 }, DT, s, once, false); once = s;
  }
  ok(g && g.on === 0, "2. durak: sal karşıya kayarken Gölge üstünde");
  ok(!!g && U.karanlikta(g, sol), "2. durak: uzakta karanlık bastırıyor");
  ok(!!g && !!git(D, sol, g, U.cikisNo(D)), "2. durak: saldan karşıya");
}
{
  const D = U.DURAKLAR[2], L = coz(D, { x: 180, hx: 90, hy: 165 });
  let g = basla();
  for (const h of [0, 1, 2, U.cikisNo(D)]) { g = g && git(D, L, g, h); ok(!!g, "3. durak: yüzey " + h); }
  const siper = coz(D, { x: 180, hx: 90, hy: 165, siper: true });
  ok(U.basamaklar(D, siper).slice(0, 3).filter(F.gecerli).length < 2, "3. durak: siperde gölgeler kayboluyor");
  const B = U.basamaklar(D, L), donmus = U.basamaklar(D, siper, { i: 1, ...B[1] });
  ok(F.gecerli(donmus[1]), "3. durak: donmuş gölge siperde de duruyor");
  let t = U.yeniTehdit(), olaylar = [];
  for (let i = 0; i < 60 * 14; i++) { const r = U.tehditAdim(D, t, { g: basla(), L, siper: false }, DT); t = r.t; if (r.olay) olaylar.push(r.olay); }
  ok(olaylar[0] === "sondu", "3. durak: siper edilmeyen dalga lambayı söndürüyor");
  t = U.yeniTehdit(); olaylar = [];
  for (let i = 0; i < 60 * 14; i++) { const r = U.tehditAdim(D, t, { g: basla(), L, siper: true }, DT); t = r.t; if (r.olay) olaylar.push(r.olay); }
  ok(olaylar[0] === "kurtuldu" && t.sonuk === 0, "3. durak: siper lambayı kurtarıyor");
  t = { ...U.yeniTehdit(), yag: 0.001 };
  ok(U.tehditAdim(U.DURAKLAR[0], t, { g: basla(), L }, 1).olay === "yag", "yağ bitince durak baştan");
}
process.exit(hata ? 1 : 0);
