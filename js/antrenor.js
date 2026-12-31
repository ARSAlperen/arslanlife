// ================= AKILLI ANTRENÖR =================
// Program, öneri ve dönem (plato yönetimi) mantığı. Ekran çizmez; ekran spor.js içindedir.
import { state, todayISO } from "./state.js?v=9.80.2";
import { isTum, tumSetler, TUM_KAS, TUM_AGRI } from "./tum-vucut.js?v=9.80.2";

export const WORKOUT_META = {
  A: { short: "Üst A • İtiş + Lat", title: "Üst A • Ağır İtiş + Sırt Genişlik (60 dk)", sub: "Göğüs, Ön/Yan Omuz, Triceps & Lat" },
  B: { short: "Üst B • Çekiş + Kol", title: "Üst B • Ağır Çekiş + Arka Omuz & Biceps (60 dk)", sub: "Sırt Genişlik/Kalınlık (Bel Korumalı), Arka Omuz & Biceps" },
  C: { short: "Üst C • 3D Omuz & Kol", title: "Üst C • 3D Omuz, Kol & 2. Uyarım Hibrit (60 dk)", sub: "Göğüs/Sırt 2. Uyarım, Antagonist Kol & Omuz" }
};

export const WORKOUT_TEMPLATES = {
  A: [
    {
      id: "a_incline", type: "single", rest: 150,
      items: [{
        id: "incline_press", name: "Incline Dumbbell Press (30°)", reps: "6-8", sets: 3,
        alts: ["Incline Dumbbell Press (30°)", "Incline Barbell Press", "Incline Machine Chest Press"]
      }]
    },
    {
      id: "a_lat", type: "single", rest: 120,
      items: [{
        id: "lat_pulldown_a", name: "Lat Pulldown (Geniş / Omuz Genişliği)", reps: "8-10", sets: 3,
        alts: ["Lat Pulldown (Geniş / Omuz Genişliği)", "Neutral-Grip Lat Pulldown", "Assisted Pull-Up (Barfiks)"]
      }]
    },
    {
      id: "a_flat", type: "single", rest: 120,
      items: [{
        id: "flat_press", name: "Flat Barbell / Machine Chest Press", reps: "8-10", sets: 3,
        alts: ["Flat Barbell / Machine Chest Press", "Flat Dumbbell Bench Press", "Chest Press Machine"]
      }]
    },
    {
      id: "a_shoulder", type: "single", rest: 120,
      items: [{
        id: "shoulder_press", name: "Seated Dumbbell / Machine Shoulder Press", reps: "8-10", sets: 3,
        alts: ["Seated Dumbbell / Machine Shoulder Press", "Machine Shoulder Press", "Arnold Press"]
      }]
    },
    {
      id: "a_ss1", type: "superset", label: "Süperset • Göğüs & Yan Omuz • 75 sn dinlenme", rest: 75,
      items: [
        { id: "pec_deck_a", code: "A1", name: "Pec Deck / Cable Chest Fly", reps: "10-15", sets: 3,
          alts: ["Pec Deck / Cable Chest Fly", "Seated Cable Fly", "Dumbbell Chest Fly"] },
        { id: "cable_lat_raise", code: "A2", name: "Cable Lateral Raise", reps: "12-15", sets: 3,
          alts: ["Cable Lateral Raise", "Dumbbell Lateral Raise", "Machine Lateral Raise"] }
      ]
    },
    {
      id: "a_fin", type: "single", rest: 60,
      items: [{
        id: "oh_triceps_a", name: "Overhead Cable Triceps Extension", reps: "10-12", sets: 3,
        alts: ["Overhead Cable Triceps Extension", "Overhead Dumbbell Extension", "Triceps Rope Pushdown"]
      }]
    }
  ],
  B: [
    {
      id: "b_pullup", type: "single", rest: 150,
      items: [{
        id: "pullup_main", name: "Pull-Up / Nötr Dar Lat Pulldown", reps: "6-10", sets: 3,
        alts: ["Pull-Up / Nötr Dar Lat Pulldown", "Assisted Pull-Up (Barfiks)", "Close-Grip Neutral Lat Pulldown"]
      }]
    },
    {
      id: "b_seated_row", type: "single", rest: 120,
      items: [{
        id: "seated_cable_row", name: "Seated Cable Row (Geniş, Gövde Dik)", reps: "8-10", sets: 3,
        alts: ["Seated Cable Row (Geniş, Gövde Dik)", "Seated Cable Row (V-Bar)", "Seated Diverging Row Machine"]
      }]
    },
    {
      id: "b_single_row", type: "single", rest: 90,
      items: [{
        id: "single_arm_cable_row", name: "Single-Arm Seated Cable Row (Alt Lat)", reps: "10-12", sets: 3,
        alts: ["Single-Arm Seated Cable Row (Alt Lat)", "3 Nokta Sehpa Destekli Tek Kol DB Row", "Single-Arm Cable High-to-Low Row"]
      }]
    },
    {
      id: "b_straight_arm", type: "single", rest: 75,
      items: [{
        id: "straight_arm_b", name: "Straight-Arm Cable Pulldown", reps: "12-15", sets: 3,
        alts: ["Straight-Arm Cable Pulldown", "Rope Straight-Arm Pulldown", "Pullover Machine"]
      }]
    },
    {
      id: "b_ss1", type: "superset", label: "Süperset 1 • Arka Omuz & Biceps • 75 sn dinlenme", rest: 75,
      items: [
        { id: "reverse_pec_deck", code: "A1", name: "Reverse Pec Deck / Cable Rear Delt Fly", reps: "12-15", sets: 3,
          alts: ["Reverse Pec Deck / Cable Rear Delt Fly", "Seated Cable Rear Delt Fly", "High-Cable Cross Rear Delt"] },
        { id: "incline_curl", code: "A2", name: "Incline Dumbbell Curl", reps: "8-12", sets: 3,
          alts: ["Incline Dumbbell Curl", "Bayesian Cable Curl", "Seated Alternating DB Curl"] }
      ]
    },
    {
      id: "b_ss2", type: "superset", label: "Süperset 2 • Brakialis & Omuz Sağlığı • 60 sn dinlenme", rest: 60,
      items: [
        { id: "rope_hammer_curl", code: "B1", name: "Cable Rope Hammer Curl", reps: "10-12", sets: 3,
          alts: ["Cable Rope Hammer Curl", "Dumbbell Hammer Curl", "Cross-Body Hammer Curl"] },
        { id: "face_pull", code: "B2", name: "Face Pull (Dış Rotasyonlu)", reps: "15-20", sets: 3,
          alts: ["Face Pull (Dış Rotasyonlu)", "Seated Cable Face Pull", "Band Pull-Apart"] }
      ]
    }
  ],
  C: [
    {
      id: "c_chest", type: "single", rest: 120,
      items: [{
        id: "incline_machine_c", name: "Incline Machine Chest Press / Dips", reps: "8-10", sets: 3,
        alts: ["Incline Machine Chest Press / Dips", "Weighted / Assisted Dips", "Smith Machine Incline Press"]
      }]
    },
    {
      id: "c_lat", type: "single", rest: 120,
      items: [{
        id: "vbar_pulldown_c", name: "Close-Grip Lat Pulldown (V-Bar)", reps: "8-12", sets: 3,
        alts: ["Close-Grip Lat Pulldown (V-Bar)", "Underhand Lat Pulldown", "Single-Arm Cable Pulldown"]
      }]
    },
    {
      id: "c_ss1", type: "superset", label: "Süperset 1 • Antagonist Kol • 75 sn dinlenme", rest: 75,
      items: [
        { id: "ez_curl", code: "A1", name: "EZ-Bar / Preacher Curl", reps: "8-10", sets: 3,
          alts: ["EZ-Bar / Preacher Curl", "Machine Preacher Curl", "Cable EZ-Bar Curl"] },
        { id: "triceps_pushdown", code: "A2", name: "Triceps Rope Pushdown", reps: "10-12", sets: 3,
          alts: ["Triceps Rope Pushdown", "Straight-Bar Pushdown", "V-Bar Triceps Pushdown"] }
      ]
    },
    {
      id: "c_ss2", type: "superset", label: "Süperset 2 • 3D Omuz & Üst Göğüs • 75 sn dinlenme", rest: 75,
      items: [
        { id: "db_lat_raise", code: "B1", name: "Dumbbell / Machine Lateral Raise", reps: "12-15", sets: 4,
          alts: ["Dumbbell / Machine Lateral Raise", "Cable Lateral Raise", "Lean-Away Cable Lateral Raise"] },
        { id: "low_to_high_fly", code: "B2", name: "Low-to-High Cable Fly (Üst Göğüs)", reps: "12-15", sets: 3,
          alts: ["Low-to-High Cable Fly (Üst Göğüs)", "Pec Deck Fly", "Incline Dumbbell Fly"] }
      ]
    },
    {
      id: "c_fin", type: "single", rest: 60,
      items: [{
        id: "skullcrusher_c", name: "EZ-Bar / Dumbbell Skullcrusher", reps: "10-12", sets: 3,
        alts: ["EZ-Bar / Dumbbell Skullcrusher", "Machine Dips", "Overhead Cable Triceps Extension"]
      }]
    }
  ]
};

// Formül 12 tekrarın üstünde şişer; rekorda üstü sayılmaz.
export function calcEpley1RM(kg, reps, tavan = 12) {
  const w = parseFloat(kg) || 0;
  const r = Math.min(parseFloat(reps) || 0, tavan);
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return w;
  return Math.round(w * (1 + r / 30) * 10) / 10;
}

// Program hareketlerinin çalıştırdığı ana kas grubu. Alternatif hareketler aynı kimliği taşıdığı için aynı gruba düşer.
const EXERCISE_MUSCLE = {
  incline_press: "göğüs", flat_press: "göğüs", pec_deck_a: "göğüs", incline_machine_c: "göğüs", low_to_high_fly: "göğüs",
  lat_pulldown_a: "sırt", pullup_main: "sırt", seated_cable_row: "sırt", single_arm_cable_row: "sırt", straight_arm_b: "sırt", vbar_pulldown_c: "sırt",
  shoulder_press: "omuz", cable_lat_raise: "omuz", db_lat_raise: "omuz",
  reverse_pec_deck: "arka omuz", face_pull: "arka omuz",
  incline_curl: "biceps", rope_hammer_curl: "biceps", ez_curl: "biceps",
  oh_triceps_a: "triceps", triceps_pushdown: "triceps", skullcrusher_c: "triceps",
  ...TUM_KAS
};
// G: yaşayan programın kurduğu günlük antrenman
const STRENGTH_TYPES = ["A", "B", "C", "G"];

export function daysSinceISO(iso) {
  const ms = new Date(todayISO() + "T12:00:00") - new Date(iso + "T12:00:00");
  return Number.isFinite(ms) ? Math.round(ms / 86400000) : 999;
}

function isLoggedSet(s) {
  return !!s && (s.done || (parseFloat(s.reps) || 0) > 0);
}

function templateMuscleSets(type) {
  const out = {};
  WORKOUT_TEMPLATES[type].forEach(b => b.items.forEach(it => {
    const m = EXERCISE_MUSCLE[it.id];
    if (m) out[m] = (out[m] || 0) + it.sets;
  }));
  return out;
}

// Son `days` günde kas grubu başına yapılan setler: { "göğüs": [{ days, sets }] }
export function getRecentMuscleSets(days) {
  const out = {};
  const push = (m, d, sets) => { if (sets > 0) (out[m] = out[m] || []).push({ days: d, sets }); };
  state.spor.history.forEach(h => {
    const d = daysSinceISO(h.date);
    if (d < 0 || d > days) return;
    if (Array.isArray(h.blocks) && h.blocks.length) {
      h.blocks.forEach(b => (b.items || []).forEach(it => {
        const m = muscleOf(it);
        if (m) push(m, d, (it.sets || []).filter(isLoggedSet).length);
      }));
    } else if (WORKOUT_TEMPLATES[h.type]) {
      Object.entries(templateMuscleSets(h.type)).forEach(([m, n]) => push(m, d, n));
    }
  });
  return out;
}

export function parseRepRange(target) {
  const m = String(target || "").match(/(\d+)\s*[-–]\s*(\d+)/);
  const single = parseInt(target, 10) || 10;
  return m ? { min: Number(m[1]), max: Number(m[2]) } : { min: single, max: single };
}

// Hareketler ada göre eşleşir: "Değiştir" ile seçilen alternatif farklı bir harekettir, kg'ları karışmamalı.
export function exerciseKey(name) {
  return String(name || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
}

// Hareketin en yeni kayıtları; sadece kg veya tekrar girilmiş setler.
export function getExerciseLogs(name, max = 1) {
  const key = exerciseKey(name);
  const out = [];
  for (const h of state.spor.history) {
    if (h.hafif) continue; // hafif hafta kayıtları ilerleme ölçümüne girmez
    for (const b of (h.blocks || [])) {
      for (const it of (b.items || [])) {
        if (exerciseKey(it.name) !== key) continue;
        const sets = (it.sets || []).filter(x => !x.drop && (x.kg || x.reps)); // drop set ilerleme ölçümüne girmez
        if (sets.length) out.push({ date: h.date, sets, repsTarget: it.repsTarget || "" });
        if (out.length >= max) return out;
      }
    }
  }
  return out;
}

// ----- Drop set -----
// Yalnız küçük (izole) hareketlerde: ağır bileşik hareketlerde, vücut ağırlığında ve yardımlı makinede yapılmaz.
const BILESIK = /bench|press|squat|deadlift|row|pulldown|pull-?up|barfiks|hip thrust|dips|lunge|rdl|romanian/i;
export const dropUygun = (ex) => !BILESIK.test(ex?.name || "") && !isBodyweight(ex?.name) && !isAssisted(ex?.name);

// Antrenman kurulurken en çok iki harekete son set drop eklenir. Seçim: platoda olan ve son sefer kolay gelen önde,
// zor gelen ve kilo kaydı olmayan dışarıda. Hafif hafta ve düşük hazırlıkta hiç eklenmez.
export function dropSetPlanla(blocks) {
  if (getPhase()?.kind === "hafif") return blocks;
  const stuck = (state.spor.coach?.stuck || []).map(exerciseKey);
  const adaylar = [];
  blocks.forEach((b, bIdx) => {
    if (b.isinma) return;
    const it = b.items[b.items.length - 1]; // süpersette ikinci hareket: fazladan tur tek başına kalır
    if (!dropUygun(it)) return;
    const sets = getExerciseLogs(it.name)[0]?.sets || [];
    if (!sets.some(s => parseFloat(s.kg) > 0)) return;
    const say = (h) => sets.filter(s => s.his === h).length;
    if (say("zor") * 2 >= sets.length) return;
    adaylar.push({ it, puan: (stuck.includes(exerciseKey(it.name)) ? 4 : 0) + say("kolay") + bIdx / 100 });
  });
  adaylar.sort((a, b) => b.puan - a.puan).slice(0, 2).forEach(({ it }) => {
    it.sets.push({ kg: "", reps: "", done: false, drop: true });
    it.setsNote = [it.setsNote, "⚡ Son set drop set"].filter(Boolean).join(" • ");
  });
  return blocks;
}

// ----- Hareket özellikleri -----
export function muscleOf(it) {
  if (EXERCISE_MUSCLE[it.id]) return EXERCISE_MUSCLE[it.id];
  const n = exerciseKey(it.name);
  if (/leg curl|romanian|deadlift|back extension|hamstring/.test(n)) return "arka bacak";
  if (/hip thrust|glute|abduction|kickback|pull-through|kalça/.test(n)) return "kalça";
  if (/squat|leg press|leg extension|lunge|step-up/.test(n)) return "ön bacak";
  if (/dead bug|pallof|plank|bird dog|crunch|karın/.test(n)) return "karın";
  if (/external rotation/.test(n)) return "arka omuz";
  if (/face pull|rear delt|reverse|arka omuz/.test(n)) return "arka omuz";
  if (/lateral|shoulder|omuz|arnold/.test(n)) return "omuz";
  if (/triceps|pushdown|skull|dips/.test(n)) return "triceps";
  if (/curl|biceps/.test(n)) return "biceps";
  if (/row|pull|barfiks|\bchin\b|\blat\b/.test(n)) return "sırt";
  if (/chest|bench|fly|göğüs|gögüs|şınav|push-up/.test(n)) return "göğüs";
  return null;
}

// "Assisted" makinelerde kg arttıkça hareket kolaylaşır: 1RM ve kg artışı anlamsızdır.
export function isAssisted(name) {
  return /^assisted/.test(exerciseKey(name));
}

export function isBodyweight(name) {
  const n = exerciseKey(name);
  return !isAssisted(n) && !/machine|makine/.test(n) && /pull-up|pullup|chin-up|barfiks|dips|şınav|push-up|mekik|plank/.test(n);
}

// name verilirse o hareketin makinesine girilen adım (coach.adim) kullanılır.
export function kgStep(kg, name = "") {
  const ozel = name && parseFloat(state.spor.coach?.adim?.[exerciseKey(name)]);
  if (ozel > 0) return ozel;
  return kg >= 25 ? 2.5 : (kg >= 10 ? 2 : 1);
}

const num = (v) => parseFloat(v) || 0;

// ----- Dönem (plato yönetimi) -----
export const PHASES = {
  donus: { icon: "🌱", label: "Dönüş", tip: "Kg'lar kas hafızasıyla hızlı artar, eklem ve tendonlar geriden gelir. Her sette 2-3 tekrar yedek bırak." },
  temel: { icon: "🏗️", label: "Temel", tip: "Önce tekrarı, sonra kg'ı artır. Sette 1-2 tekrar yedek bırak." },
  hacim: { icon: "📈", label: "Hacim", tip: "Ana hareketlerde tekrar yüksek, ilk iki harekete 1 set eklendi." },
  guc: { icon: "⚡", label: "Güç", tip: "Ana hareketlerde tekrar düşük, kg yüksek. Setler arası tam dinlen." },
  hafif: { icon: "🌙", label: "Hafif hafta", tip: "Setler yarıya, kg %10 aşağı. Hiçbir seti zorlama, vücut toparlansın." }
};
const NEXT_BLOCK = { temel: "hacim", hacim: "guc", guc: "temel" };
const RETURN_DAYS = 28;
const LONG_BREAK_DAYS = 42;

export function isStrengthEntry(h) {
  return STRENGTH_TYPES.includes(h.type) || (h.type === "Serbest" && Array.isArray(h.blocks) && h.blocks.length > 0);
}

export function addDaysISO(iso, n) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function ensureCoach() {
  if (!state.spor.coach || typeof state.spor.coach !== "object") {
    state.spor.coach = { start: "", block: null, prevBlock: null, deloadStart: "", snoozeUntil: "", stuck: [] };
  }
  return state.spor.coach;
}

// Spora dönüş tarihi: elle girilen tarih, yoksa kayıtlardaki son uzun aradan sonraki ilk antrenman.
function getReturnStart() {
  const manual = state.spor.coach?.start || "";
  const dates = state.spor.history.filter(isStrengthEntry).map(h => h.date).sort();
  if (!dates.length) return manual;
  let start = dates[0], afterBreak = false;
  for (let i = 1; i < dates.length; i++) {
    if (daysSinceISO(dates[i - 1]) - daysSinceISO(dates[i]) >= LONG_BREAK_DAYS) { start = dates[i]; afterBreak = true; }
  }
  return !manual || (afterBreak && start > manual) ? start : manual;
}

// Tüm vücut planında dönüş dönemi altı haftadır: uzun aradan sonra tendon ve eklem kastan yavaş gelir.
const donusGun = () => (isTum() ? 42 : RETURN_DAYS);
// Dönemin ekranda ve koçta geçen ölçüsü.
export function donemOlcu() {
  const p = getPhase();
  if (isTum() && (!p || p.kind === "donus")) return (p?.week || 1) <= 2 ? "3-4 tekrar cebinde kalsın" : "2 tekrar cebinde kalsın";
  return { donus: "2-3 tekrar cebinde kalsın", hafif: "3-4 tekrar cebinde kalsın, zorlamak yok" }[p?.kind] || "1-2 tekrar cebinde kalsın";
}
export const donemTip = (kind) => (isTum() && kind === "donus" ? `Kaslar hızlı hatırlar, eklem ve tendonlar geriden gelir. Şimdilik her sette ${donemOlcu().replace(" cebinde kalsın", " yedek bırak")}.` : PHASES[kind].tip);

export function getPhase() {
  const start = getReturnStart();
  if (!start) return null;
  const c = state.spor.coach || {};
  const weekOf = (iso) => Math.max(1, Math.floor(daysSinceISO(iso) / 7) + 1);
  // Uzun aradan sonra eski dönem geçersizdir, dönüşten başlanır.
  const block = c.block && c.block.start >= start ? c.block : null;
  if (block && c.deloadStart && daysSinceISO(c.deloadStart) < 7) {
    return { kind: "hafif", week: 1, start: c.deloadStart, daysLeft: 7 - Math.max(0, daysSinceISO(c.deloadStart)), next: block.kind };
  }
  if (block) return { kind: block.kind, week: weekOf(block.start), start: block.start };
  return { kind: daysSinceISO(start) < donusGun() ? "donus" : "temel", week: weekOf(start), start };
}

// Son kayıtların en iyi seti ilerlemiyorsa hareket platodadır (en az 3 kayıt gerekir).
export function getPlateau() {
  const phase = getPhase();
  if (!phase) return { stalled: [], hard: false };
  const names = new Map();
  state.spor.history.forEach(h => {
    if (h.hafif || h.date < phase.start) return;
    (h.blocks || []).forEach(b => {
      if (b.type !== "single" || /_fin$/.test(b.id || "")) return;
      (b.items || []).forEach(it => names.set(exerciseKey(it.name), it.name));
    });
  });
  const stalled = [];
  names.forEach(name => {
    if (isAssisted(name)) return;
    const logs = getExerciseLogs(name, 3).filter(l => l.date >= phase.start);
    if (logs.length < 3) return;
    const weighted = logs.every(l => l.sets.some(x => num(x.kg) > 0));
    if (!weighted && !isBodyweight(name)) return;
    const best = logs.map(l => Math.max(...l.sets.map(x => weighted ? calcEpley1RM(x.kg, x.reps) : num(x.reps))));
    if (best[2] > 0 && Math.max(best[0], best[1]) <= best[2] * 1.005) stalled.push(name);
  });
  const rated = state.spor.history.filter(h => isStrengthEntry(h) && !h.hafif).slice(0, 3)
    .flatMap(h => (h.blocks || []).flatMap(b => (b.items || []).flatMap(it => (it.sets || []).map(x => x.his).filter(Boolean))));
  return { stalled, hard: rated.length >= 9 && rated.filter(x => x === "zor").length / rated.length >= 0.6 };
}

// Hafif hafta zamanı geldiyse nedenini döndürür, yoksa null.
export function getDeloadReason() {
  const phase = getPhase();
  if (!phase || phase.kind === "hafif") return null;
  if (state.spor.coach?.snoozeUntil > todayISO()) return null;
  const { stalled, hard } = getPlateau();
  if (phase.week >= 4 && stalled.length >= 2) return `${stalled.length} ana harekette son 3 antrenmandır ilerleme yok`;
  if (phase.week >= 4 && hard) return "Son 3 antrenmanda setlerin çoğu zor geçti";
  // Takvim haftası değil, gerçekten antrenman yapılan hafta sayılır.
  const haftalar = new Set(state.spor.history.filter(isStrengthEntry).map(h => Math.floor((Date.parse(todayISO()) - Date.parse(h.date)) / 604800000)).filter(n => n >= 0 && n < 8));
  if (phase.week >= 9 && haftalar.size >= 7) return "Son 8 haftada neredeyse hiç ara vermeden yükleniyorsun";
  return null;
}

export function beginDeload() {
  const phase = getPhase();
  if (!phase || phase.kind === "hafif") return;
  const c = ensureCoach();
  c.stuck = getPlateau().stalled;
  c.prevBlock = c.block || null;
  c.deloadStart = todayISO();
  c.block = { kind: NEXT_BLOCK[phase.kind] || "hacim", start: addDaysISO(todayISO(), 7) };
}

export function cancelDeload() {
  const c = ensureCoach();
  c.block = c.prevBlock || null;
  c.deloadStart = "";
  c.stuck = [];
}

export function snoozeDeload() {
  ensureCoach().snoozeUntil = addDaysISO(todayISO(), 7);
}

export function repsForPhase(tplItem, blockType, kind) {
  const { min, max } = parseRepRange(tplItem.reps);
  if (blockType !== "single" || min > 8) return tplItem.reps;
  if (kind === "hacim") return `${min + 2}-${max + (max <= 8 ? 4 : 2)}`;
  if (kind === "guc") return `${Math.max(5, min - 2)}-${Math.max(7, max - 2)}`;
  return tplItem.reps;
}

// ----- Program kurma -----
// Aynı hareket üst üste 2 antrenmanda değiştirildiyse program artık öyle açılır.
export function getPreferredName(tplItem) {
  const seen = [];
  for (const h of state.spor.history) {
    for (const b of (h.blocks || [])) for (const it of (b.items || [])) {
      if (it.id === tplItem.id && !it.uyarlandi && (it.sets || []).some(isLoggedSet)) seen.push(it.name);
    }
    if (seen.length >= 2) break;
  }
  return seen.length >= 2 && exerciseKey(seen[0]) === exerciseKey(seen[1]) ? seen[0] : tplItem.name;
}

// Set sayısı ve nedeni. Hafif hafta dışında tabandan en fazla 1 oynar.
export function getPlannedSets(tplItem, blockType, blockIdx, name, reps, phase) {
  const base = tplItem.sets;
  const less = (note) => ({ sets: Math.max(2, base - 1), note });
  const lastStrength = state.spor.history.find(h => STRENGTH_TYPES.includes(h.type));
  if (phase?.kind === "hafif") return { sets: 2, note: "" };
  if (!lastStrength) return { sets: base, note: "" };
  const gap = daysSinceISO(lastStrength.date);
  // Tüm vücut planında gün baştan tam sürelidir: ilk haftalarda ve aradan sonra set değil kilo düşer.
  if (!isTum() && gap >= 10) return less(`${gap} gün ara verdin, 1 set az başla`);
  if (!isTum() && phase?.kind === "donus" && phase.week <= 2) return less("Dönüşün ilk 2 haftası, 1 set az");
  const logs = getExerciseLogs(name, 3);
  if (logs.length) {
    const { min } = parseRepRange(logs[0].repsTarget || reps);
    const done = logs[0].sets.map(x => num(x.reps));
    if (done.length >= 3 && done[done.length - 1] < min && done[done.length - 1] <= done[0] * 0.6) {
      return less("Geçen sefer son sette çok düştün, 1 set az");
    }
  }
  const muscle = EXERCISE_MUSCLE[tplItem.id];
  const weekly = (getRecentMuscleSets(6)[muscle] || []).reduce((t, x) => t + x.sets, 0);
  if (weekly >= 16) return less(`Son 7 günde ${muscle} için ${weekly} set yaptın, 1 set az`);
  if (phase?.kind === "hacim" && blockIdx < 2) return { sets: base + 1, note: "Hacim dönemi, 1 set fazla" };
  if (blockType === "single" && logs.length === 3) {
    const top = logs.map(l => Math.max(...l.sets.map(x => num(x.kg))));
    const total = logs.map(l => l.sets.reduce((t, x) => t + num(x.reps), 0));
    if (top[0] > 0 && top.every(k => k === top[0]) && total[0] <= total[2]) {
      return { sets: base + 1, note: `3 antrenmandır ${top[0]} kg'da ilerleme yok, 1 set ekle` };
    }
  }
  return { sets: base, note: "" };
}

export const emptySets = (n) => Array.from({ length: n }, () => ({ kg: "", reps: "", done: false }));

export function buildWorkoutBlocks(type) {
  const phase = getPhase();
  return (WORKOUT_TEMPLATES[type] || []).map((b, bIdx) => ({
    id: b.id, type: b.type, label: b.label || "", rest: b.rest,
    items: b.items.map(it => {
      const name = getPreferredName(it);
      const reps = repsForPhase(it, b.type, phase?.kind);
      const plan = getPlannedSets(it, b.type, bIdx, name, reps, phase);
      const alts = it.alts || [it.name];
      return {
        id: it.id, code: it.code || "", name, repsTarget: reps,
        setsTarget: plan.sets, setsNote: plan.note,
        alts: alts.includes(name) ? [...alts] : [...alts, name],
        sets: emptySets(plan.sets)
      };
    })
  }));
}

// ----- Kg önerileri -----
// Ağrı ya da düşük hazırlık varsa kg artırma önerilmez.
export const isTemkinli = (sess) => !!(sess?.adapt?.pain?.length || sess?.dusuk);

// Antrenman başındaki öneri: son kayda, zorluk işaretine ve döneme göre.
export function getOverloadSuggestion(ex, sore = false) {
  if (isAssisted(ex.name)) return null;
  const last = getExerciseLogs(ex.name)[0];
  if (!last) return null;
  const phase = getPhase();
  const { min, max } = parseRepRange(ex.repsTarget);
  const logged = last.sets.filter(x => num(x.kg) > 0 && num(x.reps) > 0);
  if (!logged.length && isBodyweight(ex.name)) {
    const reps = last.sets.map(x => num(x.reps));
    return !sore && phase?.kind !== "hafif" && reps.length >= 2 && reps.every(r => r >= max) ? { nextKg: 2.5, inc: 2.5, why: "ek ağırlık" } : null;
  }
  if (logged.length < 2) return null;
  const reps = logged.map(x => num(x.reps));
  const topKg = Math.max(...logged.map(x => num(x.kg)));
  const step = kgStep(topKg, ex.name);
  const result = (kg, why) => {
    const nextKg = Math.round(kg * 10) / 10;
    const inc = Math.round((nextKg - topKg) * 10) / 10;
    return inc && nextKg > 0 && !(sore && inc > 0) ? { nextKg, inc, why } : null;
  };
  if (phase?.kind === "hafif") return result(Math.min(topKg - step, Math.round(topKg * 0.9 / step) * step), "hafif hafta");
  // Tüm vücut planında bir haftayı geçen aradan sonra kilo biraz aşağıdan başlar.
  const son = isTum() ? state.spor.history.find(isStrengthEntry) : null;
  if (son && daysSinceISO(son.date) >= 8) return result(Math.min(topKg - step, Math.round(topKg * 0.9 / step) * step), "aradan sonra kolay başla");
  if (last.repsTarget && last.repsTarget !== ex.repsTarget) {
    const best = Math.max(...logged.map(x => calcEpley1RM(x.kg, x.reps, Infinity)));
    return result(Math.floor(best / (1 + (max + 1) / 30) / step) * step, "yeni tekrar aralığı");
  }
  const easy = logged.filter(x => x.his === "kolay").length > logged.length / 2;
  if (reps.every(r => r >= max)) {
    const big = topKg >= 10 && reps.every(r => r >= max + 3) && (phase?.kind !== "donus" || easy);
    return result(topKg + step * (big ? 2 : 1), "hedefi geçtin");
  }
  if (reps.every(r => r < min)) return result(topKg - step, "hedefin altında kaldın");
  return null;
}

// Canlı koç: son işaretlenen sete göre sıradaki setin kg'ı.
export function getLiveAdvice(ex, sore = false) {
  let i = -1;
  ex.sets.forEach((x, idx) => { if (x.done) i = idx; });
  if (i < 0 || i >= ex.sets.length - 1) return null;
  if (ex.sets[i + 1].drop) return { idx: i + 1, kg: null, text: "Sırada drop set: dinlenme, kiloyu düşür, devam." };
  const { kg: rawKg, reps: rawReps, his } = ex.sets[i];
  const kg = num(rawKg), reps = num(rawReps);
  if (!reps) return { idx: i + 1, kg: null, text: "Tekrarı yaz, sıradaki setin kg'ını söyleyeyim." };
  const { min, max } = parseRepRange(ex.repsTarget);
  const unit = kg > 0 ? `${kg} kg` : "aynı ağırlık";
  if (isAssisted(ex.name)) {
    return { idx: i + 1, kg: kg || null, text: reps < min ? `Yardımı biraz artır, ${min} tekrarı hedefle.` : (reps > max ? "Yardımı biraz azalt." : `${unit} ile devam.`) };
  }
  const step = kgStep(kg, ex.name);
  const round = (v) => Math.round(v * 10) / 10;
  if (reps < min) {
    if (!kg) return { idx: i + 1, kg: null, text: "Yorgunluk normal, tekrar düşebilir. Biraz uzun dinlen." };
    const next = round(Math.max(step, reps <= min - 3 ? Math.min(kg - step, Math.floor(kg * 0.9 / step) * step) : kg - step));
    return next < kg ? { idx: i + 1, kg: next, text: `Sıradaki set ${next} kg, hedefin altında kaldın.` } : { idx: i + 1, kg, text: `${unit} ile devam, biraz uzun dinlen.` };
  }
  const phase = getPhase();
  if ((reps > max || (reps === max && his === "kolay")) && his !== "zor" && !sore && phase?.kind !== "hafif") {
    const steps = reps >= max + 3 && his === "kolay" && phase?.kind !== "donus" ? 2 : 1;
    if (!kg && muscleOf(ex) === "karın") return { idx: i + 1, kg: null, text: "Güzel. Aynen devam, yavaş ve kontrollü." };
    const next = round(kg + (kg ? step * steps : 2.5));
    return { idx: i + 1, kg: next, text: kg ? `Sıradaki set ${next} kg, hedefi geçtin.` : `Sıradaki sette ${next} kg ek ağırlık dene.` };
  }
  if (his === "zor") return { idx: i + 1, kg: kg || null, text: `${unit} ile devam, 30-60 sn fazla dinlen.` };
  if (his === "kolay" && reps < max && phase?.kind !== "hafif") return { idx: i + 1, kg: kg || null, text: `${unit} ile devam, ${Math.min(max, reps + 2)} tekrarı hedefle.` };
  return { idx: i + 1, kg: kg || null, text: `${unit} ile devam.` };
}

// ----- Bugüne uyarlama: süre ve ağrı -----
export const PAIN_AREAS = { omuz: "Omuz", dirsek: "Dirsek", bilek: "Bilek", bel: "Bel", diz: "Diz" };
// Diz yalnız bacak hareketi olan planda sorulur.
export const agriAlanlari = (hepsi = isTum()) => Object.fromEntries(Object.entries(PAIN_AREAS).filter(([k]) => hepsi || k !== "diz"));
// Hareket kimliği -> yerine geçecek hareket; null ise o gün çıkarılır.
const PAIN_SWAPS = {
  omuz: {
    incline_press: "Incline Machine Chest Press", flat_press: "Chest Press Machine", shoulder_press: null, pec_deck_a: null,
    lat_pulldown_a: "Neutral-Grip Lat Pulldown", oh_triceps_a: "Triceps Rope Pushdown", pullup_main: "Close-Grip Neutral Lat Pulldown",
    incline_curl: "Seated Alternating DB Curl", incline_machine_c: "Incline Machine Chest Press", low_to_high_fly: null, skullcrusher_c: null
  },
  dirsek: {
    oh_triceps_a: "Triceps Rope Pushdown", incline_curl: "Dumbbell Hammer Curl", ez_curl: "Dumbbell Hammer Curl", skullcrusher_c: null,
    pullup_main: "Close-Grip Neutral Lat Pulldown"
  },
  bilek: {
    flat_press: "Chest Press Machine", incline_curl: "Dumbbell Hammer Curl", ez_curl: "Dumbbell Hammer Curl",
    oh_triceps_a: "Triceps Rope Pushdown", skullcrusher_c: null
  },
  bel: {
    flat_press: "Chest Press Machine", shoulder_press: "Machine Shoulder Press", cable_lat_raise: "Machine Lateral Raise",
    seated_cable_row: "Seated Diverging Row Machine", straight_arm_b: "Pullover Machine", ez_curl: "Machine Preacher Curl",
    face_pull: "Seated Cable Face Pull"
  }
};

export const itemTouched = (it) => (it.sets || []).some(x => x.done || x.kg || x.reps);
const blockTouched = (b) => (b.items || []).some(itemTouched);

export function estimateMinutes(blocks) {
  const sec = blocks.reduce((t, b) => {
    const rounds = Math.max(0, ...b.items.map(it => it.sets.length));
    return t + rounds * (b.items.length * 45 + (Number(b.rest) || 60)) + 60;
  }, 0);
  return Math.round(sec / 60);
}

// Seçimler her değişince baştan uygulanır; başlanmış hareketlere dokunulmaz.
export function applyAdaptation(sess) {
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const { minutes = 0, pain = [] } = sess.adapt || {};
  if (!sess.full) sess.full = clone(sess.blocks);
  const current = new Map(sess.blocks.map(b => [b.id, b]));
  const fullIds = new Set(sess.full.map(b => b.id));
  let blocks = sess.full.map(b => {
    const cur = current.get(b.id);
    return cur && blockTouched(cur) ? cur : clone(b);
  }).concat(sess.blocks.filter(b => !fullIds.has(b.id)));

  const names = new Set(blocks.flatMap(b => b.items.map(it => exerciseKey(it.name))));
  pain.forEach(area => {
    const rules = { ...PAIN_SWAPS[area], ...TUM_AGRI[area] };
    blocks.forEach(b => {
      b.items = b.items.filter(it => {
        if (!(it.id in rules) || itemTouched(it)) return true;
        const to = rules[it.id];
        if (!to || (names.has(exerciseKey(to)) && exerciseKey(to) !== exerciseKey(it.name))) return false;
        names.delete(exerciseKey(it.name));
        names.add(exerciseKey(to));
        it.name = to;
        it.uyarlandi = true;
        it.setsNote = `${PAIN_AREAS[area]} için değiştirildi`;
        if (!it.alts.includes(to)) it.alts.push(to);
        return true;
      });
      if (b.type === "superset" && b.items.length === 1) { b.type = "single"; b.label = ""; b.items[0].code = ""; }
    });
  });
  blocks = blocks.filter(b => b.items.length);

  if (minutes) {
    const dropLast = (test) => {
      for (let i = blocks.length - 1; i >= 0; i--) {
        if (blocks.length > 2 && !blockTouched(blocks[i]) && test(blocks[i])) { blocks.splice(i, 1); return true; }
      }
      return false;
    };
    if (estimateMinutes(blocks) > minutes) dropLast(b => /_fin$/.test(b.id));
    for (let i = blocks.length - 1; i >= 0 && estimateMinutes(blocks) > minutes; i--) {
      if (blockTouched(blocks[i])) continue;
      blocks[i].items.forEach(it => { if (it.sets.length > 2) { it.sets = emptySets(2); it.setsTarget = 2; it.setsNote = "Süreye göre kısaldı"; } });
    }
    while (estimateMinutes(blocks) > minutes && dropLast(() => true));
  }
  sess.blocks = blocks;
}

// ----- Kas haritası -----
export const WEEKLY_SETS = { "göğüs": [10, 18], "sırt": [10, 20], omuz: [8, 18], "arka omuz": [6, 14], biceps: [8, 16], triceps: [8, 16] };

export const haftalikSet = () => (isTum() ? tumSetler() : WEEKLY_SETS);

export function getMuscleMap() {
  const recent = getRecentMuscleSets(6);
  return Object.entries(haftalikSet()).map(([muscle, [min, max]]) => {
    const sets = (recent[muscle] || []).reduce((t, x) => t + x.sets, 0);
    return { muscle, sets, min, max, status: sets < min ? "az" : (sets > max ? "fazla" : "iyi") };
  });
}

// Kg'sız yapılan vücut ağırlığı hareketlerinde en yüksek tekrar.
export function getRepRecords() {
  const out = {};
  state.spor.history.forEach(h => (h.blocks || []).forEach(b => (b.items || []).forEach(it => {
    const best = bestBodyweightReps(it);
    if (best > (out[exerciseKey(it.name)]?.reps || 0)) out[exerciseKey(it.name)] = { name: it.name, reps: best, date: h.date };
  })));
  return out;
}

export function bestBodyweightReps(it) {
  if (!isBodyweight(it.name)) return 0;
  return Math.max(0, ...(it.sets || []).filter(x => !num(x.kg)).map(x => num(x.reps)));
}
