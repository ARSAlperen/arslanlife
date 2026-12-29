// Hediye defteri: jarvis.hediye [{ id, kim, metin, durum: "fikir"|"alindi"|"verildi", tutar, gun, verildi }]
// Yalnız kişisel kayıtta durur; eşin telefonundaki uygulama bu alanı okumaz ve göstermez.
import { state, saveLocal, todayISO, daysUntil, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { pushPersonalToCloud } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";
import { kisiler } from "./jarvis-zihin.js?v=9.48.10";

export const HEDIYE_DURUM = { fikir: "💡 Fikir", alindi: "🛍️ Alındı", verildi: "🎀 Verildi" };
const AY = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];
const AY_AD = AY.map(a => a[0].toLocaleUpperCase("tr-TR") + a.slice(1));
const kucuk = (s) => String(s || "").toLocaleLowerCase("tr-TR").trim();
export const hediyeler = () => (Array.isArray(state.jarvis?.hediye) ? state.jarvis.hediye : []).filter(h => h?.metin && !konuMu(`${h.kim} ${h.metin}`));
export const hediyeKisi = (kim) => hediyeler().filter(h => kucuk(h.kim) === kucuk(kim));
// Kime olduğu belli değilse ya da eşe ise gizli sayılır.
export const hediyeGizliMi = (kim) => !kim || kucuk(kim).split(/\s+/).includes(kucuk(profileDisplayName(partnerProfileId()))) || /^(eş|karı|koca)/.test(kucuk(kim));

const ozelGunler = () => (state.shared.specialDays || []).filter(s => s && !s.deleted && /^\d{2}-\d{2}$/.test(s.monthDay || "") && !konuMu(`${s.name} ${s.kind}`));
function kalanGun(monthDay) {
  const y = Number(todayISO().slice(0, 4)), bu = daysUntil(`${y}-${monthDay}`);
  return bu >= 0 ? bu : daysUntil(`${y + 1}-${monthDay}`);
}
const enYakin = (kim) => ozelGunler().filter(s => kucuk(s.name) === kucuk(kim) || kucuk(s.name).split(/\s+/).includes(kucuk(kim))).map(s => ({ s, k: kalanGun(s.monthDay) })).sort((a, b) => a.k - b.k)[0];

export const hediyeOzeti = () => hediyeler().slice(0, 40).map(h => `${h.kim}: ${h.metin} (${h.durum === "verildi" ? `verildi${h.verildi ? ` ${h.verildi.slice(0, 7)}` : ""}` : h.durum === "alindi" ? "alındı" : "fikir"}${h.tutar ? `, ${h.tutar} ₺` : ""})`).join("; ");

// ---- JARVIS'in tanıdığı kişilerden doğum günü ----
// "Doğum günü 14 Mart 1990", "14.03 doğumlu" gibi sözlerden günü okur; emin değilse boş döner.
export function dogumGunuOku(metin) {
  const m = kucuk(metin);
  if (!/doğum gün|doğumlu|yaş gün/.test(m)) return null;
  const a = m.match(new RegExp(`(\\d{1,2})\\s*(${AY.join("|")})[^\\s\\d]*\\s*(\\d{4})?`)), b = a ? null : m.match(/(\d{1,2})[./](\d{1,2})(?:[./](\d{4}))?/);
  const g = Number((a || b)?.[1]), ay = a ? AY.indexOf(a[2]) + 1 : Number(b?.[2]), yil = Number((a || b)?.[3]) || null;
  if (!g || !ay || ay > 12 || g > new Date(2024, ay, 0).getDate()) return null;
  return { monthDay: `${String(ay).padStart(2, "0")}-${String(g).padStart(2, "0")}`, year: yil && yil > 1900 && yil <= new Date().getFullYear() ? yil : null };
}
// Doğum günü kayıtlı olmayan tanıdıklar; günü nottan okunabilenler önce.
export function dogumGunuEksik() {
  const kayitli = ozelGunler().filter(s => s.kind === "Doğum Günü").map(s => kucuk(s.name));
  const gec = state.jarvis?.dogumGec || [];
  return kisiler().filter(k => !konuMu(k.ad) && kucuk(k.ad) !== kucuk(profileDisplayName()) && !gec.includes(kucuk(k.ad)) && !kayitli.some(n => n === kucuk(k.ad) || n.split(/\s+/)[0] === kucuk(k.ad).split(/\s+/)[0]))
    .map(k => ({ ad: k.ad, gun: k.notlar.map(n => dogumGunuOku(n.metin)).find(Boolean) || null })).sort((a, b) => !!b.gun - !!a.gun);
}
export function dogumGunuKarti() {
  const l = dogumGunuEksik().slice(0, 6);
  if (!l.length) return "";
  return `<div class="card"><div style="font-weight:700;">👤 JARVIS bu kişileri tanıyor</div><div class="muted" style="font-size:12px;margin:2px 0 6px;">Doğum günleri listede yok.</div>
    ${l.map(x => { const ad = escapeHtml(JSON.stringify(x.ad)); return `<div class="hd-satir"><span>${escapeHtml(x.ad)}${x.gun ? `<small>${Number(x.gun.monthDay.slice(3))} ${AY_AD[Number(x.gun.monthDay.slice(0, 2)) - 1]}</small>` : ""}</span><button class="btn btn-sm ${x.gun ? "btn-purple" : "btn-ghost"}" onclick="dogumGunuEkle(${ad})">${x.gun ? "Ekle" : "Gününü yaz"}</button><button class="btn btn-sm btn-ghost" aria-label="Bunu sorma" onclick="dogumGunuGec(${ad})">✕</button></div>`; }).join("")}</div>`;
}

// ---- defter ----
let kimAcik = "";
const cizim = { fn: () => {} };
export const hediyeCizimKur = (fn) => { cizim.fn = fn; };
const kaydet = () => { saveLocal(); pushPersonalToCloud(); cizim.fn(); };
export function hediyeKim(kim) { kimAcik = kim || ""; cizim.fn(); }
export function hediyeEkle() {
  const kim = (document.getElementById("hdKim")?.value || "").trim().slice(0, 50), metin = (document.getElementById("hdMetin")?.value || "").trim().slice(0, 300);
  if (!kim || !metin) { showToast(kim ? "Hediye fikrini yaz." : "Kimin için olduğunu yaz."); return; }
  state.jarvis.hediye = [{ id: Date.now(), kim, metin, durum: "fikir", gun: todayISO() }, ...(state.jarvis.hediye || [])];
  document.activeElement?.blur?.();
  document.getElementById("hdMetin").value = "";
  kimAcik = kim;
  kaydet();
}
export function hediyeDurum(id) {
  const h = (state.jarvis?.hediye || []).find(x => x.id === id), s = Object.keys(HEDIYE_DURUM);
  if (!h) return;
  h.durum = s[(s.indexOf(h.durum) + 1) % s.length];
  if (h.durum === "verildi") h.verildi = todayISO(); else delete h.verildi;
  kaydet();
}
export function hediyeSil(id) {
  const h = (state.jarvis?.hediye || []).find(x => x.id === id);
  if (!h) return;
  state.jarvis.hediye = state.jarvis.hediye.filter(x => x !== h);
  kaydet();
  showToast("Hediye silindi.", { undoLabel: "Geri Al", onUndo: () => { state.jarvis.hediye = [h, ...(state.jarvis.hediye || [])].sort((a, b) => b.id - a.id); kaydet(); } });
}
// Metindeki adres dokunulabilir olur, geri kalanı düz yazıdır.
const metinHtml = (s) => String(s).split(/(https?:\/\/[^\s<>"']+)/).map((p, i) => (i % 2 ? `<a href="${escapeHtml(p)}" target="_blank" rel="noopener">${escapeHtml(p.replace(/^https?:\/\/(www\.)?/, "").split("/")[0])} ↗</a>` : escapeHtml(p))).join("");
export function hediyeHtml() {
  const es = profileDisplayName(partnerProfileId()), l = hediyeler(), ad = new Map([[kucuk(es), es]]);
  l.forEach(h => { if (!ad.has(kucuk(h.kim))) ad.set(kucuk(h.kim), h.kim); });
  const grup = [...ad.values()].map(kim => ({ kim, l: hediyeKisi(kim), y: enYakin(kim) })).filter(g => g.l.length).sort((a, b) => (a.y?.k ?? 999) - (b.y?.k ?? 999));
  const sirali = (x) => Object.keys(HEDIYE_DURUM).indexOf(x.durum) % 3;
  return `<b>📔 Hediye defteri</b><div class="muted" style="margin-top:4px;">Yalnız sen görürsün. Aklına gelince söyle: “${escapeHtml(es)} mavi atkıyı beğendi, hediye defterine yaz”.</div>
    <div class="hd-ekle"><input id="hdKim" list="hdKisiler" placeholder="Kime" value="${escapeHtml(kimAcik || es)}" /><input id="hdMetin" placeholder="Fikir ya da link" enterkeyhint="done" onkeydown="if(event.key==='Enter')hediyeEkle()" /><button class="btn btn-sm btn-purple" onclick="hediyeEkle()">Ekle</button></div>
    <datalist id="hdKisiler">${[...new Set([es, ...kisiler().map(k => k.ad), ...ozelGunler().map(s => s.name)])].filter(x => !konuMu(x)).map(x => `<option value="${escapeHtml(x)}"></option>`).join("")}</datalist>
    ${grup.map(g => `<div class="hd-kisi"><b>${escapeHtml(g.kim)}</b>${g.y ? `<small>${escapeHtml(g.y.s.kind)} ${g.y.k === 0 ? "bugün" : g.y.k === 1 ? "yarın" : `${g.y.k} gün sonra`}</small>` : ""}</div>
      ${g.l.sort((a, b) => sirali(a) - sirali(b)).map(h => `<div class="hd-satir ${h.durum === "verildi" ? "verildi" : ""}"><span>${metinHtml(h.metin)}${h.tutar || h.verildi ? `<small>${[h.tutar ? `${Number(h.tutar).toLocaleString("tr-TR")} ₺` : "", h.verildi ? new Date(`${h.verildi}T12:00:00`).toLocaleDateString("tr-TR", { month: "long", year: "numeric" }) : ""].filter(Boolean).join(", ")}</small>` : ""}</span><button class="btn btn-sm btn-ghost" onclick="hediyeDurum(${h.id})">${HEDIYE_DURUM[h.durum] || HEDIYE_DURUM.fikir}</button><button class="btn btn-sm btn-ghost" aria-label="Sil" onclick="hediyeSil(${h.id})">✕</button></div>`).join("")}`).join("")}`;
}
