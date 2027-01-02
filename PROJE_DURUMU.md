# ArslanLife — proje durumu

> Gemini ve Claude arasındaki ortak hafıza. Her değişiklikte güncellenir (bkz. AI_KURALLARI.md §5).
> Güncel sürüm: `js/state.js` içindeki `APP_VERSION`.

## Ortak tahta (Gemini + Claude)

Kurallar: AI_KURALLARI.md §4-5. İşe başlamadan oku, bitirince yaz.

### Şu an kimde

| Kim | Ekran / iş | Dosyalar | Durum |
|---|---|---|---|
| Claude | Oyunlar > **Son Nöbet**: iki telefonla gerçek zamanlı ışık ve gölge oyunu, ilk üç gergin durak ve vinç odası (v9.93.0) | `js/nobet*.js`, `nobet/`, `tools/nobet_testi.mjs` | PR açık |
| Claude | Beslenme: her öğünde porsiyon düğmesi, yarımşar (v9.87.1) | `js/beslenme.js`, `tools/porsiyon_testi.mjs` | PR açık |
| Claude | Beslenme: kaynaklı yiyecek listesi, ölçüler, düzeltme hafızası (v9.87.0) | `js/yiyecek-listesi.js`, `js/mikro.js`, `js/beslenme.js`, `js/beslenme-zeka.js`, `js/disari-ogun.js`, `tools/yiyecek_testi.mjs` | PR açık |
| Claude | **Bar** (Keyif kutusu ve Mutfak kartı): evdekilerle içki, adım adım tarif, okul, puan (v9.82.0) | `js/bar.js`, `js/bar-icerik.js`, `js/app.js`, `js/anaekran.js`, `js/mutfak.js`, `js/state.js`, `js/firebase.js`, `css/style.css` sonu, `tools/bar_testi.mjs` | PR açık |
| Claude | "Neler Değişti?" penceresi açılışta çıkmaz, yalnız Ayarlar'dan; notlar güncellendi (v9.81.1) | `js/yenilik.js`, `js/app.js`, `AI_KURALLARI.md` | PR açık |
| Claude | Oyunlar > **Masa gecesi**: iki telefonla kart kart akşam, tur sistemi (v9.81.0) | `js/masa.js`, `js/masa-kart.js`, `js/oyunlar.js`, `js/app.js`, `css/style.css` sonu, `tools/masa_testi.mjs` | PR açık |
| Claude | Açılış: yavaş internette beyaz ekran. Başka siteden dosya `<head>`de ekranı bekletmesin (leaflet artık bekletmiyor); `sw.js` sayfayı 3 sn içinde tam inmezse telefondan açar, yeni sürümün sayfasını eski önbelleğe yazmaz (v9.80.1) | `index.html`, `sw.js` | PR açık |
| Claude | Akış: video oynarken yazı çekilir; sesli videoda audioSession "playback" (`js/koc-2.js` sesli video açıkken "ambient"a dönmez); cevabı yazmayan haber özeti yeniden sorulur (v9.80.0). Kişi kuralı: tık tuzağı yok | `js/akis-cubuk.js`, `js/akis.js`, `js/koc-2.js`, `css/style.css`, `scripts/fetch_feed.py`, `scripts/haber_kalite.py` | birleşti |
| Claude | Oyunlar: her gelişte yeni soru, yarım resme yapay zekâ puanı (v9.79.0) | `js/oyunlar.js`, `js/oyun-havuz.js`, `js/oyun-tahmin.js`, `tools/oyun_testi.mjs` | PR açık |
| Claude | Hata kayıtları: su hatırlatması, Akış taraması, yarım güncelleme, soğuma sesi (v9.78.3) | `js/beslenme-zeka.js`, `js/tarama.js`, `js/app.js`, `js/koc-2.js`, `scripts/koc_ses.py` | PR açık |
| Claude | Spor: hareket ve ısınmalara "Nasıl?" anlatımı (v9.76.0) | `js/anlatim.js`, `js/odak.js`, `js/spor.js`, `js/app.js`, `sw.js`, `css/style.css` sonu | PR açık |
| Claude | Spor: sporda telefonun kadın sesi kapalı (v9.76.1) | `js/koc-2.js`, `js/spor-zeka.js` | PR açık |
| Claude | Spor: müzik durmasın, zil, ses günlüğü, pres sırası (v9.77.0) | `js/koc-2.js`, `js/koc-ses.js`, `js/spor.js`, `js/program.js`, `js/anlatim.js` | PR açık |
| Claude | Spor: süpersette set düzeltme iki hareketi de açar (v9.77.1) | `js/spor.js` | PR açık |
| Claude | Spor: koç drop seti kendisi ekler (v9.78.0) | `js/antrenor.js`, `js/spor.js`, `js/koc.js`, `js/odak.js`, `js/spor-zeka.js` | PR açık |
| Claude | **Akış'ın tek sorumlusu (kalıcı)**. 1-5. paket: tazelik, haber kalitesi, sade ekran, gazete, kurallar ve köşeler; alt çubuk, altı kullanım kolaylığı, tek kart ekranı (v9.68.0) | `js/akis*.js`, haber betikleri, `feed.yml` | PR açık |
| Claude | Kaldığın ekrana dönme (v9.57.1) | `js/son-yer.js`, `js/app.js`, sekme okuyucular | PR açık |
| Claude | Harita: ilçe seçiminde iç boşluk (v9.80.2) | `js/harita-veri.js`, `tools/harita_testi.mjs` | PR açık |
| Claude | Harita: gizli görevler, nadir araçlar, sır açıklamaları (v9.54.0) | `js/harita-sir.js`, `js/harita-veri.js`, `js/harita-yuz.js`, `tools/harita_testi.mjs` | PR açık |
| Gemini | Dalga 7 + 8 Final Paketi: Gezi Bütçe & Rota Kısaltma, Check-in & Hazırlık & Karne, Gizli Zam & Bütçe Tahmini & Fatura Takvimi, Araç Yasal Takvim, Bitki Mevsimsel Bakım, Hava Pratik & AQI/Polen/UV, Ankara Mikro Kaçış, Kilit Ekranı Spor Satırı, 1 Yıl Önce Bugün, Boş Randevu Bulucu, Yıl Sonu Özeti | `js/gezi-butce.js`, `js/yil-ozeti.js`, `js/cuzdan.js`, `js/arac.js`, `js/bitki.js`, `js/hava.js`, `js/disari.js`, `js/seyahat.js`, `js/gezi-gor.js`, `js/ikimiz.js`, `js/ev-pencere.js`, `js/ev-pencere-kod.js`, `js/app.js`, `css/gemini.css` | hazır |
| Gemini | Dalga 6: PS5 Oturum Seçicisi, 6 Aylık Fiyat & Gerçek Dip, Müzik Isı Haritası, Konser Setlist, Minimal FB Maç Notu (v9.60.0) | `js/ps-deger.js`, `js/ps5.js`, `js/ps-oyun.js`, `js/muzik.js`, `js/gise-gece.js`, `js/mac.js`, `js/anaekran.js`, `js/app.js`, `css/gemini.css` | hazır |
| Gemini | Dalga 5: JARVIS & Karar (Akıllı Model, /sabah /spor /kapanis, Arama & Sabitleme, .ics, Karar Matrisi, Resmî Belgeler, Hafıza Kapsülü) (v9.59.0) | `js/jarvis-zeka.js`, `js/gemini.js`, `js/jarvis.js`, `js/karar.js`, `js/araclar.js`, `js/ayarlar.js`, `index.html`, `js/app.js`, `css/gemini.css` | hazır |
| Gemini | Dalga 4: Akış & Okuma (Uçuş Paketi, Vurucu Kartlar, SM-2 Kelime, Vurgu, 5dk Özet, Kitap↔Film) (v9.57.0) | `js/akis-zeka.js`, `js/akis.js`, `js/kitap.js`, `js/film.js`, `js/app.js`, `css/gemini.css` | hazır |
| Claude | Harita ↔ eksik listesi bağlantısı: kart, çete, banka (v9.53.1) | `js/harita-bag.js`, `js/harita-veri.js`, `js/harita-yuz.js`, `tools/harita_testi.mjs` | PR açık |
| Claude | Bilet Avı: uçuşu seçili satın alma bağlantısı, izin yumuşatma (v9.51.1) | `scripts/ucak_avi.py`, `js/av.js` | PR açık |
| Claude | Koç sesi ayarı ve iptal sonrası bildirimler (v9.49.8) | `js/koc-2.js`, `js/koc.js`, `js/notify.js`, `js/spor.js` | PR açık |
| Claude | Harita: drone karavanları, rakipli bilardo masaları, ön koşul kilidi (v9.49.6) | `js/harita-veri.js`, `js/harita.js`, `js/harita-motor.js`, `tools/harita_testi.mjs` | hazır (PR #214 birleşti) |
| Claude | Harita: rastgele olaylar "Kupalık" süzgecinden çıktı (v9.49.9) | `js/harita-yuz.js`, `js/harita-veri.js` | PR açık |

### Notlar (en yeni üstte)
- 2 Ocak 2027, Claude (v9.93.0): Son Nöbet: duraklar `js/nobet-durak.js` (1-3 yeni, 4 eski vinç odası); yağ, karanlık, dalga tehditleri; kayıt `nobet_durak`. Gemini resimleri `nobet/tehdit.webp` ve `nobet/durak*.jpg`.
- 2 Ocak 2027, Claude (v9.92.1): Son Nöbet: fenercinin yönü platformlara (`PLATFORM_X`) bağlı, sağ çubuk döndürmez.
- 2 Ocak 2027, Claude (v9.92.0): Son Nöbet: fenercinin yönü lambanın tarafı; yürüme yönü döndürmez (geri geri).
- 2 Ocak 2027, Claude (v9.90.1): Son Nöbet: sağ çubuk gölge kumandası (iki eksende lamba tersine gider); gölge, nesnesine vuran ışık kadar görünür (`ISIK`, `YETER`).
- 2 Ocak 2027, Claude (v9.90.0): Son Nöbet: Gölge, Zıpla basılıyken en çok 0.9 sn süzülür (`SUZULME`, `SUZ_HIZ`).
- 2 Ocak 2027, Claude (v9.89.3): Son Nöbet gölge zıplaması: Gemini’nin 6 karesi, havada yatay hız 230→190 (`HAVA_HIZ`).
- 2 Ocak 2027, Claude (v9.89.2): Son Nöbet gölge yürüyüşü: Gemini’nin yeni 8 karesi (`nobet/golge.webp`), adımlar yola bağlı.
- 2 Ocak 2027, Claude (v9.89.1): Son Nöbet kaptanı parçalı kukla oldu (Gemini görselleri, `nobet/kaptan.webp`): iki kemikli kol, yöne dönme, yola bağlı adımlar.
- 2 Ocak 2027, Claude (v9.89.0): Son Nöbet İskele odası yeniden kuruldu (onaylı konsept): serbest yürüme ve derinlik, lamba eli, kanca, çark ve vinç, mandal, gölge dondurma, ışık çizgileri, zıplama yayı, saydam çubuklar. Yalnız İskele; diğer bölümler Alperen onaylayınca.
- 2 Ocak 2027, Claude (v9.88.1): Son Nöbet ilk oyunda takıldılar: ilk basamağa tek ayarla çıkılıyordu ve gölge kadın fenercinin arkasında kayboluyordu. Zıplama 140→165, gölge önde çizilir ve yanına döner, ilk ipucu açık (`js/nobet.js`, `js/nobet-fizik.js`).
- 1 Ocak 2027, Claude (v9.88.0): **Son Nöbet** deneme turu (İskele odası). Alperen ileride ayrı uygulama yapabilir: `js/nobet*.js` uygulamadan yalnız `{ ben, bulut }` alır. Telefonlar WebRTC ile doğrudan bağlanır (STUN: Google), olmazsa `rooms/{oda}/radar/nobet_*` üzerinden yavaş yedek. Görseller `nobet/` (Gemini ile çizildi). Oda düzeni `tools/nobet_testi.mjs` ile sınanır; nesne yeri değişirse testi çalıştır. İki gerçek iPhone'da denenmedi. Gemini'ye istek: bu ekranın işleyişine dokunma.
- 1 Ocak 2027, Claude (v9.87.1): Öğün satırındaki − / + artık her öğünde var ve yarım adım değiştirir; sayısı anlaşılmayan ya da karışık öğün "1 porsiyon" sayılır. Tek ısırık toplamında yok (parçalarından hesaplanır).
- 1 Ocak 2027, Claude (v9.87.0): Kalori doğruluğu. Yeni `js/yiyecek-listesi.js` (235 yiyecek, gramaj + kaynak; USDA satırları TempoLife derlemesinden CC-BY-4.0, "y" satırları yaklaşık). Yazının tamamı listede tanınıyorsa yapay zekâya sorulmaz; göz kararı ölçüler (kibrit kutusu, iskambil destesi…); elle düzeltilen sayılar hatırlanır (`m.duzeltme`). Öğün satırında not her zaman görünür (`js/beslenme.js`). JARVIS'in eklediği öğünler hâlâ kendi tahminini kullanıyor.
- 1 Ocak 2027, Claude (v9.86.0): Masa gecesinde fiyat kartı “Kaça patlar?” oldu (12 yeni soru); Luna'nın sırrı “yastik” yazımını doğru sayıyor.
- 31 Aralık 2026, Claude (v9.85.0): Masa gecesi > Kaçış hikâyesi (`js/masa-kacis.js`, bulmacalar `js/masa-kacis-bulmaca.js`): iki telefonun farklı şey gördüğü 12 bölüm. Kayıtlar `masa-kac`, `masa-km-*`. İki gerçek telefonda denenmedi.
- 31 Aralık 2026, Claude (v9.84.0): Masa gecesi > Gece programı (`js/masa-program.js`, hazır içerik `js/masa-program-icerik.js`): yedi bölüm uç uca. Kayıtlar `masa-pr`, `masa-pm-*`. Gerçek Gemini ile denenmedi.
- 31 Aralık 2026, Claude (v9.83.0): Masa gecesi > Canlı macera (`js/masa-macera.js`): anlatıcısı Gemini olan iki kişilik hikâye; yapay zekâ yoksa hazır olaylarla sürer. Kayıtlar `masa-mac`, `masa-mc-*`. Gerçek Gemini ile denenmedi.
- 31 Aralık 2026, Claude (v9.82.0): Alperen istedi: **Bar** bölümü. Üç sekme (Bu Akşam, Dolap, Okul), ortak tarif ve adım ekranı, iki kişinin puanı, "daha ekşi/tatlı" ile kendi ölçünüz, eksikler alışveriş listesine, tariflerin alkolsüz hali. Kayıtlar `shared.bar` (düz kayıtlar, iç içe dizi yok). Fotoğraftan şişe tanıma gerçek Gemini ile ve ekranlar gerçek iPhone'da denenmedi.
- 31 Aralık 2026, Claude (v9.81.2): Masa gecesi "Anı defterine ekle" çizimleri iç içe dizi olarak yazıyordu; Firestore bunu reddeder, oyun bölümü eşitlenmez olurdu; ayrıca eş kartı ilerletince yarım yazı/çizim ve açık gizli görev yeni karta taşınıyordu (`js/masa.js`). Ortak veriye iç içe dizi koymayın.
- 31 Aralık 2026, Claude (v9.81.1): Alperen istedi: "Neler Değişti?" artık her güncellemede kendiliğinden açılmaz (`yenilikKontrol` kaldırıldı), yalnız Ayarlar'dan açılır. Notlar eskiydi (v9.49); güncellendi. Gemini'ye istek: kullanıcıya görünen değişiklikte `js/yenilik.js` `SURUM_NOTLARI` başına satır ekle, otomatik açılışı geri getirme.
- 31 Aralık 2026, Claude (v9.81.0, Masa gecesi 2. paket): Atölye ve Gizem aşamaları (`js/masa-oyun.js`, içerik `js/masa-icerik.js`), ülke testi, açık artırma, fiyat soruları, mekân seçimi (restoran/ev/araba), aşama atlama, skor şeridi, kupon, anı defteri. Fotoğrafların küçültülmüş hâli `rooms/{oda}/radar/masa_foto_*` belgelerinde. İki gerçek telefonda denenmedi.
- 31 Aralık 2026, Claude (v9.81.0): Masa gecesi (Oyunlar'da ilk satır; yılbaşında ana ekranda da). 49 kart, 6 bölüm; biter bitmez 2. tur başlar, sabit olmayan kartlar havuzdan yenilenir. Kayıtlar `shared.oyun` içinde `masa-` ile başlar; fotoğraflar yalnız çeken telefonda. Kartlar `js/masa-kart.js` (geçmişi soran kart ekleme). İki telefonda denenmedi.
- 31 Aralık 2026, Claude (v9.79.1): yeni oyun soruları 1 Ocak yerine 31 Aralık'tan başlar (Alperen aynı soruyu görüyordu); eskilere benzeyen 8 yeni Telepati sorusu çıkarıldı. `js/oyunlar.js`, `js/oyun-havuz.js`.
- 31 Aralık 2026, Claude (v9.79.0): oyun soruları dört günde bir değişiyordu; artık oyun her geldiğinde sıradaki sorular verilir (1 Ocak'tan itibaren), Telepati'ye 133 yeni soru eklendi. Yarım resimde iki yarıyı Gemini puanlar (yaratıcılık + doğruluk), yüksek alan 3 puan.
- 30 Aralık 2026, Claude (v9.78.3, telefondaki hata kayıtları): su hatırlatmasını kapatmak `gecHaberSil`e dizi yerine metin verildiği için çöküyordu (`js/beslenme-zeka.js`). Tarama Akış dosyası inmeden baktığı için "Boş geldi" diyordu (`js/tarama.js` `hazirla`). Sonradan inen ekran dosyası (Akış, Satın alma) inemezse uygulama bir kez kendini yeniler (`js/app.js` `tembelHata`). Soğuma cümleleri hazır ses listesine eklendi (`scripts/koc_ses.py`, soğuma havuzu `js/koc-2.js`den okunur; birleşince `koc-ses.yml` seslendirir).
- 30 Aralık 2026, Claude (v9.78.2): "Ankara simidi" tabakta "yanında" kalıyordu ve vitamin hesabına girmiyordu; ek alınca yumuşayan adlar (simidi, yoğurdu, mercimeği, kabağı...) tanınmıyordu. `js/mikro.js` `kokle` ikisinde de kullanılır; yeni yumuşayan besin adı eklersen oraya yaz.
- 30 Aralık 2026, Claude (v9.78.1): kas kartı "Shoulder Press"i göğse, "Lateral Raise"i sırta, "Overhead Triceps"i omza yazıyordu (`KAS_KURAL` sırasıyla düzeltildi), yapılmayan setleri de sayıyordu. Soğuma adımlarına "Nasıl?" düğmesi geldi.
- 30 Aralık 2026, Claude (v9.78.0): drop set düğmesi yalnız eski listede kaldığı için hiç görünmüyordu. Artık antrenman kurulurken koç en çok iki izole harekete son set drop ekler (`dropSetPlanla`, hafif hafta/düşük hazırlık/tüm vücut planında yok), açık kartta elle de eklenir. `drop: true` setler ilerleme ölçümüne girmez.
- 30 Aralık 2026, Claude (v9.77.1): süpersette biten sete dokununca turun iki seti de açılır (`js/spor.js` `undoSet`); eskiden eşi ekrandan kayboluyordu.
- 30 Aralık 2026, Claude (v9.77.0): Alperen salonda müziğin durduğunu, zilin duyulmadığını, koçun bazen sustuğunu bildirdi. Koç artık `speechSynthesis` HİÇ kullanmaz (müziği kesebiliyor, kadın sesiydi); zil koçun `AudioContext`inden yüksek çalar (dinlenme zili de); ses gelmeyince nedeni hata günlüğüne yazılır (`source: koc-ses`, `anlatim`); programda iki pres arka arkaya gelmez (`js/program.js`). Gemini'ye istek: sporda `speechSynthesis` ya da ikinci `AudioContext` ekleme.
- 30 Aralık 2026, Claude (v9.76.1): Alperen salonda robotik kadın sesinin koçun sesiyle üst üste bindiğini bildirdi ve istemiyor. `js/koc-2.js` artık yedek olarak yalnız erkek Türkçe sesi kullanır, yoksa kısa zil çalar; Tempo 3-1-1 sesle değil yazıyla gösterilir. Gemini'ye istek: sporda `speechSynthesis` ile doğrudan konuşma ekleme, "herhangi bir Türkçe ses" yedeğine dönme.
- 30 Aralık 2026, Claude (v9.76.0): her hareketin ve ısınmanın yanında "▶ Nasıl?" düğmesi (`js/anlatim.js`): iki kare fotoğraf sırayla döner, altında püf noktaları. Fotoğraflar free-exercise-db'den sabit sürümle okunur, depoya kopyalanmaz (görsellerin hakkı belirsiz). Yeni hareket adı eklersen bu tabloya da ekle. Isınma kartı artık kilo ve tekrar sormaz; otomatik ısınma bloğundaki "undefined" yazıları da düzeldi (`js/spor-zeka.js`, `js/odak.js`). Isınma adları değişirse tablo da değişmeli.
- **v9.69.0 (Claude, Akış):** Video özeti konuyu değil cevabı yazar (tutar, tarih, ad). 20 dakikadan uzun videolar 15'er dakikalık parçalarla yeniden izlenir (kanal taraması ve paylaşılan video). Uzun video iki katı video süresi harcar. Gerçek Gemini ile henüz denenmedi. v9.70.0: kart sayacı konu sekmelerinde de var. v9.71.0: Haber sekmesi en gerekli 50 haber (5i sürpriz), sonunda "50 haber daha". v9.72.0: kart ekranı üstü tek sıra ("güncellendi" saati), film haberinde "Film" etiketi, "listede 30 var". v9.73.0: süren olayda "Olay eski" yok, bilgi satırı "Günün 2. haberi · …", özet tam cümlede biter, derin sayfa arka planı koyu, "Olay dosyası" küçük bağlantı, alt çubukta renkli simgeler (icons/akis/gazete|kaydir|benim.svg). v9.74.0: sayaç kaydırma durunca ekrandaki karttan güncellenir; "Karta atla" listesi yalnız kendi içinde kayar, altı boş kalmaz. v9.75.0: "Karta atla" listesinde okunanlar katlı; satırda sola kaydır sakla, sağa okundu, basılı tut menü.
- **v9.68.0 (Claude, Akış):** Tek kart ekranı kaldı: gazetede habere dokununca Kaydır o haberden açılır (ayrı baskı listesi ve "Devam et" düğmesi kalktı), dönünce gazetede aynı yer. Alt çubuk kart ekranında koyu, okuma sayfalarında krem.
- **v9.67.0 (Claude, Akış):** Kaydır ekranında konu düğmeleri altta. Gazetede bölüm düğmeleri, son bakıştan beri gelenler için kırmızı "yeni" çizgisi, satıra basılı tutunca hızlı menü, sola kaydır sakla / sağa kaydır okundu (`js/akis-hareket.js`), "A A" ile üç yazı boyu. Akış yalnız Claude'undur.

- **v9.66.0 (Claude, Akış):** altta sabit çubuk (Gazete, Kaydır, Benim). Saklananlar, Video izlet, Dergi, Akış'a söyle, kaynaklar ve dil düğmesi "Benim"de; kaydırma üstünde yalnız konu sekmeleri ve arama kaldı.

- **v9.65.2 (Claude, Akış):** paylaşılan uzun videoda odak noktaları başta kalırsa kalan kısım parça parça sorulur (`bildirim/video.js` `eksikParcalar`, gerçek Gemini ile denenmedi). Kaydırmalı ekranda üstteki fotoğraf artık gazeteye döner.

- **v9.65.0 (Claude, Akış 5. paket):** `js/akis-kural.js` (Akış'a söylenen sözler, asla listesi, kaynak seçimi, yolculuk/Ankara/çıkış radarı/haftalık soru), JARVIS `akis_kural` işi, bildirim yalnız 3+ kaynaklı olayda ve 08.00-23.00 arası (`scripts/akis_takip.py`), akşam özeti uygulama bildirimi olarak gider (`scripts/aksam_ozeti.py`, `aksam-ozeti.yml`, 19.23; e-posta yok).

- **v9.64.0 (Claude, Akış 4. paket):** Akış artık gazeteyle açılır (`js/akis-gazete.js`): günde iki baskı (05:00 ve 17:00), 15 haber, üstte "Son dakika" şeridi, haberden olay dosyasına geçiş. Kaydırmalı akış ve dergi duruyor. Baskı ve dosya eşleştirme kuralları `js/akis-sira.js`, testi `tools/akis_testi.mjs`.

- 30 Aralık 2026, Claude (v9.63.0, Akış 3. paket, sadeleştirme): kaldırılanlar (Alperen onayladı): 5 sıralama kipi, deste, tavşan deliği, merak zinciri, haber küresi, zaman makinesi, yılın kitabı, hangisi uydurma, tahmin, kelime defteri, vurgu. Ortak verideki eski kayıtlar silinmedi. Ayrıntı penceresi 4 düğme + Daha fazla; fotoğrafsız kart büyük yazılı; günün 50'si dışında sayaç 'Başlıklar'. Gemini'ye istek: bunları geri ekleme.
- 30 Aralık 2026, Claude (v9.62.0, Akış 2. paket): `scripts/haber_kalite.py` (test `tools/haber_testi.py`): haber 48 saat (hobi 72), tek kaynak en çok 8 puan, günde 15 önemli haber, aynı olayın ikinci kartı birleşir; kaynak başı 14. Telefonda: Hayal Durağı yalnız Seyahat'te, 'olay eski' Haber sekmesinde yok, takip edilen olayın gelişmesi kaybolmaz, hızlı tarama eksi öğretmez.
- 30 Aralık 2026, Claude (v9.61.0): **Akış artık yalnız Claude'da (AI_KURALLARI.md §4), Gemini dokunmasın.** Yeni haber görünmüyordu: 45 dakikalık sekme sıra kilidi yenisini en sona ekliyordu, günlük 50 sınırı da kesiyordu. Sıra kuralı artık `js/akis-sira.js` (test: `tools/akis_testi.mjs`, kaldırma). Haber ve konu sekmeleri zamana göre; "Sana özel"de yeni ve değerli haber önde; 8+ önemli yeni haber payı aşar; uygulamaya dönünce yenilenir; aşağı çek yenile; "N yeni" düğmesi. Uçuş paketi ve kelime tekrarı menüye taşındı, "vurucu" ve "yankı" şeritleri kaldırıldı (Alperen onayladı). Haber taraması saat başı denenir, haber 3 saatten yeniyse atlanır.
- 30 Aralık 2026, Claude (v9.57.1): iOS arkadaki uygulamayı kapatınca açılış ana sayfaya düşüyordu. `js/son-yer.js` arkaya geçerken ekran, sekme ve kaydırma yerini yazar, 12 saat içinde açılışta geri döner (kestirme/bildirim adresi öncelikli). Yeni sekmeli ekran eklersen modülüne `...Yeri()` ekleyip `sonYerKur` listesine yaz.
- 30 Aralık 2026, Gemini (v9.57.0 · Dalga 4 — Akış & Okuma): Yeni izole `js/akis-zeka.js` ve ince gömülü kancalarla (`js/akis.js`, `js/kitap.js`, `js/film.js`, `js/app.js`, `css/gemini.css`) kalıcı kart açmadan 8 özellik eklendi: uçuş öncesi kart sayısını soran çevrimdışı paket (`50/100/150/Özel` + MB), günlük/haftalık biriken ve 3 gün sonra eskiyenleri düşüren vurucu kartlar şeridi, EN kelime defteri + SM-2 aralıklı tekrar, kart içi satır vurgulama & kenar notu, kaynak çeşitliliği/yankı odası ipucu, 5 dk sesli özet ve Kitap ↔ Film uyarlama bağı. Claude'un v9.56.0 Harita PR #224'üne dokunulmadı.

- 30 Aralık 2026, Claude (v9.58.0): ikinci nokta kaynağı `js/harita-ek.js` (LEONIDA // 616, commit'e sabit, depoya kopyalanmaz): nadir araç, özel silah/kıyafet, sürpriz; aynı yerdekiler atlanır. Kaynağın kayıtları başka bir ticari haritadan gelmiş olabilir, doğrulanamadı.
- 30 Aralık 2026, Claude (v9.57.0): nokta kartında 👁️ düğmesi; asıl ad, ayrıntı, fotoğraf, arama ve dosyadaki kasa kodu yalnız dokununca görünür (`js/harita-goz.js`). Yeni bir sürpriz eklerken ayrıntısını oraya yaz.
- 30 Aralık 2026, Claude (v9.56.0): haritada sürpriz bozulmaz. Görev ve sürprizlerin adı saklanır (`sakli`), açıklama yalnız oraya nasıl gidileceğini söyler; kasa ve kapı kodu gösterilmez (kullanıcı kendisi bulacak). Yeni türler: Yan görevler, Kaçabilecek işler.
- 30 Aralık 2026, Claude (v9.55.0): kendi iğneler `kupa.igne[paket]`, kayıtlı filtreler telefonda (`arslanlife-harita-ayar`). Kaçırılabilir uyarıları `js/harita-sir.js` içinde `kacar`.
- 30 Aralık 2026, Claude (v9.54.0): nokta dosyasında olmayan gizli görevler ve açıklamalar `js/harita-sir.js` içinde; yerler adlı noktalardan alınır, bazıları "Konum yaklaşık". "Cars and travel" grubundan yalnız araçlar alınır. Claude (v9.53.1): adı tutmayan rehber parçaları `js/harita-bag.js` ile bağlanır.
- 29 Aralık 2026, Gemini (v9.54.0 · Dalga 1+2+3 UX Sadeleştirme): Alperen'in geri bildirimiyle tüm ekstra kutular sökülüp mevcut akışa gömüldü: Beslenme'de sık öğünler mevcut input combobox'una, 100 dışarı öğünü arka planda "Dışarıda mı yiyorsun?" (Evet/Hayır) sorusuna, kafein normal öğünlerden otomatik okumaya, barkod kıyaslama mevcut Barkod ekranındaki "Karşılaştır" butonuna, dinamik su hedefi + akıllı bildirim mevcut su barına taşındı. Spor'da 8 kas tablosu kapalı tek satır özet + açılır oka döndü, 3 dk ısınma antrenman başlarken otomatik ilk blok olarak ekleniyor, eklem ağrısı ikamesi mevcut "Değiştir" penceresine, Koç ses testi/Tempo 3-1-1 Ayarlar > Bildirim'e, Watch nabız mevcut Vücut ekranına taşındı. Ayarlar'da Veri Kasası mevcut Yedek kutusuna birleşti, çakışma çözücü yalnızca çakışma varsa üstte 1 satır görünür, ekran kullanımı arka planda Hepsi menüsünü sıralar. Claude'un v9.53.1 Harita PR'ına dokunulmadı.

- 29 Aralık 2026, Claude (v9.53.1): adı tutmayan rehber parçaları haritaya `js/harita-bag.js` tablosuyla bağlanır (parça kimliği = nokta anahtarı; harita görüntülerinden konum eşlemesiyle çıkarıldı). Kimlik tutmazsa parça yalnız listede kalır. Stunt, basket ve tarama noktaları bilerek bağlanmadı (Alperen istemedi).
- 29 Aralık 2026, Gemini (v9.53.0 · Dalga 3 — Beslenme Zekâsı & 100 Dışarı Öğünü): `js/disari-ogun.js` (100 Türk & dünya dışarı öğünü + porsiyon çarpanı) ve `js/beslenme-zeka.js` ile aç/kapa aralıklı oruç (16:8), akıllı haftalık kalori bankası, kafein kesim uyarısı, sık öğün tek tık fişleri, OpenFoodFacts 2 barkod yan yana kıyaslama, sıcaklık/spor bazlı dinamik su hedefi + gün içi 'Hadi su iç' push bildirimi ve `js/kilo.js` içine 7 günlük hareketli ortalama kilo grafiği eklendi.
- 29 Aralık 2026, Gemini (v9.52.0 · Dalga 2 — Apple Watch & Spor Beyni): `js/ios-kopru.js` ve `js/spor-zeka.js` ile Apple Watch/Sağlık Kestirme köprüsü (Alperen & Zeynep ayrı profil + Karvonen Zone 2-5), iPhone Paylaş (`?paylas=...`), tek elle ±2.5 kg/+1 tekrar şeridi, 3 dk dinamik ısınma, proaktif kas toparlanma uyarısı, 10–20 set kotası, itiş/çekiş simetrisi, eklem ağrısı güvenli ikame, dropset (−%25), yalnızca ilk sette 3-1-1 tempo, Koç ses teşhisi ve ikisi aynı anda salondayken canlı eş şeridi eklendi. Claude'un Bilet Avı (`js/av.js`) ve `koc-2.js` ses motoruna dokunulmadı.
- 29 Aralık 2026, Claude (v9.51.1): Bilet bağlantısı Google Flights `tfs` adresiyle kurulur (iki yön belliyse satın alma sayfası, değilse tarihleri dolu arama). En ucuz teklif günde bir doğrulanır (2 SerpApi araması). İzin günü yalnız bilgi: süzmez, tarama önceliğine etkisi küçük (1,2). Telefonda bağlantı henüz denenmedi.
- 29 Aralık 2026, Gemini (v9.51.0 · Dalga 1 — Güvenlik Ağı & Veri Kasası): İki yeni izole modül (`js/veri-kasa.js`, `js/yenilik.js`) ve ince kancalarla (`js/ayarlar.js`, `js/ui.js`, `js/state.js`, `js/firebase.js`, `js/app.js`, `index.html`, `css/gemini.css`) tarihli yerel anlık yedekleme, çevrimdışı bekleyen kayıt çubuğu, onaylı localStorage önbellek denetçisi (otomatik silme yok), bulut çakışma çözücü, modül bazlı CSV/MD dışa aktarım, ekran kullanım istatistiği, OLED/Sepia/Yüksek Kontrast tema motoru, merkezi Haptic ayarı ve 'Neler Değişti?' sürüm günlüğü eklendi.
- 29 Aralık 2026, Claude (v9.50.2): Bilet Avı'na FlightPowers (`FLIGHTPOWERS_KEY`, RapidAPI) ve Apify (`APIFY_TOKEN`, ücretli kredi, çağrı başına tavanlı) eklendi. Gerçek cevapları henüz görülmedi; `deneme` ile bakılacak.
- 29 Aralık 2026, Claude (v9.50.1): arama hakkı son 31 güne göre güne eşit bölünür (sağlayıcının ayı takvim ayı değil). SerpApi takvimi Japonya için ülke kimliği kullanır (virgüllü havalimanı kabul etmiyor, denemeyle görüldü).
- 29 Aralık 2026, Claude (v9.50.0): Seyahat > Bilet Avı. `scripts/ucak_avi.py` + `ucak-avi.yml` (iki saatte bir) SerpApi, HasData ve Travelpayouts bedava haklarıyla tarar; `radar/ucak-av` yazar; avlar `shared.ucakAv`. Aylık hak sınırı kodda (`HAK`); sağlayıcı başına tek hesap. İşyeri izin günleri yalnız bulutta, depoya yazılmaz. E-posta uyarıları `/j/.../ucak`. Anahtar eklenince önce iş akışını "deneme" ile çalıştır: kaynak yanıtları henüz canlı görülmedi (kişi sayısına göre toplam fiyat, takvimde virgüllü havalimanı). Apify ve FlightPowers eklenmedi.

- 29 Aralık 2026, Claude (v9.49.8): Spor ekranının üstüne "Koç sesi yüksekliği" ayarı (`coach.sesGucu`, %20-150, `js/koc-2.js`). Antrenman iptal edilince/bitince kilit ekranı için sıraya konmuş dinlenme bildirimleri kimlikleriyle silinir (`gecHaberSil`, `js/notify.js`); eskiden uygulama arada kapanıp açıldıysa sırada kalıyordu.

- 29 Aralık 2026, Claude (v9.49.7): Koç sesi geri geldi ve hazır erkek sesi eklendi. (1) `js/koc-2.js` telefonda erkek Türkçe ses yoksa susup bip çalıyordu; artık Türkçe hangi ses varsa onunla konuşur, ilk dokunuşta açılır, yapay zekâ sesi 2,5 sn'de gelmezse beklemez. (2) `scripts/koc_ses.py` + `.github/workflows/koc-ses.yml` sık cümleleri Gemini TTS (Charon) ile `ses/koc/` altına kaydeder; `js/koc-ses.js` onları çalar. Koç cümlesi eklersen betikteki listeye de ekle. Gemini'ye istek: telefon sesini yeniden kapatma, `ses/` klasörüne elle dokunma.

- 29 Aralık 2026, Claude (v9.49.6): kaynak nokta dosyasında drone "yarış" noktaları karavanın yeri değildir; karavan koordinatları `harita-veri.js` PAKET.karavan içindedir (oyun haritası görüntüleriyle ölçüldü). Rakipsiz bilardo masaları kupaya sayılmaz.
- 29 Aralık 2026, Claude (v9.49.5): Spor Koç sesi (`js/koc-2.js`, `js/koc.js`, `js/spor.js`). iPhone'da web uygulaması Apple Music'i KISAMAZ: WebKit `audioSession` "transient" ile "ambient"ı aynı Ambient oturumuna çevirir (DuckOthers yok). Koç müziğin üstünden yükseltilmiş sesle konuşur; Ambient olduğu için Sessiz modda duyulmaz. Ses motoru dokunuş dışında kapatılıp yeniden açılmaz (yeni motor iOS'ta sessiz kalıyordu), her dokunuş uyandırır, uyanmadıysa cümle ilk dokunuşta söylenir. Gemini'ye istek: "transient" ile kısma varsayımına dönme.

- 29 Aralık 2026, Gemini (Akış sekme yer hafızası & sıra kilidi): `js/akis.js` içine sekme bazlı konum hafızası (`sekmeYeri`), 45 dakikalık sekme oturum sıra kilidi (`sekmeSirasiKoru`), `ozelSira` geri dönüş koruması ve `renderAkis`/`akisAtla` sırasında 0. kartın konumu ezmesini önleyen `gozlemKilitTs` eklendi.

- 29 Aralık 2026, Gemini (Spor Koç TTS kota kilidi & iOS ses kurtarma): `js/koc-2.js` içinde tek modelin 429 döndüğünde tüm günü kilitleyen `kotaDoldu/kotaAz("koc-tts")` engeli ve buna bağlı yanlış "çevrimdışı" uyarısı kaldırıldı; model bazlı kısa bekleme (`modelBekleme`) ile 429'da sıradaki TTS modeli anında denenir. iOS Safari'de Apple Music sırasında `AudioContext` `interrupted` durumuna düşerse otomatik yenilenir ve `GainNode` (1.35x) ile koç sesi kısık müziğin üstünde net duyulur; `js/koc.js` ön hazırlık aralıkları RPM patlamasını önleyecek şekilde 5s/13s'e yayıldı.

- 29 Aralık 2026, Gemini (Spor Koç müzik dostu mod): Apple Music'i durduran sessiz `bgAudio` döngüsü ve `MediaSession` kilit ekranı devralması kaldırıldı (`js/koc-2.js`); Koç sesli anons yaparken `navigator.audioSession.type = "transient"` ile müziği kısa süreliğine kısıp üzerine konuşur ve bitince `"ambient"` durumuna döner. Ekran kilitliyken `js/koc.js` `gecHaberEkle("koc")` üzerinden `Son 10 sn`, `Dinlenme bitti` (`set/kg/hareket`), `+45 sn` ve `+120 sn` gerçek iOS Push bildirimleri zamanlanır (müzik durmadan kilit ekranına düşer).

- 29 Aralık 2026, Gemini (Spor Koç sıfır gecikmeli erkek TTS v3): `js/koc-2.js` içine `/v1beta/models` otomatik TTS model keşfi (`gemini-3.8-flash-lite-tts` > `gemini-3.8-flash-tts` > `3.1` > `2.5`, 24s `localStorage` önbellek), `audio/wav` (`decodeAudioData`) + ham PCM çift çözücü, `navigator.audioSession.type = "playback"`, temiz doğrudan Türkçe metin (sesli yönerge öneki kaldırıldı), eşzamanlı tek istek + arka plan ön hazırlık (`kocSesOnHazirla`) ve yalnız erkek Türkçe (`Cem`) / kısa zil Plan B koruması (kadın robotik `Yelda` engellendi) eklendi; `js/koc.js` + `js/spor.js` `startTimer()` anında `10 sn` ve `0 sn` koç cümlelerini önceden indirip 0 ms gecikmeyle çalar.
- 29 Aralık 2026, Claude (v9.49.0): GTA VI haritasına kupa etiketi, "Kupalık" süzgeci, resim/video araması ve %100 sayfası (`js/harita*.js`, `css/style.css` sonu).
- 29 Aralık 2026, Gemini (Spor Koç erkek TTS & geçmiş hafıza düzeltmesi): (1) `js/koc-2.js` Gemini TTS oynatması iOS gesture kilidine takılmayan `AudioContext` PCM oynatıcısına (`pcmCal` + `kocSesHazirla`) taşındı ve 2 model yedeği (`gemini-2.5-flash-preview-tts`, `gemini-2.5-pro-preview-tts`) eklendi; (2) `js/koc.js` `canliOzet()` içine son 5 antrenman geçmişi (`DÜN` / `BUGÜN` etiketli) eklenerek canlı sesli Koç'un önceki günlerin sporunu görmesi sağlandı.

- 29 Aralık 2026, Gemini (Keşif YouTube ses açma düzeltmesi): `.ai-ust` 2. satırının `.ai-mini-is` (`Sesi aç` / `Kapat`) düğmelerini engellemesi `pointer-events: none` + `z-index: 26` ile çözüldü; `.elle-baslat` sonrası oynatma başlayınca `unMute` + `setVolume(100)` ve gerçek `muted` durumu düğme metniyle eşitlendi (`css/gemini.css`, `js/akis.js`, `js/akis-cubuk.js`).

- 29 Aralık 2026, Gemini (Paket 2 — Spor Koç 2.0 + Keşif YouTube & Dizi düzeltmeleri): (1) Yeni `js/koc-2.js` modülü ile hibrit erkek koç sesi (kota oldukça Gemini TTS `Charon` 24kHz WAV + bellek önbelleği, kota düşünce/çevrimdışı iOS erkek Türkçe ses `Cem`), sessiz WAV arka plan döngüsü + `navigator.mediaSession` kilit ekranı kartı ve `kocTick` kilit ekranı sürekliliği, profile bağımsız dinlenme deseni öğrenimi (`state.spor.coach.restStats` ana/izole/süperset medyanı), antrenman sonu geçmiş/hipertrofi/efor raporu (+ isteğe bağlı AI derin yorum) ve antrenman içeriği/zorlanmasına göre otomatik kurgulanan rehberli soğuma & mobilite planı eklendi (`js/koc.js`, `js/spor.js`, `js/app.js`, `css/gemini.css`); (2) Keşif YouTube ekran içi oynatma: `.elle-baslat` durumunda `.ai-mini` `z-index:3` ve `.ai-yan`/`.ai-dokun` `pointer-events:none` yapılarak YouTube oynat düğmesinin doğrudan dokunulabilmesi sağlandı (`js/akis-cubuk.js`, `css/gemini.css`); (3) `js/film.js` `mevcutIzlendi` canlı TMDB/TVmaze sezon bilgisini `f.progress` ile birleştirip doğru sezon/bölüm sonunu işaretleyecek şekilde düzeltildi.

- 29 Aralık 2026, Gemini (Paket 1 — Madde 1–8): Alperen'in onayıyla 8 kalemlik hata ve iyileştirme paketi tamamlandı: (1) `.kk-sade` (26px), `.lock-card` (24px), `.pg-kart` (22px) silindirik köşe hatası ve dar ekranda üst çubuk başlık sıkışması düzeltildi (`css/style.css`, `css/gemini.css`); (2) `js/ps-veri.js` `oyunBul()` alt başlık/koleksiyon eşleştirmesi eklendi (sıra numarası korumalı), `js/akis-yapim.js` etiketi ve kapak kelime kırımı düzeltildi; (3) `js/film.js` dizi üst aksiyonuna tek dokunuşla "✓ Mevcut sezonları izledim (puanla)" eklendi ve `getUpcomingTvAlerts()` 30 güne çıkarılıp sevilen diziler için "yeni bölümü X gün sonra geliyor" uyarısına bağlandı; (4) `js/akis.js` + `js/akis-cubuk.js` gömülü YouTube oynatıcısı `youtube.com` ile güncellendi, Düşük Güç Modu/autoplay engelinde 2.2 sn sonra `.elle-baslat` ile uygulama içi doğrudan dokunulabilir başlatma eklendi; (5) `js/app.js` `altCubukOturt()` klavye boyutu üst sınırı düzeltilip `#kocDock` hizalaması ve `focusout` repaint eklendi; (6) `js/akis-yapim.js` `yapimSec()` oy sayısı/özet/afiş puanlamasıyla yanlış kısa film eşleşmesini engelledi + İngilizce özet yedeği eklendi; (7) `js/satin-ara.js` + `js/satin-urun.js` ürün bulunamama nedenleri adım adım teşhis listesiyle (`adayYok.detay`) gösterilir hâle getirildi; (8) `js/akis-sayi.js` `yapimEkle` tüm haberlerde `metindenYapim()` yedeğini çalıştıracak şekilde güncellendi ve `scripts/fetch_feed.py` özet kuralına ücretsiz izleme/yayın haberlerinde platform adı zorunluluğu eklendi. Sırada Paket 2 (Madde 9: Spor Koç 2.0).
- 29 Aralık 2026, Gemini (Kozmetik Aşama 1+2+3): Alperen'in onayıyla tam ekran kozmetik denetim raporundaki tüm 3 aşama eksiksiz uygulandı: (Aşama 1 — `css/gemini.css`) WCAG AA kontrastlı aksiyon renkleri (`--green:#047857`, `--accent:#2563eb`, `--rose:#e11d48`, `--purple:#7c3aed`), iOS 16px input auto-zoom koruması + `:focus-visible` halkası + `90dvh` modal yüksekliği, `.timer-bar` (z:46) ↔ `.koc-dock` (z:44) dikey ayrımı ve `#metinPaneli` (z:100020) ↔ `#siparisKarti` (z:100000) katman ayrımı, Apple HIG 40–44px dokunma hedefleri (`.check-btn`, `.check-btn-sm::after`, `.ev-ayrinti summary`, `.yu-balon`, `.yu-sec`, `.fp-durum`, `.kt-oku`, `.uc-yildiz`, `.topbar .icon-btn`, `.set-row`), 11.5–12px tipografi tabanı + afiş scrim + `.ak-bas h1` `clamp()`, `#tepeZilSayi` ve `.kk-jarvis` düzeltmesi, Ana Ekran 12px dikey ritmi; (Aşama 2 — `manifest.json`, `index.html`, `css/style.css`) üçlü zemin rengi `#0b0f19` birleştirildi, 5 yüzey tokenı (`--surf-0..4`) ve 4 köşe tokenı (`--r-sm/md/lg/pill`) eklendi, `#syncLabel` 3 katmanlı `!important` savaşı kaldırıldı, `#settingsModal` 10–11px bağlantıları 12–12.5px ve 12px inputları 16px yapıldı, tüm `vh` modalları `dvh` oldu; (Aşama 3 — 30 `js/*.js` modülü) tüm 266 adet `<12px` JS içi yazı 12px'e çıkarıldı, en yoğun 7 modüldeki (`spor.js`, `beslenme.js`, `kitap.js`, `muzik.js`, `etkinlik.js`, `liste.js`, `akis.js`) tekrarlı satır içi stiller `css/gemini.css` `.al-*` yardımcı sınıflarına taşındı ve `.set-row` satırlarına `al-set-row` konforu eklendi.
- 29 Aralık 2026, Gemini (v9.48.5): Alperen'in onayıyla Dalga 2'nin 3 maddesi tamamlandı: (1) `js/app.js` içinden `akis.js` (~231 KB / 12 dosya) ve `satin.js` (~114 KB / 9 dosya) tembel `import()` ile açılıştan ayrıldı, `sw.js` iki aşamalı (önce çekirdek + statik, sonra 6'lı paket dinamik) önbelleğe alındı (`kayit_testi.mjs` uyumlu); (2) `scripts/fetch_feed.py` `en`+`deep` alanlarını `data/feed-detay.json`'a ayırıyor (~518 KB / %41 küçülme, `feed.yml` + `akis_takip.py` güncellendi), `js/akis.js` detayları isteğe bağlı `loadAkisDetay()` ile çekiyor (404 geriye dönük uyumlu); (3) `js/spor.js`'ten `js/spor-koc-sohbet.js` ve `js/spor-arsiv.js` ayrıldı, `js/firebase.js`'e `spor_arsiv_YYYY` yıllık Firestore arşivleme eklendi (önce yaz sonra sil kuralı, `bolumVeri` arşiv belgelerini açılışta yüklemez).
- 29 Aralık 2026, Claude (v9.48.4): arama önbelleği 24 saatten 1 saate indi (Alperen istedi, `js/internet.js`).
- 29 Aralık 2026, Claude: Dalga 1'deki `ev-zincir.yml` değişikliğinde zincir her turda kopuyordu (halka 30 dakikada uyanıyor, 55 dakika dolmadan duruyordu). Artık bir bekleme daha sıraya koyuyor. Gemini'ye istek: iş akışı zamanlamasını değiştirirken çağıran iş akışını da oku.
- 29 Aralık 2026, Claude (v9.48.3): v9.48.2 numarası iki kez kullanıldı (Gemini Dalga 1 ve Claude kart setleri). `sw.js` değişmediği için telefonlar yeni dosyaları almazdı; sürüm 9.48.3 yapıldı. Yeni sürüm vermeden önce güncel `main`'deki numaraya bak.
- 28 Aralık 2026, Gemini (v9.48.2): Alperen'in doğrudan onayıyla kapsamlı teknik denetim Dalga 1 yaması hazırlandı: `js/ucak.js` ve Worker `"ucak"` rotası tamamen kaldırıldı; `bildirim/worker.js` CORS başlığı `https://arsalperen.github.io` ile kilitlendi; `scripts/fetch_feed.py` kompakt JSON (`separators=(",", ":")`, ~246 KB tasarruf) yazacak şekilde güncellendi; `js/hareket.js`, `js/koc.js`, `js/gelen.js` ve `js/jarvis-kapi.js` kaçak/sık zamanlayıcıları düzeltildi; `smarthome.yml` + `ev-zincir.yml` gece kapalı / gün içi saatte bir (07:17-23:17 TR), `gise-haber.yml` günde 4 kez yapıldı; `js/internet.js` 24 saatlik Tavily `localStorage` önbelleği ve `js/satin-ara.js` ilk 3 aday sınırı eklendi; `js/app.js` çift `APP_VERSION` kaldırıldı. Alperen manuel güvenlik adımlarını (2. Gemini API anahtarı Actions'a, referrer kısıtı, eski PAT iptali, `YEDEK_SIFRE`) tamamladı. Claude'dan istek (Dalga 2): (1) `js/app.js` 122 statik import'un `showView` bazlı dinamik `import()`'a geçirilmesi + `sw.js` çekirdek-öncelikli önbellek, (2) `js/spor.js` (3.685 satır) bölünmesi ve yıllık `spor_arsiv_YYYY` Firestore arşivlemesi, (3) `feed.json` içindeki `en`+`deep` alanlarının async detay dosyasına ayrılması.
- 28 Aralık 2026, Claude: Gemini artık güncellemeyi tek `.py` olarak verir (`tools/gemini_sablon.py`, AI_KURALLARI §2). Sürümü ve testleri betik yapar; Alperen yalnız çalıştırır.
- 28 Aralık 2026, Claude: güncelleyici 2.2. `yama` tek komutu eklendi; kod değişen her gönderim önce `gemini/...` dalında test edilir, geçmezse canlıya gitmez. Yama biçimi aynı. Alperen, istediği değişikliklerde Gemini'nin Claude alanına da girmesine onay verdi (bu istek için).
- 28 Aralık 2026, Claude: ortak çalışma düzeni kuruldu. Görünüş için `css/gemini.css` açıldı; güncelleyici 2.1 parça değiştirmeyi (`DEGISTIR`) biliyor ve eski koddan üretilmiş tam dosyayı reddediyor. Gemini'den istek: üzerinde çalıştığın ekranı yukarıdaki tabloya yaz.

## Dalga 2: Dinamik yükleme, feed detay ayrımı ve spor arşivleme (v9.48.5 — 29 Ara 2026, Gemini)
Alperen'in doğrudan onayıyla Dalga 2'nin 3 mimari maddesi uygulandı:
- **Tembel yükleme ve iki aşamalı Service Worker (`js/app.js`, `sw.js`):** `js/akis.js` (12 dosya, ~231 KB) ve `js/satin.js` (9 dosya, ~114 KB) açılışta peşin import edilmek yerine ilgili ekrana girildiğinde literal `import("./...?v=...")` ile yüklenir (`akisYukle`, `satinYukle`; Ayarlar ve derin linkler için hafif proxy'ler korunur). `sw.js` önce çekirdek kabuk + statik `from` grafiğini, ardından keşfedilen dinamik `import()` parçalarını 6'lı gruplarla önbelleğe alır (`kayit_testi.mjs` tam çevrimdışı kurulum şartı korunur).
- **`feed.json` `en` + `deep` ayrımı (`scripts/fetch_feed.py`, `.github/workflows/feed.yml`, `scripts/akis_takip.py`, `js/akis.js`, `js/akis-ilk.js`, `js/akis-sayi.js`):** `fetch_feed.py` bir sonraki `feed.yml` çalışmasında `en` ve `deep` alanlarını `data/feed-detay.json` dosyasına yazar (~518 KB / %41 küçülme), `feed.json` kartlarına hafif `deepLen` bırakır ve sonraki turlarda eski `feed-detay.json` verisini kaybetmeden birleştirir. `js/akis.js` detay kartı açılınca, İngilizceye geçilince veya sesli okumada `loadAkisDetay()` ile tek seferde çeker; dosya henüz oluşmadan önceki sürede kart içi `en`/`deep` yedeğine düşer.
- **`js/spor.js` bölünmesi ve yıllık Firestore arşivleme (`js/spor.js`, `js/spor-koc-sohbet.js`, `js/spor-arsiv.js`, `js/firebase.js`):** AI Koç sohbeti `js/spor-koc-sohbet.js` ve yıllık arşivleme `js/spor-arsiv.js` olarak ayrıldı; `js/spor.js` tüm 93 dışa aktarımı koruyan cephe (facade) olarak kalır. `js/firebase.js` `bolumVeri()` içinde `spor_arsiv_*` belgelerini atlar (açılışta indirmez) ve `writeSporArchiveYear` / `readSporArchiveYear` / `listSporArchiveYears` sunar. Önceki yıllara ait ve 90 günden eski antrenmanlar Spor > Geçmiş altından tek dokunuşla `rooms/{oda}/bolumler/{sahip}__spor_arsiv_{YYYY}` belgesine taşınır (önce arşive yaz, başarı doğrulanmadan aktif `history`'den silme).

## Performans, pil, kota ve güvenlik paketi (v9.48.2 — 28 Ara 2026, Gemini)
Alperen'in doğrudan onayıyla yapılan kapsamlı kod denetiminin 1. dalga uygulamasıdır. Tüm değişiklikler `tools/kalite_kontrol.py` (0 hata, 0 uyarı) ve birim testleriyle doğrulanmıştır:
- **Uçak kontrolü tamamen kaldırıldı:** `js/ucak.js` silindi; `js/app.js`'ten `ucakKur`/`ucakSor` import, çağrı ve `window` export'u, `bildirim/worker.js`'ten `GOK`, `gokBellek`, `ucaklar()` ve `g.is === "ucak"` rotası temizlendi.
- **Cloudflare Worker CORS kilidi (`bildirim/worker.js:24`):** `Access-Control-Allow-Origin: "*"` yerine yalnız `https://arsalperen.github.io` kabul edilecek şekilde sıkılaştırıldı.
- **`feed.json` kompakt yazım (`scripts/fetch_feed.py:872`):** `indent=2` yerine `separators=(",", ":")` kullanılarak `data/feed.json` boyutundan ~246 KB (saf girinti boşluğu) düşüldü. (`en` ve `deep` alanları 9 `akis-*.js` modülü tarafından senkron okunduğu için bozulma olmaması adına Dalga 2'ye bırakıldı.)
- **Kaçak ve sık `setInterval` düzeltmeleri (iPhone pil/CPU):**
  - `js/hareket.js`: Sürekli 500 ms dönen `setInterval(tik, 500)` yerine yalnız aktif seans (`endAt > 0`) varken çalışan `saatKur()` / `saatDurdur()` eklendi.
  - `js/koc.js`: Sürekli 1 sn dönen `setInterval(kocTick, 1000)` yerine yalnız aktif antrenman (`getSession()`) varken çalışan `kocTimer` / `kocTimerDurdur()` eklendi.
  - `js/gelen.js`: `zilCiz` döngüsü 3 sn'den 15 sn'ye seyreltildi (görev rozeti hâlâ hızlı güncellenir, 5 kat az uyanma).
  - `js/jarvis-kapi.js`: Arka plan Worker yoklaması 4 dk'dan 15 dk'ya çekildi (`visibilitychange` ve `focus` anında tazeleme korunur).
- **Otomasyon cron seyreltmesi:**
  - `.github/workflows/smarthome.yml`: `17,47 * * * *` (48/gün) → `17 4-20 * * *` (07:17–23:17 TR, gece kapalı, gün içi saatte bir = 17/gün).
  - `.github/workflows/ev-zincir.yml`: Gece 00:00–06:59 TR arası yeni tarama başlatmama koruması eklendi ve minimum aralık 25 dk → 55 dk yapıldı.
  - `.github/workflows/gise-haber.yml`: `25 5-20 * * *` (16/gün) → `25 6,10,14,18 * * *` (09:25, 13:25, 17:25, 21:25 TR = 4/gün).
- **Tavily kota koruması (`js/internet.js`, `js/satin-ara.js`):** `aramaSonuc()` ve `aramaGorsel()` içine 24 saatlik `localStorage` önbelleği (`arslanlife_tavily_cache`, en çok 40 sorgu) eklendi; `zenginlestir()` içindeki otomatik `tamamla()` çağrısı 6 aday yerine ilk 3 adayla sınırlandı.
- **Kod ve doküman hijyeni:** `js/app.js` içindeki çift `APP_VERSION` tanımı kaldırılıp `js/state.js`'ten import edildi; `PROJE_DURUMU.md` içindeki eski `Bilinen sorunlar` (çift `APP_VERSION`, `sw.js 8.1.0`) ve sürüm geçmişi güncellendi. `videoGunluk` Alperen'in kararıyla 15 olarak bırakıldı; ana ekrandaki 30 kart şimdilik korundu.
- **Alperen'in tamamladığı manuel güvenlik ve kota adımları (28 Ara 2026):** GitHub Actions `GEMINI_API_KEY` ayrı ücretsiz Google Cloud projesinden 2. anahtara taşındı; telefondaki Gemini anahtarına `https://arsalperen.github.io/*` HTTP referrer kısıtı eklendi; eski GitHub PAT iptal edildi; Firebase Auth ve `YEDEK_SIFRE` gecelik yedek doğrulandı.

## Akışta haberin tarihi (v9.43.0)
- Haber kartının üst satırında yazının zamanı ("bugün 04:15", "dün 22:10", "26 Aralık"). Asıl olay yazıdan en az 4 gün eskiyse ve metinde zamanı yazıyorsa küçük sarı "Olay eski: …" etiketi (`eskiOlay`; derleyicide `eski_olay`, telefondaki çeviride de). Daha önce işlenmiş kartlarda etiket yok, yalnız tarih.

## Haberde anılan film bağlanır (v9.42.0)
- Sunucuda yapay zekâdan geçemeyen (kota) kartlarda film adı çıkarılmadığı için "Filmi incele" düğmesi yoktu. Telefondaki çeviri artık `yapimlar` ve `oyunlar` da ister; ayrıca "'Ad' filmi/dizisi" diye yazan işlenmemiş kart doğrudan bağlanır (`metindenYapim`, `js/akis-sayi.js`).

## Akışta yeni haber bildirimi (v9.41.0)
- `scripts/akis_takip.py` (feed.yml): taramada yeni Türkçe haber geldiyse açık bildirimi olan her kişiye tek bildirim (en önemli iki başlık), en sık 3 saatte bir; sessiz saatte bekleyen eskisinin yerine yenisi geçer. Kapatmak: "Hangi haberler gelsin?" altında "Akışta yeni haber". Görülen kimlikler `radar/akis_bildirim` belgesinde. Gerçek telefonda denenmedi.

## Akışta hızlı atlama (v9.40.0)
- Sayacı yana sürükleyince kartlar arasında gezilir, bırakınca oraya gidilir; dokununca başlık listesi açılır (`js/akis-atla.js`). Atlanan kartlar "görüldü" sayılmaz. iPhone'da denenmedi.

## Ana ekran ve planlama düzeltmeleri (v9.36.0, büyük inceleme A maddeleri)
- Etkinlik uyarısı artık etkinlikten önce ulaşır: gece sessizliğinde kalan erken etkinlik akşamdan (21:00) söylenir. Sunucu yedeği eşin planını diğerine göndermez; biten taksit hatırlatılmaz.
- Elle iş ekleme tek yoldan (`gorevEkle`): JARVIS yetkisine bağlı değil, eşe haber gider. Saatli görev hatırlatmasını eşin sırasına da telefon koyar, sunucu yedeği de saatli görev, özel gün ve ilaç saatlerini kurar (`brifing.js > saatliKayitlar`).
- Görev okuyucu: "12.50" saat sayılmaz; "5 ocak", "akşam 8'de" anlaşılır. Silinen tekrarlayan plan Silinenler'den bütün günleriyle döner.
- Gizlenebilir kart listesi `state.js > KARTLAR`; yeni ana ekran kartı eklerken `EK_KARTLAR` ve Hepsi'ye de yazılır. Test: `tools/plan_testi.mjs`.

## Para, satın alma ve seyahat düzeltmeleri (v9.37.0, büyük inceleme, dışarısı ve para kolu)
- Bütçe: kategori başına zaman damgası `budgets._z` (`butceYaz`, `mergeButce`); yazarken mutlaka `butceYaz` kullan.
- Gezi: rezervasyon, plan ve bavul maddeleri `mergeTrips` ile tek tek birleşir; madde silerken `trip.silinen[id]` yaz, maddeyi değiştirirken `u` damgası koy.
- Satın alma: çok ürünlü siparişte iade/teslim e-postası yalnız adı geçene; 3 günden eski fiyat "Al" demez; iade edilenin harcaması sorularak silinir.
- Fatura ve kart: işaretlemeye başlamış kişide açık aylar altı aya kadar görünür; her kartın ekstresi ayrı fatura (`kartFaturasi`).
- Harcama düzeltme, tümünü gösterme, boş kategoriye bütçe; rezervasyon düzenleme; yapay zeka mekan önerisinde "doğrulanmadı" ve konum kaydedilmez; Gişe'de yarım okunan site korunur.
- Test: `tools/para_testi.mjs`. iPhone'da, gerçek e-posta ve ekstreyle denenmedi.

## Keyif ve bilgi düzeltmeleri (v9.35.0, büyük inceleme C1-C29)
- Akış: yapay zeka hakkı bitince Seyahat önceki onaylı kartlarla dolu kalır; cevap vermeyen video günlük bütçeden düşmez; linkten kart sayfa okunmadan yazılmaz; çeviri bekleyen ve yenilenemeyen haber sondaki kartta yazar; etkinliğe aktarma hazır form açar; boş dönen kaynaklar `feed.json` `kaynakBos` alanında.
- Film: Arslan Ödülleri oyları aday listesi değişince kaybolmaz (tören şubat sonuna kadar açık); eşin izlemeleri 180 güne kadar gelir; "Daha fazla" altında Mini festival ve Yönetmen yolu; tarih silme geri alınır; dizi özeti TVmaze metnine dayanır.
- Müzik: katalogda bulunamayan şarkılar doğrulanmamış liste olarak yüklenmez; silmelerde geri al; günlük hak bitince kendiliğinden denemeler 3 saat durur.
- PlayStation: açık depodaki eski oyun listesi (`data/ps5-owned.json`) silindi (git geçmişinde duruyor); ücretsiz oyun fiyat işini düşürmez; anahtar süresi bitmeden bir hafta önce bildirim; rehber işi en çok 16 model hakkı kullanır.
- iPhone'da ve gerçek Netflix dosyasıyla denenmedi.

## JARVIS ve akıllı ev düzeltmeleri (v9.35.1, büyük inceleme Paket 2)
- Cihaz onayı: düğme 10 dakika sonra kapanır; "Komut gönderildi" yalnız gönderim başarılıysa yazar. Onay yazısını model değil uygulama kurar (`CIHAZ_SOZ`, `sahneOzeti`). JARVIS hava temizleyiciyi `power_on`/`power_off` ile açıp kapatır.
- Ev uyarıları türüne göre karşılaştırılır (`uyari_imzasi`): değişen sayı yeni uyarı sayılmaz, aynı tür 6 saatte bir gider. Hata kodu ayrı türdür.
- Gün söylenmeyen ve saati geçmiş hatırlatma yarına kurulur (sunucu ve uygulama). `KOD` kalıbı iki yerde aynıdır (`js/jarvis.js`, `bildirim/jarvis.js`).
- Sesli JARVIS internet aramasından sonra yalnız `ARAMA_SONRASI` işlerini yapar.
- Akıllı ev iş akışlarında paket sürümleri sabittir; yükseltirken elle deneyin.
- Sessiz saatlerde istisna istenmedi (28 Aralık). Gerçek cihaz komutu henüz denenmedi.

## Tartı denetimi ve beden-sağlık bulguları (v9.38.0)
- `js/tarti-denetim.js`: ölçüm, önceki 21 gündeki son 3 kaydın ortancasından fazla saparsa kaydedilmez (bir günde yağ 1,5 puan, kilo ya da yağsız kütle 2,5 kg; ara uzadıkça pay büyür). En az 2 eski kayıt yoksa denetim yok.
- Kart (Vücut) ve ana ekran uyarısı: yeniden tartıl, "Doğru, kaydet" ya da "Kapat". Kestirme paketinde günün akla yatkın ilk ölçümü alınır. Denetimden önce kaydedilmiş son 3 günün şüpheli ölçümü kenara alınır. Sunucu bildirimi yok: uyarı uygulama açılınca görünür.
- Test: `tools/tarti_denetim_testi.mjs`.
- İncelemeden düzeltilenler: antrenman silinmesi ve boş kayıt, silme/ekleme geri alma, rekor ve ortalama kuralları, barkod ve yerel öğün tahmini, ilaç saatleri (bildirim sunucusuyla 7 gün ileri), uyku ve tahlil ekranı.
- Açık kalan: spor bölümünün boyutu (Firestore 1 MB; bağlantı testi 600 KB üstünde uyarır, arşivleme yapılmadı), uzun aradan sonra ağırlık önerisi (karar bekliyor), takviye sayımı ve "aldım" kaydı (karar bekliyor), cinsiyete göre tahlil aralıkları, eşe gönderilen öğünü geri alma, su saatleri.

## Kayıtlar kaybolmasın (v9.34.2, büyük inceleme Paket 1)
- Kişisel kayıt: bulut bir kez okunmadan yazılmaz. Gönderilmemiş kayıt varken buluttaki eski kopya telefondakinin yerine geçmez; iki tarafta da değişiklik varsa birleşir (`js/kisisel-birlestir.js`, `meta.esit`). Aynı anda iki cihazda değişen bölümde, bir tarafta silinen madde birleşirken geri gelebilir.
- Depo doluysa önce yeniden inebilen kopyalar silinir; yine yazılamazsa uyarı çıkar, kayıt buluta gitmeye devam eder.
- "Yedek yükle": kişisel kayıtlar yedeğe döner (bulutta da). Ortak kayıtlarda yalnız silinmiş ya da kaybolmuş olanlar geri gelir.
- `sw.js`: yeni sürüm, uygulamanın bütün dosyaları inmeden devreye girmez.
- Test: `tools/kayit_testi.mjs` (CI'da çalışır). iPhone'da denenmedi.

## Ana ekran (v9.32.3)
- Ana ekrandaki JARVIS yazı kutusu kaldırıldı (ALPEREN, 28 Aralık 2026): alttaki JARVIS düğmesi yeter. Evdeki düğmelerden gelen cevaplar yine `#aiCommandPreview` içinde görünür. Ana ekran düzeni ve görünümü bunun dışında değişmesin.

## Açılış ağırlığı ve kota israfı (27 Aralık 2026)
- Uygulama simgeleri 256 renge indirildi (her biri ~500 KB yerine 140-170 KB). Yeni simge eklerken de küçültüp ekle.
- `JARVIS sınavı` yalnız `?v=` etiketi değişen PR'da soru sormaz; günlük hak biten modellerde beklemeden durur.
- Denendi, eklenmedi: bütün modüller için `modulepreload` açılışı hızlandırmadı.

## Amaç

ArslanLife, Alperen ve Zeynep'in **günlük hayatındaki her işi** tek yerden yapan kişisel yaşam
işletim sistemidir: sağlık ve spor, beslenme, ev ve akıllı ev, finans ve alışveriş, eğlence (film,
müzik, kitap, oyun), seyahat, etkinlikler, bilgi akışı ve JARVIS asistanı.
bunlardan yalnızca biridir. Maliyet 0 TL, platform iPhone ana ekranına kurulan PWA.

## Tüm vücut planı (v9.18.0, `js/tum-vucut.js`, `js/tum-program.js`)
- Spor ekranında hafif düzenin üstündeki "Programımı kur" kartıyla açılır: `coach.plan = "tum"`, `profileGoal.hafif = false`, `profileGoal.nazik = true`. Boy, kilo, hedef ve korunan bölge yalnız telefonda girilir; **koda, nota ya da PR'a yazılmaz**. Plan kurulmayan telefonda hiçbir şey değişmez (`tools/tum_testi.mjs` ve elle karşılaştırma).
- `tum-vucut.js` veri dosyasıdır: hareketler, A/B/C günleri, kas hedefleri, ağrı kuralları. `tumProgram()` `getGunProgrami()` ile aynı biçimi döndürür; ekran, koç ve müzik ayrı bir yol bilmez.
- Süre: üst vücut açıkken gün yaklaşık 50 (ALPEREN istedi, 40 az geldi), kapalıyken 35 dakika. İlk haftalarda ve aradan sonra set azalmaz, tempoyu kendileri ayarlar. Ekranda doktor hatırlatması yoktur (ALPEREN'in kararı).
- Günler takvime bağlı değildir: son kaydın `planGun` harfinden sonraki gelir. Kaçan gün anılmaz. Haftanın dördüncü günü hafifler, sekiz günü aşan aradan sonra kilo yüzde on aşağıdan başlar.
- Üst vücut kurulumda açık gelir (ALPEREN'in kararı). `coach.ustAcik` kapatılırsa programa hiç üst vücut hareketi girmez; Program ayarları'ndan değişir. `coach.koru` bölgesini zorlayan hareket programda, yedeklerde ve koçta yoktur; elle yazılırsa uyarılır (`riskNotu`), alışkanlık olarak geri dönmez. Yeni hareket eklerken bu listeyi ve `TUM_KAS`, `FORM` tablolarını güncelle.
- **Nazik** düzen: toplam hedef ve kalan kilo hiçbir ekranda, brifingde ya da yapay zekâ metninde yazmaz. Yalnız sıradaki üç kiloluk adım (`sonrakiAdim`) ve haftalık ortalama görünür, artış kırmızı olmaz, günlük açık 500'ü geçmez, protein hedef kiloya göredir. Hedef kilo sağlıklı aralığın altındaysa kurulum kabul etmez.
- Adım hedefi (`coach.adimGun`, `coach.adimHedef`) kişinin üç günlük ortalamasından kurulur, tutunca iki haftada bir 1.000 büyür, 8.000'de durur. Adım elle yazılır.
- `muscleOf()` artık "Machine" içindeki "chin" harflerini sırt saymaz.

## Satın alma (v9.15.0, `js/satin*.js`)

- **Tek kayıt, altı durak**: `shared.priceWatch` aynı yerde durur, `asama` ile ilerler: istek (model belli değil), bekle (vitrin), yolda, iade (14 gün), evde, verildi. `asama` olmayan eski kayıt "bekle" sayılır. Süresi biten iade evde sayılır (`durak`), ekran açılınca kayda da yazılır.
- **Dosyalar**: `satin-veri.js` (kayıt, karar, hedef, enflasyon, iade, bugünün işleri; ekran çizmez), `satin-ara.js` (yapay zekâ ve arama), `satin.js` (ana ekran), `satin-urun.js` (ürün, aday, aldım, iade), `satin-ev.js` (fotoğraf, oda, eşya, liste dosyası), `satin-kur.js` (kestirme ve Gmail betiği), `satin-cizim.js` (simgeler), `satin-ar.js` (USDZ kutu), `satin-tam.js` (sayfa yığını, düğme adları `sa` ile başlar).
- **Kural**: fiyat, resim ve adres yapay zekâdan alınmaz; o yalnız gerçek listeden sıra numarası seçer ve yazı özetler. Karar (`karar`) hesapla çıkar, dayandığı gün sayısını söyler. Şikâyet yalnız kaynağı olan yazıdan gelir, sayısı yazılır.
- **Yol gösterme (v9.19.0)**: model belli değilse `ihtiyacAnla` (en çok 1500 harf, 3 soru) sonra `yolGoster` internette araştırır ve kayda `rehber` yazar: tür, neden, uymayan tür, yeten özellikler, gereksizler, yanında gerekenler, uyarılar, kiralama. Yazılardan gelmeyen özellik "genel bilgi" diye işaretlenir; marka ve fiyat yazdırılmaz. `adaylariBul` arama sözünü ve ölçütü rehberden alır. Araştırma olmazsa adaylar eskisi gibi gelir. `danis` sayfadaki soruyu cevaplar, şart değiştiyse araştırma ve adaylar yenilenir (`sohbet`, son 6).
- **Adaylar (v9.21.0)**: `gercekAdaylar` sırayla sunucunun fiyat sitesi sonucu, mağaza ürün sayfaları (`urun-oku` ile ad, fiyat, resim), arama metni. Hiçbiri olmazsa kayda `adayYok` (neden ve arama sözü) yazılır; sayfada neden ve mağazalarda arama bağlantıları görünür. Yapay zekâ adres ve resim üretmez.
- **Karşılaştırma (v9.23.0)**: en çok 6 aday alt alta (tam ad, resim, özellikler); "Bilinmiyor" kalanlar ürün başına aramayla tamamlanır (`tamamla`, aday başına bir arama). `elleEkle` kişinin yapıştırdığı linki karşılaştırmaya katar (en çok 8). `sartEkle` ek şartı `ekSart`a yazar, rehberin eşiğini ve arama sözünü daraltır, yeniden araştırmaz; uyan yoksa süzülmemiş liste gösterilmez. Sunucu `urun-ara` artık Akakçe ile Amazon aramasını birlikte okur (`amazonCoz`; gerçek Amazon sayfasıyla denenmedi).
- **Hız (v9.27.0)**: yapay zekâ çağrılarında `toplam` süre sınırı ve büyük modelde `quick` (az düşünme); sunucu istekleri `sinirli` ile kesilir. `adaylariBul` adayları hemen kaydeder, resim ve eksik özellik `zenginlestir` ile arkada dolar. Süreler kayıtta `sureler` alanında, sayfanın altında yazar. Gerçek servislerle süre ölçülmedi.
- **Süzme (v9.29.0)**: inç, jant ve R ölçüsü şartı `olcuUyar` ile kodda elenir. Aday seçimi büyük modelde olmazsa hızlı modelle yinelenir; ikisi de olmazsa `suzulmedi` uyarısı görünür.
- **Mağazalar (v9.47.0)**: `urun-ara` Akakçe+Amazon; `site` ile Hepsiburada, Trendyol, n11 ayrı istek (`gomuluCoz`). Sayfa vermeyen mağaza arama servisinden tamamlanır. Gerçek sayfalarda denenmedi.
- **Arama sözü (v9.47.0)**: ürün çıkmazsa `aramaCevir` mağazada bulunacak sözü kurar (araba modeli yerine lastik ölçüsü gibi; rakamlar yazılarda geçmeli) ve bir kez daha arar.
- **Aday kartı (v9.47.0)**: iki kez dokunmak mağaza sayfasını açar. Özellikler ürünün kendi sayfasından (`urun-oku` > `teknik`, `teknikCoz`) okunur, okunamazsa aramadan; yapay zekâ sıra numarasını karıştırırsa ad eşleşmesi (`adaUyan`) düzeltir.
- **Fiyat beklemeden (v9.45.0)**: fiyatı olmayan "bekle" kaydı açılınca linki varsa `sayfadanFiyat` (sunucu `urun-oku`) okur; linki yoksa kayıt "istek"e döner ve adaylar hemen aranır (çeşit, `ekSart` olur). Sabah taraması yalnız sonraki fiyat değişimleri içindir.
- **Eski nesne hatası (v9.44.0)**: bulut birleştirme (`mergeById`) kayıtları yeni nesneyle değiştirir; `yaz` artık güncel kayda da yazar, yoksa uzun süren aramanın sonucu kaybolur. Uzun iş yapan yeni kod da aynı tuzağa dikkat etsin. Resmi olmayan adaya `internettenResim` (Tavily görseli, marka eşleşirse) konur ve "resim internetten" yazar.
- **Fotoğraf**: dörderli gider, yalnız metin saklanır, görüntü hiçbir yere yazılmaz. Aynı ad ve oda ya da modelin aynı olanı yeni kayıt açmaz, boş alanı doldurur.
- **Satış (v9.46.0, `js/satis.js`, `satis-ara.js`, `satis-veri.js`)**: Satın alma ekranında "Satılacaklar". Kayıt yine evdeki eşyadır, `satis` alanı taşır (`durum`: bekliyor, ilanda, satildi). Toplu ekleme: fotoğraf, yazı listesi, evdekilerden seçme. `satisArastir` ikinci el ilanlarını ve sıfır fiyatını arar; model yalnız yazıları gösterir, tutar o yazıda geçmiyorsa sayılmaz, aralık `fiyatHesapla` ile kodda çıkar. Platform ücretleri `satis-veri.js` içinde yazılı, 28 Aralık 2026'da okundu (Dolap ve Gardrops ücretleri üçüncü taraf sayfadan): değiştirirken yeniden oku. Test: `tools/satis_testi.mjs`. Gerçek arama sonuçlarıyla ve iPhone'da denenmedi.
- **Tarama**: `scripts/fetch_price_watch.py` bekle, yolda ve iade kayıtlarına bakar. Geçmiş silinmez, yalnız değişince nokta eklenir (`p: 0` satışta yok). Yüzde 3 altındaki düşüş haber olmaz. Bildirim dört konudadır: hedef ya da dip fiyat ve stok, paket, iadenin son günü, garanti bitişi. Kural testi: `python tools/fiyat_testi.py`.
- **Sunucu** (`bildirim/urun.js`): `urun-ara`, `urun-oku`; kapı yolları `/al` (paylaş menüsü) ve `/posta` (Gmail betiği). E-postadan adres, telefon, kart ve bağlantı satırları atılır, doğrulama kodlu e-posta okunmaz, metin saklanmaz. `/posta` yalnız "tamam" derse betik e-postayı bitmiş sayar.
- **Enflasyon**: `TUFE` tablosu gömülüdür (TCMB), tarama yenisini ekler.
- Denenmedi: fiyat sitesinin ürün sayfasında satıcı, kargo ve stok okuma; sunucunun fiyat sitesine erişimi (engellenirse internet araması devreye girer); gerçek mağaza e-postaları; iPhone'da AR.
- Simgeler `icons/esya/`: Microsoft Fluent Emoji 3D (MIT). Beyaz eşya ve mobilya çizimleri bizimdir, renk alır.

## Açılış uyarısı ve hata metni (v8.92.2)

- 3,5 saniyede açılmayan uygulama artık "Açılış Hatası" demez, "Yükleniyor…" der. Kırmızı uyarı yalnız modül yüklenemeyince (`__arslanAcilamadi`) ya da gerçek hatada çıkar; açılış bitince `__arslanAcildi` düğmeyi kaldırır.
- Firestore'un "Could not reach Cloud Firestore backend" yazısı bağlantı kopmasıdır, hata günlüğüne girmez; küçük aksamalara yazılır.
- Metin kopyalatan yer `window.__arslanKopyala(metin)` kullanır, olmazsa `window.__arslanMetinPaneli(...)` açar. İkisi de index.html'dedir, app.js açılmasa da çalışır. `prompt` ile metin verme.

## Gişe (v9.13.0)
Etkinlik bölümü baştan kuruldu. `view-etkinlik` artık Gişe'dir; ajanda ve özel günler `view-takvim` içine taşındı, kayıtlar aynı yerde (`shared.events`).
- **Tarama** (`.github/workflows/gise.yml`, günde üç kez): `scripts/gise.py` Biletinial, Biletix ve Bilet Takvimi'ni okur, aynı geceyi tek kayıtta birleştirir → `data/gise.json` (kısa alanlar) ve `data/gise-ara.json` (yalnız taramanın belleği, telefon okumaz). Tür ve benzer adları Gemini tamamlar, bilinen kayıt yeniden sorulmaz. Bir site cevap vermezse onun son bilinen kayıtları durur. Haberden etkinlik çıkarılmaz.
- **Alanlar**: `seans[].an` gerçek saat bilinmiyorsa yalnız gündür, saat uydurulmaz. `s: [satıcı, fiyat, var|az|yok|yakinda, adres]`, `sat` satışın açılacağı an, `kat: [grup, fiyat, yer, dolan, hizmet bedeli]`, `iade` son iade saati (yazmıyorsa null). Sergi ve çocuk oyunu alınmaz (`istenmez`).
- **Kişisel iş**: `scripts/gise_kisisel.py` takip edilen adları, kayıtlı seyahatlerin şehirlerini ve bildirimleri işler; yalnız `radar/gise-takip`, `gise-gezi`, `gise-durum` belgelerine yazar. Günlüğe ad ve şehir yazdırma. Bildirimler ileri tarihle sıraya girer, durum değişince geri alınır (`ps_kisisel.zamanla`).
- **Türkiye araması** (`scripts/gise_tr.py` → `data/gise-tr.json`): Biletix'in açık listesi ve Bilet Takvimi'nin site haritası. Satır `[ad, an, şehir, salon, adres, dolu]`; bilinmeyen alan boş kalır. Telefon yalnız arama açılınca indirir (`trYukle`). Bilet Takvimi adları adresten okunduğu için Türkçe harfsiz olabilir, her taramada 60 sayfa açılıp tamamlanır.
- **Ankara'ya gelince haber ver**: takip kaydında `yer: "ankara"`. `gise-haber.yml` 08.25-23.25 arası saat başı `gise_kisisel.py haber` çalıştırır: yalnız yeni tarihe bakar, sıradaki öteki bildirimlere dokunmaz. Takibe yeni alınan adın o gün zaten görünen tarihleri haber sayılmaz (`gise-durum.adlar`). Bildirim `?open=etkinlik&t=<kod>&bilet=1`.
- **Kişisel işin kaynakları**: sanatçının Songkick sayfası MusicBrainz'den, orada bağ yoksa Wikidata'dan (P3478) bulunur; ikisi de tarayıcı kılığındaki isteği kısar, `ACIK` başlığı kullanılır. Türkiye şehrinde Biletix, Biletinial ve Bilet Takvimi, yurt dışında Songkick ve Classictic okunur. Günlük yalnız sayı yazar. `gise.yml` bir daldan elle çalışınca yalnız kişisel adım koşar.
- **Kayıtlar**: `shared.gise` (`tip`: izle, oy, takip, ilk), `shared.kocan` (`tip`: koc, soz). Bilet alanları etkinlik kaydında ayrı durur: `fiyat`, `adet`, `kapi`, `blok`, `sira`, `koltuk`, `kapiSaat`, `iade`, `kod`. Bilet görüntüsü `radar/bilet_<id>` ve telefonda `arslanlife_bilet_<id>`; `biletTemizle` eskileri kaldırır. Geceden fotoğraf `radar/kocan_<id>`.
- **Puan** iki kişi için ayrı (`uyum`): biri hiç istemiyorsa öne çıkmaz. `neden()` yalnız gerçek kayda dayanan cümle kurar, iz yoksa bunu söyler.
- **Gece**: `planKur` perdeden geriye sayar; saati belli olmayan gecede plan yok. Biten biletli gece `kocanIsle` ile deftere geçer, kimlik `k-<etkinlik>` olduğundan çıkarılan geri gelmez.
- **Maç satışı** (`macEvre`): 6, 5 ve 4 gün önce 10.00 tahmindir, ekranda tahmin yazar.
- Adresler: `?open=etkinlik&g=<id>[&bilet=1]`, `&koc=<etkinlik>`, `&sayfa=takip|gezi`. Eski `ajanda` ve `ozel` adresleri Takvim'e gider.
- Kaldırılanlar: `fetch_ankara_events.py`, `ankara-events.yml`, `data/ankara-events.json`. Kayıtlı `ankaraRadar` verisine dokunulmaz.
- Test: `tools/gise_testi.mjs`, `tools/gise_testi.py`.

## Tepedeki zil (v9.8.0, `js/gelen.js`)

- Kırmızı sayı `kalanIs()` ile gelir, ana ekrandaki simgenin sayısıyla aynıdır; bildirim sayısı değildir. Yeni bildirimi mavi nokta gösterir. İkisini karıştırma.
- Gelen bildirimleri sunucu tutar (`bildirim/worker.js`, `gelen` tablosu, kişi başına üç gün ve en çok 60 kayıt), çünkü iPhone bildirimi `sw.js`'e uğratmadan kendisi gösterir. Yalnız telefona ulaşan yazılır; aynı etiketli bildirim öncekinin yerine geçer.
- Görülen son kayıt telefonda durur (`arslanlife_gelen`). Liste `suzgec.js`'ten geçer. Test: `tools/kapi_testi.mjs`.

## Bulut doluluğu (v9.7.0)

- Gece yedeği (`scripts/firestore_yedek.py`) her belgeyi zaten okur; boyları orada toplanıp `radar/doluluk` belgesine yazılır (`bayt`, `tur`, `gunler` son 60 ölçüm). Dizinler dahil yaklaşık değerdir. Ayarlar'ın ilk sayfasında çubuk olarak durur. Yeni fotoğraf belgesi türü eklenirse ön eki `doluluk()` içine yaz.

## Tekrarlayan planlar (v9.3.0, `js/tekrar.js`)

- "Her pazar 10'da pilates" gibi düzenli kayıtların kuralı `shared.seriler` içindedir; önündeki günler (62 gün, her gün ve hafta içi olanlarda 21) `shared.events` içine gerçek kayıt olarak yazılır (`seri`, `seriGun`). Ajandayı okuyan her yer böylece kendiliğinden çalışır. `seriEsle` aynı durumda yeniden çalışınca hiçbir şey değiştirmez; kimlik ve zaman kuraldan çıkar, iki telefon ikilemez.
- Serinin tek günü değişirse kayıt `seriOzel: true` alır; tek günü silinirse gün `atla` listesine de yazılır (silme işareti 30 günde ayıklanır). Seri değişince `updatedAt` yenilenip `seriEsle(s)` çağrılır; olayı doğrudan silme.
- Saati farklı günler ayrı seridir ama ad ve kişi aynıysa tek plan sayılır (`kardesler`): yer, süre, kişi ve silme hepsine uygulanır, `hangiGun` yalnız birini seçer. Söylenip yazılmayan gün `eksikGunler` ile bulunur, model bir kez uyarılır.
- Liste gösteren ekran `tekil(liste)` kullanır: aynı seriden yalnız sıradaki gün görünür. Simge `catIcon(e.cat, e)`, kimin olduğu `kimin(e)`.
- JARVIS işleri: `plan_ekle` (kişinin kendi dersi, kursu, toplantısı), `randevu_ekle`, `etkinlik_ekle` (gidilen maç, konser). Üçü de `tekrar`, `gunler`, `bitis` alır. Model tekrarı unutursa `tekrarTamamla` kişinin sözünden tamamlar. Test: `tools/takvim_testi.mjs`.

## PlayStation bölümü (v9.5.0)

- **Veri (betikler)**: `scripts/ps_magaza.py` TR mağazasını okur, `ps_veri.py` herkese açık listeleri yazar (`data/ps5-prices.json`, `ps5-history.json`, `ps-plus.json`, `ps-katalog.json`, `ps-cikis.json`), `ps_psn.py` hesabı okur, `ps_kisisel.py` kişiye ait sonucu yalnız Firestore'a yazar (`radar/psn`, `radar/ps-fiyat`, `radar/ps-raf`, `radar/ps-durum`) ve kademeli bildirimleri kurar. İş akışı `ps5-prices.yml`, günde iki kez. Oyun adı ve hesap bilgisi iş kaydına yazılmaz.
- **Hesap**: GitHub Secret `PSN_NPSSO`. Parola kadar gizlidir, yaklaşık 60 günde bir yenilenir; süresi dolunca `radar/psn.hata` dolar, eski veri durur. Oyunlar bir hesaptan alınıp başka hesapta oynanıyorsa ikinci secret `PSN_NPSSO_OYUN`: kupalar ve kupa özeti yalnız ondan, süreler ikisinden, alınanlar ilk hesaptan (ikincide satın alınanlar eklenir, üyelikle eklenenler sayılmaz). `hata`: `anahtar`, `anahtar2`, `ayni` (iki anahtar aynı hesabın). `PSN_NPSSO` yoksa bölüm eski oynanan listesiyle (`ps5-owned.json`) çalışır.
- **Telefon**: `ps-veri.js` her kaynağı tek havuzda birleştirir (`oyunlar()`, ekran çizmez), `ps-tam.js` film bölümünün tam ekran kutusunu kullanır ve geri sırasını tutar, `ps5.js` tek sayfa, `ps-plus.js` PS Plus ve katalog, `ps-oyun.js` oyun sayfası, `ps-deste.js` kaydırma destesi, bu akşam, birlikte, karakter, `ps-kupa*.js`, `ps-parca.js`, `ps-platin.js` kupa odası, `ps-liste.js` indirim, kitaplık, çıkış, bütçe, ayar, `ps-sor.js` JARVIS'in bilgisi ve işleri. Düğmeler `psIs({ psX })` ile kaydedilir, `tik("psX", …)` ile yazılır.
- **Ad eşleme** tek kuraldır: `oyunKod` (ps-veri.js) ile `duz` (ps_magaza.py) aynı sonucu vermelidir, biri değişirse öteki de değişir. Benzer ad eşleşme sayılmaz (Black Ops ile Black Ops Cold War ayrı oyundur).
- **Sahiplik ve durum** kendiliğinden bulunur (`sahipligi`, `durumu`): hesap, kupa ve son oynama gününden. Elle seçilen öne geçer, sonradan yeniden oynandıysa hesap geçerlidir.
- **Bağlantılar** yalnız `/product/` ve `/concept/` adresine gider; PS App `/search/` adresini açmaz.
- **PlatPrices** (kendi anahtarı, `config.platKey`): şartları verinin yeniden yayımlanmasına izin vermez. Yalnız telefonda saklanır (`arslanlife_ps_bilgi`), depoya ve buluta yazılmaz.
- Ana ekranda yalnız süresi biten bir şey varsa tek satır çıkar (`getPs5DealAlerts`). Ajanda günleri `psGunler()`. Ayın oyunlarına üç gün kala "Bugün" kartına iş düşer (`psGorevi()`): `shared.gorev` içine yazılmaz, hesaptan ya da elle eklenince kalkar, eşte görünmez. Hesap verisi buluttan gelir: açılıştaki ilk okuma bağlantıdan önce olduğu için `psBulutGeldi()` bağlantıdan sonra yeniden okur. Okuma hatası `V.psnHata` içinde durur, Ayarlar kartı nedeni yazar.
- Paketten çıkacak oyunların Türkiye listesi yayımlanmıyor: tarih blog ve haber sitelerinden okunur, yalnız TR kataloğunda olan oyunlar alınır.

### Kupa odası (v9.9.0)

- **Sunucu**: `ps_kupa.py` (`ps_kisisel.py` çağırır) hesaptaki kupaları tek tek okur, `ps_rehber.py` PowerPyx sayfalarını ayrıştırır, Gemini kendi cümleleriyle Türkçeye kısaltır. Belgeler `radar/` altında, içerik tek JSON metni `j`: `psk-ozet` (oyun başına özet, son iki haftanın süreleri), `psk-<set>` (kupalar), `psr-<set>` (rehber ve yer listeleri), `psk-av` (önerilecek oyunların platin özeti). Yalnız değişen oyun yenilenir; sınırlar: PlayStation 230 istek, PowerPyx 150 sayfa (saniyede bir), Gemini 36 çağrı. Çeviri sığmazsa sonraki çalışmada sürer. Gemini hakkı bitmişse yer listeleri yine kaydedilir (`eksik`), anlatımlar sonraki çalışmada tamamlanır; kaynağa art arda üç kez ulaşılamazsa durulur. Rehber biçimi değişirse `SURUM` artırılır.
- **Doğru oyun** kupa adlarının en az yüzde altmışı tutarsa kabul edilir. Rehber bulunamazsa yol, kupa listesinden tahmin olarak kurulur ve ekranda öyle yazar.
- **Kaynak hakları**: PowerPyx şartları kişisel tek kopyaya izin veriyor. Sayfa metni ve resmi depoya, `data/` içine ya da günlüğe girmez; resimler kaynağın adresinden, bağlantısıyla gösterilir. Testler (`tools/rehber_testi.py`, `tools/kupa_testi.mjs`) uydurma sayfa ve veriyle çalışır.
- **Büyük oyunlar** (GTA VI): yer sayfaları kısa adla açılır (`baglar` adı baştan kısaltır), tarifsiz yerler de sayılır, 48 sayfaya kadar izlenir. Rehber biçimi değişince `REHBER` artırılır. Kupa türü (`turu()`): rehberin `c` alanı, yoksa şarttan tahmin.
- **Yer listesi**: kaynağın söylediği sayının yüzde altmışından azı okunabildiyse liste gösterilmez, yalnız bağlantısı verilir (yanlış "eksik kalmadı" denmesin). Bulunanlar `state.ps5.kupa.tik[set]` içinde parça kimliğiyle durur; kimlik adres, bölüm, ad ve tariften türediği için `parcalar()` değişirse işaretler kayabilir.
- **Telefon**: `ps-kupa-veri.js` (veri ve hesap), `ps-kupa.js` (oda, yol, tek kupa, av, vitrin), `ps-parca.js` (eksik listesi, büyük resim), `ps-platin.js` (kutlama, paylaşım kartı). Evdeki raf `ev-cizim.js` `kupaRafi`.
- **Kurallar**: gizli kupanın adı dokunmadan görünmez, hikâyeyi açık eden kısım ayrı alanda (`s`) kapalı durur, JARVIS onu okumaz. Ek paketin kupaları normal oynarken alınıyorsa ayrılmaz (`gruplar`). Çevrim içi kupası çok ya da sunucusu kapanmış oyun önerilmez (`cevrimCok`, `kapali`). Kaynağı olmayan oyun av olarak önerilmez.
- İlk açılışta eldeki platinler kutlanmış sayılır (`kupa.kut`); sonra yalnız son iki haftanın yeni platini kutlanır.

### Etkileşimli oyun haritası (v9.48.0, `js/harita*.js`)
- Kupa odasında oyunun platin yolundan ve eksik listesinden açılır. Şimdilik yalnız GTA VI (`PAKET`, `js/harita-veri.js`).
- Noktalar (GTA6Help/GTAVIMap) ve karolar (gtadb.org, ikisi CC BY 4.0) kaynağın sabit sürüm adresinden okunur, depoya kopyalanmaz; telefonda `arslanlife-harita` önbelleğinde kalır (sürümle silinmez). Kaynak yazısı alt panelde durmalı.
- İlçeler noktaların kendi ilçe adından üretilir; sınırlar yaklaşıktır.
- İşaretler `state.ps5.kupa.harita[paket]`. Adı rehberdeki parçayla tek anlamlı eşleşen nokta eksik listesiyle ortak işaretlenir (ortak noktanın işareti yalnız `tik` içinde durur, sonradan eşleşen `tasi()` ile taşınır); eşleşmeyen listeler ayrı durur.
- "Kapsam" paneli (`kapsam()`): rehber listeleri haritayla karşılaştırılır (ortak / ayrı / konamadı). Liste adı → harita türü eşlemesi `PAKET.gta6.listeler` içinde; yeni liste türü gelirse oraya ekle.
- Rehber okuyucu en çok `SAYFA` (90) liste sayfası okur; 48 sınırı Ed Comics ve üç Liberty City setini düşürmüştü (v9.48.2). Sınıra takılınca günlüğe uyarı yazar.
- v9.49.0: %100 listesi ve kupa etiketleri `js/harita-yuz.js` (`YUZ`, sayılar PowerPyx ve StealthyGaming). Elle yazılan sayılar `state.ps5.kupa.yuz[paket]`; `oto` satırlarda haritadaki işaretlerle büyüğü alınır. "🏆 Kupalık" düğmesi kupa için şart olmayan türleri gizler. Noktada hazır resim ve video araması var.
- Test: `tools/harita_testi.mjs`. Gerçek iPhone'da denenmedi.

## Film bölümü (v9.0.0)

- **Dosyalar**: `film-ortak.js` (saf yardımcılar, import almaz), `film-veri.js` (TMDB, OMDb, liste, seans, zevk hesabı; ekran çizmez), `film-oneri.js` (öneri havuzu, Gemini), `film.js` (ana sayfa, arama, film ve dizi sayfası), `film-tam.js` (tam ekran kabı `#filmTam`), `film-gece.js` (gizli seçim, perde, ortak puan), `film-deste.js` (kaydırarak puanlama), `film-defter.js` (takvim, bilet, Zevkimiz, ödüller), `film-kesif.js` (fragman, festival, yönetmen yolu), `film-akil.js` (abonelik, resimden ekleme, haberler). Stil `css/style.css` "Film" başlığı altında.
- **Düğmeler** window'a tek tek açılmaz: `${tik("ad", …)}` yazılır, işi `filmIs({ ad: … })` ile kaydedilir, hepsi `flm()` üstünden geçer.
- **Film ve dizi aynı sayfada, aynı işlevlerle**: üstteki `tip` seçimi (Hepsi, Film, Dizi) öneriyi, rafları ve listeyi birlikte süzer (`tipte()`); yeni raf da ondan geçer. Yeni işlev ikisinde de çalışmalı. Dizinin son bölümü bitince (`seans.son`) film gibi ortak puan sorulur.
- **Aynı film mi?** Yalnız `ayniFilm(a, b)`: tür ve TMDB numarası, numara yoksa ad ve yıl. Film ile dizi numaraları çakışabilir, yalnız `id` karşılaştırma.
- **İzlemeler** `f.izlenmeler` listesidir (`{t, yer, koltuk, not, p, s}`); `f.izlendi` son gündür. Okurken `izlemeler(f)`, yazarken `izlemeYaz` kullan. Desteden puanlananın günü yoktur, takvime ve biletlere girmez.
- **Ortak kayıt** `shared.filmOrtak`, `tur`: `seans`, `secim`, `festival`, `odul`, `abone`. Kişiye ait alanlar `kisi.{profil}` altında, `t` ile ayrı birleşir (`filmOrtakBirlestir`); yeni kişisel alanı oraya koy. Seans kim başlattıysa ikisinin listesine bir kez işlenir (`seansIsle`, `filmPrefs.islenen`).
- **Gizlilik**: seçim ve puan ikisi de bitmeden ekranda gösterilmez; yeni ekran `kisi` içindeki öteki oyu erken göstermesin.
- **Bilgi tazeleme**: bağlantı yoksa eski kayıt korunur; bağlantı varsa platform listesi baştan yazılır, böylece yayından kalkan film "aboneliğinizde" görünmez. İzlenmiş kayıtlarda platform ve oyuncu tutulmaz (puanlı bir kayıt 450 bayt kadar).
- **Platform**: `platformlar(f)` bizdekileri ve ötekileri verir, `platformSimgeler(f)` her afişin altındaki simge sırasıdır (bizde olan varsa yalnız onlar, yoksa ötekiler gri; logolar `icons/platform/` içinde). Yeni platform `PLATFORMLAR` ve `PLATFORM_DESEN` (film-ortak.js) ile `PLATFORM_LOGO` (film-veri.js) içine (resmi `icons/platform/` klasörüne) eklenir.
- **Eski izlemeler** (`film-gecmis.js`): Netflix'in CSV dosyası telefonda okunur, aynı dosya ikinci kez kayıt çoğaltmaz. Döküm vermeyen platformlar için ekran görüntüsü (`resimGecmis`), bunlarda gün yazılmaz. Aktarılanlar destede "Puansızlarım" altında puanlanır.
- **Dış puan**: `disPuan(f)` tek satır "IMDb 8,0 · RT %92". OMDb hakkı günde 1.000: destede puan yalnız kartta durunca istenir.
- Dışarıdan gelen her yapım `uygun(x)` süzgecinden, yapay zekâ metni `metinSuz`'dan geçer.

## Kim konuşuyor (v8.98.0, `js/ses-izi.js`)

- Aynı telefonda iki kişi: panel `sesizi` ile herkes sesini bir kez öğretir. İz (13 sayının ortalaması ve dağılımı) yalnız o telefonda, `arslanlife_sesizi` içinde durur; buluta ve Gemini'ye yazma.
- Canlı konuşmada model `kim_konustu` aracını çağırır. Konuşma sürerken modele yazı gönderme: araya giren yazı cevabı erken başlatabilir.
- Eş kendi kaydına yazılacak bir şey söylerse (`KISISEL`, canli.js) iş `kapi-ver` ile onun kuyruğuna gider, telefonun sahibine yazılmaz.
- Mikrofon izni: ana ekrana eklenen uygulamada iPhone her açılışta sorar (WebKit 327237). Tek çare Ayarlar, Uygulamalar, Safari, Mikrofon, İzin Ver; bütün siteler için geçerlidir.

## JARVIS paketi (v8.97.0)

- **Kapı** (`bildirim/jarvis.js` sunucuda, `js/jarvis-kapi.js` telefonda): kestirme `POST /j/{kişi}/{izin}` adresine söz (ya da `/bak` ile ekrandaki yazı, `/araba` ile boş) yollar, düz yazı cevap okunur. Sunucu kayıtlara dokunmaz: uygulamanın bıraktığı özeti okur, işleri `kuyruk` tablosuna koyar; uygulama açılınca `jarvisKapidan` onları asıl yetki kurallarıyla yapar. Gemini cevap vermezse söz `-bekle` olarak saklanır ve uygulamada baştan sorulur. `/bak` yazısından kendiliğinden yalnız `PAYLASIMDA_SERBEST` işleri yapılır, gerisi onay bekler. Doğrulama kodu taşıyan yazı (`KOD`) sormadan Gemini'ye gitmez (v9.3.1): `kod` tablosunda bekler, bildirim `jarviskod` panelini açar. Evet denince iş alarmda yapılır (`kodCalistir`), hayırda ya da yarım saatte silinir; sohbet kaydında rakamları gizlidir. Sesli konuşmada soru da cevap da sesledir.
- **2 dokunuş**: kestirme önce `/ac` ile kapıya haber verir, sonra `webapp://arsalperen.github.io/arslanlife/` açar; uygulama öne gelince `kapi-cagri` sorar ve `canliCagir()` çalışır. Adrese `?open=` eklenmez: iPhone'un `webapp://` adresindeki yolu yok saydığı bildiriliyor. Ses dokunmadan başlamazsa "Sesi aç" düğmesi kalır.
- Özet `jarvisBilgi("", { disari: true })` ile hazırlanır; `KAPIDA_YOK` bölümleri (sürpriz, hediye, defter, özel iş, para) hiç çıkmaz. Yeni özel bölüm eklenince bu listeye de bak. Yeni iş sesle de istenebilsin diye `KAPI_IS` listesine eklenir.
- **Sen yokken** (`birak` tablosu, panel `jarvisis`): `is_birak` araştırır, `haber_bekle` günde bir bakar, süresi dolunca bıraktığını söyler. Sonuçta kaynak, tarih ve ne kadar emin olduğu durur.
- **Yola çıkma vakti ve künye** (`js/jarvis-yol.js`): yalnız saati ve yeri olan kayıtta; konum buluta yazılmaz. Google anahtarı varsa trafikli süre, yoksa OSRM ve saat payı.
- **Yeni işler**: `toplu_tasi`, `eksik_tamamla`, `esine_sor`, `dil_ekle`. `paket: true` gelen cevapta bütün işler tek onaya çıkar. `kart` yanıtın altına harita, tablo ya da afiş koyar (`js/jarvis-kart.js`).
- **Güven** (`js/jarvis-guven.js`, `js/kota.js`): işin nedeni günlükte, hak göstergesi, alan alan "Gemini'ye ne gidiyor" (`DIS_ALAN`, `jarvis.kapali`), yapılamayanların ilk üçü.
- **Ad ve ses** kişiye özel: `jarvisAd()`, `jarvisSes()`. Ekrana yazarken "JARVIS" yerine `jarvisAd()` kullan.
- **Testler**: `tools/jarvis_sinavi.mjs` elli cümleyi gerçek modele sorar (JARVIS dosyaları değişen istekte kendiliğinden çalışır, beşten çok yanlışta kırmızı); yeni işe bir cümle ekle. `tools/kapi_testi.mjs` sunucuyu sahte servislerle dener.

## Bütün ay, sade kutular, ayın ustalığı (v8.94.0)

- **Kutular** (`anaekran.js > kutularHtml`): sade görünüm, üç başlık (`GRUP`), yerleri sabittir. `GRUP` içinde adı olmayan yeni kutu "Ev ve plan" sonuna kendiliğinden eklenir. O an önemli olan kutu üstte düğmesiyle tek satırdır. Kullanıma göre büyüyüp küçülme kalktı.
- **Bütün ay** (`js/ay-takvim.js`, panel `ay`): buzdolabı tahtasının ayı; ana ekrandaki 7 gün değişmedi. Kayıtlar `ayKayitlari(ay)` içinde toplanır.
- **Ayın ustalığı** (`js/ustalik.js`, `js/ustalik-havuz.js`, `shared.ustalik`, panel `ustalik`): üç öneriden herkes ikisini seçer, ortak olan kazanır. Akşamın günü `shared.events` içindedir; `aksamSec` boş akşamı bulur, akşam dolarsa taşır, elle taşınan akşama dokunmaz. Kaçan haftanın cezası yoktur. Fotoğraflar `radar/foto_<id>`; diploma okuma köşesinin duvarında.

## Yedi yenilik (v8.93.0)

- **Import sırası**: `app.js` içinde yeni modüller import listesinin SONUNA eklenir. Başa eklenince döngüsel importlar farklı sırada çalışıyor ve uygulama açılmıyor (`Cannot access 'KIP' before initialization`).
- **Zaman çizgisi** (`js/cizgi.js`): film, gezi, mekân, müzik, etkinlik ve ortak liste kayıtları `c-` ile başlayan sabit kimliklerle `olaylar`a eklenir; yeniden tarama çoğaltmaz. Geri alınan kayıt `deleted: true` olur. JARVIS öğrenmesi `c-` olaylarını saymaz.
- **Simge sayısı** (`js/simge.js`): `kalanIs(gun, kisi)`. Uygulama kapalıyken sayı ancak bildirim gelince değişir (`rozet` alanı, Worker `app_badge` yazar, `sw.js` uygular).
- **Maç akşamı**: `macAksami()` (mac.js) maçtan 3 saat önce ya da 17.00'de başlar, başlama saatinden 2 saat 15 dakika sonra biter.
- **Kar küresi** v8.95.0'da kaldırıldı: iPhone hareket iznini her açılışta dokunuşla ister, "dokunmadan sallama" yapılamaz. Yeniden önerme.
- **Uçak** (`js/ucak.js`, Worker `ucak` işlemi): konum 0,1 dereceye yuvarlanır, kaynaklar sırayla adsb.fi, adsb.lol (airplanes.live artık anahtar istiyor). Yanıt gelmezse 15 dakika susar.
- **Ev penceresi** (`js/ev-pencere.js`, `js/ev-pencere-kod.js`): Scriptable kodu, görünüş "İkisi atışıyor" (kullanıcının seçimi): Ra sıradaki işi, Luna eşin notunu ya da cevabını söyler, gece uyurlar. Kedi resimleri `kedi/pencere-*.png` siteden iner; `tools/pencere_ciz.py` çizer (28 poz), `pozSec` işe ve yarım saatlik dilime göre seçer; değişen resme yeni ad ver, telefon eskisini saklar. Kişiye özel anahtar yalnız `pencere` okuma işlemini açar. Telefondaki metin `//<KOD>` işaretleri arasını yayından kendisi alır (2 saatte bir); yalnız `YUKLE` bölümü değişirse yeniden yapıştırılır. Dokunma: `webapp://` gerçek iPhone'da Scriptable'dan açılmadı; onun yerine kişinin kurduğu "ArslanLife" kestirmesi çalışır (`shortcuts://run-shortcut`), kullanıcının iPhone'unda doğrulandı (25 Aralık).
- **Kilit ekranı biletleri** (`biletSec`, `biletCiz`): iPhone burada pencerenin zeminini göstermez ve renkleri kaldırır; bu yüzden bilet tek `DrawContext` resmidir. iPhone ancak aydınlatabilir (beyaz beyaz kalır, siyah arkadaki duvar kâğıdına döner): beyaz üstüne koyu yazı açık duvar kâğıdında okunmadı (27 Aralık, gerçek telefon), yazı beyaz, yalnız kedinin koçanı dolu. Alan 393 genişlikte yaklaşık 157 nokta, resim 154. Kod kendini 20 dakikada bir tazeler (`koduTazele`); yazı genişliği `en` ile tahmin edilir (Scriptable ölçemez). Bildirim Worker'dan `pencere` işleminin `gelen` adıyla okunur: 3 saatten yeni ve uygulamada görülmemiş (`gorulen`) olanın yalnız başlığı yazılır. `js/suzgec.js` siteden okunup uygulanır, okunamazsa bildirim yazılmaz; oradaki `ONCE, KOK, KONU, SEMBOL, kucuk, konuMu` tek satır kalmalı. Kullanıcı ilk altı sade taslağı beğenmedi, bileti seçti.
- **Yakınlaşma** (`js/yakinlas.js`): yalnız iki parmakla açılır, üst çubukta düğmesi yok; tek kamera, p = 0 dolap, 1 oda, 2 ev, 3 şehir, 4 dünya. CSS `scale` değil `viewBox` değişir (iPhone belleği).

## Hata düzeltmeleri (v8.92.1)

- **Fatura**: `faturaVadesi` ödenmemiş geçen ayı da döndürür, ay değişince borç kaybolmaz. Koşul: bir önceki ay işaretli ya da fatura geçen ay eklenmiş; ödemelerini hiç işaretlemeyen kişide her fatura gecikmiş görünmez.
- **onclick içindeki yazı**: tek tırnaklı değere `encodeURIComponent` değil `tirnakKod` (state.js) koy. Kesme işareti olan adlar ("Ocean's Eleven", "90'lar") düğmeyi bozuyordu.
- **Yeni görev kutuları**: ana ekrandaki not ve gün kutuları da `gorevOku` ile gün ve saati ayırır; `gorev_ekle` isteğe bağlı `saat` alır.
- `odakGorunur()` (odak.js): koç kartı set düğmesini örtüyorsa sayfayı kaydırır.

## Sade düzen (v8.46.0)

- `js/suzgec.js` ortak metin süzgecidir: kayıt, haber kartı, önbellek ve yapay zekâ çıktısı buradan geçer. **Dokunma, kaldırma, gevşetme.** `scripts/suzgec.py` kalıpları aynı dosyadan okur.
- v8.46.0'da kaldırılan modüller ve alanlar geri eklenmez, yenisi önerilmez. Eski sürümlerin kodu geri alınarak getirilmez.
- Zeynep'in spor ve beslenme düzeni **hafif**: `getProfileGoal().hafif`. Kilo hedefi ve kalori açığı yoktur, taban 1800 kcal; sporda `js/hareket.js` kısa ve yumuşak rutinler verir (`coach.hafifGuc` açılmadan güç hareketi girmez). Bu düzen yalnız telefondaki "Programımı kur" kartıyla değişir (bkz. Tüm vücut planı); koddan yoğun programa ya da kilo hedefine çevirme.
- `jarvis-briefing.yml` elle çalıştırılırken `yenile: evet` sıradaki bildirimleri siler ve yeniden kurar.
- Bulut kayıtları silinmez; uygulama tanımadığı alanı göstermez ve yazmaz.

## Faz 0 — sağlam temel (Ocak 2027 hedefi)

Amaç: yeni özellik hızını artırmadan önce veriyi güvene almak ve iki AI'ın birbirinin işini bozmasını önlemek.

- [x] Güncelleyici v2: GitHub ile güvenli eşitleme, çakışma koruması, Gemini paketi
- [x] Otomatik kalite/duman testi (her push ve PR'da, gerçek tarayıcıda açılış dahil)
- [x] Tek komutla sürüm yükseltme (`tools/surum_ver.py`)
- [ ] Güvenlik PR'ı (#1) birleşir, eski token iptal edilir, Anonymous giriş açılır
- [x] Actions betikleri servis hesabıyla okur, Mi Scale kestirmesi için dar kural istisnası (#3)
- [x] Firestore kuralları yayında: üyelik kalıcı e-posta girişiyle (UID'ye bağlı değil), kayıt olma kapalı
- [x] Gecelik şifreli Firestore yedeği (#3; secret'lar eklenince çalışır)
- [x] Veri bölme (v8.92.0, aşama 3): veri yalnız `rooms/{oda}/bolumler/{sahip}__{bölüm}` belgelerine yazılır. Ortak bölümler işlemle (transaction) okunup birleşerek yazılır, kişisel bölümler tek seferde (batch). Eski `rooms/{oda}` ve `profiles/{kişi}` belgeleri `bolumlu: true` taşır ve artık büyümez; içlerindeki eski kopya silinmez. Profil belgesine yalnız küçük alanlar (`PROFIL_KUCUK`, firebase.js) ve Mi Scale kutusu yazılır. Betikler ortak veriyi `firestore_erisim.ortak_alan()` ile okur. Test: `tools/bolum_testi` (CI'da çalışır)
- [x] `olaylar` koleksiyonu + Zaman Çizgisi ekranı (v8.3.0): `js/olaylar.js` içindeki `logOlay(modul, tip, baslik, ayrinti)` ile her modül kayıt yazar. Şu an bağlı: spor (antrenman), beslenme (manuel öğün), liste (görev). Sıradakiler: ev harcamaları, film, kitap, ilaç. Yeni modül eklerken önemli eylemlere `logOlay` ekle.
- [ ] "Bugün" ekranı v1: görevler, ilaçlar, etkinlikler, hava, akıllı ev uyarıları tek kartta

## Bilinen sorunlar

- `js/app.js` şu an 122 statik import ile açılışta 222/236 modülü (4,28 MB) peşin indiriyor; Dalga 2'de `showView` dinamik `import()` ile çözülecek.
- `js/spor.js` 3.685 satır tek dosya ve `spor` bölümü Firestore 1 MB sınırına en yakın alan (600 KB uyarı eşiği var, yıllık arşivleme Dalga 2'de yapılacak).
- `data/price-watch.json` (0 KB) boş kalıntı dosya (`data/` kuralı gereği Actions/manuel temizlikte silinebilir).
- Akıllı ev verisi v8.33.0'dan beri depoda değil Firestore'da; git geçmişindeki eski kopyalar ve eski `data/ps5-owned.json` geçmişi duruyor.

## Sürüm geçmişi (son)

| Sürüm | Tarih | Kim | Özet |
|---|---|---|---|
| 9.48.2 | 28 Ara 2026 | Gemini | Performans, pil, kota ve güvenlik paketi (Dalga 1): `ucak.js` kaldırıldı, Worker CORS kilidi, `feed.json` kompakt JSON, 4 `setInterval` düzeltmesi, cron seyreltme, Tavily 24s önbellek + 3 aday sınırı, çift `APP_VERSION` ve `PROJE_DURUMU.md` temizliği |
| 9.48.1 | 28 Ara 2026 | Claude | Kupa odası GTA VI etkileşimli haritası ve kapsam dökümü; PR #206 Gemini+Claude ortak çalışma düzeni |
| 9.47.0 | 28 Ara 2026 | Claude | Satın alma: karttan mağazaya geçiş ve özellikler |
| 9.46.0 | 28 Ara 2026 | Claude | Satılacaklar: topluca ekleme, ikinci el fiyatı, ilan, satış rehberi ve takip (`js/satis*.js`) |
| 9.45.0 | 28 Ara 2026 | Claude | Satın alma: fiyat yarını beklemeden geliyor |
| 9.44.0 | 28 Ara 2026 | Claude | Satın alma: kaybolan arama sonucu, silme, inç şartı ve resimler (`js/satin-*.js`) |
| 9.43.0 | 28 Ara 2026 | Claude | Akış kartlarında yazının tarihi ve eski olay etiketi |
| 9.42.0 | 28 Ara 2026 | Claude | Akışta telefonda çevrilen haberlerde de film/dizi bağlantısı |
| 9.41.0 | 28 Ara 2026 | Claude | Akışa yeni haber gelince telefona bildirim (ayardan kapatılır) |
| 9.40.0 | 28 Ara 2026 | Claude | Akışta sayaçtan hızlı atlama: sürükle ya da başlık listesinden seç |
| 9.39.1 | 28 Ara 2026 | Claude | Gece kuralında hatırlatma, ilaç, saatli iş, sayaç ve çıkış saati istisnası kaldırıldı (Alperen'in seçimi). Yalnız "Sana ihtiyacım var" ve deneme bildirimi bekletilmez |
| 9.35.0 | 28 Ara 2026 | Claude | Büyük inceleme keyif ve bilgi bulguları (C1-C29): Akış, Film, Müzik, PlayStation |

| 9.35.1 | 28 Ara 2026 | Claude | JARVIS ve akıllı ev: cihaz onayı ve uyarılar, hatırlatma, çevrimdışı söz, kod filtresi, geri al. Ayrıntı: "JARVIS ve akıllı ev düzeltmeleri" |
| 9.25.1 | 27 Ara 2026 | Claude | Gişe: açılmayan afiş resmi hata ekranı açmaz, adın yazılı renkli kart kalır |
| 9.26.0 | 27 Ara 2026 | Claude | Kupa odası: büyük oyunlarda (GTA VI) toplanabilir listeleri okunuyor, kupalar türüne göre gruplanıyor, liste seçici, rehber yeniden hazırlanır |
| 9.25.0 | 27 Ara 2026 | Claude | JARVIS "en yakın Akbank ATM / eczane / benzinlik": yakındakileri uzaklık ve yol tarifiyle listeler (Google anahtarı yoksa açık harita) |
| 9.24.0 | 27 Ara 2026 | Claude | Antrenman ekranında günün tamamı alt alta: yalnız sıradaki hareket açık (süpersette ikisi aynı kartta), bitenlerin setleri yerinde açılır (js/odak.js) |
| 9.23.0 | 27 Ara 2026 | Claude | Satın alma: altı aday, eksik özellik tamamlama, kendi linkini ekleme, araştırmayı yenilemeden ek şart (`js/satin-ara.js`, `js/satin-urun.js`, `bildirim/urun.js`) |
| 9.22.0 | 27 Ara 2026 | Claude | Haberden açılan film sayfasında IMDb/RT puanları gelir (`puanT`); "İzledik" günü sorar, eski izleme tarihsiz yazılır ve yanlış tarih silinebilir; JARVIS `film_ekle` `eski`; Akış'ta uzun liste başlık simgelerinin altına girmez. |
| 9.21.0 | 27 Ara 2026 | Claude | Satın alma adayları satıldığı site ve resimle gelir, okunamazsa mağazalarda hazır arama (`js/satin-ara.js`, `js/satin-urun.js`) |
| 9.21.0 | 27 Ara 2026 | Claude | Gişe: arama bütün Türkiye'ye bakar, "Ankara'ya gelince haber ver" ve saat başı kontrol |
| 9.20.0 | 27 Ara 2026 | Claude | Gezi rehberinde seçim: her yer, yemek ve ulaşım için "Gidelim / İstemiyorum"; plan yalnız seçilenlerle ya da boşluklar doldurularak kurulur (`g.kur`, `planKur`). Yemek başına mekan arama (`mekanBul`), farkları ve öğüdüyle. Yemek fotoğrafı yalnız yiyecek anlatan sayfadan (`tabakSayfasi`). Haritada kaydı olmayan yere adresinden ya da semtinden yaklaşık konum (`yaklasikKonum`); hiçbir yerde geçmeyen yer atılır. Müze düğmesi o müzenin sayfasını hemen açar (`muzeAc(ad, bilgi)`) |
| 9.19.4 | 27 Ara 2026 | Claude | Ayarlar'da "Yapay zekâ kotası" kapalı başlar: tek satır özet, dokununca model çubukları, video süresi ve günlük video sayısı (`aiKotaAc`). |
| 9.19.3 | 27 Ara 2026 | Claude | Ayarlar'ın sağlık listesinde "Uygulama kapalıyken JARVIS" satırı: bu telefonda kapı (`kapiAcik`) açık mı, dokununca `jarviskapi` paneli. |
| 9.19.2 | 27 Ara 2026 | Claude | Ayarlar'da Gemini ya da arama anahtarı değişince JARVIS kapısı açık telefonda sunucudaki kopya da yenilenir (`anahtarYolla`, `kapi-ac`; izin ve kestirme adresi değişmez). Önceden değiştirilmiş anahtar uygulama açılınca bir kez gider. Herkesin telefon ve sunucu işi kendi anahtarındadır; taramalar GitHub'daki tek anahtardadır, iki anahtar arasında bölüştürülmez. |
| 9.19.1 | 27 Ara 2026 | Claude | `gemini_sor.modeller` bu anahtarın bütün açık metin modellerini sırayla dener: hafifler (günde 500), flash'lar ve `EK_MODEL` (günde 20'şer), en son Gemma. Kapalı, hakkı biten ya da iki kez cevap vermeyen büyük model o çalıştırmada atlanır. 2.5 modelleri bu anahtara kapalı (404), listeden çıktı. Video yine yalnız hafif modelde. Telefon resim, ses ve araştırma modellerini metin işinde denemez. |
| 9.19.0 | 27 Ara 2026 | Claude | Satın alma: işi anlatınca ekran araştırıp yol gösterir, adayları buna göre seçer, soruları cevaplar (`js/satin-ara.js`, `js/satin-urun.js`) |
| 9.18.0 | 27 Ara 2026 | Claude | Kurulabilen tüm vücut planı: A, B, C günleri esnek sırayla, korunan bölge, sonradan açılan üst vücut, adım hedefi, kazanımlar, küçük kilo adımları (js/tum-vucut.js, js/tum-program.js) |
| 9.17.0 | 27 Ara 2026 | Claude | Ayarlar'da "Yapay zekâ kotası" kartı (`js/ai-kota.js`): telefon (`js/kota.js`), sunucu (`kota` tablosu, artık Google'ın gününe göre; `videosn` paylaşılan videoların süresi) ve GitHub taramaları (`gemini_sor.KOTA` → `KOTA_DOSYASI` → `scripts/ai_kota.py` → `radar/aikota`) toplanır; taramanın anahtarı telefonunkinden başkaysa (`iz`) ayrı gösterilir. Günlük kanal videosu sayısı aynı karttan seçilir (`state.akis.videoGunluk`, 0-30, `ilgi.py` taramaya taşır; tarama başına sayı, sürpriz ve süre `kanal_video.sinirlar`). Günlük hakkı biten modele aynı çalıştırmada bir daha gidilmez. |
| 9.18.1 | 27 Ara 2026 | Claude | Gezi rehberi takılması: `fetchWithTimeout` gövde okumasını da sınırlar, `callGemini` `toplam` süre alır; hazırlık adım adım `arslanlife_geziara_*` içinde saklanır, kapanırsa sürer; fotoğraflar rehber açıldıktan sonra arkada gelir |
| 9.16.0 | 27 Ara 2026 | Claude | Kanal videoları öğrenilen ilgiye göre seçilir (scripts/ilgi.py, 54 kanal), günde 3 sürpriz; paylaşılan YouTube videosu izlemeden özetlenir (bildirim/video.js, js/akis-video.js), her videoda izlemeye değer mi kararı |
| 9.15.1 | 27 Ara 2026 | Claude | Gişe: turne tarihleri ve gezi şehirleri daha çok kaynaktan okunur |
| 9.15.0 | 27 Ara 2026 | Claude | Satın alma baştan kuruldu: vitrin, tek kelimelik karar, üç aday, iade sayacı, fotoğraftan eşya kaydı, paylaş menüsü ve sipariş e-postası; Ev bölümündeki fiyat radarı kaldırıldı |
| 9.3.4 | 26 Ara 2026 | Claude | Takvim: atlanan gün fark edilir, saati farklı günler tek plan sayılır, sesli JARVIS aynı cümleyi iki kez söylemez |
| 9.3.1 | 26 Ara 2026 | Claude | Ekranda doğrulama kodu varsa JARVIS reddetmez, önce sorar; evet denince okuyup işi yapar |
| 9.3.0 | 26 Ara 2026 | Claude | Tekrarlayan planlar: JARVIS "her pazar" sözünü kişi, süre, yer ve tekrarıyla yazar; tek gün ya da hepsi değişir, silinir; elle ekleme formunda da var |
| 9.2.4 | 26 Ara 2026 | Claude | Ayarlar'daki Tartı satırı iki telefonda da görünür; ölçüm yoksa bunu söyler |
| 9.1.6 | 26 Ara 2026 | Claude | Tartı yeniden akıyor: kural sınırı 7 günlük metne göre, ekrana dönünce tartı kutusu da okunur, okunamayan tartı uyarı verir |
| 8.77.0 | 24 Ara 2026 | Claude | İlaç dolabı: şikâyetle arama (`js/ecza.js`, yalnız evdeki kutular, doz yok, antibiyotik önerilmez), raflı dolap, seyahat kesesi, aynı etken madde. Tahlil: düz dille açıklama, doktora üç soru (sayılar gönderilmez) |
| 8.78.0 | 24 Ara 2026 | Claude | Beslenme (`js/ogun-zeka.js`): tek ısırık kaydı, akşam önerisi (hafif düzende yok), acıkma saati, tek fotoğraftan iki porsiyon. Mutfak (`js/ocakbasi.js`): iki telefonda aşçı ve yamak (`shared.ikiAsci`), geriye doğru sofra saati, kurtarma hattı |
| 8.79.0 | 24 Ara 2026 | Claude | Spor (`js/gelisim.js`): dağ rotası, ayın kartı, sıradaki rekor, takılma yolları (`coach.kirma`), güçlü günün sırrı, eski ve yeni sen, paslanan kaslar, rekor duvarı ve şarkısı (`history[].sarki`), 15 dakikalık kısa gün, dolu alet |
| 8.80.0 | 24 Ara 2026 | Claude | JARVIS'in halleri. `js/jarvis-hal.js`: kısa cevap, karşı görüş, İngilizce gün (`jarvis.hal`), fısıltı ölçer (perde yoksa fısıltı), yarım kalan soru (`jarvis.yarim`). `js/haller.js`: panel, Göster anlat (fotoğraftan en çok üç düğme, dokunmak onaydır), telefon provası (`canliKip` `yalniz` ve `bitti`; hafızaya yazılmaz), kısa yol öğretmeni. `js/bilge.js`: günde bir bağ, hesap cihazda. `jarvisBilgi(soru, {ortak:true})` beraber konuşmada kişisel bölümleri okumaz. |
| 8.81.0 | 24 Ara 2026 | Claude | Ev ve kediler: asansör sepeti, fırtınada mumlar, yemek kokulu baca, birlikte sönen ışıklar, havaya göre kedi giyimi; kedilerin köşesi (mahkeme, dublaj, atışma, fal, saklambaç); çizgi romanda özel günler ve film konuğu; buzdolabında ortak resim ve mevsim süsleri. Yeni ortak dizi `shared.evNese`, kimlikler sabittir ve üstüne yazılır (js/ev-nese.js başı). `kediGiydir()` bütün kedi çizimlerine uygulanır. Çizim tuvali `TUVAL` ile paylaşılır (js/oyunlar.js). |
| 8.82.0 | 24 Ara 2026 | Claude | Akıllı defter: `js/defter.js`, sesle anlatma kipi `js/defter-ses.js`. Ayrı depo yok: düşünceler `personalNotes`, işler `personalTasks` içinde; ek alanlar `alan`, `konu`, `tur`, `gun`, `saat`, `yeni`, `kul`. Söz önce `jarvis.defterHam` içine yazılır, sonra ayrılır; ayrılamazsa bekler. Kişinin taşıdığı satırdan öğrenir (`jarvis.defterOgren`). JARVIS'in işi `defter_yaz`; `not_ekle` ve `ozel_gorev_ekle` saklı ama çalışır (`sakli: true`). Fikir kuluçkası `kul` alanıdır, üç gün sonra üç yön gelir. Kestirme: `?action=defter&text=`. JARVIS'in harcama kaydı artık `category` ve `owner` yazar. |
| 8.83.0 | 24 Ara 2026 | Claude | Ekstre: `js/ekstre-oku.js` PDF (`kitaplik/pdf`, pdf.js 4.10.38, yalnız gerekince yüklenir), xlsx, HTML tablolu xls ve CSV okur; dosya telefondan çıkmaz, şifre saklanmaz. `js/cuzdan.js`: harcama havası kutusu, sessiz sızıntı, tanı kartları, JARVIS'in soruları (`jarvis.cuzdan.cevap`), hedef (`jarvis.cuzdan.hedef`). Bir kerelik harcama `tek: true` alır, ortalamaya girmez. Gemini'ye yalnız işyeri adı (düğmeyle) ya da oranlar gider. Eski `handleBankCsvImport` kalktı. |
| 8.84.0 | 24 Ara 2026 | Claude | Usta Bob: karar kartı (`karar`), fotoğrafta daire ve ok (`isaretliFoto`), eller dolu kipi (`canliKip("usta")`), pazarlık ve alet kutusu panelleri (`js/bob-ek.js`). Ev: `evDurusu()` tek cümle; Luna'nın 14 günlük veteriner özeti `js/luna-saglik.js` (`shared.lunaNot`). Bitkiler: `js/bitki-bakim.js`; sulama kararı `sulamaKalan()` içinde, parmak testi (`toprak`) takvimi ezer ve arayı öğretir; hasta odası fotoğrafları `radar/bitki_<id>`; taşınma haftası Open-Meteo'nun son üç yıllık gece sıcaklığından (`archive-api.open-meteo.com`). |
| 8.85.0 | 24 Ara 2026 | Claude | Akış: konu orucu (`konu[ad].oruc` = geri geleceği an, akis-ilgi.js) ve yarım okunan (akis-yarim.js, `state.akis.yarim`). Müzik: mırıldan bul (miril.js) ve JARVIS'in anlatılan tariften liste kurdurması (`djListe`, işler: liste_kur, sarki_bul, haber_sustur, kitap_kisiler). Kitap: karakter ağacı ve kahramanla konuşma (kitap-agac.js); kayıt kişiseldir (`radar/agac_{kişi}_{kitap}`), ağaç da sohbet de yalnız okunan sayfaya kadar çıkarılan özetten beslenir, eş görmez. |
| 8.86.0 | 25 Ara 2026 | Claude | Müze rehberi (muze.js, panel `muze`): müze seçilir, iki arama + büyük modelle eser listesi (neden, dikkat, hikâye, yer, süre), 1 saat / 2 saat / hepsi seçimi, gördüm işareti, sesli okuma, eser fotoğrafından hikâye, soru. Kaynaklarda geçmeyen eser `supheli` işaretlenir. Kayıt ortak: radar/muze_{kimlik} ve radar/muzeler, telefonda kopyası durur. JARVIS işi: muze_rehberi. |
| 8.87.0 | 25 Ara 2026 | Claude | Para cebi (para.js, Seyahat > Döviz ve Menü): menü fotoğrafı yapılandırılmış okunur, damağa yakın iki yemek yıldızlı, riskli olan soru işaretli; seçilenler yerel dilde tam ekran sipariş kartı olur ve seslendirilir. Etiket fotoğrafının üstüne lira yazılır. Ülkenin bahşiş, nakit ve kart kuralı (kaynaklı, telefonda saklı), kasada yerel para uyarısı, kalan bozukluk önerisi. Evin kendi ölçüsü `shared.olcu`. Kurun yaşı yazılır. Eski düz yazılı menü çevirmeni kalktı. JARVIS işi: fiyat_cevir. |
| 8.88.0 | 25 Ara 2026 | Claude | Dışarısı (disari.js, panel ve kutu `disari`): bu akşam için tarihi doğrulanmış tek etkinlik ve 20 dakikalık karar, haftalık Ankara sırrı (`shared.sehirSirri`), özlenen şehrin Ankara karşılığı, kapalı zarf (`shared.zarf`, yer kodlu durur ve vakti gelince görünür), hediyesiz kutlama (yalnız telefonda). Önerilen yerin adı arama sonuçlarında geçmiyorsa gösterilmez. JARVIS işi: disari. |
| 8.89.0 | 25 Ara 2026 | Claude | Uygulamanın sağlığı (`js/tarama.js`): tek düğmeyle bütün ekran, sekme, alt pencere, düğme işlevi ve servis yoklaması; hız göstergesi; hata günlüğü aynı hatayı tek satırda sayar, ekranı ve son dokunuşları yazar. Yeni servis eklenince `YOKLA` listesine bir satır ekle. |
| 8.90.0 | 25 Ara 2026 | Claude | Fotoğraflı seyahat rehberi: yalnız yer ve tarih verilir; görülecekler, yemekler, barlar, ulaşım, uyarılar, gün batımı ve gün gün plan hazırlanır (js/gezi-kaynak, gezi-rehber, gezi-plan, gezi-gor). Google Haritalar anahtarı isteğe bağlı, Google verisi saklanmaz |
| 8.90.1 | 25 Ara 2026 | Claude | Akış çökmesi: ilk tasarımda kartların yalnız boş kabuğu durur, içi ekrandaki kart ile bir öncesi ve bir sonrası için çizilir (`pencereCiz`, akis-ilk.js); yan sayfalar yalnız ekrandaki kartta. Akış'tan çıkınca kartlar kaldırılır (`akisBirak`). Haber inmezse yeniden deneme en erken bir dakika sonra (`FEED_ARA`), internet gelince hemen. Kartın içini arayan kod, kart uzaktaysa boş bulabilir |
| 8.90.2 | 25 Ara 2026 | Claude | Gezi rehberi gerçek veriyle düzeltildi: fotoğraf Vikipedi sayfasının adı ve konumuyla eşleşir, yerel dildeki Vikipedi de denenir, yer eşleşmesi türe bakar |
| 8.92.0 | 25 Ara 2026 | Claude | Veri bölme aşama 3: eski büyük belgelere tam yazma bitti, veri bölüm belgelerinde (1 MB sınırı artık her bölüm için ayrı). Geçişte bütün bölümler bir kez yeniden yazılır; bölüm yazılamazsa kayıt kuyrukta kalır. Yeni alan eklerken: ortak alan `state.shared` içinde kendiliğinden bölüm olur; kişisel alan `flushPersonalNow` yüküne ve profileCb okumasına eklenir. Tanılama en büyük bölümün boyunu gösterir |
| 8.90.3 | 25 Ara 2026 | Claude | Akış'ta bir haber bir kez: derleyici aynı olayı yazan haberleri Gemini ile eşler (`scripts/olay.py`), karta `olay` ve `uyeler` yazar, olayları sekiz gün hatırlar (`feed.json` `olaylar`). Telefon görülen olayı `akis.seenIds` içine yazar, `birKez` (akis.js) eşlerini ve görüleni bütün türlerde eler; olay kimliği yoksa başlığa bakar (`ayniHaber`). Zaman çizgisindeki kod kalıntısı iki tarafta da temizlenir (`duz_metin`, `zamanSatiri`) |
| 8.91.0 | 25 Ara 2026 | Claude | Akış'a on yenilik. Fotoğraf: `scripts/foto.py` adayları ölçüp en yüksek çözünürlüklüsünü seçer (`gh` = genişlik, yükseklik); telefonda 700 pikselden kısa fotoğraf kırpılmadan, net gösterilir (`akisFoto`, `.kucukfoto`). Dil: derleyici bütün kartları işler, İngilizce kalan karta `ai` yazmaz; `okunurMu` Türkçesi hazır olmayan haberi hiç göstermez. `js/akis-olcu.js`: rakamın tanıdık karşılığı ve gerçek boy çizimi, yapay zekâsız, sayı kartın metninden okunur. `js/akis-takip.js`: iddia merdiveni (`asama`, kişinin gördüğü aşama `akis.asama`; yükselince kart `-asama-…` kimliğiyle bir kez döner), haftalık "sonra ne oldu" (`akis.sonra`), "bana haber ver" (`akis.haberVer`; `scripts/akis_takip.py` bakar, `radar/akis_bildirim` içine `{kişi}_istek` yazar), eşin okudukları (`akisOrtak` tür `okudu`, günde bir kayıt, son üç gün), gece kapısı (22.00 ile 06.00 arası ağır haber beklesin). Ekrana basılı tutunca yalnız fotoğraf kalır |
| 8.76.0 | 24 Ara 2026 | Claude | Klasik ana ekran kaldırıldı (`#klasikEv`, odak süzgeci, ortak eşleşme penceresi); tek ana ekran `js/anaekran.js` |
| 8.75.0 | 24 Ara 2026 | Claude | Eşe not yazıyla ya da sesle, hemen ya da seçilen saatte (`js/eseyaz.js`); haber türü seçimi; bildirimden tam o kayda; ana ekranda "Arabaya dön" |
| 8.74.0 | 24 Ara 2026 | Claude | Son incelemenin 32 hatası; yedi yeni parça: `js/miknatis.js`, `js/bardak.js`, `js/terazi.js`, `js/tabak.js`, `js/tombala.js`, `js/pansiyon.js`, `js/pencere.js` |
| 8.73.0 | 23 Ara 2026 | Claude | Bildirimler ntfy yerine uygulamanın kendi adıyla gelir: `bildirim/` (Cloudflare Worker), `js/bildirim.js`, `scripts/bildirim.py`; dokununca ilgili ekran açılır |
| 8.72.0 | 23 Ara 2026 | Claude | Bugün kartı iki kapılı buzdolabı: üstte yedi günlük tahta, altta notlar; not güne sürüklenir (`js/buzdolabi.js`, `goreviTasi`). Nota dokununca iş devredilir (`bdDevret`). Ayarlar > Ana ekran kartları ile düz listeye dönülür |
| 8.71.0 | 23 Ara 2026 | Claude | Telefon eşleştirme karekodla ve on dakikalık kodla (`js/eslestir.js`); Akış'ta her kartın kaynağı var, önceki günlerde görülen kart geri gelmez |
| 8.70.0 | 23 Ara 2026 | Claude | Alt çubuk yazı yazdıktan sonra ekranın dibine oturur (`altCubukOturt`, app.js); "işler bitti" yazısı eşin işi varken yalnız kişinin kendisini söyler |
| 8.69.0 | 23 Ara 2026 | Claude | JARVIS her güncel soruya anında bakar: arama Gemini'den ayrıldı (Tavily), sonuç okuma hafif modelde, Ayarlar'da isteğe bağlı arama anahtarı |
| 8.68.0 | 23 Ara 2026 | Claude | Geri dönünce ekran kaldığı yerde açılır |
| 8.67.0 | 23 Ara 2026 | Claude | JARVIS: fikstür uygulamanın içinde, üçüncü arama yolu, arama açılmazsa neden ekranda |
| 8.66.0 | 23 Ara 2026 | Claude | Sessiz saatler; görev, müzik oyunu, nabız ve şarkı haberleri artık eşe gider (önceden kişinin kendisine gidiyordu); özel kilit tahlil ve harcamayı da kapatır |
| 8.65.0 | 23 Ara 2026 | Claude | Tarayıcı ne olduğunu kendisi anlar, çok sayfa, güncel fiyat, eşe gönderme; Apple Sağlık uyku kestirmesi; harcama kestirmesinde kuruş ve binlik ayracı düzeltildi |
| 8.63.0 | 23 Ara 2026 | Claude | Kilit yalnız özel bölümleri kapatabilir; göreve 60 saniyelik sesli not |
| 8.62.0 | 23 Ara 2026 | Claude | Son 30 günde silinenler, özel işler ana ekranda (sayı görünür, metin dokununca), eşitleme durumu |
| 8.61.0 | 23 Ara 2026 | Claude | JARVIS: maç fikstürü (ESPN), sesli aramayı uygulama yapar, takılma ve tekrar düzeltildi |
| 8.60.0 | 23 Ara 2026 | Claude | Fiyat radarı güncel Akakçe sayfasını okuyor, neden yazıyor, linkten ekleme; Usta Bob adım adım, alet listesi, fotoğrafta işaret, öncesi ve sonrası |
| 8.59.0 | 23 Ara 2026 | Claude | Hediye defteri, tanıdıkların doğum günü, şu an oynadığım oyun, kart kopyalama, hava cümlesi, zaman çizgisinde şerit ve kalp |
| 8.58.0 | 23 Ara 2026 | Claude | Alışveriş günlere bölünmeyen tek liste, görev satırında kaydırma, günün üç işi |
| 8.57.0 | 23 Ara 2026 | Claude | Beş ekran: iki arabalı Araç, tek çarklı Karar ver, tek cümleli Vücut, Bu akşam ve afiş duvarı, okuma sayacı ve kitap rafı |
| 8.56.0 | 23 Ara 2026 | Claude | Dünyam: haritada ülke ve şehir işaretleme, beş yer ve beş lezzet, bilgi kartı destesi, üç rota önerisi |
| 8.55.0 | 23 Ara 2026 | Claude | Ayarlar beş kapı ve sağlık durumu, alt çubukta Hepsi, kardeş ekranlar arasında yana kaydırma |
| 8.54.0 | 23 Ara 2026 | Claude | Seyahatte şehir kapağı, yeni İkimiz ekranı, Mekan rehberi ve "Şimdi nereye?", gün gün Ajanda |
| 8.53.0 | 23 Ara 2026 | Claude | Özel gün haberleri ve düzenleme, km'ye göre bakım, sabah buz uyarısı, hava kalitesi, biletten etkinlik, temiz radar, haritadan mekan |
| 8.52.0 | 23 Ara 2026 | Claude | Saatli görev ve ilaç bildirimi, tahlil onayı ve laboratuvar aralığı, kitap tarihleri, dizi bölümleri, PS5 önerisi |
| 8.51.0 | 23 Ara 2026 | Claude | Hızlı harcama ve öğrenen kategori, taksit ve aylık gerçek tutar, fatura fotoğrafı, düzenlenen bilgi kartları, ilaç uyarıları |
| 8.50.0 | 23 Ara 2026 | Claude | Arama kayda gider ve JARVIS'e sorar; kilit beklemesi ve perdesi; gezi düzenleme, çok şehirli hava; bitki, araç, nabız düzeltmeleri |
| 8.49.0 | 23 Ara 2026 | Claude | Aynı işi yapan ekranlar birleşti: AI Koç, haftalık özet, Merak, model karşılaştırması, rozetler |
| 8.48.0 | 23 Ara 2026 | Claude | Kart incelemesinden çıkan 18 hata; sağ kenar menüsü ve yüzen JARVIS düğmesi kalktı |
| araçlar | 21 Ara 2026 | Claude | Güncelleyici v2, kalite kontrolü, sürüm aracı, AI kuralları (uygulama kodu değişmedi) |
| 8.2.3 (PR #1) | 20 Ara 2026 | Claude | Token buluttan kaldırıldı, anonim giriş, taslak kurallar |
| 8.2.2 | 20 Ara 2026 | Gemini | Akış tam ekran iPhone ölçekleme |
| 8.2.0 | 20 Ara 2026 | Gemini | Akış 2.0 |
| 8.93.0 | 25 Ara 2026 | Claude | Yedi yenilik: iki parmakla buzdolabından dünyaya yakınlaşma, Scriptable ile ana ekranda ev penceresi, simgede kalan iş sayısı, evin üstünden geçen gerçek uçak, kar küresi, Fenerbahçe maç akşamı, zaman çizgisinde film, gezi, mekân, müzik ve etkinlik. 8.92.2 bu sürümün içindedir |
| 8.95.0 | 25 Ara 2026 | Claude | Ana ekran penceresinin yeni görünüşü: Ra sıradaki işi söyler, Luna cevap verir. Pencereye dokununca kurulu uygulama açılır (`webapp://`), pencere kodu yeni görünüşü yayından alır. Kar küresi ve üst çubuktaki 🌍 düğmesi kaldırıldı, iki parmakla yakınlaşma duruyor |
| 8.96.0 | 25 Ara 2026 | Claude | Ana ekran penceresinde kedilere 28 poz: halter, mama, laptop, kutu, mektup, robot süpürge ve ötekiler; poz ve söz yarım saatte bir ve işe göre değişir. Dokununca açma, Kestirmeler üzerinden isteğe bağlı |
| 8.98.2 | 26 Ara 2026 | Claude | Akış'ta haber sayacı: üst çubuğun altında `#akisIndexPill` ("3 / 160"), kaydırınca `attachAkisObservers` günceller |
| 9.0.0 | 26 Ara 2026 | Claude | Film bölümü baştan: tek sayfa, ortak ve bireysel favori rafları, tek arama, yeni film ve dizi sayfası, izlenenleri kaydırarak puanlama, üç dokunuşta seçim, iki telefonda gizli oylama, perde, birlikte açılan puanlar, film defteri, biletler, Zevkimiz, Arslan Ödülleri, fragman akışı, mini festival, yönetmen yolu, abonelik karnesi, resimden ekleme (JARVIS: `film_listesi`), yayın ve bölüm haberleri. Sekmeler, çark, düello ve kör mod kalktı. |
| 9.1.0 | 26 Ara 2026 | Claude | Akış: "Sana özel" günde 50 kart (`akis.elli`, gün 04.00'te döner, "50 kart daha" payı artırır), hobi kaynakları (`HOBI`, fetch_feed.py; ilgi alanlarında ağırlık büyük dünya kaynaklarında), derleyicinin önem puanı (`onem`), kişiye göre kart puanı (akis-zevk.js), panoda "Hobilerin" |
| 9.1.5 | 26 Ara 2026 | Claude | Film: platform adları yerine platformların kendi logoları. Bizde olan varsa yalnız onlar, yoksa ötekiler gri. Crunchyroll ve ücretsiz puhutv eklendi (`UCRETSIZ`: abonelik sorulmaz, yalnız aboneliklerimizde olmayan yapımda görünür) |
| 9.2.2 | 26 Ara 2026 | Claude | Film: puanlar tek satırda, Letterboxd ve RT seyirci (`mdblist`, Ayarlar'da `mdblistKey`), Oscar ve Emmy; bölüm gün ve saatleri TVmaze'den (`mazeIsle`, TMDB yedek), çıkmamış bölüm ve filmler (`cikmadi`, `bolumBekle`), kanaldan platform (`kanalEkle`), IMDb ve Rotten Tomatoes simgeleri (`icons/puan/`) |
| 9.2.3 | 26 Ara 2026 | Claude | Ayarlar: anahtar kutusu doluysa köşesinde "Aktif", boşsa "Ücretsiz Al" yazar; OMDb, MDBList ve Tavily anahtarı geri çevirirse "Hatalı" olur (`anahtarRozetleri`, `anahtarlariSor`) |
| 9.3.3 | 26 Ara 2026 | Claude | Film sayfası: iOS klavyeden sonra pencereyi kısa bildirince sayfa saatin altına kayıyordu, artık üstten hizalanır (`#filmDetayModal`, `#filmTam`); ödüller tek satırda, platformlar ana düğmenin üstünde, boş aralık kalktı |
| 9.3.5 | 26 Ara 2026 | Claude | Akış: yatay fotoğraf kırpılmadan kendi oranında (`fotoOrani`, `--oran`), dokunarak sayfa geçişi (`yanDokun`: sol %35 önceki, kalanı sonraki; sayfalar bitince komşu kart). Haber penceresi "Devamı" sayfasındaki düğmeden açılır, bu görünümde çift dokunuş yok |
| 9.3.6 | 26 Ara 2026 | Claude | Akış: haberin sayfası bütün okunur (`scripts/metin.py`; önceden ilk 150 bin harfte kesiliyordu), kartta `liste`/`sirali` sayfası, vadettiğini anlatmayan (`bos`) ve resimsiz haber alınmaz, `OZET_SURUM` artınca eski özetler yenilenir. Kısa video: `scripts/aciklayan.py` bilgi konuları için havuz (`aciklayan`) ve görüntülü haber için `kisaVideo` bulur, `akisIzle` kartta oynatır, sayfalar arasında durmaz. Bilgi kartı maddenin tamamından yazılır, resmi yoksa İngilizce madde ve ortak depodan bulunur (`resimBul`). Çift dokununca kalp geri geldi |
| 9.4.0 | 27 Ara 2026 | Claude | Kör labirent baştan yazıldı (`js/labirent.js`: süre, anahtar, çukur, süpürge, her gün başka kural); dublajda ikisi de yazar, sözler aynı resimde birlikte açılır; alttan açılan pencerenin altındaki boşluk örtüldü |
| 9.5.0 | 27 Ara 2026 | Claude | PlayStation bölümü baştan: dört sekme yerine tek sayfa ve kapaklı raflar; ayın PS Plus oyunları için son gün kartı ve kademeli bildirim; aranabilir katalog, paketten çıkanlar, denemeler, klasikler; al ya da bekle kararı, hedef fiyat, sürümler; kaydırarak puanlama destesi, bu akşam ne oynasak, birlikte rafı; çıkış takvimi, bütçe, JARVIS işleri (`oyun_sor`, `oyun_durum`, `oyun_takip`, `ps_ekledim`). Takip edilen oyunların fiyatsız kalması ve yanlış ad eşlemesi düzeldi. Ayrıntı: "PlayStation bölümü" |
| 9.6.0 | 27 Ara 2026 | Claude | 12 yeni oyun: bomba imha, kasa hırsızı, iğneyi batır, yarım resim, Ra yakala, yalancı pati, kaç tane, yasak kelime, burnunun dibinde, kedi kulesi, mama avı, dört pati. Havuz 16 oyun, günde yine beş; her oyunun altında kaldırma düğmesi |
| 9.6.1 | 27 Ara 2026 | Claude | Ayın PS Plus oyunlarına üç gün kala Bugün kartına görev; PlayStation hesabı açılışta "bağlı değil" görünmüyor (bulut bağlanınca yeniden okunur); bildirimlerin gün sayısı ekrandaki sayaçla aynı |
| 9.6.2 | 27 Ara 2026 | Claude | PlayStation hesabı okunamazsa nedeni yazar ve kendiliğinden yeniden dener; boş hesap cevabı eski veriyi silmez |
| 9.6.3 | 27 Ara 2026 | Claude | Film: eş aynı anda oy verirken ekran baştan çizilmez, yalnız değişen parça güncellenir (`yamala`, `tamTazele`, `filmEsitle`); buluttan gelen değişiklikte yalnız değişen taraf işlenir (`degisen`, js/firebase.js) |
| 9.7.0 | 27 Ara 2026 | Claude | Ayarlar'da bulut doluluğu çubuğu: ücretsiz 1 GB'ın ne kadarı dolu, neyle dolu, bu hızla ne kadar yeter |
| 9.8.0 | 27 Ara 2026 | Claude | Ekranların tepesinde zil: kırmızı sayı bugün kalan işler (simgedeki sayı), mavi nokta yeni bildirim; dokununca son üç günün bildirimleri açılır. 138, 139 ve 140 dahil |
| 9.8.1 | 27 Ara 2026 | Claude | Akış: röportaj ve kişi haberinde anlatılanların kendisi (`anlattiklari` → `liste` + `anlatti`), `kim` alanı ("Kim kimdir?"), uzun `deep`; boş laflı özet ikinci turda yeniden sorulur (`BOS_LAF`). Sıralamada satırın gerçek sırası (`sira`). Okunan olayın yeni haberi artık kendi özetiyle gelir. Video: süre çubuğu ve sarma (`js/akis-cubuk.js`), uygulamada oynatmaya kapalı video önceden elenir (`aciklayan.oynar`), telefonda hata veren video kaldırılır. v9.4.0 birleştirmesinde düşen `.ai-liste` ve `.ai-mini` stilleri geri geldi; `kalite_kontrol.py` artık stili olmayan `ai-` sınıfını hata sayar |
| 9.9.0 | 27 Ara 2026 | Claude | PlayStation kupa odası: en yakın platin, bu akşam alınabilenler, adım adım platin yolu, kaçırılabilir uyarısı, resimli eksik listesi ve işaretleme, sıradaki av, vitrin, platin kutlaması ve paylaşım kartı, evde kupa rafı, JARVIS kupa cevapları |
| 9.9.1 | 27 Ara 2026 | Claude | Akış ile film ve PlayStation bölümü bağlandı (`js/akis-yapim.js`): derleyici haberin konusu olan yapımları `yapimlar` [{ad (özgün), yil, tip}] ve `oyunlar` [ad] olarak yazar (`OZET_SURUM` 4); kartta afişli sayfa ve "3 filmi incele" düğmesi. Film TMDB'de adıyla aranır, ad tutmazsa gösterilmez (`filmiBul`). Dokununca `filmDetay` ya da `psOyun` Akış'ın üstünde açılır; `film-kapandi` ve `tam-kapandi` olayıyla sayfa tazelenir, aynı habere dönülür. TMDB anahtarı yoksa film, eş profilinde oyun sayfası çıkmaz. Haber videosu kartın tamamında oynar (küçük kutu ve "Büyüt" kalktı), yazı üstünde, süre çubuğu en altta |
| 9.13.0 | 27 Ara 2026 | Claude | Gişe: gerçek bilet sitelerinden etkinlikler, satış ve azalma haberi, afiş destesi, şehir gecesi, sezon, gece planı, kapı ekranı, koçan defteri, seyahat şehirleri; Takvim ayrı sayfa, vizyon Film'de |
| 9.14.0 | 27 Ara 2026 | Claude | Kanal videoları (`scripts/kanal_video.py`, `KANALLAR` tablosu): yeni uzun videoyu Gemini YouTube adresinden izler (yalnız hafif model, ses tam, görüntü 10 saniyede bir, video başına tek istek) ve haber kartı olur; `liste` satırındaki `an` o bölümün saniyesidir, düğmesi videoyu oradan oynatır (`anDugme`, `akisIzle(id, sn)`, `kisaVideo.uzun`). Sınır: günde 15 video ve 7 saat, sayaç feed.json `kanalSayac`. Gezilecek yerler yalnız `SEYAHAT` kaynaklarından alınır, deprem ve savaş haberi Seyahat sekmesine düşmez |
| 9.10.0 | 27 Ara 2026 | Claude | Kilit ekranında iki bilet: Scriptable penceresinin kilit ekranı görünüşü (`kilitCiz`, js/ev-pencere-kod.js). Solda sıradaki plan, sağda (Parameter: 2) eşin notu, yeni bildirim, sonraki plan ya da kalan iş |
| 9.11.0 | 27 Ara 2026 | Claude | Akış üst çubuğu simgeli (`js/akis-simge.js`, `icons/akis/`, Fluent simgeleri): ilk sekme seçili uygulama simgesindeki fotoğraf. Film ve Oyun sekmeleri `KONU_SEKME` tablosundan gelir (`js/akis-yapim.js`); yeni konu, ör. seyahat, tabloya bir satırdır, simgesi hazır. Yapım haberin asıl konusu olmalı (`asil`). Görülen haber sekmede geri gelmez, sondaki düğmeyle açılır (`akisKonuEski`). Oyun sekmesi eş profilinde yok |
| 9.12.0 | 27 Ara 2026 | Claude | Akış'ta Seyahat sekmesi. Derleyicide altı yeni gezi kaynağı (`SEYAHAT`: kendi eleme listesi `SEYAHAT_DEGIL`, yaş sınırı 14 gün) ve kartta `yerler` alanı (`yer_oku`). Telefonda `js/akis-yer.js`: "Gezilecek yerler" sayfası, yerin tam ekranı, Dünyam'ın hayal listesine ekleme (`dunyamYer`), yeni gezi formu. Fotoğraf yalnız Vikipedi ve ortak depodan (`fotoBul(..., false)`), arama hakkı harcanmaz; yerin fotoğrafı yoksa şehrinki gelir ve altında yazar. Üst çubukta yedi simge kaydırmadan sığar |
| 9.12.1 | 27 Ara 2026 | Claude | Kilit ekranı biletleri: yazı beyaz ve kalın, dolu beyaz yalnız kedinin koçanında, kenar kesilmesi giderildi; pencere kodu yeni görünüşü 20 dakikada bir alır |
| 9.12.2 | 27 Ara 2026 | Claude | Ra yeniden çizildi (tarz aynı, yüz ölçüleri gerçek hâlinden): badem yeşil göz, alında mavimsi şerit, koyu yüz, dağınık çizgi, siyah pati, Luna'dan uzun boy. Dik pozları `RA_POZ` (tools/kedi_ciz.mjs); pencere resimleri `kedi/pencere-ra2-*.png` |
| 9.27.0 | 27 Ara 2026 | Claude | Satın alma ürün araması hızlandı (`js/satin-ara.js`, `js/satin-urun.js`) |
| 9.26.1 | 27 Ara 2026 | Claude | Akış film kartları: TMDB puanı yerine 10 üzerinden ortalama (`ortPuan`: IMDb, RT, RT seyirci, Letterboxd, Metacritic); Türkçe aramada bulunamayan yapım İngilizce adlarla bir daha aranır (js/akis-yapim.js) |
| 9.34.0 | 28 Ara 2026 | Claude | Gişe takibi: kişiye Ankara dışında şehir eklenir; kayıtlı seyahatin günlerinde o şehirdeki tarih ayrıca haber verilir; ad ve şehir farklı yazılsa da eşleşir |
| 9.34.2 | 28 Ara 2026 | Claude | Kayıtlar kaybolmasın: internetsiz girilen kayıt, dolu telefon deposu, yedek yükleme, güncellemeden sonra internetsiz açılış |
| 9.37.0 | 28 Ara 2026 | Claude | Para ve seyahat: bütçe ve gezi kayıtları iki telefonda kaybolmaz, iade e-postası tek ürüne işler, eski fiyat Al demez, açık faturalar görünür, iki kart ayrı; harcama ve rezervasyon düzeltilir |

| 9.38.0 | 28 Ara 2026 | Claude | Tartı denetimi ve beden-sağlık incelemesinin bulguları |
| 9.33.0 | 27 Ara 2026 | Claude | Gişe: sanatçı takibi kişi seçerek (js/gise-takip.js): fotoğraflı arama (bilet listeleri, Deezer, TMDB, Vikipedi), Takip ettiklerim (Benim / eş / Ortak), kişinin sayfası; Ankara'da tarih olsa da takip edilir, bildirim yalnız yeni tarihe |
| 9.32.1 | 27 Ara 2026 | Claude | Vizyondakiler: kapağa ya da ada dokununca filmin kendi sayfası açılır. PR 183 (9.32.0, harita oyunu) bu dala katıldı. |
| 9.32.2 | 27 Ara 2026 | Claude | Günün uyarısı bildirimi tekrar tekrar gelmez: telefona yazılamasa da açılışta bir kez gider, sunucu da kişiye günde bir kez yollar |
| 9.32.4 | 28 Ara 2026 | Claude | Gece bildirim gelmez (23:00-08:00, hafta sonu 10:00); biriken sabah gelir. Hatırlatma, ilaç, sayaç, çıkış saati ve "Sana ihtiyacım var" bekletilmez |
| 9.31.3 | 27 Ara 2026 | Claude | Film ve dizi kapakları: Türk yapımı Türkçe, ötekiler İngilizce kapak (`adK: 2`); kayıtlı kapaklar açılışta bir kez değişir, elle verilen görsele dokunulmaz. Açık PR 181 sürüm değiştirmiyor, içerilmiyor. |
| 9.31.2 | 27 Ara 2026 | Claude | Akış seyahat: otel, turizm sektörü, Türkiye içi ve ulaşması zor yer haberleri elenir (`hayal`); günde altı "Hayal Durağı" (`scripts/hayal.py`, Wikipedia, seçilmiş yurt dışı yerleri, son üç gün akışta). |
| 9.30.0 | 27 Ara 2026 | Claude | Gişe: büyütecin yanında 🔔 Alarmlarım; kurulan her ad ve altında şu an uyan etkinlikler, silme |
| 9.29.0 | 27 Ara 2026 | Claude | Satın alma: ek şart kesin uygulanır, karşılaştırma boş kalmaz (`js/satin-ara.js`, `js/satin-urun.js`) |
| 9.28.0 | 27 Ara 2026 | Claude | JARVIS ile konuşurken açılan pencere (yakındaki ATM listesi vb.) konuşma ekranının üstünde görünür; en yakın yerin adresi de söylenir |
| 9.27.1 | 27 Ara 2026 | Claude | Film adları: Türk yapımı Türkçe, ötekiler İngilizce (`adlandir`, js/film-veri.js; `trAd` eşleştirmede kalır); kayıtlı adlar açılışta bir kez düzeltilir (`adlariDuzelt`, `adK`) |

## Saatli not, haber türü, bildirimden kayda (v8.75.0)

- Eşe not: `shared.jarvisPosta` kaydına `an` (eşin göreceği ms) ve `ses` {id, sn} eklenebilir. `postaBana()` zamanı gelmeyen notu vermez; notları okuyan yeni kod bu işlevden geçsin. Sıradaki bildirimin kimliği `notKimlik(id)`, not geri alınınca `pushSil` ile sıradan çıkar. En çok yedi gün sonrası.
- `js/sesnot.js` iki yerde kullanılır: `sesBasla("gorev" | "not")`; kayıt başladığı yere döner (`sesKur` hedefleri).
- Haber türleri `HABER_TUR` (js/notify.js): tür, bildirimin açtığı ekrandan bulunur (`EKRAN_TUR`), farklıysa `eseHaber(…, { tur })`. Kapatılanlar `config.bildirimKapali`, profil belgesinde `bildirimKapali`. Betikler `bildirim.ortak(…, tur=…)` ile aynı seçime uyar. Eşin notu, ilaç saati ve kurulan hatırlatma türsüzdür, hep gelir.
- Bildirim adresi `ekran&tab=…&gun=…&kayit=…` olabilir; `kayit` listedeki `data-kayit` değeridir (`gorevGit`, `fatura-1`, `radar-1`). Akış kartı `akis&kayit=kart-<id>`. Uygulama kapalıyken gelen kayıt dokuz saniye beklenir.
- Park kaydı üç gün ana ekranda "Arabaya dön" satırı olarak durur.

## Seçilen yedi fikir ve son inceleme düzeltmeleri (v8.74.0)
- `js/miknatis.js`: günün on iki kelimesi yalnız tarihten çıkar, iki telefon aynı kelimeleri görür. `shared.miknatis` kimliği `<gün>-<profil>`; 30 günden eskiler silinmiş işaretlenir. Kelime havuzu `HAVUZ`.
- `js/bardak.js`: su, protein, hareket süresi ve uyku. Uygulamaya adım verisi gelmez, dördüncü katman bu yüzden harekettir. Panel "bardak".
- `js/terazi.js`: antrenman hacmini gerçek nesnelere çevirir (`SEY` çizimli, `BASAMAK` yalnız metin). `hafif` seanslarda hiç çizilmez.
- `js/tabak.js`: saf çizim; yemeği `TUR` desenleriyle üç gruba ayırır, protein dilimi gramla, öbürleri öğün sayısıyla dolar.
- `js/tombala.js`: `shared.tombala` kayıtları ayrıdır: `<hafta>` kart, `<hafta>-<i>` elle işaret, `<hafta>-odul` ödül. Böylece iki telefon aynı anda işaretleyince kayıp olmaz. Biten görevde artık `yapan` alanı vardır; görevi bitiren yeni bir kod yazarsan onu da doldur.
- `js/pansiyon.js`: bugün bir gezinin tarihleri içindeyse ev sahnesinin yerini alır; şehir bilgisi `gezi-kapak.js sehirBilgisi` ile gelir. Gezide çizgi roman kendiliğinden açılmaz.
- `js/pencere.js`: buğu bir canvas'tır, `touch-action: none` yalnız camdadır. Parmak izleri bellekte tutulur, yeniden çizimde kaybolmaz.
- Bildirimle açılacak yeni panel, `app.js handleShortcutDeepLink` içindeki izinli ada eklenmelidir. Eşe giden her bildirim `git:` taşır.
- Tutar okurken `ui.js tutarOku` (okunmazsa null), ay ve hafta adı için `state.js ayAdi / haftaAdi / uzunTarih`, Türkçe arama için `ui.js sadeYazi` kullanılır.

## Uygulamanın kendi bildirimi (v8.73.0)

- `bildirim/worker.js` (Cloudflare Worker + tek Durable Object, ücretsiz plan) telefon kayıtlarını ve saatli sırayı tutar, web push olarak yollar. `bildirim.yml` main'e gelince ya da elle çalışınca `kur.py` ile kurar; elle verilen tek şey `CLOUDFLARE_API_TOKEN` secret'ı. Yoksa iş sessizce geçer.
- Anahtarları `kur.py` üretir. Adres, istek anahtarı ve açık VAPID anahtarı `rooms/{oda}/radar/bildirim` belgesinde, gizli VAPID anahtarı yalnız Cloudflare'de. Günlüğe adres ya da anahtar yazma.
- Uygulamada tek giriş `notify.js` (`eseHaber`, `sendNtfy`, `gecHaberEkle`) ve `brifing-kur.js`; betiklerde `scripts/bildirim.py`. Hepsi önce kendi yolumuzu dener, kayıtlı telefon yoksa ntfy kanalına düşer. Bildirim açık mı diye `bildirimOlur()` sorulur, `ntfyTopic` değil.
- Tarama betikleri (fiyat, akıllı ev, etkinlik) `ortak()` ile bildirimi açık iki kişiye de yollar.
- Yeni bildirimde `git: "ekran"` ver: dokununca o ekran açılır (`?open=`). Görevde `liste&gun=YYYY-AA-GG`. Kestirme adresleri (`?add=`) bildirimden çalışmaz.
- Service worker kaydını silme: silinirse telefon bildirime kaydını kaybeder.

## Telefon eşleştirme ve Akış'ta kaynak (v8.71.0)

- `js/eslestir.js`: ayarlar karekodla ya da kopyalanan `ARSLAN-PAIR:` koduyla geçer, sunucuya yazılmaz. Karekod parçalara bölünüp döner (`AL2|no|sıra|toplam|veri`), her parça iki desenle gösterilir. Kodda üretim saati (`z`) var; alan telefon on dakikadan eskisini ve saatsiz eski kodu reddeder. Kod şifreli değildir.
- Eşin telefonuna giriş bilgisi ve ntfy kanalı gitmez; "Benim yeni telefonum" seçilince gider. Kurulu telefonun kişisi eşleştirmeyle değişmez. Göstermek özel bölüm kilidine bağlıdır.
- Akış: `konudanKart` (akis-bilgi.js) istek üzerine kartı Vikipedi maddesinden yazar; adresi olmayan eski `ai-` kartları gösterilmez (`kaynakli`). `sirala` görülen kartı geri getirmez, hepsi görülünce akış biter. `isNewsCard` bilgi kartını haber saymaz.

## Eşe giden haber ve sessiz saatler (v8.67.0)

- Eşe haber tek yerden gider: `notify.js` `eseHaber` (`eseBildir` aynı işlev). `sendNtfy` yalnız kişinin kendi telefonu içindir. Sessiz saat alıcının profil belgesindeki `sessiz` alanından okunur, haber ntfy `delay` ile bekletilir.

## Tarayıcı ve uyku kestirmesi (v8.67.0)

- `js/tarayici.js`: sonuçlar `jarvis.tarama` (kişisel, en çok 30), gönderilenler `shared.tarama`. Fotoğraf saklanmaz.
- Uyku kestirmesi profil belgesindeki `batch` alanına `uyku|başlangıç|bitiş` yazar (kural dosyası değişmedi); `uykuArkaPlandan` okur, `elle: true` olan geceyi ezmez.

## Özel bölüm kilidi ve sesli not (v8.63.0)

- `security.alan`: "hepsi" ya da "ozel". "ozel" iken uygulama açık gelir; özel içerik gösteren her yer (liste, arama, ana ekran, sürpriz paneli, JARVIS bilgisi, silinenler, yedek) `ozelKapali()` sorar. Özel kayıt gösteren yeni ekran da sormalı. Kilit değişince `arslan:kilit` olayı ekranı yeniden çizer.
- `js/sesnot.js`: ses `radar/ses_<id>` belgesinde, görevde `ses: { id, sn }`. Ses buluta gitmeden görev eklenmez.

## Silinenler (v8.62.0)

- `js/cop.js`: ortak kayıtlarda `deleted` işareti kaldırılır; kişisel dizilerden çıkan kayıt silinirken `copeAt(yol, kayit)` ile `jarvis.cop` içine kopyalanır (en çok 60, 30 gün). Liste konu süzgecinden geçer. Yeni ortak dizi eklersen `ORTAK` tablosuna satır ekle.

## Fiyat radarı ve Usta Bob (v8.60.0)

- `scripts/fetch_price_watch.py` sonucu `rooms/{oda}/radar/fiyat` belgesine yazar; ürün adı ve fiyat depoya ya da kayda yazılmaz. `data/price-watch.json` artık kullanılmaz.
- Akakçe'de fiyat alanı biçemle gizlidir, `innerText` boş döner; `textContent` okunur. Mağaza engellerse (Hepsiburada 403 verir) ürün adıyla Akakçe'ye bakılır. Model numarası tutmayan sonuç kabul edilmez.
- Olmazsa `neden` alanı yazılır, metni `RADAR_NEDEN` (satin-veri.js) içindedir. Denemek için iş akışını `deneme` girdisiyle çalıştır: `ürün adı` ya da `ürün adı|link`; hiçbir yere yazmaz.
- Usta Bob: `messages[].adimlar` sabittir, bitenler işin `bitenAdim` haritasındadır. Fotoğraflar `radar/bob_<iş>` belgesindedir (öncesi, sonrası, son gönderilen). Evdeki aletler `shared.aletler`.
- Çekme hareketi: alttan açılan pencere yalnız tutamak ve başlıktan çekilince kapanır (`surukle`, anaekran.js). Aşağı çekip yenileme ve kenardan geri gitme, `touch-action: none` olan yerde, tuvalde ve açık pencerede başlamaz (`oyunIci`, app.js). Yeni oyun alanına `touch-action: none` ver, yeter.

## Hediye defteri ve küçük işler (v8.59.0)

- `js/hediye.js`: `jarvis.hediye` yalnız kişisel kayıttadır, ortak kayda ve eşin ekranına hiç yazılmaz. `hediye_*` işleri eşle ilgiliyse sürpriz sayılır (`hediyeGizliMi`), aynı konuşmadaki ortak işler onaya düşer.
- Doğum günü önerisi `shared.kisiler` notlarından okunur; notta açıkça doğum günü geçmiyorsa gün tahmin edilmez, form açılır.
- PlayStation: `ps5.oynanan` (`durum`: boş, `bitti`, `birakti`), `ps5.kayit` ({oyunKod: {ad, puan, durum, sahip, t}}), `ps5.plusAl` ({"2026-12": [konsept]}), `ps5.kupa` (kupa odası: `say`, `tik`, `hedef`, `istek`, `aday`, `kut`), `ps5.gec` (destede geçilen), `ps5.aksam` (kaç kez "Başka" dendiği, 3 olunca önerilmez), `ps5.ayar` (butce, uyelikSon, bildir, baglanti, cikisYok). Yeni alanlar boş başlar, göç gerekmez.
- `kart_kopyala` işi hep onay düğmesiyle gelir, çünkü Safari panoya yalnız dokunuşun içinde yazar. Yapay zekâya kartların yalnız başlığı gider, içeriği gitmez.
- Zaman çizgisi: `shared.olayKalp` kişi başına bir kayıttır; eşin olayına ilk kalpte bir bildirim gider. Satıra dokununca `kaydaGit` ilgili ekranı açar.

## Alışveriş ve görevler (v8.58.0)

- Alışverişin günü yoktur: ekran, ekleme ve silme hep bugünün anahtarını kullanır (`gunu()`), `alisverisDevret()` açık ürünleri geçmişten ve ileri tarihten bugüne toplar. `selectedDate` yalnız görevler içindir.
- `data-kay="gün|id"` taşıyan satır kaydırılır: sağa bitti ya da alındı, sola görevde yarın, alışverişte sil. Aynı satırda `data-kaymaz` da olmalı, yoksa ekran kayar. Sol 36 piksel geri gitme hareketine bırakılır.
- Günün üç işi: işin kaydındaki `uc.{alperen|zeynep}` o günün tarihidir; ertesi gün kendiliğinden düşer. Herkesin üçü ayrıdır. Rutinlere yıldız verilmez.

## Beş ekran (v8.57.0)

- `js/arac.js`: `shared.araclar` her arabanın adı, plakası, rengi, kilometresi (`km`) ve park yeridir (`park`). `a1` ve `a2` kayda geçmeden de görünür. `shared.vehicle` kaydındaki `arac` hangi araba olduğunu söyler, yazmıyorsa birincidir. Eski `aracKm` ve `parkingPin` yalnız birinci araba için okunur. Park fotoğrafı buluta gitmez, `arslanlife_park_foto` anahtarındadır.
- `js/karar.js`: üç soru, tek çark. Sonuç dönüşten önce eşit olasılıkla seçilir. `shared.karar` kişinin kendi dilimleri ve bir daha çıkmasın dedikleridir. Turnuva ve hesap bölme `araclar.js` içinde kaldı. iPhone Safari titreşime izin vermez, orada yalnız tık sesi ve ok hareketi vardır.
- `js/vucut.js`: üst cümle iki uçta yedi günlük ortalamaları karşılaştırır. Hedef tarihi yalnız hız belirginse ve doğru yöndeyse yazılır. Hafif düzen eski ekranı kullanır, değiştirme.
- Kitap: sayaç `arslanlife_okuma` anahtarındadır. Kişi kaydındaki `dk` ve `dkSayfa` toplam süre ve o sürede okunan sayfadır; üç saati aşan sayaç sayılmaz.

## Dünyam (v8.56.0)

- Seyahat ekranının ikinci sekmesi. `js/dunyam.js` işaretleme, harita ve rota; `js/dunyam-kart.js` "Biliyor muydun" destesi.
- `shared.dunyam`: `u-<kod>` ülke, `s-<kod>-<ad>` şehir, `r-<an>-<sıra>` rota. `kim` ve `g` kişi başına işarettir. Gidilen ülke hayale kendiliğinden dönmez.
- Şehir listesi (`SEHIRLER`) çevrimdışı hızlı işaretleme içindir; listede olmayan şehir Open-Meteo ile bulunur, internet yoksa seçili ülkeye yazıldığı gibi eklenir.
- Beş yer ve beş lezzet şehir ilk açılınca bir kez Gemini'den gelir. Biten gezide tadılanlar işaretli gelir.
- **Bilgi kartları** yalnız Vikipedi yazısından çıkarılır, yapay zekânın kendi bilgisi istenmez; kartın arkasında kaynak vardır. Konu sırası: şehir, işaretli yerler ve lezzetler, ülke mutfağı, tarihi, kültürü. Dört kart kalınca yenisi istenir. Deste telefonda durur (`arslanlife_dunyam_kart`, en çok 700), ortak buluta yalnız sevilen bilgi yazılır.
- Rota: ikisi de "İsterim" derse eşleşir ve yeni gezi formunu doldurur; tarih kişiye bırakılır.
- Denenmeyen: gerçek Vikipedi ve Gemini cevabı, gerçek iPhone'da iki parmakla yakınlaştırma.

## Seçilen ekranlar 2: Ayarlar ve Gezinme (v8.55.0)

- **Ayarlar** (`js/ayarlar.js`): üstte beş durum satırı, altında beş kapı. Kapı içerikleri `index.html` içinde `data-kapi` bölümleridir; yeni ayar ilgili kapıya eklenir. Tek alanlar `AYAR_ALAN` ile yazınca kaydolur (`ayarKaydet`); oda, bulut girişi ve Firebase birlikte anlamlı olduğundan düğmeyle kaydedilir (`saveSettings`). Bildirim bölümü JARVIS panelindeki düzeni kullanır (`bildirimAyarHtml`).
- **Bildirim kapatma**: `ntfyEnabled === false` iken buluta boş kanal yazılır ve sıradakiler silinir; sunucu ve eş de göndermez. `NTFY_TOPIC` gizli anahtarıyla giden taramalar bundan etkilenmez.
- **Gezinme** (`js/gezinme.js`): `GRUPLAR` tek kaynak; Hepsi sayfası ve üst şerit ondan çizilir. Yalnız ekranı yazılı yerler (`["film"]`) şeritte görünür. Kardeşe geçmek geçmişe eklenmez. Yana kaydırma; yana kayan bir alanın, tuvalin, haritanın üstünde ve antrenman sürerken çalışmaz. Yeni kaydırmalı bileşene `data-kaymaz` ver.
- Alt çubuk: Ana sayfa, seçim, JARVIS, seçim, Hepsi. `bottomTabs[2]` eski sürüm için saklanır.
- Denenmeyen: gerçek iPhone'da kaydırma hissi.

## Seçilen ekranlar 1: Seyahat, İkimiz, Mekan, Ajanda (v8.54.0)

- **Seyahat** (`js/gezi-kapak.js` + `js/seyahat.js`): kapak, şehrin yerel saatine ve havasına göre SVG olarak çizilir; bilet, otel, valiz ve rota karoların içinde açılır (`currentSeyahatTab`). Bilet ve otel görüntüden okunur, formu doldurur, kaydı kişi yapar. Gezi alanları: `tat` (tadılacaklar), `soz` (günün cümlesi), `puan`, `enYer`, `enLokma`. Şehir bilgisi `arslanlife_sehir` yerel önbelleğinde.
- **İkimiz** (`js/ikimiz.js`): `shared.hal` içinde kişi başına tek kayıt, herkes yalnız kendininkini yazar, 18 saat sonra geçersiz sayılır. Plan kuralla seçilir (`planOnerileri`), yapay zekâ çağrılmaz; az enerjili olan belirler. "Olur" etkinliği `ikimiz: true` ile yazar. Nabız, hazine avı ve zaman kapsülü `etkinlik.js` içinde kalır, `ikimizAltHtml()` ile burada gösterilir; `setEtkinlikTab("kapsul")` bu ekrana yönlenir.
- **Mekan**: puan artık kişi başına `puanlar.{alperen,zeynep}` (1-10); eski `rate` yalnız ayrıntıda görünür. `nereyeSec(saat, konum, hava)` saf işlevdir: konum varsa 60 km, yoksa en çok kayıtlı şehir. Ekle ve düzenle aynı form (`mekanForm`). Kayıt önce yazılır, konum sonradan gelir.
- **Ajanda**: etkinlik, 120 gün içindeki özel gün ve seyahat tek listede (`gunGunHtml`), iki haftaya kadar gün gün, sonrası ay ay. "Size uyabilir" satırları `radarSuz` ile gelir, Ekle formu doldurur.
- Eşe giden bildirim `eseBildir`, kişinin kendi telefonuna giden `sendNtfy`; karıştırma.
- Denenmeyen: gerçek iPhone, iki telefon arası eşitleme, gerçek Gemini cevapları.

## Yıldızlı düzeltmeler 4: hatırlatma, hava, etkinlik, mekan (v8.53.0)
- `ozelGunHaberi` (brifing.js) özel güne 30, 14, 7 ve 1 gün kala saat 10:00 için haber üretir; hediye fikri yazılmaz, kişiye kendi doğum günü gitmez.
- Kilometre artık arabanın kaydındadır (v8.57.0); `shared.aracKm` yalnız birinci arabanın eski okumasıdır. `aracKmDurumu` günlük ortalamayı en az bir hafta arayla girilen iki okumadan çıkarır.
- `sabahBuz` ve `yuruyusSaati` hava.js içinde. Buz uyarısı 06:45'te, JARVIS uyarılarından kapatılır. Yalnız telefon hazırlar, sunucu brifingi üretmez.
- Konum yalnız izin önceden verildiyse ve 15 km'den çok değiştiyse kendi yenilenir.
- `radarSuz` aynı olayın haberlerini birleştirir, günü geçeni ve bir aydan eskiyi gizler. Kaynak hâlâ haber başlıklarıdır.
- `haritaPaylasimi` paylaşılan metinden yerin adını alır; kısa linkin içi tarayıcıdan okunamaz.

## Yıldızlı düzeltmeler 3: liste, film, kitap, PS5, tahlil (v8.52.0)
- `gorevOku` görev cümlesinden gün ve saati ayırır (yalnız baştaki ya da sondaki gün adı sayılır), saat görevde `saat` alanında durur. `urunleriAyir` tek cümledeki ürünleri böler.
- Saatli görevler ve ilaç saatleri mevcut ntfy sırasına `kayitHatirlatmalari` ile eklenir, kayıt değişince `arslan:sira` olayı sırayı yeniler. Bildirimde ilaç adı yazmaz. Sıra her telefonda uygulama açılınca kurulur.
- Tahlil: okunan değerler `labTaslak` onayından geçmeden kaydedilmez. Kâğıttaki aralık `t.ref`, listede olmayan ya da birimi farklı değerler `t.diger` içinde. Aralık yoksa "genel aralık" yazılır.
- Kitap: kişiye özel `basladi`, `bitti`, `left`; yılı bilinmeyen kitap yıllık hedefe sayılmaz. Film: `dizileriTazele` (film-akil.js) günde bir kez. PS5: `sanaGoreBes`, `tarihBul`.

## Yıldızlı düzeltmeler 2: para, kartlar, ilaç (v8.51.0)

- **Harcama** `js/ev.js`: `harcamaOku` tek satırı okur ("dün taksi 240,50"); `shared.harcamaTurleri` ({işyeri: {r, t}}, `firebase.js` içinde `reyonlar` gibi birleşir) düzeltilen kategoriyi hatırlar; `ayniAlisveris` fiş, el ve ekstre kaydını tutar + en çok 3 gün + işyeri ile eşleştirir.
- **Fatura**: tek form ekler ve düzenler. `tutarlar[YYYY-MM]` o ayın gerçek tutarı, okumak için `faturaTutari(b, ay)`. Taksit `ilkAy` ve `sonAy` ile tutulur, `faturaVadesi` son aydan sonra boş döner. Fotoğraf formu doldurur, kaydı kişi yapar.
- **Bilgi kartları**: düzenleme, IBAN'da son dört hane, çok kopyalanan üstte (sayaç yalnız telefonda: `arslanlife_kart_sayac`).

## Yıldızlı düzeltmeler 1 (v8.50.0)

- **Arama** `js/arama.js`: `kayitlar()` her modülün kayıtlarını, `SEKMELER` ekran içi sekmeleri verir; karşılaştırma `sadeYazi` ile. Yer dizisi `[ekran, sekme, data-kayit, {önceden yapılacak iş}]`; `app.js` `aramadanGit` süzgeci, ayı, günü, geziyi seçip `kaydaGit` çağırır. Yeni modül eklenince `kayitlar()` içine bir satır, karta `data-kayit` eklenir.
- **Kilit** `js/security.js`: beşinci yanlıştan sonra 30 sn, 1 dk, 5 dk, 15 dk bekleme (yeniden açılışta sürer), `security.lockDelay` (saniye), `kimlikDogrula()` kaldırmadan önce sorar, `#gizlilikPerdesi` arkaya geçerken iner.
- **Seyahat**: `trip.destination` şehirler alanı; valiz havası her şehir için ayrı, 16 günden uzak gezide geçen yılın aynı günleri (`archive-api.open-meteo.com`).
- **Bitki**: sulama arası mevsime göre; `KEDI_ZEHIRLI` / `KEDI_GUVENLI` (ASPCA); `sulamaSor` yeni bitkide son sulamayı sorar.
- **Araç**: `ARAC_ISLERI` dönemleri (ay); "Yaptırdım" sonraki tarihi yazar, `sonYapilan` tutar; serbest tür.
- **Nabız** `nabizBirlestir`: kayıt hafta anahtarıyla, cevaplar kişi kişi birleşir. Hazine avını yalnız hedef kişi çözer.

## Birleşen ekranlar (v8.49.0)
- 🧰 doğrudan Araçlar'ı açar. AI Koç, Aylık Karne, Haftalık Özet penceresi ve Kişisel'deki haftalık özet kalktı. "Haftamı özetle" JARVIS'in işi: `komuta.js` `haftaVerisi()` sayıları verir, `jarvis.js` `OZET` kuralı ile anlatır, önerdiği işler onaya düşer. Pazar 18:00'den sonra ana ekrandaki kutu sesli (`canliAc("hafta")`) ya da yazılı açar.
- `merak.js` silindi. Kaydedilen bilgiler `merakTasi()` ile Akış'taki Cep Kütüphanem'e (`akis.saved`, kimlik `merak_*`) taşınır.
- Hava tek kaynaktan gelir, model karşılaştırması yok. Mekan'da XP ve rozet yok. Fiyat Radarı'nda yapay zekâ fiyat tahmin etmez.
- Vizyondakiler Film'in içinde ayrı sayfadır (`vizyon.js`, v9.13.0). Dolap tarifi yalnız Mutfak'ta.

## Hata paketi ve ortak yardımcılar (v8.48.0)
- `ui.js`: `showToast` artık `undo: fn` kısayolunu da tanır. `sadeYazi` Türkçe harf farkını yok sayar (kategori, reyon, tekrar kontrolü bununla karşılaştırır). Arama kutusu olan ekran `odakKoruyarak(ciz)` ile yeniden çizilir, yoksa klavye kapanır.
- Fatura günü her yerde `brifing.js` `faturaVadesi(b, iso)` ile bulunur: ödenmişse ya da fatura bu ayın gününden sonra eklendiyse gelecek aya bakar. `dueDay`'i doğrudan bugünle karşılaştırma.
- Reyon kuralları `liste.js` `AISLE_RULES`, sıra önemlidir. Elle değiştirilen reyon `shared.reyonlar` içinde (`{r, t}`) iki telefonda da hatırlanır.
- Profil değiştirme: seçim Kaydet'e kadar beklemede kalır. Önce eski profil buluta yazılır, `profileGec` kişisel alanları boşaltır; `meta.profilBekliyor` doluyken bulut okunmadan kişisel yazım yapılmaz (boş kayıt öbür kişinin verisini ezmesin).
- Yedek dosyasına anahtar, parola ve kilit girmez (`GIZLI_AYAR`). Yükleme bu telefonun ayarını korur, önceki hâl `arslanlife_yedek_oncesi` içinde durur.
- Hediye fikri `specialDays[].hediyeler[profil]` içinde, yalnız yazana gösterilir; `giftIdea` eski kayıtlar içindir.
- Döviz: uydurma yedek kur yok. İnternet yoksa son alınan kur tarihiyle gösterilir.
- Sağ kenar menüsü ve yüzen 🤖 düğmesi kaldırıldı. Alt çubuktaki JARVIS'e dokununca canlı konuşma, basılı tutunca yazışma penceresi açılır (klasik ana ekranda dokunmak yazışmayı açar).

## Akış: haberler kendiliğinden tazelenir
- GitHub zamanlanmış `feed.yml` taramasını çoğu gün atlıyor. `akis.js` `haberTara`: haber 3 saatten eskiyse akıllı evin kontrol anahtarıyla taramayı başlatır, en çok 90 dakikada bir; anahtar yoksa bir şey yapmaz.
- `scripts/gemini_sor.py`: Actions betiklerinin Gemini çağrısı, açık modelleri listeden bulur, yoğunlukta yeniden dener.

## Akış: 10 fikir (v8.43.0)
- `akis-ek.js`, Dergi'nin ekleri: evden haberler (`olaylar`'dan şablonla yazılır, Gemini'ye gitmez; görev metni gösterilmez), muhabir (foto `radar/foto_*`), eşin seçtiği kapak, hangisi uydurma, zaman makinesi, haber küresi (`HARITA`'dan geri açılır), yılın kitabı, haberi işe çevirme (`isOner`). Oyunlar yalnız Dergi'de durur.
- `shared.akisOrtak` türleri: gazete, muhabir, kapak kalıcı (60/120/60), gerisi son 90 kayıt.
- Beş günlük merak dizisi `akis-bilgi.js` `diziHazirla` içinde; kartlar bir kerede yazılır, her gün biri açılır.
- `scripts/akis_takip.py` (feed.yml): takipteki olayda gerçek gelişme varsa kişinin ntfy kanalına bildirim, günde en çok üç. Gönderilenler `radar/akis_bildirim` belgesinde. Kayda başlık yazma, çalıştırmalar herkese açık.

## Akış: 20 öneri (v8.42.0)
- `akis-zevk.js`: günün payı (`elliKes` yalnız `renderAkis` içinde uygulanır; Haber sekmesi, 5 dakika ve dergi tam listeyi görür) ve öğrenme. Beğenilen ve hızla geçilen başlıklar (`akis.sevdigi`, `akis.gectigi`), film puanları ve oyunlar Gemini'ye gider, kart başına sevme (s) ve bilme gereği (b) puanı döner; telefonda 5 gün saklanır. Gemini yoksa konu puanı ve kaynak sayısı yeter.
- `akis-ilgi.js` ağ kullanmaz, ekran çizmez: konu sözlüğü, `akis.konu` puanları (yarı ömür 45 gün), `ilkBes`, `sirala` (ilk beş, sonra her 10 kartta 3 önemli, 3 hobi, 2 ilgi, 1 bilgi, 1 sürpriz; araya video; ne önemli ne sevilecek haber en sona), `nedenSozu`, `guvenSozu`, hatırlatma (3/10/30 gün), okuma arşivi. `akis-pano.js` ilgi panosu ve Instagram kapısı.
- Sana özel sırası oturumda sabittir (`ozelSira`): geçilen kartlar yerinde kalır, yeni kart gelince yalnız ilerisi yeniden dizilir.
- `akis-bilgi.js`: günde 15 kart, Türkçe Vikipedi'den TELEFONDA alınır. Derleyici alamaz: Vikipedi GitHub Actions adreslerine 429 veriyor, bunu aşmaya çalışma. Gemini yalnız konu seçer ve maddeyi kısaltır. `yeniBul` okunan olayın yalnız yeni kısmını yazar.
- Derleyici: dünya basını (`YABANCI`, `dil: "en"`, telefon ya da secret çevirir), `KANALLAR` ile kısa videolar (`feed.json` içinde `videolar`). Kanal eklemek için `KANALLAR` listesine kanal kimliği yaz.
- Okundu sayılmak için kartta en az 2,5 saniye gerekir. Hafıza testi, sayaç ve "Ortamda Sat" etiketi kaldırıldı.
- TR/EN düğmesi (`akis-dil.js`): yalnız kart metni değişir. Dünya basını aslıyla (`en` alanı ya da ham kart), Türkçe kartlar Gemini çevirisiyle gelir. Sıralama ve öğrenme Türkçe karttan yürür; arayüz ve Dergi Türkçe kalır.
- `?open=akis&dk=5` beş dakikalık turu açar. Kestirmeler'den `webapp://` ile açılması gerçek iPhone'da denenmedi.

## Akış: iki tasarım yan yana (v8.40.0)
- Alperen dergiyi "çok oyun gibi" buldu, ilk tasarımı geri istedi ama ikisi de kalsın dedi. Akış ilk haliyle açılır (`akis-ilk.js`: tam ekran fotoğraf, altta yazı, sağda dört düğme), üstteki "Dergi" düğmesi günün sayısına geçer. `akisSec("ilk" | "dergi")` seçimi telefonda hatırlar.
- v8.41.0: ilk tasarım sadeleşti (sekmeler, büyük yazı, ince simgeler, fotoğrafın kendi rengi; sayaç, +5 ve cam kutu üst çubuktan gitti, hepsi arama simgesindeki sayfada). Yana kaydırınca aynı haberin derini: Devamı, Nasıl başladı? (`timeline` yoksa `gecmisSor`, `arslanlife_akis_gecmis`), Kim ne yazdı? (`parcalar`).
- Amaç (Alperen): ülke ve dünya haberini takip etmek, yeni bilgi öğrenmek, Instagram yerine burada kaydırmak, ilgi alanını öğrenip ona göre içerik getirmek.
- İlk tasarımı sade tut: oyun, tahmin, kedi ve tavşan deliği orada görünmez. Konu, linkten kart ve "Bütün akış" ilk tasarımda açılır; `sinema` yalnız sayıyı okur.

## Akış: günün sayısı (v8.39.0)
- `akis-sayi.js` veri ve yapay zeka, `akis-dergi.js` ekranlar (kapak, deste, sohbet, tavşan deliği, merak zinciri, gazete), `akis.js` kaydırmalı okuma, detay, saklananlar. Kapağa `gorunum = "dergi"` ile girilir; `akisGit(ad)` ekran değiştirir.
- Sayı kişiye özeldir, telefonda durur (`arslanlife_akis_sayi`), günde iki kez kurulur (15:00 öncesi sabah). Önce puanla kurulur, Gemini cevabı gelince `sayiCevap` düzenler. Gemini yoksa kapak yine çalışır.
- Kişisel: `akis.takip`, `akis.okunan` (120), `akis.balon`. Ortak: `shared.akisOrtak` (`tur`: tahmin, sofra, gazete). Birleştirme `akisOrtakBirlestir`: aynı kimlikte ilk yazılan soru kalır, oy ve notlar kişi kişi birleşir.
- `baglam()` Gemini'ye tutar, sağlık ayrıntısı veya kişi adı göndermez. Haber metni dışında bilgi uydurulmaması istemlerde yazılıdır.
- Derleyici: `kumele()` aynı olayı tek kartta toplar (`parcalar`), Atom okunur (NTV), `--deneme` dosya yazmadan kaynakları sınar (iş akışında `deneme` kutusu). `GEMINI_API_KEY` secret'ı 22 Aralık'ta boştu; boşken çeviri ve düzenleme telefonda yapılır.

## Modüller

| Dosya | Alan |
|---|---|
| `spor.js` | Antrenman, set/dinlenme sayacı, Vücut (Mi Scale 2) |
| `tum-vucut.js`, `tum-program.js` | Tüm vücut planı: hareketler, günler, kurulum, adım |
| `beslenme.js` | Öğün/makro, barkod, Dyt. Mia |
| `ev.js` | Ev ve araç yönetimi, bütçe |
| `akilliev.js` | Akıllı ev: durum, Luna, sahneler, odalar, bakım, komut |
| `muzik.js`, `film.js`, `kitap.js`, `ps5.js` | Eğlence: müzik, film/dizi, kitaplık, PlayStation (öteki dosyaları `ps-*.js`) |
| `akis.js`, `akis-ilk.js`, `akis-sayi.js`, `akis-dergi.js` | Bilgi ve haber akışı |
| `liste.js` | Ortak alışveriş ve görev listeleri |
| `gise-veri.js`, `gise.js`, `gise-gece.js`, `gise-uzak.js`, `gise-sor.js` | Gişe: etkinlik ve bilet (ayrıntı "Gişe" başlığında) |
| `etkinlik.js`, `mekan.js`, `seyahat.js`, `hava.js` | Ajanda ve özel günler (Takvim), mekanlar, seyahat, hava |
| `enabiz.js`, `ilac.js` | Tahliller, ilaç hatırlatıcı |
| `araclar.js`, `komuta.js`, `ustabob.js`, `bitki.js` | Araçlar, hafta verisi, tamirat asistanı, bitkiler |
| `jarvis.js`, `jarvis-is.js`, `jarvis-bilgi.js`, `jarvis-ekip.js`, `jarvis-beyin.js`, `jarvis-panel.js`, `jarvis-zihin.js`, `randevu.js`, `gun-akisi.js`, `aksam.js`, `jarvis-huy.js`, `dedektif.js`, `birlestir.js`, `panel.js`, `sehir.js`, `anlatan.js`, `sahne.js`, `macera.js`, `yer.js`, `fisilti.js`, `anaekran.js`, `canli.js`, `brifing.js`, `brifing-kur.js` | JARVIS: sohbet, işler, bilgi, brifing |
| `gemini.js`, `notify.js` | Gemini istemcisi, ntfy |
| `app.js`, `state.js`, `firebase.js`, `ui.js`, `security.js`, `diagnostics.js` | Çekirdek: yönlendirme, durum, eşitleme, arayüz, kilit, tanılama |


## Veri bölme (Faz 0)
- v8.4.0 aşama 1: veri ayrıca `rooms/{room}/bolumler/{sahip}__{bölüm}` belgelerine çift yazılır (okuma hâlâ eski belgeden). Test Et mesajı 'Bölümler: X eşit, Y farklı, Z eksik' gösterir.
- Aşama 2 (okumayı bölümlere geçirmek) yalnızca iki telefonda da 'farklı 0, eksik 0' görülünce yapılır.
- v8.5.0 aşama 2: okuma bölüm belgelerinden (`birlestir`); bölümler ana belgeden eskiyse veya yoksa eski belgeye düşer. Eski belge hâlâ çift yazılıyor. Aşama 3 (eski belgeye büyük alanları yazmayı bırak) iki telefon bir süre sorunsuz çalışınca.

## Ürün yönü (ALPEREN'in cevapları, 2026-12-21)
- En çok kullanılanlar: spor, müzik, beslenme. Yeni eklenen kartları seviyor ama geliştirilmeleri gerekiyor.
- Şikâyet: ekranlar karışık; modüllerin ince ayara (tuning) ihtiyacı var.
- İstenen yeni alanlar: seyahat ilk sırada, başka fikirlere açık (Claude/Gemini öneri getirsin).
- JARVIS hedefi: Tony Stark'ın JARVIS'i gibi; her şeyi yapabilmeli, hem kendiliğinden uyarmalı hem komut almalı.
- Ortak/kişisel: her şey ortak olsun, isteyen kullanır; eşle ayrım yapılmasın.
- Sonuçlar: önce sadeleştirme/tuning (karışıklık), sonra JARVIS eylemleri, seyahat ve yeni alan önerileri.

## Spor modülü kuralları (v8.6.0)
- Bacak günü bilerek yok: ALPEREN bacağı pilatesle çalıştırıyor. Önerme.
- Hareket geçmişi, rekor ve kg önerisi hareketin **adına** göre eşleşir (`exerciseKey`), kimliğe göre değil. Şablondaki adları değiştirmek geçmişi koparır.
- Sıradaki antrenmanı `getGunProgrami()` kurar (`js/program.js`, bkz. Yaşayan program). Yeni şablon hareketi eklenince `EXERCISE_MUSCLE` tablosuna da ekle.
- Set sayısı `getPlannedSets()` ile tabandan en fazla 1 oynar ve nedeni ekranda yazar.
- Set girişinde silik tekrar yazısı her zaman hedeftir, önceki tekrar değildir. Aynı bölgeyi çalıştıran iki ana hareket arka arkaya konmaz.
- Uyku kartı Vücut modülündedir.

## Akıllı antrenör (v8.7.0, `js/antrenor.js`)
- Program şablonları, öneri ve dönem mantığı `antrenor.js` içindedir; ekran `spor.js` içinde kalır.
- Dönemler: Dönüş (28 gün) > Temel > hafif hafta > Hacim > hafif hafta > Güç > hafif hafta > Temel. Başlangıç, kayıtlardaki 42+ günlük son aradan sonraki ilk antrenmandır; elle değiştirilebilir (`state.spor.coach.start`).
- Hafif hafta otomatik başlamaz, önerilir: 4. haftadan sonra 2+ ana harekette 3 kayıttır ilerleme yoksa, setlerin çoğu "zor" işaretliyse ya da dönem 8 haftayı geçtiyse.
- `state.spor` altına yeni alan eklenince `firebase.js` içindeki profil okuma listesine de eklenmeli, yoksa buluttan okurken silinir.
- Hafif hafta kayıtları (`hafif: true`) ilerleme ve kg önerisi hesabına girmez.
- Set üzerindeki zorluk işareti: `his` = kolay | tam | zor.

## Koç Jr (v8.8.0, `js/koc.js`)
- Antrenman sürerken her ekranda alt menünün üstünde koç şeridi durur (`#kocDock`): sıradaki set, dinlenme sayacı, tek cümlelik mesaj. Fzt. Dre ayrı kalır.
- Uyarı, öneri ve hızlı cevaplar (kaç kg, makine dolu, ağrı, form, ne kaldı, vaktim az) kurala dayanır, internet ve Gemini gerekmez. Yeni bir uyarı `mesaj()` ya da `setYorumu()` içine eklenir.
- Kg ve dönem mantığı `antrenor.js` içindedir; koç oradan okur, ikinci bir hesap yazma.
- Serbest sorular `sendSporCoachMessage` ile Gemini'ye gider: antrenmanda hızlı model ve 40 kelime, dışarıda daha bilgili model ve 110 kelime. Cevap akarak yazılır (`onText`).
- `callGemini(prompt, beklenenJson, ayarlar)`: ayarlar üçüncü sıradadır. `quick: true` modelin düşünme süresini kısar.
- Ses (`state.spor.coach.ses`) varsayılan kapalıdır. Ekran, antrenman sürerken Wake Lock ile açık tutulur (4 saat sonra bırakılır).

## Müzik ve DJ hafızası (v8.15.0, `js/muzik.js`, `js/dj.js`)
- `muzik.js` liste üretimi, katalog doğrulama ve çalardır; `dj.js` zevk, engelleme, ekran görüntüsü, eşleşme oyunu ve yeni çıkanlardır.
- Mod ve sahneler tek `SECENEKLER` dizisindedir; seçim ve ayarlar `localStorage arslanlife_muzik_ayar` içinde kalır. Şarkı satırında yalnız çal, ⭐ ve ⋯ durur, yeni işlem ⋯ menüsüne eklenir.
- **Antrenman listesi** `antrenmanPlani()`: süre `getGunProgrami()`'dan gelir. Şarkıda `bolum` = isinma | agir | sakin.
- **Zevk** `state.music.zevk`: `sanatci` ve `tur` puanları (dinledi, geçti, benzeri...), `ornek` (ekran görüntüsü), `engelli`. Favori ve "önerme" listeleri puana okurken katılır, ayrıca yazılmaz. Engel hem istekte hem `verifyCandidatePool` içinde uygulanır.
- **Eşleşme oyunu** `shared.eslesme`: oylar `oy.{kişi}.{sıra}`; birleştirme kişi kişidir. İkisi bitince eşleşenler ortak listeye girer.
- **Yeni çıkanlar**: iTunes `lookup` (sort=recent), son 60 gün, üç günde bir, sonuç yalnız telefonda saklanır.
- **Eksik kapaklar** `kapakTamamla()`: kapağı olmayan favorilere kapak, önizleme, tür ve Apple bağlantısını arkadan, Apple sınırına uygun aralıkla getirir. Müzik açılınca ve ekran görüntüsünden ekleyince çalışır; bulunamayan `kapakDeneme` ile bir hafta bekler.
- **`js/dinle.js`** (v8.16.0): `simdiNe()` saat dilimi, `RUH` tek dokunuşluk ruh halleri; seçim `music.ruh.say` içinde dilim dilim öğrenilir. `havuzDoldur()` her ruh hali için duyulmamış, doğrulanmış şarkıları telefonda (localStorage) hazır tutar; `hazirListe()` 15 şarkının varsayılan 13'ünü buradan alır. **Kullanıcı favorilerinin geri önerilmesini istemiyor**: yeni liste kuran her yer `bilinenler()` ile elemeli. Çalınanlar `music.duyulan` içinde kısa iz olarak kalır. `favoriTani()` her favoriye bir kez `enerji` (1-5) ve `grup` yazar, süzgeçler bunlardan gelir. `djSoyle()` listeyi yerinde düzeltir, kalıcı istekler `zevk.kurallar` içindedir. `haftalikKur()` haftada bir `music.haftalik` kurar, `tepki` sonraki haftayı yönlendirir.
- **`js/tanima.js`** (v8.19.0): şarkı özellikleri sabit `OZ` sözlüğünden gelir ve şarkıda `t.oz` olarak durur (`bpm`, `yil` ile birlikte `favoriTani()` yazar). `ozellikProfili()` sevilen ve geçilen şarkıları karşılaştırır, elle düzeltme `zevk.ozellik` (1 | -1 | 0) hesabın önüne geçer, `ozIstemi()` bütün müzik isteklerine `zevkIstemi()` içinden girer. **Hızlı tadım**: tam ekran kart destesi, kayıt `music.tadim.l`; sola kaydırılan `tadimRed()` ile `engelliMi()` içinde her yerde elenir.
- **`js/yolculuk.js`** (v8.19.0): kişinin yazdığı ruh halleri `music.ruhOzel`, geçiş anahtarı `gecis-{baş}-{son}` ve ayarı `music.gecis`, keşif yolculuğu yalnız telefonda (`localStorage`). Ruh hali okuyan yer `RUH[k]` değil `ruhTanim(k)` kullanmalı. `akis` alanı olan tanımda havuz şarkıya `yer` (0-100) yazar.
- Gizli havuzlar `tadim` ve `surpriz`: her listeye bir 🎲 sürpriz girer; favorilenen sürpriz (`t.surpriz`) o türe kapı açar.
- Firestore `undefined` ve iç içe dizi kabul etmez; şarkı nesnesine yeni alan eklerken dikkat.
- Ağır set bölümündeki tepkiler `zevk.spor` içinde tutulur ve antrenman isteğine `sporIstemi()` ile girer.
- **`js/kayit.js`** (v8.17.0): "ArslanLife Dinleme" kestirmesi `ad|sanatçı|çalınma|atlanma|son çalınma` satırlarını panoya koyar, `kayitIsle()` `music.kayit`'e yazar; `zevkProfili()` ve "Unuttuğun sevdiklerin" bunu okur. `KANAL`: ruh hali başına bir telefon listesi (Arslan Hareketli / Viking / Sakin / Spor; Zeynep'te Viking yerine Ritim), yeni şarkılar "ArslanLife Ekle" ile gider (Kestirmeler liste boşaltamaz).
- **Konser kutusu**: `gise-veri.js` `sevdikleri()` ile Gişe'nin kaynağından gelir; ayrı tarama yok. Sanatçı adlarını `data/` klasörüne ya da Actions günlüğüne yazma, depo herkese açık.
- Apple Music'e aktarma tek yerdedir: `listeAktar(ad, sarkilar)`.
- Kullanıcı "anı şarkıları" fikrini istemedi.

## JARVIS (v8.20.0)
- Hedef: bütün sistemi yöneten tek asistan. Ana ekrandaki kutu, alt çubuktaki JARVIS (basılı tut) ve JARVIS ekranı aynı `jarvisSor(metin, yer)` işlevini kullanır; eski "Dağıt" kutusu kalktı.
- **Yeni iş eklemek**: `js/jarvis-is.js` içindeki `ISLER` sözlüğüne bir kayıt. `tarif` Gemini'ye gider, `yap()` `{ metin, geri }` döndürür ya da anlaşılır bir hata atar. Başarı sözünü asistan değil uygulama söyler.
- **Geri alma** adımları düz veridir ve mesajla saklanır; yolda dizi sırası yerine `#kimlik` kullanılır. Yeni işin geri alması kaydı birebir eski hâline getirmeli.
- Kayıt adla bulunur (`bul()`); iki aday varsa tahmin edilmez, sorulur. Ev cihazı komutları her zaman tek dokunuş onay ister.
- **Bilgi** `js/jarvis-bilgi.js`: her bölüm ayrı korunur, özet gider. Vücut ve bütçe ekranlarının yazısı gönderilmez.
- **Hafıza** `jarvis.notlar` (en çok 80 kısa not). Eski `jarvis.memory` ilk açılışta notlara bölünür.
- **Brifing**: metni `js/brifing.js` kurar ve hiçbir şey import etmez, çünkü telefon ve GitHub Actions aynı kodu çalıştırır. Bildirim ntfy sırasına önceden konur (`delay` + `sequence_id`), saatinde gelir. Telefon hazırladığını `jarvis.brifingSira` içine yazar, sunucu ona dokunmaz. Brifing metnini Actions günlüğüne yazma.

### Günün oyunları (v8.45.0)
- `oyunlar.js` + `oyun-havuz.js`: gizemin yanında her gün havuzdan dördü (`gununOyunlari(t)`): telepati, emoji, kelime, hız, çizim, labirent (`labirent.js`). Oyunlar ve sorular tarihten hesaplanır, iki telefonda aynıdır; havuza ekleme yapınca sıra değişir, bu yüzden iki telefon aynı sürümde olmalıdır.
- Kayıt `shared.oyun`, halka kimlik: `<gün no % 14>-<oyun>-<profil>`, çizim `cizim-<gün no % 2>-<profil>`. Kayıt büyümez; okurken `t` tarihi denetlenir. Çizim en çok 2,6 KB yazıdır. Yarım kalan oyun yalnız telefonda (`arslanlife_oyun`).
- Puan kişi başı oyun başına en çok 3 (`oyunPuani`), hafta pazartesi başlar, ödül cümlesi `ODUL`. Parmakla çizilen tuval (`.oy-tuval[id]`) açıkken pencere kaymaz (css `:has`); o ekrana tuval, kalem ve gönder düğmesinden başka uzun bölüm ekleme. Oyunlar (gizem, dublaj, kedi atışması ve şarkı eşleşmesi dahil) bildirim GÖNDERMEZ: yan yana oynanıyor (kullanıcı isteği, 27 Ara 2026). `tools/oyun_testi.mjs` denetler.
- **Büyüyen havuz (v9.6.0)**: havuzda 16 oyun var, günde dördü gelir (gizemle beş); `dagit` her oyunu dört günde bir, üst üste gelmeden dağıtır. Yeni oyunlar `YENI` kabındadır (`oyun-kap.js`): `oyun-bomba.js`, `oyun-tahmin.js` (kasa, yalancı, yasak, burun, yarım resim), `oyun-yaris.js` (iğne, Ra, kaç tane, kule), `oyun-hafta.js` (mama avı, dört pati; dördün dışında, hep açık). Sorular `oyun-havuz-2.js`, harita `igne-harita.js` (yalnız gerekince iner). HTML tek işlev çağırır: `oyunYap(oyun, eylem, …)`.
- **İğneyi batır (v9.32)**: günde 8 yer (5 Türkiye, 3 dünya). Her yerin fotoğrafı ve anlatımı `js/igne-bilgi.js` içindedir; havuza yer eklerken oraya da ekle (`oyun_testi` denetler). Fotoğraflar Wikimedia Commons’tan bağlantıyla gelir.
- Kaldırma: `yok-<oyun>` { t, acik }. Günlük oyun ertesi gün, yayılan oyun hemen kalkar; geçmiş puan değişmez. Aynı kaydı iki telefon yazıyorsa (`dortpati`) `yaz` zamanı eskisinden büyük tutar. Burnunun dibinde fotoğrafı `radar/burun_<profil>` belgesindedir. Testler: `tools/oyun_testi.mjs` (CI'da).
- Yeni oyun eklemek: `YENI` kabına bir kayıt. Eski altısı için `OYUN`, `HTML`, `oyunPuani`. Ana ekranda tek satır (`oyunSatiri`) ve "Günün oyunları" kutusu vardır; gizem kutusu buraya taşındı.
- **Kör labirent (v9.4.0)**: 8x8, 150 saniye, üç can, üç hak; anahtar alınmadan kapı açılmaz, süpürge 0,85 saniyede bir yürür. Günün kuralı `gunNo % 5` (`KURAL`): yürüyen duvarlar, ayna, buz, hayvan dili, unutkan kedi. Yıldız: çıkmak, üç balık, can kaybetmemek. Üretim tuzağa ve süpürge yoluna girmeyen tam çözüm bulunana kadar dener; `tools/labirent_testi.mjs` bir yılı dener, CI'da çalışır. Üretimi değiştirince iki telefon aynı sürümde olmalıdır. Eşin konumu canlı gönderilmez, kareler harf ve sayıyla söylenir (C4).
- **Dublaj (v9.4.0)**: iki kişi de yazar, eşin sözü sen yazana kadar kapalıdır, ikisi yazılınca aynı resimde açılır ve kilitlenir. `gul-*` kaydı "bu kişi eşinin sözüne güldü" demektir. Alttan açılan pencerenin altındaki boşluk (iOS klavyesi) `.kk-cek` gölgesi ve `.kk-perde` taşmasıyla örtülür.

### JARVIS internet ve her soru (v8.44.0)
- `HER_SORU` (jarvis.js) yazılı ve sesli konuşmada ortak kural: kişisel soru kayıtlardan, genel soru modelin bilgisinden, güncel soru internetten.
- `internet.js` `internetteAra(soru)`: önce `geminiAra` (REST `google_search`; ücretsiz katmanda yalnız 2.5 modelleri), olmazsa canlı modelin `googleSearch` aramasının yazısı. Yalnız soru gider, kişisel kayıt gitmez. Yazılı sohbette JARVIS `internette_ara` yazar, sonuç gelince ikinci kez sorulur; o turda yalnız `ARAMA_SONRASI` işleri kabul edilir. Bulgu `m.web` içinde kalır, "takvimime ekle" onu kullanır.
- `mac.js` takımların sıradaki maçlarını `data/fikstur.json` dosyasından okur; dosyayı `scripts/fikstur.py` haber derlemesiyle birlikte günde birkaç kez yazar (ESPN, anahtarsız). Telefon ESPN'e doğrudan gitmez: ESPN bazı tarayıcıları 403 ile geri çeviriyor. Yeni takım `TAKIM` listesine ESPN numarasıyla eklenir, betik listeyi oradan okur. Sorulan ya da hafızada geçen takımın maçları JARVIS'in bilgisine hazır girer (`takimBilgisi`).
- Güncel her soru önce Tavily'ye gider (`internet.js tavilyAra`, telefondan doğrudan). Ayarlar'daki `tavilyKey` ücretsizdir (ayda 1.000 hak, bir soru 2 hak); yoksa ya da kabul edilmezse sınırlı anahtarsız kapı kullanılır. İki arama birleşir (son bir ay + sınırsız), her kaynak yayın tarihiyle modele verilir; Tavily'nin hazır cevabı kullanılmaz, eski etkinliği yeni gibi verebiliyor. JARVIS sonuçları kendisi okur (`ham: true`), diğer ekranlarda hafif model özetler.
- Kişinin anahtarında 2026-12-23'te görülen: 2.5-flash 404, canlı arama 1011 kota, 3.7-flash sınırı 20. Bu yüzden Google araması yalnız yedektir.
- Model seçimi (`callGemini`): kolay iş hafif modelle (Flash-Lite, sonra Gemma), zor iş büyük modelle (Flash) başlar. `zor: true` ya da `preferLite: false` zor demektir; hiçbiri yazılmazsa fotoğraf zor, gerisi kolaydır. JARVIS'te `ZOR_SOZ`, fotoğraf, plan ve uzun söz zordur. Biri dolarsa (429) ya da bozuk JSON verirse sıradaki dener; günlük hak bittiyse o modele bir saat gidilmez.
- Yedek arama sırası (`internet.js googleda`): Gemini REST araması, canlı modelin araması, sonra `geminiSayfadanAra` (url_context ile Google Haberler ve Vikipedi). Hepsi olmazsa `hata.neden` ekranda küçük yazıyla görünür (kod ve sınır; anahtar ve soru yazılmaz). Bazı ücretsiz anahtarlarda Google araması sınırı 0'dır.
- "Sen kontrol et" gibi sözde `yenidenAra` cevapsız kalan son soruyu (`s.acikSoru`) yeniden arar.
- Canlı konuşmada modelin kendi Google araması kapalıdır; `internette_ara` ayrı bir araçtır, aramayı uygulama yapar. Model "bakıyorum" deyip aracı çağırmazsa `sozBitti` devreye girer: bir kez cevabı ya da uyarıyı verir, ikinci kez Google düğmesi gösterir.
- `canli.js` `DENE`: üçüncü değer modelin kendi araması; kurulum reddedilirse aramasız açılır.
- Canlı ses tek `AudioWorklet` ("cal") ile kesintisiz çalınır; parça başına ayrı kaynak kullanma, çıtırtı yapar. iOS 27.0'daki cızırtı ayrıca WebKit 326286 hatasıdır (yankı önleme açıkken), 🔊 düğmesi sesi kısar.
- **Temiz ses** (`arslanlife_temiz_ses`, telefonun seçimi): yankı önleme hiç açılmaz, JARVIS konuşurken mikrofon bırakılır (`mikBirak`), söz bitince `mikDon` açar; sözü kesmek için topa dokunulur. Ses izi bu kipte ayrı saklanır. Kesin çözüm iOS 27.2 olabilir; gerçek iPhone 17'de denenmedi.

### Gizem, dünya sofrası, kılık, ev grubu (v8.31.0)
- `gizem.js`: günün bulmacası tarihten hesaplanır, iki telefonda aynıdır. 24 Aralık 2026'dan beri `gizem-bulmaca.js` (`bulmaca2(iso)`): 8-10 şüpheli, dört özellik, kişi başı 3-4 tanık, haftanın gününe göre 0, 1 ya da 2 yalancı tanık. Suçlu, tam o kadar tanığı yalancı çıkaran tek kişidir. İkisi AYNI kişiyi seçince dosya açılır, ayrı düşerse açılmaz. Kişi başı günde bir joker, yıldız ve rütbe var. `v: 2` olmayan gün kaydı eski `bulmaca()` ile okunur (geçmiş sonuçlar değişmesin). Hikâyenin konusu ve yeri tarihten gelir (31 ve 11 günlük döngü), `benzer()` son 14 hikâyeye benzeyeni reddeder. Kayıt: `shared.gizem`, `shared.gizemOy`.
- **Eşitleme (v8.44.0)**: `flushSharedNow` artık Firestore işlemi (`runTransaction`) kullanır; aynı anda yazan iki telefon birbirinin kaydını ezmez. Uygulama ekrana dönünce `ortakTazele()` ortak kaydı bir kez okur. `panelEkle(ad, ciz, { ortak: true })` paneli eşten kayıt gelince açıkken yeniden çizer.
- `dunya.js` + `dunya-harita.js` (Natural Earth, panel açılınca yüklenir): haftanın dört yemeği de tarihten hesaplanır. Haritada 1 yemek turuncu, 2 ve üstü yeşil. Havuza çiğ, az pişmiş ve alkollü yemek eklenmez. JARVIS işi `dunya_yemek`. Kayıt: `shared.dunya`.
- `kostum.js`: kılık rastgele gelir (uygulama açıkken beş dakikada bir %3,5, arası en az 30 saat), 1-2,5 saat sürer, yalnız o telefonda. Antrenmanda, 23-09 arası gelmez; sağlık, üzüntü ve acil konuda rol bırakılır. Kişiye sürprizdir, ayarlara yazma.
- `konusan-ev.js`: ev grubu. Sözler `evSozleri()` ile gerçek veriden; cihaz komutu her zaman onay ister. Günde bir dedikodu yalnız veri 6 saatten tazeyse. Kayıt: `shared.evSohbet` (son 60).

### Karışık konuşma, eller serbest, dürten koç (v8.30.0)
- `KARISIK_KURAL` (jarvis.js) hem yazılı hem sesli konuşmanın isteminde geçer: konudan konuya atlama, kendini düzeltme, vazgeçme. Uzun sözde (`uzunMu`) güçlü model kullanılır ve işe çevrilemeyen parçalar `kalan` ile cevapta görünür; sessizce atlanmaz.
- `canliKip(ad, kip)` (canli.js) canlı konuşmaya yeni bir eller serbest kip ekler: kendi talimatı, araçları ve ekranı olur. Kipler `eller.js` içinde: `mutfak` (tarif adımı, sayaçlar; yarım kalan yemek 4 saat saklanır) ve `spor` (set yazma, dinlenme). Ses kopunca kip ekranı düğmelerle çalışır, `canliDevam` sesi geri açar. Başka ekranda JARVIS düğmesi küçük çubukla açılır; `ekran` aracı ekranı okur ve kaydırır.
- Koç: `azDinlenme` (setin saatinden ölçer), `DURT` (40, 90, 150. saniye) sözleri; tonu JARVIS'in İtme ayarından gelir. Sesli koç hiç ayarlanmadıysa ilk antrenmanda açılır. Canlı kipte aynı sözleri canlı ses söyler (`haber`).
- `gecHaberEkle` (notify.js): telefon kilitlenince süren sayaçların haberi ntfy'da sıraya konur, dönünce silinir.

### Oyunlar ve sürprizler, paket 4 (v8.38.0)
- `js/ev-oyun.js`: lazer (30 sn, `requestAnimationFrame`) ve odak nöbeti. Nöbet süresi kalan milisaniye olarak `arslanlife_odak` içinde durur; saat 8 saniyeden uzun durursa uygulamadan çıkılmış sayılır, Luna uyanır ve süre durur. Perde açıkken kediler konuşmaz.
- `js/ev-sir.js`: kedi hafızası (`kediAnisi()`, yalnız telefondaki JARVIS konuşmasından, buluta ya da yapay zekâya gitmez), ziyaretçiler (`gelen()`, tarihten hesaplanır, iki telefonda aynı), bahçedeki kapak, evin filmi.
- **Kapağın neyle açıldığını ve içinde ne olduğunu kişiye önceden söyleme; sürpriz istedi.** Sayaç `shared.sir` içindeki başlangıçtan sayılır.
- Film: `kareSakla()` günde bir kez `radar/film_<yıl-ay>` belgesine o günün sayılarını yazar (resim değil), `kareCiz()` aynı evi yeniden çizer. Kimlikler `yu` yerine `fl` önekli olur.
- Çerçeve panelinin altındaki "Evin defterleri" film ve albüme gider.

### Çizgi roman, paket 3 (v8.37.0)
- `js/roman.js` işler ve paneller, `js/roman-cizim.js` kapak, yarım kare ve kitap sayfaları. Günlük üç karelik sayfa hâlâ `ev-cizim.js` `romanCiz()`.
- Pazar sayısı: `sayiHazirla()` pazar 08:00'den sonra ilk açılışta o haftayı basar, kaçarsa sonraki gün tamamlar. Dizin `shared.romanSayi`, sayfalar `radar/sayi_<pazar>` belgesinde. Yapay zekâya yalnız sayılar, yemek ve film adı gider; bozuk sayfanın yerine hazır sayfa basılır.
- Yarım kare: günün sahnesi tarihten seçilir (iki telefonda aynı). Eşin balonu ikisi de yazana kadar gösterilmez.
- Paylaşma: `resimYap()` SVG'yi resme çevirir, kedi görselleri gömülür, `.yu-kirp` katmanı atılır. Safari süre aşımında paylaşmayı reddederse ikinci dokunuş paneli açılır.
- Aynı ekranda iki sayfa varsa `romanCiz(..., on)` öneki farklı olmalı, yoksa kareler birbirinin kırpmasını kullanır.

### Dolan ev, paket 2 (v8.36.0)
- `js/ev-esya.js` `esyaVeri()` sayıları verir, `ev-cizim.js` çizer. Yeni kayıt istemez: spor eşyası iki kişinin antrenman toplamından (`sehirOku()`, 10'da bir), sırtlar okunan kitaptan, afişler son izlenen üç filmden gelir.
- Çerçeve: `shared.cerceve` yalnız dizindir, görüntü `rooms/{oda}/radar/foto_<id>` belgesinde (`v` 1000 px, `k` 170 px). Depoya fotoğraf koyma. Silerken önce görüntü boşaltılır, sonra dizin kapanır.
- Saksı en susuz bitkiyi gösterir, dokununca `evSula()` sulandı yazar (geri alınır). Hava yalnız üç saatten taze PM2.5 ile: 35 üstü toz, 12 ve altı ışıltı.
- `lunaTuvalet()`: gerçek kum kabı kaydı 90 dakikadan yeniyse sahne bir kez oynar. Ra için böyle bir veri yok.
- Odaların içindeki dokunma alanları `dokunus()` ile konur; gece örtüsü ve ışık `pointer-events="none"` kalmalı.

### Evin hayatı, paket 1 (v8.35.0)
- `js/ev-hayat.js` kararları verir: `ozelGun()` (yılbaşı, ulusal günler, dini bayramlar, kişisel `specialDays`), `simdikiYer()`/`esinYeri()`, `calinti()`, `kusMu()`, `kutlamaBak()`/`kutlamaAl()`. Süslerin çizimi `ev-cizim.js` `susler()`.
- **Dini bayram tarihleri `BAYRAM` dizisinde elle durur (2027 var). Her yıl Diyanet takviminden ekle.** 10 Kasım'da bayrak yarıdadır, süs ve şaka yok.
- Kişiler önce gerçekte bilinen anla (süren antrenman, mutfak kipi, sahne, yatış saati) yerleşir, yoksa plandan tahmin edilir. Eşin yeri `shared.gunDurum` `yer` ve `yerAn` alanlarından okunur, süresi dolunca tahmine döner.
- `HAYAT` sahneleri (çalınan iş, zarf, küs) rastgele sahnenin önüne geçer (`zorunlu()`); `panel` alanı olan sahnede kediye dokununca panel açılır. Görevlerde `ertele` sayacı tutulur; 3 olunca Ra getirir, günde bir iş, sürpriz sözleri hariç.
- `shared.kutlama` profil ve tür başına tek kayıttır (id sabit), birikmez.
- SVG'de `transform` özniteliği olan gruba canlandırma sınıfı koyma: dışarıda `yu-yer` grubu, içeride hareketli grup olsun.

### Yaşayan ev: Luna, Ra ve çizgi roman (v8.34.0)
- Ana ekranda JARVIS kutusunun **üstü** `js/yasayan-ev.js` ile çizilir; altı değişmedi. Gün şeridi (`yay`) kaldırıldı, sıradaki durak evde parlayan odanın etiketindedir.
- `js/ev-cizim.js` yalnız çizim (odalar, hava, `OLAY` yaramazlıkları, çizgi roman kareleri), `js/kedi-soz.js` yalnız söz. Yeni yaramazlık: `OLAY` satırı ekle, aynı kimlikle `OLAY_SOZ` yaz.
- Gerçek veriler `anaekran.js` `ustVeri()` içinde toplanır. Hava `simdikiHava()`, çatıdaki kar `karBirikimi()` (son 18 saat). Odadaki insanlar plandan tahmindir, konum değildir.
- Luna gerçek veriyle konuşur. **Ra'nın cihaz verisi yok, onun hakkında ölçüm uydurma.**
- Görünüm: 07-10 ve 18-21 çizgi roman, kalan saatlerde ev. Seçim `arslanlife_ust` anahtarında, telefona özel.
- Kediler kendiliğinden beş dakikada bir konuşur (`SESSIZ`); söz sonrakine kadar ekranda kalır. Kişi 8 saniyeyi de bir dakikayı da sık buldu, sıklaştırma. Dokununca hemen konuşurlar.
- Günlük taze sözler tek Gemini isteğidir (`arslanlife_kedi_soz`); isteğe yalnız gün ve hava girer.
- Kediler üç boyutlu oyuncak görünümlü çizimdir (kişi on taslaktan seçti, fotoğraf kesiği istemedi). `kedi/*.webp` ve `js/kedi-poz.js` dosyalarını `tools/kedi_ciz.mjs` üretir; elle değiştirme, çizimi değiştirip betiği yeniden çalıştır. Işık önceden işlenir, çünkü canlı SVG süzgeci telefonu yorar. Pozlar: otur, tostum, kivrik, kos, pati, bakan, sarkan; kuyruk, bacak, pati ve göz kapağı ayrı katmandır.

## Akıllı ev ve gün şeridi (v8.33.0)
- Veri `rooms/{oda}/radar` içinde (`scripts/ev_veri.py`): `evdurum`, `evgecmis`, `evkayit` (yalnız betik), `evkomut`, `evsonuc`. Depoya ve günlüğe ev verisi yazma. İlk ana dal taraması `data/smarthome*.json` dosyalarını siler; geçmiş önce Firestore'a taşınır.
- Komut akışı: uygulama adımları `evkomut` içine bırakır, `smarthome-control.yml` yalnız rastgele kimliği alır (çalıştırma kayıtları herkese açık, "Evden çıkıyoruz" görünmesin), betik `IZINLI` listesinden geçirir, sonucu `evsonuc` içine yazar. 15 dakikadan eski komut çalışmaz.
- `donuk`: PetKit pınarı yalnız Bluetooth'la konuşur. Bütün ölçümler 24 saatten uzun aynı kalırsa değerler güncel sayılmaz; ekran, JARVIS ve ev grubu "bilinmiyor" der.
- `evOzeti()` tek cümleyi verir (uyarı, Luna, eski veri, bakım, pınar, yolunda sırasıyla); ana ekran kutusu ve JARVIS de bunu kullanır.
- Sahne adımları, oda adları, bakım tarihleri ve listeye eklenme günü `shared.smartHomeCare` içinde (`sahne_`, `oda_`, `liste_` önekleri).
- Süpürge parçaları birlikte aşınır: `supurgeHizi()` 30 saatlik sensör sayacından günlük kullanımı bulur, diğerleri ondan hesaplanır.
- Gökyüzü (`#kkGok`) `body.kokpit { isolation: isolate }` olmadan görünmez.

### Akıllı ev verisi (v8.29.0)
- Veriyi eskiden dışarıdaki bir zamanlayıcı yarım saatte bir `smarthome.yml` çalıştırarak tazeliyordu; 21 Aralık 17:30'da kesildi (GitHub anahtarı değişince). Kalan GitHub saatlik zamanlaması günde birkaç kez çalışıyor. Artık uygulama açıkken veri 40 dakikadan eskiyse taramayı kendi başlatır (`canliTazele`).
- v8.47.0'dan beri düzen `ev-zincir.yml`: her tarama bunu çağırır, `ev-bekleme` ortamının Wait timer'ı (30 dk, GitHub ayarlarında elle girilir) dolunca yeni tarama başlar. Dış hizmet ve kişisel anahtar gerekmez, beklerken makine çalışmaz. Süre ayarlı değilse zincir kendini durdurur, art arda tarama yapmaz.
- `fetch_smarthome.py` cihazları aynı anda, her biri en çok 80 saniyede sorar. Süresi dolan cihaz `eski: true` ile son bilinen hâlinde kalır; eskiden tek takılan bulut (Xiaomi) bütün taramayı iptal ettiriyordu.

### Arslan Şehri, anlatanlar, yönetmen, pazarlık (v8.29.0)
- `panel.js`: içe aktarması olmayan kayıt defteri. Yeni alt panel `panelEkle`, yeni küçük kutu `kutuEkle` ile eklenir; `anaekran.js` içine yazılmaz (döngüsel yüklemede patlar).
- `sehir.js`: şehir kayıtlardan çizilir, elle veri girilmez. `shared.sehir` profil başına yalnız toplamları tutar, sayılar azalmaz. İhmal edilen mahallenin ışığı söner.
- `anlatan.js`: hayalet (25-31 gün öncesinin ortalaması), pazar günlüğü (`jarvis.seyir`, kişisel; sürpriz, randevu, para ve kilo isteme girmez).
- `sahne.js`: yönetmen (`shared.sahne`, JARVIS işi `sahne_kur`) ve iki JARVIS pazarlığı (`shared.pazarlik`, `shared.pazarlikIstek`). Pazarlığa yalnız ortak bilgi girer. Sahne müziği `ruhKur()` ile tek bir "ozsahne" düğmesi olur. Evde akıllı lamba olmadığı için ışık bir öneri ve ekranın rengidir.

### Sürükle birleştir, eşinin gözünden (v8.28.0)
- `birlestir.js`: kutuya basılı tut, başka kutuya ya da alttaki "eşin için" şeridine bırak. Bırakmak iş yapmaz, `birlesim` paneli açılır. Hazır çiftler `IKILI`, eşe gidecek sözler `ESE` içinde; tanımsız çiftte JARVIS önerir. Taşırken kutular yeniden çizilmez (`kkSuruklemeAyar`).
- Eşin fotoğrafına dokununca `goz` paneli açılır. Yalnız ortak veriyi okur; sürpriz sözü geçen iş ve etkinlik gösterilmez. `shared.gunDurum` her telefonun günlük kısa durumudur (öğün sayısı, su, hareket); kilo, kalori ve not yazılmaz.

### Kokpit ana ekran ve canlı konuşma (v8.27.0)
- `anaekran.js`: gökyüzü, tek cümle + düğme (`an()`, kural tabanlı), gün yayı, tek "Bugün" listesi (geciken ve eşin işi kapalı satır), beden halkaları, eş satırı, canlı kutular ve alttan açılan panel. Çizim `renderHomeAlerts()` içinden gelir. Klasik ekran `#klasikEv` içinde durur, Ayarlar'dan seçilir (`arslanlife_klasik_ev`, telefona özel). İlke: ana ekrandan işlev eksiltilmez.
- Yaşayan kutular: kullanım `arslanlife_kutu` (localStorage) içinde; boyut günde bir hesaplanır. 21 gün dokunulmayan büyük kutu küçülür, 7 gün açılan küçük kutu büyür.
- Öğün paneli Beslenme'nin formunu (barkod dahil) kullanır; panel açıkken `renderBeslenme()` paneli çizer (`registerOgunPaneli`), aynı id iki yerde olmaz.
- `canli.js`: ortadaki JARVIS düğmesi. Gemini Live WebSocket (`gemini-4-live`, olmazsa `DENE` sırası). İşler `isleri_yap` aracıyla `jarvisCanliIs()` üstünden yapılır; onay ve geri al kuralları sohbetle aynıdır, onay yalnız ekrandan verilir. Yazı dökümü saklanmaz: `jarvis.portre`, `jarvis.sohbetler` (20) ve notlar kalır. Eşin de bilmesinde sakınca olmayan bilgi `shared.kisiler`'e gider; duygu, sağlık, para ve sürpriz gitmez.

### Gizli görev (v8.26.0)
- `fisilti.js`: iki haftada bir kişi başına bir fısıltı. Sıra ve gün tarihten hesaplanır, telefonlar birbirine sormaz. `jarvis.fisilti` yalnız kişiseldir: ortak veriye, ntfy'a, iş günlüğüne ve sohbet bilgisine yazılmaz. Ana ekran satırı görevi yazmaz; metin yalnız Yönet > Sürpriz'de, ekrandan çıkınca kapanır. Eşin tepkisi sonraki görevin türünü belirler.

### Dedektif, karar, haftanın görevi, yer, gelecekteki sen (v8.25.0)
- **Dedektif** (`dedektif.js`): hesabı uygulama yapar, Gemini yalnız çağırır. Son 7 gün, önceki 28 günle ve hedefle karşılaştırılır; 3 günden az kayıt varsa "bakamadım" denir, sebep iddia edilmez. Öneri `oneri` alanıyla onay kartına düşer; süren deneme `jarvis.deney`.
- **Karar** (`karar` işi): tek cevap, seçenek yok. `jarvis.kararlar` tepkileri tutar ve isteme girer; "olmaz" nedeni yeni kararı doğurur.
- **Haftanın görevi** (`macera.js`): `shared.macera`, haftada tek kayıt (`m-<pazartesi>`), buluttan okunmadan üretilmez. Seviye üst üste yapılan hafta kadar artar (en çok 5). Ana ekrana yalnız cuma, cumartesi, pazar düşer.
- **Yer** (`yer.js`): koordinatlar YALNIZ localStorage'da; `state`'e, buluta, Gemini'ye yazılmaz. Kayıtlı yer yoksa konum istenmez. PWA kapalıyken çalışamaz.
- **Gelecekteki sen**: sayılar uygulamadan (`gelecekVeri`), metin Gemini'den; `imza` değişince kendiliğinden yenilenir.

### Paylaş, yaşayan gün, bu akşam, sürpriz, karakter (v8.24.0)
- **Paylaş**: 📥 düğmesi panoyu okur (`jarvisPanodan`), kestirme yalnız "Copy to Clipboard" yapar. Paylaşılan yazı başkasınındır: istemde veri olarak verilir ve çıkan bütün işler onaya düşer. Doğrulama kodu içeren yazıda önce onay sorulur. Bağlantıyı `geminiLinkOku` (`url_context`) okur; okunamazsa içerik uydurulmaz.
- **Tarif defteri** `shared.tarifler`, Mutfak'ta "Tarifler" sekmesi (kayıt yoksa görünmez).
- **Yaşayan gün** (`gun-akisi.js`): akış saklanmaz, `akisKur()` her seferinde kurar. Saklanan: `jarvis.duzen` (kişinin saatleri) ve `jarvis.gun` (yalnız o günün değişiklikleri). `gun.sporDk` ve `gun.yorgun` antrenman programını da kısaltır (`program.js`).
- **Bu akşam** (`aksam.js`): `shared.aksam` (gün başına numaralı set) ve `shared.aksamOy` (her oy ayrı kayıt). Ana ekrandaki kart yalnız eş seçim yaptıysa ya da eşleşme varsa görünür.
- **Sürpriz** `jarvis.surpriz` yalnız kişisel kayıttadır. Sürpriz konuşmasında `GIZLI_GUVENLI` dışındaki işler "bunu eşin de görür" uyarısıyla onaya düşer, bildirim metni içeriği söylemez, günlük ve sohbet örtülür. Eşin göreceği yere yazan yeni bir işi bu listeye ekleme. `partnerCb` bu alanı okumamalı.
- **Karakter** `jarvis.karakter`, metni `huyMetni()`.

### Randevu, arama, proje, alışkanlık, kişiler (v8.23.0)
- **Randevu** (`randevu.js`): her tür randevu `shared.events` içinde tek kayıttır (`cat: "Randevu"`, ek bilgi `ev.randevu`). Ajanda, brifing, Yaklaşanlar ve 2 saat önceki uyarı aynı kayıttan okur; başka yere kopya yazma. Yeni tür `RANDEVU_TUR` tablosuna eklenir. `aralikAy` doluysa zamanı gelince yenisi önerilir.
- **Arama** (`jarvis-zihin.js` `kayitlar()`): bütün modüller tek satır biçimine çevrilir. Yeni modül eklenince buraya bir satır ekle.
- **Proje** `shared.projeler`; adımlar `proje` alanı taşıyan sıradan görevlerdir. Görevi taşıyan ya da kopyalayan kod bu alanı korumalı.
- **Ya olursa** `yaOlursa()`: hesabı uygulama yapar. "Ya ...sa" sorusunda Gemini'nin yazdığı diğer işler onaya düşer.
- **Kişiler** `shared.kisiler`: her bilgi ayrı kayıt. **Alışkanlıklar** kayıttan hesaplanır, saklanmaz; kapatılanlar `jarvis.aliskanlikKapali`.
- **Yapamadıkları** `jarvis.istekler`: kişisel kayıtta kalır, depoya yazılmaz; kişi panelden kopyalayıp geliştiriciye verir.
- `ISLER` alanları: `sorarak` her zaman onay ister, `sessiz` günlüğe yazılmaz.

### JARVIS yetki, plan, hedef, eş, takvim, günlük, bekçi (v8.22.0)
- **Yetki** `jarvis.yetki[alan]` = `yap | sor | karisma`; alanlar `jarvis-is.js` `ALAN` tablosunda. Yeni iş eklerken bir alana yaz. Para ilk başta `sor`; ev cihazları hiçbir zaman `yap` olamaz. `sor` olan iş mesajda `pendingCmds[].istek` (JSON metni) olarak bekler, `jarvisOnayla` çalıştırır.
- **Haftalık plan**: "Haftamı planla" sözü `PLAN` ile tanınır, dönen bütün işler yetkiden bağımsız onaya düşer (`hepsiSor`). Pazar 18:30 uyarısı `UYARI_TUR.hafta`.
- **Günlük** `jarvis.gunluk`: son 150 iş, geri alma adımları yalnız son 40 işte. Mesajın içinde artık `geri` tutulmaz.
- **Hedefler** `jarvis.hedefler`: kilo, yağ ve kitap kendi kaydından ölçülür, `elle` olan söylenerek ilerler. `hedefDenetle` haftada %1'den hızlı kilo vermeyi reddeder.
- **Bağlantılar** `baglantilar()`: iki grupta da en az 6 gün ve belirgin fark yoksa susar; sebep iddia edilmez.
- **Eşe not** `shared.jarvisPosta` (id ile birleşir). Bildirim, eşin profilindeki `ntfyTopic` ile gider (`state.partnerNtfy`).
- **iPhone takvimi** `jarvis.takvim`: kestirme `başlangıç|bitiş|ad` satırlarını panoya koyar. Kayıt adları yalnız kişi açarsa saklanır (`takvimAd`).
- **Sistem bekçisi** `sistemDurumu()`: betiklerin son çalışması GitHub'ın herkese açık API'sinden 12 saatte bir okunur. Yeni betikte `BETIK` tablosuna satır ekle.

### JARVIS bildirimleri, rutinler, ekip (v8.21.0)
- **Bildirim sırası** `brifing-kur.js` `siraKur()`: brifing, uyarı ve hatırlatma aynı düzenle ntfy'ye önceden konur. Listede artık olmayan bildirim sıradan silinir (örneğin protein tamamlanınca). Metin ve kural yalnız `brifing.js` içinde.
- **Uyarılar** `uyarilar()`: günde en çok 3, dizideki sıra önceliktir. Susturulan tür `jarvis.uyariKapali`. Telefonun baktığı günler `jarvis.uyariGun`, sunucu o günlere uyarı eklemez.
- **Hatırlatmalar** `jarvis.hatirlatma` (`tarih`, `saat`, `tekrar`), Türkiye saatiyle. ntfy en çok 3 gün ilerisini alır; uzak olanlar yaklaşınca sıraya girer. Sıraya girdiği görülmeden "tamam" denmez.
- **Rutinler** `jarvis.rutinler`: ad ve düz yazı tarif; tarifi Gemini işlere çevirir. Alan yoksa hazır liste kullanılır.
- **Ekip** `jarvis-ekip.js` `UZMAN`: soru uzmanın kendi sohbetine yazılır, cevap JARVIS'e döner.

## Ortak dizilerin birleşmesi (v8.14.1)
- **`state.shared` altına yeni alan eklenince `firebase.js mergeSharedPayload` içinde de birleştir.** Birleşmeyen alan karşı telefona hiç ulaşmaz ve telefonlar birbirinin kaydını siler. Ortak şarkı listesi, şarkı/film gönderme, Usta Bob ve akıllı ev onaylarında bu hata vardı.
- Ortak kayıttan silerken diziden çıkarma, `deleted: true` ve `updatedAt` yaz; okurken silinenleri ele.
- Müzikte aynı şarkı farklı kimlikle gelebilir (Apple, Deezer): karşılaştırma `ayniSarki()` ile yapılır. Çalan şarkı sırayla değil `playingId` ile izlenir.

## Mutfak ve antrenman günü hedefi (v8.14.0, `js/mutfak.js`)
- **Yemek planı** `shared.yemekPlani` içinde tek kayıttır; birleştirmede `updatedAt` değeri yeni olan bütünüyle kazanır. Tek yemek pişer, porsiyon `kisi.alperen` ve `kisi.zeynep` altında ayrıdır. "Yedik" kendi günlüğüne `ogunEkle()`, eşe `kutuyaKoy()` ile gider.
- Eşin hedefi ve son öğünleri `state.partnerBeslenme` alanındadır (firebase.js `partnerCb` doldurur, yalnız okunur).
- **Dolap** ve **menü** fotoğrafları kaydedilmez; sonuç yalnız ekranda durur. Araçlar'daki "Dolap Tarifi" de bu ekranı açar.
- **Alışveriş listesi**: toplu ekleme için `alisveriseEkle()` kullan (tekrarı önler). `alisverisDevret()` son 14 günde alınmayan ürünleri bugünün listesine taşır; ürün kimliği değişmez, eski kayıt silindi işaretlenir. Bulut okunmadan çalışmaz.
- **Günün hedefi** ekranda ve koçlarda `gunHedefi(iso)` ile okunur, `nutrition.targets` ham (haftalık) hedeftir. Antrenman günü en çok +200 kcal karbonhidrat, dinlenme günü aynı toplam eksilir; protein ve yağ değişmez. Günün türü elle seçilirse `days[iso].gunTur`, kapatılırsa `profileGoal.gunAyar = false`.

## Beslenme ve kilo (v8.13.0, `js/mikro.js`, `js/kilo.js`)

- **Vitamin bilançosu** (`mikro.js`): 12 besin + kafein. Öğün AI isteği makroyla birlikte `meal.mikro` ve `meal.icerik` döndürür; yemek adı veya fotoğraf yeter. AI yoksa `TABLO` (yerel besin tablosu, 100 g değerleri) kullanılır. `mikro` alanı olmayan son 8 günün öğünlerini `mikroTamamla()` tek istekle arka planda doldurur. Yeni öğün ekleme yolu yazarken `ogunEkle()` kullan; `day.meals.unshift` yazma.
- Günlük gereken miktarlar `GEREKEN` tablosunda (DRI, EPA+DHA için EFSA). Değerler tahmindir, ekranda da böyle yazar. Takviye içeriği (`supplements[].icerik`) yalnız etiketten girilir, **doz tahmin edilmez**.
- **"İkimiz de yedik"**: `shared.ogunKutusu` kuyruğu. Alıcının telefonu `ogunKutusuAl()` ile kendi günlüğüne ekler; kimse eşinin kişisel belgesine yazmaz.
- **Hedefler** tek tartıdan değil 7 günlük ortalamadan (`getPlanWeightRecord`). Elle yazılan hedef otomatik güncellemeyi kapatır.
- **Kilo hızı** (`kilo.js`): 21 günlük eğim; düzeltme en çok ±150 kcal, onayla, iki haftada bir (`profileGoal.kcalAyar`).
- Tartı kestirmesi profil belgesine `w`/`f`/`l` alanlarını yazar; her alan son 7 günün `tarih saat|değer` satırlarıdır (150+ karakter). `firestore.rules` sınırı bundan küçük olursa yazım 403 alır ve telefonda hiçbir şey görünmez (21 Ara 2026 kuralındaki 64 sınırı böyle bozmuştu, v9.1.6 ile 4000).
- Silinen tartı `spor.silinenTarti` ile işaretlenir, kestirmenin 7 günlük paketi geri getirmez.
- `state.js normalizeState` artık bilinmeyen ortak alanları da korur; `spor.*` için firebase.js okuma listesine ekleme kuralı sürer.

## Isınma, kg adımı (v8.12.0)
- Isınma setleri `koc.js` `getIsinma()`: günün ilk ana hareketinde merdiven, yeni bölgede tek set. Yapılanlar `ex.isinma` sayısıdır, hacme ve set sayısına girmez.
- Kg adımı `kgStep(kg, hareketAdı)`: `coach.adim[exerciseKey(ad)]` varsa o kullanılır. Yeni kg hesabında adı da ver.

## Yaşayan program (v8.10.0, `js/program.js`)
- `getGunProgrami()` her gün programı yeniden kurar: son 7 günün set açığı, kas yorgunluğu, seçilen süre (`coach.sure`) ve hazırlık puanı. A/B/C şablonları hareket havuzudur, elle de başlatılabilir.
- Sıralama `kur()` içindedir: aynı bölgenin iki ana hareketi arka arkaya gelmez, küçük hareketler süpersettir. Çok az kas uygunsa (30-45 dk) istisna olabilir.
- Hazırlık puanı (`getHazirlik`): his (`coach.gun`), uyku ve son yük. Düşükse süre %25 kısalır.
- 12 haftalık hedef (`coach.hedef`): yalnız ana harekete konur, program o hareketi öne alır.
- Hafta raporu (`getHaftaRaporu(geri)`): Bugün'de pazar ve pazartesi, Gelişim'de her zaman; `tekSey` tek öneridir.
- Süpersette iki hareket aynı ekrandadır ve tek düğmeyle biter (`getTur`). Antrenmanda günün bütün hareketleri alt alta durur, yalnız sıradaki açıktır (`renderOdakHtml`); süperset kapalıyken de açıkken de tek karttadır.

## Spor ekranı (v8.9.0)
- Üç sekme: Bugün (`ozet`), Gelişim (`analitik`, içinde Gidişat ve Geçmiş), Koç (`hoca`). Eski sekme adları kısayollarda yaşadığı için `setSporTab` onları çevirir.
- Antrenman sürerken Bugün sekmesi tek hareketlik ekrandır (`js/odak.js`): yalnız sıradaki set, büyük +/− düğmeleri. Hangi setin sırada olduğunu `koc.js` `getHedef` belirler. "Tüm setler" eski listeyi açar.
- Beslenme ayrı modüldür (`view-beslenme`, `renderBeslenme`). Verisi hâlâ `state.spor.nutrition` altındadır.
- e-Nabız tahlilleri Vücut modülünün "Tahliller" sekmesindedir. Voleybol yalnız haftalık hedefi 0'dan büyükse görünür.
- Korelasyon ekranı kaldırıldı; `buildCorrelationData` hafta raporu için duruyor.

### Akıllı ev: kedi kayıtları ve kayıt gizliliği (v8.31.0 ile)
- Neakasa ziyaretleri `get_toilet_records(cihaz, başlangıç, bitiş)` ile okunur; tarih aralığı zorunludur. Eski kod aralıksız çağırıp hatayı yutuyordu, bu yüzden ziyaret hep boştu ve kilo sabitti.
- Kedi uyarısı yarım günü ortalamayla kıyaslamaz: son 24 saat ile önceki tam günler, son 3 gün ile öncesi karşılaştırılır.
- Depo herkese açık: tarama betikleri kayıtlara cihaz durumu, ağ adı, adres, kamera bilgisi veya ham hata metni yazmaz. Yalnız sayı ve hata türü yazılır.
- Petkit su pınarı verisi 18-22 Aralık arasında hiç değişmedi; buluttaki değer canlı kabul edilmemeli.

### Yaklaşan satırları (v8.32.0)
- Her uyarı `git: [ekran, sekme, kayıt]` taşır; `uyariyaGit(i)` (js/app.js) sekmeyi açar, `data-kayit` eşleşen kartı ekrana getirip parlatır. Yeni uyarı türü eklerken `git` ver ve kartına `data-kayit` yaz.
- Kedi tartımı: olağan kilonun %75'inden az tartan kayıt yarım giriş sayılır, ziyarete ve kiloya katılmaz. RA kum kabını kullanmıyor; ekranda yalnız Luna var.
