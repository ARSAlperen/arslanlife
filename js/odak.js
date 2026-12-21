// ================= TEK HAREKETLİK ANTRENMAN EKRANI =================
// Ekranda yalnız sıradaki set durur. Hangi setin sırada olduğuna koc.js (getHedef) karar verir,
// böylece koç şeridi ile bu ekran hep aynı şeyi söyler.
import { state, saveLocal, escapeHtml, formatShortDate } from "./state.js?v=8.9.0";
import { getHedef, setKg, restFor, rirText } from "./koc.js?v=8.9.0";
import { getExerciseLogs, isBodyweight, isAssisted, kgStep, parseRepRange } from "./antrenor.js?v=8.9.0";

const num = (v) => parseFloat(v) || 0;
const HIS = { kolay: "😌", tam: "💪", zor: "🥵" };

let hooks = { render() {}, finishSet() {}, undoSet() {} };
export function registerOdakHooks(h) { hooks = { ...hooks, ...h }; }

let taslak = { key: "", kg: 0, reps: 0 }; // ekrandaki, henüz işaretlenmemiş değerler

const getSess = () => state.spor.activeSession;
const blockLeft = (b) => b.items.some(it => it.sets.some(s => !s.done));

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

function getTaslak(sess, h) {
  const key = [sess.id, h.block.id, h.iIdx, h.sIdx, h.ex.name].join("|");
  if (taslak.key !== key) {
    const kg = setKg(sess, h);
    taslak = { key, kg, reps: hazirTekrar(h, kg) };
  }
  return taslak;
}

function satir(label, field, value, bos) {
  return `
        <div class="odak-satir">
          <button type="button" onclick="odakAdim('${field}',-1)" aria-label="${label} azalt">−</button>
          <label><input data-odak="${field}" type="number" inputmode="${field === "kg" ? "decimal" : "numeric"}" step="any" min="0" value="${value || ""}" placeholder="${bos}" onfocus="this.select()" oninput="odakYaz('${field}',this.value)" /><span>${label}</span></label>
          <button type="button" onclick="odakAdim('${field}',1)" aria-label="${label} artır">+</button>
        </div>`;
}

export function renderOdakHtml(sess) {
  const h = getHedef(sess);
  const liste = renderListe(sess, h);
  if (!h) {
    const any = sess.blocks.length > 0;
    return `
      <div class="card" id="odak" style="text-align:center;padding:26px 16px;">
        <div style="font-size:34px;">${any ? "🏁" : "➕"}</div>
        <div style="font-weight:800;font-size:18px;margin-top:6px;">${any ? "Tüm setler tamam" : "Hareket ekleyerek başla"}</div>
      </div>${liste}`;
  }
  const { ex, block } = h;
  const t = getTaslak(sess, h);
  const last = getExerciseLogs(ex.name)[0];
  const es = block.items.length > 1 ? block.items.filter(it => it !== ex).map(it => it.name).join(", ") : "";
  const done = ex.sets.map((s, i) => s.done
    ? `<button type="button" class="chip active-green" onclick="odakDuzelt(${h.bIdx},${h.iIdx},${i})">${i + 1}: ${s.kg || "vücut"}×${s.reps || "?"} ${HIS[s.his] || ""}</button>`
    : `<span class="chip ${i === h.sIdx ? "active" : ""}">${i + 1}</span>`).join("");
  const kgBos = isBodyweight(ex.name) ? "vücut" : "kg?";
  return `
      <div class="card" id="odak">
        <div class="row" style="align-items:flex-start;">
          <div style="flex:1;min-width:0;">
            <div style="font-weight:800;font-size:19px;line-height:1.25;">${escapeHtml(ex.name)}</div>
            <div style="font-size:13px;margin-top:4px;">🎯 ${escapeHtml(ex.repsTarget)} tekrar <span class="muted">• ${rirText()}</span></div>
            ${last ? `<div class="muted" style="font-size:12px;margin-top:2px;">Geçen (${formatShortDate(last.date)}): ${escapeHtml(last.sets.map(s => `${s.kg || "-"}×${s.reps || "-"}`).join(", "))}</div>` : ""}
            ${ex.setsNote ? `<div class="muted" style="font-size:12px;margin-top:2px;">${escapeHtml(ex.setsNote)}</div>` : ""}
            ${es ? `<div style="font-size:12px;margin-top:2px;">⚡ Süperset: ${escapeHtml(es)}</div>` : ""}
          </div>
          <button class="btn btn-xs btn-ghost" onclick="openAltModal(${h.bIdx},${h.iIdx})">🔄 Değiştir</button>
        </div>
        <div class="chip-wrap" style="margin:12px 0 4px;">${done}</div>
        ${satir(isAssisted(ex.name) ? "kg yardım" : "kg", "kg", t.kg, kgBos)}
        ${satir("tekrar", "reps", t.reps, "0")}
        <button type="button" class="btn btn-green odak-bitti" onclick="odakBitti()">✓ Set ${h.sIdx + 1} bitti</button>
        <div style="display:flex;gap:6px;margin-top:8px;">
          <button class="btn btn-xs btn-ghost" onclick="addSetToExercise(${h.bIdx},${h.iIdx})">+ Set</button>
          ${ex.sets.length > 1 && !ex.sets[ex.sets.length - 1].done ? `<button class="btn btn-xs btn-ghost" onclick="removeSetFromExercise(${h.bIdx},${h.iIdx})">− Set</button>` : ""}
          <button class="btn btn-xs btn-ghost" onclick="kocGitSonraki()">Sonraki hareket ›</button>
        </div>
      </div>${liste}`;
}

function renderListe(sess, h) {
  if (!sess.blocks.length) return "";
  return `
      <div class="card">
        <div class="row" style="margin-bottom:4px;">
          <div style="font-weight:700;font-size:13.5px;">Bugünün hareketleri</div>
          <button class="btn btn-xs btn-ghost" onclick="odakListe()">📋 Tüm setler</button>
        </div>
        ${sess.blocks.map((b, bIdx) => {
          const sets = b.items.flatMap(it => it.sets);
          const done = sets.filter(s => s.done).length;
          const now = h?.bIdx === bIdx;
          return `
        <div class="list-item" style="cursor:pointer;${now ? "font-weight:700;" : ""}${done === sets.length ? "opacity:0.55;" : ""}" onclick="odakSec(${bIdx})">
          <span style="font-size:13px;">${done === sets.length ? "✅" : (now ? "▶️" : "▫️")} ${escapeHtml(b.items.map(it => it.name).join(" + "))}</span>
          <span class="muted" style="font-size:12px;">${done}/${sets.length}</span>
        </div>`;
        }).join("")}
      </div>`;
}

export function odakYaz(field, value) { taslak[field] = Math.max(0, num(value)); }

export function odakAdim(field, yon) {
  const v = taslak[field];
  if (field === "reps") taslak.reps = Math.max(1, v + yon);
  else {
    // Aşağı inerken bir alt basamağın adımı kullanılır ki 25 → 23 → 25 aynı yoldan dönsün.
    const step = yon > 0 ? (v ? kgStep(v) : 2.5) : (v <= 2.5 ? v : kgStep(v - 0.1));
    taslak.kg = Math.max(0, Math.round((v + yon * step) * 10) / 10);
  }
  const el = document.querySelector(`#odak [data-odak="${field}"]`);
  if (el) el.value = taslak[field] || "";
}

export function odakBitti() {
  const sess = getSess();
  const h = sess && getHedef(sess);
  if (!h) return;
  const t = getTaslak(sess, h);
  if (!t.reps) { document.querySelector('#odak [data-odak="reps"]')?.focus(); return; }
  const set = h.ex.sets[h.sIdx];
  set.kg = t.kg ? String(t.kg) : "";
  set.reps = String(t.reps);
  document.activeElement?.blur?.();
  hooks.finishSet(h.bIdx, h.iIdx, h.sIdx, restFor(h));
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
