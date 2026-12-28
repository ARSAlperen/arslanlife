"""Akış'ın seyahat sekmesine her gün altı "hayal durağı": Türkiye'den rahat gidilen, görünce bilet baktıran yurt dışı yerleri.

Haber kaynakları otel ve uzak köy haberi ağırlıklı olduğu için duraklar elle seçilmiş listeden gelir; metin ve fotoğraf Wikipedia'dan,
Türkçe anlatım öteki haberlerle aynı yapay zekâ turundan geçer. Liste döner: hepsi bitmeden aynı yer gelmez.
"""
import hashlib, json, time, urllib.error, urllib.parse, urllib.request

KAYNAK = "Hayal Durağı"
GUNLUK, GUN = 6, 3  # günde altı yeni yer, son üç günün durakları akışta kalır

# Wikipedia'daki İngilizce madde adları. Ölçüt: aktarmasız ya da tek aktarmayla gidilir, herkesin hayalini kurabileceği bir yer.
DURAKLAR = """Rome|Kotor|Tokyo|Prague|Santorini|Sarajevo|Barcelona|Kyoto|Lake Bled|Tbilisi|Paris|Bali|Amalfi Coast|Budapest|Marrakesh|Lisbon|Ohrid|Vienna|Bangkok|Cinque Terre|Amsterdam|Dubrovnik|Seoul|Florence|Hallstatt|Baku|Porto|Maldives|Venice|Mostar
Seville|New York City|Interlaken|Belgrade|Phuket|Edinburgh|Santiago de Compostela|Kraków|Cairo|Lake Como|Copenhagen|Berat|Singapore|Salzburg|Mykonos|Petra|Granada|Bruges|Chiang Mai|Lucerne|Corfu|London|Samarkand|Annecy|Hong Kong|Tallinn|Madeira|Zanzibar|Colmar
Skopje|Munich|Hoi An|Nice|Plitvice Lakes National Park|Bologna|Stockholm|Crete|Osaka|Verona|Ljubljana|Tromsø|Sintra|Cape Town|Valletta|Rhodes|Naples|Riga|Kuala Lumpur|Madrid|Split, Croatia|Lofoten|Luang Prabang|Siena|Valencia|Gjirokastër|Reykjavík|Mauritius|Hvar|Thessaloniki|Ghent|Bukhara"""


def liste():
    ham = dict.fromkeys(a.strip() for a in DURAKLAR.replace("\n", "|").split("|"))
    return [a for a in ham if a]


def secim(gun_no):
    """O günün ve önceki iki günün durakları: [(ad, gün numarası)]."""
    l = liste()
    return [(l[(g * GUNLUK + i) % len(l)], g) for g in range(gun_no, gun_no - GUN, -1) for i in range(GUNLUK)]


def wikipedia(ad):
    q = urllib.parse.urlencode({"action": "query", "format": "json", "formatversion": 2, "redirects": 1, "titles": ad,
                                "prop": "extracts|pageimages", "explaintext": 1, "piprop": "thumbnail", "pithumbsize": 1920})
    r = urllib.request.Request(f"https://en.wikipedia.org/w/api.php?{q}", headers={"User-Agent": "ArslanLife/1.0 (feed)"})
    for deneme in (1, 2, 3):  # Wikipedia art arda istekte 429 verir
        time.sleep(deneme)
        try:
            with urllib.request.urlopen(r, timeout=20) as f:
                p = json.load(f)["query"]["pages"][0]
            break
        except urllib.error.HTTPError as h:
            if h.code != 429 or deneme == 3:
                raise
            time.sleep(10)
    return p.get("extract") or "", (p.get("thumbnail") or {}).get("source", "")


def kartlar(hazir, simdi_ms=None, getir=wikipedia):
    """Haber kartı biçiminde duraklar. `hazir`: daha önce anlatılmış kartlar (kimlik -> kart); onlar için Wikipedia'ya gidilmez."""
    simdi_ms = simdi_ms or int(time.time() * 1000)
    gun_ms = 86400000
    bugun = (simdi_ms + 3 * 3600000) // gun_ms  # Türkiye günü
    out = []
    n = len(liste())
    for ad, gun in secim(bugun):
        # Liste başa dönünce durak yeni kimlik alır; telefon "gördüm" diye gizlemez.
        kid = "news-hayal-" + hashlib.md5(f"{ad}|{gun * GUNLUK // n}".encode()).hexdigest()[:10]
        eski = hazir.get(kid)
        try:
            metin, resim = ("", eski.get("image", "")) if eski else getir(ad)
        except Exception as e:
            print(f"[WARN] Hayal durağı {ad}: {type(e).__name__} {e}")
            continue
        if not eski and (len(metin) < 400 or not resim):
            continue
        url = "https://en.wikipedia.org/wiki/" + urllib.parse.quote(ad.replace(" ", "_"))
        ozet = metin[:260].rsplit(" ", 1)[0]
        out.append({
            "id": kid, "category": "ilginc", "source": KAYNAK, "konu": "Seyahat", "isNews": True, "dil": "en",
            "title": ad, "summary": ozet, "deep": metin[:1200], "_rawBody": metin, "url": url, "image": resim,
            "publishedAt": min(simdi_ms, gun * gun_ms - 3 * 3600000 + 1), "sources": [KAYNAK], "sourceCount": 1,
            "parcalar": [], "olay": kid, "uyeler": [],
            "highlights": [], "why": None, "bothSides": None, "timeline": [], "tags": ["ilginc", "hayal"], "timeLabel": "Hayal durağı",
        })
    return out
