#!/usr/bin/env python3
"""JARVIS bildirimleri (brifing, uyarı, hatırlatma), sunucu yedeği.

GitHub'ın zamanlayıcısı saatlerce gecikebildiği için bu betik bildirimi saatinde göndermeye
çalışmaz: önündeki brifingleri ntfy sırasına önceden koyar, ntfy tam saatinde teslim eder.
Telefon aynı brifingi hazırladıysa (jarvis.brifingSira) ona dokunmaz.

Depo herkese açık: kişisel metin ne depoya ne de Actions günlüğüne yazılır.
"""
import datetime
import json
import os
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

import ev_veri
import firestore_erisim as fs

ROOT = Path(__file__).resolve().parent.parent
APP_URL = "https://arsalperen.github.io/arslanlife/?open=jarvis"
TR = datetime.timezone(datetime.timedelta(hours=3))
KISILER = {"alperen": "Alperen", "zeynep": "Zeynep"}
ORTAK = ("gorev", "routines", "events", "bills", "specialDays")
HAVA = {0: ("☀️", "açık"), 1: ("🌤️", "az bulutlu"), 2: ("⛅", "parçalı bulutlu"), 3: ("☁️", "kapalı"), 45: ("🌫️", "sisli"), 48: ("🌫️", "sisli")}


def json_al(url, zaman=15):
    req = urllib.request.Request(url, headers={"User-Agent": "ArslanLifeBot/1.0"})
    with urllib.request.urlopen(req, timeout=zaman) as r:
        return json.loads(r.read().decode("utf-8"))


def hava_sozu(kod):
    if kod in HAVA:
        return HAVA[kod]
    if 51 <= kod <= 67 or 80 <= kod <= 82:
        return "🌧️", "yağmurlu"
    if 71 <= kod <= 77 or 85 <= kod <= 86:
        return "🌨️", "karlı"
    return ("⛈️", "gök gürültülü") if kod >= 95 else ("🌤️", "")


def hava_oku():
    try:
        g = json_al("https://api.open-meteo.com/v1/forecast?latitude=39.95&longitude=32.67"
                    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
                    "&hourly=precipitation_probability&timezone=Europe%2FIstanbul&forecast_days=4")
        s, g = g["hourly"], g["daily"]
        out, yagis = {}, {}
        for t, y in zip(s["time"], s["precipitation_probability"]):
            yagis.setdefault(t[:10], []).append(int(y or 0))
        for i, gun in enumerate(g["time"]):
            ikon, soz = hava_sozu(int(g["weather_code"][i] or 0))
            out[gun] = {"icon": ikon, "label": soz, "min": round(g["temperature_2m_min"][i]), "max": round(g["temperature_2m_max"][i]),
                        "rainProb": int(g["precipitation_probability_max"][i] or 0)}
        return out, yagis
    except Exception as e:  # Hava yoksa brifing havasız gider.
        print("Hava alınamadı:", type(e).__name__)
        return {}, {}


def bolum_oku(oda, sahip, bolum, eski):
    """Önce bölüm belgesi, yoksa eski büyük belgedeki alan."""
    b = fs.belge_coz(fs.belge_oku(f"rooms/{oda}/bolumler/{sahip}__{bolum}"))
    return b["v"] if b.get("v") is not None else eski


def veri_oku():
    oda = fs.oda_kodu()
    ana = fs.belge_coz(fs.belge_oku(f"rooms/{oda}")).get("shared") or {}
    ortak = {k: bolum_oku(oda, "ortak", k, ana.get(k)) for k in ORTAK}
    kisiler = []
    for profil, ad in KISILER.items():
        p = fs.belge_coz(fs.belge_oku(f"rooms/{oda}/profiles/{profil}"))
        kanal = str(bolum_oku(oda, profil, "ntfyTopic", p.get("ntfyTopic")) or "").strip()
        spor = bolum_oku(oda, profil, "spor", p.get("spor")) or {}
        kisiler.append({"profil": profil, "ad": ad, "kanal": kanal, "jarvis": bolum_oku(oda, profil, "jarvis", p.get("jarvis")) or {},
                        "spor": {k: spor.get(k) for k in ("targets", "profileGoal", "history")} if profil == "alperen" else None})
    return ortak, kisiler


def gonder(b):
    govde = {"topic": b["kanal"], "sequence_id": b["kimlik"], "delay": str(b["an"]), "title": b["baslik"], "message": b["metin"][:900],
             "priority": 4 if b["etiket"] == "bell" else 3, "tags": [b["etiket"]], "click": APP_URL}
    req = urllib.request.Request("https://ntfy.sh/", data=json.dumps(govde).encode("utf-8"), method="POST",
                                 headers={"Content-Type": "application/json", "User-Agent": "ArslanLifeBot/1.0"})
    with urllib.request.urlopen(req, timeout=15) as r:
        return r.status


def sil(b):
    """Sırada bekleyen, artık istenmeyen bildirimi çıkarır; sırada yoksa bir şey olmaz."""
    adres = f"https://ntfy.sh/{urllib.parse.quote(b['kanal'], safe='')}/{urllib.parse.quote(b['kimlik'], safe='')}/delete"
    req = urllib.request.Request(adres, headers={"User-Agent": "ArslanLifeBot/1.0"})
    with urllib.request.urlopen(req, timeout=15) as r:
        return r.status


def main():
    if not fs.kimlikli_mi():
        print("FIREBASE_SERVICE_ACCOUNT yok, brifing hazırlanmadı.")
        return 0
    simdi = datetime.datetime.now(TR)
    ortak, kisiler = veri_oku()
    yedek = os.environ.get("NTFY_TOPIC", "").strip()
    if yedek and not any(k["kanal"] for k in kisiler):
        kisiler[0]["kanal"] = yedek
    kisiler = [k for k in kisiler if k["kanal"]]
    try:
        ev = ev_veri.oku("evdurum")
    except (OSError, ValueError) as e:
        print("Ev verisi okunamadı:", type(e).__name__)
        ev = {}
    hava, yagis = hava_oku()
    girdi = {"simdi": int(simdi.timestamp() * 1000), "bugun": simdi.date().isoformat(), "saat": 26, "shared": ortak, "kisiler": kisiler, "ev": ev, "hava": hava, "yagis": yagis, "yenile": os.environ.get("YENILE") == "evet"}
    c = subprocess.run(["node", str(ROOT / "scripts" / "brifing_kur.mjs")], input=json.dumps(girdi), capture_output=True, text=True, timeout=60)
    if c.returncode:
        print("Metin kurulamadı, çıkış kodu", c.returncode)
        return 1
    hata = 0
    for b in json.loads(c.stdout):
        try:
            (sil if b.get("sil") else gonder)(b)
            print("Sıradan çıktı:" if b.get("sil") else "Sıraya kondu:", b["kimlik"].split("-")[0])
        except Exception as e:
            hata += 1
            print("Gönderilemedi:", type(e).__name__)
    return 1 if hata else 0


if __name__ == "__main__":
    sys.exit(main())
