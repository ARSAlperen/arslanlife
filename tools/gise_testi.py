"""Gişe tarama testi: ağ yok, uydurma kayıtlarla. Birleştirme, satış ve dolma bildirimleri, yinelenmeme.
Çalıştırma: python3 tools/gise_testi.py"""
import os
import sys
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
import gise as g  # noqa: E402
import gise_kisisel as k  # noqa: E402

hata = 0


def ok(kosul, ad):
    global hata
    print("TAMAM" if kosul else "HATA ", ad)
    hata += not kosul


ok(g.tur_bul("Bir Resim Sergisi") != "sergi" and k.istenmez("Çocuk Tiyatrosu: Deneme"), "çocuk oyunu alınmaz, sergi diye bir tür yok")
simdi = datetime(2026, 12, 27, 12, 0, tzinfo=k.TR)
veri = {"l": [{"id": "x", "ad": "Deneme", "seans": [
    {"an": "2027-01-10T20:00", "sat": "2026-12-29T10:10", "s": [["A", 100, "yakinda", ""]]},
    {"an": "2027-01-05T20:00", "s": [["A", 300, "var", ""]], "kat": [["U", 300, 10, 7, 0], ["P", 500, 10, 0, 0]]}]}]}
izle = [{"id": "izle-x", "tip": "izle", "g": "x", "ikimiz": True}]
l, gor = k.mesajlar(izle, veri, [], [], [], {}, simdi)
kim = {m[1]: m for m in l}
sat = kim.get("gise-sat-x-2026-12-29T10:10")
ok(sat and sat[2] == datetime(2026, 12, 29, 10, 5, tzinfo=k.TR) and sat[5].endswith("&bilet=1"), "satıştan 5 dakika önce, dokununca bilet sayfası")
ok(any(i.startswith("gise-az-x") and "500" in m[4] for i, m in kim.items()), "ucuz yer azalınca sonraki fiyatla haber")
ok(not any("-ek-" in i or "-geri-" in i for i in kim), "ilk taramada yeni gün diye haber gitmez")
ok(not k.mesajlar([], veri, [], [], [], {}, simdi)[0], "izlenmeyen etkinlikten bildirim gitmez")
veri["l"][0]["seans"].append({"an": "2027-02-01T20:00", "s": [["A", 300, "var", ""]]})
ok(any("-ek-" in m[1] for m in k.mesajlar(izle, veri, [], [], [], {"gor": gor}, simdi)[0]), "sonradan eklenen gün haber verilir")
tarih = [{"kod": "t1", "ad": "Deneme Grubu", "sehir": "Ankara", "an": "2027-03-01", "tr": True, "kim": ["zeynep"]}]
ok(not k.mesajlar([], veri, [], tarih, [], {}, simdi)[0], "ilk takip taramasında telefon boğulmaz")
l = k.mesajlar([], veri, [], tarih, [], {"takip": []}, simdi)[0]
ok(len(l) == 1 and l[0][0] == "zeynep", "yeni tarih yalnız takip edene gider")
bilet = [{"id": 5, "title": "Deneme", "date": "2027-01-05", "iade": "2027-01-03T20:00"}]
ok(k.mesajlar([], veri, bilet, [], [], {}, simdi)[0][0][2].hour == 11, "iadenin son günü sabahtan sorulur")
bilet[0]["iadeKarar"] = "git"
ok(not k.mesajlar([], veri, bilet, [], [], {}, simdi)[0], "karar verilince bir daha sorulmaz")
sys.exit(1 if hata else 0)
