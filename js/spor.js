import { ozelKapali, ozelKilitHtml } from "./security.js?v=9.39.1";
import { renderEnabizHtml, registerEnabizHooks, tahlilOzeti } from "./enabiz.js?v=9.39.1";
import {
  registerHareketHooks, renderHareketOzet, renderHareketSeans, programSeansi, hazirSeans, seansKaydi, hareketBaglami
} from "./hareket.js?v=9.39.1";
import { renderOdakHtml, registerOdakHooks, isListeAcik, odakGorunur } from "./odak.js?v=9.39.1";
import {
  state, saveLocal, todayISO, getStartOfWeekISO, formatShortDate, escapeHtml, profileDisplayName, tirnakKod
} from "./state.js?v=9.39.1";
import { pushPersonalToCloud, getScaleBackgroundRestUrl } from "./firebase.js?v=9.39.1";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.39.1";
import { showToast, preserveInputsDuring } from "./ui.js?v=9.39.1";
import { logOlay } from "./olaylar.js?v=9.39.1";
import {
  WORKOUT_META, WORKOUT_TEMPLATES, PHASES, PAIN_AREAS, agriAlanlari, donemTip, calcEpley1RM, exerciseKey, getExerciseLogs, isAssisted, isBodyweight,
  getPhase, getPlateau, getDeloadReason, ensureCoach,
  beginDeload, cancelDeload, snoozeDeload, buildWorkoutBlocks, getOverloadSuggestion, getLiveAdvice,
  applyAdaptation, estimateMinutes, getMuscleMap, getRepRecords, bestBodyweightReps, isStrengthEntry, isTemkinli
} from "./antrenor.js?v=9.39.1";
import {
  registerKocHooks, kocZaman, isKocActive, kocTick, kocBasla, kocSet, kocCevapYaz, adiDegistir, canliOzet, kapanisNotlari
} from "./koc.js?v=9.39.1";
import {
  getGunProgrami, getHazirlik, hisKaydet, hedefAdaylari, hedefOneri, hedefKoy, getHedefDurumu, hedefMesaji, getHaftaRaporu, programOzeti
} from "./program.js?v=9.39.1";
import {
  renderBeslenme, getDayNutrition, setNutritionDateToday,
  getProfileGoal, calcProfileNutritionPlan, syncNutritionTargetsFromBodyIfAuto
} from "./beslenme.js?v=9.39.1";
import { kiloEgim, kiloHizHtml, hizDurumu } from "./kilo.js?v=9.39.1";
import { teraziHtml } from "./terazi.js?v=9.39.1";
import { gelisimHtml, pasHtml, eskiHtml, rekorDuvari, kisaProgram, gununSarkisi } from "./gelisim.js?v=9.39.1";
import { tartiSupheli, ayniOlcum } from "./tarti-denetim.js?v=9.39.1";
import { vucutUstHtml } from "./vucut.js?v=9.39.1";
import { isTum, ustAcik, riskNotu, korumaSozu, GUN_SIRA } from "./tum-vucut.js?v=9.39.1";
import { kurulumHtml, ayarHtml, adimHtml, kazanimHtml, adimDurumu, registerTumHook } from "./tum-program.js?v=9.39.1";

export { getDayNutrition, setNutritionDateToday };

function hafifDuzen() {
  try { return !!getProfileGoal().hafif; }
  catch { return (state.config?.profile || "alperen") === "zeynep"; }
}

const nazikMi = () => getProfileGoal().nazik;
registerTumHook(() => { onHomeRefresh(); renderSpor(); });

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
let timerExtended = false; // bu dinlenmeye zor set payı eklendi mi
let altTarget = null;
let selectedAnalyticsEx = "";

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
      if (isAssisted(it.name)) return;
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
  const counts = { A: 0, B: 0, C: 0, G: 0, Pilates: 0, Voleybol: 0, Serbest: 0, Yuruyus: 0, Esneme: 0, Nefes: 0 };
  let totalMinutes = 0;
  thisWeek.forEach(h => {
    if (counts[h.type] !== undefined) counts[h.type]++;
    totalMinutes += Number(h.durationMin) || (h.type === "Pilates" ? 30 : h.type === "Yuruyus" ? 30 : h.type === "Esneme" ? 10 : h.type === "Nefes" ? 5 : 40);
  });
  if (hafifDuzen()) {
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
      hafif: true,
      start
    };
  }
  const t = state.spor.targets;
  const gymGoal = Number(t.Gym ?? ((Number(t.A) || 0) + (Number(t.B) || 0))) || 2;
  const gymDone = counts.A + counts.B + counts.C + counts.G;
  const doneTotal = Math.min(gymDone, gymGoal) + Math.min(counts.Pilates, t.Pilates) + Math.min(counts.Voleybol, t.Voleybol);
  const goalTotal = gymGoal + t.Pilates + t.Voleybol;
  return { counts, targets: { ...t, Gym: gymGoal }, gymDone, gymGoal, doneTotal, goalTotal, totalMinutes, hafif: false, start };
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
    window.geceDe?.();
    window.gunDurumuYaz?.();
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
  if (sl.logs[today]?.elle) return { ok: false, msg: "Bu geceyi elle düzeltmişsin, üzerine yazmadım." };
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

// "uyku|2026-12-23T23:40|2026-12-24T07:10": arka planda çalışan Apple Sağlık kestirmesinin yazdığı satır.
export function uykuArkaPlandan(ham) {
  const oku = (s) => { const m = String(s || "").match(/(\d{4})-(\d{2})-(\d{2})[T ]+(\d{1,2})[:.](\d{2})/); return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : null; };
  const [, a, b] = String(ham || "").split("|"), bas = oku(a), son = oku(b);
  if (!bas || !son) return { ok: false, msg: "Uyku saatleri okunamadı." };
  const saat = Math.round((son - bas) / 360000) / 10, saatYaz = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  if (saat < 0.5 || saat > 16 || son > Date.now() + 3600000) return { ok: false, msg: `Uyku süresi olağandışı (${saat} saat).` };
  const sl = ensureSleepState(), gun = `${son.getFullYear()}-${String(son.getMonth() + 1).padStart(2, "0")}-${String(son.getDate()).padStart(2, "0")}`;
  // Elle düzeltilmiş gece ezilmez.
  if (sl.logs[gun]?.elle) return { ok: false, msg: "Bu gece elle düzeltilmiş." };
  sl.logs[gun] = { ...(sl.logs[gun] || {}), hours: saat, bedTime: saatYaz(bas), wakeTime: saatYaz(son), auto: false, source: "Apple Sağlık" };
  saveLocal();
  pushPersonalToCloud();
  return { ok: true, msg: `😴 ${String(saat).replace(".", ",")} saat uyku Apple Sağlık'tan geldi.` };
}
export function uykuAdresKopyala() {
  const url = getScaleBackgroundRestUrl(["batch"]);
  if (!url) { showToast("Önce Ayarlar'da bulut bağlantısı gerekli.", { type: "error" }); return; }
  const elle = () => prompt("Adresi kopyala:", url);
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(() => showToast("Adres kopyalandı.", { type: "success" })).catch(elle); else elle();
}
const uykuKurulumHtml = () => `<details class="uy-kur"><summary>Apple Sağlık'tan her sabah kendisi gelsin</summary><ol>
  <li>Shortcuts'ta yeni kestirme aç. <b>Find Health Samples</b> ekle: tür Uyku, başlangıç tarihi son 14 saat, sıralama başlangıç tarihi, önce en eski, sınır 1.</li>
  <li><b>Format Date</b> ekle: bulunan örneğin başlangıç tarihi, özel biçim <code>yyyy-MM-dd'T'HH:mm</code>.</li>
  <li>Aynı ikisini bir daha ekle; bu kez bitiş tarihine göre sırala, önce en yeni, sınır 1. Bitiş tarihini aynı biçimde yaz.</li>
  <li><b>Get Contents of URL</b> ekle: adres aşağıdaki, yöntem PATCH, gövde JSON. <code>fields</code> sözlük, içinde <code>batch</code> sözlük, içinde <code>stringValue</code> metin: <code>uyku|ilk tarih|ikinci tarih</code>.</li>
  <li><b>Automation</b> sekmesinde sabah için bir saat seç, bu kestirmeyi <b>Run Immediately</b> ile bağla. Telefon kilitliyken Sağlık okunmaz, uyandıktan sonraki bir saati seç.</li>
  </ol><button class="btn btn-sm btn-cyan" style="width:100%;" onclick="uykuAdresKopyala()">Adresi kopyala</button></details>`;

export function adjustSleepForDate(iso) {
  const sl = ensureSleepState();
  const cur = sl.logs[iso]?.hours ?? 7.5;
  const val = prompt(`${iso} tahmini uyku süresi (saat, örn: 7.5):`, String(cur));
  if (val === null) return;
  const num = parseFloat(val.replace(",", "."));
  if (isNaN(num) || num <= 0 || num > 16) { showToast("Uyku süresi 0 ile 16 saat arasında olmalı.", { type: "error" }); return; }
  sl.logs[iso] = {
    ...(sl.logs[iso] || {}),
    hours: Math.round(num * 10) / 10,
    auto: false,
    elle: true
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
      if (["A", "B", "C", "G"].includes(h.type)) gym++;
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
  const hafif = !!document.getElementById("tHafif")?.checked;
  const goalType = hafif ? "maintain" : (document.getElementById("tGoalType")?.value || cur.goalType);
  const targetW = parseFloat(document.getElementById("tTargetWeight")?.value);
  return {
    ...cur,
    goalType,
    hafif,
    activityLevel: document.getElementById("tActivityLevel")?.value || cur.activityLevel,
    targetWeightKg: !hafif && !Number.isNaN(targetW) && targetW >= 35 && targetW <= 200 ? targetW : null,
    heightCm: Number(document.getElementById("tHeightCm")?.value) || cur.heightCm,
    age: Number(document.getElementById("tAge")?.value) || cur.age,
    autoUpdateOnWeight: !!document.getElementById("tAutoWeight")?.checked
  };
}

export function onTargetProfileFormChange() {
  const pg = readProfileGoalFromModal();
  const twWrap = document.getElementById("tTargetWeightWrap");
  if (twWrap) twWrap.classList.toggle("hidden", pg.hafif);
  document.getElementById("tGoalTypeWrap")?.classList.toggle("hidden", pg.hafif);

  const plan = calcProfileNutritionPlan(null, pg);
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
  setVal("tGoalType", pg.goalType);
  setVal("tActivityLevel", pg.activityLevel);
  setVal("tTargetWeight", pg.targetWeightKg ?? "");
  setVal("tHeightCm", pg.heightCm);
  setVal("tAge", pg.age);
  const hafifChk = document.getElementById("tHafif");
  if (hafifChk) hafifChk.checked = pg.hafif;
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
  const eskiHedef = { ...state.spor.nutrition.targets };
  const eskiGoal = getProfileGoal();
  const pg = readProfileGoalFromModal();
  // Kilo hızına göre yapılmış kalori ayarı eski hedefe aittir.
  if (pg.goalType !== eskiGoal.goalType) { pg.kcalAyar = 0; pg.kcalAyarTs = 0; }
  state.spor.profileGoal = pg;
  state.spor.nutrition.targets = {
    kcal: Math.max(1200, Number(document.getElementById("tNutKcal").value) || 2300),
    protein: Math.max(40, Number(document.getElementById("tNutProt").value) || 160),
    carbs: Math.max(20, Number(document.getElementById("tNutCarb").value) || 230),
    fat: Math.max(20, Number(document.getElementById("tNutFat").value) || 70),
    waterMl: Math.max(1000, Number(document.getElementById("tNutWater").value) || 3000)
  };
  // Elle yazılan hedef bir sonraki tartıda ezilmesin: sayılar plandan farklıysa otomatik güncelleme kapanır.
  const yeniHedef = state.spor.nutrition.targets;
  const farkli = (a, b) => ["kcal", "protein", "carbs", "fat", "waterMl"].some(k => Number(a[k]) !== Number(b[k]));
  let elle = false;
  if (pg.autoUpdateOnWeight && farkli(yeniHedef, calcProfileNutritionPlan(null, pg))) {
    if (farkli(yeniHedef, eskiHedef)) { pg.autoUpdateOnWeight = false; elle = true; }
    else syncNutritionTargetsFromBodyIfAuto(true);
  }
  saveLocal();
  pushPersonalToCloud(true);
  closeTargetsModal();
  onHomeRefresh();
  renderSpor();
  showToast(elle ? "✅ Kaydedildi. Hedefleri elle değiştirdiğin için otomatik güncelleme kapatıldı; aynı ekrandan açabilirsin." : "✅ Hedefler kaydedildi.", { type: "success", duration: elle ? 5500 : 2800 });
}

export function addMeasurement() {
  const shoulder = parseFloat(document.getElementById("measShoulder").value) || 0;
  const chest = parseFloat(document.getElementById("measChest").value) || 0;
  const arm = parseFloat(document.getElementById("measArm").value) || 0;
  const hip = parseFloat(document.getElementById("measHip")?.value) || 0;
  const waist = parseFloat(document.getElementById("measWaist").value) || 0;
  if (!shoulder && !chest && !arm && !waist && !hip) return;
  if ([shoulder, chest, arm, waist, hip].some(v => v && (v < 10 || v > 250))) {
    showToast("Ölçülerden biri olağandışı (10-250 cm). Kontrol et.", { type: "error" });
    return;
  }
  ["measShoulder", "measChest", "measArm", "measWaist", "measHip"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  state.spor.measurements.unshift({ id: Date.now(), date: todayISO(), shoulder, chest, arm, waist, ...(hip ? { hip } : {}) });
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

export function deleteMeasurement(id) {
  const giden = state.spor.measurements.find(m => m.id === id);
  if (!giden) return;
  state.spor.measurements = state.spor.measurements.filter(m => m.id !== id);
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
  showToast("Ölçü silindi", {
    undoLabel: "Geri Al",
    onUndo: () => {
      state.spor.measurements = [giden, ...state.spor.measurements].sort((a, b) => String(b.date).localeCompare(String(a.date)));
      saveLocal();
      pushPersonalToCloud();
      renderSpor();
    }
  });
}

export function selectAnalyticsExercise(name) {
  selectedAnalyticsEx = name;
  renderSpor();
}

let analitikSubTab = "spor"; // "spor" | "gecmis"
let vucutSubTab = "vucut"; // "vucut" | "tahlil"
let bodyChartMetric = "kg"; // "kg" | "fatPct" | "lbmKg" | "muscleKg" | "waterPct"
let bodyChartOverlay = "none"; // "none" | "fatPct" | "lbmKg"
let bodyChartRangeDays = 30; // 7 | 30 | 90 | 0 (all)
let bodyShowRollingAvg = true;
let bodyMorningOnly = false;
let bodyDayAggMode = "first"; // "first" | "avg" | "last"
let bodyManualOpen = false;
let bodyScanBusy = false;
let bodyMacroSecim = ""; // kartta denenen hedef; boşsa profildeki hedef geçerli
const MACRO_HEDEF = ["cut", "maintain", "bulk"];
function getBodyMacroGoal() {
  const g = bodyMacroSecim || getProfileGoal().goalType;
  return MACRO_HEDEF.includes(g) ? g : "maintain";
}
let detayAcik = false;
export function setVucutDetay(v) { detayAcik = !!v; }
let bodyBriefingBusy = false;
let bodyBriefingText = "";

export function setAnalitikSubTab(sub) {
  analitikSubTab = sub === "gecmis" ? "gecmis" : "spor";
  renderSpor();
}

export function setVucutSubTab(sub) {
  vucutSubTab = sub === "tahlil" ? "tahlil" : "vucut";
  renderVucut();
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
  bodyMacroSecim = MACRO_HEDEF.includes(g) ? g : "";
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

  // Akla yatkın olmayan ölçüm kaydedilmez; "Doğru, kaydet" (raw.onay) denetimi geçer.
  const eldeki = logs.find(x => x.date === date);
  if (!raw.onay && !(ayniOlcum(eldeki, entry) && (eldeki.onayli || date < yakinISO()))) {
    const neden = tartiSupheli(logs, entry);
    if (neden) {
      if (date >= yakinISO()) tartiUyariYaz(entry, neden);
      return { ok: false, supheli: true, msg: `⚠️ Tartı kaydedilmedi. ${neden}${date >= yakinISO() ? " Yeniden tartıl." : ""}` };
    }
  }
  if (raw.onay) entry.onayli = true;

  // Elle silinen bir tartı, kestirmenin 7 günlük paketiyle aynı değerde geri gelmesin.
  const silinen = state.spor.silinenTarti?.[date];
  if (silinen) {
    // Şüpheli diye kenara alınan gün (karantina) için kilo eşitliğine bakılmaz: yeni tartıda kilo aynı, yağ farklı olabilir.
    if (!raw.onay && !silinen.karantina && entry.source !== "Manuel" && Math.abs((Number(silinen.kg) || 0) - entry.kg) < 0.05) return { ok: false, msg: `${date} ölçümünü sen silmiştin, yeniden eklenmedi.` };
    delete state.spor.silinenTarti[date];
  }

  const idx = logs.findIndex(x => x.date === date);
  if (idx > -1) {
    const prevRec = logs[idx];
    // Aynı gün yalnız kilo gelirse önceki ölçümün yağ, kas, bel gibi değerleri silinmez.
    const dolu = Object.fromEntries(Object.entries(entry).filter(([, v]) => v !== null));
    logs[idx] = { ...prevRec, ...dolu };
  }
  else logs.push(entry);
  logs.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  // Keep state.spor.weights synchronized for Korelasyon & Kilo Takibi
  if (!Array.isArray(state.spor.weights)) state.spor.weights = [];
  const wIdx = state.spor.weights.findIndex(w => w.date === date);
  if (wIdx > -1) Object.assign(state.spor.weights[wIdx], { kg: entry.kg, updatedAt: entry.updatedAt });
  else state.spor.weights.push({ date, kg: entry.kg, updatedAt: entry.updatedAt });
  state.spor.weights.sort((a, b) => String(a.date).localeCompare(String(b.date)));

  if (state.spor.tartiUyari && state.spor.tartiUyari.date <= date) state.spor.tartiUyari = { ...state.spor.tartiUyari, kapali: true, ts: Date.now() };
  const synced = syncNutritionTargetsFromBodyIfAuto();
  saveLocal();
  pushPersonalToCloud(true);
  const bits = [`${entry.kg} kg`];
  if (entry.fatPct !== null) bits.push(`%${entry.fatPct} yağ`);
  if (entry.muscleKg !== null) bits.push(`${entry.muscleKg} kg kas`);
  if (synced?.plan?.kcal) bits.push(`🎯 ${synced.plan.kcal} kcal`);
  return { ok: true, entry, msg: `⚖️ ${bits.join(" • ")} kaydedildi!` };
}

// Son üç günün ölçümü "yeni" sayılır: uyarı yalnız bunlar için çıkar.
const yakinISO = () => { const d = new Date(`${todayISO()}T12:00:00`); d.setDate(d.getDate() - 3); return d.toLocaleDateString("sv-SE"); };

// Aynı ölçüm yeniden gelirse (kestirme 7 günü her seferinde yollar) hiçbir şey yazılmaz: yazmak döngü kurar.
function tartiUyariYaz(e, neden) {
  const u = state.spor.tartiUyari;
  if (u && u.date === e.date && ayniOlcum(u.olcum, e)) return;
  state.spor.tartiUyari = { date: e.date, neden, olcum: e, ts: Date.now() };
  saveLocal();
  pushPersonalToCloud(true);
}

const acikTartiUyari = () => {
  const u = state.spor?.tartiUyari;
  return u && !u.kapali && u.date >= yakinISO() ? u : null;
};

// Denetimden önce kaydedilmiş dünkü ya da bugünkü şüpheli ölçüm kenara alınır; "Doğru, kaydet" geri getirir.
export function tartiDenetle() {
  const logs = ensureBodyLogs(), son = logs.at(-1);
  if (!son || son.onayli || son.date < yakinISO()) return false;
  const neden = tartiSupheli(logs, son);
  if (!neden) return false;
  state.spor.bodyLogs = logs.filter(x => x !== son);
  state.spor.weights = (state.spor.weights || []).filter(x => x.date !== son.date);
  state.spor.silinenTarti = { ...(state.spor.silinenTarti || {}), [son.date]: { ts: Date.now(), kg: son.kg, karantina: true } };
  state.spor.tartiUyari = { date: son.date, neden, olcum: son, ts: Date.now() };
  syncNutritionTargetsFromBodyIfAuto();
  saveLocal();
  pushPersonalToCloud(true);
  return true;
}

export function tartiUyariHtml() {
  const u = acikTartiUyari();
  if (!u) return "";
  return `<div class="card" style="border:2px solid var(--warning,#f59e0b);font-size:13.5px;line-height:1.5;">
    <b>⚠️ Tartı kaydedilmedi, yeniden tartıl</b><br><span class="muted">${u.date}: ${u.neden} Aç karnına, çıplak ve kuru ayakla, sert zeminde tartıl. Sonra yeni ölçümü gönder.</span>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;">
      <button class="btn btn-sm btn-green" onclick="triggerBodySyncShortcut()">Yeniden tartıldım, al</button>
      <button class="btn btn-sm btn-ghost" onclick="tartiKabulEt()">Doğru, kaydet</button>
      <button class="btn btn-sm btn-ghost" onclick="tartiUyariKapat()">Kapat</button>
    </div>
  </div>`;
}

export function tartiKabulEt() {
  const u = acikTartiUyari();
  if (!u) return;
  const res = recordBodyComposition({ ...u.olcum, onay: true });
  showToast(res.msg, { type: res.ok ? "success" : "error" });
  refreshBodyUi();
}

export function tartiUyariKapat() {
  if (!state.spor.tartiUyari) return;
  state.spor.tartiUyari = { ...state.spor.tartiUyari, kapali: true, ts: Date.now() };
  saveLocal();
  pushPersonalToCloud();
  refreshBodyUi();
}

export function getTartiAlerts() {
  const u = acikTartiUyari();
  return u ? [{ kind: "home", git: ["vucut"], icon: "⚖️", title: "Tartı şüpheli, yeniden tartıl", badge: "Kaydedilmedi", date: u.date, urgent: true }] : [];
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
      // 0..1 oranı (yağ) tek ondalığa yuvarlanırsa bozulur (0,23 -> 0,2).
      byDate[dt].vals.push(val < 1 ? val : Math.round(val * 10) / 10);
      if (tm) byDate[dt].times.push(tm);
    }
  }
  return byDate;
}

// Paketten gelen ham aday, denetimin beklediği birimlere çevrilir (oran 0..1 gelebilir, kütle gram olabilir).
function sayisal(date, a) {
  let kg = parseNumLoose(a.kg), fatPct = parseNumLoose(a.fat), lbmKg = parseNumLoose(a.lbm);
  if (kg > 500) kg /= 1000;
  if (lbmKg > 500) lbmKg /= 1000;
  if (fatPct > 0 && fatPct < 1) fatPct *= 100;
  if (fatPct === null && lbmKg > 0 && lbmKg < kg) fatPct = ((kg - lbmKg) / kg) * 100;
  return { date, kg, fatPct, lbmKg };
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
  // Günde birden çok tartı varsa her biri yağ ve yağsız kütlesiyle eşlenir (saat tutuyorsa saatle, yoksa sırayla).
  const esle = (info, t, i) => {
    if (!info) return undefined;
    const j = t ? info.times.indexOf(t) : -1;
    return j > -1 ? info.vals[j] : info.vals[i];
  };
  for (const [dt, info] of Object.entries(wMap)) {
    const d = ensureDay(dt);
    d.adaylar = info.vals.map((v, i) => {
      const t = info.times[i] || null;
      return { kg: v, time: t, fat: esle(fMap[dt], t, i), lbm: esle(lMap[dt], t, i) };
    });
  }
  for (const [dt, info] of Object.entries(fMap)) if (!wMap[dt]) ensureDay(dt).fat = info.vals[0];
  for (const [dt, info] of Object.entries(lMap)) if (!wMap[dt]) ensureDay(dt).lbm = info.vals[0];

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

  tartiDenetle();
  const savedEntries = [];
  let supheli = null;
  for (const dt of sortedDates) {
    if (dt > todayISO()) continue; // gün/ay karışmış tarih ileriye düşer
    const rec = byDate[dt];
    if (rec.adaylar) {
      // Günün akla yatkın ilk ölçümü alınır; hiçbiri uymuyorsa sonuncusu uyarıya yazılır.
      const uygun = rec.adaylar.filter(a => !tartiSupheli(ensureBodyLogs(), sayisal(dt, a)));
      const liste = uygun.length ? uygun : rec.adaylar.slice(-1);
      const ilk = liste[0];
      Object.assign(rec, { kg: ilk.kg, fat: ilk.fat, lbm: ilk.lbm, time: ilk.time || "", readings: liste.map(a => ({ kg: a.kg, time: a.time })) });
      delete rec.adaylar;
    }
    if (rec.kg === undefined || rec.kg === null) continue;
    const res = recordBodyComposition(rec);
    if (res.ok && res.entry) savedEntries.push(res.entry);
    else if (res.supheli && dt >= yakinISO()) supheli = res;
  }
  if (supheli) return { ok: savedEntries.length > 0, supheli: true, count: savedEntries.length, msg: supheli.msg };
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
  }
  if (res.ok || res.supheli) refreshBodyUi();
}

export function deleteBodyLog(date) {
  const kayit = ensureBodyLogs().find(x => x.date === date);
  const kilo = (state.spor.weights || []).find(x => x.date === date);
  if (!kayit) return;
  state.spor.bodyLogs = state.spor.bodyLogs.filter(x => x.date !== date);
  state.spor.weights = (state.spor.weights || []).filter(x => x.date !== date);
  state.spor.silinenTarti = { ...(state.spor.silinenTarti || {}), [date]: { ts: Date.now(), kg: kayit.kg } };
  syncNutritionTargetsFromBodyIfAuto();
  saveLocal();
  pushPersonalToCloud();
  refreshBodyUi();
  showToast(`${date} ölçümü silindi`, {
    undoLabel: "Geri Al",
    onUndo: () => {
      delete state.spor.silinenTarti[date];
      const ts = Date.now();
      const geri = (l, x) => [...(l || []).filter(y => y.date !== date), { ...x, updatedAt: ts }].sort((a, b) => String(a.date).localeCompare(String(b.date)));
      state.spor.bodyLogs = geri(state.spor.bodyLogs, kayit);
      if (kilo) state.spor.weights = geri(state.spor.weights, kilo);
      syncNutritionTargetsFromBodyIfAuto();
      saveLocal();
      pushPersonalToCloud();
      refreshBodyUi();
    }
  });
}

const tarihGecerli = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || "")) && d <= todayISO() && !Number.isNaN(new Date(`${d}T12:00:00`).getTime());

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
{"kg":78.4,"fatPct":18.5,"muscleKg":60.2,"waterPct":58.4,"boneKg":3.1,"visceral":7,"bmr":1760,"bmi":23.4,"score":84,"date":"2026-12-19","time":"08:12"}
"date" ölçümün ekranda yazan tarihidir (YYYY-AA-GG; yıl yazmıyorsa bugün ${todayISO()} kabul edip en yakın geçmiş tarihi seç), yazmıyorsa null.`;
    const raw = await callGemini([
      { text: prompt },
      { inlineData: { mimeType: mime, data: base64 } }
    ], true, { preferLite: true, fast: true, maxOutputTokens: 260 });
    const parsed = extractJsonObject(raw);
    const res = recordBodyComposition({ ...parsed, date: tarihGecerli(parsed?.date) ? parsed.date : null, source: "Zepp SS" });
    showToast(res.msg, { type: res.ok ? "success" : "error", duration: 4000 });
  } catch (err) {
    showToast("Ekran görüntüsü okunamadı: " + (err?.message || "Hata"), { type: "error" });
  } finally {
    bodyScanBusy = false;
    if (event?.target) event.target.value = "";
    refreshBodyUi();
  }
}

// Hedefler 7 günlük ortalamadan hesaplanır (beslenme.js); burada yalnız denenen hedef türü değişir.
function calcBodyMacroRecommendation(latest, goal) {
  if (!latest) return null;
  const pg = getProfileGoal();
  return calcProfileNutritionPlan(null, pg.hafif || pg.goalType === goal ? pg : { ...pg, goalType: goal, kcalAyar: 0 });
}

export function applyBodyMacrosToNutrition() {
  const pg = getProfileGoal();
  if (!ensureBodyLogs().length) {
    showToast("Önce bir vücut ölçümü kaydet.", { type: "info" });
    return;
  }
  const goal = getBodyMacroGoal();
  const degisti = !pg.hafif && pg.goalType !== goal;
  // Hedef türü profile de yazılır; yoksa sonraki tartıda eski hedefe dönerdi.
  state.spor.profileGoal = { ...pg, ...(degisti ? { goalType: goal, kcalAyar: 0, kcalAyarTs: 0 } : {}), autoUpdateOnWeight: true };
  bodyMacroSecim = "";
  const rec = syncNutritionTargetsFromBodyIfAuto(true)?.plan;
  saveLocal();
  pushPersonalToCloud(true);
  if (rec) showToast(`🎯 Hedefler güncellendi: ${rec.kcal} kcal • ${rec.protein}g P • ${rec.carbs}g K • ${rec.fat}g Y`, { type: "success", duration: 4200 });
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
  const enYeni = meas.filter(m => m?.waist).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  if (enYeni) return { val: Number(enYeni.waist), date: enYeni.date };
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

function calcLbmRetention(logs, hafif) {
  const valid = logs.filter(x => x.effKg != null && x.effLbm != null);
  if (valid.length < 2) return null;
  // Son değer tek tartıya değil, son üç ölçümün ortancasına dayanır (tek sapma sonucu değiştirmesin).
  const son3 = valid.slice(-3), orta = (k) => [...son3.map(x => x[k])].sort((a, b) => a - b)[Math.floor(son3.length / 2)];
  const latest = valid.length >= 5 ? { ...valid[valid.length - 1], effKg: orta("effKg"), effLbm: orta("effLbm") } : valid[valid.length - 1];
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
  if (hafif) {
    badge = `LBM ${dLbm >= 0 ? "+" : ""}${dLbm} kg`;
    detail = `${spanDays} günde toplam ${dKg >= 0 ? "+" : ""}${dKg} kg • Yağsız kütle ${dLbm >= 0 ? "korunuyor/artıyor" : `${dLbm} kg`}.`;
    color = "#38bdf8";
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
  detail += " Tartının yağsız kütle tahmini gün gün 1-2 kg oynar, tek ölçüme göre karar verme.";
  return { spanDays, dKg, dLbm, dFatKg, badge, detail, color };
}

function detectWaterRetentionAlert(logs, hafif) {
  if (hafif || logs.length < 2) return null;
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
    title: `💧 Su tutulması olabilir (+${dKg} kg)`,
    text: `${gapDays} günde +${dKg} kg çoğunlukla su olabilir${reasons.length ? ` (${reasons.join(", ")})` : ""}. Bol su içip rutine devam et; 24–48 saatte dengelenir.`
  };
}

function calcAdaptiveTDEE(logs, formulaTdee) {
  const nutDays = state.spor?.nutrition?.days || {};
  const now = new Date();
  const kcalEntries = [];
  // Bugün henüz bitmedi; yarım gün ortalamayı ve "gerçek yakım"ı düşük gösterir.
  for (let i = 1; i <= 21; i++) {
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
  const dailyEnergyDelta = (kiloEgim(recentLogs, 22)?.gunluk || 0) * 7700;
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
  if (total < 8) return { ready: false, pairs: total };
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
    const hafifMi = hafifDuzen();
    const isFemale = pg.gender === "female";
    const hCm = Number(pg.heightCm) || (isFemale ? 165 : 178);
    const latest = logs[logs.length - 1];
    const ffmi = calcFFMI(latest.effLbm, hCm, isFemale);
    const ret = calcLbmRetention(logs, hafifMi);
    const waist = getLatestWaistCm(logs);
    const whtr = waist ? (waist.val / hCm).toFixed(2) : null;
    const macroRec = calcBodyMacroRecommendation(latest, getBodyMacroGoal());
    const adTdee = calcAdaptiveTDEE(logs, macroRec?.tdee);
    const slStats = getWeeklySleepStats();
    const wkStats = getWeeklyStats();
    const last14 = logs.slice(-14).map(x => `${x.date}: ${x.effKg}kg${x.fatPct != null ? `, %${x.fatPct} yağ` : ""}${x.effLbm != null ? `, ${x.effLbm}kg LBM` : ""}`).join(" | ");
    const persona = hafifMi
      ? "Sen Fzt. Dre — sakin konuşan bir fizyoterapistsin. Kalori açığı, kilo hedefi ya da zayıflama önerme; dinlenme, düzenli öğün, su, uyku ve hafif hareket (yürüyüş, pilates/yoga, esneme, nefes; yüzme hariç) odaklı konuş. Yağ, kas ve LBM değerlerine dayanarak yorum yapma, baskı kurma."
      : isTum()
      ? `Sen Koç Jr — kanıta dayalı kuvvet ve vücut kompozisyonu koçusun. Tüm vücut programı uygulanıyor. Cesaret verici konuş; kalan kiloyu, toplam hedefi ve kaçan günü söyleme, yargılama. Günlük kalori açığı 500'ü geçmesin. ${korumaSozu()}`
      : `Sen Koç Jr — kanıta dayalı hipertrofi ve vücut kompozisyonu koçusun (chest-supported row yok${Number(state.spor.targets?.Voleybol) > 0 ? "" : ", voleybol hedefte yok"}).`;

    const prompt = `${persona}
Profil: ${profileDisplayName()} (${isFemale ? "Kadın" : "Erkek"}, ${hCm} cm${hafifMi ? ", hafif düzen" : ""}).
Son ölçümler (14 gün): ${last14}
Güncel: ${latest.effKg} kg, Yağ %${latest.fatPct ?? "?"}, LBM ${latest.effLbm ?? "?"} kg, FFMI ${ffmi ? `${ffmi.val} (${ffmi.band})` : "?"}, Visseral ${latest.visceral ?? "?"}, Bel/Boy ${whtr ?? "?"}.
LBM Koruma: ${ret ? `${ret.badge} (${ret.detail})` : "yeni başlıyor"}.
Adaptive TDEE: ${adTdee.ready ? `${adTdee.adaptive} kcal (ort. alım ${adTdee.avgKcal} kcal)` : `henüz yeterli beslenme günü yok (${adTdee.nutCount}/5)`}.
Haftalık Uyku Ort.: ${slStats?.avgHours ? `${slStats.avgHours} saat` : "bilinmiyor"}. Bu hafta antrenman: ${wkStats?.doneTotal ?? 0} seans.

Türkçe, kısa ve net tam 3 aksiyon maddesi yaz (her madde max 2 cümle):
1) Beslenme & Protein/Kalori kararı
2) Antrenman / Hareket & LBM aksiyonu
3) Hidrasyon / Uyku / Ölçüm stratejisi`;

    const reply = await callGemini([{ text: prompt }], false, { preferLite: false, quick: true, maxOutputTokens: 500 });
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
  const tab = (id, label) => `<button class="tab-btn ${vucutSubTab === id ? "active" : ""}" onclick="setVucutSubTab('${id}')">${label}</button>`;
  const tabs = `<div class="tabs">${tab("vucut", "⚖️ Vücut & Uyku")}${tab("tahlil", "🩸 Tahliller")}</div>`;
  if (vucutSubTab === "tahlil") {
    registerEnabizHooks({ onChange: renderVucut });
    return (hafifDuzen() ? tabs : `<button class="btn btn-xs btn-ghost" style="margin-bottom:10px;" onclick="setVucutSubTab('vucut')">‹ Vücut</button>`) + (ozelKapali() ? ozelKilitHtml("Tahliller") : renderEnabizHtml());
  }
  // Hafif düzenin ekranı bilerek eski hâlindedir.
  if (hafifDuzen()) return tabs + tartiUyariHtml() + renderSleepCardHtml() + renderBodyCompositionHtml();
  const logs = getBodyNormalizedLogs(), pg = getProfileGoal(), su = detectWaterRetentionAlert(logs, false), hiz = hizDurumu(logs, pg);
  return tartiUyariHtml() + vucutUstHtml({
    logs, pg, uyku: getWeeklySleepStats(), bel: getLatestWaistCm(logs), tahlil: ozelKapali() ? "🔒 Kilitli" : tahlilOzeti(),
    uykuHtml: sleepCardOpen ? renderSleepCardHtml() : "",
    ekleHtml: bodyManualOpen ? `<div style="padding:4px 0 12px;">${olcumHtml()}</div>` : "",
    uyariHtml: (su ? `<div class="card" style="font-size:13px;line-height:1.45;"><b>${su.title}</b><br><span class="muted">${su.text}</span></div>` : "") + (hiz.delta ? kiloHizHtml(logs) : "")
  }) + `<details class="vc-hepsi" ${vucutHepsi ? "open" : ""} ontoggle="vucutHepsiAc(this.open)"><summary class="card">🔬 Bütün değerler ve grafikler</summary>${vucutHepsi ? renderBodyCompositionHtml() : ""}</details>`;
}
let vucutHepsi = false;
export function vucutHepsiAc(v) { if (vucutHepsi !== !!v) { vucutHepsi = !!v; renderVucut(); } }
export function vucutUyku() { sleepCardOpen = !sleepCardOpen; renderVucut(); }
export function vucutOlcum() { bodyManualOpen = !bodyManualOpen; renderVucut(); }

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
      ${uykuKurulumHtml()}
    </details>`;
}

function olcumHtml() {
  return `
      <div class="row" style="gap:6px;margin-bottom:10px;flex-wrap:wrap;">
        <button class="btn btn-xs btn-green" style="flex:1.2;" onclick="triggerBodySyncShortcut()">🔄 Tartıyı Çek</button>
        <label class="btn btn-xs btn-purple" style="flex:1;text-align:center;cursor:pointer;margin:0;">
          ${bodyScanBusy ? "⏳ Okunuyor..." : "📷 Zepp SS"}
          <input type="file" accept="image/*" style="display:none;" onchange="handleZeppScreenshot(event)" ${bodyScanBusy ? "disabled" : ""} />
        </label>
        <button class="btn btn-xs btn-cyan" onclick="copyBackgroundScaleUrl()" title="Safari açmadan arka planda güncelleyen URL">🔇 Arka Plan URL</button>
        ${hafifDuzen() ? `<button class="btn btn-xs btn-ghost" onclick="toggleBodyManualForm()">✏️ Manuel</button>` : ""}
      </div>

      ${bodyManualOpen ? `
        <div class="section-box" style="margin-bottom:10px;">
          <div class="grid-2" style="gap:6px;margin-bottom:6px;">
            <input id="bodyInKg" type="number" step="0.1" placeholder="Kilo (kg) *" style="margin:0;" />
            <input id="bodyInFat" type="number" step="0.1" placeholder="Yağ Oranı (%)" style="margin:0;" />
            <input id="bodyInLbm" type="number" step="0.1" placeholder="Yağsız kütle (kg)" style="margin:0;" />
            <input id="bodyInMuscle" type="number" step="0.1" placeholder="Kas Kütlesi (kg)" style="margin:0;" />
            <input id="bodyInWater" type="number" step="0.1" placeholder="Su Oranı (%)" style="margin:0;" />
            <input id="bodyInVisc" type="number" step="1" placeholder="İç yağ (1-20)" style="margin:0;" />
            <input id="bodyInWaist" type="number" step="0.5" placeholder="Bel Çevresi (cm)" style="margin:0;" />
            <input id="bodyInTime" type="time" placeholder="Saat" style="margin:0;" />
          </div>
          <div class="muted" style="font-size:10.5px;margin-bottom:6px;">05:00–10:30 arası ölçümler otomatik <b>🌅 Sabah Aç</b> etiketlenir. Gerisi kendiliğinden hesaplanır.</div>
          <button class="btn btn-sm btn-green" style="width:100%;" onclick="saveManualBodyLog()">💾 Ölçümü Kaydet</button>
        </div>` : ""}`;
}

function renderBodyCompositionHtml() {
  const allLogs = getBodyNormalizedLogs();
  const pg = getProfileGoal();
  const hafifMi = hafifDuzen();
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
  const whtrColor = !whtr ? "#94a3b8" : (hafifMi || pg.nazik ? "#f472b6" : (whtr < 0.50 ? "#34d399" : (whtr < 0.58 ? "#fbbf24" : "#f43f5e")));
  const whtrLbl = !whtr ? "—" : (hafifMi || pg.nazik ? `${waist.val} cm` : (whtr < 0.50 ? "İdeal" : (whtr < 0.58 ? "Dikkat" : "Yüksek")));
  const viscVal = latest?.visceral;
  const viscColor = viscVal == null ? "#94a3b8" : (viscVal <= 9 ? "#34d399" : (viscVal <= 14 ? "#fbbf24" : "#f43f5e"));

  const retention = calcLbmRetention(allLogs, hafifMi || pg.nazik);
  const waterAlert = detectWaterRetentionAlert(allLogs, hafifMi);
  const wow = calcWeekOverWeekBody(allLogs);
  const bodyMacroGoal = getBodyMacroGoal();
  const macroRec = calcBodyMacroRecommendation(latest, bodyMacroGoal);
  const adTdee = calcAdaptiveTDEE(allLogs, macroRec?.tdee);
  const relStrength = calcRelativeStrength(latest?.effKg);
  const sleepCorr = calcSleepScaleCorrelation(allLogs);
  const hasMultiDayReadings = allLogs.some(x => Array.isArray(x.readings) && x.readings.length > 1);

  const fmtDelta = (curr, old, unit = "", invertGood = false) => {
    if (curr === null || curr === undefined || old === null || old === undefined) return "";
    const d = Math.round((curr - old) * 10) / 10;
    if (d === 0) return `<span class="muted">±0</span>`;
    const isGood = hafifMi || pg.nazik ? true : (invertGood ? d < 0 : d > 0);
    return `<span style="color:${isGood ? "#34d399" : "#fbbf24"};">${d > 0 ? "+" : ""}${d}${unit}</span>`;
  };

  const chartMeta = {
    kg: { label: "Kilo", color: "#f59e0b", unit: "kg" },
    fatPct: { label: "Yağ Oranı", color: "#f43f5e", unit: "%" },
    lbmKg: { label: "Yağsız kütle", color: "#10b981", unit: "kg" },
    muscleKg: { label: "Kas Kütlesi", color: "#34d399", unit: "kg" },
    waterPct: { label: "Su Oranı", color: "#38bdf8", unit: "%" }
  }[bodyChartMetric] || { label: "Kilo", color: "#f59e0b", unit: "kg" };

  return `
    <div class="card">
      <div class="row" style="margin-bottom:8px;">
        <div>
          <div style="font-weight:700;font-size:14.5px;">⚖️ Vücut değerleri</div>
          <div class="muted" style="font-size:11px;">${latest ? `Son: ${escapeHtml(latest.date)}${latest.time ? ` ${escapeHtml(latest.time)}` : ""}${latest.isMorning ? " 🌅 Sabah Aç" : ""} • ${escapeHtml(latest.source || "Zepp")}` : "Zepp Life arka plan senkronu veya ekran görüntüsüyle başla"}</div>
        </div>
        ${ffmi ? `<span class="badge" style="background:rgba(167,139,250,0.16);color:${ffmi.color};border:1px solid rgba(167,139,250,0.35);">Kas endeksi ${ffmi.val}</span>` : ""}
      </div>

      ${hafifMi ? olcumHtml() : ""}

      ${latest ? `
        <div class="corr-kpi-grid" style="margin-bottom:6px;">
          <div class="corr-kpi">
            <div class="corr-kpi-lbl">⚖️ Kilo</div>
            <div class="corr-kpi-val" style="color:#f59e0b;">${latest.effKg} kg</div>
            <div class="corr-kpi-sub">${fmtDelta(latest.effKg, prev?.effKg, " kg", true) || "Güncel"}</div>
          </div>
          <div class="corr-kpi">
            <div class="corr-kpi-lbl">🔥 Yağ Oranı</div>
            <div class="corr-kpi-val" style="color:#f43f5e;">${latest.fatPct != null ? `%${latest.fatPct}` : "—"}</div>
            <div class="corr-kpi-sub">${fmtDelta(latest.fatPct, prev?.fatPct, "%", true) || "Tartıdan"}</div>
          </div>
          <div class="corr-kpi">
            <div class="corr-kpi-lbl">🧬 Yağsız kütle</div>
            <div class="corr-kpi-val" style="color:#10b981;">${latest.effLbm != null ? `${latest.effLbm} kg` : "—"}</div>
            <div class="corr-kpi-sub">${fmtDelta(latest.effLbm, prev?.effLbm, " kg", false) || (latest.muscleKg ? `Kas: ${latest.muscleKg} kg` : "—")}</div>
          </div>
          <div class="corr-kpi">
            <div class="corr-kpi-lbl">🏋️ Kas endeksi</div>
            <div class="corr-kpi-val" style="color:${ffmi ? ffmi.color : "#94a3b8"};">${ffmi ? ffmi.val : "—"}</div>
            <div class="corr-kpi-sub">${ffmi ? `${ffmi.band} • Norm ${ffmi.normVal}` : `${heightCm} cm`}</div>
          </div>
          <div class="corr-kpi">
            <div class="corr-kpi-lbl">💧 Su • 💪 Kas</div>
            <div class="corr-kpi-val" style="font-size:14.5px;color:#38bdf8;">${latest.waterPct != null ? `%${latest.waterPct}` : "—"} • ${latest.muscleKg != null ? `${latest.muscleKg}kg` : "—"}</div>
            <div class="corr-kpi-sub">Bazal: ${latest.bmr ? `${latest.bmr} kcal` : "—"}</div>
          </div>
          <div class="corr-kpi">
            <div class="corr-kpi-lbl">🫀 İç yağ • 📏 Bel/Boy</div>
            <div class="corr-kpi-val" style="font-size:14.5px;">
              <span style="color:${viscColor};">${viscVal ?? "—"}</span>
              <span class="muted"> • </span>
              <span style="color:${whtrColor};">${whtr ?? "—"}</span>
            </div>
            <div class="corr-kpi-sub">${whtr ? `Oran: ${whtrLbl}` : "Manuel/Zepp SS ekle"}</div>
          </div>
        </div>

        ${hafifMi ? `<div class="muted" style="font-size:11px;">Yağ, kas ve FFMI değerleri yaklaşıktır.</div>` : ""}
        ${waterAlert && hafifMi ? `
          <div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.32);font-size:11.5px;line-height:1.45;">
            <b style="color:#7dd3fc;">${waterAlert.title}</b><br>
            <span class="muted">${waterAlert.text}</span>
          </div>` : ""}

        ${retention ? `
          <div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(16,185,129,0.09);border:1px solid rgba(16,185,129,0.28);font-size:11.5px;line-height:1.45;">
            <div class="row" style="margin-bottom:2px;">
              <b style="color:${retention.color};">🧬 Kas korunuyor mu?</b>
              <span class="badge" style="background:rgba(15,23,42,0.5);color:${retention.color};">${retention.badge}</span>
            </div>
            <span class="muted">${retention.detail}</span>
          </div>` : ""}
      ` : `
        <div class="muted" style="font-size:12px;line-height:1.5;padding:6px 0;">
          Henüz tartı ölçümü yok. <b>🔇 Arka Plan URL</b> ile sessiz Apple Shortcuts bağlantısını kurduğunda tartı verilerin otomatik buraya akar.
        </div>`}
    </div>

    ${!hafifMi && hizDurumu(allLogs, pg).delta ? "" : kiloHizHtml(allLogs)}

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
          <div class="chip ${bodyChartMetric === "lbmKg" ? "active-green" : ""}" onclick="setBodyChartMetric('lbmKg')">🧬 Yağsız</div>
          <div class="chip ${bodyChartMetric === "muscleKg" ? "active-green" : ""}" onclick="setBodyChartMetric('muscleKg')">💪 Kas</div>
          <div class="chip ${bodyChartMetric === "waterPct" ? "active-cyan" : ""}" onclick="setBodyChartMetric('waterPct')">💧 Su %</div>
        </div>
        <div class="row" style="gap:5px;margin-bottom:8px;flex-wrap:wrap;">
          <button class="btn btn-xs ${bodyShowRollingAvg ? "btn-cyan" : "btn-ghost"}" style="font-size:10.5px;padding:3px 8px;" onclick="toggleBodyRollingAvg()">〰️ 7G Ort.</button>
          ${bodyChartMetric === "kg" ? `
            <button class="btn btn-xs ${bodyChartOverlay === "fatPct" ? "btn-rose" : "btn-ghost"}" style="font-size:10.5px;padding:3px 8px;" onclick="setBodyChartOverlay('${bodyChartOverlay === "fatPct" ? "none" : "fatPct"}')">+ Yağ %</button>
            <button class="btn btn-xs ${bodyChartOverlay === "lbmKg" ? "btn-green" : "btn-ghost"}" style="font-size:10.5px;padding:3px 8px;" onclick="setBodyChartOverlay('${bodyChartOverlay === "lbmKg" ? "none" : "lbmKg"}')">+ Yağsız</button>
          ` : ""}
          ${hasAnyMorning ? `<button class="btn btn-xs ${bodyMorningOnly ? "btn-amber" : "btn-ghost"}" style="font-size:10.5px;padding:3px 8px;" onclick="toggleBodyMorningOnly()">🌅 Sabah Aç</button>` : ""}
          ${hasMultiDayReadings ? `
            <button class="btn btn-xs btn-ghost" style="font-size:10.5px;padding:3px 8px;" onclick="setBodyDayAggMode('${bodyDayAggMode === "first" ? "avg" : (bodyDayAggMode === "avg" ? "last" : "first")}')">
              Gün içi: ${bodyDayAggMode === "first" ? "🌅 İlk" : (bodyDayAggMode === "avg" ? "⚖️ Ort." : "🕘 Son")}
            </button>` : ""}
        </div>
        ${renderBodyTrendSvg(chartLogs, bodyChartMetric, chartMeta.color, chartMeta.unit, bodyChartOverlay, bodyShowRollingAvg)}
      </div>` : ""}

    <div class="card" style="border-color:rgba(167,139,250,0.35);">
      <div class="row" style="margin-bottom:6px;">
        <div style="font-weight:700;font-size:13.5px;">${hafifMi ? "🩺 Fzt. Dre • Haftalık Vücut Brifingi" : "🧠 Koç Jr • Haftalık Vücut Brifingi"}</div>
        <button class="btn btn-xs btn-purple" onclick="generateBodyCoachBriefing()" ${bodyBriefingBusy ? "disabled" : ""}>${bodyBriefingBusy ? "⏳ Analiz..." : "✨ Analiz Al"}</button>
      </div>
      ${bodyBriefingText ? `
        <div style="font-size:12px;line-height:1.55;white-space:pre-line;color:#e2e8f0;">${escapeHtml(bodyBriefingText)}</div>
      ` : `
        <div class="muted" style="font-size:11.5px;line-height:1.45;">Son 14 günlük kilo, yağsız kütle, uyku, beslenme ve antrenman verini tek pakette analiz edip 3 net aksiyon verir.</div>
      `}
    </div>

    ${allLogs.length ? `
      <div class="card">
        <div style="font-weight:700;font-size:13px;margin-bottom:6px;">🕘 Son Ölçümler (${allLogs.length})</div>
        ${allLogs.slice().reverse().slice(0, 8).map(x => `
          <div class="list-item" style="font-size:12px;">
            <div>
              <b>${escapeHtml(x.date)}</b>${x.time ? ` <span class="muted" style="font-size:10.5px;">${escapeHtml(x.time)}${x.isMorning ? " 🌅" : ""}</span>` : ""} • <b>${x.effKg} kg</b>${Array.isArray(x.readings) && x.readings.length > 1 ? ` <span class="muted" style="font-size:10px;">(${x.readings.length} ölçüm)</span>` : ""}
              <div class="muted" style="font-size:11px;">${x.fatPct != null ? `Yağ %${x.fatPct}` : ""}${x.effLbm != null ? ` • Yağsız ${x.effLbm} kg` : ""}${x.visceral != null ? ` • İç yağ ${x.visceral}` : ""}${x.waistCm != null ? ` • Bel ${x.waistCm}cm` : ""}</div>
            </div>
            <button class="btn btn-xs btn-ghost" onclick="deleteBodyLog('${escapeHtml(x.date)}')">✕</button>
          </div>`).join("")}
      </div>` : ""}

    <details ${detayAcik ? "open" : ""} ontoggle="setVucutDetay(this.open)">
      <summary class="card" style="cursor:pointer;font-weight:700;font-size:13.5px;">🔬 Detaylı analiz <span class="muted" style="font-weight:500;font-size:11.5px;">hafta kıyası, makro hedefi, güç, uyku</span></summary>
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
            <div class="muted" style="font-size:10px;">Yağsız kütle</div>
            <div style="font-weight:700;font-size:13px;color:#10b981;">${wow.lbmA != null ? `${wow.lbmA} kg` : "—"}</div>
            <div style="font-size:10.5px;">${fmtDelta(wow.lbmA, wow.lbmB, " kg", false) || "—"}</div>
          </div>
        </div>
      </div>` : ""}

    ${macroRec ? `
      <div class="card" style="border-color:rgba(16,185,129,0.35);">
        <div class="row" style="margin-bottom:6px;">
          <div style="font-weight:700;font-size:13.5px;">${macroRec.hafif ? "🥗 Günlük beslenme" : "🥩 Günlük yakım ve makro hedefi"}</div>
          <button class="btn btn-xs btn-ghost" onclick="openTargetsModal()">⚙️ Profil</button>
        </div>
        ${macroRec.hafif ? `
          <div class="badge" style="margin-bottom:8px;">${macroRec.goalLabel}</div>
        ` : `
          <div class="chip-row" style="margin-bottom:8px;">
            <div class="chip ${bodyMacroGoal === "cut" ? "active-rose" : ""}" style="flex:1;text-align:center;" onclick="setBodyMacroGoal('cut')">🔥 Yağ Yakım</div>
            <div class="chip ${bodyMacroGoal === "maintain" ? "active-cyan" : ""}" style="flex:1;text-align:center;" onclick="setBodyMacroGoal('maintain')">⚖️ Koru</div>
            <div class="chip ${bodyMacroGoal === "bulk" ? "active-green" : ""}" style="flex:1;text-align:center;" onclick="setBodyMacroGoal('bulk')">💪 Kas Kazan</div>
          </div>
        `}
        <div class="section-box ${macroRec.hafif ? "hidden" : ""}" style="margin-bottom:8px;padding:8px 10px;font-size:11.5px;line-height:1.5;">
          ${adTdee.ready ? `
            🔥 <b>Gerçek yakım: ${adTdee.adaptive} kcal/gün</b>
            <span class="muted">(${adTdee.nutCount} günlük beslenme ort. ${adTdee.avgKcal} kcal • formülden ${adTdee.diffVsFormula >= 0 ? "+" : ""}${adTdee.diffVsFormula} kcal)</span>
          ` : `
            🔥 <b>Gerçek yakım hesaplanıyor:</b> <span class="muted">Gerçek yakım hesabın için Beslenme modülünde <b>${adTdee.nutCount}/5</b> gün veri birikti (${adTdee.spanDays}/5 gün tartı aralığı). Şimdilik formülden gelen yakım (<b>${macroRec.tdee} kcal</b>) kullanılıyor.</span>
          `}
        </div>
        <div class="muted" style="font-size:12px;line-height:1.55;margin-bottom:8px;">
          ${latest?.effLbm && !macroRec.hafif ? `🧬 <b>Yağsız kütleye göre protein:</b> 7 gün ort. → <b>${macroRec.protein}g/gün</b> (${(bodyMacroGoal === "cut" ? "2.1 g / yağsız kg" : "1.9 g / yağsız kg")})<br>` : ""}
          Bazal yakım (${macroRec.method}): <b>${macroRec.bmr}</b> • Günlük yakım: <b>${adTdee.ready && !macroRec.hafif ? adTdee.adaptive : macroRec.tdee} kcal</b><br>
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
            <b style="color:#34d399;">${r.ratio}× kilon</b>
          </div>`).join("") : `
          <div class="muted" style="font-size:11px;line-height:1.45;">${hafifMi ? "Şu an hafif hareket düzeni açık." : "Ağırlık antrenmanı kaydettikçe her hareketin kilona oranı (kaç katı) burada görünür."}</div>`}
      </div>
      <div class="card" style="margin-bottom:0;">
        <div style="font-weight:700;font-size:12.5px;margin-bottom:6px;">😴 Uyku × Tartı Etkisi</div>
        ${sleepCorr.ready ? `
          <div style="font-size:11.5px;line-height:1.5;">
            <div>&lt;6.5s uyku sonrası (${sleepCorr.shortN}g): <b style="color:${(sleepCorr.shortAvg ?? 0) > 0 ? "#fbbf24" : "#34d399"};">${sleepCorr.shortAvg != null ? `${sleepCorr.shortAvg > 0 ? "+" : ""}${sleepCorr.shortAvg} kg` : "—"}</b></div>
            <div>≥6.5s uyku sonrası (${sleepCorr.goodN}g): <b style="color:${(sleepCorr.goodAvg ?? 0) <= 0 ? "#34d399" : "#38bdf8"};">${sleepCorr.goodAvg != null ? `${sleepCorr.goodAvg > 0 ? "+" : ""}${sleepCorr.goodAvg} kg` : "—"}</b></div>
          </div>` : `
          <div class="muted" style="font-size:11px;line-height:1.45;">Korelasyon için ardışık uyku + tartı eşleşmesi toplanıyor (<b>${sleepCorr.pairs}/8</b> gün).</div>`}
      </div>
    </div>
    </details>
  `;
}

export function recordWeightFromShortcut(kgRaw) {
  const cleaned = String(kgRaw || "").replace(",", ".").replace(/[^0-9.]/g, "");
  const val = Math.round(parseFloat(cleaned) * 10) / 10;
  if (!val || val < 30 || val > 250) {
    return { ok: false, msg: "⚠️ Geçerli bir kilo değeri bulunamadı (örn: 82.4)" };
  }
  // Tek kayıt yolu: yalnız "weights" listesine yazılınca hedefler ve Vücut ekranı yeni kiloyu görmüyordu.
  const res = recordBodyComposition({ kg: val, source: "Kestirme" });
  return { ok: res.ok, kg: val, msg: res.ok ? `⚖️ ${val} kg kaydedildi!` : res.msg };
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

// Üç sekme var: ozet (Bugün), analitik (Gelişim), hoca (Koç). Eski adlar kısayollarda yaşadığı için çevrilir.
export function setSporTab(tab) {
  if (tab === "beslenme" || tab === "vucut") { window.openApp(tab); return; }
  if (tab === "gecmis") { analitikSubTab = "gecmis"; tab = "analitik"; }
  if (tab === "aktif") tab = "ozet";
  currentSporTab = ["ozet", "analitik", "hoca"].includes(tab) ? tab : "ozet";
  ["ozet", "analitik", "hoca"].forEach(t => {
    const el = document.getElementById("sporTab-" + t);
    if (el) el.classList.toggle("active", t === currentSporTab);
  });
  renderSpor();
}

export function startWorkoutSession(type, kisa = false, gun = "") {
  const acik = state.spor.activeSession;
  if (acik) {
    const n = yapilanSet(acik);
    if (n) {
      if (!confirm(`Devam eden antrenmanda ${n} set işaretli. Kaydedip yenisine geçeyim mi?`)) return;
      finishWorkoutSession(true);
      closeWorkoutSummaryModal();
    } else if (!confirm("Devam eden bir antrenman var. Onu iptal edip yenisini başlatmak istiyor musun?")) return;
  }
  let blocks = [];
  let title = "Serbest Antrenman";
  let dusuk = false, planGun = "";
  if (type === "G") {
    const p = getGunProgrami(gun);
    ({ blocks, dusuk } = p);
    planGun = p.gun || "";
    title = `Bugün • ${p.title}`;
    // "Keyfim yok" günü de salon günü sayılır: haftalık seri bozulmaz.
    if (kisa) { blocks = kisaProgram(blocks); title = "Kısa gün • üç hareket"; }
  }
  if (WORKOUT_TEMPLATES[type]) {
    title = WORKOUT_META[type]?.title || `Üst Vücut ${type}`;
    blocks = buildWorkoutBlocks(type);
  }
  state.spor.activeSession = { id: Date.now(), date: todayISO(), startedAt: Date.now(), type, title, blocks };
  if (getPhase()?.kind === "hafif") state.spor.activeSession.hafif = true;
  if (dusuk) state.spor.activeSession.dusuk = true;
  if (planGun) state.spor.activeSession.planGun = planGun;
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  setSporTab("aktif");
  kocBasla();
  odakGorunur();
}

export function quickLogActivity(type) {
  const label = type === "Pilates" ? "Reformer Pilates (1 Saat)" : "Voleybol (2 Saat)";
  const id = Date.now();
  state.spor.history.unshift({ id, date: todayISO(), type, title: label, durationMin: type === "Pilates" ? 60 : 120, blocks: [] });
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
  showToast(`${label} eklendi`, {
    undoLabel: "Geri Al",
    onUndo: () => {
      state.spor.history = state.spor.history.filter(h => h.id !== id);
      saveLocal();
      pushPersonalToCloud();
      onHomeRefresh();
      renderSpor();
    }
  });
}

export function hafifKaydet(type, mins = 20) {
  const m = Math.max(5, Math.min(180, Number(mins) || 20));
  const labelMap = {
    Yuruyus: `🚶‍♀️ Yürüyüş (${m} dk)`,
    Pilates: `🧘‍♀️ Pilates / Yoga (${m} dk)`,
    Esneme: `💆‍♀️ Bel-Sırt & Bacak Esneme (${m} dk)`,
    Nefes: `🫁 Nefes (${m} dk)`
  };
  const title = labelMap[type] || `✨ Hafif Hareket (${m} dk)`;
  state.spor.history.unshift({
    id: Date.now(),
    date: todayISO(),
    type: type || "Yuruyus",
    title,
    durationMin: m,
    hafif: true,
    blocks: []
  });
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
  showToast(`✅ ${title} kaydedildi.`, { type: "success" });
}

// id "gun" günün programıdır, diğerleri hazır rutinlerdir.
export function hafifBasla(id) {
  if (state.spor.activeSession && !confirm("Devam eden bir rutin var. Yenisini başlatmak istiyor musun?")) return;
  if (!(id === "gun" ? programSeansi() : hazirSeans(id))) return;
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  setSporTab("ozet");
  window.scrollTo(0, 0);
}

export function hafifBitir() {
  const kayit = seansKaydi();
  if (kayit) state.spor.history.unshift(kayit);
  state.spor.activeSession = null;
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  showToast(kayit ? `🌸 ${kayit.durationMin} dk kaydedildi, eline sağlık.` : "Yapılan hareket yok, kayıt açılmadı.", { type: kayit ? "success" : "info" });
  setSporTab("ozet");
}

export function updateActiveSet(bIdx, iIdx, sIdx, field, val) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const setObj = sess.blocks[bIdx].items[iIdx].sets[sIdx];
  const sayi = parseFloat(String(val).replace(",", "."));
  if (sayi < 0) val = "";
  if ((field === "kg" && sayi > 300) || (field === "reps" && sayi > 60)) showToast(`${sayi} ${field === "kg" ? "kg" : "tekrar"} yazdın, emin misin?`, { type: "info", duration: 4000 });
  setObj[field] = val;
  sess.sonSet = Date.now();
  if (setObj.done) kocSet(bIdx, iIdx, sIdx, false);
  saveLocal();
  pushPersonalToCloud();
}

export function toggleActiveSetDone(bIdx, iIdx, sIdx, restSec, btnEl) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const setObj = sess.blocks[bIdx].items[iIdx].sets[sIdx];
  setObj.done = !setObj.done;
  if (setObj.done) sess.sonSet = Date.now();
  if (setObj.done && !setObj.kg) {
    // Kutuda silik görünen kg kabul edilmiş sayılır.
    const row = btnEl?.closest?.(".set-row");
    const shown = parseFloat(row?.querySelector("input")?.placeholder);
    if (shown > 0) setObj.kg = String(shown);
  }
  if (setObj.done) {
    if (restSec) startTimer(restSec); else stopTimer();
  }
  kocSet(bIdx, iIdx, sIdx);
  saveLocal();
  pushPersonalToCloud();
  refreshActiveExercise(bIdx, iIdx, restSec);
}

export function rateActiveSet(bIdx, iIdx, sIdx, his, restSec) {
  const setObj = state.spor.activeSession?.blocks[bIdx]?.items[iIdx]?.sets[sIdx];
  if (!setObj) return;
  if (setObj.his === his) delete setObj.his; else setObj.his = his;
  kocSet(bIdx, iIdx, sIdx);
  if (setObj.his === "zor" && timerEndAt && !timerExtended) {
    timerExtended = true;
    addTimer(30);
    showToast("Zor geçti, dinlenmeye 30 sn ekledim.", { type: "info" });
  }
  saveLocal();
  pushPersonalToCloud();
  refreshActiveExercise(bIdx, iIdx, restSec);
}

// Sadece ilgili hareketin kutusunu yeniler; diğer kutulardaki yazı ve klavye bozulmaz.
function refreshActiveExercise(bIdx, iIdx, restSec) {
  const el = document.getElementById(`ex-${bIdx}-${iIdx}`);
  const ex = state.spor.activeSession?.blocks[bIdx]?.items[iIdx];
  if (!el || !ex) { renderSpor(); return; }
  el.outerHTML = renderActiveExercise(ex, bIdx, iIdx, restSec, getAllExerciseRecords());
}

export function setSessionMinutes(minutes) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  sess.adapt = { minutes, pain: sess.adapt?.pain || [] };
  delete sess.hedefDk;
  adaptAndRender(sess);
}

export function toggleSessionPain(area) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const pain = sess.adapt?.pain || [];
  sess.adapt = { minutes: sess.adapt?.minutes || 0, pain: pain.includes(area) ? pain.filter(x => x !== area) : [...pain, area] };
  adaptAndRender(sess);
}

function adaptAndRender(sess) {
  applyAdaptation(sess);
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

function saveCoach() {
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
}

export function startDeloadWeek() {
  if (!confirm("Hafif hafta bugün başlasın mı? 7 gün setler yarıya, kg %10 aşağı iner. Sonra yeni dönem açılır.")) return;
  beginDeload();
  saveCoach();
  showToast("🌙 Hafif hafta başladı.", { type: "success" });
}
export function stopDeloadWeek() { cancelDeload(); saveCoach(); }
export function snoozeDeloadWeek() { snoozeDeload(); saveCoach(); }

export function editReturnDate() {
  const cur = getPhase()?.start || todayISO();
  const val = prompt("Spora hangi gün döndün? (YYYY-AA-GG)", ensureCoach().start || cur);
  if (val === null) return;
  const iso = val.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || isNaN(new Date(iso + "T12:00:00")) || iso > todayISO()) {
    showToast("Tarihi 2026-12-01 gibi yaz, ileri tarih olamaz.", { type: "error" });
    return;
  }
  const c = ensureCoach();
  Object.assign(c, { start: iso, block: null, prevBlock: null, deloadStart: "", stuck: [] });
  saveCoach();
}

function renderPhaseCard() {
  const phase = getPhase();
  if (!phase) return "";
  const meta = PHASES[phase.kind];
  const why = getDeloadReason();
  const stalled = phase.kind === "hafif" ? [] : getPlateau().stalled;
  const sub = phase.kind === "hafif" ? `${phase.daysLeft} gün kaldı, sonra ${PHASES[phase.next].label} dönemi` : `${phase.week}. hafta`;
  return `
      <div class="card" ${why ? `style="border-color:rgba(245,158,11,0.5);"` : ""}>
        <div class="row">
          <div style="font-weight:700;">${meta.icon} ${meta.label} <span class="muted" style="font-weight:500;font-size:12px;">• ${sub}</span></div>
          ${phase.kind === "hafif"
            ? `<button class="btn btn-xs btn-ghost" onclick="stopDeloadWeek()">İptal</button>`
            : `<button class="btn btn-xs btn-ghost" onclick="editReturnDate()">📅 Başlangıç</button>`}
        </div>
        <div class="muted" style="font-size:12px;margin-top:4px;">${donemTip(phase.kind)}</div>
        ${why ? `
          <div style="font-size:12.5px;margin-top:8px;"><b>Hafif hafta zamanı:</b> ${escapeHtml(why)}.</div>
          <div class="grid-2" style="gap:6px;margin-top:8px;">
            <button class="btn btn-sm btn-amber" onclick="startDeloadWeek()">🌙 Başlat</button>
            <button class="btn btn-sm btn-ghost" onclick="snoozeDeloadWeek()">1 hafta sonra</button>
          </div>`
          : (stalled.length ? `<div style="font-size:12px;margin-top:6px;">⏸️ İlerlemeyen: ${escapeHtml(stalled.join(", "))}</div>` : "")}
      </div>`;
}

export function setProgramSure(dk) {
  ensureCoach().sure = dk;
  saveCoach();
}

export function setGunHissi(his) {
  hisKaydet(his);
  saveCoach();
}

function renderHazirlikCard() {
  const h = getHazirlik();
  const renk = { yuksek: "#10b981", normal: "#38bdf8", dusuk: "#f59e0b", dinlen: "#f43f5e", eksik: "#94a3b8" }[h.seviye];
  const yazi = {
    yuksek: "Bomba gibisin, rekor denenecek gün.", normal: "Normal bir gün, plana sadık kal.",
    dusuk: "Düşük. Setleri azalttım, kg artırma yok.", dinlen: "Bugün dinlen veya hafif yürü.",
    eksik: "Nasılsın? Dokun, programı ona göre kurayım."
  }[h.seviye];
  return `
      <div class="card">
        <div style="display:flex;gap:12px;align-items:center;">
          <div style="width:54px;height:54px;border-radius:50%;border:4px solid ${renk};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;flex-shrink:0;">${h.seviye === "eksik" ? "?" : h.puan}</div>
          <div style="min-width:0;">
            <div style="font-weight:700;">Hazırlık</div>
            <div style="font-size:13px;">${yazi}</div>
            ${h.seviye === "eksik" ? "" : `<div class="muted" style="font-size:11.5px;">${h.parca.map(x => `${x.ad}: ${escapeHtml(x.not)}`).join(" • ")}</div>`}
          </div>
        </div>
        <div class="row" style="gap:6px;margin-top:10px;">
          ${[["iyi", "😄 İyi"], ["orta", "😐 Orta"], ["yorgun", "😩 Yorgun"]].map(([k, l]) => `<button class="btn btn-sm ${h.his === k ? "btn-purple" : "btn-ghost"}" onclick="setGunHissi('${k}')">${l}</button>`).join("")}
        </div>
      </div>`;
}

let hedefSecili = "";
export function hedefSec(ad) { hedefSecili = ad; renderSpor(); }

export function hedefKaydet() {
  const val = (f) => parseFloat(String(document.querySelector(`[data-hedef="${f}"]`)?.value || "").replace(",", ".")) || 0;
  const hata = hedefKoy(document.querySelector('[data-hedef="ad"]')?.value || "", val("kg"), Math.round(val("reps")));
  if (hata) { showToast(hata, { type: "error" }); return; }
  saveCoach();
  showToast(isTum() ? "🎯 Hedef kondu. İlerlemen bu kartta izlenir." : "🎯 Hedef kondu. Program bu harekete öncelik verecek.", { type: "success" });
}

export function hedefSil() {
  if (!confirm("12 haftalık hedefi kaldırmak istiyor musun?")) return;
  delete ensureCoach().hedef;
  saveCoach();
}

function renderHedefCard() {
  const d = getHedefDurumu();
  if (d) {
    return `
      <div class="card">
        <div class="row">
          <div style="font-weight:700;">🎯 ${escapeHtml(d.ad)}</div>
          <button class="btn btn-xs btn-ghost" onclick="hedefSil()">${d.bitti || d.doldu ? "Yeni hedef" : "Kaldır"}</button>
        </div>
        <div style="font-size:13px;margin-top:2px;"><b>${d.kg} kg × ${d.reps}</b> <span class="muted">• ${d.hafta}/12. hafta • şu an ~${d.simdiKg} kg × ${d.reps}</span></div>
        <div class="progress-track" style="position:relative;overflow:visible;"><div class="progress-fill" style="width:${d.yuzde}%"></div><div title="Bugün olman gereken yer" style="position:absolute;top:-3px;bottom:-3px;left:${d.beklenenYuzde}%;width:2px;background:#fbbf24;"></div></div>
        <div style="font-size:12.5px;margin-top:6px;">${escapeHtml(hedefMesaji(d))}</div>
        ${d.zorlu && !d.bitti ? `<div class="muted" style="font-size:11.5px;">12 haftaya göre iddialı bir hedef; tam tutmazsa moralini bozma.</div>` : ""}
      </div>`;
  }
  const adaylar = hedefAdaylari();
  if (!adaylar.length) return "";
  const ad = adaylar.includes(hedefSecili) ? hedefSecili : adaylar[0];
  const o = hedefOneri(ad);
  return `
      <details class="card" ${hedefSecili ? "open" : ""}>
        <summary style="cursor:pointer;font-weight:700;">🎯 12 haftalık hedef koy</summary>
        <div class="muted" style="font-size:12px;margin:6px 0 8px;">Gücüne göre bir hedef önerdim, istersen değiştir.</div>
        <select data-hedef="ad" onchange="hedefSec(this.value)">${adaylar.map(n => `<option value="${escapeHtml(n)}" ${n === ad ? "selected" : ""}>${escapeHtml(n)}</option>`).join("")}</select>
        <div class="row" style="gap:8px;">
          <input data-hedef="kg" type="number" inputmode="decimal" step="any" value="${o.kg}" placeholder="kg" style="margin:0;" /><span class="muted">kg ×</span>
          <input data-hedef="reps" type="number" inputmode="numeric" value="${o.reps}" placeholder="tekrar" style="margin:0;" />
          <button class="btn btn-sm btn-green" style="width:auto;" onclick="hedefKaydet()">Koy</button>
        </div>
      </details>`;
}

function renderHaftaRaporuCard(geri) {
  const r = getHaftaRaporu(geri);
  if (r.bos && geri) return "";
  const kutu = (ad, deger, alt) => `<div class="macro-box"><div class="macro-lbl">${ad}</div><div class="macro-val">${deger}</div><div class="muted" style="font-size:10.5px;">${alt}</div></div>`;
  const bulgu = buildCorrelationData(30).insights[0];
  return `
      <div class="card" style="border-color:rgba(139,92,246,0.4);">
        <div style="font-weight:700;">📊 ${geri ? "Geçen Haftanın" : "Bu Haftanın"} Raporu <span class="muted" style="font-weight:500;font-size:12px;">${formatShortDate(r.start)} - ${formatShortDate(r.end)}</span></div>
        <div class="grid-4" style="gap:6px;margin-top:8px;">
          ${kutu("Salon", `${r.salon}/${r.salonHedef}`, isTum() ? "antrenman" : `${r.pilates} pilates`)}
          ${kutu("Hacim", r.hacim ? `${(r.hacim / 1000).toFixed(1)} t` : "-", r.hacimFark === null || (r.hacimFark < 0 && nazikMi()) ? "" : `${r.hacimFark > 0 ? "+" : ""}${r.hacimFark}%`)}
          ${kutu("Uyku", r.uyku === null ? "-" : `${r.uyku.toFixed(1)} sa`, `hedef ${r.uykuHedef}`)}
          ${kutu("Protein", r.protein === null ? "-" : `${r.protein} g`, `hedef ${r.proteinHedef}`)}
        </div>
        ${r.rekorlar.length ? `<div style="font-size:12.5px;margin-top:8px;">🏆 ${r.rekorlar.length} rekor: ${escapeHtml(r.rekorlar.slice(0, 3).join(", "))}</div>` : ""}
        ${r.eksik.length && r.salon ? `<div style="font-size:12.5px;margin-top:4px;">Eksik kalan: ${escapeHtml(r.eksik.slice(0, 3).map(x => `${x.m} ${x.n}/${x.min} set`).join(", "))}</div>` : ""}
        ${bulgu ? `<div class="muted" style="font-size:12px;margin-top:4px;">${bulgu.icon} ${escapeHtml(bulgu.text)}</div>` : ""}
        <div class="section-box" style="margin-top:8px;font-size:13px;"><b>${geri ? "Bu hafta" : "Gelecek hafta"} tek şey:</b> ${escapeHtml(r.tekSey)}</div>
      </div>`;
}

function renderAdaptCard(sess) {
  const minutes = sess.adapt?.minutes || 0;
  const pain = sess.adapt?.pain || [];
  const chip = (on, label, call) => `<div class="chip ${on ? "active" : ""}" onclick="${call}">${label}</div>`;
  const summary = [minutes ? `${minutes} dk` : "", ...pain.map(x => PAIN_AREAS[x] + " ağrısı")].filter(Boolean).join(", ");
  return `
      <details class="card" ${adaptCardOpen ? "open" : ""} ontoggle="setAdaptCardOpen(this.open)">
        <summary style="cursor:pointer;font-weight:700;font-size:13.5px;">🎛️ Bugüne uyarla <span class="muted" style="font-weight:500;">${summary ? escapeHtml(summary) : `yaklaşık ${estimateMinutes(sess.blocks)} dk`}</span></summary>
        <div class="muted" style="margin:8px 0 6px;">Ne kadar vaktin var?</div>
        <div class="chip-wrap">${[30, 40, 50, 0].map(m => chip(minutes === m, m ? m + " dk" : "Tamamı", `setSessionMinutes(${m})`)).join("")}</div>
        <div class="muted" style="margin:8px 0 6px;">Ağrıyan yer var mı?</div>
        <div class="chip-wrap">${Object.entries(agriAlanlari()).map(([k, l]) => chip(pain.includes(k), l, `toggleSessionPain('${k}')`)).join("")}</div>
        <div class="muted" style="font-size:11px;">Başladığın hareketlere dokunulmaz.${pain.length ? " Keskin ağrı, uyuşma veya güç kaybı varsa antrenmanı bırak ve doktora görün." : ""}</div>
      </details>`;
}

let adaptCardOpen = false;
export function setAdaptCardOpen(open) { adaptCardOpen = !!open; }

function renderMuscleMapCard() {
  const color = { az: isTum() ? "#38bdf8" : "#f59e0b", iyi: "#10b981", fazla: "#f43f5e" };
  return `
      <div class="card">
        <div style="font-weight:700;">🗺️ Kas Haritası</div>
        <div class="muted" style="font-size:11.5px;margin-bottom:8px;">Uzun süre çalışmayan bölge paslanır. Altta son 7 günün setleri ve önerilen aralık.</div>
        ${pasHtml()}
        ${getMuscleMap().map(m => `
          <div style="display:grid;grid-template-columns:76px 1fr 88px;gap:8px;align-items:center;margin-bottom:7px;font-size:12.5px;">
            <span style="text-transform:capitalize;">${m.muscle}</span>
            <div class="progress-track" style="margin:0;"><div class="progress-fill" style="width:${Math.min(100, Math.round((m.sets / m.max) * 100))}%;background:${color[m.status]};"></div></div>
            <span style="text-align:right;"><b>${m.sets}</b> <span class="muted">/ ${m.min}-${m.max}${isTum() && m.status === "az" ? "" : ` ${m.status}`}</span></span>
          </div>`).join("")}
      </div>`;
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
    <button class="btn ${name === ex.name ? 'btn-green' : 'btn-ghost'}" style="margin-bottom:8px;justify-content:flex-start;" onclick="selectAltEncoded('${tirnakKod(name)}')">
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

// Korunan bölgeyi zorlayan bir hareket elle seçilince engellenmez, nedeni söylenir.
const riskUyar = (ad) => { const n = riskNotu(ad); if (n) showToast(n, { duration: 6000 }); };

function selectAlt(newName) {
  if (!altTarget || !state.spor.activeSession) return;
  riskUyar(newName);
  const sess = state.spor.activeSession;
  const block = sess.blocks[altTarget.bIdx];
  adiDegistir(sess, block.items[altTarget.iIdx].id, block.id, newName);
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
  riskUyar(name);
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

const yapilanSet = (sess) => (sess?.blocks || []).reduce((t, b) => t + (b.items || []).reduce((a, it) => a + (it.sets || []).filter(s => s.done || (s.kg && s.reps)).length, 0), 0);

export function finishWorkoutSession(onaysiz = false) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  if (onaysiz !== true && !yapilanSet(sess) && !confirm("Hiç set işaretlenmedi. Yine de antrenman olarak kaydedeyim mi? (Haftalık kotaya sayılır.)")) return;
  const prevRecords = getAllExerciseRecords();
  const prevReps = getRepRecords();
  const prs = [];
  (sess.blocks || []).forEach(b => b.items.forEach(it => {
    const bwReps = bestBodyweightReps(it);
    const oldReps = prevReps[exerciseKey(it.name)]?.reps || 0;
    if (oldReps > 0 && bwReps > oldReps) prs.push(`${it.name} (${bwReps} tekrar)`);
    if (isAssisted(it.name)) return;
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

  // Açık unutulan antrenmanın süresi son sete kadar sayılır.
  const bitis = sess.sonSet && Date.now() - sess.sonSet > 30 * 60000 ? sess.sonSet : Date.now();
  const mins = Math.max(1, Math.min(240, Math.round((bitis - (sess.startedAt || bitis)) / 60000)));
  const volumeKg = calcSessionVolume(sess.blocks);
  state.spor.history.unshift({
    id: sess.id, date: sess.date || todayISO(), type: sess.type,
    title: sess.title, durationMin: mins, volumeKg, prs, blocks: sess.blocks, ...(prs.length && gununSarkisi(todayISO()) ? { sarki: gununSarkisi(todayISO()) } : {}), ...(sess.hafif ? { hafif: true } : {}), ...(sess.planGun ? { planGun: sess.planGun } : {})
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
  const kocNotes = kapanisNotlari(sess);
  const proteinTarget = Number(state.spor.nutrition?.targets?.protein) || 0;
  const proteinLeft = Math.round(proteinTarget - getDayNutrition(todayISO()).totals.protein);
  if (proteinTarget && proteinLeft >= 20) kocNotes.push(`Bugün ${proteinLeft} g protein açığın var, sıradaki öğünde başla.`);
  const bodyEl = document.getElementById("workoutSummaryBody");
  const modalEl = document.getElementById("workoutSummaryModal");
  if (bodyEl && modalEl) {
    bodyEl.innerHTML = `
      <div style="text-align:center;margin-bottom:14px;">
        <div style="font-size:34px;margin-bottom:4px;">${prs.length ? "🏆" : "💪"}</div>
        <div style="font-size:17px;font-weight:800;">${escapeHtml(sess.title)}</div>
        <div class="muted" style="margin-top:2px;">Harika iş çıkardın! Antrenman kaydedildi.</div>
      </div>
      ${teraziHtml(state.spor.history.find(h => h.id === sess.id))}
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
      </div>` : ""}
      ${kocNotes.length ? `<div class="section-box" style="margin-bottom:10px;">
        <div style="font-weight:700;color:#fbbf24;margin-bottom:4px;">🏆 Koç Jr'ın notu</div>
        ${kocNotes.map(n => `<div style="font-size:13px;margin-bottom:3px;">• ${escapeHtml(n)}</div>`).join("")}
      </div>` : ""}`;
    modalEl.classList.remove("hidden");
  } else {
    showToast(`✅ Antrenman kaydedildi (${mins} dk, ${volumeKg.toLocaleString("tr-TR")} kg)`, { type: "success" });
  }
}

export function cancelWorkoutSession() {
  if (!confirm("Bu antrenmanı kaydetmeden iptal etmek istiyor musun?")) return;
  const giden = state.spor.activeSession;
  state.spor.activeSession = null;
  if (giden && yapilanSet(giden)) showToast("Antrenman iptal edildi", {
    undoLabel: "Geri Al",
    onUndo: () => {
      if (state.spor.activeSession) return;
      state.spor.activeSession = giden;
      saveLocal();
      pushPersonalToCloud();
      onHomeRefresh();
      setSporTab("aktif");
    }
  });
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
    kocZaman.endAt = 0;
    kocZaman.bitti = Date.now();
    const disp = document.getElementById("timerDisplay");
    if (disp) disp.textContent = "Süre Doldu!";
    playTimerChime();
    kocTick();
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
  timerExtended = false;
  kocZaman.endAt = timerEndAt;
  kocZaman.bitti = 0;
  const bar = document.getElementById("timerBar");
  const muteBtn = document.getElementById("timerMuteBtn");
  // Antrenmanda sayaç koç şeridindedir, ikisi üst üste binmesin.
  if (bar) bar.classList.toggle("hidden", isKocActive());
  if (muteBtn) muteBtn.textContent = state.spor.timerMuted ? "🔇" : "🔊";
  updateTimerText();
  timerInterval = setInterval(tickTimer, 500);
}

function addTimer(sec) {
  if (!timerEndAt) { startTimer(sec); return; }
  timerEndAt += sec * 1000;
  kocZaman.endAt = timerEndAt;
  tickTimer();
  kocTick();
}

// Koç şeridindeki düğmeler: saniye ekler, 0 ise dinlenmeyi bitirir.
export function kocDinlen(sec) {
  if (sec) { addTimer(sec); return; }
  stopTimer();
  kocZaman.bitti = Date.now();
  kocTick();
}

export function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  timerEndAt = 0;
  kocZaman.endAt = 0;
  kocZaman.bitti = 0;
  const bar = document.getElementById("timerBar");
  if (bar) bar.classList.add("hidden");
  kocTick();
}

function updateTimerText() {
  const m = String(Math.floor(Math.max(0, timerSeconds) / 60)).padStart(2, "0");
  const s = String(Math.max(0, timerSeconds) % 60).padStart(2, "0");
  const disp = document.getElementById("timerDisplay");
  if (disp) disp.textContent = `${m}:${s}`;
}

function renderActiveExercise(ex, bIdx, iIdx, restSec, prevRecords) {
  const last = getExerciseLogs(ex.name)[0] || null;
  const lastText = last ? last.sets.map(x => `${x.kg || "-"}×${x.reps || "-"}`).join(", ") : "";
  const target = `${ex.setsTarget ? ex.setsTarget + " set × " : ""}${ex.repsTarget} tekrar`;
  const sore = isTemkinli(state.spor.activeSession);
  const overload = getOverloadSuggestion(ex, sore);
  const live = getLiveAdvice(ex, sore);
  const bodyweight = isBodyweight(ex.name);
  const stuck = getPhase()?.kind !== "hafif" && (state.spor.coach?.stuck || []).some(n => exerciseKey(n) === exerciseKey(ex.name));
  let lastDone = -1;
  ex.sets.forEach((x, i) => { if (x.done) lastDone = i; });
  const kgHint = (i) => (live?.kg && i > lastDone ? live.kg : (lastDone < 0 && overload?.nextKg) || last?.sets[Math.min(i, last.sets.length - 1)]?.kg) || "";
  const oldBest = prevRecords[ex.name]?.best1RM || 0;
  let currentBest1RM = 0;
  ex.sets.forEach(s => { const e1 = calcEpley1RM(s.kg, s.reps); if (e1 > currentBest1RM) currentBest1RM = e1; });
  const isPR = currentBest1RM > 0 && oldBest > 0 && currentBest1RM > oldBest;

  const rows = ex.sets.map((s, sIdx) => `
    <div class="set-row">
      <span class="muted">Set ${sIdx + 1}</span>
      <input type="number" inputmode="decimal" step="0.5" placeholder="${kgHint(sIdx) ? escapeHtml(kgHint(sIdx)) + " kg" : (bodyweight ? "vücut" : "kg")}" value="${s.kg || ''}" oninput="updateActiveSet(${bIdx},${iIdx},${sIdx},'kg',this.value)" />
      <input type="number" inputmode="numeric" placeholder="${escapeHtml(ex.repsTarget)}" value="${s.reps || ''}" oninput="updateActiveSet(${bIdx},${iIdx},${sIdx},'reps',this.value)" />
      <button type="button" class="check-btn ${s.done ? 'done' : ''}" onclick="toggleActiveSetDone(${bIdx},${iIdx},${sIdx},${restSec},this)">✓</button>
    </div>${sIdx === lastDone ? `
    <div style="display:flex;gap:5px;align-items:center;margin-top:6px;">
      <span class="muted" style="width:36px;font-size:11px;">Nasıldı</span>
      ${[["kolay", "😌 Kolay"], ["tam", "💪 Tam"], ["zor", "🥵 Zor"]].map(([k, l]) => `<button type="button" class="btn btn-xs ${s.his === k ? "btn-purple" : "btn-ghost"}" style="flex:1;" onclick="rateActiveSet(${bIdx},${iIdx},${sIdx},'${k}',${restSec})">${l}</button>`).join("")}
    </div>
    ${live ? `<div style="font-size:12.5px;font-weight:600;color:#6ee7b7;margin-top:6px;">🎧 ${escapeHtml(live.text)}</div>` : ""}` : ""}`).join("");

  return `
    <div class="ex-block" id="ex-${bIdx}-${iIdx}">
      <div class="row" style="align-items:flex-start;">
        <div style="flex:1;">
          <div style="font-weight:600;font-size:14px;">
            ${ex.code ? `<span class="badge superset">${escapeHtml(ex.code)}</span> ` : ""}${escapeHtml(ex.name)}
            ${isPR ? `<span class="pr-tag">🏆 YENİ PR!</span>` : ""}
          </div>
          <div style="margin-top:3px;font-size:12.5px;font-weight:600;">🎯 Bugün: ${escapeHtml(target)}</div>
          ${ex.setsNote ? `<div class="muted" style="font-size:11px;">${escapeHtml(ex.setsNote)}</div>` : ""}
          ${last ? `<div class="muted" style="margin-top:2px;font-size:11.5px;">Geçen (${formatShortDate(last.date)}): ${escapeHtml(lastText)}${oldBest ? ` • 1RM ${oldBest} kg` : ""}</div>` : ""}
          ${overload ? `<button type="button" class="badge ${overload.inc > 0 ? "green" : "amber"}" style="margin-top:5px;cursor:pointer;" onclick="applyOverloadWeight(${bIdx},${iIdx},${overload.nextKg})">${overload.inc > 0 ? "⬆️ +" : "⬇️ "}${overload.inc} kg dene (${overload.nextKg} kg) • ${overload.why}</button>` : ""}
          ${stuck ? `<div style="font-size:11.5px;margin-top:4px;">🔀 Platodaydı, bu dönem Değiştir ile başka bir varyasyon dene.</div>` : ""}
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
  const beslenmeView = document.getElementById("view-beslenme");
  if (beslenmeView && !beslenmeView.classList.contains("hidden")) renderBeslenme();
  const box = document.getElementById("spor-content");
  if (!box) return;
  preserveInputsDuring(box, () => renderSporInner(box));
}

// Tüm vücut planı Zeynep'in telefonunda kurulur; kurulmadıysa kart en üstte durur.
const kurulabilir = () => state.config.profile === "zeynep" && !isTum();

function renderSporInner(box) {
  const hafifMi = hafifDuzen();
  const hocaTabBtn = document.getElementById("sporTab-hoca");
  if (hocaTabBtn) hocaTabBtn.textContent = hafifMi ? "🩺 Fzt. Dre" : "🏆 Koç";
  // Antrenman sürerken Bugün sekmesi antrenman ekranıdır.
  const tab = currentSporTab === "ozet" && state.spor.activeSession ? "aktif" : currentSporTab;

  if (tab === "ozet") {
    const ws = getWeeklyStats();
    if (hafifMi) {
      box.innerHTML = (kurulabilir() ? kurulumHtml() : "") + renderHareketOzet();
      return;
    }
    const plan = getGunProgrami(), tum = isTum();
    const pct = Math.min(100, Math.round((ws.doneTotal / (ws.goalTotal || 1)) * 100));
    box.innerHTML = `
      ${kurulabilir() ? kurulumHtml() : ""}${renderHazirlikCard()}
      ${[0, 1].includes(new Date().getDay()) ? renderHaftaRaporuCard(new Date().getDay() === 1 ? 1 : 0) : ""}
      <div class="card" style="border-color:rgba(16,185,129,0.4);">
        <span class="badge ${plan.rest ? "amber" : "green"}">${plan.rest ? "Bugün Dinlen" : "Günün Programı"}</span>
        <div style="font-weight:800;font-size:17px;margin-top:6px;">${escapeHtml(plan.title)} <span class="muted" style="font-size:12px;font-weight:500;">~${plan.dk} dk</span></div>
        <div class="muted" style="font-size:12px;margin-top:2px;">${escapeHtml(plan.reason)}</div>
        <div class="muted" style="font-size:12px;margin:10px 0 5px;">Ne kadar vaktin var?</div>
        <div class="chip-wrap" style="margin-bottom:4px;">${[30, 45, 60, 75].map(m => `<div class="chip ${(state.spor.coach?.sure || 60) === m ? "active" : ""}" onclick="setProgramSure(${m})">${m} dk</div>`).join("")}</div>
        <details>
          <summary class="muted" style="cursor:pointer;font-size:12px;">${plan.blocks.reduce((t, b) => t + b.items.length, 0)} hareketi gör</summary>
          ${plan.blocks.map(b => `<div class="list-item" style="font-size:13px;"><span>${b.type === "superset" ? "⚡ " : ""}${b.items.map(it => escapeHtml(it.name)).join(" + ")}</span><span class="muted" style="white-space:nowrap;">${b.items[0].sets.length} × ${escapeHtml(b.items[0].repsTarget)}</span></div>`).join("")}
        </details>
        <button class="btn ${plan.rest ? "btn-ghost" : "btn-green"}" style="padding:14px;font-size:15px;margin-top:10px;" onclick="startWorkoutSession('G')">▶ ${plan.rest ? "Yine de başla" : "Antrenmana Başla"}</button>
        ${plan.blocks.length ? `<button class="btn btn-sm btn-ghost" style="width:100%;margin-top:6px;" onclick="startWorkoutSession('G', true)">Bugün keyfim yok, 15 dakikalık üç hareket</button>` : ""}
        <button class="btn btn-sm btn-ghost" style="width:100%;margin-top:6px;" onclick="antrenmanMuzigi()">🎵 Bu antrenmana liste kur</button>
        <details style="margin-top:8px;">
          <summary class="muted" style="cursor:pointer;font-size:12px;">${tum ? "Başka gün seç veya serbest" : "Sabit program veya serbest"}</summary>
          <div class="grid-2" style="gap:6px;margin-top:8px;">
            ${tum ? GUN_SIRA.map(g => `<button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('G', false, '${g}')">Gün ${g}</button>`).join("") : `
            <button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('A')">A • İtiş</button>
            <button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('B')">B • Çekiş</button>
            <button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('C')">C • Kol & Omuz</button>`}
            <button class="btn btn-sm btn-ghost" onclick="startWorkoutSession('Serbest')">⚡ Serbest</button>
          </div>
        </details>
      </div>

      ${getHedefDurumu() ? renderHedefCard() : ""}
      ${tum ? kazanimHtml() + adimHtml() : ""}
      ${renderPhaseCard()}

      <div class="card">
        <div class="row">
          <div style="font-weight:700;font-size:15px;">Bu Hafta</div>
          <div style="display:flex;gap:6px;align-items:center;">
            ${(() => { const st = getWeeklyStreak(); return st.streak > 0 ? `<span class="badge amber">🔥 ${st.streak} Hf</span>` : ""; })()}
            <span class="badge ${ws.doneTotal >= ws.goalTotal ? 'green' : ''}">${ws.doneTotal} / ${ws.goalTotal}</span>
            <button class="btn btn-xs btn-ghost" onclick="openTargetsModal()">⚙️ Hedef</button>
          </div>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="list-item"><span>🏋️ Salon</span><span>${ws.gymDone}/${ws.gymGoal}</span></div>
        ${tum && !ws.targets.Pilates ? "" : `<div class="list-item"><span>🧘 Pilates</span><span>${ws.counts.Pilates}/${ws.targets.Pilates} <button class="btn btn-xs btn-purple" style="width:auto;margin-left:6px;" onclick="quickLogActivity('Pilates')">+ Yaptım</button></span></div>`}
        ${ws.targets.Voleybol > 0 ? `<div class="list-item"><span>🏐 Voleybol</span><span>${ws.counts.Voleybol}/${ws.targets.Voleybol} <button class="btn btn-xs btn-amber" style="width:auto;margin-left:6px;" onclick="quickLogActivity('Voleybol')">+ Oynadım</button></span></div>` : ""}
      </div>
      ${tum ? ayarHtml() : ""}`;
  } else if (tab === "aktif") {
    const sess = state.spor.activeSession;
    if (hafifMi) {
      box.innerHTML = sess?.hafifRutin ? renderHareketSeans(sess) : renderHareketOzet();
      return;
    }
    const prevRecords = getAllExerciseRecords();
    const liveVol = calcSessionVolume(sess.blocks);
    const allSets = sess.blocks.flatMap(b => b.items.flatMap(it => it.sets));
    const doneSetCount = allSets.filter(s => s.done).length;
    const blocksHtml = !isListeAcik() ? renderOdakHtml(sess) : `
      <button class="btn btn-purple" style="margin-bottom:12px;" onclick="odakListe()">‹ Antrenman ekranına dön</button>` + sess.blocks.map((block, bIdx) => {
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
          <div style="min-width:0;">
            <div style="font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(sess.title)}</div>
            <div class="muted" style="font-size:11.5px;">${sess.hafif ? "🌙 Hafif hafta • " : ""}${doneSetCount}/${allSets.length} set${liveVol > 0 ? ` • ${liveVol.toLocaleString("tr-TR")} kg` : ""}</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-xs btn-music" onclick="${(state.config.appleMusicGym || "").trim() ? "openAppleMusic('gym')" : "antrenmanMuzigi()"}" title="Müzik">🎵</button>
            <button class="btn btn-xs btn-rose" onclick="cancelWorkoutSession()">İptal</button>
          </div>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${allSets.length ? Math.round(doneSetCount / allSets.length * 100) : 0}%"></div></div>
      </div>
      ${blocksHtml}
      ${renderAdaptCard(sess)}
      <details class="card" ${sess.blocks.length ? "" : "open"}>
        <summary style="cursor:pointer;font-weight:700;font-size:13.5px;">➕ Ekstra hareket ekle</summary>
        <div class="row" style="margin-top:8px;">
          <input id="extraExName" placeholder="Örn: Hammer Curl, Barfiks..." style="margin:0;" onkeydown="if(event.key==='Enter')addExtraExercise()" />
          <button class="btn btn-sm" onclick="addExtraExercise()">Ekle</button>
        </div>
      </details>
      <button class="btn btn-green" style="padding:14px;font-size:15px;margin-bottom:16px;" onclick="finishWorkoutSession()">✅ Antrenmanı Bitir & Geçmişe Kaydet</button>`;
  } else if (tab === "analitik") {
    const subBar = `
      <div class="chip-row" style="margin-bottom:10px;">
        <div class="chip ${analitikSubTab === "spor" ? "active" : ""}" style="flex:1;text-align:center;" onclick="setAnalitikSubTab('spor')">📈 Gidişat</div>
        <div class="chip ${analitikSubTab === "gecmis" ? "active" : ""}" style="flex:1;text-align:center;" onclick="setAnalitikSubTab('gecmis')">📋 Geçmiş</div>
      </div>`;
    if (analitikSubTab === "gecmis") {
      box.innerHTML = subBar + renderHistoryHtml();
      return;
    }
    if (hafifMi) {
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
          <div class="row" style="margin-bottom:8px;"><div style="font-weight:700;">📊 Bu Hafta</div></div>
          <div class="grid-4" style="gap:6px;">
            <div class="macro-box"><div class="macro-lbl">Aktif Gün</div><div class="macro-val">${ws.activeDays || 0}</div></div>
            <div class="macro-box"><div class="macro-lbl">Dakika</div><div class="macro-val" style="color:#f472b6;">${ws.totalMinutes || 0}</div></div>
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
      .filter(h => isStrengthEntry(h) && (h.volumeKg || calcSessionVolume(h.blocks)) > 0)
      .slice().reverse()
      .map(h => ({ date: h.date, val: h.volumeKg || calcSessionVolume(h.blocks) }));

    const exPoints = selectedAnalyticsEx && records[selectedAnalyticsEx]
      ? records[selectedAnalyticsEx].history.map(x => ({ date: x.date, val: x.est1RM }))
      : [];

    const weights = getUnifiedWeights();
    const weightPts = weights.map(w => ({ date: w.date, val: w.kg }));
    const meas = state.spor.measurements || [];

    const repRecords = Object.values(getRepRecords());
    box.innerHTML = subBar + gelisimHtml(getWeeklyStats().goalTotal) + renderHedefCard() + renderHaftaRaporuCard(0) + renderMuscleMapCard() + `
      <div class="card">
        <div class="row">
          <div style="font-weight:700;">🔥 12 Haftalık Aktivite Isı Haritası</div>
          <span class="badge green">${hm.activeDays} aktif gün</span>
        </div>
        ${hm.html}
        <div class="row muted" style="margin-top:8px;font-size:11px;justify-content:flex-start;gap:10px;flex-wrap:wrap;">
          <span><b style="color:#3b82f6;">■</b> Ağırlık</span>
          <span><b style="color:#8b5cf6;">■</b> Pilates</span>
          ${state.spor.targets.Voleybol > 0 ? `<span><b style="color:#f59e0b;">■</b> Voleybol</span>` : ""}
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
          <div class="gl gl-eski"><b class="gl-bas">Eski sen, yeni sen</b>${eskiHtml(selectedAnalyticsEx)}</div>
        ` : `<div class="muted">1RM grafiği için ağırlık antrenmanı tamamlayıp geçmişe kaydet.</div>`}
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">🏋️‍♂️ Toplam Antrenman Hacmi (Tonaj)</div>
        ${renderSvgLineChart(volPoints, "#10b981", "kg")}
      </div>

      ${rekorDuvari()}
      ${repRecords.length ? `
      <div class="card">
        <div style="font-weight:700;margin-bottom:6px;">🤸 Vücut Ağırlığı Rekorları</div>
        ${repRecords.map(r => `<div class="list-item"><span style="font-size:13px;">${escapeHtml(r.name)}</span><span class="badge amber">🏆 ${r.reps} tekrar</span></div>`).join("")}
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
          ${isTum() ? `<input id="measHip" type="number" step="0.5" placeholder="Kalça" />` : ""}
        </div>
        <button class="btn btn-sm btn-green" style="width:100%;margin-bottom:8px;" onclick="addMeasurement()">Ölçü Kaydet</button>
        ${meas.length ? meas.slice(0, 5).map(m => `
          <div class="list-item">
            <div class="muted">
              <b>${formatShortDate(m.date)}:</b>
              ${m.shoulder ? ` Omuz ${m.shoulder}` : ""}${m.chest ? ` • Göğüs ${m.chest}` : ""}${m.arm ? ` • Kol ${m.arm}` : ""}${m.waist ? ` • Bel ${m.waist}` : ""}${m.hip ? ` • Kalça ${m.hip}` : ""}
            </div>
            <button class="btn btn-xs btn-ghost" onclick="deleteMeasurement(${m.id})">✕</button>
          </div>`).join("") : `<div class="muted">Henüz ölçü kaydı yok.</div>`}
      </div>`;
  } else {
    box.innerHTML = renderSporCoachTabHtml(hafifMi);
  }
}

function renderHistoryHtml() {
  if (!state.spor.history.length) return `<div class="card muted">Henüz tamamlanmış antrenman veya aktivite kaydı yok.</div>`;
  return state.spor.history.map(h => {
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
    const icon = h.hafif || h.pregnancySafe ? "" : h.type === "Pilates" ? "🧘" : h.type === "Voleybol" ? "🏐" : "🏋️";
    return `
      <div class="card">
        <div class="row">
          <div>
            <span class="badge">${formatShortDate(h.date)}</span>
            ${h.durationMin ? `<span class="muted" style="margin-left:6px;">${h.durationMin} dk</span>` : ""}
            ${vol > 0 ? (h.hafif || vol < 12 || !h.volumeKg ? `<span class="badge green" style="margin-left:4px;">${vol.toLocaleString("tr-TR")} kg</span>` : `<button class="chip" style="margin-left:4px;" onclick="teraziAc(${h.id})">⚖️ ${vol.toLocaleString("tr-TR")} kg</button>`) : ""}
            ${h.prs && h.prs.length ? `<span class="pr-tag">🏆 ${h.prs.length} PR</span>` : ""}
            <div style="font-weight:700;margin-top:4px;">${icon} ${escapeHtml(h.title)}</div>
          </div>
          <button class="btn btn-xs btn-ghost" onclick="deleteHistoryItem(${h.id})">✕</button>
        </div>
        ${details ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.06);">${details}</div>` : ""}
      </div>`;
  }).join("");
}

// ============================================================================
// UZMAN BODYBUILDING / HAREKET HOCASI (ÇOK TURLU CANLI SOHBET)
// ============================================================================
let sporCoachBusy = false;
let sporCoachDraft = ""; // cevap gelirken o ana kadarki metin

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

function buildSporCoachContext(hafifMi) {
  const today = todayISO();
  const ws = getWeeklyStats();
  const nut = getDayNutrition(today);
  const targets = state.spor?.nutrition?.targets || { kcal: 2300, protein: 160, carbs: 230, fat: 70, waterMl: 3000 };
  const nutTotals = nut.totals;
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
    ? canliOzet()
    : "Şu an antrenmanda değil.";

  const phase = getPhase();
  const stalled = getPlateau().stalled;
  if (hafifMi) {
    return [
      `PROFİL: ${profileDisplayName()}, hafif hareket ve genel iyilik hali. Performans, kilo ve haftalık hedef yok.`,
      `KISITLAR: Yüzme yok (yapmıyor). Kısa yürüyüş, pilates/yoga, esneme, postür, gevşeme ve diyafram nefesi. Ağır yük ve yüksek tempo önerme.`,
      hareketBaglami(),
      latestWeight ? `SON KİLO: ${latestWeight} kg.` : "",
      `BUGÜN BESLENME: ${Math.round(nutTotals.kcal)}/${targets.kcal} kcal, Protein ${Math.round(nutTotals.protein)}/${targets.protein}g, Su ${nutTotals.waterMl}/${targets.waterMl} ml.`,
      sleep?.avgHours ? `UYKU (7 gün ort): ${sleep.avgHours.toFixed(1)} saat.` : "",
      `SON HAREKET KAYITLARI:\n${recentWorkouts}`
    ].filter(Boolean).join("\n");
  }

  return [
    ...(isTum() ? [
      `PROFİL: ${profileDisplayName()} — tüm vücut kuvvet programı, makine ağırlıklı, bacak ve kalça dahil. Günler esnek, A, B, C sırayla gelir.`,
      `KESİN KISITLAR: ${ustAcik() ? "" : "Üst vücut hareketleri şimdilik KAPALI, önerme. "}${korumaSozu()} Atıştırma ve kalan kilo konusunu açma.`,
      adimDurumu().hedef ? `ADIM: son 7 gün ortalaması ${adimDurumu().ort}, hedef ${adimDurumu().hedef}.` : ""
    ] : [
    `PROFİL: Alperen — üst vücut hipertrofi, bacak pilatesle. Program sabit değil, her gün kurulur.`,
    `KESİN KISITLAR: Chest-Supported Row İSTEMİYOR. Beli açıkta bırakan (Bent-Over / serbest Barbell) Row İSTEMİYOR. ${Number(state.spor.targets?.Voleybol) > 0 ? "" : "Voleybol şu an hedefte yok."}`
    ]),
    programOzeti(),
    phase ? `DÖNEM: ${PHASES[phase.kind].label}, ${phase.week}. hafta (spora dönüş/dönem başlangıcı ${phase.start}). ${donemTip(phase.kind)}` : "",
    stalled.length ? `İLERLEMEYEN HAREKETLER: ${stalled.join(", ")}.` : "",
    `SON 7 GÜN SET: ${getMuscleMap().map(m => `${m.muscle} ${m.sets} (hedef ${m.min}-${m.max})`).join(", ")}.`,
    activeTxt,
    `BU HAFTA: Gym ${ws.gymDone || 0}/${ws.gymGoal || 3}${isTum() ? "" : `, Pilates ${ws.counts?.Pilates || 0}/${ws.targets?.Pilates || 0}`}.`,
    latestWeight ? `SON VÜCUT: ${latestWeight} kg${latestBody?.fatPct ? `, Yağ %${latestBody.fatPct}` : ""}${latestBody?.effLbm ? `, Yağsız Kütle ${latestBody.effLbm} kg` : ""}.` : "",
    `BUGÜN BESLENME: ${Math.round(nutTotals.kcal)}/${targets.kcal} kcal, Protein ${Math.round(nutTotals.protein)}/${targets.protein}g, Karb ${Math.round(nutTotals.carbs)}g, Yağ ${Math.round(nutTotals.fat)}g, Su ${nutTotals.waterMl}/${targets.waterMl} ml.`,
    sleep?.avgHours ? `UYKU (7 gün ort): ${sleep.avgHours.toFixed(1)} saat.` : "",
    `SON ANTRENMANLAR:\n${recentWorkouts}`
  ].filter(Boolean).join("\n");
}

function getCoachQuicks(hafifMi) {
  return hafifMi ? [
    { label: "💆‍♀️ Bel ve sırt", q: "Bel ve sırtımdaki gerginliği azaltmak için hangi hafif hareketleri nasıl yapayım?" },
    { label: "🦵 Bacaklar", q: "Yorgun bacakları rahatlatan birkaç kolay hareket gösterir misin?" },
    { label: "🫁 Nefes", q: "Sakinleşmek için diyafram nefesini adım adım nasıl yapayım?" },
    { label: "🛏️ Uyku", q: "Akşam gevşemek ve daha rahat uyumak için kısa bir rutin önerir misin?" },
    { label: "🚶‍♀️ Kısa yürüyüş", q: "Bugün kendimi yormadan ne kadar, nasıl yürüyeyim?" }
  ] : [
    { label: "📋 Bugün ne yapayım?", q: "Son antrenmanlarıma, uykuma ve kas yorgunluğuma göre bugün ne yapmalıyım? Dinlenmeli miyim?" },
    { label: "📊 Haftamı değerlendir", q: "Bu haftaki antrenman, set, protein ve uyku verime bak: en iyi giden şey ne, düzeltmem gereken tek şey ne?" },
    { label: "⏱️ 40 dk'ya sıkıştır", q: "Bugün salonda sadece 40 dakikam var. Sıradaki antrenmanı verim kaybetmeden nasıl kısaltayım?" },
    { label: "📈 Kilo artış & plato", q: "Son antrenman geçmişime bak: hangi hareketlerde kilo artırmalıyım, nerede takılıyorum?" },
    { label: "🔄 Makine dolu alternatif", q: `Sıradaki antrenmandaki makineler doluysa belimi zorlamadan${isTum() ? "" : " ve chest-supported olmadan"} en iyi alternatifler neler?` },
    { label: "🍗 Toparlanma & makro", q: "Bugünkü kalori, protein, uyku ve haftalık hacmime göre toparlanma tavsiyen nedir?" }
  ];
}

function renderSporCoachTabHtml(hafifMi) {
  const chat = ensureCoachChatArray();
  const quicks = getCoachQuicks(hafifMi);

  const msgsHtml = chat.length ? chat.map(m => {
    const isUser = m.role === "user";
    const timeStr = m.ts ? new Date(m.ts).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "";
    return `
      <div style="display:flex;justify-content:${isUser ? "flex-end" : "flex-start"};margin-bottom:10px;">
        <div style="max-width:88%;padding:10px 12px;border-radius:14px;${isUser
          ? "background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;border-bottom-right-radius:4px;"
          : "background:rgba(30,41,59,0.85);border:1px solid rgba(148,163,184,0.2);color:#f1f5f9;border-bottom-left-radius:4px;"}">
          ${!isUser ? `<div style="font-size:10.5px;font-weight:700;color:#fbbf24;margin-bottom:4px;">${hafifMi ? "🩺 Fzt. Dre" : "🏆 Koç Jr • BB & Hipertrofi Hocası"}</div>` : ""}
          <div style="font-size:13px;line-height:1.5;">${formatCoachHtml(m.text)}</div>
          ${timeStr ? `<div style="font-size:10px;opacity:0.6;text-align:right;margin-top:4px;">${timeStr}</div>` : ""}
        </div>
      </div>`;
  }).join("") : `
    <div style="text-align:center;padding:18px 10px;">
      <div style="font-size:28px;margin-bottom:6px;">${hafifMi ? "🩺" : "🏆"}</div>
      <div style="font-weight:700;font-size:14.5px;margin-bottom:4px;">${hafifMi ? "Fzt. Dre Hazır" : "Koç Jr Hazır"}</div>
      <div class="muted" style="font-size:12px;line-height:1.45;">
        ${hafifMi
          ? "Bel ve sırt gerginliği, gevşeme, nefes ya da kısa bir yürüyüş için istediğin an sor."
          : "Antrenman geçmişini, kaldırdığın kiloları, beslenmeni ve uykunu canlı okur. Salonda anlık hareket değişimi, plato çözümü veya program revizyonu için istediğin an yaz."}
      </div>
    </div>`;

  return `
    <div class="card" style="background:linear-gradient(135deg,rgba(99,102,241,0.14),rgba(245,158,11,0.08));border-color:rgba(129,140,248,0.3);">
      <div class="row">
        <div>
          <div class="badge amber">${hafifMi ? "🩺 Fzt. Dre" : "🏆 Koç Jr • Ödüllü BB Hocası"}</div>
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
      ${sporCoachBusy ? `<div style="padding:10px 12px;border-radius:12px;background:rgba(139,92,246,0.14);border:1px solid rgba(139,92,246,0.3);font-size:12.5px;color:#ddd6fe;"><span id="sporCoachStream">${sporCoachDraft ? formatCoachHtml(sporCoachDraft) : `⏳ ${hafifMi ? "Fzt. Dre" : "Koç Jr"} verilerini inceliyor...`}</span></div>` : ""}
    </div>

    <div class="card" style="padding:10px;">
      <div class="row" style="gap:8px;align-items:center;">
        <input id="sporCoachInput" placeholder="${hafifMi ? "Fzt. Dre'ye sor: bel ağrısı, esneme, nefes..." : isTum() ? "Koç Jr'a sor: örn. Leg press'te kaç kg?" : "Koç Jr'a sor: örn. Incline 32.5 kg takıldı..."}" style="flex:1;margin:0;" ${sporCoachBusy ? "disabled" : ""} onkeydown="if(event.key==='Enter')sendSporCoachMessage()" />
        <button class="btn btn-sm btn-purple" ${sporCoachBusy ? "disabled" : ""} onclick="sendSporCoachMessage()">${sporCoachBusy ? "..." : "Sor"}</button>
      </div>
    </div>
  `;
}

export function askSporCoachQuick(idx) {
  const q = getCoachQuicks(hafifDuzen())[idx]?.q;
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

  const hafifMi = hafifDuzen();
  const chat = ensureCoachChatArray();
  const question = { id: Date.now(), role: "user", text, ts: Date.now() };
  const recentTurns = chat.slice(-6).map(m => `${m.role === "user" ? "KULLANICI" : "HOCA"}: ${m.text}`).join("\n");
  chat.push(question);
  sporCoachBusy = true;
  sporCoachDraft = "";
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
  kocCevapYaz(`<div class="muted">${escapeHtml(text)}</div>⏳ Bakıyorum...`);
  const scrollChat = () => {
    const sc = document.getElementById("sporCoachMessages");
    if (sc) sc.scrollTop = sc.scrollHeight;
  };
  setTimeout(scrollChat, 30);
  // Beklerken buluttan gelen kayıt listeyi yenilemiş olabilir; soru kaybolmasın.
  const addReply = (replyText) => {
    const list = ensureCoachChatArray();
    if (!list.some(m => m.id === question.id)) list.push(question);
    list.push({ id: Date.now() + 1, role: "coach", text: replyText, ts: Date.now() });
    if (list.length > 30) state.spor.coachChat = list.slice(-30);
    kocCevapYaz(`<div class="muted">${escapeHtml(text)}</div>${formatCoachHtml(replyText)}`);
  };
  const live = !hafifMi && isKocActive();

  try {
    const ctx = buildSporCoachContext(hafifMi);
    const systemRole = hafifMi
      ? `Sen Fzt. Dre, sakin ve güven veren bir fizyoterapistsin. ${profileDisplayName()} ile sıcak, kısa ve adım adım uygulanabilir Türkçe konuş. Hafif hareket, esneme, postür, nefes ve gevşeme öner; hedef, tempo ve kilo baskısı kurma, dinlenmeyi de iyi bir seçenek say. Yüzme, ağır yük, mekik ve nefes tutma önerme. Ağrı, baş dönmesi, nefes darlığı ya da kendini kötü hissettiren herhangi bir belirti yazılırsa hareketi bırakmasını ve doktorunu aramasını kısaca söyle.`
      : `Sen Koç Jr, bilim tabanlı ve salon pratiği güçlü bir hipertrofi hocasısın. ${profileDisplayName()} ile samimi, doğrudan ve net Türkçe konuş.
KURALLAR:
- İlk cümle karardır: ne yapacağını kg, set, tekrar veya dakika olarak söyle. Sonra tek cümlelik neden. Giriş, övgü ve soru tekrarı yok.
- Yalnızca verideki rakamları kullan. Veride yoksa "kaydın yok" de, uydurma.
- Uygulama kg'ı çift ilerleme ile önerir: tüm setler üst sınıra ulaşınca bir adım artar, alt sınırın altında kalınca bir adım düşer. Buna uy, farklı diyeceksen nedenini söyle.
- Zorluk ölçüsü: dönüş döneminde ${isTum() ? "ilk iki hafta 3-4, sonra 2" : "2-3"}, diğer dönemlerde 1-2, hafif haftada 3-4 tekrar cepte kalır. Tükenişe her sette gidilmez.
- Plato: 3 kayıttır ilerleme yoksa önce uyku ve proteine bak, sonra varyasyon veya tekrar aralığı değiştir, gerekirse hafif hafta öner.
- Kas başına haftalık set hedefleri verilerde yazıyor; eksik kası öne al, fazlaysa set ekleme.
${isTum() ? `- Tüm vücut programı uyguluyor: bacak ve kalça her antrenmanda var.${ustAcik() ? "" : " Üst vücut hareketleri şimdilik kapalı, önerme."}
- ${korumaSozu()}
- Cesaret verici konuş. Kaçan günü, kalan kiloyu ve toplam hedefi açma; kilo artışını sorun gibi gösterme.` : `- Bacak gününü bilerek yapmıyor (pilates yapıyor), önerme. Aynı bölgeyi çalıştıran iki ana hareketi arka arkaya koyma.
- ASLA Chest-Supported Row veya beli açıkta bırakan Bent-Over / serbest barbell Row önerme.`}
- Keskin ağrı, uyuşma, göğüs ağrısı veya baş dönmesinde seti bıraktır ve doktora yönlendir; teşhis koyma.`;

    const length = hafifMi
      ? "HOCA OLARAK YANITLA (en fazla 180 kelime, net maddeler veya kısa paragraflar, bold için ** kullanabilirsin):"
      : (live ? "Şu an iki set arasında, telefona bakıp dönecek. EN FAZLA 40 KELİME, 2-3 kısa cümle. Kararı ** ile kalın yaz:"
        : "HOCA OLARAK YANITLA (en fazla 110 kelime, en çok 4 kısa madde, kararı ** ile kalın yaz):");
    const prompt = `${systemRole}\n\n--- CANLI KULLANICI VERİLERİ ---\n${ctx}\n\n${recentTurns ? `--- ÖNCEKİ SOHBET ---\n${recentTurns}\n\n` : ""}--- SORU ---\n${text}\n\n${length}`;
    // Salonda en hızlı model, dışarıda daha bilgili model.
    const reply = await callGemini(prompt, false, {
      preferLite: live, fast: true, quick: true, maxOutputTokens: live ? 400 : 1200, temperature: 0.5,
      onText: (partial) => {
        sporCoachDraft = partial;
        const el = document.getElementById("sporCoachStream");
        if (el) { el.innerHTML = formatCoachHtml(partial); scrollChat(); }
        kocCevapYaz(`<div class="muted">${escapeHtml(text)}</div>${formatCoachHtml(partial)}`);
      }
    });
    addReply(String(reply || "Yanıt alınamadı.").trim());
  } catch (err) {
    const msg = (err && err.message) ? err.message : "Bağlantı hatası";
    addReply(msg === "NO_KEY"
      ? "⚠️ Serbest sorular için Ayarlar'a Gemini API anahtarını girmen gerekiyor."
      : `⚠️ Şu an yanıt veremedim: ${msg}${live ? " Üstteki hızlı düğmeler internetsiz de çalışır." : ""}`);
    showToast("Hoca yanıt veremedi: " + msg);
  } finally {
    sporCoachBusy = false;
    sporCoachDraft = "";
    saveLocal();
    pushPersonalToCloud();
    renderSpor();
    setTimeout(scrollChat, 30);
  }
}

registerKocHooks({
  render: renderSpor,
  show: () => {
    if (document.getElementById("view-spor")?.classList.contains("hidden")) window.openApp("spor");
    if (currentSporTab !== "ozet") setSporTab("ozet");
  },
  rate: rateActiveSet,
  ask: (text) => {
    if (sporCoachBusy) showToast("Koç hâlâ önceki soruna bakıyor.");
    else sendSporCoachMessage(text);
  },
  isPassive: hafifDuzen
});

registerHareketHooks({
  save: saveCoach,
  saveLocal,
  render: renderSpor,
  chime: (yalnizAc) => (yalnizAc ? unlockAudio() : playTimerChime())
});

registerOdakHooks({
  render: () => { renderSpor(); kocTick(); },
  dinlen: startTimer,
  save: () => { saveCoach(); kocTick(); },
  finishSets: (list, rest) => {
    const sess = state.spor.activeSession;
    list.forEach(([b, i, s]) => { sess.blocks[b].items[i].sets[s].done = true; });
    startTimer(rest || 60);
    list.forEach(([b, i, s], n) => kocSet(b, i, s, n === list.length - 1));
    saveLocal();
    pushPersonalToCloud();
    renderSpor();
    odakGorunur();
  },
  undoSet: (b, i, s) => {
    const sess = state.spor.activeSession;
    sess.blocks[b].items[i].sets[s].done = false;
    delete sess.blocks[b].items[i].sets[s].his;
    sess.sonSet = { bid: sess.blocks[b].id, i: -1, s: 0 };
    stopTimer();
    kocSet(b, i, s);
    saveLocal();
    pushPersonalToCloud();
    renderSpor();
  }
});
