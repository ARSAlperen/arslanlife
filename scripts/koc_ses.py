#!/usr/bin/env python3
"""Koç Jr'ın sık cümlelerini gerçekçi erkek sesiyle (Gemini TTS, Charon) bir kez kaydeder.

GitHub Actions çalıştırır (koc-ses.yml). Ücretsiz kota az olduğu için bir istekte birçok cümle
okutulur ve kayıt sessizliklerden bölünür; parça sayısı ya da süresi tutmazsa o grup atılır.
Eksikler sonraki gün tamamlanır. Kişiye ait hiçbir veri gönderilmez.
"""
import array
import base64
import hashlib
import io
import json
import os
import re
import subprocess
import sys
import time
import unicodedata
import urllib.error
import urllib.request
import wave

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KLASOR = os.path.join(KOK, "ses", "koc")
LISTE = os.path.join(KLASOR, "liste.json")
MODELLER = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts",
            "gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"]
SES = "Charon"
GRUP = 12
HIZ = 24000


def anahtar(metin):
    """js/koc-ses.js içindeki sesAnahtari() ile aynı olmalı."""
    harf = "".join(c if unicodedata.category(c)[0] in "LN" else " " for c in metin.lower())
    return " ".join(harf.split())


def oku(rel):
    with open(os.path.join(KOK, rel), encoding="utf-8") as f:
        return f.read()


def hareketler():
    adlar = []
    for kaynak in (oku("js/antrenor.js"), oku("js/tum-vucut.js")):
        adlar += re.findall(r'\bname:\s*"([^"]+)"', kaynak)
        adlar += re.findall(r'\bh\("t_[a-z_]+",\s*"([^"]+)"', kaynak)
        for grup in re.findall(r'(?:alts:\s*|\d,\s*)\[("[^\]]+")\]', kaynak):
            adlar += re.findall(r'"([^"]+)"', grup)
    return list(dict.fromkeys(adlar))


def soguma():
    """js/koc-2.js içindeki soğuma hareketleri: (ad, anlatım)."""
    return re.findall(r'ad:\s*"([^"]+)",\s*sure:\s*\d+,\s*talimat:\s*"([^"]+)"', oku("js/koc-2.js"))


def cumleler():
    """(anahtarı belirleyen metin, okunacak metin) çiftleri; en sık duyulanlar önce."""
    koc = oku("js/koc.js")
    durt = re.search(r"const DURT = \[(.*?)\n\];", koc, re.S).group(1)
    sabit = [
        "Hadi bakalım, sağlam bir antrenman çıkaralım. Ben yanındayım.",
        "Sesli koç açık, tempo sende.",
        "Son 10 saniye, yerini al.",
        "Süre doldu, hadi bakalım.",
        "Temiz set.", "Hedefi geçtin.", "Olur öyle.", "Son setti, bitirdin!",
        "Sırada süperset, ikisi ekranda.",
        "Dinlenmen kısa kaldı, bu sefer süreyi doldur.",
        "Tekrarı yaz, sıradaki setin kg'ını söyleyeyim.",
        "Yorgunluk normal, tekrar düşebilir. Biraz uzun dinlen.",
        "Antrenman bitti, eline sağlık! Raporun ve sana özel soğuma planın ekranda, hazırsan soğumaya başlayalım.",
        "hedefi geçtin.", "hedefin altında kaldın.", "aynı ağırlık ile devam.",
    ]
    sabit += re.findall(r'"([^"]{12,})"', durt)
    sabit += [f"Sırada tur {n}, yine ikisi arka arkaya." for n in range(2, 6)]
    for alt, ust in ((6, 8), (6, 10), (8, 10), (8, 12), (10, 12), (10, 15), (12, 15), (15, 20)):
        sabit.append(f"{alt} ila {ust} tekrar.")
    ciftler = [(s, s) for s in sabit]
    kilolar = [x / 2 for x in range(5, 41, 5)] + list(range(1, 31)) + [x / 2 for x in range(65, 241, 5)]
    for kg in sorted(set(float(k) for k in kilolar)):
        tam, yarim = int(kg), kg != int(kg)
        yazi = f"{tam}.5" if yarim else str(tam)
        soz = f"{tam} buçuk" if yarim else str(tam)
        ciftler.append((f"{soz} kilo,", f"{soz} kilo."))
        ciftler.append((f"{yazi} kg ile devam.", f"{soz} kilo ile devam."))
        ciftler.append((f"Sıradaki set {yazi} kg,", f"Sıradaki set {soz} kilo."))
    # Soğuma adımları uzun cümle: canlı ses 6 saniyede yetişmiyor.
    for s in ("Soğumaya başlıyoruz.", "Sıradaki hareket:", "Son 5 saniye, derin bir nefes ver.",
              "Soğuma bitti, harika iş çıkardın.", "Bol su iç ve güzel dinlen."):
        ciftler.append((s, s))
    ciftler += [(f"{sn} saniye.", f"{sn} saniye.") for sn in range(40, 80, 5)]
    for ad, talimat in soguma():
        ciftler.append((f"{ad}.", f"{ad.replace('/', ' ')}."))
        for cumle in re.split(r"(?<=[.!?])\s+", talimat):
            ciftler.append((cumle, re.sub(r"\bsn\b", "saniye", cumle)))
    for ad in hareketler():
        okunus = re.sub(r"\([^)]*\)", "", ad).split(" / ")[0].strip()
        ciftler.append((f"{ad} seni bekliyor.", f"{okunus} seni bekliyor."))
        ciftler.append((f"Sırada {ad}.", f"Sırada {okunus}."))
    tekil = {}
    for metin, soz in ciftler:
        tekil.setdefault(anahtar(metin), soz)
    return tekil


def bol(pcm, beklenen):
    """16 bit mono PCM'i uzun sessizliklerden böler; olmuyorsa None."""
    ornek = array.array("h", pcm)
    pencere = HIZ // 100
    sesli = [max(map(abs, ornek[i:i + pencere]), default=0) > 500 for i in range(0, len(ornek), pencere)]
    for bosluk in (90, 75, 60, 120):  # yüzde bir saniye
        parcalar, bas, son = [], None, 0
        for i, v in enumerate(sesli):
            if not v:
                continue
            if bas is None:
                bas = i
            elif i - son > bosluk:
                parcalar.append((bas, son))
                bas = i
            son = i
        if bas is not None:
            parcalar.append((bas, son))
        if len(parcalar) == len(beklenen):
            sureler = [(s - b + 1) / 100 for b, s in parcalar]
            if all(0.03 * len(m) <= t <= 0.16 * len(m) + 1.5 for t, m in zip(sureler, beklenen)):
                return [ornek[max(0, b - 5) * pencere:(s + 12) * pencere].tobytes() for b, s in parcalar]
    return None


def seslendir(model, key, metinler):
    istem = "\n[long pause]\n".join(metinler)
    govde = {"contents": [{"parts": [{"text": istem}]}], "generationConfig": {
        "responseModalities": ["AUDIO"],
        "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": SES}}}}}
    istek = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        data=json.dumps(govde).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": key})
    with urllib.request.urlopen(istek, timeout=180) as r:
        veri = json.load(r)
    ses = base64.b64decode(veri["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])
    if ses[:4] == b"RIFF":
        with wave.open(io.BytesIO(ses)) as w:
            if (w.getframerate(), w.getnchannels(), w.getsampwidth()) != (HIZ, 1, 2):
                raise ValueError("beklenmeyen ses biçimi")
            ses = w.readframes(w.getnframes())
    return ses


def yaz(pcm, ad):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(HIZ), "-ac", "1", "-i", "-",
                    "-b:a", "48k", os.path.join(KLASOR, ad)], input=pcm, check=True)


def main():
    os.makedirs(KLASOR, exist_ok=True)
    try:
        with open(LISTE, encoding="utf-8") as f:
            liste = json.load(f)
    except (OSError, ValueError):
        liste = {}
    hepsi = cumleler()
    eksik = [k for k in hepsi if k not in liste]
    print(f"{len(hepsi)} cümlenin {len(eksik)} tanesi eksik")
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not eksik:
        return 0
    if not key:
        print("GEMINI_API_KEY yok")
        return 1
    modeller, boy, hata = list(MODELLER), GRUP, 0
    while eksik and modeller and hata < 8:
        grup = eksik[:boy]
        metinler = [hepsi[k] for k in grup]
        try:
            parcalar = bol(seslendir(modeller[0], key, metinler), metinler)
        except urllib.error.HTTPError as e:
            mesaj = e.read().decode("utf-8", "replace")
            print(f"{modeller[0]}: HTTP {e.code}")
            if e.code != 429 or re.search(r"PerDay|limit:\s*0", mesaj):
                modeller.pop(0)
            else:
                hata += 1
                time.sleep(65)
            continue
        except Exception as e:  # ağ ya da beklenmeyen cevap
            print(f"{modeller[0]}: {type(e).__name__}")
            hata += 1
            time.sleep(20)
            continue
        if parcalar is None:
            print(f"{len(grup)} cümlelik kayıt bölünemedi")
            hata += 1
            boy = max(1, boy // 2)
        else:
            for k, pcm in zip(grup, parcalar):
                ad = hashlib.sha1(k.encode()).hexdigest()[:12] + ".mp3"
                yaz(pcm, ad)
                liste[k] = ad
            with open(LISTE, "w", encoding="utf-8") as f:
                json.dump(liste, f, ensure_ascii=False, separators=(",", ":"))
            eksik, hata, boy = eksik[len(grup):], 0, GRUP
            print(f"{len(liste)} hazır, {len(eksik)} kaldı")
        time.sleep(22)  # dakika sınırı
    return 0 if liste else 1


if __name__ == "__main__":
    sys.exit(main())
