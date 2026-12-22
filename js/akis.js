import { state, saveLocal, todayISO, escapeHtml, profileDisplayName } from "./state.js?v=8.40.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.40.0";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=8.40.0";
import { showToast, shareViaWhatsApp } from "./ui.js?v=8.40.0";
import { turkcesi, okunurMu, akisCevir } from "./akis-ceviri.js?v=8.40.0";

const AKIS_CATS = [
  { id: "ozel", label: "✨ Sana Özel" },
  { id: "haberler", label: "📰 Haberler" },
  { id: "bebek", label: "👶 Bebek" },
  { id: "all", label: "Hepsi" },
  { id: "ilginc", label: "🧠 İlginç" },
  { id: "turkiye", label: "🇹🇷 Türkiye" },
  { id: "dunya", label: "🌍 Dünya" },
  { id: "ekonomi", label: "💰 Ekonomi" },
  { id: "teknoloji", label: "💻 Teknoloji" },
  { id: "bilim", label: "🔬 Bilim" },
  { id: "tarih", label: "🏛️ Tarih" },
  { id: "spor", label: "⚽ Spor" }
];

const CAT_META = {
  ilginc:    { label: "🧠 Ortamda Sat", bg: "rgba(124,58,237,0.9)", grad: "linear-gradient(135deg,#3b1d7a,#0f172a)" },
  turkiye:   { label: "🇹🇷 Türkiye",     bg: "rgba(225,29,72,0.9)",  grad: "linear-gradient(135deg,#7f1d1d,#0f172a)" },
  dunya:     { label: "🌍 Dünya",        bg: "rgba(37,99,235,0.9)",  grad: "linear-gradient(135deg,#1e3a8a,#0f172a)" },
  ekonomi:   { label: "💰 Ekonomi",      bg: "rgba(5,150,105,0.9)",  grad: "linear-gradient(135deg,#064e3b,#0f172a)" },
  teknoloji: { label: "💻 Teknoloji",    bg: "rgba(8,145,178,0.9)",  grad: "linear-gradient(135deg,#164e63,#0f172a)" },
  bilim:     { label: "🔬 Bilim",        bg: "rgba(14,116,144,0.9)", grad: "linear-gradient(135deg,#155e75,#0f172a)" },
  tarih:     { label: "🏛️ Tarih",        bg: "rgba(180,83,9,0.9)",   grad: "linear-gradient(135deg,#78350f,#0f172a)" },
  spor:      { label: "⚽ Spor",         bg: "rgba(22,163,74,0.9)",  grad: "linear-gradient(135deg,#14532d,#0f172a)" },
  bebek:     { label: "👶 Bebek",        bg: "rgba(219,39,119,0.9)", grad: "linear-gradient(135deg,#831843,#0f172a)" }
};

const AKIS_MODES = [
  { id: "ozel", label: "✨ Sana Özel", desc: "İlgi profiline göre akıllı sıralama" },
  { id: "sabah", label: "☕ Sabah Gündemi", desc: "Türkiye, Dünya ve Ekonomi haberleri öne çıkar" },
  { id: "beyin", label: "🧠 Beyin Yakıcı", desc: "Bilim, Teknoloji, Tarih ve İlginç bilgiler" },
  { id: "pozitif", label: "😌 Pozitif & Sakin", desc: "Kriz/felaket haberlerini eler, ferah içerikler" },
  { id: "hizli", label: "⚡ Hızlı Tur", desc: "En kısa ve vurucu özetli kartlar" }
];

const BUILTIN_GLOSSARY = {
  "enflasyon": "Mal ve hizmet fiyatlarının genel düzeyindeki sürekli artış; paranın alım gücünün azalması.",
  "politika faizi": "Merkez bankasının bankalara kısa vadeli borç verirken uyguladığı ve piyasadaki tüm faizleri etkileyen temel oran.",
  "cds": "Bir ülkenin veya şirketin borcunu ödeyememe riskine karşı sigorta primi; yükseldikçe borçlanma maliyeti artar.",
  "etf": "Borsada hisse senedi gibi alınıp satılabilen, bir endeksi veya emtiayı takip eden yatırım fonu.",
  "gsyh": "Gayrisafi Yurt İçi Hasıla — bir ülkede belirli dönemde üretilen tüm mal ve hizmetlerin toplam parasal değeri.",
  "hemosiyanin": "Ahtapot gibi canlılarda oksijeni taşımak için demir yerine bakır kullanan ve kana mavi renk veren protein.",
  "kolostrum": "Doğumdan sonraki ilk birkaç gün gelen, bağışıklık hücreleri açısından çok zengin ilk anne sütü.",
  "apgar": "Doğumdan 1 ve 5 dakika sonra bebeğin kalp atışı, solunum, kas tonusu, refleks ve rengini 10 üzerinden ölçen test.",
  "trimester": "Gebeliğin yaklaşık 3'er aylık üç döneminden her biri (1., 2. ve 3. trimester).",
  "kortizol": "Stres anında böbreküstü bezlerinden salgılanan ve kan şekeri ile bağışıklığı etkileyen hormon.",
  "kuantum": "Atom altı parçacıkların klasik fizikten farklı, olasılıklara dayalı davranışlarını inceleyen fizik dalı.",
  "yapay zeka": "İnsan benzeri öğrenme, akıl yürütme ve karar verme görevlerini yerine getiren bilgisayar sistemleri.",
  "enflamasyon": "Vücudun enfeksiyon veya hasara karşı verdiği doğal iltihabi savunma tepkisi.",
  "resesyon": "Ekonomik büyümenin genellikle art arda iki çeyrek boyunca daralmasıyla tanımlanan durgunluk dönemi.",
  "kegel": "Pelvik taban kaslarını güçlendiren, gebelik ve doğum sonrası toparlanmayı destekleyen egzersiz."
};

const NEGATIVE_KEYWORDS = ["cinayet", "katliam", "saldırı", "deprem", "enkaz", "facia", "ölü", "yaralı", "patlama", "savaş", "kaza", "yangın", "tutuklandı", "gözaltı", "kriz", "çöküş"];

const BUILTIN_FALLBACK_CARDS = [
  {
    id: "seed-kleopatra",
    category: "tarih",
    tags: ["tarih", "kronoloji", "mısır"],
    title: "Kleopatra, piramitlerden çok iPhone'a daha yakın yaşadı",
    highlights: [
      "Giza'daki Büyük Piramit MÖ 2560 civarında tamamlandı.",
      "Kleopatra MÖ 30'da öldü — doğduğunda piramitler 2.500 yaşındaydı.",
      "İlk iPhone'un çıktığı 2007 yılına ise sadece ~2.037 yıl uzaklıktaydı."
    ],
    summary: "Giza'daki Büyük Piramit MÖ 2560 civarında bitti; Kleopatra ise MÖ 30'da öldü. Yani Kleopatra doğduğunda piramitler zaten 2.500 yaşındaydı.",
    deep: "İnsan beyni antik dönemleri tek bir zaman bloğu gibi algılar. Oysa Büyük Piramit ile Kleopatra arasındaki süre (~2.530 yıl), Kleopatra ile ilk iPhone'un çıktığı 2007 yılı arasındaki süreden (~2.037 yıl) yaklaşık 500 yıl daha uzundur.",
    icebreaker: "“Bazen tarih algımız çok şaşıyor; Kleopatra aslında piramitlerin yapımından çok bugünkü iPhone'a daha yakın yaşamış.”",
    source: "Tarih & Kronoloji",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/Kheops-Pyramid.jpg/960px-Kheops-Pyramid.jpg"
  },
  {
    id: "seed-ahtapot",
    category: "bilim",
    tags: ["biyoloji", "deniz", "hayvanlar"],
    title: "Ahtapotların 3 kalbi, 9 beyni ve mavi kanı vardır",
    highlights: [
      "İki kalp solungaçlara, bir kalp vücuda kan pompalar.",
      "Yüzerken ana kalpleri durur; bu yüzden deniz tabanında yürümeyi severler.",
      "Kanlarında demir yerine bakır bazlı hemosiyanin olduğu için mavidir."
    ],
    summary: "İki kalp solungaçlara, bir kalp vücuda kan pompalar. Üstelik yüzerken ana kalpleri durur; bu yüzden yüzmek yerine deniz tabanında yürümeyi tercih ederler.",
    deep: "Ahtapotların sinir hücrelerinin üçte ikisi kollarındadır; her kol yarı bağımsız karar verebilir. Kanlarında demir yerine bakır bazlı hemosiyanin bulunduğu için kanları mavidir ve soğuk derin sularda oksijeni daha verimli taşır.",
    icebreaker: "“Ahtapotların neden yüzmekten nefret ettiğini biliyor musun? Yüzünce ana kalpleri duruyormuş.”",
    source: "Deniz Biyolojisi",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/57/Octopus2.jpg/960px-Octopus2.jpg"
  },
  {
    id: "seed-oxford",
    category: "ilginc",
    tags: ["tarih", "eğitim", "aztek"],
    title: "Oxford Üniversitesi, Aztek İmparatorluğu'ndan daha eskidir",
    highlights: [
      "Oxford'da dersler 1096 yılında başladı.",
      "Aztek başkenti Tenochtitlan bundan 229 yıl sonra, 1325'te kuruldu."
    ],
    summary: "Oxford'da dersler 1096 yılında başladı. Azteklerin başkenti Tenochtitlan ise bundan 229 yıl sonra, 1325'te kuruldu.",
    deep: "Avrupa'nın en eski üniversitelerinden Oxford eğitim verirken Amerika kıtasında Aztek İmparatorluğu henüz doğmamıştı bile. Hatta İstanbul'un fethinden (1453) yaklaşık 350 yıl önce Oxford'da ders zili çalıyordu.",
    icebreaker: "“Oxford Üniversitesi kurulduğunda dünyada Aztek İmparatorluğu diye bir devlet henüz yokmuş, biliyor muydun?”",
    source: "Dünya Tarihi",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Radcliffe_Camera%2C_Oxford_-_Oct_2006.jpg/960px-Radcliffe_Camera%2C_Oxford_-_Oct_2006.jpg"
  }
];

let remoteFeedCards = [];
let feedLoadedOnce = false;
let feedLoading = false;
let aiGenBusy = false;
let linkConvertBusy = false;
let activeFilter = "ozel";
let activeMode = "ozel";
let modeMenuOpen = false;
let last6hOnly = false;
let activeCustomTopic = "";
let topicBarOpen = false;
let topicSheetTab = "topic"; // "topic" | "link"
let inSavedView = false;
let openDetailCardId = null;
let openShareCardId = null;
let openTransferCardId = null;
let activeGlossaryPopup = null; // { term, def }
let currentVisibleCardId = null;
let dwellCardId = null;
let dwellStartTs = 0;
let akisObserver = null;
const quizAnsweredMap = {}; // quizId -> { chosenIdx, correctIdx }

let onGoBackCb = () => {};
let onAskJarvisCb = () => {};
let onTransferMutateCb = () => {};

export function registerAkisHooks({ goBack, onAskJarvis, onTransfer } = {}) {
  if (goBack) onGoBackCb = goBack;
  if (onAskJarvis) onAskJarvisCb = onAskJarvis;
  if (onTransfer) onTransferMutateCb = onTransfer;
}

function getIsoWeekKey(d = new Date()) {
  const dt = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function isAkisNightActive() {
  const a = ensureAkisState();
  if (a.nightMode === false) return false;
  const h = new Date().getHours();
  return h >= 20 || h < 6;
}

export function ensureAkisState() {
  if (!state.akis || typeof state.akis !== "object") {
    state.akis = {};
  }
  const a = state.akis;
  if (!a.weights || typeof a.weights !== "object") {
    a.weights = { ilginc: 1.2, turkiye: 1.1, dunya: 1.0, ekonomi: 1.0, teknoloji: 1.0, bilim: 1.1, tarih: 1.0, spor: 1.0, bebek: 1.1 };
  }
  if (a.weights.bebek == null) a.weights.bebek = 1.1;
  if (!a.tagWeights || typeof a.tagWeights !== "object") a.tagWeights = {};
  if (!Array.isArray(a.seenIds)) a.seenIds = [];
  if (!Array.isArray(a.saved)) a.saved = [];
  if (!Array.isArray(a.likedIds)) a.likedIds = [];
  if (!Array.isArray(a.aiCards)) a.aiCards = [];
  if (!Array.isArray(a.recentTopics)) a.recentTopics = [];
  if (!Array.isArray(a.pinnedTopics)) a.pinnedTopics = [];
  if (!Array.isArray(a.mutedWords)) a.mutedWords = [];
  if (!Array.isArray(a.dismissedShareIds)) a.dismissedShareIds = [];
  if (typeof a.nightMode !== "boolean") a.nightMode = true;
  if (typeof a.lastCardId !== "string") a.lastCardId = "";
  if (typeof a.interactions !== "number") a.interactions = 0;
  if (typeof a.panelOpacity !== "number" || Number.isNaN(a.panelOpacity)) a.panelOpacity = 28;
  const wk = getIsoWeekKey();
  if (!a.weeklyStats || typeof a.weeklyStats !== "object" || a.weeklyStats.weekKey !== wk) {
    a.weeklyStats = { weekKey: wk, readCount: 0, byCat: {}, countedIds: [] };
  }
  if (!Array.isArray(a.weeklyStats.countedIds)) a.weeklyStats.countedIds = [];
  if (!a.weeklyStats.byCat || typeof a.weeklyStats.byCat !== "object") a.weeklyStats.byCat = {};
  return a;
}

function recordWeeklyRead(card) {
  if (!card || !card.id || String(card.id).startsWith("quiz-")) return;
  const a = ensureAkisState();
  const ws = a.weeklyStats;
  if (ws.countedIds.includes(card.id)) return;
  ws.countedIds.push(card.id);
  if (ws.countedIds.length > 300) ws.countedIds = ws.countedIds.slice(-300);
  ws.readCount = (ws.readCount || 0) + 1;
  const cat = card.category || "ilginc";
  ws.byCat[cat] = (ws.byCat[cat] || 0) + 1;
  saveLocal();
}

function recordTasteSignal(card, delta) {
  if (!card || String(card.id || "").startsWith("quiz-")) return;
  const a = ensureAkisState();
  Object.keys(a.weights).forEach(k => {
    a.weights[k] = Math.max(0.2, Math.min(8, 1 + (a.weights[k] - 1) * 0.97));
  });
  const cat = card.category || "ilginc";
  const cur = Number(a.weights[cat]) || 1.0;
  a.weights[cat] = Math.max(0.2, Math.min(8, Math.round((cur + delta) * 100) / 100));

  if (Array.isArray(card.tags)) {
    for (const rawTag of card.tags.slice(0, 4)) {
      const t = String(rawTag || "").toLowerCase().trim();
      if (!t) continue;
      const prev = Number(a.tagWeights[t]) || 0;
      a.tagWeights[t] = Math.max(-3, Math.min(8, Math.round((prev * 0.96 + delta * 0.6) * 100) / 100));
    }
    const entries = Object.entries(a.tagWeights).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 40);
    a.tagWeights = Object.fromEntries(entries);
  }

  a.interactions = (a.interactions || 0) + 1;
  saveLocal();
  pushPersonalToCloud();
}

function flushDwellSignal() {
  if (!dwellCardId || !dwellStartTs) return;
  const elapsedMs = Date.now() - dwellStartTs;
  const card = findCardById(dwellCardId);
  dwellCardId = null;
  dwellStartTs = 0;
  if (!card) return;
  if (elapsedMs >= 5000 && elapsedMs < 90000) {
    recordTasteSignal(card, 0.8);
  } else if (elapsedMs >= 500 && elapsedMs < 1700) {
    recordTasteSignal(card, -0.25);
  }
}

function markCardSeen(cardId) {
  if (!cardId || String(cardId).startsWith("quiz-")) return;
  const a = ensureAkisState();
  if (!a.seenIds.includes(cardId)) {
    a.seenIds.push(cardId);
    if (a.seenIds.length > 1000) a.seenIds = a.seenIds.slice(-1000);
    saveLocal();
  }
  const c = findCardById(cardId);
  if (c) recordWeeklyRead(c);
}

function getPartnerSharedCards() {
  const a = ensureAkisState();
  const me = state.config?.profile || "alperen";
  const dismissed = new Set(a.dismissedShareIds || []);
  const shares = Array.isArray(state.shared?.akisShares) ? state.shared.akisShares : [];
  return shares
    .filter(s => s && s.card && s.fromProfile && s.fromProfile !== me && !dismissed.has(s.id))
    .sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0))
    .map(s => ({
      ...s.card,
      _sharedMeta: { shareId: s.id, fromName: s.fromName || (s.fromProfile === "zeynep" ? "Zeynep" : "Alperen"), note: s.note || "" }
    }));
}

function getAllCards() {
  const a = ensureAkisState();
  const map = new Map();
  [...getPartnerSharedCards(), ...(a.aiCards || []), ...remoteFeedCards, ...BUILTIN_FALLBACK_CARDS].forEach(c => {
    if (c && c.id && !map.has(c.id)) map.set(c.id, turkcesi(c));
  });
  return Array.from(map.values());
}

function findCardById(id) {
  const a = ensureAkisState();
  return getAllCards().find(c => c.id === id) || (a.saved || []).find(c => c.id === id) || null;
}

function isCardMuted(card, mutedWords) {
  if (!mutedWords || !mutedWords.length || !card) return false;
  const hay = [card.title, card.summary, card.source, ...(card.tags || [])].join(" ").toLowerCase();
  return mutedWords.some(w => w && hay.includes(w.toLowerCase()));
}

function isNegativeCard(card) {
  const hay = [card.title, card.summary].join(" ").toLowerCase();
  return NEGATIVE_KEYWORDS.some(k => hay.includes(k));
}

function scoreCardForProfile(c, a) {
  const catW = Number(a.weights?.[c.category]) || 1.0;
  let tagBonus = 0;
  if (Array.isArray(c.tags)) {
    for (const t of c.tags) {
      tagBonus += (Number(a.tagWeights?.[String(t).toLowerCase()]) || 0) * 0.35;
    }
  }
  const seenPenalty = (a.seenIds || []).includes(c.id) ? -4.5 : 0;
  const recencyBonus = c.publishedAt ? Math.max(0, 1.2 - (Date.now() - c.publishedAt) / (86400000 * 3)) : 0;
  const multiSrcBonus = (Number(c.sourceCount) || 1) >= 2 ? 0.55 : 0;

  let modeBonus = 0;
  if (activeMode === "sabah") {
    if (isNewsCard(c) || ["turkiye", "dunya", "ekonomi"].includes(c.category)) modeBonus += 2.4;
  } else if (activeMode === "beyin") {
    if (["bilim", "teknoloji", "ilginc", "tarih"].includes(c.category)) modeBonus += 2.4;
  } else if (activeMode === "pozitif") {
    if (["bilim", "ilginc", "bebek", "tarih"].includes(c.category)) modeBonus += 1.6;
  } else if (activeMode === "hizli") {
    const hlLen = Array.isArray(c.highlights) ? c.highlights.length : 3;
    if (hlLen <= 3 && String(c.summary || "").length <= 210) modeBonus += 1.8;
  }

  return catW + tagBonus + recencyBonus + multiSrcBonus + modeBonus + seenPenalty;
}

export function getAkisPanelOpacity() {
  const a = ensureAkisState();
  const v = Number(a.panelOpacity);
  if (Number.isNaN(v)) return 28;
  return Math.max(0, Math.min(85, Math.round(v)));
}

export function setAkisPanelOpacity(val) {
  const a = ensureAkisState();
  const op = Math.max(0, Math.min(85, Math.round(Number(val) || 0)));
  a.panelOpacity = op;
  saveLocal();
  pushPersonalToCloud();

  const label = op <= 5 ? "Tam Şeffaf" : (op <= 32 ? "Hafif Cam" : (op <= 58 ? "Orta Cam" : "Koyu Cam"));
  ["cfgAkisPanelOpacityVal", "akisInlineOpacityVal"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = `%${op} • ${label}`;
  });
  ["cfgAkisPanelOpacity", "akisInlineOpacity"].forEach(id => {
    const inp = document.getElementById(id);
    if (inp && String(inp.value) !== String(op)) inp.value = String(op);
  });

  const alpha = (op / 100).toFixed(2);
  const blurPx = op <= 5 ? 0 : Math.round((op / 85) * 12);
  const borderAlpha = op <= 5 ? "0" : Math.min(0.24, (op / 100) * 0.45).toFixed(2);
  document.querySelectorAll(".akis-glass-panel").forEach(el => {
    el.style.background = `rgba(8,12,24,${alpha})`;
    el.style.backdropFilter = blurPx ? `blur(${blurPx}px)` : "none";
    el.style.webkitBackdropFilter = blurPx ? `blur(${blurPx}px)` : "none";
    el.style.borderColor = `rgba(255,255,255,${borderAlpha})`;
  });
}

export function toggleAkisNightMode(checked) {
  const a = ensureAkisState();
  a.nightMode = typeof checked === "boolean" ? checked : !a.nightMode;
  saveLocal();
  pushPersonalToCloud();
  const cb = document.getElementById("cfgAkisNightMode");
  if (cb) cb.checked = a.nightMode;
  showToast(a.nightMode ? "🌙 Gece Okuma Modu (20:00+) açıldı." : "☀️ Gece Okuma Modu kapatıldı.");
  renderAkis();
}

export function addAkisMutedWord(wordOverride) {
  const inp = document.getElementById("cfgAkisMuteInput");
  const raw = typeof wordOverride === "string" ? wordOverride : (inp ? inp.value : "");
  const w = String(raw || "").trim().toLowerCase().slice(0, 40);
  if (!w) return;
  const a = ensureAkisState();
  if (!a.mutedWords.includes(w)) {
    a.mutedWords.push(w);
    saveLocal();
    pushPersonalToCloud();
    showToast(`🔇 "${w}" susturuldu.`);
  }
  if (inp) inp.value = "";
  renderAkisMuteListInSettings();
  renderAkis();
}

export function removeAkisMutedWord(word) {
  const a = ensureAkisState();
  a.mutedWords = (a.mutedWords || []).filter(w => w !== word);
  saveLocal();
  pushPersonalToCloud();
  renderAkisMuteListInSettings();
  renderAkis();
}

export function renderAkisMuteListInSettings() {
  const a = ensureAkisState();
  const host = document.getElementById("cfgAkisMuteChips");
  if (host) {
    host.innerHTML = (a.mutedWords || []).length
      ? a.mutedWords.map(w => `<button type="button" class="btn btn-xs btn-ghost" style="border-radius:999px;font-size:11px;padding:3px 9px;" onclick="removeAkisMutedWord('${escapeHtml(w).replace(/'/g, "\\'")}')">🔇 ${escapeHtml(w)} ✕</button>`).join("")
      : `<span class="muted" style="font-size:11px;">Henüz susturulmuş kelime yok.</span>`;
  }
  const cb = document.getElementById("cfgAkisNightMode");
  if (cb) cb.checked = a.nightMode !== false;
}

function isNewsCard(c) {
  if (!c) return false;
  return Boolean(c.isNews || String(c.id || "").startsWith("news-") || c.timeLabel === "Güncel Haber" || c.url);
}

function buildMiniQuizCard(sourcePool, idxSeed) {
  if (!sourcePool || sourcePool.length < 2) return null;
  const target = sourcePool[idxSeed % sourcePool.length];
  const distractor = sourcePool[(idxSeed + 1) % sourcePool.length];
  if (!target || !distractor || target.id === distractor.id) return null;
  const hl = getCardHighlights(target)[0] || target.summary || "";
  if (!hl || hl.length < 24) return null;
  const swap = (idxSeed % 2) === 1;
  const options = swap ? [distractor.title, target.title] : [target.title, distractor.title];
  const correctIdx = swap ? 1 : 0;
  return {
    id: `quiz-${target.id}`,
    isQuiz: true,
    category: target.category || "ilginc",
    prompt: hl,
    options,
    correctIdx,
    refTitle: target.title,
    refCardId: target.id
  };
}

function injectQuizCards(cards, a) {
  if (!cards || cards.length < 7) return cards;
  const seenPool = cards.filter(c => !c.isQuiz && (a.seenIds || []).includes(c.id));
  const quizPool = seenPool.length >= 2 ? seenPool : cards.filter(c => !c.isQuiz && !isNewsCard(c));
  if (quizPool.length < 2) return cards;
  const out = [];
  let qCount = 0;
  for (let i = 0; i < cards.length; i++) {
    out.push(cards[i]);
    if ((i + 1) % 9 === 0 && qCount < 3) {
      const qCard = buildMiniQuizCard(quizPool, qCount * 2);
      if (qCard) {
        out.push(qCard);
        qCount++;
      }
    }
  }
  return out;
}

function getDisplayCards() {
  const a = ensureAkisState();
  const muted = a.mutedWords || [];
  let list = getAllCards().filter(c => c._sharedMeta || (!isCardMuted(c, muted) && okunurMu(c)));

  if (activeMode === "pozitif" && activeFilter === "ozel") {
    list = list.filter(c => c._sharedMeta || !isNegativeCard(c));
  }

  if (activeCustomTopic) {
    const q = activeCustomTopic.toLowerCase();
    const matched = list.filter(c =>
      String(c.customTopic || "").toLowerCase() === q ||
      String(c.title || "").toLowerCase().includes(q) ||
      (Array.isArray(c.tags) && c.tags.some(t => String(t).toLowerCase().includes(q)))
    );
    return matched.sort((x, y) => (y.publishedAt || 0) - (x.publishedAt || 0));
  }

  if (activeFilter === "haberler") {
    let newsList = list.filter(isNewsCard);
    if (last6hOnly) {
      const cutoff = Date.now() - 6 * 3600 * 1000;
      newsList = newsList.filter(c => (Number(c.publishedAt) || 0) >= cutoff);
    }
    return newsList
      .map(c => ({ c, s: scoreCardForProfile(c, a) }))
      .sort((x, y) => {
        if (last6hOnly) return (y.c.publishedAt || 0) - (x.c.publishedAt || 0);
        const sx = (a.seenIds || []).includes(x.c.id) ? 1 : 0;
        const sy = (a.seenIds || []).includes(y.c.id) ? 1 : 0;
        if (sx !== sy) return sx - sy;
        return y.s - x.s;
      })
      .map(x => x.c);
  }

  if (activeFilter !== "all" && activeFilter !== "ozel") {
    list = list.filter(c => c.category === activeFilter);
  }

  if (activeFilter === "ozel") {
    const sharedTop = list.filter(c => c._sharedMeta);
    const rest = list.filter(c => !c._sharedMeta);
    const scored = rest.map(c => ({ c, s: scoreCardForProfile(c, a) })).sort((x, y) => y.s - x.s);
    const unseen = scored.filter(x => !(a.seenIds || []).includes(x.c.id));
    const pool = unseen.length >= 4 ? unseen : scored;
    const top = pool.map(x => x.c);
    let ordered = top;
    if (top.length >= 6) {
      const discovery = top.slice(Math.floor(top.length * 0.65));
      const main = top.slice(0, Math.floor(top.length * 0.65));
      const mixed = [];
      let dIdx = 0;
      for (let i = 0; i < main.length; i++) {
        mixed.push(main[i]);
        if ((i + 1) % 4 === 0 && dIdx < discovery.length) {
          mixed.push(discovery[dIdx++]);
        }
      }
      while (dIdx < discovery.length) mixed.push(discovery[dIdx++]);
      ordered = mixed;
    }
    return injectQuizCards([...sharedTop, ...ordered], a);
  }

  const sorted = list.sort((x, y) => {
    const sx = (a.seenIds || []).includes(x.id) ? 1 : 0;
    const sy = (a.seenIds || []).includes(y.id) ? 1 : 0;
    if (sx !== sy) return sx - sy;
    return (y.publishedAt || 0) - (x.publishedAt || 0);
  });
  return activeFilter === "all" ? injectQuizCards(sorted, a) : sorted;
}

export async function loadAkisFeed(force = false) {
  if (feedLoading) return;
  if (feedLoadedOnce && !force) return;
  feedLoading = true;
  try {
    let data = null;
    try {
      const apiRes = await fetch("https://api.github.com/repos/arsalperen/arslanlife/contents/data/feed.json?ref=main", {
        headers: { Accept: "application/vnd.github.raw+json" },
        cache: "no-store"
      });
      if (apiRes.ok) data = await apiRes.json();
    } catch {}
    if (!data) {
      const localRes = await fetch(`./data/feed.json?t=${Date.now()}`, { cache: "no-store" });
      if (localRes.ok) data = await localRes.json();
    }
    if (data && Array.isArray(data.cards)) {
      remoteFeedCards = data.cards;
      feedLoadedOnce = true;
    }
  } catch (e) {
    console.warn("Akış feed yüklenemedi:", e);
  } finally {
    feedLoading = false;
    renderAkis();
    akisCevir(remoteFeedCards);
  }
}

async function fetchWikiImage(query, fallbackQuery = "") {
  const queries = [query, fallbackQuery].map(q => String(q || "").trim()).filter(Boolean);
  for (const q of queries) {
    for (const lang of ["en", "tr"]) {
      try {
        const searchUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=1&format=json&origin=*`;
        const sRes = await fetch(searchUrl);
        if (!sRes.ok) continue;
        const sJson = await sRes.json();
        const title = sJson?.query?.search?.[0]?.title;
        if (!title) continue;
        const sumRes = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
        if (!sumRes.ok) continue;
        const sumJson = await sumRes.json();
        const img = sumJson?.originalimage?.source || sumJson?.thumbnail?.source || "";
        if (img && !/\.svg$/i.test(img)) return img;
      } catch {}
    }
  }
  return "";
}

export function toggleAkisTopicBar(tab) {
  if (tab) topicSheetTab = tab;
  topicBarOpen = !topicBarOpen;
  if (inSavedView && topicBarOpen) {
    inSavedView = false;
    renderAkis();
  } else {
    renderAkisTopicOverlay();
  }
  if (topicBarOpen) {
    setTimeout(() => {
      const id = topicSheetTab === "link" ? "akisLinkInput" : "akisTopicInput";
      document.getElementById(id)?.focus();
    }, 50);
  }
}

export function setAkisTopicTab(tab) {
  topicSheetTab = tab === "link" ? "link" : "topic";
  renderAkisTopicOverlay();
  setTimeout(() => {
    const id = topicSheetTab === "link" ? "akisLinkInput" : "akisTopicInput";
    document.getElementById(id)?.focus();
  }, 40);
}

export function toggleAkisPinTopic(topic) {
  const t = String(topic || "").trim();
  if (!t) return;
  const a = ensureAkisState();
  const idx = a.pinnedTopics.findIndex(x => x.toLowerCase() === t.toLowerCase());
  if (idx >= 0) {
    a.pinnedTopics.splice(idx, 1);
    showToast(`📌 "${t}" sabitlerden kaldırıldı.`);
  } else {
    a.pinnedTopics.unshift(t);
    a.pinnedTopics = a.pinnedTopics.slice(0, 5);
    showToast(`📌 "${t}" üst filtreye sabitlendi!`, { type: "success" });
  }
  saveLocal();
  pushPersonalToCloud();
  renderAkis();
  renderAkisTopicOverlay();
}

export function clearAkisTopic() {
  activeCustomTopic = "";
  topicBarOpen = false;
  renderAkis();
}

export async function requestAkisTopic(presetTopic) {
  const inp = document.getElementById("akisTopicInput");
  const rawTopic = typeof presetTopic === "string" ? presetTopic : (inp ? inp.value : "");
  const topic = String(rawTopic || "").trim().slice(0, 60);
  if (!topic) {
    showToast("Bir konu yaz (örn. Marvel, F1, Osmanlı, Kahve...)");
    return;
  }
  activeCustomTopic = topic;
  currentVisibleCardId = null;
  ensureAkisState().lastCardId = "";
  topicBarOpen = false;
  inSavedView = false;
  const a = ensureAkisState();
  a.recentTopics = [topic, ...(a.recentTopics || []).filter(t => t.toLowerCase() !== topic.toLowerCase())].slice(0, 8);
  const tagKey = topic.toLowerCase();
  a.tagWeights[tagKey] = Math.min(8, Math.round(((Number(a.tagWeights[tagKey]) || 0) + 1.5) * 100) / 100);
  saveLocal();
  pushPersonalToCloud();
  await generateMoreAkisCards(topic);
}

export async function convertLinkOrTextToAkisCard() {
  if (linkConvertBusy) return;
  if (!state.config.geminiKey) {
    showToast("Kart dönüşümü için Ayarlar'dan Gemini API anahtarı ekle.", { type: "error" });
    return;
  }
  const inp = document.getElementById("akisLinkInput");
  const raw = String(inp ? inp.value : "").trim();
  if (!raw || raw.length < 10) {
    showToast("Bir haber linki veya özetlenecek metin yapıştır.");
    return;
  }
  linkConvertBusy = true;
  renderAkisTopicOverlay();
  showToast("🔗 İçerik analiz edilip karta dönüştürülüyor...", { duration: 3000 });
  try {
    const isUrl = /^https?:\/\//i.test(raw);
    const prompt = `Aşağıdaki ${isUrl ? "linki/konuyu" : "metni"} Instagram Reels tarzı tek bir Türkçe bilgi/haber kartına dönüştür.
GİRDİ: ${raw.slice(0, 4500)}

KURALLAR:
- "category" SADECE şunlardan biri: ilginc, bilim, tarih, teknoloji, ekonomi, spor, dunya, turkiye, bebek
- "title": Maks 9 kelime, vurucu başlık.
- "highlights": 2 ila 5 adet somut, vurucu madde.
- "summary": 1-2 cümlelik özet.
- "deep": 4-5 cümlelik tam özet.
- "glossary": Metindeki teknik terimler için {"terim":"1 cümle açıklama"} (yoksa {}).
- "wikiQuery": Gerçek fotoğraf için İngilizce Wikipedia terimi.

SADECE JSON döndür:
{"category":"teknoloji","tags":["etiket"],"title":"...","highlights":["...","..."],"summary":"...","deep":"...","why":"...","glossary":{},"source":"${isUrl ? "Linkten Kart" : "Metinden Kart"}","wikiQuery":"..."}`;

    const res = await callGemini([{ text: prompt }], true, { fast: true, maxOutputTokens: 1400 });
    const it = extractJsonObject(res);
    if (!it || !it.title) throw new Error("Kart oluşturulamadı");
    const img = await fetchWikiImage(it.wikiQuery || it.title);
    const newCard = {
      id: `link-${Date.now()}`,
      category: CAT_META[it.category] ? it.category : "ilginc",
      tags: Array.isArray(it.tags) ? it.tags.slice(0, 4) : [],
      title: String(it.title).trim(),
      highlights: Array.isArray(it.highlights) ? it.highlights.map(x => String(x || "").trim()).filter(Boolean).slice(0, 5) : [],
      summary: String(it.summary || "").trim(),
      deep: String(it.deep || it.summary || "").trim(),
      why: it.why ? String(it.why).trim() : null,
      glossary: (it.glossary && typeof it.glossary === "object") ? it.glossary : {},
      source: String(it.source || (isUrl ? "Linkten Kart" : "Metinden Kart")).trim(),
      url: isUrl ? raw : null,
      timeLabel: "🔗 Özel Kart",
      image: img,
      publishedAt: Date.now()
    };
    const a = ensureAkisState();
    a.aiCards = [newCard, ...(a.aiCards || [])].slice(0, 80);
    a.saved.unshift({ ...newCard, savedAt: Date.now() });
    if (a.saved.length > 100) a.saved = a.saved.slice(0, 100);
    currentVisibleCardId = newCard.id;
    a.lastCardId = newCard.id;
    activeFilter = "ozel";
    activeCustomTopic = "";
    topicBarOpen = false;
    inSavedView = false;
    saveLocal();
    pushPersonalToCloud();
    showToast("✅ Karta dönüştürüldü ve Cep Kütüphanesi'ne eklendi!", { type: "success" });
  } catch (err) {
    showToast("Dönüştürülemedi: " + (err?.message || "Hata"), { type: "error" });
  } finally {
    linkConvertBusy = false;
    renderAkis();
  }
}

export async function generateMoreAkisCards(topicOverride = "") {
  if (aiGenBusy) return;
  if (!state.config.geminiKey) {
    showToast("Canlı kart üretimi için Ayarlar'dan Gemini API anahtarı ekle.", { type: "error" });
    return;
  }
  const targetTopic = String(topicOverride || activeCustomTopic || "").trim();
  aiGenBusy = true;
  showToast(targetTopic ? `🎯 "${targetTopic}" için 5 özel kart hazırlanıyor...` : "✨ İlgi profiline göre 5 yeni kart hazırlanıyor...", { duration: 3200 });
  renderAkis();

  try {
    const a = ensureAkisState();
    const sortedCats = Object.entries(a.weights).sort((x, y) => y[1] - x[1]);
    const topCats = sortedCats.slice(0, 3).map(([k]) => k).join(", ");
    const lowCats = sortedCats.slice(-2).map(([k]) => k).join(", ");
    const topTags = Object.entries(a.tagWeights || {}).filter(([, v]) => v > 0.5).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k]) => k).join(", ");
    const recentTitles = getAllCards().slice(0, 35).map(c => c.title).join(" | ");
    const focusCat = (activeFilter !== "ozel" && activeFilter !== "all" && activeFilter !== "haberler") ? activeFilter : "";

    const prompt = targetTopic
      ? `${profileDisplayName()} özellikle "${targetTopic}" konusunda Instagram Reels tarzında kaydırılacak 5 adet yüksek kaliteli, şaşırtıcı, doğrulanmış ve "ortamda satılacak" Türkçe bilgi kartı istiyor.
KONU: "${targetTopic}"

AKILLI ÇEŞİTLİLİK KURALI (5 kartın her biri FARKLI bir açıdan gelsin):
1. Kart: Az bilinen perde arkası / kulis / gizli detay
2. Kart: Şaşırtıcı bir istatistik, rekor veya finansal gerçek
3. Kart: Bilimsel, teknik veya psikolojik arka plan
4. Kart: Tarihsel dönüm noktası veya az bilinen köken
5. Kart: Ortamda sohbet açacak beklenmedik bir bağlantı

TEKRAR ETME: ${recentTitles || "yok"}

KURALLAR:
- "category" SADECE şunlardan biri: ilginc, bilim, tarih, teknoloji, ekonomi, spor, dunya, turkiye, bebek
- "title": Maksimum 9 kelime, çok vurucu.
- "highlights": İçeriğin derinliğine göre 2 ila 5 adet kısa, somut, vurucu madde.
- "summary": 1-2 cümlelik net özet.
- "deep": 4-5 cümlelik doyurucu arka plan.
- "glossary": Teknik terim varsa {"terim":"1 cümle açıklama"} (yoksa {}).
- "icebreaker": Ortamda sohbet açacak 1 doğal cümle.
- "wikiQuery": O kartın SPESİFİK öznesinin İngilizce Wikipedia başlığı.
- "wikiFallbackQuery": Konunun genel İngilizce Wikipedia başlığı.

SADECE JSON:
{"cards":[{"category":"ilginc","tags":["etiket"],"title":"...","highlights":["...","..."],"summary":"...","deep":"...","glossary":{},"icebreaker":"...","source":"Özel Akış • ${targetTopic}","wikiQuery":"...","wikiFallbackQuery":"..."}]}`
      : `${profileDisplayName()} için Instagram Reels tarzında kaydırılacak 5 adet şaşırtıcı, doğrulanmış Türkçe bilgi kartı üret.
KULLANICI İLGİ PROFİLİ:
- Yükselen kategoriler: ${topCats}
- Öne çıkan konular: ${topTags || "henüz genel keşif aşamasında"}
- Daha az ilgi gösterilenler: ${lowCats}
${focusCat ? `- Şu an seçili filtre: "${focusCat}" (5 karttan en az 4'ü bu kategoride olsun${focusCat === "bebek" ? "; gebelik, yenidoğan bakımı, bebek gelişimi ve ebeveynlik üzerine kanıta dayalı pratik bilgiler olsun" : ""})` : "- 4 kart yükselen ilgilerden, 1 kart yeni bir keşif alanından olsun."}

TEKRAR ETME: ${recentTitles || "yok"}

KURALLAR:
- "category" SADECE şunlardan biri: ilginc, bilim, tarih, teknoloji, ekonomi, spor, dunya, turkiye, bebek
- "title": Maksimum 9 kelime, çok vurucu.
- "highlights": 2 ila 5 adet kısa, somut, vurucu madde.
- "summary": 1-2 cümlelik net özet.
- "deep": 4-5 cümlelik doyurucu arka plan.
- "glossary": Teknik terim varsa {"terim":"1 cümle açıklama"} (yoksa {}).
- "icebreaker": Ortamda sohbet açacak 1 doğal cümle.
- "wikiQuery": İngilizce Wikipedia sayfa adı.
- "wikiFallbackQuery": Yedek İngilizce Wikipedia başlığı.

SADECE JSON:
{"cards":[{"category":"bilim","tags":["uzay"],"title":"...","highlights":["...","..."],"summary":"...","deep":"...","glossary":{},"icebreaker":"...","source":"Bilim & Keşif","wikiQuery":"...","wikiFallbackQuery":"..."}]}`;

    const raw = await callGemini([{ text: prompt }], true, { fast: true, maxOutputTokens: 2500 });
    const parsed = extractJsonObject(raw);
    const items = Array.isArray(parsed?.cards) ? parsed.cards : [];
    if (!items.length) throw new Error("Kart üretilemedi");

    const enriched = await Promise.all(items.map(async (it, idx) => {
      const img = await fetchWikiImage(it.wikiQuery || it.title, it.wikiFallbackQuery || targetTopic);
      const baseTags = Array.isArray(it.tags) ? it.tags.slice(0, 4) : [];
      if (targetTopic && !baseTags.some(t => String(t).toLowerCase() === targetTopic.toLowerCase())) {
        baseTags.unshift(targetTopic.toLowerCase());
      }
      return {
        id: `ai-${Date.now()}-${idx}`,
        category: CAT_META[it.category] ? it.category : "ilginc",
        customTopic: targetTopic || null,
        wikiQuery: it.wikiQuery || it.wikiFallbackQuery || targetTopic || it.title,
        tags: baseTags.slice(0, 5),
        title: String(it.title || "").trim(),
        highlights: Array.isArray(it.highlights) ? it.highlights.map(x => String(x || "").trim()).filter(Boolean).slice(0, 5) : [],
        summary: String(it.summary || "").trim(),
        deep: String(it.deep || it.summary || "").trim(),
        glossary: (it.glossary && typeof it.glossary === "object") ? it.glossary : {},
        icebreaker: String(it.icebreaker || "").trim(),
        why: it.why ? String(it.why).trim() : null,
        source: String(it.source || (targetTopic ? `Özel Akış • ${targetTopic}` : "AI Keşif")).trim(),
        timeLabel: targetTopic ? `🎯 ${targetTopic}` : "AI Keşif",
        image: img,
        publishedAt: Date.now() - idx * 1000
      };
    }));

    const valid = enriched.filter(c => c.title && c.summary);
    a.aiCards = [...valid, ...(a.aiCards || [])].slice(0, 80);
    saveLocal();
    pushPersonalToCloud();
    showToast(`⚡ ${valid.length} yeni kart akışına eklendi!`, { type: "success" });
  } catch (err) {
    showToast("Yeni kart üretilemedi: " + (err?.message || "Hata"), { type: "error" });
  } finally {
    aiGenBusy = false;
    renderAkis();
  }
}

export function setAkisFilter(catId) {
  flushDwellSignal();
  if (catId === "ozel" && activeFilter === "ozel" && !activeCustomTopic && !inSavedView) {
    modeMenuOpen = !modeMenuOpen;
    renderAkisModeOverlay();
    return;
  }
  modeMenuOpen = false;
  activeCustomTopic = "";
  currentVisibleCardId = null;
  ensureAkisState().lastCardId = "";
  activeFilter = catId || "ozel";
  if (activeFilter !== "haberler") last6hOnly = false;
  inSavedView = false;
  renderAkis();
}

export function setAkisMode(modeId) {
  activeMode = AKIS_MODES.some(m => m.id === modeId) ? modeId : "ozel";
  modeMenuOpen = false;
  activeFilter = "ozel";
  activeCustomTopic = "";
  currentVisibleCardId = null;
  ensureAkisState().lastCardId = "";
  const mObj = AKIS_MODES.find(m => m.id === activeMode);
  if (mObj) showToast(`${mObj.label} modu aktif!`);
  renderAkis();
}

export function toggleAkisLast6h() {
  last6hOnly = !last6hOnly;
  currentVisibleCardId = null;
  ensureAkisState().lastCardId = "";
  renderAkis();
}

export function selectPinnedAkisTopic(topic) {
  activeCustomTopic = topic;
  activeFilter = "ozel";
  modeMenuOpen = false;
  inSavedView = false;
  currentVisibleCardId = null;
  ensureAkisState().lastCardId = "";
  renderAkis();
}

export function toggleAkisSavedView(forceState) {
  flushDwellSignal();
  modeMenuOpen = false;
  inSavedView = typeof forceState === "boolean" ? forceState : !inSavedView;
  renderAkis();
}

let _lastTapCardId = "";
let _lastTapTs = 0;

function showAkisHeartBurst(cardId) {
  const art = document.querySelector(`[data-akis-card-id="${cardId}"]`);
  if (!art) return;
  const burst = document.createElement("div");
  burst.textContent = "❤️";
  burst.style.cssText = "position:absolute;left:50%;top:42%;transform:translate(-50%,-50%) scale(0.4);font-size:74px;z-index:35;pointer-events:none;opacity:0;filter:drop-shadow(0 6px 20px rgba(244,63,94,0.75));transition:transform 260ms cubic-bezier(0.22,1,0.36,1),opacity 260ms ease;";
  art.appendChild(burst);
  requestAnimationFrame(() => {
    burst.style.transform = "translate(-50%,-50%) scale(1.12)";
    burst.style.opacity = "1";
    setTimeout(() => {
      burst.style.transform = "translate(-50%,-56%) scale(1.32)";
      burst.style.opacity = "0";
      setTimeout(() => burst.remove(), 280);
    }, 360);
  });
}

export function toggleAkisLikeCard(cardId, forceLike = false) {
  const a = ensureAkisState();
  const card = findCardById(cardId);
  if (!card) return;
  const idx = a.likedIds.indexOf(cardId);
  let nowLiked = false;
  if (idx >= 0) {
    if (forceLike) {
      nowLiked = true;
      showAkisHeartBurst(cardId);
      return;
    }
    a.likedIds.splice(idx, 1);
    nowLiked = false;
    saveLocal();
    pushPersonalToCloud();
    showToast("🤍 Beğeni kaldırıldı.");
  } else {
    a.likedIds.unshift(cardId);
    if (a.likedIds.length > 300) a.likedIds = a.likedIds.slice(0, 300);
    nowLiked = true;
    recordTasteSignal(card, 2.0);
    showAkisHeartBurst(cardId);
    showToast("❤️ Beğenildi! Benzer içerikler artırılacak.", { type: "success" });
  }
  const badge = document.querySelector(`[data-akis-liked-badge="${cardId}"]`);
  if (badge) badge.style.display = nowLiked ? "inline-flex" : "none";
}

export function handleAkisCardTap(cardId, ev) {
  if (ev && ev.target && ev.target.closest("button, a, input, [data-akis-no-dbl]")) return;
  const now = Date.now();
  if (_lastTapCardId === cardId && now - _lastTapTs < 340) {
    _lastTapCardId = "";
    _lastTapTs = 0;
    toggleAkisLikeCard(cardId, true);
  } else {
    _lastTapCardId = cardId;
    _lastTapTs = now;
  }
}

export function toggleAkisSaveCard(cardId) {
  const a = ensureAkisState();
  const idx = a.saved.findIndex(x => x.id === cardId);
  const card = findCardById(cardId);
  if (idx >= 0) {
    a.saved.splice(idx, 1);
    saveLocal();
    pushPersonalToCloud();
    showToast("Cep kütüphanesinden çıkarıldı.");
  } else if (card) {
    a.saved.unshift({ ...card, savedAt: Date.now() });
    if (a.saved.length > 100) a.saved = a.saved.slice(0, 100);
    recordTasteSignal(card, 3.0);
    showToast("🔖 Cep kütüphanesine kaydedildi!", { type: "success" });
  }
  if (inSavedView) {
    renderAkis();
  } else {
    if (openDetailCardId) renderAkisDetailOverlay();
    const isSaved = a.saved.some(x => x.id === cardId);
    const btn = document.querySelector(`[data-akis-save="${cardId}"]`);
    if (btn) {
      btn.style.background = isSaved ? "rgba(245,158,11,0.28)" : "rgba(15,23,42,0.68)";
      btn.style.borderColor = isSaved ? "rgba(251,191,36,0.7)" : "rgba(255,255,255,0.2)";
      const lbl = btn.nextElementSibling;
      if (lbl) lbl.textContent = isSaved ? "Kayıtlı" : "Kaydet";
    }
    const badge = document.getElementById("akisSavedCountBadge");
    if (badge) badge.textContent = String(a.saved.length);
  }
}

export function answerAkisQuiz(quizId, chosenIdx, correctIdx) {
  quizAnsweredMap[quizId] = { chosenIdx, correctIdx };
  const host = document.querySelector(`[data-akis-quiz="${quizId}"]`);
  if (!host) return;
  const ok = chosenIdx === correctIdx;
  host.querySelectorAll("[data-quiz-opt]").forEach(btn => {
    const i = Number(btn.getAttribute("data-quiz-opt"));
    btn.disabled = true;
    if (i === correctIdx) {
      btn.style.background = "rgba(16,185,129,0.28)";
      btn.style.borderColor = "rgba(52,211,153,0.85)";
    } else if (i === chosenIdx) {
      btn.style.background = "rgba(244,63,94,0.25)";
      btn.style.borderColor = "rgba(251,113,133,0.85)";
    }
  });
  const resEl = host.querySelector("[data-quiz-result]");
  if (resEl) {
    resEl.style.display = "block";
    resEl.textContent = ok ? "🎉 Harika hafıza! Doğru bildin." : "💡 Yaklaştın! Doğru cevap yeşil ile işaretlendi.";
  }
}

export function dismissSharedAkisCard(shareId) {
  const a = ensureAkisState();
  if (!a.dismissedShareIds.includes(shareId)) {
    a.dismissedShareIds.push(shareId);
    if (a.dismissedShareIds.length > 100) a.dismissedShareIds = a.dismissedShareIds.slice(-100);
    saveLocal();
    pushPersonalToCloud();
  }
  showToast("💌 Okundu olarak işaretlendi.");
  renderAkis();
}

export function openAkisShareSheet(cardId) {
  openShareCardId = cardId;
  renderAkisAuxOverlays();
}

export function closeAkisShareSheet() {
  openShareCardId = null;
  renderAkisAuxOverlays();
}

export function sendAkisCardToPartner(cardId) {
  const card = findCardById(cardId);
  if (!card) return;
  const noteInp = document.getElementById("akisPartnerNoteInput");
  const note = String(noteInp ? noteInp.value : "").trim().slice(0, 140);
  const myProf = state.config?.profile || "alperen";
  const partnerName = myProf === "zeynep" ? "Alperen" : "Zeynep";
  if (!Array.isArray(state.shared.akisShares)) state.shared.akisShares = [];
  const { _sharedMeta, ...cleanCard } = card;
  state.shared.akisShares.unshift({
    id: `share-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    fromProfile: myProf,
    fromName: profileDisplayName(),
    note,
    card: cleanCard,
    createdAt: Date.now()
  });
  state.shared.akisShares = state.shared.akisShares.slice(0, 30);
  saveLocal();
  pushSharedToCloud();
  recordTasteSignal(card, 2.5);
  openShareCardId = null;
  renderAkisAuxOverlays();
  showToast(`💌 ${partnerName} akışının en üstüne gönderildi!`, { type: "success" });
}

export function openAkisTransferSheet(cardId) {
  openTransferCardId = cardId;
  renderAkisAuxOverlays();
}

export function closeAkisTransferSheet() {
  openTransferCardId = null;
  renderAkisAuxOverlays();
}

export function transferAkisCardTo(cardId, target) {
  const card = findCardById(cardId);
  if (!card) return;
  const today = todayISO();
  const nowTs = Date.now() + Math.floor(Math.random() * 10000);
  if (target === "gorev") {
    if (!state.shared.gorev || typeof state.shared.gorev !== "object") state.shared.gorev = {};
    if (!Array.isArray(state.shared.gorev[today])) state.shared.gorev[today] = [];
    state.shared.gorev[today].push({
      id: nowTs,
      updatedAt: nowTs,
      text: `⚡ ${card.title}`,
      assignee: profileDisplayName(),
      done: false,
      addedBy: profileDisplayName()
    });
    showToast("✅ Görevler listesine aktarıldı!", { type: "success" });
  } else if (target === "etkinlik") {
    if (!Array.isArray(state.shared.events)) state.shared.events = [];
    state.shared.events.push({
      id: nowTs,
      title: card.title,
      date: today,
      time: "19:00",
      cat: "Genel",
      venue: card.source || "",
      note: card.summary || ""
    });
    showToast("📅 Etkinliklere aktarıldı!", { type: "success" });
  } else if (target === "alisveris") {
    if (!state.shared.alisveris || typeof state.shared.alisveris !== "object") state.shared.alisveris = {};
    if (!Array.isArray(state.shared.alisveris[today])) state.shared.alisveris[today] = [];
    state.shared.alisveris[today].push({
      id: nowTs,
      updatedAt: nowTs,
      text: card.title,
      aisle: "Diğer",
      done: false,
      addedBy: profileDisplayName()
    });
    showToast("🛒 Alışveriş listesine aktarıldı!", { type: "success" });
  }
  saveLocal();
  pushSharedToCloud();
  onTransferMutateCb();
  openTransferCardId = null;
  renderAkisAuxOverlays();
}

export function askJarvisAboutAkisCard(cardId) {
  const card = findCardById(cardId);
  if (!card) return;
  openDetailCardId = null;
  renderAkisDetailOverlay();
  onAskJarvisCb(card);
}

export function openAkisGlossary(term, encodedDef) {
  activeGlossaryPopup = { term, def: decodeURIComponent(encodedDef || "") };
  renderAkisAuxOverlays();
}

export function closeAkisGlossary() {
  activeGlossaryPopup = null;
  renderAkisAuxOverlays();
}

function decorateWithGlossary(text, cardGlossary) {
  const safe = escapeHtml(text);
  const merged = { ...BUILTIN_GLOSSARY, ...(cardGlossary && typeof cardGlossary === "object" ? cardGlossary : {}) };
  const terms = Object.keys(merged)
    .filter(k => k && k.length >= 3 && merged[k])
    .sort((a, b) => b.length - a.length);
  if (!terms.length) return safe;

  let out = safe;
  let hits = 0;
  for (const term of terms) {
    if (hits >= 3) break;
    const escTerm = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(${escTerm})(?![\\p{L}\\p{N}])`, "iu");
    if (out.includes(`data-gterm="${term.toLowerCase()}"`)) continue;
    const parts = out.split(/(<[^>]+>)/);
    let matchedHere = false;
    for (let i = 0; i < parts.length; i += 2) {
      if (re.test(parts[i])) {
        const defEnc = encodeURIComponent(String(merged[term]).trim());
        parts[i] = parts[i].replace(re, (m) => {
          hits++;
          matchedHere = true;
          return `<span class="akis-term" data-akis-no-dbl="1" data-gterm="${escapeHtml(term.toLowerCase())}" onclick="event.stopPropagation();openAkisGlossary('${escapeHtml(m).replace(/'/g, "\\'")}','${defEnc}')">${m}</span>`;
        });
        if (matchedHere) break;
      }
    }
    if (matchedHere) out = parts.join("");
  }
  return out;
}

function getCardHighlights(c) {
  if (!c) return [];
  if (Array.isArray(c.highlights) && c.highlights.length) {
    return c.highlights.map(x => String(x || "").trim()).filter(Boolean).slice(0, 5);
  }
  const raw = String(c.deep || c.summary || "").replace(/\s+/g, " ").trim();
  if (!raw) return [];
  const sents = raw.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length >= 18);
  return (sents.length ? sents : [raw]).slice(0, 4);
}

function renderAkisModeOverlay() {
  const host = document.getElementById("akisModeOverlay");
  if (!host) return;
  if (!modeMenuOpen) {
    host.innerHTML = "";
    return;
  }
  host.innerHTML = `
    <div onclick="if(event.target===this){setAkisMode('${activeMode}')}" style="position:absolute;inset:0;z-index:44;background:rgba(2,6,23,0.45);">
      <div style="position:absolute;top:calc(74px + env(safe-area-inset-top, 0px));left:10px;width:248px;background:rgba(15,23,42,0.96);border:1px solid rgba(167,139,250,0.42);border-radius:16px;padding:6px;box-shadow:0 14px 36px rgba(0,0,0,0.6);backdrop-filter:blur(12px);">
        ${AKIS_MODES.map(m => `
          <button type="button" onclick="setAkisMode('${m.id}')" style="width:100%;text-align:left;padding:8px 10px;border-radius:11px;border:none;cursor:pointer;background:${activeMode === m.id ? "rgba(124,58,237,0.28)" : "transparent"};color:#fff;display:block;margin-bottom:2px;">
            <div style="font-size:12.5px;font-weight:800;">${m.label} ${activeMode === m.id ? "✓" : ""}</div>
            <div style="font-size:10.5px;color:#cbd5e1;">${m.desc}</div>
          </button>
        `).join("")}
      </div>
    </div>
  `;
}

function renderAkisTopicOverlay() {
  const host = document.getElementById("akisTopicOverlay");
  if (!host) return;
  if (!topicBarOpen) {
    host.innerHTML = "";
    return;
  }
  const a = ensureAkisState();
  const pinnedSet = new Set((a.pinnedTopics || []).map(x => x.toLowerCase()));
  const chips = (a.recentTopics || []).length
    ? a.recentTopics
    : ["Marvel", "Formula 1", "Osmanlı", "Kahve", "Psikoloji", "Yapay Zeka"];

  host.innerHTML = `
    <div onclick="if(event.target===this)toggleAkisTopicBar()" style="position:absolute;inset:0;z-index:45;background:rgba(2,6,23,0.68);backdrop-filter:blur(4px);display:flex;align-items:flex-end;">
      <div style="width:100%;background:linear-gradient(180deg,#161b33,#0e1224);border-top:1px solid rgba(167,139,250,0.4);border-radius:22px 22px 0 0;padding:14px 15px calc(20px + env(safe-area-inset-bottom, 0px));box-shadow:0 -12px 32px rgba(0,0,0,0.55);">
        <div style="width:38px;height:4px;border-radius:999px;background:rgba(255,255,255,0.22);margin:0 auto 10px;"></div>
        <div class="row" style="margin-bottom:10px;gap:6px;">
          <button class="btn btn-xs ${topicSheetTab === "topic" ? "btn-purple" : "btn-ghost"}" style="border-radius:999px;font-weight:700;" onclick="setAkisTopicTab('topic')">🎯 Konu İste</button>
          <button class="btn btn-xs ${topicSheetTab === "link" ? "btn-cyan" : "btn-ghost"}" style="border-radius:999px;font-weight:700;" onclick="setAkisTopicTab('link')">🔗 Link / Metin → Kart</button>
          <button class="btn btn-xs btn-ghost" style="margin-left:auto;" onclick="toggleAkisTopicBar()">Kapat</button>
        </div>

        ${topicSheetTab === "topic" ? `
          <div style="display:flex;gap:6px;align-items:center;margin-bottom:10px;">
            <input id="akisTopicInput" type="text" placeholder="Konu yaz (örn. Marvel, F1, Kahve, Bebek...)" value="${escapeHtml(activeCustomTopic)}" style="margin:0;flex:1;font-size:13px;padding:9px 11px;" onkeydown="if(event.key==='Enter'){event.preventDefault();requestAkisTopic();}" />
            <button class="btn btn-sm btn-purple" style="white-space:nowrap;padding:9px 14px;font-weight:700;" onclick="requestAkisTopic()" ${aiGenBusy ? "disabled" : ""}>${aiGenBusy ? "⏳" : "⚡ Getir"}</button>
          </div>
          <div class="muted" style="font-size:10.5px;margin-bottom:6px;">Konuya dokununca 5 kart gelir • 📌 ile üst filtre çubuğuna sabitleyebilirsin:</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${chips.map(t => {
              const isPin = pinnedSet.has(t.toLowerCase());
              const safeJs = escapeHtml(t).replace(/'/g, "\\'");
              return `
                <div style="display:inline-flex;align-items:center;border-radius:999px;background:rgba(255,255,255,0.06);border:1px solid ${isPin ? "rgba(251,191,36,0.55)" : "rgba(255,255,255,0.12)"};overflow:hidden;">
                  <button class="btn btn-xs btn-ghost" style="font-size:11.5px;padding:4px 8px;border:none;background:transparent;" onclick="requestAkisTopic('${safeJs}')">🎯 ${escapeHtml(t)}</button>
                  <button class="btn btn-xs btn-ghost" title="Üst filtreye sabitle" style="font-size:11px;padding:4px 7px;border:none;border-left:1px solid rgba(255,255,255,0.1);background:${isPin ? "rgba(245,158,11,0.22)" : "transparent"};" onclick="toggleAkisPinTopic('${safeJs}')">${isPin ? "📌" : "📍"}</button>
                </div>
              `;
            }).join("")}
          </div>
        ` : `
          <div class="muted" style="font-size:11.5px;margin-bottom:7px;">Uzun bir haber linki veya kopyaladığın metni yapıştır; Gemini 2–5 vurucu maddelik Akış kartına çevirip Cep Kütüphanesi'ne kaydetsin:</div>
          <textarea id="akisLinkInput" rows="3" placeholder="https://... veya özetlenecek uzun metni buraya yapıştır" style="width:100%;margin-bottom:8px;font-size:12.5px;padding:9px 10px;border-radius:12px;"></textarea>
          <button class="btn btn-sm btn-cyan" style="width:100%;font-weight:700;" onclick="convertLinkOrTextToAkisCard()" ${linkConvertBusy ? "disabled" : ""}>${linkConvertBusy ? "⏳ Karta Dönüştürülüyor..." : "✨ Akış Kartına Dönüştür"}</button>
        `}
      </div>
    </div>
  `;
}

function renderAkisAuxOverlays() {
  const host = document.getElementById("akisAuxOverlay");
  if (!host) return;
  let html = "";

  if (activeGlossaryPopup) {
    html += `
      <div onclick="closeAkisGlossary()" style="position:absolute;inset:0;z-index:55;background:rgba(2,6,23,0.48);display:flex;align-items:center;justify-content:center;padding:20px;">
        <div onclick="event.stopPropagation()" style="max-width:320px;width:100%;background:rgba(15,23,42,0.97);border:1px solid rgba(56,189,248,0.5);border-radius:18px;padding:14px 15px;box-shadow:0 14px 40px rgba(0,0,0,0.65);">
          <div class="row" style="margin-bottom:6px;">
            <span style="font-size:13.5px;font-weight:800;color:#7dd3fc;">📖 ${escapeHtml(activeGlossaryPopup.term)}</span>
            <button class="btn btn-xs btn-ghost" onclick="closeAkisGlossary()">✕</button>
          </div>
          <div style="font-size:12.8px;line-height:1.48;color:#f1f5f9;">${escapeHtml(activeGlossaryPopup.def)}</div>
        </div>
      </div>
    `;
  }

  if (openShareCardId) {
    const partnerName = (state.config?.profile || "alperen") === "zeynep" ? "Alperen" : "Zeynep";
    html += `
      <div onclick="if(event.target===this)closeAkisShareSheet()" style="position:absolute;inset:0;z-index:50;background:rgba(2,6,23,0.68);backdrop-filter:blur(4px);display:flex;align-items:flex-end;">
        <div style="width:100%;background:linear-gradient(180deg,#161b33,#0e1224);border-top:1px solid rgba(244,114,182,0.45);border-radius:22px 22px 0 0;padding:14px 16px calc(20px + env(safe-area-inset-bottom, 0px));">
          <div style="width:38px;height:4px;border-radius:999px;background:rgba(255,255,255,0.22);margin:0 auto 10px;"></div>
          <div class="row" style="margin-bottom:10px;">
            <div style="font-weight:800;font-size:14px;">📤 Kartı Paylaş</div>
            <button class="btn btn-xs btn-ghost" onclick="closeAkisShareSheet()">Kapat</button>
          </div>
          <input id="akisPartnerNoteInput" type="text" placeholder="${partnerName}'e kısa not (isteğe bağlı, örn. Bunu oku!)" style="width:100%;margin-bottom:9px;font-size:12.5px;padding:8px 10px;" />
          <div style="display:flex;gap:8px;">
            <button class="btn btn-sm btn-purple" style="flex:1;font-weight:700;" onclick="sendAkisCardToPartner('${openShareCardId}')">💌 ${partnerName}'e Gönder</button>
            <button class="btn btn-sm btn-green" style="flex:1;font-weight:700;" onclick="closeAkisShareSheet();shareAkisCard('${openShareCardId}')">💬 WhatsApp</button>
          </div>
        </div>
      </div>
    `;
  }

  if (openTransferCardId) {
    html += `
      <div onclick="if(event.target===this)closeAkisTransferSheet()" style="position:absolute;inset:0;z-index:52;background:rgba(2,6,23,0.68);backdrop-filter:blur(4px);display:flex;align-items:flex-end;">
        <div style="width:100%;background:linear-gradient(180deg,#161b33,#0e1224);border-top:1px solid rgba(56,189,248,0.45);border-radius:22px 22px 0 0;padding:14px 16px calc(20px + env(safe-area-inset-bottom, 0px));">
          <div style="width:38px;height:4px;border-radius:999px;background:rgba(255,255,255,0.22);margin:0 auto 10px;"></div>
          <div class="row" style="margin-bottom:10px;">
            <div style="font-weight:800;font-size:14px;">➕ Bu Kartı Nereye Aktaralım?</div>
            <button class="btn btn-xs btn-ghost" onclick="closeAkisTransferSheet()">Kapat</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-sm btn-purple" style="flex:1;" onclick="transferAkisCardTo('${openTransferCardId}','gorev')">✅ Görev</button>
            <button class="btn btn-sm btn-cyan" style="flex:1;" onclick="transferAkisCardTo('${openTransferCardId}','etkinlik')">📅 Etkinlik</button>
            <button class="btn btn-sm btn-amber" style="flex:1;" onclick="transferAkisCardTo('${openTransferCardId}','alisveris')">🛒 Alışveriş</button>
          </div>
        </div>
      </div>
    `;
  }

  host.innerHTML = html;
}

function renderAkisDetailOverlay() {
  const host = document.getElementById("akisDetailOverlay");
  if (!host) return;
  const a = ensureAkisState();
  const savedSet = new Set((a.saved || []).map(x => x.id));
  const detailCard = openDetailCardId ? findCardById(openDetailCardId) : null;
  if (!detailCard) {
    host.innerHTML = "";
    return;
  }
  const hlList = getCardHighlights(detailCard);
  const bothSides = detailCard.bothSides && (detailCard.bothSides.pro || detailCard.bothSides.con) ? detailCard.bothSides : null;
  const timeline = Array.isArray(detailCard.timeline) ? detailCard.timeline.filter(Boolean) : [];

  host.innerHTML = `
    <div onclick="if(event.target===this)closeAkisDetail()" style="position:absolute;inset:0;z-index:40;background:rgba(2,6,23,0.74);backdrop-filter:blur(5px);display:flex;align-items:flex-end;">
      <div style="width:100%;max-height:86%;overflow-y:auto;background:linear-gradient(180deg,#161b33,#0e1224);border-top:1px solid rgba(167,139,250,0.38);border-radius:24px 24px 0 0;padding:15px 16px calc(22px + env(safe-area-inset-bottom, 0px));">
        <div style="width:40px;height:4px;border-radius:999px;background:rgba(255,255,255,0.2);margin:0 auto 10px;"></div>
        <div class="row" style="margin-bottom:8px;">
          <span class="badge" style="background:rgba(124,58,237,0.24);color:#ddd6fe;">${(CAT_META[detailCard.category] || CAT_META.ilginc).label} • ${escapeHtml(detailCard.source || "")}${(Number(detailCard.sourceCount) || 1) >= 2 ? ` • ✓ ${detailCard.sourceCount} kaynak` : ""}</span>
          <button class="btn btn-xs btn-ghost" onclick="closeAkisDetail()">Kapat</button>
        </div>
        <div style="font-size:16.5px;font-weight:800;line-height:1.28;margin-bottom:10px;color:#fff;">${escapeHtml(detailCard.title)}</div>
        ${hlList.length ? `
          <div style="padding:10px 12px;border-radius:14px;background:rgba(56,189,248,0.09);border:1px solid rgba(56,189,248,0.25);margin-bottom:11px;display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:10.5px;font-weight:800;color:#7dd3fc;text-transform:uppercase;letter-spacing:0.3px;">⚡ Öne Çıkanlar</div>
            ${hlList.map(h => `<div style="display:flex;gap:7px;font-size:12.5px;line-height:1.42;color:#f1f5f9;"><span style="color:#38bdf8;font-weight:900;">•</span><span>${decorateWithGlossary(h, detailCard.glossary)}</span></div>`).join("")}
          </div>
        ` : ""}
        <div style="font-size:13px;line-height:1.58;color:#e2e8f0;margin-bottom:12px;white-space:pre-line;">${decorateWithGlossary(detailCard.deep || detailCard.summary, detailCard.glossary)}</div>

        ${detailCard.personalImpact ? `
          <div style="padding:9px 11px;border-radius:12px;background:rgba(14,165,233,0.13);border:1px solid rgba(56,189,248,0.34);margin-bottom:11px;font-size:12px;color:#e0f2fe;line-height:1.42;">
            <b style="color:#7dd3fc;">📍 Sana Etkisi:</b> ${escapeHtml(detailCard.personalImpact)}
          </div>
        ` : ""}

        ${bothSides ? `
          <div style="padding:10px 12px;border-radius:14px;background:rgba(139,92,246,0.11);border:1px solid rgba(167,139,250,0.3);margin-bottom:11px;">
            <div style="font-size:10.5px;font-weight:800;color:#c4b5fd;text-transform:uppercase;margin-bottom:6px;">⚖️ İki Açıdan Bakış</div>
            ${bothSides.pro ? `<div style="font-size:12px;color:#dcfce7;margin-bottom:5px;line-height:1.4;"><b>👍 Destekleyen görüş:</b> ${escapeHtml(bothSides.pro)}</div>` : ""}
            ${bothSides.con ? `<div style="font-size:12px;color:#ffe4e6;line-height:1.4;"><b>👎 Eleştiren görüş:</b> ${escapeHtml(bothSides.con)}</div>` : ""}
          </div>
        ` : ""}

        ${timeline.length ? `
          <div style="padding:10px 12px;border-radius:14px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.14);margin-bottom:11px;">
            <div style="font-size:10.5px;font-weight:800;color:#cbd5e1;text-transform:uppercase;margin-bottom:6px;">🕒 Nasıl Başladı?</div>
            ${timeline.map((step, i) => `<div style="font-size:12px;color:#e2e8f0;line-height:1.4;margin-bottom:${i < timeline.length - 1 ? "4px" : "0"};"><span style="color:#38bdf8;font-weight:800;">${i + 1}.</span> ${escapeHtml(step)}</div>`).join("")}
          </div>
        ` : ""}

        ${detailCard.why ? `
          <div style="padding:9px 11px;border-radius:12px;background:rgba(245,158,11,0.14);border:1px solid rgba(251,191,36,0.34);margin-bottom:11px;font-size:12px;color:#fef3c7;line-height:1.42;">
            <b style="color:#fcd34d;">💡 Neden Önemli?</b> ${escapeHtml(detailCard.why)}
          </div>
        ` : ""}

        ${detailCard.icebreaker ? `
          <div style="padding:10px 12px;border-radius:14px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.32);margin-bottom:12px;">
            <div style="font-size:10.5px;font-weight:800;color:#6ee7b7;text-transform:uppercase;margin-bottom:3px;">🗣️ Ortamda Nasıl Açarsın?</div>
            <div style="font-size:12.5px;color:#d1fae5;line-height:1.45;">${escapeHtml(detailCard.icebreaker)}</div>
          </div>
        ` : ""}

        <div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:8px;">
          <button class="btn btn-sm btn-purple" style="flex:1;font-weight:700;" onclick="askJarvisAboutAkisCard('${detailCard.id}')">🤖 Jarvis'e Sor</button>
          <button class="btn btn-sm btn-cyan" style="flex:1;font-weight:700;" onclick="openAkisTransferSheet('${detailCard.id}')">➕ Aktar</button>
        </div>
        <div style="display:flex;gap:7px;flex-wrap:wrap;">
          <button class="btn btn-sm btn-green" style="flex:1;" onclick="openAkisShareSheet('${detailCard.id}')">📤 Paylaş</button>
          <button class="btn btn-sm btn-amber" onclick="toggleAkisSaveCard('${detailCard.id}')">${savedSet.has(detailCard.id) ? "🔖 Kayıtlı" : "🔖 Kaydet"}</button>
          ${detailCard.url ? `<a href="${escapeHtml(detailCard.url)}" target="_blank" rel="noopener" class="btn btn-sm btn-ghost" style="text-decoration:none;">🔗 Kaynak</a>` : ""}
        </div>
      </div>
    </div>
  `;
}

export function openAkisDetail(cardId) {
  const card = findCardById(cardId);
  if (!card) return;
  openDetailCardId = cardId;
  currentVisibleCardId = cardId;
  const a = ensureAkisState();
  a.lastCardId = cardId;
  recordTasteSignal(card, 2.0);
  renderAkisDetailOverlay();
  renderAkisTopicOverlay();
}


export function handleAkisBack() {
  if (activeGlossaryPopup) { closeAkisGlossary(); return true; }
  if (openTransferCardId) { closeAkisTransferSheet(); return true; }
  if (openShareCardId) { closeAkisShareSheet(); return true; }
  if (topicBarOpen) { topicBarOpen = false; renderAkisTopicOverlay(); return true; }
  if (modeMenuOpen) { modeMenuOpen = false; renderAkisModeOverlay(); return true; }
  if (openDetailCardId) { closeAkisDetail(); return true; }
  if (inSavedView) { toggleAkisSavedView(false); return true; }
  return false;
}

export function closeAkisDetail() {
  openDetailCardId = null;
  renderAkisDetailOverlay();
}

export function shareAkisCard(cardId) {
  const card = findCardById(cardId);
  if (!card) return;
  recordTasteSignal(card, 2.0);
  const lines = [
    `*${card.title}*`,
    "",
    card.summary,
    card.why ? `\n💡 Neden Önemli: ${card.why}` : "",
    card.url ? `\n🔗 ${card.url}` : "",
    "\n— ArslanLife ⚡ Akış"
  ].filter(Boolean).join("\n");
  shareViaWhatsApp(lines);
}

export function dislikeAkisCard(cardId) {
  const card = findCardById(cardId);
  if (card) {
    markCardSeen(cardId);
    recordTasteSignal(card, -2.2);
    showToast("👎 Anlaşıldı, bu tarz içerikler azaltılacak.");
  }
  scrollAkisNext();
}

export function scrollAkisNext() {
  const feed = document.getElementById("akisReelsFeed");
  if (!feed) return;
  const h = feed.clientHeight;
  if (!h) return;
  const curIdx = Math.round(feed.scrollTop / h);
  feed.scrollTo({ top: (curIdx + 1) * h, behavior: "smooth" });
}

export function resetAkisTasteProfile() {
  if (!confirm(`${profileDisplayName()} ilgi profili ve görüldü geçmişi sıfırlansın mı? (Kaydedilenler korunur)`)) return;
  const a = ensureAkisState();
  a.weights = { ilginc: 1.2, turkiye: 1.1, dunya: 1.0, ekonomi: 1.0, teknoloji: 1.0, bilim: 1.1, tarih: 1.0, spor: 1.0, bebek: 1.1 };
  a.tagWeights = {};
  a.seenIds = [];
  a.interactions = 0;
  saveLocal();
  pushPersonalToCloud();
  showToast("🔄 İlgi profilin sıfırlandı.", { type: "success" });
  renderAkis();
}

const brokenImageTried = new Set();

export async function repairAkisCardImage(cardId) {
  if (!cardId || brokenImageTried.has(cardId)) return;
  brokenImageTried.add(cardId);
  const card = findCardById(cardId);
  if (!card) return;
  const query = card.wikiQuery || (Array.isArray(card.tags) && card.tags.length ? card.tags[0] : "") || card.title;
  const freshImg = await fetchWikiImage(query);
  if (!freshImg) return;
  card.image = freshImg;
  const art = document.querySelector(`[data-akis-card-id="${cardId}"]`);
  if (!art) return;
  let imgEl = art.querySelector("img.akis-bg-img");
  if (!imgEl) {
    imgEl = document.createElement("img");
    imgEl.className = `akis-bg-img${isAkisNightActive() ? " akis-night-img" : ""}`;
    imgEl.referrerPolicy = "no-referrer";
    imgEl.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;";
    art.insertBefore(imgEl, art.firstChild);
  }
  imgEl.src = freshImg;
  imgEl.style.display = "block";
}

function attachAkisObservers() {
  if (akisObserver) {
    try { akisObserver.disconnect(); } catch {}
    akisObserver = null;
  }
  const feed = document.getElementById("akisReelsFeed");
  if (!feed) return;
  const cards = feed.querySelectorAll("[data-akis-card-id]");
  const indexEl = document.getElementById("akisIndexPill");
  const total = cards.length;

  if ("IntersectionObserver" in window) {
    akisObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
          const cid = entry.target.getAttribute("data-akis-card-id");
          const idx = Number(entry.target.getAttribute("data-akis-index")) || 0;
          if (cid && cid !== currentVisibleCardId) {
            flushDwellSignal();
            currentVisibleCardId = cid;
            const a = ensureAkisState();
            a.lastCardId = cid;
            dwellCardId = cid;
            dwellStartTs = Date.now();
            markCardSeen(cid);
            const visCard = findCardById(cid);
            if (visCard && !visCard.isQuiz && !visCard.image) repairAkisCardImage(cid);
          }
          if (indexEl) indexEl.textContent = `${idx + 1} / ${total}`;
        }
      }
    }, { root: feed, threshold: 0.65 });
    cards.forEach(el => akisObserver.observe(el));
  }
}

export function renderAkis() {
  const root = document.getElementById("akis-content");
  if (!root) return;
  const a = ensureAkisState();
  if (!feedLoadedOnce && !feedLoading) {
    loadAkisFeed(false);
  }

  const savedSet = new Set((a.saved || []).map(x => x.id));
  const likedSet = new Set(a.likedIds || []);
  const cards = getDisplayCards();
  const nightOn = isAkisNightActive();

  const panelOp = getAkisPanelOpacity();
  const panelAlpha = (panelOp / 100).toFixed(2);
  const panelBlur = panelOp <= 5 ? 0 : Math.round((panelOp / 85) * 12);
  const panelBorder = panelOp <= 5 ? "0" : Math.min(0.24, (panelOp / 100) * 0.45).toFixed(2);
  const activeModeObj = AKIS_MODES.find(m => m.id === activeMode) || AKIS_MODES[0];

  const topWeights = Object.entries(a.weights || {})
    .sort((x, y) => y[1] - x[1])
    .slice(0, 5);
  const maxW = Math.max(2, ...topWeights.map(([, v]) => v));

  // Haftalık Merak Karnesi hesaplama
  const ws = a.weeklyStats || { readCount: 0, byCat: {} };
  const wkCats = Object.entries(ws.byCat || {}).sort((x, y) => y[1] - x[1]);
  const wkTopCat = wkCats.length ? wkCats[0] : null;
  const wkTopPct = wkTopCat && ws.readCount ? Math.round((wkTopCat[1] / ws.readCount) * 100) : 0;

  root.innerHTML = `
    <div id="akisShell" style="position:fixed;inset:0;width:100%;height:100dvh;z-index:30;overflow:hidden;background:${nightOn ? "#0b0907" : "#070912"};">
      <!-- İnce Üst Yüzen Bar (Tam Ekran Sinema) -->
      <div style="position:absolute;top:0;left:0;right:0;z-index:25;padding:calc(6px + env(safe-area-inset-top, 0px)) 10px 6px;background:linear-gradient(180deg,rgba(7,9,18,0.84) 0%,rgba(7,9,18,0.34) 72%,transparent 100%);">
        <div class="row" style="gap:5px;margin-bottom:5px;">
          <button type="button" class="btn btn-xs btn-ghost" onclick="goBack()" title="Geri dön" style="border-radius:999px;padding:4px 8px;font-size:13px;font-weight:800;background:rgba(15,23,42,0.62);border-color:rgba(255,255,255,0.14);">‹</button>
          <button class="btn btn-xs ${!inSavedView ? "btn-purple" : "btn-ghost"}" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;" onclick="toggleAkisSavedView(false)">⚡ Akış</button>
          <span id="akisIndexPill" class="badge" style="background:rgba(15,23,42,0.68);border:1px solid rgba(255,255,255,0.14);font-size:10.5px;padding:2px 7px;">${cards.length ? 1 : 0} / ${cards.length}</span>
          ${nightOn ? `<span title="Gece Okuma Modu aktif (20:00+)" style="font-size:11px;opacity:0.8;">🌙</span>` : ""}
          <div style="margin-left:auto;display:flex;gap:4px;">
            <button class="btn btn-xs ${activeCustomTopic ? "btn-purple" : "btn-ghost"}" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;${!activeCustomTopic ? "background:rgba(15,23,42,0.68);border-color:rgba(255,255,255,0.16);" : ""}" onclick="toggleAkisTopicBar('topic')">🎯 Konu</button>
            <button class="btn btn-xs btn-cyan" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;" onclick="generateMoreAkisCards()" ${aiGenBusy ? "disabled" : ""}>${aiGenBusy ? "⏳" : "✨ +5"}</button>
            <button class="btn btn-xs ${inSavedView ? "btn-amber" : "btn-ghost"}" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;" onclick="toggleAkisSavedView()">🔖 <span id="akisSavedCountBadge">${a.saved.length}</span></button>
          </div>
        </div>
        ${!inSavedView ? `
          <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none;">
            ${activeCustomTopic ? `<button class="btn btn-xs btn-amber" style="border-radius:999px;white-space:nowrap;flex-shrink:0;font-size:10.5px;padding:3px 9px;font-weight:800;" onclick="clearAkisTopic()">🎯 ${escapeHtml(activeCustomTopic)} ✕</button>` : ""}
            ${AKIS_CATS.map(f => {
              const isOzel = f.id === "ozel";
              const label = isOzel ? `${activeModeObj.label} ▾` : f.label;
              const active = !activeCustomTopic && activeFilter === f.id;
              return `<button class="btn btn-xs ${active ? "btn-purple" : "btn-ghost"}" style="border-radius:999px;white-space:nowrap;flex-shrink:0;font-size:10.5px;padding:3px 9px;${!active ? "background:rgba(15,23,42,0.58);border-color:rgba(255,255,255,0.14);" : ""}" onclick="setAkisFilter('${f.id}')">${label}</button>`;
            }).join("")}
            ${activeFilter === "haberler" ? `<button class="btn btn-xs ${last6hOnly ? "btn-rose" : "btn-ghost"}" style="border-radius:999px;white-space:nowrap;flex-shrink:0;font-size:10.5px;padding:3px 9px;font-weight:800;${!last6hOnly ? "background:rgba(225,29,72,0.2);border-color:rgba(251,113,133,0.45);color:#ffe4e6;" : ""}" onclick="toggleAkisLast6h()">🔴 Son 6s</button>` : ""}
            ${(a.pinnedTopics || []).map(pt => {
              const isAct = activeCustomTopic.toLowerCase() === pt.toLowerCase();
              return `<button class="btn btn-xs ${isAct ? "btn-amber" : "btn-ghost"}" style="border-radius:999px;white-space:nowrap;flex-shrink:0;font-size:10.5px;padding:3px 9px;${!isAct ? "background:rgba(245,158,11,0.16);border-color:rgba(251,191,36,0.38);color:#fef3c7;" : ""}" onclick="selectPinnedAkisTopic('${escapeHtml(pt).replace(/'/g, "\\'")}')">📌 ${escapeHtml(pt)}</button>`;
            }).join("")}
          </div>
        ` : ""}
      </div>

      ${inSavedView ? `
        <!-- CEP KÜTÜPHANESİ + HAFTALIK KARNE + İLGİ PROFİLİ -->
        <div style="height:100%;overflow-y:auto;padding:calc(66px + env(safe-area-inset-top, 0px)) 14px calc(24px + env(safe-area-inset-bottom, 0px));">
          <!-- Haftalık Merak Karnesi (3.4) -->
          <div class="card" style="margin-bottom:10px;background:linear-gradient(135deg,rgba(16,185,129,0.14),rgba(56,189,248,0.08));border-color:rgba(52,211,153,0.34);padding:11px 12px;">
            <div class="row" style="margin-bottom:4px;">
              <span style="font-weight:800;font-size:13px;">📊 Haftalık Merak Karnesi</span>
              <span class="badge" style="font-size:10px;">${ws.weekKey || ""}</span>
            </div>
            <div style="font-size:12.2px;color:#e2e8f0;line-height:1.45;">
              Bu hafta <b>${ws.readCount || 0}</b> kart okudun${wkTopCat ? ` • En çok: <b>${(CAT_META[wkTopCat[0]] || { label: wkTopCat[0] }).label}</b> (%${wkTopPct})` : " • Okumaya başladıkça dağılımın burada oluşacak."}
            </div>
          </div>

          <div class="card" style="margin-bottom:10px;background:rgba(56,189,248,0.08);border-color:rgba(56,189,248,0.28);padding:10px 12px;">
            <div class="row" style="margin-bottom:5px;">
              <span style="font-weight:700;font-size:12.5px;">🪟 Kart Paneli Saydamlığı</span>
              <span id="akisInlineOpacityVal" class="badge" style="font-size:10.5px;">%${panelOp} • ${panelOp <= 5 ? "Tam Şeffaf" : (panelOp <= 32 ? "Hafif Cam" : (panelOp <= 58 ? "Orta Cam" : "Koyu Cam"))}</span>
            </div>
            <input id="akisInlineOpacity" type="range" min="0" max="85" step="1" value="${panelOp}" style="width:100%;margin:2px 0 6px;accent-color:#38bdf8;" oninput="setAkisPanelOpacity(this.value)" />
            <div style="display:flex;gap:5px;">
              <button class="btn btn-xs btn-ghost" style="flex:1;font-size:10.5px;" onclick="setAkisPanelOpacity(0)">%0 Tam Şeffaf</button>
              <button class="btn btn-xs btn-ghost" style="flex:1;font-size:10.5px;" onclick="setAkisPanelOpacity(25)">%25 Hafif</button>
              <button class="btn btn-xs btn-ghost" style="flex:1;font-size:10.5px;" onclick="setAkisPanelOpacity(55)">%55 Koyu</button>
            </div>
          </div>

          <div class="card" style="margin-bottom:12px;background:rgba(124,58,237,0.1);border-color:rgba(167,139,250,0.3);">
            <div class="row" style="margin-bottom:6px;">
              <div style="font-weight:700;font-size:13px;">🧠 ${escapeHtml(profileDisplayName())} İlgi Profili</div>
              <button class="btn btn-xs btn-ghost" onclick="resetAkisTasteProfile()">🔄 Sıfırla</button>
            </div>
            <div class="muted" style="font-size:11px;margin-bottom:8px;">Okuma süren, kaydettiklerin ve beğenilerine göre otomatik güncellenir (${a.interactions || 0} sinyal).</div>
            <div style="display:flex;flex-direction:column;gap:5px;">
              ${topWeights.map(([cat, val]) => {
                const meta = CAT_META[cat] || { label: cat };
                const pct = Math.max(12, Math.min(100, Math.round((val / maxW) * 100)));
                return `
                  <div style="display:flex;align-items:center;gap:8px;font-size:11.5px;">
                    <span style="width:105px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${meta.label}</span>
                    <div style="flex:1;height:6px;border-radius:999px;background:rgba(255,255,255,0.08);overflow:hidden;">
                      <div style="width:${pct}%;height:100%;border-radius:999px;background:linear-gradient(90deg,#8b5cf6,#10b981);"></div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div style="font-weight:800;font-size:14px;margin-bottom:8px;">🔖 Cep Kütüphanem (${a.saved.length})</div>
          ${a.saved.length ? a.saved.map(c => {
            const meta = CAT_META[c.category] || CAT_META.ilginc;
            return `
              <div class="card" style="padding:10px;display:flex;gap:10px;align-items:flex-start;">
                ${c.image ? `<img src="${escapeHtml(c.image)}" alt="" referrerpolicy="no-referrer" style="width:58px;height:68px;border-radius:10px;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'" />` : ""}
                <div style="flex:1;min-width:0;">
                  <div style="font-size:10.5px;font-weight:700;color:#c4b5fd;">${meta.label}</div>
                  <div style="font-weight:700;font-size:13px;margin:2px 0 4px;">${escapeHtml(c.title)}</div>
                  <div style="display:flex;gap:8px;">
                    <button class="btn btn-xs btn-ghost" onclick="openAkisDetail('${c.id}')">✨ Detay</button>
                    <button class="btn btn-xs btn-ghost" onclick="openAkisShareSheet('${c.id}')">📤 Paylaş</button>
                    <button class="btn btn-xs btn-ghost" style="color:#fda4af;" onclick="toggleAkisSaveCard('${c.id}')">Kaldır</button>
                  </div>
                </div>
              </div>
            `;
          }).join("") : `<div class="muted" style="text-align:center;padding:24px 10px;">Henüz kayıtlı kart yok. Akışta 🔖 butonuna basarak beğendiklerini burada biriktirebilirsin.</div>`}
        </div>
      ` : `
        <!-- REELS DİKEY KAYDIRMA AKIŞI -->
        <div id="akisReelsFeed" style="height:100%;overflow-y:auto;scroll-snap-type:y mandatory;scroll-behavior:smooth;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scrollbar-width:none;">
          ${cards.length === 0 ? `
            <article style="height:100%;scroll-snap-align:start;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px;text-align:center;">
              <div style="font-size:36px;margin-bottom:10px;">${last6hOnly ? "⏱️" : "⚡"}</div>
              <div style="font-size:17px;font-weight:800;margin-bottom:6px;">${last6hOnly ? "Son 6 saatte yeni haber yok" : "Bu filtrede kart bulunamadı"}</div>
              <div class="muted" style="font-size:12.5px;max-width:270px;margin-bottom:14px;">${last6hOnly ? "Son 6s filtresini kapatıp tüm güncel haberlere bakabilir veya akışı yenileyebilirsin." : "Farklı bir kategori seçebilir ya da bu konuda anında 5 yeni kart üretebilirsin."}</div>
              <div style="display:flex;gap:8px;">
                ${last6hOnly ? `<button class="btn btn-sm btn-purple" onclick="toggleAkisLast6h()">Tüm Haberleri Göster</button>` : `<button class="btn btn-sm btn-purple" onclick="generateMoreAkisCards()">✨ +5 Kart Üret</button>`}
                <button class="btn btn-sm btn-ghost" onclick="loadAkisFeed(true)">🔄 Yenile</button>
              </div>
            </article>
          ` : cards.map((c, idx) => {
            if (c.isQuiz) {
              const ans = quizAnsweredMap[c.id];
              return `
                <article data-akis-card-id="${c.id}" data-akis-index="${idx}" data-akis-quiz="${c.id}" style="position:relative;height:100%;scroll-snap-align:start;scroll-snap-stop:always;display:flex;flex-direction:column;justify-content:center;padding:86px 18px 34px;background:radial-gradient(circle at 50% 25%,rgba(124,58,237,0.34),#090d1e 72%);">
                  <div style="padding:18px 16px;border-radius:20px;background:rgba(15,23,42,0.82);border:1px solid rgba(167,139,250,0.4);box-shadow:0 16px 40px rgba(0,0,0,0.45);">
                    <div style="font-size:11px;font-weight:800;color:#c4b5fd;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:8px;">🎯 Mini Hafıza Testi</div>
                    <div style="font-size:15px;font-weight:700;line-height:1.45;color:#fff;margin-bottom:14px;">“${escapeHtml(c.prompt)}”<div style="font-size:12.5px;font-weight:600;color:#93c5fd;margin-top:6px;">Bu bilgi hangisiyle ilgiliydi?</div></div>
                    <div style="display:flex;flex-direction:column;gap:8px;">
                      ${c.options.map((opt, oi) => {
                        let bg = "rgba(255,255,255,0.06)";
                        let bd = "rgba(255,255,255,0.18)";
                        if (ans) {
                          if (oi === c.correctIdx) { bg = "rgba(16,185,129,0.28)"; bd = "rgba(52,211,153,0.85)"; }
                          else if (oi === ans.chosenIdx) { bg = "rgba(244,63,94,0.25)"; bd = "rgba(251,113,133,0.85)"; }
                        }
                        return `<button type="button" data-quiz-opt="${oi}" ${ans ? "disabled" : ""} onclick="answerAkisQuiz('${c.id}',${oi},${c.correctIdx})" style="text-align:left;padding:11px 12px;border-radius:13px;background:${bg};border:1px solid ${bd};color:#fff;font-size:13px;font-weight:700;cursor:pointer;line-height:1.35;">${oi === 0 ? "A)" : "B)"} ${escapeHtml(opt)}</button>`;
                      }).join("")}
                    </div>
                    <div data-quiz-result style="display:${ans ? "block" : "none"};margin-top:11px;font-size:12.5px;font-weight:700;color:#6ee7b7;">${ans ? (ans.chosenIdx === c.correctIdx ? "🎉 Harika hafıza! Doğru bildin." : "💡 Yaklaştın! Doğru cevap yeşil ile işaretlendi.") : ""}</div>
                  </div>
                </article>
              `;
            }

            const meta = CAT_META[c.category] || CAT_META.ilginc;
            const isSaved = savedSet.has(c.id);
            const isLiked = likedSet.has(c.id);
            const srcCount = Number(c.sourceCount) || 1;
            const sharedMeta = c._sharedMeta || null;

            return `
              <article data-akis-card-id="${c.id}" data-akis-index="${idx}" onclick="handleAkisCardTap('${c.id}', event)" style="position:relative;height:100%;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden;background:${meta.grad};">
                ${c.image ? `<img class="akis-bg-img${nightOn ? " akis-night-img" : ""}" src="${escapeHtml(c.image)}" alt="${escapeHtml(c.title)}" referrerpolicy="no-referrer" loading="${idx < 3 ? "eager" : "lazy"}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" onerror="this.style.display='none';repairAkisCardImage('${c.id}')" />` : ""}
                <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,9,18,0.48) 0%,rgba(7,9,18,0.02) 24%,rgba(7,9,18,0.04) 56%,rgba(7,9,18,0.34) 84%,rgba(7,9,18,0.6) 100%);"></div>

                <!-- Sağ Dikey Reels Aksiyon Barı (Sade: Sadece 4 Buton) -->
                <div style="position:absolute;right:10px;bottom:calc(20px + env(safe-area-inset-bottom, 0px));z-index:15;display:flex;flex-direction:column;align-items:center;gap:9px;">
                  <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
                    <button type="button" data-akis-save="${c.id}" onclick="toggleAkisSaveCard('${c.id}')" style="width:40px;height:40px;border-radius:999px;background:${isSaved ? "rgba(245,158,11,0.28)" : "rgba(15,23,42,0.68)"};border:1px solid ${isSaved ? "rgba(251,191,36,0.7)" : "rgba(255,255,255,0.2)"};font-size:18px;cursor:pointer;color:#fff;">🔖</button>
                    <span style="font-size:10px;font-weight:700;color:#fff;">${isSaved ? "Kayıtlı" : "Kaydet"}</span>
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
                    <button type="button" onclick="openAkisDetail('${c.id}')" style="width:40px;height:40px;border-radius:999px;background:rgba(15,23,42,0.68);border:1px solid rgba(255,255,255,0.2);font-size:18px;cursor:pointer;color:#fff;">✨</button>
                    <span style="font-size:10px;font-weight:700;color:#fff;">Detay</span>
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
                    <button type="button" onclick="openAkisShareSheet('${c.id}')" style="width:40px;height:40px;border-radius:999px;background:rgba(15,23,42,0.68);border:1px solid rgba(255,255,255,0.2);font-size:18px;cursor:pointer;color:#fff;">📤</button>
                    <span style="font-size:10px;font-weight:700;color:#fff;">Paylaş</span>
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
                    <button type="button" onclick="dislikeAkisCard('${c.id}')" title="İlgimi çekmedi, benzerlerini azalt" style="width:40px;height:40px;border-radius:999px;background:rgba(15,23,42,0.68);border:1px solid rgba(255,255,255,0.2);font-size:16px;cursor:pointer;color:#fff;">👎</button>
                    <span style="font-size:10px;font-weight:700;color:#fff;">Azalt</span>
                  </div>
                </div>

                <!-- Alt Dinamik Saydam Cam Panel -->
                <div class="akis-glass-panel" style="position:absolute;left:10px;right:58px;bottom:calc(16px + env(safe-area-inset-bottom, 0px));z-index:15;max-height:50%;overflow-y:auto;padding:10px 11px 9px;border-radius:16px;background:rgba(8,12,24,${panelAlpha});backdrop-filter:${panelBlur ? `blur(${panelBlur}px)` : "none"};-webkit-backdrop-filter:${panelBlur ? `blur(${panelBlur}px)` : "none"};border:1px solid rgba(255,255,255,${panelBorder});box-shadow:${panelOp <= 5 ? "none" : "0 8px 24px rgba(0,0,0,0.3)"};scrollbar-width:none;">
                  ${sharedMeta ? `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 8px;border-radius:10px;background:rgba(236,72,153,0.24);border:1px solid rgba(244,114,182,0.5);margin-bottom:6px;font-size:11px;color:#fce7f3;">
                      <span>💌 <b>${escapeHtml(sharedMeta.fromName)} önerdi</b>${sharedMeta.note ? `: “${escapeHtml(sharedMeta.note)}”` : ""}</span>
                      <button type="button" data-akis-no-dbl="1" onclick="event.stopPropagation();dismissSharedAkisCard('${sharedMeta.shareId}')" style="background:rgba(255,255,255,0.14);border:none;border-radius:999px;color:#fff;font-size:10px;padding:2px 6px;cursor:pointer;">✓</button>
                    </div>
                  ` : ""}
                  <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-bottom:5px;">
                    <span style="padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:800;background:${meta.bg};color:#fff;">${meta.label}</span>
                    ${c.timeLabel ? `<span style="padding:2px 8px;border-radius:999px;font-size:10px;font-weight:600;background:rgba(15,23,42,0.46);border:1px solid rgba(255,255,255,0.18);color:#f1f5f9;">${escapeHtml(c.timeLabel)}</span>` : ""}
                    <button type="button" data-akis-liked-badge="${c.id}" onclick="event.stopPropagation();toggleAkisLikeCard('${c.id}', false)" title="Beğeniyi kaldır" style="display:${isLiked ? "inline-flex" : "none"};align-items:center;gap:3px;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;background:rgba(244,63,94,0.28);border:1px solid rgba(251,113,133,0.65);color:#ffe4e6;cursor:pointer;">❤️ Beğenildi</button>
                  </div>
                  <div style="font-size:16px;font-weight:800;line-height:1.22;color:${nightOn ? "#f5ead6" : "#fff"};text-shadow:0 1px 6px rgba(0,0,0,0.85);margin-bottom:7px;">${escapeHtml(c.title)}</div>
                  <div style="display:flex;flex-direction:column;gap:4px;margin-bottom:6px;">
                    ${getCardHighlights(c).map(hl => `
                      <div style="display:flex;align-items:flex-start;gap:6px;font-size:12.2px;line-height:1.36;color:${nightOn ? "#efe5d4" : "#f8fafc"};text-shadow:0 1px 4px rgba(0,0,0,0.85);">
                        <span style="color:#38bdf8;font-weight:900;line-height:1.3;flex-shrink:0;">•</span>
                        <span>${decorateWithGlossary(hl, c.glossary)}</span>
                      </div>
                    `).join("")}
                  </div>
                  ${c.why ? `
                    <div style="padding:5px 8px;border-radius:10px;background:rgba(245,158,11,0.2);border:1px solid rgba(251,191,36,0.4);font-size:11.2px;color:#fef3c7;line-height:1.34;margin-bottom:6px;text-shadow:0 1px 3px rgba(0,0,0,0.65);">
                      <b style="color:#fcd34d;">Neden Önemli?</b> ${escapeHtml(c.why)}
                    </div>
                  ` : ""}
                  <div style="font-size:10.5px;color:#e2e8f0;display:flex;gap:6px;align-items:center;flex-wrap:wrap;text-shadow:0 1px 3px rgba(0,0,0,0.8);">
                    <span>📌 ${escapeHtml(c.source || "ArslanLife Keşif")}${srcCount >= 2 ? ` • ✓ ${srcCount} kaynak` : ""}</span>
                    <span>•</span>
                    <span>Çift tık ❤️</span>
                    <span>•</span>
                    <span data-akis-no-dbl="1" style="color:#93c5fd;font-weight:700;cursor:pointer;" onclick="event.stopPropagation();openAkisDetail('${c.id}')">Tam özet ✨</span>
                  </div>
                </div>
              </article>
            `;
          }).join("")}

          <!-- Akış Sonu: Canlı 5 Kart Üret -->
          <article style="height:100%;scroll-snap-align:start;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;background:radial-gradient(circle at 50% 30%,rgba(124,58,237,0.28),#070912 75%);">
            <div style="font-size:38px;margin-bottom:10px;">⚡</div>
            <div style="font-size:18px;font-weight:800;margin-bottom:6px;">Günün paketini bitirdin!</div>
            <div class="muted" style="font-size:12.5px;max-width:280px;margin-bottom:16px;">${escapeHtml(profileDisplayName())} ilgi profiline göre anında 5 yeni kart üretebilir veya haber akışını yenileyebilirsin.</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
              <button class="btn btn-sm btn-purple" onclick="generateMoreAkisCards()" ${aiGenBusy ? "disabled" : ""}>${aiGenBusy ? "⏳ Hazırlanıyor..." : "✨ 5 Yeni Kart Üret"}</button>
              <button class="btn btn-sm btn-ghost" onclick="loadAkisFeed(true)">🔄 Haberleri Yenile</button>
            </div>
          </article>
        </div>
      `}

      <!-- AYRI KATMANLAR (SCROLL SIFIRLAMAZ) -->
      <div id="akisModeOverlay"></div>
      <div id="akisDetailOverlay"></div>
      <div id="akisTopicOverlay"></div>
      <div id="akisAuxOverlay"></div>
    </div>
  `;

  renderAkisModeOverlay();
  renderAkisDetailOverlay();
  renderAkisTopicOverlay();
  renderAkisAuxOverlays();

  if (!inSavedView) {
    const resumeId = currentVisibleCardId || a.lastCardId || "";
    const feedEl = document.getElementById("akisReelsFeed");
    if (resumeId && feedEl) {
      const targetIdx = cards.findIndex(c => c.id === resumeId);
      if (targetIdx > 0) {
        const prevBehavior = feedEl.style.scrollBehavior;
        feedEl.style.scrollBehavior = "auto";
        feedEl.scrollTop = targetIdx * feedEl.clientHeight;
        const idxPill = document.getElementById("akisIndexPill");
        if (idxPill) idxPill.textContent = `${targetIdx + 1} / ${cards.length}`;
        requestAnimationFrame(() => {
          feedEl.scrollTop = targetIdx * feedEl.clientHeight;
          feedEl.style.scrollBehavior = prevBehavior || "smooth";
        });
      }
    }
    attachAkisObservers();
  }
}
