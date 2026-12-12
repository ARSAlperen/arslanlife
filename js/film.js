import { state, saveLocal, escapeHtml } from "./state.js";
import { pushPersonalToCloud } from "./firebase.js";

let currentFilmTab = "ara";

export function setFilmTab(tab, el) {
  currentFilmTab = tab;
  document.querySelectorAll("#view-film .tab-btn").forEach(b => b.classList.remove("active"));
  if (el) el.classList.add("active");
  renderFilm();
}

export async function searchTMDB() {
  const q = document.getElementById("filmQuery").value.trim();
  if (!q) return;
  const resBox = document.getElementById("filmResults");
  if (!state.config.tmdbKey) {
    resBox.innerHTML = `<div class="card muted">TMDB API anahtarı girilmemiş. Ayarlar'dan ekle veya aşağıdan manuel kaydet.<br><br><button class="btn btn-sm" onclick="addFilmManualEncoded('${encodeURIComponent(q)}')">"${escapeHtml(q)}" Başlığını Manuel Ekle</button></div>`;
    return;
  }
  resBox.innerHTML = `<div class="card muted">TMDB'de aranıyor...</div>`;
  try {
    const r = await fetch(`https://api.themoviedb.org/3/search/multi?api_key=${encodeURIComponent(state.config.tmdbKey)}&language=tr-TR&query=${encodeURIComponent(q)}`);
    const data = await r.json();
    const items = (data.results || []).filter(x => x.media_type === "movie" || x.media_type === "tv").slice(0, 8);
    if (!items.length) { resBox.innerHTML = `<div class="card muted">Sonuç bulunamadı.</div>`; return; }
    resBox.innerHTML = items.map(it => {
      const title = it.title || it.name;
      const year = (it.release_date || it.first_air_date || "").slice(0, 4);
      const poster = it.poster_path ? `https://image.tmdb.org/t/p/w200${it.poster_path}` : "";
      const payload = encodeURIComponent(JSON.stringify({ id: it.id, media_type: it.media_type, title, year, poster, vote: it.vote_average ? it.vote_average.toFixed(1) : "-" }));
      return `
        <div class="card movie-card">
          ${poster ? `<img class="poster" src="${poster}" />` : `<div class="poster"></div>`}
          <div style="flex:1;">
            <div style="font-weight:700;">${escapeHtml(title)} <span class="muted">(${escapeHtml(year)})</span></div>
            <div class="muted" style="margin:4px 0;">⭐ ${it.vote_average ? it.vote_average.toFixed(1) : "-"} • ${it.media_type === "tv" ? "Dizi" : "Film"}</div>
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
  alert("Listene eklendi!");
}

export function saveFilm(encoded, status) {
  const obj = JSON.parse(decodeURIComponent(encoded));
  if (!state.films.some(f => f.id === obj.id)) {
    state.films.unshift({ ...obj, status, myRate: status === "izledim" ? 8 : 0 });
    saveLocal();
    pushPersonalToCloud();
  }
  alert(`"${obj.title}" kaydedildi!`);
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
  state.films.splice(idx, 1);
  saveLocal();
  pushPersonalToCloud();
  renderFilm();
}

export async function getRecommendations() {
  const box = document.getElementById("recBox");
  const watched = state.films.filter(f => f.status === "izledim");
  if (!watched.length) {
    box.innerHTML = `<div class="muted">Öneri alabilmek için önce izlediğin birkaç film veya dizi ekle.</div>`;
    return;
  }
  if (state.config.geminiKey) {
    box.innerHTML = `<div class="muted">Gemini izleme zevkini analiz ediyor...</div>`;
    try {
      const summary = watched.map(f => `${f.title} (${f.myRate}/10)`).join(", ");
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(state.config.geminiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Şu izlediğim film/dizilere ve puanlarıma göre bana 5 tane yeni film veya dizi öner (Türkçe, kısa ve net gerekçelerle madde madde yaz): ${summary}` }] }]
        })
      });
      const data = await r.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "Öneri üretilemedi.";
      box.innerHTML = `<div style="white-space:pre-wrap;line-height:1.5;font-size:14px;">${escapeHtml(text)}</div>`;
      return;
    } catch {
      box.innerHTML = `<div class="muted">Gemini hatası, TMDB önerilerine geçiliyor...</div>`;
    }
  }
  if (state.config.tmdbKey) {
    const top = watched.slice().sort((a, b) => (b.myRate || 0) - (a.myRate || 0))[0];
    const r = await fetch(`https://api.themoviedb.org/3/${top.media_type || 'movie'}/${top.id}/recommendations?api_key=${encodeURIComponent(state.config.tmdbKey)}&language=tr-TR`);
    const data = await r.json();
    const recs = (data.results || []).slice(0, 5);
    box.innerHTML = `<div class="muted" style="margin-bottom:8px;">"${escapeHtml(top.title)}" baz alınarak TMDB önerileri:</div>` +
      recs.map(x => `<div class="list-item"><span><b>${escapeHtml(x.title || x.name)}</b></span><span class="badge">⭐ ${(x.vote_average || 0).toFixed(1)}</span></div>`).join("");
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
    box.innerHTML = state.films.map((f, i) => `
      <div class="card movie-card">
        ${f.poster ? `<img class="poster" src="${f.poster}" />` : `<div class="poster"></div>`}
        <div style="flex:1;">
          <div class="row">
            <div style="font-weight:700;">${escapeHtml(f.title)}</div>
            <button class="btn btn-sm btn-ghost" onclick="removeFilm(${i})">✕</button>
          </div>
          <div class="muted" style="margin:4px 0;">${escapeHtml(f.year)} • TMDB ⭐ ${escapeHtml(f.vote)}</div>
          <div class="row" style="margin-top:8px;">
            <button class="btn btn-sm ${f.status === 'izledim' ? 'btn-green' : 'btn-ghost'}" onclick="toggleFilmStatus(${i})">${f.status === 'izledim' ? '✓ İzledim' : 'İzleyeceğim'}</button>
            <select style="width:auto;margin:0;padding:6px;" onchange="updateFilmRate(${i},this.value)">
              ${[10,9,8,7,6,5,4,3,2,1].map(n => `<option value="${n}" ${f.myRate == n ? 'selected' : ''}>Puanım: ${n}</option>`).join("")}
            </select>
          </div>
        </div>
      </div>`).join("");
  } else {
    box.innerHTML = `
      <div class="card">
        <div style="font-weight:700;margin-bottom:6px;">Kişiselleştirilmiş Öneri</div>
        <div class="muted" style="margin-bottom:10px;">İzleyip puanladığın içeriklere göre sana özel 5 öneri hazırlar.</div>
        <button class="btn btn-purple" onclick="getRecommendations()">✨ Bana 5 Öneri Getir</button>
      </div>
      <div class="card" id="recBox"><div class="muted">Öneri almak için yukarıdaki butona bas.</div></div>`;
  }
}
