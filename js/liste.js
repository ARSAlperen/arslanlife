import { rutinGunuMu, gunEkle } from "./brifing.js?v=8.75.0";
import {
  state, ASSIGNEES, DEFAULT_FREQUENT_ITEMS, saveLocal, todayISO, profileDisplayName, formatShortDate, escapeHtml, partnerProfileId
} from "./state.js?v=8.75.0";
import { pushSharedToCloud, pushPersonalToCloud, ortakHazir } from "./firebase.js?v=8.75.0";
import { eseHaber, bildirimOlur } from "./notify.js?v=8.75.0";
import { ozelKapali, ozelKilitHtml } from "./security.js?v=8.75.0";
import { sesHtml, sesKutusu } from "./sesnot.js?v=8.75.0";
import { tombalaKarti, tombalaBak } from "./tombala.js?v=8.75.0";
import { copeAt } from "./cop.js?v=8.75.0";
import { showToast, sadeYazi, shareViaWhatsApp, WA_ICON_SVG, preserveInputsDuring } from "./ui.js?v=8.75.0";
import { logOlay } from "./olaylar.js?v=8.75.0";
import { callGemini } from "./gemini.js?v=8.75.0";

let currentListMode = "alisveris"; // "alisveris" | "gorev" | "backlog" | "kisisel"
let smartHomeTasksProvider = () => [];
export function registerSmartHomeTaskProvider(fn) {
  if (typeof fn === "function") smartHomeTasksProvider = fn;
}
let kisiselSubTab = "notlar"; // "notlar" | "gorevler"
let kisiselNoteTagFilter = "Tümü";
let kisiselSelectedNoteTag = "App Fikri";
let kisiselSelectedTaskTag = "İş";
let kisiselAiBusy = false;
let kisiselAiTitle = "";
let kisiselAiText = "";

const PERSONAL_NOTE_TAGS = [
  { id: "App Fikri", icon: "💡", label: "App Fikri" },
  { id: "İş", icon: "💼", label: "İş" },
  { id: "Kişisel", icon: "🧠", label: "Kişisel" }
];
const PERSONAL_TASK_TAGS = [
  { id: "İş", icon: "💼", label: "İş" },
  { id: "Kişisel", icon: "🧠", label: "Kişisel" }
];
function noteTagIcon(tag) {
  return (PERSONAL_NOTE_TAGS.find(t => t.id === tag)?.icon) || "📝";
}
// Boşsa hep bugünü izler: uygulama gece yarısından sonra açık kalırsa kayıt düne yazılmaz.
let selectedDate = "";
const gunSec = (g) => { selectedDate = g && g !== todayISO() ? g : ""; };
// Alışveriş günlere bölünmez, tek liste hep bugünün altındadır; seçili gün yalnız görevler içindir.
const gunu = () => (currentListMode === "alisveris" ? todayISO() : selectedDate || todayISO());
let taskRangeMode = "gun"; // "gun" | "hafta" | "ay"
let selectedTaskAssignee = "İkimiz";
let currentTaskFilter = "Tümü";
let showRoutineForm = false, duzenlenenRutin = 0;
let supermarketMode = false;
let wakeLockSentinel = null;

export const AISLES = [
  "Manav",
  "Süt & Kahvaltılık",
  "Et & Şarküteri",
  "Temel Gıda",
  "İçecek",
  "Temizlik & Bakım",
  "Kedi",
  "Diğer"
];

const AISLE_ICONS = {
  "Manav": "🥬",
  "Süt & Kahvaltılık": "🥛",
  "Et & Şarküteri": "🥩",
  "Temel Gıda": "🍞",
  "İçecek": "🥤",
  "Temizlik & Bakım": "🧼",
  "Kedi": "🐈",
  "Diğer": "📦"
};

const WEEKDAYS_TR = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

// Sıra önemlidir: "limon kolonyası" önce temizlikte, "portakal suyu" önce içecekte yakalanır.
// Uzun sözcükler sözcük başında, 3 harf ve altı ya da "=" ile başlayanlar tam sözcük olarak aranır.
const AISLE_RULES = [
  ["Manav", "bal kabag,balkabag,tatli patates,taze sogan"],
  ["Kedi", "kedi,=mama,whiskas,felix,royal canin,pro plan,proplan,kum topak"],
  ["Süt & Kahvaltılık", "krem peynir,kahvaltilik"],
  ["Temel Gıda", "krem santi,krem cikolata,tavuk suyu,et suyu,limon tuzu"],
  ["Temizlik & Bakım", "kolonya,deterjan,sabun,sampuan,dis macun,dis fircas,dis ipi,pecete,tuvalet kag,kagit havlu,cop poset,cop torba,bulasik,camasir,yumusatici,temizlik,temizleyici,yag cozucu,sunger,deodorant,mendil,=krem,=kremi,pamuk,tiras,parfum,dus jeli,sac boya"],
  ["Temel Gıda", "salca,zeytinyag,zeytin yag,aycicek yag,=yag,findik ez,fistik ez,tahin,pekmez,ekmek,makarna,eriste,pirinc,pilav,bulgur,yulaf,gevrek,=un,seker,=tuz,mercimek,nohut,fasulye,baharat,pul biber,karabiber,toz biber,kekik,kimyon,sirke,=sos,ketcap,mayonez,hardal,badem,ceviz,findik,fistik,biskuvi,kurabiye,cikolata,kraker,cips,corba,konserve,patlamis misir,pizza,borek,yufka,=maya,kabartma toz,vanilya,irmik,nisasta"],
  ["İçecek", "=suyu,=su,=sulari,soda,kahve,=cay,ayran,=kola,kola zero,limonata,enerji icec,=bira,sarap,icecek,gazoz,salgam,meyve sulari"],
  ["Et & Şarküteri", "tavuk,=et,kiyma,=dana,kofte,somon,balik,hamsi,levrek,cipura,karides,ton bal,sucuk,salam,sosis,hindi,pastirma,jambon,biftek,bonfile,antrikot,pirzola,kusbasi,=kuzu,ciger"],
  ["Süt & Kahvaltılık", "=sut,=sutu,sutlac,yogurt,yumurta,peynir,kasar,=lor,tereyag,tere yag,kaymak,=bal,recel,zeytin,labne,krema,kefir"],
  ["Manav", "domates,salata,=muz,elma,armut,portakal,mandalina,limon,patates,sogan,sarimsak,biber,marul,maydanoz,dereotu,=nane,roka,ispanak,avokado,cilek,uzum,havuc,kabak,patlican,brokoli,karnabahar,lahana,pirasa,kereviz,bezelye,mantar,misir,meyve,sebze,yesillik,kivi,ananas,karpuz,kavun,kiraz,visne,erik,kayisi,seftali,incir,=nar,greyfurt,zencefil,turp,pancar"]
].map(([reyon, l]) => [reyon, l.split(",").map(k => (k[0] === "=" ? new RegExp(`(^| )${k.slice(1)}(lar|ler|lari|leri|i|u)?( |$)`) : new RegExp(`(^| )${k}`)))]);

export function detectAisle(text) {
  const s = sadeYazi(text), ogrenilen = state.shared.reyonlar?.[s]?.r;
  if (AISLES.includes(ogrenilen)) return ogrenilen;
  return AISLE_RULES.find(([, l]) => l.some(k => k.test(s)))?.[0] || "Diğer";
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

// Materialize due routines for a given date without duplicating
function getTasksForDateWithRoutines(isoDate) {
  const existing = ((state.shared.gorev && state.shared.gorev[isoDate]) || []).filter(x => !x.deleted);
  const routines = (state.shared.routines || []).filter(r => rutinGunuMu(r, isoDate));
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

  pending.sort((a, b) => a.date.localeCompare(b.date) || ucMu(b) - ucMu(a));
  return pending;
}

export function renderHomePendingTasks() {
  const card = document.getElementById("homePendingTasksCard");
  const listEl = document.getElementById("homePendingList");
  const countEl = document.getElementById("homePendingCount");
  if (!card || !listEl || !countEl) return;
  const today = todayISO();
  const pending = getPendingTasks();
  const smartTasks = (smartHomeTasksProvider() || []).map(a => ({
    isSmartHome: true,
    actionTaskKey: a.actionTaskKey || "",
    deviceKey: a.deviceKey || "",
    icon: a.icon || "🔌",
    text: a.title || "",
    badge: a.badge || "Bakım",
    urgent: !!a.urgent,
    done: false
  }));
  const todayDone = ((state.shared?.gorev && state.shared.gorev[today]) || [])
    .filter(it => !it.deleted && it.done)
    .map(it => ({ ...it, date: today, isToday: true, isOverdue: false }));

  const openCount = pending.length + smartTasks.length;
  const combined = [...smartTasks, ...pending, ...todayDone];
  if (!combined.length) { card.classList.add("hidden"); return; }
  card.classList.remove("hidden");
  countEl.textContent = todayDone.length
    ? `${openCount} açık • ${todayDone.length} ✓`
    : String(openCount);

  const shown = combined.slice(0, 8);
  listEl.innerHTML = shown.map(t => {
    if (t.isSmartHome) {
      return `
        <div class="home-task-row">
          <div style="display:flex;align-items:center;gap:9px;flex:1;min-width:0;">
            <button type="button" class="check-btn check-btn-sm" title="Tamamlandı işaretle" onclick="completeSmartHomeTask('${escapeHtml(t.actionTaskKey)}','${escapeHtml(t.deviceKey)}','${escapeHtml(t.text)}')">✓</button>
            <div style="min-width:0;cursor:pointer;" onclick="openApp('akilliev')">
              <div style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.icon} ${escapeHtml(t.text)}</div>
              <div><span class="muted" style="color:${t.urgent ? "#fda4af" : "#fcd34d"};">🔌 Akıllı Ev • ${t.urgent ? "Acil Bakım" : "Bakım Önerisi"}</span></div>
            </div>
          </div>
          <span class="badge ${t.urgent ? "rose" : "amber"}">${escapeHtml(t.badge)}</span>
        </div>`;
    }
    const who = t.assignee || "İkimiz";
    const dateTag = t.done
      ? `<span class="muted" style="color:#6ee7b7;">✓ Bugün tamamlandı</span>`
      : t.isToday
        ? `<span class="muted" style="color:#6ee7b7;">Bugün${t.routineId ? " • 🔁 Rutin" : ""}</span>`
        : t.isOverdue
          ? `<span class="muted" style="color:#fda4af;">${formatShortDate(t.date)} (Gecikti)</span>`
          : `<span class="muted">${formatShortDate(t.date)}</span>`;
    const idArg = typeof t.id === "string" ? `'${t.id}'` : t.id;
    return `
      <div class="home-task-row" style="${t.done ? "opacity:0.65;" : ""}">
        <div style="display:flex;align-items:center;gap:9px;flex:1;min-width:0;">
          <button type="button" class="check-btn check-btn-sm ${t.done ? "done" : ""}" title="${t.done ? "Geri al" : "Tamamlandı işaretle"}" onclick="completeTaskFromHome('${t.date}', ${idArg})">✓</button>
          <div style="min-width:0;">
            <div class="${t.done ? "strike" : ""}" style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.text)}</div>
            <div>${dateTag}</div>
          </div>
        </div>
        <span class="assignee-badge ${assigneeClass(who)}">${assigneeIcon(who)} ${escapeHtml(who)}</span>
      </div>`;
  }).join("") + (combined.length > 8 ? `<div class="muted" style="text-align:center;margin-top:8px;">+${combined.length - 8} görev daha</div>` : "");
}

// Tamamlanan kaydın kimliğini döndürür; rutin işte bu, o an açılan yeni kayıttır.
// İşi kimin bitirdiği tombala kartının rengini belirler.
const yapanKim = () => (state.config.profile === "zeynep" ? "zeynep" : "alperen");
export function completeTaskFromHome(date, id) {
  let kayit = id;
  if (typeof id === "string" && id.startsWith("routine_")) {
    const parts = id.split("_");
    const routineId = Number(parts[1]);
    const r = (state.shared.routines || []).find(x => x.id === routineId);
    if (r) {
      if (!state.shared.gorev[date]) state.shared.gorev[date] = [];
      const now = Date.now();
      kayit = now;
      state.shared.gorev[date].push({
        id: now, updatedAt: now, routineId: r.id, text: r.text, assignee: r.assignee || "İkimiz", done: true, yapan: yapanKim()
      });
      logOlay("liste", "gorev", r.text || "Rutin", "Rutin yapıldı");
    }
  } else {
    const arr = (state.shared.gorev && state.shared.gorev[date]) || [];
    const item = arr.find(x => x.id === id);
    if (item) {
      item.done = !item.done; item.updatedAt = Date.now(); item.yapan = item.done ? yapanKim() : "";
      if (item.saat) sirayiYenile();
      if (item.done) logOlay("liste", "gorev", item.text || "Görev", "Görev tamamlandı");
    }
  }
  saveLocal();
  pushSharedToCloud();
  tombalaBak();
  renderHomePendingTasks();
  return kayit;
}
// Yeni bitirilen işi geri açar. Rutinden açılmış kayıt silinir, rutin kendiliğinden yeniden görünür.
export function gorevYeniden(date, id) {
  const x = (state.shared.gorev?.[date] || []).find(y => y.id === id);
  if (!x?.done) return;
  if (x.routineId) x.deleted = true; else x.done = false;
  x.updatedAt = Date.now();
  if (x.saat) sirayiYenile();
  kaydetCiz();
}

export function setListDate(date) {
  gunSec(date);
  renderSharedList();
}

export function setTaskRangeMode(mode) {
  taskRangeMode = ["gun", "hafta", "ay"].includes(mode) ? mode : "gun";
  renderSharedList();
}

export function shiftTaskPeriod(delta) {
  const base = new Date((selectedDate || todayISO()) + "T12:00:00");
  if (isNaN(base)) return;
  if (taskRangeMode === "hafta") base.setDate(base.getDate() + (delta * 7));
  else if (taskRangeMode === "ay") base.setMonth(base.getMonth() + delta);
  else base.setDate(base.getDate() + delta);
  gunSec(`${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, "0")}-${String(base.getDate()).padStart(2, "0")}`);
  renderSharedList();
}

export function toggleTaskForDate(dateKey, id) {
  const prev = selectedDate;
  selectedDate = dateKey;
  toggleSharedItem(id);
  selectedDate = prev;
  renderSharedList();
}

export function setListMode(mode) {
  if (!["alisveris", "gorev", "backlog", "kisisel"].includes(mode)) mode = "alisveris";
  currentListMode = mode;
  document.getElementById("tabAlisveris")?.classList.toggle("active", mode === "alisveris");
  document.getElementById("tabGorev")?.classList.toggle("active", mode === "gorev");
  document.getElementById("tabBacklog")?.classList.toggle("active", mode === "backlog");
  document.getElementById("tabKisisel")?.classList.toggle("active", mode === "kisisel");
  renderSharedList();
}

export function setKisiselSubTab(sub) {
  kisiselSubTab = sub === "gorevler" ? "gorevler" : "notlar";
  renderSharedList();
}

export function clearPersonalAiBox() {
  kisiselAiTitle = "";
  kisiselAiText = "";
  renderSharedList();
}

export function copyPersonalAiBox() {
  if (!kisiselAiText) return;
  const full = `${kisiselAiTitle}\n\n${kisiselAiText}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(full)
      .then(() => showToast("AI çıktısı kopyalandı 📋", { type: "success" }))
      .catch(() => showToast("Kopyalanamadı.", { type: "error" }));
  }
}

export async function generatePersonalAiPlan() {
  if (kisiselAiBusy) return;
  const notes = state.personalNotes || [];
  const tasks = state.personalTasks || [];
  const openTasks = tasks.filter(t => !t.done);
  const doneTasks = tasks.filter(t => t.done);
  if (!notes.length && !tasks.length) {
    showToast("Önce birkaç kişisel not veya görev ekle.", { type: "info" });
    return;
  }

  kisiselAiBusy = true;
  kisiselAiTitle = "✨ Bugünün Odak Planı";
  kisiselAiText = "⏳ Hazırlanıyor...";
  renderSharedList();

  const buildLocalFallback = () => {
    const top3 = openTasks.slice(0, 3).map((t, i) => `${i + 1}. [${t.tag || "İş"}] ${t.text}`).join("\n");
    const ideas = notes.slice(0, 2).map(n => `• [${n.tag || "Not"}] ${n.text}`).join("\n");
    return `🎯 Bugün İlk 3 Odak:\n${top3 || "• Açık kişisel görev yok — harikasın!"}\n\n💡 Aklında Olsun:\n${ideas || "• Yeni not ekleyebilirsin."}`;
  };

  try {
    if (!state.config?.geminiKey) {
      kisiselAiText = buildLocalFallback();
      return;
    }
    const payload = {
      today: todayISO(),
      openTasks: openTasks.slice(0, 20).map(t => ({ tag: t.tag, text: t.text })),
      doneTasks: doneTasks.slice(0, 20).map(t => ({ tag: t.tag, text: t.text })),
      recentNotes: notes.slice(0, 20).map(n => ({ tag: n.tag, text: n.text }))
    };
    const promptText = `Türkçe, motive edici ve kısa bir günlük odak planı çıkar (en fazla 8 satır). Kullanıcının açık kişisel görevleri ve son notları: ${JSON.stringify(payload)}. Bugün en kritik 3 önceliği sırala (1-2-3) ve notlardan aksiyona dönebilecek 1 küçük öneri ekle. Düz metin kullan.`;

    const res = await callGemini([{ text: promptText }], false);
    const out = typeof res === "string" ? res.trim() : "";
    kisiselAiText = out || buildLocalFallback();
  } catch (e) {
    kisiselAiText = buildLocalFallback();
    showToast("AI yanıt veremedi, yerel özet hazırlandı.", { type: "info" });
  } finally {
    kisiselAiBusy = false;
    renderSharedList();
  }
}

export function setKisiselNoteFilter(tag) {
  kisiselNoteTagFilter = tag || "Tümü";
  renderSharedList();
}

export function selectKisiselNoteTag(tag) {
  kisiselSelectedNoteTag = tag || "App Fikri";
  renderSharedList();
}

export function selectKisiselTaskTag(tag) {
  kisiselSelectedTaskTag = tag || "İş";
  renderSharedList();
}

export function addPersonalNote() {
  const input = document.getElementById("personalNoteInput");
  const text = (input ? input.value : "").trim();
  if (!text) return;
  if (!Array.isArray(state.personalNotes)) state.personalNotes = [];
  const now = Date.now();
  state.personalNotes.unshift({
    id: now,
    text,
    tag: kisiselSelectedNoteTag || "App Fikri",
    date: todayISO(),
    updatedAt: now
  });
  if (input) input.value = "";
  saveLocal();
  pushPersonalToCloud();
  renderSharedList();
}

export function editPersonalNote(id) {
  const item = (state.personalNotes || []).find(n => n.id === id);
  if (!item) return;
  const val = prompt("Notu düzenle:", item.text);
  if (val === null || !val.trim()) return;
  item.text = val.trim();
  item.updatedAt = Date.now();
  saveLocal();
  pushPersonalToCloud();
  renderSharedList();
}

export function cyclePersonalNoteTag(id) {
  const item = (state.personalNotes || []).find(n => n.id === id);
  if (!item) return;
  const ids = PERSONAL_NOTE_TAGS.map(t => t.id);
  item.tag = ids[(ids.indexOf(item.tag) + 1) % ids.length];
  item.updatedAt = Date.now();
  saveLocal();
  pushPersonalToCloud();
  renderSharedList();
}

export function noteToTask(id) {
  const n = (state.personalNotes || []).find(x => x.id === id);
  if (!n) return;
  if (!Array.isArray(state.personalTasks)) state.personalTasks = [];
  const now = Date.now();
  state.personalTasks.unshift({ id: now, text: n.text, tag: kisiselSelectedTaskTag || "İş", done: false, date: todayISO(), updatedAt: now });
  state.personalNotes = state.personalNotes.filter(x => x.id !== id);
  const kaydet = () => { saveLocal(); pushPersonalToCloud(); renderSharedList(); };
  kaydet();
  showToast("Not kişisel görevlerine taşındı.", {
    type: "success", undoLabel: "Geri Al",
    onUndo: () => { state.personalTasks = state.personalTasks.filter(x => x.id !== now); state.personalNotes.unshift(n); kaydet(); }
  });
}

export function deletePersonalNote(id) {
  const arr = state.personalNotes || [];
  const idx = arr.findIndex(n => n.id === id);
  if (idx === -1) return;
  const removed = arr[idx];
  state.personalNotes.splice(idx, 1);
  copeAt("personalNotes", removed);
  saveLocal();
  pushPersonalToCloud();
  renderSharedList();
  showToast("Not silindi", {
    undo: () => {
      state.personalNotes.splice(idx, 0, removed);
      saveLocal();
      pushPersonalToCloud();
      renderSharedList();
    }
  });
}

export async function copyPersonalNotes() {
  const all = state.personalNotes || [];
  const visible = kisiselNoteTagFilter === "Tümü" ? all : all.filter(n => n.tag === kisiselNoteTagFilter);
  if (!visible.length) {
    showToast("Kopyalanacak not yok.", { type: "error" });
    return;
  }
  const header = kisiselNoteTagFilter === "Tümü"
    ? `📝 Kişisel Notlarım (${visible.length}):`
    : `${noteTagIcon(kisiselNoteTagFilter)} ${kisiselNoteTagFilter} Notlarım (${visible.length}):`;
  const lines = visible.map((n, i) => {
    const prefix = kisiselNoteTagFilter === "Tümü" ? `[${n.tag}] ` : "";
    return `${i + 1}. ${prefix}${n.text}`;
  });
  const payload = `${header}\n${lines.join("\n")}`;
  try {
    await navigator.clipboard.writeText(payload);
    showToast(`📋 ${visible.length} not panoya kopyalandı!`, { type: "success" });
  } catch {
    const ta = document.createElement("textarea");
    ta.value = payload;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); showToast(`📋 ${visible.length} not panoya kopyalandı!`, { type: "success" }); }
    catch { prompt("Notları kopyala:", payload); }
    document.body.removeChild(ta);
  }
}

export function addPersonalTask() {
  const input = document.getElementById("personalTaskInput");
  const text = (input ? input.value : "").trim();
  if (!text) return;
  if (!Array.isArray(state.personalTasks)) state.personalTasks = [];
  const now = Date.now();
  state.personalTasks.unshift({
    id: now,
    text,
    tag: kisiselSelectedTaskTag || "İş",
    done: false,
    date: todayISO(),
    updatedAt: now
  });
  if (input) input.value = "";
  saveLocal();
  pushPersonalToCloud();
  renderSharedList();
}

export function togglePersonalTask(id) {
  const item = (state.personalTasks || []).find(t => t.id === id);
  if (!item) return;
  item.done = !item.done;
  item.updatedAt = Date.now();
  saveLocal();
  pushPersonalToCloud();
  renderSharedList();
}

export function editPersonalTask(id) {
  const item = (state.personalTasks || []).find(t => t.id === id);
  if (!item) return;
  const val = prompt("Kişisel görevi düzenle:", item.text);
  if (val === null || !val.trim()) return;
  item.text = val.trim();
  item.updatedAt = Date.now();
  saveLocal();
  pushPersonalToCloud();
  renderSharedList();
}

export function deletePersonalTask(id) {
  const arr = state.personalTasks || [];
  const idx = arr.findIndex(t => t.id === id);
  if (idx === -1) return;
  const removed = arr[idx];
  state.personalTasks.splice(idx, 1);
  copeAt("personalTasks", removed);
  saveLocal();
  pushPersonalToCloud();
  renderSharedList();
  showToast("Görev silindi", {
    undo: () => {
      state.personalTasks.splice(idx, 0, removed);
      saveLocal();
      pushPersonalToCloud();
      renderSharedList();
    }
  });
}

export function clearCompletedPersonalTasks() {
  const doneCnt = (state.personalTasks || []).filter(t => t.done).length;
  if (!doneCnt) return;
  const backup = [...state.personalTasks];
  state.personalTasks = state.personalTasks.filter(t => !t.done);
  saveLocal();
  pushPersonalToCloud();
  renderSharedList();
  showToast(`${doneCnt} tamamlanan görev temizlendi`, {
    undo: () => {
      state.personalTasks = backup;
      saveLocal();
      pushPersonalToCloud();
      renderSharedList();
    }
  });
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
  duzenlenenRutin = 0;
  renderSharedList();
}

function bumpFrequentItem(text, aisle) {
  if (!state.shared.frequent) state.shared.frequent = [];
  const ad = temelAd(text), hit = state.shared.frequent.find(f => temelAd(f.text) === ad);
  if (hit) { hit.count = (hit.count || 1) + 1; hit.aisle = aisle; }
  else state.shared.frequent.push({ text, aisle, count: 1 });
  state.shared.frequent.sort((a, b) => (b.count || 0) - (a.count || 0));
  state.shared.frequent = state.shared.frequent.slice(0, 20);
}

// Alınmayan ürün eski günde kalıp gözden kaybolmasın: son 14 günün ve ileri tarihe yazılmışların açık ürünleri bugünün listesine taşınır.
// Ürün kimliğini korur; iki telefon aynı anda taşısa da birleştirmede tek kayıt kalır.
export function alisverisDevret() {
  const liste = state.shared.alisveris, bugun = todayISO();
  if (!liste || typeof liste !== "object" || !ortakHazir()) return 0;
  const s = new Date(`${bugun}T12:00:00`);
  s.setDate(s.getDate() - 14);
  const sinir = `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, "0")}-${String(s.getDate()).padStart(2, "0")}`;
  let n = 0;
  Object.keys(liste).forEach(gun => {
    // Tarih olmayan anahtar: eski Usta Bob malzemeleri, listede hiç görünmüyordu.
    const tarih = /^\d{4}-\d{2}-\d{2}$/.test(gun);
    if (tarih && (gun === bugun || gun < sinir)) return;
    (liste[gun] || []).forEach(x => {
      if (!x || x.deleted || x.done || !x.text) return;
      if (!liste[bugun]) liste[bugun] = [];
      if (!liste[bugun].some(y => y.id === x.id)) liste[bugun].push({ ...x, aisle: x.aisle || detectAisle(x.text), updatedAt: Date.now() });
      x.deleted = true;
      x.updatedAt = Date.now();
      n++;
    });
  });
  if (n) { saveLocal(); pushSharedToCloud(); }
  return n;
}

const temelAd = (t) => String(t || "").toLocaleLowerCase("tr-TR").replace(/\s*\(.*\)\s*$/, "").trim();
// Bugünün ortak listesine toplu ekleme; zaten bekleyen ürün ikinci kez yazılmaz. Eklenen sayıyı döndürür.
export function alisveriseEkle(urunler) {
  if (!state.shared.alisveris || typeof state.shared.alisveris !== "object") state.shared.alisveris = {};
  alisverisDevret();
  const bugun = todayISO();
  if (!state.shared.alisveris[bugun]) state.shared.alisveris[bugun] = [];
  const arr = state.shared.alisveris[bugun];
  const var_ = new Set(arr.filter(x => !x.deleted && !x.done).map(x => temelAd(x.text)));
  let id = Date.now(), n = 0;
  urunler.forEach(u => {
    const text = String(u.text || "").trim(), ad = temelAd(text);
    if (!ad || var_.has(ad)) return;
    while (arr.some(x => x.id === id)) id++;
    arr.push({ id: id++, updatedAt: Date.now(), text, aisle: AISLES.includes(u.aisle) ? u.aisle : detectAisle(text), done: false });
    var_.add(ad);
    n++;
  });
  if (n) { saveLocal(); pushSharedToCloud(); }
  return n;
}

// Bitmek üzere: en az üç ayrı günde alınmış üründe alımlar arasındaki ortanca süre dolmak üzereyse.
export function bitmekUzere(liste = state.shared.alisveris, bugun = todayISO()) {
  const urun = {}, bekleyen = new Set();
  Object.entries(liste || {}).forEach(([gun, l]) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(gun) || gun > bugun) return;
    (l || []).forEach(x => {
      const ad = temelAd(x?.text).replace(/^\d+\s*(?:adet|kg|kilo|lt|litre|paket)?\s+/, "");
      if (!ad) return;
      if (x.done) { const u = (urun[ad] = urun[ad] || { gunler: new Set() }); u.gunler.add(gun); if (gun >= (u.son || "")) Object.assign(u, { son: gun, text: x.text, aisle: x.aisle }); }
      else if (!x.deleted) bekleyen.add(ad);
    });
  });
  const fark = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  return Object.entries(urun).filter(([ad, u]) => u.gunler.size >= 3 && !bekleyen.has(ad)).map(([, u]) => {
    const g = [...u.gunler].sort(), ara = g.slice(1).map((x, i) => fark(g[i], x)).sort((a, b) => a - b), orta = ara[Math.floor((ara.length - 1) / 2)], gecen = fark(u.son, bugun);
    return { text: u.text, aisle: u.aisle, orta, gecen };
    // Uzun süredir alınmayan ürün bırakılmış sayılır.
  }).filter(x => x.orta >= 3 && x.gecen >= x.orta - 1 && x.gecen <= x.orta * 2 + 3).sort((a, b) => b.gecen / b.orta - a.gecen / a.orta).slice(0, 5);
}

export function quickAddFrequentItem(encodedText, encodedAisle) {
  const text = decodeURIComponent(encodedText);
  const bulunan = detectAisle(text), aisle = bulunan === "Diğer" ? decodeURIComponent(encodedAisle) || bulunan : bulunan;
  if (alisveriseEkle([{ text, aisle }])) { bumpFrequentItem(text, aisle); saveLocal(); pushSharedToCloud(); }
  else showToast(`${text} zaten listede.`);
  renderSharedList();
}

// Saatli iş eklenince, bitince ya da silinince telefondaki bildirim sırası yenilenir (brifing-kur.js dinler).
const sirayiYenile = () => document.dispatchEvent(new Event("arslan:sira"));

// "süt, ekmek ve 6 yumurta" üç ayrı üründür.
export const urunleriAyir = (s) => String(s || "").split(/\s*(?:[,;\n]|\sve\s)\s*/i).map(x => x.trim()).filter(Boolean);

// "yarın 18:30 kargoyu ver", "kargoyu ver cuma", "saat 9 toplantı": gün ve saat ayrılır, kalan görevin adıdır.
// Gün adı yalnız başta ya da sonda, "günü" ile ya da saatle birlikteyse gün sayılır ("pazar alışverişi" ürün işidir).
export function gorevOku(ham, varsayilan = todayISO()) {
  let s = ` ${String(ham || "").trim()} `, saat = "", tarih = varsayilan;
  s = s.replace(/\s(?:saat\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)(?:['’]?(?:de|da|te|ta))?(?=\s)(?!\s*(?:tl|₺|lira|euro|dolar|kg|kilo|gr|gram|lt|litre|km|m|metre)(?=\s))/i, (_, a, b) => { saat = `${a.padStart(2, "0")}:${b}`; return " "; });
  if (!saat) s = s.replace(/\ssaat\s+([01]?\d|2[0-3])(?:['’]?(?:de|da|te|ta))?(?=\s)/i, (_, a) => { saat = `${a.padStart(2, "0")}:00`; return " "; });
  const ileri = (n) => { const t = new Date(`${todayISO()}T12:00:00`); t.setDate(t.getDate() + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };
  const gunler = { "bugün": 0, "yarın": 1, "öbür gün": 2 };
  const m = s.match(/^\s*(bugün|yarın|öbür gün)(?=\s)|\s(bugün|yarın|öbür gün)\s*$/i);
  if (m) { tarih = ileri(gunler[(m[1] || m[2]).toLocaleLowerCase("tr-TR")]); s = s.replace(m[0], " "); }
  else {
    const adlar = "pazartesi|salı|çarşamba|perşembe|cumartesi|cuma|pazar";
    const g = s.match(new RegExp(`^\\s*(${adlar})\\s+günü(?=\\s)|\\s(${adlar})(?:\\s+günü)?\\s*$`, "i")) || (saat && s.match(new RegExp(`^\\s*(${adlar})(?=\\s)`, "i")));
    if (g) {
      const hedef = WEEKDAYS_TR.findIndex(x => x.toLocaleLowerCase("tr-TR") === (g[1] || g[2]).toLocaleLowerCase("tr-TR"));
      tarih = ileri((hedef - new Date(`${todayISO()}T12:00:00`).getDay() + 7) % 7);
      s = s.replace(g[0], " ");
    }
  }
  const metin = s.replace(/\s+/g, " ").trim();
  return metin ? { metin, saat, tarih } : { metin: String(ham).trim(), saat: "", tarih: varsayilan };
}

export const gorevGit = (gun, id) => `liste&tab=gorev&gun=${gun}&kayit=liste-${id}`;
// Ses buluta gidince çağrılır. Kutudaki yazı görevin adı olur; boşsa "Sesli not" yazar.
export function sesliGorevEkle(ses) {
  const input = document.getElementById("sharedItemInput"), g = gorevOku((currentListMode === "gorev" && input?.value.trim()) || "Sesli not", selectedDate || todayISO()), now = Date.now();
  if (!state.shared.gorev[g.tarih]) state.shared.gorev[g.tarih] = [];
  state.shared.gorev[g.tarih].push({ id: now, updatedAt: now, text: g.metin, assignee: selectedTaskAssignee, done: false, ses, ...(g.saat ? { saat: g.saat } : {}) });
  if (currentListMode === "gorev" && input) input.value = "";
  if (g.saat) sirayiYenile();
  if (selectedTaskAssignee !== profileDisplayName()) eseHaber(`🎙️ ${profileDisplayName()} sesli not bıraktı`, g.metin, { git: gorevGit(g.tarih, now) });
  kaydetCiz();
  showToast(`🎙️ ${g.metin} eklendi.`, { type: "success" });
}
export function addSharedItem() {
  const input = document.getElementById("sharedItemInput");
  const text = (input ? input.value : "").trim();
  if (!text) return;
  const now = Date.now();

  if (currentListMode === "backlog") {
    state.shared.backlog.unshift({ id: now, updatedAt: now, text, assignee: selectedTaskAssignee, done: false });
  } else {
    const date = gunu();
    if (!state.shared[currentListMode][date]) state.shared[currentListMode][date] = [];
    if (currentListMode === "alisveris") {
      const l = urunleriAyir(text), yeni = l.filter(ad => alisveriseEkle([{ text: ad }])), var_ = l.filter(ad => !yeni.includes(ad));
      yeni.forEach(ad => bumpFrequentItem(ad, detectAisle(ad)));
      if (var_.length) showToast(`${var_.join(", ")} zaten listede.${yeni.length ? ` ${yeni.length} ürün eklendi.` : ""}`);
      else if (yeni.length > 1) showToast(`🛒 ${yeni.length} ürün eklendi.`, { type: "success" });
    } else {
      const g = gorevOku(text, date);
      if (!state.shared.gorev[g.tarih]) state.shared.gorev[g.tarih] = [];
      state.shared.gorev[g.tarih].push({ id: now, updatedAt: now, text: g.metin, assignee: selectedTaskAssignee, done: false, ...(g.saat ? { saat: g.saat } : {}) });
      if (g.saat || g.tarih !== date) showToast(`✅ ${formatShortDate(g.tarih)}${g.saat ? ` ${g.saat}` : ""}: ${g.metin}${g.saat ? (bildirimOlur() ? ". Saati gelince haber veririm." : ". Bildirim için Ayarlar'dan bu telefonun bildirimini aç.") : ""}`, { type: "success", duration: 4500 });
      if (g.saat) sirayiYenile();
      if (selectedTaskAssignee !== profileDisplayName()) eseHaber(`✅ ${profileDisplayName()} görev ekledi`, `${g.metin} (${formatShortDate(g.tarih)}${g.saat ? ` ${g.saat}` : ""})`, { git: gorevGit(g.tarih, now) });
    }
  }
  if (input) input.value = "";
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
  renderHomePendingTasks();
}

export function cycleItemAisle(id) {
  const date = gunu();
  const arr = state.shared.alisveris[date] || [];
  const item = arr.find(x => x.id === id);
  if (!item) return;
  const cur = item.aisle || detectAisle(item.text);
  item.aisle = AISLES[(AISLES.indexOf(cur) + 1) % AISLES.length];
  item.updatedAt = Date.now();
  // Elle seçilen reyon bir dahaki sefere de hatırlansın (iki telefonda da).
  state.shared.reyonlar = { ...(state.shared.reyonlar || {}), [sadeYazi(item.text)]: { r: item.aisle, t: Date.now() } };
  saveLocal();
  pushSharedToCloud();
  renderSharedList();
}

// Kişi düğmesi üç ad arasında döner; son seçim eşse, dokunmalar bitince tek haber gider.
const devirler = new Map();
function devirHaberi(item, eski, gun) {
  const d = devirler.get(item.id) || { eski };
  clearTimeout(d.t);
  devirler.set(item.id, d);
  d.t = setTimeout(async () => {
    devirler.delete(item.id);
    if (item.deleted || item.done || item.assignee === d.eski || item.assignee !== profileDisplayName(partnerProfileId())) return;
    const gitti = await eseHaber(`📌 ${profileDisplayName()} sana bir iş verdi`, item.text, { git: gorevGit(gun, item.id) });
    if (gitti) showToast(`${item.assignee} haber aldı: ${item.text}`);
  }, 2200);
}
export function cycleTaskAssignee(id) {
  if (currentListMode === "backlog") {
    const item = state.shared.backlog.find(x => x.id === id);
    if (!item) return;
    const cur = item.assignee || "İkimiz";
    item.assignee = ASSIGNEES[(ASSIGNEES.indexOf(cur) + 1) % ASSIGNEES.length];
    item.updatedAt = Date.now();
  } else {
    const date = gunu();
    const arr = state.shared.gorev[date] || [];
    const item = arr.find(x => x.id === id);
    if (!item) return;
    const cur = item.assignee || "İkimiz";
    item.assignee = ASSIGNEES[(ASSIGNEES.indexOf(cur) + 1) % ASSIGNEES.length];
    item.updatedAt = Date.now();
    devirHaberi(item, cur, date);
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
    const date = gunu();
    if (r) {
      if (!state.shared.gorev[date]) state.shared.gorev[date] = [];
      state.shared.gorev[date].push({
        id: now, updatedAt: now, routineId: r.id, text: r.text, assignee: r.assignee || "İkimiz", done: true, yapan: yapanKim()
      });
      logOlay("liste", "gorev", r.text || "Rutin", "Rutin yapıldı");
    }
  } else {
    const date = gunu();
    const arr = state.shared[currentListMode][date] || [];
    const item = arr.find(x => x.id === id);
    if (item) {
      item.done = !item.done; item.updatedAt = now; if (currentListMode === "gorev") item.yapan = item.done ? yapanKim() : "";
      if (item.saat) sirayiYenile();
      if (item.done && currentListMode === "gorev") logOlay("liste", "gorev", item.text || "Görev", "Görev tamamlandı");
    }
  }
  saveLocal();
  pushSharedToCloud();
  if (currentListMode === "gorev") tombalaBak();
  renderSharedList();
  renderHomePendingTasks();
}

export function editSharedItem(id) {
  const now = Date.now();
  let item = null;
  if (currentListMode === "backlog") {
    item = (state.shared.backlog || []).find(x => x.id === id);
  } else {
    const date = gunu();
    item = (state.shared[currentListMode][date] || []).find(x => x.id === id);
  }
  if (!item) return;
  const gorevMi = currentListMode === "gorev";
  const updated = prompt(gorevMi ? "Düzenle (saat yazarsan bildirim gelir, gün yazarsan iş o güne geçer):" : "Düzenle:", `${gorevMi && item.saat ? `${item.saat} ` : ""}${item.text || ""}`);
  if (updated === null) return;
  const trimmed = updated.trim();
  if (!trimmed) return;
  if (gorevMi) {
    const gun = gunu(), g = gorevOku(trimmed, gun), eski = item.saat;
    item.text = g.metin;
    if (g.saat) item.saat = g.saat; else delete item.saat;
    if (eski || g.saat) sirayiYenile();
    if (g.tarih !== gun && !item.done) { item.updatedAt = now; goreviTasi(gun, id, g.tarih); return; }
  } else item.text = trimmed;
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
    const date = gunu();
    item = (state.shared[currentListMode][date] || []).find(x => x.id === id);
  }
  if (!item) return;
  item.deleted = true;
  item.updatedAt = now;
  if (item.saat) sirayiYenile();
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
  const date = gunu();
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

// ---- günün üç işi: işin kaydında kişi başına gün yazar, ertesi gün kendiliğinden boşalır ----
export const ucMu = (it) => it?.uc?.[state.config.profile === "zeynep" ? "zeynep" : "alperen"] === todayISO();
const benimIs = (it) => !it.assignee || it.assignee === "İkimiz" || it.assignee === profileDisplayName();
const bugunkuIsler = () => Object.entries(state.shared.gorev || {}).filter(([g]) => g <= todayISO()).flatMap(([g, l]) => (l || []).filter(x => x && !x.deleted).map(x => ({ g, x })));
function ucKoy(x, ac) { x.uc = { ...(x.uc || {}), [state.config.profile === "zeynep" ? "zeynep" : "alperen"]: ac ? todayISO() : "" }; x.updatedAt = Date.now(); }
const kaydetCiz = () => { saveLocal(); pushSharedToCloud(); renderSharedList(); renderHomePendingTasks(); };
export function ucIs(gun, id) {
  const x = (state.shared.gorev?.[gun] || []).find(y => y.id === id);
  if (!x) return;
  if (!ucMu(x) && bugunkuIsler().filter(k => ucMu(k.x)).length >= 3) { showToast("Üç iş dolu. Önce birinin yıldızını kaldır."); return; }
  ucKoy(x, !ucMu(x));
  kaydetCiz();
}
// Önce saati olan, sonra en çok ertelenen, sonra en eski iş.
export function ucSec() {
  const bos = 3 - bugunkuIsler().filter(k => ucMu(k.x)).length;
  bugunkuIsler().filter(k => !k.x.done && !ucMu(k.x) && benimIs(k.x)).sort((a, b) => !!b.x.saat - !!a.x.saat || (b.x.ertele || 0) - (a.x.ertele || 0) || a.g.localeCompare(b.g)).slice(0, bos).forEach(k => ucKoy(k.x, true));
  kaydetCiz();
}
function ucHtml() {
  const l = bugunkuIsler(), sec = l.filter(k => ucMu(k.x)), aday = l.filter(k => !k.x.done && !ucMu(k.x) && benimIs(k.x)).length;
  if (!sec.length && aday < 4) return "";
  const biten = sec.filter(k => k.x.done).length;
  return `<div class="card uc-kart"><div class="row"><b>★ Günün üç işi</b>${sec.length ? `<span class="muted">${biten === sec.length ? "Hepsi bitti 🎉" : `${biten}/${sec.length}`}</span>` : ""}</div>
    ${sec.map(k => `<div class="uc-is"><button type="button" class="check-btn ${k.x.done ? "done" : ""}" onclick="toggleTaskForDate('${k.g}', ${k.x.id})">✓</button><span class="${k.x.done ? "strike" : ""}">${escapeHtml(k.x.text)}</span></div>`).join("")}
    ${sec.length < 3 && aday ? `<button class="btn btn-sm btn-ghost" style="width:100%;margin-top:8px;" onclick="ucSec()">${sec.length ? "Kalanını sen seç" : "Benim için üç iş seç"}</button>` : ""}</div>`;
}

// ---- satırı kaydırma: sağa bitir ya da alındı, sola görevde yarına, alışverişte sil ----
// Görevi başka güne geçirir: eski günde silinmiş izi kalır ki iki telefon aynı işi iki kez göstermesin.
export function goreviTasi(gun, id, hedef) {
  const x = (state.shared.gorev?.[gun] || []).find(y => String(y.id) === String(id));
  if (!x || x.done || x.deleted) { showToast(x ? "Bu iş zaten bitti." : "Rutin iş ertelenmez, kendi gününde yine gelir."); return; }
  if (gun === hedef) return;
  const now = Date.now(), fark = Math.round((Date.parse(hedef) - Date.parse(gun)) / 86400000);
  const yeni = { ...x, id: now, updatedAt: now, ertele: (Number(x.ertele) || 0) + Math.max(0, fark) };
  if (hedef !== todayISO()) delete yeni.uc;
  const sira = () => { if (x.saat) sirayiYenile(); };
  Object.assign(x, { deleted: true, updatedAt: now });
  (state.shared.gorev[hedef] ||= []).push(yeni);
  sira();
  kaydetCiz();
  showToast(`"${x.text}" ${hedef === todayISO() ? "bugüne" : `${formatShortDate(hedef)} gününe`} geçti.`, { undoLabel: "Geri Al", onUndo: () => { const n = Date.now(); Object.assign(x, { deleted: false, updatedAt: n }); Object.assign(yeni, { deleted: true, updatedAt: n }); sira(); kaydetCiz(); window.kkCiz?.(); } });
}
function gorevYarina(gun, id) {
  const t = new Date(`${gun > todayISO() ? gun : todayISO()}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  goreviTasi(gun, id, t.toISOString().slice(0, 10));
}
let kay = null;
export function kaydirmaKur(kutu) {
  if (!kutu || kutu.dataset.kayKur) return;
  kutu.dataset.kayKur = "1";
  const birak = () => { if (!kay) return; const k = kay; kay = null; k.el.style.transition = "transform .18s"; k.el.style.transform = ""; k.el.classList.remove("kay-sag", "kay-sol"); setTimeout(() => { k.el.style.transition = ""; }, 200); return k; };
  kutu.addEventListener("touchstart", (e) => {
    const el = e.target.closest("[data-kay]"), t = e.touches[0];
    // Sol kenar, geri gitme hareketinindir.
    kay = el && e.touches.length === 1 && t.clientX > 36 ? { el, x: t.clientX, y: t.clientY, dx: 0, yon: "" } : null;
  }, { passive: true });
  kutu.addEventListener("touchmove", (e) => {
    if (!kay) return;
    const t = e.touches[0], dx = t.clientX - kay.x, dy = t.clientY - kay.y;
    if (!kay.yon) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; if (Math.abs(dx) < Math.abs(dy) * 1.4) { kay = null; return; } kay.yon = "yan"; }
    if (e.cancelable) e.preventDefault();
    kay.dx = dx;
    kay.el.style.transform = `translateX(${Math.max(-130, Math.min(130, dx))}px)`;
    kay.el.classList.toggle("kay-sag", dx > 80);
    kay.el.classList.toggle("kay-sol", dx < -80);
  }, { passive: false });
  kutu.addEventListener("touchcancel", birak, { passive: true });
  kutu.addEventListener("touchend", () => {
    const k = birak();
    if (!k || Math.abs(k.dx) < 80) return;
    const [gun, id] = k.el.dataset.kay.split("|"), no = id.startsWith("routine_") ? id : Number(id);
    if (currentListMode === "gorev") { if (k.dx > 0) toggleTaskForDate(gun, no); else gorevYarina(gun, id); }
    else if (k.dx > 0) toggleSharedItem(no); else deleteSharedItem(no);
  }, { passive: true });
}

// Yalnız benim ve ikimizin geciken işleri; eşin işini o kendi taşır.
function getOverdueTasks() {
  const today = todayISO();
  const res = [];
  Object.entries(state.shared.gorev || {}).forEach(([d, arr]) => {
    if (d < today && Array.isArray(arr)) {
      arr.forEach(it => {
        if (!it.deleted && !it.done && benimIs(it)) res.push({ date: d, item: it });
      });
    }
  });
  return res;
}

export function moveOverdueTasksToToday() {
  const overdue = getOverdueTasks();
  if (!overdue.length) return;
  const today = todayISO(), now = Date.now(), hedef = (state.shared.gorev[today] ||= []);
  const yeniler = overdue.map(({ date, item }, i) => {
    const yeni = { ...item, id: now + i + 1, updatedAt: now, ertele: (Number(item.ertele) || 0) + Math.max(1, Math.round((Date.parse(today) - Date.parse(date)) / 86400000)) };
    // Rutinin eski günkü kaydı bugünün rutini sayılmasın.
    delete yeni.routineId;
    Object.assign(item, { deleted: true, updatedAt: now });
    hedef.push(yeni);
    return yeni;
  });
  const sira = () => { if (overdue.some(x => x.item.saat)) sirayiYenile(); };
  sira();
  gunSec("");
  kaydetCiz();
  showToast(overdue.length === 1 ? `"${overdue[0].item.text}" bugüne geçti.` : `${overdue.length} geciken görev bugüne geçti.`, {
    undoLabel: "Geri Al",
    onUndo: () => {
      const n = Date.now();
      overdue.forEach(({ item }) => Object.assign(item, { deleted: false, updatedAt: n }));
      yeniler.forEach(x => Object.assign(x, { deleted: true, updatedAt: n }));
      sira();
      kaydetCiz();
      window.kkCiz?.();
    }
  });
}

export function moveBacklogToToday(id) {
  const item = state.shared.backlog.find(x => x.id === id);
  if (!item) return;
  const now = Date.now(), yeni = { id: now, updatedAt: now, text: item.text, assignee: item.assignee || "İkimiz", done: false };
  (state.shared.gorev[todayISO()] ||= []).push(yeni);
  Object.assign(item, { deleted: true, updatedAt: now });
  kaydetCiz();
  showToast(`"${item.text}" bugünün işlerine geçti.`, { undoLabel: "Geri Al", onUndo: () => { const n = Date.now(); Object.assign(item, { deleted: false, updatedAt: n }); Object.assign(yeni, { deleted: true, updatedAt: n }); kaydetCiz(); } });
}

export function addRoutineTask() {
  const text = (document.getElementById("routineTextInput")?.value || "").trim();
  const freq = document.getElementById("routineFreqSelect")?.value || "daily";
  const weekday = Number(document.getElementById("routineWeekdaySelect")?.value ?? 1);
  const dayOfMonth = Math.max(1, Math.min(31, Number(document.getElementById("routineMonthDayInput")?.value) || 1));
  if (!text) return;
  const now = Date.now(), alan = { updatedAt: now, text, assignee: selectedTaskAssignee, freq, weekday, dayOfMonth }, eski = (state.shared.routines || []).find(x => x.id === duzenlenenRutin);
  if (eski) Object.assign(eski, alan);
  else state.shared.routines.unshift({ id: now, ...alan, active: true });
  showRoutineForm = false;
  duzenlenenRutin = 0;
  kaydetCiz();
  showToast(eski ? "Rutin güncellendi." : `"${text}" rutinlere eklendi.`, { type: "success" });
}
export function rutinDuzenle(id) {
  const r = (state.shared.routines || []).find(x => x.id === id);
  if (!r) return;
  showRoutineForm = true;
  duzenlenenRutin = id;
  selectedTaskAssignee = r.assignee || "İkimiz";
  renderSharedList();
  const yaz = (k, v) => { const e = document.getElementById(k); if (e) e.value = String(v); };
  yaz("routineTextInput", r.text);
  yaz("routineFreqSelect", r.freq || "daily");
  yaz("routineWeekdaySelect", r.weekday ?? 1);
  yaz("routineMonthDayInput", r.dayOfMonth ?? 1);
  onRoutineFreqChange(r.freq);
  document.getElementById("routineTextInput")?.scrollIntoView({ block: "center" });
}

// Dün günü gelip yapılmayan rutin sessizce kaybolmasın: yapıldıysa işaretlenir, yapılmadıysa bugüne alınır.
function dunkuRutinler() {
  const dun = gunEkle(todayISO(), -1), kayit = state.shared.gorev?.[dun] || [];
  return (state.shared.routines || []).filter(r => rutinGunuMu(r, dun) && benimIs(r) && r.id < Date.parse(`${todayISO()}T00:00:00`) && !kayit.some(t => t.routineId === r.id && (!t.deleted || t.tasindi)));
}
export function dunkuRutin(id, yapildi) {
  const r = (state.shared.routines || []).find(x => x.id === id);
  if (!r) return;
  const dun = gunEkle(todayISO(), -1), now = Date.now(), ortak = { updatedAt: now, text: r.text, assignee: r.assignee || "İkimiz" };
  const iz = { id: now, ...ortak, routineId: r.id, done: yapildi, ...(yapildi ? {} : { deleted: true, tasindi: true }) }, is = yapildi ? null : { id: now + 1, ...ortak, done: false };
  (state.shared.gorev[dun] ||= []).push(iz);
  if (is) (state.shared.gorev[todayISO()] ||= []).push(is);
  kaydetCiz();
  showToast(yapildi ? `✓ ${r.text}, dün yapıldı.` : `"${r.text}" bugünün işlerine geçti.`, { undoLabel: "Geri Al", onUndo: () => { const n = Date.now(); Object.assign(iz, { deleted: true, tasindi: false, updatedAt: n }); if (is) Object.assign(is, { deleted: true, updatedAt: n }); kaydetCiz(); } });
}

export function deleteRoutineTask(id) {
  const r = state.shared.routines.find(x => x.id === id);
  if (!r) return;
  const yaz = (deleted) => { Object.assign(r, { deleted, updatedAt: Date.now() }); kaydetCiz(); };
  yaz(true);
  showToast(`"${r.text}" rutini silindi.`, { duration: 4500, undoLabel: "Geri Al", onUndo: () => yaz(false) });
}

export function onRoutineFreqChange(val) {
  document.getElementById("routineWeekdayWrap")?.classList.toggle("hidden", val !== "weekly");
  document.getElementById("routineMonthDayWrap")?.classList.toggle("hidden", val !== "monthly");
}

function renderAssigneePickerHtml() {
  return `
    <div class="muted" style="margin-bottom:6px;">Kimin işi?</div>
    <div class="assignee-picker">
      ${ASSIGNEES.map(a => {
        const activeCls = selectedTaskAssignee === a
          ? (a === "Alperen" ? "active-alperen" : a === "Zeynep" ? "active-zeynep" : "active-ikimiz")
          : "";
        return `<button type="button" class="pick-btn ${activeCls}" onclick="selectTaskAssignee('${a}')">${assigneeIcon(a)} ${a}</button>`;
      }).join("")}
    </div>`;
}


export async function toggleSupermarketMode() {
  supermarketMode = !supermarketMode;
  if (supermarketMode) {
    try {
      if ("wakeLock" in navigator) {
        wakeLockSentinel = await navigator.wakeLock.request("screen");
      }
    } catch {}
    showToast("🛒 Süpermarket Modu açıldı (ekran açık kalacak).", { type: "success" });
  } else {
    try { if (wakeLockSentinel) { await wakeLockSentinel.release(); wakeLockSentinel = null; } } catch {}
  }
  renderSharedList();
}

export function shareShoppingWhatsApp() {
  const date = gunu();
  const arr = ((state.shared.alisveris && state.shared.alisveris[date]) || []).filter(x => !x.deleted && !x.done);
  if (!arr.length) { showToast("Paylaşılacak kalan ürün yok."); return; }
  const lines = arr.map(x => `• ${x.text}`);
  shareViaWhatsApp(`🛒 Alışveriş Listesi (${formatShortDate(date)})\n\n${lines.join("\n")}`);
}

export function renderSharedList() {
  const box = document.getElementById("liste-content");
  if (!box) return;
  kaydirmaKur(box);
  preserveInputsDuring(box, () => renderSharedListInner(box));
}

function renderSharedListInner(box) {
  const date = gunu();

  if (currentListMode === "alisveris") {
    alisverisDevret();
    const arr = ((state.shared.alisveris && state.shared.alisveris[date]) || []).filter(x => !x.deleted);
    // Combine learned frequent items with defaults
    const learned = state.shared.frequent || [], biten = bitmekUzere();
    const mergedFreq = [...learned];
    DEFAULT_FREQUENT_ITEMS.forEach(d => {
      if (!mergedFreq.some(x => temelAd(x.text) === temelAd(d.text))) mergedFreq.push(d);
    });

    const urunSatiri = (it, a) => `
        <div class="list-item" data-kayit="liste-${it.id}" data-kaymaz data-kay="${date}|${it.id}">
          <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;" onclick="toggleSharedItem(${it.id})">
            <button class="check-btn ${it.done ? 'done' : ''}">✓</button>
            <span class="${it.done ? 'strike' : ''}" style="word-break:break-word;">${escapeHtml(it.text)}</span>
          </div>
          <button class="aisle-tag" title="Reyonu değiştir" onclick="event.stopPropagation();cycleItemAisle(${it.id})">${AISLE_ICONS[a] || "📦"}</button>
          <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editSharedItem(${it.id})">✏️</button>
          <button class="btn btn-xs btn-ghost" onclick="deleteSharedItem(${it.id})">✕</button>
        </div>`;
    // Group by aisle
    const groups = {};
    AISLES.forEach(a => { groups[a] = []; });
    arr.filter(x => !x.done).forEach(it => {
      const a = it.aisle || detectAisle(it.text);
      if (!groups[a]) groups[a] = [];
      groups[a].push(it);
    });

    const groupedHtml = AISLES.filter(a => groups[a].length > 0).map(a => `
      <div class="aisle-header">
        <span>${AISLE_ICONS[a] || "📦"} ${a}</span>
        <span class="muted">${groups[a].length}</span>
      </div>
      ${groups[a].map(it => urunSatiri(it, a)).join("")}
    `).join("");

    if (supermarketMode) {
      const doneCnt = arr.filter(x => x.done).length;
      const pct = arr.length ? Math.round((doneCnt / arr.length) * 100) : 0;
      const openItems = arr.filter(x => !x.done);
      const doneItems = arr.filter(x => x.done);
      const openGroups = {};
      AISLES.forEach(a => { openGroups[a] = []; });
      openItems.forEach(it => {
        const a = it.aisle || detectAisle(it.text);
        if (!openGroups[a]) openGroups[a] = [];
        openGroups[a].push(it);
      });
      box.innerHTML = `
        <div class="card" style="border-color:rgba(16,185,129,0.55);background:rgba(16,185,129,0.08);">
          <div class="row" style="margin-bottom:8px;">
            <div>
              <div style="font-weight:800;font-size:16px;">🛒 Süpermarket Modu</div>
              <div class="muted">${doneCnt}/${arr.length} sepette • Ekran açık kalır</div>
            </div>
            <button class="btn btn-xs btn-rose" onclick="toggleSupermarketMode()">✕ Çık</button>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        </div>
        <div class="card">
          ${AISLES.filter(a => openGroups[a].length > 0).map(a => `
            <div class="aisle-header" style="font-size:13px;">
              <span>${AISLE_ICONS[a] || "📦"} ${a}</span>
              <span class="muted">${openGroups[a].length}</span>
            </div>
            ${openGroups[a].map(it => `
              <div class="list-item" style="padding:14px 4px;cursor:pointer;" onclick="toggleSharedItem(${it.id})">
                <div style="display:flex;align-items:center;gap:12px;flex:1;min-width:0;">
                  <button class="check-btn" style="width:28px;height:28px;font-size:15px;">✓</button>
                  <span style="font-size:16px;font-weight:600;word-break:break-word;">${escapeHtml(it.text)}</span>
                </div>
              </div>`).join("")}
          `).join("") || `<div style="text-align:center;padding:18px 0;font-weight:700;color:#6ee7b7;">🎉 Tüm ürünler sepette!</div>`}
        </div>
        ${doneItems.length ? `
        <div class="card" style="opacity:0.7;">
          <div class="row" style="margin-bottom:6px;">
            <span class="muted">Sepettekiler (${doneItems.length})</span>
            <button class="btn btn-xs btn-ghost" onclick="clearCompletedShopping()">🧹 Temizle</button>
          </div>
          ${doneItems.map(it => `
            <div class="list-item" style="padding:10px 4px;cursor:pointer;" onclick="toggleSharedItem(${it.id})">
              <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;">
                <button class="check-btn done">✓</button>
                <span class="strike">${escapeHtml(it.text)}</span>
              </div>
            </div>`).join("")}
        </div>` : ""}`;
      return;
    }

    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:10px;gap:6px;">
          <div style="font-weight:700;">🛒 Alışveriş</div>
          <div style="display:flex;gap:5px;align-items:center;">
            <button class="btn btn-xs btn-green" onclick="toggleSupermarketMode()">🛒 Market</button>
            <label class="btn btn-xs btn-purple" style="cursor:pointer;margin:0;" title="Fiş Tara (Harcama + Liste Temizle)">
              🧾 Fiş
              <input type="file" accept="image/*" capture="environment" style="display:none;" onchange="handleReceiptPhotoImport(event)" />
            </label>
            <button class="btn btn-xs btn-ghost" style="display:inline-flex;align-items:center;justify-content:center;padding:5px 7px;border-color:rgba(37,211,102,0.4);background:rgba(37,211,102,0.14);" title="WhatsApp'ta Paylaş" onclick="shareShoppingWhatsApp()">${WA_ICON_SVG}</button>
          </div>
        </div>
        <div class="row">
          <input id="sharedItemInput" placeholder="Süt, ekmek, 6 yumurta" style="margin:0;" onkeydown="if(event.key==='Enter')addSharedItem()" />
          <button class="btn btn-sm btn-green" onclick="addSharedItem()">Ekle</button>
        </div>
        ${biten.length ? `<div class="muted" style="margin:10px 0 6px;">⏳ Bitmek üzere olabilir</div>
        <div class="chip-row" style="margin-bottom:0;">${biten.map(f => `<div class="chip" onclick="quickAddFrequentItem('${encodeURIComponent(f.text)}','${encodeURIComponent(f.aisle || "")}')">+ ${escapeHtml(f.text)} <span class="muted">${f.gecen} gün oldu</span></div>`).join("")}</div>` : ""}
        <div class="muted" style="margin:10px 0 6px;">⚡ Sık Alınanlar (Tek Dokunuş)</div>
        <div class="chip-row" style="margin-bottom:0;">
          ${mergedFreq.slice(0, 12).map(f => `
            <div class="chip" onclick="quickAddFrequentItem('${encodeURIComponent(f.text)}','${encodeURIComponent(f.aisle || '')}')">+ ${escapeHtml(f.text)}</div>
          `).join("")}
        </div>
      </div>

      <div class="card">
        ${groupedHtml || `<div class="muted">${arr.length ? "🎉 Hepsi alındı." : "Alınacak bir şey yok."}</div>`}
        ${arr.some(x => x.done) ? `
          <div class="row" style="margin:14px 0 2px;">
            <span class="muted">Alınanlar, ${arr.filter(x => x.done).length}</span>
            <button class="btn btn-xs btn-ghost" onclick="clearCompletedShopping()">🧹 Temizle</button>
          </div>
          ${arr.filter(x => x.done).map(it => urunSatiri(it, it.aisle || detectAisle(it.text))).join("")}` : ""}
      </div>`;
  } else if (currentListMode === "gorev") {
    const filters = ["Tümü", "Alperen", "Zeynep", "İkimiz"];
    const activeRoutines = (state.shared.routines || []).filter(r => !r.deleted);
    const overdueList = getOverdueTasks();

    // Build date range according to taskRangeMode ("gun" | "hafta" | "ay")
    const fmtIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const baseD = new Date(date + "T12:00:00");
    let rangeDates = [date];
    let rangeTitle = formatShortDate(date);
    if (taskRangeMode === "hafta") {
      const dow = (baseD.getDay() + 6) % 7; // Monday = 0
      const mon = new Date(baseD);
      mon.setDate(baseD.getDate() - dow);
      rangeDates = [];
      for (let i = 0; i < 7; i++) {
        const cur = new Date(mon);
        cur.setDate(mon.getDate() + i);
        rangeDates.push(fmtIso(cur));
      }
      rangeTitle = `${formatShortDate(rangeDates[0])} – ${formatShortDate(rangeDates[6])}`;
    } else if (taskRangeMode === "ay") {
      const ym = date.slice(0, 7);
      const gorevKeys = Object.keys(state.shared.gorev || {}).filter(k => k.startsWith(ym)).sort();
      if (!gorevKeys.includes(date)) gorevKeys.push(date);
      rangeDates = [...new Set(gorevKeys)].sort().reverse();
      rangeTitle = baseD.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
    }

    const groupedByDate = rangeDates.map(dk => {
      const items = taskRangeMode === "gun"
        ? getTasksForDateWithRoutines(dk)
        : ((state.shared.gorev && state.shared.gorev[dk]) || []).filter(x => !x.deleted);
      return { dateKey: dk, items };
    });
    const allInRange = groupedByDate.flatMap(g => g.items);
    const doneInRange = allInRange.filter(x => x.done).length;

    const renderTaskRow = (it, dk) => {
      const who = it.assignee || "İkimiz";
      const idArg = typeof it.id === "string" ? `'${it.id}'` : it.id;
      const toggleCall = `toggleTaskForDate('${dk}', ${idArg})`;
      return `
        <div class="list-item" data-kayit="liste-${it.id}" data-kaymaz data-kay="${dk}|${it.id}">
          <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;">
            <button type="button" class="check-btn ${it.done ? 'done' : ''}" onclick="${toggleCall}">✓</button>
            <div style="min-width:0;">
              <div class="${it.done ? 'strike' : ''}" style="word-break:break-word;">${!it.isVirtualRoutine && !it.done && dk <= todayISO() ? `<button class="uc-yildiz ${ucMu(it) ? "sec" : ""}" aria-label="Günün üç işi" onclick="ucIs('${dk}', ${it.id})">${ucMu(it) ? "★" : "☆"}</button>` : ""}${it.saat ? `<b>⏰ ${escapeHtml(it.saat)}</b> ` : ""}${escapeHtml(it.text)}</div>
              ${sesHtml(it)}
              ${it.routineId ? `<div class="muted" style="font-size:10px;color:#c4b5fd;">🔁 Tekrarlayan Rutin</div>` : ""}
            </div>
          </div>
          ${!it.isVirtualRoutine && dk === date ? `<button class="assignee-badge ${assigneeClass(who)}" title="Değiştirmek için dokun" onclick="event.stopPropagation();cycleTaskAssignee(${it.id})">${assigneeIcon(who)} ${escapeHtml(who)}</button>` : `<span class="assignee-badge ${assigneeClass(who)}">${assigneeIcon(who)} ${escapeHtml(who)}</span>`}
          ${!it.isVirtualRoutine && dk === date ? `<button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editSharedItem(${it.id})">✏️</button><button class="btn btn-xs btn-ghost" onclick="deleteSharedItem(${it.id})">✕</button>` : ""}
        </div>`;
    };

    const listBodyHtml = taskRangeMode === "gun"
      ? (() => {
          const arr = groupedByDate[0]?.items || [];
          const visible = currentTaskFilter === "Tümü" ? arr : arr.filter(x => (x.assignee || "İkimiz") === currentTaskFilter);
          return `<div class="card">${visible.length ? visible.map(it => renderTaskRow(it, date)).join("") : `<div class="muted">${formatShortDate(date)} için görev yok.</div>`}</div>`;
        })()
      : (() => {
          const nonEmpty = groupedByDate
            .map(g => ({
              dateKey: g.dateKey,
              items: currentTaskFilter === "Tümü" ? g.items : g.items.filter(x => (x.assignee || "İkimiz") === currentTaskFilter)
            }))
            .filter(g => g.items.length > 0);
          if (!nonEmpty.length) return `<div class="card muted">${escapeHtml(rangeTitle)} aralığında kayıtlı görev yok.</div>`;
          return nonEmpty.map(g => `
            <div class="card">
              <div class="row" style="margin-bottom:6px;">
                <div style="font-weight:700;font-size:13px;">📅 ${formatShortDate(g.dateKey)} ${g.dateKey === todayISO() ? '<span class="badge green" style="font-size:10px;">Bugün</span>' : ""}</div>
                <span class="muted" style="font-size:11px;">${g.items.filter(x => x.done).length}/${g.items.length} ✓</span>
              </div>
              ${g.items.map(it => renderTaskRow(it, g.dateKey)).join("")}
            </div>`).join("");
        })();

    const smartHomeTasks = smartHomeTasksProvider() || [];
    box.innerHTML = `
      ${smartHomeTasks.length ? `
      <div class="card" style="border-color:rgba(16,185,129,0.42);background:rgba(16,185,129,0.07);">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;font-size:13px;">🔌 Akıllı Ev Bakım Görevleri (${smartHomeTasks.length})</div>
          <button class="btn btn-xs btn-ghost" onclick="openApp('akilliev')">Cihazlara Git →</button>
        </div>
        ${smartHomeTasks.map(a => `
          <div class="list-item" style="padding:8px 0;">
            <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;">
              <button type="button" class="check-btn" title="Tamamlandı işaretle" onclick="completeSmartHomeTask('${escapeHtml(a.actionTaskKey || "")}','${escapeHtml(a.deviceKey || "")}','${escapeHtml(a.title || "")}')">✓</button>
              <div style="min-width:0;">
                <div style="font-size:13px;font-weight:600;">${a.icon || "🔌"} ${escapeHtml(a.title || "")}</div>
                <div class="muted" style="font-size:11px;color:${a.urgent ? "#fda4af" : "#fcd34d"};">Otomatik cihaz uyarısı • Tıklayınca loglanır</div>
              </div>
            </div>
            <span class="badge ${a.urgent ? "rose" : "amber"}">${escapeHtml(a.badge || "Bakım")}</span>
          </div>`).join("")}
      </div>` : ""}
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
        <div class="row" style="margin-bottom:8px;gap:6px;flex-wrap:wrap;">
          <div style="font-weight:700;">✅ Görevler ${allInRange.length ? `<span class="muted" style="font-weight:500;font-size:12px;">(${doneInRange}/${allInRange.length})</span>` : ""}</div>
          <div style="display:flex;align-items:center;gap:4px;">
            <button class="btn btn-xs btn-ghost" onclick="shiftTaskPeriod(-1)" title="Önceki">◀</button>
            <input type="date" value="${date}" style="width:auto;margin:0;padding:5px 7px;font-size:12px;" onchange="setListDate(this.value)" />
            <button class="btn btn-xs btn-ghost" onclick="shiftTaskPeriod(1)" title="Sonraki">▶</button>
          </div>
        </div>
        <div class="chip-row" style="margin-bottom:8px;">
          <div class="chip ${taskRangeMode === 'gun' ? 'active' : ''}" onclick="setTaskRangeMode('gun')">📅 Gün</div>
          <div class="chip ${taskRangeMode === 'hafta' ? 'active' : ''}" onclick="setTaskRangeMode('hafta')">📆 Hafta</div>
          <div class="chip ${taskRangeMode === 'ay' ? 'active' : ''}" onclick="setTaskRangeMode('ay')">🗓️ Ay</div>
          ${taskRangeMode !== 'gun' ? `<span class="muted" style="font-size:11.5px;align-self:center;margin-left:auto;text-transform:capitalize;">${escapeHtml(rangeTitle)}</span>` : ""}
        </div>
        ${renderAssigneePickerHtml()}
        <div class="row">
          <input id="sharedItemInput" placeholder="Örn. yarın 18:30 kargoyu ver" style="margin:0;" onkeydown="if(event.key==='Enter')addSharedItem()" />
          <button class="btn btn-sm btn-ghost" aria-label="Sesli not ekle" onclick="sesBasla()">🎙️</button>
          <button class="btn btn-sm btn-green" onclick="addSharedItem()">Ekle</button>
        </div>
        ${sesKutusu()}
      </div>

      <div class="chip-row">
        ${filters.map(f => {
          const cnt = f === "Tümü" ? allInRange.length : allInRange.filter(x => (x.assignee || "İkimiz") === f).length;
          return `<div class="chip ${currentTaskFilter === f ? 'active' : ''}" onclick="setTaskFilter('${f}')">${f} (${cnt})</div>`;
        }).join("")}
      </div>

      ${taskRangeMode === "gun" && date === todayISO() ? ucHtml() : ""}
      ${listBodyHtml}
      ${taskRangeMode === "gun" ? `<div class="muted" style="margin:-4px 4px 14px;font-size:12px;">Sağa kaydır biter, sola kaydır yarına geçer.</div>` : ""}
      ${tombalaKarti()}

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
            <button class="btn btn-sm btn-green" style="width:100%;" onclick="addRoutineTask()">${duzenlenenRutin ? "Değişikliği Kaydet" : "Rutini Kaydet"} (${selectedTaskAssignee})</button>
          </div>` : ""}
        ${dunkuRutinler().map(r => `<div class="list-item"><div><div style="font-size:13px;font-weight:600;">${escapeHtml(r.text)}</div><div class="muted" style="color:#fcd34d;">Dün işaretlenmedi</div></div><div style="display:flex;gap:4px;flex-shrink:0;"><button class="btn btn-xs btn-green" onclick="dunkuRutin(${r.id}, true)">Yapıldı</button>${r.freq === "daily" ? "" : `<button class="btn btn-xs btn-amber" onclick="dunkuRutin(${r.id}, false)">Bugüne al</button>`}</div></div>`).join("")}
        ${activeRoutines.map(r => {
          const freqTxt = r.freq === "daily" ? "Her gün" : r.freq === "weekly" ? `Her ${WEEKDAYS_TR[r.weekday ?? 1]}` : `Her ayın ${r.dayOfMonth ?? 1}. günü${(r.dayOfMonth ?? 1) > 28 ? " (kısa ayda son gün)" : ""}`;
          return `
            <div class="list-item">
              <div>
                <div style="font-size:13px;font-weight:600;">${escapeHtml(r.text)}</div>
                <div class="muted">${freqTxt} • ${assigneeIcon(r.assignee)} ${escapeHtml(r.assignee || "İkimiz")}</div>
              </div>
              <div style="display:flex;gap:4px;flex-shrink:0;"><button class="btn btn-xs btn-ghost" title="Düzenle" aria-label="Rutini düzenle" onclick="rutinDuzenle(${r.id})">✏️</button><button class="btn btn-xs btn-ghost" title="Sil" aria-label="Rutini sil" onclick="deleteRoutineTask(${r.id})">✕</button></div>
            </div>`;
        }).join("") || (!showRoutineForm ? `<div class="muted">Henüz tekrarlayan rutin eklenmedi.</div>` : "")}
      </div>`;
  } else if (currentListMode === "kisisel" && ozelKapali()) {
    box.innerHTML = ozelKilitHtml("Bana Özel");
  } else if (currentListMode === "kisisel") {
    const notes = state.personalNotes || [];
    const tasks = state.personalTasks || [];
    const openTasksCnt = tasks.filter(t => !t.done).length;
    const subTabsHtml = `
      <div class="card" style="padding:10px 12px;margin-bottom:10px;border-color:rgba(139,92,246,0.35);background:rgba(139,92,246,0.07);">
        <div class="row" style="margin-bottom:8px;">
          <span style="font-size:12px;font-weight:700;color:#c4b5fd;">🔒 Sadece Bana Özel</span>
          <span class="muted" style="font-size:11px;">Ortak listeye düşmez</span>
        </div>
        <div class="grid-2" style="gap:6px;margin-bottom:8px;">
          <button class="btn btn-sm ${kisiselSubTab === "notlar" ? "btn-purple" : "btn-ghost"}" onclick="setKisiselSubTab('notlar')">🗒️ Notlar (${notes.length})</button>
          <button class="btn btn-sm ${kisiselSubTab === "gorevler" ? "btn-green" : "btn-ghost"}" onclick="setKisiselSubTab('gorevler')">✅ Görevler (${openTasksCnt})</button>
        </div>
        <div>
          <button class="btn btn-xs btn-cyan" style="width:100%;" ${kisiselAiBusy ? "disabled" : ""} onclick="generatePersonalAiPlan()">✨ Günü Planla</button>
        </div>
      </div>
      ${kisiselAiText ? `
        <div class="card" style="border-color:rgba(34,211,238,0.4);background:rgba(34,211,238,0.07);margin-bottom:10px;">
          <div class="row" style="margin-bottom:6px;">
            <div style="font-weight:700;font-size:13px;color:#67e8f9;">${escapeHtml(kisiselAiTitle || "AI Asistan")}</div>
            <div style="display:flex;gap:4px;">
              <button class="btn btn-xs btn-cyan" onclick="copyPersonalAiBox()">📋 Kopyala</button>
              <button class="btn btn-xs btn-ghost" onclick="clearPersonalAiBox()">✕</button>
            </div>
          </div>
          <div style="font-size:12.5px;line-height:1.5;white-space:pre-wrap;color:var(--text);">${escapeHtml(kisiselAiText)}</div>
        </div>` : ""}`;

    if (kisiselSubTab === "notlar") {
      const visibleNotes = kisiselNoteTagFilter === "Tümü" ? notes : notes.filter(n => n.tag === kisiselNoteTagFilter);
      const filterChips = [{ id: "Tümü", icon: "📋", label: "Tümü" }, ...PERSONAL_NOTE_TAGS];
      box.innerHTML = subTabsHtml + `
        <div class="card">
          <div class="row" style="margin-bottom:8px;">
            <div style="font-weight:700;">🗒️ Hızlı Not & Fikir Ekle</div>
            <button class="btn btn-xs btn-cyan" onclick="copyPersonalNotes()">📋 Kopyala (${visibleNotes.length})</button>
          </div>
          <div class="chip-row" style="margin-bottom:8px;">
            ${PERSONAL_NOTE_TAGS.map(t => `
              <div class="chip ${kisiselSelectedNoteTag === t.id ? "active" : ""}" onclick="selectKisiselNoteTag('${t.id}')">${t.icon} ${t.label}</div>
            `).join("")}
          </div>
          <div class="row">
            <input id="personalNoteInput" placeholder="İş notu, app fikri veya aklına gelen..." style="margin:0;" onkeydown="if(event.key==='Enter')addPersonalNote()" />
            <button class="btn btn-sm btn-purple" onclick="addPersonalNote()">Ekle</button>
          </div>
        </div>

        <div class="chip-row">
          ${filterChips.map(f => {
            const cnt = f.id === "Tümü" ? notes.length : notes.filter(n => n.tag === f.id).length;
            return `<div class="chip ${kisiselNoteTagFilter === f.id ? "active" : ""}" onclick="setKisiselNoteFilter('${f.id}')">${f.icon} ${f.label} (${cnt})</div>`;
          }).join("")}
        </div>

        <div class="card">
          ${visibleNotes.length ? visibleNotes.map(n => `
            <div class="list-item" data-kayit="not-${n.id}">
              <div style="flex:1;min-width:0;">
                <div style="font-size:14px;font-weight:500;word-break:break-word;">${escapeHtml(n.text)}</div>
                <div style="display:flex;align-items:center;gap:6px;margin-top:4px;">
                  <button class="badge" style="font-size:10px;padding:2px 7px;cursor:pointer;" title="Etiketi değiştir" onclick="cyclePersonalNoteTag(${n.id})">${noteTagIcon(n.tag)} ${escapeHtml(n.tag || "Kişisel")}</button>
                  <span class="muted" style="font-size:11px;">${formatShortDate(n.date || todayISO())}</span>
                </div>
              </div>
              <button class="btn btn-xs btn-ghost" title="Göreve çevir" onclick="noteToTask(${n.id})">✅</button>
              <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editPersonalNote(${n.id})">✏️</button>
              <button class="btn btn-xs btn-ghost" onclick="deletePersonalNote(${n.id})">✕</button>
            </div>`).join("") : `<div class="muted">Bu kategoride henüz not yok. Aklına gelen app fikirlerini buraya yazıp tek dokunuşla "📋 Kopyala" diyebilirsin.</div>`}
        </div>`;
    } else {
      const doneCnt = tasks.filter(t => t.done).length;
      const ordered = [...tasks.filter(t => !t.done), ...tasks.filter(t => t.done)];
      box.innerHTML = subTabsHtml + `
        <div class="card">
          <div style="font-weight:700;margin-bottom:8px;">✅ Kişisel Görev Ekle</div>
          <div class="chip-row" style="margin-bottom:8px;">
            ${PERSONAL_TASK_TAGS.map(t => `
              <div class="chip ${kisiselSelectedTaskTag === t.id ? "active" : ""}" onclick="selectKisiselTaskTag('${t.id}')">${t.icon} ${t.label}</div>
            `).join("")}
          </div>
          <div class="row">
            <input id="personalTaskInput" placeholder="İş veya kişisel görev yaz..." style="margin:0;" onkeydown="if(event.key==='Enter')addPersonalTask()" />
            <button class="btn btn-sm btn-green" onclick="addPersonalTask()">Ekle</button>
          </div>
        </div>

        <div class="card">
          ${doneCnt ? `
            <div class="row" style="margin-bottom:8px;">
              <span class="muted">${doneCnt}/${tasks.length} tamamlandı</span>
              <button class="btn btn-xs btn-ghost" onclick="clearCompletedPersonalTasks()">🧹 Tamamlananları Temizle</button>
            </div>` : ""}
          ${ordered.length ? ordered.map(t => `
            <div class="list-item" data-kayit="kgorev-${t.id}">
              <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;cursor:pointer;" onclick="togglePersonalTask(${t.id})">
                <button class="check-btn ${t.done ? "done" : ""}">✓</button>
                <div style="min-width:0;">
                  <div class="${t.done ? "strike" : ""}" style="word-break:break-word;">${escapeHtml(t.text)}</div>
                  <div class="muted" style="font-size:10px;">${t.tag === "İş" ? "💼 İş" : "🧠 Kişisel"} • ${formatShortDate(t.date || todayISO())}</div>
                </div>
              </div>
              <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editPersonalTask(${t.id})">✏️</button>
              <button class="btn btn-xs btn-ghost" onclick="deletePersonalTask(${t.id})">✕</button>
            </div>`).join("") : `<div class="muted">Henüz kişisel görev eklenmedi.</div>`}
        </div>`;
    }
  } else {
    // BACKLOG (Tarihsiz)
    const items = (state.shared.backlog || []).filter(x => !x.deleted);
    box.innerHTML = `
      <div class="card">
        <div style="font-weight:700;margin-bottom:4px;">📌 Bir ara yapılacaklar</div>
        <div class="muted" style="margin-bottom:10px;">Belirli bir günü olmayan fikirler, ev işleri veya yapılacaklar. İstediğin zaman "Bugüne Taşı" diyebilirsin.</div>
        ${renderAssigneePickerHtml()}
        <div class="row">
          <input id="sharedItemInput" placeholder="Bir ara yapılacak iş..." style="margin:0;" onkeydown="if(event.key==='Enter')addSharedItem()" />
          <button class="btn btn-sm btn-green" onclick="addSharedItem()">Ekle</button>
        </div>
      </div>

      <div class="card">
        ${items.length ? items.map(it => {
          const who = it.assignee || "İkimiz";
          return `
            <div class="list-item" data-kayit="liste-${it.id}">
              <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;" onclick="toggleSharedItem(${it.id})">
                <button class="check-btn ${it.done ? 'done' : ''}">✓</button>
                <span class="${it.done ? 'strike' : ''}" style="word-break:break-word;">${escapeHtml(it.text)}</span>
              </div>
              <button class="assignee-badge ${assigneeClass(who)}" onclick="event.stopPropagation();cycleTaskAssignee(${it.id})">${assigneeIcon(who)} ${escapeHtml(who)}</button>
              ${!it.done ? `<button class="btn btn-xs btn-ghost" title="Bugüne Taşı" onclick="moveBacklogToToday(${it.id})">📅</button>` : ""}
              <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editSharedItem(${it.id})">✏️</button>
              <button class="btn btn-xs btn-ghost" onclick="deleteSharedItem(${it.id})">✕</button>
            </div>`;
        }).join("") : `<div class="muted">Burada bekleyen iş yok.</div>`}
      </div>`;
  }
}

// Ekran açıkken gün dönerse liste yeni güne geçer.
let cizilenGun = todayISO();
setInterval(() => { if (cizilenGun !== todayISO()) { cizilenGun = todayISO(); renderSharedList(); renderHomePendingTasks(); } }, 30000);
