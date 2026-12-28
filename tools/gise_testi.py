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
tarih = [{"kod": f"deneme-grubu|2027-03-0{n}|ankara", "ad": "Deneme Grubu", "sehir": "Ankara", "an": f"2027-03-0{n}", "tr": True, "kim": ["zeynep"]} for n in (1, 2)]
ok(not k.mesajlar([], veri, [], tarih, [], {"takip": []}, simdi)[0], "ilk takip taramasında telefon boğulmaz")
ok(not k.mesajlar([], veri, [], tarih, [], {"takip": [], "adlar": ["baska"]}, simdi)[0], "takibe yeni alınan adın eski tarihi haber sayılmaz")
l = k.mesajlar([], veri, [], tarih, [], {"takip": [], "adlar": ["deneme-grubu"]}, simdi)[0]
ok(len(l) == 1 and l[0][0] == "zeynep" and "1 Mart" in l[0][4] and "2 Mart" in l[0][4] and l[0][5].endswith("ankara&bilet=1"), "yeni tarih yalnız bekleyene, tek bildirimle gider")
uzak = [{**tarih[0], "sehir": "İzmir", "yalniz": True}]
ok(not k.mesajlar([], veri, [], uzak, [], {"takip": [], "adlar": ["deneme-grubu"]}, simdi)[0], "yalnız Ankara'yı bekleyene başka şehir haber verilmez")
k.gise_tr.tamamla = lambda l: None
liste = {"deneme grubu": {"ad": "Deneme Grubu", "kim": ["alperen"], "tur": "sanatci", "ankara": True}}
satir = [["Deneme Grubu", "2027-02-01T20:00", "Ankara", "Salon", "x1", 0], ["Deneme Grubu Tribute", "2027-02-02", "Ankara", "", "x2", 0], ["Deneme Grubu", "2027-02-03", "", "", "/seans/a", 0], ["Deneme Gruplari", "2027-02-04", "Ankara", "", "x3", 0]]
l = k.turkiye_tarihleri(liste, satir)["deneme grubu"]
ok([x["an"] for x in l] == ["2027-02-01T20:00"] and l[0]["url"].endswith("/1/TURKIYE/tr"), "ad tam eşleşir, anma gecesi ve şehri bilinmeyen alınmaz")
ok(k.gise_tr.yoldan("/istanbul/bir-konser-16-ocak-2027")[:3] == ["Bir Konser", "2027-01-16", "İstanbul"] and k.gise_tr.yoldan("/istanbul/bir-muze") is None, "gün ve şehir adresten okunur")
ok(len(k.gise_tr.birlestir([["Bir Konser", "2027-01-16", "İstanbul", "", "/a", 0], ["Bir Konser", "2027-01-16T21:00", "İstanbul", "Salon", "x9", 0], ["Bir Konser", "2027-01-16", "", "", "/seans/b", 0]])) == 1, "aynı gece Türkiye listesinde tek satır")
bilet = [{"id": 5, "title": "Deneme", "date": "2027-01-05", "iade": "2027-01-03T20:00"}]
ok(k.mesajlar([], veri, bilet, [], [], {}, simdi)[0][0][2].hour == 11, "iadenin son günü sabahtan sorulur")
bilet[0]["iadeKarar"] = "git"
ok(not k.mesajlar([], veri, bilet, [], [], {}, simdi)[0], "karar verilince bir daha sorulmaz")
# Gezi şehri: ağ yerine uydurma sayfa.
def sayfa(url, **_):
    etk = lambda ad, gun, sehir, f=0: '{"@type":"MusicEvent","name":"%s","startDate":"%sT21:00:00+03:00","location":{"name":"Salon","address":{"addressLocality":"%s"}},"offers":{"price":"%s"}}' % (ad, gun, sehir, f)
    if "solr" in url:
        return '{"response":{"docs":[{"id":"1","name":["Deneme Grubu Konseri"],"venue":["Salon"],"category":"MUSIC","start":"2027-01-16T21:00:00+03:00"}]}}'
    ld = '<script type="application/ld+json">%s</script>'
    if "/takvim/deneme/konser/" in url:
        return ld % '{"@type":"ItemList","itemListElement":[{"url":"https://b/deneme-grubu-16-ocak-2027","name":"a"},{"url":"https://b/baska-28-ocak-2027","name":"b"}]}'
    return {"https://b/deneme-grubu-16-ocak-2027": ld % etk("Deneme Grubu", "2027-01-16", "Deneme", 400), "https://b/baska-28-ocak-2027": ld % etk("Baska", "2027-01-16", "Deneme")}.get(url, "")


k.al, k.BUGUN = sayfa, simdi.date()
l = k.sehir_tara({"ad": "Deneme", "en": "Deneme", "ulke": "TR"}, "2027-01-15", "2027-01-18", {}, {})
ok([x["baslik"] for x in l] == ["Deneme Grubu"] and l[0]["fiyat"] == "400 ₺", "gezi şehrinde aynı gece tek kayıt, yalnız o günler")
# Saat başı: ağ ve bulut yerine uydurma.
kayit, giden, silinen = {}, [], []
depo = {"radar/gise-durum": {"takip": [], "adlar": [], "plan": {"eski-bildirim": 4102444800}}, "radar/gise-takip": {"l": []}}
k.fe.kimlikli_mi, k.fe.oda_kodu = lambda: True, lambda: "ODA"
k.fe.ortak_alan = lambda oda, ad: [{"tip": "takip", "kim": "alperen", "ad": "Deneme Grubu", "yer": "ankara"}]
k.oku = lambda ad: kayit.get(ad) or depo.get(ad) or {}
k.yaz = lambda ad, v: kayit.__setitem__("radar/" + ad, v)
k.bildirim.istemeyenler, k.bildirim.sil = lambda x: set(), silinen.append
k.bildirim.yolla = lambda kim, baslik, yazi, **kw: giden.append((kim, baslik, kw["adres"])) or True
k.gise_tr.oku = lambda: []
k.gise_tr.bugunku = lambda onceki, n=0: ([["Deneme Grubu", "2027-02-01T20:00", "Ankara", "Salon", "x1", 0]], [])
k.haber()
ok(not giden and not silinen, "takibe yeni alınan adda saat başı sessiz kalır")
k.gise_tr.bugunku = lambda onceki, n=0: ([["Deneme Grubu", "2027-02-01T20:00", "Ankara", "Salon", "x1", 0], ["Deneme Grubu", "2027-03-01", "Ankara", "Salon", "x2", 0]], [])
k.haber()
ok(len(giden) == 1 and giden[0][0] == "alperen" and "Ankara" in giden[0][1] and not silinen and "eski-bildirim" in kayit["radar/gise-durum"]["plan"], "yeni Ankara tarihi bir kez haber verilir, sıradaki bildirimler durur")
k.haber()
ok(len(giden) == 1, "aynı tarih ikinci kez gitmez")
# Ankara dışı: eklenen şehir ve kayıtlı seyahat.
giden.clear()
kayit.clear()
depo = {"radar/gise-durum": {"takip": [], "adlar": ["deneme-grubu"], "plan": {}}, "radar/gise-takip": {"l": []}}
alanlar = {"gise": [{"tip": "takip", "kim": "alperen", "ad": "Deneme Grubu", "yer": "ankara", "sehirler": ["İzmir"]}], "trips": [{"destination": "Kayseri", "startDate": "2027-04-01", "endDate": "2027-04-04"}]}
k.fe.ortak_alan = lambda oda, ad: alanlar.get(ad) or []
k.gise_tr.bugunku = lambda onceki, n=0: ([["Deneme Grubu", "2027-03-05", "İzmir", "Salon", "x3", 0], ["Deneme Grubu", "2027-03-06", "Bursa", "Salon", "x4", 0], ["Deneme Grubu", "2027-04-02", "Kayseri", "Salon", "x5", 0], ["Deneme Grubu", "2027-05-02", "Kayseri", "Salon", "x6", 0]], [])
k.haber()
ok(sorted("İzmir" if "İzmir" in g[1] else "Kayseri" if "Kayseri" in g[1] else g[1] for g in giden) == ["Kayseri", "İzmir"] and any("seyahatinizde" in g[1] for g in giden), "eklenen şehir ve seyahat günü haber verilir, öteki şehirler ve günler verilmez")
ok(all(k.ad_gecer(a, t) for a, t in [("Koro İstanbul", "İstanbul Korosu Konseri"), ("Simon & Garfunkel", "Simon ve Garfunkel Gecesi"), ("Mor ve Ötesi", "MorveÖtesi"), ("Baturay Özdemir", "Özdemir Baturay")]), "farklı yazılan ad yakalanır")
ok(not any(k.ad_gecer(a, t) for a, t in [("Koro İstanbul", "Koro Ankara ve İstanbul Turu"), ("Ati", "Atiye"), ("Duman", "Dumanlı Dağlar")]), "benzeyen başka ad yakalanmaz")
ok(k.sehir_iz("Viyana") == k.sehir_iz("Vienna") and k.sehir_iz("İzmir") != k.sehir_iz("İzmit"), "şehrin iki yazılışı aynı")
sys.exit(1 if hata else 0)
