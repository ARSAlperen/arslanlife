// Bar'ın içeriği: malzemeler, tarifler, yapılış adımları ve okul dersleri. Yalnız veri; işleyiş js/bar.js'de.

// [kimlik, ad, grup, şişe rengi, fotoğraftan tanınsın mı]  grup: i = içki, k = karıştırıcı, m = mutfak
export const MALZEME = [
  ["votka", "Votka", "i", "#cfe4ee"], ["cin", "Cin", "i", "#7fc4b0"], ["viski", "Viski", "i", "#c98a3d"], ["rom", "Beyaz rom", "i", "#e8ddc4"],
  ["koyurom", "Koyu rom", "i", "#8a5a2b"], ["tekila", "Tekila", "i", "#d9c56a"], ["raki", "Rakı", "i", "#dfe8ea"], ["kirmizi", "Kırmızı şarap", "i", "#7a2338"],
  ["beyaz", "Beyaz şarap", "i", "#d8cf8a"], ["kopuklu", "Köpüklü şarap", "i", "#e6d9a2"], ["bira", "Bira", "i", "#d99a2b"], ["aperol", "Aperol", "i", "#e8672c"],
  ["campari", "Campari", "i", "#b51f33"], ["vermut", "Kırmızı vermut", "i", "#6e2b25"], ["kahvelik", "Kahve likörü", "i", "#4a2c1d"], ["portlik", "Portakal likörü", "i", "#e39b3a"],
  ["soda", "Soda", "k", "#bfe0ea"], ["tonik", "Tonik", "k", "#e8e8c8"], ["kola", "Kola", "k", "#4b1f14"], ["gazoz", "Sade gazoz", "k", "#d5efe0"],
  ["zencefilli", "Zencefilli gazoz", "k", "#d8b46a"], ["visne", "Vişne suyu", "k", "#9c2740"], ["portakalsuyu", "Portakal suyu", "k", "#f29b1f"], ["elma", "Elma suyu", "k", "#c9a227"],
  ["ananas", "Ananas suyu", "k", "#f2d03b"], ["domates", "Domates suyu", "k", "#c73a2a"], ["cay", "Soğuk çay", "k", "#a9662f"], ["sut", "Süt ya da krema", "k", "#f3efe6"],
  ["kahve", "Kahve", "m"], ["limon", "Limon", "m"], ["lime", "Misket limonu", "m"], ["seker", "Şeker", "m"], ["bal", "Bal", "m"], ["buz", "Buz", "m"],
  ["nane", "Nane", "m"], ["salatalik", "Salatalık", "m"], ["portakal", "Portakal", "m"], ["elmameyve", "Elma", "m"], ["tarcin", "Tarçın", "m"], ["karanfil", "Karanfil", "m"], ["zencefil", "Taze zencefil", "m"], ["tuz", "Tuz", "m"]
].map(([id, ad, grup, renk]) => ({ id, ad, grup, renk }));
// Kayıt yoksa evde var sayılanlar.
export const HEP_VAR = ["buz", "seker"];
// Limon varsa misket limonu isteyen tarif de yapılır (tersi de).
export const YERINE = { lime: "limon", limon: "lime" };

export const TATLAR = [["eksi", "Ekşi"], ["tatli", "Tatlı"], ["ferah", "Ferah"], ["aci", "Acımsı"], ["sicak", "Sıcak"]];

// Ölçü: sayı = ml, yazı = olduğu gibi. Üçüncü alan "e" (ekşi) ya da "t" (tatlı): kendi ölçünüz bu satıra uygulanır.
const R = (id, ad, ders, tat, yontem, m, z, not = "") => ({ id, ad, ders, tat, yontem, m, z, not });
const LIM = (ml = 30) => ["limon", ml, "e"], LME = (ml = 30) => ["lime", ml, "e"], SEK = (ml = 30) => ["seker", ml, "t"], USTU = (k) => [k, "üstünü doldur"];

export const TARIFLER = [
  // Ders 1: doldur ve karıştır
  R("cintonik", "Cin tonik", 1, "ferah", "doldur", [["cin", 60], USTU("tonik"), ["limon", "1 dilim"]], [USTU("tonik"), ["salatalik", "3 dilim"], ["limon", "1 dilim"]], "Salatalık varsa limon yerine ince dilim koy."),
  R("viskisoda", "Viski soda", 1, "ferah", "doldur", [["viski", 60], USTU("soda"), ["limon", "1 şerit kabuk"]], [USTU("soda"), ["elma", 60], ["limon", "1 şerit kabuk"]]),
  R("cubalibre", "Cuba libre", 1, "tatli", "doldur", [["rom", 60], LME(15), USTU("kola")], [LME(15), USTU("kola")]),
  R("karanlik", "Dark and stormy", 1, "ferah", "doldur", [["koyurom", 60], LME(15), USTU("zencefilli")], [LME(15), USTU("zencefilli")]),
  R("radler", "Limonlu bira", 1, "ferah", "doldur", [["bira", "yarım bardak"], ["gazoz", "yarım bardak"], ["limon", "1 dilim"]], [["elma", "yarım bardak"], ["soda", "yarım bardak"], ["limon", "1 dilim"]]),
  R("rakibardak", "Rakı", 1, "ferah", "raki", [["raki", 40], ["buz", "2 parça"]], null, "Önce rakı, sonra soğuk su, en son buz. Buz önce girerse anason donup kristalleşir."),
  // Ders 2: ölçü
  R("votkavisne", "Votka vişne", 2, "tatli", "doldur", [["votka", 45], ["visne", 120], ["limon", "1 dilim"]], [["visne", 120], USTU("soda"), ["limon", "1 dilim"]]),
  R("screwdriver", "Screwdriver", 2, "tatli", "doldur", [["votka", 45], ["portakalsuyu", 120]], [["portakalsuyu", 120], USTU("soda")]),
  R("tekilasunrise", "Tequila sunrise", 2, "tatli", "doldur", [["tekila", 45], ["portakalsuyu", 120], ["visne", 15]], [["portakalsuyu", 120], ["visne", 15]], "Vişne suyunu en son, kaşığın sırtından yavaşça dök; dibe çöker."),
  R("bloody", "Bloody Mary", 2, "eksi", "doldur", [["votka", 45], ["domates", 120], LIM(15), ["tuz", "1 tutam"]], [["domates", 120], LIM(15), ["tuz", "1 tutam"]], "Karabiber ve acı sos varsa ekle."),
  R("beyazrus", "White Russian", 2, "tatli", "doldur", [["votka", 45], ["kahvelik", 30], ["sut", 30]], [["kahve", "soğuk, yarım bardak"], ["sut", 45], SEK(15)]),
  R("elmaviski", "Elmalı viski", 2, "tatli", "doldur", [["viski", 45], ["elma", 120], ["limon", "1 dilim"]], [["elma", 120], USTU("soda"), ["tarcin", "1 çubuk"]]),
  // Ders 3: çalkalama ve denge
  R("whiskeysour", "Whiskey sour", 3, "eksi", "salla", [["viski", 60], LIM(), SEK()], [["elma", 60], LIM(), SEK(20)]),
  R("votkasour", "Votka sour", 3, "eksi", "salla", [["votka", 60], LIM(), SEK()], [["visne", 60], LIM(), SEK(15)]),
  R("gimlet", "Gimlet", 3, "eksi", "salla", [["cin", 60], LME(), SEK(20)], [["salatalik", "4 dilim, ezilmiş"], LME(), SEK(20), USTU("soda")]),
  R("daiquiri", "Daiquiri", 3, "eksi", "salla", [["rom", 60], LME(), SEK(20)], [["ananas", 60], LME(), SEK(15)]),
  R("margarita", "Margarita", 3, "eksi", "salla", [["tekila", 50], ["portlik", 25], LME(25), ["tuz", "bardağın ağzına"]], [["portakalsuyu", 50], LME(25), SEK(15), ["tuz", "bardağın ağzına"]]),
  R("balarisi", "Ballı cin (Bee's knees)", 3, "eksi", "salla", [["cin", 60], LIM(), ["bal", 20, "t"]], [["cay", 60], LIM(), ["bal", 20, "t"]], "Balı önce aynı miktar sıcak suyla aç."),
  R("kahvemartini", "Espresso martini", 3, "aci", "salla", [["votka", 45], ["kahvelik", 25], ["kahve", "1 küçük fincan, koyu"]], [["kahve", "1 fincan, koyu"], SEK(15), ["sut", 30]]),
  // Ders 4: ezme
  R("mojito", "Mojito", 4, "ferah", "ez", [["nane", "8-10 yaprak"], LME(), SEK(), ["rom", 60], USTU("soda")], [["nane", "8-10 yaprak"], LME(), SEK(), USTU("soda")]),
  R("smash", "Gin smash", 4, "ferah", "ez", [["nane", "8 yaprak"], LIM(), SEK(20), ["cin", 60]], [["nane", "8 yaprak"], LIM(), SEK(20), USTU("soda")]),
  R("caipiroska", "Caipiroska", 4, "eksi", "ez", [["lime", "yarım, dilimli", "e"], SEK(), ["votka", 60]], [["lime", "yarım, dilimli", "e"], SEK(), USTU("soda")]),
  R("salatalikcin", "Salatalıklı cin", 4, "ferah", "ez", [["salatalik", "5 dilim"], LIM(20), SEK(15), ["cin", 50], USTU("soda")], [["salatalik", "5 dilim"], LIM(20), SEK(15), USTU("soda")]),
  R("zencefilsmash", "Zencefilli votka", 4, "eksi", "ez", [["zencefil", "3 ince dilim"], LIM(25), SEK(20), ["votka", 50], USTU("soda")], [["zencefil", "3 ince dilim"], LIM(25), SEK(20), USTU("soda")]),
  // Ders 5: köpüklü
  R("spritz", "Aperol spritz", 5, "aci", "spritz", [["kopuklu", 90], ["aperol", 60], ["soda", 30], ["portakal", "1 dilim"]], [["portakalsuyu", 60], ["tonik", 90], ["portakal", "1 dilim"]]),
  R("sarapspritz", "Beyaz şarap spritz", 5, "ferah", "spritz", [["beyaz", 90], ["soda", 60], ["limon", "1 dilim"]], [["elma", 60], ["soda", 90], ["limon", "1 dilim"]]),
  R("tinto", "Tinto de verano", 5, "ferah", "spritz", [["kirmizi", 90], ["gazoz", 90], ["limon", "1 dilim"]], [["visne", 60], ["gazoz", 90], ["limon", "1 dilim"]]),
  R("mimoza", "Mimosa", 5, "tatli", "spritz", [["kopuklu", 75], ["portakalsuyu", 75]], [["gazoz", 75], ["portakalsuyu", 75]]),
  R("sangria", "Hızlı sangria", 5, "tatli", "spritz", [["kirmizi", 120], ["portakalsuyu", 45], ["portakal", "2 dilim"], ["elmameyve", "birkaç küp"], USTU("soda")], [["visne", 120], ["portakalsuyu", 45], ["portakal", "2 dilim"], ["elmameyve", "birkaç küp"], USTU("soda")]),
  // Ders 6: karıştırma (stir)
  R("negroni", "Negroni", 6, "aci", "karistir", [["cin", 30], ["campari", 30], ["vermut", 30], ["portakal", "1 şerit kabuk"]], [["visne", 45], ["tonik", 45], ["portakal", "1 şerit kabuk"]]),
  R("americano", "Americano", 6, "aci", "doldur", [["campari", 30], ["vermut", 30], USTU("soda"), ["portakal", "1 dilim"]], [["visne", 45], USTU("tonik"), ["portakal", "1 dilim"]]),
  R("oldfashioned", "Old fashioned", 6, "aci", "karistir", [["viski", 60], SEK(8), ["portakal", "1 şerit kabuk"]], [["cay", 90], SEK(8), ["portakal", "1 şerit kabuk"]], "Acı bitter varsa 2 damla ekle."),
  // Sıcaklar (dersin dışında, 1. dersle sayılır)
  R("sicaksarap", "Sıcak şarap", 1, "sicak", "sicak", [["kirmizi", "yarım şişe"], SEK(30), ["portakal", "3 dilim"], ["tarcin", "1 çubuk"], ["karanfil", "3-4 tane"]], [["visne", "2 su bardağı"], SEK(15), ["portakal", "3 dilim"], ["tarcin", "1 çubuk"], ["karanfil", "3-4 tane"]]),
  R("hottoddy", "Hot toddy", 2, "sicak", "toddy", [["viski", 45], ["bal", 20, "t"], LIM(15), ["tarcin", "1 çubuk"]], [["cay", "sıcak, 1 fincan"], ["bal", 20, "t"], LIM(15), ["tarcin", "1 çubuk"]]),
  R("irishcoffee", "Irish coffee", 5, "sicak", "kahve", [["viski", 45], ["kahve", "sıcak, 1 fincan"], SEK(15), ["sut", "2 kaşık krema"]], [["kahve", "sıcak, 1 fincan"], SEK(15), ["sut", "2 kaşık krema"]])
];

// Adım: [başlık, yapılacak, süre (sn, yoksa 0), neden]
const SURUP = ["Şurubu yap", "1 kaşık şekeri 1 kaşık sıcak suda erit.", 0, "Toz şeker soğuk içkide erimez, dibe çöker. Şurup her yudumu aynı tatlılıkta yapar."];
const BARDAK = ["Bardağı buzla doldur", "Uzun bardağı ağzına kadar buzla doldur.", 0, "Çok buz az sulandırır: buzlar birbirini soğuk tutar, yavaş erir."];
const TAT = ["Tat", "Bir yudum al. Ekşiyse biraz şurup, tatlıysa biraz limon ekle.", 0, "Her limonun ekşiliği başka. Barmen servis etmeden önce tadar."];
export const ADIMLAR = {
  doldur: [BARDAK, ["Ölç ve dök", "Malzemeleri yazdığı sırayla bardağa dök; \"üstünü doldur\" en sona.", 0, "Ölçmek her seferinde aynı tadı verir. 1 yemek kaşığı yaklaşık 15 ml."], ["Bir kez karıştır", "Kaşığı dibe indir, bir iki kez yavaşça kaldır.", 0, "Çok karıştırırsan gazı kaçar."]],
  salla: [["Kavanoza koy", "Bütün malzemeyi kapaklı bir kavanoza ölç.", 0, "İki ölçü içki, bir ölçü ekşi, bir ölçü tatlı: kokteyllerin büyük kısmı bu dengeyle kurulur."], ["Buzla doldur", "Kavanozu buzla doldur, kapağı sıkıca kapat.", 0, "Az buz çabuk erir, içki sulu olur."], ["Çalkala", "Sertçe çalkala. Kavanozun dışı buğulanınca tamam.", 12, "Buz hem soğutur hem biraz sulandırır. İçkinin sertliği böyle yumuşar."], ["Süz", "Kapağı aralayıp buzlu bardağa süz.", 0, "Çalkaladığın buz kırılmıştır; taze buz daha geç erir."], TAT],
  ez: [["Ez", "Nane, meyve ya da dilimleri şurupla bardağın dibinde hafifçe bastır.", 0, "Amaç kokuyu çıkarmak. Naneyi parçalarsan acılaşır."], ["İçkiyi ekle", "Varsa içkiyi dök, kaşıkla dipten karıştır.", 0, "Koku alkole daha kolay geçer."], BARDAK, ["Üstünü doldur", "Soda varsa ekle, dipten yukarı bir iki kez kaldır.", 0, "Dipteki şeker ve meyve bardağa böyle yayılır."], TAT],
  spritz: [BARDAK, ["Önce köpüklü", "Şarap ya da gazlı olanı bardağı yana yatırıp dök.", 0, "Yana yatırınca köpük taşmaz, gaz içinde kalır."], ["Sonra renkli", "Kalanı ekle, dilimi koy, tek tur karıştır.", 0, "Ağır olan kendiliğinden aşağı iner; az karıştırmak yeter."]],
  karistir: [["Geniş bardağa koy", "Malzemeleri ve bolca büyük buzu geniş bir bardağa ya da sürahiye koy.", 0, "Yalnız içkiden oluşan kokteyl çalkalanmaz: bulanır ve fazla sulanır."], ["Karıştır", "Kaşığı kenarda döndürerek sakince karıştır.", 30, "Yavaş soğutma berrak ve yumuşak bir içki verir."], ["Süz ve kabuk sık", "Tek büyük buzlu bardağa süz, kabuğu üstünde sıkıp içine at.", 0, "Kabuğun yağı ilk kokuyu verir."]],
  raki: [["Rakıyı koy", "İnce uzun bardağa rakıyı ölç.", 0, "Tek ölçü 4 cl, duble 7 cl."], ["Suyu ekle", "Soğuk suyu yavaşça ekle; beyazlaşacak.", 0, "Anason yağı suda erimez, o yüzden süt gibi olur."], ["Buzu en son", "İstersen bir iki buz at.", 0, "Buz önce girerse anason kristalleşir."]],
  sicak: [["Tencereye koy", "Hepsini küçük bir tencereye koy.", 0, "Baharatın kokusu yavaş ısınırken çıkar."], ["Kısık ateşte beklet", "Kısık ateşte ısıt. Kaynatma.", 600, "Kaynarsa alkol ve koku uçar, tat acılaşır."], ["Süz ve sun", "Baharatları süzüp kupaya dök.", 0, "Karanfil uzun kalırsa baskın gelir."]],
  toddy: [["Kupayı ısıt", "Kupaya sıcak su koy, bir dakika sonra dök.", 60, "Soğuk kupa içkiyi hemen ılıtır."], ["Balı aç", "Bal, limon ve tarçını kupaya koy, az sıcak suyla karıştır.", 0, "Bal soğuk sıvıda dibe yapışır."], ["Tamamla", "İçkiyi ekle, sıcak suyla doldur.", 0, "Su kaynar olmasın; alkol buharı burnu yakar."]],
  kahve: [["Kahveyi demle", "Sıcak ve koyu kahveyi bardağa koy, şurubu karıştır.", 0, "Şeker kremanın üstte durmasına da yardım eder."], ["İçkiyi ekle", "Varsa içkiyi ekleyip bir kez karıştır.", 0, "Sıcak kahve kokusunu açar."], ["Kremayı yüzdür", "Hafif çırpılmış kremayı kaşığın sırtından dök, karıştırma.", 0, "Sıcak kahve soğuk kremanın altından içilir."]]
};
export const SURUP_ADIMI = SURUP;

export const DERSLER = [
  { n: 1, ad: "Doldur ve karıştır", soz: "Buz, sıra ve gaz" }, { n: 2, ad: "Ölçü", soz: "Kaşıkla her seferinde aynı tat" },
  { n: 3, ad: "Çalkalama ve denge", soz: "2 içki, 1 ekşi, 1 tatlı" }, { n: 4, ad: "Ezme", soz: "Koku çıkar, acılık çıkmasın" },
  { n: 5, ad: "Köpük ve katman", soz: "Gazı kaçırmadan dökmek" }, { n: 6, ad: "Karıştırma (stir)", soz: "Berrak ve yumuşak içki" },
  { n: 7, ad: "Kendi içkin", soz: "Adını sen koy" }
];
