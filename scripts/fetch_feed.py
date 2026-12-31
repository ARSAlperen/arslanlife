#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ArslanLife 0 TL Limitsiz Akış & Haber Derleyici (GitHub Actions)
- Türkiye & Dünya güvenilir RSS kaynaklarından göstermeye layık TÜM güncel haberleri çeker.
- Aynı olayı anlatan haberleri tek kartta toplar (parcalar), kaynakları sayar (sourceCount).
- Gerçek yayın tarihini (<pubDate>) okur (Son 6 saat filtresi için).
- Bilgi kartlarına "nasıl çalışır" videosu havuzu büyütür (aciklayan.py).
- Seçili kanalların kısa videolarını (kisa_videolar) ekler. Günlük bilgi kartlarını telefon Vikipedi'den alır (js/akis-bilgi.js); Vikipedi sunucudan gelen isteği geri çeviriyor.
- GEMINI_API_KEY tanımlıysa: 2-5 vurucu madde (highlights), tam okuma özeti (deep),
  gerektiğinde İki Açı (bothSides), Zaman Çizelgesi (timeline), Bana Etkisi (personalImpact)
  ve Teknik Terim Sözlüğü (glossary) üretir.
"""
import ast
import concurrent.futures
import email.utils
import hashlib
import html
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path

import aciklayan
import foto
import hayal
import gemini_sor
import haber_kalite
import kanal_video
import metin
from olay import olaylari_topla
from suzgec import kart_mi, konu_mu

ROOT = Path(__file__).resolve().parent.parent
OUT_FILE = ROOT / "data" / "feed.json"
DETAY_FILE = ROOT / "data" / "feed-detay.json"

RSS_SOURCES = [
    ("turkiye", "BBC Türkçe", "https://feeds.bbci.co.uk/turkce/rss.xml"),
    ("turkiye", "NTV Türkiye", "https://www.ntv.com.tr/turkiye.rss"),
    ("turkiye", "TRT Haber", "https://www.trthaber.com/sondakika.rss"),
    ("dunya", "Euronews Türkçe", "https://tr.euronews.com/rss?format=mrss&level=theme&name=news"),
    ("dunya", "NTV Dünya", "https://www.ntv.com.tr/dunya.rss"),
    ("ekonomi", "NTV Ekonomi", "https://www.ntv.com.tr/ekonomi.rss"),
    ("ekonomi", "Bloomberg HT", "https://www.bloomberght.com/rss"),
    ("teknoloji", "NTV Teknoloji", "https://www.ntv.com.tr/teknoloji.rss"),
    ("spor", "TRT Haber", "https://www.trthaber.com/spor_articles.rss"),
    ("teknoloji", "TRT Haber Bilim", "https://www.trthaber.com/bilim_teknoloji_articles.rss"),
    ("teknoloji", "Webrazzi", "https://webrazzi.com/feed/"),
    ("bilim", "ScienceDaily", "https://www.sciencedaily.com/rss/top/science.xml"),
    # Dünya basını: İngilizce gelir, derleyici ya da telefon Türkçeye çevirir.
    ("dunya", "BBC News", "https://feeds.bbci.co.uk/news/world/rss.xml"),
    ("dunya", "The Guardian", "https://www.theguardian.com/world/rss"),
    ("dunya", "Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml"),
    ("dunya", "New York Times", "https://rss.nytimes.com/services/xml/rss/nyt/World.xml"),
    ("dunya", "France 24", "https://www.france24.com/en/rss"),
    # Hobi kaynakları: sınırları ve konuları HOBI tablosunda.
    ("ilginc", "Beyazperde", "https://www.beyazperde.com/rss/haberler.xml"),
    ("ilginc", "Variety", "https://variety.com/v/film/feed/"),
    ("ilginc", "Variety", "https://variety.com/v/tv/feed/"),
    ("ilginc", "Deadline", "https://deadline.com/v/film/feed/"),
    ("ilginc", "Deadline", "https://deadline.com/v/tv/feed/"),
    ("ilginc", "The Guardian Film", "https://www.theguardian.com/film/rss"),
    ("teknoloji", "IGN", "https://feeds.feedburner.com/ign/games-all"),
    ("teknoloji", "Eurogamer", "https://www.eurogamer.net/feed"),
    ("teknoloji", "PlayStation Blog", "https://blog.playstation.com/feed/"),
    ("ilginc", "Polygon", "https://www.polygon.com/feed/"),
    ("teknoloji", "Oyungezer", "https://oyungezer.com.tr/rss"),
    ("spor", "Motorsport", "https://www.motorsport.com/rss/f1/news/"),
    ("spor", "BBC Sport", "https://feeds.bbci.co.uk/sport/formula1/rss.xml"),
    ("teknoloji", "The Verge", "https://www.theverge.com/rss/index.xml"),
    ("teknoloji", "Ars Technica", "https://feeds.arstechnica.com/arstechnica/index"),
    ("teknoloji", "Wired", "https://www.wired.com/feed/rss"),
    ("teknoloji", "MIT Technology Review", "https://www.technologyreview.com/feed/"),
    ("bilim", "Quanta Magazine", "https://www.quantamagazine.org/feed/"),
    ("bilim", "New Scientist", "https://www.newscientist.com/feed/home/"),
    ("bilim", "NASA", "https://www.nasa.gov/feed/"),
    ("bilim", "Nature", "https://www.nature.com/nature.rss"),
    ("ilginc", "Pitchfork", "https://pitchfork.com/feed/feed-news/rss"),
    ("ilginc", "The Guardian Kitap", "https://www.theguardian.com/books/rss"),
    ("ilginc", "Atlas Obscura", "https://www.atlasobscura.com/feeds/latest"),
    ("ilginc", "The Guardian Seyahat", "https://www.theguardian.com/uk/travel/rss"),
    ("ilginc", "BBC Travel", "https://www.bbc.com/travel/feed.rss"),
    ("ilginc", "Condé Nast Traveler", "https://www.cntraveler.com/feed/rss"),
    ("ilginc", "Time Out", "https://www.timeout.com/feed.rss"),
    ("ilginc", "Matador", "https://matadornetwork.com/feed/"),
    ("ilginc", "Wanderlust", "https://www.wanderlustmagazine.com/feed/"),
    ("ilginc", "Smithsonian Seyahat", "https://www.smithsonianmag.com/rss/travel/"),
    ("ilginc", "Eater", "https://www.eater.com/rss/index.xml"),
    ("ilginc", "Dezeen", "https://www.dezeen.com/feed/"),
    ("teknoloji", "The Aviationist", "https://theaviationist.com/feed/"),
    ("ilginc", "TRT Haber Kültür Sanat", "https://www.trthaber.com/kultur_sanat_articles.rss"),
]

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

LOW_VALUE_PATTERNS = (
    "burç yorum", "günlük burç", "astroloji", "milli piyango", "sayısal loto",
    "şans topu", "on numara", "süper loto", "foto galeri", "galeri:",
    "kimdir?", "kaç yaşında?", "nereli?", "saat kaçta, hangi kanalda",
    "canlı izle", "şifresiz izle", "ne zaman yayınlanacak", "fragmanı yayınlandı",
)


# Yabancı kaynaktan alınacak en çok haber; hepsi çevrilmesi gereken metin olduğu için sınırlı.
YABANCI = {"ScienceDaily": 10, "BBC News": 8, "The Guardian": 8, "Al Jazeera": 8, "New York Times": 7, "France 24": 7,
           "Variety": 6, "Deadline": 4, "The Guardian Film": 5, "IGN": 10, "Eurogamer": 10, "PlayStation Blog": 5, "Polygon": 6,
           "Motorsport": 8, "BBC Sport": 4, "The Verge": 6, "Ars Technica": 5, "Wired": 4, "MIT Technology Review": 4,
           "Quanta Magazine": 3, "New Scientist": 5, "NASA": 3, "Nature": 3, "Pitchfork": 4, "The Guardian Kitap": 3,
           "Atlas Obscura": 4, "The Guardian Seyahat": 5, "BBC Travel": 6, "Condé Nast Traveler": 6, "Time Out": 4, "Matador": 4, "Wanderlust": 4, "Smithsonian Seyahat": 3, "Eater": 3, "Dezeen": 3, "The Aviationist": 4}

# Hobi kaynağı: (en çok haber, kartın konusu). Konu adı js/akis-ilgi.js SOZLUK ile aynı yazılır; boşsa telefon metinden bulur.
HOBI = {
    # İlgi alanlarında ağırlık büyük dünya kaynaklarında; Türk siteleri yerli gelişmeler için az sayıda kalır.
    **{ad: (YABANCI[ad], konu) for ad, konu in (
        ("Variety", "Sinema ve dizi"), ("Deadline", "Sinema ve dizi"), ("The Guardian Film", "Sinema ve dizi"),
        ("IGN", "Oyunlar"), ("Eurogamer", "Oyunlar"), ("PlayStation Blog", "Oyunlar"), ("Polygon", ""),
        ("Motorsport", "Formula 1"), ("BBC Sport", "Formula 1"), ("The Verge", ""), ("Ars Technica", ""), ("Wired", ""), ("MIT Technology Review", ""),
        ("Quanta Magazine", ""), ("New Scientist", ""), ("NASA", "Uzay"), ("Nature", ""), ("Pitchfork", "Müzik"), ("The Guardian Kitap", "Kitap ve edebiyat"),
        ("Atlas Obscura", "Seyahat"), ("The Guardian Seyahat", "Seyahat"), ("BBC Travel", "Seyahat"), ("Condé Nast Traveler", "Seyahat"), ("Time Out", ""), ("Matador", "Seyahat"),
        ("Wanderlust", "Seyahat"), ("Smithsonian Seyahat", "Seyahat"), ("Eater", "Yemek"), ("Dezeen", "Mimari"), ("The Aviationist", "Havacılık ve savunma"))},
    "Beyazperde": (5, "Sinema ve dizi"), "Oyungezer": (4, "Oyunlar"), "TRT Haber Kültür Sanat": (5, ""),
    "NTV Teknoloji": (6, ""), "TRT Haber Bilim": (6, ""), "Webrazzi": (8, ""),
}
# Oyun ve film sitelerinin haber olmayan yazıları
HOBI_DEGIL = re.compile(r"isim öneri|hile(?:leri|si)|kodları|sistem gereksinim|kaç gb|nasıl (?:yapılır|indirilir|oynanır|alınır)|rehberi|indirim kod|kupon|en iyi \d+|konusu ne|oyuncuları kim|izleme sırası|ne zaman çıkacak\?"
                       r"|\b(?:how to|guide|walkthrough|wordle|connections|hints?|codes?|deals?|discounts?|% off|save \$|gift|quiz|tier list|where to (?:watch|buy)|best .*\b(?:20\d\d|\d+)|\d+ (?:best|classic|great|old)|podcast|newsletter)\b", re.I)

# Seyahat yazısında "en iyi 10" listesi ve rehber işe yarar; elenen reklam, yarışma ve kart tanıtımıdır. Yazılar gün geçince eskimez.
SEYAHAT = {hayal.KAYNAK, "The Guardian Seyahat", "Atlas Obscura", "BBC Travel", "Condé Nast Traveler", "Time Out", "Matador", "Wanderlust", "Smithsonian Seyahat"}
SEYAHAT_DEGIL = re.compile(r"\b(?:hotels?|resorts?|hostels?|spas?|ranch|cruises?|airlines?|airports?|lounges?|quiz\w*|credit cards?|insurance|deals?|discounts?|% off|giveaway|sponsor\w*|newsletter|podcast|e-?sims?|private jets?|gifts?|luggage|what to pack|readers’ favourite|competition|books)\b", re.I)

# Kısa video kanalları: (kanal adresi, görünen ad, tür). Formula 1 kanalı başka uygulamalarda oynatmayı kapattığı için yok.
KANALLAR = [
    ("evrimagaci", "Evrim Ağacı", "bilim"),
    ("barisozcan", "Barış Özcan", "teknoloji"),
    ("BBCNewsTurkce", "BBC News Türkçe", "dunya"),
    ("NASA", "NASA", "bilim"),
    ("TEDEd", "TED-Ed", "ilginc"),
    ("kurzgesagt", "Kurzgesagt", "bilim"),
    ("NatGeo", "National Geographic", "ilginc"),
]


def http_get(url, timeout=11):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", errors="replace")


# Bazı kaynaklar RSS yerine Atom verir (<entry>): ikisi de aynı alanlara çevrilir.
ATOM = "{http://www.w3.org/2005/Atom}"


def oge_oku(root):
    for it in root.findall(".//item"):
        yield {"el": it, "title": it.findtext("title") or "", "desc": it.findtext("description") or "",
               "link": (it.findtext("link") or "").strip(), "pub": it.findtext("pubDate") or ""}
    for it in root.findall(f".//{ATOM}entry"):
        baglar = it.findall(f"{ATOM}link")
        bag = next((b for b in baglar if b.attrib.get("rel", "alternate") == "alternate"), baglar[0] if baglar else None)
        yield {"el": it, "title": it.findtext(f"{ATOM}title") or "",
               "desc": it.findtext(f"{ATOM}summary") or it.findtext(f"{ATOM}content") or "",
               "link": (bag.attrib.get("href", "") if bag is not None else "").strip(),
               "pub": it.findtext(f"{ATOM}published") or it.findtext(f"{ATOM}updated") or ""}


def xml_oku(metin):
    """Bazı siteler başlıkta kaçışsız & ya da görünmez karakter bırakır; bozuk çıkan metin onarılıp bir kez daha okunur."""
    metin = metin.lstrip("\ufeff \r\n")
    try:
        return ET.fromstring(metin)
    except ET.ParseError as hata:
        satir, sutun = hata.position
        print(f"[WARN] Bozuk RSS onarılıyor: {hata} {metin.splitlines()[satir - 1][max(0, sutun - 160):sutun + 20]!r}")
        metin = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", metin)
        # Tırnaksız ve kapatılmamış <enclosure url="…" type=image/jpeg>: yalnız resim adresi alınır
        metin = re.sub(r"<enclosure\b[^>]*?url=[\"']([^\"']+)[\"'][^>]*>(?:\s*</enclosure>)?", r'<enclosure url="\1"/>', metin)
        parca = re.split(r"(<!\[CDATA\[[\s\S]*?\]\]>)", metin)
        parca[::2] = [re.sub(r"&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)", "&amp;", p) for p in parca[::2]]
        # Haberler tek tek okunur: belgenin geri kalanı ya da bir haber bozuk olsa da ötekiler gelir
        kok_el = ET.Element("rss")
        for ham in re.findall(r"<item\b[\s\S]*?</item>", "".join(parca)):
            try:
                kok_el.extend(ET.fromstring(f'<k xmlns:media="http://search.yahoo.com/mrss/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">{ham}</k>'))
            except ET.ParseError:
                continue
        if not len(kok_el):
            raise
        return kok_el


def strip_html(text):
    if not text:
        return ""
    text = html.unescape(text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def parse_pubdate_ms(pub_str, fallback_ms):
    if not pub_str:
        return fallback_ms
    try:
        pub_str = pub_str.strip()
        if re.match(r"\d{4}-\d\d-\d\dT", pub_str):
            dt = datetime.fromisoformat(pub_str.replace("Z", "+00:00"))
        elif re.match(r"\d{4}-\d\d-\d\d \d", pub_str):  # Türk siteleri: dilimi yazılmamış yerel saat
            dt = datetime.fromisoformat(pub_str).replace(tzinfo=timezone(timedelta(hours=3)))
        else:
            dt = email.utils.parsedate_to_datetime(pub_str)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return int(dt.timestamp() * 1000)
    except Exception:
        return fallback_ms


DUR = set("için ile gibi daha kadar sonra önce olan oldu olarak ancak göre bugün yeni türkiye türk açıkladı açıklama dedi etti eden bir ve bu da de ilk son yıl gün ayı aralık ocak kasım 2026 2027 can kaybı çıktı kişi hayatını kaybetti sayısı yükseldi ölü yaralı says said after over into their will who what his her was were not but are how why when out up amid against killed people world year years first two scientists scientist discover discovered researchers study found could may new have has about more than the and for with that this from".split())


def kok(metin):
    """Türkçe ekleri atmak için sözcüğün ilk beş harfi yeter: 'davası', 'davasının' aynı köke düşer."""
    metin = metin.replace("İ", "i").replace("I", "ı").lower()
    return [w[:5] for w in re.findall(r"[a-zçğıöşü0-9]{3,}", metin) if w not in DUR]


def kumele(haberler, esik=0.27):
    """Aynı olayı anlatan haberleri toplar. Başlık iki kat ağırlıklı; az geçen sözcük daha belirleyicidir."""
    torbalar = []
    for h in haberler:
        t = {}
        for w in kok(h["title"]):
            t[w] = t.get(w, 0) + 2
        for w in kok(h["desc"][:260]):
            t[w] = min(3, t.get(w, 0) + 1)
        torbalar.append(t)
    gecen = {}
    for t in torbalar:
        for w in t:
            gecen[w] = gecen.get(w, 0) + 1
    n = max(1, len(torbalar))
    vek = []
    for t in torbalar:
        v = {w: k * math.log(1 + n / gecen[w]) for w, k in t.items()}
        boy = math.sqrt(sum(x * x for x in v.values())) or 1
        vek.append({w: x / boy for w, x in v.items()})
    kumeler = []
    for i, h in enumerate(haberler):
        en, yer = 0, None
        for k in kumeler:
            for j in k:
                ortak = set(vek[i]) & set(vek[j])
                puan = sum(vek[i][w] * vek[j][w] for w in ortak)
                baslik_ortak = len(set(kok(h["title"])) & set(kok(haberler[j]["title"])))
                # Aynı kaynak iki ayrı haber için aynı kalıbı kullanabilir; ondan üç ortak sözcük istenir.
                yeter = baslik_ortak >= (3 if h["source"] == haberler[j]["source"] else 2) and puan >= (0.14 if baslik_ortak >= 3 else esik)
                if puan > en and yeter and abs(h["publishedAt"] - haberler[j]["publishedAt"]) < 4 * 86400000:
                    en, yer = puan, k
        if yer is not None:
            yer.append(i)
        else:
            kumeler.append([i])
    return kumeler


ADRES_TUR = {"dunya": "dunya", "ekonomi": "ekonomi", "spor": "spor", "bilim-teknoloji": "teknoloji", "turkiye": "turkiye", "gundem": "turkiye"}


def tur_bul(tur, adres):
    m = re.search(r"/haber/([a-z-]+)/", adres or "")
    return ADRES_TUR.get(m.group(1), tur) if m else tur


def metin_temizle(t):
    """Fotoğraf künyesi ve abonelik çağrısı habere ait değildir."""
    t = re.sub(r"^\s*Kaynak,\s*[^\n]{0,60}(?:Getty Images|Shutterstock|Reuters|AFP|EPA|Anadolu|Bakanlığı)\s*", "", t or "")
    t = re.sub(r"\[?Foto[gğ]raf\s*:[^\]\n]{0,40}\]", "", t, flags=re.I)
    t = re.sub(r"[^.\n]*(?:WhatsApp'ta|uygulamasını indirin|Haberlerimizi takip etmek)[^.\n]*\.?", "", t)
    return re.sub(r"[ \t]+", " ", t).strip()


def is_worthy_news(title, desc):
    if konu_mu(title) or konu_mu(desc):
        return False
    if not title or len(title) < 16:
        return False
    low = f"{title} {desc}".lower()
    if any(pat in low for pat in LOW_VALUE_PATTERNS):
        return False
    return True


def extract_item_image(item, adres=""):
    adaylar = []
    for tag in ("{http://search.yahoo.com/mrss/}content", "{http://search.yahoo.com/mrss/}thumbnail", "enclosure"):
        for el in item.iter(tag):
            u = urllib.parse.urljoin(adres, html.unescape(el.attrib.get("url") or "").strip())  # bazı siteler yalnız yolu yazar
            if u.startswith("http") and not el.attrib.get("type", "image").startswith(("video", "audio")):
                adaylar.append((int(el.attrib["width"]) if el.attrib.get("width", "").isdigit() else 0, u))
    if adaylar:
        return max(adaylar, key=lambda a: a[0])[1]
    desc = item.findtext("description") or ""
    m = re.search(r'<img[^>]+src=["\'](https?://[^"\']+)["\']', desc, re.I)
    if m:
        return m.group(1)
    return ""


def fetch_article_body_and_og(url):
    if not url or not url.startswith("http"):
        return "", ""
    try:
        page = http_get(url, timeout=9)[:3_000_000]  # bazı sitelerde haber metni sayfanın 600 bininci harfinden sonra başlar
    except Exception:
        return "", ""

    og_img = ""
    for pat in [
        r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\'](https?://[^"\']+)["\']',
        r'<meta[^>]+content=["\'](https?://[^"\']+)["\'][^>]+property=["\']og:image["\']',
    ]:
        m = re.search(pat, page, re.I)
        if m:
            og_img = html.unescape(m.group(1))
            break
    return og_img, metin_temizle(metin.sayfadan(page))


def fallback_highlights_from_text(title, desc, body):
    source_txt = (body or "").replace("\n", " ").strip() or (desc or "").strip()
    if not source_txt:
        return [title]
    sents = [s.strip() for s in re.split(r"(?<=[^\d\s][.!?])\s+(?=[A-ZÇĞİÖŞÜ0-9\"“'])", source_txt) if len(s.strip()) >= 28]
    picks = []
    for s in sents:
        if s.lower() == title.lower():
            continue
        clean = s[:230].rsplit(" ", 1)[0] + "…" if len(s) > 230 else s
        if clean not in picks:
            picks.append(clean)
        if len(picks) >= 4:
            break
    return picks if picks else [source_txt[:220]]


def duz_metin(x):
    """Gemini bazen düz cümle yerine {"date": ..., "event": ...} döndürür; ekrana kod değil "tarih: olay" yazılır."""
    if isinstance(x, dict):
        return ": ".join(str(v).strip() for v in x.values() if isinstance(v, (str, int, float)) and str(v).strip())
    s = str(x or "").strip()
    if s.startswith("{"):
        try:
            return duz_metin(ast.literal_eval(s))
        except (ValueError, SyntaxError):
            return " ".join(re.findall(r":\s*['\"](.+?)['\"]\s*[,}]", s))
    return s


def enrich_single_candidate(raw_item):
    og_img, tam_metin = fetch_article_body_and_og(raw_item["url"])
    body_text = metin.isaretsiz(tam_metin)
    img = raw_item["rss_img"] or og_img
    desc = raw_item["desc"]
    title = raw_item["title"]
    highlights = fallback_highlights_from_text(title, desc, body_text)
    summary = highlights[0] if highlights else (desc[:240] or title)
    deep_fallback = body_text[:1100] if len(body_text) > len(desc) else (desc[:700] or summary)
    sources = raw_item["sources"]
    return {
        "id": raw_item["id"],
        "isNews": True,
        "category": raw_item["category"],
        **({"konu": raw_item["konu"]} if raw_item["konu"] else {}),
        "tags": [raw_item["category"], raw_item["source"].lower()],
        "title": title[:120],
        "highlights": highlights,
        "summary": summary,
        "deep": deep_fallback,
        "why": None,
        "bothSides": None,
        "timeline": [],
        "personalImpact": None,
        "glossary": [],
        "icebreaker": "",
        "source": raw_item["source"],
        "sources": sources,
        "sourceCount": len(sources),
        "timeLabel": "Güncel Haber",
        "url": raw_item["url"],
        "image": img,
        "_og": og_img,
        "publishedAt": raw_item["publishedAt"],
        "dil": "en" if raw_item["source"] in YABANCI else "tr",
        "_rawBody": tam_metin if len(tam_metin) > len(desc) else desc,
    }


BOS_KAYNAK = []  # bu turda hiç haber vermeyen kaynaklar


def fetch_rss_cards(max_per_source=22, hafiza=(), api_key=""):
    BOS_KAYNAK.clear()
    ham = []
    gorulen = set()
    now_ms = int(time.time() * 1000)

    for s_idx, (cat, source_name, url) in enumerate(RSS_SOURCES):
        sinir, konu = HOBI.get(source_name, (max_per_source, ""))
        try:
            root = xml_oku(http_get(url, timeout=13))
            added = 0
            for it in list(oge_oku(root))[:3 * sinir if source_name in HOBI else YABANCI.get(source_name, sinir)]:
                if added >= sinir:
                    break
                it["link"] = urllib.parse.urljoin(url, it["link"])  # "//site/haber" gibi eksik adres
                title, desc = strip_html(it["title"]), metin_temizle(strip_html(it["desc"]))
                if not is_worthy_news(title, desc) or title.lower() in gorulen or it["link"] in gorulen:
                    continue
                if source_name in HOBI and (SEYAHAT_DEGIL if source_name in SEYAHAT else HOBI_DEGIL).search(title):
                    continue
                gorulen.update((title.lower(), it["link"] or title.lower()))
                ham.append({
                    "id": "news-" + hashlib.md5(f"{source_name}:{title}".encode("utf-8")).hexdigest()[:10],
                    "category": tur_bul(cat, it["link"]),
                    "source": source_name,
                    "konu": konu,
                    "title": title,
                    "desc": desc,
                    "url": it["link"],
                    "rss_img": extract_item_image(it["el"], it["link"]),
                    "publishedAt": min(now_ms, parse_pubdate_ms(it["pub"], now_ms - (added * 60000) - (s_idx * 5000))),
                })
                added += 1
            print(f"{source_name} ({cat}): {added} haber")
            if not added:
                BOS_KAYNAK.append(source_name)
        except Exception as e:
            BOS_KAYNAK.append(source_name)
            print(f"[WARN] RSS failed ({source_name}, {cat}): {e}")

    ham = [h for h in ham if now_ms - h["publishedAt"] < (14 if h["source"] in SEYAHAT else 5) * 86400000]
    ham.sort(key=lambda h: h["publishedAt"], reverse=True)
    raw_candidates = []
    olaylar, hafiza = olaylari_topla(ham, kumele(ham), list(hafiza), api_key)
    for olay in olaylar:
        uyeler = [ham[i] for i in olay["uyeler"]]
        bas = max(uyeler, key=lambda h: (len(h["desc"]) > 80, h["publishedAt"]))
        kaynaklar = list(dict.fromkeys(h["source"] for h in uyeler))
        parcalar = [{"source": h["source"], "title": h["title"][:140], "ozet": h["desc"][:320], "url": h["url"], "img": h["rss_img"], "publishedAt": h["publishedAt"]} for h in uyeler]
        raw_candidates.append({**bas, "sources": kaynaklar, "publishedAt": uyeler[0]["publishedAt"], "parcalar": parcalar[:8] if len(parcalar) > 1 else [], "olay": olay["id"], "uyeler": olay["u"]})

    print(f"Collected {len(ham)} news, {len(raw_candidates)} separate events across {len(RSS_SOURCES)} sources.")
    cards = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
        for card, ham_kart in zip(ex.map(enrich_single_candidate, raw_candidates), raw_candidates):
            card.update({k: ham_kart[k] for k in ("parcalar", "olay", "uyeler")})
            cards.append(card)
    cards.sort(key=lambda c: c.get("publishedAt", 0), reverse=True)
    return cards, hafiza


def kisa_videolar(eski):
    """Seçili kanalların son kısa videoları. YouTube beslemesi ara sıra susar; o zaman kanalın eski videoları kalır."""
    kimlikler = {v["kanal"]: v["kanalId"] for v in eski if v.get("kanalId")}
    out = []
    for adres, ad, tur in KANALLAR:
        bulunan = []
        try:
            kid = kimlikler.get(ad)
            if not kid:
                m = re.search(r'(?:"externalId":"|channel_id=|/channel/)(UC[\w-]{22})', http_get(f"https://www.youtube.com/@{adres}", timeout=15))
                kid = m.group(1) if m else None
            if not kid:
                raise ValueError("kanal kimliği bulunamadı")
            kok_el = ET.fromstring(http_get(f"https://www.youtube.com/feeds/videos.xml?playlist_id=UUSH{kid[2:]}", timeout=15))
            for e in kok_el.findall(f"{ATOM}entry")[:6]:
                vid = e.findtext("{http://www.youtube.com/xml/schemas/2015}videoId")
                baslik = strip_html(e.findtext(f"{ATOM}title") or "")
                if vid and baslik and not konu_mu(baslik) and not re.search(r"paid content|#ad\b|sponsor", baslik, re.I):
                    bulunan.append({"id": f"vid-{vid}", "video": vid, "kanal": ad, "kanalId": kid, "category": tur, "title": re.sub(r"\s*#\w+", "", baslik).strip()[:120] or baslik[:120], "publishedAt": parse_pubdate_ms(e.findtext(f"{ATOM}published") or "", int(time.time() * 1000))})
        except Exception as e:
            print(f"[WARN] Video {ad}: {type(e).__name__} {e}")
        out += bulunan or [v for v in eski if v["kanal"] == ad and not konu_mu(v["title"])]
        print(f"Video {ad}: {len(bulunan)}")
    return sorted((v for v in out if time.time() * 1000 - v["publishedAt"] < 45 * 86400000), key=lambda v: -v["publishedAt"])


INGILIZCE = re.compile(r"\b(?:the|and|of|with|for|from|that|has|have|was|were|are|says|said|after|over|to|by|an|is)\b", re.I)


def ingilizce_mi(metin):
    """Çeviri diye dönen metin aslında İngilizce mi: Türkçede geçmeyen sık kelimelerin oranına bakar."""
    kelime = len(re.findall(r"\w+", metin))
    return kelime >= 4 and len(INGILIZCE.findall(metin)) / kelime > 0.12


ASAMALAR = {"iddia": 1, "aciklama": 2, "dogrulandi": 3, "yalanlandi": 3}
OZET_SURUM = 4  # istem değişince artar: eski özetler sırası gelince yeniden yazılır
SURE_SINIRI = 14 * 60  # saniye: yapay zeka yoğunken derleme sonsuza dek sürmesin


def asama_koru(kartlar, eskiler):
    """Aynı olay daha önce yüksek bir basamaktaysa geri inmez."""
    once = {c["olay"]: c for c in eskiler if c.get("olay") and c.get("asama")}
    for c in kartlar:
        e = once.get(c.get("olay"))
        if e and ASAMALAR.get(c.get("asama"), 0) < ASAMALAR[e["asama"]]:
            c["asama"] = e["asama"]
    return kartlar


def govde(c, sinir=9000):
    """Yapay zekaya giden metin. Uzun liste yazısı baştan kesilmez: her bölümün başlığı ve ilk cümleleri gider ki son sıradakiler de bilinsin."""
    m = c.get("_rawBody") or c.get("deep") or c.get("summary") or ""
    if len(m) <= sinir:
        return m
    bolum = re.split(r"\n(?=## |- )", m)
    if len(bolum) < 5:
        return m[:sinir]
    pay = max(140, sinir // min(len(bolum), 30))
    return "\n".join(b if len(b) <= pay else b[:pay].rsplit(" ", 1)[0] + "…" for b in bolum)[: sinir + 1500]


BOS_LAF = re.compile(r"(?:karakterini|rolünü|süreci|sahneleri)\w* anlattı|hakkında (?:konuştu|bilgi verdi|açıklama)|açıklamalarda bulundu|(?:detay|ayrıntı|deneyim|görüş)\w* (?:paylaştı|anlattı|aktardı)|derinlik kat", re.I)
KARISIK = re.compile(r"[a-zçğıöşü][а-яё]|[а-яё][a-zçğıöşü]", re.I)  # Türkçe kelimenin içine karışan Kiril harfi

def liste_oku(x):
    """[{"ad", "not"}]: sıralama, öneri, alıntı ya da olay listesinin satırları."""
    if not isinstance(x, list):
        return []
    satir = [{"ad": duz_metin(m.get("ad"))[:110], "not": duz_metin(m.get("not"))[:320], **({"sira": m["sira"]} if type(m.get("sira")) is int and 0 < m["sira"] < 10000 else {})} for m in x if isinstance(m, dict) and duz_metin(m.get("ad"))]
    return satir[:15] if len(satir) > 1 else []


def siraya_diz(satir):
    """Ekrandaki numara satırın yeri değil, haberde yazan gerçek sıradır (Türkiye 19 ise 19). Sırası bilinmeyen satır numarasız sona kalır; birincisi ya da en az iki sırası belli değilse liste sıralama sayılmaz."""
    siralar = [s["sira"] for s in satir if "sira" in s]
    if len(siralar) < 2 or 1 not in siralar:
        return [{k: v for k, v in s.items() if k != "sira"} for s in satir], False
    return sorted(satir, key=lambda s: s.get("sira", 10**6)), True


def yapim_oku(x):
    """[{"ad", "yil", "tip"}]: haberin sözünü ettiği film ve diziler; telefonda film bölümüne bağlanır."""
    out = {}
    for m in x if isinstance(x, list) else []:
        ad = duz_metin(m.get("ad"))[:90] if isinstance(m, dict) else ""
        if ad and m.get("tip") in ("film", "dizi"):
            yil = re.fullmatch(r"(?:19|20)\d\d", str(m.get("yil") or ""))
            out.setdefault(ad.lower(), {"ad": ad, "yil": yil[0] if yil else "", "tip": m["tip"]})
    return list(out.values())[:12]


def yer_oku(x):
    """[{"ad", "en", "sehir", "ulke", "kod", "not"}]: haberin gezmeye değer diye anlattığı yerler; telefonda Seyahat bölümüne bağlanır."""
    out = {}
    for m in x if isinstance(x, list) else []:
        y = {k: duz_metin(m.get(k))[:n] for k, n in (("ad", 80), ("en", 80), ("sehir", 60), ("ulke", 40), ("kod", 2), ("not", 420))} if isinstance(m, dict) else {}
        if y.get("ad") and y["sehir"] and re.fullmatch("[A-Za-z]{2}", y["kod"]):
            out.setdefault(y["ad"].lower(), {**y, "kod": y["kod"].upper(), "en": y["en"] or y["ad"]})
    return list(out.values())[:12]


def oyun_oku(x):
    return list(dict.fromkeys(a for a in (duz_metin(m)[:80] for m in x if isinstance(m, str)) if a))[:12] if isinstance(x, list) else []


def kim_oku(x):
    """[{"ad", "kim"}]: haberde geçen kişi ya da karakterin kim olduğu."""
    kisi = [{"ad": duz_metin(m.get("ad"))[:60], "kim": duz_metin(m.get("kim"))[:260]} for m in x if isinstance(m, dict)] if isinstance(x, list) else []
    return [k for k in kisi if k["ad"] and len(k["kim"]) > 15][:3]


def polish_batch_with_gemini(batch, api_key):
    compact = [
        {
            "id": c["id"],
            "cat": c["category"],
            "title": c["title"],
            "body": govde(c),
            "yayin": time.strftime("%d.%m.%Y", time.gmtime(c["publishedAt"] / 1000 + 3 * 3600)),
            **({"seyahat": True} if c.get("source") in SEYAHAT else {}),
            **({"hayal_duragi": True} if c.get("source") == hayal.KAYNAK else {}),
            **({"onceki": c["_once"]} if c.get("_once") else {}),
            **({"kotu_ozet": c["_bos_laf"]} if c.get("_bos_laf") else {}),
            **({"kaynaklar": [{"k": p["source"], "b": p["title"], "o": p["ozet"][:200]} for p in c["parcalar"]]} if len(c.get("sources") or []) > 1 else {}),
        }
        for c in batch
    ]
    prompt = (
        "Aşağıdaki güncel haberlerin TAM METNİNİ oku ve okuyucunun dış siteye gitmesine gerek kalmayacak şekilde Türkçe özetle.\n"
        "EN ÖNEMLİ KURAL: Başlığın merak ettirdiği şeyin KENDİSİNİ yaz. 'Oyun önerileri paylaşıldı' değil hangi oyunlar; 'en komik sözler derlendi' değil sözlerin kendisi; 'öne çıkan olaylar' değil o olaylar; 'gizli göndermeler var' değil kimlere, nerede. "
        "'X sitesi derledi, listeledi, masaya yatırdı' gibi haberin kendisini anlatan boş cümle yazma. Sıralama haberinde yalnız birinciyi değil, metindeki ikinci, üçüncü, dördüncü ve sonrakileri de yaz.\n"
        "RÖPORTAJ, OYUNCU, YÖNETMEN, SPORCU VE KİŞİ HABERİ: 'karakteri hakkında konuştu', 'detayları paylaştı', 'açıklamalarda bulundu', 'derinlik kattı' YASAK; anlattığı şeyin kendisini yaz: ne dedi, hangi sahne, kiminle, nasıl çekildi, ne hissetti, neden. Başlıkta adı geçen kişi ya da karakter haberin merkezidir: kim olduğu, kiminle ilişkisi ve bu haberde onun için yeni olan şey mutlaka yazılsın. summary için kötü örnek: 'Oyuncu, karakterinin kıskançlığı ve saç modeli hakkında konuştu.' İyi örnek: 'Yeni dizideki Petunia Teyze 30'larının başında: 11 yaşında Hogwarts'a girmek için Dumbledore'a mektup yazmış, reddedilince ablası Lily'ye öfkesini Harry'den çıkarıyor.'\n"
        "kotu_ozet verilen haberde o özet boş laf olduğu için geri çevrildi; anlatılanın kendisiyle yeniden yaz.\n"
        "TIK TUZAĞI YASAK: 'yanıt verdi', 'tepki gösterdi', 'eleştirdi', 'açıklama yaptı', 'karar verdi', 'uyardı' diyorsan NE dediğini, neye karar verdiğini ya da neye karşı uyardığını summary içinde yaz (en iyi söz tırnak içinde Türkçe). Kötü: 'Oyuncu, gişe eleştirilerine sert yanıt verdi.' İyi: 'Oyuncu eleştirilere \"...\" diye yanıt verdi.' (tırnağın içi metindeki sözün kendisi). body içinde sözün kendisi yoksa 'yanıt verdi' diye merak ettirme: başlığı bilinen olgu üzerine kur.\n"
        "RAKAM: Metindeki tutar, puan, yüzde, tarih, süre, adet ve karşılaştırmaları çekinmeden yaz; yuvarlak söz ('büyük artış') yerine sayıyı ver. Metinde olmayan sayı, ad, sıra ya da sıfat UYDURMA; metni abartma (21 yaşında anne olan için 'çocuk yaşta' deme).\n"
        "Her haber için:\n"
        "- title: Maks 11 kelime, tık tuzağı olmayan net Türkçe başlık (İngilizce ise Türkçeye çevir; film, dizi, oyun ve kişi adları özgün haliyle kalsın, akrabalık ve unvan Türkçe olsun: Aunt Petunia değil Petunia Teyze). 'Detaylar', 'açıklamalar' gibi boş söz yerine en ilginç bilgi başlıkta olsun\n"
        "- highlights: Haberin bilgi yoğunluğuna göre 2 ila 5 kısa, somut, vurucu madde (kim/ne/rakam/karar/sonuç net)\n"
        "- summary: 1-2 cümle, en çok 260 harf; en can alıcı bilgi burada olsun: liste haberinde en az ilk üç ad, sıralamada ilk üçü ve rakamları, alıntı haberinde en iyi sözün kendisi. Yayın, ücretsiz izleme, indirim, çıkış ya da etkinlik haberinde HANGİ platform/uygulama/site (Tubi, YouTube, Netflix, Prime Video, Steam, PS Plus vb.) ve varsa son tarih mutlaka summary içinde yazılsın; 'ücretsiz izlenebilir' deyip nereden olduğunu atlamak yasak\n"
        "- liste: haber bir sıralama, öneri, alıntı, aday, kadro, sonuç ya da olay listesi içeriyorsa satırları, en çok 15: [{\"ad\":\"oyun, film, kişi ya da olay adı\",\"not\":\"rakamı ya da bir cümlelik özü; alıntıysa Türkçe söz\",\"sira\":0}]. Gişe, puan durumu ve yarış sonucu da listedir. Bütün satırlar AYNI TÜRDEN olsun; tek bir şeyin yayın tarihi, fiyatı, yazarı gibi özellikleri liste değildir, onları deep'e yaz. Haberde adı geçenleri tanıtan satırlar da liste değildir, onlar kim alanına. Değilse []\n"
        "- anlattiklari: YALNIZ röportajda ya da birinin bir şeyi uzun uzun anlattığı haberde, anlattığı en ilginç 4-8 şey: [{\"konu\":\"2-4 kelime\",\"ne\":\"anlattığının kendisi, 1-2 dolu cümle\"}]. Örnek: {\"konu\":\"Mektup sahnesi\",\"ne\":\"Bilgisayar yerine binlerce gerçek mektup basılmış, bir hava kanalıyla şömineden odaya üflenmiş; her çekimden sonra bütün ekip yerden toplamış.\"}. Satırda kişi tanıtma. Başka haberde []\n"
        "- kim: haberin merkezindeki 1-3 kişi ya da kurgu karakteri, okur hiç tanımıyormuş gibi: [{\"ad\":\"Petunia Teyze\",\"kim\":\"1-2 cümle: kim, kiminle ne bağı var, neyle tanınır\"}]. Yalnız metinde yazan ya da kesin ve herkesçe bilinen bilgi; emin değilsen o kişiyi yazma. Herkesin tanıdığı siyasetçi ve kurumları yazma; kişi haberin merkezinde değilse []\n"
        "- liste satırında sira: yalnız gerçek sıralamada (en çoktan en aza, birinci, ikinci, puan durumu, gişe, 'en çok kazanan 15 kişi') o satırın haberdeki GERÇEK sıra numarası: Türkiye 19. ise 19. Metin birinciden başlayıp atlamadan sırayla diziyorsa 1, 2, 3 diye gider. Metin yalnız bazılarını anıyorsa kaçıncı olduğu yazmayana 0 yaz, kendin sayma ('birinci Norveç, onu Almanya ve Belçika izledi, Türkiye 19., Güney Kore 4,3 saat' metninde Norveç 1, Almanya 2, Belçika 3, Türkiye 19, Güney Kore 0). Öneri, film listesi, tarih sırası, aday ve olay listesinde hep 0\n"
        "- yapimlar: haber filmler ya da diziler HAKKINDAYSA (başlıkta ya da özette tek bir film/dizi anılsa bile) okurun açıp bakmak isteyeceği yapımlar, haberdeki önem sırasıyla, en çok 12: [{\"ad\":\"uluslararası özgün adı, yalnız ad\",\"yil\":\"yıl yalnız metinde yazıyorsa ya da eski ve kesin bildiğin bir yapımsa; yeni çıkan ya da çıkacak yapımda metinde yoksa boş, tahmin etme\",\"tip\":\"film ya da dizi\"}]. Başlıkta, özette ya da liste alanında adı geçen her film ve dizi burada da mutlaka olsun. Üçleme ya da seri yerine tek tek filmler. Karşılaştırma için ya da kişiyi tanıtırken laf arasında geçen eski işleri, belgesel kanalını, kitabı, oyunu yazma. Yoksa []\n"
        "- oyunlar: haber video oyunları HAKKINDAYSA o oyunların özgün adları, en çok 12: [\"Path of Exile 2\"]. Yoksa []\n"
        "- yerler: haber okura GEZİLECEK, görülecek, kalınacak ya da yenecek yer anlatıyorsa o yerlerin tamamı, haberdeki sırayla, en çok 12: [{\"ad\":\"yerin adı, yaygın Türkçe adı varsa o\",\"en\":\"yerin uluslararası adı\",\"sehir\":\"gezginin gideceği şehir ya da en yakın kasaba, yaygın adıyla; bölge, il ya da eyalet adı yazma (Toscana değil Floransa, Devon değil Exeter)\",\"ulke\":\"ülkenin Türkçe adı\",\"kod\":\"ülkenin iki harfli ISO kodu\",\"not\":\"orada ne var, neden gidilir, varsa ne zaman, nasıl ve kaça: metindeki somut bilgi, 2-3 cümle\"}]. Liste ve rota yazısında her durak, yürüyüş yolu, otel, pub, pazar ve müze ayrı satırdır; film ya da dizi çekim yerleri de buraya girer. Yer yalnız bir ülke ya da şehirse ad ile sehir aynı olabilir. 'seyahat': true verilen haberde metindeki yerleri sırayla tara, boş bırakma. Kaza, hava, siyaset, savaş, suç ve iş haberinin geçtiği yeri yazma. Yoksa []\n"
        "- hayal: YALNIZ 'seyahat': true verilen haberde true ya da false. Okur Ankara'da yaşayan bir çift ve yurt dışında 'oraya gidelim' diye hayal kuracakları yerleri görmek istiyor. true: haberin ana konusu Türkiye dışında, Ankara ya da İstanbul'dan uçakla makul biçimde gidilen, bilinen ya da görünce gitme isteği uyandıran bir şehir, ada, bölge, doğa harikası ya da ünlü yer. false: otel, restoran, havayolu, kruvaziyer ya da turizm sektörü haberi; Türkiye içi; ulaşması çok zor, adı duyulmamış küçük kasaba ya da köy; Britanya ya da ABD taşrasında yürüyüş, pub ve hafta sonu rotası; tek bir anıt, arma, müze ayrıntısı; tarih ya da gelenek yazısı. Emin değilsen false\n"
        "- hayal_duragi: true verilen kayıt haber değil, bir yerin ansiklopedi maddesidir. title: yerin Türkçe adı ve en çekici yanı (\"Kotor: fiyort gibi bir koyda surlu şehir\"). summary ve deep okura orayı hayal ettirsin: ne görür, ne yapar, ne yer, en güzel hangi mevsim; savaş, nüfus, yönetim ve ekonomi bilgisi yazma. highlights: görülecek en güzel 3-5 şey. yerler: o yerde görülecek 5-8 yer. liste, kim, anlattiklari, yapimlar, oyunlar boş. category: ilginc\n"
        "- gorsel: haberin tadı GÖRÜNTÜSÜNDEYSE (kameraya yansıyan olay, hayvan, komik ya da şaşırtıcı an, doğa olayı, fırlatma, yeni araç ya da robot, fragman, oyun görüntüsü, spor anı) YouTube'da o videoyu bulacak 3-6 kelimelik Türkçe arama sözü (yer ve özne adıyla: 'İzmir balıkçı ağı yavru fok'); siyaset, ekonomi, ölüm, savaş, açıklama, yorum, analiz, inceleme ve tasarım haberinde \"\"\n"
        "- gorselEn: gorsel doluysa ve olay yabancıysa aynı aramanın İngilizcesi, yoksa \"\"\n"
        "- bos: başlığın vadettiği asıl bilgi body içinde HİÇ yoksa true (örneğin 'en iyi 10 oyun' deyip hiçbir oyunun adını vermeyen tanıtım cümlesi), yoksa false. Kısa ama kendi başına anlamlı haber boş sayılmaz\n"
        "- deep: Haberin aslını okumuş gibi olsun: body uzunsa 8-12 cümle, 3-4 paragraf (aralarına \\n koy), kısaysa body'de ne varsa o kadar. Örnekler, adlar, rakamlar, sahneler ve en iyi bir iki söz (tırnak içinde Türkçe) burada; genel laf, övgü ve summary'nin tekrarı yok\n"
        "- why: 1 kısa cümle 'Neden Önemli?' (gereksizse boş)\n"
        "- bothSides: SADECE tartışmalı ekonomi/politika/dünya haberi ise {\"pro\":\"Destekleyen görüş (1 cümle)\",\"con\":\"Eleştiren görüş (1 cümle)\"}, değilse null\n"
        "- timeline: SADECE süregelen büyük bir olay ise son 2-3 kısa kronolojik dönüm noktası; her biri düz metin \"tarih: olay\", nesne değil; değilse []\n"
        "- personalImpact: SADECE Türkiye/Ankara günlük hayatı veya aile bütçesini etkiliyorsa 1 net cümle, değilse \"\"\n"
        "- glossary: Metinde geçen 1-2 teknik/ekonomik/bilimsel terim varsa [{\"term\":\"...\",\"def\":\"1 cümle sade açıklama\"}], yoksa []\n"
        "- category: turkiye, dunya, ekonomi, teknoloji, bilim, spor, tarih, ilginc içinden konuya en uyanı\n"
        "- fark: SADECE 'kaynaklar' verilmişse ve kaynaklar rakamda, vurguda veya iddiada gerçekten ayrışıyorsa 1 cümle, değilse \"\"\n"
        "- asama: Haberlerin çoğunda \"\". 'iddia': haberin ANA olgusu kesinleşmemişse ve metin bunu iddia, söylenti, sızıntı ya da adı verilmeyen kaynağa dayandırıyorsa; tahmin, tehdit, görüş, dava ve suç haberi iddia sayılmaz. "
        "Yalnız 'onceki' alanı verilen haberde ayrıca: 'aciklama' (ilgili kurum ya da kişi bu iddia için resmen konuştu), 'dogrulandi' (metin iddianın doğru çıktığını açıkça yazıyor), 'yalanlandi' (iddia resmen yalanlandı ya da yanlış çıktı); bunlar yoksa 'onceki' değerini aynen yaz\n"
        "- onem: 0-10 tam sayı. Türkiye'de yaşayan biri bu haberi hiç duymazsa ne kadar eksik kalır? 9-10 ülkeyi ya da dünyayı değiştiren olay, 7-8 herkesin konuşacağı ya da cebini, güvenliğini, hakkını etkileyen haber, 4-6 ilgilisinin bilmesi gereken, 0-3 kaçırılsa da olur (tekil kaza, magazin, rutin açıklama)\n"
        "- icebreaker: Ortamda sohbet açacak 1 doğal cümle\n"
        "- eski_olay: başlığın söylediği ana olgu (duyuru, karar, birinin role seçilmesi, çıkış, kaza) 'yayin' tarihinden en az 4 gün önce olduysa VE metin ne zaman olduğunu yazıyorsa, en çok 4 kelime: \"Kasım'da duyuruldu\", \"12 Aralık'ta oldu\". Yazı o eski olgu üzerine yeni bir röportaj ya da yorum olsa da yaz. Süren bir dizinin bugünkü halkası (yeni takas, yeni duruşma, yeni saldırı) eski sayılmaz. Olay yeniyse ya da metinde zamanı yoksa \"\"; tahmin etme.\n"
        "- tags: 2-4 kısa Türkçe etiket\n"
        'SADECE JSON döndür: {"items":[{"id":"...","title":"...","highlights":["..."],"summary":"...","liste":[{"ad":"","not":"","sira":0}],"anlattiklari":[],"kim":[],"yapimlar":[],"oyunlar":[],"yerler":[],"gorsel":"","gorselEn":"","bos":false,"deep":"...","why":"","bothSides":null,"timeline":[],"personalImpact":"","glossary":[],"icebreaker":"...","eski_olay":"","category":"...","fark":"","asama":"","onem":0,"tags":["..."]}]}\n\n'
        + json.dumps(compact, ensure_ascii=False)
    )
    r = gemini_sor.sor(prompt, api_key, {"temperature": 0.35, "maxOutputTokens": 20000}, zaman_asimi=120)
    # Model bazen {"items": [...]} yerine düz liste döndürür.
    items = r.get("items") if isinstance(r, dict) else r
    return {it["id"]: it for it in items if isinstance(it, dict) and it.get("id")} if isinstance(items, list) else {}


def polish_with_gemini(cards, api_key):
    if not api_key or not cards:
        return cards
    polished_total = 0
    # Önce çevrilmesi gereken yabancı haberler: Türkçesi hazır olmayan kart akışa giremez. Eski özeti olan en sona kalır.
    sira = sorted((c for c in cards if not c.get("ai")), key=lambda c: (bool(c.get("_eski")), c.get("dil") != "en"))[:230]
    bas = time.time()
    # İkinci tur: cevabı eksik gelen ya da İngilizce kalan kartlar küçük kümelerle yeniden sorulur.
    kumeler = [sira[i : i + 6] for i in range(0, len(sira), 6)]
    for tur, batch in [(1, b) for b in kumeler] + [(2, None)] * 12:
        if time.time() - bas > SURE_SINIRI:
            print("[WARN] Süre doldu, kalan haberler sonraki turda işlenir.")
            break
        if tur == 2:
            batch = [c for c in sira if not c.get("ai") and not c.get("_soruldu2")][:4]
            if not batch:
                break
            for c in batch:
                c["_soruldu2"] = True
        by_id = polish_batch_with_gemini(batch, api_key)
        for c in batch:
            p = by_id.get(c["id"])
            if not p or ingilizce_mi(f"{p.get('title') or ''} {p.get('summary') or ''}") or (c.get("dil") == "en" and not (p.get("title") and p.get("summary") and p.get("deep"))):
                continue
            if tur == 1 and (BOS_LAF.search(f"{p.get('title')} {p.get('summary')}") or haber_kalite.cevapsiz_mi(p.get("title"), p.get("summary")) or len(INGILIZCE.findall(str(p.get("title") or ""))) > 1 or KARISIK.search(json.dumps(p, ensure_ascii=False))):  # ne anlattığını söylemeyen özet ya da çevrilmemiş başlık ikinci turda bir kez daha sorulur
                c["_bos_laf"] = str(p["summary"])
                continue
            polished_total += 1
            if c.get("dil") == "en":  # Akış'ta EN seçilince haberin aslı gösterilir
                c["en"] = {k: c.get(k) for k in ("title", "summary", "deep", "highlights") if c.get(k)}
            c["ai"] = OZET_SURUM
            c["dil"] = "tr"
            c["bos"] = p.get("bos") is True and c["source"] != hayal.KAYNAK
            if c["source"] in SEYAHAT:
                c["hayal"] = p.get("hayal") is True
            for k in ("gorsel", "gorselEn"):
                if p.get(k):
                    c[k] = duz_metin(p[k])[:80]
            anlattiklari = liste_oku([{"ad": x.get("konu"), "not": x.get("ne")} for x in p.get("anlattiklari") or [] if isinstance(x, dict) and x.get("ne")] if isinstance(p.get("anlattiklari"), list) else [])
            c["anlatti"] = len(anlattiklari) > 2
            c["liste"] = anlattiklari if c["anlatti"] else liste_oku(p.get("liste"))
            c["kim"] = kim_oku(p.get("kim"))
            c["yerler"] = yer_oku(p.get("yerler")) if c["source"] in SEYAHAT else []  # deprem, savaş haberinin yeri gezi önerisi değildir
            c["yapimlar"], c["oyunlar"] = yapim_oku(p.get("yapimlar")), oyun_oku(p.get("oyunlar"))
            c["eskiOlay"] = duz_metin(p.get("eski_olay"))[:40]
            c["liste"], c["sirali"] = siraya_diz(c["liste"])
            if p.get("category") in ("turkiye", "dunya", "ekonomi", "teknoloji", "bilim", "spor", "tarih", "ilginc"):
                c["category"] = p["category"]
            if p.get("fark") and c.get("parcalar"):
                c["fark"] = str(p["fark"]).strip()[:240]
            # İddia olarak başlamamış haberde öteki aşamaların anlamı yok
            if p.get("asama") in ASAMALAR and (p["asama"] == "iddia" or c.get("_once")):
                c["asama"] = p["asama"]
            if isinstance(p.get("onem"), (int, float)):
                c["onem"] = max(0, min(10, round(p["onem"])))
            if p.get("title"):
                c["title"] = str(p["title"]).strip()[:120]
            if isinstance(p.get("highlights"), list):
                hl = [t for t in map(duz_metin, p["highlights"]) if t][:5]
                if hl:
                    c["highlights"] = hl
            if p.get("summary"):
                c["summary"] = str(p["summary"]).strip()[:340]
            if p.get("deep"):
                c["deep"] = str(p["deep"]).strip()[:2600]
            if p.get("why"):
                c["why"] = str(p["why"]).strip()[:200]
            bs = p.get("bothSides")
            if isinstance(bs, dict) and bs.get("pro") and bs.get("con"):
                c["bothSides"] = {"pro": str(bs["pro"]).strip()[:200], "con": str(bs["con"]).strip()[:200]}
            if isinstance(p.get("timeline"), list) and p["timeline"]:
                c["timeline"] = [t for t in (duz_metin(x)[:160] for x in p["timeline"][:3]) if t]
            if p.get("personalImpact"):
                c["personalImpact"] = str(p["personalImpact"]).strip()[:220]
            if isinstance(p.get("glossary"), list) and p["glossary"]:
                c["glossary"] = [
                    {"term": str(g.get("term", "")).strip()[:40], "def": str(g.get("def", "")).strip()[:200]}
                    for g in p["glossary"][:3]
                    if isinstance(g, dict) and g.get("term") and g.get("def")
                ]
            if p.get("icebreaker"):
                c["icebreaker"] = str(p["icebreaker"]).strip()[:220]
            if isinstance(p.get("tags"), list) and p["tags"]:
                c["tags"] = [str(t).strip().lower() for t in p["tags"][:4] if str(t).strip()]
    print(f"Yapay zeka {time.time() - bas:.0f} saniye sürdü.")
    print(f"Polished {polished_total}/{len(cards)} news cards with Gemini.")
    return cards


def seyahat_yedegi(yeni, eskiler, simdi, en_az=12, omur=7 * 86400000):
    """Yapay zeka hakkı bitince Seyahat sekmesi boşalmasın: önceki turların onaylı seyahat kartları bir hafta daha kalır."""
    var = [c for c in yeni if c["source"] in SEYAHAT]
    if len(var) >= en_az:
        return []
    kimlik = {c["id"] for c in yeni}
    aday = [c for c in eskiler if c.get("source") in SEYAHAT and c.get("ai") and c["id"] not in kimlik and simdi - (c.get("publishedAt") or 0) < omur
            and (c.get("hayal") is True or c["source"] == hayal.KAYNAK)]
    return sorted(aday, key=lambda c: -c["publishedAt"])[:en_az - len(var)]


def main():
    deneme = "--deneme" in sys.argv  # dosyayı yazmadan kaynakları ve anahtarı sınar
    existing_seeds = []
    islenmis = {}
    prev = {}
    if OUT_FILE.exists():
        try:
            prev = json.loads(OUT_FILE.read_text(encoding="utf-8"))
            prev_detay = {}
            if DETAY_FILE.exists():
                try:
                    prev_detay = json.loads(DETAY_FILE.read_text(encoding="utf-8"))
                except Exception:
                    prev_detay = {}
            for c in prev.get("cards", []):
                d = prev_detay.get(c.get("id"))
                if isinstance(d, dict):
                    if d.get("deep") and not c.get("deep"):
                        c["deep"] = d["deep"]
                    if d.get("en") and not c.get("en"):
                        c["en"] = d["en"]
            islenmis = {c["id"]: c for c in prev.get("cards", []) if c.get("ai")}
            existing_seeds = [c for c in prev.get("cards", []) if str(c.get("id", "")).startswith("seed-") and not kart_mi(c)]
        except Exception:
            existing_seeds = []

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    news, olaylar = fetch_rss_cards(max_per_source=14, hafiza=prev.get("olaylar") or [], api_key=api_key)
    # Eski haber yapay zekâya hiç sorulmadan elenir: kota taze habere kalır.
    simdi = int(time.time() * 1000)
    once_sayi, news = len(news), [c for c in news if haber_kalite.taze_mi(c, simdi, HOBI, SEYAHAT)]
    print(f"48 saatten (hobide 72) eski {once_sayi - len(news)} haber alınmadı.")
    news += hayal.kartlar(islenmis)
    # Önceki turda işlenen haber yeniden sorulmaz; olaya yeni parça eklendiyse sorulur.
    for i, c in enumerate(news):
        e = islenmis.get(c["id"])
        if e and len(e.get("parcalar") or []) == len(c["parcalar"]):
            hazir = {**e, "publishedAt": c["publishedAt"], "image": c["image"] or e.get("image", ""), "_og": c.get("_og"),
                       **{k: c[k] for k in ("olay", "uyeler", "parcalar", "sources", "sourceCount")}, "timeline": [t for t in map(duz_metin, e.get("timeline") or []) if t]}
            # seyahat haberi "hayal ettirir mi" sorusundan geçmediyse bir kez daha sorulur
            if e["ai"] == OZET_SURUM and (c["source"] not in SEYAHAT or c["source"] == hayal.KAYNAK or "hayal" in e):
                news[i] = hazir
            else:
                c["_eski"] = hazir
    # Boş çıkmış haber her taramada yeniden sorulmaz
    bos_bilinen = [c["id"] for c in news if c["id"] in set(prev.get("boslar") or [])]
    news = [c for c in news if c["id"] not in bos_bilinen]
    once = {c["olay"]: c["asama"] for c in prev.get("cards", []) if c.get("olay") and c.get("asama")}
    for c in news:
        c["_once"] = once.get(c.get("olay"))
    if api_key and news:
        news = polish_with_gemini(news, api_key)
    elif not api_key:
        print("[WARN] GEMINI_API_KEY boş: haberler yapay zekadan geçmedi. Uygulama bu işi telefonda yapar.")

    news = [c["_eski"] if c.get("_eski") and not c.get("ai") else c for c in news]
    bos = [c for c in news if c.get("bos")]
    print(f"Vadettiğini anlatmayan {len(bos)} haber akışa alınmadı:", " | ".join(f"{c['source']}: {c['title'][:70]}" for c in bos[:15]))
    boslar = [*bos_bilinen, *(c["id"] for c in bos)]
    news = [c for c in news if not c.get("bos")]
    # Hayal ettirmeyen seyahat haberi akışa girmez; henüz sorulamayan da girmez, sonraki turda sorulur.
    elenen = [c for c in news if c["source"] in SEYAHAT and (not c.get("ai") if c["source"] == hayal.KAYNAK else c.get("hayal") is not True)]
    boslar = [*boslar, *(c["id"] for c in elenen if c.get("ai") and "hayal" in c and c["source"] != hayal.KAYNAK)]
    news = [c for c in news if c not in elenen]
    print(f"Seyahat: {len(elenen)} haber elendi:", " | ".join(c["title"][:60] for c in elenen[:20]))
    print("Seyahat: kalanlar:", " | ".join(c["title"][:60] for c in news if c["source"] in SEYAHAT))

    news += seyahat_yedegi(news, prev.get("cards", []), int(time.time() * 1000))
    asama_koru(news, prev.get("cards", []))
    foto.hepsine(news, {c["id"]: c.get("_og") for c in news}, {} if deneme else {c["id"]: c for c in prev.get("cards", [])})
    for c in news:
        c["_boy"] = len(c.get("_rawBody") or "")
        for k in ("_rawBody", "_og", "_soruldu2", "_bos_laf", "_once", "_eski", "bos"):
            c.pop(k, None)
    news = [c for c in news if not kart_mi(c)]
    news = haber_kalite.onem_duzelt(haber_kalite.birlestir(news))
    for c in news:  # önceki taramalardan kalan
        if c["source"] not in SEYAHAT:
            c["yerler"] = []

    resimsiz = [c for c in news if not c.get("image") and c.get("onem", 0) < 7]
    print(f"Resmi olmayan {len(resimsiz)} haber alınmadı.")
    news = [c for c in news if c not in resimsiz]

    videolar = aciklayan.oynayanlar(kisa_videolar(prev.get("videolar") or []), lambda v: v["video"])
    oynar = {c["id"] for c in aciklayan.oynayanlar([c for c in news if c.get("kisaVideo")], lambda c: c["kisaVideo"]["video"])}
    for c in news:
        if c.get("kisaVideo") and c["id"] not in oynar:
            c.pop("kisaVideo")

    kanal_kartlari, kanal_sayac = kanal_video.topla(prev, api_key, http_get, {"duz": duz_metin, "diz": siraya_diz, "yapim": yapim_oku, "oyun": oyun_oku, "surum": OZET_SURUM, "zaman": lambda s: parse_pubdate_ms(s, int(time.time() * 1000))})
    kanal_kartlari = [c for c in aciklayan.oynayanlar(kanal_kartlari, lambda c: c["kisaVideo"]["video"]) if not kart_mi(c)]

    aciklayan.haber_videolari([c for c in news if c.get("ai")], api_key)
    aciklayanlar = aciklayan.buyut(prev.get("aciklayan") or [], [c["title"] for c in news if not c.get("dil") == "en"], api_key)

    if deneme:
        for c in kanal_kartlari:
            print("KANAL", json.dumps(c, ensure_ascii=False))
        for c in [c for c in news if c["source"] in ("Deadline", "Eurogamer", "IGN", "NTV Türkiye", "Variety", hayal.KAYNAK)]:
            print("KART", c["source"], "|", c["title"], "|", c["summary"], "|", c.get("gorsel", ""), "|", c["deep"], "|", c.get("kim"), "|", c.get("anlatti"), c.get("liste"))
        for c in [c for c in news if c.get("liste")]:
            print("LİSTE", c["source"], "|", c["title"], "|", c["summary"], "|", c["sirali"], "|", " ; ".join(f"{x['ad']}: {x['not']}" for x in c["liste"]))
        for v in videolar:
            print("VİDEO", v["kanal"], v["video"], v["title"])
        for c in [c for c in news if len(c["parcalar"]) > 1][:40]:
            print("OLAY", c["sourceCount"], len(c["parcalar"]), c["title"][:80], c["sources"])
            for p in c["parcalar"]:
                print("     ", p["source"], "|", p["title"][:110])
        for ad in dict.fromkeys(c["source"] for c in news):
            y = sorted(c["gh"][1] if c.get("gh") else 0 for c in news if c["source"] == ad)
            print("METİN", ad, sorted(c.get("_boy", 0) for c in news if c["source"] == ad))
            print("FOTO", ad, "yükseklikler", y)
        for c in [c for c in news if not c.get("gh")][:8]:
            print("ÖLÇÜLEMEDİ", c["source"], c["url"], c["image"] or "adres yok", foto.neden(c["image"]) if c["image"] else "")
        print("DİL", {d: sum(c["dil"] == d for c in news) for d in ("tr", "en")}, "yapay zekasız", sum(not c.get("ai") for c in news))
        for c in [c for c in news if c.get("asama")]:
            print("AŞAMA", c["asama"], "|", c["title"][:110])
        for c in sorted(news, key=lambda c: -c.get("onem", -1)):
            print("ÖNEM", c.get("onem", "-"), "|", c["source"], "|", c.get("konu", ""), "|", c["title"][:100])
        print("Deneme: dosya yazılmadı.", {k: sum(c["category"] == k for c in news) for k in sorted({c["category"] for c in news})})
        return
    for c in news:
        c.pop("_boy", None)
    if not news:
        print("[WARN] Hiç haber gelmedi, eski dosya korunuyor.")
        return
    news = kanal_kartlari + news
    merged = news + existing_seeds
    detay_map = {}
    ozet_kartlar = []
    for c in merged:
        cid = c.get("id")
        ek_d = {k: c[k] for k in ("en", "deep") if c.get(k)}
        if cid and ek_d:
            detay_map[cid] = ek_d
        kopya = {k: v for k, v in c.items() if k not in ("en", "deep")}
        if c.get("deep"):
            kopya["deepLen"] = len(str(c["deep"]))
        ozet_kartlar.append(kopya)
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    DETAY_FILE.write_text(json.dumps(detay_map, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    OUT_FILE.write_text(
        json.dumps(
            {
                "updatedAt": datetime.now(timezone.utc).isoformat(),
                "newsCount": len(news),
                "count": len(ozet_kartlar),
                "cards": ozet_kartlar,
                "videolar": videolar,
                "aciklayan": aciklayanlar,
                "olaylar": olaylar,
                "boslar": boslar,
                # kaynak -> ilk boş döndüğü an; uzun süredir susan kaynak buradan görülür
                "kaynakBos": {ad: (prev.get("kaynakBos") or {}).get(ad) or datetime.now(timezone.utc).isoformat(timespec="minutes") for ad in BOS_KAYNAK},
                "kanalSayac": kanal_sayac,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )
    print(f"Wrote {len(merged)} total cards ({len(news)} worthy news + {len(existing_seeds)} seeds) to {OUT_FILE}")


if __name__ == "__main__":
    main()
