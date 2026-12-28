#!/usr/bin/env python3
"""PlayStation bölümünün kişiye ait işi: takip edilen oyunların fiyatı, hesap verisi ve bildirimler.
Okur: bolumler/alperen__ps5, data/ps-*.json. Yazar: radar/psn, radar/ps-fiyat, radar/ps-raf, radar/ps-durum; kupa odası ps_kupa.py (hepsi Firestore).
Depo ve günlük herkese açık: buradan oyun adı, fiyat ya da hesap bilgisi yazdırılmaz."""
import hashlib
import os
import time
from datetime import date, datetime, timedelta

import bildirim
import firestore_erisim as fe
import ps_kupa
import ps_magaza as m
import ps_psn
import ps_veri as pv

KISI = "alperen"
AN = datetime.now(m.TR)
BUGUN = AN.date()


def oku(ad):
    return fe.belge_coz(fe.belge_oku(f"rooms/{fe.oda_kodu()}/{ad}"))


def yaz(ad, veri):
    fe.belge_yaz(f"rooms/{fe.oda_kodu()}/radar/{ad}", {**veri, "t": int(time.time() * 1000)})


def gun_adi(iso):
    d = date.fromisoformat(iso)
    return f"{d.day} {m.AY_TR[d.month - 1]} {['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'][d.weekday()]}"


def saat(iso, s, dk=0):
    d = date.fromisoformat(iso) if isinstance(iso, str) else iso
    return datetime(d.year, d.month, d.day, s, dk, tzinfo=m.TR)


def tl(x):
    return f"{x:,.0f}".replace(",", ".") + " ₺"


def say(adlar, n=4):
    l = [str(a).split(" - ")[0].replace("™", "").replace("®", "").strip() for a in adlar]
    return ", ".join(l[:n]) + (f" ve {len(l) - n} oyun daha" if len(l) > n else "")


# ---- fiyatlar ----
def oyun_fiyati(g, eski):
    """Takip edilen bir oyun: önce birebir ad, yoksa mağazanın önerdiği devam adı (Resident Evil 7 -> Resident Evil 7 biohazard)."""
    l = [x for x in m.ara(g["ad"]) if x.get("storeDisplayClassification") in m.OYUN_SINIFI]
    kod, uyan = m.duz(g["ad"]), None
    ayni = [x for x in l if m.duz(x["name"]) == kod]
    if g.get("id"):
        uyan = {"id": g["id"], "name": g["ad"], "media": next((x.get("media") for x in l if x["id"] == g["id"]), [])}
    elif ayni:
        uyan = sorted(ayni, key=lambda x: (x["storeDisplayClassification"] != "FULL_GAME", "PS5" not in (x.get("platforms") or [])))[0]
    else:
        devam = [x for x in l if m.duz(x["name"]).startswith(kod + " ") and not m.duz(x["name"])[len(kod) + 1:][:1].isdigit() and x["storeDisplayClassification"] == "FULL_GAME"]
        # Birden çok ayrı oyun tutuyorsa tahmin edilmez: God of War derken Ragnarök gelmesin.
        uyan = devam[0] if len({m.duz(x["name"]) for x in devam}) == 1 else None
    if not uyan:
        return {"ad": g["ad"], "yok": True}
    f, e = m.fiyat(uyan["id"]), eski.get(kod, {})
    if f.get("fiyat") is None:
        return {**e, "ad": g["ad"], "id": uyan["id"], "kapak": m.kapak(uyan.get("media")) or e.get("kapak", ""), "plus": f.get("plus") or ""}
    dip = min([x for x in (e.get("dip"), f["fiyat"]) if x], default=f["fiyat"])  # ücretsiz oyunda fiyat 0
    kok = m.duz(uyan["name"])
    surum = [{"id": x["id"], "ad": x["name"].strip(), "f": (x.get("price") or {}).get("discountedPrice", "").replace("\xa0", " "), "t": (x.get("price") or {}).get("basePrice", "").replace("\xa0", " ")}
             for x in l if m.duz(x["name"]) == kok][:5]
    return {"ad": g["ad"], "id": uyan["id"], "magazaAd": uyan["name"].strip(), "k": f["konsept"], "kapak": m.kapak(uyan.get("media")), "taban": f.get("taban") or f["fiyat"], "fiyat": f["fiyat"], "bitis": f.get("bitis") or "",
            "plusFiyat": f.get("plusFiyat") or 0, "plus": f.get("plus") or "", "plusBitis": f.get("plusBitis") or "", "dip": dip, "dipGun": e.get("dipGun") if dip == e.get("dip") and e.get("dipGun") else BUGUN.isoformat(), "surum": surum}


def takip_fiyatlari(ps, eski):
    l = [{"ad": g["name"], "id": g.get("pid") or ""} for g in ps.get("games") or [] if g.get("name") and not g.get("owned")]
    l += [{"ad": r["name"], "id": r.get("pid") or ""} for r in ps.get("releases") or [] if r.get("name")]
    tekil = {m.duz(g["ad"]): g for g in l}
    return m.paralel(lambda g: oyun_fiyati(g, eski), list(tekil.values())[:80], 8)


def cikis_tarihleri(ps, fiyatlar):
    """Beklenen oyunların mağazadaki güncel günü; ertelenen oyun buradan anlaşılır."""
    adlar = {m.duz(r["name"]) for r in ps.get("releases") or [] if r.get("name")}
    l = [f for f in fiyatlar if f.get("id") and m.duz(f["ad"]) in adlar]
    return [{"ad": f["ad"], "gun": k["cikis"], "id": f["id"]} for f, k in zip(l, m.paralel(lambda f: m.kunye(f["id"]), l, 6)) if k["cikis"]]


def ek_paketler(ps):
    """Bitip sevilen oyunların indirimdeki ek paketleri."""
    sevilen = [k["ad"] for k in (ps.get("kayit") or {}).values() if (k.get("puan") or 0) >= 4 and k.get("ad") and k.get("durum") in ("bitti", "")][:40]
    out = []
    for ad, l in zip(sevilen, m.paralel(m.ara, sevilen, 8)):
        for x in l:
            p = x.get("price") or {}
            if "ADD" in str(x.get("storeDisplayClassification")) and p.get("discountText") and m.duz(x["name"]).startswith(m.duz(ad)):
                out.append({"oyun": ad, "ad": x["name"].strip(), "id": x["id"], "f": p["discountedPrice"].replace("\xa0", " "), "yuzde": p["discountText"].strip("-%"), "kapak": m.kapak(x.get("media"))})
                break
    return out[:12]


# ---- raf: kitaplıktaki adların kapağı, türü ve süresi ----
def raf(adlar, eski, adet=60):
    """Mağaza araması ad başına bir kez yapılır; bulunmayan ad iki hafta sonra yeniden denenir."""
    bilinen = {m.duz(x["ad"]): x for x in eski}
    eksik = [a for a in dict.fromkeys(adlar) if m.duz(a) and (m.duz(a) not in bilinen or not bilinen[m.duz(a)].get("kapak") and bilinen[m.duz(a)].get("bak", "") < (BUGUN - timedelta(days=14)).isoformat())][:adet]

    def coz(ad):
        u = m.bul(ad)
        k = m.kunye(u["id"]) if u else {}
        return {"ad": ad, "bak": BUGUN.isoformat(), **({"id": u["id"], "k": k.get("konsept") or "", "kapak": m.kapak(u.get("media")), "tur": list(dict.fromkeys(k.get("tur") or []))[:4], "kisi": str(k.get("uyum", {}).get("NO_OF_PLAYERS") or "1")} if u else {})}
    for x in m.paralel(coz, eksik, 8):
        bilinen[m.duz(x["ad"])] = {**bilinen.get(m.duz(x["ad"]), {}), **x}
    anahtar = os.environ.get("GEMINI_API_KEY", "").strip()
    tahminsiz = [x for x in bilinen.values() if not x.get("saat")][:80]
    if anahtar and tahminsiz:
        import gemini_sor
        for b in range(0, len(tahminsiz), 40):
            grup = tahminsiz[b:b + 40]
            for i, t in pv.tahmin([x["ad"] for x in grup], anahtar, gemini_sor).items():
                g = t.pop("_g", [])
                grup[i].update(t)
                if not grup[i].get("tur"):
                    grup[i]["tur"] = g
    return list(bilinen.values())


# ---- bildirimler ----
def mesajlar(ps, plus, fiyatlar, cikis, psn, simdi=None):
    """Bu an ve sonrası için bütün bildirimler: (kimlik, an, başlık, metin, tür). Hangisinin gideceğine zamanla() karar verir."""
    simdi = simdi or AN
    bugun = simdi.date()
    kapali = {k for k, v in ((ps.get("ayar") or {}).get("bildir") or {}).items() if v is False}
    out, simdi_ = [], simdi
    oyunlar = {m.duz(o.get("ad")): o for o in (psn or {}).get("oyun") or []}
    oynanan = {m.duz(o["ad"]) for o in ps.get("oynanan") or [] if o.get("ad") and not o.get("durum")} | {k for k, o in oyunlar.items() if o.get("son", "") >= (bugun - timedelta(days=21)).isoformat()}

    a = plus.get("aylik") or {}
    if a.get("oyunlar") and "aylik" not in kapali:
        alinan = set((ps.get("plusAl") or {}).get(a["ay"]) or []) | {o.get("k") for o in oyunlar.values() if o.get("al")}
        kalan = [x["ad"] for x in a["oyunlar"] if x["k"] not in alinan]
        if kalan:
            son = date.fromisoformat(a["sonGun"])
            n = len(kalan)
            for ek, g, s, b, t in (
                    ("bas", date.fromisoformat(a["bas"]), 19, f"🎁 Ayın {n} oyunu açıldı", f"{say(kalan)}. Son gün {gun_adi(a['sonGun'])}. Eklemen yeter, indirmen gerekmez."),
                    ("7", son - timedelta(days=7), 19, "⏳ Ayın oyunlarına bir hafta kaldı", f"Kitaplığa eklenmeyen: {say(kalan)}. Son gün {gun_adi(a['sonGun'])}."),
                    ("3", son - timedelta(days=3), 19, "⏳ Ayın oyunlarına 3 gün kaldı", f"{say(kalan)}. Son gün {gun_adi(a['sonGun'])}."),
                    ("0", son, 11, "🚨 Bugün son gün", f"{say(kalan)} yarın öğlen gidiyor. Uygulamadan bir dokunuşla ekle."),
                    ("0b", son, 20, "🚨 Son saatler", f"{say(kalan)} hâlâ eklenmedi. Yarın öğlen kapanıyor.")):
                out.append((f"ps-ay-{a['ay']}-{ek}", saat(g, s), b, t, "aylik"))
    s = plus.get("sonraki")
    if s and "duyuru" not in kapali:
        d = date.fromisoformat(s["duyuru"])
        out.append((f"ps-duyuru-{s['ay']}", max(saat(d, 20), simdi_) if d == bugun else saat(d, 20), f"📣 {m.AY_TR[int(s['ay'][5:]) - 1]} ayının oyunları belli oldu", f"{say([x['ad'] for x in s['oyunlar']])}. {gun_adi(s['bas'])} günü açılıyor.", "duyuru"))
    y = plus.get("katalogYazi")
    if y and "duyuru" not in kapali:
        out.append((f"ps-katalog-{y['gun']}", saat(y["gun"], 20, 15), "🆕 Kataloğa yeni oyunlar geliyor", "Sana en çok uyanlar uygulamada, başta.", "duyuru"))
    if "ayrilan" not in kapali:
        izlenen = {m.duz(g["name"]) for g in ps.get("games") or [] if g.get("name") and not g.get("owned")} | {k for k, v in (ps.get("kayit") or {}).items() if v.get("durum") in ("sirada", "birgun")}
        for x in plus.get("ayrilan") or []:
            k, g = m.duz(x["ad"]), date.fromisoformat(x["gun"])
            if k in oynanan:
                for gun_, soz in ((14, "iki hafta"), (4, "4 gün"), (1, "1 gün")):
                    out.append((f"ps-git-{x['k']}-{gun_}", saat(g - timedelta(days=gun_), 18, 30), f"🚪 {say([x['ad']])} pakette son {soz}", f"Şu an oynuyorsun. {gun_adi(x['gun'])} günü PS Plus'tan çıkıyor.", "ayrilan"))
            elif k in izlenen:
                out.append((f"ps-git-{x['k']}-7", saat(g - timedelta(days=7), 18, 30), f"🚪 {say([x['ad']])} gidiyor", f"Listendeydi. {gun_adi(x['gun'])} günü PS Plus'tan çıkıyor.", "ayrilan"))
    if "fiyat" not in kapali:
        hedef = {m.duz(g["name"]): g.get("targetPrice") or 0 for g in ps.get("games") or [] if g.get("name") and not g.get("owned")}
        for f in fiyatlar:
            h, kod = hedef.get(m.duz(f["ad"]), None), f.get("id")
            if h is None or not kod or not f.get("fiyat") or f.get("plus") in ("aylik", "katalog", "klasik"):
                continue
            inik = f["fiyat"] < (f.get("taban") or 0)
            if h and f["fiyat"] <= h or not h and inik and f["fiyat"] <= (f.get("dip") or 0) and f["fiyat"] <= 0.6 * f["taban"]:
                son = f" İndirim {gun_adi(f['bitis'][:10])} bitiyor." if f.get("bitis") else ""
                out.append((f"ps-fiyat-{kod}-{int(f['fiyat'])}", simdi_, f"🎯 {f['ad']}: {tl(f['fiyat'])}", ("Hedef fiyatının altına indi." if h else f"Yüzde {round(100 * (1 - f['fiyat'] / f['taban']))} indirimde.") + son, "fiyat"))
            if inik and f.get("bitis"):
                b = datetime.fromisoformat(f["bitis"].replace("Z", "+00:00")).astimezone(m.TR)
                out.append((f"ps-son-{kod}-{b.date()}", saat(b.date() if b.hour >= 19 else b.date() - timedelta(days=1), 18), f"⏳ {f['ad']} indiriminde son gün", f"{tl(f['fiyat'])}, yarın {tl(f['taban'])}.", "fiyat"))
    if "cikis" not in kapali:
        kayitli = {m.duz(r["name"]): r for r in ps.get("releases") or [] if r.get("name")}
        for c in cikis:
            r = kayitli.get(m.duz(c["ad"])) or {}
            if r.get("date") and c["gun"] and r["date"] != c["gun"] and c["gun"] >= bugun.isoformat():
                yon = "ertelendi" if c["gun"] > r["date"] else "öne alındı"
                out.append((f"ps-tarih-{c['id']}-{c['gun']}", simdi_, f"📅 {c['ad']} {yon}", f"Yeni gün {gun_adi(c['gun'])}.", "cikis"))
            out.append((f"ps-cikti-{c['id']}", saat(c["gun"], 10), f"🚀 {c['ad']} bugün çıktı", "Oyunun sayfasını aç, ilk incelemeleri toparlayayım.", "cikis"))
    yy = plus.get("yayin") or {}
    if yy.get("gun") and "yayin" not in kapali:
        out.append((f"ps-yayin-{yy['gun']}", saat(yy["gun"], 18), "📺 State of Play bugün", "Yayın akşam. Bitince sana uygun üç duyuruyu ayıracağım.", "yayin"))
    u = (ps.get("ayar") or {}).get("uyelikSon") or ""
    if len(u) == 10 and "uyelik" not in kapali:
        for gun_ in (30, 7, 1):
            out.append((f"ps-uyelik-{u}-{gun_}", saat(date.fromisoformat(u) - timedelta(days=gun_), 19), f"💳 PS Plus üyeliğin {gun_} gün sonra bitiyor", "Bitince eklediğin aylık oyunlar da kilitlenir. İndirim varsa uygulamada yazıyor.", "uyelik"))
    return out


def zamanla(l, plan, simdi=None):
    """plan: {kimlik: an}. Gönderilecekler, silinecekler ve yeni plan. Bir günden eski an atlanır, ileri olanlar 30 saat kala sıraya girer."""
    an = int((simdi or AN).timestamp())
    gonder, yeni, var_ = [], {}, set()
    for kimlik, t, *kalan in l:
        t = int(t.timestamp())
        var_.add(kimlik)
        if kimlik in plan and plan[kimlik] <= an:
            yeni[kimlik] = plan[kimlik]
        elif an - 20 * 3600 < t <= an:
            gonder.append((kimlik, 0, *kalan))
            yeni[kimlik] = an
        elif an < t < an + 30 * 3600:
            gonder.append((kimlik, t, *kalan))
            yeni[kimlik] = t
    sil = [k for k, t in plan.items() if t > an and k not in var_]
    for k, t in plan.items():
        if k not in yeni and k not in sil and t > an - 120 * 86400:
            yeni[k] = t
    return gonder, sil, yeni


# Hesap anahtarı (npsso) yaklaşık 60 günde düşer; bitmeden bir hafta önce haber verilir.
ILK_ANAHTAR_GUNU = "2026-12-27"  # bu kayıt tutulmaya başlamadan önce kurulmuş anahtarlar


def anahtar_suresi(anahtarlar, eski, bugun=None):
    """eski: {anahtar özeti: ilk görülen gün}. (yeni kayıt, süresi dolmak üzere olan [(özet, kalan gün)]). Anahtarın kendisi saklanmaz."""
    bugun = bugun or BUGUN
    yeni, uyar = {}, []
    for a in anahtarlar:
        if not a:
            continue
        ozet = hashlib.sha256(a.encode()).hexdigest()[:10]
        gun = (eski or {}).get(ozet) or (bugun.isoformat() if eski else ILK_ANAHTAR_GUNU)
        yeni[ozet] = gun
        kalan = 60 - (bugun - date.fromisoformat(gun)).days
        if 0 < kalan <= 7:
            uyar.append((ozet, kalan))
    return yeni, uyar


def main():
    if not fe.kimlikli_mi():
        print("Firestore anahtarı yok, kişisel iş atlandı.")
        return
    ps = oku(f"bolumler/{KISI}__ps5").get("v") or oku(f"profiles/{KISI}").get("ps5") or {}
    plus = pv.oku("ps-plus.json")
    durum, eski_fiyat, eski_psn = oku("radar/ps-durum"), oku("radar/ps-fiyat"), oku("radar/psn")
    plan = durum.get("plan") or {}
    anahtar, oyun_anahtar, psn = os.environ.get("PSN_NPSSO", "").strip(), os.environ.get("PSN_NPSSO_OYUN", "").strip(), eski_psn
    ek = []
    anahtar_gun = durum.get("anahtarGun") or {}
    if anahtar:
        anahtar_gun, biten = anahtar_suresi([anahtar, oyun_anahtar], anahtar_gun)
        for ozet, kalan in biten:
            ek.append((f"ps-anahtar-sure-{ozet}", AN, "🔑 PlayStation anahtarı dolmak üzere", f"Yaklaşık {kalan} gün kaldı. Yenisini alıp GitHub'daki gizli ayara yaz.", "aylik"))
    if anahtar:
        try:
            yeni = ps_psn.topla(anahtar, oyun_anahtar)
            # Boş cevap eski iyi veriyi silmez; telefonda nedeni yazar.
            psn = {**yeni, "hata": ""} if yeni["oyun"] else {**eski_psn, "hata": "bos"}
            yaz("psn", psn)
            print("Hesap verisi yenilendi." if yeni["oyun"] else "[WARN] Hesap boş geldi.")
        except ps_psn.GirisHatasi as e:
            neden = str(e) or "anahtar"
            psn = {**eski_psn, "hata": neden}
            yaz("psn", {k: v for k, v in psn.items() if k != "t"} | {"sonIyi": eski_psn.get("sonIyi") or eski_psn.get("t") or 0})
            if neden == "ayni":
                ek.append((f"ps-anahtar-ayni-{BUGUN:%Y-%m}", AN, "🔑 İki anahtar aynı hesabın", "Kupalar için oynadığın hesabın anahtarı gerekiyor. Ayrıntı PS5 > Ayarlar'da.", "aylik"))
            else:
                hangi = "Kupa hesabının" if neden == "anahtar2" else "Oyun aldığın hesabın"
                ek.append((f"ps-{neden}-{BUGUN:%Y-%m}", AN, "🔑 PlayStation bağlantısı koptu", f"{hangi} anahtarı kabul edilmedi, yenilenmesi gerekiyor. Ayrıntı PS5 > Ayarlar'da.", "aylik"))
            print(f"PSN girişi olmadı: {neden}")
        except Exception as e:
            print(f"[WARN] Hesap verisi: {type(e).__name__} {getattr(e, 'code', '')}")
    if anahtar and psn.get("oyun") and not psn.get("hata"):
        try:
            ek += [x for x in ps_kupa.calis(ps, psn, oyun_anahtar or anahtar, AN, saat) if ((ps.get("ayar") or {}).get("bildir") or {}).get("kupa") is not False]
        except Exception as e:
            print(f"[WARN] Kupa odası: {type(e).__name__} {getattr(e, 'code', '')}")
    fiyatlar = takip_fiyatlari(ps, {m.duz(x["ad"]): x for x in eski_fiyat.get("l") or []})
    cikis = cikis_tarihleri(ps, fiyatlar)
    yaz("ps-fiyat", {"l": fiyatlar, "cikis": cikis, "ek": ek_paketler(ps)})
    adlar = [g["name"] for g in ps.get("games") or [] if g.get("name")] + [o["ad"] for o in ps.get("oynanan") or [] if o.get("ad")] + [o["ad"] for o in psn.get("oyun") or []]
    yaz("ps-raf", {"l": raf(adlar, oku("radar/ps-raf").get("l") or [])})
    gonder, sil, plan = zamanla(mesajlar(ps, plus, fiyatlar, cikis, psn) + ek, plan)
    if KISI in bildirim.istemeyenler("eglence"):
        gonder = [g for g in gonder if g[4] == "aylik"]
    n = 0
    for kimlik, an, baslik, metin, _ in gonder:
        try:
            n += bool(bildirim.yolla(KISI, baslik, metin, kanal=os.environ.get("NTFY_TOPIC", ""), an=an, kimlik=kimlik, adres="?open=ps5", oncelik=4))
        except Exception as e:
            plan.pop(kimlik, None)
            print(f"[WARN] Bildirim: {type(e).__name__}")
    for k in sil:
        bildirim.sil(k)
    yaz("ps-durum", {"plan": plan, "anahtarGun": anahtar_gun})
    print(f"Bildirim: {n} sıraya girdi, {len(sil)} geri alındı.")


if __name__ == "__main__":
    main()
