#!/usr/bin/env python3
"""Firestore odasının tam yedeği (GitHub Actions: .github/workflows/yedek.yml).

rooms/{oda} belgesini ve altındaki tüm koleksiyonları (profiles, ileride olaylar ...)
özyinelemeli olarak ham Firestore REST biçiminde yedek/arslanlife-yedek.json dosyasına yazar.
Şifreleme ve yükleme iş akışında yapılır; bu dosya depoya ASLA commit edilmez.

Geri yükleme gerektiğinde: yedeği 7-Zip ile aç (YEDEK_SIFRE), Claude'a ya da Gemini'ye
"bu yedeği geri yükleyen betiği yaz" de; ham REST biçimi birebir geri yazılabilir.
"""
import datetime
import json
import os
import sys

import firestore_erisim as fe


def belge_agaci(yol):
    belge = fe.belge_oku(yol)
    dugum = {"yol": yol, "belge": belge, "koleksiyonlar": {}}
    for ad in fe.alt_koleksiyonlar(yol):
        dugum["koleksiyonlar"][ad] = []
        for b in fe.koleksiyon_listele(f"{yol}/{ad}"):
            alt_yol = b["name"].split("/documents/", 1)[1]
            dugum["koleksiyonlar"][ad].append(belge_agaci(alt_yol))
    return dugum


def say(dugum):
    return (1 if dugum["belge"] else 0) + sum(say(d) for ds in dugum["koleksiyonlar"].values() for d in ds)


def main():
    if not fe.kimlikli_mi():
        print("::warning::FIREBASE_SERVICE_ACCOUNT secret'ı tanımlı değil, yedek alınmadı. Kurulum: GUVENLIK.md > Yedek.")
        return 0
    oda = fe.oda_kodu()
    agac = belge_agaci(f"rooms/{oda}")
    os.makedirs("yedek", exist_ok=True)
    cikti = {
        "surum": 1,
        "proje": fe.proje_id(),
        "oda": oda,
        "tarih": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
        "kok": agac,
    }
    with open(os.path.join("yedek", "arslanlife-yedek.json"), "w", encoding="utf-8") as f:
        json.dump(cikti, f, ensure_ascii=False)
    boyut = os.path.getsize(os.path.join("yedek", "arslanlife-yedek.json")) // 1024
    print(f"Yedek alındı: {say(agac)} belge, {boyut} KB.")
    if not agac["belge"]:
        print(f"::error::rooms/{oda} belgesi bulunamadı. Oda kodu secret'ını kontrol et.")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
