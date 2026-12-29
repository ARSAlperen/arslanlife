// Haftanın tombalası: dokuz iş ortak karta dizilir, kim yaparsa kutu onun rengine döner. Sıra dolunca ödül açılır.
// shared.tombala: "<hafta>" { isler: [9 ad] }, "<hafta>-<i>" { is, kim } elle işaret, "<hafta>-odul" { sira, kart, oneren, onay }.
import { state, saveLocal, todayISO, getStartOfWeekISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { gunEkle } from "./brifing.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";
import { panelEkle, kutuEkle } from "./panel.js?v=9.48.10";
import { showToast, sadeYazi } from "./ui.js?v=9.48.10";
import { eseHaber } from "./notify.js?v=9.48.10";
import { kedi } from "./ev-cizim.js?v=9.48.10";
import { getPendingTasks, completeTaskFromHome, gorevYeniden, renderSharedList } from "./liste.js?v=9.48.10";

const ben = () => (state.config.profile === "zeynep" ? "zeynep" : "alperen");
const ad = (k) => (k === "zeynep" ? "Zeynep" : k === "alperen" ? "Alperen" : "İkiniz");
const hepsi = () => (Array.isArray(state.shared.tombala) ? state.shared.tombala : []);
const kayit = (id) => { const x = hepsi().find(y => y?.id === id); return x && !x.deleted ? x : null; };
function yaz(id, alan) {
  const l = hepsi(), eski = l.find(x => x?.id === id), sinir = gunEkle(todayISO(), -45);
  l.filter(x => x && !x.deleted && String(x.id).slice(0, 10) < sinir).forEach(x => Object.assign(x, { deleted: true, updatedAt: Date.now() }));
  state.shared.tombala = [...l.filter(x => x?.id !== id), { ...eski, deleted: false, ...alan, id, updatedAt: Date.now() }];
  saveLocal();
  pushSharedToCloud(true);
}
// Listede dokuz iş yoksa kartı tamamlayan küçük ev işleri.
const DOLGU = ["Çamaşırı katla", "Bulaşığı yerleştir", "Bitkileri sula", "Çöpü çıkar", "Market alışverişi", "Nevresimi değiştir", "Kedileri tara", "Buzdolabını düzenle", "Kahveyi ısmarla", "Masayı topla", "Yemeği planla", "Faturalara bak", "Çekmece düzenle", "Birlikte yürü"];
const SIRALAR = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const ODUL = { sira: ["Künefe", "Film gecesi", "Dışarıda kahve", "Masaj"], kart: ["Hafta sonu gezisi", "Dışarıda akşam yemeği", "Uzun kahvaltı", "Bir gün iş yok"] };

function isleriSec(h) {
  const l = [], var_ = new Set(), ekle = (t) => { const s = sadeYazi(t); if (t && l.length < 9 && !var_.has(s) && !konuMu(t)) { var_.add(s); l.push(t); } };
  const son = gunEkle(h, 6), bekleyen = getPendingTasks().filter(x => x.date <= son);
  // Her gün gelen rutin kartı bir günde doldurur; o yüzden en çok iki rutin girer.
  const rutin = (state.shared.routines || []).filter(r => r && !r.deleted && r.freq !== "monthly");
  bekleyen.filter(x => !x.routineId).slice(0, 6).forEach(x => ekle(x.text));
  rutin.slice(0, 2).forEach(r => ekle(r.text));
  let n = [...h].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7);
  const kalan = [...DOLGU];
  while (l.length < 9 && kalan.length) { n = (n * 1103515245 + 12345) >>> 0; ekle(kalan.splice((n >>> 8) % kalan.length, 1)[0]); }
  // Aynı türden işler yan yana durmasın diye karıştırılır.
  return l.map((t, i) => [t, (i * 5) % 9]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
}
// Kutunun durumu: elle işaret ya da bu hafta listede bitirilen aynı adlı iş.
export function kartDurumu(h = getStartOfWeekISO()) {
  const k = kayit(h);
  if (!k) return null;
  const bas = Date.parse(`${h}T00:00:00`), son = bas + 7 * 864e5, biten = new Map();
  Object.entries(state.shared.gorev || {}).forEach(([g, l]) => (l || []).forEach(x => { if (x?.done && x.updatedAt >= bas && x.updatedAt < son && g >= gunEkle(h, -30)) biten.set(sadeYazi(x.text), { g, x }); }));
  const kutu = k.isler.map((is, i) => {
    const m = kayit(`${h}-${i}`), b = biten.get(sadeYazi(is));
    if (m && m.is === is) return { is, i, kim: m.kim, elle: true };
    return b ? { is, i, kim: b.x.yapan || (b.x.assignee === "Alperen" ? "alperen" : b.x.assignee === "Zeynep" ? "zeynep" : "ikisi"), gorev: b } : { is, i, kim: "" };
  });
  const sira = SIRALAR.filter(s => s.every(i => kutu[i].kim));
  return { h, kutu, sira, dolu: kutu.filter(x => x.kim).length, odul: kayit(`${h}-odul`) };
}
const kutuHtml = (d) => `<div class="tm-kart${d.dolu === 9 ? " tam" : ""}">${d.kutu.map(x => `<button type="button" class="tm-k ${x.kim}" onclick="tmTikla(${x.i})" aria-pressed="${!!x.kim}">${x.kim ? `<i>✓</i>` : ""}<span lang="tr">${escapeHtml(x.is)}</span></button>`).join("")}
  <svg viewBox="0 0 300 300" aria-hidden="true">${(d.dolu === 9 ? [] : d.sira).map(s => { const [a, , b] = s, n = (i) => [50 + (i % 3) * 100, 50 + Math.floor(i / 3) * 100], [x, y] = n(a), [u, v] = n(b), o = 0.17; return `<path d="M${x - (u - x) * o} ${y - (v - y) * o}L${u + (u - x) * o} ${v + (v - y) * o}"/>`; }).join("")}</svg></div>`;
const renkler = `<small class="tm-renk"><i class="alperen"></i>Alperen <i class="zeynep"></i>Zeynep <i class="ikisi"></i>birlikte</small>`;

function odulHtml(d) {
  const o = d.odul, tam = d.dolu === 9;
  if (!o) return `<div class="kk-alt">Ödülleri seç</div>${secimHtml({})}`;
  const onayla = !o.onay && o.oneren !== ben();
  const durum = tam ? `<b>Kartın tamamı doldu!</b><span>İkinizin ödülü:</span><strong>${escapeHtml(o.kart)}</strong>` : d.sira.length ? `<b>${d.sira.length === 1 ? "Bir sıra tamam!" : `${d.sira.length} sıra tamam!`}</b><span>Seçtiğiniz ödül açıldı:</span><strong>${escapeHtml(o.sira)}</strong><span>Bütün kart dolarsa: ${escapeHtml(o.kart)}</span>` : "";
  return `${durum ? `<div class="tm-odul">${durum}<svg class="yu-svg" viewBox="-60 0 120 124" aria-hidden="true">${kedi("luna-otur", 0, 122, 116)}</svg></div>` : `<div class="tm-soz"><div>Bir sıra: <b>${escapeHtml(o.sira)}</b></div><div>Bütün kart: <b>${escapeHtml(o.kart)}</b></div></div>`}
    ${onayla ? `<p class="muted" style="margin:10px 0 0;">${ad(o.oneren)} bu ödülleri önerdi.</p><div class="kk-dugmeler"><button class="kk-d dolu" onclick="tmOnay()">Anlaştık</button><button class="kk-d" onclick="tmOdulDegis()">Başka öner</button></div>` : d.sira.length ? "" : `<button class="kk-d tam" onclick="tmOdulDegis()">${o.onay ? "Ödülleri değiştir" : `${escapeHtml(profileDisplayName(partnerProfileId()))} henüz onaylamadı, değiştir`}</button>`}`;
}
let secim = null;
const secimHtml = (o) => { secim ||= { sira: o.sira || ODUL.sira[0], kart: o.kart || ODUL.kart[0] }; return ["sira", "kart"].map(t => `<p class="muted" style="margin:8px 0 6px;">${t === "sira" ? "Bir sıra dolunca" : "Bütün kart dolunca"}</p><input class="tm-gir" id="tmGir_${t}" maxlength="40" value="${escapeHtml(secim[t])}" oninput="tmOdulYaz('${t}', this.value)" aria-label="Ödül"><div class="chip-row">${ODUL[t].map((x, i) => `<button class="chip" onclick="tmOdulSec('${t}', ${i})">${x}</button>`).join("")}</div>`).join("") + `<button class="kk-d dolu tam" onclick="tmOdulKoy()">Bu ödülleri öner</button>`; };

panelEkle("tombala", () => {
  const d = kartDurumu();
  if (!d) return { ad: "🎯 Haftanın tombalası", ic: `<p class="muted" style="margin:0;">Bu haftanın işlerinden dokuzu ortak karta dizilir. Kim yaparsa kutu onun rengine döner, sıra dolunca birlikte seçtiğiniz ödül açılır.</p><button class="kk-d dolu tam" onclick="tmDiz()">Bu haftanın kartını diz</button>` };
  const g = kartDurumu(gunEkle(d.h, -7));
  return { ad: "🎯 Haftanın tombalası", ic: `<div class="row" style="margin-bottom:10px;">${renkler}<small class="muted">${d.dolu}/9</small></div>${kutuHtml(d)}
    ${secim && d.odul ? secimHtml(d.odul) : odulHtml(d)}
    <p class="muted" style="margin:12px 0 0;font-size:12.5px;">Listede bitirdiğin iş kartta kendiliğinden işaretlenir. Kart pazar gecesi biter${g ? `, geçen hafta ${g.dolu} kutu ve ${g.sira.length} sıra doldu` : ""}.</p>
    ${d.dolu ? "" : `<button class="kk-d tam" onclick="tmDiz()">İşleri yeniden diz</button>`}` };
}, { ortak: true });
kutuEkle("tombala", () => { const d = kartDurumu(); return ["🎯", "Tombala", !d ? "Haftanın kartını diz" : d.dolu === 9 ? "Kart doldu 🎉" : d.sira.length ? `${d.sira.length} sıra tamam` : `${d.dolu}/9 kutu`]; });
// Liste > Görev ekranındaki kart.
export function tombalaKarti() {
  const d = kartDurumu();
  return `<div class="card tm"><div class="row"><b>🎯 Haftanın tombalası</b><button class="btn btn-xs btn-ghost" onclick="kkPanel('tombala')">${d ? "Ödüller" : "Kartı diz"}</button></div>${d ? `${kutuHtml(d)}${d.sira.length && d.odul ? `<div class="tm-kisa">${d.dolu === 9 ? `Kart doldu: <b>${escapeHtml(d.odul.kart)}</b>` : `Sıra tamam: <b>${escapeHtml(d.odul.sira)}</b>`}</div>` : ""}` : `<div class="muted" style="margin-top:4px;">Dokuz iş ortak karta dizilir, sıra dolunca ödül açılır.</div>`}</div>`;
}

const tazele = () => { window.kkCiz?.(); renderSharedList(); };
// Yeni dolan sıra bir kez kutlanır; işi bitiren telefon eşe de haber verir.
export function tombalaBak() {
  const d = kartDurumu();
  if (!d) return;
  let eski = {};
  try { eski = JSON.parse(localStorage.getItem("arslanlife_tombala")) || {}; } catch {}
  const once = eski.h === d.h ? eski.n : 0, tam = d.dolu === 9;
  try { localStorage.setItem("arslanlife_tombala", JSON.stringify({ h: d.h, n: d.sira.length })); } catch {}
  if (d.sira.length <= once) return;
  const odul = d.odul && (tam ? d.odul.kart : d.odul.sira), soz = `${tam ? "Bütün kart doldu" : "Bir sıra tamam"}${odul ? `: ${odul}` : ", ödülünü seçin"}`;
  setTimeout(() => showToast(`🎯 ${soz}`, { type: "success", duration: 5000 }), 500);
  eseHaber("🎯 Tombala", soz, { git: "panel&ad=tombala" });
}
export function tmDiz() { const h = getStartOfWeekISO(); if (kartDurumu()?.dolu) return; yaz(h, { isler: isleriSec(h), kuran: ben() }); tazele(); }
export function tmTikla(i) {
  const d = kartDurumu(), x = d?.kutu[i], id = `${d?.h}-${i}`;
  if (!x) return;
  if (x.kim && x.kim !== ben() && x.kim !== "ikisi") { showToast(`Bunu ${ad(x.kim)} yaptı.`); return; }
  if (x.gorev && !x.elle) { gorevYeniden(x.gorev.g, x.gorev.x.id); showToast(`"${x.is}" listede yeniden açıldı.`, { undoLabel: "Geri Al", onUndo: () => { tmTikla(i); } }); tazele(); return; }
  if (x.elle) { yaz(id, { deleted: true }); tazele(); return; }
  const is = getPendingTasks().filter(t => t.date <= todayISO() || !t.routineId).find(t => sadeYazi(t.text) === sadeYazi(x.is));
  if (is) completeTaskFromHome(is.date, is.id); else { yaz(id, { is: x.is, kim: ben() }); tombalaBak(); }
  tazele();
}
export function tmOdulYaz(t, v) { secim[t] = v; }
export function tmOdulSec(t, i) { secim[t] = ODUL[t][i]; const e = document.getElementById(`tmGir_${t}`); if (e) e.value = secim[t]; }
export function tmOdulDegis() { const o = kartDurumu()?.odul || {}; secim = { sira: o.sira || ODUL.sira[0], kart: o.kart || ODUL.kart[0] }; window.kkCiz(); }
export function tmOdulKoy() {
  const sira = secim.sira.trim(), kart = secim.kart.trim();
  if (!sira || !kart) { showToast("İki ödülü de yaz."); return; }
  yaz(`${getStartOfWeekISO()}-odul`, { sira, kart, oneren: ben(), onay: false });
  secim = null;
  eseHaber("🎯 Tombala ödülü", `${profileDisplayName()}: sıraya ${sira}, bütün karta ${kart}. Anlaştık mı?`, { git: "panel&ad=tombala" });
  tazele();
}
export function tmOnay() { yaz(`${getStartOfWeekISO()}-odul`, { onay: true }); eseHaber("🎯 Anlaştık", `${profileDisplayName()} ödülleri onayladı.`, { git: "panel&ad=tombala" }); tazele(); }
