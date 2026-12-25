"""Aynı olayı anlatan haberleri bir araya getirir ve her olaya günler boyu değişmeyen bir kimlik verir.

Kelime benzerliği (fetch_feed.kumele) başlıkları farklı yazılmış haberleri kaçırıyor, benzer kalıplı ayrı haberleri de karıştırıyor.
Burada Gemini önce adayları bulur, sonra her aday çifti ayrıca denetler.
Kartın `olay` alanı olayın kimliği, `uyeler` ise o olayı yazan haberlerin kimlikleridir. Telefon görülen olayı bir daha göstermez.
"""
import re
import time

import gemini_sor

GUN = 86400000
OMUR = 8 * GUN
EN_COK = 320
EN_COK_CIFT = 140
GENEL = {"türki", "haber", "yılın", "açıkl", "sonra", "yılba", "dünya", "nedir", "neden", "nasıl", "devam", "karşı", "büyük"}


def _kok(metin):
    metin = str(metin or "").replace("İ", "i").replace("I", "ı").lower()
    return {w[:5] for w in re.findall(r"[a-zçğıöşü0-9]{3,}", metin)} - GENEL


def _satir(o):
    return f"{o['title']} ({o['desc'][:130]})" if o.get("desc") else o["title"]


def _adaylar(birimler, yeni_bas, anahtar):
    """Aynı olayı anlatıyor olabilecek sıra grupları. Yalnız adaydır, _denetle ayrıca sorar."""
    istem = (
        "Aşağıda numaralı haber başlıkları var. AYNI OLAYI anlatan başlıkları bul. Okur bir olayı yalnız bir kez görmek istiyor.\n"
        "Aynı olay: aynı gelişmenin başka kaynakta, başka sözcüklerle ya da İngilizce yazılmış hali; o gelişmenin görüntüleri, tepkileri, yorumları.\n"
        f"Her grup için önce olayı 3-6 sözcükle yaz (olay), sonra numaraları (n). En çok 40 grup yaz. Her grupta en az iki numara ve {yeni_bas} ya da daha büyük en az bir numara olsun.\n"
        'SADECE JSON: {"l":[{"olay":"KAAN\'ın ilk uçuşu","n":[3,41]}]}\n\n' + "\n".join(f"{i}. {b['title']}" for i, b in enumerate(birimler))
    )
    r = gemini_sor.sor(istem, anahtar, {"temperature": 0.1, "maxOutputTokens": 6000}, zaman_asimi=90)
    l = r.get("l") if isinstance(r, dict) else r
    return [[i for i in x["n"] if isinstance(i, int) and 0 <= i < len(birimler)] for x in l if isinstance(x, dict) and isinstance(x.get("n"), list)] if isinstance(l, list) else []


def _sozcukten(birimler, yeni_bas):
    """Az geçen ortak sözcüklere göre aday çiftler; Gemini adayları kaçırsa da KAAN gibi özel adlar burada yakalanır."""
    baslik = [_kok(b["title"]) for b in birimler]
    tum = [k | _kok(b.get("desc", "")[:260]) for k, b in zip(baslik, birimler)]
    gecen = {}
    for k in tum:
        for w in k:
            gecen[w] = gecen.get(w, 0) + 1
    cift = []
    for j in range(yeni_bas, len(birimler)):
        for i in range(j):
            ad = [w for w in baslik[i] & baslik[j] if gecen[w] <= 8]
            ortak = [w for w in tum[i] & tum[j] if gecen[w] <= 14]
            if len(ad) >= 2 or (ad and len(ortak) >= 3):
                cift.append((sum(1 / gecen[w] for w in ortak), i, j))
    return [(i, j) for _, i, j in sorted(cift, reverse=True)]


def _denetle(ciftler, birimler, anahtar):
    """Her çift ayrı ayrı sorulur. {çift: aynı mı} döndürür; cevabı gelmeyen çift sözlükte olmaz."""
    sonuc = {}
    for b in range(0, len(ciftler), 35):
        dilim = ciftler[b : b + 35]
        istem = (
            "Aşağıda haber çiftleri var. Her çift için A ile B AYNI OLAYI mı anlatıyor karar ver. Okur aynı olayı ikinci kez görmek istemiyor ama ayrı bir haberi de kaçırmamalı.\n"
            "Aynı: aynı kişi, yer ya da kurumun AYNI gelişmesi; o gelişmenin görüntüleri, tepkileri, yorumları, güncellenen sayıları. "
            "Örnek: 'KAAN ilk uçuşunu yaptı' ile 'KAAN'ın yeni görüntüleri paylaşıldı' aynıdır; 'Şehirde patlama' ile 'Bakanlık patlamayı kınadı' aynıdır.\n"
            "Ayrı: yalnız ülkesi, kurumu, türü ya da konusu ortak olanlar (aynı ülkede bir kutlama ile bir patlama, iki ayrı şirketin yatırım alması, "
            "aynı ülkede siyaset haberi ile iş kazası); aynı davada ya da süreçte yeni bir karar veya sonuç. Emin değilsen ayrı.\n"
            "Her çift için önce iki olayı kısaca yaz (a, b; en çok 6 sözcük), sonra ayni: 1 ya da 0. Hiçbir çifti atlama.\n"
            'SADECE JSON: {"l":[{"c":0,"a":"...","b":"...","ayni":0}]}\n\n'
            + "\n".join(f"{k}. A: {_satir(birimler[i])}\n   B: {_satir(birimler[j])}" for k, (i, j) in enumerate(dilim))
        )
        r = gemini_sor.sor(istem, anahtar, {"temperature": 0, "maxOutputTokens": 8000}, zaman_asimi=90, guclu=True)
        for x in (r.get("l") if isinstance(r, dict) else r) or []:
            if isinstance(x, dict) and isinstance(x.get("c"), int) and 0 <= x["c"] < len(dilim) and "ayni" in x:
                sonuc[dilim[x["c"]]] = x["ayni"] in (1, True, "1")
    return sonuc


def _benzer(a, b):
    x, y = _kok(a["title"]), _kok(b["title"])
    return len(x & y) >= 3 and len(x & y) / max(1, min(len(x), len(y))) >= 0.5


def _bilesenler(n, baglar):
    ust = list(range(n))

    def bul(i):
        while ust[i] != i:
            i = ust[i]
        return i

    for g in baglar:
        for a in g[1:]:
            x, y = bul(a), bul(g[0])
            ust[max(x, y)] = min(x, y)
    l = {}
    for i in range(n):
        l.setdefault(bul(i), []).append(i)
    return list(l.values())


def olaylari_topla(haberler, kumeler, hafiza, anahtar):
    """(olaylar, yeni hafıza) döndürür; olay: {"id", "uyeler": [haber sıraları], "u": [haber kimlikleri]}.

    kumeler: kelime benzerliğinin bulduğu gruplar. hafiza: [{"id", "t": başlık, "ts", "u": [haber kimlikleri]}]
    """
    simdi = int(time.time() * 1000)
    hafiza = [dict(o) for o in hafiza if isinstance(o, dict) and o.get("id") and o.get("t") and simdi - o.get("ts", 0) < OMUR]
    yer = {u: i for i, o in enumerate(hafiza) for u in o.get("u", [])}
    # Birim: bilinen bir olay ya da henüz olayı bilinmeyen tek haber.
    yeniler = [i for i, h in enumerate(haberler) if h["id"] not in yer]
    birimler = [{"title": o["t"]} for o in hafiza] + [haberler[i] for i in yeniler]
    n, birim = len(hafiza), {i: yer[h["id"]] for i, h in enumerate(haberler) if h["id"] in yer}
    birim.update({i: n + s for s, i in enumerate(yeniler)})
    bag = [[birim[i] for i in k] for k in kumeler if len(k) > 1]
    if anahtar and yeniler:
        gemini = [g for g in _adaylar(birimler, n, anahtar) if 1 < len(g) <= 8]
        ciftler = [(min(a, b), max(a, b)) for g in bag + gemini for x, a in enumerate(g) for b in g[x + 1 :] if a != b]
        ciftler = [c for c in dict.fromkeys(ciftler + _sozcukten(birimler, n)) if c[1] >= n][:EN_COK_CIFT]
        karar = _denetle(ciftler, birimler, anahtar)
        # Denetim cevabı gelmeyen çift yalnız başlıkları belirgin benziyorsa birleşir.
        bag = [list(c) for c in ciftler if karar.get(c, _benzer(birimler[c[0]], birimler[c[1]]))]
        print(f"Olay eşleme: Gemini {len(gemini)} aday, {len(ciftler)} çiftin {len(karar)} tanesi denetlendi, {len(bag)} çift aynı.")
    cikan, kalan = [], []
    for g in _bilesenler(len(birimler), [b for b in bag if len(b) > 1]):
        eski, uyeler = [hafiza[i] for i in g if i < n], sorted(i for i, b in birim.items() if b in g)
        if not uyeler:
            kalan += eski
            continue
        ilk = haberler[uyeler[0]]
        o = eski[0] if eski else {"id": "olay-" + ilk["id"].replace("news-", ""), "t": ilk["title"][:110]}
        o["ts"], o["u"] = simdi, list(dict.fromkeys([u for e in eski for u in e.get("u", [])] + [haberler[i]["id"] for i in uyeler]))[-24:]
        kalan.append(o)
        cikan.append({"id": o["id"], "uyeler": uyeler, "u": o["u"]})
    return cikan, sorted(kalan, key=lambda o: -o["ts"])[:EN_COK]
