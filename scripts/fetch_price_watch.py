#!/usr/bin/env python3
"""
ArslanLife Genel Ürün Fiyat Radarı (0 TL • GitHub Actions + Playwright + ntfy)
- Reads tracked products from data/price-watch-targets.json AND optionally Firebase Firestore (rooms/{room}).
- Scrapes live TR lowest prices & product images via Akakçe (or direct URL).
- Maintains rolling 45-day price history in data/price-watch.json for sparklines & all-time-low detection.
- Sends instant iPhone push notifications via ntfy.sh when a product hits target price or a new all-time low!
"""

import datetime
import json
import os
import re
import urllib.parse
import urllib.request

from playwright.sync_api import sync_playwright

OUTPUT_PATH = os.path.join("data", "price-watch.json")
TARGETS_PATH = os.path.join("data", "price-watch-targets.json")
NTFY_TOPIC = os.environ.get("NTFY_TOPIC", "").strip()
FIREBASE_PROJECT_ID = os.environ.get("FIREBASE_PROJECT_ID", "").strip()
ROOM_CODE = os.environ.get("ROOM_CODE", "ARSLAN").strip().upper()


def send_ntfy(title: str, message: str, click_url: str = "", priority: int = 4):
    if not NTFY_TOPIC:
        return
    try:
        payload = {
            "topic": NTFY_TOPIC.replace("https://ntfy.sh/", "").strip("/"),
            "title": title[:120],
            "message": message[:600],
            "priority": priority,
            "tags": ["moneybag", "chart_with_downwards_trend"],
        }
        if click_url:
            payload["click"] = click_url
        req = urllib.request.Request(
            "https://ntfy.sh/",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=12) as resp:
            print(f"ntfy sent ({resp.status}): {title}")
    except Exception as e:
        print(f"ntfy warning: {e}")


def parse_tr_price(text: str):
    if not text:
        return None
    m = re.search(r"(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?)\s*(?:TL|₺)", text)
    if not m:
        m = re.search(r"(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?)", text)
    if not m:
        return None
    val_str = m.group(1).replace(".", "").replace(",", ".")
    try:
        val = float(val_str)
        return round(val, 2) if 10 <= val <= 5000000 else None
    except Exception:
        return None


def decode_firestore_value(v):
    if not isinstance(v, dict):
        return None
    if "stringValue" in v:
        return v["stringValue"]
    if "integerValue" in v:
        return int(v["integerValue"])
    if "doubleValue" in v:
        return float(v["doubleValue"])
    if "booleanValue" in v:
        return bool(v["booleanValue"])
    if "arrayValue" in v:
        return [decode_firestore_value(x) for x in v["arrayValue"].get("values", [])]
    if "mapValue" in v:
        return {k: decode_firestore_value(val) for k, val in v["mapValue"].get("fields", {}).items()}
    return None


def load_targets():
    targets = {}
    if os.path.exists(TARGETS_PATH):
        try:
            with open(TARGETS_PATH, "r", encoding="utf-8") as f:
                raw = json.load(f) or []
                for it in raw:
                    if it.get("name"):
                        targets[str(it.get("id") or it["name"].lower())] = it
        except Exception as e:
            print(f"Targets file warning: {e}")

    if FIREBASE_PROJECT_ID:
        try:
            url = f"https://firestore.googleapis.com/v1/projects/{FIREBASE_PROJECT_ID}/databases/(default)/documents/rooms/{ROOM_CODE}"
            req = urllib.request.Request(url, headers={"User-Agent": "ArslanLifeBot/1.0"})
            with urllib.request.urlopen(req, timeout=15) as resp:
                doc = json.loads(resp.read().decode("utf-8"))
            fields = doc.get("fields", {})
            shared_map = decode_firestore_value(fields.get("shared", {})) or {}
            pw = (shared_map.get("priceWatch") if isinstance(shared_map, dict) else None) or decode_firestore_value(fields.get("priceWatch", {})) or []
            for it in pw:
                if isinstance(it, dict) and it.get("name") and not it.get("deleted"):
                    targets[str(it.get("id") or it["name"].lower())] = it
            print(f"Loaded {len(pw)} products from Firebase room {ROOM_CODE}")
        except Exception as e:
            print(f"Firebase REST read skipped/failed: {e}")

    return list(targets.values())


def scrape_akakce_product(page, item: dict):
    name = str(item.get("name") or "").strip()
    direct_url = str(item.get("url") or "").strip()
    search_url = direct_url if direct_url.startswith("http") else f"https://www.akakce.com/arama/?q={urllib.parse.quote(name)}"
    try:
        page.goto(search_url, wait_until="domcontentloaded", timeout=35000)
        page.wait_for_timeout(3000)
        result = page.evaluate(
            """() => {
              // Direct Akakçe product page
              const pPrice = document.querySelector('.pt_v8, .pt_v9, #PL .pt_v8, [itemprop="lowPrice"], [itemprop="price"]');
              const pTitle = document.querySelector('h1');
              const pImg = document.querySelector('.img_w img, .p_img img, meta[property="og:image"]');
              if (pPrice && (pPrice.innerText || pPrice.getAttribute('content'))) {
                const imgUrl = pImg ? (pImg.getAttribute('src') || pImg.getAttribute('data-src') || pImg.getAttribute('content') || '') : '';
                return {
                  priceText: (pPrice.innerText || pPrice.getAttribute('content') || '').trim(),
                  title: (pTitle?.innerText || '').trim(),
                  image: imgUrl,
                  url: window.location.href
                };
              }
              // Akakçe search results list
              const card = document.querySelector('#CPL li, ul.pl_v9 li, .p_w_v8');
              if (card) {
                const pr = card.querySelector('.pt_v8, .pt_v9, .pb_v8');
                const a = card.querySelector('a[href]');
                const img = card.querySelector('img');
                return {
                  priceText: (pr?.innerText || '').trim(),
                  title: (card.querySelector('h3, .pn_v8')?.innerText || '').trim(),
                  image: img ? (img.getAttribute('src') || img.getAttribute('data-src') || '') : '',
                  url: a ? new URL(a.getAttribute('href'), window.location.origin).href : window.location.href
                };
              }
              // Generic OpenGraph / schema.org price fallback for Amazon/HB/Trendyol
              const metaPrice = document.querySelector('meta[property="product:price:amount"], meta[itemprop="price"], .prc-dsc, [data-test-id="price-current-price"], .a-price-whole');
              const ogImg = document.querySelector('meta[property="og:image"]');
              if (metaPrice) {
                return {
                  priceText: (metaPrice.getAttribute('content') || metaPrice.innerText || '').trim(),
                  title: (document.querySelector('h1')?.innerText || document.title || '').trim(),
                  image: ogImg ? ogImg.getAttribute('content') : '',
                  url: window.location.href
                };
              }
              return null;
            }"""
        )
        if not result:
            return None
        price = parse_tr_price(result.get("priceText", ""))
        if not price:
            return None
        img = result.get("image") or ""
        if img.startswith("//"):
            img = "https:" + img
        return {
            "price": price,
            "title": result.get("title") or name,
            "image": img,
            "url": result.get("url") or search_url,
        }
    except Exception as e:
        print(f"Scrape warning for '{name}': {e}")
        return None


def main():
    targets = load_targets()
    prev_data = {"updatedAt": None, "items": {}}
    if os.path.exists(OUTPUT_PATH):
        try:
            with open(OUTPUT_PATH, "r", encoding="utf-8") as f:
                prev_data = json.load(f) or prev_data
        except Exception:
            pass

    if not targets:
        print("No price-watch targets found; keeping existing data/price-watch.json.")
        return

    today = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
    items_out = dict(prev_data.get("items") or {})

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            locale="tr-TR",
            user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        )
        page = context.new_page()

        for t in targets[:25]:
            key = str(t.get("id") or t.get("name"))
            name = str(t.get("name") or "").strip()
            target_price = float(t.get("targetPrice") or 0)
            scraped = scrape_akakce_product(page, t)
            if not scraped:
                continue

            prev_item = items_out.get(key) or {}
            prev_lowest = prev_item.get("lowestPrice")
            points = list(prev_item.get("points") or [])
            if points and points[-1].get("d") == today:
                points[-1]["p"] = scraped["price"]
            else:
                points.append({"d": today, "p": scraped["price"]})
            points = points[-45:]

            all_prices = [pt["p"] for pt in points if isinstance(pt.get("p"), (int, float))]
            lowest = min(all_prices) if all_prices else scraped["price"]
            is_new_low = prev_lowest is not None and scraped["price"] < prev_lowest
            hit_target = target_price > 0 and scraped["price"] <= target_price

            items_out[key] = {
                "id": key,
                "name": name,
                "matchedTitle": scraped["title"],
                "currentPrice": scraped["price"],
                "lowestPrice": lowest,
                "targetPrice": target_price,
                "isAllTimeLow": scraped["price"] <= lowest,
                "image": scraped["image"] or prev_item.get("image") or t.get("image") or "",
                "url": scraped["url"],
                "points": points,
                "updatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            }
            print(f"Updated {name}: {scraped['price']:,.0f} TL (low: {lowest:,.0f} TL)")

            if hit_target or is_new_low:
                reason = "🎯 HEDEF FİYATA DÜŞTÜ!" if hit_target else "🏆 YENİ TARİHİ DİP!"
                send_ntfy(
                    title=f"{reason} {name}",
                    message=f"Güncel en düşük fiyat: {scraped['price']:,.0f} ₺"
                    + (f" (Hedef: {target_price:,.0f} ₺)" if target_price else ""),
                    click_url=scraped["url"],
                    priority=5 if hit_target else 4,
                )

        browser.close()

    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(
            {
                "updatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "items": items_out,
            },
            f,
            ensure_ascii=False,
            indent=2,
        )
    print(f"Saved {len(items_out)} price-watch records to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
