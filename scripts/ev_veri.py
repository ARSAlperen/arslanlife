"""Akıllı ev verisinin durduğu yer: rooms/{oda}/radar/{ad}. Depo herkese açık olduğu için dosyaya yazılmaz.

evdurum   son tarama (uygulama ve brifing okur)
evgecmis  gün gün özet (uygulama okur)
evkayit   ham ölçümler (yalnız betikler okur)
evkomut   uygulamanın bıraktığı komutlar: { l: [{ id, adimlar, ts }] }
evsonuc   son komutun adım adım sonucu

Değerler tek bir JSON metni olarak saklanır; binlerce küçük alan Firestore dizinini şişirmesin.
"""
import json
import os

import firestore_erisim as fe

DOSYA = {"evdurum": "smarthome.json", "evgecmis": "smarthome-history.json"}


def _yol(ad):
    return f"rooms/{fe.oda_kodu()}/radar/{ad}"


def depodan(ad):
    """Taşınmadan önceki dosya; ilk çalıştırmada geçmiş kaybolmasın diye okunur."""
    try:
        with open(os.path.join("data", DOSYA[ad]), encoding="utf-8") as f:
            v = json.load(f)
        return v if isinstance(v, dict) else {}
    except (KeyError, OSError, ValueError):
        return {}


def oku(ad):
    """Okuma hatası yukarı çıkar: boş sanılıp var olan geçmişin üstüne yazılmasın."""
    d = fe.belge_coz(fe.belge_oku(_yol(ad)))
    if "json" in d:
        return json.loads(d["json"])
    return d


def yaz(ad, veri):
    metin = json.dumps(veri, ensure_ascii=False, separators=(",", ":"))
    fe.belge_yaz(_yol(ad), {"json": metin, "updatedAt": str(veri.get("updatedAt") or "")})
