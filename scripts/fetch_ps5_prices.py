#!/usr/bin/env python3
"""
ArslanLife — PlayStation Store TR PS5 İndirim Çekici (Playwright GraphQL Interceptor)
GitHub Actions üzerinde gerçek Chromium ile PlayStation Store TR'nin canlı GraphQL
yanıtlarını yakalayarak data/ps5-prices.json dosyasını günceller.
"""
import datetime
import json
import os
import re
import urllib.parse
from playwright.sync_api import sync_playwright

OUTPUT_PATH = os.path.join("data", "ps5-prices.json")
HISTORY_PATH = os.path.join("data", "ps5-history.json")
OWNED_PATH = os.path.join("data", "ps5-owned.json")
WATCHLIST_PATH = os.path.join("data", "ps5-watchlist.json")
PSN_PROFILES_USER = os.environ.get("PSN_PROFILES_USER", "AlperenARS")

USER_AGENT = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
)


def parse_tl_price(text):
    """Parse '1.499,00 TL', '749,50 ₺', 'TL 899,00' -> float."""
    if text is None:
        return None
    s = str(text).strip()
    if not s:
        return None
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


def parse_discount_pct(discount_text, base_val, disc_val) -> int:
    if discount_text:
        m = re.search(r"(\d+)\s*%", str(discount_text))
        if m:
            return int(m.group(1))
    if base_val and disc_val is not None and base_val > 0 and disc_val < base_val:
        return int(round(((base_val - disc_val) / base_val) * 100))
    return 0


def collect_products_from_obj(obj, found: dict):
    """Recursively walk Sony GraphQL / Next.js JSON to extract discounted PS5 games."""
    if isinstance(obj, dict):
        typename = str(obj.get("__typename") or "")
        name = obj.get("name")
        price = obj.get("price")
        if (
            isinstance(name, str)
            and name.strip()
            and isinstance(price, dict)
            and (
                typename in ("Product", "Concept")
                or "discountedPrice" in price
                or "basePrice" in price
            )
        ):
            platforms = obj.get("platforms") or []
            plat_list = [str(p).upper() for p in platforms] if isinstance(platforms, list) else []

            # Keep PS5 titles (or titles without explicit platform tag on deals grid)
            if not plat_list or "PS5" in plat_list:
                base_txt = price.get("basePrice") or ""
                disc_txt = price.get("discountedPrice") or base_txt
                disc_badge = price.get("discountText") or ""
                base_val = parse_tl_price(base_txt)
                disc_val = parse_tl_price(disc_txt)
                pct = parse_discount_pct(disc_badge, base_val, disc_val)

                # Skip non-TL / invalid items when Sony returns empty price blocks
                if disc_val is not None and pct > 0:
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
                    if pid and "-" in pid:
                        url = f"https://store.playstation.com/tr-tr/product/{pid}"
                    elif concept_id:
                        url = f"https://store.playstation.com/tr-tr/concept/{concept_id}"
                    else:
                        url = f"https://store.playstation.com/tr-tr/search/{urllib.parse.quote(name.strip())}"

                    cls_label = str(obj.get("localizedStoreDisplayClassification") or obj.get("storeDisplayClassification") or "").lower()
                    name_low = name.strip().lower()
                    is_addon = bool(
                        any(k in cls_label for k in ("add-on", "eklenti", "currency", "avatar", "theme", "soundtrack", "kostüm", "level", "character", "pack", "season pass"))
                        or re.search(r"\b(dlc|add-on|season pass|expansion pass|soundtrack|artbook|art book|coin|points|credits|currency|vc|fifa points|fc points|cod points|upgrade pack|starter pack|costume|skin pack|outfit|weapon pack|eklenti|paket)\b", name_low)
                    )
                    end_time = price.get("endTime") or price.get("discountEndDate") or None
                    if isinstance(end_time, (int, float)) and end_time > 1_000_000_000:
                        ts = end_time / 1000.0 if end_time > 10_000_000_000 else end_time
                        end_time = datetime.datetime.fromtimestamp(ts, tz=datetime.timezone.utc).isoformat()
                    elif end_time is not None:
                        end_time = str(end_time)

                    key = name_low
                    entry = {
                        "id": pid or np_title or key,
                        "name": name.strip(),
                        "basePrice": base_val,
                        "discountedPrice": disc_val,
                        "basePriceText": base_txt or (f"{base_val:.2f} TL" if base_val else ""),
                        "discountedPriceText": disc_txt or f"{disc_val:.2f} TL",
                        "discountPct": pct,
                        "platforms": plat_list or ["PS5"],
                        "cover": cover,
                        "url": url,
                        "dealEndsAt": end_time,
                        "isAddOn": is_addon,
                        "isPsPlus": bool(
                            price.get("isExclusive")
                            or price.get("upsellService") == "PS_PLUS"
                            or "PLUS" in str(price.get("serviceBranding") or "").upper()
                        ),
                    }
                    existing = found.get(key)
                    if existing is None or entry["discountPct"] > existing["discountPct"]:
                        found[key] = entry

        for v in obj.values():
            collect_products_from_obj(v, found)
    elif isinstance(obj, list):
        for item in obj:
            collect_products_from_obj(item, found)


def extract_deals_from_dom(page, found: dict):
    """Backup DOM parser if GraphQL responses were cached or SSR-rendered."""
    try:
        cards = page.evaluate(
            """() => {
              const out = [];
              document.querySelectorAll('a[href*="/tr-tr/product/"], a[href*="/tr-tr/concept/"]').forEach(a => {
                const text = (a.innerText || '').trim();
                if (!text || !text.includes('%')) return;
                const img = a.querySelector('img');
                out.push({
                  href: a.href,
                  text,
                  img: img ? (img.currentSrc || img.src || '') : ''
                });
              });
              return out;
            }"""
        )
        for c in cards or []:
            lines = [ln.strip() for ln in c["text"].splitlines() if ln.strip()]
            pct_m = re.search(r"-?\s*(\d+)\s*%", c["text"])
            prices = re.findall(r"\d{1,3}(?:\.\d{3})*(?:,\d+)?\s*(?:TL|₺)", c["text"])
            if not pct_m or not prices:
                continue
            pct = int(pct_m.group(1))
            parsed_prices = [p for p in (parse_tl_price(x) for x in prices) if p is not None]
            if not parsed_prices or pct <= 0:
                continue
            disc_val = min(parsed_prices)
            base_val = max(parsed_prices) if len(parsed_prices) > 1 else round(disc_val / (1 - pct / 100), 2)
            # Pick first meaningful title line
            name = ""
            for ln in lines:
                if re.search(r"(TL|₺|%|PS5|PS4|Paket|Sürüm|Edition|Ücretsiz)", ln, re.IGNORECASE) and len(ln) < 22:
                    continue
                if len(ln) >= 3:
                    name = ln
                    break
            if not name:
                continue
            key = name.lower()
            if key not in found:
                found[key] = {
                    "id": c["href"].rstrip("/").split("/")[-1],
                    "name": name,
                    "basePrice": base_val,
                    "discountedPrice": disc_val,
                    "basePriceText": f"{base_val:,.2f} TL".replace(",", "X").replace(".", ",").replace("X", "."),
                    "discountedPriceText": f"{disc_val:,.2f} TL".replace(",", "X").replace(".", ",").replace("X", "."),
                    "discountPct": pct,
                    "platforms": ["PS5"],
                    "cover": c.get("img") or "",
                    "url": c["href"],
                    "isPsPlus": "plus" in c["text"].lower(),
                }
    except Exception as e:
        print(f"DOM fallback warning: {e}")


def scrape_ps_store_tr() -> dict:
    found = {}
    gql_hits = 0

    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=["--disable-blink-features=AutomationControlled", "--no-sandbox"],
        )
        context = browser.new_context(
            user_agent=USER_AGENT,
            locale="tr-TR",
            timezone_id="Europe/Istanbul",
            viewport={"width": 1366, "height": 900},
            extra_http_headers={"Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8"},
        )
        page = context.new_page()

        def handle_response(resp):
            nonlocal gql_hits
            try:
                url = resp.url
                if resp.status != 200:
                    return
                if "graphql" not in url and "store.playstation.com" not in url:
                    return
                ctype = resp.headers.get("content-type", "")
                if "json" not in ctype:
                    return
                data = resp.json()
                before = len(found)
                collect_products_from_obj(data, found)
                if len(found) > before:
                    gql_hits += 1
            except Exception:
                pass

        page.on("response", handle_response)

        # 1. Open PlayStation Store TR Deals landing page
        print("Opening PlayStation Store TR Deals...")
        try:
            page.goto("https://store.playstation.com/tr-tr/pages/deals", wait_until="domcontentloaded", timeout=45000)
            page.wait_for_timeout(5000)
            for _ in range(3):
                page.mouse.wheel(0, 1200)
                page.wait_for_timeout(1200)
            extract_deals_from_dom(page, found)
            print(f"After deals landing: {len(found)} games (GraphQL hits: {gql_hits})")
        except Exception as e:
            print(f"Deals landing error: {e}")

        # 2. Dynamically discover active TR Deals category URLs from the landing page
        cat_bases = []
        try:
            links = page.eval_on_selector_all(
                'a[href*="/tr-tr/category/"]',
                "els => els.map(e => e.href)",
            )
            seen = set()
            for href in links or []:
                m = re.match(r"(https://store\.playstation\.com/tr-tr/category/[0-9a-f-]+)", href)
                if m and m.group(1) not in seen:
                    seen.add(m.group(1))
                    cat_bases.append(m.group(1))
        except Exception as e:
            print(f"Category discovery warning: {e}")

        # Fallback known TR deals category UUID if none discovered
        if not cat_bases:
            cat_bases = ["https://store.playstation.com/tr-tr/category/3f772501-f6f8-49b7-abac-874a88ca4897"]

        print(f"Discovered {len(cat_bases)} category URL(s), visiting top deals pages...")
        for base_url in cat_bases[:2]:
            for page_num in range(1, 4):
                url = f"{base_url}/{page_num}"
                try:
                    page.goto(url, wait_until="domcontentloaded", timeout=40000)
                    page.wait_for_timeout(4000)
                    page.mouse.wheel(0, 1500)
                    page.wait_for_timeout(1200)
                    extract_deals_from_dom(page, found)
                    print(f"Visited {url} -> total collected: {len(found)}")
                except Exception as e:
                    print(f"Category page warning ({url}): {e}")
                if len(found) >= 120:
                    break
            if len(found) >= 120:
                break

        # 3. Optional watchlist search queries
        if os.path.exists(WATCHLIST_PATH):
            try:
                with open(WATCHLIST_PATH, "r", encoding="utf-8") as f:
                    watch_names = json.load(f)
                if isinstance(watch_names, list):
                    for q in watch_names[:15]:
                        if not isinstance(q, str) or not q.strip():
                            continue
                        try:
                            s_url = f"https://store.playstation.com/tr-tr/search/{urllib.parse.quote(q.strip())}"
                            page.goto(s_url, wait_until="domcontentloaded", timeout=30000)
                            page.wait_for_timeout(3000)
                            extract_deals_from_dom(page, found)
                        except Exception as e:
                            print(f"Watchlist query '{q}' warning: {e}")
            except Exception as e:
                print(f"Watchlist read warning: {e}")

        # 4. Sync PSNProfiles owned games list (non-blocking)
        if PSN_PROFILES_USER:
            sync_psnprofiles_owned(page, PSN_PROFILES_USER)

        browser.close()

    return found


def sync_psnprofiles_owned(page, username: str):
    """Fetch public game titles from psnprofiles.com/<username> and merge into data/ps5-owned.json."""
    existing = []
    if os.path.exists(OWNED_PATH):
        try:
            with open(OWNED_PATH, "r", encoding="utf-8") as f:
                data = json.load(f) or {}
                if isinstance(data.get("games"), list):
                    existing = [str(g).strip() for g in data["games"] if str(g).strip()]
        except Exception:
            pass
    try:
        url = f"https://psnprofiles.com/{urllib.parse.quote(username)}"
        print(f"Syncing PSNProfiles library: {url}")
        page.goto(url, wait_until="domcontentloaded", timeout=35000)
        page.wait_for_timeout(3500)
        rows = page.evaluate(
            """() => {
              const out = [];
              document.querySelectorAll('#gamesTable tr, table.zebra tr').forEach(tr => {
                const a = tr.querySelector('a.title');
                if (!a) return;
                const title = (a.innerText || '').trim();
                if (!title) return;
                const pctEl = tr.querySelector('.progress-bar span, .progress-bar');
                const pctMatch = (pctEl?.innerText || '').match(/(\\d+)%/);
                const progressPct = pctMatch ? parseInt(pctMatch[1], 10) : null;
                const platinum = !!tr.querySelector('.platinum.earned, img[src*="platinum"], .trophy-count .platinum');
                const rankEl = tr.querySelector('.game-rank');
                const rank = (rankEl?.innerText || '').trim() || null;
                const trophyEl = tr.querySelector('.small-info');
                const trophyText = (trophyEl?.innerText || '').replace(/\\s+/g, ' ').trim();
                out.push({ title, progressPct, platinum, rank, trophyText });
              });
              return out;
            }"""
        )
        titles = [r["title"] for r in rows if r.get("title")]
        if titles:
            seen_low = {g.lower() for g in existing}
            added = 0
            for t in titles:
                if t.lower() not in seen_low:
                    existing.insert(0, t)
                    seen_low.add(t.lower())
                    added += 1
            prev_profile = {}
            if os.path.exists(OWNED_PATH):
                try:
                    with open(OWNED_PATH, "r", encoding="utf-8") as f:
                        old_d = json.load(f) or {}
                        for pg in old_d.get("profileGames", []):
                            if pg.get("title"):
                                prev_profile[pg["title"].lower()] = pg
                except Exception:
                    pass
            for r in rows:
                prev_profile[r["title"].lower()] = r
            profile_games = list(prev_profile.values())
            os.makedirs(os.path.dirname(OWNED_PATH), exist_ok=True)
            payload = {
                "profile": username,
                "updatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "count": len(existing),
                "games": existing,
                "profileGames": profile_games,
            }
            with open(OWNED_PATH, "w", encoding="utf-8") as f:
                json.dump(payload, f, ensure_ascii=False, indent=2)
            print(f"PSNProfiles synced: {len(titles)} visible, +{added} new (total {len(existing)})")
        else:
            print("PSNProfiles returned 0 titles (Cloudflare/rate-limit); keeping existing ps5-owned.json.")
    except Exception as e:
        print(f"PSNProfiles sync warning: {e}")


def main():
    found = scrape_ps_store_tr()
    deals = [
        item
        for item in found.values()
        if item.get("discountedPrice") is not None and item.get("discountPct", 0) > 0
    ]
    deals.sort(key=lambda x: (-x["discountPct"], x["discountedPrice"] or 999999))

    # Do not wipe an existing populated file if a transient network glitch returned 0
    if not deals and os.path.exists(OUTPUT_PATH):
        try:
            with open(OUTPUT_PATH, "r", encoding="utf-8") as f:
                prev = json.load(f)
            if prev.get("deals"):
                print("Warning: 0 deals scraped; keeping previous non-empty data/ps5-prices.json.")
                return
        except Exception:
            pass

    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    today_str = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
    history = {}
    if os.path.exists(HISTORY_PATH):
        try:
            with open(HISTORY_PATH, "r", encoding="utf-8") as f:
                history = json.load(f) or {}
        except Exception:
            history = {}

    prev_deal_keys = set()
    if os.path.exists(OUTPUT_PATH):
        try:
            with open(OUTPUT_PATH, "r", encoding="utf-8") as f:
                prev_data = json.load(f) or {}
                for pd in prev_data.get("deals") or []:
                    if pd.get("name"):
                        prev_deal_keys.add(pd["name"].strip().lower())
        except Exception:
            pass

    for item in deals:
        hk = item["name"].strip().lower()
        cur_p = item.get("discountedPrice")
        if cur_p is None:
            continue
        item["isNewDeal"] = bool(prev_deal_keys and hk not in prev_deal_keys)
        rec = history.get(hk) or {}
        pts = rec.get("points") if isinstance(rec.get("points"), list) else []
        if pts and pts[-1].get("d") == today_str:
            pts[-1]["p"] = cur_p
        else:
            pts.append({"d": today_str, "p": cur_p})
        pts = pts[-45:]
        prev_low = float(rec.get("lowestPrice", 999999))
        if cur_p <= prev_low:
            new_low = cur_p
            low_date = today_str
            # Fiyatı hiç değişmemiş oyun dip sayılmaz: daha önce daha pahalı görülmüş olmalı.
            is_atl = any(float(x.get("p") or 0) > cur_p for x in pts)
        else:
            new_low = prev_low
            low_date = rec.get("lowestDate", today_str)
            is_atl = False
        history[hk] = {
            "lowestPrice": new_low,
            "lowestDate": low_date,
            "seenCount": int(rec.get("seenCount", 0)) + 1,
            "points": pts,
        }
        item["lowestPrice"] = new_low
        item["isAllTimeLow"] = is_atl
        item["priceHistory"] = [p["p"] for p in pts[-14:]]

    with open(HISTORY_PATH, "w", encoding="utf-8") as f:
        json.dump(history, f, ensure_ascii=False, indent=2)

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
