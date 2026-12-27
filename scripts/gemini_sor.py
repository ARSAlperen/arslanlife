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
EK_MODEL = ["gemini-3-flash-preview", "gemini-helium", "gemini-4-hydrogen"]  # hızlıdan yavaşa
_modeller = []
_kapali = set()  # bu çalıştırmada bir daha denenmeyecek: anahtara kapalı, günlük hakkı bitmiş ya da iki kez cevap vermemiş
_yavas = {}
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
    """Bu anahtarın açık metin modelleri, deneme sırasıyla: hafifler (günde 500 istek), flash'lar ve adı farklı olanlar (günde 20'şer), en son Gemma. Bu çalıştırmada kapanan model atlanır."""
    if not _modeller:
        bulunan = []
        try:
            r = urllib.request.Request(TABAN + "models?pageSize=200", headers={"x-goog-api-key": anahtar})
            with urllib.request.urlopen(r, timeout=20) as y:
                acik = [m.get("name", "").replace("models/", "") for m in json.loads(y.read()).get("models", []) if "generateContent" in m.get("supportedGenerationMethods", [])]
            for ad in acik:
                s = re.fullmatch(r"gemini-(\d+(?:\.\d+)?)-flash(-lite)?", ad)
                if s and float(s[1]) >= 3:
                    bulunan.append((bool(s[2]), float(s[1]), ad))
            bulunan = [ad for _, _, ad in sorted(bulunan, reverse=True)]
            bulunan += [ad for ad in EK_MODEL if ad in acik] + sorted([ad for ad in acik if re.fullmatch(r"gemma-\d+-\d+b-it", ad)], reverse=True)[:1] if bulunan else []
        except Exception as e:
            print(f"[WARN] Gemini model listesi: {type(e).__name__}")
        _modeller.extend(bulunan or YEDEK)
    return [m for m in _modeller if m not in _kapali]


def sirala(l, guclu=False, hafif=False):
    if hafif:
        return [m for m in l if m.endswith("-lite")]
    return sorted(l, key=lambda m: 2 if m.startswith("gemma") else guclu and m.endswith("-lite"))


def sor(istem, anahtar, ayar=None, tur=2, zaman_asimi=60, guclu=False, ek=None, hafif=False):
    """guclu: hafif olmayan modeller önce denenir. hafif: yalnız -lite modeller. ek: istemden önce giden parça (ör. video adresi). JSON cevabı döndürür, alınamazsa None. Listede olup bu anahtara kapalı (404) model bir daha denenmez."""
    icerik = {"contents": [{"parts": [*([ek] if ek else []), {"text": istem}]}]}
    govde = json.dumps({**icerik, "generationConfig": {"responseMimeType": "application/json", **(ayar or {})}}).encode()
    duz_govde = json.dumps({**icerik, "generationConfig": ayar or {}}).encode()  # Gemma JSON kipini desteklemez, cevabı ```json içinde verebilir
    for t in range(tur):
        for model in sirala(modeller(anahtar), guclu, hafif):
            gemma = model.startswith("gemma")
            KOTA["n"][model] = KOTA["n"].get(model, 0) + 1
            try:
                r = urllib.request.Request(f"{TABAN}models/{model}:generateContent", data=duz_govde if gemma else govde, headers={"Content-Type": "application/json", "x-goog-api-key": anahtar})
                with urllib.request.urlopen(r, timeout=zaman_asimi) as y:
                    parca = json.loads(y.read())["candidates"][0]["content"]["parts"]
                metin = "".join(p.get("text", "") for p in parca if not p.get("thought"))
                return json.loads(re.sub(r"^\s*```(?:json)?|```\s*$", "", metin) if gemma else metin)
            except urllib.error.HTTPError as e:
                print(f"[WARN] Gemini ({model}): {e.code}")
                sinir = gunluk_sinir(e.read()) if e.code == 429 else None
                if sinir is not None:  # günlük hakkı biten modele bu çalıştırmada bir daha gidilmez
                    KOTA["doldu"].append(model)
                    if sinir:
                        KOTA["sinir"][model] = sinir
                if e.code == 404 or sinir is not None:
                    _kapali.add(model)
                elif e.code in (400, 401, 403) and not gemma:
                    return None
            except Exception as e:
                print(f"[WARN] Gemini ({model}): {type(e).__name__}")
                if isinstance(e, (TimeoutError, urllib.error.URLError)):
                    _yavas[model] = _yavas.get(model, 0) + 1
                    if _yavas[model] >= 2 and not model.endswith("-lite"):
                        _kapali.add(model)
        if t + 1 < tur and sirala(modeller(anahtar), guclu, hafif):
            time.sleep(12)
    return None
