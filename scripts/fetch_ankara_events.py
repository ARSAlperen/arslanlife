#!/usr/bin/env python3
"""
ArslanLife — Ankara Konser, Tiyatro & Sergi Bilet Radarı
Reads tracked keywords from Firebase Firestore (rooms/ARSLAN -> shared.ankaraRadar.keywords)
and checks public Google News TR RSS + public Ankara culture feeds.
Writes data/ankara-events.json and sends ntfy alerts for brand-new matches.
"""
import hashlib
import json
import os
import re
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

OUTPUT_PATH = os.path.join("data", "ankara-events.json")
DEFAULT_KEYWORDS = [
    "CSO Ada Ankara",
    "CerModern",
    "Ankara Devlet Tiyatrosu",
    "IF Performance Hall Ankara",
    "Congresium Ankara",
]

FIREBASE_PROJECT_ID = os.environ.get("FIREBASE_PROJECT_ID", "").strip()
FIREBASE_API_KEY = os.environ.get("FIREBASE_API_KEY", "").strip()
ROOM_CODE = os.environ.get("ARSLANLIFE_ROOM", "ARSLAN").strip() or "ARSLAN"
NTFY_TOPIC = os.environ.get("NTFY_TOPIC", "").strip().replace("https://ntfy.sh/", "").strip("/")


def now_iso():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load_prev():
    try:
        with open(OUTPUT_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def fetch_firestore_keywords():
    if not FIREBASE_PROJECT_ID:
        return []
    url = f"https://firestore.googleapis.com/v1/projects/{FIREBASE_PROJECT_ID}/databases/(default)/documents/rooms/{ROOM_CODE}"
    if FIREBASE_API_KEY:
        url += f"?key={urllib.parse.quote(FIREBASE_API_KEY)}"
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "ArslanLife-Radar/1.0"})
        with urllib.request.urlopen(req, timeout=12) as resp:
            doc = json.loads(resp.read().decode("utf-8"))
        fields = doc.get("fields", {}).get("shared", {}).get("mapValue", {}).get("fields", {})
        radar = fields.get("ankaraRadar", {}).get("mapValue", {}).get("fields", {})
        vals = radar.get("keywords", {}).get("arrayValue", {}).get("values", [])
        kws = [v.get("stringValue", "").strip() for v in vals if v.get("stringValue")]
        return [k for k in kws if k]
    except Exception as e:
        print("Firestore keyword fetch skipped:", e)
        return []


def fetch_google_news_rss(keyword):
    q = f'"{keyword}" Ankara (konser OR tiyatro OR sergi OR bilet OR etkinlik)'
    url = f"https://news.google.com/rss/search?q={urllib.parse.quote(q)}&hl=tr&gl=TR&ceid=TR:tr"
    items = []
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 ArslanLife/6.0"})
        with urllib.request.urlopen(req, timeout=12) as resp:
            xml_bytes = resp.read()
        root = ET.fromstring(xml_bytes)
        for item in root.findall(".//item")[:5]:
            title = (item.findtext("title") or "").strip()
            link = (item.findtext("link") or "").strip()
            pub = (item.findtext("pubDate") or "").strip()
            if not title or not link:
                continue
            eid = hashlib.md5(f"{title}|{link}".encode("utf-8")).hexdigest()[:12]
            items.append({
                "id": eid,
                "keyword": keyword,
                "title": re.sub(r"\s+-\s+[^-]+$", "", title).strip(),
                "source": title.split(" - ")[-1].strip() if " - " in title else "Ankara Kültür",
                "url": link,
                "pubDate": pub,
            })
    except Exception as e:
        print(f"RSS error for {keyword}:", e)
    return items


def send_ntfy(title, message, click=""):
    if not NTFY_TOPIC or not message:
        return
    payload = {
        "topic": NTFY_TOPIC,
        "title": title[:120],
        "message": message[:600],
        "priority": 3,
        "tags": ["ticket", "performing_arts"],
    }
    if click:
        payload["click"] = click
    try:
        req = urllib.request.Request(
            "https://ntfy.sh/",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        urllib.request.urlopen(req, timeout=10)
    except Exception as e:
        print("ntfy failed:", e)


def main():
    prev = load_prev()
    prev_ids = set(prev.get("seenIds") or [])

    kws = fetch_firestore_keywords()
    if not kws:
        kws = DEFAULT_KEYWORDS
    # Deduplicate while preserving order, max 12 keywords
    seen_kw = set()
    final_kws = []
    for k in kws:
        kl = k.lower()
        if kl not in seen_kw:
            seen_kw.add(kl)
            final_kws.append(k)
    final_kws = final_kws[:12]

    all_events = []
    seen_event_ids = set()
    for kw in final_kws:
        for ev in fetch_google_news_rss(kw):
            if ev["id"] not in seen_event_ids:
                seen_event_ids.add(ev["id"])
                all_events.append(ev)

    new_events = [e for e in all_events if e["id"] not in prev_ids]
    if new_events and prev_ids:
        lines = [f"🎫 [{e['keyword']}] {e['title']}" for e in new_events[:4]]
        send_ntfy(
            title=f"🎭 Ankara Etkinlik Radarı ({len(new_events)} yeni)",
            message="\n".join(lines),
            click=new_events[0].get("url", ""),
        )

    all_seen = list(prev_ids | seen_event_ids)[-300:]
    out = {
        "updatedAt": now_iso(),
        "keywords": final_kws,
        "events": all_events[:40],
        "seenIds": all_seen,
    }
    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(f"Saved {len(all_events)} Ankara events for {len(final_kws)} keywords.")


if __name__ == "__main__":
    main()
