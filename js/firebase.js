import { initializeApp, getApps, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, doc, setDoc, getDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  state, DEFAULT_STATE, saveLocal, profileDisplayName, partnerProfileId,
  mergeById, mergeDateMap
} from "./state.js?v=3.3";

let db = null;
let unsubRoom = null;
let unsubProfile = null;
let unsubPartner = null;
let profileSyncReady = false;
let uiCallbacks = {
  onSharedUpdate: () => {},
  onPersonalUpdate: () => {},
  onPartnerUpdate: () => {}
};

export function registerFirebaseCallbacks(cbs) {
  uiCallbacks = { ...uiCallbacks, ...cbs };
}

export function getRoomCode() {
  return (state.config.room || "ARSLAN").trim().replace(/\s+/g, "").toUpperCase();
}

// Safe Firebase Config parser: handles JSON, JS object literal, single quotes, comments & https:// URLs!
export function parseFirebaseConfig(raw) {
  if (!raw || !raw.trim()) return { config: null, error: "Firebase Config alanı boş." };
  const cleaned = raw
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .trim();

  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return { config: null, error: "Süslü parantez { ... } bloğu bulunamadı." };
  let block = match[0];

  // Try strict JSON first
  try {
    const parsed = JSON.parse(block);
    if (parsed && parsed.apiKey && parsed.projectId) return { config: parsed, error: null };
  } catch {}

  // Convert JS object literal safely without touching URLs like https://...
  try {
    const normalized = block
      // Replace single-quoted string values with double-quoted strings
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_, s) => `"${s.replace(/"/g, '\\"')}"`)
      // Quote unquoted object keys ONLY after { or , (never inside string values like https://)
      .replace(/([{,]\s*)([a-zA-Z_$][\w$]*)(\s*:)/g, '$1"$2"$3')
      // Remove trailing commas
      .replace(/,\s*([}\]])/g, "$1");

    const parsed = JSON.parse(normalized);
    if (!parsed.apiKey || !parsed.projectId) {
      return { config: null, error: "Config içinde apiKey veya projectId eksik." };
    }
    return { config: parsed, error: null };
  } catch (e) {
    return { config: null, error: "Config formatı okunamadı: " + e.message };
  }
}

export function updateSyncBadge(status, text) {
  const dot = document.getElementById("syncDot");
  const label = document.getElementById("syncLabel");
  if (!dot || !label) return;
  dot.classList.remove("online", "error");
  if (status === "online") dot.classList.add("online");
  else if (status === "error") dot.classList.add("error");
  label.textContent = text;
}

function mergeSharedPayload(cloudData) {
  if (!cloudData || typeof cloudData !== "object") return;
  if (Array.isArray(cloudData.places)) {
    state.places = mergeById(state.places, cloudData.places).map(p => ({
      ...p,
      status: p.status === "wishlist" ? "wishlist" : "visited"
    }));
  }
  const cs = cloudData.shared || {};
  state.shared.alisveris = mergeDateMap(state.shared.alisveris, cs.alisveris || {});
  state.shared.gorev = mergeDateMap(state.shared.gorev, cs.gorev || {});
  state.shared.backlog = mergeById(state.shared.backlog, cs.backlog || []);
  state.shared.routines = mergeById(state.shared.routines, cs.routines || []);
  if (Array.isArray(cs.frequent)) {
    const freqMap = new Map();
    [...(state.shared.frequent || []), ...cs.frequent].forEach(f => {
      if (!f || !f.text) return;
      const k = f.text.toLowerCase();
      const prev = freqMap.get(k);
      if (!prev || (f.count || 0) > (prev.count || 0)) freqMap.set(k, f);
    });
    state.shared.frequent = Array.from(freqMap.values());
  }
  if (cloudData.updatedAt) state.meta.sharedUpdatedAt = Math.max(state.meta.sharedUpdatedAt || 0, cloudData.updatedAt);
}

export async function initFirebase() {
  if (unsubRoom) { unsubRoom(); unsubRoom = null; }
  if (unsubProfile) { unsubProfile(); unsubProfile = null; }
  if (unsubPartner) { unsubPartner(); unsubPartner = null; }
  db = null;
  profileSyncReady = false;

  const { config: cfg, error } = parseFirebaseConfig(state.config.firebaseRaw);
  if (!cfg) {
    updateSyncBadge("offline", `Yerel Mod • ${profileDisplayName()}`);
    if (state.config.firebaseRaw && state.config.firebaseRaw.trim()) {
      console.warn("Firebase config parse error:", error);
      updateSyncBadge("error", `Config Hatası • ${profileDisplayName()}`);
    }
    return { ok: false, error };
  }

  try {
    const existing = getApps();
    for (const app of existing) await deleteApp(app);
    const app = initializeApp(cfg);
    db = getFirestore(app);

    const room = getRoomCode();
    const profileId = state.config.profile || "alperen";
    const partnerId = partnerProfileId(profileId);

    updateSyncBadge("offline", `Bağlanıyor (${room})...`);

    unsubRoom = onSnapshot(doc(db, "rooms", room), (snap) => {
      updateSyncBadge("online", `Bulut Aktif (${profileDisplayName()} • ${room})`);
      if (snap.exists()) {
        mergeSharedPayload(snap.data());
        saveLocal();
        uiCallbacks.onSharedUpdate();
      } else {
        // First time creating the room document if local has shared data
        const hasShared = state.places.length ||
          Object.keys(state.shared.alisveris).length ||
          Object.keys(state.shared.gorev).length ||
          state.shared.backlog.length ||
          state.shared.routines.length;
        if (hasShared) pushSharedToCloud();
      }
    }, (err) => {
      console.error("Room snapshot error:", err);
      updateSyncBadge("error", `Bulut Hatası (${err.code || "izin"})`);
    });

    unsubProfile = onSnapshot(doc(db, "rooms", room, "profiles", profileId), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const cloudTs = data.updatedAt || 0;
        const localTs = state.meta.personalUpdatedAt || 0;
        if (cloudTs >= localTs || !profileSyncReady) {
          if (data.spor) {
            const cloudNut = data.spor.nutrition || {};
            state.spor = {
              targets: { ...DEFAULT_STATE.spor.targets, ...(data.spor.targets || {}) },
              history: Array.isArray(data.spor.history) ? data.spor.history : [],
              activeSession: data.spor.activeSession || null,
              weights: Array.isArray(data.spor.weights) ? data.spor.weights : [],
              measurements: Array.isArray(data.spor.measurements) ? data.spor.measurements : [],
              timerMuted: !!data.spor.timerMuted,
              nutrition: {
                targets: { ...DEFAULT_STATE.spor.nutrition.targets, ...(cloudNut.targets || {}) },
                days: cloudNut.days && typeof cloudNut.days === "object" ? cloudNut.days : {},
                favorites: Array.isArray(cloudNut.favorites) ? cloudNut.favorites : []
              }
            };
          }
          if (Array.isArray(data.films)) state.films = data.films;
          if (data.music) {
            state.music = {
              favorites: Array.isArray(data.music.favorites) ? data.music.favorites : [],
              lastRecs: Array.isArray(data.music.lastRecs) ? data.music.lastRecs : []
            };
          }
          state.meta.personalUpdatedAt = cloudTs;
          saveLocal();
          uiCallbacks.onPersonalUpdate();
        }
      } else {
        const hasLocalData = (state.spor.history && state.spor.history.length > 0) ||
          (state.spor.weights && state.spor.weights.length > 0) ||
          (state.films && state.films.length > 0) ||
          (state.music.favorites && state.music.favorites.length > 0);
        if (hasLocalData) pushPersonalToCloud();
      }
      profileSyncReady = true;
    }, (err) => {
      console.warn("Profile subcollection error:", err);
    });

    unsubPartner = onSnapshot(doc(db, "rooms", room, "profiles", partnerId), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        state.partnerFilms = Array.isArray(data.films) ? data.films : [];
      } else {
        state.partnerFilms = [];
      }
      saveLocal();
      uiCallbacks.onPartnerUpdate();
    }, (err) => {
      console.warn("Partner profile read warning:", err);
    });

    return { ok: true, error: null };
  } catch (e) {
    console.error("Firebase init error:", e);
    updateSyncBadge("error", "Firebase Başlatma Hatası");
    return { ok: false, error: e.message };
  }
}

export async function pushSharedToCloud() {
  saveLocal();
  if (!db) return { ok: false, error: "Bulut bağlı değil (Yerel Mod)." };
  const room = getRoomCode();
  const now = Date.now();
  state.meta.sharedUpdatedAt = now;
  saveLocal();
  try {
    // Pull latest first if possible to avoid overwriting partner's recent edits
    const roomRef = doc(db, "rooms", room);
    try {
      const snap = await getDoc(roomRef);
      if (snap.exists()) mergeSharedPayload(snap.data());
    } catch {}

    await setDoc(roomRef, {
      places: state.places,
      shared: state.shared,
      updatedAt: now
    }, { merge: true });
    updateSyncBadge("online", `Bulut Aktif (${profileDisplayName()} • ${room})`);
    return { ok: true };
  } catch (e) {
    console.error("Shared push error:", e);
    updateSyncBadge("error", `Yazma Hatası (${e.code || "izin"})`);
    return { ok: false, error: e.message || e.code };
  }
}

export async function pushPersonalToCloud() {
  saveLocal();
  if (!db) return { ok: false, error: "Bulut bağlı değil." };
  const room = getRoomCode();
  const profileId = state.config.profile || "alperen";
  const now = Date.now();
  state.meta.personalUpdatedAt = now;
  saveLocal();
  try {
    await setDoc(doc(db, "rooms", room, "profiles", profileId), {
      spor: state.spor,
      films: state.films,
      music: state.music,
      updatedAt: now
    }, { merge: true });
    return { ok: true };
  } catch (e) {
    console.error("Personal push error:", e);
    return { ok: false, error: e.message || e.code };
  }
}

export async function diagnoseCloudConnection() {
  const room = getRoomCode();
  const { config: cfg, error } = parseFirebaseConfig(state.config.firebaseRaw);
  if (!cfg) {
    return {
      ok: false,
      message: `❌ Config hatası: ${error} Firebase Console'daki firebaseConfig bloğunu eksiksiz yapıştırıp Kaydet & Bağlan'a basın.`
    };
  }
  if (!db) {
    const res = await initFirebase();
    if (!res.ok) return { ok: false, message: `❌ Bağlantı kurulamadı: ${res.error}` };
  }
  try {
    const roomRef = doc(db, "rooms", room);
    const snap = await getDoc(roomRef);
    await setDoc(roomRef, { lastPingAt: Date.now(), lastPingBy: profileDisplayName() }, { merge: true });
    return {
      ok: true,
      message: `✅ Bağlantı sağlıklı! Proje: ${cfg.projectId} • Oda: ${room} • Profil: ${profileDisplayName()} • Bulut kaydı: ${snap.exists() ? "Mevcut" : "Yeni oluşturuldu"}. Eşinizin telefonunda da aynı Config ve Oda Kodu (${room}) girildiğinde anlık eşleşir.`
    };
  } catch (e) {
    const hint = (e.code === "permission-denied")
      ? `Firestore güvenlik kuralı "${room}" odasına izin vermiyor olabilir. Oda kodunun tam olarak ARSLAN olduğundan emin olun.`
      : (e.message || e.code);
    return { ok: false, message: `❌ Bulut erişim hatası: ${hint}` };
  }
}
