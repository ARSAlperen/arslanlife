import { state, saveLocal, todayISO, escapeHtml, profileDisplayName } from "./state.js?v=8.10.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.10.0";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=8.10.0";
import { preserveInputsDuring, showToast } from "./ui.js?v=8.10.0";
import { logOlay } from "./olaylar.js?v=8.10.0";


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

  const actMult = preg.active
    ? (pg.activityLevel === "light" ? 1.28 : (pg.activityLevel === "active" ? 1.42 : 1.32))
    : (pg.activityLevel === "light" ? 1.375 : (pg.activityLevel === "active" ? 1.62 : 1.48));
  const tdee = Math.round(bmr * actMult);

  let kcal, protein, carbs, fat, waterMl, deltaKcal, goalLabel, etaText = "";

  if (preg.active) {
    // Pregnancy-safe & composition-aware calculation: never a calorie deficit,
    // realistic prenatal activity multiplier, moderate trimester addition when energy reserves are high,
    // >=175g & <=240g balanced carbs (blood-sugar friendly), ~95-110g LBM-based protein
    const highReserve = (Number(latest?.fatPct) >= 35) || (kg >= 82);
    deltaKcal = highReserve
      ? (preg.trimester === 3 ? 180 : (preg.trimester === 2 ? 110 : 0))
      : preg.extraKcal;
    kcal = Math.max(1850, Math.round((tdee + deltaKcal) / 10) * 10);
    const pregLbm = latest?.lbmKg || (latest?.fatPct ? kg * (1 - latest.fatPct / 100) : null);
    protein = pregLbm ? Math.max(95, Math.round(pregLbm * 1.9)) : Math.max(88, Math.round(kg * 1.25));
    fat = Math.round((kcal * 0.30) / 9);
    const rawCarbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
    carbs = Math.max(175, Math.min(240, rawCarbs));
    if (rawCarbs > 240) {
      // Shift surplus cleanly into healthy fats & protein instead of spiking carbs
      const extraKcal = (rawCarbs - 240) * 4;
      protein += Math.round((extraKcal * 0.35) / 4);
      fat += Math.round((extraKcal * 0.65) / 9);
    }
    waterMl = Math.min(3000, Math.max(2500, Math.round((kg * 32) / 100) * 100));
    goalLabel = `🤰 ${preg.weeks}. Hafta • ${preg.trimester}. Trimester${deltaKcal ? ` (+${deltaKcal} kcal)` : ""}`;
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

export function clearDiversityAiText() {
  diversityAiText = "";
  onAfterNutritionChange();
}

export async function suggestDiversityMeals() {
  if (diversityAiBusy) {
    showToast("⏳ Öneriler zaten hazırlanıyor...", { duration: 1800 });
    return;
  }
  const stats = analyzeFoodDiversity14d();
  const missingLabels = stats.missing.map(g => g.label);
  const { totals } = getDayNutrition(todayISO());
  const remKcal = Math.max(0, (state.spor?.nutrition?.targets?.kcal || 2200) - (totals?.kcal || 0));
  const remProt = Math.max(0, (state.spor?.nutrition?.targets?.protein || 150) - (totals?.protein || 0));

  diversityAiBusy = true;
  diversityAiText = "⏳ Eksik besin gruplarına ve kalan makrona göre 2 yemek önerisi hazırlanıyor...";
  showToast("✨ AI yemek önerileri hazırlanıyor...", { duration: 2200 });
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
    const preg = getPregnancyInfo();
    const prompt = `Türkçe, kısa ve iştah açıcı 2 öğün öner (en fazla 6 satır, düz metin, markdown yıldız kullanma).
Son 14 günde hiç yenmeyen/eksik besin grupları: ${missingLabels.join(", ") || "Hepsi dengeli"}.
Son 7 günde çok tekrarlananlar (bunları önerme): ${stats.repeated.map(r => r[0]).join(", ") || "Yok"}.
Bugün kalan tahmini makro bütçesi: ~${remKcal} kcal, ~${remProt}g protein.
${preg.active ? `ÖNEMLİ: Kullanıcı ${preg.weeks}. haftada hamile. Gebeliğe uygun (iyi pişmiş protein, düşük cıvalı balık/somon, folat, demir ve kalsiyum zengin) öğünler öner; çiğ balık, az pişmiş et ve pastörize edilmemiş peynir önerme.` : ""}
Her öneride yemek adı + tahmini kcal/protein + 1 cümle pratik ipucu ver.`;
    const res = await callGemini([{ text: prompt }], false, { preferLite: true, fast: true, maxOutputTokens: 320 });
    diversityAiText = (typeof res === "string" && res.trim()) ? res.trim() : fallback();
  } catch {
    diversityAiText = fallback();
  } finally {
    diversityAiBusy = false;
    onAfterNutritionChange();
  }
}
let onAfterNutritionChange = () => {};

// ================= AI BESLENME KOÇU (OTOMATİK GÜNCEL YORUM & ÖNERİ) =================
const COACH_CACHE_KEY = "arslanlife_nutri_coach_v1";
let coachAiBusy = false;
let coachAutoTimer = null;

function readCoachCache() {
  try { return JSON.parse(localStorage.getItem(COACH_CACHE_KEY) || "{}"); } catch { return {}; }
}
function writeCoachCache(obj) {
  try { localStorage.setItem(COACH_CACHE_KEY, JSON.stringify(obj)); } catch {}
}

function getCoachContextForDate(iso) {
  const { day, totals } = getDayNutrition(iso);
  const meals = day.meals || [];
  const waterMl = day.waterMl || 0;
  const nt = state.spor?.nutrition?.targets || { kcal: 2200, protein: 150, carbs: 220, fat: 70, waterMl: 2500 };
  const profile = (state.config?.profile || "alperen") === "zeynep" ? "zeynep" : "alperen";
  const preg = getPregnancyInfo();
  const isPreg = !!preg.active;
  const pShared = state.shared?.pregnancy || {};
  const todaySyms = Array.isArray(pShared.symptoms?.[iso]?.tags) ? pShared.symptoms[iso].tags : [];
  const todaySupps = Array.isArray(pShared.suppLogs?.[iso]) ? pShared.suppLogs[iso] : [];
  const suppNames = (pShared.supplements || []).filter(s => todaySupps.includes(s.id)).map(s => s.name);

  // Check pregnancy micronutrients covered today
  const allText = meals.map(m => `${m.name || ""} ${m.note || ""}`).join(" ").toLowerCase();
  const microChecks = [
    { key: "Folat", re: /ıspanak|ispanak|brokoli|mercimek|nohut|fasulye|avokado|yeşillik|yesillik|marul|roka|portakal|yumurta/i },
    { key: "Demir", re: /et|köfte|kofte|tavuk|hindi|balık|balik|mercimek|ıspanak|ispanak|pekmez|yumurta|nohut|fasulye/i },
    { key: "Kalsiyum", re: /süt|sut|yoğurt|yogurt|peynir|kefir|ayran|badem|susam|tahin/i },
    { key: "Omega-3", re: /somon|balık|balik|ceviz|chia|keten|hamsi|uskumru|sardalya/i }
  ];
  const missingMicros = microChecks.filter(c => !c.re.test(allText)).map(c => c.key);

  const fp = `${profile}|${iso}|${meals.map(m => `${m.id}:${m.kcal}:${m.protein}`).join(",")}|w:${Math.floor(waterMl / 500)}|sy:${todaySyms.join(",")}|sp:${todaySupps.join(",")}|t:${nt.kcal}:${nt.protein}`;
  return { profile, iso, meals, totals, waterMl, nt, isPreg, preg, todaySyms, suppNames, missingMicros, fp };
}

function buildLocalCoachFallback(ctx) {
  const { totals, nt, waterMl, isPreg, missingMicros } = ctx;
  const remKcal = Math.max(0, (nt.kcal || 2200) - (totals.kcal || 0));
  const remProt = Math.max(0, (nt.protein || 150) - (totals.protein || 0));
  const remWater = Math.max(0, (nt.waterMl || 2500) - waterMl);
  if (isPreg) {
    return {
      summary: `Bugün ${totals.kcal} kcal, ${totals.protein}g protein ve ${(waterMl / 1000).toFixed(1)} L su aldın.`,
      focus: missingMicros.length ? `Bugün öne çıkarabileceğin besinler: ${missingMicros.join(", ")}${remWater >= 500 ? " + biraz daha su" : ""}.` : "Temel gebelik mikro besinlerinde dengeli gidiyorsun!",
      nextMeal: remProt > 20 ? "Fırında iyi pişmiş somon + yoğurt veya mercimek çorbası + cevizli salata." : "1 kase yoğurt + ceviz/meyve veya kefir + avuç içi badem."
    };
  }
  return {
    summary: `Şu ana kadar ${totals.kcal}/${nt.kcal} kcal ve ${totals.protein}/${nt.protein}g protein aldın.`,
    focus: remProt > 25 ? `Protein hedefi için ~${remProt}g açık var${remWater >= 500 ? ` • ${(remWater / 1000).toFixed(1)} L su kaldı` : ""}.` : "Protein ve makro dengen hedefe oldukça yakın.",
    nextMeal: remProt > 25 ? `Izgara tavuk/balık + yoğurt (~${Math.min(remKcal || 500, 550)} kcal, ~40g P).` : "Hafif bir kase yoğurt + yulaf/meyve ile günü dengeli kapatabilirsin."
  };
}

export async function refreshNutritionCoach(force = false) {
  if (coachAiBusy) return;
  const iso = nutritionDate || todayISO();
  const ctx = getCoachContextForDate(iso);
  if (!ctx.meals.length && ctx.waterMl < 250) return;

  const cache = readCoachCache();
  const cacheKey = `${ctx.profile}|${iso}`;
  if (!force && cache[cacheKey] && cache[cacheKey].fp === ctx.fp) return;

  coachAiBusy = true;
  onAfterNutritionChange();

  try {
    if (!state.config?.geminiKey) {
      cache[cacheKey] = { fp: ctx.fp, ...buildLocalCoachFallback(ctx), updatedAt: Date.now() };
      writeCoachCache(cache);
      return;
    }

    const hr = new Date().getHours();
    const timeSlot = hr < 11 ? "Sabah" : (hr < 15 ? "Öğle" : (hr < 20 ? "Akşam" : "Gece / Ara Öğün"));
    const mealList = ctx.meals.map(m => `${m.name} (${m.kcal} kcal, ${m.protein}g P, ${m.carbs}g K, ${m.fat}g Y)`).join("; ") || "Henüz öğün yok";
    const remKcal = (ctx.nt.kcal || 2200) - (ctx.totals.kcal || 0);
    const remProt = (ctx.nt.protein || 150) - (ctx.totals.protein || 0);

    const prompt = ctx.isPreg
      ? `Sen hamile bir anne adayı (Zeynep, ${ctx.preg.weeks}. hafta, ${ctx.preg.trimester}. trimester) için sıcak, destekleyici ve sade Türkçe beslenme koçusun.
ASLA diyet/kalori kısıtlama/zayıflama dili kullanma.
Saat dilimi: ${timeSlot}.
Bugün yenilenler: ${mealList}.
Toplam: ${ctx.totals.kcal} kcal, ${ctx.totals.protein}g protein (hedef >=${ctx.nt.protein}g), ${(ctx.waterMl / 1000).toFixed(1)} L su (hedef >=${(ctx.nt.waterMl / 1000).toFixed(1)} L).
Bugün eksik kalan gebelik mikro besinleri: ${ctx.missingMicros.join(", ") || "Hepsi dengeli"}.
Bugünkü semptomlar: ${ctx.todaySyms.join(", ") || "Belirtilmedi"}.
Bugün alınan takviyeler: ${ctx.suppNames.join(", ") || "Belirtilmedi"}.
Kurallar:
- Semptom varsa (örn. mide yanması, ödem, yorgunluk) önerini buna göre yumuşakça uyarla.
- Demir takviyesi alındıysa süt/yoğurtla araya 1-2 saat koymayı kısaca hatırlatabilirsin.
- Girilenlerde gebelikte dikkat gerektiren bir şey varsa (çiğ/az pişmiş et-balık, pastörize olmayan peynir, yüksek kafein) nazikçe uyar.
- Saat dilimine uygun 2 pratik Türk mutfağı öğün/ara öğün öner.
SADECE şu JSON formatında çok kısa ve net dön:
{"summary":"1-2 cümle sıcak özet","focus":"1 kısa cümle eksik besin/su/semptom odağı","nextMeal":"Saat dilimine uygun 2 pratik öneri (tek satırda)"}`
      : `Sen Alperen için sade, net Türkçe spor ve beslenme koçusun.
Saat dilimi: ${timeSlot}.
Bugün yenilenler: ${mealList}.
Toplam: ${ctx.totals.kcal}/${ctx.nt.kcal} kcal (kalan: ${remKcal} kcal), Protein: ${ctx.totals.protein}/${ctx.nt.protein}g (kalan: ${remProt}g), Karb: ${ctx.totals.carbs}/${ctx.nt.carbs}g, Yağ: ${ctx.totals.fat}/${ctx.nt.fat}g, Su: ${(ctx.waterMl / 1000).toFixed(1)}/${(ctx.nt.waterMl / 1000).toFixed(1)} L.
SADECE şu JSON formatında çok kısa ve net dön:
{"summary":"1-2 cümle günlük değerlendirme","focus":"1 kısa cümle kalan protein/kalori/su odağı","nextMeal":"Saat dilimine ve kalan makroya uygun 2 pratik Türk mutfağı önerisi"}`;

    const raw = await callGemini([{ text: prompt }], true, { preferLite: true, fast: true, maxOutputTokens: 320 });
    const parsed = extractJsonObject(raw);
    if (parsed && (parsed.summary || parsed.nextMeal)) {
      cache[cacheKey] = {
        fp: ctx.fp,
        summary: String(parsed.summary || "").trim(),
        focus: String(parsed.focus || "").trim(),
        nextMeal: String(parsed.nextMeal || "").trim(),
        updatedAt: Date.now()
      };
    } else {
      cache[cacheKey] = { fp: ctx.fp, ...buildLocalCoachFallback(ctx), updatedAt: Date.now() };
    }
    writeCoachCache(cache);
  } catch {
    cache[cacheKey] = { fp: ctx.fp, ...buildLocalCoachFallback(ctx), updatedAt: Date.now() };
    writeCoachCache(cache);
  } finally {
    coachAiBusy = false;
    onAfterNutritionChange();
  }
}

function scheduleNutritionCoachIfStale(iso) {
  if (iso !== todayISO() || coachAiBusy) return;
  const ctx = getCoachContextForDate(iso);
  if (!ctx.meals.length && ctx.waterMl < 250) return;
  const cache = readCoachCache();
  const hit = cache[`${ctx.profile}|${iso}`];
  if (hit && hit.fp === ctx.fp) return;
  clearTimeout(coachAutoTimer);
  coachAutoTimer = setTimeout(() => { refreshNutritionCoach(false); }, 650);
}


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
  mealAiStatusHtml = `<div style="margin-top:8px;padding:9px 11px;border-radius:10px;background:rgba(167,139,250,0.14);border:1px solid rgba(167,139,250,0.35);color:#ddd6fe;font-size:12.5px;font-weight:600;display:flex;align-items:center;gap:8px;"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#a78bfa;box-shadow:0 0 8px #a78bfa;"></span><span>AI kalori ve makroları hesaplıyor... (başka ekrana geçsen de arka planda eklenir)</span></div>`;
  showToast("⏳ AI kalori ve makroları hesaplıyor...", { duration: 2400 });
  onAfterNutritionChange();

  try {
    let result = null;
    let aiError = "";
    if (state.config.geminiKey) {
      try {
        const prompt = `Aşağıdaki öğünün (metin ve/veya fotoğraf) TOPLAM kalori, protein, karbonhidrat ve yağ değerlerini Türkiye porsiyonlarına göre gerçekçi hesapla.
ÖNEMLİ: Adet, dilim, gram veya porsiyon sayısını MUTLAKA çarp (örneğin "5 tane paçanga böreği" tek adet değil, 5 adedin toplam kalorisi ~1100-1300 kcal olmalıdır).
Eğer öğün sayılabilir bir birimle (adet, tane, dilim, porsiyon, bardak, fincan, kase, kaşık, ölçek, parça, paket, köfte, yumurta vb.) ifade ediliyorsa "qty" (sayı) ve "unit" (birim) alanlarını da doldur; değilse null bırak.
SADECE şu JSON formatında yanıt ver:
{"name":"Kısa temiz öğün adı (Türkçe)","kcal":450,"protein":35,"carbs":40,"fat":14,"qty":5,"unit":"adet","note":"Kısa porsiyon hesabı (örn. 5 adet × ~240 kcal)"}
Öğün açıklaması: ${text || "Fotoğraftaki öğünü analiz et."}`;
        const parts = [{ text: prompt }];
        if (imgB64) {
          parts.push({ inlineData: { mimeType: imgMime, data: imgB64 } });
        }
        const raw = await callGemini(parts, true, { preferLite: true, fast: true, maxOutputTokens: 280 });
        const parsed = extractJsonObject(raw);
        const parsedQty = Number(parsed.qty);
        const parsedUnit = (typeof parsed.unit === "string" && parsed.unit.trim()) ? parsed.unit.trim().toLowerCase() : "";
        const kcalVal = Math.round(Number(parsed.kcal) || 0);
        const protVal = Math.round(Number(parsed.protein) || 0);
        const carbVal = Math.round(Number(parsed.carbs) || 0);
        const fatVal = Math.round(Number(parsed.fat) || 0);
        result = {
          name: parsed.name || text || "Fotoğraflı Öğün",
          kcal: kcalVal,
          protein: protVal,
          carbs: carbVal,
          fat: fatVal,
          note: parsed.note || "Gemini AI analizi",
          source: "ai"
        };
        if (parsedQty > 0 && parsedUnit) {
          result.qty = Math.round(parsedQty * 10) / 10;
          result.unit = parsedUnit;
          result.unitBase = {
            kcal: kcalVal / result.qty,
            protein: protVal / result.qty,
            carbs: carbVal / result.qty,
            fat: fatVal / result.qty
          };
        }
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
  logOlay("beslenme", "ogun", name, `${kcal} kcal • ${protein} g protein`);
  showToast("Manuel öğün kaydedildi", { type: "success" });
  onAfterNutritionChange();
}

const MEAL_COUNTABLE_RE = /(?:^|[^\p{L}\d])(\d+(?:[.,]\d+)?)\s*(yemek\s+kaşığı|tatlı\s+kaşığı|çay\s+kaşığı|adet|tane|dilim|porsiyon|bardak|fincan|kase|tabak|kaşık|ölçek|parça|paket|kutu|şişe|top|köfte|yumurta|hurma|ceviz|badem|fındık)(?=$|[^\p{L}])/iu;

function detectMealPortion(m) {
  if (!m) return null;
  let qty = Number(m.qty);
  let unit = typeof m.unit === "string" ? m.unit.trim() : "";
  if (!(qty > 0 && unit)) {
    const sources = [m.note || "", m.name || ""];
    for (const s of sources) {
      const match = String(s).match(MEAL_COUNTABLE_RE);
      if (match) {
        const parsed = parseFloat(match[1].replace(",", "."));
        if (parsed > 0 && parsed <= 200) {
          qty = Math.round(parsed * 10) / 10;
          unit = match[2].toLowerCase().replace(/\s+/g, " ");
          break;
        }
      }
    }
  }
  if (!(qty > 0 && unit)) return null;
  const unitBase = (m.unitBase && Number(m.unitBase.kcal) >= 0)
    ? m.unitBase
    : {
        kcal: (Number(m.kcal) || 0) / qty,
        protein: (Number(m.protein) || 0) / qty,
        carbs: (Number(m.carbs) || 0) / qty,
        fat: (Number(m.fat) || 0) / qty
      };
  return { qty, unit, unitBase };
}

export function adjustMealQty(id, delta) {
  const { day } = getDayNutrition(nutritionDate);
  const m = (day.meals || []).find(x => x.id === id);
  if (!m) return;
  const portion = detectMealPortion(m);
  if (!portion) return;
  const nextQty = Math.round((portion.qty + delta) * 10) / 10;
  if (nextQty < 1) {
    showToast("En az 1 olmalı; silmek için ✕ butonunu kullan");
    return;
  }
  m.unitBase = { ...portion.unitBase };
  m.qty = nextQty;
  m.unit = portion.unit;
  m.kcal = Math.max(0, Math.round(m.unitBase.kcal * nextQty));
  m.protein = Math.max(0, Math.round(m.unitBase.protein * nextQty));
  m.carbs = Math.max(0, Math.round(m.unitBase.carbs * nextQty));
  m.fat = Math.max(0, Math.round(m.unitBase.fat * nextQty));
  const unitKcal = Math.round(m.unitBase.kcal);
  if (m.note && MEAL_COUNTABLE_RE.test(m.note)) {
    m.note = m.note.replace(MEAL_COUNTABLE_RE, (full, numStr, unitStr) => {
      const idx = full.indexOf(numStr);
      return full.slice(0, idx) + String(nextQty) + full.slice(idx + numStr.length);
    });
  } else {
    m.note = `${nextQty} ${m.unit} × ~${unitKcal} kcal`;
  }
  saveLocal();
  pushPersonalToCloud();
  showToast(`${delta > 0 ? "➕" : "➖"} ${m.name}: ${nextQty} ${m.unit} (${m.kcal} kcal)`, { type: "success", duration: 2200 });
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
  if (Number(m.qty) > 0) {
    m.unitBase = {
      kcal: m.kcal / m.qty,
      protein: m.protein / m.qty,
      carbs: m.carbs / m.qty,
      fat: m.fat / m.qty
    };
  }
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
    const portion = detectMealPortion(meal);
    favs.unshift({
      id: Date.now(), name: meal.name, kcal: meal.kcal, protein: meal.protein, carbs: meal.carbs, fat: meal.fat,
      ...(portion ? { qty: portion.qty, unit: portion.unit, unitBase: { ...portion.unitBase } } : {}),
      ...(meal.note ? { note: meal.note } : {})
    });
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
    carbs: fav.carbs, fat: fav.fat, time: new Date().toTimeString().slice(0, 5), source: "fav",
    ...(fav.qty && fav.unit ? { qty: fav.qty, unit: fav.unit, unitBase: fav.unitBase ? { ...fav.unitBase } : undefined } : {}),
    ...(fav.note ? { note: fav.note } : {})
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

// ================= 🥗 DYT. MIA — UZMAN DİYETİSYEN AI (ALPEREN & ZEYNEP) =================
let dytMiaBusy = false;

function ensureMiaChat() {
  if (!state.spor.nutrition) state.spor.nutrition = { targets: {}, days: {}, favorites: [] };
  if (!Array.isArray(state.spor.nutrition.miaChat)) state.spor.nutrition.miaChat = [];
  return state.spor.nutrition.miaChat;
}

export function clearDytMiaChat() {
  state.spor.nutrition.miaChat = [];
  saveLocal();
  pushPersonalToCloud();
  onAfterNutritionChange();
  showToast("🥗 Dyt. Mia sohbeti temizlendi.");
}

export function askDytMiaQuick(idx) {
  const pg = getProfileGoal();
  const preg = getPregnancyInfo(pg);
  const qs = preg.active ? [
    "Bugünkü kalori, protein, su ve eksik mikro-besinlerime bakarak akşamı kan şekerimi zıplatmadan nasıl tamamlayayım? 2 pratik Türk mutfağı seçeneği ver.",
    "Şu an tatlı veya atıştırmalık krizim var; gebelikte kan şekerini dengede tutacak 3 pratik ve lezzetli alternatif öner.",
    "Gebelikte gıda güvenliği (peynirler, bitki çayları, balık/civa, şarküteri, kafein) konusunda en kritik 5 kuralı kısa hatırlat.",
    "Demir, kalsiyum, folat ve Omega-3 takviyelerini / gıdalarını gün içinde hangi sırayla almalıyım ki emilimleri birbirini engellemesin?"
  ] : [
    "Bugünkü kalan kalori ve protein açığıma bak: LBM'mi koruyarak akşamı kapatacak 2 pratik yüksek proteinli öğün öner.",
    "Üst vücut ağırlık antrenmanı öncesi ve sonrası performans + kas koruması için nasıl beslenmeliyim?",
    "Bugün dışarıda/restoranda yemek yiyeceğim; hedefimi bozmadan Türk mutfağında en akıllı 3 sipariş seçeneği nedir?",
    "Tartıda su tutumu / dalgalanma olduğunda tuz, karbonhidrat ve su dengesini nasıl yönetmeliyim?"
  ];
  const q = qs[idx];
  if (q) askDytMia(q);
}

export async function askDytMia(customQuestion = null) {
  if (dytMiaBusy) return;
  const inputEl = document.getElementById("dytMiaInput");
  const q = String(customQuestion !== null ? customQuestion : (inputEl ? inputEl.value : "")).trim();
  if (!q) {
    showToast("Dyt. Mia'ya sormak istediğin soruyu yaz.", { type: "info" });
    return;
  }
  if (!state.config.geminiKey) {
    showToast("Dyt. Mia için Ayarlar'dan Gemini API anahtarı ekle.", { type: "error" });
    return;
  }
  const chat = ensureMiaChat();
  chat.push({ role: "user", text: q, at: Date.now() });
  if (chat.length > 10) state.spor.nutrition.miaChat = chat.slice(-10);
  if (inputEl && customQuestion === null) inputEl.value = "";
  dytMiaBusy = true;
  onAfterNutritionChange();

  try {
    const iso = nutritionDate || todayISO();
    const { day, totals } = getDayNutrition(iso);
    const nt = state.spor.nutrition.targets || {};
    const pg = getProfileGoal();
    const preg = getPregnancyInfo(pg);
    const latest = getLatestWeightRecord();
    const wk = getWeeklyAvgKcal();
    const micros = preg.active ? getPregMicroCoverage(day.meals) : [];
    const missingMicros = micros.filter(m => !m.hit).map(m => m.label);
    const mealsTxt = (day.meals || []).map(m => `${m.name} (${m.kcal} kcal, ${m.protein}g P, ${m.carbs}g K, ${m.fat}g Y)`).join("; ") || "Henüz öğün girilmedi";

    const persona = preg.active
      ? `Sen Dyt. Mia — kanıta dayalı, sıcak ve pratik bir Perinatal / Gebelik Diyetisyenisin.
KURALLAR:
- Asla zayıflama diyeti veya kalori açığı önerme.
- Kan şekeri dengesi (kompleks karb + protein/lif eşleştirmesi), yeterli protein (~95-110g), demir-kalsiyum emilim zamanlaması (demir + C vit beraber, kalsiyum ayrı), gıda güvenliği (pastörize süt/peynir, iyi pişmiş et/yumurta, düşük civalı balık, max 200mg kafein) konularında uzman gibi yanıt ver.
- Gebelik durumu: ${preg.label}.`
      : `Sen Dyt. Mia — kanıta dayalı, sıcak ve pratik bir Spor & Vücut Kompozisyonu Diyetisyenisin.
KURALLAR:
- Yağ yakımı/recomp sırasında LBM (yağsız kas kütlesi) korumasını önceliklendir, yüksek proteinli ve Türk mutfağına uygun sürdürülebilir öneriler ver.
- Hedef: ${pg.goalType || "cut"} (Kilo: ${latest?.kg ?? "?"} kg, Yağ: %${latest?.fatPct ?? "?"}, LBM: ${latest?.lbmKg ?? "?"} kg).`;

    const historyTxt = ensureMiaChat().slice(-6, -1).map(m => `${m.role === "user" ? "Kullanıcı" : "Dyt. Mia"}: ${m.text}`).join("\n");
    const prompt = `${persona}

CANLI KULLANICI VERİLERİ (${iso}):
- Profil: ${profileDisplayName()} (${pg.gender === "female" ? "Kadın" : "Erkek"}, ${pg.heightCm || "?"} cm)
- Güncel Tartı: ${latest ? `${latest.kg} kg${latest.fatPct != null ? `, %${latest.fatPct} yağ` : ""}${latest.lbmKg != null ? `, ${latest.lbmKg} kg LBM` : ""}` : "Kayıt yok"}
- Bugünkü Hedefler: ${nt.kcal} kcal | ${nt.protein}g P | ${nt.carbs}g K | ${nt.fat}g Y | ${((nt.waterMl || 2800) / 1000).toFixed(1)}L Su
- Bugün Alınan: ${totals.kcal} kcal | ${totals.protein}g P | ${totals.carbs}g K | ${totals.fat}g Y | ${(totals.waterMl / 1000).toFixed(2)}L Su
- 7 Gün Ort. Kalori: ${wk ? `${wk.avg} kcal` : "Henüz yok"}
- Bugünkü Öğünler: ${mealsTxt}
${preg.active ? `- Bugün Eksik Mikro-Besinler: ${missingMicros.length ? missingMicros.join(", ") : "Tümü karşılandı ✅"}` : ""}
${historyTxt ? `\nÖNCEKİ SOHBET:\n${historyTxt}` : ""}

SORU: ${q}

Türkçe, net, pratik, madde işaretli ve gereksiz uzatmadan (max 140 kelime) yanıt ver.`;

    const reply = await callGemini([{ text: prompt }], false, { preferLite: false, maxOutputTokens: 480 });
    ensureMiaChat().push({ role: "assistant", text: String(reply || "").trim(), at: Date.now() });
    if (state.spor.nutrition.miaChat.length > 10) {
      state.spor.nutrition.miaChat = state.spor.nutrition.miaChat.slice(-10);
    }
    saveLocal();
    pushPersonalToCloud();
  } catch (err) {
    showToast("Dyt. Mia yanıt veremedi: " + (err?.message || "Hata"), { type: "error" });
  } finally {
    dytMiaBusy = false;
    onAfterNutritionChange();
  }
}

export function renderBeslenme() {
  const box = document.getElementById("beslenme-content");
  if (box) preserveInputsDuring(box, () => { box.innerHTML = renderBeslenmeHtml(); });
}

function renderBeslenmeHtml() {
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
              <button class="btn btn-xs btn-purple" ${diversityAiBusy ? "disabled" : ""} onclick="suggestDiversityMeals()">${diversityAiBusy ? "⏳ Hazırlanıyor..." : "✨ Ne Yesem?"}</button>
            </div>
          </div>
          ${diversityAiText ? `
            <div style="margin-top:8px;padding:9px 10px;border-radius:10px;background:rgba(167,139,250,0.12);border:1px solid rgba(167,139,250,0.32);font-size:12px;line-height:1.45;">
              <div class="row" style="margin-bottom:4px;">
                <span style="font-weight:700;color:#ddd6fe;">✨ Ne Yesem? Önerileri</span>
                <button class="btn btn-xs btn-ghost" style="padding:1px 6px;" onclick="clearDiversityAiText()">✕</button>
              </div>
              <div style="white-space:pre-wrap;">${escapeHtml(diversityAiText)}</div>
            </div>` : ""}`;
      })()}
    </div>

    <div class="card" style="border-color:${preg.active ? "rgba(244,114,182,0.4)" : "rgba(16,185,129,0.38)"};background:${preg.active ? "rgba(244,114,182,0.06)" : "rgba(16,185,129,0.05)"};">
      <div class="row" style="margin-bottom:6px;">
        <div>
          <div style="font-weight:700;font-size:14px;">🥗 Dyt. Mia <span class="badge" style="font-size:10px;background:rgba(16,185,129,0.18);color:#6ee7b7;">${preg.active ? "Gebelik Diyetisyeni" : "Spor Diyetisyeni"}</span></div>
          <div class="muted" style="font-size:10.5px;">${preg.active ? `${preg.weeks}+${preg.days} hf • tartı, öğün ve mikro-besinlerine göre` : "LBM, makro açığı ve antrenmanına göre canlı danışmanlık"}</div>
        </div>
        ${ensureMiaChat().length ? `<button class="btn btn-xs btn-ghost" onclick="clearDytMiaChat()" title="Sohbeti temizle">🗑️</button>` : ""}
      </div>
      <div class="chip-row" style="margin-bottom:8px;gap:5px;">
        ${(preg.active
          ? ["🍽️ Eksikleri Tamamla", "🍫 Tatlı Krizi", "🧀 Gıda Güvenliği", "🩸 Demir & Kalsiyum"]
          : ["🥩 Proteini Kapat", "🏋️ Antrenman Öğünü", "🍽️ Dışarıda Seçim", "💧 Su & Tuz"]
        ).map((lbl, i) => `<button class="btn btn-xs btn-ghost" style="font-size:10.5px;padding:4px 8px;" ${dytMiaBusy ? "disabled" : ""} onclick="askDytMiaQuick(${i})">${lbl}</button>`).join("")}
      </div>
      ${ensureMiaChat().length ? `
        <div style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;margin-bottom:8px;padding-right:2px;">
          ${ensureMiaChat().slice(-6).map(m => `
            <div style="padding:7px 9px;border-radius:10px;font-size:12px;line-height:1.45;white-space:pre-wrap;${m.role === "user"
              ? "background:rgba(59,130,246,0.16);border:1px solid rgba(59,130,246,0.3);align-self:flex-end;max-width:88%;"
              : "background:rgba(15,23,42,0.65);border:1px solid rgba(16,185,129,0.28);align-self:flex-start;max-width:96%;"}">
              ${m.role === "assistant" ? `<b style="color:#6ee7b7;font-size:11px;">🥗 Dyt. Mia</b><br>` : ""}${escapeHtml(m.text)}
            </div>`).join("")}
          ${dytMiaBusy ? `<div class="muted" style="font-size:11.5px;padding:4px;">⏳ Dyt. Mia verilerini inceleyip yazıyor...</div>` : ""}
        </div>` : (dytMiaBusy ? `<div class="muted" style="font-size:11.5px;margin-bottom:8px;">⏳ Dyt. Mia verilerini inceleyip yazıyor...</div>` : "")}
      <div class="row" style="gap:6px;">
        <input id="dytMiaInput" type="text" placeholder="${preg.active ? "Dyt. Mia'ya sor (örn. akşam ne yiyeyim, bu peynir güvenli mi?)" : "Dyt. Mia'ya sor (örn. kalan proteini nasıl kapatayım?)"}" style="margin:0;flex:1;font-size:12px;" onkeydown="if(event.key==='Enter'){event.preventDefault();askDytMia();}" />
        <button class="btn btn-sm btn-green" ${dytMiaBusy ? "disabled" : ""} onclick="askDytMia()">${dytMiaBusy ? "..." : "Sor"}</button>
      </div>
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

    ${(() => {
      const ctx = getCoachContextForDate(nutritionDate);
      scheduleNutritionCoachIfStale(nutritionDate);
      const cache = readCoachCache();
      const c = cache[`${ctx.profile}|${nutritionDate}`];
      const hasData = ctx.meals.length > 0 || ctx.waterMl >= 250;
      const borderCol = ctx.isPreg ? "rgba(244,63,94,0.34)" : "rgba(139,92,246,0.34)";
      const bgCol = ctx.isPreg ? "rgba(244,63,94,0.08)" : "rgba(139,92,246,0.08)";
      return `
        <div class="card" style="padding:12px 14px;border-color:${borderCol};background:${bgCol};">
          <div class="row" style="margin-bottom:6px;">
            <div style="font-weight:700;font-size:13.5px;">${ctx.isPreg ? "🤰 AI Gebelik Beslenme Koçu" : "🤖 AI Beslenme Koçu"}</div>
            ${hasData ? `<button class="btn btn-xs btn-ghost" style="padding:3px 8px;" onclick="refreshNutritionCoach(true)" ${coachAiBusy ? "disabled" : ""} title="Yorumu Yenile">${coachAiBusy ? "⏳" : "🔄"}</button>` : ""}
          </div>
          ${!hasData
            ? `<div class="muted" style="font-size:12px;">Bugünkü ilk öğününü eklediğinde sana özel günlük yorum ve sıradaki öğün önerisi otomatik burada güncellenir.</div>`
            : coachAiBusy && !c
              ? `<div class="muted" style="font-size:12px;">⏳ Bugünkü öğünlerin değerlendiriliyor...</div>`
              : c
                ? `<div style="font-size:12.5px;line-height:1.45;">
                    ${c.summary ? `<div style="margin-bottom:5px;">${escapeHtml(c.summary)}</div>` : ""}
                    ${c.focus ? `<div style="margin-bottom:5px;color:${ctx.isPreg ? "#fda4af" : "#c4b5fd"};font-size:12px;">🎯 ${escapeHtml(c.focus)}</div>` : ""}
                    ${c.nextMeal ? `<div style="padding:7px 9px;border-radius:10px;background:rgba(255,255,255,0.05);font-size:12px;">🍽️ <b>Sıradaki Öneri:</b> ${escapeHtml(c.nextMeal)}</div>` : ""}
                    ${coachAiBusy ? `<div class="muted" style="font-size:10.5px;margin-top:4px;">⏳ Yeni öğüne göre güncelleniyor...</div>` : ""}
                  </div>`
                : `<div class="muted" style="font-size:12px;">⏳ Yorum hazırlanıyor...</div>`}
        </div>`;
    })()}

    <div class="card">
      <div style="font-weight:700;margin-bottom:6px;">Bugünün Öğünleri (${(day.meals || []).length})</div>
      ${(day.meals || []).length ? day.meals.map(m => {
        const portion = detectMealPortion(m);
        return `
        <div class="list-item">
          <div style="flex:1;min-width:0;">
            <div style="font-weight:600;font-size:14px;">${escapeHtml(m.name)} <span class="muted">${m.time || ""}</span></div>
            <div class="muted" style="margin-top:2px;">
              <b>${m.kcal} kcal</b> • P: ${m.protein}g • K: ${m.carbs}g • Y: ${m.fat}g
            </div>
            ${portion ? `
              <div style="display:flex;align-items:center;gap:7px;margin-top:6px;flex-wrap:wrap;">
                <div style="display:inline-flex;align-items:center;gap:2px;background:rgba(167,139,250,0.12);border:1px solid rgba(167,139,250,0.32);border-radius:999px;padding:2px 3px;">
                  <button class="btn btn-xs btn-ghost" style="min-width:26px;height:24px;padding:0;border-radius:999px;font-weight:800;font-size:14px;${portion.qty <= 1 ? "opacity:0.35;" : ""}" title="1 ${escapeHtml(portion.unit)} azalt" onclick="adjustMealQty(${m.id}, -1)" ${portion.qty <= 1 ? "disabled" : ""}>−</button>
                  <span style="font-size:12px;font-weight:700;padding:0 6px;color:#e9d5ff;white-space:nowrap;">${portion.qty} ${escapeHtml(portion.unit)}</span>
                  <button class="btn btn-xs btn-ghost" style="min-width:26px;height:24px;padding:0;border-radius:999px;font-weight:800;font-size:14px;color:#6ee7b7;" title="1 ${escapeHtml(portion.unit)} artır" onclick="adjustMealQty(${m.id}, 1)">+</button>
                </div>
                <span class="muted" style="font-size:11px;">~${Math.round(portion.unitBase.kcal)} kcal/${escapeHtml(portion.unit)}</span>
              </div>
            ` : (m.note ? `<div class="muted" style="font-size:11px;margin-top:2px;">${escapeHtml(m.note)}</div>` : "")}
          </div>
          <div style="display:flex;gap:5px;align-self:flex-start;">
            <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editMeal(${m.id})">✏️</button>
            <button class="btn btn-xs btn-ghost" title="Favorilere Ekle" onclick="saveMealAsFavorite(${m.id})">⭐</button>
            <button class="btn btn-xs btn-ghost" onclick="deleteMeal(${m.id})">✕</button>
          </div>
        </div>`;
      }).join("") : `<div class="muted">Bu tarih için henüz öğün eklenmedi.</div>`}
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


// ================= CAMERA BARCODE SCANNER (SHARED MEMORY + OPEN FOOD FACTS + AI LABEL FALLBACK) =================
let barcodeScannerInstance = null;
let barcodeLibPromise = null;
let currentBarcodeProduct = null;
let lastScannedBarcodeCode = "";
let barcodeTorchOn = false;

function ensureCustomBarcodes() {
  if (!state.shared || typeof state.shared !== "object") state.shared = {};
  if (!state.shared.customBarcodes || typeof state.shared.customBarcodes !== "object") {
    state.shared.customBarcodes = {};
  }
  return state.shared.customBarcodes;
}

function saveToSharedBarcodeCache(prod) {
  if (!prod || !prod.code || !/^\d{6,}$/.test(String(prod.code))) return false;
  const map = ensureCustomBarcodes();
  const code = String(prod.code);
  map[code] = {
    code,
    name: String(prod.name || "Barkodlu Ürün").trim(),
    img: prod.img || "",
    servingSize: prod.servingSize || `${prod.grams || 100}g`,
    per100: {
      kcal: Math.round(Number(prod.per100?.kcal) || 0),
      protein: Math.round((Number(prod.per100?.protein) || 0) * 10) / 10,
      carbs: Math.round((Number(prod.per100?.carbs) || 0) * 10) / 10,
      fat: Math.round((Number(prod.per100?.fat) || 0) * 10) / 10
    },
    grams: Math.max(1, Number(prod.grams) || 100),
    updatedAt: Date.now()
  };
  saveLocal();
  pushSharedToCloud();
  return true;
}

function loadHtml5QrcodeLib() {
  if (window.Html5Qrcode) return Promise.resolve();
  if (barcodeLibPromise) return barcodeLibPromise;
  const urls = [
    "https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js",
    "https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js"
  ];
  barcodeLibPromise = new Promise((resolve, reject) => {
    let idx = 0;
    const tryNext = () => {
      if (idx >= urls.length) {
        barcodeLibPromise = null;
        reject(new Error("Barkod kütüphanesi yüklenemedi (internet bağlantısını kontrol et)."));
        return;
      }
      const s = document.createElement("script");
      s.src = urls[idx++];
      s.async = true;
      s.onload = () => window.Html5Qrcode ? resolve() : tryNext();
      s.onerror = () => tryNext();
      document.head.appendChild(s);
    };
    tryNext();
  });
  return barcodeLibPromise;
}

function updateTorchBtnUI() {
  const btn = document.getElementById("barcodeTorchBtn");
  if (!btn) return;
  btn.textContent = barcodeTorchOn ? "🔦 Flaş Açık" : "🔦 Flaş";
  btn.classList.toggle("btn-amber", barcodeTorchOn);
  btn.classList.toggle("btn-ghost", !barcodeTorchOn);
}

async function stopBarcodeCamera() {
  barcodeTorchOn = false;
  updateTorchBtnUI();
  if (!barcodeScannerInstance) return;
  try {
    if (barcodeScannerInstance.isScanning) await barcodeScannerInstance.stop();
  } catch {}
  try { barcodeScannerInstance.clear(); } catch {}
  barcodeScannerInstance = null;
}

export async function toggleBarcodeTorch() {
  if (!barcodeScannerInstance || !barcodeScannerInstance.isScanning) {
    showToast("Flaş için önce kamera açık olmalı.", { type: "info" });
    return;
  }
  try {
    const caps = barcodeScannerInstance.getRunningTrackCameraCapabilities?.();
    const torchFeature = caps?.torchFeature?.();
    if (!torchFeature || !torchFeature.isSupported()) {
      showToast("Bu tarayıcıda kamera flaşı desteklenmiyor.", { type: "info" });
      return;
    }
    const next = !barcodeTorchOn;
    await torchFeature.apply(next);
    barcodeTorchOn = next;
    updateTorchBtnUI();
  } catch {
    showToast("Flaş açılamadı (Safari kısıtlaması olabilir).", { type: "info" });
  }
}

export async function openBarcodeScanner() {
  currentBarcodeProduct = null;
  lastScannedBarcodeCode = "";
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
  if (statusEl) statusEl.textContent = "📷 Kamera başlatılıyor...";
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Bu tarayıcı canlı kamerayı desteklemiyor");
    }
    await loadHtml5QrcodeLib();
    const formats = window.Html5QrcodeSupportedFormats ? [
      window.Html5QrcodeSupportedFormats.EAN_13,
      window.Html5QrcodeSupportedFormats.EAN_8,
      window.Html5QrcodeSupportedFormats.UPC_A,
      window.Html5QrcodeSupportedFormats.UPC_E,
      window.Html5QrcodeSupportedFormats.CODE_128
    ] : undefined;
    const ctorCfg = {
      ...(formats ? { formatsToSupport: formats } : {}),
      experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      verbose: false
    };
    barcodeScannerInstance = new window.Html5Qrcode("barcodeReader", ctorCfg);
    const scanCfg = {
      fps: 12,
      qrbox: (vw, vh) => ({
        width: Math.max(180, Math.min(300, Math.round(vw * 0.84))),
        height: Math.max(85, Math.min(130, Math.round(vh * 0.42)))
      })
    };
    const onDecoded = async (decodedText) => {
      const clean = String(decodedText || "").replace(/\D/g, "");
      if (clean.length < 6) return;
      if (navigator.vibrate) navigator.vibrate(80);
      await stopBarcodeCamera();
      const manualInp = document.getElementById("barcodeManualInput");
      if (manualInp) manualInp.value = clean;
      lookupBarcode(clean);
    };

    // 1. Tek anahtarlı facingMode (html5-qrcode şartı) — iOS uyumlu
    try {
      await barcodeScannerInstance.start(
        { facingMode: "environment" },
        scanCfg,
        onDecoded,
        () => {}
      );
    } catch (firstErr) {
      // 2. Fallback: cihaz kameralarını listele ve arka kamerayı ID ile aç
      const cams = await window.Html5Qrcode.getCameras().catch(() => []);
      if (!cams || !cams.length) throw firstErr;
      const rear = cams.find(c => /back|rear|environment|arka|wide/i.test(c.label || "")) || cams[cams.length - 1];
      await barcodeScannerInstance.start(
        rear.id,
        { fps: 10 },
        onDecoded,
        () => {}
      );
    }

    // iOS Safari siyah ekran önlemi: video etiketine playsinline zorla
    const vid = readerEl.querySelector("video");
    if (vid) {
      vid.setAttribute("playsinline", "true");
      vid.setAttribute("webkit-playsinline", "true");
      vid.muted = true;
      vid.play?.().catch(() => {});
    }
    if (statusEl) statusEl.textContent = "Barkodu kutunun içine yatay tut — otomatik okunur.";
  } catch (e) {
    const rawMsg = typeof e === "string" ? e : (e?.message || e?.name || "izin gerekli");
    const isPerm = /NotAllowed|Permission|denied|izin/i.test(rawMsg);
    if (statusEl) {
      statusEl.innerHTML = isPerm
        ? `Kamera izni kapalı. iPhone <b>Ayarlar → Safari → Kamera → İzin Ver</b> açıp <b>Tekrar Dene</b>'ye bas, ya da <b>📸 Barkod Çek</b> ile doğrudan fotoğraf çek.`
        : `Kamera açılamadı (${escapeHtml(rawMsg)}). <b>🔄 Tekrar Dene</b> veya <b>📸 Barkod Çek</b> kullanabilirsin.`;
    }
  }
}

export async function scanBarcodeFromPhoto(event) {
  const file = event?.target?.files?.[0];
  if (event?.target) event.target.value = "";
  if (!file) return;
  const statusEl = document.getElementById("barcodeStatus");
  await stopBarcodeCamera();
  if (statusEl) statusEl.textContent = "🔍 Fotoğraftan barkod okunuyor...";

  // 1. Önce cihaz üzerinde html5-qrcode.scanFile ile hızlı oku (0 ₺)
  try {
    await loadHtml5QrcodeLib();
    const tmpScanner = new window.Html5Qrcode("barcodeReader", { verbose: false });
    const decoded = await tmpScanner.scanFile(file, false);
    try { tmpScanner.clear(); } catch {}
    const clean = String(decoded || "").replace(/\D/g, "");
    if (clean.length >= 6) {
      const manualInp = document.getElementById("barcodeManualInput");
      if (manualInp) manualInp.value = clean;
      if (statusEl) statusEl.textContent = `✅ Barkod okundu: ${clean}`;
      lookupBarcode(clean);
      return;
    }
  } catch {}

  // 2. Bulanık / açılı fotoğraflar için Gemini Vision ile barkod rakamlarını oku
  if (state.config.geminiKey) {
    try {
      if (statusEl) statusEl.textContent = "✨ AI barkod rakamlarını okuyor...";
      const { base64, mimeType } = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Dosya okunamadı"));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error("Görsel açılamadı"));
          img.onload = () => {
            const maxDim = 1024;
            let w = img.width, h = img.height;
            if (w > maxDim || h > maxDim) {
              if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
              else { w = Math.round(w * maxDim / h); h = maxDim; }
            }
            const c = document.createElement("canvas");
            c.width = w; c.height = h;
            c.getContext("2d").drawImage(img, 0, 0, w, h);
            resolve({ base64: c.toDataURL("image/jpeg", 0.85).split(",")[1], mimeType: "image/jpeg" });
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
      const raw = await callGemini([
        { text: 'Bu fotoğraftaki ürün barkodunun altındaki rakamları (EAN-13 / EAN-8 / UPC) oku. SADECE JSON döndür: {"barcode":"8690..."} (barkod yoksa {"barcode":""}).' },
        { inlineData: { mimeType, data: base64 } }
      ], true, { preferLite: true, fast: true, maxOutputTokens: 80 });
      const parsed = extractJsonObject(raw);
      const clean = String(parsed?.barcode || "").replace(/\D/g, "");
      if (clean.length >= 6) {
        const manualInp = document.getElementById("barcodeManualInput");
        if (manualInp) manualInp.value = clean;
        if (statusEl) statusEl.textContent = `✅ Barkod okundu: ${clean}`;
        lookupBarcode(clean);
        return;
      }
    } catch {}
  }

  if (statusEl) {
    statusEl.textContent = "⚠️ Fotoğrafta barkod okunamadı. Daha net çekebilir, numarayı yazabilir veya 📸 Etiket Oku (AI) kullanabilirsin.";
  }
}

export async function closeBarcodeScanner() {
  await stopBarcodeCamera();
  document.getElementById("barcodeModal")?.classList.add("hidden");
}

function parseServingGrams(servingStr, servingQty) {
  const q = Number(servingQty);
  if (q > 0 && q <= 2000) return Math.round(q);
  if (!servingStr) return 100;
  const m = String(servingStr).match(/(\d+(?:[.,]\d+)?)\s*(g|gr|ml)/i);
  if (!m) return 100;
  const v = parseFloat(m[1].replace(",", "."));
  return (v > 0 && v <= 2000) ? Math.round(v) : 100;
}

export function extractOffPer100(p) {
  const nutr = p && p.nutriments ? p.nutriments : null;
  if (!nutr) return null;
  const num = (v) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  let kcal100 = num(nutr["energy-kcal_100g"])
    || (num(nutr["energy-kj_100g"]) ? num(nutr["energy-kj_100g"]) / 4.184 : 0)
    || (num(nutr["energy_100g"]) ? (nutr.energy_unit === "kcal" ? num(nutr["energy_100g"]) : num(nutr["energy_100g"]) / 4.184) : 0);
  let prot100 = num(nutr.proteins_100g);
  let carb100 = num(nutr.carbohydrates_100g);
  let fat100 = num(nutr.fat_100g);

  // Fallback: porsiyon bazlı (_serving) girilmiş ürünleri 100g'a normalize et
  if (!kcal100 && !prot100 && !carb100 && !fat100) {
    const srvG = parseServingGrams(p.serving_size, p.serving_quantity);
    const kSrv = num(nutr["energy-kcal_serving"])
      || (num(nutr["energy-kj_serving"]) ? num(nutr["energy-kj_serving"]) / 4.184 : 0)
      || (num(nutr["energy_serving"]) ? (nutr.energy_unit === "kcal" ? num(nutr["energy_serving"]) : num(nutr["energy_serving"]) / 4.184) : 0);
    const pSrv = num(nutr.proteins_serving);
    const cSrv = num(nutr.carbohydrates_serving);
    const fSrv = num(nutr.fat_serving);
    if (kSrv || pSrv || cSrv || fSrv) {
      const factor = 100 / (srvG || 100);
      kcal100 = kSrv * factor;
      prot100 = pSrv * factor;
      carb100 = cSrv * factor;
      fat100 = fSrv * factor;
    }
  }
  if (!kcal100 && !prot100 && !carb100 && !fat100) return null;
  return {
    kcal: Math.round(kcal100),
    protein: Math.round(prot100 * 10) / 10,
    carbs: Math.round(carb100 * 10) / 10,
    fat: Math.round(fat100 * 10) / 10
  };
}

async function fetchOffProduct(code) {
  const fields = "product_name,product_name_tr,brands,serving_size,serving_quantity,image_small_url,nutriments";
  const hosts = ["world.openfoodfacts.org", "tr.openfoodfacts.org"];
  let nameOnlyCandidate = null;
  for (const host of hosts) {
    try {
      const res = await fetch(`https://${host}/api/v2/product/${encodeURIComponent(code)}.json?fields=${fields}`);
      if (!res.ok) continue;
      const data = await res.json();
      const p = data && data.status === 1 ? data.product : null;
      if (!p) continue;
      const per100 = extractOffPer100(p);
      if (per100) return { p, per100 };
      if (!nameOnlyCandidate && (p.product_name_tr || p.product_name)) {
        nameOnlyCandidate = p;
      }
    } catch {}
  }
  return { p: nameOnlyCandidate, per100: null };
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
  lastScannedBarcodeCode = code;
  await stopBarcodeCamera();

  // 1. Önce ARSLAN ortak barkod hafızasında ara (anında, 0 ms)
  const customMap = ensureCustomBarcodes();
  const cached = customMap[code];
  if (cached && cached.per100 && (cached.per100.kcal || cached.per100.protein || cached.per100.carbs || cached.per100.fat)) {
    currentBarcodeProduct = {
      code,
      name: cached.name || "Barkodlu Ürün",
      img: cached.img || "",
      servingSize: cached.servingSize || `${cached.grams || 100}g`,
      per100: { ...cached.per100 },
      grams: cached.grams || 100,
      sourceLabel: "🏠 Ortak Hafıza"
    };
    if (statusEl) statusEl.textContent = "✅ Ortak barkod hafızanızdan anında bulundu!";
    renderBarcodeProductCard();
    return;
  }

  if (statusEl) statusEl.textContent = `🔍 ${code} aranıyor (Open Food Facts)...`;
  if (resultEl) resultEl.innerHTML = `<div class="muted" style="text-align:center;padding:12px;">Ürün besin değerleri getiriliyor...</div>`;

  try {
    const { p, per100 } = await fetchOffProduct(code);

    if (!p || !per100) {
      currentBarcodeProduct = null;
      const foundName = p ? `${(p.brands || "").split(",")[0].trim()} ${(p.product_name_tr || p.product_name || "").trim()}`.trim() : "";
      if (statusEl) {
        statusEl.textContent = foundName
          ? `Ürün adı bulundu (${foundName}) ama besin tablosu boş.`
          : `Barkod (${code}) veritabanında bulunamadı.`;
      }
      if (resultEl) {
        resultEl.innerHTML = `
          <div class="section-box" style="margin-top:8px;border-color:rgba(245,158,11,0.45);">
            <div style="font-weight:700;font-size:14px;margin-bottom:4px;">${foundName ? `🤔 ${escapeHtml(foundName)} (tablo eksik)` : "🤔 Ürün veritabanında yok"}</div>
            <div class="muted" style="margin-bottom:10px;font-size:12px;">Paketin arkasındaki Besin Değerleri tablosunu <b>1 kez</b> çek, Gemini AI okusun ve <b>ortak hafızanıza kaydetsin</b> — bir dahaki okutmada anında gelir!</div>
            <label class="btn btn-sm btn-purple" style="width:100%;cursor:pointer;margin-bottom:6px;">
              📸 / 🖼️ Besin Değerleri Tablosu Çek veya Seç (AI)
              <input type="file" accept="image/*" style="display:none;" onchange="handleNutritionLabelPhoto(event)" />
            </label>
            ${foundName ? `<button class="btn btn-sm btn-cyan" style="width:100%;margin-bottom:6px;" onclick="estimateBarcodeProductWithAI('${escapeHtml(foundName).replace(/'/g, "\\'")}')">✨ AI ile Bu Ürünü Tahmin Et</button>` : ""}
            <button class="btn btn-xs btn-ghost" style="width:100%;" onclick="startBarcodeCamera()">🔄 Tekrar Barkod Tara</button>
          </div>`;
      }
      return;
    }

    const name = (p.product_name_tr || p.product_name || "Barkodlu Ürün").trim();
    const brand = (p.brands || "").split(",")[0].trim();
    const displayName = brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name;
    const defaultGrams = parseServingGrams(p.serving_size, p.serving_quantity);

    currentBarcodeProduct = {
      code,
      name: displayName,
      img: p.image_small_url || "",
      servingSize: p.serving_size || `${defaultGrams}g`,
      per100,
      grams: defaultGrams,
      sourceLabel: "🌐 Open Food Facts"
    };
    if (statusEl) statusEl.textContent = "✅ Ürün bulundu! Gramajı ayarlayıp ekleyebilirsin.";
    renderBarcodeProductCard();
  } catch (e) {
    if (statusEl) statusEl.textContent = "Bağlantı hatası: " + (e.message || "kontrol edin");
    if (resultEl) resultEl.innerHTML = `<button class="btn btn-sm btn-ghost" style="width:100%;" onclick="startBarcodeCamera()">🔄 Tekrar Dene</button>`;
  }
}

export async function estimateBarcodeProductWithAI(productName) {
  const statusEl = document.getElementById("barcodeStatus");
  const resultEl = document.getElementById("barcodeResultBox");
  if (!productName) return;
  if (statusEl) statusEl.textContent = `✨ "${productName}" için 100g besin değerleri tahmin ediliyor...`;
  if (resultEl) resultEl.innerHTML = `<div class="muted" style="text-align:center;padding:12px;">Gemini AI hesaplıyor...</div>`;
  try {
    const prompt = `"${productName}" adlı Türkiye market ürününün tipik 100g/100ml besin değerlerini tahmin et.
SADECE şu JSON nesnesini döndür:
{"name":"${productName}","kcal100":250,"protein100":8,"carbs100":30,"fat100":10,"servingGrams":100}`;
    const raw = await callGemini([{ text: prompt }], true, { preferLite: true, fast: true, maxOutputTokens: 320 });
    const obj = extractJsonObject(raw);
    if (!obj || typeof obj.kcal100 !== "number") throw new Error("Tahmin alınamadı");
    currentBarcodeProduct = {
      code: lastScannedBarcodeCode || "AI-Tahmin",
      name: String(obj.name || productName).trim(),
      img: "",
      servingSize: `${obj.servingGrams || 100}g`,
      per100: {
        kcal: Math.round(Number(obj.kcal100) || 0),
        protein: Math.round((Number(obj.protein100) || 0) * 10) / 10,
        carbs: Math.round((Number(obj.carbs100) || 0) * 10) / 10,
        fat: Math.round((Number(obj.fat100) || 0) * 10) / 10
      },
      grams: Math.max(1, Number(obj.servingGrams) || 100),
      sourceLabel: "✨ AI Tahmini"
    };
    if (lastScannedBarcodeCode) saveToSharedBarcodeCache(currentBarcodeProduct);
    if (statusEl) statusEl.textContent = "✅ AI tahmini hazır ve ortak hafızaya kaydedildi!";
    renderBarcodeProductCard();
  } catch (err) {
    if (statusEl) statusEl.textContent = "❌ Tahmin başarısız: " + (err.message || "");
    if (resultEl) resultEl.innerHTML = `<button class="btn btn-sm btn-ghost" style="width:100%;" onclick="startBarcodeCamera()">🔄 Tekrar Dene</button>`;
  }
}

export function updateBarcodeName(val) {
  if (!currentBarcodeProduct) return;
  currentBarcodeProduct.name = String(val || "").trim() || "Barkodlu Ürün";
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
          <input id="barcodeNameInput" type="text" value="${escapeHtml(p.name)}" oninput="updateBarcodeName(this.value)" style="margin:0 0 4px 0;padding:4px 8px;font-weight:700;font-size:13.5px;width:100%;" />
          <div class="muted" style="font-size:11px;">100g: ${p.per100.kcal} kcal • P:${p.per100.protein}g • K:${p.per100.carbs}g • Y:${p.per100.fat}g${p.sourceLabel ? ` • ${escapeHtml(p.sourceLabel)}` : ""}</div>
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

  // Sayısal barkod varsa ortak hafızaya kaydet/güncelle (bir dahaki sefer 0 ms)
  saveToSharedBarcodeCache(currentBarcodeProduct);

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
  stopBarcodeCamera();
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
        const boundCode = lastScannedBarcodeCode || "AI-Etiket";
        currentBarcodeProduct = {
          code: boundCode,
          name: String(obj.name || "Paketli Ürün").trim(),
          img: "",
          servingSize: `${obj.servingGrams || 100}g`,
          per100: {
            kcal: Math.round(Number(obj.kcal100) || 0),
            protein: Math.round((Number(obj.protein100) || 0) * 10) / 10,
            carbs: Math.round((Number(obj.carbs100) || 0) * 10) / 10,
            fat: Math.round((Number(obj.fat100) || 0) * 10) / 10
          },
          grams: Math.max(1, Number(obj.servingGrams) || 100),
          sourceLabel: lastScannedBarcodeCode ? "🏠 Ortak Hafızaya Kaydedildi" : "✨ AI Etiket"
        };
        const saved = saveToSharedBarcodeCache(currentBarcodeProduct);
        if (statusEl) {
          statusEl.textContent = saved
            ? "✅ Etiket AI ile okundu ve ortak barkod hafızanıza kaydedildi!"
            : "✅ Etiket AI ile okundu! Gramajı kontrol edip ekle.";
        }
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
