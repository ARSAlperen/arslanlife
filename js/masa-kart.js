// Masa gecesinin kartları. İki telefonda aynı sıradadır; hiçbir kart geçmişi sormaz.
// tip: soz (yalnız konuş), sec (seç + onunkini tahmin et), gizli (yaz, birlikte aç), kim (kim daha çok), yerine (onun yerine cevapla),
// gorev (gizli görev), hikaye (sırayla cümle), foto, karanlik (telefonlar masaya), cark, kapsul, odul, ozet,
// tur (on hızlı soru), kelime (aynı kelimeyi bul), ciz, yalan (iki hayal bir uydurma), sinema.
// kedi: kartın üstünde Ra ya da Luna laf atar. sabit: sonraki turlarda da aynı kalır. l: tura göre sırayla değişen metinler.
const K = (id, tip, b, ek = {}) => ({ id, tip, b, ...ek });

export const BOLUM = ["Isınma", "Sipariş", "Atölye", "Telefonlar masaya", "Gizem", "Oyun", "Hayal ve 2027", "Kapanış"];

export const DESTE = [
  [
    K("b1", "soz", "Kurallar kısa", { s: "Bu gece eski defterler kapalı. Sevmediğiniz kartta Pas ya da Değiştir. Tek telefondan Sıradaki deyince ikinizde de ilerler. Kadeh kaldırıp başlayın." }),
    K("i1", "sec", "Hangisi?", { s: ["Deniz kenarında tembellik", "Dağda kulübe"] }),
    K("i2", "kim", "Kim daha çok yolda kaybolur?", { kedi: "ra|Ben cevabı biliyorum ama parası mama." }),
    K("i3", "sec", "Hangisi?", { s: ["Gece kuşu olmak", "Sabahın köründe kalkmak"] }),
    K("g1", "gorev", "Gizli görev", { kedi: "luna|Belli etmeyin. Ben ettiririm." }),
    K("i4", "kim", "Kim zombi istilasında daha uzun dayanır?"),
    K("i5", "gizli", "Aklına ilk gelen: şu an masada en komik şey ne?"),
    K("n1", "tur", "Hızlı tur: on soru, düşünmeden"),
    K("n2", "kelime", "Aynı kelimeyi bulun", { l: ["Yaz deyince", "Ra deyince", "Mutluluk deyince", "Cumartesi deyince", "Deniz deyince", "Luna deyince"] }),
    K("i6", "sec", "Hangisi?", { s: ["Sınırsız tatlı", "Sınırsız meze"] }),
    K("i7", "yerine", "Şu an ışınlanabilsen nereye giderdin?"),
    K("i8", "foto", "Poz: en ciddi film afişi", { s: "İkiniz aynı karede. Gülen kaybeder." })
  ],
  [
    K("s1", "gizli", "Onun yerine sipariş: sıradaki içeceği ne olsun?", { s: "Menüye bak, gizlice seç. Açınca seçilen gerçekten söylenecek.", sabit: true, yer: "r" }),
    K("s2", "yerine", "Ömür boyu tek bir yemek yiyecek olsan?"),
    K("s3", "gizli", "Bu mekâna bir isim ver.", { kedi: "ra|Ben olsam adını Mama Sarayı koyardım.", yer: "r" }),
    K("s4", "kim", "Kim menüye en uzun bakar?", { yer: "r" }),
    K("s5", "gizli", "Garsonun gizli hayatı: gizlice kimdir, geceleri ne yapar?", { s: "Masadan gördüğünüz biri için ayrı ayrı uydurun. Kibar olun, duyurmayın.", yer: "r" }),
    K("s6", "gizli", "Onun için tatlı ya da atıştırmalık seç.", { sabit: true, yer: "r" }),
    K("s7", "cark", "Ceza çarkı", { s: "Az önceki garson hikâyesi daha sönük kalan çevirsin.", yer: "r" }),
    K("s8", "sec", "Hangisi?", { s: ["Yemeği sen yap, bulaşık onda", "Yemek onda, bulaşık sende"] }),
    K("g2", "gorev", "Yeni gizli görev")
  ],
  [
    K("a1", "icat", "İcat fabrikası"),
    K("a2", "manset", "Ünlü oldunuz: magazin manşeti"),
    K("a3", "zincir", "Zincir çizim"),
    K("a4", "fiyat", "Gerçekte kaça satıldı?"),
    K("a5", "sifre", "Şifreli mesaj"),
    K("a6", "yakin", "Yakın çekim: bu ne?"),
    K("a7", "artirma", "Açık artırma"),
    K("a8", "sirala", "Onun gözünden sırala")
  ],
  [
    K("t1", "karanlik", "Şu an hayatında küçücük ama seni mutlu eden şey ne?"),
    K("t2", "karanlik", "Para ve zaman sorun olmasa, sıradan bir salı günün nasıl geçerdi?"),
    K("t3", "karanlik", "Benim hangi huyum seni gizlice güldürüyor?"),
    K("t4", "karanlik", "Senin için “iyi bir akşam” tam olarak nasıl bir şey?"),
    K("t5", "karanlik", "Bir günlüğüne kedi olsak Ra ve Luna bize ne öğretirdi?")
  ],
  [
    K("d1", "dedektif", "Dedektif: mutfakta suç var"),
    K("d2", "diz", "Yarım bilgi"),
    K("d3", "agi", "Gizli kelime ağı", { s: "Sana gizli bir kelime düştü. Gece bitmeden ona söyletmeye çalış. Sorarak, anlatarak, kurnazlıkla." })
  ],
  [
    K("o1", "hikaye", "Üç kelimeyle masal", { s: "Sırayla, her seferde en fazla üç kelime. Kahraman masadaki bir eşya olsun. Saçmaladıkça iyi." }),
    K("o2", "kim", "Kim bir adada ilk delirir?"),
    K("o3", "sinema", "Sessiz sinema", { s: "Kelimen yalnız sende. Konuşmadan, alçaktan anlat. Bilince sıra onda." }),
    K("o4", "yerine", "Süper gücün olsa ne seçerdin?"),
    K("o5", "foto", "Poz: ünlü olmuşuz, paparazzi yakaladı"),
    K("o6", "soz", "Ters röportaj", { l: ["Biri 2035'ten gelen dünya yıldızı, öteki muhabir. Üç soru. Sonra yer değiştirin.", "Biri Mars'a yerleşen ilk aşçı, öteki muhabir. Üç soru, sonra yer değiştirin.", "Biri kedilerin seçtiği belediye başkanı, öteki muhabir. Üç soru, sonra yer değiştirin."] }),
    K("p1", "ciz", "Portre: onu 30 saniyede çiz", { l: ["Karşına bak ve parmağınla çiz. Güzel olması yasak değil ama beklenmiyor."] }),
    K("p2", "yalan", "İki hayal, bir uydurma", { s: "İki gerçek hayalini ve bir tane uydurma yaz. O uydurmayı bulacak." }),
    K("g3", "gorev", "Son gizli görev", { kedi: "luna|Bu sefer yakalanan tatlıyı kaptırır." }),
    K("r1", "ra", "Ra telefonu ele geçirdi"),
    K("o7", "gizli", "Masadaki bir eşyayı satacaksın: reklam sloganın ne?"),
    K("o8", "kim", "Kim uzaylılara dünyayı daha iyi anlatır?"),
    K("o9", "cark", "Ceza çarkı", { s: "Portresi daha az benzeyen çevirsin." })
  ],
  [
    K("u1", "ulke", "Sizin ülkeniz hangisi?"),
    K("u2", "evren", "Alternatif evren"),
    K("y1", "gizli", "2027'de birlikte gideceğimiz bir yer yaz.", { sabit: true }),
    K("y2", "gizli", "2027'de birlikte izleyeceğimiz bir film ya da dizi.", { sabit: true }),
    K("y3", "gizli", "2027'de birlikte ilk kez deneyeceğimiz bir şey.", { kedi: "ra|Yeni mama denemek de sayılır.", sabit: true }),
    K("y4", "soz", "Üçünden birini kilitleyin", { s: "Az önceki üç cevaptan biri için ay seçin ve yüksek sesle söz verin." }),
    K("y5", "yerine", "2027'de kendine alacağın saçma ama güzel hediye?"),
    K("y6", "sec", "Hangisi?", { s: ["2027'de bir uzun tatil", "2027'de dört kısa kaçamak"] }),
    K("y7", "kapsul", "Zaman kapsülü", { s: "2027 için üç tahmin yaz. Mühürlenir, 31 Aralık 2027'de açılır." })
  ],
  [
    K("k1", "gizli", "Ona 2027 için tek cümlelik güzel bir dilek yaz.", { sabit: true }),
    K("k2", "foto", "Gecenin son karesi", { s: "Bu sefer poz yok." }),
    K("x1", "sir", "Luna'nın sırrı"),
    K("x2", "fragman", "Gecenin film fragmanı"),
    K("k3", "odul", "Gece sonu ödülleri"),
    K("k4", "ozet", "Gecenin özeti", { kedi: "luna|İyi oynadınız. Şimdi eve, mama vakti." })
  ]
];

// Değiştir: aynı tipten yedek kart. Yedeği olmayan tipte Pas kullanılır.
export const YEDEK = {
  sec: [["Pizza", "Lahmacun"], ["Geleceği görmek", "Akıl okumak"], ["Her yere yürümek", "Her yere bisikletle gitmek"], ["Karlı bir şehir", "Sıcak bir ada"], ["Konserde en önde", "Evde film gecesi"], ["Zengin ama meşgul", "Az parayla bol zaman"], ["Hep şarkı söyleyerek konuşmak", "Hep fısıldamak"], ["Deniz ürünü", "Kebap"], ["Uçabilmek", "Görünmez olmak"], ["Sürpriz yapmak", "Sürpriz almak"], ["Bahçeli küçük ev", "Manzaralı yüksek daire"], ["Hep yaz", "Hep sonbahar"], ["Müziksiz bir yıl", "Filmsiz bir yıl"], ["Kalabalık masa", "İki kişilik masa"], ["Plansız yola çıkmak", "Her şeyi listelemek"], ["Ünlü bir şef", "Ünlü bir şarkıcı"], ["Kahve", "Çay"], ["Karavanla dünya turu", "Gemiyle dünya turu"], ["Zamanı durdurmak", "Işınlanmak"], ["Üç kedi daha", "Bir köpek"], ["Gün doğumu", "Gün batımı"], ["Kendi kafen", "Kendi kitapçın"], ["Masal gibi bir şato", "Uzay istasyonunda oda"], ["Her dili konuşmak", "Her enstrümanı çalmak"], ["Acı", "Ekşi"]].map((s, i) => K(`ys${i}`, "sec", "Hangisi?", { s })),
  kim: ["Kim daha kolay kandırılır?", "Kim karaokede mikrofonu bırakmaz?", "Kim bir hayvanla konuşmaya daha yatkın?", "Kim piyangoyu kazansa daha saçma harcar?", "Kim korku filminde ilk kaçar?", "Kim yabancıyla beş dakikada arkadaş olur?", "Kim yemek yaparken mutfağı savaş alanına çevirir?", "Kim kedilere daha çok yenilir?", "Kim bir yarışma programında daha iyi olur?", "Kim gizli ajan olsa ilk gün yakalanır?", "Kim telefonunu daha saçma yerde unutur?", "Kim pazarlıkta daha iyi?", "Kim yeni bir yemeği önce dener?", "Kim müzik açılınca dayanamaz?", "Kim yön sormamak için yarım saat yürür?", "Kim kamp ateşini yakabilir?", "Kim bir filmde kötü adam olur?", "Kim uyurken daha komik konuşur?", "Kim indirimi görünce kendini kaybeder?", "Kim belediye başkanı olsa daha iyi yönetir?", "Kim asansörde kalsa sakin kalır?", "Kim bir hobiye bir haftada her şeyi alır?", "Kim şaka yaparken kendisi güler?", "Kim tatilde haritayı ters tutar?", "Kim örümceği dışarı çıkarır?", "Kim son lokmayı kapar?"].map((b, i) => K(`yk${i}`, "kim", b)),
  gizli: ["Bize bir çift lakabı tak.", "Ra ve Luna şu an evde ne yapıyor?", "Yan masaya uydurma bir film adı koy.", "Bu gecenin şarkısı ne olsun?", "Bir ülkemiz olsa ilk yasa ne olurdu?", "Onu bir yemeğe benzet ve nedenini yaz.", "Onun bir dizisi olsa adı ne olurdu?", "Masadaki en gizemli eşya hangisi ve sırrı ne?", "İkimizin bir dükkânı olsa ne satardık?", "Luna konuşsa sana ilk ne derdi?", "Bu mekânın gizli menüsünde ne var?", "Onun süper kahraman adı ne?", "Ona uydurma bir meslek ver.", "Birlikte bir rekor kıracak olsak hangisi?", "Evimize bir kural koy.", "Onu bir şehre benzet ve nedenini yaz.", "Bir icat yapacağız: ne işe yarıyor?", "Ra'nın siyasi partisinin sloganı ne?", "Bu yıl mutlaka öğrenmen gereken saçma bir beceri?", "İkimizin filminin afiş yazısı ne olurdu?", "Hesabı ödememek için en yaratıcı bahane?", "Onun gülüşünü bir sese benzet.", "Bir adaya üç şey götüreceğiz: sen neyi alırsın?", "Bize uydurma bir gelenek icat et."].map((b, i) => K(`yg${i}`, "gizli", b)),
  yerine: ["Bir günlüğüne kim olmak isterdin?", "Evde sınırsız tek bir şey olsa ne olsun?", "Bir dili anında öğrensen hangisi?", "Hayalindeki evin olmazsa olmazı?", "Bir sabah ünlü uyansan ne ile ünlü olurdun?", "Bir günlüğüne görünmez olsan ilk ne yaparsın?", "Bir müzeye senden bir eşya konacak: hangisi?", "Bedava bir uçak bileti: nereye?", "Bir yıl boyunca tek bir şarkı: hangisi?", "Kendi adına bir yemek çıkacak: içinde ne var?", "Zengin olunca yapacağın ilk gereksiz şey?", "Bir hayvana dönüşsen hangisi?", "Hayatın bir oyun olsa hangi hile kodunu isterdin?", "Bir odayı istediğin gibi döşe: ne odası?", "Bir ünlüyle akşam yemeği: kim?", "Bir mevsimi silebilsen hangisi?", "Bir ustayla bir ay çalışsan ne öğrenirdin?", "Sana bir tema müziği: ne çalsın?", "Sabah uyanınca hazır olsun istediğin şey?"].map((b, i) => K(`yy${i}`, "yerine", b)),
  karanlik: ["Seni şu sıralar en çok ne heyecanlandırıyor?", "Benden daha çok duymak istediğin bir cümle var mı?", "Yaşlanınca nasıl bir ikili olacağız?", "Bir yıl izin versek sana, neyle uğraşırdın?", "Birlikte yapınca en çok güldüğümüz şey hangisi olabilir: yenisini uyduralım.", "Seni en çok ne rahatlatır, ben bunu nasıl yapabilirim?", "Birlikte öğrenmek istediğin bir şey ne?", "Benimle hayal ettiğin sakin bir sabah nasıl?", "Bu aralar kafanı en çok ne kurcalasın istemezsin?", "Sence biz en iyi hangi konuda takımız?", "Beş yıl sonra evde hangi ses duyulsun?", "Seni şaşırtmak istesem nasıl yapmalıyım?", "Küçük bir ritüelimiz olsa ne olsun?", "Cesaretin yüzde yüz olsa neye başlardın?", "Senin için lüks ne demek?", "Hangi konuda daha çok gülmek istersin?", "Bir cümleyle: yanımda nasıl hissetmek istiyorsun?"].map((b, i) => K(`yt${i}`, "karanlik", b)),
  foto: ["Poz: 1980'lerin albüm kapağı", "Poz: ikiniz de şaşırmış gibi", "Poz: birbirinizi taklit edin", "Poz: kraliyet portresi", "Poz: spor dergisi kapağı", "Poz: dedektif ikili", "Poz: reklam filmi, ürün bardak", "Poz: ilk kez uzaylı görmüş gibi", "Poz: ciddi iş ortakları", "Poz: korku filmi afişi", "Poz: tatil broşürü", "Poz: aynı mimik"].map((b, i) => K(`yf${i}`, "foto", b)),
  soz: [
    K("yz0", "soz", "Telepati", { s: "Üç deyince ikiniz aynı anda bir meyve söyleyin. Sonra bir renk, sonra bir şehir. Tutana kadar." }),
    K("yz1", "soz", "Aksan turu", { s: "Siparişi ya da hesabı uydurma bir aksanla konuşun. İlk gülen kaybeder." }),
    K("yz2", "soz", "Bakışma", { s: "Gözünü kırpan ya da gülen kaybeder. En iyi üçte iki." }),
    K("yz3", "soz", "Yasak kelime", { s: "Beş dakika boyunca “evet” ve “hayır” demek yasak." }),
    K("yz4", "soz", "Sırayla say", { s: "Konuşmadan anlaşmadan, sırayla değil rastgele 1'den 10'a sayın. Aynı anda söylerseniz baştan." }),
    K("yz5", "soz", "Ayna oyunu", { s: "Bir dakika: sen hareket et, o aynan olsun. Sonra tersi." }),
    K("yz6", "soz", "Satış konuşması", { s: "Masadaki peçeteyi ona 30 saniyede sat. Sonra o sana tuzluğu satsın." }),
    K("yz7", "soz", "Şarkıyı mırıldan", { s: "Sözsüz mırıldan, o bilsin. Üçer şarkı." }),
    K("yz8", "soz", "Sorularla konuş", { s: "İki dakika boyunca yalnız soru cümlesi. İlk düz cümle kuran kaybeder." }),
    K("yz9", "soz", "Alfabe sohbeti", { s: "Her cümle sıradaki harfle başlasın. Takılan kaybeder." })
  ]
};

// Sıkıldık: tempoyu yükselten kısa kartlar.
export const HIZLI = [...YEDEK.soz, K("h1", "cark", "Hızlı çark", { s: "Kim sıkıldım dediyse o çevirsin." }), ...YEDEK.kim.slice(4), ...YEDEK.foto.slice(1)];

export const GOREV = [
  "Bir cümlede doğal biçimde “kesinlikle” de. İki kez başarırsan tam puan.",
  "Konuşurken fark ettirmeden üç kez burnuna dokun.",
  "Ona bir hayvanın adıyla seslen, itiraz ederse hiçbir şey olmamış gibi davran.",
  "Sohbete “bilim insanları buna bir şey diyor” cümlesini sok.",
  "Onun söylediği son üç kelimeyi düşünceli düşünceli tekrar et. İki kez.",
  "Masadaki bir eşyayı fark ettirmeden onun önüne taşı.",
  "Bir şarkıdan bir dizeyi normal cümle gibi söyle.",
  "Ona hiç beklemediği bir iltifat et ve hemen konuyu değiştir.",
  "Kadeh kaldırmak için saçma bir neden bul.",
  "Bir cümleyi haber spikeri gibi bitir.",
  "Bir dakika boyunca her cümlene onun adıyla başla.",
  "Onu kendi fikrinin senin fikrin olduğuna ikna etmeye çalış.",
  "Ona fark ettirmeden bir şeyi iki kez aynı şekilde taklit et.",
  "“Bence bu çok sanatsal” cümlesini alakasız bir şeye söyle.",
  "Sohbette bir kez “müdürüm” de.",
  "Onu bir konuda “haklısın” demeye zorlamadan getir.",
  "Bardağını her kaldırdığında onunkiyle aynı anda bırakmaya çalış, beş kez.",
  "Uydurma bir atasözünü gerçekmiş gibi kullan."
];

export const CEZA = ["Onu taklit et, 20 saniye", "Tatlıyı o seçer", "Bir sonraki hesabı komik bir sesle iste", "Ona üç iltifat et, biri uydurma olmasın", "Masadaki bir eşyayla reklam çek", "Dönüşte şarkıyı o seçer", "Yarın kahveyi sen yaparsın", "10 saniyelik zafer dansı yaptır: ona"];

export const ODUL = ["Gecenin komiği", "En kötü yalancı", "En yaratıcı kafa", "En güzel poz"];

export const LAF = {
  uyum: ["Aynı cevap. Korkutucu.", "Tutturdunuz, bravo."],
  ayri: ["Hiç tutmadı. Konuşacak konu çıktı.", "İki ayrı gezegen."]
};

// Hızlı tur: her turda sıradaki on çift.
export const TUR = [["Tatlı", "Tuzlu"], ["Sabah", "Gece"], ["Deniz", "Havuz"], ["Film", "Dizi"], ["Şehir", "Köy"], ["Sıcak", "Soğuk"], ["Plan", "Sürpriz"], ["Evde", "Dışarıda"], ["Kedi videosu", "Yemek videosu"], ["Uçak", "Tren"],
  ["Mantı", "Pizza"], ["Ayakkabı", "Terlik"], ["Konuşmak", "Mesaj"], ["Dağ", "Göl"], ["Komedi", "Gerilim"], ["Balkon", "Koltuk"], ["Erken gitmek", "Son dakika"], ["Dondurma", "Waffle"], ["Müze", "Park"], ["Yağmur", "Kar"],
  ["Ekmek arası", "Tabakta"], ["Pencere kenarı", "Koridor"], ["Sessizlik", "Müzik"], ["Kitap", "Podcast"], ["Lunapark", "Akvaryum"], ["Yürüyüş", "Bisiklet"], ["Çorba", "Salata"], ["Karavan", "Otel"], ["Gün batımı", "Yıldızlar"], ["Hediye", "Deneyim"]];
export const SINEMA = ["penguen", "diş fırçası", "kaykay yapan dede", "tost makinesi", "astronot", "balon balığı", "trafik polisi", "buzlu yolda yürümek", "karaoke", "robot süpürge", "dev lahmacun", "şemsiye ters dönmesi", "kedi yıkamak", "ip atlayan kanguru", "asansör", "sihirbaz", "çay demlemek", "dalgıç", "orkestra şefi", "çadır kurmak"];
