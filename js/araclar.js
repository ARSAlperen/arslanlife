import { renderIlacDolabiHtml, registerIlacHooks } from "./ilac.js?v=8.12.0";
import { renderMerakAkisiHtml, registerMerakHooks } from "./merak.js?v=8.12.0";
import {
  state, saveLocal, todayISO, formatShortDate, profileDisplayName, escapeHtml
} from "./state.js?v=8.12.0";
import { pushSharedToCloud } from "./firebase.js?v=8.12.0";
import { callGemini } from "./gemini.js?v=8.12.0";
import { getWeeklyStats, getWeeklyStreak } from "./spor.js?v=8.12.0";
import { getDayNutrition } from "./beslenme.js?v=8.12.0";
import { getPendingTasks } from "./liste.js?v=8.12.0";
import { getUpcomingEvAlerts } from "./ev.js?v=8.12.0";
import { getUpcomingEventAlerts } from "./etkinlik.js?v=8.12.0";
import { showToast, shareViaWhatsApp } from "./ui.js?v=8.12.0";

function compressPhotoToBase64(file, maxDim = 1024, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("img failed"));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const r = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * r);
          height = Math.round(height * r);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve({ base64: dataUrl.split(",")[1], mimeType: "image/jpeg" });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// ================= STATE =================
let currentToolsTab = "bilgi"; // "bilgi" | "park" | "tarayici" | "cark"
let wheelCat = "Tümü";
let wheelResult = "";
let wheelSpinning = false;

const DEFAULT_ACTIVITIES = [
  { text: "Birlikte 20 dakikalık yeni bir tatlı veya kahve tarifi dene", cat: "Evde" },
  { text: "PS5'te 2 kişilik Co-op (Split Fiction / It Takes Two / Overcooked) 1 bölüm oyna", cat: "Eğlence" },
  { text: "Telefonları evde bırakıp mahallede 30 dk yürüyüşe çık", cat: "Dışarıda" },
  { text: "Galeriden eski tatil fotoğraflarını açıp en iyi 10 kareyi seç", cat: "Evde" },
  { text: "Birbirinize sırayla 3'er tane 'bunu kesin seversin' şarkısı dinletin", cat: "Eğlence" },
  { text: "Geleceğe (1 yıl sonrasına) ortak bir Zaman Kapsülü mesajı yazın", cat: "Evde" },
  { text: "Bir sonraki hafta sonu veya tatil için 30 dk rota & otel keşfi yapın", cat: "Eğlence" },
  { text: "İzleme listesinden 1 kısa belgesel veya 40 dk'lık tek bölüm izleyin", cat: "Eğlence" },
  { text: "Yakındaki hiç gitmediğiniz bir kahveciye yürüyüp yeni bir kahve deneyin", cat: "Dışarıda" },
  { text: "15 dk birlikte esneme / mobilite yapıp sıcak çay demleyin", cat: "Evde" },
  { text: "Birlikte 15 dk evin en dağınık köşesini müzik açarak toplayıp ferahlayın", cat: "Evde" },
  { text: "Arabaya atlayıp 20 dk'lık gece sürüşü + manzara molası yapın", cat: "Dışarıda" }
];
let scannerMode = "dolap"; // "dolap" | "urun" | "sozlesme"
let scannerImageBase64 = null;
let scannerImageMime = "image/jpeg";
let scannerBusy = false;
let scannerResult = "";

let coachMessages = []; // { role: "user" | "ai", text: string }
let coachBusy = false;

let reportMonthOffset = 0; // 0 = current month, -1 = previous month

// ================= 1. HIZLI ARAÇLAR MODAL =================
export function openToolsModal(tab = "bilgi") {
  registerIlacHooks({ onChange: renderToolsModal });
  registerMerakHooks({ onChange: renderToolsModal });
  currentToolsTab = ["bilgi", "ilac", "merak", "park", "tarayici", "cark"].includes(tab) ? tab : "bilgi";
  document.getElementById("toolsModal")?.classList.remove("hidden");
  renderToolsModal();
}

export function closeToolsModal() {
  document.getElementById("toolsModal")?.classList.add("hidden");
}

export function setToolsTab(tab) {
  currentToolsTab = ["bilgi", "ilac", "merak", "park", "tarayici", "cark"].includes(tab) ? tab : "bilgi";
  renderToolsModal();
}

export function setWheelCat(c) {
  wheelCat = c || "Tümü";
  renderToolsModal();
}

export function addCustomActivity() {
  const inp = document.getElementById("wheelCustomInput");
  const txt = (inp?.value || "").trim();
  if (!txt) return;
  if (!Array.isArray(state.shared.customActivities)) state.shared.customActivities = [];
  state.shared.customActivities.unshift(txt);
  if (inp) inp.value = "";
  saveLocal();
  pushSharedToCloud();
  renderToolsModal();
  showToast("🎲 Yeni aktivite çarka eklendi!", { type: "success" });
}

export function spinActivityWheel() {
  if (wheelSpinning) return;
  const customs = (state.shared.customActivities || []).map(t => ({ text: t, cat: "Özel" }));
  const pool = [...customs, ...DEFAULT_ACTIVITIES].filter(a => wheelCat === "Tümü" || a.cat === wheelCat || a.cat === "Özel");
  if (!pool.length) return;
  wheelSpinning = true;
  let ticks = 0;
  const iv = setInterval(() => {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    wheelResult = pick.text;
    renderToolsModal();
    ticks++;
    if (ticks >= 7) {
      clearInterval(iv);
      wheelSpinning = false;
      renderToolsModal();
    }
  }, 85);
}

export async function suggestAiWheelIdea() {
  if (!state.config?.geminiKey) {
    spinActivityWheel();
    return;
  }
  wheelSpinning = true;
  wheelResult = "🤖 İkinize özel taze bir fikir düşünülüyor...";
  renderToolsModal();
  try {
    const hr = new Date().getHours();
    const timeLabel = hr < 12 ? "sabah" : (hr < 18 ? "öğleden sonra" : "akşam");
    const res = await callGemini([{ text: `Alperen ve Zeynep çifti şu an (${timeLabel}) evde biraz sıkıldı. Ekran başında pasif kalmadan 30-45 dakikada yapabilecekleri 1 tane yaratıcı, eğlenceli ve 0 TL maliyetli aktivite fikri ver. Sadece 1-2 kısa cümle Türkçe yaz.` }], false);
    wheelResult = (typeof res === "string" && res.trim()) ? res.trim() : DEFAULT_ACTIVITIES[0].text;
  } catch {
    wheelResult = DEFAULT_ACTIVITIES[Math.floor(Math.random() * DEFAULT_ACTIVITIES.length)].text;
  } finally {
    wheelSpinning = false;
    renderToolsModal();
  }
}

// --- Hızlı Bilgi Kartları (IBAN, Adres, Plaka, Kan Grubu vb.) ---
function activeQuickCards() {
  return (state.shared.quickCards || []).filter(c => !c.deleted);
}

export function addQuickCard() {
  const label = (document.getElementById("qcLabelInput")?.value || "").trim();
  const value = (document.getElementById("qcValueInput")?.value || "").trim();
  const cat = document.getElementById("qcCatSelect")?.value || "Genel";
  if (!label || !value) {
    showToast("Başlık ve bilgi değeri gerekli.", { type: "error" });
    return;
  }
  if (!Array.isArray(state.shared.quickCards)) state.shared.quickCards = [];
  const now = Date.now();
  state.shared.quickCards.unshift({ id: now, updatedAt: now, label, value, cat, deleted: false });
  saveLocal();
  pushSharedToCloud();
  renderToolsModal();
  showToast(`⚡ "${label}" hızlı bilgi kartına eklendi!`, { type: "success" });
}

export function copyQuickCard(id) {
  const card = activeQuickCards().find(c => c.id === id);
  if (!card) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(card.value)
      .then(() => showToast(`📋 "${card.label}" kopyalandı!`, { type: "success" }))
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
export function saveParkingPinGPS() {
  const note = (document.getElementById("parkNoteInput")?.value || "").trim();
  if (!navigator.geolocation) {
    showToast("Bu cihazda GPS desteklenmiyor, sadece kat/sütun notu kaydedildi.", { type: "info" });
    state.shared.parkingPin = {
      lat: null, lng: null, note: note || "Park notu", savedAt: Date.now(), by: profileDisplayName()
    };
    saveLocal();
    pushSharedToCloud();
    renderToolsModal();
    return;
  }
  showToast("📍 GPS konumu alınıyor...", { type: "info" });
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      state.shared.parkingPin = {
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
        note,
        savedAt: Date.now(),
        by: profileDisplayName()
      };
      saveLocal();
      pushSharedToCloud();
      renderToolsModal();
      showToast("🚗 Park konumu kaydedildi!", { type: "success" });
    },
    () => {
      if (note) {
        state.shared.parkingPin = {
          lat: null, lng: null, note, savedAt: Date.now(), by: profileDisplayName()
        };
        saveLocal();
        pushSharedToCloud();
        renderToolsModal();
        showToast("GPS alınamadı ama park notun kaydedildi 🚗", { type: "info" });
      } else {
        showToast("Konum izni alınamadı. Kat/sütun notu yazıp tekrar deneyebilirsin.", { type: "error" });
      }
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

export function clearParkingPin() {
  state.shared.parkingPin = null;
  saveLocal();
  pushSharedToCloud();
  renderToolsModal();
  showToast("🚗 Park kaydı temizlendi.", { type: "success" });
}

// --- 3'lü Akıllı AI Tarayıcı (Dolap Tarifi / Ürün Danışmanı / Sözleşme Riski) ---
export function setScannerMode(m) {
  scannerMode = ["dolap", "urun", "sozlesme", "secondhand"].includes(m) ? m : "dolap";
  scannerResult = "";
  renderToolsModal();
}

export async function handleScannerPhoto(inputEl) {
  const file = inputEl?.files?.[0];
  if (!file) return;
  try {
    const res = await compressPhotoToBase64(file, 1024, 0.8);
    scannerImageBase64 = res.base64;
    scannerImageMime = res.mimeType || "image/jpeg";
    renderToolsModal();
    showToast("📸 Fotoğraf yüklendi, Analiz Et'e basabilirsin.", { type: "success" });
  } catch {
    showToast("Fotoğraf işlenemedi.", { type: "error" });
  }
}

export function clearScannerPhoto() {
  scannerImageBase64 = null;
  renderToolsModal();
}

export async function runSmartScanner() {
  if (scannerBusy) return;
  if (!state.config?.geminiKey) {
    showToast("AI Tarayıcı için Ayarlar'dan Gemini API anahtarını ekle.", { type: "error" });
    return;
  }
  const textNote = (document.getElementById("scannerTextInput")?.value || "").trim();
  if (!scannerImageBase64 && !textNote) {
    showToast("Fotoğraf ekle veya kısa bir metin/ürün adı yaz.", { type: "error" });
    return;
  }

  scannerBusy = true;
  scannerResult = "⏳ Gemini analiz ediyor...";
  renderToolsModal();

  try {
    let promptText = "";
    if (scannerMode === "dolap") {
      const { totals } = getDayNutrition(todayISO());
      const remKcal = Math.max(0, (state.spor?.nutrition?.targets?.kcal || 2200) - (totals?.kcal || 0));
      const remProt = Math.max(0, (state.spor?.nutrition?.targets?.protein || 150) - (totals?.protein || 0));
      promptText = `Türkçe, pratik ve net yanıt ver. Fotoğraftaki buzdolabı/tezgah malzemelerine${textNote ? ` ve şu nota ("${textNote}")` : ""} bakarak 15-20 dakikada yapılabilecek 2 pratik yemek tarifi öner. Kullanıcının bugün kalan tahmini hedefi: ~${remKcal} kcal ve ~${remProt}g protein. Her tarif için: Adı, tahmini kcal/protein, kısa yapılış (3-4 adım).`;
    } else if (scannerMode === "urun") {
      promptText = `Türkçe, objektif ve tüketici dostu bir satın alma danışmanı gibi yanıt ver. ${textNote ? `Ürün / fiyat notu: "${textNote}". ` : ""}Fotoğraftaki veya yazılan ürünü değerlendir: 1) Bu fiyata değer mi? (Kısa karar), 2) Bilinen kronik sorunları veya dikkat edilecek noktalar, 3) Aynı/yakın bütçede daha iyi olabilecek 2 güçlü alternatif. Kısa ve net maddeler kullan.`;
    } else if (scannerMode === "secondhand") {
      promptText = `Türkçe, yüksek satış potansiyelli bir 2. el ilan asistanı gibi yanıt ver (Sahibinden / Dolap / Gardrops için). ${textNote ? `Kullanıcı notu/durum: "${textNote}". ` : ""}Fotoğraftaki ürünü tanı ve doğrudan kopyalanıp yapıştırılacak formatta şunu üret:
📌 İLAN BAŞLIĞI: (Dikkat çekici, anahtar kelimeli, max 60 karakter)
💰 TAHMİNİ TR 2. EL FİYAT BANDI: (Hızlı satılık – Piyasa – Temiz/Kutulu TL aralığı)
📝 İLAN AÇIKLAMASI: (Güven veren, net, 4-5 maddelik özellik & durum açıklaması + kargo/elden teslim notu)`;
    } else {
      promptText = `Türkçe, sade ve dikkatli bir sözleşme/politika risk tarayıcısı gibi yanıt ver (hukuki tavsiye değil, pratik ön inceleme). ${textNote ? `Metin / bağlam: "${textNote}". ` : ""}Bu belgedeki veya metindeki tüketicinin aleyhine olabilecek en kritik 3 gizli maddeyi/riski (iptal cezası, otomatik yenileme, depozito, garanti istisnası vb.) sade Türkçe ile maddeler halinde özetle.`;
    }

    const parts = [{ text: promptText }];
    if (scannerImageBase64) {
      parts.push({ inlineData: { mimeType: scannerImageMime, data: scannerImageBase64 } });
    }
    const res = await callGemini(parts, false);
    scannerResult = (typeof res === "string" && res.trim()) ? res.trim() : "Yanıt alınamadı.";
  } catch (e) {
    scannerResult = "⚠️ Analiz sırasında hata oluştu: " + (e.message || "bağlantı hatası");
  } finally {
    scannerBusy = false;
    renderToolsModal();
  }
}

export function copyScannerResult() {
  if (!scannerResult) return;
  navigator.clipboard?.writeText(scannerResult).then(() => {
    showToast("📋 Sonuç kopyalandı! Sahibinden / Dolap'a yapıştırabilirsin.", { type: "success" });
  }).catch(() => showToast("Kopyalanamadı.", { type: "error" }));
}

// --- Çark Alt Sekmeleri: Aktivite | 60 Sn Turnuva (2.1) | Fiş & Hesap Çarkı (3.9) ---
let carkSubTab = "aktivite"; // "aktivite" | "turnuva" | "hesap"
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
let billWheelMode = "💳 Hesabı Öder";
let billWheelWinner = "";
let billWheelSpinning = false;

export function setCarkSubTab(sub) {
  carkSubTab = ["aktivite", "turnuva", "hesap"].includes(sub) ? sub : "aktivite";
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
      .filter(f => f && !f.deleted && f.status !== "watched")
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

export function setBillWheelMode(m) {
  billWheelMode = m || "💳 Hesabı Öder";
  renderToolsModal();
}

export function addBillWheelPerson() {
  const inp = document.getElementById("billWheelPersonInput");
  const name = (inp?.value || "").trim();
  if (!name) return;
  if (!Array.isArray(state.shared.billWheelPeople)) state.shared.billWheelPeople = ["Alperen", "Zeynep"];
  if (!state.shared.billWheelPeople.includes(name)) {
    state.shared.billWheelPeople.push(name);
    pushSharedToCloud();
  }
  if (inp) inp.value = "";
  renderToolsModal();
}

export function removeBillWheelPerson(encodedName) {
  const name = decodeURIComponent(encodedName);
  state.shared.billWheelPeople = (state.shared.billWheelPeople || []).filter(p => p !== name);
  if (!state.shared.billWheelPeople.length) state.shared.billWheelPeople = ["Alperen", "Zeynep"];
  pushSharedToCloud();
  renderToolsModal();
}

export function spinBillWheel() {
  const people = (state.shared.billWheelPeople || []).filter(Boolean);
  if (people.length < 2) {
    showToast("Çark için en az 2 kişi ekle!", { type: "error" });
    return;
  }
  if (billWheelSpinning) return;
  billWheelSpinning = true;
  let ticks = 0;
  const iv = setInterval(() => {
    billWheelWinner = people[Math.floor(Math.random() * people.length)];
    renderToolsModal();
    ticks++;
    if (ticks >= 12) {
      clearInterval(iv);
      billWheelSpinning = false;
      renderToolsModal();
      showToast(`🎉 ${billWheelWinner} → ${billWheelMode}!`, { type: "success" });
    }
  }, 85);
}

function renderToolsModal() {
  const box = document.getElementById("toolsModalBody");
  if (!box) return;

  const tabsHtml = `
    <div class="tab-bar" style="margin-bottom:12px;overflow-x:auto;flex-wrap:nowrap;-webkit-overflow-scrolling:touch;">
      <button class="tab-btn ${currentToolsTab === "bilgi" ? "active" : ""}" style="white-space:nowrap;" onclick="setToolsTab('bilgi')">⚡ Bilgi</button>
      <button class="tab-btn ${currentToolsTab === "ilac" ? "active" : ""}" style="white-space:nowrap;" onclick="setToolsTab('ilac')">💊 İlaçlar</button>
      <button class="tab-btn ${currentToolsTab === "merak" ? "active" : ""}" style="white-space:nowrap;" onclick="setToolsTab('merak')">🧠 Merak</button>
      <button class="tab-btn ${currentToolsTab === "park" ? "active" : ""}" style="white-space:nowrap;" onclick="setToolsTab('park')">🚗 Park</button>
      <button class="tab-btn ${currentToolsTab === "tarayici" ? "active" : ""}" style="white-space:nowrap;" onclick="setToolsTab('tarayici')">✨ Tarayıcı</button>
      <button class="tab-btn ${currentToolsTab === "cark" ? "active" : ""}" style="white-space:nowrap;" onclick="setToolsTab('cark')">🎲 Çark</button>
    </div>`;

  if (currentToolsTab === "bilgi") {
    const cards = activeQuickCards();
    const catIcon = (c) => c === "IBAN" ? "🏦" : c === "Adres" ? "🏠" : c === "Araç" ? "🚗" : c === "Sağlık" ? "🩺" : "⚡";
    box.innerHTML = tabsHtml + `
      <div class="muted" style="font-size:11.5px;margin-bottom:8px;">IBAN, kargo adresi, plaka, kan grubu gibi sık aranan bilgileri tek dokunuşla kopyala.</div>
      ${cards.map(c => `
        <div class="list-item" style="align-items:center;">
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;font-size:13px;">${catIcon(c.cat)} ${escapeHtml(c.label)}</div>
            <div class="muted" style="font-size:12px;word-break:break-all;margin-top:2px;">${escapeHtml(c.value)}</div>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0;">
            <button class="btn btn-xs btn-cyan" onclick="copyQuickCard(${c.id})">📋</button>
            <button class="btn btn-xs btn-danger" onclick="deleteQuickCard(${c.id})">✕</button>
          </div>
        </div>`).join("") || `<div class="muted" style="margin:10px 0;">Henüz hızlı bilgi kartı eklenmedi.</div>`}
      <div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);">
        <div style="font-weight:700;font-size:12.5px;margin-bottom:6px;">+ Yeni Bilgi Ekle</div>
        <div class="grid-2" style="gap:6px;margin-bottom:6px;">
          <input id="qcLabelInput" placeholder="Başlık (örn: Alperen IBAN)" style="margin:0;font-size:12.5px;" />
          <select id="qcCatSelect" style="margin:0;font-size:12.5px;">
            <option value="IBAN">🏦 IBAN</option>
            <option value="Adres">🏠 Adres</option>
            <option value="Araç">🚗 Araç</option>
            <option value="Sağlık">🩺 Sağlık / Kan</option>
            <option value="Genel">⚡ Genel</option>
          </select>
        </div>
        <input id="qcValueInput" placeholder="Değer (TR..., plaka, tam adres...)" style="margin-bottom:6px;font-size:12.5px;" />
        <button class="btn btn-sm btn-purple" style="width:100%;" onclick="addQuickCard()">Kaydet</button>
      </div>`;
  } else if (currentToolsTab === "ilac") {
    box.innerHTML = tabsHtml + renderIlacDolabiHtml();
  } else if (currentToolsTab === "merak") {
    box.innerHTML = tabsHtml + renderMerakAkisiHtml();
  } else if (currentToolsTab === "park") {
    const pin = state.shared.parkingPin;
    const elapsedTxt = pin?.savedAt ? (() => {
      const mins = Math.max(0, Math.round((Date.now() - pin.savedAt) / 60000));
      if (mins < 60) return `${mins} dk önce`;
      const hrs = Math.floor(mins / 60);
      return `${hrs} sa ${mins % 60} dk önce`;
    })() : "";

    box.innerHTML = tabsHtml + `
      ${pin ? `
        <div class="card" style="border-color:rgba(16,185,129,0.45);background:rgba(16,185,129,0.10);margin-bottom:10px;">
          <div style="font-weight:800;font-size:15px;color:#6ee7b7;">🚗 Araba Kayıtlı!</div>
          <div class="muted" style="font-size:12px;margin-top:3px;">${escapeHtml(pin.by || "")} • ${elapsedTxt}</div>
          ${pin.note ? `<div style="font-size:13.5px;font-weight:600;margin-top:6px;">📌 ${escapeHtml(pin.note)}</div>` : ""}
          ${pin.lat != null && pin.lng != null ? `
            <div class="grid-2" style="gap:6px;margin-top:10px;">
              <a href="https://maps.apple.com/?daddr=${pin.lat},${pin.lng}&dirflg=w" target="_blank" class="btn btn-sm btn-cyan">🍎 Apple Maps Yürü</a>
              <a href="https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}&travelmode=walking" target="_blank" class="btn btn-sm btn-ghost">🗺️ Google Maps</a>
            </div>` : ""}
          <button class="btn btn-xs btn-ghost" style="width:100%;margin-top:8px;" onclick="clearParkingPin()">✓ Arabaya Döndüm (Temizle)</button>
        </div>` : `<div class="muted" style="font-size:12px;margin-bottom:10px;">AVM, havalimanı veya sokakta park ettiğinde tek dokunuşla GPS + kat/sütun bilgisini kaydet.</div>`}
      <input id="parkNoteInput" placeholder="Kat / Sütun / Yakın yer (örn: -2. Kat, Mavi C4)" style="font-size:13px;margin-bottom:8px;" />
      <button class="btn btn-green" style="width:100%;" onclick="saveParkingPinGPS()">📍 Şu Anki Park Konumunu Kaydet</button>`;
  } else if (currentToolsTab === "tarayici") {
    const modeDesc = scannerMode === "dolap"
      ? "Buzdolabının fotoğrafını çek; bugünkü kalan kalori/protein hedefine göre 15 dk'lık 2 tarif al."
      : scannerMode === "urun"
        ? "Ürün fotoğrafı veya adı + fiyatını yaz; kronik sorunu var mı, daha iyi 2 alternatif ne hemen öğren."
        : scannerMode === "secondhand"
          ? "Satacağın eşyanın fotoğrafını çek; Sahibinden/Dolap için başlık, açıklama ve TR 2. el fiyat bandını anında yazsın."
          : "Kira, otel iptal politikası veya sözleşme fotoğrafı/metni at; gizli 3 riskli maddeyi yakalasın.";
    const placeholder = scannerMode === "dolap"
      ? "Opsiyonel not (örn: airfryer var, acı sevmiyorum)..."
      : scannerMode === "urun"
        ? "Örn: Dyson V15 24.000 TL değer mi? (veya foto çek)"
        : scannerMode === "secondhand"
          ? "Opsiyonel durum notu (örn: kutusu var, 6 ay kullanıldı, çiziksiz)..."
          : "Sözleşme maddesini yapıştır veya fotoğrafını çek...";
    box.innerHTML = tabsHtml + `
      <div class="chip-row" style="margin-bottom:8px;">
        <div class="chip ${scannerMode === "dolap" ? "active" : ""}" onclick="setScannerMode('dolap')">🥗 Dolap Tarifi</div>
        <div class="chip ${scannerMode === "urun" ? "active" : ""}" onclick="setScannerMode('urun')">⚖️ Ürün Danışmanı</div>
        <div class="chip ${scannerMode === "secondhand" ? "active" : ""}" onclick="setScannerMode('secondhand')">🏷️ 2. El İlan</div>
        <div class="chip ${scannerMode === "sozlesme" ? "active" : ""}" onclick="setScannerMode('sozlesme')">📄 Sözleşme Riski</div>
      </div>
      <div class="muted" style="font-size:11.5px;margin-bottom:8px;">${modeDesc}</div>
      <div class="row" style="gap:6px;margin-bottom:8px;">
        <label class="btn btn-sm btn-cyan" style="flex:1;text-align:center;cursor:pointer;">
          📸 ${scannerImageBase64 ? "Fotoğraf Hazır ✓" : "Fotoğraf Çek / Seç"}
          <input type="file" accept="image/*" style="display:none;" onchange="handleScannerPhoto(this)" />
        </label>
        ${scannerImageBase64 ? `<button class="btn btn-sm btn-ghost" onclick="clearScannerPhoto()">✕</button>` : ""}
      </div>
      <textarea id="scannerTextInput" rows="2" placeholder="${placeholder}" style="width:100%;font-size:13px;margin-bottom:8px;"></textarea>
      <button class="btn btn-purple" style="width:100%;" ${scannerBusy ? "disabled" : ""} onclick="runSmartScanner()">
        ${scannerBusy ? "⏳ Analiz Ediliyor..." : "✨ AI ile Analiz Et"}
      </button>
      ${scannerResult ? `
        <div style="margin-top:10px;padding:10px 12px;border-radius:12px;background:rgba(139,92,246,0.10);border:1px solid rgba(139,92,246,0.35);font-size:12.5px;line-height:1.5;white-space:pre-wrap;">${escapeHtml(scannerResult)}</div>
        <button class="btn btn-xs btn-cyan" style="width:100%;margin-top:6px;" onclick="copyScannerResult()">📋 Sonucu Kopyala</button>` : ""}`;
  } else {
    const subBar = `
      <div class="chip-row" style="margin-bottom:10px;">
        <div class="chip ${carkSubTab === "aktivite" ? "active" : ""}" onclick="setCarkSubTab('aktivite')">🎡 Aktivite</div>
        <div class="chip ${carkSubTab === "turnuva" ? "active" : ""}" onclick="setCarkSubTab('turnuva')">🏆 60 Sn Turnuva</div>
        <div class="chip ${carkSubTab === "hesap" ? "active" : ""}" onclick="setCarkSubTab('hesap')">🧾 Fiş & Hesap</div>
      </div>`;

    if (carkSubTab === "turnuva") {
      const roundName = bracketRound.length === 8 ? "Çeyrek Final" : bracketRound.length === 4 ? "Yarı Final" : "FİNAL";
      const optA = bracketRound[bracketPairIdx * 2];
      const optB = bracketRound[bracketPairIdx * 2 + 1];
      box.innerHTML = tabsHtml + subBar + `
        <div class="muted" style="font-size:11.5px;margin-bottom:8px;">Kararsız kaldığınızda 8 seçenekli hızlı eleme turnuvası! 60 saniyede kazananı seçin.</div>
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
      const people = state.shared.billWheelPeople || ["Alperen", "Zeynep"];
      const modes = ["💳 Hesabı Öder", "☕ Kahve Alır", "🍰 Tatlı Ismarlar"];
      box.innerHTML = tabsHtml + subBar + `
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

        <div style="padding:10px;border-radius:12px;background:rgba(139,92,246,0.08);border:1px solid rgba(139,92,246,0.3);">
          <div style="font-weight:700;font-size:13px;margin-bottom:6px;">🎰 Hesabı Kim Öder / Kahve Çarkı</div>
          <div class="chip-row" style="margin-bottom:8px;">
            ${modes.map(m => `<div class="chip ${billWheelMode === m ? "active" : ""}" onclick="setBillWheelMode('${m}')">${m}</div>`).join("")}
          </div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
            ${people.map(p => `<span class="pill" style="font-size:11.5px;background:rgba(255,255,255,0.07);">${escapeHtml(p)} <span style="cursor:pointer;color:#fca5a5;margin-left:3px;" onclick="removeBillWheelPerson('${encodeURIComponent(p)}')">✕</span></span>`).join("")}
          </div>
          <div class="row" style="gap:6px;margin-bottom:10px;">
            <input id="billWheelPersonInput" placeholder="Kişi adı ekle (örn: Mehmet)..." style="margin:0;flex:1;font-size:12.5px;" onkeydown="if(event.key==='Enter')addBillWheelPerson()" />
            <button class="btn btn-xs btn-ghost" onclick="addBillWheelPerson()">+ Ekle</button>
          </div>
          <div style="min-height:58px;display:flex;align-items:center;justify-content:center;text-align:center;padding:10px;border-radius:12px;background:rgba(15,23,42,0.55);margin-bottom:8px;font-size:15px;font-weight:800;color:#fcd34d;">
            ${billWheelWinner ? `🎯 ${escapeHtml(billWheelWinner)} — ${escapeHtml(billWheelMode)}!` : "Çarkı çevir, şanslı kişi belirlensin!"}
          </div>
          <button class="btn btn-purple btn-sm" style="width:100%;" ${billWheelSpinning ? "disabled" : ""} onclick="spinBillWheel()">🎰 Çarkı Çevir</button>
        </div>`;
    } else {
      const cats = ["Tümü", "Evde", "Eğlence", "Dışarıda"];
      const customCnt = (state.shared.customActivities || []).length;
      box.innerHTML = tabsHtml + subBar + `
        <div class="muted" style="font-size:11.5px;margin-bottom:8px;">Evde sıkıldığında 30–60 dakikalık sıfır zahmetli ortak aktivite çarkı.</div>
        <div class="chip-row" style="margin-bottom:10px;">
          ${cats.map(c => `<div class="chip ${wheelCat === c ? "active" : ""}" onclick="setWheelCat('${c}')">${c}</div>`).join("")}
        </div>
        <div style="min-height:84px;display:flex;align-items:center;justify-content:center;text-align:center;padding:14px;border-radius:14px;background:linear-gradient(135deg,rgba(139,92,246,0.16),rgba(34,211,238,0.12));border:1px solid rgba(139,92,246,0.4);margin-bottom:10px;font-size:14.5px;font-weight:700;line-height:1.4;">
          ${wheelResult ? escapeHtml(wheelResult) : "🎲 Çarkı çevir, 30 dakikalık fikrin gelsin!"}
        </div>
        <div class="grid-2" style="gap:8px;margin-bottom:12px;">
          <button class="btn btn-purple" ${wheelSpinning ? "disabled" : ""} onclick="spinActivityWheel()">🎲 Çarkı Çevir</button>
          <button class="btn btn-cyan" ${wheelSpinning ? "disabled" : ""} onclick="suggestAiWheelIdea()">✨ AI Fikir</button>
        </div>
        <div class="row" style="gap:6px;">
          <input id="wheelCustomInput" placeholder="Kendi aktivite fikrini ekle..." style="margin:0;flex:1;font-size:12.5px;" onkeydown="if(event.key==='Enter')addCustomActivity()" />
          <button class="btn btn-sm btn-ghost" onclick="addCustomActivity()">+ Ekle</button>
        </div>
        ${customCnt ? `<div class="muted" style="font-size:11px;margin-top:6px;">Havuzda kendi eklediğin ${customCnt} özel fikir de var.</div>` : ""}`;
    }
  }
}

// ================= 2. BAĞLAM BİLEN ARSLANLIFE KOÇ SOHBETİ =================
function buildLiveCoachContext() {
  const ws = getWeeklyStats();
  const st = getWeeklyStreak();
  const { totals } = getDayNutrition(todayISO());
  const ym = todayISO().slice(0, 7);
  const monthSpend = (state.shared.expenses || [])
    .filter(e => !e.deleted && (e.date || "").startsWith(ym))
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const pendingShared = getPendingTasks().slice(0, 6).map(t => t.text);
  const pendingPersonal = (state.personalTasks || []).filter(t => !t.done).slice(0, 6).map(t => t.text);
  const alerts = [...getUpcomingEvAlerts(), ...getUpcomingEventAlerts()].slice(0, 5).map(a => `${a.title} (${a.badge})`);
  return {
    user: profileDisplayName(),
    today: todayISO(),
    gymThisWeek: `${ws.total}/${ws.targetTotal}`,
    gymStreakWeeks: st.streak,
    nutritionToday: {
      kcal: Math.round(totals?.kcal || 0),
      targetKcal: state.spor?.nutrition?.targets?.kcal || 2200,
      protein: Math.round(totals?.protein || 0),
      targetProtein: state.spor?.nutrition?.targets?.protein || 150,
      waterMl: totals?.waterMl || 0
    },
    monthSpendTL: Math.round(monthSpend),
    pendingSharedTasks: pendingShared,
    pendingPersonalTasks: pendingPersonal,
    upcomingAlerts: alerts
  };
}

export function openCoachModal() {
  document.getElementById("coachModal")?.classList.remove("hidden");
  renderCoachModal();
}

export function closeCoachModal() {
  document.getElementById("coachModal")?.classList.add("hidden");
}

export function clearCoachChat() {
  coachMessages = [];
  renderCoachModal();
}

export async function sendCoachMessage(presetText = "") {
  if (coachBusy) return;
  const inp = document.getElementById("coachInput");
  const text = (presetText || inp?.value || "").trim();
  if (!text) return;
  if (!state.config?.geminiKey) {
    showToast("AI Koç için Ayarlar'dan Gemini API anahtarını ekle.", { type: "error" });
    return;
  }
  if (inp) inp.value = "";
  coachMessages.push({ role: "user", text });
  coachBusy = true;
  renderCoachModal();

  try {
    const ctx = buildLiveCoachContext();
    const recentHistory = coachMessages.slice(-6).map(m => `${m.role === "user" ? "Kullanıcı" : "Koç"}: ${m.text}`).join("\n");
    const prompt = `Sen ArslanLife kişisel yaşam koçusun. Kullanıcıyla samimi, kısa, aksiyon odaklı ve yargılamayan bir Türkçe ile konuş (en fazla 6-8 satır).
Kullanıcının CANLI güncel verileri: ${JSON.stringify(ctx)}
Son sohbet akışı:
${recentHistory}
Koç olarak doğrudan, somut ve veriye dayalı yanıt ver.`;
    const res = await callGemini([{ text: prompt }], false);
    coachMessages.push({ role: "ai", text: (typeof res === "string" && res.trim()) ? res.trim() : "Şu an yanıt üretemedim." });
  } catch (e) {
    coachMessages.push({ role: "ai", text: "⚠️ Bağlantı hatası: " + (e.message || "tekrar dene") });
  } finally {
    coachBusy = false;
    renderCoachModal();
  }
}

function renderCoachModal() {
  const box = document.getElementById("coachModalBody");
  if (!box) return;
  const starters = [
    "Bu haftayı nasıl toparlayayım?",
    "Kalan makroma göre akşam ne yiyeyim?",
    "Bugün en kritik 2 adımım ne olsun?"
  ];
  box.innerHTML = `
    <div class="muted" style="font-size:11.5px;margin-bottom:8px;">Son 7 gün spor, beslenme, bütçe ve görev verilerini canlı okuyarak sana özel öneri verir.</div>
    ${!coachMessages.length ? `
      <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px;">
        ${starters.map(s => `<button class="btn btn-sm btn-ghost" style="text-align:left;" data-q="${escapeHtml(s)}" onclick="sendCoachMessage(this.dataset.q)">💬 ${escapeHtml(s)}</button>`).join("")}
      </div>` : `
      <div style="max-height:46vh;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:10px;padding-right:2px;">
        ${coachMessages.map(m => `
          <div style="align-self:${m.role === "user" ? "flex-end" : "flex-start"};max-width:90%;padding:8px 11px;border-radius:12px;font-size:12.5px;line-height:1.45;white-space:pre-wrap;background:${m.role === "user" ? "rgba(59,130,246,0.28)" : "rgba(255,255,255,0.06)"};border:1px solid ${m.role === "user" ? "rgba(59,130,246,0.45)" : "rgba(255,255,255,0.1)"};">
            ${escapeHtml(m.text)}
          </div>`).join("")}
        ${coachBusy ? `<div class="muted" style="font-size:12px;">🤖 Düşünüyor...</div>` : ""}
      </div>`}
    <div class="row" style="gap:6px;">
      <input id="coachInput" placeholder="Koça bir şey sor..." style="margin:0;flex:1;font-size:13px;" onkeydown="if(event.key==='Enter')sendCoachMessage()" />
      <button class="btn btn-sm btn-purple" ${coachBusy ? "disabled" : ""} onclick="sendCoachMessage()">Gönder</button>
    </div>
    ${coachMessages.length ? `<button class="btn btn-xs btn-ghost" style="margin-top:8px;width:100%;" onclick="clearCoachChat()">Sohbeti Temizle</button>` : ""}`;
}

// ================= 3. AYLIK ARSLANLIFE KARNESİ =================
function computeMonthlyReport(offset = 0) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + offset);
  const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const label = d.toLocaleDateString("tr-TR", { month: "long", year: "numeric" });

  const workouts = (state.spor?.history || []).filter(w => (w.date || "").startsWith(ym));
  const totalVolKg = workouts.reduce((sum, w) => {
    const sets = w.exercises ? w.exercises.flatMap(ex => ex.sets || []) : [];
    return sum + sets.reduce((s2, st) => s2 + ((Number(st.kg) || 0) * (Number(st.reps) || 0)), 0);
  }, 0);

  const nutDays = Object.entries(state.spor?.nutrition?.days || {}).filter(([k]) => k.startsWith(ym));
  const avgWaterL = nutDays.length
    ? (nutDays.reduce((s, [, v]) => s + (Number(v.waterMl) || 0), 0) / nutDays.length / 1000).toFixed(1)
    : "0.0";

  const expenses = (state.shared.expenses || []).filter(e => !e.deleted && (e.date || "").startsWith(ym));
  const totalSpend = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  const watchedFilms = (state.film?.list || []).filter(f => f.status === "watched" && (f.updatedAt || 0) >= d.getTime()).length;
  const visitedPlaces = (state.shared.places || []).filter(p => !p.deleted && p.status !== "wishlist").length;
  const streak = getWeeklyStreak().streak;

  return { ym, label, workoutCount: workouts.length, totalVolKg: Math.round(totalVolKg), avgWaterL, totalSpend: Math.round(totalSpend), expenseCount: expenses.length, watchedFilms, visitedPlaces, streak };
}

export function openMonthlyReportModal(offset = 0) {
  reportMonthOffset = offset;
  document.getElementById("monthlyReportModal")?.classList.remove("hidden");
  renderMonthlyReportModal();
}

export function closeMonthlyReportModal() {
  document.getElementById("monthlyReportModal")?.classList.add("hidden");
}

export function setMonthlyReportOffset(offset) {
  reportMonthOffset = offset;
  renderMonthlyReportModal();
}

export function shareMonthlyReportWhatsApp() {
  const r = computeMonthlyReport(reportMonthOffset);
  const txt = `📈 ArslanLife ${r.label} Karnesi\n\n🏋️ Spor: ${r.workoutCount} antrenman • ${r.totalVolKg.toLocaleString("tr-TR")} kg hacim (🔥 ${r.streak} hf seri)\n💧 Ortalama Su: ${r.avgWaterL} L/gün\n💸 Toplam Harcama: ${r.totalSpend.toLocaleString("tr-TR")} ₺ (${r.expenseCount} işlem)\n🎬 İzlenen Film: ${r.watchedFilms} • 📍 Toplam Keşfedilen Mekan: ${r.visitedPlaces}`;
  shareViaWhatsApp(txt);
}

function renderMonthlyReportModal() {
  const box = document.getElementById("monthlyReportBody");
  if (!box) return;
  const r = computeMonthlyReport(reportMonthOffset);
  box.innerHTML = `
    <div class="chip-row" style="margin-bottom:10px;">
      <div class="chip ${reportMonthOffset === 0 ? "active" : ""}" onclick="setMonthlyReportOffset(0)">Bu Ay</div>
      <div class="chip ${reportMonthOffset === -1 ? "active" : ""}" onclick="setMonthlyReportOffset(-1)">Geçen Ay</div>
    </div>
    <div style="text-align:center;margin-bottom:12px;">
      <div style="font-size:17px;font-weight:800;text-transform:capitalize;">📈 ${escapeHtml(r.label)} Karnesi</div>
      <div class="muted" style="font-size:11.5px;">${escapeHtml(profileDisplayName())} • ArslanLife Ay Özeti</div>
    </div>
    <div class="grid-2" style="gap:8px;margin-bottom:12px;">
      <div class="card" style="margin:0;padding:10px;text-align:center;">
        <div style="font-size:20px;font-weight:800;color:#6ee7b7;">${r.workoutCount}</div>
        <div class="muted" style="font-size:11px;">🏋️ Antrenman${r.streak ? ` (🔥 ${r.streak} hf)` : ""}</div>
      </div>
      <div class="card" style="margin:0;padding:10px;text-align:center;">
        <div style="font-size:20px;font-weight:800;color:#67e8f9;">${r.totalVolKg.toLocaleString("tr-TR")} kg</div>
        <div class="muted" style="font-size:11px;">💪 Toplam Tonaj</div>
      </div>
      <div class="card" style="margin:0;padding:10px;text-align:center;">
        <div style="font-size:20px;font-weight:800;color:#fda4af;">${r.totalSpend.toLocaleString("tr-TR")} ₺</div>
        <div class="muted" style="font-size:11px;">💸 Harcama (${r.expenseCount} işlem)</div>
      </div>
      <div class="card" style="margin:0;padding:10px;text-align:center;">
        <div style="font-size:20px;font-weight:800;color:#c4b5fd;">${r.avgWaterL} L</div>
        <div class="muted" style="font-size:11px;">💧 Günlük Ort. Su</div>
      </div>
    </div>
    <div class="card" style="margin:0 0 12px;padding:10px 12px;font-size:12.5px;">
      🎬 Bu ay puanlanan/izlenen film: <b>${r.watchedFilms}</b> • 📍 Toplam keşfedilen mekan: <b>${r.visitedPlaces}</b>
    </div>
    <button class="btn btn-green" style="width:100%;" onclick="shareMonthlyReportWhatsApp()">💬 WhatsApp'tan Zeynep'le Paylaş</button>`;
}
