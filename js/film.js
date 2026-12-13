import {
  state, saveLocal, profileDisplayName, partnerProfileId, escapeHtml
} from "./state.js?v=4.8.2";
import { callGemini, extractJsonObject } from "./gemini.js?v=4.8.2";
import { pushPersonalToCloud } from "./firebase.js?v=4.8.2";
import { showToast, fetchWithTimeout } from "./ui.js?v=4.8.2";

let currentFilmTab = "ara";
let filmRecMode = "joint";
let filmRecMood = "Tümü";
let filmListFilter = "Tümü";
let lastRecHtml = "";

export function getCurrentFilmTab() { return currentFilmTab; }

export function setFilmTab(tab) {
  currentFilmTab = tab;
  ["ara", "listem", "zevk", "oner"].forEach(t => {
    const el = document.getElementById("filmTab-" + t);
    if (el) el.classList.toggle("active", t === tab);
  });
  renderFilm();
  if (tab === "zevk" && getFilteredTasteDeck().length < 4) {
    loadTasteDeck();
  }
}

export function setFilmRecMode(mode) {
  filmRecMode = mode;
  lastRecHtml = "";
  renderFilm();
}

export function setFilmRecMood(mood) {
  filmRecMood = mood;
  renderFilm();
}

export function setFilmListFilter(f) {
  filmListFilter = f;
  renderFilm();
}

// ===== FAZ 3: TR YAYIN PLATFORMLARI & DİZİ SEZON/BÖLÜM BİLGİSİ =====
async function fetchTRProviders(mediaType, tmdbId) {
  if (!state.config.tmdbKey || !tmdbId || tmdbId > 1e11) return [];
  try {
    const r = await fetchWithTimeout(
      `https://api.themoviedb.org/3/${mediaType}/${tmdbId}/watch/providers?api_key=${encodeURIComponent(state.config.tmdbKey)}`
    );
    const data = await r.json();
    const tr = data.results?.TR;
    if (!tr) return [];
    const flat = (tr.flatrate || []).map(p => ({
      name: p.provider_name,
      logo: p.logo_path ? `https://image.tmdb.org/t/p/w45${p.logo_path}` : "",
      kind: "abonelik"
    }));
    const rent = !flat.length ? (tr.rent || tr.buy || []).slice(0, 2).map(p => ({
      name: p.provider_name,
      logo: p.logo_path ? `https://image.tmdb.org/t/p/w45${p.logo_path}` : "",
      kind: "kiralama"
    })) : [];
    const seen = new Set();
    return [...flat, ...rent].filter(p => {
      if (seen.has(p.name)) return false;
      seen.add(p.name);
      return true;
    }).slice(0, 5);
  } catch {
    return [];
  }
}

async function fetchTVDetails(tmdbId) {
  if (!state.config.tmdbKey || !tmdbId || tmdbId > 1e11) return null;
  try {
    const r = await fetchWithTimeout(
      `https://api.themoviedb.org/3/tv/${tmdbId}?api_key=${encodeURIComponent(state.config.tmdbKey)}&language=tr-TR`
    );
    const d = await r.json();
    const seasons = (d.seasons || [])
      .filter(s => s.season_number > 0)
      .map(s => ({ number: s.season_number, episodes: s.episode_count || 10 }));
    return {
      totalSeasons: d.number_of_seasons || seasons.length || 1,
      totalEpisodes: d.number_of_episodes || seasons.reduce((a, s) => a + s.episodes, 0) || 10,
      seasons
    };
  } catch {
    return null;
  }
}

function renderProvidersHtml(providers) {
  if (!Array.isArray(providers) || !providers.length) return "";
  return `<div class="provider-row">
    ${providers.map(p => `
      <span class="provider-pill" title="${p.kind === 'kiralama' ? 'Kiralama/Satın Alma' : 'Türkiye Abonelik'}">
        ${p.logo ? `<img src="${p.logo}" alt="" />` : "📺"}
        <span>${escapeHtml(p.name)}</span>
      </span>`).join("")}
  </div>`;
}

export async function refreshFilmMeta(idx) {
  const f = state.films[idx];
  if (!f || !state.config.tmdbKey) {
    showToast("TR platform ve dizi bilgisi için Ayarlar'dan TMDB API anahtarını ekle.", { type: "error" });
    return;
  }
  const providers = await fetchTRProviders(f.media_type || "movie", f.id);
  f.providers = providers;
  f.providersChecked = true;
  if (f.media_type === "tv") {
    const tv = await fetchTVDetails(f.id);
    if (tv) {
      f.progress = {
        season: f.progress?.season || 1,
        episode: f.progress?.episode || 1,
        totalSeasons: tv.totalSeasons,
        totalEpisodes: tv.totalEpisodes,
        seasons: tv.seasons
      };
    }
  }
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
}

export function stepTvProgress(idx, deltaEp = 0, deltaSeason = 0) {
  const f = state.films[idx];
  if (!f || f.media_type !== "tv") return;
  if (!f.progress) f.progress = { season: 1, episode: 1, totalSeasons: 1, totalEpisodes: 10, seasons: [] };
  const p = f.progress;
  let s = (p.season || 1) + deltaSeason;
  let e = (p.episode || 1) + deltaEp;

  if (deltaSeason !== 0) {
    s = Math.max(1, Math.min(p.totalSeasons || 99, s));
    e = 1;
  } else {
    const curSeasonInfo = (p.seasons || []).find(x => x.number === s);
    const maxEp = curSeasonInfo ? curSeasonInfo.episodes : 99;
    if (e > maxEp && s < (p.totalSeasons || 99)) {
      s++;
      e = 1;
    } else if (e < 1) {
      if (s > 1) {
        s--;
        const prevInfo = (p.seasons || []).find(x => x.number === s);
        e = prevInfo ? prevInfo.episodes : 1;
      } else {
        e = 1;
      }
    }
  }
  p.season = s;
  p.episode = e;
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
}

function calcWatchedEpisodes(p) {
  if (!p) return { watched: 0, total: 0, pct: 0 };
  const seasons = p.seasons || [];
  let watched = 0;
  if (seasons.length) {
    seasons.forEach(s => {
      if (s.number < p.season) watched += s.episodes;
      else if (s.number === p.season) watched += Math.min(p.episode, s.episodes);
    });
  } else {
    watched = ((p.season - 1) * 10) + p.episode;
  }
  const total = p.totalEpisodes || Math.max(watched, 1);
  return { watched, total, pct: Math.min(100, Math.round((watched / total) * 100)) };
}

export async function searchTMDB() {
  const q = document.getElementById("filmQuery").value.trim();
  if (!q) return;
  const resBox = document.getElementById("filmResults");
  if (!state.config.tmdbKey) {
    resBox.innerHTML = `<div class="card muted">TMDB API anahtarı girilmemiş. Ayarlar'dan ekle veya aşağıdan manuel kaydet.<br><br><button class="btn btn-sm" onclick="addFilmManualEncoded('${encodeURIComponent(q)}')">"${escapeHtml(q)}" Başlığını Manuel Ekle</button></div>`;
    return;
  }
  resBox.innerHTML = `<div class="card muted">TMDB'de aranıyor (TR yayın platformlarıyla)...</div>`;
  try {
    const r = await fetchWithTimeout(`https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(state.config.tmdbKey)}&language=tr-TR&query=${encodeURIComponent(q)}`);
    const data = await r.json();
    const items = (data.results || []).filter(x => x.media_type === "movie" || x.media_type === "tv").slice(0, 8);
    if (!items.length) { resBox.innerHTML = `<div class="card muted">Sonuç bulunamadı.</div>`; return; }

    // Fetch TR watch providers in parallel
    const providersList = await Promise.all(items.map(it => fetchTRProviders(it.media_type, it.id)));

    resBox.innerHTML = items.map((it, idx) => {
      const title = it.title || it.name;
      const year = (it.release_date || it.first_air_date || "").slice(0, 4);
      const poster = it.poster_path ? `https://image.tmdb.org/t/p/w200${it.poster_path}` : "";
      const providers = providersList[idx] || [];
      const payload = encodeURIComponent(JSON.stringify({
        id: it.id, media_type: it.media_type, title, year, poster,
        vote: it.vote_average ? it.vote_average.toFixed(1) : "-",
        providers, providersChecked: true
      }));
      return `
        <div class="card movie-card">
          ${poster ? `<img class="poster" src="${poster}" />` : `<div class="poster"></div>`}
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;">${escapeHtml(title)} <span class="muted">(${escapeHtml(year)})</span></div>
            <div class="muted" style="margin:4px 0;">⭐ ${it.vote_average ? it.vote_average.toFixed(1) : "-"} • ${it.media_type === "tv" ? "Dizi" : "Film"}</div>
            ${renderProvidersHtml(providers)}
            <div style="display:flex;gap:6px;margin-top:8px;">
              <button class="btn btn-sm btn-green" onclick="saveFilm('${payload}','izledim')">İzledim</button>
              <button class="btn btn-sm btn-ghost" onclick="saveFilm('${payload}','izleyecegim')">Listeme Al</button>
            </div>
          </div>
        </div>`;
    }).join("");
  } catch {
    resBox.innerHTML = `<div class="card muted">TMDB bağlantı hatası. Anahtarını kontrol et.</div>`;
  }
}

export function addFilmManualEncoded(encodedTitle) {
  const title = decodeURIComponent(encodedTitle);
  state.films.unshift({ id: Date.now(), media_type: "movie", title, year: "", poster: "", vote: "-", status: "izledim", myRate: 8 });
  saveLocal();
  pushPersonalToCloud();
  showToast("Listene eklendi!", { type: "success" });
}

export async function saveFilm(encoded, status) {
  const obj = JSON.parse(decodeURIComponent(encoded));
  if (state.films.some(f => f.id === obj.id || f.title.toLowerCase() === obj.title.toLowerCase())) {
    showToast(`"${obj.title}" zaten listende var.`);
    return;
  }
  const entry = { ...obj, status, myRate: status === "izledim" ? 4 : 0 };
  if (entry.media_type === "tv" && !entry.progress) {
    entry.progress = { season: 1, episode: 1, totalSeasons: 1, totalEpisodes: 10, seasons: [] };
  }
  state.films.unshift(entry);
  saveLocal();
  pushPersonalToCloud();
  showToast(`"${obj.title}" listene kaydedildi!`, { type: "success" });

  // Background enrich TR providers + TV seasons
  if (state.config.tmdbKey && entry.id < 1e11) {
    if (!entry.providersChecked) {
      entry.providers = await fetchTRProviders(entry.media_type || "movie", entry.id);
      entry.providersChecked = true;
    }
    if (entry.media_type === "tv") {
      const tv = await fetchTVDetails(entry.id);
      if (tv) entry.progress = { season: 1, episode: 1, ...tv };
    }
    saveLocal();
    pushPersonalToCloud();
    if (currentFilmTab === "listem") renderFilm();
  }
}

export function updateFilmRate(idx, rate) {
  if (!state.films[idx]) return;
  state.films[idx].myRate = Math.max(1, Math.min(5, Number(rate) || 0));
  if (state.films[idx].status !== "izledim") state.films[idx].status = "izledim";
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
}

export function toggleFilmStatus(idx) {
  state.films[idx].status = state.films[idx].status === "izledim" ? "izleyecegim" : "izledim";
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
}

export function removeFilm(idx) {
  const removed = state.films.splice(idx, 1)[0];
  if (!removed) return;
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
  showToast(`"${removed.title}" silindi.`, {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      state.films.splice(idx, 0, removed);
      saveLocal();
      pushPersonalToCloud();
      renderFilm();
    }
  });
}

async function enrichRecWithTMDB(title) {
  if (!state.config.tmdbKey) return null;
  try {
    const r = await fetchWithTimeout(`https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(state.config.tmdbKey)}&language=tr-TR&query=${encodeURIComponent(title)}`);
    const data = await r.json();
    const hit = (data.results || []).find(x => x.media_type === "movie" || x.media_type === "tv");
    if (!hit) return null;
    const providers = await fetchTRProviders(hit.media_type, hit.id);
    return {
      id: hit.id,
      media_type: hit.media_type,
      title: hit.title || hit.name,
      year: (hit.release_date || hit.first_air_date || "").slice(0, 4),
      poster: hit.poster_path ? `https://image.tmdb.org/t/p/w200${hit.poster_path}` : "",
      vote: hit.vote_average ? hit.vote_average.toFixed(1) : "-",
      providers,
      providersChecked: true
    };
  } catch { return null; }
}

function getMutualWatchlistOverlap() {
  const myWatch = state.films.filter(f => f.status === "izleyecegim");
  const partnerWatch = (state.partnerFilms || []).filter(f => f.status === "izleyecegim");
  return myWatch.filter(mf => partnerWatch.some(pf =>
    (mf.id && pf.id && mf.id === pf.id) || mf.title.toLowerCase() === pf.title.toLowerCase()
  ));
}

export async function getRecommendations() {
  const box = document.getElementById("recBox");
  if (!box) return;
  const myName = profileDisplayName(state.config.profile);
  const partnerName = profileDisplayName(partnerProfileId(state.config.profile));
  const myWatched = state.films.filter(f => f.status === "izledim");
  const myWant = state.films.filter(f => f.status === "izleyecegim");
  const partnerWatched = (state.partnerFilms || []).filter(f => f.status === "izledim");
  const partnerWant = (state.partnerFilms || []).filter(f => f.status === "izleyecegim");

  const isJoint = filmRecMode === "joint";
  if (!isJoint && !myWatched.length && !myWant.length) {
    box.innerHTML = `<div class="muted">Öneri alabilmek için önce kendi listene birkaç film veya dizi ekle.</div>`;
    return;
  }
  if (isJoint && !myWatched.length && !partnerWatched.length && !myWant.length && !partnerWant.length) {
    box.innerHTML = `<div class="muted">Ortak öneri için en az birinizin listesinde film/dizi olmalı.</div>`;
    return;
  }

  const moodNote = filmRecMood !== "Tümü" ? `Tercih edilen mod/filtre: ${filmRecMood}.` : "";
  const excludeTitles = [...new Set([
    ...myWatched.map(f => f.title),
    ...(isJoint ? partnerWatched.map(f => f.title) : [])
  ])];

  if (state.config.geminiKey) {
    box.innerHTML = `<div class="muted">🤖 Gemini ${isJoint ? `${myName} ve ${partnerName} profillerini harmanlıyor` : "izleme zevkini analiz ediyor"}...</div>`;
    try {
      let prompt = "";
      const fmtTaste = (list) => {
        const loved = list.filter(f => (f.myRate || 0) >= 4).map(f => `${f.title} (${f.myRate}/5⭐)`).slice(0, 25);
        const mid = list.filter(f => f.myRate === 3).map(f => f.title).slice(0, 12);
        const disliked = list.filter(f => f.myRate > 0 && f.myRate <= 2).map(f => `${f.title} (${f.myRate}/5⭐)`).slice(0, 15);
        return {
          loved: loved.join(", ") || "Henüz yok",
          mid: mid.join(", ") || "-",
          disliked: disliked.join(", ") || "-"
        };
      };
      const t1 = fmtTaste(myWatched);
      if (isJoint) {
        const t2 = fmtTaste(partnerWatched);
        const p1WantStr = myWant.map(f => f.title).slice(0, 15).join(", ") || "-";
        const p2WantStr = partnerWant.map(f => f.title).slice(0, 15).join(", ") || "-";

        prompt = `İki eş birlikte film veya dizi izlemek istiyor. İkisinin de 5 yıldızlı zevk profillerinin kesişiminde, ikisinin de keyif alacağı 5 adet yapım öner.
${myName} çok sevdikleri (4-5/5): ${t1.loved}
${myName} beğenmedikleri (1-2/5 - bunlara benzer önerme): ${t1.disliked}
${myName} izlemek istedikleri: ${p1WantStr}
${partnerName} çok sevdikleri (4-5/5): ${t2.loved}
${partnerName} beğenmedikleri (1-2/5 - bunlara benzer önerme): ${t2.disliked}
${partnerName} izlemek istedikleri: ${p2WantStr}
ASLA önerilmemesi gerekenler (en az biri zaten izledi): ${excludeTitles.slice(0, 80).join(", ") || "Yok"}
${moodNote}
SADECE şu JSON formatında yanıt ver:
{"recs":[{"title":"Orijinal veya yaygın adı","type":"Film veya Dizi","year":"2023","matchPct":94,"whyMe":"${myName} neden sever (1 kısa cümle)","whyPartner":"${partnerName} neden sever (1 kısa cümle)","summary":"Ortak çekicilik (1 kısa cümle)"}]}`;
      } else {
        const p1WantStr = myWant.map(f => f.title).slice(0, 15).join(", ") || "-";
        prompt = `Aşağıdaki 5 yıldızlı izleme zevk profilime göre bana 5 yeni film veya dizi öner.
Çok sevdiklerim (4-5/5): ${t1.loved}
Orta bulduklarım (3/5): ${t1.mid}
Beğenmediklerim (1-2/5 - bu tarzları önerme): ${t1.disliked}
İzlemek istediklerim: ${p1WantStr}
ASLA önerme: ${excludeTitles.slice(0, 80).join(", ")}
${moodNote}
SADECE şu JSON formatında yanıt ver:
{"recs":[{"title":"Orijinal veya yaygın adı","type":"Film veya Dizi","year":"2023","matchPct":95,"summary":"Neden bana uygun (1-2 net cümle)"}]}`;
      }

      const raw = await callGemini([{ text: prompt }], true);
      const parsed = extractJsonObject(raw);
      const recs = Array.isArray(parsed) ? parsed : (parsed.recs || []);
      if (!recs.length) throw new Error("Boş öneri");

      const enriched = await Promise.all(recs.slice(0, 5).map(async (r) => {
        const tmdb = await enrichRecWithTMDB(r.title);
        return { ...r, tmdb };
      }));

      const html = enriched.map(r => {
        const tmdb = r.tmdb;
        const poster = tmdb?.poster || "";
        const displayTitle = tmdb?.title || r.title;
        const displayYear = tmdb?.year || r.year || "";
        const payload = encodeURIComponent(JSON.stringify(tmdb || {
          id: Date.now() + Math.floor(Math.random() * 1000),
          media_type: (r.type || "").toLowerCase().includes("dizi") ? "tv" : "movie",
          title: displayTitle, year: displayYear, poster: "", vote: "-"
        }));
        return `
          <div class="rec-card">
            <div class="movie-card">
              ${poster ? `<img class="poster" src="${poster}" />` : `<div class="poster" style="display:flex;align-items:center;justify-content:center;font-size:22px;">🎬</div>`}
              <div style="flex:1;min-width:0;">
                <div class="row" style="align-items:flex-start;">
                  <div style="font-weight:700;font-size:15px;">${escapeHtml(displayTitle)} <span class="muted">(${escapeHtml(displayYear)})</span></div>
                  ${r.matchPct ? `<span class="badge green">%${r.matchPct}</span>` : ""}
                </div>
                <div class="muted" style="margin-top:3px;">${escapeHtml(r.type || (tmdb?.media_type === "tv" ? "Dizi" : "Film"))}${tmdb?.vote ? ` • TMDB ⭐ ${tmdb.vote}` : ""}</div>
                ${renderProvidersHtml(tmdb?.providers)}
                ${r.summary ? `<div style="font-size:12px;color:#e5e7eb;margin-top:6px;line-height:1.4;">${escapeHtml(r.summary)}</div>` : ""}
                <div style="display:flex;gap:6px;margin-top:8px;">
                  <button class="btn btn-xs btn-green" onclick="saveFilm('${payload}','izleyecegim')">+ Listeme Al</button>
                  <button class="btn btn-xs btn-ghost" onclick="saveFilm('${payload}','izledim')">İzledim</button>
                </div>
              </div>
            </div>
            ${isJoint && (r.whyMe || r.whyPartner) ? `
              <div class="rec-why">
                ${r.whyMe ? `<div><b style="color:#93c5fd;">${escapeHtml(myName)}:</b> ${escapeHtml(r.whyMe)}</div>` : ""}
                ${r.whyPartner ? `<div style="margin-top:4px;"><b style="color:#fda4af;">${escapeHtml(partnerName)}:</b> ${escapeHtml(r.whyPartner)}</div>` : ""}
              </div>` : ""}
          </div>`;
      }).join("");

      lastRecHtml = html;
      box.innerHTML = html;
      return;
    } catch (e) {
      console.warn("Gemini film rec error:", e);
      box.innerHTML = `<div class="muted">Gemini bağlantısında sorun oldu, TMDB önerilerine geçiliyor...</div>`;
    }
  }

  if (state.config.tmdbKey) {
    try {
      const seeds = [];
      if (myWatched.length) seeds.push(myWatched.slice().sort((a, b) => (b.myRate || 0) - (a.myRate || 0))[0]);
      if (isJoint && partnerWatched.length) seeds.push(partnerWatched.slice().sort((a, b) => (b.myRate || 0) - (a.myRate || 0))[0]);
      if (!seeds.length) {
        box.innerHTML = `<div class="muted">TMDB önerisi için en az 1 izlenen içerik gerekli.</div>`;
        return;
      }
      const excludeSet = new Set(excludeTitles.map(x => x.toLowerCase()));
      const pool = [];
      for (const seed of seeds) {
        const r = await fetchWithTimeout(`https://api.themoviedb.org/3/${seed.media_type || 'movie'}/${seed.id}/recommendations?api_key=${encodeURIComponent(state.config.tmdbKey)}&language=tr-TR`);
        const data = await r.json();
        (data.results || []).forEach(x => {
          const t = (x.title || x.name || "").toLowerCase();
          if (t && !excludeSet.has(t)) pool.push(x);
        });
      }
      const uniq = [];
      const seen = new Set();
      pool.forEach(x => { if (!seen.has(x.id)) { seen.add(x.id); uniq.push(x); } });
      const html = uniq.slice(0, 6).map(x => {
        const title = x.title || x.name;
        const year = (x.release_date || x.first_air_date || "").slice(0, 4);
        const poster = x.poster_path ? `https://image.tmdb.org/t/p/w200${x.poster_path}` : "";
        const payload = encodeURIComponent(JSON.stringify({ id: x.id, media_type: x.media_type || "movie", title, year, poster, vote: (x.vote_average || 0).toFixed(1) }));
        return `
          <div class="rec-card movie-card">
            ${poster ? `<img class="poster" src="${poster}" />` : `<div class="poster"></div>`}
            <div style="flex:1;">
              <div style="font-weight:700;">${escapeHtml(title)} <span class="muted">(${year})</span></div>
              <div class="muted" style="margin:4px 0;">TMDB ⭐ ${(x.vote_average || 0).toFixed(1)}</div>
              <button class="btn btn-xs btn-green" onclick="saveFilm('${payload}','izleyecegim')">+ Listeme Al</button>
            </div>
          </div>`;
      }).join("") || `<div class="muted">Uygun öneri bulunamadı.</div>`;
      lastRecHtml = html;
      box.innerHTML = html;
    } catch {
      box.innerHTML = `<div class="muted">TMDB önerisi alınamadı.</div>`;
    }
  } else {
    box.innerHTML = `<div class="muted">Öneri için Ayarlar'dan Gemini veya TMDB API anahtarını ekle.</div>`;
  }
}


// ===== v3.7: TINDER TARZI ZEVK PROFİLİ & HIZLI 5 YILDIZ PUANLAMA =====
const FALLBACK_TASTE_TITLES = [
  { id: 27205, title: "Başlangıç (Inception)", year: "2010", media_type: "movie", vote: "8.4", overview: "Rüyaların içine girip fikir çalan profesyonel bir hırsızın zihin bükücü son görevi." },
  { id: 157336, title: "Yıldızlararası (Interstellar)", year: "2014", media_type: "movie", vote: "8.4", overview: "İnsanlığı kurtarmak için solucan deliğinden geçen bir grup astronotun epik yolculuğu." },
  { id: 1396, title: "Breaking Bad", year: "2008", media_type: "tv", vote: "8.9", overview: "Kanser teşhisi alan lise kimya öğretmeninin yeraltı dünyasına dönüşümü." },
  { id: 155, title: "Kara Şövalye (The Dark Knight)", year: "2008", media_type: "movie", vote: "8.5", overview: "Batman, Gotham'ı kaosa sürükleyen Joker ile tarihî bir mücadeleye girer." },
  { id: 70523, title: "Dark", year: "2017", media_type: "tv", vote: "8.4", overview: "Küçük bir Alman kasabasında kaybolan çocuklar dört ailenin zaman ötesi sırlarını ortaya çıkarır." },
  { id: 496243, title: "Parazit (Parasite)", year: "2019", media_type: "movie", vote: "8.5", overview: "Yoksul bir ailenin zengin bir eve sızmasıyla başlayan keskin sınıf taşlaması." },
  { id: 1399, title: "Game of Thrones", year: "2011", media_type: "tv", vote: "8.4", overview: "Yedi Krallık'ın Demir Tahtı için soylu aileler arasındaki acımasız güç savaşı." },
  { id: 550, title: "Dövüş Kulübü (Fight Club)", year: "1999", media_type: "movie", vote: "8.4", overview: "Uykusuzluk çeken bir ofis çalışanı ile gizemli Tyler Durden'ın yeraltı kulübü." },
  { id: 95396, title: "Severance", year: "2022", media_type: "tv", vote: "8.4", overview: "İş ve özel hayat anıları cerrahi olarak ayrılan çalışanların ürpertici gizemi." },
  { id: 11324, title: "Zindan Adası (Shutter Island)", year: "2010", media_type: "movie", vote: "8.2", overview: "Bir akıl hastanesinde kaybolan hastayı araştıran dedektifin gerçeklik sınavı." },
  { id: 114410, title: "Gibi", year: "2021", media_type: "tv", vote: "8.6", overview: "Yılmaz, İlkkan ve Ersoy'un sıradan günleri absürt krizlere çeviren komedisi." },
  { id: 78191, title: "Şahsiyet", year: "2018", media_type: "tv", vote: "8.5", overview: "Alzheimer teşhisi alan emekli adliye memurunun adaleti kendi elleriyle sağlama kararı." },
  { id: 60574, title: "Peaky Blinders", year: "2013", media_type: "tv", vote: "8.5", overview: "1919 Birmingham'ında Tommy Shelby liderliğindeki çetenin yükselişi." },
  { id: 1668, title: "Friends", year: "1994", media_type: "tv", vote: "8.4", overview: "New York'ta yaşayan altı yakın arkadaşın kahkaha dolu hayatı." },
  { id: 66732, title: "Stranger Things", year: "2016", media_type: "tv", vote: "8.6", overview: "1980'lerde küçük bir kasabada doğaüstü olaylar ve gizli deneyler." },
  { id: 238, title: "Baba (The Godfather)", year: "1972", media_type: "movie", vote: "8.7", overview: "Corleone mafya ailesinin güç, sadakat ve miras hikâyesi." },
  { id: 680, title: "Ucuz Roman (Pulp Fiction)", year: "1994", media_type: "movie", vote: "8.5", overview: "Los Angeles yeraltı dünyasında kesişen kült suç hikâyeleri." },
  { id: 603, title: "Matrix", year: "1999", media_type: "movie", vote: "8.2", overview: "Gerçekliğin bir simülasyon olduğunu keşfeden Neo'nun uyanışı." },
  { id: 120, title: "Yüzüklerin Efendisi: Yüzük Kardeşliği", year: "2001", media_type: "movie", vote: "8.4", overview: "Orta Dünya'yı kurtarmak için Tek Yüzük'ü yok etme yolculuğu." },
  { id: 100088, title: "The Last of Us", year: "2023", media_type: "tv", vote: "8.6", overview: "Salgın sonrası yıkılmış dünyada Joel ve Ellie'nin hayatta kalma yolculuğu." },
  { id: 112640, title: "Bir Başkadır", year: "2020", media_type: "tv", vote: "8.1", overview: "İstanbul'da farklı sosyokültürel dünyalardan insanların kesişen hayatları." },
  { id: 10727, title: "G.O.R.A.", year: "2004", media_type: "movie", vote: "7.8", overview: "Uzaylılar tarafından kaçırılan halı satıcısı Arif'in efsane bilim kurgu komedisi." },
  { id: 693134, title: "Dune: Çöl Gezegeni", year: "2021", media_type: "movie", vote: "7.8", overview: "Arrakis çöl gezegeninde Paul Atreides'in kader ve hayatta kalma mücadelesi." },
  { id: 244786, title: "Whiplash", year: "2014", media_type: "movie", vote: "8.4", overview: "Genç bir caz davulcusunun acımasız hocasıyla mükemmellik savaşı." }
];

let tastePool = [];
let tasteLoading = false;
let tasteFilter = "Tümü";
let tasteMoviePage = 1;
let tasteTvPage = 1;
let tasteHistory = [];

function isAlreadyHandled(item) {
  const skipped = state.filmSkipped || [];
  const tLower = (item.title || "").toLowerCase();
  if (skipped.some(x => x === item.id || String(x).toLowerCase() === tLower)) return true;
  if (state.films.some(f => f.id === item.id || (f.title || "").toLowerCase() === tLower)) return true;
  return false;
}

function getFilteredTasteDeck() {
  return tastePool.filter(item => {
    if (isAlreadyHandled(item)) return false;
    if (tasteFilter === "movie" && item.media_type !== "movie") return false;
    if (tasteFilter === "tv" && item.media_type !== "tv") return false;
    return true;
  });
}

async function loadTasteDeck() {
  if (tasteLoading) return;
  tasteLoading = true;
  renderFilm();
  const seenIds = new Set(tastePool.map(x => `${x.media_type}_${x.id}`));

  const pushUnique = (items) => {
    items.forEach(it => {
      const k = `${it.media_type}_${it.id}`;
      if (!seenIds.has(k) && !isAlreadyHandled(it)) {
        seenIds.add(k);
        tastePool.push(it);
      }
    });
  };

  if (state.config.tmdbKey) {
    try {
      const key = encodeURIComponent(state.config.tmdbKey);
      const [mRes, tRes] = await Promise.all([
        fetchWithTimeout(`https://api.themoviedb.org/3/discover/movie?api_key=${key}&language=tr-TR&sort_by=vote_count.desc&vote_average.gte=6.8&page=${tasteMoviePage}`, {}, 10000),
        fetchWithTimeout(`https://api.themoviedb.org/3/discover/tv?api_key=${key}&language=tr-TR&sort_by=vote_count.desc&vote_average.gte=6.8&page=${tasteTvPage}`, {}, 10000)
      ]);
      const mData = mRes.ok ? await mRes.json() : { results: [] };
      const tData = tRes.ok ? await tRes.json() : { results: [] };
      tasteMoviePage++;
      tasteTvPage++;

      const movies = (mData.results || []).map(x => ({
        id: x.id,
        title: x.title || x.original_title,
        year: (x.release_date || "").slice(0, 4),
        media_type: "movie",
        vote: x.vote_average ? x.vote_average.toFixed(1) : "-",
        poster: x.poster_path ? "https://image.tmdb.org/t/p/w500" + x.poster_path : "",
        overview: x.overview || ""
      }));
      const tvs = (tData.results || []).map(x => ({
        id: x.id,
        title: x.name || x.original_name,
        year: (x.first_air_date || "").slice(0, 4),
        media_type: "tv",
        vote: x.vote_average ? x.vote_average.toFixed(1) : "-",
        poster: x.poster_path ? "https://image.tmdb.org/t/p/w500" + x.poster_path : "",
        overview: x.overview || ""
      }));

      const mixed = [];
      const maxLen = Math.max(movies.length, tvs.length);
      for (let i = 0; i < maxLen; i++) {
        if (movies[i]) mixed.push(movies[i]);
        if (tvs[i]) mixed.push(tvs[i]);
      }
      pushUnique(mixed);
    } catch (e) {
      console.warn("Taste TMDB fetch failed, using fallback:", e);
      pushUnique(FALLBACK_TASTE_TITLES);
    }
  } else {
    pushUnique(FALLBACK_TASTE_TITLES);
  }

  tasteLoading = false;
  renderFilm();
}

export function setTasteFilter(f) {
  tasteFilter = f;
  renderFilm();
  if (getFilteredTasteDeck().length < 4) loadTasteDeck();
}

function advanceTasteDeck(item, actionObj) {
  tasteHistory.push({ item, ...actionObj });
  if (tasteHistory.length > 30) tasteHistory.shift();
  tastePool = tastePool.filter(x => !(x.id === item.id && x.media_type === item.media_type));
  renderFilm();
  if (getFilteredTasteDeck().length < 5) loadTasteDeck();
}

export function rateTasteCard(stars) {
  const deck = getFilteredTasteDeck();
  const item = deck[0];
  if (!item) return;
  const entry = {
    id: item.id,
    title: item.title,
    year: item.year,
    media_type: item.media_type,
    vote: item.vote,
    poster: item.poster || "",
    status: "izledim",
    myRate: Math.max(1, Math.min(5, Number(stars) || 4)),
    fromTaste: true
  };
  if (entry.media_type === "tv") {
    entry.progress = { season: 1, episode: 1, totalSeasons: 1, totalEpisodes: 10, seasons: [] };
  }
  state.films.unshift(entry);
  saveLocal();
  pushPersonalToCloud();
  showToast(`${"⭐".repeat(entry.myRate)} ${item.title}`, { type: "success", duration: 1500 });
  advanceTasteDeck(item, { action: "rate", entryId: entry.id });
}

export function wantTasteCard() {
  const deck = getFilteredTasteDeck();
  const item = deck[0];
  if (!item) return;
  const entry = {
    id: item.id,
    title: item.title,
    year: item.year,
    media_type: item.media_type,
    vote: item.vote,
    poster: item.poster || "",
    status: "izleyecegim",
    myRate: 0,
    fromTaste: true
  };
  state.films.unshift(entry);
  saveLocal();
  pushPersonalToCloud();
  showToast(`📌 İzleyeceğim: ${item.title}`, { type: "success", duration: 1600 });
  advanceTasteDeck(item, { action: "want", entryId: entry.id });
}

export function skipTasteCard() {
  const deck = getFilteredTasteDeck();
  const item = deck[0];
  if (!item) return;
  if (!Array.isArray(state.filmSkipped)) state.filmSkipped = [];
  state.filmSkipped.push(item.id);
  saveLocal();
  pushPersonalToCloud();
  advanceTasteDeck(item, { action: "skip", skippedId: item.id });
}

export function undoTasteCard() {
  const last = tasteHistory.pop();
  if (!last) { showToast("Geri alınacak işlem yok."); return; }
  if (last.action === "rate" || last.action === "want") {
    state.films = state.films.filter(f => f.id !== last.entryId);
  } else if (last.action === "skip") {
    state.filmSkipped = (state.filmSkipped || []).filter(id => id !== last.skippedId);
  }
  tastePool.unshift(last.item);
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
  showToast("Son kart geri alındı.");
}

export function resetTasteSkipped() {
  state.filmSkipped = [];
  tasteMoviePage = 1;
  tasteTvPage = 1;
  tastePool = [];
  saveLocal();
  pushPersonalToCloud();
  loadTasteDeck();
  showToast("Geçilen kartlar sıfırlandı.");
}

function bindTasteCardSwipe() {
  const card = document.getElementById("tasteActiveCard");
  if (!card) return;
  const stampL = document.getElementById("tasteStampLeft");
  const stampR = document.getElementById("tasteStampRight");
  let startX = 0, startY = 0, dx = 0, active = false;

  card.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    if (t.clientX <= 36) return;
    startX = t.clientX;
    startY = t.clientY;
    dx = 0;
    active = true;
    card.classList.add("dragging");
  }, { passive: true });

  card.addEventListener("touchmove", (e) => {
    if (!active || e.touches.length !== 1) return;
    const t = e.touches[0];
    dx = t.clientX - startX;
    const dy = Math.abs(t.clientY - startY);
    if (dy > 40 && Math.abs(dx) < dy) {
      active = false;
      card.classList.remove("dragging");
      card.style.transform = "";
      if (stampL) stampL.style.opacity = "0";
      if (stampR) stampR.style.opacity = "0";
      return;
    }
    const rot = Math.max(-14, Math.min(14, dx / 18));
    card.style.transform = `translateX(${dx}px) rotate(${rot}deg)`;
    if (stampR) stampR.style.opacity = dx > 25 ? String(Math.min(1, dx / 90)) : "0";
    if (stampL) stampL.style.opacity = dx < -25 ? String(Math.min(1, -dx / 90)) : "0";
  }, { passive: true });

  card.addEventListener("touchend", () => {
    if (!active) return;
    active = false;
    card.classList.remove("dragging");
    if (dx >= 90) {
      card.style.transform = "translateX(120%) rotate(16deg)";
      card.style.opacity = "0";
      setTimeout(() => wantTasteCard(), 180);
    } else if (dx <= -90) {
      card.style.transform = "translateX(-120%) rotate(-16deg)";
      card.style.opacity = "0";
      setTimeout(() => skipTasteCard(), 180);
    } else {
      card.style.transform = "";
      if (stampL) stampL.style.opacity = "0";
      if (stampR) stampR.style.opacity = "0";
    }
  }, { passive: true });
}


export function getCoupleFilmMatches() {
  const mine = (state.films || []).filter(f => f.status === "izleyecegim");
  const partner = (state.partnerFilms || []).filter(f => f.status === "izleyecegim");
  if (!mine.length || !partner.length) return [];
  const pIds = new Set(partner.map(f => f.id).filter(Boolean));
  const pNames = new Set(partner.map(f => (f.title || "").trim().toLowerCase()).filter(Boolean));
  return mine.filter(f => (f.id && pIds.has(f.id)) || pNames.has((f.title || "").trim().toLowerCase()));
}

export function renderFilm() {
  const box = document.getElementById("film-content");
  if (!box) return;
  if (currentFilmTab === "ara") {
    box.innerHTML = `
      <div class="card">
        <div class="row">
          <input id="filmQuery" placeholder="Film veya dizi ara (örn. Dune, Dark)..." style="margin:0;" onkeydown="if(event.key==='Enter')searchTMDB()" />
          <button class="btn btn-sm" onclick="searchTMDB()">Ara</button>
        </div>
      </div>
      <div id="filmResults"></div>`;
  } else if (currentFilmTab === "listem") {
    if (!state.films.length) {
      box.innerHTML = `<div class="card muted">Henüz film veya dizi eklemedin.</div>`;
      return;
    }
    const coupleMatches = getCoupleFilmMatches();
    const coupleSet = new Set(coupleMatches.map(m => (m.title || "").trim().toLowerCase()));
    const filters = ["Tümü", "İzleyeceğim", "İzledim", "Diziler", "Ortak"];
    const filterHtml = `<div class="chip-row">${filters.map(fl => {
      const lbl = fl === "Ortak" ? `💑 Ortak (${coupleMatches.length})` : fl;
      return `<div class="chip ${filmListFilter === fl ? 'active' : ''}" onclick="setFilmListFilter('${fl}')">${lbl}</div>`;
    }).join("")}</div>`;

    const list = state.films
      .map((f, idx) => ({ f, idx }))
      .filter(({ f }) => {
        if (filmListFilter === "İzleyeceğim") return f.status === "izleyecegim";
        if (filmListFilter === "İzledim") return f.status === "izledim";
        if (filmListFilter === "Diziler") return f.media_type === "tv";
        if (filmListFilter === "Ortak") return f.status === "izleyecegim" && coupleSet.has((f.title || "").trim().toLowerCase());
        return true;
      });

    box.innerHTML = filterHtml + (list.map(({ f, idx }) => {
      const isTv = f.media_type === "tv";
      const prog = isTv ? (f.progress || { season: 1, episode: 1, totalSeasons: 1, totalEpisodes: 10 }) : null;
      const calc = isTv ? calcWatchedEpisodes(prog) : null;
      const tvBox = isTv ? `
        <div class="tv-progress-box">
          <div class="row">
            <span style="font-size:12px;font-weight:700;color:#c4b5fd;">📺 Sezon ${prog.season} • Bölüm ${prog.episode}${prog.totalSeasons ? ` <span class="muted">(${prog.totalSeasons}S / ${prog.totalEpisodes}B)</span>` : ""}</span>
            <span class="badge superset">%${calc.pct}</span>
          </div>
          <div class="progress-track" style="height:5px;margin-top:6px;">
            <div class="progress-fill" style="width:${calc.pct}%;background:linear-gradient(90deg,#8b5cf6,#3b82f6);"></div>
          </div>
          <div style="display:flex;gap:5px;margin-top:8px;">
            <button class="btn btn-xs btn-ghost" onclick="stepTvProgress(${idx}, -1, 0)">-1 Böl</button>
            <button class="btn btn-xs btn-purple" style="flex:1;" onclick="stepTvProgress(${idx}, 1, 0)">+1 Bölüm İlerle</button>
            <button class="btn btn-xs btn-ghost" onclick="stepTvProgress(${idx}, 0, 1)">+1 Sezon</button>
          </div>
        </div>` : "";

      return `
        <div class="card">
          <div class="movie-card">
            ${f.poster ? `<img class="poster" src="${f.poster}" />` : `<div class="poster"></div>`}
            <div style="flex:1;min-width:0;">
              <div class="row">
                <div style="font-weight:700;">${escapeHtml(f.title)}</div>
                <button class="btn btn-xs btn-ghost" onclick="removeFilm(${idx})">✕</button>
              </div>
              <div class="muted" style="margin:4px 0;">${escapeHtml(f.year)} • ${isTv ? "Dizi" : "Film"} • TMDB ⭐ ${escapeHtml(f.vote)}</div>
              ${f.providers?.length ? renderProvidersHtml(f.providers) : (state.config.tmdbKey && f.id < 1e11 ? `<button class="btn btn-xs btn-ghost" style="margin-top:4px;" onclick="refreshFilmMeta(${idx})">🇹🇷 Platform & Detay Çek</button>` : "")}
              <div class="row" style="margin-top:8px;">
                <button class="btn btn-sm ${f.status === 'izledim' ? 'btn-green' : 'btn-ghost'}" onclick="toggleFilmStatus(${idx})">${f.status === 'izledim' ? '✓ İzledim' : 'İzleyeceğim'}</button>
                <div class="inline-stars" aria-label="Puanla">
                  ${[1, 2, 3, 4, 5].map(n => `<button type="button" class="inline-star-btn ${(f.myRate || 0) >= n ? 'on' : ''}" onclick="updateFilmRate(${idx},${n})">★</button>`).join("")}
                </div>
              </div>
            </div>
          </div>
          ${tvBox}
        </div>`;
    }).join("") || `<div class="card muted">Bu filtrede içerik yok.</div>`);
  } else if (currentFilmTab === "zevk") {
    const ratedCount = state.films.filter(f => f.status === "izledim" && (f.myRate || 0) > 0).length;
    const goal = 20;
    const pct = Math.min(100, Math.round((ratedCount / goal) * 100));
    const deck = getFilteredTasteDeck();
    const card = deck[0];

    const headerHtml = `
      <div class="card" style="padding:12px 14px;">
        <div class="row" style="margin-bottom:6px;">
          <span style="font-weight:700;font-size:13px;">🎯 Zevk Profili (${ratedCount}/${goal})</span>
          <span class="badge ${ratedCount >= 12 ? 'green' : 'amber'}" style="font-size:10px;">
            ${ratedCount >= 12 ? "✨ AI Kalibre" : "Puanlamaya Devam"}
          </span>
        </div>
        <div class="progress-track" style="height:6px;margin-bottom:10px;">
          <div class="progress-fill" style="width:${pct}%;"></div>
        </div>
        <div class="chip-row" style="margin-bottom:0;">
          ${[["Tümü", "Tümü"], ["movie", "🎬 Film"], ["tv", "📺 Dizi"]].map(([val, lbl]) =>
            `<div class="chip ${tasteFilter === val ? 'active' : ''}" onclick="setTasteFilter('${val}')">${lbl}</div>`
          ).join("")}
        </div>
      </div>`;

    if (!card) {
      box.innerHTML = headerHtml + `
        <div class="card" style="text-align:center;padding:28px;">
          <div style="font-size:32px;margin-bottom:8px;">${tasteLoading ? "🎬" : "🎉"}</div>
          <div style="font-weight:700;margin-bottom:6px;">${tasteLoading ? "Popüler yapımlar yükleniyor..." : "Bu destedeki kartlar bitti!"}</div>
          <div class="muted" style="margin-bottom:14px;">${tasteLoading ? "TMDB kataloğu hazırlanıyor." : "AI Öneri sekmesine geçebilir veya geçilenleri sıfırlayabilirsin."}</div>
          ${!tasteLoading ? `<div class="row"><button class="btn btn-sm btn-purple" style="flex:1;" onclick="setFilmTab('oner')">✨ AI Öneri Al</button><button class="btn btn-sm btn-ghost" onclick="resetTasteSkipped()">↻ Yenile</button></div>` : ""}
        </div>`;
      return;
    }

    box.innerHTML = headerHtml + `
      <div class="taste-stage">
        <div id="tasteActiveCard" class="taste-card">
          ${card.poster ? `<img class="taste-card-bg" src="${escapeHtml(card.poster)}" alt="${escapeHtml(card.title)}" />` : ""}
          <div id="tasteStampLeft" class="taste-swipe-stamp left">GEÇ ⏭️</div>
          <div id="tasteStampRight" class="taste-swipe-stamp right">📌 İZLEYECEĞİM</div>
          <div class="taste-card-scrim">
            <div style="display:flex;gap:6px;align-items:center;margin-bottom:6px;flex-wrap:wrap;">
              <span class="badge ${card.media_type === 'tv' ? 'superset' : ''}">${card.media_type === "tv" ? "📺 Dizi" : "🎬 Film"}</span>
              ${card.year ? `<span class="badge">${escapeHtml(card.year)}</span>` : ""}
              <span class="badge amber">TMDB ★ ${escapeHtml(card.vote)}</span>
            </div>
            <div style="font-size:22px;font-weight:800;line-height:1.2;margin-bottom:6px;">${escapeHtml(card.title)}</div>
            ${card.overview ? `<div style="font-size:12px;color:#d1d5db;line-height:1.45;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(card.overview)}</div>` : ""}
          </div>
        </div>
      </div>

      <div class="muted" style="text-align:center;margin-bottom:6px;font-size:11px;">İzlediysen puanla (1–5 ⭐) • Sola kaydır: Geç • Sağa kaydır: İzleyeceğim</div>
      <div class="star-rate-row">
        ${[1, 2, 3, 4, 5].map(n => `
          <button type="button" class="star-rate-btn" onclick="rateTasteCard(${n})">
            <span>⭐</span>
            <span>${n}</span>
          </button>`).join("")}
      </div>
      <div class="row" style="gap:8px;margin-bottom:10px;">
        <button type="button" class="btn btn-sm btn-ghost" style="flex:1;" onclick="skipTasteCard()">⏭️ İzlemedim</button>
        <button type="button" class="btn btn-sm btn-ghost" onclick="undoTasteCard()" title="Son işlemi geri al">↩️</button>
        <button type="button" class="btn btn-sm btn-green" style="flex:1;" onclick="wantTasteCard()">📌 İzleyeceğim</button>
      </div>`;
    bindTasteCardSwipe();
  } else {
    const myName = profileDisplayName(state.config.profile);
    const partnerName = profileDisplayName(partnerProfileId(state.config.profile));
    const myCnt = state.films.length;
    const partnerCnt = (state.partnerFilms || []).length;
    const mutual = getMutualWatchlistOverlap();
    const moods = ["Tümü", "Bilim Kurgu / Fantastik", "Gerilim / Gizem", "Komedi / Hafif", "Dram / Ödüllü", "90 Dk Altı", "Sadece Film", "Sadece Dizi"];

    box.innerHTML = `
      <div class="card">
        <div class="assignee-picker" style="margin-bottom:10px;">
          <button class="pick-btn ${filmRecMode === 'joint' ? 'active-ikimiz' : ''}" onclick="setFilmRecMode('joint')">👫 İkimiz İçin (Ortak)</button>
          <button class="pick-btn ${filmRecMode === 'solo' ? 'active-alperen' : ''}" onclick="setFilmRecMode('solo')">👤 Sadece ${escapeHtml(myName)}</button>
        </div>
        <div class="row" style="margin-bottom:10px;">
          <span class="badge">${escapeHtml(myName)}: ${myCnt} yapım</span>
          <span class="badge rose">${escapeHtml(partnerName)}: ${partnerCnt} yapım</span>
        </div>
        ${filmRecMode === "joint" && partnerCnt === 0 ? `<div class="muted" style="margin-bottom:8px;color:#fcd34d;">💡 ${escapeHtml(partnerName)} profilinden henüz buluta kayıtlı film gelmedi. Eşin kendi telefonunda profilini ${escapeHtml(partnerName)} seçip film eklediğinde ikinizin zevki otomatik harmanlanır.</div>` : ""}
        <div class="muted" style="margin-bottom:6px;">Mod / Tür Filtresi</div>
        <div class="chip-row">
          ${moods.map(m => `<div class="chip ${filmRecMood === m ? 'active' : ''}" onclick="setFilmRecMood('${m}')">${m}</div>`).join("")}
        </div>
        <button class="btn btn-purple" onclick="getRecommendations()">✨ ${filmRecMode === "joint" ? "İkimiz İçin 5 Ortak Öneri Getir" : "Bana 5 Özel Öneri Getir"}</button>
      </div>

      ${filmRecMode === "joint" && mutual.length ? `
      <div class="card" style="border-color:rgba(16,185,129,0.45);background:rgba(16,185,129,0.08);">
        <div style="font-weight:700;font-size:14px;margin-bottom:8px;">🎯 İkinizin de İzlemek İstediği Ortak Yapımlar (${mutual.length})</div>
        ${mutual.map(f => `
          <div class="list-item">
            <span><b>${escapeHtml(f.title)}</b> <span class="muted">(${escapeHtml(f.year)})</span></span>
            <span class="badge green">⭐ ${escapeHtml(f.vote)}</span>
          </div>`).join("")}
      </div>` : ""}

      <div class="card" id="recBox">
        ${lastRecHtml || `<div class="muted">${filmRecMode === "joint" ? "Her iki profilin izlediği ve puanladığı yapımlara bakarak ikinizin de seveceği, daha önce izlemediğiniz 5 öneri hazırlar." : "İzleyip puanladığın içeriklere göre sana özel 5 öneri hazırlar."}</div>`}
      </div>`;
  }
}
