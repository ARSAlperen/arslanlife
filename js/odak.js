// ================= TEK HAREKETLİK ANTRENMAN EKRANI =================
// Ekranda yalnız sıradaki set durur. Hangi setin sırada olduğuna koc.js (getHedef) karar verir,
// böylece koç şeridi ile bu ekran hep aynı şeyi söyler.
import { state, saveLocal, escapeHtml, formatShortDate } from "./state.js?v=9.19.0";
import { getHedef, setKg, rirText, getIsinma } from "./koc.js?v=9.19.0";
import { kirmaNotu } from "./gelisim.js?v=9.19.0";
import { getExerciseLogs, isBodyweight, isAssisted, kgStep, parseRepRange, exerciseKey, ensureCoach } from "./antrenor.js?v=9.19.0";

const num = (v) => parseFloat(v) || 0;
const HIS = { kolay: "😌", tam: "💪", zor: "🥵" };

let hooks = { render() {}, finishSets() {}, undoSet() {}, dinlen() {}, save() {} };
export function registerOdakHooks(h) { hooks = { ...hooks, ...h }; }

let taslak = {}; // ekrandaki, henüz işaretlenmemiş değerler: { anahtar: { kg, reps } }

const getSess = () => state.spor.activeSession;
const blockLeft = (b) => b.items.some(it => it.sets.some(s => !s.done));

// Bu turda yapılacaklar: tek harekette bir set, süpersette aynı sıradaki iki set.
function getTur(sess) {
  const h = getHedef(sess);
  if (!h) return [];
  return h.block.items.map((ex, iIdx) => ({ ...h, ex, iIdx })).filter(x => x.ex.sets[h.sIdx] && !x.ex.sets[h.sIdx].done);
}

// Hazır gelen tekrar: bugünkü önceki set, yoksa aynı kg ile geçen seferki, yoksa hedefin altı.
function hazirTekrar(h, kg) {
  const { min, max } = parseRepRange(h.ex.repsTarget);
  const own = num(h.ex.sets[h.sIdx].reps);
  if (own) return own;
  const prev = h.ex.sets[h.sIdx - 1];
  if (prev?.done && num(prev.reps) && num(prev.kg) === kg) return num(prev.reps);
  const last = getExerciseLogs(h.ex.name)[0]?.sets[h.sIdx];
  return last && num(last.kg) === kg && num(last.reps) ? Math.min(max, num(last.reps)) : min;
}

const anahtar = (sess, h) => [sess.id, h.block.id, h.iIdx, h.sIdx, h.ex.name].join("|");

function getTaslak(sess, h) {
  const key = anahtar(sess, h);
  if (!taslak[key]) {
    // Yalnız bu turun değerleri tutulur.
    const bu = getTur(sess).map(x => anahtar(sess, x));
    taslak = Object.fromEntries(Object.entries(taslak).filter(([k]) => bu.includes(k)));
    const kg = setKg(sess, h);
    taslak[key] = { kg, reps: hazirTekrar(h, kg) };
  }
  return taslak[key];
}

const KISA = [
  [/leg press/, "Leg press"], [/hip thrust|glute bridge/, "Hip thrust"], [/romanian|deadlift/, "RDL"], [/back extension/, "Back ext."], [/leg curl/, "Leg curl"],
  [/leg extension/, "Leg ext."], [/squat/, "Squat"], [/abduction/, "Kalça açma"], [/external rotation/, "Dış rotasyon"], [/dead bug|pallof|bird dog/, "Karın"],
  [/hammer/, "Hammer"], [/face pull|pull-apart/, "Face Pull"], [/rear delt|reverse pec/, "Arka omuz"], [/lateral raise/, "Yan omuz"],
  [/shoulder press|arnold/, "Omuz press"], [/triceps|pushdown|skullcrusher|overhead/, "Triceps"], [/curl/, "Biceps"],
  [/straight-arm|pullover/, "Pullover"], [/pull-up|barfiks/, "Barfiks"], [/pulldown/, "Lat pulldown"], [/single-arm|tek kol/, "Tek kol row"], [/row/, "Row"],
  [/fly|pec deck/, "Fly"], [/incline/, "Incline"], [/dips/, "Dips"], [/chest press|bench/, "Göğüs press"]
];
const kisaAd = (name) => KISA.find(([re]) => re.test(String(name).toLowerCase()))?.[1] || String(name).split(/[(/]/)[0].trim().slice(0, 16);

// Günün planı tek bakışta: yapılan ✓, sıradaki renkli, dokununca o harekete geçer.
export function renderPlanHtml(sess) {
  const h = getHedef(sess);
  return sess.blocks.map((b, bIdx) => {
    const sets = b.items.flatMap(it => it.sets);
    const done = sets.filter(s => s.done).length;
    const bitti = done === sets.length;
    return `<button type="button" class="plan-chip ${h?.bIdx === bIdx ? "simdi" : (bitti ? "bitti" : "")}" onclick="odakSec(${bIdx})">${bitti ? "✓ " : ""}${escapeHtml(b.items.map(it => kisaAd(it.name)).join(" + "))}${bitti ? "" : ` <b>${done}/${sets.length}</b>`}</button>`;
  }).join("");
}

function satir(iIdx, label, field, value, bos) {
  return `
        <div class="odak-satir">
          <button type="button" onclick="odakAdim(${iIdx},'${field}',-1)" aria-label="${label} azalt">−</button>
          <label><input data-odak="${iIdx}-${field}" type="number" inputmode="${field === "kg" ? "decimal" : "numeric"}" step="any" min="0" value="${value || ""}" placeholder="${bos}" onfocus="this.select()" oninput="odakYaz(${iIdx},'${field}',this.value)" /><span>${label}</span></label>
          <button type="button" onclick="odakAdim(${iIdx},'${field}',1)" aria-label="${label} artır">+</button>
        </div>`;
}

function hareketHtml(sess, h, ikili) {
  const { ex } = h;
  const t = getTaslak(sess, h);
  const last = getExerciseLogs(ex.name)[0];
  const gecen = last ? escapeHtml(last.sets.map(s => `${s.kg || "-"}×${s.reps || "-"}`).join(", ")) : "";
  const setler = ex.sets.map((s, i) => s.done
    ? `<button type="button" class="chip active-green" onclick="odakDuzelt(${h.bIdx},${h.iIdx},${i})">${i + 1}: ${s.kg || "vücut"}×${s.reps || "?"} ${HIS[s.his] || ""}</button>`
    : `<span class="chip ${i === h.sIdx ? "active" : ""}">${i + 1}</span>`).join("");
  const isinma = getIsinma(sess, h).map((x, i) => {
    const bitti = i < (ex.isinma || 0);
    return `<button type="button" class="chip isinma ${bitti ? "active-green" : ""}" onclick="odakIsinma(${i})">${bitti ? "✓" : "🔥"} ${x.kg || "hafif"}×${x.reps}</button>`;
  }).join("");
  const kgSatir = satir(h.iIdx, isAssisted(ex.name) ? "kg yardım" : "kg", "kg", t.kg, isBodyweight(ex.name) ? "vücut" : "kg?");
  const tekrarSatir = satir(h.iIdx, "tekrar", "reps", t.reps, "0");
  return `
        <div class="row" style="align-items:flex-start;">
          <div style="flex:1;min-width:0;">
            <div ${ikili ? `class="tek-satir"` : ""} style="font-weight:800;font-size:${ikili ? 16 : 19}px;line-height:1.25;">${ikili ? `<span class="badge superset">${escapeHtml(ex.code)}</span> ` : ""}${escapeHtml(ex.name)}</div>
            <div ${ikili ? `class="tek-satir"` : ""} style="font-size:13px;margin-top:4px;">🎯 ${escapeHtml(ex.repsTarget)} tekrar <span class="muted">${ikili ? (gecen ? `• Geçen ${gecen}` : "") : `• ${rirText()}`}</span></div>
            ${gecen && !ikili ? `<div class="muted" style="font-size:12px;margin-top:2px;">Geçen (${formatShortDate(last.date)}): ${gecen}</div>` : ""}
            ${ex.setsNote ? `<div class="muted ${ikili ? "tek-satir" : ""}" style="font-size:12px;margin-top:2px;">${escapeHtml(ex.setsNote)}</div>` : ""}
            ${kirmaNotu(ex.name) ? `<div style="font-size:12px;margin-top:3px;color:#fcd34d;">${escapeHtml(kirmaNotu(ex.name).not)}</div>` : ""}
          </div>
          <button class="btn btn-xs btn-ghost" onclick="openAltModal(${h.bIdx},${h.iIdx})">🔄${ikili ? "" : " Değiştir"}</button>
        </div>
        <div class="chip-wrap" style="margin:${ikili ? "6px 0 0" : "12px 0 4px"};">${isinma}${setler}</div>
        ${ikili ? `<div class="odak-ikili">${kgSatir}${tekrarSatir}</div>` : kgSatir + tekrarSatir}`;
}

export function renderOdakHtml(sess) {
  const tur = getTur(sess);
  const liste = renderListe(sess);
  if (!tur.length) {
    const any = sess.blocks.length > 0;
    return `
      <div class="card" id="odak" style="text-align:center;padding:26px 16px;">
        <div style="font-size:34px;">${any ? "🏁" : "➕"}</div>
        <div style="font-weight:800;font-size:18px;margin-top:6px;">${any ? "Tüm setler tamam" : "Hareket ekleyerek başla"}</div>
      </div>${liste}`;
  }
  const { bIdx, block, sIdx } = tur[0];
  const superset = block.items.length > 1;
  const ex = tur[0].ex;
  return `
      <div class="card" id="odak">
        ${tur.map(h => hareketHtml(sess, h, superset)).join(`<div style="border-top:1px solid var(--card-border);margin:9px 0;"></div>`)}
        <button type="button" class="btn btn-green odak-bitti" onclick="odakBitti()">✓ ${superset && tur.length > 1 ? `Tur ${sIdx + 1} bitti (ikisi de)` : `Set ${sIdx + 1} bitti`}</button>
        <div style="display:flex;gap:6px;margin-top:8px;align-items:center;flex-wrap:wrap;">
          ${superset ? "" : `<button class="btn btn-xs btn-ghost" onclick="addSetToExercise(${bIdx},0)">+ Set</button>
          ${ex.sets.length > 1 && !ex.sets[ex.sets.length - 1].done ? `<button class="btn btn-xs btn-ghost" onclick="removeSetFromExercise(${bIdx},0)">− Set</button>` : ""}`}
          <button class="btn btn-xs btn-ghost" onclick="doluAlet()">Alet dolu</button>
          <button class="btn btn-xs btn-ghost" onclick="kocGitSonraki()">Sonraki${superset ? "" : " hareket"} ›</button>
          ${tur.filter(h => !(isBodyweight(h.ex.name) && !getTaslak(sess, h).kg)).map(h => `<button class="btn btn-xs btn-ghost" onclick="odakAdimAc(${h.iIdx})">⚙️ ${superset ? escapeHtml(h.ex.code) + " " : ""}±${kgStep(getTaslak(sess, h).kg, h.ex.name)} kg</button>`).join("")}
          ${superset ? `<span class="muted" style="font-size:12px;">⚡ Arka arkaya yap, sonra ${block.rest} sn dinlen</span>` : ""}
        </div>
        ${adimHtml(sess, tur)}
      </div>${liste}`;
}

// Makinenin gerçek kg adımı: bir kez seçilir, +/- düğmeleri ve koçun önerileri buna uyar.
const ADIMLAR = [1, 1.25, 2, 2.5, 4, 5, 7, 10];
let adimAcik = null; // iIdx
function adimHtml(sess, tur) {
  const h = tur.find(x => x.iIdx === adimAcik);
  if (!h) return "";
  const secili = parseFloat(state.spor.coach?.adim?.[exerciseKey(h.ex.name)]) || 0;
  return `
        <div class="section-box" style="margin-top:8px;">
          <div class="muted" style="font-size:12px;margin-bottom:6px;">${escapeHtml(h.ex.name)}: ağırlık kaçar kg artıyor?</div>
          <div class="chip-wrap">${[0, ...ADIMLAR].map(a => `<div class="chip ${a === secili ? "active" : ""}" onclick="odakAdimSec(${h.iIdx},${a})">${a || "Otomatik"}</div>`).join("")}</div>
        </div>`;
}
export function odakAdimAc(iIdx) { adimAcik = adimAcik === iIdx ? null : iIdx; hooks.render(); }
export function odakAdimSec(iIdx, adim) {
  const h = getTur(getSess()).find(x => x.iIdx === iIdx);
  if (!h) return;
  const c = ensureCoach();
  const key = exerciseKey(h.ex.name);
  c.adim = { ...(c.adim || {}) };
  if (adim) c.adim[key] = adim; else delete c.adim[key];
  adimAcik = null;
  taslak = {};
  hooks.save();
}
export function odakIsinma(i) {
  const h = getTur(getSess())[0];
  if (!h) return;
  const geri = i < (h.ex.isinma || 0);
  h.ex.isinma = geri ? i : i + 1;
  if (!geri) hooks.dinlen(45);
  hooks.save();
}

function renderListe(sess) {
  return sess.blocks.length ? `<button class="btn btn-sm btn-ghost" style="margin-bottom:12px;" onclick="odakListe()">📋 Tüm setleri göster</button>` : "";
}

function turdaki(iIdx) {
  const sess = getSess();
  const h = sess && getTur(sess).find(x => x.iIdx === iIdx);
  return h ? getTaslak(sess, h) : null;
}

export function odakYaz(iIdx, field, value) {
  const t = turdaki(iIdx);
  if (t) t[field] = Math.max(0, num(value));
}

export function odakAdim(iIdx, field, yon) {
  const t = turdaki(iIdx);
  if (!t) return;
  const v = t[field];
  const ad = getTur(getSess()).find(x => x.iIdx === iIdx).ex.name;
  if (field === "reps") t.reps = Math.max(1, v + yon);
  else {
    // Aşağı inerken bir alt basamağın adımı kullanılır ki 25 → 23 → 25 aynı yoldan dönsün.
    const step = yon > 0 ? (v ? kgStep(v, ad) : kgStep(25, ad)) : Math.min(v, v <= 2.5 ? v : kgStep(v - 0.1, ad));
    t.kg = Math.max(0, Math.round((v + yon * step) * 10) / 10);
  }
  const el = document.querySelector(`#odak [data-odak="${iIdx}-${field}"]`);
  if (el) el.value = t[field] || "";
}

export const siradakiSetler = () => { const s = getSess(); return s ? getTur(s).map(h => { const t = getTaslak(s, h); return { iIdx: h.iIdx, ad: h.ex.name, kg: t.kg, tekrar: t.reps }; }) : []; };
export function odakBitti() {
  const sess = getSess();
  const tur = sess ? getTur(sess) : [];
  if (!tur.length) return;
  const degerler = tur.map(h => ({ h, t: getTaslak(sess, h) }));
  const eksik = degerler.find(({ t }) => !t.reps);
  if (eksik) { document.querySelector(`#odak [data-odak="${eksik.h.iIdx}-reps"]`)?.focus(); return; }
  document.activeElement?.blur?.();
  degerler.forEach(({ h, t }) => {
    const set = h.ex.sets[h.sIdx];
    set.kg = t.kg ? String(t.kg) : "";
    set.reps = String(t.reps);
  });
  hooks.finishSets(tur.map(h => [h.bIdx, h.iIdx, h.sIdx]), tur[0].block.rest);
}

// Yapılmış sete dokununca tekrar açılır; değerleri durur, düzeltip yeniden işaretlenir.
export function odakDuzelt(bIdx, iIdx, sIdx) { hooks.undoSet(bIdx, iIdx, sIdx); }

export function odakSec(bIdx) {
  const sess = getSess();
  const b = sess?.blocks[bIdx];
  if (!b) return;
  if (!blockLeft(b)) { odakListe(bIdx); return; }
  sess.sonSet = { bid: b.id, i: -1, s: 0 };
  saveLocal();
  hooks.render();
  document.getElementById("odak")?.scrollIntoView({ behavior: "smooth", block: "center" });
}

// Koç kartı seti bitiren düğmenin üstüne biniyorsa sayfa, düğme görünecek kadar kayar.
export function odakGorunur() {
  requestAnimationFrame(() => {
    const b = document.querySelector("#odak [onclick^='odakBitti']")?.getBoundingClientRect(), k = document.querySelector(".koc-dock")?.getBoundingClientRect();
    if (b?.height && k?.height && b.bottom + 12 > k.top) window.scrollBy({ top: b.bottom + 12 - k.top, behavior: "smooth" });
  });
}

export function kocGitSonraki() {
  const sess = getSess();
  const h = sess && getHedef(sess);
  if (!h) return;
  const n = sess.blocks.length;
  for (let k = 1; k < n; k++) {
    const i = (h.bIdx + k) % n;
    if (blockLeft(sess.blocks[i])) { odakSec(i); return; }
  }
}

// Tüm setlerin göründüğü eski liste; geriye dönük düzeltmeler için.
let listeAcik = false;
export const isListeAcik = () => listeAcik;
export function odakListe(bIdx = -1) {
  listeAcik = bIdx >= 0 ? true : !listeAcik;
  hooks.render();
  if (bIdx >= 0) document.getElementById(`ex-${bIdx}-0`)?.scrollIntoView({ block: "center" });
}
