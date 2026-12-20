#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ArslanLife 0 TL Akış & Haber Derleyici (GitHub Actions)
- Türkiye & Dünya güvenilir RSS kaynaklarından güncel haberleri, görsellerini VE asıl makale gövde metnini çeker.
- GEMINI_API_KEY tanımlıysa tık tuzağını ayıklayıp içeriğin derinliğine göre 2-5 vurucu madde (highlights) + siteye gitmeye gerek bırakmayan tam özet (deep) üretir.
- Çıktıyı data/feed.json olarak kaydeder.
"""
import hashlib
import html
import json
import os
import re
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_FILE = ROOT / "data" / "feed.json"

RSS_SOURCES = [
    ("turkiye", "BBC Türkçe", "https://feeds.bbci.co.uk/turkce/rss.xml"),
    ("turkiye", "NTV Gündem", "https://www.ntv.com.tr/turkiye.rss"),
    ("dunya", "Euronews Türkçe", "https://tr.euronews.com/rss?format=mrss&level=theme&name=news"),
    ("ekonomi", "NTV Ekonomi", "https://www.ntv.com.tr/ekonomi.rss"),
    ("teknoloji", "NTV Teknoloji", "https://www.ntv.com.tr/teknoloji.rss"),
    ("spor", "NTV Spor", "https://www.ntv.com.tr/spor.rss"),
    ("bilim", "ScienceDaily", "https://www.sciencedaily.com/rss/top/science.xml"),
]

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"


def http_get(url, timeout=12):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", errors="replace")


def strip_html(text):
    if not text:
        return ""
    text = html.unescape(text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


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
    """Haber sayfasından og:image ve temiz makale gövde paragraflarını çeker."""
    if not url or not url.startswith("http"):
        return "", ""
    try:
        page = http_get(url, timeout=8)[:160000]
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

    # Gürültülü blokları temizle
    cleaned = re.sub(r"<(script|style|noscript|svg|header|footer|nav|aside|form)[^>]*>[\s\S]*?</\1>", " ", page, flags=re.I)
    # Varsa <article> veya <main> içini önceliklendir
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
        if sum(len(x) for x in paras) >= 2600 or len(paras) >= 12:
            break

    body_text = "\n".join(paras)[:2800]
    return og_img, body_text


def fallback_highlights_from_text(title, desc, body):
    """Gemini erişilemezse makale gövdesinden kesilmemiş 2-4 net cümle çıkarır."""
    source_txt = (body or "").replace("\n", " ").strip() or (desc or "").strip()
    if not source_txt:
        return [title]
    sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", source_txt) if len(s.strip()) >= 28]
    picks = []
    for s in sents:
        if s.lower() == title.lower():
            continue
        clean = s[:175].rsplit(" ", 1)[0] + "." if len(s) > 175 else s
        if clean not in picks:
            picks.append(clean)
        if len(picks) >= 4:
            break
    return picks if picks else [source_txt[:220]]


def fetch_rss_cards(per_source=4):
    cards = []
    seen_titles = set()
    now_ms = int(time.time() * 1000)

    for cat, source_name, url in RSS_SOURCES:
        try:
            xml_txt = http_get(url, timeout=14)
            root = ET.fromstring(xml_txt)
            items = root.findall(".//item")[: per_source * 2]
            added = 0
            for it in items:
                if added >= per_source:
                    break
                title = strip_html(it.findtext("title") or "")
                desc = strip_html(it.findtext("description") or "")
                link = (it.findtext("link") or "").strip()
                if not title or len(title) < 12 or title.lower() in seen_titles:
                    continue
                seen_titles.add(title.lower())

                rss_img = extract_item_image(it)
                og_img, body_text = fetch_article_body_and_og(link)
                img = rss_img or og_img

                cid = "news-" + hashlib.md5(f"{source_name}:{title}".encode("utf-8")).hexdigest()[:10]
                highlights = fallback_highlights_from_text(title, desc, body_text)
                summary = highlights[0] if highlights else (desc[:240] or title)
                deep_fallback = body_text[:1100] if len(body_text) > len(desc) else (desc[:700] or summary)

                cards.append({
                    "id": cid,
                    "category": cat,
                    "tags": [cat, source_name.lower()],
                    "title": title[:115],
                    "highlights": highlights,
                    "summary": summary,
                    "deep": deep_fallback,
                    "why": None,
                    "icebreaker": f"“Gündemde dikkat çeken bir gelişme: {title[:75]}”",
                    "source": source_name,
                    "timeLabel": "Güncel Haber",
                    "url": link,
                    "image": img,
                    "publishedAt": now_ms - added * 60000,
                    "_rawBody": body_text or desc,
                })
                added += 1
        except Exception as e:
            print(f"[WARN] RSS failed ({source_name}): {e}")
    return cards


def polish_batch_with_gemini(batch, api_key):
    compact = [
        {
            "id": c["id"],
            "cat": c["category"],
            "title": c["title"],
            "body": (c.get("_rawBody") or c.get("deep") or c.get("summary") or "")[:1800],
        }
        for c in batch
    ]
    prompt = (
        "Aşağıdaki güncel haberlerin TAM METNİNİ oku ve okuyucunun dış siteye gitmesine hiç gerek kalmayacak şekilde Türkçe özetle.\n"
        "Her haber için:\n"
        "- title: Maks 11 kelime, tık tuzağı olmayan net Türkçe başlık (İngilizce ise Türkçeye çevir)\n"
        "- highlights: Haberin asıl haber değerini taşıyan EN CAN ALICI noktalar listesi (tamamen haberin bilgi yoğunluğuna göre 2 ila 5 kısa, somut madde; kim/ne/rakam/karar/sonuç net olsun; boş dolgu cümle yazma, yarım bırakma)\n"
        "- summary: 1-2 cümlelik tek parça net özet\n"
        "- deep: Siteye gitmeden tüm önemli arka planı, rakamları ve sonucu anlatan 4-5 cümlelik temiz okuma özeti\n"
        "- why: 1 kısa cümle 'Neden Önemli / Ne Değişiyor?' (gereksizse boş bırak)\n"
        "- icebreaker: Ortamda sohbet açacak 1 doğal cümle\n"
        "- tags: 2-4 kısa Türkçe etiket\n"
        'SADECE JSON döndür: {"items":[{"id":"...","title":"...","highlights":["...","..."],"summary":"...","deep":"...","why":"...","icebreaker":"...","tags":["..."]}]}\n\n'
        + json.dumps(compact, ensure_ascii=False)
    )
    body = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.35, "maxOutputTokens": 4096, "responseMimeType": "application/json"},
    }).encode("utf-8")

    for model in ("gemini-2.5-flash", "gemini-2.5-flash-lite"):
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        try:
            req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
            with urllib.request.urlopen(req, timeout=35) as r:
                res = json.loads(r.read().decode("utf-8"))
            txt = res["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(txt)
            items = parsed.get("items", [])
            if isinstance(items, list) and items:
                return {it["id"]: it for it in items if isinstance(it, dict) and it.get("id")}
        except Exception as e:
            print(f"[WARN] Gemini ({model}) batch failed: {e}")
    return {}


def polish_with_gemini(cards, api_key):
    if not api_key or not cards:
        return cards
    polished_total = 0
    for i in range(0, min(len(cards), 24), 8):
        batch = cards[i : i + 8]
        by_id = polish_batch_with_gemini(batch, api_key)
        for c in batch:
            p = by_id.get(c["id"])
            if not p:
                continue
            polished_total += 1
            if p.get("title"):
                c["title"] = str(p["title"]).strip()[:120]
            if isinstance(p.get("highlights"), list):
                hl = [str(x).strip() for x in p["highlights"] if str(x).strip()][:5]
                if hl:
                    c["highlights"] = hl
            if p.get("summary"):
                c["summary"] = str(p["summary"]).strip()[:300]
            if p.get("deep"):
                c["deep"] = str(p["deep"]).strip()[:1200]
            if p.get("why"):
                c["why"] = str(p["why"]).strip()[:200]
            if p.get("icebreaker"):
                c["icebreaker"] = str(p["icebreaker"]).strip()[:220]
            if isinstance(p.get("tags"), list) and p["tags"]:
                c["tags"] = [str(t).strip().lower() for t in p["tags"][:4] if str(t).strip()]
    print(f"Polished {polished_total} cards with Gemini (full article extraction).")
    return cards


def main():
    existing_seeds = []
    if OUT_FILE.exists():
        try:
            prev = json.loads(OUT_FILE.read_text(encoding="utf-8"))
            existing_seeds = [c for c in prev.get("cards", []) if str(c.get("id", "")).startswith("seed-")]
        except Exception:
            existing_seeds = []

    news = fetch_rss_cards(per_source=4)
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if api_key and news:
        news = polish_with_gemini(news, api_key)

    # Dahili _rawBody alanını JSON'a yazmadan önce temizle
    for c in news:
        c.pop("_rawBody", None)

    merged = news + existing_seeds
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(
        json.dumps(
            {
                "updatedAt": datetime.now(timezone.utc).isoformat(),
                "count": len(merged[:40]),
                "cards": merged[:40],
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Wrote {len(merged[:40])} cards to {OUT_FILE}")


if __name__ == "__main__":
    main()
