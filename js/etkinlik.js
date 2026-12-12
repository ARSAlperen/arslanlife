import {
  state, saveLocal, todayISO, formatShortDate, daysUntil, escapeHtml
} from "./state.js?v=3.5.3";
import { pushSharedToCloud } from "./firebase.js?v=3.5.3";
import { showToast } from "./ui.js?v=3.5.3";

let eventFilter = "yaklasan"; // "yaklasan" | "gecmis"

function activeEvents() {
  return (state.shared.events || []).filter(e => !e.deleted);
}

export function setEventFilter(f) {
  eventFilter = f;
  renderEtkinlik();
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
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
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
  const newVenue = prompt("Mekan:", ev.venue || "");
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
      icon: "🎟️",
      title: `${ev.title}${ev.venue ? ` • ${ev.venue}` : ""}`,
      badge: d === 0 ? `Bugün ${ev.time || ""}` : `${d} gün`,
      urgent: d <= 2
    }));
}

export function renderEtkinlik() {
  const box = document.getElementById("etkinlik-content");
  if (!box) return;
  const today = todayISO();
  const all = activeEvents();
  const upcoming = all.filter(e => (e.date || "") >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = all.filter(e => (e.date || "") < today).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const shown = eventFilter === "yaklasan" ? upcoming : past;

  box.innerHTML = `
    <div class="card">
      <div style="font-weight:700;margin-bottom:8px;">🎟️ Etkinlik & Rezervasyon Ekle</div>
      <input id="evTitleInput" placeholder="Etkinlik adı (örn. Teoman Konseri, Akşam Yemeği)" />
      <div class="grid-3" style="gap:6px;">
        <input id="evDateInput" type="date" value="${todayISO()}" />
        <input id="evTimeInput" type="time" value="20:00" />
        <select id="evCatSelect">
          <option value="Konser">🎵 Konser</option>
          <option value="Tiyatro / Sinema">🎭 Tiyatro</option>
          <option value="Restoran">🍽️ Restoran</option>
          <option value="Maç / Spor">🏟️ Maç</option>
          <option value="Randevu">📅 Randevu</option>
        </select>
      </div>
      <input id="evVenueInput" placeholder="Mekan / Adres (örn. CSO Ada Ankara)" />
      <input id="evNoteInput" placeholder="Bilet / Koltuk / Rezervasyon notu" />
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
                <span class="badge superset">${escapeHtml(ev.cat)}</span>
                <span class="badge ${d === 0 ? 'green' : d > 0 && d <= 3 ? 'amber' : ''}">${formatShortDate(ev.date)} • ${escapeHtml(ev.time || "")}</span>
                ${badgeTxt ? `<span class="muted">${badgeTxt}</span>` : ""}
              </div>
              <div style="font-weight:700;font-size:15px;margin-top:6px;">${escapeHtml(ev.title)}</div>
              ${ev.venue ? `<div class="muted" style="margin-top:2px;">📍 ${escapeHtml(ev.venue)}</div>` : ""}
              ${ev.note ? `<div style="font-size:12px;color:#d1d5db;margin-top:6px;">📝 ${escapeHtml(ev.note)}</div>` : ""}
            </div>
            <div style="display:flex;gap:4px;">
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
