#!/usr/bin/env python3
"""PlayStation'ın herkese açık verisi: indirimler, PS Plus (ayın oyunları, katalog, denemeler, ayrılanlar) ve yaklaşan çıkışlar.
Yazdığı dosyalar: data/ps5-prices.json, data/ps5-history.json, data/ps-plus.json, data/ps-katalog.json, data/ps-cikis.json.
Kişiye ait hiçbir şey buraya girmez; takip listesi ve hesap verisi scripts/ps_kisisel.py işidir."""
import html
import json
import os
import re
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone

import ps_magaza as m

ENCODED = "{http://purl.org/rss/1.0/modules/content/}encoded"
BUGUN = datetime.now(m.TR).date()
TUR = {"ACTION": "Aksiyon", "ADVENTURE": "Macera", "ARCADE": "Arcade", "BRAIN_TRAINING": "Bulmaca", "CASUAL": "Rahat", "EDUCATIONAL": "Öğretici", "FAMILY": "Aile", "FIGHTING": "Dövüş",
       "HORROR": "Korku", "MUSIC/RHYTHM": "Müzik", "PARTY": "Parti", "PUZZLE": "Bulmaca", "RACING": "Yarış", "ROLE_PLAYING_GAMES": "RPG", "SHOOTER": "Nişancı", "SIMULATION": "Simülasyon",
       "SIMULATOR": "Simülasyon", "SPORTS": "Spor", "STRATEGY": "Strateji", "UNIQUE": "Farklı", "PLATFORMER": "Platform"}
# Ayrılacak oyunların duyurusu mağazanın Türkiye sayfasında yok; oyun basınından okunur ve yalnız katalogdaki adla birebir tutanlar alınır.
AYRILAN_KAYNAK = ["https://www.pushsquare.com/feeds/latest", "https://www.playstationlifestyle.net/feed/", "https://www.playstationlifestyle.net/category/ps-plus/feed/"]
AYRILAN_BILINEN = {"2027-01-19": ["Resident Evil Village", "Like a Dragon: Infinite Wealth", "Tin Hearts", "No More Heroes 3", "Tails Noir", "Omega Quintet"]}


def oku(ad, yok=None):
    try:
        with open(os.path.join("data", ad), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {} if yok is None else yok


def yaz(ad, veri):
    veri["updatedAt"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with open(os.path.join("data", ad), "w", encoding="utf-8") as f:
        json.dump(veri, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{ad}: {os.path.getsize(os.path.join('data', ad)) // 1024} KB")


def sali(yil, ay, kacinci):
    """Ayın kaçıncı salısı. Ayın oyunları ilk salı, katalog üçüncü salı gelir."""
    d = date(yil, ay, 1)
    return d + timedelta(days=(1 - d.weekday()) % 7 + 7 * (kacinci - 1))


def ay_ekle(yil, ay, n=1):
    t = yil * 12 + ay - 1 + n
    return t // 12, t % 12 + 1


# ---- indirimler ----
def indirimler():
    onceki, gecmis = oku("ps5-prices.json"), {k: v for k, v in oku("ps5-history.json").items() if isinstance(v, dict)}
    eski_id = {d["id"] for d in onceki.get("deals", [])}
    l = m.kategori(m.INDIRIM, 700, [f"storeDisplayClassification:{s}" for s in ("FULL_GAME", "GAME_BUNDLE", "PREMIUM_EDITION")], {"name": "sales30", "isAscending": False})
    if len(l) < 30:
        print("[WARN] İndirim listesi gelmedi, eski dosya korunuyor.")
        return
    # Eski geçmiş adla ve her gün için tutuluyordu: yalnız fiyatın değiştiği günler kalır, ürün kimliğine taşınır.
    yeni_gecmis = {k: v for k, v in gecmis.items() if isinstance(v.get("l"), list)}
    adla = {m.duz(k): v for k, v in gecmis.items() if "points" in v}
    fiyatlar = m.paralel(lambda u: m.fiyat(u["id"]), l, 12)
    deals, gun = [], BUGUN.isoformat()
    for u, f in zip(l, fiyatlar):
        if f.get("fiyat") is None or not f.get("taban") or f["fiyat"] >= f["taban"]:
            continue
        if u["id"] not in yeni_gecmis:
            e, noktalar = adla.get(m.duz(u["name"])), []
            for p in (e or {}).get("points", []):
                if not noktalar or noktalar[-1][1] != p["p"]:
                    noktalar.append([p["d"], p["p"]])
            yeni_gecmis[u["id"]] = {"l": noktalar}
        nokta = yeni_gecmis[u["id"]]["l"]
        if not nokta or nokta[-1][1] != f["fiyat"]:
            nokta.append([gun, f["fiyat"]])
        dip = min(nokta, key=lambda p: p[1])
        deals.append({k: v for k, v in {
            "id": u["id"], "k": f["konsept"], "name": u["name"].strip(), "basePrice": f["taban"], "discountedPrice": f["fiyat"],
            "discountPct": round(100 * (1 - f["fiyat"] / f["taban"])), "platforms": u.get("platforms") or [], "cover": m.kapak(u.get("media")), "dealEndsAt": f.get("bitis"),
            "plusFiyat": f.get("plusFiyat"), "plus": f.get("plus"), "sinif": u.get("storeDisplayClassification"),
            "isNewDeal": bool(eski_id) and u["id"] not in eski_id and len(eski_id) > 200, "lowestPrice": dip[1], "lowestDate": dip[0], "nokta": nokta[-8:] if len(nokta) > 1 else None}.items() if v not in (None, "", False, [])})
    for u in l:
        if u["id"] in yeni_gecmis:
            yeni_gecmis[u["id"]]["son"] = gun
    sinir = (BUGUN - timedelta(days=500)).isoformat()
    yaz("ps5-history.json", {k: v for k, v in yeni_gecmis.items() if v.get("son", gun) > sinir})
    yaz("ps5-prices.json", {"source": "PlayStation Store TR", "count": len(deals), "deals": deals})


# ---- PS Plus ----
def liste(tur):
    """playstation.com'un kendi oyun listesi (Türkiye): plus-games-list, plus-classics-list, plus-monthly-games-list."""
    try:
        d = json.loads(m.al(f"https://www.playstation.com/bin/imagic/gameslist?locale=tr-tr&categoryList={tur}", zaman=40))
        return [g for harf in d for g in harf.get("games") or [] if g.get("conceptId")]
    except Exception as e:
        print(f"[WARN] PS Plus listesi ({tur}): {type(e).__name__}")
        return []


def blog():
    try:
        kok = ET.fromstring(m.al("https://blog.playstation.com/category/ps-plus/feed/", zaman=40))
    except Exception as e:
        print(f"[WARN] PlayStation Blog: {type(e).__name__}")
        return []
    return [{"baslik": html.unescape(i.findtext("title") or ""), "gun": m.gun_tr(_an(i.findtext("pubDate"))), "adres": i.findtext("link") or "", "metin": i.findtext(ENCODED) or ""} for i in kok.iter("item")]


def _an(rfc):
    try:
        return datetime.strptime(str(rfc), "%a, %d %b %Y %H:%M:%S %z").isoformat()
    except ValueError:
        return ""


def aylik_yazi(yazi):
    """'PlayStation Plus Monthly Games for December: A, B, C' -> ('2026-12', ['A', 'B', 'C'])"""
    s = re.search(r"Monthly Games for (\w+)\s*[:–-]\s*(.+)$", yazi["baslik"])
    if not s or s[1].lower() not in m.AY_EN or not yazi["gun"]:
        return None
    ay, y = m.AY_EN.index(s[1].lower()) + 1, date.fromisoformat(yazi["gun"])
    yil = y.year + (1 if ay < y.month - 6 else 0)
    return f"{yil}-{ay:02d}", [a.strip() for a in re.split(r",\s+(?:and\s+)?|\s+and\s+(?=[A-Z])", s[2]) if a.strip()]


def oyun_karti(ad):
    u = m.bul(ad)
    if not u:
        return {"ad": ad}
    f = m.fiyat(u["id"])
    return {"ad": u["name"].strip(), "id": u["id"], "k": f["konsept"], "kapak": m.kapak(u.get("media")), "plat": u.get("platforms") or []}


def kart(g):
    return {"ad": g["name"].strip(), "k": str(g["conceptId"]), "id": g.get("productId") or "", "kapak": g.get("imageUrl") or "", "plat": g.get("device") or []}


def ayrilan_bul(adlar):
    """adlar: {düz ad: katalog kaydı}. Haber metnindeki maddelerden katalogla birebir tutan en az iki ad bulunursa döner."""
    for kaynak in AYRILAN_KAYNAK:
        try:
            kok = ET.fromstring(m.al(kaynak, zaman=20))
        except Exception as e:
            print(f"[WARN] Ayrılanlar kaynağı: {type(e).__name__}")
            continue
        for i in kok.iter("item"):
            b = i.findtext("title") or ""
            if not (re.search(r"PS Plus|PlayStation Plus", b) and re.search(r"leav|remov|last chance|depart", b, re.I)):
                continue
            govde = i.findtext(ENCODED) or i.findtext("description") or ""
            if len(govde) < 1500:
                try:
                    govde += m.al(i.findtext("link"), zaman=20)
                except Exception:
                    pass
            s = ayrilan_coz(b + " " + govde, adlar)
            if s:
                return s
    return None


def ayrilan_coz(metin, adlar):
    parca = [html.unescape(re.sub(r"<[^>]+>", " ", x)) for x in re.findall(r"<(?:li|h[2-5]|strong|b|td|em)\b[^>]*>(.*?)</(?:li|h[2-5]|strong|b|td|em)>", metin, re.S)]
    bulunan = {}
    for p in parca:
        ad = m.duz(re.sub(r"\((?:PS[45V].*?)\)|[|–-]\s*PS[45].*$", " ", p))
        if ad in adlar:
            bulunan[ad] = adlar[ad]
    duz = re.sub(r"<[^>]+>", " ", metin)
    s = re.search(rf"\b(\d{{1,2}})(?:st|nd|rd|th)?\s+({'|'.join(m.AY_EN)})\b|\b({'|'.join(m.AY_EN)})\s+(\d{{1,2}})(?:st|nd|rd|th)?\b", duz, re.I)
    if len(bulunan) < 2 or not s:
        return None
    ay, gun = m.AY_EN.index((s[2] or s[3]).lower()) + 1, int(s[1] or s[4])
    try:
        t = date(BUGUN.year + (1 if ay < BUGUN.month - 2 else 0), ay, gun)
    except ValueError:
        return None
    return (t.isoformat(), list(bulunan.values())) if BUGUN <= t <= BUGUN + timedelta(days=60) else None


def denemeler(eski):
    """Deneme sürümleri oyun listesi sayfasının metninde duruyor; kapaklar mağaza aramasıyla bir kez bulunur."""
    try:
        h = m.al("https://www.playstation.com/tr-tr/ps-plus/games/", zaman=40)
    except Exception as e:
        print(f"[WARN] Denemeler: {type(e).__name__}")
        return eski
    l = {k: html.unescape(a) for k, a in re.findall(r'concept/(\d+)"[^>]*data-dtm-label="([^"]+)"', h)}
    if len(l) < 20:
        return eski
    bilinen = {x["k"]: x for x in eski}
    yeni = [k for k in l if k not in bilinen or not bilinen[k].get("kapak") and hash(k) % 14 == BUGUN.toordinal() % 14]

    def coz(k):
        u = next((x for x in m.ara(l[k], 8) if x.get("storeDisplayClassification") in m.OYUN_SINIFI and m.ayni(x["name"], l[k])), None)
        return {"k": k, "ad": l[k], **({"id": u["id"], "kapak": m.kapak(u.get("media"))} if u else {})}
    bilinen.update({x["k"]: {**x, "t": BUGUN.isoformat() if eski else ""} for x in m.paralel(coz, yeni, 12)})
    return [bilinen[k] for k in l]


def plus():
    onceki, eski_kat = oku("ps-plus.json"), {x["k"]: x for x in oku("ps-katalog.json").get("l", [])}
    yazilar = blog()
    ana, klasik, ay = liste("plus-games-list"), liste("plus-classics-list"), liste("plus-monthly-games-list")
    izgara = m.kategori(m.KATALOG, 1200)
    uyum = {s: {u["id"] for u in m.kategori(m.KATALOG, 1200, [f"productCompatibilityNotices:{s}"])} for s in ("LOCAL_MULTI_PLAYER_SUPPORTED", "ONLINE_MULTI_PLAYER_SUPPORTED")}
    ad_yerel = {m.duz(u["name"]) for u in izgara if u["id"] in uyum["LOCAL_MULTI_PLAYER_SUPPORTED"]}
    ad_cevrim = {m.duz(u["name"]) for u in izgara if u["id"] in uyum["ONLINE_MULTI_PLAYER_SUPPORTED"]}
    kapaklar = {m.duz(u["name"]): m.kapak(u.get("media")) for u in izgara}

    # Katalog: her oyunun ilk görüldüğü gün saklanır, eksilenler "gitti" diye ayrılır.
    katalog = []
    for paket, l in (("extra", ana), ("deluxe", klasik)):
        for g in l:
            k, d, e = str(g["conceptId"]), m.duz(g["name"]), eski_kat.get(str(g["conceptId"]), {})
            katalog.append({a: v for a, v in {
                "k": k, "ad": g["name"].strip(), "en": g["nameEn"].strip() if g.get("nameEn") and g["nameEn"] != g["name"] else "", "id": g.get("productId") or "", "kapak": g.get("imageUrl") or kapaklar.get(d, ""),
                "tur": list(dict.fromkeys(TUR.get(t, "") for t in g.get("genre") or [] if TUR.get(t))), "plat": g.get("device") or [], "yil": (g.get("releaseDate") or "")[:4],
                "paket": paket, "yerel": d in ad_yerel, "cevrim": d in ad_cevrim, "geldi": e.get("geldi") or (BUGUN.isoformat() if eski_kat else ""),
                "saat": e.get("saat"), "soz": e.get("soz"), "zor": e.get("zor"), "psaat": e.get("psaat")}.items() if v not in ("", None, False, [])})
    tam = len(ana) > 200 and (not klasik or len(klasik) > 40)
    adlar = {m.duz(x["ad"]): x for x in katalog} | {m.duz(x["en"]): x for x in katalog if x.get("en")}
    gitti = [g for g in onceki.get("gitti", []) if g["gun"] > (BUGUN - timedelta(days=45)).isoformat()]
    if tam and eski_kat:
        simdi = {x["k"] for x in katalog}
        gitti += [{"k": x["k"], "ad": x["ad"], "kapak": x.get("kapak", ""), "gun": BUGUN.isoformat()} for x in eski_kat.values() if x["k"] not in simdi and (klasik or x["paket"] != "deluxe")]
    if not tam:
        print("[WARN] Katalog eksik geldi, eskisi korunuyor.")
        katalog = list(eski_kat.values())

    # Ayın oyunları: liste Türkiye sayfasından, son an mağazanın kendisinden.
    gecmis = {g["ay"]: g for g in onceki.get("gecmis", [])}
    duyurulan = {}
    for y in yazilar:
        s = aylik_yazi(y)
        if s:
            duyurulan[s[0]] = {"adlar": s[1], "gun": y["gun"], "adres": y["adres"]}
    aylik = onceki.get("aylik") or {}
    if ay:
        kartlar = [kart(g) for g in ay]
        sonlar = [f.get("plusBitis") for f in m.paralel(lambda x: m.fiyat(x["id"]), kartlar, 4) if f.get("plus") == "aylik" and f.get("plusBitis")]
        bugun_ay = BUGUN if BUGUN >= sali(BUGUN.year, BUGUN.month, 1) else BUGUN.replace(day=1) - timedelta(days=1)
        bas = sali(bugun_ay.year, bugun_ay.month, 1)
        son = min(sonlar) if sonlar else datetime.combine(sali(*ay_ekle(bas.year, bas.month), 1), datetime.min.time(), m.TR).replace(hour=12).isoformat()
        yerel = datetime.fromisoformat(son).astimezone(m.TR)
        # Mağaza öğle vakti kapatıyor; güvenli son gün bir önceki gündür.
        son_gun = yerel.date() - timedelta(days=1) if yerel.hour < 20 else yerel.date()
        if yerel.date() >= BUGUN:
            aylik = {"ay": f"{bas:%Y-%m}", "bas": bas.isoformat(), "son": son, "sonGun": son_gun.isoformat(), "oyunlar": kartlar}
    for a, d in duyurulan.items():
        y, a_no = map(int, a.split("-"))
        gecmis.setdefault(a, {"ay": a, "adlar": d["adlar"], "sonGun": (sali(*ay_ekle(y, a_no), 1) - timedelta(days=1)).isoformat()})
    if aylik:
        gecmis[aylik["ay"]] = {"ay": aylik["ay"], "adlar": [x["ad"] for x in aylik["oyunlar"]], "k": [x["k"] for x in aylik["oyunlar"]], "sonGun": aylik["sonGun"]}
    # Duyurulmuş ama daha açılmamış ay.
    sonraki = None
    for a, d in duyurulan.items():
        y, a_no = map(int, a.split("-"))
        if sali(y, a_no, 1) > BUGUN and a != aylik.get("ay"):
            eski_s = onceki.get("sonraki") or {}
            sonraki = eski_s if eski_s.get("ay") == a else {"ay": a, "bas": sali(y, a_no, 1).isoformat(), "duyuru": d["gun"], "oyunlar": m.paralel(oyun_karti, d["adlar"], 4)}

    # Ayrılacaklar
    ayrilan = [x for x in onceki.get("ayrilan", []) if x["gun"] >= BUGUN.isoformat()]
    bulunan = ayrilan_bul(adlar)
    kaynaklar = [(g, [adlar[m.duz(a)] for a in l if m.duz(a) in adlar]) for g, l in AYRILAN_BILINEN.items()] + ([bulunan] if bulunan else [])
    for gun, l in kaynaklar:
        for x in l:
            if gun >= BUGUN.isoformat() and not any(e["k"] == x["k"] for e in ayrilan):
                ayrilan.append({"k": x["k"], "ad": x["ad"], "id": x.get("id", ""), "kapak": x.get("kapak", ""), "gun": gun})

    # Bu ayın kataloğa ekledikleri: ilk çalıştırmada blog yazısından, sonra ilk görülme gününden.
    kat_yazi = next((y for y in yazilar if "Game Catalog for" in y["baslik"]), None)
    if kat_yazi and not any(x.get("geldi") for x in katalog):
        metin = html.unescape(re.sub(r"<[^>]+>", "\n", kat_yazi["metin"]))
        yeni = {m.duz(a) for a in re.findall(r"([^\n|]{3,90})\|\s*PS[45V]", metin)}
        for x in katalog:
            if m.duz(x["ad"]) in yeni or m.duz(x.get("en")) in yeni:
                x["geldi"] = kat_yazi["gun"]
    y, a = BUGUN.year, BUGUN.month
    ayl = next(d for d in (sali(*ay_ekle(y, a, n), 1) - timedelta(days=6) for n in range(3)) if d >= BUGUN)
    kat = next(d for d in (sali(*ay_ekle(y, a, n), 3) - timedelta(days=6) for n in range(3)) if d >= BUGUN)
    paketler = [{"id": u["id"], "ad": u["name"].strip(), "kapak": m.kapak(u.get("media"))} for u in m.kategori(m.PAKET, 300)]
    deneme = denemeler(onceki.get("deneme", []))
    if tam:
        yaz("ps-katalog.json", {"l": katalog})
    yaz("ps-plus.json", {
        "aylik": aylik, "sonraki": sonraki, "gecmis": sorted(gecmis.values(), key=lambda g: g["ay"], reverse=True)[:18], "ayrilan": sorted(ayrilan, key=lambda x: x["gun"]), "gitti": gitti,
        "duyuru": {"aylik": ayl.isoformat(), "katalog": kat.isoformat()}, "katalogYazi": {"baslik": kat_yazi["baslik"], "gun": kat_yazi["gun"], "adres": kat_yazi["adres"]} if kat_yazi else None,
        "paket": paketler or onceki.get("paket", []), "deneme": deneme, "yayin": yayin(onceki.get("yayin") or {}), "kampanya": kampanya(onceki.get("kampanya", []))})


def yayin(onceki):
    """State of Play: blogda ilan edilen gün ve yayından sonraki duyuru başlıkları."""
    try:
        kok = ET.fromstring(m.al("https://blog.playstation.com/feed/", zaman=30))
    except Exception:
        return onceki
    out = onceki if onceki.get("gun", "") >= (BUGUN - timedelta(days=10)).isoformat() else {}
    basliklar = []
    for i in kok.iter("item"):
        b, g = html.unescape(i.findtext("title") or ""), m.gun_tr(_an(i.findtext("pubDate")))
        s = re.search(rf"State of Play.*?\b({'|'.join(m.AY_EN)})\s+(\d{{1,2}})\b", b, re.I)
        if s and g:
            ay, y = m.AY_EN.index(s[1].lower()) + 1, date.fromisoformat(g)
            out = {"gun": date(y.year + (1 if ay < y.month - 6 else 0), ay, int(s[2])).isoformat(), "ad": "State of Play", "adres": i.findtext("link") or ""}
        basliklar.append({"b": b[:140], "g": g, "u": i.findtext("link") or ""})
    if out.get("gun") and out["gun"] <= BUGUN.isoformat():
        eski = {x["u"] for x in out.get("l", [])}
        out["l"] = (out.get("l", []) + [x for x in basliklar if x["g"] >= out["gun"] and x["u"] not in eski])[:40]
    return out


def kampanya(onceki):
    """Mağazanın büyük indirimleri. Blog akışında yalnız son yazılar olduğundan görülenler birikir."""
    try:
        kok = ET.fromstring(m.al("https://blog.playstation.com/feed/", zaman=30))
    except Exception:
        return onceki
    l = {x["ad"]: x for x in onceki}
    for i in kok.iter("item"):
        ad = kampanya_adi(html.unescape(i.findtext("title") or ""))
        if ad:
            l[ad] = {"ad": ad, "gun": m.gun_tr(_an(i.findtext("pubDate"))), "adres": i.findtext("link") or ""}
    return sorted(l.values(), key=lambda x: x["gun"], reverse=True)[:20]


def kampanya_adi(b):
    if b.startswith("("):
        return ""
    s = re.search(r"^(?:PlayStation(?: Store)?[’']?s?\s+)?(.{4,60}?)\s+promotion\s+(?:starts|comes|begins|returns|kicks)", b, re.I) or re.search(r"^PlayStation(?: Store)?[’']s\s+(Black Friday|Days of Play|.{3,30}? Sale)\b", b, re.I)
    return re.sub(r"^The\s+", "", s[1]) if s else ""


# ---- yaklaşan çıkışlar ----
def cikislar():
    eski = {x["id"]: x for x in oku("ps-cikis.json").get("l", [])}
    l = {}
    for kat in (m.ON_SIPARIS, m.YAKINDA):
        for u in m.kategori(kat, 200):
            if u.get("storeDisplayClassification") in m.OYUN_SINIFI and "-" in u["id"] and not re.search(r"yükseltme|upgrade|malzeme paketi", u["name"], re.I):
                l.setdefault(u["id"], u)
    urun = sorted(l.values(), key=lambda u: ["FULL_GAME", "GAME_BUNDLE", "PREMIUM_EDITION"].index(u["storeDisplayClassification"]))
    kun = m.paralel(lambda u: m.kunye(u["id"]), urun, 8)
    out, gorulen = [], set()
    for u, k in zip(urun, kun):
        # Aynı oyunun lüks sürümü ayrı satır olmaz; tam oyunun tarihi esastır.
        kod = m.duz(u["name"])
        if k["konsept"] in gorulen or any(kod == g or kod.startswith(g + " ") for g in gorulen):
            continue
        gorulen |= {k["konsept"] or kod, kod}
        e = eski.get(u["id"], {})
        gun = k["cikis"] or e.get("gun", "")
        if not gun or gun < (BUGUN - timedelta(days=14)).isoformat():
            continue
        f = (u.get("price") or {}).get("basePrice") or ""
        out.append({a: v for a, v in {"id": u["id"], "k": k["konsept"], "ad": u["name"].strip(), "gun": gun, "tur": list(dict.fromkeys(k["tur"])), "kapak": m.kapak(u.get("media")), "fiyat": f.replace("\xa0", " "),
                                      "oncekiGun": e["gun"] if e.get("gun") and e["gun"] != gun else e.get("oncekiGun"), "yerel": int(k["uyum"].get("NO_OF_PLAYERS") or 1) if str(k["uyum"].get("NO_OF_PLAYERS") or 1).isdigit() else 1}.items() if v not in ("", None, [])})
    if len(out) < 5:
        print("[WARN] Çıkış listesi gelmedi, eski dosya korunuyor.")
        return
    yaz("ps-cikis.json", {"l": sorted(out, key=lambda x: x["gun"])})


# ---- süre ve platin tahmini ----
def zenginlestir(adet=160):
    """Katalogdaki oyunların yaklaşık süresi, platin zorluğu ve tek cümlelik özeti. Bir kez sorulur, dosyada kalır; tahmindir, uygulama öyle gösterir."""
    anahtar, d = os.environ.get("GEMINI_API_KEY", "").strip(), oku("ps-katalog.json")
    eksik = [x for x in d.get("l", []) if not x.get("saat")][:adet]
    if not anahtar or not eksik:
        return
    import gemini_sor
    n = 0
    for b in range(0, len(eksik), 40):
        grup = eksik[b:b + 40]
        c = tahmin([x.get("en") or x["ad"] for x in grup], anahtar, gemini_sor)
        for i, x in enumerate(grup):
            t = c.get(i)
            if t:
                x.update({k: v for k, v in t.items() if k != "_g"})
                n += 1
    print(f"Süre ve platin tahmini: {n}/{len(eksik)}")
    if n:
        yaz("ps-katalog.json", d)


def tahmin(adlar, anahtar, gemini_sor):
    """{sıra: {saat, zor, psaat, soz, tur?}}"""
    istem = ("Aşağıda PlayStation oyunları var. Her biri için: s = ana hikâyenin ortalama süresi (saat, tam sayı; hikâyesiz çok oyunculu oyunda 0), z = platin kupasının topluluğa göre zorluğu (1-10, platini yoksa ya da bilmiyorsan 0), "
             "p = platin için ortalama süre (saat, bilmiyorsan 0), t = tek kısa Türkçe cümleyle ne oyunu olduğu (en çok 12 kelime, spoiler yok), g = Türkçe tür listesi (Aksiyon, Macera, RPG, Nişancı, Korku, Bulmaca, Platform, Yarış, Spor, Strateji, Simülasyon, Dövüş, Parti, Aile). "
             "Bilmediğin oyunda sayıları 0 yaz, uydurma.\n" + "\n".join(f"{i}. {a}" for i, a in enumerate(adlar)) + '\nSADECE JSON: {"l":[{"i":0,"s":12,"z":3,"p":20,"t":"","g":["Macera"]}]}')
    c = gemini_sor.sor(istem, anahtar, {"temperature": 0.2, "maxOutputTokens": 8000}) or {}
    out = {}
    for x in c.get("l", []) if isinstance(c, dict) else []:
        try:
            i, s, z, p = int(x["i"]), int(x.get("s") or 0), int(x.get("z") or 0), int(x.get("p") or 0)
        except (KeyError, TypeError, ValueError):
            continue
        if 0 <= i < len(adlar):
            out[i] = {"saat": s if 0 < s < 400 else -1, "zor": z if 0 < z <= 10 else -1, "psaat": p if 0 < p < 900 else -1, "soz": str(x.get("t") or "")[:110], "_g": [str(g) for g in x.get("g") or []][:3]}
    return out


if __name__ == "__main__":
    for ad, f in (("indirimler", indirimler), ("PS Plus", plus), ("çıkışlar", cikislar), ("tahmin", zenginlestir)):
        try:
            f()
        except Exception as e:
            print(f"[WARN] {ad}: {type(e).__name__}: {str(e)[:160]}")
