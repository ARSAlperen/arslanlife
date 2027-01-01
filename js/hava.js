import { pencereHtml } from "./pencere.js?v=9.89.3";
import { todayISO, state, saveLocal, escapeHtml, haversineKm } from "./state.js?v=9.89.3";
import { pushPersonalToCloud } from "./firebase.js?v=9.89.3";
import { showToast, fetchWithTimeout } from "./ui.js?v=9.89.3";

const WEATHER_CACHE_KEY = "arslanlife_weather_cache_v1";
const CACHE_TTL_MS = 15 * 60 * 1000;

let weatherLoading = false;
let weatherError = "";
let currentWeatherData = null; // { locLabel, lat, lng, fetchedAt, main }
let silentFetchPromise = null;
let searchResults = [];
let searchingLoc = false;
let onHomeRefresh = () => {};

// Evin üstündeki gökyüzü için: { lat, lng } ya da null
export const havaKonumu = () => { const l = getActiveLocationObj(); return l && Number.isFinite(Number(l.lat)) ? { lat: Number(l.lat), lng: Number(l.lng) } : null; };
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

  // Hava kalitesi ayrı serviste; gelmezse hava durumu yine gösterilir.
  const [mainRes, hava] = await Promise.all([
    fetchWithTimeout(mainUrl, {}, 12000),
    fetchWithTimeout(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(2)}&longitude=${lng.toFixed(2)}&timezone=auto&current=european_aqi,grass_pollen,birch_pollen,ragweed_pollen,alder_pollen,olive_pollen,mugwort_pollen&hourly=european_aqi&forecast_days=1`, {}, 8000).then(r => (r.ok ? r.json() : null), () => null)
  ]);

  if (!mainRes.ok) throw new Error(`Hava servisi yanıt vermedi (HTTP ${mainRes.status})`);
  const mainData = await mainRes.json();
  const payload = {
    locLabel: label,
    lat,
    lng,
    fetchedAt: Date.now(),
    main: mainData,
    ...(hava?.current ? { hava } : {})
  };
  setCache(cacheKey, payload);
  currentWeatherData = payload;
  return payload;
}

// Tarayıcının İngilizce hata metni ekrana çıkmaz; Türkçe yazılmış kendi hatalarımız olduğu gibi kalır.
export const havaHatasi = (e, sade) => {
  const m = String(e?.message || "");
  if (navigator.onLine === false) return "İnternet yok. Bağlanınca hava kendiliğinden yenilenir.";
  return !m || /fetch|network|load failed|abort|timed? ?out|json|http|signal|unexpected/i.test(m) ? sade : m;
};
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
    weatherError = havaHatasi(e, "Hava durumu alınamadı, birazdan yeniden dene.");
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
    weatherError = havaHatasi(e, "Konum alınamadı.");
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
    showToast(havaHatasi(e, "Şehir aranamadı, birazdan yeniden dene."), { type: "error" });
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

// Şehir değişince konum kendi yenilenir. Yalnız izin önceden verildiyse bakılır, kendiliğinden izin penceresi açılmaz.
let sonKonumBakis = 0;
async function konumuTazele() {
  const w = ensureWeatherState();
  if (w.selectedId !== "gps" || !w.lastGps || Date.now() - sonKonumBakis < 30 * 60000) return false;
  sonKonumBakis = Date.now();
  try {
    if ((await navigator.permissions.query({ name: "geolocation" })).state !== "granted") return false;
    const pos = await new Promise((ok, hata) => navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), hata, { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 }));
    if (haversineKm(w.lastGps.lat, w.lastGps.lng, pos.lat, pos.lng) < 15) return false;
    w.lastGps = { ...pos, name: await reverseLabel(pos.lat, pos.lng) };
    saveLocal();
    pushPersonalToCloud();
    return true;
  } catch { return false; }
}

export async function initHomeWeatherSilent(force = false) {
  konumuTazele().then(degisti => { if (degisti) Promise.resolve(silentFetchPromise).then(() => initHomeWeatherSilent(true)); });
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
      onHomeRefresh();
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

// Sabah yola çıkarken buz ya da kar var mı: gece 20:00'den sabah 09:00'a kadarki yağış ve 06-09 arası sıcaklık.
export function sabahBuz(isoDate) {
  const h = currentWeatherData?.main?.hourly, bas = (h?.time || []).indexOf(`${isoDate}T06:00`);
  if (bas < 0) return "";
  const dizi = (alan, a, b) => (h[alan] || []).slice(Math.max(0, a), b).filter(x => x != null);
  const kodlar = dizi("weather_code", bas - 10, bas + 4), sabah = Math.round(Math.min(...dizi("temperature_2m", bas, bas + 4)));
  if (!Number.isFinite(sabah)) return "";
  if (kodlar.some(k => [71, 73, 75, 77, 85, 86].includes(k)) && sabah <= 2) return `❄️ Gece kar bekleniyor, sabah ${sabah} derece. Arabanın camını temizlemek için 15 dakika erken çık.`;
  if (sabah <= 1 && kodlar.some(k => k >= 45 && k <= 67 || k >= 80 && k <= 82)) return `🧊 Sabah ${sabah} derece ve yerler ıslak, yolda gizli buz olabilir. Yavaş git.`;
  return sabah <= -3 ? `🧊 Sabah ${sabah} derece, camlar buz tutmuş olabilir. 10 dakika erken çık.` : "";
}

// Havası temiz, yağışsız ve en ılık saat: bugün 08:00-21:00 arasından, geçmiş saatler sayılmaz.
export function yuruyusSaati(veri = currentWeatherData, simdi = new Date()) {
  const h = veri?.main?.hourly, bugun = (veri?.main?.current?.time || "").slice(0, 10), hk = veri?.hava?.hourly;
  if (!h?.time || !bugun) return null;
  if (bugun !== todayISO()) return null; // dünden kalma önbellek
  const suSaat = Math.max(Number(veri.main.current.time.slice(11, 13)), simdi.getHours());
  let iyi = null;
  h.time.forEach((t, i) => {
    const saat = Number(t.slice(11, 13));
    if (!t.startsWith(bugun) || saat <= suSaat || saat < 8 || saat > 21) return;
    const derece = h.temperature_2m?.[i], yagis = h.precipitation_probability?.[i] ?? 0, ruzgar = h.wind_speed_10m?.[i] ?? 0, k = (hk?.time || []).indexOf(t), aqi = k >= 0 ? hk.european_aqi?.[k] : null;
    if (derece == null || yagis >= 40 || ruzgar >= 35 || derece < -5 || derece > 33 || aqi > 60) return;
    const puan = -Math.abs(derece - 20) - yagis / 8 - ruzgar / 6 - (aqi ?? 30) / 6;
    if (!iyi || puan > iyi.puan) iyi = { saat: t.slice(11, 16), derece: Math.round(derece), puan };
  });
  return iyi;
}
const HAVA_KALITE = [[20, "çok iyi"], [40, "iyi"], [60, "orta"], [80, "kötü"], [100, "çok kötü"], [Infinity, "tehlikeli"]];
function havaKaliteSozu(veri) {
  const a = veri?.hava?.current?.european_aqi, y = yuruyusSaati(veri);
  const kalite = a == null ? "" : `Şu an hava kalitesi ${HAVA_KALITE.find(x => a <= x[0])[1]} (${Math.round(a)}).`;
  return [kalite, y ? `Yürüyüş için en iyi saat ${y.saat}, ${y.derece} derece.` : ""].filter(Boolean).join(" ");
}

// 100/#77: 48 saatlik yağış ve hissedilen sıcaklıktan giyinme, şemsiye ve araba yıkama tavsiyesi
export function pratikHavaTavsiyesi(veri) {
  const cur = veri?.main?.current, daily = veri?.main?.daily;
  if (!cur) return null;
  const feels = Math.round(cur.apparent_temperature ?? cur.temperature_2m ?? 15);
  const yagis0 = daily?.precipitation_probability_max?.[0] ?? 0;
  const yagis1 = daily?.precipitation_probability_max?.[1] ?? 0;
  const giyim = feels <= 4 ? "🧥 Kalın mont & atkı" : feels <= 12 ? "🧥 Mont / katmanlı giyin" : feels <= 19 ? "🧥 İnce ceket / hırka" : feels <= 26 ? "👕 Tişört, hafif giyim" : "🩳 Çok sıcak, ince giyin";
  const semsiye = yagis0 >= 45 ? "☂️ Şemsiye al" : "☀️ Şemsiye gerekmez";
  const yikama = (yagis0 >= 35 || yagis1 >= 35) ? "🚗 48 saatte yağış var, araba yıkamayı ertele" : "🚗 48 saat yağış yok, araba yıkanabilir";
  return { giyim, semsiye, yikama };
}

// 100/#78: AQI, Polen ve UV indeksi uyarı şeridi
export function aqiPolenUvHtml(veri) {
  const c = veri?.hava?.current, uv = veri?.main?.daily?.uv_index_max?.[0];
  const aqi = c?.european_aqi;
  const polenAd = { grass_pollen: "Çimen", birch_pollen: "Huş", ragweed_pollen: "Kanarya otu", alder_pollen: "Kızılağaç", olive_pollen: "Zeytin", mugwort_pollen: "Pelin" };
  let maksPolen = 0, maksAd = "";
  if (c) Object.entries(polenAd).forEach(([k, ad]) => { const v = Number(c[k]) || 0; if (v > maksPolen) { maksPolen = v; maksAd = ad; } });
  const parcalar = [];
  if (aqi != null) {
    const cls = aqi > 60 ? "uyari" : aqi > 40 ? "orta" : "iyi";
    parcalar.push(`<span class="hv-pill ${cls}">🌫️ AQI ${Math.round(aqi)} (${HAVA_KALITE.find(x => aqi <= x[0])[1]})</span>`);
  }
  if (maksPolen >= 10) {
    const cls = maksPolen >= 50 ? "uyari" : "orta";
    parcalar.push(`<span class="hv-pill ${cls}">🌼 Polen: ${maksAd} (${Math.round(maksPolen)})</span>`);
  } else if (c) {
    parcalar.push(`<span class="hv-pill iyi">🌼 Polen düşük</span>`);
  }
  if (uv != null) {
    const u = Math.round(uv), cls = u >= 6 ? "uyari" : u >= 3 ? "orta" : "iyi";
    parcalar.push(`<span class="hv-pill ${cls}">☀️ UV ${u}${u >= 6 ? " · Korun" : ""}</span>`);
  }
  return parcalar.length ? `<div class="hv-serit">${parcalar.join("")}</div>` : "";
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
  const temp = Math.round(cur.temperature_2m);
  const wind = Math.round(cur.wind_speed_10m || 0);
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
  if (gust >= 40) tips.push(`Rüzgar hamleleri ${gust} km/s'ye çıkabilir.`);
  if (uv >= 6) tips.push(`UV indeksi yüksek (${Math.round(uv)}); güneş gözlüğü / krem önerilir.`);
  if (typeof curT === "number" && typeof minT === "number" && curT - minT >= 7) {
    tips.push(`Akşam sıcaklık ${Math.round(minT)}°C'ye kadar düşecek; ince bir katman al.`);
  }
  return tips[0] || "";
}

// Günün tek cümlesi: önce ne giyileceğini ya da ne zaman çıkılacağını değiştiren şey, yoksa sakin gün.
export function havaCumlesi(veri = currentWeatherData, simdi = new Date()) {
  const h = veri?.main?.hourly, c = veri?.main?.current;
  if (!h?.time || c?.temperature_2m == null) return "";
  const bas = h.time.findIndex(t => t.slice(0, 13) >= (c.time || "").slice(0, 13)), gun = (c.time || "").slice(0, 10);
  if (bas < 0 || gun !== todayISO() && Math.abs(simdi - (veri.fetchedAt || 0)) > 6 * 36e5) return "";
  const l = h.time.map((t, i) => ({ t, s: t.slice(11, 16), y: h.precipitation_probability?.[i] ?? 0, k: h.weather_code?.[i], d: Math.round(h.temperature_2m?.[i]) })).slice(bas).filter(x => x.t.startsWith(gun));
  if (l.length < 2) return "";
  const islak = (x) => x.y >= 50 && x.k >= 51, ne = (x) => ([71, 73, 75, 77, 85, 86].includes(x.k) ? "kar" : "yağmur"), ilk = l.find(islak);
  const enCok = Math.max(...l.map(x => x.d)), son = l[l.length - 1].d, su = Math.round(c.temperature_2m);
  if (ilk && islak(l[0])) { const biter = l.find((x, i) => i && !islak(x)); return biter ? `${ne(l[0]) === "kar" ? "Kar" : "Yağmur"} ${biter.s} gibi duruyor.` : `${ne(l[0]) === "kar" ? "Kar" : "Yağmur"} gece yarısına kadar sürüyor.`; }
  if (ilk) return `${ilk.s} gibi ${ne(ilk)} başlıyor${ne(ilk) === "kar" ? "." : ", şemsiyeni al."}`;
  if (su - son >= 7) return `Yağış yok ama gece ${son} dereceye düşüyor, üstüne bir şey al.`;
  if (enCok - su >= 5) return `Yağış yok, gün içinde ${enCok} dereceye çıkıyor.`;
  return `Gece yarısına kadar yağış yok, ${su} derece civarında kalıyor.`;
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
          <span class="sil-x" role="button" aria-label="Şehri çıkar" onclick="event.stopPropagation();removeWeatherLocation('${l.id}')">×</span>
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
    box.innerHTML = searchHtml + `<div class="card muted" style="text-align:center;padding:28px;">⛅ Hava durumu alınıyor…</div>`;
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
        <div style="font-weight:700;margin-bottom:6px;">Hava Durumu</div>
        <div class="muted" style="margin-bottom:14px;">Şu anki sıcaklık, saatlik ve 7 günlük tahmin için konumunu aç ya da şehir ara.</div>
        <button class="btn btn-cyan" onclick="useMyLocationWeather()">📍 Konumumu Kullan</button>
      </div>`;
    return;
  }

  const cur = currentWeatherData.main.current;
  const hourly = currentWeatherData.main.hourly || {};
  const daily = currentWeatherData.main.daily || {};
  const info = wmoInfo(cur.weather_code);
  const displayTemp = Math.round(cur.temperature_2m);
  const feels = Math.round(cur.apparent_temperature ?? cur.temperature_2m);
  const wind = Math.round(cur.wind_speed_10m || 0);
  const gust = Math.round(cur.wind_gusts_10m || wind);
  const windDir = windDirTR(cur.wind_direction_10m);
  const hum = Math.round(cur.relative_humidity_2m || 0);
  const uv = daily.uv_index_max?.[0] != null ? Math.round(daily.uv_index_max[0]) : "-";
  const rainProb0 = daily.precipitation_probability_max?.[0] ?? 0;
  const sunrise = (daily.sunrise?.[0] || "").slice(11, 16);
  const sunset = (daily.sunset?.[0] || "").slice(11, 16);
  const advice = buildQuickAdvice(cur, daily), kaliteSozu = havaKaliteSozu(currentWeatherData);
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
        <div class="muted" style="font-size:12px;">${offset === 0 ? "Şimdi" : t.slice(11, 16)}</div>
        <div style="font-size:18px;margin:2px 0;">${hInfo.icon}</div>
        <div style="font-weight:700;font-size:13px;">${hTemp}°</div>
        <div style="font-size:12px;color:#67e8f9;">💧%${hRain}</div>
        <div class="muted" style="font-size:12px;">💨${hWind}</div>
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
        <div style="width:42px;font-size:12px;color:#67e8f9;">💧%${rProb}</div>
        <div style="width:28px;text-align:right;font-size:12px;" class="muted">${mn}°</div>
        <div class="temp-bar-track">
          <div class="temp-bar-fill" style="left:${leftPct}%;width:${widthPct}%;"></div>
        </div>
        <div style="width:28px;font-size:12px;font-weight:700;">${mx}°</div>
        <div style="width:40px;text-align:right;font-size:12px;" class="muted">💨${wMax}</div>
      </div>`;
  }).join("");

  const pencere = pencereHtml({ yer: currentWeatherData.locLabel || activeLoc?.name || "", simdi: displayTemp, ne: info.text, kod: Number(cur.weather_code) || 0, hourly, bas: startIdx, cumle: havaCumlesi(), not: advice });

  box.innerHTML = `
    ${searchHtml}
    ${pencere}
    ${weatherError ? `<div class="muted" style="color:#fcd34d;margin-bottom:8px;">⚠️ ${escapeHtml(weatherError)} (önbellek gösteriliyor)</div>` : ""}

    <div class="card weather-hero">
      ${!pencere && havaCumlesi() ? `<div class="hava-cumle">${escapeHtml(havaCumlesi())}</div>` : ""}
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
      </div>

      <div class="grid-4">
        <div class="macro-box">
          <div class="macro-lbl">Rüzgar</div>
          <div class="macro-val" style="font-size:14px;">${wind} <span style="font-size:12px;font-weight:500;">km/s</span></div>
          <div class="muted" style="font-size:12px;">${windDir} • Hamle ${gust}</div>
        </div>
        <div class="macro-box">
          <div class="macro-lbl">Yağış</div>
          <div class="macro-val" style="font-size:14px;color:#67e8f9;">%${rainProb0}</div>
          <div class="muted" style="font-size:12px;">${daily.precipitation_sum?.[0] ?? 0} mm</div>
        </div>
        <div class="macro-box">
          <div class="macro-lbl">Nem</div>
          <div class="macro-val" style="font-size:14px;">%${hum}</div>
          <div class="muted" style="font-size:12px;">UV: ${uv}</div>
        </div>
        <div class="macro-box">
          <div class="macro-lbl">Güneş</div>
          <div class="macro-val" style="font-size:12px;">🌅 ${sunrise || "-"}</div>
          <div class="muted" style="font-size:12px;">🌇 ${sunset || "-"}</div>
        </div>
      </div>

      ${aqiPolenUvHtml(currentWeatherData)}
      ${(() => { const p = pratikHavaTavsiyesi(currentWeatherData); return p ? `<div class="hv-pratik">${escapeHtml(p.giyim)} · ${escapeHtml(p.semsiye)} · ${escapeHtml(p.yikama)}</div>` : ""; })()}
      ${kaliteSozu ? `<div style="font-size:12.5px;margin-top:8px;">${escapeHtml(kaliteSozu)}</div>` : ""}
      ${!pencere && advice ? `<div class="rec-why" style="margin-top:10px;">💡 ${escapeHtml(advice)}</div>` : ""}
    </div>

    <div class="card">
      <div style="font-weight:700;font-size:14px;margin-bottom:8px;">🕒 Saatlik Tahmin (24 Saat)</div>
      <div class="hourly-strip">${hourlyPills}</div>
    </div>

    <div class="card">
      <div style="font-weight:700;font-size:14px;margin-bottom:8px;">📅 7 Günlük Tahmin</div>
      ${dailyRows}
    </div>`;
}
