import { listeGeriGetir, ortakGeriGetir } from "./kisisel-birlestir.js?v=9.60.1";
import { ayikla, onbellekSuz } from "./suzgec.js?v=9.60.1";

onbellekSuz();

export const APP_VERSION = "9.60.1 (30 Ara 16:30 — Dalga 7 + 8 Final Paketi: Gezi Bütçe & Rota, Check-in & Hazırlık & Karne, Gizli Zam & Bütçe Tahmini & Fatura Takvimi, Araç Yasal Takvim, Bitki Mevsimsel Bakım, Hava Pratik & AQI/Polen/UV, Ankara Mikro Kaçış, Kilit Ekranı Spor Satırı, 1 Yıl Önce Bugün, Boş Randevu Bulucu, Yıl Sonu Özeti)";

export const ASSIGNEES = ["Alperen", "Zeynep", "İkimiz"];

export const NAV_MODULES = [
  { id: "jarvis", icon: "🤖", label: "Jarvis" },
  { id: "spor", icon: "🏋️‍♂️", label: "Spor" },
  { id: "beslenme", icon: "🥗", label: "Beslenme" },
  { id: "vucut", icon: "⚖️", label: "Vücut" },
  { id: "akis", icon: "⚡", label: "Akış" },
  { id: "liste", icon: "🛒", label: "Liste" },
  { id: "mekan", icon: "🍽️", label: "Mekan" },
  { id: "film", icon: "🎬", label: "Film" },
  { id: "muzik", icon: "🎵", label: "Müzik" },
  { id: "seyahat", icon: "✈️", label: "Seyahat" },
  { id: "akilliev", icon: "🔌", label: "Akıllı Ev" },
  { id: "ev", icon: "🏠", label: "Ev & Araç" },
  { id: "satinalma", icon: "🛍️", label: "Satın alma" },
  { id: "etkinlik", icon: "🎟️", label: "Gişe" },
  { id: "takvim", icon: "📅", label: "Takvim" },
  { id: "ikimiz", icon: "💞", label: "İkimiz" },
  { id: "hava", icon: "⛅", label: "Hava" },
  { id: "kitap", icon: "📚", label: "Kitaplık" },
  { id: "ps5", icon: "🎮", label: "PS5" }
];

// Alt çubuk modülü olmayan ana ekran kartları. Ayarlar'da gizlenebilenler: NAV_MODULES + bunlar.
export const EK_KARTLAR = [
  { id: "defter", icon: "📓", label: "Defter" }, { id: "oyunlar", icon: "🎲", label: "Oyunlar" }, { id: "tombala", icon: "🎯", label: "Tombala" }, { id: "sahne", icon: "🎬", label: "Yönetmen" },
  { id: "dunya", icon: "🌍", label: "Dünya sofrası" }, { id: "disari", icon: "🎭", label: "Dışarısı" }, { id: "ustalik", icon: "🎓", label: "Ustalık" }, { id: "cuzdan", icon: "💳", label: "Harcama" },
  { id: "bitkisesi", icon: "🪴", label: "Bitki sesi" }, { id: "evgrubu", icon: "🏠", label: "Ev grubu" }, { id: "pazarlik", icon: "🤝", label: "Pazarlık" }
];
export const KARTLAR = [...NAV_MODULES.filter(m => m.id !== "satinalma"), ...EK_KARTLAR];

export const DEFAULT_FREQUENT_ITEMS = [
  { text: "Süt", aisle: "Süt & Kahvaltılık" },
  { text: "Yumurta", aisle: "Süt & Kahvaltılık" },
  { text: "Yoğurt", aisle: "Süt & Kahvaltılık" },
  { text: "Ekmek", aisle: "Temel Gıda" },
  { text: "Tavuk Göğsü", aisle: "Et & Şarküteri" },
  { text: "Muz", aisle: "Manav" },
  { text: "Domates", aisle: "Manav" },
  { text: "Salatalık", aisle: "Manav" },
  { text: "Su", aisle: "İçecek" },
  { text: "Kahve", aisle: "İçecek" }
];

export const DEFAULT_STATE = {
  olaylar: [],
  config: {
    profile: "alperen",
    room: "ARSLAN",
    firebaseRaw: "",
    authEmail: "",
    authPass: "",
    tmdbKey: "",
    omdbKey: "",
    mdblistKey: "",
    platKey: "",
    tavilyKey: "",
    mapsKey: "",
    geminiKey: "",
    appleMusicGym: "",
    appleMusicVolleyball: "",
    bottomTabs: ["spor", "liste", "mekan"],
    appIcon: "japonya",
    hiddenModules: [],
    ntfyTopic: "",
    ntfyEnabled: true,
    ntfyErrors: true
  },
  security: {
    lockEnabled: false,
    faceIdEnabled: false,
    credentialId: "",
    pinHash: "",
    lockOnHide: true
  },
  spor: {
    targets: { Gym: 3, A: 1, B: 1, C: 1, Pilates: 2, Voleybol: 0 },
    history: [],
    activeSession: null,
    weights: [],
    bodyLogs: [],
    profileGoal: null,
    measurements: [],
    timerMuted: false,
    coach: null,
    nutrition: {
      targets: { kcal: 2300, protein: 160, carbs: 230, fat: 70, waterMl: 3000 },
      days: {},
      favorites: []
    }
  },
  films: [],
  partnerFilms: [],
  filmSkipped: [],
  filmPrefs: { ownedPlatforms: [], lastRecs: [], lastRecTitle: "", recHistory: [], disliked: [] },
  music: {
    favorites: [],
    disliked: [],
    history: [],
    savedPlaylists: [],
    lastRecs: [],
    lastPlaylistTitle: ""
  },
  weather: {
    locations: [],
    selectedId: "gps",
    lastGps: null
  },
  ps5: {
    games: [],
    ignored: [],
    releases: [],
    oynanan: [], gec: [], kayit: {}, plusAl: {}, aksam: {}, ayar: {}, kupa: {}
  },
  personalNotes: [],
  personalTasks: [],
  bloodTests: [],
  curiosity: { date: "", cards: [], index: 0, favorites: [], topic: "Karışık" },
  places: [],
  jarvis: { memory: "", messages: [], notlar: [], autoSpeak: false },
  akis: { weights: { ilginc: 1.2, turkiye: 1.1, dunya: 1.0, ekonomi: 1.0, teknoloji: 1.0, bilim: 1.1, tarih: 1.0, spor: 1.0 }, tagWeights: {}, seenIds: [], saved: [], likedIds: [], aiCards: [], pinnedTopics: [], mutedWords: [], dismissedShareIds: [], nightMode: true, weeklyStats: { weekKey: "", readCount: 0, byCat: {}, countedIds: [] }, panelOpacity: 28, interactions: 0 },
  shared: {
    alisveris: {},
    gorev: {},
    backlog: [],
    routines: [],
    frequent: [],
    trips: [],
    ucakAv: [],
    bills: [],
    expenses: [],
    budgets: {},
    vehicle: [],
    events: [],
    specialDays: [],
    timeCapsules: [],
    quickCards: [],
    parkingPin: null,
    customActivities: [],
    priceWatch: [],
    errorLogs: [],
    books: [],
    bookGoals: { alperen: 12, zeynep: 24 },
    ghControlPat: "",
    smartHomeTaskAcks: {},
    smartHomeActionLogs: [],
    couplePlaylist: [],
    musicShares: [],
    filmShares: [],
    filmOrtak: [],
    akisShares: [],
    smartHomeCare: {},
    medicines: [],
    plants: [],
    couplePulses: [],
    treasureHunts: [],
    billWheelPeople: ["Alperen", "Zeynep"],
    ankaraRadar: { keywords: ["CSO Ada", "CerModern", "Devlet Tiyatroları", "IF Performance"], seenIds: [] },
    ustaBob: null
  },
  meta: {
    personalUpdatedAt: 0,
    sharedUpdatedAt: 0,
    dirtyShared: false,
    dirtyPersonal: false,
    lastWeeklySummary: null
  }
};

// Etkinlikten aktarılan eski mekanlar tür ve puanı yanlış alana yazıyordu.
export const mekanDuzelt = (p) => (p.cat || !p.category ? p : { ...p, cat: p.category, rate: p.rate || p.rating, country: p.country || "Türkiye" });

export function normalizeState(saved) {
  const base = JSON.parse(JSON.stringify(DEFAULT_STATE));
  if (!saved || typeof saved !== "object") return base;
  const savedSpor = saved.spor || {};
  const savedNut = savedSpor.nutrition || {};
  const savedShared = saved.shared || {};
  const savedMusic = saved.music || {};
  const savedWeather = saved.weather || {};
  const savedPs5 = saved.ps5 || {};

  const merged = {
    ...base,
    ...saved,
    olaylar: Array.isArray(saved.olaylar) ? saved.olaylar : [],
    config: { ...base.config, ...(saved.config || {}) },
    security: { ...base.security, ...(saved.security || {}) },
    spor: {
      ...base.spor,
      ...savedSpor,
      targets: { ...base.spor.targets, ...(savedSpor.targets || {}) },
      history: Array.isArray(savedSpor.history) ? savedSpor.history : [],
      weights: Array.isArray(savedSpor.weights) ? savedSpor.weights : [],
      bodyLogs: Array.isArray(savedSpor.bodyLogs) ? savedSpor.bodyLogs : [],
      measurements: Array.isArray(savedSpor.measurements) ? savedSpor.measurements : [],
      nutrition: {
        targets: { ...base.spor.nutrition.targets, ...(savedNut.targets || {}) },
        days: savedNut.days && typeof savedNut.days === "object" ? savedNut.days : {},
        favorites: Array.isArray(savedNut.favorites) ? savedNut.favorites : [],
        miaChat: Array.isArray(savedNut.miaChat) ? savedNut.miaChat : []
      }
    },
    music: {
      ...savedMusic,
      favorites: Array.isArray(savedMusic.favorites) ? savedMusic.favorites : [],
      lastRecs: Array.isArray(savedMusic.lastRecs) ? savedMusic.lastRecs : [],
      lastPlaylistTitle: String(savedMusic.lastPlaylistTitle || "")
    },
    weather: {
      locations: Array.isArray(savedWeather.locations) ? savedWeather.locations : [],
      selectedId: savedWeather.selectedId || "gps",
      lastGps: savedWeather.lastGps || null
    },
    ps5: {
      games: Array.isArray(savedPs5.games) ? savedPs5.games : [],
      ignored: Array.isArray(savedPs5.ignored) ? savedPs5.ignored : [],
      releases: Array.isArray(savedPs5.releases) ? savedPs5.releases : [],
      oynanan: Array.isArray(savedPs5.oynanan) ? savedPs5.oynanan : [],
      gec: Array.isArray(savedPs5.gec) ? savedPs5.gec : [],
      ...Object.fromEntries(["kayit", "plusAl", "aksam", "ayar", "kupa"].map(k => [k, savedPs5[k] && typeof savedPs5[k] === "object" ? savedPs5[k] : {}]))
    },
    jarvis: saved.jarvis && typeof saved.jarvis === "object" ? { ...DEFAULT_STATE.jarvis, ...saved.jarvis } : { ...DEFAULT_STATE.jarvis },
    akis: saved.akis && typeof saved.akis === "object" ? { ...DEFAULT_STATE.akis, ...saved.akis } : { ...DEFAULT_STATE.akis },
    shared: {
      // Önce kayıttaki her şey: listede adı geçmeyen alanlar (barkod hafızası, öğün kutusu...) yeniden açılışta kaybolmasın.
      ...savedShared,
      ghControlPat: "",
      alisveris: savedShared.alisveris && typeof savedShared.alisveris === "object" ? savedShared.alisveris : {},
      gorev: savedShared.gorev && typeof savedShared.gorev === "object" ? savedShared.gorev : {},
      backlog: Array.isArray(savedShared.backlog) ? savedShared.backlog : [],
      routines: Array.isArray(savedShared.routines) ? savedShared.routines : [],
      frequent: Array.isArray(savedShared.frequent) ? savedShared.frequent : [],
      trips: Array.isArray(savedShared.trips) ? savedShared.trips : [],
      ucakAv: Array.isArray(savedShared.ucakAv) ? savedShared.ucakAv : [],
      bills: Array.isArray(savedShared.bills) ? savedShared.bills : [],
      expenses: Array.isArray(savedShared.expenses) ? savedShared.expenses : [],
      budgets: savedShared.budgets && typeof savedShared.budgets === "object" ? savedShared.budgets : {},
      vehicle: Array.isArray(savedShared.vehicle) ? savedShared.vehicle : [],
      events: Array.isArray(savedShared.events) ? savedShared.events : [],
      specialDays: Array.isArray(savedShared.specialDays) ? savedShared.specialDays : [],
      timeCapsules: Array.isArray(savedShared.timeCapsules) ? savedShared.timeCapsules : [],
      quickCards: Array.isArray(savedShared.quickCards) ? savedShared.quickCards : [],
      parkingPin: savedShared.parkingPin && typeof savedShared.parkingPin === "object" ? savedShared.parkingPin : null,
      customActivities: Array.isArray(savedShared.customActivities) ? savedShared.customActivities : [],
      priceWatch: Array.isArray(savedShared.priceWatch) ? savedShared.priceWatch : [],
      errorLogs: Array.isArray(savedShared.errorLogs) ? savedShared.errorLogs : [],
      books: Array.isArray(savedShared.books) ? savedShared.books : [],
      bookGoals: savedShared.bookGoals && typeof savedShared.bookGoals === "object" ? { alperen: 12, zeynep: 24, ...savedShared.bookGoals } : { alperen: 12, zeynep: 24 },
      smartHomeCare: savedShared.smartHomeCare && typeof savedShared.smartHomeCare === "object" ? savedShared.smartHomeCare : {},
      medicines: Array.isArray(savedShared.medicines) ? savedShared.medicines : [],
      plants: Array.isArray(savedShared.plants) ? savedShared.plants : [],
      couplePulses: Array.isArray(savedShared.couplePulses) ? savedShared.couplePulses : [],
      treasureHunts: Array.isArray(savedShared.treasureHunts) ? savedShared.treasureHunts : [],
      billWheelPeople: Array.isArray(savedShared.billWheelPeople) && savedShared.billWheelPeople.length ? savedShared.billWheelPeople : ["Alperen", "Zeynep"],
      ustaBob: savedShared.ustaBob && typeof savedShared.ustaBob === "object" ? savedShared.ustaBob : null,
      ankaraRadar: savedShared.ankaraRadar && typeof savedShared.ankaraRadar === "object"
        ? {
            keywords: Array.isArray(savedShared.ankaraRadar.keywords) ? savedShared.ankaraRadar.keywords : ["CSO Ada", "CerModern", "Devlet Tiyatroları", "IF Performance"],
            seenIds: Array.isArray(savedShared.ankaraRadar.seenIds) ? savedShared.ankaraRadar.seenIds : []
          }
        : { keywords: ["CSO Ada", "CerModern", "Devlet Tiyatroları", "IF Performance"], seenIds: [] }
    },
    meta: { ...base.meta, ...(saved.meta || {}) }
  };

  if (!Array.isArray(merged.films)) merged.films = [];
  if (!Array.isArray(merged.partnerFilms)) merged.partnerFilms = [];
  if (!Array.isArray(merged.personalNotes)) merged.personalNotes = [];
  if (!Array.isArray(merged.personalTasks)) merged.personalTasks = [];
  if (!Array.isArray(merged.bloodTests)) merged.bloodTests = [];
  if (!merged.curiosity || typeof merged.curiosity !== "object") {
    merged.curiosity = { date: "", cards: [], index: 0, favorites: [], topic: "Karışık" };
  } else {
    merged.curiosity = {
      date: String(merged.curiosity.date || ""),
      cards: Array.isArray(merged.curiosity.cards) ? merged.curiosity.cards : [],
      index: Number(merged.curiosity.index) || 0,
      favorites: Array.isArray(merged.curiosity.favorites) ? merged.curiosity.favorites : [],
      topic: String(merged.curiosity.topic || "Karışık")
    };
  }
  if (!Array.isArray(merged.places)) merged.places = [];
  if (savedSpor.targets && savedSpor.targets.Gym === undefined) {
    const legacyGym = (Number(savedSpor.targets.A) || 0) + (Number(savedSpor.targets.B) || 0);
    merged.spor.targets.Gym = legacyGym > 0 ? legacyGym : 2;
  }
  merged.places = merged.places.map(p => ({
    ...mekanDuzelt(p),
    status: p.status === "wishlist" ? "wishlist" : "visited",
    updatedAt: p.updatedAt || p.id || 0
  }));

  if (!Array.isArray(merged.config.hiddenModules)) merged.config.hiddenModules = [];
  if (merged.config.profile !== "alperen" && merged.config.profile !== "zeynep") {
    merged.config.profile = "alperen";
  }
  const validIds = new Set(NAV_MODULES.map(m => m.id));
  // Artık var olmayan sekmenin yerine boştaki ilk ekran gelir, kişinin öbür seçimleri kalır.
  if (Array.isArray(merged.config.bottomTabs)) merged.config.bottomTabs = merged.config.bottomTabs.map((id, _, l) => (validIds.has(id) ? id : ["liste", "beslenme", "spor", "mekan"].find(y => !l.includes(y))));
  if (!Array.isArray(merged.config.bottomTabs) || merged.config.bottomTabs.length !== 3 ||
      merged.config.bottomTabs.some(id => !validIds.has(id))) {
    merged.config.bottomTabs = ["spor", "liste", "mekan"];
  }
  merged.config.hiddenModules = merged.config.hiddenModules.filter(id => KARTLAR.some(k => k.id === id));
  return ayikla(merged);
}

export let state = (() => {
  try {
    const raw = localStorage.getItem("arslanlife_state");
    return normalizeState(raw ? JSON.parse(raw) : null);
  } catch {
    return normalizeState(null);
  }
})();

export function replaceState(newState) {
  state = normalizeState(newState);
  return saveLocal();
}

// Merak kartları kalktı: kaydedilen bilgiler Akış'taki Cep Kütüphanem'e taşınır. Taşınan varsa true döner.
const MERAK_TUR = { Bilim: "bilim", Uzay: "bilim", Tarih: "tarih", Teknoloji: "teknoloji", Ekonomi: "ekonomi" };
export function merakTasi() {
  const l = state.curiosity?.favorites || [];
  if (!l.length) return false;
  const eski = (state.akis.saved ||= []);
  l.forEach(k => {
    const id = `merak_${k.id}`;
    if (!k.title || eski.some(x => x.id === id)) return;
    eski.push({ id, category: MERAK_TUR[k.topic] || "ilginc", title: k.title, summary: k.body || "", why: k.takeaway || "", tags: [k.topic].filter(Boolean), source: "Merak kartı", savedAt: Date.parse(k.savedAt || "") || 0 });
  });
  state.curiosity = { date: "", cards: [], index: 0, favorites: [], topic: "Karışık" };
  saveLocal();
  return true;
}

export const kisiselVeriVar = () => [state.spor.history, state.spor.weights, state.spor.bodyLogs, state.films, state.music.favorites, state.ps5.games, state.personalNotes, state.personalTasks, state.bloodTests, state.jarvis?.messages, Object.keys(state.spor.nutrition.days || {})].some(l => l?.length);

// Telefon öbür kişinin profiline geçince önceki kişinin kişisel kayıtları karışmasın diye temizlenir; ortak kayıtlar kalır.
export function profileGec(p) {
  const bos = JSON.parse(JSON.stringify(DEFAULT_STATE));
  ["spor", "films", "partnerFilms", "filmSkipped", "filmPrefs", "music", "weather", "ps5", "personalNotes", "personalTasks", "bloodTests", "curiosity", "jarvis", "akis"].forEach(k => { state[k] = bos[k]; });
  ["partnerBeslenme", "partnerFavoriler", "partnerSanatci", "partnerNtfy", "partnerPush", "partnerSessiz", "partnerBildirimKapali", "partnerSporBas"].forEach(k => { delete state[k]; });
  Object.assign(state.meta, { personalUpdatedAt: 0, dirtyPersonal: false, lastWeeklySummary: null, lastScaleInboxSig: "", profilBekliyor: p, esit: {}, yedekten: 0 });
  Object.assign(state.config, { profile: p, bottomTabs: bos.config.bottomTabs, hiddenModules: [], ntfyTopic: "", webBildirim: false, bildirimKapali: [] });
  saveLocal();
}

// Yedek dosyası WhatsApp'tan ya da postayla gidebilir: anahtar, parola ve kilit bilgisi içine girmez.
const GIZLI_AYAR = ["firebaseRaw", "authEmail", "authPass", "tmdbKey", "omdbKey", "mdblistKey", "platKey", "tavilyKey", "mapsKey", "geminiKey", "ntfyTopic"];
export function yedekHazirla() {
  const y = JSON.parse(JSON.stringify(state));
  GIZLI_AYAR.forEach(k => { delete y.config[k]; });
  delete y.security;
  delete y.partnerNtfy;
  delete y.partnerPush;
  delete y.config.webBildirim;
  delete y.partnerSessiz;
  delete y.partnerBildirimKapali;
  delete y.partnerSporBas;
  if (y.shared) delete y.shared.ghControlPat;
  return y;
}
// Yüklenen yedek yalnız kayıtları değiştirir; bu telefonun anahtarları, profili ve kilidi yerinde kalır.
// Kişisel kayıtlar yedeğe döner ve açılışta buluttakinin yerine geçer (meta.yedekten). Ortak kayıtlar iki kişinindir:
// yalnız silinmiş ya da kaybolmuş olanlar geri gelir. Telefonda yer yoksa hiçbir şey değişmeden hata verir.
export function yedekYukle(y) {
  const onceki = state, kopya = JSON.stringify(state);
  if (!yaz("arslanlife_yedek_oncesi", kopya)) throw new Error("yer");
  const ayar = { ...(y.config || {}), profile: state.config.profile, room: state.config.room };
  GIZLI_AYAR.forEach(k => { ayar[k] = state.config[k]; });
  const bulutVar = Boolean((state.config.firebaseRaw || "").trim());
  const meta = { ...state.meta, dirtyShared: true, dirtyPersonal: true, yedekten: bulutVar ? Date.now() : 0, esit: {} };
  const shared = ortakGeriGetir(onceki.shared, y.shared || {}), places = listeGeriGetir(onceki.places, y.places || []);
  if (!replaceState({ ...y, shared, places, meta, config: ayar, security: state.security })) {
    state = onceki;
    saveLocal();
    throw new Error("yer");
  }
}

// Silinince kendiliğinden yeniden inen kopyalar. Kayıt, ayar ve park fotoğrafı bu listeye girmez.
const KOPYA = ["arslanlife_vizyon_tr_v2", "arslanlife_ankara_events", "arslanlife_gise", "arslanlife_ucak", "arslanlife_gemini_modeller"];
export const kopyaAnahtarlari = () => Object.keys(localStorage).filter(k => /^arslanlife_/.test(k) && (KOPYA.includes(k) || /_cache(_|$)/.test(k)));

// Yer doluysa önce yeniden inebilen kopyalar silinir. Yine olmazsa false döner; çağıran buluta göndermeye devam eder.
function yaz(anahtar, deger) {
  try { localStorage.setItem(anahtar, deger); return true; } catch {}
  try {
    kopyaAnahtarlari().forEach(k => localStorage.removeItem(k));
    localStorage.setItem(anahtar, deger);
    return true;
  } catch { return false; }
}

let yerDolu = false, yerHaberi = null;
export function yerDoluHaberi(f) { yerHaberi = f; if (yerDolu) f(); }
export function saveLocal() {
  const oldu = yaz("arslanlife_state", JSON.stringify(state));
  if (!oldu && !yerDolu) yerHaberi?.();
  yerDolu = !oldu;
  try { if (typeof document !== "undefined") document.dispatchEvent(new Event("arslan:kayit")); } catch {}
  return oldu;
}

export function profileDisplayName(p = state.config.profile) {
  return p === "zeynep" ? "Zeynep" : "Alperen";
}

export function partnerProfileId(p = state.config.profile) {
  return p === "zeynep" ? "alperen" : "zeynep";
}

export function todayISO() {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

export function currentMonthKey() {
  return todayISO().slice(0, 7);
}

export function daysUntil(isoDate) {
  if (!isoDate) return null;
  const now = new Date(todayISO() + "T00:00:00");
  const target = new Date(isoDate + "T00:00:00");
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target - now) / 86400000);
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
  const [, m, d] = iso.split("-");
  const months = ["Oca","Şub","Mar","Nis","May","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"];
  return `${Number(d)} ${months[Number(m) - 1] || ""}`;
}

const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
// Ekranda teknik tarih durmasın: "2026-12" Aralık 2026, "2027-07-11" 11 Temmuz 2027, "2026-W52" 21-27 Aralık olur.
export const ayAdi = (ay) => { const m = String(ay || "").match(/^(\d{4})-(\d{2})/); return m ? `${AYLAR[m[2] - 1] || ""} ${m[1]}` : String(ay || ""); };
export const uzunTarih = (iso) => { const m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${Number(m[3])} ${AYLAR[m[2] - 1]} ${m[1]}` : String(iso || ""); };
export function haftaAdi(hafta) {
  const m = String(hafta || "").match(/^(\d{4})-W(\d{2})$/);
  if (!m) return String(hafta || "");
  // ISO haftası: 4 Ocak her zaman birinci haftadadır.
  const p = new Date(Date.UTC(Number(m[1]), 0, 4)), son = new Date(p);
  p.setUTCDate(p.getUTCDate() - ((p.getUTCDay() + 6) % 7) + (Number(m[2]) - 1) * 7);
  son.setTime(p.getTime() + 6 * 86400000);
  const a = AYLAR[p.getUTCMonth()], b = AYLAR[son.getUTCMonth()];
  return `${p.getUTCDate()}${a === b ? "" : ` ${a}`}-${son.getUTCDate()} ${b}`;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// onclick içindeki tek tırnaklı değere konacak yazı: encodeURIComponent kesme işaretini kodlamaz ("Ocean's Eleven" düğmeyi bozar).
export const tirnakKod = (s) => encodeURIComponent(s).replace(/'/g, "%27");

export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = x => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(km) {
  if (km == null || Number.isNaN(km)) return "";
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

const TOMBSTONE_TTL_MS = 30 * 24 * 3600 * 1000; // 30 days

export function pruneTombstones(arr = []) {
  const cutoff = Date.now() - TOMBSTONE_TTL_MS;
  return (arr || []).filter(item => {
    if (!item) return false;
    if (!item.deleted) return true;
    const ts = Number(item.updatedAt || item.id || 0);
    return ts > cutoff;
  });
}

export function mergeById(localArr = [], cloudArr = []) {
  const map = new Map();
  const put = (item) => {
    if (!item || item.id == null) return;
    const key = String(item.id);
    const prev = map.get(key);
    const ts = Number(item.updatedAt || item.id || 0);
    const prevTs = prev ? Number(prev.updatedAt || prev.id || 0) : -1;
    if (!prev || ts >= prevTs) map.set(key, item);
  };
  (localArr || []).forEach(put);
  (cloudArr || []).forEach(put);
  return pruneTombstones(Array.from(map.values()));
}

// Kategori bütçesi: her kategorinin kendi zaman damgası budgets._z içinde durur. Böylece değişen ya da silinen çizgi buluttaki eskisine yenilmez.
export function butceYaz(butceler, kat, tutar, t = Date.now()) {
  const b = { ...(butceler || {}), _z: { ...(butceler?._z || {}), [kat]: t } };
  if (tutar > 0) b[kat] = tutar; else delete b[kat];
  return b;
}
export function mergeButce(yerel = {}, bulut = {}) {
  const zy = yerel?._z || {}, zb = bulut?._z || {}, z = {}, out = {};
  for (const k of new Set([...Object.keys(yerel || {}), ...Object.keys(bulut || {}), ...Object.keys(zy), ...Object.keys(zb)])) {
    if (k === "_z") continue;
    const a = zy[k] || 0, b = zb[k] || 0, kaynak = a > b ? yerel : b > a ? bulut : k in (bulut || {}) ? bulut : yerel;
    if (k in (kaynak || {})) out[k] = kaynak[k];
    if (a || b) z[k] = Math.max(a, b);
  }
  return Object.keys(z).length ? { ...out, _z: z } : out;
}

// Gezinin rezervasyon, plan ve bavul listeleri madde madde birleşir: iki telefon aynı geziye ekleme yapınca ikisi de kalır.
// Silinen maddenin kimliği trip.silinen içinde durur; geri alınan maddenin u damgası silmeden yenidir.
export function mergeTrips(yerel = [], bulut = []) {
  const y = new Map((yerel || []).filter(Boolean).map(t => [String(t.id), t]));
  const b = new Map((bulut || []).filter(Boolean).map(t => [String(t.id), t]));
  return mergeById(yerel, bulut).map(yeni => {
    const a = y.get(String(yeni.id)), c = b.get(String(yeni.id));
    if (!a || !c || a === c) return yeni;
    const eski = yeni === a ? c : a, silinen = { ...(eski.silinen || {}) };
    Object.entries(yeni.silinen || {}).forEach(([k, t]) => { silinen[k] = Math.max(t, silinen[k] || 0); });
    const out = Object.keys(silinen).length ? { ...yeni, silinen } : { ...yeni };
    for (const alan of ["bookings", "itinerary", "packing"]) {
      const m = new Map();
      for (const x of [...(yeni[alan] || []), ...(eski[alan] || [])]) {
        if (x?.id == null) continue;
        const onceki = m.get(String(x.id));
        if (!onceki || (x.u || 0) > (onceki.u || 0)) m.set(String(x.id), x);
      }
      out[alan] = [...m.values()].filter(x => !(silinen[String(x.id)] >= (x.u || 0)));
    }
    out.itinerary.sort((p, q) => (p.day - q.day) || String(p.time || "").localeCompare(String(q.time || "")));
    return out;
  });
}

export function mergeDateMap(localMap = {}, cloudMap = {}) {
  const keys = new Set([...Object.keys(localMap || {}), ...Object.keys(cloudMap || {})]);
  const out = {};
  keys.forEach(date => {
    const merged = mergeById(localMap?.[date] || [], cloudMap?.[date] || []);
    if (merged.length) out[date] = merged;
  });
  return out;
}
