// ArslanLife bildirim iletici (Cloudflare Worker, ücretsiz plan). Uygulama ve GitHub betikleri buraya yazar,
// buradan telefona web push olarak gider. Tek nesne (Kutu) kayıtlı telefonları ve saatli bildirimleri tutar.
// İstek: POST, gövde JSON metni, her istekte "anahtar" (rooms/{oda}/radar/bildirim belgesinden okunur).
//   { is: "kaydol", kisi, abonelik }          telefonu ekler
//   { is: "cik", uc }                         telefonu çıkarır
//   { is: "yolla", l: [{ kime, baslik, metin, id?, an?, adres?, sessiz?, rozet? }] }   an: saniye; aynı id öncekinin yerine geçer
//   { is: "sil", l: [id] }                    sıradakini çıkarır
//   { is: "durum" }                           kişi başına telefon sayısı
//   { is: "gelen", kisi }                    o kişinin telefonuna son üç günde ulaşan bildirimler (js/gelen.js, uygulamanın tepesindeki zil)
//   { is: "ucak", lat, lon }                  o bölgedeki uçaklar (js/ucak.js); açık uçuş ağlarından okunur, konum saklanmaz
//   { is: "pencere-yaz", kisi, ad, govde }    ana ekran penceresinin verisi ya da resmi (js/ev-pencere.js)
//   { is: "pencere-izin", kisi }              o kişinin penceresini okuyan anahtarı verir
//   { is: "pencere", kisi, izin, ad }         pencereyi okur, "gelen" o kişinin son üç bildirimidir. "anahtar" istemez: Scriptable'a kopyalanan izin yalnız bunu açar
//   { is: "kapi-ac|kapi-kapat|kapi-yaz|kapi-al|kapi-cagri|kapi-ver|kapi-tamam|kapi-kod|kapi-karar|birak-ekle|birak-sil", kisi }   JARVIS kapısı (jarvis.js)
//   { is: "urun-ara", q } / { is: "urun-oku", url }   satın alma: fiyat sitesindeki gerçek adaylar, mağaza sayfasındaki ürün (urun.js)
// POST /j/{kişi}/{izin}: telefon kestirmesi. Gövdesi düz yazıdır, cevabı da; "anahtar" istemez, izin yalnız konuşmayı açar.
import { DurableObject } from "cloudflare:workers";
import { tabloKur, kapiAc, kapiKapat, kapiYaz, kapiAl, kapiTamam, kapiVer, birakEkle, birakSil, birakAn, birakCalistir, videoEkle, kodOku, kodAn, kodKarar, kodCalistir, konus } from "./jarvis.js";
import { videoKimligi } from "./video.js";
import { urunAra, urunOku } from "./urun.js";

const UYGULAMA = "https://arsalperen.github.io/arslanlife/";
const PUSH_YERI = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const BASLIK = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Cache-Control": "no-store" };
const EN_COK_SIRA = 400, EN_COK_GOVDE = 420000, EN_UZAK = 8 * 86400, GELEN_GUN = 3, EN_COK_GELEN = 60;

const yaz = new TextEncoder();
const kisalt = (s, n) => String(s ?? "").trim().slice(0, n);
const kisiMi = (s) => /^[a-z]{2,20}$/.test(String(s));
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64Coz = (s) => Uint8Array.from(atob(String(s).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const birlestir = (...l) => { const o = new Uint8Array(l.reduce((t, x) => t + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; };

async function hkdf(tuz, gizli, bilgi, boy) {
  const k = await crypto.subtle.importKey("raw", gizli, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: tuz, info: bilgi }, k, boy * 8));
}
// RFC 8291: içerik yalnız o telefonun açabileceği anahtarla şifrelenir, Apple ya da Google okuyamaz.
async function sifrele(metin, p256dh, auth) {
  const telefon = b64Coz(p256dh), ikili = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const acik = new Uint8Array(await crypto.subtle.exportKey("raw", ikili.publicKey)), tuz = crypto.getRandomValues(new Uint8Array(16));
  const ortak = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", telefon, { name: "ECDH", namedCurve: "P-256" }, false, []) }, ikili.privateKey, 256));
  const ikm = await hkdf(b64Coz(auth), ortak, birlestir(yaz.encode("WebPush: info\0"), telefon, acik), 32);
  const cek = await hkdf(tuz, ikm, yaz.encode("Content-Encoding: aes128gcm\0"), 16), nonce = await hkdf(tuz, ikm, yaz.encode("Content-Encoding: nonce\0"), 12);
  const k = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const govde = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, birlestir(yaz.encode(metin), new Uint8Array([2]))));
  return birlestir(tuz, new Uint8Array([0, 0, 16, 0, acik.length]), acik, govde);
}
// RFC 8292: gönderenin kimliği.
async function kimlik(uc, env) {
  const bas = b64(yaz.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const orta = b64(yaz.encode(JSON.stringify({ aud: new URL(uc).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: UYGULAMA })));
  const k = await crypto.subtle.importKey("jwk", JSON.parse(env.VAPID_OZEL), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const imza = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, yaz.encode(`${bas}.${orta}`));
  return `vapid t=${bas}.${orta}.${b64(imza)}, k=${env.VAPID_ACIK}`;
}
async function ayniMi(a, b) {
  const [x, y] = await Promise.all([a, b].map(s => crypto.subtle.digest("SHA-256", yaz.encode(String(s)))));
  const p = new Uint8Array(x), q = new Uint8Array(y);
  let f = 0;
  for (let i = 0; i < p.length; i++) f |= p[i] ^ q[i];
  return f === 0;
}

// Gece bildirim gelmez: 23:00'ten 08:00'e (cumartesi ve pazar sabahı 10:00'a) kadar oluşan, aralık bitince gider.
// Kişinin saatini kendi seçtikleri (hatırlatma, ilaç, saatli iş, sayaç, çıkış saati) ve acil olanlar beklemez.
const SAATI_SECILI = /^(hatirla|kapi|mutfak|koc|sofra|yol)-/;
// Aralıktaysa bitiş anı (saniye), değilse 0. Türkiye saati (UTC+3).
function geceSonu(sn) {
  const d = new Date((sn + 3 * 3600) * 1000), saat = d.getUTCHours();
  if (saat >= 23) d.setUTCDate(d.getUTCDate() + 1);
  const son = [0, 6].includes(d.getUTCDay()) ? 10 : 8;
  if (saat < 23 && saat >= son) return 0;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), son - 3) / 1000;
}

export class Kutu extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.yolda = new Set();
    this.sql.exec("CREATE TABLE IF NOT EXISTS telefon (uc TEXT PRIMARY KEY, kisi TEXT, p256dh TEXT, auth TEXT, ts INTEGER)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS pencere (ad TEXT PRIMARY KEY, govde TEXT, ts INTEGER)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS sira (id TEXT PRIMARY KEY, kime TEXT, an INTEGER, govde TEXT, deneme INTEGER)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS gelen (id INTEGER PRIMARY KEY AUTOINCREMENT, kisi TEXT, ts INTEGER, govde TEXT, etiket TEXT)");
    tabloKur(this.sql);
  }
  telefonlar(kime) { return (kime === "herkes" ? this.sql.exec("SELECT * FROM telefon") : this.sql.exec("SELECT * FROM telefon WHERE kisi = ?", kime)).toArray(); }
  kaydol(kisi, a) {
    this.sql.exec("INSERT OR REPLACE INTO telefon VALUES (?, ?, ?, ?, ?)", a.endpoint, kisi, a.keys.p256dh, a.keys.auth, Date.now());
    // Uygulama silinip yeniden kurulunca eski kayıt kalır; kişi başına en yeni dört telefon tutulur.
    this.sql.exec("DELETE FROM telefon WHERE kisi = ? AND uc NOT IN (SELECT uc FROM telefon WHERE kisi = ? ORDER BY ts DESC LIMIT 4)", kisi, kisi);
  }
  pencereYaz(ad, govde) { this.sql.exec("INSERT OR REPLACE INTO pencere VALUES (?, ?, ?)", ad, govde, Date.now()); }
  pencereOku(ad) { return this.sql.exec("SELECT govde, ts FROM pencere WHERE ad = ?", ad).toArray()[0] || null; }
  cik(uc) { this.sql.exec("DELETE FROM telefon WHERE uc = ?", uc); }
  durum() {
    const kisiler = Object.fromEntries(this.sql.exec("SELECT kisi, COUNT(*) AS n FROM telefon GROUP BY kisi").toArray().map(x => [x.kisi, x.n]));
    return { kisiler, sirada: this.sql.exec("SELECT COUNT(*) AS n FROM sira").one().n };
  }
  // iPhone bildirimi uygulamanın koduna uğramadan kendisi gösterir; ne geldiğini yalnız burası bilir.
  gelenYaz(kisiler, govde) {
    const n = JSON.parse(govde).notification, simdi = Date.now(), etiket = n.tag || "";
    for (const kisi of new Set(kisiler)) {
      // Aynı etiketli bildirim telefonda öncekinin yerine geçer, listede de öyle.
      if (etiket) this.sql.exec("DELETE FROM gelen WHERE kisi = ? AND etiket = ?", kisi, etiket);
      this.sql.exec("INSERT INTO gelen (kisi, ts, govde, etiket) VALUES (?, ?, ?, ?)", kisi, simdi, JSON.stringify({ baslik: n.title, metin: n.body, git: n.navigate.startsWith(UYGULAMA) ? n.navigate.slice(UYGULAMA.length) : "" }), etiket);
      this.sql.exec("DELETE FROM gelen WHERE kisi = ? AND (ts < ? OR id NOT IN (SELECT id FROM gelen WHERE kisi = ? ORDER BY id DESC LIMIT ?))", kisi, simdi - GELEN_GUN * 86400000, kisi, EN_COK_GELEN);
    }
  }
  gelenOku(kisi) {
    return this.sql.exec("SELECT id, ts, govde FROM gelen WHERE kisi = ? AND ts >= ? ORDER BY id DESC", kisi, Date.now() - GELEN_GUN * 86400000).toArray().map(x => ({ id: x.id, ts: x.ts, ...JSON.parse(x.govde) }));
  }
  async sil(l) { l.forEach(id => this.sql.exec("DELETE FROM sira WHERE id = ?", id)); await this.kur(); }
  async kur() {
    const l = [this.sql.exec("SELECT MIN(an) AS an FROM sira").one().an * 1000 || null, birakAn(this), kodAn(this)].filter(Boolean);
    if (!l.length) await this.ctx.storage.deleteAlarm(); else await this.ctx.storage.setAlarm(Math.max(Date.now(), Math.min(...l)));
  }
  async yolla(l) {
    const simdi = Date.now() / 1000;
    let sirali = false;
    const alan = await Promise.all(l.map(async b => {
      // Günün uyarısı: aynı kimlik bu kişiye ulaştıysa bir daha gönderilmez.
      const gunluk = b.id.startsWith("gunluk-");
      // yolda: arka arkaya gelen istekler, ilki daha listeye yazılmadan da elenir.
      if (gunluk && (this.yolda.has(b.id) || this.sql.exec("SELECT COUNT(*) AS n FROM gelen WHERE kisi = ? AND etiket = ?", b.kime, b.id).one().n)) return 1;
      if (b.id) { this.sql.exec("DELETE FROM sira WHERE id = ?", b.id); sirali = true; }
      const an = b.acil || SAATI_SECILI.test(b.id) || this.env.GECE_SERBEST ? b.an : geceSonu(Math.max(b.an, simdi)) || b.an;
      if (an <= simdi + 2) {
        if (gunluk) this.yolda.add(b.id);
        try { return (await this.gonder(b.kime, b.govde)).alan; } finally { this.yolda.delete(b.id); }
      }
      if (this.sql.exec("SELECT COUNT(*) AS n FROM sira").one().n >= EN_COK_SIRA) return 0;
      sirali = true;
      this.sql.exec("INSERT OR REPLACE INTO sira VALUES (?, ?, ?, ?, 0)", b.id || crypto.randomUUID(), b.kime, an, b.govde);
      return this.telefonlar(b.kime).length;
    }));
    if (sirali) await this.kur();
    return alan;
  }
  async gonder(kime, govde) {
    const telefon = this.telefonlar(kime), s = await Promise.all(telefon.map(async t => {
      try {
        const r = await fetch(t.uc, { method: "POST", body: await sifrele(govde, t.p256dh, t.auth), headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "43200", Urgency: "high", Authorization: await kimlik(t.uc, this.env) } });
        if (r.status === 404 || r.status === 410) { this.cik(t.uc); return "gitti"; }
        if (!r.ok) console.warn("push", r.status);
        return r.ok ? "tamam" : r.status === 429 || r.status >= 500 ? "sonra" : "olmaz";
      } catch (e) { console.warn("push", e?.name); return "sonra"; }
    }));
    const ulasan = telefon.filter((_, i) => s[i] === "tamam").map(t => t.kisi);
    if (ulasan.length) this.gelenYaz(ulasan, govde);
    return { alan: s.filter(x => x === "tamam").length, sonra: s.includes("sonra") };
  }
  async alarm() {
    const l = this.sql.exec("SELECT * FROM sira WHERE an <= ? ORDER BY an LIMIT 20", Math.ceil(Date.now() / 1000)).toArray();
    // Önce sıradan çıkar: alarm yarıda kalıp yinelenirse aynı bildirim iki kez gitmesin.
    l.forEach(b => this.sql.exec("DELETE FROM sira WHERE id = ?", b.id));
    await Promise.all(l.map(async b => {
      // Gecikip ya da yeniden denenip geceye kalan da sabahı bekler.
      const sabah = SAATI_SECILI.test(b.id) || this.env.GECE_SERBEST ? 0 : geceSonu(Date.now() / 1000);
      if (sabah) { this.sql.exec("INSERT OR IGNORE INTO sira VALUES (?, ?, ?, ?, ?)", b.id, b.kime, sabah, b.govde, b.deneme); return; }
      const s = await this.gonder(b.kime, b.govde);
      if (!s.alan && s.sonra && b.deneme < 3) this.sql.exec("INSERT OR IGNORE INTO sira VALUES (?, ?, ?, ?, ?)", b.id, b.kime, Math.round(Date.now() / 1000) + 60 * (b.deneme + 1), b.govde, b.deneme + 1);
    }));
    // Araştırma uzun sürebilir; sıradaki bildirimler onu beklemesin diye alarm önce yeniden kurulur.
    await this.kur();
    await kodCalistir(this);
    await birakCalistir(this);
    await this.kur();
  }
  // Tek kişiye bildirim; ulaştıysa ya da sıraya girdiyse true.
  async bildir(kime, baslik, metin, { id = "", an = 0, git = "" } = {}) {
    const b = duzenle({ kime, baslik, metin, id, an, adres: git ? `?open=${git}` : "" }, Date.now() / 1000);
    return Boolean(b && (await this.yolla([b]))[0]);
  }
  async kapi(g) {
    if (g.is === "kapi-ac") return { ok: true, izin: kapiAc(this, g.kisi, g) };
    if (g.is === "kapi-kapat") kapiKapat(this, g.kisi);
    if (g.is === "kapi-yaz") return { ok: kapiYaz(this, g.kisi, g) };
    if (g.is === "kapi-al") return { ok: true, ...kapiAl(this, g.kisi) };
    if (g.is === "kapi-cagri") {
      const x = this.pencereOku(`${g.kisi}:cagri`);
      if (x) this.sql.exec("DELETE FROM pencere WHERE ad = ?", `${g.kisi}:cagri`);
      return { ok: true, cagri: Boolean(x && Date.now() - x.ts < 45000) };
    }
    if (g.is === "kapi-kod") return { ok: true, kod: kodOku(this, g.kisi) };
    if (g.is === "kapi-karar") { const ok = kodKarar(this, g.kisi, String(g.id), Boolean(g.evet)); await this.kur(); return { ok }; }
    if (g.is === "kapi-ver") return { ok: await kapiVer(this, g.kisi, g) };
    if (g.is === "kapi-tamam") kapiTamam(this, g.kisi, g.l, g.es);
    if (g.is === "birak-ekle") { const r = birakEkle(this, g.kisi, g); await this.kur(); return { ok: !r.hata, ...r }; }
    if (g.is === "birak-video") { const id = videoKimligi(g.url); return id ? { ok: true, ...await videoEkle(this, g.kisi, id, true) } : { ok: false, hata: "Bu bir YouTube videosu bağlantısı değil" }; }
    if (g.is === "birak-sil") birakSil(this, g.kisi, String(g.id));
    await this.kur();
    return { ok: true };
  }
  async konus(kisi, izin, kip, soz) {
    const uyar = await ayniMi(izin, this.sql.exec("SELECT izin FROM kapi WHERE kisi = ?", kisi).toArray()[0]?.izin || crypto.randomUUID());
    // Çağrı: kestirme hemen ardından uygulamayı açar, uygulama açılınca bunu görüp canlı konuşmayı başlatır.
    if (kip === "ac") { if (uyar) this.pencereYaz(`${kisi}:cagri`, ""); return uyar ? "Tamam" : "Bu adres artık geçmiyor."; }
    return konus(this, kisi, () => uyar, kip, soz);
  }
}

// ---- ana ekran penceresi ----
const PENCERE = ["veri", "not", "gunduz", "aksam", "gece"];
const pencereIzni = async (env, kisi) => b64(await crypto.subtle.digest("SHA-256", yaz.encode(`${env.ANAHTAR}|pencere|${kisi}`)));

// ---- evin üstünden geçen uçaklar ----
// Sırayla denenir; ilk cevap veren yeter. Kaynak adı cevapta gider, uygulama gösterir. Konum 0,1 dereceye yuvarlanır (yaklaşık 10 km).
const GOK = [
  ["adsb.fi", (a, b) => `https://opendata.adsb.fi/api/v3/lat/${a}/lon/${b}/dist/25`],
  ["adsb.lol", (a, b) => `https://api.adsb.lol/v2/point/${a}/${b}/25`]
];
const gokBellek = new Map();
async function ucaklar(lat, lon) {
  const yer = `${lat}|${lon}`, eski = gokBellek.get(yer);
  if (eski && Date.now() - eski.ts < 30000) return eski.c;
  for (const [kaynak, adres] of GOK) {
    try {
      const r = await fetch(adres(lat, lon), { headers: { Accept: "application/json", "User-Agent": "ev-gokyuzu/1.0" }, signal: AbortSignal.timeout(6000) });
      if (!r.ok) continue;
      const d = await r.json(), l = d.ac || d.aircraft;
      if (!Array.isArray(l)) continue;
      // Yerdekiler ve askerî kayıtlar (dbFlags 1) dışarıda kalır.
      const c = { kaynak, l: l.filter(u => u && Number.isFinite(u.lat) && Number.isFinite(u.lon) && Number(u.alt_baro) > 0 && !(u.dbFlags & 1)).slice(0, 40)
        .map(u => ({ id: kisalt(u.hex, 8), ucus: kisalt(u.flight, 10), tip: kisalt(u.t, 6), ad: kisalt(u.desc, 50), feet: Number(u.alt_baro), hiz: Number(u.gs) || 0, yon: Number(u.track ?? u.true_heading) || 0, lat: u.lat, lon: u.lon })) };
      if (gokBellek.size > 20) gokBellek.clear();
      gokBellek.set(yer, { ts: Date.now(), c });
      return c;
    } catch (e) { console.warn("gok", kaynak, e?.name); }
  }
  return null;
}

// Kestirme sözü düz yazı, form ya da JSON olarak yollayabilir; hepsinden yazı alınır.
async function sozOku(istek) {
  if (Number(istek.headers.get("content-length")) > 200000) return "";
  const tur = istek.headers.get("content-type") || "";
  try {
    if (/multipart|urlencoded/.test(tur)) return (await Promise.all([...(await istek.formData()).values()].map(x => typeof x === "string" ? x : /^text\//.test(x.type) ? x.text() : ""))).join("\n").trim();
    const m = (await istek.text()).slice(0, 20000);
    if (/json/.test(tur)) { const o = JSON.parse(m); return typeof o === "string" ? o : Object.values(o || {}).filter(x => typeof x === "string").join("\n"); }
    return m;
  } catch { return ""; }
}

function duzenle(b, simdi) {
  const baslik = kisalt(b?.baslik, 120), metin = kisalt(b?.metin, 900), an = Math.round(Number(b?.an) || 0);
  if (!(b?.kime === "herkes" || kisiMi(b?.kime)) || !(baslik || metin) || an > simdi + EN_UZAK) return null;
  // Telefonda hâlâ eski sürüm açıksa günün uyarısı kimliksiz gelir: kimliği burada verilir (Türkiye günü).
  const id = b.id || (baslik.startsWith("🔔 ArslanLife Günün Önemli Uyarıları") ? `gunluk-${b.kime}-${new Date(simdi * 1000 + 3 * 3600000).toISOString().slice(0, 10)}` : "");
  let adres = UYGULAMA;
  try { const u = new URL(String(b.adres || ""), UYGULAMA); if (u.protocol === "https:") adres = u.href; } catch {}
  const rozet = Number.isInteger(b.rozet) && b.rozet >= 0 && b.rozet < 1000 ? { app_badge: String(b.rozet) } : {};
  // 8030: iOS 18.4 ve sonrası bu biçimi uygulamanın kodu çalışmasa da kendisi gösterir.
  const govde = JSON.stringify({ web_push: 8030, notification: { title: baslik || "ArslanLife", body: metin, navigate: adres, lang: "tr", silent: Boolean(b.sessiz), ...(id ? { tag: kisalt(id, 100) } : {}), ...rozet }, ...rozet });
  return { id: kisalt(id, 100), kime: b.kime, an, govde, acil: b.acil === true };
}

export default {
  async fetch(istek, env) {
    const cevap = (o, status = 200) => Response.json(o, { status, headers: BASLIK });
    if (istek.method === "OPTIONS") return new Response(null, { headers: BASLIK });
    if (istek.method !== "POST") return cevap({ ok: false }, 405);
    const j = new URL(istek.url).pathname.match(/^\/j\/([a-z]{2,20})\/([\w-]{16,40})(?:\/(bak|araba|ac|al|posta))?\/?$/);
    if (j) {
      const soz = j[3] === "posta" ? (await istek.text()).slice(0, 60000) : await sozOku(istek);
      return new Response(await env.KUTU.get(env.KUTU.idFromName("ev")).konus(j[1], j[2], j[3] || "soz", soz), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
    }
    const ham = await istek.text();
    if (ham.length > EN_COK_GOVDE) return cevap({ ok: false }, 413);
    let g = null;
    try { g = JSON.parse(ham); } catch {}
    if (env.ANAHTAR && g?.is === "pencere") {
      if (!kisiMi(g.kisi) || !(PENCERE.includes(g.ad) || g.ad === "gelen") || !await ayniMi(g.izin, await pencereIzni(env, g.kisi))) return cevap({ ok: false, hata: "izin" }, 401);
      const kutu = env.KUTU.get(env.KUTU.idFromName("ev"));
      if (g.ad === "gelen") return cevap({ ok: true, govde: JSON.stringify((await kutu.gelenOku(g.kisi)).slice(0, 3).map(({ id, ts, baslik, metin }) => ({ id, ts, baslik, metin }))) });
      const x = await kutu.pencereOku(`${g.kisi}:${g.ad}`);
      return cevap({ ok: Boolean(x), ...x });
    }
    if (!env.ANAHTAR || !g || !await ayniMi(g.anahtar, env.ANAHTAR)) return cevap({ ok: false, hata: "anahtar" }, 401);
    const kutu = env.KUTU.get(env.KUTU.idFromName("ev"));
    if (g.is === "durum") return cevap({ ok: true, ...await kutu.durum() });
    if (g.is === "kaydol") {
      const a = g.abonelik, u = URL.parse(String(a?.endpoint));
      if (!kisiMi(g.kisi) || !a?.keys?.p256dh || !a.keys.auth || !u || !(env.DENEME || (u.protocol === "https:" && PUSH_YERI.test(u.hostname)))) return cevap({ ok: false, hata: "abonelik" }, 400);
      await kutu.kaydol(g.kisi, { endpoint: u.href, keys: { p256dh: String(a.keys.p256dh), auth: String(a.keys.auth) } });
      return cevap({ ok: true });
    }
    if (g.is === "gelen") return kisiMi(g.kisi) ? cevap({ ok: true, l: await kutu.gelenOku(g.kisi) }) : cevap({ ok: false }, 400);
    if (g.is === "urun-ara") return cevap({ ok: true, ...await urunAra(g.q) });
    if (g.is === "urun-oku") return cevap({ ok: true, urun: await urunOku(g.url) });
    if (g.is === "ucak") {
      const lat = Math.round(Number(g.lat) * 10) / 10, lon = Math.round(Number(g.lon) * 10) / 10;
      if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return cevap({ ok: false, hata: "konum" }, 400);
      const c = await ucaklar(lat, lon);
      return cevap(c ? { ok: true, ...c } : { ok: false, hata: "kaynak" });
    }
    if (/^(kapi|birak)-[a-z]+$/.test(g.is)) return kisiMi(g.kisi) ? cevap(await kutu.kapi(g)) : cevap({ ok: false }, 400);
    if (g.is === "pencere-izin") return kisiMi(g.kisi) ? cevap({ ok: true, izin: await pencereIzni(env, g.kisi) }) : cevap({ ok: false }, 400);
    if (g.is === "pencere-yaz") {
      if (!kisiMi(g.kisi) || !PENCERE.includes(g.ad) || typeof g.govde !== "string") return cevap({ ok: false, hata: "pencere" }, 400);
      await kutu.pencereYaz(`${g.kisi}:${g.ad}`, g.govde);
      return cevap({ ok: true });
    }
    if (g.is === "cik") { await kutu.cik(String(g.uc)); return cevap({ ok: true }); }
    if (g.is === "sil") { await kutu.sil((Array.isArray(g.l) ? g.l : []).slice(0, 200).map(x => kisalt(x, 100))); return cevap({ ok: true }); }
    if (g.is === "yolla") {
      const simdi = Date.now() / 1000, l = (Array.isArray(g.l) ? g.l : []).slice(0, 100).map(b => duzenle(b, simdi)), gecerli = l.filter(Boolean);
      const n = gecerli.length ? await kutu.yolla(gecerli) : [];
      return cevap({ ok: true, alan: l.map(b => b ? n[gecerli.indexOf(b)] : 0) });
    }
    return cevap({ ok: false, hata: "is" }, 400);
  }
};
