#!/usr/bin/env python3
"""
ArslanLife — PlayStation Store TR PS5 İndirim Çekici (Sıfır Bağımlılık)
GitHub Actions üzerinden günde 2 kez çalışarak data/ps5-prices.json dosyasını günceller.
"""
import datetime
import json
import os
import re
import urllib.parse
import urllib.request

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
)

# PlayStation Store TR Deals category (SSR Next.js page containing __NEXT_DATA__)
DEALS_CATEGORY_URLS = [
    "https://store.playstation.com/tr-tr/category/3f772501-f6f8-49b7-abac-874a88ca4897/{page}",
    "https://store.playstation.com/tr-tr/pages/deals"
]

OUTPUT_PATH = os.path.join("data", "ps5-prices.json")
WATCHLIST_PATH = os.path.join("data", "ps5-watchlist.json")


def fetch_html(url: str, timeout: int = 20) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="replace")


def parse_tl_price(text: str):
    """Parse '1.499,00 TL' or '749,50 ₺' -> float (1499.0, 749.5)."""
    if not text:
        return None
    s = str(text).strip()
    if re.search(r"(ücretsiz|free)", s, re.IGNORECASE):
        return 0.0
    m = re.search(r"(\d{1,3}(?:\.\d{3})*(?:,\d+)?|\d+(?:[.,]\d+)?)", s)
    if not m:
        return None
    num = m.group(1)
    if "." in num and "," in num:
        num = num.replace(".", "").replace(",", ".")
    elif "," in num:
        num = num.replace(",", ".")
    elif num.count(".") >= 1 and len(num.split(".")[-1]) == 3:
        num = num.replace(".", "")
    try:
        return round(float(num), 2)
    except ValueError:
        return None


def parse_discount_pct(discount_text: str, base_val, disc_val) -> int:
    if discount_text:
        m = re.search(r"(\d+)\s*%", str(discount_text))
        if m:
            return int(m.group(1))
    if base_val and disc_val is not None and base_val > 0 and disc_val < base_val:
        return int(round(((base_val - disc_val) / base_val) * 100))
    return 0


def extract_next_data(html: str):
    m = re.search(
        r'<script[^>]+id=["\']__NEXT_DATA__["\'][^>]*>(.*?)</script>',
        html,
        re.DOTALL | re.IGNORECASE,
    )
    if not m:
        return None
    try:
        return json.loads(m.group(1))
    except json.JSONDecodeError:
        return None


def collect_products_from_obj(obj, found: dict):
    """Recursively walk Next.js/Apollo JSON to extract PS5 Product entries."""
    if isinstance(obj, dict):
        typename = obj.get("__typename", "")
        name = obj.get("name")
        price = obj.get("price")
        if (
            isinstance(name, str)
            and name.strip()
            and isinstance(price, dict)
            and (typename in ("Product", "Concept") or "discountedPrice" in price or "basePrice" in price)
        ):
            platforms = obj.get("platforms") or []
            if isinstance(platforms, list):
                plat_list = [str(p).upper() for p in platforms]
            else:
                plat_list = []

            # Keep PS5 games (or games where platforms list is omitted on search cards)
            if not plat_list or "PS5" in plat_list:
                base_txt = price.get("basePrice") or ""
                disc_txt = price.get("discountedPrice") or base_txt
                disc_badge = price.get("discountText") or ""
                base_val = parse_tl_price(base_txt)
                disc_val = parse_tl_price(disc_txt)
                pct = parse_discount_pct(disc_badge, base_val, disc_val)

                # Extract cover art
                cover = ""
                media = obj.get("media") or []
                if isinstance(media, list):
                    for med in media:
                        if isinstance(med, dict) and med.get("url"):
                            role = str(med.get("role", "")).upper()
                            if role in ("MASTER", "GAMEHUB_COVER_ART", "PORTRAIT_BANNER"):
                                cover = med["url"]
                                break
                            if not cover:
                                cover = med["url"]

                pid = str(obj.get("id") or "")
                np_title = str(obj.get("npTitleId") or "")
                concept_id = str(obj.get("conceptId") or "")
                if pid:
                    url = f"https://store.playstation.com/tr-tr/product/{pid}"
                elif concept_id:
                    url = f"https://store.playstation.com/tr-tr/concept/{concept_id}"
                else:
                    url = f"https://store.playstation.com/tr-tr/search/{urllib.parse.quote(name)}"

                key = name.strip().lower()
                existing = found.get(key)
                entry = {
                    "id": pid or np_title or key,
                    "name": name.strip(),
                    "basePrice": base_val,
                    "discountedPrice": disc_val,
                    "basePriceText": base_txt,
                    "discountedPriceText": disc_txt,
                    "discountPct": pct,
                    "platforms": plat_list or ["PS5"],
                    "cover": cover,
                    "url": url,
                    "isPsPlus": bool(price.get("isExclusive") or price.get("upsellService") == "PS_PLUS"),
                }
                if existing is None or (entry["discountPct"] > existing["discountPct"]):
                    found[key] = entry

        for v in obj.values():
            collect_products_from_obj(v, found)
    elif isinstance(obj, list):
        for item in obj:
            collect_products_from_obj(item, found)


def main():
    found = {}

    # 1. Fetch first 4 pages of PlayStation Store TR Deals
    for page in range(1, 5):
        url = DEALS_CATEGORY_URLS[0].format(page=page)
        try:
            html = fetch_html(url)
            nd = extract_next_data(html)
            if nd:
                collect_products_from_obj(nd, found)
            print(f"Page {page}: total collected = {len(found)}")
        except Exception as e:
            print(f"Page {page} fetch warning: {e}")

    # Fallback deals landing page if category returned few items
    if len(found) < 10:
        try:
            html = fetch_html(DEALS_CATEGORY_URLS[1])
            nd = extract_next_data(html)
            if nd:
                collect_products_from_obj(nd, found)
        except Exception as e:
            print(f"Deals landing warning: {e}")

    # 2. Optional custom watchlist queries from data/ps5-watchlist.json
    if os.path.exists(WATCHLIST_PATH):
        try:
            with open(WATCHLIST_PATH, "r", encoding="utf-8") as f:
                watch_names = json.load(f)
            if isinstance(watch_names, list):
                for q in watch_names[:20]:
                    if not isinstance(q, str) or not q.strip():
                        continue
                    try:
                        s_url = f"https://store.playstation.com/tr-tr/search/{urllib.parse.quote(q.strip())}"
                        nd = extract_next_data(fetch_html(s_url))
                        if nd:
                            collect_products_from_obj(nd, found)
                    except Exception as e:
                        print(f"Watchlist query '{q}' warning: {e}")
        except Exception as e:
            print(f"Watchlist read warning: {e}")

    # Filter to discounted PS5 items with valid prices, sorted by discount desc
    deals = [
        item
        for item in found.values()
        if item["discountedPrice"] is not None and item["discountPct"] > 0
    ]
    deals.sort(key=lambda x: (-x["discountPct"], x["discountedPrice"] or 999999))

    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    payload = {
        "updatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "source": "PlayStation Store TR",
        "count": len(deals),
        "deals": deals[:120],
    }
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print(f"Saved {len(payload['deals'])} PS5 TR deals to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()
