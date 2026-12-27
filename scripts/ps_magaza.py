"""PlayStation Store TR'nin açık uçları: kategori, arama, fiyat ve oyun künyesi. Tarayıcı ve anahtar gerekmez."""
import json
import re
import unicodedata
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
TR = timezone(timedelta(hours=3))
KARMA = {
    "categoryGridRetrieve": "4ce7d410a4db2c8b635a48c1dcec375906ff63b19dadd87e073f8fd0c0481d35",
    "getSearchResults": "4df6284f982e57bec70f23c77e2c219dc792eb19af7fb3d3a81767aa3f1958aa",
    "productRetrieveForCtasWithPrice": "911a43f47dbbf7b2f3d513d6237dedfd679e57af3f34787667a22ecad6a249cd",
    "metGetProductById": "a128042177bd93dd831164103d53b73ef790d56f51dae647064cb8f9d9fc9d1a",
}
INDIRIM = "3f772501-f6f8-49b7-abac-874a88ca4897"
KATALOG = "3a7006fe-e26f-49fe-87e5-4473d7ed0fb2"
PAKET = "50140526-145d-46be-9e23-c1fee7290df2"
ON_SIPARIS = "3bf499d7-7acf-4931-97dd-2667494ee2c9"
YAKINDA = "82ced94c-ed3f-4d81-9b50-4d4cf1da170b"
OYUN_SINIFI = {"FULL_GAME", "GAME_BUNDLE", "PREMIUM_EDITION"}
AY_TR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]
AY_EN = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"]


def al(url, basliklar=None, zaman=25):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA, **(basliklar or {})}), timeout=zaman) as r:
        return r.read().decode("utf-8", "replace")


def sor(islem, degiskenler, deneme=3):
    """Mağazanın GraphQL ucu. Cevap gelmezse {} döner, betik durmaz."""
    u = "https://web.np.playstation.com/api/graphql/v1/op?" + urllib.parse.urlencode({
        "operationName": islem, "variables": json.dumps(degiskenler, separators=(",", ":")),
        "extensions": json.dumps({"persistedQuery": {"version": 1, "sha256Hash": KARMA[islem]}}, separators=(",", ":"))})
    b = {"x-psn-store-locale-override": "tr-tr", "Content-Type": "application/json", "Accept": "application/json",
         "apollographql-client-name": "@sie-ppr-web-store/app", "Origin": "https://store.playstation.com", "Referer": "https://store.playstation.com/"}
    for _ in range(deneme):
        try:
            return json.loads(al(u, b)).get("data") or {}
        except Exception as e:
            hata = type(e).__name__
    print(f"[WARN] Mağaza ({islem}): {hata}")
    return {}


def kapak(medya, rol=("MASTER", "GAMEHUB_COVER_ART", "PORTRAIT_BANNER")):
    l = [m for m in medya or [] if m.get("type") == "IMAGE"]
    for r in rol:
        for m in l:
            if m.get("role") == r:
                return m["url"]
    return l[0]["url"] if l else ""


def kategori(kimlik, en_cok=1000, suz=(), sira=None):
    """Kategorideki ürünler. Mağaza sayfa başına 100 ürün verir."""
    def sayfa(o):
        return sor("categoryGridRetrieve", {"id": kimlik, "pageArgs": {"size": 100, "offset": o}, "sortBy": sira, "filterBy": list(suz), "facetOptions": []}).get("categoryGridRetrieve") or {}
    ilk = sayfa(0)
    toplam = min(en_cok, (ilk.get("pageInfo") or {}).get("totalCount") or 0)
    with ThreadPoolExecutor(6) as p:
        kalan = list(p.map(sayfa, range(100, toplam, 100)))
    out, gordum = [], set()
    for s in [ilk, *kalan]:
        for u in s.get("products") or s.get("concepts") or []:
            if u and u.get("id") and u["id"] not in gordum:
                gordum.add(u["id"])
                out.append(u)
    return out[:en_cok]


def ara(ad, adet=20):
    r = sor("getSearchResults", {"countryCode": "TR", "languageCode": "tr", "nextCursor": "", "pageOffset": 0, "pageSize": adet, "searchTerm": ad})
    return [x for x in (r.get("universalSearch") or {}).get("results") or [] if x.get("__typename") == "Product"]


SURUM = re.compile(r"\b(ps5|ps4|playstation 5|playstation 4|edition|edisyon|surum\w*|standard|standart|luks|version|deluxe|ultimate|complete|gold|premium|dijital|digital|definitive|special|launch|limited|legendary|director s cut|directors cut|game of the year|goty|bundle|paketi?|cross gen|crossgen|ve|and|the|icin)\b")
ROMA = {"ii": "2", "iii": "3", "iv": "4", "vi": "6", "vii": "7", "viii": "8", "ix": "9", "xiii": "13", "xiv": "14", "xv": "15", "xvi": "16"}


def duz(ad):
    """Oyun adının karşılaştırma hâli. js/ps-veri.js oyunKod ile aynı kural: biri değişirse öteki de değişir."""
    s = unicodedata.normalize("NFD", str(ad or "").replace("ı", "i").replace("İ", "I").replace("\u2122", " ").replace("\u00ae", " "))
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    s = re.sub(r"[’'`´]s\b", "s", s)
    s = re.sub(r"[^a-z0-9]+", " ", s)
    s = SURUM.sub(" ", s)
    return " ".join(ROMA.get(k, k) for k in s.split())


def ayni(a, b):
    a, b = duz(a), duz(b)
    return bool(a) and a == b


def bul(ad):
    """Adı birebir tutan tam oyun. En sade sürüm (tam oyun, sonra paket) seçilir; tutmazsa None."""
    l = [x for x in ara(ad) if x.get("storeDisplayClassification") in OYUN_SINIFI and ayni(x["name"], ad)]
    l.sort(key=lambda x: (["FULL_GAME", "GAME_BUNDLE", "PREMIUM_EDITION"].index(x["storeDisplayClassification"]), "PS5" not in (x.get("platforms") or [])))
    return l[0] if l else None


def _tl(kurus):
    return round(kurus / 100, 2) if isinstance(kurus, (int, float)) else None


def fiyat(urun_id):
    """{konsept, taban, fiyat, bitis, plusFiyat, plus: 'aylik'|'katalog'|'klasik'|'deneme', plusBitis}"""
    r = sor("productRetrieveForCtasWithPrice", {"productId": urun_id}).get("productRetrieve") or {}
    out = {"konsept": str((r.get("concept") or {}).get("id") or "")}
    for c in r.get("webctas") or []:
        p, tur = c.get("price") or {}, c.get("type") or ""
        bitis = datetime.fromtimestamp(int(p["endTime"]) / 1000, timezone.utc).isoformat() if p.get("endTime") else None
        if "UBISOFT" in tur or "EA_" in tur:
            continue
        if "PS_PLUS" in tur and p.get("isTiedToSubscription"):
            t = "deneme" if "TRIAL" in tur else "klasik" if "CLASSIC" in tur else "katalog" if "CATALOG" in tur else "aylik" if tur.endswith("PLUS_FREE") else ""
            if t:
                out.update(plus=t, plusBitis=bitis)
                if t == "deneme":
                    s = re.search(r"(\d+)\s*saat", p.get("displayUpsellText") or "")
                    out["denemeSaat"] = int(s[1]) if s else 0
                continue
        d = _tl(p.get("discountedValue"))
        if d is None:
            continue
        if "PS_PLUS" in (p.get("serviceBranding") or []):
            out["plusFiyat"] = d
        elif "fiyat" not in out:
            out.update(taban=_tl(p.get("basePriceValue")), fiyat=d, bitis=bitis)
    return out


def kunye(urun_id):
    """{ad, konsept, tur[], cikis 'YYYY-MM-DD', oyuncu{}}"""
    r = sor("metGetProductById", {"productId": urun_id}).get("productRetrieve") or {}
    c = r.get("concept") or {}
    ham = r.get("releaseDate") or (c.get("releaseDate") or {}).get("value") if isinstance(c.get("releaseDate"), (dict, type(None))) else None
    return {"ad": r.get("name") or "", "konsept": str(c.get("id") or ""), "tur": [g["value"] for g in c.get("combinedLocalizedGenres") or [] if g.get("value")],
            "cikis": gun_tr(ham), "uyum": {n["type"]: n["value"] for n in c.get("compatibilityNotices") or []}}


def gun_tr(iso):
    """Mağazanın UTC anını Türkiye gününe çevirir."""
    try:
        return datetime.fromisoformat(str(iso).replace("Z", "+00:00")).astimezone(TR).date().isoformat()
    except ValueError:
        return ""


def paralel(f, l, n=10):
    with ThreadPoolExecutor(n) as p:
        return list(p.map(f, l))
