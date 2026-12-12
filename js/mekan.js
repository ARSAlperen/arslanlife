import { state, saveLocal, escapeHtml } from "./state.js";
import { pushSharedToCloud } from "./firebase.js";

let currentPlaceFilter = "Tümü";

export function setPlaceFilterEncoded(encodedCountry) {
  currentPlaceFilter = decodeURIComponent(encodedCountry);
  renderPlaces();
}

export function addPlace() {
  const name = document.getElementById("mName").value.trim();
  if (!name) return;
  const country = document.getElementById("mCountry").value.trim() || "Diğer";
  const city = document.getElementById("mCity").value.trim();
  const cat = document.getElementById("mCat").value;
  const rate = Number(document.getElementById("mRate").value) || 5;
  const note = document.getElementById("mNote").value.trim();
  const map = document.getElementById("mMap").value.trim() ||
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name + " " + city + " " + country)}`;
  state.places.unshift({ id: Date.now(), name, country, city, cat, rate, note, map });
  ["mName","mCountry","mCity","mNote","mMap"].forEach(id => document.getElementById(id).value = "");
  saveLocal();
  pushSharedToCloud();
  renderPlaces();
}

export function removePlace(id) {
  state.places = state.places.filter(p => p.id !== id);
  saveLocal();
  pushSharedToCloud();
  renderPlaces();
}

export function renderPlaces() {
  const filtersEl = document.getElementById("mekan-filters");
  const listEl = document.getElementById("mekan-list");
  if (!filtersEl || !listEl) return;

  const countries = ["Tümü", ...new Set(state.places.map(p => p.country))];
  filtersEl.innerHTML = countries.map(c =>
    `<div class="chip ${currentPlaceFilter === c ? 'active' : ''}" onclick="setPlaceFilterEncoded('${encodeURIComponent(c)}')">${escapeHtml(c)}</div>`
  ).join("");

  const filtered = currentPlaceFilter === "Tümü" ? state.places : state.places.filter(p => p.country === currentPlaceFilter);
  listEl.innerHTML = filtered.map(p => `
    <div class="card">
      <div class="row">
        <div>
          <div style="font-weight:700;font-size:15px;">${escapeHtml(p.name)}</div>
          <div class="muted">${p.city ? escapeHtml(p.city) + ", " : ""}${escapeHtml(p.country)} • ${escapeHtml(p.cat)} • ${"★".repeat(Number(p.rate) || 5)}</div>
        </div>
        <button class="btn btn-sm btn-ghost" onclick="removePlace(${p.id})">✕</button>
      </div>
      ${p.note ? `<div style="font-size:13px;margin-top:8px;color:#d1d5db;">📝 ${escapeHtml(p.note)}</div>` : ""}
      <div style="margin-top:10px;">
        <a href="${escapeHtml(p.map)}" target="_blank" class="btn btn-sm" style="text-decoration:none;display:inline-block;">📍 Google Maps'te Aç</a>
      </div>
    </div>`).join("") || `<div class="card muted">Henüz mekan eklenmedi.</div>`;
}
