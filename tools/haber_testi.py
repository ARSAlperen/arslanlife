"""Akış haber kalitesi kuralları (scripts/haber_kalite.py)."""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "scripts"))
from haber_kalite import SAAT, birlestir, onem_duzelt, taze_mi  # noqa: E402

t = 1000 * 24 * SAAT
kart = lambda i, baslik, onem=5, kaynak="A", saat=0, **ek: {"id": i, "title": baslik, "onem": onem, "source": kaynak, "sources": [kaynak], "publishedAt": t - saat * SAAT, "ai": 4, **ek}

assert taze_mi(kart("a", "x", saat=47), t) and not taze_mi(kart("a", "x", saat=49), t)
assert taze_mi(kart("a", "x", saat=49, kaynak="IGN"), t, hobi={"IGN"}) and taze_mi(kart("a", "x", saat=200, kaynak="BBC Travel"), t, seyahat={"BBC Travel"})

l = birlestir([
    kart("1", "Sudan, Etiyopya sınırında insansız hava aracı saldırısı düzenledi", kaynak="A"),
    kart("2", "Sudan'dan Etiyopya sınırına insansız hava aracı saldırısı", kaynak="B", onem=7),
    kart("3", "Galatasaray Fenerbahçe derbisini 2-1 kazandı"),
    kart("4", "Merkez Bankası politika faizini yüzde 38 olarak açıkladı"),
    kart("5", "Merkez Bankası politika faizini yüzde 40 olarak açıkladı"),
])
assert [c["id"] for c in l] == ["2", "3", "4", "5"], [c["id"] for c in l]
assert l[0]["sourceCount"] == 2 and "1" in l[0]["uyeler"]

assert [c["id"] for c in birlestir([
    kart("s1", "Sudan-Etiyopya sınırında çatışma: Türkiye'den ortak açıklama"),
    kart("s2", "Sudan krizi Etiyopya sınırına taştı: Türkiye'den 5 ülkeyle ortak mesaj", saat=7),
    kart("k1", "Küba Limanındaki ABD Saldırısı Sonrası Havana'da Endişe Hakim"),
    kart("k2", "Putin'den ABD saldırısı sonrası Küba'ya tam destek"),
])] == ["s1", "k1", "k2"]
l = onem_duzelt([kart(str(i), f"haber {i}", onem=10) for i in range(30)])
assert max(c["onem"] for c in l) == 8 and sum(c["onem"] >= 7 for c in l) == 15
iki = kart("x", "büyük olay", onem=10, sources=["A", "B"])
assert onem_duzelt([iki])[0]["onem"] == 10
# Bildirim yalnız büyük olayda ve gündüz; akşam özeti okunmamışları en önemliden başlayarak verir
from akis_takip import buyuk_mu, gece_mi  # noqa: E402
from aksam_ozeti import kacanlar, ozet  # noqa: E402

assert buyuk_mu({"sourceCount": 3}) and not buyuk_mu({"sourceCount": 2}) and not buyuk_mu({})
saatte = lambda s: ((s - 3) % 24) * SAAT + 1000 * 24 * SAAT
assert gece_mi(saatte(23)) and gece_mi(saatte(7)) and not gece_mi(saatte(8)) and not gece_mi(saatte(22))
haber = lambda i, onem, saat=1: {**kart(i, f"başlık {i}", onem=onem, saat=saat), "isNews": True}
assert [c["id"] for c in kacanlar([haber("a", 4), haber("b", 8), haber("c", 9), haber("d", 9, saat=30)], ["c"], t)] == ["b", "a"]
assert ozet([haber(str(i), 5) for i in range(5)])[1].endswith("ve 2 haber daha")
print("Haber kalitesi testi geçti.")

from haber_kalite import cevapsiz_mi
assert cevapsiz_mi("Pedro Pascal gişe eleştirilerine sert yanıt verdi", "Oyuncu, filmin başarısızlığına gelen eleştirileri yanıtladı.")
assert not cevapsiz_mi("Oyuncu eleştirilere yanıt verdi", "Oyuncu \"Gişe bizim işimiz değil\" dedi.")
assert not cevapsiz_mi("Oyuncu yanıt verdi: 'Umurumda değil'", "")
assert cevapsiz_mi("Variety'ye Pascal'dan cevap: yanıt verdi", "Filmin stüdyosu Legendary'nin zararı konuşuluyor.")
assert not cevapsiz_mi("Merkez Bankası faizi indirdi", "Faiz yüzde 38'e indi.")
