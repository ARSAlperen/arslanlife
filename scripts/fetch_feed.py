#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ArslanLife 0 TL Limitsiz Akış & Haber Derleyici (GitHub Actions)
- Türkiye & Dünya güvenilir RSS kaynaklarından göstermeye layık TÜM güncel haberleri çeker.
- Aynı olayı anlatan haberleri tek kartta toplar (parcalar), kaynakları sayar (sourceCount).
- Gerçek yayın tarihini (<pubDate>) okur (Son 6 saat filtresi için).
- Her gün Vikipedi'den 15 kaynaklı bilgi kartı (bugunun_bilgisi) ve seçili kanalların kısa videolarını (kisa_videolar) ekler.
- GEMINI_API_KEY tanımlıysa: 2-5 vurucu madde (highlights), tam okuma özeti (deep),
  gerektiğinde İki Açı (bothSides), Zaman Çizelgesi (timeline), Bana Etkisi (personalImpact)
  ve Teknik Terim Sözlüğü (glossary) üretir.
"""
import concurrent.futures
import email.utils
import hashlib
import html
import json
import math
import os
import random
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_FILE = ROOT / "data" / "feed.json"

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
    ("teknoloji", "TRT Haber", "https://www.trthaber.com/bilim_teknoloji_articles.rss"),
    ("teknoloji", "Webrazzi", "https://webrazzi.com/feed/"),
    ("bilim", "ScienceDaily", "https://www.sciencedaily.com/rss/top/science.xml"),
    # Dünya basını: İngilizce gelir, derleyici ya da telefon Türkçeye çevirir.
    ("dunya", "BBC News", "https://feeds.bbci.co.uk/news/world/rss.xml"),
    ("dunya", "The Guardian", "https://www.theguardian.com/world/rss"),
    ("dunya", "Al Jazeera", "https://www.aljazeera.com/xml/rss/all.xml"),
    ("dunya", "New York Times", "https://rss.nytimes.com/services/xml/rss/nyt/World.xml"),
    ("dunya", "France 24", "https://www.france24.com/en/rss"),
]

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

LOW_VALUE_PATTERNS = (
    "burç yorum", "günlük burç", "astroloji", "milli piyango", "sayısal loto",
    "şans topu", "on numara", "süper loto", "foto galeri", "galeri:",
    "kimdir?", "kaç yaşında?", "nereli?", "saat kaçta, hangi kanalda",
    "canlı izle", "şifresiz izle", "ne zaman yayınlanacak", "fragmanı yayınlandı",
)


# Yabancı kaynaktan alınacak en çok haber; hepsi çevrilmesi gereken metin olduğu için sınırlı.
YABANCI = {"ScienceDaily": 10, "BBC News": 8, "The Guardian": 8, "Al Jazeera": 8, "New York Times": 7, "France 24": 7}

# Kısa video kanalları: (kanal adresi, görünen ad, tür)
KANALLAR = [
    ("evrimagaci", "Evrim Ağacı", "bilim"),
    ("barisozcan", "Barış Özcan", "teknoloji"),
    ("BBCNewsTurkce", "BBC News Türkçe", "dunya"),
    ("trthaber", "TRT Haber", "turkiye"),
    ("NASA", "NASA", "bilim"),
    ("TEDEd", "TED-Ed", "ilginc"),
    ("kurzgesagt", "Kurzgesagt", "bilim"),
    ("Formula1", "Formula 1", "spor"),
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
    if not title or len(title) < 16:
        return False
    low = f"{title} {desc}".lower()
    if any(pat in low for pat in LOW_VALUE_PATTERNS):
        return False
    return True


def extract_item_image(item):
    for tag in [
        "{http://search.yahoo.com/mrss/}content",
        "{http://search.yahoo.com/mrss/}thumbnail",
        "enclosure",
    ]:
        el = item.find(tag)
        if el is not None and el.attrib.get("url"):
            u = el.attrib["url"].strip()
            if u.startswith("http"):
                return u
    desc = item.findtext("description") or ""
    m = re.search(r'<img[^>]+src=["\'](https?://[^"\']+)["\']', desc, re.I)
    if m:
        return m.group(1)
    return ""


def fetch_article_body_and_og(url):
    if not url or not url.startswith("http"):
        return "", ""
    try:
        page = http_get(url, timeout=7)[:150000]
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

    cleaned = re.sub(r"<(script|style|noscript|svg|header|footer|nav|aside|form)[^>]*>[\s\S]*?</\1>", " ", page, flags=re.I)
    art_m = re.search(r"<article[^>]*>([\s\S]*?)</article>", cleaned, re.I)
    scope = art_m.group(1) if art_m else cleaned

    paras = []
    seen_p = set()
    noise_words = ("çerez", "cookie", "abone ol", "tüm hakları saklıdır", "copyright", "reklam", "bizi takip edin", "gizlilik politikası")
    for pm in re.finditer(r"<p[^>]*>([\s\S]*?)</p>", scope, re.I):
        ptxt = strip_html(pm.group(1))
        if len(ptxt) < 42 or len(ptxt) > 850:
            continue
        low = ptxt.lower()
        if any(nw in low for nw in noise_words):
            continue
        if low in seen_p:
            continue
        seen_p.add(low)
        paras.append(ptxt)
        if sum(len(x) for x in paras) >= 2400 or len(paras) >= 10:
            break

    body_text = metin_temizle("\n".join(paras))[:2600]
    return og_img, body_text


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


def enrich_single_candidate(raw_item):
    og_img, body_text = fetch_article_body_and_og(raw_item["url"])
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
        "publishedAt": raw_item["publishedAt"],
        "dil": "en" if raw_item["source"] in YABANCI else "tr",
        "_rawBody": body_text or desc,
    }


def fetch_rss_cards(max_per_source=22):
    ham = []
    gorulen = set()
    now_ms = int(time.time() * 1000)

    for s_idx, (cat, source_name, url) in enumerate(RSS_SOURCES):
        try:
            root = ET.fromstring(http_get(url, timeout=13).lstrip("\ufeff \r\n"))
            added = 0
            for it in list(oge_oku(root))[:YABANCI.get(source_name, max_per_source)]:
                title, desc = strip_html(it["title"]), metin_temizle(strip_html(it["desc"]))
                if not is_worthy_news(title, desc) or title.lower() in gorulen or it["link"] in gorulen:
                    continue
                gorulen.update((title.lower(), it["link"] or title.lower()))
                ham.append({
                    "id": "news-" + hashlib.md5(f"{source_name}:{title}".encode("utf-8")).hexdigest()[:10],
                    "category": tur_bul(cat, it["link"]),
                    "source": source_name,
                    "title": title,
                    "desc": desc,
                    "url": it["link"],
                    "rss_img": extract_item_image(it["el"]),
                    "publishedAt": min(now_ms, parse_pubdate_ms(it["pub"], now_ms - (added * 60000) - (s_idx * 5000))),
                })
                added += 1
            print(f"{source_name} ({cat}): {added} haber")
        except Exception as e:
            print(f"[WARN] RSS failed ({source_name}, {cat}): {e}")

    ham = [h for h in ham if now_ms - h["publishedAt"] < 5 * 86400000]
    ham.sort(key=lambda h: h["publishedAt"], reverse=True)
    raw_candidates = []
    for kume in kumele(ham):
        uyeler = [ham[i] for i in kume]
        bas = max(uyeler, key=lambda h: (len(h["desc"]) > 80, h["publishedAt"]))
        kaynaklar = list(dict.fromkeys(h["source"] for h in uyeler))
        parcalar = [{"source": h["source"], "title": h["title"][:140], "ozet": h["desc"][:320], "url": h["url"], "img": h["rss_img"], "publishedAt": h["publishedAt"]} for h in uyeler]
        raw_candidates.append({**bas, "sources": kaynaklar, "publishedAt": uyeler[0]["publishedAt"], "parcalar": parcalar[:8] if len(parcalar) > 1 else []})

    print(f"Collected {len(ham)} news, {len(raw_candidates)} separate events across {len(RSS_SOURCES)} sources.")
    cards = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
        for card, ham_kart in zip(ex.map(enrich_single_candidate, raw_candidates), raw_candidates):
            card["parcalar"] = ham_kart["parcalar"]
            cards.append(card)
    cards.sort(key=lambda c: c.get("publishedAt", 0), reverse=True)
    return cards


AGIR = re.compile(r"öldü|ölüm|katliam|idam|suikast|savaş|deprem|kaza|çöktü|düştü|yangın|patla|saldır|bomba|terör|infaz|cinayet|facia", re.I)


def ilk_cumleler(metin, sinir=280):
    c, out = re.split(r"(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ])", re.sub(r"\s+", " ", metin or "").strip()), ""
    for x in c:
        if out and len(out) + len(x) > sinir:
            break
        out = f"{out} {x}".strip()
    return out[:sinir + 120]


def bilgi_karti(kimlik, tur, baslik, metin, ozet, sayfa, adres, gorsel, etiket, gun):
    return {
        "id": f"bilgi-{hashlib.md5(kimlik.encode('utf-8')).hexdigest()[:10]}", "isBilgi": True, "gun": gun, "category": tur, "tags": [etiket],
        "title": baslik[:120], "highlights": [], "summary": ozet, "deep": re.sub(r"\s+", " ", metin)[:1300], "why": None, "bothSides": None, "timeline": [],
        "personalImpact": None, "glossary": [], "icebreaker": "", "source": f"Vikipedi, {sayfa}"[:80], "sourceCount": 1, "timeLabel": "Bilgi",
        "url": adres, "image": gorsel, "dil": "tr",
    }


def bugunun_bilgisi(gun):
    """Her gün 15 kaynaklı bilgi: tarihte bugün ve Vikipedi'nin seçkin, kaliteli maddeleri."""
    cards = []
    ay, g = gun[5:7], gun[8:10]
    try:
        d = json.loads(http_get(f"https://api.wikimedia.org/feed/v1/wikipedia/tr/onthisday/all/{ay}/{g}", timeout=20))
        olay = [*(d.get("selected") or []), *(d.get("events") or [])]
        gorulen = set()
        for o in olay:
            sayfalar = [p for p in o.get("pages") or [] if len(p.get("extract") or "") > 180]
            p = next((p for p in sayfalar if p.get("thumbnail")), None)
            metin = strip_html(o.get("text") or "")
            if not p or p["title"] in gorulen or AGIR.search(metin) or len(metin) < 25:
                continue
            gorulen.add(p["title"])
            ad = p.get("normalizedtitle") or p["title"].replace("_", " ")
            gorsel = (p.get("originalimage") or p["thumbnail"])["source"] if (p.get("originalimage") or {}).get("width", 9999) < 2600 else p["thumbnail"]["source"]
            cards.append(bilgi_karti(f"{gun}{o.get('year')}{p['title']}", "tarih", f"{o.get('year')}: {metin}" if len(metin) < 95 else f"{o.get('year')} yılında bugün: {ad}", f"{metin} {p['extract']}", f"{o.get('year')} yılında bugün: {metin}", ad, p["content_urls"]["mobile"]["page"], gorsel, "tarihte bugün", gun))
        random.Random(gun).shuffle(cards)
        cards = cards[:5]
        print(f"Tarihte bugün: {len(gorulen)} uygun olay, {len(cards)} kart")
    except Exception as e:
        print(f"[WARN] Tarihte bugün: {type(e).__name__} {e}")
    api = "https://tr.wikipedia.org/w/api.php?format=json&formatversion=2&action=query&"
    adlar = []
    for k in ("Kategori:Seçkin maddeler", "Kategori:Kaliteli maddeler"):
        devam = ""
        try:
            for _ in range(4):
                d = json.loads(http_get(api + urllib.parse.urlencode({"list": "categorymembers", "cmtitle": k, "cmnamespace": 0, "cmlimit": 500, **({"cmcontinue": devam} if devam else {})}), timeout=20))
                adlar += [x["title"] for x in d["query"]["categorymembers"]]
                devam = (d.get("continue") or {}).get("cmcontinue")
                if not devam:
                    break
        except Exception as e:
            print(f"[WARN] {k}: {type(e).__name__} {e}")
    adlar = sorted(set(adlar))
    print(f"Seçkin ve kaliteli madde: {len(adlar)}")
    random.Random(gun).shuffle(adlar)
    for i in range(0, min(len(adlar), 60), 20):
        if len(cards) >= 15:
            break
        try:
            d = json.loads(http_get(api + urllib.parse.urlencode({"prop": "extracts|pageimages|info", "exintro": 1, "explaintext": 1, "exlimit": 20, "piprop": "thumbnail", "pithumbsize": 1000, "inprop": "url", "titles": "|".join(adlar[i:i + 20])}), timeout=20))
            for p in d["query"]["pages"]:
                metin = (p.get("extract") or "").strip()
                if len(cards) < 15 and len(metin) > 260 and p.get("thumbnail"):
                    cards.append(bilgi_karti(f"{gun}{p['title']}", "ilginc", p["title"], metin, ilk_cumleler(metin), p["title"], p["fullurl"], p["thumbnail"]["source"], "ansiklopedi", gun))
        except Exception as e:
            print(f"[WARN] Vikipedi maddeleri: {type(e).__name__} {e}")
    simdi = int(time.time() * 1000)
    for i, c in enumerate(cards):
        c["publishedAt"] = simdi - i * 1000
    return cards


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
            for e in kok_el.findall(f"{ATOM}entry")[:4]:
                vid = e.findtext("{http://www.youtube.com/xml/schemas/2015}videoId")
                baslik = strip_html(e.findtext(f"{ATOM}title") or "")
                if vid and baslik:
                    bulunan.append({"id": f"vid-{vid}", "video": vid, "kanal": ad, "kanalId": kid, "category": tur, "title": re.sub(r"\s*#\w+", "", baslik).strip()[:120] or baslik[:120], "publishedAt": parse_pubdate_ms(e.findtext(f"{ATOM}published") or "", int(time.time() * 1000))})
        except Exception as e:
            print(f"[WARN] Video {ad}: {type(e).__name__} {e}")
        out += bulunan or [v for v in eski if v["kanal"] == ad]
        print(f"Video {ad}: {len(bulunan)}")
    return sorted((v for v in out if time.time() * 1000 - v["publishedAt"] < 45 * 86400000), key=lambda v: -v["publishedAt"])


def polish_batch_with_gemini(batch, api_key):
    compact = [
        {
            "id": c["id"],
            "cat": c["category"],
            "title": c["title"],
            "body": (c.get("_rawBody") or c.get("deep") or c.get("summary") or "")[:1500],
            **({"kaynaklar": [{"k": p["source"], "b": p["title"], "o": p["ozet"][:200]} for p in c["parcalar"]]} if len(c.get("sources") or []) > 1 else {}),
        }
        for c in batch
    ]
    prompt = (
        "Aşağıdaki güncel haberlerin TAM METNİNİ oku ve okuyucunun dış siteye gitmesine gerek kalmayacak şekilde Türkçe özetle.\n"
        "Her haber için:\n"
        "- title: Maks 11 kelime, tık tuzağı olmayan net Türkçe başlık (İngilizce ise Türkçeye çevir)\n"
        "- highlights: Haberin bilgi yoğunluğuna göre 2 ila 5 kısa, somut, vurucu madde (kim/ne/rakam/karar/sonuç net)\n"
        "- summary: 1-2 cümlelik net özet\n"
        "- deep: Tüm önemli arka planı, rakamları ve sonucu anlatan 4-5 cümlelik tam okuma özeti\n"
        "- why: 1 kısa cümle 'Neden Önemli?' (gereksizse boş)\n"
        "- bothSides: SADECE tartışmalı ekonomi/politika/dünya haberi ise {\"pro\":\"Destekleyen görüş (1 cümle)\",\"con\":\"Eleştiren görüş (1 cümle)\"}, değilse null\n"
        "- timeline: SADECE süregelen büyük bir olay ise son 2-3 kısa kronolojik dönüm noktası dizisi, değilse []\n"
        "- personalImpact: SADECE Türkiye/Ankara günlük hayatı veya aile bütçesini etkiliyorsa 1 net cümle, değilse \"\"\n"
        "- glossary: Metinde geçen 1-2 teknik/ekonomik/bilimsel terim varsa [{\"term\":\"...\",\"def\":\"1 cümle sade açıklama\"}], yoksa []\n"
        "- category: turkiye, dunya, ekonomi, teknoloji, bilim, spor, tarih, ilginc içinden konuya en uyanı\n"
        "- fark: SADECE 'kaynaklar' verilmişse ve kaynaklar rakamda, vurguda veya iddiada gerçekten ayrışıyorsa 1 cümle, değilse \"\"\n"
        "- icebreaker: Ortamda sohbet açacak 1 doğal cümle\n"
        "- tags: 2-4 kısa Türkçe etiket\n"
        'SADECE JSON döndür: {"items":[{"id":"...","title":"...","highlights":["..."],"summary":"...","deep":"...","why":"","bothSides":null,"timeline":[],"personalImpact":"","glossary":[],"icebreaker":"...","category":"...","fark":"","tags":["..."]}]}\n\n'
        + json.dumps(compact, ensure_ascii=False)
    )
    body = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.35, "maxOutputTokens": 8000, "responseMimeType": "application/json"},
    }).encode("utf-8")

    for model in ("gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash"):
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        try:
            req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=60) as r:
                res = json.loads(r.read().decode("utf-8"))
            txt = res["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(txt)
            items = parsed.get("items", [])
            if isinstance(items, list) and items:
                return {it["id"]: it for it in items if isinstance(it, dict) and it.get("id")}
        except Exception as e:
            print(f"[WARN] Gemini ({model}) batch failed: {type(e).__name__} {getattr(e, 'code', '')}")
    return {}


def polish_with_gemini(cards, api_key):
    if not api_key or not cards:
        return cards
    polished_total = 0
    sira = [c for c in cards if not c.get("ai")][:64]
    for i in range(0, len(sira), 8):
        batch = sira[i : i + 8]
        by_id = polish_batch_with_gemini(batch, api_key)
        for c in batch:
            p = by_id.get(c["id"])
            if not p:
                continue
            polished_total += 1
            c["ai"] = True
            c["dil"] = "tr"
            if p.get("category") in ("turkiye", "dunya", "ekonomi", "teknoloji", "bilim", "spor", "tarih", "ilginc"):
                c["category"] = p["category"]
            if p.get("fark") and c.get("parcalar"):
                c["fark"] = str(p["fark"]).strip()[:240]
            if p.get("title"):
                c["title"] = str(p["title"]).strip()[:120]
            if isinstance(p.get("highlights"), list):
                hl = [str(x).strip() for x in p["highlights"] if str(x).strip()][:5]
                if hl:
                    c["highlights"] = hl
            if p.get("summary"):
                c["summary"] = str(p["summary"]).strip()[:300]
            if p.get("deep"):
                c["deep"] = str(p["deep"]).strip()[:1300]
            if p.get("why"):
                c["why"] = str(p["why"]).strip()[:200]
            bs = p.get("bothSides")
            if isinstance(bs, dict) and bs.get("pro") and bs.get("con"):
                c["bothSides"] = {"pro": str(bs["pro"]).strip()[:200], "con": str(bs["con"]).strip()[:200]}
            if isinstance(p.get("timeline"), list) and p["timeline"]:
                c["timeline"] = [str(x).strip()[:160] for x in p["timeline"][:3] if str(x).strip()]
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
    print(f"Polished {polished_total}/{len(cards)} news cards with Gemini.")
    return cards


def main():
    deneme = "--deneme" in sys.argv  # dosyayı yazmadan kaynakları ve anahtarı sınar
    existing_seeds = []
    islenmis = {}
    prev = {}
    if OUT_FILE.exists():
        try:
            prev = json.loads(OUT_FILE.read_text(encoding="utf-8"))
            islenmis = {c["id"]: c for c in prev.get("cards", []) if c.get("ai")}
            existing_seeds = [c for c in prev.get("cards", []) if str(c.get("id", "")).startswith("seed-")]
        except Exception:
            existing_seeds = []

    news = fetch_rss_cards(max_per_source=22)
    # Önceki turda işlenen haber yeniden sorulmaz; olaya yeni parça eklendiyse sorulur.
    for i, c in enumerate(news):
        e = islenmis.get(c["id"])
        if e and len(e.get("parcalar") or []) == len(c["parcalar"]):
            news[i] = {**e, "publishedAt": c["publishedAt"], "image": c["image"] or e.get("image", "")}
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if api_key and news:
        news = polish_with_gemini(news, api_key)
    elif not api_key:
        print("[WARN] GEMINI_API_KEY boş: haberler yapay zekadan geçmedi. Uygulama bu işi telefonda yapar.")

    for c in news:
        c.pop("_rawBody", None)

    gun = datetime.fromtimestamp(time.time() + 3 * 3600, timezone.utc).strftime("%Y-%m-%d")
    bilgi = [c for c in prev.get("cards", []) if c.get("isBilgi") and c.get("gun") == gun]
    if len(bilgi) < 8 or deneme:
        bilgi = bugunun_bilgisi(gun) or [c for c in prev.get("cards", []) if c.get("isBilgi")]
    videolar = kisa_videolar(prev.get("videolar") or [])

    if deneme:
        for c in bilgi:
            print("BİLGİ", c["category"], "|", c["title"], "|", c["summary"][:140], "|", c["image"][:70])
        for v in videolar:
            print("VİDEO", v["kanal"], v["video"], v["title"])
        for c in [c for c in news if len(c["parcalar"]) > 1][:25]:
            print("OLAY", c["sourceCount"], len(c["parcalar"]), c["title"][:80], c["sources"])
        print("Deneme: dosya yazılmadı.", {k: sum(c["category"] == k for c in news) for k in sorted({c["category"] for c in news})})
        return
    if not news:
        print("[WARN] Hiç haber gelmedi, eski dosya korunuyor.")
        return
    merged = news + bilgi + existing_seeds
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(
        json.dumps(
            {
                "updatedAt": datetime.now(timezone.utc).isoformat(),
                "newsCount": len(news),
                "count": len(merged),
                "cards": merged,
                "videolar": videolar,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Wrote {len(merged)} total cards ({len(news)} worthy news + {len(existing_seeds)} seeds) to {OUT_FILE}")


if __name__ == "__main__":
    main()
