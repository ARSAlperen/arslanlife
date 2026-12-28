"""Rehber okuyucu testi: uydurma bir sayfadan yer listesi, özet ve sayım doğru çıkıyor mu? (Gerçek kaynak sayfası depoya konmaz.)
Çalıştırma: python3 tools/rehber_testi.py"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
import ps_rehber as r  # noqa: E402

hata = 0


def ok(k, ad):
    global hata
    print("TAMAM" if k else "HATA ", ad)
    hata += not k


UP = r.KOK + "wp-content/uploads/"
TARIF = "Deneme tarifi: köprüyü geç, soldaki kulübenin içindeki rafa bak."
yer = lambda baslik, *resim: f"<p><strong>{baslik}</strong></p><p>{TARIF}</p>" + "".join(f'<p><img src="{UP}{x}"></p>' for x in resim)
SAYFA = ('<html><div class="entry-content"><p>This level contains 4 collectibles in total.</p><h3>Birinci Bölüm</h3>'
         + yer("Mektup #1", "a-1-1024x576.jpg", "a-2.jpg") + yer("Mektup #2: Eski Zarf", "b.jpg")
         + "<h3>İkinci Bölüm</h3>" + yer("Mektup #3", "c.jpg") + yer("Mektup #4", "d.jpg")
         + '<p><img src="https://baska.example/e.jpg"></p></div><div class="entry-comments"><p>Mektup #5</p><p>Yorum, listeye girmemeli.</p></div></html>')
s = r.satirlar(r.govde(SAYFA))
p = r.parcalar(s, "x")
ok(len(p) == 4 == r.kac_yer(s), f"dört yer okundu ve kaynağın sayısını tutuyor ({len(p)})")
ok([x["bolum"] for x in p] == ["Birinci Bölüm"] * 2 + ["İkinci Bölüm"] * 2, "bölümler doğru")
ok([x.get("no") for x in p] == [1, 2, 3, 4] and p[1]["ad"] == "Eski Zarf" and p[0]["tur"] == "Mektup", "numara, tür ve ad doğru")
ok(p[0]["r"] == [UP + "a-1.jpg", UP + "a-2.jpg"], "resimlerin büyük hâli alınır")
ok(all("baska" not in u for x in p for u in x["r"]), "başka sitenin resmi alınmaz")
ok(len({x["id"] for x in p}) == 4 and [x["id"] for x in r.parcalar(s, "x")] == [x["id"] for x in p], "kimlikler tek ve her okumada aynı")
ok(not r.parcalar(r.satirlar(r.govde("<html>boş</html>")), "x"), "bozuk sayfa listeyi bozmaz")

# Tarifsiz numaralı yer, "ad – Bölge > Yer" başlığı ve tek satırda başlık + tarif (büyük açık dünya kaynakları)
B = ('<div class="entry-content"><p><strong>#1 – Kuzey İskelesi</strong></p><p><img src="%sf.jpg"></p>'
     '<p><strong>Eski Tabela – Batı Ovası > Göl Kıyısı</strong></p><p><img src="%sg.jpg"></p>'
     '<p>#3 – Kart 8: Deneme Adı (Mavi) – Güney Ovası > İskele Yanı, arkadaki evlerin tahta verandasında bir direğin üstünde duruyor ve kolayca görülüyor.</p><p><img src="%sh.jpg"></p></div>') % (UP, UP, UP)
q = r.parcalar(r.satirlar(r.govde(B)), "y")
ok(len(q) == 3 and q[0]["no"] == 1 and q[1]["yer"] == "Batı Ovası > Göl Kıyısı" and q[2]["yer"].startswith("Güney Ovası") and q[2]["en"].startswith("arkadaki"), "tarifsiz, bölge başlıklı ve tek satırlı yerler okunur")

# Liste sayfası çok olan oyunda sondaki liste de okunur
AD = r.KOK + "oyun-x-collectible-card-set-%02d-locations/"
YOL = ('<div class="entry-content"><p>Estimated trophy difficulty: 3/10</p><p>Approximate amount of time to platinum: 20 hours</p>'
       + "".join(f'<p><a href="{AD % i}">liste</a></p>' for i in range(60)) + "</div>")


class SahteOkur:
    def al(self, u):
        n = u.rstrip("/").split("-")[-2]
        return ('<div class="entry-content">' + yer(f"Kart {n} #1", f"{n}-a.jpg") + yer(f"Kart {n} #2", f"{n}-b.jpg") + "</div>").replace(TARIF, f"{TARIF} {n}")


g = r.rehber(SahteOkur(), r.KOK + "oyun-x-trophy-guide-roadmap/", YOL)
ok(bool(g) and len(g["top"]) == 60 and g["sayfa"] == r.SAYFA, f"altmış listenin hepsi okunur ({len(g['top']) if g else 0})")

# Gemini cevap vermese de listeler kaydedilir; eski anlatım ve çeviri kaybolmaz
import ps_kupa as pk  # noqa: E402

d = {"k": [{"i": 1, "t": "B", "en": "Deneme", "enAc": "Collect all cards"}], "grup": {}}
y = pk.toparla(d, None, lambda i: {})
ok(y.get("eksik") == 1 and len(y["adim"]) == 2, "Gemini yoksa rehber eksik işaretiyle kaydedilir")
y["top"] = [{"l": [{"id": "a", "en": "x"}]}]
eski = {"url": "u", "adim": [{"ad": "Eski"}], "kupa": {"1": {"n": "eski anlatım", "y": [3]}}, "top": [{"l": [{"id": "a", "tr": "çeviri"}]}]}
z = pk.birlestir(y, eski)
ok(z["kupa"]["1"]["n"] == "eski anlatım" and "y" not in z["kupa"]["1"] and z["adim"][0]["ad"] == "Eski" and z["top"][0]["l"][0] == {"id": "a", "tr": "çeviri"}, "eski anlatım ve çeviri taşınır")

# İki hesap: oyunlar birinden alınır, ötekinde oynanır
import ps_psn as pp  # noqa: E402

KIM = {"m": "1", "o": "2"}


def giris(n):
    if n not in KIM:
        raise pp.GirisHatasi()
    return n


def sayfali(url, alan, j, *a):
    if alan == "titles":
        return [{"name": "Deneme Oyunu", "playDuration": "PT2H" if j == "o" else "PT1H", "lastPlayedDateTime": "2026-12-01T00:00:00Z"}]
    return [{"trophyTitleName": "Deneme Oyunu", "npCommunicationId": "NPWR-" + j, "progress": 50, "earnedTrophies": {"bronze": 3}, "definedTrophies": {"bronze": 6}}]


pp.giris, pp._sayfali = giris, sayfali
pp._al = lambda url, j: {"accountId": KIM[j], "trophyLevel": 10 if j == "m" else 200}
pp.alinanlar = lambda j: [{"name": "Deneme Oyunu"}] if j == "m" else [{"name": "Öteki"}, {"name": "Ayın Oyunu", "membership": "PS_PLUS"}]


def neden(*a):
    try:
        pp.topla(*a)
    except pp.GirisHatasi as e:
        return str(e)


x = pp.topla("m", "o")
g = {o["ad"]: o for o in x["oyun"]}
ok(g["Deneme Oyunu"]["kid"] == "NPWR-o" and x["ozet"]["seviye"] == 200, "kupalar yalnız oynanan hesaptan gelir")
ok(g["Deneme Oyunu"]["al"] == "satin" and g["Deneme Oyunu"]["dk"] == 180 and "Öteki" in g and "Ayın Oyunu" not in g, "alınanlar ve süreler birleşir, ikinci hesabın üyelik oyunu sayılmaz")
y = pp.topla("m")
ok(y["oyun"][0]["kid"] == "NPWR-m" and not y["iki"], "tek hesap eskisi gibi çalışır")
KIM["o"] = "1"
ok(neden("m", "o") == "ayni" and neden("m", "m") == "ayni" and neden("x", "o") == "anahtar" and neden("m", "x") == "anahtar2", "yanlış anahtarın hangisi olduğu belli olur")
sys.exit(1 if hata else 0)
