import {
  state, ASSIGNEES, saveLocal, todayISO, formatShortDate, daysUntil, escapeHtml
} from "./state.js?v=8.52.0";
import { pushSharedToCloud } from "./firebase.js?v=8.52.0";
import { showToast, fetchWithTimeout, shareViaWhatsApp, sadeYazi, WA_ICON_SVG } from "./ui.js?v=8.52.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.52.0";

let currentSeyahatTab = "plan"; // "plan" | "valiz" | "doviz"
let selectedTripId = null;
let showNewTripForm = false;
let duzenlenenGezi = null;
let packingOwner = "İkimiz";
let smartPackBusy = false;
let smartPackPreview = null; // { tripId, summary, items: [{text, who, cat}] }

// Live currency state
let fxRates = null; // base: TRY
let fxUpdatedAt = "";
let fxAmount = 100;
let fxFrom = "EUR";
let fxTo = "TRY";

const PACKING_TEMPLATES = [
  { text: "Pasaport & Kimlik", who: "İkimiz", cat: "Belgeler" },
  { text: "Uçuş & Otel Çıktısı / PDF", who: "İkimiz", cat: "Belgeler" },
  { text: "Telefon Şarjı & Powerbank", who: "İkimiz", cat: "Elektronik" },
  { text: "Priz Dönüştürücü", who: "İkimiz", cat: "Elektronik" },
  { text: "Rahat Yürüyüş Ayakkabısı", who: "İkimiz", cat: "Kıyafet" },
  { text: "Günlük Kıyafet & İç Çamaşırı", who: "Alperen", cat: "Kıyafet" },
  { text: "Günlük Kıyafet & İç Çamaşırı", who: "Zeynep", cat: "Kıyafet" },
  { text: "Diş Fırçası, Güneş Kremi & İlaçlar", who: "İkimiz", cat: "Bakım" }
];

function activeTrips() {
  return (state.shared.trips || []).filter(t => !t.deleted);
}

function getSelectedTrip() {
  const list = activeTrips();
  if (!list.length) { selectedTripId = null; return null; }
  const found = list.find(t => t.id === selectedTripId);
  if (found) return found;
  selectedTripId = list[0].id;
  return list[0];
}

export function setSeyahatTab(tab) {
  currentSeyahatTab = tab;
  ["plan", "valiz", "doviz"].forEach(t => {
    document.getElementById("seyahatTab-" + t)?.classList.toggle("active", t === tab);
  });
  renderSeyahat();
  if (tab === "doviz" && !fxRates) fetchLiveRates();
}

export function selectTrip(id) {
  selectedTripId = Number(id);
  renderSeyahat();
}

export function toggleNewTripForm() {
  showNewTripForm = !showNewTripForm || !!duzenlenenGezi;
  duzenlenenGezi = null;
  renderSeyahat();
}

function geziFormuOku() {
  const oku = (id) => (document.getElementById(id)?.value || "").trim();
  const title = oku("tripTitleInput"), startDate = oku("tripStartInput") || todayISO(), endDate = oku("tripEndInput") || startDate;
  if (!title) { showToast("Seyahate bir ad ver.", { type: "error" }); return null; }
  if (endDate < startDate) { showToast("Bitiş tarihi başlangıçtan önce olamaz.", { type: "error" }); return null; }
  return { title, destination: oku("tripDestInput"), startDate, endDate, currency: oku("tripCurrSelect") || "EUR" };
}

export function createTrip() {
  const alanlar = geziFormuOku();
  if (!alanlar) return;
  const now = Date.now();
  const trip = {
    id: now, updatedAt: now, ...alanlar,
    bookings: [], // flights & hotels
    itinerary: [], // { id, day, time, text, done }
    packing: [] // { id, text, who, cat, done }
  };
  state.shared.trips.unshift(trip);
  selectedTripId = trip.id;
  showNewTripForm = false;
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

export function toggleTripEdit(id) {
  duzenlenenGezi = duzenlenenGezi === id ? null : id;
  showNewTripForm = !!duzenlenenGezi;
  renderSeyahat();
  if (showNewTripForm) document.getElementById("tripTitleInput")?.scrollIntoView({ block: "center", behavior: "smooth" });
}

export function saveTripEdit() {
  const trip = activeTrips().find(t => t.id === duzenlenenGezi);
  const alanlar = trip && geziFormuOku();
  if (!alanlar) return;
  Object.assign(trip, alanlar, { updatedAt: Date.now() });
  duzenlenenGezi = null;
  showNewTripForm = false;
  smartPackPreview = null;
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
  showToast("Seyahat güncellendi.", { type: "success" });
}

export function deleteTrip(id) {
  const t = state.shared.trips.find(x => x.id === id);
  if (!t) return;
  t.deleted = true;
  t.updatedAt = Date.now();
  selectedTripId = null;
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
  showToast(`"${t.title}" seyahati silindi.`, {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      t.deleted = false;
      t.updatedAt = Date.now();
      selectedTripId = t.id;
      saveLocal();
      pushSharedToCloud();
      renderSeyahat();
    }
  });
}

export function addTripBooking() {
  const trip = getSelectedTrip();
  if (!trip) return;
  const kind = document.getElementById("bkKind")?.value || "Uçuş";
  const title = (document.getElementById("bkTitle")?.value || "").trim();
  const code = (document.getElementById("bkCode")?.value || "").trim();
  const dateInfo = (document.getElementById("bkDate")?.value || "").trim();
  const note = (document.getElementById("bkNote")?.value || "").trim();
  if (!title) return;
  if (!Array.isArray(trip.bookings)) trip.bookings = [];
  trip.bookings.push({ id: Date.now(), kind, title, code, dateInfo, note });
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

export function deleteTripBooking(bkId) {
  const trip = getSelectedTrip();
  if (!trip) return;
  trip.bookings = (trip.bookings || []).filter(b => b.id !== bkId);
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

export function addItineraryItem() {
  const trip = getSelectedTrip();
  if (!trip) return;
  const day = Number(document.getElementById("itDayInput")?.value) || 1;
  const time = (document.getElementById("itTimeInput")?.value || "").trim();
  const text = (document.getElementById("itTextInput")?.value || "").trim();
  if (!text) return;
  if (!Array.isArray(trip.itinerary)) trip.itinerary = [];
  trip.itinerary.push({ id: Date.now(), day, time, text, done: false });
  trip.itinerary.sort((a, b) => (a.day - b.day) || (a.time || "").localeCompare(b.time || ""));
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

export function toggleItineraryItem(itemId) {
  const trip = getSelectedTrip();
  if (!trip) return;
  const it = (trip.itinerary || []).find(x => x.id === itemId);
  if (it) it.done = !it.done;
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

export function deleteItineraryItem(itemId) {
  const trip = getSelectedTrip();
  if (!trip) return;
  trip.itinerary = (trip.itinerary || []).filter(x => x.id !== itemId);
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

export function setPackingOwner(who) {
  packingOwner = who;
  renderSeyahat();
}

export function addPackingItem() {
  const trip = getSelectedTrip();
  if (!trip) return;
  const text = (document.getElementById("packTextInput")?.value || "").trim();
  const cat = document.getElementById("packCatSelect")?.value || "Kıyafet";
  if (!text) return;
  if (!Array.isArray(trip.packing)) trip.packing = [];
  trip.packing.unshift({ id: Date.now(), text, who: packingOwner, cat, done: false });
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

export function clearSmartPackingSuggestions() {
  smartPackPreview = null;
  renderSeyahat();
}

export function applySmartPackingSuggestions() {
  const trip = getSelectedTrip();
  if (!trip || !smartPackPreview || !Array.isArray(smartPackPreview.items)) return;
  if (!Array.isArray(trip.packing)) trip.packing = [];
  let added = 0;
  const base = Date.now();
  smartPackPreview.items.forEach((it, i) => {
    const exists = trip.packing.some(p => p.text.toLowerCase() === it.text.toLowerCase() && p.who === it.who);
    if (!exists) {
      trip.packing.push({ id: base + i, text: it.text, who: it.who || "İkimiz", cat: it.cat || "Kıyafet", done: false });
      added++;
    }
  });
  smartPackPreview = null;
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
  showToast(added ? `🧳 ${added} akıllı valiz maddesi eklendi!` : "Tüm önerilen maddeler zaten valizde.", { type: "success" });
}

// "Viyana & Prag" iki şehirdir. Şehir alanı boşsa gezinin adına bakılır; ad şehir değilse ("Bahar tatili") hava uydurulmaz.
function geziSehirleri(trip) {
  const yazili = (trip.destination || "").trim();
  return { kesin: !!yazili, adlar: (yazili || trip.title || "").split(/\s*(?:[,&/+;]|\s-\s|\s–\s|→|\sve\s)\s*/i).map(x => x.trim()).filter(x => x.length > 1).slice(0, 5) };
}
const gunKaydir = (iso, yil) => `${Number(iso.slice(0, 4)) + yil}${iso.slice(4) === "-02-29" ? "-02-28" : iso.slice(4)}`;
// Tahmin 16 gün ileriyi görür. Gezi daha uzaktaysa geçen yılın aynı günlerine bakılır.
async function sehirHavasi(ad, kesin, bas, son) {
  const al = async (u) => (await fetchWithTimeout(u, {}, 8000)).json();
  const loc = (await al(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(ad)}&count=1&language=tr&format=json`))?.results?.[0];
  if (!loc || (!kesin && !sadeYazi(ad).split(" ").includes(sadeYazi(loc.name).split(" ")[0]))) return null;
  const yer = `latitude=${loc.latitude}&longitude=${loc.longitude}&timezone=auto`;
  const topla = (g, sec, yagmur) => sec.length ? {
    ad: loc.name, min: Math.round(Math.min(...sec.map(i => g.temperature_2m_min[i]))), max: Math.round(Math.max(...sec.map(i => g.temperature_2m_max[i]))),
    yagisli: sec.filter(yagmur).length
  } : null;
  const t = (await al(`https://api.open-meteo.com/v1/forecast?${yer}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=16`))?.daily;
  const sec = (t?.time || []).map((g, i) => (g >= bas && g <= son && t.temperature_2m_min[i] != null ? i : -1)).filter(i => i >= 0);
  if (sec.length) return topla(t, sec, i => (t.precipitation_probability_max[i] || 0) >= 40);
  let y = -1;
  while (gunKaydir(son, y) >= todayISO()) y--;
  const a = (await al(`https://archive-api.open-meteo.com/v1/archive?${yer}&start_date=${gunKaydir(bas, y)}&end_date=${gunKaydir(son, y)}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum`))?.daily;
  const r = a && topla(a, a.time.map((_, i) => i).filter(i => a.temperature_2m_min[i] != null), i => (a.precipitation_sum[i] || 0) >= 1);
  return r && { ...r, gecen: true };
}

export async function generateSmartPackingList() {
  const trip = getSelectedTrip();
  if (!trip || smartPackBusy) return;
  const { adlar, kesin } = geziSehirleri(trip);
  smartPackBusy = true;
  renderSeyahat();

  let dayCount = 4;
  if (trip.startDate && trip.endDate) {
    const d1 = new Date(trip.startDate + "T00:00:00");
    const d2 = new Date(trip.endDate + "T00:00:00");
    const diff = Math.round((d2 - d1) / 86400000) + 1;
    if (diff >= 1 && diff <= 30) dayCount = diff;
  }

  const bas = trip.startDate || todayISO(), son = trip.endDate && trip.endDate >= bas ? trip.endDate : bas;
  const havalar = (await Promise.all(adlar.map(a => sehirHavasi(a, kesin, bas, son).catch(() => null)))).filter(Boolean);
  const minT = havalar.length ? Math.min(...havalar.map(h => h.min)) : null;
  const maxT = havalar.length ? Math.max(...havalar.map(h => h.max)) : null;
  const rainyDays = havalar.length ? Math.max(...havalar.map(h => h.yagisli)) : 0;
  const wxSummary = havalar.length
    ? `${havalar.map(h => `📍 ${h.ad} ${h.min}°/${h.max}°${h.yagisli ? ` 🌧️ ${h.yagisli} gün` : ""}`).join(" • ")} • ${dayCount} gün${havalar.some(h => h.gecen) ? " (geçen yıl bu tarihlerde)" : ""}`
    : `${trip.title} • ${dayCount} gün • ${kesin ? "hava bilgisi alınamadı" : "hava için ✏️ ile şehir ekle"}`;

  const items = [
    { text: `Tişört / Üst (${Math.min(dayCount + 1, 10)} adet)`, who: "Alperen", cat: "Kıyafet" },
    { text: `Tişört / Bluz (${Math.min(dayCount + 1, 10)} adet)`, who: "Zeynep", cat: "Kıyafet" },
    { text: `İç çamaşırı & çorap (${Math.min(dayCount + 2, 12)} adet)`, who: "Alperen", cat: "Kıyafet" },
    { text: `İç çamaşırı & çorap (${Math.min(dayCount + 2, 12)} adet)`, who: "Zeynep", cat: "Kıyafet" },
    { text: "Rahat yürüyüş ayakkabısı", who: "İkimiz", cat: "Kıyafet" },
    { text: "Kimlik / Pasaport & Biletler", who: "İkimiz", cat: "Belgeler" },
    { text: "Powerbank + iPhone şarj kablosu", who: "İkimiz", cat: "Elektronik" },
    { text: "Diş fırçası, bakım çantası & temel ilaçlar", who: "İkimiz", cat: "Bakım" }
  ];
  if (rainyDays > 0) {
    items.push({ text: "Katlanabilir şemsiye & yağmurluk", who: "İkimiz", cat: "Kıyafet" });
    items.push({ text: "Su geçirmez ayakkabı", who: "İkimiz", cat: "Kıyafet" });
  }
  if (minT != null && minT <= 12) {
    items.push({ text: "Kalın mont / katmanlı hırka", who: "Alperen", cat: "Kıyafet" });
    items.push({ text: "Kalın mont / atkı-bere", who: "Zeynep", cat: "Kıyafet" });
  }
  if (maxT != null && maxT >= 24) {
    items.push({ text: "Güneş kremi & güneş gözlüğü", who: "İkimiz", cat: "Bakım" });
    items.push({ text: "Şort / ince kıyafet & mayo", who: "İkimiz", cat: "Kıyafet" });
  }

  // Optional Gemini enrichment for destination-specific extras
  if (state.config?.geminiKey) {
    try {
      const prompt = `${wxSummary} seyahati için Alperen & Zeynep çiftine özel, standart kıyafetler dışında o şehre/hava durumuna özel 4 ekstra akıllı valiz maddesi öner (örn. priz dönüştürücü, müze kartı, termal içlik, termos vb.). SADECE JSON döndür: {"items":[{"text":"...","who":"İkimiz","cat":"Elektronik"}]}`;
      const raw = await callGemini([{ text: prompt }], true);
      const parsed = extractJsonObject(raw);
      const extras = Array.isArray(parsed?.items) ? parsed.items : [];
      extras.slice(0, 5).forEach(ex => {
        if (ex?.text) items.push({ text: String(ex.text), who: ex.who || "İkimiz", cat: ex.cat || "Belgeler" });
      });
    } catch {}
  }

  smartPackPreview = { tripId: trip.id, summary: wxSummary, items };
  smartPackBusy = false;
  renderSeyahat();
}

export function applyPackingTemplate() {
  const trip = getSelectedTrip();
  if (!trip) return;
  if (!Array.isArray(trip.packing)) trip.packing = [];
  const base = Date.now();
  PACKING_TEMPLATES.forEach((tpl, i) => {
    if (!trip.packing.some(p => p.text.toLowerCase() === tpl.text.toLowerCase() && p.who === tpl.who)) {
      trip.packing.push({ id: base + i, ...tpl, done: false });
    }
  });
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

export function togglePackingItem(itemId) {
  const trip = getSelectedTrip();
  if (!trip) return;
  const it = (trip.packing || []).find(x => x.id === itemId);
  if (it) it.done = !it.done;
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

export function deletePackingItem(itemId) {
  const trip = getSelectedTrip();
  if (!trip) return;
  trip.packing = (trip.packing || []).filter(x => x.id !== itemId);
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

// ===== CANLI DÖVİZ ÇEVİRİCİ =====
export async function fetchLiveRates(force = false) {
  try {
    const cachedRaw = localStorage.getItem("arslanlife_fx_cache");
    if (!force && cachedRaw) {
      const cached = JSON.parse(cachedRaw);
      if (Date.now() - cached.ts < 6 * 3600 * 1000 && cached.rates) {
        fxRates = cached.rates;
        fxUpdatedAt = cached.updatedAt || "Önbellek";
        renderSeyahat();
        return;
      }
    }
    const r = await fetchWithTimeout("https://open.er-api.com/v6/latest/TRY", {}, 10000);
    const data = await r.json();
    if (data && data.result === "success" && data.rates) {
      fxRates = data.rates;
      fxUpdatedAt = new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
      localStorage.setItem("arslanlife_fx_cache", JSON.stringify({ ts: Date.now(), rates: fxRates, updatedAt: fxUpdatedAt }));
    } else throw new Error("kur yok");
  } catch {
    // Uydurma kur gösterme: telefonda kayıtlı son kur varsa tarihiyle kullan, yoksa boş bırak.
    let son = null;
    try { son = JSON.parse(localStorage.getItem("arslanlife_fx_cache") || "null"); } catch {}
    fxRates = son?.rates || null;
    fxUpdatedAt = fxRates ? `${new Date(son.ts).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} kuru, çevrimdışı` : "kur alınamadı";
  }
  renderSeyahat();
}

export function updateFxAmountLive(val) {
  fxAmount = parseFloat(val) || 0;
  const resEl = document.getElementById("fxResultBox");
  if (resEl) resEl.textContent = fxSonucSozu();
}

export function updateFxCalc() {
  fxAmount = parseFloat(document.getElementById("fxAmountInput")?.value) || 0;
  fxFrom = document.getElementById("fxFromSelect")?.value || "EUR";
  fxTo = document.getElementById("fxToSelect")?.value || "TRY";
  renderSeyahat();
}

export function swapFxCurrencies() {
  const tmp = fxFrom;
  fxFrom = fxTo;
  fxTo = tmp;
  renderSeyahat();
}

function fxSonucSozu() {
  const sonuc = convertCurrency(fxAmount, fxFrom, fxTo);
  return sonuc == null ? "Kur bilgisi yok. İnternet gelince Yenile'ye bas." : `${fxAmount.toLocaleString("tr-TR")} ${fxFrom} = ${sonuc.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${fxTo}`;
}

function convertCurrency(amount, from, to) {
  if (from === to) return amount;
  if (!fxRates) return null;
  const rates = fxRates;
  const rFrom = rates[from] || 1;
  const rTo = rates[to] || 1;
  // base is TRY: 1 TRY = rFrom FROM -> amount FROM = amount / rFrom TRY -> * rTo TO
  return (amount / rFrom) * rTo;
}

function renderTripSelectorHtml(trips, current) {
  const duz = trips.find(t => t.id === duzenlenenGezi);
  const paralar = [["EUR", "EUR (€)"], ["USD", "USD ($)"], ["GBP", "GBP (£)"], ["TRY", "TRY (₺)"], ["CHF", "CHF"], ["JPY", "JPY (¥)"], ["CZK", "CZK (Kč)"], ["HUF", "HUF (Ft)"], ["PLN", "PLN (zł)"]];
  if (duz?.currency && !paralar.some(p => p[0] === duz.currency)) paralar.push([duz.currency, duz.currency]);
  return `
    <div class="card">
      <div class="row" style="margin-bottom:${trips.length || showNewTripForm ? '8px' : '0'};">
        <div style="font-weight:700;">✈️ Seyahatlerim (${trips.length})</div>
        <button class="btn btn-xs btn-green" onclick="toggleNewTripForm()">${showNewTripForm ? "Kapat" : "+ Yeni Seyahat"}</button>
      </div>
      ${showNewTripForm ? `
        <div class="section-box" style="margin-bottom:8px;">
          <input id="tripTitleInput" placeholder="Seyahat adı (örn. Viyana & Prag)" value="${escapeHtml(duz?.title || "")}" />
          <input id="tripDestInput" placeholder="Şehirler (örn. Viyana, Prag), hava için" value="${escapeHtml(duz?.destination || "")}" />
          <div class="grid-2" style="gap:8px;">
            <div style="min-width:0;"><div class="muted">Başlangıç</div><input id="tripStartInput" style="min-width:0;padding-left:8px;padding-right:8px;" type="date" value="${duz?.startDate || todayISO()}" onchange="const b=document.getElementById('tripEndInput');if(b.value<this.value)b.value=this.value" /></div>
            <div style="min-width:0;"><div class="muted">Bitiş</div><input id="tripEndInput" style="min-width:0;padding-left:8px;padding-right:8px;" type="date" value="${duz?.endDate || todayISO()}" /></div>
          </div>
          <select id="tripCurrSelect">
            ${paralar.map(([k, ad]) => `<option value="${k}" ${(duz?.currency || "EUR") === k ? "selected" : ""}>Para Birimi: ${ad}</option>`).join("")}
          </select>
          <button class="btn btn-sm btn-green" style="width:100%;" onclick="${duz ? "saveTripEdit()" : "createTrip()"}">${duz ? "Değişiklikleri Kaydet" : "Seyahati Oluştur"}</button>
        </div>` : ""}
      ${trips.length ? `
        <div class="chip-row" style="margin-bottom:0;">
          ${trips.map(t => {
            const d = daysUntil(t.startDate);
            const tag = d != null && d >= 0 ? ` (${d}g)` : "";
            return `<div class="chip ${current && current.id === t.id ? 'active' : ''}" onclick="selectTrip(${t.id})">${escapeHtml(t.title)}${tag}</div>`;
          }).join("")}
        </div>` : `<div class="muted">Henüz seyahat planı eklenmedi. "+ Yeni Seyahat" ile başlayabilirsin.</div>`}
    </div>`;
}


export function sharePackingWhatsApp() {
  const trip = getSelectedTrip();
  if (!trip) return;
  const rem = (trip.packing || []).filter(p => !p.done);
  if (!rem.length) { showToast("Valizde kalan eşya yok!"); return; }
  const lines = rem.map(p => `• ${p.text}${p.who ? ` (${p.who})` : ""}`);
  shareViaWhatsApp(`🧳 ${trip.title} — Kalan Valiz Listesi\n\n${lines.join("\n")}`);
}

let menuTransCurrency = "EUR";
let menuTransBusy = false;
let menuTransResult = "";

export function setMenuTransCurrency(c) {
  menuTransCurrency = c || "EUR";
  renderSeyahat();
}

function resizeMenuPhoto(file, maxDim = 1280) {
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
        resolve(c.toDataURL("image/jpeg", 0.8).split(",")[1]);
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function handleMenuTranslatorPhoto(event) {
  const file = event?.target?.files?.[0];
  if (event?.target) event.target.value = "";
  if (!file || menuTransBusy) return;
  if (!(state.config.geminiKey || "").trim()) {
    showToast("Menü çevirmeni için Ayarlar'dan Gemini API anahtarı ekle.", { type: "error" });
    return;
  }
  menuTransBusy = true;
  menuTransResult = "⏳ Menü / tabela okunuyor ve TL'ye çevriliyor...";
  renderSeyahat();
  try {
    const b64 = await resizeMenuPhoto(file, 1280);
    const rateToTry = convertCurrency(1, menuTransCurrency, "TRY");
    const kurSatiri = rateToTry == null ? "Güncel kur bilinmiyor: TL karşılığı yazma, fiyatı kendi biriminde bırak." : `Güncel kur: 1 ${menuTransCurrency} = ${rateToTry.toFixed(2)} TL.`;
    const prompt = `Bu yurt dışı restoran menüsü veya tabela fotoğrafını Türkçe'ye çevir ve açıkla.
${kurSatiri}
Her yemek/ürün için kısa ve okunaklı madde yaz:
• Orijinal Adı → Türkçe Adı (~XX TL)
  İçerik/Ne olduğu: 1 kısa cümle
  Alerjen/Not: (Varsa Domuz/Alkol/Deniz ürünü/Gluten/Fıstık/Süt uyarısı; yoksa yazma)
Eğer bu bir tabelaysa doğrudan net Türkçe açıklamasını ver.`;
    const res = await callGemini([
      { text: prompt },
      { inlineData: { mimeType: "image/jpeg", data: b64 } }
    ], false);
    menuTransResult = (typeof res === "string" && res.trim()) ? res.trim() : "Çeviri alınamadı.";
  } catch (e) {
    menuTransResult = "⚠️ Çeviri hatası: " + (e.message || "bağlantı");
  } finally {
    menuTransBusy = false;
    renderSeyahat();
  }
}

export function renderSeyahat() {
  const box = document.getElementById("seyahat-content");
  if (!box) return;
  const trips = activeTrips();
  const trip = getSelectedTrip();

  if (currentSeyahatTab === "doviz") {
    const currs = ["TRY", "EUR", "USD", "GBP", "CHF", "JPY"];
    const kur = (n) => (n == null ? "-" : `${n.toFixed(2)} ₺`);
    const eurTry = convertCurrency(1, "EUR", "TRY");
    const usdTry = convertCurrency(1, "USD", "TRY");
    const gbpTry = convertCurrency(1, "GBP", "TRY");

    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:10px;">
          <div style="font-weight:700;">💱 Canlı Döviz Çevirici</div>
          <button class="btn btn-xs btn-ghost" onclick="fetchLiveRates(true)">↻ Yenile (${escapeHtml(fxUpdatedAt || "...")})</button>
        </div>
        <input id="fxAmountInput" type="number" step="any" inputmode="decimal" value="${fxAmount}" oninput="updateFxAmountLive(this.value)" />
        <div class="row" style="margin-bottom:8px;">
          <select id="fxFromSelect" style="margin:0;flex:1;" onchange="updateFxCalc()">
            ${currs.map(c => `<option value="${c}" ${fxFrom === c ? 'selected' : ''}>${c}</option>`).join("")}
          </select>
          <button class="btn btn-sm btn-ghost" onclick="swapFxCurrencies()">⇄</button>
          <select id="fxToSelect" style="margin:0;flex:1;" onchange="updateFxCalc()">
            ${currs.map(c => `<option value="${c}" ${fxTo === c ? 'selected' : ''}>${c}</option>`).join("")}
          </select>
        </div>
        <div id="fxResultBox" class="currency-result">${fxSonucSozu()}</div>
        <div class="grid-3">
          <div class="macro-box"><div class="macro-lbl">1 EUR</div><div class="macro-val">${kur(eurTry)}</div></div>
          <div class="macro-box"><div class="macro-lbl">1 USD</div><div class="macro-val">${kur(usdTry)}</div></div>
          <div class="macro-box"><div class="macro-lbl">1 GBP</div><div class="macro-val">${kur(gbpTry)}</div></div>
        </div>
      </div>

      <div class="card" style="border-color:rgba(168,85,247,0.38);background:linear-gradient(135deg,rgba(168,85,247,0.10),rgba(6,182,212,0.08));">
        <div class="row" style="margin-bottom:6px;">
          <div style="font-weight:800;font-size:14.5px;">🍽️ Yurt Dışı Menü & Tabela Çevirmeni</div>
          <select style="width:auto;margin:0;padding:4px 8px;font-size:12px;" onchange="setMenuTransCurrency(this.value)">
            ${["EUR", "USD", "GBP", "CHF", "JPY"].map(c => `<option value="${c}" ${menuTransCurrency === c ? "selected" : ""}>${c} → TL</option>`).join("")}
          </select>
        </div>
        <div class="muted" style="font-size:11.5px;margin-bottom:8px;">Menü veya tabela fotoğrafı çek; yemekleri Türkçe açıklasın, domuz/alkol/alerjen uyarsın ve canlı kurdan TL fiyatını yazsın.</div>
        <label class="btn btn-purple btn-sm" style="width:100%;justify-content:center;cursor:pointer;">
          ${menuTransBusy ? "⏳ Menü Çevriliyor..." : "📸 Menü / Tabela Fotoğrafı Çek"}
          <input type="file" accept="image/*" capture="environment" style="display:none;" ${menuTransBusy ? "disabled" : ""} onchange="handleMenuTranslatorPhoto(event)" />
        </label>
        ${menuTransResult ? `
          <div style="margin-top:10px;padding:10px;border-radius:12px;background:rgba(15,23,42,0.55);font-size:12.5px;line-height:1.5;white-space:pre-wrap;">${escapeHtml(menuTransResult)}</div>
        ` : ""}
      </div>`;
    return;
  }

  let html = renderTripSelectorHtml(trips, trip);
  if (!trip) { box.innerHTML = html; return; }

  const dLeft = daysUntil(trip.startDate);
  const tripHeader = `
    <div class="card" style="border-color:rgba(6,182,212,0.4);">
      <div class="row">
        <div>
          <span class="badge cyan">${formatShortDate(trip.startDate)} – ${formatShortDate(trip.endDate)}</span>
          ${dLeft != null && dLeft >= 0 ? `<span class="badge amber" style="margin-left:4px;">${dLeft === 0 ? "Bugün!" : dLeft + " gün kaldı"}</span>` : ""}
          <div style="font-weight:700;font-size:16px;margin-top:4px;">${escapeHtml(trip.title)}</div>
        </div>
        <div style="display:flex;gap:4px;">
          <button class="btn btn-xs btn-ghost" onclick="toggleTripEdit(${trip.id})">✏️ Düzenle</button>
          <button class="btn btn-xs btn-ghost" onclick="deleteTrip(${trip.id})">✕</button>
        </div>
      </div>
    </div>`;

  if (currentSeyahatTab === "plan") {
    const bookings = trip.bookings || [];
    const itin = trip.itinerary || [];
    const daysMap = {};
    itin.forEach(it => {
      const k = it.day || 1;
      if (!daysMap[k]) daysMap[k] = [];
      daysMap[k].push(it);
    });
    const dayKeys = Object.keys(daysMap).map(Number).sort((a, b) => a - b);

    html += tripHeader + `
      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">🛫 Uçuş & Otel Kartları (${bookings.length})</div>
        <div class="grid-2" style="gap:8px;">
          <select id="bkKind">
            <option value="Uçuş">✈️ Uçuş</option>
            <option value="Otel">🏨 Otel</option>
            <option value="Transfer / Tren">🚆 Transfer / Tren</option>
          </select>
          <input id="bkCode" placeholder="PNR / Rezervasyon No" />
        </div>
        <input id="bkTitle" placeholder="Başlık (örn. TK1885 IST→VIE veya Hotel Sacher)" />
        <div class="grid-2" style="gap:8px;">
          <input id="bkDate" placeholder="Tarih / Saat (örn. 14 Nis 08:30)" />
          <input id="bkNote" placeholder="Kapı / Adres / Not" />
        </div>
        <button class="btn btn-sm btn-cyan" style="width:100%;margin-bottom:10px;" onclick="addTripBooking()">Kart Ekle</button>
        ${bookings.map(b => `
          <div class="section-box" data-kayit="rez-${b.id}" style="margin-bottom:8px;">
            <div class="row">
              <div>
                <span class="badge">${escapeHtml(b.kind)}</span>
                ${b.code ? `<span class="badge amber" style="margin-left:4px;">${escapeHtml(b.code)}</span>` : ""}
                <div style="font-weight:700;margin-top:4px;">${escapeHtml(b.title)}</div>
                <div class="muted">${[b.dateInfo, b.note].filter(Boolean).map(escapeHtml).join(" • ")}</div>
              </div>
              <button class="btn btn-xs btn-ghost" onclick="deleteTripBooking(${b.id})">✕</button>
            </div>
          </div>`).join("") || `<div class="muted">Henüz uçuş veya otel kartı eklenmedi.</div>`}
      </div>

      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">🗺️ Gün Gün Gezi Rotası</div>
        <div class="grid-3" style="gap:6px;">
          <input id="itDayInput" type="number" min="1" max="30" value="1" placeholder="Gün" />
          <input id="itTimeInput" type="time" value="10:00" />
          <button class="btn btn-sm btn-green" style="height:40px;" onclick="addItineraryItem()">Ekle</button>
        </div>
        <input id="itTextInput" placeholder="Aktivite / Mekan (örn. Schönbrunn Sarayı, Figlmüller öğle yemeği)" onkeydown="if(event.key==='Enter')addItineraryItem()" />
        ${dayKeys.map(dayNum => `
          <div class="aisle-header"><span>📅 ${dayNum}. Gün</span><span class="muted">${daysMap[dayNum].length} plan</span></div>
          ${daysMap[dayNum].map(it => `
            <div class="list-item" data-kayit="rota-${it.id}">
              <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;" onclick="toggleItineraryItem(${it.id})">
                <button class="check-btn check-btn-sm ${it.done ? 'done' : ''}">✓</button>
                <div style="min-width:0;">
                  <span class="${it.done ? 'strike' : ''}" style="font-size:13px;">${it.time ? `<b>${escapeHtml(it.time)}</b> ` : ""}${escapeHtml(it.text)}</span>
                </div>
              </div>
              <button class="btn btn-xs btn-ghost" onclick="deleteItineraryItem(${it.id})">✕</button>
            </div>`).join("")}
        `).join("") || `<div class="muted">Henüz rota maddesi eklenmedi.</div>`}
      </div>`;
  } else {
    // ORTAK VALİZ LİSTESİ
    const pack = trip.packing || [];
    const doneCnt = pack.filter(p => p.done).length;
    const pct = pack.length ? Math.round((doneCnt / pack.length) * 100) : 0;

    html += tripHeader + `
      <div class="card">
        <div class="row" style="margin-bottom:6px;flex-wrap:wrap;gap:6px;">
          <div style="font-weight:700;">🧳 Ortak Valiz Listesi (${doneCnt}/${pack.length})</div>
          <div style="display:flex;gap:5px;">
            <button class="btn btn-xs btn-cyan" ${smartPackBusy ? "disabled" : ""} onclick="generateSmartPackingList()">${smartPackBusy ? "⏳ Hava bakılıyor..." : "🌦️ Akıllı Valiz Öner"}</button>
            <button class="btn btn-xs btn-purple" onclick="applyPackingTemplate()">⚡ Şablon</button>
          </div>
        </div>
        ${smartPackPreview && smartPackPreview.tripId === trip.id ? `
          <div style="margin-bottom:10px;padding:10px;border-radius:12px;border:1px solid rgba(34,211,238,0.4);background:rgba(34,211,238,0.08);">
            <div class="row" style="margin-bottom:6px;">
              <div style="font-weight:700;font-size:12.5px;color:#67e8f9;">${escapeHtml(smartPackPreview.summary)}</div>
              <button class="btn btn-xs btn-ghost" onclick="clearSmartPackingSuggestions()">✕</button>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px;">
              ${smartPackPreview.items.map(it => `<span class="badge" style="font-size:10.5px;">${escapeHtml(it.text)}</span>`).join("")}
            </div>
            <button class="btn btn-sm btn-green" style="width:100%;" onclick="applySmartPackingSuggestions()">+ Tümünü Valize Ekle (${smartPackPreview.items.length})</button>
          </div>` : ""}
        <div class="progress-track" style="margin-bottom:10px;"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="assignee-picker">
          ${ASSIGNEES.map(a => {
            const cls = packingOwner === a ? (a === "Alperen" ? "active-alperen" : a === "Zeynep" ? "active-zeynep" : "active-ikimiz") : "";
            return `<button class="pick-btn ${cls}" onclick="setPackingOwner('${a}')">${a}</button>`;
          }).join("")}
        </div>
        <div class="row" style="gap:6px;">
          <select id="packCatSelect" style="width:115px;margin:0;">
            <option value="Kıyafet">Kıyafet</option>
            <option value="Belgeler">Belgeler</option>
            <option value="Elektronik">Elektronik</option>
            <option value="Bakım">Bakım</option>
          </select>
          <input id="packTextInput" placeholder="Valize eklenecek..." style="margin:0;flex:1;" onkeydown="if(event.key==='Enter')addPackingItem()" />
          <button class="btn btn-sm btn-green" onclick="addPackingItem()">Ekle</button>
        </div>
      </div>

      <div class="card">
        ${pack.length ? pack.map(p => `
          <div class="list-item" data-kayit="valiz-${p.id}">
            <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;" onclick="togglePackingItem(${p.id})">
              <button class="check-btn check-btn-sm ${p.done ? 'done' : ''}">✓</button>
              <div style="min-width:0;">
                <div class="${p.done ? 'strike' : ''}" style="font-size:13px;">${escapeHtml(p.text)}</div>
                <div class="muted" style="font-size:10px;">${escapeHtml(p.cat)} • ${escapeHtml(p.who)}</div>
              </div>
            </div>
            <button class="btn btn-xs btn-ghost" onclick="deletePackingItem(${p.id})">✕</button>
          </div>`).join("") : `<div class="muted">Valiz listesi boş. Yukarıdan tek tıkla "Temel Şablon Ekle" diyebilirsin.</div>`}
      </div>`;
  }

  box.innerHTML = html;
}
