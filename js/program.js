// ================= YAŞAYAN PROGRAM, HAZIRLIK, HEDEF, HAFTA RAPORU =================
// Günün antrenmanını sabit A/B/C yerine kas açığı, yorgunluk, süre ve hazırlığa göre kurar.
// Kg ve set kuralları antrenor.js içindedir. Ekran çizmez.
import { state, todayISO, getStartOfWeekISO } from "./state.js?v=9.80.1";
import {
  WORKOUT_TEMPLATES, WEEKLY_SETS, haftalikSet, donemTip, addDaysISO, daysSinceISO, muscleOf, getRecentMuscleSets, getPreferredName, getPlannedSets, repsForPhase,
  emptySets, estimateMinutes, exerciseKey, getExerciseLogs, getPhase, getPlateau, getDeloadReason, ensureCoach, isAssisted, isStrengthEntry,
  calcEpley1RM, parseRepRange, kgStep
} from "./antrenor.js?v=9.80.1";
import { isTum } from "./tum-vucut.js?v=9.80.1";
import { tumProgram, sonrakiGunSozu } from "./tum-program.js?v=9.80.1";

const num = (v) => parseFloat(v) || 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

// ----- Hareket havuzu -----
// yon: aynı kasın ikinci ana hareketi farklı açıdan seçilsin.
const ANA = {
  incline_press: "eğimli", flat_press: "düz", incline_machine_c: "eğimli",
  lat_pulldown_a: "dikey", pullup_main: "dikey", vbar_pulldown_c: "dikey", seated_cable_row: "yatay", single_arm_cable_row: "yatay",
  shoulder_press: "omuz"
};
const ITIS = ["göğüs", "omuz", "triceps"];
const MAX_HAREKET = { "göğüs": 3, "sırt": 3, omuz: 2, "arka omuz": 1, biceps: 1, triceps: 1 };
const HAVUZ = Object.values(WORKOUT_TEMPLATES).flatMap(blocks => blocks.flatMap(b => b.items.map(it => ({
  ...it, sets: 3, muscle: muscleOf(it), yon: ANA[it.id] || "", rest: ANA[it.id] ? Math.max(120, b.rest) : 60
}))));

// Yorgunluk 0-1: 6 set tam yük sayılır; aynı gün 1, dün 0.6, 2 gün önce 0.25.
export function getFatigue() {
  const decay = [1, 0.6, 0.25];
  return Object.fromEntries(Object.entries(getRecentMuscleSets(2)).map(([m, arr]) =>
    [m, Math.min(1, arr.reduce((t, x) => t + (x.sets / 6) * (decay[x.days] || 0), 0))]));
}

// Haftalık hedefin ne kadarı eksik (0-1), yorgunluk düşülmüş.
function getIhtiyac() {
  const recent = getRecentMuscleSets(6);
  const fatigue = getFatigue();
  return Object.entries(WEEKLY_SETS).map(([muscle, [min, max]]) => {
    const target = (min + max) / 2;
    const done = (recent[muscle] || []).reduce((t, x) => t + x.sets, 0);
    return { muscle, target, done, left: target - done, tired: (fatigue[muscle] || 0) >= 0.5, fatigue: fatigue[muscle] || 0 };
  });
}

function sonYapilis(tpl) {
  const h = state.spor.history.find(x => (x.blocks || []).some(b => (b.items || []).some(it => it.id === tpl.id && (it.sets || []).some(s => s.done || num(s.reps)))));
  return h ? daysSinceISO(h.date) : 14;
}

// Platoda kalmış hareket yerine aynı işi yapan başka bir varyasyon.
function varyasyon(tpl, used) {
  const name = getPreferredName(tpl);
  const stuck = getPhase()?.kind === "hafif" ? [] : (state.spor.coach?.stuck || []).map(exerciseKey);
  if (!stuck.includes(exerciseKey(name))) return { name, note: "" };
  const alt = tpl.alts.find(n => !stuck.includes(exerciseKey(n)) && !used.has(exerciseKey(n)) && !isAssisted(n));
  return alt ? { name: alt, note: `${name} platodaydı, bu dönem bununla değişti` } : { name, note: "" };
}

function hedefHareketi() {
  const g = state.spor.coach?.hedef;
  if (!g?.ad || getHedefDurumu()?.bitti) return null;
  const key = exerciseKey(g.ad);
  const tpl = HAVUZ.find(t => t.alts.some(n => exerciseKey(n) === key));
  const id = "ex_" + encodeURIComponent(key);
  const base = tpl || { id, reps: `${Math.max(5, g.reps - 2)}-${g.reps}`, sets: 3, alts: [g.ad], muscle: muscleOf({ id, name: g.ad }), yon: "hedef", rest: 120 };
  return { ...base, name: g.ad, hedef: true, yon: base.yon || "hedef" };
}

function kur(secilen, phase, dusuk) {
  const ana = secilen.filter(x => x.yon), izole = secilen.filter(x => !x.yon);
  const side = (m) => ITIS.includes(m);
  const blocks = [];
  let prev = "";
  const item = (x, type, idx, code = "") => {
    const reps = repsForPhase(x, type, phase?.kind);
    const plan = getPlannedSets(x, type, idx, x.name, reps, phase);
    const sets = dusuk ? 2 : plan.sets;
    return {
      id: x.id, code, name: x.name, repsTarget: reps, setsTarget: sets,
      setsNote: [x.hedef ? "🎯 12 haftalık hedefin" : "", x.not || "", dusuk ? "Hazırlığın düşük, 2 set" : plan.note].filter(Boolean).join(" • "),
      alts: x.alts.includes(x.name) ? [...x.alts] : [...x.alts, x.name], sets: emptySets(sets)
    };
  };
  // Küçük hareketler ikişerli süperset, eşi yoksa tek başına.
  let harf = 0;
  const izoleEkle = () => {
    // İtişten hemen sonra mümkünse itiş olmayan küçük hareketle başlanır.
    let i = side(prev) ? izole.findIndex(x => !side(x.muscle)) : -1;
    if (i < 0) i = izole.findIndex(x => x.muscle !== prev);
    const [a] = izole.splice(Math.max(0, i), 1);
    i = izole.findIndex(x => x.muscle !== a.muscle && side(x.muscle) !== side(a.muscle));
    if (i < 0) i = izole.findIndex(x => x.muscle !== a.muscle);
    if (i < 0) {
      blocks.push({ id: `g_${a.id}_fin`, type: "single", label: "Tamamlayıcı • 60 sn dinlenme", rest: 60, items: [item(a, "single", 9)] });
      prev = a.muscle;
      return;
    }
    const [b] = izole.splice(i, 1);
    const h = "ABCDE"[harf++];
    blocks.push({
      id: "g_ss" + harf, type: "superset", label: `Süperset ${harf} • 75 sn dinlenme`, rest: 75,
      items: [item(a, "superset", 9, h + "1"), item(b, "superset", 9, h + "2")]
    });
    prev = b.muscle;
  };
  // Ana hareketler: hedef önce. Aynı bölge arka arkaya gelmesin diye en çok hareketi kalan bölge öne alınır,
  // eşitlikte itiş ve çekiş dönüşür. Başka bölge kalmadıysa araya küçük hareket girer.
  while (ana.length) {
    const kalan = (m) => ana.filter(x => x.muscle === m).length;
    // İki itiş (pres) arka arkaya gelmez: arka kol yorulur. Önce çekiş ana hareketi, yoksa çekiş küçük hareketi araya girer.
    const sira = (l) => l.sort((p, q) => kalan(q.muscle) - kalan(p.muscle) || (prev ? (side(p.muscle) === side(prev)) - (side(q.muscle) === side(prev)) : 0));
    const x = ana.find(y => y.hedef) || sira(ana.filter(y => y.muscle !== prev && !(side(prev) && side(y.muscle))))[0];
    if (!x && izole.some(y => y.muscle !== prev && !(side(prev) && side(y.muscle)))) { izoleEkle(); continue; }
    const y = x || sira(ana.filter(y => y.muscle !== prev))[0] || ana[0];
    ana.splice(ana.indexOf(y), 1);
    blocks.push({ id: "g_" + y.id, type: "single", label: "", rest: y.rest, items: [item(y, "single", blocks.length)] });
    prev = y.muscle;
  }
  while (izole.length) izoleEkle();
  return blocks;
}

// Günün programı. { blocks, title, reason, rest, dusuk, dk }
export function getGunProgrami(gunHarfi = "") {
  const phase = getPhase();
  const hazir = getHazirlik();
  if (isTum()) return tumProgram(hazir, gunHarfi);
  // JARVIS'e "yorgunum" ya da "gecikiyorum" dendiyse o günün programı da kısalır.
  const gun = state.jarvis?.gun?.tarih === todayISO() ? state.jarvis.gun : null;
  const dusuk = hazir.seviye === "dusuk" || Boolean(gun?.yorgun);
  const butce = Math.min(gun?.sporDk || 999, Math.round((state.spor.coach?.sure || 60) * (dusuk ? 0.75 : 1)));
  const need = getIhtiyac();
  const uygun = need.filter(n => !n.tired);
  const yorgun = need.filter(n => n.tired).map(n => n.muscle);
  const bugun = state.spor.history.some(h => h.date === todayISO() && isStrengthEntry(h));

  const secilen = [], used = new Set(), sayi = {};
  const kalan = Object.fromEntries(uygun.map(n => [n.muscle, n.left / n.target - n.fatigue]));
  const hedefOf = Object.fromEntries(need.map(n => [n.muscle, n.target]));
  const sigar = (x) => estimateMinutes(kur([...secilen, x], phase, dusuk)) <= butce + 3;
  const ekle = (x) => {
    secilen.push(x);
    used.add(exerciseKey(x.name));
    used.add(x.id);
    sayi[x.muscle] = (sayi[x.muscle] || 0) + 1;
    kalan[x.muscle] -= 3 / hedefOf[x.muscle];
  };
  const hh = hedefHareketi();
  if (hh && hh.muscle in kalan && daysSinceISO(getExerciseLogs(hh.name)[0]?.date || "2000-01-01") >= 3) ekle(hh);

  const acik = new Set(Object.keys(kalan));
  while (acik.size) {
    const m = [...acik].sort((a, b) => kalan[b] - kalan[a])[0];
    // Az kas uygunken aynı kasa fazladan yüklenmek yerine antrenman kısa kalır.
    if ((sayi[m] || 0) >= MAX_HAREKET[m] + (uygun.length <= 3 && MAX_HAREKET[m] === 1 ? 1 : 0) || (kalan[m] <= 0 && secilen.length >= 4)) { acik.delete(m); continue; }
    const anaSayisi = secilen.filter(x => x.muscle === m && x.yon).length;
    const anaVar = HAVUZ.some(t => t.muscle === m && t.yon);
    const anaIste = anaVar && anaSayisi < (m === "omuz" ? 1 : 2);
    const yonler = secilen.filter(x => x.muscle === m).map(x => x.yon);
    const aday = HAVUZ.filter(t => t.muscle === m && !used.has(t.id) && Boolean(t.yon) === anaIste)
      .map(t => ({ ...t, gun: sonYapilis(t), farkli: !yonler.includes(t.yon) }))
      .sort((a, b) => (b.farkli - a.farkli) || (b.gun - a.gun));
    let eklendi = false;
    for (const t of aday) {
      const v = varyasyon(t, used);
      const x = { ...t, name: v.name, not: v.note };
      if (!used.has(exerciseKey(x.name)) && sigar(x)) { ekle(x); eklendi = true; break; }
    }
    if (!eklendi) acik.delete(m);
  }

  const blocks = kur(secilen, phase, dusuk);
  const kaslar = [...new Set(blocks.flatMap(b => b.items.map(it => secilen.find(x => x.id === it.id).muscle)))];
  const ad = (m) => m[0].toLocaleUpperCase("tr-TR") + m.slice(1);
  const title = kaslar.length >= 6 ? "Tüm üst vücut" : (kaslar.map(ad).join(", ") || "Dinlenme");
  const geri = uygun.filter(n => kaslar.includes(n.muscle) && n.done > 0 && n.left / n.target > 0.4).sort((a, b) => b.left / b.target - a.left / a.target).slice(0, 2).map(n => n.muscle);
  const rest = bugun || uygun.length <= 2 || hazir.seviye === "dinlen";
  const reason = bugun ? "Bugün çalıştın. Büyüme dinlenirken olur."
    : hazir.seviye === "dinlen" ? "Hazırlığın çok düşük, bugün dinlen veya yürü."
    : [yorgun.length ? `${ad(yorgun.join(", "))} toparlanıyor, bugün yok.` : "", geri.length ? `${ad(geri.join(" ve "))} haftanın gerisinde, öne alındı.` : "",
      dusuk ? "Hazırlığın düşük, setler azaldı." : ""].filter(Boolean).join(" ") || "Kasların dinlenmiş, dengeli bir gün.";
  return { blocks, title, reason, rest, dusuk, dk: estimateMinutes(blocks) };
}

// ----- Hazırlık puanı -----
const HIS_PUAN = { iyi: 95, orta: 65, yorgun: 25 };

export function hisKaydet(his) {
  const c = ensureCoach();
  const today = todayISO();
  const gun = { ...(c.gun || {}) };
  if (gun[today] === his) delete gun[today]; else gun[today] = his;
  c.gun = Object.fromEntries(Object.entries(gun).filter(([d]) => daysSinceISO(d) <= 28));
}

function proteinOf(iso) {
  const meals = state.spor.nutrition?.days?.[iso]?.meals || [];
  // Yarım girilen gün ortalamayı düşürmesin: 800 kcal altı "eksik gün" sayılır (beslenme ortalamalarıyla aynı kural).
  if (meals.reduce((t, m) => t + num(m.kcal), 0) < 800) return null;
  return meals.reduce((t, m) => t + num(m.protein), 0);
}

export function getHazirlik() {
  const today = todayISO();
  const parca = [];
  const his = state.spor.coach?.gun?.[today] || "";
  if (his) parca.push({ ad: "Nasılsın", puan: HIS_PUAN[his], w: 35, not: { iyi: "İyi", orta: "Orta", yorgun: "Yorgun" }[his] });
  const uyku = num(state.spor.sleep?.logs?.[today]?.hours);
  const uykuHedef = num(state.spor.sleep?.targetHours) || 7.5;
  if (uyku) parca.push({ ad: "Uyku", puan: clamp(100 - Math.max(0, uykuHedef - uyku) * 25, 0, 100), w: 30, not: `${uyku} sa${state.spor.sleep.logs[today].auto ? " (tahmin)" : ""}` });
  const yuk = Object.values(getFatigue()).sort((a, b) => b - a).slice(0, 3);
  parca.push({ ad: "Son yük", puan: Math.round(100 - (yuk.reduce((a, b) => a + b, 0) / 3) * 70), w: 20, not: yuk[0] >= 0.5 ? "Kaslar yorgun" : "Dinlenmiş" });
  const prot = proteinOf(addDaysISO(today, -1));
  const protHedef = num(state.spor.nutrition?.targets?.protein) || 160;
  if (prot !== null) parca.push({ ad: "Dünkü protein", puan: clamp(Math.round(prot / protHedef * 100), 0, 100), w: 15, not: `${Math.round(prot)} g` });
  const puan = Math.round(parca.reduce((t, x) => t + x.puan * x.w, 0) / parca.reduce((t, x) => t + x.w, 0));
  // Uyku ya da his yoksa yalnız yüke bakıp programı hafifletmeyiz.
  const yeterli = Boolean(his || uyku);
  const seviye = !yeterli ? "eksik" : (puan < 35 ? "dinlen" : (puan < 55 ? "dusuk" : (puan >= 80 ? "yuksek" : "normal")));
  return { puan, seviye, parca, his };
}

// ----- 12 haftalık hedef -----
const HEDEF_GUN = 84;
const enIyi = (l) => Math.max(0, ...l.sets.map(s => calcEpley1RM(s.kg, s.reps)));

// Hedef konabilecek hareketler: kg'lı en az bir kaydı olanlar, son yapılan önce.
// Hedef yalnız ana harekete konur; yan omuz gibi küçük harekette kg hedefi anlamsız.
export function hedefAdaylari() {
  const kucuk = new Set(HAVUZ.filter(t => !t.yon).flatMap(t => [t.name, ...(t.alts || [])]).map(exerciseKey));
  const out = new Map();
  state.spor.history.forEach(h => (h.blocks || []).forEach(b => (b.items || []).forEach(it => {
    const key = exerciseKey(it.name);
    if (!out.has(key) && !kucuk.has(key) && !isAssisted(it.name) && it.sets?.some(s => num(s.kg) && num(s.reps))) out.set(key, it.name);
  })));
  return [...out.values()];
}

const sonGuc = (ad, n = 3) => Math.max(0, ...getExerciseLogs(ad, n).map(enIyi));

export function hedefOneri(ad) {
  const reps = 8;
  const now = sonGuc(ad);
  if (!now) return { kg: "", reps };
  const kg = now * 1.12 / (1 + reps / 30);
  const step = kgStep(kg, ad);
  return { kg: Math.round(kg / step) * step, reps };
}

export function hedefKoy(ad, kg, reps) {
  const base = sonGuc(ad);
  const hedef = calcEpley1RM(kg, reps);
  if (!base) return "Önce bu hareketi en az bir kez kg'ı ile kaydet.";
  if (!(kg > 0) || !(reps >= 1 && reps <= 20)) return "Kg'ı ve 1-20 arası tekrarı yaz.";
  if (hedef <= base) return "Bunu zaten yapabiliyorsun, biraz daha yüksek bir hedef seç.";
  ensureCoach().hedef = { ad, kg, reps, start: todayISO(), base };
  return "";
}

export function getHedefDurumu() {
  const g = state.spor.coach?.hedef;
  if (!g?.ad) return null;
  const hedef = calcEpley1RM(g.kg, g.reps);
  const gun = clamp(daysSinceISO(g.start), 0, HEDEF_GUN);
  const logs = getExerciseLogs(g.ad, 3).filter(l => l.date >= g.start);
  const simdi = logs.length ? Math.max(...logs.map(enIyi)) : g.base;
  const beklenen = g.base + (hedef - g.base) * (gun / HEDEF_GUN);
  const kgAt = (e1) => { const kg = e1 / (1 + g.reps / 30); const st = kgStep(kg, g.ad); return Math.round(kg / st) * st; };
  const hafta = Math.min(12, Math.floor(gun / 7) + 1);
  const buHafta = g.base + (hedef - g.base) * (hafta / 12);
  return {
    ...g, hafta, kalanHafta: 12 - hafta, bitti: simdi >= hedef, doldu: daysSinceISO(g.start) >= HEDEF_GUN,
    yuzde: clamp(Math.round((simdi - g.base) / (hedef - g.base) * 100), 0, 100), beklenenYuzde: Math.round(gun / HEDEF_GUN * 100),
    geride: gun >= 14 && simdi < beklenen * 0.975, simdiKg: kgAt(simdi), buHaftaKg: Math.min(g.kg, kgAt(buHafta)), zorlu: hedef / g.base > 1.25
  };
}

// Geride kalmanın verideki en olası nedeni.
function geriNedeni() {
  const uyku = sonGunler(7).map(d => num(state.spor.sleep?.logs?.[d]?.hours)).filter(Boolean);
  const uykuHedef = num(state.spor.sleep?.targetHours) || 7.5;
  if (uyku.length >= 3 && avg(uyku) < uykuHedef - 0.75) return `son 7 gün uykun ${avg(uyku).toFixed(1)} saat`;
  const prot = sonGunler(7, addDaysISO(todayISO(), -1)).map(proteinOf).filter(x => x !== null);
  const protHedef = num(state.spor.nutrition?.targets?.protein) || 160;
  if (prot.length >= 3 && avg(prot) < protHedef * 0.8) return `protein ortalaman ${Math.round(avg(prot))} g, hedefin ${protHedef} g`;
  return "";
}

const sonGunler = (n, bitis = todayISO()) => Array.from({ length: n }, (_, i) => addDaysISO(bitis, -i));

export function hedefMesaji(d) {
  if (d.bitti) return "🎉 Hedefe ulaştın! Yeni bir hedef koyabilirsin.";
  if (d.doldu) return `12 hafta doldu, ilerleme %${d.yuzde}. Yeni bir hedef koy.`;
  if (d.geride) { const n = geriNedeni(); return `Biraz geridesin${n ? `: ${n}. Önce bunu düzelt` : ". Bu hareketi haftada 2 kez yap"}.`; }
  return `Bu hafta ${d.buHaftaKg} kg × ${d.reps} seviyesini gör, yoldasın.`;
}

// ----- Hafta raporu -----
// geri: 0 bu hafta, 1 geçen hafta
export function getHaftaRaporu(geri = 0) {
  const start = addDaysISO(getStartOfWeekISO(), -7 * geri);
  const haftalik = (s) => state.spor.history.filter(h => h.date >= s && h.date <= addDaysISO(s, 6));
  const buHafta = haftalik(start), once = haftalik(addDaysISO(start, -7));
  const salon = buHafta.filter(isStrengthEntry);
  const hacim = (l) => l.reduce((t, h) => t + (num(h.volumeKg) || (h.blocks || []).reduce((a, b) => a + (b.items || []).reduce((c, it) => c + (it.sets || []).reduce((d, s) => d + num(s.kg) * num(s.reps), 0), 0), 0)), 0);
  const v = hacim(buHafta), vo = hacim(once);
  const gunler = Array.from({ length: 7 }, (_, i) => addDaysISO(start, i)).filter(d => d <= todayISO());
  const uyku = gunler.map(d => num(state.spor.sleep?.logs?.[d]?.hours)).filter(Boolean);
  const prot = gunler.filter(d => d < todayISO()).map(proteinOf).filter(x => x !== null);
  const setler = {};
  salon.forEach(h => (h.blocks || []).forEach(b => b.items.forEach(it => {
    const m = muscleOf(it);
    if (m) setler[m] = (setler[m] || 0) + it.sets.filter(s => s.done || num(s.reps)).length;
  })));
  const eksik = isTum() ? [] : Object.entries(haftalikSet()).map(([m, [min]]) => ({ m, n: setler[m] || 0, min })).filter(x => x.n < x.min).sort((a, b) => a.n / a.min - b.n / b.min);
  const r = {
    start, end: addDaysISO(start, 6), bos: !buHafta.length, salon: salon.length, salonHedef: num(state.spor.targets?.Gym) || 3,
    pilates: buHafta.filter(h => h.type === "Pilates").length, hacim: v, hacimFark: vo && v && (geri || addDaysISO(start, 6) <= todayISO()) ? Math.round((v - vo) / vo * 100) : null,
    rekorlar: buHafta.flatMap(h => h.prs || []), uyku: uyku.length ? avg(uyku) : null, protein: prot.length >= 2 ? Math.round(avg(prot)) : null,
    uykuHedef: num(state.spor.sleep?.targetHours) || 7.5, proteinHedef: num(state.spor.nutrition?.targets?.protein) || 160, eksik
  };
  r.tekSey = tekSey(r);
  return r;
}

// Gelecek hafta değişecek tek şey: en çok fark yaratacak olan önce.
function tekSey(r) {
  const neden = getDeloadReason();
  if (neden) return `Hafif hafta yap: ${neden.toLocaleLowerCase("tr-TR")}.`;
  if (r.salon < r.salonHedef && isTum()) return sonrakiGunSozu();
  if (r.salon < r.salonHedef) return `Salona ${r.salonHedef} kez git, bu hafta ${r.salon} oldu. 30 dakikalık gün de sayılır.`;
  if (r.uyku !== null && r.uyku < r.uykuHedef - 1) return `Yarım saat erken yat. Uykun ${r.uyku.toFixed(1)} saat, hedefin ${r.uykuHedef}.`;
  if (r.protein !== null && r.protein < r.proteinHedef * 0.8) return `Günde ${Math.round((r.proteinHedef - r.protein) / 5) * 5} g daha protein al. Ortalaman ${r.protein} g.`;
  const stalled = getPhase()?.kind === "hafif" ? [] : getPlateau().stalled;
  if (stalled.length) return `${stalled[0]} ilerlemiyor. Değiştir düğmesiyle başka bir varyasyon dene.`;
  if (r.eksik.length) return `${r.eksik[0].m[0].toLocaleUpperCase("tr-TR") + r.eksik[0].m.slice(1)} için ${r.eksik[0].min - r.eksik[0].n} set daha. Program bunu öne alacak.`;
  return "Hiçbir şeyi değiştirme, aynen devam.";
}

// Koçun yapay zekâ bağlamı için tek paragraf.
export function programOzeti() {
  const p = getGunProgrami(), h = getHazirlik(), g = getHedefDurumu(), r = getHaftaRaporu();
  const phase = getPhase();
  return [
    `GÜNÜN PROGRAMI (${isTum() ? "tüm vücut A, B, C günleri sırayla gelir, takvime bağlı değildir" : "uygulama her gün kas açığına, yorgunluğa ve süreye göre yeniden kurar"}): ${p.rest ? "dinlenme önerisi. " : ""}${p.title}, ~${p.dk} dk: ${p.blocks.flatMap(b => b.items.map(it => `${it.name} ${it.sets.length}×${it.repsTarget}`)).join(", ")}. Neden: ${p.reason}`,
    h.seviye === "eksik" ? "" : `HAZIRLIK: ${h.puan}/100 (${h.parca.map(x => `${x.ad}: ${x.not}`).join(", ")}).`,
    g ? `12 HAFTALIK HEDEF: ${g.ad} ${g.kg} kg × ${g.reps}, ${g.hafta}. hafta, ilerleme %${g.yuzde}, şu an ~${g.simdiKg} kg × ${g.reps}${g.geride ? ", GERİDE" : ""}.` : "",
    `BU HAFTA TEK ÖNCELİK: ${r.tekSey}`,
    phase ? `DÖNEM ÖLÇÜSÜ: ${donemTip(phase.kind)}` : ""
  ].filter(Boolean).join("\n");
}
