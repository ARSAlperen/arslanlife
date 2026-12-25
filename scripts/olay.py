"""Aynı olayı anlatan haberleri bir araya getirir ve her olaya günler boyu değişmeyen bir kimlik verir.

Kelime benzerliği (fetch_feed.kumele) başlıkları farklı yazılmış haberleri kaçırıyor, benzer kalıplı ayrı haberleri de karıştırıyor.
Burada Gemini önce adayları bulur, sonra her aday grubu ayrıca denetler.
Kartın `olay` alanı olayın kimliği, `uyeler` ise o olayı yazan haberlerin kimlikleridir. Telefon görülen olayı bir daha göstermez.
"""
import re
import time

import gemini_sor

GUN = 86400000
OMUR = 8 * GUN
EN_COK = 320
GENEL = {"türki", "haber", "yılın", "açıkl", "sonra", "yılba", "dünya", "nedir", "neden", "nasıl", "devam", "karşı", "büyük"}


def _kok(metin):
    metin = str(metin or "").replace("İ", "i").replace("I", "ı").lower()
    return {w[:5] for w in re.findall(r"[a-zçğıöşü0-9]{3,}", metin)} - GENEL


def _satir(o):
    return f"{o['title']} ({o['desc'][:130]})" if o.get("desc") else o["title"]


def _adaylar(birimler, yeni_bas, anahtar):
    """Aynı olayı anlatıyor olabilecek sıra grupları. Yalnız adaydır, _ayir ayrıca denetler."""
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
    # Güçlü çiftten başlanır; grup on haberi geçmesin ki denetim her birine bakabilsin.
    grup = {i: [i] for i in range(len(birimler))}
    for _, i, j in sorted(cift, reverse=True):
        if grup[i] is not grup[j] and len(grup[i]) + len(grup[j]) <= 10:
            yeni = grup[i] + grup[j]
            for x in yeni:
                grup[x] = yeni
    return list({id(g): g for g in grup.values() if len(g) > 1}.values())


def _ayir(gruplar, birimler, anahtar):
    """Aday grupları içlerindeki haberlere tek tek bakarak böler. Cevap gelmeyen grup None döner."""
    sonuc = [None] * len(gruplar)
    for b in range(0, len(gruplar), 12):
        dilim = gruplar[b : b + 12]
        istem = (
            "Her grupta aynı olayı anlattığı SANILAN haberler var; bazıları yanlış eşleşti. Her grubu gerçekten aynı olayı anlatanlara böl.\n"
            "Aynı olay: aynı kişi, yer ya da kurumun AYNI gelişmesi; o gelişmenin görüntüleri, tepkileri, yorumları, güncellenen sayıları. "
            "'KAAN ilk uçuşunu yaptı' ile 'KAAN'ın yeni görüntüleri paylaşıldı' aynı olaydır.\n"
            "Ayrı olay: yalnız türü ya da konusu benzeyen haberler (iki ayrı şirketin yatırım alması, iki ayrı ülkeye siber saldırı, iki ayrı kurumun cezaları), "
            "aynı davada ya da süreçte yeni bir karar veya sonuç. Emin değilsen ayır.\n"
            "k: grup numarası. g: harflerin bölünmüş hali; gruptaki her harf tam bir kez geçsin, tek kalan da kendi listesinde olsun.\n"
            'SADECE JSON: {"l":[{"k":0,"g":[["a","b"],["c"]]}]}\n\n'
            + "\n\n".join(f"GRUP {k}\n" + "\n".join(f"{chr(97 + j)}) {_satir(birimler[i])}" for j, i in enumerate(g)) for k, g in enumerate(dilim))
        )
        r = gemini_sor.sor(istem, anahtar, {"temperature": 0, "maxOutputTokens": 4000}, zaman_asimi=90)
        for x in (r.get("l") if isinstance(r, dict) else r) or []:
            if not (isinstance(x, dict) and isinstance(x.get("k"), int) and 0 <= x["k"] < len(dilim) and isinstance(x.get("g"), list)):
                continue
            g, harf = dilim[x["k"]], [[h for h in y if isinstance(h, str) and len(h) == 1] for y in x["g"] if isinstance(y, list)]
            parca = [[ord(h) - 97 for h in y if 0 <= ord(h) - 97 < len(g)] for y in harf]
            if sorted(i for y in parca for i in y) == list(range(len(g))):  # eksik ya da iki kez yazılmış cevap alınmaz
                sonuc[b + x["k"]] = [[g[i] for i in y] for y in parca]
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
        gemini = [g for g in _adaylar(birimler, n, anahtar) if len(g) > 1]
        aday = [g[:20] for g in _bilesenler(len(birimler), bag + gemini + _sozcukten(birimler, n)) if len(g) > 1 and max(g) >= n]
        bag = []
        for g, parca in zip(aday, _ayir(aday, birimler, anahtar)):
            # Denetim cevabı gelmediyse yalnız başlığı belirgin benzeyenler birleşir.
            bag += parca if parca is not None else [[a, b] for a in g for b in g if a < b and _benzer(birimler[a], birimler[b])]
        print(f"Olay eşleme: Gemini {len(gemini)} aday, denetlenen {len(aday)} grup ({max(map(len, aday), default=0)} haberlik en büyüğü), kalan {sum(len(b) > 1 for b in bag)} birleşme.")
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
