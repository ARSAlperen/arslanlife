#!/usr/bin/env python3
"""ArslanLife güncelleyici (v2) — GitHub ile güvenli eşitleme.

Eski betik masaüstündeki 40 dosyayı GitHub'a olduğu gibi basıyordu. GitHub'da
o arada birleştirilen değişiklikler (Claude PR'ları, Actions verisi) bu yüzden
geri alınabiliyordu. Bu sürüm git kurmadan, yine yalnızca GitHub API ile çalışır
ama önce GitHub'daki son hâli bilir, sadece SENİN değiştirdiğin dosyaları gönderir
ve aynı dosya GitHub'da da değiştiyse durup uyarır.

KOMUTLAR (çift tıklarsan menü açılır):
  python arslanlife_guncelle.py indir          GitHub'daki son hâli klasöre indir + GEMINI_PAKETI.md üret
  python arslanlife_guncelle.py durum          Yerelde ve GitHub'da neyin değiştiğini göster
  python arslanlife_guncelle.py uygula yama.txt   Gemini/Claude'un verdiği yama dosyasını klasöre yaz
  python arslanlife_guncelle.py gonder -m "mesaj" Değişen dosyaları tek commit olarak GitHub'a gönder
  python arslanlife_guncelle.py paket [dosya ...] Gemini paketi üret (dosya verilirse sadece onlar)

SEÇENEKLER:
  --klasor YOL     Uygulama klasörü (varsayılan: ayardaki klasör ya da masaüstü\\arslanlife)
  --no-pause       Sonda "Enter'a bas" beklemesi yapma
  --kontrolsuz     gonder: kalite kontrolü hata verse de gönder (önerilmez)
  --sil            gonder: yerelde silinen dosyaları GitHub'dan da sil

AYAR DOSYASI: kullanıcı klasöründe .arslanlife_ayar.json (depoya GİRMEZ):
  {
    "token": "github_pat_...",        # fine-grained, yalnız arslanlife, Contents: Read and write
    "proxy": "",                      # örn. "http://proxy.sirket.com.tr:8080"; boşsa sistem ayarı
    "curl": "auto",                   # auto | yes | no  (kurumsal ağda curl.exe kullanımı)
    "klasor": "C:\\\\Users\\\\...\\\\Desktop\\\\arslanlife"
  }
Token ortam değişkeninden de okunabilir: ARSLANLIFE_TOKEN veya GITHUB_TOKEN.

YAMA DOSYASI BİÇİMİ (Gemini ve Claude değişiklikleri böyle teslim eder):
  <<<DOSYA js/ornek.js>>>
  ...YENİ dosyanın tam içeriği...
  <<<SON>>>
  <<<DEGISTIR js/var_olan.js>>>
  <<<ESKI>>>
  ...dosyada tam bir kez geçen mevcut satırlar...
  <<<YENI>>>
  ...yerine gelecek satırlar...
  <<<SON>>>
  <<<SIL js/eski.js>>>            (var olanı silmek ya da baştan yazmak için <<<TABAN commit>>> satırı şart)
"""
import argparse
import base64
import datetime
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
import webbrowser

DEPO = "ARSAlperen/arslanlife"
DAL = "main"
API = "https://api.github.com"
SURUM = "2.1.0"

AYAR_YOLU = os.path.join(os.path.expanduser("~"), ".arslanlife_ayar.json")
TABAN_ADI = ".arslanlife_taban.json"
PAKET_ADI = "GEMINI_PAKETI.md"
YEDEK_KLASORU = "_yedek"

# Klasörde olup depoya hiç gönderilmeyenler
ATLA_KLASOR = {".git", YEDEK_KLASORU, "__pycache__", "node_modules", ".vscode", ".idea", ".venv", "venv"}
ATLA_DOSYA = {TABAN_ADI, PAKET_ADI, "desktop.ini", "Thumbs.db", ".DS_Store", "arslanlife_guncelle.py"}
ATLA_DESEN = [re.compile(r"^yama.*\.txt$", re.I), re.compile(r".*\.pyc$"), re.compile(r"^GEMINI_PAKETI.*\.md$")]
# Sadece GitHub Actions'ın yazdığı yerler: yerelden asla gönderilmez
BOT_ONEKLERI = ("data/",)
METIN_UZANTILARI = {".js", ".css", ".html", ".json", ".md", ".py", ".yml", ".yaml", ".txt", ".rules", ".svg", ".webmanifest", ".gitignore"}

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass


class Hata(Exception):
    pass


# ----------------------------------------------------------------- ayarlar
def ayar_oku():
    ayar = {}
    if os.path.exists(AYAR_YOLU):
        with open(AYAR_YOLU, "r", encoding="utf-8") as f:
            ayar = json.load(f)
    tok = os.environ.get("ARSLANLIFE_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if tok:
        ayar["token"] = tok
    return ayar


def ayar_yaz(ayar):
    kayit = {k: v for k, v in ayar.items()}
    with open(AYAR_YOLU, "w", encoding="utf-8") as f:
        json.dump(kayit, f, ensure_ascii=False, indent=2)
    print(f"Ayarlar kaydedildi: {AYAR_YOLU}")


def token_iste(ayar):
    if ayar.get("token"):
        return ayar["token"]
    print("GitHub'a göndermek için token gerekiyor (bir kez sorulur, kullanıcı klasörüne kaydedilir).")
    print("Oluşturma: GitHub > Settings > Developer settings > Fine-grained tokens >")
    print("  Repository access: Only select > arslanlife; Permissions: Contents = Read and write")
    print("Token'ı kopyalayıp buraya yapıştır (sağ tık veya Ctrl+V; yapıştırırken görünür, sonra ekran temizlenir).")
    tok = input("Token: ").strip()
    if os.name == "nt":
        os.system("cls")
    else:
        print("\033[2J\033[H", end="")
    if not tok:
        raise Hata("Token girilmedi.")
    ayar["token"] = tok
    ayar_yaz(ayar)
    return tok


def klasor_bul(arg, ayar):
    if arg:
        yol = os.path.abspath(arg)
        os.makedirs(yol, exist_ok=True)
        return yol
    adaylar = []
    if ayar.get("klasor"):
        adaylar.append(ayar["klasor"])
    betik = os.path.dirname(os.path.abspath(__file__))
    adaylar += [betik, os.path.dirname(betik), os.path.join(betik, "arslanlife"),
                os.path.join(os.path.expanduser("~"), "Desktop", "arslanlife"),
                os.path.join(os.path.expanduser("~"), "OneDrive", "Desktop", "arslanlife"),
                os.path.join(os.path.expanduser("~"), "Masaüstü", "arslanlife")]
    for a in adaylar:
        if a and os.path.isfile(os.path.join(a, "index.html")) and os.path.isdir(os.path.join(a, "js")):
            return os.path.abspath(a)
    if ayar.get("klasor"):
        yol = os.path.abspath(ayar["klasor"])
        os.makedirs(yol, exist_ok=True)
        return yol
    varsayilan = os.path.join(os.path.expanduser("~"), "Desktop", "arslanlife")
    print(f"Uygulama klasörü bulunamadı. Varsayılan: {varsayilan}")
    os.makedirs(varsayilan, exist_ok=True)
    ayar["klasor"] = varsayilan
    ayar_yaz(ayar)
    return varsayilan


# ----------------------------------------------------------------- HTTP (curl.exe veya urllib)
class Ag:
    def __init__(self, ayar):
        self.token = ayar.get("token")
        self.proxy = (ayar.get("proxy") or "").strip()
        mod = (ayar.get("curl") or "auto").lower()
        curl = shutil.which("curl.exe" if os.name == "nt" else "curl")
        self.curl = curl if (mod == "yes" or (mod == "auto" and os.name == "nt")) and curl else None

    def _basliklar(self, ek):
        b = {"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28"}
        if not self.curl:
            b["User-Agent"] = "ArslanLife-Guncelleyici/" + SURUM
        if self.token:
            b["Authorization"] = "Bearer " + self.token
        b.update(ek or {})
        return b

    def _curl(self, yontem, url, veri, basliklar):
        with tempfile.TemporaryDirectory() as tmp:
            cikti = os.path.join(tmp, "cikti")
            bfile = os.path.join(tmp, "basliklar")
            with open(bfile, "w", encoding="utf-8") as f:
                for k, v in basliklar.items():
                    f.write(f"{k}: {v}\n")
            cmd = [self.curl, "-sS", "-L", "-X", yontem, "-H", "@" + bfile, "-o", cikti,
                   "-w", "%{http_code}", "--max-time", "180"]
            if os.name == "nt":
                cmd += ["--ssl-no-revoke", "--proxy-anyauth", "-U", ":"]
            if self.proxy:
                cmd += ["--proxy", self.proxy]
            if veri is not None:
                vfile = os.path.join(tmp, "veri")
                with open(vfile, "wb") as f:
                    f.write(veri)
                cmd += ["--data-binary", "@" + vfile]
            cmd.append(url)
            r = subprocess.run(cmd, capture_output=True)
            kod_txt = r.stdout.decode("ascii", "replace").strip()[-3:]
            govde = b""
            if os.path.exists(cikti):
                with open(cikti, "rb") as f:
                    govde = f.read()
            if r.returncode != 0:
                raise ConnectionError(f"curl {r.returncode}: {r.stderr.decode('utf-8', 'replace').strip()}")
            return int(kod_txt) if kod_txt.isdigit() else 0, govde

    def _urllib(self, yontem, url, veri, basliklar):
        isleyiciler = []
        if self.proxy:
            isleyiciler.append(urllib.request.ProxyHandler({"http": self.proxy, "https": self.proxy}))
        acici = urllib.request.build_opener(*isleyiciler)
        req = urllib.request.Request(url, data=veri, method=yontem, headers=basliklar)
        try:
            with acici.open(req, timeout=180) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            return e.code, e.read()
        except urllib.error.URLError as e:
            raise ConnectionError(str(e.reason))

    def istek(self, yontem, yol, govde=None, basliklar=None, ham=False):
        url = yol if yol.startswith("http") else API + yol
        veri = None
        b = self._basliklar(basliklar)
        if govde is not None:
            veri = json.dumps(govde).encode("utf-8")
            b["Content-Type"] = "application/json"
        for deneme in range(3):
            try:
                kod, cevap = (self._curl if self.curl else self._urllib)(yontem, url, veri, b)
            except ConnectionError as e:
                kod, cevap = -1, str(e).encode()
            proxy_sayfasi = kod in (401, 403, 502, 503) and cevap.lstrip()[:15].lower().startswith((b"<html", b"<!doctype"))
            if kod == 407 or kod == -1 or proxy_sayfasi:
                if proxy_sayfasi:
                    metin = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", cevap.decode("utf-8", "replace"), flags=re.S | re.I)
                    metin = " ".join(re.sub(r"<[^>]+>", " ", metin).split())[:400]
                    print(f"\nGitHub'a değil, kurumsal proxy/güvenlik duvarına ulaşıldı (HTTP {kod}): {metin}")
                else:
                    print(f"\nAğ/proxy hatası ({'407 proxy kimlik' if kod == 407 else cevap.decode('utf-8', 'replace')[:200]}).")
                if deneme < 2:
                    print("Kurumsal proxy oturumu düşmüş olabilir. Tarayıcı açılıyor; sayfa yüklenince buraya dön.")
                    try:
                        webbrowser.open("https://github.com/" + DEPO)
                    except Exception:
                        pass
                    time.sleep(12)
                    continue
                raise Hata("Ağa ulaşılamadı. Proxy ayarını (.arslanlife_ayar.json > proxy) kontrol et.")
            break
        if ham:
            if kod >= 400:
                raise Hata(f"GitHub {kod}: {cevap[:300].decode('utf-8', 'replace')}")
            return cevap
        try:
            js = json.loads(cevap.decode("utf-8")) if cevap else {}
        except ValueError:
            js = {"ham": cevap[:300].decode("utf-8", "replace")}
        if kod >= 400:
            mesaj = js.get("message") if isinstance(js, dict) else str(js)
            if kod in (401, 403) and self.token:
                mesaj += " (token geçersiz, süresi dolmuş ya da yetkisi yetersiz olabilir)"
            raise Hata(f"GitHub {kod}: {mesaj}")
        return js


# ----------------------------------------------------------------- yardımcılar
def blob_sha(veri):
    return hashlib.sha1(b"blob %d\0" % len(veri) + veri).hexdigest()


def metin_mi(yol):
    return os.path.splitext(yol)[1].lower() in METIN_UZANTILARI or os.path.basename(yol).startswith(".")


def normal(yol, veri):
    return veri.replace(b"\r\n", b"\n") if metin_mi(yol) else veri


def atlanir_mi(rel):
    parcalar = rel.split("/")
    if any(p in ATLA_KLASOR for p in parcalar[:-1]):
        return True
    ad = parcalar[-1]
    if len(parcalar) == 1 and ad in ATLA_DOSYA:
        return True
    if ad in ("desktop.ini", "Thumbs.db", ".DS_Store"):
        return True
    return any(d.match(ad) for d in ATLA_DESEN)


def bot_dosyasi(rel):
    return rel.startswith(BOT_ONEKLERI)


def yerel_dosyalar(klasor):
    sonuc = {}
    for kok, dizinler, dosyalar in os.walk(klasor):
        dizinler[:] = [d for d in dizinler if d not in ATLA_KLASOR]
        for ad in dosyalar:
            tam = os.path.join(kok, ad)
            rel = os.path.relpath(tam, klasor).replace(os.sep, "/")
            if atlanir_mi(rel):
                continue
            sonuc[rel] = tam
    return sonuc


def oku_bayt(yol):
    with open(yol, "rb") as f:
        return f.read()


def yerel_farkli_mi(rel, tam, beklenen_sha):
    if not beklenen_sha:
        return True
    ham = oku_bayt(tam)
    return blob_sha(ham) != beklenen_sha and blob_sha(normal(rel, ham)) != beklenen_sha


def taban_oku(klasor):
    yol = os.path.join(klasor, TABAN_ADI)
    if not os.path.exists(yol):
        return None
    with open(yol, "r", encoding="utf-8") as f:
        return json.load(f)


def taban_yaz(klasor, sha, agac):
    with open(os.path.join(klasor, TABAN_ADI), "w", encoding="utf-8") as f:
        json.dump({"sha": sha, "tarih": datetime.datetime.now().isoformat(timespec="seconds"),
                   "dosyalar": {p: v["sha"] for p, v in agac.items()}}, f, indent=1, sort_keys=True)


def uzak_bas(ag):
    return ag.istek("GET", f"/repos/{DEPO}/git/ref/heads/{DAL}")["object"]["sha"]


def uzak_agac(ag, commit_sha):
    tree = ag.istek("GET", f"/repos/{DEPO}/git/commits/{commit_sha}")["tree"]["sha"]
    js = ag.istek("GET", f"/repos/{DEPO}/git/trees/{tree}?recursive=1")
    if js.get("truncated"):
        raise Hata("GitHub dosya ağacı kesik döndü; depo çok büyümüş olabilir.")
    return {e["path"]: {"sha": e["sha"], "mode": e["mode"]} for e in js["tree"] if e["type"] == "blob"}, tree


def yedekle(klasor, dosyalar, neden):
    if not dosyalar:
        return None
    hedef = os.path.join(klasor, YEDEK_KLASORU, datetime.datetime.now().strftime("%Y%m%d-%H%M%S"))
    for rel in dosyalar:
        kaynak = os.path.join(klasor, rel.replace("/", os.sep))
        if os.path.exists(kaynak):
            yol = os.path.join(hedef, rel.replace("/", os.sep))
            os.makedirs(os.path.dirname(yol), exist_ok=True)
            shutil.copy2(kaynak, yol)
    with open(os.path.join(hedef, "NEDEN.txt"), "w", encoding="utf-8") as f:
        f.write(neden + "\n\n" + "\n".join(dosyalar) + "\n")
    return hedef


def degisiklikler(klasor, taban):
    """Tabana göre yerel değişiklikler: (degisen, yeni, silinen)."""
    tdos = taban["dosyalar"]
    yerel = yerel_dosyalar(klasor)
    degisen, yeni = [], []
    for rel, tam in sorted(yerel.items()):
        if rel in tdos:
            if yerel_farkli_mi(rel, tam, tdos[rel]):
                degisen.append(rel)
        else:
            yeni.append(rel)
    silinen = sorted(p for p in tdos if p not in yerel and not atlanir_mi(p))
    return degisen, yeni, silinen


# ----------------------------------------------------------------- komutlar
def komut_indir(ag, klasor, args):
    print(f"GitHub'daki son hâl alınıyor ({DEPO}@{DAL})...")
    sha = uzak_bas(ag)
    agac, _ = uzak_agac(ag, sha)
    taban = taban_oku(klasor)
    yerel = yerel_dosyalar(klasor)

    korunan, cakisan = set(), []
    if taban:
        degisen, yeni, _ = degisiklikler(klasor, taban)
        for rel in degisen + yeni:
            uzak = agac.get(rel)
            uzak_degisti = (uzak or {}).get("sha") != taban["dosyalar"].get(rel)
            if uzak is None or not uzak_degisti:
                korunan.add(rel)            # sadece sende değişti: dokunma
            elif yerel_farkli_mi(rel, yerel[rel], uzak["sha"]):
                cakisan.append(rel)          # ikisi de değişti: yedekle, GitHub'ınkini al
    else:
        cakisan = [r for r, t in yerel.items() if r in agac and not bot_dosyasi(r) and yerel_farkli_mi(r, t, agac[r]["sha"])]
        if cakisan:
            print("İlk eşitleme: GitHub'dan farklı olan yerel dosyalar yedeklenip GitHub hâli alınacak.")

    yedek = yedekle(klasor, cakisan, f"indir ({sha[:7]}) öncesi yerel kopyalar. GitHub'daki hâl bunların üzerine yazıldı.")

    # codeload.github.com (zip arşivi) kurumsal ağlarda engelli olabiliyor; bu yüzden yalnızca
    # api.github.com kullanılır ve sadece yerelde farklı olan dosyalar tek tek indirilir.
    token_iste(ag.ayar)
    ag.token = ag.ayar["token"]
    indirilecek = []
    for rel, bilgi in sorted(agac.items()):
        if rel in korunan:
            continue
        tam = os.path.join(klasor, rel.replace("/", os.sep))
        if os.path.exists(tam):
            ham = oku_bayt(tam)
            if blob_sha(ham) == bilgi["sha"] or blob_sha(normal(rel, ham)) == bilgi["sha"]:
                continue
        indirilecek.append(rel)
    print(f"{len(indirilecek)} dosya indirilecek ({len(agac) - len(indirilecek)} dosya zaten güncel).")
    yazilan = 0
    for i, rel in enumerate(indirilecek, 1):
        veri = ag.istek("GET", f"/repos/{DEPO}/git/blobs/{agac[rel]['sha']}",
                        basliklar={"Accept": "application/vnd.github.raw+json"}, ham=True)
        if blob_sha(veri) != agac[rel]["sha"]:
            raise Hata(f"{rel} bozuk indi (özet uyuşmuyor), tekrar dene.")
        hedef = os.path.join(klasor, rel.replace("/", os.sep))
        os.makedirs(os.path.dirname(hedef), exist_ok=True)
        with open(hedef, "wb") as f:
            f.write(veri)
        yazilan += 1
        if i % 10 == 0 or i == len(indirilecek):
            print(f"   {i}/{len(indirilecek)}")

    silinen = []
    if taban:
        for rel in taban["dosyalar"]:
            if rel not in agac and rel in yerel and rel not in korunan:
                os.remove(yerel[rel])
                silinen.append(rel)

    taban_yaz(klasor, sha, agac)
    print(f"Tamam: {sha[:7]} indirildi. {yazilan} dosya yazıldı, {len(silinen)} dosya silindi.")
    if korunan:
        print(f"Senin henüz göndermediğin {len(korunan)} değişiklik korundu: {', '.join(sorted(korunan))}")
    if cakisan:
        print(f"DİKKAT: {len(cakisan)} dosya hem sende hem GitHub'da değişmişti. GitHub hâli alındı, seninki yedeklendi:")
        print("   " + yedek)
        for r in cakisan:
            print("   - " + r)
    komut_paket(ag, klasor, args, sessiz=True)


def komut_durum(ag, klasor, args):
    taban = taban_oku(klasor)
    if not taban:
        print("Bu klasör henüz eşitlenmemiş. Önce 'indir' çalıştır.")
        return
    degisen, yeni, silinen = degisiklikler(klasor, taban)
    print(f"Taban: {taban['sha'][:7]} ({taban.get('tarih', '?')})")
    print(f"Yerel değişiklikler: {len(degisen)} değişen, {len(yeni)} yeni, {len(silinen)} silinen")
    for r in degisen:
        print(("   ~ " + r) + ("   [bot dosyası, gönderilmez]" if bot_dosyasi(r) else ""))
    for r in yeni:
        print(("   + " + r) + ("   [bot dosyası, gönderilmez]" if bot_dosyasi(r) else ""))
    for r in silinen:
        print("   - " + r)
    try:
        sha = uzak_bas(ag)
    except Hata as e:
        print(f"GitHub'a ulaşılamadı: {e}")
        return
    if sha == taban["sha"]:
        print("GitHub: tabandan beri değişiklik yok.")
        return
    agac, _ = uzak_agac(ag, sha)
    uzak_deg = sorted(p for p in set(agac) | set(taban["dosyalar"])
                      if (agac.get(p) or {}).get("sha") != taban["dosyalar"].get(p))
    kod = [p for p in uzak_deg if not bot_dosyasi(p)]
    print(f"GitHub'da yeni commit var ({sha[:7]}): {len(kod)} kod dosyası, {len(uzak_deg) - len(kod)} bot verisi değişti.")
    for p in kod:
        print("   * " + p)
    cak = sorted(set(kod) & set(degisen + yeni + silinen))
    if cak:
        print(f"ÇAKIŞMA riski: {', '.join(cak)}. Göndermeden önce 'indir' çalıştır ve değişikliğini yeni hâle tekrar uygula.")
    elif kod:
        print("Çakışma yok; 'gonder' bu değişikliklerin üstüne güvenle ekler. Yine de önce 'indir' önerilir.")


BLOK_DESENI = re.compile(
    r"^<<<DOSYA[ \t]+(?P<dyol>.+?)>>>\n(?P<icerik>.*?)^<<<SON>>>[ \t]*$"
    r"|^<<<DEGISTIR[ \t]+(?P<gyol>.+?)>>>\n<<<ESKI>>>\n(?P<eski>.*?)^<<<YENI>>>\n(?P<yeni>.*?)^<<<SON>>>[ \t]*$"
    r"|^<<<SIL[ \t]+(?P<syol>.+?)>>>[ \t]*$"
    r"|^<<<TABAN[ \t]+(?P<taban>[0-9a-fA-F]{7,40})>>>[ \t]*$",
    re.S | re.M)
# Sürüm etiketleri her sürümde bütün dosyalarda değişir; karşılaştırırken yok sayılır
SURUM_DESENI = re.compile(r'\?v=[0-9][0-9A-Za-z.\-]*|(?:APP_VERSION\s*=\s*|CACHE_NAME\s*=\s*)"[^"]*"'
                          r'|(?<=id="appVersionBadge")[^\n]*')


def citsiz(icerik):
    """Blok içine yanlışlıkla konan ``` satırlarını atar."""
    satirlar = icerik.split("\n")
    if satirlar and re.fullmatch(r"```[\w.+-]*", satirlar[0].strip()):
        son = len(satirlar) - 1
        while son > 0 and not satirlar[son].strip():
            son -= 1
        if satirlar[son].strip() == "```":
            return "\n".join(satirlar[1:son]) + "\n"
    return icerik


def yama_coz(metin):
    """(işlemler, taban commit ya da None). İşlem: (tür, yol, yeni içerik, eski parça)."""
    metin = metin.replace("\r\n", "\n")
    islemler, taban, disarida, son = [], None, [], 0
    for m in BLOK_DESENI.finditer(metin):
        disarida.append(metin[son:m.start()])
        son = m.end()
        if m["dyol"]:
            islemler.append(("yaz", m["dyol"].strip(), citsiz(m["icerik"]), None))
        elif m["gyol"]:
            islemler.append(("degistir", m["gyol"].strip(), citsiz(m["yeni"]), citsiz(m["eski"])))
        elif m["syol"]:
            islemler.append(("sil", m["syol"].strip(), None, None))
        else:
            taban = m["taban"]
    disarida.append(metin[son:])
    if re.search(r"^<<<(DOSYA|DEGISTIR|ESKI|YENI|SON)\b", "".join(disarida), re.M):
        raise Hata("Yamada yarım kalmış ya da biçimi bozuk bir blok var (cevap kesilmiş olabilir). "
                   "Hiçbir dosyaya dokunulmadı; Gemini'den yamayı eksiksiz yeniden iste.")
    return islemler, taban


def parca_degistir(rel, metin, eski, yeni):
    """Dosyada tam bir kez geçen 'eski' parçayı 'yeni' ile değiştirir. None: zaten uygulanmış."""
    if not eski.strip():
        raise Hata(f"{rel}: ESKI bölümü boş.")
    kalip = r"\?v=[0-9][0-9A-Za-z.\-]*".join(re.escape(p) for p in re.split(r"\?v=[0-9][0-9A-Za-z.\-]*", eski))
    yerler = list(re.finditer(kalip, metin))
    uzun = len(yeni.strip()) >= 60 or yeni.strip().count("\n") >= 2
    if uzun and yeni in metin and (eski in yeni or not yerler):
        return None
    if len(yerler) != 1:
        neden = "bulunamadı (dosya bu arada değişmiş olabilir)" if not yerler else f"{len(yerler)} yerde geçiyor"
        raise Hata(f"{rel}: ESKI parçası {neden}. Hiçbir dosyaya dokunulmadı. "
                   "Gemini'ye dosyanın güncel hâlini okutup yamayı yeniden iste. Parçanın başı:\n   "
                   + eski.strip().split("\n")[0][:120])
    return metin[:yerler[0].start()] + yeni + metin[yerler[0].end():]


def tam_dosya_denetimi(ag, klasor, rel, taban):
    """Var olan bir dosya baştan yazılacak ya da silinecekse: yama güncel koddan mı üretilmiş?"""
    if not taban:
        raise Hata(f"{rel} zaten var, ama yama onu baştan yazıyor (ya da siliyor) ve <<<TABAN>>> satırı yok.\n"
                   "Başkasının işi silinebilir, bu yüzden durdum. Gemini'den <<<DEGISTIR>>> bloğu iste.")
    bas = uzak_bas(ag)
    simdi, _ = uzak_agac(ag, bas)
    eski_sha = ag.istek("GET", f"/repos/{DEPO}/commits/{taban}")["sha"]
    once, _ = uzak_agac(ag, eski_sha)
    a, b = once.get(rel, {}).get("sha"), simdi.get(rel, {}).get("sha")
    if a != b and a and b:
        ham = {"Accept": "application/vnd.github.raw+json"}
        metinler = [SURUM_DESENI.sub("", ag.istek("GET", f"/repos/{DEPO}/git/blobs/{x}", basliklar=ham, ham=True)
                                     .decode("utf-8", "replace")) for x in (a, b)]
        if metinler[0] == metinler[1]:
            return
    if a != b:
        raise Hata(f"{rel}: Gemini bu dosyayı eski koddan ({taban[:7]}) üretmiş, GitHub'da o zamandan beri değişti.\n"
                   "Uygulansaydı aradaki iş silinirdi. Gemini'ye güncel kodu okutup yeniden iste.")
    # Klasör GitHub'dan geride ise de eski hâlin üzerine yazılmış olur
    yerel = (taban_oku(klasor) or {}).get("dosyalar", {}).get(rel)
    if yerel != b:
        raise Hata(f"Klasörün {rel} için güncel değil. Önce 'indir' çalıştır, sonra yamayı yeniden uygula.")


def guvenli_yol(klasor, rel):
    rel = rel.strip().strip("`").replace("\\", "/")
    while rel.startswith("./"):
        rel = rel[2:]
    if not rel or rel.startswith("/") or ":" in rel or ".." in rel.split("/"):
        raise Hata(f"Geçersiz dosya yolu: {rel}")
    return rel, os.path.join(klasor, rel.replace("/", os.sep))


def komut_uygula(ag, klasor, args):
    if not args.dosya:
        raise Hata("Kullanım: uygula yama.txt")
    yama = args.dosya[0]
    if not os.path.isabs(yama) and not os.path.exists(yama):
        yama = os.path.join(klasor, yama)
    with open(yama, "r", encoding="utf-8-sig") as f:
        islemler, taban = yama_coz(f.read())
    if not islemler:
        raise Hata("Yama dosyasında <<<DOSYA>>>, <<<DEGISTIR>>> ya da <<<SIL>>> bloğu bulunamadı.")

    # Önce her şey bellekte hazırlanır; tek bir blok bile uymazsa hiçbir dosyaya dokunulmaz
    sonuc = {}
    for islem, yol, yeni, eski in islemler:
        rel, tam = guvenli_yol(klasor, yol)
        if rel in sonuc:
            metin = sonuc[rel]
        elif os.path.exists(tam):
            with open(tam, "r", encoding="utf-8", errors="surrogateescape") as f:
                metin = f.read()
        else:
            metin = None
        if islem == "degistir":
            if metin is None:
                raise Hata(f"{rel}: değiştirilecek dosya yok. Yeni dosya <<<DOSYA>>> ile verilir.")
            degisen = parca_degistir(rel, metin, eski, yeni)
            if degisen is None:
                print(f"   = {rel}: bu parça zaten uygulanmış")
                continue
            sonuc[rel] = degisen
        elif islem == "sil":
            if metin is not None:
                tam_dosya_denetimi(ag, klasor, rel, taban)
                sonuc[rel] = None
        else:
            if not yeni.endswith("\n"):
                yeni += "\n"
            if metin is not None and metin != yeni:
                tam_dosya_denetimi(ag, klasor, rel, taban)
            sonuc[rel] = yeni
    if not sonuc:
        print("Uygulanacak yeni bir şey yok.")
        return

    yedek = yedekle(klasor, list(sonuc), f"'{os.path.basename(yama)}' uygulanmadan önceki hâller.")
    for rel, icerik in sonuc.items():
        _, tam = guvenli_yol(klasor, rel)
        if icerik is None:
            os.remove(tam)
            print(f"   - {rel} silindi")
            continue
        os.makedirs(os.path.dirname(tam), exist_ok=True)
        with open(tam, "w", encoding="utf-8", errors="surrogateescape", newline="\n") as f:
            f.write(icerik)
        print(f"   ~ {rel} yazıldı")
    if yedek:
        print(f"Önceki hâller yedeklendi: {yedek}")
    print("\nKalite kontrolü:")
    kalite(klasor)
    print("\nHer şey yolundaysa: python tools/surum_ver.py X.Y.Z \"ne değişti\", sonra gonder -m \"ne değişti\"")


def kalite(klasor):
    betik = os.path.join(klasor, "tools", "kalite_kontrol.py")
    if not os.path.exists(betik):
        print("tools/kalite_kontrol.py bulunamadı, kontrol atlandı.")
        return True
    r = subprocess.run([sys.executable, betik])
    return r.returncode == 0


def komut_gonder(ag, klasor, args):
    taban = taban_oku(klasor)
    if not taban:
        raise Hata("Bu klasör henüz eşitlenmemiş. Önce 'indir' çalıştır (yerel değişikliklerin yedeklenir).")
    degisen, yeni, silinen = degisiklikler(klasor, taban)
    bot = [r for r in degisen + yeni if bot_dosyasi(r)]
    gonderilecek = [r for r in degisen + yeni if not bot_dosyasi(r)]
    silinecek = [r for r in silinen if not bot_dosyasi(r)] if args.sil else []
    if bot:
        print(f"Not: {len(bot)} bot verisi dosyası (data/) gönderilmeyecek; onları GitHub Actions yönetir.")
    if silinen and not args.sil:
        print(f"Not: yerelde silinmiş {len(silinen)} dosya var, GitHub'da kalacak (silmek için --sil): {', '.join(silinen)}")
    if not gonderilecek and not silinecek:
        print("Gönderilecek değişiklik yok.")
        return
    print("Gönderilecekler:")
    for r in gonderilecek:
        print(("   ~ " if r in degisen else "   + ") + r)
    for r in silinecek:
        print("   - " + r)

    kod_degisti = any(r.endswith((".js", ".html", ".css")) for r in gonderilecek)
    if kod_degisti and "js/state.js" not in gonderilecek:
        print("UYARI: Kod değişti ama js/state.js (APP_VERSION) değişmedi. Sürüm yükseltmeyi unuttun mu?")
        print("       python tools/surum_ver.py X.Y.Z \"açıklama\"")

    print("\nKalite kontrolü:")
    if not kalite(klasor) and not args.kontrolsuz:
        raise Hata("Kalite kontrolü hata verdi, gönderim durduruldu. Hataları düzelt ya da --kontrolsuz kullan.")

    token_iste(ag.ayar)
    ag.token = ag.ayar["token"]

    sha = uzak_bas(ag)
    agac, agac_sha = uzak_agac(ag, sha)
    if sha != taban["sha"]:
        cak = []
        for r in gonderilecek + silinecek:
            uzak = (agac.get(r) or {}).get("sha")
            if uzak != taban["dosyalar"].get(r):
                if r in silinecek or yerel_farkli_mi(r, os.path.join(klasor, r.replace("/", os.sep)), uzak):
                    cak.append(r)
        if cak:
            raise Hata("GitHub'da bu dosyalar senden sonra değişmiş, üzerine yazmamak için durdum:\n   "
                       + "\n   ".join(cak)
                       + "\nÇözüm: 'indir' çalıştır (seninkiler _yedek'e alınır), değişikliğini yeni hâle tekrar uygula, sonra gönder.")
        print(f"GitHub'da {sha[:7]} yeni commit'i var ama dosyalarınla çakışmıyor; üstüne ekleniyor.")

    girdiler = []
    for r in gonderilecek:
        veri = normal(r, oku_bayt(os.path.join(klasor, r.replace("/", os.sep))))
        mod = (agac.get(r) or {}).get("mode", "100644")
        try:
            girdiler.append({"path": r, "mode": mod, "type": "blob", "content": veri.decode("utf-8")})
        except UnicodeDecodeError:
            blob = ag.istek("POST", f"/repos/{DEPO}/git/blobs", {"content": base64.b64encode(veri).decode(), "encoding": "base64"})
            girdiler.append({"path": r, "mode": mod, "type": "blob", "sha": blob["sha"]})
    for r in silinecek:
        if r in agac:
            girdiler.append({"path": r, "mode": agac[r]["mode"], "type": "blob", "sha": None})

    yeni_agac = ag.istek("POST", f"/repos/{DEPO}/git/trees", {"base_tree": agac_sha, "tree": girdiler})
    mesaj = args.mesaj or f"Yerel güncelleme: {len(gonderilecek)} dosya"
    mesaj += "\n\n" + "\n".join(gonderilecek + [r + " (silindi)" for r in silinecek]) + "\n\nGönderen: arslanlife_guncelle.py " + SURUM
    commit = ag.istek("POST", f"/repos/{DEPO}/git/commits", {"message": mesaj, "tree": yeni_agac["sha"], "parents": [sha]})
    try:
        ag.istek("PATCH", f"/repos/{DEPO}/git/refs/heads/{DAL}", {"sha": commit["sha"], "force": False})
    except Hata as e:
        if "422" in str(e):
            raise Hata("Tam bu sırada GitHub'a başka bir commit geldi (muhtemelen Actions). Komutu tekrar çalıştır.")
        raise
    yeni_dosyalar, _ = uzak_agac(ag, commit["sha"])
    taban_yaz(klasor, commit["sha"], yeni_dosyalar)
    print(f"\nGönderildi: {commit['sha'][:7]}  https://github.com/{DEPO}/commit/{commit['sha']}")
    print("Canlı sitenin güncellenmesi 1-2 dakika sürer: https://arsalperen.github.io/arslanlife/")
    komut_paket(ag, klasor, args, sessiz=True)


def dil(rel):
    return {".js": "javascript", ".py": "python", ".html": "html", ".css": "css", ".json": "json",
            ".yml": "yaml", ".yaml": "yaml", ".md": "markdown", ".rules": "javascript"}.get(os.path.splitext(rel)[1], "")


def komut_paket(ag, klasor, args, sessiz=False):
    secili = [] if sessiz else [a.replace("\\", "/") for a in (args.dosya or [])]
    taban = taban_oku(klasor) or {}
    yerel = yerel_dosyalar(klasor)
    degisen, yeni, _ = degisiklikler(klasor, taban) if taban else ([], [], [])
    parca = [f"# ArslanLife — Gemini paketi\n",
             f"- Oluşturma: {datetime.datetime.now():%Y-%m-%d %H:%M}",
             f"- GitHub tabanı: `{(taban.get('sha') or '?')[:7]}` ({DEPO}@{DAL})",
             f"- Henüz gönderilmemiş yerel değişiklikler: {', '.join(degisen + yeni) or 'yok'}",
             f"- Kapsam: {'seçili dosyalar' if secili else 'tüm kaynak kod'}\n",
             "Bu paket, depodaki güncel hâlin birebir kopyasıdır. Önce AI_KURALLARI.md ve PROJE_DURUMU.md bölümlerini oku.\n"]
    for doc in ("AI_KURALLARI.md", "PROJE_DURUMU.md"):
        if doc in yerel:
            parca.append(f"\n---\n\n<!-- {doc} -->\n" + oku_bayt(yerel[doc]).decode("utf-8", "replace"))
    parca.append("\n---\n\n## Dosya ağacı\n```")
    for rel in sorted(yerel):
        parca.append(f"{rel}  ({os.path.getsize(yerel[rel]) // 1024} KB)")
    parca.append("```\n\n## Dosyalar\n")
    for rel in sorted(yerel):
        if rel in ("AI_KURALLARI.md", "PROJE_DURUMU.md") or bot_dosyasi(rel) or not metin_mi(rel):
            continue
        if secili and rel not in secili:
            continue
        icerik = oku_bayt(yerel[rel]).decode("utf-8", "replace").replace("\r\n", "\n")
        parca.append(f"### `{rel}`\n````{dil(rel)}\n{icerik.rstrip()}\n````\n")
    hedef = os.path.join(klasor, PAKET_ADI)
    with open(hedef, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(parca))
    kb = os.path.getsize(hedef) // 1024
    print(f"Gemini paketi hazır: {hedef} ({kb} KB). Bunu Gemini'ye dosya olarak yükle.")
    if kb > 1500 and not secili:
        print("İpucu: paket büyük. Sadece ilgili modüller için: paket js/spor.js js/state.js")


# ----------------------------------------------------------------- giriş
def menu():
    print(f"\nArslanLife güncelleyici {SURUM}")
    print("  1) GitHub'dan güncel hâli indir (+ Gemini paketi)")
    print("  2) Durumu göster")
    print("  3) Yama dosyasını uygula (yama.txt)")
    print("  4) Değişiklikleri GitHub'a gönder")
    print("  5) Gemini paketi oluştur")
    print("  0) Çık")
    secim = input("Seçim: ").strip()
    if secim == "3":
        return ["uygula", input("Yama dosyası [yama.txt]: ").strip() or "yama.txt"]
    if secim == "4":
        m = input("Commit mesajı (ne değişti?): ").strip()
        return ["gonder"] + (["-m", m] if m else [])
    return {"1": ["indir"], "2": ["durum"], "5": ["paket"]}.get(secim)


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    etkilesimli = not argv or argv == ["--no-pause"]
    if etkilesimli:
        secim = menu()
        if not secim:
            return 0
        argv = secim + argv
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("komut", choices=["indir", "durum", "uygula", "gonder", "paket"])
    ap.add_argument("dosya", nargs="*")
    ap.add_argument("-m", "--mesaj", default="")
    ap.add_argument("--klasor")
    ap.add_argument("--no-pause", action="store_true")
    ap.add_argument("--kontrolsuz", action="store_true")
    ap.add_argument("--sil", action="store_true")
    args = ap.parse_args(argv)

    kod = 0
    try:
        ayar = ayar_oku()
        klasor = klasor_bul(args.klasor, ayar)
        print(f"Klasör: {klasor}")
        ag = Ag(ayar)
        ag.ayar = ayar
        {"indir": komut_indir, "durum": komut_durum, "uygula": komut_uygula,
         "gonder": komut_gonder, "paket": komut_paket}[args.komut](ag, klasor, args)
    except Hata as e:
        print(f"\nDURDU: {e}")
        kod = 1
    except KeyboardInterrupt:
        print("\nİptal edildi.")
        kod = 1
    if not args.no_pause and (etkilesimli or os.name == "nt"):
        try:
            input("\nKapatmak için Enter'a bas...")
        except EOFError:
            pass
    return kod


if __name__ == "__main__":
    sys.exit(main())
