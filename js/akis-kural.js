// Akış'a söylenen sözler ve gazetenin köşeleri: yalnız hesap, ekrana dokunmaz. Testi tools/akis_testi.mjs.
const kucuk = (s) => String(s || "").replace(/İ/g, "i").replace(/I/g, "ı").toLowerCase();
const TAKMA = { f1: "Formula 1", "formula": "Formula 1", dizi: "Sinema ve dizi", film: "Sinema ve dizi", sinema: "Sinema ve dizi", oyun: "Oyunlar", altın: "Altın ve döviz", dolar: "Altın ve döviz", savaş: "Savaş", siyaset: "Siyaset", politika: "Siyaset" };
const SIYASET = /(?<!\p{L})(?:siyas|chp|ak parti|akp|mhp|dem parti|tbmm|meclis|milletvekili|muhalefet|seçim|erdoğan|özgür özel|bahçeli|cumhurbaşkan|bakan(?!lık bursu))/u;
const SONUC = /kazan|yend|yenil|bitird|sonuç|sonuc|şampiyon|birinci|pole|zafer|galib|mağlup|berabere|podyum|\d+\s*-\s*\d+/u;

function konuBul(ad, konular) {
  const a = kucuk(ad).replace(/['’]\p{L}+/gu, "").replace(/\b(haber(ler)?(i|ini|leri|lerini)?|konusu(nu)?)\b/gu, "").trim();
  if (!a) return "";
  return TAKMA[a] || konular.find(k => kucuk(k) === a) || konular.find(k => kucuk(k).startsWith(a) && a.length > 3) || a;
}
// "Daha az siyaset, F1'de yalnız yarış sonucu" -> [{tur:"az",konu:"Siyaset"}, {tur:"sonuc",konu:"Formula 1"}]
export function sozCoz(soz, konular = []) {
  const out = [];
  for (const parca of String(soz || "").split(/[,.;\n]| ve (?=daha|artık)/)) {
    const p = kucuk(parca).replace(/\b(artık|lütfen|bana|biraz)\b/gu, "").replace(/\s+/g, " ").trim();
    if (!p) continue;
    let m, tur = "", ad = "";
    if ((m = p.match(/^(.+?)(?:['’]?(?:de|da|te|ta))? (?:yalnız(?:ca)?|sadece) (?:(?:yarış|maç) )?(?:sonuç|sonucu|sonuçları|sonuçlarını)/u))) [tur, ad] = ["sonuc", m[1]];
    else if ((m = p.match(/^daha az (.+)$/u) || p.match(/^(.+?) (?:azalt|azalsın|az olsun|az göster)$/u))) [tur, ad] = ["az", m[1]];
    else if ((m = p.match(/^daha (?:çok|fazla) (.+)$/u) || p.match(/^(.+?) (?:artır|arttır|artsın|çok olsun)$/u))) [tur, ad] = ["cok", m[1]];
    else if ((m = p.match(/^(?:asla|hiç) (.+?)(?: (?:gösterme|olmasın|gelmesin))?$/u) || p.match(/^(.+?) (?:gösterme|istemiyorum|gelmesin|olmasın|çıkmasın|kapat)$/u))) [tur, ad] = ["asla", m[1]];
    if (!tur) continue;
    const konu = tur === "asla" ? kucuk(ad).replace(/\b(haber(ler)?(i|ini|leri|lerini)?)\b/gu, "").trim() : konuBul(ad, konular);
    if (konu.length > 1) out.push({ tur, konu, soz: parca.trim() });
  }
  return out;
}
export const kuralSozu = (k) => (k.tur === "az" ? `${k.konu}: daha az` : k.tur === "cok" ? `${k.konu}: daha çok` : k.tur === "sonuc" ? `${k.konu}: yalnız sonuç` : `${k.konu}: asla`);
export function konudanMi(c, konu, konulari) {
  if (konu === "Siyaset") return SIYASET.test(kucuk(c.title));
  return konulari(c).slice(0, 2).includes(konu) || kucuk(c.title).includes(kucuk(konu));
}
const kaynaklari = (c) => (c.sources?.length ? c.sources : [c.source]).filter(Boolean);
// Kural ya da kapatılan kaynak yüzünden gösterilmeyecek haber. Bütün kaynakları kapalıysa gizlenir.
export function gizliMi(c, { kurallar = [], kaynak = {} }, konulari) {
  if (!c.isNews) return false;
  const l = kaynaklari(c);
  if (l.length && l.every(x => kaynak[x] === -1)) return true;
  return kurallar.some(k => k.tur === "sonuc" && konudanMi(c, k.konu, konulari) && !SONUC.test(kucuk(c.title)));
}
export function kuralPuani(c, { kurallar = [], kaynak = {} }, konulari) {
  let p = kaynaklari(c).some(x => kaynak[x] === 1) ? 1.5 : 0;
  for (const k of kurallar) if ((k.tur === "az" || k.tur === "cok") && konudanMi(c, k.konu, konulari)) p += k.tur === "cok" ? 2 : -3;
  return p;
}

// ---- köşeler ----
const metin = (c) => kucuk(`${c.title} ${c.summary || ""}`);
const UYARI = /grev|fırtına|kar yağış|sel |deprem|iptal|rötar|kapatıl|uyarı|protesto|gösteri|salgın|yangın/u;
// Yaklaşan (21 gün) ya da süren gezi için o yerin haberleri; grev ve hava uyarıları önde.
export function geziHaberleri(kartlar, gezi, adlar = []) {
  const yerler = [String(gezi?.destination || "").split(",")[0], ...adlar].map(x => kucuk(x).trim()).filter(x => x.length > 2);
  if (!yerler.length) return [];
  const re = new RegExp(`(?<!\\p{L})(?:${yerler.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "u");
  return kartlar.filter(c => re.test(metin(c))).sort((x, y) => UYARI.test(metin(y)) - UYARI.test(metin(x)) || (y.publishedAt || 0) - (x.publishedAt || 0)).slice(0, 4);
}
export function yaklasanGezi(geziler, bugun) {
  const son = new Date(Date.parse(`${bugun}T12:00:00Z`) + 21 * 86400000).toISOString().slice(0, 10);
  return (geziler || []).filter(t => !t.deleted && (t.endDate || t.startDate || "") >= bugun && (t.startDate || "") <= son).sort((x, y) => String(x.startDate).localeCompare(String(y.startDate)))[0] || null;
}
const ANKARA = /(?<!\p{L})(?:ankara|çankaya|keçiören|yenimahalle|etimesgut|mamak|sincan|gölbaşı|eryaman)/u;
const ANKARA_IS = /kesinti|su |elektrik|doğal ?gaz|yol|trafik|metro|ego |kapatıl|kar |yağış|fırtına|konser|festival|sergi|etkinlik|açıl/u;
// Başlığında Ankara geçen haberler; günlük hayatı ilgilendirenler önde.
export function ankaraHaberleri(kartlar) {
  return kartlar.filter(c => ANKARA.test(kucuk(c.title))).sort((x, y) => ANKARA_IS.test(metin(y)) - ANKARA_IS.test(metin(x)) || (y.publishedAt || 0) - (x.publishedAt || 0)).slice(0, 4);
}
// Listendeki film, dizi ya da oyunun geçtiği haberler.
export function cikisRadari(kartlar, adlar) {
  const l = [...new Set(adlar.map(a => String(a || "").trim()).filter(a => a.length > 3))], out = [];
  for (const c of kartlar) {
    const yapim = new Set([...(c.yapimlar || []), ...(c.oyunlar || [])].map(x => kucuk(x.ad || x)));
    const ad = l.find(a => { const k = kucuk(a); return yapim.has(k) || (k.length > 5 && kucuk(c.title).includes(k)); });
    if (ad) out.push({ c, ad });
  }
  return out.sort((x, y) => (y.c.publishedAt || 0) - (x.c.publishedAt || 0)).slice(0, 4);
}
const AYLAR = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];
// Haber metnindeki ilk gelecek "12 Mart (2027)" tarihi; yoksa boş.
export function tarihBul(yazi, bugun) {
  for (const m of kucuk(yazi).matchAll(/(?<!\d)([0-3]?\d) (ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)(?:['’]?\p{L}*)?(?: (20\d\d))?/gu)) {
    const ay = AYLAR.indexOf(m[2]) + 1, gun = Number(m[1]);
    if (gun < 1 || gun > 31) continue;
    let yil = Number(m[3]) || Number(bugun.slice(0, 4));
    const yaz = () => `${yil}-${String(ay).padStart(2, "0")}-${String(gun).padStart(2, "0")}`;
    if (!m[3] && yaz() < bugun) yil++;
    if (yaz() > bugun) return yaz();
  }
  return "";
}
// Haftada bir: en çok gösterilen konu için "devam mı?" sorusu.
export function haftalikSoru(kayit, simdi) {
  if (!kayit?.bas || simdi - kayit.bas < 7 * 86400000) return "";
  const [ad, n] = Object.entries(kayit.say || {}).sort((x, y) => y[1] - x[1])[0] || [];
  return n >= 12 ? ad : "";
}
