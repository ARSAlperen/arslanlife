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
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime

import firestore_erisim
from suzgec import kart_mi, konu_mu

OUTPUT_PATH = os.path.join("data", "ankara-events.json")
DEFAULT_KEYWORDS = [
    "CSO Ada Ankara",
    "CerModern",
    "Ankara Devlet Tiyatrosu",
    "IF Performance Hall Ankara",
    "Congresium Ankara",
]

ROOM_CODE = firestore_erisim.oda_kodu()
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
    if not firestore_erisim.proje_id():
        return []
    try:
        doc = firestore_erisim.belge_oku(f"rooms/{ROOM_CODE}") or {}
        fields = doc.get("fields", {}).get("shared", {}).get("mapValue", {}).get("fields", {})
        radar = fields.get("ankaraRadar", {}).get("mapValue", {}).get("fields", {})
        vals = radar.get("keywords", {}).get("arrayValue", {}).get("values", [])
        kws = [v.get("stringValue", "").strip() for v in vals if v.get("stringValue")]
        return [k for k in kws if k]
    except Exception as e:
        print("Firestore keyword fetch skipped:", e)
        return []


def fetch_google_news_rss(keyword, sessiz=False):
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
            if not title or not link or konu_mu(title):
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
        print("RSS hatası (konser taraması):" if sessiz else f"RSS error for {keyword}:", type(e).__name__ if sessiz else e)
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


# ---- Sevilen sanatçıların Ankara konserleri ----
# Sanatçı adları kişisel zevktir: herkese açık data/ klasörüne ve iş akışı günlüğüne YAZILMAZ.
# Sonuç yalnız Firestore'a (rooms/{oda}/radar/konser) ve bildirime gider.
KONSER_SOZ = re.compile(r"konser|sahne|bilet|festival|turne|canlı|concert|tour|live", re.I)


def sade(s):
    s = (s or "").replace("İ", "i").replace("I", "ı").lower()
    return " " + " ".join(re.sub(r"[^\w]+", " ", s.translate(str.maketrans("ıçğöşü", "icgosu"))).split()) + " "


def takip_edilen_sanatcilar():
    adlar = []
    for kisi in ("alperen", "zeynep"):
        muzik = (firestore_erisim.belge_coz(firestore_erisim.belge_oku(f"rooms/{ROOM_CODE}/bolumler/{kisi}__music")).get("v")
                 or firestore_erisim.belge_coz(firestore_erisim.belge_oku(f"rooms/{ROOM_CODE}/profiles/{kisi}")).get("music") or {})
        adlar += [str(a).strip() for a in (muzik.get("konserTakip") or [])[:12]]
    tekil = {}
    for a in adlar:
        if len(sade(a).strip()) >= 3:
            tekil.setdefault(sade(a), a)
    return list(tekil.values())


def konser_uygun(sanatci, baslik):
    b = sade(baslik)
    return sade(sanatci) in b and "ankara" in b and bool(KONSER_SOZ.search(baslik))


def konser_tara():
    if not firestore_erisim.kimlikli_mi():
        print("Konser taraması atlandı: servis hesabı yok.")
        return
    yol = f"rooms/{ROOM_CODE}/radar/konser"
    eski = firestore_erisim.belge_coz(firestore_erisim.belge_oku(yol))
    gorulen = list(eski.get("gorulen") or [])
    sinir = datetime.now(timezone.utc) - timedelta(days=60)
    bulunan, kimlik = [], set()
    for sanatci in takip_edilen_sanatcilar():
        for ev in fetch_google_news_rss(sanatci, sessiz=True):
            try:
                tarih = parsedate_to_datetime(ev["pubDate"])
            except (TypeError, ValueError):
                continue
            if tarih < sinir or ev["id"] in kimlik or not konser_uygun(sanatci, ev["title"]):
                continue
            kimlik.add(ev["id"])
            bulunan.append({"id": ev["id"], "sanatci": sanatci, "baslik": ev["title"], "kaynak": ev["source"], "url": ev["url"], "tarih": tarih.isoformat()})
    bulunan.sort(key=lambda x: x["tarih"], reverse=True)
    yeni = [x for x in bulunan if x["id"] not in gorulen]
    firestore_erisim.belge_yaz(yol, {"updatedAt": now_iso(), "konserler": bulunan[:20], "gorulen": (gorulen + [x["id"] for x in yeni])[-300:]})
    if yeni:
        send_ntfy(title="🎫 Sevdiğin sanatçı Ankara'da", message="\n".join(f"{x['sanatci']}: {x['baslik']}" for x in yeni[:4]), click=yeni[0]["url"])
    print(f"Konser taraması: {len(bulunan)} haber, {len(yeni)} yeni.")


def main():
    try:
        konser_tara()
    except Exception as e:
        # Ayrıntı yazılmaz: günlük herkese açık, hata metninde adres ve sanatçı adı geçebilir.
        print("Konser taraması başarısız:", type(e).__name__)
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
