# AI çalışma kuralları (Gemini + Claude)

Bu proje iki yapay zeka (Gemini ve Claude) ile ortak yönetilir. Alperen ikisinin arasında köprüdür.
Bu kurallar ikisi için de geçerlidir. Bir değişiklik bu kurallarla çelişiyorsa önce Alperen'e sor.

## 1. Tek doğruluk kaynağı: GitHub `main`

- Kodun güncel hâli her zaman `github.com/ARSAlperen/arslanlife` deposunun `main` dalıdır.
  Masaüstü klasörü, sohbet geçmişi ya da eski bir paket DEĞİLDİR.
- Gemini her yeni işe Alperen'in `arslanlife_guncelle.py indir` ile ürettiği **en yeni**
  `GEMINI_PAKETI.md` dosyasıyla başlar. Paketin başındaki "GitHub tabanı" kodu, PROJE_DURUMU.md'deki
  son sürümle uyuşmuyorsa önce yeni paket iste.
- Claude depoya doğrudan erişir ve değişiklikleri `claude/...` dallarında **PR** olarak açar.
  Alperen birleştirince `main`'e girer.
- Gemini değişikliklerini **yama dosyası** olarak verir; Alperen `uygula` + `gonder` ile `main`'e gönderir.

## 2. Teslim biçimi (Gemini için zorunlu)

Değişen her dosyanın **tam ve eksiksiz** yeni içeriğini, tek bir yama bloğu hâlinde ver:

```
<<<DOSYA js/ornek.js>>>
...dosyanın TAM içeriği, kısaltma yok, "// ...geri kalanı aynı" yok...
<<<SON>>>
<<<DOSYA PROJE_DURUMU.md>>>
...güncellenmiş durum belgesi...
<<<SON>>>
<<<SIL js/artik_kullanilmayan.js>>>
```

- Sadece **değişen** dosyaları ver. Tüm depoyu ya da dosyaları gömen yeni bir `arslanlife_guncelle.py`
  YAZMA. Güncelleyici artık depoda (`tools/arslanlife_guncelle.py`) ve değişmeden kalır.
- Yol her zaman depo köküne görelidir (`js/app.js`, `scripts/x.py`).
- `data/` klasörüne asla dokunma: orayı GitHub Actions botları yazar, güncelleyici zaten göndermez.
- Uzun bir dosyada küçük bir değişiklik bile olsa tam dosyayı ver; kısmi parça yapıştırma hatası
  en sık bozulma nedenidir.

## 3. Sürüm ve kalite

- Sürüm etiketlerini (`?v=`) elle değiştirme. Yama uygulandıktan sonra Alperen şunu çalıştırır:
  `python tools/surum_ver.py X.Y.Z "kısa açıklama"` (APP_VERSION, tüm `?v=`, `sw.js` CACHE_NAME ve rozet).
- Sürüm kuralı: yeni özellik = ikinci hane (8.3.0), düzeltme = üçüncü hane (8.2.4).
- Gönderimden önce `python tools/kalite_kontrol.py` otomatik çalışır; hata varsa gönderim durur.
  GitHub'da her push ve PR'da aynı kontrol + gerçek tarayıcı açılış testi (`.github/workflows/kalite.yml`) çalışır.

## 4. Çakışmayı önlemek

- İkimiz aynı anda aynı modül üzerinde çalışmayalım. PROJE_DURUMU.md içindeki **"Devam eden işler"**
  tablosuna işi kimin yaptığını yaz; tabloda başkasının adı olan dosyaya dokunmadan önce sor.
- Claude'un açık PR'ları birleşmeden Gemini aynı dosyayı değiştirirse PR'da çakışma çıkar; Claude
  çözer ama gereksiz iş olur. Açık PR'lar PROJE_DURUMU.md'de listelenir.
- Güncelleyici, GitHub'da senden sonra değişmiş bir dosyanın üzerine yazmayı reddeder. Bu durumda:
  `indir` → değişikliği yeni hâle yeniden uygula → `gonder`.

## 5. Her değişiklikte PROJE_DURUMU.md'yi güncelle

Aynı yamada/PR'da şunları güncelle: güncel sürüm, sürüm geçmişine bir satır, "Devam eden işler",
yol haritası maddelerinin durumu, yeni bilinen sorunlar. Bu belge iki AI arasındaki hafızadır.

## 6. Teknik kurallar

- Derleme yok: saf ES modülleri, vanilla JS, CSS3, Service Worker. npm paketi, bundler, framework ekleme.
- Arayüz metinleri Türkçe. HTML'deki `onclick` işleyicileri için fonksiyonlar `window` üzerine export edilir (app.js).
- Her `import` yolu `?v=<sürüm>` taşır (surum_ver.py yönetir).
- Maliyet 0 TL kalır: GitHub Pages, Actions, Firebase Spark, Gemini ücretsiz katman, ntfy.
- **Gizli bilgi depoya girmez** (depo herkese açık). Token ve anahtarlar sadece telefonda
  (`localStorage`) ya da GitHub Secrets'ta durur; ortak Firestore belgesine de yazılmaz.
- Gemini ücretsiz katmanına giden içerik Google tarafından kullanılabilir: ham sağlık verisi
  (tahlil, ilaç, kilo geçmişi) değil, gerektiği kadar özet gönder.
- Veri modeli değişikliği yapan her iş, eski veriyi taşıyan (migrate) kod ve geri dönüş yolu içermeli.

## Kaldırılanlar geri gelmez

- `js/suzgec.js` ve `scripts/suzgec.py` dosyalarını silme, gevşetme. v8.46.0'da kaldırılan modülleri geri ekleme, benzerini önerme.
