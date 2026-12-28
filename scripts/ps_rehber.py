"""Kupa rehberi: PowerPyx'in açık sayfalarından yol haritası, kupa notları ve toplanabilirlerin yer listesi okunur.
Sayfalar kişisel kullanım için bir kez okunur, sonuç yalnız Firestore'daki kişisel kayda yazılır; depoya ve günlüğe sayfa metni girmez.
Resimler kopyalanmaz: telefonda kaynağın kendi adresinden, kaynak bağlantısıyla gösterilir."""
import hashlib
import html
import re
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

import ps_magaza as m

KOK = "https://www.powerpyx.com/"
UA = "Mozilla/5.0 (compatible; personal-guide-reader/1.0)"
TUS = {"square": "□", "sq": "□", "triangle": "△", "tri": "△", "circle": "○", "cross": "✕", "x": "✕", "touchpad": "dokunmatik yüzey"}
PARCA = re.compile(r"collectib|location", re.I)
PARCA_DEGIL = re.compile(r"trophy-guide|roadmap|review|wiki|cheats|release|pre-?order|how-to|best-|choices|showcase|weapon|vendor|merchant|stores?-|shops?-|salon|studio|pay-n-spray|garage", re.I)
HARITA = re.compile(r"(?:world|full|complete)-map(?:-|$)", re.I)


class Okur:
    """Kaynağı yormadan okur: istekler arasında en az bir saniye, çalışma başına sınırlı sayfa."""

    def __init__(self, en_cok=150, ara=1.0):
        self.kalan, self.ara, self.son = en_cok, ara, 0.0

    def al(self, url):
        if not url.startswith(KOK) or self.kalan <= 0:
            return ""
        self.kalan -= 1
        time.sleep(max(0, self.ara - (time.time() - self.son)))
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=25) as r:
                return r.read(3_000_000).decode("utf-8", "replace") if r.geturl().startswith(KOK) else ""
        finally:
            self.son = time.time()


# ---- sayfayı satırlara çevirme ----
def govde(s):
    """Yazının kendisi: yorumlar, kenar çubuğu ve altlık dışarıda kalır."""
    a = s.find('class="entry-content"')
    if a < 0:
        return ""
    son = [i for i in (s.find(x, a) for x in ('class="prevnextmd_wrapper"', 'class="entry-comments"', 'id="comments"', 'class="swp-content-locator"', '<footer class="entry-footer"', 'class="comment-list"')) if i > 0]
    return s[s.find(">", a) + 1:min(son, default=len(s))]


def duz_yazi(s):
    s = re.sub(r"<img[^>]*?/smilies/([a-z0-9_-]+)\.\w+[^>]*>", lambda x: f" {TUS.get(x[1], x[1].upper())} ", s)
    s = html.unescape(re.sub(r"<[^>]+>", "", s)).replace("\xa0", " ")
    return re.sub(r"\s+", " ", s).strip()


def satirlar(s):
    """[(tür, değer)]: b başlık, y yazı, r resim, v video."""
    s = re.sub(r"(?s)<(script|style|noscript|svg)\b.*?</\1>|<!--.*?-->", "", s)
    s = re.sub(r"<img[^>]*?/smilies/([a-z0-9_-]+)\.\w+[^>]*>", lambda x: f" {TUS.get(x[1], x[1].upper())} ", s)
    out = []

    def resim(x):
        u = re.search(r'(?:data-src|src)="([^"]+)"', x[0])
        u = html.unescape(u[1]) if u else ""
        u = "https:" + u if u.startswith("//") else u
        ad = u.rsplit("/", 1)[-1]
        if not re.fullmatch(re.escape(KOK) + r"wp-content/uploads/[\w./%-]+\.(?:jpe?g|png|webp)", u) or re.fullmatch(r"(?:\d+_)?trophy\.png|.*trophy-guide.*", ad):
            return ""
        return f"\n\x01{re.sub(r'-[0-9]{2,4}x[0-9]{2,4}(?=[.][a-z]+$)', '', u)}\n"

    def video(x):
        y = re.search(r"youtube(?:-nocookie)?\.com/embed/([\w-]{11})", x[0])
        return f"\n\x02{y[1]}\n" if y else ""
    s = re.sub(r"<iframe[^>]*>", video, re.sub(r"<img[^>]*>", resim, s))
    s = re.sub(r"(?s)<h[1-6][^>]*>(.*?)</h[1-6]>", lambda x: "\n\x03" + re.sub(r"\s*\n\s*", " ", x[1]).replace("\x01", "\n\x01") + "\n", s)
    s = re.sub(r"</?(?:p|br|div|li|ul|ol|tr|td|table|tbody|blockquote)\b[^>]*>", "\n", s)
    for x in s.split("\n"):
        y = duz_yazi(x)
        if not y:
            continue
        tur = {"\x01": "r", "\x02": "v", "\x03": "b"}.get(y[0])
        y = y.lstrip("\x01\x02\x03").strip()
        if y:
            out.append((tur or "y", y))
    return out


# ---- toplanabilirler ----
SAYAC = re.compile(r"^[\w’' &/()-]{2,40}:\s*\d+\b.{0,30}$")
YER = re.compile(r"^(?:Sub-?Chapter|Objective|Chapter|Region|Area|Location|Quest|Mission|Level)\s*:\s*(.+)$", re.I)


def baslik_mi(s):
    return bool(re.search(r"#\s?\d+|^\d{1,3}[.)]\s+\D", s)) and len(s) <= 130


def tur_ad(baslik):
    """'Hugo's Herbarium #2 (Flower 2/5): Chamomile' -> (Hugo's Herbarium, Chamomile)"""
    b = re.sub(r"\s+", " ", baslik).strip(" :–-")
    x = re.match(r"^(?:#\s?\d+\s*[:–-]|\d{1,3}[.)]\s)\s*(.+)$", b)
    if x:
        return "", x[1].strip()
    x = re.match(r"^(.*?)\s*#\s?\d+[^:–]*(?:[:–]\s*(.+))?$", b) or re.match(r"^([^:–]{2,40}?)\s*(?:–|:| - )\s*(.+)$", b)
    if not x or not x[1].strip():
        return "", b
    ad = (x[2] or "").strip()
    return x[1].strip(" :–-"), ad if ad.count("(") == ad.count(")") else ad.strip("() ")


def parcalar(sayfa, kok):
    """Bir sayfadaki yerler: [{bolum, id, tur, ad, yer, en, r}]. Her yer bir başlık, bir tarif ve ekran görüntülerinden oluşur."""
    out, bolum, acik, resimden, gorulen = [], "", None, True, {}

    def kapat():
        nonlocal acik
        # Bazı kaynaklarda yerin tarifi yok, yalnız numarası ya da "ad – Bölge > Yer" başlığı ve resmi var.
        if acik and (acik["r"] or acik.get("_no")) and (len(acik["en"]) > 25 or acik["r"] and (acik.get("_no") or " > " in acik["_b"])) and not (not acik.get("_no") and re.search(r"\bOverview\W*$", acik["_b"])):
            sira = re.search(r"#\s?(\d+)|^(\d{1,3})[.)]\s", acik["_b"])
            b = acik.pop("_b")
            k = re.match(r"^(.*?)\s+[–—-]\s+([^–—]*\s>\s.*)$", b)
            if k:
                b, acik["yer"] = k[1], acik["yer"] or k[2].strip()[:120]
            t, ad = tur_ad(b)
            if sira:
                acik["no"] = int(sira[1] or sira[2])
            acik.pop("_no", None)
            if not t and re.fullmatch(r"(?:walkthrough|locations?|how to (?:get|reach)(?: it)?|guide)", ad, re.I):
                ad = acik["bolum"]
            iz = f"{kok}|{acik['bolum']}|{t}|{ad}|{acik['en'][:60]}"
            gorulen[iz] = gorulen.get(iz, 0) + 1
            acik.update(tur=t, ad=ad, id=hashlib.sha1(f"{iz}|{gorulen[iz]}".encode()).hexdigest()[:6], en=acik["en"][:1400], r=acik["r"][:4])
            out.append(acik)
        acik = None

    def ac(b):
        nonlocal acik, resimden
        kapat()
        acik, resimden = {"bolum": bolum, "_b": b, "_no": baslik_mi(b), "yer": "", "en": "", "r": []}, False
    for tur, x in sayfa:
        if tur == "b":
            if baslik_mi(x):
                ac(x)
            else:
                kapat()
                bolum, resimden = x[:90], True
        elif tur == "r":
            if acik and x not in acik["r"]:
                acik["r"].append(x)
            resimden = True
        elif tur == "y":
            if SAYAC.match(x) and not (acik and YER.match(x)):
                continue
            y = YER.match(x)
            # "#3 – Ad – Bölge > Yer, tarif" tek satırda: başlık ile tarif ayrılır.
            u = re.match(r"^(#\s?\d+\s*[–:-]\s*.{2,90}?)\s+[–—-]\s+([^–—>]{2,60}>[^,]{2,60}),\s*(.{10,})$", x)
            if u:
                ac(u[1])
                acik["yer"], acik["en"] = u[2].strip(), u[3]
                continue
            # Yeni yer: numaralı kısa başlık ya da resimlerden sonra gelen kısa, noktasız satır.
            if not y and (baslik_mi(x) and not x.endswith(".") or resimden and len(x) <= 110 and not re.search(r"[.!?]$", x)):
                ac(x)
            elif acik is None or resimden and acik["r"]:
                kapat()
            elif y:
                acik["yer"] = " · ".join(filter(None, [acik["yer"], y[1].strip()]))[:120]
            else:
                acik["en"] = (acik["en"] + " " + x).strip()
    kapat()
    return out


def kac_yer(sayfa):
    """Kaynağın kendi söylediği sayı; bizim okuduğumuzla karşılaştırılır."""
    for _, x in sayfa[:12]:
        y = re.search(r"\b(?:contains?|has|are)\s+(\d{1,4})\s+(?:[\w’'-]+\s+){0,4}?(?:collectib|location)", x, re.I)
        if y:
            return int(y[1])
    return 0


# ---- yol haritası ----
def sayi(s):
    y = re.search(r"\d+(?:[.,]\d+)?", str(s or ""))
    return float(y[0].replace(",", ".")) if y else 0


def kunye(sayfa):
    """Sayfanın üstündeki özet: zorluk, süre, çevrim içi kupa, kaçırılabilir ve hatalı kupalar."""
    al, k = {}, {}
    for _, x in sayfa[:60]:
        y = re.match(r"^([^:?]{6,60}\??)\s*:\s*(.+)$", x)
        if y:
            al.setdefault(y[1].strip().lower(), y[2].strip())

    def bul(*ad):
        return next((v for a, v in al.items() if any(z in a for z in ad)), "")
    sure = [float(n) for n in re.findall(r"\d+", re.sub(r"\([^)]*\)", "", bul("amount of time", "time to platinum")))][:2]
    k["zor"] = sayi(bul("trophy difficulty", "platinum difficulty"))
    k["saat"] = [min(sure), max(sure)] if sure else []
    k["toplam"], k["cevrim"] = int(sayi(bul("offline troph"))), int(sayi(bul("online troph")) if bul("online troph") else 0)
    # "offline" sözü "online" aramasına takılmasın.
    c = next((v for a, v in al.items() if a.startswith("online troph")), "")
    k["cevrim"], k["cevrimYazi"] = int(sayi(c)), c[:300]
    k["kacirYazi"], k["hataYazi"] = bul("missable")[:700], bul("glitched", "bugged")[:700]
    k["kacir"] = int(sayi(k["kacirYazi"]))
    k["zorluk"] = bul("difficulty affect")[:200]
    k["oyun"] = int(sayi(bul("minimum playthrough")))
    # Yalnız platinin bugün hiç alınamadığını söyleyen cümle sayılır; "nadiren takılabilir" uyarısı sayılmaz.
    k["kapali"] = bool(re.search(r"platinum[^.]{0,60}(?:unobtainable|no longer (?:be )?(?:obtain|possible)|impossible)|servers? (?:have been |has been |were |are |is |got )?(?:shut|closed|offline|taken down)", " ".join((k["cevrimYazi"], k["hataYazi"], k["kacirYazi"])), re.I))
    return k if k["zor"] or k["saat"] else {}


def adimlar(sayfa):
    out = []
    for tur, x in sayfa:
        if tur == "b":
            y = re.match(r"^Step\s*(\d+)\s*[:–-]?\s*(.*)$", x, re.I)
            if y:
                out.append({"ad": y[2][:160], "en": ""})
            elif out:
                if re.search(r"trophy guide", x, re.I):
                    break
                out[-1]["en"] += f" {x}."
        elif tur == "y" and out and not re.match(r"^(?:Useful )?Tips", x):
            out[-1]["en"] = (out[-1]["en"] + " " + x).strip()[:2500]
    return out


def kupa_notlari(s):
    """Rehber tablosu: {sade ad: {en, v}}"""
    out, ad = {}, ""
    for satir in re.findall(r"(?s)<tr[^>]*>(.*?)</tr>", s):
        h = re.findall(r"(?s)<td([^>]*)>(.*?)</td>", satir)
        if len(h) >= 2 and "colspan" not in h[0][0]:
            ad = sade(duz_yazi(re.split(r"<br\s*/?>|</p>|</strong>\s*<", h[1][1].strip(), maxsplit=1)[0]))
            if ad:
                out[ad] = {"en": "", "v": ""}
        elif h and ad:
            l = satirlar(h[0][1])
            out[ad]["en"] = (out[ad]["en"] + " " + " ".join(x for t, x in l if t in "yb")).strip()[:1800]
            out[ad]["v"] = out[ad]["v"] or next((x for t, x in l if t == "v"), "")
    return {k: v for k, v in out.items() if v["en"]}


sade = (lambda a: re.sub(r"[^a-z0-9]+", "", html.unescape(str(a or "")).lower().replace("’", "").replace("&", "and")))


# ---- doğru sayfayı bulma ----
def oyun_adi(baslik):
    b = re.split(r"\bTrophy Guide|\bAchievement Guide", html.unescape(baslik), flags=re.I)[0]
    return m.duz(re.sub(r"\(?\b20[012]\d\)?|\bPS5\b|\bmarvel[’']?s\b", " ", b, flags=re.I))


def bul(okur, ad, kupalar=()):
    """Oyunun yol haritası: (adres, sayfa). Doğru oyun olduğu kupa adlarından, kupa adı bilinmiyorsa oyun adının birebir tutmasından anlaşılır:
    yanlış oyunun rehberi hiç rehber olmamasından kötüdür."""
    hedef, bizim = oyun_adi(ad), {sade(x) for x in kupalar} - {""}
    if not hedef:
        return "", ""

    def dogru(s):
        if bizim:
            return len(bizim & set(kupa_notlari(govde(s)))) >= 0.6 * len(bizim)
        b = re.search(r'(?s)<h1[^>]*class="entry-title"[^>]*>(.*?)</h1>', s)
        return bool(b) and oyun_adi(duz_yazi(b[1])) == hedef
    kisa = re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", re.sub(r"[™®’']", "", ad)).encode("ascii", "ignore").decode().lower()).strip("-")
    denenen = f"{KOK}{kisa}-trophy-guide-roadmap/"
    try:
        s = okur.al(denenen)
        if dogru(s):
            return denenen, s
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise
    s = okur.al(KOK + "?" + urllib.parse.urlencode({"s": re.sub(r"[™®]", "", ad) + " trophy guide"}))
    aday = [u for u, b in re.findall(r'class="entry-title-link"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', s)
            if "trophy-guide" in u and "dlc" not in u and u != denenen and (set(hedef.split()) <= set(oyun_adi(duz_yazi(b)).split()) if bizim else oyun_adi(duz_yazi(b)) == hedef)]
    for u in aday[:3]:
        s = okur.al(u)
        if dogru(s):
            return u, s
    return "", ""


def baglar(s, url):
    """Aynı oyunun yer listeleri: yol haritasında bağlantısı verilen sayfalar."""
    kok = re.sub(r"-(?:trophy-guide|all-|collectib|chapter-|part-).*$", "", url.rstrip("/").rsplit("/", 1)[-1])
    out = []
    ara = kok[:max(6, len(kok) - 4)]
    # Yer sayfaları kimi oyunda kısa adla açılır (gta-6-grand-theft-auto-vi rehberi, gta-6-all-... sayfaları). Uzun adla hiç sayfa yoksa baştan kısaltılır.
    bag = [u.rstrip("/").rsplit("/", 1)[-1] for u in re.findall(r'href="(' + re.escape(KOK) + r'[^"#?]+)', s)]
    bag = [a for a in bag if PARCA.search(a) and not PARCA_DEGIL.search(a)]
    while not any(a.startswith(ara) for a in bag) and kok.count("-") > 1:
        kok = kok.rsplit("-", 1)[0]
        ara = kok + "-"
    for u, _ in re.findall(r'(?s)<a[^>]*href="([^"#?]+)[^"]*"[^>]*>(.*?)</a>', s):
        u = u.rstrip("/") + "/"
        ad = u.rstrip("/").rsplit("/", 1)[-1]
        if u.startswith(KOK) and "/wp-content/" not in u and ad.startswith(ara) and PARCA.search(ad) and not PARCA_DEGIL.search(ad) and u not in out and u.rstrip("/") != url.rstrip("/"):
            out.append(u)
    return out


def konusu(ad, url):
    """'Horizon Forbidden West All Black Box Locations' -> 'Black Box'"""
    oyun = re.sub(r"-(?:trophy-guide).*$", "", url.rstrip("/").rsplit("/", 1)[-1]).replace("-", " ")
    b = re.sub(r"[’':!]", "", ad)
    if b.lower().startswith(oyun):
        b = b[len(oyun):]
    b = re.sub(r"\([^)]*\)|\b(?:All|Locations?|Guide|Solutions?|Walkthrough|Collectibles?)\b|&(?=\s*$)", " ", b, flags=re.I)
    return re.sub(r"\s+", " ", b).strip(" –-&,")[:40]


# Büyük açık dünya oyunlarında liste sayfası 50'yi geçiyor; sınır dar kalırsa sondaki listeler sessizce düşer.
SAYFA = 90


def rehber(okur, url, ham, en_cok=SAYFA):
    """Ham rehber: {url, k: künye, adim, kupa, top: [{url, ad, soyledi, l}]}"""
    s = govde(ham)
    sayfa = satirlar(s)
    k = kunye(sayfa)
    if not k:
        return None
    sira, gorulen, izler, top = baglar(s, url), set(), set(), []
    dizin = []
    while sira and len(gorulen) < en_cok:
        u = sira.pop(0)
        if u in gorulen:
            continue
        gorulen.add(u)
        try:
            alt = okur.al(u)
        except Exception:
            continue
        ic = govde(alt)
        l = satirlar(ic)
        p = parcalar(l, u)
        # Aynı sayfaya iki ayrı adresten gidilebiliyor.
        iz = tuple(x["en"][:80] for x in p)
        n = kac_yer(l)
        if (len(p) >= 2 or p and n == len(p)) and iz not in izler:
            izler.add(iz)
            b = re.search(r'(?s)<h1[^>]*class="entry-title"[^>]*>(.*?)</h1>', alt)
            ad = duz_yazi(b[1])[:120] if b else ""
            konu = konusu(ad, url)
            for x in p:
                x["tur"] = x["tur"] or konu
            # Kaynağın verdiği sayının çok altında kalan liste eksik okunmuştur: yanlış "bitti" dememek için yalnız bağlantısı verilir.
            top.append({"url": u, "ad": ad, "konu": konu, "soyledi": n, "l": p if len(p) >= 0.6 * n else []})
        # Dizin sayfası bölüm sayfalarına götürür; bölümler oradaki sırayla dizilir.
        alt_bag = [x for x in baglar(ic, u) if "collectib" in x]
        dizin = alt_bag if len(alt_bag) > len(dizin) and len(alt_bag) > 3 else dizin
        sira += [x for x in alt_bag if x not in gorulen and x not in sira]
    # Bütün listeler oyunun kısa adıyla başlıyorsa ("GTA 6 ...") o ek atılır.
    ilk = [t["konu"].split() for t in top if t["konu"]]
    ortak = 0
    while len(ilk) > 3 and all(len(x) > ortak + 1 for x in ilk) and len({x[ortak] for x in ilk}) == 1:
        ortak += 1
    for t in top if ortak else []:
        yeni_ad = " ".join(t["konu"].split()[ortak:])
        for x in t["l"]:
            x["tur"] = yeni_ad if x["tur"] == t["konu"] else x["tur"]
        t["konu"] = yeni_ad
    top.sort(key=lambda t: dizin.index(t["url"]) if t["url"] in dizin else 99)
    # Hepsini bir arada anlatan sayfa ile tür tür sayfalar aynı yerleri verir; resimleri başka listelerde olan liste düşer.
    for t in sorted(top, key=lambda t: -len(t["l"])):
        r = {x["r"][0] for x in t["l"] if x["r"]}
        baska = {x["r"][0] for y in top if y is not t for x in y["l"] if x["r"]}
        if r and len(r & baska) >= 0.7 * len(r):
            top.remove(t)
    if sira:
        print(f"[WARN] Rehber: {len(sira)} liste sayfası sınıra takıldı")
    return {"url": url, "k": k, "adim": adimlar(sayfa), "kupa": kupa_notlari(s), "top": top, "harita": harita(okur, s), "sayfa": en_cok}


def harita(okur, s):
    """Rehberin bütün harita sayfası varsa: {url, r: [resim]}"""
    for u in dict.fromkeys(re.findall(r'<a[^>]*href="(' + re.escape(KOK) + r'[^"#?]+)"', s)):
        if HARITA.search(u.rstrip("/")) and "/wp-content/" not in u:
            try:
                r = [x for t, x in satirlar(govde(okur.al(u))) if t == "r"][:4]
            except Exception:
                continue
            if r:
                return {"url": u, "r": r}
    return None
