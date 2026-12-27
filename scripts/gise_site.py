"""Bilet sitelerini okuyan ortak parçalar: istek, JSON-LD, ad sadeleştirme, tür ve kural çıkarma.

Yalnız herkese açık sayfalar okunur; botu geri çeviren site (Bubilet, Passo) zorlanmaz, onların fiyatı Bilet Takvimi'nden gelir.
"""
import gzip
import html
import json
import re
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from suzgec import konu_mu

TR = timezone(timedelta(hours=3))
AYLAR = ["ocak", "subat", "mart", "nisan", "mayis", "haziran", "temmuz", "agustos", "eylul", "ekim", "kasim", "aralik"]
TARAYICI = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.6", "Accept-Encoding": "gzip"}
_HARF = str.maketrans("çğıöşüâîûİI", "cgiosuaiuii")


def al(url, sure=20, tur=2, baslik=None):
    """Sayfanın metni; okunamazsa boş metin. Adres günlüğe yazılmaz."""
    for i in range(tur):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=baslik or TARAYICI), timeout=sure) as r:
                ham = r.read()
            if ham[:2] == b"\x1f\x8b":
                ham = gzip.decompress(ham)
            return ham.decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code < 500 and e.code != 429:
                return ""
        except Exception:
            pass
        time.sleep(1.5 * (i + 1))
    return ""


def paralel(f, l, adet=4):
    with ThreadPoolExecutor(adet) as h:
        return list(h.map(f, l))


def ld(sayfa):
    """Sayfadaki JSON-LD kayıtları, iç içe listeler düzleştirilmiş."""
    out = []
    for m in re.finditer(r'<script[^>]*type="application/ld\+json"[^>]*>(.*?)</script>', sayfa or "", re.S):
        try:
            x = json.loads(m.group(1).strip(), strict=False)
        except ValueError:
            continue
        for y in x if isinstance(x, list) else [x]:
            if isinstance(y, dict):
                out += [z for z in y["@graph"] if isinstance(z, dict)] if isinstance(y.get("@graph"), list) else [y]
    return out


def duz(s):
    """'Fındıkkıran - Ankara DOB' -> 'findikkiran ankara dob'"""
    return re.sub(r"[^a-z0-9]+", " ", html.unescape(str(s or "")).translate(_HARF).lower().translate(_HARF)).strip()


BOS = set("ankara konseri konser konserleri biletleri bilet bileti tiyatro tiyatrosu oyunu oyun muzikali muzikal dt dob adob devlet stand up standup gosterisi gosteri tek kisilik turnesi turne tour live canli ve ile the feat ft featuring and sahnesi soldout ozel".split())


def anahtar(ad):
    """Aynı etkinliği tanımak için adın taşıyan kelimeleri."""
    l = [k for k in duz(ad).split() if k not in BOS]
    return " ".join(l or duz(ad).split())


def metin(s, n=0):
    t = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html.unescape(html.unescape(str(s or ""))))).strip()
    return t if not n or len(t) <= n else t[:n].rsplit(" ", 1)[0].rstrip(",.;:") + "…"


# Sergi, müze, atölye ve çocuk gösterileri hiç alınmaz.
ISTENMEZ = re.compile(r"(^| )(sergi\w*|muze\w*|atolye\w*|workshop\w*|resim|heykel|seramik|cocuk\w*|kids|masal\w*|minik\w*|pinokyo|elsa|karlar ulkesi|kukla\w*|palyaco\w*|cizmeli kedi|egitim\w*|seminer\w*|mum yapimi|punch|quick china|kahve tadimi|akvaryum|muzesi|ari maya|oz buyucusu|kirmizi baslikli\w*|pamuk prenses|uc kucuk domuz\w*|rafadan|niloya|pepee|sirinler|ho ho|uyelik sistemi|kayitlari|kursu)( |$)")


def istenmez(*alan):
    m = " ".join(str(x or "") for x in alan)
    return konu_mu(m) or bool(ISTENMEZ.search(duz(m)))


def tur_bul(ad, ek=""):
    d = " " + duz(f"{ad} {ek}") + " "
    for tur, kalip in (("opera", r" (opera\w*|bale\w*|dob|operet\w*|ballet) "), ("standup", r" (stand ?up|standup|komedyen\w*|doğaclama|dogaclama|improv|acik mikrofon) "), ("spor", r" (futbol|basketbol|voleybol|buz hokeyi|hentbol|super lig) "),
                       ("festival", r" (festival\w*|fest) "), ("klasik", r" (senfoni\w*|filarmoni\w*|oda muzigi|resital\w*|orkestra\w*|klasik|piyano|quartet|ceso|cso) "), ("tiyatro", r" (tiyatro\w*|oyun\w*|muzikal\w*|dt|sahne) ")):
        if re.search(kalip, d):
            return tur
    return ""


def an_oku(s):
    """ISO metni -> Türkiye saatiyle 'YYYY-MM-DDTHH:MM'. Saat dilimi yoksa Türkiye saati sayılır. Saati belli olmayan (00:00) yalnız gün döner."""
    s = str(s or "").strip()
    if len(s) < 10:
        return ""
    if len(s) == 10:
        return s
    try:
        d = datetime.fromisoformat(s.replace("Z", "+00:00"))
    except ValueError:
        return s[:10] if re.match(r"\d{4}-\d\d-\d\d", s) else ""
    if d.tzinfo:
        d = d.astimezone(TR)
    return d.strftime("%Y-%m-%d") if (d.hour, d.minute) in ((0, 0), (0, 1), (23, 59)) else d.strftime("%Y-%m-%dT%H:%M")


def iade_saat(sayfa):
    """Sayfanın kuralı: internetten iade etkinliğe kaç saat kalana dek açık. Hiç yoksa 0, yazmıyorsa None."""
    d = duz(sayfa)
    for m in re.finditer(r"(\d{1,3}) (saat|gun)\w* (?:kala|once|kalana)", d):
        cevre = d[max(0, m.start() - 160): m.end() + 160]
        if re.search(r"iade|iptal", cevre):
            n = int(m.group(1)) * (24 if m.group(2) == "gun" else 1)
            if 1 <= n <= 720:
                return n
    if re.search(r"(iade (edilmez|edilemez|yapilmaz|yapilmamaktadir|kabul edilmez|yoktur|alinmaz)|iadesi (yoktur|yapilmaz|yapilmamaktadir|mumkun degildir)|iade ve degisim yapilmaz|iptal ve iade (yapilmaz|yoktur))", d):
        return 0
    return None


def sehirde_mi(yer, sehir):
    a = (yer or {}).get("address") or {}
    a = a if isinstance(a, dict) else {"x": a}
    return duz(sehir) in duz(" ".join(str(a.get(k) or "") for k in ("addressLocality", "addressRegion", "streetAddress", "x")) + " " + str((yer or {}).get("name") or ""))


def ankara_mi(yer):
    return sehirde_mi(yer, "ankara")


def koordinat(yer):
    g = (yer or {}).get("geo") or {}
    try:
        e, b = round(float(g.get("latitude")), 5), round(float(g.get("longitude")), 5)
        return [e, b] if e and b else None
    except (TypeError, ValueError):
        return None


def teklif(o):
    """JSON-LD teklifinden (fiyat, durum, satışın açılacağı an). Durum: var, az, yok."""
    o = (o[0] if o else {}) if isinstance(o, list) else (o or {})
    s = str(o.get("availability") or "")
    try:
        f = float(o.get("price") or o.get("lowPrice") or 0)
    except (TypeError, ValueError):
        f = 0
    return round(f), "yok" if "SoldOut" in s or "OutOfStock" in s else "az" if "Limited" in s else "var", an_oku(o.get("validFrom"))


def bag(url, **soru):
    return url + "?" + urllib.parse.urlencode(soru, doseq=True)
