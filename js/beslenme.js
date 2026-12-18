import { state, saveLocal, todayISO, escapeHtml } from "./state.js?v=6.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=6.3.15";
import { pushPersonalToCloud } from "./firebase.js?v=7.1.5";
import { showToast } from "./ui.js?v=6.0";


const DEFAULT_PREGNANCY_START_ZEYNEP = "2026-07-23"; // 21. hafta @ 2026-12-17

export function getProfileGoal() {
  const isZeynep = (state.config?.profile || "alperen") === "zeynep";
  const saved = state.spor?.profileGoal && typeof state.spor.profileGoal === "object"
    ? state.spor.profileGoal
    : {};
  const pregnant = saved.pregnant !== undefined ? !!saved.pregnant : isZeynep;
  const goalType = pregnant
    ? "pregnancy"
    : (saved.goalType || (isZeynep ? "maintain" : "cut"));
  return {
    gender: saved.gender || (isZeynep ? "female" : "male"),
    heightCm: Number(saved.heightCm) || (isZeynep ? 165 : 178),
    age: Number(saved.age) || 30,
    activityLevel: saved.activityLevel || "moderate",
    targetWeightKg: saved.targetWeightKg ? Number(saved.targetWeightKg) : null,
    goalType,
    pregnant,
    pregnancyStartDate: saved.pregnancyStartDate || (isZeynep ? DEFAULT_PREGNANCY_START_ZEYNEP : ""),
    prePregnancyKg: saved.prePregnancyKg ? Number(saved.prePregnancyKg) : null,
    autoUpdateOnWeight: saved.autoUpdateOnWeight !== undefined ? !!saved.autoUpdateOnWeight : true
  };
}

export function pregnancyStartDateFromWeeks(weeks) {
  const w = Math.max(1, Math.min(42, Math.round(Number(weeks) || 21)));
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - w * 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function getPregnancyInfo(pgInput) {
  const pg = pgInput || getProfileGoal();
  if (!pg.pregnant) {
    return { active: false, weeks: 0, trimester: 0, extraKcal: 0, label: "" };
  }
  let weeks = 21;
  if (pg.pregnancyStartDate) {
    const start = new Date(`${pg.pregnancyStartDate}T12:00:00`);
    const now = new Date();
    now.setHours(12, 0, 0, 0);
    if (!Number.isNaN(start.getTime())) {
      const diffDays = Math.floor((now - start) / 86400000);
      weeks = Math.max(1, Math.min(42, Math.floor(diffDays / 7)));
    }
  }
  const trimester = weeks <= 13 ? 1 : (weeks <= 27 ? 2 : 3);
  const extraKcal = trimester === 1 ? 0 : (trimester === 2 ? 340 : 450);
  const label = `🤰 ${weeks}. Hafta • ${trimester}. Trimester${extraKcal ? ` (+${extraKcal} kcal)` : ""}`;
  return { active: true, weeks, trimester, extraKcal, label };
}

export function getLatestWeightRecord() {
  const bodyLogs = Array.isArray(state.spor?.bodyLogs) ? state.spor.bodyLogs : [];
  if (bodyLogs.length) return bodyLogs[bodyLogs.length - 1];
  const weights = Array.isArray(state.spor?.weights) ? state.spor.weights : [];
  if (weights.length) return { kg: Number(weights[weights.length - 1].kg) || null, date: weights[weights.length - 1].date };
  return null;
}

export function calcProfileNutritionPlan(latestOverride = null, pgOverride = null) {
  const pg = pgOverride || getProfileGoal();
  const preg = getPregnancyInfo(pg);
  const latest = latestOverride || getLatestWeightRecord();
  const isFemale = pg.gender === "female";

  const kg = Number(latest?.kg) || (pg.prePregnancyKg || (isFemale ? 62 : 80));
  const hasRealWeight = !!(latest?.kg);

  // BMR: prefer Mi Scale 2 BMR or Katch-McArdle (when BIA LBM exists), else Mifflin-St Jeor
  let bmr = 0;
  let method = "Mifflin-St Jeor";
  if (latest?.bmr && Number(latest.bmr) >= 900) {
    bmr = Math.round(Number(latest.bmr));
    method = "Mi Scale 2 BIA";
  } else if (latest?.lbmKg && Number(latest.lbmKg) >= 25) {
    bmr = Math.round(370 + 21.6 * Number(latest.lbmKg));
    method = "Katch-McArdle";
  } else {
    const h = Number(pg.heightCm) || (isFemale ? 165 : 178);
    const a = Number(pg.age) || 30;
    bmr = Math.round(10 * kg + 6.25 * h - 5 * a + (isFemale ? -161 : 5));
  }

  const actMult = pg.activityLevel === "light" ? 1.375 : (pg.activityLevel === "active" ? 1.62 : 1.48);
  const tdee = Math.round(bmr * actMult);

  let kcal, protein, carbs, fat, waterMl, deltaKcal, goalLabel, etaText = "";

  if (preg.active) {
    // Pregnancy-safe calculation: never a calorie deficit, trimester energy addition, >=175g carbs, >=75g protein
    deltaKcal = preg.extraKcal;
    kcal = Math.max(1800, Math.round((tdee + deltaKcal) / 10) * 10);
    protein = Math.max(75, Math.round(kg * 1.25));
    fat = Math.round((kcal * 0.28) / 9);
    carbs = Math.max(175, Math.round((kcal - protein * 4 - fat * 9) / 4));
    waterMl = Math.max(2500, Math.round((kg * 35 + 300) / 100) * 100);
    goalLabel = preg.label;
  } else {
    const g = pg.goalType || "cut";
    deltaKcal = g === "cut" ? -400 : (g === "bulk" ? 250 : 0);
    const floorKcal = isFemale ? 1350 : 1550;
    kcal = Math.max(floorKcal, Math.round((tdee + deltaKcal) / 10) * 10);
    const lbm = latest?.lbmKg || (latest?.fatPct ? kg * (1 - latest.fatPct / 100) : kg * (isFemale ? 0.74 : 0.82));
    protein = Math.round(lbm * (g === "cut" ? 2.1 : 1.9));
    fat = Math.round(kg * 0.8);
    carbs = Math.max(80, Math.round((kcal - protein * 4 - fat * 9) / 4));
    waterMl = Math.max(2200, Math.round((kg * 38) / 100) * 100);
    goalLabel = g === "cut" ? "🔥 Kilo Ver (Yağ Yakımı)" : (g === "bulk" ? "💪 Kas Kazanımı" : "⚖️ Koru / Recomp");

    if (pg.targetWeightKg && hasRealWeight) {
      const diff = Math.round((pg.targetWeightKg - kg) * 10) / 10;
      if (Math.abs(diff) >= 0.5) {
        const weeklyPace = g === "cut" ? 0.45 : (g === "bulk" ? 0.25 : 0);
        const estWeeks = weeklyPace > 0 ? Math.max(1, Math.round(Math.abs(diff) / weeklyPace)) : 0;
        etaText = `${kg} → ${pg.targetWeightKg} kg (${diff > 0 ? "+" : ""}${diff} kg${estWeeks ? ` • ~${estWeeks} hf` : ""})`;
      } else {
        etaText = `🎯 Hedef kilondasın (${pg.targetWeightKg} kg)`;
      }
    }
  }

  return {
    bmr, tdee, kcal, protein, carbs, fat, waterMl,
    deltaKcal, method, goalLabel, etaText,
    kg, hasRealWeight, pregnant: preg.active, pregInfo: preg
  };
}


export function syncNutritionTargetsFromBodyIfAuto(latestOverride = null, force = false) {
  const pg = getProfileGoal();
  if (!force && !pg.autoUpdateOnWeight) return null;
  const latest = latestOverride || getLatestWeightRecord();
  if (!latest || !latest.kg) return null;
  const plan = calcProfileNutritionPlan(latest, pg);
  if (!plan) return null;
  const cur = state.spor?.nutrition?.targets || {};
  const changed = cur.kcal !== plan.kcal || cur.protein !== plan.protein || cur.carbs !== plan.carbs || cur.fat !== plan.fat || cur.waterMl !== plan.waterMl;
  if (changed) {
    state.spor.nutrition.targets = {
      ...cur,
      kcal: plan.kcal,
      protein: plan.protein,
      carbs: plan.carbs,
      fat: plan.fat,
      waterMl: plan.waterMl
    };
  }
  return { plan, changed };
}


const PREG_MICRO_GROUPS = [
  { id: "folat", icon: "🥬", label: "Folat", kw: ["ispanak", "ıspanak", "brokoli", "mercimek", "avokado", "marul", "roka", "semizotu", "kuskonmaz", "kuşkonmaz", "nohut", "fasulye", "yesil", "yeşil", "salata", "portakal"] },
  { id: "demir", icon: "🥩", label: "Demir", kw: ["et", "kofte", "köfte", "kiyma", "kıyma", "dana", "kuzu", "mercimek", "nohut", "fasulye", "ispanak", "ıspanak", "yumurta", "pekmez", "kabak cekirdegi", "kabak çekirdeği", "tavuk", "hindi"] },
  { id: "kalsiyum", icon: "🥛", label: "Kalsiyum", kw: ["sut", "süt", "yogurt", "yoğurt", "kefir", "peynir", "lor", "ayran", "badem", "tahin", "cacik", "cacık"] },
  { id: "omega3", icon: "🐟", label: "Omega-3", kw: ["somon", "balik", "balık", "ceviz", "chia", "keten", "levrek", "cupra", "çupra", "hamsi", "uskumru", "sardalya"] }
];

function getPregMicroCoverage(meals) {
  const joined = (meals || []).map(m => String(m.name || "").toLowerCase()).join(" ");
  return PREG_MICRO_GROUPS.map(g => ({
    ...g,
    hit: g.kw.some(k => joined.includes(k))
  }));
}

function getWeeklyAvgKcal() {
  const daysObj = state.spor?.nutrition?.days || {};
  const now = new Date();
  let sum = 0, cnt = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const meals = daysObj[iso]?.meals || [];
    if (meals.length) {
      sum += meals.reduce((acc, m) => acc + (Number(m.kcal) || 0), 0);
      cnt++;
    }
  }
  return cnt ? { avg: Math.round(sum / cnt), days: cnt } : null;
}

export function copyYesterdayMeals() {
  const d = new Date(`${nutritionDate}T12:00:00`);
  d.setDate(d.getDate() - 1);
  const yIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const yMeals = state.spor?.nutrition?.days?.[yIso]?.meals || [];
  if (!yMeals.length) {
    showToast("Dün kayıtlı öğün bulunamadı.", { type: "info" });
    return;
  }
  const { day } = getDayNutrition(nutritionDate);
  yMeals.forEach(m => {
    day.meals.push({ ...m, id: Date.now() + Math.floor(Math.random() * 10000) });
  });
  saveLocal();
  pushPersonalToCloud();
  showToast(`📋 Dünkü ${yMeals.length} öğün bugüne kopyalandı!`, { type: "success" });
  onAfterNutritionChange();
}

let nutritionDate = todayISO();
let pendingMealImageBase64 = null;
let pendingMealImageMime = "image/jpeg";
let mealDraftText = "";
let mealAiBusy = false;
let mealAiStatusHtml = "";
let diversityAiBusy = false;
let diversityAiText = "";

const FOOD_GROUPS = [
  { id: "balik", icon: "🐟", label: "Balık & Deniz", kw: ["balik", "balık", "somon", "levrek", "cupra", "çupra", "hamsi", "ton", "karides", "uskumru", "palamut", "istavrit", "kalamar"] },
  { id: "baklagil", icon: "🫘", label: "Baklagil", kw: ["mercimek", "nohut", "fasulye", "barbunya", "borulce", "börülce", "humus", "falafel", "bakla"] },
  { id: "sebze", icon: "🥬", label: "Yeşil Sebze", kw: ["salata", "brokoli", "ispanak", "ıspanak", "kabak", "roka", "semizotu", "pirasa", "pırasa", "karnabahar", "enginar", "bamya", "sebze", "marul", "avokado"] },
  { id: "kumes", icon: "🍗", label: "Kümes", kw: ["tavuk", "hindi", "gogus", "göğüs", "pilic", "piliç"] },
  { id: "et", icon: "🥩", label: "Kırmızı Et", kw: ["kofte", "köfte", "bonfile", "biftek", "kiyma", "kıyma", "dana", "kuzu", "kavurma", "antrikot", "steak", "burger", "et "] },
  { id: "yumurta", icon: "🥚", label: "Yumurta & Süt", kw: ["yumurta", "omlet", "menemen", "yogurt", "yoğurt", "kefir", "peynir", "lor", "sut", "süt"] },
  { id: "tahil", icon: "🌾", label: "Tam Tahıl", kw: ["yulaf", "bulgur", "kinoa", "karabugday", "karabuğday", "tam bugday", "tam buğday", "cavdar", "çavdar"] }
];

function analyzeFoodDiversity14d() {
  const daysObj = state.spor?.nutrition?.days || {};
  const now = new Date();
  const groupCounts = {};
  FOOD_GROUPS.forEach(g => { groupCounts[g.id] = 0; });
  const mealFreq7d = {};
  let totalMeals = 0;

  for (let i = 0; i < 14; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const meals = daysObj[iso]?.meals || [];
    meals.forEach(m => {
      const name = String(m.name || "").trim();
      if (!name) return;
      totalMeals++;
      const low = name.toLowerCase();
      FOOD_GROUPS.forEach(g => {
        if (g.kw.some(k => low.includes(k))) groupCounts[g.id]++;
      });
      if (i < 7) {
        const key = low.replace(/\d+\s*(g|gr|ml|adet)/g, "").trim().slice(0, 28);
        if (key.length >= 4) mealFreq7d[key] = (mealFreq7d[key] || 0) + 1;
      }
    });
  }

  const covered = FOOD_GROUPS.filter(g => groupCounts[g.id] > 0);
  const missing = FOOD_GROUPS.filter(g => groupCounts[g.id] === 0);
  const repeated = Object.entries(mealFreq7d).filter(([, c]) => c >= 3).sort((a, b) => b[1] - a[1]);
  const score = totalMeals ? Math.round((covered.length / FOOD_GROUPS.length) * 100) : 0;
  return { totalMeals, groupCounts, covered, missing, repeated, score };
}

export async function suggestDiversityMeals() {
  if (diversityAiBusy) return;
  const stats = analyzeFoodDiversity14d();
  const missingLabels = stats.missing.map(g => g.label);
  const { totals } = getDayNutrition(todayISO());
  const remKcal = Math.max(0, (state.spor?.nutrition?.targets?.kcal || 2200) - (totals?.kcal || 0));
  const remProt = Math.max(0, (state.spor?.nutrition?.targets?.protein || 150) - (totals?.protein || 0));

  diversityAiBusy = true;
  diversityAiText = "⏳ Eksik besin gruplarına göre öneriler hazırlanıyor...";
  onAfterNutritionChange();

  const fallback = () => {
    const picks = [];
    if (stats.missing.some(g => g.id === "balik")) picks.push("🐟 Fırında Somon / Ton Balıklı Roka Salatası (~480 kcal, 38g P)");
    if (stats.missing.some(g => g.id === "baklagil")) picks.push("🫘 Zeytinyağlı Nohut / Mercimek Köftesi + Yoğurt (~420 kcal, 22g P)");
    if (stats.missing.some(g => g.id === "sebze")) picks.push("🥬 Fırın Brokoli & Kabak + Izgara Protein (~390 kcal, 35g P)");
    if (!picks.length) picks.push("🥗 Çeşitliliğin harika! Kalan makrona göre yüksek proteinli bir akşam kasesi seçebilirsin.");
    return picks.slice(0, 2).join("\n");
  };

  try {
    if (!state.config?.geminiKey) {
      diversityAiText = fallback();
      return;
    }
    const prompt = `Türkçe, kısa ve iştah açıcı 2 akşam yemeği öner (en fazla 6 satır).
Son 14 günde hiç yenmeyen/eksik besin grupları: ${missingLabels.join(", ") || "Hepsi dengeli"}.
Son 7 günde çok tekrarlananlar (bunları önerme): ${stats.repeated.map(r => r[0]).join(", ") || "Yok"}.
Bugün kalan tahmini makro bütçesi: ~${remKcal} kcal, ~${remProt}g protein.
${getPregnancyInfo().active ? `ÖNEMLİ: Kullanıcı ${getPregnancyInfo().weeks}. haftada hamile. Gebeliğe uygun (iyi pişmiş protein, düşük cıvalı balık/somon, folat, demir ve kalsiyum zengin) öğünler öner; çiğ balık, az pişmiş et ve pastörize edilmemiş peynir önerme.` : ""}
Her öneride yemek adı + tahmini kcal/protein + 1 cümle pratik ipucu ver.`;
    const res = await callGemini([{ text: prompt }], false);
    diversityAiText = (typeof res === "string" && res.trim()) ? res.trim() : fallback();
  } catch {
    diversityAiText = fallback();
  } finally {
    diversityAiBusy = false;
    onAfterNutritionChange();
  }
}
let onAfterNutritionChange = () => {};

export function isBeslenmeAiBusy() {
  return mealAiBusy;
}

export function setMealDraftText(val) {
  mealDraftText = val || "";
}

export function registerBeslenmeHook(cb) {
  onAfterNutritionChange = cb;
}

export function setNutritionDateToday() {
  nutritionDate = todayISO();
}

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
  onAfterNutritionChange();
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
  showToast("+25g Protein eklendi", { type: "success" });
  onAfterNutritionChange();
}

function normalizeTurkishNumbers(text) {
  const words = {
    "yarım": "0.5", "yarim": "0.5", "bir": "1", "iki": "2", "üç": "3", "uc": "3",
    "dört": "4", "dort": "4", "beş": "5", "bes": "5", "altı": "6", "alti": "6",
    "yedi": "7", "sekiz": "8", "dokuz": "9", "on": "10"
  };
  return (" " + text.toLowerCase() + " ")
    .replace(/(^|[\s,.;:])(yarım|yarim|bir|iki|üç|uc|dört|dort|beş|bes|altı|alti|yedi|sekiz|dokuz|on)(?=[\s,.;:]|$)/g, (_, pre, w) => pre + (words[w] || w))
    .trim();
}

function estimateMealLocally(text) {
  const lower = normalizeTurkishNumbers(text);
  const dict = [
    { k: ["paçanga böre", "pacanga bore", "paçanga", "pacanga"], unit: 1, perCount: true, kcal: 240, p: 9, c: 22, f: 13 },
    { k: ["sigara böre", "sigara bore"], unit: 1, perCount: true, kcal: 95, p: 3.5, c: 9, f: 5 },
    { k: ["su böre", "su bore", "kol böre", "kol bore", "tepsi böre", "börek", "borek"], unit: 1, perCount: true, kcal: 280, p: 9, c: 30, f: 14 },
    { k: ["poğaça", "pogaca"], unit: 1, perCount: true, kcal: 245, p: 6, c: 28, f: 12 },
    { k: ["açma", "acma"], unit: 1, perCount: true, kcal: 310, p: 7, c: 38, f: 14 },
    { k: ["simit"], unit: 1, perCount: true, kcal: 275, p: 9, c: 52, f: 3.5 },
    { k: ["gözleme", "gozleme"], unit: 1, perCount: true, kcal: 360, p: 13, c: 44, f: 14 },
    { k: ["lahmacun"], unit: 1, perCount: true, kcal: 260, p: 12, c: 34, f: 8 },
    { k: ["pide"], unit: 1, perCount: true, kcal: 560, p: 24, c: 64, f: 22 },
    { k: ["pizza"], unit: 1, perCount: true, kcal: 285, p: 12, c: 34, f: 11 },
    { k: ["hamburger", "burger"], unit: 1, perCount: true, kcal: 520, p: 26, c: 44, f: 26 },
    { k: ["iskender"], unit: 1, perCount: true, kcal: 780, p: 42, c: 55, f: 42 },
    { k: ["döner", "doner", "dürüm", "durum"], unit: 1, perCount: true, kcal: 480, p: 28, c: 46, f: 19 },
    { k: ["kebap", "adana", "urfa"], unit: 1, perCount: true, kcal: 540, p: 34, c: 28, f: 32 },
    { k: ["mantı", "manti"], unit: 1, perCount: true, kcal: 440, p: 18, c: 56, f: 15 },
    { k: ["menemen"], unit: 1, perCount: true, kcal: 260, p: 13, c: 12, f: 18 },
    { k: ["omlet"], unit: 1, perCount: true, kcal: 240, p: 16, c: 3, f: 18 },
    { k: ["patates kızart", "patates kizart", "cips"], unit: 150, kcal: 420, p: 5, c: 52, f: 21 },
    { k: ["patates"], unit: 150, kcal: 130, p: 3, c: 30, f: 0.2 },
    { k: ["tavuk göğ", "tavuk gog", "tavuk"], unit: 150, kcal: 245, p: 46, c: 0, f: 5 },
    { k: ["köfte", "kofte", "dana", "biftek", "bonfile", "antrikot", "kuşbaşı", "kusbasi", "kıyma", "kiyma", "kırmızı et", "kirmizi et"], unit: 150, kcal: 330, p: 36, c: 4, f: 18 },
    { k: ["sucuk", "pastırma", "pastirma", "sosis"], unit: 50, kcal: 180, p: 11, c: 1, f: 15 },
    { k: ["somon", "balık", "balik", "levrek", "çupra"], unit: 150, kcal: 290, p: 32, c: 0, f: 17 },
    { k: ["ton bal"], unit: 100, kcal: 130, p: 26, c: 0, f: 2 },
    { k: ["yumurta"], unit: 1, perCount: true, kcal: 78, p: 6.5, c: 0.6, f: 5.5 },
    { k: ["pilav", "pirinç", "pirinc"], unit: 150, kcal: 220, p: 4, c: 44, f: 3 },
    { k: ["bulgur"], unit: 150, kcal: 190, p: 6, c: 36, f: 2 },
    { k: ["makarna"], unit: 150, kcal: 240, p: 8, c: 46, f: 2 },
    { k: ["kuru fasulye", "nohut", "mercimek yeme"], unit: 200, kcal: 240, p: 13, c: 36, f: 5 },
    { k: ["yulaf"], unit: 50, kcal: 190, p: 7, c: 33, f: 3.5 },
    { k: ["tost"], unit: 1, perCount: true, kcal: 310, p: 14, c: 34, f: 13 },
    { k: ["ekmek", "ekşi maya", "eksi maya"], unit: 1, perCount: true, kcal: 85, p: 3, c: 16, f: 1 },
    { k: ["protein toz", "whey", "ölçek", "olcek"], unit: 1, perCount: true, kcal: 120, p: 24, c: 3, f: 1.5 },
    { k: ["muz"], unit: 1, perCount: true, kcal: 105, p: 1.3, c: 27, f: 0.4 },
    { k: ["elma", "portakal", "armut", "mandalina"], unit: 1, perCount: true, kcal: 80, p: 0.5, c: 21, f: 0.2 },
    { k: ["avokado"], unit: 1, perCount: true, kcal: 240, p: 3, c: 12, f: 22 },
    { k: ["yoğurt", "yogurt", "cacık", "cacik", "ayran"], unit: 150, kcal: 100, p: 6, c: 8, f: 4.5 },
    { k: ["americano", "filtre kahve", "espresso", "türk kahve", "turk kahve"], unit: 1, perCount: true, kcal: 15, p: 0.5, c: 2, f: 0 },
    { k: ["cappuccino", "flat white", "cortado"], unit: 1, perCount: true, kcal: 110, p: 6, c: 9, f: 5.5 },
    { k: ["mocha", "frappuccino", "white mocha"], unit: 1, perCount: true, kcal: 320, p: 9, c: 46, f: 11 },
    { k: ["çay", "cay", "bitki çayı", "yeşil çay"], unit: 1, perCount: true, kcal: 2, p: 0, c: 0.5, f: 0 },
    { k: ["süt", "sut", "latte"], unit: 200, kcal: 120, p: 6.5, c: 10, f: 6 },
    { k: ["peynir", "lor", "kaşar", "kasar"], unit: 50, kcal: 130, p: 11, c: 1, f: 9 },
    { k: ["zeytin"], unit: 1, perCount: true, kcal: 7, p: 0.1, c: 0.3, f: 0.7 },
    { k: ["bal", "reçel", "recel", "pekmez", "nutella"], unit: 20, kcal: 70, p: 0.2, c: 16, f: 0.5 },
    { k: ["tereyağ", "tereyag"], unit: 15, kcal: 108, p: 0.1, c: 0, f: 12 },
    { k: ["fıstık ez", "fistik ez", "badem", "ceviz", "fındık", "findik"], unit: 25, kcal: 155, p: 6, c: 5, f: 13 },
    { k: ["baklava"], unit: 1, perCount: true, kcal: 165, p: 2.5, c: 20, f: 8.5 },
    { k: ["sütlaç", "sutlac", "kazandibi", "profiterol", "kek", "pasta"], unit: 1, perCount: true, kcal: 310, p: 6, c: 48, f: 10 },
    { k: ["çikolata", "cikolata"], unit: 30, kcal: 165, p: 2, c: 17, f: 10 },
    { k: ["salata", "sebze"], unit: 150, kcal: 65, p: 2, c: 8, f: 3 },
    { k: ["çorba", "corba", "mercimek"], unit: 200, kcal: 140, p: 7, c: 20, f: 3.5 }
  ];

  let remaining = lower;
  let kcal = 0, p = 0, c = 0, f = 0, hits = 0;
  dict.forEach(item => {
    const matchedKw = item.k.find(kw => remaining.includes(kw));
    if (matchedKw) {
      let mult = 1;
      for (const kw of item.k) {
        const gMatch = remaining.match(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(?:g|gr|gram|ml)\\s*(?:\\S+\\s*){0,2}${kw}`));
        const nMatch = remaining.match(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(?:adet|tane|dilim|porsiyon|ölçek|olcek|kase|bardak|kaşık|kasik|tabak)?\\s*(?:\\S+\\s*){0,1}${kw}`));
        if (gMatch && !item.perCount) { mult = parseFloat(gMatch[1].replace(",", ".")) / item.unit; break; }
        else if (nMatch) {
          const val = parseFloat(nMatch[1].replace(",", "."));
          if (item.perCount || val <= 20) { mult = Math.min(25, val); break; }
        }
      }
      kcal += item.kcal * mult;
      p += item.p * mult;
      c += item.c * mult;
      f += item.f * mult;
      hits++;
      remaining = remaining.replace(matchedKw, " ");
    }
  });
  if (!hits) return null;
  return { name: text, kcal: Math.round(kcal), protein: Math.round(p), carbs: Math.round(c), fat: Math.round(f), note: "Yerel sözlük tahmini (✏️ ile düzenleyebilirsin)" };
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
      onAfterNutritionChange();
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

export function clearMealPhoto() {
  pendingMealImageBase64 = null;
  const inp = document.getElementById("mealPhotoInput");
  if (inp) inp.value = "";
  const cam = document.getElementById("mealPhotoCameraInput");
  if (cam) cam.value = "";
  onAfterNutritionChange();
}

export async function analyzeAndAddMeal() {
  if (mealAiBusy) {
    showToast("⏳ AI zaten hesaplıyor, tamamlanınca otomatik eklenecek...");
    return;
  }
  const input = document.getElementById("mealTextInput");
  const text = (input ? input.value : mealDraftText || "").trim();
  const imgB64 = pendingMealImageBase64;
  const imgMime = pendingMealImageMime;
  const targetDate = nutritionDate;
  if (!text && !imgB64) {
    showToast("Ne yediğini yaz veya fotoğraf ekle", { type: "error" });
    return;
  }

  mealDraftText = text;
  mealAiBusy = true;
  mealAiStatusHtml = `<div class="muted" style="margin-top:6px;color:#c4b5fd;">⏳ AI makroları hesaplıyor... (ekranda başka yere geçsen de arka planda eklenir)</div>`;
  onAfterNutritionChange();

  try {
    let result = null;
    let aiError = "";
    if (state.config.geminiKey) {
      try {
        const prompt = `Aşağıdaki öğünün (metin ve/veya fotoğraf) TOPLAM kalori, protein, karbonhidrat ve yağ değerlerini Türkiye porsiyonlarına göre gerçekçi hesapla.
ÖNEMLİ: Adet, dilim, gram veya porsiyon sayısını MUTLAKA çarp (örneğin "5 tane paçanga böreği" tek adet değil, 5 adedin toplam kalorisi ~1100-1300 kcal olmalıdır).
SADECE şu JSON formatında yanıt ver:
{"name":"Kısa temiz öğün adı (Türkçe)","kcal":450,"protein":35,"carbs":40,"fat":14,"note":"Kısa porsiyon hesabı (örn. 5 adet × ~240 kcal)"}
Öğün açıklaması: ${text || "Fotoğraftaki öğünü analiz et."}`;
        const parts = [{ text: prompt }];
        if (imgB64) {
          parts.push({ inlineData: { mimeType: imgMime, data: imgB64 } });
        }
        const raw = await callGemini(parts, true, { preferLite: true, fast: true, maxOutputTokens: 280 });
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
        aiError = e.message || "Bağlantı hatası";
        console.warn("AI nutrition fallback:", e);
      }
    }

    if (!result) {
      if (text) {
        const localEst = estimateMealLocally(text);
        if (localEst) {
          result = {
            ...localEst,
            note: aiError ? `Yerel tahmin (Gemini: ${aiError})` : localEst.note,
            source: "local"
          };
        } else {
          mealAiStatusHtml = `<div class="muted" style="color:#fcd34d;margin-top:6px;">⚠️ "${escapeHtml(text)}" tanınamadı${aiError ? ` (Gemini: ${escapeHtml(aiError)})` : " (Gemini anahtarı yok)"}. Manuel kutudan girebilirsin.</div>`;
          mealAiBusy = false;
          onAfterNutritionChange();
          const manBox = document.getElementById("manualMealBox");
          if (manBox) manBox.classList.remove("hidden");
          const manName = document.getElementById("manMealName");
          if (manName) manName.value = text;
          showToast("Yemek tanınamadı, manuel giriş açıldı.", { type: "error", duration: 3500 });
          return;
        }
      } else {
        mealAiStatusHtml = `<div class="muted" style="color:#fda4af;margin-top:6px;">Fotoğraf analizi için geçerli bir Gemini API anahtarı gerekli.</div>`;
        mealAiBusy = false;
        onAfterNutritionChange();
        showToast("Fotoğraf analizi için Gemini API anahtarı gerekli.", { type: "error" });
        return;
      }
    }

    const { day } = getDayNutrition(targetDate);
    day.meals.unshift({ id: Date.now(), ...result, time: new Date().toTimeString().slice(0, 5) });
    mealDraftText = "";
    pendingMealImageBase64 = null;
    mealAiStatusHtml = "";
    mealAiBusy = false;
    saveLocal();
    pushPersonalToCloud();
    showToast(`✅ ${result.name} eklendi (${result.kcal} kcal, ${result.protein}g P)`, { type: "success", duration: 3800 });
    onAfterNutritionChange();
  } finally {
    if (mealAiBusy) {
      mealAiBusy = false;
      onAfterNutritionChange();
    }
  }
}

export function addManualMeal() {
  const name = document.getElementById("manMealName").value.trim();
  const kcal = Math.round(Number(document.getElementById("manMealKcal").value) || 0);
  const protein = Math.round(Number(document.getElementById("manMealProt").value) || 0);
  const carbs = Math.round(Number(document.getElementById("manMealCarb").value) || 0);
  const fat = Math.round(Number(document.getElementById("manMealFat").value) || 0);
  if (!name || (!kcal && !protein)) return;
  ["manMealName", "manMealKcal", "manMealProt", "manMealCarb", "manMealFat"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  const { day } = getDayNutrition(nutritionDate);
  day.meals.unshift({ id: Date.now(), name, kcal, protein, carbs, fat, time: new Date().toTimeString().slice(0, 5), source: "manual" });
  saveLocal();
  pushPersonalToCloud();
  showToast("Manuel öğün kaydedildi", { type: "success" });
  onAfterNutritionChange();
}

export function editMeal(id) {
  const { day } = getDayNutrition(nutritionDate);
  const m = (day.meals || []).find(x => x.id === id);
  if (!m) return;
  const newName = prompt("Öğün adı:", m.name || "");
  if (newName === null) return;
  const newKcal = prompt("Kalori (kcal):", String(m.kcal || 0));
  if (newKcal === null) return;
  const newP = prompt("Protein (g):", String(m.protein || 0));
  if (newP === null) return;
  const newC = prompt("Karbonhidrat (g):", String(m.carbs || 0));
  if (newC === null) return;
  const newF = prompt("Yağ (g):", String(m.fat || 0));
  if (newF === null) return;
  m.name = newName.trim() || m.name;
  m.kcal = Math.max(0, Math.round(Number(newKcal) || 0));
  m.protein = Math.max(0, Math.round(Number(newP) || 0));
  m.carbs = Math.max(0, Math.round(Number(newC) || 0));
  m.fat = Math.max(0, Math.round(Number(newF) || 0));
  saveLocal();
  pushPersonalToCloud();
  showToast("Öğün güncellendi.", { type: "success" });
  onAfterNutritionChange();
}

export function deleteMeal(id) {
  const { day } = getDayNutrition(nutritionDate);
  const removed = (day.meals || []).find(m => m.id === id);
  day.meals = (day.meals || []).filter(m => m.id !== id);
  saveLocal();
  pushPersonalToCloud();
  if (removed) {
    showToast(`"${removed.name}" silindi`, {
      undoLabel: "Geri Al",
      onUndo: () => {
        day.meals.unshift(removed);
        saveLocal();
        pushPersonalToCloud();
        onAfterNutritionChange();
      }
    });
  }
  onAfterNutritionChange();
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
    showToast("Favori öğünlere eklendi ⭐", { type: "success" });
    onAfterNutritionChange();
  } else {
    showToast("Bu öğün zaten favorilerinde kayıtlı");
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
  showToast(`"${fav.name}" eklendi`, { type: "success" });
  onAfterNutritionChange();
}

export function removeFavoriteMeal(favId) {
  state.spor.nutrition.favorites = state.spor.nutrition.favorites.filter(f => f.id !== favId);
  saveLocal();
  pushPersonalToCloud();
  onAfterNutritionChange();
}

export function changeNutritionDate(val) {
  nutritionDate = val || todayISO();
  onAfterNutritionChange();
}

export function toggleManualMealBox() {
  const el = document.getElementById("manualMealBox");
  if (el) el.classList.toggle("hidden");
}

export function renderBeslenmeHtml() {
  const autoSync = syncNutritionTargetsFromBodyIfAuto();
  if (autoSync?.changed) saveLocal();
  const { day, totals } = getDayNutrition(nutritionDate);
  const t = state.spor.nutrition.targets;
  const pct = (v, g) => Math.min(100, Math.round((v / (g || 1)) * 100));
  const favs = state.spor.nutrition.favorites || [];
  const pg = getProfileGoal();
  const preg = getPregnancyInfo(pg);
  const latestW = getLatestWeightRecord();
  const remKcal = Math.round((t.kcal || 0) - (totals.kcal || 0));
  const profileLabel = (state.config?.profile || "alperen") === "zeynep" ? "Zeynep" : "Alperen";
  const goalBadge = preg.active
    ? `<span class="badge" style="background:rgba(244,63,94,0.18);color:#fda4af;border:1px solid rgba(244,63,94,0.35);">${preg.label}</span>`
    : (pg.targetWeightKg
        ? `<span class="badge" style="background:rgba(16,185,129,0.15);color:#6ee7b7;border:1px solid rgba(16,185,129,0.3);">🎯 Hedef: ${pg.targetWeightKg} kg${latestW?.kg ? ` (Şu an ${latestW.kg})` : ""}</span>`
        : `<button class="btn btn-xs btn-ghost" style="padding:3px 8px;font-size:11px;" onclick="openTargetsModal()">🎯 Hedef Kilo & Kalori Ayarla</button>`);

  return `
    <div class="card">
      <div class="row" style="margin-bottom:8px;">
        <div style="font-weight:700;">🥗 Günlük Özet <span class="muted" style="font-weight:500;font-size:12px;">• ${profileLabel}</span></div>
        <div style="display:flex;gap:6px;align-items:center;">
          <input type="date" value="${nutritionDate}" style="width:auto;margin:0;padding:5px 8px;font-size:12px;" onchange="changeNutritionDate(this.value)" />
          <button class="btn btn-xs btn-ghost" onclick="openTargetsModal('body')">⚙️</button>
        </div>
      </div>
      <div class="row" style="margin-bottom:10px;gap:6px;flex-wrap:wrap;">
        ${goalBadge}
        <span class="muted" style="font-size:11.5px;margin-left:auto;">${remKcal >= 0 ? `Kalan: <b>${remKcal} kcal</b>` : `<span style="color:#fda4af;">+${Math.abs(remKcal)} kcal fazla</span>`}</span>
      </div>
      ${pg.autoUpdateOnWeight && latestW?.kg ? `<div class="muted" style="font-size:10.5px;margin-bottom:8px;">⚖️ Mi Scale 2 (${latestW.kg} kg${latestW.fatPct != null ? ` • %${latestW.fatPct} yağ` : ""}) verisine göre otomatik hesaplandı</div>` : ""}
      <div class="grid-4">
        <div class="macro-box">
          <div class="macro-lbl">Kalori</div>
          <div class="macro-val">${totals.kcal}</div>
          <div class="muted" style="font-size:10px;">/ ${t.kcal}</div>
          <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct(totals.kcal, t.kcal)}%;background:${preg.active ? "#10b981" : (totals.kcal > t.kcal * 1.08 ? "#f43f5e" : "#3b82f6")};"></div></div>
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

      ${(() => {
        const wk = getWeeklyAvgKcal();
        const micros = preg.active ? getPregMicroCoverage(day.meals) : [];
        return `
          ${preg.active ? `
            <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.06);">
              <div class="row" style="margin-bottom:6px;">
                <span style="font-size:11.5px;font-weight:700;color:#fda4af;">🤰 Günlük Gebelik Mikro-Besinleri</span>
                <button class="btn btn-xs btn-ghost" style="font-size:10.5px;padding:2px 7px;" onclick="openApp('gebelik')">Gebelik Kartı →</button>
              </div>
              <div class="chip-row" style="margin-bottom:0;gap:5px;">
                ${micros.map(m => `<span class="badge ${m.hit ? "green" : ""}" style="font-size:10.5px;${m.hit ? "" : "opacity:0.6;"}">${m.hit ? "✅" : "○"} ${m.icon} ${m.label}</span>`).join("")}
              </div>
            </div>` : ""}
          <div class="row" style="margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.06);gap:6px;flex-wrap:wrap;">
            ${wk ? `<span class="muted" style="font-size:11px;">📊 7 Gün Ort: <b>${wk.avg}</b> / ${t.kcal} kcal</span>` : `<span class="muted" style="font-size:11px;">📊 Haftalık ortalama öğün girdikçe oluşur</span>`}
            <div style="display:flex;gap:5px;margin-left:auto;">
              <button class="btn btn-xs btn-ghost" onclick="copyYesterdayMeals()">📋 Dünü Kopyala</button>
              <button class="btn btn-xs btn-purple" onclick="suggestDiversityMeals()">✨ Ne Yesem?</button>
            </div>
          </div>`;
      })()}
    </div>

    <div class="card">
      <div class="row" style="margin-bottom:8px;">
        <div style="font-weight:700;">✨ AI Kalori & Makro Hesapla</div>
        <button class="btn btn-xs btn-ghost" onclick="quickAddProteinShake()">+25g Shake</button>
      </div>
      <textarea id="mealTextInput" rows="2" placeholder="Ne yediğini yaz veya dikte et (örn. 150g ızgara tavuk, 1 kase pilav, cacık)..." oninput="setMealDraftText(this.value)">${escapeHtml(mealDraftText)}</textarea>
      <div id="mealPhotoPreview">${pendingMealImageBase64 ? `<div class="row" style="margin-bottom:8px;background:rgba(16,185,129,0.12);padding:6px 10px;border-radius:10px;"><span style="font-size:12px;">📸 Fotoğraf hazır (AI analizine eklenecek)</span><button class="btn btn-xs btn-ghost" onclick="clearMealPhoto()">Kaldır</button></div>` : ""}</div>
      <div class="row" style="gap:6px;flex-wrap:wrap;">
        <button class="btn btn-sm btn-cyan" onclick="openBarcodeScanner()" ${mealAiBusy ? "disabled" : ""}>📷 Barkod Tara</button>
        <label class="btn btn-sm btn-ghost" style="cursor:pointer;" title="Kamerayla Çek">
          📸 Kamera
          <input id="mealPhotoCameraInput" type="file" accept="image/*" capture="environment" style="display:none;" onchange="handleMealPhotoSelect(event)" ${mealAiBusy ? "disabled" : ""} />
        </label>
        <label class="btn btn-sm btn-ghost" style="cursor:pointer;" title="Galeriden Seç">
          🖼️ Galeri
          <input id="mealPhotoInput" type="file" accept="image/*" style="display:none;" onchange="handleMealPhotoSelect(event)" ${mealAiBusy ? "disabled" : ""} />
        </label>
        <button class="btn btn-sm btn-purple" style="flex:1;" onclick="analyzeAndAddMeal()" ${mealAiBusy ? "disabled" : ""}>${mealAiBusy ? "⏳ Hesaplanıyor..." : "✨ Hesapla & Ekle"}</button>
      </div>
      <div id="mealAiStatus">${mealAiStatusHtml}</div>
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
            <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editMeal(${m.id})">✏️</button>
            <button class="btn btn-xs btn-ghost" title="Favorilere Ekle" onclick="saveMealAsFavorite(${m.id})">⭐</button>
            <button class="btn btn-xs btn-ghost" onclick="deleteMeal(${m.id})">✕</button>
          </div>
        </div>`).join("") : `<div class="muted">Bu tarih için henüz öğün eklenmedi.</div>`}
    </div>

    ${(() => {
      const div = analyzeFoodDiversity14d();
      if (div.totalMeals < 2) return "";
      const scoreColor = div.score >= 70 ? "#6ee7b7" : (div.score >= 45 ? "#fcd34d" : "#fda4af");
      return `
        <div class="card" style="border-color:rgba(16,185,129,0.3);background:rgba(16,185,129,0.06);">
          <div class="row" style="margin-bottom:6px;">
            <div style="font-weight:700;font-size:13.5px;">🍲 14 Günlük Yemek Çeşitliliği</div>
            <span class="badge" style="color:${scoreColor};font-weight:800;">${div.score}/100</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">
            ${FOOD_GROUPS.map(g => {
              const cnt = div.groupCounts[g.id] || 0;
              return `<span class="badge ${cnt > 0 ? "green" : ""}" style="font-size:10.5px;opacity:${cnt > 0 ? "1" : "0.48"};">${g.icon} ${g.label}${cnt > 0 ? ` (${cnt})` : " • 0"}</span>`;
            }).join("")}
          </div>
          ${div.missing.length ? `<div style="font-size:12px;color:#fde68a;margin-bottom:6px;">⚠️ Son 14 gündür hiç yemediğin: <b>${div.missing.map(g => g.label).join(", ")}</b></div>` : `<div style="font-size:12px;color:#6ee7b7;margin-bottom:6px;">🎉 Tüm temel besin gruplarında harika denge!</div>`}
          ${div.repeated.length ? `<div class="muted" style="font-size:11.5px;margin-bottom:8px;">🔁 Sık tekrarlanan: ${div.repeated.slice(0, 2).map(([k, c]) => `${escapeHtml(k)} (${c}x)`).join(", ")}</div>` : ""}
          <button class="btn btn-xs btn-cyan" style="width:100%;" ${diversityAiBusy ? "disabled" : ""} onclick="suggestDiversityMeals()">
            ${diversityAiBusy ? "⏳ Öneriler hazırlanıyor..." : "✨ Eksikleri Tamamlayan 2 Yemek Öner"}
          </button>
          ${diversityAiText ? `<div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.05);font-size:12px;line-height:1.45;white-space:pre-wrap;">${escapeHtml(diversityAiText)}</div>` : ""}
        </div>`;
    })()}`;
}


// ================= CAMERA BARCODE SCANNER (OPEN FOOD FACTS + AI LABEL FALLBACK) =================
let barcodeScannerInstance = null;
let barcodeLibPromise = null;
let currentBarcodeProduct = null;

function loadHtml5QrcodeLib() {
  if (window.Html5Qrcode) return Promise.resolve();
  if (barcodeLibPromise) return barcodeLibPromise;
  barcodeLibPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { barcodeLibPromise = null; reject(new Error("Barkod kütüphanesi yüklenemedi.")); };
    document.head.appendChild(s);
  });
  return barcodeLibPromise;
}

async function stopBarcodeCamera() {
  if (!barcodeScannerInstance) return;
  try {
    if (barcodeScannerInstance.isScanning) await barcodeScannerInstance.stop();
  } catch {}
  try { barcodeScannerInstance.clear(); } catch {}
  barcodeScannerInstance = null;
}

export async function openBarcodeScanner() {
  currentBarcodeProduct = null;
  const modal = document.getElementById("barcodeModal");
  const statusEl = document.getElementById("barcodeStatus");
  const resultEl = document.getElementById("barcodeResultBox");
  const manualInp = document.getElementById("barcodeManualInput");
  if (!modal) return;
  if (manualInp) manualInp.value = "";
  if (resultEl) resultEl.innerHTML = "";
  if (statusEl) statusEl.textContent = "📷 Kamera hazırlanıyor...";
  modal.classList.remove("hidden");
  await startBarcodeCamera();
}

export async function startBarcodeCamera() {
  const statusEl = document.getElementById("barcodeStatus");
  const readerEl = document.getElementById("barcodeReader");
  if (!readerEl) return;
  await stopBarcodeCamera();
  try {
    await loadHtml5QrcodeLib();
    const formats = window.Html5QrcodeSupportedFormats ? [
      window.Html5QrcodeSupportedFormats.EAN_13,
      window.Html5QrcodeSupportedFormats.EAN_8,
      window.Html5QrcodeSupportedFormats.UPC_A,
      window.Html5QrcodeSupportedFormats.UPC_E,
      window.Html5QrcodeSupportedFormats.CODE_128
    ] : undefined;
    barcodeScannerInstance = new window.Html5Qrcode("barcodeReader", formats ? { formatsToSupport: formats, verbose: false } : false);
    await barcodeScannerInstance.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 250, height: 120 }, aspectRatio: 1.5 },
      async (decodedText) => {
        const clean = String(decodedText || "").replace(/\D/g, "");
        if (!clean) return;
        if (navigator.vibrate) navigator.vibrate(80);
        await stopBarcodeCamera();
        const manualInp = document.getElementById("barcodeManualInput");
        if (manualInp) manualInp.value = clean;
        lookupBarcode(clean);
      },
      () => {}
    );
    if (statusEl) statusEl.textContent = "Barkodu çerçevenin içine tut — otomatik okunur.";
  } catch (e) {
    if (statusEl) {
      statusEl.innerHTML = `Kamera açılamadı (${escapeHtml(e.message || "izin gerekli")}). Barkod numarasını aşağıya yazabilir veya etiket fotoğrafı çekebilirsin.`;
    }
  }
}

export async function closeBarcodeScanner() {
  await stopBarcodeCamera();
  document.getElementById("barcodeModal")?.classList.add("hidden");
}

function parseServingGrams(servingStr) {
  if (!servingStr) return 100;
  const m = String(servingStr).match(/(\d+(?:[.,]\d+)?)\s*(g|gr|ml)/i);
  if (!m) return 100;
  const v = parseFloat(m[1].replace(",", "."));
  return (v > 0 && v <= 2000) ? Math.round(v) : 100;
}

export async function lookupBarcode(codeArg) {
  const manualInp = document.getElementById("barcodeManualInput");
  const code = String(codeArg || (manualInp ? manualInp.value : "") || "").replace(/\D/g, "");
  const statusEl = document.getElementById("barcodeStatus");
  const resultEl = document.getElementById("barcodeResultBox");
  if (code.length < 6) {
    showToast("Geçerli bir barkod numarası girin (en az 6 hane).", { type: "error" });
    return;
  }
  await stopBarcodeCamera();
  if (statusEl) statusEl.textContent = `🔍 ${code} aranıyor (Open Food Facts)...`;
  if (resultEl) resultEl.innerHTML = `<div class="muted" style="text-align:center;padding:12px;">Ürün besin değerleri getiriliyor...</div>`;

  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_tr,brands,serving_size,image_small_url,nutriments`);
    const data = await res.json();
    const p = data && data.status === 1 ? data.product : null;
    const nutr = p && p.nutriments ? p.nutriments : null;
    const kcal100 = nutr ? (Number(nutr["energy-kcal_100g"]) || (Number(nutr["energy-kj_100g"]) ? Math.round(Number(nutr["energy-kj_100g"]) / 4.184) : 0)) : 0;
    const prot100 = nutr ? (Number(nutr.proteins_100g) || 0) : 0;
    const carb100 = nutr ? (Number(nutr.carbohydrates_100g) || 0) : 0;
    const fat100 = nutr ? (Number(nutr.fat_100g) || 0) : 0;

    if (!p || (!kcal100 && !prot100 && !carb100 && !fat100)) {
      currentBarcodeProduct = null;
      if (statusEl) statusEl.textContent = `Barkod (${code}) veritabanında bulunamadı.`;
      if (resultEl) {
        resultEl.innerHTML = `
          <div class="section-box" style="margin-top:8px;border-color:rgba(245,158,11,0.45);">
            <div style="font-weight:700;font-size:14px;margin-bottom:4px;">🤔 Ürün Open Food Facts'te yok</div>
            <div class="muted" style="margin-bottom:10px;">Paketin arkasındaki Besin Değerleri tablosunun fotoğrafını çek, Gemini AI anında okusun!</div>
            <label class="btn btn-sm btn-purple" style="width:100%;cursor:pointer;margin-bottom:6px;">
              📸 / 🖼️ Besin Değerleri Tablosu Seç veya Çek (AI)
              <input type="file" accept="image/*" style="display:none;" onchange="handleNutritionLabelPhoto(event)" />
            </label>
            <button class="btn btn-xs btn-ghost" style="width:100%;" onclick="startBarcodeCamera()">🔄 Tekrar Barkod Tara</button>
          </div>`;
      }
      return;
    }

    const name = (p.product_name_tr || p.product_name || "Barkodlu Ürün").trim();
    const brand = (p.brands || "").split(",")[0].trim();
    const displayName = brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name;
    const defaultGrams = parseServingGrams(p.serving_size);

    currentBarcodeProduct = {
      code,
      name: displayName,
      img: p.image_small_url || "",
      servingSize: p.serving_size || "",
      per100: {
        kcal: Math.round(kcal100),
        protein: Math.round(prot100 * 10) / 10,
        carbs: Math.round(carb100 * 10) / 10,
        fat: Math.round(fat100 * 10) / 10
      },
      grams: defaultGrams
    };
    if (statusEl) statusEl.textContent = "✅ Ürün bulundu! Gramajı ayarlayıp ekleyebilirsin.";
    renderBarcodeProductCard();
  } catch (e) {
    if (statusEl) statusEl.textContent = "Bağlantı hatası: " + (e.message || "kontrol edin");
    if (resultEl) resultEl.innerHTML = `<button class="btn btn-sm btn-ghost" style="width:100%;" onclick="startBarcodeCamera()">🔄 Tekrar Dene</button>`;
  }
}

function renderBarcodeProductCard() {
  const resultEl = document.getElementById("barcodeResultBox");
  if (!resultEl || !currentBarcodeProduct) return;
  const p = currentBarcodeProduct;
  const g = p.grams || 100;
  const mult = g / 100;
  const kcal = Math.round(p.per100.kcal * mult);
  const prot = Math.round(p.per100.protein * mult * 10) / 10;
  const carb = Math.round(p.per100.carbs * mult * 10) / 10;
  const fat = Math.round(p.per100.fat * mult * 10) / 10;

  resultEl.innerHTML = `
    <div class="section-box" style="margin-top:8px;border-color:rgba(16,185,129,0.45);">
      <div style="display:flex;gap:10px;align-items:center;margin-bottom:10px;">
        ${p.img ? `<img src="${escapeHtml(p.img)}" alt="" style="width:48px;height:48px;border-radius:8px;object-fit:cover;background:#fff;" />` : `<div style="width:48px;height:48px;border-radius:8px;background:rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:center;font-size:22px;">📦</div>`}
        <div style="flex:1;min-width:0;">
          <div style="font-weight:700;font-size:14px;word-break:break-word;">${escapeHtml(p.name)}</div>
          <div class="muted" style="font-size:11px;">100g: ${p.per100.kcal} kcal • P:${p.per100.protein}g • K:${p.per100.carbs}g • Y:${p.per100.fat}g</div>
        </div>
      </div>

      <div class="row" style="margin-bottom:8px;">
        <span style="font-size:12px;font-weight:600;">Miktar (g / ml):</span>
        <input id="barcodeGramsInput" type="number" inputmode="decimal" value="${g}" style="width:96px;margin:0;text-align:center;font-weight:700;" oninput="updateBarcodeGrams(this.value)" />
      </div>
      <div class="chip-row" style="margin-bottom:10px;">
        ${[30, 50, 100, 150, 200].map(v => `<div class="chip ${g === v ? 'active' : ''}" onclick="setBarcodeGramsPreset(${v})">${v}g</div>`).join("")}
      </div>

      <div id="barcodeLiveMacros" class="grid-4" style="margin-bottom:10px;">
        <div class="macro-box"><div class="macro-lbl">Kalori</div><div class="macro-val">${kcal}</div></div>
        <div class="macro-box"><div class="macro-lbl">Protein</div><div class="macro-val" style="color:#6ee7b7;">${prot}g</div></div>
        <div class="macro-box"><div class="macro-lbl">Karb</div><div class="macro-val" style="color:#fcd34d;">${carb}g</div></div>
        <div class="macro-box"><div class="macro-lbl">Yağ</div><div class="macro-val" style="color:#fda4af;">${fat}g</div></div>
      </div>

      <div class="row" style="gap:6px;">
        <button class="btn btn-sm btn-green" style="flex:1;" onclick="confirmBarcodeMeal(false)">✅ Öğüne Ekle</button>
        <button class="btn btn-sm btn-ghost" title="Öğüne ekle ve favoriye kaydet" onclick="confirmBarcodeMeal(true)">⭐ + Favori</button>
      </div>
      <button class="btn btn-xs btn-ghost" style="width:100%;margin-top:6px;" onclick="startBarcodeCamera()">📷 Başka Barkod Tara</button>
    </div>`;
}

export function setBarcodeGramsPreset(val) {
  if (!currentBarcodeProduct) return;
  currentBarcodeProduct.grams = Math.max(1, Number(val) || 100);
  renderBarcodeProductCard();
}

export function updateBarcodeGrams(val) {
  if (!currentBarcodeProduct) return;
  const g = Math.max(0, parseFloat(val) || 0);
  currentBarcodeProduct.grams = g;
  const mult = g / 100;
  const p = currentBarcodeProduct.per100;
  const box = document.getElementById("barcodeLiveMacros");
  if (box) {
    box.innerHTML = `
      <div class="macro-box"><div class="macro-lbl">Kalori</div><div class="macro-val">${Math.round(p.kcal * mult)}</div></div>
      <div class="macro-box"><div class="macro-lbl">Protein</div><div class="macro-val" style="color:#6ee7b7;">${Math.round(p.protein * mult * 10) / 10}g</div></div>
      <div class="macro-box"><div class="macro-lbl">Karb</div><div class="macro-val" style="color:#fcd34d;">${Math.round(p.carbs * mult * 10) / 10}g</div></div>
      <div class="macro-box"><div class="macro-lbl">Yağ</div><div class="macro-val" style="color:#fda4af;">${Math.round(p.fat * mult * 10) / 10}g</div></div>`;
  }
}

export function confirmBarcodeMeal(alsoFav = false) {
  if (!currentBarcodeProduct) return;
  const g = Math.max(1, Number(currentBarcodeProduct.grams) || 100);
  const mult = g / 100;
  const p = currentBarcodeProduct.per100;
  const kcal = Math.round(p.kcal * mult);
  const protein = Math.round(p.protein * mult);
  const carbs = Math.round(p.carbs * mult);
  const fat = Math.round(p.fat * mult);
  const mealName = `${currentBarcodeProduct.name} (${g}g)`;

  const { day } = getDayNutrition(nutritionDate);
  day.meals.unshift({
    id: Date.now(),
    name: mealName,
    kcal, protein, carbs, fat,
    note: `Barkod: ${currentBarcodeProduct.code}`,
    time: new Date().toTimeString().slice(0, 5),
    source: "barcode"
  });
  if (alsoFav) {
    const favs = state.spor.nutrition.favorites;
    if (!favs.some(f => f.name.toLowerCase() === mealName.toLowerCase())) {
      favs.unshift({ id: Date.now() + 1, name: mealName, kcal, protein, carbs, fat });
    }
  }
  saveLocal();
  pushPersonalToCloud();
  showToast(alsoFav ? `✅ "${mealName}" eklendi & favorilere kaydedildi!` : `✅ "${mealName}" eklendi!`, { type: "success" });
  closeBarcodeScanner();
  onAfterNutritionChange();
}

export function handleNutritionLabelPhoto(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  const statusEl = document.getElementById("barcodeStatus");
  const resultEl = document.getElementById("barcodeResultBox");
  if (statusEl) statusEl.textContent = "✨ Besin değerleri tablosu Gemini AI ile okunuyor...";
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = async () => {
      const maxDim = 1024;
      let w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
        else { w = Math.round(w * maxDim / h); h = maxDim; }
      }
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      const b64 = c.toDataURL("image/jpeg", 0.82).split(",")[1];
      try {
        const prompt = `Bu fotoğraftaki ambalajın Besin Değerleri tablosunu (100g veya 100ml bazında) oku.
SADECE şu JSON nesnesini döndür, başka hiçbir metin ekleme:
{"name":"Ürün adı (bilinmiyorsa Paketli Ürün)","kcal100":250,"protein100":12,"carbs100":30,"fat100":8,"servingGrams":100}`;
        const raw = await callGemini([
          { text: prompt },
          { inlineData: { mimeType: "image/jpeg", data: b64 } }
        ], true);
        const obj = extractJsonObject(raw);
        if (!obj || typeof obj.kcal100 !== "number") throw new Error("Tablo okunamadı");
        currentBarcodeProduct = {
          code: "AI-Etiket",
          name: String(obj.name || "Paketli Ürün").trim(),
          img: "",
          servingSize: `${obj.servingGrams || 100}g`,
          per100: {
            kcal: Math.round(Number(obj.kcal100) || 0),
            protein: Math.round((Number(obj.protein100) || 0) * 10) / 10,
            carbs: Math.round((Number(obj.carbs100) || 0) * 10) / 10,
            fat: Math.round((Number(obj.fat100) || 0) * 10) / 10
          },
          grams: Math.max(1, Number(obj.servingGrams) || 100)
        };
        if (statusEl) statusEl.textContent = "✅ Etiket AI ile okundu! Gramajı kontrol edip ekle.";
        renderBarcodeProductCard();
      } catch (err) {
        if (statusEl) statusEl.textContent = "❌ Etiket okunamadı: " + (err.message || "Gemini API anahtarını kontrol et.");
        if (resultEl) resultEl.innerHTML = `<button class="btn btn-sm btn-ghost" style="width:100%;" onclick="startBarcodeCamera()">🔄 Tekrar Dene</button>`;
      }
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
  event.target.value = "";
}
