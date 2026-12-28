# Araçlar

| Dosya | Ne işe yarar |
|---|---|
| `arslanlife_guncelle.py` | Masaüstü klasörünü GitHub ile güvenle eşitler, Gemini paketi üretir, değişiklikleri gönderir |
| `kalite_kontrol.py` | Duman testi: JS/Python sözdizimi, sürüm etiketleri, import'lar, JSON, (isteğe bağlı) tarayıcıda açılış |
| `surum_ver.py` | Sürümü tek komutla her yerde günceller |

## Günlük akış

**Claude ile çalışırken:** Claude PR açar → sen GitHub'da birleştirirsin → `indir`.

**Gemini ile çalışırken:**
1. `python tools/arslanlife_guncelle.py indir` → klasör güncellenir, `GEMINI_PAKETI.md` oluşur.
2. `GEMINI_PAKETI.md` dosyasını Gemini'ye yükle (ya da depoyu okumasını söyle), isteğini yaz.
3. Gemini'nin verdiği `<<<DEGISTIR ...>>>` / `<<<DOSYA ...>>>` bloklarını klasöre `yama.txt` olarak kaydet.
4. `python tools/arslanlife_guncelle.py uygula yama.txt`
5. `python tools/surum_ver.py 8.3.0 "ne değişti"`
6. Telefonda/tarayıcıda dene (istersen), sonra `python tools/arslanlife_guncelle.py gonder -m "ne değişti"`.

Argümansız çalıştırırsan (çift tık) menü açılır.

## Güvenlik ağı

- `gonder` yalnızca senin değiştirdiğin dosyaları gönderir; `data/` hiç gönderilmez.
- `uygula`, bir parça güncel dosyayla uyuşmazsa ya da tam dosya eski koddan üretilmişse hiçbir şey yazmadan durur.
- GitHub'da senden sonra değişmiş bir dosyanın üzerine yazmaz, durur.
- `indir`, üzerine yazacağı yerel değişiklikleri `_yedek/<tarih>/` klasörüne alır.
- Token kullanıcı klasöründeki `.arslanlife_ayar.json` dosyasında durur, depoya girmez.
