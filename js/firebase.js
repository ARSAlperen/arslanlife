import { initializeApp, getApps, deleteApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { state, saveLocal, profileDisplayName } from "./state.js";

let db = null;
let unsubRoom = null;
let unsubProfile = null;
let onDataUpdated = () => {};
let profileSyncReady = false;

export function setSyncCallback(cb) {
  onDataUpdated = cb;
}

export function parseFirebaseConfig(raw) {
  if (!raw || !raw.trim()) return null;
  try {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const jsonLike = match[0]
      .replace(/(\w+)\s*:/g, '"$1":')
      .replace(/'/g, '"')
      .replace(/,\s*}/g, '}');
    return JSON.parse(jsonLike);
  } catch {
    return null;
  }
}

function updateSyncBadge(online, text) {
  const dot = document.getElementById("syncDot");
  const label = document.getElementById("syncLabel");
  if (!dot || !label) return;
  dot.classList.toggle("online", !!online);
  label.textContent = text;
}

export async function initFirebase() {
  if (unsubRoom) { unsubRoom(); unsubRoom = null; }
  if (unsubProfile) { unsubProfile(); unsubProfile = null; }
  db = null;
  profileSyncReady = false;

  const cfg = parseFirebaseConfig(state.config.firebaseRaw);
  if (!cfg || !cfg.apiKey || !cfg.projectId) {
    updateSyncBadge(false, `Yerel Mod • ${profileDisplayName()}`);
    return;
  }

  try {
    const existing = getApps();
    for (const app of existing) {
      await deleteApp(app);
    }
    const app = initializeApp(cfg);
    db = getFirestore(app);

    const room = (state.config.room || "ARSLAN").trim().toUpperCase();
    const profileId = state.config.profile || "alperen";

    unsubRoom = onSnapshot(doc(db, "rooms", room), (snap) => {
      updateSyncBadge(true, `Bulut Aktif (${profileDisplayName()} • ${room})`);
      if (snap.exists()) {
        const data = snap.data();
        if (Array.isArray(data.places)) state.places = data.places;
        if (data.shared) state.shared = data.shared;
        if (data.updatedAt) state.meta.sharedUpdatedAt = data.updatedAt;
        saveLocal();
        onDataUpdated("shared");
      }
    }, (err) => {
      console.error("Room snapshot error:", err);
      updateSyncBadge(false, "Bulut İzin / Bağlantı Hatası");
    });

    unsubProfile = onSnapshot(doc(db, "rooms", room, "profiles", profileId), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const cloudTs = data.updatedAt || 0;
        const localTs = state.meta.personalUpdatedAt || 0;
        if (cloudTs >= localTs || !profileSyncReady) {
          if (data.spor) {
            state.spor = {
              targets: data.spor.targets || { A: 1, B: 1, Pilates: 2, Voleybol: 1 },
              history: Array.isArray(data.spor.history) ? data.spor.history : [],
              activeSession: data.spor.activeSession || null,
              weights: Array.isArray(data.spor.weights) ? data.spor.weights : []
            };
          }
          if (Array.isArray(data.films)) state.films = data.films;
          state.meta.personalUpdatedAt = cloudTs;
          saveLocal();
          onDataUpdated("personal");
        }
      } else {
        const hasLocalData = (state.spor.history && state.spor.history.length > 0) ||
                             (state.spor.weights && state.spor.weights.length > 0) ||
                             (state.films && state.films.length > 0);
        if (hasLocalData) {
          pushPersonalToCloud();
        }
      }
      profileSyncReady = true;
    }, (err) => {
      console.warn("Profile subcollection rule may need update:", err);
    });
  } catch (e) {
    console.error("Firebase init error:", e);
    updateSyncBadge(false, "Firebase Ayar Hatası");
  }
}

export async function pushSharedToCloud() {
  if (!db) return;
  const room = (state.config.room || "ARSLAN").trim().toUpperCase();
  const now = Date.now();
  state.meta.sharedUpdatedAt = now;
  saveLocal();
  try {
    await setDoc(doc(db, "rooms", room), {
      places: state.places,
      shared: state.shared,
      updatedAt: now
    }, { merge: true });
  } catch (e) {
    console.error("Shared push error:", e);
  }
}

export async function pushPersonalToCloud() {
  if (!db) return;
  const room = (state.config.room || "ARSLAN").trim().toUpperCase();
  const profileId = state.config.profile || "alperen";
  const now = Date.now();
  state.meta.personalUpdatedAt = now;
  saveLocal();
  try {
    await setDoc(doc(db, "rooms", room, "profiles", profileId), {
      spor: state.spor,
      films: state.films,
      updatedAt: now
    }, { merge: true });
  } catch (e) {
    console.error("Personal push error:", e);
  }
}
