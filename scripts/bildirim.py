"""Betiklerin bildirim yolu: önce uygulamanın kendi bildirimi (bildirim/worker.js), kayıtlı telefon yoksa ntfy kanalı.

Sunucu adresi rooms/{oda}/radar/bildirim belgesinden okunur. Metin günlüğe yazılmaz.
"""
import json
import os
import urllib.parse
import urllib.request

import firestore_erisim as fe

UYGULAMA = "https://arsalperen.github.io/arslanlife/"
KISILER = ("alperen", "zeynep")
_AYAR = None


def _iste(url, veri):
    req = urllib.request.Request(url, data=json.dumps(veri).encode("utf-8"), method="POST",
                                 headers={"Content-Type": "application/json", "User-Agent": "ArslanLifeBot/1.0"})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read().decode("utf-8") or "{}")


def _sunucu(veri):
    global _AYAR
    if _AYAR is None:
        try:
            _AYAR = fe.belge_coz(fe.belge_oku(f"rooms/{fe.oda_kodu()}/radar/bildirim"))
        except Exception as e:
            print("Bildirim sunucusu okunamadı:", type(e).__name__)
            _AYAR = {}
    if not _AYAR.get("url"):
        return {}
    try:
        return _iste(_AYAR["url"], {"anahtar": _AYAR.get("anahtar"), **veri})
    except Exception as e:
        print("Bildirim sunucusu yanıt vermedi:", type(e).__name__)
        return {}


def telefonlar():
    """{'alperen': 1} gibi: uygulamanın kendi bildirimi açık olan kişiler."""
    return _sunucu({"is": "durum"}).get("kisiler") or {}


def ntfy_kanal(ham):
    return str(ham or "").replace("https://ntfy.sh/", "").strip("/ ")


def yolla(kime, baslik, metin, *, kanal="", an=0, kimlik="", adres="", oncelik=3, etiket="", acil=False):
    """kime: 'alperen', 'zeynep' ya da 'herkes'. kanal: kendi bildirimi ulaşmazsa denenecek ntfy kanalı."""
    adres = urllib.parse.urljoin(UYGULAMA, adres)
    b = {"kime": kime, "baslik": baslik[:120], "metin": metin[:900], "adres": adres, "sessiz": oncelik <= 2, **({"an": an} if an else {}), **({"id": kimlik} if kimlik else {}), **({"acil": True} if acil else {})}
    if sum(_sunucu({"is": "yolla", "l": [b]}).get("alan") or []) > 0:
        return True
    kanal = ntfy_kanal(kanal)
    if not kanal:
        return False
    _iste("https://ntfy.sh/", {"topic": kanal, "title": baslik[:120], "message": metin[:900], "priority": oncelik, "click": adres,
                               **({"tags": [etiket]} if etiket else {}), **({"delay": str(an)} if an else {}), **({"sequence_id": kimlik} if kimlik else {})})
    return True


def sil(kimlik, kanal=""):
    """Sırada bekleyen bildirimi iki yoldan da çıkarır; sırada yoksa bir şey olmaz."""
    _sunucu({"is": "sil", "l": [kimlik]})
    kanal = ntfy_kanal(kanal)
    if kanal:
        req = urllib.request.Request(f"https://ntfy.sh/{urllib.parse.quote(kanal, safe='')}/{urllib.parse.quote(kimlik, safe='')}/delete", headers={"User-Agent": "ArslanLifeBot/1.0"})
        with urllib.request.urlopen(req, timeout=15):
            pass


def istemeyenler(tur):
    """Bu haber türünü Ayarlar'dan kapatan kişiler; türler js/notify.js HABER_TUR ile aynıdır."""
    out = []
    for kisi in KISILER:
        try:
            if tur in (fe.belge_coz(fe.belge_oku(f"rooms/{fe.oda_kodu()}/profiles/{kisi}")).get("bildirimKapali") or []):
                out.append(kisi)
        except Exception as e:
            print("Bildirim ayarı okunamadı:", type(e).__name__)
    return out


def ortak(baslik, metin, *, tur="", adres="", oncelik=4, etiket=""):
    """Tarama betiklerinin haberi: kendi bildirimi açık herkese, yoksa NTFY_TOPIC kanalına."""
    try:
        kapali = istemeyenler(tur) if tur else []
        if kapali:
            for kisi in KISILER:
                if kisi not in kapali and yolla(kisi, baslik, metin, adres=adres, oncelik=oncelik, etiket=etiket):
                    print("Bildirim gönderildi")
            return
        if yolla("herkes", baslik, metin, kanal=os.environ.get("NTFY_TOPIC", ""), adres=adres, oncelik=oncelik, etiket=etiket):
            print("Bildirim gönderildi")
    except Exception as e:
        print("Bildirim gönderilemedi:", type(e).__name__)
