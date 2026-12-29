// Gişenin verisi: data/gise.json (herkese açık bilet kayıtları), Firestore radar/gise-takip ve radar/gise-gezi (kişiye ait), shared.gise (izlenenler, oylar, takip) ve shared.kocan.
// shared.gise kayıtları tek listede durur, tip alanıyla ayrılır: izle { g, an? }, oy { g, kim, v, tarz }, takip { ad, kim, birak? }, ilk { k, gun }, gezi { trip, sehir, l }, gp { k }, uzak { kod, … }.
import { state, saveLocal, todayISO, partnerProfileId, profileDisplayName } from "./state.js?v=9.48.10";
import { pushSharedToCloud, radarOku } from "./firebase.js?v=9.48.10";
import { fetchWithTimeout, sadeYazi } from "./ui.js?v=9.48.10";
import { zevkProfili } from "./dj.js?v=9.48.10";
import { benimZevk, esZevk } from "./film-veri.js?v=9.48.10";
import { biletliKayit } from "./tekrar.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";

export const ben = () => (state.config.profile === "zeynep" ? "zeynep" : "alperen");
export const es = () => partnerProfileId(ben());
export const adi = (k) => profileDisplayName(k);
export const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
export const duz = (s) => sadeYazi(String(s || ""));
export const V = { hazir: false, l: [], t: 0, ilkTarama: "", kaynak: {}, takip: [], geziler: [], hata: "" };

// ---------- kayıtlar ----------
export const kayitlar = (tip) => canli(state.shared.gise).filter(x => x.tip === tip);
export function giseYaz(kayit) {
  const l = Array.isArray(state.shared.gise) ? state.shared.gise : (state.shared.gise = []);
  const e = l.find(x => x?.id === kayit.id), y = { ...e, ...kayit, updatedAt: Date.now() };
  if (e) Object.assign(e, y); else l.unshift(y);
  saveLocal();
  pushSharedToCloud(true);
  return e || y;
}
export const izlenen = (g) => kayitlar("izle").find(x => x.g === g);
export const oyu = (g, kim = ben()) => kayitlar("oy").find(x => x.g === g && x.kim === kim)?.v || 0;
export { biletliKayit };
export const biletler = () => canli(state.shared.events).filter(biletliKayit);
export const biletliMi = (g) => biletler().find(e => e.g === g && e.date >= todayISO());

// ---------- veri ----------
let yukleniyor = null, ciz = () => {};
export const giseCizHook = (f) => { ciz = f; };
export const giseCiz = () => ciz();
export const suren = (an) => (an.length > 10 ? an : `${an}T23:59`) > simdi();
export function simdi() { const d = new Date(), i = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${i(d.getMonth() + 1)}-${i(d.getDate())}T${i(d.getHours())}:${i(d.getMinutes())}`; }
export function isle(d) {
  V.l = (d?.l || []).filter(x => !konuMu(`${x.ad} ${x.ozet || ""}`)).map(x => ({ ...x, seans: x.seans.filter(s => suren(s.an)).map(s => (s.sat && s.sat <= simdi() ? { ...s, sat: "", s: s.s.map(y => (y[2] === "yakinda" ? [y[0], y[1], "var", y[3]] : y)) } : s)) })).filter(x => x.seans.length);
  V.t = d?.t || 0;
  V.kaynak = d?.kaynak || {};
  V.ilkTarama = d?.ilkTarama || "";
  V.hazir = true;
}
const DEPO = "arslanlife_gise";
export function giseYukle(zorla = false) {
  if (V.hazir && !zorla && Date.now() - (V.okundu || 0) < 30 * 60000) return Promise.resolve();
  return (yukleniyor ||= (async () => {
    try {
      const r = await fetchWithTimeout(`./data/gise.json?ts=${Math.floor(Date.now() / 600000)}`, {}, 12000);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const d = await r.json();
      isle(d);
      V.hata = "";
      V.okundu = Date.now();
      // Şebekesiz açılışta yalnız yakın iki ayın listesi durur: telefonun kısıtlı alanı dolmasın.
      try { localStorage.setItem(DEPO, JSON.stringify({ ...d, l: d.l.slice(0, 160).map(({ ozet, ...x }) => x) })); } catch {}
    } catch (e) {
      V.hata = "Bilet listesi alınamadı, internet gelince yenilenir.";
      if (!V.hazir) try { isle(JSON.parse(localStorage.getItem(DEPO) || "null")); } catch { V.hazir = true; }
    }
    try {
      const [t, g] = await Promise.all([radarOku("gise-takip"), radarOku("gise-gezi")]);
      if (Array.isArray(t?.l)) V.takip = t.l.filter(x => x.an >= todayISO());
      if (Array.isArray(g?.l)) V.geziler = g.l.filter(x => x.son >= todayISO());
    } catch {}
    yukleniyor = null;
    ciz();
  })());
}
export const etkinlik = (g) => V.l.find(x => x.id === g);

// ---------- yazı ----------
export const TUR_AD = { konser: "Konser", tiyatro: "Tiyatro", opera: "Opera ve bale", standup: "Stand-up", klasik: "Klasik müzik", festival: "Festival", gosteri: "Gösteri", parti: "Parti", spor: "Maç" };
export const TUR_IKON = { konser: "🎵", tiyatro: "🎭", opera: "🩰", standup: "🎤", klasik: "🎻", festival: "🎪", gosteri: "✨", parti: "🪩", spor: "🏟️" };
export const AJANDA_TUR = { konser: "Konser", klasik: "Konser", festival: "Konser", parti: "Konser", spor: "Maç / Spor" };
const tarih = (an) => new Date(`${an.slice(0, 10)}T12:00:00`);
export const gunYaz = (an, uzun = true) => tarih(an).toLocaleDateString("tr-TR", { day: "numeric", month: uzun ? "long" : "short", ...(uzun ? { weekday: "long" } : { weekday: "short" }) });
export const kisaGun = (an) => tarih(an).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
// Saati bilinmeyen kayda saat uydurulmaz.
export const saatYaz = (an) => (an.length > 10 ? an.slice(11, 16).replace(":", ".") : "saati belli değil");
export const anYaz = (an, uzun = true) => `${gunYaz(an, uzun)}, ${saatYaz(an)}`;
export const kacGun = (an) => Math.round((tarih(an) - tarih(todayISO())) / 86400000);
export const kalanYaz = (an) => { const n = kacGun(an); return n <= 0 ? "Bugün" : n === 1 ? "Yarın" : `${n} gün`; };
export const tl = (n) => `${Math.round(n).toLocaleString("tr-TR")} ₺`;
// ---------- Türkiye araması: yalnız arama yapılınca iner ----------
export const TR = { hazir: false, hata: false, okundu: 0, l: [] };
let trIniyor = null;
const trAdres = (k) => (k.startsWith("x") ? `https://www.biletix.com/etkinlik/${k.slice(1)}/TURKIYE/tr` : `https://bilettakvimi.com${k}`);
export function trIsle(d) { TR.l = (d?.l || []).filter(x => suren(x[1]) && !konuMu(x[0])).map(x => ({ ad: x[0], an: x[1], sehir: x[2], mekan: x[3], url: trAdres(x[4]), dolu: Boolean(x[5]), iz: duz(`${x[0]} ${x[3]} ${x[2]}`) })); TR.hazir = true; }
export function trYukle() {
  if (TR.hazir && Date.now() - TR.okundu < 3600000) return Promise.resolve();
  return (trIniyor ||= (async () => {
    try {
      const r = await fetchWithTimeout(`./data/gise-tr.json?ts=${Math.floor(Date.now() / 3600000)}`, {}, 20000);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      trIsle(await r.json());
      TR.okundu = Date.now();
      TR.hata = false;
    } catch { TR.hata = true; }
    trIniyor = null;
  })());
}
// Ankara'nın ayrıntılı listesinde zaten duran gece ikinci kez gösterilmez.
export function trBul(soz, { bas = "", son = "9" } = {}) {
  const s = duz(soz).split(" ").filter(Boolean);
  if (!s.join("")) return [];
  const bizde = (q) => q.sehir === "Ankara" && V.l.some(x => x.seans.some(w => w.an.slice(0, 10) === q.an.slice(0, 10)) && (duz(x.ad).includes(duz(q.ad)) || duz(q.ad).includes(duz(x.ad))));
  const adda = (q) => s.every(k => duz(q.ad).includes(k)); // adında geçen, yalnız şehri ya da salonu tutandan önce
  return TR.l.filter(q => s.every(k => q.iz.includes(k)) && q.an.slice(0, 10) >= bas && q.an.slice(0, 10) <= son && !bizde(q))
    .sort((a, b) => (b.sehir === "Ankara") - (a.sehir === "Ankara") || adda(b) - adda(a) || a.an.localeCompare(b.an));
}
export const goreceli = (an) => { const n = kacGun(an); return n === 0 ? "Bugün" : n === 1 ? "Yarın" : n < 7 ? tarih(an).toLocaleDateString("tr-TR", { weekday: "long" }) : gunYaz(an); };

// ---------- seans ve fiyat ----------
export const alinir = (s) => s.s.some(y => y[2] === "var" || y[2] === "az");
export const dolu = (s) => !s.sat && s.s.length > 0 && !alinir(s) && s.s.every(y => y[2] === "yok");
export const enUcuz = (s) => { const l = s.s.filter(y => y[1] && (y[2] === "var" || y[2] === "az")).map(y => y[1]); return l.length ? Math.min(...l) : 0; };
export const etkinlikUcuz = (x) => { const l = x.seans.map(enUcuz).filter(Boolean); return l.length ? Math.min(...l) : 0; };
export const ilkSeans = (x) => x.seans.find(alinir) || x.seans.find(s => s.sat) || x.seans[0];
export const satici = (s) => s.s.find(y => (y[2] === "var" || y[2] === "az") && y[1] === enUcuz(s)) || s.s.find(y => y[2] !== "yok") || s.s[0];
// Koltuk grupları: açık olan en ucuz grup ve dolanlar.
export function grupDurumu(s) {
  const k = s.kat || [], acik = k.filter(g => g[3] < g[2]), blok = k.reduce((a, g) => a + g[2], 0);
  if (!k.length) return null;
  const dolan = k.filter(g => g[3] >= g[2]), ucuz = acik[0], pay = ucuz && blok >= 3 ? ucuz[3] / ucuz[2] : 0;
  return { acik, dolan, ucuz, pay, sonraki: acik.find(g => g[1] > (ucuz?.[1] || 0)), ucuzDoldu: Boolean(k[0] && k[0][3] >= k[0][2] && acik.length) };
}
// İki kişinin kasada ödeyeceği: en ucuz açık bilet ve biliniyorsa hizmet bedeli.
export function ikiKisi(s) {
  const f = enUcuz(s), g = (s.kat || []).find(k => k[1] === f && k[3] < k[2]) || (s.kat || []).find(k => k[3] < k[2]);
  return f ? { tutar: 2 * (f + (g?.[4] || 0)), hizmet: g?.[4] || 0, bilinir: Boolean(g?.[4]) } : null;
}
// Devlet sahnesinde kural bellidir; ötekilerde satıcının sayfasında yazan kullanılır.
export const iadeSaat = (x) => (x.iade === 0 || x.iade ? x.iade : x.kurum === "dob" ? 48 : null);
export function iadeAn(x, an) {
  const n = iadeSaat(x);
  if (!n || an.length < 11) return "";
  const d = new Date(Date.parse(`${an}:00+03:00`) - n * 3600000 + 3 * 3600000);
  return d.toISOString().slice(0, 16);
}

// ---------- zevk: iki kişi ayrı ayrı ----------
const esSay = (l) => { const m = {}; l.forEach(a => { const k = duz(a); if (k) m[k] = (m[k] || { ad: a, n: 0 }); if (k) m[k].n++; }); return Object.values(m); };
const MUZIK_TARZ = [["metal", "metal"], ["rock", "rock"], ["alternat", "alternatif"], ["indie", "alternatif"], ["pop", "pop"], ["hip", "rap"], ["rap", "rap"], ["elektron", "elektronik"], ["electro", "elektronik"], ["dance", "elektronik"], ["caz", "caz"], ["jazz", "caz"], ["blues", "blues"], ["klasik", "klasik"], ["classical", "klasik"], ["soundtrack", "film müziği"], ["halk", "halk"], ["folk", "folk metal"], ["world", "dünya"], ["arabesk", "arabesk"]];
const FILM_TEMA = { "Komedi": ["komedi", "absürt"], "Dram": ["dram", "psikolojik"], "Suç": ["polisiye"], "Gizem": ["polisiye", "psikolojik"], "Gerilim": ["psikolojik", "polisiye"], "Romantik": ["romantik"], "Müzik": ["müzikal"], "Fantastik": ["fantastik"], "Tarih": ["tarihi"] };
let bellek = null;
export function zevkler() {
  const oy = kayitlar("oy"), takip = kayitlar("takip"), iz = `${ben()}|${oy.length}|${Math.max(0, ...oy.map(x => x.updatedAt))}|${takip.length}|${V.takip.length}|${state.music?.favorites?.length}|${state.partnerFavoriler?.length}|${state.partnerSanatci?.length}`;
  if (bellek?.iz === iz) return bellek;
  const kur = (kim) => {
    const benim = kim === ben(), z = benim ? zevkProfili() : null, sanatci = new Map(), tarz = {}, ekle = (ad, p) => { const k = duz(ad); if (k.length > 2) sanatci.set(k, { ad, p: Math.max(p, sanatci.get(k)?.p || 0) }); };
    if (benim) { z.sanatci.forEach(x => ekle(x.ad, x.p >= 8 ? 1 : 0.8)); (state.music.favorites || []).forEach(t => ekle(t.artist, 0.7)); }
    else { (state.partnerSanatci || []).forEach(a => ekle(a, 0.9)); esSay((state.partnerFavoriler || []).map(t => t.artist)).forEach(x => ekle(x.ad, x.n > 1 ? 0.9 : 0.7)); }
    V.takip.filter(x => x.kim?.includes(kim)).forEach(x => ekle(x.ad, 0.9));
    takip.filter(x => x.kim === kim).forEach(x => (x.birak ? sanatci.delete(duz(x.ad)) : ekle(x.ad, 1)));
    (benim ? z.tur : []).forEach(t => { const m = MUZIK_TARZ.find(([k]) => duz(t.ad).includes(k)); if (m) tarz[m[1]] = Math.max(tarz[m[1]] || 0, 0.7); });
    (benim ? z.azTur : []).forEach(t => { const m = MUZIK_TARZ.find(([k]) => duz(t.ad).includes(k)); if (m) tarz[m[1]] = -0.6; });
    const f = (benim ? benimZevk() : esZevk()).tur || {};
    Object.entries(f).forEach(([g, o]) => { if (o.n >= 4) (FILM_TEMA[g] || []).forEach(t => { tarz[t] = Math.max(-0.7, Math.min(0.7, (tarz[t] || 0) + (o.ort - 3.4) * 0.5)); }); });
    // Destede verilen oylar tarz tarz birikir: üç kez geçilen tür artık önerilmez.
    const say = {};
    oy.filter(x => x.kim === kim).forEach(x => [...(x.tarz || []), `tur:${x.tur}`].forEach(t => { const o = (say[t] ||= { a: 0, h: 0 }); if (x.v > 0) o.a++; else o.h++; }));
    Object.entries(say).forEach(([t, o]) => { const n = o.a + o.h; if (n >= 2) tarz[t] = Math.max(-1, Math.min(1, (tarz[t] || 0) * 0.5 + ((o.a - o.h) / (n + 1)))); });
    return { kim, sanatci, tarz, say, n: oy.filter(x => x.kim === kim).length };
  };
  return (bellek = { iz, alperen: kur("alperen"), zeynep: kur("zeynep") });
}
export const zevkSifirla = () => { bellek = null; };
const adGecer = (k, metin) => ` ${metin} `.includes(` ${k} `);
// 0-1 arası puan ve neden. Bilgi yoksa 0,5'e yakın kalır: bilmediğini bilir gibi yapmaz.
export function kisiPuan(x, z) {
  const oy = oyu(x.id, z.kim), sahne = duz([x.ad, ...(x.kisi || [])].join(" ")), benzer = (x.benzer || []).map(duz), arti = [], eksi = [];
  let p = 0.5;
  for (const [k, a] of z.sanatci) if (adGecer(k, sahne)) { p = 0.94; arti.push({ g: 3, tip: "sanatci", ad: a.ad }); break; }
  if (p < 0.9) for (const [k, a] of z.sanatci) if (benzer.includes(k)) { p += 0.27 * a.p; arti.push({ g: 2, tip: "benzer", ad: a.ad }); break; }
  const t = [...(x.tarz || []), `tur:${x.tur}`].map(k => [k, z.tarz[k]]).filter(([, v]) => v);
  if (t.length) {
    const en = t.reduce((a, b) => (Math.abs(b[1]) > Math.abs(a[1]) ? b : a)), ort = t.reduce((a, b) => a + b[1], 0) / t.length;
    p += ort * 0.32;
    if (en[1] >= 0.3) arti.push({ g: 1, tip: "tarz", ad: en[0], say: z.say[en[0]] }); else if (en[1] <= -0.3) eksi.push({ g: 1, tip: "tarz", ad: en[0], say: z.say[en[0]] });
  }
  if (x.tur === "parti") p -= 0.12;
  if (oy) p = oy > 0 ? Math.max(p, 0.88) : 0.04;
  if (oy > 0) arti.unshift({ g: 4, tip: "oy" });
  return { p: Math.max(0, Math.min(1, p)), arti, eksi };
}
export function uyum(x) {
  const z = zevkler(), a = kisiPuan(x, z.alperen), b = kisiPuan(x, z.zeynep), alt = Math.min(a.p, b.p), ust = Math.max(a.p, b.p);
  // Ortak beğeni önce: birinin hiç istemediği şey, öteki çok sevse de başa geçmez.
  return { alperen: a, zeynep: b, p: alt < 0.15 ? alt : 0.6 * alt + 0.4 * ust };
}
const tarzAd = (t) => (t.startsWith("tur:") ? (TUR_AD[t.slice(4)] || "bu tür").toLocaleLowerCase("tr-TR") : t);
// Neden uyar, neden uymaz: yalnız gerçek kayda dayanan cümle. Dayanak yoksa tahmin olduğunu söyler.
export function neden(x, s = ilkSeans(x)) {
  const u = uyum(x), [b, e] = [u[ben()], u[es()]], ad = adi(es());
  const soz = (o, kim) => {
    const a = o.arti[0];
    if (!a) return "";
    if (a.tip === "oy") return `${kim ? `${kim} bunu` : "Bunu"} afiş destesinde ${kim ? "seçti" : "seçtin"}`;
    if (a.tip === "sanatci") return kim ? `${a.ad}, ${kim} için takipte` : `${a.ad} senin çok dinlediklerinden`;
    if (a.tip === "benzer") return kim ? `${kim} ${a.ad} dinliyor, bu ona yakın` : `${a.ad} dinliyorsun, bu ona yakın`;
    return kim ? `${kim} ${tarzAd(a.ad)} seviyor` : `${tarzAd(a.ad)} seviyorsun`;
  };
  const ortak = b.arti.find(q => q.tip === "tarz" && e.arti.some(w => w.tip === "tarz" && w.ad === q.ad));
  const l = ortak && !b.arti.some(q => q.g > 1) && !e.arti.some(q => q.g > 1) ? [`İkiniz de ${tarzAd(ortak.ad)} seviyorsunuz`] : [soz(b, ""), soz(e, ad)].filter(Boolean);
  const evet = l.length ? `${l.join(", ")}.` : zevkler()[ben()].n < 8 ? "Zevkinizi henüz az biliyorum, birkaç afiş seçince burası dolar." : "Size uyduğuna dair elimde bir iz yok, değişiklik olsun diye burada.";
  const h = [], g = s && grupDurumu(s), ust = (x.gecmis || []).at(-1)?.[1] - (x.gecmis || [])[0]?.[1];
  for (const [o, kim] of [[b, ""], [e, ad]]) {
    const q = o.eksi[0];
    if (q) h.push(q.say?.h >= 2 ? `${kim || "Sen"} ${tarzAd(q.ad)} afişlerini ${q.say.h} kez ${kim ? "geçti" : "geçtin"}` : `${kim ? `${kim} ${tarzAd(q.ad)} pek sevmiyor` : `${tarzAd(q.ad)} pek sevmiyorsun`}`);
  }
  if (s && dolu(s)) h.push("bu gecenin bütün yerleri dolu");
  else if (g?.ucuzDoldu) h.push(`en ucuz yerler dolmuş, açık olan ${tl(g.ucuz[1])}’den başlıyor`);
  if (iadeSaat(x) === 0) h.push("biletin iadesi yok");
  if (ust > 0 && ust / x.gecmis[0][1] >= 0.15) h.push(`fiyatı izlemeye başladığımdan beri ${tl(ust)} arttı`);
  if (s?.an.length > 10 && s.an.slice(11, 13) >= "21" && ![5, 6].includes(new Date(`${s.an.slice(0, 10)}T12:00:00`).getDay())) h.push("geç başlıyor, ertesi gün hafta içi");
  const buyuk = (t) => t.charAt(0).toLocaleUpperCase("tr-TR") + t.slice(1);
  return { evet: buyuk(evet), hayir: h.length ? `${buyuk(h.slice(0, 2).join(", "))}.` : "" };
}

// ---------- listeler ----------
const secilir = (x) => x.seans.some(s => alinir(s) || s.sat);
export function sizeGore({ n = 60, tur = "", bas = "", son = "9", kendi = "" } = {}) {
  return V.l.filter(x => secilir(x) && (!tur || x.tur === tur) && x.seans.some(s => s.an.slice(0, 10) >= bas && s.an.slice(0, 10) <= son))
    .map(x => { const u = uyum(x); return { x, u, p: (kendi ? u[kendi].p : u.p) + (x.img ? 0.04 : 0) - Math.min(0.06, kacGun(ilkSeans(x).an) / 2000) }; }).filter(o => o.p > 0.3).sort((a, b) => b.p - a.p).slice(0, n);
}
// Satışı açılacaklar: gün ve saat bilet sitesinden okunur; aynı an açılan geceler tek satırdır.
export function acilislar() {
  const m = new Map();
  for (const x of V.l) for (const s of x.seans) if (s.sat) { const k = `${x.id}|${s.sat}`; if (!m.has(k)) m.set(k, { x, sat: s.sat, seans: [] }); m.get(k).seans.push(s); }
  return [...m.values()].sort((a, b) => a.sat.localeCompare(b.sat));
}
const SON_SOZ = /(^| )(son (turne|gosteri|temsil|kez|oyun)|veda|final)( |$)/;
// Kapanmadan gör: veda turnesi olduğunu kendi söyleyenler ve bir süredir oynayıp satışta tek gecesi kalanlar.
export function kapananlar() {
  return V.l.filter(x => ["tiyatro", "opera", "konser", "standup", "gosteri", "klasik"].includes(x.tur) && secilir(x)).map(x => {
    const veda = SON_SOZ.test(duz(x.ad)), tek = x.seans.length === 1 && (x.oynadi || 0) >= 2 && ["tiyatro", "opera"].includes(x.tur);
    return veda ? { x, neden: "Adında veda yazıyor" } : tek ? { x, neden: `Satışta tek gecesi kaldı: ${kisaGun(x.seans[0].an)}` } : null;
  }).filter(Boolean).filter(o => uyum(o.x).p > 0.25).sort((a, b) => a.x.seans.at(-1).an.localeCompare(b.x.seans.at(-1).an));
}
export const gunun = (gun) => V.l.flatMap(x => x.seans.filter(s => s.an.slice(0, 10) === gun).map(s => ({ x, s }))).sort((a, b) => a.s.an.localeCompare(b.s.an));
// Müzik kartı: ikisinin de sevdiği adların Ankara tarihleri, iki kaynaktan tek liste.
export function sevdikleri() {
  const z = zevkler()[ben()], l = V.l.filter(x => ["konser", "klasik", "festival"].includes(x.tur)).map(x => ({ x, k: kisiPuan(x, z).arti.find(a => a.tip === "sanatci") })).filter(o => o.k).map(o => ({ g: o.x.id, ad: o.x.ad, kim: o.k.ad, an: ilkSeans(o.x).an, mekan: ilkSeans(o.x).mekan, sehir: "Ankara", f: etkinlikUcuz(o.x) }));
  const var1 = new Set(l.map(o => `${duz(o.kim)}|${o.an.slice(0, 10)}`));
  V.takip.filter(t => t.kim?.includes(ben()) && !var1.has(`${duz(t.ad)}|${t.an.slice(0, 10)}`)).forEach(t => l.push({ ad: t.baslik || t.ad, kim: t.ad, an: t.an, mekan: t.mekan, sehir: t.sehir, tr: t.tr, url: t.url }));
  return l.sort((a, b) => a.an.localeCompare(b.an));
}
// JARVIS ve arama: söze uyan etkinlikler. butce iki kişiliktir.
export function bul({ gun = "", son = "", butce = 0, tur = "", soz = "" } = {}) {
  const s = duz(soz), bas = gun || todayISO(), bit = son || (gun ? gun : "9");
  return V.l.filter(x => !tur || x.tur === tur || (tur === "konser" && ["klasik", "festival"].includes(x.tur))).flatMap(x => {
    if (s && !s.split(" ").every(k => duz(`${x.ad} ${(x.kisi || []).join(" ")} ${(x.tarz || []).join(" ")} ${(x.benzer || []).join(" ")} ${x.seans[0].mekan}`).includes(k))) return [];
    const l = x.seans.filter(q => alinir(q) && q.an.slice(0, 10) >= bas && q.an.slice(0, 10) <= bit && (!butce || (ikiKisi(q)?.tutar || Infinity) <= butce));
    return l.length ? [{ x, s: l[0], p: uyum(x).p }] : [];
  }).sort((a, b) => b.p - a.p);
}
