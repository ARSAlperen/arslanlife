# ArslanLife — proje durumu

> Gemini ve Claude arasındaki ortak hafıza. Her değişiklikte güncellenir (bkz. AI_KURALLARI.md §5).
> Son güncelleme: 21 Aralık 2026, Claude (Faz 0 araçları)

## Amaç

ArslanLife, Alperen ve Zeynep'in **günlük hayatındaki her işi** tek yerden yapan kişisel yaşam
işletim sistemidir: sağlık ve spor, beslenme, ev ve akıllı ev, finans ve alışveriş, eğlence (film,
müzik, kitap, oyun), seyahat, etkinlikler, bilgi akışı ve JARVIS asistanı. Bebek/gebelik modülü
bunlardan yalnızca biridir. Maliyet 0 TL, platform iPhone ana ekranına kurulan PWA.

## Güncel durum

| | |
|---|---|
| Canlı sürüm (`main`) | **8.2.3**; 8.2.4 (kalıcı e-posta girişi) PR bekliyor |
| Canlı adres | https://arsalperen.github.io/arslanlife/ |
| Altyapı | GitHub Pages, GitHub Actions (7 iş akışı), Firebase Firestore (Spark), Gemini API, ntfy |
| Veri | Firestore `rooms/{oda}` (ortak, `shared` alanı) + `rooms/{oda}/profiles/{alperen,zeynep}` (kişisel) |
| Güncelleme | `tools/arslanlife_guncelle.py` (indir / uygula / gonder), bkz. tools/BENIOKU.md |

## Açık PR'lar (birleşmeyi bekleyen, bu dosyalara dokunmadan önce bak)

| PR | Konu | Dokunduğu yerler |
|---|---|---|
| #1 | Güvenlik düzeltmeleri, v8.2.3 | `js/*.js` (?v=), `firebase.js`, `ev.js`, `app.js`, `index.html`, `sw.js`, `firestore.rules`, `GUVENLIK.md` |
| #2 | Faz 0 araçları: güncelleyici v2, kalite kontrolü, sürüm aracı, bu belge | `tools/`, `.github/workflows/kalite.yml`, `AI_KURALLARI.md`, `PROJE_DURUMU.md` |
| #3 (#1'in üstünde) | Faz 0: kuralları yayına hazırlama, gecelik şifreli yedek | `scripts/firestore_*.py`, `fetch_ankara_events.py`, `fetch_price_watch.py`, iş akışları, `firestore.rules`, `GUVENLIK.md` |

## Devam eden işler (kim neyi yapıyor)

| İş | Kim | Dosyalar | Durum |
|---|---|---|---|
| Faz 0: veri bölme + `olaylar` + Bugün v1 | Claude | `firebase.js`, `state.js`, `app.js`, `index.html` | #1 ve #3 birleşince başlayacak |
| Yol haritasının "her işlev" vizyonuna göre yeniden yazılması | Claude | (belge, depo dışı) | sürüyor |

## Faz 0 — sağlam temel (Ocak 2027 hedefi)

Amaç: yeni özellik hızını artırmadan önce veriyi güvene almak ve iki AI'ın birbirinin işini bozmasını önlemek.

- [x] Güncelleyici v2: GitHub ile güvenli eşitleme, çakışma koruması, Gemini paketi
- [x] Otomatik kalite/duman testi (her push ve PR'da, gerçek tarayıcıda açılış dahil)
- [x] Tek komutla sürüm yükseltme (`tools/surum_ver.py`)
- [ ] Güvenlik PR'ı (#1) birleşir, eski token iptal edilir, Anonymous giriş açılır
- [x] Actions betikleri servis hesabıyla okur, Mi Scale kestirmesi için dar kural istisnası (#3)
- [ ] Firestore kuralları yayında (yalnız iki telefon). UID'ler `firestore.rules` içinde; yayınlama Firebase konsolundan elle yapılır, önce FIREBASE_SERVICE_ACCOUNT secret'ı olmalı
- [x] Gecelik şifreli Firestore yedeği (#3; secret'lar eklenince çalışır)
- [ ] Veri bölme: ortak verinin tek belgeden modül başına belgelere taşınması (`shared` her pushta baştan yazılmasın)
- [ ] `olaylar` koleksiyonu: her modülün önemli kayıtlarını tek zaman çizgisine yazan olay günlüğü
- [ ] "Bugün" ekranı v1: görevler, ilaçlar, etkinlikler, hava, akıllı ev uyarıları tek kartta

## Bilinen sorunlar

- Anonim UID depolamaya bağlı olduğu için telefon/tarayıcı değişince kurallar kimliği tanımıyor; v8.2.4 e-posta + parola girişiyle kalıcı kimlik getiriyor (GUVENLIK.md).

- `js/app.js` içinde ikinci, eski bir `APP_VERSION` (8.1.0) var; Ayarlar'daki rozet yanlış sürüm gösteriyor. `surum_ver.py` ikisini de günceller, kalıcı çözüm app.js'in state.js'ten import etmesi.
- `sw.js` CACHE_NAME 8.1.0'da kalmış (PR #1 düzeltiyor).
- `scripts/fetch_smarthome (1).py` eski bir kopya; kullanılmıyor, silinebilir.
- Ortak verinin tamamı tek belgede ve her değişiklikte baştan yazılıyor (Faz 0 veri bölme).
- Akıllı ev verisi her saat herkese açık depoya (`data/`) yazılıyor.
- `spor.js` 3.700+ satır; bölünmesi bakım kolaylığı sağlar.

## Sürüm geçmişi (son)

| Sürüm | Tarih | Kim | Özet |
|---|---|---|---|
| araçlar | 21 Ara 2026 | Claude | Güncelleyici v2, kalite kontrolü, sürüm aracı, AI kuralları (uygulama kodu değişmedi) |
| 8.2.3 (PR #1) | 20 Ara 2026 | Claude | Token buluttan kaldırıldı, anonim giriş, taslak kurallar |
| 8.2.2 | 20 Ara 2026 | Gemini | Akış tam ekran iPhone ölçekleme |
| 8.2.0 | 20 Ara 2026 | Gemini | Akış 2.0 |

## Modüller

| Dosya | Alan |
|---|---|
| `spor.js` | Antrenman, set/dinlenme sayacı, Vücut (Mi Scale 2) |
| `beslenme.js` | Öğün/makro, barkod, Dyt. Mia |
| `ev.js` | Akıllı ev sensör/komut, ev ve araç yönetimi |
| `muzik.js`, `film.js`, `kitap.js`, `ps5.js` | Eğlence: müzik, film/dizi, kitaplık, PS5 fiyatları |
| `akis.js`, `merak.js` | Bilgi ve haber akışı, merak kartları |
| `liste.js` | Ortak alışveriş ve görev listeleri |
| `etkinlik.js`, `mekan.js`, `seyahat.js`, `hava.js` | Etkinlik radarı, mekanlar, seyahat, hava |
| `gebelik.js`, `enabiz.js`, `ilac.js` | Gebelik, tahliller, ilaç hatırlatıcı |
| `araclar.js`, `komuta.js`, `ustabob.js`, `bitki.js` | Araçlar, hızlı komut, tamirat asistanı, bitkiler |
| `jarvis.js`, `gemini.js`, `notify.js` | JARVIS asistanı, Gemini istemcisi, ntfy |
| `app.js`, `state.js`, `firebase.js`, `ui.js`, `security.js`, `diagnostics.js` | Çekirdek: yönlendirme, durum, eşitleme, arayüz, kilit, tanılama |
