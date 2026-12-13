import { state, saveLocal, escapeHtml } from "./state.js?v=4.8.2";
import { callGemini, extractJsonObject } from "./gemini.js?v=4.8.2";
import { pushPersonalToCloud } from "./firebase.js?v=4.8.2";
import { showToast, fetchWithTimeout } from "./ui.js?v=4.8.2";

let currentMuzikTab = "kesfet"; // "kesfet" | "favori"
let selectedMood = "Enerjik";
let selectedStyle = "Yeni Keşif";
let selectedLang = "Karışık";
let selectedCount = 12;
let musicLoading = false;
let musicError = "";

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
  const txt = `🎵 ArslanLife Playlist (${selectedMood} • ${recs.length} şarkı):\n` + recs.map((t, i) => `${i + 1}. ${t.artist} - ${t.title}`).join("\n");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => showToast("📋 Playlist metni kopyalandı!", { type: "success" })).catch(() => {});
  }
}

// Free iTunes Search API -> real artwork + direct Apple Music URL (zero API key needed!)
async function enrichTrackWithAppleMusic(title, artist) {
  const term = `${title} ${artist}`.trim();
  const fallbackUrl = `https://music.apple.com/tr/search?term=${encodeURIComponent(term)}`;
  try {
    const r = await fetchWithTimeout(
      `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=tr&media=music&entity=song&limit=1`
    );
    const data = await r.json();
    const hit = data.results?.[0];
    if (hit) {
      return {
        artwork: hit.artworkUrl100 || "",
        appleUrl: hit.trackViewUrl || hit.collectionViewUrl || fallbackUrl,
        album: hit.collectionName || "",
        previewUrl: hit.previewUrl || ""
      };
    }
  } catch {}
  return { artwork: "", appleUrl: fallbackUrl, album: "", previewUrl: "" };
}

export async function generateMusicRecommendations() {
  if (!state.config.geminiKey) {
    musicError = "AI Müzik önerisi için Ayarlar'dan Gemini API anahtarını ekle.";
    renderMuzik();
    return;
  }
  const note = (document.getElementById("musicExtraNote")?.value || "").trim();
  musicError = "";
  musicLoading = true;
  renderMuzik();

  try {
    const targetCount = Math.min(15, Math.max(8, Number(selectedCount) || 12));
    const prompt = `Kullanıcının o anki ruh hali, senaryosu ve talebine göre akıcı bir sıralamayla Apple Music'te dinleyebileceği tam ${targetCount} şarkılık özel bir playlist hazırla.
Mod: ${selectedMood}
Keşif stili: ${selectedStyle}
Dil tercihi: ${selectedLang}
${note ? `Senaryo / özel talep: ${note}` : ""}
Gerçek, bilinen, tekrar etmeyen ve Apple Music'te bulunabilen şarkılar seç; playlist akışı (açılış, zirve, kapanış) uyumlu olsun.
SADECE şu JSON formatında yanıt ver:
{"tracks":[{"title":"Şarkı Adı","artist":"Sanatçı","genre":"Tür","reason":"Bu senaryo/moda neden uyar (1 kısa cümle)"}]}`;

    const raw = await callGemini([{ text: prompt }], true);
    const parsed = extractJsonObject(raw);
    const list = Array.isArray(parsed) ? parsed : (parsed.tracks || []);
    if (!list.length) throw new Error("Şarkı listesi oluşturulamadı.");

    const enriched = await Promise.all(list.slice(0, targetCount).map(async t => {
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

    state.music.lastRecs = enriched;
    saveLocal();
    pushPersonalToCloud();
  } catch (e) {
    musicError = "Müzik önerisi alınamadı: " + (e.message || "bağlantı hatası");
  } finally {
    musicLoading = false;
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

function renderTrackCard(t, idx, fromFavs = false) {
  const isFav = state.music.favorites.some(f => f.id === t.id);
  return `
    <div class="card">
      <div style="display:flex;gap:12px;align-items:center;">
        ${t.artwork ? `<img class="album-art" src="${t.artwork}" alt="" />` : `<div class="album-art">🎵</div>`}
        <div style="flex:1;min-width:0;">
          <div style="font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.title)}</div>
          <div class="muted" style="margin-top:2px;">${escapeHtml(t.artist)}${t.genre ? ` • ${escapeHtml(t.genre)}` : ""}</div>
          ${t.reason ? `<div style="font-size:12px;color:#d1d5db;margin-top:4px;line-height:1.35;">${escapeHtml(t.reason)}</div>` : ""}
        </div>
      </div>
      <div style="display:flex;gap:6px;margin-top:10px;">
        <a href="${escapeHtml(t.appleUrl)}" target="_blank" class="btn btn-xs btn-music" style="flex:1;">🍎 Apple Music'te Aç</a>
        <button class="btn btn-xs ${isFav ? 'btn-amber' : 'btn-ghost'}" onclick="toggleFavoriteTrack(${idx},${fromFavs})">${isFav ? "★ Kayıtlı" : "☆ Kaydet"}</button>
      </div>
    </div>`;
}

export function renderMuzik() {
  const box = document.getElementById("muzik-content");
  if (!box) return;

  if (currentMuzikTab === "kesfet") {
    const recs = state.music.lastRecs || [];
    box.innerHTML = `
      <div class="card">
        <div style="font-weight:700;font-size:15px;margin-bottom:8px;">🎵 Moduna Göre AI Müzik Önerisi</div>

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
          ${musicLoading ? "🤖 Playlist hazırlanıyor..." : `✨ ${selectedCount} Şarkılık Playlist Hazırla`}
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

      ${recs.length ? `<div class="row" style="margin:6px 2px 8px;"><span class="muted" style="font-size:12px;">🎧 Son Playlist (${recs.length} şarkı)</span><button class="btn btn-xs btn-cyan" onclick="copyMusicPlaylist()">📋 Listeyi Kopyala</button></div>` + recs.map((t, i) => renderTrackCard(t, i, false)).join("") : `<div class="card muted">Modunu ve senaryonu yazıp butona dokunduğunda Gemini sana özel 12–15 şarkılık playlist hazırlar.</div>`}`;
  } else {
    const favs = state.music.favorites || [];
    box.innerHTML = favs.length
      ? favs.map((t, i) => renderTrackCard(t, i, true)).join("")
      : `<div class="card muted">Henüz favori şarkı kaydetmedin. Mod Keşfi'nden beğendiklerini ☆ Kaydet ile buraya ekleyebilirsin.</div>`;
  }
}
