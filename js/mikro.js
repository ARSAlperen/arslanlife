// Vitamin ve mineral bilançosu: her öğünün içinden kabaca ne geldiğini, günlük ihtiyaca oranını ve
// takviyelerin katkısını hesaplar. Öğün adı ya da fotoğraf yeterlidir: önce yapay zekâ, o yoksa yerel tablo.
// Tüm değerler TAHMİNDİR; ekranda da böyle yazılır. Tıbbi karar için kullanılmaz.
import { state, saveLocal, todayISO, escapeHtml } from "./state.js?v=8.26.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.26.0";
import { pushPersonalToCloud, pushSharedToCloud, profilHazir } from "./firebase.js?v=8.26.0";
import { showToast } from "./ui.js?v=8.26.0";

let yenile = () => {};
export function registerMikroHook(cb) { yenile = cb; }

// Sıra, aşağıdaki besin tablosunun sütun sırasıyla aynıdır.
export const BESINLER = [
  { k: "folat", ikon: "🥬", ad: "Folat (B9)", birim: "µg", ust: 1000 },
  { k: "demir", ikon: "🥩", ad: "Demir", birim: "mg", ust: 45 },
  { k: "kalsiyum", ikon: "🥛", ad: "Kalsiyum", birim: "mg", ust: 2500 },
  { k: "iyot", ikon: "🧂", ad: "İyot", birim: "µg", ust: 1100 },
  { k: "dvit", ikon: "☀️", ad: "D vitamini", birim: "µg", ust: 100 },
  { k: "b12", ikon: "🧠", ad: "B12", birim: "µg" },
  { k: "cvit", ikon: "🍊", ad: "C vitamini", birim: "mg", ust: 2000 },
  { k: "omega", ikon: "🐟", ad: "Omega-3 (EPA+DHA)", birim: "mg" },
  { k: "magnezyum", ikon: "🌰", ad: "Magnezyum", birim: "mg" },
  { k: "kolin", ikon: "🥚", ad: "Kolin", birim: "mg" },
  { k: "cinko", ikon: "🛡️", ad: "Çinko", birim: "mg", ust: 40 },
  { k: "lif", ikon: "🌾", ad: "Lif", birim: "g" }
];
const ANAHTAR = [...BESINLER.map(b => b.k), "kafein"];
const KAFEIN_SINIR = 200;

// Günlük referanslar (19-50 yaş): ABD/Kanada DRI tabloları; EPA+DHA için EFSA (yetişkin 250 mg, gebelikte +100 mg DHA).
const GEREKEN = {
  gebe: [600, 27, 1000, 220, 15, 2.6, 85, 350, 360, 450, 11, 28],
  kadin: [400, 18, 1000, 150, 15, 2.4, 75, 250, 320, 425, 8, 25],
  erkek: [400, 8, 1000, 150, 15, 2.4, 90, 250, 420, 550, 11, 38]
};

// Kısa sürede bakılacak 6 besin; kalanı "Hepsini göster" altındadır.
const ONCELIK = {
  gebe: ["folat", "demir", "kalsiyum", "iyot", "dvit", "omega"],
  kadin: ["demir", "folat", "kalsiyum", "dvit", "magnezyum", "lif"],
  erkek: ["lif", "magnezyum", "omega", "dvit", "cinko", "cvit"]
};

export function kisiTuru(pg) {
  return pg?.pregnant ? "gebe" : (pg?.gender === "female" ? "kadin" : "erkek");
}
export function gerekenler(tur) {
  return Object.fromEntries(BESINLER.map((b, i) => [b.k, (GEREKEN[tur] || GEREKEN.erkek)[i]]));
}

// ================= YEREL BESİN TABLOSU =================
// anahtar kelimeler | porsiyon g | adet g (0: porsiyon) | 100 g için: kcal P K Y | folat demir kalsiyum iyot D B12 C omega Mg kolin çinko lif kafein
// Kelimeler aksansız ve küçük harf yazılır (katla). Uzun kelime önce eşleşir: "mercimek corba", "mercimek"ten önce gelir.
const TABLO = [
  "ispanak|150|0|45 3 4 2|120 2.7 110 2 0 0 12 0 75 19 .6 2.4",
  "brokoli|150|0|35 2.4 7 .4|108 .7 40 1 0 0 65 0 21 40 .45 3.3",
  "mercimek corba,ezogelin|250|0|56 3 8 1.3|40 1 12 2 0 0 1.5 0 12 10 .4 2.2",
  "mercimek kofte|150|35|150 5.5 25 3|70 1.8 22 1 0 0 8 0 28 16 .8 4.5",
  "mercimek|200|0|105 6.5 15 2.5|130 2.4 20 1 0 0 2 0 28 24 1 6",
  "nohut,falafel|200|0|140 7 21 3.5|120 2.3 45 1 0 0 3 0 40 35 1.2 6",
  "kuru fasulye,fasulye|200|0|125 7 18 3|90 2.2 55 1 0 0 2 0 42 30 .9 6",
  "barbunya,borulce,bakla|200|0|120 6 17 3.5|100 1.8 45 1 0 0 3 0 38 28 .8 6",
  "taze fasulye|200|0|60 1.8 7 3|30 .8 38 1 0 0 9 0 24 15 .25 3",
  "bezelye|200|0|85 4 12 2.5|50 1.3 25 1 0 0 12 0 30 25 .9 4.5",
  "humus|60|0|230 7.5 17 15|70 2.2 45 1 0 0 1 0 65 30 1.6 5.5",
  "avokado|70|140|160 2 9 15|81 .55 12 0 0 0 10 0 29 14 .64 6.7",
  "salata,marul,roka,yesillik|150|0|45 1.3 4.5 2.6|60 .9 50 1 0 0 18 0 16 10 .25 1.8",
  "semizotu|150|0|55 3 5 2.5|30 1.5 100 12 0 .2 12 0 50 12 .4 1",
  "kirmizi et,kusbasi,biftek,bonfile,antrikot,dana,kuzu,rosto,kavurma,pirzola,et sote,et|120|0|230 27 0 13|8 2.6 12 5 .1 2.2 0 15 23 95 5.5 0",
  "cig kofte|120|25|180 5 32 3.5|30 1.8 25 1 0 0 12 0 45 14 .9 5.5",
  "kofte,kiyma|140|35|235 20 6 15|12 2.3 25 6 .1 1.9 1 10 22 70 4.3 .5",
  "tavuk,pilic|150|0|165 30 0 4.5|5 1 14 6 .1 .3 0 15 27 85 1 0",
  "hindi|120|0|160 29 0 4|8 1.1 14 6 .2 1.1 0 10 28 84 2 0",
  "ciger|100|0|180 26 5 6|250 6.5 7 8 1.2 70 2 10 21 420 5 0",
  "somon|150|0|205 22 0 13|30 .4 12 12 11 3 3 2100 29 90 .45 0",
  "hamsi|150|0|190 22 3 10|10 2.5 130 30 1.5 2 0 1500 40 70 1.8 0",
  "sardalya,uskumru|100|0|210 24 0 12|12 2.4 250 30 6 9 0 1400 38 75 1.3 0",
  "ton balig,ton balik|80|0|130 25 0 3|4 1.3 12 12 2 2.5 0 250 27 60 .7 0",
  "balik,balig,levrek,cupra,palamut,istavrit,alabalik,mezgit|150|0|140 23 0 5|8 .5 25 25 5 2 0 600 30 75 .6 0",
  "karides,midye,kalamar|100|0|100 22 1 1|15 .8 70 30 .1 1.3 0 300 37 110 1.6 0",
  "yumurta|50|50|155 13 1.1 11|45 1.7 50 50 2 1 0 40 11 280 1.2 0",
  "omlet|140|140|165 11 1.5 13|38 1.4 75 42 1.7 .9 0 35 11 215 1.1 0",
  "menemen|220|0|110 6 5 7.5|35 1.2 40 25 1 .5 22 20 14 130 .7 1.2",
  "kasar|30|25|370 25 2 29|15 .5 720 30 .5 1.3 0 0 26 15 3.5 0",
  "lor|60|0|100 13 3 4|12 .1 90 20 .1 .5 0 0 9 18 .5 0",
  "peynir|40|30|265 16 3 21|20 .4 480 25 .4 1.5 0 0 20 15 2.7 0",
  "yogurt|150|0|65 4.5 5.5 3.2|9 .05 145 25 .1 .5 .5 0 13 15 .6 0",
  "kefir|200|0|55 3.3 4.5 2.8|9 0 120 20 .1 .4 0 0 12 14 .4 0",
  "ayran|200|0|36 1.8 2.8 1.9|5 0 75 12 0 .25 0 0 7 8 .3 0",
  "cacik|200|0|45 2.5 4 2|9 .1 85 14 0 .3 3 0 11 9 .35 .4",
  "sut|200|0|61 3.2 4.8 3.3|5 0 118 18 .1 .45 0 0 11 14 .4 0",
  "ceviz|25|5|654 15 14 65|98 2.9 98 2 0 0 1 0 158 39 3.1 6.7",
  "badem|25|1.2|579 21 22 50|44 3.7 269 2 0 0 0 0 270 52 3.1 12.5",
  "findik|25|1.2|628 15 17 61|113 4.7 114 1 0 0 6 0 163 46 2.5 9.7",
  "fistik|25|0|590 24 20 50|140 1.8 60 1 0 0 0 0 165 55 3 8",
  "kabak cekirdeg|25|0|560 30 11 49|58 8.8 46 2 0 0 2 0 550 63 7.8 6",
  "chia,keten tohum|12|0|510 17 38 33|65 6.5 450 1 0 0 1 0 350 60 4.4 30",
  "tahin|20|0|600 18 21 53|98 6 350 1 0 0 0 0 95 26 4.6 9",
  "pekmez|20|0|290 1 70 0|5 3 100 1 0 0 0 0 50 10 .2 0",
  "yulaf|50|0|380 13 66 7|40 4.3 52 1 0 0 0 0 140 40 3.6 10",
  "granola,musli|50|0|450 10 62 17|40 3.5 60 1 0 0 0 0 110 35 2.5 8",
  "bulgur|180|0|115 3.5 22 1.8|18 1 12 1 0 0 0 0 32 7 .6 4.5",
  "kinoa,karabugday|180|0|120 4.4 21 1.9|42 1.5 17 1 0 0 0 0 64 23 1.1 2.8",
  "pilav,pirinc|180|0|150 2.7 28 3|3 .3 10 1 0 0 0 0 8 3 .5 .4",
  "makarna,eriste,noodle|200|0|160 5.5 29 2.5|8 .6 10 1 0 0 0 0 18 6 .5 1.8",
  "tam bugday ekme,cavdar ekme,eksi maya|30|30|250 11 43 3.5|45 2.6 90 3 0 0 0 0 75 26 1.8 7",
  "ekmek,ekmeg|30|30|265 9 50 3|45 1.5 50 3 0 0 0 0 25 14 .8 3",
  "simit|100|100|290 9 53 5|35 2.2 90 3 0 0 0 0 45 18 1.2 3.5",
  "pogaca,acma|75|75|350 8 41 17|25 1.3 60 6 .2 .2 0 0 18 25 .7 1.8",
  "sigara bore|90|30|310 11 29 17|22 1.4 170 10 .2 .3 1 0 18 25 1.1 1.5",
  "pacanga bore,pacanga|90|90|270 10 24 15|20 1.4 160 10 .2 .5 1 0 18 25 1.4 1.3",
  "borek,boreg|130|130|270 9 28 14|22 1.3 140 10 .2 .3 1 0 18 25 1 1.5",
  "gozleme|200|200|190 7.5 25 7|30 1.4 130 8 .1 .3 3 0 20 18 .9 1.8",
  "lahmacun|130|130|200 9.5 26 6|25 1.8 25 3 0 .6 5 0 20 20 1.4 1.8",
  "pide|270|270|210 9.5 25 8|22 1.6 110 8 .1 .6 2 0 20 22 1.4 1.5",
  "pizza|220|110|265 11 32 10|35 1.6 170 15 0 .4 2 0 22 18 1.3 2.2",
  "hamburger,burger|200|200|255 13 22 13|25 2.2 85 8 .1 1.1 2 5 20 40 2.3 1.3",
  "iskender|380|0|205 11 14 11|15 1.6 60 9 .1 1 4 5 19 38 2.3 1.2",
  "doner,durum|240|240|200 12 19 8|18 1.7 45 6 .1 1 4 5 20 40 2.4 1.3",
  "kebap,kebab,adana,urfa|230|0|230 15 12 14|18 2 30 6 .1 1.6 6 5 22 60 3.6 1.2",
  "manti|250|0|170 7 22 6|12 1 60 10 0 .5 1 0 15 18 1.1 1.2",
  "tost|120|120|260 12 28 11|35 1.5 260 12 .2 .5 1 0 22 20 1.4 1.7",
  "patates kizart,cips|140|0|300 3.5 37 15|25 .8 18 1 0 0 10 0 30 12 .4 3.5",
  "patates|180|170|87 2 20 .2|10 .6 10 1 0 0 13 0 22 14 .3 2",
  "karniyarik,musakka,guvec,turlu,imambayildi|250|0|115 5 7 8|22 1 22 2 0 .5 8 3 20 22 1.2 2.4",
  "dolma,sarma|200|25|150 3.5 19 6.5|25 1.1 35 2 0 .2 6 0 20 15 .8 2.2",
  "sebze,kabak,patlican,karnabahar,pirasa,enginar,bamya,lahana|200|0|65 1.6 7 3.5|35 .7 35 1 0 0 12 0 20 14 .3 3",
  "mantar|100|0|45 3 4 2.5|20 .5 5 1 .2 0 2 0 10 20 .6 1.2",
  "domates|120|120|18 .9 3.9 .2|15 .3 10 0 0 0 14 0 11 7 .2 1.2",
  "salatalik|120|120|15 .7 3.6 .1|7 .3 16 0 0 0 3 0 13 6 .2 .5",
  "biber|80|80|26 1 6 .3|46 .4 7 0 0 0 128 0 12 6 .3 2.1",
  "havuc|70|70|41 .9 9.6 .2|19 .3 33 0 0 0 6 0 12 9 .2 2.8",
  "portakal suyu,meyve suyu|200|0|45 .7 10.4 .2|30 .2 11 0 0 0 50 0 11 6 0 .2",
  "portakal,greyfurt|150|150|47 .9 12 .1|30 .1 40 0 0 0 53 0 10 8 .1 2.4",
  "mandalina|80|80|53 .8 13 .3|16 .2 37 0 0 0 27 0 12 10 .1 1.8",
  "kivi|75|75|61 1.1 15 .5|25 .3 34 0 0 0 93 0 17 8 .1 3",
  "cilek|150|15|32 .7 7.7 .3|24 .4 16 0 0 0 59 0 13 6 .1 2",
  "muz|118|118|89 1.1 23 .3|20 .3 5 0 0 0 9 0 27 10 .15 2.6",
  "elma,armut|180|180|54 .3 14 .2|5 .1 7 0 0 0 5 0 6 4 .05 2.7",
  "meyve,uzum,karpuz,kavun,seftali,kayisi,kiraz,erik,nar tane|150|0|50 .7 12 .2|12 .25 14 0 0 0 20 0 11 6 .1 1.6",
  "hurma|30|10|280 2 75 .3|17 1 45 0 0 0 0 0 48 8 .3 7.5",
  "kuru kayisi,kuru incir,kuru uzum|30|8|250 3 62 .5|9 2.5 90 0 0 0 1 0 45 12 .4 8",
  "zeytinyagi|10|0|884 0 0 100|0 0 0 0 0 0 0 0 0 0 0 0",
  "zeytin|25|4|160 1 5 15|3 1.5 70 1 0 0 0 0 8 8 .1 3",
  "bal,recel,nutella|20|0|320 1 74 2|2 .4 12 0 0 0 1 0 5 2 .1 .3",
  "tereyag|10|0|717 .9 .1 81|3 0 24 5 .2 .2 0 0 2 19 .1 0",
  "sucuk,salam,pastirma,sosis,jambon|40|15|330 18 2 28|5 1.6 15 6 .6 1.6 1 10 15 50 2.8 0",
  "protein toz,whey,protein shake,proteinli shake|30|30|395 79 9 5|10 1 450 40 0 2 0 0 90 50 4 1",
  "turk kahve|65|65|5 .2 1 0|0 0 3 0 0 0 0 0 5 2 0 0 90",
  "espresso|30|30|9 .1 1.7 .2|1 .1 2 0 0 0 0 0 80 3 0 0 212",
  "latte,cappuccino,flat white,cortado,sutlu kahve|240|240|50 2.9 4 2.5|5 0 105 15 0 .4 0 0 12 12 .35 0 28",
  "mocha,frappe,frappuccino,karamel macchiato|350|350|90 2.7 13 3|4 .1 85 12 0 .3 0 0 14 10 .35 .2 25",
  "kafeinsiz|240|240|2 .1 .3 0|0 0 2 0 0 0 0 0 5 2 0 0 2",
  "kahve,americano|220|220|2 .2 .3 0|2 0 2 0 0 0 0 0 4 3 0 0 40",
  "bitki cay,ihlamur,papatya cay,kusburnu,rezene cay|200|200|1 0 .2 0|0 0 2 0 0 0 1 0 1 0 0 0 0",
  "yesil cay|200|200|1 .1 .2 0|1 0 1 0 0 0 0 0 1 1 0 0 14",
  "cay|100|100|1 0 .2 0|3 0 0 0 0 0 0 0 2 .4 0 0 20",
  "kola|330|330|42 0 10.6 0|0 0 1 0 0 0 0 0 0 0 0 0 10",
  "enerji icecek,enerji iceceg|250|250|45 0 11 0|0 0 5 0 0 1 0 0 4 0 0 0 32",
  "cikolata,cikolatali gofret|30|0|540 7 55 32|12 4 120 3 0 .3 0 0 110 30 1.8 5 25",
  "baklava|90|45|420 6 48 23|15 1.2 30 2 0 0 0 0 35 12 .7 2",
  "sutlac,kazandibi,muhallebi,puding,gullac,profiterol,trilece|200|0|140 3.5 23 3.8|5 .1 105 16 .1 .35 0 0 11 12 .4 .2",
  "kek,pasta,kurabiye,biskuvi,cheesecake,kruvasan|80|0|390 5.5 52 18|15 1.3 50 8 .3 .2 0 0 15 35 .5 1.3",
  "dondurma|100|60|205 3.5 24 11|5 .1 125 20 .2 .4 1 0 14 25 .7 .7",
  "tarhana|250|0|55 2.2 9 1.2|10 .7 35 4 0 .1 2 0 12 8 .3 1",
  "corba|250|0|50 2.2 6 1.8|8 .4 15 3 0 .1 2 0 8 8 .25 .7",
  "kahvalti|350|0|200 9 12 13|25 1.3 180 25 .8 .7 12 10 20 110 1.3 1.8"
].map(s => {
  const [kel, por, adet, makro, mik] = s.split("|");
  const m = makro.split(" ").map(Number), v = mik.split(" ").map(Number);
  return {
    kel: kel.split(","), por: Number(por), adet: Number(adet) || 0,
    kcal: m[0], protein: m[1], carbs: m[2], fat: m[3],
    mikro: Object.fromEntries(ANAHTAR.map((k, i) => [k, v[i] || 0]))
  };
});
const KELIMELER = TABLO.flatMap(b => b.kel.map(k => ({ k, b }))).sort((a, b) => b.k.length - a.k.length);

const SAYILAR = { yarim: ".5", bucuk: ".5", ceyrek: ".25", bir: "1", iki: "2", uc: "3", dort: "4", bes: "5", alti: "6", yedi: "7", sekiz: "8", dokuz: "9", on: "10" };

export function katla(t) {
  return String(t || "").replace(/I/g, "ı").replace(/İ/g, "i").toLowerCase()
    .replace(/[ıi̇]/g, "i").replace(/\u0307/g, "").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c").replace(/â/g, "a");
}

// Kelime yalnız sözcük başında aranır. Kısa kelimelerde ("et", "bal", "lor") yalnız ek alabilir:
// "et" omlet'in, "bal" balık'ın içinde sayılmaz. "-sız/-siz" biçimi ("şekersiz", "etsiz") besini saymaz.
function kelimeDeseni(k) {
  const kisa = k.length <= 4;
  const ek = kisa ? "(?:[iu]|s[iu]|l[iu]|y[iu]|[iu]?n[iu]n|lar[a-z]*|ler[a-z]*|[iu]m|t[ae]n?|d[ae]n?)?" : "(?!s[iu]z)[a-z]*";
  return new RegExp(`(^|[^a-z])(${k}${ek})(?![a-z])`);
}
KELIMELER.forEach(x => { x.re = kelimeDeseni(x.k); });

const MIKTAR = /(\d+(?:\.\d+)?|\.\d+)\s*(kg|gram|gr|g|ml|cl|litre|lt|l)?(?![a-z])\s*(yemek kasig\w*|tatli kasig\w*|cay kasig\w*|su bardag\w*|cay bardag\w*|bardak|bardag\w*|fincan|kupa|kasik|avuc|dilim|porsiyon|kase|tabak|adet|tane|olcek|top|parca|paket|kutu)?/g;

function miktarGram(onEk, b) {
  const hepsi = [...onEk.matchAll(MIKTAR)];
  const m = hepsi[hepsi.length - 1];
  const varsayilan = b.por;
  if (!m) return varsayilan;
  let n = parseFloat(m[1]);
  // "1 buçuk porsiyon" → 1 + 0,5
  if (hepsi.length > 1 && m[1] === ".5" && /^\s*$/.test(onEk.slice(hepsi[hepsi.length - 2].index + hepsi[hepsi.length - 2][0].length, m.index))) n += parseFloat(hepsi[hepsi.length - 2][1]);
  if (!(n > 0)) return varsayilan;
  const br = m[2], olcu = m[3] || "";
  if (br) return Math.min(2000, n * (br === "kg" || br === "l" || br === "lt" || br === "litre" ? 1000 : (br === "cl" ? 10 : 1)));
  if (!olcu && n > 30) return Math.min(2000, n);
  const adet = b.adet || b.por;
  let bir = adet;
  if (/^yemek/.test(olcu) || olcu === "kasik") bir = 15;
  else if (/^tatli/.test(olcu)) bir = 8;
  else if (/^cay kasig/.test(olcu)) bir = 4;
  else if (/^cay bardag/.test(olcu)) bir = 100;
  else if (/bardak|bardag/.test(olcu)) bir = b.adet && b.adet >= 60 ? b.adet : 200;
  else if (olcu === "avuc") bir = 25;
  else if (/porsiyon|kase|tabak/.test(olcu)) bir = b.por;
  return Math.min(2000, n * bir);
}

// Metindeki bütün besinleri miktarıyla bulur. "2 yumurta, 1 kase mercimek çorbası" → iki kayıt.
export function besinBul(metin) {
  const t = katla(metin).replace(/(\d),(\d)/g, "$1.$2").replace(/[a-z]+/g, w => SAYILAR[w] || w);
  const bulunan = [];
  t.split(/[,;+\n()/•×]|\sve\s|\sile\s/).forEach(parca => {
    let kalan = parca;
    const yer = [];
    for (const { re, b } of KELIMELER) {
      const m = kalan.match(re);
      if (!m) continue;
      const bas = m.index + m[1].length;
      yer.push({ bas, son: bas + m[2].length, b });
      kalan = kalan.slice(0, bas) + "#".repeat(m[2].length) + kalan.slice(bas + m[2].length);
    }
    yer.sort((a, b) => a.bas - b.bas);
    yer.forEach((y, i) => {
      const once = parca.slice(i ? yer[i - 1].son : 0, y.bas), sonra = parca.slice(y.son, yer[i + 1]?.bas);
      // Miktar genelde önce yazılır; "ızgara köfte 200 gr" gibi sonda yazılan gram da okunur.
      const gram = /\d/.test(once) ? miktarGram(once, y.b) : (/^\s*\d+(\.\d+)?\s*(kg|gram|gr|g|ml)(?![a-z])/.test(sonra) ? miktarGram(sonra, y.b) : 0);
      // "etli kuru fasulye", "ıspanaklı börek": ilk besin yalnız katkıdır, tam porsiyon sayılmaz.
      const katki = !gram && i < yer.length - 1 && /l[iu]$/.test(parca.slice(y.bas, y.son));
      bulunan.push({ b: y.b, gram: gram || miktarGram("", y.b) * (katki ? 0.4 : 1) });
    });
  });
  return bulunan;
}

export function yerelTahmin(metin) {
  const liste = besinBul(metin);
  if (!liste.length) return null;
  const top = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const mikro = Object.fromEntries(ANAHTAR.map(k => [k, 0]));
  liste.forEach(({ b, gram }) => {
    const o = gram / 100;
    Object.keys(top).forEach(k => { top[k] += b[k] * o; });
    ANAHTAR.forEach(k => { mikro[k] += b.mikro[k] * o; });
  });
  Object.keys(top).forEach(k => { top[k] = Math.round(top[k]); });
  return { ...top, mikro: yuvarla(mikro) };
}

function yuvarla(m) {
  return Object.fromEntries(ANAHTAR.map(k => { const v = Number(m[k]) || 0; return [k, v >= 20 ? Math.round(v) : Math.round(v * 10) / 10]; }));
}
export function mikroCarp(m, oran) {
  return m ? yuvarla(Object.fromEntries(ANAHTAR.map(k => [k, (Number(m[k]) || 0) * oran]))) : m;
}

// ================= YAPAY ZEKÂ =================
export const MIKRO_ISTEK = `"mikro" alanına öğünün TAMAMI için kabaca vitamin/mineral miktarını yaz (yemeğin içindeki bütün malzemeleri düşün, her besini ayrı istemene gerek yok): folat µg, demir mg, kalsiyum mg, iyot µg, dvit µg, b12 µg, cvit mg, omega (yalnız EPA+DHA) mg, magnezyum mg, kolin mg, cinko mg, lif g, kafein mg.
"icerik" alanına en fazla 8 ana malzemeyi yaz (çiğ, az pişmiş, pastörize olmayan ya da küflü ise belirt).`;
export const MIKRO_ORNEK = `"mikro":{"folat":120,"demir":4.2,"kalsiyum":180,"iyot":25,"dvit":0.5,"b12":1.1,"cvit":14,"omega":0,"magnezyum":70,"kolin":60,"cinko":3,"lif":8,"kafein":0},"icerik":["kırmızı mercimek","soğan","tereyağı"]`;

// Tek öğünde mümkün olmayan değerleri keser (AI bazen birimi karıştırır).
const TAVAN = { folat: 1500, demir: 40, kalsiyum: 2500, iyot: 800, dvit: 60, b12: 120, cvit: 800, omega: 6000, magnezyum: 900, kolin: 1200, cinko: 40, lif: 60, kafein: 600 };
export function mikroOku(ham) {
  if (!ham || typeof ham !== "object") return null;
  const m = {};
  let dolu = 0;
  ANAHTAR.forEach(k => {
    const v = Number(String(ham[k] ?? "").replace(",", "."));
    if (Number.isFinite(v) && v >= 0) dolu++;
    m[k] = Number.isFinite(v) && v > 0 ? Math.min(TAVAN[k], v) : 0;
  });
  return dolu >= 6 ? yuvarla(m) : null;
}
export function icerikOku(ham) {
  return Array.isArray(ham) ? ham.map(x => String(x || "").trim().slice(0, 40)).filter(Boolean).slice(0, 8) : [];
}

const yerelBellek = new Map();
export function ogunMikro(m) {
  if (m?.mikro) return { mikro: m.mikro, kaynak: m.mikroK || "ai" };
  const imza = `${m?.name}|${m?.note || ""}|${m?.kcal}`;
  if (!yerelBellek.has(imza)) {
    const t = yerelTahmin(m?.name || "");
    let mikro = t?.mikro || null;
    // Öğünün kalorisi biliniyorsa porsiyonu ona göre ölçekle.
    if (t && t.kcal > 40 && Number(m.kcal) > 40) mikro = mikroCarp(mikro, Math.max(0.4, Math.min(2.5, m.kcal / t.kcal)));
    if (yerelBellek.size > 400) yerelBellek.clear();
    yerelBellek.set(imza, mikro);
  }
  const mikro = yerelBellek.get(imza);
  return mikro ? { mikro, kaynak: "yerel" } : { mikro: null, kaynak: "yok" };
}

// Vitamin bilgisi olmayan öğünleri (elle, barkod, favori, JARVIS, eski kayıtlar) arka planda tek istekle tamamlar.
let tamamlaniyor = false;
let bekleUntil = 0;
const denenen = new Set();
export function mikroTamamla() {
  if (tamamlaniyor || !profilHazir() || Date.now() < bekleUntil || !state.config?.geminiKey || navigator.onLine === false) return;
  const gunler = state.spor?.nutrition?.days || {};
  const liste = [];
  for (let i = 0; i < 8 && liste.length < 10; i++) {
    const iso = gunOnce(i);
    (gunler[iso]?.meals || []).forEach(m => {
      if (!m.mikro && !denenen.has(m.id) && liste.length < 10 && !(Number(m.kcal) < 5)) liste.push({ iso, id: m.id, ad: m.name, not: m.source === "ai" ? "" : (m.note || ""), kcal: m.kcal });
    });
  }
  if (!liste.length) return;
  tamamlaniyor = true;
  liste.forEach(x => denenen.add(x.id));
  const profil = state.config.profile;
  (async () => {
    try {
      const ham = await callGemini([{ text: `Aşağıdaki öğünlerin her biri için Türkiye porsiyonlarına göre tahmin yap. Verilen kaloriye göre porsiyonu ayarla.
${MIKRO_ISTEK}
Öğünler:
${liste.map((x, i) => `${i + 1}) ${x.ad}${x.not ? ` (${x.not})` : ""}, ${x.kcal} kcal`).join("\n")}
SADECE şu JSON biçiminde dön, her öğün için sıra numarasıyla bir kayıt:
{"1":{${MIKRO_ORNEK}}}` }], true, { preferLite: true, maxOutputTokens: 220 * liste.length + 200 });
      const j = extractJsonObject(ham) || {};
      if (state.config.profile !== profil) return;
      let n = 0;
      liste.forEach((x, i) => {
        // Bu sırada buluttan yeni veri gelmiş olabilir: öğün yeniden aranır.
        const m = (state.spor?.nutrition?.days?.[x.iso]?.meals || []).find(o => o.id === x.id);
        const mikro = mikroOku(j[String(i + 1)]?.mikro);
        if (!m || m.mikro || !mikro || m.name !== x.ad || m.kcal !== x.kcal) return;
        m.mikro = mikro;
        m.mikroK = "ai";
        const ic = icerikOku(j[String(i + 1)]?.icerik);
        if (ic.length && !m.icerik) m.icerik = ic;
        n++;
      });
      if (n) { saveLocal(); pushPersonalToCloud(); }
    } catch (e) {
      bekleUntil = Date.now() + 5 * 60000;
      liste.forEach(x => denenen.delete(x.id));
      console.warn("Vitamin tamamlama:", e?.message || e);
    } finally {
      tamamlaniyor = false;
      yenile();
    }
  })();
}

// ================= GÜN VE HAFTA TOPLAMI =================
function gunOnce(i) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - i);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Takviyeler ortak gebelik kaydındadır; içeriği (icerik) etiketten bir kez girilir. Girilmeyen takviye toplamaya katılmaz.
function takviyeler(iso, tur) {
  if (tur !== "gebe") return { alinan: [], bilinmeyen: [], hepsi: [] };
  const p = state.shared?.pregnancy || {};
  const hepsi = Array.isArray(p.supplements) ? p.supplements : [];
  const alinan = hepsi.filter(s => (p.suppLogs?.[iso] || []).includes(s.id));
  return { hepsi, alinan, bilinmeyen: alinan.filter(s => !s.icerik) };
}
// Etiketteki folik asit, besindeki folattan daha iyi emilir: 1 µg folik asit = 1,7 µg folat eşdeğeri.
const takviyeMiktar = (s, k) => (Number(s.icerik?.[k]) || 0) * (k === "folat" ? 1.7 : 1);

export function gunMikro(iso, tur, gunler = state.spor?.nutrition?.days) {
  const meals = gunler?.[iso]?.meals || [];
  const besin = Object.fromEntries(ANAHTAR.map(k => [k, 0]));
  const kaynak = Object.fromEntries(ANAHTAR.map(k => [k, []]));
  let bilinmeyen = 0, yerel = 0;
  meals.forEach(m => {
    const { mikro, kaynak: kay } = ogunMikro(m);
    if (!mikro) { if (Number(m.kcal) >= 20) bilinmeyen++; return; }
    if (kay === "yerel") yerel++;
    ANAHTAR.forEach(k => {
      const v = Number(mikro[k]) || 0;
      besin[k] += v;
      if (v > 0) kaynak[k].push({ ad: m.name, v });
    });
  });
  const tk = takviyeler(iso, tur);
  const takviye = Object.fromEntries(ANAHTAR.map(k => [k, tk.alinan.reduce((s, x) => s + takviyeMiktar(x, k), 0)]));
  return { ogun: meals.length, kcal: meals.reduce((s, m) => s + (Number(m.kcal) || 0), 0), besin, takviye, kaynak, bilinmeyen, yerel, tk };
}

export function haftaMikro(tur, kayitlar) {
  const gunler = [];
  for (let i = 1; i <= 7; i++) {
    const g = gunMikro(gunOnce(i), tur, kayitlar);
    if (g.kcal >= 800) gunler.push(g);
  }
  if (!gunler.length) return null;
  const ort = (alan) => Object.fromEntries(ANAHTAR.map(k => [k, gunler.reduce((s, g) => s + g[alan][k], 0) / gunler.length]));
  return { gun: gunler.length, besin: ort("besin"), takviye: ort("takviye") };
}

// Haftalık ortalamada gerekenin altında kalan öncelikli besinler, en eksikten başlayarak.
export function mikroEksikleri(hafta, tur) {
  const ih = gerekenler(tur), oran = (k) => (hafta.besin[k] + hafta.takviye[k]) / ih[k];
  return BESINLER.filter(b => ONCELIK[tur].includes(b.k) && oran(b.k) < 0.75).sort((a, b) => oran(a.k) - oran(b.k)).map(b => b.ad);
}

// Koç ve Dyt. Mia için: neyin ne kadar eksik olduğu, tek satırda.
export function mikroOzet(iso, tur) {
  const g = gunMikro(iso, tur), ih = gerekenler(tur);
  const satir = BESINLER.map(b => {
    const v = g.besin[b.k] + g.takviye[b.k];
    return { b, v, oran: v / ih[b.k] };
  });
  return {
    metin: satir.map(s => `${s.b.ad} ${fmt(s.v)}/${fmt(ih[s.b.k])} ${s.b.birim}`).join(", "),
    eksik: satir.filter(s => ONCELIK[tur].includes(s.b.k) && s.oran < 0.6).sort((a, b) => a.oran - b.oran).map(s => s.b.ad),
    kafein: Math.round(g.besin.kafein)
  };
}

const fmt = (v) => (v >= 20 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString("tr-TR");

// ================= GEBELİKTE GIDA GÜVENLİĞİ =================
const RISK = [
  [/sushi|sashimi|nigiri|ceviche|cig (balik|somon|ton)|tartar|carpaccio/, "çiğ balık veya et içeriyor olabilir"],
  [/(az|orta) pis|medium rare|cig (et|kiyma|sut|yumurta)/, "çiğ ya da az pişmiş olabilir; tam pişmiş olanı seç"],
  [/cig kofte/, "etliyse uygun değil; etsiz olanı da taze ve güvendiğin yerden seç"],
  [/(^|[^a-z])ciger|pate(?![a-z])/, "ciğerde çok yüksek A vitamini var, gebelikte önerilmez"],
  [/kilic balig|kopek balig|kopekbalig/, "cıvası yüksek balık, gebelikte önerilmez"],
  [/ton balig/, "ton balığını haftada en çok 4 küçük kutuyla sınırla (cıva)"],
  [/rokfor|roquefort|gorgonzola|camembert|(^|[^a-z])brie|kuflu peynir|pastorize olmayan|cig sut/, "küflü ya da pastörize olmayan süt ürünü riskli; iyice pişmişse sorun olmaz"],
  [/salam|pastirma|jambon|prosciutto|fume (somon|et)|somon fume/, "soğuk yenen şarküteri ve füme ürün riskli; iyice pişmiş olsun"],
  [/(^|[^a-z])(bira(?![a-z])|sarap|raki(?![a-z])|votka|viski|kokteyl|sampanya)/, "alkol içeriyor olabilir"],
  [/midye|istiridye/, "kabuklu deniz ürünü yalnız iyi pişmişse uygun"]
];
export function gidaUyari(m) {
  const t = katla(`${m?.name || ""} ${(m?.icerik || []).join(" ")}`);
  if (/alkolsuz/.test(t) && /bira|kokteyl|sarap/.test(t)) return "";
  const r = RISK.find(([re]) => re.test(t));
  return r ? r[1] : "";
}

// ================= EKRAN =================
let gorunum = "gun";       // "gun" | "hafta"
let hepsi = false;
let secili = "";
let takviyeForm = "";      // düzenlenen takviyenin id'si
let etiketBusy = false;

export function setMikroGorunum(v) { gorunum = v === "hafta" ? "hafta" : "gun"; yenile(); }
export function toggleMikroHepsi() { hepsi = !hepsi; yenile(); }
export function secMikro(k) { secili = secili === k ? "" : k; yenile(); }
export function toggleTakviyeForm(id) { takviyeForm = takviyeForm === id ? "" : String(id || ""); yenile(); }

export function mikroTakviyeAl(id) {
  const p = state.shared?.pregnancy;
  if (!p) return;
  if (!p.suppLogs || typeof p.suppLogs !== "object") p.suppLogs = {};
  const iso = todayISO();
  const l = Array.isArray(p.suppLogs[iso]) ? p.suppLogs[iso] : [];
  p.suppLogs[iso] = l.includes(id) ? l.filter(x => x !== id) : [...l, id];
  p.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  yenile();
}

export function takviyeKaydet(id) {
  const s = (state.shared?.pregnancy?.supplements || []).find(x => String(x.id) === String(id));
  if (!s) return;
  const ic = {};
  BESINLER.forEach(b => {
    const v = parseFloat(String(document.getElementById(`tk-${b.k}`)?.value || "").replace(",", "."));
    if (v > 0) ic[b.k] = v;
  });
  if (Object.keys(ic).length) s.icerik = ic; else delete s.icerik;
  state.shared.pregnancy.updatedAt = Date.now();
  takviyeForm = "";
  saveLocal();
  pushSharedToCloud();
  showToast(Object.keys(ic).length ? `💊 ${s.name}: içerik kaydedildi, artık toplama eklenecek.` : `${s.name}: içerik silindi.`, { type: "success" });
  yenile();
}

export function takviyeEtiketOku(e) {
  const file = e?.target?.files?.[0];
  if (!file) return;
  if (!state.config?.geminiKey) { showToast("Etiket okumak için Ayarlar'dan Gemini anahtarı ekle.", { type: "error" }); return; }
  const acikForm = takviyeForm;
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onerror = () => { URL.revokeObjectURL(url); showToast("Fotoğraf açılamadı.", { type: "error" }); };
  img.onload = async () => {
    const o = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * o);
    c.height = Math.round(img.height * o);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    etiketBusy = true;
    yenile();
    let ic = null;
    try {
      const ham = await callGemini([{ text: `Bu bir gıda takviyesi etiketidir. GÜNLÜK kullanım dozundaki (etikette yazan günlük adet) miktarları oku. Etikette olmayan besini 0 yaz, tahmin etme. D vitamini IU ise 40'a bölüp µg yaz. Omega için EPA ve DHA toplamını yaz.
SADECE şu JSON'u dön: {"folat":400,"demir":28,"kalsiyum":0,"iyot":150,"dvit":10,"b12":2.6,"cvit":85,"omega":200,"magnezyum":0,"kolin":0,"cinko":11,"lif":0}
Birimler: folat (folik asit) µg, demir mg, kalsiyum mg, iyot µg, dvit µg, b12 µg, cvit mg, omega mg, magnezyum mg, kolin mg, cinko mg, lif g.` },
        { inlineData: { mimeType: "image/jpeg", data: c.toDataURL("image/jpeg", 0.85).split(",")[1] } }], true, { maxOutputTokens: 300 });
      ic = extractJsonObject(ham);
    } catch (err) {
      showToast("Etiket okunamadı: " + (err?.message || "hata"), { type: "error" });
    }
    etiketBusy = false;
    yenile();
    if (!ic || takviyeForm !== acikForm) return;
    BESINLER.forEach(b => { const el = document.getElementById(`tk-${b.k}`); if (el) el.value = Number(ic[b.k]) > 0 ? Number(ic[b.k]) : ""; });
    showToast("Etiket okundu. Değerleri kutudaki etiketle karşılaştırıp Kaydet'e bas.", { type: "success", duration: 4500 });
  };
  img.src = url;
}

// Eksik kapatma önerisi: miktarlar aynı tablodan hesaplanır, elle yazılmaz.
const ONERI = {
  folat: [["ispanak", 150, "1 porsiyon ıspanak"], ["mercimek", 200, "1 tabak mercimek yemeği"], ["avokado", 70, "yarım avokado"]],
  demir: [["et", 120, "120 g kırmızı et"], ["mercimek", 200, "1 tabak mercimek yemeği"], ["kabak cekirdeg", 25, "1 avuç kabak çekirdeği"]],
  kalsiyum: [["yogurt", 200, "1 kase yoğurt"], ["peynir", 60, "2 dilim beyaz peynir"], ["sut", 200, "1 bardak süt"]],
  iyot: [["yumurta", 100, "2 yumurta"], ["yogurt", 200, "1 kase yoğurt"], ["balik", 150, "1 porsiyon balık"]],
  dvit: [["somon", 150, "1 porsiyon somon"], ["yumurta", 100, "2 yumurta"]],
  b12: [["et", 120, "120 g kırmızı et"], ["somon", 150, "1 porsiyon somon"], ["sut", 200, "1 bardak süt"]],
  cvit: [["biber", 80, "1 çiğ biber"], ["portakal", 150, "1 portakal"], ["kivi", 75, "1 kivi"]],
  omega: [["somon", 150, "1 porsiyon somon"], ["hamsi", 150, "1 porsiyon hamsi"]],
  magnezyum: [["kabak cekirdeg", 25, "1 avuç kabak çekirdeği"], ["nohut", 200, "1 tabak nohut"], ["badem", 25, "1 avuç badem"]],
  kolin: [["yumurta", 100, "2 yumurta"], ["tavuk", 150, "150 g tavuk"], ["et", 120, "120 g kırmızı et"]],
  cinko: [["et", 120, "120 g kırmızı et"], ["nohut", 200, "1 tabak nohut"], ["kabak cekirdeg", 25, "1 avuç kabak çekirdeği"]],
  lif: [["mercimek", 200, "1 tabak mercimek yemeği"], ["yulaf", 50, "1 kase yulaf"], ["elma", 180, "1 armut veya elma"]]
};
const NOT = {
  dvit: "Yemekten az gelir; çoğu güneşten ve takviyeden karşılanır.",
  omega: "Her gün şart değil, haftalık ortalamaya bak: haftada 1-2 porsiyon yağlı balık yeter.",
  iyot: "İyotlu tuz hesaba katılmaz, gerçekte biraz daha fazla alıyor olabilirsin.",
  demir: "C vitaminiyle emilimi artar; çay, kahve ve sütle aynı anda azalır."
};

function detayHtml(b, g, gerek) {
  const src = [...(g.kaynak?.[b.k] || [])].sort((x, y) => y.v - x.v).slice(0, 3);
  const eksik = gerek - g.besin[b.k] - g.takviye[b.k];
  const oneri = eksik > gerek * 0.1 ? ONERI[b.k].map(([k, gr, ad]) => {
    const satir = KELIMELER.find(x => x.k === k)?.b;
    return satir ? `${ad} <b>+${fmt(satir.mikro[b.k] * gr / 100)}</b>` : "";
  }).filter(Boolean) : [];
  return `<div class="section-box" style="margin:2px 0 8px;padding:8px 10px;font-size:11.5px;line-height:1.5;">
    ${src.length ? `<div><span class="muted">Nereden:</span> ${src.map(s => `${escapeHtml(s.ad)} (${fmt(s.v)})`).join(", ")}</div>` : ""}
    ${g.takviye[b.k] > 0 ? `<div><span class="muted">Takviyeden:</span> ${fmt(g.takviye[b.k])} ${b.birim}</div>` : ""}
    ${oneri.length ? `<div><span class="muted">Kalan ${fmt(eksik)} ${b.birim} için:</span> ${oneri.join(" • ")}</div>` : (eksik <= 0 ? `<div style="color:#6ee7b7;">Tamamlandı.</div>` : "")}
    ${NOT[b.k] ? `<div class="muted">${NOT[b.k]}</div>` : ""}
  </div>`;
}

function takviyeHtml(tk) {
  if (!tk.hepsi.length) return "";
  const alinanId = tk.alinan.map(s => s.id);
  const form = tk.hepsi.find(s => String(s.id) === takviyeForm);
  return `<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.06);">
    <div class="muted" style="font-size:11.5px;margin-bottom:6px;">💊 Bugün aldığın takviyeye dokun. İçeriği bir kez girilen takviye toplama eklenir.</div>
    ${tk.hepsi.map(s => `<div class="row" style="gap:6px;margin-bottom:5px;">
      <div class="chip ${alinanId.includes(s.id) ? "active-green" : ""}" style="flex:1;" onclick="mikroTakviyeAl('${escapeHtml(String(s.id))}')">${alinanId.includes(s.id) ? "✅" : "○"} ${escapeHtml(s.name)}</div>
      <button class="btn btn-xs ${s.icerik ? "btn-ghost" : "btn-purple"}" onclick="toggleTakviyeForm('${escapeHtml(String(s.id))}')">${s.icerik ? "✏️ İçerik" : "İçeriğini gir"}</button>
    </div>`).join("")}
    ${form ? `<div class="section-box" style="padding:10px;">
      <div style="font-weight:700;font-size:12.5px;margin-bottom:6px;">${escapeHtml(form.name)}: günlük dozda ne var?</div>
      <label class="btn btn-sm btn-purple" style="width:100%;cursor:pointer;margin-bottom:8px;">${etiketBusy ? "⏳ Etiket okunuyor..." : "📷 Etiketin fotoğrafından doldur"}
        <input type="file" accept="image/*" style="display:none;" onchange="takviyeEtiketOku(event)" ${etiketBusy ? "disabled" : ""} /></label>
      <div class="grid-2" style="gap:6px;">
        ${BESINLER.map(b => `<label style="font-size:11px;" class="muted">${b.k === "folat" ? "Folik asit" : b.ad} (${b.birim})
          <input id="tk-${b.k}" type="text" inputmode="decimal" value="${form.icerik?.[b.k] ?? ""}" style="margin:2px 0 0;padding:6px 8px;" /></label>`).join("")}
      </div>
      <button class="btn btn-sm btn-green" style="width:100%;margin-top:8px;" onclick="takviyeKaydet('${escapeHtml(String(form.id))}')">Kaydet</button>
    </div>` : ""}
  </div>`;
}

export function mikroKartHtml(iso, tur) {
  mikroTamamla();
  const bugun = gunMikro(iso, tur);
  const hafta = gorunum === "hafta" ? haftaMikro(tur) : null;
  const g = gorunum === "hafta" ? (hafta || { besin: {}, takviye: {} }) : bugun;
  const ih = gerekenler(tur);
  const liste = hepsi ? BESINLER : ONCELIK[tur].map(k => BESINLER.find(b => b.k === k));
  const baslik = `<div class="row" style="margin-bottom:8px;gap:6px;">
      <div style="font-weight:700;">🧬 Vitamin ve mineral</div>
      <div style="display:flex;gap:4px;">
        <button class="btn btn-xs ${gorunum === "gun" ? "btn-cyan" : "btn-ghost"}" onclick="setMikroGorunum('gun')">${iso === todayISO() ? "Bugün" : "O gün"}</button>
        <button class="btn btn-xs ${gorunum === "hafta" ? "btn-cyan" : "btn-ghost"}" onclick="setMikroGorunum('hafta')">7 gün ort.</button>
      </div>
    </div>`;
  let govde;
  if (gorunum === "hafta" && !hafta) {
    govde = `<div class="muted" style="font-size:12px;">Ortalama için dünden geriye en az bir günün öğünleri tam girilmiş olmalı.</div>`;
  } else {
    govde = liste.map(b => {
      const bes = g.besin[b.k] || 0, tak = g.takviye[b.k] || 0, top = bes + tak, gerek = ih[b.k];
      const oran = top / gerek;
      const renk = oran >= 0.8 ? "#34d399" : (oran >= 0.4 ? "#fbbf24" : "#94a3b8");
      const w1 = Math.min(100, bes / gerek * 100), w2 = Math.min(100 - w1, tak / gerek * 100);
      return `<div onclick="secMikro('${b.k}')" style="cursor:pointer;padding:5px 0;">
          <div class="row" style="font-size:12.5px;margin-bottom:4px;">
            <span>${b.ikon} ${b.ad}</span>
            <span><b>${fmt(top)}</b> <span class="muted">/ ${fmt(gerek)} ${b.birim}</span> <b style="color:${renk};display:inline-block;min-width:38px;text-align:right;">%${Math.round(oran * 100)}</b></span>
          </div>
          <div class="mini-bar" style="display:flex;margin:0;"><div class="mini-bar-fill" style="width:${w1}%;background:${renk};border-radius:0;"></div><div class="mini-bar-fill" style="width:${w2}%;background:#a78bfa;border-radius:0;"></div></div>
        </div>
        ${secili === b.k ? detayHtml(b, g, gerek) : ""}`;
    }).join("");
  }
  const uyarilar = [];
  if (gorunum === "gun") {
    if (tur === "gebe" && bugun.besin.kafein > 0) {
      const fazla = bugun.besin.kafein > KAFEIN_SINIR;
      uyarilar.push(`<span style="color:${fazla ? "#fda4af" : "var(--muted)"};">☕ Kafein: <b>${fmt(bugun.besin.kafein)} mg</b> / en çok ${KAFEIN_SINIR} mg${fazla ? ". Bugünlük kafeini bırakmak iyi olur." : ""}</span>`);
    }
    BESINLER.filter(b => b.ust).forEach(b => {
      // Folatta üst sınır yalnız takviyedeki folik asit içindir.
      const v = b.k === "folat" ? bugun.takviye.folat / 1.7 : bugun.besin[b.k] + bugun.takviye[b.k];
      if (v > b.ust && bugun.takviye[b.k] > 0) uyarilar.push(`<span style="color:#fcd34d;">${b.ad} genel üst sınırın (${fmt(b.ust)} ${b.birim}) üstünde. Bu dozu doktorun verdiyse devam et, vermediyse sor.</span>`);
    });
    if (bugun.bilinmeyen) uyarilar.push(`<span class="muted">${bugun.bilinmeyen} öğünün vitamini henüz hesaplanmadı${tamamlaniyor ? ", şimdi hesaplanıyor" : ""}.</span>`);
    if (bugun.tk.bilinmeyen.length) uyarilar.push(`<span class="muted">${bugun.tk.bilinmeyen.map(s => escapeHtml(s.name)).join(", ")} içeriği girilmediği için toplama katılmadı.</span>`);
  } else if (hafta) {
    uyarilar.push(`<span class="muted">Dünden geriye tam girilmiş ${hafta.gun} günün ortalaması.</span>`);
  }
  return `<div class="card">
    ${baslik}
    ${govde}
    ${uyarilar.length ? `<div style="font-size:11.5px;line-height:1.55;margin-top:6px;display:flex;flex-direction:column;gap:3px;">${uyarilar.join("")}</div>` : ""}
    <button class="btn btn-xs btn-ghost" style="width:100%;margin-top:8px;" onclick="toggleMikroHepsi()">${hepsi ? "Kısa liste" : `Hepsini göster (${BESINLER.length})`}</button>
    ${tur === "gebe" && gorunum === "gun" && iso === todayISO() ? takviyeHtml(bugun.tk) : ""}
    <div class="muted" style="font-size:10.5px;margin-top:8px;line-height:1.4;">Yeşil ve sarı kısım yemekten, mor kısım takviyeden. Miktarlar tahmindir; teşhis yerine geçmez.</div>
  </div>`;
}
