// GTA VI haritasında gizli görevler, nadir araçlar ve sürprizler: kısa Türkçe açıklamalar.
// Yerler nokta dosyasındaki adlı noktalardan alınır; açıklamalar kendi cümlelerimizdir.
// Sürpriz bozulmaz: sürprizlerin ve görevlerin adı saklanır, açıklama yalnız oraya nasıl gidileceğini söyler. Kasa ve kapı kodu yazılmaz.
import { GOZ, OLAY } from "./harita-goz.js?v=9.79.2";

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
    ],
    topluluk: [["cm-s-military-base-jet-tank", "standout-vehicles", -6956.8, -7103.5, "", "Mile Zero Air Station: fighter jets and tanks", "Tanks: the south side of Mile Zero Air Station on Goose Key, Leonida Keys. Drive through the gate, or take the stunt jump by the south-east entrance over the fe"], ["cm-s-jet-ski-dog", "easter-eggs", -3180.0, -5560.0, "Yakın konum (kesin koordinat değil).", "Jet ski dog (Cool Dog) and Dog Island", "Open water north-west of Key Lento in Gambit Bay, just south-east of the two round swamp islands."], ["cm-s-strip-club-tacon", "easter-eggs", -671.1, 467.6, "Yakın konum (kesin koordinat değil).", "Strip club locations: all 3 clubs (el tacón)", "NINE1NINE, the first strip club on the map: a big purple-neon nightclub in downtown Vice City, south of Crosstown; the other two clubs are Jack of Hearts (Vice"], ["cm-s-giant-mutant-crab", "easter-eggs", -3736.5, -3098.3, "Genel arama bölgesi (kesin koordinat değil).", "Crab research outpost: giant mutant crab, Crabshack SMG…", "Crab Research Outpost in the Pelican Valley swamps, Mariana County. One creator calls the spot Gullet Marsh."], ["cm-s-meteorite-mount-kalaga", "easter-eggs", -3500.0, 6330.0, "Genel arama bölgesi (kesin koordinat değil).", "Meteorite crash site", "Hillside just west of the Mount Kalaga summit above Dawson Dam reservoir, Lummox County."], ["cm-s-in-the-tall-grass-voice-cane-fields-north-of-belville", "easter-eggs", -1988.1, 3437.8, "Genel arama bölgesi (kesin koordinat değil).", "In the Tall Grass: a child's voice", "The sugar cane fields north of Belville, after dark."], ["cm-s-phoenix-impound-car", "standout-vehicles", -2617.4, -3533.8, "Genel arama bölgesi (kesin koordinat değil).", "Police impound lot in Hamlet", "Police impound lot in Hamlet (mission Unwanted Attention): a fenced lot with tow trucks and wrecks behind a concrete wall marked POLICE IMPOUND."], ["cm-s-orca-makenzi", "easter-eggs", 102.4, -1614.4, "Genel arama bölgesi (kesin koordinat değil).", "Orca (killer whale) Makenzi", "Vice City Oceanarium: the big round show tank inside the park, where creators jump in and swim with the orca."], ["cm-s-hyde-island-lucia-bomb-collar-hunt", "easter-eggs", -2755.8, 8830.6, "Genel arama bölgesi (kesin koordinat değil).", "Hyde Island manhunt with a Saw-style collar", "Hyde Island, far north of the map: the big island with the beach crescent. Start at the boathouse and docks on its western shore."], ["cm-s-undaunted-yacht-cartel-bobcat-keys", "easter-eggs", -4100.1, -3960.9, "Yakın konum (kesin koordinat değil).", "The pilot’s note and the Undaunted yacht", "Pelican Valley, on a small patch of dry ground between the channels."], ["cm-s-hunter-layered-350-sniper", "easter-eggs", -2650.0, -3860.0, "Yakın konum (kesin koordinat değil).", "Hunter Layered 350 sniper rifle", "Road junction on the south edge of Hamlet, a little west of the main highway into town, toward the Grassrivers."], ["cm-s-lost-drugs", "easter-eggs", -3250.0, -5090.0, "Genel arama bölgesi (kesin koordinat değil).", "Lost drugs collectibles", "Grassrivers recreation area on the two round swamp islands north of Key Lento (first of the package search areas)."], ["cm-s-high-end-car-strip-vice-dale", "standout-vehicles", -673.1, 474.0, "Yakın konum (kesin koordinat değil).", "Luxury and super car strip", "The valet parking outside the NINE1NINE club in downtown Vice City, where supercars stand. Another lot with expensive cars is on Shore Dr in Ocean Beach. The ca"], ["cm-s-lake-bonner-hoa-murders", "easter-eggs", 123.6, 3410.6, "Yakın konum (kesin koordinat değil).", "The Lake Bonner HOA murders", "Lake Bonner, the first yard on the lakeside street."], ["cm-s-bluegrass-warehouse-armory", "unique-weapons", -3121.6, -2044.2, "Yakın konum (kesin koordinat değil).", "The blue doors of the Bluegrass armory", "Bluegrass, inside the bend in the canal just north of the railroad bridge."], ["cm-s-lummox-road-ghost-green-fog", "easter-eggs", -2786.9, 7639.9, "Genel arama bölgesi (kesin koordinat değil).", "The ghost on Sassafras Road", "Sassafras Road, off the northern highway in Lummox County."], ["cm-s-big-house-storage-parachute-prank", "easter-eggs", -620.9, 722.7, "", "The storage locker drink leads to a skydive", "Big House Storage in Vice City, inside a storage locker with a camera warning sign."], ["cm-s-vcpd-station-vice-squad-plaque", "easter-eggs", -1273.9, -1422.6, "Yakın konum (kesin koordinat değil).", "Vice Squad display at the police station", "Tequesta, inside the Vice City Police Department lobby."], ["cm-s-zombie-encounter", "easter-eggs", -3152.5, -4767.0, "Yakın konum (kesin koordinat değil).", "Reported Skunk Ape sighting", "Swamp east of Cottonmouth Lake, at the junction where a loop road meets the main swamp road (roadside Skunk Ape sighting spot)."], ["cm-s-albino-alligator", "easter-eggs", -3535.5, -3912.1, "Genel arama bölgesi (kesin koordinat değil).", "Alligator oddities: albino gator and 'alligator bigfoot…", "Pelican Valley swamp south-west of Hamlet, by Gullet Marsh, where a creator found an albino alligator. Animals move around, so search the nearby channels."], ["cm-s-balsero-shipping-containers-guardia-vf5-map", "easter-eggs", -2246.7, 554.9, "Genel arama bölgesi (kesin koordinat değil).", "Balsero container yard", "Southeast Balsero, Vice City: a stash building behind claimed shipping containers, entrance over a yellow ladder to the roof."], ["cm-s-golf-course", "easter-eggs", 577.8, 2486.7, "Yakın konum (kesin koordinat değil).", "Golf course (Leaf Links)", "Leaf Links Golf Club, north of Vice City beyond Belville."], ["cm-s-kraken", "easter-eggs", 571.1, -1496.5, "Genel arama bölgesi (kesin koordinat değil).", "Kraken sighting", "Underwater, just south of Gloriana Key."], ["cm-s-seaworld-protesters", "easter-eggs", -32.8, -1694.5, "Yakın konum (kesin koordinat değil).", "Random events: protesters glued to sign, hunter shoots…", "The entrance of the Vice City Oceanarium by its car park: protesters have glued themselves to the big sign over the entrance."], ["cm-s-saber-shipping-yard-guardian-es18-pistol", "unique-weapons", -1445.4, 317.6, "Yakın konum (kesin koordinat değil).", "Saber Shipping Yard: Guardian ES-18 burst pistol and a…", "Saber Shipping Yard in Little Cuba. The office and pistol are near the south end of the yard."], ["cm-s-starfish-island-three-garages-luxury-cars", "standout-vehicles", 743.9, 466.5, "Genel arama bölgesi (kesin koordinat değil).", "Starfish Island: three garages with a Windsor Drop, a…", "Starfish Island: the gated mansion with three garages full of luxury cars."], ["cm-s-talking-cow-save-me-encounter", "easter-eggs", -4013.5, 3335.6, "Genel arama bölgesi (kesin koordinat değil).", "Tootsie the talking cow", "One possible encounter on a country road in Kelly County. Search for Tootsie on the map for the other spawns."], ["cm-s-hog-house-farm-cats", "easter-eggs", -5616.3, 1087.9, "Yakın konum (kesin koordinat değil).", "The tractor driver and her husband’s phone", "South Kelly County. From the Hog House Bar head toward Capri. Take the second right, then the left at the farm crossroads."], ["cm-s-tree-effigies-pelican-valley", "easter-eggs", -3900.0, -4050.0, "Genel arama bölgesi (kesin koordinat değil).", "Three tree effigies in the Pelican Valley swamps", "The Pelican Valley mangrove swamp west of the Sunrise RV Park, inside the pink search circle on the Kirk Skunk Ape mission map."], ["cm-s-greyfriars-bobby-dog-grave", "easter-eggs", -2242.8, -2044.5, "Yakın konum (kesin koordinat değil).", "A dog guarding a grave", "Deep Roots Graveyard, west of Southside. In the eastern garden, head to the north end of the large circular path."], ["cm-s-mud-club-trailer-girl", "easter-eggs", -4006.6, 4756.3, "Genel arama bölgesi (kesin koordinat değil).", "A familiar face at the Thrillbilly Mud Club", "Thrillbilly Mud Club, by the stage."], ["cm-s-ambrosia-building-challenger-sawnoff-shotgun", "unique-weapons", -2960.8, 4070.3, "Genel arama bölgesi (kesin koordinat değil).", "Ambrosia gang building", "Ambrosia: the big dark-blue building by Lake Leonida, with the Challenger and the sawn-off shotgun."], ["cm-s-capri-sound-billionaire-island-22-cars-3-mansions", "standout-vehicles", -7381.7, 739.4, "Genel arama bölgesi (kesin koordinat değil).", "Capri Sound: a rich enclave with 22 cars, two boats and…", "Capri Sound at the north tip of Capri: marina, backyard dock and mansions with 22 cars (houses not pinned)."], ["cm-s-castaway-freedom-raft-wilson-grave", "easter-eggs", -2329.1, -2271.7, "", "Wilson’s grave and the volleyball", "Deep Roots Graveyard, west of Southside. Look southwest of the round fountain in the eastern garden."], ["cm-s-fly-in-community-airport-leonida-county", "easter-eggs", -1572.9, 3338.7, "Genel arama bölgesi (kesin koordinat değil).", "The neighbourhood with a runway for a street", "The small residential strip directly north of Belville, in Leonard County."], ["cm-s-fort-acid-party-and-blacked-out-cage-garage-capri-sound", "easter-eggs", -7371.8, 746.2, "Genel arama bölgesi (kesin koordinat değil).", "Fort Acid party near Capri Sound and the blacked-out…", "Near Capri Sound: the Fort Acid party and the blacked-out garage with cages next door (not pinned exactly)."], ["cm-s-guide-aircraft-07-helicopter-and-plane", "standout-vehicles", 1149.4, 3227.6, "", "Helicopter and plane: Flamingo Island", "On Flamingo Island in the north of Vice City: both a helicopter and a plane."], ["cm-s-guide-aircraft-09-helicopter", "standout-vehicles", -7319.0, 3221.2, "", "Helicopter: airstrip south of Port Gellhorn", "At the same airstrip south of Port Gellhorn, next to the planes."], ["cm-s-guide-aircraft-04-helicopter", "standout-vehicles", -1029.0, 971.8, "", "Helicopter: hospital roof", "On the hospital roof; climb the ladder to get up. It does not spawn every time."], ["cm-s-guide-aircraft-06-helicopter", "standout-vehicles", 1985.4, 1399.0, "", "Helicopter: hotel roof in Ocean Beach", "On a hotel rooftop helipad in Ocean Beach, Vice City."], ["cm-s-guide-aircraft-11-helicopter", "standout-vehicles", -2945.7, 4451.4, "", "Helicopter: north of Ambrosia", "North of Ambrosia, Kelly County."], ["cm-s-nudist-resort-watson-bay-cheeky-mutineer", "easter-eggs", -2529.3, -5695.1, "", "Nudist resort with The Cheeky Mutineer bar", "Key Lento, right by The Cheeky Mutineer bar a minute from Jason's house: a green resort building with white gates, pool and tiki huts."], ["cm-s-guide-aircraft-01-plane", "standout-vehicles", -2782.1, -4274.9, "", "Plane: Key Lento airstrip", "On the small airstrip in Key Lento, a short drive from Jason’s house. A taxi gets you there; the plane has a big fuel tank, good for clearing the map fog."], ["cm-s-guide-aircraft-12-plane", "standout-vehicles", -4245.3, 5548.2, "", "Plane: airstrip in north Kelly County", "On the airstrip in the north of Kelly County."], ["cm-s-guide-aircraft-08-plane", "standout-vehicles", -7159.9, 3458.2, "", "Plane: airstrip south of Port Gellhorn", "On the airstrip south of Port Gellhorn, Kelly County."], ["cm-s-guide-aircraft-10-plane", "standout-vehicles", -4371.6, 4055.4, "", "Plane: central Kelly County", "In the middle of the map in Kelly County: a good central spot to fly anywhere quickly."], ["cm-s-hamlet-double-barrel", "unique-weapons", -2674.5, -3243.9, "Genel arama bölgesi (kesin koordinat değil).", "Rare double-barrel shotgun in Hamlet", "Hamlet, south Vice-Dale County."], ["cm-s-starfish-island-locked-garage-thrax-glitch", "standout-vehicles", 818.2, 517.3, "Genel arama bölgesi (kesin koordinat değil).", "Starfish Island mansion", "Starfish Island: a gated mansion whose locked garage holds the Thrax; the guard at the gate can be whistled over."], ["cm-s-port-gellhorn-poor-gallywhacker-no-tracker-car-lot", "standout-vehicles", -6420.1, 3837.5, "Genel arama bölgesi (kesin koordinat değil).", "Street-car lot beside Poor Gallywhacker", "Port Gellhorn, right beside Poor Gallywhacker: a lot packed with street cars (not pinned exactly)."], ["cm-s-one-eyed-willie-mystery-van", "standout-vehicles", -1851.0, 5653.9, "Yakın konum (kesin koordinat değil).", "The alien mural on the Bravado Sojourn", "One-Eyed Willie’s Auto Shop."], ["cm-s-mariana-alligator-ritual", "easter-eggs", -4924.4, -4048.0, "Yakın konum (kesin koordinat değil).", "The alligator bonfire", "Mariana County, on the small island northwest of Wetman Bay."], ["cm-s-waxman-island-zoo", "easter-eggs", 247.5, 494.4, "Yakın konum (kesin koordinat değil).", "Waxman Island zoo: east of Vice City", "Waxman Island, east of Vice City: the zoo in the north part of the island, just north-east of the highway bridge and its beach."], ["cm-s-ue-stanier-ocean-beach", "standout-vehicles", 1730.4, 762.4, "Genel arama bölgesi (kesin koordinat değil).", "55 Vapid Stanier by the Ocean View Hotel, Ocean Beach", "Roadside parking near the Ocean View Hotel in Ocean Beach, Vice City."], ["cm-s-ue-dominator-buggy", "standout-vehicles", -3988.6, -3005.9, "", "67 Vapid Dominator buggy", "Paradise Garage in Watson Bay, Grassrivers, Mariana County (garage that comes with the Ultimate Edition)."], ["cm-s-beach-dog-leads-to-loot-cache", "easter-eggs", 2128.0, 1375.0, "Genel arama bölgesi (kesin koordinat değil).", "A barking stray dog on the Vice City beach leads you to…", "Vice Beach, near the end of one dog trail. The dog can appear elsewhere along the shore."], ["cm-s-big-smoke-cigar-co", "easter-eggs", 1804.7, 813.2, "Genel arama bölgesi (kesin koordinat değil).", "Big Smoke Cigar Co. in Ocean Beach", "Ocean Beach."], ["cm-s-trophy-in-the-beginning", "missables", 1723.5, 852.1, "Genel arama bölgesi (kesin koordinat değil).", "Cocktail with a view on Ocean Beach (trophy)", "A cocktail bar with a view on Ocean Beach."], ["cm-s-randy-mamba-gt-leaf-links-mansion", "standout-vehicles", 451.9, 2492.1, "Genel arama bölgesi (kesin koordinat değil).", "Declasse Mamba GT in the Leaf Links mansion", "A mansion in Leaf Links, Vice Beach."], ["cm-s-drug-mule-kz59-sunken-speedboat", "unique-weapons", -7550.0, -5300.0, "Genel arama bölgesi (kesin koordinat değil).", "Drug Mule KZ59 on a sunken boat off the north coast past…", "In the water north of the cluster of small islands just north-west of Mile Zero Air Station: floating packages and debris mark the spot, and the sunken speedboa"], ["cm-s-emerald-springs-diver-knife-lake", "unique-weapons", -4518.0, 2655.7, "Yakın konum (kesin koordinat değil).", "Scuba gear for the Explorer’s Knife", "Selkie Hole Visitor Center, northwest of Emerald Springs. The pin marks the scuba gear beside the buildings, south of the pool."], ["cm-s-gun-nut-sms-01-longarm-house", "unique-weapons", -2444.9, -5765.9, "Genel arama bölgesi (kesin koordinat değil).", "House on stilts in Key Lento", "Key Lento: a house on stilts with the SMS-01 on the kitchen counter (authors disagree on the exact house)."], ["cm-s-swamp-python-swallowed-influencer-phone", "easter-eggs", -4043.0, -3774.0, "Yakın konum (kesin koordinat değil).", "Influencer being swallowed by a giant snake", "On the riverbank in Grassrivers, Mariana County."], ["cm-s-kelly-county-drag-lot-modified-muscle-cars", "standout-vehicles", -6427.0, 2605.3, "Yakın konum (kesin koordinat değil).", "Lot of fully modified muscle cars", "Port Gellhorn: the lot next to the Whisler Motorsport shop by the Gellhorn International Raceway, where tuned muscle cars line up for a drag race."], ["cm-s-mclaren-senna-vice-beach-circle", "standout-vehicles", 1974.9, -202.3, "Yakın konum (kesin koordinat değil).", "McLaren Senna in Vice Beach", "South end of Vice Beach: intermittent luxury spawn in the circular driveway between two buildings of the beach hotel compound by the roundabout. For a guarantee"], ["cm-s-matt-green-mother-memorial-wall-hamlet", "easter-eggs", -2283.0, -2127.0, "Genel arama bölgesi (kesin koordinat değil).", "Memorial wall for a Rockstar QA tester's mother", "Deep Roots Memorial Sanctuary, north of Hamlet. Look by the large circular path north of the fountain."], ["cm-s-simply-sound-piano-gta-themes", "easter-eggs", -857.4, 106.0, "Yakın konum (kesin koordinat değil).", "Classic GTA tunes on the Simply Sound keyboards", "Simply Sound, inside the Vice Civic Center in Downtown Vice City."], ["cm-s-vice-city-portal-substation-12", "easter-eggs", -3793.0, -1649.4, "", "Portal substation 12 of 12, press W", "North Mariana County, north of Grassrivers near Bluegrass: an outdoor LPL substation, the last one."], ["cm-s-vice-city-portal-substation-07", "easter-eggs", -2256.6, -3432.5, "", "Portal substation 7 of 12, press A", "Hamlet, the east side: through the gates, a station behind the power lines; the only electrical cabinet building that opens."], ["cm-s-ue-squalo-boat-washington-beach", "standout-vehicles", 1875.4, 2070.7, "Genel arama bölgesi (kesin koordinat değil).", "Shih Tzu Swallow speedboat docked beside the Y Hotel,…", "Docked at Washington Beach, Vice Beach."], ["cm-s-tree-stuck-rover-gun", "unique-weapons", -6690.4, -952.4, "Genel arama bölgesi (kesin koordinat değil).", "Vehicle stuck in a tree", "Island by Bobcat Bight (approximate island area): look up in the shoreline pine trees for a powered paraglider / rover tangled in the branches and shoot its rop"], ["cm-s-wild-hog-point-airfield", "standout-vehicles", -7562.9, 3276.6, "Genel arama bölgesi (kesin koordinat değil).", "Wild Hog airfield planes you can take without police", "Wild Hog Point on the Kelly County coast, west of Port Gellhorn."]]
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
  const aracTuru = { group: "Cars and travel", category: "standout-vehicles", categoryName: "Standout vehicles" };
  const hayvanTuru = { group: "Activities", category: "rare-animals", categoryName: "Rare animals" };
  const TOP_TUR = { "easter-eggs": surprizTuru, "unique-weapons": silahTuru, "standout-vehicles": aracTuru, "rare-animals": hayvanTuru, missables: kacanTuru };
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
    ...s.kiyafet.map(([k, ad, x, y, not]) => satir(kiyafetTuru, k, ad, x, y, not)),
    ...(s.topluluk || []).map(([k, turId, x, y, not, ad, ipucu]) => {
      const gizli = turId === "easter-eggs" || turId === "missables";
      const taban = satir(TOP_TUR[turId] || surprizTuru, k, gizli ? "" : ad, x, y, not);
      return { ...taban, ...(turId === "missables" ? { sakli: true, name: "Kaçırılabilir sır", kacar: "Bölüme veya zamana duyarlı olabilir." } : {}), goz: { ad: gizli ? ad : "", ara: ad, not: ipucu ? `Ayrıntı (İngilizce): ${ipucu}` : "", foto: "" } };
    })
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
    const g = x.goz || goz(ham, !!sakli);
    if (g) x = { ...x, goz: g };
    if (sakli) {
      say[x.category] = (say[x.category] || 0) + 1;
      const ad = x.category === "random-events" ? sakli : `${sakli} ${say[x.category]}${x.kim ? ` (${x.kim})` : ""}`;
      x = { ...x, name: ad, photoUrl: "", sakli: true };
    }
    return uyari ? { ...x, kacar: uyari } : x;
  });
}
