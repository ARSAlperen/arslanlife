"""Aynı olayı anlatan haberleri tek kartta toplar ve her olaya günler boyu değişmeyen bir kimlik verir.

Kelime benzerliği (fetch_feed.kumele) başlıkları farklı yazılmış haberleri kaçırıyor; burada başlıkları Gemini eşler.
Kartın `olay` alanı olayın kimliği, `uyeler` ise o olayı yazan haberlerin kimlikleridir. Telefon görülen olayı bir daha göstermez.
"""
import json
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


def _tek_olay(satirlar, yeni_bas, anahtar):
    """satirlar: başlık listesi; yeni_bas: bu sıradan sonrakiler yeni haber. Aynı olayı anlatan sıra gruplarını döndürür."""
    istem = (
        "Aşağıda numaralı haber başlıkları var. AYNI OLAYI anlatan başlıkları grupla. Okur bir olayı yalnız bir kez görmek istiyor.\n"
        "Aynı olay: aynı gelişmenin başka kaynakta, başka sözcüklerle ya da İngilizce yazılmış hali; ayrıca o gelişmenin görüntüleri, "
        "tepkileri, yorumları, güncellenen sayıları. Örnek: 'KAAN ilk uçuşunu yaptı' ile 'KAAN'ın yeni görüntüleri paylaşıldı' aynı olaydır.\n"
        "Ayrı olay: yalnız konusu, ülkesi ya da kişisi ortak olan haberler; aynı davada ya da süreçte yeni bir karar veya sonuç. "
        "Örnek: Venezuela'daki iki farklı haber, iki ayrı şirketin yatırım haberi, enflasyon ile asgari ücret ayrı olaydır. Emin değilsen gruplama.\n"
        f"Her grupta en az iki numara ve {yeni_bas} ya da daha büyük en az bir numara olsun. Tek kalan başlığı yazma.\n"
        'SADECE JSON: {"g":[[3,41],[12,50,51]]}\n\n' + "\n".join(f"{i}. {b}" for i, b in enumerate(satirlar))
    )
    r = gemini_sor.sor(istem, anahtar, {"temperature": 0.1, "maxOutputTokens": 4000}, zaman_asimi=90)
    g = r.get("g") if isinstance(r, dict) else r
    return [[i for i in x if isinstance(i, int) and 0 <= i < len(satirlar)] for x in g if isinstance(x, list)] if isinstance(g, list) else []


def _birlestir(kartlar):
    """Bir olayın kartlarını tek karta indirir: en çok kaynağın yazdığı, eşitse en yeni kart kalır; ötekiler `parcalar` olur."""
    bas = max(kartlar, key=lambda c: (len(c["sources"]), c["publishedAt"]))
    if len(kartlar) == 1:
        return bas
    parca = []
    for c in [bas] + [c for c in kartlar if c is not bas]:
        parca += c["parcalar"] or [{"source": c["source"], "title": c["title"][:140], "ozet": c["summary"][:320], "url": c["url"], "img": c["image"], "publishedAt": c["publishedAt"]}]
    kaynak = list(dict.fromkeys(s for c in [bas] + kartlar for s in c["sources"]))
    return {**bas, "parcalar": parca[:8], "sources": kaynak, "sourceCount": len(kaynak), "image": bas["image"] or next((c["image"] for c in kartlar if c["image"]), ""),
            "publishedAt": max(c["publishedAt"] for c in kartlar), "uyeler": list(dict.fromkeys(u for c in kartlar for u in c["uyeler"]))}


def olaylari_topla(kartlar, hafiza, anahtar):
    """(birleşmiş kartlar, yeni hafıza) döndürür. hafiza: [{"id", "t": başlık, "ts", "u": [haber kimlikleri]}]"""
    simdi = int(time.time() * 1000)
    hafiza = [dict(o) for o in hafiza if isinstance(o, dict) and o.get("id") and simdi - o.get("ts", 0) < OMUR]
    uye = {u: i for i, o in enumerate(hafiza) for u in o.get("u", [])}
    # Düğümler: önce bilinen olaylar, sonra kartlar. Bilinen haber doğrudan eski olayına bağlanır.
    n, ust = len(hafiza), list(range(len(hafiza) + len(kartlar)))

    def bul(i):
        while ust[i] != i:
            i = ust[i]
        return i

    def bagla(a, b):
        a, b = bul(a), bul(b)
        if a != b:
            ust[max(a, b)] = min(a, b)

    yeniler = []
    for k, c in enumerate(kartlar):
        eski = [uye[u] for u in c["uyeler"] if u in uye]
        for o in eski:
            bagla(o, n + k)
        if not eski:
            yeniler.append(k)
    if anahtar and yeniler:
        metin = [f"{o['t']}" for o in hafiza] + [kartlar[k]["title"] for k in yeniler]
        dugum = list(range(n)) + [n + k for k in yeniler]
        kok = [_kok(o["t"]) for o in hafiza] + [_kok(f"{kartlar[k]['title']} {kartlar[k]['summary']}") for k in yeniler]
        yabanci = [bool(o.get("en")) for o in hafiza] + [kartlar[k].get("dil") == "en" for k in yeniler]
        for g in _tek_olay(metin, n, anahtar):
            for a in g[1:]:
                # Ortak tek sözcüğü bile olmayan eşleşme kabul edilmez; İngilizce başlıkta sözcük zaten tutmaz.
                es = next((b for b in g[: g.index(a)] if kok[a] & kok[b] or yabanci[a] != yabanci[b]), None)
                if es is not None and (dugum[a] >= n or dugum[es] >= n):
                    bagla(dugum[a], dugum[es])
    eskiler, yeni_olay, grup = hafiza, [], {}
    for k, c in enumerate(kartlar):
        grup.setdefault(bul(n + k), []).append(c)
    cikan = []
    for kok_i, uyeler in grup.items():
        c = _birlestir(uyeler)
        eski = [o for i, o in enumerate(eskiler) if bul(i) == kok_i]
        o = eski[0] if eski else {"id": "olay-" + c["id"].replace("news-", ""), "t": c["title"][:110], "u": [], **({"en": 1} if c.get("dil") == "en" else {})}
        if not eski:
            yeni_olay.append(o)
        o["ts"] = simdi
        o["u"] = list(dict.fromkeys([u for e in eski for u in e.get("u", [])] + c["uyeler"]))[-24:]
        cikan.append({**c, "olay": o["id"], "uyeler": o["u"]})
    kalan = sorted(yeni_olay + [o for i, o in enumerate(eskiler) if bul(i) == i], key=lambda o: -o["ts"])[:EN_COK]
    return sorted(cikan, key=lambda c: c["publishedAt"], reverse=True), kalan
