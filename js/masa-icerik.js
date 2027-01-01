// Masa gecesi oyunlarının içeriği. Dizilerin her elemanı bir turluktur; tur ilerledikçe sırayla döner.

// "Kaça patlar?": [iş, [seçenekler], doğru sıra, açıklama]. Rakamlar yayımlanmış fiyatlardır (2025-2028 tarifeleri).
export const FIYAT = [
  [
    ["Bahçede bir fil beslemek, yalnız bir yıl", ["10 bin dolara kadar", "100 bin dolara kadar", "1 milyon dolara kadar"], 1, "Hayvanat bahçesi hesabı. Filin kendisi ve bahçe hariç."],
    ["Evde iki panda: Çin'e ödenen yıllık kira", ["10 bin dolar", "100 bin dolar", "1 milyon dolar"], 2, "Bambu ayrı. Doğan yavru da Çin'in."],
    ["Uzayın kıyısına çıkıp dönmek, tek kişilik bilet", ["750 bin dolar", "3 milyon dolar", "7,5 milyon dolar"], 0, "Virgin Galactic. Birkaç dakikalık ağırlıksızlık."],
    ["Londra'dan eve özel jetle dönmek, tek yön", ["2.250 avro", "7.500 avro", "22.500 avro"], 2, "Bu da “şu fiyattan başlar” rakamı."],
    ["Penguen görmeye Antarktika gemi turu, kişi başı en ucuzu", ["6 bin dolar", "20 bin dolar", "60 bin dolar"], 0, "En ucuzu bu. Penguenler koku konusunda uyarmıyor."],
    ["Hollywood kaldırımına adını yıldızla yazdırmak", ["8.500 dolar", "85 bin dolar", "850 bin dolar"], 1, "Yıldız parayla bakılıyor ama önce aday seçilmen gerek."]
  ],
  [
    ["Tokyo'da akşam balığı: 243 kiloluk tek bir orkinos (2026)", ["320 bin dolar", "3,2 milyon dolar", "32 milyon dolar"], 1, "Yılın ilk açık artırması, rekor: 510 milyon yen."],
    ["Maç arasına Ra'nın 30 saniyelik reklamını koymak (Super Bowl 2026)", ["100 bin dolar", "1 milyon dolar", "10 milyon dolara kadar"], 2, "Saniyesi 300 bin doları geçebiliyor."],
    ["Everest'e çıkmak için yalnız devlet izni, tek kişi", ["15 bin dolar", "50 bin dolar", "150 bin dolar"], 0, "Rehber, oksijen ve çadır ayrıca on binlerce dolar."],
    ["Luna'yı Eton'da bir yıl yatılı okutmak", ["6.500 sterlin", "25 bin sterlin", "65 bin sterlin"], 2, "Kırtasiye hariç. Luna zaten derste uyurdu."],
    ["50 kiloluk bir patates çuvalını uzaya göndermek", ["350 bin dolar", "3,5 milyon dolar", "35 milyon dolar"], 0, "SpaceX'in ortak seferindeki en küçük paket."],
    ["Özel jetle 23 günlük dünya turu, kişi başı", ["21 bin avro", "213 bin avro", "2,1 milyon avro"], 1, "Four Seasons 2028 turu, “başlangıç” fiyatı."]
  ]
];

export const DEDEKTIF = [
  {
    olay: "Saat 21.00: mama kutusu boşaltılmış. Mutfak savaş alanı.",
    suphe: [["Ra", "“Uyuyordum. Rüyamda da uyuyordum.”"], ["Luna", "“Ben diyetteyim.” (Değil.)"], ["Komşu teyze", "“Sadece tuz istemeye gelecektim.”"], ["Robot süpürge", "“Bip.”"]],
    ipucu: { alperen: ["Kapı içeriden kilitliydi, dışarıdan kimse giremedi.", "Robot süpürge o saatte şarjda görünüyor."], zeynep: ["Ra 20.50 ile 21.10 arası kucakta horluyordu, tanığı sensin.", "Mutfak camı kapalıydı, rüzgâr masum."] },
    suclu: 1, cozum: "Luna! Bıyığındaki kırıntıyı yalayıp delili yok ederken yakalandı. Savunması: “Diyet yarın.”"
  },
  {
    olay: "Televizyon kumandası kayıp. En son koltuğun kenarındaydı.",
    suphe: [["Ra", "“Kumanda mı? O da ne?”"], ["Luna", "“Ben yalnız bardak düşürürüm.”"], ["Komşu teyze", "“Benim dizim başka kanalda.”"], ["Robot süpürge", "“Bip bip.”"]],
    ipucu: { alperen: ["İki kedi de o saatte perdenin tepesinde kavga ediyordu.", "Koltuk kenarında tüy yok."], zeynep: ["Komşu teyze bütün akşam kendi evinde dizi izledi.", "Koltuğun altından tuhaf bir takırtı geliyor."] },
    suclu: 3, cozum: "Robot süpürge! Kumandayı yutmuş, karnında kanal değiştiriyor. Pişman değil."
  }
];

// Yarım bilgi: dört şey soldan sağa dizilecek. İpuçları iki telefona bölünür; cevap tektir (tools/masa_testi.mjs denetler).
export const DIZ = [
  { s: "Rafta dört kavanoz var. Soldan sağa dizin.", e: ["Bal", "Reçel", "Turşu", "Kahve"], ipucu: { alperen: ["Kahve bir uçta.", "Bal, reçelin hemen solunda."], zeynep: ["Turşu kahvenin hemen yanında.", "Kahve en solda değil."] }, cevap: [0, 1, 2, 3] },
  { s: "Koltukta dört kişi oturuyor. Soldan sağa dizin.", e: ["Ra", "Luna", "Teyze", "Süpürge"], ipucu: { alperen: ["Süpürge en solda.", "Ra ile Luna yan yana değil."], zeynep: ["Luna, teyzenin hemen solunda.", "Ra en sağda."] }, cevap: [3, 1, 2, 0] }
];

export const SIR = [["YASTIK", "Luna geceleri neye el koyuyor?"], ["TERLİK", "Luna neyi kaçırıp koltuk altında saklıyor?"]];

// Ülke: her seçenek bazı özelliklere puan yazar. Sorular hiçbir ülkeyi ele vermez.
// Özellikler: s sıcak, d deniz, g dağ ve doğa, k kalabalık, t tarih, y yemek ve sofra, n düzen, m macera, h huzur, e eğlence
export const ULKE_SORU = [
  ["Sabah pencereden ne duymak istersin?", [["Martı", "d s"], ["Kuş ve dere", "g h"], ["Sokak satıcısı", "k y"]]],
  ["Kaybolunca ne yaparsın?", [["Esnafa sorarım", "y k"], ["Haritayı açarım", "n"], ["Bozmam, yürürüm", "m m"]]],
  ["Akşam yemeği kaçta?", [["Erkenden, saatinde", "n h"], ["Geç ve uzun uzun", "y s e"], ["Ayakta, gezerken", "k m"]]],
  ["Hediye olarak hangisi?", [["Eski bir kitap", "t h"], ["Bir kavanoz bir şey", "y g"], ["Konser bileti", "e k"]]],
  ["Yağmur başladı.", [["Camdan izlerim", "h g"], ["Islanırım", "m"], ["Güneşi özlerim", "s s"]]],
  ["Otobüs beş dakika gecikti.", [["Sinirlenirim", "n n"], ["Sohbet açarım", "k e"], ["Fark etmem bile", "h s"]]],
  ["Bir duvar boyanacak.", [["Bembeyaz", "d n"], ["Cıvıl cıvıl", "e s"], ["Taş kalsın", "t g"]]],
  ["Cumartesi öğleden sonra?", [["Pazar gezmesi", "y k"], ["Uzun yürüyüş", "g m"], ["Şezlong", "d h"]]],
  ["Komşun kapıyı çaldı.", [["İçeri buyur", "y e"], ["Kapıda kısaca", "n h"], ["Birlikte dışarı", "m e"]]],
  ["Hangi koku?", [["Yeni pişmiş ekmek", "y t"], ["Çam", "g h"], ["Güneş kremi", "d s"]]],
  ["Fotoğrafta ne olsun?", [["Eski bir kapı", "t"], ["Uçsuz bir manzara", "g m"], ["Işıklar ve insanlar", "k e"]]],
  ["Uyumadan önce?", [["Yarını planlarım", "n"], ["Bir şeyler atıştırırım", "y"], ["Bir tur daha!", "e m"]]]
];
export const ULKE = [
  ["İtalya 🇮🇹", "y y t s d e"], ["Japonya 🇯🇵", "n n t k h y"], ["Portekiz 🇵🇹", "d h t s y"], ["İspanya 🇪🇸", "e e s y k d"],
  ["Norveç 🇳🇴", "g g h n d m"], ["İsviçre 🇨🇭", "g n n h t"], ["Meksika 🇲🇽", "y e s k m t"], ["Yunanistan 🇬🇷", "d d s h t y"],
  ["Yeni Zelanda 🇳🇿", "m m g g d h"], ["Tayland 🇹🇭", "s y k d m e"], ["Fas 🇲🇦", "k t s y m"], ["İzlanda 🇮🇸", "g m h h d"],
  ["Hollanda 🇳🇱", "n e h d t"], ["Peru 🇵🇪", "m g t y"], ["Küba 🇨🇺", "e s t d k"], ["Güney Kore 🇰🇷", "k e y n"],
  ["İrlanda 🇮🇪", "e g t h"], ["Gürcistan 🇬🇪", "y g t e h"]
];

// Açık artırma: ikişer yüz liralık sahte para, dört kalem.
export const ARTIRMA = [
  ["Ömür boyu bedava kahve", "Kumandanın tek hâkimi olmak", "Bir yıl bulaşıktan muafiyet", "Ra'nın sadakati"],
  ["İstediğin an ışınlanma (yalnız mutfağa)", "Her sabah hazır kahvaltı", "Trafikte hep yeşil ışık", "Luna'nın sırrı"]
];
export const ESYA = ["terlik", "tost makinesi", "şemsiye", "mandal", "süzgeç", "oklava", "el feneri", "yastık", "rende", "çalar saat", "hortum", "büyüteç", "termos", "paspas", "zil", "fırça"];
export const SIRALA = [
  ["Uyku", "Yemek", "Gezmek", "Film", "Sohbet"],
  ["Deniz", "Dağ", "Şehir", "Köy", "Ev"]
];
export const EVREN = [
  { ad: "Korsan olsaydınız", soru: [["Gemide görevin?", ["Kaptan", "Aşçı", "Harita okuyan"]], ["Omzunda ne var?", ["Papağan", "Kedi", "Havlu"]], ["Hazine ne?", ["Altın", "Tarif defteri", "Uyku"]], ["Düşman görünce?", ["Saldır", "Çay demle", "Saklan"]]],
    hikaye: (a) => `${a[0]} olarak omzunda ${a[1].toLocaleLowerCase("tr-TR")} ile denizlerde. Peşinde olduğu hazine: ${a[2].toLocaleLowerCase("tr-TR")}. Düşman görününce tek planı var: “${a[3]}!”` },
  { ad: "Uzayda olsaydınız", soru: [["Gemide görevin?", ["Pilot", "Botanikçi", "Uzaylı tercümanı"]], ["Yanına ne aldın?", ["Battaniye", "Acı sos", "Kamera"]], ["İlk gezegen?", ["Peynirden", "Sürekli yaz", "Kedilerin"]], ["Alarm çalınca?", ["Düğmelere bas", "Uyu", "Toplantı yap"]]],
    hikaye: (a) => `${a[0]}, yanında ${a[1].toLocaleLowerCase("tr-TR")}. İlk durağı ${a[2].toLocaleLowerCase("tr-TR")} gezegen. Alarm çalınca yaptığı ilk şey: “${a[3]}.”` }
];
export const SURPRIZ = ["Masadan kalkmadan 60 saniye dans edin.", "60 saniye boyunca şarkı söyleyerek konuşun.", "Birbirinizin yüzünü hiç gülmeden taklit edin.", "60 saniyede ortamdaki beş kırmızı şeyi bulun.", "İkiniz de sol elle bir selfie çekin.", "Birbirinize 60 saniyede on iltifat sayın."];
export const RA_KURAL = ["Her cümle “miyav” ile bitecek.", "Kimse ellerini kullanamaz, yalnız pati (yumruk) var.", "Konuşmadan önce esnemek zorunlu.", "Birbirinize yalnız “efendim kedim” diye seslenin."];
export const RA_KARAR = ["haklı. Gerekçe: daha güzel mama veriyor.", "haklı. Gerekçe: bakışını beğendim.", "haklı. İtiraz eden süpürgeyle konuşsun.", "haklı. Ama bu kararı yarın değiştirebilirim."];
export const KELIME_AGI = ["penguen", "ananas", "pazartesi", "denizaltı", "patlıcan", "uzaylı", "karpuz", "akordeon", "zürafa", "turşu", "kaplumbağa", "fener"];
export const KUPON = ["Kahvaltı senden", "Film seçme hakkı", "10 dakika masaj", "Bulaşıktan muafiyet", "Haftanın tatlısı senden"];
