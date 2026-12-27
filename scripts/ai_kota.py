#!/usr/bin/env python3
"""Taramaların bugün harcadığı Gemini hakkını rooms/{oda}/radar/aikota belgesine ekler; Ayarlar'daki kota kartı okur (js/ai-kota.js).

Google kalan hakkı söylemez: istekleri gemini_sor.py sayar, sınırı hak dolduğunda gelen cevaptan öğrenir.
iz: anahtarın özetinin ilk parçası; telefon kendi anahtarıyla aynı mı diye bakar, anahtar bundan çıkarılamaz.
"""
import hashlib
import json
import os
import sys
import time
from pathlib import Path

import firestore_erisim as fe
from gemini_sor import kota_gunu


def ekle(eski, satirlar, gun, sayac):
    """eski: belgedeki kayıt. sayac: feed.json kanalSayac (varsa); videoların süresi oradan okunur."""
    ayni = eski.get("gun") == gun
    n, doldu, sinir = dict(eski.get("n") or {}) if ayni else {}, set(eski.get("doldu") or []) if ayni else set(), dict(eski.get("sinir") or {})
    for s in satirlar:
        sinir.update(s["sinir"])
        if s["gun"] != gun:
            continue
        doldu.update(s["doldu"])
        for m, k in s["n"].items():
            n[m] = n.get(m, 0) + k
    video = {k: sayac.get(k, 0) for k in ("video", "sn")} if sayac.get("gun") == gun else (eski.get("video") if ayni else None) or {"video": 0, "sn": 0}
    return {"gun": gun, "n": n, "doldu": sorted(doldu), "sinir": sinir, "video": video}


def main():
    yol = Path(os.environ["KOTA_DOSYASI"])
    satirlar = [json.loads(s) for s in yol.read_text(encoding="utf-8").splitlines()] if yol.exists() else []
    if not satirlar:
        return 0
    belge = f"rooms/{fe.oda_kodu()}/radar/aikota"
    feed = Path(__file__).resolve().parent.parent / "data" / "feed.json"
    yeni = ekle(fe.belge_coz(fe.belge_oku(belge)), satirlar, kota_gunu(), json.loads(feed.read_text(encoding="utf-8")).get("kanalSayac") or {})
    iz = hashlib.sha256(os.environ.get("GEMINI_API_KEY", "").strip().encode()).hexdigest()[:10]
    fe.belge_yaz(belge, {**yeni, "iz": iz, "t": int(time.time() * 1000)})
    print(f"Yapay zekâ kotası yazıldı: bu çalıştırmada {sum(sum(s['n'].values()) for s in satirlar)} istek.")


if __name__ == "__main__":
    sys.exit(main())
