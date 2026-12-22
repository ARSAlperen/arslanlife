// Arslan Şehri: ikinizin kayıtlarından kendiliğinden büyüyen ortak şehir. Hiçbir şey ayrıca girilmez.
// Kişisel sayılar shared.sehir [{ id: profil, updatedAt, spor, sporSon, ogun, ogunSon, film, is }] içinde yalnız toplam olarak durur.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=8.39.0";
import { pushSharedToCloud } from "./firebase.js?v=8.39.0";
import { panelEkle } from "./panel.js?v=8.39.0";
import { getPregnancyProgress } from "./gebelik.js?v=8.39.0";

const BAKIS = "arslanlife_sehir";
const ben = () => state.config.profile || "alperen";
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const gunOnce = (iso) => (iso ? Math.round((Date.parse(`${todayISO()}T12:00:00Z`) - Date.parse(`${iso}T12:00:00Z`)) / 86400000) : 999);
const kayit = (k) => canli(state.shared.sehir).find(x => x.id === k) || {};

// Sayılar yalnız artar: eski kayıtlar temizlense de şehir küçülmez.
export function sehirYaz() {
  const e = kayit(ben()), spor = canli(state.spor.history), ogun = Object.entries(state.spor.nutrition?.days || {}).filter(([, d]) => canli(d?.meals).length).map(([g]) => g).sort();
  const y = {
    spor: Math.max(e.spor || 0, spor.length), sporSon: [e.sporSon || "", ...spor.map(h => h.date || "")].sort().at(-1),
    ogun: Math.max(e.ogun || 0, ogun.length), ogunSon: [e.ogunSon || "", ogun.at(-1) || ""].sort().at(-1),
    film: Math.max(e.film || 0, canli(state.films).filter(f => f.status === "izledim").length),
    is: Math.max(e.is || 0, Object.values(state.shared.gorev || {}).flatMap(canli).filter(t => t.done).length)
  };
  if (Object.keys(y).every(k => (e[k] ?? (typeof y[k] === "number" ? 0 : "")) === y[k])) return;
  state.shared.sehir = [...(state.shared.sehir || []).filter(x => x?.id !== ben()), { id: ben(), updatedAt: Date.now(), ...y }];
  saveLocal();
  pushSharedToCloud();
}
export function sehirOku() {
  const a = kayit("alperen"), z = kayit("zeynep"), kitap = canli(state.shared.books), es = [a, z];
  const top = (k) => es.reduce((t, x) => t + (x[k] || 0), 0), enCok = (k) => Math.max(...es.map(x => x[k] || 0)), taze = (k, n) => es.some(x => gunOnce(x[k]) <= n);
  const mekan = canli(state.places).filter(p => p.status === "visited").length, macera = canli(state.shared.macera).filter(m => m.durum === "bitti").length, g = state.shared.pregnancy?.startDate ? getPregnancyProgress() : null;
  const okunan = kitap.reduce((t, b) => t + ["alperen", "zeynep"].filter(k => b[k]?.status === "read").length, 0), okuyor = kitap.some(b => ["alperen", "zeynep"].some(k => b[k]?.status === "reading"));
  const s = { a: a.spor || 0, z: z.spor || 0, aYan: gunOnce(a.sporSon) <= 4, zYan: gunOnce(z.sporSon) <= 4, kitap: okunan, okuyor, mekan, film: enCok("film"), ogun: top("ogun"), ogunYan: taze("ogunSon", 1), is: enCok("is"), macera, bebek: g ? g.pct : null, hafta: g?.weeks };
  s.nufus = 2 + (s.a + s.z) * 12 + okunan * 40 + mekan * 25 + s.film * 8 + s.ogun * 3 + s.is * 2 + macera * 50;
  s.unvan = s.nufus < 200 ? "Oba" : s.nufus < 700 ? "Köy" : s.nufus < 1800 ? "Kasaba" : s.nufus < 5000 ? "Şehir" : "Başkent";
  return s;
}

// ---- çizim: 760 x 230, zemin y=196 ----
const Z = 196;
const pencere = (x, y, w, h, yan) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="${yan ? "#fde68a" : "#1b2442"}"/>`;
function kule(x, kat, renk, yanik, ad) {
  const n = Math.max(1, Math.min(13, kat)), h = 16 + n * 11, y = Z - h;
  let p = "";
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) p += pencere(x + 7 + j * 12, y + 10 + i * 11, 7, 6, yanik && (i * 7 + j * 5) % 4 !== 0);
  return `<g><rect x="${x}" y="${y}" width="57" height="${h}" rx="4" fill="${yanik ? renk : "#2b3350"}"/>${p}<path d="M${x + 28} ${y}v-14" stroke="#94a3b8" stroke-width="2"/><circle cx="${x + 28}" cy="${y - 15}" r="3" fill="${yanik ? "#f43f5e" : "#475569"}"/><text x="${x + 28}" y="${Z + 15}">${ad}</text></g>`;
}
function sahne(s) {
  const saat = new Date().getHours(), gece = saat < 6 || saat >= 19, gok = gece ? ["#0b1233", "#3a2a63"] : saat < 9 || saat >= 17 ? ["#27396f", "#d2795a"] : ["#2673b8", "#9fd0e6"];
  const ev = Math.min(26, Math.floor(s.is / 4)), agac = Math.min(12, Math.ceil(s.ogun / 4)), dukkan = Math.min(5, s.mekan), kp = Math.min(20, s.kitap), balon = Math.min(5, s.macera);
  let o = `<defs><linearGradient id="shGok" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${gok[0]}"/><stop offset="1" stop-color="${gok[1]}"/></linearGradient></defs><rect width="760" height="230" fill="url(#shGok)"/>`;
  if (gece) o += Array.from({ length: 34 }, (_, i) => `<circle cx="${(i * 137) % 760}" cy="${(i * 53) % 95}" r="${i % 5 ? 0.9 : 1.6}" fill="#fff" opacity=".75"/>`).join("");
  o += gece ? `<circle cx="700" cy="36" r="15" fill="#fef3c7"/>` : `<circle cx="700" cy="40" r="19" fill="#fde047"/>`;
  o += `<path d="M0 ${Z}V150Q90 118 180 146T360 138T560 148T760 128V${Z}Z" fill="${gece ? "#1a1f42" : "#3f6f63"}" opacity=".75"/>`;
  // biten işler: arka sıradaki evler
  o += Array.from({ length: ev }, (_, i) => { const x = 8 + (i * 29) % 745, h = 20 + (i * 13) % 24; return `<g opacity=".8"><rect x="${x}" y="${Z - h - 8}" width="22" height="${h + 8}" fill="${["#374174", "#46396f", "#31526f"][i % 3]}"/><path d="M${x - 2} ${Z - h - 8}l13 -10l13 10z" fill="#7f4a5c"/>${pencere(x + 7, Z - h, 7, 7, gece && i % 3 !== 1)}</g>`; }).join("");
  // yapılan haftalık görevler: gökyüzünde balon
  o += Array.from({ length: balon }, (_, i) => `<g class="sh-balon" style="animation-delay:-${i * 2}s"><circle cx="${300 + i * 78}" cy="${42 + (i % 2) * 24}" r="12" fill="${["#f43f5e", "#f59e0b", "#22d3ee", "#a78bfa", "#34d399"][i]}"/><path d="M${295 + i * 78} ${54 + (i % 2) * 24}l2 8h6l2 -8" fill="none" stroke="#fff" stroke-width="1"/><rect x="${297 + i * 78}" y="${62 + (i % 2) * 24}" width="6" height="5" fill="#92400e"/></g>`).join("");
  o += `<rect y="${Z}" width="760" height="34" fill="#232a45"/><path d="M0 ${Z + 25}H760" stroke="#fbbf24" stroke-width="1.5" stroke-dasharray="14 12" opacity=".65"/>`;
  if (s.bebek != null) {
    const b = s.bebek;
    o += `<g><rect x="8" y="${Z - 5}" width="104" height="5" rx="2" fill="#4d7c5a"/>${b >= 25 ? `<path d="M20 ${Z - 5}l8 -34l8 34M52 ${Z - 5}l8 -34l8 34M28 ${Z - 39}h32M38 ${Z - 39}v20M50 ${Z - 39}v20" stroke="#fda4af" stroke-width="2.5" fill="none"/><path d="M34 ${Z - 19}h8M46 ${Z - 19}h8" stroke="#fde047" stroke-width="3"/>` : ""}${b >= 50 ? `<path d="M78 ${Z - 5}v-28h8l20 28" stroke="#67e8f9" stroke-width="4" fill="none"/>` : ""}${b >= 75 ? `<path d="M10 ${Z - 52}q50 16 100 0" stroke="#fff" stroke-width="1" fill="none"/>${[0, 1, 2, 3, 4].map(i => `<circle cx="${18 + i * 21}" cy="${Z - 48 + (i === 2 ? 5 : i % 2 ? 4 : 0)}" r="2.6" fill="#fde047"/>`).join("")}` : ""}${b < 100 ? `<path d="M100 ${Z - 5}V${Z - 86}H58M100 ${Z - 74}l-22 -12M66 ${Z - 86}v16" stroke="#f59e0b" stroke-width="3" fill="none"/><rect class="sh-yuk" x="61" y="${Z - 70}" width="10" height="8" fill="#fbbf24"/>` : ""}<text x="58" y="${Z + 15}">Park %${b}</text></g>`;
  }
  o += kule(126, s.a, "#1d4ed8", s.aYan, "Alperen Kulesi") + kule(206, s.z, "#be185d", s.zYan, "Zeynep Kulesi");
  // kütüphane: her kitap bir pencere
  o += `<g><path d="M282 ${Z - 78}l54 -24l54 24z" fill="#a78bfa"/><rect x="286" y="${Z - 78}" width="100" height="78" fill="#4c3d8f"/>${Array.from({ length: 20 }, (_, i) => pencere(295 + (i % 5) * 18, Z - 70 + Math.floor(i / 5) * 14, 10, 9, i < kp)).join("")}<rect x="329" y="${Z - 13}" width="14" height="13" fill="${s.okuyor ? "#fde68a" : "#1b2442"}"/><text x="336" y="${Z + 15}">Kütüphane</text></g>`;
  // çarşı: her gidilen mekan bir dükkân
  o += `<g>${Array.from({ length: 5 }, (_, i) => { const x = 402 + i * 26, v = i < dukkan; return v ? `<rect x="${x}" y="${Z - 34}" width="24" height="34" fill="#7c4a2d"/><path d="M${x - 1} ${Z - 34}h26l-3 10h-20z" fill="${["#f43f5e", "#22c55e", "#f59e0b", "#38bdf8", "#e879f9"][i]}"/>${pencere(x + 4, Z - 20, 9, 9, true)}<rect x="${x + 15}" y="${Z - 20}" width="6" height="20" fill="#2a1a12"/>` : `<rect x="${x}" y="${Z - 6}" width="24" height="6" fill="#4b5563" opacity=".6"/>`; }).join("")}${s.mekan > 5 ? `<text x="466" y="${Z - 42}" fill="#fff">+${s.mekan - 5} dükkân</text>` : ""}<text x="466" y="${Z + 15}">Çarşı</text></g>`;
  o += `<g><rect x="546" y="${Z - 62}" width="86" height="62" rx="3" fill="#7f1d3f"/><rect x="552" y="${Z - 56}" width="74" height="18" rx="3" fill="${s.film ? "#fde047" : "#374151"}"/><text x="589" y="${Z - 43}" style="fill:#1f2937;font-weight:700">${s.film ? `${s.film} FİLM` : "YAKINDA"}</text>${pencere(558, Z - 30, 22, 14, s.film > 0)}${pencere(597, Z - 30, 22, 14, s.film > 0)}<text x="589" y="${Z + 15}">Sinema</text></g>`;
  o += `<g>${Array.from({ length: Math.max(1, agac) }, (_, i) => { const x = 652 + (i % 6) * 18, y = Z - (i > 5 ? 14 : 0), r = s.ogunYan ? "#22c55e" : "#64748b"; return `<rect x="${x - 1.5}" y="${y - 12}" width="3" height="12" fill="#78350f"/><circle cx="${x}" cy="${y - 18}" r="9" fill="${r}"/>${s.ogunYan && i % 2 ? `<circle cx="${x + 3}" cy="${y - 19}" r="2" fill="#f43f5e"/>` : ""}`; }).join("")}<text x="698" y="${Z + 15}">Bahçe</text></g>`;
  o += `<g class="sh-araba"><rect x="0" y="${Z + 19}" width="24" height="8" rx="3" fill="#38bdf8"/><path d="M5 ${Z + 19}l4 -6h8l4 6z" fill="#bae6fd"/><circle cx="6" cy="${Z + 28}" r="2.6" fill="#0f172a"/><circle cx="18" cy="${Z + 28}" r="2.6" fill="#0f172a"/></g>`;
  return `<svg class="kk-sehir" viewBox="0 0 760 230" role="img" aria-label="Arslan Şehri">${o}</svg>`;
}
const SAY = ["a", "z", "kitap", "mekan", "film", "ogun", "macera"];
const bakisOku = () => { try { return JSON.parse(localStorage.getItem(BAKIS)) || null; } catch { return null; } };
function yeniler(s) {
  const e = bakisOku();
  if (!e) return "";
  const f = (k) => Math.max(0, s[k] - (e[k] ?? s[k])), kat = f("a") + f("z");
  return [kat && `${kat} kat`, f("kitap") && `${f("kitap")} pencere`, f("mekan") && `${f("mekan")} dükkân`, f("film") && `${f("film")} film`, f("ogun") >= 4 && `${Math.floor(f("ogun") / 4)} ağaç`, f("macera") && `${f("macera")} balon`].filter(Boolean).join(", ");
}
export function sehirCiz() {
  const k = document.getElementById("kkSehir");
  if (!k) return;
  const s = sehirOku(), y = yeniler(s);
  k.innerHTML = `<div class="kk-kart kk-sehirkart" onclick="kkPanel('sehir')">${sahne(s)}<div class="kk-bas"><b>🏙️ Arslan ${s.unvan}</b><small>${y ? `🏗️ Yeni: ${y}` : `Nüfus ${s.nufus.toLocaleString("tr-TR")}`}</small><em class="muted">›</em></div></div>`;
}
panelEkle("sehir", () => {
  const s = sehirOku(), y = yeniler(s), es = profileDisplayName(partnerProfileId()), biz = (k) => (ben() === k ? "Senin kulen" : `${escapeHtml(es)} kulesi`);
  try { localStorage.setItem(BAKIS, JSON.stringify(Object.fromEntries(SAY.map(k => [k, s[k]])))); } catch {}
  const l = [
    ["🏢", biz("alperen"), `${s.a} kat, her spor bir kat`, s.aYan, ben() === "alperen" ? "spor" : ""], ["🏢", biz("zeynep"), `${s.z} kat, her spor bir kat`, s.zYan, ben() === "zeynep" ? "spor" : ""],
    ["📚", "Kütüphane", `${s.kitap} pencere yanıyor, her kitap bir pencere`, s.okuyor, "kitap"], ["🏪", "Çarşı", `${s.mekan} dükkân, gittiğiniz her mekan bir dükkân`, s.mekan > 0, "mekan"],
    ["🎬", "Sinema", `${s.film} film gösterildi`, s.film > 0, "film"], ["🌳", "Bahçe", `${s.ogun} gün öğün yazıldı, dört günde bir ağaç`, s.ogunYan, "beslenme"],
    ["🏘️", "Evler", `${s.is} iş bitti, dört işte bir ev`, s.is > 0, "liste"], ["🎈", "Balonlar", `${s.macera} haftalık görev tamam`, s.macera > 0, "jarvis"],
    ...(s.bebek != null ? [["🛝", "Bebek parkı", `${s.hafta}. hafta, park %${s.bebek} hazır`, true, "gebelik"]] : [])
  ];
  return { ad: `🏙️ Arslan ${s.unvan}`, ic: `<div class="muted">Nüfus ${s.nufus.toLocaleString("tr-TR")}${y ? ` • Son bakışından beri: ${y}` : ""}</div><div class="kk-sehirgez">${sahne(s)}</div>${l.map(([i, ad, alt, yan, git]) => `<div class="kk-is" ${git ? `onclick="kkTam('${git}')"` : ""}><span class="kk-ik">${i}</span><div><b>${ad}</b><small>${alt}</small></div><em class="${yan ? "" : "gecti"}">${yan ? "💡" : "🌑 Işığı sönük"}</em></div>`).join("")}` };
});
