// Kupa odasının verisi: hesaptaki kupalar, rehberler, tahminler. Ekran çizmez.
// Kaynak: Firestore radar/psk-ozet, psk-av, psk-<set>, psr-<set> (scripts/ps_kupa.py). Bizim kayıtlarımız state.ps5.kupa içindedir:
// say { "set:kupa": elle sayılan }, tik { set: [bulunan parça] }, hedef { kid, i, gun }, istek [rehberi istenen set], aday [önerilecek oyunlar], kut [kutlanan platin].
import { todayISO } from "./state.js?v=9.48.10";
import { radarBak } from "./firebase.js?v=9.48.10";
import { V, ps, kaydet, hepsi, uyum, ilgisiz, uygun, paketli, kisaAd, kalanGun, tarih, isPs5EnabledForProfile, psCiz } from "./ps-veri.js?v=9.48.10";

export const K = { oy: {}, av: {}, tam: false, hazir: false, hata: "", t: 0, kopuk: "" };
export const TUR = { P: "Platin", G: "Altın", S: "Gümüş", B: "Bronz" };
const PUAN = { P: 0, G: 90, S: 30, B: 15 };
const coz = (x) => { try { return JSON.parse(x?.j || "null"); } catch { return null; } };
export function kk() {
  const k = ps().kupa;
  for (const a of ["say", "tik"]) if (!k[a] || typeof k[a] !== "object" || Array.isArray(k[a])) k[a] = {};
  for (const a of ["istek", "aday"]) if (!Array.isArray(k[a])) k[a] = [];
  return k;
}

// ---------- yükleme ----------
let yukleniyor = null, son = 0;
export function kupaYukle(zorla = false) {
  if (!isPs5EnabledForProfile()) return Promise.resolve();
  if (yukleniyor || (!zorla && Date.now() - son < 1800000)) return yukleniyor || Promise.resolve();
  yukleniyor = (async () => {
    const [o, a] = await Promise.all([radarBak("psk-ozet"), radarBak("psk-av")]), v = coz(o.veri), w = coz(a.veri);
    K.hata = o.hata;
    if (v) { if (K.t && K.t !== o.veri.t) { ayrinti.clear(); } K.oy = v.oy || {}; K.tam = Boolean(v.tam); K.kopuk = v.kaynakKopuk || ""; K.t = o.veri.t || 0; K.hazir = true; }
    if (w) K.av = w.l || {};
    if (!o.hata) son = Date.now();
    adayYaz();
  })().catch(e => console.warn("Kupa verisi:", e?.message)).finally(() => { yukleniyor = null; psCiz(); });
  return yukleniyor;
}
// Bir oyunun kupaları ve rehberi sayfası açılınca gelir.
const ayrinti = new Map();
export function kupaAl(kid) {
  const x = ayrinti.get(kid);
  if (x) return x;
  const y = { bekle: true, d: null, r: null, hata: "" };
  ayrinti.set(kid, y);
  Promise.all([radarBak(`psk-${kid}`), radarBak(`psr-${kid}`)]).then(([d, r]) => {
    Object.assign(y, { bekle: false, d: coz(d.veri), r: coz(r.veri), hata: d.hata || r.hata });
    if (y.hata) setTimeout(() => ayrinti.delete(kid), 4000);
    psCiz();
  });
  return y;
}

// ---------- oyunlar ----------
export const kupaOyunlari = () => hepsi().filter(o => o.psn?.kid && o.psn.kup).map(o => ({ o, kid: o.psn.kid, z: K.oy[o.psn.kid] || null }));
export const kidOyun = (kid) => kupaOyunlari().find(x => x.kid === kid) || null;
export const platinli = (x) => Boolean(x.o.psn.kup[0]);
export const platinVar = (x) => Boolean(x.o.psn.kupT?.[0]);
export const yuzde = (x) => x.z?.yp ?? x.o.psn.y ?? 0;
export const avBilgi = (o) => { const a = K.av[o.kod]; return a && !a.yok ? a : null; };
const orta = (l) => (l?.length ? (l[0] + l.at(-1)) / 2 : 0);
export const platinSaat = (o, r = null) => orta(r?.saat) || orta(avBilgi(o)?.saat) || (o.psaat > 0 ? o.psaat : 0);
// Kalan saat bir tahmindir: kaynağın süresi, eksik kupa puanı kadar. 0: bilinmiyor.
export const kalanSaat = (x, r = null) => { const s = platinSaat(x.o, r); return s ? Math.max(1, Math.round(s * (100 - yuzde(x)) / 100)) : 0; };
export const kalanKupa = (x) => (x.z?.n ? Math.max(0, x.z.n - x.z.al) : Math.max(0, x.o.psn.kupT.reduce((a, b) => a + b, 0) - x.o.psn.kup.reduce((a, b) => a + b, 0)));
export const kapali = (o) => Boolean(avBilgi(o)?.kapali);
// Çevrim içi kupası çok olan oyun önerilmez: en az üç kupa ya da listenin yedide biri.
export const cevrimCok = (o) => { const a = avBilgi(o); return Boolean(a && a.cevrim && (a.cevrim >= 3 || a.cevrim / Math.max(1, a.n) > 0.14)); };
const gunOnce = (iso) => (iso ? -kalanGun(iso) : 9999);

// Gerçek hız: son iki haftanın hesaptan okunan süreleri, yoksa oyunun başından beri ortalama. Günde dakika.
export function hiz(x) {
  const l = x.z?.dk || [], a = l[0], b = l.at(-1);
  if (a && b && b[1] > a[1]) { const g = Math.max(1, Math.round((Date.parse(b[0]) - Date.parse(a[0])) / 86400000)); if (g >= 3) return Math.round((b[1] - a[1]) / g); }
  const p = x.o.psn;
  if (!p.dk || !p.ilk || !p.son || gunOnce(p.son) > 21) return 0;
  return Math.round(p.dk / Math.max(1, (Date.parse(p.son) - Date.parse(p.ilk)) / 86400000 + 1));
}
export function bitis(x, r = null) {
  const s = kalanSaat(x, r), h = hiz(x);
  if (!s) return "";
  const dk = h >= 15 ? Math.min(300, h) : 60, gun = Math.ceil(s * 60 / dk), d = new Date(`${todayISO()}T12:00:00`);
  if (gun > 400) return "";
  d.setDate(d.getDate() + gun);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, sure = dk >= 60 ? `${(dk / 60).toFixed(1).replace(".0", "").replace(".", ",")} saat` : `${Math.round(dk / 5) * 5} dakika`;
  return h >= 15 ? `Bu hızla, günde ${sure}: ${tarih(iso)} civarı senin` : `Günde 1 saat oynarsan ${tarih(iso)} civarı senin`;
}
// En yakın platin: kalan saate göre, son günlerde oynanan öne geçer.
export const yakinlar = () => kupaOyunlari().filter(x => platinVar(x) && !platinli(x) && yuzde(x) > 0 && !kapali(x.o) && !ilgisiz(x.o))
  .sort((a, b) => puanla(a) - puanla(b));
const puanla = (x) => (kalanSaat(x) || (100 - yuzde(x)) * 0.6 + 6) * (gunOnce(x.o.psn.son) <= 30 ? 0.45 : 1);
export const azKaldi = () => yakinlar().filter(x => yuzde(x) >= 70 && gunOnce(x.o.psn.son) > 14).sort((a, b) => yuzde(b) - yuzde(a));
export const suren = () => yakinlar().filter(x => gunOnce(x.o.psn.son) <= 45);
export const platinler = () => kupaOyunlari().filter(platinli).sort((a, b) => String(b.z?.plat || b.o.psn.kSon || "").localeCompare(String(a.z?.plat || a.o.psn.kSon || "")));
export const gunSuresi = (x) => (x.z?.ilk && x.z.plat ? Math.max(1, Math.round((Date.parse(x.z.plat) - Date.parse(x.z.ilk)) / 86400000) + 1) : 0);

// ---------- kupalar ----------
// Ek paketin kupaları: normal oynarken alınıyorsa ya da birini aldıysan ana listeyle birlikte durur, yoksa ayrı bölümde.
export function gruplar(d, r) {
  const ayri = new Set(Object.keys(d.grup || {}).filter(g => !(r?.normal || []).includes(g) && !d.k.some(x => x.g === g && x.e)));
  return { ana: d.k.filter(x => !ayri.has(x.g)), ek: [...ayri].map(g => ({ id: g, ad: d.grup[g] || "Ek paket", l: d.k.filter(x => x.g === g) })).filter(x => x.l.length) };
}
export const not = (r, i) => r?.kupa?.[String(i)] || {};
// Türler: rehber söylediyse o, söylemediyse kupanın İngilizce şartından tahmin.
export const TURLER = { topla: "Toplanabilir", gorev: "Görev ve aktivite", beceri: "Beceri", hikaye: "Hikâye", diger: "Diğer" };
export function turu(x, n = {}) {
  if (TURLER[n.c]) return n.c;
  const s = String(x.enAc || "").toLowerCase();
  if ((n.y || []).length || /collect|find (all|every|\d)|\bscan|card set|\bcards\b|locations?\b|sculpture|billboard|landmark|curiosit|treasure|artifact|diary|diaries|postcard/.test(s)) return "topla";
  if (/side (mission|quest|job)|strangers|freak|activit|challenge|\brace|heist|bank job|stick.?up|smash|medal|golf|\bpool\b|basketball|tennis|bowling|hunt|fishing|gang/.test(s)) return "gorev";
  if (/(complete|finish|beat) (the |all )?(mission|chapter|story|act\b|prologue|epilogue|game)|\bchapter \d|\bmission\b/.test(s)) return "hikaye";
  if (/\bkill|defeat|headshot|drive|\d{2,}|without|weapon|perform|jump/.test(s)) return "beceri";
  return "diger";
}
export function turGruplari(d, r) {
  const l = gruplar(d, r).ana.filter(x => x.t !== "P");
  return Object.entries(TURLER).map(([id, ad]) => ({ id, ad, l: l.filter(x => turu(x, not(r, x.i)) === id) })).filter(g => g.l.length);
}
export function sayac(kid, x, n = {}) {
  const h = x.h > 1 ? x.h : n.h > 1 ? n.h : 0, elle = kk().say[`${kid}:${x.i}`];
  return h ? { h, p: Math.min(h, Math.max(x.p || 0, elle || 0)), oto: Boolean(x.h) } : null;
}
export function saydir(kid, x, n, fark) {
  const s = sayac(kid, x, n), k = kk().say, a = `${kid}:${x.i}`;
  if (!s) return;
  const y = Math.max(0, Math.min(s.h, s.p + fark));
  if (y <= (x.p || 0)) delete k[a]; else k[a] = y;
  kaydet();
}
export function adimlar(d, r) {
  const { ana } = gruplar(d, r), l = ana.filter(x => x.t !== "P"), ad = r?.adim?.length ? r.adim : [{ ad: "Kupalar", soz: "" }];
  const a = ad.map((y, no) => { const t = l.filter(x => Math.min(not(r, x.i).a || 0, ad.length - 1) === no); return { ...y, no, l: t, kalan: t.filter(x => !x.e) }; }).filter(y => y.l.length);
  const su = a.find(y => y.kalan.length);
  return a.map(y => ({ ...y, simdi: y === su, bitti: !y.kalan.length }));
}
// Bu akşam: sayacı dolmak üzere olanlar her oyundan, kısa sürenler rehberi okunmuş süren oyunlardan. Çevrim içi ve kaçırılmış kupa girmez.
export function buAksam(dk = 60) {
  const l = [], gor = new Set(), ekle = (x, k, sure, soz) => { const a = `${x.kid}:${k.i}`; if (!gor.has(a)) { gor.add(a); l.push({ x, k, sure, soz }); } };
  yakinlar().forEach(x => {
    const y = ayrinti.get(x.kid);
    (x.z?.yakin || []).forEach(k => { const n = not(y?.r, k.i), kalan = 1 - k.p / k.h, sure = n.d ? Math.max(5, Math.round(n.d * kalan / 5) * 5) : 0; if (sure <= dk && !n.cev) ekle(x, k, sure, `${k.p} / ${k.h}`); });
  });
  suren().slice(0, 3).forEach(x => {
    const { d, r } = kupaAl(x.kid);
    if (!d || !r) return;
    const s = adimlar(d, r).find(y => y.simdi);
    (s?.kalan || []).forEach(k => { const n = not(r, k.i); if (n.d > 0 && n.d <= dk && !n.cev) ekle(x, k, n.d, ""); });
  });
  return l.sort((a, b) => (b.k.h ? b.k.p / b.k.h : 0) - (a.k.h ? a.k.p / a.k.h : 0) || a.sure - b.sure).slice(0, 6);
}

// ---------- toplanabilirler ----------
export const parcaAd = (p) => p.ad || `${p.tur}${p.no ? ` ${p.no}` : ""}`;
export const bulundu = (kid, p) => (kk().tik[kid] || []).includes(p.id);
export function parcaTik(kid, idler, v) {
  const k = kk(), s = new Set(k.tik[kid] || []);
  idler.forEach(i => (v ? s.add(i) : s.delete(i)));
  if (s.size) k.tik[kid] = [...s]; else delete k.tik[kid];
  kaydet();
}
export const parcaSay = (kid, l) => { const s = new Set(kk().tik[kid] || []); return l.filter(p => s.has(p.id)).length; };

// ---------- sıradaki av ----------
export function avlar() {
  return hepsi().filter(o => (["satin", "plus"].includes(o.sahip) || paketli(o)) && !o.psn?.kup?.[0] && !ilgisiz(o) && uygun(o) && !(o.gidis && kalanGun(o.gidis) < 0) && !["bitti", "biraktim"].includes(o.durum))
    .map(o => { const a = avBilgi(o), saat = platinSaat(o), zor = a?.zor || (o.zor > 0 ? o.zor : 0), u = uyum(o); return { o, a, saat, zor, u, p: u.p - Math.min(40, saat * 0.45) - zor * 2.2 + (a ? 12 : 0) }; })
    .filter(x => x.a && !x.a.kapali && !cevrimCok(x.o) && x.saat).sort((x, y) => y.p - x.p);
}
export const uzakDur = () => hepsi().filter(o => (o.sahip || paketli(o)) && !o.psn?.kup?.[0] && uygun(o) && (kapali(o) || cevrimCok(o))).sort((a, b) => Boolean(b.sahip) - Boolean(a.sahip)).slice(0, 12);
export const paketTelas = () => hepsi().filter(o => o.gidis && kalanGun(o.gidis) >= 0 && !o.psn?.kup?.[0] && !ilgisiz(o) && uygun(o) && platinSaat(o) && !kapali(o) && !cevrimCok(o)).map(o => {
  const gun = kalanGun(o.gidis), saat = o.psn?.kid ? kalanSaat({ o, z: K.oy[o.psn.kid] }) : platinSaat(o), gunluk = saat / Math.max(1, gun);
  return { o, gun, saat: Math.round(saat), gunluk, olur: gunluk <= 2.5 };
}).sort((a, b) => b.olur - a.olur || uyum(b.o).p - uyum(a.o).p);
// Sunucu önerilecek oyunların platin bilgisini kaynaktan okur; hangi oyunlara bakacağını bu liste söyler.
function adayYaz() {
  if (!V.hazir) return;
  const k = kk(), l = hepsi().filter(o => (["satin", "plus"].includes(o.sahip) || paketli(o) || (o.psn?.kid && !o.psn.kup?.[0])) && !o.psn?.kup?.[0] && !ilgisiz(o) && uygun(o))
    .map(o => ({ o, p: uyum(o).p + (o.gidis ? 25 : 0) + (["satin", "plus"].includes(o.sahip) ? 12 : 0) })).sort((a, b) => b.p - a.p).slice(0, 140).map(({ o }) => ({ kod: o.kod, ad: kisaAd(o.en || o.ad) }));
  const eski = new Set(k.aday.map(a => a.kod)), yeni = l.filter(a => !eski.has(a.kod)).length;
  if (l.length && (!eski.size || yeni > 12)) { k.aday = l; kaydet(); }
}
export const rehberIste = (kid) => { const k = kk(); if (!k.istek.includes(kid)) { k.istek = [kid, ...k.istek].slice(0, 12); kaydet(); } };
// ---------- evdeki raf ----------
export const evKupa = () => (isPs5EnabledForProfile() ? (V.psn?.ozet?.kupa?.[0] || (V.psn?.oyun || []).filter(o => o.kup?.[0]).length) : 0);
