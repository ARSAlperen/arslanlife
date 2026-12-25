#!/usr/bin/env python3
"""GitHub Actions betikleri için ortak Firestore erişimi.

Firestore kuralları kilitlendiğinde kimliksiz REST okuması reddedilir. Bu modül
FIREBASE_SERVICE_ACCOUNT secret'ı (servis hesabı JSON anahtarı) tanımlıysa onunla
OAuth token alır; servis hesapları güvenlik kurallarından etkilenmez.
Secret yoksa eski davranışa (kimliksiz REST + isteğe bağlı API anahtarı) düşer, böylece
kurallar yayınlanmadan önce hiçbir şey bozulmaz.

Ortam değişkenleri:
  FIREBASE_SERVICE_ACCOUNT  servis hesabı JSON'u (önerilen)
  FIREBASE_PROJECT_ID       proje kimliği (servis hesabında varsa gerekmez)
  FIREBASE_API_KEY          isteğe bağlı, sadece kimliksiz modda
  ARSLANLIFE_ROOM / ROOM_CODE  oda kodu (varsayılan ARSLAN)
"""
import json
import os
import urllib.error
import urllib.parse
import urllib.request

_SA = None
_KIMLIK = None


def _servis_hesabi():
    global _SA
    if _SA is None:
        ham = os.environ.get("FIREBASE_SERVICE_ACCOUNT", "").strip()
        try:
            _SA = json.loads(ham) if ham else {}
        except ValueError:
            print("UYARI: FIREBASE_SERVICE_ACCOUNT geçerli JSON değil, kimliksiz moda düşülüyor.")
            _SA = {}
    return _SA


def proje_id():
    return os.environ.get("FIREBASE_PROJECT_ID", "").strip() or _servis_hesabi().get("project_id", "")


def oda_kodu():
    ham = os.environ.get("ARSLANLIFE_ROOM", "").strip() or os.environ.get("ROOM_CODE", "").strip() or "ARSLAN"
    return "".join(ham.split()).upper()


def kimlikli_mi():
    return bool(_servis_hesabi())


def _token():
    global _KIMLIK
    sa = _servis_hesabi()
    if not sa:
        return None
    from google.oauth2 import service_account
    import google.auth.transport.requests
    if _KIMLIK is None:
        _KIMLIK = service_account.Credentials.from_service_account_info(
            sa, scopes=["https://www.googleapis.com/auth/datastore"])
    if not _KIMLIK.valid:
        _KIMLIK.refresh(google.auth.transport.requests.Request())
    return _KIMLIK.token


def _istek(url, zaman_asimi=20):
    basliklar = {"User-Agent": "ArslanLifeBot/1.0"}
    tok = _token()
    if tok:
        basliklar["Authorization"] = "Bearer " + tok
    else:
        anahtar = os.environ.get("FIREBASE_API_KEY", "").strip()
        if anahtar:
            url += ("&" if "?" in url else "?") + "key=" + urllib.parse.quote(anahtar)
    req = urllib.request.Request(url, headers=basliklar)
    with urllib.request.urlopen(req, timeout=zaman_asimi) as r:
        return json.loads(r.read().decode("utf-8"))


def _taban():
    pid = proje_id()
    if not pid:
        raise RuntimeError("FIREBASE_PROJECT_ID tanımlı değil.")
    return f"https://firestore.googleapis.com/v1/projects/{pid}/databases/(default)/documents/"


def belge_oku(yol):
    """'rooms/ARSLAN' gibi bir yolun ham Firestore REST belgesini döndürür, yoksa None."""
    try:
        return _istek(_taban() + urllib.parse.quote(yol))
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


def belge_yaz(yol, veri):
    """Belgeyi verilen sade sözlükle değiştirir. Servis hesabı ister."""
    tok = _token()
    if not tok:
        raise RuntimeError("Yazmak için FIREBASE_SERVICE_ACCOUNT gerekir.")
    req = urllib.request.Request(
        _taban() + urllib.parse.quote(yol), data=json.dumps({"fields": {k: kodla(v) for k, v in veri.items()}}).encode(),
        method="PATCH", headers={"Authorization": "Bearer " + tok, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))


def kodla(v):
    """Sade Python değerini Firestore REST biçimine çevirir (coz işlevinin tersi)."""
    if v is None:
        return {"nullValue": None}
    if isinstance(v, bool):
        return {"booleanValue": v}
    if isinstance(v, int):
        return {"integerValue": str(v)}
    if isinstance(v, float):
        return {"doubleValue": v}
    if isinstance(v, dict):
        return {"mapValue": {"fields": {k: kodla(x) for k, x in v.items()}}}
    if isinstance(v, (list, tuple)):
        return {"arrayValue": {"values": [kodla(x) for x in v]}}
    return {"stringValue": str(v)}


def koleksiyon_listele(yol, sayfa=300):
    """'rooms/ARSLAN/profiles' gibi bir koleksiyondaki tüm belgeleri (ham) döndürür."""
    belgeler, jeton = [], ""
    while True:
        url = _taban() + urllib.parse.quote(yol) + f"?pageSize={sayfa}"
        if jeton:
            url += "&pageToken=" + urllib.parse.quote(jeton)
        js = _istek(url)
        belgeler += js.get("documents", [])
        jeton = js.get("nextPageToken", "")
        if not jeton:
            return belgeler


def coz(deger):
    """Firestore REST değerini sade Python nesnesine çevirir."""
    if not isinstance(deger, dict):
        return deger
    if "mapValue" in deger:
        return {k: coz(v) for k, v in (deger["mapValue"].get("fields") or {}).items()}
    if "arrayValue" in deger:
        return [coz(v) for v in (deger["arrayValue"].get("values") or [])]
    if "integerValue" in deger:
        return int(deger["integerValue"])
    if "doubleValue" in deger:
        return float(deger["doubleValue"])
    if "nullValue" in deger:
        return None
    for anahtar in ("stringValue", "booleanValue", "timestampValue", "referenceValue", "bytesValue", "geoPointValue"):
        if anahtar in deger:
            return deger[anahtar]
    return deger


def belge_coz(belge):
    if not belge:
        return {}
    return {k: coz(v) for k, v in (belge.get("fields") or {}).items()}


def ortak_alan(oda, ad):
    """Ortak verinin bir alanı. Önce bölüm belgesi (rooms/{oda}/bolumler/ortak__{ad}), yoksa eski büyük belgedeki kopya.
    Uygulama v8.92.0'dan beri ortak veriyi yalnız bölümlere yazar; eski belge donmuş bir yedektir."""
    b = belge_coz(belge_oku(f"rooms/{oda}/bolumler/ortak__{ad}"))
    if b.get("v") is not None:
        return b["v"]
    return (belge_coz(belge_oku(f"rooms/{oda}")).get("shared") or {}).get(ad)


def alt_koleksiyonlar(belge_yolu):
    """Bir belgenin alt koleksiyon adlarını döndürür (servis hesabı gerekir)."""
    tok = _token()
    if not tok:
        raise RuntimeError("Alt koleksiyonları listelemek için FIREBASE_SERVICE_ACCOUNT gerekir.")
    adlar, jeton = [], ""
    while True:
        govde = {"pageSize": 100}
        if jeton:
            govde["pageToken"] = jeton
        req = urllib.request.Request(
            _taban() + urllib.parse.quote(belge_yolu) + ":listCollectionIds",
            data=json.dumps(govde).encode(), method="POST",
            headers={"Authorization": "Bearer " + tok, "Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=20) as r:
            js = json.loads(r.read().decode("utf-8"))
        adlar += js.get("collectionIds", [])
        jeton = js.get("nextPageToken", "")
        if not jeton:
            return adlar
