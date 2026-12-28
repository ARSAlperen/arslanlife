#!/usr/bin/env python3
"""ArslanLife — Gemini güncellemesi. Çift tıkla, gerisini kendisi yapar.

Gemini için: bu dosyayı AYNEN kopyala, yalnız MESAJ ve YAMA'yı doldur (biçim: AI_KURALLARI.md §2).
"""
import json
import os
import subprocess
import sys
import tempfile

MESAJ = "kısa açıklama"

YAMA = r'''
'''


def guncelleyici():
    ev = os.path.expanduser("~")
    try:
        with open(os.path.join(ev, ".arslanlife_ayar.json"), encoding="utf-8") as f:
            ayarli = json.load(f).get("klasor")
    except (OSError, ValueError):
        ayarli = None
    burasi = os.path.dirname(os.path.abspath(__file__))
    klasorler = [ayarli, burasi, os.path.dirname(burasi), os.path.join(burasi, "arslanlife")]
    klasorler += [os.path.join(ev, *ust, "arslanlife") for ust in (("Desktop",), ("OneDrive", "Desktop"), ("Masaüstü",))]
    var = [k for k in klasorler if k and os.path.isdir(k)]
    # önce depodaki güncel kopya (tools/), yoksa klasördeki eskisi: 'indir' günceli getirir
    for alt in ("tools", ""):
        for k in var:
            yol = os.path.join(k, alt, "arslanlife_guncelle.py")
            if os.path.isfile(yol):
                return yol, k
    return None, None


def calistir():
    if not YAMA.strip():
        print("Bu dosyada güncelleme yok (YAMA boş).")
        return 1
    betik, klasor = guncelleyici()
    if not betik:
        print("arslanlife_guncelle.py bulunamadı. Bu dosyayı arslanlife klasörüne koyup yeniden çalıştır.")
        return 1
    ortak = ["--klasor", klasor, "--no-pause"]
    if subprocess.run([sys.executable, betik, "indir"] + ortak).returncode != 0:
        return 1
    betik = os.path.join(klasor, "tools", "arslanlife_guncelle.py")
    with tempfile.TemporaryDirectory() as tmp:
        yama = os.path.join(tmp, "yama.txt")
        with open(yama, "w", encoding="utf-8", newline="\n") as f:
            f.write(YAMA.lstrip("\n"))
        return subprocess.run([sys.executable, betik, "yama", yama, "-m", MESAJ] + ortak).returncode


if __name__ == "__main__":
    kod = calistir()
    try:
        input("\nKapatmak için Enter'a bas...")
    except EOFError:
        pass
    sys.exit(kod)
