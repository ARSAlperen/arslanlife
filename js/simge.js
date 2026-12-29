// Ana ekrandaki uygulama simgesinin köşesindeki sayı: bugünün kalan işleri. Geciken ve kişiye özel işler sayılmaz.
// Uygulama kapalıyken sayıyı yalnız bir bildirim değiştirebilir (js/bildirim.js, sw.js); sabah brifingi o günün sayısını taşır.
import { state, todayISO, profileDisplayName } from "./state.js?v=9.48.10";
import { rutinGunuMu } from "./brifing.js?v=9.48.10";

export function kalanlar(gun = todayISO(), kisi = state.config?.profile) {
  const ad = profileDisplayName(kisi), benim = (t) => !t.assignee || t.assignee === "İkimiz" || t.assignee === ad;
  const l = (state.shared?.gorev?.[gun] || []).filter(t => t && !t.deleted);
  const rutin = (state.shared?.routines || []).filter(r => rutinGunuMu(r, gun) && !l.some(t => t.routineId === r.id));
  return [...l.filter(t => !t.done && benim(t)), ...rutin.filter(benim)];
}
export const kalanIs = (gun, kisi) => kalanlar(gun, kisi).length;
let son = -1;
export function simgeYaz(zorla = false) {
  if (!("setAppBadge" in navigator)) return;
  const n = kalanIs();
  if (n === son && !zorla) return;
  son = n;
  // iPhone bildirim izni yoksa sayıyı göstermez, söz de geri çevrilir.
  (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => { son = -1; });
}
export function simgeKur() {
  setTimeout(simgeYaz, 5000);
  setInterval(() => { if (!document.hidden) simgeYaz(); }, 20000);
  // Simge asıl uygulamadan çıkınca görülür: çıkarken her zaman yazılır. Bildirim sayıyı değiştirmiş olabilir.
  document.addEventListener("visibilitychange", () => simgeYaz(true));
  window.addEventListener("pagehide", () => simgeYaz(true));
}
