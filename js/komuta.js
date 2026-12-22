import {
  state, saveLocal, todayISO, getStartOfWeekISO, profileDisplayName, escapeHtml
} from "./state.js?v=8.14.1";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.14.1";
import { pushSharedToCloud, pushPersonalToCloud } from "./firebase.js?v=8.14.1";
import { getWeeklyStats } from "./spor.js?v=8.14.1";
import { getHaftaRaporu } from "./program.js?v=8.14.1";
import { getDayNutrition, ogunEkle } from "./beslenme.js?v=8.14.1";
import { yerelTahmin } from "./mikro.js?v=8.14.1";
import { showToast } from "./ui.js?v=8.14.1";
import { detectAisle, getPendingTasks } from "./liste.js?v=8.14.1";
import { getUpcomingEvAlerts } from "./ev.js?v=8.14.1";
import { getUpcomingEventAlerts } from "./etkinlik.js?v=8.14.1";

let pendingActions = [];
let onRefreshAll = () => {};

export function registerKomutaHook(cb) {
  onRefreshAll = cb;
}

function addDaysISO(baseIso, delta) {
  const d = new Date(baseIso + "T12:00:00");
  d.setDate(d.getDate() + delta);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

const makrolar = (t) => (t ? { kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat } : { kcal: 350, protein: 15, carbs: 35, fat: 12 });

// Local rule-based fallback when Gemini key is absent
function parseCommandLocally(text) {
  const today = todayISO();
  const tomorrow = addDaysISO(today, 1);
  const parts = text.split(/[,.;\n]+|\bve\b/i).map(s => s.trim()).filter(Boolean);
  const actions = [];
  parts.forEach(p => {
    const l = p.toLowerCase();
    const date = l.includes("yarın") || l.includes("yarin") ? tomorrow : today;
    const assignee = l.includes("zeynep") ? "Zeynep" : l.includes("alperen") ? "Alperen" : "İkimiz";
    if (/(yedim|içtim|kahvaltı|öğle|akşam yemeği|tavuk|pilav|yumurta|salata|somon|protein)/i.test(l)) {
      actions.push({ type: "yemek", text: p, ...makrolar(yerelTahmin(p)), date: today });
    } else if (/(market|alalım|alınacak|süt|ekmek|domates|yoğurt|peynir|muz|yumurta|deterjan|al\b)/i.test(l)) {
      const clean = p.replace(/(marketten|alalım|alınacak|al\b|yarın)/gi, "").trim() || p;
      actions.push({ type: "alisveris", text: clean, date });
    } else if (/(konser|tiyatro|rezervasyon|bilet|randevu|maç)/i.test(l)) {
      actions.push({ type: "etkinlik", text: p, date, time: "20:00", venue: "" });
    } else {
      actions.push({ type: "gorev", text: p, date, assignee });
    }
  });
  return actions;
}

let voiceRec = null;
let voiceListening = false;

export function toggleVoiceCommand() {
  const inp = document.getElementById("aiCommandInput");
  const micBtn = document.getElementById("aiVoiceBtn");
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (voiceListening && voiceRec) {
    try { voiceRec.stop(); } catch {}
    voiceListening = false;
    if (micBtn) { micBtn.textContent = "🎙️"; micBtn.classList.remove("btn-danger"); micBtn.classList.add("btn-cyan"); }
    return;
  }

  if (!SR) {
    if (inp) inp.focus();
    showToast("Tarayıcı canlı mikrofon desteklemiyor — iPhone klavyesindeki 🎤 dikte tuşuna basıp konuşabilirsin!", { type: "info", duration: 4500 });
    return;
  }

  try {
    voiceRec = new SR();
    voiceRec.lang = "tr-TR";
    voiceRec.continuous = true;
    voiceRec.interimResults = true;
    const baseText = (inp?.value || "").trim();

    voiceRec.onstart = () => {
      voiceListening = true;
      if (micBtn) { micBtn.textContent = "⏹️"; micBtn.classList.remove("btn-cyan"); micBtn.classList.add("btn-danger"); }
      showToast("🎙️ Dinliyorum... Aklındakileri tek seferde söyle, bitince ⏹️'a bas.", { type: "info" });
    };
    voiceRec.onresult = (ev) => {
      let transcript = "";
      for (let i = 0; i < ev.results.length; i++) {
        transcript += ev.results[i][0].transcript;
      }
      if (inp) inp.value = (baseText ? baseText + " " : "") + transcript.trim();
    };
    voiceRec.onerror = () => {
      voiceListening = false;
      if (micBtn) { micBtn.textContent = "🎙️"; micBtn.classList.remove("btn-danger"); micBtn.classList.add("btn-cyan"); }
      showToast("Mikrofon izni alınamadı — iPhone klavye diktesini kullanabilirsin.", { type: "info" });
    };
    voiceRec.onend = () => {
      voiceListening = false;
      if (micBtn) { micBtn.textContent = "🎙️"; micBtn.classList.remove("btn-danger"); micBtn.classList.add("btn-cyan"); }
      if (inp && inp.value.trim()) runAiCommand();
    };
    voiceRec.start();
  } catch {
    if (inp) inp.focus();
    showToast("Sesli giriş başlatılamadı; klavye diktesini kullanabilirsin.", { type: "info" });
  }
}

export async function runAiCommand() {
  const inp = document.getElementById("aiCommandInput");
  const prevBox = document.getElementById("aiCommandPreview");
  const btn = document.getElementById("aiCommandBtn");
  const text = (inp ? inp.value : "").trim();
  if (!text) return;

  if (btn) { btn.disabled = true; btn.textContent = "..."; }
  if (prevBox) prevBox.innerHTML = `<div class="muted" style="margin-top:8px;">🤖 Komut ayrıştırılıyor...</div>`;

  const today = todayISO();
  let actions = null;

  if (state.config.geminiKey) {
    try {
      const prompt = `Kullanıcı ArslanLife kişisel uygulamasının AI Komuta Merkezine şu cümleyi yazdı/dikte etti:
"${text}"
Bugünün tarihi: ${today}. Kullanıcılar: Alperen, Zeynep, İkimiz.
Bu cümledeki her bir isteği ilgili modüle ayır. Desteklenen türler:
- "alisveris": Alınacak market ürünü (text, date YYYY-MM-DD)
- "gorev": Ortak yapılacak görev (text, date YYYY-MM-DD, assignee: "Alperen"|"Zeynep"|"İkimiz")
- "backlog": Ortak tarihsiz görev/fikir (text, assignee)
- "kisisel_not": Bana özel not/fikir (text, tag: "App Fikri"|"İş"|"Kişisel")
- "kisisel_gorev": Bana özel iş/kişisel görev (text, tag: "İş"|"Kişisel")
- "yemek": Yenilen öğün (text, kcal, protein, carbs, fat — gerçekçi tahmin)
- "su": İçilen su (text: "500 ml su", ml: 500)
- "harcama": Yapılan harcama (text: yer/açıklama, amount: sayı TL, cat: "Market"|"Yemek"|"Ulaşım"|"Fatura"|"Eğlence"|"Diğer", date YYYY-MM-DD)
- "etkinlik": Konser/rezervasyon/randevu (text, date YYYY-MM-DD, time HH:MM, venue)
- "ozel_gun": Doğum günü/yıldönümü (text: isim, kind: "Doğum Günü"|"Yıldönümü"|"Özel Gün", date YYYY-MM-DD, giftIdea)
SADECE şu JSON formatında yanıt ver:
{"actions":[{"type":"alisveris","text":"Süt","date":"${today}"}]}`;
      const raw = await callGemini([{ text: prompt }], true);
      const parsed = extractJsonObject(raw);
      actions = Array.isArray(parsed) ? parsed : (parsed.actions || []);
    } catch (e) {
      console.warn("AI command fallback:", e);
    }
  }

  if (!actions || !actions.length) {
    actions = parseCommandLocally(text);
  }

  pendingActions = actions;
  if (btn) { btn.disabled = false; btn.textContent = "Dağıt"; }
  renderCommandPreview();
}

function typeLabel(t) {
  if (t === "alisveris") return "🛒 Alışveriş";
  if (t === "gorev") return "✅ Ortak Görev";
  if (t === "backlog") return "📋 Backlog";
  if (t === "kisisel_not") return "📝 Bana Özel Not";
  if (t === "kisisel_gorev") return "🔒 Kişisel Görev";
  if (t === "yemek") return "🥗 Beslenme";
  if (t === "su") return "💧 Su";
  if (t === "harcama") return "💳 Harcama";
  if (t === "etkinlik") return "🎟️ Etkinlik";
  if (t === "ozel_gun") return "🎁 Özel Gün";
  return "📌 Kayıt";
}

function renderCommandPreview() {
  const prevBox = document.getElementById("aiCommandPreview");
  if (!prevBox) return;
  if (!pendingActions.length) { prevBox.innerHTML = ""; return; }

  prevBox.innerHTML = `
    <div style="margin-top:8px;">
      ${pendingActions.map((a, i) => `
        <div class="cmd-item">
          <div style="flex:1;min-width:0;">
            <span class="badge" style="font-size:10px;margin-right:4px;">${typeLabel(a.type)}</span>
            <b>${escapeHtml(a.text)}</b>
            <span class="muted">
              ${a.type === "yemek" ? ` • ${a.kcal || 0} kcal, ${a.protein || 0}g P` : ""}
              ${a.type === "harcama" ? ` • ${Number(a.amount || 0).toLocaleString("tr-TR")} ₺ (${escapeHtml(a.cat || "Diğer")})` : ""}
              ${a.type === "su" ? ` • +${Number(a.ml || 250)} ml` : ""}
              ${a.tag ? ` • ${escapeHtml(a.tag)}` : ""}
              ${a.assignee ? ` • ${escapeHtml(a.assignee)}` : ""}
              ${a.date ? ` • ${escapeHtml(a.date)}` : ""}
            </span>
          </div>
          <button class="btn btn-xs btn-ghost" onclick="removePendingCommand(${i})">✕</button>
        </div>`).join("")}
      <div class="row" style="margin-top:8px;">
        <button class="btn btn-xs btn-ghost" onclick="clearPendingCommands()">İptal</button>
        <button class="btn btn-sm btn-green" style="flex:1;" onclick="confirmAiCommands()">✅ Onayla & Modüllere Dağıt (${pendingActions.length})</button>
      </div>
    </div>`;
}

export function removePendingCommand(idx) {
  pendingActions.splice(idx, 1);
  renderCommandPreview();
}

export function clearPendingCommands() {
  pendingActions = [];
  renderCommandPreview();
}

export async function confirmAiCommands() {
  if (!pendingActions.length) return;
  let touchedShared = false;
  let touchedPersonal = false;
  const baseNow = Date.now();

  pendingActions.forEach((a, idx) => {
    const id = baseNow + idx;
    const date = a.date || todayISO();
    if (a.type === "alisveris") {
      if (!state.shared.alisveris[date]) state.shared.alisveris[date] = [];
      state.shared.alisveris[date].push({ id, updatedAt: id, text: a.text, aisle: detectAisle(a.text), done: false });
      touchedShared = true;
    } else if (a.type === "gorev") {
      if (!state.shared.gorev[date]) state.shared.gorev[date] = [];
      state.shared.gorev[date].push({ id, updatedAt: id, text: a.text, assignee: a.assignee || "İkimiz", done: false });
      touchedShared = true;
    } else if (a.type === "backlog") {
      state.shared.backlog.unshift({ id, updatedAt: id, text: a.text, assignee: a.assignee || "İkimiz", done: false });
      touchedShared = true;
    } else if (a.type === "yemek") {
      // Kalori gelmediyse uydurma sabit sayı yerine yerel besin tablosu kullanılır.
      const yerel = Number(a.kcal) > 0 ? null : yerelTahmin(a.text);
      const deger = (k, v) => Math.round(Number(yerel ? yerel[k] : a[k]) || v);
      ogunEkle({
        name: a.text, kcal: deger("kcal", 350), protein: deger("protein", 15), carbs: deger("carbs", 35), fat: deger("fat", 12),
        ...(Number(a.kcal) > 0 || yerel ? {} : { note: "Kaba tahmin, ✏️ ile düzeltebilirsin" }),
        source: "ai-cmd"
      }, todayISO(), { sessiz: true });
      touchedPersonal = true;
    } else if (a.type === "kisisel_not") {
      if (!Array.isArray(state.personalNotes)) state.personalNotes = [];
      state.personalNotes.unshift({
        id, updatedAt: id, text: a.text, tag: a.tag || "Kişisel", createdAt: todayISO()
      });
      touchedPersonal = true;
    } else if (a.type === "kisisel_gorev") {
      if (!Array.isArray(state.personalTasks)) state.personalTasks = [];
      state.personalTasks.unshift({
        id, updatedAt: id, text: a.text, tag: a.tag || "İş", done: false, createdAt: todayISO()
      });
      touchedPersonal = true;
    } else if (a.type === "su") {
      const { day } = getDayNutrition(todayISO());
      day.waterMl = Math.max(0, (day.waterMl || 0) + (Math.round(Number(a.ml)) || 250));
      touchedPersonal = true;
    } else if (a.type === "harcama") {
      if (!Array.isArray(state.shared.expenses)) state.shared.expenses = [];
      state.shared.expenses.unshift({
        id, updatedAt: id, date, merchant: a.text,
        amount: Math.max(0, Number(a.amount) || 0),
        cat: a.cat || "Diğer", who: profileDisplayName(), source: "ai-cmd"
      });
      touchedShared = true;
    } else if (a.type === "ozel_gun") {
      if (!Array.isArray(state.shared.specialDays)) state.shared.specialDays = [];
      const parts = String(date).split("-");
      const monthDay = parts.length >= 3 ? `${parts[1]}-${parts[2]}` : "";
      if (monthDay) {
        state.shared.specialDays.unshift({
          id, updatedAt: id, name: a.text, kind: a.kind || "Doğum Günü",
          monthDay, year: null, giftIdea: a.giftIdea || "", deleted: false
        });
        touchedShared = true;
      }
    } else if (a.type === "etkinlik") {
      state.shared.events.unshift({
        id, updatedAt: id, title: a.text, date, time: a.time || "20:00",
        venue: a.venue || "", cat: "Etkinlik", note: "AI Komuta ile eklendi"
      });
      touchedShared = true;
    }
  });

  pendingActions = [];
  const inp = document.getElementById("aiCommandInput");
  if (inp) inp.value = "";
  renderCommandPreview();
  saveLocal();
  if (touchedShared) await pushSharedToCloud();
  if (touchedPersonal) await pushPersonalToCloud();
  onRefreshAll();
}

// ===== PAZAR AKŞAMI HAFTALIK AI ÖZET =====
export function checkSundaySummaryBanner() {
  const el = document.getElementById("sundaySummaryBanner");
  if (!el) return;
  const now = new Date();
  const isSundayEvening = now.getDay() === 0 && now.getHours() >= 18;
  const alreadyDoneToday = state.meta.lastWeeklySummary?.date === todayISO();
  el.classList.toggle("hidden", !(isSundayEvening && !alreadyDoneToday));
}

export function closeWeeklySummaryModal() {
  document.getElementById("weeklySummaryModal")?.classList.add("hidden");
}

export async function openWeeklySummaryModal(autoGenerate = false) {
  const modal = document.getElementById("weeklySummaryModal");
  const body = document.getElementById("weeklySummaryBody");
  if (!modal || !body) return;
  modal.classList.remove("hidden");

  if (!autoGenerate && state.meta.lastWeeklySummary?.text) {
    body.innerHTML = `
      <div class="muted" style="margin-bottom:8px;">Son özet: ${escapeHtml(state.meta.lastWeeklySummary.date)}</div>
      <div class="section-box summary-prose">${escapeHtml(state.meta.lastWeeklySummary.text)}</div>
      <button class="btn btn-purple" onclick="generateWeeklySummary()">✨ Güncel Haftalık Özet Üret</button>`;
    return;
  }
  await generateWeeklySummary();
}

export async function generateWeeklySummary() {
  const body = document.getElementById("weeklySummaryBody");
  if (!body) return;
  body.innerHTML = `<div class="muted">🤖 Haftalık spor, beslenme, görev ve yaklaşan kayıtlar analiz ediliyor...</div>`;

  const start = getStartOfWeekISO();
  const ws = getWeeklyStats();
  const weekWorkouts = state.spor.history.filter(h => h.date >= start);
  const totalVol = weekWorkouts.reduce((s, h) => s + (h.volumeKg || 0), 0);

  // Average nutrition over days logged this week
  const nutDays = Object.entries(state.spor.nutrition.days || {}).filter(([d]) => d >= start);
  let sumKcal = 0, sumProt = 0, sumWater = 0;
  nutDays.forEach(([, dayObj]) => {
    sumWater += dayObj.waterMl || 0;
    (dayObj.meals || []).forEach(m => { sumKcal += Number(m.kcal) || 0; sumProt += Number(m.protein) || 0; });
  });
  const avgKcal = nutDays.length ? Math.round(sumKcal / nutDays.length) : 0;
  const avgProt = nutDays.length ? Math.round(sumProt / nutDays.length) : 0;
  const avgWater = nutDays.length ? (sumWater / nutDays.length / 1000).toFixed(1) : "0.0";

  const pendingTasks = getPendingTasks();
  const alerts = [...getUpcomingEvAlerts(), ...getUpcomingEventAlerts()];
  const userName = profileDisplayName();

  let summaryText = "";
  if (state.config.geminiKey) {
    try {
      const prompt = `${userName} için sıcak, motive edici, kısa ve aksiyon odaklı bir "Pazar Akşamı Haftalık Özeti" yaz (Türkçe, emojili, 3 kısa bölüm: Bu Haftanın Özeti, Dikkat Edilecekler, Gelecek Hafta İçin 3 Mini Hedef).
Veriler:
- Haftalık spor kotası: ${ws.doneTotal}/${ws.goalTotal} (Salon: ${ws.gymDone}, Pilates: ${ws.counts.Pilates})
- Sporda gelecek haftanın tek önceliği: ${getHaftaRaporu().tekSey}
- Toplam antrenman tonajı: ${totalVol} kg
- Beslenme (${nutDays.length} gün kayıtlı): Ort. ${avgKcal} kcal, ${avgProt}g protein, ${avgWater}L su (Hedef: ${state.spor.nutrition.targets.kcal} kcal, ${state.spor.nutrition.targets.protein}g P)
- Bekleyen görev sayısı: ${pendingTasks.length} (${pendingTasks.slice(0, 4).map(t => t.text).join(", ") || "Yok"})
- Yaklaşan fatura/araç/etkinlik: ${alerts.map(a => `${a.title} (${a.badge})`).join(", ") || "Yok"}`;
      summaryText = await callGemini([{ text: prompt }], false);
    } catch (e) {
      console.warn("Weekly summary fallback:", e);
    }
  }

  if (!summaryText) {
    summaryText = `📊 ${userName} — Haftalık Özet (${start} – ${todayISO()})\n\n` +
      `🏋️ Spor: ${ws.doneTotal}/${ws.goalTotal} hedef tamamlandı (${totalVol.toLocaleString("tr-TR")} kg hacim).\n` +
      `🥗 Beslenme (${nutDays.length} gün): Ortalama ${avgKcal} kcal • ${avgProt}g protein • ${avgWater}L su.\n` +
      `📌 Bekleyen Görevler: ${pendingTasks.length} adet.\n` +
      `🔔 Yaklaşanlar: ${alerts.length ? alerts.map(a => `${a.title} (${a.badge})`).join(", ") : "Yaklaşan acil ödeme veya etkinlik yok."}`;
  }

  state.meta.lastWeeklySummary = { date: todayISO(), text: summaryText };
  saveLocal();
  pushPersonalToCloud();
  checkSundaySummaryBanner();

  body.innerHTML = `
    <div class="section-box summary-prose">${escapeHtml(summaryText)}</div>
    <button class="btn btn-ghost" onclick="generateWeeklySummary()">↻ Yeniden Oluştur</button>`;
}
