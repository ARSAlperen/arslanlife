#!/usr/bin/env python3
"""ArslanLife sürüm numarasını her yerde tek komutla günceller.

    python tools/surum_ver.py 8.3.0 "Faz 0: Bugün ekranı"

Güncellenenler:
  - js/state.js APP_VERSION  (ve varsa js/app.js içindeki kopya)
  - index.html, sw.js ve js/*.js içindeki tüm ?v= etiketleri
  - sw.js CACHE_NAME  (eski önbellek telefonda temizlensin diye)
  - index.html içindeki sürüm rozeti

Açıklama verilmezse "<gün> <ay> <saat>" eklenir. Elle 150+ etiket düzeltmeye gerek kalmaz.
"""
import datetime
import os
import re
import sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"]


def degistir(rel, fn):
    yol = os.path.join(KOK, rel)
    if not os.path.exists(yol):
        return 0
    with open(yol, "r", encoding="utf-8", newline="") as f:
        eski = f.read()
    yeni = fn(eski)
    if yeni != eski:
        with open(yol, "w", encoding="utf-8", newline="") as f:
            f.write(yeni)
        return 1
    return 0


def main():
    if len(sys.argv) < 2 or not re.fullmatch(r"\d+\.\d+\.\d+", sys.argv[1]):
        print(__doc__)
        return 2
    surum = sys.argv[1]
    simdi = datetime.datetime.now()
    zaman = f"{simdi.day} {AYLAR[simdi.month - 1]} {simdi:%H:%M}"
    aciklama = sys.argv[2] if len(sys.argv) > 2 else ""
    etiket = f"{surum} ({zaman}{' — ' + aciklama if aciklama else ''})".replace('"', "'")

    def app_version(s):
        return re.sub(r'(APP_VERSION\s*=\s*)"[^"]*"', lambda m: f'{m.group(1)}"{etiket}"', s, count=1)

    def v_etiketleri(s):
        return re.sub(r"\?v=[0-9][0-9A-Za-z.\-]*", "?v=" + surum, s)

    sayi = 0
    sayi += degistir("js/state.js", lambda s: v_etiketleri(app_version(s)))
    sayi += degistir("js/app.js", lambda s: v_etiketleri(app_version(s)))
    sayi += degistir("sw.js", lambda s: re.sub(r'(CACHE_NAME\s*=\s*")arslanlife-netfirst-v[^"]*"',
                                               lambda m: f'{m.group(1)}arslanlife-netfirst-v{surum}"', v_etiketleri(s)))
    sayi += degistir("index.html", lambda s: re.sub(r'(id="appVersionBadge"[^>]*>)[^<]*', lambda m: f"{m.group(1)}v{etiket}",
                                                    v_etiketleri(s)))
    sayi += degistir("css/style.css", v_etiketleri)
    js = os.path.join(KOK, "js")
    for f in sorted(os.listdir(js)):
        if f.endswith(".js") and f not in ("state.js", "app.js"):
            sayi += degistir("js/" + f, v_etiketleri)
    print(f"Sürüm {etiket} olarak ayarlandı, {sayi} dosya değişti.")
    print("Şimdi kontrol et: python tools/kalite_kontrol.py")
    return 0


if __name__ == "__main__":
    sys.exit(main())
