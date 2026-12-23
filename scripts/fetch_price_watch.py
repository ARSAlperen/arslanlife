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

import firestore_erisim

YOL = "rooms/{}/radar/fiyat"
DENEME = os.environ.get("DENEME", "").strip()
NTFY_TOPIC = os.environ.get("NTFY_TOPIC", "").strip()
ROOM_CODE = firestore_erisim.oda_kodu()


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
            print(f"Bildirim gönderildi ({resp.status})")
    except Exception as e:
        print(f"ntfy warning: {e}")


def parse_tr_price(text):
    """Türkçe yazımı (12.999,90 TL) ve sayfa verisindeki noktalı ondalığı (12999.90) ayırır."""
    t = re.sub(r"\s+(?=[,.])", "", str(text or "").strip())
    if re.fullmatch(r"\d+(?:\.\d{1,2})?", t):
        val = float(t)
    else:
        sayi = r"(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:,\d{1,2})?)"
        m = re.search(sayi + r"\s*(?:TL|₺)", t) or re.search(r"₺\s*" + sayi, t) or re.search(sayi, t)
        if not m:
            return None
        val = float(m.group(1).replace(".", "").replace(",", "."))
    return round(val, 2) if 10 <= val <= 5000000 else None


def _sozler(s):
    s = str(s or "").replace("İ", "i").replace("I", "ı").lower().translate(str.maketrans("çğıöşü", "cgiosu"))
    return re.findall(r"[a-z0-9]+", s)


AKSESUAR = {"kilif", "kilifi", "koruyucu", "koruyucusu", "kablo", "kablosu", "uyumlu", "yedek", "kayis", "kayisi", "aparat", "aparati", "stand"}


def uyum(aranan, baslik):
    """Aranan sözlerin başlıkta geçme oranı. Model numarası tutmuyorsa 0: yanlış ürünün fiyatı yazılmasın."""
    a, b = [x for x in _sozler(aranan) if len(x) > 1], _sozler(baslik)
    bitisik = "".join(b)

    def var(x):
        # "256 GB" ile "256GB" aynı, "16" ile "160" ayrı.
        return x in b or (len(x) > 3 and x in bitisik) or (x.isdigit() and any(re.match(x + r"[a-z]", y) for y in b))

    if not a or any(any(c.isdigit() for c in x) and not var(x) for x in a):
        return 0.0
    oran = sum(map(var, a)) / len(a)
    return oran / 2 if (AKSESUAR & set(b)) - set(a) else oran


def load_targets():
    if DENEME:
        ad, _, link = DENEME.partition("|")
        return [{"id": "deneme", "name": ad, "url": link or (ad if ad.startswith("http") else "")}]
    try:
        oda = firestore_erisim.belge_coz(firestore_erisim.belge_oku(f"rooms/{ROOM_CODE}"))
    except Exception as e:
        raise SystemExit(f"Ürün listesi okunamadı: {type(e).__name__}")
    ortak = oda.get("shared") if isinstance(oda.get("shared"), dict) else {}
    l = ortak.get("priceWatch") or oda.get("priceWatch") or []
    l = [it for it in l if isinstance(it, dict) and it.get("name") and not it.get("deleted")]
    print(f"{len(l)} ürün takipte")
    return l


SAYFA_JS = r"""() => {
  const yazi = (e) => (e?.getAttribute?.('content') || e?.innerText || '').trim();
  const og = document.querySelector('meta[property="og:image"]')?.content || '';
  const baslik = (document.querySelector('h1')?.innerText || document.title || '').trim();
  const kart = [...document.querySelectorAll('#APL > li, ul[class*="pl_v"] > li')].slice(0, 40).map(k => {
    const a = k.querySelector('a[href]'), img = k.querySelector('img');
    return { priceText: yazi(k.querySelector('[class*="pt_v"], [class*="pb_v"]')), title: (k.querySelector('h3, [class*="pn_v"]')?.innerText || a?.title || '').trim(), image: img?.getAttribute('data-src') || img?.getAttribute('src') || '', url: a ? new URL(a.getAttribute('href'), location.origin).href : '' };
  }).filter(k => k.priceText && k.title).slice(0, 12);
  // Mağaza sayfaları: önce schema.org verisi, sonra bilinen alanlar.
  let ld = '';
  const gez = (x) => {
    if (!x || typeof x !== 'object' || ld) return;
    if (Array.isArray(x)) { x.forEach(gez); return; }
    if (/^(Product|ProductGroup)$/.test([].concat(x['@type'] || '')[0])) {
      const o = [].concat(x.offers || [])[0];
      const f = o?.lowPrice ?? o?.price ?? o?.priceSpecification?.price;
      if (f != null) { ld = String(f); return; }
    }
    Object.values(x).forEach(gez);
  };
  document.querySelectorAll('script[type="application/ld+json"]').forEach(e => { try { gez(JSON.parse(e.textContent)); } catch {} });
  const alan = document.querySelector('meta[property="product:price:amount"], meta[itemprop="price"], [itemprop="lowPrice"], [itemprop="price"], .prc-dsc, [data-test-id="price-current-price"], #corePrice_feature_div .a-offscreen, #corePriceDisplay_desktop_feature_div .a-offscreen, #apex_desktop .a-offscreen');
  return { kart, tek: { priceText: ld || yazi(alan), title: baslik, image: og, url: location.href }, sayfa: document.title };
}"""


def tara_sayfa(page, item):
    """(sonuç, neden) döndürür; ikisinden biri hep boştur."""
    name = str(item.get("name") or "").strip()
    link = str(item.get("url") or "").strip()
    link = link if link.startswith("http") else ""
    adres = link or "https://www.akakce.com/arama/?q=" + urllib.parse.quote(str(item.get("akakceQuery") or name))
    try:
        cevap = page.goto(adres, wait_until="domcontentloaded", timeout=35000)
        if not link:
            try:  # Liste sonradan çiziliyor.
                page.wait_for_selector('#APL > li h3, ul[class*="pl_v"] > li h3', timeout=12000)
            except Exception:
                pass
        page.wait_for_timeout(2000 if not link else 3000)
        d = page.evaluate(SAYFA_JS)
    except Exception as e:
        print(f"  açılmadı: {type(e).__name__}")
        return None, "acilmadi"
    durum = cevap.status if cevap else 0
    if DENEME:
        print(f"  durum {durum}, {len(d['kart'])} kart, sayfa: {d['sayfa'][:80]}")
        print("  ", page.evaluate("""() => { const l = document.querySelector('#APL > li'), f = l?.querySelector('[class*="pt_v"], [class*="pb_v"]'); return [document.querySelectorAll('#APL').length, document.querySelectorAll('#APL li').length, document.querySelectorAll('ul[class*="pl_v"] > li').length, l?.outerHTML.slice(0, 500), f?.className, f?.innerText, l?.querySelector('h3')?.innerText]; }"""))
    engel = re.search(r"just a moment|bir dakika|captcha|robot|access denied|attention required", d["sayfa"], re.I)
    if link and not d["tek"]["priceText"] and not d["kart"]:
        return None, "engel" if durum in (403, 429, 503) or engel else "yok" if durum in (404, 410) else "fiyatsiz"
    if link:
        k = d["tek"]
        if not k["priceText"]:
            return None, "fiyatsiz"
    else:
        if not d["kart"]:
            return None, "engel" if durum in (403, 429, 503) or engel else "bulunamadi"
        puanli = sorted(((uyum(name, k["title"]), -i, k) for i, k in enumerate(d["kart"])), key=lambda x: x[:2], reverse=True)
        if puanli[0][0] < 0.6:
            return None, "eslesmedi"
        k = puanli[0][2]
    price = parse_tr_price(k["priceText"])
    if not price:
        return None, "fiyatsiz"
    img = k.get("image") or ""
    img = "https:" + img if img.startswith("//") else img
    return {"price": price, "title": k.get("title") or name, "image": img if img.startswith("https://") else "", "url": k.get("url") or adres}, ""


def tara(page, item):
    """Mağaza linki taramaya kapalıysa ya da fiyat vermiyorsa ürün adıyla Akakçe'ye bakılır."""
    sonuc, neden = tara_sayfa(page, item)
    if sonuc or not str(item.get("url") or "").startswith("http") or item.get("name") == item.get("url"):
        return sonuc, neden
    yedek, _ = tara_sayfa(page, {**item, "url": ""})
    return (yedek, "") if yedek else (None, neden)


def main():
    targets = load_targets()
    if not targets:
        print("Takip edilen ürün yok.")
        return
    prev_items = {}
    if not DENEME:
        # Okuma hatası yukarı çıkar: boş sanılıp geçmişin üstüne yazılmasın.
        eski = firestore_erisim.belge_coz(firestore_erisim.belge_oku(YOL.format(ROOM_CODE)))
        prev_items = (json.loads(eski["json"]) if eski.get("json") else {}).get("items") or {}

    today = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
    # Takipten çıkan ürünün geçmişi de düşer.
    items_out = {}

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
            prev_item = prev_items.get(key) or {}
            scraped, neden = tara(page, t)
            simdi = datetime.datetime.now(datetime.timezone.utc).isoformat()
            if DENEME:
                print(f"  sonuç: {scraped or neden}")
                continue
            if not scraped:
                items_out[key] = {**prev_item, "id": key, "neden": neden, "denendi": simdi}
                print(f"Ürün alınamadı: {neden}")
                continue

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
            # Hedefin altında kaldığı sürece her gün yeniden haber verilmez.
            eski_hedefte = not is_new_low and 0 < (prev_item.get("currentPrice") or 0) <= target_price

            items_out[key] = {
                "id": key,
                "matchedTitle": scraped["title"],
                "currentPrice": scraped["price"],
                "lowestPrice": lowest,
                "targetPrice": target_price,
                "isAllTimeLow": scraped["price"] <= lowest,
                "image": scraped["image"] or prev_item.get("image") or t.get("image") or "",
                "url": scraped["url"],
                "points": points,
                "neden": "",
                "updatedAt": simdi,
            }
            print("Ürün güncellendi")

            if (hit_target and not eski_hedefte) or is_new_low:
                reason = "🎯 HEDEF FİYATA DÜŞTÜ!" if hit_target else "🏆 YENİ TARİHİ DİP!"
                send_ntfy(
                    title=f"{reason} {name}",
                    message=f"Güncel en düşük fiyat: {scraped['price']:,.0f} ₺"
                    + (f" (Hedef: {target_price:,.0f} ₺)" if target_price else ""),
                    click_url=scraped["url"],
                    priority=5 if hit_target else 4,
                )

        browser.close()

    if DENEME:
        return
    simdi = datetime.datetime.now(datetime.timezone.utc).isoformat()
    metin = json.dumps({"updatedAt": simdi, "items": items_out}, ensure_ascii=False, separators=(",", ":"))
    firestore_erisim.belge_yaz(YOL.format(ROOM_CODE), {"json": metin, "updatedAt": simdi})
    print(f"{len(items_out)} ürün kaydedildi")


if __name__ == "__main__":
    main()
