import {
  APP_VERSION, state, saveLocal, profileDisplayName, escapeHtml
} from "./state.js?v=8.96.0";
import { pushSharedToCloud } from "./firebase.js?v=8.96.0";
import { showToast } from "./ui.js?v=8.96.0";
import { sendNtfy } from "./notify.js?v=8.96.0";

const LOCAL_ERR_KEY = "arslanlife_error_log";
const MAX_SHARED_ERRORS = 40;
let currentErrFilter = "all"; // "all" | "Alperen" | "Zeynep"
let lastNtfyErrKey = "";
let lastNtfyErrTs = 0;
let ekPanel = () => "";
export function hataPaneli(f) { ekPanel = f; } // tarama ve hız bölümü (js/tarama.js)

// ---- bu telefondaki küçük aksamalar: console.warn yazan, uygulamayı durdurmayan işler ----
const KUCUK = "arslanlife_kucuk_hata";
const temiz = (s) => (window.__arslanTemiz || String)(s);
const kucukOku = () => { try { const l = JSON.parse(localStorage.getItem(KUCUK)); return Array.isArray(l) ? l : []; } catch { return []; } };
const eskiWarn = console.warn;
console.warn = (...a) => {
  eskiWarn.apply(console, a);
  if (window.__arslanTarama) return;
  try {
    const m = temiz(a.map(x => (x instanceof Error ? x.message : typeof x === "object" ? "" : String(x))).filter(Boolean).join(" ")).slice(0, 160), l = kucukOku(), e = l.find(x => x.m === m);
    if (m) localStorage.setItem(KUCUK, JSON.stringify([{ m, t: Date.now(), n: (e?.n || 0) + 1, ekran: document.body.dataset.ekran || "" }, ...l.filter(x => x !== e)].slice(0, 20)));
  } catch {}
};

// Teknik yazının Türkçe karşılığı: ne oldu, bir şey yapmak gerekiyor mu?
const SOZ = [
  [/tarama-kapali/, "Tarama sırasında durduruldu, sorun değil."],
  [/quota|QuotaExceeded|storage.*full/i, "Telefonda uygulamaya ayrılan yer doldu. Hız bölümünden yer aç."],
  [/failed to fetch|load failed|could not reach|code=unavailable|networkerror|network connection|timed? ?out|abort/i, "İnternete ya da servise ulaşılamadı. Genelde kendiliğinden geçer."],
  [/\b429\b|resource.?exhausted|rate limit/i, "Yapay zekânın günlük hakkı doldu ya da çok hızlı soruldu. Bir süre sonra düzelir."],
  [/permission|insufficient|unauthor|\b40[13]\b|izin/i, "Yetki sorunu. Bulut oturumu ya da anahtar yenilenmeli."],
  [/importing a module|dynamically imported|module script/i, "Uygulama yarım güncellendi. Ayarlardan uygulamayı yenile."],
  [/json|unexpected token|unexpected end/i, "Gelen cevap bozuk ya da yarım."],
  [/is not a function|is not defined|undefined is not|cannot read|null is not|can't find variable/i, "Programda hata var. Tüm metni kopyala, sohbette bana gönder."]
];
const surumNo = (s) => String(s).replace(/^v/, "").split(" ")[0];
export const hataSozu = (e) => (e.source === "tarama" ? "Taramada çıktı. Tüm metni kopyala, sohbette bana gönder." : SOZ.find(([k]) => k.test(e.message))?.[1] || "");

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
    tags: ["bug"]
  });
}

export function syncLocalErrorsToShared(newEntry = null) {
  if (!Array.isArray(state.shared.errorLogs)) state.shared.errorLogs = [];
  const localBuf = readLocalErrorBuffer();
  // g: ortak günlüğe geçmiş kayıt; silinince ya da birleştirilince bir daha eklenmez.
  const candidates = (newEntry ? [newEntry, ...localBuf] : localBuf).filter(x => x && !x.g);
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
      stack: String(raw.stack || "").slice(0, 700),
      ...(raw.ekran ? { ekran: String(raw.ekran).slice(0, 40) } : {}),
      ...(raw.iz ? { iz: String(raw.iz).slice(0, 200) } : {}),
      ...(raw.cevrimdisi ? { cevrimdisi: true } : {})
    };
    existingIds.add(String(id));
    // Aynı hata aynı sürümde yineliyorsa yeni satır açılmaz; sayısı ve son saati artar.
    const ayni = state.shared.errorLogs.find(e => e && !e.deleted && e.message === entry.message && e.source === entry.source && e.profile === entry.profile && e.version === entry.version);
    if (ayni) Object.assign(ayni, { adet: (ayni.adet || 1) + 1, ilk: ayni.ilk || ayni.ts, ts: Math.max(ayni.ts || 0, entry.ts), updatedAt: Date.now(), ...(entry.ekran ? { ekran: entry.ekran } : {}), ...(entry.iz ? { iz: entry.iz } : {}) });
    else state.shared.errorLogs.unshift(entry);
    changed = true;
    if (newEntry && raw === newEntry && entry.source !== "test") {
      maybeNotifyError(entry);
    }
  });

  if (localBuf.some(x => x && !x.g)) writeLocalErrorBuffer(localBuf.map(x => ({ ...x, g: 1 })));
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

let sonId = 0;
export function recordAppError(source, err, notify = true, ek = {}) {
  const now = sonId = Math.max(Date.now(), sonId + 1);
  const msg = typeof err === "string" ? err : (err?.message || String(err || "Bilinmeyen hata"));
  const stack = typeof err === "object" && err?.stack ? String(err.stack) : "";
  const entry = {
    id: now,
    ts: now,
    profile: profileDisplayName(),
    version: APP_VERSION,
    device: getDeviceLabel(),
    source: source || "app",
    location: ek.yer || "",
    message: temiz(msg).slice(0, 400),
    stack: temiz(stack).slice(0, 700),
    ekran: ek.ekran || document.body.dataset.ekran || "",
    iz: ek.ekran ? "" : (window.__arslanIz || []).slice(-5).join(" > "),
    cevrimdisi: navigator.onLine === false
  };
  const buf = readLocalErrorBuffer();
  buf.unshift(entry);
  writeLocalErrorBuffer(buf);
  syncLocalErrorsToShared(notify ? entry : null);
}

// Son taramada düzelmiş görünen eski tarama hataları kapanır; yalnız bu kişinin kayıtlarına bakar.
export function taramaHatasiKapat(surenler) {
  const l = (state.shared.errorLogs || []).filter(e => e && !e.deleted && e.source === "tarama" && e.profile === profileDisplayName() && !surenler.includes(e.message));
  if (!l.length) return;
  l.forEach(e => Object.assign(e, { deleted: true, updatedAt: Date.now() }));
  saveLocal();
  pushSharedToCloud();
  updateSettingsErrorBadge();
}
export function hataSil(id) {
  const e = (state.shared.errorLogs || []).find(x => x.id === id), yaz = (deleted) => { Object.assign(e, { deleted, updatedAt: Date.now() }); saveLocal(); pushSharedToCloud(); updateSettingsErrorBadge(); renderErrorLogModal(); };
  if (!e) return;
  yaz(true);
  showToast("Hata listeden kalktı.", { undoLabel: "Geri al", onUndo: () => yaz(false) });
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
  showToast(state.config.ntfyErrors ? "🔔 Kritik hatalarda bildirim açıldı" : "🔕 Hata bildirimi kapatıldı", { type: "info" });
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
  try { localStorage.removeItem(KUCUK); } catch {}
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
  items.forEach((e, i) => {
    const dt = new Date(e.ts || e.id).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    lines.push(`${i + 1}. [${dt}] ${e.profile || "?"} (${e.device || "?"}) • ${e.source || "err"} • ${e.version || ""}`);
    lines.push(`   Mesaj: ${e.message}`);
    if (e.adet > 1) lines.push(`   ${e.adet} kez, ilki ${new Date(e.ilk).toLocaleString("tr-TR")}`);
    if (e.ekran || e.iz) lines.push(`   Ekran: ${e.ekran || "?"}${e.iz ? ` • Son dokunuşlar: ${e.iz}` : ""}${e.cevrimdisi ? " • internet yoktu" : ""}`);
    if (e.location) lines.push(`   Konum: ${e.location}`);
    if (e.stack) lines.push(`   Stack: ${e.stack.split("\n").join(" | ")}`);
  });
  const kucuk = kucukOku();
  if (kucuk.length) lines.push("---", "Bu telefondaki küçük aksamalar:", ...kucuk.map(x => `[${new Date(x.t).toLocaleString("tr-TR")}] ${x.n > 1 ? `${x.n} kez: ` : ""}${x.m}`));
  const text = lines.join("\n");
  if (await window.__arslanKopyala(text)) showToast("Tüm metin kopyalandı, sohbete yapıştırabilirsin.", { type: "success", duration: 3800 });
  else window.__arslanMetinPaneli("Hata raporu", "Telefon panoya izin vermedi. Düğmeye bir daha dokun.", text);
}

export function renderErrorLogModal() {
  const body = document.getElementById("errorLogModalBody");
  if (!body) return;
  const all = activeSharedErrors();
  const filtered = currentErrFilter === "all"
    ? all
    : all.filter(e => String(e.profile || "").toLowerCase() === currentErrFilter.toLowerCase());
  const ntfyOn = state.config?.ntfyErrors !== false;

  body.innerHTML = `${all.length ? `<button class="btn btn-green" style="width:100%;min-height:50px;margin-bottom:14px;font-size:16px;" onclick="copyErrorLogReport()">Tüm metni kopyala (${all.length} hata)</button>` : ""}${ekPanel()}
    <div class="kk-alt">Hatalar</div>
    <div class="muted" style="font-size:12px;margin-bottom:10px;line-height:1.4;">
      İki telefonda çıkan hatalar burada toplanır (son ${MAX_SHARED_ERRORS} kayıt). Yineleyen hata tek satırda sayılır.
    </div>

    <div class="row" style="gap:6px;margin-bottom:10px;flex-wrap:wrap;">
      <button class="btn btn-xs ${currentErrFilter === "all" ? "btn-purple" : "btn-ghost"}" onclick="setErrorLogFilter('all')">Tümü (${all.length})</button>
      <button class="btn btn-xs ${currentErrFilter === "Alperen" ? "btn-purple" : "btn-ghost"}" onclick="setErrorLogFilter('Alperen')">Alperen (${all.filter(e => e.profile === "Alperen").length})</button>
      <button class="btn btn-xs ${currentErrFilter === "Zeynep" ? "btn-purple" : "btn-ghost"}" onclick="setErrorLogFilter('Zeynep')">Zeynep (${all.filter(e => e.profile === "Zeynep").length})</button>
      <button class="btn btn-xs ${ntfyOn ? "btn-cyan" : "btn-ghost"}" style="margin-left:auto;" onclick="toggleNtfyErrorsSetting()">${ntfyOn ? "🔔 Açık" : "🔕 Kapalı"}</button>
    </div>

    <div class="row" style="gap:6px;margin-bottom:12px;">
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
          ${hataSozu(e) ? `<div style="font-size:13px;font-weight:700;line-height:1.35;margin-bottom:3px;">${escapeHtml(hataSozu(e))}</div>` : ""}
          <div style="font-size:12px;color:#fecdd3;word-break:break-word;line-height:1.35;">${escapeHtml(e.message)}</div>
          ${e.adet > 1 ? `<div class="muted" style="font-size:11.5px;margin-top:3px;">${e.adet} kez oldu, ilki ${escapeHtml(new Date(e.ilk).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}</div>` : ""}
          ${e.ekran && e.source !== "tarama" ? `<div class="muted" style="font-size:11px;margin-top:3px;word-break:break-word;">Ekran: ${escapeHtml(e.ekran)}${e.iz ? `, son dokunuşlar: ${escapeHtml(e.iz)}` : ""}${e.cevrimdisi ? ", internet yoktu" : ""}</div>` : ""}
          ${e.location ? `<div class="muted" style="font-size:10.5px;margin-top:3px;word-break:break-all;">📍 ${escapeHtml(e.location)}</div>` : ""}
          <div class="row" style="margin-top:4px;"><span class="muted" style="font-size:10.5px;">${escapeHtml(String(e.version || "").split(" ")[0])}${e.version && surumNo(e.version) !== surumNo(APP_VERSION) ? ", eski sürümde görüldü" : ""}</span><button class="btn btn-xs btn-ghost" onclick="hataSil(${Number(e.id)})">Kaldır</button></div>
          ${e.stack ? `<details style="margin-top:5px;"><summary class="muted" style="font-size:11px;cursor:pointer;">Teknik detay (stack)</summary><pre style="font-size:10px;white-space:pre-wrap;word-break:break-all;background:rgba(0,0,0,0.35);padding:6px;border-radius:8px;margin-top:4px;max-height:120px;overflow:auto;">${escapeHtml(e.stack)}</pre></details>` : ""}
        </div>`;
    }).join("") : `<div class="card" style="text-align:center;padding:18px;color:#6ee7b7;font-weight:600;">✅ Kayıtlı hata yok.</div>`}
    ${kucukOku().length ? `<details style="margin-top:6px;"><summary class="muted" style="font-size:12px;cursor:pointer;">Bu telefondaki küçük aksamalar (${kucukOku().length})</summary>${kucukOku().map(x => `<div class="muted" style="font-size:11px;padding:5px 0;word-break:break-word;">${escapeHtml(new Date(x.t).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}${x.n > 1 ? `, ${x.n} kez` : ""}: ${escapeHtml(x.m)}</div>`).join("")}</details>` : ""}
  `;
}
