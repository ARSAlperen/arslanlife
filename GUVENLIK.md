# ArslanLife güvenlik notları

## 1. Aşama (v8.2.3 ile gelen)

- **GitHub token artık buluta yazılmıyor.** Akıllı ev kontrol token'ı sadece girildiği telefonda (`localStorage`) tutulur. Eski sürümlerin ortak odaya yazdığı kopya, uygulama ilk eşitlemede boşaltır.
- **Anonim Firebase girişi.** Uygulama açılışta anonim olarak giriş yapar. Firebase konsolunda Anonymous sağlayıcısı kapalıysa eskisi gibi kimliksiz devam eder.
- **Leaflet** unpkg'dan SRI (`integrity`) ile yüklenir.
- `sw.js` önbellek adı uygulama sürümüyle eşitlendi (`v8.2.3`).

### Yapılması gerekenler (elle)

1. GitHub > Settings > Developer settings > Personal access tokens: akıllı ev için kullanılan eski token'ı **iptal et**. Buluttaki kopyası açık kaldığı süre boyunca okunabilir durumdaydı.
2. Yeni bir **fine-grained** token oluştur: yalnızca `arslanlife` deposu, yalnızca *Actions: Read and write* (ve gerekirse *Contents: Read*), son kullanma tarihi olsun. Her telefona ayrı gir.
3. Firebase konsolu > Authentication > Sign-in method: **Anonymous** sağlayıcısını aç.
4. Google Cloud konsolu > APIs & Services > Credentials: Gemini anahtarına *HTTP referrer* kısıtı (`https://arsalperen.github.io/*`) ve yalnızca *Generative Language API* kısıtı ekle. Firebase web anahtarına da aynı referrer kısıtını koymayı değerlendir (Actions REST çağrıları referrer göndermediği için önce 2. Aşama).
5. ntfy kanal adını en az 24 karakterlik rastgele bir ad yap (uygulama ayarları ve `NTFY_TOPIC` secret'ı).

## 2. Aşama (kuralları kilitlemek)

`firestore.rules` taslağı Firestore'u yalnızca ikinizin cihazlarına açar. Yayınlamadan önce:

1. Her iki telefonda Ayarlar > Bulut Tanılama'yı çalıştır, görünen anonim UID'leri taslaktaki yer tutuculara yaz. (Uygulama verisi/ana ekran uygulaması silinirse UID değişir; o zaman güncelle.)
2. Firestore'a kimliksiz REST ile erişen yerleri taşı:
   - `scripts/fetch_ankara_events.py`, `scripts/fetch_price_watch.py` ve Firestore okuyan diğer betikler: Firebase **servis hesabı** (GitHub Secret) ile erişmeli; servis hesapları kurallardan etkilenmez.
   - Mi Scale kestirmesi (`getScaleBackgroundRestUrl`): kimlik token'ı ile yazmalı ya da ayrı bir gelen kutusu yoluna taşınmalı.
3. Kuralları Firebase konsolu > Firestore > Rules ekranında önce *Rules Playground* ile dene, sonra yayınla.
4. Oda kodunu tahmin edilemez bir değere çevir (uygulama ayarları ve `ARSLANLIFE_ROOM` / `ROOM_CODE` secret'ları birlikte).
