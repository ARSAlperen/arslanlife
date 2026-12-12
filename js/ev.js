import {
  state, saveLocal, todayISO, currentMonthKey, formatShortDate, daysUntil, escapeHtml, profileDisplayName
} from "./state.js?v=4.2";
import { pushSharedToCloud } from "./firebase.js?v=4.2";
import { callGemini, extractJsonObject } from "./gemini.js?v=4.2";
import { showToast, shareViaWhatsApp, WA_ICON_SVG } from "./ui.js?v=4.2";

let currentEvTab = "fatura"; // "fatura" | "harcama" | "arac"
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
  ["fatura", "harcama", "arac"].forEach(t => {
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
        const maxDim = 1400;
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          const scale = maxDim / Math.max(w, h);
          w = Math.round(w * scale);
          h = Math.round(h * scale);
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.84);
        resolve(dataUrl.split(",")[1]);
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

    const raw = await callGemini({
      prompt,
      imageBase64: b64,
      imageMime: "image/jpeg",
      temperature: 0.1
    });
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
  else b.paidMonths.push(mk);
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

  activeBills().forEach(b => {
    const paid = (b.paidMonths || []).includes(mk);
    if (!paid) {
      const diff = b.dueDay - todayDay;
      if (diff <= 5) {
        alerts.push({
          kind: "ev",
          icon: b.kind === "Abonelik" ? "🔄" : "💡",
          title: `${b.name}${b.amount ? ` (${b.amount.toLocaleString("tr-TR")} ₺)` : ""}`,
          badge: diff < 0 ? `${Math.abs(diff)}g geçti` : diff === 0 ? "Bugün" : `${diff}g kaldı`,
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
        icon: "🚗",
        title: `${v.type}${v.note ? ` (${v.note})` : ""}`,
        badge: d < 0 ? `${Math.abs(d)}g geçti` : d === 0 ? "Bugün!" : `${d} gün`,
        urgent: d <= 10
      });
    }
  });

  return alerts;
}

export function renderEv() {
  const box = document.getElementById("ev-content");
  if (!box) return;
  ["fatura", "harcama", "arac"].forEach(t => {
    document.getElementById("evTab-" + t)?.classList.toggle("active", t === currentEvTab);
  });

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
            <div class="list-item">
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
        <div style="font-size:24px;font-weight:800;margin-bottom:10px;">${Math.round(totalAmt).toLocaleString("tr-TR")} ₺ <span class="muted" style="font-size:12px;font-weight:500;">(${monthExp.length} işlem)</span></div>
        ${sortedCats.length ? sortedCats.map(([cat, amt]) => {
          const meta = catMeta(cat);
          const pct = totalAmt > 0 ? Math.max(4, Math.round((amt / totalAmt) * 100)) : 0;
          return `
            <div style="margin-bottom:8px;">
              <div class="row" style="font-size:12px;margin-bottom:3px;">
                <span>${meta.icon} ${escapeHtml(cat)}</span>
                <span style="font-weight:700;">${Math.round(amt).toLocaleString("tr-TR")} ₺ <span class="muted">(%${pct})</span></span>
              </div>
              <div class="progress-track" style="height:6px;margin:0;">
                <div class="progress-fill" style="width:${pct}%;background:${meta.color};"></div>
              </div>
            </div>`;
        }).join("") : `<div class="muted">Bu ay için içe aktarılmış harcama yok.</div>`}
      </div>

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
  } else {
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
            <div class="countdown-card ${cls}">
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:14px;">${escapeHtml(v.type)}</div>
                <div class="muted">${formatShortDate(v.dueDate)}${v.note ? ` • ${escapeHtml(v.note)}` : ""}</div>
              </div>
              <div class="countdown-days">${dayLabel}</div>
              <button class="btn btn-xs btn-ghost" onclick="deleteVehicleItem(${v.id})">✕</button>
            </div>`;
        }).join("") : `<div class="muted">Henüz araç muayene, sigorta veya kasko kaydı eklenmedi.</div>`}
      </div>`;
  }
}


// ================= MARKET RECEIPT SCANNER (EXPENSE + SHOPPING AUTO-CHECK) =================
let onAfterReceiptHook = () => {};
export function registerEvHooks({ onReceiptSynced } = {}) {
  if (onReceiptSynced) onAfterReceiptHook = onReceiptSynced;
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
- category şu seçeneklerden en uygunu olsun: Market, Yeme-İçme, Ev & Fatura, Ulaşım & Yakıt, Giyim & Alışveriş, Sağlık & Spor, Eğlence & Abonelik, Diğer.
- items dizisine fişteki ürün adlarını kısa Türkçe adlarıyla yaz (maksimum 25 ürün).`;
    const raw = await callGemini(prompt, { base64, mimeType: "image/jpeg" });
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
