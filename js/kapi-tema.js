// Buzdolabı kapısının mevsim süsleri. Renk css/style.css > .bd.t-<tema> içindedir; kapının işleyişine dokunmaz, Ayarlar'dan sadeye dönülür.
import { todayISO } from "./state.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";

const SAKLA = "arslanlife_kapi_sade";
const sadeMi = () => { try { return localStorage.getItem(SAKLA) === "1"; } catch { return false; } };
export function mevsim(iso = todayISO()) {
  const g = iso.slice(5), ay = Number(g.slice(0, 2));
  return g >= "12-15" || g <= "01-06" ? "yilbasi" : ay === 12 || ay <= 2 ? "kis" : ay <= 5 ? "bahar" : ay <= 8 ? "yaz" : "guz";
}
export const kapiTema = () => (sadeMi() ? "" : mevsim());
export function kapiTemaDegis() {
  try { localStorage.setItem(SAKLA, sadeMi() ? "0" : "1"); } catch {}
  window.goHome();
  window.kkCiz();
  showToast(sadeMi() ? "Kapı sade kaldı." : "Kapı mevsime göre süslendi.");
}
const AMPUL = ["#ef4444", "#fbbf24", "#22c55e", "#3b82f6", "#e879f9"];
const kar = `<path d="M0 0H360V12Q346 26 330 15Q316 24 300 14Q276 28 254 15Q236 22 220 14Q196 29 170 15Q150 23 134 14Q110 28 88 15Q70 23 54 14Q34 28 18 16Q6 20 0 14Z" fill="#fff"/>`;
const yaprak = (x, y, a, r) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 11C-11 5 -10 -7 0 -13C10 -7 11 5 0 11ZM0 11V17" fill="${r}" stroke="#7c2d12" stroke-width="1.4"/>`;
const cicek = (x, y, k = 1, r = "#f9a8d4") => `<g transform="translate(${x} ${y}) scale(${k})">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="-5" rx="3.6" ry="5.2" transform="rotate(${a})" fill="${r}"/>`).join("")}<circle r="2.8" fill="#fde047"/></g>`;
// Üst kenar: kapının üstüne oturan süs, yazıların üstüne inmez. Yanında başlığın boş yerine tutunan mıknatıs.
const SUS = {
  yilbasi: [`${kar}<path d="M0 14Q45 40 90 18T180 18T270 18T360 14" fill="none" stroke="#14532d" stroke-width="2.5"/>${Array.from({ length: 13 }, (_, i) => { const x = 12 + i * 28, y = 24 + Math.abs(Math.sin(i * 1.05)) * 6; return `<g class="yu-ampul" style="animation-delay:${(i % 5) * 0.35}s"><rect x="${x - 2}" y="${y - 6}" width="4" height="4" fill="#14532d"/><ellipse cx="${x}" cy="${y + 2}" rx="4" ry="5.5" fill="${AMPUL[i % 5]}"/></g>`; }).join("")}`,
    `<circle r="17" fill="none" stroke="#15803d" stroke-width="9"/><circle r="17" fill="none" stroke="#22c55e" stroke-width="4" stroke-dasharray="4 5"/>${[20, 95, 165, 240, 310].map((a, i) => `<circle transform="rotate(${a}) translate(17 0)" r="3" fill="${AMPUL[i % 2]}"/>`).join("")}<path d="M0 15L-12 9V23ZM0 15L12 9V23Z" fill="#dc2626"/><circle cy="16" r="3.4" fill="#b91c1c"/>`],
  kis: [`${kar}${[60, 196, 318].map((x, i) => `<path d="M${x} 12l3 ${16 + i * 4}l3 -${16 + i * 4}Z" fill="#e0f2fe"/>`).join("")}`,
    `<circle cy="10" r="13" fill="#fff"/><circle cy="-9" r="9.5" fill="#fff"/><path d="M-9 -16H9M-6 -16V-25H6V-16Z" fill="#1f2937" stroke="#1f2937" stroke-width="2.4"/><circle cx="-3" cy="-11" r="1.3"/><circle cx="3.5" cy="-11" r="1.3"/><path d="M0 -8L10 -6L0 -5Z" fill="#f97316"/><path d="M-10 -1Q0 5 10 -1" stroke="#dc2626" stroke-width="4" fill="none"/>`],
  bahar: [`<path d="M0 6Q70 26 150 8M360 5Q300 25 226 9" fill="none" stroke="#7c4a2d" stroke-width="4" stroke-linecap="round"/>${[[22, 14, 1.2], [58, 19, 1], [96, 17, 1.3], [138, 11, 0.9], [340, 12, 1.2], [300, 18, 1], [262, 15, 1.3], [232, 10, 0.9]].map(([x, y, k], i) => cicek(x, y, k, i % 2 ? "#fbcfe8" : "#f472b6")).join("")}`,
    `<path d="M0 22V-2M0 14Q-12 12 -13 3Q-2 3 0 14ZM0 14Q12 12 13 3Q2 3 0 14Z" stroke="#15803d" stroke-width="3" fill="#4ade80"/><path d="M-11 -17L-5 -11L0 -20L5 -11L11 -17V-6Q11 4 0 4Q-11 4 -11 -6Z" fill="#ef4444"/>`],
  yaz: [`<path d="M0 0H360V10Q345 20 330 10T300 10T270 10T240 10T210 10T180 10T150 10T120 10T90 10T60 10T30 10T0 10Z" fill="#f97316"/>${Array.from({ length: 6 }, (_, i) => `<path d="M${30 + i * 60} 0h30V10q-15 10 -30 0Z" fill="#fff7ed"/>`).join("")}`,
    `<circle r="12" fill="#fde047"/><g stroke="#f59e0b" stroke-width="3" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path transform="rotate(${a})" d="M16 0H22"/>`).join("")}</g><path d="M-10 -4H-1Q-1 4 -5.5 4Q-10 4 -10 -4ZM1 -4H10Q10 4 5.5 4Q1 4 1 -4ZM-1 -3H1" fill="#111827" stroke="#111827"/><path d="M-4 7Q0 10 4 7" stroke="#92400e" stroke-width="1.6" fill="none"/>`],
  guz: [`<path d="M0 4Q90 24 180 6T360 5" fill="none" stroke="#7c4a2d" stroke-width="3"/>${[[14, 12, 20, "#ea580c"], [52, 18, -30, "#f59e0b"], [90, 17, 40, "#b91c1c"], [130, 12, 10, "#ca8a04"], [178, 10, -20, "#ea580c"], [222, 12, 35, "#f59e0b"], [262, 16, -10, "#b91c1c"], [304, 14, 25, "#ea580c"], [344, 11, -35, "#ca8a04"]].map(x => yaprak(...x)).join("")}`,
    `<ellipse cx="-8" cy="4" rx="10" ry="14" fill="#ea580c"/><ellipse cx="8" cy="4" rx="10" ry="14" fill="#ea580c"/><ellipse cy="4" rx="9" ry="15" fill="#fb923c"/><path d="M0 -11Q0 -20 7 -21" stroke="#166534" stroke-width="4" fill="none" stroke-linecap="round"/>`]
};
export function kapiUst(t) { return t ? `<svg class="bd-sus" viewBox="0 0 360 44" preserveAspectRatio="none" aria-hidden="true">${SUS[t][0]}</svg>` : ""; }
export function kapiMiknatis(t) { return t ? `<svg class="bd-rozet" viewBox="-26 -28 52 56" aria-hidden="true">${SUS[t][1]}</svg>` : ""; }
