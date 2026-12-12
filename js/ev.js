import {
  state, saveLocal, todayISO, currentMonthKey, formatShortDate, daysUntil, escapeHtml
} from "./state.js?v=3.5.3";
import { pushSharedToCloud } from "./firebase.js?v=3.5.3";
import { showToast } from "./ui.js?v=3.5.3";

let currentEvTab = "fatura"; // "fatura" | "arac"

export function setEvTab(tab) {
  currentEvTab = tab;
  ["fatura", "arac"].forEach(t => {
    document.getElementById("evTab-" + t)?.classList.toggle("active", t === tab);
  });
  renderEv();
}

function activeBills() {
  return (state.shared.bills || []).filter(b => !b.deleted);
}

function activeVehicleItems() {
  return (state.shared.vehicle || []).filter(v => !v.deleted);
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

  if (currentEvTab === "fatura") {
    const mk = currentMonthKey();
    const bills = activeBills().sort((a, b) => a.dueDay - b.dueDay);
    const totalMonthly = bills.reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const paidTotal = bills.filter(b => (b.paidMonths || []).includes(mk)).reduce((s, b) => s + (Number(b.amount) || 0), 0);
    const remainTotal = Math.max(0, totalMonthly - paidTotal);

    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;">💰 Aylık Sabit Gider Özeti</div>
          <span class="badge">${mk}</span>
        </div>
        <div class="grid-3">
          <div class="macro-box"><div class="macro-lbl">Toplam</div><div class="macro-val">${totalMonthly.toLocaleString("tr-TR")} ₺</div></div>
          <div class="macro-box"><div class="macro-lbl">Ödenen</div><div class="macro-val" style="color:#6ee7b7;">${paidTotal.toLocaleString("tr-TR")} ₺</div></div>
          <div class="macro-box"><div class="macro-lbl">Kalan</div><div class="macro-val" style="color:#fcd34d;">${remainTotal.toLocaleString("tr-TR")} ₺</div></div>
        </div>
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
