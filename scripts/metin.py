"""Haberin sayfasından tam metni çıkarır: paragraflar, ara başlıklar, liste maddeleri ve galeri yazıları.

Liste haberlerinde ("en iyi oyunlar", "yılın sözleri") asıl bilgi paragrafta değil ara başlıkta, maddede ya da galeri altındadır.
"""
import html
import json
import re

GURULTU = ("çerez", "cookie", "abone ol", "tüm hakları saklıdır", "copyright", "reklam", "bizi takip edin", "gizlilik politikası",
           "sign up", "subscribe", "newsletter", "privacy policy", "all rights reserved", "affiliate", "read more:", "related stories", "advertisement")
BASLIK_DEGIL = re.compile(r"^(?:related|read more|more stories|most popular|trending|share|comments?|latest|recommended|ilgili|yorumlar|etiketler|paylaş|son haberler|çok okunanlar)\b", re.I)


def duz(parca):
    m = html.unescape(re.sub(r"<[^>]+>", " ", html.unescape(parca or "")))
    return re.sub(r"\s+([,.;:!?])", r"\1", re.sub(r"\s+", " ", m)).strip()


def htmlden(parca, sinir=7000):
    """Belge sırasıyla: paragraf düz, ara başlık "## ", madde "- " ile yazılır."""
    out, gordu, boy = [], set(), 0
    for ad, ic in re.findall(r"<(p|h2|h3|h4|li|figcaption|blockquote)\b[^>]*>([\s\S]*?)</\1>", parca, re.I):
        ad, t = ad.lower(), duz(ic)
        kucuk = t.lower()
        if kucuk in gordu or any(g in kucuk for g in GURULTU):
            continue
        if ad in ("h2", "h3", "h4"):
            if not 3 <= len(t) <= 140 or BASLIK_DEGIL.search(t):
                continue
            t = "## " + t
        elif ad == "li":
            # Menü ve "ilgili haberler" listeleri bağlantılardan oluşur
            if not 12 <= len(t) <= 1600 or len(duz(re.sub(r"<a\b[^>]*>[\s\S]*?</a>", " ", ic))) < max(12, 0.4 * len(t)):
                continue
            t = "- " + t
        elif ad == "figcaption" and len(t) < 60 or len(t) < 30 or len(t) > 1600:
            continue
        gordu.add(kucuk)
        out.append(t)
        boy += len(t)
        if boy >= sinir:
            break
    while out and out[-1].startswith("## "):  # altı boş kalan başlık
        out.pop()
    while out and out[0].startswith("## "):  # metinden önceki başlık yazarın adıdır
        out.pop(0)
    return "\n".join(out)[:sinir]


def _dolas(x):
    if isinstance(x, dict):
        yield x
        for v in x.values():
            yield from _dolas(v)
    elif isinstance(x, list):
        for v in x:
            yield from _dolas(v)


def gomuluden(sayfa, sinir=7000):
    """Sayfaya gömülü veri: haber metni (JSON-LD articleBody) ve galeri yazıları (başlık + açıklama)."""
    en_uzun, galeri = "", []
    for ham in re.findall(r"<script[^>]+type=[\"']application/(?:ld\+)?json[\"'][^>]*>([\s\S]*?)</script>", sayfa, re.I) + re.findall(r"pmcGalleryExports\s*=\s*(\{[\s\S]*?\});?\s*(?:/\*|</script>)", sayfa):
        try:
            veri = json.loads(ham.strip())
        except ValueError:
            continue
        for d in _dolas(veri):
            if isinstance(d.get("articleBody"), str) and len(d["articleBody"]) > len(en_uzun):
                en_uzun = d["articleBody"]
            aciklama = d.get("caption") or d.get("description")
            if d.get("title") and isinstance(d["title"], str) and isinstance(aciklama, str) and ("image" in d or "caption" in d):
                galeri.append(f"## {duz(d['title'])}\n{duz(aciklama)[:500]}")
    return duz(en_uzun)[:sinir], "\n".join(dict.fromkeys(galeri))[:sinir]


def sayfadan(sayfa, sinir=24000):
    temiz = re.sub(r"<(script|style|noscript|svg|header|footer|nav|aside|form)\b[^>]*>[\s\S]*?</\1>", " ", sayfa, flags=re.I)
    adaylar = re.findall(r"<article\b[^>]*>([\s\S]*?)</article>", temiz, re.I) + re.findall(r"<main\b[^>]*>([\s\S]*?)</main>", temiz, re.I)
    govde = max((htmlden(a, sinir) for a in adaylar), key=len, default="")
    if len(govde) < 600:
        govde = max(govde, htmlden(temiz, sinir), key=len)
    json_metin, galeri = gomuluden(sayfa, sinir)
    metin = govde if len(govde) >= 0.7 * len(json_metin) else json_metin
    if galeri and galeri[3:40] not in metin:
        metin = f"{metin[:sinir // 3]}\n{galeri}".strip()
    return metin[:sinir]


def isaretsiz(metin):
    """Ekranda gösterilecek ham metin: başlık ve madde işaretleri olmadan."""
    return re.sub(r"^(?:## |- )", "", metin or "", flags=re.M)
