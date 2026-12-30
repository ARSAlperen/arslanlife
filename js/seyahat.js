import {
  state, ASSIGNEES, saveLocal, todayISO, formatShortDate, daysUntil, escapeHtml
} from "./state.js?v=9.75.0";
import { pushSharedToCloud } from "./firebase.js?v=9.75.0";
import { showToast, fetchWithTimeout, shareViaWhatsApp, sadeYazi, WA_ICON_SVG } from "./ui.js?v=9.75.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.75.0";
import { fileToBase64Resized } from "./ev.js?v=9.75.0";
import { dunyamHtml, dunyamKancasi } from "./dunyam.js?v=9.75.0";
import { avHtml, avKancasi } from "./av.js?v=9.75.0";
import { paraHtml, paraKancasi, liraya, bizimOlcu, kurYasi } from "./para.js?v=9.75.0";
import { geziSehirleri, kapakHtml, kapakAltHtml, kapakKancasi } from "./gezi-kapak.js?v=9.75.0";
import { rehberHazirla, rehberOku, rehberUydur } from "./gezi-rehber.js?v=9.75.0";
import { geziKutusu } from "./gise-uzak.js?v=9.75.0";
import { rehberHtml, gorKancasi } from "./gezi-gor.js?v=9.75.0";
import { geziButceKancasi, geziButceOzet, geziButceHtml, checkinBannerHtml, hazirlikHtml, geziKarneHtml } from "./gezi-butce.js?v=9.75.0";

let currentSeyahatTab = "plan"; // "plan" (kapak) | "ucus" | "otel" | "valiz" | "rota" | "dunyam" | "doviz"
let rezTaslak = null, rezMesgul = false; // biletten okunan, henüz kaydedilmemiş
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

const geziSirasi = (l) => { const b = todayISO(), bitti = (t) => (t.endDate || t.startDate || "") < b; return [...l].sort((x, y) => bitti(x) - bitti(y) || (bitti(x) ? -1 : 1) * String(x.startDate).localeCompare(String(y.startDate))); };

function getSelectedTrip() {
  const list = activeTrips();
  if (!list.length) { selectedTripId = null; return null; }
  const found = list.find(t => t.id === selectedTripId);
  if (found) return found;
  const ilk = geziSirasi(list)[0]; // seçim yoksa süren ya da en yakın gezi
  selectedTripId = ilk.id;
  return ilk;
}

export function setSeyahatTab(tab) {
  currentSeyahatTab = tab;
  rezTaslak = null;
  ["plan", "av", "dunyam", "doviz"].forEach(t => document.getElementById("seyahatTab-" + t)?.classList.toggle("active", t === (["av", "dunyam", "doviz"].includes(tab) ? tab : "plan")));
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
  const yer = oku("tripDestInput"), title = oku("tripTitleInput") || yer, startDate = oku("tripStartInput") || todayISO(), endDate = oku("tripEndInput") || startDate;
  if (!title) { showToast("Nereye gittiğinizi yaz.", { type: "error" }); return null; }
  if (endDate < startDate) { showToast("Bitiş tarihi başlangıçtan önce olamaz.", { type: "error" }); return null; }
  return { title, destination: yer, startDate, endDate, currency: oku("tripCurrSelect") || "EUR", ...(taslakUlke.kod && taslakUlke.yer === yer ? { ulkeKod: taslakUlke.kod } : {}) };
}

let bekleyenCizim = false;
document.addEventListener("focusout", () => setTimeout(() => { if (bekleyenCizim && currentSeyahatTab === "dunyam") { bekleyenCizim = false; renderSeyahat(); } }, 50));
dunyamKancasi(() => { if (currentSeyahatTab === "dunyam" && document.body.dataset.ekran === "seyahat") renderSeyahat(); });
// Dünyam'da ikisinin de istediği rota, yeni gezi formunu dolu açar.
// Ülke kodu bilinen yer (Akış'taki seyahat haberi) gezide saklanır: Glencoe Amerika'da değil İskoçya'da aranır.
let taslakUlke = { yer: "", kod: "" };
export function geziTaslagi(t) {
  duzenlenenGezi = null;
  taslakUlke = { yer: t.destination, kod: t.kod || "" };
  showNewTripForm = true;
  setSeyahatTab("plan");
  Object.entries({ tripTitleInput: t.title, tripDestInput: t.destination, tripStartInput: t.startDate, tripEndInput: t.endDate }).forEach(([id, v]) => { const e = document.getElementById(id); if (e) e.value = v; });
  document.getElementById("tripTitleInput")?.scrollIntoView({ block: "center" });
}

export function createTrip() {
  const alanlar = geziFormuOku();
  if (!alanlar) return;
  geziKur(alanlar);
}
// Yer ve tarih yeter: gezi açılır, rehberi kendiliğinden hazırlanmaya başlar.
export function geziKur(alanlar) {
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
  if (trip.endDate >= todayISO() && state.config.geminiKey) rehberHazirla(trip.id);
  return trip;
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
  rehberUydur(trip.id);
  showToast("Seyahat güncellendi.", { type: "success" });
}

export function deleteTrip(id) {
  const t = state.shared.trips.find(x => x.id === id);
  if (!t) return;
  t.deleted = true;
  t.updatedAt = Date.now();
  selectedTripId = duzenlenenGezi = null;
  showNewTripForm = false;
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
  const tarih = document.getElementById("bkDate")?.value || "", saat = document.getElementById("bkTime")?.value || "", dateInfo = [tarih && formatShortDate(tarih), saat].filter(Boolean).join(" ");
  const note = (document.getElementById("bkNote")?.value || "").trim();
  if (!title) return;
  if (!Array.isArray(trip.bookings)) trip.bookings = [];
  const eski = trip.bookings.find(b => b.id === rezTaslak?.id);
  if (eski) Object.assign(eski, { kind, title, code, dateInfo, tarih, saat, note, u: Date.now() });
  else trip.bookings.push({ id: Date.now(), kind, title, code, dateInfo, tarih, saat, note });
  rezTaslak = null;
  document.activeElement?.blur?.();
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

export function editTripBooking(id) {
  const b = (getSelectedTrip()?.bookings || []).find(x => x.id === id);
  if (!b) return;
  rezTaslak = { ...b };
  renderSeyahat();
  document.getElementById("bkTitle")?.scrollIntoView({ block: "center" });
}

// Bilet ya da otel rezervasyonunun ekran görüntüsü formu doldurur; kaydı kişi yapar.
export async function handleBookingPhoto(event) {
  const file = event?.target?.files?.[0];
  if (event?.target) event.target.value = "";
  if (!file || rezMesgul) return;
  if (!state.config.geminiKey) { showToast("Bilet okumak için Ayarlar'a Gemini anahtarı gerekli.", { type: "error" }); return; }
  rezMesgul = true;
  renderSeyahat();
  let taslak = null;
  try {
    const p = extractJsonObject(await callGemini([
      { text: `Bu bir uçak, tren bileti ya da otel rezervasyonu görüntüsü. Bugün ${todayISO()}. SADECE şu JSON'u döndür:
{"tur":"Uçuş|Otel|Transfer / Tren","baslik":"uçuşta sefer no ve kalkış, varış şehri; otelde otelin adı","kod":"PNR ya da rezervasyon no","tarih":"kalkış ya da giriş günü YYYY-MM-DD","saat":"SS:DD","not":"otelde adres ve çıkış günü, uçuşta koltuk ve terminal"}
Okuyamadığın alanı boş bırak, uydurma. Kimlik, pasaport ve kart numarası yazma.` },
      { inlineData: { mimeType: "image/jpeg", data: await fileToBase64Resized(file) } }
    ], true)) || {}, y = (x, n) => String(x || "").trim().slice(0, n);
    if (!y(p.baslik, 5)) throw new Error("bilet bilgisi görünmüyor");
    taslak = { kind: ["Uçuş", "Otel", "Transfer / Tren"].includes(p.tur) ? p.tur : "Uçuş", title: y(p.baslik, 90), code: y(p.kod, 30), note: y(p.not, 140), tarih: /^\d{4}-\d{2}-\d{2}$/.test(p.tarih || "") ? p.tarih : "", saat: /^([01]\d|2[0-3]):[0-5]\d$/.test(p.saat || "") ? p.saat : "" };
    showToast(taslak.tarih ? "Okudum. Kontrol edip kaydet." : "Okudum ama tarih görünmüyor, sen seç.", { type: "success", duration: 5000 });
  } catch (e) { showToast(`Okunamadı: ${e.message || "bağlantı"}`, { type: "error", duration: 4000 }); }
  rezMesgul = false;
  if (taslak) { setSeyahatTab(taslak.kind === "Otel" ? "otel" : "ucus"); rezTaslak = taslak; }
  renderSeyahat();
}

// Gezinin alt listesinden siler, Geri Al aynı yerine koyar.
function gezidenSil(alan, id, ne) {
  const trip = getSelectedTrip(), i = (trip?.[alan] || []).findIndex(x => x.id === id);
  if (i < 0) return;
  const [x] = trip[alan].splice(i, 1), yaz = (t) => { t.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(); renderSeyahat(); };
  trip.silinen = { ...(trip.silinen || {}), [x.id]: Date.now() };
  yaz(trip);
  showToast(`${x.title || x.text || ne} silindi.`, { duration: 4500, undoLabel: "Geri Al", onUndo: () => {
    // Bu arada buluttan veri gelmiş olabilir: gezi kimliğinden yeniden bulunur.
    const t = state.shared.trips.find(z => z.id === trip.id) || trip;
    x.u = Math.max(Date.now(), (t.silinen?.[x.id] || 0) + 1);
    if (!(t[alan] ||= []).some(z => z.id === id)) t[alan].splice(i, 0, x);
    yaz(t);
  } });
}
export function deleteTripBooking(bkId) { gezidenSil("bookings", bkId, "Rezervasyon"); }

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
  if (it) { it.done = !it.done; it.u = Date.now(); }
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

export function deleteItineraryItem(itemId) { gezidenSil("itinerary", itemId, "Plan"); }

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
  if (it) { it.done = !it.done; it.u = Date.now(); }
  trip.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderSeyahat();
}

export function deletePackingItem(itemId) { gezidenSil("packing", itemId, "Bavul maddesi"); }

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
  const o = document.getElementById("fxOlcu");
  if (o) o.textContent = fxOlcuSozu();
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

const fxOlcuSozu = () => { const tl = fxFrom === "TRY" ? null : liraya(fxAmount, fxFrom); return tl == null ? "" : bizimOlcu(tl); };
function fxSonucSozu() {
  const sonuc = convertCurrency(fxAmount, fxFrom, fxTo);
  return sonuc == null ? "Kur bilgisi yok. İnternet gelince Yenile'ye bas." : `${fxAmount.toLocaleString("tr-TR")} ${fxFrom} = ${sonuc.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${fxTo}`;
}

function convertCurrency(amount, from, to) {
  if (from === to) return amount;
  if (!fxRates) return null;
  const rates = fxRates;
  // Listede olmayan para biriminde oran uydurulmaz.
  const rFrom = from === "TRY" ? 1 : rates[from];
  const rTo = to === "TRY" ? 1 : rates[to];
  if (!rFrom || !rTo) return null;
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
          <input id="tripDestInput" placeholder="Nereye? (örn. Viyana, Prag)" value="${escapeHtml(duz?.destination || "")}" />
          <div class="grid-2" style="gap:8px;">
            <div style="min-width:0;"><div class="muted">Başlangıç</div><input id="tripStartInput" style="min-width:0;padding-left:8px;padding-right:8px;" type="date" value="${duz?.startDate || todayISO()}" onchange="const b=document.getElementById('tripEndInput');if(b.value<this.value)b.value=this.value" /></div>
            <div style="min-width:0;"><div class="muted">Bitiş</div><input id="tripEndInput" style="min-width:0;padding-left:8px;padding-right:8px;" type="date" value="${duz?.endDate || todayISO()}" /></div>
          </div>
          <details class="gr-ek"${duz ? " open" : ""}><summary>Ad ve para birimi (istersen)</summary>
          <input id="tripTitleInput" placeholder="Seyahat adı, boşsa şehrin adı" value="${escapeHtml(duz?.title || "")}" />
          <select id="tripCurrSelect">
            ${paralar.map(([k, ad]) => `<option value="${k}" ${(duz?.currency || "EUR") === k ? "selected" : ""}>Para Birimi: ${ad}</option>`).join("")}
          </select></details>
          ${duz ? "" : `<p class="muted" style="margin:0 0 8px;">Yer ve tarih yeter. Görülecekleri, yemekleri, ulaşımı ve gün gün planı fotoğraflarıyla ben hazırlarım.</p>`}
          ${duz ? `<button class="btn btn-xs btn-danger" style="margin-bottom:8px;" onclick="deleteTrip(${duz.id})">Geziyi sil</button>` : ""}
          <button class="btn btn-sm btn-green" style="width:100%;" onclick="${duz ? "saveTripEdit()" : "createTrip()"}">${duz ? "Değişiklikleri Kaydet" : "Geziyi kur"}</button>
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

export function renderSeyahat() {
  const box = document.getElementById("seyahat-content");
  if (!box) return;
  if (currentSeyahatTab === "dunyam") {
    // Şehir listesi arka planda gelirken yazılan alan silinmesin.
    if (box.contains(document.activeElement) && document.activeElement.tagName === "INPUT" && document.getElementById("dmHarita")) { bekleyenCizim = true; return; }
    box.innerHTML = dunyamHtml();
    return;
  }
  if (currentSeyahatTab === "av") {
    // Sınır ya da gün yazılırken arkadan gelen yenileme alanı silmesin.
    if (!(box.contains(document.activeElement) && document.activeElement.tagName === "INPUT")) {
      const acik = [...box.querySelectorAll("details")].map(d => d.open); // çizim açık bölümü kapatmasın
      box.innerHTML = avHtml();
      box.querySelectorAll("details").forEach((d, i) => { d.open = Boolean(acik[i]); });
    }
    return;
  }
  const trips = activeTrips();
  const trip = getSelectedTrip();

  if (currentSeyahatTab === "doviz") {
    const currs = [...new Set(["TRY", "EUR", "USD", "GBP", "CHF", "JPY", "CZK", "HUF", "PLN", ...trips.map(t => t.currency)])].filter(Boolean);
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
        <div id="fxOlcu" class="pr-olcu">${escapeHtml(fxOlcuSozu())}</div>
        <div class="grid-3">
          <div class="macro-box"><div class="macro-lbl">1 EUR</div><div class="macro-val">${kur(eurTry)}</div></div>
          <div class="macro-box"><div class="macro-lbl">1 USD</div><div class="macro-val">${kur(usdTry)}</div></div>
          <div class="macro-box"><div class="macro-lbl">1 GBP</div><div class="macro-val">${kur(gbpTry)}</div></div>
        </div>
        <div class="muted" style="font-size:13px;margin-top:9px;">${escapeHtml(kurYasi())}</div>
      </div>
      ${paraHtml()}`;
    return;
  }

  const bolum = currentSeyahatTab;
  let html = trip && !showNewTripForm ? (trips.length > 1 ? `<div class="chip-row">${geziSirasi(trips).map(t => `<div class="chip ${t.id === trip.id ? "active" : ""}" onclick="selectTrip(${t.id})">${escapeHtml(t.title)}</div>`).join("")}</div>` : "") : renderTripSelectorHtml(trips, trip);
  if (!trip || showNewTripForm) { box.innerHTML = html; return; }

  const bookings = trip.bookings || [], itin = trip.itinerary || [], pack = trip.packing || [];
  const ucuslar = bookings.filter(b => b.kind !== "Otel"), oteller = bookings.filter(b => b.kind === "Otel"), siradaki = ucuslar.filter(b => b.tarih >= todayISO()).sort((a, b) => (a.tarih + (a.saat || "")).localeCompare(b.tarih + (b.saat || "")))[0] || ucuslar[0];
  const eksik = pack.filter(p => !p.done), gunNo = Math.min(Math.max(1, 1 - (daysUntil(trip.startDate) ?? 0)), 99), oGun = itin.filter(x => (x.day || 1) === gunNo);
  const kutu = (ad, ikon, baslik, alt) => `<button class="gk-kutu ${bolum === ad ? "sec" : ""}" onclick="setSeyahatTab('${bolum === ad ? "plan" : ad}')"><span>${ikon}</span><b>${escapeHtml(baslik)}</b><small>${escapeHtml(alt)}</small></button>`;
  const rehber = rehberOku(trip.id);
  const onde = bolum === "plan" && rehber; // hazır rehberde fotoğraflar en üstte, biletler altında
  const butceOz = geziButceOzet(trip);
  html += kapakHtml(trip) + checkinBannerHtml(trip) + geziKarneHtml(trip) + (onde ? `<div class="gr-onde">${rehberHtml(trip)}</div>` : "") + `<div class="gk-izgara${onde ? " altta" : ""}">
    ${kutu("ucus", "✈️", siradaki ? siradaki.dateInfo || siradaki.title : "Bilet yok", siradaki ? (siradaki.dateInfo ? siradaki.title : siradaki.kind) : "Fotoğrafından ekle")}
    ${kutu("otel", "🏨", oteller.length ? `${oteller.length} otel` : "Otel yok", oteller[0]?.title || "Dokun, ekle")}
    ${kutu("valiz", "🧳", pack.length ? `${pack.length - eksik.length} / ${pack.length} hazır` : "Valiz boş", eksik.length ? `${eksik[0].text} eksik` : pack.length ? "Hepsi tamam" : "Listeyi başlat")}
    ${rehber?.gun.length ? `<button class="gk-kutu ${bolum === "rota" ? "sec" : ""}" onclick="grAc(${trip.id},'gun',${Math.max(0, Math.min(rehber.gun.length, gunNo) - 1)})"><span>🗓️</span><b>${rehber.gun.length} günlük plan</b><small>${gunNo}. gün ${rehber.gun[Math.min(rehber.gun.length, gunNo) - 1].l.length} durak</small></button>` : kutu("rota", "🗓️", itin.length ? `${new Set(itin.map(x => x.day || 1)).size} günlük plan` : "Plan yok", oGun.length ? `${gunNo}. gün ${oGun.length} durak` : itin.length ? "Dokun, bak" : "Gün gün yaz")}
    ${kutu("butce", "💳", butceOz.toplamTl ? `${butceOz.toplamTl.toLocaleString("tr-TR")} ₺` : "Gezi bütçesi", butceOz.hedef ? `%${butceOz.oran} kullanıldı` : "Canlı kur defteri")}
    ${geziKutusu(trip)}
    <button class="gk-kutu gk-genis" onclick="muzeAc()"><span>🖼️</span><b>Müze rehberi</b><small>Ne görmeli, neden, neye dikkat etmeli</small></button>
  </div>` + hazirlikHtml(trip);
  if (bolum === "plan" && !onde) html += rehberHtml(trip);

  if (bolum === "ucus" || bolum === "otel") {
    const otel = bolum === "otel", liste = otel ? oteller : ucuslar, t = rezTaslak || {};
    html += `
      <div class="card">
        <div class="row" style="margin-bottom:8px;"><div style="font-weight:700;">${otel ? "🏨 Oteller" : "✈️ Uçuş ve yol"}</div><label class="btn btn-xs btn-purple" style="cursor:pointer;margin:0;">${rezMesgul ? "⏳ Okunuyor..." : "📸 Fotoğraftan oku"}<input type="file" accept="image/*" class="hidden" onchange="handleBookingPhoto(event)" /></label></div>
        <div class="grid-2" style="gap:8px;">
          <select id="bkKind">${(otel ? ["Otel"] : ["Uçuş", "Transfer / Tren"]).map(k => `<option value="${k}" ${t.kind === k ? "selected" : ""}>${k}</option>`).join("")}</select>
          <input id="bkCode" placeholder="PNR / Rezervasyon No" value="${escapeHtml(t.code || "")}" />
        </div>
        <input id="bkTitle" placeholder="${otel ? "Otelin adı" : "Örn. TK1885 Ankara, Viyana"}" value="${escapeHtml(t.title || "")}" />
        <div class="grid-2" style="gap:8px;">
          <input id="bkDate" type="date" style="min-width:0;" value="${t.tarih || trip.startDate}" />
          <input id="bkTime" type="time" style="min-width:0;" value="${t.saat || ""}" />
        </div>
        <input id="bkNote" placeholder="${otel ? "Adres / Not" : "Koltuk / Not"}" value="${escapeHtml(t.note || "")}" />
        <button class="btn btn-sm btn-cyan" style="width:100%;margin-bottom:10px;" onclick="addTripBooking()">${t.id ? "Değişikliği kaydet" : "Kaydet"}</button>
        ${liste.map(b => `
          <div class="section-box" data-kayit="rez-${b.id}" style="margin-bottom:8px;">
            <div class="row">
              <div>
                <span class="badge">${escapeHtml(b.kind)}</span>
                ${b.code ? `<span class="badge amber" style="margin-left:4px;">${escapeHtml(b.code)}</span>` : ""}
                <div style="font-weight:700;margin-top:4px;">${escapeHtml(b.title)}</div>
                <div class="muted">${[b.dateInfo, b.note].filter(Boolean).map(escapeHtml).join(" • ")}</div>
              </div>
              <button class="btn btn-xs btn-ghost" title="Düzenle" onclick="editTripBooking(${b.id})">✏️</button>
              <button class="btn btn-xs btn-ghost" onclick="deleteTripBooking(${b.id})">✕</button>
            </div>
          </div>`).join("") || `<div class="muted">Henüz kayıt yok. Bilet ya da rezervasyonun ekran görüntüsünü okutabilirsin.</div>`}
      </div>`;
  } else if (bolum === "butce") {
    html += geziButceHtml(trip);
  } else if (bolum === "rota") {
    const daysMap = {};
    itin.forEach(it => (daysMap[it.day || 1] ||= []).push(it));
    const dayKeys = Object.keys(daysMap).map(Number).sort((a, b) => a - b);
    html += `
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
  } else if (bolum === "valiz") {
    const doneCnt = pack.filter(p => p.done).length;
    const pct = pack.length ? Math.round((doneCnt / pack.length) * 100) : 0;

    html += `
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
              ${smartPackPreview.items.map(it => `<span class="badge" style="font-size:12px;">${escapeHtml(it.text)}</span>`).join("")}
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
                <div class="muted" style="font-size:12px;">${escapeHtml(p.cat)} • ${escapeHtml(p.who)}</div>
              </div>
            </div>
            <button class="btn btn-xs btn-ghost" onclick="deletePackingItem(${p.id})">✕</button>
          </div>`).join("") : `<div class="muted">Valiz listesi boş. Yukarıdan tek tıkla "Temel Şablon Ekle" diyebilirsin.</div>`}
      </div>`;
  }

  box.innerHTML = html + kapakAltHtml(trip);
}

avKancasi(() => { if (currentSeyahatTab === "av" && document.body.dataset.ekran === "seyahat") renderSeyahat(); });
gorKancasi(() => { if (document.body.dataset.ekran === "seyahat" && !["av", "dunyam", "doviz"].includes(currentSeyahatTab) && !["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)) renderSeyahat(); });
// Şehir bilgisi geç gelir; yalnız ekran açıkken ve kişi bir şey yazmıyorken yeniden çizilir.
kapakKancasi(() => {
  const g = document.getElementById("view-seyahat");
  if (g && !g.classList.contains("hidden") && !["av", "doviz"].includes(currentSeyahatTab) && !["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)) renderSeyahat();
});
paraKancasi(() => { if (currentSeyahatTab === "doviz" || currentSeyahatTab === "butce") renderSeyahat(); });
geziButceKancasi(() => { if (document.body.dataset.ekran === "seyahat") renderSeyahat(); });

// Uygulama yeniden açılınca aynı sekmeye dönmek için (js/son-yer.js).
export const seyahatYeri = () => [...(selectedTripId ? [["selectTrip", selectedTripId]] : []), ["setSeyahatTab", currentSeyahatTab]];
