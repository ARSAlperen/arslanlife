"""Akış'a girecek haberin kalite kuralları: yaş, önem puanı ve aynı olayın ikinci kartı. tools/haber_testi.py sınar."""
import re

SAAT = 3600000
HABER_OMRU, HOBI_OMRU = 48 * SAAT, 72 * SAAT  # film, oyun, spor gibi hobi haberleri bir gün daha kalır
TEK_KAYNAK_TAVANI, ONEMLI, GUNLUK_ONEMLI = 8, 7, 15
DURAK = {"bir", "ile", "için", "olan", "oldu", "daha", "sonra", "göre", "yeni", "son", "ilk", "çok", "kadar", "dedi", "açıkl", "veril", "etti", "ediyo", "olara"}


# "Yanıt verdi" diyip ne dediğini yazmayan özet tık tuzağıdır. Sözün kendisi tırnakla gelmediyse bir kez daha sorulur.
TEPKI = re.compile(r"(?:yanıt|cevap) verdi|yanıtladı|tepki gösterdi|açıklama yaptı|sert (?:çıktı|eleştirdi)", re.I)
TIRNAK = re.compile(r"""["“”«»]|(?:^|[\s(:])['‘][^'’]{3,}""")


def cevapsiz_mi(baslik, ozet):
    metin = f"{baslik or ''}. {ozet or ''}"
    return bool(TEPKI.search(metin)) and not TIRNAK.search(metin)


def taze_mi(c, simdi, hobi=(), seyahat=()):
    if c.get("source") in seyahat:
        return True  # seyahat haberinin ömrü ayrı (fetch_feed)
    return simdi - (c.get("publishedAt") or 0) < (HOBI_OMRU if c.get("source") in hobi else HABER_OMRU)


def kokler(baslik):
    s = str(baslik or "").replace("İ", "i").replace("I", "ı").lower()
    return {w[:5] for w in re.findall(r"\w+", re.sub(r"['’]\w+", "", s)) if (len(w) > 2 or w.isdigit()) and w[:5] not in DURAK}


def ayni_olay(a, b):
    """Türkçeleştirilmiş iki başlık neredeyse aynı mı. Ayrı sayılar (skor, yaş, yıl) ayrı haberdir."""
    x, y = kokler(a.get("title")), kokler(b.get("title"))
    ortak = x & y
    oran = len(ortak) / len(x | y) if ortak else 0
    if not (len(ortak) >= 4 and oran >= 0.6 or len(ortak) >= 5 and oran >= 0.42) or abs((a.get("publishedAt") or 0) - (b.get("publishedAt") or 0)) > 36 * SAAT:
        return False
    sx, sy = {w for w in x if w.isdigit()}, {w for w in y if w.isdigit()}
    return not (sx and sy and sx != sy)


def birlestir(kartlar):
    """Aynı olayın kartları tek karta iner; kalan kart öteki kaynakları ve kimlikleri devralır."""
    out = []
    sirali = sorted(kartlar, key=lambda c: (bool(c.get("ai")), len(c.get("sources") or []), c.get("onem", 0), c.get("publishedAt") or 0), reverse=True)
    for c in sirali:
        es = next((k for k in out if ayni_olay(k, c)), None)
        if es is None:
            out.append(c)
            continue
        kaynak = lambda k: k.get("sources") or [k.get("source")]
        es["sources"] = list(dict.fromkeys([*kaynak(es), *kaynak(c)]))
        es["sourceCount"] = len(es["sources"])
        es["uyeler"] = list(dict.fromkeys([*(es.get("uyeler") or []), *(c.get("uyeler") or []), c["id"]]))
        es["onem"] = max(es.get("onem", 0), c.get("onem", 0))
    kalan = {c["id"] for c in out}
    return [c for c in kartlar if c["id"] in kalan]


def onem_duzelt(kartlar):
    """Önem puanı şişmesin: tek kaynak en çok 8; bir günde en çok 15 haber "önemli" (7 ve üstü) kalır."""
    gunler = {}
    for c in kartlar:
        if not isinstance(c.get("onem"), (int, float)):
            continue
        if len(c.get("sources") or []) < 2:
            c["onem"] = min(c["onem"], TEK_KAYNAK_TAVANI)
        if c["onem"] >= ONEMLI:
            gunler.setdefault(int(((c.get("publishedAt") or 0) + 3 * SAAT) // (24 * SAAT)), []).append(c)
    for l in gunler.values():
        for c in sorted(l, key=lambda c: (c["onem"], len(c.get("sources") or []), c.get("publishedAt") or 0), reverse=True)[GUNLUK_ONEMLI:]:
            c["onem"] = ONEMLI - 1
    return kartlar
