import { state, todayISO, escapeHtml, formatShortDate } from "./state.js?v=8.71.0";
import { pushPersonalToCloud } from "./firebase.js?v=8.71.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.71.0";
import { konuMu } from "./suzgec.js?v=8.71.0";
import { showToast } from "./ui.js?v=8.71.0";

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

// Seçili değerin altında tek cümlelik düz anlatım.
const NEDIR = {
  b12: "Sinirlerin ve kan hücrelerinin çalışması için gereken vitamin.",
  vitD: "Kemik ve kas sağlığında rol oynayan, en çok güneşle oluşan vitamin.",
  ferritin: "Vücudun demir deposunu gösterir.",
  hgb: "Kanda oksijen taşıyan proteinin miktarı.",
  tsh: "Tiroid bezinin ne kadar çalıştırıldığını gösteren hormon.",
  glucose: "Aç karnına kandaki şeker miktarı.",
  hba1c: "Son iki üç ayın ortalama kan şekerini gösterir.",
  ldl: "Damar duvarında birikebilen kolesterol türü.",
  hdl: "Fazla kolesterolü damarlardan geri taşıyan tür.",
  trig: "Kandaki yağların bir türü, yemekten sonra yükselir.",
  alt: "Karaciğer hücrelerinde bulunan bir enzim.",
  ast: "Karaciğerde ve kaslarda bulunan bir enzim, ağır spordan sonra da yükselebilir.",
  crp: "Vücutta iltihap olduğunda yükselen bir protein.",
  uric: "Protein yıkımından kalan, böbreklerin attığı madde."
};

// Kâğıttaki laboratuvar aralığı varsa o, yoksa genel aralık kullanılır.
const aralik = (t, m) => { const r = t?.ref?.[m.key]; return r ? { min: r[0] ?? -Infinity, max: r[1] ?? Infinity, lab: true } : { min: m.min, max: m.max, lab: false }; };
const aralikYaz = (r) => r.min === -Infinity ? `en çok ${r.max}` : r.max === Infinity ? `en az ${r.min}` : `${r.min}-${r.max}`;
const birimAyni = (a, b) => { const s = (x) => String(x || "").toLowerCase().replace(/[µμ]/g, "u").replace(/\s/g, "").replace("uiu/ml", "miu/l").replace("iu/l", "u/l").replace("mu/l", "miu/l"); return !a || s(a) === s(b); };
let labTaslak = null; // okunan ama henüz onaylanmamış tahlil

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
  return `Bu e-Nabız kan tahlili görüntüsünden veya metninden tahlil tarihini ve BÜTÜN sonuç satırlarını çıkar.
Sadece geçerli JSON döndür:
{"date":"YYYY-MM-DD (görünmüyorsa boş)","labName":"Hastane / Laboratuvar adı (varsa)","satirlar":[{"anahtar":"b12","ad":"Vitamin B12","deger":420,"birim":"pg/mL","alt":197,"ust":771}]}
Kurallar:
- anahtar: satır şunlardan biriyse onu yaz, değilse boş bırak: ${LAB_MARKERS.map(m => `${m.key} (${m.label})`).join(", ")}.
- alt ve ust: o satırda YAZAN referans aralığı. Yazmıyorsa null. "<130" ise alt null, ust 130. Kendin aralık uydurma.
- deger: ondalığı nokta olan sayı. Sonuç "Negatif" gibi yazıysa yazı olarak ver.
- Okuyamadığın satırı atla, tahmin etme.`;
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
    const res = await callGemini([{ text: buildLabExtractionPrompt() + "\n\nTAHLİL METNİ:\n" + txt.slice(0, 6000) }], true, { zor: true });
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

// Okunan değerler önce kişiye gösterilir; yanlış okunan düzeltilir, istenmeyen çıkarılır, sonra kaydedilir.
function saveParsedLabResult(parsed) {
  const sayi = (v) => v === null || v === undefined || v === "" || isNaN(Number(String(v).replace(",", "."))) ? null : Number(String(v).replace(",", "."));
  const gorulen = new Set();
  const satirlar = (Array.isArray(parsed?.satirlar) ? parsed.satirlar : []).map(x => {
    const ad = String(x?.ad || "").trim().slice(0, 60), birim = String(x?.birim || "").trim().slice(0, 20), n = sayi(x?.deger);
    const m = LAB_MARKERS.find(k => k.key === x?.anahtar);
    // Birim farklıysa grafikte eski değerlerle karışmasın, ayrı satır olarak saklanır.
    const key = m && n !== null && birimAyni(birim, m.unit) && !gorulen.has(m.key) ? m.key : "";
    if (key) gorulen.add(key);
    return { key, ad: key ? m.label : ad, birim: birim || (key ? m.unit : ""), deger: n !== null ? n : String(x?.deger || "").trim().slice(0, 40), alt: sayi(x?.alt), ust: sayi(x?.ust) };
  }).filter(x => x.ad && x.deger !== "" && !konuMu(`${x.ad} ${x.deger}`)).slice(0, 80);
  if (!satirlar.length) {
    showToast("Görüntüden tahlil değeri çıkmadı; net bir ekran görüntüsü dene.", { type: "error" });
    return;
  }
  const tarih = String(parsed?.date || "");
  labTaslak = { date: /^\d{4}-\d{2}-\d{2}$/.test(tarih) && tarih <= todayISO() ? tarih : "", labName: String(parsed?.labName || "").trim().slice(0, 80), satirlar };
  showToast(`${satirlar.length} değer okundu. Kontrol edip kaydet.`, { type: "success" });
}

function taslakOku() {
  if (!labTaslak) return;
  labTaslak.date = document.getElementById("labTaslakTarih")?.value || "";
  labTaslak.labName = (document.getElementById("labTaslakAd")?.value || "").trim();
  labTaslak.satirlar.forEach((x, i) => {
    const v = (document.getElementById(`labTaslak_${i}`)?.value ?? String(x.deger)).trim(), n = Number(v.replace(",", "."));
    x.deger = v !== "" && !isNaN(n) ? n : v;
  });
}
export function dropLabRow(i) { taslakOku(); labTaslak?.satirlar.splice(i, 1); if (!labTaslak?.satirlar.length) labTaslak = null; triggerRender(); }
export function cancelLabDraft() { labTaslak = null; triggerRender(); }
export function saveLabDraft() {
  taslakOku();
  if (!labTaslak) return;
  if (!labTaslak.date) { showToast("Tahlilin tarihini seç.", { type: "error" }); return; }
  const values = {}, ref = {}, diger = [];
  labTaslak.satirlar.forEach(x => {
    if (x.deger === "") return;
    if (x.key && typeof x.deger === "number") {
      values[x.key] = x.deger;
      if (x.alt !== null || x.ust !== null) ref[x.key] = [x.alt, x.ust];
    } else diger.push({ ad: x.ad, deger: x.deger, birim: x.birim, alt: x.alt, ust: x.ust });
  });
  if (!Array.isArray(state.bloodTests)) state.bloodTests = [];
  state.bloodTests.push({ id: Date.now(), date: labTaslak.date, labName: labTaslak.labName || "e-Nabız Tahlili", values, ref, diger, updatedAt: Date.now() });
  const n = Object.keys(values).length + diger.length;
  labTaslak = null;
  pushPersonalToCloud();
  showToast(`🩸 ${n} tahlil değeri kaydedildi.`, { type: "success" });
  triggerRender();
}

function taslakHtml() {
  const t = labTaslak;
  return `
    <div style="padding:10px;border-radius:12px;background:rgba(56,189,248,0.07);border:1px solid rgba(56,189,248,0.35);margin-bottom:10px;">
      <div style="font-weight:700;font-size:13px;margin-bottom:6px;">Doğru okudum mu?</div>
      <div class="grid-2" style="gap:6px;margin-bottom:6px;">
        <input id="labTaslakTarih" type="date" value="${escapeHtml(t.date)}" style="margin:0;min-width:0;font-size:12.5px;" />
        <input id="labTaslakAd" value="${escapeHtml(t.labName)}" placeholder="Hastane" style="margin:0;font-size:12.5px;" />
      </div>
      ${t.date ? "" : `<div style="font-size:11.5px;color:#fcd34d;margin-bottom:6px;">Tarih okunamadı, sen seç.</div>`}
      ${t.satirlar.map((x, i) => `
        <div class="row" style="gap:6px;padding:4px 0;border-top:1px solid rgba(255,255,255,0.06);">
          <div style="flex:1;min-width:0;"><div style="font-size:12.5px;">${escapeHtml(x.ad)}</div><div class="muted" style="font-size:10.5px;">${escapeHtml(x.birim)}${x.alt !== null || x.ust !== null ? ` • kâğıttaki aralık ${aralikYaz({ min: x.alt ?? -Infinity, max: x.ust ?? Infinity })}` : ""}</div></div>
          <input id="labTaslak_${i}" value="${escapeHtml(String(x.deger))}" style="margin:0;width:86px;padding:6px 8px;font-size:12.5px;" />
          <button class="btn btn-xs btn-ghost" onclick="dropLabRow(${i})">✕</button>
        </div>`).join("")}
      <div class="row" style="gap:6px;margin-top:8px;">
        <button class="btn btn-sm btn-ghost" onclick="cancelLabDraft()">Vazgeç</button>
        <button class="btn btn-sm btn-green" style="flex:1;" onclick="saveLabDraft()">Doğru, kaydet</button>
      </div>
    </div>`;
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
    val: Number(t.values[marker.key]),
    r: aralik(t, marker)
  }));
  if (!pts.length) {
    return `<div class="empty" style="padding:14px 8px;">${escapeHtml(marker.label)} için henüz kayıt yok.</div>`;
  }
  const W = 320, H = 120, padL = 34, padR = 14, padT = 14, padB = 24;
  // Yeşil bant son tahlilin aralığıdır; ucu açık aralıkta bant grafiğin kenarına uzanır.
  const son = pts[pts.length - 1].r, enUst = Math.max(...pts.map(p => p.val)) * 1.05;
  const alt = son.min === -Infinity ? 0 : son.min, ust = son.max === Infinity ? Math.max(enUst, alt * 1.5) : son.max;
  const allY = [...pts.map(p => p.val), alt, ust];
  const yMin = Math.min(...allY) * 0.9;
  const yMax = Math.max(...allY) * 1.1 || 100;
  const xScale = (i) => pts.length === 1 ? (W + padL - padR) / 2 : padL + (i / (pts.length - 1)) * (W - padL - padR);
  const yScale = (v) => padT + (1 - (v - yMin) / Math.max(0.001, yMax - yMin)) * (H - padT - padB);

  const refTop = yScale(ust);
  const refBot = yScale(alt);
  const poly = pts.map((p, i) => `${xScale(i).toFixed(1)},${yScale(p.val).toFixed(1)}`).join(" ");

  return `
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;">
      <rect x="${padL}" y="${refTop.toFixed(1)}" width="${W - padL - padR}" height="${Math.max(2, refBot - refTop).toFixed(1)}" fill="rgba(16,185,129,0.13)" rx="3" />
      <text x="4" y="${(refTop + 4).toFixed(1)}" fill="#6ee7b7" font-size="8.5">${son.max === Infinity ? "" : son.max}</text>
      <text x="4" y="${(refBot + 3).toFixed(1)}" fill="#6ee7b7" font-size="8.5">${son.min === -Infinity ? "" : son.min}</text>
      ${pts.length > 1 ? `<polyline fill="none" stroke="#38bdf8" stroke-width="2.2" points="${poly}" />` : ""}
      ${pts.map((p, i) => {
        const cx = xScale(i), cy = yScale(p.val);
        const out = p.val < p.r.min || p.val > p.r.max;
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

export function tahlilOzeti() {
  const l = (state.bloodTests || []).filter(t => t && !t.deleted).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (!l.length) return "PDF ya da ekran görüntüsünden ekle";
  const son = l.at(-1), n = LAB_MARKERS.filter(m => { const v = son.values?.[m.key], r = aralik(son, m); return v != null && (v < r.min || v > r.max); }).length;
  return `Son: ${formatShortDate(son.date)}, ${n ? `${n} değer sınır dışı` : "hepsi aralıkta"}`;
}
export function renderEnabizHtml() {
  const tests = sortedTests();
  const latest = tests[tests.length - 1] || null;
  const marker = LAB_MARKERS.find(m => m.key === selectedMarker) || LAB_MARKERS[0];

  const sonAralik = aralik(tests.filter(t => t.values?.[marker.key] !== undefined).pop(), marker);

  // Collect out-of-range markers from latest available value of each marker
  const alerts = [];
  LAB_MARKERS.forEach(m => {
    const withM = tests.filter(t => t.values && t.values[m.key] !== undefined);
    if (!withM.length) return;
    const last = withM[withM.length - 1];
    const prev = withM.length > 1 ? withM[withM.length - 2] : null;
    const v = Number(last.values[m.key]);
    const r = aralik(last, m), status = v < r.min ? "Aralığın altında" : (v > r.max ? "Aralığın üstünde" : "Normal");
    const diff = prev ? +(v - Number(prev.values[m.key])).toFixed(1) : null;
    if (status !== "Normal") {
      alerts.push({ m, v, r, status, date: last.date, diff });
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

      ${labTaslak ? taslakHtml() : ""}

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
          <div style="font-weight:700;font-size:12.5px;color:#fca5a5;margin-bottom:5px;">Aralık dışında ${alerts.length} değer var, doktoruna sor</div>
          ${alerts.map(a => `
            <div style="font-size:12px;margin-bottom:3px;display:flex;justify-content:space-between;gap:8px;cursor:pointer;" onclick="selectLabMarker('${a.m.key}')">
              <span>• <strong>${escapeHtml(a.m.label)}</strong>: ${a.v} ${a.m.unit} <span style="color:#fca5a5;">(${a.status})</span></span>
              <span style="color:var(--muted);font-size:11px;">${a.r.lab ? "Lab" : "Genel"}: ${aralikYaz(a.r)}${a.diff !== null ? ` (${a.diff > 0 ? "+" : ""}${a.diff})` : ""}</span>
            </div>
          `).join("")}
        </div>
      ` : (tests.length ? `
        <div style="padding:8px 10px;border-radius:10px;background:rgba(16,185,129,0.10);border:1px solid rgba(16,185,129,0.28);margin-bottom:10px;font-size:12px;color:#6ee7b7;">
          ✅ Son değerlerin hepsi aralığın içinde.
        </div>
      ` : "")}

      <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:6px;margin-bottom:8px;-webkit-overflow-scrolling:touch;">
        ${LAB_MARKERS.map(m => `<div class="chip ${selectedMarker === m.key ? "active" : ""}" style="white-space:nowrap;flex-shrink:0;" onclick="selectLabMarker('${m.key}')">${m.label.split(" ")[0]}</div>`).join("")}
      </div>

      <div style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid var(--border);margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <strong style="font-size:13px;">📈 ${escapeHtml(marker.label)}</strong>
          <span style="font-size:11px;color:#6ee7b7;">${sonAralik.lab ? "Laboratuvar aralığı" : "Genel aralık"}: ${aralikYaz(sonAralik)} ${marker.unit}</span>
        </div>
        <div class="muted" style="font-size:12px;margin-bottom:6px;">${NEDIR[marker.key] || ""}</div>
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
                const r = aralik(t, md), out = Number(v) < r.min || Number(v) > r.max;
                return `<span onclick="selectLabMarker('${k}')" style="cursor:pointer;font-size:11px;padding:2px 7px;border-radius:99px;background:${out ? "rgba(239,68,68,0.18)" : "rgba(56,189,248,0.12)"};color:${out ? "#fca5a5" : "#bae6fd"};">${md.label.split(" ")[0]}: <strong>${v}</strong></span>`;
              }).join("")}
              ${(t.diger || []).map(x => {
                const n = typeof x.deger === "number", out = n && ((x.alt !== null && x.deger < x.alt) || (x.ust !== null && x.deger > x.ust));
                return `<span style="font-size:11px;padding:2px 7px;border-radius:99px;background:${out ? "rgba(239,68,68,0.18)" : "rgba(148,163,184,0.12)"};color:${out ? "#fca5a5" : "#cbd5e1"};">${escapeHtml(x.ad)}: <strong>${escapeHtml(String(x.deger))}</strong> ${escapeHtml(x.birim || "")}</span>`;
              }).join("")}
            </div>
          </div>
        `).join("")}
      ` : ""}

      <div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.22);font-size:11px;color:var(--muted);line-height:1.45;">
        ℹ️ Kâğıtta aralık yazıyorsa o, yoksa genel aralık kullanılır. Aralık dışı olmak tek başına hastalık demek değildir, sonucu doktorunla değerlendir.
      </div>
    </div>
  `;
}
