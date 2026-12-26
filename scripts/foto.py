"""Akış kartının fotoğrafı: aynı haberin adaylarını ölçer, tam ekranda en net duracak olanı seçer.

Tam ekran kartta fotoğraf yüksekliğe göre büyür; bu yüzden ölçü genişlik değil kısa kenardır.
"""
import concurrent.futures
import html
import re
import struct
import urllib.request

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
YETER = 900  # bu yükseklikten sonrası gözle ayırt edilmez, ilk aday (haberin kendi fotoğrafı) kalır
EN_COK_PIKSEL = 4_000_000  # daha büyüğü telefonun belleğini zorlar
# Üstüne kaynak logosu ya da yazı basılmış paylaşım görselleri
DAMGALI = re.compile(r"branded_news|overlay-base64|/overlay|social-?share|default[-_]?(?:og|image)|logo", re.I)


def boyut_coz(b):
    """Dosyanın başından (genişlik, yükseklik) okur; tanınmazsa (0, 0)."""
    if b[:8] == b"\x89PNG\r\n\x1a\n" and len(b) >= 24:
        return struct.unpack(">II", b[16:24])
    if b[:6] in (b"GIF87a", b"GIF89a") and len(b) >= 10:
        return struct.unpack("<HH", b[6:10])
    if b[:4] == b"RIFF" and b[8:12] == b"WEBP" and len(b) >= 30:
        tur = b[12:16]
        if tur == b"VP8X":
            return 1 + int.from_bytes(b[24:27], "little"), 1 + int.from_bytes(b[27:30], "little")
        if tur == b"VP8 ":
            g, y = struct.unpack("<HH", b[26:30])
            return g & 0x3FFF, y & 0x3FFF
        if tur == b"VP8L":
            n = int.from_bytes(b[21:25], "little")
            return (n & 0x3FFF) + 1, ((n >> 14) & 0x3FFF) + 1
    if b[:2] == b"\xff\xd8":
        i = 2
        while i + 9 < len(b):
            if b[i] != 0xFF:
                i += 1
                continue
            m = b[i + 1]
            if m == 0xFF:
                i += 1
            elif m in (0x01, *range(0xD0, 0xDA)):
                i += 2
            elif 0xC0 <= m <= 0xCF and m not in (0xC4, 0xC8, 0xCC):
                y, g = struct.unpack(">HH", b[i + 5:i + 9])
                return g, y
            else:
                i += 2 + struct.unpack(">H", b[i + 2:i + 4])[0]
    return 0, 0


def olc(url):
    try:
        r = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "image/webp,image/*,*/*;q=0.8", "Range": "bytes=0-196607"})
        with urllib.request.urlopen(r, timeout=8) as y:
            return boyut_coz(y.read(196608))
    except Exception:
        return 0, 0


def neden(url):
    """Ölçülemeyen fotoğraf için deneme çıktısı: sunucunun cevabı ve dosyanın ilk baytları."""
    try:
        r = urllib.request.Request(url, headers={"User-Agent": UA, "Range": "bytes=0-1023"})
        with urllib.request.urlopen(r, timeout=8) as y:
            return y.status, y.headers.get("Content-Type"), y.read(24)
    except Exception as e:
        return f"{type(e).__name__} {e}"


def buyukleri(u):
    """Aynı fotoğrafın bilinen geniş adresleri, büyükten küçüğe; sonda adresin kendisi. Tutmayan adres ölçümde elenir."""
    l = []
    if re.search(r"ichef\.bbci\.co\.uk/(?:ace/(?:ws|standard)|news)/\d+/", u):
        l = [re.sub(r"(ichef\.bbci\.co\.uk/(?:ace/(?:ws|standard)|news))/\d+/", rf"\1/{g}/", u) for g in (1536, 1024, 800)]
    elif re.search(r"euronews\.com/.*/\d+x\d+_", u):
        l = [re.sub(r"/\d+x\d+_", f"/{b}_", u) for b in ("1920x1080", "1200x675")]
    elif "static01.nyt.com" in u:
        l = [re.sub(r"-(?:mediumSquareAt3X|mediumThreeByTwo\d+|articleLarge|thumb\w+|facebookJumbo)(?:-v\d+)?\.", f"-{b}.", u) for b in ("superJumbo", "jumbo")]
    elif "s.france24.com" in u:
        l = [re.sub(r"/w:\d+/", "/w:1920/", u)]
    elif "images.ntv.com.tr" in u:
        l = [re.sub(r"width=\d+&height=\d+", "width=1920&height=1080", u)]
    elif "geoim.bloomberght.com" in u:
        l = [re.sub(r"/\d+x\d+$", "/1920x1080", u)]
    elif re.search(r"(?:variety|deadline)\.com/wp-content/", u):  # aslı bazen 6000 piksel
        l = [re.sub(r"\?.*$", "", u) + "?w=1600"]
    elif "newscientist.com/wp-content/" in u:
        l = [re.sub(r"//\w+\.newscientist|\?.*$", lambda m: "//images.newscientist" if m[0].startswith("//") else "", u) + "?width=1600"]
    return list(dict.fromkeys([*l, u]))


def sec(adaylar):
    """adaylar: önem sırasıyla adresler. (adres, genişlik, yükseklik) döndürür; hiçbiri ölçülemezse ilk aday, 0, 0."""
    temiz = list(dict.fromkeys(html.unescape(u) for u in adaylar if u and u.startswith("http")))
    if not temiz:
        return "", 0, 0
    en_iyi, dev = ("", 0, 0), set()
    # Damgalı görseller yalnız başka fotoğraf yoksa ya da ötekiler çok küçükse kullanılır.
    for u in sorted(temiz, key=lambda x: bool(DAMGALI.search(x))):
        for b in buyukleri(u):
            g, y = olc(b)
            if g * y > 3 * EN_COK_PIKSEL:
                dev.add(u)
            if not g or g * y > EN_COK_PIKSEL or not 0.4 <= g / y <= 3.2:
                continue
            esik = 2 if DAMGALI.search(b) else 1.25 if en_iyi[0] else 0
            if y > en_iyi[2] * esik:
                en_iyi = (b, g, y)
            break
        if en_iyi[2] >= YETER:
            break
    # Küçüğü bulunamayan dev fotoğraf hiç gösterilmez: birkaçı telefonda uygulamayı kapattırabilir.
    return en_iyi if en_iyi[0] else (next((u for u in temiz if u not in dev), ""), 0, 0)


def hepsine(kartlar, og=None, eski=None):
    """Kartların `image` alanını en net adayla değiştirir, `gh` alanına [genişlik, yükseklik] yazar.

    og: kart kimliği -> haberin sayfasındaki paylaşım görseli. eski: önceki turda ölçülen fotoğraflar yeniden indirilmesin diye kart kimliği -> kart.
    """
    og, eski = og or {}, eski or {}

    def isle(c):
        ham = [c.get("image"), og.get(c["id"]), *[p.get("img") for p in c.get("parcalar") or []]]
        e = eski.get(c["id"])
        if e and e.get("gh") and e["gh"][1] and len(e.get("parcalar") or []) == len(c.get("parcalar") or []):
            return c, (e["image"], *e["gh"])
        return c, sec(ham)

    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as ex:
        for c, (u, g, y) in ex.map(isle, kartlar):
            c["image"] = u
            c["gh"] = [g, y] if g else None
    return kartlar
