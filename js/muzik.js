import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId, tirnakKod } from "./state.js?v=9.47.0";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=9.47.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.47.0";
import { showToast, preserveInputsDuring } from "./ui.js?v=9.47.0";
import { eseHaber } from "./notify.js?v=9.47.0";
import { getGunProgrami } from "./program.js?v=9.47.0";
import { getHareketProgrami } from "./hareket.js?v=9.47.0";
import { getProfileGoal } from "./beslenme.js?v=9.47.0";
import { zevkIsaret, zevkIstemi, zevkHtml, engelliMi, sanatciEngelle, sonTur, eslesmeHtml, eslesmeSirada, yeniCikanHtml, sporIstemi } from "./dj.js?v=9.47.0";
import { hazirHtml, bilinenAnahtarlar, duyulduYaz, favoriSuzgecleri, favoriUyar, enerjiUyar, djSozHtml, djSozTemizle, hataSozu } from "./dinle.js?v=9.47.0";
import { telefonHtml, konserHtml } from "./kayit.js?v=9.47.0";
import { tadimListesi, tadimTazele, ozSatir } from "./tanima.js?v=9.47.0";

let currentMuzikTab = "kesfet"; // "kesfet" | "favori" | "ortak"
let selectedMood = "Enerjik";
let selectedStyle = "Yeni Keşif";
let selectedLang = "Karışık";
let selectedEra = "Karışık";
let selectedArc = "Akıcı";
let selectedGymSubtype = "Karışık Gym";
let selectedCount = 12;
let selectedHours = 0; // 0 = şarkı sayısı modu, 1 | 2 | 4 | 6 = saat modu (~17 şarkı/saat)
let selectedFavMood = "Tümü";
let blindMode = false;
let blindRevealed = new Set();
let musicLoading = false;
let musicLoadingNote = "";
let musicError = "";
let replacingIdx = -1;
let extendingList = false;

// Manual search state
let manualSearchQuery = "";
let manualSearchLoading = false;
let manualSearchResults = [];

// Sequential 30s Apple/Deezer audio preview player
let previewAudio = null;
let playingIdx = -1;
let playingId = ""; // liste değişince sıra kayar; çalan şarkı kimliğiyle bulunur
let musicNote = "";
let playingMode = "kesfet"; // "kesfet" | "favori" | "ortak" | "search"
let isPlayingAudio = false;
let _itunesJsonpSeq = 0;
let _itunesCooldownUntil = 0;
let _enrichJobId = 0;

const MOODS = [
  { id: "Enerjik", icon: "⚡", label: "Enerjik" },
  { id: "Odaklanma", icon: "🎯", label: "Odaklanma" },
  { id: "Sakin", icon: "🌙", label: "Sakin" },
  { id: "Antrenman", icon: "🏋️‍♂️", label: "Antrenman" },
  { id: "Yolculuk", icon: "🚗", label: "Yolculuk" },
  { id: "Akşam", icon: "🍷", label: "Akşam / Chill" }
];
const STYLES = ["Popüler", "Klasik", "Yeni Keşif"];
const LANGS = ["Karışık", "Türkçe", "Yabancı"];
const ERAS = ["Karışık", "90'lar", "2000'ler", "Güncel", "Yüksek BPM"];
const ARCS = ["Akıcı", "Yavaş → Yüksel", "Yüksek → Sakinleş"];
const GYM_SUBTYPES = [
  { id: "Karışık Gym", icon: "💥", label: "Karışık Gym", desc: "Ağırlık kaldırma için sert rap/trap, hard rock/metal, hard EDM/phonk ve epik ritimlerin yüksek enerjili harmanı." },
  { id: "Nordic / Viking", icon: "⚔️", label: "Nordic / Viking", desc: "Epik İskandinav savaş davulları, dark Nordic folk, Viking metal ve savaş marşı atmosferi (Wardruna, Danheim, SKÁLD, Heilung, Eivør, Amon Amarth, Brothers of Metal, Peyton Parrish tarzı sert ve gaza getirici parçalar)." },
  { id: "Sert Rap / Trap", icon: "🔥", label: "Sert Rap / Trap", desc: "Ağır 808 baslı, agresif flow'lu, yüksek enerjili gym rap ve sert trap parçaları." },
  { id: "Rock / Metal", icon: "🎸", label: "Rock / Metal", desc: "Sert gitar riffleri, güçlü davul, nu-metal, hard rock ve alt-metal." },
  { id: "Hard EDM / Phonk", icon: "⚡", label: "Hard EDM / Phonk", desc: "130-165 BPM drift phonk, hardstyle, sert bass house ve patlayıcı drop'lu elektronik parçalar." }
];

const MOOD_DIRECTIVES = {
  "Antrenman": `MOD KURALI (AĞIRLIK ANTRENMANI / GYM — ÇOK SIKI):
- Bu liste AĞIRLIK KALDIRIRKEN (bench, squat, deadlift) dinlenecek. Enerji seviyesi 9/10 veya 10/10 olmalı.
- Tempo: 128–165 BPM arası yüksek tempo VEYA ağır, sert vuruşlu savaş davulu / ağır metal stomp ritmi.
- KESİNLİKLE YASAK: slow, balad, akustik aşk şarkısı, chill, lo-fi, yumuşak R&B, orta tempolu radyo pop, romantik veya hüzünlü şarkılar.
- İlk şarkıdan son şarkıya kadar yüksek enerjiyi koru; açılış veya kapanış için asla yavaş şarkı koyma.`,
  "Enerjik": `MOD KURALI (ENERJİK):
- Canlı, tempolu, ritmi yüksek ve pozitif yükselten parçalar seç. Slow, melankolik veya uyku getiren şarkılar yasak.`,
  "Odaklanma": `MOD KURALI (ODAKLANMA):
- Çalışırken dikkati dağıtmayan, akışta tutan enstrümantal, ambient, post-rock, modern klasik veya minimal vokalli parçalar seç.`,
  "Sakin": `MOD KURALI (SAKİN):
- Huzurlu, yumuşak, dinlendirici akustik, indie folk, chill veya yumuşak caz/ambient tonları seç. Agresif/sert ritimler yasak.`,
  "Yolculuk": `MOD KURALI (YOLCULUK):
- Uzun yolda akıcı giden, sürüş keyfi yüksek, ritmik ve atmosferik parçalar seç.`,
  "Akşam": `MOD KURALI (AKŞAM / CHILL):
- Loş ışık ve ev akşamına yakışan sıcak groove, modern chill, downtempo, soul veya sofistike elektronik parçalar seç.`
};

const ERA_DIRECTIVES = {
  "90'lar": "SADECE 1990–1999 arasında yayınlanmış otantik 90'lar kayıtlarını seç; 2000 sonrası şarkı KOYMA.",
  "2000'ler": "SADECE 2000–2009 arasında yayınlanmış ikonik ve kült 2000'ler kayıtlarını seç.",
  "Güncel": "Ağırlıklı olarak 2021–2026 arası modern prodüksiyonlar ve taze katalogdan seç.",
  "Yüksek BPM": "Minimum 126+ BPM, ritmi hiç düşmeyen yüksek sürüşlü parçalar seç."
};

const ARC_DIRECTIVES = {
  "Yavaş → Yüksel": "Gerçek DJ seti gibi kur: ilk %25 orta tempo/ısınma, orta bölümde kademeli BPM tırmanışı, son %35 zirve enerji.",
  "Yüksek → Sakinleş": "Güçlü ve çarpıcı açılışla başla, ortada akıcı groove'a oturt, son %30'da dingin ve atmosferik bir kapanışa indir.",
  "Akıcı": "Baştan sona tutarlı BPM bandı ve pürüzsüz tonal/harmonik geçiş kur."
};

const QUICK_SCENARIOS = [
  { icon: "🚗", label: "Gece Sürüşü", mood: "Yolculuk", text: "Gece boş yollarda akıcı, sinematik ve sürüş keyfi yüksek gece sürüşü" },
  { icon: "☕", label: "Pazar Kahvaltısı", mood: "Sakin", text: "Pazar sabahı kahve eşliğinde sıcak, huzurlu ve keyifli kahvaltı atmosferi" },
  { icon: "🏋️", label: "PR Kırma", mood: "Antrenman", text: "Ağırlık antrenmanında son sette güç veren yüksek enerjili ve agresif tempo" },
  { icon: "⚔️", label: "Nordic Ağırlık", mood: "Antrenman", gymSubtype: "Nordic / Viking", text: "Ağır ağırlık kaldırırken güç veren epik İskandinav savaş davulları, dark Nordic folk ve Viking metal" },
  { icon: "🍷", label: "Evde Akşam", mood: "Akşam", text: "İki kişilik keyifli ev akşamı, loş ışık, modern chill ve groove" },
  { icon: "🧠", label: "Derin Odak", mood: "Odaklanma", text: "Çalışırken dikkati dağıtmayan, akışta tutan derin odaklanma parçaları" },
  { icon: "🌧️", label: "Yağmurlu Ankara", mood: "Sakin", text: "Yağmurlu bir Ankara akşamında camdan dışarı bakarken dinlenecek derin ve atmosferik seçki" }
];

// Modlar ve hazır sahneler tek sırada. text varsa isteğe sahne olarak eklenir.
const SECENEKLER = [
  { k: "simdi", icon: "✨", label: "Şu ana göre" },
  ...MOODS.map(m => ({ k: m.id, icon: m.icon, label: m.id === "Akşam" ? "Akşam" : m.label, mood: m.id })),
  ...["Gece Sürüşü", "Pazar Kahvaltısı", "Yağmurlu Ankara"].map(ad => { const q = QUICK_SCENARIOS.find(x => x.label === ad); return { k: ad, icon: q.icon, label: ad, mood: q.mood, text: q.text }; })
];
let secenek = "Enerjik";
let acikSarki = "";      // ⋯ menüsü açık şarkı
let listeMenu = false;   // liste başlığındaki ⋯ menüsü

const AYAR = "arslanlife_muzik_ayar";
(() => {
  try {
    const a = JSON.parse(localStorage.getItem(AYAR) || "{}");
    if (SECENEKLER.some(x => x.k === a.secenek)) { secenek = a.secenek; selectedMood = SECENEKLER.find(x => x.k === secenek).mood || selectedMood; }
    if (STYLES.includes(a.stil)) selectedStyle = a.stil;
    if (LANGS.includes(a.dil)) selectedLang = a.dil;
    if (ERAS.includes(a.donem)) selectedEra = a.donem;
    if (ARCS.includes(a.akis)) selectedArc = a.akis;
    if (GYM_SUBTYPES.some(x => x.id === a.gym)) selectedGymSubtype = a.gym;
    if ([8, 12, 15].includes(a.adet)) selectedCount = a.adet;
    if ([0, 1, 2, 4, 6].includes(a.saat)) selectedHours = a.saat;
  } catch {}
})();
function ayarYaz() {
  try { localStorage.setItem(AYAR, JSON.stringify({ secenek, stil: selectedStyle, dil: selectedLang, donem: selectedEra, akis: selectedArc, gym: selectedGymSubtype, adet: selectedCount, saat: selectedHours })); } catch {}
  renderMuzik();
}
export function secMuzik(k) {
  const x = SECENEKLER.find(y => y.k === k);
  if (!x) return;
  secenek = k;
  if (x.mood) selectedMood = x.mood;
  ayarYaz();
}
export function muzikSarkiMenu(anahtar) { acikSarki = acikSarki === anahtar ? "" : anahtar; renderMuzik(); }
export function muzikListeMenu() { listeMenu = !listeMenu; renderMuzik(); }

// ================= ANTRENMAN LİSTESİ =================
const BOLUM = {
  isinma: { ad: "🔥 Isınma", tarif: "ısınma: 105-125 BPM, giderek hızlanan, motive edici" },
  agir: { ad: "🏋️ Ağır setler", tarif: "ağır setler: 128-165 BPM ya da çok sert vuruşlu, enerji 9/10 ve üstü" },
  sakin: { ad: "🌙 Soğuma", tarif: "soğuma: 80-100 BPM, nabzı indiren, sakin ama kasvetsiz" }
};
const HAREKET_BOLUM = {
  isinma: { ad: "🌸 Hazırlık", tarif: "hazırlık: 70-90 BPM, yumuşak ve sıcak" },
  agir: { ad: "🧘‍♀️ Hareket", tarif: "hareket: 95-115 BPM, neşeli ve düzenli ritimli, sert olmayan" },
  sakin: { ad: "🌙 Gevşeme", tarif: "gevşeme: 60-75 BPM, dingin, akustik ya da piyano" }
};
export function antrenmanPlani() {
  const hafif = getProfileGoal().hafif;
  const p = hafif ? getHareketProgrami() : getGunProgrami();
  const dk = Math.max(10, Number(p.dk) || (hafif ? 15 : Number(state.spor.coach?.sure) || 60));
  const adet = Math.max(5, Math.min(25, Math.ceil(dk / 3.6)));
  const isinma = Math.max(1, Math.round(adet * 0.15)), sakin = Math.max(1, Math.round(adet * 0.1));
  const ad = hafif ? "Hareket" : (state.spor.activeSession?.title || (p.title && p.title !== "Dinlenme" ? p.title : "Antrenman"));
  return { hafif, dk, adet, ad, dusuk: Boolean(p.dusuk), bolum: hafif ? HAREKET_BOLUM : BOLUM, sayi: { isinma, agir: adet - isinma - sakin, sakin } };
}
// Spor ekranındaki düğme: bugünün listesi hazırsa onu açar, değilse kurar.
export function antrenmanListesi() {
  ensureMusicState();
  setMuzikTab("kesfet");
  secMuzik("Antrenman");
  if (state.music.antrenmanGunu === todayISO() && state.music.lastRecs.some(t => t.bolum)) return;
  selectedHours = 0;
  if (!musicLoading) generateMusicRecommendations();
}

function ensureMusicState() {
  if (!state.music || typeof state.music !== "object") {
    state.music = { favorites: [], disliked: [], history: [], lastRecs: [], lastPlaylistTitle: "" };
  }
  if (!Array.isArray(state.music.favorites)) state.music.favorites = [];
  if (!Array.isArray(state.music.disliked)) state.music.disliked = [];
  if (!Array.isArray(state.music.history)) state.music.history = [];
  if (!Array.isArray(state.music.savedPlaylists)) state.music.savedPlaylists = [];
  if (!Array.isArray(state.music.lastRecs)) state.music.lastRecs = [];
  if (!state.shared || typeof state.shared !== "object") state.shared = {};
  if (!Array.isArray(state.shared.couplePlaylist)) state.shared.couplePlaylist = [];
  if (!Array.isArray(state.shared.musicShares)) state.shared.musicShares = [];
}

// Aynı şarkı arama, öneri ve Deezer'dan farklı kimlikle gelebilir: sanatçı ve ad da karşılaştırılır.
const sade = (x) => normMusicStr(x) || String(x || "").trim().toLowerCase();
export const sanatciAnahtar = (t) => sade(t?.artist);
export function sarkiAnahtar(t) {
  return `${sade(t?.artist)}__${sade(stripTrackNoise(t?.title) || t?.title)}`;
}
const ayniSarki = (a, b) => a.id === b.id || sarkiAnahtar(a) === sarkiAnahtar(b);

// Ortak liste iki telefonda birleştirilir; silinen kayıt, işaretiyle kalır (firebase.js mergeById).
export function ortakListe() {
  const gorulen = new Set();
  return (state.shared.couplePlaylist || []).filter(t => {
    if (!t || t.deleted) return false;
    const k = sarkiAnahtar(t);
    return gorulen.has(k) ? false : gorulen.add(k);
  });
}
export function ortagaEkle(track, ekleyen) {
  const { savedAt: _s, ...t } = track;
  state.shared.couplePlaylist = [
    { ...t, addedBy: ekleyen, addedAt: Date.now(), updatedAt: Date.now(), deleted: false },
    ...state.shared.couplePlaylist.filter(c => c.id !== track.id)
  ];
}
function ortaktanSil(track) {
  state.shared.couplePlaylist = state.shared.couplePlaylist.map(c =>
    !c.deleted && ayniSarki(c, track) ? { id: c.id, title: c.title, artist: c.artist, deleted: true, updatedAt: Date.now() } : c);
}
const gelenSarkilar = () => state.shared.musicShares.filter(s => s && !s.deleted && s.track && s.to === profileDisplayName());

function getTracksForMode(mode) {
  ensureMusicState();
  if (mode === "favori" || mode === true) {
    if (selectedFavMood && selectedFavMood !== "Tümü") {
      return state.music.favorites.filter(f => favoriUyar(f, selectedFavMood));
    }
    return state.music.favorites;
  }
  if (mode === "ortak") return ortakListe();
  if (mode === "search") return manualSearchResults;
  if (mode === "oyun") return sonTur()?.sarkilar || [];
  if (mode === "tadim") return tadimListesi();
  return state.music.lastRecs;
}

function normalizeMode(m) {
  if (m === true || m === "favori") return "favori";
  if (m === "ortak") return "ortak";
  if (["search", "oyun", "tadim"].includes(m)) return m;
  return "kesfet";
}

export function setMuzikTab(tab) {
  currentMuzikTab = ["kesfet", "favori", "ortak"].includes(tab) ? tab : "kesfet";
  ["kesfet", "favori", "ortak"].forEach(t => {
    document.getElementById("muzikTab-" + t)?.classList.toggle("active", currentMuzikTab === t);
  });
  if (currentMuzikTab === "ortak") markIncomingSharesSeen();
  renderMuzik();
}

export function setMusicStyle(s) { selectedStyle = s; ayarYaz(); }
export function setMusicLang(l) { selectedLang = l; ayarYaz(); }
export function setMusicEra(e) { selectedEra = e; ayarYaz(); }
export function setMusicArc(a) { selectedArc = a; ayarYaz(); }
export function setGymSubtype(g) { selectedGymSubtype = g; ayarYaz(); }
export function setMusicCount(c) { selectedCount = Number(c) || 12; selectedHours = 0; ayarYaz(); }
export function setMusicHours(h) { selectedHours = Number(h) || 0; ayarYaz(); }
export function setFavMoodFilter(m) {
  selectedFavMood = m || "Tümü";
  if (playingMode === "favori") stopPlaylistPreview();
  renderMuzik();
}

export function toggleBlindMode() {
  blindMode = !blindMode;
  if (blindMode) {
    blindRevealed = new Set();
    showToast("🙈 Kör Tadım açıldı! Önizlemeyi dinleyip ⭐ veya 👁️ ile şarkıyı aç.", { type: "info", duration: 3200 });
  } else {
    blindRevealed = new Set();
  }
  renderMuzik();
}

export function revealBlindTrack(trackId) {
  if (!trackId) return;
  blindRevealed.add(trackId);
  renderMuzik();
}

export function runMusicQuickScenario(idx) {
  const sc = QUICK_SCENARIOS[idx];
  if (!sc || musicLoading) return;
  selectedMood = sc.mood;
  secenek = SECENEKLER.some(x => x.k === sc.label) ? sc.label : sc.mood;
  if (sc.gymSubtype) selectedGymSubtype = sc.gymSubtype;
  generateMusicRecommendations(sc.text);
}

export function renameMusicPlaylist() {
  ensureMusicState();
  const current = state.music.lastPlaylistTitle || `🎧 ${selectedMood} Playlist`;
  const next = prompt("Playlist adını düzenle:", current);
  if (next === null) return;
  const trimmed = next.trim();
  if (!trimmed) return;
  const old = state.music.lastPlaylistTitle;
  state.music.lastPlaylistTitle = trimmed;
  if (state.music.history.length && state.music.history[0].title === old) {
    state.music.history[0].title = trimmed;
  }
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
  showToast(`✏️ Başlık "${trimmed}" olarak güncellendi`, { type: "success" });
}

export function copyMusicPlaylist(mode = "kesfet") {
  const m = normalizeMode(mode);
  const recs = getTracksForMode(m);
  if (!recs.length) { showToast("Kopyalanacak şarkı yok.", { type: "error" }); return; }
  const title = m === "favori"
    ? "ArslanLife Kayıtlı Favoriler"
    : m === "ortak"
      ? "Alperen & Zeynep Mix"
      : (state.music.lastPlaylistTitle || `ArslanLife • ${selectedMood}`);
  const txt = `🎧 ${title} (${recs.length} şarkı):\n` + recs.map((t, i) => `${i + 1}. ${t.artist} - ${t.title}`).join("\n");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => showToast("📋 Playlist metni kopyalandı!", { type: "success" })).catch(() => {});
  }
}

export function exportToAppleMusicShortcut(mode = "kesfet") {
  const m = normalizeMode(mode);
  const recs = getTracksForMode(m);
  if (!recs.length) { showToast("Aktarılacak şarkı yok.", { type: "error" }); return; }
  const defaultTitle = m === "favori"
    ? (selectedFavMood !== "Tümü" ? `ArslanLife Favoriler (${selectedFavMood})` : "ArslanLife Favoriler")
    : m === "ortak"
      ? "Alperen & Zeynep Mix"
      : (state.music.lastPlaylistTitle || "ArslanLife Playlist");
  if (m === "kesfet") {
    duyulduYaz(recs.filter(t => !state.music.favorites.some(f => ayniSarki(f, t))));
    saveLocal();
    pushPersonalToCloud();
  }
  listeAktar(defaultTitle, recs);
}

// Listeyi panoya yazar ve Apple Music'e aktaran kısayolu açar. İlk satır liste adıdır.
export function listeAktar(ad, sarkilar, kestirme = "ArslanLife Playlist") {
  const tek = (x) => String(x).replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
  const plTitle = tek(ad || "ArslanLife Playlist");
  const payload = [plTitle, ...sarkilar.map(t => tek(t.exportQuery || `${t.artist || ""} ${t.title || ""}`)).filter(Boolean)].join("\n");
  let clipPromise = null;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    clipPromise = navigator.clipboard.writeText(payload).catch(() => {});
  }
  showToast(`🍎 "${plTitle}" panoya kopyalandı, Kestirme açılıyor...`, { type: "success", duration: 3500 });
  const shortcutUrl = `shortcuts://run-shortcut?name=${encodeURIComponent(kestirme)}`;
  Promise.resolve(clipPromise).finally(() => {
    setTimeout(() => { window.location.href = shortcutUrl; }, 180);
  });
}

// Hazır bir listeyi Mod Keşfi ekranında açar.
export function listeAc(ad, sarkilar, not = "") {
  stopPlaylistPreview();
  djSozTemizle();
  state.music.lastPlaylistTitle = ad;
  state.music.lastRecs = JSON.parse(JSON.stringify(sarkilar));
  state.music.lastCuratorNote = not;
  state.music.antrenmanGunu = "";
  blindRevealed = new Set();
  saveLocal();
  pushPersonalToCloud();
  setMuzikTab("kesfet");
  document.getElementById("muzikListe")?.scrollIntoView({ block: "start", behavior: "smooth" });
}

// ================= SEQUENTIAL PREVIEW PLAYER =================
function fmtSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

let _previewRetryKey = "";

function isPreviewUrlExpired(url) {
  if (!url) return true;
  const m = String(url).match(/exp=(\d+)/i);
  if (!m) return false;
  return (Date.now() / 1000) >= (Number(m[1]) - 20);
}

function ensurePreviewAudio() {
  if (previewAudio) return previewAudio;
  let el = document.getElementById("arslanPreviewAudio");
  if (!el) {
    el = document.createElement("audio");
    el.id = "arslanPreviewAudio";
    el.setAttribute("playsinline", "");
    el.setAttribute("webkit-playsinline", "");
    el.preload = "auto";
    el.style.display = "none";
    document.body.appendChild(el);
  }
  previewAudio = el;
  previewAudio.volume = 1.0;
  previewAudio.muted = false;
  previewAudio.addEventListener("ended", () => {
    // Tadımda kararı kaydırma verir, dinlemek ayrıca sayılmaz.
    if (playingMode !== "tadim") zevkIsaret(getTracksForMode(playingMode)[playingIdx], "dinledi");
    if (playingMode === "oyun" || playingMode === "tadim") stopPlaylistPreview();
    else sonrakineGec(1);
  });
  previewAudio.addEventListener("pause", () => {
    isPlayingAudio = false;
    renderMuzik();
  });
  previewAudio.addEventListener("play", () => {
    isPlayingAudio = true;
    renderMuzik();
  });
  previewAudio.addEventListener("timeupdate", () => {
    const bar = document.getElementById("musicPreviewProgress");
    const tm = document.getElementById("musicPreviewTime");
    const dur = previewAudio.duration || 30;
    const cur = previewAudio.currentTime || 0;
    if (bar && dur > 0) bar.style.width = `${Math.min(100, (cur / dur) * 100).toFixed(1)}%`;
    if (tm) tm.textContent = `${fmtSec(cur)} / ${fmtSec(dur)}`;
  });
  previewAudio.addEventListener("error", async () => {
    const list = getTracksForMode(playingMode);
    const tr = list[playingIdx];
    const rKey = `${playingMode}_${playingIdx}_${tr?.id || ""}`;
    if (tr && _previewRetryKey !== rKey) {
      _previewRetryKey = rKey;
      try {
        const fresh = await enrichTrackWithAppleMusic(tr.title, tr.artist);
        if (fresh.previewUrl && fresh.previewUrl !== tr.previewUrl) {
          tr.previewUrl = fresh.previewUrl;
          if (fresh.artwork) tr.artwork = fresh.artwork;
          saveLocal();
          previewAudio.src = fresh.previewUrl;
          previewAudio.load();
          previewAudio.play().catch(() => {
            showToast("Önizleme yenilendi — çalmak için tekrar dokun ▶️", { type: "info" });
          });
          return;
        }
      } catch {}
    }
    isPlayingAudio = false;
    playingIdx = -1;
    renderMuzik();
    showToast("Bu şarkının önizleme sesi şu an açılamadı — 🍎 ile Apple Music'te dinleyebilirsin.", { type: "info" });
  });
  return previewAudio;
}

// Çalan şarkının listedeki yerini tazeler; listeden çıktıysa çalmayı bitirir.
function calaniBul() {
  if (playingIdx < 0) return;
  const list = getTracksForMode(playingMode);
  if (list[playingIdx]?.id === playingId) return;
  playingIdx = list.findIndex(t => t.id === playingId);
  if (playingIdx < 0) {
    isPlayingAudio = false;
    if (previewAudio && !previewAudio.paused) previewAudio.pause();
  }
}

export function stopPlaylistPreview() {
  if (previewAudio) {
    try { previewAudio.pause(); previewAudio.currentTime = 0; } catch {}
  }
  playingIdx = -1;
  isPlayingAudio = false;
  renderMuzik();
}

export function playTrackPreview(idx, mode = "kesfet") {
  const m = normalizeMode(mode);
  const list = getTracksForMode(m);
  const track = list[idx];
  if (!track) return;
  const audio = ensurePreviewAudio();

  if (playingIdx === idx && playingMode === m && track.previewUrl && !isPreviewUrlExpired(track.previewUrl)) {
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    return;
  }

  playingIdx = idx;
  playingId = track.id;
  playingMode = m;
  _previewRetryKey = "";

  // If missing or expired Deezer signed preview URL, refresh cleanly and play
  if (!track.previewUrl || isPreviewUrlExpired(track.previewUrl)) {
    renderMuzik();
    showToast("🔄 Önizleme bağlantısı yenileniyor...", { type: "info", duration: 1800 });
    enrichTrackWithAppleMusic(track.title, track.artist).then(fresh => {
      if (fresh.previewUrl) {
        track.previewUrl = fresh.previewUrl;
        if (fresh.artwork) track.artwork = fresh.artwork;
        saveLocal();
        audio.src = fresh.previewUrl;
        audio.load();
        audio.play().catch(() => {
          showToast("Önizleme hazır — sesi başlatmak için tekrar dokun ▶️", { type: "info" });
        });
      } else {
        playingIdx = -1;
        isPlayingAudio = false;
        showToast("Bu şarkıda 30sn önizleme yok — 🍎 ile Apple Music'te açabilirsin.", { type: "info" });
      }
      renderMuzik();
    }).catch(() => {
      playingIdx = -1;
      isPlayingAudio = false;
      renderMuzik();
    });
    return;
  }

  audio.src = track.previewUrl;
  audio.load();
  const p = audio.play();
  if (p && typeof p.catch === "function") {
    p.catch(() => {
      showToast("iPhone sessiz tuşunu kontrol et veya tekrar dokun ▶️", { type: "info" });
    });
  }
  renderMuzik();
}

export function togglePlaylistPreview(mode = "kesfet") {
  const m = normalizeMode(mode);
  const list = getTracksForMode(m);
  if (!list.length) return;
  if (playingIdx >= 0 && playingMode === m && previewAudio) {
    if (previewAudio.paused) previewAudio.play().catch(() => {});
    else previewAudio.pause();
    return;
  }
  const firstPlayable = list.findIndex(t => Boolean(t.previewUrl));
  if (firstPlayable < 0) {
    showToast("Bu listede önizleme sesi bulunamadı — 🍎 Apple Music'e Aktar kullan.", { type: "info" });
    return;
  }
  playTrackPreview(firstPlayable, m);
}

export function stepPlaylistPreview(delta) {
  calaniBul();
  // İlk saniyelerde geçilen şarkı "pek sevmedi" işaretidir.
  const sn = previewAudio?.currentTime || 0;
  if (delta > 0 && playingIdx >= 0 && sn > 1 && sn < 12) zevkIsaret(getTracksForMode(playingMode)[playingIdx], "gecti");
  sonrakineGec(delta);
}

export const calmaDurumu = (mode, idx) => isPlayingAudio && playingMode === mode && playingIdx === idx;

function sonrakineGec(delta) {
  const list = getTracksForMode(playingMode);
  if (!list.length) { stopPlaylistPreview(); return; }
  let next = playingIdx + delta;
  while (next >= 0 && next < list.length && !list[next].previewUrl) {
    next += delta >= 0 ? 1 : -1;
  }
  if (next < 0 || next >= list.length) {
    stopPlaylistPreview();
    return;
  }
  playTrackPreview(next, playingMode);
}

// ================= APPLE MUSIC TR VERIFICATION + RANK-1 GUARANTEE =================
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// Kiril adlar Latin yazımıyla da eşleşsin ("В экстазе" = "V ekstaze").
const KIRIL = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya" };

function foldAsciiMusic(str) {
  return String(str || "")
    .replace(/[а-яё]/gi, h => KIRIL[h.toLowerCase()] ?? h)
    .replace(/[øö]/g, "o").replace(/[ØÖ]/g, "O")
    .replace(/[ðđ]/g, "d").replace(/[ÐĐ]/g, "D")
    .replace(/þ/g, "th").replace(/Þ/g, "Th")
    .replace(/æ/g, "ae").replace(/Æ/g, "Ae")
    .replace(/œ/g, "oe").replace(/Œ/g, "Oe")
    .replace(/ł/g, "l").replace(/Ł/g, "L")
    .replace(/ß/g, "ss")
    .replace(/ı/g, "i").replace(/İ/g, "I")
    .replace(/[şŞ]/g, m => m === "ş" ? "s" : "S")
    .replace(/[ğĞ]/g, m => m === "ğ" ? "g" : "G")
    .replace(/[çÇ]/g, m => m === "ç" ? "c" : "C")
    .replace(/[üÜ]/g, m => m === "ü" ? "u" : "U")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function stripTrackNoise(str) {
  return String(str || "")
    .replace(/\((?:feat\.?|ft\.?|featuring|remaster(?:ed)?|deluxe|live|radio edit|bonus track|single version|official|explicit|clean|from\s+["']?[^)]+)[^)]*\)/gi, " ")
    .replace(/\[(?:feat\.?|ft\.?|remaster(?:ed)?|deluxe|live|explicit|clean)[^\]]*\]/gi, " ")
    .replace(/\s+[-–—]\s+(?:remaster(?:ed)?|single|live|radio edit|deluxe|bonus|acoustic).*$/i, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normMusicStr(str) {
  return foldAsciiMusic(str)
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshteinSim(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > Math.max(m, n) * 0.65) return 0;
  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev; prev = curr; curr = tmp;
  }
  return 1 - prev[n] / Math.max(m, n);
}

function textMatchScore(reqRaw, candRaw) {
  const a = normMusicStr(reqRaw);
  const b = normMusicStr(candRaw);
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length >= 4 && b.length >= 4 && (b.includes(a) || a.includes(b))) {
    const ratio = Math.min(a.length, b.length) / Math.max(a.length, b.length);
    return 0.78 + ratio * 0.2;
  }
  const ta = a.split(" ").filter(w => w.length > 1);
  const tb = b.split(" ").filter(w => w.length > 1);
  let tokenSim = 0;
  if (ta.length && tb.length) {
    const setB = new Set(tb);
    let overlap = 0;
    for (const w of ta) {
      if (setB.has(w)) { overlap += 1; continue; }
      let bestW = 0;
      for (const wb of tb) bestW = Math.max(bestW, levenshteinSim(w, wb));
      if (bestW >= 0.75) overlap += bestW;
    }
    tokenSim = overlap / Math.max(ta.length, tb.length);
  }
  const levSim = levenshteinSim(a, b);
  return Math.max(tokenSim, levSim);
}

function scoreItunesCandidate(reqTitle, reqArtist, hit) {
  if (!hit || !hit.trackName || !hit.artistName) return { ok: false, score: 0 };
  const hitArtist = hit.artistName || "";
  const hitTitleFull = hit.trackName || "";
  const hitTitleCore = stripTrackNoise(hitTitleFull) || hitTitleFull;
  const reqTitleCore = stripTrackNoise(reqTitle) || reqTitle;

  const titleScore = Math.max(
    textMatchScore(reqTitleCore, hitTitleCore),
    textMatchScore(reqTitle, hitTitleFull)
  );
  let artistScore = textMatchScore(reqArtist, hitArtist);
  // Featured artist may live inside trackName, e.g. "Valhalla Calling (feat. Peyton Parrish)" by Miracle of Sound
  const normReqArtist = normMusicStr(reqArtist);
  const normHitTitleFull = normMusicStr(hitTitleFull);
  if (artistScore < 0.75 && normReqArtist.length >= 4 && normHitTitleFull.includes(normReqArtist)) {
    artistScore = Math.max(artistScore, 0.84);
  }

  let penalty = 0;
  const badMeta = `${hitArtist} ${hit.collectionName || ""} ${hitTitleFull}`.toLowerCase();
  if (/\b(karaoke|lullaby|8-bit|ringtone|tribute to|made famous by|cover version)\b/.test(badMeta) && !/karaoke|tribute|8-bit|cover/i.test(`${reqTitle} ${reqArtist}`)) {
    penalty = 0.45;
  }
  const bonus = hit.previewUrl ? 0.03 : 0;
  const combined = titleScore + artistScore + bonus - penalty;
  const ok = titleScore >= 0.62 && artistScore >= 0.62 && combined >= 1.35 && penalty === 0;
  return { ok, score: combined, titleScore, artistScore };
}

function pickBestItunesMatch(reqTitle, reqArtist, results) {
  let best = null;
  let bestScore = -1;
  let bestIndex = -1;
  for (let i = 0; i < (results || []).length; i++) {
    const hit = results[i];
    const ev = scoreItunesCandidate(reqTitle, reqArtist, hit);
    if (ev.ok && ev.score > bestScore) {
      bestScore = ev.score;
      best = hit;
      bestIndex = i;
    }
  }
  return { hit: best, index: bestIndex, score: bestScore };
}

function buildCleanShortcutQuery(artist, title, album = "") {
  const parts = [artist, title, album]
    .map(x => String(x || "").replace(/[\r\n|]+/g, " ").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

function itunesJsonp(url, timeoutMs = 3200) {
  return new Promise((resolve) => {
    const cbName = `arslanItunesCb${Date.now()}${++_itunesJsonpSeq}`;
    const script = document.createElement("script");
    script.async = true;
    let settled = false;
    const cleanup = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { delete window[cbName]; } catch { window[cbName] = undefined; }
      try { script.remove(); } catch {}
      resolve(val);
    };
    const timer = setTimeout(() => cleanup({ ok: false, results: [] }), timeoutMs);
    window[cbName] = (data) => {
      const results = Array.isArray(data?.results) ? data.results : [];
      cleanup({ ok: true, results });
    };
    script.onerror = () => cleanup({ ok: false, results: [] });
    script.src = `${url}&callback=${cbName}`;
    (document.body || document.head).appendChild(script);
  });
}

const itunesAramaUrl = (term, country, limit) =>
  `https://itunes.apple.com/search?term=${encodeURIComponent(term).replace(/%20/g, "+")}&country=${country}&media=music&entity=song&limit=${limit}`;
export const itunesBekliyor = () => Date.now() < _itunesCooldownUntil;

async function itunesFetch(url, timeoutMs = 3200) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const resp = await fetch(url, { method: "GET", mode: "cors", signal: ctrl?.signal });
    if (timer) clearTimeout(timer);
    if (resp.status === 403 || resp.status === 429) {
      _itunesCooldownUntil = Date.now() + 60000;
      return { ok: false, rateLimited: true, results: [] };
    }
    if (!resp.ok) return { ok: false, results: [] };
    const data = await resp.json();
    const results = Array.isArray(data?.results) ? data.results : [];
    return { ok: true, results };
  } catch {
    if (timer) clearTimeout(timer);
    return { ok: false, results: [] };
  }
}

const queryItunesTrWithRetry = (term, limit = 6) => itunesGetir(itunesAramaUrl(term, "tr", limit));

export async function itunesGetir(url) {
  if (Date.now() < _itunesCooldownUntil) {
    return { ok: false, rateLimited: true, results: [] };
  }
  // Prefer CORS fetch (avoids iOS Safari ORB/nosniff JSONP blocks on itunes.apple.com)
  let res = await itunesFetch(url, 3200);
  if (res.ok || res.rateLimited) return res;
  // Fallback once to JSONP in case fetch CORS is blocked by browser
  res = await itunesJsonp(url, 3000);
  if (!res.ok) {
    _itunesCooldownUntil = Date.now() + 45000;
  }
  return res;
}

function queryDeezerJsonpList(term, limit = 6, timeoutMs = 4200) {
  return new Promise((resolve) => {
    const cbName = `arslanDzCb${Date.now()}${++_itunesJsonpSeq}`;
    const script = document.createElement("script");
    script.async = true;
    let settled = false;
    const cleanup = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { delete window[cbName]; } catch { window[cbName] = undefined; }
      try { script.remove(); } catch {}
      resolve(val);
    };
    const timer = setTimeout(() => cleanup({ ok: false, results: [] }), timeoutMs);
    window[cbName] = (data) => {
      const arr = Array.isArray(data?.data) ? data.data : [];
      cleanup({ ok: true, results: arr });
    };
    script.onerror = () => cleanup({ ok: false, results: [] });
    script.src = `https://api.deezer.com/search?q=${encodeURIComponent(term)}&limit=${limit}&output=jsonp&callback=${cbName}`;
    (document.body || document.head).appendChild(script);
  });
}

function buildSmartFallbackExportQuery(artist, title, album = "") {
  const cleanTitle = stripTrackNoise(title) || title;
  const cleanAlbum = stripTrackNoise(album);
  const singleWordNonAscii = !/\s/.test(cleanTitle.trim()) && /[^\x00-\x7F]/.test(`${artist} ${cleanTitle}`);
  if (singleWordNonAscii && cleanAlbum && cleanAlbum.length <= 28) {
    return buildCleanShortcutQuery(artist, cleanTitle, cleanAlbum);
  }
  return buildCleanShortcutQuery(artist, cleanTitle);
}

async function verifyTrackInAppleMusicTR(title, artist) {
  const rawQuery = buildCleanShortcutQuery(artist, title);
  const asciiQuery = buildCleanShortcutQuery(foldAsciiMusic(artist), foldAsciiMusic(title));
  let anyReachable = false;

  // ENGINE 1: Apple Music TR (CORS fetch -> JSONP fallback, 45-60s cooldown on rate-limit)
  const resRaw = await queryItunesTrWithRetry(rawQuery, 6);
  if (resRaw.ok) anyReachable = true;
  let matched = resRaw.ok ? pickBestItunesMatch(title, artist, resRaw.results) : { hit: null, index: -1 };
  let winningQuery = rawQuery;
  let isRank1 = Boolean(matched.hit && matched.index === 0);

  if (resRaw.ok && !matched.hit && asciiQuery && asciiQuery.toLowerCase() !== rawQuery.toLowerCase()) {
    const resAscii = await queryItunesTrWithRetry(asciiQuery, 6);
    if (resAscii.ok) {
      matched = pickBestItunesMatch(title, artist, resAscii.results);
      if (matched.hit) {
        winningQuery = asciiQuery;
        isRank1 = matched.index === 0;
      }
    }
  }

  if (matched.hit) {
    const hit = matched.hit;
    const officialArtist = hit.artistName || artist;
    const officialTitle = hit.trackName || title;
    const officialAlbum = hit.collectionName || "";

    let exportQuery = winningQuery;
    let rank1Verified = isRank1;
    if (!rank1Verified && Date.now() >= _itunesCooldownUntil) {
      const cleanTitle = stripTrackNoise(officialTitle) || officialTitle;
      const cleanAlbum = stripTrackNoise(officialAlbum);
      const altQuery = buildCleanShortcutQuery(officialArtist, cleanTitle, cleanAlbum);
      if (altQuery && altQuery.toLowerCase() !== winningQuery.toLowerCase()) {
        const check = await queryItunesTrWithRetry(altQuery, 3);
        if (check.ok && check.results.length && (check.results[0].trackId === hit.trackId || scoreItunesCandidate(officialTitle, officialArtist, check.results[0]).ok)) {
          exportQuery = altQuery;
          rank1Verified = true;
        }
      }
      if (!rank1Verified) exportQuery = buildSmartFallbackExportQuery(officialArtist, officialTitle, officialAlbum);
    }

    const art = (hit.artworkUrl100 || hit.artworkUrl60 || "").replace(/100x100bb|60x60bb/i, "200x200bb");
    const directUrl = hit.trackViewUrl || (hit.trackId ? `https://music.apple.com/tr/song/${hit.trackId}` : `https://music.apple.com/tr/search?term=${encodeURIComponent(exportQuery)}`);
    return {
      verified: true,
      reachable: true,
      verifySource: "apple",
      rank1Verified,
      trackId: hit.trackId || null,
      title: officialTitle,
      artist: officialArtist,
      album: officialAlbum,
      genre: hit.primaryGenreName || "",
      artwork: art,
      appleUrl: directUrl,
      directMatch: true,
      previewUrl: hit.previewUrl || "",
      durationMs: Number(hit.trackTimeMillis) || 210000,
      exportQuery
    };
  }

  // ENGINE 2: Deezer JSONP strict catalog verification (100% reliable on iOS Safari PWA)
  const dzRaw = await queryDeezerJsonpList(rawQuery, 6, 4200);
  if (dzRaw.ok) anyReachable = true;
  let dzList = dzRaw.results || [];
  let dzMapped = dzList.map(d => ({
    trackId: d.id,
    trackName: d.title_short || d.title || "",
    artistName: d.artist?.name || "",
    collectionName: d.album?.title || "",
    previewUrl: d.preview || "",
    artwork: d.album?.cover_medium || d.album?.cover || "",
    durationMs: (Number(d.duration) || 210) * 1000
  }));
  let dzMatch = pickBestItunesMatch(title, artist, dzMapped);

  if (dzRaw.ok && !dzMatch.hit && asciiQuery && asciiQuery.toLowerCase() !== rawQuery.toLowerCase()) {
    const dzAscii = await queryDeezerJsonpList(asciiQuery, 6, 4200);
    if (dzAscii.ok) {
      dzMapped = (dzAscii.results || []).map(d => ({
        trackId: d.id,
        trackName: d.title_short || d.title || "",
        artistName: d.artist?.name || "",
        collectionName: d.album?.title || "",
        previewUrl: d.preview || "",
        artwork: d.album?.cover_medium || d.album?.cover || "",
        durationMs: (Number(d.duration) || 210) * 1000
      }));
      dzMatch = pickBestItunesMatch(title, artist, dzMapped);
    }
  }

  if (dzMatch.hit) {
    const h = dzMatch.hit;
    const officialArtist = h.artistName || artist;
    const officialTitle = h.trackName || title;
    const officialAlbum = h.collectionName || "";
    const exportQuery = buildSmartFallbackExportQuery(officialArtist, officialTitle, officialAlbum);
    return {
      verified: true,
      reachable: true,
      verifySource: "deezer",
      rank1Verified: dzMatch.index === 0,
      trackId: h.trackId ? `dz_${h.trackId}` : null,
      title: officialTitle,
      artist: officialArtist,
      album: officialAlbum,
      artwork: h.artwork,
      appleUrl: `https://music.apple.com/tr/search?term=${encodeURIComponent(exportQuery)}`,
      directMatch: false,
      previewUrl: h.previewUrl || "",
      durationMs: h.durationMs || 210000,
      exportQuery
    };
  }

  return { verified: false, reachable: anyReachable };
}

async function enrichTrackWithAppleMusic(title, artist) {
  const rawTerm = `${artist} ${title}`.trim();
  const fallbackUrl = `https://music.apple.com/tr/search?term=${encodeURIComponent(rawTerm)}`;
  try {
    const res = await verifyTrackInAppleMusicTR(title, artist);
    if (res.verified) return res;
  } catch {}
  return { verified: false, artwork: "", appleUrl: fallbackUrl, directMatch: false, album: "", previewUrl: "", durationMs: 210000 };
}

export const sarkiBilgi = verifyTrackInAppleMusicTR;
export const listeKuruluyor = () => musicLoading;
export const kurulumNotu = () => musicLoadingNote || "🎧 Liste kuruluyor...";
export const sarkiDogrula = (aday, adet, onProgress, ayar) => verifyCandidatePool(aday, adet, new Set(), new Set(), onProgress, ayar);

// ayar: { sesli: yalnız önizlemesi olanlar, bolum: antrenman bölümü }
async function verifyCandidatePool(adaylar, neededCount, seenTrackIds, seenNormKeys, onProgress, ayar = {}) {
  const candidates = adaylar.filter(c => !engelliMi(c));
  const accepted = [];
  const rejected = [];
  let reachableCount = 0;
  const CHUNK = 3;
  for (let i = 0; i < candidates.length && accepted.length < neededCount; i += CHUNK) {
    const slice = candidates.slice(i, i + CHUNK);
    const results = await Promise.all(slice.map(async (cand) => {
      try {
        const res = await verifyTrackInAppleMusicTR(cand.title, cand.artist);
        return { cand, res };
      } catch {
        return { cand, res: { verified: false, reachable: false } };
      }
    }));
    for (const { cand, res } of results) {
      if (res.reachable) reachableCount++;
      if (accepted.length >= neededCount) break;
      if (!res.verified) {
        rejected.push(`${cand.artist} - ${cand.title}`);
        continue;
      }
      if (engelliMi(res) || (ayar.sesli && !res.previewUrl)) continue;
      const tid = res.trackId ? String(res.trackId) : "";
      const normKey = `${normMusicStr(res.artist)}__${normMusicStr(stripTrackNoise(res.title))}`;
      if ((tid && seenTrackIds.has(tid)) || seenNormKeys.has(normKey)) continue;
      if (tid) seenTrackIds.add(tid);
      seenNormKeys.add(normKey);
      accepted.push({
        id: tid ? `am_${tid}` : `${res.title}_${res.artist}`.toLowerCase().replace(/[^a-z0-9]/g, "_"),
        title: res.title,
        artist: res.artist,
        genre: cand.genre || "",
        reason: cand.reason || "",
        mood: selectedMood,
        artwork: res.artwork,
        appleUrl: res.appleUrl,
        directMatch: Boolean(res.directMatch),
        verified: true,
        verifySource: res.verifySource || "apple",
        rank1Verified: res.rank1Verified,
        trackId: res.trackId,
        album: res.album,
        previewUrl: res.previewUrl,
        durationMs: res.durationMs,
        exportQuery: res.exportQuery,
        ...(ayar.bolum ? { bolum: ayar.bolum } : {})
      });
    }
    if (typeof onProgress === "function") onProgress(accepted.length);
    if (i + CHUNK < candidates.length && accepted.length < neededCount) await sleep(120);
  }
  return { accepted, rejected, reachableCount };
}

// ================= MANUAL SONG SEARCH & ADD =================
export async function searchManualTrack(mode = "favori") {
  const inp = document.getElementById(`manualSearchInput-${mode}`);
  const q = (inp?.value || manualSearchQuery || "").trim();
  if (!q) { showToast("Aramak için şarkı veya sanatçı adı yaz.", { type: "info" }); return; }
  manualSearchQuery = q;
  manualSearchLoading = true;
  manualSearchResults = [];
  renderMuzik();

  try {
    const itRes = await queryItunesTrWithRetry(q, 5);
    let mapped = [];
    if (itRes.results.length) {
      mapped = itRes.results.slice(0, 5).map(hit => {
        const title = hit.trackName || "";
        const artist = hit.artistName || "";
        const rawTerm = `${artist} ${title}`.trim();
        return {
          id: hit.trackId ? `am_${hit.trackId}` : sarkiAnahtar({ title, artist }),
          title,
          artist,
          genre: hit.primaryGenreName || "",
          reason: "",
          artwork: (hit.artworkUrl100 || hit.artworkUrl60 || "").replace(/100x100bb|60x60bb/i, "200x200bb"),
          appleUrl: hit.trackViewUrl || `https://music.apple.com/tr/search?term=${encodeURIComponent(rawTerm)}`,
          previewUrl: hit.previewUrl || "",
          durationMs: Number(hit.trackTimeMillis) || 210000
        };
      });
    } else {
      const dzRes = await queryDeezerJsonpList(q, 5, 4500);
      const dzArr = dzRes.results || [];
      mapped = dzArr.slice(0, 5).map(dz => {
        const title = dz.title_short || dz.title || "";
        const artist = dz.artist?.name || "";
        const rawTerm = `${artist} ${title}`.trim();
        return {
          id: dz.id ? `am_dz_${dz.id}` : sarkiAnahtar({ title, artist }),
          title,
          artist,
          genre: "",
          reason: "",
          artwork: dz.album?.cover_medium || dz.album?.cover || "",
          appleUrl: `https://music.apple.com/tr/search?term=${encodeURIComponent(rawTerm)}`,
          previewUrl: dz.preview || "",
          durationMs: (Number(dz.duration) || 210) * 1000
        };
      });
    }
    manualSearchResults = mapped.filter(x => x.title && x.artist);
    if (!manualSearchResults.length) showToast("Sonuç bulunamadı, farklı bir yazım dene.", { type: "info" });
  } catch {
    showToast("Arama sırasında hata oluştu.", { type: "error" });
  } finally {
    manualSearchLoading = false;
    renderMuzik();
  }
}

export function clearManualSearch() {
  manualSearchQuery = "";
  document.querySelectorAll('[id^="manualSearchInput-"]').forEach(el => { el.value = ""; });
  manualSearchResults = [];
  if (playingMode === "search") stopPlaylistPreview();
  renderMuzik();
}

export function addManualSearchResult(idx, target = "favori") {
  ensureMusicState();
  const track = manualSearchResults[idx];
  if (!track) return;
  if (target === "ortak") {
    if (ortakListe().some(c => ayniSarki(c, track))) {
      showToast(`💑 "${track.title}" zaten ortak listede.`, { type: "info" });
      return;
    }
    ortagaEkle(track, profileDisplayName());
    saveLocal();
    pushSharedToCloud();
    showToast(`💑 "${track.title}" ortak listeye eklendi!`, { type: "success" });
  } else {
    if (state.music.favorites.some(f => ayniSarki(f, track))) {
      showToast(`⭐ "${track.title}" zaten kayıtlılarda.`, { type: "info" });
      return;
    }
    state.music.favorites.unshift({ ...track, savedAt: Date.now() });
    saveLocal();
    pushPersonalToCloud();
    showToast(`⭐ "${track.title}" kayıtlılara eklendi!`, { type: "success" });
  }
  renderMuzik();
}

function buildTasteMemoryContext(isDiscovery = false, mood = "") {
  ensureMusicState();
  const moodFavs = mood
    ? state.music.favorites.filter(f => enerjiUyar(f, mood))
    : state.music.favorites;
  const favSample = moodFavs.slice(0, 8).map(f => `${f.artist} - ${f.title}`);
  const dislikedSample = state.music.disliked.slice(0, 25).map(d => `${d.artist} - ${d.title}`);
  const histTracks = (state.music.history || []).slice(0, 3).flatMap(h => Array.isArray(h.tracks) ? h.tracks : []);
  const recentTracks = [...state.music.lastRecs, ...histTracks];
  const recentSample = recentTracks.map(r => `${r.artist} - ${r.title}`);
  const avoidAll = [...new Set([...dislikedSample, ...recentSample])].slice(0, 42);
  const recentArtists = isDiscovery
    ? [...new Set(recentTracks.slice(0, 24).map(r => r.artist).filter(Boolean))].slice(0, 16)
    : [];
  return {
    zevkHint: zevkIstemi(),
    favHint: favSample.length ? `Kullanıcının sevdiği referans tatlar (aynı şarkıları değil, bu zevke yakın yeni isimleri bul): ${favSample.join(", ")}.` : "",
    avoidHint: avoidAll.length ? `Şu şarkıları KESİNLİKLE tekrar önerme: ${avoidAll.join(", ")}.` : "",
    artistAvoidHint: recentArtists.length ? `Son listelerde çok çıktığı için bu sanatçıları BU SEFER KULLANMA: ${recentArtists.join(", ")}.` : ""
  };
}

function getStyleDirective(style) {
  if (style === "Yeni Keşif") {
    return `KEŞİF KURALI (ÇOK ÖNEMLİ):
- Ana akım Top 50, TikTok viral hitleri, radyolarda sürekli çalan klişe pop şarkıları KESİNLİKLE SEÇME.
- Gerçek (uydurma olmayan) ve Apple Music'te bulunan; ama indie, alternatif, underground, lokal sahne, gizli kalmış albüm parçaları (deep cuts) veya niş uluslararası sanatçılardan oluşan taze bir seçki kur.
- En az %75'i dinleyicinin muhtemelen daha önce radyolarda duymadığı, kaliteli ama keşif hissi veren parçalar olsun.
- Her sanatçıdan en fazla 1 şarkı seç.`;
  }
  if (style === "Klasik") {
    return `KLASİK KURALI:
- Zamansız başyapıtlar, kült albüm parçaları ve döneminin unutulmaz efsanelerini seç; son 2 yılın viral pop şarkılarını koyma.
- Her sanatçıdan en fazla 1 şarkı seç.`;
  }
  return `POPÜLER KURALI:
- Enerjisi yüksek, sevilen güçlü hitler ve akıcı eşlik edilebilir parçalar seç; yine de her sanatçıdan en fazla 1 şarkı olsun.`;
}

// JARVIS'e anlatılan tarifle liste: ekrandaki süzgeçler karışmasın diye kurulurken kenara konur, bitince geri gelir.
export async function djListe(tarif, { adet = 12, dil = "", sakla = false } = {}) {
  if (musicLoading) return { hata: "DJ zaten bir liste kuruyor" };
  const eski = [selectedMood, selectedStyle, selectedLang, selectedEra, selectedArc, selectedCount, selectedHours], once = state.music.lastRecs;
  const n = Math.round(Number(adet)) || 12;
  selectedMood = "Anlattığın"; selectedEra = "Karışık"; selectedArc = "Akıcı"; selectedStyle = "Popüler"; selectedLang = LANGS.includes(dil) ? dil : "Karışık";
  if (n > 15) { selectedHours = Math.min(6, Math.max(1, Math.round(n / 17))); } else { selectedHours = 0; selectedCount = Math.max(8, n); }
  try {
    await generateMusicRecommendations(String(tarif).slice(0, 700));
    if (state.music.lastRecs === once || musicError) return { hata: musicError || "Liste kurulamadı" };
    if (sakla) saveCurrentPlaylist();
    return { ad: state.music.lastPlaylistTitle, sayi: state.music.lastRecs.length };
  } finally {
    [selectedMood, selectedStyle, selectedLang, selectedEra, selectedArc, selectedCount, selectedHours] = eski;
    renderMuzik();
  }
}
export async function generateMusicRecommendations(customScenario = "") {
  if (!state.config.geminiKey) {
    musicError = "AI Müzik önerisi için Ayarlar'dan Gemini API anahtarını ekle.";
    renderMuzik();
    return;
  }
  ensureMusicState();
  const sahne = customScenario ? "" : (secenek === "simdi" ? simdiSenaryo() : (SECENEKLER.find(x => x.k === secenek)?.text || ""));
  const note = customScenario || [musicNote.trim(), sahne].filter(Boolean).join(". Sahne: ");
  const plan = !customScenario && selectedMood === "Antrenman" && secenek === "Antrenman" && !selectedHours ? antrenmanPlani() : null;
  stopPlaylistPreview();
  djSozTemizle();
  musicError = "";
  musicLoading = true;
  musicLoadingNote = "🎧 DJ YK seti kuruyor...";
  renderMuzik();

  try {
    const isHourMode = selectedHours > 0;
    const targetCount = plan ? plan.adet : isHourMode
      ? Math.min(108, Math.max(16, selectedHours * 17))
      : Math.min(15, Math.max(8, Number(selectedCount) || 12));
    const BATCH_SIZE = plan ? 25 : 18;
    const totalBatches = Math.ceil(targetCount / BATCH_SIZE);
    const isDiscovery = selectedStyle === "Yeni Keşif";
    const { favHint, zevkHint, avoidHint, artistAvoidHint } = buildTasteMemoryContext(isDiscovery, selectedMood);
    const styleDirective = getStyleDirective(selectedStyle);
    const bolumSira = ["isinma", "agir", "sakin"];
    const moodDirective = plan
      ? `BÖLÜMLÜ LİSTE (${plan.ad}, ${plan.dk} dakika). Her şarkıya "bolum" alanı yaz; sıra isinma, agir, sakin. En az şu kadar aday ver: ${bolumSira.map(k => `${k} ${plan.sayi[k] + (k === "agir" ? 5 : 2)} (${plan.bolum[k].tarif})`).join("; ")}.${plan.dusuk ? " Bugün enerjisi düşük: ağır bölüm güçlü ama yormayan bir tonda olsun." : ""}${plan.hafif ? " Dinleyici hafif egzersiz yapıyor: sert, agresif ve küfürlü şarkı koyma." : ` ${sporIstemi()}`}`
      : (selectedMood === "Antrenman" && getProfileGoal().hafif ? "Hafif egzersiz: düzenli ritimli, yumuşak, sert olmayan şarkılar." : (MOOD_DIRECTIVES[selectedMood] || ""));
    const gymObj = selectedMood === "Antrenman" && !getProfileGoal().hafif ? GYM_SUBTYPES.find(g => g.id === selectedGymSubtype) : null;
    const gymLine = gymObj ? `ANTRENMAN TARZ ODAĞI (${gymObj.label}): ${gymObj.desc}` : "";
    const eraLine = selectedEra && selectedEra !== "Karışık"
      ? `Dönem / Tempo (${selectedEra}): ${ERA_DIRECTIVES[selectedEra] || selectedEra}`
      : "";
    const arcLine = `Akış eğrisi (${selectedArc}): ${ARC_DIRECTIVES[selectedArc] || selectedArc}`;
    const isNordic = Boolean(gymObj) && selectedGymSubtype === "Nordic / Viking";
    const langRule = isNordic
      ? "İskandinav (Eski Norsça, Norveççe, İzlandaca, İngilizce) Nordic/Viking parçaları seç; Türkçe pop karıştırma."
      : (selectedLang === "Türkçe"
          ? "SADECE Türkçe şarkılar seç."
          : selectedLang === "Yabancı"
            ? "SADECE yabancı (Türkçe olmayan) şarkılar seç."
            : (gymObj
                ? "Yüksek tempolu sert yabancı ve sert Türkçe (rap/rock) parçaları harmanla; yumuşak Türkçe pop KOYMA."
                : "Türkçe ve yabancı şarkıları dengeli harmanla."));
    const flowRule = plan ? "Bölümlerin temposuna uy; bölüm içinde geçişler akıcı olsun." : selectedMood === "Antrenman" && selectedArc === "Akıcı"
      ? "İlk şarkıdan son şarkıya kadar yüksek enerji ve sert ritmi koru; ısınma/soğuma diye yavaş şarkı koyma."
      : "Playlist akışı (açılış, gelişme, zirve, kapanış) seçilen eğriye ve moda tam otursun; arka arkaya aynı alt-türden sıkıcı tekrar yapma.";

    const verifiedTracks = [];
    const rawFallbackTracks = [];
    let katalogCevabi = 0; // Apple kataloğu en az bir aramaya cevap verdi mi
    const seenTrackIds = new Set();
    // Yeni Keşif'te favoriler ve son listelerde çıkanlar geri gelmez.
    const seenNormKeys = new Set(isDiscovery ? bilinenAnahtarlar() : []);
    const rejectedList = [];
    let plTitle = "";
    const histId = `pl_${Date.now()}`;

    const commitProgress = (isFirstCommit) => {
      if (plan) verifiedTracks.sort((a, b) => bolumSira.indexOf(a.bolum) - bolumSira.indexOf(b.bolum));
      state.music.antrenmanGunu = plan ? todayISO() : "";
      state.music.lastPlaylistTitle = plTitle || `${selectedMood}${isHourMode ? ` (${selectedHours} Saat)` : ""} Mix`;
      state.music.lastRecs = [...verifiedTracks];
      if (isFirstCommit) {
        blindRevealed = new Set();
        state.music.history.unshift({
          id: histId,
          title: state.music.lastPlaylistTitle,
          mood: selectedMood,
          style: selectedStyle,
          lang: selectedLang,
          era: selectedEra,
          createdAt: new Date().toISOString(),
          tracks: [...verifiedTracks]
        });
        // Kayıt şişmesin: son on liste durur, eskiler en çok 40 şarkıyla.
        state.music.history = state.music.history.slice(0, 10).map((h, i) => (i && h.tracks?.length > 40 ? { ...h, tracks: h.tracks.slice(0, 40) } : h));
      } else if (state.music.history[0]?.id === histId) {
        state.music.history[0].tracks = [...verifiedTracks];
      }
      saveLocal();
      renderMuzik();
    };

    let committedFirst = false;

    for (let b = 0; b < totalBatches; b++) {
      const remaining = targetCount - verifiedTracks.length;
      if (remaining <= 0) break;
      const batchNeed = Math.min(BATCH_SIZE, remaining);
      // Over-fetch ~45% buffer so Apple Music TR verification yields 100% lossless target count
      const askCount = plan ? Math.min(33, targetCount + 9) : Math.min(25, Math.max(batchNeed + 4, Math.ceil(batchNeed * 1.45)));

      musicLoadingNote = totalBatches > 1
        ? `🎧 DJ YK • Bölüm ${b + 1}/${totalBatches} adayları seçiyor (${verifiedTracks.length}/${targetCount})...`
        : `🎧 DJ YK ${targetCount} şarkılık seti kuruyor...`;
      renderMuzik();

      const alreadyPickedLine = verifiedTracks.length
        ? `BU LİSTEYE ZATEN EKLENENLER (ASLA TEKRARLAMA): ${verifiedTracks.slice(-45).map(x => `${x.artist} - ${x.title}`).join(", ")}.`
        : "";
      const rejectedHint = rejectedList.length
        ? `APPLE MUSIC TR'DE BULUNAMAYANLAR (BUNLARI TEKRAR YAZMA): ${rejectedList.slice(-20).join(", ")}.`
        : "";
      const durationContext = isHourMode
        ? `Hedef süre: ${selectedHours} saatlik kesintisiz playlist (Bölüm ${b + 1}/${totalBatches}).`
        : "";
      const intentDirective = note
        ? `ÖNCELİKLİ KULLANICI TALEBİ (EN YÜKSEK ÖNCELİK): "${note}"
- Kullanıcı tek kelime, kısa bir sahne, film/yönetmen, şehir, duygu, sanatçı veya yemek/ortam adı yazmış olabilir (örn. "rakı", "tarantino", "yağmur", "berlin 03:00", "90lar rock", "ağır bench").
- Önce bu kısa ifadenin kültürel, dönemsel, dilsel, tempo (BPM) ve atmosferik niyetini derinlemesine çöz.
- Kullanıcının yazdığı talep arayüzdeki filtrelerden biriyle açıkça çelişirse (ör. arayüzde "Antrenman" veya "Yabancı" seçili ama kullanıcı "rakı" yazmışsa), çelişen filtreyi yok say ve kullanıcı talebini esas al.
- Taleple çelişmeyen TÜM aktif filtreleri (Dönem, Akış Eğrisi, Stil, Dil) ise %100 hassasiyetle uygula.`
        : `FİLTRE ODAKLI KÜRASYON MODU (SERBEST NOT YOK):
- Kullanıcı tüm tercihlerini aşağıdaki filtrelerle belirledi. Seçili HER filtreyi (Mod, Antrenman Tarzı, Stil, Dönem/BPM, Akış Eğrisi, Dil) %100 sıkı ve tavizsiz uygula.
- Dönem filtresi seçiliyse başka onyıldan tek şarkı bile sızdırma; Dil filtresi seçiliyse tek istisna yapma; Mod enerjisine uymayan jenerik şarkı koyma.`;

      const prompt = `Sen **DJ YK** — dünyaca tanınan, ansiklopedik katalog bilgisine sahip ödüllü bir Müzik Küratörü, Müzikolog ve DJ'sin (Apple Music, BBC Radio 6, Boiler Room ve kült film müzikleri düzeyinde kulak). ArslanLife'ın tüm müzik kürasyonu tamamen sana emanet.
Kullanıcının niyetine göre Apple Music Türkiye kataloğunda %100 gerçekten var olan tam ${askCount} aday şarkılık ${totalBatches > 1 ? `bölüm (${b + 1}/${totalBatches})` : "ustaca örülmüş bir playlist"} kur.

${intentDirective}

ARAYÜZ BAĞLAMI (kullanıcı talebiyle çelişmiyorsa uygula):
- Mod: ${selectedMood} ${moodDirective ? `(${moodDirective})` : ""}
${gymLine ? `- ${gymLine}` : ""}
- Dil tercihi: ${selectedLang} (${langRule})
${eraLine ? `- ${eraLine}` : ""}
${arcLine ? `- ${arcLine}` : ""}
${durationContext ? `- ${durationContext}` : ""}
- Stil: ${styleDirective}
${zevkHint}
${favHint}
${avoidHint}
${artistAvoidHint}
${alreadyPickedLine}
${rejectedHint}

USTA KÜRATÖR KURALLARI:
1. %100 GERÇEK APPLE MUSIC KATALOĞU: Yalnızca Apple Music Türkiye'de gerçekten yayınlanmış, resmi sanatçı ve tam şarkı adını bildiğin kayıtları yaz. Emin olmadığın, yarım hatırladığın veya uydurma şarkı adı ASLA yazma.
2. BPM & HARMONİK AKIŞ: Parçaları rastgele yığma; gerçek bir DJ/radyo seti gibi tempo (BPM), enstrümantasyon ve duygu geçişlerini sırala. ${flowRule}
3. KLİŞEDEN KAÇIN, DERİN SEÇ: İlk akla gelen 5 jenerik radyo hitini yığmak yerine, güçlü ana parçalarla rafine "deep cut" ve kült seçimleri dengeli harmanla.
4. SANATÇI ÇEŞİTLİLİĞİ: Kullanıcı özellikle tek bir sanatçı istemedikçe aynı sanatçıdan en fazla ${isHourMode ? "2" : "1"} parça seç.
5. ${totalBatches > 1 ? "reason alanını çok kısa tut (en fazla 5-6 kelime)." : "reason 1 kısa, müzikolojik açıdan keskin cümle olsun (tempo/enstrüman/his)."}
${b === 0 ? `6. playlistTitle klişe olmasın; atmosferi yakalayan yaratıcı Türkçe ad bul (en fazla 4-5 kelime).${state.music.lastPlaylistTitle ? ` Önceki adı ("${state.music.lastPlaylistTitle}") tekrarlama.` : ""}
7. curatorNote: Niyeti nasıl okuduğunu ve kurduğun BPM/atmosfer akışını anlatan tek kısa Türkçe cümle (en fazla 12 kelime).` : ""}
SADECE şu JSON formatında yanıt ver:
{"playlistTitle":"${b === 0 ? "Özgün Türkçe playlist adı" : (plTitle || `${selectedMood} Mix`)}","curatorNote":"${b === 0 ? "Kısa küratör vizyon notu" : ""}","tracks":[{"title":"Şarkı Adı","artist":"Sanatçı","genre":"Alt Tür","reason":"Kısa neden"${plan ? ',"bolum":"isinma"' : ""}}]}`;

      let parsed;
      try {
        const raw = await callGemini([{ text: prompt }], true, {
          preferLite: true,
          fast: true,
          maxOutputTokens: askCount > 25 ? 3600 : (askCount > 18 ? 2700 : 2100),
          temperature: isDiscovery ? 0.82 : 0.72
        });
        parsed = extractJsonObject(raw);
      } catch (batchErr) {
        if (b === 0) throw batchErr;
        showToast(`⚠️ Bölüm ${b + 1} alınamadı, ${verifiedTracks.length} doğrulanmış şarkıyla tamamlandı.`, { type: "info", duration: 3200 });
        break;
      }

      const list = Array.isArray(parsed) ? parsed : (parsed?.tracks || []);
      if (b === 0 && !list.length) throw new Error("Şarkı listesi oluşturulamadı.");
      if (b === 0) {
        plTitle = String(parsed?.playlistTitle || `${selectedMood}${isHourMode ? ` (${selectedHours} Saat)` : ""} Mix`).trim();
        state.music.lastCuratorNote = String(parsed?.curatorNote || "").trim();
      }

      const cleanCandidates = list.filter(t => t && t.title && t.artist);
      if (rawFallbackTracks.length < targetCount) rawFallbackTracks.push(...cleanCandidates);
      musicLoadingNote = `🍎 Apple Music TR doğrulaması (${verifiedTracks.length}/${targetCount})...`;
      renderMuzik();

      const ilerleme = (doneInBatch) => {
        musicLoadingNote = `🍎 Apple Music TR doğrulaması (${Math.min(targetCount, verifiedTracks.length + doneInBatch)}/${targetCount})...`;
        renderMuzik();
      };
      // Bölümlü listede her bölüm kendi sayısı kadar şarkı alır; soğuma en sonda diye düşmesin.
      const parcalar = plan
        ? bolumSira.map(k => ({ aday: cleanCandidates.filter(t => (bolumSira.includes(t.bolum) ? t.bolum : "agir") === k), adet: plan.sayi[k], ayar: { bolum: k } }))
        : [{ aday: cleanCandidates, adet: batchNeed, ayar: {} }];
      for (const pr of parcalar) {
        const { accepted, rejected, reachableCount } = await verifyCandidatePool(pr.aday, pr.adet, seenTrackIds, seenNormKeys, ilerleme, pr.ayar);
        katalogCevabi += reachableCount;
        verifiedTracks.push(...accepted);
        rejectedList.push(...rejected);
      }

      if (verifiedTracks.length) {
        commitProgress(!committedFirst);
        committedFirst = true;
      }
    }

    // Top-up recovery pass if any tracks were filtered out and we are short of targetCount
    const missing = targetCount - verifiedTracks.length;
    if (missing > 0 && verifiedTracks.length > 0 && targetCount <= 25) {
      const topupAsk = Math.min(14, missing + 5);
      musicLoadingNote = `🔄 Eksik ${missing} şarkı için Apple Music TR telafisi yapılıyor...`;
      renderMuzik();
      try {
        const excludeAll = [
          ...verifiedTracks.map(x => `${x.artist} - ${x.title}`),
          ...rejectedList.slice(-25)
        ].join(", ");
        const topupPrompt = `Sen DJ YK. "${plTitle}" playlisti için Apple Music Türkiye'de %100 kesin var olan ${topupAsk} YENİ telafi şarkısı seç.
${zevkHint}
Tema/Niyet: ${plan ? `${plan.ad}, ${plan.bolum.agir.tarif}. ` : ""}${note || `${selectedMood} / ${gymObj ? gymObj.label : selectedStyle} / ${selectedLang}`}
Küratör notu: ${state.music.lastCuratorNote || selectedMood}
Şu şarkıları ve katalogda bulunamayanları ASLA yazma: ${excludeAll}.
SADECE şu JSON formatında yanıt ver:
{"tracks":[{"title":"Şarkı Adı","artist":"Sanatçı","genre":"Alt Tür","reason":"Kısa neden"}]}`;
        const rawTop = await callGemini([{ text: topupPrompt }], true, {
          preferLite: true,
          fast: true,
          maxOutputTokens: 1200,
          temperature: 0.72
        });
        const parsedTop = extractJsonObject(rawTop);
        const topList = (Array.isArray(parsedTop) ? parsedTop : (parsedTop?.tracks || [])).filter(t => t && t.title && t.artist);
        const { accepted: extra } = await verifyCandidatePool(topList, missing, seenTrackIds, seenNormKeys, (doneExtra) => {
          musicLoadingNote = `🍎 Telafi doğrulaması (${Math.min(targetCount, verifiedTracks.length + doneExtra)}/${targetCount})...`;
          renderMuzik();
        }, plan ? { bolum: "agir" } : {});
        if (extra.length) {
          verifiedTracks.push(...extra);
          commitProgress(!committedFirst);
          committedFirst = true;
        }
      } catch {}
    }

    let usedUnverifiedFallback = false;
    // Doğrulanmamış liste yalnız kataloğa hiç ulaşılamadığında yüklenir; ulaşılıp bulunamayan şarkı uydurma sayılır.
    if (!verifiedTracks.length && katalogCevabi) throw new Error("Önerilen şarkılar Apple Music kataloğunda bulunamadı, tekrar dene.");
    if (!verifiedTracks.length && rawFallbackTracks.length) {
      usedUnverifiedFallback = true;
      for (const t of rawFallbackTracks.filter(x => !engelliMi(x)).slice(0, targetCount)) {
        const rawTerm = buildCleanShortcutQuery(t.artist, t.title);
        verifiedTracks.push({
          id: `${t.title}_${t.artist}`.toLowerCase().replace(/[^a-z0-9]/g, "_"),
          title: t.title,
          artist: t.artist,
          genre: t.genre || "",
          reason: t.reason || "",
          mood: selectedMood,
          artwork: "",
          appleUrl: `https://music.apple.com/tr/search?term=${encodeURIComponent(rawTerm)}`,
          directMatch: false,
          verified: false,
          album: "",
          previewUrl: "",
          durationMs: 210000,
          exportQuery: rawTerm,
          ...(plan ? { bolum: bolumSira.includes(t.bolum) ? t.bolum : "agir" } : {})
        });
      }
      commitProgress(!committedFirst);
      committedFirst = true;
    }

    if (!verifiedTracks.length) {
      throw new Error("Şarkı listesi oluşturulamadı, lütfen tekrar dene.");
    }

    musicLoading = false;
    musicLoadingNote = "";
    saveLocal();
    pushPersonalToCloud();
    renderMuzik();
    showToast(
      usedUnverifiedFallback
        ? `⚠️ Katalog doğrulamasına şu an erişilemedi — ${verifiedTracks.length} şarkı doğrudan yüklendi.`
        : `✅ ${verifiedTracks.length}/${targetCount} şarkı katalogda doğrulandı!`,
      { type: usedUnverifiedFallback ? "info" : "success", duration: 3200 }
    );
  } catch (e) {
    musicError = `Müzik önerisi alınamadı: ${hataSozu(e, "Bağlantıyı kontrol edip birazdan tekrar dene.")}`;
  } finally {
    musicLoading = false;
    musicLoadingNote = "";
    renderMuzik();
  }
}

export async function extendMusicPlaylist() {
  if (!state.config.geminiKey || extendingList || musicLoading) return;
  ensureMusicState();
  if (!state.music.lastRecs.length) return;
  extendingList = true;
  renderMuzik();

  try {
    const existing = state.music.lastRecs.map(t => `${t.artist} - ${t.title}`);
    const disliked = state.music.disliked.slice(0, 20).map(d => `${d.artist} - ${d.title}`);
    const avoid = [...new Set([...existing, ...disliked])].join(", ");
    const prompt = `Sen DJ YK — usta müzik küratörü ve DJ'sin. "${state.music.lastPlaylistTitle || selectedMood}" playlistinin son şarkısından devralarak BPM, tonal atmosfer, dil ve dönem tutarlılığını bozmadan Apple Music Türkiye'de %100 kesin var olan 9 YENİ devam şarkısı seç.
Küratör vizyonu: ${state.music.lastCuratorNote || selectedMood}
Son çalan parçalar (bu akışı sürdür): ${existing.slice(-6).join(", ")}.
Aynı sanatçıdan tekrar koyma ve bunları KESİNLİKLE önerme: ${avoid}.
SADECE şu JSON formatında yanıt ver:
{"tracks":[{"title":"Şarkı Adı","artist":"Sanatçı","genre":"Alt Tür","reason":"1 kısa müzikolojik neden"}]}`;

    const raw = await callGemini([{ text: prompt }], true, { preferLite: true, fast: true, maxOutputTokens: 950, temperature: 0.74 });
    const parsed = extractJsonObject(raw);
    const list = (Array.isArray(parsed) ? parsed : (parsed.tracks || [])).filter(t => t && t.title && t.artist);
    if (!list.length) throw new Error("Ek şarkı bulunamadı");

    const seenTids = new Set(state.music.lastRecs.map(x => x.trackId ? String(x.trackId) : "").filter(Boolean));
    const seenKeys = new Set(state.music.lastRecs.map(x => `${normMusicStr(x.artist)}__${normMusicStr(stripTrackNoise(x.title))}`));
    const { accepted: added } = await verifyCandidatePool(list, 5, seenTids, seenKeys);
    if (!added.length) throw new Error("Apple Music TR'de doğrulanabilen ek şarkı bulunamadı");

    // Bölümlü antrenman listesinde yeni şarkılar ağır bölümün sonuna girer.
    const sonAgir = state.music.lastRecs.map(t => t.bolum).lastIndexOf("agir");
    if (sonAgir >= 0) state.music.lastRecs.splice(sonAgir + 1, 0, ...added.map(t => ({ ...t, bolum: "agir" })));
    else state.music.lastRecs.push(...added);
    if (state.music.history.length && state.music.history[0].title === state.music.lastPlaylistTitle) {
      state.music.history[0].tracks = [...state.music.lastRecs];
    }
    saveLocal();
    pushPersonalToCloud();
    showToast(`➕ ${added.length} doğrulanmış şarkı eklendi!`, { type: "success" });
  } catch (e) {
    showToast(`Eklenemedi: ${e.message}`, { type: "error" });
  } finally {
    extendingList = false;
    renderMuzik();
  }
}

export async function generateCoupleBlend() {
  if (!state.config.geminiKey) {
    showToast("Blend için Ayarlar'dan Gemini API anahtarı ekle.", { type: "error" });
    return;
  }
  ensureMusicState();
  const me = profileDisplayName();
  const myFavs = state.music.favorites.slice(0, 6).map(t => `${t.artist} - ${t.title}`);
  const coupleSample = ortakListe().slice(0, 8).map(t => `${t.artist} - ${t.title}`);
  const esFav = (state.partnerFavoriler || []).slice(0, 6).map(t => `${t.artist} - ${t.title}`);
  const partnerShares = state.shared.musicShares
    .filter(s => s.from !== me && s.track)
    .slice(0, 6)
    .map(s => `${s.track.artist} - ${s.track.title}`);

  const dnaLines = [
    myFavs.length ? `${me}'in sevdikleri: ${myFavs.join(", ")}` : "",
    coupleSample.length ? `Ortak listeden: ${coupleSample.join(", ")}` : "",
    esFav.length ? `${profileDisplayName(partnerProfileId())}'in sevdikleri: ${esFav.join(", ")}` : "",
    partnerShares.length ? `Partnerin gönderdikleri: ${partnerShares.join(", ")}` : ""
  ].filter(Boolean).join("\n");

  setMuzikTab("kesfet");
  const scenario = dnaLines
    ? `Alperen & Zeynep İkimizin Blend'i! İkisinin müzik zevkini harmanla:\n${dnaLines}\nBu iki zevkin ortak noktasında 12 şarkılık uyumlu bir Blend oluştur.`
    : `Alperen & Zeynep için romantik, enerjik ve birlikte dinlemesi keyifli 12 şarkılık bir İkimizin Blend'i hazırla.`;

  await generateMusicRecommendations(scenario);
}

function simdiSenaryo() {
  const h = new Date().getHours();
  const timeMood = h < 11 ? "Sabah kahvesi ve güne taze başlangıç" : h < 17 ? "Öğleden sonra akıcı odak & enerji" : h < 22 ? "Akşamüstü rahatlama ve keyif" : "Gece geç saat dingin veya derin elektronik";
  const locs = state.weather?.locations || [];
  const curW = locs.find(l => l.id === state.weather?.selectedId) || locs[0];
  const wDesc = curW?.lastData?.current?.desc || "";
  const wTemp = curW?.lastData?.current?.temp;
  const weatherHint = wDesc ? `Hava şu an ${wDesc}${wTemp !== undefined ? ` (${wTemp}°C)` : ""}.` : "";
  return `${timeMood}. ${weatherHint} Bu atmosfere tam oturan bir akış kur.`.trim();
}

export function generateSimilarPlaylist(idx, mode = "kesfet") {
  const m = normalizeMode(mode);
  const track = getTracksForMode(m)[idx];
  if (!track) return;
  zevkIsaret(track, "benzer");
  setMuzikTab("kesfet");
  const scenario = `"${track.artist} - ${track.title}" şarkısının tam havasında, aynı DNA'da ve benzer tempoda şarkılar`;
  generateMusicRecommendations(scenario);
}

export async function replaceMusicTrack(idx) {
  if (!state.config.geminiKey || replacingIdx >= 0) return;
  ensureMusicState();
  const cur = state.music.lastRecs[idx];
  if (!cur) return;
  replacingIdx = idx;
  renderMuzik();
  try {
    const existing = state.music.lastRecs.map(t => `${t.artist} - ${t.title}`);
    const disliked = state.music.disliked.slice(0, 15).map(d => `${d.artist} - ${d.title}`);
    const avoid = [...new Set([...existing, ...disliked])].join(", ");
    const prompt = `Sen DJ YK — usta müzik küratörüsün. "${state.music.lastPlaylistTitle || selectedMood}" playlistindeki "${cur.artist} - ${cur.title}" parçasının tam yerine geçecek (aynı BPM bandı, atmosfer, dil ve dönem kalitesinde) Apple Music Türkiye'de %100 kesin var olan 3 aday yeni şarkı seç.
Küratör vizyonu: ${state.music.lastCuratorNote || selectedMood}.
Bunları KESİNLİKLE önerme: ${avoid}.
SADECE şu JSON ile yanıt ver: {"tracks":[{"title":"Şarkı Adı","artist":"Sanatçı","genre":"Alt Tür","reason":"1 kısa neden"}]}`;
    const raw = await callGemini([{ text: prompt }], true, { preferLite: true, fast: true, maxOutputTokens: 700, temperature: 0.72 });
    const parsed = extractJsonObject(raw);
    const cands = (Array.isArray(parsed?.tracks) ? parsed.tracks : (parsed?.title ? [parsed] : [])).filter(t => t && t.title && t.artist);
    if (!cands.length) throw new Error("Yeni şarkı alınamadı");
    const seenTids = new Set(state.music.lastRecs.map(x => x.trackId ? String(x.trackId) : "").filter(Boolean));
    const seenKeys = new Set(state.music.lastRecs.map(x => `${normMusicStr(x.artist)}__${normMusicStr(stripTrackNoise(x.title))}`));
    const { accepted } = await verifyCandidatePool(cands, 1, seenTids, seenKeys);
    if (!accepted.length) throw new Error("Apple Music TR'de eşleşen yeni şarkı bulunamadı, tekrar dene");
    zevkIsaret(cur, "degistirdi");
    state.music.lastRecs[idx] = { ...accepted[0], ...(cur.bolum ? { bolum: cur.bolum } : {}) };
    if (state.music.history.length && state.music.history[0].title === state.music.lastPlaylistTitle) {
      state.music.history[0].tracks = [...state.music.lastRecs];
    }
    saveLocal();
    pushPersonalToCloud();
    showToast(`🔄 "${accepted[0].title}" ile değiştirildi!`, { type: "success" });
  } catch (e) {
    showToast(`Değiştirilemedi: ${e.message}`, { type: "error" });
  } finally {
    replacingIdx = -1;
    renderMuzik();
  }
}

export function dislikeMusicTrack(idx) {
  ensureMusicState();
  const track = state.music.lastRecs[idx];
  if (!track) return;
  if (!state.music.disliked.some(d => d.id === track.id)) {
    state.music.disliked.unshift({ id: track.id, title: track.title, artist: track.artist });
    if (state.music.disliked.length > 60) state.music.disliked = state.music.disliked.slice(0, 60);
  }
  zevkIsaret(track, "istemedi");
  state.music.lastRecs.splice(idx, 1);
  if (playingIdx === idx && playingMode === "kesfet") stopPlaylistPreview();
  saveLocal();
  pushPersonalToCloud();
  showToast(`👎 "${track.title}" bir daha önerilmeyecek.`, { duration: 4000, undoLabel: "Geri Al", onUndo: () => {
    state.music.disliked = state.music.disliked.filter(d => d.id !== track.id);
    state.music.lastRecs.splice(Math.min(idx, state.music.lastRecs.length), 0, track);
    saveLocal();
    pushPersonalToCloud();
    renderMuzik();
  } });
  renderMuzik();
}

export function sanatciOnerme(idx, mode = "kesfet") {
  const m = normalizeMode(mode), track = getTracksForMode(m)[idx];
  if (!track) return;
  sanatciEngelle(track);
  if (m === "kesfet") state.music.lastRecs = state.music.lastRecs.filter(t => !engelliMi(t));
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
}

export function restoreDislikedTrack(trackId) {
  ensureMusicState();
  const item = state.music.disliked.find(d => d.id === trackId);
  state.music.disliked = state.music.disliked.filter(d => d.id !== trackId);
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
  if (item) showToast(`↩️ "${item.title}" kara listeden çıkarıldı.`, { type: "success" });
}

export function loadHistoryPlaylist(histId) {
  ensureMusicState();
  const item = state.music.history.find(h => h.id === histId);
  if (!item) return;
  stopPlaylistPreview();
  state.music.lastPlaylistTitle = item.title;
  state.music.lastRecs = Array.isArray(item.tracks) ? [...item.tracks] : [];
  state.music.lastCuratorNote = "";
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
  showToast(`🕘 "${item.title}" yüklendi`, { type: "success" });
}

export function deleteHistoryPlaylist(histId) {
  ensureMusicState();
  const sira = state.music.history.findIndex(h => h.id === histId), item = state.music.history[sira];
  state.music.history = state.music.history.filter(h => h.id !== histId);
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
  if (item) showToast(`🗑️ "${item.title}" geçmişten silindi`, { type: "info", undoLabel: "Geri Al", onUndo: () => {
    state.music.history.splice(sira, 0, item);
    saveLocal();
    pushPersonalToCloud();
    renderMuzik();
  } });
}

function isCurrentPlaylistSaved() {
  ensureMusicState();
  const recs = state.music.lastRecs || [];
  if (!recs.length) return false;
  const title = (state.music.lastPlaylistTitle || "").trim();
  const firstId = recs[0]?.id || "";
  return state.music.savedPlaylists.some(sp =>
    sp.title === title && (sp.tracks?.length || 0) === recs.length && (sp.tracks?.[0]?.id || "") === firstId
  );
}

export function saveCurrentPlaylist() {
  ensureMusicState();
  const recs = state.music.lastRecs || [];
  if (!recs.length) { showToast("Kaydedilecek playlist yok.", { type: "error" }); return; }
  const defaultName = state.music.lastPlaylistTitle || `${selectedMood} Playlist`;
  if (isCurrentPlaylistSaved()) {
    showToast(`✅ "${defaultName}" zaten Kayıtlı Playlistlerim'de!`, { type: "info" });
    return;
  }
  const entry = {
    id: `sp_${Date.now()}`,
    title: defaultName,
    mood: selectedMood,
    style: selectedStyle,
    createdAt: new Date().toISOString(),
    tracks: JSON.parse(JSON.stringify(recs))
  };
  state.music.savedPlaylists.unshift(entry);
  saveLocal();
  pushPersonalToCloud(true);
  renderMuzik();
  showToast(`💾 "${defaultName}" Kayıtlı Playlistlerim'e eklendi!`, { type: "success" });
}

export function saveHistoryPlaylist(histId) {
  ensureMusicState();
  const h = state.music.history.find(x => x.id === histId);
  if (!h || !Array.isArray(h.tracks) || !h.tracks.length) return;
  const exists = state.music.savedPlaylists.some(sp => sp.title === h.title && (sp.tracks?.length || 0) === h.tracks.length);
  if (exists) {
    showToast(`✅ "${h.title}" zaten kayıtlı!`, { type: "info" });
    return;
  }
  state.music.savedPlaylists.unshift({
    id: `sp_${Date.now()}`,
    title: h.title,
    mood: h.mood || "Karışık",
    style: h.style || "Popüler",
    createdAt: h.createdAt || new Date().toISOString(),
    tracks: JSON.parse(JSON.stringify(h.tracks))
  });
  saveLocal();
  pushPersonalToCloud(true);
  renderMuzik();
  showToast(`💾 "${h.title}" kalıcı olarak kaydedildi!`, { type: "success" });
}

export function loadSavedPlaylist(spId) {
  ensureMusicState();
  const sp = state.music.savedPlaylists.find(x => x.id === spId);
  if (!sp) return;
  stopPlaylistPreview();
  state.music.lastPlaylistTitle = sp.title;
  state.music.lastRecs = JSON.parse(JSON.stringify(sp.tracks || []));
  state.music.lastCuratorNote = "";
  if (sp.mood) selectedMood = sp.mood;
  blindRevealed = new Set();
  saveLocal();
  setMuzikTab("kesfet");
  showToast(`📚 "${sp.title}" açıldı`, { type: "success" });
}

export function renameSavedPlaylist(spId) {
  ensureMusicState();
  const sp = state.music.savedPlaylists.find(x => x.id === spId);
  if (!sp) return;
  const next = prompt("Playlist adını düzenle:", sp.title);
  if (next === null) return;
  const trimmed = next.trim();
  if (!trimmed) return;
  sp.title = trimmed;
  saveLocal();
  pushPersonalToCloud(true);
  renderMuzik();
  showToast(`✏️ "${trimmed}" olarak güncellendi`, { type: "success" });
}

export function deleteSavedPlaylist(spId) {
  ensureMusicState();
  const sp = state.music.savedPlaylists.find(x => x.id === spId);
  if (!sp) return;
  const sira = state.music.savedPlaylists.indexOf(sp);
  state.music.savedPlaylists = state.music.savedPlaylists.filter(x => x.id !== spId);
  saveLocal();
  pushPersonalToCloud(true);
  renderMuzik();
  showToast(`🗑️ "${sp.title}" kayıtlı listelerden silindi`, {
    type: "info",
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      state.music.savedPlaylists.splice(sira, 0, sp);
      saveLocal();
      pushPersonalToCloud(true);
      renderMuzik();
    }
  });
}

export function exportSavedPlaylistToAppleMusic(spId) {
  ensureMusicState();
  const sp = state.music.savedPlaylists.find(x => x.id === spId);
  if (!sp || !Array.isArray(sp.tracks) || !sp.tracks.length) return;
  listeAktar(sp.title, sp.tracks);
}

export function toggleFavoriteTrack(idx, mode = "kesfet") {
  ensureMusicState();
  const m = normalizeMode(mode);
  const list = getTracksForMode(m);
  const track = list[idx];
  if (!track) return;
  if (blindMode && m === "kesfet") blindRevealed.add(track.id);
  const existsIdx = state.music.favorites.findIndex(f => ayniSarki(f, track));
  if (existsIdx >= 0) {
    const [cikan] = state.music.favorites.splice(existsIdx, 1);
    showToast(`"${track.title}" favorilerden çıkarıldı.`, { type: "info", undoLabel: "Geri Al", onUndo: () => {
      if (!state.music.favorites.some(f => ayniSarki(f, cikan))) state.music.favorites.splice(existsIdx, 0, cikan);
      saveLocal();
      pushPersonalToCloud();
      renderMuzik();
    } });
  } else {
    state.music.favorites.unshift({ ...track, savedAt: Date.now() });
    zevkIsaret(track, "tuttu");
  }
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
}


export function toggleCoupleTrack(idx, mode = "kesfet") {
  ensureMusicState();
  const m = normalizeMode(mode);
  const list = getTracksForMode(m);
  const track = list[idx];
  if (!track) return;
  if (ortakListe().some(c => ayniSarki(c, track))) {
    const ekleyen = ortakListe().find(c => ayniSarki(c, track));
    ortaktanSil(track);
    showToast(`💑 "${track.title}" ortak listeden çıkarıldı.`, { type: "info", undoLabel: "Geri Al", onUndo: () => {
      ortagaEkle(ekleyen, ekleyen.addedBy || ekleyen.by || profileDisplayName());
      saveLocal();
      pushSharedToCloud();
      renderMuzik();
    } });
  } else {
    ortagaEkle(track, profileDisplayName());
    showToast(`💑 "${track.title}" ortak listeye eklendi!`, { type: "success" });
  }
  saveLocal();
  pushSharedToCloud();
  renderMuzik();
}

export function saveShareToFavorites(shareId) {
  ensureMusicState();
  const share = state.shared.musicShares.find(s => s.id === shareId);
  if (!share?.track) return;
  if (!state.music.favorites.some(f => ayniSarki(f, share.track))) {
    state.music.favorites.unshift({ ...share.track, savedAt: Date.now() });
    saveLocal();
    pushPersonalToCloud();
    showToast(`⭐ "${share.track.title}" favorilere eklendi!`, { type: "success" });
  } else {
    showToast(`⭐ "${share.track.title}" zaten favorilerinde.`, { type: "info" });
  }
  renderMuzik();
}

export function addShareToCouple(shareId) {
  ensureMusicState();
  const share = state.shared.musicShares.find(s => s.id === shareId);
  if (!share?.track) return;
  if (!ortakListe().some(c => ayniSarki(c, share.track))) {
    ortagaEkle(share.track, share.from || profileDisplayName());
    saveLocal();
    pushSharedToCloud();
    showToast(`💑 "${share.track.title}" ortak listeye eklendi!`, { type: "success" });
  } else {
    showToast(`💑 "${share.track.title}" zaten ortak listede.`, { type: "info" });
  }
  renderMuzik();
}

export async function sendTrackToPartner(idx, mode = "kesfet") {
  ensureMusicState();
  const m = normalizeMode(mode);
  const track = getTracksForMode(m)[idx];
  if (!track) return;
  zevkIsaret(track, "gonderdi");
  const me = profileDisplayName();
  const partner = me === "Alperen" ? "Zeynep" : "Alperen";
  state.shared.musicShares.unshift({
    id: `ms_${Date.now()}`,
    track: { ...track },
    from: me,
    to: partner,
    ts: Date.now(),
    updatedAt: Date.now(),
    seen: false
  });
  state.shared.musicShares = state.shared.musicShares.slice(0, 40);
  saveLocal();
  pushSharedToCloud();
  renderMuzik();
  showToast(`💌 "${track.title}" ${partner}'e gönderildi!`, { type: "success" });
  await eseHaber(`🎵 ${me} sana bir şarkı gönderdi!`, `${track.artist} - ${track.title}`, { git: "muzik" }).catch(() => {});
}

function markIncomingSharesSeen() {
  ensureMusicState();
  let changed = false;
  gelenSarkilar().forEach(s => {
    if (!s.seen) { s.seen = true; s.updatedAt = Date.now(); changed = true; }
  });
  if (changed) { saveLocal(); pushSharedToCloud(); }
}

export function dismissMusicShare(shareId) {
  ensureMusicState();
  state.shared.musicShares = state.shared.musicShares.map(s =>
    s.id === shareId ? { id: s.id, from: s.from, to: s.to, ts: s.ts, seen: true, deleted: true, updatedAt: Date.now() } : s);
  saveLocal();
  pushSharedToCloud();
  renderMuzik();
}

function renderManualSearchCard(mode) {
  return `
    <div class="card">
      <div style="font-weight:700;font-size:13.5px;margin-bottom:8px;">🔍 Şarkı Ara & Listeye Ekle</div>
      <div style="display:flex;gap:8px;align-items:center;">
        <input id="manualSearchInput-${mode}" value="${escapeHtml(manualSearchQuery)}" placeholder="Şarkı veya sanatçı adı yaz..." style="margin-bottom:0;flex:1;" oninput="setManualSearchQuery(this.value)" onkeydown="if(event.key==='Enter')searchManualTrack('${mode}')" />
        <button class="btn btn-sm btn-music" style="flex-shrink:0;" onclick="searchManualTrack('${mode}')" ${manualSearchLoading ? "disabled" : ""}>${manualSearchLoading ? "⏳" : "Ara"}</button>
        ${manualSearchResults.length ? `<button class="btn btn-sm btn-ghost" style="flex-shrink:0;" onclick="clearManualSearch()">✕</button>` : ""}
      </div>
      ${manualSearchResults.length ? `
        <div style="display:flex;flex-direction:column;margin-top:8px;">
          ${manualSearchResults.map((r, i) => {
            const isNow = playingIdx === i && playingMode === "search";
            return `
              <div class="row" style="padding:7px 0;border-top:1px solid rgba(255,255,255,0.07);gap:8px;">
                <div onclick="playTrackPreview(${i},'search')" style="position:relative;width:36px;height:36px;border-radius:7px;overflow:hidden;flex-shrink:0;cursor:pointer;background:rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:center;">
                  ${r.artwork ? `<img src="${escapeHtml(r.artwork)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;" />` : "🎵"}
                  ${r.previewUrl ? `<span style="position:absolute;inset:0;background:rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:11px;">${isNow && isPlayingAudio ? "⏸" : "▶"}</span>` : ""}
                </div>
                <div style="flex:1;min-width:0;">
                  <div style="font-weight:700;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(r.title)}</div>
                  <div class="muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(r.artist)}</div>
                </div>
                <button class="btn btn-xs btn-amber" style="padding:5px 9px;font-size:13px;" onclick="addManualSearchResult(${i},'favori')" title="Kayıtlılara ekle">⭐</button>
                <button class="btn btn-xs btn-rose" style="padding:5px 9px;font-size:13px;" onclick="addManualSearchResult(${i},'ortak')" title="Ortak listeye ekle">💑</button>
              </div>`;
          }).join("")}
        </div>` : ""}
    </div>`;
}

function renderPlaylistView(tracks, mode = "kesfet") {
  const m = normalizeMode(mode);
  const title = m === "favori"
    ? "⭐ Kayıtlı Favorilerim"
    : m === "ortak"
      ? "💑 Alperen & Zeynep Mix"
      : (state.music.lastPlaylistTitle || `🎧 ${selectedMood} Playlist`);
  const approxMin = Math.max(3, Math.round(tracks.reduce((s, t) => s + (t.durationMs || 210000), 0) / 60000));
  const coverMosaic = blindMode && m === "kesfet" ? [] : tracks.map(t => t.artwork).filter(Boolean).slice(0, 4);
  const activeTrack = playingIdx >= 0 && playingMode === m ? tracks[playingIdx] : null;

  const favKimlik = new Set(state.music.favorites.flatMap(f => [f.id, sarkiAnahtar(f)]));
  const ortakKimlik = new Set(ortakListe().flatMap(c => [c.id, sarkiAnahtar(c)]));
  const varMi = (kume, t) => kume.has(t.id) || kume.has(sarkiAnahtar(t));

  return `
    <div class="card">
      <div style="display:flex;gap:12px;align-items:center;margin-bottom:12px;">
        <div style="width:68px;height:68px;border-radius:14px;overflow:hidden;flex-shrink:0;background:linear-gradient(135deg,#ec4899,#8b5cf6);display:grid;${coverMosaic.length >= 4 ? "grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;" : "place-items:center;"}box-shadow:0 8px 20px rgba(236,72,153,0.28);">
          ${coverMosaic.length >= 4
            ? coverMosaic.map(u => `<img src="${escapeHtml(u)}" style="width:100%;height:100%;object-fit:cover;" />`).join("")
            : coverMosaic[0]
              ? `<img src="${escapeHtml(coverMosaic[0])}" style="width:100%;height:100%;object-fit:cover;" />`
              : `<span style="font-size:28px;">🎧</span>`}
        </div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;align-items:center;gap:6px;">
            <div style="font-weight:800;font-size:15px;line-height:1.25;flex:1;min-width:0;">${escapeHtml(title)}</div>
          </div>
          <div class="muted" style="font-size:11.5px;margin-top:3px;">${tracks.length} şarkı • ~${approxMin} dk${tracks.length && tracks.every(t => t.verified) ? ' • <span style="color:#4ade80;font-weight:600;">✅ Apple Music TR</span>' : ""}</div>
          ${m === "kesfet" && state.music.lastCuratorNote ? `<div style="font-size:11.5px;color:#c4b5fd;margin-top:4px;line-height:1.35;">🎛️ DJ YK: ${escapeHtml(state.music.lastCuratorNote)}</div>` : ""}
          <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">
            <button class="btn btn-xs btn-music" onclick="togglePlaylistPreview('${m}')">
              ${isPlayingAudio && playingMode === m ? "⏸ Duraklat" : "▶️ Dinle"}
            </button>
            ${m === "kesfet" ? `<button class="btn btn-xs ${isCurrentPlaylistSaved() ? "btn-green" : "btn-amber"}" onclick="saveCurrentPlaylist()">${isCurrentPlaylistSaved() ? "✅ Kayıtlı" : "💾 Kaydet"}</button>` : ""}
            <button class="btn btn-xs btn-purple" onclick="exportToAppleMusicShortcut('${m}')">🍎 Aktar</button>
            <button class="btn btn-xs ${listeMenu ? "btn-cyan" : "btn-ghost"}" onclick="muzikListeMenu()" title="Diğer">⋯</button>
            ${listeMenu ? `<div style="display:flex;gap:6px;flex-wrap:wrap;width:100%;">
              ${m === "kesfet" ? `<button class="btn btn-xs ${blindMode ? "btn-amber" : "btn-ghost"}" onclick="toggleBlindMode()">${blindMode ? "👁️ Tümünü aç" : "🙈 Kör tadım"}</button>
              <button class="btn btn-xs btn-ghost" onclick="renameMusicPlaylist()">✏️ Ad</button>` : ""}
              <button class="btn btn-xs btn-ghost" onclick="copyMusicPlaylist('${m}')">📋 Metin</button></div>` : ""}
          </div>
        </div>
      </div>

      ${activeTrack ? `
        <div style="padding:8px 10px;border-radius:12px;background:linear-gradient(135deg,rgba(236,72,153,0.18),rgba(139,92,246,0.16));border:1px solid rgba(236,72,153,0.35);margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <div style="flex:1;min-width:0;">
              <div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">🔊 ${playingIdx + 1}. ${(blindMode && m === "kesfet" && !blindRevealed.has(activeTrack.id)) ? "🙈 Gizli Şarkı (Kör Tadım)" : escapeHtml(activeTrack.title)}</div>
              <div class="muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${(blindMode && m === "kesfet" && !blindRevealed.has(activeTrack.id)) ? "Dinle & Karar Ver" : escapeHtml(activeTrack.artist)} • <span id="musicPreviewTime">0:00 / 0:30</span></div>
            </div>
            <button class="btn btn-xs btn-ghost" onclick="stepPlaylistPreview(-1)">⏮</button>
            <button class="btn btn-xs btn-music" onclick="togglePlaylistPreview('${m}')">${isPlayingAudio ? "⏸" : "▶️"}</button>
            <button class="btn btn-xs btn-ghost" onclick="stepPlaylistPreview(1)">⏭</button>
            <button class="btn btn-xs btn-ghost" onclick="stopPlaylistPreview()">✕</button>
          </div>
          <div style="height:3px;border-radius:999px;background:rgba(255,255,255,0.14);margin-top:7px;overflow:hidden;">
            <div id="musicPreviewProgress" style="height:100%;width:0%;background:linear-gradient(90deg,#ec4899,#a855f7);transition:width 0.2s linear;"></div>
          </div>
        </div>` : ""}

      ${m === "kesfet" ? djSozHtml() : ""}
      <div style="display:flex;flex-direction:column;">
        ${tracks.map((t, idx) => {
          const isFav = varMi(favKimlik, t);
          const isCouple = varMi(ortakKimlik, t);
          const isNow = playingIdx === idx && playingMode === m;
          const isReplacing = m === "kesfet" && replacingIdx === idx;
          const isHiddenBlind = blindMode && m === "kesfet" && !blindRevealed.has(t.id);
          const anahtar = `${m}:${t.id}`, acik = acikSarki === anahtar;
          const bolumler = getProfileGoal().hafif ? HAREKET_BOLUM : BOLUM;
          const baslik = m === "kesfet" && t.bolum && t.bolum !== tracks[idx - 1]?.bolum ? bolumler[t.bolum]?.ad || "" : "";
          return `${baslik ? `<div style="font-size:11.5px;font-weight:700;color:#93c5fd;padding:10px 4px 4px;">${baslik}</div>` : ""}
            <div style="padding:9px 4px;border-top:1px solid rgba(255,255,255,0.06);${isNow ? "background:rgba(236,72,153,0.1);border-radius:10px;padding-left:6px;padding-right:6px;" : ""}">
              <div style="display:flex;align-items:center;gap:9px;">
                <div style="width:18px;text-align:center;font-size:11.5px;font-weight:700;color:${isNow ? "#f472b6" : "#94a3b8"};flex-shrink:0;">
                  ${isNow && isPlayingAudio ? "🔊" : idx + 1}
                </div>
                <div ${isHiddenBlind ? "" : `data-kapak="${escapeHtml(t.id)}"`} onclick="playTrackPreview(${idx},'${m}')" style="position:relative;width:42px;height:42px;border-radius:8px;overflow:hidden;flex-shrink:0;cursor:pointer;background:rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:center;">
                  ${isHiddenBlind ? `<span style="font-size:18px;">🙈</span>` : (t.artwork ? `<img src="${escapeHtml(t.artwork)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;" />` : "🎵")}
                  ${t.previewUrl ? `<span style="position:absolute;inset:0;background:rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;font-size:12px;">${isNow && isPlayingAudio ? "⏸" : "▶"}</span>` : ""}
                </div>
                <div style="flex:1;min-width:0;cursor:pointer;" onclick="playTrackPreview(${idx},'${m}')">
                  ${isHiddenBlind ? `
                    <div style="font-weight:700;font-size:13px;color:${isNow ? "#fbcfe8" : "#cbd5e1"};">Gizli Parça #${idx + 1}</div>
                    <div class="muted" style="font-size:11px;">🎧 Dinle, beğenirsen ⭐ veya 👁️ ile aç</div>
                  ` : `
                    <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:${isNow ? "#fbcfe8" : "inherit"};">${escapeHtml(t.title)}</div>
                    <div class="muted" style="font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.artist)}${t.genre ? ` • ${escapeHtml(t.genre)}` : ""}${t.addedBy ? ` • ${escapeHtml(t.addedBy)}` : ""}</div>
                    ${t.reason ? `<div class="muted" style="font-size:10.5px;opacity:0.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.reason)}</div>` : ""}
                  `}
                </div>
                ${isHiddenBlind
                  ? `<button class="btn btn-xs btn-ghost" style="padding:6px 9px;font-size:13px;flex-shrink:0;" onclick="revealBlindTrack('${escapeHtml(t.id)}')" title="Şarkıyı Aç">👁️</button>`
                  : ""}
                <button class="btn btn-xs ${isFav ? "btn-amber" : "btn-ghost"}" style="padding:7px 10px;font-size:14px;flex-shrink:0;" onclick="toggleFavoriteTrack(${idx},'${m}')" title="Favorile">${isFav ? "★" : "☆"}</button>
                ${isHiddenBlind ? "" : `<button class="btn btn-xs ${acik ? "btn-cyan" : "btn-ghost"}" style="padding:7px 10px;font-size:14px;flex-shrink:0;" onclick="muzikSarkiMenu(decodeURIComponent('${encodeURIComponent(anahtar).replace(/'/g, "%27")}'))" title="Diğer">${isReplacing ? "⏳" : "⋯"}</button>`}
              </div>
              ${acik && !isHiddenBlind ? `<div style="display:flex;gap:6px;margin-top:8px;padding-left:27px;flex-wrap:wrap;">
                <a href="${escapeHtml(t.appleUrl || "#")}" target="_blank" rel="noopener" class="btn btn-xs btn-music" style="text-decoration:none;">🍎 Apple Music</a>
                <button class="btn btn-xs ${isCouple ? "btn-rose" : "btn-ghost"}" onclick="toggleCoupleTrack(${idx},'${m}')">💑 ${isCouple ? "Ortaktan çıkar" : "Ortak listeye"}</button>
                <button class="btn btn-xs btn-ghost" onclick="sendTrackToPartner(${idx},'${m}')">💌 Gönder</button>
                <button class="btn btn-xs btn-ghost" onclick="generateSimilarPlaylist(${idx},'${m}')">🎯 Benzerleri</button>
                ${m === "kesfet" ? `<button class="btn btn-xs btn-ghost" onclick="replaceMusicTrack(${idx})" ${isReplacing ? "disabled" : ""}>🔄 Değiştir</button>
                <button class="btn btn-xs btn-ghost" onclick="dislikeMusicTrack(${idx})">👎 Önerme</button>` : ""}
                <button class="btn btn-xs btn-ghost" onclick="sanatciOnerme(${idx},'${m}')">🚫 Sanatçıyı önerme</button>
                ${ozSatir(t) ? `<div class="muted" style="width:100%;font-size:11.5px;">${escapeHtml(ozSatir(t))}</div>` : ""}
              </div>` : ""}
            </div>`;
        }).join("")}
      </div>

      ${m === "kesfet" ? `
        <button class="btn btn-sm btn-ghost" style="margin-top:10px;width:100%;" onclick="extendMusicPlaylist()" ${extendingList || musicLoading ? "disabled" : ""}>
          ${extendingList ? "⏳ 5 yeni şarkı ekleniyor..." : "➕ 5 Benzer Şarkı Daha Ekle"}
        </button>` : ""}
    </div>`;
}

export function setMusicNote(v) { musicNote = String(v || ""); }
export function setManualSearchQuery(v) { manualSearchQuery = String(v || ""); }

export function renderMuzik() {
  const box = document.getElementById("muzik-content");
  if (!box) return;
  ensureMusicState();
  calaniBul();
  const kaydir = [...box.querySelectorAll(".chip-row")].map(x => x.scrollLeft);
  const dikey = new Map([...box.querySelectorAll("[data-kaydir]")].map(x => [x.dataset.kaydir, x.scrollTop]));
  preserveInputsDuring(box, () => muzikCiz(box));
  tadimTazele();
  box.querySelectorAll("[data-kaydir]").forEach(x => { x.scrollTop = dikey.get(x.dataset.kaydir) || 0; });
  // Yatay sıra yerinde kalsın, seçili düğme görünür olsun.
  box.querySelectorAll(".chip-row").forEach((sira, i) => {
    sira.scrollLeft = kaydir[i] || 0;
    const sec = sira.querySelector('[class*="active-"]');
    if (!sec) return;
    const k = sec.getBoundingClientRect(), d = sira.getBoundingClientRect();
    if (k.left < d.left || k.right > d.right) sira.scrollLeft += k.left - d.left - (d.width - k.width) / 2;
  });
}

function muzikCiz(box) {

  const unreadShares = gelenSarkilar().filter(s => !s.seen).length;
  const ortakBtn = document.getElementById("muzikTab-ortak");
  if (ortakBtn) ortakBtn.textContent = unreadShares ? `💑 İkimiz (${unreadShares})` : (eslesmeSirada() ? "💑 İkimiz 🎯" : "💑 İkimiz");

  if (currentMuzikTab === "kesfet") {
    const recs = state.music.lastRecs || [];
    const hist = state.music.history || [];
    const disliked = state.music.disliked || [];
    const ayarlar = [selectedStyle, selectedLang, selectedEra !== "Karışık" ? selectedEra : "", selectedArc !== "Akıcı" ? selectedArc : ""].filter(Boolean).join(" • ");
    const plan = secenek === "Antrenman" && !selectedHours ? antrenmanPlani() : null;
    const uzunluk = plan ? `${plan.adet} şarkı` : (selectedHours > 0 ? `${selectedHours} saatlik liste` : `${selectedCount} şarkı`);

    box.innerHTML = `
      ${hazirHtml()}
      ${musicError ? `<div class="card" style="color:#fda4af;font-size:12.5px;">⚠️ ${escapeHtml(musicError)}</div>` : ""}
      <button class="mr-ac" onclick="mirilAc()"><b>🎶 Aklına takılan şarkı mı var?</b><span>Sözünü ya da havasını anlat, üç aday çalayım</span></button>
      <details class="card" ${window.__muzikModAcik ? "open" : ""} ontoggle="window.__muzikModAcik = this.open">
        <summary style="font-weight:700;font-size:14px;cursor:pointer;">🎧 Başka bir şey mi istersin?</summary>
        <div style="height:10px;"></div>
        <div class="chip-row">
          ${SECENEKLER.map(x => `<div class="chip ${secenek === x.k ? "active-rose" : ""}" style="flex-shrink:0;" onclick="secMuzik('${x.k}')">${x.icon} ${x.k === "Antrenman" && getProfileGoal().hafif ? "Hareket" : x.label}</div>`).join("")}
        </div>
        ${plan ? `<div style="font-size:12px;margin-bottom:8px;">${plan.hafif ? "🌸" : "🏋️"} <b>${escapeHtml(plan.ad)}</b> • ${plan.dk} dk • ısınmadan ${plan.hafif ? "gevşemeye" : "soğumaya"} ${plan.adet} şarkı</div>
          ${plan.hafif ? "" : `<div class="chip-row">${GYM_SUBTYPES.map(g => `<div class="chip ${selectedGymSubtype === g.id ? "active-amber" : ""}" style="font-size:11.5px;flex-shrink:0;" onclick="setGymSubtype('${g.id}')">${g.icon} ${g.label}</div>`).join("")}</div>`}` : ""}
        <input id="musicExtraNote" value="${escapeHtml(musicNote)}" oninput="setMusicNote(this.value)" placeholder="İstersen yaz: rakı, tarantino, yağmurda sürüş" onkeydown="if(event.key==='Enter')generateMusicRecommendations()" />
        <button class="btn btn-music" onclick="generateMusicRecommendations()" ${musicLoading ? "disabled" : ""}>
          ${musicLoading ? escapeHtml(musicLoadingNote || "🎧 Liste kuruluyor...") : `🎧 Hazırla • ${uzunluk}`}
        </button>
        <details style="margin-top:8px;" ${window.__musicAdvOpen ? "open" : ""} ontoggle="window.__musicAdvOpen = this.open">
          <summary class="muted" style="font-size:12px;cursor:pointer;">⚙️ ${escapeHtml(ayarlar)}</summary>
          <div style="height:8px;"></div>
          <div class="muted" style="margin-bottom:6px;">Keşif Stili & Dönem / Tempo</div>
          <div class="chip-wrap">
            ${STYLES.map(s => `<div class="chip ${selectedStyle === s ? 'active-purple' : ''}" onclick="setMusicStyle('${s}')">${s}</div>`).join("")}
          </div>
          <div class="chip-wrap">
            ${ERAS.map(e => `<div class="chip ${selectedEra === e ? 'active-cyan' : ''}" onclick="setMusicEra(decodeURIComponent('${tirnakKod(e)}'))">${escapeHtml(e)}</div>`).join("")}
          </div>

          <div class="muted" style="margin-bottom:6px;">Akış Eğrisi</div>
          <div class="chip-wrap">
            ${ARCS.map(a => `<div class="chip ${selectedArc === a ? 'active-rose' : ''}" onclick="setMusicArc('${a}')">${a}</div>`).join("")}
          </div>

          <div class="muted" style="margin-bottom:6px;">Dil & Uzunluk</div>
          <div class="chip-wrap">
            ${LANGS.map(l => `<div class="chip ${selectedLang === l ? 'active' : ''}" onclick="setMusicLang('${l}')">${l}</div>`).join("")}
            ${[8, 12, 15].map(c => `<div class="chip ${selectedHours === 0 && selectedCount === c ? 'active-purple' : ''}" onclick="setMusicCount(${c})">🎧 ${c}</div>`).join("")}
          </div>
          <div class="muted" style="margin-bottom:6px;">Süre Bazlı Playlist (Saat)</div>
          <div class="chip-wrap">
            ${[1, 2, 4, 6].map(h => `<div class="chip ${selectedHours === h ? 'active-amber' : ''}" onclick="setMusicHours(${h})">⏱️ ${h} Saat <span style="opacity:0.75;font-size:10.5px;">(~${h * 17})</span></div>`).join("")}
          </div>
          </details>
      </details>

      <div id="muzikListe" style="scroll-margin-top:12px;">${recs.length ? renderPlaylistView(recs, "kesfet") : ""}</div>

      ${konserHtml()}
      ${yeniCikanHtml()}

      ${hist.length ? `
        <div class="card">
          <details>
            <summary style="font-weight:700;font-size:13px;cursor:pointer;">🕘 Son Üretilen Listeler (${hist.length})</summary>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">
              ${hist.map(h => `
                <div class="row" style="padding:6px 8px;border-radius:10px;background:rgba(255,255,255,0.04);gap:8px;">
                  <div style="min-width:0;flex:1;">
                    <div style="font-weight:700;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(h.title)}</div>
                    <div class="muted" style="font-size:11px;">${escapeHtml(h.mood)} • ${(h.tracks || []).length} şarkı</div>
                  </div>
                  <button class="btn btn-xs btn-ghost" onclick="loadHistoryPlaylist('${escapeHtml(h.id)}')">Aç</button>
                  <button class="btn btn-xs btn-amber" onclick="saveHistoryPlaylist('${escapeHtml(h.id)}')" title="Kalıcı olarak kaydet">💾</button>
                  <button class="btn btn-xs btn-ghost" onclick="deleteHistoryPlaylist('${escapeHtml(h.id)}')" title="Geçmişten sil">✕</button>
                </div>`).join("")}
            </div>
          </details>
        </div>` : ""}

      ${disliked.length ? `
        <div class="card">
          <details>
            <summary style="font-weight:700;font-size:13px;cursor:pointer;">🚫 Önerilmeyenler (${disliked.length})</summary>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">
              ${disliked.map(d => `
                <div class="row" style="padding:6px 8px;border-radius:10px;background:rgba(255,255,255,0.04);gap:8px;">
                  <div style="min-width:0;flex:1;">
                    <div style="font-weight:600;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(d.title)}</div>
                    <div class="muted" style="font-size:11px;">${escapeHtml(d.artist)}</div>
                  </div>
                  <button class="btn btn-xs btn-ghost" onclick="restoreDislikedTrack('${escapeHtml(d.id)}')">Geri Al</button>
                </div>`).join("")}
            </div>
          </details>
        </div>` : ""}

      ${telefonHtml()}

      <details class="card">
        <summary style="font-weight:700;font-size:13px;cursor:pointer;">⚡ Sabit Çalma Listelerin</summary>
        <div class="grid-2" style="gap:8px;margin-top:8px;">
          <button class="btn btn-sm btn-ghost" onclick="openAppleMusic('gym')">🏋️ Salon Listem</button>
          <button class="btn btn-sm btn-ghost" onclick="openAppleMusic('volley')">🏐 Voleybol Listem</button>
        </div>
        <button class="btn btn-xs btn-ghost" style="margin-top:8px;" onclick="openSettings()">Link Ayarla</button>
      </details>`;
  } else if (currentMuzikTab === "favori") {
    const allFavs = state.music.favorites || [];
    const suzgec = favoriSuzgecleri(allFavs);
    if (selectedFavMood !== "Tümü" && !suzgec.some(x => x.k === selectedFavMood)) selectedFavMood = "Tümü";
    const shownFavs = getTracksForMode("favori");
    const moodFilterHtml = suzgec.length ? `
      <div class="chip-row">
        <div class="chip ${selectedFavMood === "Tümü" ? "active-rose" : ""}" style="flex-shrink:0;" onclick="setFavMoodFilter('Tümü')">Tümü (${allFavs.length})</div>
        ${suzgec.map(x => `<div class="chip ${selectedFavMood === x.k ? "active-rose" : ""}" style="flex-shrink:0;" onclick="setFavMoodFilter('${x.k}')">${escapeHtml(x.ad)} (${x.n})</div>`).join("")}
      </div>` : "";
    const savedPls = state.music.savedPlaylists || [];
    const savedPlaylistsHtml = savedPls.length ? `
      <div class="card" style="border-color:rgba(245,158,11,0.35);">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;font-size:14px;">📚 Kayıtlı Playlistlerim (${savedPls.length})</div>
          <span class="badge amber" style="font-size:10px;">Kalıcı</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${savedPls.map(sp => {
            const covers = (sp.tracks || []).map(t => t.artwork).filter(Boolean).slice(0, 4);
            return `
              <div class="row" style="padding:8px;border-radius:12px;background:rgba(255,255,255,0.04);gap:9px;align-items:center;">
                <div onclick="loadSavedPlaylist('${escapeHtml(sp.id)}')" style="width:44px;height:44px;border-radius:10px;overflow:hidden;flex-shrink:0;cursor:pointer;background:linear-gradient(135deg,#ec4899,#8b5cf6);display:grid;${covers.length >= 4 ? "grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;" : "place-items:center;"}">
                  ${covers.length >= 4
                    ? covers.map(u => `<img src="${escapeHtml(u)}" style="width:100%;height:100%;object-fit:cover;" />`).join("")
                    : covers[0]
                      ? `<img src="${escapeHtml(covers[0])}" style="width:100%;height:100%;object-fit:cover;" />`
                      : `<span style="font-size:18px;">🎧</span>`}
                </div>
                <div onclick="loadSavedPlaylist('${escapeHtml(sp.id)}')" style="flex:1;min-width:0;cursor:pointer;">
                  <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(sp.title)}</div>
                  <div class="muted" style="font-size:11px;">${escapeHtml(sp.mood || "Playlist")} • ${(sp.tracks || []).length} şarkı</div>
                </div>
                <div class="row" style="gap:4px;flex-shrink:0;">
                  <button class="btn btn-xs btn-music" onclick="loadSavedPlaylist('${escapeHtml(sp.id)}')" title="Listeyi Aç">▶</button>
                  <button class="btn btn-xs btn-ghost" onclick="exportSavedPlaylistToAppleMusic('${escapeHtml(sp.id)}')" title="Apple Music'e Aktar">🍎</button>
                  <button class="btn btn-xs btn-ghost" onclick="renameSavedPlaylist('${escapeHtml(sp.id)}')" title="Adı Düzenle">✏️</button>
                  <button class="btn btn-xs btn-ghost" onclick="deleteSavedPlaylist('${escapeHtml(sp.id)}')" title="Sil">✕</button>
                </div>
              </div>`;
          }).join("")}
        </div>
      </div>` : "";
    box.innerHTML = `
      ${savedPlaylistsHtml}
      ${zevkHtml()}
      ${renderManualSearchCard("favori")}
      ${moodFilterHtml}
      ${shownFavs.length
        ? renderPlaylistView(shownFavs, "favori")
        : `<div class="card muted">Henüz tekil favori şarkı kaydetmedin. Beğendiğin şarkıları ⭐ ile veya beğendiğin tüm listeyi 💾 Kaydet ile saklayabilirsin.</div>`}`;
  } else {
    const incoming = gelenSarkilar();
    const couple = ortakListe();
    box.innerHTML = `
      <div class="card" style="background:linear-gradient(135deg,rgba(236,72,153,0.12),rgba(139,92,246,0.12));border-color:rgba(236,72,153,0.28);">
        <div class="row" style="gap:10px;">
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;font-size:14px;">💑 İkimizin Blend'i</div>
            <div class="muted" style="font-size:11.5px;margin-top:2px;">Senin favorilerinle ${profileDisplayName(partnerProfileId())}'in favorilerini harmanlar</div>
          </div>
          <button class="btn btn-sm btn-music" style="flex-shrink:0;" onclick="generateCoupleBlend()" ${musicLoading ? "disabled" : ""}>✨ Hazırla</button>
        </div>
      </div>

      ${eslesmeHtml()}
      ${renderManualSearchCard("ortak")}

      ${incoming.length ? `
        <div class="card" style="border-color:rgba(236,72,153,0.4);background:rgba(236,72,153,0.08);">
          <div style="font-weight:700;font-size:14px;margin-bottom:8px;">💌 Sana Gönderilen Şarkılar (${incoming.length})</div>
          ${incoming.map(s => `
            <div class="row" style="padding:8px 0;border-top:1px solid rgba(255,255,255,0.07);gap:6px;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(s.track?.title || "")}</div>
                <div class="muted" style="font-size:11.5px;">${escapeHtml(s.track?.artist || "")} • ${escapeHtml(s.from)} gönderdi</div>
              </div>
              <button class="btn btn-xs btn-amber" style="padding:5px 9px;font-size:13px;" onclick="saveShareToFavorites('${escapeHtml(s.id)}')" title="Favorilere ekle">⭐</button>
              <button class="btn btn-xs btn-rose" style="padding:5px 9px;font-size:13px;" onclick="addShareToCouple('${escapeHtml(s.id)}')" title="Ortak listeye ekle">💑</button>
              <a href="${escapeHtml(s.track?.appleUrl || "#")}" target="_blank" rel="noopener" class="btn btn-xs btn-music" style="text-decoration:none;padding:5px 9px;font-size:13px;" title="Apple Music'te Aç">🍎</a>
              <button class="btn btn-xs btn-ghost" style="padding:5px 9px;font-size:13px;" onclick="dismissMusicShare('${escapeHtml(s.id)}')" title="Kaldır">✕</button>
            </div>`).join("")}
        </div>` : ""}
      ${couple.length
        ? renderPlaylistView(couple, "ortak")
        : `<div class="card muted">Ortak çalma listeniz henüz boş. Bir şarkının <b>⋯</b> menüsünden 💑 seç, yukarıdan ara ya da eşleşme oyunu oynayın.</div>`}`;
  }
}
