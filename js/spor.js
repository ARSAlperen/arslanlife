import { state, WORKOUT_TEMPLATES, saveLocal, todayISO, getStartOfWeekISO, formatShortDate, escapeHtml } from "./state.js";
import { pushPersonalToCloud } from "./firebase.js";

let currentSporTab = "ozet";
let timerInterval = null;
let timerSeconds = 0;
let altTarget = null;
let onHomeRefresh = () => {};

export function setSporHomeCallback(cb) {
  onHomeRefresh = cb;
}

export function getWeeklyStats() {
  const start = getStartOfWeekISO();
  const thisWeek = state.spor.history.filter(h => h.date >= start);
  const counts = { A: 0, B: 0, Pilates: 0, Voleybol: 0, Serbest: 0 };
  thisWeek.forEach(h => { if (counts[h.type] !== undefined) counts[h.type]++; });
  const t = state.spor.targets;
  const doneTotal = Math.min(counts.A, t.A) + Math.min(counts.B, t.B) + Math.min(counts.Pilates, t.Pilates) + Math.min(counts.Voleybol, t.Voleybol);
  const goalTotal = t.A + t.B + t.Pilates + t.Voleybol;
  return { counts, targets: t, doneTotal, goalTotal, start };
}

export function getNextRecommendedStrength() {
  const lastStrength = state.spor.history.find(h => h.type === "A" || h.type === "B");
  if (!lastStrength) return "A";
  return lastStrength.type === "A" ? "B" : "A";
}

function getLastPerformance(exId, exName) {
  for (const h of state.spor.history) {
    if (!h.blocks) continue;
    for (const b of h.blocks) {
      for (const it of b.items) {
        if (it.id === exId || it.name === exName) {
          const validSets = (it.sets || []).filter(s => s.kg || s.reps);
          if (validSets.length) {
            const best = validSets.reduce((a, b) => (parseFloat(b.kg || 0) >= parseFloat(a.kg || 0) ? b : a), validSets[0]);
            return {
              date: h.date,
              kg: best.kg || "",
              reps: best.reps || "",
              text: `Son: ${best.kg ? best.kg + " kg" : "-"} × ${best.reps || "-"} (${formatShortDate(h.date)})`
            };
          }
        }
      }
    }
  }
  return null;
}

export function setSporTab(tab) {
  currentSporTab = tab;
  ["ozet","aktif","gecmis","kilo"].forEach(t => {
    const el = document.getElementById("sporTab-" + t);
    if (el) el.classList.toggle("active", t === tab);
  });
  renderSpor();
}

export function startWorkoutSession(type) {
  if (state.spor.activeSession) {
    if (!confirm("Devam eden bir antrenman var. Onu iptal edip yenisini başlatmak istiyor musun?")) return;
  }
  let blocks = [];
  let title = "Serbest Antrenman";
  if (type === "A" || type === "B") {
    title = type === "A" ? "Üst Vücut A (İtiş + Süperset)" : "Üst Vücut B (Çekiş + Süperset)";
    blocks = WORKOUT_TEMPLATES[type].map(b => ({
      id: b.id,
      type: b.type,
      label: b.label || "",
      rest: b.rest,
      items: b.items.map(it => ({
        id: it.id,
        code: it.code || "",
        name: it.name,
        repsTarget: it.reps,
        alts: [...(it.alts || [it.name])],
        sets: Array.from({ length: it.sets }, () => ({ kg: "", reps: "", done: false }))
      }))
    }));
  }
  state.spor.activeSession = {
    id: Date.now(),
    date: todayISO(),
    startedAt: Date.now(),
    type,
    title,
    blocks
  };
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  setSporTab("aktif");
}

export function quickLogActivity(type) {
  const label = type === "Pilates" ? "Reformer Pilates (1 Saat)" : "Voleybol (2 Saat)";
  state.spor.history.unshift({
    id: Date.now(),
    date: todayISO(),
    type,
    title: label,
    blocks: []
  });
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
}

export function updateActiveSet(bIdx, iIdx, sIdx, field, val) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  sess.blocks[bIdx].items[iIdx].sets[sIdx][field] = val;
  saveLocal();
  pushPersonalToCloud();
}

export function toggleActiveSetDone(bIdx, iIdx, sIdx, restSec) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const setObj = sess.blocks[bIdx].items[iIdx].sets[sIdx];
  setObj.done = !setObj.done;
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
  if (setObj.done && restSec) startTimer(restSec);
}

export function addSetToExercise(bIdx, iIdx) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const sets = sess.blocks[bIdx].items[iIdx].sets;
  const last = sets[sets.length - 1] || { kg: "", reps: "" };
  sets.push({ kg: last.kg, reps: last.reps, done: false });
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

export function removeSetFromExercise(bIdx, iIdx) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const sets = sess.blocks[bIdx].items[iIdx].sets;
  if (sets.length <= 1) return;
  sets.pop();
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

export function openAltModal(bIdx, iIdx) {
  const sess = state.spor.activeSession;
  if (!sess) return;
  altTarget = { bIdx, iIdx };
  const ex = sess.blocks[bIdx].items[iIdx];
  const alts = ex.alts && ex.alts.length ? ex.alts : [ex.name];
  document.getElementById("altList").innerHTML = alts.map(name => `
    <button class="btn ${name === ex.name ? 'btn-green' : 'btn-ghost'}" style="margin-bottom:8px;text-align:left;" onclick="selectAltEncoded('${encodeURIComponent(name)}')">
      ${name === ex.name ? '✓ ' : ''}${escapeHtml(name)}
    </button>`).join("");
  document.getElementById("customAltInput").value = "";
  document.getElementById("altModal").classList.remove("hidden");
}

export function closeAltModal() {
  document.getElementById("altModal").classList.add("hidden");
  altTarget = null;
}

export function selectAltEncoded(encodedName) {
  selectAlt(decodeURIComponent(encodedName));
}

function selectAlt(newName) {
  if (!altTarget || !state.spor.activeSession) return;
  const ex = state.spor.activeSession.blocks[altTarget.bIdx].items[altTarget.iIdx];
  ex.name = newName;
  if (!ex.alts.includes(newName)) ex.alts.push(newName);
  saveLocal();
  pushPersonalToCloud();
  closeAltModal();
  renderSpor();
}

export function applyCustomAlt() {
  const val = document.getElementById("customAltInput").value.trim();
  if (!val) return;
  selectAlt(val);
}

export function addExtraExercise() {
  const input = document.getElementById("extraExName");
  const name = input.value.trim();
  if (!name || !state.spor.activeSession) return;
  state.spor.activeSession.blocks.push({
    id: "extra_" + Date.now(),
    type: "single",
    label: "Ekstra Hareket",
    rest: 90,
    items: [{
      id: "ex_" + name.toLowerCase().replace(/[^a-z0-9]/g, "_"),
      code: "+",
      name,
      repsTarget: "8-12",
      alts: [name],
      sets: [
        { kg: "", reps: "", done: false },
        { kg: "", reps: "", done: false },
        { kg: "", reps: "", done: false }
      ]
    }]
  });
  input.value = "";
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

export function finishWorkoutSession() {
  const sess = state.spor.activeSession;
  if (!sess) return;
  const mins = Math.max(1, Math.round((Date.now() - (sess.startedAt || Date.now())) / 60000));
  state.spor.history.unshift({
    id: sess.id,
    date: sess.date || todayISO(),
    type: sess.type,
    title: sess.title,
    durationMin: mins,
    blocks: sess.blocks
  });
  state.spor.activeSession = null;
  stopTimer();
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  setSporTab("ozet");
}

export function cancelWorkoutSession() {
  if (!confirm("Bu antrenmanı kaydetmeden iptal etmek istiyor musun?")) return;
  state.spor.activeSession = null;
  stopTimer();
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  setSporTab("ozet");
}

export function deleteHistoryItem(id) {
  if (!confirm("Bu kaydı geçmişten silmek istiyor musun?")) return;
  state.spor.history = state.spor.history.filter(h => h.id !== id);
  saveLocal();
  pushPersonalToCloud();
  onHomeRefresh();
  renderSpor();
}

export function startTimer(sec) {
  clearInterval(timerInterval);
  timerSeconds = sec;
  document.getElementById("timerBar").classList.remove("hidden");
  updateTimerText();
  timerInterval = setInterval(() => {
    timerSeconds--;
    updateTimerText();
    if (timerSeconds <= 0) {
      clearInterval(timerInterval);
      document.getElementById("timerDisplay").textContent = "Süre Doldu!";
    }
  }, 1000);
}

export function stopTimer() {
  clearInterval(timerInterval);
  const bar = document.getElementById("timerBar");
  if (bar) bar.classList.add("hidden");
}

function updateTimerText() {
  const m = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
  const s = String(timerSeconds % 60).padStart(2, "0");
  const disp = document.getElementById("timerDisplay");
  if (disp) disp.textContent = `${m}:${s}`;
}

export function addWeight() {
  const val = parseFloat(document.getElementById("weightInput").value);
  if (!val) return;
  state.spor.weights.push({ date: todayISO(), kg: val });
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
}

function renderActiveExercise(ex, bIdx, iIdx, restSec) {
  const last = getLastPerformance(ex.id, ex.name);
  const rows = ex.sets.map((s, sIdx) => `
    <div class="set-row">
      <span class="muted">Set ${sIdx + 1}</span>
      <input type="number" step="0.5" placeholder="${last && last.kg ? last.kg + ' kg' : 'kg'}" value="${s.kg || ''}" onchange="updateActiveSet(${bIdx},${iIdx},${sIdx},'kg',this.value)" />
      <input type="number" placeholder="${last && last.reps ? last.reps : ex.repsTarget}" value="${s.reps || ''}" onchange="updateActiveSet(${bIdx},${iIdx},${sIdx},'reps',this.value)" />
      <button class="check-btn ${s.done ? 'done' : ''}" onclick="toggleActiveSetDone(${bIdx},${iIdx},${sIdx},${restSec})">✓</button>
    </div>`).join("");

  return `
    <div class="ex-block">
      <div class="row" style="align-items:flex-start;">
        <div style="flex:1;">
          <div style="font-weight:600;font-size:14px;">
            ${ex.code ? `<span class="badge superset">${escapeHtml(ex.code)}</span> ` : ""}${escapeHtml(ex.name)}
          </div>
          ${last ? `<div class="last-perf">📈 ${escapeHtml(last.text)}</div>` : `<div class="muted" style="margin-top:2px;">Hedef: ${escapeHtml(ex.repsTarget)} tekrar</div>`}
        </div>
        <button class="btn btn-xs btn-ghost" onclick="openAltModal(${bIdx},${iIdx})">🔄 Değiştir</button>
      </div>
      ${rows}
      <div style="display:flex;gap:6px;margin-top:8px;">
        <button class="btn btn-xs btn-ghost" onclick="addSetToExercise(${bIdx},${iIdx})">+ Set Ekle</button>
        ${ex.sets.length > 1 ? `<button class="btn btn-xs btn-ghost" onclick="removeSetFromExercise(${bIdx},${iIdx})">- Set Sil</button>` : ""}
      </div>
    </div>`;
}

export function renderSpor() {
  const box = document.getElementById("spor-content");
  if (!box) return;

  if (currentSporTab === "ozet") {
    const ws = getWeeklyStats();
    const next = getNextRecommendedStrength();
    const pct = Math.min(100, Math.round((ws.doneTotal / (ws.goalTotal || 1)) * 100));
    const activeBanner = state.spor.activeSession ? `
      <div class="card" style="border-color:var(--green);background:rgba(16,185,129,0.1);">
        <div class="row">
          <div>
            <div class="badge green">Devam Eden Antrenman</div>
            <div style="font-weight:700;margin-top:4px;">${escapeHtml(state.spor.activeSession.title)}</div>
          </div>
          <button class="btn btn-sm btn-green" onclick="setSporTab('aktif')">Devam Et</button>
        </div>
      </div>` : "";

    box.innerHTML = `
      ${activeBanner}
      <div class="card">
        <div class="row">
          <div style="font-weight:700;font-size:15px;">Bu Haftanın Esnek Kotası</div>
          <span class="badge ${ws.doneTotal >= ws.goalTotal ? 'green' : ''}">${ws.doneTotal} / ${ws.goalTotal}</span>
        </div>
        <div class="muted" style="margin-top:2px;">Hangi gün gittiğin önemli değil — yaptıkça halkalar dolar.</div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="quota-grid">
          <div class="quota-pill ${ws.counts.A >= ws.targets.A ? 'done' : ''}">
            <div class="row"><span style="font-weight:700;">🏋️ Üst A</span><span>${ws.counts.A}/${ws.targets.A}</span></div>
            <div class="muted">İtiş + Süperset</div>
          </div>
          <div class="quota-pill ${ws.counts.B >= ws.targets.B ? 'done' : ''}">
            <div class="row"><span style="font-weight:700;">🏋️ Üst B</span><span>${ws.counts.B}/${ws.targets.B}</span></div>
            <div class="muted">Çekiş + Omuz</div>
          </div>
          <div class="quota-pill ${ws.counts.Pilates >= ws.targets.Pilates ? 'done' : ''}">
            <div class="row"><span style="font-weight:700;">🧘 Pilates</span><span>${ws.counts.Pilates}/${ws.targets.Pilates}</span></div>
            <div class="muted">Reformer (Esnek)</div>
          </div>
          <div class="quota-pill ${ws.counts.Voleybol >= ws.targets.Voleybol ? 'done' : ''}">
            <div class="row"><span style="font-weight:700;">🏐 Voleybol</span><span>${ws.counts.Voleybol}/${ws.targets.Voleybol}</span></div>
            <div class="muted">2 Saat (Esnek)</div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div>
            <span class="badge amber">Sıradaki Öneri</span>
            <div style="font-weight:700;font-size:16px;margin-top:4px;">Üst Vücut ${next}</div>
          </div>
          <button class="btn btn-sm btn-green" onclick="startWorkoutSession('${next}')">▶ Başlat</button>
        </div>
        <div class="muted" style="margin-bottom:10px;">İstersen diğerini veya serbest antrenmanı seçebilirsin:</div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="startWorkoutSession('A')">Üst A</button>
          <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="startWorkoutSession('B')">Üst B</button>
          <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="startWorkoutSession('Serbest')">Serbest</button>
        </div>
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">Hızlı Aktivite İşle (Esnek Gün)</div>
        <div class="grid-2" style="gap:8px;">
          <button class="btn btn-purple" onclick="quickLogActivity('Pilates')">🧘 Pilates Yaptım</button>
          <button class="btn btn-amber" onclick="quickLogActivity('Voleybol')">🏐 Voleybol Oynadım</button>
        </div>
      </div>`;
  } else if (currentSporTab === "aktif") {
    const sess = state.spor.activeSession;
    if (!sess) {
      const next = getNextRecommendedStrength();
      box.innerHTML = `
        <div class="card" style="text-align:center;padding:24px 16px;">
          <div style="font-size:32px;margin-bottom:8px;">🏋️‍♂️</div>
          <div style="font-weight:700;font-size:16px;margin-bottom:6px;">Aktif antrenman yok</div>
          <div class="muted" style="margin-bottom:14px;">Sıradaki önerilen program: <b>Üst Vücut ${next}</b></div>
          <button class="btn btn-green" style="margin-bottom:8px;" onclick="startWorkoutSession('${next}')">▶ Üst Vücut ${next} Başlat</button>
          <div style="display:flex;gap:6px;">
            <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="startWorkoutSession('${next === 'A' ? 'B' : 'A'}')">Üst ${next === 'A' ? 'B' : 'A'} Başlat</button>
            <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="startWorkoutSession('Serbest')">Serbest Başlat</button>
          </div>
        </div>`;
      return;
    }
    const blocksHtml = sess.blocks.map((block, bIdx) => {
      if (block.type === "single") {
        return `
          <div class="card">
            <span class="badge" style="margin-bottom:8px;">${escapeHtml(block.label || "Ana Hareket • 90-120 sn dinlenme")}</span>
            ${renderActiveExercise(block.items[0], bIdx, 0, block.rest)}
          </div>`;
      }
      return `
        <div class="card">
          <div class="badge superset" style="margin-bottom:10px;">⚡ ${escapeHtml(block.label)}</div>
          <div class="superset-box">
            ${block.items.map((it, iIdx) => renderActiveExercise(it, bIdx, iIdx, iIdx === block.items.length - 1 ? block.rest : 0)).join("")}
          </div>
        </div>`;
    }).join("");

    box.innerHTML = `
      <div class="card">
        <div class="row">
          <div>
            <span class="badge green">Aktif • ${formatShortDate(sess.date)}</span>
            <div style="font-weight:700;font-size:16px;margin-top:4px;">${escapeHtml(sess.title)}</div>
          </div>
          <button class="btn btn-xs btn-rose" onclick="cancelWorkoutSession()">İptal</button>
        </div>
      </div>
      ${blocksHtml}
      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">➕ Ekstra Hareket Ekle</div>
        <div class="row">
          <input id="extraExName" placeholder="Örn: Hammer Curl, Barfiks..." style="margin:0;" onkeydown="if(event.key==='Enter')addExtraExercise()" />
          <button class="btn btn-sm" onclick="addExtraExercise()">Ekle</button>
        </div>
      </div>
      <button class="btn btn-green" style="padding:14px;font-size:15px;margin-bottom:16px;" onclick="finishWorkoutSession()">✅ Antrenmanı Bitir & Geçmişe Kaydet</button>`;
  } else if (currentSporTab === "gecmis") {
    if (!state.spor.history.length) {
      box.innerHTML = `<div class="card muted">Henüz tamamlanmış antrenman veya aktivite kaydı yok.</div>`;
      return;
    }
    box.innerHTML = state.spor.history.map(h => {
      let details = "";
      if (h.blocks && h.blocks.length) {
        const lines = [];
        h.blocks.forEach(b => b.items.forEach(it => {
          const setsTxt = (it.sets || []).filter(s => s.kg || s.reps).map(s => `${s.kg || 0}×${s.reps || 0}`).join(", ");
          if (setsTxt) lines.push(`<div class="muted" style="margin-top:3px;">• <b>${escapeHtml(it.name)}:</b> ${escapeHtml(setsTxt)}</div>`);
        }));
        details = lines.join("");
      }
      const icon = h.type === "Pilates" ? "🧘" : h.type === "Voleybol" ? "🏐" : "🏋️";
      return `
        <div class="card">
          <div class="row">
            <div>
              <span class="badge">${formatShortDate(h.date)}</span>
              ${h.durationMin ? `<span class="muted" style="margin-left:6px;">${h.durationMin} dk</span>` : ""}
              <div style="font-weight:700;margin-top:4px;">${icon} ${escapeHtml(h.title)}</div>
            </div>
            <button class="btn btn-xs btn-ghost" onclick="deleteHistoryItem(${h.id})">✕</button>
          </div>
          ${details ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,0.06);">${details}</div>` : ""}
        </div>`;
    }).join("");
  } else {
    const weights = state.spor.weights || [];
    let chart = `<div class="muted">Grafik için en az 2 kilo kaydı ekle.</div>`;
    if (weights.length >= 2) {
      const vals = weights.map(w => w.kg);
      const min = Math.min(...vals) - 1, max = Math.max(...vals) + 1;
      const pts = weights.map((w, i) => {
        const x = (i / (weights.length - 1)) * 280 + 10;
        const y = 90 - ((w.kg - min) / (max - min || 1)) * 75;
        return `${x},${y}`;
      }).join(" ");
      chart = `<svg viewBox="0 0 300 100" style="width:100%;height:110px;"><polyline fill="none" stroke="#3b82f6" stroke-width="3" points="${pts}" /></svg>`;
    }
    box.innerHTML = `
      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">Kilo Kaydı Ekle</div>
        <div class="row">
          <input id="weightInput" type="number" step="0.1" placeholder="Örn: 78.5" style="margin:0;" />
          <button class="btn btn-sm btn-green" onclick="addWeight()">Kaydet</button>
        </div>
      </div>
      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">Trend</div>
        ${chart}
      </div>
      <div class="card">
        <div style="font-weight:700;margin-bottom:6px;">Geçmiş</div>
        ${weights.slice().reverse().map(w => `<div class="list-item"><span>${escapeHtml(w.date)}</span><b>${w.kg} kg</b></div>`).join("") || '<div class="muted">Henüz kayıt yok.</div>'}
      </div>`;
  }
}
