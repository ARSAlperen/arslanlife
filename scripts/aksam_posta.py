#!/usr/bin/env python3
"""Akşam e-postası: günün okunmamış en önemli haberlerini kısa özetle gönderir (aksam-posta.yml).

Gizli ayarlar MAIL_KULLANICI (Gmail adresi), MAIL_SIFRE (Google uygulama şifresi), isteğe bağlı MAIL_ALICI.
Yoksa hiçbir şey yapmaz. Çalışma kaydı herkese açık olduğu için adres ve başlık yazılmaz.
"""
import json
import os
import smtplib
import sys
import time
from email.message import EmailMessage
from html import escape

from fetch_feed import OUT_FILE
from suzgec import kart_mi

UYGULAMA = "https://arsalperen.github.io/arslanlife/?open=akis"


def kacanlar(kartlar, gorulen, simdi, n=8):
    """Son 24 saatin okunmamış Türkçe haberleri; en çok kaynağın yazdığı ve en önemlisi başta."""
    bilinen = set(gorulen)
    l = [c for c in kartlar if c.get("isNews") and c.get("title") and c.get("dil") != "en" and c["id"] not in bilinen
         and c.get("olay") not in bilinen and simdi - (c.get("publishedAt") or 0) < 24 * 3600000 and not kart_mi(c)]
    return sorted(l, key=lambda c: (-((c.get("onem") or 0) + min(2, (c.get("sourceCount") or 1) - 1)), -(c.get("publishedAt") or 0)))[:n]


def mektup(l):
    duz = "\n\n".join(f"{c['title']}\n{(c.get('summary') or '')[:200]}" for c in l) + f"\n\nAkış'ı aç: {UYGULAMA}"
    html = "".join(f"<h3 style='margin:18px 0 4px'>{escape(c['title'])}</h3><p style='margin:0'>{escape((c.get('summary') or '')[:200])}</p>" for c in l)
    return duz, f"<div style='font:15px/1.45 Georgia,serif;max-width:560px'>{html}<p><a href='{UYGULAMA}'>Akış'ı aç</a></p></div>"


def main():
    kim, sifre = os.environ.get("MAIL_KULLANICI", "").strip(), os.environ.get("MAIL_SIFRE", "").strip()
    if not kim or not sifre:
        print("E-posta ayarı yok, akşam e-postası atlandı.")
        return
    gorulen = []
    try:
        import firestore_erisim as fe
        from akis_takip import alanlar
        if fe.kimlikli_mi():
            gorulen = (alanlar(fe.belge_oku(f"rooms/{fe.oda_kodu()}/bolumler/alperen__akis")).get("v") or {}).get("seenIds") or []
    except Exception as e:
        print(f"[WARN] okunanlar alınamadı: {type(e).__name__}")
    l = kacanlar(json.loads(OUT_FILE.read_text(encoding="utf-8")).get("cards", []), gorulen, int(time.time() * 1000))
    if not l:
        print("Kaçan haber yok.")
        return
    m = EmailMessage()
    m["Subject"], m["From"], m["To"] = f"Akşam özeti: {len(l)} haber", kim, os.environ.get("MAIL_ALICI", "").strip() or kim
    duz, html = mektup(l)
    m.set_content(duz)
    m.add_alternative(html, subtype="html")
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=30) as s:
        s.login(kim, sifre)
        s.send_message(m)
    print(f"Akşam e-postası gönderildi ({len(l)} haber).")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"[WARN] akşam e-postası gönderilemedi: {type(e).__name__}")
        sys.exit(1)
