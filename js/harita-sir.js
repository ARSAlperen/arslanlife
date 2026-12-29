// GTA VI haritasında gizli görevler, nadir araçlar ve sürprizler: kısa Türkçe açıklamalar.
// Yerler nokta dosyasındaki adlı noktalardan alınır; açıklamalar kendi cümlelerimizdir.
const KUPA_YABANCI = " 🏆 Strangers & Freaks kupasına sayılır (8 görev serisi yeter).";

export const SIR = {
  gta6: {
    // Nokta dosyasında olan ve "Gizli görevler" türüne alınan noktalar: [kaynaktaki ad, Türkçe ad, açıklama]
    gorevNoktasi: [
      ["UFO Abduction: Abandoned Car", "Uzaylı kaçırması", "Gece yarısından sonra boş yolda yanıp sönen arabayı bul; yoksa uzaklaşıp geri dön. İzi takip et. 🏆 The Truth Is Out There kupası."],
      ["UFO Abduction: Abandoned Car (South Gellhorn)", "Uzaylı kaçırması (güney noktası)", "Aynı görevin ikinci olası yeri: gece, yanıp sönen boş araba."],
      ["Skunk Ape: Kirk's Flyer at Skeeter's", "Kocaayak (Skunk Ape) serisi", "Skeeter's barındaki Kirk ilanını oku." + KUPA_YABANCI],
      ["1. Circles of Hell House", "Cehennem görevi (Şeytan dövüşü)", "Gece yarısından sonra tek git, evdekilerle kamp alanına katıl."],
      ["Freddie's Bunker: Freddie’s Compound", "Freddie'nin sığınağı", "Freddie görevleri; ilk ziyaretten sonra yeniden gel." + KUPA_YABANCI],
      ["Presidential Bunkers: Friends of Freedom Memorial", "Başkanın gizli sığınakları", "Gündüz anıt duvarındaki adamla konuş, ne olduğunu sor, sonra \"Russo?\" de. İz Sharktooth adasına gider."],
      ["Vice City Portal (Badger R&D Tower)", "2002 Vice City portalı", "Şalteri çevir, 12 trafo merkezini sırayla çöz; eski Malibu Club açılır."],
      ["Manhunt - Hyde Island", "Hyde Island av oyunu", "Adada avcılardan sağ kurtul; ödülü keskin nişancı tüfeği."],
      ["Frampton Island Bunker", "Frampton adası sığınağı", "Sadece tekne ya da uçakla gidilir. Kapı kodu 3612. Dr. Merle serisiyle bağlantılı."]
    ],
    // Nokta dosyasında olmayanlar: [kimlik, ad, x, y, açıklama]
    gorev: [
      ["perili-fener", "Perili deniz feneri ve hayalet gemi", 664, 6331, "Gece 22:00'den sonra git; hayaletleri izle, çevreyi ara. Batıkta lanetli bıçak var."],
      ["final-flush", "Dr. Merle: The Final Flush", -1254, -4533, "Konum yaklaşık. Corsair Key tuvaletindeki \"Stop! Don't Flush\" afişinin kare kodunu WAiNK ile tara, sonra Tequesta'da Frank's Waffles." + KUPA_YABANCI],
      ["capri-polis", "Capri polisi: By Invitation Only", -6913, 224, "1 ya da 2 yıldızla Capri polisine teslim ol. Hücreden kaçınca çıkışın sağındaki açık bagajdan CPD Moreland 850'yi al, yoksa kaybolabilir." + KUPA_YABANCI],
      ["kyle", "Kyle McKittrick (Red Hulk)", -3985, 4024, "Starlet Motel'deki \"Pilot Wanted\" ilanıyla başlar (Bölüm 2)." + KUPA_YABANCI],
      ["karen", "Katil Karen cinayetleri", 48, 3512, "Konum yaklaşık. Lake Bonner çevresinde dört cinayet yerini incele, sonra Karen'ın evine git."],
      ["mantar", "Gizli mantarlar", -1718, 7122, "Konum yaklaşık. Tallaloko gölünün doğu kıyısındaki açık konteynerde."],
      ["palyaco", "Katil palyaço", 1250, 513, "Gece yarısından sonra Haymarket asansörleri."],
      ["bikinili", "Bikinili soyguncular", -1185, 227, "Little Cuba'daki Fast Cash rehincisine gece 01:00'den sonra git."],
      ["olumsuz", "Ölümsüz adam", -2675, -6053, "Konum yaklaşık. Donnie'nin karavanı yanından yakındaki kuleyi dürbünle izle."],
      ["tenebrae", "Tenebrae Lux oyunu", -2352, -5530, "Jason'ın salonundaki konsolda siyah beyaz bulmaca oyunu; bir sığınak kodu verir."],
      ["pet-mezarlik", "Hayalet kedi ve hayvan mezarlığı", -5625, 6603, "Hayalet kediyi takip et; gizli hayvan mezarlığına götürür."],
      ["genclik", "Gençlik çeşmesi", -6821, -96, "Konum yaklaşık. Woodhatch silahçısının batısında, çardağın altında; can ve dayanıklılık doldurur."]
    ],
    // "Bedava silah ve araçlar" türüne eklenenler
    silah: [
      ["tank", "Rhino tank", -6956, -6403, "Mile Zero Hava Üssü, güneydeki büyük hangarların yanı; kilitsiz, aranma seviyesi yüksek. 🏆 Tank kupası."],
      ["jet", "Savaş uçağı", -6956, -6300, "Mile Zero Hava Üssü, kuzeydeki pist çevresi; kilitsiz, peşine jet takılır."],
      ["helikopter", "Maverick helikopter ve deniz uçağı", -6251, -6620, "Konum yaklaşık. Southwind iskelesi ve yanındaki hangar; bekçisiz."],
      ["roketatar", "Roketatar (H-AT) ve Type 9", -2500, 1100, "Konum yaklaşık. Griffin poligonunun güneybatısındaki çitli hurdalıkta, antenli karavanın altındaki sığınak. Ölünce roketatar gider."],
      ["kingfisher-w22", "Kingfisher W-22 tüfeği (susturuculu)", -4505, -4410, "Wetman Bay'deki Kingfisher kulübelerini temizle; suya en yakın binadaki sandıkta."],
      ["vfg1", "VF-G1 (La Polilla Negra)", -4576, -2955, "Watson Bay'deki çete evinin avlusunda."],
      ["altin-kz", "Altın KZ-59", -5356, -3155, "Palmer balık deposunda."],
      ["marabunta-kz", "Altın Marabunta KZ-59", -2482, -3385, "Nova Auto hurdalığının kuzeyindeki tezgâhta."],
      ["gutterball", "Moreland 850 \"Gutterball\"", -6388, 3240, "Kingpin Bowling içindeki bilardo masasında."],
      ["yengec-smg", "Crabshack VF5", -3974, -4120, "Yengeç araştırma istasyonu: şalteri aç, şifreyle kasayı ve yan binayı aç."],
      ["black-eagle", "M306 keskin tüfek ve ağır tabanca", -2578, 1395, "Konum yaklaşık. Balsero'daki Black Eagle deposu."],
      ["sm69-kule", "SM-69 keskin nişancı tüfeği", -2650, -6055, "Key Lento'daki Badger R&D kulesinin tepesi."],
      ["kalaga-drx", "Patriarch DRX", -2902, 6721, "Konum yaklaşık. Kalaga baraj gölünde batık arabanın yanında; dal."],
      ["tallaloko-bicak", "Tallaloko bıçağı", -1900, 7122, "Konum yaklaşık. Göl kıyısındaki Evergreen kulübesi, kapı kodu 7304."],
      ["low-point", "Low Point Nipper .38 (yalnız Lucia)", -1297, 470, "Little Cuba'da Payday Loans'un üstündeki çatı havalandırmasında."],
      ["kulube-silahlari", "Martha ve Lyle'ın silahları", -3574, 8128, "Outlaw's Cabin şöminesinde bir tabanca; diğeri Martha'nın arabasının bagajında."],
      ["donnie-38", "Donnie'nin H&L .38'i", -2690, -6035, "Konum yaklaşık. Donnie'nin Dinka Blista'sının bagajında."],
      ["monty-altin", "Monty'nin altın tabancası", 489, 1213, "Konum yaklaşık. Vespucci adasındaki havuz basamaklarında, başında timsah var."]
    ],
    // "Özel kıyafet ve şapkalar" türüne eklenenler
    kiyafet: [
      ["jl-sapka", "J ve L beyzbol şapkaları", -4078, 7394, "Yıkık kâğıt fabrikasında masadaki nargileyi kullan, sonra duvar üstündeki soluk bloğa vur ya da tırman."],
      ["vercetti-gomlek", "Tommy Vercetti'nin gömleği", -2650, -6005, "Konum yaklaşık. Key Lento radyo kulesi, yalnız gece (19:00-06:00), birkaç adımlı bulmaca."],
      ["cone-tisort", "Cone Castle tişörtü", -4113, -2450, "Cone Castle'ın yanındaki sarı kamyonun arkası."],
      ["cherry-gomlek", "Cherry Popper dondurmacı gömleği", -4077, -2495, "Dükkânın önündeki minibüsün içi."],
      ["kova-sapka", "Yılan derisi kova şapka", -4381, -4600, "Konum yaklaşık. Wetman Bay'in kuzeyindeki adada avcı kulübesinin kafesinde; tekne gerekir."],
      ["motor-kaski", "Final Chapter motor kaskı", -2019, 3940, "Motorcu sığınağının arkasındaki tezgâhta."],
      ["rusty-anchor", "Rusty Anchor tişörtü ve şapkası", -2246, -5250, "\"Ring the Bell!\" görevinden sonra barda bedava."],
      ["donnie-gozluk", "Donnie'nin pilot gözlüğü", -2650, -6053, "Donnie'nin karavanında banyonun yanındaki rafta, \"Don Gone\" görevinde."],
      ["lento-satis", "Key Lento bahçe satışı kıyafetleri", -2352, -5480, "Konum yaklaşık. Jason'ın evine yakın bahçe satışı: tişört, spor ayakkabı, yuvarlak gözlük."]
    ],
    // Kaçırılabilir olanlar: [nokta adının başı, uyarı]
    kacar: [
      ["Meditation (Jason's House)", "Yalnız Bölüm 1'de yapılır. Kupa için gerekmez."],
      ["Capri polisi", "CPD Moreland 850'yi bölgeden ayrılmadan al."],
      ["Donnie'nin H&L", "Arabayı yok etmeden önce al."],
      ["Monty'nin altın", "Chapter 3'teki fırsatı ya da havuz başındakini almadan geçme."],
      ["Rusty Anchor tişörtü", "Bölüm 1 görevine bağlı."],
      ["Donnie'nin pilot", "Bölüm 1 görevi sırasında al."],
      ["Key Lento bahçe", "Yalnız Bölüm 1'de açık."]
    ],
    // Kaynaktaki ada göre açıklama (baştan eşleşen ilk satır)
    aciklama: [
      ["'97 Penumbra FF", "Paul Walker anısına araç. Vespucci adasındaki villa garajı: yan kapıdan gir, alarmı kapat, kepengi kaldır."],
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
      ["Luchador Mask", "Hamlet'teki arka bahçe güreşinde Gentrifier'ı yen, karavanından al."],
      ["Hollow Earth Cap", "Hotel Sapphire'de kürenin yanında."],
      ["Ghost Ship", "Hayalet gemi hikâyesinin teknesi; dalış takımı burada."],
      ["Kraken", "Dev ahtapot iskeleti ve batık; dalıp tara."],
      ["Kenton’s freighter", "Kenton'un yük gemisi batığı."],
      ["Atlantis ruins", "Su altında Atlantis kalıntıları."],
      ["Moreau Mysteries", "Moreau çevresindeki gizem izlerinden biri."],
      ["Mario Block", "Kâğıt fabrikasında Mario bloğu göndermesi."],
      ["Grayson Ghost Cat", "Hayalet kedinin göründüğü yerlerden biri."],
      ["Hidden Party Cave", "Gizli parti mağarası."],
      ["Wishing Well", "Dilek kuyusu."],
      ["Presidential Bunkers: Sharktooth", "Başkanın sığınağı. Kapı kodu 010317."],
      ["Presidential Bunkers: Big Pine", "Başkan sığınağı izinin Big Pine ayağı; kapak kodu 085355, içinde bedava tank."],
      ["2. Circles of Hell", "Cehennem görevinin kamp alanı."],
      ["Fireworks Under", "Köprü altında havai fişek sürprizi."],
      ["UFO Sighting", "UFO biçimli ev; uzaylı kostümlü köpeği tara."],
      ["Vercetti Gnome", "Vice City'nin Tommy Vercetti'sine gönderme yapan bahçe cücesi."],
      ["Vice City Portal", "2002 portalı bulmacasının trafo merkezlerinden biri."],
      ["Belville Mystery House", "\"Simülasyondayız\" panolu gizemli garaj evi."],
      ["Arthur Morgan's Hat", "Port Gellhorn güneyindeki bahçe satışında birkaç dolar; gündüz git."],
      ["Dexter", "Dexter dizisine gönderme."],
      ["Exploding Beached Whale", "Kıyıya vurmuş balinaya yaklaş; patlar."],
      ["GTA Themes", "Garajda eski GTA müzikleri."],
      ["Classic GTA Keyboard", "Klavyede eski GTA temaları."],
      ["Haunted Marbelle", "Perili otel (Silent Hill göndermesi). Önce kasayı açarsan perili bölüm atlanır."],
      ["Scarface", "Scarface göndermesi; 12:00-14:00 arası git, ödülü bir hafif makineli."],
      ["Domestobot", "Eski robot; gizli ganimet gözü var."],
      ["Prosthetic Leg", "Takma bacak sürprizinin parçası."],
      ["Halloween House", "Cadılar Bayramı evi."],
      ["Bluegrass Radio Mast", "Gizemli radyo direği."],
      ["Skunk Ape: Cottonmouth", "Kocaayak izinin Cottonmouth patikası."],
      ["Giant Crab", "Dev yengeç sırrı: terk edilmiş laboratuvar ve özel silah."],
      ["Abandoned Narco Sub", "Terk edilmiş kaçakçı denizaltısı."],
      ["Bay Viewing Scope", "Körfez dürbünü; bakınca sürpriz."],
      ["Flamingo Garage", "Flamingolu garaj."],
      ["Los Santos on the GPS", "GPS'te Los Santos göndermesi."],
      ["Bird Shrine", "Kuş tapınağı."]
    ]
  }
};

// Nokta dosyasının satırlarına görevleri, silahları, kıyafetleri, açıklamaları ve uyarıları ekler.
export function sirEkle(satirlar, id) {
  const s = SIR[id];
  if (!s) return satirlar;
  const tur = { group: "Activities" };
  const gorevTuru = { ...tur, category: "secret-missions", categoryName: "Secret missions" };
  const silahTuru = { ...tur, category: "unique-weapons", categoryName: "Unique weapons" };
  const kiyafetTuru = { group: "Collectibles", category: "clothing-pickups", categoryName: "Clothing pickups" };
  const gorev = new Map(s.gorevNoktasi.map(([k, ad, not]) => [k, { name: ad, note: not }]));
  const donustur = (x) => {
    const g = gorev.get(x.name);
    if (g) return { ...x, ...gorevTuru, ...g };
    if (x.name.startsWith("Arthur Morgan's Hat")) x = { ...x, ...kiyafetTuru };
    const a = ["easter-eggs", "unique-weapons", "standout-vehicles", "contact-cars", "clothing-pickups"].includes(x.category) && s.aciklama.find(([bas]) => x.name.startsWith(bas));
    if (a) return { ...x, note: a[1] };
    if (x.category === "standout-vehicles") return { ...x, note: 'Nadir araç. Sahiplenmek için çalıp ruhsatlat; "Resim ara" ile bak.' };
    return x;
  };
  const yeni = (l, t) => l.map(([k, ad, x, y, not]) => ({ ...t, key: `sir:${k}`, name: ad, x: String(x), y: String(y), note: not }));
  return satirlar.map(donustur).concat(yeni(s.gorev, gorevTuru), yeni(s.silah, silahTuru), yeni(s.kiyafet, kiyafetTuru)).map(x => {
    const k = s.kacar.find(([bas]) => x.name.startsWith(bas));
    return k ? { ...x, kacar: k[1] } : x;
  });
}
