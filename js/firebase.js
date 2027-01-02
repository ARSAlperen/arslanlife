// Lazy non-blocking Firebase SDK loader: app.js opens instantly even offline or on slow gstatic.com
let fbSdk = null;
let fbSdkPromise = null;
async function ensureFirebaseSdk() {
  if (fbSdk) return fbSdk;
  if (!fbSdkPromise) {
    fbSdkPromise = Promise.race([
      Promise.all([
        import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js"),
        import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js"),
        import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js")
      ]).then(([appMod, fsMod, authMod]) => {
        fbSdk = {
          initializeApp: appMod.initializeApp,
          getApps: appMod.getApps,
          deleteApp: appMod.deleteApp,
          getFirestore: fsMod.getFirestore,
          doc: fsMod.doc,
          setDoc: fsMod.setDoc,
          getDoc: fsMod.getDoc,
          getDocFromServer: fsMod.getDocFromServer,
          runTransaction: fsMod.runTransaction,
          writeBatch: fsMod.writeBatch,
          onSnapshot: fsMod.onSnapshot,
          collection: fsMod.collection,
          query: fsMod.query,
          orderBy: fsMod.orderBy,
          limit: fsMod.limit,
          getDocs: fsMod.getDocs,
          getAuth: authMod.getAuth,
          signInAnonymously: authMod.signInAnonymously,
          signInWithEmailAndPassword: authMod.signInWithEmailAndPassword
        };
        return fbSdk;
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("Firebase SDK zaman aşımı (12sn)")), 12000))
    ]).catch((err) => {
      fbSdkPromise = null;
      throw err;
    });
  }
  return fbSdkPromise;
}
import { filmOrtakBirlestir } from "./film-ortak.js?v=9.92.1";
import {
  state, DEFAULT_STATE, NAV_MODULES, KARTLAR, saveLocal, profileDisplayName, partnerProfileId,
  mergeById, mergeTrips, mergeButce, mergeDateMap, mekanDuzelt, merakTasi
} from "./state.js?v=9.92.1";
import { kisiselKarar, kisiselBirlestir, ozet } from "./kisisel-birlestir.js?v=9.92.1";
import { ayikla, arsivYolla } from "./suzgec.js?v=9.92.1";

let db = null;
let authUid = "";
let authError = "";
let authEmail = "";
let unsubRoom = null;
let unsubProfile = null;
let unsubPartner = null;
let unsubScaleInbox = null;
let profileSyncReady = false;
let sharedSyncReady = false;
let sharedPushTimer = null;
let personalPushTimer = null;
let sharedFlushing = false;
let sharedFlushAgain = false;
let kisiselSayac = 0;

let uiCallbacks = {
  onSharedUpdate: () => {},
  onPersonalUpdate: () => {},
  onPartnerUpdate: () => {},
  onScaleInbox: () => {},
  onUykuKutusu: () => {}
};

export function registerFirebaseCallbacks(cbs) {
  uiCallbacks = { ...uiCallbacks, ...cbs };
}

// Olay günlüğü gibi modüller için: bağlantı hazırsa { db, sdk, room }, değilse null.
export function getCloudHandles() {
  if (!db || !fbSdk) return null;
  return { db, sdk: fbSdk, room: getRoomCode() };
}

export function getRoomCode() {
  return (state.config.room || "ARSLAN").trim().replace(/\s+/g, "").toUpperCase();
}

export function parseFirebaseConfig(raw) {
  if (!raw || !raw.trim()) return { config: null, error: "Firebase Config alanı boş." };
  const cleaned = raw
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .trim();

  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return { config: null, error: "Süslü parantez { ... } bloğu bulunamadı." };
  let block = match[0];

  try {
    const parsed = JSON.parse(block);
    if (parsed && parsed.apiKey && parsed.projectId) return { config: parsed, error: null };
  } catch {}

  try {
    const normalized = block
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_, s) => `"${s.replace(/"/g, '\\"')}"`)
      .replace(/([{,]\s*)([a-zA-Z_$][\w$]*)(\s*:)/g, '$1"$2"$3')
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
  try { if (typeof document !== "undefined") document.dispatchEvent(new Event("arslan:bulut")); } catch {}
}


// Tarihli kayıtlarda yeni olan kazanır. silinen = { tarih: { ts, kg } }: silinen tartı diğer cihazdan geri gelmesin.
function mergeDatedRecords(localArr, cloudArr, silinen = {}) {
  const map = new Map();
  const zaman = (x) => Number(x.updatedAt || x.ts) || 0;
  (Array.isArray(cloudArr) ? cloudArr : []).forEach(x => {
    if (x && x.date) map.set(x.date, x);
  });
  (Array.isArray(localArr) ? localArr : []).forEach(x => {
    if (!x || !x.date) return;
    const prev = map.get(x.date);
    if (!prev || zaman(x) >= zaman(prev)) map.set(x.date, x);
  });
  return Array.from(map.values())
    .filter(x => !silinen[x.date] || zaman(x) > (Number(silinen[x.date].ts) || 0))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

function mergeSilinenTarti(a, b) {
  const out = { ...(a || {}) };
  Object.entries(b || {}).forEach(([k, v]) => { if (!out[k] || (Number(v?.ts) || 0) > (Number(out[k].ts) || 0)) out[k] = v; });
  return out;
}

// Çevrimdışı girilen öğün, uygulama yeniden açılınca buluttaki eski günle ezilmesin.
function mergeNutritionDays(localDays, cloudDays) {
  const out = { ...(cloudDays || {}) };
  Object.entries(localDays || {}).forEach(([iso, g]) => {
    const c = out[iso];
    if (!c) { out[iso] = g; return; }
    const ids = new Set((g.meals || []).map(m => m.id));
    out[iso] = { ...c, ...g, waterMl: Math.max(Number(c.waterMl) || 0, Number(g.waterMl) || 0), meals: [...(g.meals || []), ...(c.meals || []).filter(m => !ids.has(m.id))] };
  });
  return out;
}

// Akış'ın ortak kayıtları (tahmin, sofra konusu, ev haberi): iki telefon aynı günü kurarsa ilk yazılan soru geçerlidir,
// oylar ve notlar kişi kişi birleşir, kimse diğerininkini silmez.
export function akisOrtakBirlestir(a, b) {
  const m = new Map();
  [...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])].forEach(x => {
    if (!x?.id) return;
    const e = m.get(x.id);
    if (!e) { m.set(x.id, x); return; }
    const [ilk, son] = (x.createdAt || 0) < (e.createdAt || 0) ? [x, e] : [e, x], kisi = (alan) => {
      const o = { ...son[alan] };
      Object.entries(ilk[alan] || {}).forEach(([k, v]) => { if (!o[k] || (v?.ts || 0) >= (o[k].ts || 0)) o[k] = v; });
      return o;
    };
    const sonuc = [ilk.sonuc, son.sonuc].filter(Boolean).sort((p, q) => p.ts - q.ts)[0];
    m.set(x.id, { ...ilk, updatedAt: Math.max(ilk.updatedAt || 0, son.updatedAt || 0), ...(ilk.oy || son.oy ? { oy: kisi("oy") } : {}), ...(ilk.notlar || son.notlar ? { notlar: kisi("notlar") } : {}), ...(sonuc ? { sonuc } : {}) });
  });
  const l = [...m.values()].sort((p, q) => (q.createdAt || 0) - (p.createdAt || 0) || String(p.id).localeCompare(q.id));
  // Kalıcı olanlar (ev haberi, seçilen kapak) yıl sonu kitabına kalır; günlük oyun ve sorular kısa tutulur.
  const kalici = { muhabir: 120, kapak: 60, okudu: 3 }, say = {};
  return l.filter(x => { const k = kalici[x.tur] ? x.tur : "gunluk"; return (say[k] = (say[k] || 0) + 1) <= (kalici[k] || 90); });
}

// Haftalık nabız kişi kişi birleşir: iki telefon aynı anda yazsa da iki cevap da kalır.
export function nabizBirlestir(yerel, bulut) {
  const haftalar = new Map();
  for (const r of [...(yerel || []), ...(bulut || [])]) {
    if (!r?.week || r.deleted) continue;
    const h = haftalar.get(r.week);
    if (!h) { haftalar.set(r.week, { ...r, entries: { ...(r.entries || {}) } }); continue; }
    for (const [kisi, e] of Object.entries(r.entries || {})) {
      if (!h.entries[kisi] || (e.ts || 0) > (h.entries[kisi].ts || 0)) h.entries[kisi] = e;
    }
    if (String(r.id) < String(h.id)) h.id = r.id;
    h.updatedAt = Math.max(Number(h.updatedAt) || 0, Number(r.updatedAt) || 0);
  }
  return [...haftalar.values()].sort((a, b) => (a.week < b.week ? 1 : -1));
}

function mergeSharedPayload(cloudData) {
  if (!cloudData || typeof cloudData !== "object") return;
  if (Array.isArray(cloudData.places)) {
    state.places = mergeById(state.places, cloudData.places).map(p => ({
      ...mekanDuzelt(p),
      status: p.status === "wishlist" ? "wishlist" : "visited"
    }));
  }
  const cs = cloudData.shared || {};
  // Eski sürümler GitHub token'ını ortak odaya yazıyordu: buluttaki kopyayı temizlemek için yazma tetikle.
  if (cs.ghControlPat) state.meta.dirtyShared = true;
  state.shared.alisveris = mergeDateMap(state.shared.alisveris, cs.alisveris || {});
  state.shared.gorev = mergeDateMap(state.shared.gorev, cs.gorev || {});
  state.shared.backlog = mergeById(state.shared.backlog, cs.backlog || []);
  state.shared.routines = mergeById(state.shared.routines, cs.routines || []);
  state.shared.trips = mergeTrips(state.shared.trips, cs.trips || []);
  state.shared.bills = mergeById(state.shared.bills, cs.bills || []);
  state.shared.expenses = mergeById(state.shared.expenses || [], cs.expenses || []);
  if (cs.budgets && typeof cs.budgets === "object") {
    state.shared.budgets = mergeButce(state.shared.budgets, cs.budgets);
  }
  state.shared.vehicle = mergeById(state.shared.vehicle, cs.vehicle || []);
  state.shared.events = mergeById(state.shared.events, cs.events || []);
  state.shared.specialDays = mergeById(state.shared.specialDays || [], cs.specialDays || []);
  state.shared.timeCapsules = mergeById(state.shared.timeCapsules || [], cs.timeCapsules || []);
  state.shared.quickCards = mergeById(state.shared.quickCards || [], cs.quickCards || []);
  state.shared.priceWatch = mergeById(state.shared.priceWatch || [], cs.priceWatch || []);
  state.shared.errorLogs = mergeById(state.shared.errorLogs || [], cs.errorLogs || []).sort((a, b) => (b.ts || b.id || 0) - (a.ts || a.id || 0)).slice(0, 40);
  state.shared.books = mergeById(state.shared.books || [], cs.books || []);
  state.shared.akisShares = mergeById(state.shared.akisShares || [], cs.akisShares || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 30);
  if (cs.bookGoals && typeof cs.bookGoals === "object") {
    state.shared.bookGoals = { ...(state.shared.bookGoals || { alperen: 12, zeynep: 24 }), ...cs.bookGoals };
  }
  if (cs.smartHomeCare && typeof cs.smartHomeCare === "object") {
    state.shared.smartHomeCare = { ...(state.shared.smartHomeCare || {}), ...cs.smartHomeCare };
  }
  if (cs.customBarcodes && typeof cs.customBarcodes === "object") {
    const localBc = (state.shared.customBarcodes && typeof state.shared.customBarcodes === "object") ? state.shared.customBarcodes : {};
    const mergedBc = { ...localBc };
    for (const [code, item] of Object.entries(cs.customBarcodes)) {
      if (!item || typeof item !== "object") continue;
      const cur = mergedBc[code];
      if (!cur || (Number(item.updatedAt) || 0) >= (Number(cur.updatedAt) || 0)) {
        mergedBc[code] = item;
      }
    }
    state.shared.customBarcodes = mergedBc;
  }
  // Yemek planı tek parça kayıttır: son değiştiren geçerlidir.
  if ((Number(cs.yemekPlani?.updatedAt) || 0) > (Number(state.shared.yemekPlani?.updatedAt) || 0)) state.shared.yemekPlani = cs.yemekPlani;
  if ((Number(cs.aracKm?.updatedAt) || 0) > (Number(state.shared.aracKm?.updatedAt) || 0)) state.shared.aracKm = cs.aracKm;
  // Eski kayıtların bir kısmında updatedAt yok: zamanı diğer alanlardan okunur, yoksa en eski sayılır.
  const zamanli = (arr) => (Array.isArray(arr) ? arr : []).map(x => (x && !x.updatedAt ? { ...x, updatedAt: Number(x.ts || x.addedAt || x.createdAt) || Date.parse(x.ts) || 1 } : x));
  const birlestirYeni = (alan) => mergeById(zamanli(state.shared[alan]), zamanli(cs[alan]));
  const yeniOnce = (alan) => (a, b) => (Number(b[alan]) || Date.parse(b[alan]) || 0) - (Number(a[alan]) || Date.parse(a[alan]) || 0);
  state.shared.couplePlaylist = birlestirYeni("couplePlaylist").sort(yeniOnce("addedAt"));
  // Eşleşme oyunu: aynı turda iki kişinin oyları kişi kişi birleşir, biri diğerininkini silmez.
  const turlar = [state.shared.eslesme, cs.eslesme].map(l => (Array.isArray(l) ? l : []));
  state.shared.eslesme = mergeById(...turlar).map(o => {
    if (o.deleted) return o;
    const ayni = turlar.map(l => l.find(x => x?.id === o.id)).filter(Boolean);
    const oy = {};
    ayni.forEach(x => Object.entries(x.oy || {}).forEach(([kisi, v]) => { oy[kisi] = { ...(oy[kisi] || {}), ...v }; }));
    return { ...o, oy, ...(ayni.some(x => x.islendi) ? { islendi: true } : {}) };
  });
  state.shared.akisOrtak = akisOrtakBirlestir(state.shared.akisOrtak, cs.akisOrtak);
  state.shared.musicShares = birlestirYeni("musicShares").sort(yeniOnce("ts")).slice(0, 40);
  state.shared.filmShares = birlestirYeni("filmShares").sort(yeniOnce("createdAt")).slice(0, 40);
  state.shared.filmOrtak = filmOrtakBirlestir(state.shared.filmOrtak, cs.filmOrtak);
  state.shared.smartHomeActionLogs = birlestirYeni("smartHomeActionLogs").sort(yeniOnce("ts")).slice(0, 60);
  if (cs.ustaBob && Array.isArray(cs.ustaBob.projects)) {
    const ub = state.shared.ustaBob || {};
    const silinen = [...new Set([...(ub.silinen || []), ...(cs.ustaBob.silinen || [])])].slice(-50);
    const projects = mergeById(zamanli(ub.projects), zamanli(cs.ustaBob.projects)).filter(p => !silinen.includes(p.id)).map(p => {
      // Aynı işe iki telefondan yazılan mesajlar tarih sırasıyla birleşir.
      const m = new Map();
      [ub.projects, cs.ustaBob.projects].forEach(l => (l || []).filter(x => x?.id === p.id).forEach(x => (x.messages || []).forEach(y => m.set(`${y.ts}|${y.role}`, y))));
      return { ...p, messages: [...m.values()].sort((x, y) => (x.ts || 0) - (y.ts || 0)).slice(-60) };
    });
    // Açık sohbet seçimi bu telefona aittir.
    if (projects.length) state.shared.ustaBob = { ...cs.ustaBob, ...ub, projects, silinen };
  }
  if (cs.smartHomeTaskAcks && typeof cs.smartHomeTaskAcks === "object") {
    const onay = { ...(state.shared.smartHomeTaskAcks || {}) };
    Object.entries(cs.smartHomeTaskAcks).forEach(([k, v]) => {
      if (v && (Date.parse(v.doneAt) || 0) > (Date.parse(onay[k]?.doneAt) || 0)) onay[k] = v;
    });
    state.shared.smartHomeTaskAcks = onay;
  }
  state.shared.ogunKutusu = mergeById(state.shared.ogunKutusu || [], cs.ogunKutusu || []);
  state.shared.jarvisPosta = mergeById(state.shared.jarvisPosta || [], cs.jarvisPosta || []);
  state.shared.projeler = mergeById(state.shared.projeler || [], cs.projeler || []);
  state.shared.kisiler = mergeById(state.shared.kisiler || [], cs.kisiler || []);
  state.shared.gunDurum = mergeById(state.shared.gunDurum || [], cs.gunDurum || []);
  ["tarama", "aletler", "olayKalp", "araclar", "karar", "hal", "dunyam", "sehir", "sahne", "pazarlik", "pazarlikIstek", "dunya", "gizem", "gizemOy", "oyun", "evSohbet", "kutlama", "cerceve", "romanSayi", "yarimKare", "ziyaret", "sir", "miknatis", "tombala", "ikiAsci", "evNese", "lunaNot", "olcu", "zarf", "sehirSirri", "ustalik", "jarvisDil", "seriler", "gise", "kocan", "ucakAv", "bar"].forEach(k => { state.shared[k] = mergeById(state.shared[k] || [], cs[k] || []); });
  state.shared.macera = mergeById(state.shared.macera || [], cs.macera || []);
  state.shared.aksam = mergeById(state.shared.aksam || [], cs.aksam || []);
  state.shared.aksamOy = mergeById(state.shared.aksamOy || [], cs.aksamOy || []);
  state.shared.tarifler = mergeById(state.shared.tarifler || [], cs.tarifler || []);
  state.shared.medicines = mergeById(state.shared.medicines || [], cs.medicines || []);
  state.shared.plants = mergeById(state.shared.plants || [], cs.plants || []);
  state.shared.couplePulses = nabizBirlestir(state.shared.couplePulses, cs.couplePulses);
  state.shared.treasureHunts = mergeById(state.shared.treasureHunts || [], cs.treasureHunts || []);
  if (Array.isArray(cs.billWheelPeople) && cs.billWheelPeople.length) {
    state.shared.billWheelPeople = [...new Set([...(state.shared.billWheelPeople || []), ...cs.billWheelPeople])];
  }
  if (cs.ankaraRadar && typeof cs.ankaraRadar === "object") {
    state.shared.ankaraRadar = {
      keywords: Array.isArray(cs.ankaraRadar.keywords) ? cs.ankaraRadar.keywords : (state.shared.ankaraRadar?.keywords || []),
      seenIds: [...new Set([...(state.shared.ankaraRadar?.seenIds || []), ...(Array.isArray(cs.ankaraRadar.seenIds) ? cs.ankaraRadar.seenIds : [])])].slice(-200)
    };
  }
  if (Array.isArray(cs.customActivities) && cs.customActivities.length) {
    state.shared.customActivities = [...new Set([...(state.shared.customActivities || []), ...cs.customActivities])];
  }
  if (cs.parkingPin !== undefined) {
    const localTs = state.shared.parkingPin?.savedAt || 0;
    const cloudTs = cs.parkingPin?.savedAt || 0;
    if (cloudTs >= localTs) state.shared.parkingPin = cs.parkingPin;
  }

  for (const alan of ["reyonlar", "harcamaTurleri"]) {
    if (!cs[alan] || typeof cs[alan] !== "object") continue;
    const l = { ...(state.shared[alan] || {}) };
    Object.entries(cs[alan]).forEach(([k, v]) => { if (v?.r && (v.t || 0) >= (l[k]?.t || 0)) l[k] = v; });
    state.shared[alan] = l;
  }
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
  ayikla(state);
}


// ---- Bölümlü veri (Faz 0, aşama 3) ----
// Veri rooms/{room}/bolumler/{sahip}__{bolum} belgelerinde durur; her bölüm ayrı belge olduğu için hiçbiri 1 MB sınırına
// yaklaşmaz. Eski büyük belgeler (rooms/{room} ve profiles/{kişi}) artık büyümez: içlerindeki eski kopya dokunulmadan kalır,
// yalnız küçük alanlar (bildirim ayarları, Mi Scale kutusu, bolumlu işareti) yazılır. bolumlu: true taşıyan belgede okuma
// her zaman bölümlerden yapılır; bölümü olmayan alan eski kopyadan gelir (geri dönüş).
const bolumSon = {}; // bölüm kimliği -> buluttaki son değerin imzası (yazdığımız ya da dinleyiciden gelen)
let sonBolumler = {};
// Eski belge henüz bolumlu işaretini taşımıyorsa ilk yazımda bütün bölümler yeniden yazılır (geçiş anında hiçbir
// bölüm eski belgeden geride kalmasın).
const gecti = { oda: false, profil: false };
let bolumHata = "";
// Anahtar sırasından bağımsız, undefined/NaN'dan etkilenmeyen kıyas biçimi (Firestore anahtarları sıralı döndürür).
function kanonik(v) {
  if (Array.isArray(v)) return v.map(kanonik);
  if (v && typeof v === "object") {
    const o = {};
    for (const k of Object.keys(v).sort()) { if (v[k] !== undefined) o[k] = kanonik(v[k]); }
    return o;
  }
  if (typeof v === "number" && !Number.isFinite(v)) return null;
  return v === undefined ? null : v;
}
const imza = (v) => JSON.stringify(kanonik(v));
function bolumId(sahip, anahtar) { return `${sahip}__${anahtar}`; }
const bolumRef = (room, sahip, anahtar) => fbSdk.doc(db, "rooms", room, "bolumler", bolumId(sahip, anahtar));
// Buluttakinden farklı olan bölümler (ilk açılışta dinleyici gelmeden hepsi farklı sayılır; fazladan yazmak zarar vermez).
function degisenBolumler(room, sahip, bolumler, hepsi = false) {
  return Object.keys(bolumler).filter(k => bolumler[k] !== undefined && (hepsi || bolumSon[room + "/" + bolumId(sahip, k)] !== imza(bolumler[k])));
}
// Buluttan gelen kişisel kayıt telefondakinin üstüne yazmadan önce süzülür (js/kisisel-birlestir.js).
const KISISEL = ["spor", "films", "filmSkipped", "filmPrefs", "music", "weather", "ps5", "personalNotes", "personalTasks", "bloodTests", "curiosity", "akis", "jarvis"];
const KISISEL_AYAR = ["sessiz", "bildirimKapali", "appIcon", "bottomTabs", "hiddenModules"];
const degerOzeti = (v) => ozet(imza(v));
function kisiselSec(bulut) {
  const data = { ...bulut }, bulutOz = {}, birlesen = new Set();
  const bekleyen = !!state.meta.dirtyPersonal, yedek = !!state.meta.yedekten;
  for (const k of KISISEL) {
    if (data[k] === undefined || data[k] === null) continue;
    const c = degerOzeti(data[k]);
    const ne = yedek ? "yerel" : kisiselKarar(state.meta.esit?.[k], c, degerOzeti(state[k]), bekleyen);
    if (ne === "yerel") { delete data[k]; continue; }
    bulutOz[k] = c;
    if (ne === "birlestir") {
      if (bekleyen && typeof document !== "undefined") {
        try {
          document.dispatchEvent(new CustomEvent("arslan:cakisma", {
            detail: { alan: k, yerel: JSON.parse(JSON.stringify(state[k])), bulut: JSON.parse(JSON.stringify(data[k])), zaman: Date.now() }
          }));
        } catch {}
      }
      data[k] = kisiselBirlestir(state[k], data[k]);
      birlesen.add(k);
    }
  }
  if (bekleyen) KISISEL_AYAR.forEach(k => { delete data[k]; });
  return { data, bulutOz, birlesen };
}
function esitYaz(k, c, y) { state.meta.esit = { ...(state.meta.esit || {}), [k]: [c, y] }; }

// Kişisel bölümler tek seferde (hepsi ya da hiçbiri) yazılır. Hata fırlatır: çağıran kaydı kuyrukta tutar.
async function kisiselBolumYaz(room, sahip, bolumler, ts, hepsi = false) {
  const degisen = degisenBolumler(room, sahip, bolumler, hepsi);
  // Özetler yazımdan önce alınır: beklerken telefonda değişen kayıt "gönderildi" sayılmasın.
  const ozetler = Object.entries(bolumler).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, degerOzeti(v)]);
  const esitle = () => ozetler.forEach(([k, h]) => esitYaz(k, h, h));
  if (!degisen.length) { esitle(); return 0; }
  try {
    const batch = fbSdk.writeBatch(db);
    degisen.forEach(k => batch.set(bolumRef(room, sahip, k), { v: kanonik(bolumler[k]), sahip, bolum: k, updatedAt: ts }));
    await batch.commit();
    degisen.forEach(k => { bolumSon[room + "/" + bolumId(sahip, k)] = imza(bolumler[k]); });
    esitle();
    bolumHata = "";
    return degisen.length;
  } catch (e) {
    bolumHata = e.code || e.message || "hata";
    throw e;
  }
}

// Bölüm belgeleri ile cihazdaki veriyi karşılaştırır (Tanılama ekranı). Önce bekleyen kayıtlar gönderilir; kendisi yazmaz.
export async function verifySections() {
  if (!db || !fbSdk) return { ok: false, mesaj: "Bulut bağlı değil" };
  const room = getRoomCode();
  const profileId = state.config.profile || "alperen";
  try { await flushSharedNow(); await flushPersonalNow(); } catch {}
  const kontrol = [
    [profileId, { spor: state.spor, films: state.films, music: state.music, ps5: state.ps5, personalNotes: state.personalNotes || [], personalTasks: state.personalTasks || [], bloodTests: state.bloodTests || [], akis: state.akis || null, jarvis: state.jarvis || null }],
    ["ortak", { places: state.places, ...state.shared, ghControlPat: "" }]
  ];
  let esit = 0, farkli = 0, yok = 0;
  const farkAdlari = [];
  try {
    for (const [sahip, bolumler] of kontrol) {
      for (const [anahtar, deger] of Object.entries(bolumler)) {
        if (deger === undefined) continue;
        const snap = await fbSdk.getDoc(bolumRef(room, sahip, anahtar));
        if (!snap.exists()) { yok++; continue; }
        if (imza(snap.data().v) === imza(deger)) esit++; else { farkli++; farkAdlari.push(`${sahip}/${anahtar}`); }
      }
    }
  } catch (e) { return { ok: false, mesaj: e.code || e.message }; }
  return { ok: true, esit, farkli, yok, mesaj: `Bölümler: ${esit} eşit, ${farkli} farklı, ${yok} eksik${farkAdlari.length ? " (" + farkAdlari.join(", ") + ")" : ""}${bolumHata ? " • yazma hatası: " + bolumHata : ""}` };
}

// Buluttaki kişisel veri ilk kez okunmadan arka plan işleri kişisel kayda yazmasın (eski yerel veri buluta gitmesin).
export function profilHazir() {
  return !(state.config.firebaseRaw || "").trim() || profileSyncReady;
}

export const bolumYazmaHatasi = () => bolumHata;

// Ortak kayıt buluttan en az bir kez okundu mu? Eski yerel kopya üzerinden toplu taşıma yapılmasın.
export function ortakHazir() {
  return !(state.config.firebaseRaw || "").trim() || sharedSyncReady;
}

// GitHub betiklerinin yazdığı, herkese açık depoya konmayan tarama sonuçları (rooms/{oda}/radar/{ad}).
// Bulut bağlanmadan radarOku hep boş döner; açılışta okuyan bölüm bağlantıdan sonra yeniden okumalı.
export const radarOku = async (ad) => (await radarBak(ad)).veri;
// Boş dönmenin nedeni gereken yer için: hata "" ise belge gerçekten okundu (yoksa veri null).
export async function radarBak(ad) {
  if (!db || !fbSdk) return { veri: null, hata: "kapali" };
  try {
    const s = await fbSdk.getDoc(fbSdk.doc(db, "rooms", getRoomCode(), "radar", ad));
    return { veri: s.exists() ? s.data() : null, hata: "" };
  } catch (e) { return { veri: null, hata: String(e?.code || e?.message || "hata").slice(0, 60) }; }
}

export async function radarYaz(ad, veri) {
  if (!db || !fbSdk || window.__arslanTarama) return false;
  try { await fbSdk.setDoc(fbSdk.doc(db, "rooms", getRoomCode(), "radar", ad), veri); return true; } catch (e) { console.warn("Buluta yazılamadı:", ad, e?.code || e); return false; }
}

async function flushSharedNow() {
  if (!db) return { ok: false, error: "Bulut bağlı değil (Yerel Mod)." };
  if (navigator.onLine === false) {
    state.meta.dirtyShared = true;
    saveLocal();
    updateSyncBadge("offline", `Çevrimdışı (Kuyrukta) • ${profileDisplayName()}`);
    return { ok: false, error: "Çevrimdışı" };
  }
  if (sharedFlushing) {
    sharedFlushAgain = true;
    return { ok: true, queued: true };
  }
  sharedFlushing = true;
  const room = getRoomCode();
  const now = Date.now();
  state.meta.sharedUpdatedAt = now;
  saveLocal();
  try {
    if (!fbSdk) return;
    const roomRef = fbSdk.doc(db, "rooms", room);
    // GitHub token'ı asla buluta yazılmaz.
    const ortakVeri = () => { const { ghControlPat: _p, ...shared } = state.shared; return { places: state.places, ...shared }; };
    const adaylar = degisenBolumler(room, "ortak", ortakVeri(), !gecti.oda);
    // Okuma, birleştirme ve yazma tek işlemdir: değişen bölümler buluttan okunur, eşin yazdığıyla birleşir, sonra yazılır.
    // Arada eş aynı bölüme yazarsa Firestore işlemi baştan okutur, kimse diğerinin kaydını ezmez.
    if (adaylar.length) {
      const yazilan = await fbSdk.runTransaction(db, async (tx) => {
        const [oda, ...snaps] = await Promise.all([tx.get(roomRef), ...adaylar.map(k => tx.get(bolumRef(room, "ortak", k)))]);
        // Geçiş anı: eski belge son kez birleşir, ondaki her şey bölümlere taşınır.
        if (oda.exists() && !oda.data().bolumlu) mergeSharedPayload(oda.data());
        const bulut = { shared: {} };
        snaps.forEach((s, i) => {
          if (!s.exists()) return;
          if (adaylar[i] === "places") bulut.places = s.data().v; else bulut.shared[adaylar[i]] = s.data().v;
        });
        mergeSharedPayload(bulut);
        const veri = ortakVeri();
        const out = {};
        adaylar.forEach(k => {
          if (veri[k] === undefined) return;
          out[k] = veri[k];
          tx.set(bolumRef(room, "ortak", k), { v: kanonik(veri[k]), sahip: "ortak", bolum: k, updatedAt: now });
        });
        // Eski büyük belge artık büyümez; yalnız "okuma bölümlerden" işareti bir kez yazılır.
        if (!oda.exists() || !oda.data().bolumlu) tx.set(roomRef, { bolumlu: true }, { merge: true });
        return out;
      });
      Object.entries(yazilan).forEach(([k, v]) => { bolumSon[room + "/" + bolumId("ortak", k)] = imza(v); });
      gecti.oda = true;
      bolumHata = "";
    }
    state.meta.dirtyShared = false;
    saveLocal();
    updateSyncBadge("online", "Bulut");
    return { ok: true };
  } catch (e) {
    console.error("Shared push error:", e);
    bolumHata = e.code || e.message || "hata";
    state.meta.dirtyShared = true;
    saveLocal();
    updateSyncBadge("error", `Yazma Hatası (${e.code || "izin"})`);
    return { ok: false, error: e.message || e.code };
  } finally {
    sharedFlushing = false;
    if (sharedFlushAgain) {
      sharedFlushAgain = false;
      setTimeout(() => { flushSharedNow(); }, 80);
    }
  }
}

// Eski profil belgesine yazılmaya devam eden küçük alanlar (scripts/bildirim.py, akis_takip.py ve eşin telefonu okur).
const PROFIL_KUCUK = ["bottomTabs", "hiddenModules", "appIcon", "ntfyTopic", "webBildirim", "sessiz", "bildirimKapali", "lastWeeklySummary"];

async function flushPersonalNow() {
  if (!db) return { ok: false, error: "Bulut bağlı değil." };
  if (navigator.onLine === false) {
    state.meta.dirtyPersonal = true;
    saveLocal();
    return { ok: false, error: "Çevrimdışı" };
  }
  // Profil yeni değişti ve bulut kaydı daha okunmadı: boş kayıt öbür kişinin verisinin üstüne yazılmasın.
  if (state.meta.profilBekliyor) {
    state.meta.dirtyPersonal = true;
    saveLocal();
    return { ok: false, error: "Profil buluttan okunuyor, birazdan tekrar dene." };
  }
  // Bulut bir kez okunmadan yazılmaz: başka cihazda değişen kayıt görülmeden ezilmesin. Okununca kuyruk gider.
  if (!profileSyncReady) {
    state.meta.dirtyPersonal = true;
    saveLocal();
    return { ok: false, error: "Profil buluttan okunuyor, birazdan tekrar dene." };
  }
  const sayac = kisiselSayac;
  const room = getRoomCode();
  const profileId = state.config.profile || "alperen";
  const now = Date.now();
  state.meta.personalUpdatedAt = now;
  saveLocal();
  try {
    if (!fbSdk) return;
    const personalPayload = {
      spor: state.spor,
      films: state.films,
          filmSkipped: state.filmSkipped || [],
      filmPrefs: state.filmPrefs || { ownedPlatforms: [], lastRecs: [], lastRecTitle: "", recHistory: [], disliked: [] },
      music: state.music,
      weather: state.weather,
      ps5: state.ps5,
      personalNotes: state.personalNotes || [],
      personalTasks: state.personalTasks || [],
      bloodTests: state.bloodTests || [],
      curiosity: state.curiosity || { date: "", cards: [], index: 0, favorites: [], topic: "Karışık" },
      akis: state.akis || null,
      jarvis: state.jarvis || null,
      bottomTabs: state.config.bottomTabs,
      hiddenModules: state.config.hiddenModules || [],
      appIcon: state.config.appIcon || "japonya",
      // Bildirimi kapatan telefonun kanalı buluta boş gider: sunucu ve eş de göndermez.
      ntfyTopic: state.config.ntfyEnabled === false ? "" : state.config.ntfyTopic || "",
      webBildirim: Boolean(state.config.webBildirim),
      sessiz: state.config.sessiz || null,
      bildirimKapali: state.config.bildirimKapali || [],
      lastWeeklySummary: state.meta.lastWeeklySummary || null,
      updatedAt: now
    };
    const { updatedAt: _u, ...personalSections } = personalPayload;
    // Önce bölümler (tek seferde); başarısız olursa kayıt kuyrukta kalır, eski belgeye de dokunulmaz.
    await kisiselBolumYaz(room, profileId, personalSections, now, !gecti.profil);
    // Eski profil belgesine yalnız küçük alanlar gider: GitHub betikleri ve Mi Scale kestirmesi bunları buradan okur.
    // Büyük alanların (spor, akış, JARVIS ...) eski kopyası belgede dokunulmadan kalır ama artık büyümez.
    const kucuk = {};
    PROFIL_KUCUK.forEach(k => { if (personalPayload[k] !== undefined) kucuk[k] = personalPayload[k]; });
    await fbSdk.setDoc(fbSdk.doc(db, "rooms", room, "profiles", profileId), { ...kucuk, bolumlu: true, updatedAt: now }, { merge: true });
    gecti.profil = true;
    // Yazım sürerken yeni kayıt girildiyse kuyruk işareti durur.
    if (sayac === kisiselSayac) { state.meta.dirtyPersonal = false; state.meta.yedekten = 0; }
    saveLocal();
    return { ok: true };
  } catch (e) {
    console.error("Personal push error:", e);
    state.meta.dirtyPersonal = true;
    saveLocal();
    return { ok: false, error: e.message || e.code };
  }
}

// Uygulama taraması ekranları çizerken buluta bir şey yazılmaz; çizim dışından gelen istek tarama bitince gönderilir.
function taramaTutar(ne) {
  const t = window.__arslanTarama;
  if (!t) return false;
  if (!t.ciziyor) t.bekleyen.add(ne);
  return true;
}

// 500ms debounced by default to batch rapid clicks & save Firestore quota
export function pushSharedToCloud(immediate = false) {
  if (taramaTutar("ortak")) return Promise.resolve({ ok: true, queued: true });
  state.meta.dirtyShared = true;
  saveLocal();
  if (immediate) {
    clearTimeout(sharedPushTimer);
    return flushSharedNow();
  }
  clearTimeout(sharedPushTimer);
  sharedPushTimer = setTimeout(() => { flushSharedNow(); }, 500);
  return Promise.resolve({ ok: true, queued: true });
}

export function pushPersonalToCloud(immediate = false) {
  if (taramaTutar("kisisel")) return Promise.resolve({ ok: true, queued: true });
  kisiselSayac++;
  state.meta.dirtyPersonal = true;
  saveLocal();
  if (immediate) {
    clearTimeout(personalPushTimer);
    return flushPersonalNow();
  }
  clearTimeout(personalPushTimer);
  personalPushTimer = setTimeout(() => { flushPersonalNow(); }, 500);
  return Promise.resolve({ ok: true, queued: true });
}

// Flush offline queue automatically when connectivity returns
let onlineListenerBound = false;
let oyunIsle = null, oyunOkunuyor = false;
export async function oyunTazele() {
  if (!oyunIsle || oyunOkunuyor || navigator.onLine === false) return;
  oyunOkunuyor = true;
  try { await oyunIsle(); } catch (e) { console.warn("Oyun kaydı tazelenemedi:", e?.code || e); } finally { oyunOkunuyor = false; }
}
let ortakIsle = null; // buluttan gelen ortak kaydı işler (initFirebase kurar)
let sonTazeleme = 0;
let esKayitSaat = 0;
// iPhone arka plandaki uygulamanın canlı bağlantısını koparır; ekrana dönünce ortak kayıt bir kez elden okunur.
async function ortakTazele() {
  if (!db || !fbSdk || !ortakIsle || navigator.onLine === false || Date.now() - sonTazeleme < 30000) return;
  sonTazeleme = Date.now();
  try { await ortakIsle(); } catch (e) { console.warn("Ortak kayıt tazelenemedi:", e?.code || e); }
}
function bindOnlineListener() {
  if (onlineListenerBound) return;
  onlineListenerBound = true;
  document.addEventListener("visibilitychange", () => { if (!document.hidden) ortakTazele(); });
  window.addEventListener("online", () => {
    if (!db) return;
    if (state.meta.dirtyShared) flushSharedNow();
    if (state.meta.dirtyPersonal) flushPersonalNow();
  });
}

export async function initFirebase() {
  bindOnlineListener();
  if (unsubRoom) { unsubRoom(); unsubRoom = null; }
  if (unsubProfile) { unsubProfile(); unsubProfile = null; }
  if (unsubPartner) { unsubPartner(); unsubPartner = null; }
  if (unsubScaleInbox) { unsubScaleInbox(); unsubScaleInbox = null; }
  db = null;
  ortakIsle = null;
  oyunIsle = null;
  gecti.oda = false; gecti.profil = false;
  profileSyncReady = false;
  sharedSyncReady = false;

  const { config: cfg, error } = parseFirebaseConfig(state.config.firebaseRaw);
  if (!cfg) {
    updateSyncBadge("offline", `Yerel Mod • ${profileDisplayName()}`);
    if (state.config.firebaseRaw && state.config.firebaseRaw.trim()) {
      updateSyncBadge("error", `Config Hatası • ${profileDisplayName()}`);
    }
    return { ok: false, error };
  }

  try {
    const sdk = await ensureFirebaseSdk();
    const existing = sdk.getApps();
    for (const app of existing) await sdk.deleteApp(app);
    const app = sdk.initializeApp(cfg);
    db = sdk.getFirestore(app);

    // Anonim Firebase girişi: Firestore isteklerine kimlik ekler. Konsolda Anonymous
    // sağlayıcısı kapalıysa eski (kimliksiz) davranışla devam edilir; kurallar
    // kimlik istemeye başlamadan önce bu cihazın UID'si Tanılama ekranında görünür.
    authUid = "";
    authError = "";
    authEmail = "";
    const auth = sdk.getAuth(app);
    // Kalıcı giriş: Ayarlar'daki e-posta + parola ile giriş yapılırsa kimlik (UID) telefon
    // değişse, uygulama silinse ya da önbellek temizlense bile aynı kalır.
    const girisEposta = (state.config.authEmail || "").trim();
    const girisParola = state.config.authPass || "";
    if (girisEposta && girisParola) {
      try {
        const cred = await sdk.signInWithEmailAndPassword(auth, girisEposta, girisParola);
        authUid = cred?.user?.uid || "";
        authEmail = cred?.user?.email || girisEposta;
      } catch (e) {
        authError = (e?.code || e?.message || "auth_error") + " (e-posta girişi)";
        console.warn("E-posta ile giriş yapılamadı:", authError);
      }
    }
    if (!authUid) {
      try {
        const cred = await sdk.signInAnonymously(auth);
        authUid = cred?.user?.uid || "";
      } catch (e) {
        authError = authError || e?.code || e?.message || "auth_error";
        console.warn("Anonim Firebase girişi yapılamadı:", authError);
      }
    }

    const room = getRoomCode();
    const profileId = state.config.profile || "alperen";
    const partnerId = partnerProfileId(profileId);

    updateSyncBadge("offline", "Bulut");

    const roomCb = (snap) => {
      updateSyncBadge("online", "Bulut");
      if (snap.metadata && snap.metadata.hasPendingWrites) return;
      sharedSyncReady = true;
      if (snap.exists()) {
        mergeSharedPayload(snap.data());
        saveLocal();
        uiCallbacks.onSharedUpdate();
        if (state.meta.dirtyShared) flushSharedNow();
      } else {
        const hasShared = state.places.length ||
          Object.keys(state.shared.alisveris).length ||
          Object.keys(state.shared.gorev).length ||
          state.shared.backlog.length ||
          state.shared.routines.length ||
          state.shared.trips.length ||
          state.shared.bills.length ||
          (state.shared.expenses && state.shared.expenses.length) ||
          state.shared.vehicle.length ||
          state.shared.events.length;
        if (hasShared) flushSharedNow();
      }
    };
    const roomErr = (err) => {
      console.error("Room snapshot error:", err);
      updateSyncBadge("error", `Bulut Hatası (${err.code || "izin"})`);
    };

    const profileCb = (snap) => {
      if (snap.metadata && snap.metadata.hasPendingWrites) return;
      // İnternet yokken gelen "kayıt yok" cevabı okuma sayılmaz.
      if (snap.metadata?.fromCache && !snap.exists()) return;
      const profilYeni = Boolean(state.meta.profilBekliyor);
      state.meta.profilBekliyor = "";
      if (snap.exists()) {
        const data = snap.data();
        const cloudTs = data.updatedAt || 0;
        const localTs = state.meta.personalUpdatedAt || 0;
        if (cloudTs > localTs || !profileSyncReady || profilYeni) {
          const { data: gelen, bulutOz, birlesen } = kisiselSec(snap.data());
          {
          const data = gelen;
          if (data.spor) {
            const cloudNut = data.spor.nutrition || {};
            const yerelNut = state.spor?.nutrition || {};
            const bekleyen = !!state.meta.dirtyPersonal;
            const silinen = mergeSilinenTarti(state.spor?.silinenTarti, data.spor.silinenTarti);
            state.spor = {
              targets: { ...DEFAULT_STATE.spor.targets, ...(data.spor.targets || {}) },
              history: Array.isArray(data.spor.history) ? data.spor.history : [],
              activeSession: data.spor.activeSession || null,
              weights: mergeDatedRecords(state.spor?.weights, data.spor.weights, silinen),
              bodyLogs: mergeDatedRecords(state.spor?.bodyLogs, data.spor.bodyLogs, silinen),
              silinenTarti: silinen,
              tartiUyari: [state.spor?.tartiUyari, data.spor.tartiUyari].filter(Boolean).sort((a, b) => b.ts - a.ts)[0] || null,
              profileGoal: data.spor.profileGoal && typeof data.spor.profileGoal === "object" ? data.spor.profileGoal : (state.spor?.profileGoal || null),
              sleep: data.spor.sleep && typeof data.spor.sleep === "object" ? data.spor.sleep : (state.spor?.sleep || { targetHours: 7.5, lastActiveAt: null, logs: {} }),
              measurements: Array.isArray(data.spor.measurements) ? data.spor.measurements : [],
              timerMuted: !!data.spor.timerMuted,
              coach: data.spor.coach && typeof data.spor.coach === "object" ? data.spor.coach : (state.spor?.coach || null),
              coachChat: Array.isArray(data.spor.coachChat) ? data.spor.coachChat : (state.spor?.coachChat || []),
              nutrition: {
                targets: { ...DEFAULT_STATE.spor.nutrition.targets, ...(cloudNut.targets || {}) },
                days: bekleyen ? mergeNutritionDays(yerelNut.days, cloudNut.days) : (cloudNut.days && typeof cloudNut.days === "object" ? cloudNut.days : {}),
                favorites: Array.isArray(cloudNut.favorites) ? cloudNut.favorites : [],
                miaChat: Array.isArray(cloudNut.miaChat) ? cloudNut.miaChat : (yerelNut.miaChat || [])
              }
            };
          }
          if (Array.isArray(data.films)) state.films = data.films.map(f => ({ ...f, myRate: Number(f.myRate) > 5 ? Math.max(1, Math.min(5, Math.round(Number(f.myRate) / 2))) : (Number(f.myRate) || 0) }));
      if (Array.isArray(data.filmSkipped)) state.filmSkipped = data.filmSkipped;
          if (data.filmPrefs && typeof data.filmPrefs === "object") state.filmPrefs = { ownedPlatforms: [], lastRecs: [], lastRecTitle: "", recHistory: [], disliked: [], ...data.filmPrefs };
          if (data.music) {
            state.music = {
              ...data.music,
              favorites: Array.isArray(data.music.favorites) ? data.music.favorites : [],
              disliked: Array.isArray(data.music.disliked) ? data.music.disliked : (state.music?.disliked || []),
              history: Array.isArray(data.music.history) ? data.music.history : (state.music?.history || []),
              savedPlaylists: Array.isArray(data.music.savedPlaylists) ? data.music.savedPlaylists : (state.music?.savedPlaylists || []),
              lastRecs: Array.isArray(data.music.lastRecs) ? data.music.lastRecs : [],
              lastPlaylistTitle: String(data.music.lastPlaylistTitle || state.music?.lastPlaylistTitle || "")
            };
          }
          if (data.akis && typeof data.akis === "object") {
            state.akis = { ...state.akis, ...data.akis };
          }
          if (data.jarvis && typeof data.jarvis === "object") {
            state.jarvis = { memory: "", messages: [], notlar: [], autoSpeak: false, ...data.jarvis };
          }
          if (data.weather && typeof data.weather === "object") {
            state.weather = {
              locations: Array.isArray(data.weather.locations) ? data.weather.locations : [],
              selectedId: data.weather.selectedId || "gps",
              lastGps: data.weather.lastGps || null
            };
          }
          if (data.ps5 && typeof data.ps5 === "object") {
            state.ps5 = {
              games: Array.isArray(data.ps5.games) ? data.ps5.games : [],
              ignored: Array.isArray(data.ps5.ignored) ? data.ps5.ignored : [],
              releases: Array.isArray(data.ps5.releases) ? data.ps5.releases : (state.ps5?.releases || []),
              oynanan: Array.isArray(data.ps5.oynanan) ? data.ps5.oynanan : (state.ps5?.oynanan || []),
              gec: Array.isArray(data.ps5.gec) ? data.ps5.gec : (state.ps5?.gec || []),
              ...Object.fromEntries(["kayit", "plusAl", "aksam", "ayar", "kupa"].map(k => [k, data.ps5[k] && typeof data.ps5[k] === "object" ? data.ps5[k] : (state.ps5?.[k] || {})]))
            };
          }
          if (Array.isArray(data.personalNotes)) state.personalNotes = data.personalNotes;
          if (Array.isArray(data.personalTasks)) state.personalTasks = data.personalTasks;
          if (Array.isArray(data.bloodTests)) state.bloodTests = data.bloodTests;
          if (data.curiosity && typeof data.curiosity === "object") {
            state.curiosity = {
              date: String(data.curiosity.date || ""),
              cards: Array.isArray(data.curiosity.cards) ? data.curiosity.cards : [],
              index: Number(data.curiosity.index) || 0,
              favorites: Array.isArray(data.curiosity.favorites) ? data.curiosity.favorites : [],
              topic: String(data.curiosity.topic || "Karışık")
            };
          }
          if (merakTasi()) state.meta.dirtyPersonal = true;
          if (data.sessiz && typeof data.sessiz === "object") state.config.sessiz = data.sessiz;
          if (Array.isArray(data.bildirimKapali)) state.config.bildirimKapali = data.bildirimKapali;
          if (data.ntfyTopic && !state.config.ntfyTopic) state.config.ntfyTopic = data.ntfyTopic;
          if (data.appIcon === "japonya" || data.appIcon === "retro") {
            state.config.appIcon = data.appIcon;
          }
          if (Array.isArray(data.bottomTabs) && data.bottomTabs.length === 3) {
            state.config.bottomTabs = data.bottomTabs;
          }
          if (Array.isArray(data.hiddenModules)) {
            state.config.hiddenModules = data.hiddenModules;
          }
          if (data.lastWeeklySummary) state.meta.lastWeeklySummary = data.lastWeeklySummary;
          state.meta.personalUpdatedAt = cloudTs;
          const gecerli = new Set(NAV_MODULES.map(m => m.id));
          state.config.bottomTabs = state.config.bottomTabs.map((id, _, l) => (gecerli.has(id) ? id : ["liste", "beslenme", "spor", "mekan"].find(y => !l.includes(y))));
          state.config.hiddenModules = (state.config.hiddenModules || []).filter(id => KARTLAR.some(k => k.id === id));
          ayikla(state);
          // Birleşen bölüm henüz bulutta değil: telefon özeti boş bırakılır ki gönderilene kadar "değişmiş" sayılsın.
          Object.entries(bulutOz).forEach(([k, c]) => esitYaz(k, c, birlesen.has(k) ? "" : degerOzeti(state[k])));
          }
          saveLocal();
          uiCallbacks.onPersonalUpdate();
        }
        // Check silent background scale fields (w, f, l) written via Firestore REST PATCH on this profile doc
        const scaleW = String(data.w || "").trim();
        const scaleF = String(data.f || "").trim();
        const scaleL = String(data.l || "").trim();
        const kutu = String(data.batch || "").trim(), uykuMu = /^uyku\|/i.test(kutu), scaleBatch = uykuMu ? "" : kutu;
        // Uyku kestirmesi aynı kutuya "uyku|başlangıç|bitiş" yazar; kural dosyası yalnız bu dört alana izin verir.
        if (uykuMu && state.meta?.sonUykuKutusu !== kutu) {
          state.meta.sonUykuKutusu = kutu;
          try { uiCallbacks.onUykuKutusu(kutu); } catch (e) { console.warn("onUykuKutusu error:", e); }
        }
        if (scaleW || scaleBatch) {
          const sig = `${scaleW}|${scaleF}|${scaleL}|${scaleBatch}`;
          if (state.meta?.lastScaleInboxSig !== sig) {
            try {
              uiCallbacks.onScaleInbox({ w: scaleW, f: scaleF, l: scaleL, batch: scaleBatch, sig });
            } catch (e) {
              console.warn("onScaleInbox error:", e);
            }
          }
        }
      } else {
        const hasLocalData = (state.spor.history && state.spor.history.length > 0) ||
          (state.spor.weights && state.spor.weights.length > 0) ||
          (state.films && state.films.length > 0) ||
          (state.music.favorites && state.music.favorites.length > 0) ||
          (state.ps5 && Array.isArray(state.ps5.games) && state.ps5.games.length > 0) ||
          (state.personalNotes && state.personalNotes.length > 0) ||
          (state.personalTasks && state.personalTasks.length > 0);
        if (hasLocalData) state.meta.dirtyPersonal = true; // aşağıda gönderilir
      }
      const hadPendingLocal = !!state.meta.dirtyPersonal;

      profileSyncReady = true;
      arsivYolla(profileId, radarYaz).catch(() => {});
      uiCallbacks.onProfileReady?.();

      if (hadPendingLocal) {

        setTimeout(() => { flushPersonalNow(); }, 150);

      }
      if (state.meta.dirtyPersonal) flushPersonalNow();
    };
    const profileErr = (err) => {
      console.warn("Profile subcollection error:", err);
    };

    const partnerCb = (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        state.partnerFilms = Array.isArray(data.films) ? data.films : [];
        state.partnerNtfy = String(data.ntfyTopic || "");
        state.partnerPush = Boolean(data.webBildirim);
        state.partnerSessiz = data.sessiz || null;
        state.partnerBildirimKapali = data.bildirimKapali || [];
        state.partnerSporBas = Number(data.spor?.activeSession?.startedAt) || 0;
        state.partnerFavoriler = (Array.isArray(data.music?.favorites) ? data.music.favorites : []).slice(0, 40).map(t => ({ title: t.title || "", artist: t.artist || "" }));
        state.partnerSanatci = (Array.isArray(data.music?.konserTakip) ? data.music.konserTakip : []).map(String).slice(0, 12); // eşin sevdiği adlar, Gişe onun zevkini de bilsin
        // Ortak yemek planı eşin hedefine ve son günlerine de bakar (js/mutfak.js).
        const nb = data.spor?.nutrition || {};
        state.partnerBeslenme = {
          targets: nb.targets || null, profileGoal: data.spor?.profileGoal || null,
          days: Object.fromEntries(Object.entries(nb.days || {}).sort().slice(-9).map(([g, d]) => [g, { meals: d?.meals || [] }]))
        };
      } else {
        state.partnerFilms = [];
        state.partnerBeslenme = null;
        state.partnerFavoriler = [];
        state.partnerSanatci = [];
      }
      // Yeni gelen yalnız eşin alanlarıdır; süzgeç onlara uygulanır, kalan kayıt zaten süzülmüştür.
      const { partnerFilms, partnerBeslenme, partnerFavoriler, partnerSanatci } = state;
      Object.assign(state, ayikla({ partnerFilms, partnerBeslenme, partnerFavoriler, partnerSanatci }));
      clearTimeout(esKayitSaat);
      esKayitSaat = setTimeout(saveLocal, 1500); // eşin kaydı bulutta durur, yerel kopyası acele yazılmaz
      uiCallbacks.onPartnerUpdate();
    };
    const partnerErr = (err) => {
      console.warn("Partner profile read warning:", err);
    };

    // Aşama 2: veri bölüm belgelerinden okunur; bölüm yoksa eski belge aynen kullanılır (geri dönüş).
    const bolumler = {};
    sonBolumler = bolumler;
    const bolumVeri = (sahip) => {
      const veri = {}; let ts = 0; let var_ = false;
      for (const [id, b] of Object.entries(bolumler)) {
        if (b.sahip !== sahip || String(b.bolum || "").startsWith("spor_arsiv_")) continue;
        veri[b.bolum] = b.v; var_ = true; ts = Math.max(ts, b.updatedAt || 0);
      }
      return { veri, ts, var: var_ };
    };
    let bolumlerHazir = false;
    const degisen = new Set(); // bölümü değişip henüz işlenmeyen taraflar
    const birlestir = (docSnap, sahip) => {
      // Aşama 3'teki belgenin büyük alanları donmuş eski kopyadır: bölümler gelmeden hiçbir şey işlenmez.
      if (!bolumlerHazir && docSnap && docSnap.exists() && docSnap.data().bolumlu) return null;
      const bv = bolumVeri(sahip);
      if (!bv.var) return docSnap;
      const base = docSnap && docSnap.exists() ? docSnap.data() : {};
      // Aşama 3'e geçmiş belgede (bolumlu) bölümler her zaman geçerlidir. Geçmemişse ve bölümler ana belgeden eskiyse
      // (ör. eski sürüm bölüm yazamadı) eski belge kullanılır: veri kaybı olmaz.
      if (!base.bolumlu && bv.ts < (base.updatedAt || 0)) return docSnap;
      let merged;
      if (sahip === "ortak") {
        const { places, ...rest } = bv.veri;
        merged = { ...base, places: places !== undefined ? places : base.places, shared: { ...(base.shared || {}), ...rest } };
      } else {
        merged = { ...base, ...bv.veri };
      }
      merged.updatedAt = Math.max(base.updatedAt || 0, bv.ts);
      return { exists: () => true, data: () => merged, metadata: (docSnap && docSnap.metadata) || {} };
    };
    let sonRoom = null, sonProfile = null, sonPartner = null;
    const ver = (cb, snap) => { if (snap) cb(snap); };
    const unsubs = [];
    unsubs.push(sdk.onSnapshot(sdk.doc(db, "rooms", room), (snap) => {
      sonRoom = snap;
      if (snap.exists() && snap.data().bolumlu) gecti.oda = true;
      // Aşama 3 öncesi bölümler eski kalmış olabilir: o durumda ana belge ayrıca birleşir. Sonrasında ana belgedeki
      // donmuş eski kopya birleştirilmez (silinen bir şey geri gelmesin).
      if (!snap.metadata?.hasPendingWrites && snap.exists() && !snap.data().bolumlu) mergeSharedPayload(snap.data());
      ver(roomCb, birlestir(snap, "ortak"));
    }, roomErr));
    unsubs.push(sdk.onSnapshot(sdk.doc(db, "rooms", room, "profiles", profileId), (snap) => { sonProfile = snap; if (snap.exists() && snap.data().bolumlu) gecti.profil = true; ver(profileCb, birlestir(snap, profileId)); }, profileErr));
    unsubs.push(sdk.onSnapshot(sdk.doc(db, "rooms", room, "profiles", partnerId), (snap) => { sonPartner = snap; ver(partnerCb, birlestir(snap, partnerId)); }, partnerErr));
    unsubs.push(sdk.onSnapshot(sdk.collection(db, "rooms", room, "bolumler"), (qs) => {
      // Önbellek her zaman güncellenir (kendi yazımlarımız dahil); sadece geri çağırmalar bekleyen yazımda atlanır.
      qs.docChanges().forEach((ch) => {
        if (ch.type === "removed") { degisen.add(bolumler[ch.doc.id]?.sahip); delete bolumler[ch.doc.id]; delete bolumSon[room + "/" + ch.doc.id]; return; }
        const d = bolumler[ch.doc.id] = ch.doc.data();
        degisen.add(d.sahip);
        // Buluttaki değer bilinir: yalnız ondan farklılaşan bölümler yeniden yazılır.
        if (d.sahip !== partnerId && !ch.doc.metadata?.hasPendingWrites) bolumSon[room + "/" + ch.doc.id] = imza(d.v);
      });
      if (qs.metadata?.fromCache && !qs.docChanges().length) return;
      // Eşin tek oyu bütün kayıtları yeniden işletmesin: yalnız bölümü değişen taraf işlenir. İlk okumada ve yazma hatasından sonra hepsi.
      const hepsi = !bolumlerHazir || Boolean(bolumHata), isle = (sahip) => hepsi || degisen.has(sahip);
      bolumlerHazir = true;
      // Kendi yazımımız beklerken yalnız kendi tarafımız ertelenir. Ortak ve eşin kayıtları hemen işlenir:
      // yazım onaylanınca yeni haber gelmez, ertelenen ekrana hiç yansımazdı.
      const bekliyor = Boolean(qs.metadata?.hasPendingWrites);
      const [o, b, e] = ["ortak", profileId, partnerId].map(isle);
      degisen.clear();
      if (bekliyor && b) degisen.add(profileId);
      if (o && sonRoom) ver(roomCb, birlestir(sonRoom, "ortak"));
      if (b && !bekliyor && sonProfile) ver(profileCb, birlestir(sonProfile, profileId));
      if (e && sonPartner) ver(partnerCb, birlestir(sonPartner, partnerId));
    }, (err) => { console.warn("Bölüm okuma uyarısı:", err); }));
    unsubRoom = () => { unsubs.forEach((u) => { try { u(); } catch {} }); };
    // iPhone arka plandaki canlı bağlantıyı koparır: ekrana dönünce ana belge, profil (tartı ve uyku kutusu) ve bölümler bir kez elden okunur.
    ortakIsle = async () => {
      const [odaSnap, profilSnap, qs] = await Promise.all([sdk.getDoc(sdk.doc(db, "rooms", room)), sdk.getDoc(sdk.doc(db, "rooms", room, "profiles", profileId)), sdk.getDocs(sdk.collection(db, "rooms", room, "bolumler"))]);
      qs.forEach((d) => { bolumler[d.id] = d.data(); bolumSon[room + "/" + d.id] = imza(d.data().v); });
      bolumlerHazir = true;
      sonRoom = odaSnap;
      sonProfile = profilSnap;
      ver(roomCb, birlestir(odaSnap, "ortak"));
      if (sonProfile) ver(profileCb, birlestir(sonProfile, profileId));
      if (sonPartner) ver(partnerCb, birlestir(sonPartner, partnerId));
    };

    // Açık oyun ekranı için canlı bağlantıya güvenilmez: yalnız oyun bölümü sunucudan okunur.
    oyunIsle = async () => {
      if (state.meta.dirtyShared) await flushSharedNow(); // gönderilemeyen hamle yeniden denenir
      const id = bolumId("ortak", "oyun"), s = await sdk.getDocFromServer(bolumRef(room, "ortak", "oyun"));
      if (!s.exists() || imza(s.data().v) === imza(bolumler[id]?.v)) return;
      bolumler[id] = s.data();
      bolumSon[room + "/" + id] = imza(s.data().v);
      mergeSharedPayload({ shared: { oyun: s.data().v } });
      saveLocal();
      uiCallbacks.onSharedUpdate();
    };

    // Scale inbox fields (w, f, l) are read directly from rooms/{room}/profiles/{profileId} above.

    return { ok: true, error: null };
  } catch (e) {
    console.error("Firebase init error:", e);
    updateSyncBadge("error", "Firebase Başlatma Hatası");
    return { ok: false, error: e.message };
  }
}

export async function diagnoseCloudConnection() {
  const room = getRoomCode();
  const { config: cfg, error } = parseFirebaseConfig(state.config.firebaseRaw);
  if (!cfg) {
    return {
      ok: false,
      message: `❌ Config hatası: ${error}`
    };
  }
  if (!db) {
    const res = await initFirebase();
    if (!res.ok) return { ok: false, message: `❌ Bağlantı kurulamadı: ${res.error}` };
  }
  try {
    const sdk = await ensureFirebaseSdk();
    const roomRef = sdk.doc(db, "rooms", room);
    const snap = await fbSdk.getDoc(roomRef);
    await fbSdk.setDoc(roomRef, { lastPingAt: Date.now(), lastPingBy: profileDisplayName() }, { merge: true });
    const boyut = estimateCloudDocSizes();
    const bol = await verifySections();
    const boyutNotu = ` • ${bol.mesaj}` + ` • En büyük bölüm: ortak ${boyut.ortakBolum} ${boyut.ortak} KB, kişisel ${boyut.kisiselBolum} ${boyut.kisisel} KB (her biri için sınır ~${boyut.sinir} KB; toplam ${boyut.toplamOrtak} + ${boyut.toplamKisisel} KB)${Math.max(boyut.ortak, boyut.kisisel) > 600 ? " ⚠️ sınıra yaklaşıyor" : ""}`;
    return {
      ok: true,
      message: `✅ Bağlantı sağlıklı! Proje: ${cfg.projectId} • Oda: ${room} • Profil: ${profileDisplayName()} • Bulut kaydı: ${snap.exists() ? "Mevcut" : "Yeni oluşturuldu"} • Kimlik: ${authEmail ? "E-posta " + authEmail : (authUid ? "Anonim UID " + authUid : "Yok (" + (authError || "giriş yapılmadı") + ")")}${authEmail || !authError ? "" : " [" + authError + "]"}${boyutNotu}.`
    };
  } catch (e) {
    const hint = (e.code === "permission-denied")
      ? `Firestore güvenlik kuralı "${room}" odasına izin vermiyor olabilir. Oda kodunun ARSLAN olduğundan emin olun.`
      : (e.message || e.code);
    const kimlik = authEmail ? `E-posta ${authEmail}` : (authUid ? `Anonim UID ${authUid}` : `Yok (${authError || "giriş yapılmadı"})`);
    return { ok: false, message: `❌ Bulut erişim hatası: ${hint} • Kimlik: ${kimlik}` };
  }
}

// Firestore belge sınırı 1 MiB'dir. Veri bölüm bölüm ayrı belgelerde durduğu için sınır her bölüm için ayrı işler:
// ortak ve kisisel, en büyük bölümün yaklaşık boyutudur (KB); toplamlar yalnız bilgi içindir.
export function estimateCloudDocSizes() {
  const kb = (obj) => {
    try { return Math.round(new TextEncoder().encode(JSON.stringify(obj ?? null)).length / 1024); } catch { return 0; }
  };
  const enBuyuk = (o) => Object.entries(o).map(([k, v]) => [k, kb(v)]).sort((a, b) => b[1] - a[1])[0] || ["", 0];
  const { ghControlPat: _p, ...shared } = state.shared;
  const ortakB = { places: state.places, ...shared };
  const kisiselB = {
    spor: state.spor, films: state.films, music: state.music, weather: state.weather, ps5: state.ps5,
    personalNotes: state.personalNotes, personalTasks: state.personalTasks, bloodTests: state.bloodTests,
    curiosity: state.curiosity, akis: state.akis, jarvis: state.jarvis
  };
  const [oAd, oKb] = enBuyuk(ortakB), [kAd, kKb] = enBuyuk(kisiselB);
  const sporEn = enBuyuk(state.spor || {});
  return { ortak: oKb, kisisel: kKb, ortakBolum: oAd, kisiselBolum: kAd, toplamOrtak: kb(ortakB), toplamKisisel: kb(kisiselB), sinir: 1024, enBuyukSpor: sporEn[0] ? `${sporEn[0]} ${sporEn[1]} KB` : "" };
}

export function getScaleBackgroundRestUrl(alanlar = ["w", "f", "l"]) {
  const { config: cfg } = parseFirebaseConfig(state.config.firebaseRaw);
  if (!cfg || !cfg.projectId || !cfg.apiKey) return "";
  const room = getRoomCode();
  const profile = state.config.profile || "alperen";
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/(default)/documents/rooms/${encodeURIComponent(room)}/profiles/${encodeURIComponent(profile)}?${alanlar.map(a => `updateMask.fieldPaths=${a}`).join("&")}&key=${encodeURIComponent(cfg.apiKey)}`;
}

// ---- Yıllık spor arşivi (rooms/{oda}/bolumler/{sahip}__spor_arsiv_{YYYY}) ----
const _sporArsivBellek = new Map();

export function listSporArchiveYears() {
  const sahip = state.config?.profile || "alperen";
  const prefix = `${sahip}__spor_arsiv_`;
  const yillar = new Set();
  for (const id of Object.keys(sonBolumler || {})) {
    if (id.startsWith(prefix)) {
      const y = id.slice(prefix.length);
      if (/^\d{4}$/.test(y)) yillar.add(y);
    }
  }
  return [...yillar].sort((a, b) => Number(b) - Number(a));
}

export async function readSporArchiveYear(year) {
  const y = String(year || "").trim();
  if (!/^\d{4}$/.test(y)) return [];
  const room = state.config?.roomId, sahip = state.config?.profile || "alperen";
  if (!db || !fbSdk || !room) return _sporArsivBellek.get(`${sahip}_${y}`) || [];
  const key = `${room}/${sahip}_${y}`;
  if (_sporArsivBellek.has(key)) return _sporArsivBellek.get(key);
  try {
    const snap = await fbSdk.getDoc(bolumRef(room, sahip, `spor_arsiv_${y}`));
    const arr = snap && snap.exists() && Array.isArray(snap.data()?.v) ? snap.data().v : [];
    _sporArsivBellek.set(key, arr);
    return arr;
  } catch (e) {
    console.warn("Spor arşivi okunamadı:", y, e);
    return [];
  }
}

export async function writeSporArchiveYear(year, items) {
  const y = String(year || "").trim();
  if (!/^\d{4}$/.test(y) || !Array.isArray(items)) return false;
  const room = state.config?.roomId, sahip = state.config?.profile || "alperen";
  if (!db || !fbSdk || !room) throw new Error("Bulut bağlantısı hazır değil");
  const ref = bolumRef(room, sahip, `spor_arsiv_${y}`);
  let mevcut = [];
  try {
    const snap = await fbSdk.getDoc(ref);
    if (snap && snap.exists() && Array.isArray(snap.data()?.v)) mevcut = snap.data().v;
  } catch {}
  const harita = new Map();
  for (const h of [...mevcut, ...items]) {
    if (!h) continue;
    const k = h.id != null ? String(h.id) : `${h.date || ""}|${h.title || ""}`;
    harita.set(k, h);
  }
  const birlesik = [...harita.values()].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const payload = { v: kanonik(birlesik), sahip, bolum: `spor_arsiv_${y}`, updatedAt: Date.now() };
  await fbSdk.setDoc(ref, payload);
  _sporArsivBellek.set(`${room}/${sahip}_${y}`, birlesik);
  sonBolumler[bolumId(sahip, `spor_arsiv_${y}`)] = payload;
  return true;
}
