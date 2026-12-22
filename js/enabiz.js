import { state, todayISO, escapeHtml } from "./state.js?v=8.34.1";
import { pushPersonalToCloud } from "./firebase.js?v=8.34.1";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.34.1";
import { showToast } from "./ui.js?v=8.34.1";

export const LAB_MARKERS = [
  { key: "b12", label: "B12 Vitamini", unit: "pg/mL", min: 200, max: 900 },
  { key: "vitD", label: "D Vitamini (25-OH)", unit: "ng/mL", min: 30, max: 100 },
  { key: "ferritin", label: "Ferritin", unit: "ng/mL", min: 30, max: 300 },
  { key: "hgb", label: "Hemoglobin (HGB)", unit: "g/dL", min: 12.5, max: 17.5 },
  { key: "tsh", label: "TSH", unit: "mIU/L", min: 0.4, max: 4.2 },
  { key: "glucose", label: "Açlık Glukoz", unit: "mg/dL", min: 70, max: 99 },
  { key: "hba1c", label: "HbA1c", unit: "%", min: 4.0, max: 5.6 },
  { key: "ldl", label: "LDL Kolesterol", unit: "mg/dL", min: 0, max: 130 },
  { key: "hdl", label: "HDL Kolesterol", unit: "mg/dL", min: 40, max: 120 },
  { key: "trig", label: "Trigliserid", unit: "mg/dL", min: 0, max: 150 },
  { key: "alt", label: "ALT (Karaciğer)", unit: "U/L", min: 0, max: 45 },
  { key: "ast", label: "AST (Karaciğer)", unit: "U/L", min: 0, max: 40 },
  { key: "crp", label: "CRP", unit: "mg/L", min: 0, max: 5 },
  { key: "uric", label: "Ürik Asit", unit: "mg/dL", min: 3.4, max: 7.0 }
];

let selectedMarker = "b12";
let labImportBusy = false;
let labManualOpen = false;
let labTextOpen = false;
let onLabChangeCb = null;

export function registerEnabizHooks({ onChange } = {}) {
  onLabChangeCb = onChange || null;
}

function triggerRender() {
  if (onLabChangeCb) onLabChangeCb();
}

function sortedTests() {
  return (state.bloodTests || [])
    .filter(t => t && !t.deleted)
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
}

function resizeImgB64(file, maxDim = 1400) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          const r = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * r);
          h = Math.round(h * r);
        }
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL("image/jpeg", 0.82).split(",")[1]);
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function selectLabMarker(key) {
  selectedMarker = key || "b12";
  triggerRender();
}

export function toggleLabManualForm() {
  labManualOpen = !labManualOpen;
  if (labManualOpen) labTextOpen = false;
  triggerRender();
}

export function toggleLabTextImport() {
  labTextOpen = !labTextOpen;
  if (labTextOpen) labManualOpen = false;
  triggerRender();
}

export function addLabTestManual() {
  const date = (document.getElementById("labDateInput")?.value || "").trim() || todayISO();
  const labName = (document.getElementById("labNameInput")?.value || "").trim() || "e-Nabız Tahlili";
  const values = {};
  LAB_MARKERS.forEach(m => {
    const raw = (document.getElementById("labVal_" + m.key)?.value || "").trim().replace(",", ".");
    if (raw !== "" && !isNaN(Number(raw))) values[m.key] = Number(raw);
  });
  if (!Object.keys(values).length) {
    showToast("En az bir tahlil değeri gir.", { type: "error" });
    return;
  }
  if (!Array.isArray(state.bloodTests)) state.bloodTests = [];
  state.bloodTests.push({ id: Date.now(), date, labName, values, updatedAt: Date.now() });
  labManualOpen = false;
  pushPersonalToCloud();
  showToast(`🩸 ${date} tahlili (${Object.keys(values).length} değer) kaydedildi!`, { type: "success" });
  triggerRender();
}

function buildLabExtractionPrompt() {
  const keys = LAB_MARKERS.map(m => `${m.key} (${m.label}, ${m.unit})`).join(", ");
  return `Bu e-Nabız kan tahlili görüntüsünden veya metninden tahlil tarihini ve sayısal değerleri çıkar.
Sadece geçerli JSON döndür:
{
  "date": "YYYY-MM-DD (yoksa bugünün tarihi)",
  "labName": "Hastane / Laboratuvar adı (varsa)",
  "values": {
    "b12": 420,
    "vitD": 24.5
  }
}
Sadece bulunan parametreleri şu anahtarlarla ekle: ${keys}. Bulunmayanları ekleme. Sayıları nokta ondalıklı saf sayı olarak ver.`;
}

export async function handleLabPhotoImport(event) {
  const file = event?.target?.files?.[0];
  if (event?.target) event.target.value = "";
  if (!file || labImportBusy) return;
  if (!state.config.geminiKey) {
    showToast("Önce Ayarlar'dan Gemini API Key ekle.", { type: "error" });
    return;
  }
  labImportBusy = true;
  triggerRender();
  showToast("🩸 e-Nabız görüntüsü okunuyor...", { type: "info" });
  try {
    const b64 = await resizeImgB64(file, 1400);
    const res = await callGemini([
      { text: buildLabExtractionPrompt() },
      { inlineData: { mimeType: "image/jpeg", data: b64 } }
    ], true);
    const parsed = extractJsonObject(res);
    saveParsedLabResult(parsed);
  } catch (e) {
    showToast("e-Nabız okuma hatası: " + (e.message || "bağlantı"), { type: "error" });
  } finally {
    labImportBusy = false;
    triggerRender();
  }
}

export async function handleLabTextImport() {
  const txt = (document.getElementById("labRawTextInput")?.value || "").trim();
  if (!txt || labImportBusy) {
    showToast("e-Nabız tahlil metnini yapıştır.", { type: "error" });
    return;
  }
  if (!state.config.geminiKey) {
    showToast("Önce Ayarlar'dan Gemini API Key ekle.", { type: "error" });
    return;
  }
  labImportBusy = true;
  triggerRender();
  showToast("🩸 Tahlil metni ayrıştırılıyor...", { type: "info" });
  try {
    const res = await callGemini([{ text: buildLabExtractionPrompt() + "\n\nTAHLİL METNİ:\n" + txt.slice(0, 6000) }], true);
    const parsed = extractJsonObject(res);
    saveParsedLabResult(parsed);
    labTextOpen = false;
  } catch (e) {
    showToast("Ayrıştırma hatası: " + (e.message || "bağlantı"), { type: "error" });
  } finally {
    labImportBusy = false;
    triggerRender();
  }
}

function saveParsedLabResult(parsed) {
  const vals = {};
  const allowed = new Set(LAB_MARKERS.map(m => m.key));
  if (parsed?.values && typeof parsed.values === "object") {
    Object.entries(parsed.values).forEach(([k, v]) => {
      if (allowed.has(k) && v !== null && v !== "" && !isNaN(Number(v))) {
        vals[k] = Number(v);
      }
    });
  }
  if (!Object.keys(vals).length) {
    showToast("Görüntüden tanınan tahlil değeri çıkmadı; net bir ekran görüntüsü dene.", { type: "error" });
    return;
  }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(parsed?.date || "")) ? parsed.date : todayISO();
  const labName = String(parsed?.labName || "e-Nabız Tahlili").trim();
  if (!Array.isArray(state.bloodTests)) state.bloodTests = [];
  state.bloodTests.push({ id: Date.now(), date, labName, values: vals, updatedAt: Date.now() });
  pushPersonalToCloud();
  showToast(`🩸 ${date} tarihli ${Object.keys(vals).length} tahlil değeri eklendi!`, { type: "success" });
}

export function deleteLabTest(id) {
  const t = (state.bloodTests || []).find(x => x.id === id);
  if (!t) return;
  t.deleted = true;
  t.updatedAt = Date.now();
  pushPersonalToCloud();
  showToast("Tahlil kaydı silindi.", { type: "info" });
  triggerRender();
}

function renderMarkerTrendSvg(tests, marker) {
  const pts = tests.filter(t => t.values && t.values[marker.key] !== undefined).map(t => ({
    date: t.date,
    val: Number(t.values[marker.key])
  }));
  if (!pts.length) {
    return `<div class="empty" style="padding:14px 8px;">${escapeHtml(marker.label)} için henüz kayıt yok.</div>`;
  }
  const W = 320, H = 120, padL = 34, padR = 14, padT = 14, padB = 24;
  const allY = [...pts.map(p => p.val), marker.min, marker.max];
  const yMin = Math.min(...allY) * 0.9;
  const yMax = Math.max(...allY) * 1.1 || 100;
  const xScale = (i) => pts.length === 1 ? (W + padL - padR) / 2 : padL + (i / (pts.length - 1)) * (W - padL - padR);
  const yScale = (v) => padT + (1 - (v - yMin) / Math.max(0.001, yMax - yMin)) * (H - padT - padB);

  const refTop = yScale(marker.max);
  const refBot = yScale(marker.min);
  const poly = pts.map((p, i) => `${xScale(i).toFixed(1)},${yScale(p.val).toFixed(1)}`).join(" ");

  return `
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;">
      <rect x="${padL}" y="${refTop.toFixed(1)}" width="${W - padL - padR}" height="${Math.max(2, refBot - refTop).toFixed(1)}" fill="rgba(16,185,129,0.13)" rx="3" />
      <text x="4" y="${(refTop + 4).toFixed(1)}" fill="#6ee7b7" font-size="8.5">${marker.max}</text>
      <text x="4" y="${(refBot + 3).toFixed(1)}" fill="#6ee7b7" font-size="8.5">${marker.min}</text>
      ${pts.length > 1 ? `<polyline fill="none" stroke="#38bdf8" stroke-width="2.2" points="${poly}" />` : ""}
      ${pts.map((p, i) => {
        const cx = xScale(i), cy = yScale(p.val);
        const out = p.val < marker.min || p.val > marker.max;
        const col = out ? "#f87171" : "#38bdf8";
        return `
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4" fill="${col}" stroke="#0f172a" stroke-width="1.5" />
          <text x="${cx.toFixed(1)}" y="${(cy - 7).toFixed(1)}" text-anchor="middle" fill="${col}" font-size="9" font-weight="700">${p.val}</text>
          <text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="#94a3b8" font-size="8">${p.date.slice(2, 7)}</text>
        `;
      }).join("")}
    </svg>
  `;
}

export function renderEnabizHtml() {
  const tests = sortedTests();
  const latest = tests[tests.length - 1] || null;
  const marker = LAB_MARKERS.find(m => m.key === selectedMarker) || LAB_MARKERS[0];

  // Collect out-of-range markers from latest available value of each marker
  const alerts = [];
  LAB_MARKERS.forEach(m => {
    const withM = tests.filter(t => t.values && t.values[m.key] !== undefined);
    if (!withM.length) return;
    const last = withM[withM.length - 1];
    const prev = withM.length > 1 ? withM[withM.length - 2] : null;
    const v = Number(last.values[m.key]);
    const status = v < m.min ? "Düşük" : (v > m.max ? "Yüksek" : "Normal");
    const diff = prev ? +(v - Number(prev.values[m.key])).toFixed(1) : null;
    if (status !== "Normal") {
      alerts.push({ m, v, status, date: last.date, diff });
    }
  });

  return `
    <div class="card" style="padding:12px;">
      <div style="font-weight:800;font-size:15px;margin-bottom:4px;">🩸 e-Nabız Kan Tahlili Trendi</div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:10px;">
        e-Nabız ekran görüntüsü veya metnini yükle; B12, D Vitamini, Ferritin, Kolesterol ve diğer değerlerin yıllar içindeki gidişatını grafikle takip et.
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
        <label class="btn btn-purple btn-sm" style="flex:1;justify-content:center;cursor:pointer;">
          ${labImportBusy ? "⏳ Okunuyor..." : "📸 e-Nabız Foto / Ekran Görüntüsü"}
          <input type="file" accept="image/*" style="display:none;" ${labImportBusy ? "disabled" : ""} onchange="handleLabPhotoImport(event)" />
        </label>
        <button class="btn btn-sm btn-cyan" onclick="toggleLabTextImport()">📋 Metin Yapıştır</button>
        <button class="btn btn-sm btn-ghost" onclick="toggleLabManualForm()">+ Elle</button>
      </div>

      ${labTextOpen ? `
        <div style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid var(--border);margin-bottom:10px;">
          <textarea id="labRawTextInput" rows="4" placeholder="e-Nabız tahlil tablosunu kopyalayıp buraya yapıştır..." style="width:100%;font-size:12.5px;margin-bottom:8px;"></textarea>
          <button class="btn btn-cyan btn-sm" style="width:100%;" ${labImportBusy ? "disabled" : ""} onclick="handleLabTextImport()">✨ AI ile Değerleri Çıkar</button>
        </div>
      ` : ""}

      ${labManualOpen ? `
        <div style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid var(--border);margin-bottom:10px;">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px;">
            <input id="labDateInput" type="date" value="${todayISO()}" style="margin:0;font-size:12.5px;" />
            <input id="labNameInput" placeholder="Hastane / Not" style="margin:0;font-size:12.5px;" />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;max-height:200px;overflow-y:auto;margin-bottom:8px;">
            ${LAB_MARKERS.map(m => `
              <div>
                <div style="font-size:10.5px;color:var(--muted);">${m.label} (${m.unit})</div>
                <input id="labVal_${m.key}" type="number" step="0.1" placeholder="${m.min}-${m.max}" style="margin:2px 0 0;font-size:12px;padding:6px 8px;" />
              </div>
            `).join("")}
          </div>
          <button class="btn btn-green btn-sm" style="width:100%;" onclick="addLabTestManual()">💾 Tahlili Kaydet</button>
        </div>
      ` : ""}

      ${alerts.length ? `
        <div style="padding:10px;border-radius:12px;background:rgba(239,68,68,0.10);border:1px solid rgba(239,68,68,0.32);margin-bottom:10px;">
          <div style="font-weight:700;font-size:12.5px;color:#fca5a5;margin-bottom:5px;">⚠️ Doktorunla Paylaşılacak Referans Dışı Değerler (${alerts.length})</div>
          ${alerts.map(a => `
            <div style="font-size:12px;margin-bottom:3px;display:flex;justify-content:space-between;gap:8px;cursor:pointer;" onclick="selectLabMarker('${a.m.key}')">
              <span>• <strong>${escapeHtml(a.m.label)}</strong>: ${a.v} ${a.m.unit} <span style="color:#fca5a5;">(${a.status})</span></span>
              <span style="color:var(--muted);font-size:11px;">Ref: ${a.m.min}-${a.m.max}${a.diff !== null ? ` (${a.diff > 0 ? "+" : ""}${a.diff})` : ""}</span>
            </div>
          `).join("")}
        </div>
      ` : (tests.length ? `
        <div style="padding:8px 10px;border-radius:10px;background:rgba(16,185,129,0.10);border:1px solid rgba(16,185,129,0.28);margin-bottom:10px;font-size:12px;color:#6ee7b7;">
          ✅ Son kayıtlardaki tüm takip edilen değerler genel referans aralığında görünüyor.
        </div>
      ` : "")}

      <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:6px;margin-bottom:8px;-webkit-overflow-scrolling:touch;">
        ${LAB_MARKERS.map(m => `<div class="chip ${selectedMarker === m.key ? "active" : ""}" style="white-space:nowrap;flex-shrink:0;" onclick="selectLabMarker('${m.key}')">${m.label.split(" ")[0]}</div>`).join("")}
      </div>

      <div style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid var(--border);margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <strong style="font-size:13px;">📈 ${escapeHtml(marker.label)}</strong>
          <span style="font-size:11px;color:#6ee7b7;">Ref: ${marker.min}–${marker.max} ${marker.unit}</span>
        </div>
        ${renderMarkerTrendSvg(tests, marker)}
      </div>

      ${tests.length ? `
        <div style="font-size:12px;font-weight:700;margin-bottom:6px;">🗂️ Kayıtlı Tahliller (${tests.length})</div>
        ${tests.slice().reverse().map(t => `
          <div style="padding:8px 10px;border-radius:10px;background:rgba(255,255,255,0.025);border:1px solid var(--border);margin-bottom:6px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:12.5px;">📅 ${escapeHtml(t.date)} — ${escapeHtml(t.labName || "Tahlil")}</strong>
              <button class="btn btn-xs btn-ghost" style="color:#fca5a5;" onclick="deleteLabTest(${t.id})">✕</button>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px;">
              ${Object.entries(t.values || {}).map(([k, v]) => {
                const md = LAB_MARKERS.find(x => x.key === k);
                if (!md) return "";
                const out = Number(v) < md.min || Number(v) > md.max;
                return `<span onclick="selectLabMarker('${k}')" style="cursor:pointer;font-size:11px;padding:2px 7px;border-radius:99px;background:${out ? "rgba(239,68,68,0.18)" : "rgba(56,189,248,0.12)"};color:${out ? "#fca5a5" : "#bae6fd"};">${md.label.split(" ")[0]}: <strong>${v}</strong></span>`;
              }).join("")}
            </div>
          </div>
        `).join("")}
      ` : ""}

      <div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.22);font-size:11px;color:var(--muted);line-height:1.45;">
        ℹ️ Referans aralıkları genel bilgilendirme amaçlıdır ve laboratuvara/yaşa göre değişebilir. Tahlil sonuçlarını mutlaka hekiminle değerlendir.
      </div>
    </div>
  `;
}
