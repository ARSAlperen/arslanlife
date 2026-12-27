"""Fiyat taramasının karar testi: geçmiş, haber, gün ve beden kuralları. Çalıştırma: python tools/fiyat_testi.py (playwright gerekir, ağ gerekmez)"""
import datetime
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "scripts"))
import fetch_price_watch as f  # noqa: E402

hata = 0


def T(ad, v):
    global hata
    if not v:
        hata += 1
        print("OLMADI", ad)


def s(p, **k):
    return {"price": p, "title": "x", "image": "", "url": "https://a.com", "satici": [], "etiketEski": 0, "kupon": 0, "kargo": None, **k}


# geçmiş hiç silinmez, yalnız değişince büyür
kayit, g = {}, datetime.date(2026, 1, 1)
for i in range(300):
    kayit, _ = f.isle({"id": 1, "name": "x"}, kayit, s(900 if i == 5 else 1000), "", (g + datetime.timedelta(days=i)).isoformat())
T("300 gün önceki dip duruyor", kayit["lowestPrice"] == 900 and len(kayit["points"]) == 3 and kayit["son"] == "2026-10-27")
# haber
b = {"id": 1, "name": "x", "targetPrice": 0}
T("yüzde 1 düşüş haber değil", f.isle(b, kayit, s(891), "", "2026-10-28")[1] is None)
k2, h = f.isle(b, kayit, s(870), "", "2026-10-28")
T("yüzde 3 yeni dip haber", h == ("dip", 870))
T("ertesi gün 869 haber değil", f.isle(b, k2, s(869), "", "2026-10-29")[1] is None)
b["targetPrice"] = 950
k3, h = f.isle(b, kayit, s(950), "", "2026-10-28")
T("hedef", h[0] == "hedef")
k4, h = f.isle(b, k3, s(945), "", "2026-10-29")
T("hedefin altında kaldı, tekrar yok", h is None and k4["haberFiyat"] == 950)
T("hedefin altında yüzde 3 daha", f.isle(b, k4, s(915), "", "2026-10-30")[1] == ("hedef", 915))
k5, _ = f.isle(b, k4, s(1000), "", "2026-10-30")
T("hedefin üstünden döndü", f.isle(b, k5, s(940), "", "2026-10-31")[1] == ("hedef", 940))
T("alınmış ürün haber vermez", f.isle({**b, "asama": "iade"}, kayit, s(500), "", "2026-10-28")[1] is None)
# stok
y, h = f.isle(b, k5, {"yok": True, "url": "https://a.com"}, "", "2026-11-01")
T("tükendi", h is None and y["stok"] is False and y["points"][-1]["p"] == 0 and y["lowestPrice"] == 900)
T("yeniden satışta, hedef üstü", f.isle({**b, "targetPrice": 0}, y, s(1100), "", "2026-11-05")[1] == ("stok", 1100))
T("okunamayan gün kaydı bozmaz", f.isle(b, k5, None, "engel", "2026-11-01")[0]["points"] == k5["points"])
# günler
d = datetime.date(2026, 12, 27)
l = [{"id": 1, "name": "A", "asama": "yolda", "alim": {"geliyor": "2026-12-27", "saat": "12:00-15:00"}}, {"id": 2, "name": "B", "asama": "iade", "iadeSon": "2026-12-30"},
     {"id": 3, "name": "C", "asama": "evde", "garantiSon": "2027-01-20"}, {"id": 4, "name": "D", "asama": "evde", "garantiSon": "2028-01-20"}, {"id": 5, "name": "E", "asama": "iade", "iadeSon": "bozuk"}]
h = f.gun_haberleri(l, d, {})
T("üç gün haberi", [x[0] for x in h] == ["paket-1-2026-12-27", "iade-2-3", "garanti-3"])
T("ikinci kez yok", not f.gun_haberleri(l, d, {x[0]: "2026-12-27" for x in h}))
T("beden", f.varyant_ayir({"varyant": "yalnız siyah, 42 numara"}) == ("siyah", "42") and f.varyant_ayir({"varyant": "256 GB, XL"}) == ("256 GB", "XL"))
T("kargo", f.kargo_oku("+ 49,90 TL kargo") == 49.9 and f.kargo_oku("Ücretsiz kargo") == 0 and f.kargo_oku("") is None)
# sayfa okuma, uydurma mağaza sayfasıyla
if f.__dict__.get("sync_playwright"):
    with f.sync_playwright() as p:
        yol = os.environ.get("TARAYICI")
        br = p.chromium.launch(**({"executable_path": yol} if yol else {}))
        pg = br.new_page()
        SAYFA = """<title>Koşu</title><main><h1>Koşu ayakkabısı</h1><s>9.800 TL</s><p>600 TL kupon</p><p>Ücretsiz kargo</p><button class="size disabled">42</button><button class="size">43</button></main>
        <script type="application/ld+json">{"@type":"Product","offers":{"@type":"Offer","price":"5900","availability":"InStock","seller":{"name":"Mağaza A"}}}</script>"""
        pg.route("**/*", lambda r: r.fulfill(body=SAYFA, content_type="text/html; charset=utf-8"))
        r, n = f.tara_sayfa(pg, {"name": "Koşu ayakkabısı", "url": "https://ornek.com/a", "varyant": "43"})
        T("mağaza sayfası", r and r["price"] == 5900 and r["etiketEski"] == 9800 and r["kupon"] == 600 and r["kargo"] == 0 and r["satici"][0]["ad"] == "Mağaza A")
        r, n = f.tara_sayfa(pg, {"name": "Koşu ayakkabısı", "url": "https://ornek.com/a", "varyant": "42 numara"})
        T("beden tükendi", r == {"yok": True, "url": "https://ornek.com/a"})
        br.close()
print("Fiyat testi:", "TAMAM" if not hata else f"{hata} HATA")
sys.exit(1 if hata else 0)
