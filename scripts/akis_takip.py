#!/usr/bin/env python3
"""Akışa yeni haber gelince, takipteki olayda gerçek bir gelişme olunca ya da "bana haber ver" isteği gerçekleşince telefona bildirim atar (feed.yml, derleyiciden sonra).

Takip listesi: rooms/{oda}/bolumler/{kişi}__akis içindeki v.takip; istekler aynı yerde v.haberVer ({id, soz, ara, ts}). Gerçekleşen istek
akis_bildirim belgesinde {kişi}_istek listesine yazılır, telefon oradan okur ve isteği kapatır (js/akis-takip.js). Aynı haber iki kez bildirilmez: gönderilenler
rooms/{oda}/radar/akis_bildirim belgesinde durur. Çalıştırma kaydı herkese açık olduğu için başlık yazılmaz, yalnız sayı yazılır.
"""
import json
import os
import sys
import time
import urllib.parse
import xml.etree.ElementTree as ET

import bildirim
import firestore_erisim as fe
import gemini_sor
import hayal
from fetch_feed import DETAY_FILE, OUT_FILE, http_get, kok, oge_oku, parse_pubdate_ms, strip_html
from suzgec import kart_mi

KISILER = ("alperen", "zeynep")
GUNLUK_SINIR = 3
YENI_ARA = 3 * 3600000  # "yeni haber" bildirimleri arasında en az bu kadar süre
BUYUK_KAYNAK = 3  # yalnız bu kadar kaynağın yazdığı olay bildirilir


def gece_mi(simdi):
    """Türkiye saatiyle 23.00-08.00 arasında yeni haber bildirimi gönderilmez, sabaha kalır."""
    saat = time.gmtime(simdi / 1000 + 3 * 3600).tm_hour
    return saat >= 23 or saat < 8


def buyuk_mu(c):
    return (c.get("sourceCount") or 1) >= BUYUK_KAYNAK


def yeni_haberler(kartlar, gorulen):
    """Önceki turlarda görülmemiş, Türkçe haber kartları; en önemlisi başta. Hayal durakları haber sayılmaz."""
    bilinen = set(gorulen)
    l = [c for c in kartlar if c["id"] not in bilinen and c.get("dil") != "en" and c.get("source") != hayal.KAYNAK and c.get("title")]
    return sorted(l, key=lambda c: (-(c.get("onem") or 0), -(c.get("publishedAt") or 0)))


def yeni_metni(l):
    metin = " • ".join(c["title"][:110] for c in l[:2])
    return metin + (f" ve {len(l) - 2} haber daha" if len(l) > 2 else "")


def yeni_bildir(kayit, kartlar, alicilar, simdi):
    """alicilar: {kişi: ntfy kanalı}. kayit'taki "gorulen" ve kişi başına bekleyen/son gönderim güncellenir; gönderilen sayısı döner."""
    gorulen = kayit.get("gorulen") or []
    yeni = [c for c in yeni_haberler(kartlar, gorulen) if buyuk_mu(c)] if gorulen else []  # ilk çalışmada her şey "yeni" görünür, bildirilmez
    n = 0
    for kim in KISILER:
        bekleyen = list(dict.fromkeys((kayit.get(f"{kim}_bekleyen") or []) + [c["id"] for c in yeni]))
        l = yeni_haberler([c for c in kartlar if c["id"] in set(bekleyen)], [])
        if kim in alicilar and l and not gece_mi(simdi) and simdi - (kayit.get(f"{kim}_yeniTs") or 0) >= YENI_ARA:
            try:
                # Aynı kimlik: sessiz saatte sırada bekleyen eski bildirimin yerine geçer, birikmez.
                if bildirim.yolla(kim, "📰 Akışta yeni haberler", yeni_metni(l), kanal=alicilar[kim], adres="?open=akis", kimlik=f"akis-yeni-{kim}"):
                    kayit[f"{kim}_yeniTs"] = simdi
                    bekleyen, n = [], n + 1
            except Exception as e:
                print(f"[WARN] yeni haber bildirimi gönderilemedi: {type(e).__name__}")
        kayit[f"{kim}_bekleyen"] = bekleyen[-200:] if kim in alicilar else []
    kayit["gorulen"] = list(dict.fromkeys([c["id"] for c in kartlar] + gorulen))[:1500]
    return n


def alanlar(belge):
    return {k: fe.coz(v) for k, v in (belge or {}).get("fields", {}).items()}


def ayni_olay(a, b):
    ortak = len(set(a) & set(b))
    return ortak >= 3 or (ortak >= 2 and ortak / max(1, min(len(set(a)), len(set(b)))) >= 0.4)


def adaylar(takip, kartlar, gonderilen):
    """Her takip için, okurun bildiği son parçadan sonra çıkan en yeni haberi bulur."""
    out = []
    for t in takip:
        parca = t.get("parca") or []
        son = max([p.get("ts") or 0 for p in parca] + [t.get("ts") or 0])
        bilinen = {p.get("id") for p in parca}
        l = [c for c in kartlar if (c.get("publishedAt") or 0) > son and c["id"] not in bilinen and c["id"] not in gonderilen
             and ayni_olay(t.get("kok") or kok(t.get("t", "")), kok(c["title"]))]
        if l:
            out.append((t, max(l, key=lambda c: c["publishedAt"])))
    return out


def gelisme(t, c, anahtar):
    """Yeni olanı bir cümleyle döndürür; gerçek bir gelişme yoksa boş döner."""
    if not anahtar:  # yapay zeka yokken yalnız en az iki kaynağın yazdığı haber gelişme sayılır
        return c["title"] if (c.get("sourceCount") or 1) >= 2 else ""
    bildigi = [p.get("y") or p.get("t") for p in (t.get("parca") or [])[-4:]]
    istem = ("Okur bir olayı takip ediyor. Yeni haber, bildiklerinin üstüne GERÇEK bir gelişme (karar, sonuç, yeni olgu) ekliyor mu? "
             "Yorum, tekrar, analiz ya da başka bir olaysa gelisme false. Yalnız verilen metne dayan. "
             'SADECE JSON: {"gelisme":true,"yeni":"tek kısa Türkçe cümle"}\n'
             f"BİLDİĞİ: {json.dumps(bildigi, ensure_ascii=False)}\nYENİ HABER: {c['title']}. {(c.get('deep') or c.get('summary') or '')[:900]}")
    j = gemini_sor.sor(istem, anahtar, {"maxOutputTokens": 300}, zaman_asimi=40)
    return str(j.get("yeni") or "").strip()[:200] if isinstance(j, dict) and j.get("gelisme") is True else ""


def haber_ara(sorgu, simdi):
    """İsteğin konusunda son haberler (Google Haberler beslemesi): Akış'ın kaynaklarında olmayan duyuru da yakalansın."""
    try:
        kokagac = ET.fromstring(http_get("https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": f"{sorgu} when:7d", "hl": "tr", "gl": "TR", "ceid": "TR:tr"}), timeout=15))
        return [{"id": "", "title": strip_html(it["title"])[:180], "url": it["link"], "publishedAt": parse_pubdate_ms(it["pub"], simdi), "m": ""} for it in list(oge_oku(kokagac))[:12]]
    except Exception as e:
        print(f"[WARN] istek araması: {type(e).__name__}")
        return []


def istek_oldu(i, kartlar, anahtar, simdi):
    """İsteğin beklediği şey gerçekleştiyse (haber, tek cümle) döndürür, yoksa None."""
    ts = i.get("ts") or 0
    kokler = set(kok(f"{i.get('ara') or ''} {i.get('soz') or ''}"))
    kart = [c for c in kartlar if (c.get("publishedAt") or 0) > ts - 6 * 3600000]
    kart = sorted(kart, key=lambda c: -len(kokler & set(kok(f"{c['title']} {c.get('summary') or ''}"))))[:14]
    l = [{"id": c["id"], "title": c["title"], "url": c.get("url") or "", "publishedAt": c["publishedAt"], "m": (c.get("summary") or "")[:260]} for c in kart]
    # İstekten önceki haber "oldu" sayılmaz: kişi onu zaten bilerek yazmıştır.
    l += [h for h in haber_ara(str(i.get("ara") or i.get("soz"))[:90], simdi) if h["publishedAt"] > ts - 6 * 3600000]
    if not l:
        return None
    istem = ("Bir okur 'şu olunca bana haber ver' dedi. Aşağıdaki haberlerden biri beklediği şeyin GERÇEKLEŞTİĞİNİ açıkça yazıyor mu? "
             "Beklenti, söylenti, tahmin, 'yakında açıklanacak', eski ya da benzer başka bir olay sayılmaz; emin değilsen n: -1 yaz. Yalnız verilen metne dayan.\n"
             'SADECE JSON: {"n":0,"cumle":"gerçekleşen şeyi anlatan tek kısa Türkçe cümle"}\n'
             f"İSTEK: {json.dumps(str(i.get('soz') or '')[:200], ensure_ascii=False)} (yazıldığı gün: {time.strftime('%d.%m.%Y', time.gmtime(ts / 1000))}, bugün: {time.strftime('%d.%m.%Y')})\n"
             f"HABERLER: {json.dumps([{'n': n, 'b': h['title'], 'm': h['m'], 'g': time.strftime('%d.%m', time.gmtime(h['publishedAt'] / 1000))} for n, h in enumerate(l)], ensure_ascii=False)}")
    j = gemini_sor.sor(istem, anahtar, {"maxOutputTokens": 300, "temperature": 0}, zaman_asimi=40)
    n = j.get("n") if isinstance(j, dict) else None
    if not isinstance(n, int) or isinstance(n, bool) or not 0 <= n < len(l) or not str(j.get("cumle") or "").strip():
        return None
    return l[n], str(j["cumle"]).strip()[:220]


def istekler_bak(kim, liste, kayit, kartlar, konu, anahtar, simdi):
    """Açık istekleri dener, gerçekleşeni bir kez bildirir. Yeni gerçekleşen sayısını döndürür."""
    biten = kayit.setdefault(f"{kim}_istek", [])
    var = {x.get("id") for x in biten}
    n = 0
    for i in [i for i in liste if i.get("id") and i.get("soz") and i["id"] not in var and not i.get("bitti") and not kart_mi(i)][:10]:
        s = istek_oldu(i, kartlar, anahtar, simdi)
        if not s or kart_mi(s[0]):
            continue
        h, cumle = s
        try:
            bildirim.yolla(kim, "İstediğin haber geldi", cumle, kanal=konu, adres=f"?open=akis&kayit=kart-{h['id']}" if h["id"] else "?open=akis&tab=istek")
        except Exception as e:
            print(f"[WARN] bildirim gönderilemedi: {type(e).__name__}")
            continue
        biten.insert(0, {"id": i["id"], "ts": simdi, "m": cumle, "b": h["title"][:180], "u": h["url"][:600], "kart": h["id"]})
        n += 1
    del biten[30:]
    return n


def main():
    if not fe.kimlikli_mi():
        print("Servis hesabı yok, takip bildirimi atlandı.")
        return
    oda, anahtar = fe.oda_kodu(), os.environ.get("GEMINI_API_KEY", "").strip()
    kartlar = [c for c in json.loads(OUT_FILE.read_text(encoding="utf-8")).get("cards", []) if c.get("isNews") and not kart_mi(c)]
    if DETAY_FILE.exists():
        try:
            _dm = json.loads(DETAY_FILE.read_text(encoding="utf-8"))
            for _c in kartlar:
                _d = _dm.get(_c.get("id"))
                if isinstance(_d, dict) and _d.get("deep") and not _c.get("deep"):
                    _c["deep"] = _d["deep"]
        except Exception:
            pass
    kayit = alanlar(fe.belge_oku(f"rooms/{oda}/radar/akis_bildirim"))
    telefon, istemez = bildirim.telefonlar(), bildirim.istemeyenler("eglence")
    simdi, n, bulunan, istek = int(time.time() * 1000), 0, 0, 0
    kapali, alicilar = bildirim.istemeyenler("akis"), {}
    for kim in KISILER:
        akis = alanlar(fe.belge_oku(f"rooms/{oda}/bolumler/{kim}__akis")).get("v") or {}
        takip = akis.get("takip") or []
        takip = [t for t in takip if not kart_mi(t)]
        konu = alanlar(fe.belge_oku(f"rooms/{oda}/profiles/{kim}")).get("ntfyTopic") or ""
        if (konu or telefon.get(kim)) and kim not in kapali:
            alicilar[kim] = konu
        gecmis = [x for x in (kayit.get(kim) or []) if simdi - (x.get("ts") or 0) < 14 * 86400000]
        bugun = sum(simdi - x["ts"] < 86400000 for x in gecmis)
        l = adaylar(takip, kartlar, {x.get("id") for x in gecmis}) if (konu or telefon.get(kim)) and kim not in istemez else []
        bulunan += len(l)
        for t, c in l:
            if bugun >= GUNLUK_SINIR:
                break
            yeni = gelisme(t, c, anahtar)
            if yeni:
                try:
                    bildirim.yolla(kim, f"Devamı geldi: {t.get('t', '')}", yeni, kanal=konu, adres=f"?open=akis&kayit=kart-{c['id']}")
                    n += 1
                    bugun += 1
                except Exception as e:
                    print(f"[WARN] bildirim gönderilemedi: {type(e).__name__}")
                    continue
            gecmis.append({"id": c["id"], "ts": simdi})
        kayit[kim] = gecmis
        # İsteği kişi kendisi yazdığı için telefonu bildirime kapalıysa da bakılır, sonucu uygulamada görür.
        if anahtar:
            istek += istekler_bak(kim, akis.get("haberVer") or [], kayit, kartlar, konu, anahtar, simdi)
    once = json.dumps(kayit, sort_keys=True)
    yeni = yeni_bildir(kayit, kartlar, alicilar, simdi)
    if bulunan or istek or json.dumps(kayit, sort_keys=True) != once:
        fe.belge_yaz(f"rooms/{oda}/radar/akis_bildirim", {k: v or [] for k, v in kayit.items()})
    print(f"Takip: {bulunan} olası gelişme, {n} bildirim, {istek} istek gerçekleşti. Yeni haber: {yeni} bildirim.")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # haber derlemesi bu yüzden durmasın, ayrıntı da kayda düşmesin
        print(f"[WARN] takip bildirimi atlandı: {type(e).__name__}")
        sys.exit(0)
