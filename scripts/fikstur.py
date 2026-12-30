#!/usr/bin/env python3
"""Süper Lig takımları ve Milli Takım'ın sıradaki maçlarını data/fikstur.json dosyasına yazar.
Telefon bu dosyayı uygulamanın kendi adresinden okur: ESPN bazı tarayıcıları geri çeviriyor (403).
Alınamayan takımın eski kaydı durur. Takım listesi js/mac.js ile aynı numaraları kullanır."""
import datetime
import html as htmllib
import json
import os
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOSYA = os.path.join(KOK, "data", "fikstur.json")
ADRES = "https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/{}/schedule?fixture=true"
KAC = 12


def takimlar():
    with open(os.path.join(KOK, "js", "mac.js"), encoding="utf-8") as f:
        blok = f.read().split("const TAKIM = [", 1)[1].split("].map(", 1)[0]
    return [int(x) for x in re.findall(r"\[(\d+), \"", blok)]


def coz(d, simdi):
    l = []
    for e in d.get("events") or []:
        c = (e.get("competitions") or [{}])[0]
        taraf = {x.get("homeAway"): x.get("team") or {} for x in c.get("competitors") or []}
        an = datetime.datetime.strptime(e["date"], "%Y-%m-%dT%H:%MZ").replace(tzinfo=datetime.timezone.utc)
        if an < simdi - datetime.timedelta(hours=3) or "home" not in taraf or "away" not in taraf:
            continue
        l.append({"an": e["date"], "saatli": e.get("timeValid") is not False, "ev": [str(taraf["home"].get("id")), str(taraf["home"].get("displayName"))[:40]],
                  "dep": [str(taraf["away"].get("id")), str(taraf["away"].get("displayName"))[:40]], "lig": str((e.get("league") or {}).get("name") or "")[:50],
                  "yer": str((c.get("venue") or {}).get("fullName") or "")[:60]})
    return sorted(l, key=lambda m: m["an"])[:KAC]


def cek(no, simdi):
    try:
        with urllib.request.urlopen(ADRES.format(no), timeout=20) as r:
            return no, coz(json.load(r), simdi)
    except Exception as e:  # tek takım bütün dosyayı düşürmesin
        print(f"Takım {no}: alınamadı ({getattr(e, 'code', type(e).__name__)})")
        return no, None


FB_ADRES = "https://www.fenerbahce.org/webmethods/fixtureresponse?month=0&league=0&br={}"
TR_AY = {"ocak": 1, "şubat": 2, "mart": 3, "nisan": 4, "mayıs": 5, "haziran": 6, "temmuz": 7, "ağustos": 8, "eylül": 9, "ekim": 10, "kasım": 11, "aralık": 12}
TR_TZ = datetime.timezone(datetime.timedelta(hours=3))


def fb_brans_cek(br, simdi):
    try:
        req = urllib.request.Request(FB_ADRES.format(br), headers={"User-Agent": "Mozilla/5.0 (compatible; ArslanLife-Fikstur)"})
        raw = urllib.request.urlopen(req, timeout=20).read().decode("utf-8", errors="replace")
    except Exception as e:
        print(f"FB branş {br}: alınamadı ({getattr(e, 'code', type(e).__name__)})")
        return None
    sonuc = []
    ust = raw.split('<li class="section-header', 1)[0]
    cd = re.search(r'data-countdown="(\d{4})/(\d{2})/(\d{2})\s+(\d{2}):(\d{2})', ust)
    teams = [htmllib.unescape(t).strip() for t in re.findall(r'<p class="name">([^<]+)</p>', ust)]
    title = re.search(r'<p class="title">([^<]+)</p>', ust)
    if cd and len(teams) >= 2:
        dt_tr = datetime.datetime(int(cd.group(1)), int(cd.group(2)), int(cd.group(3)), int(cd.group(4)), int(cd.group(5)), tzinfo=TR_TZ)
        dt_utc = dt_tr.astimezone(datetime.timezone.utc)
        if dt_utc >= simdi - datetime.timedelta(hours=3):
            sonuc.append({
                "an": dt_utc.strftime("%Y-%m-%dT%H:%MZ"),
                "saatli": not (int(cd.group(4)) == 0 and int(cd.group(5)) == 0),
                "ev": ["fb" if "fenerbahçe" in teams[0].lower() else "0", teams[0][:40]],
                "dep": ["fb" if "fenerbahçe" in teams[1].lower() else "0", teams[1][:40]],
                "lig": htmllib.unescape(title.group(1)).strip()[:50] if title else "",
                "yer": "",
            })
    for blk in re.findall(r'<li class="list-item">(.*?)</li>', raw, re.S):
        gun_m = re.search(r'<span class="dayDigit">\s*(\d{1,2})\s*</span>', blk)
        months = [htmllib.unescape(x).strip() for x in re.findall(r'<span class="month">([^<]+)</span>', blk)]
        hr_m = re.search(r'<p class="hour">\s*(\d{1,2}):(\d{2})\s*</p>', blk)
        teams = [htmllib.unescape(t).strip() for t in re.findall(r'<p class="name">([^<]+)</p>', blk)]
        lig_m = re.search(r'<p class="league-name">([^<]+)</p>', blk)
        if not (gun_m and len(months) >= 2 and len(teams) >= 2):
            continue
        ay = TR_AY.get(months[0].lower())
        yil = int(months[1]) if months[1].isdigit() else None
        if not ay or not yil:
            continue
        saat = int(hr_m.group(1)) if hr_m else 0
        dk = int(hr_m.group(2)) if hr_m else 0
        saatli = bool(hr_m) and not (saat == 0 and dk == 0)
        dt_tr = datetime.datetime(yil, ay, int(gun_m.group(1)), saat, dk, tzinfo=TR_TZ)
        dt_utc = dt_tr.astimezone(datetime.timezone.utc)
        if dt_utc < simdi - datetime.timedelta(hours=3):
            continue
        sonuc.append({
            "an": dt_utc.strftime("%Y-%m-%dT%H:%MZ"),
            "saatli": saatli,
            "ev": ["fb" if "fenerbahçe" in teams[0].lower() else "0", teams[0][:40]],
            "dep": ["fb" if "fenerbahçe" in teams[1].lower() else "0", teams[1][:40]],
            "lig": htmllib.unescape(lig_m.group(1)).strip()[:50] if lig_m else "",
            "yer": "",
        })
    gor, temiz = set(), []
    for x in sorted(sonuc, key=lambda m: m["an"]):
        k = (x["an"][:10], x["ev"][1], x["dep"][1])
        if k not in gor:
            gor.add(k)
            temiz.append(x)
    return temiz[:KAC]


def main():
    simdi = datetime.datetime.now(datetime.timezone.utc)
    try:
        with open(DOSYA, encoding="utf-8") as f:
            eski = json.load(f)
    except (OSError, ValueError):
        eski = {}
    with ThreadPoolExecutor(3) as p:
        sonuc = dict(p.map(lambda n: cek(n, simdi), takimlar()))
    gelen = {str(n): l for n, l in sonuc.items() if l is not None}
    for anahtar, br in (("fb_basket", 2), ("fb_voleybol", 11)):
        fb_l = fb_brans_cek(br, simdi)
        if fb_l is not None:
            gelen[anahtar] = fb_l
    if not gelen:
        print("Fikstür alınamadı, eski dosya duruyor")
        return 0
    takim = {**(eski.get("takim") or {}), **gelen}
    # Maçlar aynıysa dosya en çok günde bir yenilenir, boşuna kayıt oluşmaz.
    if takim == eski.get("takim") and str(eski.get("guncel", ""))[:10] == simdi.strftime("%Y-%m-%d"):
        print("Fikstür aynı")
        return 0
    with open(DOSYA, "w", encoding="utf-8") as f:
        json.dump({"guncel": simdi.strftime("%Y-%m-%dT%H:%M:%SZ"), "takim": takim}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"Fikstür yazıldı: {len(gelen)}/{len(sonuc)} takım")
    return 0


if __name__ == "__main__":
    sys.exit(main())
