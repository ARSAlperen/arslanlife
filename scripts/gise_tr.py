#!/usr/bin/env python3
"""Gişe aramasının Türkiye listesi: Ankara dışında ne var? Yazar: data/gise-tr.json. Telefon bu dosyayı yalnız arama yapılınca indirir.

Biletix'in açık listesi (ad, gün, şehir, salon) ile Bilet Takvimi'nin site haritası (bütün bilet sitelerinin geceleri; ad ve gün adresinde yazar) birleşir.
Satır: [ad, an, şehir, salon, adres, dolu]. Adres kısadır: "x…" Biletix kimliği, "/…" Bilet Takvimi yolu. Bilinmeyen alan boştur, tahmin yazılmaz.
"""
import json
import os
import re
import time
from datetime import timedelta

from gise import BT, BUGUN, BX, SIMDI, ayni_ad, gecerli
from gise_site import AYLAR, al, an_oku, bag, duz, istenmez, ld, metin, paralel

YOL = os.path.join("data", "gise-tr.json")
AYRINTI = 60  # her taramada açılan sayfa: ad, saat ve salon zamanla tamamlanır, siteye yüklenilmez
SEHIR = {"istanbul": "İstanbul", "izmir": "İzmir", "eskisehir": "Eskişehir", "mugla": "Muğla", "balikesir": "Balıkesir", "aydin": "Aydın", "canakkale": "Çanakkale", "diyarbakir": "Diyarbakır", "tekirdag": "Tekirdağ", "sanliurfa": "Şanlıurfa", "kahramanmaras": "Kahramanmaraş", "elazig": "Elazığ",
         "nevsehir": "Nevşehir", "nigde": "Niğde", "usak": "Uşak", "kutahya": "Kütahya", "duzce": "Düzce", "corum": "Çorum", "cankiri": "Çankırı", "agri": "Ağrı", "mus": "Muş", "igdir": "Iğdır", "kirklareli": "Kırklareli", "kirsehir": "Kırşehir", "kirikkale": "Kırıkkale", "gumushane": "Gümüşhane",
         "bingol": "Bingöl", "adiyaman": "Adıyaman", "karabuk": "Karabük", "zonguldak": "Zonguldak", "bartin": "Bartın", "sirnak": "Şırnak", "kibris": "Kıbrıs"}


def buyuk(s):
    return " ".join(k[:1].upper() + k[1:] for k in s.split())


def sehir_adi(slug):
    return "" if slug == "seans" else SEHIR.get(slug) or buyuk(slug.replace("-", " "))


def biletix():
    try:
        l = json.loads(al(bag(f"{BX}/solr/tr/select/", start=0, rows=6000, q="*:*", fq=["type:event"], wt="json", sort="start asc", fl="id,name,venue,city,start,status,category"), sure=60))["response"]["docs"]
    except (ValueError, KeyError):
        return []
    ilk = lambda x, k: metin((x.get(k) or [""])[0], 90)
    return [[ilk(x, "name"), an_oku(x.get("start")), ilk(x, "city"), ilk(x, "venue"), f"x{x['id']}", int(x.get("status") == "s02_soldout")] for x in l if x.get("category") in ("MUSIC", "ART", "SPORT")]


def yoldan(yol):
    """/istanbul/bir-konser-16-ocak-2027 -> satır. Gün yazmıyorsa (müze, gezi) None."""
    m = re.fullmatch(r"/([a-z-]+)/(.+?)-(\d\d)-([a-z]+)-(20\d\d)(?:-.*)?", yol)
    return [buyuk(m[2].replace("-", " ")), f"{m[5]}-{AYLAR.index(m[4]) + 1:02d}-{m[3]}", sehir_adi(m[1]), "", yol, 0] if m and m[4] in AYLAR else None


def adres(kisa):
    return f"{BX}/etkinlik/{kisa[1:]}/TURKIYE/tr" if kisa.startswith("x") else BT + kisa


def tamamla(l):
    """Bilet Takvimi satırlarının adını, saatini, salonunu ve şehrini kendi sayfasından yazar."""
    for x, h in zip(l, paralel(lambda x: al(BT + x[4]), l, 3)):
        y = next((y for y in ld(h) if str(y.get("@type", "")).endswith("Event")), None)
        if y:
            yer = y.get("location") or {}
            a = yer.get("address") if isinstance(yer.get("address"), dict) else {}
            x[0], x[3] = metin(y.get("name"), 90) or x[0], metin(yer.get("name"), 90)
            x[1], x[2] = an_oku(y.get("startDate")) or x[1], x[2] or metin(a.get("addressLocality") or a.get("addressRegion"), 40)


def bilet_takvimi(eski, ayrinti=AYRINTI):
    haritalar = re.findall(r"<loc>\s*(https://bilettakvimi\.com/event-sitemap-\d+\.xml)\s*</loc>", al(f"{BT}/event-sitemap.xml", sure=40))
    yollar = {u for h in paralel(lambda u: al(u, sure=40), haritalar[:60], 3) for u in re.findall(r"<loc>\s*https://bilettakvimi\.com(/[^<\s]+)\s*</loc>", h)}
    out = [eski.get(y) or yoldan(y) for y in yollar]
    out = [x for x in out if x and gecerli(x[1])]
    # Yakın iki ayın ayrıntısı açılmamış geceleri sırayla tamamlanır.
    son = (BUGUN + timedelta(days=60)).isoformat()
    tamamla(sorted([x for x in out if not x[3] and not istenmez(x[0]) and x[1][:10] <= son], key=lambda x: (not x[2], x[1]))[:ayrinti])
    return out


def birlestir(l):
    """Aynı gün, aynı ad, aynı şehir tek satır kalır. Şehri yazmayan kayıt, o gün aynı adla şehri bilinen varsa düşer."""
    gunler = {}
    for x in sorted(l, key=lambda x: (not x[2], not x[3])):
        g = gunler.setdefault(x[1][:10], [])
        ad, sehir = duz(x[0]), duz(x[2])
        if not any((not sehir or sehir == s) and ayni_ad(ad, a) for a, s, _ in g):
            g.append((ad, sehir, x))
    return [x for g in sorted(gunler) for _, _, x in gunler[g]]


def oku():
    try:
        with open(YOL, encoding="utf-8") as f:
            return json.load(f)["l"]
    except (OSError, ValueError, KeyError):
        return []


def bugunku(onceki, ayrinti=AYRINTI):
    """İki sitenin şu anki listesi: (Biletix, Bilet Takvimi)."""
    return biletix(), bilet_takvimi({x[4]: x for x in onceki if x[4].startswith("/") and x[3]}, ayrinti)


def main():
    onceki, bas = oku(), time.time()
    bx, bt = bugunku(onceki)
    # Susan sitenin dünkü satırları durur.
    if not bx:
        bx = [x for x in onceki if x[4].startswith("x")]
    if not bt:
        bt = [x for x in onceki if x[4].startswith("/")]
    l = birlestir([x for x in bx + bt if x[0] and gecerli(x[1]) and not istenmez(x[0], x[3])])
    if len(l) < 300:
        print("Türkiye listesi okunamadı, eski dosya duruyor.")
        return
    with open(YOL, "w", encoding="utf-8") as f:
        json.dump({"t": int(time.time() * 1000), "l": l}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Türkiye: Biletix {len(bx)}, Bilet Takvimi {len(bt)}, tek listede {len(l)}, salonu bilinen {sum(bool(x[3]) for x in l)}, {os.path.getsize(YOL) // 1024} KB, {time.time() - bas:.0f} sn ({SIMDI})")


if __name__ == "__main__":
    main()
