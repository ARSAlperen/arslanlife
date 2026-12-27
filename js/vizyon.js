// Türkiye'de vizyondaki filmler: Film bölümünün tam ekranında açılır, TMDB'den gelir.
import { state, saveLocal, formatShortDate, escapeHtml } from "./state.js?v=9.32.2";
import { pushPersonalToCloud } from "./firebase.js?v=9.32.2";
import { showToast, odakKoruyarak, sadeYazi } from "./ui.js?v=9.32.2";
import { tamAc, tamCiz, tamKapat, tamAd, tamBaslik } from "./film-tam.js?v=9.32.2";
import { filmIs, tmdb, tik, anahtar, filmBul } from "./film-veri.js?v=9.32.2";
import { formDoldur } from "./etkinlik.js?v=9.32.2";

const VIZYON_CACHE_KEY = "arslanlife_vizyon_tr_v2", VIZYON_TTL_MS = 6 * 60 * 60 * 1000; // 6 saat önbellek
let vizyonMovies = [], vizyonUpdatedAt = 0, vizyonLoading = false, vizyonError = "", vizyonSearch = "";
const vizyonCiz = () => { if (tamAd() === "vizyon") tamCiz(); };
export function vizyonAc() {
  tamAc("vizyon", () => `${tamBaslik("Vizyondakiler")}<div class="ft-ic">${vizyonHtml()}</div>`);
  if (!vizyonMovies.length && !vizyonLoading) loadNowPlayingTR(false);
}
filmIs({ vizyon: vizyonAc });

export function setVizyonSearch(val) {
  vizyonSearch = val || "";
  odakKoruyarak(vizyonCiz);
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
    vizyonCiz();
    return;
  }
  if (!force) {
    const cached = readVizyonCache();
    if (cached) {
      vizyonMovies = cached.movies;
      vizyonUpdatedAt = cached.fetchedAt;
      vizyonError = "";
      vizyonCiz();
      return;
    }
  }
  if (vizyonLoading) return;
  vizyonLoading = true;
  vizyonError = "";
  vizyonCiz();
  try {
    const data = await tmdb("movie/now_playing", "&region=TR&page=1", 10000);
    if (!data) throw new Error("Vizyondaki filmler alınamadı. İnterneti ya da TMDB anahtarını kontrol et.");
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
    vizyonCiz();
  }
}

export function planCinemaFromMovie(tmdbId) {
  const m = vizyonMovies.find(x => x.id === tmdbId);
  if (!m) return;
  tamKapat();
  formDoldur({ title: m.title, cat: "Sinema", note: m.rating ? `TMDB ⭐ ${m.rating}, vizyon filmi` : "Vizyon filmi" }, "evVenueInput");
  showToast(`🎬 "${m.title}" forma yazıldı, salonu ve saati seçip ekle.`, { type: "success", duration: 3500 });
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
  vizyonCiz();
  showToast(`🎬 "${m.title}" Film & Dizi listene eklendi!`, { type: "success" });
}

// Kapağa ya da ada dokununca filmin sayfası açılır. Kayıt saklanır: liste yeniden çizilince sayfaya gelen bilgi kaybolmaz.
const sayfaKayitlari = new Map();
function sayfaKaydi(m) {
  const x = { id: m.id, media_type: "movie", title: m.title, originalTitle: m.originalTitle, year: (m.releaseDate || "").slice(0, 4), poster: m.poster.replace("/w185/", "/w342/"), vote: m.rating || "-", genres: [], overview: m.overview };
  const listede = filmBul(x);
  if (listede) return listede;
  if (!sayfaKayitlari.has(m.id)) sayfaKayitlari.set(m.id, x);
  return sayfaKayitlari.get(m.id);
}

function vizyonHtml() {
  const hasKey = !!(state.config.tmdbKey || "").trim();
  if (!hasKey) {
    return `
      <div class="card">
        <div style="font-weight:700;font-size:15px;margin-bottom:6px;">🎬 Vizyondakiler (TR)</div>
        <div class="muted" style="margin-bottom:10px;">Türkiye'de sinemalarda gösterimde olan filmleri görmek için Ayarlar'da TMDB API anahtarının kayıtlı olması gerekir.</div>
        <button class="btn btn-sm btn-purple" onclick="openSettings()">⚙️ Ayarları Aç</button>
      </div>`;
  }

  const q = sadeYazi(vizyonSearch);
  const filtered = q
    ? vizyonMovies.filter(m =>
        sadeYazi(m.title).includes(q) || sadeYazi(m.originalTitle).includes(q)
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
          const ac = tik("detay", anahtar(sayfaKaydi(m))), sade = "border:0;background:none;padding:0;color:inherit;font:inherit;text-align:left;cursor:pointer;";
          return `
            <div class="card">
              <div style="display:flex;gap:12px;align-items:flex-start;">
                <button type="button" ${ac} aria-label="${escapeHtml(m.title)} sayfası" style="${sade}flex-shrink:0;">
                ${m.poster
                  ? `<img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}" style="width:66px;height:98px;object-fit:cover;border-radius:10px;flex-shrink:0;background:rgba(255,255,255,0.06);" loading="lazy" />`
                  : `<div style="width:66px;height:98px;border-radius:10px;background:rgba(139,92,246,0.18);display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0;">🎬</div>`}
                </button>
                <div style="flex:1;min-width:0;">
                  <button type="button" ${ac} style="${sade}display:block;font-weight:700;font-size:15px;line-height:1.25;">${escapeHtml(m.title)}</button>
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
