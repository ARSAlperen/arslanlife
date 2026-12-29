// JARVIS'in belleği ve hesabı: geçmişte arama, alışkanlıklar, projeler, "ya şöyle olursa" hesapları, kişiler.
import { ozelKapali } from "./security.js?v=9.48.10";
import { state, todayISO } from "./state.js?v=9.48.10";
import { getProfileGoal, getPlanWeightRecord } from "./beslenme.js?v=9.48.10";
import { hedefOlc } from "./jarvis-beyin.js?v=9.48.10";
import { gunEkle } from "./brifing.js?v=9.48.10";

const sadeSoz = (s) => String(s || "").toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9]+/g, " ").trim();
const tr = (n, k = 0) => (Math.round(n * 10 ** k) / 10 ** k).toLocaleString("tr-TR");
const gunFark = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const uzun = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const gunluk = (o) => Object.entries(o || {}).flatMap(([g, l]) => canli(l).map(x => ({ g, x })));
const tsGun = (ts) => { const d = new Date(Number(ts)); return Number(ts) > 1.5e12 && !Number.isNaN(d.getTime()) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : ""; };

// ---- geçmişte arama: bütün kayıtlar { tur, gun, ad, ek } satırına çevrilir ----
function* setler(h) {
  for (const b of h.blocks || []) for (const it of b.items || []) {
    const s = (it.sets || []).filter(x => x && (x.done || Number(x.kg) || Number(x.reps)));
    const en = [...s].sort((a, c) => (Number(c.kg) || 0) - (Number(a.kg) || 0))[0];
    if (it.name) yield { ad: it.name, ek: en ? `en ağır ${tr(Number(en.kg) || 0, 1)} kg × ${en.reps || "?"}, ${s.length} set` : "" };
  }
}
function* kayitlar() {
  const s = state.shared, sp = state.spor || {};
  for (const [g, d] of Object.entries(sp.nutrition?.days || {})) for (const m of canli(d?.meals)) yield { tur: "yemek", gun: g, ad: m.name, ek: `${m.kcal || 0} kcal` };
  for (const h of canli(sp.history)) {
    yield { tur: "spor", gun: h.date, ad: `${h.type || ""} ${h.title || ""}`, ek: h.durationMin ? `${h.durationMin} dk` : "" };
    for (const x of setler(h)) yield { tur: "spor", gun: h.date, ...x };
  }
  if (!ozelKapali()) for (const e of canli(s.expenses)) yield { tur: "harcama", gun: String(e.date || "").slice(0, 10), ad: `${e.merchant || ""} ${e.category || ""}`, ek: `${tr(Number(e.amount) || 0)} ₺`, tutar: Number(e.amount) || 0 };
  for (const { g, x } of gunluk(s.alisveris)) yield { tur: "alışveriş", gun: g, ad: x.text, ek: x.done ? "alındı" : "listede" };
  for (const { g, x } of gunluk(s.gorev)) yield { tur: "görev", gun: g, ad: x.text, ek: x.done ? "bitti" : "açık" };
  for (const e of canli(s.events)) yield { tur: "etkinlik", gun: e.date, ad: `${e.title || ""} ${e.location || ""}`, ek: e.time || "" };
  for (const t of canli(s.trips)) yield { tur: "gezi", gun: t.startDate, ad: t.title, ek: "" };
  for (const f of canli(state.films)) yield { tur: "film", gun: tsGun(f.updatedAt || f.id), ad: f.title, ek: f.status === "izledim" ? "izlendi" : "izlenecek" };
  for (const p of canli(state.places)) yield { tur: "mekan", gun: String(p.date || p.visitDate || "").slice(0, 10) || tsGun(p.updatedAt || p.id), ad: `${p.name || ""} ${p.city || ""}`, ek: p.status === "wishlist" ? "gidilecek" : "gidildi" };
  for (const b of canli(s.books)) yield { tur: "kitap", gun: tsGun(b.updatedAt || b.id), ad: `${b.title || ""} ${b.author || ""}`, ek: "" };
  for (const p of canli(s.plants)) yield { tur: "bitki", gun: p.lastWatered, ad: p.name, ek: "son sulama" };
  for (const m of canli(s.medicines)) yield { tur: "ilaç", gun: m.addedAt, ad: `${m.name || ""} ${m.activeIngredient || ""}`, ek: m.expiryDate ? `son kullanma ${uzun(m.expiryDate)}` : "" };
  for (const t of canli(s.tarifler)) yield { tur: "tarif", gun: tsGun(t.id), ad: `${t.ad} ${t.malzeme.join(" ")}`, ek: "tarif defterinde" };
  if (!ozelKapali()) for (const n of canli(state.personalNotes)) yield { tur: "not", gun: n.date, ad: n.text, ek: "" };
  for (const o of canli(state.olaylar)) if (!["spor", "beslenme"].includes(o.modul) && !String(o.id).startsWith("c-")) yield { tur: "olay", gun: tsGun(o.ts), ad: `${o.baslik || ""} ${o.ayrinti || ""}`, ek: "" };
}
// Türkçe ek alan kelime baştan eşleşir: "lahmacun" → "lahmacunu". Üç harften kısa kelime tam eşleşir.
// Son sessizin yumuşaması da sayılır: "kitap" → "kitabı", "fıstık" → "fıstığı".
const yumusak = (q) => q.replace(/k$/, "g").replace(/p$/, "b").replace(/t$/, "d");
const icerir = (metin, soz) => { const k = metin.split(" "); return soz.split(" ").every(q => k.some(w => (q.length < 4 ? w === q : w.startsWith(q) || w.startsWith(yumusak(q))))); };
export function gecmisAra(sozler, tur = "") {
  const q = sozler.map(sadeSoz).filter(s => s.length > 1).slice(0, 5), bugun = todayISO();
  if (!q.length) return null;
  const l = [], gorulen = new Set();
  for (const k of kayitlar()) {
    if (tur && k.tur !== tur) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k.gun || "") || !q.some(s => icerir(sadeSoz(k.ad), s))) continue;
    const id = `${k.tur}${k.gun}${sadeSoz(k.ad)}${k.ek}`;
    if (!gorulen.has(id)) { gorulen.add(id); l.push(k); }
  }
  l.sort((a, b) => b.gun.localeCompare(a.gun));
  return { liste: l, son: l.find(k => k.gun <= bugun), sonraki: l.filter(k => k.gun > bugun).at(-1), toplam: l.reduce((t, k) => t + (k.tutar || 0), 0) };
}
export function aramaSozu(sozler, tur) {
  const r = gecmisAra(sozler, tur), ad = sozler.join(" / ");
  if (!r?.liste.length) return `🔎 "${ad}" için kayıt bulamadım`;
  const oku = (k) => `${uzun(k.gun)}: ${String(k.ad).replace(/\s+/g, " ").trim().slice(0, 70)}${k.ek ? ` (${k.ek})` : ""}`, g = r.son ? gunFark(r.son.gun, todayISO()) : 0;
  const bas = r.son ? `En son ${g === 0 ? "bugün" : g === 1 ? "dün" : `${g} gün önce`}, ` : "Geçmişte yok. ";
  return `🔎 "${ad}": ${bas}toplam ${r.liste.length} kayıt${r.toplam ? `, ${tr(r.toplam)} ₺` : ""}${r.sonraki ? `. Sıradaki ${uzun(r.sonraki.gun)}` : ""}\n${r.liste.slice(0, 6).map(oku).join("\n")}`;
}

// ---- alışkanlıklar: { id, metin, is, dugme } ----
const ortanca = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
export function aliskanliklar() {
  const bugun = todayISO(), out = [], kapali = state.jarvis?.aliskanlikKapali || {}, s = state.shared;
  // Düzenli alınan ürün: en az 4 kez alınmış, araları birbirine yakın ve vakti gelmiş.
  const urun = {}, acik = new Set();
  gunluk(s.alisveris).forEach(({ g, x }) => { const k = sadeSoz(x.text); if (!k) return; if (!x.done) acik.add(k); else ((urun[k] ||= { ad: x.text, g: new Set() }).g).add(g); });
  Object.entries(urun).forEach(([k, u]) => {
    const g = [...u.g].sort();
    if (g.length < 4 || acik.has(k)) return;
    const ara = g.slice(1).map((x, i) => gunFark(g[i], x)), o = ortanca(ara), gecen = gunFark(g.at(-1), bugun);
    if (o < 3 || ara.filter(a => Math.abs(a - o) <= Math.max(2, o * 0.4)).length < ara.length * 0.7 || gecen < o || gecen > o * 3) return;
    out.push({ id: `al-${k}`, metin: `${u.ad}: yaklaşık ${o} günde bir alıyorsun, son alış ${gecen} gün önce.`, dugme: "Listeye ekle", is: { is: "alisveris_ekle", urunler: [u.ad] } });
  });
  // Elle tekrar tekrar yazılan görev: tekrarlayan işe çevrilir.
  const gorev = {}, rutin = new Set(canli(s.routines).map(r => sadeSoz(r.text)));
  gunluk(s.gorev).forEach(({ g, x }) => { const k = sadeSoz(x.text); if (k && !x.routineId && !x.proje && !rutin.has(k)) (gorev[k] ||= { ad: x.text, kime: x.assignee, g: new Set() }).g.add(g); });
  Object.entries(gorev).forEach(([k, u]) => {
    const g = [...u.g].sort(), ara = g.slice(1).map((x, i) => gunFark(g[i], x));
    if (g.length < 4 || gunFark(g.at(-1), bugun) > 30 || ara.filter(a => a >= 6 && a <= 8).length < ara.length * 0.7) return;
    out.push({ id: `gorev-${k}`, metin: `"${u.ad}" işini her hafta yeniden yazıyorsun.`, dugme: "Her hafta tekrarla", is: { is: "tekrarlayan_is", metin: u.ad, gun: new Date(`${g.at(-1)}T12:00:00`).getDay(), kime: u.kime } });
  });
  // Haftanın belli günü yapılan spor: bugün o günse ve kayıt yoksa söylenir.
  const dow = new Date(`${bugun}T12:00:00`).getDay(), h = canli(state.spor?.history), son8 = Array.from({ length: 8 }, (_, i) => gunEkle(bugun, -7 * (i + 1)));
  ["Gym", "Pilates", "Voleybol"].forEach(t => {
    const n = son8.filter(g => h.some(x => x.date === g && x.type === t)).length;
    if (n >= 5 && !h.some(x => x.date === bugun)) out.push({ id: `spor-${t}-${dow}`, metin: `${new Date(`${bugun}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "long" })} günleri genelde ${t === "Gym" ? "salona gidiyorsun" : `${t.toLocaleLowerCase("tr-TR")} yapıyorsun`} (son 8 haftada ${n} kez).` });
  });
  return out.filter(x => !kapali[x.id]).slice(0, 5);
}

// ---- projeler: shared.projeler [{ id, ad, bitis }]; adımları proje alanı taşıyan sıradan görevlerdir ----
export const projeler = () => canli(state.shared.projeler);
export function projeDurumu(p) {
  const adim = gunluk(state.shared.gorev).filter(({ x }) => x.proje === p.id).map(({ g, x }) => ({ gun: g, id: x.id, ad: x.text, kime: x.assignee, bitti: Boolean(x.done) })).sort((a, b) => a.gun.localeCompare(b.gun));
  const acik = adim.filter(a => !a.bitti), bitti = adim.length - acik.length, bugun = todayISO();
  return { adim, bitti, yuzde: adim.length ? Math.round(bitti / adim.length * 100) : 0, siradaki: acik[0], geciken: acik.filter(a => a.gun < bugun).length, kalanGun: p.bitis ? gunFark(bugun, p.bitis) : null, tasar: Boolean(p.bitis && acik.some(a => a.gun > p.bitis)) };
}
export function projeSozu(p) {
  const d = projeDurumu(p);
  if (d.adim.length && d.bitti === d.adim.length) return `${p.ad}: bütün adımlar bitti 🎉`;
  return `${p.ad}: ${d.bitti}/${d.adim.length} adım${d.siradaki ? `, sıradaki "${d.siradaki.ad}" (${uzun(d.siradaki.gun)}, ${d.siradaki.kime || "İkimiz"})` : ""}${d.geciken ? `, ${d.geciken} adım gecikti` : ""}${d.kalanGun != null ? d.kalanGun >= 0 ? `, bitişe ${d.kalanGun} gün` : `, bitiş ${-d.kalanGun} gün geçti` : ""}${d.tasar ? ", kalan adımlar bitişe sığmıyor" : ""}`;
}

// ---- "ya şöyle olursa": hesabı uygulama yapar, Gemini'ye bırakılmaz ----
export function yaOlursa(a) {
  const n = (v) => { const x = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(x) ? x : 0; }, bugun = todayISO();
  if (a.tur === "kalori") {
    const fark = n(a.gunlukKcal), hafta = Math.min(26, Math.max(1, n(a.hafta) || 4));
    if (getProfileGoal().hafif) throw new Error("Hafif düzendeyken kalori hesabıyla kilo tahmini yapmıyorum");
    if (!fark) throw new Error("Günde kaç kalori fark olacağını söyle");
    const kg = fark * 7 * hafta / 7700, simdi = getPlanWeightRecord()?.kg;
    if (simdi && kg < 0 && -kg / hafta > simdi * 0.01) throw new Error(`Günde ${tr(-fark)} kcal açık haftada ${tr(-kg / hafta, 1)} kg eder, bu çok hızlı. Daha küçük bir fark dene`);
    return `🔮 Günde ${tr(Math.abs(fark))} kcal ${fark < 0 ? "az" : "çok"} yersen ${hafta} haftada yaklaşık ${tr(Math.abs(kg), 1)} kg ${kg < 0 ? "verirsin" : "alırsın"}${simdi ? ` (${tr(simdi, 1)} kg → ${tr(simdi + kg, 1)} kg)` : ""}. Kaba tahmin, vücut zamanla uyum sağlar.`;
  }
  if (a.tur === "birikim") {
    const aylik = n(a.aylik), ay = Math.min(360, Math.max(1, Math.round(n(a.ay) || 12))), hedef = n(a.hedef), var_ = n(a.simdiki);
    if (aylik <= 0) throw new Error("Ayda ne kadar ayıracağını söyle");
    return `🔮 Ayda ${tr(aylik)} ₺ ayırırsan ${ay} ayda ${tr(var_ + aylik * ay)} ₺ olur${hedef > var_ ? `, ${tr(hedef)} ₺ için ${Math.ceil((hedef - var_) / aylik)} ay gerekir` : ""}. Faiz ve enflasyon hesapta yok.`;
  }
  if (a.tur === "harcama") {
    if (ozelKapali()) throw new Error("Harcamalar kilitli, önce kilidi aç");
    const bas = gunEkle(bugun, -90), q = sadeSoz(a.kategori), yuzde = Math.min(100, Math.max(1, n(a.yuzde) || 100));
    const l = canli(state.shared.expenses).filter(e => e.date >= bas && e.date <= bugun), x = l.filter(e => !q || icerir(sadeSoz(`${e.category} ${e.merchant}`), q));
    const ilk = l.map(e => e.date).sort()[0], gun = ilk ? gunFark(ilk, bugun) + 1 : 0;
    if (!x.length || gun < 21) throw new Error("Bu hesap için en az üç haftalık harcama kaydı gerekiyor");
    const aylik = x.reduce((t, e) => t + (Number(e.amount) || 0), 0) / gun * 30.4;
    return `🔮 ${a.kategori || "Bütün harcamalar"} ayda ortalama ${tr(aylik)} ₺. %${yuzde} kısarsan ayda ${tr(aylik * yuzde / 100)} ₺, yılda ${tr(aylik * yuzde / 100 * 12)} ₺ kalır (son ${gun} günün kayıtlarına göre).`;
  }
  if (a.tur === "hedef") {
    const l = state.jarvis?.hedefler || [], h = l.find(x => icerir(sadeSoz(x.ad), sadeSoz(a.ad))) || (l.length === 1 ? l[0] : null), hiz = Math.abs(n(a.haftalik));
    if (!h) throw new Error("Hangi hedefi sorduğunu bulamadım");
    if (!hiz) throw new Error("Haftada ne kadar ilerleyeceğini söyle");
    const kalan = Math.abs(h.hedef - hedefOlc(h)), son = gunEkle(bugun, Math.min(7300, Math.ceil(kalan / hiz * 7)));
    return `🔮 Haftada ${tr(hiz, 1)} ${h.birim} ile "${h.ad}" ${uzun(son)} günü tamamlanır, ${son <= h.bitis ? `planından ${gunFark(son, h.bitis)} gün erken` : `planından ${gunFark(h.bitis, son)} gün geç`}.`;
  }
  throw new Error("Bu hesabı bilmiyorum");
}

// ---- kişiler: shared.kisiler [{ id, updatedAt, ad, metin }], her bilgi ayrı kayıt ----
export function kisiler() {
  const m = new Map();
  canli(state.shared.kisiler).forEach(k => { const a = sadeSoz(k.ad); if (!m.has(a)) m.set(a, { ad: k.ad, notlar: [] }); m.get(a).notlar.push(k); });
  return [...m.values()].sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
}
// Soruda adı geçen ya da özel günü yaklaşan kişiler önce gelir; liste uzarsa hepsi gönderilmez.
export function kisiOzeti(soru = "") {
  const q = sadeSoz(soru).split(" "), yakin = new Set(canli(state.shared.specialDays).filter(s => { const y = todayISO().slice(0, 4), f = gunFark(todayISO(), `${y}-${s.monthDay}`), g = f < 0 ? f + 365 : f; return g <= 21; }).map(s => sadeSoz(s.name)));
  const oncelik = (k) => { const a = sadeSoz(k.ad), ilk = a.split(" ")[0]; return (ilk.length > 2 && q.some(w => w.startsWith(ilk)) ? 2 : 0) + ([...yakin].some(y => y.includes(ilk)) ? 1 : 0); };
  return kisiler().map(k => ({ k, p: oncelik(k) })).sort((a, b) => b.p - a.p).slice(0, 15).map(({ k }) => `${k.ad}: ${k.notlar.slice(0, 6).map(n => n.metin).join(", ")}`).join("; ");
}
