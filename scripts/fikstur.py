#!/usr/bin/env python3
"""Süper Lig takımları ve Milli Takım'ın sıradaki maçlarını data/fikstur.json dosyasına yazar.
Telefon bu dosyayı uygulamanın kendi adresinden okur: ESPN bazı tarayıcıları geri çeviriyor (403).
Alınamayan takımın eski kaydı durur. Takım listesi js/mac.js ile aynı numaraları kullanır."""
import datetime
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
