import {
  state, ASSIGNEES, DEFAULT_FREQUENT_ITEMS, saveLocal, todayISO, formatShortDate, escapeHtml
} from "./state.js?v=3.5.3";
import { pushSharedToCloud } from "./firebase.js?v=3.5.3";
import { showToast } from "./ui.js?v=3.5.3";

let currentListMode = "alisveris"; // "alisveris" | "gorev" | "backlog"
let selectedDate = todayISO();
let selectedTaskAssignee = "İkimiz";
let currentTaskFilter = "Tümü";
let showRoutineForm = false;

const AISLES = [
  "Manav",
  "Süt & Kahvaltılık",
  "Et & Şarküteri",
  "Temel Gıda",
  "İçecek",
  "Temizlik & Bakım",
  "Diğer"
];

const AISLE_ICONS = {
  "Manav": "🥬",
  "Süt & Kahvaltılık": "🥛",
  "Et & Şarküteri": "🥩",
  "Temel Gıda": "🍞",
  "İçecek": "🥤",
  "Temizlik & Bakım": "🧼",
  "Diğer": "📦"
};

const WEEKDAYS_TR = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

export function detectAisle(text) {
  const l = (text || "").toLowerCase();
  const rules = [
    { aisle: "Manav", keys: ["domates", "salatalık", "salatalik", "muz", "elma", "portakal", "limon", "patates", "soğan", "sogan", "sarımsak", "biber", "marul", "maydanoz", "roka", "ıspanak", "avokado", "çilek", "üzüm", "havuç", "kabak", "patlıcan", "brokoli", "mantar", "meyve", "sebze", "yeşillik"] },
    { aisle: "Süt & Kahvaltılık", keys: ["süt", "sut", "yoğurt", "yogurt", "yumurta", "peynir", "kaşar", "lor", "tereyağ", "tereyag", "kaymak", "bal", "reçel", "zeytin", "labne", "krema", "kefir"] },
    { aisle: "Et & Şarküteri", keys: ["tavuk", "et ", "kıyma", "kiyma", "dana", "köfte", "kofte", "somon", "balık", "ton bal", "sucuk", "salam", "sosis", "hindi", "pastırma", "jambon", "biftek"] },
    { aisle: "Temel Gıda", keys: ["ekmek", "makarna", "pirinç", "pilav", "bulgur", "yulaf", "un", "şeker", "tuz", "zeytinyağ", "yağ", "salça", "mercimek", "nohut", "fasulye", "baharat", "sos", "ketçap", "mayonez", "fıstık ez", "badem", "ceviz", "fındık", "bisküvi", "çikolata", "kraker"] },
    { aisle: "İçecek", keys: ["su", "maden suyu", "soda", "kahve", "çay", "cay", "ayran", "kola", "meyve suyu", "limonata", "enerji", "bira", "şarap", "içecek"] },
    { aisle: "Temizlik & Bakım", keys: ["deterjan", "sabun", "şampuan", "sampuan", "diş macun", "peçete", "tuvalet kağ", "kağıt havlu", "çöp poşet", "bulaşık", "çamaşır", "yumuşatıcı", "temizlik", "sünger", "deodorant", "krem", "ıslak mendil"] }
  ];
  for (const r of rules) {
    if (r.keys.some(k => l.includes(k))) return r.aisle;
  }
  return "Diğer";
}

function assigneeClass(who) {
  if (who === "Alperen") return "assignee-alperen";
  if (who === "Zeynep") return "assignee-zeynep";
  return "assignee-ikimiz";
}

function assigneeIcon(who) {
  if (who === "Alperen") return "👨";
  if (who === "Zeynep") return "👩";
  return "👫";
}

function isRoutineDueOnDate(r, isoDate) {
  if (!r || r.deleted || r.active === false) return false;
  const d = new Date(isoDate + "T12:00:00");
  if (Number.isNaN(d.getTime())) return false;
  if (r.freq === "daily") return true;
  if (r.freq === "weekly") return d.getDay() === Number(r.weekday ?? 1);
  if (r.freq === "monthly") return d.getDate() === Number(r.dayOfMonth ?? 1);
  return false;
}

// Materialize due routines for a given date without duplicating
function getTasksForDateWithRoutines(isoDate) {
  const existing = ((state.shared.gorev && state.shared.gorev[isoDate]) || []).filter(x => !x.deleted);
  const routines = (state.shared.routines || []).filter(r => isRoutineDueOnDate(r, isoDate));
  const virtuals = [];
  routines.forEach(r => {
    const already = existing.some(t => t.routineId === r.id);
    if (!already) {
      virtuals.push({
        id: `routine_${r.id}_${isoDate}`,
        routineId: r.id,
        text: r.text,
        assignee: r.assignee || "İkimiz",
        done: false,
        isVirtualRoutine: true,
        freqLabel: r.freq === "daily" ? "Her gün" : r.freq === "weekly" ? `Her ${WEEKDAYS_TR[r.weekday ?? 1]}` : `Her ayın ${r.dayOfMonth ?? 1}. günü`
      });
    }
  });
  return [...virtuals, ...existing];
}

export function getPendingTasks() {
  const gorevMap = (state.shared && state.shared.gorev) || {};
  const today = todayISO();
  const pending = [];

  // Include today's uncompleted routines first
  const todayList = getTasksForDateWithRoutines(today);
  todayList.forEach(it => {
    if (!it.done) pending.push({ ...it, date: today, isToday: true, isOverdue: false });
  });

  // Include other dates' pending tasks
  Object.keys(gorevMap).sort().forEach(date => {
    if (date === today) return;
    (gorevMap[date] || []).forEach(it => {
      if (!it.deleted && !it.done) {
        pending.push({ ...it, date, isToday: false, isOverdue: date < today });
      }
    });
  });

  pending.sort((a, b) => a.date.localeCompare(b.date));
  return pending;
}

export function renderHomePendingTasks() {
  const card = document.getElementById("homePendingTasksCard");
  const listEl = document.getElementById("homePendingList");
  const countEl = document.getElementById("homePendingCount");
  if (!card || !listEl || !countEl) return;
  const pending = getPendingTasks();
  if (!pending.length) { card.classList.add("hidden"); return; }
  card.classList.remove("hidden");
  countEl.textContent = pending.length;
  const shown = pending.slice(0, 5);
  listEl.innerHTML = shown.map(t => {
    const who = t.assignee || "İkimiz";
    const dateTag = t.isToday
      ? `<span class="muted" style="color:#6ee7b7;">Bugün${t.routineId ? " • 🔁 Rutin" : ""}</span>`
      : t.isOverdue
        ? `<span class="muted" style="color:#fda4af;">${formatShortDate(t.date)} (Gecikti)</span>`
        : `<span class="muted">${formatShortDate(t.date)}</span>`;
    const idArg = typeof t.id === "string" ? `'${t.id}'` : t.id;
    return `
      <div class="home-task-row">
        <div style="display:flex;align-items:center;gap:9px;flex:1;min-width:0;cursor:pointer;" onclick="completeTaskFromHome('${t.date}', ${idArg})">
          <button class="check-btn check-btn-sm">✓</button>
          <div style="min-width:0;">
            <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.text)}</div>
            <div>${dateTag}</div>
          </div>
        </div>
        <span class="assignee-badge ${assigneeClass(who)}">${assigneeIcon(who)} ${escapeHtml(who)}</span>
      </div>`;
  }).join("") + (pending.length > 5 ? `<div class="muted" style="text-align:center;margin-top:8px;">+${pending.length - 5} bekleyen görev daha</div>` : "");
}

export function completeTaskFromHome(date, id) {
  if (typeof id === "string" && id.startsWith("routine_")) {
    const parts = id.split("_");
    const routineId = Number(parts[1]);
    const r = (state.shared.routines || []).find(x => x.id === routineId);
    if (r) {
      if (!state.shared.gorev[date]) state.shared.gorev[date] = [];
      const now = Date.now();
      state.shared.gorev[date].push({
        id: now, updatedAt: now, routineId: r.id, text: r.text, assignee: r.assignee || "İkimiz", done: true
      });
    }
  } else {
    const arr = (state.shared.gorev && state.shared.gorev[date]) || [];
    const item = arr.find(x => x.id === id);
    if (item) { item.done = true; item.updatedAt = Date.now(); }
  }
  saveLocal();
  pushSharedToCloud();
  renderHomePendingTasks();
}

export function setListDate(date) {
  selectedDate = date || todayISO();
  renderSharedList();
}

export function setListMode(mode) {
  currentListMode = mode;
  document.getElementById("tabAlisveris")?.classList.toggle("active", mode === "alisveris");
  document.getElementById("tabGorev")?.classList.toggle("active", mode === "gorev");
  document.getElementById("tabBacklog")?.classList.toggle("active", mode === "backlog");
  renderSharedList();
}

export function setTaskFilter(f) {
  currentTaskFilter = f;
  renderSharedList();
}

export function selectTaskAssignee(who) {
  selectedTaskAssignee = who;
  renderSharedList();
}

export function toggleRoutineForm() {
  showRoutineForm = !showRoutineForm;
  renderSharedList();
}

function bumpFrequentItem(text, aisle) {
  if (!state.shared.frequent) state.shared.frequent = [];
  const lower = text.toLowerCase();
  const hit = state.shared.frequent.find(f => f.text.toLowerCase() === lower);
  if (hit) { hit.count = (hit.count || 1) + 1; hit.aisle = aisle; }
  else state.shared.frequent.push({ text, aisle, count: 1 });
  state.shared.frequent.sort((a, b) => (b.count || 0) - (a.count || 0));
  state.shared.frequent = state.shared.frequent.slice(0, 20);
}

export function quickAddFrequentItem(encodedText, encodedAisle) {
  const text = decodeURIComponent(encodedText);
  const aisle = decodeURIComponent(encodedAisle) || detectAisle(text);
  const date = selectedDate || todayISO();
  if (!state.shared.alisveris[date]) state.shared.alisveris[date] = [];
  const now = Date.now();
  state.shared.alisveris[date].push({ id: now, updatedAt: now, text, aisle, done: false });
  bumpFrequentItem(text, aisle);
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
}

export function addSharedItem() {
  const input = document.getElementById("sharedItemInput");
  const text = (input ? input.value : "").trim();
  if (!text) return;
  const now = Date.now();

  if (currentListMode === "backlog") {
    state.shared.backlog.unshift({ id: now, updatedAt: now, text, assignee: selectedTaskAssignee, done: false });
  } else {
    const date = selectedDate || todayISO();
    if (!state.shared[currentListMode][date]) state.shared[currentListMode][date] = [];
    if (currentListMode === "alisveris") {
      const aisle = detectAisle(text);
      state.shared.alisveris[date].push({ id: now, updatedAt: now, text, aisle, done: false });
      bumpFrequentItem(text, aisle);
    } else {
      state.shared.gorev[date].push({ id: now, updatedAt: now, text, assignee: selectedTaskAssignee, done: false });
    }
  }
  if (input) input.value = "";
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
}

export function cycleItemAisle(id) {
  const date = selectedDate || todayISO();
  const arr = state.shared.alisveris[date] || [];
  const item = arr.find(x => x.id === id);
  if (!item) return;
  const cur = item.aisle || detectAisle(item.text);
  item.aisle = AISLES[(AISLES.indexOf(cur) + 1) % AISLES.length];
  item.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
}

export function cycleTaskAssignee(id) {
  if (currentListMode === "backlog") {
    const item = state.shared.backlog.find(x => x.id === id);
    if (!item) return;
    const cur = item.assignee || "İkimiz";
    item.assignee = ASSIGNEES[(ASSIGNEES.indexOf(cur) + 1) % ASSIGNEES.length];
    item.updatedAt = Date.now();
  } else {
    const date = selectedDate || todayISO();
    const arr = state.shared.gorev[date] || [];
    const item = arr.find(x => x.id === id);
    if (!item) return;
    const cur = item.assignee || "İkimiz";
    item.assignee = ASSIGNEES[(ASSIGNEES.indexOf(cur) + 1) % ASSIGNEES.length];
    item.updatedAt = Date.now();
  }
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
}

export function toggleSharedItem(id) {
  const now = Date.now();
  if (currentListMode === "backlog") {
    const item = state.shared.backlog.find(x => x.id === id);
    if (item) { item.done = !item.done; item.updatedAt = now; }
  } else if (typeof id === "string" && id.startsWith("routine_")) {
    const parts = id.split("_");
    const routineId = Number(parts[1]);
    const r = (state.shared.routines || []).find(x => x.id === routineId);
    const date = selectedDate || todayISO();
    if (r) {
      if (!state.shared.gorev[date]) state.shared.gorev[date] = [];
      state.shared.gorev[date].push({
        id: now, updatedAt: now, routineId: r.id, text: r.text, assignee: r.assignee || "İkimiz", done: true
      });
    }
  } else {
    const date = selectedDate || todayISO();
    const arr = state.shared[currentListMode][date] || [];
    const item = arr.find(x => x.id === id);
    if (item) { item.done = !item.done; item.updatedAt = now; }
  }
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
}

export function editSharedItem(id) {
  const now = Date.now();
  let item = null;
  if (currentListMode === "backlog") {
    item = (state.shared.backlog || []).find(x => x.id === id);
  } else {
    const date = selectedDate || todayISO();
    item = (state.shared[currentListMode][date] || []).find(x => x.id === id);
  }
  if (!item) return;
  const updated = prompt("Düzenle:", item.text || "");
  if (updated === null) return;
  const trimmed = updated.trim();
  if (!trimmed) return;
  item.text = trimmed;
  item.updatedAt = now;
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
  showToast("Öğe güncellendi.", { type: "success" });
}

export function deleteSharedItem(id) {
  const now = Date.now();
  let item = null;
  if (currentListMode === "backlog") {
    item = (state.shared.backlog || []).find(x => x.id === id);
  } else {
    const date = selectedDate || todayISO();
    item = (state.shared[currentListMode][date] || []).find(x => x.id === id);
  }
  if (!item) return;
  item.deleted = true;
  item.updatedAt = now;
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
  showToast(`"${item.text}" silindi.`, {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      item.deleted = false;
      item.updatedAt = Date.now();
      saveLocal();
      pushSharedToCloud();
      renderSharedList();
      renderHomePendingTasks();
    }
  });
}

export function clearCompletedShopping() {
  const date = selectedDate || todayISO();
  const arr = state.shared.alisveris[date] || [];
  const completed = arr.filter(x => !x.deleted && x.done);
  if (!completed.length) return;
  const now = Date.now();
  completed.forEach(x => { x.deleted = true; x.updatedAt = now; });
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  showToast(`${completed.length} alınan ürün temizlendi.`, {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      completed.forEach(x => { x.deleted = false; x.updatedAt = Date.now(); });
      saveLocal();
      pushSharedToCloud();
      renderSharedList();
    }
  });
}

function getOverdueTasks() {
  const today = todayISO();
  const res = [];
  Object.entries(state.shared.gorev || {}).forEach(([d, arr]) => {
    if (d < today && Array.isArray(arr)) {
      arr.forEach(it => {
        if (!it.deleted && !it.done) res.push({ date: d, item: it });
      });
    }
  });
  return res;
}

export function moveOverdueTasksToToday() {
  const overdue = getOverdueTasks();
  if (!overdue.length) return;
  const today = todayISO();
  const now = Date.now();
  if (!state.shared.gorev[today]) state.shared.gorev[today] = [];
  overdue.forEach(({ item }, idx) => {
    item.deleted = true;
    item.updatedAt = now;
    state.shared.gorev[today].push({
      id: now + idx + 1,
      text: item.text,
      done: false,
      assignee: item.assignee || "İkimiz",
      updatedAt: now
    });
  });
  selectedDate = today;
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
  showToast(`${overdue.length} geciken görev bugüne taşındı!`, { type: "success" });
}

export function moveBacklogToToday(id) {
  const item = state.shared.backlog.find(x => x.id === id);
  if (!item) return;
  const today = todayISO();
  const now = Date.now();
  if (!state.shared.gorev[today]) state.shared.gorev[today] = [];
  state.shared.gorev[today].push({
    id: now, updatedAt: now, text: item.text, assignee: item.assignee || "İkimiz", done: false
  });
  item.deleted = true;
  item.updatedAt = now;
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
}

export function addRoutineTask() {
  const text = (document.getElementById("routineTextInput")?.value || "").trim();
  const freq = document.getElementById("routineFreqSelect")?.value || "daily";
  const weekday = Number(document.getElementById("routineWeekdaySelect")?.value ?? 1);
  const dayOfMonth = Number(document.getElementById("routineMonthDayInput")?.value ?? 1);
  if (!text) return;
  const now = Date.now();
  state.shared.routines.unshift({
    id: now, updatedAt: now, text, assignee: selectedTaskAssignee,
    freq, weekday, dayOfMonth: Math.max(1, Math.min(31, dayOfMonth)), active: true
  });
  showRoutineForm = false;
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
}

export function deleteRoutineTask(id) {
  const r = state.shared.routines.find(x => x.id === id);
  if (r) { r.deleted = true; r.updatedAt = Date.now(); }
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
}

export function onRoutineFreqChange(val) {
  document.getElementById("routineWeekdayWrap")?.classList.toggle("hidden", val !== "weekly");
  document.getElementById("routineMonthDayWrap")?.classList.toggle("hidden", val !== "monthly");
}

function renderAssigneePickerHtml() {
  return `
    <div class="muted" style="margin-bottom:6px;">Görev kime ait?</div>
    <div class="assignee-picker">
      ${ASSIGNEES.map(a => {
        const activeCls = selectedTaskAssignee === a
          ? (a === "Alperen" ? "active-alperen" : a === "Zeynep" ? "active-zeynep" : "active-ikimiz")
          : "";
        return `<button type="button" class="pick-btn ${activeCls}" onclick="selectTaskAssignee('${a}')">${assigneeIcon(a)} ${a}</button>`;
      }).join("")}
    </div>`;
}

export function renderSharedList() {
  const box = document.getElementById("liste-content");
  if (!box) return;
  const date = selectedDate || todayISO();

  if (currentListMode === "alisveris") {
    const arr = ((state.shared.alisveris && state.shared.alisveris[date]) || []).filter(x => !x.deleted);
    // Combine learned frequent items with defaults
    const learned = state.shared.frequent || [];
    const mergedFreq = [...learned];
    DEFAULT_FREQUENT_ITEMS.forEach(d => {
      if (!mergedFreq.some(x => x.text.toLowerCase() === d.text.toLowerCase())) mergedFreq.push(d);
    });

    // Group by aisle
    const groups = {};
    AISLES.forEach(a => { groups[a] = []; });
    arr.forEach(it => {
      const a = it.aisle || detectAisle(it.text);
      if (!groups[a]) groups[a] = [];
      groups[a].push(it);
    });

    const groupedHtml = AISLES.filter(a => groups[a].length > 0).map(a => `
      <div class="aisle-header">
        <span>${AISLE_ICONS[a] || "📦"} ${a}</span>
        <span class="muted">${groups[a].filter(x => x.done).length}/${groups[a].length}</span>
      </div>
      ${groups[a].map(it => `
        <div class="list-item">
          <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;" onclick="toggleSharedItem(${it.id})">
            <button class="check-btn ${it.done ? 'done' : ''}">✓</button>
            <span class="${it.done ? 'strike' : ''}" style="word-break:break-word;">${escapeHtml(it.text)}</span>
          </div>
          <button class="aisle-tag" title="Reyonu değiştir" onclick="event.stopPropagation();cycleItemAisle(${it.id})">${AISLE_ICONS[a] || "📦"}</button>
          <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editSharedItem(${it.id})">✏️</button>
          <button class="btn btn-xs btn-ghost" onclick="deleteSharedItem(${it.id})">✕</button>
        </div>`).join("")}
    `).join("");

    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:10px;">
          <div style="font-weight:700;">🛒 Alışveriş Listesi</div>
          <input type="date" value="${date}" style="width:auto;margin:0;padding:6px 8px;" onchange="setListDate(this.value)" />
        </div>
        <div class="row">
          <input id="sharedItemInput" placeholder="Alınacak ürün yaz (reyon otomatik seçilir)..." style="margin:0;" onkeydown="if(event.key==='Enter')addSharedItem()" />
          <button class="btn btn-sm btn-green" onclick="addSharedItem()">Ekle</button>
        </div>
        <div class="muted" style="margin:10px 0 6px;">⚡ Sık Alınanlar (Tek Dokunuş)</div>
        <div class="chip-row" style="margin-bottom:0;">
          ${mergedFreq.slice(0, 12).map(f => `
            <div class="chip" onclick="quickAddFrequentItem('${encodeURIComponent(f.text)}','${encodeURIComponent(f.aisle || '')}')">+ ${escapeHtml(f.text)}</div>
          `).join("")}
        </div>
      </div>

      <div class="card">
        ${arr.some(x => x.done) ? `
          <div class="row" style="margin-bottom:8px;">
            <span class="muted">${arr.filter(x => x.done).length}/${arr.length} alındı</span>
            <button class="btn btn-xs btn-ghost" onclick="clearCompletedShopping()">🧹 Alınanları Temizle</button>
          </div>` : ""}
        ${groupedHtml || `<div class="muted">${formatShortDate(date)} için alışveriş listesi boş.</div>`}
      </div>`;
  } else if (currentListMode === "gorev") {
    const arr = getTasksForDateWithRoutines(date);
    const filters = ["Tümü", "Alperen", "Zeynep", "İkimiz"];
    const visible = currentTaskFilter === "Tümü" ? arr : arr.filter(x => (x.assignee || "İkimiz") === currentTaskFilter);
    const activeRoutines = (state.shared.routines || []).filter(r => !r.deleted);
    const overdueList = getOverdueTasks();

    box.innerHTML = `
      ${overdueList.length ? `
      <div class="card" style="border-color:rgba(245,158,11,0.45);background:rgba(245,158,11,0.08);">
        <div class="row">
          <div>
            <div style="font-weight:700;font-size:13px;">⏰ ${overdueList.length} geciken tamamlanmamış görev</div>
            <div class="muted">Önceki günlerden kalan görevleri tek dokunuşla bugüne al.</div>
          </div>
          <button class="btn btn-xs btn-amber" onclick="moveOverdueTasksToToday()">📅 Bugüne Taşı</button>
        </div>
      </div>` : ""}
      <div class="card">
        <div class="row" style="margin-bottom:10px;">
          <div style="font-weight:700;">✅ Günlük Görevler</div>
          <input type="date" value="${date}" style="width:auto;margin:0;padding:6px 8px;" onchange="setListDate(this.value)" />
        </div>
        ${renderAssigneePickerHtml()}
        <div class="row">
          <input id="sharedItemInput" placeholder="Görev yaz..." style="margin:0;" onkeydown="if(event.key==='Enter')addSharedItem()" />
          <button class="btn btn-sm btn-green" onclick="addSharedItem()">Ekle</button>
        </div>
      </div>

      <div class="chip-row">
        ${filters.map(f => {
          const cnt = f === "Tümü" ? arr.length : arr.filter(x => (x.assignee || "İkimiz") === f).length;
          return `<div class="chip ${currentTaskFilter === f ? 'active' : ''}" onclick="setTaskFilter('${f}')">${f} (${cnt})</div>`;
        }).join("")}
      </div>

      <div class="card">
        ${visible.length ? visible.map(it => {
          const who = it.assignee || "İkimiz";
          const idArg = typeof it.id === "string" ? `'${it.id}'` : it.id;
          return `
            <div class="list-item">
              <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;" onclick="toggleSharedItem(${idArg})">
                <button class="check-btn ${it.done ? 'done' : ''}">✓</button>
                <div style="min-width:0;">
                  <div class="${it.done ? 'strike' : ''}" style="word-break:break-word;">${escapeHtml(it.text)}</div>
                  ${it.routineId ? `<div class="muted" style="font-size:10px;color:#c4b5fd;">🔁 Tekrarlayan Rutin</div>` : ""}
                </div>
              </div>
              ${!it.isVirtualRoutine ? `<button class="assignee-badge ${assigneeClass(who)}" title="Değiştirmek için dokun" onclick="event.stopPropagation();cycleTaskAssignee(${it.id})">${assigneeIcon(who)} ${escapeHtml(who)}</button>` : `<span class="assignee-badge ${assigneeClass(who)}">${assigneeIcon(who)} ${escapeHtml(who)}</span>`}
              ${!it.isVirtualRoutine ? `<button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editSharedItem(${it.id})">✏️</button><button class="btn btn-xs btn-ghost" onclick="deleteSharedItem(${it.id})">✕</button>` : ""}
            </div>`;
        }).join("") : `<div class="muted">${formatShortDate(date)} için görev yok.</div>`}
      </div>

      <div class="card">
        <div class="row" style="margin-bottom:${showRoutineForm || activeRoutines.length ? '10px' : '0'};">
          <div style="font-weight:700;font-size:14px;">🔁 Tekrarlayan Rutinler (${activeRoutines.length})</div>
          <button class="btn btn-xs btn-purple" onclick="toggleRoutineForm()">${showRoutineForm ? "Kapat" : "+ Rutin Ekle"}</button>
        </div>
        ${showRoutineForm ? `
          <div class="section-box" style="margin-bottom:10px;">
            <input id="routineTextInput" placeholder="Örn: Çiçekleri sula, Çöpü çıkar..." />
            <select id="routineFreqSelect" onchange="onRoutineFreqChange(this.value)">
              <option value="daily">Her Gün</option>
              <option value="weekly">Haftalık (Belirli Gün)</option>
              <option value="monthly">Aylık (Belirli Gün)</option>
            </select>
            <div id="routineWeekdayWrap" class="hidden">
              <select id="routineWeekdaySelect">
                ${WEEKDAYS_TR.map((d, i) => `<option value="${i}">${d}</option>`).join("")}
              </select>
            </div>
            <div id="routineMonthDayWrap" class="hidden">
              <input id="routineMonthDayInput" type="number" min="1" max="31" value="1" placeholder="Ayın kaçı? (1-31)" />
            </div>
            <button class="btn btn-sm btn-green" style="width:100%;" onclick="addRoutineTask()">Rutini Kaydet (${selectedTaskAssignee})</button>
          </div>` : ""}
        ${activeRoutines.map(r => {
          const freqTxt = r.freq === "daily" ? "Her gün" : r.freq === "weekly" ? `Her ${WEEKDAYS_TR[r.weekday ?? 1]}` : `Her ayın ${r.dayOfMonth ?? 1}. günü`;
          return `
            <div class="list-item">
              <div>
                <div style="font-size:13px;font-weight:600;">${escapeHtml(r.text)}</div>
                <div class="muted">${freqTxt} • ${assigneeIcon(r.assignee)} ${escapeHtml(r.assignee || "İkimiz")}</div>
              </div>
              <button class="btn btn-xs btn-ghost" onclick="deleteRoutineTask(${r.id})">✕</button>
            </div>`;
        }).join("") || (!showRoutineForm ? `<div class="muted">Henüz tekrarlayan rutin eklenmedi.</div>` : "")}
      </div>`;
  } else {
    // BACKLOG (Tarihsiz)
    const items = (state.shared.backlog || []).filter(x => !x.deleted);
    box.innerHTML = `
      <div class="card">
        <div style="font-weight:700;margin-bottom:4px;">📋 Tarihsiz Backlog</div>
        <div class="muted" style="margin-bottom:10px;">Belirli bir günü olmayan fikirler, ev işleri veya yapılacaklar. İstediğin zaman "Bugüne Taşı" diyebilirsin.</div>
        ${renderAssigneePickerHtml()}
        <div class="row">
          <input id="sharedItemInput" placeholder="Backlog maddesi yaz..." style="margin:0;" onkeydown="if(event.key==='Enter')addSharedItem()" />
          <button class="btn btn-sm btn-green" onclick="addSharedItem()">Ekle</button>
        </div>
      </div>

      <div class="card">
        ${items.length ? items.map(it => {
          const who = it.assignee || "İkimiz";
          return `
            <div class="list-item">
              <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;" onclick="toggleSharedItem(${it.id})">
                <button class="check-btn ${it.done ? 'done' : ''}">✓</button>
                <span class="${it.done ? 'strike' : ''}" style="word-break:break-word;">${escapeHtml(it.text)}</span>
              </div>
              <button class="assignee-badge ${assigneeClass(who)}" onclick="event.stopPropagation();cycleTaskAssignee(${it.id})">${assigneeIcon(who)} ${escapeHtml(who)}</button>
              ${!it.done ? `<button class="btn btn-xs btn-ghost" title="Bugüne Taşı" onclick="moveBacklogToToday(${it.id})">📅</button>` : ""}
              <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editSharedItem(${it.id})">✏️</button>
              <button class="btn btn-xs btn-ghost" onclick="deleteSharedItem(${it.id})">✕</button>
            </div>`;
        }).join("") : `<div class="muted">Backlog listesi boş.</div>`}
      </div>`;
  }
}
