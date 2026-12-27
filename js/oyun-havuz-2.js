// Yeni oyunların soruları. Sıra tarihten hesaplanır, havuz bitmeden aynı soru gelmez.
const bol = (s) => s.trim().split("\n").map(x => x.split("|"));
// Kaç tane: soru | cevap | birim
export const KAC = bol(`Bir satranç tahtasında kaç kare var?|64|kare
İnsan vücudunda kaç kemik var? (yetişkin)|206|kemik
Türkiye'nin kaç ili var?|81|il
Piyanoda kaç tuş var?|88|tuş
Maraton kaç kilometre?|42|km
Ağrı Dağı kaç metre?|5137|metre
Everest kaç metre?|8849|metre
İstanbul'un fethi hangi yıl?|1453|yıl
Eyfel Kulesi kaç metre? (antenle)|330|metre
Ay'a ilk ayak basıldığında yıl kaçtı?|1969|yıl
Ay Dünya'ya ortalama kaç kilometre uzakta?|384400|km
Van Gölü'nün yüzölçümü kaç kilometrekare?|3713|km²
Kızılırmak kaç kilometre?|1355|km
Bir okey takımında kaç taş var?|106|taş
Bir iskambil destesinde joker hariç kaç kâğıt var?|52|kâğıt
Tavlada toplam kaç pul var?|30|pul
Bir futbol maçında sahada toplam kaç oyuncu olur?|22|oyuncu
Türk alfabesinde kaç harf var?|29|harf
Bir günde kaç dakika var?|1440|dakika
Bir haftada kaç saat var?|168|saat
Yetişkin bir insanın kaç dişi olur? (yirmilikler dahil)|32|diş
Yetişkin bir kedinin kaç dişi olur?|30|diş
Bir kedinin her kulağında kaç kas var?|32|kas
Altının erime noktası kaç derece?|1064|°C
Güneş sistemindeki gezegen sayısı?|8|gezegen
Işık saniyede kaç bin kilometre gider?|300|bin km
Ses havada saniyede kaç metre gider?|343|metre
Bir uçağın normal uçuş yüksekliği kaç bin metre?|11|bin metre
15 Temmuz Şehitler Köprüsü hangi yıl açıldı?|1973|yıl
Avrasya Tüneli hangi yıl açıldı?|2016|yıl
Galata Kulesi kaç metre?|67|metre
Ayasofya'nın yapımı hangi yıl bitti?|537|yıl
Atatürk Samsun'a hangi yıl çıktı?|1919|yıl
Titanik hangi yıl battı?|1912|yıl
Telefon hangi yıl icat edildi?|1876|yıl
İlk iPhone hangi yıl tanıtıldı?|2007|yıl
Bir ahtapotun kaç kalbi var?|3|kalp
Bir arının kaç gözü var?|5|göz
Bir örümceğin kaç bacağı var?|8|bacak
Zürafanın boynunda kaç omur var?|7|omur
Bir olimpiyat havuzu kaç metre?|50|metre
Basketbol potası yerden kaç santim yüksekte?|305|cm
Voleybolda sahada bir takım kaç kişi?|6|kişi
Bir basketbol topu en az kaç santim çevrelidir? (erkekler)|75|cm
Türkiye'nin en uzun kara sınırı Suriye ile. Kaç kilometre?|911|km
Türkiye'nin yüzölçümü kaç bin kilometrekare?|783|bin km²
Dünyanın çevresi ekvatorda kaç kilometre?|40075|km
Mariana Çukuru yaklaşık kaç metre derin?|10935|metre
Uludağ kaç metre?|2543|metre
Erciyes kaç metre?|3917|metre
Tuz Gölü ülkenin kaçıncı büyük gölü?|2|. sıra
Beethoven kaç senfoni yazdı?|9|senfoni
Bir gitarda genelde kaç tel olur?|6|tel
Bir bağlamada genelde kaç tel olur?|7|tel
Van Gogh kaç yaşında öldü?|37|yaş
Mona Lisa'nın yüksekliği kaç santim?|77|cm
Bir litre su kaç gram?|1000|gram
Bir su molekülünde kaç atom var?|3|atom
Demirin simgesi Fe. Atom numarası kaç?|26|numara
Titanik filmi kaç Oscar aldı?|11|Oscar
İlk Yüzüklerin Efendisi filmi hangi yıl çıktı?|2001|yıl
Friends dizisi kaç sezon sürdü?|10|sezon
Breaking Bad kaç bölüm?|62|bölüm
İlk PlayStation Japonya'da hangi yıl çıktı?|1994|yıl
Şampiyonlar Ligi'ni en çok kazanan takım Real Madrid. İlk kupası hangi yıldı?|1956|yıl
Galatasaray UEFA Kupası'nı hangi yıl kazandı?|2000|yıl
Bir tenis filesinin ortası kaç santim?|91|cm
Orta boy bir yumurta yaklaşık kaç kalori?|70|kalori
Bir muz yaklaşık kaç kalori?|105|kalori
Bir çay kaşığı şeker yaklaşık kaç gram?|4|gram
Bir insanın kalbi günde yaklaşık kaç bin kez atar?|100|bin
İstanbul ile Ankara arası karayoluyla yaklaşık kaç kilometre?|450|km
İstanbul ile Tokyo arası kuş uçuşu yaklaşık kaç kilometre?|8960|km
Kapalıçarşı'da yaklaşık kaç dükkân var?|4000|dükkân
Pisa Kulesi yaklaşık kaç metre?|56|metre`);
// İğne: ad | enlem | boylam
export const YER_TR = bol(`Peri bacaları, Göreme|38.64|34.83
Pamukkale travertenleri|37.92|29.12
Nemrut Dağı heykelleri|37.98|38.74
Sümela Manastırı|40.69|39.66
Efes|37.94|27.34
Ani harabeleri|40.51|43.57
Göbeklitepe|37.22|38.92
Ölüdeniz|36.55|29.12
Uzungöl|40.62|40.29
Safranbolu|41.25|32.69
Tuz Gölü|38.75|33.40
Akdamar Adası|38.34|43.04
Truva|39.96|26.24
Ayder Yaylası|40.95|41.10
Assos|39.49|26.34
İshak Paşa Sarayı|39.52|44.13
Hattuşa, Boğazkale|40.02|34.62
Çatalhöyük|37.67|32.83
Alanya Kalesi|36.53|31.99
Datça|36.73|27.69
Kaş|36.20|29.64
Selimiye Camii, Edirne|41.68|26.56
Mevlana Müzesi, Konya|37.87|32.50
Anıtkabir|39.93|32.84
Abant Gölü|40.61|31.28
Ordu Boztepe|40.99|37.86
Zeugma Müzesi, Gaziantep|37.08|37.39
Mardin eski şehir|37.31|40.74
Hasankeyf|37.71|41.41
Erciyes Dağı|38.53|35.45
Bozcaada|39.83|26.07
Gökçeada|40.16|25.84
Amasra|41.75|32.39
Sinop|42.03|35.15
Artvin|41.18|41.82
Harran|36.86|39.03
Kız Kulesi|41.02|29.00
Cunda Adası|39.36|26.65
Köyceğiz Gölü|36.92|28.67
Palandöken|39.83|41.28
Çıldır Gölü|41.05|43.23
Aspendos|36.94|31.17
Anamur Burnu|36.02|32.80
Munzur Vadisi|39.30|39.30
Bandırma Vapuru, Samsun|41.29|36.34`);
export const YER_DUNYA = bol(`Eyfel Kulesi|48.86|2.29
Kolezyum|41.89|12.49
Machu Picchu|-13.16|-72.55
Tac Mahal|27.17|78.04
Özgürlük Heykeli|40.69|-74.04
Sidney Opera Binası|-33.86|151.22
Gize Piramitleri|29.98|31.13
Petra|30.33|35.44
Angkor Wat|13.41|103.87
Fuji Dağı|35.36|138.73
Kızıl Meydan|55.75|37.62
Niagara Şelalesi|43.08|-79.07
Büyük Kanyon|36.11|-112.11
Paskalya Adası|-27.12|-109.35
Burç Halife|25.20|55.27
Kurtarıcı İsa Heykeli|-22.95|-43.21
Stonehenge|51.18|-1.83
Santorini|36.40|25.46
Reykjavik|64.15|-21.94
Kilimanjaro|-3.07|37.36
Bali|-8.41|115.19
Marakeş|31.63|-7.99
Ümit Burnu|-34.36|18.47
Havana|23.11|-82.37
Kyoto|35.01|135.77
Semerkant|39.65|66.96
Galapagos Adaları|-0.67|-90.55
Victoria Şelalesi|-17.92|25.86
Hollywood yazısı|34.13|-118.32
Chichén Itzá|20.68|-88.57
Neuschwanstein Şatosu|47.56|10.75
Sagrada Familia|41.40|2.17
Lofoten Adaları|68.20|13.80
Singapur|1.29|103.85
Everest|27.99|86.93
Madagaskar'ın ortası|-19.40|46.70
Ushuaia, dünyanın en güney şehri|-54.80|-68.30
Queenstown, Yeni Zelanda|-45.03|168.66
Timbuktu|16.77|-3.01
Prag Kalesi|50.09|14.40`);
// Yasak kelime: anlatılacak | yasaklar (kökleri yazılır, ekli hâli de yakalanır)
export const YASAK = bol(`Kahvaltı|sabah,yemek,yumurta,çay,peynir
Asansör|kat,bin,yukarı,düğme,merdiven
Şemsiye|yağmur,ıslan,aç,hava,su
Buzdolabı|soğuk,mutfak,yemek,kapak,buz
Düğün|evlen,gelin,damat,nikah,takı
Trafik|araba,yol,bekle,korna,sıkış
Kedi|miyav,luna,ra,hayvan,tüy
Plaj|deniz,kum,yaz,güneş,yüz
Berber|saç,kes,sakal,makas,tıraş
Pazar günü|hafta,tatil,gün,pazartesi,dinlen
Diş hekimi|diş,ağrı,dolgu,doktor,çek
Kargo|paket,kurye,sipariş,gel,kapı
Alarm|uyan,saat,sabah,çal,telefon
Fotoğraf|çek,kamera,resim,telefon,poz
Karpuz|yaz,kırmızı,çekirdek,yeşil,meyve
Kütüphane|kitap,oku,sessiz,raf,ödünç
Sinema|film,perde,mısır,bilet,izle
Uçak|uç,havaalanı,pilot,kanat,gök
Bayram|şeker,ziyaret,tatil,el öp,ramazan
Lahmacun|kıyma,hamur,limon,maydanoz,ye
Spor salonu|ağırlık,kas,antrenman,koş,üye
Çamaşır makinesi|yıka,kirli,deterjan,çorap,dön
Kaplumbağa|yavaş,kabuk,hayvan,tavşan,deniz
Diyet|kilo,ye,kalori,ver,tatlı
Kardan adam|kar,kış,havuç,burun,top
Sakız|çiğne,balon,ağız,nane,yapış
Müze|eser,tarih,gez,eski,bilet
Gözlük|göz,cam,gör,numara,tak
Komşu|kapı,apartman,yan,ses,oturan
Pijama|uyku,giy,ev,rahat,yatak
Televizyon|izle,kumanda,dizi,ekran,kanal
Dondurma|soğuk,yaz,külah,erimek,yala
Elektrik kesintisi|ışık,karanlık,mum,git,fatura
Taksi|sarı,şoför,taksimetre,araba,bin
Hıçkırık|nefes,tut,su,korkut,durmak
Kör labirent|duvar,harita,kedi,anahtar,oyun
Bavul|tatil,eşya,topla,uçak,tekerlek
İlk yardım çantası|yara,bant,acil,kutu,doktor
Rakı balık|deniz,meze,masa,iç,akşam
Otobüs|durak,bin,koltuk,yolcu,şoför
Baklava|tatlı,şerbet,fıstık,antep,dilim
Kumanda|televizyon,düğme,kanal,pil,kaybol
Ayna|bak,yansı,cam,kendi,yüz
Sauna|sıcak,ter,buhar,havlu,otur
Falcı|kahve,gelecek,fincan,bak,kader
Pilates|top,esne,mat,hoca,bacak
Pizza|dilim,peynir,hamur,italya,sipariş
Tost|ekmek,kaşar,sıcak,makine,sucuk
Kamp|çadır,orman,ateş,doğa,uyku
Şifre|unut,gizli,gir,rakam,harf
Balkon|çiçek,otur,ev,çamaşır,dışarı
Robot süpürge|temizle,yer,toz,dön,elektrik
Karaoke|şarkı,söyle,mikrofon,ses,sahne
Uzaylı|gezegen,yeşil,ufo,uzay,dünya
Sosyal medya|telefon,paylaş,beğen,takip,instagram
Tuzluk|sofra,yemek,biber,beyaz,serp
Sahur|ramazan,gece,oruç,davul,ye
Gökkuşağı|renk,yağmur,yedi,güneş,gök
Örümcek adam|ağ,film,kahraman,tırman,maske
Sıra beklemek|kuyruk,banka,numara,dur,insan`).map(x => [x[0], x[1].split(",")]);
// Yarım resim: ne çizilecek
export const YARATIK = `garson olan ahtapot
takım elbiseli timsah
balerin gergedan
süper kahraman tavuk
kaslı flamingo
rock yıldızı kaplumbağa
aşçı ayı
astronot penguen
dedektif zürafa
kral kurbağa
sörfçü lama
postacı ejderha
kovboy hamster
yarısı robot yarısı kedi
şemsiyeli köpek balığı
halterci fil
düğüne geç kalmış baykuş
buz patenci deve
korsan papağan
müdür Ra
pilot koala
dansöz salyangoz
çamaşır günündeki vampir
tatildeki kardan adam
sinirli patates
âşık kaktüs
kedi taşıyan uzaylı
itfaiyeci tilki
yoga yapan aslan
disko topu kafalı at`.split("\n");
