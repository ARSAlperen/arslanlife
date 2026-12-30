#!/usr/bin/env python3
"""Akşam özeti: günün okunmamış en önemli haberlerini uygulamanın bildirimiyle gönderir (aksam-ozeti.yml).

Dokununca Akış'ın gazetesi açılır. Akış bildirimini Ayarlar'dan kapatana gönderilmez. Çalışma kaydı herkese açık olduğu için başlık yazılmaz.
"""
import json
import sys
import time

from fetch_feed import OUT_FILE
from suzgec import kart_mi

ADRES = "?open=akis&tab=gazete"
KIM = "alperen"


def kacanlar(kartlar, gorulen, simdi, n=5):
    """Son 24 saatin okunmamış Türkçe haberleri; en çok kaynağın yazdığı ve en önemlisi başta."""
    bilinen = set(gorulen)
    l = [c for c in kartlar if c.get("isNews") and c.get("title") and c.get("dil") != "en" and c["id"] not in bilinen
         and c.get("olay") not in bilinen and simdi - (c.get("publishedAt") or 0) < 24 * 3600000 and not kart_mi(c)]
    return sorted(l, key=lambda c: (-((c.get("onem") or 0) + min(2, (c.get("sourceCount") or 1) - 1)), -(c.get("publishedAt") or 0)))[:n]


def ozet(l):
    """Bildirim başlığı ve metni: ilk üç haber satır satır, kalanı sayı olarak."""
    metin = "\n".join(f"• {c['title'][:90]}" for c in l[:3])
    return f"🌆 Akşam özeti: {len(l)} haber", metin + (f"\nve {len(l) - 3} haber daha" if len(l) > 3 else "")


def main():
    import bildirim
    import firestore_erisim as fe
    from akis_takip import alanlar
    if not fe.kimlikli_mi():
        print("Servis hesabı yok, akşam özeti atlandı.")
        return
    if KIM in bildirim.istemeyenler("akis"):
        print("Akış bildirimi kapalı.")
        return
    oda = fe.oda_kodu()
    gorulen = (alanlar(fe.belge_oku(f"rooms/{oda}/bolumler/{KIM}__akis")).get("v") or {}).get("seenIds") or []
    l = kacanlar(json.loads(OUT_FILE.read_text(encoding="utf-8")).get("cards", []), gorulen, int(time.time() * 1000))
    if not l:
        print("Kaçan haber yok.")
        return
    kanal = alanlar(fe.belge_oku(f"rooms/{oda}/profiles/{KIM}")).get("ntfyTopic") or ""
    baslik, metin = ozet(l)
    gitti = bildirim.yolla(KIM, baslik, metin, kanal=kanal, adres=ADRES, kimlik="akis-aksam")
    print(f"Akşam özeti {'gönderildi' if gitti else 'gönderilemedi: kayıtlı telefon yok'} ({len(l)} haber).")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"[WARN] akşam özeti gönderilemedi: {type(e).__name__}")
        sys.exit(1)
