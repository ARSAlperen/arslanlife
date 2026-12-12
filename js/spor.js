import {
  state, saveLocal, todayISO, getStartOfWeekISO, formatShortDate, escapeHtml
} from "./state.js?v=3.3";
import { callGemini, extractJsonObject } from "./gemini.js?v=3.3";
import { pushPersonalToCloud } from "./firebase.js?v=3.3";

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
      id: "a_ss1", type: "superset", label: "Süperset 1 • 60-90 sn dinlenme", rest: 90,
      items: [
        { id: "cable_row", code: "A1", name: "Seated Cable Row (V-Bar)", reps: "8-10", sets: 3,
          alts: ["Seated Cable Row (V-Bar)", "Machine Chest-Supported Row", "T-Bar Row"] },
        { id: "flat_press", code: "A2", name: "Flat Dumbbell Bench Press", reps: "8-12", sets: 3,
          alts: ["Flat Dumbbell Bench Press", "Machine Chest Press", "Flat Barbell Bench Press"] }
      ]
    },
    {
      id: "a_ss2", type: "superset", label: "Süperset 2 • 60-90 sn dinlenme", rest: 90,
      items: [
        { id: "lat_pulldown", code: "B1", name: "Lat Pulldown", reps: "10-12", sets: 3,
          alts: ["Lat Pulldown", "Close-Grip Lat Pulldown", "Assisted Pull-Up (Barfiks)"] },
        { id: "shoulder_press", code: "B2", name: "Seated Dumbbell Shoulder Press", reps: "8-10", sets: 3,
          alts: ["Seated Dumbbell Shoulder Press", "Machine Shoulder Press", "Arnold Press"] }
      ]
    },
    {
      id: "a_ss3", type: "superset", label: "Süperset 3 • 60 sn dinlenme", rest: 60,
      items: [
        { id: "cable_lat_raise", code: "C1", name: "Cable Lateral Raise", reps: "12-15", sets: 3,
          alts: ["Cable Lateral Raise", "Dumbbell Lateral Raise", "Machine Lateral Raise"] },
        { id: "triceps_pushdown", code: "C2", name: "Triceps Rope Pushdown", reps: "10-15", sets: 3,
          alts: ["Triceps Rope Pushdown", "Straight-Bar Pushdown", "Machine Dips"] }
      ]
    }
  ],
  B: [
    {
      id: "b_main", type: "single", rest: 120,
      items: [{
        id: "heavy_row", name: "Chest-Supported / Single-Arm Row", reps: "6-10", sets: 3,
        alts: ["Chest-Supported / Single-Arm Row", "Barbell Row", "Seated Cable Row (Geniş)"]
      }]
    },
    {
      id: "b_ss1", type: "superset", label: "Süperset 1 • 60-90 sn dinlenme", rest: 90,
      items: [
        { id: "pec_deck", code: "A1", name: "Incline DB Press / Pec Deck", reps: "10-12", sets: 3,
          alts: ["Incline DB Press / Pec Deck", "Cable Crossover / Fly", "Machine Chest Fly"] },
        { id: "straight_arm", code: "A2", name: "Seated Cable Row / Straight-Arm", reps: "10-12", sets: 3,
          alts: ["Seated Cable Row / Straight-Arm", "Lat Pulldown (Geniş)", "Pullover Machine"] }
      ]
    },
    {
      id: "b_ss2", type: "superset", label: "Süperset 2 • 60-90 sn dinlenme", rest: 90,
      items: [
        { id: "incline_curl", code: "B1", name: "Incline Dumbbell Curl", reps: "10-12", sets: 3,
          alts: ["Incline Dumbbell Curl", "EZ-Bar / Barbell Curl", "Cable Biceps Curl", "Hammer Curl"] },
        { id: "oh_triceps", code: "B2", name: "Overhead Cable Triceps Ext.", reps: "10-12", sets: 3,
          alts: ["Overhead Cable Triceps Ext.", "Dumbbell Skullcrusher", "Triceps Rope Pushdown"] }
      ]
    },
    {
      id: "b_ss3", type: "superset", label: "Süperset 3 • 60 sn dinlenme", rest: 60,
      items: [
        { id: "db_lat_raise", code: "C1", name: "Dumbbell Lateral Raise", reps: "12-15", sets: 3,
          alts: ["Dumbbell Lateral Raise", "Cable Lateral Raise", "Machine Lateral Raise"] },
        { id: "face_pull", code: "C2", name: "Face Pull / Reverse Pec Deck", reps: "12-15", sets: 3,
          alts: ["Face Pull / Reverse Pec Deck", "Bent-Over Rear Delt Fly", "Cable Rear Delt Fly"] }
      ]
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
let altTarget = null;
let nutritionDate = todayISO();
let selectedAnalyticsEx = "";
let pendingMealImageBase64 = null;
let pendingMealImageMime = "image/jpeg";

export function setNutritionDateToday() {
  nutritionDate = todayISO();
}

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
  const counts = { A: 0, B: 0, Pilates: 0, Voleybol: 0, Serbest: 0 };
  thisWeek.forEach(h => { if (counts[h.type] !== undefined) counts[h.type]++; });
  const t = state.spor.targets;
  const doneTotal = Math.min(counts.A, t.A) + Math.min(counts.B, t.B) + Math.min(counts.Pilates, t.Pilates) + Math.min(counts.Voleybol, t.Voleybol);
  const goalTotal = t.A + t.B + t.Pilates + t.Voleybol;
  return { counts, targets: t, doneTotal, goalTotal, start };
}

export function getNextRecommendedStrength() {
  const lastStrength = state.spor.history.find(h => h.type === "A" || h.type === "B");
  if (!lastStrength) return "A";
  return lastStrength.type === "A" ? "B" : "A";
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

// ---- BESLENME ----
export function getDayNutrition(date = todayISO()) {
  if (!state.spor.nutrition.days[date]) {
    state.spor.nutrition.days[date] = { waterMl: 0, meals: [] };
  }
  const d = state.spor.nutrition.days[date];
  const totals = { kcal: 0, protein: 0, carbs: 0, fat: 0, waterMl: d.waterMl || 0 };
  (d.meals || []).forEach(m => {
    totals.kcal += Number(m.kcal) || 0;
    totals.protein += Number(m.protein) || 0;
    totals.carbs += Number(m.carbs) || 0;
    totals.fat += Number(m.fat) || 0;
  });
  return { day: d, totals };
}

export function addWater(ml) {
  const { day } = getDayNutrition(nutritionDate);
  day.waterMl = Math.max(0, (day.waterMl || 0) + ml);
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
}

export function quickAddProteinShake() {
  const { day } = getDayNutrition(nutritionDate);
  day.meals.unshift({
    id: Date.now(), name: "Hızlı Protein (+25g)",
    kcal: 120, protein: 25, carbs: 3, fat: 1,
    time: new Date().toTimeString().slice(0, 5), source: "quick"
  });
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
}

function estimateMealLocally(text) {
  const lower = text.toLowerCase();
  const dict = [
    { k: ["tavuk göğ", "tavuk gog", "tavuk"], unit: 150, kcal: 245, p: 46, c: 0, f: 5 },
    { k: ["köfte", "kofte", "dana", "biftek", "kıyma", "kiyma", "et "], unit: 150, kcal: 330, p: 36, c: 4, f: 18 },
    { k: ["somon", "balık", "balik", "levrek", "çupra"], unit: 150, kcal: 290, p: 32, c: 0, f: 17 },
    { k: ["ton bal"], unit: 100, kcal: 130, p: 26, c: 0, f: 2 },
    { k: ["yumurta"], unit: 1, perCount: true, kcal: 78, p: 6.5, c: 0.6, f: 5.5 },
    { k: ["pilav", "pirinç", "pirinc"], unit: 150, kcal: 220, p: 4, c: 44, f: 3 },
    { k: ["bulgur"], unit: 150, kcal: 190, p: 6, c: 36, f: 2 },
    { k: ["makarna"], unit: 150, kcal: 240, p: 8, c: 46, f: 2 },
    { k: ["yulaf"], unit: 50, kcal: 190, p: 7, c: 33, f: 3.5 },
    { k: ["ekmek", "tost", "ekşi maya", "eksi maya"], unit: 1, perCount: true, kcal: 85, p: 3, c: 16, f: 1 },
    { k: ["protein toz", "whey", "ölçek", "olcek"], unit: 1, perCount: true, kcal: 120, p: 24, c: 3, f: 1.5 },
    { k: ["muz"], unit: 1, perCount: true, kcal: 105, p: 1.3, c: 27, f: 0.4 },
    { k: ["yoğurt", "yogurt", "cacık", "cacik", "ayran"], unit: 150, kcal: 100, p: 6, c: 8, f: 4.5 },
    { k: ["süt", "sut"], unit: 200, kcal: 120, p: 6.5, c: 10, f: 6 },
    { k: ["peynir", "lor", "kaşar", "kasar"], unit: 50, kcal: 130, p: 11, c: 1, f: 9 },
    { k: ["fıstık ez", "fistik ez", "badem", "ceviz"], unit: 25, kcal: 155, p: 6, c: 5, f: 13 },
    { k: ["salata", "sebze"], unit: 150, kcal: 65, p: 2, c: 8, f: 3 },
    { k: ["çorba", "corba", "mercimek"], unit: 200, kcal: 140, p: 7, c: 20, f: 3.5 }
  ];
  let kcal = 0, p = 0, c = 0, f = 0, hits = 0;
  dict.forEach(item => {
    if (item.k.some(kw => lower.includes(kw))) {
      let mult = 1;
      for (const kw of item.k) {
        const gMatch = lower.match(new RegExp(`(\\d+)\\s*(?:g|gr|gram|ml)\\s*(?:\\w+\\s*){0,2}${kw}`));
        const nMatch = lower.match(new RegExp(`(\\d+)\\s*(?:adet|tane|dilim|ölçek|olcek|kase)?\\s*${kw}`));
        if (gMatch && !item.perCount) { mult = parseFloat(gMatch[1]) / item.unit; break; }
        else if (nMatch && item.perCount) { mult = Math.min(10, parseFloat(nMatch[1])); break; }
      }
      kcal += item.kcal * mult;
      p += item.p * mult;
      c += item.c * mult;
      f += item.f * mult;
      hits++;
    }
  });
  if (!hits) return { name: text, kcal: 350, protein: 20, carbs: 35, fat: 12, note: "Genel tahmin (Gemini anahtarı ekleyerek tam analiz alabilirsin)" };
  return { name: text, kcal: Math.round(kcal), protein: Math.round(p), carbs: Math.round(c), fat: Math.round(f), note: "Yerel sözlük tahmini" };
}

export function handleMealPhotoSelect(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 800;
      let w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
        else { w = Math.round(w * maxDim / h); h = maxDim; }
      }
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
      pendingMealImageBase64 = dataUrl.split(",")[1];
      pendingMealImageMime = "image/jpeg";
      const prev = document.getElementById("mealPhotoPreview");
      if (prev) {
        prev.innerHTML = `<div class="row" style="margin-bottom:8px;background:rgba(16,185,129,0.12);padding:6px 10px;border-radius:10px;">
          <span style="font-size:12px;">📸 Fotoğraf hazır (AI analizine eklenecek)</span>
          <button class="btn btn-xs btn-ghost" onclick="clearMealPhoto()">Kaldır</button>
        </div>`;
      }
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

export function clearMealPhoto() {
  pendingMealImageBase64 = null;
  const prev = document.getElementById("mealPhotoPreview");
  if (prev) prev.innerHTML = "";
  const inp = document.getElementById("mealPhotoInput");
  if (inp) inp.value = "";
}

export async function analyzeAndAddMeal() {
  const input = document.getElementById("mealTextInput");
  const text = (input ? input.value : "").trim();
  const statusEl = document.getElementById("mealAiStatus");
  if (!text && !pendingMealImageBase64) {
    alert("Ne yediğini yaz veya tabağının fotoğrafını ekle.");
    return;
  }

  if (statusEl) statusEl.innerHTML = `<div class="muted" style="margin-top:6px;">🤖 Makrolar hesaplanıyor...</div>`;

  let result = null;
  if (state.config.geminiKey) {
    try {
      const prompt = `Aşağıdaki öğünün (metin ve/veya fotoğraf) toplam kalori, protein, karbonhidrat ve yağ değerlerini Türkiye porsiyonlarına göre gerçekçi tahmin et. SADECE şu JSON formatında yanıt ver:
{"name":"Kısa temiz öğün adı (Türkçe)","kcal":450,"protein":35,"carbs":40,"fat":14,"note":"Kısa porsiyon notu"}
Öğün açıklaması: ${text || "Fotoğraftaki öğünü analiz et."}`;
      const parts = [{ text: prompt }];
      if (pendingMealImageBase64) {
        parts.push({ inlineData: { mimeType: pendingMealImageMime, data: pendingMealImageBase64 } });
      }
      const raw = await callGemini(parts, true);
      const parsed = extractJsonObject(raw);
      result = {
        name: parsed.name || text || "Fotoğraflı Öğün",
        kcal: Math.round(Number(parsed.kcal) || 0),
        protein: Math.round(Number(parsed.protein) || 0),
        carbs: Math.round(Number(parsed.carbs) || 0),
        fat: Math.round(Number(parsed.fat) || 0),
        note: parsed.note || "Gemini AI analizi",
        source: "ai"
      };
    } catch (e) {
      console.warn("AI nutrition fallback:", e);
    }
  }

  if (!result) {
    if (text) result = { ...estimateMealLocally(text), source: "local" };
    else {
      if (statusEl) statusEl.innerHTML = `<div class="muted" style="color:#fda4af;margin-top:6px;">Fotoğraf analizi için geçerli bir Gemini API anahtarı gerekli.</div>`;
      return;
    }
  }

  const { day } = getDayNutrition(nutritionDate);
  day.meals.unshift({ id: Date.now(), ...result, time: new Date().toTimeString().slice(0, 5) });
  if (input) input.value = "";
  clearMealPhoto();
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
}

export function addManualMeal() {
  const name = document.getElementById("manMealName").value.trim();
  const kcal = Math.round(Number(document.getElementById("manMealKcal").value) || 0);
  const protein = Math.round(Number(document.getElementById("manMealProt").value) || 0);
  const carbs = Math.round(Number(document.getElementById("manMealCarb").value) || 0);
  const fat = Math.round(Number(document.getElementById("manMealFat").value) || 0);
  if (!name || (!kcal && !protein)) return;
  const { day } = getDayNutrition(nutritionDate);
  day.meals.unshift({ id: Date.now(), name, kcal, protein, carbs, fat, time: new Date().toTimeString().slice(0, 5), source: "manual" });
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
}

export function deleteMeal(id) {
  const { day } = getDayNutrition(nutritionDate);
  day.meals = (day.meals || []).filter(m => m.id !== id);
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
}

export function saveMealAsFavorite(id) {
  const { day } = getDayNutrition(nutritionDate);
  const meal = (day.meals || []).find(m => m.id === id);
  if (!meal) return;
  const favs = state.spor.nutrition.favorites;
  if (!favs.some(f => f.name.toLowerCase() === meal.name.toLowerCase())) {
    favs.unshift({ id: Date.now(), name: meal.name, kcal: meal.kcal, protein: meal.protein, carbs: meal.carbs, fat: meal.fat });
    saveLocal();
    pushPersonalToCloud();
    renderSpor();
  } else {
    alert("Bu öğün zaten favorilerinde kayıtlı.");
  }
}

export function addFavoriteMeal(favId) {
  const fav = state.spor.nutrition.favorites.find(f => f.id === favId);
  if (!fav) return;
  const { day } = getDayNutrition(nutritionDate);
  day.meals.unshift({
    id: Date.now(), name: fav.name, kcal: fav.kcal, protein: fav.protein,
    carbs: fav.carbs, fat: fav.fat, time: new Date().toTimeString().slice(0, 5), source: "fav"
  });
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
}

export function removeFavoriteMeal(favId) {
  state.spor.nutrition.favorites = state.spor.nutrition.favorites.filter(f => f.id !== favId);
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

export function changeNutritionDate(val) {
  nutritionDate = val || todayISO();
  renderSpor();
}

export function toggleManualMealBox() {
  const el = document.getElementById("manualMealBox");
  if (el) el.classList.toggle("hidden");
}

// ---- TARGETS MODAL ----
export function openTargetsModal() {
  const q = state.spor.targets;
  const n = state.spor.nutrition.targets;
  document.getElementById("tQuotaA").value = q.A;
  document.getElementById("tQuotaB").value = q.B;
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
  state.spor.targets = {
    A: Math.max(0, Number(document.getElementById("tQuotaA").value) || 0),
    B: Math.max(0, Number(document.getElementById("tQuotaB").value) || 0),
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
  if (type === "A" || type === "B") {
    title = type === "A" ? "Üst Vücut A (İtiş + Süperset)" : "Üst Vücut B (Çekiş + Süperset)";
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

export function toggleActiveSetDone(bIdx, iIdx, sIdx, restSec) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const setObj = sess.blocks[bIdx].items[iIdx].sets[sIdx];
  setObj.done = !setObj.done;
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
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
  if (prs.length) {
    alert(`🎉 Tebrikler! Yeni Kişisel Rekorlar (PR):\n• ${prs.join("\n• ")}\nToplam Hacim: ${volumeKg.toLocaleString("tr-TR")} kg`);
  }
  setSporTab("ozet");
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
  if (!confirm("Bu kaydı geçmişten silmek istiyor musun?")) return;
  state.spor.history = state.spor.history.filter(h => h.id !== id);
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
}

export function startTimer(sec) {
  unlockAudio();
  clearInterval(timerInterval);
  timerSeconds = sec;
  const bar = document.getElementById("timerBar");
  const muteBtn = document.getElementById("timerMuteBtn");
  if (bar) bar.classList.remove("hidden");
  if (muteBtn) muteBtn.textContent = state.spor.timerMuted ? "🔇" : "🔊";
  updateTimerText();
  timerInterval = setInterval(() => {
    timerSeconds--;
    updateTimerText();
    if (timerSeconds <= 0) {
      clearInterval(timerInterval);
      const disp = document.getElementById("timerDisplay");
      if (disp) disp.textContent = "Süre Doldu!";
      playTimerChime();
    }
  }, 1000);
}

export function stopTimer() {
  clearInterval(timerInterval);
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
  const val = parseFloat(document.getElementById("weightInput").value);
  if (!val) return;
  state.spor.weights.push({ date: todayISO(), kg: val });
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

function renderActiveExercise(ex, bIdx, iIdx, restSec, prevRecords) {
  const last = getLastPerformance(ex.id, ex.name);
  const oldBest = prevRecords[ex.name]?.best1RM || 0;
  let currentBest1RM = 0;
  ex.sets.forEach(s => { const e1 = calcEpley1RM(s.kg, s.reps); if (e1 > currentBest1RM) currentBest1RM = e1; });
  const isPR = currentBest1RM > 0 && oldBest > 0 && currentBest1RM > oldBest;

  const rows = ex.sets.map((s, sIdx) => `
    <div class="set-row">
      <span class="muted">Set ${sIdx + 1}</span>
      <input type="number" step="0.5" placeholder="${last && last.kg ? last.kg + ' kg' : 'kg'}" value="${s.kg || ''}" onchange="updateActiveSet(${bIdx},${iIdx},${sIdx},'kg',this.value)" />
      <input type="number" placeholder="${last && last.reps ? last.reps : ex.repsTarget}" value="${s.reps || ''}" onchange="updateActiveSet(${bIdx},${iIdx},${sIdx},'reps',this.value)" />
      <button class="check-btn ${s.done ? 'done' : ''}" onclick="toggleActiveSetDone(${bIdx},${iIdx},${sIdx},${restSec})">✓</button>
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
            <span class="badge ${ws.doneTotal >= ws.goalTotal ? 'green' : ''}">${ws.doneTotal} / ${ws.goalTotal}</span>
            <button class="btn btn-xs btn-ghost" onclick="openTargetsModal()">⚙️ Hedef</button>
          </div>
        </div>
        <div class="muted" style="margin-top:2px;">Hangi gün gittiğin önemli değil — yaptıkça halkalar dolar.</div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="quota-grid">
          <div class="quota-pill ${ws.counts.A >= ws.targets.A ? 'done' : ''}">
            <div class="row"><span style="font-weight:700;">🏋️ Üst A</span><span>${ws.counts.A}/${ws.targets.A}</span></div>
            <div class="muted">İtiş + Süperset</div>
          </div>
          <div class="quota-pill ${ws.counts.B >= ws.targets.B ? 'done' : ''}">
            <div class="row"><span style="font-weight:700;">🏋️ Üst B</span><span>${ws.counts.B}/${ws.targets.B}</span></div>
            <div class="muted">Çekiş + Omuz</div>
          </div>
          <div class="quota-pill ${ws.counts.Pilates >= ws.targets.Pilates ? 'done' : ''}">
            <div class="row"><span style="font-weight:700;">🧘 Pilates</span><span>${ws.counts.Pilates}/${ws.targets.Pilates}</span></div>
            <div class="muted">Reformer (Esnek)</div>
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
            <div style="font-weight:700;font-size:16px;margin-top:4px;">Üst Vücut ${next}</div>
          </div>
          <button class="btn btn-sm btn-green" onclick="startWorkoutSession('${next}')">▶ Başlat</button>
        </div>
        <div class="muted" style="margin-bottom:10px;">İstersen diğerini veya serbest antrenmanı seçebilirsin:</div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="startWorkoutSession('A')">Üst A</button>
          <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="startWorkoutSession('B')">Üst B</button>
          <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="startWorkoutSession('Serbest')">Serbest</button>
        </div>
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">Hızlı Aktivite İşle (Esnek Gün)</div>
        <div class="grid-2" style="gap:8px;">
          <button class="btn btn-purple" onclick="quickLogActivity('Pilates')">🧘 Pilates Yaptım</button>
          <button class="btn btn-amber" onclick="quickLogActivity('Voleybol')">🏐 Voleybol Oynadım</button>
        </div>
      </div>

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
          <div class="muted" style="margin-bottom:14px;">Sıradaki önerilen program: <b>Üst Vücut ${next}</b></div>
          <button class="btn btn-green" style="margin-bottom:8px;" onclick="startWorkoutSession('${next}')">▶ Üst Vücut ${next} Başlat</button>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="startWorkoutSession('${next === 'A' ? 'B' : 'A'}')">Üst ${next === 'A' ? 'B' : 'A'} Başlat</button>
            <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="startWorkoutSession('Serbest')">Serbest Başlat</button>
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
    const { day, totals } = getDayNutrition(nutritionDate);
    const t = state.spor.nutrition.targets;
    const pct = (v, g) => Math.min(100, Math.round((v / (g || 1)) * 100));
    const favs = state.spor.nutrition.favorites || [];

    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:10px;">
          <div style="font-weight:700;">🥗 Günlük Özet</div>
          <div style="display:flex;gap:6px;align-items:center;">
            <input type="date" value="${nutritionDate}" style="width:auto;margin:0;padding:5px 8px;font-size:12px;" onchange="changeNutritionDate(this.value)" />
            <button class="btn btn-xs btn-ghost" onclick="openTargetsModal()">⚙️</button>
          </div>
        </div>
        <div class="grid-4">
          <div class="macro-box">
            <div class="macro-lbl">Kalori</div>
            <div class="macro-val">${totals.kcal}</div>
            <div class="muted" style="font-size:10px;">/ ${t.kcal}</div>
            <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct(totals.kcal, t.kcal)}%;background:#3b82f6;"></div></div>
          </div>
          <div class="macro-box">
            <div class="macro-lbl">Protein</div>
            <div class="macro-val" style="color:#6ee7b7;">${totals.protein}g</div>
            <div class="muted" style="font-size:10px;">/ ${t.protein}g</div>
            <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct(totals.protein, t.protein)}%;background:#10b981;"></div></div>
          </div>
          <div class="macro-box">
            <div class="macro-lbl">Karb</div>
            <div class="macro-val" style="color:#fcd34d;">${totals.carbs}g</div>
            <div class="muted" style="font-size:10px;">/ ${t.carbs}g</div>
            <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct(totals.carbs, t.carbs)}%;background:#f59e0b;"></div></div>
          </div>
          <div class="macro-box">
            <div class="macro-lbl">Yağ</div>
            <div class="macro-val" style="color:#fda4af;">${totals.fat}g</div>
            <div class="muted" style="font-size:10px;">/ ${t.fat}g</div>
            <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct(totals.fat, t.fat)}%;background:#f43f5e;"></div></div>
          </div>
        </div>

        <div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.06);">
          <div class="row" style="margin-bottom:6px;">
            <span style="font-size:13px;font-weight:600;">💧 Su: ${(totals.waterMl / 1000).toFixed(2)} L <span class="muted">/ ${(t.waterMl / 1000).toFixed(1)} L</span></span>
            <div style="display:flex;gap:5px;">
              <button class="btn btn-xs btn-ghost" onclick="addWater(-250)">-250</button>
              <button class="btn btn-xs btn-cyan" onclick="addWater(250)">+250 ml</button>
              <button class="btn btn-xs btn-cyan" onclick="addWater(500)">+500 ml</button>
            </div>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct(totals.waterMl, t.waterMl)}%;background:linear-gradient(90deg,#06b6d4,#3b82f6);"></div></div>
        </div>
      </div>

      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;">✨ AI Kalori & Makro Hesapla</div>
          <button class="btn btn-xs btn-ghost" onclick="quickAddProteinShake()">+25g Shake</button>
        </div>
        <textarea id="mealTextInput" rows="2" placeholder="Ne yediğini yaz veya dikte et (örn. 150g ızgara tavuk, 1 kase pilav, cacık)..."></textarea>
        <div id="mealPhotoPreview"></div>
        <div class="row">
          <label class="btn btn-sm btn-ghost" style="cursor:pointer;">
            📸 Tabak Fotoğrafı
            <input id="mealPhotoInput" type="file" accept="image/*" capture="environment" style="display:none;" onchange="handleMealPhotoSelect(event)" />
          </label>
          <button class="btn btn-sm btn-purple" style="flex:1;" onclick="analyzeAndAddMeal()">✨ Hesapla & Ekle</button>
        </div>
        <div id="mealAiStatus"></div>
        <div style="margin-top:10px;text-align:right;">
          <button class="btn btn-xs btn-ghost" onclick="toggleManualMealBox()">+ Manuel Makro Gir</button>
        </div>
        <div id="manualMealBox" class="hidden" style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);">
          <input id="manMealName" placeholder="Öğün adı" />
          <div class="grid-4">
            <input id="manMealKcal" type="number" placeholder="kcal" />
            <input id="manMealProt" type="number" placeholder="P (g)" />
            <input id="manMealCarb" type="number" placeholder="K (g)" />
            <input id="manMealFat" type="number" placeholder="Y (g)" />
          </div>
          <button class="btn btn-sm btn-green" style="width:100%;" onclick="addManualMeal()">Manuel Kaydet</button>
        </div>
      </div>

      ${favs.length ? `
      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">⭐ Favori Öğünler (Tek Dokunuş)</div>
        <div class="chip-row" style="margin-bottom:0;">
          ${favs.map(f => `
            <div class="chip" style="display:inline-flex;align-items:center;gap:6px;" onclick="addFavoriteMeal(${f.id})">
              <span>+ ${escapeHtml(f.name)} (${f.kcal} kcal, ${f.protein}g P)</span>
              <span style="color:#fda4af;font-weight:700;padding-left:4px;" onclick="event.stopPropagation();removeFavoriteMeal(${f.id})">×</span>
            </div>`).join("")}
        </div>
      </div>` : ""}

      <div class="card">
        <div style="font-weight:700;margin-bottom:6px;">Bugünün Öğünleri (${(day.meals || []).length})</div>
        ${(day.meals || []).length ? day.meals.map(m => `
          <div class="list-item">
            <div style="flex:1;min-width:0;">
              <div style="font-weight:600;font-size:14px;">${escapeHtml(m.name)} <span class="muted">${m.time || ""}</span></div>
              <div class="muted" style="margin-top:2px;">
                <b>${m.kcal} kcal</b> • P: ${m.protein}g • K: ${m.carbs}g • Y: ${m.fat}g
              </div>
              ${m.note ? `<div class="muted" style="font-size:11px;margin-top:2px;">${escapeHtml(m.note)}</div>` : ""}
            </div>
            <div style="display:flex;gap:5px;">
              <button class="btn btn-xs btn-ghost" title="Favorilere Ekle" onclick="saveMealAsFavorite(${m.id})">⭐</button>
              <button class="btn btn-xs btn-ghost" onclick="deleteMeal(${m.id})">✕</button>
            </div>
          </div>`).join("") : `<div class="muted">Bu tarih için henüz öğün eklenmedi.</div>`}
      </div>`;
  } else if (currentSporTab === "analitik") {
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

    box.innerHTML = `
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
