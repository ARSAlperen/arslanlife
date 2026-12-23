import { state, todayISO, daysUntil, escapeHtml, profileDisplayName } from "./state.js?v=8.53.0";
import { pushSharedToCloud } from "./firebase.js?v=8.53.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.53.0";
import { showToast, odakKoruyarak } from "./ui.js?v=8.53.0";
import { getNtfyTopic } from "./notify.js?v=8.53.0";
import { logOlay } from "./olaylar.js?v=8.53.0";

const SYMPTOM_CHIPS = [
  { id: "Tümü", label: "📦 Tümü" },
  { id: "Baş ağrısı", label: "🤕 Baş Ağrısı" },
  { id: "Ateş", label: "🌡️ Ateş / Ağrı" },
  { id: "Mide", label: "🤢 Mide / Bulantı" },
  { id: "Boğaz", label: "🗣️ Boğaz / Öksürük" },
  { id: "Burun", label: "🤧 Burun / Sinüs" },
  { id: "Alerji", label: "🌼 Alerji" },
  { id: "Kas", label: "💪 Kas / Eklem" },
  { id: "Yara", label: "🩹 Yara / Yanık" },
  { id: "Vitamin", label: "🍊 Vitamin / Takviye" }
];

let selectedSymptom = "Tümü";
let medSearch = "";
let medAddOpen = false;
let medScanBusy = false;
let onMedChangeCb = null;

export function registerIlacHooks({ onChange } = {}) {
  onMedChangeCb = onChange || null;
}

function triggerRender() {
  if (onMedChangeCb) onMedChangeCb();
}

function activeMeds() {
  return (state.shared.medicines || []).filter(m => m && !m.deleted);
}

function resizeImgB64(file, maxDim = 1100) {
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
        const dataUrl = c.toDataURL("image/jpeg", 0.78);
        resolve(dataUrl.split(",")[1]);
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function setMedSymptomFilter(sym) {
  selectedSymptom = sym || "Tümü";
  triggerRender();
}

export function setMedSearchQuery(val) {
  medSearch = String(val || "");
  odakKoruyarak(triggerRender);
}

export function toggleMedAddForm() {
  medAddOpen = !medAddOpen;
  triggerRender();
}

export function addMedicineManual() {
  const name = (document.getElementById("medNameInput")?.value || "").trim();
  const activeIng = (document.getElementById("medActiveInput")?.value || "").trim();
  const expiry = (document.getElementById("medExpiryInput")?.value || "").trim();
  const qty = (document.getElementById("medQtyInput")?.value || "").trim() || "1 kutu";
  const symStr = (document.getElementById("medSymInput")?.value || "").trim();
  const notes = (document.getElementById("medNotesInput")?.value || "").trim();

  if (!name) {
    showToast("İlaç adını yaz.", { type: "error" });
    return;
  }
  const symptoms = symStr
    ? symStr.split(",").map(x => x.trim()).filter(Boolean)
    : ["Genel"];

  if (!Array.isArray(state.shared.medicines)) state.shared.medicines = [];
  state.shared.medicines.unshift({
    id: Date.now(),
    name,
    activeIngredient: activeIng,
    symptoms,
    expiryDate: expiry || "",
    qty,
    notes,
    addedBy: profileDisplayName(),
    addedAt: todayISO(),
    updatedAt: Date.now()
  });
  medAddOpen = false;
  logOlay("ilac", "eklendi", name, "İlaç dolabına eklendi");
  pushSharedToCloud();
  showToast(`💊 ${name} ilaç dolabına eklendi.`, { type: "success" });
  triggerRender();
}

export async function handleMedPhotoScan(event) {
  const file = event?.target?.files?.[0];
  if (event?.target) event.target.value = "";
  if (!file || medScanBusy) return;
  if (!state.config.geminiKey) {
    showToast("Önce Ayarlar'dan Gemini API Key ekle.", { type: "error" });
    return;
  }
  medScanBusy = true;
  triggerRender();
  showToast("📸 İlaç kutusu okunuyor...", { type: "info" });
  try {
    const b64 = await resizeImgB64(file, 1200);
    const prompt = `Bu fotoğraftaki ilaç kutusunu (veya birden fazla ilaç kutusu varsa hepsini) incele.
Sadece geçerli JSON döndür:
{
  "medicines": [
    {
      "name": "İlaç markası ve formu (örn: Parol 500 mg Tablet)",
      "activeIngredient": "Etken madde (örn: Parasetamol)",
      "expiryDate": "YYYY-MM-DD formatında SKT (sadece ay/yıl varsa o ayın son günü, görünmüyorsa boş string)",
      "symptoms": ["Baş ağrısı", "Ateş"],
      "qty": "1 kutu",
      "notes": "Kısa genel kullanım amacı (reçete/doz önerisi verme, sadece prospektüs başlığı)"
    }
  ]
}
Semptom etiketlerini mümkünse şu listeden seç: Baş ağrısı, Ateş, Mide, Boğaz, Burun, Alerji, Kas, Yara, Vitamin.`;

    const res = await callGemini([
      { text: prompt },
      { inlineData: { mimeType: "image/jpeg", data: b64 } }
    ], true);
    const parsed = extractJsonObject(res);
    const list = Array.isArray(parsed?.medicines) ? parsed.medicines : [];
    if (!list.length) {
      showToast("Kutudan ilaç bilgisi okunamadı; daha net fotoğraf dene veya elle ekle.", { type: "error" });
    } else {
      if (!Array.isArray(state.shared.medicines)) state.shared.medicines = [];
      let added = 0;
      list.forEach((m, idx) => {
        const nm = String(m.name || "").trim();
        if (!nm) return;
        state.shared.medicines.unshift({
          id: Date.now() + idx,
          name: nm,
          activeIngredient: String(m.activeIngredient || "").trim(),
          symptoms: Array.isArray(m.symptoms) && m.symptoms.length ? m.symptoms.map(s => String(s).trim()).filter(Boolean) : ["Genel"],
          expiryDate: String(m.expiryDate || "").trim(),
          qty: String(m.qty || "1 kutu").trim(),
          notes: String(m.notes || "").trim(),
          addedBy: profileDisplayName(),
          addedAt: todayISO(),
          updatedAt: Date.now()
        });
        added++;
      });
      if (added) {
        pushSharedToCloud();
        showToast(`💊 ${added} ilaç dolaba eklendi! SKT'leri kontrol etmeyi unutma.`, { type: "success" });
      }
    }
  } catch (e) {
    showToast("Tarama hatası: " + (e.message || "bağlantı hatası"), { type: "error" });
  } finally {
    medScanBusy = false;
    triggerRender();
  }
}

export function editMedicineExpiry(id) {
  const m = (state.shared.medicines || []).find(x => x.id === id && !x.deleted);
  if (!m) return;
  const val = prompt(`${m.name} için Son Kullanma Tarihi (YYYY-AA-GG):`, m.expiryDate || "");
  if (val === null) return;
  m.expiryDate = val.trim();
  m.updatedAt = Date.now();
  pushSharedToCloud();
  showToast("SKT güncellendi.", { type: "success" });
  triggerRender();
}

let dozAcik = null;
export function toggleMedDose(id) { dozAcik = dozAcik === id ? null : id; triggerRender(); }
const dozYenile = () => document.dispatchEvent(new Event("arslan:sira"));
const benKimim = () => state.config.profile || "alperen";
// Doz saatlerini kişi doktorunun dediği gibi yazar; uygulama saat ya da miktar önermez.
export function saveMedDose(id) {
  const m = activeMeds().find(x => x.id === id);
  if (!m) return;
  const saatler = [...new Set((document.getElementById("medDozSaat")?.value || "").split(/[\s,;]+/).map(x => x.match(/^([01]?\d|2[0-3])(?:[:.]([0-5]\d))?$/)).filter(Boolean).map(x => `${x[1].padStart(2, "0")}:${x[2] || "00"}`))].sort().slice(0, 6);
  const gun = parseInt(document.getElementById("medDozGun")?.value, 10);
  if (!saatler.length || !(gun > 0)) { showToast("Saatleri ve kaç gün süreceğini yaz, örneğin 09:00, 21:00 ve 7.", { type: "error" }); return; }
  const t = new Date(`${todayISO()}T12:00:00`);
  t.setDate(t.getDate() + Math.min(gun, 365) - 1);
  const son = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
  m.dozlar = { ...(m.dozlar || {}), [benKimim()]: { saatler, bas: todayISO(), son } };
  m.updatedAt = Date.now();
  dozAcik = null;
  pushSharedToCloud();
  dozYenile();
  triggerRender();
  showToast(getNtfyTopic() && state.config?.ntfyEnabled !== false ? `⏰ ${saatler.join(", ")} için hatırlatırım.` : "Saatler yazıldı. Bildirim gelmesi için Ayarlar'da kanal yazılı olmalı.", { type: "success", duration: 4000 });
}
export function stopMedDose(id) {
  const m = activeMeds().find(x => x.id === id);
  if (!m?.dozlar) return;
  const { [benKimim()]: _, ...kalan } = m.dozlar;
  m.dozlar = kalan;
  m.updatedAt = Date.now();
  dozAcik = null;
  pushSharedToCloud();
  dozYenile();
  triggerRender();
  showToast("İlaç hatırlatması kapandı.");
}

export function deleteMedicine(id) {
  const m = (state.shared.medicines || []).find(x => x.id === id && !x.deleted);
  if (!m) return;
  m.deleted = true;
  if (m.dozlar) dozYenile();
  m.updatedAt = Date.now();
  pushSharedToCloud();
  showToast(`✓ ${m.name} bitti / dolaptan silindi.`, {
    type: "info",
    undo: () => {
      m.deleted = false;
      m.updatedAt = Date.now();
      pushSharedToCloud();
      triggerRender();
    }
  });
  triggerRender();
}

export function getExpiringMedicineAlerts() {
  const alerts = [];
  activeMeds().forEach(m => {
    if (!m.expiryDate) return;
    const d = daysUntil(m.expiryDate);
    if (d === null || isNaN(d)) return;
    if (d < 0) {
      alerts.push({ kind: "home", git: ["araclar", "ilac", `ilac-${m.id}`], icon: "💊", title: `${m.name} (SKT geçti)`, badge: "Süresi doldu", date: m.expiryDate, urgent: true });
    } else if (d <= 30) {
      alerts.push({ kind: "home", git: ["araclar", "ilac", `ilac-${m.id}`], icon: "💊", title: `${m.name} SKT yaklaşıyor`, badge: `${d} gün`, date: m.expiryDate, urgent: d <= 7 });
    }
  });
  return alerts;
}

export function renderIlacDolabiHtml() {
  const all = activeMeds();
  const expiredCount = all.filter(m => m.expiryDate && daysUntil(m.expiryDate) < 0).length;
  const soonCount = all.filter(m => {
    if (!m.expiryDate) return false;
    const d = daysUntil(m.expiryDate);
    return d >= 0 && d <= 30;
  }).length;

  const q = medSearch.trim().toLowerCase();
  const filtered = all.filter(m => {
    const symMatch = selectedSymptom === "Tümü" ||
      (m.symptoms || []).some(s => s.toLowerCase().includes(selectedSymptom.toLowerCase())) ||
      (m.notes || "").toLowerCase().includes(selectedSymptom.toLowerCase());
    const qMatch = !q ||
      (m.name || "").toLowerCase().includes(q) ||
      (m.activeIngredient || "").toLowerCase().includes(q) ||
      (m.notes || "").toLowerCase().includes(q) ||
      (m.symptoms || []).some(s => s.toLowerCase().includes(q));
    return symMatch && qMatch;
  });

  const usableFiltered = filtered.filter(m => !m.expiryDate || daysUntil(m.expiryDate) >= 0);

  return `
    <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;">
      <label class="btn btn-purple btn-sm" style="flex:1;justify-content:center;cursor:pointer;">
        ${medScanBusy ? "⏳ Kutu Okunuyor..." : "📸 AI Kutu Tara (Foto)"}
        <input type="file" accept="image/*" capture="environment" style="display:none;" ${medScanBusy ? "disabled" : ""} onchange="handleMedPhotoScan(event)" />
      </label>
      <button class="btn btn-sm btn-ghost" onclick="toggleMedAddForm()">${medAddOpen ? "✕ Kapat" : "+ Elle Ekle"}</button>
    </div>

    ${medAddOpen ? `
      <div style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid var(--border);margin-bottom:10px;">
        <input id="medNameInput" placeholder="İlaç adı (örn: Parol 500 mg)" style="margin-bottom:6px;font-size:13px;" />
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">
          <input id="medActiveInput" placeholder="Etken madde (opsiyonel)" style="margin:0;font-size:12.5px;" />
          <input id="medExpiryInput" type="date" title="Son Kullanma Tarihi" style="margin:0;font-size:12.5px;" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">
          <input id="medSymInput" placeholder="Semptomlar (Baş ağrısı, Ateş)" style="margin:0;font-size:12.5px;" />
          <input id="medQtyInput" placeholder="Miktar (örn: 1 kutu / yarım)" style="margin:0;font-size:12.5px;" />
        </div>
        <input id="medNotesInput" placeholder="Kısa not (örn: yemekten sonra, dolap üst raf)" style="margin-bottom:8px;font-size:12.5px;" />
        <button class="btn btn-green btn-sm" style="width:100%;" onclick="addMedicineManual()">💾 Dolaba Kaydet</button>
      </div>
    ` : ""}

    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
      <span class="pill" style="font-size:11px;">📦 ${all.length} ilaç</span>
      ${expiredCount ? `<span class="pill" style="font-size:11px;background:rgba(239,68,68,0.18);color:#fca5a5;">⛔ ${expiredCount} SKT geçmiş</span>` : ""}
      ${soonCount ? `<span class="pill" style="font-size:11px;background:rgba(245,158,11,0.18);color:#fcd34d;">⏰ ${soonCount} SKT ≤30 gün</span>` : ""}
    </div>

    <div style="font-size:11.5px;color:var(--muted);margin-bottom:6px;">🩺 Şikayete göre dolapta kayıtlı olanlar:</div>
    <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:8px;-webkit-overflow-scrolling:touch;">
      ${SYMPTOM_CHIPS.map(c => `<div class="chip ${selectedSymptom === c.id ? "active" : ""}" style="white-space:nowrap;flex-shrink:0;" onclick="setMedSymptomFilter('${c.id}')">${c.label}</div>`).join("")}
    </div>

    <input placeholder="🔍 İlaç veya etken madde ara..." value="${escapeHtml(medSearch)}" oninput="setMedSearchQuery(this.value)" style="margin-bottom:10px;font-size:13px;" />

    ${selectedSymptom !== "Tümü" ? `
      <div style="padding:8px 10px;border-radius:10px;margin-bottom:10px;background:${usableFiltered.length ? "rgba(16,185,129,0.10)" : "rgba(239,68,68,0.10)"};border:1px solid ${usableFiltered.length ? "rgba(16,185,129,0.3)" : "rgba(239,68,68,0.3)"};font-size:12.5px;">
        ${usableFiltered.length
          ? `📦 <strong>${escapeHtml(selectedSymptom)}</strong> etiketiyle dolapta kayıtlı, tarihi geçmemiş <strong>${usableFiltered.length} ilaç</strong> var. Sana uygun mu, doktoruna ya da eczacına sor.`
          : `<strong>${escapeHtml(selectedSymptom)}</strong> etiketiyle dolapta kayıtlı, tarihi geçmemiş ilaç yok.`}
      </div>
    ` : ""}

    <div style="max-height:320px;overflow-y:auto;">
      ${filtered.length ? filtered.map(m => {
        const d = m.expiryDate ? daysUntil(m.expiryDate) : null;
        const isExpired = d !== null && d < 0;
        const isSoon = d !== null && d >= 0 && d <= 30;
        const badgeColor = isExpired ? "#fca5a5" : (isSoon ? "#fcd34d" : "#6ee7b7");
        const badgeBg = isExpired ? "rgba(239,68,68,0.18)" : (isSoon ? "rgba(245,158,11,0.18)" : "rgba(16,185,129,0.14)");
        const doz = m.dozlar?.[benKimim()], dozVar = doz && doz.son >= todayISO();
        const sktText = !m.expiryDate ? "SKT girilmedi" : (isExpired ? `SKT Geçti (${m.expiryDate})` : `SKT: ${m.expiryDate} (${d}g)`);
        return `
          <div data-kayit="ilac-${m.id}" style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid ${isExpired ? "rgba(239,68,68,0.35)" : "var(--border)"};margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:700;font-size:13.5px;${isExpired ? "text-decoration:line-through;opacity:0.75;" : ""}">${escapeHtml(m.name)}</div>
                ${m.activeIngredient ? `<div style="font-size:11.5px;color:var(--muted);">Etken: ${escapeHtml(m.activeIngredient)} • ${escapeHtml(m.qty || "1 kutu")}</div>` : ""}
              </div>
              <button class="btn btn-xs btn-ghost" style="color:#fca5a5;" onclick="deleteMedicine(${m.id})" title="Bitti / Sil">✓ Bitti</button>
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;">
              <span onclick="editMedicineExpiry(${m.id})" style="cursor:pointer;font-size:11px;padding:2px 7px;border-radius:99px;background:${badgeBg};color:${badgeColor};">${sktText} ✎</span>
              ${(m.symptoms || []).map(s => `<span style="font-size:11px;padding:2px 7px;border-radius:99px;background:rgba(139,92,246,0.14);color:#c4b5fd;">${escapeHtml(s)}</span>`).join("")}
            </div>
            ${m.notes ? `<div style="font-size:11.5px;color:var(--muted);margin-top:5px;">${escapeHtml(m.notes)}</div>` : ""}
            ${isExpired ? "" : `<div style="margin-top:7px;"><button class="btn btn-xs ${dozVar ? "btn-cyan" : "btn-ghost"}" onclick="toggleMedDose(${m.id})">⏰ ${dozVar ? `${doz.saatler.join(", ")} • ${doz.son.slice(8)}.${doz.son.slice(5, 7)} tarihine kadar` : "Saatinde hatırlat"}</button></div>`}
            ${dozAcik === m.id ? `<div style="margin-top:7px;">
              <div class="muted" style="font-size:11px;margin-bottom:4px;">Saatleri doktorunun söylediği gibi yaz.</div>
              <div class="row" style="gap:5px;">
                <input id="medDozSaat" placeholder="09:00, 21:00" value="${dozVar ? doz.saatler.join(", ") : ""}" style="margin:0;flex:1;font-size:12.5px;" />
                <input id="medDozGun" type="number" min="1" placeholder="Kaç gün" style="margin:0;width:88px;font-size:12.5px;" />
                <button class="btn btn-xs btn-green" onclick="saveMedDose(${m.id})">Kaydet</button>
                ${dozVar ? `<button class="btn btn-xs btn-ghost" onclick="stopMedDose(${m.id})">Kapat</button>` : ""}
              </div></div>` : ""}
            <div style="font-size:11px;color:#fcd34d;margin-top:5px;">${isExpired ? "⛔ Tarihi geçmiş, kullanma. Eczaneye bırakabilirsin." : "⚠️ Kullanmadan önce prospektüsü oku, başka ilaç alıyorsan eczacına sor."}</div>
          </div>
        `;
      }).join("") : `
        <div class="empty" style="padding:18px 8px;">
          Dolapta eşleşen ilaç yok. Kutunun fotoğrafını çekerek saniyeler içinde ekleyebilirsin.
        </div>
      `}
    </div>

    <div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(245,158,11,0.08);border:1px solid rgba(245,158,11,0.22);font-size:11px;color:var(--muted);line-height:1.45;">
      ℹ️ Bu ekran yalnızca evdeki ilaç envanterini ve SKT'lerini takip etmek içindir; tıbbi teşhis veya doz önerisi yerine geçmez. Kullanmadan önce prospektüsü kontrol et ve doktor/eczacıya danış.
    </div>
  `;
}
