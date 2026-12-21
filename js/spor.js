import { renderEnabizHtml, registerEnabizHooks } from "./enabiz.js?v=8.6.0";
import {
  state, saveLocal, todayISO, getStartOfWeekISO, formatShortDate, escapeHtml, profileDisplayName
} from "./state.js?v=8.6.0";
import { pushPersonalToCloud, getScaleBackgroundRestUrl } from "./firebase.js?v=8.6.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.6.0";
import { showToast, preserveInputsDuring } from "./ui.js?v=8.6.0";
import { logOlay } from "./olaylar.js?v=8.6.0";
import {
  renderBeslenmeHtml, getDayNutrition, setNutritionDateToday,
  getProfileGoal, pregnancyStartDateFromWeeks, getPregnancyInfo, calcProfileNutritionPlan, syncNutritionTargetsFromBodyIfAuto
} from "./beslenme.js?v=8.6.0";

export { getDayNutrition, setNutritionDateToday };

const WORKOUT_META = {
  A: { short: "Üst A • İtiş + Lat", title: "Üst A • Ağır İtiş + Sırt Genişlik (60 dk)", sub: "Göğüs, Ön/Yan Omuz, Triceps & Lat" },
  B: { short: "Üst B • Çekiş + Kol", title: "Üst B • Ağır Çekiş + Arka Omuz & Biceps (60 dk)", sub: "Sırt Genişlik/Kalınlık (Bel Korumalı), Arka Omuz & Biceps" },
  C: { short: "Üst C • 3D Omuz & Kol", title: "Üst C • 3D Omuz, Kol & 2. Uyarım Hibrit (60 dk)", sub: "Göğüs/Sırt 2. Uyarım, Antagonist Kol & Omuz" }
};

function isPregnancySportsMode() {
  try { return !!getProfileGoal()?.pregnant; }
  catch { return (state.config?.profile || "alperen") === "zeynep"; }
}

const PREGNANCY_ROUTINES = [
  {
    id: "bel_sirt",
    icon: "💆‍♀️",
    type: "Esneme",
    title: "Bel & Sırt Rahatlatma",
    durationMin: 10,
    sub: "Omurga yumuşatma, omuz ve bel gerginliğini azaltma",
    steps: [
      { name: "Kedi – Deve Esnetmesi", sec: 60, tip: "Dört ayak üzerinde nefes alırken sırtı hafifçe çukurlaştır, verirken yuvarla." },
      { name: "Göğüs & Omuz Açma", sec: 60, tip: "Dik oturarak elleri arkada birleştirip omuzları geriye nazikçe aç." },
      { name: "Yan Gövde Esnetmesi", sec: 60, tip: "Bağdaşta bir kolu baş üstünden yana uzat; sağ ve sol 30'ar sn." },
      { name: "Dizler Açık Çocuk Pozu", sec: 90, tip: "Karnına rahat alan açmak için dizleri iki yana arala, kolları öne uzat." },
      { name: "Boyun & Omuz Gevşetme", sec: 60, tip: "Yavaş yarım dairelerle boynu rahatlat, omuzları kulaklardan uzaklaştır." }
    ]
  },
  {
    id: "bacak_dolasim",
    icon: "🦵",
    type: "Esneme",
    title: "Bacak & Şişlik Azaltma",
    durationMin: 10,
    sub: "Dolaşımı destekleyen hafif kalça ve bacak esnemeleri",
    steps: [
      { name: "Ayak Bileği Pompalama & Daire", sec: 90, tip: "Oturarak parmak uçlarını kendine çekip it, her iki yöne 15'er daire çiz." },
      { name: "Duvar Destekli Baldır Esnetmesi", sec: 60, tip: "Eller duvarda, arka topuk yerde olacak şekilde her bacak 30 sn." },
      { name: "Oturarak Kelebek (Kalça Açıcı)", sec: 90, tip: "Ayak tabanları birleşik, sırt dik; dizleri zorlamadan nefesle gevşet." },
      { name: "Yan Yatışta Bacak Açma", sec: 60, tip: "Yan yatarak üst bacağı yavaşça kaldırıp indir; sağ ve sol 30'ar sn." },
      { name: "Yüksek Yastıkta Bacak Dinlendirme", sec: 120, tip: "Sırtını yastıkla yarı dik destekleyip ayak bileklerini hafifçe yükselt." }
    ]
  },
  {
    id: "nefes_kegel",
    icon: "🫁",
    type: "Nefes",
    title: "Nefes & Pelvik Taban (Kegel)",
    durationMin: 6,
    sub: "Diyafram nefesi, pelvik taban farkındalığı ve gevşeme",
    steps: [
      { name: "4-6 Diyafram Nefesi", sec: 120, tip: "4 sn burundan kaburgalara nefes al, 6 sn dudaklardan yavaşça ver." },
      { name: "Yavaş Kegel Tutma", sec: 90, tip: "Pelvik tabanı 5 sn nazikçe yukarı topla, 5 sn tamamen serbest bırak (×8)." },
      { name: "Kısa Kegel Nabızları", sec: 60, tip: "1 sn nazikçe topla, 1 sn tamamen gevşet (×10), ardından derin nefes al." },
      { name: "Çene & Omuz Gevşetme Nefesi", sec: 90, tip: "Gözler kapalı; her nefes verişte çeneni, omuzlarını ve ellerini serbest bırak." }
    ]
  }
];

const WORKOUT_TEMPLATES = {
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

let onHomeRefresh = () => {};
let onOpenSettings = () => {};
export function registerSporHooks({ updateHome, openSettings }) {
  if (updateHome) onHomeRefresh = updateHome;
  if (openSettings) onOpenSettings = openSettings;
}

// ================= WEB AUDIO TIMER SOUND =================
let audioCtx = null;

function unlockAudio() {
  try {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    if (!audioCtx) audioCtx = new AudioCtor();
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch {}
}

function playTimerChime() {
  if (state.spor.timerMuted) return;
  try {
    unlockAudio();
    if (!audioCtx) return;
    const notes = [880, 1108.73, 1318.51];
    const now = audioCtx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.22, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.38);
    });
    if (navigator.vibrate) navigator.vibrate([180, 80, 180]);
  } catch {}
}

export function toggleTimerMute() {
  state.spor.timerMuted = !state.spor.timerMuted;
  saveLocal();
  const btn = document.getElementById("timerMuteBtn");
  if (btn) btn.textContent = state.spor.timerMuted ? "🔇" : "🔊";
}

export function openAppleMusic(kind) {
  const url = kind === "volley"
    ? (state.config.appleMusicVolleyball || "").trim()
    : (state.config.appleMusicGym || "").trim();
  if (!url) {
    if (confirm("Apple Music çalma listesi linki henüz eklenmemiş. Ayarlar'dan eklemek ister misin?")) {
      onOpenSettings();
    }
    return;
  }
  window.open(url, "_blank");
}

let currentSporTab = "ozet";
let timerInterval = null;
let timerSeconds = 0;
let timerEndAt = 0;
let altTarget = null;
let selectedAnalyticsEx = "";

function calcEpley1RM(kg, reps) {
  const w = parseFloat(kg) || 0;
  const r = parseFloat(reps) || 0;
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return w;
  return Math.round(w * (1 + r / 30) * 10) / 10;
}

function calcSessionVolume(blocks) {
  let vol = 0;
  (blocks || []).forEach(b => (b.items || []).forEach(it => {
    (it.sets || []).forEach(s => {
      const w = parseFloat(s.kg) || 0;
      const r = parseFloat(s.reps) || 0;
      if (w > 0 && r > 0) vol += w * r;
    });
  }));
  return Math.round(vol);
}

function getAllExerciseRecords(excludeSessionId = null) {
  const records = {};
  const hist = state.spor.history.slice().reverse();
  hist.forEach(h => {
    if (excludeSessionId && h.id === excludeSessionId) return;
    if (!h.blocks) return;
    h.blocks.forEach(b => b.items.forEach(it => {
      let max1RM = 0, maxKg = 0, bestReps = 0;
      (it.sets || []).forEach(s => {
        const w = parseFloat(s.kg) || 0;
        const r = parseFloat(s.reps) || 0;
        const e1 = calcEpley1RM(w, r);
        if (e1 > max1RM) { max1RM = e1; maxKg = w; bestReps = r; }
      });
      if (max1RM > 0) {
        if (!records[it.name]) records[it.name] = { best1RM: 0, bestKg: 0, history: [] };
        if (max1RM > records[it.name].best1RM) records[it.name].best1RM = max1RM;
        if (maxKg > records[it.name].bestKg) records[it.name].bestKg = maxKg;
        records[it.name].history.push({ date: h.date, est1RM: max1RM, kg: maxKg, reps: bestReps });
      }
    }));
  });
  return records;
}

export function getWeeklyStats() {
  const start = getStartOfWeekISO();
  const thisWeek = state.spor.history.filter(h => h.date >= start);
  const counts = { A: 0, B: 0, C: 0, Pilates: 0, Voleybol: 0, Serbest: 0, Yuruyus: 0, Esneme: 0, Nefes: 0 };
  let totalMinutes = 0;
  thisWeek.forEach(h => {
    if (counts[h.type] !== undefined) counts[h.type]++;
    totalMinutes += Number(h.durationMin) || (h.type === "Pilates" ? 30 : h.type === "Yuruyus" ? 30 : h.type === "Esneme" ? 10 : h.type === "Nefes" ? 5 : 40);
  });
  if (isPregnancySportsMode()) {
    const activeDays = new Set(thisWeek.map(h => h.date)).size;
    const goalTotal = 5;
    const doneTotal = Math.min(activeDays, goalTotal);
    return {
      counts,
      targets: { ...state.spor.targets, WeeklyDays: goalTotal },
      gymDone: activeDays,
      gymGoal: goalTotal,
      doneTotal,
      goalTotal,
      activeDays,
      totalMinutes,
      sessionCount: thisWeek.length,
      isPregnancy: true,
      start
    };
  }
  const t = state.spor.targets;
  const gymGoal = Number(t.Gym ?? ((Number(t.A) || 0) + (Number(t.B) || 0))) || 2;
  const gymDone = counts.A + counts.B + counts.C;
  const doneTotal = Math.min(gymDone, gymGoal) + Math.min(counts.Pilates, t.Pilates) + Math.min(counts.Voleybol, t.Voleybol);
  const goalTotal = gymGoal + t.Pilates + t.Voleybol;
  return { counts, targets: { ...t, Gym: gymGoal }, gymDone, gymGoal, doneTotal, goalTotal, totalMinutes, isPregnancy: false, start };
}

function ensureSleepState() {
  if (!state.spor.sleep || typeof state.spor.sleep !== "object") {
    state.spor.sleep = { targetHours: 7.5, lastActiveAt: null, logs: {} };
  }
  if (!state.spor.sleep.logs || typeof state.spor.sleep.logs !== "object") state.spor.sleep.logs = {};
  if (!state.spor.sleep.targetHours) state.spor.sleep.targetHours = 7.5;
  return state.spor.sleep;
}

let lastSleepTouchMs = 0;
export function trackPassiveSleepActivity() {
  const nowMs = Date.now();
  if (nowMs - lastSleepTouchMs < 120000) return; // throttle 2 min
  lastSleepTouchMs = nowMs;

  const sl = ensureSleepState();
  const prevMs = Number(sl.lastActiveAt || 0);
  if (prevMs > 0 && nowMs > prevMs) {
    const gapHrs = (nowMs - prevMs) / 3600000;
    const prevD = new Date(prevMs);
    const nowD = new Date(nowMs);
    const prevHr = prevD.getHours();
    const nowHr = nowD.getHours();
    const crossedNight = (prevD.toDateString() !== nowD.toDateString()) || (prevHr < 5 && nowHr >= 5);
    const plausibleBed = prevHr >= 20 || prevHr <= 4;
    const plausibleWake = nowHr >= 5 && nowHr <= 14;

    if (crossedNight && plausibleBed && plausibleWake && gapHrs >= 3.5 && gapHrs <= 13.5) {
      const key = todayISO();
      const existing = sl.logs[key];
      const estHrs = Math.round(gapHrs * 10) / 10;
      // Keep manual edits untouched; otherwise keep the longest overnight window for today
      if (!existing || (existing.auto && estHrs > (existing.hours || 0))) {
        const fmtHM = (dt) => `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
        sl.logs[key] = {
          hours: estHrs,
          bedTime: fmtHM(prevD),
          wakeTime: fmtHM(nowD),
          auto: true
        };
        pushPersonalToCloud();
      }
    }
  }
  sl.lastActiveAt = nowMs;
  saveLocal();
}

export function getWeeklySleepStats() {
  const sl = ensureSleepState();
  const target = Number(sl.targetHours) || 7.5;
  const now = new Date();
  const days = [];
  let sum = 0, count = 0, debt = 0;
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const entry = sl.logs[iso] || null;
    const dayLbl = d.toLocaleDateString("tr-TR", { weekday: "short" }).slice(0, 2);
    days.push({ iso, dayLbl, entry });
    if (entry && typeof entry.hours === "number") {
      sum += entry.hours;
      count++;
      debt += (target - entry.hours);
    }
  }
  return {
    target,
    days,
    count,
    avgHours: count ? Math.round((sum / count) * 10) / 10 : null,
    debtHours: count ? Math.round(debt * 10) / 10 : 0
  };
}

export function recordSleepFromShortcut({ hoursRaw, minutesRaw, secondsRaw, mode } = {}) {
  const sl = ensureSleepState();
  const today = todayISO();
  const now = Date.now();
  const fmtHM = (dt) => `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;

  if (mode === "bed") {
    sl.bedMarkAt = now;
    saveLocal();
    pushPersonalToCloud();
    return { ok: true, msg: `🌙 Yatış saati kaydedildi (${fmtHM(new Date(now))}). İyi geceler!` };
  }
  if (mode === "wake") {
    const startMs = Number(sl.bedMarkAt || sl.lastActiveAt || 0);
    if (!startMs || now <= startMs) {
      return { ok: false, msg: "Önce gece yatış kaydı bulunamadı." };
    }
    const hrs = Math.round(((now - startMs) / 3600000) * 10) / 10;
    if (hrs < 0.5 || hrs > 16) {
      return { ok: false, msg: `Uyku süresi olağandışı (${hrs} sa) olduğu için kaydedilmedi.` };
    }
    sl.logs[today] = {
      hours: hrs,
      bedTime: fmtHM(new Date(startMs)),
      wakeTime: fmtHM(new Date(now)),
      auto: false,
      source: "Kestirme"
    };
    sl.bedMarkAt = null;
    sl.lastActiveAt = now;
    saveLocal();
    pushPersonalToCloud();
    return { ok: true, msg: `☀️ Günaydın! ${hrs} saat uyku otomatik kaydedildi.` };
  }

  let hrs = null;
  if (hoursRaw != null && String(hoursRaw).trim() !== "") {
    const raw = String(hoursRaw).trim().replace(",", ".");
    if (raw.includes(":")) {
      const [h, m] = raw.split(":").map(Number);
      if (!isNaN(h) && !isNaN(m)) hrs = h + (m / 60);
    } else {
      const n = parseFloat(raw);
      if (!isNaN(n)) hrs = n > 24 ? (n > 1440 ? n / 3600 : n / 60) : n;
    }
  } else if (minutesRaw != null && String(minutesRaw).trim() !== "") {
    const m = parseFloat(String(minutesRaw).replace(",", "."));
    if (!isNaN(m)) hrs = m / 60;
  } else if (secondsRaw != null && String(secondsRaw).trim() !== "") {
    const s = parseFloat(String(secondsRaw).replace(",", "."));
    if (!isNaN(s)) hrs = s / 3600;
  }

  if (hrs == null || hrs < 0.5 || hrs > 16) {
    return { ok: false, msg: "Geçerli bir uyku süresi alınamadı." };
  }
  hrs = Math.round(hrs * 10) / 10;
  sl.logs[today] = {
    ...(sl.logs[today] || {}),
    hours: hrs,
    wakeTime: fmtHM(new Date(now)),
    auto: false,
    source: "Apple Sağlık"
  };
  sl.lastActiveAt = now;
  saveLocal();
  pushPersonalToCloud();
  return { ok: true, msg: `😴 Apple Sağlık uykusu kaydedildi: ${hrs} saat!` };
}

export function adjustSleepForDate(iso) {
  const sl = ensureSleepState();
  const cur = sl.logs[iso]?.hours ?? 7.5;
  const val = prompt(`${iso} tahmini uyku süresi (saat, örn: 7.5):`, String(cur));
  if (val === null) return;
  const num = parseFloat(val.replace(",", "."));
  if (isNaN(num) || num <= 0 || num > 16) return;
  sl.logs[iso] = {
    ...(sl.logs[iso] || {}),
    hours: Math.round(num * 10) / 10,
    auto: false
  };
  saveLocal();
  pushPersonalToCloud();
  refreshBodyUi();
  showToast(`😴 ${iso} uykusu ${num.toFixed(1)} saat olarak güncellendi.`, { type: "success" });
}

export function getWeeklyStreak() {
  const t = state.spor.targets || {};
  const gymGoal = Number(t.Gym ?? ((Number(t.A) || 0) + (Number(t.B) || 0))) || 2;
  const goalTotal = gymGoal + (Number(t.Pilates) || 0) + (Number(t.Voleybol) || 0);
  if (goalTotal <= 0) return { streak: 0, thisWeekMet: false };

  const curStartStr = getStartOfWeekISO();
  const curStart = new Date(curStartStr + "T12:00:00");
  const isoOf = (d) => {
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
  };
  const weekMet = (startDt) => {
    const sIso = isoOf(startDt);
    const endDt = new Date(startDt);
    endDt.setDate(startDt.getDate() + 6);
    const eIso = isoOf(endDt);
    const items = (state.spor.history || []).filter(h => h.date >= sIso && h.date <= eIso);
    let gym = 0, pil = 0, vol = 0;
    items.forEach(h => {
      if (h.type === "A" || h.type === "B" || h.type === "C") gym++;
      else if (h.type === "Pilates") pil++;
      else if (h.type === "Voleybol") vol++;
    });
    const done = Math.min(gym, gymGoal) + Math.min(pil, Number(t.Pilates) || 0) + Math.min(vol, Number(t.Voleybol) || 0);
    return done >= goalTotal;
  };

  const thisWeekMet = weekMet(curStart);
  let streak = thisWeekMet ? 1 : 0;
  for (let w = 1; w <= 52; w++) {
    const prev = new Date(curStart);
    prev.setDate(curStart.getDate() - w * 7);
    if (weekMet(prev)) streak++;
    else break;
  }
  return { streak, thisWeekMet };
}

export function closeWorkoutSummaryModal() {
  document.getElementById("workoutSummaryModal")?.classList.add("hidden");
}

// Program hareketlerinin çalıştırdığı ana kas grubu. Alternatif hareketler aynı kimliği taşıdığı için aynı gruba düşer.
const EXERCISE_MUSCLE = {
  incline_press: "göğüs", flat_press: "göğüs", pec_deck_a: "göğüs", incline_machine_c: "göğüs", low_to_high_fly: "göğüs",
  lat_pulldown_a: "sırt", pullup_main: "sırt", seated_cable_row: "sırt", single_arm_cable_row: "sırt", straight_arm_b: "sırt", vbar_pulldown_c: "sırt",
  shoulder_press: "omuz", cable_lat_raise: "omuz", db_lat_raise: "omuz",
  reverse_pec_deck: "arka omuz", face_pull: "arka omuz",
  incline_curl: "biceps", rope_hammer_curl: "biceps", ez_curl: "biceps",
  oh_triceps_a: "triceps", triceps_pushdown: "triceps", skullcrusher_c: "triceps"
};
const STRENGTH_ORDER = ["A", "B", "C"];

function daysSinceISO(iso) {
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
function getRecentMuscleSets(days) {
  const out = {};
  const push = (m, d, sets) => { if (sets > 0) (out[m] = out[m] || []).push({ days: d, sets }); };
  state.spor.history.forEach(h => {
    const d = daysSinceISO(h.date);
    if (d < 0 || d > days) return;
    if (Array.isArray(h.blocks) && h.blocks.length) {
      h.blocks.forEach(b => (b.items || []).forEach(it => {
        const m = EXERCISE_MUSCLE[it.id];
        if (m) push(m, d, (it.sets || []).filter(isLoggedSet).length);
      }));
    } else if (WORKOUT_TEMPLATES[h.type]) {
      Object.entries(templateMuscleSets(h.type)).forEach(([m, n]) => push(m, d, n));
    }
  });
  return out;
}

// Sıradaki antrenman: en uzun süredir yapılmayan ve kasları en dinlenmiş program.
// Yorgunluk aynı gün 1, dün 0.6, 2 gün önce 0.25, 3+ gün 0 sayılır (6 set = tam yük).
export function getStrengthAdvice() {
  const last = state.spor.history.find(h => STRENGTH_ORDER.includes(h.type));
  if (!last) return { type: "A", rest: false, reason: "İlk antrenmanın, programın başından başla." };
  const cyclic = STRENGTH_ORDER[(STRENGTH_ORDER.indexOf(last.type) + 1) % 3];
  const recent = getRecentMuscleSets(2);
  const decay = [1, 0.6, 0.25];
  const fatigue = {};
  Object.entries(recent).forEach(([m, arr]) => {
    fatigue[m] = Math.min(1, arr.reduce((t, x) => t + (x.sets / 6) * (decay[x.days] || 0), 0));
  });
  const scored = STRENGTH_ORDER.map(type => {
    const plan = templateMuscleSets(type);
    const total = Object.values(plan).reduce((a, b) => a + b, 0);
    const conflict = Object.entries(plan).reduce((t, [m, n]) => t + n * (fatigue[m] || 0), 0) / total;
    const prev = state.spor.history.find(h => h.type === type);
    const days = prev ? daysSinceISO(prev.date) : null;
    const stale = days === null ? 1 : Math.min(Math.max(days, 0), 10) / 10;
    return { type, days, conflict, score: stale - 2 * conflict + (type === cyclic ? 0.05 : 0) };
  }).sort((a, b) => b.score - a.score);
  const best = scored[0];
  const tired = Object.entries(fatigue).filter(([, f]) => f >= 0.5).map(([m]) => m);
  const ago = best.days === null ? "Bu programı henüz yapmadın" : (best.days === 0 ? "Bugün yaptın" : `En son ${best.days} gün önce yaptın`);
  if (best.conflict > 0.45) {
    return { type: best.type, rest: true, reason: `${tired.join(", ")} henüz toparlanmadı. Bugün dinlenme veya pilates daha iyi olur.` };
  }
  return { type: best.type, rest: false, reason: tired.length ? `${ago}. Yorgun bölgeler (${tired.join(", ")}) hesaba katıldı.` : `${ago}, kasların dinlenmiş.` };
}

export function getNextRecommendedStrength() {
  return getStrengthAdvice().type;
}

// Set sayısını programdaki tabana göre en fazla 1 oynatır ve nedenini döndürür.
function getPlannedSets(tplItem, blockType) {
  const base = tplItem.sets;
  const lastStrength = state.spor.history.find(h => STRENGTH_ORDER.includes(h.type));
  if (!lastStrength) return { sets: base, note: "" };
  const gap = daysSinceISO(lastStrength.date);
  if (gap >= 10) return { sets: Math.max(2, base - 1), note: `${gap} gün ara verdin, 1 set az başla` };
  const logs = getExerciseLogs(tplItem.name, 3);
  const { min } = parseRepRange(tplItem.reps);
  if (logs.length) {
    const reps = logs[0].sets.map(x => parseFloat(x.reps) || 0);
    if (reps.length >= 3 && reps[reps.length - 1] < min && reps[reps.length - 1] <= reps[0] * 0.6) {
      return { sets: Math.max(2, base - 1), note: "Geçen sefer son sette çok düştün, 1 set az" };
    }
  }
  const muscle = EXERCISE_MUSCLE[tplItem.id];
  const weekly = (getRecentMuscleSets(6)[muscle] || []).reduce((t, x) => t + x.sets, 0);
  if (weekly >= 16) return { sets: Math.max(2, base - 1), note: `Son 7 günde ${muscle} için ${weekly} set yaptın, 1 set az` };
  if (blockType === "single" && logs.length === 3) {
    const top = logs.map(l => Math.max(...l.sets.map(x => parseFloat(x.kg) || 0)));
    const total = logs.map(l => l.sets.reduce((t, x) => t + (parseFloat(x.reps) || 0), 0));
    if (top[0] > 0 && top.every(k => k === top[0]) && total[0] <= total[2]) {
      return { sets: base + 1, note: `3 antrenmandır ${top[0]} kg'da ilerleme yok, 1 set ekle` };
    }
  }
  return { sets: base, note: "" };
}

function parseRepRange(target) {
  const m = String(target || "").match(/(\d+)\s*[-–]\s*(\d+)/);
  const single = parseInt(target, 10) || 10;
  return m ? { min: Number(m[1]), max: Number(m[2]) } : { min: single, max: single };
}

// Hareketler ada göre eşleşir: "Değiştir" ile seçilen alternatif farklı bir harekettir, kg'ları karışmamalı.
function exerciseKey(name) {
  return String(name || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
}

// Hareketin en yeni kayıtları; sadece kg veya tekrar girilmiş setler.
function getExerciseLogs(name, max = 1) {
  const key = exerciseKey(name);
  const out = [];
  for (const h of state.spor.history) {
    for (const b of (h.blocks || [])) {
      for (const it of (b.items || [])) {
        if (exerciseKey(it.name) !== key) continue;
        const sets = (it.sets || []).filter(x => x.kg || x.reps);
        if (sets.length) out.push({ date: h.date, sets });
        if (out.length >= max) return out;
      }
    }
  }
  return out;
}

// Son kayda göre kg önerisi: tüm setler hedefin üstündeyse artır, hepsi altındaysa azalt.
function getOverloadSuggestion(ex) {
  const { min, max } = parseRepRange(ex.repsTarget);
  const last = getExerciseLogs(ex.name)[0];
  const logged = (last?.sets || []).filter(x => (parseFloat(x.kg) || 0) > 0 && (parseFloat(x.reps) || 0) > 0);
  if (logged.length < 2) return null;
  const reps = logged.map(x => parseFloat(x.reps));
  const topKg = Math.max(...logged.map(x => parseFloat(x.kg)));
  const step = topKg >= 25 ? 2.5 : (topKg >= 10 ? 2 : 1);
  let inc = 0;
  if (reps.every(r => r >= max)) inc = topKg >= 10 && reps.every(r => r >= max + 3) ? step * 2 : step;
  else if (reps.every(r => r < min)) inc = -step;
  const nextKg = Math.round((topKg + inc) * 10) / 10;
  return inc && nextKg > 0 ? { nextKg, inc } : null;
}

export function applyOverloadWeight(bIdx, iIdx, nextKg) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const ex = sess.blocks[bIdx]?.items[iIdx];
  if (!ex) return;
  ex.sets.forEach(s => { if (!s.kg) s.kg = String(nextKg); });
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
  showToast(`${ex.name}: ${nextKg} kg setlere dolduruldu!`, { type: "success" });
}

function readProfileGoalFromModal() {
  const cur = getProfileGoal();
  const pregnant = !!document.getElementById("tPregnant")?.checked;
  let goalType = document.getElementById("tGoalType")?.value || cur.goalType;
  if (pregnant) goalType = "pregnancy";
  else if (goalType === "pregnancy") goalType = "maintain";
  const weeksVal = Number(document.getElementById("tPregWeeks")?.value);
  const prevPreg = getPregnancyInfo(cur);
  const pregnancyStartDate = pregnant
    ? (weeksVal && weeksVal !== prevPreg.weeks ? pregnancyStartDateFromWeeks(weeksVal) : (cur.pregnancyStartDate || pregnancyStartDateFromWeeks(weeksVal || 21)))
    : cur.pregnancyStartDate;
  const targetW = parseFloat(document.getElementById("tTargetWeight")?.value);
  const prePregKg = parseFloat(document.getElementById("tPrePregKg")?.value);
  return {
    ...cur,
    goalType,
    pregnant,
    activityLevel: document.getElementById("tActivityLevel")?.value || cur.activityLevel,
    targetWeightKg: !pregnant && !Number.isNaN(targetW) && targetW >= 35 && targetW <= 200 ? targetW : null,
    heightCm: Number(document.getElementById("tHeightCm")?.value) || cur.heightCm,
    age: Number(document.getElementById("tAge")?.value) || cur.age,
    pregnancyStartDate,
    prePregnancyKg: !Number.isNaN(prePregKg) && prePregKg >= 35 && prePregKg <= 200 ? prePregKg : null,
    autoUpdateOnWeight: !!document.getElementById("tAutoWeight")?.checked
  };
}

export function onTargetProfileFormChange() {
  const goalSel = document.getElementById("tGoalType");
  const pregChk = document.getElementById("tPregnant");
  if (goalSel && pregChk) {
    if (document.activeElement === goalSel && goalSel.value === "pregnancy") {
      pregChk.checked = true;
    } else if (document.activeElement === pregChk && pregChk.checked) {
      goalSel.value = "pregnancy";
    } else if (document.activeElement === pregChk && !pregChk.checked && goalSel.value === "pregnancy") {
      goalSel.value = "maintain";
    } else if (document.activeElement === goalSel && goalSel.value !== "pregnancy") {
      pregChk.checked = false;
    }
  }
  const pg = readProfileGoalFromModal();
  const pregBox = document.getElementById("tPregnancyFields");
  if (pregBox) pregBox.classList.toggle("hidden", !pg.pregnant);
  const twWrap = document.getElementById("tTargetWeightWrap");
  if (twWrap) twWrap.style.opacity = pg.pregnant ? "0.45" : "1";

  const plan = calcProfileNutritionPlan(null, pg);
  const pregHint = document.getElementById("tPregInfoHint");
  if (pregHint && pg.pregnant) {
    pregHint.innerHTML = `${plan.pregInfo.label} • Gebelikte kalori açığı kapatılır. 1. Trimester +0, 2. Trimester +340, 3. Trimester +450 kcal eklenir ve her hafta otomatik ilerler.`;
  }
  const preview = document.getElementById("tAutoCalcPreview");
  if (preview) {
    preview.innerHTML = `<b>Tahmini Plan (${plan.method}${plan.hasRealWeight ? ` • ${plan.kg} kg` : " • tahmini kilo"}):</b><br>`
      + `BMR ${plan.bmr} • TDEE ${plan.tdee} → <b>${plan.kcal} kcal</b> • ${plan.protein}g P • ${plan.carbs}g K • ${plan.fat}g Y • ${(plan.waterMl / 1000).toFixed(1)}L Su`
      + (plan.etaText ? `<br><span style="color:#6ee7b7;">${plan.etaText}</span>` : "");
  }
}

export function autoCalcTargetsFromProfile() {
  const pg = readProfileGoalFromModal();
  const plan = calcProfileNutritionPlan(null, pg);
  document.getElementById("tNutKcal").value = plan.kcal;
  document.getElementById("tNutProt").value = plan.protein;
  document.getElementById("tNutCarb").value = plan.carbs;
  document.getElementById("tNutFat").value = plan.fat;
  document.getElementById("tNutWater").value = plan.waterMl;
  showToast(`⚡ ${plan.kcal} kcal (${plan.protein}g P • ${plan.carbs}g K • ${plan.fat}g Y) dolduruldu — Kaydet'e bas.`, { type: "success" });
}

export function setTargetsModalTab(tab = "body") {
  const isBody = tab !== "spor";
  document.getElementById("tTabBody")?.classList.toggle("active", isBody);
  document.getElementById("tTabSpor")?.classList.toggle("active", !isBody);
  document.getElementById("tPanelBody")?.classList.toggle("hidden", !isBody);
  document.getElementById("tPanelSpor")?.classList.toggle("hidden", isBody);
}

export function openTargetsModal(initialTab = "body") {
  const q = state.spor.targets;
  const n = state.spor.nutrition.targets;
  const pg = getProfileGoal();
  const preg = getPregnancyInfo(pg);
  const profileName = (state.config?.profile || "alperen") === "zeynep" ? "Zeynep" : "Alperen";
  const sub = document.getElementById("tProfileSubtitle");
  if (sub) sub.textContent = `👤 Aktif Profil: ${profileName} (Sadece bu profile kaydedilir)`;

  const gymGoal = Number(q.Gym ?? ((Number(q.A) || 0) + (Number(q.B) || 0))) || 2;
  document.getElementById("tQuotaGym").value = gymGoal;
  document.getElementById("tQuotaPilates").value = q.Pilates;
  document.getElementById("tQuotaVolley").value = q.Voleybol;
  document.getElementById("tNutKcal").value = n.kcal;
  document.getElementById("tNutProt").value = n.protein;
  document.getElementById("tNutCarb").value = n.carbs;
  document.getElementById("tNutFat").value = n.fat;
  document.getElementById("tNutWater").value = n.waterMl;

  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v ?? ""; };
  setVal("tGoalType", pg.pregnant ? "pregnancy" : pg.goalType);
  setVal("tActivityLevel", pg.activityLevel);
  setVal("tTargetWeight", pg.targetWeightKg ?? "");
  setVal("tHeightCm", pg.heightCm);
  setVal("tAge", pg.age);
  setVal("tPregWeeks", preg.active ? preg.weeks : 21);
  setVal("tPrePregKg", pg.prePregnancyKg ?? "");
  const pregChk = document.getElementById("tPregnant");
  if (pregChk) pregChk.checked = !!pg.pregnant;
  const autoChk = document.getElementById("tAutoWeight");
  if (autoChk) autoChk.checked = !!pg.autoUpdateOnWeight;

  onTargetProfileFormChange();
  setTargetsModalTab(initialTab);
  document.getElementById("targetsModal").classList.remove("hidden");
}

export function closeTargetsModal() {
  document.getElementById("targetsModal").classList.add("hidden");
}

export function saveTargetsModal() {
  const gymVal = Math.max(0, Number(document.getElementById("tQuotaGym").value) || 0);
  state.spor.targets = {
    Gym: gymVal,
    A: 1,
    B: 1,
    C: gymVal >= 3 ? 1 : 0,
    Pilates: Math.max(0, Number(document.getElementById("tQuotaPilates").value) || 0),
    Voleybol: Math.max(0, Number(document.getElementById("tQuotaVolley").value) || 0)
  };
  state.spor.profileGoal = readProfileGoalFromModal();
  state.spor.nutrition.targets = {
    kcal: Math.max(1200, Number(document.getElementById("tNutKcal").value) || 2300),
    protein: Math.max(40, Number(document.getElementById("tNutProt").value) || 160),
    carbs: Math.max(20, Number(document.getElementById("tNutCarb").value) || 230),
    fat: Math.max(20, Number(document.getElementById("tNutFat").value) || 70),
    waterMl: Math.max(1000, Number(document.getElementById("tNutWater").value) || 3000)
  };
  saveLocal();
  pushPersonalToCloud(true);
  closeTargetsModal();
  onHomeRefresh();
  renderSpor();
  showToast("✅ Profil hedefleri & günlük kalori limiti kaydedildi.", { type: "success" });
}

export function addMeasurement() {
  const shoulder = parseFloat(document.getElementById("measShoulder").value) || 0;
  const chest = parseFloat(document.getElementById("measChest").value) || 0;
  const arm = parseFloat(document.getElementById("measArm").value) || 0;
  const waist = parseFloat(document.getElementById("measWaist").value) || 0;
  if (!shoulder && !chest && !arm && !waist) return;
  ["measShoulder", "measChest", "measArm", "measWaist"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  state.spor.measurements.unshift({ id: Date.now(), date: todayISO(), shoulder, chest, arm, waist });
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

export function deleteMeasurement(id) {
  state.spor.measurements = state.spor.measurements.filter(m => m.id !== id);
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

export function selectAnalyticsExercise(name) {
  selectedAnalyticsEx = name;
  renderSpor();
}

let analitikSubTab = "spor"; // "spor" | "vucut" | "korelasyon" | "enabiz"
let corrRangeDays = 30;
let corrAiBusy = false;
let corrAiText = "";
let corrAiRange = 30;
let bodyChartMetric = "kg"; // "kg" | "fatPct" | "lbmKg" | "muscleKg" | "waterPct"
let bodyChartOverlay = "none"; // "none" | "fatPct" | "lbmKg"
let bodyChartRangeDays = 30; // 7 | 30 | 90 | 0 (all)
let bodyShowRollingAvg = true;
let bodyMorningOnly = false;
let bodyDayAggMode = "first"; // "first" | "avg" | "last"
let bodyManualOpen = false;
let bodyScanBusy = false;
let bodyMacroGoal = "cut"; // "cut" | "maintain" | "bulk"
let bodyBriefingBusy = false;
let bodyBriefingText = "";

export function setAnalitikSubTab(sub) {
  analitikSubTab = (sub === "enabiz" || sub === "korelasyon" || sub === "vucut") ? sub : "spor";
  renderSpor();
}

export function setBodyChartMetric(m) {
  bodyChartMetric = ["kg", "fatPct", "lbmKg", "muscleKg", "waterPct"].includes(m) ? m : "kg";
  if (bodyChartMetric !== "kg") bodyChartOverlay = "none";
  refreshBodyUi();
}

export function setBodyChartOverlay(ov) {
  bodyChartOverlay = ["none", "fatPct", "lbmKg"].includes(ov) ? ov : "none";
  if (bodyChartOverlay !== "none") bodyChartMetric = "kg";
  refreshBodyUi();
}

export function setBodyChartRange(days) {
  const n = Number(days);
  bodyChartRangeDays = [7, 30, 90, 0].includes(n) ? n : 30;
  refreshBodyUi();
}

export function toggleBodyRollingAvg() {
  bodyShowRollingAvg = !bodyShowRollingAvg;
  refreshBodyUi();
}

export function toggleBodyMorningOnly() {
  bodyMorningOnly = !bodyMorningOnly;
  refreshBodyUi();
}

export function setBodyDayAggMode(mode) {
  bodyDayAggMode = ["first", "avg", "last"].includes(mode) ? mode : "first";
  refreshBodyUi();
}

export function toggleBodyManualForm() {
  bodyManualOpen = !bodyManualOpen;
  refreshBodyUi();
}

export function setBodyMacroGoal(g) {
  bodyMacroGoal = ["cut", "maintain", "bulk"].includes(g) ? g : "cut";
  refreshBodyUi();
}

function sanitizeBodyEntryUnits(x) {
  if (!x || typeof x !== "object") return false;
  let fixed = false;
  if (typeof x.kg === "number" && x.kg > 500) {
    x.kg = Math.round((x.kg / 1000) * 10) / 10;
    fixed = true;
  }
  if (typeof x.lbmKg === "number" && x.lbmKg > 500) {
    x.lbmKg = Math.round((x.lbmKg / 1000) * 10) / 10;
    fixed = true;
  }
  if (typeof x.lbmKg === "number" && typeof x.kg === "number" && x.lbmKg > x.kg * 1.05) {
    x.lbmKg = x.fatPct != null ? Math.round(x.kg * (1 - x.fatPct / 100) * 10) / 10 : null;
    fixed = true;
  }
  if (typeof x.muscleKg === "number" && x.muscleKg > 500) {
    x.muscleKg = x.lbmKg != null ? Math.round(x.lbmKg * 0.945 * 10) / 10 : Math.round((x.muscleKg / 1000) * 10) / 10;
    fixed = true;
  }
  if (typeof x.boneKg === "number" && x.boneKg > 50) {
    x.boneKg = x.lbmKg != null ? Math.round(x.lbmKg * 0.055 * 10) / 10 : null;
    fixed = true;
  }
  if (typeof x.bmr === "number" && x.bmr > 8000) {
    x.bmr = x.lbmKg != null ? Math.round(370 + 21.6 * x.lbmKg) : null;
    fixed = true;
  }
  return fixed;
}

function ensureBodyLogs() {
  if (!Array.isArray(state.spor.bodyLogs)) state.spor.bodyLogs = [];
  let repaired = false;
  for (const x of state.spor.bodyLogs) {
    if (sanitizeBodyEntryUnits(x)) repaired = true;
  }
  if (repaired) {
    try { saveLocal(); } catch {}
  }
  return state.spor.bodyLogs;
}

function parseNumLoose(v) {
  if (v === null || v === undefined || v === "") return null;
  const cleaned = String(v).replace(",", ".").replace(/[^0-9.]/g, "");
  if (!cleaned) return null;
  const n = parseFloat(cleaned);
  return isNaN(n) ? null : n;
}

export function recordBodyComposition(raw = {}) {
  const logs = ensureBodyLogs();
  const date = raw.date || todayISO();
  let kg = parseNumLoose(raw.kg ?? raw.weight);
  if (kg !== null && kg > 500) kg = Math.round((kg / 1000) * 10) / 10; // Apple Health gram -> kg
  if (!kg || kg < 25 || kg > 250) {
    return { ok: false, msg: "⚠️ Geçerli bir kilo değeri bulunamadı (örn: 78.4)" };
  }
  let fatPct = parseNumLoose(raw.fatPct ?? raw.fat);
  // Apple Health Body Fat Percentage is often passed as a 0..1 ratio (e.g. 0.185 -> 18.5%)
  if (fatPct !== null && fatPct > 0 && fatPct < 1) fatPct = Math.round(fatPct * 1000) / 10;
  if (fatPct !== null && (fatPct < 3 || fatPct > 65)) fatPct = null;

  let lbmKg = parseNumLoose(raw.lbmKg ?? raw.lbm);
  if (lbmKg !== null && lbmKg > 500) lbmKg = Math.round((lbmKg / 1000) * 10) / 10; // Apple Health gram -> kg (e.g. 52800g -> 52.8kg)
  if (lbmKg !== null && (lbmKg < 15 || lbmKg > kg * 1.05)) lbmKg = null;
  let muscleKg = parseNumLoose(raw.muscleKg ?? raw.muscle);
  if (muscleKg !== null && muscleKg > 500) muscleKg = Math.round((muscleKg / 1000) * 10) / 10;
  let waterPct = parseNumLoose(raw.waterPct ?? raw.water);
  if (waterPct !== null && waterPct > 0 && waterPct < 1) waterPct = Math.round(waterPct * 1000) / 10;
  let boneKg = parseNumLoose(raw.boneKg ?? raw.bone);
  let visceral = parseNumLoose(raw.visceral);
  let bmr = parseNumLoose(raw.bmr);
  let waistCm = parseNumLoose(raw.waistCm ?? raw.waist);
  if (waistCm !== null && (waistCm < 40 || waistCm > 200)) waistCm = null;
  let score = parseNumLoose(raw.score);
  const timeStr = typeof raw.time === "string" && /^\d{2}:\d{2}$/.test(raw.time.trim()) ? raw.time.trim() : null;
  const isMorning = timeStr ? (timeStr >= "05:00" && timeStr <= "10:30") : (raw.isMorning === true ? true : null);
  const readings = Array.isArray(raw.readings) && raw.readings.length ? raw.readings : null;

  // Derive missing Mi Scale 2 BIA metrics automatically when Apple Health sends kg + fat (+ lbm)
  const derived = [];
  if (lbmKg === null && fatPct !== null) {
    lbmKg = Math.round(kg * (1 - fatPct / 100) * 10) / 10;
  } else if (fatPct === null && lbmKg !== null && lbmKg < kg) {
    fatPct = Math.round(((kg - lbmKg) / kg) * 1000) / 10;
  }
  if (muscleKg === null && lbmKg !== null) {
    muscleKg = Math.round(lbmKg * 0.945 * 10) / 10;
    derived.push("muscle");
  }
  if (boneKg === null && lbmKg !== null) {
    boneKg = Math.round(lbmKg * 0.055 * 10) / 10;
    derived.push("bone");
  }
  if (waterPct === null && fatPct !== null) {
    waterPct = Math.round((100 - fatPct) * 0.725 * 10) / 10;
    derived.push("water");
  }
  if (bmr === null && lbmKg !== null) {
    bmr = Math.round(370 + 21.6 * lbmKg); // Katch-McArdle
    derived.push("bmr");
  }

  const entry = {
    date,
    kg: Math.round(kg * 10) / 10,
    fatPct: fatPct !== null ? Math.round(fatPct * 10) / 10 : null,
    lbmKg: lbmKg !== null ? Math.round(lbmKg * 10) / 10 : null,
    muscleKg: muscleKg !== null ? Math.round(muscleKg * 10) / 10 : null,
    waterPct: waterPct !== null ? Math.round(waterPct * 10) / 10 : null,
    boneKg: boneKg !== null ? Math.round(boneKg * 10) / 10 : null,
    visceral: visceral !== null ? Math.round(visceral * 10) / 10 : null,
    waistCm: waistCm !== null ? Math.round(waistCm * 10) / 10 : null,
    bmr: bmr !== null ? Math.round(bmr) : null,
    score: score !== null ? Math.round(score) : null,
    time: timeStr,
    isMorning,
    ...(readings ? { readings } : {}),
    source: raw.source || "Zepp",
    derivedCount: derived.length,
    updatedAt: Date.now()
  };

  const idx = logs.findIndex(x => x.date === date);
  if (idx > -1) {
    const prevRec = logs[idx];
    logs[idx] = {
      ...prevRec,
      ...entry,
      visceral: entry.visceral !== null ? entry.visceral : (prevRec.visceral ?? null),
      waistCm: entry.waistCm !== null ? entry.waistCm : (prevRec.waistCm ?? null),
      time: entry.time || prevRec.time || null,
      isMorning: entry.isMorning !== null ? entry.isMorning : (prevRec.isMorning ?? null),
      readings: entry.readings || prevRec.readings || null
    };
  }
  else logs.push(entry);
  logs.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  // Keep state.spor.weights synchronized for Korelasyon & Kilo Takibi
  if (!Array.isArray(state.spor.weights)) state.spor.weights = [];
  const wIdx = state.spor.weights.findIndex(w => w.date === date);
  if (wIdx > -1) state.spor.weights[wIdx].kg = entry.kg;
  else state.spor.weights.push({ date, kg: entry.kg });
  state.spor.weights.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const synced = syncNutritionTargetsFromBodyIfAuto(entry);
  saveLocal();
  pushPersonalToCloud(true);
  const bits = [`${entry.kg} kg`];
  if (entry.fatPct !== null) bits.push(`%${entry.fatPct} yağ`);
  if (entry.muscleKg !== null) bits.push(`${entry.muscleKg} kg kas`);
  if (synced?.plan?.kcal) bits.push(`🎯 ${synced.plan.kcal} kcal`);
  return { ok: true, entry, msg: `⚖️ ${bits.join(" • ")} kaydedildi!` };
}

const MONTH_NAME_MAP = {
  jan: 1, january: 1, oca: 1, ocak: 1,
  feb: 2, february: 2, sub: 2, subat: 2,
  mar: 3, march: 3, mart: 3,
  apr: 4, april: 4, nis: 4, nisan: 4,
  may: 5, mayis: 5,
  jun: 6, june: 6, haz: 6, haziran: 6,
  jul: 7, july: 7, tem: 7, temmuz: 7,
  aug: 8, august: 8, agu: 8, agustos: 8,
  sep: 9, sept: 9, september: 9, eyl: 9, eylul: 9,
  oct: 10, october: 10, eki: 10, ekim: 10,
  nov: 11, november: 11, kas: 11, kasim: 11,
  dec: 12, december: 12, ara: 12, aralik: 12
};

function foldTrMonth(s) {
  return String(s || "").toLowerCase()
    .replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u")
    .replace(/ö/g, "o").replace(/ç/g, "c").replace(/ı/g, "i").replace(/İ/g, "i");
}

function normalizeBodyDate(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  // 1. YYYY-MM-DD / YYYY.MM.DD / YYYY/MM/DD (with optional time)
  const iso = s.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  }
  // 2. DD.MM.YYYY / DD/MM/YYYY / DD-MM-YYYY
  const dmy = s.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  }
  // 3. Turkish / English named months: "19 Ara 2026", "19 Dec 2026 at 13:12", "Dec 19, 2026 at 1:12 PM"
  const folded = foldTrMonth(s).replace(/\bat\b/g, " ").replace(/,/g, " ").replace(/\s+/g, " ").trim();
  const dMonY = folded.match(/(\d{1,2})\s+([a-z]{3,10})\.?\s+(\d{4})/);
  if (dMonY && MONTH_NAME_MAP[dMonY[2]]) {
    return `${dMonY[3]}-${String(MONTH_NAME_MAP[dMonY[2]]).padStart(2, "0")}-${dMonY[1].padStart(2, "0")}`;
  }
  const monDY = folded.match(/([a-z]{3,10})\.?\s+(\d{1,2})\s+(\d{4})/);
  if (monDY && MONTH_NAME_MAP[monDY[1]]) {
    return `${monDY[3]}-${String(MONTH_NAME_MAP[monDY[1]]).padStart(2, "0")}-${monDY[2].padStart(2, "0")}`;
  }
  // 4. Fallback native Date parser (after stripping iOS "at")
  const cleaned = s.replace(/\bat\b/gi, " ");
  const parsed = new Date(cleaned);
  if (!isNaN(parsed.getTime()) && parsed.getFullYear() >= 2020 && parsed.getFullYear() <= 2040) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return null;
}

function extractBodyTime(raw) {
  const s = String(raw || "").trim();
  const m = s.match(/(?:T|\s|at\s+)(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i);
  if (!m) return null;
  let hh = parseInt(m[1], 10);
  const mm = m[2];
  const ap = (m[3] || "").toUpperCase();
  if (ap === "PM" && hh < 12) hh += 12;
  if (ap === "AM" && hh === 12) hh = 0;
  if (hh < 0 || hh > 23) return null;
  return `${String(hh).padStart(2, "0")}:${mm}`;
}

function parseMetricSeriesDetailed(seriesStr) {
  const byDate = {};
  if (!seriesStr) return byDate;
  const rows = String(seriesStr).split(/[;\r\n]+/).map(r => r.trim()).filter(Boolean);
  for (const row of rows) {
    let dt = null;
    let tm = null;
    let val = null;
    if (row.includes("|")) {
      const parts = row.split("|").map(x => x.trim());
      dt = normalizeBodyDate(parts[0]);
      tm = extractBodyTime(parts[0]);
      val = parseNumLoose(parts[1]);
      if (!dt && parts.length >= 2) {
        dt = normalizeBodyDate(parts[1]);
        tm = extractBodyTime(parts[1]);
        val = parseNumLoose(parts[0]);
      }
    } else if (row.includes("=")) {
      const parts = row.split("=").map(x => x.trim());
      dt = normalizeBodyDate(parts[0]);
      tm = extractBodyTime(parts[0]);
      val = parseNumLoose(parts[1]);
    } else {
      const isoSplit = row.match(/^(\d{4}[-./]\d{1,2}[-./]\d{1,2}|\d{1,2}[./-]\d{1,2}[./-]\d{4})\s*[,\s]+([0-9]+(?:[.,][0-9]+)?)/);
      if (isoSplit) {
        dt = normalizeBodyDate(isoSplit[1]);
        val = parseNumLoose(isoSplit[2]);
      } else if (/^[0-9]+(?:[.,][0-9]+)?\s*(?:kg|%)?$/i.test(row)) {
        dt = todayISO();
        val = parseNumLoose(row);
      }
    }
    if (dt && val !== null) {
      if (!byDate[dt]) byDate[dt] = { vals: [], times: [] };
      byDate[dt].vals.push(Math.round(val * 10) / 10);
      if (tm) byDate[dt].times.push(tm);
    }
  }
  return byDate;
}

export function recordBodyCompositionBatch({ batch = "", w = "", f = "", l = "", source = "Apple Sağlık" } = {}) {
  const byDate = {};
  const ensureDay = (dt) => {
    if (!byDate[dt]) byDate[dt] = { date: dt, source };
    return byDate[dt];
  };

  // Format A: &batch=YYYY-MM-DD|kg|fat|lbm;...
  if (batch) {
    const rows = String(batch).split(/[;\r\n]+/).map(r => r.trim()).filter(Boolean);
    for (const row of rows) {
      const cols = row.includes("|") ? row.split("|") : row.split(",");
      if (cols.length < 2) continue;
      const dt = normalizeBodyDate(cols[0]);
      if (!dt) continue;
      const d = ensureDay(dt);
      if (cols[1] !== undefined && cols[1].trim() !== "") d.kg = cols[1].trim();
      if (cols[2] !== undefined && cols[2].trim() !== "") d.fat = cols[2].trim();
      if (cols[3] !== undefined && cols[3].trim() !== "") d.lbm = cols[3].trim();
      if (cols[4] !== undefined && cols[4].trim() !== "") d.muscle = cols[4].trim();
    }
  }

  // Format B: Separate parallel metric series (&w=...&f=...&l=...)
  const wMap = parseMetricSeriesDetailed(w);
  const fMap = parseMetricSeriesDetailed(f);
  const lMap = parseMetricSeriesDetailed(l);
  for (const [dt, info] of Object.entries(wMap)) {
    const d = ensureDay(dt);
    d.kg = info.vals[0]; // default morning/first reading of the day
    if (info.times.length) d.time = info.times[0];
    d.readings = info.vals.map((v, i) => ({ kg: v, time: info.times[i] || null }));
  }
  for (const [dt, info] of Object.entries(fMap)) ensureDay(dt).fat = info.vals[0];
  for (const [dt, info] of Object.entries(lMap)) ensureDay(dt).lbm = info.vals[0];

  const sortedDates = Object.keys(byDate).sort();
  if (!sortedDates.length) {
    const sample = String(w || batch || "").slice(0, 48);
    return {
      ok: false,
      count: 0,
      msg: sample
        ? `⚠️ Tartı formatı okunamadı (gelen: "${sample}")`
        : "⚠️ Kestirmeden kilo verisi boş geldi — Apple Sağlık izinlerini ve w değişkenini kontrol et."
    };
  }

  const savedEntries = [];
  for (const dt of sortedDates) {
    const rec = byDate[dt];
    if (rec.kg === undefined || rec.kg === null) continue;
    const res = recordBodyComposition(rec);
    if (res.ok && res.entry) savedEntries.push(res.entry);
  }
  if (!savedEntries.length) {
    const sample = String(w || batch || "").slice(0, 48);
    return { ok: false, count: 0, msg: `⚠️ Geçerli kilo ölçümü bulunamadı (gelen: "${sample}")` };
  }
  const latest = savedEntries[savedEntries.length - 1];
  const label = savedEntries.length === 1
    ? `⚖️ ${latest.date}: ${latest.kg} kg${latest.fatPct !== null ? ` • %${latest.fatPct} yağ` : ""} kaydedildi!`
    : `⚖️ ${savedEntries.length} günlük tartı güncellendi! (Son: ${latest.kg} kg${latest.fatPct !== null ? ` • %${latest.fatPct} yağ` : ""})`;
  return { ok: true, count: savedEntries.length, entries: savedEntries, latest, msg: label };
}

export function triggerBodySyncShortcut() {
  showToast("⚖️ Apple Sağlık (Son 7 Gün) kestirmesi açılıyor...", { type: "info", duration: 3000 });
  const url = `shortcuts://run-shortcut?name=${encodeURIComponent("ArslanLife Tarti")}`;
  setTimeout(() => { window.location.href = url; }, 120);
}

export function copyBackgroundScaleUrl() {
  const url = getScaleBackgroundRestUrl();
  if (!url) {
    showToast("Önce Ayarlar'dan Firebase bağlantısını tanımla.", { type: "error" });
    return;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => {
      showToast("🔇 Arka plan Firestore URL kopyalandı! Shortcuts → Get Contents of URL içine yapıştır.", { type: "success", duration: 4200 });
    }).catch(() => {
      prompt("Arka Plan URL'yi kopyala:", url);
    });
  } else {
    prompt("Arka Plan URL'yi kopyala:", url);
  }
}

export function saveManualBodyLog() {
  const res = recordBodyComposition({
    kg: document.getElementById("bodyInKg")?.value,
    fatPct: document.getElementById("bodyInFat")?.value,
    lbmKg: document.getElementById("bodyInLbm")?.value,
    muscleKg: document.getElementById("bodyInMuscle")?.value,
    waterPct: document.getElementById("bodyInWater")?.value,
    visceral: document.getElementById("bodyInVisc")?.value,
    waistCm: document.getElementById("bodyInWaist")?.value,
    time: document.getElementById("bodyInTime")?.value || "",
    source: "Manuel"
  });
  showToast(res.msg, { type: res.ok ? "success" : "error" });
  if (res.ok) {
    bodyManualOpen = false;
    refreshBodyUi();
  }
}

export function deleteBodyLog(date) {
  const logs = ensureBodyLogs();
  state.spor.bodyLogs = logs.filter(x => x.date !== date);
  saveLocal();
  pushPersonalToCloud();
  refreshBodyUi();
}

export async function handleZeppScreenshot(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  if (!state.config.geminiKey) {
    showToast("Ekran görüntüsü okumak için Ayarlar'dan Gemini anahtarı ekle.", { type: "error" });
    return;
  }
  bodyScanBusy = true;
  refreshBodyUi();
  try {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const mime = file.type || "image/jpeg";
    const prompt = `Bu bir Zepp Life / Mi Body Composition Scale 2 tartı ölçüm ekran görüntüsüdür. Ekrandaki sayısal değerleri oku ve SADECE şu JSON formatında döndür (bulamadığın alanları null bırak):
{"kg":78.4,"fatPct":18.5,"muscleKg":60.2,"waterPct":58.4,"boneKg":3.1,"visceral":7,"bmr":1760,"bmi":23.4,"score":84}`;
    const raw = await callGemini([
      { text: prompt },
      { inline_data: { mime_type: mime, data: base64 } }
    ], true, { preferLite: true, fast: true, maxOutputTokens: 260 });
    const parsed = extractJsonObject(raw);
    const res = recordBodyComposition({ ...parsed, source: "Zepp SS" });
    showToast(res.msg, { type: res.ok ? "success" : "error", duration: 4000 });
  } catch (err) {
    showToast("Ekran görüntüsü okunamadı: " + (err?.message || "Hata"), { type: "error" });
  } finally {
    bodyScanBusy = false;
    if (event?.target) event.target.value = "";
    refreshBodyUi();
  }
}

function calcBodyMacroRecommendation(latest, goal = "cut") {
  if (!latest || !latest.kg) return null;
  const pg = getProfileGoal();
  const effectivePg = pg.pregnant ? pg : { ...pg, goalType: goal || pg.goalType };
  return calcProfileNutritionPlan(latest, effectivePg);
}

export function applyBodyMacrosToNutrition() {
  const logs = ensureBodyLogs();
  const latest = logs[logs.length - 1];
  const rec = calcBodyMacroRecommendation(latest, bodyMacroGoal);
  if (!rec) {
    showToast("Önce bir vücut ölçümü kaydet.", { type: "info" });
    return;
  }
  state.spor.nutrition.targets = {
    ...state.spor.nutrition.targets,
    kcal: rec.kcal,
    protein: rec.protein,
    carbs: rec.carbs,
    fat: rec.fat,
    waterMl: rec.waterMl
  };
  saveLocal();
  pushPersonalToCloud(true);
  showToast(`🎯 Beslenme hedefleri güncellendi: ${rec.kcal} kcal • ${rec.protein}g P • ${rec.carbs}g K • ${rec.fat}g Y`, { type: "success", duration: 4200 });
  refreshBodyUi();
}

// ================= VÜCUT MODÜLÜ ANALİTİK MOTORU (v7.6.0 — Alperen & Zeynep) =================
function getBodyEffectiveKg(entry) {
  if (!entry) return null;
  const r = Array.isArray(entry.readings) && entry.readings.length ? entry.readings : null;
  if (!r) return entry.kg;
  const vals = r.map(x => Number(x.kg)).filter(v => !isNaN(v) && v > 20);
  if (!vals.length) return entry.kg;
  if (bodyDayAggMode === "avg") return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  if (bodyDayAggMode === "last") return vals[vals.length - 1];
  return vals[0]; // "first" (sabah ilk ölçüm)
}

function getBodyNormalizedLogs() {
  return ensureBodyLogs().map(x => {
    const effKg = getBodyEffectiveKg(x);
    const lbm = x.lbmKg != null ? x.lbmKg : (x.fatPct != null && effKg != null ? Math.round(effKg * (1 - x.fatPct / 100) * 10) / 10 : null);
    return { ...x, effKg, effLbm: lbm };
  });
}

function getLatestWaistCm(logs) {
  for (let i = logs.length - 1; i >= 0; i--) {
    if (logs[i].waistCm != null) return { val: logs[i].waistCm, date: logs[i].date };
  }
  const meas = Array.isArray(state.spor.measurements) ? state.spor.measurements : [];
  for (let i = meas.length - 1; i >= 0; i--) {
    if (meas[i].waist) return { val: Number(meas[i].waist), date: meas[i].date };
  }
  return null;
}

function calcFFMI(lbmKg, heightCm, isFemale) {
  if (!lbmKg || !heightCm || heightCm < 100) return null;
  const hM = heightCm / 100;
  const raw = lbmKg / (hM * hM);
  const norm = raw + 6.1 * (1.8 - hM);
  const val = Math.round(raw * 10) / 10;
  const normVal = Math.round(norm * 10) / 10;
  let band = "Ortalama", color = "#38bdf8";
  if (isFemale) {
    if (val < 14.5) { band = "Düşük"; color = "#fbbf24"; }
    else if (val < 16.5) { band = "Ortalama"; color = "#38bdf8"; }
    else if (val < 18.5) { band = "Atletik"; color = "#34d399"; }
    else if (val < 20.5) { band = "Güçlü"; color = "#a78bfa"; }
    else { band = "Elit"; color = "#f472b6"; }
  } else {
    if (val < 18) { band = "Düşük"; color = "#fbbf24"; }
    else if (val < 20) { band = "Ortalama"; color = "#38bdf8"; }
    else if (val < 22) { band = "Atletik"; color = "#34d399"; }
    else if (val < 24) { band = "İleri Kaslı"; color = "#a78bfa"; }
    else { band = "Elit"; color = "#f472b6"; }
  }
  return { val, normVal, band, color };
}

function calcLbmRetention(logs, isPregnant) {
  const valid = logs.filter(x => x.effKg != null && x.effLbm != null);
  if (valid.length < 2) return null;
  const latest = valid[valid.length - 1];
  const latestMs = new Date(latest.date + "T12:00:00").getTime();
  // Prefer baseline 10-30 days ago, else earliest available
  let base = valid[0];
  for (let i = valid.length - 2; i >= 0; i--) {
    const diffD = Math.round((latestMs - new Date(valid[i].date + "T12:00:00").getTime()) / 86400000);
    if (diffD >= 7) { base = valid[i]; break; }
  }
  if (base.date === latest.date) return null;
  const spanDays = Math.max(1, Math.round((latestMs - new Date(base.date + "T12:00:00").getTime()) / 86400000));
  const dKg = Math.round((latest.effKg - base.effKg) * 10) / 10;
  const dLbm = Math.round((latest.effLbm - base.effLbm) * 10) / 10;
  const dFatKg = Math.round(((latest.effKg - latest.effLbm) - (base.effKg - base.effLbm)) * 10) / 10;
  let badge = "", detail = "", color = "#34d399";
  if (isPregnant) {
    badge = `🤰 LBM ${dLbm >= 0 ? "+" : ""}${dLbm} kg`;
    detail = `${spanDays} günde toplam ${dKg >= 0 ? "+" : ""}${dKg} kg • Yağsız kütle ${dLbm >= 0 ? "korunuyor/artıyor" : `${dLbm} kg`}.`;
    color = "#f472b6";
  } else if (dKg <= -0.2) {
    if (dLbm >= 0) {
      badge = "✨ %100+ Yağdan (Recomp)";
      detail = `${spanDays} günde ${dKg} kg verirken yağsız kütlen ${dLbm > 0 ? `+${dLbm} kg arttı` : "tamamen korundu"}!`;
      color = "#34d399";
    } else {
      const fatShare = Math.max(0, Math.min(100, Math.round((Math.max(0, -dFatKg) / Math.abs(dKg)) * 100)));
      badge = fatShare >= 75 ? `🛡️ %${fatShare} Yağdan` : `⚠️ %${fatShare} Yağdan`;
      detail = `${spanDays} günde ${dKg} kg (Yağ ${dFatKg} kg • LBM ${dLbm} kg). ${fatShare >= 75 ? "Kas koruman çok iyi." : "Protein ve ağırlık uyarımını yüksek tut."}`;
      color = fatShare >= 75 ? "#34d399" : "#fbbf24";
    }
  } else if (Math.abs(dKg) < 0.2) {
    badge = dLbm > 0 ? `✨ Saf Recomp (+${dLbm} kg LBM)` : "⚖️ Denge Fazı";
    detail = `${spanDays} günde kilo sabit (${dKg >= 0 ? "+" : ""}${dKg} kg), LBM ${dLbm >= 0 ? "+" : ""}${dLbm} kg.`;
    color = "#38bdf8";
  } else {
    const leanShare = Math.max(0, Math.min(100, Math.round((Math.max(0, dLbm) / dKg) * 100)));
    badge = `💪 +%${leanShare} Yağsız Pay`;
    detail = `${spanDays} günde +${dKg} kg (LBM ${dLbm >= 0 ? "+" : ""}${dLbm} kg • Yağ ${dFatKg >= 0 ? "+" : ""}${dFatKg} kg).`;
    color = leanShare >= 50 ? "#34d399" : "#fbbf24";
  }
  return { spanDays, dKg, dLbm, dFatKg, badge, detail, color };
}

function detectWaterRetentionAlert(logs, isPregnant) {
  if (logs.length < 2) return null;
  const curr = logs[logs.length - 1];
  const prev = logs[logs.length - 2];
  const gapDays = Math.round((new Date(curr.date + "T12:00:00") - new Date(prev.date + "T12:00:00")) / 86400000);
  if (gapDays < 1 || gapDays > 3) return null;
  const dKg = Math.round((curr.effKg - prev.effKg) * 10) / 10;
  if (dKg < 0.7) return null;
  const dFat = (curr.fatPct != null && prev.fatPct != null) ? Math.round((curr.fatPct - prev.fatPct) * 10) / 10 : null;
  const prevNut = getDayNutrition(prev.date)?.totals || {};
  const sl = ensureSleepState()?.logs?.[curr.date];
  const reasons = [];
  if (dFat !== null && dFat <= 0.3) reasons.push("yağ oranı sabit");
  if (prevNut.carbs > 220) reasons.push(`dün ${Math.round(prevNut.carbs)}g karb`);
  if (prevNut.waterMl > 0 && prevNut.waterMl < 1800) reasons.push(`dün düşük su (${(prevNut.waterMl / 1000).toFixed(1)}L)`);
  if (sl && sl.hours < 6.5) reasons.push(`kısa uyku (${sl.hours}s)`);
  return {
    dKg,
    title: isPregnant ? `💧 Ödem / Su Tutumu Sinyali (+${dKg} kg)` : `💧 Su Tutumu / Yalancı Artış (+${dKg} kg)`,
    text: `${gapDays} günde +${dKg} kg gerçek yağ artışı değildir${reasons.length ? ` (${reasons.join(", ")})` : ""}. Bol su içip rutine devam et; 24–48 saatte dengelenir.`
  };
}

function calcAdaptiveTDEE(logs, formulaTdee) {
  const nutDays = state.spor?.nutrition?.days || {};
  const now = new Date();
  const kcalEntries = [];
  for (let i = 0; i < 21; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const rec = nutDays[iso];
    if (!rec || !Array.isArray(rec.meals) || !rec.meals.length) continue;
    const sumKcal = rec.meals.reduce((s, m) => s + (Number(m.kcal) || 0), 0);
    if (sumKcal >= 800) kcalEntries.push({ date: iso, kcal: sumKcal });
  }
  const recentLogs = logs.filter(x => {
    const diff = (now - new Date(x.date + "T12:00:00")) / 86400000;
    return diff >= -1 && diff <= 22 && x.effKg != null;
  });
  const spanDays = recentLogs.length >= 2
    ? Math.round((new Date(recentLogs[recentLogs.length - 1].date + "T12:00:00") - new Date(recentLogs[0].date + "T12:00:00")) / 86400000)
    : 0;
  if (kcalEntries.length < 5 || spanDays < 5) {
    return { ready: false, nutCount: kcalEntries.length, spanDays, formulaTdee };
  }
  const avgKcal = Math.round(kcalEntries.reduce((s, x) => s + x.kcal, 0) / kcalEntries.length);
  const firstSlice = recentLogs.slice(0, Math.min(2, recentLogs.length));
  const lastSlice = recentLogs.slice(-Math.min(2, recentLogs.length));
  const startKg = firstSlice.reduce((s, x) => s + x.effKg, 0) / firstSlice.length;
  const endKg = lastSlice.reduce((s, x) => s + x.effKg, 0) / lastSlice.length;
  const dailyEnergyDelta = ((endKg - startKg) * 7700) / spanDays;
  const adaptive = Math.max(1200, Math.min(4500, Math.round(avgKcal - dailyEnergyDelta)));
  const diffVsFormula = formulaTdee ? adaptive - formulaTdee : 0;
  return { ready: true, adaptive, avgKcal, nutCount: kcalEntries.length, spanDays, diffVsFormula };
}

function calcWeekOverWeekBody(logs) {
  if (logs.length < 2) return null;
  const latestMs = new Date(logs[logs.length - 1].date + "T12:00:00").getTime();
  const thisW = [], prevW = [];
  logs.forEach(x => {
    const diff = Math.round((latestMs - new Date(x.date + "T12:00:00").getTime()) / 86400000);
    if (diff >= 0 && diff <= 6) thisW.push(x);
    else if (diff >= 7 && diff <= 13) prevW.push(x);
  });
  const avgOf = (arr, key) => {
    const vals = arr.map(x => x[key]).filter(v => v !== null && v !== undefined && !isNaN(v));
    if (!vals.length) return null;
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  };
  if (thisW.length && prevW.length) {
    return {
      mode: "week",
      labelA: "Bu Hafta Ort.",
      labelB: "Geçen Hafta Ort.",
      kgA: avgOf(thisW, "effKg"), kgB: avgOf(prevW, "effKg"),
      fatA: avgOf(thisW, "fatPct"), fatB: avgOf(prevW, "fatPct"),
      lbmA: avgOf(thisW, "effLbm"), lbmB: avgOf(prevW, "effLbm"),
      nA: thisW.length, nB: prevW.length
    };
  }
  // Fallback when <7 days span: compare latest vs earliest available
  const first = logs[0], last = logs[logs.length - 1];
  return {
    mode: "span",
    labelA: `Son (${formatShortDate(last.date)})`,
    labelB: `İlk (${formatShortDate(first.date)})`,
    kgA: last.effKg, kgB: first.effKg,
    fatA: last.fatPct, fatB: first.fatPct,
    lbmA: last.effLbm, lbmB: first.effLbm,
    nA: 1, nB: 1
  };
}

function calcRelativeStrength(latestKg) {
  if (!latestKg) return [];
  const recs = getAllExerciseRecords();
  const rows = Object.entries(recs)
    .filter(([, r]) => r && (r.best1RM > 0 || r.bestKg > 0))
    .map(([name, r]) => {
      const refKg = r.best1RM > 0 ? r.best1RM : r.bestKg;
      const ratio = Math.round((refKg / latestKg) * 100) / 100;
      return { name, refKg: Math.round(refKg * 10) / 10, maxKg: r.bestKg, ratio };
    })
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, 4);
  return rows;
}

function calcSleepScaleCorrelation(logs) {
  const slLogs = ensureSleepState()?.logs || {};
  if (logs.length < 2) return { ready: false, pairs: 0 };
  const shortDeltas = [], goodDeltas = [];
  for (let i = 1; i < logs.length; i++) {
    const curr = logs[i], prev = logs[i - 1];
    const gap = Math.round((new Date(curr.date + "T12:00:00") - new Date(prev.date + "T12:00:00")) / 86400000);
    if (gap !== 1) continue;
    const sl = slLogs[curr.date];
    if (!sl || typeof sl.hours !== "number") continue;
    const dKg = curr.effKg - prev.effKg;
    if (sl.hours < 6.5) shortDeltas.push(dKg);
    else goodDeltas.push(dKg);
  }
  const total = shortDeltas.length + goodDeltas.length;
  if (total < 3) return { ready: false, pairs: total };
  const avg = arr => arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 100) / 100 : null;
  return {
    ready: true,
    pairs: total,
    shortAvg: avg(shortDeltas),
    shortN: shortDeltas.length,
    goodAvg: avg(goodDeltas),
    goodN: goodDeltas.length
  };
}

function renderBodyTrendSvg(logs, metricKey, color, unit, overlayKey = "none", showRolling = true) {
  const pts = logs
    .map(x => {
      const val = metricKey === "kg" ? x.effKg : (metricKey === "lbmKg" ? x.effLbm : x[metricKey]);
      const ovVal = overlayKey === "fatPct" ? x.fatPct : (overlayKey === "lbmKg" ? x.effLbm : null);
      return { date: x.date, val: val != null ? Number(val) : null, ovVal: ovVal != null ? Number(ovVal) : null };
    })
    .filter(p => p.val !== null && !isNaN(p.val));

  if (pts.length < 2) {
    return `<div class="muted" style="font-size:12px;padding:10px 0;">Bu filtrede trend grafiği için en az 2 farklı gün ölçümü gerekli.</div>`;
  }

  // Compute 7-day rolling average for primary series
  const rollingVals = pts.map((p, idx) => {
    const pMs = new Date(p.date + "T12:00:00").getTime();
    let sum = 0, cnt = 0;
    for (let j = idx; j >= 0; j--) {
      const diffD = (pMs - new Date(pts[j].date + "T12:00:00").getTime()) / 86400000;
      if (diffD > 6.5) break;
      sum += pts[j].val;
      cnt++;
    }
    return Math.round((sum / Math.max(1, cnt)) * 10) / 10;
  });

  const vals = pts.map(p => p.val);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const spread = rawMax - rawMin;
  const pad = Math.max(spread * 0.3, unit === "%" ? 0.5 : 0.35);
  const minV = rawMin - pad;
  const maxV = rawMax + pad;
  const span = Math.max(0.1, maxV - minV);

  const hasOverlay = overlayKey !== "none" && pts.filter(p => p.ovVal !== null).length >= 2;
  const ovColor = overlayKey === "fatPct" ? "#f43f5e" : "#10b981";
  const ovUnit = overlayKey === "fatPct" ? "%" : "kg";
  const ovLabel = overlayKey === "fatPct" ? "Yağ %" : "LBM";
  let ovMin = 0, ovSpan = 1;
  if (hasOverlay) {
    const ovVals = pts.filter(p => p.ovVal !== null).map(p => p.ovVal);
    const rMin = Math.min(...ovVals), rMax = Math.max(...ovVals);
    const oPad = Math.max((rMax - rMin) * 0.3, ovUnit === "%" ? 0.5 : 0.35);
    ovMin = rMin - oPad;
    ovSpan = Math.max(0.1, (rMax + oPad) - ovMin);
  }

  const w = 340, h = 156;
  const padL = 38, padR = hasOverlay ? 36 : 16, padT = 22, padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const coords = pts.map((p, i) => {
    const x = pts.length === 1 ? padL + plotW / 2 : padL + (i / (pts.length - 1)) * plotW;
    const y = padT + (1 - (p.val - minV) / span) * plotH;
    const ry = padT + (1 - (rollingVals[i] - minV) / span) * plotH;
    const oy = (hasOverlay && p.ovVal !== null) ? padT + (1 - (p.ovVal - ovMin) / ovSpan) * plotH : null;
    return { x, y, ry, oy, val: p.val, ovVal: p.ovVal, date: p.date };
  });

  const poly = coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const rollPoly = coords.map(c => `${c.x.toFixed(1)},${c.ry.toFixed(1)}`).join(" ");
  const ovCoords = coords.filter(c => c.oy !== null);
  const ovPoly = ovCoords.map(c => `${c.x.toFixed(1)},${c.oy.toFixed(1)}`).join(" ");
  const areaPath = `M ${coords[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} L ${coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" L ")} L ${coords[coords.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

  const gridLevels = [0, 0.5, 1];
  const gridSvg = gridLevels.map(t => {
    const gy = padT + t * plotH;
    const gv = (maxV - t * span).toFixed(1);
    const rv = hasOverlay ? (ovMin + (1 - t) * ovSpan).toFixed(1) : "";
    return `
      <line x1="${padL}" y1="${gy.toFixed(1)}" x2="${(w - padR).toFixed(1)}" y2="${gy.toFixed(1)}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="3,3" stroke-width="1" />
      <text x="${(padL - 5).toFixed(1)}" y="${(gy + 3).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="9.5" font-family="-apple-system,sans-serif">${gv}</text>
      ${hasOverlay ? `<text x="${(w - padR + 5).toFixed(1)}" y="${(gy + 3).toFixed(1)}" text-anchor="start" fill="${ovColor}" font-size="9.5" font-family="-apple-system,sans-serif">${rv}</text>` : ""}`;
  }).join("");

  const maxXLabels = 5;
  const xIdxs = new Set([0, coords.length - 1]);
  if (coords.length <= maxXLabels) {
    coords.forEach((_, i) => xIdxs.add(i));
  } else {
    for (let k = 1; k < maxXLabels - 1; k++) {
      xIdxs.add(Math.round((k * (coords.length - 1)) / (maxXLabels - 1)));
    }
  }
  const xLabelsSvg = [...xIdxs].sort((a, b) => a - b).map(i => {
    const c = coords[i];
    const anchor = i === 0 ? "start" : (i === coords.length - 1 ? "end" : "middle");
    return `<text x="${c.x.toFixed(1)}" y="${(h - 6).toFixed(1)}" text-anchor="${anchor}" fill="#94a3b8" font-size="9.5" font-family="-apple-system,sans-serif">${escapeHtml(formatShortDate(c.date))}</text>`;
  }).join("");

  const showPointLabels = coords.length <= 7;
  const dotsSvg = coords.map((c, i) => {
    const isEdge = i === 0 || i === coords.length - 1;
    const lbl = (showPointLabels || isEdge)
      ? `<text x="${c.x.toFixed(1)}" y="${Math.max(11, c.y - 8).toFixed(1)}" text-anchor="${i === 0 ? "start" : (i === coords.length - 1 ? "end" : "middle")}" fill="#f8fafc" font-size="9.5" font-weight="700" font-family="-apple-system,sans-serif">${c.val.toFixed(1)}</text>`
      : "";
    return `${lbl}<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isEdge ? 4 : 3.2}" fill="${color}" stroke="#0f172a" stroke-width="1.5" />`;
  }).join("");

  const ovDotsSvg = hasOverlay ? ovCoords.map(c => `<circle cx="${c.x.toFixed(1)}" cy="${c.oy.toFixed(1)}" r="2.8" fill="${ovColor}" stroke="#0f172a" stroke-width="1.2" />`).join("") : "";

  const first = pts[0], last = pts[pts.length - 1];
  const diff = Math.round((last.val - first.val) * 10) / 10;
  const diffSign = diff > 0 ? "+" : "";
  const diffColor = unit === "kg" || unit === "%"
    ? (diff < 0 ? "#34d399" : (diff > 0 ? "#fbbf24" : "#94a3b8"))
    : (diff > 0 ? "#34d399" : "#94a3b8");
  const gradId = "bg_" + Math.random().toString(36).slice(2, 8);
  const lastRoll = rollingVals[rollingVals.length - 1];

  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:156px;display:block;overflow:visible;">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${color}" stop-opacity="0.24" />
          <stop offset="100%" stop-color="${color}" stop-opacity="0.01" />
        </linearGradient>
      </defs>
      ${gridSvg}
      <path d="${areaPath}" fill="url(#${gradId})" />
      <polyline fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />
      ${showRolling && pts.length >= 3 ? `<polyline fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="5,3" stroke-linecap="round" stroke-linejoin="round" points="${rollPoly}" />` : ""}
      ${hasOverlay ? `<polyline fill="none" stroke="${ovColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${ovPoly}" />${ovDotsSvg}` : ""}
      ${dotsSvg}
      ${xLabelsSvg}
    </svg>
    <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;margin-top:4px;padding-top:6px;border-top:1px solid rgba(148,163,184,0.12);flex-wrap:wrap;gap:6px;">
      <span class="muted">Min <b>${rawMin.toFixed(1)}</b> • Max <b>${rawMax.toFixed(1)}${unit}</b></span>
      ${showRolling && pts.length >= 3 ? `<span style="color:#38bdf8;">〰️ 7G Ort: <b>${lastRoll.toFixed(1)}${unit}</b></span>` : ""}
      ${hasOverlay ? `<span style="color:${ovColor};">● ${ovLabel}</span>` : ""}
      <span style="color:${diffColor};font-weight:700;">Değişim: ${diffSign}${diff.toFixed(1)}${unit}</span>
    </div>`;
}

export async function generateBodyCoachBriefing() {
  if (!state.config.geminiKey) {
    showToast("AI brifing için Ayarlar'dan Gemini anahtarı ekle.", { type: "error" });
    return;
  }
  const logs = getBodyNormalizedLogs();
  if (!logs.length) {
    showToast("Brifing için en az 1 vücut ölçümü gerekli.", { type: "info" });
    return;
  }
  bodyBriefingBusy = true;
  refreshBodyUi();
  try {
    const pg = getProfileGoal();
    const pregMode = isPregnancySportsMode();
    const isFemale = pg.gender === "female";
    const hCm = Number(pg.heightCm) || (isFemale ? 165 : 178);
    const latest = logs[logs.length - 1];
    const ffmi = calcFFMI(latest.effLbm, hCm, isFemale);
    const ret = calcLbmRetention(logs, pregMode);
    const waist = getLatestWaistCm(logs);
    const whtr = waist ? (waist.val / hCm).toFixed(2) : null;
    const macroRec = calcBodyMacroRecommendation(latest, bodyMacroGoal);
    const adTdee = calcAdaptiveTDEE(logs, macroRec?.tdee);
    const slStats = getWeeklySleepStats();
    const wkStats = getWeeklyStats();
    const last14 = logs.slice(-14).map(x => `${x.date}: ${x.effKg}kg${x.fatPct != null ? `, %${x.fatPct} yağ` : ""}${x.effLbm != null ? `, ${x.effLbm}kg LBM` : ""}`).join(" | ");
    const persona = pregMode
      ? "Sen Fzt. Dre — gebelik fizyoterapisi ve prenatal sağlık koçusun. Asla kalori açığı veya zayıflama önerme; sağlıklı gebelik takibi, protein/hidrasyon, ödem ve güvenli hareket (yürüyüş, prenatal pilates/yoga, esneme, nefes — yüzme hariç) odaklı konuş."
      : "Sen Koç Jr — kanıta dayalı hipertrofi ve vücut kompozisyonu koçusun (voleybol yok, chest-supported row yok).";

    const prompt = `${persona}
Profil: ${profileDisplayName()} (${isFemale ? "Kadın" : "Erkek"}, ${hCm} cm${pregMode ? ", Gebelik aktif" : ""}).
Son ölçümler (14 gün): ${last14}
Güncel: ${latest.effKg} kg, Yağ %${latest.fatPct ?? "?"}, LBM ${latest.effLbm ?? "?"} kg, FFMI ${ffmi ? `${ffmi.val} (${ffmi.band})` : "?"}, Visseral ${latest.visceral ?? "?"}, Bel/Boy ${whtr ?? "?"}.
LBM Koruma: ${ret ? `${ret.badge} (${ret.detail})` : "yeni başlıyor"}.
Adaptive TDEE: ${adTdee.ready ? `${adTdee.adaptive} kcal (ort. alım ${adTdee.avgKcal} kcal)` : `henüz yeterli beslenme günü yok (${adTdee.nutCount}/5)`}.
Haftalık Uyku Ort.: ${slStats?.avgHours ? `${slStats.avgHours} saat` : "bilinmiyor"}. Bu hafta antrenman: ${wkStats?.doneCount ?? 0} seans.

Türkçe, kısa ve net tam 3 aksiyon maddesi yaz (her madde max 2 cümle):
1) Beslenme & Protein/Kalori kararı
2) Antrenman / Hareket & LBM aksiyonu
3) Hidrasyon / Uyku / Ölçüm stratejisi`;

    const reply = await callGemini([{ text: prompt }], false, { preferLite: false, maxOutputTokens: 450 });
    bodyBriefingText = String(reply || "").trim();
  } catch (err) {
    showToast("Brifing alınamadı: " + (err?.message || "Hata"), { type: "error" });
  } finally {
    bodyBriefingBusy = false;
    refreshBodyUi();
  }
}

export function renderVucut() {
  const el = document.getElementById("vucutContent");
  if (!el) return;
  preserveInputsDuring(el, () => {
    el.innerHTML = renderVucutHtml();
  });
}

function refreshBodyUi() {
  renderVucut();
  if (document.getElementById("view-spor") && !document.getElementById("view-spor").classList.contains("hidden")) {
    renderSpor();
  }
}

function renderVucutHtml() {
  return renderSleepCardHtml() + renderBodyCompositionHtml();
}

let sleepCardOpen = false;
export function setSleepCardOpen(open) { sleepCardOpen = !!open; }

function renderSleepCardHtml() {
  const sl = getWeeklySleepStats();
  const debtColor = sl.debtHours >= 3 ? "#fda4af" : (sl.debtHours > 0.5 ? "#fcd34d" : "#6ee7b7");
  const debtTxt = sl.count
    ? (sl.debtHours > 0 ? `-${sl.debtHours} sa borç` : `+${Math.abs(sl.debtHours)} sa fazla`)
    : "İlk gece bekleniyor";
  return `
    <details class="card" ${sleepCardOpen ? "open" : ""} ontoggle="setSleepCardOpen(this.open)" style="border-color:rgba(99,102,241,0.32);background:rgba(99,102,241,0.07);">
      <summary style="cursor:pointer;font-weight:700;font-size:13.5px;">😴 Uyku • <span style="color:${debtColor};">${debtTxt}</span></summary>
      <div class="muted" style="font-size:11px;margin-top:8px;">Gece son / sabah ilk açılıştan otomatik tahmin edilir (hedef ${sl.target} sa)</div>
      <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;align-items:end;height:56px;margin:8px 0 4px;">
        ${sl.days.map(d => {
          const h = d.entry?.hours || 0;
          const pct = h ? Math.min(100, Math.round((h / 10) * 100)) : 8;
          const bg = !h ? "rgba(255,255,255,0.08)" : (h >= sl.target ? "#10b981" : (h >= 6 ? "#f59e0b" : "#f43f5e"));
          return `
            <div style="display:flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer;" onclick="adjustSleepForDate('${d.iso}')" title="${d.iso}: ${h ? `${h} sa (${d.entry.bedTime || ""}→${d.entry.wakeTime || ""})` : "Veri yok"} — dokunarak düzeltebilirsin">
              <div style="font-size:9.5px;color:var(--muted);">${h ? h : "-"}</div>
              <div style="width:100%;height:${Math.max(5, Math.round(pct * 0.34))}px;border-radius:4px;background:${bg};"></div>
              <div style="font-size:10px;color:var(--muted);">${d.dayLbl}</div>
            </div>`;
        }).join("")}
      </div>
      ${sl.avgHours ? `<div class="muted" style="font-size:11px;text-align:center;">7 gün ortalama: <b>${sl.avgHours} sa</b> • Herhangi bir güne dokunarak ince ayar yapabilirsin</div>` : ""}
    </details>`;
}

function renderBodyCompositionHtml() {
  const allLogs = getBodyNormalizedLogs();
  const pg = getProfileGoal();
  const pregMode = isPregnancySportsMode();
  const isFemale = pg.gender === "female";
  const heightCm = Number(pg.heightCm) || (isFemale ? 165 : 178);

  // Filter for chart: morningOnly + date range
  const hasAnyMorning = allLogs.some(x => x.isMorning === true);
  let chartLogs = bodyMorningOnly && hasAnyMorning ? allLogs.filter(x => x.isMorning === true) : allLogs;
  if (bodyChartRangeDays > 0 && chartLogs.length) {
    const cutoff = Date.now() - bodyChartRangeDays * 86400000;
    const sliced = chartLogs.filter(x => new Date(x.date + "T12:00:00").getTime() >= cutoff);
    if (sliced.length >= 2) chartLogs = sliced;
  }

  const latest = allLogs.length ? allLogs[allLogs.length - 1] : null;
  const prev = allLogs.length >= 2 ? allLogs[allLogs.length - 2] : null;
  const ffmi = latest ? calcFFMI(latest.effLbm, heightCm, isFemale) : null;
  const waist = getLatestWaistCm(allLogs);
  const whtr = waist ? Math.round((waist.val / heightCm) * 100) / 100 : null;
  const whtrColor = !whtr ? "#94a3b8" : (pregMode ? "#f472b6" : (whtr < 0.50 ? "#34d399" : (whtr < 0.58 ? "#fbbf24" : "#f43f5e")));
  const whtrLbl = !whtr ? "—" : (pregMode ? `${waist.val} cm` : (whtr < 0.50 ? "İdeal" : (whtr < 0.58 ? "Dikkat" : "Yüksek")));
  const viscVal = latest?.visceral;
  const viscColor = viscVal == null ? "#94a3b8" : (viscVal <= 9 ? "#34d399" : (viscVal <= 14 ? "#fbbf24" : "#f43f5e"));

  const retention = calcLbmRetention(allLogs, pregMode);
  const waterAlert = detectWaterRetentionAlert(allLogs, pregMode);
  const wow = calcWeekOverWeekBody(allLogs);
  const macroRec = calcBodyMacroRecommendation(latest ? { ...latest, kg: latest.effKg, lbmKg: latest.effLbm } : null, bodyMacroGoal);
  const adTdee = calcAdaptiveTDEE(allLogs, macroRec?.tdee);
  const relStrength = calcRelativeStrength(latest?.effKg);
  const sleepCorr = calcSleepScaleCorrelation(allLogs);
  const hasMultiDayReadings = allLogs.some(x => Array.isArray(x.readings) && x.readings.length > 1);

  const fmtDelta = (curr, old, unit = "", invertGood = false) => {
    if (curr === null || curr === undefined || old === null || old === undefined) return "";
    const d = Math.round((curr - old) * 10) / 10;
    if (d === 0) return `<span class="muted">±0</span>`;
    const isGood = pregMode ? true : (invertGood ? d < 0 : d > 0);
    return `<span style="color:${isGood ? "#34d399" : "#fbbf24"};">${d > 0 ? "+" : ""}${d}${unit}</span>`;
  };

  const chartMeta = {
    kg: { label: "Kilo", color: "#f59e0b", unit: "kg" },
    fatPct: { label: "Yağ Oranı", color: "#f43f5e", unit: "%" },
    lbmKg: { label: "LBM (Yağsız)", color: "#10b981", unit: "kg" },
    muscleKg: { label: "Kas Kütlesi", color: "#34d399", unit: "kg" },
    waterPct: { label: "Su Oranı", color: "#38bdf8", unit: "%" }
  }[bodyChartMetric] || { label: "Kilo", color: "#f59e0b", unit: "kg" };

  return `
    <div class="card">
      <div class="row" style="margin-bottom:8px;">
        <div>
          <div style="font-weight:700;font-size:14.5px;">⚖️ Mi Scale 2 • Vücut Kompozisyonu</div>
          <div class="muted" style="font-size:11px;">${latest ? `Son: ${escapeHtml(latest.date)}${latest.time ? ` ${escapeHtml(latest.time)}` : ""}${latest.isMorning ? " 🌅 Sabah Aç" : ""} • ${escapeHtml(latest.source || "Zepp")}` : "Zepp Life arka plan senkronu veya ekran görüntüsüyle başla"}</div>
        </div>
        ${ffmi ? `<span class="badge" style="background:rgba(167,139,250,0.16);color:${ffmi.color};border:1px solid rgba(167,139,250,0.35);">FFMI ${ffmi.val}</span>` : ""}
      </div>

      <div class="row" style="gap:6px;margin-bottom:10px;flex-wrap:wrap;">
        <button class="btn btn-xs btn-green" style="flex:1.2;" onclick="triggerBodySyncShortcut()">🔄 Tartıyı Çek</button>
        <label class="btn btn-xs btn-purple" style="flex:1;text-align:center;cursor:pointer;margin:0;">
          ${bodyScanBusy ? "⏳ Okunuyor..." : "📷 Zepp SS"}
          <input type="file" accept="image/*" style="display:none;" onchange="handleZeppScreenshot(event)" ${bodyScanBusy ? "disabled" : ""} />
        </label>
        <button class="btn btn-xs btn-cyan" onclick="copyBackgroundScaleUrl()" title="Safari açmadan arka planda güncelleyen URL">🔇 Arka Plan URL</button>
        <button class="btn btn-xs btn-ghost" onclick="toggleBodyManualForm()">✏️ Manuel</button>
      </div>

      ${bodyManualOpen ? `
        <div class="section-box" style="margin-bottom:10px;">
          <div class="grid-2" style="gap:6px;margin-bottom:6px;">
            <input id="bodyInKg" type="number" step="0.1" placeholder="Kilo (kg) *" style="margin:0;" />
            <input id="bodyInFat" type="number" step="0.1" placeholder="Yağ Oranı (%)" style="margin:0;" />
            <input id="bodyInLbm" type="number" step="0.1" placeholder="LBM / Yağsız (kg)" style="margin:0;" />
            <input id="bodyInMuscle" type="number" step="0.1" placeholder="Kas Kütlesi (kg)" style="margin:0;" />
            <input id="bodyInWater" type="number" step="0.1" placeholder="Su Oranı (%)" style="margin:0;" />
            <input id="bodyInVisc" type="number" step="1" placeholder="Visseral Yağ (1-20)" style="margin:0;" />
            <input id="bodyInWaist" type="number" step="0.5" placeholder="Bel Çevresi (cm)" style="margin:0;" />
            <input id="bodyInTime" type="time" placeholder="Saat" style="margin:0;" />
          </div>
          <div class="muted" style="font-size:10.5px;margin-bottom:6px;">05:00–10:30 arası ölçümler otomatik <b>🌅 Sabah Aç</b> etiketlenir. LBM, FFMI ve BMR otomatik hesaplanır.</div>
          <button class="btn btn-sm btn-green" style="width:100%;" onclick="saveManualBodyLog()">💾 Ölçümü Kaydet</button>
        </div>` : ""}

      ${latest ? `
        <div class="corr-kpi-grid" style="margin-bottom:6px;">
          <div class="corr-kpi">
            <div class="corr-kpi-lbl">⚖️ Kilo</div>
            <div class="corr-kpi-val" style="color:#f59e0b;">${latest.effKg} kg</div>
            <div class="corr-kpi-sub">${fmtDelta(latest.effKg, prev?.effKg, " kg", true) || "Güncel"}</div>
          </div>
          <div class="corr-kpi">
            <div class="corr-kpi-lbl">🔥 Yağ Oranı</div>
            <div class="corr-kpi-val" style="color:#f43f5e;">${latest.fatPct !== null ? `%${latest.fatPct}` : "—"}</div>
            <div class="corr-kpi-sub">${fmtDelta(latest.fatPct, prev?.fatPct, "%", true) || "BIA"}</div>
          </div>
          <div class="corr-kpi">
            <div class="corr-kpi-lbl">🧬 LBM (Yağsız)</div>
            <div class="corr-kpi-val" style="color:#10b981;">${latest.effLbm !== null ? `${latest.effLbm} kg` : "—"}</div>
            <div class="corr-kpi-sub">${fmtDelta(latest.effLbm, prev?.effLbm, " kg", false) || (latest.muscleKg ? `Kas: ${latest.muscleKg} kg` : "—")}</div>
          </div>
          <div class="corr-kpi">
            <div class="corr-kpi-lbl">🏋️ FFMI (LBM/Boy²)</div>
            <div class="corr-kpi-val" style="color:${ffmi ? ffmi.color : "#94a3b8"};">${ffmi ? ffmi.val : "—"}</div>
            <div class="corr-kpi-sub">${ffmi ? `${ffmi.band} • Norm ${ffmi.normVal}` : `${heightCm} cm`}</div>
          </div>
          <div class="corr-kpi">
            <div class="corr-kpi-lbl">💧 Su • 💪 Kas</div>
            <div class="corr-kpi-val" style="font-size:14.5px;color:#38bdf8;">${latest.waterPct !== null ? `%${latest.waterPct}` : "—"} • ${latest.muscleKg !== null ? `${latest.muscleKg}kg` : "—"}</div>
            <div class="corr-kpi-sub">BMR: ${latest.bmr ? `${latest.bmr} kcal` : "—"}</div>
          </div>
          <div class="corr-kpi">
            <div class="corr-kpi-lbl">🫀 Visseral • 📏 Bel/Boy</div>
            <div class="corr-kpi-val" style="font-size:14.5px;">
              <span style="color:${viscColor};">${viscVal ?? "—"}</span>
              <span class="muted"> • </span>
              <span style="color:${whtrColor};">${whtr ?? "—"}</span>
            </div>
            <div class="corr-kpi-sub">${whtr ? `WHtR: ${whtrLbl}` : "Manuel/Zepp SS ekle"}</div>
          </div>
        </div>

        ${waterAlert ? `
          <div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.32);font-size:11.5px;line-height:1.45;">
            <b style="color:#7dd3fc;">${waterAlert.title}</b><br>
            <span class="muted">${waterAlert.text}</span>
          </div>` : ""}

        ${retention ? `
          <div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(16,185,129,0.09);border:1px solid rgba(16,185,129,0.28);font-size:11.5px;line-height:1.45;">
            <div class="row" style="margin-bottom:2px;">
              <b style="color:${retention.color};">🧬 LBM Koruma Radarı</b>
              <span class="badge" style="background:rgba(15,23,42,0.5);color:${retention.color};">${retention.badge}</span>
            </div>
            <span class="muted">${retention.detail}</span>
          </div>` : ""}
      ` : `
        <div class="muted" style="font-size:12px;line-height:1.5;padding:6px 0;">
          Henüz tartı ölçümü yok. <b>🔇 Arka Plan URL</b> ile sessiz Apple Shortcuts bağlantısını kurduğunda tartı verilerin otomatik buraya akar.
        </div>`}
    </div>

    ${wow ? `
      <div class="card">
        <div class="row" style="margin-bottom:6px;">
          <div style="font-weight:700;font-size:13px;">📊 ${wow.labelA} vs ${wow.labelB}</div>
          <span class="muted" style="font-size:10.5px;">${wow.mode === "week" ? `${wow.nA} vs ${wow.nB} gün` : "Başlangıç kıyası"}</span>
        </div>
        <div class="grid-3" style="gap:6px;text-align:center;">
          <div class="section-box" style="padding:7px 4px;">
            <div class="muted" style="font-size:10px;">Kilo</div>
            <div style="font-weight:700;font-size:13px;color:#f59e0b;">${wow.kgA ?? "—"} kg</div>
            <div style="font-size:10.5px;">${fmtDelta(wow.kgA, wow.kgB, " kg", true) || "—"}</div>
          </div>
          <div class="section-box" style="padding:7px 4px;">
            <div class="muted" style="font-size:10px;">Yağ %</div>
            <div style="font-weight:700;font-size:13px;color:#f43f5e;">${wow.fatA != null ? `%${wow.fatA}` : "—"}</div>
            <div style="font-size:10.5px;">${fmtDelta(wow.fatA, wow.fatB, "%", true) || "—"}</div>
          </div>
          <div class="section-box" style="padding:7px 4px;">
            <div class="muted" style="font-size:10px;">LBM</div>
            <div style="font-weight:700;font-size:13px;color:#10b981;">${wow.lbmA != null ? `${wow.lbmA} kg` : "—"}</div>
            <div style="font-size:10.5px;">${fmtDelta(wow.lbmA, wow.lbmB, " kg", false) || "—"}</div>
          </div>
        </div>
      </div>` : ""}

    ${allLogs.length ? `
      <div class="card">
        <div class="row" style="margin-bottom:6px;flex-wrap:wrap;gap:6px;">
          <div style="font-weight:700;">📈 Vücut Trendi (${chartMeta.label})</div>
          <div class="row" style="gap:4px;">
            ${[7, 30, 90, 0].map(d => `<button class="btn btn-xs ${bodyChartRangeDays === d ? "btn-cyan" : "btn-ghost"}" style="padding:3px 7px;font-size:10.5px;" onclick="setBodyChartRange(${d})">${d === 0 ? "Tümü" : `${d}G`}</button>`).join("")}
          </div>
        </div>
        <div class="chip-row" style="margin-bottom:6px;">
          <div class="chip ${bodyChartMetric === "kg" ? "active-amber" : ""}" onclick="setBodyChartMetric('kg')">⚖️ Kilo</div>
          <div class="chip ${bodyChartMetric === "fatPct" ? "active-rose" : ""}" onclick="setBodyChartMetric('fatPct')">🔥 Yağ %</div>
          <div class="chip ${bodyChartMetric === "lbmKg" ? "active-green" : ""}" onclick="setBodyChartMetric('lbmKg')">🧬 LBM</div>
          <div class="chip ${bodyChartMetric === "muscleKg" ? "active-green" : ""}" onclick="setBodyChartMetric('muscleKg')">💪 Kas</div>
          <div class="chip ${bodyChartMetric === "waterPct" ? "active-cyan" : ""}" onclick="setBodyChartMetric('waterPct')">💧 Su %</div>
        </div>
        <div class="row" style="gap:5px;margin-bottom:8px;flex-wrap:wrap;">
          <button class="btn btn-xs ${bodyShowRollingAvg ? "btn-cyan" : "btn-ghost"}" style="font-size:10.5px;padding:3px 8px;" onclick="toggleBodyRollingAvg()">〰️ 7G Ort.</button>
          ${bodyChartMetric === "kg" ? `
            <button class="btn btn-xs ${bodyChartOverlay === "fatPct" ? "btn-rose" : "btn-ghost"}" style="font-size:10.5px;padding:3px 8px;" onclick="setBodyChartOverlay('${bodyChartOverlay === "fatPct" ? "none" : "fatPct"}')">+ Yağ %</button>
            <button class="btn btn-xs ${bodyChartOverlay === "lbmKg" ? "btn-green" : "btn-ghost"}" style="font-size:10.5px;padding:3px 8px;" onclick="setBodyChartOverlay('${bodyChartOverlay === "lbmKg" ? "none" : "lbmKg"}')">+ LBM</button>
          ` : ""}
          ${hasAnyMorning ? `<button class="btn btn-xs ${bodyMorningOnly ? "btn-amber" : "btn-ghost"}" style="font-size:10.5px;padding:3px 8px;" onclick="toggleBodyMorningOnly()">🌅 Sabah Aç</button>` : ""}
          ${hasMultiDayReadings ? `
            <button class="btn btn-xs btn-ghost" style="font-size:10.5px;padding:3px 8px;" onclick="setBodyDayAggMode('${bodyDayAggMode === "first" ? "avg" : (bodyDayAggMode === "avg" ? "last" : "first")}')">
              Gün içi: ${bodyDayAggMode === "first" ? "🌅 İlk" : (bodyDayAggMode === "avg" ? "⚖️ Ort." : "🕘 Son")}
            </button>` : ""}
        </div>
        ${renderBodyTrendSvg(chartLogs, bodyChartMetric, chartMeta.color, chartMeta.unit, bodyChartOverlay, bodyShowRollingAvg)}
      </div>` : ""}

    ${macroRec ? `
      <div class="card" style="border-color:${macroRec.pregnant ? "rgba(244,63,94,0.4)" : "rgba(16,185,129,0.35)"};">
        <div class="row" style="margin-bottom:6px;">
          <div style="font-weight:700;font-size:13.5px;">${macroRec.pregnant ? "🤰 Gebelik Beslenme & LBM Hedefi" : "🥩 Adaptive TDEE & LBM Makro Hedefi"}</div>
          <button class="btn btn-xs btn-ghost" onclick="openTargetsModal()">⚙️ Profil</button>
        </div>
        ${macroRec.pregnant ? `
          <div class="badge" style="background:rgba(244,63,94,0.16);color:#fda4af;border:1px solid rgba(244,63,94,0.35);margin-bottom:8px;">${macroRec.pregInfo.label}</div>
        ` : `
          <div class="chip-row" style="margin-bottom:8px;">
            <div class="chip ${bodyMacroGoal === "cut" ? "active-rose" : ""}" style="flex:1;text-align:center;" onclick="setBodyMacroGoal('cut')">🔥 Yağ Yakım</div>
            <div class="chip ${bodyMacroGoal === "maintain" ? "active-cyan" : ""}" style="flex:1;text-align:center;" onclick="setBodyMacroGoal('maintain')">⚖️ Koru</div>
            <div class="chip ${bodyMacroGoal === "bulk" ? "active-green" : ""}" style="flex:1;text-align:center;" onclick="setBodyMacroGoal('bulk')">💪 Kas Kazan</div>
          </div>
        `}
        <div class="section-box" style="margin-bottom:8px;padding:8px 10px;font-size:11.5px;line-height:1.5;">
          ${adTdee.ready ? `
            🔥 <b>Gerçek Yakım (Adaptive TDEE): ${adTdee.adaptive} kcal/gün</b>
            <span class="muted">(${adTdee.nutCount} günlük beslenme ort. ${adTdee.avgKcal} kcal • formülden ${adTdee.diffVsFormula >= 0 ? "+" : ""}${adTdee.diffVsFormula} kcal)</span>
          ` : `
            🔥 <b>Adaptive TDEE Kalibrasyonu:</b> <span class="muted">Gerçek yakım hesabın için Beslenme modülünde <b>${adTdee.nutCount}/5</b> gün veri birikti (${adTdee.spanDays}/5 gün tartı aralığı). Şimdilik formül TDEE (<b>${macroRec.tdee} kcal</b>) kullanılıyor.</span>
          `}
        </div>
        <div class="muted" style="font-size:12px;line-height:1.55;margin-bottom:8px;">
          ${latest?.effLbm ? `🧬 <b>LBM Bazlı Protein:</b> ${latest.effLbm} kg LBM → <b>${macroRec.protein}g/gün</b> (${macroRec.pregnant ? "gebelik güvenli LBM" : (bodyMacroGoal === "cut" ? "2.1 g/kg LBM" : "1.9 g/kg LBM")})<br>` : ""}
          BMR (${macroRec.method}): <b>${macroRec.bmr}</b> • TDEE: <b>${adTdee.ready ? adTdee.adaptive : macroRec.tdee} kcal</b><br>
          Hedef: <b>${macroRec.kcal} kcal</b> • <b>${macroRec.protein}g P</b> • <b>${macroRec.carbs}g K</b> • <b>${macroRec.fat}g Y</b> • <b>${(macroRec.waterMl / 1000).toFixed(1)}L Su</b>
        </div>
        <button class="btn btn-sm btn-green" style="width:100%;" onclick="applyBodyMacrosToNutrition()">🎯 Beslenme Hedeflerine Uygula</button>
      </div>` : ""}

    <div class="grid-2" style="gap:8px;margin-bottom:10px;">
      <div class="card" style="margin-bottom:0;">
        <div style="font-weight:700;font-size:12.5px;margin-bottom:6px;">🏋️ Göreceli Güç (Güç / Kilo)</div>
        ${relStrength.length ? relStrength.map(r => `
          <div class="row" style="font-size:11.5px;padding:3px 0;border-bottom:1px solid rgba(148,163,184,0.1);">
            <span class="muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:65%;">${escapeHtml(r.name)}</span>
            <b style="color:#34d399;">${r.ratio}× BW</b>
          </div>`).join("") : `
          <div class="muted" style="font-size:11px;line-height:1.45;">${pregMode ? "Ağırlık seansı eklendikçe güç/kilo oranı burada hesaplanır; şu an prenatal hareket takibi aktif." : "Ağırlık antrenmanı kaydettikçe her hareketin kilona oranı (× BW) burada görünür."}</div>`}
      </div>
      <div class="card" style="margin-bottom:0;">
        <div style="font-weight:700;font-size:12.5px;margin-bottom:6px;">😴 Uyku × Tartı Etkisi</div>
        ${sleepCorr.ready ? `
          <div style="font-size:11.5px;line-height:1.5;">
            <div>&lt;6.5s uyku sonrası (${sleepCorr.shortN}g): <b style="color:${(sleepCorr.shortAvg ?? 0) > 0 ? "#fbbf24" : "#34d399"};">${sleepCorr.shortAvg != null ? `${sleepCorr.shortAvg > 0 ? "+" : ""}${sleepCorr.shortAvg} kg` : "—"}</b></div>
            <div>≥6.5s uyku sonrası (${sleepCorr.goodN}g): <b style="color:${(sleepCorr.goodAvg ?? 0) <= 0 ? "#34d399" : "#38bdf8"};">${sleepCorr.goodAvg != null ? `${sleepCorr.goodAvg > 0 ? "+" : ""}${sleepCorr.goodAvg} kg` : "—"}</b></div>
          </div>` : `
          <div class="muted" style="font-size:11px;line-height:1.45;">Korelasyon için ardışık uyku + tartı eşleşmesi toplanıyor (<b>${sleepCorr.pairs}/3</b> gün).</div>`}
      </div>
    </div>

    <div class="card" style="border-color:rgba(167,139,250,0.35);">
      <div class="row" style="margin-bottom:6px;">
        <div style="font-weight:700;font-size:13.5px;">${pregMode ? "🩺 Fzt. Dre • Haftalık Vücut Brifingi" : "🧠 Koç Jr • Haftalık Vücut Brifingi"}</div>
        <button class="btn btn-xs btn-purple" onclick="generateBodyCoachBriefing()" ${bodyBriefingBusy ? "disabled" : ""}>${bodyBriefingBusy ? "⏳ Analiz..." : "✨ Analiz Al"}</button>
      </div>
      ${bodyBriefingText ? `
        <div style="font-size:12px;line-height:1.55;white-space:pre-line;color:#e2e8f0;">${escapeHtml(bodyBriefingText)}</div>
      ` : `
        <div class="muted" style="font-size:11.5px;line-height:1.45;">Son 14 günlük kilo, LBM, FFMI, uyku, beslenme ve antrenman verini tek pakette analiz edip 3 net aksiyon verir.</div>
      `}
    </div>

    ${allLogs.length ? `
      <div class="card">
        <div style="font-weight:700;font-size:13px;margin-bottom:6px;">🕘 Son Ölçümler (${allLogs.length})</div>
        ${allLogs.slice().reverse().slice(0, 8).map(x => `
          <div class="list-item" style="font-size:12px;">
            <div>
              <b>${escapeHtml(x.date)}</b>${x.time ? ` <span class="muted" style="font-size:10.5px;">${escapeHtml(x.time)}${x.isMorning ? " 🌅" : ""}</span>` : ""} • <b>${x.effKg} kg</b>${Array.isArray(x.readings) && x.readings.length > 1 ? ` <span class="muted" style="font-size:10px;">(${x.readings.length} ölçüm)</span>` : ""}
              <div class="muted" style="font-size:11px;">${x.fatPct !== null ? `Yağ %${x.fatPct}` : ""}${x.effLbm !== null ? ` • LBM ${x.effLbm}kg` : ""}${x.visceral !== null ? ` • Visseral ${x.visceral}` : ""}${x.waistCm !== null ? ` • Bel ${x.waistCm}cm` : ""}</div>
            </div>
            <button class="btn btn-xs btn-ghost" onclick="deleteBodyLog('${escapeHtml(x.date)}')">✕</button>
          </div>`).join("")}
      </div>` : ""}
  `;
}

export function setCorrelationRange(days) {
  corrRangeDays = Number(days) === 14 ? 14 : 30;
  renderSpor();
}

export function recordWeightFromShortcut(kgRaw) {
  const cleaned = String(kgRaw || "").replace(",", ".").replace(/[^0-9.]/g, "");
  const val = Math.round(parseFloat(cleaned) * 10) / 10;
  if (!val || val < 30 || val > 250) {
    return { ok: false, msg: "⚠️ Geçerli bir kilo değeri bulunamadı (örn: 82.4)" };
  }
  const today = todayISO();
  if (!Array.isArray(state.spor.weights)) state.spor.weights = [];
  const existing = state.spor.weights.find(w => w.date === today);
  if (existing) existing.kg = val;
  else state.spor.weights.push({ date: today, kg: val });
  state.spor.weights.sort((a, b) => String(a.date).localeCompare(String(b.date)));
  saveLocal();
  pushPersonalToCloud(true);
  return { ok: true, kg: val, msg: `⚖️ ${val} kg kaydedildi!` };
}


function getUnifiedWeights() {
  const map = new Map();
  (Array.isArray(state.spor?.weights) ? state.spor.weights : []).forEach(w => {
    if (w && w.date && Number(w.kg) > 0) map.set(w.date, { date: w.date, kg: Number(w.kg) });
  });
  (Array.isArray(state.spor?.bodyLogs) ? state.spor.bodyLogs : []).forEach(b => {
    if (b && b.date && Number(b.kg) > 0) map.set(b.date, { date: b.date, kg: Number(b.kg) });
  });
  return Array.from(map.values()).sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

function buildCorrelationData(daysCount = 30) {
  const sl = ensureSleepState();
  const sleepTarget = Number(sl.targetHours) || 7.5;
  const nutTargets = state.spor.nutrition?.targets || { kcal: 2300, protein: 160, waterMl: 3000 };
  const nutDays = state.spor.nutrition?.days || {};
  const weights = getUnifiedWeights();
  const history = Array.isArray(state.spor.history) ? state.spor.history : [];

  const weightByDate = {};
  weights.forEach(w => {
    if (w && w.date && Number(w.kg) > 0) weightByDate[w.date] = Number(w.kg);
  });

  const workoutsByDate = {};
  history.forEach(h => {
    if (!h || !h.date) return;
    if (!workoutsByDate[h.date]) workoutsByDate[h.date] = { count: 0, volumeKg: 0, types: [] };
    workoutsByDate[h.date].count += 1;
    workoutsByDate[h.date].volumeKg += Number(h.volumeKg || calcSessionVolume(h.blocks) || 0);
    if (h.type) workoutsByDate[h.date].types.push(h.type);
  });

  const now = new Date();
  const series = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const nd = nutDays[iso];
    let kcal = null, protein = null, waterMl = 0;
    if (nd) {
      waterMl = Number(nd.waterMl) || 0;
      if (Array.isArray(nd.meals) && nd.meals.length > 0) {
        kcal = 0; protein = 0;
        nd.meals.forEach(m => {
          kcal += Number(m.kcal) || 0;
          protein += Number(m.protein) || 0;
        });
        kcal = Math.round(kcal);
        protein = Math.round(protein);
      }
    }
    const slEntry = sl.logs?.[iso];
    const sleepHrs = (slEntry && typeof slEntry.hours === "number") ? slEntry.hours : null;
    const wk = workoutsByDate[iso] || null;
    series.push({
      iso,
      label: `${d.getDate()}/${d.getMonth() + 1}`,
      weight: weightByDate[iso] ?? null,
      sleep: sleepHrs,
      kcal,
      protein,
      waterMl,
      workoutCount: wk ? wk.count : 0,
      volumeKg: wk ? Math.round(wk.volumeKg) : 0,
      workoutTypes: wk ? wk.types : []
    });
  }

  const avg = (arr) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  const wPoints = series.filter(x => x.weight !== null);
  const sPoints = series.filter(x => x.sleep !== null);
  const kPoints = series.filter(x => x.kcal !== null);
  const wkDays = series.filter(x => x.workoutCount > 0);
  const restDays = series.filter(x => x.workoutCount === 0);

  const weightStart = wPoints.length ? wPoints[0].weight : null;
  const weightEnd = wPoints.length ? wPoints[wPoints.length - 1].weight : null;
  const weightDelta = (wPoints.length >= 2) ? Math.round((weightEnd - weightStart) * 10) / 10 : null;
  const avgSleep = sPoints.length ? Math.round(avg(sPoints.map(x => x.sleep)) * 10) / 10 : null;
  const avgKcal = kPoints.length ? Math.round(avg(kPoints.map(x => x.kcal))) : null;
  const avgProtein = kPoints.length ? Math.round(avg(kPoints.map(x => x.protein))) : null;
  const totalVolume = wkDays.reduce((a, b) => a + b.volumeKg, 0);

  // Cross-metric comparisons
  const insights = [];

  // 1. Sleep <-> Workout volume or workout vs rest sleep
  const wkWithSleepAndVol = wkDays.filter(x => x.sleep !== null && x.volumeKg > 0);
  if (wkWithSleepAndVol.length >= 3) {
    const goodSl = wkWithSleepAndVol.filter(x => x.sleep >= 7);
    const lowSl = wkWithSleepAndVol.filter(x => x.sleep < 7);
    if (goodSl.length && lowSl.length) {
      const gAvg = Math.round(avg(goodSl.map(x => x.volumeKg)));
      const lAvg = Math.round(avg(lowSl.map(x => x.volumeKg)));
      const pct = lAvg > 0 ? Math.round(((gAvg - lAvg) / lAvg) * 100) : 0;
      insights.push({
        icon: "😴",
        title: "Uyku ↔ Antrenman Performansı",
        tone: pct >= 0 ? "green" : "amber",
        text: `7+ saat uyuduğun günlerde ort. hacim ${gAvg.toLocaleString("tr-TR")} kg, <7 saat uyuduğun günlerde ${lAvg.toLocaleString("tr-TR")} kg (${pct >= 0 ? "+" : ""}${pct}%).`
      });
    }
  } else {
    const wkSl = wkDays.filter(x => x.sleep !== null).map(x => x.sleep);
    const rsSl = restDays.filter(x => x.sleep !== null).map(x => x.sleep);
    if (wkSl.length >= 2 && rsSl.length >= 2) {
      const wa = Math.round(avg(wkSl) * 10) / 10;
      const ra = Math.round(avg(rsSl) * 10) / 10;
      const diff = Math.round((wa - ra) * 10) / 10;
      insights.push({
        icon: "😴",
        title: "Antrenman Günü Uykusu",
        tone: wa >= sleepTarget - 0.3 ? "green" : "amber",
        text: `Antrenman günlerinde ort. ${wa} sa, dinlenme günlerinde ${ra} sa uyudun (${diff >= 0 ? "+" : ""}${diff} sa).`
      });
    }
  }

  // 2. Nutrition <-> Workout day
  const wkKcal = wkDays.filter(x => x.kcal !== null);
  const rsKcal = restDays.filter(x => x.kcal !== null);
  if (wkKcal.length >= 2 && rsKcal.length >= 2) {
    const wkKA = Math.round(avg(wkKcal.map(x => x.kcal)));
    const rsKA = Math.round(avg(rsKcal.map(x => x.kcal)));
    const wkPA = Math.round(avg(wkKcal.map(x => x.protein)));
    const rsPA = Math.round(avg(rsKcal.map(x => x.protein)));
    const dK = wkKA - rsKA;
    const dP = wkPA - rsPA;
    insights.push({
      icon: "🥩",
      title: "Antrenman ↔ Beslenme Dengesi",
      tone: wkPA >= (nutTargets.protein || 150) * 0.85 ? "green" : "cyan",
      text: `Antrenman günleri ort. ${wkKA} kcal / ${wkPA}g protein; dinlenme günleri ${rsKA} kcal / ${rsPA}g protein (${dK >= 0 ? "+" : ""}${dK} kcal, ${dP >= 0 ? "+" : ""}${dP}g protein).`
    });
  }

  // 3. Calorie balance <-> Weight trend
  if (avgKcal !== null && weightDelta !== null) {
    const dailyBalance = avgKcal - (Number(nutTargets.kcal) || 2300);
    insights.push({
      icon: "⚖️",
      title: "Kalori ↔ Kilo Eğilimi",
      tone: Math.abs(weightDelta) <= 0.3 ? "cyan" : (weightDelta < 0 ? "green" : "amber"),
      text: `Günlük hedefine göre ort. ${dailyBalance >= 0 ? "+" : ""}${dailyBalance} kcal ile kilon ${daysCount} günde ${weightDelta > 0 ? "+" : ""}${weightDelta} kg (${weightStart} → ${weightEnd} kg) değişti.`
    });
  } else if (avgKcal !== null) {
    const dailyBalance = avgKcal - (Number(nutTargets.kcal) || 2300);
    insights.push({
      icon: "🔥",
      title: "Kalori Hedef Uyumu",
      tone: Math.abs(dailyBalance) <= 200 ? "green" : "amber",
      text: `${kPoints.length} kayıtlı günde ort. ${avgKcal} kcal aldın (hedef ${nutTargets.kcal} kcal, fark ${dailyBalance >= 0 ? "+" : ""}${dailyBalance} kcal).`
    });
  }

  // 4. Water & Sleep consistency
  const waterLogged = series.filter(x => x.waterMl > 0);
  if (waterLogged.length >= 3 || sPoints.length >= 3) {
    const parts = [];
    if (waterLogged.length >= 3) {
      const wHit = waterLogged.filter(x => x.waterMl >= (nutTargets.waterMl || 2500) * 0.9).length;
      const wAvgL = Math.round((avg(waterLogged.map(x => x.waterMl)) / 1000) * 10) / 10;
      parts.push(`Su ort. ${wAvgL}L (${wHit}/${waterLogged.length} gün hedef)`);
    }
    if (sPoints.length >= 3) {
      const sHit = sPoints.filter(x => x.sleep >= sleepTarget - 0.5).length;
      parts.push(`Uyku ${sHit}/${sPoints.length} gün hedefte`);
    }
    insights.push({
      icon: "💧",
      title: "Toparlanma Tutarlılığı",
      tone: "purple",
      text: parts.join(" • ")
    });
  }

  return {
    daysCount, series, sleepTarget, nutTargets,
    weightStart, weightEnd, weightDelta, weightCount: wPoints.length,
    avgSleep, sleepCount: sPoints.length,
    avgKcal, avgProtein, kcalCount: kPoints.length,
    workoutDays: wkDays.length, totalVolume,
    insights
  };
}

function renderCorrelationSvg(data) {
  const { series, nutTargets } = data;
  const W = 320, H = 138, padL = 10, padR = 10, padT = 14, padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const n = series.length;
  const xAt = (i) => padL + (n > 1 ? (i / (n - 1)) * innerW : innerW / 2);

  const wVals = series.map(s => s.weight).filter(v => v !== null);
  const sVals = series.map(s => s.sleep).filter(v => v !== null);
  const kVals = series.map(s => s.kcal).filter(v => v !== null);
  const hasAny = wVals.length || sVals.length || kVals.length || data.workoutDays > 0;

  if (!hasAny) {
    return `<div class="muted" style="text-align:center;padding:24px 8px;font-size:12px;">Henüz bu dönem için kilo, uyku, beslenme veya antrenman kaydı yok.</div>`;
  }

  const normY = (val, minV, maxV) => {
    if (maxV - minV < 0.01) return padT + innerH * 0.5;
    const t = (val - minV) / (maxV - minV);
    return padT + innerH - t * innerH;
  };

  // Calorie soft bars
  const maxK = Math.max(Number(nutTargets.kcal) || 2300, ...(kVals.length ? kVals : [2300])) * 1.1;
  const barW = Math.max(4, Math.floor(innerW / Math.max(n, 1)) - 2);
  const kcalBars = series.map((s, i) => {
    if (s.kcal === null) return "";
    const h = Math.max(3, (s.kcal / maxK) * innerH);
    const x = xAt(i) - barW / 2;
    const y = padT + innerH - h;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW}" height="${h.toFixed(1)}" rx="2" fill="rgba(16,185,129,0.28)" />`;
  }).join("");

  // Sleep polyline (range 4..10 or actual min/max)
  const sMin = sVals.length ? Math.min(5, Math.min(...sVals) - 0.5) : 5;
  const sMax = sVals.length ? Math.max(9, Math.max(...sVals) + 0.5) : 9;
  const sleepPts = series.map((s, i) => s.sleep !== null ? `${xAt(i).toFixed(1)},${normY(s.sleep, sMin, sMax).toFixed(1)}` : null).filter(Boolean);
  const sleepLine = sleepPts.length >= 2
    ? `<polyline fill="none" stroke="#a78bfa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${sleepPts.join(" ")}" />`
    : "";
  const sleepDots = series.map((s, i) => s.sleep !== null
    ? `<circle cx="${xAt(i).toFixed(1)}" cy="${normY(s.sleep, sMin, sMax).toFixed(1)}" r="2.6" fill="#a78bfa" />`
    : "").join("");

  // Weight polyline
  const wMin = wVals.length ? Math.min(...wVals) - 0.5 : 70;
  const wMax = wVals.length ? Math.max(...wVals) + 0.5 : 80;
  const weightPts = series.map((s, i) => s.weight !== null ? `${xAt(i).toFixed(1)},${normY(s.weight, wMin, wMax).toFixed(1)}` : null).filter(Boolean);
  const weightLine = weightPts.length >= 2
    ? `<polyline fill="none" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" points="${weightPts.join(" ")}" />`
    : "";
  const weightDots = series.map((s, i) => s.weight !== null
    ? `<circle cx="${xAt(i).toFixed(1)}" cy="${normY(s.weight, wMin, wMax).toFixed(1)}" r="3.2" fill="#f59e0b" stroke="#0f172a" stroke-width="1" />`
    : "").join("");

  // Workout markers along bottom strip
  const wkMarkers = series.map((s, i) => s.workoutCount > 0
    ? `<circle cx="${xAt(i).toFixed(1)}" cy="${(H - 12).toFixed(1)}" r="3.2" fill="#38bdf8" />`
    : "").join("");

  const firstLbl = series[0]?.label || "";
  const midLbl = series[Math.floor(n / 2)]?.label || "";
  const lastLbl = series[n - 1]?.label || "";

  return `
    <div class="corr-svg-wrap">
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;">
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="rgba(255,255,255,0.06)" stroke-dasharray="3,3" />
        <line x1="${padL}" y1="${padT + innerH * 0.5}" x2="${W - padR}" y2="${padT + innerH * 0.5}" stroke="rgba(255,255,255,0.06)" stroke-dasharray="3,3" />
        <line x1="${padL}" y1="${padT + innerH}" x2="${W - padR}" y2="${padT + innerH}" stroke="rgba(255,255,255,0.12)" />
        ${kcalBars}
        ${sleepLine}${sleepDots}
        ${weightLine}${weightDots}
        ${wkMarkers}
        <text x="${padL}" y="${H - 2}" fill="#64748b" font-size="9">${firstLbl}</text>
        <text x="${W / 2}" y="${H - 2}" fill="#64748b" font-size="9" text-anchor="middle">${midLbl}</text>
        <text x="${W - padR}" y="${H - 2}" fill="#64748b" font-size="9" text-anchor="end">${lastLbl}</text>
      </svg>
    </div>
    <div class="row muted" style="margin-top:6px;font-size:11px;justify-content:flex-start;gap:10px;flex-wrap:wrap;">
      <span><b style="color:#f59e0b;">●</b> Kilo${wVals.length ? ` (${Math.min(...wVals)}–${Math.max(...wVals)} kg)` : ""}</span>
      <span><b style="color:#a78bfa;">●</b> Uyku${sVals.length ? ` (${Math.min(...sVals)}–${Math.max(...sVals)} sa)` : ""}</span>
      <span><b style="color:#10b981;">■</b> Kalori</span>
      <span><b style="color:#38bdf8;">●</b> Antrenman</span>
    </div>
  `;
}

export async function analyzeCorrelationWithAI() {
  if (corrAiBusy) return;
  const data = buildCorrelationData(corrRangeDays);
  const totalPoints = data.weightCount + data.sleepCount + data.kcalCount + data.workoutDays;
  if (totalPoints < 3) {
    showToast("AI yorumu için en az 3 gün veri kaydı gerekiyor.", { type: "info" });
    return;
  }
  corrAiBusy = true;
  corrAiRange = corrRangeDays;
  renderSpor();
  try {
    const compactSummary = {
      donemGun: data.daysCount,
      kilo: { ilk: data.weightStart, son: data.weightEnd, degisimKg: data.weightDelta, olcumSayisi: data.weightCount },
      uyku: { ortalamaSaat: data.avgSleep, hedefSaat: data.sleepTarget, kayitGun: data.sleepCount },
      beslenme: { ortKcal: data.avgKcal, hedefKcal: data.nutTargets.kcal, ortProteinG: data.avgProtein, hedefProteinG: data.nutTargets.protein, kayitGun: data.kcalCount },
      antrenman: { gunSayisi: data.workoutDays, toplamHacimKg: data.totalVolume },
      bulgular: data.insights.map(i => `${i.title}: ${i.text}`)
    };
    const prompt = `Sen bir spor ve beslenme analistisin. Aşağıdaki son ${data.daysCount} günlük kişisel özet veriyi incele ve Türkçe olarak TAM 3 kısa, somut, uygulanabilir madde yaz (her madde max 1-2 cümle, başında uygun emoji olsun, tıbbi tanı koyma, klişe cümle kurma). Veri:
${JSON.stringify(compactSummary)}`;
    const reply = await callGemini(prompt, { preferLite: true, fast: true, maxOutputTokens: 320 });
    corrAiText = String(reply || "").trim();
  } catch (err) {
    showToast("AI yorumu alınamadı: " + (err?.message || "Hata"), { type: "error" });
  } finally {
    corrAiBusy = false;
    renderSpor();
  }
}

function renderKorelasyonHtml() {
  const data = buildCorrelationData(corrRangeDays);
  const wDeltaStr = data.weightDelta !== null
    ? `${data.weightDelta > 0 ? "+" : ""}${data.weightDelta} kg`
    : (data.weightEnd ? `${data.weightEnd} kg` : "—");
  const slDiff = data.avgSleep !== null ? Math.round((data.avgSleep - data.sleepTarget) * 10) / 10 : null;
  const slSub = slDiff !== null ? `Hedef ${data.sleepTarget}s (${slDiff >= 0 ? "+" : ""}${slDiff}s)` : "Uyku kaydı yok";

  return `
    <div class="card">
      <div class="row" style="margin-bottom:10px;">
        <div style="font-weight:700;">🧬 Kilo • Uyku • Spor • Kalori</div>
        <div class="row" style="gap:4px;">
          <button class="btn btn-xs ${corrRangeDays === 14 ? "btn-purple" : "btn-ghost"}" onclick="setCorrelationRange(14)">14 Gün</button>
          <button class="btn btn-xs ${corrRangeDays === 30 ? "btn-purple" : "btn-ghost"}" onclick="setCorrelationRange(30)">30 Gün</button>
        </div>
      </div>

      <div class="corr-kpi-grid">
        <div class="corr-kpi">
          <div class="corr-kpi-lbl">⚖️ Kilo Değişimi</div>
          <div class="corr-kpi-val" style="color:#f59e0b;">${escapeHtml(wDeltaStr)}</div>
          <div class="corr-kpi-sub">${data.weightEnd ? `Son: ${data.weightEnd} kg (${data.weightCount} ölçüm)` : "Tartı ekle"}</div>
        </div>
        <div class="corr-kpi">
          <div class="corr-kpi-lbl">😴 Uyku Ort.</div>
          <div class="corr-kpi-val" style="color:#a78bfa;">${data.avgSleep !== null ? `${data.avgSleep} sa` : "—"}</div>
          <div class="corr-kpi-sub">${escapeHtml(slSub)}</div>
        </div>
        <div class="corr-kpi">
          <div class="corr-kpi-lbl">🔥 Kalori / Protein</div>
          <div class="corr-kpi-val" style="color:#10b981;">${data.avgKcal !== null ? `${data.avgKcal}` : "—"}</div>
          <div class="corr-kpi-sub">${data.avgProtein !== null ? `Ort. ${data.avgProtein}g protein (${data.kcalCount}g)` : "Öğün kaydı yok"}</div>
        </div>
        <div class="corr-kpi">
          <div class="corr-kpi-lbl">🏋️ Antrenman</div>
          <div class="corr-kpi-val" style="color:#38bdf8;">${data.workoutDays} gün</div>
          <div class="corr-kpi-sub">${data.totalVolume > 0 ? `${(data.totalVolume / 1000).toFixed(1)} ton hacim` : "Aktivite takibi"}</div>
        </div>
      </div>

      ${renderCorrelationSvg(data)}
    </div>

    <div class="card">
      <div class="row" style="margin-bottom:8px;">
        <div style="font-weight:700;">🔍 Çapraz Korelasyon Bulguları</div>
        <span class="badge cyan">Anlık • 0 ₺</span>
      </div>
      ${data.insights.length ? data.insights.map(ins => `
        <div class="corr-insight">
          <div class="corr-insight-title">${ins.icon} ${escapeHtml(ins.title)}</div>
          <div class="muted" style="font-size:12px;line-height:1.45;">${escapeHtml(ins.text)}</div>
        </div>
      `).join("") : `
        <div class="muted" style="font-size:12px;line-height:1.5;margin-bottom:10px;">
          Korelasyon çıkarımı için son ${data.daysCount} günde en az birkaç tartı, uyku ve öğün kaydı gerekiyor. Siri kestirmeleriyle 2 saniyede kaydedebilirsin.
        </div>
        <div class="row" style="gap:6px;">
          <button class="btn btn-xs btn-green" style="flex:1;" onclick="setSporTab('beslenme')">🍽️ Beslenme Ekle</button>
          <button class="btn btn-xs btn-purple" style="flex:1;" onclick="openSettings()">⚡ Kestirme Kur</button>
        </div>
      `}
    </div>

    <div class="card">
      <div class="row" style="margin-bottom:8px;">
        <div style="font-weight:700;">✨ AI Kişisel Performans Yorumu</div>
        <button class="btn btn-xs btn-purple" onclick="analyzeCorrelationWithAI()" ${corrAiBusy ? "disabled" : ""}>
          ${corrAiBusy ? "⏳ Analiz..." : (corrAiText && corrAiRange === corrRangeDays ? "🔄 Yenile" : "✨ Yorumla")}
        </button>
      </div>
      ${corrAiText && corrAiRange === corrRangeDays ? `
        <div style="font-size:12.5px;line-height:1.55;white-space:pre-line;color:var(--text);">${escapeHtml(corrAiText)}</div>
      ` : `
        <div class="muted" style="font-size:12px;line-height:1.45;">
          Son ${corrRangeDays} günün kilo, uyku, kalori ve antrenman özetini tek tıkla Gemini'ye yorumlat.
        </div>
      `}
    </div>
  `;
}

export function setSporTab(tab) {
  currentSporTab = tab;
  ["ozet","aktif","vucut","beslenme","analitik","gecmis","hoca"].forEach(t => {
    const el = document.getElementById("sporTab-" + t);
    if (el) el.classList.toggle("active", t === tab);
  });
  renderSpor();
}

export function startWorkoutSession(type) {
  if (state.spor.activeSession) {
    if (!confirm("Devam eden bir antrenman var. Onu iptal edip yenisini başlatmak istiyor musun?")) return;
  }
  let blocks = [];
  let title = "Serbest Antrenman";
  if (WORKOUT_TEMPLATES[type]) {
    title = WORKOUT_META[type]?.title || `Üst Vücut ${type}`;
    blocks = WORKOUT_TEMPLATES[type].map(b => ({
      id: b.id, type: b.type, label: b.label || "", rest: b.rest,
      items: b.items.map(it => {
        const plan = getPlannedSets(it, b.type);
        return {
          id: it.id, code: it.code || "", name: it.name, repsTarget: it.reps,
          setsTarget: plan.sets, setsNote: plan.note,
          alts: [...(it.alts || [it.name])],
          sets: Array.from({ length: plan.sets }, () => ({ kg: "", reps: "", done: false }))
        };
      })
    }));
  }
  state.spor.activeSession = { id: Date.now(), date: todayISO(), startedAt: Date.now(), type, title, blocks };
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  setSporTab("aktif");
}

export function quickLogActivity(type) {
  const label = type === "Pilates" ? "Reformer Pilates (1 Saat)" : "Voleybol (2 Saat)";
  state.spor.history.unshift({ id: Date.now(), date: todayISO(), type, title: label, blocks: [] });
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
}

export function quickLogPregnancyActivity(type, mins = 20) {
  const m = Math.max(5, Math.min(180, Number(mins) || 20));
  const labelMap = {
    Yuruyus: `🚶‍♀️ Yürüyüş (${m} dk)`,
    Pilates: `🧘‍♀️ Hamile Pilatesi / Yoga (${m} dk)`,
    Esneme: `💆‍♀️ Bel-Sırt & Bacak Esneme (${m} dk)`,
    Nefes: `🫁 Nefes & Pelvik Taban (${m} dk)`
  };
  const title = labelMap[type] || `✨ Hafif Hareket (${m} dk)`;
  state.spor.history.unshift({
    id: Date.now(),
    date: todayISO(),
    type: type || "Yuruyus",
    title,
    durationMin: m,
    pregnancySafe: true,
    blocks: []
  });
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
  showToast(`✅ ${title} kaydedildi!`, { type: "success" });
}

export function startPregnancyRoutine(routineId) {
  const r = PREGNANCY_ROUTINES.find(x => x.id === routineId) || PREGNANCY_ROUTINES[0];
  if (!r) return;
  if (state.spor.activeSession && !confirm("Devam eden bir rutin var. Yenisini başlatmak istiyor musun?")) return;
  state.spor.activeSession = {
    id: Date.now(),
    date: todayISO(),
    startedAt: Date.now(),
    type: r.type,
    routineId: r.id,
    icon: r.icon,
    title: `${r.icon} ${r.title}`,
    durationMin: r.durationMin,
    isPregnancyRoutine: true,
    steps: r.steps.map(st => ({ ...st, done: false })),
    blocks: []
  };
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  setSporTab("aktif");
}

export function togglePregnancyStep(idx) {
  const sess = state.spor.activeSession;
  if (!sess || !sess.isPregnancyRoutine || !Array.isArray(sess.steps) || !sess.steps[idx]) return;
  sess.steps[idx].done = !sess.steps[idx].done;
  saveLocal();
  renderSpor();
}

export function finishPregnancyRoutine() {
  const sess = state.spor.activeSession;
  if (!sess || !sess.isPregnancyRoutine) return;
  const doneSteps = (sess.steps || []).filter(s => s.done).length;
  const totalSteps = (sess.steps || []).length;
  const elapsedMin = Math.max(sess.durationMin || 5, Math.round((Date.now() - (sess.startedAt || Date.now())) / 60000));
  state.spor.history.unshift({
    id: sess.id || Date.now(),
    date: sess.date || todayISO(),
    type: sess.type || "Esneme",
    title: `${sess.title} (${doneSteps}/${totalSteps} hareket)`,
    durationMin: sess.durationMin || elapsedMin,
    pregnancySafe: true,
    blocks: []
  });
  state.spor.activeSession = null;
  stopTimer();
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  showToast(`🌸 ${sess.title} tamamlandı! Harikasın.`, { type: "success" });
  setSporTab("ozet");
}

export function updateActiveSet(bIdx, iIdx, sIdx, field, val) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  sess.blocks[bIdx].items[iIdx].sets[sIdx][field] = val;
  saveLocal();
  pushPersonalToCloud();
}

export function toggleActiveSetDone(bIdx, iIdx, sIdx, restSec, btnEl) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const setObj = sess.blocks[bIdx].items[iIdx].sets[sIdx];
  setObj.done = !setObj.done;
  saveLocal();
  pushPersonalToCloud();
  if (btnEl && btnEl.classList) {
    btnEl.classList.toggle("done", setObj.done);
  } else {
    renderSpor();
  }
  if (setObj.done && restSec) startTimer(restSec);
}

export function addSetToExercise(bIdx, iIdx) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const sets = sess.blocks[bIdx].items[iIdx].sets;
  sets.push({ kg: "", reps: "", done: false });
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

export function removeSetFromExercise(bIdx, iIdx) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const sets = sess.blocks[bIdx].items[iIdx].sets;
  if (sets.length <= 1) return;
  sets.pop();
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

export function openAltModal(bIdx, iIdx) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  altTarget = { bIdx, iIdx };
  const ex = sess.blocks[bIdx].items[iIdx];
  const alts = ex.alts && ex.alts.length ? ex.alts : [ex.name];
  document.getElementById("altList").innerHTML = alts.map(name => `
    <button class="btn ${name === ex.name ? 'btn-green' : 'btn-ghost'}" style="margin-bottom:8px;justify-content:flex-start;" onclick="selectAltEncoded('${encodeURIComponent(name)}')">
      ${name === ex.name ? '✓ ' : ''}${escapeHtml(name)}
    </button>`).join("");
  document.getElementById("customAltInput").value = "";
  document.getElementById("altModal").classList.remove("hidden");
}

export function closeAltModal() {
  document.getElementById("altModal").classList.add("hidden");
  altTarget = null;
}

export function selectAltEncoded(encodedName) { selectAlt(decodeURIComponent(encodedName)); }

function selectAlt(newName) {
  if (!altTarget || !state.spor.activeSession) return;
  const ex = state.spor.activeSession.blocks[altTarget.bIdx].items[altTarget.iIdx];
  if (newName !== ex.name) ex.setsNote = "";
  ex.name = newName;
  if (!ex.alts.includes(newName)) ex.alts.push(newName);
  saveLocal();
  pushPersonalToCloud();
  closeAltModal();
  renderSpor();
}

export function applyCustomAlt() {
  const val = document.getElementById("customAltInput").value.trim();
  if (!val) return;
  selectAlt(val);
}

export function addExtraExercise() {
  const input = document.getElementById("extraExName");
  const name = input.value.trim();
  if (!name || !state.spor.activeSession) return;
  state.spor.activeSession.blocks.push({
    id: "extra_" + Date.now(), type: "single", label: "Ekstra Hareket", rest: 90,
    items: [{
      id: "ex_" + encodeURIComponent(exerciseKey(name)),
      code: "+", name, repsTarget: "8-12", setsTarget: 3, alts: [name],
      sets: [{ kg: "", reps: "", done: false }, { kg: "", reps: "", done: false }, { kg: "", reps: "", done: false }]
    }]
  });
  input.value = "";
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

export function finishWorkoutSession() {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const prevRecords = getAllExerciseRecords();
  const prs = [];
  (sess.blocks || []).forEach(b => b.items.forEach(it => {
    let sessMax1RM = 0;
    (it.sets || []).forEach(s => {
      const e1 = calcEpley1RM(s.kg, s.reps);
      if (e1 > sessMax1RM) sessMax1RM = e1;
    });
    const oldBest = prevRecords[it.name]?.best1RM || 0;
    if (sessMax1RM > 0 && oldBest > 0 && sessMax1RM > oldBest) {
      prs.push(`${it.name} (1RM: ${sessMax1RM} kg)`);
    }
  }));

  const mins = Math.max(1, Math.round((Date.now() - (sess.startedAt || Date.now())) / 60000));
  const volumeKg = calcSessionVolume(sess.blocks);
  state.spor.history.unshift({
    id: sess.id, date: sess.date || todayISO(), type: sess.type,
    title: sess.title, durationMin: mins, volumeKg, prs, blocks: sess.blocks
  });
  state.spor.activeSession = null;
  stopTimer();
  saveLocal();
  pushPersonalToCloud();
  logOlay("spor", "antrenman", sess.title || "Antrenman", `${mins} dk • ${volumeKg.toLocaleString("tr-TR")} kg${prs.length ? " • " + prs.length + " yeni rekor" : ""}`);
  onHomeRefresh();
  setSporTab("ozet");
  const wsAfter = getWeeklyStats();
  const stAfter = getWeeklyStreak();
  let completedSets = 0;
  (sess.blocks || []).forEach(b => (b.items || []).forEach(it => {
    (it.sets || []).forEach(s => { if (s.done || (s.kg && s.reps)) completedSets++; });
  }));
  const bodyEl = document.getElementById("workoutSummaryBody");
  const modalEl = document.getElementById("workoutSummaryModal");
  if (bodyEl && modalEl) {
    bodyEl.innerHTML = `
      <div style="text-align:center;margin-bottom:14px;">
        <div style="font-size:34px;margin-bottom:4px;">${prs.length ? "🏆" : "💪"}</div>
        <div style="font-size:17px;font-weight:800;">${escapeHtml(sess.title)}</div>
        <div class="muted" style="margin-top:2px;">Harika iş çıkardın! Antrenman kaydedildi.</div>
      </div>
      <div class="grid-2" style="gap:8px;margin-bottom:12px;">
        <div class="macro-box"><div class="macro-lbl">Süre</div><div class="macro-val">${mins} dk</div></div>
        <div class="macro-box"><div class="macro-lbl">Toplam Hacim</div><div class="macro-val" style="color:#6ee7b7;">${volumeKg.toLocaleString("tr-TR")} kg</div></div>
        <div class="macro-box"><div class="macro-lbl">Tamamlanan Set</div><div class="macro-val">${completedSets}</div></div>
        <div class="macro-box"><div class="macro-lbl">Haftalık Kota</div><div class="macro-val" style="color:#fcd34d;">${wsAfter.doneTotal}/${wsAfter.goalTotal}</div></div>
      </div>
      ${stAfter.streak > 0 ? `<div class="section-box" style="text-align:center;border-color:rgba(245,158,11,0.45);background:rgba(245,158,11,0.09);margin-bottom:10px;font-weight:700;color:#fcd34d;">🔥 ${stAfter.streak} Haftalık Seri Devam Ediyor!</div>` : ""}
      ${prs.length ? `<div class="section-box" style="border-color:rgba(16,185,129,0.5);background:rgba(16,185,129,0.1);margin-bottom:10px;">
        <div style="font-weight:700;color:#6ee7b7;margin-bottom:4px;">🏆 Yeni Rekorlar (PR):</div>
        ${prs.map(p => `<div style="font-size:13px;">• ${escapeHtml(p)}</div>`).join("")}
      </div>` : ""}`;
    modalEl.classList.remove("hidden");
  } else {
    showToast(`✅ Antrenman kaydedildi (${mins} dk, ${volumeKg.toLocaleString("tr-TR")} kg)`, { type: "success" });
  }
}

export function cancelWorkoutSession() {
  if (!confirm("Bu antrenmanı kaydetmeden iptal etmek istiyor musun?")) return;
  state.spor.activeSession = null;
  stopTimer();
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  setSporTab("ozet");
}

export function deleteHistoryItem(id) {
  const idx = state.spor.history.findIndex(h => h.id === id);
  if (idx === -1) return;
  const removed = state.spor.history.splice(idx, 1)[0];
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
  showToast("Antrenman kaydı silindi.", {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      state.spor.history.splice(idx, 0, removed);
      saveLocal();
      pushPersonalToCloud();
      onHomeRefresh();
      renderSpor();
    }
  });
}

function tickTimer() {
  if (!timerEndAt) return;
  const remaining = Math.ceil((timerEndAt - Date.now()) / 1000);
  timerSeconds = Math.max(0, remaining);
  updateTimerText();
  if (timerSeconds <= 0) {
    clearInterval(timerInterval);
    timerInterval = null;
    timerEndAt = 0;
    const disp = document.getElementById("timerDisplay");
    if (disp) disp.textContent = "Süre Doldu!";
    playTimerChime();
  }
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && timerEndAt > 0) tickTimer();
});

export function startTimer(sec) {
  unlockAudio();
  clearInterval(timerInterval);
  timerSeconds = sec;
  timerEndAt = Date.now() + sec * 1000;
  const bar = document.getElementById("timerBar");
  const muteBtn = document.getElementById("timerMuteBtn");
  if (bar) bar.classList.remove("hidden");
  if (muteBtn) muteBtn.textContent = state.spor.timerMuted ? "🔇" : "🔊";
  updateTimerText();
  timerInterval = setInterval(tickTimer, 500);
}

export function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  timerEndAt = 0;
  const bar = document.getElementById("timerBar");
  if (bar) bar.classList.add("hidden");
}

function updateTimerText() {
  const m = String(Math.floor(Math.max(0, timerSeconds) / 60)).padStart(2, "0");
  const s = String(Math.max(0, timerSeconds) % 60).padStart(2, "0");
  const disp = document.getElementById("timerDisplay");
  if (disp) disp.textContent = `${m}:${s}`;
}

export function addWeight() {
  const inp = document.getElementById("weightInput");
  const val = parseFloat(inp ? inp.value : "");
  if (!val) return;
  if (inp) inp.value = "";
  state.spor.weights.push({ date: todayISO(), kg: val });
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

function renderActiveExercise(ex, bIdx, iIdx, restSec, prevRecords) {
  const last = getExerciseLogs(ex.name)[0] || null;
  const lastText = last ? last.sets.map(x => `${x.kg || "-"}×${x.reps || "-"}`).join(", ") : "";
  const target = `${ex.setsTarget ? ex.setsTarget + " set × " : ""}${ex.repsTarget} tekrar`;
  const overload = getOverloadSuggestion(ex);
  const oldBest = prevRecords[ex.name]?.best1RM || 0;
  let currentBest1RM = 0;
  ex.sets.forEach(s => { const e1 = calcEpley1RM(s.kg, s.reps); if (e1 > currentBest1RM) currentBest1RM = e1; });
  const isPR = currentBest1RM > 0 && oldBest > 0 && currentBest1RM > oldBest;

  const rows = ex.sets.map((s, sIdx) => `
    <div class="set-row">
      <span class="muted">Set ${sIdx + 1}</span>
      <input type="number" inputmode="decimal" step="0.5" placeholder="${escapeHtml(last?.sets[Math.min(sIdx, last.sets.length - 1)]?.kg || "")} kg" value="${s.kg || ''}" oninput="updateActiveSet(${bIdx},${iIdx},${sIdx},'kg',this.value)" />
      <input type="number" inputmode="numeric" placeholder="${escapeHtml(ex.repsTarget)}" value="${s.reps || ''}" oninput="updateActiveSet(${bIdx},${iIdx},${sIdx},'reps',this.value)" />
      <button type="button" class="check-btn ${s.done ? 'done' : ''}" onclick="toggleActiveSetDone(${bIdx},${iIdx},${sIdx},${restSec},this)">✓</button>
    </div>`).join("");

  return `
    <div class="ex-block">
      <div class="row" style="align-items:flex-start;">
        <div style="flex:1;">
          <div style="font-weight:600;font-size:14px;">
            ${ex.code ? `<span class="badge superset">${escapeHtml(ex.code)}</span> ` : ""}${escapeHtml(ex.name)}
            ${isPR ? `<span class="pr-tag">🏆 YENİ PR!</span>` : ""}
          </div>
          <div style="margin-top:3px;font-size:12.5px;font-weight:600;">🎯 Bugün: ${escapeHtml(target)}</div>
          ${ex.setsNote ? `<div class="muted" style="font-size:11px;">${escapeHtml(ex.setsNote)}</div>` : ""}
          ${last ? `<div class="muted" style="margin-top:2px;font-size:11.5px;">Geçen (${formatShortDate(last.date)}): ${escapeHtml(lastText)}${oldBest ? ` • 1RM ${oldBest} kg` : ""}</div>` : ""}
          ${overload ? `<button type="button" class="badge ${overload.inc > 0 ? "green" : "amber"}" style="margin-top:5px;cursor:pointer;" onclick="applyOverloadWeight(${bIdx},${iIdx},${overload.nextKg})">${overload.inc > 0 ? "⬆️ +" : "⬇️ "}${overload.inc} kg dene (${overload.nextKg} kg)</button>` : ""}
        </div>
        <button class="btn btn-xs btn-ghost" onclick="openAltModal(${bIdx},${iIdx})">🔄 Değiştir</button>
      </div>
      ${rows}
      <div style="display:flex;gap:6px;margin-top:8px;">
        <button class="btn btn-xs btn-ghost" onclick="addSetToExercise(${bIdx},${iIdx})">+ Set Ekle</button>
        ${ex.sets.length > 1 ? `<button class="btn btn-xs btn-ghost" onclick="removeSetFromExercise(${bIdx},${iIdx})">- Set Sil</button>` : ""}
      </div>
    </div>`;
}

function renderHeatmap84() {
  const map = {};
  state.spor.history.forEach(h => {
    if (!map[h.date]) map[h.date] = new Set();
    map[h.date].add(h.type);
  });
  const today = new Date();
  const cells = [];
  let activeDays = 0;
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const off = d.getTimezoneOffset();
    const iso = new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
    const types = map[iso];
    let cls = "hm-cell";
    let title = formatShortDate(iso);
    if (types && types.size) {
      activeDays++;
      if (types.size > 1) cls += " hm-multi";
      else if (types.has("Pilates")) cls += " hm-pilates";
      else if (types.has("Voleybol") || types.has("Esneme") || types.has("Nefes")) cls += " hm-volley";
      else cls += " hm-gym";
      title += ": " + [...types].join(", ");
    }
    if (i === 0) cls += " hm-today";
    cells.push(`<div class="${cls}" title="${escapeHtml(title)}"></div>`);
  }
  return { html: `<div class="heatmap-grid">${cells.join("")}</div>`, activeDays };
}

function renderSvgLineChart(points, strokeColor = "#3b82f6", unit = "kg") {
  if (!points || points.length < 2) {
    return `<div class="muted" style="font-size:12px;padding:8px 0;">Trend grafiği için en az 2 farklı gün ölçümü gerekli.</div>`;
  }
  const vals = points.map(p => Number(p.val));
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const spread = rawMax - rawMin;
  const pad = Math.max(spread * 0.28, unit === "%" ? 0.5 : 0.35);
  const yMin = rawMin - pad;
  const yMax = rawMax + pad;
  const ySpan = (yMax - yMin) || 1;

  const W = 340, H = 168;
  const padL = 42, padR = 16, padT = 22, padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const coords = points.map((p, i) => {
    const x = padL + (i / (points.length - 1)) * plotW;
    const y = padT + (1 - (Number(p.val) - yMin) / ySpan) * plotH;
    return { x, y, val: Number(p.val), date: p.date };
  });

  const gradId = `lg_${strokeColor.replace(/[^a-z0-9]/gi, "")}_${points.length}`;
  const poly = coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const area = `${coords[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} ${poly} ${coords[coords.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)}`;

  const yTicks = [yMax, (yMax + yMin) / 2, yMin];
  const gridHtml = yTicks.map(tv => {
    const yy = padT + (1 - (tv - yMin) / ySpan) * plotH;
    return `
      <line x1="${padL}" y1="${yy.toFixed(1)}" x2="${W - padR}" y2="${yy.toFixed(1)}" stroke="rgba(148,163,184,0.18)" stroke-dasharray="3,3" stroke-width="1" />
      <text x="${padL - 6}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="9.5" font-weight="600">${tv.toFixed(1)}</text>`;
  }).join("");

  const xStep = coords.length <= 5 ? 1 : Math.ceil((coords.length - 1) / 4);
  const xLabelsHtml = coords.map((c, i) => {
    const isEdge = i === 0 || i === coords.length - 1;
    if (!isEdge && (i % xStep !== 0 || (coords.length - 1 - i) < xStep * 0.6)) return "";
    const anchor = i === 0 ? "start" : (i === coords.length - 1 ? "end" : "middle");
    return `<text x="${c.x.toFixed(1)}" y="${H - 7}" text-anchor="${anchor}" fill="#94a3b8" font-size="9.5" font-weight="600">${escapeHtml(formatShortDate(c.date))}</text>`;
  }).join("");

  const minIdx = vals.indexOf(rawMin);
  const maxIdx = vals.indexOf(rawMax);
  const dotsHtml = coords.map((c, i) => {
    const isLast = i === coords.length - 1;
    const showVal = coords.length <= 7 || i === 0 || isLast || i === minIdx || i === maxIdx;
    const valAnchor = i === 0 ? "start" : (isLast ? "end" : "middle");
    const labelY = c.y < padT + 14 ? c.y + 14 : c.y - 8;
    return `
      ${isLast ? `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="7" fill="${strokeColor}" opacity="0.22" />` : ""}
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isLast ? 4.2 : 3.2}" fill="${strokeColor}" stroke="#0f172a" stroke-width="1.5" />
      ${showVal ? `<text x="${c.x.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="${valAnchor}" fill="${isLast ? "#f8fafc" : "#cbd5e1"}" font-size="${isLast ? "10" : "9"}" font-weight="${isLast ? "800" : "600"}">${c.val.toFixed(1)}</text>` : ""}`;
  }).join("");

  const first = coords[0], last = coords[coords.length - 1];
  const delta = Math.round((last.val - first.val) * 10) / 10;
  const deltaSign = delta > 0 ? "+" : "";
  const isDropGood = (unit === "kg" && strokeColor !== "#10b981") || strokeColor === "#f43f5e";
  const deltaColor = delta === 0 ? "#94a3b8" : ((isDropGood ? delta < 0 : delta > 0) ? "#34d399" : "#fbbf24");

  return `
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:172px;display:block;overflow:visible;">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${strokeColor}" stop-opacity="0.28" />
          <stop offset="100%" stop-color="${strokeColor}" stop-opacity="0.01" />
        </linearGradient>
      </defs>
      ${gridHtml}
      <polygon fill="url(#${gradId})" points="${area}" />
      <polyline fill="none" stroke="${strokeColor}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />
      ${dotsHtml}
      ${xLabelsHtml}
    </svg>
    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.07);font-size:11px;flex-wrap:wrap;">
      <span class="muted">En Düşük: <b style="color:#e2e8f0;">${rawMin.toFixed(1)} ${unit}</b></span>
      <span class="muted">En Yüksek: <b style="color:#e2e8f0;">${rawMax.toFixed(1)} ${unit}</b></span>
      <span style="font-weight:700;color:${deltaColor};">Değişim: ${deltaSign}${delta.toFixed(1)} ${unit}</span>
    </div>`;
}

export function renderSpor() {
  const box = document.getElementById("spor-content");
  if (!box) return;
  preserveInputsDuring(box, () => renderSporInner(box));
}

function renderSporInner(box) {
  const pregMode = isPregnancySportsMode();
  const hocaTabBtn = document.getElementById("sporTab-hoca");
  if (hocaTabBtn) hocaTabBtn.textContent = pregMode ? "🩺 Fzt. Dre" : "🏋️‍♂️ Koç Jr";

  if (currentSporTab === "ozet") {
    const ws = getWeeklyStats();
    if (pregMode) {
      const pct = Math.min(100, Math.round((ws.doneTotal / (ws.goalTotal || 5)) * 100));
      const pregInfo = getPregnancyInfo();
      const wkBadge = pregInfo ? `${pregInfo.weeks}. Hafta` : "Gebelik Modu";
      const dayIdx = new Date().getDay() % PREGNANCY_ROUTINES.length;
      const suggested = PREGNANCY_ROUTINES[dayIdx];
      const sess = state.spor.activeSession;
      const activeBanner = sess ? `
        <div class="card" style="border-color:rgba(244,114,182,0.55);background:rgba(244,114,182,0.1);">
          <div class="row">
            <div>
              <div class="badge rose">Devam Eden Rutin</div>
              <div style="font-weight:700;margin-top:4px;">${escapeHtml(sess.title)}</div>
            </div>
            <button class="btn btn-sm btn-green" onclick="setSporTab('aktif')">Devam Et</button>
          </div>
        </div>` : "";
      const todayActs = state.spor.history.filter(h => h.date === todayISO());

      box.innerHTML = `
        ${activeBanner}
        <div class="card" style="background:linear-gradient(135deg,rgba(244,114,182,0.14),rgba(139,92,246,0.10));border-color:rgba(244,114,182,0.32);">
          <div class="row">
            <div>
              <div class="badge rose">🤰 ${wkBadge} • Hareket</div>
              <div style="font-size:17px;font-weight:800;margin-top:5px;">Haftada ${ws.doneTotal} / ${ws.goalTotal} Aktif Gün</div>
              <div class="muted" style="font-size:12px;margin-top:2px;">Bu hafta toplam <b>${ws.totalMinutes || 0} dk</b> hafif hareket • ${ws.sessionCount || 0} kayıt</div>
            </div>
            <button class="btn btn-xs btn-ghost" onclick="openTargetsModal()">⚙️ Hedefler</button>
          </div>
          <div class="progress-track" style="margin-top:10px;"><div class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg,#f472b6,#a78bfa);"></div></div>
          ${todayActs.length ? `<div style="margin-top:8px;font-size:11.5px;color:#86efac;">✨ Bugün: ${todayActs.map(a => escapeHtml(a.title)).join(" • ")}</div>` : `<div class="muted" style="margin-top:8px;font-size:11.5px;">Bugün kendine iyi gelecek kısa bir yürüyüş veya esneme seçebilirsin.</div>`}
        </div>

        <div class="card">
          <div style="font-weight:700;margin-bottom:8px;">⚡ Tek Dokunuşla Hızlı Kayıt</div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:6px;">🚶‍♀️ Yürüyüş</div>
          <div class="row" style="gap:6px;margin-bottom:10px;">
            <button class="btn btn-sm btn-cyan" style="flex:1;" onclick="quickLogPregnancyActivity('Yuruyus', 15)">+ 15 dk</button>
            <button class="btn btn-sm btn-cyan" style="flex:1;" onclick="quickLogPregnancyActivity('Yuruyus', 30)">+ 30 dk</button>
            <button class="btn btn-sm btn-cyan" style="flex:1;" onclick="quickLogPregnancyActivity('Yuruyus', 45)">+ 45 dk</button>
          </div>
          <div class="grid-2" style="gap:8px;">
            <button class="btn btn-sm btn-purple" onclick="quickLogPregnancyActivity('Pilates', 30)">🧘‍♀️ Pilates / Yoga<br><span style="font-size:10.5px;opacity:.85;">30 dk</span></button>
            <button class="btn btn-sm btn-ghost" onclick="quickLogPregnancyActivity('Esneme', 10)">💆‍♀️ Bel-Sırt Esneme<br><span style="font-size:10.5px;opacity:.85;">10 dk</span></button>
          </div>
          <button class="btn btn-sm btn-ghost" style="width:100%;margin-top:8px;" onclick="quickLogPregnancyActivity('Nefes', 5)">🫁 Nefes & Pelvik Taban (Kegel • 5 dk)</button>
        </div>

        <div class="card">
          <div class="row" style="margin-bottom:8px;">
            <div style="font-weight:700;">🌸 Rehberli Kısa Rutinler</div>
            <span class="badge purple">Bugün: ${suggested.icon}</span>
          </div>
          ${PREGNANCY_ROUTINES.map(r => `
            <div class="list-item" style="gap:8px;align-items:center;">
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:13.5px;">${r.icon} ${escapeHtml(r.title)} <span class="muted" style="font-weight:500;font-size:11.5px;">• ${r.durationMin} dk</span></div>
                <div class="muted" style="font-size:11.5px;margin-top:2px;">${escapeHtml(r.sub)}</div>
              </div>
              <button class="btn btn-xs ${r.id === suggested.id ? "btn-purple" : "btn-ghost"}" onclick="startPregnancyRoutine('${r.id}')">Başla</button>
            </div>
          `).join("")}
        </div>

      `;
      return;
    }
    const advice = getStrengthAdvice();
    const next = advice.type;
    const pct = Math.min(100, Math.round((ws.doneTotal / (ws.goalTotal || 1)) * 100));
    const activeBanner = state.spor.activeSession ? `
      <div class="card" style="border-color:var(--green);background:rgba(16,185,129,0.1);">
        <div class="row">
          <div>
            <div class="badge green">Devam Eden Antrenman</div>
            <div style="font-weight:700;margin-top:4px;">${escapeHtml(state.spor.activeSession.title)}</div>
          </div>
          <button class="btn btn-sm btn-green" onclick="setSporTab('aktif')">Devam Et</button>
        </div>
      </div>` : "";

    box.innerHTML = `
      ${activeBanner}
      <div class="card">
        <div class="row">
          <div style="font-weight:700;font-size:15px;">Bu Haftanın Esnek Kotası</div>
          <div style="display:flex;gap:6px;align-items:center;">
            ${(() => { const st = getWeeklyStreak(); return st.streak > 0 ? `<span class="badge amber">🔥 ${st.streak} Hf</span>` : ""; })()}
            <span class="badge ${ws.doneTotal >= ws.goalTotal ? 'green' : ''}">${ws.doneTotal} / ${ws.goalTotal}</span>
            <button class="btn btn-xs btn-ghost" onclick="openTargetsModal()">⚙️ Hedef</button>
          </div>
        </div>
        <div class="muted" style="margin-top:2px;">Hangi gün gittiğin önemli değil — yaptıkça halkalar dolar.</div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="quota-grid">
          <div class="quota-pill ${ws.gymDone >= ws.gymGoal ? 'done' : ''}" style="grid-column:1 / -1;">
            <div class="row">
              <span style="font-weight:700;">🏋️ Salon • Üst Vücut (Esnek A/B/C)</span>
              <span>${ws.gymDone}/${ws.gymGoal}</span>
            </div>
            <div class="muted" style="margin-top:2px;">A (İtiş): ${ws.counts.A} • B (Çekiş): ${ws.counts.B} • C (Kol/Omuz): ${ws.counts.C}</div>
          </div>
          <div class="quota-pill ${ws.counts.Pilates >= ws.targets.Pilates ? 'done' : ''}">
            <div class="row"><span style="font-weight:700;">🧘 Pilates</span><span>${ws.counts.Pilates}/${ws.targets.Pilates}</span></div>
            <div class="muted">Karın & Bacak (Esnek)</div>
          </div>
          <div class="quota-pill ${ws.counts.Voleybol >= ws.targets.Voleybol ? 'done' : ''}">
            <div class="row"><span style="font-weight:700;">🏐 Voleybol</span><span>${ws.counts.Voleybol}/${ws.targets.Voleybol}</span></div>
            <div class="muted">2 Saat (Esnek)</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div>
            <span class="badge amber">${advice.rest ? "Bugün Dinlen" : "Sıradaki Öneri"}</span>
            <div style="font-weight:700;font-size:15px;margin-top:4px;">${WORKOUT_META[next]?.title || ("Üst Vücut " + next)}</div>
            <div class="muted" style="font-size:11px;">${escapeHtml(advice.reason)}</div>
          </div>
          <button class="btn btn-sm btn-green" onclick="startWorkoutSession('${next}')">▶ Başlat</button>
        </div>
        <div class="grid-2" style="gap:6px;margin-top:8px;">
          <button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('A')">A • İtiş</button>
          <button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('B')">B • Çekiş</button>
          <button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('C')">C • Kol & Omuz</button>
          <button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('Serbest')">⚡ Serbest</button>
        </div>
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">Hızlı Aktivite İşle (Esnek Gün)</div>
        <div class="grid-2" style="gap:8px;">
          <button class="btn btn-purple" onclick="quickLogActivity('Pilates')">🧘 Pilates Yaptım</button>
          <button class="btn btn-amber" onclick="quickLogActivity('Voleybol')">🏐 Voleybol Oynadım</button>
        </div>
      </div>

      <details class="card">
        <summary style="cursor:pointer;font-weight:700;">🎵 Müzik kısayolları</summary>
        <div class="grid-2" style="gap:8px;margin-top:8px;">
          <button class="btn btn-music" onclick="openAppleMusic('gym')">🏋️ Salon Listem</button>
          <button class="btn btn-music" onclick="openAppleMusic('volley')">🏐 Voleybol Listem</button>
        </div>
        <button class="btn btn-xs btn-ghost" style="margin-top:8px;" onclick="openApp('muzik')">✨ AI Müzik'i aç</button>
      </details>`;
  } else if (currentSporTab === "aktif") {
    const sess = state.spor.activeSession;
    if (pregMode) {
      if (!sess || !sess.isPregnancyRoutine) {
        box.innerHTML = `
          <div class="card" style="text-align:center;padding:18px 14px;">
            <div style="font-size:30px;margin-bottom:6px;">🌸</div>
            <div style="font-weight:800;font-size:16px;margin-bottom:4px;">Gebelik Dostu Rehberli Rutinler</div>
            <div class="muted" style="font-size:12.5px;">Sırtüstü uzun yatış, karın sıkıştırma ve yüksek darbe içermez. İstediğini seçip adımları sayaçla takip edebilirsin.</div>
          </div>
          ${PREGNANCY_ROUTINES.map(r => `
            <div class="card">
              <div class="row" style="margin-bottom:6px;">
                <div style="font-weight:800;font-size:15px;">${r.icon} ${escapeHtml(r.title)}</div>
                <span class="badge purple">${r.durationMin} dk • ${r.steps.length} hareket</span>
              </div>
              <div class="muted" style="font-size:12px;margin-bottom:10px;">${escapeHtml(r.sub)}</div>
              <button class="btn btn-sm btn-purple" style="width:100%;" onclick="startPregnancyRoutine('${r.id}')">▶ Rutine Başla</button>
            </div>
          `).join("")}`;
        return;
      }
      const doneCnt = (sess.steps || []).filter(s => s.done).length;
      const totCnt = (sess.steps || []).length || 1;
      const pct = Math.round((doneCnt / totCnt) * 100);
      box.innerHTML = `
        <div class="card" style="border-color:rgba(244,114,182,0.45);">
          <div class="row">
            <div>
              <div style="font-weight:800;font-size:16px;">${escapeHtml(sess.title)}</div>
              <div class="muted" style="font-size:12px;margin-top:2px;">${doneCnt} / ${totCnt} hareket tamamlandı</div>
            </div>
            <button class="btn btn-xs btn-rose" onclick="cancelWorkoutSession()">İptal</button>
          </div>
          <div class="progress-track" style="margin-top:8px;"><div class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg,#f472b6,#10b981);"></div></div>
        </div>
        ${(sess.steps || []).map((st, idx) => `
          <div class="card" style="${st.done ? "border-color:rgba(16,185,129,0.5);background:rgba(16,185,129,0.08);" : ""}">
            <div class="row" style="gap:8px;align-items:flex-start;">
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:14px;">${idx + 1}. ${escapeHtml(st.name)} <span class="badge cyan" style="margin-left:4px;">${st.sec} sn</span></div>
                <div class="muted" style="font-size:12px;margin-top:4px;line-height:1.45;">${escapeHtml(st.tip)}</div>
              </div>
            </div>
            <div class="row" style="gap:8px;margin-top:10px;">
              <button class="btn btn-xs btn-ghost" onclick="startTimer(${st.sec})">⏱️ ${st.sec} sn Sayaç</button>
              <button class="btn btn-xs ${st.done ? "btn-green" : "btn-purple"}" style="margin-left:auto;" onclick="togglePregnancyStep(${idx})">${st.done ? "✅ Tamamlandı" : "○ Yaptım"}</button>
            </div>
          </div>
        `).join("")}
        <button class="btn btn-green" style="width:100%;padding:14px;font-size:15px;margin-bottom:16px;" onclick="finishPregnancyRoutine()">✅ Rutini Bitir & Kaydet</button>`;
      return;
    }
    if (!sess) {
      const next = getNextRecommendedStrength();
      box.innerHTML = `
        <div class="card" style="text-align:center;padding:24px 16px;">
          <div style="font-size:32px;margin-bottom:8px;">🏋️‍♂️</div>
          <div style="font-weight:700;font-size:16px;margin-bottom:6px;">Aktif antrenman yok</div>
          <div class="muted" style="margin-bottom:14px;">Sıradaki önerilen program: <b>${WORKOUT_META[next]?.short || ("Üst Vücut " + next)}</b></div>
          <button class="btn btn-green" style="margin-bottom:8px;" onclick="startWorkoutSession('${next}')">▶ ${WORKOUT_META[next]?.short || ("Üst Vücut " + next)} Başlat</button>
          <div class="grid-2" style="gap:6px;">
            <button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('A')">A • İtiş</button>
            <button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('B')">B • Çekiş</button>
            <button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('C')">C • Kol & Omuz</button>
            <button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('Serbest')">⚡ Serbest</button>
          </div>
        </div>`;
      return;
    }
    const prevRecords = getAllExerciseRecords();
    const liveVol = calcSessionVolume(sess.blocks);
    const blocksHtml = sess.blocks.map((block, bIdx) => {
      if (block.type === "single") {
        return `
          <div class="card">
            <span class="badge" style="margin-bottom:8px;">${escapeHtml(block.label || "Ana Hareket • 90-120 sn dinlenme")}</span>
            ${renderActiveExercise(block.items[0], bIdx, 0, block.rest, prevRecords)}
          </div>`;
      }
      return `
        <div class="card">
          <div class="badge superset" style="margin-bottom:10px;">⚡ ${escapeHtml(block.label)}</div>
          <div class="superset-box">
            ${block.items.map((it, iIdx) => renderActiveExercise(it, bIdx, iIdx, iIdx === block.items.length - 1 ? block.rest : 0, prevRecords)).join("")}
          </div>
        </div>`;
    }).join("");

    box.innerHTML = `
      <div class="card">
        <div class="row">
          <div>
            <span class="badge green">Aktif • ${formatShortDate(sess.date)}</span>
            ${liveVol > 0 ? `<span class="badge" style="margin-left:4px;">${liveVol.toLocaleString("tr-TR")} kg hacim</span>` : ""}
            <div style="font-weight:700;font-size:16px;margin-top:4px;">${escapeHtml(sess.title)}</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-xs btn-music" onclick="openAppleMusic('gym')" title="Apple Music">🎵</button>
            <button class="btn btn-xs btn-rose" onclick="cancelWorkoutSession()">İptal</button>
          </div>
        </div>
      </div>
      ${blocksHtml}
      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">➕ Ekstra Hareket Ekle</div>
        <div class="row">
          <input id="extraExName" placeholder="Örn: Hammer Curl, Barfiks..." style="margin:0;" onkeydown="if(event.key==='Enter')addExtraExercise()" />
          <button class="btn btn-sm" onclick="addExtraExercise()">Ekle</button>
        </div>
      </div>
      <button class="btn btn-green" style="padding:14px;font-size:15px;margin-bottom:16px;" onclick="finishWorkoutSession()">✅ Antrenmanı Bitir & Geçmişe Kaydet</button>`;
  } else if (currentSporTab === "vucut") {
    box.innerHTML = renderVucutHtml();
    return;
  } else if (currentSporTab === "beslenme") {
    box.innerHTML = renderBeslenmeHtml();
  } else if (currentSporTab === "analitik") {
    registerEnabizHooks({ onChange: renderSpor });
    const subBar = `
      <div class="chip-row" style="margin-bottom:10px;">
        <div class="chip ${analitikSubTab === "spor" ? "active" : ""}" style="flex:1;text-align:center;font-size:11.5px;padding:6px 4px;" onclick="setAnalitikSubTab('spor')">📊 Spor</div>
        <div class="chip ${analitikSubTab === "vucut" ? "active" : ""}" style="flex:1;text-align:center;font-size:11.5px;padding:6px 4px;" onclick="openApp('vucut')">⚖️ Vücut</div>
        <div class="chip ${analitikSubTab === "korelasyon" ? "active" : ""}" style="flex:1;text-align:center;font-size:11.5px;padding:6px 4px;" onclick="setAnalitikSubTab('korelasyon')">🧬 Korel.</div>
        <div class="chip ${analitikSubTab === "enabiz" ? "active" : ""}" style="flex:1;text-align:center;font-size:11.5px;padding:6px 4px;" onclick="setAnalitikSubTab('enabiz')">🩸 e-Nabız</div>
      </div>`;
    if (analitikSubTab === "vucut") {
      box.innerHTML = subBar + renderVucutHtml();
      return;
    }
    if (analitikSubTab === "korelasyon") {
      box.innerHTML = subBar + renderKorelasyonHtml();
      return;
    }
    if (analitikSubTab === "enabiz") {
      box.innerHTML = subBar + renderEnabizHtml();
      return;
    }
    if (pregMode) {
      const hm = renderHeatmap84();
      const ws = getWeeklyStats();
      const weights = getUnifiedWeights();
      const weightPts = weights.map(w => ({ date: w.date, val: w.kg }));
      box.innerHTML = subBar + `
        <div class="card">
          <div class="row">
            <div style="font-weight:700;">🌸 12 Haftalık Hareket Isı Haritası</div>
            <span class="badge green">${hm.activeDays} aktif gün</span>
          </div>
          ${hm.html}
          <div class="row muted" style="margin-top:8px;font-size:11px;justify-content:flex-start;gap:10px;flex-wrap:wrap;">
            <span><b style="color:#3b82f6;">■</b> Yürüyüş</span>
            <span><b style="color:#8b5cf6;">■</b> Pilates / Yoga</span>
            <span><b style="color:#f59e0b;">■</b> Esneme / Nefes</span>
            <span><b style="color:#10b981;">■</b> Birden Fazla</span>
          </div>
        </div>

        <div class="card">
          <div style="font-weight:700;margin-bottom:8px;">📊 Bu Haftanın Hareket Özeti</div>
          <div class="grid-4" style="gap:6px;">
            <div class="macro-box"><div class="macro-lbl">Aktif Gün</div><div class="macro-val">${ws.activeDays || 0}/5</div></div>
            <div class="macro-box"><div class="macro-lbl">Toplam</div><div class="macro-val" style="color:#f472b6;">${ws.totalMinutes || 0} dk</div></div>
            <div class="macro-box"><div class="macro-lbl">Yürüyüş</div><div class="macro-val" style="color:#38bdf8;">${ws.counts.Yuruyus || 0}</div></div>
            <div class="macro-box"><div class="macro-lbl">Pilates/Esn.</div><div class="macro-val" style="color:#c4b5fd;">${(ws.counts.Pilates || 0) + (ws.counts.Esneme || 0) + (ws.counts.Nefes || 0)}</div></div>
          </div>
        </div>

        <div class="card">
          <div class="row" style="margin-bottom:8px;">
            <div style="font-weight:700;">⚖️ Kilo Takibi</div>
            <button class="btn btn-xs btn-ghost" onclick="openApp('vucut')">Detay →</button>
          </div>
          ${weightPts.length >= 2 ? renderSvgLineChart(weightPts, "#f472b6", "kg") : `<div class="muted" style="font-size:12px;">Kilo grafiği için en az 2 ölçüm kaydı gerekli.</div>`}
        </div>`;
      return;
    }
    const records = getAllExerciseRecords();
    const exNames = Object.keys(records);
    if (!selectedAnalyticsEx || !records[selectedAnalyticsEx]) selectedAnalyticsEx = exNames[0] || "";
    const hm = renderHeatmap84();

    const volPoints = state.spor.history
      .filter(h => (h.type === "A" || h.type === "B" || h.type === "Serbest") && (h.volumeKg || calcSessionVolume(h.blocks)) > 0)
      .slice().reverse()
      .map(h => ({ date: h.date, val: h.volumeKg || calcSessionVolume(h.blocks) }));

    const exPoints = selectedAnalyticsEx && records[selectedAnalyticsEx]
      ? records[selectedAnalyticsEx].history.map(x => ({ date: x.date, val: x.est1RM }))
      : [];

    const prList = exNames.slice(0, 8).map(n => `
      <div class="list-item">
        <span style="font-size:13px;">${escapeHtml(n)}</span>
        <span class="badge amber">🏆 1RM: ${records[n].best1RM} kg</span>
      </div>`).join("");

    const weights = getUnifiedWeights();
    const weightPts = weights.map(w => ({ date: w.date, val: w.kg }));
    const meas = state.spor.measurements || [];

    box.innerHTML = subBar + `
      <div class="card">
        <div class="row">
          <div style="font-weight:700;">🔥 12 Haftalık Aktivite Isı Haritası</div>
          <span class="badge green">${hm.activeDays} aktif gün</span>
        </div>
        ${hm.html}
        <div class="row muted" style="margin-top:8px;font-size:11px;justify-content:flex-start;gap:10px;flex-wrap:wrap;">
          <span><b style="color:#3b82f6;">■</b> Ağırlık</span>
          <span><b style="color:#8b5cf6;">■</b> Pilates</span>
          <span><b style="color:#f59e0b;">■</b> Voleybol</span>
          <span><b style="color:#10b981;">■</b> Çift Antrenman</span>
        </div>
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">📈 Hareket Bazlı 1RM Gelişimi</div>
        ${exNames.length ? `
          <select onchange="selectAnalyticsExercise(this.value)">
            ${exNames.map(n => `<option value="${escapeHtml(n)}" ${n === selectedAnalyticsEx ? 'selected' : ''}>${escapeHtml(n)} (PR: ${records[n].best1RM} kg)</option>`).join("")}
          </select>
          ${renderSvgLineChart(exPoints, "#8b5cf6", "kg")}
        ` : `<div class="muted">1RM grafiği için ağırlık antrenmanı tamamlayıp geçmişe kaydet.</div>`}
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">🏋️‍♂️ Toplam Antrenman Hacmi (Tonaj)</div>
        ${renderSvgLineChart(volPoints, "#10b981", "kg")}
      </div>

      ${exNames.length ? `
      <div class="card">
        <div style="font-weight:700;margin-bottom:6px;">🏆 Kişisel Rekorlar (Tahmini 1RM)</div>
        ${prList}
      </div>` : ""}

      <div class="card" style="cursor:pointer;" onclick="openApp('vucut')">
        <div class="row">
          <div>
            <div style="font-weight:700;font-size:13.5px;">⚖️ Kilo, Yağ % & Vücut Kompozisyonu</div>
            <div class="muted" style="font-size:11.5px;">Tüm tartı ve Mi Scale 2 trendleri tek ekranda toplandı</div>
          </div>
          <span class="badge amber">⚖️ Vücut →</span>
        </div>
      </div>
      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">📏 Vücut Ölçüleri (cm)</div>
        <div class="grid-4">
          <input id="measShoulder" type="number" step="0.5" placeholder="Omuz" />
          <input id="measChest" type="number" step="0.5" placeholder="Göğüs" />
          <input id="measArm" type="number" step="0.5" placeholder="Kol" />
          <input id="measWaist" type="number" step="0.5" placeholder="Bel" />
        </div>
        <button class="btn btn-sm btn-green" style="width:100%;margin-bottom:8px;" onclick="addMeasurement()">Ölçü Kaydet</button>
        ${meas.length ? meas.slice(0, 5).map(m => `
          <div class="list-item">
            <div class="muted">
              <b>${formatShortDate(m.date)}:</b>
              ${m.shoulder ? ` Omuz ${m.shoulder}` : ""}${m.chest ? ` • Göğüs ${m.chest}` : ""}${m.arm ? ` • Kol ${m.arm}` : ""}${m.waist ? ` • Bel ${m.waist}` : ""}
            </div>
            <button class="btn btn-xs btn-ghost" onclick="deleteMeasurement(${m.id})">✕</button>
          </div>`).join("") : `<div class="muted">Henüz ölçü kaydı yok.</div>`}
      </div>`;
  } else if (currentSporTab === "hoca") {
    box.innerHTML = renderSporCoachTabHtml(pregMode);
  } else {
    if (!state.spor.history.length) {
      box.innerHTML = `<div class="card muted">Henüz tamamlanmış antrenman veya aktivite kaydı yok.</div>`;
      return;
    }
    box.innerHTML = state.spor.history.map(h => {
      let details = "";
      if (h.blocks && h.blocks.length) {
        const lines = [];
        h.blocks.forEach(b => b.items.forEach(it => {
          const setsTxt = (it.sets || []).filter(s => s.kg || s.reps).map(s => `${s.kg || 0}×${s.reps || 0}`).join(", ");
          if (setsTxt) lines.push(`<div class="muted" style="margin-top:3px;">• <b>${escapeHtml(it.name)}:</b> ${escapeHtml(setsTxt)}</div>`);
        }));
        details = lines.join("");
      }
      const vol = h.volumeKg || calcSessionVolume(h.blocks);
      const icon = h.type === "Pilates" ? "🧘" : h.type === "Voleybol" ? "🏐" : "🏋️";
      return `
        <div class="card">
          <div class="row">
            <div>
              <span class="badge">${formatShortDate(h.date)}</span>
              ${h.durationMin ? `<span class="muted" style="margin-left:6px;">${h.durationMin} dk</span>` : ""}
              ${vol > 0 ? `<span class="badge green" style="margin-left:4px;">${vol.toLocaleString("tr-TR")} kg</span>` : ""}
              ${h.prs && h.prs.length ? `<span class="pr-tag">🏆 ${h.prs.length} PR</span>` : ""}
              <div style="font-weight:700;margin-top:4px;">${icon} ${escapeHtml(h.title)}</div>
            </div>
            <button class="btn btn-xs btn-ghost" onclick="deleteHistoryItem(${h.id})">✕</button>
          </div>
          ${details ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.06);">${details}</div>` : ""}
        </div>`;
    }).join("");
  }
}


// ============================================================================
// UZMAN BODYBUILDING / HAREKET HOCASI (ÇOK TURLU CANLI SOHBET)
// ============================================================================
let sporCoachBusy = false;

function ensureCoachChatArray() {
  if (!state.spor) state.spor = {};
  if (!Array.isArray(state.spor.coachChat)) state.spor.coachChat = [];
  return state.spor.coachChat;
}

function formatCoachHtml(text) {
  let safe = escapeHtml(String(text || ""));
  safe = safe.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  safe = safe.replace(/\n/g, "<br>");
  return safe;
}

function buildSporCoachContext(pregMode) {
  const today = todayISO();
  const ws = getWeeklyStats();
  const nut = getDayNutrition(today);
  const targets = state.spor?.nutrition?.targets || { kcal: 2300, protein: 160, carbs: 230, fat: 70, waterMl: 3000 };
  const nutTotals = (nut?.meals || []).reduce((acc, m) => {
    acc.kcal += Number(m.kcal) || 0;
    acc.protein += Number(m.protein) || 0;
    acc.carbs += Number(m.carbs) || 0;
    acc.fat += Number(m.fat) || 0;
    return acc;
  }, { kcal: 0, protein: 0, carbs: 0, fat: 0 });
  const sleep = getWeeklySleepStats();
  const latestBody = getBodyNormalizedLogs().slice(-1)[0];
  const latestWeight = latestBody?.effKg || (state.spor?.weights || []).slice(-1)[0]?.kg || null;

  const recentWorkouts = (state.spor?.history || []).slice(0, 8).map(h => {
    const exSummary = (h.blocks || []).flatMap(b => b.items || []).map(it => {
      const sets = (it.sets || []).filter(s => s.kg || s.reps).map(s => `${s.kg || 0}kg×${s.reps || 0}`).join(",");
      return sets ? `${it.name}(${sets})` : "";
    }).filter(Boolean).slice(0, 6).join(" | ");
    return `- ${h.date} ${h.title}${h.durationMin ? ` (${h.durationMin}dk)` : ""}${exSummary ? `: ${exSummary}` : ""}`;
  }).join("\n") || "Henüz kayıtlı antrenman yok.";

  const active = state.spor?.activeSession;
  const activeTxt = active
    ? `ŞU AN SALONDA AKTİF ANTRENMAN: ${active.title} (${(active.blocks || []).flatMap(b => b.items || []).map(i => i.name).join(", ")})`
    : `Sıradaki önerilen antrenman: Üst ${getNextRecommendedStrength()} (${WORKOUT_META[getNextRecommendedStrength()]?.title || ""})`;

  const progSummary = ["A", "B", "C"].map(k => {
    const exs = WORKOUT_TEMPLATES[k].flatMap(b => b.items.map(i => `${i.name} ${i.sets}×${i.reps}`)).join(", ");
    return `Üst ${k}: ${exs}`;
  }).join("\n");

  if (pregMode) {
    const pInfo = getPregnancyInfo();
    const pregData = state.shared?.pregnancy || {};
    const todaySymp = (pregData.symptoms?.[today] || []).join(", ");
    const recentSymps = Object.entries(pregData.symptoms || {})
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 5)
      .map(([d, arr]) => Array.isArray(arr) && arr.length ? `${d}: ${arr.join(", ")}` : "")
      .filter(Boolean).join(" | ");
    return [
      `PROFİL: Zeynep — Gebelik Fizyoterapisi & Güvenli Hareket Koçluğu${pInfo ? ` (${pInfo.weeks}+${pInfo.days} hafta, ${pInfo.trimester || 2}. Trimester, 37. hafta planlı sezaryene ${pInfo.daysLeft} gün)` : ""}`,
      `KESİN KISITLAR: Yüzme YOK (yapmıyor). Sadece güvenli yürüyüş, hamile pilatesi/yoga, gebelik fizyoterapisi (bel/sakroiliak/pubis rahatlatma, postür, diastasis recti koruması, ödem/dolaşım, pelvik taban Kegel & gevşeme, diyafram nefesi).`,
      `BU HAFTA HAREKET: ${ws.doneTotal}/${ws.goalTotal || 5} aktif gün, toplam ${ws.totalMinutes || 0} dk.`,
      latestWeight ? `SON KİLO: ${latestWeight} kg.` : "",
      `BUGÜN BESLENME: ${Math.round(nutTotals.kcal)}/${targets.kcal} kcal, Protein ${Math.round(nutTotals.protein)}/${targets.protein}g, Su ${nut?.waterMl || 0}/${targets.waterMl} ml.`,
      sleep?.avgHours ? `UYKU (7 gün ort): ${sleep.avgHours.toFixed(1)} saat.` : "",
      todaySymp ? `BUGÜNKÜ BELİRTİLER: ${todaySymp}` : "",
      recentSymps ? `SON BELİRTİ GEÇMİŞİ: ${recentSymps}` : "",
      `SON HAREKET KAYITLARI:\n${recentWorkouts}`
    ].filter(Boolean).join("\n");
  }

  return [
    `PROFİL: Alperen — 60 dk 3 günlük Üst Vücut Hipertrofi (A/B/C), tüm üst vücut bölgelerine dengeli saldırı.`,
    `KESİN KISITLAR: Chest-Supported Row İSTEMİYOR. Beli açıkta bırakan (Bent-Over / serbest Barbell) Row İSTEMİYOR. Voleybola ara verdi (gündemde yok). Eklem hassasiyeti yok.`,
    `MEVCUT PROGRAM:\n${progSummary}`,
    activeTxt,
    `BU HAFTA: Gym ${ws.gymDone || 0}/${ws.gymGoal || 3}, Pilates ${ws.counts?.Pilates || 0}/${ws.targets?.Pilates || 0}.`,
    latestWeight ? `SON VÜCUT: ${latestWeight} kg${latestBody?.fatPct ? `, Yağ %${latestBody.fatPct}` : ""}${latestBody?.effLbm ? `, Yağsız Kütle ${latestBody.effLbm} kg` : ""}.` : "",
    `BUGÜN BESLENME: ${Math.round(nutTotals.kcal)}/${targets.kcal} kcal, Protein ${Math.round(nutTotals.protein)}/${targets.protein}g, Karb ${Math.round(nutTotals.carbs)}g, Yağ ${Math.round(nutTotals.fat)}g, Su ${nut?.waterMl || 0}/${targets.waterMl} ml.`,
    sleep?.avgHours ? `UYKU (7 gün ort): ${sleep.avgHours.toFixed(1)} saat.` : "",
    `SON ANTRENMANLAR:\n${recentWorkouts}`
  ].filter(Boolean).join("\n");
}

function renderSporCoachTabHtml(pregMode) {
  const chat = ensureCoachChatArray();
  const quicks = pregMode ? [
    { label: "💆‍♀️ Bel / Kalça / Pubis", q: "Bel, sırt veya kalça-pubis bölgemdeki gerginliği azaltmak için gebelik fizyoterapisi açısından hangi güvenli hareketleri nasıl yapayım?" },
    { label: "🦵 Şişlik & Kramp", q: "Bacaklarda şişlik (ödem) ve gece krampı için dolaşımı rahatlatan güvenli fizyoterapi egzersizleri neler?" },
    { label: "🫁 Pelvik Taban & Nefes", q: "Gebelik haftama göre pelvik taban (Kegel + gevşeme) ve diyafram nefesini nasıl doğru çalışayım?" },
    { label: "🛏️ Uyku & Diastasis", q: "Karın kası ayrılmasını (diastasis recti) önlemek için yataktan kalkma, oturma postürü ve uyku yastığı yerleşimi nasıl olmalı?" },
    { label: "🚶‍♀️ Bugün kaç dk yürüyeyim?", q: "Bu haftaki hareket, uyku ve beslenme verime göre bugün kaç dakika nasıl bir yürüyüş veya pilates yapayım?" },
    { label: "🥗 Beslenme & Su", q: "Bugünkü kalori, protein ve su tüketimime göre akşama kadar neye dikkat edeyim?" }
  ] : [
    { label: "⏱️ 40 dk'ya sıkıştır", q: "Bugün salonda sadece 40 dakikam var. Sıradaki antrenmanı verim kaybetmeden nasıl kısaltayım?" },
    { label: "📈 Kilo artış & plato", q: "Son antrenman geçmişime bak: hangi hareketlerde kilo artırmalıyım, nerede takılıyorum?" },
    { label: "🔄 Makine dolu alternatif", q: "Sıradaki antrenmandaki makineler doluysa belimi zorlamadan ve chest-supported olmadan en iyi alternatifler neler?" },
    { label: "🍗 Toparlanma & makro", q: "Bugünkü kalori, protein, uyku ve haftalık hacmime göre toparlanma tavsiyen nedir?" }
  ];

  const msgsHtml = chat.length ? chat.map(m => {
    const isUser = m.role === "user";
    const timeStr = m.ts ? new Date(m.ts).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "";
    return `
      <div style="display:flex;justify-content:${isUser ? "flex-end" : "flex-start"};margin-bottom:10px;">
        <div style="max-width:88%;padding:10px 12px;border-radius:14px;${isUser
          ? "background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;border-bottom-right-radius:4px;"
          : "background:rgba(30,41,59,0.85);border:1px solid rgba(148,163,184,0.2);color:#f1f5f9;border-bottom-left-radius:4px;"}">
          ${!isUser ? `<div style="font-size:10.5px;font-weight:700;color:#fbbf24;margin-bottom:4px;">${pregMode ? "🩺 Fzt. Dre • Gebelik Fizyoterapisti" : "🏆 Koç Jr • BB & Hipertrofi Hocası"}</div>` : ""}
          <div style="font-size:13px;line-height:1.5;">${formatCoachHtml(m.text)}</div>
          ${timeStr ? `<div style="font-size:10px;opacity:0.6;text-align:right;margin-top:4px;">${timeStr}</div>` : ""}
        </div>
      </div>`;
  }).join("") : `
    <div style="text-align:center;padding:18px 10px;">
      <div style="font-size:28px;margin-bottom:6px;">${pregMode ? "🩺" : "🏆"}</div>
      <div style="font-weight:700;font-size:14.5px;margin-bottom:4px;">${pregMode ? "Fzt. Dre Hazır" : "Koç Jr Hazır"}</div>
      <div class="muted" style="font-size:12px;line-height:1.45;">
        ${pregMode
          ? "Gebelik haftanı, belirtilerini, hareket, uyku ve beslenme verini canlı görür. Bel/kalça ağrısı, ödem, pelvik taban, postür, diastasis koruması veya günlük yürüyüş için istediğin an sor."
          : "Antrenman geçmişini, kaldırdığın kiloları, beslenmeni ve uykunu canlı okur. Salonda anlık hareket değişimi, plato çözümü veya program revizyonu için istediğin an yaz."}
      </div>
    </div>`;

  return `
    <div class="card" style="background:linear-gradient(135deg,rgba(99,102,241,0.14),rgba(245,158,11,0.08));border-color:rgba(129,140,248,0.3);">
      <div class="row">
        <div>
          <div class="badge amber">${pregMode ? "🩺 Fzt. Dre • Gebelik Fizyoterapisi" : "🏆 Koç Jr • Ödüllü BB Hocası"}</div>
          <div class="muted" style="font-size:11.5px;margin-top:4px;">Antrenman, beslenme, uyku ve vücut verilerinle canlı konuşur</div>
        </div>
        ${chat.length ? `<button class="btn btn-xs btn-ghost" onclick="clearSporCoachChat()">🗑️ Temizle</button>` : ""}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;">
        ${quicks.map((item, idx) => `<button class="btn btn-xs btn-ghost" style="border:1px solid rgba(148,163,184,0.22);" ${sporCoachBusy ? "disabled" : ""} onclick="askSporCoachQuick(${idx})">${escapeHtml(item.label)}</button>`).join("")}
      </div>
    </div>

    <div class="card" id="sporCoachMessages" style="max-height:52vh;overflow-y:auto;padding:12px;">
      ${msgsHtml}
      ${sporCoachBusy ? `<div style="padding:10px 12px;border-radius:12px;background:rgba(139,92,246,0.14);border:1px solid rgba(139,92,246,0.3);font-size:12.5px;color:#ddd6fe;">⏳ ${pregMode ? "Fzt. Dre" : "Koç Jr"} verilerini inceliyor...</div>` : ""}
    </div>

    <div class="card" style="padding:10px;">
      <div class="row" style="gap:8px;align-items:center;">
        <input id="sporCoachInput" placeholder="${pregMode ? "Fzt. Dre'ye sor: bel ağrısı, ödem, pelvik taban..." : "Koç Jr'a sor: örn. Incline 32.5 kg takıldı..."}" style="flex:1;margin:0;" ${sporCoachBusy ? "disabled" : ""} onkeydown="if(event.key==='Enter')sendSporCoachMessage()" />
        <button class="btn btn-sm btn-purple" ${sporCoachBusy ? "disabled" : ""} onclick="sendSporCoachMessage()">${sporCoachBusy ? "..." : "Sor"}</button>
      </div>
    </div>
  `;
}

export function askSporCoachQuick(idx) {
  const pregMode = isPregnancySportsMode();
  const qs = pregMode ? [
    "Bel, sırt veya kalça-pubis bölgemdeki gerginliği azaltmak için gebelik fizyoterapisi açısından hangi güvenli hareketleri nasıl yapayım?",
    "Bacaklarda şişlik (ödem) ve gece krampı için dolaşımı rahatlatan güvenli fizyoterapi egzersizleri neler?",
    "Gebelik haftama göre pelvik taban (Kegel + gevşeme) ve diyafram nefesini nasıl doğru çalışayım?",
    "Karın kası ayrılmasını (diastasis recti) önlemek için yataktan kalkma, oturma postürü ve uyku yastığı yerleşimi nasıl olmalı?",
    "Bu haftaki hareket, uyku ve beslenme verime göre bugün kaç dakika nasıl bir yürüyüş veya pilates yapayım?",
    "Bugünkü kalori, protein ve su tüketimime göre akşama kadar neye dikkat edeyim?"
  ] : [
    "Bugün salonda sadece 40 dakikam var. Sıradaki antrenmanı verim kaybetmeden nasıl kısaltayım?",
    "Son antrenman geçmişime bak: hangi hareketlerde kilo artırmalıyım, nerede takılıyorum?",
    "Sıradaki antrenmandaki makineler doluysa belimi zorlamadan ve chest-supported olmadan en iyi alternatifler neler?",
    "Bugünkü kalori, protein, uyku ve haftalık hacmime göre toparlanma tavsiyen nedir?"
  ];
  const q = qs[idx];
  if (q) sendSporCoachMessage(q);
}

export function clearSporCoachChat() {
  if (!confirm("Hoca sohbet geçmişini temizlemek istiyor musun?")) return;
  state.spor.coachChat = [];
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
  showToast("Sohbet geçmişi temizlendi");
}

export async function sendSporCoachMessage(prefillText) {
  if (sporCoachBusy) return;
  const inp = document.getElementById("sporCoachInput");
  const text = String(prefillText !== undefined ? prefillText : (inp ? inp.value : "")).trim();
  if (!text) return;
  if (inp && prefillText === undefined) inp.value = "";

  const pregMode = isPregnancySportsMode();
  const chat = ensureCoachChatArray();
  chat.push({ id: Date.now(), role: "user", text, ts: Date.now() });
  if (chat.length > 30) state.spor.coachChat = chat.slice(-30);
  sporCoachBusy = true;
  saveLocal();
  renderSpor();
  setTimeout(() => {
    const sc = document.getElementById("sporCoachMessages");
    if (sc) sc.scrollTop = sc.scrollHeight;
  }, 30);

  try {
    const ctx = buildSporCoachContext(pregMode);
    const recentTurns = state.spor.coachChat.slice(-8).map(m => `${m.role === "user" ? "KULLANICI" : "HOCA"}: ${m.text}`).join("\n");
    const systemRole = pregMode
      ? `Sen Fzt. Dre — kadın sağlığı ve gebelik fizyoterapisi (pelvik taban rehabilitasyonu, bel/sakroiliak/pubis ağrısı yönetimi, postür, diyafram nefesi, diastasis recti koruması, ödem/dolaşım egzersizleri, 37. hafta planlı sezaryen öncesi/sonrası güvenli mobilizasyon) ile hamilelikte güvenli hareket konusunda uzman bir fizyoterapist ve koçsun. Zeynep ile sıcak, güven veren, net ve adım adım uygulanabilir Türkçe konuş. Yüzme ASLA önerme; sırtüstü uzun yatış, karın içi basıncı artıran crunch/mekik ve nefes tutma (Valsalva) gibi riskli hareketlerden kaçın. Kırmızı bayrak belirtilerinde (kanama, su gelmesi, şiddetli/ani ağrı, baş dönmesi, düzenli kasılma) veya yeni bir ağrıda mutlaka kadın doğum doktoruna / fizyoterapistine danışmasını kısaca hatırlat.`
      : `Sen Koç Jr — ödüllü, bilim tabanlı ve salon pratiği çok güçlü bir profesyonel bodybuilding & hipertrofi hocasısın. Alperen ile doğrudan, samimi, net ve uygulanabilir Türkçe konuş. Boş laf yapma; set/tekrar/RIR/dinlenme/biyomekanik gerekçesiyle nokta atışı cevap ver. ASLA Chest-Supported Row veya beli açıkta bırakan Bent-Over Row önerme. Gerektiğinde kullanıcının gerçek kayıtlı rakamlarına atıf yap.`;

    const prompt = `${systemRole}\n\n--- CANLI KULLANICI VERİLERİ ---\n${ctx}\n\n--- SON SOHBET ---\n${recentTurns}\n\nHOCA OLARAK YANITLA (en fazla 180 kelime, net maddeler veya kısa paragraflar, bold için ** kullanabilirsin):`;
    const reply = await callGemini(prompt, { preferLite: true, fast: true });
    state.spor.coachChat.push({ id: Date.now() + 1, role: "coach", text: String(reply || "Yanıt alınamadı.").trim(), ts: Date.now() });
    if (state.spor.coachChat.length > 30) state.spor.coachChat = state.spor.coachChat.slice(-30);
    saveLocal();
    pushPersonalToCloud();
  } catch (err) {
    const msg = (err && err.message) ? err.message : "Bağlantı hatası";
    state.spor.coachChat.push({ id: Date.now() + 1, role: "coach", text: `⚠️ Şu an yanıt veremedim: ${msg}. (Ayarlar'da Gemini API anahtarının girili olduğundan emin ol.)`, ts: Date.now() });
    showToast("Hoca yanıt veremedi: " + msg);
  } finally {
    sporCoachBusy = false;
    renderSpor();
    setTimeout(() => {
      const sc = document.getElementById("sporCoachMessages");
      if (sc) sc.scrollTop = sc.scrollHeight;
    }, 30);
  }
}
