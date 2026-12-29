#!/usr/bin/env python3
"""Uçak bileti avı: takip edilen ülkeleri bedava arama haklarıyla tarar, sınırın altını bildirir.

Okur: bolumler/ortak__ucakAv (avlar ve izin takvimi), radar/ucak-av (önceki durum). Yazar: radar/ucak-av ve bildirim.
Kaynaklar (anahtarı olmayan atlanır): SERPAPI_KEY (takvim, doğrulama, sürpriz, iki ülke), HASDATA_KEY (takvim,
tek istekte bütün şehirler), FLIGHTPOWERS_KEY (RapidAPI anahtarı, takvim),
APIFY_TOKEN (takvim), TRAVELPAYOUTS_TOKEN (önbellek, aday bulur). SerpApi doğrulamadan haber verilmez.
Depo ve günlük herkese açık: ülke, tarih, fiyat yazdırılmaz; yalnız sayılar. --deneme sabit bir rotayla kaynakları sınar.
"""
import base64
import calendar
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone

import bildirim
import firestore_erisim as fe

TR = timezone(timedelta(hours=3))
KISI = 2
# Ayda bedava hak; YEDEK elle tetiklenen ya da yinelenen çalıştırmalar için ayrılır.
# Apify aramayla değil parayla sayar: 31 günlük bir takvim yaklaşık 0,13 dolar, ayda 5 dolar bedava.
HAK = {"serp": 250, "has": 66, "fp": 50, "apify": 34}
YEDEK = {"serp": 10, "has": 2, "fp": 4, "apify": 3}
ANAHTAR = {"serp": "SERPAPI_KEY", "has": "HASDATA_KEY", "fp": "FLIGHTPOWERS_KEY", "apify": "APIFY_TOKEN"}
FP_HOST = "google-flights-live-api.p.rapidapi.com"
GUNDE_KOSU = 12
EN_UZAK = 325
KALKIS_AD = {"IST": "İstanbul", "ESB": "Ankara"}
KALKIS_KOD = {"IST": ["IST", "SAW"], "ESB": ["ESB"]}
# ana: SerpApi takvimi tek havalimanı ya da ülke kimliği (takvim) alır, virgüllü liste almaz. hepsi: HasData ve doğrulama aynı istekte hepsine bakar.
ULKE = {
    "JP": {"ad": "Japonya", "ana": ["NRT", "HND", "KIX"], "takvim": "/m/03_3d", "hepsi": ["NRT", "HND", "KIX", "NGO", "FUK", "CTS"], "tp": ["TYO", "OSA"],
           "mevsim": [("03-01", "04-27"), ("05-07", "05-31"), ("10-01", "11-30")], "geceler": [10, 12, 14], "iyi": 35000, "hemen": 28000},
    "KR": {"ad": "Güney Kore", "ana": ["ICN"], "hepsi": ["ICN", "PUS"], "tp": ["SEL"],
           "mevsim": [("03-15", "06-10"), ("09-01", "11-15")], "geceler": [10, 12, 14], "iyi": 28000, "hemen": 22000},
    "CN": {"ad": "Çin", "ana": ["PEK", "PVG"], "hepsi": ["PEK", "PKX", "PVG", "CAN"], "tp": ["BJS", "SHA"],
           "mevsim": [("04-01", "05-31"), ("09-10", "10-31")], "geceler": [10, 12], "iyi": 28000, "hemen": 21000},
    "TH": {"ad": "Tayland", "ana": ["BKK"], "hepsi": ["BKK", "DMK", "HKT"], "tp": ["BKK"],
           "mevsim": [("01-05", "02-28"), ("11-01", "12-15")], "geceler": [10, 12], "iyi": 30000, "hemen": 23000},
    "VN": {"ad": "Vietnam", "ana": ["SGN", "HAN"], "hepsi": ["SGN", "HAN", "DAD"], "tp": ["SGN", "HAN"],
           "mevsim": [("02-01", "04-15"), ("10-15", "12-15")], "geceler": [10, 12], "iyi": 32000, "hemen": 25000},
    "ID": {"ad": "Endonezya (Bali)", "ana": ["DPS"], "hepsi": ["DPS", "CGK"], "tp": ["DPS"],
           "mevsim": [("05-01", "09-30")], "geceler": [10, 12, 14], "iyi": 38000, "hemen": 30000},
    "ES": {"ad": "İspanya", "ana": ["MAD", "BCN"], "hepsi": ["MAD", "BCN", "AGP", "SVQ"], "tp": ["MAD", "BCN"],
           "mevsim": [("04-01", "06-15"), ("09-10", "10-31")], "geceler": [5, 7], "iyi": 9000, "hemen": 6500},
    "IT": {"ad": "İtalya", "ana": ["FCO", "MXP"], "hepsi": ["FCO", "MXP", "VCE", "NAP"], "tp": ["ROM", "MIL"],
           "mevsim": [("04-01", "06-15"), ("09-10", "10-31")], "geceler": [5, 7], "iyi": 8000, "hemen": 6000},
}
SEHIR = {"NRT": "Tokyo", "HND": "Tokyo", "KIX": "Osaka", "NGO": "Nagoya", "FUK": "Fukuoka", "CTS": "Sapporo", "ICN": "Seul", "PUS": "Busan",
         "TYO": "Tokyo", "OSA": "Osaka", "SEL": "Seul"}
# Resmî ve dinî tatiller (herkese açık bilgi). İşyerinin izinden saydığı günler yalnız bulutta, takvim kaydında durur.
RESMI = ["2027-01-01", "2027-03-09", "2027-03-10", "2027-03-11", "2027-04-23", "2027-05-01", "2027-05-16", "2027-05-17",
         "2027-05-18", "2027-05-19", "2027-07-15", "2027-08-30", "2027-10-29"]
YARIM = ["2027-03-08", "2027-05-15", "2027-10-28"]
# Sürpriz fırsatta vize isteyen ülkeler anılmaz.
VIZELI = set("austria belgium bulgaria croatia cyprus czechia denmark estonia finland france germany greece hungary iceland italy latvia lithuania luxembourg malta netherlands norway poland portugal romania slovakia slovenia spain sweden switzerland ireland".split()) | {
    "czech republic", "united kingdom", "united states", "canada", "australia", "new zealand", "china", "india", "russia", "saudi arabia"}


def avlar_oku(kayitlar):
    """Kayıtlı avlar; hiç av yazılmamışsa Japonya ve Güney Kore. Silinen ya da durdurulan alınmaz."""
    l = [x for x in (kayitlar or []) if isinstance(x, dict) and x.get("tip") == "av"]
    if not l:
        l = [{"id": f"av-{k}", "ulke": k} for k in ("JP", "KR")]
    out = []
    for x in l:
        u = ULKE.get(x.get("ulke"))
        if not u or x.get("deleted") or x.get("durdu"):
            continue
        out.append({"id": str(x.get("id")), "ulke": x["ulke"], "ad": u["ad"],
                    "kalkis": [k for k in (x.get("kalkis") or ["IST", "ESB"]) if k in KALKIS_KOD] or ["IST"],
                    "geceler": sorted({int(g) for g in (x.get("geceler") or u["geceler"]) if 2 <= int(g) <= 30}) or u["geceler"],
                    "iyi": int(x.get("iyi") or u["iyi"]), "hemen": int(x.get("hemen") or u["hemen"]), "ivedi": int(x.get("ivedi") or 0)})
    return out


def takvim_oku(kayitlar):
    t = next((x for x in (kayitlar or []) if isinstance(x, dict) and x.get("tip") == "takvim" and not x.get("deleted")), {})
    return {"resmi": set(RESMI), "yarim": set(YARIM), "isyeri": {str(g) for g in (t.get("isyeri") or [])}}


def izin_hesapla(gidis, donus, takvim):
    """(izin günü, bunların kaçı işyerinin zaten izinden saydığı). Gidiş günü akşam yola çıkılır diye sayılmaz."""
    d, son, toplam, zorunlu = date.fromisoformat(gidis) + timedelta(days=1), date.fromisoformat(donus), 0.0, 0.0
    while d <= son:
        g = d.isoformat()
        if d.weekday() < 5 and g not in takvim["resmi"]:
            v = 0.5 if g in takvim["yarim"] else 1.0
            toplam += v
            zorunlu += v if g in takvim["isyeri"] else 0
        d += timedelta(days=1)
    return toplam, zorunlu


def pencereler(ulke, bugun, boy):
    """Güzel mevsimlerin, aranabilir ufuktaki en çok `boy` günlük parçaları: [(ilk gidiş, son gidiş)]."""
    ilk, son, l = bugun + timedelta(days=14), bugun + timedelta(days=EN_UZAK), []
    for yil in (bugun.year, bugun.year + 1):
        for a, b in ULKE[ulke]["mevsim"]:
            x, y = max(ilk, date.fromisoformat(f"{yil}-{a}")), min(son, date.fromisoformat(f"{yil}-{b}"))
            while x <= y:
                z = min(y, x + timedelta(days=boy - 1))
                l.append((x.isoformat(), z.isoformat()))
                x = z + timedelta(days=1)
    return l


def tatilli(a, b, takvim):
    d, son = date.fromisoformat(a), date.fromisoformat(b) + timedelta(days=14)
    while d <= son:
        if d.weekday() < 5 and d.isoformat() in takvim["resmi"]:
            return True
        d += timedelta(days=1)
    return False


def gorevler(kaynak, avlar, bugun, takvim):
    """Bir kaynağın yapabileceği takvim aramaları: (anahtar, ağırlık, av, parametreler)."""
    l = []
    for av in avlar:
        yakin = av.get("yakin", 1)
        if kaynak != "has":  # tek istek: bir kalkış, bir varış, bir gece sayısı, bir tarih penceresi
            u = ULKE[av["ulke"]]
            if kaynak == "serp":
                varislar, boy = [u["takvim"]] if "takvim" in u else u["ana"], 62
            else:  # FlightPowers şehir kodu alır ve en çok 61 gün bakar; Apify gün başına ücretli, 31 gün sorulur
                varislar, boy = (u["tp"], 61) if kaynak == "fp" else (u["ana"], 31)
            for k in av["kalkis"]:
                for v in varislar:
                    for n in av["geceler"]:
                        for a, b in pencereler(av["ulke"], bugun, boy):
                            w = (3 if k == "IST" else 1) * yakin * (1.2 if tatilli(a, b, takvim) else 1) / len(varislar)
                            l.append((f"{kaynak[0]}|{av['id']}|{k}|{v}|{n}|{a[:7]}", w, av, {"kalkis": KALKIS_KOD[k][0], "varis": v, "sehirler": ",".join(u["hepsi"]), "gece": n, "a": a, "b": b}))
        else:  # HasData: bir istek en çok 200 tarih çifti; gece aralığı x gün sayısı
            g = av["geceler"]
            alt, ust = g[0], g[-1]
            boy = max(7, 200 // (ust - alt + 1))
            for a, b in pencereler(av["ulke"], bugun, boy):
                w = yakin * (1.2 if tatilli(a, b, takvim) else 1)
                l.append((f"h|{av['id']}|{a}", w, av, {"kalkis": ",".join(c for k in av["kalkis"] for c in KALKIS_KOD[k]),
                                                      "varis": ",".join(ULKE[av["ulke"]]["hepsi"]), "gece": f"{alt},{ust}" if alt != ust else str(alt), "a": a, "b": b}))
    return l


def sirala(l, son, simdi):
    """Akıllı hız: en uzun süredir bakılmayan ve en ağır olan öne. Hiç bakılmamış olan en önde."""
    return sorted(l, key=lambda x: -x[1] * min(simdi - son.get(x[0], 0), 30 * 86400))


def hak_payi(kaynak, kullanim, an):
    """Bu koşuda harcanabilecek arama sayısı. Sağlayıcının ayı üyelik gününden başladığı için takvim ayına değil
    son 31 güne bakılır: o pencerede aylık hak aşılmaz, her güne eşit pay düşer."""
    hak, gunler = HAK[kaynak] - YEDEK[kaynak], [an.date() - timedelta(days=i) for i in range(31)]
    say = [((kullanim.get(g.strftime("%Y-%m")) or {}).get("gun") or {}).get(f"{g.day}", {}).get(kaynak, 0) for g in gunler]
    sira, gunluk = an.date().toordinal(), hak / 31
    bugunun = int(gunluk * (sira + 1)) - int(gunluk * sira)
    olmasi = -(-bugunun * min(GUNDE_KOSU, an.hour // 2 + 1) // GUNDE_KOSU)
    return max(0, min(hak - sum(say), olmasi - say[0]))


def harca(kaynak, kullanim, an):
    k = kullanim.setdefault(an.strftime("%Y-%m"), {})
    k[kaynak] = k.get(kaynak, 0) + 1
    g = k.setdefault("gun", {}).setdefault(f"{an.day}", {})
    g[kaynak] = g.get(kaynak, 0) + 1


def istek(url, basliklar=None, govde=None):
    ek = {"Content-Type": "application/json"} if govde is not None else {}
    req = urllib.request.Request(url, data=None if govde is None else json.dumps(govde).encode(), headers={"User-Agent": "ArslanLifeBot/1.0", **ek, **(basliklar or {})})
    with urllib.request.urlopen(req, timeout=90) as r:
        return json.loads(r.read().decode("utf-8"))


def serp(**p):
    return istek("https://serpapi.com/search.json?" + urllib.parse.urlencode({**p, "currency": "TRY", "hl": "tr", "gl": "tr", "api_key": os.environ["SERPAPI_KEY"]}))


def has(**p):
    return istek("https://api.hasdata.com/scrape/google/flights-calendar?" + urllib.parse.urlencode({**p, "currency": "TRY", "gl": "tr"}), {"x-api-key": os.environ["HASDATA_KEY"]})


def fp(**govde):
    return istek(f"https://{FP_HOST}/api/google_flights/cheapest_dates/v1", {"x-rapidapi-key": os.environ["FLIGHTPOWERS_KEY"], "x-rapidapi-host": FP_HOST}, govde)


def apify(**govde):
    """Kayıtlar listesi döner. maxTotalChargeUsd bir çağrının harcayabileceği parayı sınırlar."""
    return istek("https://api.apify.com/v2/acts/first-penguin~google-flights-scraper/run-sync-get-dataset-items?maxTotalChargeUsd=0.15&timeout=85",
                 {"Authorization": f"Bearer {os.environ['APIFY_TOKEN']}"}, govde)


def aday(gidis, donus, toplam, kalkis, varis, kaynak, **ek):
    return {"gidis": gidis, "donus": donus, "fiyat": int(round(float(toplam) / KISI)), "kalkis": kalkis, "varis": varis, "kaynak": kaynak, **ek}


def _sayi(n):
    b = bytearray()
    while n > 127:
        b.append(n & 127 | 128)
        n >>= 7
    return bytes(b + bytes([n]))


def _alan(no, v):
    """protobuf alanı: sayı ya da uzunluklu veri (yazı, iç ileti)."""
    if isinstance(v, int):
        return _sayi(no << 3) + _sayi(v)
    v = v.encode() if isinstance(v, str) else v
    return _sayi(no << 3 | 2) + _sayi(len(v)) + v


def tfs(yonler):
    """Google Flights adresindeki tfs değeri (belgesiz biçim; açık kaynak istemcilerden). Gidiş dönüş, ekonomi, KISI yetişkin.
    yonler: [(tarih, [kalkışlar], [varışlar], [(kalkış, tarih, varış, havayolu, sefer no)])]."""
    b = b""
    for tarih, nereden, nereye, ucuslar in yonler:
        y = _alan(2, tarih)
        for u in ucuslar:
            y += _alan(4, _alan(1, u[0]) + _alan(2, u[1]) + _alan(3, u[2]) + _alan(5, u[3]) + _alan(6, u[4]))
        y += b"".join(_alan(13, _alan(1, 1) + _alan(2, k)) for k in nereden)
        y += b"".join(_alan(14, _alan(1, 1) + _alan(2, k)) for k in nereye)
        b += _alan(3, y)
    b += _alan(8, 1) * KISI + _alan(9, 1) + _alan(19, 1)
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def bacaklar(ucus):
    """Bir yönün seferleri, tfs için. Bilgisi eksik sefer varsa boş (yanlış uçuş seçtirmektense arama açılır)."""
    l = []
    for f in ucus.get("flights") or []:
        k, v = f.get("departure_airport") or {}, f.get("arrival_airport") or {}
        no = str(f.get("flight_number") or "").split()
        if len(no) != 2 or not (k.get("id") and v.get("id") and k.get("time")):
            return []
        l.append([k["id"], str(k["time"])[:10], v["id"], no[0], no[1]])
    return l


def serp_takvim(p):
    j = serp(engine="google_flights_calendar", departure_id=p["kalkis"], arrival_id=p["varis"], round_trip_days=p["gece"],
             date_range_start=p["a"], date_range_end=p["b"], adults=KISI, stops=2)
    varis = p["sehirler"] if p["varis"].startswith("/") else p["varis"]  # ülke araması hangi şehir olduğunu söylemez
    return [aday(x["outbound_date"], x["return_date"], x["price"], p["kalkis"], varis, "takvim")
            for x in j.get("prices") or [] if x.get("price") and x.get("return_date")]


def has_takvim(p):
    j = has(departureId=p["kalkis"], arrivalId=p["varis"], outboundDate=f"{p['a']},{p['b']}", tripLength=p["gece"], adults=KISI)
    return [aday(x["outboundDate"], x["returnDate"], x["price"], p["kalkis"], p["varis"], "takvim")
            for x in j.get("calendar") or [] if x.get("price") and x.get("returnDate")]


def fp_takvim(p):
    j = fp(from_airport=p["kalkis"], to_airport=p["varis"], departure_date_from=p["a"], departure_date_to=p["b"], nights=p["gece"], adults=KISI, currency="TRY")
    return [aday(x["departure_date"], x["return_date"], x["price"], p["kalkis"], p["varis"], "takvim")
            for x in j.get("dates") or [] if x.get("price") and x.get("return_date")]


def apify_takvim(p):
    gun = (date.fromisoformat(p["b"]) - date.fromisoformat(p["a"])).days + 1
    # Tek kişi sorulur: fiyatın kişi başı mı toplam mı olduğu böylece belli.
    l = apify(mode="calendar", calendar={"origin": p["kalkis"], "destination": p["varis"], "dateFrom": p["a"], "days": gun, "stayNights": p["gece"]},
              adults=1, currency="TRY")
    return [aday(x["departureDate"], (date.fromisoformat(x["departureDate"]) + timedelta(days=p["gece"])).isoformat(), x["lowestPrice"] * KISI,
                 p["kalkis"], p["varis"], "takvim") for x in l if x.get("type") == "calendar" and x.get("lowestPrice")]


def tp_adaylar(av, bugun):
    """Başkalarının son aramalarından kalan fiyatlar (kişi başı). Hak yemez; boş dönebilir."""
    out, token = [], os.environ.get("TRAVELPAYOUTS_TOKEN", "")
    aylar = sorted({a[:7] for a, _ in pencereler(av["ulke"], bugun, 31)})[:8]
    for k in av["kalkis"]:
        for v in ULKE[av["ulke"]]["tp"]:
            for ay in aylar:
                j = istek("https://api.travelpayouts.com/aviasales/v3/prices_for_dates?" + urllib.parse.urlencode(
                    {"origin": k, "destination": v, "departure_at": ay, "one_way": "false", "currency": "try", "sorting": "price", "limit": 30}), {"X-Access-Token": token})
                for x in j.get("data") or []:
                    g, d = str(x.get("departure_at", ""))[:10], str(x.get("return_at", ""))[:10]
                    if not (g and d and x.get("price")) or max(x.get("transfers", 0), x.get("return_transfers", 0)) > 1:
                        continue
                    if av["geceler"][0] <= (date.fromisoformat(d) - date.fromisoformat(g)).days <= av["geceler"][-1] + 1 and mevsimde(av["ulke"], g):
                        out.append(aday(g, d, x["price"] * KISI, k, v, "önbellek"))
    return out


def mevsimde(ulke, gun):
    return any(a <= gun[5:] <= b for a, b in ULKE[ulke]["mevsim"])


def bagaj_sozu(ucus):
    s = " ".join(str(e) for e in (ucus.get("extensions") or []) + [e for f in ucus.get("flights") or [] for e in f.get("extensions") or []]).lower()
    if "bagaj" in s or "baggage" in s:
        return "bagaj ücretli görünüyor" if ("ücret" in s or "fee" in s) else "bagaj bilgisine bak"
    return "23 kg bagajı satın alırken kontrol et"


def dogrula(av, x):
    """Seçilen tarihin gerçek uçuşu: en çok 1 aktarma, tek yön en çok 24 saat. Yoksa None."""
    hepsi = ULKE[av["ulke"]]["hepsi"]
    varis = x["varis"] if x["varis"] in hepsi else ",".join(hepsi)  # liste ve şehir kodu yerine bütün havalimanları
    kodlar = set(x["kalkis"].split(","))
    kalkis = ",".join(c for k in av["kalkis"] for c in KALKIS_KOD[k] if len(kodlar) > 1 or kodlar & set(KALKIS_KOD[k])) or x["kalkis"]
    j = serp(engine="google_flights", departure_id=kalkis, arrival_id=varis, outbound_date=x["gidis"], return_date=x["donus"],
             type=1, adults=KISI, stops=2, max_duration=1440)
    l = [u for u in (j.get("best_flights") or []) + (j.get("other_flights") or []) if u.get("price") and len(u.get("layovers") or []) <= 1]
    if not l:
        return None
    u = min(l, key=lambda z: z["price"])
    ayak = u.get("flights") or [{}]
    ilk, son = ayak[0].get("departure_airport", {}).get("id", ""), ayak[-1].get("arrival_airport", {}).get("id", "")
    return {**x, "gidisUcus": bacaklar(u), "donusUcus": [], "jeton": u.get("departure_token", ""), "sorgu": [kalkis, varis],
            "fiyat": int(round(u["price"] / KISI)), "kalkis": ilk or x["kalkis"], "varis": son or x["varis"], "kaynak": "doğrulandı",
            "havayolu": ayak[0].get("airline", ""), "aktarma": len(u.get("layovers") or []), "sure": u.get("total_duration", 0),
            "bagaj": bagaj_sozu(u)}


def donus_sec(x):
    """Seçilen gidişin en ucuz uygun dönüşü. Bulunursa fiyat ve seferler kesinleşir, bağlantı satın alma ekranına gider."""
    kalkis, varis = x["sorgu"]
    j = serp(engine="google_flights", departure_id=kalkis, arrival_id=varis, outbound_date=x["gidis"], return_date=x["donus"],
             type=1, adults=KISI, stops=2, max_duration=1440, departure_token=x["jeton"])
    l = [u for u in (j.get("best_flights") or []) + (j.get("other_flights") or []) if u.get("price") and len(u.get("layovers") or []) <= 1 and bacaklar(u)]
    if not l:
        return {}
    u = min(l, key=lambda z: z["price"])
    return {"donusUcus": bacaklar(u), "fiyat": int(round(u["price"] / KISI))}


def baglanti(x):
    """İki yönün seferleri belliyse o uçuşların seçili olduğu satın alma sayfası, değilse tarihleri dolu arama."""
    g, d = x.get("gidisUcus") or [], x.get("donusUcus") or []
    nereden = [c for k in x["kalkis"].split(",") for c in (KALKIS_KOD["IST"] if k in KALKIS_KOD["IST"] else [k])]
    nereden, nereye = list(dict.fromkeys(nereden)), x["varis"].split(",")
    sayfa = "booking" if g and d else "search"
    if sayfa == "booking":
        yonler = [(x["gidis"], [g[0][0]], [g[-1][2]], g), (x["donus"], [d[0][0]], [d[-1][2]], d)]
    else:
        yonler = [(x["gidis"], nereden, nereye, []), (x["donus"], nereye, nereden, [])]
    return f"https://www.google.com/travel/flights/{sayfa}?" + urllib.parse.urlencode({"tfs": tfs(yonler), "curr": "TRY", "hl": "tr", "gl": "tr"})


def yer(kod):
    return SEHIR.get(kod.split(",")[0], kod.split(",")[0]) if "," not in kod else ""


def birlestir_teklif(eski, yeni, bugun, simdi):
    """Aynı tarih ve kalkış için: doğrulanan fiyat bir gün boyunca geçer, yoksa en son bakılan. 3 günden eski ve geçmiş teklif düşer."""
    m = {}
    for x in (eski or []) + yeni:
        if x["gidis"] <= bugun.isoformat() or simdi - x.get("t", 0) > 3 * 86400:
            continue
        k = (x["gidis"], x["donus"], x["kalkis"][:3])
        o = m.get(k)
        if o and x["kaynak"] != "doğrulandı":
            if o["kaynak"] == "doğrulandı" and x["t"] - o["t"] < 86400:
                continue
            if x["t"] == o["t"] and x["fiyat"] >= o["fiyat"]:
                continue
        m[k] = x
    return sorted(m.values(), key=lambda x: x["fiyat"])[:12]


def yeni_haber(bildirilen, anahtar, fiyat, simdi):
    o = bildirilen.get(anahtar)
    return not o or fiyat <= o["f"] * 0.95 or simdi - o["t"] > 3 * 86400


def tl(x):
    return f"{x:,.0f}".replace(",", ".") + " TL"


def gun_soz(g):
    d = date.fromisoformat(g)
    return f"{d.day} {['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][d.month - 1]}"


def haber(av, x, takvim, bildirilen, simdi):
    """Doğrulanmış teklif sınırın altındaysa bildirim. 'Hemen al' gece sessizliğini de geçer."""
    seviye = "hemen" if x["fiyat"] <= av["hemen"] else "iyi" if x["fiyat"] <= av["iyi"] else ""
    k = f"{av['id']}|{x['gidis']}|{x['donus']}|{seviye}"
    if not seviye or not yeni_haber(bildirilen, k, x["fiyat"], simdi):
        return False
    izin, zorunlu = izin_hesapla(x["gidis"], x["donus"], takvim)
    say = lambda v: f"{v:g}".replace(".", ",")
    metin = (f"{yer(x['varis']) or av['ad']}, {gun_soz(x['gidis'])} - {gun_soz(x['donus'])}. Kişi başı {tl(x['fiyat'])}, 2 kişi {tl(x['fiyat'] * KISI)}. "
             f"{x.get('aktarma', 0)} aktarma, {x.get('bagaj', '')}. İzin: {say(izin)} gün{f' ({say(zorunlu)} zaten zorunlu)' if zorunlu else ''}.")
    baslik = f"{'🔥 Hemen al' if seviye == 'hemen' else '✈️ İyi fiyat'}: {av['ad']} {tl(x['fiyat'])}"
    bildirim.yolla("herkes", baslik, metin, adres="?open=seyahat&tab=av", kimlik=f"ucak-{av['id']}-{x['gidis']}", oncelik=5 if seviye == "hemen" else 4, acil=seviye == "hemen")
    bildirilen[k] = {"f": x["fiyat"], "t": int(simdi)}
    return True


def surpriz(avlar, durum, an):
    """Günde bir: İstanbul'dan olağandışı ucuz, vizesiz yerler."""
    j = serp(engine="google_flights_deals", departure_id="IST", adults=1)
    bizim = {ULKE[a["ulke"]]["ad"] for a in avlar}
    l = []
    for x in j.get("deals") or []:
        u = str(x.get("country", ""))
        if x.get("discount_percentage", 0) >= 40 and x.get("price") and u.lower() not in VIZELI and u not in bizim and x.get("stops", 0) <= 1:
            l.append({"ad": x.get("name", ""), "ulke": u, "fiyat": int(x["price"]), "indirim": int(x["discount_percentage"]),
                      "gidis": x.get("outbound_date", ""), "donus": x.get("return_date", ""), "url": x.get("flight_link", "")})
    l = sorted(l, key=lambda x: -x["indirim"])[:5]
    if l and yeni_haber(durum["bildirilen"], f"surpriz|{l[0]['ad']}", l[0]["fiyat"], time.time()):
        bildirim.yolla("herkes", f"🎁 Sürpriz fırsat: {l[0]['ad']}", f"Gidiş dönüş kişi başı {tl(l[0]['fiyat'])}, alışılandan %{l[0]['indirim']} ucuz.", adres="?open=seyahat&tab=av", kimlik="ucak-surpriz")
        durum["bildirilen"][f"surpriz|{l[0]['ad']}"] = {"f": l[0]["fiyat"], "t": int(time.time())}
    durum["surpriz"], durum["surprizGun"] = l, an.strftime("%Y-%m-%d")


def iki_ulke(avlar, durum, an):
    """Haftada bir: ilk ülkeye gidip ikincisinden dönmek (tek bilet, çok şehirli)."""
    if len(avlar) < 2:
        return False
    a, b = sorted(avlar, key=lambda x: x["ulke"], reverse=True)[:2]  # KR gidiş, JP dönüş
    t = next((x for x in (durum["avlar"].get(a["id"]) or {}).get("teklif") or []), None)
    if not t or a["geceler"][0] < 8:
        return False
    j = serp(engine="google_flights", type=3, adults=KISI, stops=2, multi_city_json=json.dumps([
        {"departure_id": "IST,SAW", "arrival_id": ",".join(ULKE[a["ulke"]]["ana"]), "date": t["gidis"]},
        {"departure_id": ",".join(ULKE[b["ulke"]]["ana"]), "arrival_id": "IST,SAW", "date": t["donus"]}]))
    l = [u["price"] for u in (j.get("best_flights") or []) + (j.get("other_flights") or []) if u.get("price") and len(u.get("layovers") or []) <= 1]
    durum["ikiGun"] = an.strftime("%G-%V")
    if l:
        durum["iki"] = {"gidisUlke": a["ad"], "donusUlke": b["ad"], "gidis": t["gidis"], "donus": t["donus"], "fiyat": int(round(min(l) / KISI)),
                        "url": (j.get("search_metadata") or {}).get("google_flights_url", "")}
    return True


def kos(kayitlar, durum, an):
    """Bir tarama turu. durum yerinde güncellenir; kullanılan arama sayıları döner."""
    simdi, bugun = an.timestamp(), an.date()
    avlar, takvim = avlar_oku(kayitlar), takvim_oku(kayitlar)
    for k, v in (("kullanim", {}), ("son", {}), ("avlar", {}), ("bildirilen", {})):
        durum.setdefault(k, v)
    pay = {k: hak_payi(k, durum["kullanim"], an) if os.environ.get(ANAHTAR[k]) else 0 for k in HAK}
    sayac = {"takvim": 0, "dogrulama": 0, "hata": 0}
    for av in avlar:
        t = (durum["avlar"].get(av["id"]) or {}).get("teklif") or []
        # Sınıra yaklaşan ya da kampanya e-postası gelen av daha sık taranır.
        av["yakin"] = 3 if (t and t[0]["fiyat"] <= av["iyi"] * 1.1) or simdi - av["ivedi"] / 1000 < 86400 else 1
    bulunan = {av["id"]: [] for av in avlar}

    def dene(kaynak, is_, etiket):
        harca(kaynak, durum["kullanim"], an)
        pay[kaynak] -= 1
        try:
            r = is_()
            sayac[etiket] += 1
            return r
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError) as e:
            sayac["hata"] += 1
            kod = getattr(e, "code", "")
            print("Arama olmadı:", kaynak, type(e).__name__, kod)
            # 400 o isteğe özgüdür: sıradaki aramalar denenir. Diğer hatalarda (anahtar, hak) bu kaynak bırakılır.
            return [] if kod in (400, 422) and etiket == "takvim" else None

    if pay["serp"] > 0 and durum.get("surprizGun") != an.strftime("%Y-%m-%d") and an.hour >= 9:
        dene("serp", lambda: surpriz(avlar, durum, an), "takvim")
    if pay["serp"] > 0 and durum.get("ikiGun") != an.strftime("%G-%V") and an.hour >= 11:
        harca("serp", durum["kullanim"], an)
        try:
            if iki_ulke(avlar, durum, an):
                pay["serp"] -= 1
            else:
                k = durum["kullanim"][an.strftime("%Y-%m")]
                k["serp"] -= 1
                k["gun"][f"{an.day}"]["serp"] -= 1
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError) as e:
            sayac["hata"] += 1
            print("İki ülke araması olmadı:", type(e).__name__)
    # Doğrulamaya iki hak ayrılır (gidiş ve dönüş).
    for kaynak, cek, ayir in (("has", has_takvim, 0), ("fp", fp_takvim, 0), ("apify", apify_takvim, 0), ("serp", serp_takvim, 2)):
        for anahtar, _, av, p in sirala(gorevler(kaynak, avlar, bugun, takvim), durum["son"], simdi):
            if pay[kaynak] <= ayir:
                break
            durum["son"][anahtar] = int(simdi)
            r = dene(kaynak, lambda: cek(p), "takvim")
            if r is None:
                break
            bulunan[av["id"]] += r
    if os.environ.get("TRAVELPAYOUTS_TOKEN"):
        for av in avlar:
            try:
                bulunan[av["id"]] += tp_adaylar(av, bugun)
            except (urllib.error.URLError, TimeoutError, ValueError, KeyError) as e:
                print("Önbellek okunamadı:", type(e).__name__)
    for av in avlar:
        d = durum["avlar"].setdefault(av["id"], {})
        yeni = [{**x, "t": int(simdi)} for x in bulunan[av["id"]]]
        d["teklif"] = birlestir_teklif(d.get("teklif"), yeni, bugun, simdi)
        for i, x in enumerate(d["teklif"]):
            # Sınırın altındakiler; bir de günde bir kez en ucuz teklif (ekrandaki bağlantı doğrudan o uçuşa gitsin).
            vitrin = i == 0 and simdi - durum["son"].get(f"v|{av['id']}", 0) > 20 * 3600
            if not (x["fiyat"] <= av["iyi"] or vitrin) or pay["serp"] < 2:
                break
            if x["kaynak"] == "doğrulandı" and simdi - x["t"] < 6 * 3600:
                continue
            anahtar = f"d|{av['id']}|{x['gidis']}|{x['donus']}"
            if simdi - durum["son"].get(anahtar, 0) < 12 * 3600:
                continue
            durum["son"][anahtar] = durum["son"][f"v|{av['id']}"] = int(simdi)
            y = dene("serp", lambda: dogrula(av, x) or {}, "dogrulama")
            if y is None:
                break
            if not y:  # koşullara uyan uçuş yok
                d["teklif"] = [z for z in d["teklif"] if z is not x]
            else:
                y["t"] = int(simdi)
                if y["jeton"] and y["gidisUcus"]:
                    y.update(dene("serp", lambda: donus_sec(y), "dogrulama") or {})
                y.pop("jeton"), y.pop("sorgu")
                y["url"] = baglanti(y)
                d["teklif"] = sorted([y if z is x else z for z in d["teklif"]], key=lambda z: z["fiyat"])
                haber(av, y, takvim, durum["bildirilen"], simdi)
            break
        for x in d["teklif"]:
            x["url"] = baglanti(x)
            x["izin"], x["zorunlu"] = izin_hesapla(x["gidis"], x["donus"], takvim)
            x["sehir"] = yer(x["varis"])
        if yeni:  # günün en düşüğü, grafik için
            g, f = bugun.isoformat(), min(y["fiyat"] for y in yeni)
            seri = d.get("seri") or []
            if seri and seri[-1]["g"] == g:
                seri[-1]["f"] = min(seri[-1]["f"], f)
            else:
                seri.append({"g": g, "f": f})
            d["seri"] = seri[-120:]
        d.update(ad=av["ad"], iyi=av["iyi"], hemen=av["hemen"])
    durum["son"] = {k: v for k, v in durum["son"].items() if simdi - v < 40 * 86400}
    durum["bildirilen"] = {k: v for k, v in durum["bildirilen"].items() if simdi - v["t"] < 30 * 86400}
    durum["kullanim"] = {k: v for k, v in durum["kullanim"].items() if k >= (bugun.replace(day=1) - timedelta(days=40)).strftime("%Y-%m")}
    durum["kaynak"] = {**{k: bool(os.environ.get(v)) for k, v in ANAHTAR.items()}, "tp": bool(os.environ.get("TRAVELPAYOUTS_TOKEN"))}
    return sayac


def deneme():
    """Sabit ve herkese açık bir rotayla her kaynağın ne döndürdüğünü yazar. Kaynak başına birkaç arama harcar."""
    a = (datetime.now(TR).date() + timedelta(days=150)).isoformat()
    b = (date.fromisoformat(a) + timedelta(days=20)).isoformat()
    ort = {"engine": "google_flights_calendar", "date_range_start": a, "date_range_end": b, "round_trip_days": 10, "stops": 2}
    isler = []
    if os.environ.get("SERPAPI_KEY"):
        for ad, ek in (("tek havalimanı, 1 kişi", {"departure_id": "IST", "arrival_id": "NRT", "adults": 1}),
                       ("tek havalimanı, 2 kişi", {"departure_id": "IST", "arrival_id": "NRT", "adults": 2}),
                       ("virgüllü", {"departure_id": "IST,ESB", "arrival_id": "NRT,HND,KIX", "adults": 2}),
                       ("ülke kimliği", {"departure_id": "IST", "arrival_id": "/m/03_3d", "adults": 2})):
            isler.append(("SerpApi takvim, " + ad, lambda ek=ek: serp(**ort, **ek)))
    if os.environ.get("HASDATA_KEY"):
        isler.append(("HasData takvim", lambda: has(departureId="IST,SAW,ESB", arrivalId="NRT,HND,KIX", outboundDate=f"{a},{b}", tripLength="10,14", adults=2)))
    if os.environ.get("FLIGHTPOWERS_KEY"):
        isler.append(("FlightPowers, 2 kişi", lambda: fp(from_airport="IST", to_airport="TYO", departure_date_from=a, departure_date_to=b, nights=10, adults=2, currency="TRY")))
    if os.environ.get("APIFY_TOKEN"):
        isler.append(("Apify, 1 kişi, 3 gün", lambda: apify(mode="calendar", calendar={"origin": "IST", "destination": "NRT", "dateFrom": a, "days": 3, "stayNights": 10}, adults=1, currency="TRY")))
    for k, v in (*ANAHTAR.items(), ("tp", "TRAVELPAYOUTS_TOKEN")):
        if not os.environ.get(v):
            print(f"{v} boş: bu kaynak denenmedi.")
    if os.environ.get("TRAVELPAYOUTS_TOKEN"):
        isler.append(("Travelpayouts", lambda: istek("https://api.travelpayouts.com/aviasales/v3/prices_for_dates?origin=IST&destination=TYO&one_way=false&currency=try&limit=5", {"X-Access-Token": os.environ["TRAVELPAYOUTS_TOKEN"]})))
    if not isler:
        print("Hiç anahtar yok: GitHub Secrets'a SERPAPI_KEY, HASDATA_KEY, FLIGHTPOWERS_KEY, APIFY_TOKEN ya da TRAVELPAYOUTS_TOKEN ekle.")
    for ad, is_ in isler:
        try:
            j = is_()
            l = j if isinstance(j, list) else j.get("prices") or j.get("calendar") or j.get("data") or j.get("dates") or []
            j = {} if isinstance(j, list) else j
            print(f"{ad}: {len(l)} kayıt. Alanlar: {sorted(j)}. İlk: {json.dumps(l[:2])[:400]} {str(j.get('error', ''))[:200]}")
        except urllib.error.HTTPError as e:
            print(f"{ad}: HTTP {e.code} {e.read()[:300]!r}")
        except Exception as e:
            print(f"{ad}: {type(e).__name__}")


def main():
    if "--deneme" in sys.argv:
        return deneme()
    if not any(os.environ.get(k) for k in (*ANAHTAR.values(), "TRAVELPAYOUTS_TOKEN")):
        print("Arama anahtarı yok, tarama yapılmadı.")
        return
    oda = fe.oda_kodu()
    kayitlar = fe.ortak_alan(oda, "ucakAv") or []
    durum = fe.belge_coz(fe.belge_oku(f"rooms/{oda}/radar/ucak-av"))
    try:
        sayac = kos(kayitlar, durum, datetime.now(TR))
    finally:  # yarıda kalsa da harcanan hak kayda geçsin
        durum["t"] = int(time.time() * 1000)
        fe.belge_yaz(f"rooms/{oda}/radar/ucak-av", durum)
    print(f"Takvim araması {sayac['takvim']}, doğrulama {sayac['dogrulama']}, olmayan {sayac['hata']}.")


if __name__ == "__main__":
    main()
