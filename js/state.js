export const APP_VERSION = "v3.0 • Faz 1";

export const WORKOUT_TEMPLATES = {
  A: [
    {
      id: "a_main", type: "single", rest: 120,
      items: [{
        id: "incline_press", name: "Incline Barbell / Dumbbell Press", reps: "6-8", sets: 3,
        alts: ["Incline Barbell / Dumbbell Press", "Incline Machine Chest Press", "Smith Machine Incline Press"]
      }]
    },
    {
      id: "a_ss1", type: "superset", label: "Süperset 1 • 60-90 sn dinlenme", rest: 90,
      items: [
        { id: "cable_row", code: "A1", name: "Seated Cable Row (V-Bar)", reps: "8-10", sets: 3,
          alts: ["Seated Cable Row (V-Bar)", "Machine Chest-Supported Row", "T-Bar Row"] },
        { id: "flat_press", code: "A2", name: "Flat Dumbbell Bench Press", reps: "8-12", sets: 3,
          alts: ["Flat Dumbbell Bench Press", "Machine Chest Press", "Flat Barbell Bench Press"] }
      ]
    },
    {
      id: "a_ss2", type: "superset", label: "Süperset 2 • 60-90 sn dinlenme", rest: 90,
      items: [
        { id: "lat_pulldown", code: "B1", name: "Lat Pulldown", reps: "10-12", sets: 3,
          alts: ["Lat Pulldown", "Close-Grip Lat Pulldown", "Assisted Pull-Up (Barfiks)"] },
        { id: "shoulder_press", code: "B2", name: "Seated Dumbbell Shoulder Press", reps: "8-10", sets: 3,
          alts: ["Seated Dumbbell Shoulder Press", "Machine Shoulder Press", "Arnold Press"] }
      ]
    },
    {
      id: "a_ss3", type: "superset", label: "Süperset 3 • 60 sn dinlenme", rest: 60,
      items: [
        { id: "cable_lat_raise", code: "C1", name: "Cable Lateral Raise", reps: "12-15", sets: 3,
          alts: ["Cable Lateral Raise", "Dumbbell Lateral Raise", "Machine Lateral Raise"] },
        { id: "triceps_pushdown", code: "C2", name: "Triceps Rope Pushdown", reps: "10-15", sets: 3,
          alts: ["Triceps Rope Pushdown", "Straight-Bar Pushdown", "Machine Dips"] }
      ]
    }
  ],
  B: [
    {
      id: "b_main", type: "single", rest: 120,
      items: [{
        id: "heavy_row", name: "Chest-Supported / Single-Arm Row", reps: "6-10", sets: 3,
        alts: ["Chest-Supported / Single-Arm Row", "Barbell Row", "Seated Cable Row (Geniş)"]
      }]
    },
    {
      id: "b_ss1", type: "superset", label: "Süperset 1 • 60-90 sn dinlenme", rest: 90,
      items: [
        { id: "pec_deck", code: "A1", name: "Incline DB Press / Pec Deck", reps: "10-12", sets: 3,
          alts: ["Incline DB Press / Pec Deck", "Cable Crossover / Fly", "Machine Chest Fly"] },
        { id: "straight_arm", code: "A2", name: "Seated Cable Row / Straight-Arm", reps: "10-12", sets: 3,
          alts: ["Seated Cable Row / Straight-Arm", "Lat Pulldown (Geniş)", "Pullover Machine"] }
      ]
    },
    {
      id: "b_ss2", type: "superset", label: "Süperset 2 • 60-90 sn dinlenme", rest: 90,
      items: [
        { id: "incline_curl", code: "B1", name: "Incline Dumbbell Curl", reps: "10-12", sets: 3,
          alts: ["Incline Dumbbell Curl", "EZ-Bar / Barbell Curl", "Cable Biceps Curl", "Hammer Curl"] },
        { id: "oh_triceps", code: "B2", name: "Overhead Cable Triceps Ext.", reps: "10-12", sets: 3,
          alts: ["Overhead Cable Triceps Ext.", "Dumbbell Skullcrusher", "Triceps Rope Pushdown"] }
      ]
    },
    {
      id: "b_ss3", type: "superset", label: "Süperset 3 • 60 sn dinlenme", rest: 60,
      items: [
        { id: "db_lat_raise", code: "C1", name: "Dumbbell Lateral Raise", reps: "12-15", sets: 3,
          alts: ["Dumbbell Lateral Raise", "Cable Lateral Raise", "Machine Lateral Raise"] },
        { id: "face_pull", code: "C2", name: "Face Pull / Reverse Pec Deck", reps: "12-15", sets: 3,
          alts: ["Face Pull / Reverse Pec Deck", "Bent-Over Rear Delt Fly", "Cable Rear Delt Fly"] }
      ]
    }
  ]
};

export const ASSIGNEES = ["Alperen", "Zeynep", "İkimiz"];

export const DEFAULT_STATE = {
  config: {
    profile: "alperen",
    room: "ARSLAN",
    firebaseRaw: "",
    tmdbKey: "",
    geminiKey: "",
    appleMusicGym: "",
    appleMusicVolleyball: ""
  },
  security: {
    lockEnabled: false,
    faceIdEnabled: false,
    credentialId: "",
    pinHash: "",
    lockOnHide: true
  },
  spor: {
    targets: { A: 1, B: 1, Pilates: 2, Voleybol: 1 },
    history: [],
    activeSession: null,
    weights: []
  },
  films: [],
  places: [],
  shared: { alisveris: {}, gorev: {} },
  meta: { personalUpdatedAt: 0, sharedUpdatedAt: 0 }
};

function normalizeState(saved) {
  const base = JSON.parse(JSON.stringify(DEFAULT_STATE));
  if (!saved || typeof saved !== "object") return base;
  const merged = {
    ...base,
    ...saved,
    config: { ...base.config, ...(saved.config || {}) },
    security: { ...base.security, ...(saved.security || {}) },
    spor: { ...base.spor, ...(saved.spor || {}) },
    shared: {
      alisveris: (saved.shared && saved.shared.alisveris) || {},
      gorev: (saved.shared && saved.shared.gorev) || {}
    },
    meta: { ...base.meta, ...(saved.meta || {}) }
  };
  if (!merged.spor.targets) merged.spor.targets = { A: 1, B: 1, Pilates: 2, Voleybol: 1 };
  if (!Array.isArray(merged.spor.history)) merged.spor.history = [];
  if (!Array.isArray(merged.spor.weights)) merged.spor.weights = [];
  if (!Array.isArray(merged.films)) merged.films = [];
  if (!Array.isArray(merged.places)) merged.places = [];
  if (merged.config.profile !== "alperen" && merged.config.profile !== "zeynep") {
    merged.config.profile = "alperen";
  }
  return merged;
}

export let state = (() => {
  try {
    const raw = localStorage.getItem("arslanlife_state");
    return normalizeState(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeState(null);
  }
})();

export function replaceState(newStateObj) {
  const normalized = normalizeState(newStateObj);
  Object.keys(state).forEach(k => delete state[k]);
  Object.assign(state, normalized);
  saveLocal();
}

export function saveLocal() {
  localStorage.setItem("arslanlife_state", JSON.stringify(state));
}

export function profileDisplayName(p = state.config.profile) {
  return p === "zeynep" ? "Zeynep" : "Alperen";
}

export function todayISO() {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

export function getStartOfWeekISO() {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

export function formatShortDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  const months = ["Oca","Şub","Mar","Nis","May","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"];
  return `${Number(d)} ${months[Number(m) - 1] || ""}`;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
