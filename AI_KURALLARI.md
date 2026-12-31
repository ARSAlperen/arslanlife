# AI çalışma kuralları (Gemini + Claude)

Bu proje iki yapay zeka (Gemini ve Claude) ile ortak yönetilir. Alperen ikisinin arasında köprüdür.
Bu kurallar ikisi için de geçerlidir. Bir değişiklik bu kurallarla çelişiyorsa önce Alperen'e sor.

## 1. Tek doğruluk kaynağı: GitHub `main`

- Kodun güncel hâli her zaman `github.com/ARSAlperen/arslanlife` deposunun `main` dalıdır.
  Masaüstü klasörü, sohbet geçmişi ya da eski bir paket DEĞİLDİR.
- Gemini her yeni işe Alperen'in `arslanlife_guncelle.py indir` ile ürettiği **en yeni**
  `GEMINI_PAKETI.md` dosyasıyla ya da depodaki `main`'i doğrudan okuyarak başlar (depo herkese açık).
  Sohbette daha önce okuduğun kopyaya güvenme; her yeni istekte dosyayı yeniden oku.
- Claude depoya doğrudan erişir ve değişiklikleri `claude/...` dallarında **PR** olarak açar.
  Alperen birleştirince `main`'e girer.
- Gemini her güncellemeyi **tek bir `.py` dosyası** olarak verir (§2); Alperen yalnız çalıştırır. Testler geçmeden `main`'e girmez.

## 2. Teslim biçimi (Gemini için zorunlu)

Güncellemeyi **tek bir `.py` dosyası** olarak ver: `tools/gemini_sablon.py` dosyasını **aynen** kopyala,
yalnız `MESAJ` (kısa açıklama) ve `YAMA` (aşağıdaki bloklar) değerlerini doldur. Dosyanın adı `gemini_guncelleme.py`.
Alperen'den başka bir işlem isteme (komut, sürüm, dosya kopyalama yok); hepsini betik yapar.
YAMA içeriğinde üç tek tırnak (`'''`) geçiyorsa `r"""..."""` kullan.

YAMA'nın içi: **Var olan dosyada yalnız değişen parçayı** ver; dosyayı baştan yazma
(bazı dosyalar yüzlerce KB; kesilen ya da eski bir kopyadan üretilen dosya başkasının işini siler).

```
<<<DEGISTIR js/ornek.js>>>
<<<ESKI>>>
dosyada TAM BİR KEZ geçen mevcut satırlar, birebir (girintiyle), kısaltmasız
<<<YENI>>>
yerine gelecek satırlar
<<<SON>>>
<<<DOSYA js/yeni_dosya.js>>>
yalnız YENİ dosya için: tam içerik
<<<SON>>>
```

- Güncelleyici, ESKİ parçası bulunamazsa ya da iki yerde geçiyorsa **hiçbir şey yazmadan durur**.
  O zaman dosyanın güncel hâlini okuyup yamayı yeniden üret.
- Ekleme yapmak için: ESKİ = komşu satır(lar), YENİ = aynı satır(lar) + eklenen.
- Var olan bir dosyayı baştan yazmak ya da silmek (`<<<SIL yol>>>`) gerekiyorsa yamaya
  `<<<TABAN commit_kodu>>>` satırını koy (okuduğun `main` commit'i). Dosya o günden beri
  değiştiyse güncelleyici reddeder.
- Yeni bir güncelleyici YAZMA; `tools/arslanlife_guncelle.py` kullanılır.
- Yol her zaman depo köküne görelidir. `data/` klasörüne dokunma (GitHub Actions botları yazar).

## 3. Sürüm ve kalite

- Sürüm etiketlerini (`?v=`) elle değiştirme; `yama` adımı sürümü kendisi bir artırır.
- Sürüm kuralı: yeni özellik = ikinci hane (8.3.0), düzeltme = üçüncü hane (8.2.4).
- Gönderimden önce `python tools/kalite_kontrol.py` otomatik çalışır; hata varsa gönderim durur.
  GitHub'da her push ve PR'da aynı kontrol + gerçek tarayıcı açılış testi (`.github/workflows/kalite.yml`) çalışır.

## 4. İş bölümü ve çakışmayı önlemek

| | Gemini | Claude |
|---|---|---|
| Alan | Alperen'in adını verdiği ekranın **görünüşü** | İşleyiş, veri, eşitleme, yeni özellik, botlar, testler |
| Dosyalar | `css/gemini.css`; gerekirse o ekranın HTML'i (`index.html` ya da ekranın js dosyasındaki çizim kısmı) | Geri kalan her şey |
| Teslim | Yama, Alperen `main`'e gönderir | `claude/...` dalında PR |

- Gemini yeni stilleri `css/gemini.css` içine yazar, `css/style.css`'i değiştirmez.
- Gemini görünüşü değiştirirken `id`, `onclick`, `data-*` niteliklerini ve JS'in kullandığı sınıf adlarını korur;
  işleyişi, veri alanlarını, Firebase'i ve `scripts/`i değiştirmez. Gerekiyorsa ortak tahtaya "Claude'dan istek" yazar.
- **Akış yalnız Claude'da (Alperen, 30 Aralık 2026).** Gemini Akış'a dokunmaz: `js/akis*.js`, `tools/akis_testi.mjs`,
  `scripts/fetch_feed.py` ve haber betikleri (`olay.py`, `metin.py`, `foto.py`, `ilgi.py`, `hayal.py`, `kanal_video.py`, `akis_takip.py`),
  `.github/workflows/feed.yml` ve iki CSS dosyasındaki `ai-`, `ak-`, `az-` sınıfları. Alperen Gemini'den Akış için bir şey isterse,
  Gemini bunu yapmaz, ortak tahtaya "Claude'dan istek" yazar.
- **Aynı ekranda sırayla çalışılır.** İşe başlamadan PROJE_DURUMU.md başındaki **Ortak tahta**'yı oku.
  Ekran karşı tarafın adına yazılıysa dokunma, Alperen'e söyle.
- Claude `css/gemini.css`'te kuralı olan bir ekranın HTML'ini ya da sınıflarını değiştirirse o kuralları da günceller.
- Güncelleyici, GitHub'da senden sonra değişmiş bir dosyanın üzerine yazmayı reddeder. Bu durumda:
  `indir` → `uygula yama.txt` → `gonder`.

## 5. Her değişiklikte ortak tahtayı güncelle

PROJE_DURUMU.md'nin başındaki **Ortak tahta** iki AI arasındaki haberleşme yeridir. Aynı yamada/PR'da:
"Şu an kimde" tablosunu güncelle ve "Notlar"ın en üstüne bir satır ekle
(tarih, kim, sürüm, ne değişti, hangi dosyalar, karşı tarafa istek varsa). Belgenin tamamını yeniden yazma;
yalnız bu satırları `DEGISTIR` ile değiştir. Alperen'den bilgi taşımasını isteme, buraya yaz. Claude değişikliklerini PR olarak açar.

Kullanıcının göreceği bir şey değiştiyse `js/yenilik.js` içindeki `SURUM_NOTLARI` başına kısa, sade bir grup ekle
(en fazla 4-5 grup kalsın, eskileri sil). Bu pencere kendiliğinden açılmaz; yalnız Ayarlar'dan açılır. Geri getirme.

## 6. Teknik kurallar

- Derleme yok: saf ES modülleri, vanilla JS, CSS3, Service Worker. npm paketi, bundler, framework ekleme.
- Arayüz metinleri Türkçe. HTML'deki `onclick` işleyicileri için fonksiyonlar `window` üzerine export edilir (app.js).
- Her `import` yolu `?v=<sürüm>` taşır (surum_ver.py yönetir).
- Maliyet 0 TL kalır: GitHub Pages, Actions, Firebase Spark, Gemini ücretsiz katman.
- **Gizli bilgi depoya girmez** (depo herkese açık). Token ve anahtarlar sadece telefonda
  (`localStorage`) ya da GitHub Secrets'ta durur; ortak Firestore belgesine de yazılmaz.
- Gemini ücretsiz katmanına giden içerik Google tarafından kullanılabilir: ham sağlık verisi
  (tahlil, ilaç, kilo geçmişi) değil, gerektiği kadar özet gönder.
- Veri modeli değişikliği yapan her iş, eski veriyi taşıyan (migrate) kod ve geri dönüş yolu içermeli.

## Kaldırılanlar geri gelmez

- `js/suzgec.js` ve `scripts/suzgec.py` dosyalarını silme, gevşetme. v8.46.0'da kaldırılan modülleri geri ekleme, benzerini önerme.
