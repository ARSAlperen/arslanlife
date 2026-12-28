#!/usr/bin/env python3
"""ArslanLife kalite kontrolü (duman testi).

Her dağıtımdan önce çalışır: arslanlife_guncelle.py "gonder" komutu ve GitHub
Actions (.github/workflows/kalite.yml) bunu otomatik çağırır. Elle de çalışır:

    python tools/kalite_kontrol.py              # hızlı kontroller
    python tools/kalite_kontrol.py --tarayici   # + gerçek tarayıcıda açılış testi (Playwright)

Kontroller:
  1. node --check: sw.js ve js/*.js (ES modülü olarak). Node yoksa atlanır.
  2. py_compile: scripts/*.py ve tools/*.py
  3. Sürüm tutarlılığı: tüm ?v= etiketleri = js/state.js APP_VERSION
     (sw.js CACHE_NAME ve app.js içindeki eski APP_VERSION kopyası da denetlenir)
  4. Göreli import edilen her js dosyası gerçekten var mı?
  5. index.html içindeki yerel dosya bağlantıları var mı?
  6. JSON dosyaları (manifest.json, data/*.json) ayrıştırılabiliyor mu?
  7. (--tarayici) Uygulama başsız Chromium'da açılıyor mu, yakalanmamış JS hatası var mı?

Çıkış kodu: hata varsa 1, yoksa 0. Uyarılar çıkışı bozmaz.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import threading

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

hatalar = []
uyarilar = []


def hata(msg):
    hatalar.append(msg)
    print("  HATA  " + msg)


def uyari(msg):
    uyarilar.append(msg)
    print("  UYARI " + msg)


def oku(rel):
    with open(os.path.join(KOK, rel), "r", encoding="utf-8") as f:
        return f.read()


def js_dosyalari():
    d = os.path.join(KOK, "js")
    return sorted("js/" + f for f in os.listdir(d) if f.endswith(".js"))


def surum_oku():
    m = re.search(r'APP_VERSION\s*=\s*"(\d+\.\d+\.\d+)', oku("js/state.js"))
    return m.group(1) if m else None


def kontrol_node():
    print("1) JavaScript sözdizimi (node --check)")
    node = shutil.which("node")
    if not node:
        uyari("node bulunamadı, JS sözdizimi kontrolü atlandı (https://nodejs.org kurulabilir).")
        return
    r = subprocess.run([node, "--check", os.path.join(KOK, "sw.js")], capture_output=True, text=True)
    if r.returncode != 0:
        hata("sw.js: " + (r.stderr.strip().splitlines() or ["?"])[-1])
    for rel in js_dosyalari():
        with open(os.path.join(KOK, rel), "rb") as f:
            r = subprocess.run([node, "--input-type=module", "--check"], stdin=f, capture_output=True)
        if r.returncode != 0:
            err = r.stderr.decode("utf-8", "replace").strip().splitlines()
            ozet = next((l for l in err if "Error" in l), err[-1] if err else "?")
            satir = next((l for l in err if l.startswith("[stdin]:")), "")
            hata(f"{rel}{satir.replace('[stdin]', '')}: {ozet}")


def kontrol_python():
    print("2) Python sözdizimi (py_compile)")
    for klasor in ("scripts", "tools"):
        d = os.path.join(KOK, klasor)
        if not os.path.isdir(d):
            continue
        for f in sorted(os.listdir(d)):
            if not f.endswith(".py"):
                continue
            yol = os.path.join(d, f)
            try:
                with open(yol, "rb") as fh:
                    compile(fh.read(), yol, "exec")
            except SyntaxError as e:
                hata(f"{klasor}/{f} satır {e.lineno}: {e.msg}")


def kontrol_surum():
    print("3) Sürüm tutarlılığı")
    surum = surum_oku()
    if not surum:
        hata("js/state.js içinde APP_VERSION bulunamadı.")
        return
    print(f"   Uygulama sürümü: {surum}")
    farkli = {}
    toplam = 0
    for rel in ["index.html", "sw.js"] + js_dosyalari():
        for v in re.findall(r"\?v=([0-9][0-9A-Za-z.\-]*)", oku(rel)):
            toplam += 1
            if v != surum:
                farkli.setdefault(rel, set()).add(v)
    print(f"   {toplam} adet ?v= etiketi tarandı.")
    for rel, vs in farkli.items():
        hata(f"{rel}: ?v= etiketi {', '.join(sorted(vs))} (beklenen {surum}). Düzeltmek için: python tools/surum_ver.py {surum}")
    m = re.search(r'CACHE_NAME\s*=\s*"([^"]+)"', oku("sw.js"))
    if not m or surum not in m.group(1):
        uyari(f"sw.js CACHE_NAME ({m.group(1) if m else 'yok'}) sürümle ({surum}) eşleşmiyor; eski önbellek temizlenmeyebilir.")
    m = re.search(r'APP_VERSION\s*=\s*"(\d+\.\d+\.\d+)', oku("js/app.js"))
    if m and m.group(1) != surum:
        uyari(f"js/app.js içinde ikinci bir APP_VERSION ({m.group(1)}) var; Ayarlar'daki sürüm rozeti yanlış görünür.")


def kontrol_importlar():
    print("4) Modül bağlantıları")
    desen = re.compile(r"""(?:from\s+|import\s*\(\s*)["'](\./[^"'?]+)""")
    for rel in js_dosyalari():
        for hedef in desen.findall(oku(rel)):
            yol = os.path.normpath(os.path.join(KOK, "js", hedef))
            if not os.path.exists(yol):
                hata(f"{rel}: import edilen '{hedef}' bulunamadı.")
    html = oku("index.html")
    for hedef in re.findall(r"""(?:from\s+|import\s*\(\s*)["'](\./[^"'?]+)""", html):
        if not os.path.exists(os.path.join(KOK, hedef)):
            hata(f"index.html: import edilen '{hedef}' bulunamadı.")


def kontrol_html_baglantilari():
    print("5) index.html yerel dosyaları")
    html = oku("index.html")
    for hedef in re.findall(r"""(?:src|href)=["']([^"'#]+)["']""", html):
        if re.match(r"^(https?:|data:|mailto:|tel:|javascript:|//)", hedef) or "${" in hedef:
            continue
        yol = hedef.split("?")[0]
        if not yol or yol.endswith("/"):
            continue
        if not os.path.exists(os.path.join(KOK, yol)):
            hata(f"index.html: '{yol}' bulunamadı.")


def kontrol_akis_stilleri():
    """Akış kartının çizdiği her ai- sınıfının stili olmalı: birleştirmede düşen satır ekranda sessizce bozuk görünür."""
    print("-- Akış stilleri")
    css = oku("css/style.css") + oku("css/gemini.css")
    siniflar = {s for j in ("js/akis-ilk.js", "js/akis-cubuk.js") for grup in re.findall(r'class="([^"$]*)', oku(j)) for s in grup.split() if s.startswith("ai-")}
    for s in sorted(siniflar):
        if not re.search(r"\." + re.escape(s) + r"(?![\w-])", css):
            hata(f"js/akis-ilk.js '{s}' sınıfını çiziyor ama css/style.css içinde stili yok")


def kontrol_json():
    print("6) JSON dosyaları")
    adaylar = ["manifest.json"]
    d = os.path.join(KOK, "data")
    if os.path.isdir(d):
        adaylar += ["data/" + f for f in sorted(os.listdir(d)) if f.endswith(".json")]
    for rel in adaylar:
        try:
            json.loads(oku(rel))
        except Exception as e:
            hata(f"{rel}: geçersiz JSON ({e})")


def kontrol_tarayici():
    print("7) Tarayıcıda açılış testi (Playwright)")
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        uyari("playwright kurulu değil, tarayıcı testi atlandı (pip install playwright && playwright install chromium).")
        return
    import http.server
    import socketserver

    class Sessiz(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=KOK, **k)

        def log_message(self, *a):
            pass

    with socketserver.TCPServer(("127.0.0.1", 0), Sessiz) as srv:
        port = srv.server_address[1]
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        js_hatalari = []
        with sync_playwright() as p:
            yol = os.environ.get("KALITE_CHROME")
            tarayici = p.chromium.launch(executable_path=yol) if yol else p.chromium.launch()
            sayfa = tarayici.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=3,
                                      user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1")
            sayfa.on("pageerror", lambda e: js_hatalari.append(str(e)))
            try:
                sayfa.goto(f"http://127.0.0.1:{port}/index.html", wait_until="load", timeout=30000)
                sayfa.wait_for_timeout(4000)
                govde = sayfa.evaluate("document.body ? document.body.innerText.length : 0")
                if govde < 50:
                    hata("Sayfa açıldı ama neredeyse boş görünüyor.")
                durum = sayfa.evaluate("({ok: !!window.__arslanBootOk, fail: !!window.__arslanBootFailed})")
                if durum["fail"] or not durum["ok"]:
                    hata("js/app.js açılışı tamamlanmadı (window.__arslanBootOk yok). Modül zinciri kırık olabilir.")
                else:
                    print("   Uygulama açılışı tamamlandı (__arslanBootOk).")
            except Exception as e:
                hata(f"Sayfa açılamadı: {e}")
            finally:
                tarayici.close()
        srv.shutdown()
    for e in js_hatalari:
        hata("Yakalanmamış JS hatası: " + e.splitlines()[0][:300])
    if not js_hatalari:
        print("   Yakalanmamış JS hatası yok.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--tarayici", action="store_true", help="Playwright ile gerçek açılış testi de yap")
    args = ap.parse_args()
    print(f"ArslanLife kalite kontrolü: {KOK}")
    kontrol_node()
    kontrol_python()
    kontrol_surum()
    kontrol_importlar()
    kontrol_html_baglantilari()
    kontrol_akis_stilleri()
    kontrol_json()
    if args.tarayici:
        kontrol_tarayici()
    print()
    print(f"Sonuç: {len(hatalar)} hata, {len(uyarilar)} uyarı.")
    return 1 if hatalar else 0


if __name__ == "__main__":
    sys.exit(main())
