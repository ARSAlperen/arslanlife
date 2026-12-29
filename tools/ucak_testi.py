"""Uçak avı testi: sahte kaynaklarla izin hesabı, hak bölüşümü, doğrulama, bildirim ve sessizlik."""
import os
import sys
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "scripts"))
import bildirim
import ucak_avi as u

HATA = []


def ok(c, m):
    print(("OK   " if c else "FAIL ") + m)
    if not c:
        HATA.append(m)


AN = datetime(2027, 1, 10, 14, tzinfo=u.TR)
tk = u.takvim_oku([{"tip": "takvim", "isyeri": ["2027-05-20", "2027-05-21"]}])
ok(u.izin_hesapla("2027-05-14", "2027-05-24", tk) == (3.0, 2.0), "14-24 Mayıs 3 izin günü, 2'si zorunlu")
ok(u.izin_hesapla("2027-10-22", "2027-11-01", tk)[0] == 4.5, "yarım gün yarım sayılır")
ok([a["ulke"] for a in u.avlar_oku([])] == ["JP", "KR"], "kayıt yoksa Japonya ve Kore")
ok(u.avlar_oku([{"tip": "av", "id": "a", "ulke": "JP", "deleted": True}]) == [], "silinen av geri gelmez")
ok(all(u.mevsimde("JP", a) and u.mevsimde("JP", b) for a, b in u.pencereler("JP", AN.date(), 62)), "pencereler mevsim içinde")

ok(u.hak_payi("serp", {}, datetime(2027, 1, 31, 23, tzinfo=u.TR)) <= 8, "ay sonunda kalan hak bir günde yakılmaz")
cok = {"2026-12": {"gun": {"29": {"serp": 240}}}}
ok(u.hak_payi("serp", cok, datetime(2027, 1, 5, 23, tzinfo=u.TR)) == 0, "yeni takvim ayı, 31 gün dolmadan harcanan hakkı sıfırlamaz")
jp = u.gorevler("serp", u.avlar_oku([]), AN.date(), u.takvim_oku([]))
ok({g[3]["varis"] for g in jp if g[2]["ulke"] == "JP"} == {"/m/03_3d"}, "Japonya takvimi ülke kimliğiyle aranır")

# Bir ay boyunca iki saatte bir koşuda aylık hak aşılmaz ve büyük kısmı kullanılır.
k = {}
for gun in range(1, 32):
    for saat in range(1, 24, 2):
        an = datetime(2027, 1, gun, saat, tzinfo=u.TR)
        for kaynak in u.HAK:
            for _ in range(u.hak_payi(kaynak, k, an)):
                u.harca(kaynak, k, an)
ok(all(u.HAK[x] - u.YEDEK[x] - 3 <= k["2027-01"][x] <= u.HAK[x] - u.YEDEK[x] for x in u.HAK), f"aylık hak: {k['2027-01']['serp']} ve {k['2027-01']['has']}")

GONDERILEN, ARAMA = [], []
bildirim.yolla = lambda *a, **kw: GONDERILEN.append((a, kw))


def sahte_serp(**p):
    ARAMA.append(p["engine"])
    if p["engine"] == "google_flights_calendar":
        return {"prices": [{"outbound_date": p["date_range_start"], "return_date": "2027-12-01", "price": 50000}]}
    if p["engine"] == "google_flights_deals":
        return {"deals": [{"name": "Tiflis", "country": "Georgia", "price": 3000, "discount_percentage": 50, "stops": 0},
                          {"name": "Paris", "country": "France", "price": 2000, "discount_percentage": 70}]}
    if p.get("departure_token"):
        return {"best_flights": [{"price": 53000, "layovers": [], "flights": [{"flight_number": "NH 2", "departure_airport": {"id": "NRT", "time": "2027-03-11 10:00"}, "arrival_airport": {"id": "IST"}}]}]}
    return {"best_flights": [{"price": 52000, "layovers": [{}], "total_duration": 900, "departure_token": "j", "flights": [{"airline": "X", "flight_number": "NH 1", "departure_airport": {"id": "IST", "time": "2027-03-01 01:00"}, "arrival_airport": {"id": "NRT"}}]}]}


u.serp = sahte_serp
u.has = lambda **p: {"calendar": [{"outboundDate": "2027-05-14", "returnDate": "2027-05-24", "price": 54000}]}
G = []
u.fp = lambda **p: G.append(("fp", p)) or {"dates": [{"departure_date": "2027-03-20", "return_date": "2027-03-30", "price": 90000}, {"departure_date": "2027-03-21", "price": None}]}
u.apify = lambda **p: G.append(("apify", p)) or [{"type": "summary"}, {"type": "calendar", "departureDate": "2027-03-22", "lowestPrice": 47000}]
ok(u.fp_takvim({"kalkis": "IST", "varis": "TYO", "gece": 10, "a": "2027-03-01", "b": "2027-04-27"})[0]["fiyat"] == 45000, "FlightPowers fiyatı iki kişinin toplamı")
x = u.apify_takvim({"kalkis": "IST", "varis": "NRT", "gece": 10, "a": "2027-03-01", "b": "2027-03-31"})
ok(x == [{**x[0], "fiyat": 47000, "donus": "2027-04-01"}] and G[-1][1]["calendar"]["days"] == 31, "Apify tek kişi fiyatı ve dönüş günü")
os.environ.update(SERPAPI_KEY="x", HASDATA_KEY="x", FLIGHTPOWERS_KEY="x", APIFY_TOKEN="x")
os.environ.pop("TRAVELPAYOUTS_TOKEN", None)
durum = {}
u.kos([], durum, AN)
av = [a for a in GONDERILEN if a[0][1].startswith("🔥")]
ok(av and av[0][1]["acil"] is True and "26.500 TL" in av[0][0][1], "hemen al bildirimi gece de gider, fiyat kişi başı")
ok(any("Tiflis" in a[0][1] for a in GONDERILEN) and not any("Paris" in a[0][1] for a in GONDERILEN), "sürpriz yalnız vizesiz yer")
ok(any(t["kaynak"] == "doğrulandı" for t in durum["avlar"]["av-JP"]["teklif"]) and durum["avlar"]["av-JP"]["seri"], "teklif doğrulandı, grafik verisi yazıldı")
t = next(t for t in durum["avlar"]["av-JP"]["teklif"] if t["kaynak"] == "doğrulandı")
ok("/flights/booking?tfs=" in t["url"] and "jeton" not in t, "iki yön belliyse bağlantı satın alma sayfası")
ok("/flights/search?tfs=" in u.baglanti({"gidis": "2027-03-01", "donus": "2027-03-11", "kalkis": "IST", "varis": "NRT,HND"}), "seferi belli olmayan teklif arama açar")
n = len(GONDERILEN)
u.kos([], durum, AN.replace(hour=16))
ok(len(GONDERILEN) == n, "aynı fiyat ikinci kez bildirilmez")

GONDERILEN.clear()
u.serp = lambda **p: {"best_flights": []} if p["engine"] == "google_flights" and p["type"] == 1 else sahte_serp(**p)
d2 = {"surprizGun": "2027-01-10", "ikiGun": "2027-01"}
u.kos([], d2, AN)
ok(not GONDERILEN, "koşula uyan uçuş yoksa haber yok")


def bozuk(**p):
    raise ValueError("bozuk")


u.serp = u.has = bozuk
d3 = {}
u.kos([], d3, AN)
ok(d3["kullanim"]["2027-01"]["serp"] >= 1, "hata veren arama da haktan düşer ve tur biter")
print(f"{len(HATA)} hata")
sys.exit(1 if HATA else 0)
