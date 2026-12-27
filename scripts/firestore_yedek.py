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


def _deger(v):
    """Ham REST değerinin (bayt, yaprak sayısı, dizin baytı) tahmini: https://firebase.google.com/docs/firestore/storage-size"""
    if "mapValue" in v:
        l = [(len(k.encode()) + 1, _deger(x)) for k, x in (v["mapValue"].get("fields") or {}).items()]
        return sum(a + b[0] for a, b in l), sum(b[1] for _, b in l), sum(b[2] for _, b in l)
    if "arrayValue" in v:
        l = [_deger(x) for x in v["arrayValue"].get("values") or []]
        return tuple(sum(x[i] for x in l) for i in range(3))
    n = len(v["stringValue"].encode()) + 1 if "stringValue" in v else len(v["bytesValue"]) * 3 // 4 if "bytesValue" in v else 1 if "booleanValue" in v or "nullValue" in v else 8
    return n, 1, min(n, 1500)


def belge_boyu(belge):
    """Belgenin ve kendiliğinden tutulan dizinlerinin yaklaşık boyu."""
    ad = len(belge["name"].split("/documents/", 1)[1].encode()) + 16
    n, yaprak, dizin = _deger({"mapValue": {"fields": belge.get("fields") or {}}})
    return ad + n + 32 + 2 * (dizin + yaprak * (ad + 32))


def doluluk(dugum, out=None):
    """Bütün belgelerin boyu, türe göre: foto, ses, kayit."""
    out = out if out is not None else {"foto": 0, "ses": 0, "kayit": 0}
    if dugum["belge"]:
        kimlik = dugum["yol"].rsplit("/", 1)[1]
        out["ses" if kimlik.startswith("ses_") else "foto" if kimlik.startswith(("foto_", "bitki_", "bob_", "burun_")) else "kayit"] += belge_boyu(dugum["belge"])
    for l in dugum["koleksiyonlar"].values():
        for b in l:
            doluluk(b, out)
    return out


def doluluk_yaz(oda, agac):
    """Ayarlar ekranındaki doluluk satırı (js/ayarlar.js). Yedek zaten her belgeyi okuduğu için ek okuma harcamaz."""
    yol, tur = f"rooms/{oda}/radar/doluluk", doluluk(agac)
    bugun, top = datetime.date.today().isoformat(), sum(tur.values())
    gunler = [g for g in fe.belge_coz(fe.belge_oku(yol)).get("gunler") or [] if g["g"] != bugun][-59:]
    fe.belge_yaz(yol, {"bayt": top, "tur": tur, "belge": say(agac), "t": int(datetime.datetime.now().timestamp() * 1000), "gunler": gunler + [{"g": bugun, "b": top}]})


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
    try:
        doluluk_yaz(oda, agac)
    except Exception as e:
        print(f"::warning::Doluluk yazılamadı: {type(e).__name__}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
