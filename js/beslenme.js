import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.90.1";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.90.1";
import { pushPersonalToCloud, pushSharedToCloud, profilHazir } from "./firebase.js?v=9.90.1";
import { preserveInputsDuring, showToast } from "./ui.js?v=9.90.1";
import { logOlay } from "./olaylar.js?v=9.90.1";
import {
  registerMikroHook, mikroKartHtml, mikroOzet, mikroOku, icerikOku, mikroCarp, yerelTahmin, lokmaTahmin, listeTahmin, listeBasvuru, OLCU_ISTEK, ogunDuzeltmeleri, duzeltmeAnahtari, gunMikro, kisiTuru, katla, MIKRO_ISTEK, MIKRO_ORNEK
} from "./mikro.js?v=9.90.1";
import { isStrengthEntry, addDaysISO } from "./antrenor.js?v=9.90.1";
import { isTum } from "./tum-vucut.js?v=9.90.1";
import { tabakHtml } from "./tabak.js?v=9.90.1";
import { mutfakHtml } from "./mutfak.js?v=9.90.1";
import { isirikHtml, ikiTabakHtml, ogunZekaHtml } from "./ogun-zeka.js?v=9.90.1";
import { bzOzetHapHtml, bzDinamikSuHedefi, bzSuBildirimAcik, bzOgunKafeinKontrol, bzOneriGuncelle, bzBarkodKiyasCiz, bzBarkodKiyasBaslat } from "./beslenme-zeka.js?v=9.90.1";


// Eşin hedefi de hesaplanabilsin diye profil ve kayıt dışarıdan verilebilir (js/mutfak.js).
export function getProfileGoal(profil = state.config?.profile || "alperen", kayit = state.spor?.profileGoal) {
  const isZeynep = profil === "zeynep";
  const saved = kayit && typeof kayit === "object" ? kayit : {};
  // Hafif düzen: kilo hedefi, kalori açığı ve antrenman programı yoktur. Zeynep'te varsayılan açıktır.
  const hafif = saved.hafif !== undefined ? !!saved.hafif : isZeynep;
  const goalType = hafif ? "maintain" : (["cut", "maintain", "bulk"].includes(saved.goalType) ? saved.goalType : (isZeynep ? "maintain" : "cut"));
  return {
    gender: saved.gender || (isZeynep ? "female" : "male"),
    heightCm: Number(saved.heightCm) || (isZeynep ? 165 : 178),
    age: Number(saved.age) || 30,
    activityLevel: saved.activityLevel || "moderate",
    targetWeightKg: !hafif && saved.targetWeightKg ? Number(saved.targetWeightKg) : null,
    goalType,
    hafif,
    // Nazik: kilo ekranında toplam hedef yerine sıradaki küçük adım, tek tartı yerine haftalık ortalama görünür.
    nazik: !hafif && Boolean(saved.nazik),
    basKg: Number(saved.basKg) || null,
    kcalAyar: Math.max(-400, Math.min(400, Number(saved.kcalAyar) || 0)),
    kcalAyarTs: Number(saved.kcalAyarTs) || 0,
    gunAyar: saved.gunAyar !== false,
    autoUpdateOnWeight: saved.autoUpdateOnWeight !== undefined ? !!saved.autoUpdateOnWeight : true
  };
}

// Hedefe üçer kiloluk küçük adımlarla gidilir. { kg: sıradaki adım, gecilen: geride kalan adım sayısı, bitti }
const ADIM_KG = 3;
export function sonrakiAdim(pg, kg) {
  const h = Number(pg?.targetWeightKg), bas = Number(pg?.basKg) || Number(kg);
  if (!h || !(kg > 0) || h >= bas) return null;
  if (kg <= h + 0.3) return { kg: h, gecilen: Math.ceil((bas - h) / ADIM_KG), bitti: true };
  let n = 1;
  while (bas - n * ADIM_KG > h && kg <= bas - n * ADIM_KG) n++;
  return { kg: Math.round(Math.max(h, bas - n * ADIM_KG) * 10) / 10, gecilen: n - 1, bitti: false };
}

export function getLatestWeightRecord() {
  const son = (l) => (Array.isArray(l) && l.length ? l[l.length - 1] : null);
  const b = son(state.spor?.bodyLogs), w = son(state.spor?.weights);
  if (b && (!w || String(b.date) >= String(w.date))) return b;
  return w ? { kg: Number(w.kg) || null, date: w.date } : null;
}

// Hedef hesabı tek tartıma değil, son ölçümden geriye 7 günün ortalamasına bakar: su ve tuz oynaması hedefi oynatmasın.
export function getPlanWeightRecord() {
  const son = getLatestWeightRecord();
  const logs = (Array.isArray(state.spor?.bodyLogs) ? state.spor.bodyLogs : []).filter(x => x?.date && Number(x.kg) > 0);
  if (!son || !logs.length) return son;
  const sinir = new Date(`${logs[logs.length - 1].date}T12:00:00`).getTime() - 6.5 * 86400000;
  const grup = logs.filter(x => new Date(`${x.date}T12:00:00`).getTime() >= sinir);
  const ort = (k) => {
    const v = grup.map(x => Number(x[k])).filter(n => n > 0);
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null;
  };
  return { ...son, kg: ort("kg"), fatPct: ort("fatPct"), lbmKg: ort("lbmKg"), bmr: ort("bmr"), gun: grup.length };
}

export function calcProfileNutritionPlan(latestOverride = null, pgOverride = null) {
  const pg = pgOverride || getProfileGoal();
  const kayit = latestOverride || getPlanWeightRecord();
  // Hafif düzende hedef yalnız kiloya dayanır, vücut bileşimi hesaba katılmaz.
  const latest = pg.hafif && kayit ? { ...kayit, bmr: null, lbmKg: null, fatPct: null } : kayit;
  const isFemale = pg.gender === "female";

  const kg = Number(latest?.kg) || (isFemale ? 62 : 80);
  const hasRealWeight = !!(latest?.kg);

  // BMR: prefer Mi Scale 2 BMR or Katch-McArdle (when BIA LBM exists), else Mifflin-St Jeor
  let bmr = 0;
  let method = "Mifflin-St Jeor";
  if (latest?.bmr && Number(latest.bmr) >= 900) {
    bmr = Math.round(Number(latest.bmr));
    method = latest.derivedCount ? "Katch-McArdle (yağ oranından hesap)" : "Mi Scale 2 BIA";
  } else if (latest?.lbmKg && Number(latest.lbmKg) >= 25) {
    bmr = Math.round(370 + 21.6 * Number(latest.lbmKg));
    method = "Katch-McArdle";
  } else {
    const h = Number(pg.heightCm) || (isFemale ? 165 : 178);
    const a = Number(pg.age) || 30;
    bmr = Math.round(10 * kg + 6.25 * h - 5 * a + (isFemale ? -161 : 5));
    const eksik = [!hasRealWeight && "kilo", !pg.heightCm && "boy", !pg.age && "yaş"].filter(Boolean);
    if (eksik.length) method += ` (${eksik.join(", ")} girilmedi, varsayılan)`;
  }

  const actMult = pg.hafif
    ? (pg.activityLevel === "light" ? 1.28 : (pg.activityLevel === "active" ? 1.42 : 1.32))
    : (pg.activityLevel === "light" ? 1.375 : (pg.activityLevel === "active" ? 1.62 : 1.48));
  const tdee = Math.round(bmr * actMult);

  let kcal, protein, carbs, fat, waterMl, deltaKcal, goalLabel, etaText = "";

  if (pg.hafif) {
    // Açık yok, sayı baskısı yok: günlük ihtiyaç kadar, dengeli.
    deltaKcal = 0;
    kcal = Math.max(1800, Math.round(tdee / 10) * 10);
    protein = Math.max(75, Math.round(kg * 1.2));
    fat = Math.round((kcal * 0.30) / 9);
    carbs = Math.max(150, Math.round((kcal - protein * 4 - fat * 9) / 4));
    waterMl = Math.min(2500, Math.max(2000, Math.round((kg * 30) / 100) * 100));
    goalLabel = "🌿 Dengeli";
  } else {
    const g = pg.goalType || "cut";
    deltaKcal = g === "cut" ? -400 : (g === "bulk" ? 250 : 0);
    const floorKcal = isFemale ? 1350 : 1550;
    // kcalAyar: kilo hızına göre onayla yapılan küçük düzeltme (js/kilo.js)
    kcal = Math.max(floorKcal, Math.round((tdee + (pg.nazik ? Math.max(-500, deltaKcal + (pg.kcalAyar || 0)) : deltaKcal + (pg.kcalAyar || 0))) / 10) * 10);
    const lbm = latest?.lbmKg || (latest?.fatPct ? kg * (1 - latest.fatPct / 100) : kg * (isFemale ? 0.74 : 0.82));
    protein = Math.round(lbm * (g === "cut" ? 2.1 : 1.9));
    // Hedefe uzakken bugünkü kiloya göre protein gereksiz yükselir; hedef kilo esas alınır.
    if (pg.nazik && g === "cut" && pg.targetWeightKg && kg > pg.targetWeightKg * 1.1) protein = Math.round(pg.targetWeightKg * 1.75);
    fat = Math.round(kg * 0.8);
    carbs = Math.max(80, Math.round((kcal - protein * 4 - fat * 9) / 4));
    waterMl = Math.max(2200, Math.round((kg * 38) / 100) * 100);
    if (pg.nazik) waterMl = Math.min(2800, waterMl);
    goalLabel = g === "cut" ? "🔥 Kilo Ver (Yağ Yakımı)" : (g === "bulk" ? "💪 Kas Kazanımı" : "⚖️ Koru / Recomp");

    if (pg.nazik && hasRealWeight) {
      const a = sonrakiAdim(pg, kg);
      if (a) etaText = a.bitti ? "🎯 Hedef kilondasın" : `🌟 Sıradaki adım ${a.kg} kg`;
    } else if (pg.targetWeightKg && hasRealWeight) {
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
    kg, hasRealWeight, hafif: pg.hafif
  };
}


export function syncNutritionTargetsFromBodyIfAuto(force = false) {
  const pg = getProfileGoal();
  // Düzen kişi tarafından hiç kaydedilmediyse eski hedef sayıları geçerli değildir, dengeli plan yazılır.
  const ilk = pg.hafif && state.spor?.profileGoal?.hafif === undefined;
  if (!force && !ilk && !pg.autoUpdateOnWeight) return null;
  const latest = getPlanWeightRecord();
  if (!ilk && (!latest || !latest.kg)) return null;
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

// ================= ANTRENMAN GÜNÜNE GÖRE HEDEF =================
// Antrenman günü karbonhidrat artar, dinlenme günü aynı toplam geri alınır: haftalık toplam değişmez.
// Protein ve yağ sabittir. Hafif düzende uygulanmaz.
const GUN_EK = 200;

// { antrenman, kesin }: kesin = kayıttan veya elle; değilse son 4 haftanın alışkanlığından tahmin.
export function gunTuru(iso = todayISO()) {
  const gecmis = state.spor?.history || [];
  const yapti = (g) => gecmis.some(h => h.date === g && isStrengthEntry(h));
  const aktif = state.spor?.activeSession;
  if (yapti(iso) || (iso === todayISO() && aktif && isStrengthEntry(aktif))) return { antrenman: true, kesin: true };
  const elle = state.spor?.nutrition?.days?.[iso]?.gunTur;
  if (iso < todayISO()) return { antrenman: false, kesin: true };
  if (elle) return { antrenman: elle === "antrenman", kesin: true };
  const hafta = [1, 2, 3, 4].filter(n => yapti(addDaysISO(iso, -7 * n))).length;
  return { antrenman: hafta >= 2, kesin: false };
}

export function gunHedefi(iso = todayISO()) {
  const pg = getProfileGoal();
  if (pg.hafif && state.spor?.nutrition) syncNutritionTargetsFromBodyIfAuto();
  const t = state.spor?.nutrition?.targets || {};
  const n = Math.round(Number(state.spor?.targets?.Gym ?? 3));
  if (pg.hafif || !pg.gunAyar || !(n >= 1 && n <= 5) || !(t.kcal > 0)) return { ...t, fark: 0 };
  const tur = gunTuru(iso);
  const taban = pg.gender === "female" ? 1350 : 1550;
  const dus = Math.min(Math.round((GUN_EK * n) / (7 - n) / 10) * 10, 250, Math.max(0, t.kcal - taban), Math.max(0, ((t.carbs || 0) - 80) * 4));
  // Dinlenme gününden kısılamayan kadar antrenman gününe de eklenmez.
  const ek = Math.round((dus * (7 - n)) / n / 10) * 10;
  const fark = tur.antrenman ? ek : -dus;
  return { ...t, kcal: t.kcal + fark, carbs: Math.max(0, Math.round((t.carbs || 0) + fark / 4)), fark, ...tur };
}

export function gunTurDegistir() {
  const { day } = getDayNutrition(todayISO());
  day.gunTur = gunTuru().antrenman ? "dinlenme" : "antrenman";
  saveLocal();
  pushPersonalToCloud();
  onAfterNutritionChange();
}

export function gunAyarAc(acik) {
  state.spor.profileGoal = { ...(state.spor.profileGoal || {}), gunAyar: Boolean(acik) };
  saveLocal();
  pushPersonalToCloud();
  onAfterNutritionChange();
}

function gunHedefHtml(t, pg) {
  if (pg.hafif) return "";
  if (!pg.gunAyar) return `<div class="muted" style="font-size:12px;margin-bottom:8px;cursor:pointer;" onclick="gunAyarAc(true)">🏋️ Hedefi antrenman gününe göre ayarla</div>`;
  if (!t.fark) return "";
  const bugunMu = nutritionDate === todayISO();
  const spor = t.antrenman && t.kesin && (state.spor.history || []).some(h => h.date === nutritionDate && isStrengthEntry(h));
  return `<div class="row" style="margin-bottom:8px;gap:6px;font-size:12px;">
      <span>${t.antrenman ? "🏋️ Antrenman günü" : "🛌 Dinlenme günü"}${t.kesin ? "" : " (tahmin)"}: <b>${t.fark > 0 ? "+" : ""}${t.fark} kcal</b> karbonhidrat</span>
      ${bugunMu ? `<span style="display:flex;gap:5px;flex-shrink:0;white-space:nowrap;">${spor ? "" : `<button class="btn btn-xs btn-ghost" onclick="gunTurDegistir()">${t.antrenman ? "Dinleniyorum" : "Antrenman var"}</button>`}<button class="btn btn-xs btn-ghost" title="Bu ayarı kapat" onclick="gunAyarAc(false)">✕</button></span>` : ""}
    </div>`;
}

function getWeeklyAvgKcal() {
  const daysObj = state.spor?.nutrition?.days || {};
  const now = new Date();
  let sum = 0, cnt = 0;
  // Bugün henüz bitmediği için ortalamaya girmez.
  for (let i = 1; i <= 7; i++) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const meals = daysObj[iso]?.meals || [];
    const kcal = meals.reduce((acc, m) => acc + (Number(m.kcal) || 0), 0);
    if (kcal >= 800) { // yarım girilen gün sayılmaz
      sum += kcal;
      cnt++;
    }
  }
  return cnt ? { avg: Math.round(sum / cnt), days: cnt } : null;
}

export function copyYesterdayMeals() {
  gunuTazele();
  const d = new Date(`${nutritionDate}T12:00:00`);
  d.setDate(d.getDate() - 1);
  const yIso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const yMeals = state.spor?.nutrition?.days?.[yIso]?.meals || [];
  if (!yMeals.length) {
    showToast("Dün kayıtlı öğün bulunamadı.", { type: "info" });
    return;
  }
  const iso = nutritionDate, { day } = getDayNutrition(iso);
  if (yMeals.every(y => (day.meals || []).some(m => m.name === y.name && m.kcal === y.kcal)) && !confirm("Bu öğünler zaten bu günde var. Bir daha kopyalansın mı?")) return;
  const eklenen = new Set();
  yMeals.forEach((m, i) => {
    const id = Date.now() * 10 + i;
    eklenen.add(id);
    day.meals.push({ ...m, id });
  });
  saveLocal();
  pushPersonalToCloud();
  showToast(`📋 Önceki günün ${yMeals.length} öğünü ${iso === todayISO() ? "bugüne" : iso + " gününe"} kopyalandı`, {
    undoLabel: "Geri Al",
    onUndo: () => {
      const { day: g } = getDayNutrition(iso);
      g.meals = (g.meals || []).filter(m => !eklenen.has(m.id));
      saveLocal();
      pushPersonalToCloud();
      onAfterNutritionChange();
    }
  });
  onAfterNutritionChange();
}

let nutritionDate = todayISO();
let bugunuIzle = true;   // Uygulama gece yarısından sonra açık kalırsa öğünler düne yazılmasın.
function gunuTazele() { if (bugunuIzle) nutritionDate = todayISO(); }
let pendingMealImageBase64 = null;
let pendingMealImageMime = "image/jpeg";
let mealDraftText = "";
let mealAiBusy = false;
let mealAiStatusHtml = "";
let duzenlenen = null;   // satır içi düzenlenen öğünün id'si
let duzenBusy = false;
let paylasilan = null;   // eşe gönderilecek öğünün id'si

const FOOD_GROUPS = [
  { id: "balik", icon: "🐟", label: "Balık & Deniz", re: /balik|balig(?!i?z)|somon|levrek|cupra|hamsi|karides|uskumru|palamut|istavrit|kalamar|sardalya|midye/ },
  { id: "baklagil", icon: "🫘", label: "Baklagil", re: /mercimek|nohut|fasulye|barbunya|borulce|humus|falafel|\bbakla/ },
  { id: "sebze", icon: "🥬", label: "Sebze", re: /salata|brokoli|ispanak|kabak|\broka|semizotu|pirasa|karnabahar|enginar|bamya|sebze|marul|avokado|domates|biber|havuc|patlican|yesillik/ },
  { id: "kumes", icon: "🍗", label: "Kümes", re: /tavuk|hindi|pilic/ },
  { id: "et", icon: "🥩", label: "Kırmızı Et", re: /kofte(?!si)|bonfile|biftek|kiyma|\bdana|\bkuzu|kavurma|antrikot|steak|burger|kebap|doner|\bet(i|li)?\b/ },
  { id: "yumurta", icon: "🥚", label: "Yumurta & Süt", re: /yumurta|omlet|menemen|yogurt|kefir|peynir|\blor\b|\bsut(u|lu)?\b|ayran|cacik/ },
  { id: "tahil", icon: "🌾", label: "Tam Tahıl", re: /yulaf|bulgur|kinoa|karabugday|tam bugday|cavdar/ }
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
      // Yemek adı yetmezse yapay zekânın yazdığı malzemelere de bakılır ("Karışık tabak" fotoğrafı gibi).
      const aranan = katla(`${name} ${(m.icerik || []).join(" ")}`);
      FOOD_GROUPS.forEach(g => {
        if (g.re.test(aranan)) groupCounts[g.id]++;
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
  const nt = gunHedefi(iso);
  const profile = (state.config?.profile || "alperen") === "zeynep" ? "zeynep" : "alperen";
  const hafif = getProfileGoal().hafif;

  const mikro = mikroOzet(iso, kisiTuru(getProfileGoal()));
  const fp = `${profile}|${iso}|${meals.map(m => `${m.id}:${m.kcal}:${m.protein}`).join(",")}|w:${Math.floor(waterMl / 500)}|t:${nt.kcal}:${nt.protein}`;
  return { profile, iso, meals, totals, waterMl, nt, hafif, nazik: getProfileGoal().nazik, mikro, missingMicros: mikro.eksik, fp };
}

function buildLocalCoachFallback(ctx) {
  const { totals, nt, waterMl, hafif, missingMicros } = ctx;
  const remKcal = Math.max(0, (nt.kcal || 2200) - (totals.kcal || 0));
  const remProt = Math.max(0, (nt.protein || 150) - (totals.protein || 0));
  const remWater = Math.max(0, (nt.waterMl || 2500) - waterMl);
  if (hafif) {
    return {
      summary: `Bugün ${totals.kcal} kcal, ${totals.protein}g protein ve ${(waterMl / 1000).toFixed(1)} L su aldın.`,
      focus: missingMicros.length ? `Bugün öne çıkarabileceğin besinler: ${missingMicros.join(", ")}${remWater >= 500 ? " + biraz daha su" : ""}.` : "Bugün dengeli gidiyorsun.",
      nextMeal: remProt > 20 ? "Fırında somon + yoğurt veya mercimek çorbası + cevizli salata." : "1 kase yoğurt + ceviz/meyve veya kefir + avuç içi badem."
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

    const prompt = ctx.hafif
      ? `Sen ${profileDisplayName()} için sakin, destekleyici ve sade Türkçe yazan bir beslenme koçusun.
Diyet, kalori kısıtlama, kilo hedefi ve zayıflama dili kullanma; yargılama ve acele ettirme.
Saat dilimi: ${timeSlot}.
Bugün yenilenler: ${mealList}.
Toplam: ${ctx.totals.kcal} kcal, ${ctx.totals.protein}g protein, ${(ctx.waterMl / 1000).toFixed(1)} L su.
Az kalan besinler: ${ctx.missingMicros.join(", ") || "yok"}. (Gün bitmediyse eksik olması normaldir; telaşlandırma.)
Saat dilimine uygun, hazırlaması kolay 2 pratik Türk mutfağı öğünü ya da ara öğünü öner.
SADECE şu JSON formatında çok kısa ve net dön:
{"summary":"1-2 cümle sakin özet","focus":"1 kısa cümle besin ya da su önerisi","nextMeal":"Saat dilimine uygun 2 pratik öneri (tek satırda)"}`
      : `Sen ${profileDisplayName()} için sade, net Türkçe spor ve beslenme koçusun.${ctx.nazik ? " Cesaret verici yaz: yargılama, suçluluk, yasak ve kilo baskısı yok; toplam hedefi ve kalan kiloyu söyleme." : ""}
Saat dilimi: ${timeSlot}.
Bugün yenilenler: ${mealList}.
Toplam: ${ctx.totals.kcal}/${ctx.nt.kcal} kcal (kalan: ${remKcal} kcal), Protein: ${ctx.totals.protein}/${ctx.nt.protein}g (kalan: ${remProt}g), Karb: ${ctx.totals.carbs}/${ctx.nt.carbs}g, Yağ: ${ctx.totals.fat}/${ctx.nt.fat}g, Su: ${(ctx.waterMl / 1000).toFixed(1)}/${(ctx.nt.waterMl / 1000).toFixed(1)} L.
En çok eksik kalan vitamin/mineraller: ${ctx.missingMicros.join(", ") || "yok"}.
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
  // Her öğün ve bardakta yeniden sormak ücretsiz hakkı yer: kendiliğinden en sık 20 dakikada bir.
  if (hit && Date.now() - (hit.updatedAt || 0) < 20 * 60000) return;
  clearTimeout(coachAutoTimer);
  coachAutoTimer = setTimeout(() => { refreshNutritionCoach(false); }, 650);
}


export function isBeslenmeAiBusy() {
  return mealAiBusy;
}

export function setMealDraftText(val) {
  mealDraftText = val || "";
  bzOneriGuncelle(mealDraftText);
}

// Tabaktaki öneri yemek kutusuna yazılır; hesaplatmak yine kişinin elindedir.
export function tabakOner(ad) {
  const kutu = document.getElementById("mealTextInput"), eski = (kutu ? kutu.value : mealDraftText).trim();
  mealDraftText = eski && !eski.includes(ad) ? `${eski}, ${ad}` : ad;
  if (!kutu) return;
  kutu.value = mealDraftText;
  kutu.scrollIntoView({ block: "center", behavior: "smooth" });
  showToast(`${ad} yemek kutusuna yazıldı.`);
}

export function registerBeslenmeHook(cb) {
  onAfterNutritionChange = cb;
  registerMikroHook(cb);
}

export function setNutritionDateToday() {
  bugunuIzle = true;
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

// Bütün öğün ekleme yolları buradan geçer: kayıt, zaman çizgisi tek yerde.
export function ogunEkle(meal, iso = nutritionDate, { sessiz = false } = {}) {
  const { day } = getDayNutrition(iso);
  if (!Array.isArray(day.meals)) day.meals = [];
  let id = Number(meal.id) || Date.now();
  while (day.meals.some(m => m.id === id)) id++;
  const kayit = { ...meal, id, time: meal.time || new Date().toTimeString().slice(0, 5) };
  // Firestore "undefined" alanı reddeder ve bütün kaydı düşürür.
  Object.keys(kayit).forEach(k => { if (kayit[k] === undefined) delete kayit[k]; });
  day.meals.unshift(kayit);
  bzOgunKafeinKontrol(kayit);
  saveLocal();
  pushPersonalToCloud();
  logOlay("beslenme", "ogun", kayit.name, `${kayit.kcal} kcal • ${kayit.protein} g protein`);
  if (!sessiz) {
    showToast(`✅ ${kayit.name} eklendi (${kayit.kcal} kcal, ${kayit.protein} g protein)`, { type: "success", duration: 3200 });
  }
  onAfterNutritionChange();
  return kayit;
}

// ================= "İKİMİZ DE YEDİK" =================
// Öğün ortak kayıttaki kutuya konur; eşin telefonu açılınca kendi günlüğüne kendisi ekler.
// Böylece kimse diğerinin kişisel belgesine yazmaz.
const KUTU_ANAHTAR = "arslanlife_ogun_kutusu_alinan";

export function togglePaylas(id) { paylasilan = paylasilan === id ? null : id; onAfterNutritionChange(); }

export function kutuyaKoy(to, iso, meal) {
  if (!Array.isArray(state.shared.ogunKutusu)) state.shared.ogunKutusu = [];
  const kutu = state.shared.ogunKutusu;
  let id = Date.now();
  while (kutu.some(x => x.id === id)) id++;
  kutu.push({ id, updatedAt: Date.now(), to, iso, meal });
  saveLocal();
  pushSharedToCloud(true);
}

export function eseGonder(id, oran = 1) {
  const m = (getDayNutrition(nutritionDate).day.meals || []).find(x => x.id === id);
  if (!m) return;
  const { id: _i, unitBase: _u, lokma: _l, qty, unit, mikro, note, ...kalan } = m;
  const meal = {
    ...kalan,
    ...Object.fromEntries(["kcal", "protein", "carbs", "fat"].map(k => [k, Math.round((Number(m[k]) || 0) * oran)])),
    ...(mikro ? { mikro: mikroCarp(mikro, oran) } : {}),
    ...(qty > 0 && unit ? { qty: Math.round(qty * oran * 10) / 10, unit } : {}),
    note: `${profileDisplayName()} ekledi${oran !== 1 ? ` (porsiyonun ×${String(oran).replace(".", ",")})` : ""}`,
    source: "ortak"
  };
  kutuyaKoy(partnerProfileId(), nutritionDate, meal);
  paylasilan = null;
  showToast(`👫 ${m.name}, ${profileDisplayName(partnerProfileId())} için gönderildi. Uygulamayı açınca günlüğüne eklenecek.`, { type: "success", duration: 4000 });
  onAfterNutritionChange();
}

export function ogunKutusuAl() {
  if (!profilHazir()) return 0;
  const kutu = Array.isArray(state.shared?.ogunKutusu) ? state.shared.ogunKutusu : [];
  const ben = state.config?.profile || "alperen";
  const bekleyen = kutu.filter(x => x && !x.deleted && x.to === ben && x.meal?.name && /^\d{4}-\d{2}-\d{2}$/.test(x.iso || ""));
  if (!bekleyen.length) return 0;
  let alinan = [];
  try { alinan = JSON.parse(localStorage.getItem(KUTU_ANAHTAR) || "[]"); } catch {}
  const adlar = [];
  bekleyen.forEach(x => {
    const { day } = getDayNutrition(x.iso);
    if (!alinan.includes(x.id) && !(day.meals || []).some(m => m.kutuId === x.id)) {
      ogunEkle({ ...x.meal, kutuId: x.id }, x.iso, { sessiz: true });
      adlar.push(x.meal);
    }
    alinan.push(x.id);
    x.deleted = true;
    delete x.meal;
    x.updatedAt = Date.now();
  });
  try { localStorage.setItem(KUTU_ANAHTAR, JSON.stringify(alinan.slice(-60))); } catch {}
  pushSharedToCloud();
  if (adlar.length) {
    showToast(`👫 ${profileDisplayName(partnerProfileId())} senin için ekledi: ${adlar.map(m => m.name).join(", ")}`, { type: "success", duration: 5500 });
  }
  return adlar.length;
}

export function addWater(ml) {
  gunuTazele();
  const { day } = getDayNutrition(nutritionDate);
  day.waterMl = Math.max(0, (day.waterMl || 0) + ml);
  saveLocal();
  pushPersonalToCloud();
  onAfterNutritionChange();
}

export function quickAddProteinShake() {
  gunuTazele();
  ogunEkle({ name: "Hızlı Protein (+25g)", kcal: 120, protein: 25, carbs: 3, fat: 1, source: "quick" });
}

function estimateMealLocally(text) {
  const t = yerelTahmin(text);
  if (!t) return null;
  return { name: text, kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, note: "Yerel sözlük tahmini (✏️ ile düzenleyebilirsin)" };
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

export const ogunFotosu = () => ({ b64: pendingMealImageBase64, mime: pendingMealImageMime, metin: mealDraftText.trim(), iso: nutritionDate });
export const ogunTazele = () => onAfterNutritionChange();

export function clearMealPhoto() {
  pendingMealImageBase64 = null;
  const inp = document.getElementById("mealPhotoInput");
  if (inp) inp.value = "";
  const cam = document.getElementById("mealPhotoCameraInput");
  if (cam) cam.value = "";
  onAfterNutritionChange();
}

// Metin ve/veya fotoğraftan tek seferde makro + vitamin + malzeme çıkarır.
async function aiOgun(text, imgB64, imgMime) {
  const prompt = `Aşağıdaki öğünün (metin ve/veya fotoğraf) TOPLAM kalori, protein, karbonhidrat, yağ, vitamin ve mineral değerlerini Türkiye porsiyonlarına göre gerçekçi hesapla.
${OLCU_ISTEK}
${listeBasvuru(text) ? `Yazıda geçen şu besinlerde bu değerleri esas al:\n${listeBasvuru(text)}\n` : ""}ÖNEMLİ: Adet, dilim, gram veya porsiyon sayısını MUTLAKA çarp (örneğin "5 tane paçanga böreği" tek adet değil, 5 adedin toplam kalorisi ~1100-1300 kcal olmalıdır).
Eğer öğün tek bir sayılabilir yiyecekse (adet, tane, dilim, porsiyon, bardak, fincan, kase, kaşık, ölçek, parça, paket, köfte, yumurta vb.) "qty" (sayı) ve "unit" (birim) alanlarını da doldur; birden çok farklı yiyecek varsa null bırak.
${MIKRO_ISTEK}
Fotoğrafta veya metinde yiyecek/içecek yoksa {"yok":true} dön.
SADECE şu JSON formatında yanıt ver:
{"name":"Kısa temiz öğün adı (Türkçe)","kcal":450,"protein":35,"carbs":40,"fat":14,"qty":5,"unit":"adet","note":"Kısa porsiyon hesabı (örn. 5 adet × ~240 kcal)",${MIKRO_ORNEK}}
Öğün açıklaması: ${text || "Fotoğraftaki öğünü analiz et."}`;
  const parts = [{ text: prompt }];
  if (imgB64) parts.push({ inlineData: { mimeType: imgMime, data: imgB64 } });
  const raw = await callGemini(parts, true, { preferLite: true, fast: !imgB64, maxOutputTokens: 700 });
  const parsed = extractJsonObject(raw);
  if (!parsed || parsed.yok) return { yok: true };
  const say = (v) => Math.max(0, Math.round(Number(v) || 0));
  const result = {
    name: String(parsed.name || text || "Fotoğraflı Öğün").trim(),
    kcal: say(parsed.kcal), protein: say(parsed.protein), carbs: say(parsed.carbs), fat: say(parsed.fat),
    note: String(parsed.note || "Gemini AI analizi"),
    source: "ai"
  };
  const mikro = mikroOku(parsed.mikro), icerik = icerikOku(parsed.icerik);
  if (mikro) { result.mikro = mikro; result.mikroK = "ai"; }
  if (icerik.length) result.icerik = icerik;
  const qty = Math.round((Number(parsed.qty) || 0) * 10) / 10;
  const unit = typeof parsed.unit === "string" ? parsed.unit.trim().toLowerCase() : "";
  if (qty > 0 && unit) Object.assign(result, { qty, unit, unitBase: birimDeger(result, qty) });
  return result;
}

const MAKRO = ["kcal", "protein", "carbs", "fat"];

// Yapay zekâya sormadan önce: kişinin kendi düzeltmesi, sonra kaynaklı liste.
function hazirOgun(text, duzeltmeyeBak = true) {
  const ad = text.charAt(0).toLocaleUpperCase("tr-TR") + text.slice(1);
  const d = duzeltmeyeBak && ogunDuzeltmeleri().get(duzeltmeAnahtari(text));
  if (d) return { name: ad, ...Object.fromEntries(MAKRO.map(k => [k, d[k]])), note: "Senin düzelttiğin değer", source: "duzeltme", duzeltme: { ...d } };
  const t = listeTahmin(text);
  if (!t) return null;
  const { not, mikro, qty, unit, ...deger } = t;
  return { name: ad, ...deger, note: not, source: "liste", ...(mikro ? { mikro, mikroK: "yerel" } : {}), ...(qty ? { qty, unit, unitBase: birimDeger(deger, qty) } : {}) };
}
const birimDeger = (m, qty) => Object.fromEntries(MAKRO.map(k => [k, (Number(m[k]) || 0) / qty]));

const durumKutusu = (html, renk = "167,139,250") => `<div style="margin-top:8px;padding:9px 11px;border-radius:10px;background:rgba(${renk},0.14);border:1px solid rgba(${renk},0.35);font-size:12.5px;line-height:1.45;">${html}</div>`;

export async function analyzeAndAddMeal() {
  if (mealAiBusy) {
    showToast("⏳ AI zaten hesaplıyor, tamamlanınca otomatik eklenecek...");
    return;
  }
  gunuTazele();
  const input = document.getElementById("mealTextInput");
  const text = (input ? input.value : mealDraftText || "").trim();
  const imgB64 = pendingMealImageBase64;
  const targetDate = nutritionDate;
  if (!text && !imgB64) {
    showToast("Ne yediğini yaz veya fotoğraf ekle", { type: "error" });
    return;
  }

  mealDraftText = text;
  mealAiBusy = true;
  mealAiStatusHtml = durumKutusu("⏳ Kalori, makro ve vitaminler hesaplanıyor. Başka ekrana geçsen de eklenir.");
  onAfterNutritionChange();

  let result = null;
  let hata = "";
  if (!imgB64) result = hazirOgun(text);
  if (result) {
    // Listeden ya da kendi düzeltmenden: beklemeden eklenir.
  } else if (state.config.geminiKey) {
    try {
      result = await aiOgun(text, imgB64, pendingMealImageMime);
    } catch (e) {
      hata = e.message || "Bağlantı hatası";
      console.warn("AI nutrition fallback:", e);
    }
  } else hata = "Gemini anahtarı yok";
  mealAiBusy = false;

  if (result?.yok) {
    mealAiStatusHtml = durumKutusu(imgB64 ? "Fotoğrafta yiyecek göremedim. Daha yakından çekebilir ya da adını yazabilirsin." : `"${escapeHtml(text)}" bir yiyecek gibi görünmüyor.`, "245,158,11");
    onAfterNutritionChange();
    return;
  }
  if (!result && text) {
    const yerel = estimateMealLocally(text);
    if (yerel) result = { ...yerel, note: hata ? `Yerel tahmin (${hata})` : yerel.note, source: "local" };
  }
  if (!result) {
    // Yazı ve fotoğraf silinmez: tekrar denemek için yeniden çekmek gerekmesin.
    mealAiStatusHtml = durumKutusu(`${text ? `"${escapeHtml(text)}" hesaplanamadı` : "Fotoğraf hesaplanamadı"} (${escapeHtml(hata)}). Tekrar deneyebilir ya da elle girebilirsin.`, "245,158,11");
    onAfterNutritionChange();
    if (text) {
      document.getElementById("manualMealBox")?.classList.remove("hidden");
      const manName = document.getElementById("manMealName");
      if (manName) manName.value = text;
    }
    return;
  }

  // Yerel sözlük her yiyeceği tanımaz: tanımadığını sessizce atlamaz, yazı ve fotoğraf durur.
  const atlanan = result.source === "local" ? lokmaTahmin(text).bilinmeyen : [];
  if (atlanan.length || (result.source === "local" && imgB64)) {
    mealAiStatusHtml = durumKutusu(`Yalnız yazıdan, yerel sözlükle eklendi.${atlanan.length ? ` Tanınmayan ve eklenmeyen: ${escapeHtml(atlanan.join(", "))}.` : ""} Yazın${imgB64 ? " ve fotoğrafın" : ""} duruyor.`, "245,158,11");
    ogunEkle(result, targetDate);
    onAfterNutritionChange();
    return;
  }

  // Yazı alanı boşaltılır; hesap sürerken yeni bir şey yazıldıysa ona dokunulmaz.
  const alan = document.getElementById("mealTextInput");
  if (alan && alan.value.trim() === text) alan.value = "";
  if (mealDraftText.trim() === text) mealDraftText = "";
  if (pendingMealImageBase64 === imgB64) pendingMealImageBase64 = null;
  mealAiStatusHtml = "";
  ogunEkle(text && !imgB64 ? { ...result, yazi: duzeltmeAnahtari(text) } : result, targetDate);
}

// Türkçe klavyede ondalık virgüldür: "12,5" de okunur.
function sayiOku(id) {
  return Math.max(0, parseFloat(String(document.getElementById(id)?.value || "").replace(",", ".")) || 0);
}

const cokBuyuk = (kcal, p, k, y) => kcal > 3000 || p > 200 || k > 400 || y > 200;

export function addManualMeal() {
  const name = document.getElementById("manMealName").value.trim();
  const [kcal, protein, carbs, fat] = ["manMealKcal", "manMealProt", "manMealCarb", "manMealFat"].map(id => Math.round(sayiOku(id)));
  if (!name || (!kcal && !protein)) {
    showToast("Öğün adı ve kalori ya da protein gerekli.", { type: "error" });
    return;
  }
  if (cokBuyuk(kcal, protein, carbs, fat) && !confirm(`${kcal} kcal, ${protein} g protein tek öğün için çok yüksek. Doğru mu?`)) return;
  ["manMealName", "manMealKcal", "manMealProt", "manMealCarb", "manMealFat"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  gunuTazele();
  ogunEkle({ name, kcal, protein, carbs, fat, source: "manual" });
}

const MEAL_COUNTABLE_RE = /(?:^|[^\p{L}\d])(\d+(?:[.,]\d+)?)\s*(yemek\s+kaşığı|tatlı\s+kaşığı|çay\s+kaşığı|adet|tane|dilim|porsiyon|bardak|fincan|kase|tabak|kaşık|ölçek|parça|paket|kutu|şişe|top|köfte|yumurta|hurma|ceviz|badem|fındık)(?=$|[^\p{L}])/iu;
const COUNT_ALL_RE = new RegExp(MEAL_COUNTABLE_RE.source, "giu");
// "2 yumurta, 1 dilim ekmek" tek bir şeyin iki adedi değildir: + / − bütün öğünü katlamasın.
const cokluOgun = (ad) => /[,;+&]|\sve\s|\sile\s/i.test(ad) || (ad.match(COUNT_ALL_RE) || []).length > 1;

const SOZLE_ADET = { "yarım": 0.5, bir: 1, iki: 2, "üç": 3, "dört": 4, "beş": 5 };
const SOZLE_ADET_RE = /^(yarım|bir|iki|üç|dört|beş)\s+(adet|tane|dilim|porsiyon|bardak|fincan|kase|tabak|kaşık)(?=$|[^\p{L}])/iu;

function detectMealPortion(m) {
  if (!m || m.lokma) return null; // ısırık toplamı kendi parçalarından hesaplanır
  let qty = Number(m.qty);
  let unit = typeof m.unit === "string" ? m.unit.trim() : "";
  // Gramla yazılanı yarımşar artırmanın anlamı yok: porsiyon sayılır.
  const gramli = /^(g|gr|gram|ml)$/i.test(unit);
  if (gramli) { qty = 0; unit = ""; }
  if (!(qty > 0 && unit) && !cokluOgun(String(m.name || ""))) {
    const soz = String(m.name || "").match(SOZLE_ADET_RE);
    const sources = [m.note || "", m.name || "", soz ? `${SOZLE_ADET[soz[1].toLocaleLowerCase("tr-TR")]} ${soz[2]}` : ""];
    for (const s of sources) {
      if ((String(s).match(COUNT_ALL_RE) || []).length > 1) continue;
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
  // Sayısı anlaşılmayan ya da birkaç yiyecekli öğün, bütünüyle bir porsiyondur.
  if (!(qty > 0 && unit)) { qty = 1; unit = "porsiyon"; }
  const unitBase = (!gramli && m.unitBase && Number(m.unitBase.kcal) >= 0)
    ? m.unitBase
    : birimDeger(m, qty);
  return { qty, unit, unitBase };
}

export function adjustMealQty(id, delta) {
  const { day } = getDayNutrition(nutritionDate);
  const m = (day.meals || []).find(x => x.id === id);
  if (!m) return;
  const portion = detectMealPortion(m);
  if (!portion) return;
  const nextQty = Math.round((portion.qty + delta) * 100) / 100;
  if (nextQty <= 0) {
    showToast("Silmek için ✕ butonunu kullan");
    return;
  }
  if (m.mikro) m.mikro = mikroCarp(m.mikro, nextQty / portion.qty);
  m.unitBase = { ...portion.unitBase };
  m.qty = nextQty;
  m.unit = portion.unit;
  m.kcal = Math.max(0, Math.round(m.unitBase.kcal * nextQty));
  m.protein = Math.max(0, Math.round(m.unitBase.protein * nextQty));
  m.carbs = Math.max(0, Math.round(m.unitBase.carbs * nextQty));
  m.fat = Math.max(0, Math.round(m.unitBase.fat * nextQty));
  // Notta aynı birimin sayısı varsa o, kaynaklı listede gramaj da güncellenir; gerisi olduğu gibi kalır.
  const es = String(m.note || "").match(MEAL_COUNTABLE_RE);
  if (es && (String(m.note).match(COUNT_ALL_RE) || []).length === 1 && es[2].toLowerCase().replace(/\s+/g, " ") === m.unit) {
    m.note = m.note.replace(MEAL_COUNTABLE_RE, (full, numStr) => full.replace(numStr, nextQty.toLocaleString("tr-TR")));
  }
  if (m.source === "liste" && m.note) m.note = m.note.replace(/(\d+) g(?= \()/g, (_, g) => `${Math.round(g * nextQty / portion.qty)} g`);
  saveLocal();
  pushPersonalToCloud();
  showToast(`${delta > 0 ? "➕" : "➖"} ${m.name}: ${nextQty.toLocaleString("tr-TR")} ${m.unit} (${m.kcal} kcal)`, { type: "success", duration: 2200 });
  onAfterNutritionChange();
}

export function editMeal(id) {
  duzenlenen = duzenlenen === id ? null : id;
  onAfterNutritionChange();
}

export function saveMealEdit(id) {
  const m = (getDayNutrition(nutritionDate).day.meals || []).find(x => x.id === id);
  if (!m) return;
  const ad = document.getElementById("edAd")?.value.trim() || m.name;
  const eskiKcal = Number(m.kcal) || 0;
  // Boş bırakılan kutu sıfır sayılmaz, eski değer kalır.
  const yeniD = [["edKcal", m.kcal], ["edP", m.protein], ["edK", m.carbs], ["edY", m.fat]].map(([x, eski]) => String(document.getElementById(x)?.value ?? "").trim() === "" ? (Number(eski) || 0) : Math.round(sayiOku(x)));
  if (cokBuyuk(...yeniD) && !confirm(`${yeniD[0]} kcal tek öğün için çok yüksek. Doğru mu?`)) return;
  const sayiDegisti = MAKRO.some((k, i) => yeniD[i] !== (Number(m[k]) || 0));
  [m.kcal, m.protein, m.carbs, m.fat] = yeniD;
  if (ad !== m.name) {
    // Başka bir yemek oldu: eski vitamin ve malzeme bilgisi geçersiz, arka planda yeniden hesaplanır.
    m.name = ad;
    ["mikro", "mikroK", "icerik", "qty", "unit", "unitBase", "note", "duzeltme", "yazi"].forEach(k => delete m[k]);
  } else {
    if (m.mikro && eskiKcal > 0 && m.kcal > 0) m.mikro = mikroCarp(m.mikro, m.kcal / eskiKcal);
    if (Number(m.qty) > 0) m.unitBase = birimDeger(m, m.qty);
  }
  if (m.lokma) { delete m.lokma; m.source = "manual"; }
  if (sayiDegisti) {
    m.duzeltme = { ad: duzeltmeAnahtari(m.name), ...(m.yazi ? { yazi: m.yazi } : {}), ...Object.fromEntries(MAKRO.map(k => [k, m[k]])), ts: Date.now() };
    m.note = "Senin düzelttiğin değer";
  }
  duzenlenen = null;
  saveLocal();
  pushPersonalToCloud();
  showToast("Öğün güncellendi.", { type: "success" });
  onAfterNutritionChange();
}

// Adı düzeltip "yeniden hesapla": kalori, makro ve vitaminler yeni ada göre baştan çıkar.
export async function recalcMeal(id) {
  if (duzenBusy) return;
  const iso = nutritionDate;
  const ad = document.getElementById("edAd")?.value.trim();
  if (!ad) return;
  duzenBusy = true;
  onAfterNutritionChange();
  let yeni = null;
  try {
    yeni = hazirOgun(ad, false);
    if (!yeni && state.config.geminiKey) yeni = await aiOgun(ad, null, "");
  } catch (e) {
    console.warn("Öğün yeniden hesap:", e);
  }
  if (!yeni || yeni.yok) yeni = estimateMealLocally(ad);
  duzenBusy = false;
  const m = (getDayNutrition(iso).day.meals || []).find(x => x.id === id);
  if (m && yeni) {
    ["mikro", "mikroK", "icerik", "qty", "unit", "unitBase", "note", "duzeltme", "yazi"].forEach(k => delete m[k]);
    Object.assign(m, yeni, { id, time: m.time });
    if (m.lokma) { delete m.lokma; m.source = "manual"; }
    duzenlenen = null;
    saveLocal();
    pushPersonalToCloud();
    showToast(`✨ ${m.name}: ${m.kcal} kcal, ${m.protein} g protein`, { type: "success" });
  } else if (m) showToast("Hesaplanamadı, değerleri elle düzeltebilirsin.", { type: "error" });
  onAfterNutritionChange();
}

export function deleteMeal(id) {
  const iso = nutritionDate;
  const { day } = getDayNutrition(iso);
  const removed = (day.meals || []).find(m => m.id === id);
  day.meals = (day.meals || []).filter(m => m.id !== id);
  saveLocal();
  pushPersonalToCloud();
  if (removed) {
    showToast(`"${removed.name}" silindi`, {
      undoLabel: "Geri Al",
      onUndo: () => {
        // Bu arada buluttan yeni veri gelmiş olabilir: gün yeniden okunur.
        const { day: guncel } = getDayNutrition(iso);
        guncel.meals = [removed, ...(guncel.meals || [])];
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
      ...(meal.note ? { note: meal.note } : {}),
      ...(meal.mikro ? { mikro: { ...meal.mikro }, mikroK: "ai" } : {}),
      ...(meal.icerik ? { icerik: [...meal.icerik] } : {})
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
  gunuTazele();
  const { id: _i, ...f } = fav;
  ogunEkle({ ...f, ...(f.unitBase ? { unitBase: { ...f.unitBase } } : {}), ...(f.mikro ? { mikro: { ...f.mikro } } : {}), source: "fav" });
}

export function removeFavoriteMeal(favId) {
  state.spor.nutrition.favorites = state.spor.nutrition.favorites.filter(f => f.id !== favId);
  saveLocal();
  pushPersonalToCloud();
  onAfterNutritionChange();
}

export function changeNutritionDate(val) {
  nutritionDate = val || todayISO();
  bugunuIzle = nutritionDate === todayISO();
  duzenlenen = paylasilan = null;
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

function cesitNotu() {
  const c = analyzeFoodDiversity14d();
  if (c.totalMeals < 2) return "";
  return [
    c.missing.length ? `Son 14 günde hiç yemediğim gruplar: ${c.missing.map(g => g.label).join(", ")}.` : "",
    c.repeated.length ? `Bunları çok tekrarladım, önerme: ${c.repeated.slice(0, 3).map(x => x[0]).join(", ")}.` : ""
  ].filter(Boolean).join(" ");
}

export function askDytMiaQuick(idx) {
  const pg = getProfileGoal();
  const qs = pg.hafif ? [
    `Şimdi ne yiyeyim? Hazırlaması kolay, doyurucu 2 Türk mutfağı seçeneği ver. ${cesitNotu()}`,
    "Canım tatlı ya da atıştırmalık çekiyor; lezzetli ve doyurucu 3 pratik seçenek öner.",
    "Bugün mutfakta uzun kalmak istemiyorum: 15 dakikada hazır, sıcak ve besleyici 3 yemek öner.",
    "Gün içinde suyu ve düzenli öğünü unutmamak için kolay bir düzen öner."
  ] : [
    `Şimdi ne yiyeyim? Kalan kalori ve protein açığımı, en çok eksik kalan vitaminlerimi kapatacak 2 pratik öğün öner. ${cesitNotu()}`,
    `${isTum() ? "Tüm" : "Üst"} vücut ağırlık antrenmanı öncesi ve sonrası performans + kas koruması için nasıl beslenmeliyim?`,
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
    const nt = gunHedefi(iso);
    const pg = getProfileGoal();
    const latest = getLatestWeightRecord();
    const wk = getWeeklyAvgKcal();
    const mikro = mikroOzet(iso, kisiTuru(pg));
    const mealsTxt = (day.meals || []).map(m => `${m.name} (${m.kcal} kcal, ${m.protein}g P, ${m.carbs}g K, ${m.fat}g Y)`).join("; ") || "Henüz öğün girilmedi";

    const persona = pg.hafif
      ? `Sen Dyt. Mia — kanıta dayalı, sakin ve pratik bir diyetisyensin.
KURALLAR:
- Zayıflama diyeti, kalori açığı ya da kilo hedefi önerme; sayılarla baskı kurma.
- Düzenli öğün, yeterli protein, lif, su ve hazırlaması kolay yemekler üzerinde dur.
- Sağlıkla ilgili bir şikâyet yazılırsa kısa cevap ver ve doktoruna danışmasını söyle.`
      : `Sen Dyt. Mia — kanıta dayalı, sıcak ve pratik bir Spor & Vücut Kompozisyonu Diyetisyenisin.
KURALLAR:
- Yağ yakımı/recomp sırasında LBM (yağsız kas kütlesi) korumasını önceliklendir, yüksek proteinli ve Türk mutfağına uygun sürdürülebilir öneriler ver.
- Hedef: ${pg.goalType || "cut"} (Kilo: ${latest?.kg ?? "?"} kg, Yağ: %${latest?.fatPct ?? "?"}, LBM: ${latest?.lbmKg ?? "?"} kg).${pg.nazik ? "\n- Cesaret verici konuş; yargılama, yasak listesi ve kilo baskısı yok. Kalan kiloyu ve toplam hedefi kendiliğinden söyleme. Günlük açık 500 kaloriyi geçmesin." : ""}`;

    const historyTxt = ensureMiaChat().slice(-6, -1).map(m => `${m.role === "user" ? "Kullanıcı" : "Dyt. Mia"}: ${m.text}`).join("\n");
    const prompt = `${persona}

CANLI KULLANICI VERİLERİ (${iso}):
- Profil: ${profileDisplayName()} (${pg.gender === "female" ? "Kadın" : "Erkek"}, ${pg.heightCm || "?"} cm)
- Güncel Tartı: ${latest ? `${latest.kg} kg${latest.fatPct != null ? `, %${latest.fatPct} yağ` : ""}${latest.lbmKg != null ? `, ${latest.lbmKg} kg LBM` : ""}` : "Kayıt yok"}
- Bugünkü Hedefler${nt.fark ? ` (${nt.antrenman ? "antrenman" : "dinlenme"} gününe göre ayarlı)` : ""}: ${nt.kcal} kcal | ${nt.protein}g P | ${nt.carbs}g K | ${nt.fat}g Y | ${((nt.waterMl || 2800) / 1000).toFixed(1)}L Su
- Bugün Alınan: ${totals.kcal} kcal | ${totals.protein}g P | ${totals.carbs}g K | ${totals.fat}g Y | ${(totals.waterMl / 1000).toFixed(2)}L Su
- 7 Gün Ort. Kalori: ${wk ? `${wk.avg} kcal` : "Henüz yok"}
- Bugünkü Öğünler: ${mealsTxt}
- Vitamin/mineral, tahmin (alınan/gereken): ${mikro.metin}
- En çok eksik kalan: ${mikro.eksik.join(", ") || "yok"}
${historyTxt ? `\nÖNCEKİ SOHBET:\n${historyTxt}` : ""}

SORU: ${q}

Türkçe, net, pratik, madde işaretli ve gereksiz uzatmadan (max 140 kelime) yanıt ver.`;

    const reply = await callGemini([{ text: prompt }], false, { preferLite: false, quick: true, maxOutputTokens: 520 });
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

// Ana ekrandaki öğün paneli açıkken form orada çizilir.
let ogunPaneli = () => false;
export function registerOgunPaneli(cb) { ogunPaneli = cb; }
export function renderBeslenme() {
  if (ogunPaneli()) return;
  const box = document.getElementById("beslenme-content");
  if (box) preserveInputsDuring(box, () => { box.innerHTML = renderBeslenmeHtml(); });
}

function renderBeslenmeHtml() {
  gunuTazele();
  const autoSync = syncNutritionTargetsFromBodyIfAuto();
  if (autoSync?.changed) saveLocal();
  const { day, totals } = getDayNutrition(nutritionDate);
  const taban = state.spor.nutrition.targets;
  const t = gunHedefi(nutritionDate);
  const pct = (v, g) => Math.min(100, Math.round((v / (g || 1)) * 100));
  const favs = state.spor.nutrition.favorites || [];
  const pg = getProfileGoal();
  const latestW = getLatestWeightRecord();
  const remKcal = Math.round((t.kcal || 0) - (totals.kcal || 0));
  const adim = pg.nazik ? sonrakiAdim(pg, getPlanWeightRecord()?.kg) : null;
  const goalBadge = pg.hafif
    ? `<span class="badge">🌿 Dengeli</span>`
    : pg.nazik
    ? (adim ? `<span class="badge green">${adim.bitti ? "🎯 Hedef kilondasın" : `🌟 Sıradaki adım ${adim.kg} kg`}</span>` : `<span class="badge">💪 Güç ve denge</span>`)
    : (pg.targetWeightKg
        ? `<span class="badge" style="background:rgba(16,185,129,0.15);color:#6ee7b7;border:1px solid rgba(16,185,129,0.3);">🎯 Hedef: ${pg.targetWeightKg} kg${latestW?.kg ? ` (Şu an ${latestW.kg})` : ""}</span>`
        : `<button class="btn btn-xs btn-ghost" style="padding:3px 8px;font-size:12px;" onclick="openTargetsModal()">🎯 Hedef Kilo & Kalori Ayarla</button>`);

  return `
    ${tabakHtml({ meals: day.meals || [], totals, hedef: t, iso: nutritionDate, bugun: nutritionDate === todayISO() })}
    <div class="card">
      <div class="al-mb-8 row">
        <div class="al-bold">🥗 Günlük Özet</div>
        <div style="display:flex;gap:6px;align-items:center;">
          <input type="date" value="${nutritionDate}" style="width:auto;margin:0;padding:5px 8px;font-size:12px;" onchange="changeNutritionDate(this.value)" />
          <button class="btn btn-xs btn-ghost" onclick="openTargetsModal('body')">⚙️</button>
        </div>
      </div>
      <div class="row" style="margin-bottom:10px;gap:6px;flex-wrap:wrap;">
        ${goalBadge}
        <span class="muted" style="font-size:12px;margin-left:auto;">${remKcal >= 0 ? `Kalan: <b>${remKcal} kcal</b>` : (pg.hafif || pg.nazik ? "" : `<span class="al-rose-txt">+${Math.abs(remKcal)} kcal fazla</span>`)}</span>
      </div>
      ${pg.autoUpdateOnWeight && latestW?.kg ? `<div class="al-fs-12-mb8 muted">⚖️ Hedefler son 7 günün ortalama kilosuna göre kendiliğinden ayarlanır (${getPlanWeightRecord().kg} kg)${pg.kcalAyar && !pg.hafif ? ` • kilo hızı ayarı ${pg.kcalAyar > 0 ? "+" : ""}${pg.kcalAyar} kcal` : ""}</div>` : ""}
      ${gunHedefHtml(t, pg)}
      <div class="grid-4">
        <div class="macro-box">
          <div class="macro-lbl">Kalori</div>
          <div class="macro-val">${totals.kcal}</div>
          <div class="al-fs-12 muted">/ ${t.kcal}</div>
          <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct(totals.kcal, t.kcal)}%;background:${pg.hafif || pg.nazik ? "#10b981" : (totals.kcal > t.kcal * 1.08 ? "#f43f5e" : "#3b82f6")};"></div></div>
        </div>
        <div class="macro-box">
          <div class="macro-lbl">Protein</div>
          <div class="al-green-txt macro-val">${totals.protein}g</div>
          <div class="al-fs-12 muted">/ ${t.protein}g</div>
          <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct(totals.protein, t.protein)}%;background:#10b981;"></div></div>
        </div>
        <div class="macro-box">
          <div class="macro-lbl">Karb</div>
          <div class="al-amber-txt macro-val">${totals.carbs}g</div>
          <div class="al-fs-12 muted">/ ${t.carbs}g</div>
          <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct(totals.carbs, t.carbs)}%;background:#f59e0b;"></div></div>
        </div>
        <div class="macro-box">
          <div class="macro-lbl">Yağ</div>
          <div class="al-rose-txt macro-val">${totals.fat}g</div>
          <div class="al-fs-12 muted">/ ${t.fat}g</div>
          <div class="mini-bar"><div class="mini-bar-fill" style="width:${pct(totals.fat, t.fat)}%;background:#f43f5e;"></div></div>
        </div>
      </div>

      ${(() => {
        const suH = bzDinamikSuHedefi(t.waterMl);
        const bildAcik = bzSuBildirimAcik();
        return `<div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.06);">
          <div class="al-mb-6 row">
            <span class="al-semi-13">💧 Su: ${(totals.waterMl / 1000).toFixed(2)} L <span class="muted">/ ${(suH.hedefMl / 1000).toFixed(1)} L${suH.bonus ? ` (+${suH.bonus} ml ${suH.sebep})` : ""}</span></span>
            <div style="display:flex;gap:5px;">
              <button class="btn btn-xs ${bildAcik ? "btn-cyan" : "btn-ghost"}" title="Akıllı su hatırlatma" onclick="bzSuBildirimToggle()">${bildAcik ? "🔔" : "🔕"}</button>
              <button class="btn btn-xs btn-ghost" onclick="addWater(-250)">-250</button>
              <button class="btn btn-xs btn-cyan" onclick="addWater(250)">+250 ml</button>
              <button class="btn btn-xs btn-cyan" onclick="addWater(500)">+500 ml</button>
            </div>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct(totals.waterMl, suH.hedefMl)}%;background:linear-gradient(90deg,#06b6d4,#3b82f6);"></div></div>
        </div>`;
      })()}

      ${(() => {
        const wk = getWeeklyAvgKcal();
        return `<div class="muted" style="font-size:12px;margin-top:10px;">${wk ? `📊 Dünden geriye ${wk.days} günün ortalaması: <b>${wk.avg}</b> / ${taban.kcal} kcal` : "📊 Haftalık ortalama öğün girdikçe oluşur"}</div>${bzOzetHapHtml()}`;
      })()}
    </div>

    ${ogunGirisHtml(favs)}
    ${ogunListeHtml(day)}
    ${mutfakHtml()}
    ${mikroKartHtml(nutritionDate, kisiTuru(pg))}
    ${miaHtml(pg.hafif)}
    ${cesitHtml()}`;
}

function miaHtml(hafif) {
  const ctx = getCoachContextForDate(nutritionDate);
  scheduleNutritionCoachIfStale(nutritionDate);
  const c = readCoachCache()[`${ctx.profile}|${nutritionDate}`];
  const hasData = ctx.meals.length > 0 || ctx.waterMl >= 250;
  // Günün otomatik yorumu ile sohbet aynı kartta: iki ayrı "AI koç" aynı şeyi iki kez söylemesin.
  const yorum = !hasData ? "" : (c ? `
      <div style="font-size:12.5px;line-height:1.5;margin-bottom:10px;">
        ${c.summary ? `<div>${escapeHtml(c.summary)}</div>` : ""}
        ${c.focus ? `<div style="color:#c4b5fd;">🎯 ${escapeHtml(c.focus)}</div>` : ""}
        ${c.nextMeal ? `<div style="margin-top:5px;padding:7px 9px;border-radius:10px;background:rgba(255,255,255,0.05);">🍽️ <b>Sıradaki:</b> ${escapeHtml(c.nextMeal)}</div>` : ""}
      </div>` : `<div class="al-fs-12-mb8 muted">⏳ Bugünkü öğünlerin değerlendiriliyor...</div>`);
  return `
    <div class="card" style="border-color:rgba(16,185,129,0.38);background:rgba(16,185,129,0.05);">
      <div class="al-mb-6 row">
        <div>
          <div class="al-bold-14">🥗 Dyt. Mia <span class="badge" style="font-size:12px;background:rgba(16,185,129,0.18);color:#6ee7b7;">${hafif ? "Diyetisyen" : "Spor Diyetisyeni"}</span></div>
        </div>
        <div style="display:flex;gap:5px;">${hasData ? `<button class="btn btn-xs btn-ghost" onclick="refreshNutritionCoach(true)" ${coachAiBusy ? "disabled" : ""} title="Yorumu yenile">${coachAiBusy ? "⏳" : "🔄"}</button>` : ""}
        ${ensureMiaChat().length ? `<button class="btn btn-xs btn-ghost" onclick="clearDytMiaChat()" title="Sohbeti temizle">🗑️</button>` : ""}</div>
      </div>
      ${yorum}
      <div class="chip-row" style="margin-bottom:8px;gap:5px;">
        ${(hafif
          ? ["🍽️ Ne yesem?", "🍫 Atıştırmalık", "⏱️ Hızlı yemek", "💧 Su ve düzen"]
          : ["🍽️ Ne yesem?", "🏋️ Antrenman Öğünü", "🍽️ Dışarıda Seçim", "💧 Su & Tuz"]
        ).map((lbl, i) => `<button class="btn btn-xs btn-ghost" style="font-size:12px;padding:4px 8px;" ${dytMiaBusy ? "disabled" : ""} onclick="askDytMiaQuick(${i})">${lbl}</button>`).join("")}
      </div>
      ${ensureMiaChat().length ? `
        <div style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;margin-bottom:8px;padding-right:2px;">
          ${ensureMiaChat().slice(-6).map(m => `
            <div style="padding:7px 9px;border-radius:10px;font-size:12px;line-height:1.45;white-space:pre-wrap;${m.role === "user"
              ? "background:rgba(59,130,246,0.16);border:1px solid rgba(59,130,246,0.3);align-self:flex-end;max-width:88%;"
              : "background:rgba(15,23,42,0.65);border:1px solid rgba(16,185,129,0.28);align-self:flex-start;max-width:96%;"}">
              ${m.role === "assistant" ? `<b style="color:#6ee7b7;font-size:12px;">🥗 Dyt. Mia</b><br>` : ""}${escapeHtml(m.text)}
            </div>`).join("")}
          ${dytMiaBusy ? `<div class="muted" style="font-size:12px;padding:4px;">⏳ Dyt. Mia verilerini inceleyip yazıyor...</div>` : ""}
        </div>` : (dytMiaBusy ? `<div class="al-fs-12-mb8 muted">⏳ Dyt. Mia verilerini inceleyip yazıyor...</div>` : "")}
      <div class="al-gap-6 row">
        <input id="dytMiaInput" type="text" placeholder="${hafif ? "Dyt. Mia'ya sor (örn. akşam ne yiyeyim?)" : "Dyt. Mia'ya sor (örn. kalan proteini nasıl kapatayım?)"}" style="margin:0;flex:1;font-size:12px;" onkeydown="if(event.key==='Enter'){event.preventDefault();askDytMia();}" />
        <button class="btn btn-sm btn-green" ${dytMiaBusy ? "disabled" : ""} onclick="askDytMia()">${dytMiaBusy ? "..." : "Sor"}</button>
      </div>
    </div>`;
}

export function ogunGirisHtml(favs = state.spor.nutrition.favorites || []) {
  return `${ogunZekaHtml()}
    <div class="card">
      <div class="al-mb-8 row">
        <div class="al-bold">🍽️ Ne yedin?</div>
        <div style="display:flex;gap:5px;">
          <button class="btn btn-xs btn-ghost" onclick="copyYesterdayMeals()">📋 Dünü kopyala</button>
          <button class="btn btn-xs btn-ghost" onclick="quickAddProteinShake()">+25g Shake</button>
        </div>
      </div>
      <textarea id="mealTextInput" rows="2" placeholder="Karnıyarık, 1 ankara simidi, 1 kibrit kutusu peynir. Fotoğraf da olur." oninput="setMealDraftText(this.value)">${escapeHtml(mealDraftText)}</textarea>
      <div id="mealSmartSuggest"></div>
      <div id="mealPhotoPreview">${pendingMealImageBase64 ? `<div class="row" style="margin-bottom:8px;background:rgba(16,185,129,0.12);padding:6px 10px;border-radius:10px;"><span class="al-fs-12">📸 Fotoğraf hazır (AI analizine eklenecek)</span><button class="btn btn-xs btn-ghost" onclick="clearMealPhoto()">Kaldır</button></div>` : ""}</div>
      <div class="row" style="gap:6px;flex-wrap:wrap;">
        <button class="btn btn-sm btn-cyan" onclick="openBarcodeScanner()" ${mealAiBusy ? "disabled" : ""}>📷 Barkod Tara</button>
        <label class="al-pointer btn btn-sm btn-ghost" title="Kamerayla Çek">
          📸 Kamera
          <input id="mealPhotoCameraInput" type="file" accept="image/*" capture="environment" style="display:none;" onchange="handleMealPhotoSelect(event)" ${mealAiBusy ? "disabled" : ""} />
        </label>
        <label class="al-pointer btn btn-sm btn-ghost" title="Galeriden Seç">
          🖼️ Galeri
          <input id="mealPhotoInput" type="file" accept="image/*" style="display:none;" onchange="handleMealPhotoSelect(event)" ${mealAiBusy ? "disabled" : ""} />
        </label>
        <button class="btn btn-sm btn-purple" style="flex:1 1 130px;white-space:nowrap;" onclick="analyzeAndAddMeal()" ${mealAiBusy ? "disabled" : ""}>${mealAiBusy ? "⏳ Hesaplanıyor..." : "✨ Hesapla & Ekle"}</button>
      </div>
      ${ikiTabakHtml(Boolean(pendingMealImageBase64))}
      <div id="mealAiStatus">${mealAiStatusHtml}</div>
      ${isirikHtml()}
      <div style="margin-top:10px;text-align:right;">
        <button class="btn btn-xs btn-ghost" onclick="toggleManualMealBox()">+ Manuel Makro Gir</button>
      </div>
      <div id="manualMealBox" class="hidden" style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);">
        <input id="manMealName" placeholder="Öğün adı" />
        <div class="grid-4">
          <input id="manMealKcal" inputmode="decimal" placeholder="kcal" />
          <input id="manMealProt" inputmode="decimal" placeholder="P (g)" />
          <input id="manMealCarb" inputmode="decimal" placeholder="K (g)" />
          <input id="manMealFat" inputmode="decimal" placeholder="Y (g)" />
        </div>
        <button class="al-w-full btn btn-sm btn-green" onclick="addManualMeal()">Manuel Kaydet</button>
      </div>
      ${favs.length ? `
      <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.06);">
        <div class="muted" style="font-size:12px;margin-bottom:6px;">⭐ Favoriler, tek dokunuş</div>
        <div class="al-mb-0 chip-row">
          ${favs.map(f => `
            <div class="chip" style="display:inline-flex;align-items:center;gap:6px;" onclick="addFavoriteMeal(${f.id})">
              <span>+ ${escapeHtml(f.name)} (${f.kcal} kcal)</span>
              <span style="color:#fda4af;font-weight:700;padding-left:4px;" onclick="event.stopPropagation();removeFavoriteMeal(${f.id})">×</span>
            </div>`).join("")}
        </div>
      </div>` : ""}
    </div>`;
}

function duzenHtml(m) {
  const alan = (id, ad, v) => `<label class="al-fs-12 muted">${ad}<input id="${id}" type="text" inputmode="decimal" value="${v}" style="margin:2px 0 0;padding:7px 8px;" /></label>`;
  return `<div class="section-box" style="margin:4px 0 8px;padding:10px;">
    <input class="al-mb-6" id="edAd" type="text" value="${escapeHtml(m.name)}" />
    <button class="btn btn-sm btn-purple" style="width:100%;margin-bottom:8px;" onclick="recalcMeal(${m.id})" ${duzenBusy ? "disabled" : ""}>${duzenBusy ? "⏳ Hesaplanıyor..." : "✨ Bu ada göre yeniden hesapla"}</button>
    <div class="al-gap-6 grid-4">${alan("edKcal", "kcal", m.kcal)}${alan("edP", "Protein", m.protein)}${alan("edK", "Karb", m.carbs)}${alan("edY", "Yağ", m.fat)}</div>
    <div class="al-gap-6-mt8 row">
      <button class="al-flex-1 btn btn-sm btn-ghost" onclick="editMeal(${m.id})">Vazgeç</button>
      <button class="al-flex-1 btn btn-sm btn-green" onclick="saveMealEdit(${m.id})">Kaydet</button>
    </div>
  </div>`;
}

function paylasHtml(m) {
  const es = profileDisplayName(partnerProfileId());
  return `<div class="section-box" style="margin:4px 0 8px;padding:9px 10px;">
    <div style="font-size:12px;margin-bottom:6px;">👫 ${es} ne kadar yedi?</div>
    <div class="al-m-0 chip-row">${[[0.5, "Yarısı kadar"], [0.75, "Biraz az"], [1, "Aynısı"], [1.25, "Biraz fazla"], [1.5, "Bir buçuk katı"]].map(([o, ad]) => `<div class="chip" onclick="eseGonder(${m.id}, ${o})">${ad}</div>`).join("")}</div>
  </div>`;
}

function ogunListeHtml(day) {
  return `
    <div class="card">
      <div style="font-weight:700;margin-bottom:6px;">${nutritionDate === todayISO() ? "Bugünün öğünleri" : "O günün öğünleri"} (${(day.meals || []).length})</div>
      ${(day.meals || []).length ? day.meals.map(m => {
        const portion = detectMealPortion(m);
        return `
        <div class="list-item" style="display:block;">
          <div style="font-weight:600;font-size:14px;">${escapeHtml(m.name)} <span class="muted" style="font-weight:400;">${m.time || ""}</span></div>
          <div class="muted" style="margin-top:2px;"><b>${m.kcal} kcal</b> • P: ${m.protein}g • K: ${m.carbs}g • Y: ${m.fat}g</div>
          ${m.note ? `<div class="muted" style="font-size:12px;">${escapeHtml(m.note)}</div>` : ""}
          <div class="row" style="margin-top:6px;gap:6px;">
            ${portion ? `
              <div style="display:inline-flex;align-items:center;gap:2px;background:rgba(167,139,250,0.12);border:1px solid rgba(167,139,250,0.32);border-radius:999px;padding:2px 3px;">
                <button class="btn btn-xs btn-ghost" style="min-width:28px;height:26px;padding:0;border-radius:999px;font-weight:800;font-size:14px;" title="Yarım ${escapeHtml(portion.unit)} azalt" onclick="adjustMealQty(${m.id}, -0.5)" ${portion.qty - 0.5 <= 0 ? "disabled" : ""}>−</button>
                <span style="font-size:12px;font-weight:700;padding:0 6px;color:#e9d5ff;white-space:nowrap;">${portion.qty.toLocaleString("tr-TR")} ${escapeHtml(portion.unit)}</span>
                <button class="btn btn-xs btn-ghost" style="min-width:28px;height:26px;padding:0;border-radius:999px;font-weight:800;font-size:14px;color:#6ee7b7;" title="Yarım ${escapeHtml(portion.unit)} artır" onclick="adjustMealQty(${m.id}, 0.5)">+</button>
              </div>` : ""}
            <div style="display:flex;gap:5px;flex-shrink:0;margin-left:auto;">
              <button class="btn btn-xs ${paylasilan === m.id ? "btn-cyan" : "btn-ghost"}" title="İkimiz de yedik" onclick="togglePaylas(${m.id})">👫</button>
              <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editMeal(${m.id})">✏️</button>
              <button class="btn btn-xs btn-ghost" title="Favorilere Ekle" onclick="saveMealAsFavorite(${m.id})">⭐</button>
              <button class="btn btn-xs btn-ghost" title="Sil" onclick="deleteMeal(${m.id})">✕</button>
            </div>
          </div>
        </div>
        ${paylasilan === m.id ? paylasHtml(m) : ""}
        ${duzenlenen === m.id ? duzenHtml(m) : ""}`;
      }).join("") : `<div class="muted">Bu tarih için henüz öğün eklenmedi.</div>`}
    </div>`;
}

let cesitAcik = false;
export function setCesitAcik(v) { cesitAcik = !!v; }
function cesitHtml() {
  const div = analyzeFoodDiversity14d();
  if (div.totalMeals < 2) return "";
  const scoreColor = div.score >= 70 ? "#6ee7b7" : (div.score >= 45 ? "#fcd34d" : "#fda4af");
  return `
    <details class="card" ${cesitAcik ? "open" : ""} ontoggle="setCesitAcik(this.open)">
      <summary class="al-pointer-bold-135">🍲 14 günlük çeşitlilik • <span style="color:${scoreColor};">${div.score}/100</span></summary>
      <div style="display:flex;flex-wrap:wrap;gap:5px;margin:10px 0 8px;">
        ${FOOD_GROUPS.map(g => {
          const cnt = div.groupCounts[g.id] || 0;
          return `<span class="badge ${cnt > 0 ? "green" : ""}" style="font-size:12px;opacity:${cnt > 0 ? "1" : "0.48"};">${g.icon} ${g.label} • ${cnt}</span>`;
        }).join("")}
      </div>
      <div style="font-size:12px;color:${div.missing.length ? "#fde68a" : "#6ee7b7"};">${div.missing.length ? `Hiç yemediğin: <b>${div.missing.map(g => g.label).join(", ")}</b>` : "Bütün temel gruplardan yemişsin."}</div>
      ${div.repeated.length ? `<div class="muted" style="font-size:12px;margin-top:4px;">🔁 Sık tekrarlanan: ${div.repeated.slice(0, 2).map(([k, c]) => `${escapeHtml(k)} (${c} kez)`).join(", ")}</div>` : ""}
    </details>`;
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
    ...(prod.kaynak ? { kaynak: prod.kaynak } : {}),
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
        ? `Kamera izni kapalı. iPhone <b>Settings → Apps → Safari → Camera → Allow</b> açıp <b>Tekrar Dene</b>'ye bas, ya da <b>📸 Barkod Çek</b> ile doğrudan fotoğraf çek.`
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
      sourceLabel: cached.kaynak === "ai" ? "✨ AI tahmini (ortak hafıza), paketten kontrol et" : "🏠 Ortak Hafıza",
      ...(cached.kaynak ? { kaynak: cached.kaynak } : {})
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
            ${foundName ? `<button class="btn btn-sm btn-cyan" style="width:100%;margin-bottom:6px;" data-ad="${escapeHtml(foundName)}" onclick="estimateBarcodeProductWithAI(this.dataset.ad)">✨ AI ile Bu Ürünü Tahmin Et</button>` : ""}
            <button class="al-w-full btn btn-xs btn-ghost" onclick="startBarcodeCamera()">🔄 Tekrar Barkod Tara</button>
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
    if (resultEl) resultEl.innerHTML = `<button class="al-w-full btn btn-sm btn-ghost" onclick="startBarcodeCamera()">🔄 Tekrar Dene</button>`;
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
      sourceLabel: "✨ AI Tahmini",
      kaynak: "ai"
    };
    if (statusEl) statusEl.textContent = "✅ AI tahmini hazır. Kontrol edip eklersen ortak hafızaya yazılır.";
    renderBarcodeProductCard();
  } catch (err) {
    if (statusEl) statusEl.textContent = "❌ Tahmin başarısız: " + (err.message || "");
    if (resultEl) resultEl.innerHTML = `<button class="al-w-full btn btn-sm btn-ghost" onclick="startBarcodeCamera()">🔄 Tekrar Dene</button>`;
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
        <div class="al-flex-1-min0">
          <input id="barcodeNameInput" type="text" value="${escapeHtml(p.name)}" oninput="updateBarcodeName(this.value)" style="margin:0 0 4px 0;padding:4px 8px;font-weight:700;font-size:13.5px;width:100%;" />
          <div class="al-fs-12 muted">100g: ${p.per100.kcal} kcal • P:${p.per100.protein}g • K:${p.per100.carbs}g • Y:${p.per100.fat}g${p.sourceLabel ? ` • ${escapeHtml(p.sourceLabel)}` : ""}</div>
        </div>
      </div>

      <div class="al-mb-8 row">
        <span style="font-size:12px;font-weight:600;">Miktar (g / ml):</span>
        <input id="barcodeGramsInput" type="number" inputmode="decimal" value="${g}" style="width:96px;margin:0;text-align:center;font-weight:700;" oninput="updateBarcodeGrams(this.value)" />
      </div>
      <div class="al-mb-10 chip-row">
        ${[30, 50, 100, 150, 200].map(v => `<div class="chip ${g === v ? 'active' : ''}" onclick="setBarcodeGramsPreset(${v})">${v}g</div>`).join("")}
      </div>

      <div id="barcodeLiveMacros" class="al-mb-10 grid-4">
        <div class="macro-box"><div class="macro-lbl">Kalori</div><div class="macro-val">${kcal}</div></div>
        <div class="macro-box"><div class="macro-lbl">Protein</div><div class="al-green-txt macro-val">${prot}g</div></div>
        <div class="macro-box"><div class="macro-lbl">Karb</div><div class="al-amber-txt macro-val">${carb}g</div></div>
        <div class="macro-box"><div class="macro-lbl">Yağ</div><div class="al-rose-txt macro-val">${fat}g</div></div>
      </div>

      <div class="al-gap-6 row">
        <button class="al-flex-1 btn btn-sm btn-green" onclick="confirmBarcodeMeal(false)">✅ Öğüne Ekle</button>
        <button class="btn btn-sm btn-ghost" title="Öğüne ekle ve favoriye kaydet" onclick="confirmBarcodeMeal(true)">⭐ + Favori</button>
      </div>
      <div class="al-gap-6 row" style="margin-top:6px;">
        <button class="al-flex-1 btn btn-xs btn-ghost" onclick="startBarcodeCamera()">📷 Başka Barkod Tara</button>
        <button class="btn btn-xs btn-cyan" onclick="bzBarkodKiyasAktif()">⚖️ Karşılaştır</button>
      </div>
    </div>`;
  bzBarkodKiyasCiz(p);
}
export function bzBarkodKiyasAktif() {
  if (currentBarcodeProduct) bzBarkodKiyasBaslat(currentBarcodeProduct);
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
      <div class="macro-box"><div class="macro-lbl">Protein</div><div class="al-green-txt macro-val">${Math.round(p.protein * mult * 10) / 10}g</div></div>
      <div class="macro-box"><div class="macro-lbl">Karb</div><div class="al-amber-txt macro-val">${Math.round(p.carbs * mult * 10) / 10}g</div></div>
      <div class="macro-box"><div class="macro-lbl">Yağ</div><div class="al-rose-txt macro-val">${Math.round(p.fat * mult * 10) / 10}g</div></div>`;
  }
}

export function confirmBarcodeMeal(alsoFav = false) {
  if (!currentBarcodeProduct) return;
  const g = Number(currentBarcodeProduct.grams) || 0;
  if (!(g > 0)) { showToast("Kaç gram olduğunu yaz.", { type: "error" }); return; }
  const mult = g / 100;
  const p = currentBarcodeProduct.per100;
  const kcal = Math.round(p.kcal * mult);
  const protein = Math.round(p.protein * mult);
  const carbs = Math.round(p.carbs * mult);
  const fat = Math.round(p.fat * mult);
  const mealName = `${currentBarcodeProduct.name} (${g}g)`;

  // Sayısal barkod varsa ortak hafızaya kaydet/güncelle (bir dahaki sefer 0 ms)
  saveToSharedBarcodeCache(currentBarcodeProduct);

  gunuTazele();
  if (alsoFav) {
    const favs = state.spor.nutrition.favorites;
    if (!favs.some(f => f.name.toLowerCase() === mealName.toLowerCase())) {
      favs.unshift({ id: Date.now() + 1, name: mealName, kcal, protein, carbs, fat });
    }
  }
  ogunEkle({ name: mealName, kcal, protein, carbs, fat, note: `Barkod: ${currentBarcodeProduct.code}`, source: "barcode" });
  closeBarcodeScanner();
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
          sourceLabel: "✨ AI Etiket"
        };
        if (statusEl) statusEl.textContent = "✅ Etiket AI ile okundu. Değerleri ve gramajı kontrol edip ekle.";
        renderBarcodeProductCard();
      } catch (err) {
        if (statusEl) statusEl.textContent = "❌ Etiket okunamadı: " + (err.message || "Gemini API anahtarını kontrol et.");
        if (resultEl) resultEl.innerHTML = `<button class="al-w-full btn btn-sm btn-ghost" onclick="startBarcodeCamera()">🔄 Tekrar Dene</button>`;
      }
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
  event.target.value = "";
}
