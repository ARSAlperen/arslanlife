#!/usr/bin/env python3
"""Uygulamanın öğrendiği konu puanlarını ve Ayarlar'da seçilen günlük video sayısını kanal videosu seçimi için geçici dosyaya yazar (feed.yml, derleyiciden önce).

Kaynak: rooms/{oda}/bolumler/{kişi}__akis içindeki v.konu = {ad: {p, n, ts, kapali, oruc}}; hesap js/akis-ilgi.js konuPuani ile aynıdır.
Puanlar kişiseldir ve depo herkese açıktır: dosya depoya girmez, günlüğe yalnız kaç konu okunduğu yazılır.
"""
import json
import os
import sys
import time

import firestore_erisim as fe

SOYLEDI = {"Sinema ve dizi": 1.6, "Oyunlar": 1.6}  # hobisi olduğunu kendisi söyledi (js/akis-ilgi.js uygulamaKonulari)
YARI_OMUR = 45 * 86400000


def puanlar(konu, simdi, ek=None):
    out = dict(ek or {})
    for ad, k in (konu or {}).items():
        if not isinstance(k, dict):
            continue
        if k.get("kapali") or (k.get("oruc") or 0) > simdi:
            out[ad] = -20
            continue
        p = (k.get("p") or 0) * 0.5 ** ((simdi - (k.get("ts") or simdi)) / YARI_OMUR)
        out[ad] = round(p + ((ek or {}).get(ad, 0) if p > -1 else 0), 2)
    return out


def birlestir(ben, es):
    """Seçimi asıl kullanıcının ilgisi belirler; eşinin sevdiği konu yarı ağırlıkla eklenir, ama onun kapattığı konuyu açamaz."""
    return {ad: ben.get(ad, 0) if ben.get(ad, 0) <= -1 else round(ben.get(ad, 0) + 0.5 * max(0, es.get(ad, 0)), 2) for ad in {*ben, *es}}


def main():
    oda, simdi, l, gunluk = fe.oda_kodu(), time.time() * 1000, [], None
    for kim, ek in (("alperen", SOYLEDI), ("zeynep", None)):
        belge = fe.belge_oku(f"rooms/{oda}/bolumler/{kim}__akis")
        v = fe.coz((belge or {}).get("fields", {}).get("v") or {"nullValue": None}) or {}
        v = v if isinstance(v, dict) else {}
        l.append(puanlar(v.get("konu"), simdi, ek))
        gunluk = v.get("videoGunluk") if kim == "alperen" else gunluk
    with open(os.environ["ILGI_DOSYASI"], "w", encoding="utf-8") as f:
        json.dump({"puan": birlestir(*l), "gunluk": gunluk}, f, ensure_ascii=False)
    print(f"Öğrenilen ilgi: {len(l[0])} konu okundu.")


if __name__ == "__main__":
    sys.exit(main())
