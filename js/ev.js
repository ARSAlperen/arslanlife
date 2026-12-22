import { renderUstaBobPanelHtml, registerUstaBobHook } from "./ustabob.js?v=8.32.0";
import { renderBitkiPanelHtml } from "./bitki.js?v=8.32.0";
import {
  state, saveLocal, todayISO, currentMonthKey, formatShortDate, daysUntil, escapeHtml, profileDisplayName
} from "./state.js?v=8.32.0";
import { pushSharedToCloud } from "./firebase.js?v=8.32.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.32.0";
import { showToast, shareViaWhatsApp, WA_ICON_SVG } from "./ui.js?v=8.32.0";
import { sendNtfy } from "./notify.js?v=8.32.0";
import { logOlay } from "./olaylar.js?v=8.32.0";

let currentEvTab = "fatura"; // "fatura" | "harcama" | "arac" | "radar"
let selectedExpenseMonth = currentMonthKey();
let expenseImportBusy = false;

const EXPENSE_CATS = [
  { id: "Market", icon: "🛒", color: "#10b981" },
  { id: "Yeme-İçme", icon: "🍽️", color: "#f59e0b" },
  { id: "Fatura & Abonelik", icon: "💡", color: "#3b82f6" },
  { id: "Ulaşım & Yakıt", icon: "⛽", color: "#06b6d4" },
  { id: "Alışveriş", icon: "🛍️", color: "#a855f7" },
  { id: "Sağlık & Spor", icon: "💊", color: "#f43f5e" },
  { id: "Eğlence", icon: "🎬", color: "#ec4899" },
  { id: "Diğer", icon: "📦", color: "#94a3b8" }
];

function catMeta(cat) {
  return EXPENSE_CATS.find(c => c.id === cat) || EXPENSE_CATS[EXPENSE_CATS.length - 1];
}

function guessExpenseCategory(merchant) {
  const s = String(merchant || "").toLowerCase();
  if (/(migros|carrefour|bim|a101|şok|sok |macro|file market|getir|yemeksepeti market|manav|kasap|fırın|firin|market)/.test(s)) return "Market";
  if (/(starbucks|kahve|coffee|cafe|kafe|restoran|restaurant|lokanta|kebap|burger|pizza|döner|doner|yemeksepeti|trendyol yemek|getiryemek|mc ?donald|espresso|roastery|pastane|bistro)/.test(s)) return "Yeme-İçme";
  if (/(elektrik|su |doğalgaz|dogalgaz|başkentgaz|baskentgaz|enerjisa|turkcell|vodafone|türk telekom|turk telekom|superonline|netflix|spotify|apple\.com|youtube|icloud|amazon prime|exxen|blutv|aidat|kira|sigorta|verg)/.test(s)) return "Fatura & Abonelik";
  if (/(opet|shell|bp |petrol ofisi|aytemiz|total|akaryakıt|otopark|hgs|ogs|taksi|uber|bitaksi|thy|pegasus|ajet|tcdd|ego|iett|metro)/.test(s)) return "Ulaşım & Yakıt";
  if (/(trendyol|hepsiburada|amazon|zara|mango|hm |h&m|lcw|mavi|boyner|decathlon|ikea|mediamarkt|teknosa|vatan|apple store|sephora|watsons|gratis|koton|pull&bear|bershka|nike|adidas)/.test(s)) return "Alışveriş";
  if (/(eczane|hastane|klinik|doktor|diş|dis |pilates|macfit|spor|fitness|sağlık|saglik)/.test(s)) return "Sağlık & Spor";
  if (/(sinema|cineverse|paribu|biletix|passo|bubilet|playstation|psn|steam|konser|tiyatro|müze|muze)/.test(s)) return "Eğlence";
  return "Diğer";
}

export function setEvTab(tab) {
  currentEvTab = tab;
  ["fatura", "harcama", "arac", "radar", "ustabob", "akilli"].forEach(t => {
    document.getElementById("evTab-" + t)?.classList.toggle("active", t === tab);
  });
  renderEv();
}

export function setExpenseMonth(mk) {
  if (mk && /^\d{4}-\d{2}$/.test(mk)) {
    selectedExpenseMonth = mk;
    renderEv();
  }
}

function activeBills() {
  return (state.shared.bills || []).filter(b => !b.deleted);
}

function activeVehicleItems() {
  return (state.shared.vehicle || []).filter(v => !v.deleted);
}

function activeExpenses() {
  if (!Array.isArray(state.shared.expenses)) state.shared.expenses = [];
  return state.shared.expenses.filter(x => !x.deleted);
}

function expenseFingerprint(date, amount, merchant) {
  const m = String(merchant || "").toLowerCase().replace(/[^a-z0-9ğüşöçı]/g, "").slice(0, 18);
  return `${date}|${Math.round((Number(amount) || 0) * 100)}|${m}`;
}

function parseTrNumber(raw) {
  if (raw == null) return null;
  let s = String(raw).trim().replace(/[₺TLtl\s]/g, "");
  if (!s) return null;
  const neg = s.startsWith("-") || s.startsWith("(");
  s = s.replace(/[()+]/g, "").replace(/^-/, "");
  if (!/^[\d.,]+$/.test(s)) return null;
  if (s.includes(".") && s.includes(",")) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (s.includes(",")) {
    const parts = s.split(",");
    if (parts[parts.length - 1].length <= 2) s = s.replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (s.includes(".")) {
    const parts = s.split(".");
    if (parts[parts.length - 1].length === 3) s = s.replace(/\./g, "");
  }
  const val = parseFloat(s);
  if (Number.isNaN(val) || val === 0) return null;
  return neg ? -val : val;
}

function parseTrDate(raw) {
  const s = String(raw || "").trim();
  let m = s.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/(\d{1,2})[-./](\d{1,2})[-./](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = s.match(/(\d{1,2})[-./](\d{1,2})[-./](\d{2})\b/);
  if (m) return `20${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return null;
}

function splitCsvLine(line, sep) {
  const out = [];
  let cur = "", inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { inQ = !inQ; continue; }
    if (ch === sep && !inQ) { out.push(cur.trim()); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function ingestExpenseRows(rows, sourceLabel) {
  if (!Array.isArray(state.shared.expenses)) state.shared.expenses = [];
  const existingKeys = new Set(
    activeExpenses().map(e => expenseFingerprint(e.date, e.amount, e.merchant))
  );
  let added = 0;
  let skipped = 0;
  const now = Date.now();
  const who = profileDisplayName();

  rows.forEach((r, idx) => {
    const amt = Math.abs(Number(r.amount) || 0);
    const merchant = String(r.merchant || "").trim();
    const date = (r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date)) ? r.date : todayISO();
    if (!merchant || amt <= 0) return;
    const fp = expenseFingerprint(date, amt, merchant);
    if (existingKeys.has(fp)) {
      skipped++;
      return;
    }
    existingKeys.add(fp);
    const cat = EXPENSE_CATS.some(c => c.id === r.category) ? r.category : guessExpenseCategory(merchant);
    state.shared.expenses.unshift({
      id: now + idx,
      updatedAt: now + idx,
      date,
      merchant: merchant.slice(0, 80),
      amount: Math.round(amt * 100) / 100,
      category: cat,
      owner: who,
      source: sourceLabel
    });
    added++;
  });

  if (added > 0) {
    logOlay("ev", "harcama", "Harcama içe aktarıldı", `${added} yeni kayıt`);
    // Jump month view to latest imported item's month if current month has none
    const latest = state.shared.expenses.find(e => !e.deleted && e.date);
    if (latest && latest.date.slice(0, 7)) {
      selectedExpenseMonth = latest.date.slice(0, 7);
    }
    saveLocal();
    pushSharedToCloud();
  }
  renderEv();
  if (added > 0) {
    showToast(`💳 ${added} harcama eklendi${skipped ? ` (${skipped} tekrar atlandı)` : ""}!`, { type: "success", duration: 3600 });
  } else if (skipped > 0) {
    showToast(`Tüm satırlar (${skipped}) zaten kayıtlı — çift kayıt eklenmedi.`);
  } else {
    showToast("Dosyada harcama satırı bulunamadı.", { type: "error" });
  }
}

export function handleBankCsvImport(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const text = String(reader.result || "");
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      if (!lines.length) { showToast("Dosya boş görünüyor.", { type: "error" }); return; }

      // Detect delimiter
      const sample = lines.slice(0, 10).join("\n");
      const sep = (sample.match(/;/g) || []).length >= (sample.match(/,/g) || []).length ? ";" : ((sample.match(/\t/g) || []).length > 3 ? "\t" : ",");

      const parsed = [];
      let hasNegativeSign = false;

      const rawRows = lines.map(l => splitCsvLine(l, sep));
      rawRows.forEach(cols => {
        if (cols.length < 2) return;
        let date = null;
        const nums = [];
        const texts = [];
        cols.forEach(c => {
          if (!c) return;
          if (!date) {
            const d = parseTrDate(c);
            if (d) { date = d; return; }
          }
          const n = parseTrNumber(c);
          if (n !== null && !/^\d{10,}$/.test(c.replace(/\D/g, ""))) {
            if (n < 0) hasNegativeSign = true;
            nums.push(n);
            return;
          }
          if (c.length >= 2 && !/^(TRY|TL|USD|EUR|BORÇ|ALACAK|B|A)$/i.test(c)) {
            texts.push(c);
          }
        });
        if (!date || !nums.length || !texts.length) return;
        const merchant = texts.sort((a, b) => b.length - a.length)[0];
        // Ignore header-like rows
        if (/^(tarih|açıklama|aciklama|işlem|islem|tutar|bakiye)/i.test(merchant)) return;
        // Prefer negative (expense) amount if present, otherwise first non-balance numeric column
        const negNum = nums.find(n => n < 0);
        const amount = negNum !== undefined ? negNum : nums[0];
        parsed.push({ date, merchant, amount });
      });

      // If file clearly distinguishes +/- (income vs expense), keep only negative (spending) rows
      const finalRows = hasNegativeSign ? parsed.filter(r => r.amount < 0) : parsed;
      ingestExpenseRows(
        finalRows.map(r => ({ date: r.date, merchant: r.merchant, amount: Math.abs(r.amount) })),
        "CSV"
      );
    } catch (e) {
      showToast("CSV okunamadı: " + (e.message || ""), { type: "error" });
    }
    if (event.target) event.target.value = "";
  };
  reader.readAsText(file, "UTF-8");
}

function fileToBase64Resized(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Görsel okunamadı."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Görsel açılamadı."));
      img.onload = () => {
        const maxDim = 1280;
        let w = img.naturalWidth || img.width || 0;
        let h = img.naturalHeight || img.height || 0;
        if (!w || !h) { reject(new Error("Görsel boyutları okunamadı.")); return; }
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        const b64 = (dataUrl.split(",")[1] || "").trim();
        if (!b64 || b64.length < 100) { reject(new Error("Fiş görseli sıkıştırılamadı, tekrar dene.")); return; }
        resolve(b64);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export async function handleBankScreenshotImport(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  if (!state.config.geminiKey) {
    showToast("Ekran görüntüsü okuma için Ayarlar'dan Gemini API Key eklemelisin.", { type: "error" });
    if (event.target) event.target.value = "";
    return;
  }
  expenseImportBusy = true;
  renderEv();
  try {
    const b64 = await fileToBase64Resized(file);
    const prompt = `Bu bir Türk mobil bankacılık hesap hareketleri veya kredi kartı harcama ekran görüntüsü.
Sadece HARCAMA (çıkış/borç) satırlarını çıkar; gelen para/ödeme/bakiye satırlarını alma.
Bugünün tarihi: ${todayISO()}. Tarihte yıl yazmıyorsa ${todayISO().slice(0, 4)} kullan.
Kategoriler sadece şunlardan biri olsun: Market, Yeme-İçme, Fatura & Abonelik, Ulaşım & Yakıt, Alışveriş, Sağlık & Spor, Eğlence, Diğer.
SADECE şu JSON formatında yanıt ver:
{"expenses":[{"date":"YYYY-MM-DD","merchant":"İşyeri Adı","amount":450.5,"category":"Market"}]}`;

    const raw = await callGemini([
      { text: prompt },
      { inlineData: { mimeType: "image/jpeg", data: b64 } }
    ], true);
    const parsed = extractJsonObject(raw);
    const list = Array.isArray(parsed?.expenses) ? parsed.expenses : [];
    ingestExpenseRows(list, "Ekran Görüntüsü");
  } catch (e) {
    showToast("Ekran görüntüsü okunamadı: " + (e.message || ""), { type: "error", duration: 4000 });
  } finally {
    expenseImportBusy = false;
    if (event.target) event.target.value = "";
    renderEv();
  }
}

export function deleteExpenseItem(id) {
  const ex = (state.shared.expenses || []).find(x => x.id === id);
  if (!ex) return;
  ex.deleted = true;
  ex.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(`"${ex.merchant}" silindi.`, {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      ex.deleted = false;
      ex.updatedAt = Date.now();
      saveLocal();
      pushSharedToCloud();
      renderEv();
    }
  });
}

export function shareExpenseSummaryWhatsApp() {
  const list = activeExpenses().filter(e => (e.date || "").startsWith(selectedExpenseMonth));
  if (!list.length) { showToast("Bu ayda paylaşılacak harcama yok."); return; }
  const total = list.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const byCat = {};
  list.forEach(e => { byCat[e.category] = (byCat[e.category] || 0) + (Number(e.amount) || 0); });
  const lines = Object.entries(byCat)
    .sort((a, b) => b[1] - a[1])
    .map(([c, amt]) => `${catMeta(c).icon} ${c}: ${Math.round(amt).toLocaleString("tr-TR")} ₺`);
  shareViaWhatsApp(`💳 ${selectedExpenseMonth} Harcama Özeti (${Math.round(total).toLocaleString("tr-TR")} ₺)\n\n${lines.join("\n")}`);
}

export function addBill() {
  const name = (document.getElementById("billNameInput")?.value || "").trim();
  const kind = document.getElementById("billKindSelect")?.value || "Fatura";
  const amount = parseFloat(document.getElementById("billAmountInput")?.value) || 0;
  const dueDay = Math.max(1, Math.min(31, Number(document.getElementById("billDueDayInput")?.value) || 15));
  if (!name) return;
  const now = Date.now();
  state.shared.bills.unshift({
    id: now, updatedAt: now, name, kind, amount, dueDay, paidMonths: []
  });
  logOlay("ev", "fatura", name, `${kind} eklendi${amount ? " • " + amount + " TL" : ""}`);
  saveLocal();
  pushSharedToCloud();
  renderEv();
}

export function toggleBillPaid(id) {
  const b = state.shared.bills.find(x => x.id === id);
  if (!b) return;
  const mk = currentMonthKey();
  if (!Array.isArray(b.paidMonths)) b.paidMonths = [];
  if (b.paidMonths.includes(mk)) b.paidMonths = b.paidMonths.filter(m => m !== mk);
  else { b.paidMonths.push(mk); logOlay("ev", "fatura", b.name || "Fatura", "Bu ay ödendi"); }
  b.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEv();
}

export function editBill(id) {
  const b = state.shared.bills.find(x => x.id === id);
  if (!b) return;
  const newName = prompt("Fatura / Abonelik adı:", b.name || "");
  if (newName === null) return;
  const trimmed = newName.trim();
  if (!trimmed) return;
  const newAmt = prompt("Aylık tutar (₺):", String(b.amount || 0));
  if (newAmt === null) return;
  const newDay = prompt("Ödeme günü (1-31):", String(b.dueDay || 15));
  if (newDay === null) return;
  b.name = trimmed;
  b.amount = parseFloat(newAmt) || 0;
  b.dueDay = Math.max(1, Math.min(31, parseInt(newDay, 10) || b.dueDay || 15));
  b.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast("Fatura güncellendi.", { type: "success" });
}

export function deleteBill(id) {
  const b = state.shared.bills.find(x => x.id === id);
  if (!b) return;
  b.deleted = true;
  b.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(`"${b.name}" silindi.`, {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      b.deleted = false;
      b.updatedAt = Date.now();
      saveLocal();
      pushSharedToCloud();
      renderEv();
    }
  });
}

export function addVehicleItem() {
  const type = document.getElementById("vehTypeSelect")?.value || "TÜVTÜRK Muayene";
  const dueDate = document.getElementById("vehDateInput")?.value || "";
  const note = (document.getElementById("vehNoteInput")?.value || "").trim();
  if (!dueDate) { showToast("Lütfen son geçerlilik / randevu tarihini seç.", { type: "error" }); return; }
  const now = Date.now();
  state.shared.vehicle.unshift({
    id: now, updatedAt: now, type, dueDate, note
  });
  saveLocal();
  pushSharedToCloud();
  renderEv();
}

export function deleteVehicleItem(id) {
  const v = state.shared.vehicle.find(x => x.id === id);
  if (!v) return;
  v.deleted = true;
  v.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(`"${v.type}" silindi.`, {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      v.deleted = false;
      v.updatedAt = Date.now();
      saveLocal();
      pushSharedToCloud();
      renderEv();
    }
  });
}

// Used by Home Alerts & Weekly AI Summary
export function getUpcomingEvAlerts() {
  const alerts = [];
  const mk = currentMonthKey();
  const todayDay = new Date().getDate();

  const nowD = new Date();
  const maxMonthDay = new Date(nowD.getFullYear(), nowD.getMonth() + 1, 0).getDate();
  activeBills().forEach(b => {
    const paid = (b.paidMonths || []).includes(mk);
    if (!paid) {
      const diff = b.dueDay - todayDay;
      if (diff <= 5) {
        const dueD = Math.min(Math.max(1, Number(b.dueDay) || 1), maxMonthDay);
        const dueIso = `${mk}-${String(dueD).padStart(2, "0")}`;
        alerts.push({
          kind: "ev",
          git: ["ev", "fatura", `fatura-${b.id}`],
          icon: b.kind === "Abonelik" ? "🔄" : "💡",
          title: `${b.name}${b.amount ? ` (${b.amount.toLocaleString("tr-TR")} ₺)` : ""}`,
          badge: diff < 0 ? `${Math.abs(diff)}g geçti` : diff === 0 ? "Bugün" : `${diff}g kaldı`,
          date: dueIso,
          urgent: diff <= 1
        });
      }
    }
  });

  activeVehicleItems().forEach(v => {
    const d = daysUntil(v.dueDate);
    if (d != null && d <= 45) {
      alerts.push({
        kind: "ev",
        git: ["ev", "arac", `arac-${v.id}`],
        icon: "🚗",
        title: `${v.type}${v.note ? ` (${v.note})` : ""}`,
        badge: d < 0 ? `${Math.abs(d)}g geçti` : d === 0 ? "Bugün!" : `${d} gün`,
        date: v.dueDate,
        urgent: d <= 10
      });
    }
  });

  return alerts;
}

export function renderEv() {
  const box = document.getElementById("ev-content");
  if (!box) return;
  ["fatura", "harcama", "arac", "radar", "ustabob", "akilli"].forEach(t => {
    document.getElementById("evTab-" + t)?.classList.toggle("active", t === currentEvTab);
  });

  registerUstaBobHook(() => { if (currentEvTab === "ustabob") renderEv(); });
  if (currentEvTab === "ustabob") {
    box.innerHTML = renderUstaBobPanelHtml();
    return;
  }

  if (currentEvTab === "fatura") {
    const mk = currentMonthKey();
    const bills = activeBills().sort((a, b) => a.dueDay - b.dueDay);
    const totalMonthly = bills.reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const paidTotal = bills.filter(b => (b.paidMonths || []).includes(mk)).reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const remainTotal = Math.max(0, totalMonthly - paidTotal);
    const pct = totalMonthly > 0 ? Math.min(100, Math.round((paidTotal / totalMonthly) * 100)) : 0;

    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;">💰 Aylık Sabit Gider Özeti</div>
          <span class="badge">${mk} • %${pct}</span>
        </div>
        <div class="grid-3">
          <div class="macro-box"><div class="macro-lbl">Toplam</div><div class="macro-val">${totalMonthly.toLocaleString("tr-TR")} ₺</div></div>
          <div class="macro-box"><div class="macro-lbl">Ödenen</div><div class="macro-val" style="color:#6ee7b7;">${paidTotal.toLocaleString("tr-TR")} ₺</div></div>
          <div class="macro-box"><div class="macro-lbl">Kalan</div><div class="macro-val" style="color:#fcd34d;">${remainTotal.toLocaleString("tr-TR")} ₺</div></div>
        </div>
        <div class="progress-track" style="margin-top:10px;"><div class="progress-fill" style="width:${pct}%"></div></div>
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">+ Fatura veya Abonelik Ekle</div>
        <div class="grid-2" style="gap:8px;">
          <input id="billNameInput" placeholder="Ad (örn. Elektrik, Netflix, Aidat)" />
          <select id="billKindSelect">
            <option value="Fatura">💡 Fatura</option>
            <option value="Abonelik">🔄 Abonelik</option>
            <option value="Kira / Aidat">🏠 Kira / Aidat</option>
          </select>
        </div>
        <div class="grid-2" style="gap:8px;">
          <input id="billAmountInput" type="number" step="1" placeholder="Aylık tutar (₺)" />
          <input id="billDueDayInput" type="number" min="1" max="31" placeholder="Ödeme günü (1-31)" />
        </div>
        <button class="btn btn-green" onclick="addBill()">Kaydet</button>
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:6px;">Sabit Ödemeler (${bills.length})</div>
        ${bills.length ? bills.map(b => {
          const isPaid = (b.paidMonths || []).includes(mk);
          return `
            <div class="list-item" data-kayit="fatura-${b.id}">
              <div style="display:flex;align-items:center;gap:10px;flex:1;min-width:0;" onclick="toggleBillPaid(${b.id})">
                <button class="check-btn ${isPaid ? 'done' : ''}">✓</button>
                <div style="min-width:0;">
                  <div class="${isPaid ? 'strike' : ''}" style="font-weight:600;font-size:14px;">${escapeHtml(b.name)}</div>
                  <div class="muted">${escapeHtml(b.kind)} • Her ayın ${b.dueDay}. günü</div>
                </div>
              </div>
              <span class="badge ${isPaid ? 'green' : 'amber'}">${b.amount ? b.amount.toLocaleString("tr-TR") + " ₺" : "-"}</span>
              <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editBill(${b.id})">✏️</button>
              <button class="btn btn-xs btn-ghost" onclick="deleteBill(${b.id})">✕</button>
            </div>`;
        }).join("") : `<div class="muted">Henüz fatura veya abonelik eklenmedi.</div>`}
      </div>`;
  } else if (currentEvTab === "harcama") {
    const allExp = activeExpenses();
    const monthExp = allExp
      .filter(e => (e.date || "").startsWith(selectedExpenseMonth))
      .sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.id - a.id);
    const totalAmt = monthExp.reduce((s, e) => s + (Number(e.amount) || 0), 0);

    const catTotals = {};
    monthExp.forEach(e => {
      catTotals[e.category || "Diğer"] = (catTotals[e.category || "Diğer"] || 0) + (Number(e.amount) || 0);
    });
    const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);

    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div>
            <div style="font-weight:700;">📥 Banka Hareketi Yükle</div>
            <div class="muted">Mobil bankadan CSV indir veya harcama ekran görüntüsü seç — çift kayıtlar otomatik elenir.</div>
          </div>
        </div>
        <div class="grid-2" style="gap:8px;margin-top:8px;">
          <label class="btn btn-sm btn-cyan" style="text-align:center;cursor:pointer;margin:0;">
            📄 CSV / Ekstre
            <input type="file" accept=".csv,.txt,text/csv,text/plain" style="display:none;" onchange="handleBankCsvImport(event)" />
          </label>
          <label class="btn btn-sm btn-purple" style="text-align:center;cursor:pointer;margin:0;">
            ${expenseImportBusy ? "⏳ AI Okuyor..." : "📸 Ekran Görüntüsü"}
            <input type="file" accept="image/*" style="display:none;" onchange="handleBankScreenshotImport(event)" ${expenseImportBusy ? "disabled" : ""} />
          </label>
          <label class="btn btn-sm btn-green" style="grid-column:1 / -1;text-align:center;cursor:pointer;margin:0;">
            ${expenseImportBusy ? "⏳ Fiş Okunuyor..." : "🧾 Market Fişi Tara (Harcama + Liste Temizle)"}
            <input type="file" accept="image/*" capture="environment" style="display:none;" onchange="handleReceiptPhotoImport(event)" ${expenseImportBusy ? "disabled" : ""} />
          </label>
        </div>
      </div>

      <div class="card">
        <div class="row" style="margin-bottom:10px;">
          <div style="font-weight:700;">💳 ${escapeHtml(selectedExpenseMonth)} Özeti</div>
          <div style="display:flex;gap:6px;align-items:center;">
            <input type="month" value="${escapeHtml(selectedExpenseMonth)}" style="width:auto;margin:0;padding:5px 8px;font-size:12px;" onchange="setExpenseMonth(this.value)" />
            <button class="btn btn-xs btn-ghost" style="display:inline-flex;align-items:center;justify-content:center;padding:5px 7px;border-color:rgba(37,211,102,0.4);background:rgba(37,211,102,0.14);" title="WhatsApp'ta Paylaş" onclick="shareExpenseSummaryWhatsApp()">${WA_ICON_SVG}</button>
          </div>
        </div>
        ${(() => {
          const [yy, mm] = selectedExpenseMonth.split("-").map(Number);
          const prevDate = new Date(yy, (mm || 1) - 2, 1);
          const prevMonthKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
          const prevTotal = activeExpenses().filter(e => (e.date || "").startsWith(prevMonthKey)).reduce((s, e) => s + (Number(e.amount) || 0), 0);
          let momHtml = "";
          if (prevTotal > 0 && totalAmt > 0) {
            const diffPct = Math.round(((totalAmt - prevTotal) / prevTotal) * 100);
            const cls = diffPct <= 0 ? "green" : "rose";
            const arrow = diffPct <= 0 ? "📉" : "📈";
            momHtml = `<span class="badge ${cls}" style="font-size:11px;margin-left:6px;">${arrow} Geçen aya göre ${diffPct > 0 ? "+" : ""}%${diffPct}</span>`;
          }
          return `<div style="display:flex;align-items:baseline;flex-wrap:wrap;gap:4px;margin-bottom:10px;">
            <span style="font-size:24px;font-weight:800;">${Math.round(totalAmt).toLocaleString("tr-TR")} ₺</span>
            <span class="muted" style="font-size:12px;">(${monthExp.length} işlem)</span>
            ${momHtml}
          </div>`;
        })()}
        ${sortedCats.length ? sortedCats.map(([cat, amt]) => {
          const meta = catMeta(cat);
          const budgets = state.shared.budgets || {};
          const limit = Number(budgets[cat]) || 0;
          const sharePct = totalAmt > 0 ? Math.max(4, Math.round((amt / totalAmt) * 100)) : 0;
          const budgetPct = limit > 0 ? Math.round((amt / limit) * 100) : 0;
          const barPct = limit > 0 ? Math.min(100, Math.max(4, budgetPct)) : sharePct;
          const barColor = limit > 0 ? (budgetPct >= 100 ? "#f43f5e" : (budgetPct >= 80 ? "#f59e0b" : "#10b981")) : meta.color;
          const rightText = limit > 0
            ? `${Math.round(amt).toLocaleString("tr-TR")} / ${limit.toLocaleString("tr-TR")} ₺ <span style="color:${budgetPct >= 100 ? "#fda4af" : (budgetPct >= 80 ? "#fcd34d" : "#6ee7b7")};">(%${budgetPct}${budgetPct >= 100 ? " ⚠️" : ""})</span>`
            : `${Math.round(amt).toLocaleString("tr-TR")} ₺ <span class="muted">(%${sharePct})</span>`;
          return `
            <div style="margin-bottom:9px;cursor:pointer;" title="Aylık bütçe limiti belirlemek için dokun" onclick="editCategoryBudget('${encodeURIComponent(cat)}')">
              <div class="row" style="font-size:12px;margin-bottom:3px;">
                <span>${meta.icon} ${escapeHtml(cat)} <span class="muted" style="font-size:10px;">${limit > 0 ? "🎯" : "+ limit"}</span></span>
                <span style="font-weight:700;">${rightText}</span>
              </div>
              <div class="progress-track" style="height:6px;margin:0;">
                <div class="progress-fill" style="width:${barPct}%;background:${barColor};"></div>
              </div>
            </div>`;
        }).join("") : `<div class="muted">Bu ay için içe aktarılmış harcama yok.</div>`}
      </div>

      ${renderSixMonthCashflowCard()}

      ${monthExp.length ? `
      <div class="card">
        <div style="font-weight:700;margin-bottom:6px;">İşlemler (${monthExp.length})</div>
        ${monthExp.slice(0, 60).map(e => {
          const meta = catMeta(e.category);
          return `
            <div class="list-item">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${meta.icon} ${escapeHtml(e.merchant)}</div>
                <div class="muted" style="font-size:11px;">${formatShortDate(e.date)} • ${escapeHtml(e.category)}${e.owner ? ` • ${escapeHtml(e.owner)}` : ""}</div>
              </div>
              <span class="badge amber">${Number(e.amount).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺</span>
              <button class="btn btn-xs btn-ghost" onclick="deleteExpenseItem(${e.id})">✕</button>
            </div>`;
        }).join("")}
      </div>` : ""}`;
  } else if (currentEvTab === "arac") {
    const items = activeVehicleItems().sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""));
    box.innerHTML = `
      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">🚗 Araç Takibi & Geri Sayım Ekle</div>
        <select id="vehTypeSelect">
          <option value="TÜVTÜRK Muayene">🔧 TÜVTÜRK Muayene</option>
          <option value="Trafik Sigortası">🛡️ Trafik Sigortası</option>
          <option value="Kasko">🚘 Kasko</option>
          <option value="Periyodik Bakım">🛢️ Periyodik Bakım</option>
          <option value="MTV Ödemesi">📄 MTV Ödemesi</option>
          <option value="Lastik Değişimi">🛞 Lastik Değişimi</option>
        </select>
        <div class="grid-2" style="gap:8px;">
          <div><div class="muted">Son Tarih</div><input id="vehDateInput" type="date" value="${todayISO()}" /></div>
          <div><div class="muted">Not / Plaka / Firma</div><input id="vehNoteInput" placeholder="Örn. 06 ABC 123, Allianz" /></div>
        </div>
        <button class="btn btn-amber" onclick="addVehicleItem()">Geri Sayım Ekle</button>
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:10px;">⏳ Yaklaşan Araç Tarihleri (${items.length})</div>
        ${items.length ? items.map(v => {
          const d = daysUntil(v.dueDate);
          const cls = d != null && d <= 10 ? "urgent" : d != null && d <= 30 ? "soon" : "";
          const dayLabel = d == null ? "-" : d < 0 ? `${Math.abs(d)}g geçti` : d === 0 ? "BUGÜN" : `${d} gün`;
          return `
            <div class="countdown-card ${cls}" data-kayit="arac-${v.id}">
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:14px;">${escapeHtml(v.type)}</div>
                <div class="muted">${formatShortDate(v.dueDate)}${v.note ? ` • ${escapeHtml(v.note)}` : ""}</div>
              </div>
              <div class="countdown-days">${dayLabel}</div>
              <button class="btn btn-xs btn-ghost" onclick="deleteVehicleItem(${v.id})">✕</button>
            </div>`;
        }).join("") : `<div class="muted">Henüz araç muayene, sigorta veya kasko kaydı eklenmedi.</div>`}
      </div>`;
  } else if (currentEvTab === "radar") {
    box.innerHTML = renderPriceRadarTab();
  } else if (currentEvTab === "akilli") {
    box.innerHTML = renderSmartHomeTab();
  }
}


// ================= MARKET RECEIPT SCANNER (EXPENSE + SHOPPING AUTO-CHECK) =================
let onAfterReceiptHook = () => {};
let evHomeHook = () => {};
export function registerEvHooks({ onReceiptSynced, onSmartHomeUpdate } = {}) {
  if (onReceiptSynced) onAfterReceiptHook = onReceiptSynced;
  if (onSmartHomeUpdate) evHomeHook = onSmartHomeUpdate;
}

function normTrMatch(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s")
    .replace(/ı/g, "i").replace(/İ/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function handleReceiptPhotoImport(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  if (!(state.config.geminiKey || "").trim()) {
    showToast("Fiş okumak için Ayarlar'dan Gemini API anahtarı eklemelisin.", { type: "error" });
    if (event.target) event.target.value = "";
    return;
  }
  expenseImportBusy = true;
  renderEv();
  showToast("🧾 Market fişi AI ile okunuyor...", { duration: 4000 });
  try {
    const base64 = await fileToBase64Resized(file);
    const prompt = `Bu bir Türkiye market/mağaza fişi fotoğrafı.
Fişten şu bilgileri çıkar ve SADECE geçerli bir JSON nesnesi döndür (başka metin ekleme):
{"merchant":"Market adı (örn. Migros, A101, BİM, CarrefourSA)","date":"YYYY-MM-DD (yoksa ${todayISO()})","total":485.50,"category":"Market","items":["Süt","Yumurta","Domates"]}
Kurallar:
- total sadece genel toplam tutarı (pozitif sayı, TL) olsun.
- category şu seçeneklerden en uygunu olsun: Market, Yeme-İçme, Fatura & Abonelik, Ulaşım & Yakıt, Alışveriş, Sağlık & Spor, Eğlence, Diğer.
- items dizisine fişteki ürün adlarını kısa Türkçe adlarıyla yaz (maksimum 25 ürün).`;
    const raw = await callGemini([
      { text: prompt },
      { inlineData: { mimeType: "image/jpeg", data: base64 } }
    ], true);
    const parsed = extractJsonObject(raw);
    if (!parsed || !(Number(parsed.total) > 0)) {
      throw new Error("Fiş toplamı okunamadı");
    }
    const merchant = String(parsed.merchant || "Market Fişi").trim();
    const date = parseTrDate(parsed.date) || todayISO();
    const total = Number(parsed.total);
    const category = EXPENSE_CATS.some(c => c.id === parsed.category) ? parsed.category : "Market";

    // 1. Add to expenses (with dedup)
    if (!Array.isArray(state.shared.expenses)) state.shared.expenses = [];
    const now = Date.now();
    state.shared.expenses.unshift({
      id: now,
      updatedAt: now,
      date,
      merchant: merchant.slice(0, 80),
      amount: Math.round(total * 100) / 100,
      category,
      owner: profileDisplayName(),
      source: "Fiş AI"
    });
    selectedExpenseMonth = date.slice(0, 7);

    // 2. Auto-check matching items in today's shopping list
    const receiptItems = Array.isArray(parsed.items) ? parsed.items.map(normTrMatch).filter(Boolean) : [];
    let checkedCount = 0;
    const today = todayISO();
    const listArr = (state.shared.alisveris && state.shared.alisveris[today]) || [];
    if (receiptItems.length && listArr.length) {
      listArr.forEach(item => {
        if (item.deleted || item.done) return;
        const normItem = normTrMatch(item.text);
        if (!normItem || normItem.length < 2) return;
        const tokens = normItem.split(" ").filter(t => t.length >= 3);
        const hit = receiptItems.some(ri =>
          ri.includes(normItem) || normItem.includes(ri) || (tokens.length > 0 && tokens.every(t => ri.includes(t)))
        );
        if (hit) {
          item.done = true;
          item.updatedAt = now;
          checkedCount++;
        }
      });
    }

    saveLocal();
    pushSharedToCloud();
    expenseImportBusy = false;
    renderEv();
    onAfterReceiptHook();
    const extraMsg = checkedCount > 0 ? ` • Listeden ${checkedCount} ürün ✓ işaretlendi!` : "";
    showToast(`🧾 ${merchant} (${Math.round(total).toLocaleString("tr-TR")} ₺) kaydedildi${extraMsg}`, { type: "success", duration: 4800 });
  } catch (e) {
    expenseImportBusy = false;
    renderEv();
    showToast("Fiş okunamadı: " + (e.message || "Daha net bir fotoğraf deneyin."), { type: "error", duration: 4000 });
  }
  if (event.target) event.target.value = "";
}


export function editCategoryBudget(encodedCat) {
  const cat = decodeURIComponent(encodedCat);
  if (!state.shared.budgets || typeof state.shared.budgets !== "object") state.shared.budgets = {};
  const cur = Number(state.shared.budgets[cat]) || 0;
  const val = prompt(`"${cat}" kategorisi için aylık bütçe tavanı (₺, kaldırmak için 0):`, cur ? String(cur) : "");
  if (val === null) return;
  const num = Math.max(0, Math.round(parseFloat(String(val).replace(",", ".")) || 0));
  if (num > 0) state.shared.budgets[cat] = num;
  else delete state.shared.budgets[cat];
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(num > 0 ? `🎯 ${cat} aylık bütçesi ${num.toLocaleString("tr-TR")} ₺ oldu` : `${cat} bütçe limiti kaldırıldı`, { type: "success" });
}


// ================= RESİMLİ ÜRÜN FİYAT RADARI (v4.8) =================
let priceWatchCache = { updatedAt: null, items: {} };
let radarCandidates = [];
let radarBusy = false;
let radarLastQuery = "";
let radarLastTarget = "";
let radarShowManual = false;

function activePriceWatch() {
  return (state.shared.priceWatch || []).filter(p => p && !p.deleted);
}

function getLivePriceInfo(item) {
  const map = priceWatchCache?.items || {};
  return map[String(item.id)] || map[(item.name || "").toLowerCase()] || null;
}

export async function loadPriceWatchData(force = false) {
  try {
    const res = await fetch(`./data/price-watch.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (data && typeof data === "object") {
      priceWatchCache = {
        updatedAt: data.updatedAt || null,
        items: data.items && typeof data.items === "object" ? data.items : {}
      };
      if (currentEvTab === "radar") renderEv();
      if (force) showToast("🏷️ Fiyat radarı güncellendi!", { type: "success" });
    }
  } catch {
    if (force) showToast("Fiyat geçmişi henüz oluşturulmamış.", { type: "info" });
  }
}

export function getPriceWatchAlerts() {
  const alerts = [];
  activePriceWatch().forEach(item => {
    const live = getLivePriceInfo(item);
    if (!live || !live.currentPrice) return;
    const target = Number(item.targetPrice) || 0;
    const cur = Number(live.currentPrice);
    if (target > 0 && cur <= target) {
      alerts.push({
        kind: "ev",
        git: ["ev", "radar", `radar-${item.id}`],
        icon: "🏷️",
        title: `${item.name} — ${cur.toLocaleString("tr-TR")} ₺`,
        badge: "🎯 Hedef Altı!",
        urgent: true
      });
    } else if (live.isAllTimeLow && Array.isArray(live.points) && live.points.length >= 2) {
      alerts.push({
        kind: "ev",
        git: ["ev", "radar", `radar-${item.id}`],
        icon: "📉",
        title: `${item.name} — ${cur.toLocaleString("tr-TR")} ₺`,
        badge: "🏆 Tarihi Dip",
        urgent: false
      });
    }
  });
  return alerts;
}

async function fetchProductThumbnail(query) {
  if (!query) return "";
  try {
    // 1) Wikimedia Commons search for product photo
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(query)}&gsrlimit=3&prop=imageinfo&iiprop=url|mime&iiurlwidth=360&format=json&origin=*`;
    const r = await fetch(url);
    if (r.ok) {
      const d = await r.json();
      const pages = Object.values(d?.query?.pages || {});
      for (const p of pages) {
        const info = p?.imageinfo?.[0];
        if (info && /^image\/(jpeg|png|webp)/i.test(info.mime || "") && (info.thumburl || info.url)) {
          return info.thumburl || info.url;
        }
      }
    }
  } catch {}
  try {
    // 2) Wikipedia page summary thumbnail fallback
    const sUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=1&format=json&origin=*`;
    const sr = await fetch(sUrl);
    if (sr.ok) {
      const sd = await sr.json();
      const title = sd?.query?.search?.[0]?.title;
      if (title) {
        const sumRes = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
        if (sumRes.ok) {
          const sum = await sumRes.json();
          if (sum?.thumbnail?.source) return sum.thumbnail.source;
        }
      }
    }
  } catch {}
  return "";
}

export async function searchProductCandidates() {
  const qEl = document.getElementById("radarQueryInput");
  const tEl = document.getElementById("radarTargetInput");
  const query = (qEl ? qEl.value : "").trim();
  const targetRaw = (tEl ? tEl.value : "").trim();
  if (!query) {
    showToast("Önce takip etmek istediğin ürünü detaylıca yaz (örn: Sony WH-1000XM5 siyah).", { type: "error" });
    return;
  }
  radarLastQuery = query;
  radarLastTarget = targetRaw;

  if (!(state.config.geminiKey || "").trim()) {
    radarShowManual = true;
    renderEv();
    showToast("Resimli akıllı ürün eşleştirme için Ayarlar'dan Gemini API anahtarı ekle veya aşağıdan direkt ekle.", { type: "info", duration: 4500 });
    return;
  }

  radarBusy = true;
  radarCandidates = [];
  renderEv();

  try {
    const prompt = `Kullanıcı Türkiye'de fiyatını takip etmek istediği bir ürünü şöyle tarif etti:
"${query}"

Görevin: Kullanıcının tarifine en iyi uyan 3 veya 4 farklı gerçek ürün modelini / varyantını (örneğin farklı kapasite, nesil, renk veya yakın rakip/seri modeli) ayırt edilebilir şekilde listele ki kullanıcı hangisini takip etmek istediğini seçebilsin.
SADECE geçerli bir JSON nesnesi döndür (başka metin ekleme):
{
  "candidates": [
    {
      "name": "Tam marka ve model adı (örn: Dyson V15 Detect Absolute)",
      "brand": "Marka",
      "specs": "Kısa ayırt edici teknik özellikler (örn: 240 AW • Lazer başlık • 60 dk)",
      "estPriceTL": 28500,
      "wikiQuery": "İngilizce görsel arama terimi (örn: Dyson V15 vacuum cleaner)",
      "akakceQuery": "Akakçe arama terimi (örn: Dyson V15 Detect Absolute)",
      "categoryIcon": "🎧"
    }
  ]
}
Kurallar:
- estPriceTL: Türkiye tahmini güncel piyasa fiyatı (sadece tam sayı, TL).
- wikiQuery: Wikimedia/Wikipedia'da ürünün fotoğrafını bulabilecek temiz İngilizce ürün adı.
- En fazla 4 aday döndür.`;

    const raw = await callGemini([{ text: prompt }], true);
    const parsed = extractJsonObject(raw);
    const list = Array.isArray(parsed?.candidates) ? parsed.candidates.slice(0, 4) : [];
    if (!list.length) throw new Error("Uygun ürün modeli bulunamadı");

    const enriched = await Promise.all(list.map(async (c) => {
      const img = await fetchProductThumbnail(c.wikiQuery || c.name);
      return {
        name: String(c.name || query).trim(),
        brand: String(c.brand || "").trim(),
        specs: String(c.specs || "").trim(),
        estPriceTL: Number(c.estPriceTL) || 0,
        akakceQuery: String(c.akakceQuery || c.name || query).trim(),
        categoryIcon: String(c.categoryIcon || "🏷️"),
        image: img
      };
    }));

    radarCandidates = enriched;
    radarBusy = false;
    renderEv();
  } catch (e) {
    radarBusy = false;
    renderEv();
    showToast("Ürün adayları bulunamadı: " + (e.message || "Tekrar dene"), { type: "error" });
  }
}

export function clearRadarCandidates() {
  radarCandidates = [];
  renderEv();
}

export function toggleManualRadarForm() {
  radarShowManual = !radarShowManual;
  renderEv();
}

export function selectProductCandidate(idx) {
  const c = radarCandidates[idx];
  if (!c) return;
  const targetNum = Math.max(0, Math.round(parseFloat(String(radarLastTarget || "").replace(",", ".")) || 0));
  if (!Array.isArray(state.shared.priceWatch)) state.shared.priceWatch = [];
  const now = Date.now();
  const akakceUrl = `https://www.akakce.com/arama/?q=${encodeURIComponent(c.akakceQuery || c.name)}`;
  state.shared.priceWatch.unshift({
    id: now,
    updatedAt: now,
    name: c.name,
    specs: c.specs,
    targetPrice: targetNum,
    estPrice: c.estPriceTL || 0,
    image: c.image || "",
    categoryIcon: c.categoryIcon || "🏷️",
    akakceQuery: c.akakceQuery || c.name,
    url: "",
    searchUrl: akakceUrl,
    addedBy: profileDisplayName()
  });
  radarCandidates = [];
  radarLastQuery = "";
  radarLastTarget = "";
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(`🎯 "${c.name}" fiyat radarına eklendi!`, { type: "success", duration: 3500 });
  sendNtfy({
    title: "🏷️ Yeni Ürün Takibe Alındı",
    message: `${c.name}${targetNum > 0 ? ` • Hedef: ${targetNum.toLocaleString("tr-TR")} ₺` : ""}`,
    priority: 3,
    tags: ["label"],
    click: akakceUrl
  });
}

export function addManualPriceWatch() {
  const name = (document.getElementById("radarManualName")?.value || radarLastQuery || "").trim();
  const url = (document.getElementById("radarManualUrl")?.value || "").trim();
  const targetVal = document.getElementById("radarManualTarget")?.value || radarLastTarget || "";
  const targetNum = Math.max(0, Math.round(parseFloat(String(targetVal).replace(",", ".")) || 0));
  if (!name) {
    showToast("Ürün adını yaz.", { type: "error" });
    return;
  }
  if (!Array.isArray(state.shared.priceWatch)) state.shared.priceWatch = [];
  const now = Date.now();
  state.shared.priceWatch.unshift({
    id: now,
    updatedAt: now,
    name,
    specs: url ? "Direkt link takibi" : "Akakçe otomatik arama",
    targetPrice: targetNum,
    estPrice: 0,
    image: "",
    categoryIcon: "🏷️",
    akakceQuery: name,
    url: url.startsWith("http") ? url : "",
    searchUrl: url.startsWith("http") ? url : `https://www.akakce.com/arama/?q=${encodeURIComponent(name)}`,
    addedBy: profileDisplayName()
  });
  radarShowManual = false;
  radarLastQuery = "";
  radarLastTarget = "";
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(`🎯 "${name}" radara eklendi!`, { type: "success" });
}

export function editPriceWatchTarget(id) {
  const item = (state.shared.priceWatch || []).find(p => p.id === id);
  if (!item) return;
  const val = prompt(`"${item.name}" için hedef bildirim fiyatı (₺, kaldırmak için 0):`, item.targetPrice ? String(item.targetPrice) : "");
  if (val === null) return;
  item.targetPrice = Math.max(0, Math.round(parseFloat(String(val).replace(",", ".")) || 0));
  item.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(item.targetPrice > 0 ? `🎯 Hedef fiyat ${item.targetPrice.toLocaleString("tr-TR")} ₺ olarak güncellendi` : "Hedef fiyat kaldırıldı", { type: "success" });
}

export function deletePriceWatch(id) {
  const item = (state.shared.priceWatch || []).find(p => p.id === id);
  if (!item) return;
  item.deleted = true;
  item.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(`"${item.name}" takipten çıkarıldı`, {
    undo: () => {
      item.deleted = false;
      item.updatedAt = Date.now();
      saveLocal();
      pushSharedToCloud();
      renderEv();
    }
  });
}

function renderPriceSparkline(points) {
  if (!Array.isArray(points) || points.length < 2) return "";
  const vals = points.map(p => Number(p.p)).filter(n => Number.isFinite(n) && n > 0);
  if (vals.length < 2) return "";
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const w = 120, h = 28, pad = 3;
  const coords = vals.map((v, i) => {
    const x = pad + (i / (vals.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / span) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  const stroke = vals[vals.length - 1] <= vals[0] ? "#34d399" : "#f59e0b";
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block;flex-shrink:0;">
    <polyline fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${coords}" />
  </svg>`;
}

function renderPriceRadarTab() {
  const tracked = activePriceWatch();
  const updatedStr = priceWatchCache?.updatedAt
    ? new Date(priceWatchCache.updatedAt).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "Henüz otomatik tarama yapılmadı";

  const candidatesHtml = radarBusy
    ? `<div class="card" style="text-align:center;padding:18px;">
         <div style="font-weight:700;margin-bottom:4px;">🔍 Ürün varyantları ve görseller aranıyor...</div>
         <div class="muted" style="font-size:12px;">Senin için en net modelleri resimli olarak hazırlıyorum.</div>
       </div>`
    : radarCandidates.length
      ? `<div class="card" style="border:1px solid rgba(56,189,248,0.45);background:linear-gradient(135deg,rgba(14,165,233,0.12),rgba(139,92,246,0.08));">
           <div class="row" style="margin-bottom:10px;">
             <div style="font-weight:800;font-size:14px;">🖼️ Hangisini takip etmek istiyorsun?</div>
             <button class="btn btn-xs btn-ghost" onclick="clearRadarCandidates()">✕</button>
           </div>
           <div style="display:flex;flex-direction:column;gap:10px;">
             ${radarCandidates.map((c, idx) => {
               const akUrl = `https://www.akakce.com/arama/?q=${encodeURIComponent(c.akakceQuery || c.name)}`;
               const imgBox = c.image
                 ? `<img src="${escapeHtml(c.image)}" alt="${escapeHtml(c.name)}" style="width:68px;height:68px;border-radius:12px;object-fit:cover;background:#fff;flex-shrink:0;border:1px solid rgba(255,255,255,0.15);" onerror="this.style.display='none'" />`
                 : `<div style="width:68px;height:68px;border-radius:12px;background:rgba(255,255,255,0.08);display:flex;align-items:center;justify-content:center;font-size:28px;flex-shrink:0;">${escapeHtml(c.categoryIcon || "🏷️")}</div>`;
               return `
                 <div style="display:flex;gap:10px;align-items:center;padding:10px;border-radius:14px;background:rgba(15,23,42,0.55);border:1px solid rgba(255,255,255,0.08);">
                   ${imgBox}
                   <div style="flex:1;min-width:0;">
                     <div style="font-weight:700;font-size:13.5px;line-height:1.25;">${escapeHtml(c.name)}</div>
                     ${c.specs ? `<div class="muted" style="font-size:11.5px;margin-top:2px;line-height:1.3;">${escapeHtml(c.specs)}</div>` : ""}
                     <div class="row" style="margin-top:6px;gap:6px;flex-wrap:wrap;">
                       ${c.estPriceTL ? `<span class="badge cyan" style="font-size:11px;">~${Number(c.estPriceTL).toLocaleString("tr-TR")} ₺</span>` : ""}
                       <a href="${akUrl}" target="_blank" rel="noopener" class="btn btn-xs btn-ghost" style="text-decoration:none;">🔗 Akakçe</a>
                       <button class="btn btn-xs btn-green" style="margin-left:auto;" onclick="selectProductCandidate(${idx})">🎯 Bunu Takip Et</button>
                     </div>
                   </div>
                 </div>`;
             }).join("")}
           </div>
         </div>`
      : "";

  const manualHtml = radarShowManual
    ? `<div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);display:flex;flex-direction:column;gap:8px;">
         <input id="radarManualName" value="${escapeHtml(radarLastQuery)}" placeholder="Tam ürün adı (örn: Apple AirPods Pro 2 USB-C)" />
         <input id="radarManualUrl" placeholder="Opsiyonel direkt Akakçe / mağaza linki (https://...)" />
         <input id="radarManualTarget" type="number" value="${escapeHtml(radarLastTarget)}" placeholder="Hedef fiyat (₺, opsiyonel)" />
         <button class="btn btn-sm btn-green" onclick="addManualPriceWatch()">+ Takibe Ekle</button>
       </div>`
    : "";

  const trackedHtml = tracked.length
    ? tracked.map(item => {
        const live = getLivePriceInfo(item);
        const curPrice = live?.currentPrice || 0;
        const lowPrice = live?.lowestPrice || 0;
        const target = Number(item.targetPrice) || 0;
        const hitTarget = curPrice > 0 && target > 0 && curPrice <= target;
        const isDip = Boolean(live?.isAllTimeLow && live?.points?.length >= 2);
        const imgUrl = live?.image || item.image || "";
        const linkUrl = live?.url || item.url || item.searchUrl || `https://www.akakce.com/arama/?q=${encodeURIComponent(item.akakceQuery || item.name)}`;
        const thumb = imgUrl
          ? `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(item.name)}" style="width:54px;height:54px;border-radius:12px;object-fit:cover;background:#fff;flex-shrink:0;border:1px solid rgba(255,255,255,0.12);" onerror="this.style.display='none'" />`
          : `<div style="width:54px;height:54px;border-radius:12px;background:rgba(255,255,255,0.07);display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;">${escapeHtml(item.categoryIcon || "🏷️")}</div>`;

        return `
          <div data-kayit="radar-${item.id}" style="display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:14px;background:rgba(255,255,255,0.03);border:1px solid ${hitTarget ? "rgba(16,185,129,0.55)" : "rgba(255,255,255,0.08)"};margin-bottom:10px;">
            <div style="display:flex;gap:10px;align-items:center;">
              ${thumb}
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:14px;line-height:1.25;">${escapeHtml(item.name)}</div>
                ${item.specs ? `<div class="muted" style="font-size:11.5px;margin-top:2px;">${escapeHtml(item.specs)}</div>` : ""}
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:5px;align-items:center;">
                  ${curPrice > 0
                    ? `<span class="badge ${hitTarget ? "green" : "cyan"}">${curPrice.toLocaleString("tr-TR")} ₺</span>`
                    : (item.estPrice ? `<span class="badge">~${Number(item.estPrice).toLocaleString("tr-TR")} ₺ (tarama bekleniyor)</span>` : `<span class="badge">Tarama bekleniyor</span>`)}
                  ${target > 0 ? `<span class="badge amber">🎯 Hedef: ${target.toLocaleString("tr-TR")} ₺</span>` : ""}
                  ${hitTarget ? `<span class="badge green">🔥 Hedef Altı!</span>` : ""}
                  ${isDip ? `<span class="badge purple">🏆 Tarihi Dip</span>` : ""}
                  ${lowPrice > 0 && lowPrice < curPrice ? `<span class="muted" style="font-size:11px;">Dip: ${lowPrice.toLocaleString("tr-TR")} ₺</span>` : ""}
                </div>
              </div>
              ${renderPriceSparkline(live?.points)}
            </div>
            <div class="row" style="gap:6px;">
              <a href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener" class="btn btn-xs btn-cyan" style="text-decoration:none;">🔗 Akakçe'de Gör</a>
              <button class="btn btn-xs btn-ghost" onclick="editPriceWatchTarget(${item.id})">✏️ Hedef</button>
              <button class="btn btn-xs btn-ghost" style="margin-left:auto;" onclick="deletePriceWatch(${item.id})">🗑️</button>
            </div>
          </div>`;
      }).join("")
    : `<div class="muted" style="text-align:center;padding:10px 0;">Henüz takip edilen ürün yok. Yukarıya istediğin ürünü detaylıca yaz, resimli seçeneklerden seçip radara al!</div>`;

  return `
    <div class="card">
      <div class="row" style="margin-bottom:6px;">
        <div style="font-weight:800;font-size:15px;">🏷️ Resimli Ürün Fiyat Radarı</div>
        <button class="btn btn-xs btn-ghost" onclick="loadPriceWatchData(true)">🔄 Yenile</button>
      </div>
      <div class="muted" style="font-size:12px;margin-bottom:10px;line-height:1.4;">
        İstediğin ürünü olabildiğince detaylı yaz; sana resimli modelleri sorayım, seçtiğini takibe alayım. Hedefe veya dibe düşünce iPhone'una <b>ntfy</b> bildirimi düşsün.
      </div>
      <textarea id="radarQueryInput" rows="2" placeholder="Örn: Dyson V15 Detect Absolute kablosuz dikey süpürge veya Sony WH-1000XM5 siyah kulaklık...">${escapeHtml(radarLastQuery)}</textarea>
      <div class="row" style="gap:8px;margin-top:8px;">
        <input id="radarTargetInput" type="number" value="${escapeHtml(radarLastTarget)}" placeholder="Hedef fiyat (₺, opsiyonel)" style="flex:1;margin:0;" />
        <button class="btn btn-purple" style="white-space:nowrap;" onclick="searchProductCandidates()">🔍 Resimli Bul</button>
      </div>
      <div style="margin-top:8px;display:flex;justify-content:flex-end;">
        <button class="btn btn-xs btn-ghost" onclick="toggleManualRadarForm()">${radarShowManual ? "▲ Manuel Formu Kapat" : "+ Direkt Link / Manuel Ekle"}</button>
      </div>
      ${manualHtml}
    </div>

    ${candidatesHtml}

    <div class="card">
      <div class="row" style="margin-bottom:10px;">
        <div style="font-weight:700;">🎯 Takip Edilen Ürünler (${tracked.length})</div>
        <span class="muted" style="font-size:11px;">${escapeHtml(updatedStr)}</span>
      </div>
      ${trackedHtml}
      <div class="muted" style="font-size:11px;margin-top:8px;line-height:1.4;opacity:0.85;">
        ⚡ Otomatik tarama: GitHub Actions günde 1 kez (10:30 TR) en düşük Türkiye fiyatını kontrol eder, hedefe veya yeni dibe düşerse uygulama kapalıyken bile iPhone'una <b>ntfy</b> bildirimi gönderir.
      </div>
    </div>`;
}


// ================= 🏡 AKILLI EV ÖZETİ & BAKIM RADARI (v5.0) =================
const SMART_HOME_DEVICES = [
  { key: "neakasa", icon: "🐱", name: "Neakasa Kedi Kumu", careLabel: "Derin temizlik / torba", defaultDays: 14, secrets: "NEAKASA_EMAIL, NEAKASA_PASSWORD" },
  { key: "petkit", icon: "💧", name: "Petkit Su Pınarı", careLabel: "Su filtresi değişimi", defaultDays: 30, secrets: "PETKIT_EMAIL, PETKIT_PASSWORD" },
  { key: "roborock", icon: "🤖", name: "Roborock Süpürge", careLabel: "Filtre / toz haznesi", defaultDays: 45, secrets: "ROBOROCK_EMAIL, ROBOROCK_USER_DATA_JSON" },
  { key: "xiaomi", icon: "🌬️", name: "Xiaomi Hava Temizleyici", careLabel: "HEPA filtre ömrü", defaultDays: 180, secrets: "XIAOMI_EMAIL, XIAOMI_PASSWORD" },
  { key: "petzero", icon: "🍽️", name: "PetZero Mama Aleti", careLabel: "Mama haznesi / nem alıcı", defaultDays: 14, secrets: "TUYA_ACCESS_ID, TUYA_ACCESS_SECRET, TUYA_DEVICE_ID" }
];

let smartHomeCache = { updatedAt: null, devices: {}, catHistory: [], catAnomalies: [], historyStats: null };
let smartHomeHistoryCache = { updatedAt: null, daily: {}, snapshots: [] };
let smartHomeTrendMetric = "drinks"; // "drinks" | "weight" | "pm25"
let smartHomeSelectedCat = "LUNA";
const GH_REPO = "arsalperen/arslanlife";
const GH_PAT_KEY = "arslanlife_gh_pat";

let _lastSmartHomeFetchAt = 0;

export async function loadSmartHomeData(force = false) {
  if (!force && Date.now() - _lastSmartHomeFetchAt < 30000 && smartHomeCache.updatedAt) {
    return smartHomeCache;
  }
  _lastSmartHomeFetchAt = Date.now();
  const pat = (() => { try { return (localStorage.getItem(GH_PAT_KEY) || "").trim(); } catch { return ""; } })();
  const apiHeaders = { Accept: "application/vnd.github.raw+json" };
  if (pat) apiHeaders.Authorization = `Bearer ${pat}`;
  const sources = [
    { url: `https://api.github.com/repos/${GH_REPO}/contents/data/smarthome.json?ref=main`, headers: apiHeaders },
    { url: `https://raw.githubusercontent.com/${GH_REPO}/main/data/smarthome.json?t=${Date.now()}` },
    { url: `./data/smarthome.json?t=${Date.now()}` },
  ];
  let loaded = false;
  for (const src of sources) {
    try {
      const res = await fetch(src.url, { cache: "no-store", headers: src.headers || undefined });
      if (!res.ok) continue;
      const data = await res.json();
      if (data && typeof data === "object" && data.devices) {
        smartHomeCache = {
          updatedAt: data.updatedAt || null,
          devices: data.devices && typeof data.devices === "object" ? data.devices : {},
          catHistory: Array.isArray(data.catHistory) ? data.catHistory : [],
          catAnomalies: Array.isArray(data.catAnomalies) ? data.catAnomalies : [],
          historyStats: data.historyStats || null,
        };
        loaded = true;
        break;
      }
    } catch (_) {}
  }
  // Also fetch 7-day daily rollup history (non-blocking)
  for (const hUrl of [
    `https://raw.githubusercontent.com/${GH_REPO}/main/data/smarthome-history.json?t=${Date.now()}`,
    `./data/smarthome-history.json?t=${Date.now()}`,
  ]) {
    try {
      const hr = await fetch(hUrl, { cache: "no-store" });
      if (!hr.ok) continue;
      const hData = await hr.json();
      if (hData && typeof hData === "object" && hData.daily) {
        smartHomeHistoryCache = {
          updatedAt: hData.updatedAt || null,
          daily: hData.daily || {},
          snapshots: Array.isArray(hData.snapshots) ? hData.snapshots : [],
        };
        break;
      }
    } catch (_) {}
  }
  if (loaded) {
    canliTazele();
    renderSmartHomeView();
    if (typeof evHomeHook === "function") evHomeHook();
    if (force) {
      const ts = smartHomeCache.updatedAt
        ? new Date(smartHomeCache.updatedAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })
        : "";
      showToast(ts ? `🏡 Güncel veri yüklendi (son tarama: ${ts})` : "🏡 Akıllı ev verileri güncellendi!", { type: "success" });
    }
  } else if (force) {
    showToast("Akıllı ev verisi henüz oluşturulmamış.", { type: "info" });
  }
  return smartHomeCache;
}

// Verinin yaşı, dakika. GitHub'ın saatlik zamanlaması saatlerce gecikebilir.
export const evVerisi = () => smartHomeCache;
export const smartHomeYasi = () => { const t = Date.parse(smartHomeCache?.updatedAt || ""); return t ? Math.max(0, Math.round((Date.now() - t) / 60000)) : null; };
// Uygulama açıkken veri 40 dakikadan eskiyse tarama kendiliğinden başlatılır; en çok 20 dakikada bir, anahtar varsa.
const TAZELE_KEY = "arslanlife_ev_tazele";
let anahtarBozuk = false;
export const smartHomeAnahtarBozuk = () => anahtarBozuk;
async function canliTazele() {
  const pat = getSmartHomePat(), yas = smartHomeYasi(), once = smartHomeCache?.updatedAt;
  let son = 0;
  try { son = Number(localStorage.getItem(TAZELE_KEY)) || 0; } catch {}
  if (!pat || document.hidden || (yas != null && yas < 40) || Date.now() - son < 20 * 60000) return;
  try { localStorage.setItem(TAZELE_KEY, String(Date.now())); } catch {}
  try {
    const r = await fetch(`https://api.github.com/repos/${GH_REPO}/actions/workflows/smarthome.yml/dispatches`, { method: "POST", headers: { Authorization: `Bearer ${pat}`, Accept: "application/vnd.github+json", "Content-Type": "application/json" }, body: JSON.stringify({ ref: "main" }) });
    anahtarBozuk = r.status === 401 || r.status === 403;
    if (!r.ok) { console.warn("Akıllı ev taraması başlatılamadı:", r.status); renderSmartHomeView(); if (typeof evHomeHook === "function") evHomeHook(); return; }
    [55000, 90000, 150000].forEach(ms => setTimeout(() => { if (smartHomeCache?.updatedAt === once) { _lastSmartHomeFetchAt = 0; loadSmartHomeData(false); } }, ms));
  } catch (e) { console.warn("Akıllı ev taraması:", e); }
}

function getSmartHomePat() {
  // Token yalnızca bu cihazda tutulur; ortak odaya (Firestore) yazılmaz.
  try { return (localStorage.getItem(GH_PAT_KEY) || "").trim(); } catch (_) { return ""; }
}

export function saveSmartHomePat() {
  const inp = document.getElementById("smarthomePatInput");
  const val = (inp?.value || "").trim();
  if (!val) { showToast("Önce GitHub Token (PAT) yapıştır", { type: "info" }); return; }
  try { localStorage.setItem(GH_PAT_KEY, val); } catch (_) {}
  if (inp) inp.value = "";
  showToast("✅ Kontrol Anahtarı bu cihaza kaydedildi (diğer telefona ayrıca girilmeli)", { type: "success" });
  renderSmartHomeView();
}

export function clearSmartHomePat() {
  try { localStorage.removeItem(GH_PAT_KEY); } catch (_) {}
  if (state.shared && "ghControlPat" in state.shared) {
    state.shared.ghControlPat = "";
    saveLocal();
    pushSharedToCloud();
  }
  showToast("GitHub Kontrol Anahtarı bu cihazdan silindi", { type: "info" });
  renderSmartHomeView();
}

function scheduleRefreshAfterDispatch(prevUpdatedAt, workflowFile = "") {
  let notified = false;
  const basla = Date.now() - 15000; // önceki komutun sonucu bu komutun sanılmasın
  [25000, 45000, 75000, 110000, 150000].forEach(ms => {
    setTimeout(async () => {
      if (notified) return;
      if (workflowFile) {
        const pat = getSmartHomePat();
        if (pat) {
          try {
            const wr = await fetch(`https://api.github.com/repos/${GH_REPO}/actions/workflows/${workflowFile}/runs?per_page=1`, {
              headers: { Authorization: `Bearer ${pat}`, Accept: "application/vnd.github+json" }
            });
            if (wr.ok) {
              const wd = await wr.json();
              const run = (wd.workflow_runs || [])[0];
              if (run && Date.parse(run.created_at) >= basla && run.status === "completed" && run.conclusion && run.conclusion !== "success") {
                notified = true;
                window._lastShCmdFailUrl = run.html_url || `https://github.com/${GH_REPO}/actions/workflows/smarthome-control.yml`; renderSmartHomeView(); showToast(workflowFile === "smarthome.yml" ? "⚠️ Tarama tamamlanamadı, son bilinen durum gösteriliyor" : "⚠️ Komut cihaz tarafından reddedildi — log linki ekrana eklendi", { type: "error", duration: 6000 });
                return;
              }
            }
          } catch {}
        }
      }
      const res = await loadSmartHomeData(false);
      if (res?.updatedAt && res.updatedAt !== prevUpdatedAt) {
        notified = true;
        showToast("✅ Cihazlardan canlı veri güncellendi!", { type: "success" });
      }
    }, ms);
  });
}

export async function triggerLiveSmartHomeFetch() {
  const pat = getSmartHomePat();
  if (!pat) {
    showToast("Canlı çekim için aşağıdan GitHub Token (PAT) kaydet", { type: "info" });
    const det = document.getElementById("smarthomeControlSettings");
    if (det) det.open = true;
    return;
  }
  const prevTs = smartHomeCache?.updatedAt || null;
  try {
    showToast("⚡ Cihazlardan canlı veri çekiliyor (~25 sn)...", { type: "info" });
    const r = await fetch(`https://api.github.com/repos/${GH_REPO}/actions/workflows/smarthome.yml/dispatches`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${pat}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref: "main" }),
    });
    if (r.status === 204 || r.ok) {
      showToast("🚀 Canlı tarama başladı — ~25 sn içinde ekran otomatik yenilenecek", { type: "success" });
      scheduleRefreshAfterDispatch(prevTs, "smarthome.yml");
    } else {
      showToast(`GitHub tetikleme hatası (${r.status}) — Token Actions:Read&Write yetkisini kontrol et`, { type: "error" });
    }
  } catch (e) {
    showToast("Bağlantı hatası: GitHub tetiklenemedi", { type: "error" });
  }
}

let pendingShCmd = null;

function logSmartHomeAction(device, title, type = "command") {
  if (!Array.isArray(state.shared.smartHomeActionLogs)) state.shared.smartHomeActionLogs = [];
  state.shared.smartHomeActionLogs.unshift({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    ts: new Date().toISOString(),
    by: profileDisplayName(),
    device,
    title,
    type,
  });
  state.shared.smartHomeActionLogs = state.shared.smartHomeActionLogs.slice(0, 60);
  saveLocal();
  pushSharedToCloud();
}

function renderSmartHomeConfirmSheet() {
  const el = document.getElementById("shConfirmModal");
  if (!el || !pendingShCmd) return;
  const { device, action, label, icon, portion } = pendingShCmd;
  const isFeed = device === "petzero" && action === "feed_pick";
  const curPortion = portion || 1;
  const displayLabel = isFeed ? `PetZero • 🍽️ ${curPortion} Porsiyon Mama Ver` : label;

  el.innerHTML = `
    <div class="sh-confirm-backdrop" onclick="if(event.target===this)closeSmartHomeConfirmModal()">
      <div class="sh-confirm-sheet">
        <div class="sh-confirm-icon">${icon}</div>
        <div class="sh-confirm-title">${isFeed ? "Kaç Porsiyon Mama Verilsin?" : "Komutu Onayla"}</div>
        ${isFeed ? `
          <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin:10px 0 12px;">
            ${[1, 2, 3, 4, 5, 6].map(n => `
              <button type="button" onclick="selectPetZeroPortion(${n})"
                style="padding:10px 0;border-radius:11px;font-weight:800;font-size:14px;cursor:pointer;border:1px solid ${curPortion === n ? "#10b981" : "rgba(255,255,255,0.12)"};background:${curPortion === n ? "rgba(16,185,129,0.25)" : "rgba(255,255,255,0.05)"};color:${curPortion === n ? "#6ee7b7" : "#e2e8f0"};">
                ${n}
              </button>`).join("")}
          </div>` : ""}
        <div class="sh-confirm-desc">
          <b style="color:#f8fafc;">${escapeHtml(displayLabel)}</b><br/>
          Bu işlem cihaza gönderilsin mi? Komut bulut üzerinden ~20 sn içinde uygulanır.
        </div>
        <div class="sh-confirm-actions">
          <button type="button" class="sh-confirm-cancel" onclick="closeSmartHomeConfirmModal()">İptal</button>
          <button type="button" class="sh-confirm-ok" onclick="confirmSmartHomeAction()">${isFeed ? `Evet, ${curPortion} Porsiyon Ver` : "Evet, Gönder"}</button>
        </div>
      </div>
    </div>`;
}

export function selectPetZeroPortion(n) {
  if (!pendingShCmd) return;
  pendingShCmd.portion = Math.max(1, Math.min(6, Number(n) || 1));
  renderSmartHomeConfirmSheet();
}

export function openSmartHomeConfirmModal(device, action, label, icon = "⚡") {
  const pat = getSmartHomePat();
  if (!pat) {
    showToast("Komut göndermek için aşağıdan GitHub Kontrol Anahtarı kaydet", { type: "info" });
    const det = document.getElementById("smarthomeControlSettings");
    if (det) det.open = true;
    return;
  }
  pendingShCmd = { device, action, label, icon, portion: 1 };
  let el = document.getElementById("shConfirmModal");
  if (!el) {
    el = document.createElement("div");
    el.id = "shConfirmModal";
    document.body.appendChild(el);
  }
  renderSmartHomeConfirmSheet();
}

export function closeSmartHomeConfirmModal() {
  pendingShCmd = null;
  const el = document.getElementById("shConfirmModal");
  if (el) el.innerHTML = "";
}

export async function confirmSmartHomeAction() {
  if (!pendingShCmd) return;
  const { device, action, label, portion } = pendingShCmd;
  closeSmartHomeConfirmModal();
  if (device === "petzero" && action === "feed_pick") {
    const p = Math.max(1, Math.min(6, Number(portion) || 1));
    await sendSmartHomeCommand(device, `feed_${p}`, `PetZero • 🍽️ ${p} Porsiyon Mama`);
  } else {
    await sendSmartHomeCommand(device, action, label);
  }
}

export async function sendSmartHomeCommand(device, action, label) {
  const pat = getSmartHomePat();
  if (!pat) {
    showToast("Komut göndermek için aşağıdan GitHub Kontrol Anahtarı kaydet", { type: "info" });
    return;
  }
  const prevTs = smartHomeCache?.updatedAt || null;
  try {
    window._lastShCmdFailUrl = ""; showToast(`📡 "${label}" gönderiliyor (~20 sn)...`, { type: "info" });
    const r = await fetch(`https://api.github.com/repos/${GH_REPO}/actions/workflows/smarthome-control.yml/dispatches`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${pat}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref: "main", inputs: { device, action } }),
    });
    if (r.status === 204 || r.ok) {
      logSmartHomeAction(device, label, "command");
      showToast(`✅ "${label}" kuyruğa alındı (~20-30 sn içinde uygulanır)`, { type: "success" });
      renderSmartHomeView();
      scheduleRefreshAfterDispatch(prevTs, "smarthome-control.yml");
    } else {
      showToast(`Komut hatası (${r.status}) — Token yetkisini kontrol et`, { type: "error" });
    }
  } catch (e) {
    showToast("Komut gönderilemedi (bağlantı hatası)", { type: "error" });
  }
}

const SMART_HOME_COMMANDS = {
  neakasa: [
    { action: "clean", label: "🧹 Temizle" },
    { action: "level", label: "⚖️ Düzleştir" },
  ],
  roborock: [
    { action: "start", label: "🧹 Süpür" },
    { action: "pause", label: "⏸️ Duraklat" },
    { action: "dock", label: "🏠 İstasyon" },
  ],
  xiaomi: [
    { action: "power_toggle", label: "⚡ Aç/Kapa" },
    { action: "mode_auto", label: "🌀 Oto" },
    { action: "mode_sleep", label: "🌙 Uyku" },
  ],
  petzero: [
    { action: "feed_pick", label: "🍽️ Mama Ver (1-6 Porsiyon)" },
  ],
};

function getCareInfo(dev) {
  const care = (state.shared.smartHomeCare && state.shared.smartHomeCare[dev.key]) || null;
  const cycleDays = Number(care?.cycleDays) || dev.defaultDays;
  const lastDate = care?.lastDate || "";
  if (!lastDate) return { cycleDays, lastDate: "", daysLeft: null, nextDate: "" };
  const dt = new Date(lastDate + "T00:00:00");
  dt.setDate(dt.getDate() + cycleDays);
  const nextDate = dt.toISOString().slice(0, 10);
  const daysLeft = daysUntil(nextDate);
  return { cycleDays, lastDate, daysLeft, nextDate };
}

export function resetDeviceCare(key) {
  const dev = SMART_HOME_DEVICES.find(d => d.key === key);
  if (!dev) return;
  if (!state.shared.smartHomeCare || typeof state.shared.smartHomeCare !== "object") state.shared.smartHomeCare = {};
  const prev = state.shared.smartHomeCare[key] || {};
  state.shared.smartHomeCare[key] = {
    lastDate: todayISO(),
    cycleDays: Number(prev.cycleDays) || dev.defaultDays,
    by: profileDisplayName(),
    updatedAt: Date.now()
  };
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(`✅ ${dev.name}: ${dev.careLabel} bugün sıfırlandı!`, { type: "success" });
}

export function editDeviceCareCycle(key) {
  const dev = SMART_HOME_DEVICES.find(d => d.key === key);
  if (!dev) return;
  const info = getCareInfo(dev);
  const val = prompt(`${dev.name} (${dev.careLabel}) için hatırlatma periyodu (gün):`, String(info.cycleDays));
  if (val === null) return;
  const days = Math.max(1, Math.min(365, Math.round(Number(val) || dev.defaultDays)));
  if (!state.shared.smartHomeCare || typeof state.shared.smartHomeCare !== "object") state.shared.smartHomeCare = {};
  const prev = state.shared.smartHomeCare[key] || {};
  state.shared.smartHomeCare[key] = {
    lastDate: prev.lastDate || todayISO(),
    cycleDays: days,
    by: profileDisplayName(),
    updatedAt: Date.now()
  };
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(`⏱️ ${dev.name} periyodu ${days} gün oldu.`, { type: "success" });
}

export function completeSmartHomeTask(taskKey, deviceKey, title) {
  if (!state.shared.smartHomeTaskAcks || typeof state.shared.smartHomeTaskAcks !== "object") {
    state.shared.smartHomeTaskAcks = {};
  }
  state.shared.smartHomeTaskAcks[taskKey] = {
    doneAt: new Date().toISOString(),
    by: profileDisplayName(),
  };
  logSmartHomeAction(deviceKey, title, "care");
  showToast(`✅ "${title}" tamamlandı ve loglandı!`, { type: "success" });
  if (typeof evHomeHook === "function") evHomeHook();
  renderSmartHomeView();
}

export function getSmartHomeAlerts() {
  const alerts = [];
  const acks = state.shared?.smartHomeTaskAcks || {};
  SMART_HOME_DEVICES.forEach(dev => {
    const live = smartHomeCache?.devices?.[dev.key];
    if (!live || !live.connected) return;
    if ((live.status === "alert" || live.status === "warn") && live.alertText) {
      const cleanTitle = live.alertText.replace(/^[^\wğüşıöçĞÜŞİÖÇ]+/, "").trim();
      const taskKey = `${dev.key}:${cleanTitle.slice(0, 48)}`;
      const ack = acks[taskKey];
      // Hide acknowledged task for 18 hours (or until alertText changes to a different issue)
      if (ack && ack.doneAt && (Date.now() - new Date(ack.doneAt).getTime()) < 18 * 3600 * 1000) {
        return;
      }
      alerts.push({
        kind: "akilliev",
        icon: dev.icon,
        title: cleanTitle,
        badge: live.status === "alert" ? "🔴 Acil" : "🟡 Görev",
        urgent: live.status === "alert",
        actionTaskKey: taskKey,
        deviceKey: dev.key,
      });
    }
  });
  return alerts;
}

let smartHomeSubTab = "cihazlar"; // "cihazlar" | "bitkiler"
export function setSmartHomeTrendMetric(metric) {
  smartHomeTrendMetric = ["drinks", "weight", "pm25"].includes(metric) ? metric : "drinks";
  renderSmartHomeView();
}

export function setSmartHomeCat(catName) {
  smartHomeSelectedCat = String(catName || "LUNA");
  renderSmartHomeView();
}

export function setSmartHomeSubTab(sub) {
  smartHomeSubTab = sub === "bitkiler" ? "bitkiler" : "cihazlar";
  renderSmartHomeView();
}

export async function sendCatSummaryNtfy() {
  const nk = smartHomeCache?.devices?.neakasa || {};
  const pk = smartHomeCache?.devices?.petkit || {};
  const pz = smartHomeCache?.devices?.petzero || {};
  const anoms = Array.isArray(smartHomeCache?.catAnomalies) ? smartHomeCache.catAnomalies : [];
  const lines = [
    `🐱 Neakasa: ${nk.summary || "Veri bekleniyor"}`,
    `💧 Petkit Su: ${pk.summary || "Veri bekleniyor"}`,
    `🍖 PetZero Mama: ${pz.summary || "Veri bekleniyor"}`
  ];
  if (anoms.length) lines.push("⚠️ " + anoms.join(" | "));
  const ok = await sendNtfy({
    title: "🐾 ArslanLife Kedi & Akıllı Ev Özeti",
    message: lines.join("\n"),
    priority: anoms.length ? 4 : 3,
    tags: ["cat", "house"]
  });
  showToast(ok ? "📲 Kedi özeti iPhone'a gönderildi!" : "Bildirim gönderilemedi (Ayarlar → ntfy kanalını kontrol et).", { type: ok ? "success" : "error" });
}

function renderSixMonthCashflowCard() {
  const bills = activeBills();
  const now = new Date();
  const fixedMonthly = bills.filter(b => !b.installmentTotal || Number(b.installmentTotal) <= 0)
    .reduce((s, b) => s + (Number(b.amount) || 0), 0);
  const instBills = bills.filter(b => Number(b.installmentTotal) > 0);
  const months = [];
  const trMonths = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    let instSum = 0;
    let activeInstCount = 0;
    instBills.forEach(b => {
      const rem = Math.max(0, (Number(b.installmentTotal) || 0) - (Number(b.installmentPaid) || 0));
      if (i < rem) {
        instSum += Number(b.amount) || 0;
        activeInstCount++;
      }
    });
    months.push({
      label: trMonths[d.getMonth()],
      fixed: fixedMonthly,
      inst: instSum,
      total: fixedMonthly + instSum,
      activeInstCount
    });
  }
  const maxVal = Math.max(1, ...months.map(m => m.total));
  const peak = months.reduce((a, b) => (b.total > a.total ? b : a), months[0]);
  const dropDiff = months[0].total - months[5].total;

  const W = 320, H = 132, barW = 34, gap = 16, startX = 18, chartH = 78, baseY = 104;
  const barsSvg = months.map((m, idx) => {
    const x = startX + idx * (barW + gap);
    const totalH = Math.max(4, Math.round((m.total / maxVal) * chartH));
    const fixedH = Math.round((m.fixed / maxVal) * chartH);
    const instH = Math.max(0, totalH - fixedH);
    const totalY = baseY - totalH;
    const fixedY = baseY - fixedH;
    const shortVal = m.total >= 1000 ? `${(m.total / 1000).toFixed(1)}k` : `${Math.round(m.total)}`;
    return `
      <rect x="${x}" y="${fixedY}" width="${barW}" height="${fixedH}" rx="4" fill="#38bdf8" opacity="0.85" />
      ${instH > 0 ? `<rect x="${x}" y="${totalY}" width="${barW}" height="${instH}" rx="4" fill="#a855f7" opacity="0.92" />` : ""}
      <text x="${x + barW / 2}" y="${Math.max(11, totalY - 4)}" text-anchor="middle" fill="#e2e8f0" font-size="9.5" font-weight="700">${shortVal}</text>
      <text x="${x + barW / 2}" y="${baseY + 14}" text-anchor="middle" fill="#94a3b8" font-size="10">${m.label}</text>
    `;
  }).join("");

  return `
    <div class="card">
      <div class="row" style="margin-bottom:6px;">
        <div style="font-weight:800;font-size:14px;">📊 6 Aylık Taksit & Sabit Gider Akışı</div>
        <span class="badge purple" style="font-size:10.5px;">Zirve: ${peak.label} (${Math.round(peak.total).toLocaleString("tr-TR")} ₺)</span>
      </div>
      ${bills.length ? `
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;margin:4px 0;">
          <line x1="10" y1="${baseY}" x2="${W - 10}" y2="${baseY}" stroke="rgba(255,255,255,0.12)" stroke-width="1" />
          ${barsSvg}
        </svg>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--muted);flex-wrap:wrap;gap:6px;">
          <span><span style="color:#38bdf8;">■</span> Sabit Giderler &nbsp; <span style="color:#a855f7;">■</span> Taksitler</span>
          <span>${dropDiff > 0 ? `📉 6 ay sonra aylık <b>${Math.round(dropDiff).toLocaleString("tr-TR")} ₺</b> rahatlama` : "Sabit ödeme temposu"}</span>
        </div>
      ` : `<div class="muted" style="font-size:12px;">💡 Sabit Gider sekmesine fatura veya taksit ekledikçe 6 aylık nakit akışı grafiği burada otomatik oluşur.</div>`}
    </div>`;
}

function _extractMetricVal(metrics, prefix) {
  const m = (metrics || []).find(x => String(x).toLowerCase().includes(prefix.toLowerCase()));
  if (!m) return null;
  const idx = String(m).indexOf(":");
  return idx >= 0 ? String(m).slice(idx + 1).trim() : String(m).trim();
}

function _parsePct(str) {
  if (!str) return null;
  const m = String(str).match(/%(\d+)/);
  return m ? Math.max(0, Math.min(100, Number(m[1]))) : null;
}

function _barColor(pct, invert = false) {
  if (pct === null) return "#38bdf8";
  const v = invert ? (100 - pct) : pct;
  if (v <= 20) return "#f43f5e";
  if (v <= 40) return "#f59e0b";
  return "#10b981";
}

function renderLunaBentoCard() {
  const nk = smartHomeCache?.devices?.neakasa || { metrics: [] };
  const pk = smartHomeCache?.devices?.petkit || { metrics: [] };
  const pz = smartHomeCache?.devices?.petzero || { metrics: [] };
  const anoms = Array.isArray(smartHomeCache?.catAnomalies) ? smartHomeCache.catAnomalies : [];

  const lunaWeight = String((nk.metrics || []).find(m => /kg/i.test(String(m || ""))) || "—");
  const sandVal = _extractMetricVal(nk.metrics, "Kum") || "—";
  const drinkVal = _extractMetricVal(pk.metrics, "Bugün") || _extractMetricVal(pk.metrics, "Su") || "—";
  const pkBat = _extractMetricVal(pk.metrics, "Şarj") || "";
  const foodVal = _extractMetricVal(pz.metrics, "Mama Haznesi") || _extractMetricVal(pz.metrics, "Mama") || "—";

  return `
    <div class="sh-luna-card">
      <div class="row" style="align-items:center;">
        <div style="font-weight:800;font-size:15px;color:#f8fafc;">🐾 Luna Günlük Özeti</div>
        <button class="btn btn-xs btn-ghost" onclick="sendCatSummaryNtfy()">📲 Özet At</button>
      </div>
      <div class="sh-luna-grid">
        <div class="sh-luna-pill">
          <div class="sh-lv">${escapeHtml(lunaWeight.replace(/^[^:]+:\s*/, ""))}</div>
          <div class="sh-ll">⚖️ Kilo • Kum ${escapeHtml(sandVal)}</div>
        </div>
        <div class="sh-luna-pill">
          <div class="sh-lv">${escapeHtml(drinkVal)}</div>
          <div class="sh-ll">💧 Su ${pkBat ? `• ${escapeHtml(pkBat)}` : ""}</div>
        </div>
        <div class="sh-luna-pill">
          <div class="sh-lv">${escapeHtml(foodVal)}</div>
          <div class="sh-ll">🍽️ Mama Haznesi</div>
        </div>
      </div>
      ${anoms.length ? `
        <div style="margin-top:9px;padding:8px 10px;border-radius:11px;background:rgba(244,63,94,0.16);border:1px solid rgba(244,63,94,0.35);font-size:11.5px;color:#fecdd3;line-height:1.45;">
          ${anoms.map(a => `<div>• ${escapeHtml(a)}</div>`).join("")}
        </div>` : ""}
    </div>`;
}

function buildDeviceBentoKpis(devKey, metrics) {
  const kpis = [];
  const used = new Set();
  const pick = (needle, label, isPct = false) => {
    const idx = (metrics || []).findIndex((m, i) => !used.has(i) && String(m).toLowerCase().includes(needle.toLowerCase()));
    if (idx < 0) return null;
    used.add(idx);
    const raw = String(metrics[idx]);
    const val = raw.includes(":") ? raw.slice(raw.indexOf(":") + 1).trim() : raw.trim();
    const pct = isPct ? _parsePct(val) : null;
    kpis.push({ label, val, pct });
    return val;
  };

  if (devKey === "neakasa") {
    pick("Kum:", "Kum", true);
    pick("Çöp:", "Çöp Haznesi");
    pick("kg", "Luna Kilo");
  } else if (devKey === "petkit") {
    pick("Şarj:", "Pil", true);
    pick("Filtre:", "Su Filtresi", true);
    pick("Bugün:", "Bugün İçim");
  } else if (devKey === "roborock") {
    pick("Şarj:", "Pil", true);
    pick("Son:", "Son Temizlik");
    pick("Filtre:", "Filtre", true);
    pick("Ana Fırça:", "Ana Fırça", true);
  } else if (devKey === "xiaomi") {
    pick("PM2.5:", "Hava (PM2.5)");
    pick("HEPA Filtre:", "HEPA Filtre", true);
    pick("Mod:", "Mod");
  } else if (devKey === "petzero") {
    pick("Mama Haznesi:", "Mama Haznesi");
    pick("Pil:", "Pil");
    pick("Mama Ağırlığı:", "Ağırlık") || pick("Porsiyon:", "Porsiyon");
  }

  const rest = (metrics || []).filter((_, i) => !used.has(i));
  return { kpis, rest };
}

function renderPet7DayTrendCard() {
  const daily = smartHomeHistoryCache?.daily || {};
  const today = new Date();
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const lbl = d.toLocaleDateString("tr-TR", { weekday: "short" }).replace(".", "");
    days.push({ iso, lbl, row: daily[iso] || null });
  }

  // Discover all cats dynamically across history + live Neakasa metrics
  const catSet = new Set(["LUNA"]);
  const nkMetrics = smartHomeCache?.devices?.neakasa?.metrics || [];
  nkMetrics.forEach(m => {
    const mm = String(m).match(/^([A-Za-zÇĞİÖŞÜçğıöşü0-9 _-]+):\s*([\d.]+)\s*kg/i);
    if (mm && mm[1]) catSet.add(mm[1].trim());
  });
  Object.values(daily).forEach(r => {
    const dc = r?.neakasa?.cats;
    if (dc && typeof dc === "object") {
      Object.keys(dc).forEach(k => catSet.add(k));
    }
  });
  const cats = [...catSet];
  if (!cats.includes(smartHomeSelectedCat)) smartHomeSelectedCat = cats[0] || "LUNA";

  const series = days.map(({ iso, lbl, row }) => {
    let val = null;
    if (smartHomeTrendMetric === "drinks") {
      const v = row?.petkit?.drinksMax;
      if (typeof v === "number") val = v;
    } else if (smartHomeTrendMetric === "weight") {
      const catWeight = row?.neakasa?.cats?.[smartHomeSelectedCat];
      const fallbackW = smartHomeSelectedCat === "LUNA" ? row?.neakasa?.weightLast : null;
      const v = typeof catWeight === "number" ? catWeight : fallbackW;
      if (typeof v === "number") val = v;
    } else if (smartHomeTrendMetric === "pm25") {
      const v = row?.xiaomi?.pm25Avg;
      if (typeof v === "number") val = v;
    }
    return { iso, lbl, val };
  });

  const validVals = series.map(s => s.val).filter(v => typeof v === "number");
  const maxVal = validVals.length ? Math.max(...validVals) : 1;
  const minVal = validVals.length ? Math.min(...validVals) : 0;
  const avgVal = validVals.length ? (validVals.reduce((a, b) => a + b, 0) / validVals.length) : null;

  const barColor = smartHomeTrendMetric === "drinks"
    ? "linear-gradient(180deg, #38bdf8, #0284c7)"
    : smartHomeTrendMetric === "weight"
      ? "linear-gradient(180deg, #34d399, #059669)"
      : "linear-gradient(180deg, #a78bfa, #7c3aed)";

  const unit = smartHomeTrendMetric === "drinks" ? "içim" : smartHomeTrendMetric === "weight" ? "kg" : "µg";
  const avgText = avgVal !== null
    ? `7g ort: ${smartHomeTrendMetric === "weight" ? avgVal.toFixed(2) : Math.round(avgVal)} ${unit}`
    : "Günlük loglar biriktikçe burada grafik oluşur";

  return `
    <div class="sh-trend-card">
      <div class="row" style="align-items:center;gap:8px;margin-bottom:8px;">
        <div style="font-weight:800;font-size:14.5px;color:#f8fafc;">📊 7 Günlük Kedi & Ev Trendi</div>
        <span class="muted" style="font-size:11px;">${escapeHtml(avgText)}</span>
      </div>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
        <div class="chip ${smartHomeTrendMetric === "drinks" ? "active-cyan" : ""}" style="font-size:11px;padding:4px 9px;" onclick="setSmartHomeTrendMetric('drinks')">💧 Su İçimi</div>
        <div class="chip ${smartHomeTrendMetric === "weight" ? "active" : ""}" style="font-size:11px;padding:4px 9px;" onclick="setSmartHomeTrendMetric('weight')">⚖️ Kedi Kilosu</div>
        <div class="chip ${smartHomeTrendMetric === "pm25" ? "active-purple" : ""}" style="font-size:11px;padding:4px 9px;" onclick="setSmartHomeTrendMetric('pm25')">💨 Hava PM2.5</div>
      </div>

      ${smartHomeTrendMetric === "weight" ? `
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:4px;">
          ${cats.map(c => `<div class="chip ${smartHomeSelectedCat === c ? "active-rose" : ""}" style="font-size:11px;padding:3px 9px;" onclick="setSmartHomeCat('${escapeHtml(c)}')">🐱 ${escapeHtml(c)}</div>`).join("")}
        </div>` : ""}

      <div class="sh-trend-bars">
        ${series.map(s => {
          let pct = 0;
          if (typeof s.val === "number") {
            if (smartHomeTrendMetric === "weight") {
              const span = Math.max(0.4, maxVal - minVal);
              pct = Math.max(25, Math.min(100, 30 + ((s.val - minVal) / span) * 65));
            } else {
              pct = maxVal > 0 ? Math.max(14, Math.round((s.val / maxVal) * 100)) : 0;
            }
          }
          const valStr = typeof s.val === "number"
            ? (smartHomeTrendMetric === "weight" ? s.val.toFixed(1) : String(Math.round(s.val)))
            : "—";
          return `
            <div class="sh-tbar-col">
              <div class="sh-tbar-val">${valStr}</div>
              <div class="sh-tbar-track">
                ${typeof s.val === "number" ? `<div class="sh-tbar-fill" style="height:${pct}%;background:${barColor};"></div>` : ""}
              </div>
              <div class="sh-tbar-day">${escapeHtml(s.lbl)}</div>
            </div>`;
        }).join("")}
      </div>
    </div>`;
}

function renderSmartHomeTab() {
  const subBar = `
    <div style="display:flex;gap:6px;margin-bottom:12px;">
      <div class="chip ${smartHomeSubTab === "cihazlar" ? "active" : ""}" style="flex:1;text-align:center;" onclick="setSmartHomeSubTab('cihazlar')">🔌 Cihazlar & Luna</div>
      <div class="chip ${smartHomeSubTab === "bitkiler" ? "active" : ""}" style="flex:1;text-align:center;" onclick="setSmartHomeSubTab('bitkiler')">🪴 Bitki Doktoru</div>
    </div>`;

  if (smartHomeSubTab === "bitkiler") {
    return subBar + renderBitkiPanelHtml();
  }

  const updatedStr = smartHomeCache?.updatedAt
    ? new Date(smartHomeCache.updatedAt).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "Bekleniyor";
  const connectedCount = SMART_HOME_DEVICES.filter(d => smartHomeCache?.devices?.[d.key]?.connected).length;
  const hs = smartHomeCache?.historyStats;
  const hasPat = !!getSmartHomePat();
  const logs = Array.isArray(state.shared?.smartHomeActionLogs) ? state.shared.smartHomeActionLogs : [];

  return subBar + (window.evGrubuKarti?.() || "") + `
    <div class="sh-header-card">
      <div class="row" style="margin-bottom:6px;gap:6px;align-items:center;">
        <div style="font-weight:800;font-size:16px;color:#f8fafc;">🔌 Akıllı Ev</div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-xs ${hasPat ? "btn-primary" : "btn-ghost"}" onclick="triggerLiveSmartHomeFetch()">⚡ Canlı Çek</button>
          <button class="btn btn-xs btn-ghost" onclick="loadSmartHomeData(true)">🔄 Yenile</button>
        </div>
      </div>
      <div class="row" style="font-size:11.5px;">
        <span class="muted"><b>${connectedCount}/5</b> canlı${hs ? ` • 📊 ${hs.totalSnapshots} log (${hs.totalDays}g)` : ""}</span>
        <span class="muted">Son: ${escapeHtml(updatedStr)}</span>
      </div>
    </div>

    ${renderLunaBentoCard()}

    ${renderPet7DayTrendCard()}

    ${SMART_HOME_DEVICES.map(dev => {
      const live = smartHomeCache?.devices?.[dev.key] || { connected: false, status: "unconfigured", summary: "Bulut bağlantısı bekleniyor", metrics: [] };
      const statusBadge = live.status === "alert"
        ? `<span class="badge rose">🔴 Acil</span>`
        : live.status === "warn"
          ? `<span class="badge amber">🟡 Dikkat</span>`
          : live.connected
            ? `<span class="badge green">🟢 Canlı</span>`
            : `<span class="badge">⚪ Bekliyor</span>`;
      const cardCls = live.status === "alert" ? "sh-card sh-alert" : (live.status === "warn" ? "sh-card sh-warn" : "sh-card");
      const { kpis, rest } = buildDeviceBentoKpis(dev.key, live.metrics || []);

      return `
        <div class="${cardCls}">
          <div class="sh-card-head">
            <div class="sh-card-title-wrap">
              <div class="sh-icon-box">${dev.icon}</div>
              <div style="min-width:0;">
                <div class="sh-card-name">${escapeHtml(dev.name)}</div>
                <div class="sh-card-sub">${escapeHtml(live.summary || "")}</div>
              </div>
            </div>
            ${statusBadge}
          </div>

          ${kpis.length ? `
            <div class="sh-kpi-grid">
              ${kpis.map(k => `
                <div class="sh-kpi">
                  <div class="sh-kpi-lbl">${escapeHtml(k.label)}</div>
                  <div class="sh-kpi-val">${escapeHtml(k.val)}</div>
                  ${k.pct !== null ? `
                    <div class="sh-bar-track">
                      <div class="sh-bar-fill" style="width:${k.pct}%;background:${_barColor(k.pct)};"></div>
                    </div>` : ""}
                </div>`).join("")}
            </div>` : ""}

          ${rest.length ? `<div class="sh-meta-strip">${rest.map(r => escapeHtml(r)).join(" &nbsp;•&nbsp; ")}</div>` : ""}

          ${live.connected && (SMART_HOME_COMMANDS[dev.key] || dev.key === "petkit") ? `
            <div class="sh-cmd-bar">
              ${(SMART_HOME_COMMANDS[dev.key] || []).map(c => `<button type="button" class="sh-cmd-btn" onclick="openSmartHomeConfirmModal('${dev.key}','${c.action}','${escapeHtml(dev.name + " • " + c.label)}','${dev.icon}')">${c.label}</button>`).join("")}
              ${dev.key === "petzero" ? `<a href="smartlife://" class="sh-cmd-btn" style="text-decoration:none;text-align:center;">📹 Canlı Kamera</a>` : ""}
              ${dev.key === "petkit" ? `<a href="petkit://" class="sh-cmd-btn" style="text-decoration:none;text-align:center;">📱 PetKit'i Aç (Bluetooth)</a>` : ""}
            </div>` : ""}
        </div>`;
    }).join("")}

    <div class="card">
      <details>
        <summary style="font-weight:700;font-size:13px;cursor:pointer;">📋 Son İşlem & Bakım Logu (${logs.length})</summary>
        <div style="margin-top:8px;font-size:11.5px;">
          ${logs.length ? logs.slice(0, 12).map(l => {
            const dt = l.ts ? new Date(l.ts).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
            return `<div class="row" style="padding:5px 0;border-bottom:1px solid rgba(255,255,255,0.06);gap:8px;">
              <span>${l.type === "care" ? "✅" : "📡"} <b>${escapeHtml(l.by || "")}</b>: ${escapeHtml(l.title || "")}</span>
              <span class="muted" style="white-space:nowrap;">${escapeHtml(dt)}</span>
            </div>`;
          }).join("") : `<div class="muted">Henüz kaydedilmiş komut veya tamamlanan bakım yok.</div>`}
        </div>
      </details>
    </div>

    <div class="card">
      <details id="smarthomeControlSettings">
        <summary style="font-weight:700;font-size:13px;cursor:pointer;">🎮 Uzaktan Kontrol & Canlı Yenileme Ayarı ${hasPat ? "✅" : ""}</summary>
        <div class="muted" style="font-size:11.5px;margin-top:8px;line-height:1.5;">
          Token yalnızca bu telefonda saklanır, buluta gönderilmez. Her telefona ayrı girilmeli. Sadece bu depo için ve sadece Actions (Read &amp; Write) yetkili, süreli bir fine-grained token kullan.
        </div>
        <div class="row" style="gap:6px;margin-top:8px;">
          <input id="smarthomePatInput" type="password" placeholder="${hasPat ? "Kayıtlı (değiştirmek için yenisini gir)" : "github_pat_..."}" style="flex:1;" />
          <button class="btn btn-xs btn-primary" onclick="saveSmartHomePat()">Kaydet</button>
          ${hasPat ? `<button class="btn btn-xs btn-ghost" onclick="clearSmartHomePat()">Sil</button>` : ""}
        </div>
      </details>
    </div>`;
}

export function renderSmartHomeView() {
  let box = document.getElementById("akilliev-content");
  if (!box) {
    const view = document.getElementById("view-akilliev");
    if (!view) return;
    box = document.createElement("div");
    box.id = "akilliev-content";
    view.appendChild(box);
  }
  try {
    box.innerHTML = renderSmartHomeTab();
  } catch (err) {
    box.innerHTML = `<div class="card"><div style="font-weight:700;color:#fda4af;">⚠️ Akıllı Ev ekranı yüklenemedi</div><div class="muted" style="font-size:12px;margin-top:6px;">${escapeHtml(err?.message || String(err))}</div></div>`;
  }
}
