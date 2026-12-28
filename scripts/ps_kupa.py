"""Kupa odasının sunucu tarafı: hesaptaki kupalar tek tek, rehberler Türkçe ve kısa, sıradaki av için oyun özetleri.
Yazdığı belgeler (hepsi Firestore, radar/): psk-ozet, psk-<kupa seti>, psr-<kupa seti>, psk-av. İçerikler tek JSON metni (j) olarak durur: böyle hem yer hem dizin tutmaz.
Günlük herkese açık: oyun adı, kupa adı, sayı yazdırılmaz."""
import base64
import json
import time
import urllib.error
import urllib.request
from datetime import date, timedelta

import firestore_erisim as fe
import ps_magaza as m
import ps_psn
import ps_rehber as rh

TUR = {"platinum": "P", "gold": "G", "silver": "S", "bronze": "B"}
SURUM = 1  # kupa ayrıntısının biçimi
REHBER = 2  # rehber biçimi değişirse artar, eski rehberler yeniden hazırlanır


def oku(ad):
    v = fe.belge_coz(fe.belge_oku(f"rooms/{fe.oda_kodu()}/radar/{ad}"))
    try:
        return json.loads(v.get("j") or "{}")
    except ValueError:
        return {}


def yaz(ad, veri):
    fe.belge_yaz(f"rooms/{fe.oda_kodu()}/radar/{ad}", {"j": json.dumps(veri, ensure_ascii=False, separators=(",", ":")), "t": int(time.time() * 1000)})


# ---- kupalar ----
def tanim(kid, servis, al):
    """Kupa setinin değişmeyen bilgisi: Türkçe ve İngilizce adlar. Rehberler İngilizce olduğu için eşleştirme İngilizce adla yapılır."""
    yol = f"{ps_psn.MOBIL}trophy/v1/npCommunicationIds/{kid}/trophyGroups"
    tr = al(f"{yol}/all/trophies?npServiceName={servis}&limit=800", "tr-TR").get("trophies") or []
    en = {t["trophyId"]: t for t in al(f"{yol}/all/trophies?npServiceName={servis}&limit=800", "en-US").get("trophies") or []}
    grup = {}
    if any(t.get("trophyGroupId") not in (None, "default") for t in tr):
        grup = {g["trophyGroupId"]: str(g.get("trophyGroupName") or "")[:80] for g in al(f"{yol}?npServiceName={servis}", "tr-TR").get("trophyGroups") or [] if g.get("trophyGroupId") != "default"}
    k = []
    for t in tr:
        e = en.get(t["trophyId"]) or {}
        x = {"i": t["trophyId"], "ad": t.get("trophyName") or e.get("trophyName") or "", "ac": t.get("trophyDetail") or e.get("trophyDetail") or "", "en": e.get("trophyName") or "", "enAc": e.get("trophyDetail") or "",
             "t": TUR.get(t.get("trophyType"), "B"), "ik": t.get("trophyIconUrl") or ""}
        if t.get("trophyHidden"):
            x["giz"] = 1
        if t.get("trophyGroupId") not in (None, "default"):
            x["g"] = t["trophyGroupId"]
        if str(t.get("trophyProgressTargetValue") or "").isdigit():
            x["h"] = int(t["trophyProgressTargetValue"])
        k.append(x)
    return {"k": k, "grup": grup}


def durum(d, kid, servis, al):
    """Hesaptaki güncel durum tanımın üstüne yazılır: alınma günü, nadirlik, sayaç."""
    l = {t["trophyId"]: t for t in al(f"{ps_psn.MOBIL}trophy/v1/users/me/npCommunicationIds/{kid}/trophyGroups/all/trophies?npServiceName={servis}&limit=800", "tr-TR").get("trophies") or []}
    if not l:
        raise ValueError("kupa durumu gelmedi")
    for x in d["k"]:
        t = l.get(x["i"]) or {}
        for a in ("e", "n", "p"):
            x.pop(a, None)
        if t.get("earned"):
            x["e"] = str(t.get("earnedDateTime") or "")[:19]
        try:
            x["n"] = float(t.get("trophyEarnedRate"))
        except (TypeError, ValueError):
            pass
        if str(t.get("progress") or "").isdigit() and int(t["progress"]) > 0:
            x["p"] = int(t["progress"])
    return d


def kapak(u):
    """Platini alınan oyunun kapağı paylaşım kartı için saklanır: mağazanın resmi telefonda tuvale çizilemiyor."""
    if not str(u or "").startswith("https://image.api.playstation.com/"):
        return ""
    try:
        with urllib.request.urlopen(urllib.request.Request(u.split("?")[0] + "?w=540", headers={"User-Agent": m.UA}), timeout=20) as r:
            b, tur = r.read(400_001), r.headers.get_content_type()
        return f"data:{tur};base64,{base64.b64encode(b).decode()}" if len(b) <= 300_000 and tur in ("image/jpeg", "image/png", "image/webp") else ""
    except OSError:
        return ""


def ozet(o, d):
    """Bir oyunun ana sayfada görünen özeti."""
    ana = [x for x in d["k"] if not x.get("g")]
    al = sorted(x["e"] for x in d["k"] if x.get("e"))
    p = next((x for x in ana if x["t"] == "P"), None)
    r = {"ad": o["ad"], "y": o.get("y") or 0, "n": len(ana), "al": sum(1 for x in ana if x.get("e")), "ilk": al[0][:10] if al else "", "son": al[-1][:10] if al else "", "tum": len(d["k"]), "tumAl": len(al)}
    # Platine giden yol: PlayStation'ın kupa puanlarıyla, ek paketler sayılmadan.
    puan = {"B": 15, "S": 30, "G": 90, "P": 0}
    top = sum(puan[x["t"]] for x in ana)
    r["yp"] = round(100 * sum(puan[x["t"]] for x in ana if x.get("e")) / top) if top else 0
    if p:
        r.update(plat=p.get("e", "")[:10], pn=p.get("n", 0), pvar=1)
    yakin = sorted((x for x in d["k"] if not x.get("e") and x.get("h", 0) > 1 and x.get("p", 0) >= 0.6 * x["h"]), key=lambda x: -x["p"] / x["h"])[:4]
    if yakin:
        r["yakin"] = [{"i": x["i"], "ad": x["ad"], "t": x["t"], "p": x["p"], "h": x["h"], **({"giz": 1} if x.get("giz") else {})} for x in yakin]
    return r


def kupalar(psn, jeton, butce=230, sure=420, uyku=0.35):
    """Değişen oyunların kupaları yenilenir. Sıra: süren oyunlar, platinler, ötekiler. PlayStation 15 dakikada 300 istekten fazlasını istemiyor."""
    kalan, bitis = [butce], time.time() + sure

    def al(url, dil):
        kalan[0] -= 1
        time.sleep(uyku)
        return json.loads(m.al(url, {"Authorization": f"Bearer {jeton}", "Accept-Language": dil}))
    o_ = oku("psk-ozet")
    oy = o_.get("oy") or {}
    l = [o for o in psn.get("oyun") or [] if o.get("kid") and o.get("kup")]
    bugun = date.today().isoformat()
    for o in l:
        e = oy.get(o["kid"])
        if e and o.get("dk"):
            # Son iki haftanın süreleri: bitiş tahmini gerçek hızdan hesaplanır.
            iz = [x for x in e.get("dk") or [] if x[0] > (date.today() - timedelta(days=15)).isoformat() and x[0] != bugun]
            e["dk"] = iz + [[bugun, o["dk"]]]
    aday = [o for o in l if not oy.get(o["kid"]) or oy[o["kid"]].get("iz") != iz_(o)]
    aday.sort(key=lambda o: (0 if (o.get("y") or 0) < 100 and not o["kup"][0] and o.get("son", "") >= (date.today() - timedelta(days=60)).isoformat() else 1 if o["kup"][0] else 2, -int(o.get("son", "0000-00-00").replace("-", "") or 0)))
    degisen, hata = [], 0
    for o in aday:
        if kalan[0] < 5 or time.time() > bitis or hata >= 3:
            break
        kid, servis = o["kid"], "trophy2" if o.get("kh") == 2 else "trophy"
        try:
            d = oku(f"psk-{kid}")
            if not d.get("k") or d.get("s") != SURUM or len(d["k"]) < sum(o.get("kupT") or []):
                d = {**tanim(kid, servis, al), "s": SURUM}
            d = durum(d, kid, servis, al)
            if o["kup"][0] and not d.get("kp"):
                d["kp"] = kapak(o.get("kapak"))
            yaz(f"psk-{kid}", d)
            oy[kid] = {**ozet(o, d), "iz": iz_(o), "dk": (oy.get(kid) or {}).get("dk") or ([[bugun, o["dk"]]] if o.get("dk") else [])}
            degisen.append(kid)
        except Exception as e:
            hata += 1
            print(f"[WARN] Kupa ayrıntısı: {type(e).__name__} {getattr(e, 'code', '')}")
    tam = all((oy.get(o["kid"]) or {}).get("iz") == iz_(o) for o in l)
    yaz("psk-ozet", {"oy": oy, "tam": tam})
    return oy, degisen


def iz_(o):
    return f"{o.get('y')}-{'.'.join(map(str, o.get('kup') or []))}-{o.get('kSon', '')}"


# ---- rehber ----
KURAL = "Türkçe yaz, kısa ve kendi cümlelerinle anlat; kaynağın cümlelerini çevirip kopyalama. Kaynakta olmayan bilgi ekleme, uydurma. Bölge, bölüm, eşya ve karakter adlarını oyundaki İngilizce hâliyle bırak."


def birlestir(r, eski):
    """Yeni okunan rehbere eskisinin işe yarayan yazıları taşınır: bitmiş çeviriler; Gemini cevap vermediyse kupa anlatımları da."""
    tr = {x["id"]: x["tr"] for t in eski.get("top") or [] for x in t["l"] if x.get("tr")}
    for x in (x for t in r["top"] for x in t["l"] if x["id"] in tr):
        x["tr"] = tr[x["id"]]
        x.pop("en", None)
    if r.get("eksik") and any(k.get("n") for k in (eski.get("kupa") or {}).values()):
        # Eski "y" numaraları eski listelere göredir, taşınmaz.
        r["kupa"] = {i: {**k, **{a: v for a, v in (eski["kupa"].get(i) or {}).items() if a != "y"}} for i, k in r["kupa"].items()}
        for a in ("adim", "kacirSoz", "hataSoz", "normal"):
            r[a] = eski.get(a) or r[a]
    return r


def toparla(d, ham, sor):
    """Kaynağın notlarını kupalara bağlar: her kupa için üç cümle, kaçırılabilir mi, çevrim içi mi, hangi adımda, hangi listeyle."""
    k = ham["k"] if ham else {}
    kupa, adim, listeler = {}, ham["adim"] if ham else [], [t["konu"] or t["ad"] for t in ham["top"]] if ham else []
    not_ = ham["kupa"] if ham else {}
    kacir, hatali = rh.sade(k.get("kacirYazi")), rh.sade(k.get("hataYazi"))
    for x in d["k"]:
        en, s = not_.get(rh.sade(x["en"])) or {}, rh.sade(x["en"])
        y = {"ne": en.get("en", "")}
        if en.get("v"):
            y["v"] = en["v"]
        if x["t"] != "P" and len(s) > 4:
            if s in kacir:
                y["kac"] = 1
            if s in hatali:
                y["hat"] = 1
        kupa[x["i"]] = y
    gruplar = sorted({x["g"] for x in d["k"] if x.get("g")})
    genel = sor(f'''Bir PlayStation oyununun platin yolu hazırlanıyor. {KURAL}
{"KAYNAK YOL HARİTASI: " + json.dumps([{"ad": a["ad"], "yazi": a["en"][:1500]} for a in adim], ensure_ascii=False) if adim else "Kaynak yok. Aşağıdaki kupa listesinden mantıklı bir sıra kur; emin olmadığın hiçbir ayrıntıyı yazma, süre verme."}
KAÇIRILABİLİRLER (kaynak): {k.get("kacirYazi") or "bilgi yok"}
HATALI KUPALAR (kaynak): {k.get("hataYazi") or "bilgi yok"}
EK GRUPLAR: {json.dumps([{"id": g, "ad": d["grup"].get(g, ""), "kupa": [x["enAc"][:90] for x in d["k"] if x.get("g") == g][:12]} for g in gruplar], ensure_ascii=False)}
ADIMLAR 2 ile 5 arası olsun, ad en çok beş kelime, soz en çok iki cümle ve hikâyeyi açık etmesin, saat kaynağın verdiği süre (yoksa 0).
kacirSoz: kaçırılabilir varsa oyuna başlamadan bilinmesi gereken, hikâyeyi açık etmeyen en çok iki cümle; yoksa boş. hataSoz: hatalı kupa varsa çaresiyle en çok iki cümle; yoksa boş.
grup: ek gruptaki kupalar, ayrı bir ek paketi satın almadan ya da ayrı bir moda girmeden ana oyunu normal oynarken alınabiliyorsa normal true.
SADECE JSON: {{"adim":[{{"ad":"","soz":"","saat":0}}],"kacirSoz":"","hataSoz":"","grup":[{{"id":"001","normal":false}}]}}''') or {}
    eksik = not genel  # Gemini cevap vermese de listeler kaydedilir; anlatımlar sonraki çalışmada tamamlanır
    ad = [{"ad": str(a.get("ad") or "")[:60], "soz": str(a.get("soz") or "")[:260], "saat": rh.sayi(a.get("saat"))} for a in genel.get("adim") or [] if isinstance(a, dict) and a.get("ad")][:6]
    ad = ad or [{"ad": n, "soz": "", "saat": 0} for n in ("Hikâyeyi bitir", "Kalanları topla")]
    l = [x for x in d["k"] if x["t"] != "P"]
    for b in range(0, len(l), 14):
        parca = l[b:b + 14]
        c = sor(f'''Bir PlayStation oyununun kupaları. {KURAL}
ADIMLAR: {json.dumps([{"no": i, "ad": a["ad"], "soz": a["soz"]} for i, a in enumerate(ad)], ensure_ascii=False)}
YER LİSTELERİ: {json.dumps(dict(enumerate(listeler)), ensure_ascii=False)}
KUPALAR: {json.dumps([{"i": x["i"], "ad": x["en"], "sart": x["enAc"], "kaynak": kupa[x["i"]]["ne"][:1300]} for x in parca], ensure_ascii=False)}
Her kupa için: n = nasıl alınır, en çok üç kısa cümle, hikâyeyi açık eden hiçbir şey (kim ölüyor, son, sürpriz, son bölüm düşmanı) içermez; kaynak boşsa n boş kalsın. s = hikâyeyi açık eden ama işe yarayan kısım, yoksa boş. k = kaçırılabilir mi (kaynakta yazıyorsa ya da geri dönülemeyen bir andaysa true). o = çevrim içi oynamak gerekiyor mu. a = hangi adımda alınır (no). c = kupanın türü: hikaye (ana hikâyede ilerleyince), topla (toplanabilir ya da gezilecek yerler), gorev (yan görev, aktivite, meydan okuma), beceri (dövüş, sürüş, birikimli sayaç), diger. y = bu kupa için gezilecek yer listelerinin numaraları, yoksa []. d = kalan iş için dakika tahmini (bilmiyorsan 0). h = "elli düşman" gibi sayılan bir işse hedef sayı, yoksa 0.
SADECE JSON: {{"l":[{{"i":0,"n":"","s":"","k":false,"o":false,"a":0,"c":"","y":[],"d":0,"h":0}}]}}''') or {}
        eksik = eksik or not c
        for y in c.get("l") or []:
            x = kupa.get(y.get("i")) if isinstance(y, dict) else None
            if x is None:
                continue
            x.update(n=str(y.get("n") or "")[:420] if x["ne"] else "", s=str(y.get("s") or "")[:300], a=min(len(ad) - 1, max(0, int(rh.sayi(y.get("a"))))), d=int(rh.sayi(y.get("d"))), h=int(rh.sayi(y.get("h"))), c=y.get("c") if y.get("c") in ("hikaye", "topla", "gorev", "beceri", "diger") else "")
            if y.get("k") is True and x["ne"]:
                x["kac"] = 1
            if y.get("o") is True:
                x["cev"] = 1
            if listeler:
                x["y"] = [int(n) for n in y.get("y") or [] if str(n).isdigit() and int(n) < len(listeler)][:24]
    for x in kupa.values():
        x["var"] = 1 if x.pop("ne", "") else 0
    return {"s": REHBER, "url": ham["url"] if ham else "", "zor": k.get("zor") or 0, "saat": k.get("saat") or [], "cevrim": k.get("cevrim") or 0, "kapali": bool(k.get("kapali")), "oyun": k.get("oyun") or 0,
            "kacirN": k.get("kacir") or 0, "kacirSoz": str(genel.get("kacirSoz") or "")[:360] if ham else "", "hataSoz": str(genel.get("hataSoz") or "")[:360] if ham else "",
            "normal": [str(g.get("id")) for g in genel.get("grup") or [] if isinstance(g, dict) and g.get("normal") is True and str(g.get("id")) in gruplar],
            "adim": ad, "kupa": {str(i): {a: v for a, v in x.items() if v not in ("", 0, None, []) or a == "a"} for i, x in kupa.items()},
            "harita": ham.get("harita") if ham else None, "sayfa": ham.get("sayfa", 0) if ham else 0, "gun": date.today().isoformat(), **({"eksik": 1} if eksik else {})}


def cevir(top, sor, hak):
    """Yer tariflerini kendi cümlelerimizle kısaltır. Bir çalışmaya sığmayan sonraki çalışmada tamamlanır; o zamana kadar kaynağın kendi tarifi görünür."""
    for t in top:
        kalan = [x for x in t["l"] if x.get("en") and not x.get("tr")]
        for b in range(0, len(kalan), 22):
            if hak[0] <= 0:
                return
            hak[0] -= 1
            parca = kalan[b:b + 22]
            c = sor(f'''Bir oyundaki gizli parçaların yerleri. {KURAL}
Her biri için t: parçaya nasıl gidileceği, en çok iki kısa cümle, yön ve belirgin işaretler kalsın. {json.dumps([{"i": i, "ad": x["ad"], "yer": x["yer"], "tarif": x["en"][:900]} for i, x in enumerate(parca)], ensure_ascii=False)}
SADECE JSON: {{"l":[{{"i":0,"t":""}}]}}''') or {}
            for y in c.get("l") or []:
                i = y.get("i") if isinstance(y, dict) else None
                if isinstance(i, int) and 0 <= i < len(parca) and len(str(y.get("t") or "")) > 10:
                    parca[i]["tr"] = str(y["t"])[:420]
                    parca[i].pop("en", None)


def rehberler(psn, ps, oy, sor, okur, adet=5, sure=420, kaynak=None):
    """Platini alınmamış oyunların rehberi: önce telefonda istenenler, sonra son oynananlar. Yarım kalan çeviriler tamamlanır."""
    bitis, hak, yeni, kopuk = time.time() + sure, [16], [], 0  # bir çalışmada en çok 16 model hakkı: telefondaki özelliklere de kalsın
    kaynak = {} if kaynak is None else kaynak
    istek = [k for k in ((ps.get("kupa") or {}).get("istek") or []) if isinstance(k, str)]
    l = [o for o in psn.get("oyun") or [] if o.get("kid") in oy and not o["kup"][0] and o["kupT"][0] and (o["kid"] in istek or (o.get("y") or 0) >= 1)]
    l.sort(key=lambda o: (o["kid"] not in istek, -int(o.get("son", "0").replace("-", "") or 0)))
    for o in l:
        # Kaynağa art arda üç kez ulaşılamadıysa zorlanmaz; sonraki çalışmada yeniden denenir.
        if adet <= 0 or time.time() > bitis or hak[0] <= 0 or okur.kalan < 8 or kopuk >= 3:
            break
        kid = o["kid"]
        try:
            r = oku(f"psr-{kid}")
            # Eski sayfa sınırıyla hazırlanmış kalabalık rehberde son listeler eksiktir: bir kez yeniden okunur.
            kesik = len(r.get("top") or []) >= 30 and r.get("sayfa", 0) < rh.SAYFA
            if r.get("s") == REHBER and not r.get("eksik") and not kesik and (r.get("url") or r.get("gun", "") > (date.today() - timedelta(days=30)).isoformat()):
                if r.get("url") and any(x.get("en") and not x.get("tr") for t in r.get("top") or [] for x in t["l"]):
                    cevir(r["top"], sor, hak)
                    yaz(f"psr-{kid}", r)
                continue
            d = oku(f"psk-{kid}")
            if not d.get("k"):
                continue
            url, sayfa = rh.bul(okur, o["ad"], [x["en"] for x in d["k"] if not x.get("g")])
            ham = rh.rehber(okur, url, sayfa) if url else None
            kaynak["ulasti"] = True
            r = toparla(d, ham, sor)
            hak[0] -= 2 + len(d["k"]) // 14
            r["top"] = ham["top"] if ham else []
            r = birlestir(r, oku(f"psr-{kid}"))
            yaz(f"psr-{kid}", r)  # çeviri yarıda kalsa da rehber dursun
            cevir(r["top"], sor, hak)
            while len(json.dumps(r, ensure_ascii=False).encode()) > 900_000 and any(t["l"] for t in r["top"]):
                max(r["top"], key=lambda t: len(json.dumps(t["l"])))["l"] = []  # en uzunu yalnız bağlantı olarak kalır; sıra numaraları bozulmaz
            yaz(f"psr-{kid}", r)
            kopuk = 0
            if r.get("eksik"):
                adet -= 1
                continue  # "yol hazır" haberi yazılar tamamlanınca gider
            yeni.append({"kid": kid, "ad": o["ad"], "son": o.get("son", ""), "kacir": r["kacirSoz"], "adim": len(r["adim"]), "tahmin": not url})
            adet -= 1
        except urllib.error.URLError as e:
            kopuk += 1
            kaynak["koptu"] = True
            print(f"[WARN] Rehber: {type(e).__name__} {getattr(e, 'code', '')} {str(e.reason)[:80]}")
        except Exception as e:
            print(f"[WARN] Rehber: {type(e).__name__} {getattr(e, 'code', '')}")
    return yeni


# ---- sıradaki av ----
def av(ps, okur, adet=22):
    """Önerilecek oyunların platin özeti: zorluk, süre, çevrim içi kupa, kaçırılabilir sayısı. Telefon zevkine göre sıralı aday listesi bırakır."""
    v = oku("psk-av")
    l = v.get("l") or {}
    eski = (date.today() - timedelta(days=90)).isoformat()
    bak = [a for a in (ps.get("kupa") or {}).get("aday") or [] if isinstance(a, dict) and a.get("kod") and a.get("ad") and l.get(a["kod"], {}).get("gun", "") < eski]
    for a in bak[:adet]:
        if okur.kalan < 4:
            break
        try:
            url, s = rh.bul(okur, a["ad"])
            k = rh.kunye(rh.satirlar(rh.govde(s))) if url else {}
        except Exception as e:
            print(f"[WARN] Av bilgisi: {type(e).__name__} {getattr(e, 'code', '')}")
            break
        l[a["kod"]] = {"gun": date.today().isoformat(), **({"url": url, "zor": k["zor"], "saat": k["saat"], "n": k["toplam"] + k["cevrim"], "cevrim": k["cevrim"], "kacir": k["kacir"], **({"kapali": 1} if k["kapali"] else {})} if k else {"yok": 1})}
    if bak:
        yaz("psk-av", {"l": l})


# ---- bildirimler ----
def mesajlar(psn, oy, yeni, AN, saat):
    """Unutulan platin ayda bir (10'unda), yeni başlanan oyunun yolu hazır olunca bir kez."""
    out, bugun = [], AN.date()
    unut = [o for o in psn.get("oyun") or [] if o.get("kup") and not o["kup"][0] and o["kupT"][0] and (o.get("y") or 0) >= 60 and "2000" < o.get("son", "") < (bugun - timedelta(days=60)).isoformat()]
    if unut:
        o = sorted(unut, key=lambda o: (-(o.get("y") or 0), o["ad"]))[bugun.month % min(4, len(unut))]
        g = oy.get(o["kid"]) or {}
        kalan = g["n"] - g["al"] if g.get("n") else 0
        out.append((f"ps-kupa-unut-{bugun:%Y-%m}", saat(bugun.replace(day=10), 19, 30), f"🏆 {o['ad']} yarım kaldı", f"%{o['y']} tamam{f', platine {kalan} kupa var' if kalan else ''}. Kaldığın yer kupa odasında.", "kupa"))
    for y in yeni:
        if y["son"] >= (bugun - timedelta(days=10)).isoformat():
            out.append((f"ps-kupa-yol-{y['kid']}", AN, f"🧭 {y['ad']}: platin yolu hazır", y["kacir"] or ("Kaçırılabilir kupa görünmüyor, rahat oyna." if not y["tahmin"] else f"{y['adim']} adımda hazırladım."), "kupa"))
    return out


def calis(ps, psn, npsso, AN, saat):
    """ps_kisisel çağırır; bildirimleri döndürür. Hesap ya da kaynak cevap vermezse eski kayıtlar durur."""
    import os

    import gemini_sor
    anahtar = os.environ.get("GEMINI_API_KEY", "").strip()

    bos = [0]

    def sor(istem):
        if bos[0] >= 2:  # günlük hak bitmiş: boşuna beklenmez
            return {}
        c = gemini_sor.sor(istem, anahtar, {"temperature": 0.2, "maxOutputTokens": 9000}, zaman_asimi=90) if anahtar else None
        time.sleep(4)  # ücretsiz kullanımın dakika sınırı
        bos[0] = 0 if isinstance(c, dict) and c else bos[0] + 1
        return c if isinstance(c, dict) else {}
    koptu_gun = oku("psk-ozet").get("kaynakKopuk") or ""
    oy, _ = kupalar(psn, ps_psn.giris(npsso))
    okur, kaynak = rh.Okur(), {}
    yeni = rehberler(psn, ps, oy, sor, okur, kaynak=kaynak) if anahtar else []
    av(ps, okur)
    # Rehber kaynağına kaç gündür ulaşılamadığı telefonda yazar.
    koptu_gun = "" if kaynak.get("ulasti") else (koptu_gun or date.today().isoformat()) if kaynak.get("koptu") else koptu_gun
    if koptu_gun:
        yaz("psk-ozet", {**oku("psk-ozet"), "kaynakKopuk": koptu_gun})
    print("Kupa odası yenilendi.")
    return mesajlar(psn, oy, yeni, AN, saat)
