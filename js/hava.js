import { todayISO, state, saveLocal, escapeHtml } from "./state.js?v=8.37.0";
import { pushPersonalToCloud } from "./firebase.js?v=8.37.0";
import { showToast, fetchWithTimeout } from "./ui.js?v=8.37.0";

const WEATHER_CACHE_KEY = "arslanlife_weather_cache_v1";
const CACHE_TTL_MS = 15 * 60 * 1000;

let weatherLoading = false;
let weatherError = "";
let currentWeatherData = null; // { locLabel, lat, lng, fetchedAt, main, models, consensus }
let silentFetchPromise = null;
let searchResults = [];
let searchingLoc = false;
let showModelCompare = false;
let onHomeRefresh = () => {};

export function registerHavaHook(cb) {
  onHomeRefresh = cb;
}

function wmoInfo(code) {
  const c = Number(code);
  if (c === 0) return { icon: "☀️", text: "Açık" };
  if (c === 1) return { icon: "🌤️", text: "Az Bulutlu" };
  if (c === 2) return { icon: "⛅", text: "Parçalı Bulutlu" };
  if (c === 3) return { icon: "☁️", text: "Kapalı" };
  if (c === 45 || c === 48) return { icon: "🌫️", text: "Sisli" };
  if (c >= 51 && c <= 57) return { icon: "🌦️", text: "Çiseleme" };
  if (c >= 61 && c <= 67) return { icon: "🌧️", text: "Yağmurlu" };
  if (c >= 71 && c <= 77) return { icon: "❄️", text: "Karlı" };
  if (c >= 80 && c <= 82) return { icon: "🌧️", text: "Sağanak" };
  if (c === 85 || c === 86) return { icon: "🌨️", text: "Kar Sağanağı" };
  if (c >= 95) return { icon: "⛈️", text: "Gök Gürültülü" };
  return { icon: "⛅", text: "Değişken" };
}

function windDirTR(deg) {
  if (deg == null || isNaN(deg)) return "";
  const dirs = ["K", "KD", "D", "GD", "G", "GB", "B", "KB"];
  return dirs[Math.round(((deg % 360) / 45)) % 8];
}

function formatDayNameTR(iso, idx) {
  if (idx === 0) return "Bugün";
  if (idx === 1) return "Yarın";
  try {
    const d = new Date(iso + "T12:00:00");
    return d.toLocaleDateString("tr-TR", { weekday: "short", day: "numeric" });
  } catch {
    return iso;
  }
}

function getCache() {
  try { return JSON.parse(localStorage.getItem(WEATHER_CACHE_KEY) || "{}"); }
  catch { return {}; }
}

function setCache(key, payload) {
  try {
    const all = getCache();
    all[key] = payload;
    // Keep at most 8 cached locations
    const keys = Object.keys(all);
    if (keys.length > 8) {
      keys.sort((a, b) => (all[a].fetchedAt || 0) - (all[b].fetchedAt || 0));
      delete all[keys[0]];
    }
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(all));
  } catch {}
}

function ensureWeatherState() {
  if (!state.weather || typeof state.weather !== "object") {
    state.weather = { locations: [], selectedId: "gps", lastGps: null };
  }
  if (!Array.isArray(state.weather.locations)) state.weather.locations = [];
  return state.weather;
}

function getActiveLocationObj() {
  const w = ensureWeatherState();
  if (w.selectedId && w.selectedId !== "gps") {
    const found = w.locations.find(l => l.id === w.selectedId);
    if (found) return found;
  }
  if (w.lastGps && typeof w.lastGps.lat === "number") {
    return { id: "gps", name: w.lastGps.name || "Konumum", lat: w.lastGps.lat, lng: w.lastGps.lng };
  }
  if (w.locations.length) return w.locations[0];
  return null;
}

function getBrowserGPS() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Bu cihazda GPS desteği yok."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      err => {
        if (err.code === 1) {
          reject(new Error("Konum izni reddedildi. Safari ayarlarından izin verin."));
          return;
        }
        navigator.geolocation.getCurrentPosition(
          pos2 => resolve({ lat: pos2.coords.latitude, lng: pos2.coords.longitude }),
          () => reject(new Error("GPS konumu alınamadı. Şehir arayarak ekleyebilirsin.")),
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 120000 }
    );
  });
}

async function reverseLabel(lat, lng) {
  try {
    const r = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=json&accept-language=tr&lat=${lat}&lon=${lng}`,
      {},
      7000
    );
    const data = await r.json();
    const a = data.address || {};
    const district = a.suburb || a.town || a.city_district || a.county || "";
    const city = a.city || a.province || a.state || "";
    return [district, city].filter(Boolean).slice(0, 2).join(", ") || `${lat.toFixed(2)}, ${lng.toFixed(2)}`;
  } catch {
    return `${lat.toFixed(2)}, ${lng.toFixed(2)}`;
  }
}

function parseMultiModels(raw) {
  if (!raw || !raw.current || !raw.daily) return [];
  const defs = [
    { key: "ecmwf_ifs025", label: "ECMWF", desc: "Avrupa" },
    { key: "gfs_seamless", label: "GFS", desc: "NOAA" },
    { key: "icon_seamless", label: "ICON", desc: "DWD" }
  ];
  const out = [];
  defs.forEach(d => {
    const c = raw.current;
    const dy = raw.daily;
    const temp = c[`temperature_2m_${d.key}`];
    const wind = c[`wind_speed_10m_${d.key}`];
    const wcode = c[`weather_code_${d.key}`];
    const max0 = dy[`temperature_2m_max_${d.key}`]?.[0];
    const min0 = dy[`temperature_2m_min_${d.key}`]?.[0];
    const rain0 = dy[`precipitation_sum_${d.key}`]?.[0];
    const windMax0 = dy[`wind_speed_10m_max_${d.key}`]?.[0];
    const max1 = dy[`temperature_2m_max_${d.key}`]?.[1];
    const min1 = dy[`temperature_2m_min_${d.key}`]?.[1];
    const rain1 = dy[`precipitation_sum_${d.key}`]?.[1];
    if (typeof temp === "number" || typeof max0 === "number") {
      out.push({
        id: d.key,
        label: d.label,
        desc: d.desc,
        temp: typeof temp === "number" ? Math.round(temp * 10) / 10 : null,
        wind: typeof wind === "number" ? Math.round(wind) : null,
        code: wcode ?? null,
        todayMax: typeof max0 === "number" ? Math.round(max0) : null,
        todayMin: typeof min0 === "number" ? Math.round(min0) : null,
        todayRain: typeof rain0 === "number" ? Math.round(rain0 * 10) / 10 : 0,
        todayWindMax: typeof windMax0 === "number" ? Math.round(windMax0) : null,
        tomMax: typeof max1 === "number" ? Math.round(max1) : null,
        tomMin: typeof min1 === "number" ? Math.round(min1) : null,
        tomRain: typeof rain1 === "number" ? Math.round(rain1 * 10) / 10 : 0
      });
    }
  });
  return out;
}

function buildConsensus(main, models) {
  const cur = main?.current || {};
  const temps = models.map(m => m.temp).filter(v => typeof v === "number");
  const winds = models.map(m => m.wind).filter(v => typeof v === "number");

  const avgTemp = temps.length
    ? Math.round((temps.reduce((a, b) => a + b, 0) / temps.length) * 10) / 10
    : (typeof cur.temperature_2m === "number" ? Math.round(cur.temperature_2m * 10) / 10 : null);
  const avgWind = winds.length
    ? Math.round(winds.reduce((a, b) => a + b, 0) / winds.length)
    : (typeof cur.wind_speed_10m === "number" ? Math.round(cur.wind_speed_10m) : 0);

  const spread = temps.length >= 2 ? Math.round((Math.max(...temps) - Math.min(...temps)) * 10) / 10 : 0;
  let confidence = { level: "high", label: "Yüksek Uyum", badgeClass: "green" };
  if (spread >= 3.0) {
    confidence = { level: "low", label: `Modeller Ayrışıyor (±${spread}°C)`, badgeClass: "amber" };
  } else if (spread >= 1.6) {
    confidence = { level: "mid", label: `Orta Uyum (±${spread}°C)`, badgeClass: "cyan" };
  } else if (temps.length >= 2) {
    confidence = { level: "high", label: `Yüksek Uyum (±${spread}°C)`, badgeClass: "green" };
  }

  return { avgTemp, avgWind, spread, confidence, modelCount: models.length };
}

async function fetchWeatherForCoords(lat, lng, label, force = false) {
  const cacheKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  if (!force) {
    const cached = getCache()[cacheKey];
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
      currentWeatherData = { ...cached, locLabel: label || cached.locLabel };
      return currentWeatherData;
    }
  }

  const mainUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&timezone=auto`
    + `&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m`
    + `&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m`
    + `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,uv_index_max,sunrise,sunset`
    + `&forecast_days=7`;

  const multiUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&timezone=auto`
    + `&models=ecmwf_ifs025,gfs_seamless,icon_seamless`
    + `&current=temperature_2m,wind_speed_10m,weather_code`
    + `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max`
    + `&forecast_days=2`;

  const [mainRes, multiRes] = await Promise.all([
    fetchWithTimeout(mainUrl, {}, 12000),
    fetchWithTimeout(multiUrl, {}, 12000).catch(() => null)
  ]);

  if (!mainRes.ok) throw new Error(`Hava servisi yanıt vermedi (HTTP ${mainRes.status})`);
  const mainData = await mainRes.json();
  let multiData = null;
  if (multiRes && multiRes.ok) {
    try { multiData = await multiRes.json(); } catch {}
  }

  const models = parseMultiModels(multiData);
  const consensus = buildConsensus(mainData, models);
  const payload = {
    locLabel: label,
    lat,
    lng,
    fetchedAt: Date.now(),
    main: mainData,
    models,
    consensus
  };
  setCache(cacheKey, payload);
  currentWeatherData = payload;
  return payload;
}

export async function refreshWeather(force = false) {
  const loc = getActiveLocationObj();
  if (!loc) {
    renderHava();
    return;
  }
  weatherLoading = true;
  weatherError = "";
  renderHava();
  try {
    await fetchWeatherForCoords(loc.lat, loc.lng, loc.name, force);
  } catch (e) {
    weatherError = e.message || "Hava durumu alınamadı.";
  } finally {
    weatherLoading = false;
    renderHava();
    onHomeRefresh();
  }
}

export async function useMyLocationWeather() {
  const w = ensureWeatherState();
  weatherLoading = true;
  weatherError = "";
  renderHava();
  try {
    const pos = await getBrowserGPS();
    const label = await reverseLabel(pos.lat, pos.lng);
    w.lastGps = { lat: pos.lat, lng: pos.lng, name: label };
    w.selectedId = "gps";
    saveLocal();
    pushPersonalToCloud();
    await fetchWeatherForCoords(pos.lat, pos.lng, label, true);
    showToast(`📍 ${label} hava durumu güncellendi`, { type: "success" });
  } catch (e) {
    weatherError = e.message || "Konum alınamadı.";
    showToast(weatherError, { type: "error" });
  } finally {
    weatherLoading = false;
    renderHava();
    onHomeRefresh();
  }
}

export async function searchWeatherCity() {
  const inp = document.getElementById("weatherCitySearchInput");
  const q = (inp ? inp.value : "").trim();
  if (!q) return;
  searchingLoc = true;
  searchResults = [];
  renderHava();
  try {
    const r = await fetchWithTimeout(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=tr&format=json`,
      {},
      10000
    );
    const data = await r.json();
    searchResults = (data.results || []).map(x => ({
      name: x.name,
      sub: [x.admin1, x.country].filter(Boolean).join(", "),
      lat: x.latitude,
      lng: x.longitude
    }));
    if (!searchResults.length) showToast(`"${q}" için konum bulunamadı.`, { type: "error" });
  } catch (e) {
    showToast("Şehir araması başarısız: " + (e.message || ""), { type: "error" });
  } finally {
    searchingLoc = false;
    renderHava();
  }
}

export async function addWeatherLocationFromSearch(idx) {
  const item = searchResults[idx];
  if (!item) return;
  const w = ensureWeatherState();
  const label = item.name;
  const existing = w.locations.find(l => Math.abs(l.lat - item.lat) < 0.02 && Math.abs(l.lng - item.lng) < 0.02);
  let targetId;
  if (existing) {
    targetId = existing.id;
  } else {
    targetId = "loc_" + Date.now();
    w.locations.push({ id: targetId, name: label, sub: item.sub, lat: item.lat, lng: item.lng });
  }
  w.selectedId = targetId;
  searchResults = [];
  saveLocal();
  pushPersonalToCloud();
  await refreshWeather(true);
  showToast(`${label} lokasyonlarına eklendi`, { type: "success" });
}

export async function selectWeatherLocation(id) {
  const w = ensureWeatherState();
  w.selectedId = id;
  saveLocal();
  pushPersonalToCloud();
  if (id === "gps" && !w.lastGps) {
    await useMyLocationWeather();
  } else {
    await refreshWeather(false);
  }
}

export function removeWeatherLocation(id) {
  const w = ensureWeatherState();
  const idx = w.locations.findIndex(l => l.id === id);
  if (idx === -1) return;
  const removed = w.locations.splice(idx, 1)[0];
  if (w.selectedId === id) {
    w.selectedId = w.lastGps ? "gps" : (w.locations[0]?.id || "gps");
  }
  saveLocal();
  pushPersonalToCloud();
  refreshWeather(false);
  showToast(`"${removed.name}" kaldırıldı`, {
    duration: 4000,
    undoLabel: "Geri Al",
    onUndo: () => {
      w.locations.splice(idx, 0, removed);
      w.selectedId = removed.id;
      saveLocal();
      pushPersonalToCloud();
      refreshWeather(false);
    }
  });
}

export function toggleWeatherModelCompare() {
  showModelCompare = !showModelCompare;
  renderHava();
}

function hydrateWeatherFromCache() {
  const loc = getActiveLocationObj();
  if (!loc) return false;
  const cacheKey = `${loc.lat.toFixed(2)},${loc.lng.toFixed(2)}`;
  if (currentWeatherData && `${Number(currentWeatherData.lat).toFixed(2)},${Number(currentWeatherData.lng).toFixed(2)}` === cacheKey) {
    return true;
  }
  const cached = getCache()[cacheKey];
  if (cached && cached.main?.current) {
    currentWeatherData = { ...cached, locLabel: loc.name || cached.locLabel };
    return true;
  }
  return false;
}

export async function initHomeWeatherSilent(force = false) {
  const loc = getActiveLocationObj();
  if (!loc) {
    renderHomeWeatherStrip();
    return;
  }
  hydrateWeatherFromCache();
  renderHomeWeatherStrip();
  const cacheKey = `${loc.lat.toFixed(2)},${loc.lng.toFixed(2)}`;
  const sameLoc = currentWeatherData && `${Number(currentWeatherData.lat).toFixed(2)},${Number(currentWeatherData.lng).toFixed(2)}` === cacheKey;
  if (!force && sameLoc && currentWeatherData.fetchedAt && Date.now() - currentWeatherData.fetchedAt < CACHE_TTL_MS) {
    return;
  }
  if (silentFetchPromise) return silentFetchPromise;
  silentFetchPromise = (async () => {
    try {
      await fetchWeatherForCoords(loc.lat, loc.lng, loc.name, force);
    } catch {}
    finally {
      silentFetchPromise = null;
      renderHomeWeatherStrip();
      const havaView = document.getElementById("view-hava");
      if (havaView && !havaView.classList.contains("hidden")) renderHava();
    }
  })();
  return silentFetchPromise;
}

export function simdikiHava() {
  if (!currentWeatherData) hydrateWeatherFromCache();
  const c = currentWeatherData?.main?.current;
  return c?.temperature_2m == null ? null : { kod: c.weather_code, derece: Math.round(c.temperature_2m), ikon: wmoInfo(c.weather_code).icon };
}
// Bugünün gün doğumu ve batımı, dakika olarak; veri yoksa Ankara'nın mevsim ortalaması.
export function gunesSaati() {
  const g = currentWeatherData?.main?.daily, dk = (t) => (t ? Number(t.slice(11, 13)) * 60 + Number(t.slice(14, 16)) : null), i = (g?.time || []).indexOf(todayISO());
  const d = i >= 0 ? dk(g.sunrise?.[i]) : null, b = i >= 0 ? dk(g.sunset?.[i]) : null;
  if (d && b) return [d, b];
  const yil = (Date.now() - new Date(new Date().getFullYear(), 5, 21)) / 86400000, k = Math.cos(yil / 365 * 2 * Math.PI);
  return [Math.round(406 - 84 * k), Math.round(1128 + 90 * k)];
}
// Son 18 saatte kaç saat kar yağdığına ve sıcaklığa göre çatıdaki kar: 0 yok, 1 ince, 2 kalın.
export function karBirikimi() {
  const h = currentWeatherData?.main?.hourly, d = simdikiHava(), kar = (k) => [71, 73, 75, 77, 85, 86].includes(k);
  if (!d) return 0;
  const simdi = Date.now(), n = (h?.time || []).filter((t, i) => { const f = simdi - new Date(t).getTime(); return f >= 0 && f < 18 * 3600000 && kar(h.weather_code?.[i]); }).length;
  return kar(d.kod) ? (n >= 3 ? 2 : 1) : n && d.derece <= 2 ? (n >= 5 ? 2 : 1) : 0;
}
// Bir günün saat saat yağış olasılığı (24 değer), veri yoksa boş dizi.
export function saatlikYagis(isoDate) {
  let h = currentWeatherData?.main?.hourly;
  if (!h) {
    try {
      const all = getCache(), loc = getActiveLocationObj(), e = (loc && all[`${loc.lat.toFixed(2)},${loc.lng.toFixed(2)}`]) || Object.values(all)[0];
      h = e?.main?.hourly || e?.data?.main?.hourly;
    } catch {}
  }
  const out = [];
  (h?.time || []).forEach((t, i) => { if (t.startsWith(isoDate)) out[Number(t.slice(11, 13))] = Math.round(h.precipitation_probability?.[i] ?? 0); });
  return out;
}

export function getForecastForDate(isoDate) {
  if (!isoDate) return null;
  let daily = currentWeatherData?.main?.daily;
  if (!daily) {
    try {
      const all = getCache();
      const loc = getActiveLocationObj();
      const key = loc ? `${loc.lat.toFixed(2)},${loc.lng.toFixed(2)}` : null;
      const entry = (key && all[key]) || Object.values(all)[0];
      daily = entry?.main?.daily || entry?.data?.main?.daily || null;
    } catch {}
  }
  if (!daily || !Array.isArray(daily.time)) return null;
  const idx = daily.time.indexOf(isoDate);
  if (idx < 0) return null;
  const code = daily.weather_code?.[idx];
  const info = wmoInfo(code);
  const min = daily.temperature_2m_min?.[idx] != null ? Math.round(daily.temperature_2m_min[idx]) : null;
  const max = daily.temperature_2m_max?.[idx] != null ? Math.round(daily.temperature_2m_max[idx]) : null;
  const rainProb = Math.round(daily.precipitation_probability_max?.[idx] ?? 0);
  const rainy = rainProb >= 50 || (code >= 51 && code <= 99);
  const lbl = info.text || info.label || "Yağışlı";
  return { date: isoDate, code, icon: info.icon, label: lbl, text: lbl, min, max, rainProb, rainy };
}

export function renderHomeWeatherStrip() {
  hydrateWeatherFromCache();
  const pill = document.getElementById("homeWeatherPill");
  const el = document.getElementById("homeWeatherText");
  const curW = currentWeatherData?.main?.current;
  if (pill) {
    if (curW && curW.temperature_2m != null) {
      const infoP = wmoInfo(curW.weather_code);
      pill.textContent = `${infoP.icon} ${Math.round(curW.temperature_2m)}°`;
    } else {
      pill.textContent = "⛅";
    }
  }
  if (!el) return;
  const loc = getActiveLocationObj();
  if (!currentWeatherData || !currentWeatherData.main?.current) {
    el.textContent = loc
      ? `⛅ ${loc.name}: Yükleniyor...`
      : "⛅ Hava Durumu: Konum seç veya GPS ile canlı gör";
    return;
  }
  const cur = currentWeatherData.main.current;
  const dy = currentWeatherData.main.daily || {};
  const info = wmoInfo(cur.weather_code);
  const temp = currentWeatherData.consensus?.avgTemp ?? Math.round(cur.temperature_2m);
  const wind = currentWeatherData.consensus?.avgWind ?? Math.round(cur.wind_speed_10m || 0);
  const rainProb = dy.precipitation_probability_max?.[0] ?? 0;
  const shortLoc = (currentWeatherData.locLabel || loc?.name || "").split(",")[0];
  el.textContent = `${info.icon} ${shortLoc}: ${Math.round(temp)}°C • 💨 ${wind} km/s • 💧 %${rainProb}`;
}

function buildQuickAdvice(cur, daily) {
  const tips = [];
  const rainProb = daily?.precipitation_probability_max?.[0] ?? 0;
  const gust = Math.round(cur?.wind_gusts_10m || 0);
  const uv = daily?.uv_index_max?.[0] ?? 0;
  const minT = daily?.temperature_2m_min?.[0];
  const curT = cur?.temperature_2m;

  if (rainProb >= 60 && gust >= 35) tips.push("Yağmur ve kuvvetli rüzgar var; şemsiye yerine yağmurluk daha iyi olur.");
  else if (rainProb >= 50) tips.push(`Bugün yağış ihtimali %${rainProb}; yanına şemsiye al.`);
  if (gust >= 40) tips.push(`Rüzgar hamleleri ${gust} km/s'ye çıkabilir.`);
  if (uv >= 6) tips.push(`UV indeksi yüksek (${Math.round(uv)}); güneş gözlüğü / krem önerilir.`);
  if (typeof curT === "number" && typeof minT === "number" && curT - minT >= 7) {
    tips.push(`Akşam sıcaklık ${Math.round(minT)}°C'ye kadar düşecek; ince bir katman al.`);
  }
  return tips[0] || "";
}

export function renderHava() {
  const box = document.getElementById("hava-content");
  if (!box) return;
  const w = ensureWeatherState();
  const activeLoc = getActiveLocationObj();

  // Location chips
  const chipsHtml = `
    <div class="chip-row" style="margin-bottom:10px;">
      <div class="chip ${w.selectedId === "gps" ? "active" : ""}" onclick="useMyLocationWeather()">📍 ${w.lastGps ? escapeHtml(w.lastGps.name.split(",")[0]) : "Konumum"}</div>
      ${w.locations.map(l => `
        <div class="chip ${w.selectedId === l.id ? "active" : ""}" style="display:inline-flex;align-items:center;gap:6px;" onclick="selectWeatherLocation('${l.id}')">
          <span>${escapeHtml(l.name)}</span>
          <span style="color:#fda4af;font-weight:700;padding-left:2px;" onclick="event.stopPropagation();removeWeatherLocation('${l.id}')">×</span>
        </div>`).join("")}
    </div>`;

  // Search box
  const searchHtml = `
    <div class="card">
      ${chipsHtml}
      <div class="row" style="gap:6px;">
        <input id="weatherCitySearchInput" placeholder="Şehir veya ilçe ekle (örn. Etimesgut, Viyana)..." style="margin:0;font-size:13px;" onkeydown="if(event.key==='Enter')searchWeatherCity()" />
        <button class="btn btn-sm btn-cyan" onclick="searchWeatherCity()">${searchingLoc ? "..." : "Ara"}</button>
      </div>
      ${searchResults.length ? `
        <div style="margin-top:8px;">
          ${searchResults.map((r, i) => `
            <div class="list-item" style="cursor:pointer;" onclick="addWeatherLocationFromSearch(${i})">
              <div>
                <div style="font-weight:600;font-size:13px;">📍 ${escapeHtml(r.name)}</div>
                <div class="muted">${escapeHtml(r.sub)}</div>
              </div>
              <span class="badge green">+ Ekle</span>
            </div>`).join("")}
        </div>` : ""}
    </div>`;

  if (weatherLoading && !currentWeatherData) {
    box.innerHTML = searchHtml + `<div class="card muted" style="text-align:center;padding:28px;">⛅ 3 meteoroloji kaynağından canlı veriler alınıyor (ECMWF, GFS, ICON)...</div>`;
    return;
  }

  if (weatherError && !currentWeatherData) {
    box.innerHTML = searchHtml + `<div class="card" style="border-color:rgba(244,63,94,0.45);"><div style="color:#fda4af;font-size:13px;">⚠️ ${escapeHtml(weatherError)}</div></div>`;
    return;
  }

  if (!currentWeatherData || !currentWeatherData.main?.current) {
    box.innerHTML = searchHtml + `
      <div class="card" style="text-align:center;padding:24px;">
        <div style="font-size:38px;margin-bottom:8px;">⛅</div>
        <div style="font-weight:700;margin-bottom:6px;">Canlı Çoklu Kaynak Hava Durumu</div>
        <div class="muted" style="margin-bottom:14px;">ECMWF, GFS ve ICON modellerini karşılaştırarak anlık sıcaklık, rüzgar ve 7 günlük tahmini gör.</div>
        <button class="btn btn-cyan" onclick="useMyLocationWeather()">📍 Konumumu Kullan</button>
      </div>`;
    return;
  }

  const cur = currentWeatherData.main.current;
  const hourly = currentWeatherData.main.hourly || {};
  const daily = currentWeatherData.main.daily || {};
  const cons = currentWeatherData.consensus || {};
  const models = currentWeatherData.models || [];
  const info = wmoInfo(cur.weather_code);
  const displayTemp = cons.avgTemp != null ? Math.round(cons.avgTemp) : Math.round(cur.temperature_2m);
  const feels = Math.round(cur.apparent_temperature ?? cur.temperature_2m);
  const wind = cons.avgWind != null ? cons.avgWind : Math.round(cur.wind_speed_10m || 0);
  const gust = Math.round(cur.wind_gusts_10m || wind);
  const windDir = windDirTR(cur.wind_direction_10m);
  const hum = Math.round(cur.relative_humidity_2m || 0);
  const uv = daily.uv_index_max?.[0] != null ? Math.round(daily.uv_index_max[0]) : "-";
  const rainProb0 = daily.precipitation_probability_max?.[0] ?? 0;
  const sunrise = (daily.sunrise?.[0] || "").slice(11, 16);
  const sunset = (daily.sunset?.[0] || "").slice(11, 16);
  const advice = buildQuickAdvice(cur, daily);
  const updatedTime = new Date(currentWeatherData.fetchedAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

  // Build next 24h hourly pills starting from current local hour
  const nowStr = (cur.time || "").slice(0, 13);
  const hTimes = hourly.time || [];
  let startIdx = hTimes.findIndex(t => t.slice(0, 13) >= nowStr);
  if (startIdx < 0) startIdx = 0;
  const hourlyPills = hTimes.slice(startIdx, startIdx + 24).map((t, offset) => {
    const i = startIdx + offset;
    const hInfo = wmoInfo(hourly.weather_code?.[i]);
    const hTemp = Math.round(hourly.temperature_2m?.[i] ?? 0);
    const hRain = hourly.precipitation_probability?.[i] ?? 0;
    const hWind = Math.round(hourly.wind_speed_10m?.[i] ?? 0);
    return `
      <div class="hour-pill">
        <div class="muted" style="font-size:10px;">${offset === 0 ? "Şimdi" : t.slice(11, 16)}</div>
        <div style="font-size:18px;margin:2px 0;">${hInfo.icon}</div>
        <div style="font-weight:700;font-size:13px;">${hTemp}°</div>
        <div style="font-size:10px;color:#67e8f9;">💧%${hRain}</div>
        <div class="muted" style="font-size:9px;">💨${hWind}</div>
      </div>`;
  }).join("");

  // Build 7-day forecast rows
  const dTimes = daily.time || [];
  const allMin = Math.min(...(daily.temperature_2m_min || [0]));
  const allMax = Math.max(...(daily.temperature_2m_max || [30]));
  const span = Math.max(1, allMax - allMin);
  const dailyRows = dTimes.slice(0, 7).map((dt, i) => {
    const dInfo = wmoInfo(daily.weather_code?.[i]);
    const mn = Math.round(daily.temperature_2m_min?.[i] ?? 0);
    const mx = Math.round(daily.temperature_2m_max?.[i] ?? 0);
    const rProb = daily.precipitation_probability_max?.[i] ?? 0;
    const wMax = Math.round(daily.wind_speed_10m_max?.[i] ?? 0);
    const leftPct = Math.round(((mn - allMin) / span) * 100);
    const widthPct = Math.max(12, Math.round(((mx - mn) / span) * 100));
    return `
      <div class="day-row">
        <div style="width:68px;font-size:12px;font-weight:600;">${formatDayNameTR(dt, i)}</div>
        <div style="width:26px;text-align:center;font-size:16px;">${dInfo.icon}</div>
        <div style="width:42px;font-size:11px;color:#67e8f9;">💧%${rProb}</div>
        <div style="width:28px;text-align:right;font-size:12px;" class="muted">${mn}°</div>
        <div class="temp-bar-track">
          <div class="temp-bar-fill" style="left:${leftPct}%;width:${widthPct}%;"></div>
        </div>
        <div style="width:28px;font-size:12px;font-weight:700;">${mx}°</div>
        <div style="width:40px;text-align:right;font-size:10px;" class="muted">💨${wMax}</div>
      </div>`;
  }).join("");

  // Multi-source comparison card (ECMWF vs GFS vs ICON)
  const compareHtml = models.length ? `
    <div class="card">
      <div class="row" style="cursor:pointer;" onclick="toggleWeatherModelCompare()">
        <div>
          <div style="font-weight:700;font-size:14px;">🛰️ Çoklu Kaynak Karşılaştırması (${models.length} Model)</div>
          <div class="muted">ECMWF (Avrupa) • GFS (NOAA) • ICON (DWD)</div>
        </div>
        <button class="btn btn-xs btn-ghost">${showModelCompare ? "Gizle" : "Göster"}</button>
      </div>
      ${showModelCompare ? `
        <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px;">
          ${models.map(m => {
            const mi = wmoInfo(m.code ?? cur.weather_code);
            return `
              <div class="model-row">
                <div style="min-width:74px;">
                  <div style="font-weight:700;font-size:13px;">${m.label}</div>
                  <div class="muted" style="font-size:10px;">${m.desc}</div>
                </div>
                <div style="font-size:16px;">${mi.icon}</div>
                <div style="flex:1;font-size:12px;">
                  <b>${m.temp != null ? m.temp + "°C" : "-"}</b> • 💨 ${m.wind ?? "-"} km/s
                  <div class="muted" style="font-size:10px;">Bugün: ${m.todayMin ?? "-"}°/${m.todayMax ?? "-"}° (${m.todayRain}mm) • Yarın: ${m.tomMin ?? "-"}°/${m.tomMax ?? "-"}° (${m.tomRain}mm)</div>
                </div>
              </div>`;
          }).join("")}
        </div>` : ""}
    </div>` : "";

  box.innerHTML = `
    ${searchHtml}
    ${weatherError ? `<div class="muted" style="color:#fcd34d;margin-bottom:8px;">⚠️ ${escapeHtml(weatherError)} (önbellek gösteriliyor)</div>` : ""}

    <div class="card weather-hero">
      <div class="row" style="margin-bottom:6px;">
        <div>
          <div style="font-weight:700;font-size:16px;">📍 ${escapeHtml(currentWeatherData.locLabel || activeLoc?.name || "")}</div>
          <div class="muted">${info.text} • ${updatedTime}</div>
        </div>
        <button class="btn btn-xs btn-ghost" onclick="refreshWeather(true)">${weatherLoading ? "..." : "↻ Yenile"}</button>
      </div>

      <div class="row" style="margin:10px 0 12px;">
        <div style="display:flex;align-items:center;gap:12px;">
          <span style="font-size:46px;line-height:1;">${info.icon}</span>
          <div>
            <div style="font-size:38px;font-weight:800;line-height:1;">${displayTemp}°C</div>
            <div class="muted" style="margin-top:3px;">Hissedilen: ${feels}°C</div>
          </div>
        </div>
        ${cons.confidence ? `<span class="badge ${cons.confidence.badgeClass}" style="font-size:10px;">${escapeHtml(cons.confidence.label)}</span>` : ""}
      </div>

      <div class="grid-4">
        <div class="macro-box">
          <div class="macro-lbl">Rüzgar</div>
          <div class="macro-val" style="font-size:14px;">${wind} <span style="font-size:10px;font-weight:500;">km/s</span></div>
          <div class="muted" style="font-size:10px;">${windDir} • Hamle ${gust}</div>
        </div>
        <div class="macro-box">
          <div class="macro-lbl">Yağış</div>
          <div class="macro-val" style="font-size:14px;color:#67e8f9;">%${rainProb0}</div>
          <div class="muted" style="font-size:10px;">${daily.precipitation_sum?.[0] ?? 0} mm</div>
        </div>
        <div class="macro-box">
          <div class="macro-lbl">Nem</div>
          <div class="macro-val" style="font-size:14px;">%${hum}</div>
          <div class="muted" style="font-size:10px;">UV: ${uv}</div>
        </div>
        <div class="macro-box">
          <div class="macro-lbl">Güneş</div>
          <div class="macro-val" style="font-size:12px;">🌅 ${sunrise || "-"}</div>
          <div class="muted" style="font-size:10px;">🌇 ${sunset || "-"}</div>
        </div>
      </div>

      ${advice ? `<div class="rec-why" style="margin-top:10px;">💡 ${escapeHtml(advice)}</div>` : ""}
    </div>

    <div class="card">
      <div style="font-weight:700;font-size:14px;margin-bottom:8px;">🕒 Saatlik Tahmin (24 Saat)</div>
      <div class="hourly-strip">${hourlyPills}</div>
    </div>

    ${compareHtml}

    <div class="card">
      <div style="font-weight:700;font-size:14px;margin-bottom:8px;">📅 7 Günlük Tahmin</div>
      ${dailyRows}
    </div>`;
}
