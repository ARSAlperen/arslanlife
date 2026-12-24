import { copeAt } from "./cop.js?v=8.81.0";
import {
  state, saveLocal, profileDisplayName, partnerProfileId, escapeHtml, todayISO
} from "./state.js?v=8.81.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.81.0";
import { haberKonuMu } from "./suzgec.js?v=8.81.0";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=8.81.0";
import { showToast, odakKoruyarak, fetchWithTimeout, sadeYazi } from "./ui.js?v=8.81.0";
import { eseBildir } from "./jarvis-beyin.js?v=8.81.0";

let currentFilmTab = "listem"; // "listem" | "oner" | "zevk"
let filmRecMode = "joint"; // "joint" | "solo"
let filmRecMood = "Tümü";
let filmRecMaxMin = 0; // 0 = Tümü, 95, 120
let filmRecPlatform = "Tümü";
let filmHiddenGem = false;
let filmBlindMode = false;
let filmBlindRevealed = new Set();
let filmFiltersOpen = false;
let filmRecLoading = false;
let filmSearchOpen = false;
let filmSearchHtml = "";
let filmListFilter = "izleyecegim"; // Tümü | izleyecegim | izledim | favori | biraktim | platform
let filmPlatformFilter = "Tümü";
let filmListQuery = "";
let filmListSort = "recent"; // recent | myRate | tmdb | runtime
let filmBatchRefreshing = false;

// Haftanın trendleri
let trendingItems = [];
let trendingLoading = false;
// Önerilen listeler ortak süzgeçten geçer; kişinin kendi aramasına dokunulmaz.
const uygun = (x) => !haberKonuMu(`${x.title || x.name || ""}. ${x.original_title || x.original_name || ""}. ${x.overview || ""}`);
let trendingLoaded = false;

// Decision Wheel / Duel state
let tonightPool = [];
let tonightWinner = null;
let duelState = null; // { queue: [], left, right, round, winner }

// Couple Match celebration banner
let recentCoupleMatch = null;

// Taste / Couple Swipe Deck
let tasteDeck = [];
let tasteLoading = false;
let tasteFilter = "all"; // "all" | "movie" | "tv"
let tasteMode = "couple"; // "couple" | "taste"
let tasteUndoStack = [];
let tasteLoadedPages = { movie: 0, tv: 0 };

const OWNED_PLATFORM_OPTIONS = [
  "Netflix", "Disney+", "Amazon Prime Video", "Max", "BluTV", "MUBI", "Apple TV+", "GAIN", "Exxen", "TOD"
];

const FILM_QUICK_SCENARIOS = [
  { id: "cift", icon: "💑", label: "Çift Akşamı", mode: "joint", mood: "Tümü", maxMin: 130, gem: false, note: "İki kişilik keyifli, akıcı, izledikten sonra üzerine konuşulacak film" },
  { id: "kisa", icon: "⏱️", label: "90 dk Altı", mode: "joint", mood: "Tümü", maxMin: 95, gem: false, note: "95 dakikanın altında, temposu düşmeyen sıkı bir film" },
  { id: "terskose", icon: "🤯", label: "Ters Köşe", mode: "joint", mood: "Gerilim / Gizem", maxMin: 0, gem: true, note: "Finaliyle şaşırtan, zekice kurgulanmış ters köşe gerilim veya gizem" },
  { id: "komedi", icon: "😂", label: "Kafayı Boşalt", mode: "joint", mood: "Komedi / Keyifli", maxMin: 115, gem: false, note: "Yormayan, gerçekten güldüren veya iyi hissettiren keyifli film" },
  { id: "cevher", icon: "💎", label: "Gizli Cevher", mode: "joint", mood: "Tümü", maxMin: 0, gem: true, note: "Ana akım Top-50 dışından, sinema kalitesi yüksek az bilinen gizli cevher" },
  { id: "minidizi", icon: "🛋️", label: "Mini Dizi", mode: "joint", mood: "Tümü", maxMin: 0, gem: false, note: "Tek sezonda biten (4-8 bölüm), hafta sonu sürükleyici mini dizi" }
];

const CLICHE_BAN_LIST = [
  "Inception", "Interstellar", "The Dark Knight", "Parasite", "Fight Club", "Pulp Fiction",
  "The Shawshank Redemption", "The Godfather", "Forrest Gump", "The Matrix", "Shutter Island",
  "Se7en", "Breaking Bad", "Dark", "Stranger Things", "Game of Thrones", "La Casa de Papel",
  "Squid Game", "Black Mirror", "Prestige", "The Prestige", "Memento", "Joker", "Oppenheimer", "Dune"
];

const FALLBACK_TASTE_CATALOG = [
  { id: 27205, title: "Başlangıç (Inception)", year: "2010", media_type: "movie", vote: "8.4", runtime: 148, genres: ["Bilim Kurgu", "Aksiyon"], overview: "Rüyaların derinliklerinden sır çalan bir hırsızın zihin bükücü son görevi." },
  { id: 157336, title: "Yıldızlararası (Interstellar)", year: "2014", media_type: "movie", vote: "8.4", runtime: 169, genres: ["Bilim Kurgu", "Dram"], overview: "İnsanlığın geleceği için solucan deliğinden geçen bir grup kaşifin destansı yolculuğu." },
  { id: 496243, title: "Parazit (Parasite)", year: "2019", media_type: "movie", vote: "8.5", runtime: 132, genres: ["Gerilim", "Dram"], overview: "Yoksul bir ailenin zengin bir eve sızmasıyla başlayan zekice sınıf çatışması." },
  { id: 120467, title: "Büyük Budapeşte Oteli", year: "2014", media_type: "movie", vote: "8.1", runtime: 99, genres: ["Komedi", "Dram"], overview: "Efsanevi bir otel yöneticisi ile sadık yardımcısının renkli ve absürt macerası." },
  { id: 76341, title: "Mad Max: Fury Road", year: "2015", media_type: "movie", vote: "7.6", runtime: 120, genres: ["Aksiyon", "Bilim Kurgu"], overview: "Çorak arazide özgürlük için amansız bir kovalamaca." },
  { id: 329865, title: "Geliş (Arrival)", year: "2016", media_type: "movie", vote: "7.6", runtime: 116, genres: ["Bilim Kurgu", "Dram"], overview: "Dünyaya inen gizemli uzaylıların dilini çözmeye çalışan bir dilbilimcinin hikayesi." },
  { id: 546554, title: "Bıçaklar Çekildi (Knives Out)", year: "2019", media_type: "movie", vote: "7.8", runtime: 130, genres: ["Gizem", "Komedi"], overview: "Ünlü polisiye yazarının gizemli ölümü ve eksantrik dedektifin soruşturması." },
  { id: 95396, title: "Severance", year: "2022", media_type: "tv", vote: "8.4", runtime: 50, genres: ["Bilim Kurgu", "Gerilim"], overview: "İş ve özel hayat hafızaları cerrahi olarak ayrılan çalışanların ürpertici sırrı." },
  { id: 70523, title: "Dark", year: "2017", media_type: "tv", vote: "8.4", runtime: 55, genres: ["Bilim Kurgu", "Gizem"], overview: "Küçük bir Alman kasabasında kaybolan çocuklar ve nesiller arası zaman döngüsü." },
  { id: 136315, title: "The Bear", year: "2022", media_type: "tv", vote: "8.3", runtime: 35, genres: ["Dram", "Komedi"], overview: "Genç bir şefin aile sandviç dükkanını dönüştürme mücadelesi." }
];

// ================= STATE HELPERS =================
function ensureFilmPrefs() {
  if (!state.filmPrefs || typeof state.filmPrefs !== "object") {
    state.filmPrefs = { ownedPlatforms: [], lastRecs: [], lastRecTitle: "", recHistory: [], disliked: [] };
  }
  if (!Array.isArray(state.filmPrefs.ownedPlatforms)) state.filmPrefs.ownedPlatforms = [];
  if (!Array.isArray(state.filmPrefs.lastRecs)) state.filmPrefs.lastRecs = [];
  if (!Array.isArray(state.filmPrefs.recHistory)) state.filmPrefs.recHistory = [];
  if (!Array.isArray(state.filmPrefs.disliked)) state.filmPrefs.disliked = [];
  if (!Array.isArray(state.shared.filmShares)) state.shared.filmShares = [];
  return state.filmPrefs;
}

function normTitle(t) {
  return String(t || "").toLowerCase().replace(/[^a-z0-9çğıöşü]/gi, "");
}

function isOwnedPlatform(providerName) {
  const owned = ensureFilmPrefs().ownedPlatforms;
  if (!owned.length || !providerName) return false;
  const pn = providerName.toLowerCase();
  return owned.some(o => {
    const on = o.toLowerCase();
    if (on === "max" && (pn.includes("max") || pn.includes("blutv"))) return true;
    if (on === "amazon prime video" && pn.includes("prime")) return true;
    return pn.includes(on) || on.includes(pn);
  });
}

function daysUntilISO(iso) {
  if (!iso) return null;
  const target = new Date(iso + "T00:00:00");
  if (isNaN(target.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((target - now) / 86400000);
}

// ================= NAVIGATION & FILTERS =================
export function getCurrentFilmTab() { return currentFilmTab; }

export function setFilmTab(tab) {
  const mapped = tab === "ara" ? "listem" : tab;
  currentFilmTab = ["listem", "oner", "zevk"].includes(mapped) ? mapped : "listem";
  ["listem", "oner", "zevk"].forEach(t => {
    const el = document.getElementById("filmTab-" + t);
    if (el) el.classList.toggle("active", t === currentFilmTab);
  });
  renderFilm();
  if (currentFilmTab === "zevk" && getFilteredTasteDeck().length < 4) {
    loadTasteDeck();
  }
  if (currentFilmTab === "oner" && !trendingLoaded && state.config.tmdbKey) {
    loadTrending();
  }
}

export function setFilmRecMode(mode) {
  filmRecMode = mode === "solo" ? "solo" : "joint";
  renderFilm();
}
export function setFilmRecMood(mood) { filmRecMood = mood; renderFilm(); }
export function setFilmRecMaxMin(val) { filmRecMaxMin = Number(val) || 0; renderFilm(); }
export function setFilmRecPlatform(p) { filmRecPlatform = p || "Tümü"; renderFilm(); }
export function toggleFilmHiddenGem() { filmHiddenGem = !filmHiddenGem; renderFilm(); }
export function toggleFilmFilters() { filmFiltersOpen = !filmFiltersOpen; renderFilm(); }
export function toggleFilmBlindMode() {
  filmBlindMode = !filmBlindMode;
  filmBlindRevealed = new Set();
  if (filmBlindMode) showToast("🙈 Kör Seçim açıldı! Sadece ipucu + süre + skor görünür.", { type: "info", duration: 2800 });
  renderFilm();
}
export function revealFilmBlindCard(key) {
  if (key === "__ALL__") {
    ensureFilmPrefs().lastRecs.forEach((r, i) => filmBlindRevealed.add(String(r.id || i)));
  } else {
    filmBlindRevealed.add(String(key));
  }
  renderFilm();
}

export function setFilmListFilter(f) { filmListFilter = f; filmGoster = 30; renderFilm(); }
export function setFilmPlatformFilter(p) { filmPlatformFilter = p; renderFilm(); }
export function setFilmListQuery(q) { filmListQuery = String(q || ""); odakKoruyarak(renderFilm); }
export function setFilmListSort(s) { filmListSort = s || "recent"; renderFilm(); }

export function toggleOwnedPlatform(name) {
  const prefs = ensureFilmPrefs();
  if (prefs.ownedPlatforms.includes(name)) {
    prefs.ownedPlatforms = prefs.ownedPlatforms.filter(x => x !== name);
  } else {
    prefs.ownedPlatforms.push(name);
  }
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
}

// ================= TMDB + OMDB ENRICHMENT =================
function formatCompactVotes(raw) {
  const n = parseInt(String(raw || "").replace(/[^0-9]/g, ""), 10);
  if (!n || n < 100) return "";
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1000) return `${Math.round(n / 1000)}K`;
  return String(n);
}

function parseAwardBadge(awardsStr) {
  const s = String(awardsStr || "").trim();
  if (!s || s === "N/A") return "";
  let m = s.match(/Won\s+(\d+)\s+Oscars?/i);
  if (m) return `🏆 ${m[1]} Oscar`;
  m = s.match(/Nominated\s+for\s+(\d+)\s+Oscars?/i);
  if (m) return `🏆 ${m[1]} Oscar Adayı`;
  m = s.match(/Won\s+(\d+)\s+(?:Primetime\s+)?Emmys?/i);
  if (m) return `🏆 ${m[1]} Emmy`;
  m = s.match(/Nominated\s+for\s+(\d+)\s+(?:Primetime\s+)?Emmys?/i);
  if (m) return `🏆 ${m[1]} Emmy Adayı`;
  m = s.match(/Won\s+(\d+)\s+Golden\s+Globes?/i);
  if (m) return `🏆 ${m[1]} Altın Küre`;
  m = s.match(/(\d+)\s+wins?/i);
  if (m && parseInt(m[1], 10) >= 10) return `🏆 ${m[1]} Ödül`;
  return "";
}

async function fetchOMDbScores(imdbId) {
  const key = (state.config.omdbKey || "").trim();
  if (!key || !imdbId) return null;
  try {
    const r = await fetchWithTimeout(`https://www.omdbapi.com/?i=${encodeURIComponent(imdbId)}&apikey=${encodeURIComponent(key)}`, {}, 6000);
    const d = await r.json();
    if (!d || d.Response === "False") return null;
    const imdbRating = d.imdbRating && d.imdbRating !== "N/A" ? d.imdbRating : "";
    const imdbVotes = formatCompactVotes(d.imdbVotes);
    const rtObj = (d.Ratings || []).find(x => x.Source === "Rotten Tomatoes");
    const rtScore = rtObj && rtObj.Value ? rtObj.Value : "";
    const metascore = d.Metascore && d.Metascore !== "N/A" && /^\d+$/.test(String(d.Metascore).trim()) ? String(d.Metascore).trim() : "";
    const awardBadge = parseAwardBadge(d.Awards);
    return { imdbRating, imdbVotes, rtScore, metascore, awardBadge };
  } catch {
    return null;
  }
}

async function fetchFullTMDBDetails(mediaType, tmdbId) {
  if (!state.config.tmdbKey || !tmdbId || tmdbId > 1e11) return null;
  const mt = mediaType === "tv" ? "tv" : "movie";
  const key = encodeURIComponent(state.config.tmdbKey);
  try {
    const r = await fetchWithTimeout(
      `https://api.themoviedb.org/3/${mt}/${tmdbId}?api_key=${key}&language=tr-TR&append_to_response=watch/providers,external_ids,videos,credits`,
      {}, 7500
    );
    const d = await r.json();
    if (!d || d.status_code) return null;

    // Providers (TR)
    const tr = d["watch/providers"]?.results?.TR;
    let providers = [];
    if (tr) {
      const flat = (tr.flatrate || []).map(p => ({ name: p.provider_name, logo: p.logo_path ? `https://image.tmdb.org/t/p/w45${p.logo_path}` : "", type: "abonelik" }));
      const rent = (tr.rent || []).map(p => ({ name: p.provider_name, logo: p.logo_path ? `https://image.tmdb.org/t/p/w45${p.logo_path}` : "", type: "kiralik" }));
      const seen = new Set();
      providers = [...flat, ...rent].filter(p => { if (seen.has(p.name)) return false; seen.add(p.name); return true; }).slice(0, 5);
    }

    // Runtime & Genres
    const runtime = mt === "movie"
      ? (Number(d.runtime) || 0)
      : (Array.isArray(d.episode_run_time) && d.episode_run_time[0] ? Number(d.episode_run_time[0]) : (d.last_episode_to_air?.runtime || 0));
    const genres = (d.genres || []).map(g => g.name).slice(0, 3);

    // IMDb ID & Trailer
    const imdbId = d.external_ids?.imdb_id || d.imdb_id || "";
    const videos = d.videos?.results || [];
    const ytTrailer = videos.find(v => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")) || videos.find(v => v.site === "YouTube");
    const trailerKey = ytTrailer ? ytTrailer.key : "";

    // Director / Creator & Top Cast
    let director = null;
    if (mt === "movie") {
      const dir = (d.credits?.crew || []).find(c => c.job === "Director");
      if (dir) director = { id: dir.id, name: dir.name };
    } else if (Array.isArray(d.created_by) && d.created_by[0]) {
      director = { id: d.created_by[0].id, name: d.created_by[0].name };
    }
    const cast = (d.credits?.cast || []).slice(0, 3).map(c => ({ id: c.id, name: c.name }));

    // TV seasons & next episode
    let tvMeta = null;
    if (mt === "tv") {
      const seasons = (d.seasons || []).filter(s => s.season_number > 0).map(s => ({ number: s.season_number, episodes: s.episode_count || 1 }));
      tvMeta = {
        totalSeasons: d.number_of_seasons || seasons.length || 1,
        totalEpisodes: d.number_of_episodes || seasons.reduce((a, b) => a + b.episodes, 0) || 1,
        seasons,
        nextEpisodeDate: d.next_episode_to_air?.air_date || "",
        nextEpisodeCode: d.next_episode_to_air ? `S${d.next_episode_to_air.season_number}B${d.next_episode_to_air.episode_number}` : ""
      };
    }

    // Optional live OMDb IMDb + RT + Metascore + Awards
    let imdbScore = "";
    let imdbVotes = "";
    let rtScore = "";
    let metascore = "";
    let awardBadge = "";
    if (imdbId && (state.config.omdbKey || "").trim()) {
      const omdb = await fetchOMDbScores(imdbId);
      if (omdb) {
        imdbScore = omdb.imdbRating || "";
        imdbVotes = omdb.imdbVotes || "";
        rtScore = omdb.rtScore || "";
        metascore = omdb.metascore || "";
        awardBadge = omdb.awardBadge || "";
      }
    }

    return {
      providers, runtime, genres, imdbId, imdbScore, imdbVotes, rtScore, metascore, awardBadge, trailerKey, director, cast, tvMeta,
      overview: d.overview || "",
      vote: d.vote_average ? d.vote_average.toFixed(1) : ""
    };
  } catch {
    return null;
  }
}

// ================= SCORE BADGES & TRAILER HELPERS =================
function renderScoreBadgesHtml(item) {
  const imdbId = item.imdbId || "";
  const imdbScore = item.imdbScore || item.imdbEst || "";
  const imdbVotes = item.imdbVotes || "";
  const rtScore = item.rtScore || item.rtEst || "";
  const mc = item.metascore ? parseInt(item.metascore, 10) : 0;
  const awardBadge = item.awardBadge || "";
  const title = item.title || "";
  const year = item.year || "";
  const imdbHref = imdbId
    ? `https://www.imdb.com/title/${encodeURIComponent(imdbId)}/`
    : `https://www.imdb.com/find/?q=${encodeURIComponent(title + (year ? " " + year : ""))}`;
  const rtHref = `https://www.rottentomatoes.com/search?search=${encodeURIComponent(title)}`;

  const votesHtml = imdbVotes ? `<span class="score-votes">(${escapeHtml(imdbVotes)})</span>` : "";
  const imdbBadge = `<a class="score-pill score-imdb" href="${imdbHref}" target="_blank" rel="noopener" onclick="event.stopPropagation();" title="IMDb'de aç"><span class="score-logo-imdb">IMDb</span><span>${imdbScore ? escapeHtml(imdbScore) : "→"}</span>${votesHtml}</a>`;
  const rtBadge = `<a class="score-pill score-rt" href="${rtHref}" target="_blank" rel="noopener" onclick="event.stopPropagation();" title="Rotten Tomatoes'ta aç"><span>🍅</span><span>${rtScore ? escapeHtml(rtScore) : "RT"}</span></a>`;
  const mcClass = mc >= 61 ? "mc-high" : (mc >= 40 ? "mc-mid" : "mc-low");
  const mcBadge = mc > 0
    ? `<span class="score-pill score-mc ${mcClass}" title="Metacritic Metascore"><span class="score-logo-mc">MC</span><span>${mc}</span></span>`
    : "";
  const tmdbBadge = item.vote && item.vote !== "-"
    ? `<span class="score-pill score-tmdb">TMDB ${escapeHtml(item.vote)}</span>`
    : "";
  const awardHtml = awardBadge
    ? `<span class="score-pill score-award">${escapeHtml(awardBadge)}</span>`
    : "";

  return `<div class="score-pill-row">${imdbBadge}${rtBadge}${mcBadge}${tmdbBadge}${awardHtml}</div>`;
}

function renderProvidersHtml(providers) {
  if (!providers || !providers.length) return "";
  return `<div class="provider-row">${providers.map(p => {
    const owned = isOwnedPlatform(p.name);
    return `
    <span class="provider-pill ${owned ? "owned" : ""}" title="${escapeHtml(p.name)} (${p.type === "abonelik" ? "Abonelik" : "Kiralık"})">
      ${p.logo ? `<img src="${escapeHtml(p.logo)}" alt="" />` : "📺"}
      <span>${escapeHtml(p.name)}${owned ? " ✓" : ""}</span>
    </span>`;
  }).join("")}</div>`;
}

export function openFilmTrailer(trailerKey, encodedTitle, year = "") {
  if (trailerKey) {
    window.open(`https://www.youtube.com/watch?v=${encodeURIComponent(trailerKey)}`, "_blank", "noopener");
    return;
  }
  const title = decodeURIComponent(encodedTitle || "");
  const q = encodeURIComponent(`${title} ${year} official trailer fragman`.trim());
  window.open(`https://www.youtube.com/results?search_query=${q}`, "_blank", "noopener");
}

// ================= BATCH REFRESH MISSING META (#7 & #28) =================
export async function refreshAllMissingFilmMeta() {
  if (filmBatchRefreshing) return;
  if (!state.config.tmdbKey) {
    showToast("Eksik bilgileri doldurmak için Ayarlar'dan TMDB anahtarı ekle.", { type: "error" });
    return;
  }
  const targets = state.films.filter(f => f.id < 1e11 && (!f.runtime || !f.genres?.length || !f.imdbId || (f.media_type === "tv" && !f.progress) || ((state.config.omdbKey || "").trim() && (!f.imdbScore || !f.imdbVotes))));
  if (!targets.length) {
    showToast("Tüm filmlerin bilgileri güncel!", { type: "success" });
    return;
  }
  filmBatchRefreshing = true;
  renderFilm();
  showToast(`🔄 ${targets.length} içeriğin detayları güncelleniyor...`, { type: "info", duration: 2600 });

  let updated = 0;
  for (let i = 0; i < targets.length; i += 4) {
    const chunk = targets.slice(i, i + 4);
    await Promise.all(chunk.map(async (f) => {
      const det = await fetchFullTMDBDetails(f.media_type || "movie", f.id);
      if (!det) return;
      if (det.providers?.length) f.providers = det.providers;
      if (det.runtime) f.runtime = det.runtime;
      if (det.genres?.length) f.genres = det.genres;
      if (det.imdbId) f.imdbId = det.imdbId;
      if (det.imdbScore) f.imdbScore = det.imdbScore;
      if (det.imdbVotes) f.imdbVotes = det.imdbVotes;
      if (det.rtScore) f.rtScore = det.rtScore;
      if (det.metascore) f.metascore = det.metascore;
      if (det.awardBadge) f.awardBadge = det.awardBadge;
      if (det.trailerKey) f.trailerKey = det.trailerKey;
      if (det.director) f.director = det.director;
      if (det.cast?.length) f.cast = det.cast;
      if (det.vote) f.vote = det.vote;
      if (det.tvMeta) {
        f.progress = {
          season: f.progress?.season || 1,
          episode: f.progress?.episode || 0,
          totalSeasons: det.tvMeta.totalSeasons,
          totalEpisodes: det.tvMeta.totalEpisodes,
          seasons: det.tvMeta.seasons,
          nextEpisodeDate: det.tvMeta.nextEpisodeDate,
          nextEpisodeCode: det.tvMeta.nextEpisodeCode
        };
      }
      f.metaUpdatedAt = Date.now();
      updated++;
    }));
  }
  filmBatchRefreshing = false;
  saveLocal();
  pushPersonalToCloud();
  showToast(`✅ ${updated} içerik güncellendi!`, { type: "success" });
  renderFilm();
}

// Takipteki dizilerin sıradaki bölüm tarihi günde bir kendiliğinden yenilenir.
export async function dizileriTazele() {
  const key = state.config.tmdbKey, simdi = Date.now();
  if (!key) return 0;
  const l = (state.films || []).filter(f => f.media_type === "tv" && ["izleyecegim", "izliyorum"].includes(f.status) && f.id < 1e11 && simdi - (f.bolumBakildi || 0) > 20 * 3600000)
    .sort((a, b) => (a.bolumBakildi || 0) - (b.bolumBakildi || 0)).slice(0, 12);
  let n = 0;
  for (const f of l) {
    try {
      const r = await fetchWithTimeout(`https://api.themoviedb.org/3/tv/${f.id}?api_key=${encodeURIComponent(key)}&language=tr-TR`, {}, 8000);
      if (!r.ok) continue;
      const v = await r.json(), s = v.next_episode_to_air, tarih = s?.air_date || "", kod = s ? `S${s.season_number}B${s.episode_number}` : "";
      f.bolumBakildi = simdi;
      if (f.progress?.nextEpisodeDate === tarih && f.progress?.nextEpisodeCode === kod) continue;
      const sezonlar = (v.seasons || []).filter(x => x.season_number > 0).map(x => ({ number: x.season_number, episodes: x.episode_count || 1 }));
      f.progress = { season: 1, episode: 0, ...(f.progress || {}), ...(sezonlar.length ? { seasons: sezonlar, totalSeasons: v.number_of_seasons || sezonlar.length, totalEpisodes: v.number_of_episodes || f.progress?.totalEpisodes || 1 } : {}), nextEpisodeDate: tarih, nextEpisodeCode: kod };
      n++;
    } catch {}
  }
  if (l.length) saveLocal();
  if (n) pushPersonalToCloud();
  return n;
}

export async function refreshFilmMeta(idx) {
  const f = state.films[idx];
  if (!f || !state.config.tmdbKey) {
    showToast("TMDB API anahtarını Ayarlar'dan ekle.", { type: "error" });
    return;
  }
  const det = await fetchFullTMDBDetails(f.media_type || "movie", f.id);
  if (det) {
    if (det.providers?.length) f.providers = det.providers;
    if (det.runtime) f.runtime = det.runtime;
    if (det.genres?.length) f.genres = det.genres;
    if (det.imdbId) f.imdbId = det.imdbId;
    if (det.imdbScore) f.imdbScore = det.imdbScore;
    if (det.imdbVotes) f.imdbVotes = det.imdbVotes;
    if (det.rtScore) f.rtScore = det.rtScore;
    if (det.metascore) f.metascore = det.metascore;
    if (det.awardBadge) f.awardBadge = det.awardBadge;
    if (det.trailerKey) f.trailerKey = det.trailerKey;
    if (det.director) f.director = det.director;
    if (det.cast?.length) f.cast = det.cast;
    if (det.tvMeta) {
      f.progress = {
        season: f.progress?.season || 1,
        episode: f.progress?.episode || 0,
        totalSeasons: det.tvMeta.totalSeasons,
        totalEpisodes: det.tvMeta.totalEpisodes,
        seasons: det.tvMeta.seasons,
        nextEpisodeDate: det.tvMeta.nextEpisodeDate,
        nextEpisodeCode: det.tvMeta.nextEpisodeCode
      };
    }
    f.metaUpdatedAt = Date.now();
    saveLocal();
    pushPersonalToCloud();
    renderFilm();
  }
}

// ================= TV PROGRESS & UPCOMING ALERTS (#9 & #28) =================
export function stepTvProgress(idx, deltaEp = 0, deltaSeason = 0) {
  const f = state.films[idx];
  if (!f) return;
  if (!f.progress) {
    f.progress = { season: 1, episode: 0, totalSeasons: 1, totalEpisodes: 10, seasons: [] };
  }
  const p = f.progress;
  const maxSeason = p.totalSeasons || 99;
  const getSeasonMaxEp = (sn) => {
    const found = (p.seasons || []).find(s => s.number === sn);
    return found ? found.episodes : 24;
  };
  if (deltaSeason !== 0) {
    p.season = Math.max(1, Math.min(maxSeason, (p.season || 1) + deltaSeason));
    p.episode = 1;
  } else if (deltaEp !== 0) {
    let ep = (p.episode || 0) + deltaEp;
    let sn = p.season || 1;
    const maxEp = getSeasonMaxEp(sn);
    if (ep > maxEp) {
      if (sn < maxSeason) { sn += 1; ep = 1; }
      else {
        ep = maxEp;
        if (f.status !== "izledim") {
          izlendi(f);
          showToast(`🎉 ${f.title} bitti! İzlendi olarak işaretlendi.`, { type: "success" });
        }
      }
    } else if (ep < 0) {
      if (sn > 1) { sn -= 1; ep = getSeasonMaxEp(sn); }
      else ep = 0;
    }
    p.season = sn;
    p.episode = ep;
  }
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
}

function calcWatchedEpisodes(p) {
  if (!p) return { watched: 0, total: 0, pct: 0 };
  const total = p.totalEpisodes || 0;
  let watched = 0;
  if (p.seasons && p.seasons.length) {
    for (const s of p.seasons) {
      if (s.number < p.season) watched += s.episodes;
      else if (s.number === p.season) watched += Math.min(p.episode || 0, s.episodes);
    }
  } else {
    watched = Math.max(0, ((p.season || 1) - 1) * 10 + (p.episode || 0));
  }
  const pct = total > 0 ? Math.min(100, Math.round((watched / total) * 100)) : 0;
  return { watched, total, pct };
}

export function getUpcomingTvAlerts() {
  const alerts = [];
  (state.films || []).forEach(f => {
    if (f.media_type !== "tv" || f.status === "biraktim") return;
    const nextDate = f.progress?.nextEpisodeDate;
    if (!nextDate) return;
    const diff = daysUntilISO(nextDate);
    if (diff !== null && diff >= 0 && diff <= 7) {
      const when = diff === 0 ? "Bugün" : (diff === 1 ? "Yarın" : `${diff} gün sonra`);
      alerts.push({
        kind: "film",
        git: ["film", "listem", `film-${f.id}`],
        icon: "📺",
        title: `${f.title} ${f.progress.nextEpisodeCode || "yeni bölüm"}`,
        badge: diff === 0 ? "Bugün" : (diff === 1 ? "Yarın" : `${diff} gün`),
        date: nextDate,
        text: `${f.title} ${f.progress.nextEpisodeCode || "yeni bölüm"} — ${when}`,
        urgent: diff <= 2,
        mod: "film"
      });
    }
  });
  return alerts;
}

// ================= INLINE SEARCH (MOVIES, TV & PEOPLE #4 & #16) =================
export function clearFilmSearch() {
  filmSearchOpen = filmAraAcik = false;
  filmSearchHtml = "";
  const inp = document.getElementById("filmQuery");
  if (inp) inp.value = "";
  renderFilm();
}

// JARVIS için: addaki ilk film ya da diziyi kayda hazır döndürür, bulamazsa null.
export async function filmAra(ad) {
  if (!state.config.tmdbKey) return null;
  try {
    const r = await fetchWithTimeout(`https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(state.config.tmdbKey)}&language=tr-TR&query=${encodeURIComponent(ad)}`);
    const it = ((await r.json()).results || []).find(x => x.media_type === "movie" || x.media_type === "tv");
    if (!it) return null;
    return aramaKaydi(it, await fetchFullTMDBDetails(it.media_type, it.id));
  } catch { return null; }
}

export async function searchTMDB() {
  const inp = document.getElementById("filmQuery");
  const q = inp ? inp.value.trim() : "";
  if (!q) return;
  filmSearchOpen = true;
  if (!state.config.tmdbKey) {
    filmSearchHtml = `<div class="card muted">TMDB API anahtarı girilmemiş. Ayarlar'dan ekle veya manuel kaydet.<div style="margin-top:8px;"><button class="btn btn-sm" onclick="addFilmManualEncoded('${encodeURIComponent(q)}')">"${escapeHtml(q)}" Manuel Ekle</button></div></div>`;
    renderFilm();
    return;
  }
  filmSearchHtml = `<div class="card muted">🔍 TMDB'de aranıyor...</div>`;
  renderFilm();
  try {
    const r = await fetchWithTimeout(`https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(state.config.tmdbKey)}&language=tr-TR&query=${encodeURIComponent(q)}`);
    const data = await r.json();
    const raw = (data.results || []).slice(0, 10);
    const people = raw.filter(x => x.media_type === "person").slice(0, 3);
    const items = raw.filter(x => x.media_type === "movie" || x.media_type === "tv").slice(0, 7);

    if (!items.length && !people.length) {
      filmSearchHtml = `<div class="card muted">Sonuç bulunamadı.<div style="margin-top:8px;"><button class="btn btn-sm" onclick="addFilmManualEncoded('${encodeURIComponent(q)}')">Manuel Ekle</button></div></div>`;
      renderFilm();
      return;
    }

    const enriched = await Promise.all(items.map(async (it) => {
      const det = await fetchFullTMDBDetails(it.media_type, it.id);
      return { it, det };
    }));

    const peopleHtml = people.length ? `
      <div class="card" style="padding:10px 12px;">
        <div class="muted" style="font-size:11px;margin-bottom:6px;">🎬 Yönetmen / Oyuncu</div>
        <div class="chip-row">
          ${people.map(p => `<div class="chip" onclick="searchTMDBPerson(${p.id}, '${encodeURIComponent(p.name)}')">👤 ${escapeHtml(p.name)}</div>`).join("")}
        </div>
      </div>` : "";

    filmSearchHtml = `
      <div class="row" style="margin-bottom:6px;">
        <span class="muted" style="font-size:12px;">🔍 "${escapeHtml(q)}" sonuçları</span>
        <button class="btn btn-xs btn-ghost" onclick="clearFilmSearch()">✕ Kapat</button>
      </div>
      ${peopleHtml}
      ${enriched.map(({ it, det }) => renderSearchResultCard(it, det)).join("")}
    `;
  } catch {
    filmSearchHtml = `<div class="card muted">TMDB bağlantı hatası. Anahtarını kontrol et.</div>`;
  }
  renderFilm();
}

export async function searchTMDBPerson(personId, encodedName) {
  if (!state.config.tmdbKey || !personId) return;
  filmDetayKapat();
  const name = decodeURIComponent(encodedName || "");
  currentFilmTab = "listem";
  ["listem", "oner", "zevk"].forEach(t => document.getElementById("filmTab-" + t)?.classList.toggle("active", t === "listem"));
  filmSearchOpen = true;
  filmSearchHtml = `<div class="card muted">🎬 ${escapeHtml(name)} filmografisi yükleniyor...</div>`;
  renderFilm();
  try {
    const r = await fetchWithTimeout(`https://api.themoviedb.org/3/person/${personId}/combined_credits?api_key=${encodeURIComponent(state.config.tmdbKey)}&language=tr-TR`);
    const data = await r.json();
    const seen = new Set();
    const all = [...(data.crew || []).filter(x => x.job === "Director"), ...(data.cast || [])]
      .filter(x => (x.media_type === "movie" || x.media_type === "tv") && x.vote_count > 40 && uygun(x))
      .filter(x => { if (seen.has(x.id)) return false; seen.add(x.id); return true; })
      .sort((a, b) => (b.vote_average || 0) * Math.log10((b.vote_count || 1) + 10) - (a.vote_average || 0) * Math.log10((a.vote_count || 1) + 10))
      .slice(0, 8);

    const enriched = await Promise.all(all.map(async (it) => ({ it, det: await fetchFullTMDBDetails(it.media_type, it.id) })));
    filmSearchHtml = `
      <div class="row" style="margin-bottom:6px;">
        <span style="font-weight:700;font-size:13px;">🎬 ${escapeHtml(name)} — Öne Çıkanlar</span>
        <button class="btn btn-xs btn-ghost" onclick="clearFilmSearch()">✕ Kapat</button>
      </div>
      ${enriched.map(({ it, det }) => renderSearchResultCard(it, det)).join("")}
    `;
  } catch {
    filmSearchHtml = `<div class="card muted">Filmografi alınamadı.</div>`;
  }
  renderFilm();
}

function aramaKaydi(it, det) {
  const title = it.title || it.name || "";
  const year = (it.release_date || it.first_air_date || "").slice(0, 4);
  const poster = it.poster_path ? `https://image.tmdb.org/t/p/w200${it.poster_path}` : "";
  return {
    id: it.id, title, year, media_type: it.media_type || "movie", poster,
    vote: det?.vote || (it.vote_average || 0).toFixed(1),
    overview: det?.overview || it.overview || "",
    providers: det?.providers || [],
    runtime: det?.runtime || 0,
    genres: det?.genres || [],
    imdbId: det?.imdbId || "",
    imdbScore: det?.imdbScore || "",
    imdbVotes: det?.imdbVotes || "",
    rtScore: det?.rtScore || "",
    metascore: det?.metascore || "",
    awardBadge: det?.awardBadge || "",
    trailerKey: det?.trailerKey || "",
    director: det?.director || null,
    cast: det?.cast || []
  };
}

function renderSearchResultCard(it, det) {
  const payloadObj = aramaKaydi(it, det), { title, year, poster } = payloadObj;
  const payload = encodeURIComponent(JSON.stringify(payloadObj));
  const metaBits = [
    year,
    it.media_type === "tv" ? "Dizi" : "Film",
    det?.runtime ? `⏱️ ${det.runtime} dk${it.media_type === "tv" ? "/blm" : ""}` : ""
  ].filter(Boolean).join(" • ");

  return `
    <div class="card">
      <div class="movie-card">
        ${poster ? `<img class="poster" src="${escapeHtml(poster)}" alt="" />` : `<div class="poster" style="display:flex;align-items:center;justify-content:center;">🎬</div>`}
        <div style="flex:1;min-width:0;">
          <div style="font-weight:700;font-size:14px;">${escapeHtml(title)}</div>
          <div class="muted" style="font-size:11.5px;margin:2px 0 4px;">${escapeHtml(metaBits)}</div>
          ${renderScoreBadgesHtml(payloadObj)}
          ${det?.genres?.length ? `<div class="muted" style="font-size:11px;margin-top:3px;">${escapeHtml(det.genres.join(" • "))}</div>` : ""}
          ${renderProvidersHtml(det?.providers)}
          <div class="row" style="margin-top:8px;justify-content:flex-start;gap:5px;flex-wrap:wrap;">
            <button class="btn btn-xs btn-cyan" onclick="saveFilm('${payload}','izleyecegim')">+ İzleyeceğim</button>
            <button class="btn btn-xs btn-green" onclick="saveFilm('${payload}','izledim')">✓ İzledim</button>
            <button class="btn btn-xs btn-ghost" onclick="openFilmTrailer('${escapeHtml(det?.trailerKey || "")}','${encodeURIComponent(title)}','${escapeHtml(year)}')">▶️ Fragman</button>
            <button class="btn btn-xs btn-purple" onclick="sendFilmToPartner('${payload}')">💌 Gönder</button>
          </div>
        </div>
      </div>
    </div>`;
}

// ================= CRUD: SAVE, RATE (0.5 STEP #14), FAVORITE (#15), DNF (#13) =================
export function addFilmManualEncoded(encodedTitle) {
  const title = decodeURIComponent(encodedTitle);
  const entry = { id: Date.now(), title, year: "", media_type: "movie", poster: "", vote: "-", status: "izleyecegim", myRate: 0, favorite: false, addedAt: Date.now() };
  state.films.unshift(entry);
  saveLocal();
  pushPersonalToCloud();
  showToast(`"${title}" eklendi.`, { type: "success" });
  clearFilmSearch();
}

// İzlendiği gün ayrı durur: o günün çizgi romanına filmden bir konuk gelir (js/kedi-oyun.js).
const izlendi = (f) => { f.status = "izledim"; f.izlendi = todayISO(); };
export async function saveFilm(encoded, status) {
  const item = JSON.parse(decodeURIComponent(encoded));
  const idx = state.films.findIndex(f => f.id === item.id || normTitle(f.title) === normTitle(item.title));
  let entry;
  const eski = state.films[idx];
  // İzlenmiş film "İzleyeceğim"e basınca izlenenlerden düşmesin; istenirse yeniden izleme listesine girer.
  if (eski?.status === "izledim" && status === "izleyecegim") {
    showToast(`"${eski.title}" izlediklerinde duruyor.`, { duration: 5000, undoLabel: "Yeniden izleyeceğim", onUndo: () => setFilmStatus(state.films.indexOf(eski), "izleyecegim") });
    return;
  }
  if (idx > -1) {
    state.films[idx] = { ...state.films[idx], ...item, status };
    entry = state.films[idx];
  } else {
    entry = { ...item, status, myRate: item.myRate || 0, favorite: !!item.favorite, addedAt: Date.now() };
    state.films.unshift(entry);
  }
  if (status === "izledim" && eski?.status !== "izledim") izlendi(entry);
  saveLocal();
  pushPersonalToCloud();
  showToast(`"${item.title}" ${status === "izledim" ? "İzlediklerim" : "İzleyeceklerim"} listesine eklendi.`, { type: "success" });

  // Background detail enrichment if missing
  if (state.config.tmdbKey && entry.id < 1e11 && (!entry.runtime || !entry.imdbId || (entry.media_type === "tv" && !entry.progress))) {
    const det = await fetchFullTMDBDetails(entry.media_type || "movie", entry.id);
    if (det) {
      if (det.providers?.length) entry.providers = det.providers;
      if (det.runtime) entry.runtime = det.runtime;
      if (det.genres?.length) entry.genres = det.genres;
      if (det.imdbId) entry.imdbId = det.imdbId;
      if (det.imdbScore) entry.imdbScore = det.imdbScore;
      if (det.imdbVotes) entry.imdbVotes = det.imdbVotes;
      if (det.rtScore) entry.rtScore = det.rtScore;
      if (det.metascore) entry.metascore = det.metascore;
      if (det.awardBadge) entry.awardBadge = det.awardBadge;
      if (det.trailerKey) entry.trailerKey = det.trailerKey;
      if (det.director) entry.director = det.director;
      if (det.cast?.length) entry.cast = det.cast;
      if (det.tvMeta) {
        entry.progress = {
          season: entry.progress?.season || 1,
          episode: entry.progress?.episode || 0,
          totalSeasons: det.tvMeta.totalSeasons,
          totalEpisodes: det.tvMeta.totalEpisodes,
          seasons: det.tvMeta.seasons,
          nextEpisodeDate: det.tvMeta.nextEpisodeDate,
          nextEpisodeCode: det.tvMeta.nextEpisodeCode
        };
      }
      saveLocal();
      pushPersonalToCloud();
    }
  }
  renderFilm();
}

export function updateFilmRate(idx, rate) {
  const f = state.films[idx];
  if (!f) return;
  const val = Math.max(0, Math.min(5, Math.round(Number(rate) * 2) / 2));
  f.myRate = val;
  if (val > 0 && f.status !== "izledim") izlendi(f);
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
}

export function toggleFilmFavorite(idx) {
  const f = state.films[idx];
  if (!f) return;
  f.favorite = !f.favorite;
  saveLocal();
  pushPersonalToCloud();
  showToast(f.favorite ? `❤️ "${f.title}" başucu favorilere eklendi!` : `"${f.title}" favorilerden çıkarıldı.`, { type: "info", duration: 2200 });
  renderFilm();
}

export function setFilmStatus(idx, status) {
  const f = state.films[idx];
  if (!f) return;
  if (status === "izledim") izlendi(f); else f.status = status === "biraktim" ? status : "izleyecegim";
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
}

export function toggleFilmStatus(idx) {
  const f = state.films[idx];
  if (!f) return;
  if (f.status === "izledim") f.status = "izleyecegim"; else izlendi(f);
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
}

export function removeFilm(idx) {
  const removed = state.films[idx];
  if (!removed) return;
  copeAt("films", state.films[idx]);
  state.films.splice(idx, 1);
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
  showToast(`"${removed.title}" silindi.`, {
    type: "info",
    undo: () => {
      state.films.splice(idx, 0, removed);
      saveLocal();
      pushPersonalToCloud();
      renderFilm();
    }
  });
}

// ================= PARTNER SHARE "BUNU İZLEYELİM Mİ?" (#26) =================
export function sendFilmToPartner(encoded) {
  ensureFilmPrefs();
  const item = JSON.parse(decodeURIComponent(encoded));
  const myProfile = state.config.profile || "alperen";
  const partnerName = partnerProfileId() === "zeynep" ? "Zeynep" : "Alperen";
  state.shared.filmShares.unshift({
    id: Date.now(),
    from: myProfile,
    fromName: profileDisplayName(),
    to: partnerProfileId(),
    item: {
      id: item.id || Date.now(),
      title: item.title,
      year: item.year || "",
      media_type: item.media_type || "movie",
      poster: item.poster || "",
      vote: item.vote || "-",
      runtime: item.runtime || 0,
      genres: item.genres || [],
      imdbId: item.imdbId || "",
      imdbScore: item.imdbScore || "",
      rtScore: item.rtScore || "",
      trailerKey: item.trailerKey || "",
      providers: item.providers || []
    },
    reply: "",
    createdAt: Date.now(),
    updatedAt: Date.now()
  });
  state.shared.filmShares = state.shared.filmShares.slice(0, 40);
  saveLocal();
  pushSharedToCloud(true);
  showToast(`💌 "${item.title}" ${partnerName}'e gönderildi!`, { type: "success" });
}

export function respondFilmShare(shareId, action) {
  ensureFilmPrefs();
  const sh = state.shared.filmShares.find(x => x.id === shareId);
  if (!sh) return;
  if (action === "tonight" || action === "list") {
    const encoded = encodeURIComponent(JSON.stringify(sh.item));
    saveFilm(encoded, "izleyecegim");
    sh.reply = action === "tonight" ? "👍 Bu Akşam İzleyelim!" : "📌 Listeye Aldım";
    showToast(action === "tonight" ? `🎬 "${sh.item.title}" bu akşam için onaylandı!` : `📌 "${sh.item.title}" listene eklendi.`, { type: "success" });
  } else {
    sh.deleted = true;
  }
  sh.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud(true);
  renderFilm();
}

// ================= AI RECOMMENDATIONS (FAST + INSTANT + PERSISTED + BLIND + SIMILAR) =================
async function enrichSingleRecWithTMDB(title, mediaHint = "") {
  if (!state.config.tmdbKey || !title) return null;
  try {
    const r = await fetchWithTimeout(
      `https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(state.config.tmdbKey)}&language=tr-TR&query=${encodeURIComponent(title)}`,
      {}, 6000
    );
    const data = await r.json();
    const candidates = (data.results || []).filter(x => x.media_type === "movie" || x.media_type === "tv");
    const hit = (mediaHint ? candidates.find(x => x.media_type === mediaHint) : null) || candidates[0];
    if (!hit) return null;
    const det = await fetchFullTMDBDetails(hit.media_type, hit.id);
    return {
      id: hit.id,
      title: hit.title || hit.name || title,
      year: (hit.release_date || hit.first_air_date || "").slice(0, 4),
      media_type: hit.media_type,
      poster: hit.poster_path ? `https://image.tmdb.org/t/p/w200${hit.poster_path}` : "",
      vote: det?.vote || (hit.vote_average || 0).toFixed(1),
      overview: det?.overview || hit.overview || "",
      providers: det?.providers || [],
      runtime: det?.runtime || 0,
      genres: det?.genres || [],
      imdbId: det?.imdbId || "",
      imdbScore: det?.imdbScore || "",
      imdbVotes: det?.imdbVotes || "",
      rtScore: det?.rtScore || "",
      metascore: det?.metascore || "",
      awardBadge: det?.awardBadge || "",
      trailerKey: det?.trailerKey || "",
      director: det?.director || null,
      cast: det?.cast || []
    };
  } catch {
    return null;
  }
}

async function enrichRecsInBackground(recs) {
  if (!state.config.tmdbKey || !Array.isArray(recs) || !recs.length) return;
  const prefs = ensureFilmPrefs();
  await Promise.all(recs.map(async (rec) => {
    const hint = (rec.type || "").toLowerCase().includes("dizi") ? "tv" : "movie";
    const tmdb = await enrichSingleRecWithTMDB(rec.title, hint);
    if (!tmdb) return;
    Object.assign(rec, {
      id: tmdb.id,
      displayTitle: tmdb.title,
      year: tmdb.year || rec.year,
      media_type: tmdb.media_type,
      poster: tmdb.poster,
      vote: tmdb.vote,
      overview: tmdb.overview,
      providers: tmdb.providers,
      runtime: tmdb.runtime || rec.runtime || 0,
      genres: tmdb.genres?.length ? tmdb.genres : (rec.genres || []),
      imdbId: tmdb.imdbId,
      imdbScore: tmdb.imdbScore || rec.imdbEst || "",
      imdbVotes: tmdb.imdbVotes || "",
      rtScore: tmdb.rtScore || rec.rtEst || "",
      metascore: tmdb.metascore || "",
      awardBadge: tmdb.awardBadge || "",
      trailerKey: tmdb.trailerKey,
      director: tmdb.director,
      cast: tmdb.cast
    });
    if (currentFilmTab === "oner") renderFilm();
  }));
  prefs.lastRecs = recs;
  saveLocal();
  pushPersonalToCloud();
}

export function runFilmQuickScenario(scenarioId) {
  const sc = FILM_QUICK_SCENARIOS.find(s => s.id === scenarioId);
  if (!sc || filmRecLoading) return;
  filmRecMode = sc.mode;
  filmRecMood = sc.mood;
  filmRecMaxMin = sc.maxMin;
  filmHiddenGem = sc.gem;
  const inp = document.getElementById("filmAiNote");
  if (inp) inp.value = sc.note;
  getRecommendations({ customNote: sc.note, customTitle: `${sc.icon} ${sc.label}` });
}

export function findSimilarFilms(encodedTitle) {
  const title = decodeURIComponent(encodedTitle || "");
  if (!title) return;
  filmDetayKapat();
  currentFilmTab = "oner";
  ["listem", "oner", "zevk"].forEach(t => document.getElementById("filmTab-" + t)?.classList.toggle("active", t === "oner"));
  renderFilm();
  getRecommendations({
    customNote: `"${title}" yapımının atmosferini, temposunu ve hissini seven biri için ona benzer ama farklı 5 yapım öner.`,
    customTitle: `✨ "${title}" Benzeri`
  });
}

export async function getRecommendations(opts = {}) {
  if (filmRecLoading) return;
  const prefs = ensureFilmPrefs();
  const isJoint = filmRecMode === "joint";
  const myName = profileDisplayName();
  const partnerName = partnerProfileId() === "zeynep" ? "Zeynep" : "Alperen";
  const customNote = (opts.customNote !== undefined ? opts.customNote : (document.getElementById("filmAiNote")?.value || "")).trim();
  const count = opts.count || 5;

  const myFavs = state.films.filter(f => f.favorite).map(f => f.title).slice(0, 12);
  const myTop = state.films.filter(f => f.status === "izledim" && f.myRate >= 4).map(f => `${f.title} (${f.myRate}/5)`).slice(0, 14);
  const myBad = state.films.filter(f => f.status === "biraktim" || (f.status === "izledim" && f.myRate > 0 && f.myRate <= 2.5)).map(f => f.title).slice(0, 10);
  const partnerTop = (state.partnerFilms || []).filter(f => f.status === "izledim" && f.myRate >= 4).map(f => `${f.title} (${f.myRate}/5)`).slice(0, 12);
  const excludeSet = new Set([
    ...state.films.map(f => f.title),
    ...(isJoint ? (state.partnerFilms || []).map(f => f.title) : []),
    ...(prefs.recHistory || []).slice(0, 35),
    ...(prefs.disliked || []).slice(0, 30),
    ...(opts.extraExclude || [])
  ]);

  if (!state.config.geminiKey) {
    showToast("AI öneri için Ayarlar'dan Gemini API anahtarını ekle.", { type: "error" });
    return;
  }

  filmRecLoading = true;
  if (!opts.replaceIdx && opts.replaceIdx !== 0) {
    filmBlindRevealed = new Set();
  }
  renderFilm();

  const platformConstraint = filmRecPlatform === "Platformlarımda" && prefs.ownedPlatforms.length
    ? `Türkiye'de öncelikle şu platformlarda bulunan yapımları seç: ${prefs.ownedPlatforms.join(", ")}.`
    : (filmRecPlatform !== "Tümü" ? `Türkiye'de ${filmRecPlatform} üzerinde izlenebilir yapımları önceliklendir.` : "");

  const runtimeConstraint = filmRecMaxMin > 0 ? `Süre kısıtı: Maksimum ${filmRecMaxMin} dakika.` : "";
  const gemConstraint = filmHiddenGem
    ? `GİZLİ CEVHER MODU AKTİF: Çok bilindik klişe filmleri KESİNLİKLE ÖNERME (${CLICHE_BAN_LIST.join(", ")} yasak). IMDb/sinema kalitesi yüksek ama ana akım Top-50 dışından sürpriz, festival veya az bilinen kaliteli yapımlar seç.`
    : `Kalitesi kanıtlanmış, zevk profiline yüksek uyumlu yapımlar seç.`;

  const prompt = `Sen bir sinema küratörüsün. ${isJoint ? `${myName} ve ${partnerName} çifti için ortak` : `${myName} için kişisel`} TAM ${count} film/dizi öner.
${myFavs.length ? `Başucu favoriler (ekstra ağırlık ver): ${myFavs.join(", ")}.` : ""}
${myName} sevdikleri: ${myTop.join(", ") || "Henüz yok"}.
${isJoint ? `${partnerName} sevdikleri: ${partnerTop.join(", ") || "Henüz yok"}.` : ""}
Sevilmeyen / bırakılanlar (benzerini önerme): ${myBad.join(", ") || "Yok"}.
Ruh hali: ${filmRecMood}. ${runtimeConstraint} ${platformConstraint}
${customNote ? `Özel istek: ${customNote}` : ""}
${gemConstraint}
BU YAPIMLARI KESİNLİKLE ÖNERME (izlendi/reddedildi/yakında önerildi): ${Array.from(excludeSet).slice(0, 55).join(", ") || "Yok"}.

Sadece şu JSON formatında yanıt ver:
{"recs":[{"title":"Orijinal veya yaygın adı","year":"2021","type":"Film veya Dizi","runtime":108,"genres":["Gerilim","Dram"],"imdbEst":"7.8","rtEst":"88%","teaser":"İsmi vermeden 1 cümlelik merak uyandıran sürpriz ipucu","reason":"Neden tam size göre (1 kısa cümle)"}]}`;

  try {
    const raw = await callGemini(prompt, true, {
      preferLite: true,
      fast: true,
      maxOutputTokens: count === 1 ? 500 : 1800,
      temperature: filmHiddenGem ? 1.05 : 0.78
    });
    const parsed = extractJsonObject(raw);
    const list = (parsed?.recs || []).slice(0, count).map((r, i) => ({
      id: Date.now() + i,
      title: r.title,
      displayTitle: r.title,
      year: String(r.year || ""),
      type: r.type || "Film",
      media_type: String(r.type || "").toLowerCase().includes("dizi") ? "tv" : "movie",
      runtime: Number(r.runtime) || 0,
      genres: Array.isArray(r.genres) ? r.genres.slice(0, 3) : [],
      imdbEst: r.imdbEst ? `~${String(r.imdbEst).replace(/^~/, "")}` : "",
      rtEst: r.rtEst ? `~${String(r.rtEst).replace(/^~/, "")}` : "",
      teaser: r.teaser || r.reason || "",
      reason: r.reason || "",
      poster: "",
      vote: "-",
      providers: []
    }));

    if (!list.length) throw new Error("Boş öneri döndü");

    // Update anti-repetition history
    prefs.recHistory = [...list.map(x => x.title), ...prefs.recHistory].slice(0, 40);

    if (typeof opts.replaceIdx === "number" && prefs.lastRecs[opts.replaceIdx]) {
      prefs.lastRecs[opts.replaceIdx] = list[0];
    } else {
      prefs.lastRecs = list;
      prefs.lastRecTitle = opts.customTitle || (filmHiddenGem ? "💎 Gizli Cevher Önerileri" : (isJoint ? `💑 ${myName} & ${partnerName} Önerileri` : `✨ ${myName} İçin Öneriler`));
    }
    filmRecLoading = false;
    saveLocal();
    pushPersonalToCloud();
    renderFilm(); // Instant render!
    enrichRecsInBackground(typeof opts.replaceIdx === "number" ? [prefs.lastRecs[opts.replaceIdx]] : prefs.lastRecs);
  } catch (e) {
    filmRecLoading = false;
    showToast("AI öneri alınamadı: " + (e?.message || "Bağlantı hatası"), { type: "error" });
    renderFilm();
  }
}

export async function replaceFilmRec(idx, dislike = false) {
  const prefs = ensureFilmPrefs();
  const target = prefs.lastRecs[idx];
  if (!target) return;
  if (dislike) {
    if (!prefs.disliked.includes(target.title)) prefs.disliked.unshift(target.title);
    prefs.disliked = prefs.disliked.slice(0, 50);
    saveLocal();
    pushPersonalToCloud();
    showToast(`👎 "${target.displayTitle || target.title}" kara listeye alındı, yenisi geliyor...`, { type: "info", duration: 2400 });
  }
  await getRecommendations({
    count: 1,
    replaceIdx: idx,
    extraExclude: prefs.lastRecs.map(x => x.title)
  });
}

// ================= TRENDLER (#23) =================
export async function loadTrending(force = false) {
  if (trendingLoading || (!force && trendingLoaded) || !state.config.tmdbKey) return;
  trendingLoading = true;
  renderFilm();
  const key = encodeURIComponent(state.config.tmdbKey);
  try {
    const rT = await fetchWithTimeout(`https://api.themoviedb.org/3/trending/all/week?api_key=${key}&language=tr-TR`, {}, 6500);
    const dT = await rT.json();
    const mapItem = (x, fallbackType) => ({
      id: x.id,
      title: x.title || x.name || "",
      year: (x.release_date || x.first_air_date || "").slice(0, 4),
      media_type: x.media_type || fallbackType,
      poster: x.poster_path ? `https://image.tmdb.org/t/p/w200${x.poster_path}` : "",
      vote: (x.vote_average || 0).toFixed(1),
      overview: x.overview || ""
    });
    trendingItems = (dT.results || []).filter(x => (x.media_type === "movie" || x.media_type === "tv") && uygun(x)).slice(0, 10).map(x => mapItem(x, "movie"));
    trendingLoaded = true;
  } catch {}
  trendingLoading = false;
  renderFilm();
}

// ================= "BU AKŞAM NE İZLESEK?" KARAR ÇARKI & ELEME (#24) =================
function getTonightCandidates() {
  const mutual = getCoupleFilmMatches();
  const watch = state.films.filter(f => f.status === "izleyecegim");
  return mutual.length >= 2 ? mutual : watch;
}

export function spinTonightWheel() {
  duelState = null;
  const pool = getTonightCandidates();
  if (!pool.length) {
    showToast("Önce 'İzleyeceğim' listene birkaç film ekle!", { type: "info" });
    return;
  }
  tonightPool = pool;
  tonightWinner = pool[Math.floor(Math.random() * pool.length)];
  renderFilm();
}

export function startTonightDuel() {
  tonightWinner = null;
  const pool = [...getTonightCandidates()].sort(() => Math.random() - 0.5).slice(0, 8);
  if (pool.length < 2) {
    showToast("Eleme için en az 2 'İzleyeceğim' filmi gerekiyor.", { type: "info" });
    return;
  }
  duelState = {
    left: pool[0],
    right: pool[1],
    queue: pool.slice(2),
    round: 1,
    totalRounds: pool.length - 1,
    winner: null
  };
  renderFilm();
}

export function pickDuelWinner(side) {
  if (!duelState) return;
  const champ = side === "left" ? duelState.left : duelState.right;
  if (!duelState.queue.length) {
    duelState.winner = champ;
  } else {
    const nextChallenger = duelState.queue.shift();
    duelState.left = champ;
    duelState.right = nextChallenger;
    duelState.round += 1;
  }
  renderFilm();
}

export function resetTonightPicker() {
  tonightWinner = null;
  duelState = null;
  renderFilm();
}

// ================= COUPLE SWIPE MATCH & TASTE DECK (#25) =================
export function getCoupleFilmMatches() {
  const partnerWant = new Set((state.partnerFilms || []).filter(f => f.status === "izleyecegim").map(f => normTitle(f.title)));
  return state.films.filter(f => f.status === "izleyecegim" && partnerWant.has(normTitle(f.title)));
}

function isAlreadyHandled(item) {
  const key = `${item.media_type}_${item.id}`;
  if ((state.filmSkipped || []).includes(key)) return true;
  if (state.films.some(f => f.id === item.id || normTitle(f.title) === normTitle(item.title))) return true;
  return false;
}

function getFilteredTasteDeck() {
  return tasteDeck.filter(item => {
    if (isAlreadyHandled(item)) return false;
    if (tasteFilter === "all") return true;
    return item.media_type === tasteFilter;
  });
}

async function loadTasteDeck() {
  if (tasteLoading) return;
  tasteLoading = true;
  renderFilm();
  const added = [];
  const existingIds = new Set(tasteDeck.map(x => `${x.media_type}_${x.id}`));

  // In couple mode, prioritize partner's "izleyecegim" items first so matches happen faster!
  if (tasteMode === "couple" && Array.isArray(state.partnerFilms)) {
    state.partnerFilms
      .filter(f => f.status === "izleyecegim")
      .forEach(f => {
        const key = `${f.media_type || "movie"}_${f.id}`;
        if (!existingIds.has(key) && !isAlreadyHandled(f)) {
          existingIds.add(key);
          added.push({ ...f, media_type: f.media_type || "movie", fromPartnerPool: true });
        }
      });
  }

  if (state.config.tmdbKey) {
    try {
      const key = encodeURIComponent(state.config.tmdbKey);
      const mPage = tasteLoadedPages.movie + 1;
      const tPage = tasteLoadedPages.tv + 1;
      const [rM, rT] = await Promise.all([
        fetchWithTimeout(`https://api.themoviedb.org/3/movie/top_rated?api_key=${key}&language=tr-TR&page=${mPage}`, {}, 6000),
        fetchWithTimeout(`https://api.themoviedb.org/3/tv/top_rated?api_key=${key}&language=tr-TR&page=${tPage}`, {}, 6000)
      ]);
      const dM = await rM.json();
      const dT = await rT.json();
      tasteLoadedPages.movie = mPage;
      tasteLoadedPages.tv = tPage;
      const rawM = (dM.results || []).filter(uygun).map(x => ({
        id: x.id, title: x.title || x.original_title, year: (x.release_date || "").slice(0, 4),
        media_type: "movie", poster: x.poster_path ? "https://image.tmdb.org/t/p/w500" + x.poster_path : "",
        vote: (x.vote_average || 0).toFixed(1), overview: x.overview || ""
      }));
      const rawT = (dT.results || []).filter(uygun).map(x => ({
        id: x.id, title: x.name || x.original_name, year: (x.first_air_date || "").slice(0, 4),
        media_type: "tv", poster: x.poster_path ? "https://image.tmdb.org/t/p/w500" + x.poster_path : "",
        vote: (x.vote_average || 0).toFixed(1), overview: x.overview || ""
      }));
      const maxLen = Math.max(rawM.length, rawT.length);
      for (let i = 0; i < maxLen; i++) {
        if (rawM[i] && !existingIds.has(`movie_${rawM[i].id}`)) { existingIds.add(`movie_${rawM[i].id}`); added.push(rawM[i]); }
        if (rawT[i] && !existingIds.has(`tv_${rawT[i].id}`)) { existingIds.add(`tv_${rawT[i].id}`); added.push(rawT[i]); }
      }
    } catch {}
  }

  if (!added.length && !tasteDeck.length) {
    FALLBACK_TASTE_CATALOG.forEach(x => {
      if (!existingIds.has(`${x.media_type}_${x.id}`)) added.push({ ...x, poster: "" });
    });
  }
  tasteDeck = [...tasteDeck, ...added];
  tasteLoading = false;
  renderFilm();
}

export function setTasteMode(m) {
  tasteMode = m === "taste" ? "taste" : "couple";
  recentCoupleMatch = null;
  if (getFilteredTasteDeck().length < 3) loadTasteDeck();
  renderFilm();
}

export function setTasteFilter(f) {
  tasteFilter = f;
  if (getFilteredTasteDeck().length < 3) loadTasteDeck();
  renderFilm();
}

export function dismissCoupleMatchBanner() {
  recentCoupleMatch = null;
  renderFilm();
}

function advanceTasteDeck(item, actionObj) {
  tasteUndoStack.unshift({ item, ...actionObj });
  if (tasteUndoStack.length > 20) tasteUndoStack.pop();
  if (getFilteredTasteDeck().length < 4 && !tasteLoading) loadTasteDeck();
  renderFilm();
}

export function rateTasteCard(stars) {
  const deck = getFilteredTasteDeck();
  if (!deck.length) return;
  const item = deck[0];
  state.films.unshift({
    id: item.id, title: item.title, year: item.year, media_type: item.media_type,
    poster: item.poster || "", vote: item.vote || "-", status: "izledim", myRate: stars, addedAt: Date.now()
  });
  saveLocal();
  pushPersonalToCloud();
  showToast(`"${item.title}" — ${stars}⭐`, { type: "success", duration: 1500 });
  advanceTasteDeck(item, { action: "rate", id: item.id });
}

export function wantTasteCard() {
  const deck = getFilteredTasteDeck();
  if (!deck.length) return;
  const item = deck[0];
  state.films.unshift({
    id: item.id, title: item.title, year: item.year, media_type: item.media_type,
    poster: item.poster || "", vote: item.vote || "-", status: "izleyecegim", myRate: 0, addedAt: Date.now()
  });
  saveLocal();
  pushPersonalToCloud();

  // Check instant Couple Match!
  const partnerWant = (state.partnerFilms || []).some(f => f.status === "izleyecegim" && (f.id === item.id || normTitle(f.title) === normTitle(item.title)));
  if (partnerWant) {
    recentCoupleMatch = item;
    showToast(`🎉 EŞLEŞTİNİZ! "${item.title}" ikinizin de listesinde!`, { type: "success", duration: 4000 });
  } else {
    showToast(`📌 "${item.title}" izleyeceğim listene eklendi`, { type: "info", duration: 1500 });
  }
  advanceTasteDeck(item, { action: "want", id: item.id });
}

export function skipTasteCard() {
  const deck = getFilteredTasteDeck();
  if (!deck.length) return;
  const item = deck[0];
  const key = `${item.media_type}_${item.id}`;
  if (!state.filmSkipped) state.filmSkipped = [];
  if (!state.filmSkipped.includes(key)) state.filmSkipped.push(key);
  saveLocal();
  pushPersonalToCloud();
  advanceTasteDeck(item, { action: "skip", key });
}

export function undoTasteCard() {
  const last = tasteUndoStack.shift();
  if (!last) return;
  if (last.action === "skip") {
    state.filmSkipped = (state.filmSkipped || []).filter(k => k !== last.key);
  } else {
    const idx = state.films.findIndex(f => f.id === last.id);
    if (idx > -1) state.films.splice(idx, 1);
  }
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
}

export function resetTasteSkipped() {
  state.filmSkipped = [];
  saveLocal();
  pushPersonalToCloud();
  showToast("Pas geçilenler sıfırlandı.", { type: "info" });
  renderFilm();
}

function bindTasteCardSwipe() {
  const card = document.getElementById("tasteCardEl");
  if (!card) return;
  let startX = 0, dx = 0, dragging = false;
  const onStart = (e) => {
    const t = e.touches ? e.touches[0] : e;
    startX = t.clientX; dx = 0; dragging = true;
    card.style.transition = "none";
  };
  const onMove = (e) => {
    if (!dragging) return;
    const t = e.touches ? e.touches[0] : e;
    dx = t.clientX - startX;
    if (Math.abs(dx) > 10) {
      card.style.transform = `translateX(${dx}px) rotate(${dx * 0.04}deg)`;
      const hintR = card.querySelector(".swipe-hint-right");
      const hintL = card.querySelector(".swipe-hint-left");
      if (hintR) hintR.style.opacity = dx > 25 ? Math.min(1, (dx - 25) / 60) : 0;
      if (hintL) hintL.style.opacity = dx < -25 ? Math.min(1, (-dx - 25) / 60) : 0;
    }
  };
  const onEnd = () => {
    if (!dragging) return;
    dragging = false;
    card.style.transition = "transform 0.25s ease, opacity 0.25s ease";
    if (dx > 85) {
      card.style.transform = "translateX(380px) rotate(18deg)";
      card.style.opacity = "0";
      setTimeout(() => wantTasteCard(), 180);
    } else if (dx < -85) {
      card.style.transform = "translateX(-380px) rotate(-18deg)";
      card.style.opacity = "0";
      setTimeout(() => skipTasteCard(), 180);
    } else {
      card.style.transform = "";
      const hintR = card.querySelector(".swipe-hint-right");
      const hintL = card.querySelector(".swipe-hint-left");
      if (hintR) hintR.style.opacity = 0;
      if (hintL) hintL.style.opacity = 0;
    }
  };
  card.addEventListener("touchstart", onStart, { passive: true });
  card.addEventListener("touchmove", onMove, { passive: true });
  card.addEventListener("touchend", onEnd);
}

// ================= WATCH STATS & WRAPPED (#29) =================
function renderFilmStatsCard() {
  const watched = state.films.filter(f => f.status === "izledim");
  if (!watched.length) return "";
  const movies = watched.filter(f => f.media_type !== "tv");
  const tvs = watched.filter(f => f.media_type === "tv");
  const estMinutes = movies.reduce((a, f) => a + (Number(f.runtime) || 110), 0) +
    tvs.reduce((a, f) => a + (calcWatchedEpisodes(f.progress).watched || 8) * (Number(f.runtime) || 45), 0);
  const estHours = Math.round(estMinutes / 60);
  const rated = watched.filter(f => Number(f.myRate) > 0);
  const avgRate = rated.length ? (rated.reduce((a, f) => a + Number(f.myRate), 0) / rated.length).toFixed(1) : "—";

  const genreCounts = {};
  watched.forEach(f => (f.genres || []).forEach(g => { genreCounts[g] = (genreCounts[g] || 0) + 1; }));
  const topGenres = Object.entries(genreCounts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);

  // Partner compatibility %
  const partnerWatched = (state.partnerFilms || []).filter(f => f.status === "izledim" && f.myRate > 0);
  let compatStr = "—";
  if (partnerWatched.length && rated.length) {
    const pMap = new Map(partnerWatched.map(f => [normTitle(f.title), Number(f.myRate)]));
    let overlap = 0, diffSum = 0;
    rated.forEach(f => {
      const pr = pMap.get(normTitle(f.title));
      if (pr) { overlap++; diffSum += Math.abs(Number(f.myRate) - pr); }
    });
    if (overlap > 0) {
      const pct = Math.max(40, Math.min(100, Math.round(100 - (diffSum / overlap) * 18)));
      compatStr = `%${pct}`;
    } else {
      const mutualW = getCoupleFilmMatches().length;
      if (mutualW) compatStr = `${mutualW} ortak`;
    }
  }
  const partnerName = partnerProfileId() === "zeynep" ? "Zeynep" : "Alperen";

  return `
    <details class="card" style="margin-top:8px;">
      <summary style="font-weight:700;font-size:13.5px;cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:center;">
        <span>📊 İzleme İstatistiklerim &amp; Özet</span>
        <span class="badge purple">${watched.length} izlendi • ~${estHours} sa</span>
      </summary>
      <div class="corr-kpi-grid" style="margin-top:10px;margin-bottom:8px;">
        <div class="corr-kpi">
          <div class="corr-kpi-lbl">🎬 İzlenen</div>
          <div class="corr-kpi-val" style="color:#38bdf8;">${movies.length}F / ${tvs.length}D</div>
          <div class="corr-kpi-sub">Toplam ${watched.length} yapım</div>
        </div>
        <div class="corr-kpi">
          <div class="corr-kpi-lbl">⏱️ Ekran Süresi</div>
          <div class="corr-kpi-val" style="color:#10b981;">~${estHours} sa</div>
          <div class="corr-kpi-sub">${Math.round(estHours / 24 * 10) / 10} gün</div>
        </div>
        <div class="corr-kpi">
          <div class="corr-kpi-lbl">⭐ Puan Ort.</div>
          <div class="corr-kpi-val" style="color:#f59e0b;">${avgRate} / 5</div>
          <div class="corr-kpi-sub">${rated.length} puanlı yapım</div>
        </div>
        <div class="corr-kpi">
          <div class="corr-kpi-lbl">💑 ${partnerName} Uyumu</div>
          <div class="corr-kpi-val" style="color:#a78bfa;">${compatStr}</div>
          <div class="corr-kpi-sub">${getCoupleFilmMatches().length} ortak film</div>
        </div>
      </div>
      ${topGenres.length ? `<div class="muted" style="font-size:11.5px;">🏆 En çok izlenen türler: <b>${escapeHtml(topGenres.join(" • "))}</b></div>` : ""}
    </details>
  `;
}

// ================= MAIN RENDER =================
// ---------- Bu akşam: tek öneri, başlayınca bitiş saati, bitince puan ----------
let filmSira = 0, filmAraAcik = false, filmSuzAcik = false, filmGoster = 30, filmDetayId = null;
const sureYaz = (d) => (d >= 60 ? `${Math.floor(d / 60)} saat${d % 60 ? ` ${d % 60} dakika` : ""}` : `${d} dakika`);
const saatYaz = (ts) => new Date(ts).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
const buyukAfis = (u, w) => String(u || "").replace(/\/t\/p\/w\d+\//, `/t/p/${w}/`);
const basladi = () => state.films.find(f => f.basladi && Date.now() - f.basladi < 36 * 3600000);
// Önce ikinizin de istediği, sonra aboneliğinizde olan, sonra gece yarısını en az geçen.
function aksamAdaylari() {
  const ortak = new Set(getCoupleFilmMatches().map(f => f.id)), gece = new Date(); gece.setHours(24, 30, 0, 0);
  const puan = (f) => (ortak.has(f.id) ? 4 : 0) + (f.providers?.some(p => isOwnedPlatform(p.name)) ? 2 : 0) + (f.runtime && Date.now() + f.runtime * 60000 <= gece.getTime() ? 1 : 0);
  const gun = Math.floor(Date.now() / 86400000), kar = (f) => (Number(f.id) * 7919 + gun * 104729) % 1000;
  return state.films.filter(f => f.status === "izleyecegim").map(f => ({ f, p: puan(f), k: kar(f), ortak: ortak.has(f.id) })).sort((a, b) => b.p - a.p || a.k - b.k);
}
export function filmBaska() { filmSira++; renderFilm(); }
export function filmBasla(id) {
  const f = state.films.find(x => x.id === id);
  if (!f) return;
  state.films.forEach(x => { delete x.basladi; });
  f.basladi = Date.now();
  saveLocal(); pushPersonalToCloud(); renderFilm();
  eseBildir("🎬 Film başlıyor", `${profileDisplayName()}: ${f.title}${f.runtime ? `, ${saatYaz(f.basladi + f.runtime * 60000)} gibi biter` : ""}`, { git: "film" });
}
export function filmBitti(id, puan) {
  const f = state.films.find(x => x.id === id);
  if (!f) return;
  delete f.basladi;
  if (puan == null) { saveLocal(); pushPersonalToCloud(); renderFilm(); return; }
  if (f.media_type === "tv") { stepTvProgress(state.films.indexOf(f), 1, 0); return; }
  izlendi(f);
  if (puan > 0) f.myRate = puan;
  saveLocal(); pushPersonalToCloud(); renderFilm();
  showToast(puan ? `"${f.title}" izlendi, ${puan} yıldız.` : `"${f.title}" izlendi.`, { type: "success" });
}
function aksamHtml() {
  const kart = (f, ust, alt, dugme) => `<div class="fl-aksam" data-kaymaz style="${f.poster ? "" : `background:${afisRenk(f.title)}`}">${f.poster ? `<img src="${escapeHtml(buyukAfis(f.poster, "w780"))}" alt="" onerror="this.remove()" />` : ""}<div onclick="filmDetay(${f.id})"><small>${ust}</small><b>${escapeHtml(f.title)}</b><p>${alt}</p></div><section>${dugme}</section></div>`;
  const b = basladi();
  if (b) {
    const son = b.basladi + (b.runtime || 120) * 60000, tv = b.media_type === "tv";
    return Date.now() < son
      ? kart(b, "Şu an izliyorsunuz", b.runtime ? `${saatYaz(son)} gibi biter.` : "", `<button class="dolu" onclick="filmBitti(${b.id},0)">${tv ? "Bölüm bitti" : "Bitti"}</button><button onclick="filmBitti(${b.id})">Vazgeçtik</button>`)
      : tv ? kart(b, "Bölüm bitti mi?", "", `<button class="dolu" onclick="filmBitti(${b.id},0)">Evet, +1 bölüm</button><button onclick="filmBitti(${b.id})">İzlemedik</button>`)
      : kart(b, "Nasıldı?", "Yıldıza dokun, izlediklerine geçsin.", `<span class="fl-yildiz">${[1, 2, 3, 4, 5].map(n => `<button aria-label="${n} yıldız" onclick="filmBitti(${b.id},${n})">★</button>`).join("")}</span><button class="dar" onclick="filmBitti(${b.id})">İzlemedik</button>`);
  }
  const l = aksamAdaylari();
  if (!l.length) return `<div class="card" style="text-align:center;padding:22px;"><b>Bu akşam için film yok</b><p class="muted" style="margin:6px 0 12px;">İzlemek istediklerini ekle, her akşam biri burada dursun.</p><button class="btn btn-cyan" onclick="setFilmTab('zevk')">Kartlardan seç</button></div>`;
  const { f, ortak } = l[filmSira % l.length], plat = f.providers?.find(p => isOwnedPlatform(p.name));
  const p = f.progress, neden = [ortak ? "İkinizin de listesinde." : "Senin listende.", plat ? `${plat.name} aboneliğinizde.` : "", f.media_type === "tv" && p ? `${p.season}. sezon ${(p.episode || 0) + 1}. bölüm.` : "", f.runtime ? `${sureYaz(f.runtime)}, şimdi başlarsanız ${saatYaz(Date.now() + f.runtime * 60000)} gibi biter.` : ""].filter(Boolean).map(escapeHtml).join(" ");
  return kart(f, "Bu akşam", neden, `<button class="dolu" onclick="filmBasla(${f.id})">Başlıyoruz</button>${l.length > 1 ? `<button onclick="filmBaska()">Başka</button>` : ""}`);
}

// ---------- Afiş duvarı ve film sayfası ----------
const AFIS_RENK = [["#b45309", "#1c1917"], ["#4338ca", "#be185d"], ["#0f766e", "#164e63"], ["#991b1b", "#111827"], ["#0369a1", "#0f172a"], ["#6d28d9", "#1e1b4b"]];
const afisRenk = (t) => { let h = 0; for (const c of String(t || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `linear-gradient(160deg,${AFIS_RENK[h % 6].join(",")})`; };
const afis = (f, ortak) => `<button class="fl-afis" data-kayit="film-${f.id}" style="background:${afisRenk(f.title)}" onclick="filmDetay(${f.id})" aria-label="${escapeHtml(f.title)}"><b>${escapeHtml(f.title)}</b>${f.poster ? `<img src="${escapeHtml(buyukAfis(f.poster, "w342"))}" loading="lazy" alt="" onerror="this.remove()" />` : ""}${f.status === "izledim" ? (Number(f.myRate) ? `<i>★ ${f.myRate}</i>` : "") : ortak.has(f.id) ? "<i>💞</i>" : ""}</button>`;
export function filmDaha() { filmGoster += 60; renderFilm(); }
export function filmAraAc() {
  if (filmAraAcik || filmSearchOpen) { filmAraAcik = false; clearFilmSearch(); return; }
  filmAraAcik = true;
  renderFilm();
  document.getElementById("filmQuery")?.focus();
}
export function filmSuzAc() { filmSuzAcik = !filmSuzAcik; renderFilm(); }
export function filmDetay(id) { filmDetayId = id; filmDetayCiz(); document.getElementById("filmDetayModal")?.classList.remove("hidden"); }
export function filmDetayKapat() { filmDetayId = null; document.getElementById("filmDetayModal")?.classList.add("hidden"); }
function filmDetayCiz() {
  if (filmDetayId == null) return;
  const i = state.films.findIndex(f => f.id === filmDetayId), el = document.getElementById("filmDetayBody");
  if (i < 0 || !el) { filmDetayKapat(); return; }
  el.innerHTML = filmDetayHtml(state.films[i], i);
}
function filmDetayHtml(f, origIdx) {
        const rateSteps = [0, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
        const isTv = f.media_type === "tv";
        const epStats = isTv && f.progress ? calcWatchedEpisodes(f.progress) : null;
        const payload = encodeURIComponent(JSON.stringify(f));
        const metaLine = [
          f.year,
          isTv ? "Dizi" : "Film",
          f.runtime ? `⏱️ ${f.runtime} dk${isTv ? "/blm" : ""}` : ""
        ].filter(Boolean).join(" • ");
        const statusBadge = f.status === "izledim"
          ? `<span class="badge green">✓ İzlendi</span>`
          : (f.status === "biraktim" ? `<span class="badge rose">🚫 Bıraktım</span>` : `<span class="badge cyan">📌 İzlenecek</span>`);

        return `
          <div>
            <div class="movie-card">
              ${f.poster ? `<img class="poster" src="${escapeHtml(f.poster)}" alt="" />` : `<div class="poster" style="display:flex;align-items:center;justify-content:center;">🎬</div>`}
              <div style="flex:1;min-width:0;">
                <div class="row" style="gap:6px;align-items:flex-start;">
                  <div style="font-weight:700;font-size:14px;flex:1;">${f.favorite ? "❤️ " : ""}${escapeHtml(f.title)}</div>
                  ${statusBadge}
                </div>
                <div class="muted" style="font-size:11.5px;margin:2px 0 4px;">${escapeHtml(metaLine)}</div>
                ${renderScoreBadgesHtml(f)}
                ${f.genres?.length ? `<div class="muted" style="font-size:11px;margin-top:3px;">${escapeHtml(f.genres.join(" • "))}</div>` : ""}
                ${f.director?.id ? `
                  <div class="row" style="justify-content:flex-start;gap:4px;margin-top:4px;flex-wrap:wrap;">
                    <button class="film-person-pill" onclick="searchTMDBPerson(${f.director.id},'${encodeURIComponent(f.director.name)}')">🎬 ${escapeHtml(f.director.name)}</button>
                    ${(f.cast || []).slice(0, 2).map(c => `<button class="film-person-pill" onclick="searchTMDBPerson(${c.id},'${encodeURIComponent(c.name)}')">🎭 ${escapeHtml(c.name)}</button>`).join("")}
                  </div>` : ""}
                ${renderProvidersHtml(f.providers)}
                ${isTv ? `
                  <div class="tv-progress-box">
                    <div class="row" style="margin-bottom:4px;">
                      <span style="font-size:11.5px;font-weight:700;color:#c4b5fd;">📺 S${f.progress?.season || 1} • B${f.progress?.episode || 0}${epStats?.total ? ` (${epStats.watched}/${epStats.total})` : ""}</span>
                      ${epStats?.total ? `<span class="badge purple" style="font-size:10px;">%${epStats.pct}</span>` : ""}
                    </div>
                    ${epStats?.total ? `<div class="tv-bar-track"><div class="tv-bar-fill" style="width:${epStats.pct}%;"></div></div>` : ""}
                    <div class="row" style="margin-top:6px;gap:5px;justify-content:flex-start;flex-wrap:wrap;">
                      <button class="btn btn-xs btn-ghost" onclick="stepTvProgress(${origIdx}, -1, 0)">-1 Blm</button>
                      <button class="btn btn-xs btn-cyan" onclick="stepTvProgress(${origIdx}, 1, 0)">+1 Bölüm</button>
                      <button class="btn btn-xs btn-purple" onclick="stepTvProgress(${origIdx}, 0, 1)">+1 Sezon</button>
                    </div>
                  </div>` : ""}
                <div class="row" style="margin-top:8px;gap:5px;justify-content:flex-start;flex-wrap:wrap;align-items:center;">
                  <select onchange="updateFilmRate(${origIdx}, this.value)" style="margin:0;width:auto;padding:4px 7px;font-size:11.5px;border-radius:8px;">
                    ${rateSteps.map(s => `<option value="${s}" ${Number(f.myRate) === s ? "selected" : ""}>${s === 0 ? "☆ Puanla" : `★ ${s.toFixed(s % 1 ? 1 : 0)}`}</option>`).join("")}
                  </select>
                  <button class="btn btn-xs ${f.favorite ? "btn-rose" : "btn-ghost"}" onclick="toggleFilmFavorite(${origIdx})" title="Başucu Favori">${f.favorite ? "❤️" : "🤍"}</button>
                  <button class="btn btn-xs btn-ghost" onclick="openFilmTrailer('${escapeHtml(f.trailerKey || "")}','${encodeURIComponent(f.title)}','${escapeHtml(f.year || "")}')">▶️</button>
                  <button class="btn btn-xs btn-purple" onclick="findSimilarFilms('${encodeURIComponent(f.title)}')">✨ Benzeri</button>
                  <button class="btn btn-xs btn-ghost" onclick="sendFilmToPartner('${payload}')" title="Partner'e Gönder">💌</button>
                  <select onchange="setFilmStatus(${origIdx}, this.value)" style="margin:0;width:auto;padding:4px 6px;font-size:11px;border-radius:8px;">
                    <option value="izleyecegim" ${f.status === "izleyecegim" ? "selected" : ""}>📌 İzlenecek</option>
                    <option value="izledim" ${f.status === "izledim" ? "selected" : ""}>✓ İzlendi</option>
                    <option value="biraktim" ${f.status === "biraktim" ? "selected" : ""}>🚫 Bıraktım</option>
                  </select>
                  <button class="btn btn-xs btn-rose" onclick="removeFilm(${origIdx})">Sil</button>
                </div>
              </div>
            </div>
          </div>`;
}

export function renderFilm() {
  ensureFilmPrefs();
  filmDetayCiz();
  const box = document.getElementById("film-content");
  if (!box) return;

  // ---------- TAB 1: LISTEM (with inline search, partner shares, continue watching, filters) ----------
  if (currentFilmTab === "listem") {
    const prefs = ensureFilmPrefs();
    const myProfile = state.config.profile || "alperen";
    const incomingShares = (state.shared.filmShares || []).filter(s => s.to === myProfile && !s.reply && !s.deleted);

    const watchingTvs = state.films
      .map((f, idx) => ({ f, idx }))
      .filter(({ f }) => f.media_type === "tv" && f.status === "izleyecegim" && (f.progress?.episode > 0 || f.progress?.season > 1 || f.progress?.nextEpisodeDate));

    const missingMetaCount = state.config.tmdbKey
      ? state.films.filter(f => f.id < 1e11 && (!f.runtime || !f.genres?.length || !f.imdbId || ((state.config.omdbKey || "").trim() && (!f.imdbScore || !f.imdbVotes)))).length
      : 0;

    // Filter + Sort list
    const qNorm = sadeYazi(filmListQuery);
    const indexed = state.films.map((f, origIdx) => ({ f, origIdx })).filter(({ f }) => {
      if (filmListFilter === "izleyecegim" && f.status !== "izleyecegim") return false;
      if (filmListFilter === "izledim" && f.status !== "izledim") return false;
      if (filmListFilter === "favori" && !f.favorite) return false;
      if (filmListFilter === "biraktim" && f.status !== "biraktim") return false;
      if (filmListFilter === "platform") {
        if (!f.providers?.some(p => isOwnedPlatform(p.name))) return false;
      }
      if (filmPlatformFilter !== "Tümü") {
        const pf = filmPlatformFilter.toLowerCase();
        if (!f.providers?.some(p => p.name.toLowerCase().includes(pf))) return false;
      }
      if (qNorm) {
        const hay = sadeYazi(`${f.title} ${f.year || ""} ${(f.genres || []).join(" ")} ${f.director?.name || ""}`);
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });

    indexed.sort((a, b) => {
      if (filmListSort === "myRate") return (Number(b.f.myRate) || 0) - (Number(a.f.myRate) || 0);
      if (filmListSort === "tmdb") return (parseFloat(b.f.vote) || 0) - (parseFloat(a.f.vote) || 0);
      if (filmListSort === "runtime") return (Number(a.f.runtime) || 999) - (Number(b.f.runtime) || 999);
      return (b.f.addedAt || 0) - (a.f.addedAt || 0);
    });

    const ortak = new Set(getCoupleFilmMatches().map(f => f.id)), say = (st) => state.films.filter(f => f.status === st).length;
    const suzulu = filmPlatformFilter !== "Tümü" || filmListQuery || filmListSort !== "recent" || ["platform", "biraktim"].includes(filmListFilter);

    box.innerHTML = `
      <div class="fl-ust"><b>Film</b><button aria-label="Film ya da dizi ekle" onclick="filmAraAc()">${filmAraAcik || filmSearchOpen ? "✕" : "+"}</button></div>
      ${filmAraAcik || filmSearchOpen ? `<div class="card" style="padding:10px 12px;">
        <div class="row" style="gap:6px;">
          <input id="filmQuery" placeholder="Film, dizi ya da yönetmen" style="margin:0;flex:1;" onkeydown="if(event.key==='Enter')searchTMDB()" />
          <button class="btn btn-sm btn-cyan" onclick="searchTMDB()">Ara</button>
        </div>
      </div>` : ""}

      ${filmSearchOpen ? `<div id="filmSearchResults">${filmSearchHtml}</div>` : ""}

      ${incomingShares.length ? `
        <div class="card" style="border-color:rgba(139,92,246,0.45);background:linear-gradient(135deg,rgba(139,92,246,0.12),rgba(15,23,42,0.7));">
          <div style="font-weight:700;font-size:13px;margin-bottom:8px;">💌 Partner'den Gelen Öneriler (${incomingShares.length})</div>
          ${incomingShares.map(sh => `
            <div class="movie-card" style="margin-bottom:8px;">
              ${sh.item.poster ? `<img class="poster" style="width:48px;height:72px;" src="${escapeHtml(sh.item.poster)}" alt="" />` : `<div class="poster" style="width:48px;height:72px;display:flex;align-items:center;justify-content:center;">🎬</div>`}
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:13.5px;">${escapeHtml(sh.item.title)} <span class="muted" style="font-weight:400;">(${escapeHtml(sh.item.year)})</span></div>
                <div class="muted" style="font-size:11px;margin-bottom:4px;">${escapeHtml(sh.fromName)} önerdi • ${sh.item.runtime ? `⏱️ ${sh.item.runtime} dk` : ""}</div>
                <div class="row" style="justify-content:flex-start;gap:5px;flex-wrap:wrap;">
                  <button class="btn btn-xs btn-green" onclick="respondFilmShare(${sh.id},'tonight')">👍 Bu Akşam</button>
                  <button class="btn btn-xs btn-cyan" onclick="respondFilmShare(${sh.id},'list')">📌 Listeme At</button>
                  <button class="btn btn-xs btn-ghost" onclick="respondFilmShare(${sh.id},'dismiss')">👎 Pas</button>
                </div>
              </div>
            </div>`).join("")}
        </div>` : ""}

      ${filmSearchOpen ? "" : aksamHtml()}

      ${watchingTvs.length ? `
        <div class="card" style="padding:10px 12px;">
          <div style="font-weight:700;font-size:13px;margin-bottom:8px;">▶️ Devam Ettiklerim (${watchingTvs.length})</div>
          <div class="film-hscroll">
            ${watchingTvs.map(({ f, idx }) => {
              const ep = calcWatchedEpisodes(f.progress);
              const nextD = daysUntilISO(f.progress?.nextEpisodeDate);
              const nextTag = (nextD !== null && nextD >= 0 && nextD <= 14)
                ? `<span class="badge amber" style="font-size:9.5px;">📅 ${nextD === 0 ? "Bugün" : (nextD === 1 ? "Yarın" : `${nextD}g`)}</span>`
                : "";
              return `
                <div class="film-continue-chip">
                  <div class="row" style="gap:6px;align-items:flex-start;">
                    <div style="font-weight:700;font-size:12.5px;line-height:1.25;flex:1;">${escapeHtml(f.title)}</div>
                    ${nextTag}
                  </div>
                  <div class="muted" style="font-size:11px;margin:4px 0;">S${f.progress.season} • B${f.progress.episode} ${ep.total ? `(%${ep.pct})` : ""}</div>
                  <div class="tv-bar-track" style="margin-bottom:6px;"><div class="tv-bar-fill" style="width:${ep.pct}%;"></div></div>
                  <button class="btn btn-xs btn-cyan" style="width:100%;" onclick="stepTvProgress(${idx}, 1, 0)">+1 Bölüm</button>
                </div>`;
            }).join("")}
          </div>
        </div>` : ""}

      <div class="chip-row" style="margin-bottom:10px;">
        ${[["izleyecegim", `İzleyeceğim ${say("izleyecegim")}`], ["izledim", `İzledim ${say("izledim")}`], ["favori", "Favori"], ["Tümü", "Tümü"]].map(([val, lbl]) => `<div class="chip ${filmListFilter === val ? "active" : ""}" onclick="setFilmListFilter('${val}')">${lbl}</div>`).join("")}
        <div class="chip ${suzulu ? "active" : ""}" onclick="filmSuzAc()">Süz ${filmSuzAcik ? "⌃" : "⌄"}</div>
      </div>
      ${filmSuzAcik ? `
      <div class="chip-row" style="margin-bottom:8px;">
        ${[["platform", "📺 Aboneliklerimde"], ["biraktim", "Yarım bıraktıklarım"]].map(([val, lbl]) => `<div class="chip ${filmListFilter === val ? "active" : ""}" onclick="setFilmListFilter('${val}')">${lbl}</div>`).join("")}
      </div>
      <div class="row" style="gap:6px;margin-bottom:8px;">
        <input value="${escapeHtml(filmListQuery)}" oninput="setFilmListQuery(this.value)" placeholder="Listemde ara..." style="margin:0;flex:1;padding:7px 10px;font-size:12.5px;" />
        <select onchange="setFilmListSort(this.value)" style="margin:0;width:auto;padding:7px 8px;font-size:12px;">
          <option value="recent" ${filmListSort === "recent" ? "selected" : ""}>Son Eklenen</option>
          <option value="myRate" ${filmListSort === "myRate" ? "selected" : ""}>Puanım</option>
          <option value="tmdb" ${filmListSort === "tmdb" ? "selected" : ""}>TMDB</option>
          <option value="runtime" ${filmListSort === "runtime" ? "selected" : ""}>En Kısa</option>
        </select>
      </div>

      <div class="chip-row" style="margin-bottom:10px;">
        ${["Tümü", "Netflix", "Prime", "Disney+", "Max", "MUBI", "Apple TV+"].map(p =>
          `<div class="chip ${filmPlatformFilter === p ? "active" : ""}" style="font-size:11px;padding:4px 9px;" onclick="setFilmPlatformFilter('${p}')">${p === "Tümü" ? "🌐 Tüm Platformlar" : p}</div>`
        ).join("")}
      </div>` : ""}

      ${indexed.length ? `<div class="fl-duvar">${indexed.slice(0, filmGoster).map(({ f }) => afis(f, ortak)).join("")}</div>${indexed.length > filmGoster ? `<button class="btn btn-ghost" style="width:100%;margin-bottom:12px;" onclick="filmDaha()">${indexed.length - filmGoster} tane daha</button>` : ""}` : `<div class="card muted" style="text-align:center;">Burada kayıt yok. Sağ üstteki + ile film ya da dizi ekleyebilirsin.</div>`}

      <details class="card" style="padding:9px 12px;">
        <summary style="font-size:12px;font-weight:600;cursor:pointer;display:flex;justify-content:space-between;align-items:center;">
          <span>📺 Aboneliklerimiz</span>
          <span class="muted" style="font-size:11px;">${prefs.ownedPlatforms.length ? prefs.ownedPlatforms.slice(0, 3).join(", ") + (prefs.ownedPlatforms.length > 3 ? ` +${prefs.ownedPlatforms.length - 3}` : "") : "Seçilmedi"}</span>
        </summary>
        <div class="chip-row" style="margin-top:8px;">
          ${OWNED_PLATFORM_OPTIONS.map(p => `<div class="chip ${prefs.ownedPlatforms.includes(p) ? "active" : ""}" onclick="toggleOwnedPlatform('${escapeHtml(p)}')">${escapeHtml(p)}</div>`).join("")}
        </div>
      </details>

      ${missingMetaCount > 0 ? `
        <button class="btn btn-xs btn-ghost" style="width:100%;margin-bottom:10px;" onclick="refreshAllMissingFilmMeta()" ${filmBatchRefreshing ? "disabled" : ""}>
          ${filmBatchRefreshing ? "⏳ Eksik bilgiler güncelleniyor..." : `🔄 Eksik Süre, IMDb & Platform Bilgilerini Tamamla (${missingMetaCount})`}
        </button>` : ""}

      ${renderFilmStatsCard()}
    `;

  // ---------- TAB 2: KEŞFET & AI ----------
  } else if (currentFilmTab === "oner") {
    const prefs = ensureFilmPrefs();
    const myName = profileDisplayName();
    const partnerName = partnerProfileId() === "zeynep" ? "Zeynep" : "Alperen";
    const mutualCount = getCoupleFilmMatches().length;
    const savedRecs = prefs.lastRecs || [];

    // Tonight picker HTML
    let tonightHtml = "";
    if (tonightWinner) {
      const w = tonightWinner;
      tonightHtml = `
        <div class="tonight-winner-box">
          <div class="muted" style="font-size:11px;">🎉 BU AKŞAMIN SEÇİMİ</div>
          <div style="font-weight:800;font-size:16px;margin:3px 0;">${escapeHtml(w.title)} <span class="muted" style="font-weight:400;">(${escapeHtml(w.year || "")})</span></div>
          ${renderScoreBadgesHtml(w)}
          ${renderProvidersHtml(w.providers)}
          <div class="row" style="margin-top:8px;gap:6px;">
            <button class="btn btn-xs btn-cyan" style="flex:1;" onclick="openFilmTrailer('${escapeHtml(w.trailerKey || "")}','${encodeURIComponent(w.title)}','${escapeHtml(w.year || "")}')">▶️ Fragman</button>
            <button class="btn btn-xs btn-purple" style="flex:1;" onclick="spinTonightWheel()">🎲 Tekrar Çevir</button>
            <button class="btn btn-xs btn-ghost" onclick="resetTonightPicker()">✕</button>
          </div>
        </div>`;
    } else if (duelState) {
      if (duelState.winner) {
        const w = duelState.winner;
        tonightHtml = `
          <div class="tonight-winner-box">
            <div class="muted" style="font-size:11px;">🏆 ELEME ŞAMPİYONU</div>
            <div style="font-weight:800;font-size:16px;margin:3px 0;">${escapeHtml(w.title)}</div>
            ${renderScoreBadgesHtml(w)}
            <div class="row" style="margin-top:8px;gap:6px;">
              <button class="btn btn-xs btn-cyan" style="flex:1;" onclick="openFilmTrailer('${escapeHtml(w.trailerKey || "")}','${encodeURIComponent(w.title)}','${escapeHtml(w.year || "")}')">▶️ Fragman</button>
              <button class="btn btn-xs btn-ghost" onclick="resetTonightPicker()">Kapat</button>
            </div>
          </div>`;
      } else {
        tonightHtml = `
          <div style="margin-top:8px;">
            <div class="row" style="margin-bottom:6px;">
              <span class="badge purple">⚔️ Tur ${duelState.round}/${duelState.totalRounds}</span>
              <button class="btn btn-xs btn-ghost" onclick="resetTonightPicker()">✕ İptal</button>
            </div>
            <div class="grid-2" style="gap:8px;">
              ${["left", "right"].map(side => {
                const it = duelState[side];
                return `
                  <div class="duel-card" onclick="pickDuelWinner('${side}')">
                    ${it.poster ? `<img src="${escapeHtml(it.poster)}" alt="" />` : `<div style="height:110px;display:flex;align-items:center;justify-content:center;font-size:28px;">🎬</div>`}
                    <div style="font-weight:700;font-size:12.5px;margin-top:6px;">${escapeHtml(it.title)}</div>
                    <div class="muted" style="font-size:10.5px;">${escapeHtml(it.year || "")}${it.runtime ? ` • ${it.runtime}dk` : ""} • ★${escapeHtml(it.vote || "-")}</div>
                  </div>`;
              }).join("")}
            </div>
          </div>`;
      }
    }

    const activeFeed = trendingItems;

    box.innerHTML = `
      <div class="card" style="border-color:rgba(245,158,11,0.35);">
        <div class="row">
          <div>
            <div style="font-weight:700;font-size:14px;">🎰 Bu Akşam Ne İzlesek?</div>
            <div class="muted" style="font-size:11.5px;">${mutualCount >= 2 ? `${mutualCount} ortak eşleşmenizden seçer` : "İzleyeceğim listenden hızlı karar"}</div>
          </div>
          <div class="row" style="gap:5px;">
            <button class="btn btn-xs btn-amber" onclick="spinTonightWheel()">🎲 Çark</button>
            <button class="btn btn-xs btn-purple" onclick="startTonightDuel()">⚔️ Eleme</button>
          </div>
        </div>
        ${tonightHtml}
      </div>

      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;">✨ AI Film &amp; Dizi Küratörü</div>
          <div class="row" style="gap:5px;">
            <button class="btn btn-xs ${filmBlindMode ? "btn-amber" : "btn-ghost"}" onclick="toggleFilmBlindMode()" title="Kör Seçim">🙈 Kör</button>
            <button class="btn btn-xs ${filmFiltersOpen ? "btn-purple" : "btn-ghost"}" onclick="toggleFilmFilters()">🎛️ Filtre</button>
          </div>
        </div>

        <div class="chip-row" style="margin-bottom:8px;">
          ${FILM_QUICK_SCENARIOS.map(sc => `<div class="chip" style="font-size:11.5px;" onclick="runFilmQuickScenario('${sc.id}')">${sc.icon} ${sc.label}</div>`).join("")}
        </div>

        <div class="chip-row" style="margin-bottom:8px;">
          <div class="chip ${filmRecMode === "joint" ? "active" : ""}" style="flex:1;text-align:center;" onclick="setFilmRecMode('joint')">💑 ${myName} &amp; ${partnerName}</div>
          <div class="chip ${filmRecMode === "solo" ? "active" : ""}" style="flex:1;text-align:center;" onclick="setFilmRecMode('solo')">👤 Sadece ${myName}</div>
          <div class="chip ${filmHiddenGem ? "active" : ""}" onclick="toggleFilmHiddenGem()" title="Ana akım Top-50 klişelerini engelle">💎 Gizli Cevher</div>
        </div>

        ${filmFiltersOpen ? `
          <div class="section-box" style="margin-bottom:8px;">
            <div class="muted" style="font-size:11px;margin-bottom:4px;">Ruh Hali</div>
            <div class="chip-row" style="margin-bottom:8px;">
              ${["Tümü", "Gerilim / Gizem", "Komedi / Keyifli", "Bilim Kurgu", "Dram", "Aksiyon"].map(m =>
                `<div class="chip ${filmRecMood === m ? "active" : ""}" style="font-size:11px;" onclick="setFilmRecMood('${m}')">${m}</div>`
              ).join("")}
            </div>
            <div class="grid-2" style="gap:6px;">
              <div>
                <div class="muted" style="font-size:11px;margin-bottom:3px;">Maks Süre</div>
                <select onchange="setFilmRecMaxMin(this.value)" style="margin:0;font-size:12px;padding:6px 8px;">
                  <option value="0" ${filmRecMaxMin === 0 ? "selected" : ""}>Süre sınırı yok</option>
                  <option value="95" ${filmRecMaxMin === 95 ? "selected" : ""}>⏱️ 95 dk altı</option>
                  <option value="120" ${filmRecMaxMin === 120 ? "selected" : ""}>⏱️ 120 dk altı</option>
                </select>
              </div>
              <div>
                <div class="muted" style="font-size:11px;margin-bottom:3px;">Platform</div>
                <select onchange="setFilmRecPlatform(this.value)" style="margin:0;font-size:12px;padding:6px 8px;">
                  <option value="Tümü" ${filmRecPlatform === "Tümü" ? "selected" : ""}>Tüm Platformlar</option>
                  <option value="Platformlarımda" ${filmRecPlatform === "Platformlarımda" ? "selected" : ""}>📺 Platformlarımda</option>
                  <option value="Netflix" ${filmRecPlatform === "Netflix" ? "selected" : ""}>Netflix</option>
                  <option value="Amazon Prime Video" ${filmRecPlatform === "Amazon Prime Video" ? "selected" : ""}>Prime Video</option>
                  <option value="Disney+" ${filmRecPlatform === "Disney+" ? "selected" : ""}>Disney+</option>
                  <option value="Max" ${filmRecPlatform === "Max" ? "selected" : ""}>Max / BluTV</option>
                  <option value="MUBI" ${filmRecPlatform === "MUBI" ? "selected" : ""}>MUBI</option>
                </select>
              </div>
            </div>
          </div>` : ""}

        <div class="row" style="gap:6px;">
          <input id="filmAiNote" placeholder="İsteğe bağlı not (örn. 90'lar havası, yağmurlu akşam)..." style="margin:0;flex:1;font-size:12.5px;" />
          <button class="btn btn-sm btn-purple" onclick="getRecommendations()" ${filmRecLoading ? "disabled" : ""}>${filmRecLoading ? "⏳" : "✨ Öner"}</button>
        </div>
      </div>

      ${filmRecLoading ? `<div class="card muted" style="text-align:center;">🤖 Gemini ${filmHiddenGem ? "gizli cevherleri" : "en uyumlu yapımları"} seçiyor...</div>` : ""}

      ${savedRecs.length ? `
        <div class="row" style="margin:4px 2px 8px;">
          <span style="font-weight:700;font-size:13px;">${escapeHtml(prefs.lastRecTitle || "✨ Son Öneriler")}</span>
          ${filmBlindMode ? `<button class="btn btn-xs btn-amber" onclick="revealFilmBlindCard('__ALL__')">👁️ Tümünü Aç</button>` : ""}
        </div>
        ${savedRecs.map((r, idx) => {
          const isMasked = filmBlindMode && !filmBlindRevealed.has(String(r.id || idx));
          const title = r.displayTitle || r.title;
          const payload = encodeURIComponent(JSON.stringify({
            id: r.id, title, year: r.year, media_type: r.media_type, poster: r.poster,
            vote: r.vote, overview: r.overview || r.reason, providers: r.providers,
            runtime: r.runtime, genres: r.genres, imdbId: r.imdbId, imdbScore: r.imdbScore, imdbVotes: r.imdbVotes,
            rtScore: r.rtScore, metascore: r.metascore, awardBadge: r.awardBadge, trailerKey: r.trailerKey, director: r.director, cast: r.cast
          }));
          if (isMasked) {
            return `
              <div class="card" style="border-style:dashed;border-color:rgba(245,158,11,0.45);">
                <div class="row" style="margin-bottom:4px;">
                  <span style="font-weight:700;font-size:13.5px;">🙈 Sürpriz Aday #${idx + 1}</span>
                  <span class="badge amber">${escapeHtml(r.type || "Film")}${r.runtime ? ` • ⏱️ ${r.runtime} dk` : ""}</span>
                </div>
                ${r.genres?.length ? `<div class="muted" style="font-size:11.5px;margin-bottom:4px;">${escapeHtml(r.genres.join(" • "))}</div>` : ""}
                ${renderScoreBadgesHtml(r)}
                <div style="font-size:12.5px;line-height:1.45;margin:6px 0;color:var(--text);">"${escapeHtml(r.teaser || r.reason)}"</div>
                <button class="btn btn-xs btn-amber" style="width:100%;" onclick="revealFilmBlindCard('${String(r.id || idx)}')">👁️ Perdeyi Aç</button>
              </div>`;
          }
          return `
            <div class="card">
              <div class="movie-card">
                ${r.poster ? `<img class="poster" src="${escapeHtml(r.poster)}" alt="" />` : `<div class="poster" style="display:flex;align-items:center;justify-content:center;">🎬</div>`}
                <div style="flex:1;min-width:0;">
                  <div style="font-weight:700;font-size:14px;">${escapeHtml(title)} <span class="muted" style="font-weight:400;">(${escapeHtml(r.year || "")})</span></div>
                  <div class="muted" style="font-size:11.5px;margin:2px 0 4px;">${escapeHtml(r.type || "Film")}${r.runtime ? ` • ⏱️ ${r.runtime} dk` : ""}${r.genres?.length ? ` • ${escapeHtml(r.genres.slice(0, 2).join(", "))}` : ""}</div>
                  ${renderScoreBadgesHtml(r)}
                  ${renderProvidersHtml(r.providers)}
                  <div style="font-size:12px;line-height:1.45;margin-top:5px;color:#cbd5e1;">${escapeHtml(r.reason)}</div>
                  <div class="row" style="margin-top:8px;gap:5px;justify-content:flex-start;flex-wrap:wrap;">
                    <button class="btn btn-xs btn-cyan" onclick="saveFilm('${payload}','izleyecegim')">+ İzleyeceğim</button>
                    <button class="btn btn-xs btn-ghost" onclick="openFilmTrailer('${escapeHtml(r.trailerKey || "")}','${encodeURIComponent(title)}','${escapeHtml(r.year || "")}')">▶️ Fragman</button>
                    <button class="btn btn-xs btn-purple" onclick="sendFilmToPartner('${payload}')">💌</button>
                    <button class="btn btn-xs btn-ghost" onclick="replaceFilmRec(${idx}, false)" title="Başka Öner">🔄</button>
                    <button class="btn btn-xs btn-rose" onclick="replaceFilmRec(${idx}, true)" title="Beğenmedim & Değiştir">👎</button>
                  </div>
                </div>
              </div>
            </div>`;
        }).join("")}` : ""}

      <div class="card" style="margin-top:10px;">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;font-size:13.5px;">🔥 Haftanın Trendleri</div>
          <div class="row" style="gap:4px;">
            <button class="btn btn-xs btn-ghost" onclick="openApp('etkinlik');setEtkinlikTab('vizyon')">🎟️ Vizyondakiler</button>
          </div>
        </div>
        ${!state.config.tmdbKey ? `<div class="muted" style="font-size:12px;">Trendler için Ayarlar'dan TMDB anahtarı ekle.</div>` : (
          trendingLoading ? `<div class="muted" style="font-size:12px;">Yükleniyor...</div>` : (
            activeFeed.length ? `
              <div class="film-hscroll">
                ${activeFeed.map(it => {
                  const p = encodeURIComponent(JSON.stringify(it));
                  return `
                    <div class="film-trend-card">
                      ${it.poster ? `<img src="${escapeHtml(it.poster)}" alt="" />` : `<div style="height:130px;display:flex;align-items:center;justify-content:center;font-size:28px;">🎬</div>`}
                      <div style="font-weight:700;font-size:12px;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.title)}</div>
                      <div class="muted" style="font-size:10.5px;margin:2px 0 5px;">${escapeHtml(it.year)} • ★ ${escapeHtml(it.vote)}</div>
                      <div class="row" style="gap:4px;">
                        <button class="btn btn-xs btn-cyan" style="flex:1;padding:4px;" onclick="saveFilm('${p}','izleyecegim')">+ Ekle</button>
                        <button class="btn btn-xs btn-ghost" style="padding:4px 6px;" onclick="openFilmTrailer('','${encodeURIComponent(it.title)}','${escapeHtml(it.year)}')">▶️</button>
                      </div>
                    </div>`;
                }).join("")}
              </div>` : `<button class="btn btn-xs btn-ghost" style="width:100%;" onclick="loadTrending(true)">🔄 Trendleri Yükle</button>`
          )
        )}
      </div>
    `;

  // ---------- TAB 3: ÇİFT EŞLEŞME & ZEVK ----------
  } else if (currentFilmTab === "zevk") {
    const deck = getFilteredTasteDeck();
    const matches = getCoupleFilmMatches();
    const ratedCount = state.films.filter(f => f.status === "izledim" && f.myRate > 0).length;

    const matchBanner = recentCoupleMatch ? `
      <div class="card" style="border-color:rgba(16,185,129,0.6);background:linear-gradient(135deg,rgba(16,185,129,0.2),rgba(139,92,246,0.2));text-align:center;">
        <div style="font-size:24px;">🎉💑</div>
        <div style="font-weight:800;font-size:15px;margin:2px 0;">EŞLEŞTİNİZ!</div>
        <div style="font-size:13px;margin-bottom:8px;"><b>${escapeHtml(recentCoupleMatch.title)}</b> ikinizin de İzleyeceğim listesinde!</div>
        <div class="row" style="gap:6px;justify-content:center;">
          <button class="btn btn-xs btn-cyan" onclick="openFilmTrailer('','${encodeURIComponent(recentCoupleMatch.title)}','${escapeHtml(recentCoupleMatch.year || "")}')">▶️ Fragman</button>
          <button class="btn btn-xs btn-ghost" onclick="dismissCoupleMatchBanner()">Harika!</button>
        </div>
      </div>` : "";

    const headerHtml = `
      ${matchBanner}
      <div class="card" style="padding:10px 12px;">
        <div class="chip-row" style="margin-bottom:8px;">
          <div class="chip ${tasteMode === "couple" ? "active" : ""}" style="flex:1;text-align:center;" onclick="setTasteMode('couple')">💑 Çift Eşleşme (${matches.length})</div>
          <div class="chip ${tasteMode === "taste" ? "active" : ""}" style="flex:1;text-align:center;" onclick="setTasteMode('taste')">🎯 Zevk Profili (${ratedCount})</div>
        </div>
        <div class="row">
          <div class="chip-row" style="margin:0;">
            ${[["all", "Tümü"], ["movie", "🎬 Film"], ["tv", "📺 Dizi"]].map(([v, l]) =>
              `<div class="chip ${tasteFilter === v ? "active" : ""}" style="font-size:11.5px;" onclick="setTasteFilter('${v}')">${l}</div>`
            ).join("")}
          </div>
          ${tasteUndoStack.length ? `<button class="btn btn-xs btn-ghost" onclick="undoTasteCard()">↩️ Geri</button>` : ""}
        </div>
      </div>`;

    if (!deck.length) {
      box.innerHTML = headerHtml + `
        <div class="card" style="text-align:center;padding:24px 16px;">
          <div style="font-size:32px;margin-bottom:6px;">${tasteLoading ? "⏳" : "🎉"}</div>
          <div style="font-weight:700;margin-bottom:6px;">${tasteLoading ? "Katalog yükleniyor..." : "Kartlar bitti!"}</div>
          <button class="btn btn-sm btn-ghost" onclick="resetTasteSkipped()">Pas Geçilenleri Sıfırla</button>
        </div>`;
    } else {
      const card = deck[0];
      box.innerHTML = headerHtml + `
        <div class="taste-stage">
          <div class="taste-card" id="tasteCardEl">
            <div class="taste-swipe-stamp right swipe-hint-right">👍 İZLERİM</div>
            <div class="taste-swipe-stamp left swipe-hint-left">👎 PAS</div>
            ${card.poster
              ? `<img class="taste-poster" src="${escapeHtml(card.poster)}" alt="" />`
              : `<div class="taste-poster-empty">🎬<div style="font-size:13px;margin-top:6px;">${escapeHtml(card.title)}</div></div>`}
            <div class="taste-body">
              <div class="row" style="margin-bottom:4px;gap:6px;">
                <span class="badge ${card.media_type === "tv" ? "purple" : "cyan"}">${card.media_type === "tv" ? "📺 Dizi" : "🎬 Film"} • ${escapeHtml(card.year || "")}</span>
                <span class="badge amber">TMDB ★ ${escapeHtml(card.vote)}</span>
              </div>
              <div style="font-weight:800;font-size:16px;margin-bottom:4px;">${escapeHtml(card.title)}</div>
              <div class="muted" style="font-size:12px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(card.overview || "")}</div>
              ${tasteMode === "taste" ? `
                <div class="taste-stars">
                  ${[1, 2, 3, 4, 5].map(s => `<button class="taste-star-btn" onclick="rateTasteCard(${s})"><span>⭐</span><small>${s}</small></button>`).join("")}
                </div>` : ""}
              <div class="row" style="gap:8px;margin-top:10px;">
                <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="skipTasteCard()">👎 Pas (←)</button>
                <button class="btn btn-sm btn-ghost" onclick="openFilmTrailer('','${encodeURIComponent(card.title)}','${escapeHtml(card.year || "")}')">▶️</button>
                <button class="btn btn-sm btn-green" style="flex:1;" onclick="wantTasteCard()">👍 İzlerim (→)</button>
              </div>
            </div>
          </div>
        </div>
        ${matches.length ? `
          <div class="card" style="margin-top:10px;">
            <div class="row" style="margin-bottom:6px;">
              <span style="font-weight:700;font-size:13px;">💑 Ortak Eşleşmelerimiz (${matches.length})</span>
              <button class="btn btn-xs btn-amber" onclick="setFilmTab('oner');spinTonightWheel();">🎲 Seç</button>
            </div>
            ${matches.slice(0, 8).map(m => `
              <div class="list-item" style="padding:6px 0;">
                <span style="font-size:12.5px;">🎬 ${escapeHtml(m.title)} <span class="muted">(${escapeHtml(m.year || "")})</span></span>
                <button class="btn btn-xs btn-ghost" onclick="openFilmTrailer('${escapeHtml(m.trailerKey || "")}','${encodeURIComponent(m.title)}','${escapeHtml(m.year || "")}')">▶️</button>
              </div>`).join("")}
          </div>` : ""}
      `;
      bindTasteCardSwipe();
    }
  }
}
