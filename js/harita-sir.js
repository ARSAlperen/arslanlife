// GTA VI haritasında gizli görevler, nadir araçlar ve sürprizler: kısa Türkçe açıklamalar.
// Yerler nokta dosyasındaki adlı noktalardan alınır; açıklamalar kendi cümlelerimizdir.
// Sürpriz bozulmaz: sürprizlerin ve görevlerin adı saklanır, açıklama yalnız oraya nasıl gidileceğini söyler. Kasa ve kapı kodu yazılmaz.
import { GOZ, OLAY } from "./harita-goz.js?v=9.58.1";

const KUPA_YABANCI = " 🏆 Strangers & Freaks kupasına sayılır.";

export const SIR = {
  gta6: {
    // Nokta dosyasında olan ve "Gizli görevler" türüne alınan noktalar: [kaynaktaki ad, ipucu]
    gorevNoktasi: [
      ["UFO Abduction: Abandoned Car", "Gece yarısından sonra git; boşsa uzaklaşıp geri dön. 🏆 Bir kupaya sayılır."],
      ["UFO Abduction: Abandoned Car (South Gellhorn)", "Öbür noktanın yedeği: gece git."],
      ["Skunk Ape: Kirk's Flyer at Skeeter's", "Barın içine bak." + KUPA_YABANCI],
      ["1. Circles of Hell House", "Gece yarısından sonra tek git."],
      ["Freddie's Bunker: Freddie’s Compound", "İlk ziyaretten sonra yeniden uğra." + KUPA_YABANCI],
      ["Presidential Bunkers: Friends of Freedom Memorial", "Gündüz git."],
      ["Vice City Portal (Badger R&D Tower)", "Etrafa iyi bak."],
      ["Manhunt - Hyde Island", "Silahlı git."],
      ["Frampton Island Bunker", "Yalnız tekne ya da uçakla gidilir."]
    ],
    // Nokta dosyasında olmayan gizli görevler: [kimlik, x, y, ipucu]
    gorev: [
      ["perili-fener", 664, 6331, "Gece 22:00'den sonra git."],
      ["final-flush", -1254, -4533, "Konum yaklaşık. Tuvaletteki afişe bak; telefon yanında olsun." + KUPA_YABANCI],
      ["capri-polis", -6913, 224, "Capri polisine düşük aranma seviyesiyle teslim ol." + KUPA_YABANCI],
      ["kyle", -3985, 4024, "Bölüm 2'de moteldeki ilana bak." + KUPA_YABANCI],
      ["karen", 48, 3512, "Konum yaklaşık. Göl çevresini gez."],
      ["mantar", -1718, 7122, "Konum yaklaşık. Gölün doğu kıyısındaki açık konteynere bak."],
      ["palyaco", 1250, 513, "Gece yarısından sonra asansörlere bin."],
      ["bikinili", -1185, 227, "Gece 01:00'den sonra git."],
      ["olumsuz", -2675, -6053, "Konum yaklaşık. Yanında dürbün olsun."],
      ["tenebrae", -2352, -5530, "Jason'ın salonundaki konsola bak."],
      ["pet-mezarlik", -5625, 6603, "Sabırlı ol, çevreyi izle."],
      ["genclik", -6821, -96, "Konum yaklaşık. Çardağın altına bak."]
    ],
    // Oraya gidince başlayan yan görevler (Strangers & Freaks): [kimlik, kimin, x, y, ipucu]
    yan: [
      ["cal", "Cal", -2779, -5237, "Konum yaklaşık. Cal mesaj atınca git; yanında olta olsun."],
      ["shirley", "Shirley", -2299, -5527, "Bölüm 1'de evin önünden geç."],
      ["moses", "Moses", -6443, 3285, "Moses için araç işlerine başladıktan sonra uğra."],
      ["billy-cashflow", "Billy", -6407, 3914, "Bankın oraya uğra."],
      ["billy-mud", "Billy", -3951, 4628, "Konum yaklaşık. Billy'nin ilk işlerinden birkaç oyun günü sonra."],
      ["bret", "Bret", -3430, 6371, "Konum yaklaşık. Dağdaki kulübe; yalnız Jason."],
      ["andy", "Andy", -1274, 2682, "Konum yaklaşık. Yalnız Lucia, Bölüm 3'ten itibaren."],
      ["yago", "Yago", -1180, 16, "Restoranın arkasına uğra; yalnız Jason, Bölüm 3'ten itibaren."],
      ["yago-yaris", "Yago", -1500, 150, "Konum yaklaşık. Salton'daki araba buluşması, Bölüm 3'ten itibaren."],
      ["eddie", "Eddie", 1965, 1781, "Konum yaklaşık. Bölüm 4'te otelin havuz barı; tek git."],
      ["pete-southpoint", "Pilot Pete", -2776, -4421, "Yalnız Jason, Bölüm 4."],
      ["pete-sundown", "Pilot Pete", -817, 4360, "Yalnız Jason, Bölüm 4."],
      ["giorgio", "Giorgio", -4, -959, "Konum yaklaşık. Bölüm 5'te çatı katı açılınca kuledeki garaj."]
    ],
    // Zamanı geçince kaçan işler: [kimlik, ad, x, y, açıklama, uyarı]
    kacan: [
      ["motel-esyalari", "Moteldeki 5 eşya", -5366, 3476, "Ofis banyosu, mutfak dolabı ve resepsiyona bak.", "Bölüm 2'nin başında topla, sonra kaybolur."],
      ["ev-isleri", "Jason'ın evindeki küçük işler", -2352, -5530, "Evin içinde ve iskelede.", "Bölüm 1'de, Lucia'yı almaya gitmeden yap."],
      ["enduro-kayik", "Yeşil enduro motor ve kayık", -2352, -5545, "Konum yaklaşık. Jason'ın evinin altında (yalnız Ultimate Edition).", "Bölüm 2 başlayınca kaybolur."]
    ],
    // Nokta dosyasında olmayan sürprizler: [kimlik, x, y, ipucu]
    surpriz: [
      ["motel-ses", -3017, -4114, "Motele yaklaşıp kulak ver; silahlı git."],
      ["derin", -7463, -2823, "Konum yaklaşık. Dalış takımıyla dibe in."],
      ["akvaryum", 9, -1758, "Konum yaklaşık. Parkın içindeki büyük havuza bak."],
      ["depo-gece", -1410, -1578, "Konum yaklaşık. Gece git; çalışan kapısını ara."],
      ["avci", -2602, -3900, "Gündüz git, sese kulak ver."],
      ["agac", -3365, 4244, "Jason ve Lucia birlikte gitsin, ağaca yaklaşın."],
      ["tilki", -263, 1788, "Konum yaklaşık. Bölüm 3'te Lucia ile gece 01:00-04:00 arası çevrede sür."],
      ["inek", -3757, 2946, "Konum yaklaşık. Kır yolunda seslenen birine kulak ver (Lucia)."],
      ["traktor", -5447, 1129, "Konum yaklaşık. Traktör sürücüsüyle konuş (Lucia)."],
      ["golet", -3407, -5180, "Göletin kıyısından suya bak."],
      ["kaza", -999, -972, "Konum yaklaşık. Mahallede dolaş; rastgele çıkar."],
      ["pikap", -6863, 3980, "Konum yaklaşık. Yakındaki garaj yoluna bak."],
      ["telefon", -699, 1232, "Konum yaklaşık. Bataklıkta yerdeki telefonu ara."],
      ["poligon", -2321, 1246, "Bölüm 3'te atış poligonuna uğra."],
      ["ritual", -6600, 420, "Konum yaklaşık. Göl kıyısındaki terk edilmiş depo."],
      ["capri-kiyafet", -6849, 193, "Konum yaklaşık. Port Gellhorn'dan ucuz bir kıyafet alıp Capri merkezinde yürü."],
      ["baraj", -2878, 6824, "Baraj yapısının çatısına çık."],
      ["cop", -2427, 1794, "Konum yaklaşık. Çöp tepelerini gez."],
      ["kartpostal", -5366, 3476, "Motel resepsiyonunun arkasına bak."],
      ["komsu", -2207, -5454, "Bölüm 1'de komşu eve uğra."],
      ["fun-fair", -6528, 3233, "Lunaparkı gez; dürbün işe yarar."],
      ["lv-lookout", -4544, -4605, "Konum yaklaşık. Kıyıyı tara."]
    ],
    // "Bedava silah ve araçlar" türüne eklenenler
    silah: [
      ["tank", "Rhino tank", -6956, -6403, "Mile Zero Hava Üssü, güneydeki büyük hangarların yanı; aranma seviyesi yüksek. 🏆 Tank kupası."],
      ["jet", "Savaş uçağı", -6956, -6300, "Mile Zero Hava Üssü, kuzeydeki pist çevresi; kilitsiz, peşine jet takılır."],
      ["helikopter", "Maverick helikopter ve deniz uçağı", -6251, -6620, "Konum yaklaşık. Southwind iskelesi ve yanındaki hangar; bekçisiz."],
      ["roketatar", "Roketatar (H-AT) ve Type 9", -2500, 1100, "Konum yaklaşık. Griffin poligonunun güneybatısındaki çitli hurdalıkta, antenli karavanın altındaki sığınak. Ölünce roketatar gider."],
      ["kingfisher-w22", "Kingfisher W-22 tüfeği (susturuculu)", -4505, -4410, "Wetman Bay'deki Kingfisher kulübelerini temizle; suya en yakın binadaki sandıkta."],
      ["vfg1", "VF-G1 (La Polilla Negra)", -4576, -2955, "Watson Bay'deki evin avlusunda."],
      ["altin-kz", "Altın KZ-59", -5356, -3155, "Palmer balık deposunda."],
      ["marabunta-kz", "Altın Marabunta KZ-59", -2482, -3385, "Nova Auto hurdalığının kuzeyindeki tezgâhta."],
      ["gutterball", "Moreland 850 \"Gutterball\"", -6388, 3240, "Kingpin Bowling'in içinde."],
      ["yengec-smg", "Crabshack VF5", -3974, -4120, "Konum: araştırma istasyonu. Önce elektriğe bak."],
      ["black-eagle", "M306 keskin tüfek ve ağır tabanca", -2578, 1395, "Konum yaklaşık. Balsero'daki Black Eagle deposu."],
      ["sm69-kule", "SM-69 keskin nişancı tüfeği", -2650, -6055, "Key Lento'daki Badger R&D kulesinin tepesi."],
      ["kalaga-drx", "Patriarch DRX", -2902, 6721, "Konum yaklaşık. Kalaga baraj gölünde batık arabanın yanında; dal."],
      ["tallaloko-bicak", "Tallaloko bıçağı", -1900, 7122, "Konum yaklaşık. Göl kıyısındaki kulübede; kapı şifreli."],
      ["low-point", "Low Point Nipper .38 (yalnız Lucia)", -1297, 470, "Little Cuba'da Payday Loans'un üstündeki çatı havalandırmasında."],
      ["kulube-silahlari", "Martha ve Lyle'ın silahları", -3574, 8128, "Outlaw's Cabin şöminesinde bir tabanca; diğeri Martha'nın arabasının bagajında."],
      ["donnie-38", "Donnie'nin H&L .38'i", -2690, -6035, "Konum yaklaşık. Donnie'nin arabasının bagajında."],
      ["coquette-64", "'64 Invetero Coquette", -6302, 220, "Capri'de elektrikli araç şarj noktasının yanında duran sıradan araç; her gidişte orada olmayabilir."],
      ["longshot", "Woodhatch Longshot", -6761, -92, "Woodhatch silah dükkânının hemen yanında."],
      ["enforcer", "Invetero Enforcer Coquette", -6913, 224, "Konum yaklaşık. Capri polisindeki kaidenin üstünde; anahtar kopyalayıcı gerekir."],
      ["monty-altin", "Monty'nin altın tabancası", 489, 1213, "Konum yaklaşık. Vespucci adasındaki havuz basamaklarında."]
    ],
    // "Özel kıyafet ve şapkalar" türüne eklenenler
    kiyafet: [
      ["jl-sapka", "J ve L beyzbol şapkaları", -4078, 7394, "Yıkık kâğıt fabrikasında; yukarılara bak."],
      ["vercetti-gomlek", "Özel gömlek (radyo kulesi)", -2650, -6005, "Konum yaklaşık. Yalnız gece (19:00-06:00)."],
      ["cone-tisort", "Cone Castle tişörtü", -4113, -2450, "Cone Castle'ın yanındaki sarı kamyonun arkası."],
      ["cherry-gomlek", "Cherry Popper dondurmacı gömleği", -4077, -2495, "Dükkânın önündeki minibüsün içi."],
      ["kova-sapka", "Yılan derisi kova şapka", -4381, -4600, "Konum yaklaşık. Wetman Bay'in kuzeyindeki adada avcı kulübesinin kafesinde; tekne gerekir."],
      ["motor-kaski", "Final Chapter motor kaskı", -2019, 3940, "Motorcu sığınağının arkasındaki tezgâhta."],
      ["rusty-anchor", "Rusty Anchor tişörtü ve şapkası", -2246, -5250, "Bölüm 1'deki bar görevinden sonra barda bedava."],
      ["donnie-gozluk", "Donnie'nin pilot gözlüğü", -2650, -6053, "Bölüm 1'de Donnie'nin karavanında."],
      ["lento-satis", "Key Lento bahçe satışı kıyafetleri", -2352, -5480, "Konum yaklaşık. Jason'ın evine yakın bahçe satışı: tişört, spor ayakkabı, yuvarlak gözlük."]
    ],
    // Kaçırılabilir olanlar: [nokta adının başı ya da kimliği, uyarı]
    kacar: [
      ["Meditation (Jason's House)", "Yalnız Bölüm 1'de yapılır. Kupa için gerekmez."],
      ["sir:shirley", "Yalnız Bölüm 1'de; hikâye ilerleyince kaybolur."],
      ["sir:yago-yaris", "Davet süreli; gelince bekletme."],
      ["sir:capri-polis", "Kaçarken gördüğün aracı hemen al."],
      ["sir:poligon", "Başlayınca yarıda bırakma; tekrar açılmayabilir."],
      ["Donnie'nin H&L", "Bölüm 1'de gördüğün an al."],
      ["Monty'nin altın", "Bölüm 3'te gördüğün an al."],
      ["Rusty Anchor tişörtü", "Bölüm 1 görevine bağlı."],
      ["Donnie'nin pilot", "Bölüm 1'de al."],
      ["Key Lento bahçe", "Yalnız Bölüm 1'de açık."]
    ],
    // Kaynaktaki ada göre açıklama (baştan eşleşen ilk satır)
    aciklama: [
      ["'97 Penumbra FF", "Vespucci adasındaki villa garajı: yan kapıdan gir, alarmı kapat, kepengi kaldır."],
      ["Andrew Node's Thrax", "Node'un Starfish adasındaki evi; normal anahtarla açılır."],
      ["Royal Ruby Emerus", "Rialto adalarındaki uyuşturucu baronunun evi; takip cihazı yok, ruhsatı 29.900 $."],
      ["Devil's Rope Gauntlet", "Ambrosia'daki Hog Stars Garage çetesinin yeri; kilitsiz."],
      ["Free sports bike", "Port Gellhorn'da konteynerin içinde bedava spor motor."],
      ["Randy Vehicle: '96 Pegassi Infernus", "Randy'nin listesinden. Crosstown'daki polis otoparkının 7. katı; kapı kodunu Randy verir."],
      ["Randy Vehicle", "Randy'nin istek listesinden. Bölüm 3'te açılır; çalıp Balsero'daki Leonida Auto World'e götür."],
      ["Moses Vehicle", "Moses'in istediği araç; çalıp ona teslim edebilirsin."],
      ["Wyman's Cars", "Wyman'ın hurdalığı: araç işleri buradan."],
      ["Thrillbilly Mud Club Rentals", "Kiralık araç noktası."],
      ["Stockyard Speedshop Rentals", "Kiralık araç noktası."],
      ["Cursed Knife", "Little Hardin açığındaki batıkta lanetli bıçak (dalış gerekir)."],
      ["Smuggler Gorse 425", "Permit Keys'te özel silah."],
      ["Redneck W-22", "Moreau çevresinde özel silah."],
      ["Half Respirator", "Capri'de renkli evin arkasındaki ahşap masada (Lucia)."],
      ["Verdant Shades", "Kelly County'ye giden büyük köprüde kirişin üstünde (Jason)."],
      ["US Flag Aviators", "Southwind'in doğusunda su oyunları alanındaki masada."],
      ["Cone Castle Cap", "Cone Castle kafesinin dışındaki şemsiyede asılı."],
      ["Luchador Mask", "Hamlet'teki arka bahçede, güreşten sonra karavanda."],
      ["Hollow Earth Cap", "Hotel Sapphire'in içinde."],
      ["Arthur Morgan's Hat", "Port Gellhorn güneyindeki bahçe satışında birkaç dolar; gündüz git."]
    ],
    // Sürprizlerde saklanan adın yerine gösterilen ipucu: [kaynaktaki adın başı, ipucu]
    ipucu: [
      ["Ghost Ship", "Konum yaklaşık. Dalış takımı gerekir."],
      ["Kraken", "Dalış takımı gerekir."],
      ["Kenton’s freighter", "Dalış takımı gerekir."],
      ["Atlantis", "Dalış takımı gerekir."],
      ["Scarface", "12:00-14:00 arası git."],
      ["Arthur", "Gündüz git."],
      ["Haunted Marbelle", "Arka kapıdan gir."],
      ["Domestobot", "Yan kapıdan içeri bak."],
      ["Grayson Ghost Cat", "Sabırlı ol, çevreyi izle."],
      ["Presidential Bunkers", "Kapı şifreli."],
      ["2. Circles of Hell", "Gece git."]
    ]
  }
};

// Adı saklanan türler ve gösterilecek adları.
const SAKLI = { "secret-missions": "Gizli görev", "easter-eggs": "Sürpriz", "side-missions": "Yan görev", "random-events": "Rastgele olay" };

// Nokta dosyasının satırlarına görevleri, sürprizleri, silahları, kıyafetleri, ipuçlarını ve uyarıları ekler.
export function sirEkle(satirlar, id) {
  const s = SIR[id];
  if (!s) return satirlar;
  const tur = { group: "Activities" };
  const gorevTuru = { ...tur, category: "secret-missions", categoryName: "Secret missions" };
  const yanTuru = { ...tur, category: "side-missions", categoryName: "Side missions" };
  const surprizTuru = { group: "Collectibles", category: "easter-eggs", categoryName: "Easter eggs" };
  const kacanTuru = { ...tur, category: "missables", categoryName: "Missables" };
  const silahTuru = { ...tur, category: "unique-weapons", categoryName: "Unique weapons" };
  const kiyafetTuru = { group: "Collectibles", category: "clothing-pickups", categoryName: "Clothing pickups" };
  const gorev = new Map(s.gorevNoktasi);
  const bul = (liste, ad) => liste.find(([bas]) => ad.startsWith(bas))?.[1];
  const donustur = (x) => {
    if (gorev.has(x.name)) return { ...x, ...gorevTuru, note: gorev.get(x.name) };
    if (x.name.startsWith("Arthur Morgan's Hat")) return { ...x, ...kiyafetTuru, name: "Bahçe satışındaki şapka", note: "Gündüz git; birkaç dolar." };
    if (x.category === "easter-eggs") return { ...x, note: bul(s.ipucu, x.name) || "" };
    // Kasa şifreleri ve taramaların altındaki hikâye notları gösterilmez.
    if (x.category === "safes" || x.category === "waink-scans" || x.category === "illegal-operations") return { ...x, note: "" };
    if (["unique-weapons", "standout-vehicles", "contact-cars", "clothing-pickups"].includes(x.category)) {
      const not = bul(s.aciklama, x.name);
      if (not) return { ...x, note: not };
      if (x.category === "standout-vehicles") return { ...x, note: 'Nadir araç. Sahiplenmek için çalıp ruhsatlat; "Resim ara" ile bak.' };
    }
    return x;
  };
  const satir = (t, k, name, x, y, note) => ({ ...t, key: `sir:${k}`, name, x: String(x), y: String(y), note });
  const ekler = [
    ...s.gorev.map(([k, x, y, not]) => satir(gorevTuru, k, "", x, y, not)),
    ...s.yan.map(([k, kim, x, y, not]) => ({ ...satir(yanTuru, k, "", x, y, not + KUPA_YABANCI), kim })),
    ...s.kacan.map(([k, ad, x, y, not, uyari]) => ({ ...satir(kacanTuru, k, ad, x, y, not), kacar: uyari })),
    ...s.surpriz.map(([k, x, y, not]) => satir(surprizTuru, k, "", x, y, not)),
    ...s.silah.map(([k, ad, x, y, not]) => satir(silahTuru, k, ad, x, y, not)),
    ...s.kiyafet.map(([k, ad, x, y, not]) => satir(kiyafetTuru, k, ad, x, y, not))
  ];
  // 👁️ arkasında duracaklar: saklanan asıl ad ve fotoğraf, uzun açıklama, dosyadaki kasa kodu.
  const goz = (ham, sakli) => {
    const olay = ham.category === "random-events" ? OLAY[id]?.[ham.name] : null;
    if (olay) return { ad: `${olay[0]} (${ham.name})`, not: olay[1], ara: ham.name, foto: ham.photoUrl || "" };
    const e = GOZ[id].find(([k]) => (k.startsWith("sir:") ? ham.key === k : ham.name.startsWith(k)));
    const kod = ham.category === "safes" && /^Code\s+\S+/i.test(ham.note || "") ? `Kasa kodu: ${ham.note.replace(/^Code\s+/i, "")}` : "";
    const g = { ad: e?.[1] || (sakli ? ham.name : ""), not: e?.[2] || kod, foto: sakli ? ham.photoUrl || "" : "" };
    return g.ad || g.not || g.foto ? g : null;
  };
  const say = {};
  return satirlar.map(ham => [ham, donustur(ham)]).concat(ekler.map(x => [x, x])).map(([ham, x]) => {
    const uyari = s.kacar.find(([bas]) => x.name.startsWith(bas) || x.key === bas)?.[1];
    const sakli = SAKLI[x.category];
    const g = goz(ham, !!sakli);
    if (g) x = { ...x, goz: g };
    if (sakli) {
      say[x.category] = (say[x.category] || 0) + 1;
      const ad = x.category === "random-events" ? sakli : `${sakli} ${say[x.category]}${x.kim ? ` (${x.kim})` : ""}`;
      x = { ...x, name: ad, photoUrl: "", sakli: true };
    }
    return uyari ? { ...x, kacar: uyari } : x;
  });
}
