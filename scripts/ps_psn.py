"""PlayStation hesabının kendi verisi: oynananlar, alınanlar, kupalar. PSN_NPSSO yoksa hiçbir şey yapmaz.
Resmî bir uç değildir (PlayStation uygulamasının kullandığı uçlar); cevaplar yalnız Firestore'a yazılır, günlüğe ad ya da sayı basılmaz."""
import json
import re
import urllib.error
import urllib.parse
import urllib.request

import ps_magaza as m

GIRIS = "https://ca.account.sony.com/api/authz/v3/oauth/"
DONUS = "com.scee.psxandroid.scecompcall://redirect"
# PlayStation Android uygulamasının herkese açık istemci kimliği (psn-api paketinde yayımlı); kişiye ait gizli bilgi değildir.
ISTEMCI = "09515159-7237-4370-9b40-3806e67c0891"
ISTEMCI_BASLIK = "Basic MDk1MTUxNTktNzIzNy00MzcwLTliNDAtMzgwNmU2N2MwODkxOnVjUGprYTV0bnRCMktxc1A="
MOBIL = "https://m.np.playstation.com/api/"
ALINAN_KARMA = "827a423f6a8ddca4107ac01395af2ec0eafd8396fc7fa204aaf9b7ed2eefa168"


class GirisHatasi(Exception):
    """Anahtarın süresi dolmuş ya da yanlış."""


class _Durdur(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):
        return None


def giris(npsso):
    """npsso -> erişim anahtarı."""
    u = GIRIS + "authorize?" + urllib.parse.urlencode({"access_type": "offline", "client_id": ISTEMCI, "redirect_uri": DONUS, "response_type": "code", "scope": "psn:mobile.v2.core psn:clientapp"})
    konum = ""
    try:
        urllib.request.build_opener(_Durdur).open(urllib.request.Request(u, headers={"Cookie": f"npsso={npsso}", "User-Agent": m.UA}), timeout=25)
    except urllib.error.HTTPError as e:
        konum = e.headers.get("Location") or ""
    kod = re.search(r"[?&]code=([^&]+)", konum)
    if not kod:
        raise GirisHatasi()
    g = urllib.parse.urlencode({"code": urllib.parse.unquote(kod[1]), "redirect_uri": DONUS, "grant_type": "authorization_code", "token_format": "jwt"}).encode()
    r = urllib.request.Request(GIRIS + "token", data=g, headers={"Content-Type": "application/x-www-form-urlencoded", "Authorization": ISTEMCI_BASLIK, "User-Agent": m.UA})
    with urllib.request.urlopen(r, timeout=25) as y:
        return json.loads(y.read())["access_token"]


def _al(url, jeton):
    return json.loads(m.al(url, {"Authorization": f"Bearer {jeton}", "Accept-Language": "tr-TR", "Content-Type": "application/json"}))


def _sayfali(url, alan, jeton, adet, en_cok=2000):
    out, o = [], 0
    while o is not None and o < en_cok:
        r = _al(f"{url}{'&' if '?' in url else '?'}limit={adet}&offset={o}", jeton)
        if alan not in r:
            raise ValueError(f"{alan} gelmedi")
        out += r[alan] or []
        o = r.get("nextOffset")
    return out


def dakika(sure):
    """'PT228H56M33S' -> 13736"""
    s = re.fullmatch(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:[\d.]+S)?", str(sure or ""))
    return int(s[1] or 0) * 1440 + int(s[2] or 0) * 60 + int(s[3] or 0) if s else 0


def alinanlar(jeton):
    out, bas = [], 0
    while bas < 3000:
        u = "https://web.np.playstation.com/api/graphql/v1/op?" + urllib.parse.urlencode({
            "operationName": "getPurchasedGameList",
            "variables": json.dumps({"isActive": True, "platform": ["ps4", "ps5"], "size": 100, "start": bas, "sortBy": "ACTIVE_DATE", "sortDirection": "desc"}),
            "extensions": json.dumps({"persistedQuery": {"version": 1, "sha256Hash": ALINAN_KARMA}})})
        l = ((_al(u, jeton).get("data") or {}).get("purchasedTitlesRetrieve") or {}).get("games") or []
        out += l
        bas += 100
        if len(l) < 100:
            break
    return out


def birlestir(oynanan, alinan, kupalar):
    """Aynı oyunun PS4, PS5 ve özel sürümleri tek kayıt olur (js/ps-veri.js oyunKod ile aynı ad kuralı)."""
    out = {}

    def kayit(ad):
        k = m.duz(ad)
        return out.setdefault(k, {"ad": str(ad).strip()}) if k else None
    for g in alinan:
        x = kayit(g.get("name"))
        if x is None or g.get("isPreOrder"):
            continue
        plus = str(g.get("membership") or "").upper().startswith("PS_PLUS")
        x.update(k=x.get("k") or str(g.get("conceptId") or ""), id=x.get("id") or g.get("productId") or "", kapak=x.get("kapak") or (g.get("image") or {}).get("url") or "")
        x["al"] = "satin" if not plus or x.get("al") == "satin" else "plus"
    for g in oynanan:
        if g.get("category") not in (None, "ps4_game", "ps5_native_game", "unknown"):
            continue
        x = kayit(g.get("name"))
        if x is None:
            continue
        son = str(g.get("lastPlayedDateTime") or "")[:10]
        x.update(k=x.get("k") or str((g.get("concept") or {}).get("id") or ""), kapak=x.get("kapak") or g.get("imageUrl") or "", dk=x.get("dk", 0) + dakika(g.get("playDuration")),
                 son=max(son, x.get("son", "")), ilk=min(filter(None, [str(g.get("firstPlayedDateTime") or "")[:10], x.get("ilk")]), default=""))
        if not x.get("al") and g.get("service") == "ps_plus":
            x["al"] = "plus"
    for t in kupalar:
        x = kayit(re.sub(r"\s*(?:Trophies|Kupaları|Trophy Set)$", "", str(t.get("trophyTitleName") or "")))
        if x is None:
            continue
        e, d = t.get("earnedTrophies") or {}, t.get("definedTrophies") or {}
        if (t.get("progress") or 0) >= x.get("y", -1):
            x.update(y=t.get("progress") or 0, kup=[e.get(a, 0) for a in ("platinum", "gold", "silver", "bronze")], kupT=[d.get(a, 0) for a in ("platinum", "gold", "silver", "bronze")],
                     kid=t.get("npCommunicationId") or "", kh=2 if t.get("npServiceName") == "trophy2" else 1, kSon=str(t.get("lastUpdatedDateTime") or "")[:10])
    return [{a: v for a, v in x.items() if v not in ("", None)} for x in out.values()]


def topla(npsso):
    j = giris(npsso)
    oynanan = _sayfali(MOBIL + "gamelist/v2/users/me/titles?categories=ps4_game,ps5_native_game", "titles", j, 200)
    kupalar = _sayfali(MOBIL + "trophy/v1/users/me/trophyTitles", "trophyTitles", j, 800)
    try:
        ozet = _al(MOBIL + "trophy/v1/users/me/trophySummary", j)
    except Exception:
        ozet = {}
    try:
        alinan = alinanlar(j)
    except Exception as e:
        print(f"[WARN] Alınanlar listesi gelmedi: {type(e).__name__}")
        alinan = []
    e = ozet.get("earnedTrophies") or {}
    return {"oyun": birlestir(oynanan, alinan, kupalar), "alinanVar": bool(alinan),
            "ozet": {"seviye": int(ozet.get("trophyLevel") or 0), "ilerleme": int(ozet.get("progress") or 0), "kupa": [int(e.get(a) or 0) for a in ("platinum", "gold", "silver", "bronze")]}}
