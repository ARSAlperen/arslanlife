#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ArslanLife 0 TL Limitsiz Akış & Haber Derleyici (GitHub Actions)
- Türkiye & Dünya güvenilir RSS kaynaklarından göstermeye layık TÜM güncel haberleri çeker.
- Çapraz doğrulama (sourceCount): Aynı haberi veren farklı kaynakları sayar.
- Gerçek yayın tarihini (<pubDate>) okur (Son 6 saat filtresi için).
- GEMINI_API_KEY tanımlıysa: 2-5 vurucu madde (highlights), tam okuma özeti (deep),
  gerektiğinde İki Açı (bothSides), Zaman Çizelgesi (timeline), Bana Etkisi (personalImpact)
  ve Teknik Terim Sözlüğü (glossary) üretir.
"""
import concurrent.futures
import email.utils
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
    ("turkiye", "NTV Türkiye", "https://www.ntv.com.tr/turkiye.rss"),
    ("turkiye", "TRT Haber", "https://www.trthaber.com/sondakika.rss"),
    ("dunya", "Euronews Türkçe", "https://tr.euronews.com/rss?format=mrss&level=theme&name=news"),
    ("dunya", "NTV Dünya", "https://www.ntv.com.tr/dunya.rss"),
    ("ekonomi", "NTV Ekonomi", "https://www.ntv.com.tr/ekonomi.rss"),
    ("ekonomi", "Bloomberg HT", "https://www.bloomberght.com/rss"),
    ("teknoloji", "NTV Teknoloji", "https://www.ntv.com.tr/teknoloji.rss"),
    ("spor", "NTV Spor", "https://www.ntv.com.tr/spor.rss"),
    ("bilim", "ScienceDaily", "https://www.sciencedaily.com/rss/top/science.xml"),
]

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

LOW_VALUE_PATTERNS = (
    "burç yorum", "günlük burç", "astroloji", "milli piyango", "sayısal loto",
    "şans topu", "on numara", "süper loto", "foto galeri", "galeri:",
    "kimdir?", "kaç yaşında?", "nereli?", "saat kaçta, hangi kanalda",
    "canlı izle", "şifresiz izle", "ne zaman yayınlanacak", "fragmanı yayınlandı",
)


def http_get(url, timeout=11):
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


def parse_pubdate_ms(pub_str, fallback_ms):
    if not pub_str:
        return fallback_ms
    try:
        dt = email.utils.parsedate_to_datetime(pub_str.strip())
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return int(dt.timestamp() * 1000)
    except Exception:
        return fallback_ms


def title_tokens(title):
    words = re.findall(r"[a-zA-ZçğıöşüÇĞİÖŞÜ0-9]{4,}", title.lower())
    return set(words)


def find_similar_index(title, seen_token_sets):
    toks = title_tokens(title)
    if len(toks) < 2:
        return -1
    for idx, prev in enumerate(seen_token_sets):
        inter = len(toks & prev)
        if inter >= 3 and inter / min(len(toks), len(prev)) >= 0.62:
            return idx
    return -1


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

    body_text = "\n".join(paras)[:2600]
    return og_img, body_text


def fallback_highlights_from_text(title, desc, body):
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
        "icebreaker": f"“Gündemde dikkat çeken bir gelişme: {title[:78]}”",
        "source": raw_item["source"],
        "sources": sources,
        "sourceCount": len(sources),
        "timeLabel": "Güncel Haber",
        "url": raw_item["url"],
        "image": img,
        "publishedAt": raw_item["publishedAt"],
        "_rawBody": body_text or desc,
    }


def fetch_rss_cards(max_per_source=22):
    raw_candidates = []
    seen_titles = {}
    seen_token_sets = []
    now_ms = int(time.time() * 1000)

    for s_idx, (cat, source_name, url) in enumerate(RSS_SOURCES):
        try:
            xml_txt = http_get(url, timeout=13)
            root = ET.fromstring(xml_txt)
            items = root.findall(".//item")[:max_per_source]
            added = 0
            for it in items:
                title = strip_html(it.findtext("title") or "")
                desc = strip_html(it.findtext("description") or "")
                link = (it.findtext("link") or "").strip()
                pub_raw = it.findtext("pubDate") or ""
                if not is_worthy_news(title, desc):
                    continue
                tlow = title.lower()
                dup_idx = seen_titles.get(tlow, -1)
                if dup_idx < 0:
                    dup_idx = find_similar_index(title, seen_token_sets)
                if dup_idx >= 0:
                    # Çapraz doğrulama: farklı kaynaktan aynı haber!
                    if source_name not in raw_candidates[dup_idx]["sources"]:
                        raw_candidates[dup_idx]["sources"].append(source_name)
                    continue

                pub_ms = parse_pubdate_ms(pub_raw, now_ms - (added * 60000) - (s_idx * 5000))
                cid = "news-" + hashlib.md5(f"{source_name}:{title}".encode("utf-8")).hexdigest()[:10]
                idx = len(raw_candidates)
                seen_titles[tlow] = idx
                seen_token_sets.append(title_tokens(title))
                raw_candidates.append({
                    "id": cid,
                    "category": cat,
                    "source": source_name,
                    "sources": [source_name],
                    "title": title,
                    "desc": desc,
                    "url": link,
                    "rss_img": extract_item_image(it),
                    "publishedAt": pub_ms,
                })
                added += 1
        except Exception as e:
            print(f"[WARN] RSS failed ({source_name}): {e}")

    print(f"Collected {len(raw_candidates)} worthy unique news items across {len(RSS_SOURCES)} sources.")
    cards = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
        for card in ex.map(enrich_single_candidate, raw_candidates):
            if card:
                cards.append(card)
    cards.sort(key=lambda c: c.get("publishedAt", 0), reverse=True)
    return cards


def polish_batch_with_gemini(batch, api_key):
    compact = [
        {
            "id": c["id"],
            "cat": c["category"],
            "title": c["title"],
            "body": (c.get("_rawBody") or c.get("deep") or c.get("summary") or "")[:1500],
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
        "- icebreaker: Ortamda sohbet açacak 1 doğal cümle\n"
        "- tags: 2-4 kısa Türkçe etiket\n"
        'SADECE JSON döndür: {"items":[{"id":"...","title":"...","highlights":["..."],"summary":"...","deep":"...","why":"","bothSides":null,"timeline":[],"personalImpact":"","glossary":[],"icebreaker":"...","tags":["..."]}]}\n\n'
        + json.dumps(compact, ensure_ascii=False)
    )
    body = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.35, "maxOutputTokens": 4800, "responseMimeType": "application/json"},
    }).encode("utf-8")

    for model in ("gemini-2.5-flash-lite", "gemini-2.5-flash"):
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
    for i in range(0, min(len(cards), 64), 8):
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
    existing_seeds = []
    if OUT_FILE.exists():
        try:
            prev = json.loads(OUT_FILE.read_text(encoding="utf-8"))
            existing_seeds = [c for c in prev.get("cards", []) if str(c.get("id", "")).startswith("seed-")]
        except Exception:
            existing_seeds = []

    news = fetch_rss_cards(max_per_source=22)
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if api_key and news:
        news = polish_with_gemini(news, api_key)

    for c in news:
        c.pop("_rawBody", None)

    merged = news + existing_seeds
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    OUT_FILE.write_text(
        json.dumps(
            {
                "updatedAt": datetime.now(timezone.utc).isoformat(),
                "newsCount": len(news),
                "count": len(merged),
                "cards": merged,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print(f"Wrote {len(merged)} total cards ({len(news)} worthy news + {len(existing_seeds)} seeds) to {OUT_FILE}")


if __name__ == "__main__":
    main()
