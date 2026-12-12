import { state, saveLocal, todayISO, escapeHtml } from "./state.js?v=3.5";
import { callGemini, extractJsonObject } from "./gemini.js?v=3.5";
import { pushPersonalToCloud } from "./firebase.js?v=3.5";
import { showToast } from "./ui.js?v=3.5";

let nutritionDate = todayISO();
let pendingMealImageBase64 = null;
let pendingMealImageMime = "image/jpeg";
let onAfterNutritionChange = () => {};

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
  if (!hits) return { name: text, kcal: 350, protein: 20, carbs: 35, fat: 12, note: "Genel tahmin (Gemini anahtarıyla tam analiz)" };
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
    showToast("Ne yediğini yaz veya fotoğraf ekle", { type: "error" });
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
  showToast(`Öğün eklendi (${result.kcal} kcal)`, { type: "success" });
  onAfterNutritionChange();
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
  showToast("Manuel öğün kaydedildi", { type: "success" });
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
  const { day, totals } = getDayNutrition(nutritionDate);
  const t = state.spor.nutrition.targets;
  const pct = (v, g) => Math.min(100, Math.round((v / (g || 1)) * 100));
  const favs = state.spor.nutrition.favorites || [];

  return `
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
}
