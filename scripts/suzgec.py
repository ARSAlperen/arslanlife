"""js/suzgec.js'in sunucu karşılığı: istenmeyen konudaki haber, video ve etkinlikleri eler. İki dosyadaki kalıplar aynı tutulur."""
import json
import re
from pathlib import Path

_JS = (Path(__file__).resolve().parent.parent / "js" / "suzgec.js").read_text(encoding="utf-8")
# Kalıplar tek yerde (js/suzgec.js) durur, buradan okunur.
_KOK = re.search(r'^const KOK = "(.*)";$', _JS, re.M).group(1).replace("\\\\", "\\")
_EN = re.search(r"^const HABER_EN = /(.*)/i;$", _JS, re.M).group(1)
KONU = re.compile(r"(?:^|[^a-zçğıöşüâ])(?:" + _KOK + ")")
HABER_EN = re.compile(_EN, re.I)
SEMBOL = re.compile("[🤰👶🍼🤱🚼👼]")
ATLA = {"url", "image", "img", "rss_img", "id", "kanalId", "video"}


def kucuk(s):
    return str(s or "").replace("İ", "i").replace("I", "ı").lower()


def konu_mu(s):
    return bool(KONU.search(kucuk(s)) or HABER_EN.search(str(s or "")) or SEMBOL.search(str(s or "")))


def _metin(x):
    if isinstance(x, dict):
        return " | ".join(_metin(v) for k, v in x.items() if k not in ATLA)
    if isinstance(x, list):
        return " | ".join(_metin(v) for v in x)
    return x if isinstance(x, str) else json.dumps(x)


def kart_mi(k):
    return konu_mu(_metin(k))
