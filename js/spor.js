import { renderEnabizHtml, registerEnabizHooks } from "./enabiz.js?v=6.0";
import {
  state, saveLocal, todayISO, getStartOfWeekISO, formatShortDate, escapeHtml
} from "./state.js?v=6.0";
import { pushPersonalToCloud } from "./firebase.js?v=6.0";
import { callGemini } from "./gemini.js?v=6.3.15";
import { showToast, preserveInputsDuring } from "./ui.js?v=6.0";
import {
  renderBeslenmeHtml, getDayNutrition, setNutritionDateToday
} from "./beslenme.js?v=6.0";

export { getDayNutrition, setNutritionDateToday };

const WORKOUT_META = {
  A: { short: "Üst A • İtiş", title: "Üst A • İtiş (Göğüs, Omuz & Triceps)", sub: "Göğüs, Ön Omuz & Triceps" },
  B: { short: "Üst B • Çekiş", title: "Üst B • Çekiş (Sırt, Arka Omuz & Biceps)", sub: "Sırt, Arka Omuz & Biceps" },
  C: { short: "Üst C • Kol/Omuz", title: "Üst C • Kol, Omuz & Üst Sırt (3. Gün)", sub: "İzolasyon, Denge & Pump" }
};

const WORKOUT_TEMPLATES = {
  A: [
    {
      id: "a_main", type: "single", rest: 120,
      items: [{
        id: "incline_press", name: "Incline Barbell / Dumbbell Press", reps: "6-8", sets: 3,
        alts: ["Incline Barbell / Dumbbell Press", "Incline Machine Chest Press", "Smith Machine Incline Press"]
      }]
    },
    {
      id: "a_ss1", type: "superset", label: "Süperset 1 • 90 sn dinlenme", rest: 90,
      items: [
        { id: "flat_press", code: "A1", name: "Flat Dumbbell / Machine Chest Press", reps: "8-12", sets: 3,
          alts: ["Flat Dumbbell / Machine Chest Press", "Flat Barbell Bench Press", "Chest Press Machine"] },
        { id: "shoulder_press", code: "A2", name: "Seated Dumbbell Shoulder Press", reps: "8-10", sets: 3,
          alts: ["Seated Dumbbell Shoulder Press", "Machine Shoulder Press", "Arnold Press"] }
      ]
    },
    {
      id: "a_ss2", type: "superset", label: "Süperset 2 • 60 sn dinlenme", rest: 60,
      items: [
        { id: "cable_lat_raise", code: "B1", name: "Cable Lateral Raise", reps: "12-15", sets: 3,
          alts: ["Cable Lateral Raise", "Dumbbell Lateral Raise", "Machine Lateral Raise"] },
        { id: "triceps_pushdown", code: "B2", name: "Triceps Rope Pushdown", reps: "10-15", sets: 3,
          alts: ["Triceps Rope Pushdown", "Straight-Bar Pushdown", "Machine Dips"] }
      ]
    }
  ],
  B: [
    {
      id: "b_main", type: "single", rest: 120,
      items: [{
        id: "heavy_row", name: "Chest-Supported / Single-Arm Row", reps: "6-10", sets: 3,
        alts: ["Chest-Supported / Single-Arm Row", "Barbell Row", "T-Bar Row"]
      }]
    },
    {
      id: "b_ss1", type: "superset", label: "Süperset 1 • 90 sn dinlenme", rest: 90,
      items: [
        { id: "lat_pulldown", code: "A1", name: "Lat Pulldown (Geniş / Nötr)", reps: "8-12", sets: 3,
          alts: ["Lat Pulldown (Geniş / Nötr)", "Close-Grip Lat Pulldown", "Assisted Pull-Up (Barfiks)"] },
        { id: "cable_row", code: "A2", name: "Seated Cable Row (V-Bar)", reps: "8-12", sets: 3,
          alts: ["Seated Cable Row (V-Bar)", "Machine Row", "Wide-Grip Cable Row"] }
      ]
    },
    {
      id: "b_ss2", type: "superset", label: "Süperset 2 • 60 sn dinlenme", rest: 60,
      items: [
        { id: "face_pull", code: "B1", name: "Face Pull / Reverse Pec Deck", reps: "12-15", sets: 3,
          alts: ["Face Pull / Reverse Pec Deck", "Bent-Over Rear Delt Fly", "Cable Rear Delt Fly"] },
        { id: "incline_curl", code: "B2", name: "Incline Dumbbell Curl", reps: "10-12", sets: 3,
          alts: ["Incline Dumbbell Curl", "EZ-Bar Curl", "Cable Biceps Curl"] }
      ]
    }
  ],
  C: [
    {
      id: "c_ss1", type: "superset", label: "Süperset 1 • 90 sn dinlenme (Kol)", rest: 90,
      items: [
        { id: "oh_triceps", code: "A1", name: "Overhead Cable / DB Triceps Ext.", reps: "10-12", sets: 3,
          alts: ["Overhead Cable / DB Triceps Ext.", "Dumbbell Skullcrusher", "Triceps Rope Pushdown"] },
        { id: "ez_curl", code: "A2", name: "EZ-Bar / Hammer Curl", reps: "10-12", sets: 3,
          alts: ["EZ-Bar / Hammer Curl", "Preacher Curl", "Rope Hammer Curl"] }
      ]
    },
    {
      id: "c_ss2", type: "superset", label: "Süperset 2 • 75 sn dinlenme (Omuz & Üst Sırt)", rest: 75,
      items: [
        { id: "db_lat_raise", code: "B1", name: "Dumbbell Lateral Raise", reps: "12-15", sets: 3,
          alts: ["Dumbbell Lateral Raise", "Machine Lateral Raise", "Cable Lateral Raise"] },
        { id: "straight_arm", code: "B2", name: "Straight-Arm Pulldown / Barfiks", reps: "10-12", sets: 3,
          alts: ["Straight-Arm Pulldown / Barfiks", "Pullover Machine", "Assisted Pull-Up"] }
      ]
    },
    {
      id: "c_fin", type: "single", rest: 60,
      items: [{
        id: "pec_deck", name: "Pec Deck / Cable Chest Fly", reps: "12-15", sets: 3,
        alts: ["Pec Deck / Cable Chest Fly", "Low-to-High Cable Fly", "Machine Chest Fly"]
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
  const counts = { A: 0, B: 0, C: 0, Pilates: 0, Voleybol: 0, Serbest: 0 };
  thisWeek.forEach(h => { if (counts[h.type] !== undefined) counts[h.type]++; });
  const t = state.spor.targets;
  const gymGoal = Number(t.Gym ?? ((Number(t.A) || 0) + (Number(t.B) || 0))) || 2;
  const gymDone = counts.A + counts.B + counts.C;
  const doneTotal = Math.min(gymDone, gymGoal) + Math.min(counts.Pilates, t.Pilates) + Math.min(counts.Voleybol, t.Voleybol);
  const goalTotal = gymGoal + t.Pilates + t.Voleybol;
  return { counts, targets: { ...t, Gym: gymGoal }, gymDone, gymGoal, doneTotal, goalTotal, start };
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
  renderSpor();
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

export function getNextRecommendedStrength() {
  const lastStrength = state.spor.history.find(h => h.type === "A" || h.type === "B" || h.type === "C");
  if (!lastStrength) return "A";
  if (lastStrength.type === "A") return "B";
  if (lastStrength.type === "B") {
    const start = getStartOfWeekISO();
    const thisWeek = state.spor.history.filter(h => h.date >= start);
    const hasA = thisWeek.some(h => h.type === "A");
    const hasB = thisWeek.some(h => h.type === "B");
    return (hasA && hasB) ? "C" : "A";
  }
  return "A";
}

function getOverloadSuggestion(ex) {
  const m = String(ex.repsTarget || "").match(/(\d+)\s*[-–]\s*(\d+)/);
  const maxRep = m ? Number(m[2]) : (parseInt(ex.repsTarget, 10) || 10);
  for (const h of state.spor.history) {
    if (!h.blocks) continue;
    for (const b of h.blocks) {
      for (const it of b.items) {
        if (it.id === ex.id || it.name === ex.name) {
          const logged = (it.sets || []).filter(s => (parseFloat(s.kg) || 0) > 0 && (parseFloat(s.reps) || 0) > 0);
          if (logged.length < 2) return null;
          const allHitTop = logged.every(s => parseFloat(s.reps) >= maxRep);
          if (!allHitTop) return null;
          const topKg = Math.max(...logged.map(s => parseFloat(s.kg) || 0));
          const inc = topKg >= 25 ? 2.5 : (topKg >= 10 ? 2 : 1);
          const nextKg = Math.round((topKg + inc) * 10) / 10;
          return { currentKg: topKg, nextKg, inc, maxRep };
        }
      }
    }
  }
  return null;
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
  showToast(`⬆️ ${ex.name}: ${nextKg} kg setlere dolduruldu!`, { type: "success" });
}

function getLastPerformance(exId, exName) {
  for (const h of state.spor.history) {
    if (!h.blocks) continue;
    for (const b of h.blocks) {
      for (const it of b.items) {
        if (it.id === exId || it.name === exName) {
          const validSets = (it.sets || []).filter(s => s.kg || s.reps);
          if (validSets.length) {
            const best = validSets.reduce((a, b) => (parseFloat(b.kg || 0) >= parseFloat(a.kg || 0) ? b : a), validSets[0]);
            return {
              date: h.date, kg: best.kg || "", reps: best.reps || "",
              text: `Son: ${best.kg ? best.kg + " kg" : "-"} × ${best.reps || "-"} (${formatShortDate(h.date)})`
            };
          }
        }
      }
    }
  }
  return null;
}

export function openTargetsModal() {
  const q = state.spor.targets;
  const n = state.spor.nutrition.targets;
  const gymGoal = Number(q.Gym ?? ((Number(q.A) || 0) + (Number(q.B) || 0))) || 2;
  document.getElementById("tQuotaGym").value = gymGoal;
  document.getElementById("tQuotaPilates").value = q.Pilates;
  document.getElementById("tQuotaVolley").value = q.Voleybol;
  document.getElementById("tNutKcal").value = n.kcal;
  document.getElementById("tNutProt").value = n.protein;
  document.getElementById("tNutCarb").value = n.carbs;
  document.getElementById("tNutFat").value = n.fat;
  document.getElementById("tNutWater").value = n.waterMl;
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
  state.spor.nutrition.targets = {
    kcal: Math.max(800, Number(document.getElementById("tNutKcal").value) || 2300),
    protein: Math.max(40, Number(document.getElementById("tNutProt").value) || 160),
    carbs: Math.max(20, Number(document.getElementById("tNutCarb").value) || 230),
    fat: Math.max(20, Number(document.getElementById("tNutFat").value) || 70),
    waterMl: Math.max(1000, Number(document.getElementById("tNutWater").value) || 3000)
  };
  saveLocal();
  pushPersonalToCloud();
  closeTargetsModal();
  onHomeRefresh();
  renderSpor();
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

let analitikSubTab = "spor"; // "spor" | "korelasyon" | "enabiz"
let corrRangeDays = 30;
let corrAiBusy = false;
let corrAiText = "";
let corrAiRange = 30;

export function setAnalitikSubTab(sub) {
  analitikSubTab = (sub === "enabiz" || sub === "korelasyon") ? sub : "spor";
  renderSpor();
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

function buildCorrelationData(daysCount = 30) {
  const sl = ensureSleepState();
  const sleepTarget = Number(sl.targetHours) || 7.5;
  const nutTargets = state.spor.nutrition?.targets || { kcal: 2300, protein: 160, waterMl: 3000 };
  const nutDays = state.spor.nutrition?.days || {};
  const weights = Array.isArray(state.spor.weights) ? state.spor.weights : [];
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
  ["ozet","aktif","beslenme","analitik","gecmis"].forEach(t => {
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
      items: b.items.map(it => ({
        id: it.id, code: it.code || "", name: it.name, repsTarget: it.reps,
        alts: [...(it.alts || [it.name])],
        sets: Array.from({ length: it.sets }, () => ({ kg: "", reps: "", done: false }))
      }))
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
  const last = sets[sets.length - 1] || { kg: "", reps: "" };
  sets.push({ kg: last.kg, reps: last.reps, done: false });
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
      id: "ex_" + name.toLowerCase().replace(/[^a-z0-9]/g, "_"),
      code: "+", name, repsTarget: "8-12", alts: [name],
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
  const last = getLastPerformance(ex.id, ex.name);
  const overload = getOverloadSuggestion(ex);
  const oldBest = prevRecords[ex.name]?.best1RM || 0;
  let currentBest1RM = 0;
  ex.sets.forEach(s => { const e1 = calcEpley1RM(s.kg, s.reps); if (e1 > currentBest1RM) currentBest1RM = e1; });
  const isPR = currentBest1RM > 0 && oldBest > 0 && currentBest1RM > oldBest;

  const rows = ex.sets.map((s, sIdx) => `
    <div class="set-row">
      <span class="muted">Set ${sIdx + 1}</span>
      <input type="number" inputmode="decimal" step="0.5" placeholder="${last && last.kg ? last.kg + ' kg' : 'kg'}" value="${s.kg || ''}" oninput="updateActiveSet(${bIdx},${iIdx},${sIdx},'kg',this.value)" />
      <input type="number" inputmode="numeric" placeholder="${last && last.reps ? last.reps : ex.repsTarget}" value="${s.reps || ''}" oninput="updateActiveSet(${bIdx},${iIdx},${sIdx},'reps',this.value)" />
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
          ${last ? `<div class="last-perf">📈 ${escapeHtml(last.text)}${oldBest ? ` • 1RM: ${oldBest} kg` : ""}</div>` : `<div class="muted" style="margin-top:2px;">Hedef: ${escapeHtml(ex.repsTarget)} tekrar</div>`}
          ${overload ? `<button type="button" class="badge green" style="margin-top:5px;cursor:pointer;border:1px solid rgba(16,185,129,0.5);" onclick="applyOverloadWeight(${bIdx},${iIdx},${overload.nextKg})">⬆️ +${overload.inc} kg dene (${overload.nextKg} kg)</button>` : ""}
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
      else if (types.has("Voleybol")) cls += " hm-volley";
      else cls += " hm-gym";
      title += ": " + [...types].join(", ");
    }
    if (i === 0) cls += " hm-today";
    cells.push(`<div class="${cls}" title="${escapeHtml(title)}"></div>`);
  }
  return { html: `<div class="heatmap-grid">${cells.join("")}</div>`, activeDays };
}

function renderSvgLineChart(points, strokeColor = "#3b82f6", unit = "kg") {
  if (points.length < 2) return `<div class="muted">Grafik için en az 2 kayıt gerekli.</div>`;
  const vals = points.map(p => p.val);
  const min = Math.min(...vals) * 0.96;
  const max = Math.max(...vals) * 1.04 || 1;
  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * 270 + 15;
    const y = 85 - ((p.val - min) / (max - min || 1)) * 70;
    return { x, y, ...p };
  });
  const poly = coords.map(c => `${c.x},${c.y}`).join(" ");
  const dots = coords.map(c => `<circle cx="${c.x}" cy="${c.y}" r="3.5" fill="${strokeColor}" />`).join("");
  const first = points[0], last = points[points.length - 1];
  return `
    <svg viewBox="0 0 300 100" style="width:100%;height:110px;">
      <polyline fill="none" stroke="${strokeColor}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />
      ${dots}
    </svg>
    <div class="row muted" style="margin-top:4px;">
      <span>İlk: ${first.val} ${unit} (${formatShortDate(first.date)})</span>
      <span>Son: <b style="color:#f3f4f6;">${last.val} ${unit}</b> (${formatShortDate(last.date)})</span>
    </div>`;
}

export function renderSpor() {
  const box = document.getElementById("spor-content");
  if (!box) return;
  preserveInputsDuring(box, () => renderSporInner(box));
}

function renderSporInner(box) {

  if (currentSporTab === "ozet") {
    const ws = getWeeklyStats();
    const next = getNextRecommendedStrength();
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
            <span class="badge amber">Sıradaki Öneri</span>
            <div style="font-weight:700;font-size:15px;margin-top:4px;">${WORKOUT_META[next]?.title || ("Üst Vücut " + next)}</div>
            <div class="muted" style="font-size:11px;">A ve B çakışmaz — art arda günler (Cmt+Paz) için uygundur.</div>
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

      ${(() => {
        const sl = getWeeklySleepStats();
        const debtColor = sl.debtHours >= 3 ? "#fda4af" : (sl.debtHours > 0.5 ? "#fcd34d" : "#6ee7b7");
        const debtTxt = sl.count
          ? (sl.debtHours > 0 ? `-${sl.debtHours} sa borç` : `+${Math.abs(sl.debtHours)} sa fazla`)
          : "İlk gece bekleniyor";
        return `
          <div class="card" style="border-color:rgba(99,102,241,0.32);background:rgba(99,102,241,0.07);">
            <div class="row" style="margin-bottom:6px;">
              <div>
                <div style="font-weight:700;font-size:13.5px;">😴 Otomatik Uyku & Borç Sayacı</div>
                <div class="muted" style="font-size:11px;">Gece son / sabah ilk açılıştan otomatik tahmin edilir (hedef ${sl.target} sa)</div>
              </div>
              <span class="badge" style="color:${debtColor};font-weight:700;">${debtTxt}</span>
            </div>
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
          </div>`;
      })()}

      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;">🎵 Apple Music Kısayolları</div>
          <button class="btn btn-xs btn-ghost" onclick="openApp('muzik')">✨ AI Müzik</button>
        </div>
        <div class="grid-2" style="gap:8px;">
          <button class="btn btn-music" onclick="openAppleMusic('gym')">🏋️ Salon Listem</button>
          <button class="btn btn-music" onclick="openAppleMusic('volley')">🏐 Voleybol Listem</button>
        </div>
      </div>`;
  } else if (currentSporTab === "aktif") {
    const sess = state.spor.activeSession;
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
  } else if (currentSporTab === "beslenme") {
    box.innerHTML = renderBeslenmeHtml();
  } else if (currentSporTab === "analitik") {
    registerEnabizHooks({ onChange: renderSpor });
    const subBar = `
      <div class="chip-row" style="margin-bottom:10px;">
        <div class="chip ${analitikSubTab === "spor" ? "active" : ""}" style="flex:1;text-align:center;" onclick="setAnalitikSubTab('spor')">📊 Spor</div>
        <div class="chip ${analitikSubTab === "korelasyon" ? "active" : ""}" style="flex:1;text-align:center;" onclick="setAnalitikSubTab('korelasyon')">🧬 Korelasyon</div>
        <div class="chip ${analitikSubTab === "enabiz" ? "active" : ""}" style="flex:1;text-align:center;" onclick="setAnalitikSubTab('enabiz')">🩸 e-Nabız</div>
      </div>`;
    if (analitikSubTab === "korelasyon") {
      box.innerHTML = subBar + renderKorelasyonHtml();
      return;
    }
    if (analitikSubTab === "enabiz") {
      box.innerHTML = subBar + renderEnabizHtml();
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

    const weights = state.spor.weights || [];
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

      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">⚖️ Kilo Takibi</div>
        <div class="row" style="margin-bottom:10px;">
          <input id="weightInput" type="number" step="0.1" placeholder="Örn: 78.5" style="margin:0;" />
          <button class="btn btn-sm btn-green" onclick="addWeight()">Kaydet</button>
        </div>
        ${renderSvgLineChart(weightPts, "#3b82f6", "kg")}
        ${weights.length ? `<div style="margin-top:8px;">${weights.slice().reverse().slice(0, 5).map(w => `<div class="list-item"><span>${escapeHtml(w.date)}</span><b>${w.kg} kg</b></div>`).join("")}</div>` : ""}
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
