// Akış'ın günlük payı ve kişiyi öğrenmesi: "Sana özel" günde 50 kartta biter; Gemini her kartı bu kişiye göre bir kez puanlar.
// state.akis.elli = { gun, sinir, gorulen: [kart kimliği], ogren: { konu: günün toplamı } }. Puanlar bu telefonda durur: { kart kimliği: { s, b, ts } }.
import { state } from "./state.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { akisAlan } from "./akis-sayi.js?v=9.48.10";
import { pano, konulari, arsivListesi } from "./akis-ilgi.js?v=9.48.10";

export const PAY = 50;
const DEPO = "arslanlife_akis_zevk", KUME = 50, OMUR = 5 * 86400000;
const kisa = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
// Gün gece 04.00'te değişir: yatmadan önce okunan kartlar ertesi günün payından düşmesin.
const gunAdi = () => new Date(Date.now() - 4 * 3600000).toLocaleDateString("sv-SE");

// ---- günün payı ----
export function elli() {
  const a = akisAlan(), gun = gunAdi();
  if (a.elli?.gun !== gun || !Array.isArray(a.elli.gorulen)) a.elli = { gun, sinir: PAY, gorulen: [], ogren: {} };
  return a.elli;
}
export function elliGordum(id) { const e = elli(); if (!e.gorulen.includes(id)) e.gorulen.push(id); }
// Haberler inerken görünüp yerini gerçek sıraya bırakan ilk kart paydan sayılmaz.
export function elliGeri(id) { const e = elli(); e.gorulen = e.gorulen.filter(x => x !== id); }
export function elliArtir() { elli().sinir = Math.max(elli().sinir, elli().gorulen.length) + PAY; }
// Listeyi bugünün payına indirir. once: bugün görülüp artık listede olmayan kart sayısı; kalan: payın dışında bekleyen.
export function elliKes(liste) {
  const e = elli(), var1 = new Set(liste.map(c => c.id)), gordu = new Set(e.gorulen), once = e.gorulen.filter(id => !var1.has(id)).length;
  let yer = e.sinir - once - liste.filter(c => gordu.has(c.id)).length;
  // Görülen kart geri kaydırınca durur, eşin gönderdiği kart pay dolsa da gelir.
  const cards = liste.filter(c => gordu.has(c.id) || yer-- > 0 || c._sharedMeta || c.paylas);
  return { cards, once, kalan: liste.length - cards.length, doldu: liste.length > cards.length, sinir: e.sinir };
}

// ---- öğrenme ----
const basaEkle = (l, t) => [t, ...(Array.isArray(l) ? l : []).filter(x => x !== t)].slice(0, 25);
export function ogrendim(c, delta) {
  const a = akisAlan(), t = kisa(c?.title, 90), konu = konulari(c)[0];
  if (!t) return;
  if (delta >= 1) { a.sevdigi = basaEkle(a.sevdigi, t); a.gectigi = (a.gectigi || []).filter(x => x !== t); }
  else if (delta < 0 && !(a.sevdigi || []).includes(t)) a.gectigi = basaEkle(a.gectigi, t);
  if (konu) { const o = elli().ogren ||= {}; o[konu] = Math.round(((o[konu] || 0) + delta) * 100) / 100; }
}
export function ogrenmeSozu() {
  const l = Object.entries(elli().ogren || {}), cok = l.filter(x => x[1] >= 1).sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x[0]), az = l.filter(x => x[1] <= -0.6).sort((x, y) => x[1] - y[1]).slice(0, 2).map(x => x[0]);
  return [cok.length ? `Bugün şunları sevdiğini gördüm: ${cok.join(", ")}.` : "", az.length ? `Şunları geçtin, azaltıyorum: ${az.join(", ")}.` : ""].filter(Boolean).join(" ");
}

// ---- kişiye göre puan ----
let puanlar = null;
function tum() {
  if (!puanlar) try { puanlar = JSON.parse(localStorage.getItem(DEPO)) || {}; } catch { puanlar = {}; }
  return puanlar;
}
export const zevkTum = () => tum();
export function zevkUnut() { puanlar = {}; localStorage.removeItem(DEPO); }
function profil() {
  const a = akisAlan(), l = pano(), canli = (x) => (Array.isArray(x) ? x : []).filter(y => y && !y.deleted), ad = (x) => kisa(x?.title || x?.name || x, 40), f = canli(state.films), p = state.ps5 || {};
  const sevilen = f.filter(x => Number(x.myRate) >= 4 || x.favorite).slice(-20).map(ad), sirada = f.filter(x => x.status !== "izledim").slice(-15).map(ad), begenmedi = f.filter(x => Number(x.myRate) > 0 && Number(x.myRate) <= 2).slice(-8).map(ad);
  const oyun = [...Object.values(p.kayit || {}).filter(x => x?.puan >= 4), ...(p.oynanan ? [p.oynanan].flat() : []), ...canli(p.games)].map(x => ad(x?.ad ? { name: x.ad } : x)).filter(x => x && x !== "[object Object]").slice(0, 20);
  return Object.fromEntries(Object.entries({
    sevdigi_konular: l.filter(k => !k.kapali && !k.oruc && k.p > 0.7).slice(0, 14).map(k => k.ad), istemedigi_konular: l.filter(k => k.kapali || k.p < -0.8).slice(0, 12).map(k => k.ad),
    begendigi_ya_da_sonuna_kadar_okudugu: a.sevdigi || [], hizla_gectigi: a.gectigi || [], son_okudugu: arsivListesi().slice(0, 15).map(x => x.t),
    sevdigi_film_ve_diziler: sevilen, izledigi_ve_izleyecegi: sirada, begenmedigi_film: begenmedi, oyunlari: oyun
  }).filter(([, v]) => v.length));
}
// Yeni kartları en çok üç kümede puanlar; cevap gelmezse sıralama konu puanı ve kaynak sayısıyla sürer.
export async function zevkHazirla(kartlar) {
  if (!state.config?.geminiKey) return false;
  const p = tum(), t = Date.now(), gordu = new Set(akisAlan().seenIds || []);
  const l = kartlar.filter(c => c.title && !c.video && !c.hatirla && !gordu.has(c.id) && !(p[c.id] && t - p[c.id].ts < OMUR)).sort((x, y) => (y.publishedAt || 0) - (x.publishedAt || 0)).slice(0, KUME * 3), kisi = JSON.stringify(profil());
  let n = 0;
  for (let i = 0; i < l.length; i += KUME) {
    const kume = l.slice(i, i + KUME), r = extractJsonObject(await callGemini([{ text: `Bir okurun günlük akışı için kartları puanla. Okur günde yalnız 50 kart okuyor; boşa giden kart istemiyor. Okurun verisi: ${kisi}
Her kart için iki tam sayı ver. s (0-10): bu okur bunu ne kadar sever? Sevdiği konu, film, dizi ve oyunlara yakınsa yüksek; hızla geçtiklerine benziyorsa düşük; hiç bilinmiyorsa 5. b (0-10): sevmese de bilmesi ne kadar gerekli? 8-10 ülkeyi, dünyayı, cebini ya da güvenliğini etkileyen büyük haber; 0-3 kaçırsa da olur.
Puanları yay, çoğuna aynı sayıyı verme. SADECE JSON: {"l":[[sıra,s,b]]}
${JSON.stringify(kume.map((c, k) => [k, kisa(c.title, 110), konulari(c)[0] || c.category]))}` }], true, { maxOutputTokens: 1800, temperature: 0.2, quick: true }));
    (Array.isArray(r?.l) ? r.l : []).forEach(y => {
      const [k, s, b] = Array.isArray(y) ? y.map(Number) : [], c = kume[k];
      if (c && s >= 0 && s <= 10 && b >= 0 && b <= 10) { p[c.id] = { s, b, ts: t }; n++; }
    });
  }
  if (!n) return false;
  puanlar = Object.fromEntries(Object.entries(p).sort((x, y) => y[1].ts - x[1].ts).slice(0, 700));
  try { localStorage.setItem(DEPO, JSON.stringify(puanlar)); } catch (e) { console.warn("Akış zevki:", e); }
  return true;
}
