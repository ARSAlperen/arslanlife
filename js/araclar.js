import { renderIlacDolabiHtml, registerIlacHooks } from "./ilac.js?v=9.86.0";
import {
  state, saveLocal, todayISO, formatShortDate, profileDisplayName, escapeHtml
} from "./state.js?v=9.86.0";
import { pushSharedToCloud } from "./firebase.js?v=9.86.0";
import { tarayiciKur, tarayiciHtml, fotografKucult } from "./tarayici.js?v=9.86.0";
import { showToast, shareViaWhatsApp } from "./ui.js?v=9.86.0";
import { araclar, aracBul, parkOku, parkYaz, parkFoto, parkFotoYaz } from "./arac.js?v=9.86.0";
import { kararHtml, kararBagla, kararKancasi } from "./karar.js?v=9.86.0";
import { jzMatrisHtml, jzKancaKur } from "./jarvis-zeka.js?v=9.86.0";

// ================= STATE =================
let currentToolsTab = "bilgi"; // "bilgi" | "park" | "tarayici" | "cark"

// ================= 1. HIZLI ARAÇLAR MODAL =================
tarayiciKur(() => { if (currentToolsTab === "tarayici" && !document.getElementById("toolsModal")?.classList.contains("hidden")) renderToolsModal(); });
export function openToolsModal(tab = "bilgi") {
  registerIlacHooks({ onChange: renderToolsModal });
  currentToolsTab = ["bilgi", "ilac", "park", "tarayici", "cark"].includes(tab) ? tab : "bilgi";
  if (tab === "cark") carkSubTab = "cark";
  document.getElementById("toolsModal")?.classList.remove("hidden");
  renderToolsModal();
}

export function closeToolsModal() {
  document.getElementById("toolsModal")?.classList.add("hidden");
}

export function setToolsTab(tab) {
  currentToolsTab = ["bilgi", "ilac", "park", "tarayici", "cark"].includes(tab) ? tab : "bilgi";
  renderToolsModal();
}

// --- Hızlı Bilgi Kartları (IBAN, Adres, Plaka, Kan Grubu vb.) ---
function activeQuickCards() {
  return (state.shared.quickCards || []).filter(c => !c.deleted);
}

let duzenlenenKart = null;
function kartSayaci() { try { return JSON.parse(localStorage.getItem("arslanlife_kart_sayac") || "{}"); } catch { return {}; } }
export function editQuickCard(id) {
  duzenlenenKart = id || null;
  renderToolsModal();
  if (id) document.getElementById("qcLabelInput")?.scrollIntoView({ block: "center", behavior: "smooth" });
}
// Omuzdan bakan görmesin: IBAN'ın yalnız son dört hanesi yazar, kopyalayınca tamamı gider.
const ibanMi = (c) => /^TR\d{24}$/i.test(String(c.value || "").replace(/\s/g, ""));
const kartYazisi = (c) => ibanMi(c) ? `TR •••• ${c.value.replace(/\s/g, "").slice(-4)}` : c.value;

export function addQuickCard() {
  const label = (document.getElementById("qcLabelInput")?.value || "").trim();
  const value = (document.getElementById("qcValueInput")?.value || "").trim();
  const cat = document.getElementById("qcCatSelect")?.value || "Genel";
  if (!label || !value) {
    showToast("Başlık ve bilgi değeri gerekli.", { type: "error" });
    return;
  }
  if (!Array.isArray(state.shared.quickCards)) state.shared.quickCards = [];
  const now = Date.now(), eski = activeQuickCards().find(c => c.id === duzenlenenKart);
  if (eski) Object.assign(eski, { label, value, cat, updatedAt: now });
  else state.shared.quickCards.unshift({ id: now, updatedAt: now, label, value, cat, deleted: false });
  duzenlenenKart = null;
  saveLocal();
  pushSharedToCloud();
  renderToolsModal();
  showToast(eski ? `"${label}" güncellendi.` : `⚡ "${label}" hızlı bilgi kartına eklendi!`, { type: "success" });
}
export function copyQuickCard(id) {
  const card = activeQuickCards().find(c => c.id === id);
  if (!card) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(card.value)
      .then(() => {
        // Çok kopyalanan kart üste çıkar. Sıra bu telefona özeldir, liste dokunur dokunmaz yer değiştirmez.
        const n = kartSayaci();
        n[card.id] = (n[card.id] || 0) + 1;
        localStorage.setItem("arslanlife_kart_sayac", JSON.stringify(n));
        showToast(`📋 "${card.label}" kopyalandı!`, { type: "success" });
      })
      .catch(() => showToast("Kopyalanamadı.", { type: "error" }));
  }
}

export function deleteQuickCard(id) {
  const card = activeQuickCards().find(c => c.id === id);
  if (!card) return;
  card.deleted = true;
  card.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderToolsModal();
  showToast(`"${card.label}" silindi`, {
    undoLabel: "Geri Al",
    onUndo: () => {
      card.deleted = false;
      card.updatedAt = Date.now();
      saveLocal();
      pushSharedToCloud();
      renderToolsModal();
    }
  });
}

// --- Arabayı Nereye Park Ettim? ---
let parkArac = "";
const parkId = () => aracBul(parkArac)?.id || "a1";
export function parkAc(id) { parkArac = id; openToolsModal("park"); }
export function parkSec(id) { parkArac = id; renderToolsModal(); }
export function saveParkingPinGPS() {
  const id = parkId(), note = (document.getElementById("parkNoteInput")?.value || "").trim();
  const yaz = (yer, soz) => { parkYaz(id, { lat: null, lng: null, ...yer, note, savedAt: Date.now(), by: profileDisplayName() }); renderToolsModal(); showToast(soz, { type: "success" }); };
  const konumsuz = () => (note || parkFoto(id) ? yaz({}, `Konum alınamadı, ${note ? "notun" : "fotoğrafın"} kaydedildi.`) : showToast("Konum alınamadı. Kat ve sütunu yazıp tekrar dene.", { type: "error" }));
  if (!navigator.geolocation) { konumsuz(); return; }
  showToast("📍 Konum alınıyor...");
  navigator.geolocation.getCurrentPosition(
    (p) => yaz({ lat: Number(p.coords.latitude.toFixed(6)), lng: Number(p.coords.longitude.toFixed(6)) }, "🚗 Park yeri kaydedildi."),
    konumsuz, { enableHighAccuracy: true, timeout: 10000 });
}
export async function parkFotoSec(inp) {
  const f = inp?.files?.[0], id = parkId();
  if (!f) return;
  try {
    const r = await fotografKucult(f, 900, 0.7);
    if (!parkFotoYaz(id, `data:${r.mimeType || "image/jpeg"};base64,${r.base64}`)) throw new Error("dolu");
    // Fotoğraf çekmek de park kaydıdır; konum ayrıca istenir.
    if (!parkOku(id)) saveParkingPinGPS();
    renderToolsModal();
  } catch { showToast("Fotoğraf kaydedilemedi.", { type: "error" }); }
}
export function clearParkingPin() {
  parkYaz(parkId(), null);
  renderToolsModal();
  showToast("🚗 Park kaydı temizlendi.", { type: "success" });
}

// --- Çark Alt Sekmeleri: Aktivite | 60 Sn Turnuva (2.1) | Fiş & Hesap Çarkı (3.9) ---
let carkSubTab = "cark"; // "cark" | "turnuva" | "hesap"
let bracketItems = [];
let bracketRound = [];
let bracketNext = [];
let bracketPairIdx = 0;
let bracketWinner = "";
let bracketTimerSec = 60;
let bracketTimerId = null;

let billTotal = "";
let billTipPct = 0;
let billSplitCount = 2;

export function setCarkSubTab(sub) {
  carkSubTab = ["cark", "turnuva", "hesap", "matris"].includes(sub) ? sub : "cark";
  renderToolsModal();
}

function stopBracketTimer() {
  if (bracketTimerId) {
    clearInterval(bracketTimerId);
    bracketTimerId = null;
  }
}

export function startCoupleBracket(preset = "film") {
  stopBracketTimer();
  let pool = [];
  if (preset === "film") {
    const films = [...(state.films || []), ...(state.partnerFilms || [])]
      .filter(f => f && !f.deleted && f.status === "izleyecegim")
      .map(f => f.title).filter(Boolean);
    pool = [...new Set(films)];
    const fallback = ["Inception", "Interstellar", "Dune 2", "The Grand Budapest Hotel", "Parasite", "Knives Out", "La La Land", "Whiplash"];
    while (pool.length < 8) {
      const f = fallback.shift();
      if (f && !pool.includes(f)) pool.push(f);
      else break;
    }
  } else if (preset === "mekan") {
    const places = (state.places || []).filter(p => p && !p.deleted).map(p => p.name).filter(Boolean);
    pool = [...new Set(places)];
    const fallback = ["İtalyan / Pizza", "Sushi / Uzak Doğu", "Burger & Patates", "Ocakbaşı / Kebap", "Kahve & Tatlı", "Evde Makarna + Film", "Balık & Meze", "Brunch / Kahvaltı"];
    while (pool.length < 8) {
      const f = fallback.shift();
      if (f && !pool.includes(f)) pool.push(f);
      else break;
    }
  } else {
    const raw = (document.getElementById("bracketCustomInput")?.value || "").trim();
    pool = raw.split(/[,\n]+/).map(x => x.trim()).filter(Boolean);
    if (pool.length < 4) {
      showToast("En az 4 seçenek yaz (virgülle ayır).", { type: "error" });
      return;
    }
  }
  // Shuffle and take power-of-2 (8 or 4)
  pool = pool.sort(() => Math.random() - 0.5).slice(0, pool.length >= 8 ? 8 : 4);
  bracketItems = pool;
  bracketRound = [...pool];
  bracketNext = [];
  bracketPairIdx = 0;
  bracketWinner = "";
  bracketTimerSec = 60;
  bracketTimerId = setInterval(() => {
    bracketTimerSec--;
    const el = document.getElementById("bracketTimerBadge");
    if (el) el.textContent = `⏱️ ${bracketTimerSec} sn`;
    if (bracketTimerSec <= 0) {
      stopBracketTimer();
      if (!bracketWinner && bracketRound.length) {
        const pick = bracketRound[Math.floor(Math.random() * bracketRound.length)];
        bracketWinner = pick + " (Süre doldu — otomatik şampiyon!)";
        renderToolsModal();
      }
    }
  }, 1000);
  renderToolsModal();
}

export function pickBracketChoice(side) {
  if (bracketWinner || !bracketRound.length) return;
  const a = bracketRound[bracketPairIdx * 2];
  const b = bracketRound[bracketPairIdx * 2 + 1];
  const chosen = side === 0 ? a : b;
  if (!chosen) return;
  bracketNext.push(chosen);
  bracketPairIdx++;
  if (bracketPairIdx * 2 >= bracketRound.length) {
    if (bracketNext.length === 1) {
      bracketWinner = bracketNext[0];
      stopBracketTimer();
      showToast(`🏆 Kazanan: ${bracketWinner}!`, { type: "success" });
    } else {
      bracketRound = [...bracketNext];
      bracketNext = [];
      bracketPairIdx = 0;
    }
  }
  renderToolsModal();
}

export function resetCoupleBracket() {
  stopBracketTimer();
  bracketItems = [];
  bracketRound = [];
  bracketNext = [];
  bracketWinner = "";
  renderToolsModal();
}

// --- Fiş Bölücü + Hesabı Kim Öder Çarkı (3.9) ---
export function updateBillSplitField(field, val) {
  if (field === "total") billTotal = val;
  if (field === "tip") billTipPct = Number(val) || 0;
  if (field === "count") billSplitCount = Math.max(1, Math.min(30, Number(val) || 2));
  const outEl = document.getElementById("billSplitOutput");
  if (outEl) outEl.innerHTML = computeBillSplitSummaryHtml();
}

function computeBillSplitSummaryHtml() {
  const tot = parseFloat(String(billTotal || "").replace(",", ".")) || 0;
  const grand = tot * (1 + (Number(billTipPct) || 0) / 100);
  const per = billSplitCount > 0 ? grand / billSplitCount : 0;
  if (!tot) return `<span class="muted" style="font-size:12px;">Toplam tutarı gir, kişi başı pay anında hesaplansın.</span>`;
  return `
    <div style="display:flex;justify-content:space-between;align-items:baseline;">
      <span class="muted" style="font-size:12px;">Toplam (${billTipPct ? `%${billTipPct} bahşiş dahil` : "bahşişsiz"}): <b>${grand.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺</b></span>
      <span style="font-size:18px;font-weight:800;color:#6ee7b7;">${per.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺ / kişi</span>
    </div>`;
}

export function shareBillSplitWhatsApp() {
  const tot = parseFloat(String(billTotal || "").replace(",", ".")) || 0;
  if (!tot) { showToast("Önce fiş toplamını gir.", { type: "error" }); return; }
  const grand = tot * (1 + (Number(billTipPct) || 0) / 100);
  const per = grand / Math.max(1, billSplitCount);
  const msg = `🧾 Hesap Özeti\n• Toplam: ${grand.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺${billTipPct ? ` (%${billTipPct} bahşiş dahil)` : ""}\n• Kişi Sayısı: ${billSplitCount}\n• Kişi Başı: ${per.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺`;
  shareViaWhatsApp(msg);
}

function renderToolsModal() {
  const box = document.getElementById("toolsModalBody");
  if (!box) return;

  const baslik = document.getElementById("toolsModalTitle");
  if (baslik) baslik.textContent = currentToolsTab === "cark" ? "🎲 Karar ver" : "🧰 Hızlı Araçlar";
  const tabsHtml = `
    <div class="tab-bar" style="margin-bottom:12px;overflow-x:auto;flex-wrap:nowrap;-webkit-overflow-scrolling:touch;">
      <button class="tab-btn ${currentToolsTab === "bilgi" ? "active" : ""}" style="white-space:nowrap;" onclick="setToolsTab('bilgi')">⚡ Bilgi</button>
      <button class="tab-btn ${currentToolsTab === "ilac" ? "active" : ""}" style="white-space:nowrap;" onclick="setToolsTab('ilac')">💊 İlaçlar</button>
      <button class="tab-btn ${currentToolsTab === "park" ? "active" : ""}" style="white-space:nowrap;" onclick="setToolsTab('park')">🚗 Park</button>
      <button class="tab-btn ${currentToolsTab === "tarayici" ? "active" : ""}" style="white-space:nowrap;" onclick="setToolsTab('tarayici')">✨ Tarayıcı</button>
      <button class="tab-btn ${currentToolsTab === "cark" ? "active" : ""}" style="white-space:nowrap;" onclick="setToolsTab('cark')">🎲 Çark</button>
    </div>`;

  if (currentToolsTab === "bilgi") {
    const sayac = kartSayaci(), cards = activeQuickCards().sort((a, b) => (sayac[b.id] || 0) - (sayac[a.id] || 0));
    const duz = cards.find(c => c.id === duzenlenenKart);
    const catIcon = (c) => c === "IBAN" ? "🏦" : c === "Adres" ? "🏠" : c === "Araç" ? "🚗" : c === "Sağlık" ? "🩺" : "⚡";
    box.innerHTML = tabsHtml + `
      <div class="muted" style="font-size:12px;margin-bottom:8px;">IBAN, kargo adresi, plaka, kan grubu gibi sık aranan bilgileri tek dokunuşla kopyala.</div>
      ${cards.map(c => `
        <div class="list-item" data-kayit="kart-${c.id}" style="align-items:center;">
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;font-size:13px;">${catIcon(c.cat)} ${escapeHtml(c.label)}</div>
            <div class="muted" style="font-size:12px;word-break:break-all;margin-top:2px;">${escapeHtml(kartYazisi(c))}</div>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;">
            <button class="btn btn-xs btn-cyan" onclick="copyQuickCard(${c.id})">📋</button>
            <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editQuickCard(${c.id})">✏️</button>
            <button class="btn btn-xs btn-danger" onclick="deleteQuickCard(${c.id})">✕</button>
          </div>
        </div>`).join("") || `<div class="muted" style="margin:10px 0;">Henüz hızlı bilgi kartı eklenmedi.</div>`}
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);">
        <div class="row" style="margin-bottom:6px;"><div style="font-weight:700;font-size:12.5px;">${duz ? "✏️ Kartı düzenle" : "+ Yeni Bilgi Ekle"}</div>${duz ? `<button class="btn btn-xs btn-ghost" onclick="editQuickCard()">Vazgeç</button>` : ""}</div>
        <div class="grid-2" style="gap:6px;margin-bottom:6px;">
          <input id="qcLabelInput" placeholder="Başlık (örn: Alperen IBAN)" value="${escapeHtml(duz?.label || "")}" style="margin:0;font-size:12.5px;" />
          <select id="qcCatSelect" style="margin:0;font-size:12.5px;">
            ${[["IBAN", "🏦 IBAN"], ["Adres", "🏠 Adres"], ["Araç", "🚗 Araç"], ["Sağlık", "🩺 Sağlık / Kan"], ["Genel", "⚡ Genel"]].map(([v, ad]) => `<option value="${v}" ${duz?.cat === v ? "selected" : ""}>${ad}</option>`).join("")}
          </select>
        </div>
        <input id="qcValueInput" placeholder="Değer (TR..., plaka, tam adres...)" value="${escapeHtml(duz?.value || "")}" style="margin-bottom:6px;font-size:12.5px;" />
        <button class="btn btn-sm btn-purple" style="width:100%;" onclick="addQuickCard()">Kaydet</button>
      </div>`;
  } else if (currentToolsTab === "ilac") {
    box.innerHTML = tabsHtml + renderIlacDolabiHtml();
  } else if (currentToolsTab === "park") {
    const id = parkId(), pin = parkOku(id), foto = parkFoto(id), arabalar = araclar();
    const elapsedTxt = pin?.savedAt ? (() => {
      const mins = Math.max(0, Math.round((Date.now() - pin.savedAt) / 60000));
      if (mins < 60) return `${mins} dk önce`;
      const hrs = Math.floor(mins / 60);
      return `${hrs} sa ${mins % 60} dk önce`;
    })() : "";

    box.innerHTML = tabsHtml + `
      ${arabalar.length > 1 ? `<div class="chip-row" style="margin-bottom:10px;">${arabalar.map(a => `<div class="chip ${a.id === id ? "active" : ""}" onclick="parkSec('${a.id}')">🚗 ${escapeHtml(a.ad)}</div>`).join("")}</div>` : ""}
      ${pin ? `
        <div class="card" style="border-color:rgba(16,185,129,0.45);background:rgba(16,185,129,0.10);margin-bottom:10px;">
          <div style="font-weight:800;font-size:15px;color:#6ee7b7;">🚗 ${escapeHtml(aracBul(id)?.ad || "Araba")} burada</div>
          <div class="muted" style="font-size:12px;margin-top:3px;">${escapeHtml(pin.by || "")} • ${elapsedTxt}</div>
          ${pin.note ? `<div style="font-size:13.5px;font-weight:600;margin-top:6px;">📌 ${escapeHtml(pin.note)}</div>` : ""}
          ${pin.lat != null && pin.lng != null ? `
            <div class="grid-2" style="gap:6px;margin-top:10px;">
              <a href="https://maps.apple.com/?daddr=${pin.lat},${pin.lng}&dirflg=w" target="_blank" class="btn btn-sm btn-cyan">🍎 Apple Maps Yürü</a>
              <a href="https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}&travelmode=walking" target="_blank" class="btn btn-sm btn-ghost">🗺️ Google Maps</a>
            </div>` : ""}
          ${foto ? `<img src="${foto}" alt="Park yeri" style="display:block;width:100%;max-height:260px;object-fit:cover;border-radius:12px;margin-top:10px;" />` : ""}
          <button class="btn btn-xs btn-ghost" style="width:100%;margin-top:8px;" onclick="clearParkingPin()">✓ Arabaya Döndüm (Temizle)</button>
        </div>` : `<div class="muted" style="font-size:12px;margin-bottom:10px;">AVM, havalimanı veya sokakta park ettiğinde tek dokunuşla GPS + kat/sütun bilgisini kaydet.</div>`}
      <input id="parkNoteInput" placeholder="Kat / Sütun / Yakın yer (örn: -2. Kat, Mavi C4)" style="font-size:13px;margin-bottom:8px;" />
      <button class="btn btn-green" style="width:100%;" onclick="saveParkingPinGPS()">📍 Şu anki konumu kaydet</button>
      <label class="btn btn-ghost" style="width:100%;margin-top:8px;text-align:center;cursor:pointer;">📷 ${foto ? "Fotoğrafı değiştir" : "Sütunun fotoğrafını çek"}<input type="file" accept="image/*" capture="environment" style="display:none;" onchange="parkFotoSec(this)" /></label>
      <div class="muted" style="font-size:12px;margin-top:6px;">Konum ve not ikinizde de görünür. Fotoğraf yalnız bu telefonda kalır.</div>`;
  } else if (currentToolsTab === "tarayici") {
    box.innerHTML = tabsHtml + tarayiciHtml();
  } else {
    const subBar = `<button class="btn btn-xs btn-ghost" style="margin-bottom:10px;" onclick="setCarkSubTab('cark')">‹ Çark</button>`;

    if (carkSubTab === "turnuva") {
      const roundName = bracketRound.length === 8 ? "Çeyrek Final" : bracketRound.length === 4 ? "Yarı Final" : "FİNAL";
      const optA = bracketRound[bracketPairIdx * 2];
      const optB = bracketRound[bracketPairIdx * 2 + 1];
      box.innerHTML = subBar + `
        <div class="muted" style="font-size:12px;margin-bottom:8px;">Kararsız kaldığınızda 8 seçenekli hızlı eleme turnuvası! 60 saniyede kazananı seçin.</div>
        ${!bracketRound.length && !bracketWinner ? `
          <div class="grid-2" style="gap:8px;margin-bottom:10px;">
            <button class="btn btn-purple btn-sm" onclick="startCoupleBracket('film')">🎬 Film/Dizi Turnuvası</button>
            <button class="btn btn-cyan btn-sm" onclick="startCoupleBracket('mekan')">🍽️ Yemek/Mekan</button>
          </div>
          <textarea id="bracketCustomInput" rows="2" placeholder="Veya kendi seçeneklerini virgülle yaz (4-8 adet)..." style="width:100%;font-size:12.5px;margin-bottom:6px;"></textarea>
          <button class="btn btn-ghost btn-sm" style="width:100%;" onclick="startCoupleBracket('custom')">🏆 Özel Turnuva Başlat</button>
        ` : bracketWinner ? `
          <div style="padding:18px 14px;border-radius:16px;text-align:center;background:linear-gradient(135deg,rgba(245,158,11,0.22),rgba(139,92,246,0.18));border:1px solid rgba(245,158,11,0.5);margin-bottom:10px;">
            <div style="font-size:28px;margin-bottom:4px;">🏆</div>
            <div style="font-size:12px;color:#fcd34d;font-weight:700;">ŞAMPİYON</div>
            <div style="font-size:18px;font-weight:800;margin-top:4px;">${escapeHtml(bracketWinner)}</div>
          </div>
          <button class="btn btn-purple btn-sm" style="width:100%;" onclick="resetCoupleBracket()">🔄 Yeni Turnuva</button>
        ` : `
          <div class="row" style="margin-bottom:8px;">
            <span class="badge purple">${roundName} • Maç ${bracketPairIdx + 1}/${bracketRound.length / 2}</span>
            <span id="bracketTimerBadge" class="badge amber">⏱️ ${bracketTimerSec} sn</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
            <button class="btn btn-cyan" style="min-height:84px;white-space:normal;line-height:1.3;font-size:13.5px;" onclick="pickBracketChoice(0)">${escapeHtml(optA || "")}</button>
            <button class="btn btn-purple" style="min-height:84px;white-space:normal;line-height:1.3;font-size:13.5px;" onclick="pickBracketChoice(1)">${escapeHtml(optB || "")}</button>
          </div>
          <button class="btn btn-xs btn-ghost" style="width:100%;" onclick="resetCoupleBracket()">✕ İptal Et</button>
        `}`;
    } else if (carkSubTab === "hesap") {
      box.innerHTML = subBar + `
        <div style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid var(--border);margin-bottom:12px;">
          <div style="font-weight:700;font-size:13px;margin-bottom:6px;">🧾 Hızlı Fiş Bölücü</div>
          <div style="display:grid;grid-template-columns:1.2fr 0.8fr 0.8fr;gap:6px;margin-bottom:8px;">
            <input type="number" inputmode="decimal" placeholder="Toplam ₺" value="${escapeHtml(billTotal)}" oninput="updateBillSplitField('total', this.value)" style="margin:0;font-size:12.5px;" />
            <input type="number" placeholder="Bahşiş %" value="${billTipPct || ""}" oninput="updateBillSplitField('tip', this.value)" style="margin:0;font-size:12.5px;" />
            <input type="number" min="1" placeholder="Kişi" value="${billSplitCount}" oninput="updateBillSplitField('count', this.value)" style="margin:0;font-size:12.5px;" />
          </div>
          <div id="billSplitOutput" style="margin-bottom:8px;">${computeBillSplitSummaryHtml()}</div>
          <button class="btn btn-xs btn-green" style="width:100%;" onclick="shareBillSplitWhatsApp()">📤 WhatsApp'ta Paylaş</button>
        </div>
`;
    } else if (carkSubTab === "matris") {
      jzKancaKur({ araclarCiz: renderToolsModal });
      box.innerHTML = subBar + jzMatrisHtml();
    } else {
      kararKancasi(() => { if (currentToolsTab === "cark" && carkSubTab === "cark") renderToolsModal(); });
      box.innerHTML = kararHtml();
      kararBagla();
    }
  }
}
