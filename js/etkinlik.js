import {
  state, saveLocal, todayISO, formatShortDate, daysUntil, escapeHtml
} from "./state.js?v=4.2";
import { pushSharedToCloud, pushPersonalToCloud } from "./firebase.js?v=4.2";
import { showToast, fetchWithTimeout, shareViaWhatsApp, WA_ICON_SVG } from "./ui.js?v=4.2";

const VIZYON_CACHE_KEY = "arslanlife_vizyon_tr_v1";
const VIZYON_TTL_MS = 6 * 60 * 60 * 1000; // 6 saat önbellek

let currentEtkinlikTab = "ajanda"; // "ajanda" | "vizyon"
let eventFilter = "yaklasan"; // "yaklasan" | "gecmis"
let vizyonMovies = [];
let vizyonUpdatedAt = 0;
let vizyonLoading = false;
let vizyonError = "";
let vizyonSearch = "";
let pendingPrefill = null; // { title, cat, note }

function activeEvents() {
  return (state.shared.events || []).filter(e => !e.deleted);
}

function catIcon(cat) {
  const c = String(cat || "").toLowerCase();
  if (c.includes("sinema")) return "🎬";
  if (c.includes("tiyatro")) return "🎭";
  if (c.includes("konser")) return "🎵";
  if (c.includes("restoran")) return "🍽️";
  if (c.includes("maç") || c.includes("spor")) return "🏟️";
  if (c.includes("randevu")) return "📅";
  return "🎟️";
}

export function setEtkinlikTab(tab) {
  currentEtkinlikTab = tab === "vizyon" ? "vizyon" : "ajanda";
  ["ajanda", "vizyon"].forEach(t => {
    document.getElementById("etkinlikTab-" + t)?.classList.toggle("active", t === currentEtkinlikTab);
  });
  renderEtkinlik();
  if (currentEtkinlikTab === "vizyon" && !vizyonMovies.length && !vizyonLoading) {
    loadNowPlayingTR(false);
  }
}

export function setEventFilter(f) {
  eventFilter = f;
  renderEtkinlik();
}

export function setVizyonSearch(val) {
  vizyonSearch = val || "";
  renderEtkinlik();
}

function readVizyonCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(VIZYON_CACHE_KEY) || "null");
    if (raw && Array.isArray(raw.movies) && Date.now() - (raw.fetchedAt || 0) < VIZYON_TTL_MS) {
      return raw;
    }
  } catch {}
  return null;
}

function writeVizyonCache(movies) {
  try {
    localStorage.setItem(VIZYON_CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), movies }));
  } catch {}
}

export async function loadNowPlayingTR(force = false) {
  const key = (state.config.tmdbKey || "").trim();
  if (!key) {
    vizyonError = "";
    vizyonMovies = [];
    renderEtkinlik();
    return;
  }
  if (!force) {
    const cached = readVizyonCache();
    if (cached) {
      vizyonMovies = cached.movies;
      vizyonUpdatedAt = cached.fetchedAt;
      vizyonError = "";
      renderEtkinlik();
      return;
    }
  }
  if (vizyonLoading) return;
  vizyonLoading = true;
  vizyonError = "";
  renderEtkinlik();
  try {
    const url = `https://api.themoviedb.org/3/movie/now_playing?api_key=${encodeURIComponent(key)}&region=TR&language=tr-TR&page=1`;
    const r = await fetchWithTimeout(url, {}, 10000);
    if (!r.ok) {
      throw new Error(r.status === 401 ? "TMDB API anahtarı geçersiz." : `TMDB yanıt vermedi (HTTP ${r.status}).`);
    }
    const data = await r.json();
    const list = (data.results || [])
      .filter(m => m && m.title)
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 24)
      .map(m => ({
        id: m.id,
        title: m.title,
        originalTitle: m.original_title || "",
        poster: m.poster_path ? `https://image.tmdb.org/t/p/w185${m.poster_path}` : "",
        rating: m.vote_average ? Number(m.vote_average).toFixed(1) : "",
        releaseDate: m.release_date || "",
        overview: (m.overview || "").trim()
      }));
    vizyonMovies = list;
    vizyonUpdatedAt = Date.now();
    writeVizyonCache(list);
    if (force) showToast(`🎬 Türkiye'de vizyondaki ${list.length} film güncellendi!`, { type: "success" });
  } catch (e) {
    vizyonError = e.message || "Vizyondaki filmler alınamadı.";
  } finally {
    vizyonLoading = false;
    renderEtkinlik();
  }
}

export function planCinemaFromMovie(tmdbId) {
  const m = vizyonMovies.find(x => x.id === tmdbId);
  if (!m) return;
  pendingPrefill = {
    title: m.title,
    cat: "Sinema",
    note: m.rating ? `TMDB ⭐ ${m.rating} • Vizyon filmi` : "Vizyon filmi"
  };
  setEtkinlikTab("ajanda");
  showToast(`🎬 "${m.title}" forma aktarıldı — salon ve saati seçip ekle!`, { type: "success", duration: 3500 });
  setTimeout(() => {
    const venueInp = document.getElementById("evVenueInput");
    if (venueInp) {
      venueInp.focus();
      venueInp.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, 60);
}

export function saveVizyonToFilmList(tmdbId) {
  const m = vizyonMovies.find(x => x.id === tmdbId);
  if (!m) return;
  if (!Array.isArray(state.films)) state.films = [];
  if (state.films.some(f => f.id === m.id || (f.title || "").toLowerCase() === m.title.toLowerCase())) {
    showToast(`"${m.title}" zaten Film & Dizi listende.`);
    return;
  }
  state.films.unshift({
    id: m.id,
    media_type: "movie",
    title: m.title,
    year: (m.releaseDate || "").slice(0, 4),
    poster: m.poster,
    vote: m.rating || "-",
    status: "izleyecegim",
    myRate: 0
  });
  saveLocal();
  pushPersonalToCloud();
  renderEtkinlik();
  showToast(`🎬 "${m.title}" Film & Dizi listene eklendi!`, { type: "success" });
}

// Etkinlik -> Film / Mekan Otomatik Aktarım
export function transferCinemaEventToFilm(eventId, stars) {
  const ev = state.shared.events.find(x => x.id === eventId);
  if (!ev) return;
  const rating = Math.max(1, Math.min(5, Number(stars) || 4));
  if (!Array.isArray(state.films)) state.films = [];
  const hit = state.films.find(f => (f.title || "").toLowerCase() === (ev.title || "").toLowerCase());
  if (hit) {
    hit.status = "izledim";
    hit.myRate = rating;
  } else {
    state.films.unshift({
      id: Date.now(),
      media_type: "movie",
      title: ev.title,
      year: (ev.date || "").slice(0, 4),
      poster: "",
      vote: "-",
      status: "izledim",
      myRate: rating
    });
  }
  ev.transferred = true;
  ev.updatedAt = Date.now();
  saveLocal();
  pushPersonalToCloud();
  pushSharedToCloud();
  renderEtkinlik();
  showToast(`🎬 "${ev.title}" (${rating}⭐) Film Listene 'İzlendi' olarak işlendi!`, { type: "success" });
}

export function transferRestaurantEventToPlace(eventId) {
  const ev = state.shared.events.find(x => x.id === eventId);
  if (!ev) return;
  const placeName = (ev.venue || ev.title || "").trim();
  if (!placeName) return;
  if (!Array.isArray(state.places)) state.places = [];
  const hit = state.places.find(p => !p.deleted && (p.name || "").toLowerCase() === placeName.toLowerCase());
  const now = Date.now();
  if (hit) {
    hit.status = "visited";
    hit.updatedAt = now;
  } else {
    state.places.unshift({
      id: now,
      updatedAt: now,
      name: placeName,
      category: "Restoran",
      city: "",
      note: ev.note || `${formatShortDate(ev.date)} etkinliğinden aktarıldı`,
      rating: 4,
      status: "visited"
    });
  }
  ev.transferred = true;
  ev.updatedAt = now;
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
  showToast(`🍽️ "${placeName}" Mekan Rehberine 'Gidildi' olarak eklendi!`, { type: "success" });
}

export function dismissEventTransfer(eventId) {
  const ev = state.shared.events.find(x => x.id === eventId);
  if (!ev) return;
  ev.transferred = true;
  ev.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
}

export function shareEventWhatsApp(id) {
  const ev = activeEvents().find(x => x.id === id);
  if (!ev) return;
  const lines = [
    `${catIcon(ev.cat)} ${ev.title}`,
    `📅 ${formatShortDate(ev.date)}${ev.time ? ` • ${ev.time}` : ""}`,
    ev.venue ? `📍 ${ev.venue}` : "",
    ev.note ? `📝 ${ev.note}` : ""
  ].filter(Boolean);
  shareViaWhatsApp(lines.join("\n"));
}

export function addEvent() {
  const title = (document.getElementById("evTitleInput")?.value || "").trim();
  const date = document.getElementById("evDateInput")?.value || todayISO();
  const time = document.getElementById("evTimeInput")?.value || "20:00";
  const venue = (document.getElementById("evVenueInput")?.value || "").trim();
  const cat = document.getElementById("evCatSelect")?.value || "Konser";
  const note = (document.getElementById("evNoteInput")?.value || "").trim();
  if (!title) return;
  const now = Date.now();
  state.shared.events.unshift({
    id: now, updatedAt: now, title, date, time, venue, cat, note
  });
  pendingPrefill = null;
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
  showToast(`${catIcon(cat)} "${title}" ajandaya eklendi!`, { type: "success" });
}

export function editEvent(id) {
  const ev = state.shared.events.find(x => x.id === id);
  if (!ev) return;
  const newTitle = prompt("Etkinlik adı:", ev.title || "");
  if (newTitle === null) return;
  const trimmed = newTitle.trim();
  if (!trimmed) return;
  const newDate = prompt("Tarih (YYYY-AA-GG):", ev.date || todayISO());
  if (newDate === null) return;
  const newTime = prompt("Saat (SS:DD):", ev.time || "20:00");
  if (newTime === null) return;
  const newVenue = prompt("Mekan / Salon:", ev.venue || "");
  if (newVenue === null) return;
  ev.title = trimmed;
  if (/^\d{4}-\d{2}-\d{2}$/.test(newDate.trim())) ev.date = newDate.trim();
  if (newTime.trim()) ev.time = newTime.trim();
  ev.venue = newVenue.trim();
  ev.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
  showToast("Etkinlik güncellendi.", { type: "success" });
}

export function deleteEvent(id) {
  const ev = state.shared.events.find(x => x.id === id);
  if (!ev) return;
  ev.deleted = true;
  ev.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
  showToast(`"${ev.title}" silindi.`, {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      ev.deleted = false;
      ev.updatedAt = Date.now();
      saveLocal();
      pushSharedToCloud();
      renderEtkinlik();
    }
  });
}

// One-tap Apple Calendar (.ics) export (RFC 5545)
export function exportEventToICS(id) {
  const ev = activeEvents().find(x => x.id === id);
  if (!ev) return;
  const [y, m, d] = (ev.date || todayISO()).split("-");
  const [hh, mm] = (ev.time || "20:00").split(":");
  const startDt = new Date(Number(y), Number(m) - 1, Number(d), Number(hh || 20), Number(mm || 0));
  const endDt = new Date(startDt.getTime() + 2 * 3600 * 1000);

  const fmt = (dt) => {
    const pad = n => String(n).padStart(2, "0");
    return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
  };
  const esc = s => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ArslanLife//TR",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:arslanlife-${ev.id}@arslanlife`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(startDt)}`,
    `DTEND:${fmt(endDt)}`,
    `SUMMARY:${esc(ev.title)}`,
    ev.venue ? `LOCATION:${esc(ev.venue)}` : "",
    ev.note ? `DESCRIPTION:${esc(ev.cat + " - " + ev.note)}` : `DESCRIPTION:${esc(ev.cat)}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].filter(Boolean).join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${ev.title.toLowerCase().replace(/[^a-z0-9ğüşöçı]+/gi, "-")}.ics`;
  a.click();
}

export function getUpcomingEventAlerts() {
  return activeEvents()
    .map(ev => ({ ev, d: daysUntil(ev.date) }))
    .filter(x => x.d != null && x.d >= 0 && x.d <= 14)
    .sort((a, b) => a.d - b.d)
    .map(({ ev, d }) => ({
      kind: "etkinlik",
      icon: catIcon(ev.cat),
      title: `${ev.title}${ev.venue ? ` • ${ev.venue}` : ""}`,
      badge: d === 0 ? `Bugün ${ev.time || ""}` : `${d} gün`,
      urgent: d <= 2
    }));
}

function getPendingTransferEvents() {
  return activeEvents().filter(ev => {
    if (ev.transferred) return false;
    const d = daysUntil(ev.date);
    if (d == null || d >= 0 || d < -14) return false;
    const c = String(ev.cat || "").toLowerCase();
    return c.includes("sinema") || c.includes("restoran");
  });
}

function renderAjandaTab() {
  const today = todayISO();
  const all = activeEvents();
  const upcoming = all.filter(e => (e.date || "") >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = all.filter(e => (e.date || "") < today).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const shown = eventFilter === "yaklasan" ? upcoming : past;
  const pendingTransfers = getPendingTransferEvents();

  const pf = pendingPrefill || {};
  const selCat = pf.cat || "Sinema";

  const transferHtml = pendingTransfers.length ? pendingTransfers.slice(0, 2).map(ev => {
    const isCinema = String(ev.cat || "").toLowerCase().includes("sinema");
    return `
      <div class="card" style="border-color:rgba(139,92,246,0.45);background:rgba(139,92,246,0.1);">
        <div class="row" style="margin-bottom:6px;">
          <div style="font-weight:700;font-size:13px;">${isCinema ? "🎬" : "🍽️"} Geçen etkinlik: ${escapeHtml(ev.title)}</div>
          <button class="btn btn-xs btn-ghost" onclick="dismissEventTransfer(${ev.id})">✕</button>
        </div>
        ${isCinema ? `
          <div class="muted" style="margin-bottom:8px;">Nasıldı? Puanla, Film Listene otomatik 'İzlendi' işlensin:</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            ${[1, 2, 3, 4, 5].map(s => `<button class="btn btn-xs btn-purple" onclick="transferCinemaEventToFilm(${ev.id}, ${s})">${s} ⭐</button>`).join("")}
          </div>` : `
          <div class="muted" style="margin-bottom:8px;">Mekan Rehberine 'Gidildi' olarak kaydetmek ister misin?</div>
          <button class="btn btn-xs btn-green" onclick="transferRestaurantEventToPlace(${ev.id})">📍 Rehbere 'Gidildi' Kaydet</button>`}
      </div>`;
  }).join("") : "";

  return `
    ${transferHtml}
    <div class="card">
      <div style="font-weight:700;margin-bottom:8px;">🎟️ Etkinlik & Sinema Ekle</div>
      <input id="evTitleInput" value="${escapeHtml(pf.title || "")}" placeholder="Etkinlik veya film adı (örn. Dune, Teoman Konseri)" />
      <div class="grid-3" style="gap:6px;">
        <input id="evDateInput" type="date" value="${todayISO()}" />
        <input id="evTimeInput" type="time" value="20:00" />
        <select id="evCatSelect">
          <option value="Sinema" ${selCat === "Sinema" ? "selected" : ""}>🎬 Sinema</option>
          <option value="Konser" ${selCat === "Konser" ? "selected" : ""}>🎵 Konser</option>
          <option value="Tiyatro" ${selCat === "Tiyatro" ? "selected" : ""}>🎭 Tiyatro</option>
          <option value="Restoran" ${selCat === "Restoran" ? "selected" : ""}>🍽️ Restoran</option>
          <option value="Maç / Spor" ${selCat === "Maç / Spor" ? "selected" : ""}>🏟️ Maç</option>
          <option value="Randevu" ${selCat === "Randevu" ? "selected" : ""}>📅 Randevu</option>
        </select>
      </div>
      <input id="evVenueInput" placeholder="Salon / Mekan (örn. Armada Paribu Cineverse, CSO Ada)" />
      <input id="evNoteInput" value="${escapeHtml(pf.note || "")}" placeholder="Koltuk / Bilet / Seans notu" />
      <button class="btn btn-purple" onclick="addEvent()">Ajandaya Ekle</button>
    </div>

    <div class="chip-row">
      <div class="chip ${eventFilter === 'yaklasan' ? 'active' : ''}" onclick="setEventFilter('yaklasan')">Yaklaşan (${upcoming.length})</div>
      <div class="chip ${eventFilter === 'gecmis' ? 'active' : ''}" onclick="setEventFilter('gecmis')">Geçmiş (${past.length})</div>
    </div>

    ${shown.map(ev => {
      const d = daysUntil(ev.date);
      const badgeTxt = d == null ? "" : d < 0 ? "Geçti" : d === 0 ? "Bugün!" : `${d} gün kaldı`;
      return `
        <div class="card">
          <div class="row" style="align-items:flex-start;">
            <div style="flex:1;min-width:0;">
              <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                <span class="badge superset">${catIcon(ev.cat)} ${escapeHtml(ev.cat)}</span>
                <span class="badge ${d === 0 ? 'green' : d > 0 && d <= 3 ? 'amber' : ''}">${formatShortDate(ev.date)} • ${escapeHtml(ev.time || "")}</span>
                ${badgeTxt ? `<span class="muted">${badgeTxt}</span>` : ""}
              </div>
              <div style="font-weight:700;font-size:15px;margin-top:6px;">${escapeHtml(ev.title)}</div>
              ${ev.venue ? `<div class="muted" style="margin-top:2px;">📍 ${escapeHtml(ev.venue)}</div>` : ""}
              ${ev.note ? `<div style="font-size:12px;color:#d1d5db;margin-top:6px;">📝 ${escapeHtml(ev.note)}</div>` : ""}
            </div>
            <div style="display:flex;gap:4px;">
              <button class="btn btn-xs btn-ghost" style="display:inline-flex;align-items:center;justify-content:center;padding:5px 7px;border-color:rgba(37,211,102,0.4);background:rgba(37,211,102,0.14);" title="WhatsApp'ta Paylaş" onclick="shareEventWhatsApp(${ev.id})">${WA_ICON_SVG}</button>
              <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editEvent(${ev.id})">✏️</button>
              <button class="btn btn-xs btn-ghost" onclick="deleteEvent(${ev.id})">✕</button>
            </div>
          </div>
          <div style="margin-top:10px;">
            <button class="btn btn-sm btn-ghost" onclick="exportEventToICS(${ev.id})">📅 Apple Takvim'e Ekle (.ics)</button>
          </div>
        </div>`;
    }).join("") || `<div class="card muted">Bu bölümde etkinlik yok.</div>`}`;
}

function renderVizyonTab() {
  const hasKey = !!(state.config.tmdbKey || "").trim();
  if (!hasKey) {
    return `
      <div class="card">
        <div style="font-weight:700;font-size:15px;margin-bottom:6px;">🎬 Vizyondakiler (TR)</div>
        <div class="muted" style="margin-bottom:10px;">Türkiye'de sinemalarda gösterimde olan filmleri görmek için Ayarlar'da TMDB API anahtarının kayıtlı olması gerekir.</div>
        <button class="btn btn-sm btn-purple" onclick="openSettings()">⚙️ Ayarları Aç</button>
      </div>`;
  }

  const q = vizyonSearch.trim().toLowerCase();
  const filtered = q
    ? vizyonMovies.filter(m =>
        m.title.toLowerCase().includes(q) || (m.originalTitle || "").toLowerCase().includes(q)
      )
    : vizyonMovies;

  const updatedLabel = vizyonUpdatedAt
    ? new Date(vizyonUpdatedAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })
    : "";

  const myFilmIds = new Set((state.films || []).map(f => f.id).filter(Boolean));
  const myFilmNames = new Set((state.films || []).map(f => (f.title || "").toLowerCase()));

  return `
    <div class="card">
      <div class="row" style="margin-bottom:8px;">
        <div>
          <div style="font-weight:700;font-size:15px;">🎬 Türkiye'de Vizyondakiler</div>
          <div class="muted">${updatedLabel ? `TMDB Canlı • ${updatedLabel}` : "TMDB Türkiye vizyon listesi"}</div>
        </div>
        <button class="btn btn-xs btn-ghost" onclick="loadNowPlayingTR(true)">🔄 Yenile</button>
      </div>
      <input id="vizyonSearchInput" value="${escapeHtml(vizyonSearch)}" oninput="setVizyonSearch(this.value)" placeholder="Vizyondaki filmlerde ara..." style="margin:0;font-size:13px;" />
    </div>

    ${vizyonLoading ? `<div class="card muted">🎬 Türkiye'de vizyondaki filmler yükleniyor...</div>` : ""}
    ${vizyonError ? `<div class="card" style="color:#fda4af;">⚠️ ${escapeHtml(vizyonError)}</div>` : ""}

    ${!vizyonLoading && !vizyonError && !filtered.length
      ? `<div class="card muted">${q ? `"${escapeHtml(q)}" ile eşleşen vizyon filmi bulunamadı.` : "Vizyon listesi alınamadı. Yenile'ye basmayı dene."}</div>`
      : filtered.map(m => {
          const inList = myFilmIds.has(m.id) || myFilmNames.has(m.title.toLowerCase());
          const shortOv = m.overview.length > 130 ? m.overview.slice(0, 127) + "..." : m.overview;
          return `
            <div class="card">
              <div style="display:flex;gap:12px;align-items:flex-start;">
                ${m.poster
                  ? `<img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}" style="width:66px;height:98px;object-fit:cover;border-radius:10px;flex-shrink:0;background:rgba(255,255,255,0.06);" loading="lazy" />`
                  : `<div style="width:66px;height:98px;border-radius:10px;background:rgba(139,92,246,0.18);display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0;">🎬</div>`}
                <div style="flex:1;min-width:0;">
                  <div style="font-weight:700;font-size:15px;line-height:1.25;">${escapeHtml(m.title)}</div>
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:4px;">
                    ${m.rating && m.rating !== "0.0" ? `<span class="badge amber">⭐ ${escapeHtml(m.rating)}</span>` : ""}
                    ${m.releaseDate ? `<span class="badge">${formatShortDate(m.releaseDate)}</span>` : ""}
                  </div>
                  ${shortOv ? `<div class="muted" style="margin-top:6px;font-size:12px;line-height:1.4;">${escapeHtml(shortOv)}</div>` : ""}
                  <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">
                    <button class="btn btn-xs btn-purple" onclick="planCinemaFromMovie(${m.id})">🎟️ Sinema Planla</button>
                    <button class="btn btn-xs btn-ghost" onclick="saveVizyonToFilmList(${m.id})">${inList ? "✓ Film Listende" : "+ Film Listeme"}</button>
                  </div>
                </div>
              </div>
            </div>`;
        }).join("")}`;
}

export function renderEtkinlik() {
  const box = document.getElementById("etkinlik-content");
  if (!box) return;
  ["ajanda", "vizyon"].forEach(t => {
    document.getElementById("etkinlikTab-" + t)?.classList.toggle("active", t === currentEtkinlikTab);
  });
  box.innerHTML = currentEtkinlikTab === "vizyon" ? renderVizyonTab() : renderAjandaTab();
}
