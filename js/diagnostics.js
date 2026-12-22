import {
  APP_VERSION, state, saveLocal, profileDisplayName, escapeHtml
} from "./state.js?v=8.23.0";
import { pushSharedToCloud } from "./firebase.js?v=8.23.0";
import { showToast } from "./ui.js?v=8.23.0";
import { sendNtfy } from "./notify.js?v=8.23.0";

const LOCAL_ERR_KEY = "arslanlife_error_log";
const MAX_SHARED_ERRORS = 40;
let currentErrFilter = "all"; // "all" | "Alperen" | "Zeynep"
let lastNtfyErrKey = "";
let lastNtfyErrTs = 0;

function readLocalErrorBuffer() {
  try {
    const raw = localStorage.getItem(LOCAL_ERR_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function writeLocalErrorBuffer(arr) {
  try {
    localStorage.setItem(LOCAL_ERR_KEY, JSON.stringify((arr || []).slice(0, MAX_SHARED_ERRORS)));
  } catch {}
}

function getDeviceLabel() {
  const ua = navigator.userAgent || "";
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Android/i.test(ua)) return "Android";
  if (/Macintosh/i.test(ua)) return "Mac";
  if (/Windows/i.test(ua)) return "Windows";
  return "Tarayıcı";
}

function activeSharedErrors() {
  return (state.shared.errorLogs || [])
    .filter(e => e && !e.deleted && e.message)
    .sort((a, b) => (b.ts || b.id || 0) - (a.ts || a.id || 0));
}

export function updateSettingsErrorBadge() {
  const badge = document.getElementById("settingsErrCountBadge");
  if (!badge) return;
  const count = activeSharedErrors().length;
  badge.textContent = count > 0 ? `${count} kayıt` : "Temiz";
  badge.className = count > 0 ? "badge rose" : "badge green";
}

function maybeNotifyError(entry) {
  if (!entry || state.config?.ntfyErrors === false) return;
  const key = `${entry.source || ""}:${String(entry.message || "").slice(0, 80)}`;
  const now = Date.now();
  if (key === lastNtfyErrKey && now - lastNtfyErrTs < 5 * 60 * 1000) return;
  lastNtfyErrKey = key;
  lastNtfyErrTs = now;
  sendNtfy({
    title: `🐞 ArslanLife Hata (${entry.profile || "Kullanıcı"})`,
    message: `${entry.message}${entry.location ? `\nKonum: ${entry.location}` : ""}\nCihaz: ${entry.device || "-"} • ${entry.version || APP_VERSION}`,
    priority: 3,
    tags: ["bug"],
    click: window.location.origin + window.location.pathname
  });
}

export function syncLocalErrorsToShared(newEntry = null) {
  if (!Array.isArray(state.shared.errorLogs)) state.shared.errorLogs = [];
  const localBuf = readLocalErrorBuffer();
  const candidates = newEntry ? [newEntry, ...localBuf] : localBuf;
  if (!candidates.length) {
    updateSettingsErrorBadge();
    return;
  }

  const existingIds = new Set(state.shared.errorLogs.map(e => String(e.id)));
  let changed = false;

  candidates.forEach(raw => {
    if (!raw || !raw.message) return;
    const id = Number(raw.id) || Number(raw.ts) || Date.now();
    if (existingIds.has(String(id))) return;
    const entry = {
      id,
      ts: Number(raw.ts) || id,
      updatedAt: Number(raw.ts) || id,
      profile: raw.profile || profileDisplayName(),
      version: raw.version || APP_VERSION,
      device: raw.device || getDeviceLabel(),
      source: String(raw.source || "runtime").slice(0, 40),
      location: String(raw.location || "").slice(0, 140),
      message: String(raw.message || "").slice(0, 400),
      stack: String(raw.stack || "").slice(0, 700)
    };
    state.shared.errorLogs.unshift(entry);
    existingIds.add(String(id));
    changed = true;
    if (newEntry && raw === newEntry && entry.source !== "test") {
      maybeNotifyError(entry);
    }
  });

  if (changed) {
    // Keep newest 40 active entries so Firestore stays tiny
    state.shared.errorLogs.sort((a, b) => (b.ts || b.id || 0) - (a.ts || a.id || 0));
    state.shared.errorLogs = state.shared.errorLogs.slice(0, MAX_SHARED_ERRORS);
    saveLocal();
    pushSharedToCloud();
  }
  updateSettingsErrorBadge();
  const modal = document.getElementById("errorLogModal");
  if (modal && !modal.classList.contains("hidden")) renderErrorLogModal();
}

export function recordAppError(source, err, notify = true) {
  const now = Date.now();
  const msg = typeof err === "string" ? err : (err?.message || String(err || "Bilinmeyen hata"));
  const stack = typeof err === "object" && err?.stack ? String(err.stack) : "";
  const entry = {
    id: now,
    ts: now,
    profile: profileDisplayName(),
    version: APP_VERSION,
    device: getDeviceLabel(),
    source: source || "app",
    location: "",
    message: msg.slice(0, 400),
    stack: stack.slice(0, 700)
  };
  const buf = readLocalErrorBuffer();
  buf.unshift(entry);
  writeLocalErrorBuffer(buf);
  syncLocalErrorsToShared(notify ? entry : null);
}

export function openErrorLogModal() {
  syncLocalErrorsToShared();
  const pill = document.getElementById("bootErrPill");
  if (pill) pill.style.display = "none";
  renderErrorLogModal();
  document.getElementById("errorLogModal")?.classList.remove("hidden");
}

export function closeErrorLogModal() {
  document.getElementById("errorLogModal")?.classList.add("hidden");
}

export function setErrorLogFilter(f) {
  currentErrFilter = f || "all";
  renderErrorLogModal();
}

export function toggleNtfyErrorsSetting() {
  state.config.ntfyErrors = state.config.ntfyErrors === false;
  saveLocal();
  renderErrorLogModal();
  showToast(state.config.ntfyErrors ? "🔔 Kritik hatalarda ntfy bildirimi açıldı" : "🔕 Hata ntfy bildirimi kapatıldı", { type: "info" });
}

export function triggerTestErrorLog() {
  recordAppError("test", "Test hata kaydı: Ortak Hata Günlüğü senkronizasyonu çalışıyor.", false);
  showToast("🧪 Test kaydı eklendi ve buluta gönderildi!", { type: "success" });
  renderErrorLogModal();
}

export function clearSharedErrorLogs() {
  const now = Date.now();
  (state.shared.errorLogs || []).forEach(e => {
    if (e && !e.deleted) {
      e.deleted = true;
      e.updatedAt = now;
    }
  });
  writeLocalErrorBuffer([]);
  const pill = document.getElementById("bootErrPill");
  if (pill) pill.style.display = "none";
  saveLocal();
  pushSharedToCloud();
  updateSettingsErrorBadge();
  renderErrorLogModal();
  showToast("🧹 Ortak hata günlüğü temizlendi", { type: "success" });
}

export async function copyErrorLogReport() {
  const items = activeSharedErrors();
  if (!items.length) {
    showToast("Kopyalanacak hata kaydı yok.", { type: "info" });
    return;
  }
  const lines = [
    `ArslanLife Hata Raporu (${APP_VERSION})`,
    `Tarih: ${new Date().toLocaleString("tr-TR")}`,
    "---"
  ];
  items.slice(0, 15).forEach((e, i) => {
    const dt = new Date(e.ts || e.id).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    lines.push(`${i + 1}. [${dt}] ${e.profile || "?"} (${e.device || "?"}) • ${e.source || "err"} • ${e.version || ""}`);
    lines.push(`   Mesaj: ${e.message}`);
    if (e.location) lines.push(`   Konum: ${e.location}`);
    if (e.stack) lines.push(`   Stack: ${e.stack.split("\n").slice(0, 2).join(" | ")}`);
  });
  const text = lines.join("\n");
  try {
    await navigator.clipboard.writeText(text);
    showToast("📋 Hata raporu kopyalandı! Direkt sohbete yapıştırabilirsin.", { type: "success", duration: 3800 });
  } catch {
    prompt("Hata raporunu kopyala:", text);
  }
}

export function renderErrorLogModal() {
  const body = document.getElementById("errorLogModalBody");
  if (!body) return;
  const all = activeSharedErrors();
  const filtered = currentErrFilter === "all"
    ? all
    : all.filter(e => String(e.profile || "").toLowerCase() === currentErrFilter.toLowerCase());
  const ntfyOn = state.config?.ntfyErrors !== false;

  body.innerHTML = `
    <div class="muted" style="font-size:12px;margin-bottom:10px;line-height:1.4;">
      Hem <b>Alperen</b> hem <b>Zeynep</b> tarafında oluşan açılış, JS ve arka plan hataları burada ortak toplanır (son ${MAX_SHARED_ERRORS} kayıt).
    </div>

    <div class="row" style="gap:6px;margin-bottom:10px;flex-wrap:wrap;">
      <button class="btn btn-xs ${currentErrFilter === "all" ? "btn-purple" : "btn-ghost"}" onclick="setErrorLogFilter('all')">Tümü (${all.length})</button>
      <button class="btn btn-xs ${currentErrFilter === "Alperen" ? "btn-purple" : "btn-ghost"}" onclick="setErrorLogFilter('Alperen')">Alperen (${all.filter(e => e.profile === "Alperen").length})</button>
      <button class="btn btn-xs ${currentErrFilter === "Zeynep" ? "btn-purple" : "btn-ghost"}" onclick="setErrorLogFilter('Zeynep')">Zeynep (${all.filter(e => e.profile === "Zeynep").length})</button>
      <button class="btn btn-xs ${ntfyOn ? "btn-cyan" : "btn-ghost"}" style="margin-left:auto;" onclick="toggleNtfyErrorsSetting()">${ntfyOn ? "🔔 ntfy Açık" : "🔕 ntfy Kapalı"}</button>
    </div>

    <div class="row" style="gap:6px;margin-bottom:12px;">
      <button class="btn btn-xs btn-green" style="flex:1;" onclick="copyErrorLogReport()">📋 Raporu Kopyala</button>
      <button class="btn btn-xs btn-ghost" onclick="triggerTestErrorLog()">🧪 Test</button>
      <button class="btn btn-xs btn-rose" onclick="clearSharedErrorLogs()">🧹 Temizle</button>
    </div>

    ${filtered.length ? filtered.map(e => {
      const dt = new Date(e.ts || e.id).toLocaleString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
      const whoBadge = e.profile === "Zeynep" ? "purple" : "cyan";
      return `
        <div style="padding:10px;border-radius:12px;background:rgba(244,63,94,0.08);border:1px solid rgba(244,63,94,0.28);margin-bottom:8px;">
          <div class="row" style="gap:6px;margin-bottom:4px;flex-wrap:wrap;">
            <span class="badge ${whoBadge}" style="font-size:10px;">${escapeHtml(e.profile || "?")}</span>
            <span class="badge" style="font-size:10px;">${escapeHtml(e.device || "Cihaz")} • ${escapeHtml(e.source || "err")}</span>
            <span class="muted" style="font-size:10.5px;margin-left:auto;">${escapeHtml(dt)}</span>
          </div>
          <div style="font-size:12.5px;font-weight:700;color:#fecdd3;word-break:break-word;line-height:1.35;">${escapeHtml(e.message)}</div>
          ${e.location ? `<div class="muted" style="font-size:10.5px;margin-top:3px;word-break:break-all;">📍 ${escapeHtml(e.location)}</div>` : ""}
          ${e.version ? `<div class="muted" style="font-size:10px;margin-top:2px;">🏷️ ${escapeHtml(e.version)}</div>` : ""}
          ${e.stack ? `<details style="margin-top:5px;"><summary class="muted" style="font-size:11px;cursor:pointer;">Teknik detay (stack)</summary><pre style="font-size:10px;white-space:pre-wrap;word-break:break-all;background:rgba(0,0,0,0.35);padding:6px;border-radius:8px;margin-top:4px;max-height:120px;overflow:auto;">${escapeHtml(e.stack)}</pre></details>` : ""}
        </div>`;
    }).join("") : `<div class="card" style="text-align:center;padding:18px;color:#6ee7b7;font-weight:600;">✅ Harika! Kayıtlı hiç arka plan hatası yok.</div>`}
  `;
}
