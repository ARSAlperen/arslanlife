import { state, ASSIGNEES, saveLocal, todayISO, formatShortDate, escapeHtml } from "./state.js";
import { pushSharedToCloud } from "./firebase.js";

let currentListMode = "alisveris";
let selectedTaskAssignee = "İkimiz";
let currentTaskFilter = "Tümü";

export function assigneeClass(who) {
  if (who === "Alperen") return "assignee-alperen";
  if (who === "Zeynep") return "assignee-zeynep";
  return "assignee-ikimiz";
}

export function assigneeIcon(who) {
  if (who === "Alperen") return "👨";
  if (who === "Zeynep") return "👩";
  return "👫";
}

export function getPendingTasks() {
  const gorevMap = (state.shared && state.shared.gorev) || {};
  const today = todayISO();
  const pending = [];
  Object.keys(gorevMap).sort().forEach(date => {
    (gorevMap[date] || []).forEach(it => {
      if (!it.done) {
        pending.push({
          ...it,
          date,
          isToday: date === today,
          isOverdue: date < today
        });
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
  if (!pending.length) {
    card.classList.add("hidden");
    return;
  }

  card.classList.remove("hidden");
  countEl.textContent = pending.length;

  const shown = pending.slice(0, 5);
  listEl.innerHTML = shown.map(t => {
    const who = t.assignee || "İkimiz";
    const dateTag = t.isToday
      ? `<span class="muted" style="color:#6ee7b7;">Bugün</span>`
      : t.isOverdue
        ? `<span class="muted" style="color:#fda4af;">${formatShortDate(t.date)} (Gecikti)</span>`
        : `<span class="muted">${formatShortDate(t.date)}</span>`;
    return `
      <div class="home-task-row">
        <div style="display:flex;align-items:center;gap:9px;flex:1;min-width:0;cursor:pointer;" onclick="completeTaskFromHome('${t.date}', ${t.id})">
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
  const arr = (state.shared.gorev && state.shared.gorev[date]) || [];
  const item = arr.find(x => x.id === id);
  if (item) {
    item.done = true;
    saveLocal();
    pushSharedToCloud();
    renderHomePendingTasks();
  }
}

export function setListMode(mode) {
  currentListMode = mode;
  document.getElementById("tabAlisveris").classList.toggle("active", mode === "alisveris");
  document.getElementById("tabGorev").classList.toggle("active", mode === "gorev");
  document.getElementById("assigneePickerWrap").classList.toggle("hidden", mode !== "gorev");
  document.getElementById("taskFilterRow").classList.toggle("hidden", mode !== "gorev");
  document.getElementById("sharedItemInput").placeholder = mode === "gorev" ? "Görev yaz..." : "Alınacak ürün yaz...";
  renderSharedList();
}

export function setTaskFilter(f) {
  currentTaskFilter = f;
  renderSharedList();
}

export function selectTaskAssignee(who) {
  selectedTaskAssignee = who;
  ASSIGNEES.forEach(a => {
    const btn = document.getElementById("pick-" + a);
    if (!btn) return;
    btn.className = "pick-btn";
    if (a === who) {
      if (a === "Alperen") btn.classList.add("active-alperen");
      else if (a === "Zeynep") btn.classList.add("active-zeynep");
      else btn.classList.add("active-ikimiz");
    }
  });
}

export function addSharedItem() {
  const input = document.getElementById("sharedItemInput");
  const text = input.value.trim();
  if (!text) return;
  const date = document.getElementById("listDate").value || todayISO();
  if (!state.shared[currentListMode][date]) state.shared[currentListMode][date] = [];
  const item = { id: Date.now(), text, done: false };
  if (currentListMode === "gorev") item.assignee = selectedTaskAssignee;
  state.shared[currentListMode][date].push(item);
  input.value = "";
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
}

export function cycleTaskAssignee(id) {
  const date = document.getElementById("listDate").value || todayISO();
  const arr = state.shared.gorev[date] || [];
  const item = arr.find(x => x.id === id);
  if (!item) return;
  const cur = item.assignee || "İkimiz";
  item.assignee = ASSIGNEES[(ASSIGNEES.indexOf(cur) + 1) % ASSIGNEES.length];
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
}

export function toggleSharedItem(id) {
  const date = document.getElementById("listDate").value || todayISO();
  const arr = state.shared[currentListMode][date] || [];
  const item = arr.find(x => x.id === id);
  if (item) item.done = !item.done;
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
}

export function deleteSharedItem(id) {
  const date = document.getElementById("listDate").value || todayISO();
  state.shared[currentListMode][date] = (state.shared[currentListMode][date] || []).filter(x => x.id !== id);
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
}

export function renderSharedList() {
  const dateEl = document.getElementById("listDate");
  const box = document.getElementById("shared-list-container");
  if (!dateEl || !box) return;
  const date = dateEl.value || todayISO();
  const arr = (state.shared[currentListMode] && state.shared[currentListMode][date]) || [];

  if (currentListMode === "gorev") {
    const filters = ["Tümü", "Alperen", "Zeynep", "İkimiz"];
    document.getElementById("taskFilterRow").innerHTML = filters.map(f => {
      const cnt = f === "Tümü" ? arr.length : arr.filter(x => (x.assignee || "İkimiz") === f).length;
      return `<div class="chip ${currentTaskFilter === f ? 'active' : ''}" onclick="setTaskFilter('${f}')">${f} (${cnt})</div>`;
    }).join("");
  }

  const visible = currentListMode === "gorev" && currentTaskFilter !== "Tümü"
    ? arr.filter(x => (x.assignee || "İkimiz") === currentTaskFilter)
    : arr;

  if (!visible.length) {
    box.innerHTML = `<div class="muted">${date} tarihi için ${currentListMode === "gorev" && currentTaskFilter !== "Tümü" ? currentTaskFilter + " adına " : ""}henüz kayıt yok.</div>`;
    return;
  }

  box.innerHTML = visible.map(it => {
    const who = it.assignee || "İkimiz";
    const badgeHtml = currentListMode === "gorev"
      ? `<button class="assignee-badge ${assigneeClass(who)}" title="Değiştirmek için dokun" onclick="event.stopPropagation();cycleTaskAssignee(${it.id})">${assigneeIcon(who)} ${escapeHtml(who)}</button>`
      : "";
    return `
      <div class="list-item">
        <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;" onclick="toggleSharedItem(${it.id})">
          <button class="check-btn ${it.done ? 'done' : ''}">✓</button>
          <span class="${it.done ? 'strike' : ''}" style="word-break:break-word;">${escapeHtml(it.text)}</span>
        </div>
        ${badgeHtml}
        <button class="btn btn-sm btn-ghost" onclick="deleteSharedItem(${it.id})">✕</button>
      </div>`;
  }).join("");
}
