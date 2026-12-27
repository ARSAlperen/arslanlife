#!/usr/bin/env python3
"""Actions betikleri için Gemini çağrısı: açık modelleri kendisi bulur, yoğunlukta (429, 5xx) bekleyip yeniden dener."""
import atexit
import json
import os
import re
import time
import urllib.error
import urllib.request
from datetime import datetime
from zoneinfo import ZoneInfo

TABAN = "https://generativelanguage.googleapis.com/v1beta/"
YEDEK = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
_modeller = []
KOTA = {"n": {}, "doldu": [], "sinir": {}}  # bu çalıştırmada modellere giden istek; ai_kota.py günün toplamına ekler


def kota_gunu():
    """Google'ın günlük hakları Kaliforniya gece yarısında yenilenir."""
    return datetime.now(ZoneInfo("America/Los_Angeles")).strftime("%Y-%m-%d")


def gunluk_sinir(govde):
    """429 cevabı günlük haksa söylediği sınır (bilinmiyorsa 0), dakikalık sınırsa None."""
    try:
        v = [x for d in json.loads(govde)["error"].get("details", []) for x in d.get("violations", []) if "PerDay" in x.get("quotaId", "")]
    except (ValueError, KeyError, TypeError, AttributeError):
        return None
    return int(v[0].get("quotaValue") or 0) if v else None


@atexit.register
def _kota_yaz():
    yol = os.environ.get("KOTA_DOSYASI")
    if yol and KOTA["n"]:
        with open(yol, "a", encoding="utf-8") as f:
            f.write(json.dumps({"gun": kota_gunu(), **KOTA}) + "\n")



def modeller(anahtar):
    """Hafif flash modelleri, yeniden eskiye. Kapanan model adı yüzünden iş durmasın diye listeden okunur."""
    if not _modeller:
        bulunan = []
        try:
            r = urllib.request.Request(TABAN + "models?pageSize=200", headers={"x-goog-api-key": anahtar})
            with urllib.request.urlopen(r, timeout=20) as y:
                for m in json.loads(y.read()).get("models", []):
                    ad = m.get("name", "").replace("models/", "")
                    s = re.fullmatch(r"gemini-(\d+(?:\.\d+)?)-flash(-lite)?", ad)
                    if s and "generateContent" in m.get("supportedGenerationMethods", []):
                        bulunan.append((bool(s[2]), float(s[1]), ad))
        except Exception as e:
            print(f"[WARN] Gemini model listesi: {type(e).__name__}")
        _modeller.extend([ad for _, _, ad in sorted(bulunan, reverse=True)][:4] or YEDEK)
    return _modeller


def sor(istem, anahtar, ayar=None, tur=2, zaman_asimi=60, guclu=False, ek=None, hafif=False):
    """guclu: hafif olmayan modeller önce denenir. hafif: yalnız -lite modeller. ek: istemden önce giden parça (ör. video adresi). JSON cevabı döndürür, alınamazsa None. Listede olup bu anahtara kapalı (404) model bir daha denenmez."""
    govde = json.dumps({"contents": [{"parts": [*([ek] if ek else []), {"text": istem}]}], "generationConfig": {"responseMimeType": "application/json", **(ayar or {})}}).encode()
    for t in range(tur):
        for model in sorted([m for m in modeller(anahtar) if not hafif or m.endswith("-lite")], key=lambda m: guclu and m.endswith("-lite")):
            KOTA["n"][model] = KOTA["n"].get(model, 0) + 1
            try:
                r = urllib.request.Request(f"{TABAN}models/{model}:generateContent", data=govde, headers={"Content-Type": "application/json", "x-goog-api-key": anahtar})
                with urllib.request.urlopen(r, timeout=zaman_asimi) as y:
                    parca = json.loads(y.read())["candidates"][0]["content"]["parts"]
                return json.loads("".join(p.get("text", "") for p in parca if not p.get("thought")))
            except urllib.error.HTTPError as e:
                print(f"[WARN] Gemini ({model}): {e.code}")
                sinir = gunluk_sinir(e.read()) if e.code == 429 else None
                if sinir is not None:  # günlük hakkı biten modele bu çalıştırmada bir daha gidilmez
                    KOTA["doldu"].append(model)
                    if sinir:
                        KOTA["sinir"][model] = sinir
                if (e.code == 404 or sinir is not None) and model in _modeller:
                    _modeller.remove(model)
                elif e.code in (400, 401, 403):
                    return None
            except Exception as e:
                print(f"[WARN] Gemini ({model}): {type(e).__name__}")
        if t + 1 < tur:
            time.sleep(12)
    return None
