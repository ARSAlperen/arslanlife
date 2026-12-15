import { state, saveLocal, escapeHtml } from "./state.js?v=6.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=6.0";
import { pushPersonalToCloud } from "./firebase.js?v=6.0";
import { showToast, fetchWithTimeout } from "./ui.js?v=6.0";

let currentMuzikTab = "kesfet"; // "kesfet" | "favori"
let selectedMood = "Enerjik";
let selectedStyle = "Yeni Keşif";
let selectedLang = "Karışık";
let selectedCount = 12;
let musicLoading = false;
let musicLoadingNote = "";
let musicError = "";

// Sequential built-in Apple 30s preview player
let previewAudio = null;
let playingIdx = -1;
let playingFromFavs = false;
let isPlayingAudio = false;

const MOODS = [
  { id: "Enerjik", icon: "⚡", label: "Enerjik" },
  { id: "Odaklanma", icon: "🎯", label: "Odaklanma" },
  { id: "Sakin", icon: "🌙", label: "Sakin" },
  { id: "Antrenman", icon: "🏋️", label: "Antrenman" },
  { id: "Yolculuk", icon: "🚗", label: "Yolculuk" },
  { id: "Akşam / Chill", icon: "🍷", label: "Akşam / Chill" }
];

const STYLES = ["Popüler", "Klasik", "Yeni Keşif"];
const LANGS = ["Karışık", "Türkçe", "Yabancı"];

export function setMuzikTab(tab) {
  currentMuzikTab = tab;
  ["kesfet", "favori"].forEach(t => {
    const el = document.getElementById("muzikTab-" + t);
    if (el) el.classList.toggle("active", t === tab);
  });
  renderMuzik();
}

export function setMusicMood(m) { selectedMood = m; renderMuzik(); }
export function setMusicStyle(s) { selectedStyle = s; renderMuzik(); }
export function setMusicLang(l) { selectedLang = l; renderMuzik(); }
export function setMusicCount(c) { selectedCount = Number(c) || 12; renderMuzik(); }

export function copyMusicPlaylist() {
  const recs = state.music.lastRecs || [];
  if (!recs.length) return;
  const title = state.music.lastPlaylistTitle || `ArslanLife • ${selectedMood}`;
  const txt = `🎵 ${title} (${recs.length} şarkı):\n` + recs.map((t, i) => `${i + 1}. ${t.artist} - ${t.title}`).join("\n");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => showToast("📋 Playlist metni kopyalandı!", { type: "success" })).catch(() => {});
  }
}

export async function exportToAppleMusicShortcut() {
  const recs = state.music.lastRecs || [];
  if (!recs.length) { showToast("Önce bir playlist oluştur.", { type: "error" }); return; }
  if (appleExportBusy) return;
  appleExportBusy = true;
  renderMuzik();
  showToast("🔍 Şarkılar Apple Music TR kataloğunda doğrulanıyor...", { type: "info", duration: 3000 });

  const matchedLines = [];
  const missing = [];
  let apiRespondedCount = 0;

  try {
    for (let i = 0; i < recs.length; i++) {
      const t = recs[i];
      const rawLine = `${t.artist} - ${t.title}`.trim();
      const rawSearch = `${t.artist} ${t.title}`.trim();

      if (t.matchedInTR && t.matchedTitle && t.matchedArtist) {
        apiRespondedCount++;
        matchedLines.push(rawLine);
        continue;
      }

      const res = await queryItunesJsonp(rawSearch, "tr", 6000);
      if (res.ok) apiRespondedCount++;
      if (res.hit && res.hit.trackName && res.hit.artistName) {
        t.matchedInTR = true;
        t.matchedTitle = res.hit.trackName;
        t.matchedArtist = res.hit.artistName;
        if (!t.artwork && (res.hit.artworkUrl100 || res.hit.artworkUrl60)) {
          t.artwork = (res.hit.artworkUrl100 || res.hit.artworkUrl60).replace(/100x100bb|60x60bb/i, "200x200bb");
        }
        if (!t.previewUrl && res.hit.previewUrl) t.previewUrl = res.hit.previewUrl;
        matchedLines.push(rawLine);
      } else {
        t.matchedInTR = false;
        missing.push({
          title: t.title || "",
          artist: t.artist || "",
          searchUrl: `https://music.apple.com/tr/search?term=${encodeURIComponent(rawSearch)}`
        });
      }
      if (i + 1 < recs.length) await sleep(160);
    }
  } finally {
    appleExportBusy = false;
  }

  // Fallback: if Apple API did not respond at all (network/block), still export all tracks
  if (apiRespondedCount === 0) {
    lastAppleExportReport = { matchedCount: 0, totalCount: recs.length, missing: [], apiBlocked: true };
    renderMuzik();
    const plTitle = (state.music.lastTitle || "ArslanLife Playlist").replace(/[\r\n]+/g, " ").trim();
    const allLines = [plTitle, ...recs.map(t => `${t.artist} - ${t.title}`)].join("\n");
    try { await navigator.clipboard.writeText(allLines); } catch {}
    showToast("🍎 Doğrulama servisi yanıt vermedi — 12 şarkının tamamı Kestirme'ye gönderiliyor...", { type: "info", duration: 3500 });
    setTimeout(() => { window.location.href = `shortcuts://run-shortcut?name=${encodeURIComponent("ArslanLife Playlist")}`; }, 300);
    return;
  }

  lastAppleExportReport = {
    matchedCount: matchedLines.length,
    totalCount: recs.length,
    missing
  };
  saveLocal();
  renderMuzik();

  const plTitle = (state.music.lastTitle || "ArslanLife Playlist").replace(/[\r\n]+/g, " ").trim();
  const linesToCopy = matchedLines.length ? matchedLines : recs.map(t => `${t.artist} - ${t.title}`);
  try {
    await navigator.clipboard.writeText([plTitle, ...linesToCopy].join("\n"));
  } catch {}
  const msg = missing.length
    ? `🍎 ${matchedLines.length}/${recs.length} şarkı doğrulandı (${missing.length} eksik ekranda listelendi), Kestirme açılıyor...`
    : `🍎 ${matchedLines.length}/${recs.length} şarkının tamamı doğrulandı, Kestirme açılıyor...`;
  showToast(msg, { type: "success", duration: 4000 });
  const shortcutUrl = `shortcuts://run-shortcut?name=${encodeURIComponent("ArslanLife Playlist")}`;
  setTimeout(() => { window.location.href = shortcutUrl; }, 300);
}

// ================= SEQUENTIAL PREVIEW PLAYER =================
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

export function playTrackPreview(idx, fromFavs = false) {
  const list = fromFavs ? (state.music.favorites || []) : (state.music.lastRecs || []);
  const track = list[idx];
  if (!track) return;
  const audio = ensurePreviewAudio();

  if (playingIdx === idx && playingFromFavs === fromFavs && isPlayingAudio) {
    audio.pause();
    return;
  }
  if (!track.previewUrl) {
    showToast(`"${track.title}" için 30sn önizleme yok; 🍎 ile Apple Music'te açabilirsin.`, { type: "info" });
    return;
  }
  playingIdx = idx;
  playingFromFavs = fromFavs;
  audio.src = track.previewUrl;
  audio.play().catch(() => {
    showToast("Önizleme başlatılamadı; tekrar dokun.", { type: "error" });
  });
  renderMuzik();
}

export function togglePlaylistPreview(fromFavs = false) {
  const list = fromFavs ? (state.music.favorites || []) : (state.music.lastRecs || []);
  if (!list.length) return;
  if (isPlayingAudio && playingFromFavs === fromFavs) {
    previewAudio?.pause();
    return;
  }
  if (playingIdx >= 0 && playingFromFavs === fromFavs && previewAudio?.src) {
    previewAudio.play().catch(() => {});
    return;
  }
  const firstIdx = list.findIndex(t => t && t.previewUrl);
  if (firstIdx < 0) {
    showToast("Bu listedeki şarkılar için önizleme bulunamadı.", { type: "info" });
    return;
  }
  playTrackPreview(firstIdx, fromFavs);
}

export function stepPlaylistPreview(delta) {
  const list = playingFromFavs ? (state.music.favorites || []) : (state.music.lastRecs || []);
  if (!list.length) { stopPlaylistPreview(); return; }
  let next = playingIdx + delta;
  while (next >= 0 && next < list.length && !list[next]?.previewUrl) {
    next += delta > 0 ? 1 : -1;
  }
  if (next < 0 || next >= list.length) {
    stopPlaylistPreview();
    return;
  }
  playTrackPreview(next, playingFromFavs);
}

// ================= RATE-LIMIT-SAFE APPLE MUSIC ENRICHMENT =================
let lastAppleExportReport = null; // { matchedCount, totalCount, missing: [{ title, artist, searchUrl }] }
let appleExportBusy = false;

function cleanForItunesSearch(artist, title) {
  const cleanArtist = String(artist || "")
    .replace(/\b(feat\.?|ft\.?|featuring|with)\b.*$/i, "")
    .replace(/[&,+].*$/, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/[\-–—]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const cleanTitle = String(title || "")
    .replace(/\([^)]*\)/g, "")
    .replace(/\b(feat\.?|ft\.?|featuring)\b.*$/i, "")
    .replace(/[\-–—]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return { cleanArtist, cleanTitle };
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

let _itunesJsonpSeq = 0;
function queryItunesJsonp(term, country, timeoutMs = 6500) {
  return new Promise((resolve) => {
    // Alphanumeric callback name starting with a letter (Apple rejects leading underscores)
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
    const timer = setTimeout(() => cleanup({ ok: false, hit: null, err: "timeout" }), timeoutMs);
    window[cbName] = (data) => {
      const results = Array.isArray(data?.results) ? data.results : [];
      const hit = results.find(x => x.trackViewUrl) || results[0] || null;
      cleanup({ ok: true, hit, err: "" });
    };
    script.onerror = () => cleanup({ ok: false, hit: null, err: "script_error" });
    const q = encodeURIComponent(term).replace(/%20/g, "+");
    script.src = `https://itunes.apple.com/search?term=${q}&country=${country}&media=music&entity=song&limit=3&callback=${cbName}`;
    (document.body || document.head).appendChild(script);
  });
}

async function queryItunes(term, country) {
  const res = await queryItunesJsonp(term, country, 6500);
  return res.hit;
}

async function enrichTrackWithAppleMusic(title, artist) {
  const rawTerm = `${artist} ${title}`.trim();
  const fallbackUrl = `https://music.apple.com/tr/search?term=${encodeURIComponent(rawTerm)}`;
  try {
    const resTr = await queryItunesJsonp(rawTerm, "tr");
    const hitTr = resTr.hit;
    const hit = hitTr || (await queryItunesJsonp(rawTerm, "us")).hit;
    if (hit) {
      const art = (hit.artworkUrl100 || hit.artworkUrl60 || "").replace(/100x100bb|60x60bb/i, "200x200bb");
      const directUrl = hit.trackViewUrl || (hit.trackId ? `https://music.apple.com/tr/song/${hit.trackId}` : fallbackUrl);
      return {
        artwork: art,
        appleUrl: directUrl,
        directMatch: Boolean(hit.trackViewUrl || hit.trackId),
        matchedInTR: Boolean(hitTr),
        matchedTitle: (hitTr || hit).trackName || "",
        matchedArtist: (hitTr || hit).artistName || "",
        album: hit.collectionName || "",
        previewUrl: hit.previewUrl || "",
        durationMs: Number(hit.trackTimeMillis) || 210000
      };
    }
  } catch {}
  return { artwork: "", appleUrl: fallbackUrl, directMatch: false, matchedInTR: false, matchedTitle: "", matchedArtist: "", album: "", previewUrl: "", durationMs: 210000 };
}

export async function generateMusicRecommendations() {
  if (!state.config.geminiKey) {
    musicError = "AI Müzik önerisi için Ayarlar'dan Gemini API anahtarını ekle.";
    renderMuzik();
    return;
  }
  const note = (document.getElementById("musicExtraNote")?.value || "").trim();
  stopPlaylistPreview();
  musicError = "";
  musicLoading = true;
  musicLoadingNote = "🤖 Gemini playlist akışını kuruyor...";
  renderMuzik();

  try {
    const targetCount = Math.min(15, Math.max(8, Number(selectedCount) || 12));
    const prompt = `Kullanıcının o anki ruh hali, senaryosu ve talebine göre akıcı bir sıralamayla Apple Music'te dinleyebileceği tam ${targetCount} şarkılık özel bir playlist hazırla.
Mod: ${selectedMood}
Keşif stili: ${selectedStyle}
Dil tercihi: ${selectedLang}
${note ? `Senaryo / özel talep: ${note}` : ""}
Gerçek, bilinen, tekrar etmeyen ve Apple Music'te bulunabilen şarkılar seç; playlist akışı (açılış, zirve, kapanış) uyumlu olsun.
Playlist adı (playlistTitle) klişe olmasın; seçtiğin şarkıların havasına ve kullanıcının moduna/senaryosuna özel, yaratıcı, özgün ve hafif esprili/şakalı bir Türkçe isim uydur (ör. "Trafikte Sabır Taşı Çatlatmayan Synth", "Kahve Yetmeyince Devreye Girenler", "Gece 2 Balkon Felsefesi" gibi; en fazla 4-5 kelime).${state.music.lastTitle ? ` Önceki adı ("${state.music.lastTitle}") tekrarlama.` : ""}
SADECE şu JSON formatında yanıt ver:
{"playlistTitle":"Özgün, yaratıcı ve hafif esprili Türkçe playlist adı","tracks":[{"title":"Şarkı Adı","artist":"Sanatçı","genre":"Tür","reason":"Bu senaryo/moda neden uyar (1 kısa cümle)"}]}`;

    const raw = await callGemini([{ text: prompt }], true);
    const parsed = extractJsonObject(raw);
    const list = Array.isArray(parsed) ? parsed : (parsed.tracks || []);
    if (!list.length) throw new Error("Şarkı listesi oluşturulamadı.");

    const slice = list.slice(0, targetCount);
    const enriched = [];

    // Gentle 2-by-2 batching with 260ms spacing so Apple iTunes API never rate-limits us!
    for (let i = 0; i < slice.length; i += 2) {
      musicLoadingNote = `🍎 Apple Music linkleri ve kapaklar bağlanıyor (${Math.min(i + 2, slice.length)}/${slice.length})...`;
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
      if (i + 2 < slice.length) await sleep(260);
    }

    state.music.lastPlaylistTitle = String(parsed?.playlistTitle || `${selectedMood} Mix`).trim();
    state.music.lastRecs = enriched;
    saveLocal();
    pushPersonalToCloud();
  } catch (e) {
    musicError = "Müzik önerisi alınamadı: " + (e.message || "bağlantı hatası");
  } finally {
    musicLoading = false;
    musicLoadingNote = "";
    renderMuzik();
  }
}

export function toggleFavoriteTrack(idx, fromFavs = false) {
  const list = fromFavs ? state.music.favorites : state.music.lastRecs;
  const track = list[idx];
  if (!track) return;
  const existsIdx = state.music.favorites.findIndex(f => f.id === track.id);
  if (existsIdx >= 0) state.music.favorites.splice(existsIdx, 1);
  else state.music.favorites.unshift({ ...track, savedAt: Date.now() });
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
}

function renderPlaylistView(tracks, fromFavs = false) {
  const title = fromFavs
    ? "⭐ Favori Şarkılarım"
    : (state.music.lastPlaylistTitle || `🎧 ${selectedMood} Playlist`);
  const totalMin = Math.max(1, Math.round(tracks.reduce((s, t) => s + (Number(t.durationMs) || 210000), 0) / 60000));
  const collageArts = tracks.map(t => t.artwork).filter(Boolean).slice(0, 4);
  const directCount = tracks.filter(t => t.directMatch !== false && t.appleUrl && !t.appleUrl.includes("/search?")).length;
  const activeTrack = (playingIdx >= 0 && playingFromFavs === fromFavs) ? tracks[playingIdx] : null;

  const collageHtml = collageArts.length >= 4
    ? `<div style="width:74px;height:74px;border-radius:12px;overflow:hidden;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;flex-shrink:0;box-shadow:0 8px 20px rgba(0,0,0,0.4);">
         ${collageArts.map(a => `<img src="${escapeHtml(a)}" style="width:100%;height:100%;object-fit:cover;display:block;" loading="lazy" />`).join("")}
       </div>`
    : collageArts[0]
      ? `<img src="${escapeHtml(collageArts[0])}" style="width:74px;height:74px;border-radius:12px;object-fit:cover;flex-shrink:0;box-shadow:0 8px 20px rgba(0,0,0,0.4);" />`
      : `<div style="width:74px;height:74px;border-radius:12px;background:linear-gradient(135deg,#ec4899,#8b5cf6);display:flex;align-items:center;justify-content:center;font-size:30px;flex-shrink:0;">🎧</div>`;

  return `
    <div class="card" style="padding:14px;">
      <div style="display:flex;gap:12px;align-items:center;margin-bottom:12px;">
        ${collageHtml}
        <div style="flex:1;min-width:0;">
          <div style="font-weight:800;font-size:15.5px;line-height:1.25;">${escapeHtml(title)}</div>
          <div class="muted" style="font-size:12px;margin-top:3px;">${tracks.length} şarkı • ~${totalMin} dk${directCount ? ` • 🍎 ${directCount}/${tracks.length} direkt link` : ""}</div>
          <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">
            <button class="btn btn-xs btn-music" onclick="togglePlaylistPreview(${fromFavs})">
              ${isPlayingAudio && playingFromFavs === fromFavs ? "⏸ Duraklat" : "▶️ Sırayla Dinle"}
            </button>
            ${!fromFavs ? `<button class="btn btn-xs btn-purple" onclick="exportToAppleMusicShortcut()" ${appleExportBusy ? "disabled" : ""}>${appleExportBusy ? "🔍 Doğrulanıyor..." : "🍎 Apple Music'e Aktar"}</button>` : ""}
            ${!fromFavs ? `<button class="btn btn-xs btn-ghost" onclick="copyMusicPlaylist()">📋</button>` : ""}
          </div>
        </div>
      </div>

      ${!fromFavs && lastAppleExportReport ? `
        <div style="margin-bottom:10px;padding:10px 12px;border-radius:12px;background:${lastAppleExportReport.missing.length ? "rgba(245,158,11,0.10)" : "rgba(16,185,129,0.10)"};border:1px solid ${lastAppleExportReport.missing.length ? "rgba(245,158,11,0.38)" : "rgba(16,185,129,0.38)"};font-size:12px;">
          <div style="font-weight:700;color:${(lastAppleExportReport.missing.length || lastAppleExportReport.apiBlocked) ? "#fcd34d" : "#6ee7b7"};">
            ${lastAppleExportReport.apiBlocked
              ? `⚠️ Tarayıcıdan Apple iTunes ön-doğrulamasına ulaşılamadı — ${lastAppleExportReport.totalCount} şarkının tamamı doğrudan Kestirme'ye gönderildi.`
              : lastAppleExportReport.missing.length
                ? `🍎 ${lastAppleExportReport.matchedCount}/${lastAppleExportReport.totalCount} şarkı Apple Music'e aktarıldı • ${lastAppleExportReport.missing.length} şarkı TR kataloğunda bulunamadı`
                : `✅ ${lastAppleExportReport.matchedCount}/${lastAppleExportReport.totalCount} şarkının tamamı Apple Music TR'de doğrulandı ve aktarıldı!`}
          </div>
          ${lastAppleExportReport.missing.length ? `
            <div style="margin-top:6px;display:flex;flex-direction:column;gap:5px;">
              ${lastAppleExportReport.missing.map(m => `
                <div class="row" style="gap:8px;padding:4px 0;border-top:1px solid rgba(255,255,255,0.06);">
                  <span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">❌ <b>${escapeHtml(m.title)}</b> — ${escapeHtml(m.artist)}</span>
                  <a href="${escapeHtml(m.searchUrl)}" target="_blank" rel="noopener" class="btn btn-xs btn-ghost" style="text-decoration:none;white-space:nowrap;">🔍 Ara</a>
                </div>`).join("")}
            </div>` : ""}
        </div>` : ""}

      ${activeTrack ? `
        <div style="display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:linear-gradient(135deg,rgba(236,72,153,0.18),rgba(139,92,246,0.16));border:1px solid rgba(236,72,153,0.35);margin-bottom:10px;">
          <div style="flex:1;min-width:0;">
            <div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">🔊 ${playingIdx + 1}. ${escapeHtml(activeTrack.title)}</div>
            <div class="muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(activeTrack.artist)} • 30sn Apple önizleme</div>
          </div>
          <button class="btn btn-xs btn-ghost" onclick="stepPlaylistPreview(-1)">⏮</button>
          <button class="btn btn-xs btn-music" onclick="togglePlaylistPreview(${fromFavs})">${isPlayingAudio ? "⏸" : "▶️"}</button>
          <button class="btn btn-xs btn-ghost" onclick="stepPlaylistPreview(1)">⏭</button>
          <button class="btn btn-xs btn-ghost" onclick="stopPlaylistPreview()">✕</button>
        </div>` : ""}

      <div style="display:flex;flex-direction:column;">
        ${tracks.map((t, idx) => {
          const isFav = state.music.favorites.some(f => f.id === t.id);
          const isNow = playingIdx === idx && playingFromFavs === fromFavs;
          return `
            <div style="display:flex;align-items:center;gap:9px;padding:8px 4px;border-top:1px solid rgba(255,255,255,0.06);${isNow ? "background:rgba(236,72,153,0.1);border-radius:10px;padding-left:6px;padding-right:6px;" : ""}">
              <div style="width:18px;text-align:center;font-size:11.5px;font-weight:700;color:${isNow ? "#f472b6" : "#94a3b8"};flex-shrink:0;">
                ${isNow && isPlayingAudio ? "🔊" : idx + 1}
              </div>
              <div onclick="playTrackPreview(${idx},${fromFavs})" style="position:relative;width:40px;height:40px;border-radius:8px;overflow:hidden;flex-shrink:0;cursor:pointer;background:rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:center;">
                ${t.artwork ? `<img src="${escapeHtml(t.artwork)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;" />` : "🎵"}
                ${t.previewUrl ? `<span style="position:absolute;inset:0;background:rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;font-size:12px;">${isNow && isPlayingAudio ? "⏸" : "▶"}</span>` : ""}
              </div>
              <div style="flex:1;min-width:0;cursor:pointer;" onclick="playTrackPreview(${idx},${fromFavs})">
                <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:${isNow ? "#fbcfe8" : "inherit"};">${escapeHtml(t.title)}</div>
                <div class="muted" style="font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.artist)}${t.genre ? ` • ${escapeHtml(t.genre)}` : ""}</div>
                ${t.reason ? `<div class="muted" style="font-size:10.5px;opacity:0.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.reason)}</div>` : ""}
              </div>
              <a href="${escapeHtml(t.appleUrl)}" target="_blank" rel="noopener" class="btn btn-xs btn-music" style="text-decoration:none;padding:5px 8px;flex-shrink:0;" title="Apple Music'te Şarkıyı Aç">🍎</a>
              <button class="btn btn-xs ${isFav ? "btn-amber" : "btn-ghost"}" style="padding:5px 7px;flex-shrink:0;" onclick="toggleFavoriteTrack(${idx},${fromFavs})">${isFav ? "★" : "☆"}</button>
            </div>`;
        }).join("")}
      </div>

      ${!fromFavs ? `
        <details style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);">
          <summary class="muted" style="font-size:11.5px;cursor:pointer;">ℹ️ "Apple Music'e Aktar" 1 Kerelik iPhone Kestirmesi (30 sn)</summary>
          <div class="muted" style="font-size:11px;margin-top:6px;line-height:1.5;">
            iPhone <b>Kestirmeler</b> uygulamasında adı tam olarak <b>ArslanLife Playlist</b> olan yeni kestirme açıp şu 4 bloğu ekle:
            <ol style="padding-left:16px;margin:4px 0;">
              <li><b>Panoyu Al</b></li>
              <li><b>Metni Böl</b> (Ayırıcı: Yeni Satırlar)</li>
              <li><b>Her Biriyle Yinele</b> → içine <b>iTunes Store'da Ara</b> (Arama: <i>Tekrarlanan Öğe</i>, Öğe: 1)</li>
              <li>Döngü sonuna <b>Çalma Listesi Oluştur</b> (Ad: <i>ArslanLife</i>, Öğeler: <i>Yineleme Sonuçları</i>)</li>
            </ol>
            Sonra yukarıdaki <b>🍎 Apple Music'e Aktar</b> butonuna bastığında 12 şarkılık gerçek playlist doğrudan Apple Music kütüphanene kaydedilir!
          </div>
        </details>` : ""}
    </div>`;
}

export function renderMuzik() {
  const box = document.getElementById("muzik-content");
  if (!box) return;

  if (currentMuzikTab === "kesfet") {
    const recs = state.music.lastRecs || [];
    box.innerHTML = `
      <div class="card">
        <div style="font-weight:700;font-size:15px;margin-bottom:8px;">🎵 Moduna Göre AI Playlist</div>

        <div class="muted" style="margin-bottom:6px;">Şu anki modun ne?</div>
        <div class="chip-wrap">
          ${MOODS.map(m => `<div class="chip ${selectedMood === m.id ? 'active-rose' : ''}" onclick="setMusicMood('${m.id}')">${m.icon} ${m.label}</div>`).join("")}
        </div>

        <div class="muted" style="margin-bottom:6px;">Keşif Stili</div>
        <div class="chip-wrap">
          ${STYLES.map(s => `<div class="chip ${selectedStyle === s ? 'active-purple' : ''}" onclick="setMusicStyle('${s}')">${s}</div>`).join("")}
        </div>

        <div class="muted" style="margin-bottom:6px;">Dil Tercihi</div>
        <div class="chip-wrap">
          ${LANGS.map(l => `<div class="chip ${selectedLang === l ? 'active' : ''}" onclick="setMusicLang('${l}')">${l}</div>`).join("")}
        </div>

        <div class="muted" style="margin-bottom:6px;">Playlist Uzunluğu</div>
        <div class="chip-wrap">
          ${[8, 12, 15].map(c => `<div class="chip ${selectedCount === c ? 'active-purple' : ''}" onclick="setMusicCount(${c})">🎧 ${c} Şarkı</div>`).join("")}
        </div>

        <input id="musicExtraNote" placeholder="Senaryo / talep (örn. 2 saatlik gece sürüşü, Pazar kahvaltısı, 90'lar rock)..." />
        <button class="btn btn-music" onclick="generateMusicRecommendations()" ${musicLoading ? "disabled" : ""}>
          ${musicLoading ? (musicLoadingNote || "🤖 Playlist hazırlanıyor...") : `✨ ${selectedCount} Şarkılık Playlist Hazırla`}
        </button>
        ${musicError ? `<div class="muted" style="color:#fda4af;margin-top:8px;">⚠️ ${escapeHtml(musicError)}</div>` : ""}
      </div>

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

      ${recs.length ? renderPlaylistView(recs, false) : `<div class="card muted">Modunu ve senaryonu yazıp butona dokunduğunda Gemini sana özel 12–15 şarkılık gerçek bir playlist hazırlar.</div>`}`;
  } else {
    const favs = state.music.favorites || [];
    box.innerHTML = favs.length
      ? renderPlaylistView(favs, true)
      : `<div class="card muted">Henüz favori şarkı kaydetmedin. Mod Keşfi'nden beğendiklerini ☆ ile buraya ekleyebilirsin.</div>`;
  }
}
