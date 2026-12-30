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
