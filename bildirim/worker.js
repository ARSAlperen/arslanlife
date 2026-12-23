// ArslanLife bildirim iletici (Cloudflare Worker, ücretsiz plan). Uygulama ve GitHub betikleri buraya yazar,
// buradan telefona web push olarak gider. Tek nesne (Kutu) kayıtlı telefonları ve saatli bildirimleri tutar.
// İstek: POST, gövde JSON metni, her istekte "anahtar" (rooms/{oda}/radar/bildirim belgesinden okunur).
//   { is: "kaydol", kisi, abonelik }          telefonu ekler
//   { is: "cik", uc }                         telefonu çıkarır
//   { is: "yolla", l: [{ kime, baslik, metin, id?, an?, adres?, sessiz? }] }   an: saniye; aynı id öncekinin yerine geçer
//   { is: "sil", l: [id] }                    sıradakini çıkarır
//   { is: "durum" }                           kişi başına telefon sayısı
import { DurableObject } from "cloudflare:workers";

const UYGULAMA = "https://arsalperen.github.io/arslanlife/";
const PUSH_YERI = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const BASLIK = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", "Cache-Control": "no-store" };
const EN_COK_SIRA = 400, EN_UZAK = 8 * 86400;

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

export class Kutu extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec("CREATE TABLE IF NOT EXISTS telefon (uc TEXT PRIMARY KEY, kisi TEXT, p256dh TEXT, auth TEXT, ts INTEGER)");
    this.sql.exec("CREATE TABLE IF NOT EXISTS sira (id TEXT PRIMARY KEY, kime TEXT, an INTEGER, govde TEXT, deneme INTEGER)");
  }
  telefonlar(kime) { return (kime === "herkes" ? this.sql.exec("SELECT * FROM telefon") : this.sql.exec("SELECT * FROM telefon WHERE kisi = ?", kime)).toArray(); }
  kaydol(kisi, a) {
    this.sql.exec("INSERT OR REPLACE INTO telefon VALUES (?, ?, ?, ?, ?)", a.endpoint, kisi, a.keys.p256dh, a.keys.auth, Date.now());
    // Uygulama silinip yeniden kurulunca eski kayıt kalır; kişi başına en yeni dört telefon tutulur.
    this.sql.exec("DELETE FROM telefon WHERE kisi = ? AND uc NOT IN (SELECT uc FROM telefon WHERE kisi = ? ORDER BY ts DESC LIMIT 4)", kisi, kisi);
  }
  cik(uc) { this.sql.exec("DELETE FROM telefon WHERE uc = ?", uc); }
  durum() {
    const kisiler = Object.fromEntries(this.sql.exec("SELECT kisi, COUNT(*) AS n FROM telefon GROUP BY kisi").toArray().map(x => [x.kisi, x.n]));
    return { kisiler, sirada: this.sql.exec("SELECT COUNT(*) AS n FROM sira").one().n };
  }
  async sil(l) { l.forEach(id => this.sql.exec("DELETE FROM sira WHERE id = ?", id)); await this.kur(); }
  async kur() {
    const an = this.sql.exec("SELECT MIN(an) AS an FROM sira").one().an;
    if (an == null) await this.ctx.storage.deleteAlarm(); else await this.ctx.storage.setAlarm(Math.max(Date.now(), an * 1000));
  }
  async yolla(l) {
    const simdi = Date.now() / 1000;
    let sirali = false;
    const alan = await Promise.all(l.map(async b => {
      if (b.id) { this.sql.exec("DELETE FROM sira WHERE id = ?", b.id); sirali = true; }
      if (b.an <= simdi + 2) return (await this.gonder(b.kime, b.govde)).alan;
      if (this.sql.exec("SELECT COUNT(*) AS n FROM sira").one().n >= EN_COK_SIRA) return 0;
      sirali = true;
      this.sql.exec("INSERT OR REPLACE INTO sira VALUES (?, ?, ?, ?, 0)", b.id || crypto.randomUUID(), b.kime, b.an, b.govde);
      return this.telefonlar(b.kime).length;
    }));
    if (sirali) await this.kur();
    return alan;
  }
  async gonder(kime, govde) {
    const s = await Promise.all(this.telefonlar(kime).map(async t => {
      try {
        const r = await fetch(t.uc, { method: "POST", body: await sifrele(govde, t.p256dh, t.auth), headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "43200", Urgency: "high", Authorization: await kimlik(t.uc, this.env) } });
        if (r.status === 404 || r.status === 410) { this.cik(t.uc); return "gitti"; }
        if (!r.ok) console.warn("push", r.status);
        return r.ok ? "tamam" : r.status === 429 || r.status >= 500 ? "sonra" : "olmaz";
      } catch (e) { console.warn("push", e?.name); return "sonra"; }
    }));
    return { alan: s.filter(x => x === "tamam").length, sonra: s.includes("sonra") };
  }
  async alarm() {
    const l = this.sql.exec("SELECT * FROM sira WHERE an <= ? ORDER BY an LIMIT 20", Math.ceil(Date.now() / 1000)).toArray();
    // Önce sıradan çıkar: alarm yarıda kalıp yinelenirse aynı bildirim iki kez gitmesin.
    l.forEach(b => this.sql.exec("DELETE FROM sira WHERE id = ?", b.id));
    await Promise.all(l.map(async b => {
      const s = await this.gonder(b.kime, b.govde);
      if (!s.alan && s.sonra && b.deneme < 3) this.sql.exec("INSERT OR IGNORE INTO sira VALUES (?, ?, ?, ?, ?)", b.id, b.kime, Math.round(Date.now() / 1000) + 60 * (b.deneme + 1), b.govde, b.deneme + 1);
    }));
    await this.kur();
  }
}

function duzenle(b, simdi) {
  const baslik = kisalt(b?.baslik, 120), metin = kisalt(b?.metin, 900), an = Math.round(Number(b?.an) || 0);
  if (!(b?.kime === "herkes" || kisiMi(b?.kime)) || !(baslik || metin) || an > simdi + EN_UZAK) return null;
  let adres = UYGULAMA;
  try { const u = new URL(String(b.adres || ""), UYGULAMA); if (u.protocol === "https:") adres = u.href; } catch {}
  // 8030: iOS 18.4 ve sonrası bu biçimi uygulamanın kodu çalışmasa da kendisi gösterir.
  const govde = JSON.stringify({ web_push: 8030, notification: { title: baslik || "ArslanLife", body: metin, navigate: adres, lang: "tr", silent: Boolean(b.sessiz), ...(b.id ? { tag: kisalt(b.id, 100) } : {}) } });
  return { id: kisalt(b.id, 100), kime: b.kime, an, govde };
}

export default {
  async fetch(istek, env) {
    const cevap = (o, status = 200) => Response.json(o, { status, headers: BASLIK });
    if (istek.method === "OPTIONS") return new Response(null, { headers: BASLIK });
    if (istek.method !== "POST") return cevap({ ok: false }, 405);
    const ham = await istek.text();
    if (ham.length > 200000) return cevap({ ok: false }, 413);
    let g = null;
    try { g = JSON.parse(ham); } catch {}
    if (!env.ANAHTAR || !g || !await ayniMi(g.anahtar, env.ANAHTAR)) return cevap({ ok: false, hata: "anahtar" }, 401);
    const kutu = env.KUTU.get(env.KUTU.idFromName("ev"));
    if (g.is === "durum") return cevap({ ok: true, ...await kutu.durum() });
    if (g.is === "kaydol") {
      const a = g.abonelik, u = URL.parse(String(a?.endpoint));
      if (!kisiMi(g.kisi) || !a?.keys?.p256dh || !a.keys.auth || !u || !(env.DENEME || (u.protocol === "https:" && PUSH_YERI.test(u.hostname)))) return cevap({ ok: false, hata: "abonelik" }, 400);
      await kutu.kaydol(g.kisi, { endpoint: u.href, keys: { p256dh: String(a.keys.p256dh), auth: String(a.keys.auth) } });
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
