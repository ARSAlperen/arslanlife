// Akış'ta "yeni haber hep görünsün" kuralı. İçe aktarımı yoktur; tools/akis_testi.mjs aynen bu dosyayı sınar.
// durum: { g: { kart: ilk geldiği an }, son: verinin en son ekranda gösterildiği an, etkin: Akış'ın en son açık olduğu an, bakis: bundan sonra gelen "yeni" }
export const OTURUM_ARASI = 10 * 60000;
const UNUT = 10 * 86400000;

export const bosDurum = (d) => (d && typeof d.g === "object" && d.g ? d : { g: {}, son: 0, etkin: 0, bakis: 0 });

// İnen kartların ilk geliş anı. Telefonda ilk kez çalışırken hepsi eski sayılır, ekran "300 yeni" ile açılmaz.
export function gelisYaz(durum, kimlikler, simdi) {
  const ilk = !Object.keys(durum.g).length, simdiki = new Set(kimlikler);
  for (const id of kimlikler) if (!(id in durum.g)) durum.g[id] = ilk ? 0 : simdi;
  for (const [id, ts] of Object.entries(durum.g)) if (!simdiki.has(id) && simdi - ts > UNUT) delete durum.g[id];
}

// Akış'tan OTURUM_ARASI kadar uzak kalındıysa yeni oturumdur: en son gösterilenden sonra gelenler "yeni" olur.
export function oturumBak(durum, simdi) {
  if (simdi - durum.etkin <= OTURUM_ARASI) return false;
  durum.bakis = durum.son;
  durum.etkin = simdi;
  return true;
}
export const yeniMi = (durum, id) => (durum.g[id] || 0) > durum.bakis;

// Geçilen kartlar yerinde durur, gerisi taze sırayla gelir: yeni haber hiçbir zaman eski sıranın sonuna takılmaz.
export function sirayiSurdur(onceki, taze, simdiki, gecildi) {
  const var1 = new Set(taze);
  let son = onceki.indexOf(simdiki);
  onceki.forEach((id, i) => { if (i > son && gecildi.has(id)) son = i; });
  const bas = onceki.slice(0, son + 1).filter(id => var1.has(id)), basta = new Set(bas);
  return [...bas, ...taze.filter(id => !basta.has(id))];
}

// Sekmelerde: görülmemişler en yeniden eskiye, görülenler altta.
export function zamanSirasi(kartlar, gorulen) {
  const an = (c) => Number(c.publishedAt) || 0;
  return [...kartlar].sort((x, y) => gorulen.has(x.id) - gorulen.has(y.id) || an(y) - an(x));
}

// "Sana özel"de öne alınacaklar: yeni, görülmemiş ve değerli haberler, önem sırasıyla en çok `tavan` tane.
export function oneAlinacak(kartlar, { yeni, gorulen, onem, degerli, tavan = 12 }) {
  const an = (c) => Number(c.publishedAt) || 0;
  return kartlar.filter(c => c.isNews && yeni(c.id) && !gorulen.has(c.id) && degerli(c))
    .sort((x, y) => onem(y) - onem(x) || an(y) - an(x)).slice(0, tavan);
}

// Günün payı: görülen kart durur, pay dolunca yalnız eşin gönderdiği ve yeni gelen çok önemli haber (günde EK_TAVAN) geçer.
export const EK_TAVAN = 10;
export function payKes(liste, e, gecer = () => false) {
  const var1 = new Set(liste.map(c => c.id)), gordu = new Set(e.gorulen), ek = new Set(e.ek || []), once = e.gorulen.filter(id => !var1.has(id)).length;
  // Pay dışından geçen haber okununca paydan yemez.
  let yer = e.sinir + e.gorulen.filter(id => ek.has(id)).length - once - liste.filter(c => gordu.has(c.id)).length;
  const cards = liste.filter(c => {
    if (gordu.has(c.id) || ek.has(c.id)) return true;
    if (c._sharedMeta || c.paylas) { yer--; return true; }
    if (yer-- > 0) return true;
    if (ek.size < EK_TAVAN && gecer(c)) { ek.add(c.id); return true; }
    return false;
  });
  e.ek = [...ek];
  return { cards, once, kalan: liste.length - cards.length, doldu: liste.length > cards.length, sinir: e.sinir };
}

// ---- gazete: günde iki baskı ----
export const BASKI_BOYU = 15;
export function baskiKimligi(an) {
  const d = new Date(an - 5 * 3600000), gun = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return `${gun}-${d.getHours() < 12 ? "sabah" : "aksam"}`; // 05:00-17:00 sabah, sonrası akşam baskısı
}
// Baskı bir kez seçilir ve sabit durur; yeni gelen haber canlı şeritte görünür. Bir türden en çok dört haber.
export function baskiSec(kartlar, { puan, simdi, n = BASKI_BOYU, turTavani = 4 }) {
  const taze = kartlar.filter(c => simdi - (Number(c.publishedAt) || 0) < 30 * 3600000);
  const sirali = [...(taze.length >= n ? taze : kartlar)].sort((x, y) => puan(y) - puan(x) || (y.publishedAt || 0) - (x.publishedAt || 0));
  const tur = {}, secilen = [], kalan = [];
  for (const c of sirali) ((tur[c.category] = (tur[c.category] || 0) + 1) <= turTavani ? secilen : kalan).push(c);
  return [...secilen, ...kalan].slice(0, n);
}

// ---- olay dosyası: aynı konunun öteki haberleri ----
const DURAK = new Set("bir ile için olan oldu daha sonra göre yeni son ilk çok kadar dedi açıkl veril etti ediyo olara yılın büyük karşı nasıl neden detay haber geldi".split(" ").map(w => w.slice(0, 5)));
export function kokler(metin) {
  const s = String(metin || "").replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase().replace(/['’]\p{L}+/gu, "");
  return new Set((s.replace(/yapay zek[aâ]\p{L}*/gu, "yapayzeka").match(/\p{L}+/gu) || []).filter(w => w.length > 2).map(w => w.slice(0, 5)).filter(w => !DURAK.has(w)));
}
// Aynı dosya: en az iki ortak sözcük ve bunların başlığın ağırlığının en az yüzde 36'ı olması. Az geçen sözcük ağır sayılır.
export function ilgiliBul(kart, kartlar, tavan = 12) {
  const k = kartlar.map(c => [c, kokler(c.title)]), say = new Map(), bu = kokler(kart.title);
  for (const [, s] of k) for (const w of s) say.set(w, (say.get(w) || 0) + 1);
  const agirlik = (w) => Math.log((kartlar.length + 1) / ((say.get(w) || 0) + 1)), toplam = (s) => [...s].reduce((t, w) => t + agirlik(w), 0);
  const uyar = (s) => { const ortak = [...s].filter(w => bu.has(w)); return ortak.length >= 2 && toplam(ortak) >= 0.36 * Math.min(toplam(s), toplam(bu)); };
  return k.filter(([c, s]) => c.id !== kart.id && ((kart.olay && c.olay === kart.olay) || uyar(s)))
    .map(([c]) => c).sort((x, y) => (y.publishedAt || 0) - (x.publishedAt || 0)).slice(0, tavan);
}

// Haber sekmesi: en gerekli haberler, birkaçı sürpriz (az görünen türün en iyisi). Sıra listeden gelir.
export function enGerekli(liste, puan, sinir = 50, surpriz = 5) {
  if (liste.length <= sinir) return liste;
  const sirali = [...liste].sort((x, y) => puan(y) - puan(x)), secilen = new Set(sirali.slice(0, sinir - surpriz)), say = {};
  for (const c of secilen) say[c.category] = (say[c.category] || 0) + 1;
  while (secilen.size < sinir) {
    let en = null;
    for (const c of sirali) if (!secilen.has(c) && (!en || (say[c.category] || 0) < (say[en.category] || 0))) en = c;
    secilen.add(en); say[en.category] = (say[en.category] || 0) + 1;
  }
  return liste.filter(c => secilen.has(c));
}

// Başlık 30 film diyorsa ve kartta 12'si varsa düğme bunu söyler.
export function listedeki(c, n) {
  const m = Number(String(c.title || "").match(/(?:^|\s)(\d{2,3})\s+(?:\p{L}+\s+)?(?:film|dizi|oyun|yapım)/iu)?.[1]);
  return m > n && n > 1 ? ` (listede ${m} var)` : "";
}

// Süren bir olayın bugünkü halkası "eski" sayılmaz: "11 Aralık'ta başladı" yeni takası eskitmez.
export const suruyorMu = (s) => /başla(dı|yan|mıştı)|\bberi\b|bu yana|sürüyor|devam ed/i.test(String(s || ""));
// Kartta özet cümle ortasında kesilmez: sığan tam cümleler, en az ilki.
export function tamCumle(metin, sinir) {
  const s = String(metin || "").trim();
  if (s.length <= sinir) return s;
  const c = s.split(/(?<=[^\d\s][.!?…])(?<!\b(?:Dr|Prof|Sn|vb|St)\.)\s+(?=[A-ZÇĞİÖŞÜ0-9"'“])/);
  let l = c[0];
  for (const x of c.slice(1)) { if (l.length + x.length + 1 > sinir) break; l += " " + x; }
  return l;
}
