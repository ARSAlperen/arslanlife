#!/usr/bin/env python3
"""Takipteki olayda gerçek bir gelişme olunca telefona bildirim atar (feed.yml, derleyiciden sonra).

Takip listesi: rooms/{oda}/bolumler/{kişi}__akis içindeki v.takip. Aynı haber iki kez bildirilmez: gönderilenler
rooms/{oda}/radar/akis_bildirim belgesinde durur. Çalıştırma kaydı herkese açık olduğu için başlık yazılmaz, yalnız sayı yazılır.
"""
import json
import os
import sys
import time
import urllib.request

import firestore_erisim as fe
from fetch_feed import OUT_FILE, kok
from suzgec import kart_mi

KISILER = ("alperen", "zeynep")
MODELLER = ("gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash")
GUNLUK_SINIR = 3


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
    govde = json.dumps({"contents": [{"parts": [{"text": istem}]}], "generationConfig": {"responseMimeType": "application/json", "maxOutputTokens": 300}}).encode()
    for model in MODELLER:
        try:
            r = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent", data=govde, headers={"Content-Type": "application/json", "x-goog-api-key": anahtar})
            with urllib.request.urlopen(r, timeout=40) as y:
                j = json.loads(json.loads(y.read())["candidates"][0]["content"]["parts"][0]["text"])
            return str(j.get("yeni") or "").strip()[:200] if j.get("gelisme") is True else ""
        except Exception as e:
            print(f"[WARN] {model}: {type(e).__name__}")
    return ""


def bildir(konu, baslik, metin):
    veri = {"topic": konu.replace("https://ntfy.sh/", "").strip("/ "), "title": baslik[:120], "message": metin, "priority": 3, "click": "https://arsalperen.github.io/arslanlife/?open=akis"}
    r = urllib.request.Request("https://ntfy.sh/", data=json.dumps(veri).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(r, timeout=20):
        return True


def main():
    if not fe.kimlikli_mi():
        print("Servis hesabı yok, takip bildirimi atlandı.")
        return
    oda, anahtar = fe.oda_kodu(), os.environ.get("GEMINI_API_KEY", "").strip()
    kartlar = [c for c in json.loads(OUT_FILE.read_text(encoding="utf-8")).get("cards", []) if c.get("isNews") and not kart_mi(c)]
    kayit = alanlar(fe.belge_oku(f"rooms/{oda}/radar/akis_bildirim"))
    simdi, n, bulunan = int(time.time() * 1000), 0, 0
    for kim in KISILER:
        takip = ((alanlar(fe.belge_oku(f"rooms/{oda}/bolumler/{kim}__akis")).get("v") or {}).get("takip")) or []
        takip = [t for t in takip if not kart_mi(t)]
        konu = alanlar(fe.belge_oku(f"rooms/{oda}/profiles/{kim}")).get("ntfyTopic") or ""
        gecmis = [x for x in (kayit.get(kim) or []) if simdi - (x.get("ts") or 0) < 14 * 86400000]
        bugun = sum(simdi - x["ts"] < 86400000 for x in gecmis)
        l = adaylar(takip, kartlar, {x.get("id") for x in gecmis}) if konu else []
        bulunan += len(l)
        for t, c in l:
            if bugun >= GUNLUK_SINIR:
                break
            yeni = gelisme(t, c, anahtar)
            if yeni:
                try:
                    bildir(konu, f"Devamı geldi: {t.get('t', '')}", yeni)
                    n += 1
                    bugun += 1
                except Exception as e:
                    print(f"[WARN] bildirim gönderilemedi: {type(e).__name__}")
                    continue
            gecmis.append({"id": c["id"], "ts": simdi})
        kayit[kim] = gecmis
    if bulunan:
        fe.belge_yaz(f"rooms/{oda}/radar/akis_bildirim", {k: kayit.get(k) or [] for k in KISILER})
    print(f"Takip: {bulunan} olası gelişme, {n} bildirim.")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # haber derlemesi bu yüzden durmasın, ayrıntı da kayda düşmesin
        print(f"[WARN] takip bildirimi atlandı: {type(e).__name__}")
        sys.exit(0)
