// Akış'ın seni tanıyan tarafı: haberin konusu, konu konu öğrenme, sıralama dengesi, ilk beş, "neden gördüm", hatırlatma. Ekran çizmez, ağ kullanmaz.
// Konu puanları kişiseldir: state.akis.konu = { "Formula 1": { p, n, ts, kapali, oruc } }. oruc: konunun geri geleceği an. p yarı ömrü 45 gün; n kaç kez ilgiyle okunduğu.
import { state } from "./state.js?v=9.48.10";
import { akisAlan, agirMi, kokler, ayniOlay } from "./akis-sayi.js?v=9.48.10";

const GUN = 86400000;
const kucuk = (s) => String(s || "").toLocaleLowerCase("tr");
// [konu, tür, düzenli ifade]. Sözcük başından eşleşir; Türkçe ekler sonda serbesttir.
const SOZLUK = [
  ["Formula 1", "spor", "formula 1|f1 |grand prix|verstappen|hamilton|ferrari"], ["Futbol", "spor", "futbol|süper lig|galatasaray|fenerbahçe|beşiktaş|trabzonspor|şampiyonlar ligi|premier lig|gol |teknik direktör|tff"],
  ["Basketbol", "spor", "basketbol|euroleague|nba|anadolu efes"], ["Voleybol", "spor", "voleybol|filenin sultanları"], ["Tenis", "spor", "tenis|wimbledon|djokovic|alcaraz|sinner"], ["Olimpiyat ve atletizm", "spor", "olimpiyat|atletizm|maraton|yüzme şampiyona"],
  ["Fitness", "spor", "fitness|kas kütle|direnç antrenman|egzersiz|spor salonu|protein"], ["Asgari ücret ve maaş", "ekonomi", "asgari ücret|emekli maaş|memur zamm|maaş|kıdem"], ["Enflasyon", "ekonomi", "enflasyon|tüfe|üfe|fiyat artış|hayat pahalı"],
  ["Altın ve döviz", "ekonomi", "altın(?! madalya| küre)|dolar|euro(?!news|pe|league)|döviz|kur "], ["Borsa ve yatırım", "ekonomi", "borsa|bist|hisse|yatırımcı|tahvil|nasdaq|s&p"], ["Kripto para", "ekonomi", "bitcoin|kripto|ethereum|stablecoin|blokzincir"],
  ["Faiz ve merkez bankası", "ekonomi", "faiz|merkez bankası|tcmb|fed |ecb"], ["Konut ve kira", "ekonomi", "konut|kira|emlak|tapu|toki"], ["Vergi", "ekonomi", "vergi|kdv|ötv|mtv"], ["Enerji", "ekonomi", "petrol|doğal gaz|doğalgaz|elektrik üret|nükleer sant|akkuyu|güneş enerji|rüzgar enerji"],
  ["Girişimler", "teknoloji", "girişim|startup|yatırım turu|fintech|unicorn"], ["Yapay zeka", "teknoloji", "yapay zek|openai|chatgpt|gemini|anthropic|claude|deepmind|dil model|nvidia"], ["Telefon ve cihaz", "teknoloji", "iphone|samsung|android|akıllı telefon|akıllı saat|xiaomi|apple"],
  ["Sosyal medya", "teknoloji", "instagram|tiktok|youtube|whatsapp|sosyal medya|meta "], ["Siber güvenlik", "teknoloji", "siber|hacker|veri sızıntı|fidye yazılım"], ["Oyunlar", "teknoloji", "playstation|ps5|ps6|xbox|nintendo|video oyun|bilgisayar oyun|oyun dünya|oyun stüdyo|oyuncular[ıi]n|steam|epic games|ubisoft|rockstar|rol yapma oyun|dlc|gta"],
  ["Robotlar", "teknoloji", "robot|insansı"], ["Elektrikli araç", "teknoloji", "elektrikli araç|elektrikli otomobil|tesla|togg|byd|şarj istasyon"], ["Otomobil", "teknoloji", "otomobil|araba|otomotiv|trafik|sürücü"],
  ["Havacılık ve savunma", "teknoloji", "tusaş|kaan|f-35|f-16|savaş uçağı|baykar|bayraktar|savunma sanayi|aselsan|roketsan|havacılık|uçak|helikopter|iha |siha"], ["Uzay", "bilim", "uzay|nasa|spacex|roket|gezegen|galaksi|gökada|yıldız|astronot|teleskop|ay'a|mars|asteroit|karadelik|kara delik"],
  ["Fizik", "bilim", "fizik|kuantum|parçacık|cern|foton|atom"], ["Beyin ve psikoloji", "bilim", "beyin|psikoloj|nöro|bilinç|hafıza|depresyon|uyku"], ["Sağlık", "bilim", "sağlık|hastalık|kanser|kalp|aşı|virüs|ilaç|doktor|tedavi|bağışıklık|obezite"],
  ["Evrim ve biyoloji", "bilim", "evrim|biyoloj|dna|gen |genetik|hücre|bakteri|fosil|dinozor"], ["Hayvanlar", "bilim", "hayvan|kedi|köpek|kuş|balina|balık|arı |arılar|böcek|solucan|kedigil|ahtapot"], ["İklim ve doğa", "bilim", "iklim|küresel ısınma|kuraklık|okyanus|orman|sera gazı|buzul|volkan"],
  ["Deprem ve afet", "turkiye", "deprem|afad|sel |heyelan|fırtına"], ["Hava durumu", "turkiye", "meteoroloji|kar yağış|hava durumu|sağanak"], ["Yargı ve davalar", "turkiye", "dava|mahkeme|savcı|iddianame|mütalaa|tutuklu|gözaltı|hapis"], ["Türkiye siyaseti", "turkiye", "tbmm|meclis|chp|ak parti|akp|mhp|dem parti|erdoğan|özgür özel|imamoğlu|seçim|milletvekil"],
  ["Eğitim", "turkiye", "meb |okul|öğrenci|üniversite|yks|lgs|öğretmen"], ["Ankara", "turkiye", "ankara|mansur yavaş|ego "], ["İstanbul", "turkiye", "istanbul|marmaray|iett"], ["Ulaşım", "turkiye", "metro|hızlı tren|havalimanı|köprü|otoyol"],
  ["Orta Doğu", "dunya", "israil|gazze|filistin|iran|suriye|lübnan|irak|yemen|husi|hizbullah|hamas|netanyahu"], ["Rusya ve Ukrayna", "dunya", "ukrayna|rusya|putin|zelenski|kremlin|kiev|moskova"], ["ABD", "dunya", "abd|trump|beyaz saray|washington|kongre|new york|pentagon"],
  ["Avrupa", "dunya", "avrupa birliği|ab |almanya|fransa|macron|ingiltere|italya|ispanya|yunanistan|brüksel|nato"], ["Çin ve Asya", "dunya", "çin|pekin|tayvan|japonya|kore|hindistan|pakistan|endonezya"], ["Göç", "dunya", "göçmen|mülteci|sığınmacı|göç "],
  ["Sinema ve dizi", "ilginc", "film|sinema|(?<!bir )dizi(?!l)|netflix|disney|hbo|prime video|oscar|yönetmen|oyuncu kadro|oyuncusu|marvel|fragman|gişe"], ["Müzik", "ilginc", "müzik|şarkı|albüm|konser|spotify|grammy|besteci"], ["Kitap ve edebiyat", "ilginc", "kitap|roman|yazar|edebiyat|şair|nobel edebiyat"], ["Yemek", "ilginc", "yemek|mutfak|tarif|restoran|lezzet|kahve|çikolata|gastronomi"],
  ["Seyahat", "ilginc", "seyahat|turizm|turist|vize|tatil|otel|gezi"], ["Sanat ve müze", "ilginc", "sanat|müze|resim sergi|heykel|ressam|tablo"], ["Mimari", "ilginc", "mimar|gökdelen|katedral|saray"], ["Arkeoloji", "tarih", "arkeoloj|antik|kazı |höyük|mezar|göbeklitepe|hitit|roma imparator"],
  ["Osmanlı tarihi", "tarih", "osmanlı|padişah|sultan |fatih sultan|sadrazam"], ["Cumhuriyet tarihi", "tarih", "atatürk|cumhuriyetin ilan|kurtuluş savaşı|çanakkale|lozan"], ["Dünya savaşları", "tarih", "dünya savaşı|nazi|hitler|normandiya|hiroşima"], ["Tarih", "tarih", "yılında bugün|yüzyıl|imparatorlu|tarihte|ortaçağ|orta çağ"]
].map(([ad, tur, r]) => ({ ad, tur, r: new RegExp(`(?<![\\p{L}\\d])(?:${r})`, "u") }));
export const KONULAR = SOZLUK.map(k => k.ad);
export const GENEL = new Set(["turkiye", "dunya", "ekonomi", "teknoloji", "bilim", "tarih", "spor", "ilginc", "bbc türkçe", "trt haber", "euronews türkçe", "bloomberg ht", "sciencedaily", "webrazzi", "ntv", "haber", "güncel"]);

export function konuAlan() { const a = akisAlan(); if (!a.konu || typeof a.konu !== "object" || Array.isArray(a.konu)) a.konu = {}; return a.konu; }

// Kartın konuları; başlıkta geçen önce gelir. Sözlükte olmayan, kişinin kendi eklediği konular da aranır.
const bellek = new Map();
export function konulari(c) {
  if (!c) return [];
  const ozel = Object.keys(konuAlan()).filter(k => !KONULAR.includes(k)), im = `${c.title}|${ozel.length}|${(c.tags || []).length}`, eski = bellek.get(c.id);
  if (eski?.im === im) return eski.l;
  const bas = `${kucuk(c.title)} `, govde = `${bas} ${kucuk(c.summary)} ${kucuk(c.deep).slice(0, 420)} `, say = new Map();
  if (c.konu) say.set(c.konu, 5);
  SOZLUK.forEach(k => { const p = (k.r.test(bas) ? 3 : 0) + (k.r.test(govde) ? 1 : 0); if (p) say.set(k.ad, (say.get(k.ad) || 0) + p); });
  ozel.forEach(k => { const s = kucuk(k), p = (bas.includes(s) ? 3.5 : 0) + (govde.includes(s) || kucuk(c.customTopic) === s ? 1.5 : 0); if (p) say.set(k, p); });
  const l = [...say].sort((x, y) => y[1] - x[1]).slice(0, 4).map(x => x[0]);
  if (bellek.size > 900) bellek.clear();
  bellek.set(c.id, { im, l });
  return l;
}

// ---- uygulamanın bildikleri: yalnız konu adı üretir, ayrıntı taşımaz ----
export const SOYLEDI = "hobin olduğunu söyledin";
export function uygulamaKonulari() {
  const s = state.shared || {}, canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted), out = new Map(), ekle = (k, neden, p = 1.2) => { if (k && !out.has(k)) out.set(k, { neden, p }); };
  if ((state.config?.profile || "alperen") === "alperen") { ekle("Sinema ve dizi", SOYLEDI, 1.6); ekle("Oyunlar", SOYLEDI, 1.6); }
  if ((state.spor?.history || []).length > 3) ekle("Fitness", "antrenmanlarından");
  const f = canli(state.films), tur = {};
  f.forEach(x => (x.genres || []).forEach(g => { tur[g] = (tur[g] || 0) + 1; }));
  if (f.length > 3) ekle("Sinema ve dizi", "film listenden");
  if ((tur["Bilim Kurgu"] || 0) > 2) ekle("Uzay", "izlediğin bilim kurgulardan", 1);
  if ((tur["Tarih"] || 0) + (tur["Savaş"] || 0) > 2) ekle("Tarih", "izlediğin tarih filmlerinden", 1);
  if (canli(s.books).length > 1) ekle("Kitap ve edebiyat", "kitaplığından", 0.8);
  if (canli(state.places).length > 3) ekle("Yemek", "mekan listenden", 0.8);
  if (canli(s.vehicle).length) ekle("Otomobil", "arabandan", 0.6);
  if (Object.keys(state.ps5 || {}).length > 1) ekle("Oyunlar", "PS5 takibinden", 0.8);
  if (Object.keys(state.music || {}).length > 2) ekle("Müzik", "dinlediklerinden", 0.7);
  const bugun = new Date().toISOString().slice(0, 10), t = canli(s.trips).find(x => (x.endDate || x.startDate || "") >= bugun), yer = String(t?.destination || "").split(",")[0].trim();
  if (yer.length > 2 && yer.length < 26) ekle(yer, "yaklaşan gezinden", 2);
  return out;
}

// ---- konu orucu: bıkılan konu bir hafta susar, süre dolunca puanı neyse onunla geri gelir ----
export const ORUC_GUN = 7;
const oructaMi = (k) => Number(k?.oruc) > Date.now();
export const orucGun = (ad) => { const k = konuAlan()[ad]; return oructaMi(k) ? Math.ceil((k.oruc - Date.now()) / GUN) : 0; };
// Haberin asıl konusu ya da ikinci konusu oruçtaysa kart gösterilmez; geçerken değinen haber kalır.
export const oructaKart = (c) => konulari(c).slice(0, 2).some(ad => oructaMi(konuAlan()[ad]));
// Süresi dolanları açar ve adlarını döndürür; aynı konu bir kez haber verilir.
export function orucBitenler() {
  const l = Object.entries(konuAlan()).filter(([, k]) => k?.oruc && !oructaMi(k));
  l.forEach(([, k]) => { delete k.oruc; k.ts = Date.now(); });
  return l.map(([ad]) => ad);
}

// ---- öğrenme ----
const guncel = (k) => (k ? (Number(k.p) || 0) * 0.5 ** ((Date.now() - (k.ts || Date.now())) / (45 * GUN)) : 0);
export function konuPuani(ad, uyg = uygulamaKonulari()) {
  const k = konuAlan()[ad];
  if (k?.kapali || oructaMi(k)) return -20;
  const p = guncel(k);
  return p + (p > -1 ? uyg.get(ad)?.p || 0 : 0);
}
export function konuOgren(c, delta) {
  const alan = konuAlan(), t = Date.now();
  konulari(c).slice(0, 3).forEach((ad, i) => {
    const k = alan[ad], p = guncel(k) + delta * (i ? 0.35 : 0.8);
    alan[ad] = { ...k, p: Math.round(Math.max(-6, Math.min(12, p)) * 100) / 100, n: (k?.n || 0) + (delta > 0 ? 1 : 0), ts: t };
  });
  budama();
}
function budama() {
  const alan = konuAlan(), l = Object.entries(alan);
  if (l.length > 80) akisAlan().konu = Object.fromEntries(l.sort((x, y) => Number(Boolean(y[1].elle || y[1].kapali || y[1].oruc)) - Number(Boolean(x[1].elle || x[1].kapali || x[1].oruc)) || Math.abs(guncel(y[1])) - Math.abs(guncel(x[1]))).slice(0, 70));
}
export function konuAyarla(ad, yon) {
  const alan = konuAlan(), k = alan[ad];
  if (yon === "sil") delete alan[ad];
  else if (yon === "oruc") alan[ad] = { p: 0, n: 0, ts: Date.now(), ...k, oruc: Date.now() + ORUC_GUN * GUN };
  else if (yon === "orucboz") { if (k) delete k.oruc; }
  else if (yon === "hobi") alan[ad] = { n: k?.n || 0, p: Math.max(3, guncel(k)), ts: Date.now(), elle: 1 };
  else if (yon === "hobidegil") alan[ad] = { n: k?.n || 0, p: -1.5, ts: Date.now(), elle: 1 };
  else if (yon === "kapat") alan[ad] = { ...k, p: 0, n: k?.n || 0, ts: Date.now(), kapali: 1 };
  else alan[ad] = { n: k?.n || 0, p: Math.max(-6, Math.min(12, (k?.kapali ? 0 : guncel(k)) + yon)), ts: Date.now(), elle: 1 };
}
export const seviye = (ad) => { const n = konuAlan()[ad]?.n || 0; return n < 6 ? "başlangıç" : n < 18 ? "orta" : "ileri"; };
export function pano() {
  const uyg = uygulamaKonulari(), alan = konuAlan();
  return [...new Set([...Object.keys(alan), ...uyg.keys()])].map(ad => ({ ad, p: konuPuani(ad, uyg), n: alan[ad]?.n || 0, kapali: Boolean(alan[ad]?.kapali), oruc: orucGun(ad), neden: uyg.get(ad)?.neden || "", seviye: seviye(ad) })).sort((x, y) => Number(x.kapali || x.oruc > 0) - Number(y.kapali || y.oruc > 0) || y.p - x.p);
}
export const sevdikleri = (n = 8) => pano().filter(k => !k.kapali && !k.oruc && k.p > 0.7).slice(0, n);

// Hobi sayılan konular: puanı artıda olanlar günün kartlarında kendi payını alır.
export const HOBILER = ["Sinema ve dizi", "Oyunlar", "Müzik", "Kitap ve edebiyat", "Formula 1", "Futbol", "Basketbol", "Voleybol", "Tenis", "Fitness", "Yemek", "Seyahat", "Otomobil", "Sanat ve müze", "Mimari", "Uzay", "Hayvanlar", "Yapay zeka", "Havacılık ve savunma", "Telefon ve cihaz"];

// ---- haberin niteliği ----
const YURT = /(?<!\p{L})(?:türkiye|türk |ankara|istanbul|izmir|konya|tbmm|bakan(?:ı|lığı)|cumhurbaşkan|chp|ak parti|mhp|tcmb|tüik|imamoğlu|erdoğan|gaziantep|antalya|bursa|adana|diyarbakır|trabzon|hatay)/u;
const YABAN = /(?<!\p{L})(?:abd|trump|kanada|belçika|brezilya|arjantin|meksika|küba|venezuela|israil|gazze|iran|irak|suriye|lübnan|libya|mısır|rusya|ukrayna|putin|çin|japonya|kore|hindistan|pakistan|endonezya|avustralya|almanya|fransa|ingiltere|italya|ispanya|yunanistan|hollanda|polonya|macaristan|sırbistan|avrupa birliği|afrika|sudan|nijerya|özbekistan)/u;
export function bolge(c) {
  const t = kucuk(c.title);
  if (YURT.test(t)) return "turkiye";
  if (c.category === "dunya" || YABAN.test(t)) return "dunya";
  return c.category === "turkiye" ? "turkiye" : "";
}
const IDDIA = /iddia(?!name|s[ıi]yla|lar[ıi]yla|s[ıi]ndan)|öne sür|ileri sür|sözde|kulis|söylenti|sızdır|sızan|allegedly|reportedly/i;
export function guvenSozu(c) {
  if (!c.isNews) return c.source || "ArslanLife";
  if (c.kisaVideo?.uzun) return c.paylas ? c.source : `${c.source} videosu`;
  const n = Number(c.sourceCount) || 1, kim = n > 1 ? `${n} kaynak yazdı` : `yalnız ${c.source || "bir kaynak"} yazdı`;
  if (["aciklama", "dogrulandi", "yalanlandi"].includes(c.asama)) return kim; // aşaması ayrıca gösterilir
  return c.asama === "iddia" || IDDIA.test(`${c.title} ${c.summary}`) ? `iddia, ${kim}` : kim;
}

// ---- günün ilk beşi: zevkten bağımsız, kaç kaynağın yazdığına ve tazeliğe göre ----
export function ilkBes(kartlar) {
  const t = Date.now(), l = [];
  const aday = kartlar.filter(c => c.isNews && !c.kisaVideo?.uzun && t - c.publishedAt < 30 * 3600000)
    .map(c => ({ c, p: (Number(c.sourceCount) || 1) * 1.6 + Math.min(6, (c.parcalar || []).length) * 0.5 + (1 - (t - c.publishedAt) / (30 * 3600000)) + (bolge(c) ? 0.5 : c.category === "ekonomi" ? 0.4 : c.category === "spor" ? -0.8 : 0) })).sort((x, y) => y.p - x.p);
  for (const { c } of aday) {
    if (l.length >= 5) break;
    if (l.filter(x => bolge(x) === bolge(c)).length >= 3 || l.some(x => ayniOlay(kokler(x.title), kokler(c.title)))) continue;
    l.push(c);
  }
  return l;
}

// Bilinmesi ne kadar gerekli (0-10): kişiye göre puan, yoksa derleyicinin puanı, o da yoksa kaç kaynağın yazdığı.
export function onemi(c, z) {
  if (!c.isNews) return 0;
  const n = Number(c.sourceCount) || 1, p = z ? (Number.isFinite(c.onem) ? (z.b + c.onem) / 2 : z.b) : c.onem;
  return Number.isFinite(p) ? Math.min(10, p + Math.min(2, (n - 1) * 0.6)) : Math.min(10, 2.5 + n * 1.5);
}

// ---- sıralama: önce ilk beş, sonra her on kartta 3 önemli (O), 3 hobi (H), 2 ilgi (I), 1 bilgi (B), 1 sürpriz (S) ----
const KALIP = ["O", "H", "I", "O", "B", "H", "I", "O", "S", "H"];
const KALIP_GECE = ["B", "H", "S", "I", "H", "B", "O", "I", "H", "S"]; // 22.00'den sonra bilgi ve hafif haber öne geçer
export const yuvalar = new Map(); // kart kimliği -> { y, konu, sira }
export function sirala(kartlar, { seen = [], videolar = [], hatirla = null, once = [], gece = false, zevk = {} } = {}) {
  const a = akisAlan(), gordu = new Set(seen), uyg = uygulamaKonulari(), bes = ilkBes([...once, ...kartlar]), out = [], alindi = new Set();
  const gorulmemis = kartlar.filter(c => !gordu.has(c.id)), havuz = gorulmemis; // görülen kart geri gelmez; hepsi bitince akış da biter
  const say = {}; a.okunan.forEach(x => { say[x.k] = (say[x.k] || 0) + 1; });
  const ilgi = (c) => {
    const k = konulari(c), p = k.map(x => konuPuani(x, uyg));
    if (p.some(x => x <= -20)) return -50;
    const s = (p[0] || 0) + (p[1] || 0) * 0.4 + Math.log(Math.max(0.3, Number(a.weights?.[c.category]) || 1)) * 0.8, z = zevk[c.id];
    return z ? s * 0.5 + (z.s - 5) * 0.8 : s; // kart puanlandıysa konu yarı ağırlıkta kalır: sevilen konunun sıkıcı haberi öne geçmesin
  };
  const temel = new Map(havuz.map(c => [c.id, { i: ilgi(c), o: onemi(c, zevk[c.id]), t: c.publishedAt ? Math.max(0, 1.5 - (Date.now() - c.publishedAt) / (36 * 3600000)) : 0.4 }]));
  const deger = (c) => { const x = temel.get(c.id); return x.i * 0.5 + x.t + x.o * 0.22 + (c.image ? 0.2 : -0.6); };
  // Ne bilinmesi gereken ne sevilecek olan haber en sona kalır.
  const bosuna = (c) => { const x = temel.get(c.id); return c.isNews && x.o < 5.5 && x.i < 0.6; };
  const hobi = (c) => konulari(c).slice(0, 2).find(k => HOBILER.includes(k) && konuPuani(k, uyg) > 0.4);
  const koy = (c, y, ek = {}) => { alindi.add(c.id); yuvalar.set(c.id, { y, konu: konulari(c)[0] || "", ...ek }); out.push(c); };
  // once: kişinin bu oturumda geçtiği kartlar; ilk beşteki sıraları korunur ama yeniden dizilmezler.
  const gecti = new Set(once.map(c => c.id));
  bes.forEach((c, i) => { if (gecti.has(c.id)) { alindi.add(c.id); yuvalar.set(c.id, { y: "bes", sira: i + 1, konu: konulari(c)[0] || "" }); } else if (!gordu.has(c.id)) koy(c, "bes", { sira: i + 1 }); });
  const dizi = kartlar.filter(c => c.dizi && !gordu.has(c.id) && !gecti.has(c.id)).sort((x, y) => x.dizi.n - y.dizi.n)[0];
  if (dizi) koy(dizi, "dizi");
  const sonra = kartlar.find(c => c.sonra && !gordu.has(c.id) && !gecti.has(c.id));
  if (sonra) koy(sonra, "sonra");
  const sirali = havuz.filter(c => !alindi.has(c.id) && temel.get(c.id).i > -40).sort((x, y) => deger(y) - deger(x));
  const bagli = new Map(sirali.filter(c => c.haberId).map(c => [c.haberId, c]));
  const uygun = {
    O: (c) => c.isNews && temel.get(c.id).o >= 6.5, H: (c) => Boolean(hobi(c)) && temel.get(c.id).i > 0, B: (c) => !c.isNews && !c.dizi && !(c.haberId && !alindi.has(c.haberId) && temel.has(c.haberId)),
    I: (c) => temel.get(c.id).i > 0.9, S: (c) => c.surpriz || !agirMi(c) && temel.get(c.id).i < 0.9 && (zevk[c.id]?.s ?? 5) >= 5 && (say[c.category] || 0) <= (a.okunan.length / 9 || 1)
  };
  const arka = () => { const c = out.at(-1), b = c && bagli.get(c.id); if (b && !alindi.has(b.id)) koy(b, "arka", { haber: c.title }); };
  arka();
  const son = []; // son kartların konuları: aynı konu art arda gelmez, on kartta yinelendikçe geriye düşer
  for (let i = 0; alindi.size < sirali.length + bes.length + 1 && i < 400; i++) {
    const y = (gece ? KALIP_GECE : KALIP)[i % KALIP.length], bos = sirali.filter(c => !alindi.has(c.id));
    if (!bos.length) break;
    const uyan = bos.filter(c => !bosuna(c)), l = uyan.filter(uygun[y]), aday = l.length ? l : uyan.length ? uyan : bos;
    const puan = (c) => { const x = temel.get(c.id), k = konulari(c)[0]; return (y === "O" ? x.o * 0.6 + x.t : y === "I" || y === "H" ? x.i + x.t : deger(c) + (y === "S" && c.surpriz ? 5 : 0)) - (k ? son.filter(z => z === k).length * 1.1 + (son.at(-1) === k ? 6 : 0) : 0); };
    const c = aday.map(x => [x, puan(x)]).reduce((p, q) => (q[1] > p[1] ? q : p))[0], x = temel.get(c.id);
    koy(c, l.length ? { O: "onemli", H: "hobi", I: "ilgi", B: "bilgi", S: "surpriz" }[y] : hobi(c) && x.i > 0 ? "hobi" : x.i > 0.9 ? "ilgi" : c.isNews ? (x.o >= 6.5 ? "onemli" : "gundem") : "bilgi", y === "H" || !l.length ? { hobi: hobi(c) } : {});
    son.push(konulari(c)[0] || ""); if (son.length > 10) son.shift();
    arka();
  }
  const sonuc = [...out], kapali = a.videoKapali || [], v = videolar.filter(x => !gordu.has(x.id) && !kapali.includes(x.kanal) && konuPuaniKart(x, uyg) > -10), kanal = [];
  for (let i = 7; i < sonuc.length && kanal.length < 6 && v.length; i += 9) {
    const n = Math.max(0, v.findIndex(x => !kanal.includes(x.kanal))), [x] = v.splice(n, 1);
    kanal.push(x.kanal); yuvalar.set(x.id, { y: "video", konu: konulari(x)[0] || "" }); sonuc.splice(i, 0, x);
  }
  if (hatirla) { yuvalar.set(hatirla.id, { y: "hatirla" }); sonuc.splice(Math.min(5, sonuc.length), 0, hatirla); }
  return sonuc;
}
const konuPuaniKart = (c, uyg) => Math.min(0, ...konulari(c).map(k => konuPuani(k, uyg)));

export function nedenSozu(c) {
  if (c._sharedMeta) return `${c._sharedMeta.fromName} sana gönderdi.`;
  if (c.paylas) return "Bu videoyu sen paylaştın.";
  if (c.surpriz) return `Sürpriz: az baktığın bir alandan${c.konu ? `, ${c.konu}` : ""}. Beğenirsen benzerleri artar.`;
  const y = yuvalar.get(c.id) || {}, konu = y.konu || konulari(c)[0] || "", k = konu ? konuAlan()[konu] : null, uyg = konu ? uygulamaKonulari().get(konu) : null;
  if (y.y === "bes") return `Günün en çok yazılan ${y.sira}. haberi. Bunu zevkine bakmadan gösteriyorum.`;
  if (c.sonra) return "Günler önce okuduğun, o gün sonucu belli olmayan haberler. Haftada bir kez gelir.";
  if (c.merdiven) return "Bu haberi okumuştun. Durumu değiştiği için bir kez daha geldi.";
  if (c.dizi) return `Beş günlük merak dizin: ${c.dizi.ad}. En çok okuduğun konulardan seçtim.`;
  if (y.y === "arka") return `Az önceki haberin arkasındaki bilgi: "${y.haber}"`;
  if (y.y === "hatirla") return "Daha önce sevdiğin bir bilgi, unutma diye geri geldi.";
  if (y.y === "video") return `${c.kanal} kanalı açık. Kanalları ilgi panosundan seçebilirsin.`;
  if (y.y === "onemli") return `Bilmen gerektiğini düşündüğüm bir haber${Number(c.sourceCount) > 1 ? `, ${c.sourceCount} kaynak yazdı` : ""}.`;
  if (y.y === "hobi" && y.hobi) return `Hobilerinden: ${y.hobi}.`;
  if (k?.elle && k.p > 0) return `"${konu}" konusunu sen artırdın.`;
  if (k && k.n >= 2 && guncel(k) > 0.5) return `"${konu}" yazılarını sık okuyorsun (${k.n} kez).`;
  if (uyg?.neden === SOYLEDI) return `"${konu}" hobin olduğunu söylemiştin.`;
  if (uyg) return `"${konu}" konusunu ${uyg.neden} tahmin ettim.`;
  if (y.y === "surpriz") return "Az baktığın bir alandan sürpriz.";
  if (y.y === "bilgi" || !c.isNews) return "Günün taze bilgilerinden.";
  return "Bugünün öteki haberlerinden.";
}

// ---- unutturmaz: beğenilen ya da saklanan bilgi 3, 10 ve 30 gün sonra tek cümleyle döner ----
const ARA = [3, 10, 30];
export function hatirlaEkle(c) {
  const a = akisAlan(), l = Array.isArray(a.hatirla) ? a.hatirla : [];
  if (!c || c.isNews || c.video || c.hatirla || l.some(x => x.id === c.id)) return;
  a.hatirla = [{ id: c.id, t: String(c.title).slice(0, 120), m: String(c.summary || "").slice(0, 260), g: c.image || "", u: c.url || "", k: c.category || "ilginc", kay: c.source || "", ts: Date.now(), as: 0 }, ...l].slice(0, 60);
}
export function hatirlaSil(id) { const a = akisAlan(); a.hatirla = (a.hatirla || []).filter(x => x.id !== id); }
export function siradakiHatirlatma() {
  const x = (akisAlan().hatirla || []).filter(h => h.as < ARA.length && Date.now() - h.ts >= ARA[h.as] * GUN).sort((p, q) => p.ts - q.ts)[0];
  return x ? { id: `hatirla-${x.id}-${x.as}`, hatirla: x.id, category: x.k, title: x.t, summary: x.m, deep: "", image: x.g, url: x.u, source: x.kay, gunOnce: Math.round((Date.now() - x.ts) / GUN) } : null;
}
export function hatirlatildi(kartId) {
  const x = (akisAlan().hatirla || []).find(h => kartId === `hatirla-${h.id}-${h.as}`);
  if (x) x.as++;
}

// ---- süre ve kazanç ----
export const kartSaniye = (c) => (c.video ? 35 : 5 + `${c.title} ${c.summary || ""}`.split(/\s+/).length / 3.2);
export function sureyeGore(l, dakika) { let s = 0; const out = []; for (const c of l) { if (s >= dakika * 60) break; out.push(c); s += kartSaniye(c); } return out; }
export function kazancSozu() {
  const w = akisAlan().weeklyStats || {}, dk = Math.round((w.sn || 0) / 60);
  if (!w.readCount) return "";
  return `Bu hafta ${[dk ? `${dk} dakika` : "", w.haber ? `${w.haber} haber` : "", w.bilgi ? `${w.bilgi} yeni bilgi` : "", w.video ? `${w.video} video` : ""].filter(Boolean).join(", ") || `${w.readCount} kart`}.`;
}

// ---- hatırlayan JARVIS: okunanların özeti bu telefonda durur ----
const ARSIV = "arslanlife_akis_arsiv";
const arsiv = () => { try { return JSON.parse(localStorage.getItem(ARSIV)) || []; } catch { return []; } };
// Okunan haberler, yeniden eskiye: { i: kimlik, t: başlık, m: özet, u: adres, ts }.
export const arsivListesi = () => arsiv();
export function arsivle(c) {
  if (!c?.title || c.hatirla) return;
  const l = arsiv();
  if (l.slice(0, 40).some(x => x.i === c.id)) return;
  l.unshift({ i: c.id, t: String(c.title).slice(0, 120), m: String(c.summary || "").slice(0, 170), u: c.url || (c.video ? `https://youtu.be/${c.video}` : ""), ts: Date.now() });
  try { localStorage.setItem(ARSIV, JSON.stringify(l.slice(0, 600))); } catch (e) { console.warn("Akış arşivi:", e); }
}
export function okuduklari(soru) {
  const kok = kokler(soru).filter(w => !["geçen", "hafta", "okudu", "okumu", "haber", "neydi", "hatır", "bulur", "hangi", "nerde", "nered"].includes(w)), l = arsiv();
  const puan = (x) => { const k = kokler(`${x.t} ${x.m}`); return kok.filter(w => k.includes(w)).length; };
  const bulunan = kok.length ? l.map(x => [x, puan(x)]).filter(x => x[1]).sort((x, y) => y[1] - x[1] || y[0].ts - x[0].ts).slice(0, 8).map(x => x[0]) : [];
  return [...new Set([...bulunan, ...l.slice(0, 6)])].map(x => `${new Date(x.ts).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}: ${x.t}. ${x.m}${x.u ? ` (${x.u})` : ""}`).join(" || ");
}
