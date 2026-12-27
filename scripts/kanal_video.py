#!/usr/bin/env python3
"""Takip edilen YouTube kanallarının yeni uzun videoları: yapay zeka videoyu izler, vardığı sonucu ve odak noktalarını haber kartına çevirir.

Gemini YouTube adresini kendisi açar; ses her saniye, görüntü on saniyede bir okunur (bir saatlik video yaklaşık 115 bin birim, tek istek).
"""
import json
import re
import time
from datetime import datetime, timedelta, timezone
import xml.etree.ElementTree as ET

import foto
import gemini_sor

# (kanal adresi, görünen ad, Akış konusu, tür)
KANALLAR = [("EnisKirazogluvideolar", "Enis Kirazoğlu", "Oyun", "teknoloji")]
GUN = 8            # bu kadar günden eski video kart olmaz
EN_COK = 5         # bir taramada izlenen yeni video
GUNLUK = 15        # bir günde izlenen video
GUNLUK_SN = 7 * 3600  # Google ücretsiz hesapta günde 8 saat YouTube videosuna izin veriyor
SURE_SINIRI = 300  # taramanın bu işe ayırdığı saniye
DENEME = 4         # alınamayan video bu kadar taramada yeniden sorulur
ATOM = "{http://www.w3.org/2005/Atom}"


def saniye(s):
    """"12:05" ya da "1:02:05" -> saniye; okunmuyorsa None."""
    m = re.fullmatch(r"(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)", str(s or "").strip())
    return int(m[1] or 0) * 3600 + int(m[2]) * 60 + int(m[3]) if m else None


def zamanlar(satir):
    """Odak noktaları videodaki sırayla sorulur. Kendinden sonrakinden ileride kalan dakika yanlıştır; hangisinin yanlış olduğu bilinmediği için ikisi de silinir."""
    v = [(i, s["an"]) for i, s in enumerate(satir) if s.get("an") is not None]
    kotu = {k for (i, a), (j, b) in zip(v, v[1:]) if a > b for k in (i, j)}
    for i, s in enumerate(satir):
        if i in kotu or s.get("an") is None:
            s.pop("an", None)
    return satir


def aciklama_temizle(s):
    """Açıklamadan bölüm dakikaları kalır; bağlantı ve reklam satırı gider."""
    return "\n".join(x for x in str(s or "").splitlines() if x.strip() and not re.search(r"https?://|#\w+", x))[:1800]


def yeni_videolar(http_get, eski):
    kimlik = {c["kanal"]: c["kanalId"] for c in eski if c.get("kanalId")}
    out = []
    for adres, ad, konu, tur in KANALLAR:
        try:
            kid = kimlik.get(ad)
            if not kid:
                m = re.search(r'(?:"externalId":"|channel_id=|/channel/)(UC[\w-]{22})', http_get(f"https://www.youtube.com/@{adres}", timeout=15))
                kid = m[1] if m else None
            if not kid:
                raise ValueError("kanal kimliği bulunamadı")
            kok = ET.fromstring(http_get(f"https://www.youtube.com/feeds/videos.xml?playlist_id=UULF{kid[2:]}", timeout=15))
            for e in kok.findall(f"{ATOM}entry")[:4]:
                a = e.find(".//{http://search.yahoo.com/mrss/}description")
                out.append({"video": e.findtext("{http://www.youtube.com/xml/schemas/2015}videoId"), "ad": e.findtext(f"{ATOM}title") or "", "zaman": e.findtext(f"{ATOM}published") or "",
                            "aciklama": aciklama_temizle(a.text if a is not None else ""), "kanal": ad, "kanalId": kid, "konu": konu, "tur": tur})
        except Exception as e:
            print(f"[WARN] Kanal {ad}: {type(e).__name__} {e}")
    return [v for v in out if v["video"]]


def istem(v):
    return (
        f"{v['kanal']} kanalının \"{v['ad']}\" videosunu baştan sona izle ve dinle; izleyemeyen birine Türkçe anlat. Başlık abartılı olabilir, videoda gerçekten söyleneni yaz.\n"
        "- title: en fazla 90 karakter, videonun vardığı sonucu söyleyen sakin başlık; büyük harfle bağırma.\n"
        "- summary: 2-3 cümle, en fazla 320 karakter: asıl sonuç ve en önemli adlar.\n"
        "- deep: 3-5 paragraf: anlatılanın kendisi, gerekçeleri, sayılar, karşı görüşler. 'Videoda bahsediliyor' gibi boş cümle yazma.\n"
        "- liste: odak noktaları, videodaki sırayla, SONUNA KADAR: [{\"an\":\"dakika:saniye\",\"ad\":\"kısa ad\",\"not\":\"ne dediği ve neden, 1-2 cümle\",\"sira\":0}]. "
        "Sıralama videosunda sıralanan her şey ayrı satırdır ve sira videoda söylenen numaradır; başka videoda 5-12 madde yaz, sira 0 kalsın. Aynı şey iki satırda yazılmasın. Not, o dakikada söylenen sözün kendisidir: beğendi mi, neyi eleştirdi.\n"
        f"- Konuk ya da ekip varsa kimin söylediğini ayır: sıralama ve 'en iyi, en kötü' yalnız {v['kanal']} adlı kişinin kendi seçimidir; konukların ayrı seçimleri listeye girmez, deep içinde adlarıyla yazılır.\n"
        "- oyunlar: videonun asıl anlattığı oyunların özgün adları, en iyiden başlayarak en çok 12. - yapimlar: film ve diziler [{\"ad\":\"\",\"yil\":\"\",\"tip\":\"film|dizi\"}], en çok 12. Yoksa [].\n"
        "- tags: 2-4 kısa Türkçe etiket. - onem: 0-6, konuyla ilgilenen biri için değeri.\n"
        "Reklam ve sponsor bölümünü hiçbir alana yazma. Söylenmeyeni uydurma; emin olmadığın dakikayı boş bırak.\n"
        f"Kanalın yazdığı açıklama ve bölüm dakikaları (yalnız bilgi olarak kullan):\n{v['aciklama'] or 'yok'}\n"
        'SADECE JSON: {"sure":"videonun uzunluğu, saat:dakika:saniye","title":"","summary":"","deep":"","liste":[],"oyunlar":[],"yapimlar":[],"tags":[],"onem":0}'
    )


def karta(v, p, arac):
    satir = []
    for m in p.get("liste") or []:
        if isinstance(m, dict) and arac["duz"](m.get("ad")):
            satir.append({"ad": arac["duz"](m["ad"])[:110], "not": arac["duz"](m.get("not"))[:320], "an": saniye(m.get("an")), **({"sira": m["sira"]} if type(m.get("sira")) is int and 0 < m["sira"] < 1000 else {})})
    liste, sirali = arac["diz"](zamanlar(satir)[:50])
    oyunlar = arac["oyun"](p.get("oyunlar"))
    if sirali and v["konu"] == "Oyun":  # telefondaki oyun sayfası listenin başındakilerle açılır, sondakilerle değil
        oyunlar = arac["oyun"]([s["ad"] for s in liste])
    if not (p.get("title") and p.get("summary") and p.get("deep")) or len(liste) < 2:
        return None
    kapak, g, y = foto.sec([f"https://i.ytimg.com/vi/{v['video']}/{b}default.jpg" for b in ("maxres", "sd", "hq")])
    return {
        "id": f"news-yt-{v['video']}", "isNews": True, "category": v["tur"], "konu": v["konu"], "tags": [str(t).strip().lower() for t in (p.get("tags") or [])[:4] if str(t).strip()],
        "title": arac["duz"](p["title"])[:120], "highlights": [], "summary": arac["duz"](p["summary"])[:340], "deep": str(p["deep"]).strip()[:3200],
        "why": None, "bothSides": None, "timeline": [], "personalImpact": None, "glossary": [], "icebreaker": "",
        "source": v["kanal"], "sources": [v["kanal"]], "sourceCount": 1, "timeLabel": "Güncel Haber", "url": f"https://youtu.be/{v['video']}",
        "image": kapak, "gh": [g, y] if g else None, "publishedAt": arac["zaman"](v["zaman"]), "dil": "tr", "parcalar": [], "olay": f"olay-yt-{v['video']}", "uyeler": [f"news-yt-{v['video']}"],
        "asama": "", "kim": [], "yerler": [], "liste": liste, "sirali": sirali, "anlatti": False, "yapimlar": arac["yapim"](p.get("yapimlar")), "oyunlar": oyunlar,
        "onem": max(0, min(6, p["onem"])) if type(p.get("onem")) is int else 4, "ai": arac["surum"], "kanal": v["kanal"], "kanalId": v["kanalId"],
        "kisaVideo": {"video": v["video"], "baslik": v["ad"][:120], "kanal": v["kanal"], "uzun": True},
    }


def topla(prev, anahtar, http_get, arac):
    """Dönen: (kartlar, sayaç: {"deneme", "gun", "video", "sn"}). Hazır kart bir daha sorulmaz; kanal susarsa eski kartlar kalır."""
    simdi = time.time() * 1000
    eski = {c["id"]: c for c in prev.get("cards", []) if str(c.get("id", "")).startswith("news-yt-") and simdi - c["publishedAt"] < GUN * 86400000}
    once, gun = prev.get("kanalSayac") or {}, (datetime.now(timezone.utc) - timedelta(hours=8)).strftime("%Y-%m-%d")  # Google'ın günü Pasifik saatiyle döner
    sayac, bugun = dict(once.get("deneme") or {}), {"gun": gun, "video": 0, "sn": 0, **({k: once[k] for k in ("video", "sn")} if once.get("gun") == gun else {})}
    basla = time.time()
    videolar = yeni_videolar(http_get, list(eski.values()))
    yeni = [v for v in videolar if f"news-yt-{v['video']}" not in eski and simdi - arac["zaman"](v["zaman"]) < GUN * 86400000 and sayac.get(v["video"], 0) < DENEME]
    yeni.sort(key=lambda v: (sayac.get(v["video"], 0), -arac["zaman"](v["zaman"])))  # önce hiç sorulmamış, sonra en yeni
    for v in yeni[:EN_COK] if anahtar else []:
        if bugun["video"] >= GUNLUK or bugun["sn"] >= GUNLUK_SN or time.time() - basla > SURE_SINIRI:
            print(f"Kanal videosu sınırı doldu: {bugun}")
            break
        bas = time.time()
        bugun["video"] += 1
        p = gemini_sor.sor(istem(v), anahtar, {"temperature": 0.2, "maxOutputTokens": 16000, "mediaResolution": "MEDIA_RESOLUTION_LOW"}, zaman_asimi=120, hafif=True,
                           ek={"fileData": {"fileUri": f"https://www.youtube.com/watch?v={v['video']}"}, "videoMetadata": {"fps": 0.1}})
        p = p[0] if isinstance(p, list) and p else p
        k = karta(v, p, arac) if isinstance(p, dict) else None
        bugun["sn"] += (saniye(p.get("sure")) if isinstance(p, dict) else None) or 1800
        print(f"Kanal videosu {v['kanal']}: {'tamam, ' + str(len(k['liste'])) + ' odak' if k else 'alınamadı'}, {time.time() - bas:.0f} sn | {v['ad'][:80]}")
        if k:
            eski[k["id"]] = k
            sayac.pop(v["video"], None)
        else:
            sayac[v["video"]] = sayac.get(v["video"], 0) + 1
    gelen = {v["video"] for v in videolar}
    return sorted(eski.values(), key=lambda c: -c["publishedAt"]), {**bugun, "deneme": {k: n for k, n in sayac.items() if k in gelen or not videolar}}
