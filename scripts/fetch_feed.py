#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ArslanLife 0 TL Akış & Haber Derleyici (GitHub Actions)
- Türkiye & Dünya güvenilir RSS kaynaklarından güncel haberleri ve gerçek görsellerini çeker.
- RSS'te görsel yoksa haber sayfasından og:image çeker.
- GEMINI_API_KEY tanımlıysa haberleri 2 cümlelik Instagram kartı diline + 'Neden Önemli?' özetine çevirir.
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
    req = urllib.request.Request(url, headers={"User-Agent": UA})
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


def fetch_og_image(url):
    if not url or not url.startswith("http"):
        return ""
    try:
        page = http_get(url, timeout=7)[:45000]
        for pat in [
            r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\'](https?://[^"\']+)["\']',
            r'<meta[^>]+content=["\'](https?://[^"\']+)["\'][^>]+property=["\']og:image["\']',
        ]:
            m = re.search(pat, page, re.I)
            if m:
                return html.unescape(m.group(1))
    except Exception:
        pass
    return ""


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
                img = extract_item_image(it) or fetch_og_image(link)
                cid = "news-" + hashlib.md5(f"{source_name}:{title}".encode("utf-8")).hexdigest()[:10]
                summary = desc[:220].rsplit(" ", 1)[0] + ("..." if len(desc) > 220 else "") if desc else title
                cards.append({
                    "id": cid,
                    "category": cat,
                    "tags": [cat, source_name.lower()],
                    "title": title[:110],
                    "summary": summary,
                    "deep": desc[:520] if desc else summary,
                    "why": None,
                    "icebreaker": f"“Gündemde şöyle bir gelişme gördüm: {title[:75]}...”",
                    "source": source_name,
                    "timeLabel": "Güncel Haber",
                    "url": link,
                    "image": img,
                    "publishedAt": now_ms - added * 60000,
                })
                added += 1
        except Exception as e:
            print(f"[WARN] RSS failed ({source_name}): {e}")
    return cards


def polish_with_gemini(cards, api_key):
    if not api_key or not cards:
        return cards
    sample = cards[:16]
    compact = [
        {"id": c["id"], "cat": c["category"], "title": c["title"], "summary": c["summary"]}
        for c in sample
    ]
    prompt = (
        "Aşağıdaki güncel haberleri Instagram Reels bilgi kartı formatına (Türkçe, sade, tarafsız, vurucu) özetle.\n"
        "Her haber için:\n"
        "- title: Maks 10 kelime, Türkçe, temiz başlık (İngilizce ise Türkçeye çevir)\n"
        "- summary: 2 kısa cümle, 5 saniyede okunur\n"
        "- why: 1 kısa cümle 'Neden Önemli?'\n"
        "- icebreaker: Ortamda sohbet açacak 1 doğal cümle\n"
        "- tags: 2-3 kısa Türkçe etiket\n"
        "SADECE JSON döndür: {\"items\":[{\"id\":\"...\",\"title\":\"...\",\"summary\":\"...\",\"why\":\"...\",\"icebreaker\":\"...\",\"tags\":[\"...\"]}]}\n\n"
        + json.dumps(compact, ensure_ascii=False)
    )
    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key={api_key}"
    body = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.4, "maxOutputTokens": 2400, "responseMimeType": "application/json"},
    }).encode("utf-8")
    try:
        req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=30) as r:
            res = json.loads(r.read().decode("utf-8"))
        txt = res["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(txt)
        by_id = {it["id"]: it for it in parsed.get("items", []) if isinstance(it, dict) and it.get("id")}
        for c in cards:
            p = by_id.get(c["id"])
            if not p:
                continue
            if p.get("title"):
                c["title"] = str(p["title"]).strip()[:115]
            if p.get("summary"):
                c["summary"] = str(p["summary"]).strip()[:280]
            if p.get("why"):
                c["why"] = str(p["why"]).strip()[:180]
            if p.get("icebreaker"):
                c["icebreaker"] = str(p["icebreaker"]).strip()[:200]
            if isinstance(p.get("tags"), list) and p["tags"]:
                c["tags"] = [str(t).strip().lower() for t in p["tags"][:4] if str(t).strip()]
        print(f"Polished {len(by_id)} cards with Gemini.")
    except Exception as e:
        print(f"[WARN] Gemini polish skipped: {e}")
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
