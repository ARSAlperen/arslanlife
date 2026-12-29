// Hafta sohbeti: pazar akşamı kutusu ve JARVIS'in "Haftamı özetle" isteğine verdiği veri. Özeti JARVIS anlatır (yazılı ya da sesli).
import { state, saveLocal, todayISO, getStartOfWeekISO } from "./state.js?v=9.48.10";
import { pushPersonalToCloud } from "./firebase.js?v=9.48.10";
import { getWeeklyStats } from "./spor.js?v=9.48.10";
import { getHaftaRaporu } from "./program.js?v=9.48.10";
import { getPendingTasks } from "./liste.js?v=9.48.10";
import { getUpcomingEvAlerts } from "./ev.js?v=9.48.10";
import { getUpcomingEventAlerts } from "./etkinlik.js?v=9.48.10";

export function checkSundaySummaryBanner() {
  const simdi = new Date(), pazar = simdi.getDay() === 0 && simdi.getHours() >= 18;
  document.getElementById("sundaySummaryBanner")?.classList.toggle("hidden", !(pazar && state.meta.lastWeeklySummary?.date !== todayISO()));
}

export function haftaKonusuldu() {
  state.meta.lastWeeklySummary = { date: todayISO() };
  saveLocal();
  pushPersonalToCloud();
  checkSundaySummaryBanner();
}

// Yalnız sayılar ve başlıklar; yorum JARVIS'in işi.
export function haftaVerisi() {
  const bas = getStartOfWeekISO(), w = getWeeklyStats(), ort = (l, f) => Math.round(l.reduce((t, x) => t + f(x), 0) / l.length);
  const antrenman = (state.spor.history || []).filter(h => h && !h.deleted && h.date >= bas);
  const gunler = Object.entries(state.spor.nutrition.days || {}).filter(([g, d]) => g >= bas && d.meals?.length).map(([, d]) => d);
  const ogun = (k) => ort(gunler, d => d.meals.reduce((t, m) => t + (Number(m[k]) || 0), 0));
  const harcama = (state.shared.expenses || []).filter(e => e && !e.deleted && (e.date || "") >= bas).reduce((t, e) => t + (Number(e.amount) || 0), 0);
  const film = (state.films || []).filter(f => f && f.status === "izledim" && (f.updatedAt || 0) >= Date.parse(`${bas}T00:00:00`)).map(f => f.title);
  const biten = Object.entries(state.shared.gorev || {}).filter(([g]) => g >= bas).flatMap(([, l]) => l || []).filter(x => x && !x.deleted && x.done).length;
  const isler = getPendingTasks(), yaklasan = [...getUpcomingEvAlerts(), ...getUpcomingEventAlerts()];
  return [
    w.hafif ? `Hareket: ${antrenman.length} kez, kısa ve hafif düzen (hedef ya da eksik diye anlatma)` : `Spor: ${w.doneTotal}/${w.goalTotal} (salon ${w.gymDone}, pilates ${w.counts.Pilates}). Koçun gelecek hafta için tek önerisi: ${getHaftaRaporu().tekSey}`,
    gunler.length ? `Beslenme: ${gunler.length} gün yazıldı${w.hafif ? "" : `, günde ortalama ${ogun("kcal")} kcal ve ${ogun("protein")} g protein`}` : "Beslenme: bu hafta kayıt yok",
    `Ortak işler: ${biten} bitti, ${isler.length} bekliyor${isler.length ? ` (${isler.slice(0, 5).map(t => t.text).join(", ")})` : ""}`,
    harcama ? `Harcama: ${Math.round(harcama).toLocaleString("tr-TR")} ₺` : "",
    film.length ? `İzlenen: ${film.slice(0, 5).join(", ")}` : "",
    `Yaklaşanlar: ${yaklasan.slice(0, 6).map(a => `${a.title} (${a.badge})`).join(", ") || "yok"}`
  ].filter(Boolean).join("\n");
}
