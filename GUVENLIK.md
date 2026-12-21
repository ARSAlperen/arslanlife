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

`firestore.rules` Firestore'u yalnızca ikinizin telefonuna açar. GitHub Actions betikleri servis hesabıyla
okur (kurallardan etkilenmez). Mi Scale kestirmesi giriş yapamadığı için profil belgesine yalnızca
`w`, `f`, `l`, `batch` alanlarını yazabilir; başka hiçbir şeyi okuyamaz ya da değiştiremez.
Sıra önemli: önce 1–3, en son 5.

1. **Servis hesabı anahtarı:** Firebase konsolu > ⚙️ Proje ayarları > *Hizmet hesapları* > *Yeni özel anahtar oluştur*.
   İnen JSON dosyasının **tüm içeriğini** GitHub > depo > Settings > Secrets and variables > Actions >
   *New repository secret* ile `FIREBASE_SERVICE_ACCOUNT` adıyla kaydet. JSON dosyasını sonra bilgisayardan sil.
2. **Actions'ı dene:** GitHub > Actions > "Ankara Etkinlik & Bilet Radarı" > *Run workflow*. Günlükte
   "Firestore keyword fetch skipped" hatası yoksa servis hesabı çalışıyor.
3. **UID'leri yaz:** Her iki telefonda Ayarlar > Bulut Tanılama'yı çalıştır, görünen anonim UID'leri
   `firestore.rules` içindeki `ALPEREN_IPHONE_UID` ve `ZEYNEP_IPHONE_UID` yerine yaz.
   (Ana ekran uygulaması silinip yeniden kurulursa UID değişir; o zaman burayı güncelle.)
4. **Dene:** Firebase konsolu > Firestore Database > *Rules* sekmesi. `firestore.rules` içeriğini yapıştır,
   *Rules Playground* ile şunları dene:
   - `get /rooms/ARSLAN`, Authenticated **kapalı** → reddedilmeli.
   - `get /rooms/ARSLAN`, Authenticated açık, UID = senin UID'in → izin verilmeli.
5. **Yayınla** (*Publish*). Sonra iki telefonda uygulamayı aç, eşitleme rozetinin yeşil olduğunu ve
   Mi Scale kestirmesinin hâlâ yazabildiğini kontrol et. Sorun olursa Rules ekranında önceki sürüme dönebilirsin.
6. **Oda kodunu değiştir (isteğe bağlı ama önerilir):** tahmin edilemez bir kod seç; uygulama ayarları,
   `ARSLANLIFE_ROOM` secret'ı ve Mi Scale kestirmesindeki URL birlikte değişmeli. Eski odadaki veriyi taşımak
   gerekeceği için bunu Claude ile birlikte yap.

## Yedek

`.github/workflows/yedek.yml` her gece 03:15'te (TR) Firestore odasının tamamını (ortak belge, profiller ve
ileride eklenecek koleksiyonlar) alır, **AES-256 şifreli 7z** olarak GitHub Actions'a yükler, 30 gün saklar.
Depo herkese açık olduğu için yedek asla şifresiz yüklenmez ve depoya commit edilmez.

Kurulum: 1. adımdaki `FIREBASE_SERVICE_ACCOUNT` secret'ına ek olarak `YEDEK_SIFRE` adında uzun bir parola
secret'ı ekle (parolayı ayrıca bir yere not et; kaybolursa yedekler açılamaz).

Yedeği indirmek: GitHub > Actions > "Firestore Gecelik Yedek" > son çalışma > *Artifacts* > indir,
7-Zip ile `YEDEK_SIFRE` parolasını girerek aç.
