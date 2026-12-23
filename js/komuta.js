// Pazar akşamı haftalık özet. Eski "Dağıt" kutusu JARVIS ile birleşti (js/jarvis.js).
import {
  state, saveLocal, todayISO, getStartOfWeekISO, profileDisplayName, escapeHtml
} from "./state.js?v=8.44.0";
import { callGemini } from "./gemini.js?v=8.44.0";
import { pushPersonalToCloud } from "./firebase.js?v=8.44.0";
import { getWeeklyStats } from "./spor.js?v=8.44.0";
import { getHaftaRaporu } from "./program.js?v=8.44.0";
import { getPendingTasks } from "./liste.js?v=8.44.0";
import { getUpcomingEvAlerts } from "./ev.js?v=8.44.0";
import { getUpcomingEventAlerts } from "./etkinlik.js?v=8.44.0";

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
