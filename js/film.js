import {
  state, saveLocal, profileDisplayName, partnerProfileId, escapeHtml
} from "./state.js?v=3.5.3";
import { callGemini, extractJsonObject } from "./gemini.js?v=3.5.3";
import { pushPersonalToCloud } from "./firebase.js?v=3.5.3";
import { showToast, fetchWithTimeout } from "./ui.js?v=3.5.3";

let currentFilmTab = "ara";
let filmRecMode = "joint";
let filmRecMood = "Tümü";
let filmListFilter = "Tümü";
let lastRecHtml = "";

export function getCurrentFilmTab() { return currentFilmTab; }

export function setFilmTab(tab) {
  currentFilmTab = tab;
  ["ara","listem","oner"].forEach(t => {
    const el = document.getElementById("filmTab-" + t);
    if (el) el.classList.toggle("active", t === tab);
  });
  renderFilm();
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
  const entry = { ...obj, status, myRate: status === "izledim" ? 8 : 0 };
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
  state.films[idx].myRate = Number(rate);
  saveLocal();
  pushPersonalToCloud();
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
      if (isJoint) {
        const p1Str = myWatched.map(f => `${f.title} (${f.myRate}/10)`).join(", ") || "Henüz izlenen yok";
        const p1WantStr = myWant.map(f => f.title).join(", ") || "-";
        const p2Str = partnerWatched.map(f => `${f.title} (${f.myRate}/10)`).join(", ") || "Henüz izlenen yok";
        const p2WantStr = partnerWant.map(f => f.title).join(", ") || "-";

        prompt = `İki eş birlikte film veya dizi izlemek istiyor. İkisinin de zevklerinin kesişiminde, ikisinin de keyif alacağı 5 adet yapım öner.
${myName}'in izledikleri ve puanları: ${p1Str}
${myName}'in izlemek istedikleri: ${p1WantStr}
${partnerName}'in izledikleri ve puanları: ${p2Str}
${partnerName}'in izlemek istedikleri: ${p2WantStr}
ASLA önerilmemesi gerekenler (en az biri zaten izledi): ${excludeTitles.join(", ") || "Yok"}
${moodNote}
SADECE şu JSON formatında yanıt ver:
{"recs":[{"title":"Orijinal veya yaygın adı","type":"Film veya Dizi","year":"2023","matchPct":94,"whyMe":"${myName} neden sever (1 kısa cümle)","whyPartner":"${partnerName} neden sever (1 kısa cümle)","summary":"Ortak çekicilik (1 kısa cümle)"}]}`;
      } else {
        const p1Str = myWatched.map(f => `${f.title} (${f.myRate}/10)`).join(", ");
        prompt = `Aşağıdaki izleme geçmişime ve puanlarıma göre bana 5 yeni film veya dizi öner.
İzlediklerim: ${p1Str}
ASLA önerme: ${excludeTitles.join(", ")}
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
    const filters = ["Tümü", "İzleyeceğim", "İzledim", "Diziler"];
    const filterHtml = `<div class="chip-row">${filters.map(fl =>
      `<div class="chip ${filmListFilter === fl ? 'active' : ''}" onclick="setFilmListFilter('${fl}')">${fl}</div>`
    ).join("")}</div>`;

    const list = state.films
      .map((f, idx) => ({ f, idx }))
      .filter(({ f }) => {
        if (filmListFilter === "İzleyeceğim") return f.status === "izleyecegim";
        if (filmListFilter === "İzledim") return f.status === "izledim";
        if (filmListFilter === "Diziler") return f.media_type === "tv";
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
                <select style="width:auto;margin:0;padding:6px;" onchange="updateFilmRate(${idx},this.value)">
                  ${[10,9,8,7,6,5,4,3,2,1].map(n => `<option value="${n}" ${f.myRate == n ? 'selected' : ''}>Puanım: ${n}</option>`).join("")}
                </select>
              </div>
            </div>
          </div>
          ${tvBox}
        </div>`;
    }).join("") || `<div class="card muted">Bu filtrede içerik yok.</div>`);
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
