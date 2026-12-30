// Günlük oyunların soruları. Sıra tarihten hesaplanır, havuz bitmeden aynı soru gelmez.
// Telepati: iki seçenekli sorular.
export const TELEPATI = `Dağ evi|Deniz kenarı
Kahvaltıda menemen|Kahvaltıda pankek
Erken kalkmak|Geç yatmak
Geçmişe gitmek|Geleceğe gitmek
Uçabilmek|Görünmez olmak
Çay|Kahve
Yağmurlu gün|Karlı gün
Evde film|Sinemada film
Sürpriz parti|Baş başa akşam yemeği
Arabayla uzun yol|Trenle uzun yol
Konuşan kedi|Yemek yapan robot
Baklava|Dondurma
Kalabalık bayram sofrası|Sessiz tatil sabahı
Japonya|İtalya
Kitabı okumak|Filmini izlemek
Kampta çadır|Lüks otel
Bir ay telefonsuz|Bir ay tatlısız
Her dili konuşmak|Her çalgıyı çalmak
Mantı|İskender
Hamak|Bisiklet
Gün doğumu|Gün batımı
Yaz tatili|Kış tatili
Mesaj atmak|Aramak
Bulaşık yıkamak|Çamaşır asmak
Komedi|Gerilim
Pazar kahvaltısı dışarıda|Pazar kahvaltısı yatakta
Balkonlu küçük ev|Bahçeli uzak ev
Uzayda bir gün|Okyanus dibinde bir gün
Sır saklamak|Dedikodu dinlemek
Müzeye gitmek|Lunaparka gitmek
Tatlı krizi|Tuzlu krizi
Plan yapmak|Akışına bırakmak
Hediye almak|Hediye vermek
Eski fotoğraflara bakmak|Yeni fotoğraf çekmek
Patates kızartması|Çiğ köfte
Evcil penguen|Evcil koala
Aynı filmi on kez izlemek|Her gün yeni film izlemek
Dansa kalkmak|Masada alkış tutmak
Yolda kaybolmak|Kuyrukta beklemek
Luna'nın bir günü|Ra'nın bir günü
Karadeniz yaylası|Ege kasabası
Yemeği yapmak|Sofrayı toplamak
Kar topu|Kumdan kale
Çikolatalı|Meyveli
Bir ünlüyle akşam yemeği|Bir bilim insanıyla kahve
Yıldızları izlemek|Şömineyi izlemek
Kutu oyunu|Yürüyüş
Simit|Poğaça
Klima|Vantilatör
Zihin okumak|Zamanı durdurmak
Uzun duş|Hızlı duş
Alışveriş listesiyle markete|Canın ne çekerse
Kavgadan sonra önce konuşan|Kavgadan sonra önce sarılan
Tek başına bir saat|Birlikte bir saat
Lahmacun|Pizza
Gemi yolculuğu|Balon turu
Şarkıyı bağıra bağıra söylemek|Şarkıyı içinden söylemek
Korku filmi|Romantik film
Yastık savaşı|Gıdıklama savaşı
Çok sıcak|Çok soğuk
Köy düğünü|Kır düğünü
Akşam yürüyüşü|Akşam şekerlemesi
Bir kedi daha|Bir köpek
İlk gün heyecanı|Yıllar sonra huzur
Eski mahalle|Yeni şehir
Tek büyük hediye|On küçük hediye
Turşu|Reçel
Saklambaç|Körebe
Rüyanı hatırlamak|Rüyanı seçebilmek
Kendi filminin yönetmeni|Kendi filminin başrolü`.split("\n").map(s => s.split("|"));

// Sonradan eklenen Telepati soruları (30 Aralık 2026): önce bunlar sorulur.
export const TELEPATI_YENI = `Sabah duşu|Akşam duşu
Tatlıyla bitirmek|Çorbayla başlamak
Lahmacun|Pide
Sucuklu yumurta|Ballı kaymak
Ayran|Şalgam
Türk kahvesi|Filtre kahve
Limonata|Buzlu çay
Acılı|Acısız
Sütlaç|Künefe
Çiğ köfte|Midye dolma
Ev yemeği|Dışarıdan sipariş
Yemeği sen yap|Sofrayı sen kur
Patates kızartması|Fırında patates
Karpuz|Kavun
Sushi|Burger
Makarna|Pilav
Zeytinyağlı|Etli yemek
Mangal|Balık sofrası
Sıcak çikolata|Salep
Kestane|Mısır
Tuzlu atıştırmalık|Tatlı atıştırmalık
Pazara gitmek|Markete gitmek
Kapadokya|Kaş
Karadeniz yaylası|Ege koyu
Paris|Prag
New York|Tokyo
İzlanda|Maldivler
Uçakla hızlıca|Gemiyle ağır ağır
Plansız gezi|Saat saat plan
Müze gezmek|Sokak sokak dolaşmak
Tek uzun tatil|Dört kısa kaçamak
Karavan|Tekne
Pencere kenarı|Koridor
Dağa tırmanmak|Denize dalmak
Şehir ışıkları|Yıldızlı gökyüzü
Safari|Kuzey ışıkları
Gemi turu|Tren turu
Eski şehir|Geleceğin şehri
Yolda müzik|Yolda sohbet
Hediyelik eşya|Bol fotoğraf
Sisli orman|Güneşli çayır
İlkbahar|Sonbahar
Şömine başı|Balkon serinliği
Battaniye altında|Parkta yürüyüş
Kar topu savaşı|Su savaşı
Yağmurda yürümek|Camdan yağmur izlemek
Dizi maratonu|Oyun gecesi
Tavla|Okey
Kart oyunu|Kutu oyunu
Yapboz|Lego
Karaoke|Dans
Konser|Tiyatro
Lunapark|Akvaryum
Korku evi|Hız treni
Belgesel|Animasyon
Bilim kurgu|Fantastik
Polisiye|Romantik
Altyazılı|Dublajlı
Sonunu bilmek|Sürprize kalmak
Pop|Rock
Sabah sporu|Akşam sporu
Yüzmek|Koşmak
Kayak|Sörf
Resim yapmak|Seramik yapmak
Fotoğraf çekmek|Video çekmek
Roman|Çizgi roman
Podcast|Müzik
Online alışveriş|Mağazada denemek
Işınlanmak|Zamanı durdurmak
Akıl okumak|Geleceği görmek
Hayvanlarla konuşmak|Bitkileri konuşturmak
Hiç uyumadan dinç olmak|Hiç yemeden tok olmak
Çok zengin olmak|Çok ünlü olmak
Ejderha beslemek|Tek boynuzlu ata binmek
Korsan olmak|Astronot olmak
Dedektif olmak|Sihirbaz olmak
Görünmez pelerin|Uçan halı
Orta Çağ'da bir hafta|2200 yılında bir hafta
Robot yardımcı|Uçan araba
Ay'da piknik|Mars'ta yürüyüş
Issız ada|Buz sarayı
Her şeyi hatırlamak|İstediğini unutabilmek
Devasa kedi|Cep boyu fil
Süper güç|Sınırsız para
Luna'yla kestirmek|Ra'yla oyun oynamak
Kedi mırlaması|Kuş cıvıltısı
Kediye kostüm|Kediye yeni oyuncak
Koltukta kedi|Kucakta kedi
Temizlik yapmak|Yemek yapmak
Ütü|Cam silmek
Çöpü çıkarmak|Tuvalet temizlemek
Sade dekorasyon|Renkli dekorasyon
Loş ışık|Aydınlık oda
Büyük mutfak|Büyük salon
Teras|Kış bahçesi
Müstakil ev|Yüksek kattan manzara
Saksıda çiçek|Mutfakta baharat
Erken gitmek|Tam vaktinde varmak
Liste yapmak|Akışına bırakmak
Hemen konuşmak|Biraz bekleyip konuşmak
Sürpriz hediye|İstenen hediye
El yazısı not|Uzun sesli mesaj
Çiçek almak|Tatlı getirmek
Kalabalık buluşma|İki kişilik akşam
Ev sahibi olmak|Misafir olmak
Evde kalmak|Dışarı çıkmak
Para biriktirmek|Deneyime harcamak
Telefonu sessize almak|Her aramayı açmak
Sabah neşesi|Gece sohbeti
Hazırlıklı olmak|Doğaçlama yapmak
Haritaya bakmak|Birine sormak
Yorganın altı|Yorganın dışı
Sıcak havada uyumak|Buz gibi odada uyumak
Sert yastık|Yumuşak yastık
Pijama günü|Şık giyinip çıkmak
Spor ayakkabı|Bot
Kapüşonlu|Gömlek
Güneş gözlüğü|Şapka
Mum kokusu|Taze kahve kokusu
Deniz sesi|Yağmur sesi
Mavi|Yeşil
Gümüş|Altın
Kâğıt kitap|E-kitap
Ajandaya yazmak|Telefona not almak
Alarmı ertelemek|İlk çalışta kalkmak
Asansör|Merdiven
Bisikletle gezmek|Yürüyerek gezmek
Araba kullanmak|Yan koltukta DJ olmak
Kamp ateşi|Havuz başı
Piknik|Restoran
Sokak lezzeti|Şık akşam yemeği
Festival|Sakin köy
Yılbaşını evde geçirmek|Yılbaşını meydanda geçirmek`.split("\n").map(s => s.split("|"));

// Emoji bilmecesi: emoji | tür | cevaplar (ilk yazılan gösterilir, ötekiler de doğru sayılır)
export const EMOJI = `🚢🧊💔|Film|Titanik,Titanic
🦁👑|Film|Aslan Kral
🐠🔍|Film|Kayıp Balık Nemo,Nemo
👻🚫🔫|Film|Hayalet Avcıları
🕷️👦|Film|Örümcek Adam
🧙‍♂️💍🌋|Film|Yüzüklerin Efendisi
🦖🏝️🧬|Film|Jurassic Park
🏠1️⃣👦🎄|Film|Evde Tek Başına
🐀👨‍🍳🍲|Film|Ratatuy,Ratatouille
🎈🏠👴|Film|Yukarı Bak
❄️👸⛄|Film|Karlar Ülkesi
🤖🌱🚀|Film|Wall-E,Walle,Wall E
🧞‍♂️🪔🐒|Film|Alaaddin,Aladdin,Alaaddin'in Sihirli Lambası
🦇🌃🚗|Film|Batman,Yarasa Adam
🧸🤠🚀|Film|Oyuncak Hikayesi
🟢👹🫏👸|Film|Şrek,Shrek
🧑‍🚀🌽🕳️|Film|Yıldızlararası,Interstellar
💊🕶️💻|Film|Matrix,Matriks
🚗⚡⏰|Film|Geleceğe Dönüş
🥋🐼|Film|Kung Fu Panda
🏴‍☠️🌊💀|Film|Karayip Korsanları
🌌⚔️👽|Film|Yıldız Savaşları,Star Wars
🐺👧🧺|Masal|Kırmızı Başlıklı Kız
👠🎃🕛|Masal|Külkedisi,Sindirella
🍎👸7️⃣|Masal|Pamuk Prenses,Pamuk Prenses ve Yedi Cüceler
🐜🎻❄️|Masal|Ağustos Böceği ile Karınca,Ağustos Böceği ve Karınca,Karınca ile Ağustos Böceği
🐢🏁🐇|Masal|Tavşan ile Kaplumbağa,Kaplumbağa ile Tavşan,Tavşan ve Kaplumbağa
🤥👃🪵|Masal|Pinokyo
👦🫘☁️🧌|Masal|Jack ve Fasulye Sırığı,Fasulye Sırığı
🐷🐷🐷🏠💨|Masal|Üç Küçük Domuzcuk,Üç Domuzcuk
🦆➡️🦢|Masal|Çirkin Ördek Yavrusu
👑🚫👕|Masal|Kral Çıplak,İmparatorun Yeni Giysileri
😴👸🪡|Masal|Uyuyan Güzel
🤴🌹🦊🪐|Kitap|Küçük Prens
⚓🐋😡|Kitap|Moby Dick
👨‍🦳🎣🌊🐟|Kitap|Yaşlı Adam ve Deniz,İhtiyar Balıkçı ve Deniz
🌍8️⃣0️⃣📅|Kitap|80 Günde Devrialem,Seksen Günde Devrialem
🐖👑🚜|Kitap|Hayvan Çiftliği
🐰🕳️👧🎩|Kitap|Alice Harikalar Diyarında
👨‍⚖️🔨😰🪓|Kitap|Suç ve Ceza
🕵️‍♂️🎻🔎🇬🇧|Kitap|Sherlock Holmes
🏝️👣🧔|Kitap|Robinson Crusoe,Robinson
⚡👓🧹|Kitap|Harry Potter
💧💧➡️🌊|Atasözü|Damlaya damlaya göl olur
🐦🐦1️⃣🪨|Deyim|Bir taşla iki kuş,Bir taşla iki kuş vurmak
👄🔥🥛➡️💨🍶|Atasözü|Sütten ağzı yanan yoğurdu üfleyerek yer
🍎🌳⬇️📏|Atasözü|Armut dibine düşer
🐓🐓❌🌅|Atasözü|Horozu çok olan köyün sabahı geç olur
👁️👁️🚪❌❤️|Atasözü|Gözden ırak olan gönülden de ırak olur,Gözden ırak gönülden ırak
🪵🔥💨❌|Atasözü|Ateş olmayan yerden duman çıkmaz
🐕🗣️❌🦷|Atasözü|Havlayan köpek ısırmaz,Havlayan it ısırmaz
☕4️⃣0️⃣📅|Atasözü|Bir fincan kahvenin kırk yıl hatırı vardır,Bir kahvenin kırk yıl hatırı vardır
✋1️⃣👏❌|Atasözü|Bir elin nesi var iki elin sesi var
🐍😊🗣️🕳️|Atasözü|Tatlı dil yılanı deliğinden çıkarır
🌳👦↩️|Atasözü|Ağaç yaşken eğilir
🐔📅✅🪿🔜|Atasözü|Bugünkü tavuk yarınki kazdan iyidir
🐟🧠🤢|Atasözü|Balık baştan kokar
🌙🛏️😴🐑|Deyim|Koyun saymak
🐴👀❌🦷🎁|Atasözü|Bahşiş atın dişine bakılmaz
👂🐘|Deyim|Kulak kabartmak,Kulak vermek
🕯️🌗🔚|Deyim|Mum gibi erimek
🎈🏜️🌄🪨|Yer|Kapadokya
⚪🏊♨️|Yer|Pamukkale
🗼🥐🇫🇷|Yer|Eyfel Kulesi,Paris
🐴🪵🏛️⚔️|Yer|Truva,Çanakkale
🗽🍎🌆|Yer|New York
🐪🔺☀️|Yer|Mısır,Piramitler,Giza
🐱🏙️🌉🕌|Yer|İstanbul
🍕🛶🎭|Yer|Venedik
🧱🐉📏|Yer|Çin Seddi
🥔🔥🧀🌽|Yemek|Kumpir
🍆🥩😵|Yemek|İmam Bayıldı,Karnıyarık`.split("\n").map(s => { const [e, tur, c] = s.split("|"); return { e, tur, cevap: c.split(",") }; });

// Beş harfli kelimeler
export const KELIME = "KALEM DENİZ BAHAR ÇİÇEK SABAH GÜNEŞ YILDIZ BULUT ORMAN TAVUK BALIK KİTAP DEFTER MASAL ŞEKER KAHVE LİMON KİRAZ ARMUT ÇİLEK KAVUN BİBER SOĞAN SEPET ÇORAP CEKET ŞAPKA BİLEK DİRSEK PARMAK TIRNAK KULAK DUDAK YANAK KAZAK KUZEN TEYZE KOMŞU MİSAFİR DOLAP SEHPA KOLTUK PERDE HALKA KİLİM YORGAN ÇARŞAF TABAK KAŞIK ÇATAL BIÇAK BARDAK TENCERE FIRIN OCAK SOFRA EKMEK SİMİT BÖREK MANTI PİLAV ÇORBA DOLMA SARMA KEBAP HELVA LOKUM REÇEL TURŞU PEYNİR ZEYTİN YOĞURT AYRAN ŞERBET KASAP MANAV PAZAR MARKET BAKKAL SOKAK CADDE KÖPRÜ TÜNEL LİMAN GEMİCİ KAPTAN YOLCU BİLET VALİZ OTOBÜS TAKSİ UÇURTMA BALON OYUNCAK KUKLA SİHİR PALTO ATKI KEMER DÜĞME CÜZDAN ÇANTA GÖZLÜK SAATÇİ ALTIN GÜMÜŞ BAKIR DEMİR TOPRAK ÇAMUR KAYALIK MEŞALE FENER LAMBA AYNACI TARAK SABUN HAVLU SÜNGER KOVA MUSLUK BORULAR KÜREK TIRMIK ÇEKİÇ TESTERE VİDALAR ANAHTAR KİLİT KAPICI PENCERE BALKON TERAS ÇATI MERDİVEN ASANSÖR BODRUM GARAJ BAHÇE ÇİMEN YAPRAK DALGA KUMSAL ADALAR TEPE VADİ NEHİR IRMAK ŞELALE GÖLET BUZUL KARGA SERÇE KARTAL ŞAHİN BAYKUŞ PAPAĞAN MARTI TİLKİ ASLAN KAPLAN ZÜRAFA FİLLER MAYMUN GEYİK CEYLAN TAVŞAN SİNCAP KİRPİ YILAN KURBAĞA ÖRÜMCEK KELEBEK BÖCEK KARINCA BÜLBÜL HOROZ ÖRDEK KUZU KOYUN İNEKLER DAVUL ZURNA KEMAN GİTAR PİYANO ŞARKI TÜRKÜ BESTE KORO DÜĞÜN NİŞAN BAYRAM HEDİYE SÜRPRİZ KUTLAMA NEŞE MUTLU HUZUR SEVGİ ÖZLEM UMUT HAYAL RÜYA UYKU YASTIK GECELİK AKŞAM ÖĞLEN BUGÜN YARIN HAFTA MEVSİM KASIM ARALIK NİSAN MAYIS EYLÜL TEMMUZ HAZAN KIŞLIK YAĞMUR KARLI RÜZGAR FIRTINA ŞİMŞEK GÖKÇE MAVİ BEYAZ SİYAH PEMBE KIRMIZI YEŞİL TURUNCU ROMAN ŞİİR HİKAYE GAZETE DERGİ SİNEMA TİYATRO SAHNE PERON HAVUZ SPORCU KOŞUCU FUTBOL PİLATES HAKEM KUPA MADALYA ZAFER ŞANS TARİH COĞRAFYA PLANET UZAYLI ROKET MOTOR PEDAL TEKER DİREK LEVHA HARİTA PUSULA ÇADIR KAMPÇI ATEŞ DUMAN KÖMÜR ODUN NAZAR BONCUK KOLYE KÜPE YÜZÜK SAKIZ GOFRET KURABİYE KAYMAK HURMA İNCİR KAYISI ERİK  ANANAS FINDIK FISTIK CEVİZ BADEM MISIR BUĞDAY PİRİNÇ NOHUT FASULYE HAVUÇ ISPANAK LAHANA PIRASA KEREVİZ KABAK MARUL NANE TUZLUK SİRKE SALÇA BAHARAT TARÇIN VANİLYA KAKAO".split(" ").filter(k => [...k].length === 5);

// Çizilecek şeyler: elle çizmesi mümkün, tahmini eğlenceli
export const CIZIM = "kaplumbağa,kardan adam,uçurtma,denizatı,çaydanlık,dondurma,helikopter,palyaço,yel değirmeni,penguen,gitar,şemsiye,ahtapot,lunapark,bisiklet,korsan,uyuyan kedi,dinozor,asansör,merdiven,saksı,ayıcık,denizaltı,roket,robot,balina,mumya,hamburger,simit,gözlük,trafik ışığı,ambulans,çadır,örümcek ağı,kelebek,zürafa,deniz feneri,yanardağ,baykuş,kaktüs,pilates topu,salıncak,dürbün,sırt çantası,çamaşır makinesi,salyangoz,balerin,dalgıç,paraşüt,sihirbaz,davul,ıstakoz,taç,köpekbalığı,vapur,Galata Kulesi,nazar boncuğu,Türk kahvesi,lahmacun,börek,terlik,fil,kirpi,yılan,ejderha,hazine sandığı,kale,kumbara,kürek,kızak,şelale,gökkuşağı,uzaylı,tost makinesi,ütü,süpürge,diş fırçası,tavşan,kanguru,piyano".split(",");
