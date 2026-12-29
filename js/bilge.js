// Evin bilgesi: günde bir kez kayıtlardan şaşırtan tek bağ. Hesabı uygulama yapar, yapay zekâya veri gitmez.
// Bağ, iki grubun da en az 6 gözlemi ve belirgin farkı varsa söylenir; sebep iddia edilmez. jarvis.bilge = [{ gun, k, metin, ikon }], en yenisi başta.
import { state, saveLocal, todayISO, profileDisplayName, partnerProfileId, escapeHtml } from "./state.js?v=9.48.10";
import { pushPersonalToCloud } from "./firebase.js?v=9.48.10";
import { gunEkle } from "./brifing.js?v=9.48.10";
import { getProfileGoal } from "./beslenme.js?v=9.48.10";
import { ozelKapali } from "./security.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";

const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const ort = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
const tr = (n, k = 0) => (Math.round(n * 10 ** k) / 10 ** k).toLocaleString("tr-TR");
const GUN = ["pazar", "pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi"];
const haftaGunu = (iso) => new Date(`${iso}T12:00:00`).getDay();

function gunTablosu() {
  const b = todayISO(), hafif = Boolean(getProfileGoal().hafif), harcama = ozelKapali() ? [] : canli(state.shared.expenses), ilkHarcama = harcama.map(e => e.date || "").filter(Boolean).sort()[0] || b;
  return Array.from({ length: 90 }, (_, i) => gunEkle(b, -i - 1)).map(g => {
    const m = canli(state.spor.nutrition?.days?.[g]?.meals), t = (k) => m.reduce((a, x) => a + (Number(x[k]) || 0), 0), dolu = m.length >= 2, ev = harcama.filter(e => e.date === g), is = canli(state.shared.gorev?.[g]), ay = Number(g.slice(8));
    return {
      g, spor: canli(state.spor.history).some(h => h.date === g), sonu: [0, 6].includes(haftaGunu(g)), ayBasi: ay <= 10, ayici: ay > 10, uykuVar: Number(state.spor.sleep?.logs?.[g]?.hours) || null,
      uyku: Number(state.spor.sleep?.logs?.[gunEkle(g, 1)]?.hours) || null, su: Number(state.spor.nutrition?.days?.[g]?.waterMl) || null, protein: dolu && !hafif ? t("protein") : null, ogun: m.length || null,
      harcama: g >= ilkHarcama && harcama.length >= 20 ? ev.reduce((a, e) => a + (Number(e.amount) || 0), 0) : null, biten: is.length ? is.filter(x => x.done).length : null
    };
  });
}
// [anahtar, grup, karşı grup, söz başı]
const GRUP = [
  ["spor", d => d.spor, d => !d.spor, "Spor yaptığın günlerde"], ["ay", d => d.ayBasi, d => d.ayici, "Ayın ilk on gününde"],
  ["azuyku", d => d.uykuVar && d.uykuVar < 6.75, d => d.uykuVar >= 6.75, "Az uyuyarak başladığın günlerde"], ["sonu", d => d.sonu, d => !d.sonu, "Hafta sonları"]
];
const OLCU = [["uyku", "o gece uykun", "saat", 1], ["su", "içtiğin su", "ml", 0], ["protein", "aldığın protein", "g", 0], ["harcama", "evin harcaması", "₺", 0], ["biten", "biten ortak iş", "iş", 1]];
function karsilastir() {
  const t = gunTablosu(), out = [];
  for (const [gk, a, b, bas] of GRUP) for (const [k, ad, birim, kes] of OLCU) {
    const x = t.filter(d => a(d) && d[k] != null).map(d => d[k]), y = t.filter(d => b(d) && d[k] != null).map(d => d[k]);
    if (x.length < 6 || y.length < 6) continue;
    const ox = ort(x), oy = ort(y), v = Math.sqrt((ort(x.map(z => (z - ox) ** 2)) + ort(y.map(z => (z - oy) ** 2))) / 2) || 1, etki = Math.abs(ox - oy) / v;
    if (etki < 0.7 || !oy || Math.abs(ox - oy) / oy < 0.12) continue;
    // Beklenen bağ (hafta sonu gibi) şaşırtmaz, geriye düşer.
    out.push({ k: `${gk}-${k}`, ikon: "🔗", puan: Math.min(etki, 2) * (gk === "sonu" ? 0.6 : gk === "ay" ? 1.3 : 1), metin: `${bas} ${ad} ortalama ${tr(Math.abs(ox - oy), kes)} ${birim} ${ox < oy ? "daha az" : "daha fazla"} (${x.length} güne karşı ${y.length} gün).` });
  }
  return out;
}
function filmler() {
  const out = [], es = profileDisplayName(partnerProfileId()), benim = canli(state.films).filter(f => f.status === "izledim" && f.myRate > 0), onun = canli(state.partnerFilms).filter(f => f.status === "izledim" && f.myRate > 0);
  const turler = (l) => { const m = new Map(); l.forEach(f => (f.genres || []).forEach(t => { const ad = typeof t === "string" ? t : t?.name; if (ad) m.set(ad, [...(m.get(ad) || []), f.myRate]); })); return m; };
  const a = turler(benim), b = turler(onun);
  let en = null;
  for (const [t, l] of a) { const o = b.get(t); if (l.length >= 4 && o?.length >= 4) { const f = ort(l) - ort(o); if (!en || Math.abs(f) > Math.abs(en.f)) en = { t, f, x: ort(l), y: ort(o) }; } }
  if (en && Math.abs(en.f) >= 0.8) out.push({ k: `tur-${en.t}`, ikon: "🎬", puan: 1.5, metin: `${en.t} filmlerine sen ortalama ${tr(en.x, 1)}, ${es} ${tr(en.y, 1)} yıldız vermiş. En çok ayrıldığınız tür bu.` });
  const ortak = benim.map(f => [f, onun.find(o => String(o.id) === String(f.id))]).filter(x => x[1]);
  if (ortak.length >= 6) {
    const ayni = ortak.filter(([p, q]) => Math.abs(p.myRate - q.myRate) <= 0.5).length, z = ortak.sort(([p, q], [r, s]) => Math.abs(r.myRate - s.myRate) - Math.abs(p.myRate - q.myRate))[0];
    if (Math.abs(z[0].myRate - z[1].myRate) >= 2) out.push({ k: `zit-${z[0].id}`, ikon: "🎬", puan: 1.4, metin: `Birlikte puanladığınız ${ortak.length} filmin ${ayni} tanesinde aynı fikirdesiniz. En büyük kavganız ${z[0].title}: sen ${tr(z[0].myRate, 1)}, ${es} ${tr(z[1].myRate, 1)}.` });
  }
  const on = new Map();
  benim.filter(f => f.year).forEach(f => { const d = Math.floor(Number(String(f.year).slice(0, 4)) / 10) * 10; if (d) on.set(d, [...(on.get(d) || []), f.myRate]); });
  const s = [...on].filter(([, l]) => l.length >= 4).sort((p, q) => ort(q[1]) - ort(p[1]));
  if (s.length >= 2 && ort(s[0][1]) - ort(s.at(-1)[1]) >= 0.6) out.push({ k: `on-${s[0][0]}`, ikon: "🎞️", puan: 1.2, metin: `En yüksek puanları ${s[0][0]}'lerin filmlerine veriyorsun (${tr(ort(s[0][1]), 1)}), en düşükleri ${s.at(-1)[0]}'lere (${tr(ort(s.at(-1)[1]), 1)}).` });
  return out;
}
function evIsleri() {
  const out = [], urun = new Map(), kucuk = (s) => String(s || "").toLocaleLowerCase("tr-TR").trim(), sinir = gunEkle(todayISO(), -120);
  Object.entries(state.shared.alisveris || {}).filter(([g]) => /^\d{4}-/.test(g) && g >= sinir).forEach(([g, l]) => canli(l).forEach(x => { const k = kucuk(x.text); if (k && k.length < 30) urun.set(k, new Set([...(urun.get(k) || []), g])); }));
  for (const [ad, s] of urun) {
    const g = [...s].sort();
    if (g.length < 5) continue;
    const ara = g.slice(1).map((x, i) => (Date.parse(x) - Date.parse(g[i])) / 86400000), o = ort(ara), sapma = Math.sqrt(ort(ara.map(z => (z - o) ** 2))), son = Math.round((Date.parse(todayISO()) - Date.parse(g.at(-1))) / 86400000);
    if (o >= 3 && sapma / o < 0.35) out.push({ k: `urun-${ad}`, ikon: "🛒", puan: 1.6 - sapma / o, metin: `Saat gibisiniz: listeye ortalama ${tr(o)} günde bir “${ad}” yazıyorsunuz. Sonuncusu ${son ? `${son} gün önceydi` : "bugün"}.` });
  }
  const bit = Array(7).fill(0), top = Array(7).fill(0);
  Object.entries(state.shared.gorev || {}).filter(([g]) => /^\d{4}-/.test(g) && g >= sinir && g < todayISO()).forEach(([g, l]) => canli(l).forEach(x => { top[haftaGunu(g)]++; if (x.done) bit[haftaGunu(g)]++; }));
  const oran = top.map((t, i) => (t >= 6 ? bit[i] / t : null)), gecer = oran.map((o, i) => [i, o]).filter(x => x[1] != null).sort((p, q) => q[1] - p[1]);
  if (gecer.length >= 3 && gecer[0][1] - gecer.at(-1)[1] >= 0.25) out.push({ k: `is-${gecer[0][0]}`, ikon: "✅", puan: 1.3, metin: `${GUN[gecer[0][0]].replace(/^./, c => c.toLocaleUpperCase("tr-TR"))} gününe yazdığınız işlerin %${tr(gecer[0][1] * 100)} kadarı bitiyor, ${GUN[gecer.at(-1)[0]]} gününe yazılanların yalnız %${tr(gecer.at(-1)[1] * 100)} kadarı.` });
  if (!ozelKapali()) {
    const h = canli(state.shared.expenses).filter(e => (e.date || "") >= sinir && Number(e.amount) > 0), yer = new Map();
    h.forEach(e => { const k = kucuk(e.merchant); if (k) yer.set(k, [...(yer.get(k) || []), e]); });
    for (const [, l] of yer) {
      if (l.length < 6) continue;
      const g = Array(7).fill(0); l.forEach(e => g[haftaGunu(e.date)]++);
      const m = g.indexOf(Math.max(...g));
      if (g[m] / l.length >= 0.5) out.push({ k: `yer-${kucuk(l[0].merchant)}`, ikon: "🧾", puan: 1.1 + g[m] / l.length, metin: `${l[0].merchant}: ${l.length} alışverişin ${g[m]} tanesi ${GUN[m]} gününe denk gelmiş.` });
    }
  }
  return out;
}
// Bugünün bağı bir kez seçilir ve gün boyu değişmez; aynı bağ 60 gün yeniden söylenmez.
let bos = ""; // bu saatte bakıldı, bir şey çıkmadı
// Para üzerine bir bağ, Bana Özel kilitliyken görünmez.
const gosterilir = (x) => !konuMu(x.metin) && !(ozelKapali() && /^yer-|-harcama$/.test(x.k));
export function bilgeBugun() {
  const j = state.jarvis || {}, l = Array.isArray(j.bilge) ? j.bilge : [], b = todayISO(), saat = `${b}-${new Date().getHours()}-${ozelKapali()}`;
  if (l[0]?.gun === b) return gosterilir(l[0]) ? l[0] : null;
  if (bos === saat) return null;
  const eski = new Set(l.filter(x => x.gun > gunEkle(b, -60)).map(x => x.k)), aday = [];
  for (const f of [karsilastir, filmler, evIsleri]) try { aday.push(...f()); } catch (e) { console.warn("Evin bilgesi:", e); }
  const x = aday.filter(a => !eski.has(a.k) && !konuMu(a.metin)).sort((p, q) => q.puan - p.puan)[0];
  if (!x) { bos = saat; return null; }
  j.bilge = [{ gun: b, k: x.k, metin: x.metin, ikon: x.ikon }, ...l].slice(0, 60);
  saveLocal();
  pushPersonalToCloud();
  return j.bilge[0];
}
export const bilgeYeni = () => { const x = bilgeBugun(); return x && !x.gordu ? x : null; };
export function bilgeGordum() { const x = bilgeBugun(); if (x) { x.gordu = true; saveLocal(); pushPersonalToCloud(); } window.kkCiz?.(); }
export function bilgeHtml() {
  const x = bilgeBugun(), eski = (state.jarvis?.bilge || []).filter(e => e.gun !== todayISO() && gosterilir(e)).slice(0, 5);
  return `<p class="hl-soz">${x ? `${x.ikon} ${escapeHtml(x.metin)}` : "Bugün söyleyecek kadar güçlü bir bağ bulamadım. Uydurmak yerine susuyorum."}</p>${x ? `<p class="kk-goz">Bu bir gözlem, tesadüf de olabilir.</p>` : ""}
    ${eski.length ? `<div class="kk-alt">Önceki günler</div>${eski.map(e => `<div class="kk-is"><span class="kk-ik">${e.ikon || "🔗"}</span><div><small>${escapeHtml(e.metin)}</small></div></div>`).join("")}` : ""}`;
}
