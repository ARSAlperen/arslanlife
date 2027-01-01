import {
  state, saveLocal, escapeHtml, haversineKm, formatDistance, todayISO, tirnakKod } from "./state.js?v=9.89.2";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.89.2";
import { pushSharedToCloud } from "./firebase.js?v=9.89.2";
import { showToast, fetchWithTimeout } from "./ui.js?v=9.89.2";
import { simdikiHava } from "./hava.js?v=9.89.2";

let currentMekanTab = "rehber"; // "rehber" | "harita" | "kesfet"
let currentPlaceStatusFilter = "Tümü"; // "Tümü" | "visited" | "wishlist"
let currentPlaceCountryFilter = "Tümü";
let formAcik = false, duzenlenen = null, acikMekan = null, nereye = null, nereyeSira = 0, nereyeBekle = false;
let pendingCoords = null; // { lat, lng } for new place form

// Map state
let leafletMap = null;
let userCoords = null;

// Discover state
let discoverCenter = null; // { lat, lng, label }
let discoverRadiusKm = 5;
let discoverCategory = "Yemek";
let discoverMode = "ai"; // "ai" | "osm"
let discoverResults = [];
let discoverLoading = false;
let discoverError = "";

const DISCOVER_CATEGORIES = [
  { id: "Yemek", icon: "🍽️", label: "Yemek & Restoran" },
  { id: "Kafe", icon: "☕", label: "Kafe & Tatlı" },
  { id: "Turistik", icon: "🏛️", label: "Turistik & Tarihi" },
  { id: "Doga", icon: "🌲", label: "Doğa & Günübirlik" },
  { id: "Bar", icon: "🍸", label: "Bar & Gece" }
];

const RADIUS_OPTIONS = [1, 5, 20, 100];

export function setMekanTab(tab) {
  currentMekanTab = tab;
  ["rehber", "harita", "kesfet", "kesif"].forEach(t => {
    const el = document.getElementById("mekanTab-" + t);
    if (el) el.classList.toggle("active", t === tab);
  });
  renderPlaces();
}

export function setPlaceStatusFilter(status) {
  currentPlaceStatusFilter = status;
  renderPlaces();
}

export function setPlaceFilterEncoded(encodedCountry) {
  currentPlaceCountryFilter = decodeURIComponent(encodedCountry);
  renderPlaces();
}

function activePlaces() {
  return (state.places || []).filter(p => !p.deleted);
}

// Parse lat,lng from Google Maps URLs
function extractCoordsFromMapUrl(url) {
  if (!url) return null;
  const atMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };
  const qMatch = url.match(/[?&](?:q|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (qMatch) return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };
  const bangMatch = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (bangMatch) return { lat: parseFloat(bangMatch[1]), lng: parseFloat(bangMatch[2]) };
  return null;
}

// Google Haritalar'dan paylaşılan metin: "Yer adı https://maps.app.goo.gl/..." ya da uzun /maps/place/Ad/ adresi.
export function haritaPaylasimi(ham) {
  const s = String(ham || "").trim(), url = (s.match(/https?:\/\/\S+/) || [""])[0];
  if (!/(google\.[a-z.]+\/maps|maps\.google|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(url)) return null;
  let ad = s.slice(0, s.indexOf(url)).replace(/[\s:,\-]+$/, "").trim();
  const yol = url.match(/\/maps\/place\/([^/@?]+)/);
  if (!ad && yol) { try { ad = decodeURIComponent(yol[1].replace(/\+/g, " ")); } catch {} }
  return { ad: ad.slice(0, 120), url, konum: extractCoordsFromMapUrl(url) };
}
let sonHaritaLinki = "";
export async function fillPlaceFromMapLink() {
  const al = (id) => document.getElementById(id), p = haritaPaylasimi(al("mMap")?.value);
  if (!p || p.url === sonHaritaLinki) return; // yapıştırma ve alan değişimi aynı link için iki kez gelir
  sonHaritaLinki = p.url;
  const durum = (t) => { const s = al("mCoordStatus"); if (s) s.textContent = t; };
  al("mMap").value = p.url;
  if (p.ad && !al("mName").value.trim()) al("mName").value = p.ad.split(",")[0].trim();
  durum("Yer aranıyor...");
  const konum = p.konum || (p.ad ? await geocodeNominatim(p.ad) : null);
  if (!konum) { durum(p.ad ? "Adı yazdım, şehri sen ekle." : "Kısa linkte yer adı yok, adı sen yaz. Link kaydedilecek."); return; }
  pendingCoords = { lat: konum.lat, lng: konum.lng };
  const rev = await reverseGeocodeNominatim(konum.lat, konum.lng);
  if (al("mCountry") && !al("mCountry").value.trim() && rev.country) al("mCountry").value = rev.country;
  if (al("mCity") && !al("mCity").value.trim() && (rev.city || rev.district)) al("mCity").value = rev.city || rev.district;
  durum(`Bulundu: ${rev.label}. Yanlışsa düzelt.`);
}

export async function geocodeNominatim(query) {
  if (!query || !query.trim()) return null;
  try {
    const r = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=tr&q=${encodeURIComponent(query)}`
    );
    const data = await r.json();
    if (Array.isArray(data) && data.length) {
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon),
        displayName: data[0].display_name
      };
    }
  } catch {}
  return null;
}

async function reverseGeocodeNominatim(lat, lng) {
  try {
    const r = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=json&accept-language=tr&lat=${lat}&lon=${lng}`
    );
    const data = await r.json();
    const a = data.address || {};
    const district = a.suburb || a.town || a.city_district || a.county || "";
    const city = a.city || a.province || a.state || "";
    const country = a.country || "";
    const label = [district, city, country].filter(Boolean).slice(0, 2).join(", ") || `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
    return { label, district, city, country };
  } catch {
    return { label: `${lat.toFixed(3)}, ${lng.toFixed(3)}`, district: "", city: "", country: "" };
  }
}

function getBrowserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Bu cihazda GPS/Konum desteği yok."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      err => {
        if (err.code === 1) {
          reject(new Error("Konum izni reddedildi. iPhone Ayarlar > Gizlilik > Konum Servisleri'nden Safari'ye izin verin."));
          return;
        }
        // Indoor/weak GPS fallback with lower accuracy requirement
        navigator.geolocation.getCurrentPosition(
          pos2 => resolve({ lat: pos2.coords.latitude, lng: pos2.coords.longitude }),
          () => reject(new Error("GPS konumu zaman aşımına uğradı. Yukarıdaki kutuya ilçe/şehir yazarak da arayabilirsin.")),
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
        );
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 120000 }
    );
  });
}

export async function fillPlaceFormWithGPS() {
  const statusEl = document.getElementById("mCoordStatus");
  if (statusEl) statusEl.textContent = "📡 Konum alınıyor...";
  try {
    const loc = await getBrowserLocation();
    pendingCoords = loc;
    userCoords = loc;
    const rev = await reverseGeocodeNominatim(loc.lat, loc.lng);
    const cEl = document.getElementById("mCountry");
    const ciEl = document.getElementById("mCity");
    if (cEl && !cEl.value.trim() && rev.country) cEl.value = rev.country;
    if (ciEl && !ciEl.value.trim() && (rev.city || rev.district)) ciEl.value = rev.city || rev.district;
    if (statusEl) statusEl.textContent = `✅ GPS alındı: ${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)} (${rev.label})`;
  } catch (e) {
    if (statusEl) statusEl.textContent = "❌ " + e.message;
  }
}

export async function addPlace() {
  const al = (id) => document.getElementById(id)?.value?.trim() || "", eski = activePlaces().find(p => p.id === duzenlenen), name = al("mName");
  if (!name) { showToast("Yerin adını yaz."); return; }
  const country = al("mCountry") || "Türkiye", city = al("mCity"), rawMap = al("mMap");
  const alan = { name, country, city, cat: al("mCat"), status: al("mStatus") || "wishlist", note: al("mNote") };
  const now = Date.now(), tasindi = !eski || rawMap !== (eski.map || "") || name !== eski.name || city !== (eski.city || "") || country !== eski.country;
  const kayit = eski || { id: now, puanlar: {}, map: "", lat: null, lng: null }, hazir = pendingCoords || extractCoordsFromMapUrl(rawMap);
  pendingCoords = null;
  sonHaritaLinki = "";
  formAcik = false; duzenlenen = null;
  if (alan.status === "visited" && eski?.status !== "visited") kayit.gidildi = todayISO();
  Object.assign(kayit, alan, { updatedAt: now });
  if (!eski) state.places.unshift(kayit);
  if (tasindi) Object.assign(kayit, { map: rawMap && rawMap !== eski?.map ? rawMap : aramaLinki(alan, hazir), lat: hazir?.lat ?? null, lng: hazir?.lng ?? null });
  kaydet();
  showToast(eski ? "Güncellendi." : `"${name}" kaydedildi.`, { type: "success" });
  if (!tasindi || hazir) return;
  // Konum sonradan gelir; kayıt internet yokken de hemen durur.
  const bul = await geocodeNominatim([name, city, country].filter(Boolean).join(", ")), k = activePlaces().find(p => p.id === kayit.id);
  if (bul && k && k.lat == null) { Object.assign(k, { lat: bul.lat, lng: bul.lng, updatedAt: Date.now() }); kaydet(); }
}
const aramaLinki = (p, k) => `https://www.google.com/maps/search/?api=1&query=${k ? `${k.lat},${k.lng}` : encodeURIComponent([p.name, p.city, p.country].filter(Boolean).join(" "))}`;
function kaydet() { saveLocal(); pushSharedToCloud(); renderPlaces(); }
export function mekanForm(ac = true, id = null) {
  formAcik = ac; duzenlenen = ac ? id : null; pendingCoords = null; sonHaritaLinki = "";
  renderPlaces();
  if (ac) document.getElementById("mekanForm")?.scrollIntoView({ block: "start", behavior: "smooth" });
}
export function mekanAc(id) { acikMekan = acikMekan === id ? null : id; renderPlaces(); }
export function mekanPuan(id, puan) {
  const p = activePlaces().find(x => x.id === id);
  if (!p) return;
  const ben = state.config.profile === "zeynep" ? "zeynep" : "alperen";
  p.puanlar = { ...(p.puanlar || {}), [ben]: p.puanlar?.[ben] === puan ? null : puan };
  p.updatedAt = Date.now();
  navigator.vibrate?.(8);
  kaydet();
}

// "Şimdi nereye?": saat hangi tür yeri ister, hava dışarıya izin verir mi, yer ne kadar uzak.
const tur = (p) => { const c = String(p.cat || "").toLocaleLowerCase("tr-TR"); return /kafe|tatlı|kahve|fırın/.test(c) ? "kafe" : /bar|pub/.test(c) ? "bar" : /doğa|gezi/.test(c) ? "doga" : /turist|tarih|müze/.test(c) ? "gezi" : "yemek"; };
const SAAT_ISI = [[6, { kafe: 0 }, ""], [11, { kafe: 5, yemek: 2, doga: 2 }, "Kahvaltı saati"], [15, { yemek: 5, gezi: 3, doga: 3, kafe: 2 }, "Öğle vakti"], [18, { kafe: 5, gezi: 4, doga: 3, yemek: 1 }, "İkindi molası"], [22, { yemek: 5, kafe: 2, bar: 3 }, "Akşam yemeği"], [25, { bar: 5, kafe: 3, yemek: 1 }, "Gece uğrağı"]];
export function nereyeSec(simdi = new Date(), konum = userCoords, hava = simdikiHava()) {
  const [, is, ad] = SAAT_ISI.find(x => simdi.getHours() < x[0]), kotu = hava && (hava.kod >= 51 || hava.derece < 3);
  let l = activePlaces().map(p => ({ p, t: tur(p), km: konum && p.lat != null && p.lng != null ? haversineKm(konum.lat, konum.lng, p.lat, p.lng) : null }));
  // Konum varsa yalnız gidilebilecek uzaklık; yoksa en çok kayıt olan şehir ev sayılır.
  if (konum) l = l.filter(x => x.km != null && x.km <= 60);
  else { const say = {}; l.forEach(x => { if (x.p.city) say[x.p.city] = (say[x.p.city] || 0) + 1; }); const ev = Object.entries(say).sort((a, b) => b[1] - a[1])[0]?.[0]; if (ev) l = l.filter(x => x.p.city === ev); }
  return l.map(x => {
    const n = Object.values(x.p.puanlar || {}).filter(Boolean), ort = n.length ? n.reduce((a, b) => a + b, 0) / n.length : null, yeni = x.p.status === "wishlist";
    if (ort != null && ort < 5) return null;
    const puan = (is[x.t] || 0) * 2 + (yeni ? 3 : ort ? (ort - 6) : 0) - (kotu && x.t === "doga" ? 9 : 0) - (x.km == null ? 0 : Math.min(8, x.km / 3));
    const neden = [(is[x.t] || 0) >= 4 ? ad : "", yeni ? "daha gitmediniz" : ort ? `ortalamanız ${ort.toFixed(ort % 1 ? 1 : 0)}` : "", x.km != null ? formatDistance(x.km) : ""].filter(Boolean).join(", ");
    return { p: x.p, puan, neden: neden ? neden[0].toLocaleUpperCase("tr-TR") + neden.slice(1) : x.p.cat };
  }).filter(Boolean).sort((a, b) => b.puan - a.puan);
}
export async function simdiNereye() {
  if (nereye) { nereyeSira = (nereyeSira + 3) >= nereye.length ? 0 : nereyeSira + 3; renderPlaces(); return; }
  nereyeBekle = true; renderPlaces();
  if (!userCoords) try { userCoords = await getBrowserLocation(); } catch {}
  nereyeBekle = false; nereyeSira = 0; nereye = nereyeSec();
  renderPlaces();
}
export function nereyeKapat() { nereye = null; renderPlaces(); }

export function togglePlaceStatus(id) {
  const p = state.places.find(x => x.id === id);
  if (!p) return;
  p.status = p.status === "wishlist" ? "visited" : "wishlist";
  if (p.status === "visited") p.gidildi = todayISO();
  p.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderPlaces();
}

export const editPlace = (id) => mekanForm(true, id);

export function removePlace(id) {
  const p = state.places.find(x => x.id === id);
  if (!p) return;
  p.deleted = true;
  p.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderPlaces();
  showToast(`"${p.name}" silindi.`, {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      p.deleted = false;
      p.updatedAt = Date.now();
      saveLocal();
      pushSharedToCloud();
      renderPlaces();
    }
  });
}

// ===== HARITA (LEAFLET + OSM) =====
// Harita kitaplığı ya da karoları gelmediyse gri kutu yerine nedeni ve yeniden deneme düğmesi durur.
function haritaYok(el) {
  el.innerHTML = `<div style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;text-align:center;"><div style="font-size:26px;">🗺️</div><div style="font-size:13px;">Harita yüklenemedi. ${navigator.onLine === false ? "İnternet bağlantın yok." : "Bağlantın zayıf olabilir."} Mekanların Rehberim sekmesinde duruyor.</div><button class="btn btn-sm btn-cyan" onclick="haritaTekrar()">Yeniden dene</button></div>`;
}
export function haritaTekrar() {
  if (typeof window.L !== "undefined") { mountLeafletMap(); return; }
  const asil = document.querySelector('script[src*="leaflet"]');
  if (!asil) return;
  const s = document.createElement("script");
  Object.assign(s, { src: asil.src, integrity: asil.integrity, crossOrigin: "" });
  s.onload = () => mountLeafletMap();
  s.onerror = () => showToast("Harita yine gelmedi, biraz sonra dene.");
  document.head.append(s);
}
function mountLeafletMap(focusLat = null, focusLng = null) {
  const el = document.getElementById("mekanMapCanvas");
  if (!el) return;
  if (typeof window.L === "undefined") { haritaYok(el); return; }
  el.replaceChildren();

  if (leafletMap) {
    leafletMap.remove();
    leafletMap = null;
  }

  const list = activePlaces().filter(p => typeof p.lat === "number" && typeof p.lng === "number");
  const defaultLat = focusLat ?? userCoords?.lat ?? list[0]?.lat ?? 39.9334;
  const defaultLng = focusLng ?? userCoords?.lng ?? list[0]?.lng ?? 32.8597;
  const zoom = focusLat ? 14 : (list.length || userCoords ? 11 : 6);

  leafletMap = window.L.map(el, { zoomControl: true }).setView([defaultLat, defaultLng], zoom);
  let geldi = false, gelmedi = 0;
  window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap",
    maxZoom: 19
  }).on("tileload", () => { geldi = true; }).on("tileerror", () => {
    if (geldi || ++gelmedi !== 3 || !leafletMap) return;
    leafletMap.remove();
    leafletMap = null;
    haritaYok(el);
  }).addTo(leafletMap);

  const bounds = [];

  if (userCoords) {
    window.L.circleMarker([userCoords.lat, userCoords.lng], {
      radius: 8, color: "#fff", weight: 2, fillColor: "#3b82f6", fillOpacity: 1
    }).addTo(leafletMap).bindPopup("<b>📍 Konumun</b>");
    bounds.push([userCoords.lat, userCoords.lng]);
  }

  list.forEach(p => {
    const color = p.status === "wishlist" ? "#f59e0b" : "#10b981";
    const marker = window.L.circleMarker([p.lat, p.lng], {
      radius: 9, color: "#0b0f19", weight: 2, fillColor: color, fillOpacity: 0.95
    }).addTo(leafletMap);
    marker.bindPopup(`
      <div style="color:#111;min-width:150px;">
        <b>${escapeHtml(p.name)}</b><br/>
        <span style="font-size:12px;color:#555;">${p.status === "wishlist" ? "🧡 Gidilecek" : "✅ Gidildi"} • ${escapeHtml(p.cat)}</span>
        ${p.note ? `<div style="font-size:12px;margin-top:4px;">${escapeHtml(p.note)}</div>` : ""}
        <div style="margin-top:6px;"><a href="${escapeHtml(p.map)}" target="_blank" style="color:#2563eb;font-weight:600;">Google Maps →</a></div>
      </div>`);
    bounds.push([p.lat, p.lng]);
  });

  // Also show discovered places in purple if any
  discoverResults.filter(r => r.lat && r.lng).forEach(r => {
    window.L.circleMarker([r.lat, r.lng], {
      radius: 7, color: "#fff", weight: 1.5, fillColor: "#8b5cf6", fillOpacity: 0.9
    }).addTo(leafletMap).bindPopup(`
      <div style="color:#111;min-width:150px;">
        <b>✨ ${escapeHtml(r.name)}</b><br/>
        <span style="font-size:12px;color:#555;">${escapeHtml(r.category || "")} ${r.distKm != null ? "• " + formatDistance(r.distKm) : ""}</span>
        ${r.mustTry ? `<div style="font-size:12px;margin-top:4px;">${escapeHtml(r.mustTry)}</div>` : ""}
      </div>`);
  });

  if (!focusLat && bounds.length > 1) {
    leafletMap.fitBounds(bounds, { padding: [28, 28], maxZoom: 14 });
  }
  setTimeout(() => { if (leafletMap) leafletMap.invalidateSize(); }, 180);
}

export async function locateNearMeOnMap() {
  try {
    userCoords = await getBrowserLocation();
    renderPlaces();
    setTimeout(() => mountLeafletMap(userCoords.lat, userCoords.lng), 60);
  } catch (e) {
    showToast(e.message, { type: "error" });
  }
}

export function showOnMap(lat, lng) {
  setMekanTab("harita");
  setTimeout(() => mountLeafletMap(lat, lng), 80);
}

// ===== FAZ 3: YARIÇAP BAZLI YAKIN ÇEVRE KEŞİF SİSTEMİ (1 / 5 / 20 / 100 km) =====
export function setDiscoverRadius(km) {
  discoverRadiusKm = km;
  renderPlaces();
}

export function setDiscoverCategory(cat) {
  discoverCategory = cat;
  renderPlaces();
}

export function setDiscoverMode(mode) {
  discoverMode = mode;
  renderPlaces();
}

export async function setDiscoverCenterGPS() {
  discoverError = "";
  discoverLoading = true;
  renderPlaces();
  try {
    const loc = await getBrowserLocation();
    userCoords = loc;
    const rev = await reverseGeocodeNominatim(loc.lat, loc.lng);
    discoverCenter = { lat: loc.lat, lng: loc.lng, label: rev.label, city: rev.city || rev.district, country: rev.country };
  } catch (e) {
    discoverError = e.message;
  } finally {
    discoverLoading = false;
    renderPlaces();
  }
}

export async function setDiscoverCenterManual() {
  const inp = document.getElementById("discoverCityInput");
  const q = (inp ? inp.value : "").trim();
  if (!q) return;
  discoverError = "";
  discoverLoading = true;
  renderPlaces();
  try {
    const geo = await geocodeNominatim(q);
    if (!geo) throw new Error(`"${q}" konumu bulunamadı.`);
    const rev = await reverseGeocodeNominatim(geo.lat, geo.lng);
    discoverCenter = { lat: geo.lat, lng: geo.lng, label: rev.label || q, city: rev.city || q, country: rev.country || "" };
  } catch (e) {
    discoverError = e.message;
  } finally {
    discoverLoading = false;
    renderPlaces();
  }
}

const OVERPASS_MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter"
];

function buildOverpassQuery(lat, lng, radiusM, cat) {
  // Keep queries fast (node-only, 10s server timeout) to avoid Overpass timeouts on mobile
  const r = Math.min(radiusM, cat === "Yemek" || cat === "Kafe" || cat === "Gece" ? 25000 : 100000);
  let filters = "";
  if (cat === "Yemek") {
    filters = `node["amenity"="restaurant"]["name"](around:${r},${lat},${lng});`;
  } else if (cat === "Kafe") {
    filters = `node["amenity"="cafe"]["name"](around:${r},${lat},${lng});node["shop"="bakery"]["name"](around:${r},${lat},${lng});`;
  } else if (cat === "Turistik") {
    filters = `node["tourism"~"attraction|museum|viewpoint"]["name"](around:${r},${lat},${lng});node["historic"]["name"](around:${r},${lat},${lng});`;
  } else if (cat === "Doga") {
    filters = `node["natural"~"peak|waterfall|beach|spring"]["name"](around:${r},${lat},${lng});node["tourism"="viewpoint"]["name"](around:${r},${lat},${lng});`;
  } else {
    filters = `node["amenity"~"bar|pub"]["name"](around:${r},${lat},${lng});`;
  }
  return `[out:json][timeout:10];(${filters});out 25;`;
}

async function queryOverpassWithFailover(query) {
  let lastErr = null;
  for (const url of OVERPASS_MIRRORS) {
    try {
      const r = await fetchWithTimeout(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
        body: "data=" + encodeURIComponent(query)
      }, 11000);
      if (!r.ok) { lastErr = new Error("HTTP " + r.status); continue; }
      const data = await r.json();
      if (data && Array.isArray(data.elements)) return data.elements;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("Overpass sunucuları yanıt vermedi");
}

async function fallbackNominatimNearby(lat, lng, radiusKm, cat) {
  const kwMap = {
    Yemek: "restoran",
    Kafe: "kafe",
    Turistik: "müze",
    Doga: "park",
    Gece: "bar"
  };
  const dLat = Math.max(0.02, radiusKm / 111);
  const dLng = Math.max(0.02, radiusKm / (111 * Math.max(0.2, Math.cos(lat * Math.PI / 180))));
  const viewbox = `${(lng - dLng).toFixed(4)},${(lat + dLat).toFixed(4)},${(lng + dLng).toFixed(4)},${(lat - dLat).toFixed(4)}`;
  const q = kwMap[cat] || "restoran";
  const r = await fetchWithTimeout(
    `https://nominatim.openstreetmap.org/search?format=json&accept-language=tr&bounded=1&limit=15&viewbox=${viewbox}&q=${encodeURIComponent(q)}`,
    {},
    10000
  );
  if (!r.ok) return [];
  const list = await r.json();
  if (!Array.isArray(list)) return [];
  return list.map(x => ({
    lat: parseFloat(x.lat),
    lon: parseFloat(x.lon),
    tags: {
      name: (x.display_name || "").split(",")[0].trim(),
      "addr:district": (x.display_name || "").split(",")[1]?.trim() || "",
      amenity: x.type || cat
    }
  }));
}

export async function runDiscoverSearch() {
  if (!discoverCenter) {
    await setDiscoverCenterGPS();
    if (!discoverCenter) return;
  }

  discoverError = "";
  discoverLoading = true;
  discoverResults = [];
  renderPlaces();

  try {
    if (discoverMode === "ai") {
      if (!state.config.geminiKey) {
        throw new Error("AI Kürasyon için Ayarlar'dan Gemini API anahtarını ekle veya 'Canlı Harita (OSM)' moduna geç.");
      }
      const catInfo = DISCOVER_CATEGORIES.find(c => c.id === discoverCategory);
      const radiusNote = discoverRadiusKm <= 5
        ? `yürüme veya kısa araç mesafesinde (en fazla ${discoverRadiusKm} km)`
        : `${discoverRadiusKm} km yarıçap içinde (günübirlik/çevre dahil)`;

      const prompt = `Kullanıcı şu anda "${discoverCenter.label}" (${discoverCenter.lat.toFixed(4)}, ${discoverCenter.lng.toFixed(4)}) konumunda.
Seçtiği yarıçap: ${discoverRadiusKm} km (${radiusNote}).
Seçtiği kategori: ${catInfo ? catInfo.label : discoverCategory}.
Bu yarıçap içinde gerçekten var olan, popüler, yerel halkın veya gezginlerin sevdiği, gitmeye en çok değer 8 yer öner.
SADECE şu JSON formatında yanıt ver:
{"places":[{"name":"Gerçek mekan/yer adı","area":"İlçe / Semt / Şehir","category":"Alt tür (örn. Kebapçı, Müze, Milli Park)","why":"Neden gitmelisin? (1-2 net cümle)","mustTry":"Ne yenir / ne görülür? (imza lezzet veya öne çıkan nokta)","budget":"₺ / ₺₺ / ₺₺₺ veya Ücretsiz","bestTime":"İdeal zaman (örn. Sabah, Gün batımı, Akşam)","lat":39.93,"lng":32.85}]}`;

      const raw = await callGemini([{ text: prompt }], true, { zor: true });
      const parsed = extractJsonObject(raw);
      const list = Array.isArray(parsed) ? parsed : (parsed.places || []);
      if (!list.length) throw new Error("Uygun öneri üretilemedi.");

      discoverResults = list.slice(0, 8).map(item => {
        const lat = typeof item.lat === "number" ? item.lat : null;
        const lng = typeof item.lng === "number" ? item.lng : null;
        const distKm = (lat && lng) ? haversineKm(discoverCenter.lat, discoverCenter.lng, lat, lng) : null;
        return {
          ...item,
          lat, lng, distKm,
          source: "ai",
          mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.name + " " + (item.area || discoverCenter.city || ""))}`
        };
      });
      discoverResults.sort((a, b) => (a.distKm ?? 999) - (b.distKm ?? 999));
    } else {
      // OpenStreetMap Overpass API with multi-mirror failover + Nominatim fallback
      const radiusM = Math.min(discoverRadiusKm, 100) * 1000;
      const query = buildOverpassQuery(discoverCenter.lat, discoverCenter.lng, radiusM, discoverCategory);
      let elems = [];
      try {
        elems = await queryOverpassWithFailover(query);
      } catch {
        elems = await fallbackNominatimNearby(discoverCenter.lat, discoverCenter.lng, discoverRadiusKm, discoverCategory);
      }
      const seen = new Set();
      const mapped = [];
      elems.forEach(el => {
        const tags = el.tags || {};
        const name = tags["name:tr"] || tags.name;
        if (!name || seen.has(name.toLowerCase())) return;
        seen.add(name.toLowerCase());
        const lat = el.lat ?? el.center?.lat;
        const lng = el.lon ?? el.center?.lon;
        if (!lat || !lng) return;
        const distKm = haversineKm(discoverCenter.lat, discoverCenter.lng, lat, lng);
        const addr = [tags["addr:street"], tags["addr:suburb"] || tags["addr:district"] || tags["addr:city"]].filter(Boolean).join(", ");
        mapped.push({
          name,
          area: addr || discoverCenter.label,
          category: tags.cuisine || tags.tourism || tags.historic || tags.amenity || tags.natural || discoverCategory,
          why: tags.description || (tags.opening_hours ? `Saatler: ${tags.opening_hours}` : "OpenStreetMap canlı harita kaydı"),
          mustTry: tags.cuisine ? `Mutfak: ${tags.cuisine}` : (tags.website || tags.phone || ""),
          budget: "",
          bestTime: tags.opening_hours || "",
          lat, lng, distKm,
          source: "osm",
          mapUrl: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
        });
      });
      mapped.sort((a, b) => a.distKm - b.distKm);
      discoverResults = mapped.slice(0, 15);
      if (!discoverResults.length) {
        discoverError = `${discoverRadiusKm} km içinde haritada kayıtlı mekan bulunamadı. Yarıçapı büyüt veya ✨ AI Kürasyon modunu dene.`;
      }
    }
  } catch (e) {
    discoverError = e.message || "Keşif araması başarısız oldu.";
  } finally {
    discoverLoading = false;
    renderPlaces();
  }
}

export function addDiscoveredToWishlist(idx) {
  const item = discoverResults[idx];
  if (!item) return;
  if (activePlaces().some(p => p.name.toLowerCase() === item.name.toLowerCase())) {
    showToast(`"${item.name}" zaten rehberinde kayıtlı.`);
    return;
  }
  const now = Date.now();
  state.places.unshift({
    id: now, updatedAt: now,
    name: item.name,
    country: discoverCenter?.country || "Türkiye",
    city: discoverCenter?.city || item.area || "",
    cat: discoverCategory === "Kafe" ? "Kafe / Tatlı" : discoverCategory === "Bar" ? "Bar / Pub" : discoverCategory === "Turistik" ? "Turistik / Tarihi" : discoverCategory === "Doga" ? "Doğa / Gezi" : "Restoran",
    status: "wishlist",
    note: [item.area, item.mustTry, item.why].filter(Boolean).join(" • "),
    map: item.mapUrl,
    // Yapay zekanın yazdığı konum doğrulanmamıştır, kayda girmez.
    lat: item.source === "ai" ? null : item.lat || null,
    lng: item.source === "ai" ? null : item.lng || null
  });
  saveLocal();
  pushSharedToCloud();
  showToast(`"${item.name}" Gidilecekler listene eklendi!`, { type: "success" });
}

export function renderPlaces() {
  const box = document.getElementById("mekan-content");
  if (!box) return;

  if (currentMekanTab === "rehber") {
    const places = activePlaces();
    const countries = ["Tümü", ...new Set(places.map(p => p.country).filter(Boolean))];
    const filtered = places.filter(p => {
      if (currentPlaceStatusFilter !== "Tümü" && p.status !== currentPlaceStatusFilter) return false;
      if (currentPlaceCountryFilter !== "Tümü" && p.country !== currentPlaceCountryFilter) return false;
      return true;
    });

    const uz = (p) => (userCoords && p.lat != null && p.lng != null ? formatDistance(haversineKm(userCoords.lat, userCoords.lng, p.lat, p.lng)) : "");
    const ikon = (p) => ({ kafe: "☕", bar: "🍸", doga: "🌳", gezi: "🏛️", yemek: "🍽️" }[tur(p)]), ben = state.config.profile === "zeynep" ? "zeynep" : "alperen", sayi = (d) => places.filter(p => p.status === d).length;
    const yol = (p) => `<a class="mk-yol" href="${escapeHtml(p.map || aramaLinki(p))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Yol</a>`;
    const puan = (p) => { const x = p.puanlar || {}; return x.alperen || x.zeynep ? `<span class="mk-puan">${x.alperen ? `<b class="a">A ${x.alperen}</b>` : ""}${x.zeynep ? `<b class="z">Z ${x.zeynep}</b>` : ""}</span>` : ""; };
    const satir = (p) => `
      <div class="mk-satir" data-kayit="mekan-${p.id}">
        <div class="mk-bas" onclick="mekanAc(${p.id})"><span>${ikon(p)}</span><div><b>${escapeHtml(p.name)}</b><small>${escapeHtml([p.note || p.cat, uz(p) || p.city].filter(Boolean).join(", "))}</small></div>${p.status === "wishlist" ? yol(p) : puan(p) || `<small class="mk-sor">Puanla</small>`}</div>
        ${acikMekan === p.id ? `<div class="mk-detay">
          <p>${escapeHtml([p.city, p.country, p.cat].filter(Boolean).join(", "))}</p>${p.note ? `<p>${escapeHtml(p.note)}</p>` : ""}
          ${p.status === "wishlist" ? "" : `<p>Senin puanın${p.rate && !p.puanlar ? `, eskiden 5 üzerinden ${Number(p.rate)}` : ""}</p><div class="mk-on">${[...Array(10)].map((_, i) => `<button class="${p.puanlar?.[ben] === i + 1 ? "sec" : ""}" onclick="mekanPuan(${p.id},${i + 1})">${i + 1}</button>`).join("")}</div>`}
          <div class="mk-dugme"><button onclick="togglePlaceStatus(${p.id})">${p.status === "wishlist" ? "Gittik" : "Yine gideceğiz"}</button>${yol(p)}${p.lat != null && p.lng != null ? `<button onclick="showOnMap(${p.lat},${p.lng})">Haritada</button>` : ""}<button onclick="editPlace(${p.id})">Düzenle</button><button onclick="removePlace(${p.id})">Sil</button></div>
        </div>` : ""}
      </div>`;
    const d = places.find(p => p.id === duzenlenen) || {}, sec = (l, v) => l.map(([k, ad]) => `<option value="${k}" ${k === v ? "selected" : ""}>${ad}</option>`).join(""), n3 = (nereye || []).slice(nereyeSira, nereyeSira + 3);
    box.innerHTML = `
      <div class="mk-ust"><h2>Mekan</h2><button class="mk-arti" onclick="mekanForm(${!formAcik})" aria-label="${formAcik ? "Formu kapat" : "Yer ekle"}">${formAcik ? "✕" : "+"}</button></div>
      ${formAcik ? `<div class="card" id="mekanForm">
        <div class="row" style="margin-bottom:10px;"><div style="font-weight:700;">${d.id ? "Yeri düzenle" : "Yeni yer"}</div><button class="btn btn-xs btn-ghost" onclick="fillPlaceFormWithGPS()">📍 Buradayım</button></div>
        <input id="mMap" value="${escapeHtml(d.map || "")}" placeholder="Google Haritalar'dan paylaştığını yapıştır" onchange="fillPlaceFromMapLink()" onpaste="setTimeout(fillPlaceFromMapLink, 50)" />
        <div id="mCoordStatus" class="muted" style="margin-bottom:8px;"></div>
        <input id="mName" value="${escapeHtml(d.name || "")}" placeholder="Yerin adı" />
        <div class="grid-2" style="gap:8px;"><input id="mCity" value="${escapeHtml(d.city || "")}" placeholder="Şehir" /><input id="mCountry" value="${escapeHtml(d.country || "")}" placeholder="Ülke (boşsa Türkiye)" /></div>
        <div class="grid-2" style="gap:8px;"><select id="mCat">${sec([["Restoran", "Restoran"], ["Kafe / Tatlı", "Kafe / Tatlı"], ["Bar / Pub", "Bar / Pub"], ["Sokak Lezzeti", "Sokak lezzeti"], ["Turistik / Tarihi", "Turistik"], ["Doğa / Gezi", "Doğa"]], d.cat)}</select>
          <select id="mStatus">${sec([["wishlist", "Gideceğiz"], ["visited", "Gittik"]], d.status)}</select></div>
        <input id="mNote" value="${escapeHtml(d.note || "")}" placeholder="Ne denemeli, ne bilmeli?" />
        <button class="btn btn-green" onclick="addPlace()">${d.id ? "Değişikliği kaydet" : "Kaydet"}</button>
      </div>` : ""}
      <div class="mk-nereye">
        <button onclick="simdiNereye()"><b>${nereyeBekle ? "Bakıyorum..." : nereye && n3.length ? "Başka üç yer" : "Şimdi nereye?"}</b><small>Saate, havaya ve uzaklığa göre üç yer</small></button>
        ${nereye ? n3.length ? `<div>${n3.map(x => `<div class="mk-bas"><span>${ikon(x.p)}</span><div><b>${escapeHtml(x.p.name)}</b><small>${escapeHtml(x.neden)}</small></div>${yol(x.p)}</div>`).join("")}<button class="kapa" onclick="nereyeKapat()">Kapat</button></div>`
        : `<div><p>${places.length ? "Yakınında kayıtlı bir yer yok." : "Rehberin henüz boş."} Keşfet yeni yer bulur.</p><button class="kapa" onclick="setMekanTab('kesfet')">Keşfet'i aç</button></div>` : ""}
      </div>
      <div class="chip-row">${[["Tümü", "Hepsi", places.length], ["wishlist", "Gideceğiz", sayi("wishlist")], ["visited", "Gittik", sayi("visited")]].map(([k, ad, n]) => `<div class="chip ${currentPlaceStatusFilter === k ? "active" : ""}" onclick="setPlaceStatusFilter('${k}')">${ad} ${n}</div>`).join("")}</div>
      ${countries.length > 2 ? `<div class="chip-row">${countries.map(c => `<div class="chip ${currentPlaceCountryFilter === c ? "active" : ""}" onclick="setPlaceFilterEncoded('${tirnakKod(c)}')">${c === "Tümü" ? "Bütün ülkeler" : escapeHtml(c)}</div>`).join("")}</div>` : ""}
      ${filtered.length ? `<div class="card mk-liste">${filtered.map(satir).join("")}</div>` : `<div class="card muted">Burada kayıt yok. + ile ekle ya da Keşfet'te yakınındaki yerlere bak.</div>`}
      ${formAcik ? "" : `<button class="mk-link" onclick="mekanForm(true);document.getElementById('mMap').focus()"><span>🔗</span><div><b>Google Haritalar linki yapıştır</b><small>Adı ve yeri kendi doldurur</small></div></button>`}`;
  } else if (currentMekanTab === "harita") {
    const places = activePlaces();
    const withCoords = places.filter(p => typeof p.lat === "number" && typeof p.lng === "number");
    const nearby = userCoords
      ? withCoords.map(p => ({ ...p, distKm: haversineKm(userCoords.lat, userCoords.lng, p.lat, p.lng) })).sort((a, b) => a.distKm - b.distKm)
      : [];

    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:10px;">
          <div>
            <div style="font-weight:700;">🗺️ İnteraktif Mekan Haritası</div>
            <div class="muted">${withCoords.length} kayıtlı pin • Yeşil: Gidildi • Turuncu: Gidilecek • Mor: Keşif</div>
          </div>
          <button class="btn btn-sm btn-cyan" onclick="locateNearMeOnMap()">📍 Yakınımdakiler</button>
        </div>
        <div id="mekanMapCanvas" class="map-box"></div>
      </div>

      ${nearby.length ? `
      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">📍 Konumuna En Yakın Kayıtlı Mekanlar</div>
        ${nearby.slice(0, 6).map(p => `
          <div class="list-item">
            <div style="flex:1;cursor:pointer;" onclick="showOnMap(${p.lat},${p.lng})">
              <div style="font-weight:600;font-size:14px;">${escapeHtml(p.name)}</div>
              <div class="muted">${escapeHtml(p.cat)} • ${p.status === 'wishlist' ? '🧡 Gidilecek' : '✅ Gidildi'}</div>
            </div>
            <span class="badge green">${formatDistance(p.distKm)}</span>
          </div>`).join("")}
      </div>` : ""}`;

    setTimeout(() => mountLeafletMap(), 50);
  } else if (currentMekanTab === "kesif") {
    const visited = activePlaces().filter(p => p.status !== "wishlist");
    const wishlistCnt = activePlaces().filter(p => p.status === "wishlist").length;
    // Yalnız bitmiş gezi gezilmiş sayılır; başlamamış ve süren gezi ayrı yazılır.
    const trips = (state.shared.trips || []).filter(t => !t.deleted && (t.endDate || t.startDate) && (t.endDate || t.startDate) < todayISO());

    const catCounts = {};
    const areaCounts = {};
    visited.forEach(p => {
      const cat = p.cat || "Diğer";
      catCounts[cat] = (catCounts[cat] || 0) + 1;
      const area = (p.district || p.city || p.address || "").split(",")[0].trim();
      if (area) areaCounts[area] = (areaCounts[area] || 0) + 1;
    });
    const tripPlaces = trips.map(t => (t.destination || t.title || "").trim()).filter(Boolean);
    const uniqueRegions = [...new Set([...Object.keys(areaCounts), ...tripPlaces])];
    const topCats = Object.entries(catCounts).sort((a, b) => b[1] - a[1]);
    const maxCat = topCats[0]?.[1] || 1;
    box.innerHTML = `
      <div class="card" style="border-color:rgba(34,211,238,0.4);background:linear-gradient(135deg,rgba(34,211,238,0.12),rgba(139,92,246,0.10));">
        <div class="row" style="margin-bottom:10px;">
          <div>
            <div style="font-weight:800;font-size:16px;">🗺️ Gezdiğimiz yerler</div>
            <div class="muted" style="font-size:12px;">Gidilen mekanlar & seyahatlerden otomatik oluşur</div>
          </div>
        </div>
        <div class="grid-3" style="gap:8px;text-align:center;">
          <div style="background:rgba(255,255,255,0.05);padding:10px 6px;border-radius:12px;">
            <div style="font-size:20px;font-weight:800;color:#6ee7b7;">${visited.length}</div>
            <div class="muted" style="font-size:12px;">Gidilen Mekan</div>
          </div>
          <div style="background:rgba(255,255,255,0.05);padding:10px 6px;border-radius:12px;">
            <div style="font-size:20px;font-weight:800;color:#67e8f9;">${uniqueRegions.length}</div>
            <div class="muted" style="font-size:12px;">Semt / Şehir</div>
          </div>
          <div style="background:rgba(255,255,255,0.05);padding:10px 6px;border-radius:12px;">
            <div style="font-size:20px;font-weight:800;color:#c4b5fd;">${trips.length}</div>
            <div class="muted" style="font-size:12px;">Seyahat</div>
          </div>
        </div>
        ${wishlistCnt ? `<div class="muted" style="font-size:12px;margin-top:8px;text-align:center;">🧡 Keşfedilmeyi bekleyen <b>${wishlistCnt}</b> mekan daha listede!</div>` : ""}
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">📍 Semtler ve rotalar (${uniqueRegions.length})</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${uniqueRegions.map(r => `<span class="badge green" style="font-size:12px;">📍 ${escapeHtml(r)}${areaCounts[r] > 1 ? ` (${areaCounts[r]})` : ""}</span>`).join("") || `<div class="muted">Mekanlara semt/şehir ekledikçe veya seyahat oluşturdukça burada kazınan bölgeler açılır.</div>`}
        </div>
      </div>

      ${topCats.length ? `
        <div class="card">
          <div style="font-weight:700;margin-bottom:8px;">📊 Kategori Dağılımı</div>
          ${topCats.map(([cat, cnt]) => `
            <div style="margin-bottom:8px;">
              <div class="row" style="font-size:12px;margin-bottom:3px;">
                <span>${escapeHtml(cat)}</span>
                <span class="muted">${cnt} mekan</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${Math.round((cnt / maxCat) * 100)}%;"></div></div>
            </div>`).join("")}
        </div>` : ""}`;
  } else {
    // KEŞFET SEKMESİ (1 / 5 / 20 / 100 km)
    box.innerHTML = `
      <div class="card">
        <div style="font-weight:700;font-size:15px;margin-bottom:8px;">🧭 Yakın Çevre & Bölge Keşfi</div>
        <div class="row" style="margin-bottom:8px;">
          <input id="discoverCityInput" placeholder="Şehir / Semt yaz (örn. Kapadokya, Viyana)..." style="margin:0;" onkeydown="if(event.key==='Enter')setDiscoverCenterManual()" />
          <button class="btn btn-sm btn-ghost" onclick="setDiscoverCenterManual()">Seç</button>
        </div>
        <div class="row" style="margin-bottom:10px;">
          <button class="btn btn-sm btn-cyan" onclick="setDiscoverCenterGPS()">📍 Şu Anki Konumum (GPS)</button>
          <span class="muted" style="text-align:right;flex:1;">${discoverCenter ? `📌 ${escapeHtml(discoverCenter.label)}` : "Merkez seçilmedi"}</span>
        </div>

        <div class="muted" style="margin-bottom:6px;">Yarıçap Seçimi</div>
        <div class="chip-wrap">
          ${RADIUS_OPTIONS.map(km => `<div class="chip ${discoverRadiusKm === km ? 'active' : ''}" onclick="setDiscoverRadius(${km})">${km} km</div>`).join("")}
        </div>

        <div class="muted" style="margin-bottom:6px;">Ne Arıyorsun?</div>
        <div class="chip-wrap">
          ${DISCOVER_CATEGORIES.map(c => `<div class="chip ${discoverCategory === c.id ? 'active-purple' : ''}" onclick="setDiscoverCategory('${c.id}')">${c.icon} ${c.label}</div>`).join("")}
        </div>

        <div class="assignee-picker" style="margin-bottom:10px;">
          <button class="pick-btn ${discoverMode === 'ai' ? 'active-ikimiz' : ''}" onclick="setDiscoverMode('ai')">✨ AI Kürasyon (Detaylı)</button>
          <button class="pick-btn ${discoverMode === 'osm' ? 'active-alperen' : ''}" onclick="setDiscoverMode('osm')">📡 Canlı Harita (OSM)</button>
        </div>

        <button class="btn btn-purple" onclick="runDiscoverSearch()" ${discoverLoading ? "disabled" : ""}>
          ${discoverLoading ? "⏳ Taranıyor..." : `🔍 ${discoverRadiusKm} km Çevrede Keşfet`}
        </button>
        ${discoverError ? `<div class="muted" style="color:#fda4af;margin-top:8px;">⚠️ ${escapeHtml(discoverError)}</div>` : ""}
      </div>

      ${discoverResults.map((r, idx) => `
        <div class="card">
          <div class="row" style="align-items:flex-start;">
            <div style="flex:1;min-width:0;">
              <div style="font-weight:700;font-size:15px;">${escapeHtml(r.name)}</div>
              <div class="muted" style="margin-top:2px;">${escapeHtml(r.area || "")}${r.category ? ` • ${escapeHtml(r.category)}` : ""}</div>
            </div>
            ${r.distKm != null ? `<span class="badge cyan">${r.source === "ai" ? "~" : ""}${formatDistance(r.distKm)}</span>` : ""}
          </div>
          ${r.why ? `<div style="font-size:13px;color:#e5e7eb;margin-top:8px;line-height:1.45;">${escapeHtml(r.why)}</div>` : ""}
          ${r.mustTry ? `<div class="rec-why" style="margin-top:6px;"><b style="color:#fcd34d;">✨ Ne Yenir / Görülür:</b> ${escapeHtml(r.mustTry)}</div>` : ""}
          ${r.source === "ai" ? `<div class="muted" style="margin-top:6px;">⚠️ Yapay zeka önerisi, haritada doğrulanmadı. Gitmeden haritadan bak.</div>` : ""}
          <div class="discover-meta">
            ${r.budget ? `<span class="badge green">${escapeHtml(r.budget)}</span>` : ""}
            ${r.bestTime ? `<span class="badge">${escapeHtml(r.bestTime)}</span>` : ""}
          </div>
          <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">
            <button class="btn btn-xs btn-green" onclick="addDiscoveredToWishlist(${idx})">+ Gidileceklerime Ekle</button>
            <a href="${escapeHtml(r.mapUrl)}" target="_blank" class="btn btn-xs btn-ghost">📍 Google Maps</a>
            ${r.lat && r.lng ? `<button class="btn btn-xs btn-ghost" onclick="showOnMap(${r.lat},${r.lng})">🗺️ Harita</button>` : ""}
          </div>
        </div>`).join("")}`;
  }
}

// Uygulama yeniden açılınca aynı sekmeye dönmek için (js/son-yer.js).
export const mekanYeri = () => [["setMekanTab", currentMekanTab]];
