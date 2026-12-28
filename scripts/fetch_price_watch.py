#!/usr/bin/env python3
"""
Satın alma: ürünlerin günlük fiyat taraması (GitHub Actions + Playwright, 0 TL)
- Ürünler Firestore'daki ortak listeden (priceWatch) okunur; fiyat bekleyen, yolda ve iade süresinde olanlar taranır.
- Fiyat Akakçe'den ya da ürünün mağaza linkinden gelir; satıcı, kargo, stok ve etiketteki eski fiyat sayfada varsa eklenir.
- Geçmiş hiç silinmez: "points" yalnız fiyat değiştiği gün büyür, p: 0 o gün satışta yoktu demektir.
- Bildirim dört türdür: hedef fiyat, bugün gelen paket, iadenin son günü, garanti bitişi.
Ürün adı ve fiyat iş kaydına yazılmaz (depo herkese açık); yalnız DENEME çalışması yazar.
"""

import datetime
import json
import os
import re
import urllib.parse
import urllib.request

from playwright.sync_api import sync_playwright

import bildirim
import firestore_erisim

YOL = "rooms/{}/radar/fiyat"
DENEME = os.environ.get("DENEME", "").strip()
ROOM_CODE = firestore_erisim.oda_kodu()


def bildir(title, message, adres, priority=4):
    bildirim.ortak(title, message, tur="para", adres=adres, oncelik=priority, etiket="moneybag")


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


BEDEN = re.compile(r"^(?:(\d{2}(?:[.,]5)?)\s*(?:numara|beden|no)?|(x{0,3}[sl]|m|\dxl)(?:\s*beden)?)$", re.I)


def varyant_ayir(item):
    """'siyah, 256 GB, 42 numara' -> (aramaya giren sözler, sayfada seçilecek beden)."""
    soz, beden = [], ""
    for p in re.split(r"[,;]", str(item.get("varyant") or "")):
        m = BEDEN.match(p.strip())
        if m:
            beden = (m.group(1) or m.group(2)).upper()
        elif p.strip():
            soz.append(re.sub(r"\b(yalnız|sadece|renk|olsun)\b", "", p, flags=re.I).strip())
    return " ".join(soz), beden


def durak(it):
    """Ürünün bulunduğu durak (js/satin-veri.js durak ile aynı): iade süresi geçen ürün uygulama açılmasa da evde sayılır."""
    a = str(it.get("asama") or "bekle")
    bugun = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=3)).date().isoformat()
    return "evde" if a == "iade" and str(it.get("iadeSon") or "9") < bugun else a


def load_targets():
    if DENEME:
        ad, _, link = DENEME.partition("|")
        return [{"id": "deneme", "name": ad, "url": link or (ad if ad.startswith("http") else "")}]
    try:
        l = firestore_erisim.ortak_alan(ROOM_CODE, "priceWatch") or []
    except Exception as e:
        raise SystemExit(f"Ürün listesi okunamadı: {type(e).__name__}")
    return [it for it in l if isinstance(it, dict) and it.get("name") and not it.get("deleted")]


SAYFA_JS = r"""(beden) => {
  const yazi = (e) => (e?.getAttribute?.('content') || e?.innerText || '').trim();
  const og = document.querySelector('meta[property="og:image"]')?.content || '';
  const baslik = (document.querySelector('h1')?.innerText || document.title || '').trim();
  // Fiyat alanı biçemle gizli olabiliyor, innerText boş döner; textContent okunur.
  const kart = [...document.querySelectorAll('#APL > li, ul[class*="pl_v"] > li')].slice(0, 40).map(k => {
    const a = k.querySelector('a[href]'), img = k.querySelector('img');
    return { priceText: (k.querySelector('[class*="pt_v"]')?.textContent || '').trim(), title: (k.querySelector('h3, [class*="pn_v"]')?.innerText || a?.title || '').trim(), image: img?.getAttribute('data-src') || img?.getAttribute('src') || '', url: a ? new URL(a.getAttribute('href'), location.origin).href : '' };
  }).filter(k => k.priceText && k.title).slice(0, 12);
  // Mağaza sayfaları: önce schema.org verisi, sonra bilinen alanlar.
  let ld = '', ldStok = '';
  const ldSatici = [];
  const gez = (x) => {
    if (!x || typeof x !== 'object' || ld) return;
    if (Array.isArray(x)) { x.forEach(gez); return; }
    if (/^(Product|ProductGroup)$/.test([].concat(x['@type'] || '')[0])) {
      const o = [].concat(x.offers || [])[0];
      ldStok = String(o?.availability || '');
      for (const t of [].concat(x.offers || []).flatMap(y => [].concat(y?.offers || y)).slice(0, 12)) if (t?.seller?.name && (t.price ?? t.lowPrice) != null) ldSatici.push({ ad: String(t.seller.name), priceText: String(t.price ?? t.lowPrice), kargoText: '', url: typeof t.url === 'string' ? t.url : '' });
      const f = o?.lowPrice ?? o?.price ?? o?.priceSpecification?.price;
      if (f != null) { ld = String(f); return; }
    }
    Object.values(x).forEach(gez);
  };
  document.querySelectorAll('script[type="application/ld+json"]').forEach(e => { try { gez(JSON.parse(e.textContent)); } catch {} });
  const alan = document.querySelector('meta[property="product:price:amount"], meta[itemprop="price"], [itemprop="lowPrice"], [itemprop="price"], .prc-dsc, [data-test-id="price-current-price"], #corePrice_feature_div .a-offscreen, #corePriceDisplay_desktop_feature_div .a-offscreen, #apex_desktop .a-offscreen');
  // Akakçe ürün sayfasındaki satıcı satırları.
  const satici = [...document.querySelectorAll('#PL > li, ul[class*="pl_v"] > li')].slice(0, 12).map(k => {
    const t = (k.textContent || '').replace(/\s+/g, ' '), logo = k.querySelector('[class*="v_v"] img[alt], img[alt]'), a = k.querySelector('a[href]');
    return { ad: (logo?.getAttribute('alt') || k.querySelector('[class*="v_v"]')?.textContent || '').trim(), priceText: (k.querySelector('[class*="pt_v"]')?.textContent || '').trim(), kargoText: (t.match(/ücretsiz kargo|kargo bedava|kargo dahil|\+\s*[\d.,]+\s*(?:TL|₺)\s*kargo/i) || [''])[0], url: a ? new URL(a.getAttribute('href'), location.origin).href : '' };
  }).filter(k => k.ad && k.priceText);
  const eski = document.querySelector('.prc-org, [class*="old-price"], [class*="oldPrice"], [class*="original-price"], [class*="originalPrice"], [data-test-id*="original"], #corePriceDisplay_desktop_feature_div .a-text-price .a-offscreen, main del, main s, [class*="price"] del, [class*="price"] s');
  const govde = (document.body?.innerText || '').slice(0, 60000), ust = govde.slice(0, 6000);
  const kupon = (ust.match(/([\d.]{2,9})\s*(?:TL|₺)\s*(?:indirim\s*)?kupon/i) || [])[1] || '';
  const kargo = (ust.match(/ücretsiz kargo|kargo bedava|kargo ücreti\s*:?\s*[\d.,]+\s*(?:TL|₺)/i) || [''])[0];
  const yok = /OutOfStock|SoldOut|Discontinued/i.test(ldStok) || (!ld && !yazi(alan) && /tükendi|stokta yok|geçici olarak temin edilemiyor|gelince haber ver/i.test(ust));
  let bedenYok = false;
  if (beden) {
    const b = [...document.querySelectorAll('button, li, a, label, option, div, span')].filter(e => (e.textContent || '').trim().toUpperCase() === beden && e.children.length < 2).slice(0, 6);
    bedenYok = b.length > 0 && b.every(e => /disabled|passive|sold|out-of|so\b|tuken|unavailable/i.test(`${e.className} ${e.parentElement?.className || ''}`) || e.disabled || e.getAttribute('aria-disabled') === 'true');
  }
  return { kart, satici: ldSatici.length ? ldSatici : satici, yok, bedenYok, eskiText: yazi(eski), kupon, kargo, tek: { priceText: ld || yazi(alan), title: baslik, image: og, url: location.href }, sayfa: document.title };
}"""


def git_oku(page, adres, liste, beden=""):
    cevap = page.goto(adres, wait_until="domcontentloaded", timeout=35000)
    if liste:
        try:  # Liste sonradan çiziliyor.
            page.wait_for_selector('#APL > li h3, ul[class*="pl_v"] > li h3', timeout=12000)
        except Exception:
            pass
    page.wait_for_timeout(2000 if liste else 3000)
    return cevap.status if cevap else 0, page.evaluate(SAYFA_JS, beden)


def kargo_oku(metin):
    """Ücretsizse 0, tutar yazıyorsa tutar, bilinmiyorsa None."""
    if re.search(r"ücretsiz|bedava|dahil", str(metin), re.I):
        return 0
    m = re.search(r"(\d[\d.,]*)", str(metin or ""))
    n = float(m.group(1).replace(".", "").replace(",", ".")) if m else 0
    return n if 0 < n < 5000 else None


def satici_coz(d, fiyat):
    """En düşük fiyattan uzağa düşmeyen satıcılar, ucuzdan pahalıya en çok beş."""
    l, gordu = [], set()
    for k in d.get("satici") or []:
        p, ad = parse_tr_price(k["priceText"]), re.sub(r"\s+", " ", k["ad"])[:40]
        if p and ad.lower() not in gordu and fiyat * 0.9 <= p <= fiyat * 1.6:
            gordu.add(ad.lower())
            l.append({"ad": ad, "p": p, "kargo": kargo_oku(k.get("kargoText")), "url": k["url"] if str(k.get("url")).startswith("https://") else ""})
    return sorted(l, key=lambda x: x["p"] + (x["kargo"] or 0))[:5]


def tara_sayfa(page, item):
    """(sonuç, neden) döndürür; ikisinden biri hep boştur. Satışta olmayan ürün: ({"yok": True}, "")."""
    name = str(item.get("name") or "").strip()
    link = str(item.get("url") or "").strip()
    link = link if link.startswith("http") else ""
    soz, beden = varyant_ayir(item)
    aranan = f"{item.get('akakceQuery') or name} {soz}".strip()
    adres = link or "https://www.akakce.com/arama/?q=" + urllib.parse.quote(aranan)
    try:
        durum, d = git_oku(page, adres, not link, beden)
    except Exception as e:
        print(f"  açılmadı: {type(e).__name__}")
        return None, "acilmadi"
    if DENEME:
        print(f"  durum {durum}, {len(d['kart'])} kart, {len(d['satici'])} satıcı, sayfa: {d['sayfa'][:80]}")
    engel = re.search(r"just a moment|bir dakika|captcha|robot|access denied|attention required", d["sayfa"], re.I)
    if link and not engel and (d["yok"] or d["bedenYok"]):
        return {"yok": True, "url": d["tek"]["url"] or link}, ""
    if link and not d["tek"]["priceText"] and not d["kart"]:
        return None, "engel" if durum in (403, 429, 503) or engel else "yok" if durum in (404, 410) else "fiyatsiz"
    if link:
        k = d["tek"]
        if not k["priceText"]:
            return None, "fiyatsiz"
    else:
        if not d["kart"]:
            return None, "engel" if durum in (403, 429, 503) or engel else "bulunamadi"
        puanli = sorted(((uyum(f"{name} {soz}".strip(), k["title"]), -i, k) for i, k in enumerate(d["kart"])), key=lambda x: x[:2], reverse=True)
        if puanli[0][0] < 0.6:
            return None, "eslesmedi"
        k = puanli[0][2]
    price = parse_tr_price(k["priceText"])
    if not price:
        return None, "fiyatsiz"
    img = k.get("image") or ""
    img = "https:" + img if img.startswith("//") else img
    # Arama sonucunda satıcılar yazmaz, ürünün kendi sayfasına bakılır. Açılmazsa fiyat yine geçerlidir.
    if not link and str(k.get("url")).startswith("https://www.akakce.com/"):
        try:
            _, d = git_oku(page, k["url"], False)
        except Exception as e:
            print(f"  ürün sayfası açılmadı: {type(e).__name__}")
            d = {}
    eski = parse_tr_price(d.get("eskiText")) if link and d.get("eskiText") else None
    kupon = parse_tr_price(d.get("kupon")) if link and d.get("kupon") else None
    return {"price": price, "title": k.get("title") or name, "image": img if img.startswith("https://") else "", "url": k.get("url") or adres,
            "satici": satici_coz(d, price), "etiketEski": eski if eski and price < eski < price * 5 else 0, "kupon": kupon if kupon and kupon < price * 0.6 else 0,
            "kargo": kargo_oku(d.get("kargo")) if link else None}, ""


def tara(page, item):
    """Mağaza linki taramaya kapalıysa ya da fiyat vermiyorsa ürün adıyla Akakçe'ye bakılır."""
    sonuc, neden = tara_sayfa(page, item)
    if sonuc or not str(item.get("url") or "").startswith("http") or item.get("name") == item.get("url"):
        return sonuc, neden
    yedek, _ = tara_sayfa(page, {**item, "url": ""})
    return (yedek, "") if yedek else (None, neden)


def gecmis_ekle(points, gun, fiyat):
    """Aynı fiyat yeniden yazılmaz; aynı gün ikinci kez taranırsa o günün kaydı değişir."""
    l = [p for p in points if isinstance(p, dict) and p.get("d")]
    if l and l[-1]["d"] == gun:
        l.pop()
    if not l or l[-1].get("p") != fiyat:
        l.append({"d": gun, "p": fiyat})
    return l


def hedef_haberi(prev, fiyat, hedef):
    """Fiyat haberi verilecekse nedeni. Hedef yoksa kaydın en düşüğünden en az yüzde 3 aşağısı hedef sayılır."""
    onceki, dip = prev.get("currentPrice") or 0, prev.get("lowestPrice") or 0
    son = prev.get("haberFiyat") or 0
    if hedef > 0:
        # Hedefin altında kaldıkça her gün yazılmaz; yeniden haber için son habere göre yüzde 3 daha düşmeli ya da hedefin üstünden dönmeli.
        if fiyat > hedef or (0 < onceki <= hedef and prev.get("stok", True) and not (son and fiyat <= son * 0.97)):
            return ""
        return "hedef"
    if dip and fiyat <= dip * 0.97 and not (son and fiyat > son * 0.97):
        return "dip"
    return "stok" if prev.get("stok") is False else ""


def gun_farki(iso, bugun):
    try:
        return (datetime.date.fromisoformat(str(iso)[:10]) - bugun).days
    except ValueError:
        return None


def gun_haberleri(l, bugun, verilen):
    """Paket, iade ve garanti günleri: [(kimlik, başlık, ürün, metin)]. verilen: daha önce gönderilen kimlikler."""
    out = []
    for it in l:
        kim, ad, alim = str(it.get("id")), str(it.get("name")), it.get("alim") or {}
        # Tarama o gün çalışmadıysa ya da tarih sonradan girildiyse haber sonraki taramada yine gider (bir kez).
        d = gun_farki(alim.get("geliyor"), bugun) if durak(it) == "yolda" else None
        if d is not None and -2 <= d <= 0:
            out.append((f"paket-{kim}-{str(alim['geliyor'])[:10]}", "Paket bugün geliyor" if d == 0 else "Paket geldi mi?", ad + (f", {alim['saat']} arası" if d == 0 and alim.get("saat") else "")))
        k = gun_farki(it.get("iadeSon"), bugun) if durak(it) == "iade" else None
        if k is not None and 0 <= k <= 3:
            out.append((f"iade-{kim}-{3 if k else 0}", f"İade için {k} gün kaldı" if k else "İade için son gün", ad))
        g = gun_farki(it.get("garantiSon"), bugun) if durak(it) == "evde" else None
        if g is not None and 0 <= g <= 30:
            out.append((f"garanti-{kim}", "Garantisi bitiyor", f"{ad}, {g} gün kaldı" if g else f"{ad}, bugün son gün"))
    return [x for x in out if x[0] not in verilen]


TUFE_ADRES = "https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler/Enflasyon+Verileri/Tuketici+Fiyatlari"


def tufe_oku(eski):
    """Merkez Bankası'nın aylık enflasyon tablosu: {"2026-11": 1.11}. Ayda bir okumak yeter; açılmazsa eldeki kalır."""
    bugun = datetime.date.today()
    gecen = (bugun.replace(day=1) - datetime.timedelta(days=1)).strftime("%Y-%m")
    if gecen in eski or bugun.day < 3:
        return eski
    try:
        with urllib.request.urlopen(urllib.request.Request(TUFE_ADRES, headers={"User-Agent": "ArslanLifeBot/1.0"}), timeout=20) as r:
            h = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", r.read().decode("utf-8", "replace")))
        yeni = {f"{y}-{a}": float(ay.replace(",", ".")) for a, y, _, ay in re.findall(r"\b(\d{2})-(20\d{2})\s+(-?\d+[.,]\d+)\s+(-?\d+[.,]\d+)", h)}
        yeni = {k: v for k, v in yeni.items() if k >= "2024-01" and -5 < v < 30}
        print(f"Enflasyon tablosu: {len(yeni)} ay")
        return {**eski, **yeni}
    except Exception as e:
        print(f"Enflasyon tablosu okunamadı: {type(e).__name__}")
        return eski


def main():
    hepsi = load_targets()
    # Alınan ürünün fiyatı da iade süresi boyunca izlenir.
    targets = [t for t in hepsi if DENEME or durak(t) in ("bekle", "yolda", "iade")]
    if not DENEME:
        print(f"{len(targets)} ürün taranacak")
    onceki = {}
    if not DENEME:
        # Okuma hatası yukarı çıkar: boş sanılıp geçmişin üstüne yazılmasın.
        eski = firestore_erisim.belge_coz(firestore_erisim.belge_oku(YOL.format(ROOM_CODE)))
        onceki = json.loads(eski["json"]) if eski.get("json") else {}
    if not hepsi:
        print("Takip edilen ürün yok.")
        return
    prev_items = onceki.get("items") or {}
    bugun_d = (datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(hours=3)).date()
    today = bugun_d.isoformat()
    # Listeden silinen ürünün geçmişi de düşer; eve giren ürününki durur.
    duran = {str(t.get("id")) for t in hepsi}
    items_out = {k: v for k, v in prev_items.items() if k in duran}

    if targets:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(
                locale="tr-TR",
                user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            )
            page = context.new_page()
            for t in targets[:40]:
                scraped, neden = tara(page, t)
                if DENEME:
                    print(f"  sonuç: {scraped or neden}")
                    continue
                key = str(t.get("id") or t.get("name"))
                items_out[key], haber = isle(t, prev_items.get(key) or {}, scraped, neden, today)
                print("Ürün güncellendi" if scraped else f"Ürün alınamadı: {neden}")
                if haber:
                    fiyat = f"{haber[1]:,.0f}".replace(",", ".")
                    bildir({"hedef": "Hedef fiyatına indi", "dip": "Kayıttaki en düşük fiyatı", "stok": "Yeniden satışta"}[haber[0]],
                           f"{t.get('name')}, {fiyat} TL", f"?open=satinalma&kayit=satin-{key}", 5 if haber[0] == "hedef" else 4)
            browser.close()
    if DENEME:
        return

    verilen = {k: v for k, v in (onceki.get("haber") or {}).items() if (gun_farki(v, bugun_d) or 0) > -400}
    for kimlik, baslik, metin in gun_haberleri(hepsi, bugun_d, verilen):
        bildir(baslik, metin, f"?open=satinalma&kayit=satin-{kimlik.split('-')[1]}", 5)
        verilen[kimlik] = today
    simdi = datetime.datetime.now(datetime.timezone.utc).isoformat()
    metin = json.dumps({"updatedAt": simdi, "items": items_out, "haber": verilen, "tufe": tufe_oku(onceki.get("tufe") or {})}, ensure_ascii=False, separators=(",", ":"))
    firestore_erisim.belge_yaz(YOL.format(ROOM_CODE), {"json": metin, "updatedAt": simdi})
    print(f"{len(items_out)} ürün kaydedildi")


def isle(t, prev, scraped, neden, today):
    """Bir ürünün yeni kaydı ve varsa fiyat haberi: (kayıt, (tür, fiyat) ya da None)."""
    simdi = datetime.datetime.now(datetime.timezone.utc).isoformat()
    key = str(t.get("id") or t.get("name"))
    if not scraped:
        return {**prev, "id": key, "neden": neden, "denendi": simdi}, None
    if scraped.get("yok"):
        return {**prev, "id": key, "stok": False, "neden": "", "url": scraped["url"], "points": gecmis_ekle(prev.get("points") or [], today, 0), "son": today, "updatedAt": simdi}, None
    fiyat, hedef = scraped["price"], float(t.get("targetPrice") or 0)
    points = gecmis_ekle(prev.get("points") or [], today, fiyat)
    haber = hedef_haberi(prev, fiyat, hedef) if durak(t) == "bekle" else ""
    lowest = min(p["p"] for p in points if p.get("p"))
    return {
        "id": key, "matchedTitle": scraped["title"], "currentPrice": fiyat, "lowestPrice": lowest, "targetPrice": hedef,
        "image": scraped["image"] or prev.get("image") or t.get("image") or "", "url": scraped["url"], "points": points, "son": today, "stok": True,
        "satici": scraped["satici"], "etiketEski": scraped["etiketEski"], "kupon": scraped["kupon"], "kargo": scraped["kargo"],
        "haberFiyat": fiyat if haber else prev.get("haberFiyat") or 0, "neden": "", "updatedAt": simdi,
    }, (haber, fiyat) if haber else None


if __name__ == "__main__":
    main()
