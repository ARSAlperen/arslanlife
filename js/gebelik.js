import { state, saveLocal, todayISO, escapeHtml } from "./state.js?v=8.44.0";
import { pushSharedToCloud } from "./firebase.js?v=8.44.0";
import { callGemini } from "./gemini.js?v=8.44.0";
import { showToast } from "./ui.js?v=8.44.0";

const DEFAULT_START_DATE = "2026-07-23"; // 21+0 @ 2026-12-17

// Playful fruit/veg weekly guide (weeks 12-42)
const WEEK_GUIDE = {
  12: { emoji: "🍋", name: "Misket Limonu", cm: "5.4 cm", gr: "14 g", note: "Refleksler başlıyor, parmaklar tamamen ayrıldı.", tip: "Küçük ve sık öğünler bulantıyı azaltır." },
  13: { emoji: "🍑", name: "Şeftali", cm: "7.4 cm", gr: "23 g", note: "Ses telleri oluşuyor, 1. trimester bitiyor.", tip: "Su tüketimini günde 2.5 L üzerine çıkar." },
  14: { emoji: "🍋", name: "Limon", cm: "8.7 cm", gr: "43 g", note: "2. trimester başladı! Yüz mimikleri gelişiyor.", tip: "Enerji artışı başlar; hafif yürüyüşler harika gelir." },
  15: { emoji: "🍎", name: "Elma", cm: "10.1 cm", gr: "70 g", note: "Işığı göz kapakları kapalıyken bile hissedebiliyor.", tip: "Protein ve kalsiyum alımını düzenli tut." },
  16: { emoji: "🥑", name: "Avokado", cm: "11.6 cm", gr: "100 g", note: "Başını daha dik tutabiliyor, kalp günde ~25 L kan pompalıyor.", tip: "Yan yatış (özellikle sol yan) alışkanlığına geçmeye başla." },
  17: { emoji: "🍐", name: "Armut", cm: "13.0 cm", gr: "140 g", note: "Kıkırdaklar sertleşip kemiğe dönüşüyor.", tip: "Demir ve C vitamini ikilisini öğünlerde eşleştir." },
  18: { emoji: "🫑", name: "Dolmalık Biber", cm: "14.2 cm", gr: "190 g", note: "Kulaklar yerini aldı; sesleri duymaya başlıyor.", tip: "Müzik dinletmek ve konuşmak için güzel haftalar." },
  19: { emoji: "🍅", name: "Büyük Domates", cm: "15.3 cm", gr: "240 g", note: "Cildi koruyan verniks tabakası oluşuyor.", tip: "Bel desteği için uyurken bacak arasına yastık koyabilirsin." },
  20: { emoji: "🍌", name: "Muz", cm: "25.6 cm", gr: "300 g", note: "Yolun tam yarısı! Hareketler belirginleşiyor.", tip: "Detaylı ultrason (20-22. hafta) dönemindesin." },
  21: { emoji: "🥕", name: "Havuç", cm: "26.7 cm", gr: "360 g", note: "Tat alma duyusu gelişiyor, amniyon sıvısındaki tatları fark ediyor!", tip: "Çeşitli beslenmek ve günde 2.5-3 L su içmek çok kıymetli." },
  22: { emoji: "🍠", name: "Tatlı Patates", cm: "27.8 cm", gr: "430 g", note: "Kaşlar ve kirpikler belirginleşti, uyku-uyanıklık ritmi oturuyor.", tip: "Magnezyum zengin gıdalar (badem, kabak çekirdeği) gece kramplarını azaltır." },
  23: { emoji: "🥭", name: "Mango", cm: "28.9 cm", gr: "500 g", note: "Sesleri çok daha net duyuyor; kalp atışın ona ninni gibi geliyor.", tip: "Ayak şişliği için akşamları 15 dk ayakları yukarı uzat." },
  24: { emoji: "🌽", name: "Mısır Koçanı", cm: "30.0 cm", gr: "600 g", note: "Akciğerlerde sürfaktan üretimi başlıyor, yüzü tamamen şekillendi.", tip: "24-28. hafta şeker yükleme (OGTT) ve kan sayımı zamanı." },
  25: { emoji: "🥦", name: "Brokoli", cm: "34.6 cm", gr: "660 g", note: "Saç rengi ve dokusu oluşmaya başlıyor, ellerini sıkabiliyor.", tip: "Lifli gıdalar ve bol su sindirimi rahatlatır." },
  26: { emoji: "🥬", name: "Marul", cm: "35.6 cm", gr: "760 g", note: "Gözlerini açıp kapatmaya başlıyor, nefes egzersizleri yapıyor.", tip: "Akşam ağır ve baharatlı öğünleri azaltmak mide yanmasını hafifletir." },
  27: { emoji: " cauliflower", emoji2: "🥦", name: "Karnabahar", cm: "36.6 cm", gr: "875 g", note: "2. trimesterin son haftası! Beyin gelişimi hızlanıyor.", tip: "Omega-3 (somon, ceviz) beyin ve göz gelişimi için altın dönem." },
  28: { emoji: "🍆", name: "Patlıcan", cm: "37.6 cm", gr: "1.0 kg", note: "3. Trimester başladı! Artık 1 kiloyu geçti, rüya bile görebiliyor.", tip: "Günlük enerji ihtiyacı +450 kcal'ye çıkar; tekme sayacını kullanmaya başlayabilirsin." },
  29: { emoji: "🎃", name: "Balkabağı (Mini)", cm: "38.6 cm", gr: "1.15 kg", note: "Kaslar ve akciğerler hızla olgunlaşıyor, tekmeler güçleniyor.", tip: "Demir ve kalsiyumu aynı öğünde değil farklı saatlerde al." },
  30: { emoji: "🥬", name: "Lahana", cm: "39.9 cm", gr: "1.3 kg", note: "Beyin kıvrımları derinleşiyor, kemik iliği kan üretimine geçti.", tip: "Kısa gündüz dinlenmeleri yorgunluğu dengeler." },
  31: { emoji: "🥥", name: "Hindistan Cevizi", cm: "41.1 cm", gr: "1.5 kg", note: "5 duyusunun tamamı aktif çalışıyor.", tip: "Doğum çantası listesini yavaştan toplamaya başlayabilirsiniz." },
  32: { emoji: "🍈", name: "Kavun (Küçük)", cm: "42.4 cm", gr: "1.7 kg", note: "Tırnaklar tamamen uzadı, baş aşağı pozisyona dönmeye hazırlanıyor.", tip: "Kontroller sıklaşır; doktora sorulacaklar listesini güncel tut." },
  33: { emoji: "🍍", name: "Ananas", cm: "43.7 cm", gr: "1.9 kg", note: "Bağışıklık sistemi anneden geçen antikorlarla güçleniyor.", tip: "Kalsiyum ve protein odaklı ara öğünler ekle." },
  34: { emoji: "🍈", name: "Kavun", cm: "45.0 cm", gr: "2.15 kg", note: "Akciğerler ve sinir sistemi büyük ölçüde olgunlaştı.", tip: "Doğum çantasını hazır hale getirmek için ideal hafta." },
  35: { emoji: "🍈", name: "Büyük Kavun", cm: "46.2 cm", gr: "2.4 kg", note: "Böbrekler tamamen gelişti; her hafta ~200 g alıyor.", tip: "Sık ama küçük porsiyonlar mide baskısını azaltır." },
  36: { emoji: "🥬", name: "Büyük Marul", cm: "47.4 cm", gr: "2.6 kg", note: "Cilt altı yağ dokusu dolgunlaştı, artık çok tatlı yanakları var!", tip: "Çanta kapıda hazır dursun; NST kontrolleri başlayabilir." },
  37: { emoji: "🍉", name: "Mini Karpuz", cm: "48.6 cm", gr: "2.9 kg", note: "Planlı sezaryen haftası! Bebeğinizle büyük buluşma vakti 🎉", tip: "Çanta, belgeler ve şarj aleti hazır — sakin olun ve anın tadını çıkarın!" },
  38: { emoji: "🍉", name: "Karpuz", cm: "49.8 cm", gr: "3.1 kg", note: "Organlar dış dünyaya hazır, nefes egzersizleri sürüyor.", tip: "Bol dinlen ve sakin yürüyüşlerle hazırlan." },
  39: { emoji: "🍉", name: "Büyük Karpuz", cm: "50.7 cm", gr: "3.3 kg", note: "Tam zamanlı! Her an merhaba diyebilir.", tip: "Hastane belgeleri ve şarj aleti çantada hazır olsun." },
  40: { emoji: "🍉", name: "Kocaman Karpuz", cm: "51.2 cm", gr: "3.5 kg", note: "Tahmini doğum haftası! Büyük buluşma vakti.", tip: "Sakin kal, kasılma zamanlayıcıyı kullan ve anın tadını çıkar." }
};

// Clean week 27 emoji typo safeguard
WEEK_GUIDE[27].emoji = "🥦";

const DEFAULT_SUPPLEMENTS = [
  { id: "sup_multi", name: "Multivitamin / Folik Asit" },
  { id: "sup_demir", name: "Demir" },
  { id: "sup_vitd", name: "D Vitamini" },
  { id: "sup_omega", name: "Omega-3" },
  { id: "sup_mag", name: "Magnezyum" }
];

const SYMPTOM_OPTIONS = [
  { id: "mide", icon: "🔥", label: "Mide Yanması" },
  { id: "bel", icon: "💆‍♀️", label: "Bel / Sırt" },
  { id: "odem", icon: "💧", label: "Ödem / Şişlik" },
  { id: "yorgun", icon: "😴", label: "Yorgunluk" },
  { id: "uyku", icon: "🌙", label: "İyi Uyku" },
  { id: "enerjik", icon: "✨", label: "Enerjik" }
];

const MILESTONES = [
  { minW: 20, maxW: 22, title: "Detaylı (İkinci Düzey) Ultrason", desc: "Bebeğin organ gelişimi detaylı incelenir." },
  { minW: 24, maxW: 28, title: "Şeker Yükleme (OGTT) & Kan Sayımı", desc: "Gebelik şekeri ve demir/hemoglobin kontrolü dönemi." },
  { minW: 28, maxW: 28, title: "3. Trimester Başlangıcı & Tekme Takibi", desc: "Günlük enerji ihtiyacı +450 kcal olur; hareket takibi başlar." },
  { minW: 32, maxW: 34, title: "NST, Doğum Çantası & Anestezi Hazırlığı", desc: "37. hafta planlı doğum için çanta ve ön hazırlıklar tamamlanır." },
  { minW: 35, maxW: 36, title: "Sezaryen Günü & Son Tahliller", desc: "Hastane kaydı, anestezi görüşmesi ve son kan tahlilleri." },
  { minW: 37, maxW: 37, title: "Planlı Sezaryen & Büyük Buluşma 🎉", desc: "37. haftada bebeğinizi sağlıkla kucağınıza alma zamanı!" }
];

const DEFAULT_BAG_ITEMS = [
  { id: "bag_1", cat: "anne", text: "Önden düğmeli rahat gecelik / pijama (2 adet)", done: false },
  { id: "bag_2", cat: "anne", text: "Emzirme sütyeni & göğüs pedi", done: false },
  { id: "bag_3", cat: "anne", text: "Kaymaz terlik & sıcak çorap", done: false },
  { id: "bag_4", cat: "anne", text: "Lohusa pedi & yüksek belli iç çamaşırı (sezaryen dostu)", done: false },
  { id: "bag_5", cat: "anne", text: "Kimlik, sigorta & gebelik takip dosyası", done: false },
  { id: "bag_6", cat: "anne", text: "Uzun telefon şarj kablosu & dudak kremi", done: false },
  { id: "bag_7", cat: "bebek", text: "Hastane çıkış takımı (2 adet, %100 pamuk)", done: false },
  { id: "bag_8", cat: "bebek", text: "Yenidoğan bebek bezi & ıslak pamuk/mendil", done: false },
  { id: "bag_9", cat: "bebek", text: "Müslin örtü & penye battaniye (2 adet)", done: false },
  { id: "bag_10", cat: "bebek", text: "Şapka, eldiven, çorap & ağız mendili", done: false },
  { id: "bag_11", cat: "bebek", text: "Oto koltuğu (puset) — araçta hazır", done: false },
  { id: "bag_12", cat: "baba", text: "Rahat yedek kıyafet & terlik", done: false },
  { id: "bag_13", cat: "baba", text: "Atıştırmalık, su & powerbank", done: false }
];

let gebelikTab = "gelisim";
let safeAiBusy = false;
let safeAiAnswer = "";
let safeAiQuery = "";
let activeKickSession = null; // { startMs, count, kicks: [ms] }
let activeContraction = null; // { startMs }
let contractionTimerInterval = null;
let bagCatFilter = "all";
let showSuppForm = false;
let showApptForm = false;
let showFullTimeline = false;
let showBagForm = false;
let showNameForm = false;
let showCountersOverride = null; // null => auto-open at >=28 weeks

export function toggleGebelikUiFlag(flag) {
  if (flag === "supp") showSuppForm = !showSuppForm;
  else if (flag === "appt") showApptForm = !showApptForm;
  else if (flag === "timeline") showFullTimeline = !showFullTimeline;
  else if (flag === "bag") showBagForm = !showBagForm;
  else if (flag === "name") showNameForm = !showNameForm;
  else if (flag === "counters") showCountersOverride = !(showCountersOverride !== null ? showCountersOverride : (getPregnancyProgress().weeks >= 28));
  renderGebelik();
}

export function getUpcomingPregnancyAlerts() {
  const p = ensurePregnancyState();
  const today = todayISO();
  const alerts = [];
  const todayMs = new Date(`${today}T12:00:00`).getTime();
  (p.appointments || []).forEach(a => {
    if (!a || !a.date) return;
    const dMs = new Date(`${a.date}T12:00:00`).getTime();
    if (Number.isNaN(dMs)) return;
    const diff = Math.round((dMs - todayMs) / 86400000);
    if (diff >= 0 && diff <= 14) {
      alerts.push({
        kind: "gebelik",
        git: ["gebelik", "kontrol", `kontrol-${a.id}`],
        icon: "🤰",
        title: a.title || "Doktor Kontrolü",
        badge: diff === 0 ? "Bugün" : (diff === 1 ? "Yarın" : `${diff} gün`),
        date: a.date,
        urgent: diff <= 2
      });
    }
  });
  return alerts;
}

export function copyDoctorSummary() {
  const p = ensurePregnancyState();
  const info = getPregnancyProgress();
  const symCounts = {};
  const now = new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    (p.symptoms[k]?.tags || []).forEach(t => { symCounts[t] = (symCounts[t] || 0) + 1; });
  }
  const symLines = Object.entries(symCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([id, c]) => {
      const opt = SYMPTOM_OPTIONS.find(o => o.id === id);
      return opt ? `- ${opt.label}: ${c} gün` : "";
    }).filter(Boolean);

  const openQs = (p.questions || []).filter(q => !q.done).map(q => `- ${q.text} (${q.by})`);
  const lastAppt = (p.appointments || [])[0];

  const lines = [
    `🤰 Doktor Kontrolü Özeti (${info.weeks}+${info.days} Hafta • ${info.trimester}. Trimester)`,
    `Planlı Sezaryen (${info.targetWeeks}. Hf): ${info.dueISO} (${info.remainingDays} gün kaldı)`,
    lastAppt ? `Son Kontrol: ${lastAppt.date} — ${lastAppt.title}${lastAppt.babyGr ? ` (${lastAppt.babyGr} g)` : ""}` : "",
    "",
    "Son 14 Gün Semptomlar:",
    symLines.length ? symLines.join("\n") : "- Kayıt yok",
    "",
    "Doktora Sorulacaklar:",
    openQs.length ? openQs.join("\n") : "- Açık soru yok"
  ].filter((x, i, a) => !(x === "" && a[i - 1] === ""));

  const txt = lines.join("\n");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(() => showToast("📋 Doktor özeti kopyalandı!", { type: "success" })).catch(() => showToast("Özet hazırlandı.", { type: "info" }));
  } else {
    showToast("📋 Kopyalama bu cihazda desteklenmiyor.", { type: "warning" });
  }
}

function buildBabyWeightChartSvg(appointments) {
  const pts = (appointments || [])
    .filter(a => Number(a.babyGr) > 0 && a.date)
    .slice()
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  if (pts.length < 2) return "";
  const w = 280, h = 76, padX = 18, padY = 14;
  const vals = pts.map(x => Number(x.babyGr));
  const minV = Math.min(...vals) * 0.9;
  const maxV = Math.max(...vals) * 1.08;
  const span = Math.max(1, maxV - minV);
  const xy = pts.map((pt, i) => {
    const x = padX + (i / (pts.length - 1)) * (w - padX * 2);
    const y = h - padY - ((Number(pt.babyGr) - minV) / span) * (h - padY * 2);
    return { x, y, pt };
  });
  const d = xy.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  return `
    <div class="section-box" style="margin-top:8px;padding:8px 10px;">
      <div class="row" style="margin-bottom:4px;">
        <span class="muted" style="font-size:11px;font-weight:600;">📈 Bebek Kilosu Trendi</span>
        <span class="badge green" style="font-size:10px;">Son: ${vals[vals.length - 1]} g</span>
      </div>
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:76px;display:block;">
        <path d="${d}" fill="none" stroke="#fb7185" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        ${xy.map(p => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.5" fill="#fda4af" /><text x="${p.x.toFixed(1)}" y="${Math.max(10, p.y - 7).toFixed(1)}" text-anchor="middle" fill="#ffe4e6" font-size="9">${p.pt.babyGr}g</text>`).join("")}
      </svg>
    </div>`;
}

export function ensurePregnancyState() {
  if (!state.shared.pregnancy || typeof state.shared.pregnancy !== "object") {
    state.shared.pregnancy = {};
  }
  const p = state.shared.pregnancy;
  if (!p.startDate) p.startDate = DEFAULT_START_DATE;
  if (!p.targetWeeks) p.targetWeeks = 37;
  if (!p.birthType) p.birthType = "sezaryen";
  if (!Array.isArray(p.supplements) || !p.supplements.length) p.supplements = DEFAULT_SUPPLEMENTS.map(x => ({ ...x }));
  if (!p.suppLogs || typeof p.suppLogs !== "object") p.suppLogs = {};
  if (!p.symptoms || typeof p.symptoms !== "object") p.symptoms = {};
  if (!Array.isArray(p.appointments)) p.appointments = [];
  if (!Array.isArray(p.questions)) p.questions = [];
  if (!Array.isArray(p.kickLogs)) p.kickLogs = [];
  if (!Array.isArray(p.contractions)) p.contractions = [];
  if (!Array.isArray(p.bagItems) || !p.bagItems.length) p.bagItems = DEFAULT_BAG_ITEMS.map(x => ({ ...x }));
  if (!Array.isArray(p.names)) p.names = [];
  if (!Array.isArray(p.deletedIds)) p.deletedIds = [];
  if (typeof p.updatedAt !== "number") p.updatedAt = 0;
  return p;
}

export function touchPregnancy(p, deletedId = null) {
  p.updatedAt = Date.now();
  if (deletedId !== null && deletedId !== undefined) {
    if (!Array.isArray(p.deletedIds)) p.deletedIds = [];
    const sid = String(deletedId);
    if (!p.deletedIds.includes(sid)) {
      p.deletedIds.push(sid);
      if (p.deletedIds.length > 150) p.deletedIds = p.deletedIds.slice(-150);
    }
  }
}

export const haftaMeyvesi = (h) => WEEK_GUIDE[Math.max(12, Math.min(40, h))] || WEEK_GUIDE[21];
export function getPregnancyProgress() {
  const p = ensurePregnancyState();
  const start = new Date(`${p.startDate}T12:00:00`);
  const now = new Date();
  now.setHours(12, 0, 0, 0);
  const diffDays = Number.isNaN(start.getTime()) ? 147 : Math.max(7, Math.min(294, Math.floor((now - start) / 86400000)));
  const weeks = Math.floor(diffDays / 7);
  const days = diffDays % 7;
  const targetWeeks = Number(p.targetWeeks) || 37;
  const totalDays = targetWeeks * 7;
  const remainingDays = Math.max(0, totalDays - diffDays);
  const dueDateObj = new Date(start.getTime() + totalDays * 86400000);
  const dueISO = `${dueDateObj.getFullYear()}-${String(dueDateObj.getMonth() + 1).padStart(2, "0")}-${String(dueDateObj.getDate()).padStart(2, "0")}`;
  const trimester = weeks <= 13 ? 1 : (weeks <= 27 ? 2 : 3);
  const pct = Math.min(100, Math.round((diffDays / totalDays) * 100));
  const clampedW = Math.max(12, Math.min(40, weeks));
  const fruit = WEEK_GUIDE[clampedW] || WEEK_GUIDE[21];
  return { weeks, days, diffDays, remainingDays, dueISO, trimester, pct, fruit, startDate: p.startDate, targetWeeks, birthType: p.birthType || "sezaryen" };
}

export function getPregnancyHomeBanner() {
  const info = getPregnancyProgress();
  return {
    emoji: info.fruit.emoji,
    text: `${info.fruit.emoji} ${info.weeks}+${info.days} Hafta • ${info.fruit.name} (${info.fruit.cm}) • ${info.targetWeeks}. hf buluşmaya ${info.remainingDays} gün`,
    badge: `${info.trimester}. Trim.`
  };
}

export function setGebelikTab(tab) {
  if (tab === "sayac") {
    showCountersOverride = true;
    tab = "hazirlik";
  }
  gebelikTab = tab || "gelisim";
  ["gelisim", "kontrol", "hazirlik"].forEach(t => {
    const el = document.getElementById(`gebelikTab-${t}`);
    if (el) el.classList.toggle("active", t === gebelikTab);
  });
  renderGebelik();
}

// Hafta bir kez girilir (haftaTs), sonrası takvimden kendisi ilerler.
let haftaAcik = false;
export function haftaDuzenle() { haftaAcik = !haftaAcik; renderGebelik(); }

export function haftaKaydet() {
  const w = parseInt(document.getElementById("gebHafta")?.value, 10);
  const g = parseInt(document.getElementById("gebGun")?.value, 10) || 0;
  if (!(w >= 4 && w <= 41) || g < 0 || g > 6) { showToast("Hafta 4-41, gün 0-6 arasında olmalı."); return; }
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - (w * 7 + g));
  const p = ensurePregnancyState();
  p.startDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  p.haftaTs = Date.now();
  haftaAcik = false;
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud(true);
  showToast(`🤰 ${w}+${g} kaydedildi, bundan sonra kendisi ilerler.`, { type: "success" });
  renderGebelik();
}

function haftaFormu(p, info) {
  if (p.haftaTs && !haftaAcik) return "";
  return `
      <div class="card" style="border-color:rgba(244,63,94,0.5);">
        <div style="font-weight:700;">Bugün kaç haftalık?</div>
        <div class="muted" style="font-size:12px;margin:3px 0 8px;">Doktorun söylediği haftayı bir kez gir. Her gün kendisi ilerler, iki telefonda da aynı olur.</div>
        <div class="row" style="gap:8px;align-items:flex-end;">
          <label style="flex:1;"><span class="muted">Hafta</span><input id="gebHafta" type="number" inputmode="numeric" min="4" max="41" value="${p.haftaTs ? info.weeks : ""}" placeholder="20" style="margin:0;" /></label>
          <label style="flex:1;"><span class="muted">Gün (0-6)</span><input id="gebGun" type="number" inputmode="numeric" min="0" max="6" value="${p.haftaTs ? info.days : ""}" placeholder="0" style="margin:0;" /></label>
          <button class="btn btn-green" style="flex:1;" onclick="haftaKaydet()">Kaydet</button>
        </div>
      </div>`;
}

export function toggleSupplementToday(supId) {
  const p = ensurePregnancyState();
  const iso = todayISO();
  if (!Array.isArray(p.suppLogs[iso])) p.suppLogs[iso] = [];
  if (p.suppLogs[iso].includes(supId)) {
    p.suppLogs[iso] = p.suppLogs[iso].filter(x => x !== supId);
  } else {
    p.suppLogs[iso].push(supId);
  }
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud();
  renderGebelik();
}

export function addCustomSupplement() {
  const name = (document.getElementById("newSuppInput")?.value || "").trim();
  if (!name) return;
  const p = ensurePregnancyState();
  p.supplements.push({ id: `sup_${Date.now()}`, name });
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud();
  renderGebelik();
}

export function removeSupplement(supId) {
  const p = ensurePregnancyState();
  p.supplements = p.supplements.filter(s => s.id !== supId);
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud();
  renderGebelik();
}

export function toggleSymptomToday(symId) {
  const p = ensurePregnancyState();
  const iso = todayISO();
  if (!p.symptoms[iso] || typeof p.symptoms[iso] !== "object") {
    p.symptoms[iso] = { tags: [], note: "" };
  }
  const tags = Array.isArray(p.symptoms[iso].tags) ? p.symptoms[iso].tags : [];
  p.symptoms[iso].tags = tags.includes(symId) ? tags.filter(x => x !== symId) : [...tags, symId];
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud();
  renderGebelik();
}

export async function askPregnancySafetyAI() {
  const inputEl = document.getElementById("pregSafeInput");
  const q = (inputEl?.value || safeAiQuery || "").trim();
  if (!q || safeAiBusy) return;
  safeAiQuery = q;
  if (!state.config?.geminiKey) {
    showToast("Önce Ayarlar'dan Gemini API anahtarını ekle.", { type: "error" });
    return;
  }
  safeAiBusy = true;
  safeAiAnswer = "⏳ Değerlendiriliyor...";
  renderGebelik();
  try {
    const info = getPregnancyProgress();
    const prompt = `Kullanıcı ${info.weeks}. haftada (${info.trimester}. trimester) hamile.
Soru: "${q}"
Türkçe, en fazla 4 kısa satırda pratik ve dengeli bilgi ver: genel olarak güvenli mi, dikkat edilmesi gereken miktar/hazırlama şekli var mı? Kısa ve net yaz.`;
    const res = await callGemini([{ text: prompt }], false, { preferLite: true, fast: true });
    safeAiAnswer = (typeof res === "string" && res.trim()) ? res.trim() : "Yanıt alınamadı, tekrar dene.";
  } catch (e) {
    safeAiAnswer = "⚠️ AI yanıtı alınamadı: " + (e.message || "bağlantı hatası");
  } finally {
    safeAiBusy = false;
    renderGebelik();
  }
}

// --- KONTROL & SORULAR ---
export function addPregnancyAppointment() {
  const date = document.getElementById("pregApptDate")?.value;
  const title = (document.getElementById("pregApptTitle")?.value || "").trim() || "Doktor Kontrolü";
  const babyGr = parseFloat(document.getElementById("pregApptWeight")?.value) || null;
  const note = (document.getElementById("pregApptNote")?.value || "").trim();
  if (!date) {
    showToast("Kontrol tarihini seç.", { type: "info" });
    return;
  }
  const p = ensurePregnancyState();
  p.appointments.push({ id: Date.now(), date, title, babyGr, note });
  p.appointments.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud(true);
  showApptForm = false;
  showToast("🩺 Kontrol kaydedildi!", { type: "success" });
  renderGebelik();
}

export function deletePregnancyAppointment(id) {
  const p = ensurePregnancyState();
  p.appointments = p.appointments.filter(a => a.id !== id);
  touchPregnancy(p, id);
  saveLocal();
  pushSharedToCloud();
  renderGebelik();
}

export function addDoctorQuestion() {
  const text = (document.getElementById("pregDocQInput")?.value || "").trim();
  if (!text) return;
  const p = ensurePregnancyState();
  const by = (state.config?.profile || "alperen") === "zeynep" ? "Zeynep" : "Alperen";
  p.questions.unshift({ id: Date.now(), text, by, done: false });
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud(true);
  renderGebelik();
}

export function toggleDoctorQuestion(id) {
  const p = ensurePregnancyState();
  const item = p.questions.find(q => q.id === id);
  if (item) item.done = !item.done;
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud(true);
  renderGebelik();
}

export function deleteDoctorQuestion(id) {
  const p = ensurePregnancyState();
  p.questions = p.questions.filter(q => q.id !== id);
  touchPregnancy(p, id);
  saveLocal();
  pushSharedToCloud(true);
  renderGebelik();
}

// --- TEKME SAYACI & KASILMA ZAMANLAYICI ---
export function addKickTap() {
  const now = Date.now();
  if (!activeKickSession) {
    activeKickSession = { startMs: now, count: 0, kicks: [] };
  }
  activeKickSession.count += 1;
  activeKickSession.kicks.push(now);
  if (activeKickSession.count >= 10) {
    saveKickSession(true);
    return;
  }
  renderGebelik();
}

export function saveKickSession(autoCompleted = false) {
  if (!activeKickSession || !activeKickSession.count) return;
  const p = ensurePregnancyState();
  const durMin = Math.max(1, Math.round((Date.now() - activeKickSession.startMs) / 60000));
  const d = new Date(activeKickSession.startMs);
  const timeStr = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  p.kickLogs.unshift({
    id: Date.now(),
    date: todayISO(),
    time: timeStr,
    count: activeKickSession.count,
    durMin
  });
  p.kickLogs = p.kickLogs.slice(0, 30);
  activeKickSession = null;
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud(true);
  showToast(autoCompleted ? `👣 10 tekme ${durMin} dakikada tamamlandı!` : "👣 Tekme oturumu kaydedildi.", { type: "success" });
  renderGebelik();
}

export function resetKickSession() {
  activeKickSession = null;
  renderGebelik();
}

export function toggleContractionTimer() {
  const p = ensurePregnancyState();
  const now = Date.now();
  if (!activeContraction) {
    activeContraction = { startMs: now };
    if (contractionTimerInterval) clearInterval(contractionTimerInterval);
    contractionTimerInterval = setInterval(() => {
      const el = document.getElementById("contractionLiveSec");
      if (el && activeContraction) {
        el.textContent = `${Math.floor((Date.now() - activeContraction.startMs) / 1000)} sn`;
      }
    }, 500);
    renderGebelik();
  } else {
    const durSec = Math.max(1, Math.round((now - activeContraction.startMs) / 1000));
    const prev = p.contractions[0];
    const intervalMin = prev && prev.startMs ? Math.round((activeContraction.startMs - prev.startMs) / 60000) : null;
    const d = new Date(activeContraction.startMs);
    const timeStr = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    p.contractions.unshift({
      id: Date.now(),
      date: todayISO(),
      time: timeStr,
      startMs: activeContraction.startMs,
      durSec,
      intervalMin
    });
    p.contractions = p.contractions.slice(0, 30);
    activeContraction = null;
    if (contractionTimerInterval) { clearInterval(contractionTimerInterval); contractionTimerInterval = null; }
    touchPregnancy(p);
    saveLocal();
    pushSharedToCloud(true);
    renderGebelik();
  }
}

export function clearContractions() {
  const p = ensurePregnancyState();
  p.contractions = [];
  activeContraction = null;
  if (contractionTimerInterval) { clearInterval(contractionTimerInterval); contractionTimerInterval = null; }
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud();
  renderGebelik();
}

// --- DOĞUM ÇANTASI & İSİM HAVUZU ---
export function setBagCatFilter(cat) {
  bagCatFilter = cat || "all";
  renderGebelik();
}

export function toggleBagItem(id) {
  const p = ensurePregnancyState();
  const item = p.bagItems.find(x => x.id === id);
  if (item) item.done = !item.done;
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud();
  renderGebelik();
}

export function addBagItem() {
  const text = (document.getElementById("pregBagInput")?.value || "").trim();
  const cat = document.getElementById("pregBagCat")?.value || "bebek";
  if (!text) return;
  const p = ensurePregnancyState();
  p.bagItems.push({ id: `bag_${Date.now()}`, cat, text, done: false });
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud();
  renderGebelik();
}

export function deleteBagItem(id) {
  const p = ensurePregnancyState();
  p.bagItems = p.bagItems.filter(x => x.id !== id);
  touchPregnancy(p, id);
  saveLocal();
  pushSharedToCloud();
  renderGebelik();
}

export function addBabyName() {
  const name = (document.getElementById("pregNameInput")?.value || "").trim();
  const gender = document.getElementById("pregNameGender")?.value || "unisex";
  if (!name) return;
  const p = ensurePregnancyState();
  const me = (state.config?.profile || "alperen") === "zeynep" ? "zeynep" : "alperen";
  const exists = p.names.find(n => n.name.toLowerCase() === name.toLowerCase());
  if (exists) {
    exists.likes = { ...(exists.likes || {}), [me]: true };
  } else {
    p.names.unshift({ id: Date.now(), name, gender, likes: { [me]: true } });
  }
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud();
  renderGebelik();
}

export function toggleBabyNameLike(id) {
  const p = ensurePregnancyState();
  const me = (state.config?.profile || "alperen") === "zeynep" ? "zeynep" : "alperen";
  const item = p.names.find(n => n.id === id);
  if (!item) return;
  if (!item.likes || typeof item.likes !== "object") item.likes = {};
  item.likes[me] = !item.likes[me];
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud();
  renderGebelik();
}

export function deleteBabyName(id) {
  const p = ensurePregnancyState();
  p.names = p.names.filter(n => n.id !== id);
  touchPregnancy(p);
  saveLocal();
  pushSharedToCloud();
  renderGebelik();
}

// --- RENDER ---
export function renderGebelik() {
  const box = document.getElementById("gebelik-content");
  if (!box) return;
  const p = ensurePregnancyState();
  const info = getPregnancyProgress();
  const iso = todayISO();

  const symCounts = {};
  const now = new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    (p.symptoms[k]?.tags || []).forEach(t => { symCounts[t] = (symCounts[t] || 0) + 1; });
  }
  const symSummary = Object.entries(symCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([id, c]) => {
      const opt = SYMPTOM_OPTIONS.find(o => o.id === id);
      return opt ? `${opt.icon} ${opt.label}: ${c}g` : "";
    }).filter(Boolean).join(" • ");

  // 1) BUGÜN (Default)
  if (gebelikTab === "gelisim") {
    const todaySupps = Array.isArray(p.suppLogs[iso]) ? p.suppLogs[iso] : [];
    const todaySyms = Array.isArray(p.symptoms[iso]?.tags) ? p.symptoms[iso].tags : [];

    box.innerHTML = `${haftaFormu(p, info)}
      <div class="card" style="background:linear-gradient(135deg,rgba(244,63,94,0.16),rgba(139,92,246,0.14));border-color:rgba(244,63,94,0.34);padding:13px 14px;">
        <div class="row" style="align-items:center;gap:12px;">
          <div style="font-size:46px;line-height:1;">${info.fruit.emoji}</div>
          <div style="flex:1;min-width:0;">
            <div class="row" style="margin-bottom:2px;">
              <span style="font-size:16.5px;font-weight:800;">${info.weeks}+${info.days} Hafta</span>
              <button class="btn btn-xs btn-ghost" style="padding:3px 7px;" onclick="haftaDuzenle()" title="Haftayı Düzenle">✏️</button>
            </div>
            <div style="font-size:12.5px;font-weight:600;color:#fda4af;">Bebeğimiz bir <b>${escapeHtml(info.fruit.name)}</b> boyutunda • ${info.fruit.cm}</div>
            <div class="muted" style="font-size:11px;margin-top:2px;">🏥 Planlı Sezaryen (${info.targetWeeks}. Hf) • ⏳ <b>${info.remainingDays} gün</b></div>
          </div>
        </div>
        <div class="progress-track" style="margin:9px 0 7px;height:6px;">
          <div class="progress-fill" style="width:${info.pct}%;background:linear-gradient(90deg,#f43f5e,#a855f7);"></div>
        </div>
        <div style="font-size:12px;line-height:1.45;">✨ ${escapeHtml(info.fruit.note)}</div>
      </div>

      <div class="card" style="padding:12px 14px;">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;font-size:13.5px;">💊 Günlük Takviyeler</div>
          <div style="display:flex;gap:6px;align-items:center;">
            <span class="badge ${todaySupps.length === p.supplements.length && p.supplements.length ? "green" : "amber"}">${todaySupps.length}/${p.supplements.length}</span>
            <button class="btn btn-xs btn-ghost" onclick="toggleGebelikUiFlag('supp')">${showSuppForm ? "Kapat" : "+ Ekle"}</button>
          </div>
        </div>
        <div class="chip-row">
          ${p.supplements.map(s => {
            const done = todaySupps.includes(s.id);
            return `<div class="chip ${done ? "active-green" : ""}" onclick="toggleSupplementToday('${s.id}')">${done ? "✅" : "○"} ${escapeHtml(s.name)}</div>`;
          }).join("")}
        </div>
        ${showSuppForm ? `
          <div class="row" style="gap:6px;margin-top:8px;">
            <input id="newSuppInput" placeholder="Yeni takviye adı..." style="margin:0;font-size:12px;" onkeydown="if(event.key==='Enter')addCustomSupplement()" />
            <button class="btn btn-xs btn-cyan" onclick="addCustomSupplement()">Kaydet</button>
          </div>` : ""}
      </div>

      <div class="card" style="padding:12px 14px;">
        <div style="font-weight:700;font-size:13.5px;margin-bottom:8px;">🩺 Bugün Nasıl Hissediyorsun?</div>
        <div class="chip-row">
          ${SYMPTOM_OPTIONS.map(s => `
            <div class="chip ${todaySyms.includes(s.id) ? "active-rose" : ""}" onclick="toggleSymptomToday('${s.id}')">${s.icon} ${s.label}</div>
          `).join("")}
        </div>
        ${symSummary ? `<div class="muted" style="font-size:11px;margin-top:7px;">Son 14 gün: ${symSummary}</div>` : ""}
      </div>

      <div class="card" style="padding:12px 14px;">
        <div style="font-weight:700;font-size:13.5px;margin-bottom:6px;">🤖 Gebelikte Uygun mu?</div>
        <div class="row" style="gap:6px;">
          <input id="pregSafeInput" value="${escapeHtml(safeAiQuery)}" placeholder="Adaçayı, somon, pilates..." style="margin:0;font-size:12.5px;" onkeydown="if(event.key==='Enter')askPregnancySafetyAI()" />
          <button class="btn btn-sm btn-purple" onclick="askPregnancySafetyAI()" ${safeAiBusy ? "disabled" : ""}>${safeAiBusy ? "⏳" : "Sor"}</button>
        </div>
        ${safeAiAnswer ? `<div class="section-box" style="margin-top:8px;font-size:12px;line-height:1.5;white-space:pre-line;">${escapeHtml(safeAiAnswer)}</div>` : ""}
      </div>
    `;
    return;
  }

  // 2) DOKTOR (Clean & Focused)
  if (gebelikTab === "kontrol") {
    const visibleMilestones = showFullTimeline
      ? MILESTONES
      : MILESTONES.filter(m => m.maxW >= info.weeks).slice(0, 2);
    const openQsCount = (p.questions || []).filter(q => !q.done).length;
    const weightSvg = buildBabyWeightChartSvg(p.appointments);
    const nextAppt = [...(p.appointments || []), ...(state.shared.events || []).filter(e => e && !e.deleted && e.randevu?.tur === "Gebelik")]
      .filter(a => a && a.date && a.date >= iso)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];

    box.innerHTML = `
      <div class="card" style="padding:12px 14px;">
        <div class="row" style="margin-bottom:8px;">
          <div>
            <div style="font-weight:700;font-size:14px;">❓ Doktora Sorulacaklar</div>
            <div class="muted" style="font-size:11px;">${nextAppt ? `Sıradaki: ${escapeHtml(nextAppt.title)} (${escapeHtml(nextAppt.date)})` : `${openQsCount} açık soru • Ortak liste`}</div>
          </div>
          <button class="btn btn-xs btn-ghost" onclick="copyDoctorSummary()" title="Semptom + Sorular">📋 Özeti Kopyala</button>
        </div>
        <div class="row" style="gap:6px;margin-bottom:8px;">
          <input id="pregDocQInput" placeholder="Aklına gelen soruyu ekle..." style="margin:0;font-size:12.5px;" onkeydown="if(event.key==='Enter')addDoctorQuestion()" />
          <button class="btn btn-sm btn-cyan" onclick="addDoctorQuestion()">Ekle</button>
        </div>
        ${p.questions.length ? p.questions.map(q => `
          <div class="list-item">
            <div style="flex:1;cursor:pointer;${q.done ? "text-decoration:line-through;opacity:0.55;" : ""}" onclick="toggleDoctorQuestion(${q.id})">
              ${q.done ? "✅" : "⬜"} ${escapeHtml(q.text)} <span class="muted" style="font-size:10.5px;">(${escapeHtml(q.by || "")})</span>
            </div>
            <button class="btn btn-xs btn-ghost" onclick="deleteDoctorQuestion(${q.id})">✕</button>
          </div>
        `).join("") : `<div class="muted" style="font-size:12px;">Muayenede unutmamak için ikiniz de soru ekleyebilirsiniz.</div>`}
      </div>

      <div class="card" style="padding:12px 14px;">
        <div class="row" style="margin-bottom:6px;">
          <div style="font-weight:700;font-size:14px;">🩺 Kontroller & Ölçümler</div>
          <button class="btn btn-xs ${showApptForm ? "btn-ghost" : "btn-green"}" onclick="toggleGebelikUiFlag('appt')">${showApptForm ? "Kapat" : "+ Kontrol Ekle"}</button>
        </div>
        ${showApptForm ? `
          <div class="section-box" style="margin-bottom:8px;">
            <div class="grid-2" style="gap:6px;margin-bottom:6px;">
              <input id="pregApptDate" type="date" value="${iso}" style="margin:0;" />
              <input id="pregApptWeight" type="number" placeholder="Bebek kilosu (g)" style="margin:0;" />
            </div>
            <input id="pregApptTitle" placeholder="Başlık (örn: 22. Hafta Detaylı Ultrason)" style="margin-bottom:6px;" />
            <input id="pregApptNote" placeholder="Doktor notu / ölçüm özeti..." style="margin-bottom:8px;" />
            <button class="btn btn-sm btn-green" style="width:100%;" onclick="addPregnancyAppointment()">Kaydet</button>
          </div>` : ""}
        ${weightSvg}
        ${p.appointments.length ? `
          <div style="margin-top:6px;">
            ${p.appointments.map(a => `
              <div class="list-item" data-kayit="kontrol-${a.id}" style="align-items:flex-start;">
                <div style="flex:1;">
                  <div style="font-weight:600;font-size:12.5px;">${escapeHtml(a.title)} <span class="muted" style="font-size:11px;">(${escapeHtml(a.date)})</span></div>
                  <div class="muted" style="font-size:11px;">${a.babyGr ? `👶 ${a.babyGr} g • ` : ""}${escapeHtml(a.note || "")}</div>
                </div>
                <button class="btn btn-xs btn-ghost" onclick="deletePregnancyAppointment(${a.id})">✕</button>
              </div>
            `).join("")}
          </div>` : `<div class="muted" style="font-size:12px;">Henüz kontrol kaydı yok. Eklediğin randevular ana ekrandaki Yaklaşanlar'a da düşer.</div>`}
      </div>

      <div class="card" style="padding:12px 14px;">
        <div class="row" style="margin-bottom:6px;">
          <div style="font-weight:700;font-size:13.5px;">📅 Dönem Takvimi</div>
          <button class="btn btn-xs btn-ghost" onclick="toggleGebelikUiFlag('timeline')">${showFullTimeline ? "Daralt" : "Tümünü Gör"}</button>
        </div>
        ${visibleMilestones.map(m => {
          const isNow = info.weeks >= m.minW && info.weeks <= m.maxW;
          const isPast = info.weeks > m.maxW;
          return `
            <div class="list-item" style="${isNow ? "background:rgba(244,63,94,0.12);border-radius:10px;padding:7px 8px;" : ""}">
              <div style="flex:1;">
                <div style="font-weight:600;font-size:12px;">${isPast ? "✅" : (isNow ? "📍" : "🗓️")} ${m.minW}${m.maxW > m.minW ? `-${m.maxW}` : ""}. Hafta — ${m.title}</div>
                <div class="muted" style="font-size:11px;">${m.desc}</div>
              </div>
            </div>`;
        }).join("")}
      </div>
    `;
    return;
  }

  // 3) HAZIRLIK (Doğum Çantası + Bebek İsimleri + 28. Hf Sayaçlar)
  const totalBag = p.bagItems.length;
  const doneBag = p.bagItems.filter(x => x.done).length;
  const visibleBag = bagCatFilter === "all" ? p.bagItems : p.bagItems.filter(x => x.cat === bagCatFilter);
  const catLbl = { anne: "👩 Anne", bebek: "👶 Bebek", baba: "👨 Baba" };
  const me = (state.config?.profile || "alperen") === "zeynep" ? "zeynep" : "alperen";
  const sortedNames = [...p.names].sort((a, b) => {
    const sa = (a.likes?.alperen ? 1 : 0) + (a.likes?.zeynep ? 1 : 0);
    const sb = (b.likes?.alperen ? 1 : 0) + (b.likes?.zeynep ? 1 : 0);
    return sb - sa;
  });
  const countersOpen = showCountersOverride !== null ? showCountersOverride : (info.weeks >= 28);
  const kickCount = activeKickSession?.count || 0;
  const kickElapsed = activeKickSession ? Math.max(0, Math.round((Date.now() - activeKickSession.startMs) / 60000)) : 0;
  const liveConSec = activeContraction ? Math.floor((Date.now() - activeContraction.startMs) / 1000) : 0;

  box.innerHTML = `
    ${info.weeks >= 34 ? `
      <div class="card" style="padding:11px 13px;background:rgba(244,63,94,0.14);border-color:rgba(244,63,94,0.35);">
        <div style="font-weight:700;font-size:13px;">🏥 Planlı Sezaryen Hazırlık Modu</div>
        <div class="muted" style="font-size:11.5px;margin-top:2px;">${info.remainingDays} gün kaldı • Anestezi onayı, hastane dosyası ve açlık saatini doktorla netleştirmeyi unutmayın.</div>
      </div>` : ""}

    <div class="card" style="padding:12px 14px;">
      <div class="row" style="margin-bottom:6px;">
        <div style="font-weight:700;font-size:14px;">🎒 Doğum Çantası</div>
        <div style="display:flex;gap:6px;align-items:center;">
          <span class="badge green">${doneBag}/${totalBag}</span>
          <button class="btn btn-xs btn-ghost" onclick="toggleGebelikUiFlag('bag')">${showBagForm ? "Kapat" : "+ Ekle"}</button>
        </div>
      </div>
      <div class="progress-track" style="margin-bottom:8px;height:6px;">
        <div class="progress-fill" style="width:${totalBag ? Math.round((doneBag / totalBag) * 100) : 0}%;background:#10b981;"></div>
      </div>
      <div class="chip-row" style="margin-bottom:6px;">
        <div class="chip ${bagCatFilter === "all" ? "active" : ""}" onclick="setBagCatFilter('all')">Tümü</div>
        <div class="chip ${bagCatFilter === "anne" ? "active-rose" : ""}" onclick="setBagCatFilter('anne')">👩 Anne</div>
        <div class="chip ${bagCatFilter === "bebek" ? "active-amber" : ""}" onclick="setBagCatFilter('bebek')">👶 Bebek</div>
        <div class="chip ${bagCatFilter === "baba" ? "active-cyan" : ""}" onclick="setBagCatFilter('baba')">👨 Baba</div>
      </div>
      ${showBagForm ? `
        <div class="row" style="gap:6px;margin-bottom:8px;">
          <select id="pregBagCat" style="width:auto;margin:0;font-size:12px;">
            <option value="bebek">👶 Bebek</option>
            <option value="anne">👩 Anne</option>
            <option value="baba">👨 Baba</option>
          </select>
          <input id="pregBagInput" placeholder="Yeni eşya ekle..." style="margin:0;font-size:12px;" onkeydown="if(event.key==='Enter')addBagItem()" />
          <button class="btn btn-xs btn-green" onclick="addBagItem()">+</button>
        </div>` : ""}
      ${visibleBag.map(item => `
        <div class="list-item">
          <div style="flex:1;cursor:pointer;font-size:12.5px;${item.done ? "text-decoration:line-through;opacity:0.55;" : ""}" onclick="toggleBagItem('${item.id}')">
            ${item.done ? "✅" : "⬜"} ${escapeHtml(item.text)} <span class="muted" style="font-size:10px;">(${catLbl[item.cat] || ""})</span>
          </div>
          <button class="btn btn-xs btn-ghost" onclick="deleteBagItem('${item.id}')">✕</button>
        </div>
      `).join("")}
    </div>

    <div class="card" style="padding:12px 14px;">
      <div class="row" style="margin-bottom:6px;">
        <div style="font-weight:700;font-size:14px;">🍼 Bebek İsimleri</div>
        <button class="btn btn-xs btn-ghost" onclick="toggleGebelikUiFlag('name')">${showNameForm ? "Kapat" : "+ Ekle"}</button>
      </div>
      <button class="btn btn-sm btn-purple" style="width:100%;margin-bottom:8px;" onclick="kkPanel('isim')">🏆 İsim turnuvası</button>
      ${showNameForm ? `
        <div class="row" style="gap:6px;margin-bottom:8px;">
          <input id="pregNameInput" placeholder="İsim öner..." style="margin:0;font-size:12.5px;" onkeydown="if(event.key==='Enter')addBabyName()" />
          <select id="pregNameGender" style="width:auto;margin:0;font-size:12px;">
            <option value="unisex">✨</option>
            <option value="kiz">🩷 Kız</option>
            <option value="erkek">🩵 Erkek</option>
          </select>
          <button class="btn btn-sm btn-purple" onclick="addBabyName()">Ekle</button>
        </div>` : ""}
      ${sortedNames.length ? sortedNames.map(n => {
        const aLike = !!n.likes?.alperen;
        const zLike = !!n.likes?.zeynep;
        const match = aLike && zLike;
        const myLike = !!n.likes?.[me];
        return `
          <div class="list-item" style="${match ? "background:rgba(244,63,94,0.14);border-radius:10px;padding:6px 8px;" : ""}">
            <div style="flex:1;">
              <span style="font-weight:700;font-size:13.5px;">${escapeHtml(n.name)}</span>
              ${match ? `<span class="badge" style="background:rgba(244,63,94,0.22);color:#fda4af;margin-left:6px;font-size:10px;">💑 Ortak</span>` : ""}
              <div class="muted" style="font-size:10.5px;">Alperen: ${aLike ? "❤️" : "—"} • Zeynep: ${zLike ? "❤️" : "—"}</div>
            </div>
            <button class="btn btn-xs ${myLike ? "btn-rose" : "btn-ghost"}" onclick="toggleBabyNameLike(${n.id})">${myLike ? "❤️" : "🤍"}</button>
            <button class="btn btn-xs btn-ghost" onclick="deleteBabyName(${n.id})">✕</button>
          </div>`;
      }).join("") : `<div class="muted" style="font-size:12px;">İkiniz de ❤️ verdiğinizde Ortak Favori olarak en üste çıkar.</div>`}
    </div>

    <div class="card" style="padding:12px 14px;">
      <div class="row" style="cursor:pointer;" onclick="toggleGebelikUiFlag('counters')">
        <div>
          <div style="font-weight:700;font-size:13.5px;">👣 Hareket & Kasılma Sayaçları</div>
          <div class="muted" style="font-size:11px;">${info.weeks < 28 ? "Genelde 28. haftadan itibaren kullanılır (şimdilik gizli)" : "Aktif — tekme ve kasılma takibi"}</div>
        </div>
        <button class="btn btn-xs btn-ghost">${countersOpen ? "Gizle" : "Aç"}</button>
      </div>
      ${countersOpen ? `
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);">
          <div class="row" style="margin-bottom:6px;">
            <span style="font-weight:600;font-size:13px;">👣 Tekme: <b style="color:#fda4af;">${kickCount}/10</b> ${activeKickSession ? `(${kickElapsed} dk)` : ""}</span>
            <div style="display:flex;gap:5px;">
              <button class="btn btn-xs btn-purple" onclick="addKickTap()">+ Tekme</button>
              ${activeKickSession ? `<button class="btn btn-xs btn-green" onclick="saveKickSession(false)">Kaydet</button><button class="btn btn-xs btn-ghost" onclick="resetKickSession()">↺</button>` : ""}
            </div>
          </div>
          <div class="row" style="margin-top:8px;">
            <span style="font-weight:600;font-size:13px;">⏱️ Kasılma ${activeContraction ? `<b id="contractionLiveSec" style="color:#fbbf24;">${liveConSec} sn</b>` : ""}</span>
            <div style="display:flex;gap:5px;">
              <button class="btn btn-xs ${activeContraction ? "btn-rose" : "btn-cyan"}" onclick="toggleContractionTimer()">${activeContraction ? "⏹️ Bitti" : "▶️ Başladı"}</button>
              ${p.contractions.length ? `<button class="btn btn-xs btn-ghost" onclick="clearContractions()">Temizle</button>` : ""}
            </div>
          </div>
        </div>` : ""}
    </div>
  `;
}
