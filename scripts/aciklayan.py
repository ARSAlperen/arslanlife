"""Bilgi kartlarının kısa videoları: "nedir, nasıl çalışır" konusunu bir dakikada anlatan YouTube Shorts.

Telefon YouTube'da arama yapamadığı için konu havuzu burada, haber derlenirken büyür (feed.json `aciklayan`).
Telefon günün bilgi kartlarının bir kısmını bu havuzdan seçer (js/akis-bilgi.js), video kartın ikinci sayfasında oynar.
"""
import concurrent.futures
import html
import json
import random
import re
import time
import urllib.parse
import urllib.request

import gemini_sor
from suzgec import konu_mu

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
DOLU, HIZLI, YAVAS = 360, 24, 6  # havuz dolana kadar her taramada 24, sonra 6 yeni konu
EN_AZ_IZLENME = 3000
SITE = "https://arsalperen.github.io/"
HABER_YAS = 14  # gün: daha eski video, benzeyen başka bir olayın görüntüsüdür
KAT = {"bin": 1e3, "b": 1e3, "k": 1e3, "mn": 1e6, "milyon": 1e6, "m": 1e6, "milyar": 1e9}


def al(url):
    r = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.6", "Cookie": "SOCS=CAI"})
    with urllib.request.urlopen(r, timeout=20) as y:
        return y.read().decode("utf-8", errors="replace")


def izlenme(s):
    m = re.search(r"(\d[\d.,]*)\s*(milyar|milyon|mn|bin|[bkm])?\s*(?:görüntüleme|views)", s or "", re.I)
    if not m:
        return 0
    n, kat = m[1], KAT.get((m[2] or "").lower(), 1)
    return int(float(n.replace(".", "").replace(",", ".")) * kat)


def yas(s):
    """Videonun kaç günlük olduğu; yazmıyorsa çok eski sayılır."""
    m = re.search(r"(\d+)\s*(saniye|dakika|saat|gün|hafta|ay|yıl)\s+önce", s or "", re.I)
    return int(m[1]) * {"gün": 1, "hafta": 7, "ay": 30, "yıl": 365}.get(m[2].lower(), 0) if m else 9999


def coz(sayfa):
    """Arama sayfasındaki kısa videolar: (kimlik, başlık, izlenme, kaç günlük)."""
    out = {}
    for parca in sayfa.split('"shortsLockupViewModel":')[1:]:
        kimlik, yazi = re.search(r"/shorts/([\w-]{11})", parca), re.search(r'"accessibilityText":("(?:[^"\\]|\\.)*")', parca)
        if not kimlik or not yazi or kimlik[1] in out:
            continue
        yazi = json.loads(yazi[1])
        baslik = re.split(r",\s*(?:[\d.,]+\s*\w*\s+görüntüleme|Görüntüleme yok)", yazi, flags=re.I)[0]
        out[kimlik[1]] = (kimlik[1], html.unescape(baslik)[:120], izlenme(yazi), yas(yazi))
    return list(out.values())


def ara(konu, en_az=EN_AZ_IZLENME, en_eski=99999):
    l = []
    for dil, soz in (("tr", konu["tr"]), ("en", konu["en"])):
        if not soz:
            continue
        try:
            bulunan = coz(al("https://www.youtube.com/results?" + urllib.parse.urlencode({"search_query": f"{soz} #shorts", "sp": "EgIYAQ=="})))
        except Exception as e:
            print(f"[WARN] Video araması ({soz}): {type(e).__name__}")
            continue
        l += [{"v": v, "b": b, "iz": iz, "gun": g, "dil": dil} for v, b, iz, g in bulunan[:20] if iz >= en_az and g <= en_eski and not konu_mu(b)]
    return list({x["v"]: x for x in l}.values())


def gomulur(v):
    """Uygulamada oynatılabilen videonun kanal adı; gömmeye kapalıysa boş."""
    try:
        if not oynar(v):
            return ""
        return json.loads(al(f"https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fshorts%2F{v}")).get("author_name") or ""
    except Exception:
        return ""


def oynar(v):
    """Telif sahibinin başka sitelerde oynatmayı kapattığı (Formula 1 gibi), silinmiş ya da gizlenmiş video False. oembed bunu söylemez; gömme sayfası uygulamanın adresiyle istenince söyler."""
    try:
        r = urllib.request.Request(f"https://www.youtube-nocookie.com/embed/{v}?enablejsapi=1", headers={"User-Agent": UA, "Referer": SITE})
        with urllib.request.urlopen(r, timeout=15) as y:
            m = re.search(r'previewPlayabilityStatus\\?":\{\\?"status\\?":\\?"(\w+)', y.read().decode("utf-8", errors="replace"))
        return not m or m[1] not in ("UNPLAYABLE", "ERROR")
    except Exception:
        return True  # cevap alınamadıysa telefon karar verir (js/akis-cubuk.js hata kodu)


def oynayanlar(liste, kimlik):
    """Her taramada yeniden bakılır: video sonradan da kapatılabilir."""
    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        durum = list(ex.map(lambda x: oynar(kimlik(x)), liste))
    kapali = [x for x, d in zip(liste, durum) if not d]
    if kapali:
        print(f"Uygulamada oynamayan {len(kapali)} video alınmadı:", " | ".join(kimlik(x) for x in kapali))
    return [x for x, d in zip(liste, durum) if d]


def konu_sec(var, haberler, n, anahtar):
    r = gemini_sor.sor(
        f"Meraklı bir yetişkine bir dakikalık videoyla öğretilebilecek {n} konu seç: 'nedir', 'nasıl çalışır', 'neden olur' sorusuna görüntüyle cevap verilen somut şeyler (manyetik raylı tren, jet motoru, yeşil perde, kara delik gibi).\n"
        "- Yarısı aşağıdaki haberlerin arkasındaki kavram, alet, yöntem ya da olay; öteki yarısı sinema ve dizi yapımı, oyun teknolojisi, havacılık, uzay, Formula 1, müzik, mimari, mutfak bilimi, doğa ve insan bedeninden karışık.\n"
        "- ad: Türkçe Vikipedi'de kendi maddesi olan başlık, aynen. tr ve en: YouTube'da aranacak kısa söz ('jet motoru nasıl çalışır', 'how a jet engine works').\n"
        "- Tek ve somut bir şey olsun; 'uzay keşfi', 'mutfak bilimi', 'orta çağ müziği' gibi geniş alan adı seçme.\n"
        "- Kişi, ülke, şirket, siyaset, savaş, silah, hastalık, tıbbi test ve hamilelik konusu seçme.\n"
        f"ZATEN VAR, seçme: {', '.join(var[-400:]) or 'yok'}\nHABERLER: {json.dumps(haberler[:60], ensure_ascii=False)}\n"
        'SADECE JSON: {"l":[{"ad":"","tr":"","en":""}]}', anahtar, {"temperature": 0.9, "maxOutputTokens": 4000})
    l = r.get("l") if isinstance(r, dict) else r
    gordu = {x.lower() for x in var}
    return [{k: str(x[k]).strip()[:80] for k in ("ad", "tr", "en")} for x in l or [] if isinstance(x, dict) and all(x.get(k) for k in ("ad", "tr", "en")) and str(x["ad"]).strip().lower() not in gordu and not konu_mu(x["ad"])][:n]


def video_sec(konular, anahtar):
    r = gemini_sor.sor(
        "Her konu için adaylardan, konunun ne olduğunu ya da nasıl çalıştığını GERÇEKTEN anlatan tek kısa videoyu seç.\n"
        "Başlık doğrudan KONUNUN KENDİSİNİ anlatmalı, yakın ya da daha geniş bir konuyu değil; şaka, meme, reklam, ürün satışı, tepki videosu, oyun görüntüsü ve başka konu olmaz. Türkçesi iyiyse Türkçeyi, yoksa İngilizceyi seç; yakın adaylarda çok izleneni al. Uygun aday yoksa v boş kalsın.\n"
        'SADECE JSON: {"l":[{"i":0,"v":""}]}\n' + json.dumps([{"i": i, "konu": k["ad"], "adaylar": k["aday"]} for i, k in enumerate(konular)], ensure_ascii=False),
        anahtar, {"temperature": 0.1, "maxOutputTokens": 2500})
    l = r.get("l") if isinstance(r, dict) else r
    return {x["i"]: x.get("v") for x in l or [] if isinstance(x, dict) and isinstance(x.get("i"), int)}


GENEL = set("video short haber trail offic yeni son dakik gamep fragm resmi news how the and for with bir olan için".split())


def kokler(s):
    return {w[:5] for w in re.findall(r"\w{3,}", str(s or "").replace("İ", "i").replace("I", "ı").lower())} - GENEL


def ortak(c, baslik):
    """Haberle videonun başlığında kaç kelime kökü ortak: ikiden azsa video başka bir şeyi gösteriyordur."""
    return len(kokler(" ".join(str(c.get(k) or "") for k in ("title", "summary", "gorsel", "gorselEn"))) & kokler(baslik))


def haber_videolari(kartlar, anahtar, en_cok=36):
    """Görüntüsü asıl olan habere (olay anı, fragman, oyun görüntüsü) aynı olayı gösteren kısa video: kart["kisaVideo"]. Her haber bir kez aranır."""
    sira = sorted((c for c in kartlar if c.get("gorsel") and not c.get("kisaVideo") and c.get("videoArandi", 0) < 2), key=lambda c: -c["publishedAt"])[:en_cok]
    if not anahtar or not sira:
        return
    try:
        with concurrent.futures.ThreadPoolExecutor(4) as ex:
            adaylar = list(ex.map(lambda c: ara({"tr": c["gorsel"], "en": c.get("gorselEn")}, 300, HABER_YAS), sira))
        for c in sira:
            c["videoArandi"] = c.get("videoArandi", 0) + 1
        l = [(c, a) for c, a in ((c, [x for x in a if ortak(c, x["b"]) >= 2]) for c, a in zip(sira, adaylar)) if a]
        n = 0
        for i in range(0, len(l), 10):
            r = gemini_sor.sor(
                "Her haber için adaylardan, haberdeki OLAYIN ya da ürünün KENDİSİNİ gösteren tek kısa videoyu seç.\n"
                "gun: videonun kaç günlük olduğu. Aynı yer, kişi, hayvan, film ya da oyun ve AYNI OLAY olmalı; konuşma, analiz ve yorum haberine video seçme; benzer ama başka olay, eski tarihli olay, yorumcu tepkisi, söylenti ve hayran montajı olmaz. En ufak kuşkuda v boş kalsın: yanlış video hiç video olmamasından kötüdür.\n"
                'SADECE JSON: {"l":[{"i":0,"v":""}]}\n' + json.dumps([{"i": j, "haber": f"{c['title']}. {c['summary'][:220]}", "adaylar": a} for j, (c, a) in enumerate(l[i:i + 10])], ensure_ascii=False),
                anahtar, {"temperature": 0, "maxOutputTokens": 6000}, guclu=True)
            r = r.get("l") if isinstance(r, dict) else r
            for x in r or []:
                if not isinstance(x, dict) or not isinstance(x.get("i"), int) or not 0 <= x["i"] < len(l[i:i + 10]):
                    continue
                c, a = l[i + x["i"]]
                v = next((y for y in a if y["v"] == x.get("v")), None)
                kanal = gomulur(v["v"]) if v else ""
                if kanal:
                    c["kisaVideo"] = {"video": v["v"], "baslik": v["b"], "kanal": kanal[:60]}
                    n += 1
                    print("HABER VİDEOSU", c["title"], "|", kanal, "|", v["b"], "|", v["v"])
        print(f"Haber videosu: {len(sira)} haberde arandı, {n} bulundu")
    except Exception as e:
        print(f"[WARN] Haber videoları: {type(e).__name__} {e}")


def buyut(eski, haberler, anahtar):
    """Havuza yeni konular ekler; bir aksilikte eski havuz aynen kalır."""
    if not anahtar:
        return eski
    try:
        konular = konu_sec([x["ad"] for x in eski], haberler, HIZLI if len(eski) < DOLU else YAVAS, anahtar)
        with concurrent.futures.ThreadPoolExecutor(4) as ex:
            for k, aday in zip(konular, ex.map(ara, konular)):
                k["aday"] = aday
        konular = [k for k in konular if k["aday"]]
        secim = {}
        for i in range(0, len(konular), 12):
            secim.update({i + j: v for j, v in video_sec(konular[i:i + 12], anahtar).items()})
        yeni = []
        for i, k in enumerate(konular):
            a = next((x for x in k["aday"] if x["v"] == secim.get(i)), None)
            kanal = gomulur(a["v"]) if a else ""
            if kanal:
                yeni.append({"ad": k["ad"], "video": a["v"], "baslik": a["b"], "kanal": kanal[:60], "dil": a["dil"], "ts": int(time.time() * 1000)})
        print(f"Açıklayan video: {len(konular)} konudan {len(yeni)} yeni, havuz {len(eski) + len(yeni)}")
        for x in yeni:
            print("AÇIKLAYAN", x["ad"], "|", x["dil"], "|", x["kanal"], "|", x["baslik"], "|", x["video"])
        # Havuzun eski üyelerinden her taramada rastgele bir bölümü yeniden sınanır
        yokla = random.sample(eski, min(60, len(eski)))
        kalan = {x["video"] for x in oynayanlar(yokla, lambda x: x["video"])}
        eski = [x for x in eski if x not in yokla or x["video"] in kalan]
        return (eski + yeni)[-600:]
    except Exception as e:
        print(f"[WARN] Açıklayan videolar: {type(e).__name__} {e}")
        return eski
