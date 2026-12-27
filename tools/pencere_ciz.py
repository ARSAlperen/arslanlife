#!/usr/bin/env python3
"""Ana ekran penceresinin kedi resimlerini çizer: kedi/pencere-<kedi>-<poz>.png (Ra'nınki ra2: yüzü 9.12.2'de değişti)

    python tools/pencere_ciz.py            # hepsi (Playwright ve Pillow ister)

Pozlar js/ev-cizim.js içindeki kedilerden, eşyalar aşağıdan gelir. Bir kedi birimi 1,6 pikseldir; taban çizgisi y = 0.
Çıktının son satırları js/ev-pencere-kod.js içindeki POZ tablosudur (yükseklik oranı, 360 piksel = 1).
Telefon indirdiği resmi saklar: var olan bir resmi değiştirirsen yeni ad ver.
"""
import functools
import http.server
import io
import json
import os
import pathlib
import threading

from PIL import Image
from playwright.sync_api import sync_playwright

KOK = pathlib.Path(__file__).resolve().parent.parent
KUTU_ARKA = '<path d="M-66 -78H66V-10H-66Z" fill="#8f5f33"/>'
KUTU = '<path d="M-72 -78H72V0H-72Z" fill="#d09b62"/><path d="M-72 -78L-94 -52H-60L-44 -78ZM72 -78L94 -52H60L44 -78Z" fill="#e3b885"/><path d="M-14 -78H14V-46H-14Z" fill="#ecd6a4"/><path d="M-72 -78H72" stroke="#a87542" stroke-width="3"/>'
KASE = '<path d="M-52 -40H52L42 0H-42Z" fill="#38bdf8"/><path d="M-52 -40H52" stroke="#e0f2fe" stroke-width="7" stroke-linecap="round"/><path d="M-40 -43Q-22 -62 -4 -46Q14 -64 40 -43Z" fill="#a8642f"/><circle cx="0" cy="-18" r="7" fill="#fff"/><circle cx="-9" cy="-27" r="3" fill="#fff"/><circle cx="0" cy="-30" r="3" fill="#fff"/><circle cx="9" cy="-27" r="3" fill="#fff"/>'
MEKTUP = '<g transform="translate(0 24) rotate(-5 0 -88)"><rect x="-48" y="-120" width="96" height="62" rx="6" fill="#fff" stroke="#b9c3d2" stroke-width="3"/><path d="M-46 -117L0 -82L46 -117" fill="none" stroke="#b9c3d2" stroke-width="3"/><path d="M0 -68C-22 -82 -12 -98 0 -88C12 -98 22 -82 0 -68Z" fill="#e8364f"/></g>'
LAPTOP = '<path d="M-58 -70Q-58 -76 -52 -76H52Q58 -76 58 -70V-6H-58Z" fill="#c3cad6"/><path d="M-70 -7H70L64 0H-64Z" fill="#8e98a9"/><path d="M0 -30C-15 -40 -8 -51 0 -44C8 -51 15 -40 0 -30Z" fill="#fff"/>'
YUMAK = '<path d="M-70 -4Q-30 -10 10 -3T84 -6" fill="none" stroke="#fb7185" stroke-width="4" stroke-linecap="round"/><circle cx="-74" cy="-25" r="25" fill="#fb7185"/><path d="M-96 -32q22 14 42 0M-92 -14q20 -20 36 -22M-80 -49q-4 24 10 46" stroke="#be123c" stroke-width="3" fill="none"/>'
SUPURGE = '<path d="M-68 -2V-14Q-68 -28 0 -28Q68 -28 68 -14V-2Z" fill="#1f2937"/><path d="M-68 -13H68" stroke="#64748b" stroke-width="3"/><circle cy="-20" r="4.5" fill="#34d399"/>'
HALTER = '<g transform="translate(-108 -122) rotate(-10)"><path d="M-40 0H40" stroke="#94a3b8" stroke-width="8"/><path d="M-36 -21V21M36 -21V21" stroke="#e11d48" stroke-width="13" stroke-linecap="round"/><path d="M-50 -13V13M50 -13V13" stroke="#9f1239" stroke-width="9" stroke-linecap="round"/></g>'
MINDER = '<ellipse cy="-9" rx="104" ry="15" fill="{}"/><ellipse cy="-13" rx="96" ry="10" fill="{}"/>'


def sahneler(kim):
    """ad: (arkadaki, kedi pozu, kedinin tabanı, öndeki, giysi, seçenekler)"""
    ters = {"ters": 1} if kim == "luna" else {}
    minder = MINDER.format("#b5475a", "#cf6476") if kim == "luna" else MINDER.format("#2f5b99", "#4b7dc2")
    s = {
        "otur": ("", "otur", 0, "", "", {}),
        "kivrik": ("", "kivrik", 0, "", "", {"uyku": 1}),
        "minder": (minder, "kivrik", -12, "", "", {"uyku": 1}),
        "tostum": ("", "tostum", 0, "", "", {}),
        "arka": ("", "arka", 0, "", "", {}),
        "kos": ("", "kos", 0, "", "", ters),
        "kutu": (KUTU_ARKA, "bakan", -72, KUTU, "", {}),
        "kase": ("", "otur", 0, KASE, "", {}),
        "laptop": ("", "otur", 0, LAPTOP, "", {}),
        "gozluk": ("", "otur", 0, "", "gozluk", {}),
        "atki": ("", "otur", 0, "", "atki", {}),
        "pati": ("", "pati", 0, "", "", {} if kim == "luna" else {"ters": 1}),
    }
    if kim == "luna":
        s.update({"mektup": ("", "otur", 0, MEKTUP, "", {}), "yumak": (YUMAK, "pati", 0, "", "", {})})
    else:
        s.update({"halter": ("", "pati", 0, HALTER, "", {}), "supurge": ("", "otur", -22, SUPURGE, "", {})})
    return s


class Sessiz(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Sessiz, directory=str(KOK)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    adres = f"http://127.0.0.1:{srv.server_address[1]}/pencere-bos.html"
    oran = {}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get("KALITE_CHROME") or None)
        g = b.new_page(viewport={"width": 640, "height": 440})
        g.route("**/pencere-bos.html", lambda r: r.fulfill(content_type="text/html", body="<!doctype html><style>*{margin:0}body{background:none}.yu-kirp{display:none}svg{display:block}</style>"))
        g.goto(adres)
        for kim in ("ra", "luna"):
            for ad, (arka, poz, taban, on, giysi, secenek) in sahneler(kim).items():
                g.evaluate(
                    """async ([arka, poz, taban, on, giysi, secenek]) => {
                      const m = await import("/js/ev-cizim.js"), { KEDI_POZ } = await import("/js/kedi-poz.js");
                      m.kediGiydir(giysi);
                      document.body.innerHTML = `<svg width="640" height="440" viewBox="-200 -270 400 275">${arka}${m.kedi(poz, 0, taban, KEDI_POZ[poz].h, secenek)}${on}</svg>`;
                      await Promise.all([...document.querySelectorAll("image")].map(i => { const r = new Image(); r.src = i.getAttribute("href"); return r.decode(); }));
                    }""",
                    [arka, f"{kim}-{poz}", taban, on, giysi, secenek],
                )
                g.wait_for_timeout(120)
                r = Image.open(io.BytesIO(g.screenshot(omit_background=True))).convert("RGBA")
                x0, y0, x1, _ = r.getbbox()
                r = r.crop((x0, y0, x1, 432))
                yol = KOK / "kedi" / f"pencere-{'ra2' if kim == 'ra' else kim}-{ad}.png"
                r.quantize(160, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(yol, optimize=True)
                oran[f"{kim}-{ad}"] = round(r.height / 360, 2)
        b.close()
    print(json.dumps(oran))


if __name__ == "__main__":
    main()
