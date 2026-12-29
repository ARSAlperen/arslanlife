// Akış'ta rakamı ve boyu hissettiren satırlar. Yapay zekâ kullanmaz: sayı kartın kendi metninden okunur, hesap burada yapılır.
import { escapeHtml as e } from "./state.js?v=9.48.10";
import { agirMi } from "./akis-sayi.js?v=9.48.10";

// Ölçüler: TÜİK ADNKS 31 Aralık 2025 (Ankara 5.910.320, Türkiye 86.092.168); Eryaman Stadyumu yaklaşık 20.560 kişi; futbol sahası 105 x 68 m;
// Ankara ili 25.632 km², Türkiye 783.562 km²; Ankara İstanbul kara yolu yaklaşık 450 km; Dünya'nın çevresi 40.075 km; Ay 384.400 km.
const ANKARA = 5910320, TURKIYE = 86092168, STAT = 20560, SAHA = 0.00714, ANKARA_ALAN = 25632, TURKIYE_ALAN = 783562, YOL = 450, CEVRE = 40075, AY = 384400;
const BIRLER = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"], ONLAR = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"];
const yaziyla = (n) => (n < 100 ? `${ONLAR[Math.floor(n / 10)]} ${BIRLER[n % 10]}`.trim() : n.toLocaleString("tr-TR"));
// Kaba bir ölçüdür; iki anlamlı basamak yeter.
const yuvarla = (n) => { const b = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / b) * b; };
const buyuk = (n) => { n = yuvarla(n); return n >= 1e9 ? `${(n / 1e9).toLocaleString("tr-TR")} milyar` : n >= 1e6 ? `${(n / 1e6).toLocaleString("tr-TR")} milyon` : n >= 10000 ? `${(n / 1000).toLocaleString("tr-TR")} bin` : n.toLocaleString("tr-TR"); };
// "yarısı", "üçte biri", "kendisi", "üç katı"
function kat(r) {
  if (r >= 0.87 && r <= 1.15) return "kadar";
  if (r > 1.15) return r < 1.75 ? "bir buçuk katı" : r < 10 && Math.abs(r - Math.round(r)) > 0.3 ? `${yaziyla(Math.floor(r))} buçuk katı` : `${r < 20 ? yaziyla(Math.round(r)) : buyuk(r)} katı`;
  if (r >= 0.42) return r > 0.6 ? "üçte ikisi" : "yarısı";
  const n = Math.round(1 / r);
  const ek = ["", "", "", "te", "te", "te", "da", "de", "de", "da", "da"][n];
  return n <= 10 ? `${yaziyla(n)}${ek} biri` : "";
}
const oran = (tam, iyelik, r) => { const k = kat(r); return k && (k === "kadar" ? `yaklaşık ${tam} kadar` : `yaklaşık ${iyelik} ${k}`); };

const OLCU = {
  kisi(n) {
    if (n < 9000) return "";
    if (n < 250000) { const r = n / STAT; return r < 0.85 ? (kat(r) ? `Eryaman Stadyumu'nun yaklaşık ${kat(r)}` : "") : r < 1.15 ? "Eryaman Stadyumu'nu bir kez doldurur" : `Eryaman Stadyumu'nu yaklaşık ${yaziyla(Math.round(r) || 1)} kez doldurur`; }
    if (n < ANKARA / 2.5) return `yaklaşık her ${yaziyla(Math.round(ANKARA / n))} Ankaralıdan biri kadar`;
    if (n < TURKIYE * 0.42) return oran("Ankara'nın nüfusu", "Ankara nüfusunun", n / ANKARA);
    return n < 7e9 ? oran("Türkiye'nin nüfusu", "Türkiye nüfusunun", n / TURKIYE) : "";
  },
  alan(n) {
    if (n < SAHA * 3) return "";
    if (n < ANKARA_ALAN * 0.09) return `yaklaşık ${buyuk(n / SAHA)} futbol sahası`;
    return n < TURKIYE_ALAN * 0.42 ? oran("Ankara ili", "Ankara ilinin", n / ANKARA_ALAN) : oran("Türkiye", "Türkiye'nin", n / TURKIYE_ALAN);
  },
  yol(n) {
    if (n < 150) return "";
    if (n < CEVRE * 0.42) return oran("Ankara İstanbul yolu", "Ankara İstanbul yolunun", n / YOL);
    return n < AY * 0.42 ? oran("Dünya'nın çevresi", "Dünya'nın çevresinin", n / CEVRE) : oran("Ay'a olan uzaklık", "Ay'a olan uzaklığın", n / AY);
  },
  para(n, birim) { const p = n / TURKIYE; return p >= 20 ? `Türkiye'de herkese bölünse kişi başı ${buyuk(p)} ${birim}` : ""; }
};
const SAYI = "(\\d{1,3}(?:\\.\\d{3})+|\\d+(?:,\\d+)?)\\s*(bin|milyon|milyar|trilyon)?\\s*";
const BIRIM = [
  ["kisi", "(kişi|insan|öğrenci|çalışan|işçi|yolcu|turist|ziyaretçi|seyirci|taraftar|kullanıcı|emekli|asker|göçmen|mülteci|nüfus)", 1],
  ["alan", "(kilometrekare|km²|km2)", 1], ["alan", "(hektar)", 0.01], ["alan", "(dönüm)", 0.001],
  ["yol", "(kilometre(?!kare)|km(?![²2]))(?!\\s*(?:/|hız|sür|saat))", 1],
  ["para", "(dolar|euro|avro|lira|tl|sterlin)", 1]
].map(([tur, b, k]) => [tur, new RegExp(`(?<![\\d.,])${SAYI}(?:ABD\\s+)?${b}`, "giu"), k]);
const CARP = { bin: 1e3, milyon: 1e6, milyar: 1e9, trilyon: 1e12 };
const sayiya = (s, c) => Number(s.replace(/\./g, "").replace(",", ".")) * (CARP[String(c || "").toLocaleLowerCase("tr")] || 1);
const bellek = new Map();
// Karttaki en anlamlı büyüklük ve tanıdık karşılığı: { s: "860 bin kişi", m: "yaklaşık her yedi Ankaralıdan biri kadar" } ya da null.
export function rakam(c) {
  const k = `${c.id}|${c.title}`;
  if (bellek.has(k)) return bellek.get(k);
  let son = null;
  if (!c.video && !agirMi(c)) {
    const yer = [c.title, c.summary, ...(c.highlights || [])];
    dis: for (const m of yer) for (const [tur, re, carp] of BIRIM) for (const x of String(m || "").matchAll(re)) {
      if (tur === "yol" && /araç|otomobil|yolcu|bilet/i.test(m)) continue; // kullanım mesafesi, uzaklık değil
      const n = sayiya(x[1], x[2]) * carp, para = { tl: "lira", avro: "euro" }[x[3].toLocaleLowerCase("tr")] || x[3].toLocaleLowerCase("tr"), y = OLCU[tur](n, para);
      if (y) { son = { s: x[0].replace(/\s+/g, " ").trim(), m: y }; break dis; }
    }
  }
  if (bellek.size > 600) bellek.clear();
  bellek.set(k, son);
  return son;
}

// ---- gerçek boyu: yanında insan, otobüs ya da Atakule ----
// Uçak ve hayvan ölçüleri üretici sayfaları ile Vikipedi'den; boy metre, en çok bilinen hâli.
const BILINEN = [
  [/\bKAAN\b|Milli Muharip Uçak/, "KAAN", "jet", 20.3], [/H[üu]rjet|HÜRJET/i, "Hürjet", "jet", 13.6], [/\bF-?16/, "F-16", "jet", 15.1], [/\bF-?35/, "F-35", "jet", 15.7], [/Eurofighter|\bTyphoon\b/, "Eurofighter", "jet", 16],
  [/K[ıi]z[ıi]lelma/i, "Kızılelma", "jet", 14.5], [/Ak[ıi]nc[ıi] (?:T[İi]HA|S[İi]HA|[İi]HA)|Bayraktar Ak[ıi]nc[ıi]/i, "Akıncı", "iha", 12.2], [/\bTB2\b/, "Bayraktar TB2", "iha", 6.5],
  [/TCG Anadolu/i, "TCG Anadolu", "gemi", 231], [/\bStarship\b/, "Starship", "roket", 124], [/[Mm]avi balina/, "Mavi balina", "balina", 30]
];
const GEZEGEN = [["Merkür", 4879], ["Venüs", 12104], ["Mars", 6779], ["Jüpiter", 139820], ["Satürn", 116460], ["Uranüs", 50724], ["Neptün", 49244], ["Plüton", 2377]];
const TURU = [["jet", /savaş uçağı|jet|uçak|uçağ/i], ["iha", /[iİ]HA\b|insansız hava|dron/i], ["roket", /roket|füze/i], ["gemi", /gemi|tekne|yat\b|denizaltı|feribot/i], ["balina", /balina|köpek ?balığı|yunus|balık|balığ/i], ["kule", /kule|gökdelen|minare|anıt|heykel|bina/i]];
const BOY = /(?<![\d.,])(\d{1,3}(?:,\d+)?)\s*(metre|santimetre|santim|m\b|cm\b)\s*(?:uzunluğ|uzun|boy|yüksekli|yükseğ)|(?:uzunluğu|boyu|yüksekliği)\s+(?:yaklaşık\s+|ortalama\s+)?(\d{1,3}(?:,\d+)?)\s*(metre|santimetre|santim|m\b|cm\b)/iu;
export function boyu(c) {
  if (c.video || agirMi(c)) return null;
  const b = String(c.title || "");
  const g = GEZEGEN.find(([ad]) => new RegExp(`(?<!\\p{L})${ad}(?!\\p{L})`, "u").test(b));
  if (g && ["bilim", "teknoloji", "ilginc", "tarih"].includes(c.category)) return { ad: g[0], tur: "gezegen", m: g[1] };
  const x = BILINEN.find(([re]) => re.test(b));
  if (x) return { ad: x[1], tur: x[2], m: x[3] };
  const t = TURU.find(([, re]) => re.test(b)), o = t && `${c.summary || ""} ${c.deep || ""}`.match(BOY);
  if (!o) return null;
  const m = Number((o[1] || o[3]).replace(",", ".")) * (/^(?:cm|santim)/i.test(o[2] || o[4]) ? 0.01 : 1);
  return m >= 0.1 && m <= 900 ? { ad: "", tur: t[0], m, yuksek: /yüksek/i.test(o[0]) } : null;
}

// Yan görünüş çizimleri: [genişlik, yükseklik, yol]. Yatay olanlarda genişlik, dikeylerde yükseklik gerçek boydur.
const CIZIM = {
  jet: [100, 27, "M0 17 14 13C24 10 30 7 36 6 42 5 47 7 52 9L70 10 82 0H92L88 11 99 13V18L90 20 72 21 60 24H40L46 21 20 20Z"],
  iha: [100, 30, "M0 16C2 9 12 8 22 9L62 13 86 14 92 0H98L99 18 64 20 34 23H8C3 22 0 20 0 16ZM14 23H17V30H14ZM48 21H51V30H48Z"],
  gemi: [100, 24, "M0 13H28V8H36V2H40V0H42V2H50V8H56V13H100L94 24H7Z"],
  balina: [100, 24, "M0 13C3 4 18 0 36 2 56 3 72 8 86 11L96 3C99 5 98 10 94 13 98 15 100 19 98 21L85 15C70 20 52 24 34 23L30 24 24 22C10 21 1 19 0 13Z"],
  roket: [16, 100, "M8 0C13 8 14 18 14 26V82L16 100H0L2 82V26C2 18 3 8 8 0Z"],
  kule: [24, 100, "M11 0H13L14 22H17V40H20V62H23V100H1V62H4V40H7V22H10Z"],
  insan: [34, 100, "M17 0a8 8 0 1 1 0 16 8 8 0 0 1 0-16ZM9 18H25C30 18 32 21 32 25V55H27V28H25V100H18.500V60H15.500V100H9V28H7V55H2V25C2 21 4 18 9 18Z"],
  otobus: [100, 27, "M3 0H95C98 0 100 3 100 6V22H90A6 6 0 0 1 78 22H26A6 6 0 0 1 14 22H0V4C0 2 1 0 3 0Z"],
  atakule: [22, 100, "M10 0H12V14C18 15 21 18 21 22 21 26 17 29 14 30V94H18V100H4V94H8V30C5 29 1 26 1 22 1 18 4 15 10 14Z"]
};
const cizgi = (ad, olcek, gercek) => { const [g, y, d] = CIZIM[ad], yatay = g > y, o = (gercek * olcek) / (yatay ? g : y); return { g: g * o, y: y * o, d: (x, taban, renk) => `<path fill="${renk}" transform="translate(${x.toFixed(1)} ${(taban - y * o).toFixed(1)}) scale(${o.toFixed(4)})" d="${d}"/>` }; };
const metre = (m) => (m < 1 ? `${Math.round(m * 100)} santim` : `${m.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} metre`);
export function boyHtml(c) {
  const b = boyu(c);
  if (!b) return "";
  const G = 236, Y = 58, R = "#ffdcae", I = "#fff";
  let ic = "", soz = "", y = Y;
  if (b.tur === "gezegen") {
    const D = 12742, o = Math.min(Y / Math.max(b.m, D), G / 2 / Math.max(b.m, D)), r1 = (b.m * o) / 2, r2 = (D * o) / 2, r = b.m / D;
    y = Math.max(r1, r2) * 2;
    ic = `<circle cx="${r1.toFixed(1)}" cy="${(y / 2).toFixed(1)}" r="${r1.toFixed(1)}" fill="${R}"/><circle cx="${(r1 * 2 + 16 + r2).toFixed(1)}" cy="${(y / 2).toFixed(1)}" r="${r2.toFixed(1)}" fill="#8fc4ff"/>`;
    soz = `${b.ad} ve yanında Dünya. ${r > 1 ? `Çapı Dünya'nınkinin ${r.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} katı` : `Dünya'nın çapı onun ${(1 / r).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} katı`}.`;
  } else {
    const dikey = CIZIM[b.tur][0] < CIZIM[b.tur][1], yan = dikey ? (b.m > 14 ? ["atakule", 125, "Atakule"] : ["insan", 1.75, "bir insan"]) : b.m > 45 ? ["otobus", 12, "bir otobüs"] : ["insan", 1.75, "bir insan"];
    const enOran = CIZIM[b.tur][1] / CIZIM[b.tur][0], olcek = dikey ? Y / Math.max(b.m, yan[1]) : Math.min((G - 22) / (b.m + 1), Y / Math.max(b.yuksek ? b.m : b.m * enOran, yan[0] === "insan" ? 1.75 : 3));
    const a = cizgi(b.tur, b.yuksek && !dikey ? olcek / enOran : olcek, b.m), n = cizgi(yan[0], olcek, yan[1]);
    y = Math.max(a.y, n.y);
    ic = a.d(0, y, R) + n.d(a.g + 10, y, I);
    soz = `${b.ad ? `${b.ad}, ` : ""}${metre(b.m)}. Yanında ${yan[2]}.`;
  }
  return `<div class="ai-boy"><svg viewBox="0 0 ${G} ${y.toFixed(1)}" role="img" aria-label="${e(soz)}">${ic}</svg><span>${e(soz)}</span></div>`;
}
export const rakamHtml = (c) => { const r = rakam(c); return r ? `<p class="ai-rakam"><b>${e(r.s)}</b> ${e(r.m)}</p>` : ""; };
