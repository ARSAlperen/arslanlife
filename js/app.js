import { APP_VERSION, state, saveLocal, replaceState, todayISO, profileDisplayName } from "./state.js";
import { initFirebase, setSyncCallback, pushPersonalToCloud, pushSharedToCloud } from "./firebase.js";
import {
  isWebAuthnSupported, setupSecurityLock, disableSecurityLock,
  triggerFaceIdUnlock, lockKeyPress, showLockScreen, initSecurityListeners
} from "./security.js";
import {
  setSporHomeCallback, getWeeklyStats, getNextRecommendedStrength,
  setSporTab, startWorkoutSession, quickLogActivity, updateActiveSet,
  toggleActiveSetDone, addSetToExercise, removeSetFromExercise, openAltModal,
  closeAltModal, selectAltEncoded, applyCustomAlt, addExtraExercise, finishWorkoutSession,
  cancelWorkoutSession, deleteHistoryItem, startTimer, stopTimer, addWeight, renderSpor
} from "./spor.js";
import {
  setFilmTab, searchTMDB, addFilmManualEncoded, saveFilm, updateFilmRate,
  toggleFilmStatus, removeFilm, getRecommendations, renderFilm
} from "./film.js";
import { setPlaceFilterEncoded, addPlace, removePlace, renderPlaces } from "./mekan.js";
import {
  getPendingTasks, renderHomePendingTasks, completeTaskFromHome,
  setListMode, setTaskFilter, selectTaskAssignee, addSharedItem,
  cycleTaskAssignee, toggleSharedItem, deleteSharedItem, renderSharedList
} from "./liste.js";

let currentView = "home";
let navHistory = [];

function updateHome() {
  const now = new Date();
  const ws = getWeeklyStats();
  const next = getNextRecommendedStrength();
  document.getElementById("todayDateBadge").textContent = now.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });
  document.getElementById("roomBadge").textContent = `${profileDisplayName()} • Oda: ${state.config.room || "ARSLAN"}`;
  if (state.spor.activeSession) {
    document.getElementById("homeNextTitle").textContent = `Devam Eden: ${state.spor.activeSession.title}`;
  } else {
    document.getElementById("homeNextTitle").textContent = `Sıradaki Ağırlık: Üst Vücut ${next}`;
  }
  document.getElementById("homeQuotaSummary").textContent = `Bu hafta: ${ws.doneTotal}/${ws.goalTotal} hedef tamamlandı`;
  const pct = Math.min(100, Math.round((ws.doneTotal / (ws.goalTotal || 1)) * 100));
  document.getElementById("homeProgressBar").style.width = pct + "%";
  renderHomePendingTasks();
}

function showView(name) {
  currentView = name;
  ["home","spor","film","mekan","liste"].forEach(v => document.getElementById("view-" + v).classList.add("hidden"));
  document.getElementById("view-" + name).classList.remove("hidden");
  const isHome = name === "home";
  document.getElementById("backBtn").classList.toggle("hidden", isHome);
  document.getElementById("brandHeader").classList.toggle("hidden", !isHome);
  if (isHome) updateHome();
}

function goHome() {
  navHistory = [];
  showView("home");
}

function openApp(name) {
  if (currentView !== name) navHistory.push(currentView);
  showView(name);
  if (name === "spor") setSporTab(state.spor.activeSession ? "aktif" : "ozet");
  if (name === "film") renderFilm();
  if (name === "mekan") renderPlaces();
  if (name === "liste") {
    if (!document.getElementById("listDate").value) document.getElementById("listDate").value = todayISO();
    renderSharedList();
  }
}

function openTasksFromHome() {
  const pending = getPendingTasks();
  const targetDate = pending.length ? pending[0].date : todayISO();
  openApp("liste");
  document.getElementById("listDate").value = targetDate;
  setListMode("gorev");
}

function goBack() {
  const altM = document.getElementById("altModal");
  if (altM && !altM.classList.contains("hidden")) { closeAltModal(); return; }
  const setM = document.getElementById("settingsModal");
  if (setM && !setM.classList.contains("hidden")) { closeSettings(); return; }
  if (currentView === "home") return;
  const prev = navHistory.pop() || "home";
  showView(prev);
  if (prev === "spor") renderSpor();
  if (prev === "film") renderFilm();
  if (prev === "mekan") renderPlaces();
  if (prev === "liste") renderSharedList();
}

function renderSecurityStatusInSettings() {
  const badge = document.getElementById("secStatusBadge");
  const setupBox = document.getElementById("secSetupBox");
  const activeBox = document.getElementById("secActiveBox");
  const faceCheck = document.getElementById("cfgFaceIdCheck");
  const faceNote = document.getElementById("faceIdSupportNote");
  if (!badge) return;

  if (state.security.lockEnabled && state.security.pinHash) {
    badge.textContent = state.security.faceIdEnabled ? "Face ID + PIN Aktif" : "PIN Kilidi Aktif";
    badge.className = "badge green";
    setupBox.classList.add("hidden");
    activeBox.classList.remove("hidden");
  } else {
    badge.textContent = "Kilit Kapalı";
    badge.className = "badge";
    setupBox.classList.remove("hidden");
    activeBox.classList.add("hidden");
  }
  const supported = isWebAuthnSupported();
  if (faceCheck) {
    faceCheck.disabled = !supported;
    faceCheck.checked = supported;
  }
  if (faceNote) {
    faceNote.textContent = supported
      ? "iPhone'da gerçek Face ID penceresini açar. PIN yedek kilit olarak kullanılır."
      : "Bu cihazda/tarayıcıda Face ID algılanmadı; sadece 4 haneli PIN kullanılabilir.";
  }
}

function selectProfile(p) {
  state.config.profile = p;
  document.getElementById("prof-alperen").className = "pick-btn" + (p === "alperen" ? " active-alperen" : "");
  document.getElementById("prof-zeynep").className = "pick-btn" + (p === "zeynep" ? " active-zeynep" : "");
}

function openSettings() {
  document.getElementById("appVersionBadge").textContent = APP_VERSION;
  selectProfile(state.config.profile || "alperen");
  document.getElementById("cfgRoom").value = state.config.room || "ARSLAN";
  document.getElementById("cfgFirebase").value = state.config.firebaseRaw || "";
  document.getElementById("cfgTmdb").value = state.config.tmdbKey || "";
  document.getElementById("cfgGemini").value = state.config.geminiKey || "";
  document.getElementById("cfgPinInput").value = "";
  renderSecurityStatusInSettings();
  document.getElementById("settingsModal").classList.remove("hidden");
}

function closeSettings() {
  document.getElementById("settingsModal").classList.add("hidden");
}

async function saveSettings() {
  const prevProfile = state.config.profile;
  state.config.room = document.getElementById("cfgRoom").value.trim() || "ARSLAN";
  state.config.firebaseRaw = document.getElementById("cfgFirebase").value.trim();
  state.config.tmdbKey = document.getElementById("cfgTmdb").value.trim();
  state.config.geminiKey = document.getElementById("cfgGemini").value.trim();
  saveLocal();
  closeSettings();
  updateHome();
  await initFirebase();
  if (prevProfile !== state.config.profile) {
    renderSpor();
    renderFilm();
  }
}

async function activateLockFromSettings() {
  const pin = document.getElementById("cfgPinInput").value.trim();
  const wantFace = document.getElementById("cfgFaceIdCheck").checked;
  const ok = await setupSecurityLock(pin, wantFace);
  if (ok) {
    document.getElementById("cfgPinInput").value = "";
    renderSecurityStatusInSettings();
  }
}

function deactivateLockFromSettings() {
  if (!confirm("Face ID / PIN kilidini kaldırmak istiyor musun?")) return;
  disableSecurityLock();
  renderSecurityStatusInSettings();
}

function testLockNow() {
  closeSettings();
  showLockScreen(true);
}

async function syncAllNow() {
  await pushSharedToCloud();
  await pushPersonalToCloud();
  alert("Kişisel (Spor, Film) ve Ortak veriler Firebase bulutuna yedeklendi!");
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `arslanlife-yedek-${todayISO()}.json`;
  a.click();
}

function importBackup(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      replaceState(parsed);
      alert("Yedek yüklendi!");
      location.reload();
    } catch {
      alert("Geçersiz yedek dosyası.");
    }
  };
  reader.readAsText(file);
}

async function forceAppUpdate() {
  saveLocal();
  const ind = document.getElementById("pullRefreshIndicator");
  if (ind) {
    ind.textContent = "↻ Güncelleniyor...";
    ind.classList.add("ready");
    ind.style.transition = "transform 0.2s ease, opacity 0.2s ease";
    ind.style.transform = "translate(-50%, calc(var(--safe-top) + 14px))";
    ind.style.opacity = "1";
  }
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map(k => caches.delete(k)));
    }
  } catch {}
  const cleanUrl = window.location.origin + window.location.pathname + "?v=" + Date.now();
  window.location.replace(cleanUrl);
}

function initGestures() {
  const pullInd = document.getElementById("pullRefreshIndicator");
  let pulling = false, pStartY = 0, pStartX = 0, pullDist = 0;

  function isOverlayOpen() {
    return !document.getElementById("settingsModal").classList.contains("hidden") ||
           !document.getElementById("altModal").classList.contains("hidden") ||
           !document.getElementById("lockScreen").classList.contains("hidden");
  }

  function resetPull() {
    pullInd.style.transition = "transform 0.22s ease, opacity 0.22s ease";
    pullInd.style.transform = "translate(-50%, -64px)";
    pullInd.style.opacity = "0";
    pullInd.classList.remove("ready");
    pullInd.textContent = "↓ Güncellemek için çek";
  }

  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1 || isOverlayOpen()) return;
    const t = e.touches[0];
    if (window.scrollY <= 0 && t.clientX > 36) {
      pulling = true;
      pStartY = t.clientY;
      pStartX = t.clientX;
      pullDist = 0;
      pullInd.style.transition = "none";
    }
  }, { passive: true });

  document.addEventListener("touchmove", (e) => {
    if (!pulling || e.touches.length !== 1) return;
    if (window.scrollY > 0) { pulling = false; resetPull(); return; }
    const t = e.touches[0];
    const dy = t.clientY - pStartY;
    const dx = Math.abs(t.clientX - pStartX);
    if (dy <= 0 || dx > dy * 0.8) {
      if (dy <= 0) { pullDist = 0; resetPull(); }
      return;
    }
    pullDist = dy;
    const clamped = Math.min(dy, 130);
    pullInd.style.transform = `translate(-50%, ${-64 + clamped * 0.85}px)`;
    pullInd.style.opacity = String(Math.min(1, clamped / 65));
    if (dy >= 85) {
      pullInd.classList.add("ready");
      pullInd.textContent = "↻ Bırakınca güncellenecek";
    } else {
      pullInd.classList.remove("ready");
      pullInd.textContent = "↓ Güncellemek için çek";
    }
  }, { passive: true });

  document.addEventListener("touchend", () => {
    if (!pulling) return;
    const go = pullDist >= 85;
    pulling = false; pullDist = 0;
    if (go) forceAppUpdate(); else resetPull();
  }, { passive: true });

  document.addEventListener("touchcancel", () => {
    pulling = false; pullDist = 0; resetPull();
  }, { passive: true });

  const swipeInd = document.getElementById("swipeBackIndicator");
  let tracking = false, horiz = false, sX = 0, sY = 0, lX = 0, sTime = 0;

  function canGoBack() {
    if (!document.getElementById("lockScreen").classList.contains("hidden")) return false;
    const altOpen = !document.getElementById("altModal").classList.contains("hidden");
    const setOpen = !document.getElementById("settingsModal").classList.contains("hidden");
    return altOpen || setOpen || currentView !== "home";
  }

  function resetSwipe() {
    swipeInd.style.transition = "transform 0.2s ease, opacity 0.2s ease";
    swipeInd.style.transform = "translate(-56px, -50%)";
    swipeInd.style.opacity = "0";
    swipeInd.classList.remove("ready");
  }

  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1 || !canGoBack()) return;
    const t = e.touches[0];
    if (t.clientX <= 36) {
      tracking = true; horiz = false;
      sX = t.clientX; sY = t.clientY; lX = t.clientX; sTime = Date.now();
      swipeInd.style.transition = "none";
    }
  }, { passive: true });

  document.addEventListener("touchmove", (e) => {
    if (!tracking || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - sX;
    const dy = Math.abs(t.clientY - sY);
    lX = t.clientX;
    if (!horiz) {
      if (dy > 18 && dy > dx) { tracking = false; resetSwipe(); return; }
      if (dx > 12 && dx > dy * 1.3) horiz = true;
    }
    if (horiz && dx > 0) {
      const clamped = Math.min(dx, 130);
      swipeInd.style.transform = `translate(${-56 + clamped * 0.62}px, -50%)`;
      swipeInd.style.opacity = String(Math.min(1, clamped / 70));
      swipeInd.classList.toggle("ready", dx >= 75);
    }
  }, { passive: true });

  document.addEventListener("touchend", () => {
    if (!tracking) return;
    const dx = lX - sX;
    const vel = dx / Math.max(1, Date.now() - sTime);
    const ok = horiz && (dx >= 75 || (dx >= 45 && vel > 0.35));
    tracking = false; horiz = false;
    resetSwipe();
    if (ok) goBack();
  }, { passive: true });

  document.addEventListener("touchcancel", () => {
    tracking = false; horiz = false; resetSwipe();
  }, { passive: true });
}

Object.assign(window, {
  goHome, goBack, openApp, openTasksFromHome,
  openSettings, closeSettings, saveSettings, selectProfile,
  activateLockFromSettings, deactivateLockFromSettings, testLockNow,
  syncAllNow, exportBackup, importBackup, forceAppUpdate,
  triggerFaceIdUnlock, lockKeyPress,
  setSporTab, startWorkoutSession, quickLogActivity, updateActiveSet,
  toggleActiveSetDone, addSetToExercise, removeSetFromExercise,
  openAltModal, closeAltModal, selectAltEncoded, applyCustomAlt,
  addExtraExercise, finishWorkoutSession, cancelWorkoutSession,
  deleteHistoryItem, startTimer, stopTimer, addWeight,
  setFilmTab, searchTMDB, addFilmManualEncoded, saveFilm, updateFilmRate,
  toggleFilmStatus, removeFilm, getRecommendations,
  setPlaceFilterEncoded, addPlace, removePlace,
  completeTaskFromHome, setListMode, setTaskFilter, selectTaskAssignee,
  addSharedItem, cycleTaskAssignee, toggleSharedItem, deleteSharedItem, renderSharedList
});

setSporHomeCallback(updateHome);
setSyncCallback((scope) => {
  if (scope === "shared") {
    renderPlaces();
    renderSharedList();
    renderHomePendingTasks();
  } else if (scope === "personal") {
    updateHome();
    if (currentView === "spor") renderSpor();
    if (currentView === "film") renderFilm();
  }
});

initGestures();
initSecurityListeners();
updateHome();
initFirebase();
