#!/usr/bin/env python3
"""Güncelleyicinin yama koruması: eski koddan üretilen yama başkasının işini silemez. İnternet gerektirmez."""
import hashlib
import os
import sys
import tempfile
import types

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import arslanlife_guncelle as g

ESKI = 'import "./a.js?v=1.0.0";\nconst renk = "mavi";\n'
YENI = 'import "./a.js?v=1.0.1";\nconst renk = "mavi";\nconst claude = true;\n'


class SahteAg:
    """'aaaaaaa' eski commit, 'bbbbbbb' güncel main."""
    def __init__(self, simdi):
        self.agaclar = {"aaaaaaa": ESKI, "bbbbbbb": simdi}

    def istek(self, yontem, yol, **kw):
        son = yol.split("/")[-1].split("?")[0]
        if "/git/ref/" in yol:
            return {"object": {"sha": "bbbbbbb"}}
        if "/git/commits/" in yol:
            return {"tree": {"sha": son}}
        if "/git/trees/" in yol:
            return {"tree": [{"path": "js/x.js", "type": "blob", "mode": "100644", "sha": g.blob_sha(self.agaclar[son].encode())}]}
        if "/git/blobs/" in yol:
            return next(m.encode() for m in self.agaclar.values() if g.blob_sha(m.encode()) == son)
        return {"sha": son}


def uygula(yama, klasordeki=YENI, simdi=YENI):
    """(durdu mu, dosyanın son hâli)"""
    with tempfile.TemporaryDirectory() as k:
        os.makedirs(os.path.join(k, "js"))
        yol = os.path.join(k, "js", "x.js")
        with open(yol, "w", encoding="utf-8", newline="\n") as f:
            f.write(klasordeki)
        g.taban_yaz(k, "bbbbbbb", {"js/x.js": {"sha": g.blob_sha(klasordeki.encode())}})
        with open(os.path.join(k, "yama.txt"), "w", encoding="utf-8") as f:
            f.write(yama)
        durdu = False
        try:
            g.komut_uygula(SahteAg(simdi), k, types.SimpleNamespace(dosya=["yama.txt"]))
        except g.Hata as e:
            durdu = True
            print("DURDU:", e)
        with open(yol, encoding="utf-8") as f:
            return durdu, f.read()


def degistir(eski, yeni):
    return f"<<<DEGISTIR js/x.js>>>\n<<<ESKI>>>\n{eski}<<<YENI>>>\n{yeni}<<<SON>>>\n"


TAM = '<<<DOSYA js/x.js>>>\nimport "./a.js?v=1.0.0";\nconst renk = "kirmizi";\n<<<SON>>>\n'

# Eski koddan üretilmiş tam dosya: TABAN yoksa da, eskiyse de reddedilir
assert uygula(TAM) == (True, YENI)
assert uygula("<<<TABAN aaaaaaa>>>\n" + TAM) == (True, YENI)
assert uygula("<<<TABAN bbbbbbb>>>\n" + TAM)[0] is False
# Arada yalnız sürüm etiketi değiştiyse tam dosya kabul edilir
etiket = ESKI.replace("1.0.0", "1.0.1")
assert uygula("<<<TABAN aaaaaaa>>>\n" + TAM, etiket, etiket)[0] is False
# Parça değiştirme, eski sürüm etiketiyle bile yeni satırları korur
durdu, son = uygula(degistir('import "./a.js?v=1.0.0";\nconst renk = "mavi";\n', 'import "./a.js?v=1.0.0";\nconst renk = "kirmizi";\n'))
assert not durdu and 'claude = true' in son and 'kirmizi' in son
# Uymayan parça ya da yarım yama: hiçbir şey yazılmaz
iyi = degistir('const renk = "mavi";\n', 'const renk = "kirmizi";\n')
assert uygula(iyi + degistir("yok böyle satır\n", "x\n")) == (True, YENI)
assert uygula(iyi + "<<<DOSYA js/y.js>>>\nyarım kaldı") == (True, YENI)
assert uygula("<<<TABAN aaaaaaa>>>\n<<<SIL js/x.js>>>\n") == (True, YENI)
print("Yama testi: tamam")
