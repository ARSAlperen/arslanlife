import { state, saveLocal, escapeHtml, profileDisplayName } from "./state.js?v=6.0";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=6.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=6.0";
import { showToast, fetchWithTimeout } from "./ui.js?v=6.0";
import { sendNtfy } from "./notify.js?v=6.0";

let currentMuzikTab = "kesfet"; // "kesfet" | "favori" | "ortak"
let selectedMood = "Enerjik";
let selectedStyle = "Yeni Keşif";
let selectedLang = "Karışık";
let selectedEra = "Karışık";
let selectedCount = 12;
let musicLoading = false;
let musicLoadingNote = "";
let musicError = "";
let replacingIdx = -1;

// Sequential 30s Apple/Deezer audio preview player
let previewAudio = null;
let playingIdx = -1;
let playingMode = "kesfet"; // "kesfet" | "favori" | "ortak"
let isPlayingAudio = false;
let _itunesJsonpSeq = 0;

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

function ensureMusicState() {
  if (!state.music || typeof state.music !== "object") {
    state.music = { favorites: [], disliked: [], history: [], lastRecs: [], lastPlaylistTitle: "" };
  }
  if (!Array.isArray(state.music.favorites)) state.music.favorites = [];
  if (!Array.isArray(state.music.disliked)) state.music.disliked = [];
  if (!Array.isArray(state.music.history)) state.music.history = [];
  if (!Array.isArray(state.music.lastRecs)) state.music.lastRecs = [];
  if (!state.shared || typeof state.shared !== "object") state.shared = {};
  if (!Array.isArray(state.shared.couplePlaylist)) state.shared.couplePlaylist = [];
  if (!Array.isArray(state.shared.musicShares)) state.shared.musicShares = [];
}

function getTracksForMode(mode) {
  ensureMusicState();
  if (mode === "favori" || mode === true) return state.music.favorites;
  if (mode === "ortak") return state.shared.couplePlaylist;
  return state.music.lastRecs;
}

function normalizeMode(m) {
  if (m === true || m === "favori") return "favori";
  if (m === "ortak") return "ortak";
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

export function setMusicMood(m) { selectedMood = m; renderMuzik(); }
export function setMusicStyle(s) { selectedStyle = s; renderMuzik(); }
export function setMusicLang(l) { selectedLang = l; renderMuzik(); }
export function setMusicEra(e) { selectedEra = e; renderMuzik(); }
export function setMusicCount(c) { selectedCount = Number(c) || 12; renderMuzik(); }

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
    ? "ArslanLife Favoriler"
    : m === "ortak"
      ? "Alperen & Zeynep Mix"
      : (state.music.lastPlaylistTitle || "ArslanLife Playlist");
  const plTitle = String(defaultTitle).replace(/[\r\n]+/g, " ").trim();
  const lines = [plTitle, ...recs.map(t => `${t.artist || ""} ${t.title || ""}`.replace(/\s+/g, " ").trim())];
  const payload = lines.join("\n");

  let clipPromise = null;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    clipPromise = navigator.clipboard.writeText(payload).catch(() => {});
  }
  showToast(`🍎 "${plTitle}" panoya kopyalandı, Kestirme açılıyor...`, { type: "success", duration: 3500 });
  const shortcutUrl = `shortcuts://run-shortcut?name=${encodeURIComponent("ArslanLife Playlist")}`;
  Promise.resolve(clipPromise).finally(() => {
    setTimeout(() => { window.location.href = shortcutUrl; }, 180);
  });
}

// ================= SEQUENTIAL PREVIEW PLAYER =================
function fmtSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function ensurePreviewAudio() {
  if (previewAudio) return previewAudio;
  previewAudio = new Audio();
  previewAudio.addEventListener("ended", () => {
    stepPlaylistPreview(1);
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
  return previewAudio;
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
  if (!track.previewUrl) {
    showToast("Bu şarkıda 30sn önizleme yok — 🍎 ile Apple Music'te açabilirsin.", { type: "info" });
    return;
  }
  const audio = ensurePreviewAudio();
  if (playingIdx === idx && playingMode === m) {
    if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    return;
  }
  playingIdx = idx;
  playingMode = m;
  audio.src = track.previewUrl;
  audio.play().catch(() => {
    showToast("Önizleme başlatılamadı, tekrar dokun.", { type: "error" });
  });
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

// ================= APPLE MUSIC + DEEZER ENRICHMENT =================
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function queryItunesJsonp(term, country, timeoutMs = 4000) {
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
    const timer = setTimeout(() => cleanup({ ok: false, hit: null }), timeoutMs);
    window[cbName] = (data) => {
      const results = Array.isArray(data?.results) ? data.results : [];
      const hit = results.find(x => x.trackViewUrl) || results[0] || null;
      cleanup({ ok: true, hit });
    };
    script.onerror = () => cleanup({ ok: false, hit: null });
    const q = encodeURIComponent(term).replace(/%20/g, "+");
    script.src = `https://itunes.apple.com/search?term=${q}&country=${country}&media=music&entity=song&limit=3&callback=${cbName}`;
    (document.body || document.head).appendChild(script);
  });
}

function queryDeezerJsonp(term, timeoutMs = 5000) {
  return new Promise((resolve) => {
    const cbName = `arslanDzCb${Date.now()}${++_itunesJsonpSeq}`;
    const script = document.createElement("script");
    script.async = true;
    let settled = false;
    const cleanup = (hit) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { delete window[cbName]; } catch { window[cbName] = undefined; }
      try { script.remove(); } catch {}
      resolve(hit);
    };
    const timer = setTimeout(() => cleanup(null), timeoutMs);
    window[cbName] = (data) => {
      const arr = Array.isArray(data?.data) ? data.data : [];
      cleanup(arr[0] || null);
    };
    script.onerror = () => cleanup(null);
    script.src = `https://api.deezer.com/search?q=${encodeURIComponent(term)}&limit=3&output=jsonp&callback=${cbName}`;
    (document.body || document.head).appendChild(script);
  });
}

async function enrichTrackWithAppleMusic(title, artist) {
  const rawTerm = `${artist} ${title}`.trim();
  const fallbackUrl = `https://music.apple.com/tr/search?term=${encodeURIComponent(rawTerm)}`;
  try {
    const resTr = await queryItunesJsonp(rawTerm, "tr", 3500);
    const hitTr = resTr.hit;
    const hit = hitTr || (resTr.ok ? (await queryItunesJsonp(rawTerm, "us", 3500)).hit : null);
    if (hit) {
      const art = (hit.artworkUrl100 || hit.artworkUrl60 || "").replace(/100x100bb|60x60bb/i, "200x200bb");
      const directUrl = hit.trackViewUrl || (hit.trackId ? `https://music.apple.com/tr/song/${hit.trackId}` : fallbackUrl);
      return {
        artwork: art,
        appleUrl: directUrl,
        directMatch: Boolean(hit.trackViewUrl || hit.trackId),
        album: hit.collectionName || "",
        previewUrl: hit.previewUrl || "",
        durationMs: Number(hit.trackTimeMillis) || 210000
      };
    }
    const dz = await queryDeezerJsonp(rawTerm, 4500);
    if (dz) {
      return {
        artwork: dz.album?.cover_medium || dz.album?.cover || "",
        appleUrl: fallbackUrl,
        directMatch: false,
        album: dz.album?.title || "",
        previewUrl: dz.preview || "",
        durationMs: (Number(dz.duration) || 210) * 1000
      };
    }
  } catch {}
  return { artwork: "", appleUrl: fallbackUrl, directMatch: false, album: "", previewUrl: "", durationMs: 210000 };
}

function buildTasteMemoryContext() {
  ensureMusicState();
  const favSample = state.music.favorites.slice(0, 8).map(f => `${f.artist} - ${f.title}`);
  const dislikedSample = state.music.disliked.slice(0, 20).map(d => `${d.artist} - ${d.title}`);
  const recentSample = state.music.lastRecs.slice(0, 15).map(r => `${r.artist} - ${r.title}`);
  const avoidAll = [...new Set([...dislikedSample, ...recentSample])].slice(0, 28);
  return {
    favHint: favSample.length ? `Kullanıcının sevdiği referans şarkılar: ${favSample.join(", ")}.` : "",
    avoidHint: avoidAll.length ? `Şu şarkıları KESİNLİKLE tekrar önerme: ${avoidAll.join(", ")}.` : ""
  };
}

export async function generateMusicRecommendations(customScenario = "") {
  if (!state.config.geminiKey) {
    musicError = "AI Müzik önerisi için Ayarlar'dan Gemini API anahtarını ekle.";
    renderMuzik();
    return;
  }
  ensureMusicState();
  const inputEl = document.getElementById("musicExtraNote");
  const note = (customScenario || inputEl?.value || "").trim();
  stopPlaylistPreview();
  musicError = "";
  musicLoading = true;
  musicLoadingNote = "🤖 Gemini playlist akışını kuruyor...";
  renderMuzik();

  try {
    const targetCount = Math.min(15, Math.max(8, Number(selectedCount) || 12));
    const { favHint, avoidHint } = buildTasteMemoryContext();
    const eraLine = selectedEra && selectedEra !== "Karışık" ? `Dönem / Tempo: ${selectedEra}` : "";
    const prompt = `Kullanıcının o anki ruh hali, senaryosu ve talebine göre akıcı bir sıralamayla Apple Music'te dinleyebileceği tam ${targetCount} şarkılık özel bir playlist hazırla.
Mod: ${selectedMood}
Keşif stili: ${selectedStyle}
Dil tercihi: ${selectedLang}
${eraLine}
${note ? `Senaryo / özel talep: ${note}` : ""}
${favHint}
${avoidHint}
Gerçek, bilinen, tekrar etmeyen ve Apple Music'te bulunabilen şarkılar seç; playlist akışı (açılış, zirve, kapanış) uyumlu olsun.
Playlist adı (playlistTitle) klişe olmasın; seçtiğin şarkıların havasına ve kullanıcının moduna/senaryosuna özel, yaratıcı, özgün ve hafif esprili/şakalı bir Türkçe isim uydur (en fazla 4-5 kelime).${state.music.lastPlaylistTitle ? ` Önceki adı ("${state.music.lastPlaylistTitle}") tekrarlama.` : ""}
SADECE şu JSON formatında yanıt ver:
{"playlistTitle":"Özgün, yaratıcı ve hafif esprili Türkçe playlist adı","tracks":[{"title":"Şarkı Adı","artist":"Sanatçı","genre":"Tür","reason":"Bu senaryo/moda neden uyar (1 kısa cümle)"}]}`;

    const raw = await callGemini([{ text: prompt }], true, { preferLite: true });
    const parsed = extractJsonObject(raw);
    const list = Array.isArray(parsed) ? parsed : (parsed.tracks || []);
    if (!list.length) throw new Error("Şarkı listesi oluşturulamadı.");

    const slice = list.slice(0, targetCount);
    const enriched = [];

    for (let i = 0; i < slice.length; i += 2) {
      musicLoadingNote = `🎨 Albüm kapakları ve önizlemeler bağlanıyor (${Math.min(i + 2, slice.length)}/${slice.length})...`;
      renderMuzik();
      const batch = slice.slice(i, i + 2);
      const resBatch = await Promise.all(batch.map(async t => {
        const am = await enrichTrackWithAppleMusic(t.title, t.artist);
        return {
          id: `${t.title}_${t.artist}`.toLowerCase().replace(/[^a-z0-9]/g, "_"),
          title: t.title,
          artist: t.artist,
          genre: t.genre || "",
          reason: t.reason || "",
          mood: selectedMood,
          ...am
        };
      }));
      enriched.push(...resBatch);
      if (i + 2 < slice.length) await sleep(180);
    }

    const plTitle = String(parsed?.playlistTitle || `${selectedMood} Mix`).trim();
    state.music.lastPlaylistTitle = plTitle;
    state.music.lastRecs = enriched;
    // Save into rolling 10-item playlist history
    state.music.history.unshift({
      id: `pl_${Date.now()}`,
      title: plTitle,
      mood: selectedMood,
      style: selectedStyle,
      lang: selectedLang,
      era: selectedEra,
      createdAt: new Date().toISOString(),
      tracks: enriched
    });
    if (state.music.history.length > 10) state.music.history = state.music.history.slice(0, 10);

    saveLocal();
    pushPersonalToCloud();
  } catch (e) {
    musicError = `Müzik önerisi alınamadı: ${e.message}`;
  } finally {
    musicLoading = false;
    musicLoadingNote = "";
    renderMuzik();
  }
}

export function generateSmartContextPlaylist() {
  const h = new Date().getHours();
  const timeMood = h < 11 ? "Sabah kahvesi ve güne taze başlangıç" : h < 17 ? "Öğleden sonra akıcı odak & enerji" : h < 22 ? "Akşamüstü rahatlama ve keyif" : "Gece geç saat dingin veya derin elektronik";
  const locs = state.weather?.locations || [];
  const curW = locs.find(l => l.id === state.weather?.selectedId) || locs[0];
  const wDesc = curW?.lastData?.current?.desc || "";
  const wTemp = curW?.lastData?.current?.temp;
  const weatherHint = wDesc ? `Hava şu an ${wDesc}${wTemp !== undefined ? ` (${wTemp}°C)` : ""}.` : "";
  const scenario = `${timeMood}. ${weatherHint} Bu atmosfere tam oturan bir akış kur.`.trim();
  const inp = document.getElementById("musicExtraNote");
  if (inp) inp.value = scenario;
  generateMusicRecommendations(scenario);
}

export function generateSimilarPlaylist(idx, mode = "kesfet") {
  const m = normalizeMode(mode);
  const track = getTracksForMode(m)[idx];
  if (!track) return;
  currentMuzikTab = "kesfet";
  ["kesfet", "favori", "ortak"].forEach(t => {
    document.getElementById("muzikTab-" + t)?.classList.toggle("active", currentMuzikTab === t);
  });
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
    const prompt = `"${state.music.lastPlaylistTitle || selectedMood}" playlisti için "${cur.artist} - ${cur.title}" yerine geçecek TEK BİR yeni gerçek şarkı öner (Mod: ${selectedMood}, Dil: ${selectedLang}, Dönem: ${selectedEra}).
Bunları KESİNLİKLE önerme: ${avoid}.
SADECE şu JSON ile yanıt ver: {"title":"Şarkı Adı","artist":"Sanatçı","genre":"Tür","reason":"1 kısa cümle"}`;
    const raw = await callGemini([{ text: prompt }], true, { preferLite: true });
    const t = extractJsonObject(raw);
    if (!t?.title || !t?.artist) throw new Error("Yeni şarkı alınamadı");
    const am = await enrichTrackWithAppleMusic(t.title, t.artist);
    state.music.lastRecs[idx] = {
      id: `${t.title}_${t.artist}`.toLowerCase().replace(/[^a-z0-9]/g, "_"),
      title: t.title,
      artist: t.artist,
      genre: t.genre || "",
      reason: t.reason || "",
      mood: selectedMood,
      ...am
    };
    saveLocal();
    pushPersonalToCloud();
    showToast(`🔄 "${t.title}" ile değiştirildi!`, { type: "success" });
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
  state.music.lastRecs.splice(idx, 1);
  if (playingIdx === idx && playingMode === "kesfet") stopPlaylistPreview();
  saveLocal();
  pushPersonalToCloud();
  showToast(`👎 "${track.title}" bir daha önerilmeyecek.`, { type: "info" });
  renderMuzik();
}

export function loadHistoryPlaylist(histId) {
  ensureMusicState();
  const item = state.music.history.find(h => h.id === histId);
  if (!item) return;
  stopPlaylistPreview();
  state.music.lastPlaylistTitle = item.title;
  state.music.lastRecs = Array.isArray(item.tracks) ? item.tracks : [];
  saveLocal();
  renderMuzik();
  showToast(`🕘 "${item.title}" yüklendi`, { type: "success" });
}

export function toggleFavoriteTrack(idx, mode = "kesfet") {
  ensureMusicState();
  const m = normalizeMode(mode);
  const list = getTracksForMode(m);
  const track = list[idx];
  if (!track) return;
  const existsIdx = state.music.favorites.findIndex(f => f.id === track.id);
  if (existsIdx >= 0) state.music.favorites.splice(existsIdx, 1);
  else state.music.favorites.unshift({ ...track, savedAt: Date.now() });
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
  const existsIdx = state.shared.couplePlaylist.findIndex(c => c.id === track.id);
  if (existsIdx >= 0) {
    state.shared.couplePlaylist.splice(existsIdx, 1);
    showToast(`💑 "${track.title}" ortak listeden çıkarıldı.`, { type: "info" });
  } else {
    state.shared.couplePlaylist.unshift({ ...track, addedBy: profileDisplayName(), addedAt: Date.now() });
    showToast(`💑 "${track.title}" ortak listeye eklendi!`, { type: "success" });
  }
  saveLocal();
  pushSharedToCloud();
  renderMuzik();
}

export async function sendTrackToPartner(idx, mode = "kesfet") {
  ensureMusicState();
  const m = normalizeMode(mode);
  const track = getTracksForMode(m)[idx];
  if (!track) return;
  const me = profileDisplayName();
  const partner = me === "Alperen" ? "Zeynep" : "Alperen";
  state.shared.musicShares.unshift({
    id: `ms_${Date.now()}`,
    track: { ...track },
    from: me,
    to: partner,
    ts: Date.now(),
    seen: false
  });
  if (state.shared.musicShares.length > 20) state.shared.musicShares = state.shared.musicShares.slice(0, 20);
  saveLocal();
  pushSharedToCloud();
  renderMuzik();
  await sendNtfy({
    title: `🎵 ${me} sana bir şarkı gönderdi!`,
    message: `${track.artist} - ${track.title}`,
    priority: 3,
    tags: ["musical_note"]
  }).catch(() => {});
  showToast(`💌 "${track.title}" ${partner}'e gönderildi!`, { type: "success" });
}

function markIncomingSharesSeen() {
  ensureMusicState();
  const me = profileDisplayName();
  let changed = false;
  state.shared.musicShares.forEach(s => {
    if (s.to === me && !s.seen) { s.seen = true; changed = true; }
  });
  if (changed) { saveLocal(); pushSharedToCloud(); }
}

export function dismissMusicShare(shareId) {
  ensureMusicState();
  state.shared.musicShares = state.shared.musicShares.filter(s => s.id !== shareId);
  saveLocal();
  pushSharedToCloud();
  renderMuzik();
}

function renderPlaylistView(tracks, mode = "kesfet") {
  const m = normalizeMode(mode);
  const title = m === "favori"
    ? "⭐ Kayıtlı Favorilerim"
    : m === "ortak"
      ? "💑 Alperen & Zeynep Mix"
      : (state.music.lastPlaylistTitle || `🎧 ${selectedMood} Playlist`);
  const approxMin = Math.max(3, Math.round(tracks.reduce((s, t) => s + (t.durationMs || 210000), 0) / 60000));
  const coverMosaic = tracks.map(t => t.artwork).filter(Boolean).slice(0, 4);
  const activeTrack = playingIdx >= 0 && playingMode === m ? tracks[playingIdx] : null;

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
          <div style="font-weight:800;font-size:15px;line-height:1.25;">${escapeHtml(title)}</div>
          <div class="muted" style="font-size:11.5px;margin-top:3px;">${tracks.length} şarkı • ~${approxMin} dk</div>
          <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">
            <button class="btn btn-xs btn-music" onclick="togglePlaylistPreview('${m}')">
              ${isPlayingAudio && playingMode === m ? "⏸ Duraklat" : "▶️ Sırayla Dinle"}
            </button>
            <button class="btn btn-xs btn-purple" onclick="exportToAppleMusicShortcut('${m}')">🍎 Apple Music'e Aktar</button>
            <button class="btn btn-xs btn-ghost" onclick="copyMusicPlaylist('${m}')">📋</button>
          </div>
        </div>
      </div>

      ${activeTrack ? `
        <div style="padding:8px 10px;border-radius:12px;background:linear-gradient(135deg,rgba(236,72,153,0.18),rgba(139,92,246,0.16));border:1px solid rgba(236,72,153,0.35);margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <div style="flex:1;min-width:0;">
              <div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">🔊 ${playingIdx + 1}. ${escapeHtml(activeTrack.title)}</div>
              <div class="muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(activeTrack.artist)} • <span id="musicPreviewTime">0:00 / 0:30</span></div>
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

      <div style="display:flex;flex-direction:column;">
        ${tracks.map((t, idx) => {
          const isFav = state.music.favorites.some(f => f.id === t.id);
          const isCouple = state.shared.couplePlaylist.some(c => c.id === t.id);
          const isNow = playingIdx === idx && playingMode === m;
          const isReplacing = m === "kesfet" && replacingIdx === idx;
          return `
            <div style="padding:9px 4px;border-top:1px solid rgba(255,255,255,0.06);${isNow ? "background:rgba(236,72,153,0.1);border-radius:10px;padding-left:6px;padding-right:6px;" : ""}">
              <div style="display:flex;align-items:center;gap:9px;">
                <div style="width:18px;text-align:center;font-size:11.5px;font-weight:700;color:${isNow ? "#f472b6" : "#94a3b8"};flex-shrink:0;">
                  ${isNow && isPlayingAudio ? "🔊" : idx + 1}
                </div>
                <div onclick="playTrackPreview(${idx},'${m}')" style="position:relative;width:42px;height:42px;border-radius:8px;overflow:hidden;flex-shrink:0;cursor:pointer;background:rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:center;">
                  ${t.artwork ? `<img src="${escapeHtml(t.artwork)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;" />` : "🎵"}
                  ${t.previewUrl ? `<span style="position:absolute;inset:0;background:rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;font-size:12px;">${isNow && isPlayingAudio ? "⏸" : "▶"}</span>` : ""}
                </div>
                <div style="flex:1;min-width:0;cursor:pointer;" onclick="playTrackPreview(${idx},'${m}')">
                  <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:${isNow ? "#fbcfe8" : "inherit"};">${escapeHtml(t.title)}</div>
                  <div class="muted" style="font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.artist)}${t.genre ? ` • ${escapeHtml(t.genre)}` : ""}${t.addedBy ? ` • ${escapeHtml(t.addedBy)}` : ""}</div>
                  ${t.reason ? `<div class="muted" style="font-size:10.5px;opacity:0.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.reason)}</div>` : ""}
                </div>
                <a href="${escapeHtml(t.appleUrl || "#")}" target="_blank" rel="noopener" class="btn btn-xs btn-music" style="text-decoration:none;padding:5px 8px;flex-shrink:0;" title="Apple Music'te Aç">🍎</a>
                <button class="btn btn-xs ${isFav ? "btn-amber" : "btn-ghost"}" style="padding:5px 7px;flex-shrink:0;" onclick="toggleFavoriteTrack(${idx},'${m}')" title="Favorile">${isFav ? "★" : "☆"}</button>
              </div>
              <div style="display:flex;gap:5px;margin-top:6px;padding-left:27px;flex-wrap:wrap;">
                <button class="btn btn-xs ${isCouple ? "btn-rose" : "btn-ghost"}" style="font-size:10.5px;padding:3px 7px;" onclick="toggleCoupleTrack(${idx},'${m}')">${isCouple ? "💑 Ortakta" : "💑 Ortak"}</button>
                <button class="btn btn-xs btn-ghost" style="font-size:10.5px;padding:3px 7px;" onclick="sendTrackToPartner(${idx},'${m}')">💌 Gönder</button>
                <button class="btn btn-xs btn-ghost" style="font-size:10.5px;padding:3px 7px;" onclick="generateSimilarPlaylist(${idx},'${m}')">🎯 Benzeri</button>
                ${m === "kesfet" ? `<button class="btn btn-xs btn-ghost" style="font-size:10.5px;padding:3px 7px;" onclick="replaceMusicTrack(${idx})" ${isReplacing ? "disabled" : ""}>${isReplacing ? "⏳" : "🔄 Değiştir"}</button>` : ""}
                ${m === "kesfet" ? `<button class="btn btn-xs btn-ghost" style="font-size:10.5px;padding:3px 7px;" onclick="dislikeMusicTrack(${idx})">👎</button>` : ""}
              </div>
            </div>`;
        }).join("")}
      </div>
    </div>`;
}

export function renderMuzik() {
  const box = document.getElementById("muzik-content");
  if (!box) return;
  ensureMusicState();

  const me = profileDisplayName();
  const unreadShares = state.shared.musicShares.filter(s => s.to === me && !s.seen).length;
  const ortakBtn = document.getElementById("muzikTab-ortak");
  if (ortakBtn) ortakBtn.textContent = unreadShares ? `💑 İkimiz (${unreadShares})` : "💑 İkimiz";

  if (currentMuzikTab === "kesfet") {
    const recs = state.music.lastRecs || [];
    const hist = state.music.history || [];
    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;font-size:15px;">🎵 Moduna Göre AI Playlist</div>
          <button class="btn btn-xs btn-cyan" onclick="generateSmartContextPlaylist()" ${musicLoading ? "disabled" : ""}>✨ Hava & Saate Göre</button>
        </div>

        <div class="muted" style="margin-bottom:6px;">Şu anki modun ne?</div>
        <div class="chip-wrap">
          ${MOODS.map(m => `<div class="chip ${selectedMood === m.id ? 'active-rose' : ''}" onclick="setMusicMood('${m.id}')">${m.icon} ${m.label}</div>`).join("")}
        </div>

        <div class="muted" style="margin-bottom:6px;">Keşif Stili & Dönem / Tempo</div>
        <div class="chip-wrap">
          ${STYLES.map(s => `<div class="chip ${selectedStyle === s ? 'active-purple' : ''}" onclick="setMusicStyle('${s}')">${s}</div>`).join("")}
        </div>
        <div class="chip-wrap">
          ${ERAS.map(e => `<div class="chip ${selectedEra === e ? 'active-cyan' : ''}" onclick="setMusicEra('${e}')">${e}</div>`).join("")}
        </div>

        <div class="muted" style="margin-bottom:6px;">Dil & Uzunluk</div>
        <div class="chip-wrap">
          ${LANGS.map(l => `<div class="chip ${selectedLang === l ? 'active' : ''}" onclick="setMusicLang('${l}')">${l}</div>`).join("")}
          ${[8, 12, 15].map(c => `<div class="chip ${selectedCount === c ? 'active-purple' : ''}" onclick="setMusicCount(${c})">🎧 ${c}</div>`).join("")}
        </div>

        <input id="musicExtraNote" placeholder="Senaryo / talep (örn. 2 saatlik gece sürüşü, Pazar kahvaltısı)..." />
        <button class="btn btn-music" onclick="generateMusicRecommendations()" ${musicLoading ? "disabled" : ""}>
          ${musicLoading ? (musicLoadingNote || "🤖 Playlist hazırlanıyor...") : `✨ ${selectedCount} Şarkılık Playlist Hazırla`}
        </button>
        ${musicError ? `<div class="muted" style="color:#fda4af;margin-top:8px;">⚠️ ${escapeHtml(musicError)}</div>` : ""}
      </div>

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
                </div>`).join("")}
            </div>
          </details>
        </div>` : ""}

      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;font-size:13px;">⚡ Sabit Çalma Listelerin</div>
          <button class="btn btn-xs btn-ghost" onclick="openSettings()">Link Ayarla</button>
        </div>
        <div class="grid-2" style="gap:8px;">
          <button class="btn btn-sm btn-ghost" onclick="openAppleMusic('gym')">🏋️ Salon Listem</button>
          <button class="btn btn-sm btn-ghost" onclick="openAppleMusic('volley')">🏐 Voleybol Listem</button>
        </div>
      </div>

      ${recs.length ? renderPlaylistView(recs, "kesfet") : `<div class="card muted">Modunu ve senaryonu yazıp butona dokunduğunda Gemini sana özel gerçek bir playlist hazırlar.</div>`}`;
  } else if (currentMuzikTab === "favori") {
    const favs = state.music.favorites || [];
    box.innerHTML = favs.length
      ? renderPlaylistView(favs, "favori")
      : `<div class="card muted">Henüz favori şarkı kaydetmedin. Mod Keşfi'nden beğendiklerini ☆ ile buraya ekleyebilirsin.</div>`;
  } else {
    const incoming = state.shared.musicShares.filter(s => s.to === me);
    const couple = state.shared.couplePlaylist || [];
    box.innerHTML = `
      ${incoming.length ? `
        <div class="card" style="border-color:rgba(236,72,153,0.4);background:rgba(236,72,153,0.08);">
          <div style="font-weight:700;font-size:14px;margin-bottom:8px;">💌 Sana Gönderilen Şarkılar (${incoming.length})</div>
          ${incoming.map(s => `
            <div class="row" style="padding:7px 0;border-top:1px solid rgba(255,255,255,0.07);gap:8px;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(s.track?.title || "")}</div>
                <div class="muted" style="font-size:11.5px;">${escapeHtml(s.track?.artist || "")} • ${escapeHtml(s.from)} gönderdi</div>
              </div>
              <a href="${escapeHtml(s.track?.appleUrl || "#")}" target="_blank" rel="noopener" class="btn btn-xs btn-music" style="text-decoration:none;">🍎</a>
              <button class="btn btn-xs btn-ghost" onclick="dismissMusicShare('${escapeHtml(s.id)}')">✕</button>
            </div>`).join("")}
        </div>` : ""}
      ${couple.length
        ? renderPlaylistView(couple, "ortak")
        : `<div class="card muted">Ortak çalma listeniz henüz boş. Herhangi bir şarkının altındaki <b>💑 Ortak</b> butonuna basarak ikinizin ortak Apple Music listesini oluşturabilirsiniz.</div>`}`;
  }
}
