#!/usr/bin/env python3
"""Bildirim ileticisini (worker.js) Cloudflare'e kurar ve adresini uygulamaya bildirir.

Elle verilen tek şey CLOUDFLARE_API_TOKEN secret'ıdır. Anahtarlar burada üretilir: gizli olanlar yalnız
Cloudflare'de durur; uygulamanın ihtiyacı olanlar rooms/{oda}/radar/bildirim belgesine yazılır.
Depo ve Actions günlüğü herkese açık: adres, hesap ve anahtar günlüğe yazılmaz.
"""
import base64
import json
import os
import secrets
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

BURASI = Path(__file__).resolve().parent
sys.path.insert(0, str(BURASI.parent / "scripts"))
import firestore_erisim as fe  # noqa: E402

AD = "arslanlife-bildirim"
WRANGLER = "wrangler@4.177.0"


def cf(yol, govde=None, yontem=None):
    req = urllib.request.Request("https://api.cloudflare.com/client/v4" + yol, method=yontem or ("POST" if govde else "GET"),
                                 data=json.dumps(govde).encode() if govde else None,
                                 headers={"Authorization": "Bearer " + os.environ["CLOUDFLARE_API_TOKEN"].strip(), "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())["result"]


def hesap_bul():
    verilen = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()
    if verilen:
        return verilen
    l = cf("/accounts")
    if len(l) != 1:
        raise SystemExit(f"Bu anahtar {len(l)} hesap görüyor. CLOUDFLARE_ACCOUNT_ID secret'ı eklenmeli.")
    return l[0]["id"]


def alt_alan(hesap):
    """workers.dev altındaki hesap adı; yeni hesapta yoktur, rastgele bir ad alınır."""
    try:
        ad = (cf(f"/accounts/{hesap}/workers/subdomain") or {}).get("subdomain")
        if ad:
            return ad
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise
    return cf(f"/accounts/{hesap}/workers/subdomain", {"subdomain": "ev-" + secrets.token_hex(5)}, "PUT")["subdomain"]


def wrangler(hesap, *arg):
    c = subprocess.run(["npx", "--yes", WRANGLER, *arg], cwd=BURASI, capture_output=True, text=True, timeout=240,
                       env={**os.environ, "CLOUDFLARE_ACCOUNT_ID": hesap, "WRANGLER_SEND_METRICS": "false", "CI": "true"})
    if c.returncode:
        print((c.stderr or c.stdout)[-1500:].replace(hesap, "***"))
        raise SystemExit(f"wrangler {arg[0]} olmadı.")


def b64(b):
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def anahtar_uret():
    from cryptography.hazmat.primitives.asymmetric import ec
    n = ec.generate_private_key(ec.SECP256R1()).private_numbers()
    x, y, d = (v.to_bytes(32, "big") for v in (n.public_numbers.x, n.public_numbers.y, n.private_value))
    return {"ANAHTAR": secrets.token_urlsafe(32), "VAPID_ACIK": b64(b"\x04" + x + y),
            "VAPID_OZEL": json.dumps({"kty": "EC", "crv": "P-256", "x": b64(x), "y": b64(y), "d": b64(d)})}


def calisiyor_mu(url, anahtar, sure):
    """Yeni adresin sertifikası birkaç dakika sürebilir. Anahtar tutmuyorsa beklemeden False döner."""
    son, red = time.time() + sure, 0
    while time.time() < son:
        try:
            req = urllib.request.Request(url, data=json.dumps({"anahtar": anahtar, "is": "durum"}).encode(), headers={"User-Agent": "ArslanLifeBot/1.0"})
            with urllib.request.urlopen(req, timeout=15) as r:
                if json.loads(r.read()).get("ok"):
                    return True
        except urllib.error.HTTPError as e:
            red += e.code == 401
            if red >= 4:
                return False
        except (OSError, ValueError):
            pass
        time.sleep(8)
    return False


def main():
    if not os.environ.get("CLOUDFLARE_API_TOKEN", "").strip():
        print("CLOUDFLARE_API_TOKEN yok, bildirim sunucusu kurulmadı.")
        return 0
    if not fe.kimlikli_mi():
        raise SystemExit("FIREBASE_SERVICE_ACCOUNT yok, adres uygulamaya yazılamaz.")
    try:
        hesap = hesap_bul()
        print("::add-mask::" + hesap)
        ad = alt_alan(hesap)
    except urllib.error.HTTPError as e:
        raise SystemExit(f"Cloudflare anahtarı kabul edilmedi ({e.code}). Anahtar 'Edit Cloudflare Workers' izniyle açılmalı.")
    print("::add-mask::" + ad)
    url, yol = f"https://{AD}.{ad}.workers.dev/", f"rooms/{fe.oda_kodu()}/radar/bildirim"
    wrangler(hesap, "deploy")
    kayit = fe.belge_coz(fe.belge_oku(yol))
    if kayit.get("url") == url and kayit.get("anahtar") and calisiyor_mu(url, kayit["anahtar"], 90):
        print("Bildirim sunucusu güncellendi.")
        return 0
    yeni = anahtar_uret()
    with tempfile.TemporaryDirectory() as t:
        f = Path(t) / "gizli.json"
        f.write_text(json.dumps(yeni))
        wrangler(hesap, "secret", "bulk", str(f))
    # Belge denemeden önce yazılır: adres geç açılırsa sonraki çalıştırma aynı anahtarla sürer.
    fe.belge_yaz(yol, {"url": url, "anahtar": yeni["ANAHTAR"], "acik": yeni["VAPID_ACIK"]})
    if not calisiyor_mu(url, yeni["ANAHTAR"], 300):
        raise SystemExit("Sunucu kuruldu ama henüz yanıt vermiyor. Birkaç dakika sonra yeniden çalıştır.")
    print("Bildirim sunucusu kuruldu, uygulama adresi kendisi bulur.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
