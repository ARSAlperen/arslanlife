# Araçlar

| Dosya | Ne işe yarar |
|---|---|
| `arslanlife_guncelle.py` | Masaüstü klasörünü GitHub ile güvenle eşitler, Gemini paketi üretir, değişiklikleri gönderir |
| `kalite_kontrol.py` | Duman testi: JS/Python sözdizimi, sürüm etiketleri, import'lar, JSON, (isteğe bağlı) tarayıcıda açılış |
| `surum_ver.py` | Sürümü tek komutla her yerde günceller |

## Günlük akış

**Claude ile çalışırken:** Claude PR açar → sen GitHub'da birleştirirsin → `indir`.

**Gemini ile çalışırken:**
0. (En kolayı) Gemini `gemini_guncelleme.py` verir; çift tıkla, biter. Aşağısı elle yol:
1. Gemini'ye isteğini yaz (depoyu okur; okuyamazsa `GEMINI_PAKETI.md` yükle).
2. Verdiği yama bloklarını klasöre `yama.txt` olarak kaydet.
3. `python tools/arslanlife_guncelle.py yama yama.txt -m "ne değişti"` (ya da çift tık → 6).

Tek komut sırayla: GitHub'dan indirir, yamayı uygular, sürümü yükseltir, `gemini/...` dalında testleri
çalıştırır ve **ancak geçerse** canlıya alır. Test geçmezse canlıya bir şey gitmez, klasör eski hâline döner;
hata mesajını Gemini'ye yapıştır.

Argümansız çalıştırırsan (çift tık) menü açılır. `indir`, `uygula`, `gonder` ayrı ayrı da kullanılabilir.

## Güvenlik ağı

- `gonder` yalnızca senin değiştirdiğin dosyaları gönderir; `data/` hiç gönderilmez.
- `uygula`, bir parça güncel dosyayla uyuşmazsa ya da tam dosya eski koddan üretilmişse hiçbir şey yazmadan durur.
- GitHub'da senden sonra değişmiş bir dosyanın üzerine yazmaz, durur.
- `indir`, üzerine yazacağı yerel değişiklikleri `_yedek/<tarih>/` klasörüne alır.
- Token kullanıcı klasöründeki `.arslanlife_ayar.json` dosyasında durur, depoya girmez.
