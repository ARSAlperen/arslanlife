// Son Nöbet, İskele odası: ışık, gölge, hareket ve bulmaca kuralları. Ekran ve ağ bilmez; tools/nobet_testi.mjs aynı kodu sınar.
// Dünya 756x1344 (arka plan görseli). Duvardaki gölge, gerçek nesnenin lambadan dışarı büyütülmüş kopyasıdır:
// gölge = lamba + S * (nesne - lamba). Lamba yükselince gölgeler alçalır; fenerci duvara yaklaşınca büyür.
export const EN = 756, BOY = 1344, ZEMIN_Y = 1040;
export const HAVA_HIZ = 190; // havadayken öne kayış: uzun atlama gibi görünmesin
export const SUZULME = 0.9, SUZ_HIZ = 65; // Zıpla basılıyken en çok bu kadar saniye yavaş iner; basınca yenilenir
export const ZIPLAMA = 165, HIZ = 230, YERCEKIMI = 2200;
export const X_MIN = 60, X_SOL = 255, X_SAG = 690, KAPI_X = 640;
// Kaptanın omzu (ayaklarından), kolunun erişimi ve fenerin sapından alevine uzaklık.
export const OMUZ = { x: -24, y: 184 }, KOL = { ust: 47, on: 61.6 }, ALEV = 41;
// Alev yalnız elin yetiştiği yerde durabilir: omuzdan kol boyu kadar, gövdenin önünde.
export function elSinirla(hx, hy) {
  const cx = OMUZ.x, cy = OMUZ.y - ALEV, dx = hx - cx, dy = hy - cy, d = Math.hypot(dx, dy) || 1;
  const r = sinirla(d, 30, KOL.ust + KOL.on - 2);
  let x = Math.max(0, cx + (dx * r) / d), y = Math.max(35, cy + (dy * r) / d);
  if (y > 140) { // yukarıdayken kol ve fener yüzün önüne gelmesin
    x = Math.max(50, x);
    y = Math.min(y, 190, cy + Math.sqrt((KOL.ust + KOL.on - 2) ** 2 - (x - cx) ** 2));
  }
  return { hx: x, hy: y };
}
export const DONDURMA = 6; // gölgeyi dondurma süresi (sn)

// Gerçek nesneler (duvardakiler).
export const KORKULUK = { x1: 330, x2: 470, y: 890 };
export const MANDAL = { x: 500, y: 850 };
export const VINC = { en: 110, bas: { x: 500, y: 800 }, son: { x: 400, y: 700 }, hiz: 0.22 };
export const KIRIS = { x1: 420, x2: 550, y: 590, boy: 41 };
export const KANCA = { x: 170, lamba: { x: 214, y: 822, s: 1.6 } };
export const CARK = { x: 80 };
export const PLATFORM_X = 450; // gerçek platformların (korkuluk, vinç, mandal) ortası

const sinirla = (v, a, b) => Math.max(a, Math.min(b, v));
export const vincYeri = (p) => ({ x: VINC.bas.x + (VINC.son.x - VINC.bas.x) * p, y: VINC.bas.y + (VINC.son.y - VINC.bas.y) * p });
// Derinlik: z=0 duvarın dibi, z=1 ön kenar.
export const ayakY = (z) => 975 + 70 * z;
export const KOPRU_Z = (ZEMIN_Y - 975) / 70; // bu derinlikte ayaklar yer çizgisinde
export const olcek = (z) => 0.82 + 0.24 * z;
export const yeniFenerci = () => ({ x: 130, z: 0.6, hx: 40, hy: 60, yon: 1, asili: false, tut: false });
export function lamba(f) {
  // carpan: ışık alanının daralması (siper edilen lamba) ya da sönmesi.
  const carpan = f.sonuk ? 0 : f.siper ? 0.35 : 1;
  if (f.asili) return { ...KANCA.lamba, asili: true, carpan };
  const k = olcek(f.z);
  return { x: f.x + (f.yon || 1) * f.hx * k, y: ayakY(f.z) - f.hy * k, s: 2 - 0.8 * f.z, carpan };
}
// yon: sol çubuk (x yürü, y derinlik), el: sağ çubuk. Hepsi -1..1.
// Sağ çubuk gölge kumandasıdır: el, gölgelerin gideceği yöndür; lamba ters yöne gider.
export function yurut(f, yon, el, dt, koprulu) {
  // Lamba elindeyken yüzü hep platformların olduğu yana bakar (ters yöne yürürse geri geri gider);
  // çubuk onu döndürmez. Elinde lamba yoksa yürüdüğü yöne döner.
  let bakis = f.yon || 1;
  if (f.asili) { if (Math.abs(yon.x) > 0.35) bakis = Math.sign(yon.x); }
  else if (Math.abs(f.x - PLATFORM_X) > 30) bakis = Math.sign(PLATFORM_X - f.x);
  const eller = f.asili ? {} : elSinirla(f.hx - el.x * bakis * 150 * dt, f.hy + el.y * 170 * dt);
  const x = sinirla(f.x + yon.x * 130 * dt, X_MIN, koprulu ? X_SAG : X_SOL);
  // Köprüde ve karşı kıyıda derinlik yok: ayakları yer hizasına iner (havada yürümesin).
  const alt = sinirla((x - X_SOL) / 50, 0, 1) * KOPRU_Z;
  return { ...f, ...eller, yon: bakis, x, z: sinirla(f.z + yon.y * 0.8 * dt, alt, 1) };
}
export const kancada = (f) => Math.abs(f.x - KANCA.x) < 75;
export const carkta = (f) => f.x < 135;

export const golge = (x1, x2, y, L) => ({ x1: L.x + L.s * (x1 - L.x), x2: L.x + L.s * (x2 - L.x), y: L.y + L.s * (y - L.y) });
export const nokta = (p, L) => ({ x: L.x + L.s * (p.x - L.x), y: L.y + L.s * (p.y - L.y) });
// Bir nesneye lambadan ne kadar ışık vuruyor (0..1)? Gölgesi o kadar görünür; YETER'in altında basılamaz.
// Kancadaki lamba yüksekte olduğu için daha uzağı aydınlatır.
export const ISIK = { tam: 260, son: 370, askida: 70 }, YETER = 0.5;
export function isik(p, L) {
  const c = L.carpan ?? 1;
  return c ? sinirla((ISIK.son * c + (L.asili ? ISIK.askida : 0) - Math.hypot(p.x - L.x, p.y - L.y)) / ((ISIK.son - ISIK.tam) * c), 0, 1) : 0;
}
export const ORTA = { korkuluk: { x: (KORKULUK.x1 + KORKULUK.x2) / 2, y: KORKULUK.y }, kiris: { x: (KIRIS.x1 + KIRIS.x2) / 2, y: KIRIS.y + KIRIS.boy / 2 } };
export const gecerli = (g) => (g.isik ?? 1) >= YETER && g.y >= 250 && g.y <= 1030 && Math.min(g.x2, EN) - Math.max(g.x1, 0) >= 80;
export const VINC_NO = 1;
// Gölge'nin basabildiği gölgeler: korkuluk ve vinç sandığı. don: dondurulmuş basamak.
export function basamaklar(L, p, don) {
  const v = vincYeri(p);
  const b = [
    { ...golge(KORKULUK.x1, KORKULUK.x2, KORKULUK.y, L), isik: isik(ORTA.korkuluk, L) },
    { ...golge(v.x - VINC.en / 2, v.x + VINC.en / 2, v.y, L), isik: isik(v, L) }
  ];
  if (don) b[don.i] = { x1: don.x1, x2: don.x2, y: don.y };
  return b;
}
export const zemin = (koprulu) => ({ x1: 0, x2: koprulu ? EN : 330, y: ZEMIN_Y });

export const yeniGolge = (kx = 130) => ({ x: kx > 150 ? kx - 100 : kx + 120, y: ZEMIN_Y, vy: 0, on: -1, yon: 1, yurur: false });

// giris: { yon: -1..1, zipla: bool, suzul: bool }. onceki: bir önceki karedeki basamaklar (üstünde durulan gölge kayınca taşır).
export function adim(g, giris, dt, simdi, onceki, koprulu) {
  const o = { ...g }, z = zemin(koprulu);
  let yer = null; // üstünde durulan yüzey
  if (o.on >= 0) {
    const a = onceki[o.on], b = simdi[o.on];
    if (gecerli(b)) {
      o.x = b.x1 + ((o.x - a.x1) * (b.x2 - b.x1)) / (a.x2 - a.x1);
      o.y = b.y;
      if (o.x >= b.x1 - 18 && o.x <= b.x2 + 18) yer = b;
    }
    if (!yer) o.on = -1;
  } else if (o.vy === 0 && o.y === ZEMIN_Y && o.x <= z.x2 + 10) yer = z;
  o.yurur = Math.abs(giris.yon) > 0.15;
  if (o.yurur) o.yon = Math.sign(giris.yon);
  o.x = sinirla(o.x + (o.yurur ? giris.yon : 0) * (yer && !giris.zipla ? HIZ : HAVA_HIZ) * dt, 20, EN - 20);
  if (yer) {
    if (giris.zipla) { o.vy = -Math.sqrt(2 * YERCEKIMI * ZIPLAMA); o.on = -1; yer = null; }
    else if (o.x < yer.x1 - 18 || o.x > yer.x2 + 18) { o.on = -1; yer = null; }
    else { o.vy = 0; o.suz = SUZULME; o.suzuyor = false; }
  }
  if (!yer) {
    const y0 = o.y;
    o.vy += YERCEKIMI * dt;
    o.suzuyor = false;
    if (giris.suzul && o.vy > 0 && (o.suz ?? SUZULME) > 0) {
      o.vy = Math.min(o.vy, SUZ_HIZ);
      o.suz = (o.suz ?? SUZULME) - dt;
      o.suzuyor = true;
    }
    o.y += o.vy * dt;
    if (o.vy > 0) {
      let en = null;
      simdi.forEach((b, i) => {
        if (gecerli(b) && y0 <= b.y + 2 && o.y >= b.y && o.x >= b.x1 - 15 && o.x <= b.x2 + 15 && (!en || b.y < en.y)) en = { y: b.y, i };
      });
      if (!en && y0 <= ZEMIN_Y + 2 && o.y >= ZEMIN_Y && o.x <= z.x2 + 10) en = { y: ZEMIN_Y, i: -1 };
      if (en) { o.y = en.y; o.vy = 0; o.on = en.i; o.suz = SUZULME; o.suzuyor = false; }
    }
  }
  return o;
}

// Gölge'nin eli yetişiyor mu? Gerçek nesnenin gölgesine dokununca nesne de hareket eder.
export function mandalda(g, L) {
  const m = nokta(MANDAL, L);
  return isik(MANDAL, L) >= YETER && g.vy === 0 && Math.abs(g.x - m.x) < 140 && Math.abs(g.y - 70 - m.y) < 90;
}
export function kiriste(g, L) {
  const k = golge(KIRIS.x1, KIRIS.x2, KIRIS.y, L), boy = KIRIS.boy * L.s;
  return isik(ORTA.kiris, L) >= YETER && g.vy === 0 && g.x > k.x1 - 80 && g.x < k.x2 + 40 && g.y - 70 > k.y - 60 && g.y - 70 < k.y + boy + 60;
}
// Düşen gölge nereden devam eder: vinç yola çıktıysa vincin gölgesinden, yoksa fenercinin yanından.
export function donus(f, L, p, kiris) {
  const v = basamaklar(L, p)[VINC_NO];
  if ((kiris || p > 0.05) && gecerli(v)) return { x: sinirla((v.x1 + v.x2) / 2, 20, EN - 20), y: v.y, vy: 0, on: VINC_NO, yon: 1, yurur: false };
  return yeniGolge(Math.min(f.x, X_SOL));
}
