import {
  APP_VERSION, state, replaceState, saveLocal, profileDisplayName, todayISO, escapeHtml
} from "./state.js?v=3.4";
import {
  registerFirebaseCallbacks, initFirebase, pushSharedToCloud, pushPersonalToCloud, diagnoseCloudConnection
} from "./firebase.js?v=3.4";
import {
  isWebAuthnSupported, setupSecurityLock, disableSecurityLock,
  showLockScreen, triggerFaceIdUnlock, lockKeyPress, initSecurityListeners
} from "./security.js?v=3.4";
import {
  registerSporHooks, getWeeklyStats, getNextRecommendedStrength, getDayNutrition,
  setNutritionDateToday, renderSpor, setSporTab, startWorkoutSession, quickLogActivity,
  updateActiveSet, toggleActiveSetDone, addSetToExercise, removeSetFromExercise,
  openAltModal, closeAltModal, selectAltEncoded, applyCustomAlt, addExtraExercise,
  finishWorkoutSession, cancelWorkoutSession, deleteHistoryItem, startTimer, stopTimer,
  toggleTimerMute, addWeight, openAppleMusic, openTargetsModal, closeTargetsModal,
  saveTargetsModal, addWater, quickAddProteinShake, handleMealPhotoSelect, clearMealPhoto,
  analyzeAndAddMeal, addManualMeal, deleteMeal, saveMealAsFavorite, addFavoriteMeal,
  removeFavoriteMeal, changeNutritionDate, toggleManualMealBox, addMeasurement,
  deleteMeasurement, selectAnalyticsExercise
} from "./spor.js?v=3.4";
import {
  getCurrentFilmTab, renderFilm, setFilmTab, setFilmRecMode, setFilmRecMood,
  setFilmListFilter, searchTMDB, addFilmManualEncoded, saveFilm, updateFilmRate,
  toggleFilmStatus, removeFilm, getRecommendations, refreshFilmMeta, stepTvProgress
} from "./film.js?v=3.4";
import {
  renderPlaces, setMekanTab, setPlaceStatusFilter, setPlaceFilterEncoded,
  fillPlaceFormWithGPS, addPlace, togglePlaceStatus, removePlace,
  locateNearMeOnMap, showOnMap, setDiscoverRadius, setDiscoverCategory,
  setDiscoverMode, setDiscoverCenterGPS, setDiscoverCenterManual,
  runDiscoverSearch, addDiscoveredToWishlist
} from "./mekan.js?v=3.4";
import {
  getPendingTasks, renderHomePendingTasks, completeTaskFromHome,
  renderSharedList, setListDate, setListMode, setTaskFilter, selectTaskAssignee,
  toggleRoutineForm, quickAddFrequentItem, addSharedItem, cycleItemAisle,
  cycleTaskAssignee, toggleSharedItem, deleteSharedItem, moveBacklogToToday,
  addRoutineTask, deleteRoutineTask, onRoutineFreqChange
} from "./liste.js?v=3.4";
import {
  renderMuzik, setMuzikTab, setMusicMood, setMusicStyle, setMusicLang,
  generateMusicRecommendations, toggleFavoriteTrack
} from "./muzik.js?v=3.4";
import {
  renderSeyahat, setSeyahatTab, selectTrip, toggleNewTripForm, createTrip, deleteTrip,
  addTripBooking, deleteTripBooking, addItineraryItem, toggleItineraryItem, deleteItineraryItem,
  setPackingOwner, addPackingItem, applyPackingTemplate, togglePackingItem, deletePackingItem,
  fetchLiveRates, updateFxCalc, swapFxCurrencies
} from "./seyahat.js?v=3.4";
import {
  renderEv, setEvTab, addBill, toggleBillPaid, deleteBill,
  addVehicleItem, deleteVehicleItem, getUpcomingEvAlerts
} from "./ev.js?v=3.4";
import {
  renderEtkinlik, setEventFilter, addEvent, deleteEvent, exportEventToICS, getUpcomingEventAlerts
} from "./etkinlik.js?v=3.4";
import {
  registerKomutaHook, runAiCommand, removePendingCommand, clearPendingCommands,
  confirmAiCommands, checkSundaySummaryBanner, openWeeklySummaryModal,
  closeWeeklySummaryModal, generateWeeklySummary
} from "./komuta.js?v=3.4";

let currentView = "home";
let navHistory = [];

function renderHomeAlerts() {
  const card = document.getElementById("homeAlertsCard");
  const list = document.getElementById("homeAlertsList");
  if (!card || !list) return;
  const alerts = [...getUpcomingEvAlerts(), ...getUpcomingEventAlerts()];
  if (!alerts.length) { card.classList.add("hidden"); return; }
  card.classList.remove("hidden");
  list.innerHTML = alerts.slice(0, 4).map(a => `
    <div class="home-task-row" style="cursor:pointer;" onclick="openApp('${a.kind}')">
      <div style="font-size:13px;font-weight:600;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
        ${a.icon} ${escapeHtml(a.title)}
      </div>
      <span class="badge ${a.urgent ? 'rose' : 'cyan'}">${escapeHtml(a.badge)}</span>
    </div>`).join("");
}

function updateHome() {
  const now = new Date();
  const ws = getWeeklyStats();
  const next = getNextRecommendedStrength();
  document.getElementById("todayDateBadge").textContent = now.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });
  document.getElementById("roomBadge").textContent = `${profileDisplayName()} • Oda: ${state.config.room || "ARSLAN"}`;
  document.getElementById("homeNextTitle").textContent = state.spor.activeSession
    ? `Devam Eden: ${state.spor.activeSession.title}`
    : `Sıradaki Ağırlık: Üst Vücut ${next}`;
  document.getElementById("homeQuotaSummary").textContent = `Bu hafta: ${ws.doneTotal}/${ws.goalTotal} hedef tamamlandı`;
  const pct = Math.min(100, Math.round((ws.doneTotal / (ws.goalTotal || 1)) * 100));
  document.getElementById("homeProgressBar").style.width = pct + "%";

  const { totals } = getDayNutrition(todayISO());
  const nt = state.spor.nutrition.targets;
  const macroEl = document.getElementById("homeMacroText");
  if (macroEl) {
    macroEl.textContent = `🥗 Bugün: ${totals.kcal}/${nt.kcal} kcal • ${totals.protein}/${nt.protein}g P • ${(totals.waterMl / 1000).toFixed(1)}L su`;
  }
  renderHomePendingTasks();
  renderHomeAlerts();
  checkSundaySummaryBanner();
}

function showView(name) {
  currentView = name;
  ["home", "spor", "film", "mekan", "liste", "muzik", "seyahat", "ev", "etkinlik"].forEach(v => {
    document.getElementById("view-" + v)?.classList.add("hidden");
  });
  document.getElementById("view-" + name)?.classList.remove("hidden");
  const isHome = name === "home";
  document.getElementById("backBtn").classList.toggle("hidden", isHome);
  document.getElementById("brandHeader").classList.toggle("hidden", !isHome);
  if (isHome) updateHome();
}

function goHome() { navHistory = []; showView("home"); }

function openApp(name) {
  if (currentView !== name) navHistory.push(currentView);
  showView(name);
  if (name === "spor") setSporTab(state.spor.activeSession ? "aktif" : "ozet");
  if (name === "film") renderFilm();
  if (name === "mekan") renderPlaces();
  if (name === "liste") renderSharedList();
  if (name === "muzik") renderMuzik();
  if (name === "seyahat") renderSeyahat();
  if (name === "ev") renderEv();
  if (name === "etkinlik") renderEtkinlik();
}

function openNutritionFromHome() {
  setNutritionDateToday();
  if (currentView !== "spor") navHistory.push(currentView);
  showView("spor");
  setSporTab("beslenme");
}

function openTasksFromHome() {
  const pending = getPendingTasks();
  const targetDate = pending.length ? pending[0].date : todayISO();
  setListDate(targetDate);
  openApp("liste");
  setListMode("gorev");
}

function goBack() {
  const weeklyM = document.getElementById("weeklySummaryModal");
  if (weeklyM && !weeklyM.classList.contains("hidden")) { closeWeeklySummaryModal(); return; }
  const targetsM = document.getElementById("targetsModal");
  if (targetsM && !targetsM.classList.contains("hidden")) { closeTargetsModal(); return; }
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
  if (prev === "muzik") renderMuzik();
  if (prev === "seyahat") renderSeyahat();
  if (prev === "ev") renderEv();
  if (prev === "etkinlik") renderEtkinlik();
}

// ================= SETTINGS =================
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
  if (faceCheck) { faceCheck.disabled = !supported; faceCheck.checked = supported; }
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
  document.getElementById("cfgMusicGym").value = state.config.appleMusicGym || "";
  document.getElementById("cfgMusicVolley").value = state.config.appleMusicVolleyball || "";
  document.getElementById("cfgRoom").value = state.config.room || "ARSLAN";
  document.getElementById("cfgFirebase").value = state.config.firebaseRaw || "";
  document.getElementById("cfgTmdb").value = state.config.tmdbKey || "";
  document.getElementById("cfgGemini").value = state.config.geminiKey || "";
  document.getElementById("cfgPinInput").value = "";
  const diag = document.getElementById("cloudDiagBox");
  if (diag) diag.textContent = "";
  renderSecurityStatusInSettings();
  document.getElementById("settingsModal").classList.remove("hidden");
}

function closeSettings() { document.getElementById("settingsModal").classList.add("hidden"); }

async function saveSettings() {
  const prevProfile = state.config.profile;
  state.config.appleMusicGym = document.getElementById("cfgMusicGym").value.trim();
  state.config.appleMusicVolleyball = document.getElementById("cfgMusicVolley").value.trim();
  state.config.room = (document.getElementById("cfgRoom").value.trim() || "ARSLAN").replace(/\s+/g, "").toUpperCase();
  state.config.firebaseRaw = document.getElementById("cfgFirebase").value.trim();
  state.config.tmdbKey = document.getElementById("cfgTmdb").value.trim();
  state.config.geminiKey = document.getElementById("cfgGemini").value.trim();
  saveLocal();
  const res = await initFirebase();
  const diag = document.getElementById("cloudDiagBox");
  if (!res.ok && state.config.firebaseRaw) {
    if (diag) { diag.style.color = "#fda4af"; diag.textContent = "⚠️ " + res.error; }
    return;
  }
  closeSettings();
  updateHome();
  if (prevProfile !== state.config.profile) { renderSpor(); renderFilm(); renderMuzik(); }
}

async function runCloudDiagnostics() {
  state.config.room = (document.getElementById("cfgRoom").value.trim() || "ARSLAN").replace(/\s+/g, "").toUpperCase();
  state.config.firebaseRaw = document.getElementById("cfgFirebase").value.trim();
  saveLocal();
  const diag = document.getElementById("cloudDiagBox");
  if (diag) { diag.style.color = "#93c5fd"; diag.textContent = "🔍 Bulut bağlantısı test ediliyor..."; }
  const res = await diagnoseCloudConnection();
  if (diag) {
    diag.style.color = res.ok ? "#6ee7b7" : "#fda4af";
    diag.textContent = res.message;
  }
}

async function activateLockFromSettings() {
  const pin = document.getElementById("cfgPinInput").value.trim();
  const wantFace = document.getElementById("cfgFaceIdCheck").checked;
  const ok = await setupSecurityLock(pin, wantFace);
  if (ok) { document.getElementById("cfgPinInput").value = ""; renderSecurityStatusInSettings(); }
}

function deactivateLockFromSettings() {
  if (!confirm("Face ID / PIN kilidini kaldırmak istiyor musun?")) return;
  disableSecurityLock();
  renderSecurityStatusInSettings();
}

function testLockNow() { closeSettings(); showLockScreen(true); }

async function syncAllNow() {
  const r1 = await pushSharedToCloud();
  const r2 = await pushPersonalToCloud();
  if (r1.ok && r2.ok) {
    alert("Kişisel ve Ortak tüm veriler Firebase bulutuyla eşitlendi!");
  } else {
    alert("Bulut eşitleme tamamlanamadı: " + (r1.error || r2.error || "Ayarlar'dan 🔍 Test Et butonuna bas."));
  }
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
      replaceState(JSON.parse(reader.result));
      alert("Yedek yüklendi!");
      location.reload();
    } catch { alert("Geçersiz yedek dosyası."); }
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

// ================= IOS GESTURES =================
function initGestures() {
  const pullInd = document.getElementById("pullRefreshIndicator");
  let pulling = false, pStartY = 0, pStartX = 0, pullDist = 0;

  function isOverlayOpen() {
    return !document.getElementById("settingsModal").classList.contains("hidden") ||
      !document.getElementById("altModal").classList.contains("hidden") ||
      !document.getElementById("targetsModal").classList.contains("hidden") ||
      !document.getElementById("weeklySummaryModal").classList.contains("hidden") ||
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
    if (window.scrollY <= 0 && t.clientX > 36 && !e.target.closest(".map-box")) {
      pulling = true; pStartY = t.clientY; pStartX = t.clientX; pullDist = 0;
      pullInd.style.transition = "none";
    }
  }, { passive: true });
  document.addEventListener("touchmove", (e) => {
    if (!pulling || e.touches.length !== 1) return;
    if (window.scrollY > 0) { pulling = false; resetPull(); return; }
    const t = e.touches[0];
    const dy = t.clientY - pStartY;
    const dx = Math.abs(t.clientX - pStartX);
    if (dy <= 0 || dx > dy * 0.8) { if (dy <= 0) { pullDist = 0; resetPull(); } return; }
    pullDist = dy;
    const clamped = Math.min(dy, 130);
    pullInd.style.transform = `translate(-50%, ${-64 + clamped * 0.85}px)`;
    pullInd.style.opacity = String(Math.min(1, clamped / 65));
    if (dy >= 85) { pullInd.classList.add("ready"); pullInd.textContent = "↻ Bırakınca güncellenecek"; }
    else { pullInd.classList.remove("ready"); pullInd.textContent = "↓ Güncellemek için çek"; }
  }, { passive: true });
  document.addEventListener("touchend", () => {
    if (!pulling) return;
    const go = pullDist >= 85;
    pulling = false; pullDist = 0;
    if (go) forceAppUpdate(); else resetPull();
  }, { passive: true });
  document.addEventListener("touchcancel", () => { pulling = false; pullDist = 0; resetPull(); }, { passive: true });

  const swipeInd = document.getElementById("swipeBackIndicator");
  let tracking = false, horiz = false, sX = 0, sY = 0, lX = 0, sTime = 0;
  function canGoBack() {
    if (!document.getElementById("lockScreen").classList.contains("hidden")) return false;
    return isOverlayOpen() || currentView !== "home";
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
  document.addEventListener("touchcancel", () => { tracking = false; horiz = false; resetSwipe(); }, { passive: true });
}

// Wire callbacks
registerSporHooks({ updateHome, openSettings });
registerKomutaHook(updateHome);
registerFirebaseCallbacks({
  onSharedUpdate: () => {
    if (currentView === "mekan") renderPlaces();
    if (currentView === "liste") renderSharedList();
    if (currentView === "seyahat") renderSeyahat();
    if (currentView === "ev") renderEv();
    if (currentView === "etkinlik") renderEtkinlik();
    renderHomePendingTasks();
    renderHomeAlerts();
  },
  onPersonalUpdate: () => {
    updateHome();
    if (currentView === "spor") renderSpor();
    if (currentView === "film") renderFilm();
    if (currentView === "muzik") renderMuzik();
  },
  onPartnerUpdate: () => {
    if (currentView === "film" && getCurrentFilmTab() === "oner") renderFilm();
  }
});

Object.assign(window, {
  goHome, goBack, openApp, openTasksFromHome, openNutritionFromHome,
  openSettings, closeSettings, saveSettings, selectProfile, runCloudDiagnostics,
  activateLockFromSettings, deactivateLockFromSettings, testLockNow,
  syncAllNow, exportBackup, importBackup, forceAppUpdate,
  triggerFaceIdUnlock, lockKeyPress,
  // Spor
  setSporTab, startWorkoutSession, quickLogActivity, updateActiveSet,
  toggleActiveSetDone, addSetToExercise, removeSetFromExercise,
  openAltModal, closeAltModal, selectAltEncoded, applyCustomAlt,
  addExtraExercise, finishWorkoutSession, cancelWorkoutSession,
  deleteHistoryItem, startTimer, stopTimer, toggleTimerMute, addWeight,
  openAppleMusic, openTargetsModal, closeTargetsModal, saveTargetsModal,
  addWater, quickAddProteinShake, handleMealPhotoSelect, clearMealPhoto,
  analyzeAndAddMeal, addManualMeal, deleteMeal, saveMealAsFavorite,
  addFavoriteMeal, removeFavoriteMeal, changeNutritionDate, toggleManualMealBox,
  addMeasurement, deleteMeasurement, selectAnalyticsExercise,
  // Film
  setFilmTab, setFilmRecMode, setFilmRecMood, setFilmListFilter, searchTMDB,
  addFilmManualEncoded, saveFilm, updateFilmRate, toggleFilmStatus,
  removeFilm, getRecommendations, refreshFilmMeta, stepTvProgress,
  // Mekan
  setMekanTab, setPlaceStatusFilter, setPlaceFilterEncoded, fillPlaceFormWithGPS,
  addPlace, togglePlaceStatus, removePlace, locateNearMeOnMap, showOnMap,
  setDiscoverRadius, setDiscoverCategory, setDiscoverMode, setDiscoverCenterGPS,
  setDiscoverCenterManual, runDiscoverSearch, addDiscoveredToWishlist,
  // Liste
  completeTaskFromHome, setListDate, setListMode, setTaskFilter, selectTaskAssignee,
  toggleRoutineForm, quickAddFrequentItem, addSharedItem, cycleItemAisle,
  cycleTaskAssignee, toggleSharedItem, deleteSharedItem, moveBacklogToToday,
  addRoutineTask, deleteRoutineTask, onRoutineFreqChange,
  // Müzik
  setMuzikTab, setMusicMood, setMusicStyle, setMusicLang,
  generateMusicRecommendations, toggleFavoriteTrack,
  // Seyahat
  setSeyahatTab, selectTrip, toggleNewTripForm, createTrip, deleteTrip,
  addTripBooking, deleteTripBooking, addItineraryItem, toggleItineraryItem, deleteItineraryItem,
  setPackingOwner, addPackingItem, applyPackingTemplate, togglePackingItem, deletePackingItem,
  fetchLiveRates, updateFxCalc, swapFxCurrencies,
  // Ev & Araç
  setEvTab, addBill, toggleBillPaid, deleteBill, addVehicleItem, deleteVehicleItem,
  // Etkinlik
  setEventFilter, addEvent, deleteEvent, exportEventToICS,
  // AI Komuta & Haftalık Özet
  runAiCommand, removePendingCommand, clearPendingCommands, confirmAiCommands,
  openWeeklySummaryModal, closeWeeklySummaryModal, generateWeeklySummary
});

initGestures();
initSecurityListeners();
updateHome();
initFirebase();
