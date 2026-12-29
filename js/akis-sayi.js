// Akış'ın veri tarafı: günün sayısı, çeviri, takip edilen olaylar, tahmin, sofra konusu, balon. Ekran çizmez.
// Sayı kişiye özeldir ve telefonda durur (SAYI). İkisini ilgilendirenler ortak listededir: state.shared.akisOrtak, firebase.js akisOrtakBirlestir ile birleşir.
import { dil } from "./akis-dil.js?v=9.48.10";
import { state, saveLocal, todayISO, partnerProfileId, profileDisplayName } from "./state.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=9.48.10";

const SAYI = "arslanlife_akis_sayi", CEVIRI = "arslanlife_akis_ceviri";
const GUN = 86400000;
const oku = (k, y) => { try { return JSON.parse(localStorage.getItem(k)) || y; } catch { return y; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn("Akış kaydı:", e); } };
const ben = () => state.config?.profile || "alperen";
const kisa = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const aiVar = () => Boolean(state.config?.geminiKey);
const sor = async (metin, enFazla = 3000) => extractJsonObject(await callGemini([{ text: metin }], true, { maxOutputTokens: enFazla, temperature: 0.4, quick: true }));
export const TURLER = ["turkiye", "dunya", "ekonomi", "teknoloji", "bilim", "tarih", "spor", "ilginc"];
const AGIR = /cinayet|katliam|saldırı|deprem|enkaz|facia|ölü|öldü|öldür|yaralı|patlama|savaş|kaza|yangın|tutuklan|gözaltı|işkence|idam|hapis|rüşvet|mütalaa|terör|bomba|kanser|taciz|istismar|cenaze|can verdi|can kaybı|hayatını kaybe/i;
export const agirMi = (c) => AGIR.test(`${c?.title} ${c?.summary}`);

// ---- olay benzerliği (scripts/fetch_feed.py kok ile aynı fikir) ----
const DUR = new Set("için ile gibi daha kadar sonra önce olan oldu olarak ancak göre bugün yeni türkiye türk açıkladı açıklama dedi etti eden bir bu ilk son yıl gün aralık ocak".split(" "));
export const kokler = (m) => [...new Set((String(m || "").toLocaleLowerCase("tr").match(/[a-zçğıöşü0-9]{3,}/g) || []).filter(w => !DUR.has(w)).map(w => w.slice(0, 5)))];
export function ayniOlay(a, b) { const o = a.filter(w => b.includes(w)).length; return o >= 3 || (o >= 2 && o / Math.min(a.length, b.length) >= 0.4); }

// ---- olay: bir haber bir kez görünür ----
// Derleyici (scripts/olay.py) aynı olayı yazan haberlere ortak `olay` kimliği verir; `uyeler` o haberlerin kimlikleridir.
let olayAdi = new Map(); // haber kimliği -> olay kimliği
export function olaylariKur(kartlar) { olayAdi = new Map(kartlar.filter(c => c.olay).flatMap(c => [c.id, ...(c.uyeler || [])].map(u => [u, c.olay]))); }
export const olayKimligi = (c) => c?.olay || olayAdi.get(c?.id) || "";
export const olayGoruldu = (c, gordu) => gordu.has(c.id) || gordu.has(olayKimligi(c)) || (c.uyeler || []).some(u => gordu.has(u));
// Olay kimliği olmayan eski kart için başlık karşılaştırması. Yanlış eşleşme haberi gizler, o yüzden ayniOlay'dan sıkıdır.
const GENEL_KOK = new Set(["haber", "açıkl", "dünya", "yılın", "büyük", "karşı", "yapay", "zeka", "2026", "2027"]);
const kokBellek = new Map();
const baslikKok = (c) => { if (!kokBellek.has(c.title)) { if (kokBellek.size > 1500) kokBellek.clear(); kokBellek.set(c.title, kokler(c.title).filter(w => !GENEL_KOK.has(w))); } return kokBellek.get(c.title); };
export function ayniHaber(x, y) {
  const p = olayKimligi(x), q = olayKimligi(y);
  if (p && q) return p === q;
  const a = baslikKok(x), b = baslikKok(y), o = a.filter(w => b.includes(w)).length;
  return o >= 3 && o / Math.min(a.length, b.length) >= 0.5 && Math.abs((x.publishedAt || 0) - (y.publishedAt || 0)) < 4 * 86400000;
}
// Zaman çizgisi satırı: eski kartlarda {'date': …, 'event': …} diye kod kalmış olabilir, "tarih: olay" olarak okunur.
export function zamanSatiri(m) {
  if (m && typeof m === "object") return Object.values(m).filter(Boolean).join(": ");
  const s = String(m || "").trim();
  return /^\{\s*['"]/.test(s) ? [...s.matchAll(/:\s*(?:'(.*?)'|"(.*?)")\s*(?=,\s*['"]|\}|$)/g)].map(x => x[1] ?? x[2]).filter(Boolean).join(": ") : s;
}

// ---- kişisel alanlar ----
export function akisAlan() {
  const a = state.akis = state.akis && typeof state.akis === "object" ? state.akis : {};
  if (!Array.isArray(a.takip)) a.takip = [];
  if (!Array.isArray(a.okunan)) a.okunan = [];
  return a;
}
export function okunduYaz(c) {
  const a = akisAlan();
  if (!c?.title || a.okunan[0]?.id === c.id) return;
  a.okunan = [{ id: c.id, t: kisa(c.title, 90), k: c.category || "ilginc", e: (c.tags || []).slice(0, 3).map(x => kisa(x, 24)), ts: Date.now() }, ...a.okunan.filter(x => x.id !== c.id)].slice(0, 120);
}

// ---- çeviri: anahtar GitHub'da yokken İngilizce gelen kartlar telefonda Türkçeleşir ----
const yabanci = (c) => (c.dil === "en" || (!c.dil && c.source === "ScienceDaily")) && !c.ai;
let ceviri = null;
const ceviriler = () => (ceviri ||= oku(CEVIRI, {}));
// Yapay zekâdan geçmemiş haberde "'Ad' filmi" ya da "'Ad' dizisi" diye anılan yapım da film sayfasına bağlanır.
const ANILAN = /(?:^|[\s(])['‘"“]([\p{Lu}\p{N}][^'‘’"“”\n]{0,60}(?:['’]\p{Ll}[^'‘’"“”\n]{0,30})?)['’"”]\s+(?:adlı\s+|isimli\s+)?(film|dizi)/giu;
const BASLIK_YAPIM = /^([\p{Lu}\p{N}][\p{L}\p{N}:'&.\- ]{1,48}?)\s+(filmi|dizisi)\b/iu;
export function metindenYapim(metin) {
  const l = new Map(), str = String(metin || "");
  for (const [, ad, tip] of str.matchAll(ANILAN)) {
    const k = ad.trim().toLowerCase(), t = tip.toLowerCase().startsWith("dizi") ? "dizi" : "film";
    if (k && !l.has(k)) l.set(k, { ad: ad.trim(), yil: "", tip: t });
  }
  const bm = str.match(BASLIK_YAPIM);
  if (bm) {
    const ad = bm[1].trim(), k = ad.toLowerCase(), t = bm[2].toLowerCase().startsWith("dizi") ? "dizi" : "film";
    if (ad.length >= 2 && ad.split(/\s+/).length <= 6 && !l.has(k)) l.set(k, { ad, yil: "", tip: t });
  }
  return [...l.values()].slice(0, 6);
}
const yapimEkle = (h) => { if (!h.isNews || h.yapimlar?.length) return h; const y = metindenYapim(`${h.title}. ${h.summary}`); return y.length ? { ...h, yapimlar: y } : h; };
export function kartHazirla(c) { const t = ceviriler()[c.id], d = sayiOku()?.duzen?.[c.id]; return yapimEkle(t || d ? { ...c, ...(yabanci(c) ? { en: { title: c.title, summary: c.summary, deep: c.deep, highlights: c.highlights } } : {}), ...t, ...d, dil: "tr" } : c, c); }
// Türkçesi hazır olmayan kart akışa girmez; çevrilince kendiliğinden gelir.
// Türkçe diye gelen ama İngilizce kalmış metin (eski taramalar): sık İngilizce kelimelerin oranı.
const INGILIZCE = /\b(?:the|and|of|with|for|from|that|has|have|was|were|are|says|said|after|over|to|by|an|is)\b/gi;
const ingilizceKaldi = (c) => { const m = `${c.title} ${c.summary}`; return c.isNews && (m.match(INGILIZCE) || []).length / Math.max(4, m.split(/\s+/).length) > 0.12; };
export const okunurMu = (c) => dil() === "en" || Boolean(ceviriler()[c.id]) || !(yabanci(c) || ingilizceKaldi(c));
async function cevir(kartlar) {
  const l = kartlar.filter(c => yabanci(c) && !ceviriler()[c.id]).sort((x, y) => (y.sourceCount || 1) - (x.sourceCount || 1) || y.publishedAt - x.publishedAt).slice(0, 12);
  if (!l.length || !aiVar()) return false;
  const r = await sor(`Bu haberleri akıcı, sade Türkçeye çevirip kısalt. Metinde olmayan bilgi ekleme, "olabilir" gibi ihtimal sözlerini koru.
Her biri için: i, title (en çok 10 kelime), summary (1-2 cümle), highlights (2-3 kısa madde), deep (4-5 cümle), tags (2-3 Türkçe etiket), yapimlar (haber filmler ya da diziler hakkındaysa uluslararası özgün adları; yoksa []), oyunlar (haber video oyunları hakkındaysa adları; yoksa []), eski_olay (başlıktaki ana olgu y tarihinden en az 4 gün önce olduysa ve metin zamanını yazıyorsa en çok 4 kelime, ör. "Kasım'da duyuruldu"; yoksa ""; tahmin etme).
SADECE JSON: {"l":[{"i":0,"title":"","summary":"","highlights":[""],"deep":"","tags":[""],"yapimlar":[{"ad":"","yil":"","tip":"film ya da dizi"}],"oyunlar":[""],"eski_olay":""}]}
${JSON.stringify(l.map((c, i) => ({ i, t: c.title, y: new Date(c.publishedAt).toLocaleDateString("tr-TR"), m: kisa(c.deep || c.summary, 900) })))}`, 7000);
  const yeni = {};
  (r.l || []).forEach(x => { const c = l[x.i]; if (c && x.title && x.summary) yeni[c.id] = { title: kisa(x.title, 120), summary: kisa(x.summary, 320), highlights: (x.highlights || []).map(h => kisa(h, 200)).slice(0, 4), deep: kisa(x.deep || x.summary, 1300), tags: (x.tags || []).map(t => kisa(t, 24).toLowerCase()).slice(0, 3), icebreaker: "", yapimlar: (Array.isArray(x.yapimlar) ? x.yapimlar : []).filter(y => y?.ad && (y.tip === "film" || y.tip === "dizi")).map(y => ({ ad: kisa(y.ad, 90), yil: /^(19|20)\d\d$/.test(y.yil) ? String(y.yil) : "", tip: y.tip })).slice(0, 6), oyunlar: (Array.isArray(x.oyunlar) ? x.oyunlar : []).filter(o => typeof o === "string" && o.trim()).map(o => kisa(o, 90)).slice(0, 6), ...(typeof x.eski_olay === "string" && x.eski_olay.trim() ? { eskiOlay: kisa(x.eski_olay, 40) } : {}) }; });
  const duran = new Set(kartlar.map(c => c.id));
  ceviri = { ...Object.fromEntries(Object.entries(ceviriler()).filter(([k]) => duran.has(k))), ...yeni };
  yaz(CEVIRI, ceviri);
  return Object.keys(yeni).length > 0;
}

// ---- günün sayısı ----
const isoGun = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export function sayiKimlik(t = Date.now()) {
  const s = new Date(t).getHours();
  return s < 5 ? `${isoGun(t - GUN)}-aksam` : `${isoGun(t)}-${s < 15 ? "sabah" : "aksam"}`;
}
let sayi;
export function sayiOku() { if (sayi === undefined) sayi = oku(SAYI, null); return sayi?.kim === ben() ? sayi : null; }
const sayiYaz = (s) => { sayi = s; yaz(SAYI, s); };
export const sayiAdi = (id = sayiKimlik()) => (id.endsWith("sabah") ? "Sabah sayısı" : "Akşam sayısı");
export const sayiKartlari = () => (sayiOku()?.kartlar || []).map(kartHazirla);
export const sayiDakika = () => Math.max(1, Math.round(sayiKartlari().reduce((n, c) => n + `${c.title} ${c.summary}`.split(/\s+/).length * 1.6, 0) / 170));

function secVarsayilan(aday) {
  const l = [], say = {};
  const kapak = aday.find(c => c.image && !agirMi(c)) || aday[0];
  [2, 4].forEach(sinir => [kapak, ...aday].forEach(c => { if (c && l.length < 8 && !l.includes(c) && (say[c.category] || 0) < sinir) { l.push(c); say[c.category] = (say[c.category] || 0) + 1; } }));
  return l;
}
export function sayiKur(aday) {
  const id = sayiKimlik(), eski = sayiOku();
  if (eski?.id === id || aday.length < 4) return eski;
  const gecmis = new Set([...(eski?.gecmis || []), ...(eski?.kartlar || []).map(c => c.id)]);
  const taze = aday.filter(c => !gecmis.has(c.id) && okunurMu(c));
  const l = secVarsayilan(taze.length >= 8 ? taze : aday.filter(okunurMu));
  const t = l.concat(taze).find(c => ["ilginc", "bilim"].includes(c.category) && !agirMi(c));
  sayiYaz({ id, kim: ben(), ts: Date.now(), kartlar: l, gecmis: [...gecmis].slice(-60), duzen: {}, tuhaf: t ? { kart: t, luna: "", ra: "" } : null });
  return sayi;
}

// JARVIS'in haberleri bağlayabilmesi için kaba bilgi: tutar, sağlık ayrıntısı veya kişi adı gitmez.
export function baglam() {
  const b = todayISO(), s = state.shared || {}, canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
  const gezi = canli(s.trips).filter(t => (t.endDate || t.startDate || "") >= b).slice(0, 3).map(t => `${kisa(t.title, 40)} (${t.startDate})`);
  const fatura = [...new Set(canli(s.bills).map(f => kisa(f.name, 24)))].slice(0, 6);
  return [`Ankara'da yaşayan bir çift, iki kedileri var`, gezi.length && `Yaklaşan geziler: ${gezi.join("; ")}`, fatura.length && `Düzenli ödemeleri: ${fatura.join(", ")}`, canli(s.vehicle).length && "Arabaları var", canli(state.films).length && "Film ve dizi izliyorlar"].filter(Boolean).join(". ");
}

async function sayiDuzenle(aday) {
  const s = sayiOku();
  if (!s || s.ai || !aiVar()) return false;
  const l = [...s.kartlar, ...aday.filter(c => okunurMu(c) && !s.kartlar.some(x => x.id === c.id) && !s.gecmis.includes(c.id))].slice(0, 44).map(kartHazirla), a = akisAlan();
  const acik = acikTahminler();
  const sevdigi = Object.entries(a.weights || {}).sort((x, y) => y[1] - x[1]).slice(0, 4).map(x => x[0]).join(", "), konu = Object.entries(a.tagWeights || {}).filter(x => x[1] > 0.5).sort((x, y) => y[1] - x[1]).slice(0, 8).map(x => x[0]).join(", ");
  const r = await sor(`Küçük bir kişisel derginin yayın yönetmenisin. Okurun: ${baglam()}. Sevdiği alanlar: ${sevdigi}${konu ? `; konular: ${konu}` : ""}.
Aşağıdaki haberlerden bu sayının içeriğini seç. Yalnız verilen metne dayan; bilgi, rakam ya da sonuç uydurma. Taraf tutma, tartışmalı olayda "iddia" sözünü koru.
- yazilar: en çok 8 haber. İlki kapak: ilgi çekici, ağır olmayan, görseli olan (g=1). Aynı olaydan bir tane, aynı türden en çok iki tane. Önemli gündemi atlama ama sayıyı felaketle doldurma.
  Her biri: i, baslik (en çok 10 kelime, tık tuzağı yok), ozet (1-2 cümle), tur (${TURLER.join("|")}), bizeNe (bu çifti GERÇEKTEN ilgilendiren somut bir bağ varsa 1 cümle; zorlama ise "").
- tuhaf: günün en tuhaf, kimsenin zarar görmediği haberi. i ve onu sunan iki kedinin birer kısa repliği: luna (bilmiş, kuru mizahlı), ra (heyecanlı, konuyu mamaya bağlar). Uygun haber yoksa null.
- sofra: akşam yemeğinde bir çiftin konuşacağı tek açık uçlu soru, haberlerden birinden doğsun, siyaset ve ölüm olmasın. En çok 20 kelime.
- tahmin: sonucu 1-10 gün içinde haberlerden kesin öğrenilecek bir şey (maç, açıklanacak rakam, karar, ödül). i, soru, secenekler (2-3 kısa ve birbirini dışlayan). Ölüm, dava ve siyasi çekişme olmasın. Uygunu yoksa null.
${acik.length ? `- sonuclar: şu açık tahminlerden sonucu bu haberlerde AÇIKÇA yazanlar: ${JSON.stringify(acik.map(t => ({ id: t.id, soru: t.soru, secenekler: t.sec })))}. Her biri {id, s: seçenek sırası (0'dan), i: kanıt haberi}. Emin değilsen yazma.\n` : ""}SADECE JSON: {"yazilar":[{"i":0,"baslik":"","ozet":"","tur":"","bizeNe":""}],"tuhaf":{"i":0,"luna":"","ra":""},"sofra":"","tahmin":{"i":0,"soru":"","secenekler":["",""]},"sonuclar":[]}
HABERLER: ${JSON.stringify(l.map((c, i) => ({ i, t: c.category, g: c.image ? 1 : 0, b: c.title, m: kisa(c.deep || c.summary, 300) })))}`, 5000);
  return sayiCevap(r, l);
}
// Gemini cevabını süzer; bozuk alan atılır, eldeki sayı durur.
export function sayiCevap(r, l) {
  const s = sayiOku(), sec = [], duzen = {};
  (Array.isArray(r?.yazilar) ? r.yazilar : []).forEach(y => {
    const c = l[y?.i];
    if (!c || sec.includes(c) || sec.length >= 8 || !y.baslik || !y.ozet) return;
    sec.push(c);
    duzen[c.id] = { title: kisa(y.baslik, 120), summary: kisa(y.ozet, 340), ...(TURLER.includes(y.tur) ? { category: y.tur } : {}), ...(kisa(y.bizeNe, 220) ? { bizeNe: kisa(y.bizeNe, 220) } : {}) };
  });
  if (!s || sec.length < 4) return false;
  const t = l[r.tuhaf?.i];
  sayiYaz({ ...s, ai: 1, kartlar: sec, duzen, tuhaf: t && r.tuhaf.luna && r.tuhaf.ra && !agirMi(t) ? { kart: t, luna: kisa(r.tuhaf.luna, 130), ra: kisa(r.tuhaf.ra, 130) } : s.tuhaf });
  const ek = [], gun = s.id.slice(0, 10), h = r.tahmin, hk = l[h?.i];
  if (kisa(r.sofra, 200) && !ortakBul(`sofra-${gun}`)) ek.push({ id: `sofra-${gun}`, tur: "sofra", soru: kisa(r.sofra, 200) });
  const sec2 = (Array.isArray(h?.secenekler) ? h.secenekler : []).map(x => kisa(x, 40)).filter(Boolean).slice(0, 3);
  if (hk && kisa(h.soru, 160) && sec2.length >= 2 && !agirMi(hk) && acikTahminler().length < 2 && !ortakBul(`tahmin-${gun}`)) ek.push({ id: `tahmin-${gun}`, tur: "tahmin", soru: kisa(h.soru, 160), sec: sec2, haber: kisa(hk.title, 120), oy: {} });
  (Array.isArray(r.sonuclar) ? r.sonuclar : []).forEach(x => { const o = acikTahminler().find(t => t.id === x?.id), k = l[x?.i]; if (o && k && Number.isInteger(x.s) && o.sec[x.s]) ek.push({ ...o, sonuc: { s: x.s, haber: kisa(k.title, 120), url: k.url || "", ts: Date.now() } }); });
  if (ek.length) ortakYaz(ek);
  return true;
}

// ---- ortak kayıtlar ----
export const ortak = (tur) => (Array.isArray(state.shared.akisOrtak) ? state.shared.akisOrtak : []).filter(x => x && !x.deleted && x.tur === tur).sort((a, b) => b.createdAt - a.createdAt);
export const ortakBul = (id) => (state.shared.akisOrtak || []).find(x => x?.id === id);
export function ortakYaz(l) {
  const t = Date.now(), m = new Map((state.shared.akisOrtak || []).map(x => [x.id, x]));
  l.forEach(x => m.set(x.id, { ...x, createdAt: x.createdAt || t, updatedAt: t }));
  state.shared.akisOrtak = [...m.values()];
  saveLocal(); pushSharedToCloud();
}
export const acikTahminler = () => ortak("tahmin").filter(t => !t.sonuc && Date.now() - t.createdAt < 14 * GUN);
export const biten = () => ortak("tahmin").filter(t => t.sonuc);
export function tahminOyla(id, s) { const t = ortakBul(id); if (t && !t.sonuc && !t.oy?.[ben()]) ortakYaz([{ ...t, oy: { ...t.oy, [ben()]: { s, ts: Date.now() } } }]); }
export function tahminSonuc(id, s) { const t = ortakBul(id); if (t && !t.sonuc) ortakYaz([{ ...t, sonuc: { s, haber: "", url: "", elle: ben(), ts: Date.now() } }]); }
export function tahminSkor() { const p = partnerProfileId(), l = biten(), n = (k) => l.filter(t => t.oy?.[k]?.s === t.sonuc.s).length; return { ben: n(ben()), es: n(p), top: l.length }; }
export const sofra = () => ortakBul(`sofra-${sayiKimlik().slice(0, 10)}`);

// ---- devamı geldi ----
export const takipte = (c) => akisAlan().takip.find(t => t.id === c?.id || t.parca.some(p => p.id === c?.id));
export function takipDegistir(c) {
  const a = akisAlan(), v = takipte(c);
  if (v) a.takip = a.takip.filter(t => t !== v);
  else a.takip = [{ id: c.id, t: kisa(c.title, 110), kok: kokler(c.title), ts: Date.now(), okundu: 1, parca: [{ id: c.id, t: kisa(c.title, 110), ts: c.publishedAt || Date.now() }] }, ...a.takip].slice(0, 12);
  saveLocal(); pushPersonalToCloud();
  return !v;
}
export const devamlar = () => akisAlan().takip.filter(t => !t.okundu);
export function devamOkundu(id) { const t = akisAlan().takip.find(x => x.id === id); if (t && !t.okundu) { t.okundu = 1; saveLocal(); pushPersonalToCloud(); } return t; }
async function takipIsle(kartlar) {
  const yeni = [];
  akisAlan().takip.forEach(t => {
    const son = Math.max(...t.parca.map(p => p.ts)), c = kartlar.filter(k => k.publishedAt > son && !t.parca.some(p => p.id === k.id) && okunurMu(k) && ayniOlay(t.kok, kokler(k.title))).sort((x, y) => y.publishedAt - x.publishedAt)[0];
    if (c) yeni.push([t, c]);
  });
  if (!yeni.length) return false;
  let r = {};
  if (aiVar()) try { r = await sor(`Okur bu olayları takip ediyor. Her biri için bildiklerinin üstüne YENİ olan tek şeyi 1 kısa cümleyle yaz. Haber aynı olayla ilgili değilse ilgisiz: true yaz. Yalnız verilen metne dayan.
SADECE JSON: {"l":[{"n":0,"yeni":"","ilgisiz":false}]}
${JSON.stringify(yeni.map(([t, c], n) => ({ n, bildigi: t.parca.slice(-3).map(p => p.y || p.t), haber: `${c.title}. ${kisa(c.deep || c.summary, 700)}` })))}`, 1200); } catch (e) { console.warn("Devamı geldi:", e); }
  let oldu = false;
  yeni.forEach(([t, c], n) => {
    const x = (r.l || []).find(y => y.n === n);
    if (x?.ilgisiz) return;
    t.parca = [...t.parca, { id: c.id, t: kisa(c.title, 110), y: kisa(x?.yeni, 200), ts: c.publishedAt }].slice(-10);
    t.kok = [...new Set([...t.kok, ...kokler(c.title)])].slice(0, 16);
    t.okundu = 0; oldu = true;
  });
  if (oldu) { saveLocal(); pushPersonalToCloud(); }
  return oldu;
}

// ---- balonunu patlat: haftada bir, en az bakılan alandan bir yazı ----
export function haftaAdi(t = Date.now()) { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return isoGun(d); }
export function balon(aday = []) {
  const a = akisAlan(), h = haftaAdi();
  if (a.balon?.hafta === h) return a.balon;
  const say = {};
  a.okunan.forEach(x => { say[x.k] = (say[x.k] || 0) + 1; });
  const uygun = aday.filter(c => okunurMu(c) && !agirMi(c) && !(a.seenIds || []).includes(c.id) && (c.deepLen || String(c.deep || "").length) > 200);
  const tur = [...new Set(uygun.map(c => c.category))].sort((x, y) => (say[x] || 0) - (say[y] || 0) || (a.weights?.[x] || 1) - (a.weights?.[y] || 1))[0];
  const c = uygun.filter(x => x.category === tur).sort((x, y) => (y.sourceCount || 1) - (x.sourceCount || 1) || (y.deepLen || String(y.deep || "").length) - (x.deepLen || String(x.deep || "").length))[0];
  if (!c || a.okunan.length < 5) return null;
  a.balon = { hafta: h, tur, n: say[tur] || 0, kart: c };
  saveLocal();
  return a.balon;
}

// ---- istek üzerine ----
export async function bizeNeSor(c) {
  const r = await sor(`Okur: ${baglam()}.\nHABER: ${c.title}. ${kisa(c.deep || c.summary, 1200)}\nBu haberin bu çiftin günlük hayatına, bütçesine, şehrine ya da planlarına somut etkisi ne? 1-2 cümle. Gerçek bir bağ yoksa bunu dürüstçe söyle. Uydurma.\nSADECE JSON: {"m":""}`, 500);
  return kisa(r.m, 320);
}
export async function farkSor(c) {
  const r = await sor(`Aynı olayı farklı kaynaklar böyle yazmış: ${JSON.stringify(c.parcalar.map(p => ({ kaynak: p.source, baslik: p.title, ozet: p.ozet })))}\nRakamda, vurguda ya da kullanılan sözlerde nerede ayrışıyorlar? En çok 2 cümle, kaynak adı vererek, taraf tutmadan. Ayrışma yoksa bunu söyle.\nSADECE JSON: {"m":""}`, 500);
  return kisa(r.m, 420);
}
// "Nasıl başladı?" yan sayfası: haberin arka planı. Son 60 cevap telefonda durur.
const GECMIS = "arslanlife_akis_gecmis";
let gecmisler = null;
const gecmisTum = () => (gecmisler ||= oku(GECMIS, {}));
const gecmisAdi = (id) => (dil() === "en" ? `${id}|en` : id);
export const gecmisOku = (id) => gecmisTum()[gecmisAdi(id)] || null;
export async function gecmisSor(c) {
  const ad = gecmisAdi(c.id);
  const r = await sor(`HABER: ${c.title}. ${kisa(c.deep || c.summary, 1200)}
Bu haberi ilk kez duyan birine konunun nasıl bu noktaya geldiğini anlat: eskiden yeniye 2-3 adım. Her adım: z (yıl ya da dönem, en çok 4 kelime), m (tek kısa cümle).
Yalnız çok iyi bilinen, emin olduğun gerçekleri yaz; emin olmadığın tarihi, rakamı, adı yazma ve kimse hakkında suçlama ekleme. Güvenle anlatılacak geçmiş yoksa boş liste ver.${dil() === "en" ? " z ve m alanlarını sade İngilizce yaz." : ""}
SADECE JSON: {"l":[{"z":"","m":""}]}`, 700);
  const l = (Array.isArray(r.l) ? r.l : []).filter(x => x?.z && x.m).slice(0, 3).map(x => ({ z: kisa(x.z, 40), m: kisa(x.m, 200) }));
  if (l.length) { gecmisler = Object.fromEntries([...Object.entries(gecmisTum()), [ad, l]].slice(-60)); yaz(GECMIS, gecmisler); }
  return l;
}
export async function tavsanSor(c) {
  const r = await sor(`"Tavşan deliği" oyunu: şu haberden başla ve beş adımda bambaşka, şaşırtıcı bir konuya in. Her adım bir öncekine gerçek bir bağla bağlansın ve bilinen, doğrulanabilir bir gerçek olsun; emin olmadığın rakamı yazma.
BAŞLANGIÇ: ${c.title}. ${kisa(c.summary, 300)}
Her adım: kopru (öncekiyle bağ, tek kısa cümle), baslik (en çok 8 kelime), metin (2-3 cümle), ara (Vikipedi'de aranacak Türkçe terim), ikon (tek emoji).
SADECE JSON: {"l":[{"kopru":"","baslik":"","metin":"","ara":"","ikon":""}]}`, 2500);
  const l = (Array.isArray(r.l) ? r.l : []).filter(x => x?.baslik && x.metin).slice(0, 5).map(x => ({ kopru: kisa(x.kopru, 160), baslik: kisa(x.baslik, 90), metin: kisa(x.metin, 420), ara: kisa(x.ara, 60), ikon: kisa(x.ikon, 4) }));
  if (l.length < 3) throw new Error("Tünel kazılamadı");
  return l;
}
export async function sohbetSor(mesaj, gecmis, kart) {
  const s = sayiKartlari();
  const r = await sor(`Sen JARVIS'sin: zeki, kısa konuşan, hafif esprili. ${profileDisplayName()} ile günün haberlerini konuşuyorsun. Okur: ${baglam()}.
SAYIDAKİ HABERLER: ${JSON.stringify(s.map(c => `${c.title}: ${kisa(c.summary, 200)}${c.bizeNe ? ` (Onlara etkisi: ${c.bizeNe})` : ""}`))}
${kart ? `ŞU AN KONUŞULAN: ${kart.title}. ${kisa(kart.deep || kart.summary, 1200)}` : ""}
KONUŞMA: ${JSON.stringify(gecmis.slice(-8))}
SON MESAJ: ${kisa(mesaj, 500)}
En çok 3 kısa cümleyle cevapla. Güncel olaylarda yalnız yukarıdaki haberlere dayan, bilmiyorsan söyle. Kişi başka bir konuda kart isterse konu alanına o konuyu yaz.
SADECE JSON: {"m":"","konu":""}`, 900);
  return { m: kisa(r.m, 700), konu: kisa(r.konu, 60) };
}

let hazirlaniyor = false;
export const hazirlaniyorMu = () => hazirlaniyor;
// aday(): puan sırasındaki kartlar, hepsi(): tüm kartlar. degisti() her adımda ekranı tazeler.
export async function akisHazirla({ aday, hepsi, degisti, ek = [] }) {
  if (hazirlaniyor || !navigator.onLine) return;
  const k = hepsi();
  if (k.length < 8) return;
  hazirlaniyor = true;
  try {
    for (const is of [() => cevir(k), () => cevir(k), ...ek, () => { const s = sayiOku()?.id; return sayiKur(aday())?.id !== s; }, () => takipIsle(hepsi()), () => sayiDuzenle(aday())]) {
      try { if (await is()) degisti(); } catch (e) { console.warn("Akış hazırlığı:", e); }
    }
  } finally { hazirlaniyor = false; degisti(); }
}
