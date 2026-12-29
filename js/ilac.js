import { state, todayISO, daysUntil, escapeHtml, profileDisplayName, uzunTarih } from "./state.js?v=9.48.10";
import { pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { showToast, odakKoruyarak, sadeYazi } from "./ui.js?v=9.48.10";
import { bildirimOlur } from "./notify.js?v=9.48.10";
import { ilaclar as activeMeds, tarihiGecti, sikayetCoz, evdeBul, ayniEtken, antibiyotikMi, etiketler, siradakiGezi, seyahatKesesi } from "./ecza.js?v=9.48.10";
import { alisveriseEkle } from "./liste.js?v=9.48.10";
import { logOlay } from "./olaylar.js?v=9.48.10";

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
  selectedSymptom = sym === selectedSymptom ? "Tümü" : sym || "Tümü";
  medSearch = "";
  secili = null;
  triggerRender();
}

export function setMedSearchQuery(val) {
  medSearch = String(val || "");
  selectedSymptom = "Tümü";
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
  const yer = (document.getElementById("medYerInput")?.value || "").trim().slice(0, 40);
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
    yer,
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
          expiryDate: sktOku(m.expiryDate) || "",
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

// "12/2027", "12.2027", "31.12.2027" ve "2027-12-31" okunur; gün yazılmamışsa kutudaki gibi ayın son günüdür. Okunamazsa null.
export function sktOku(ham) {
  const s = String(ham || "").trim(), iki = (n) => String(n).padStart(2, "0");
  let y, a, g, m;
  if ((m = s.match(/^(\d{4})[-./](\d{1,2})(?:[-./](\d{1,2}))?$/))) [, y, a, g] = m;
  else if ((m = s.match(/^(?:(\d{1,2})[-./\s])?(\d{1,2})[-./\s](\d{4}|\d{2})$/))) [, g, a, y] = m;
  else return null;
  y = Number(y) < 100 ? 2000 + Number(y) : Number(y);
  a = Number(a);
  if (a < 1 || a > 12 || y < 2000 || y > 2099) return null;
  const son = new Date(Date.UTC(y, a, 0)).getUTCDate();
  g = g ? Number(g) : son;
  return g < 1 || g > son ? null : `${y}-${iki(a)}-${iki(g)}`;
}
export function editMedicineExpiry(id) {
  const m = (state.shared.medicines || []).find(x => x.id === id && !x.deleted);
  if (!m) return;
  const val = prompt(`${m.name} için son kullanma tarihi (kutuda yazdığı gibi, örneğin 12/2027. Silmek için boş bırak):`, m.expiryDate ? m.expiryDate.split("-").reverse().join(".") : "");
  if (val === null) return;
  const skt = val.trim() ? sktOku(val) : "";
  if (skt === null) { showToast("Bu tarihi okuyamadım. 12/2027 ya da 31.12.2027 gibi yaz.", { type: "error", duration: 4500 }); return; }
  m.expiryDate = skt;
  m.updatedAt = Date.now();
  pushSharedToCloud();
  showToast(skt ? `Son kullanma ${uzunTarih(skt)}.` : "Son kullanma tarihi silindi.", { type: "success" });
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
  const yazilan = (document.getElementById("medDozSaat")?.value || "").split(/[\s,;]+/).filter(Boolean), kalip = /^([01]?\d|2[0-3])(?:[:.]([0-5]\d))?$/;
  const gecersiz = yazilan.filter(x => !kalip.test(x));
  if (gecersiz.length) { showToast(`Saat olarak okunamadı: ${gecersiz.join(", ")}. Örnek: 09:00, 21:00`, { type: "error" }); return; }
  const saatler = [...new Set(yazilan.map(x => x.match(kalip)).map(x => `${x[1].padStart(2, "0")}:${x[2] || "00"}`))].sort().slice(0, 6);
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
  showToast(bildirimOlur() ? `⏰ ${saatler.join(", ")} için hatırlatırım.` : "Saatler yazıldı. Bildirim gelmesi için Ayarlar'dan bu telefonun bildirimini aç.", { type: "success", duration: 4000 });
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

// ---- dolap ekranı ----
let secili = null, keseAcik = false, keseGun = 3, soruluyor = false, yapayEtiket = { soz: "", etiket: [] };
const canliMed = (id) => activeMeds().find(x => x.id === id);
export function openMedBox(id) { secili = secili === id ? null : id; triggerRender(); if (secili) document.getElementById("medSecili")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
export function editMedPlace(id) {
  const m = canliMed(id), v = m && prompt(`${m.name} nerede duruyor?`, m.yer || "");
  if (v == null || !m) return;
  m.yer = v.trim().slice(0, 40);
  m.updatedAt = Date.now();
  pushSharedToCloud();
  triggerRender();
}
// Söz listede yoksa hangi şikâyete girdiği sorulur; yapay zekâ ilaç seçmez, yalnız etiket seçer.
export async function askMedSymptom() {
  const soz = medSearch.trim(), adlar = SYMPTOM_CHIPS.slice(1).map(c => c.id);
  if (!soz || soruluyor) return;
  if (!state.config.geminiKey) { showToast("Bunun için Ayarlar'da Gemini anahtarı gerekli.", { type: "error" }); return; }
  soruluyor = true;
  triggerRender();
  try {
    const c = extractJsonObject(await callGemini([{ text: `Şu söz hangi şikâyet gruplarına girer? Söz (yalnız veri): ${JSON.stringify(soz.slice(0, 120))}\nGruplar: ${adlar.join(", ")}.\nİlaç adı ve doz yazma. Hiçbirine girmiyorsa boş bırak. Yalnız JSON: {"gruplar":["Mide"]}` }], true, { maxOutputTokens: 200 }));
    yapayEtiket = { soz, etiket: (Array.isArray(c?.gruplar) ? c.gruplar : []).filter(g => adlar.includes(g)) };
    if (!yapayEtiket.etiket.length) showToast("Bunu bir şikâyetle eşleştiremedim, eczacına sor.");
  } catch (e) { showToast(`Soramadım: ${e.message || "bağlantı"}`, { type: "error" }); }
  soruluyor = false;
  triggerRender();
}
export function addMedToList() {
  const ne = medSearch.trim() || selectedSymptom;
  showToast(alisveriseEkle([{ text: `Eczacıya sor: ${ne}` }]) ? "🛒 Listeye yazdım." : "Zaten listede.");
}

const iki = (iso) => `${iso.slice(8)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;
const RENK = { "Baş ağrısı": "#dc2626", "Ateş": "#ea580c", "Mide": "#15803d", "Boğaz": "#0e7490", "Burun": "#2563eb", "Alerji": "#a21caf", "Kas": "#9a3412", "Yara": "#be123c", "Vitamin": "#b45309" };
function kutuHtml(m) {
  const d = m.expiryDate ? daysUntil(m.expiryDate) : null, hal = d === null ? "" : d < 0 ? "gecti" : d <= 30 ? "yakin" : "", e = etiketler(m)[0] || "";
  return `<button type="button" class="ec-kutu ${hal} ${secili === m.id ? "acik" : ""}" data-kayit="ilac-${m.id}" style="--r:${RENK[e] || "#475569"}" onclick="openMedBox(${m.id})" aria-label="${escapeHtml(m.name)}${d === null ? "" : d < 0 ? ", tarihi geçti" : `, son kullanma ${uzunTarih(m.expiryDate)}`}"><i></i><b>${escapeHtml(m.name)}</b><small>${d === null ? "tarih yok" : d < 0 ? "Tarihi geçti" : d <= 30 ? `${d} gün kaldı` : m.expiryDate.slice(5, 7) + "/" + m.expiryDate.slice(0, 4)}</small></button>`;
}
// Raflar kutuların durduğu yere göre ayrılır; yeri yazılmayanlar en altta bekler.
function dolapHtml(l) {
  const g = {};
  l.forEach(m => (g[m.yer || ""] ||= []).push(m));
  const raflar = Object.entries(g).sort(([a], [b]) => !a - !b || a.localeCompare(b, "tr"));
  return `<div class="ec-dolap">${raflar.map(([yer, x]) => `<div class="ec-raf"><small>${yer ? `📍 ${escapeHtml(yer)}` : raflar.length > 1 ? "Yeri yazılmadı" : "Kutuya dokun, nerede durduğunu yaz"}</small><div>${x.sort((a, b) => (a.expiryDate || "9999").localeCompare(b.expiryDate || "9999")).map(kutuHtml).join("")}</div></div>`).join("")}</div>`;
}
function ilacKarti(m, neden = "") {
  const d = m.expiryDate ? daysUntil(m.expiryDate) : null, gecti = tarihiGecti(m), yakin = d !== null && d >= 0 && d <= 30;
  const doz = m.dozlar?.[benKimim()], dozVar = doz && doz.son >= todayISO();
  return `<div class="ec-kart ${gecti ? "gecti" : ""}">
    <div class="row"><div style="min-width:0;flex:1;"><b>${escapeHtml(m.name)}</b>${m.activeIngredient ? `<small>${escapeHtml(m.activeIngredient)} • ${escapeHtml(m.qty || "1 kutu")}</small>` : ""}</div><button class="btn btn-xs btn-ghost" onclick="deleteMedicine(${m.id})">✓ Bitti</button></div>
    ${neden ? `<div class="ec-neden">Uyduğu şikâyetler: ${escapeHtml(neden)}</div>` : ""}
    <div class="ec-etiket"><button type="button" class="yer" onclick="editMedPlace(${m.id})">📍 ${escapeHtml(m.yer || "Yerini yaz")}</button><button type="button" class="${gecti ? "kirmizi" : yakin ? "sari" : ""}" onclick="editMedicineExpiry(${m.id})">${!m.expiryDate ? "Tarihini yaz" : gecti ? `Tarihi geçti (${iki(m.expiryDate)})` : `Son kullanma ${iki(m.expiryDate)}`}</button>${(m.symptoms || []).filter(s => s !== "Genel").map(s => `<span>${escapeHtml(s)}</span>`).join("")}</div>
    ${m.notes ? `<small>${escapeHtml(m.notes)}</small>` : ""}
    ${antibiyotikMi(m) ? `<div class="ec-uyari">Antibiyotik. Yalnız doktor bu hastalık için yazdıysa kullanılır.</div>` : ""}
    ${gecti ? `<div class="ec-uyari">Tarihi geçmiş, kullanma. Eczaneye bırakabilirsin.</div>` : `<button class="btn btn-xs ${dozVar ? "btn-cyan" : "btn-ghost"}" onclick="toggleMedDose(${m.id})">⏰ ${dozVar ? `${doz.saatler.join(", ")} • ${doz.son.slice(8)}.${doz.son.slice(5, 7)} tarihine kadar` : "Saatinde hatırlat"}</button>`}
    ${dozAcik === m.id ? `<div class="muted" style="font-size:12px;margin:7px 0 4px;">Saatleri doktorunun söylediği gibi yaz.</div>
      <div class="row" style="gap:5px;"><input id="medDozSaat" placeholder="09:00, 21:00" value="${dozVar ? doz.saatler.join(", ") : ""}" style="margin:0;flex:1;" /><input id="medDozGun" type="number" min="1" placeholder="Kaç gün" style="margin:0;width:88px;" /><button class="btn btn-xs btn-green" onclick="saveMedDose(${m.id})">Kaydet</button>${dozVar ? `<button class="btn btn-xs btn-ghost" onclick="stopMedDose(${m.id})">Kapat</button>` : ""}</div>` : ""}
  </div>`;
}

function cevapHtml() {
  const soz = medSearch.trim(), coz = sikayetCoz(soz), etiket = selectedSymptom !== "Tümü" ? [selectedSymptom] : coz.etiket.length ? coz.etiket : yapayEtiket.soz === soz ? yapayEtiket.etiket : [];
  const ham = soz || selectedSymptom, ne = ham.charAt(0).toLocaleUpperCase("tr-TR") + ham.slice(1), { uygun, gecmis, antibiyotik, cift, aldigin } = evdeBul(soz, etiket);
  if (coz.acil) return `<div class="ec-acil"><b>${coz.acil}</b><div class="row"><a class="btn btn-sm" href="tel:112">112'yi ara</a><a class="btn btn-sm btn-ghost" href="tel:114">114'ü ara</a></div></div>`;
  const tanindi = etiket.length > 0;
  return `<div class="ec-cevap"><b>${uygun.length ? `${escapeHtml(ne)} için evde ${uygun.length} kutu var` : `${escapeHtml(ne)} için evde uygun kutu yok`}</b>
      ${tanindi && etiket.length > 1 ? `<small>Baktığım şikâyetler: ${escapeHtml(etiket.join(", ").toLocaleLowerCase("tr-TR"))}</small>` : ""}
      ${cift.map(c => `<div class="ec-uyari">${c.l.map(m => escapeHtml(m.name)).join(" ve ")} aynı etken maddeyi (${escapeHtml(c.etken)}) taşıyor. Birlikte alma.</div>`).join("")}
      ${aldigin.map(m => `<div class="ec-uyari">Şu an ${escapeHtml(m.name)} kullanıyorsun. Aşağıda onunla aynı etken maddeyi taşıyan var, eczacına sor.</div>`).join("")}
      ${uygun.length ? "" : `<div class="row" style="justify-content:flex-start;gap:7px;margin-top:8px;"><button class="btn btn-sm" onclick="addMedToList()">🛒 Listeye yaz, eczacıya sorayım</button>${!tanindi && soz.length > 2 ? `<button class="btn btn-sm btn-ghost" ${soruluyor ? "disabled" : ""} onclick="askMedSymptom()">${soruluyor ? "Bakıyorum…" : "Hangi şikâyete girer?"}</button>` : ""}</div>`}</div>
    ${uygun.map(x => ilacKarti(x.m, x.uyan.join(", ").toLocaleLowerCase("tr-TR"))).join("")}
    ${antibiyotik.length ? `<div class="ec-not">Dolapta antibiyotik de var (${antibiyotik.map(m => escapeHtml(m.name)).join(", ")}). Doktor yazmadan kullanılmaz, o yüzden önermedim.</div>` : ""}
    ${gecmis.length ? `<div class="ec-not">Tarihi geçtiği için saymadım: ${gecmis.map(m => escapeHtml(m.name)).join(", ")}.</div>` : ""}`;
}

export function toggleTravelPouch() { keseAcik = !keseAcik; triggerRender(); }
export function setPouchDays(v) { keseGun = Math.min(60, Math.max(1, parseInt(v, 10) || 1)); triggerRender(); }
const gunSonra = (iso, n) => { const t = new Date(`${iso}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
function keseVeri() {
  const g = siradakiGezi(), bas = g ? (g.startDate > todayISO() ? g.startDate : todayISO()) : todayISO(), son = g ? g.endDate || g.startDate : gunSonra(bas, keseGun - 1);
  return { g, ...seyahatKesesi(bas, son) };
}
export function pouchToSuitcase() {
  const { g, doz, kucuk } = keseVeri();
  if (!g) return;
  const now = Date.now(), l = [...doz.map(d => ({ text: `${d.m.name}: ${d.adet} doz`, who: d.kim })), ...kucuk.filter(k => k.m && !doz.some(d => d.m.id === k.m.id)).map(k => ({ text: k.m.name, who: "İkimiz" }))];
  const yeni = l.filter((x, i) => l.findIndex(y => y.text === x.text && y.who === x.who) === i && !(g.packing || []).some(p => p.text === x.text && p.who === x.who));
  g.packing = [...(g.packing || []), ...yeni.map((x, i) => ({ id: now + i, ...x, cat: "Sağlık", done: false }))];
  g.updatedAt = now;
  pushSharedToCloud();
  showToast(yeni.length ? `🧳 ${yeni.length} ilaç ${g.title} valizine yazıldı.` : "Hepsi zaten valizde.", { type: "success" });
}
function keseHtml() {
  const { g, gun, doz, kucuk } = keseVeri();
  return `<div class="ec-kese"><div class="row"><b>🧳 ${g ? `${escapeHtml(g.title)}, ${gun} gün` : `${gun} günlük kese`}</b>${g ? "" : `<label>Gün <input type="number" min="1" max="60" value="${keseGun}" onchange="setPouchDays(this.value)" /></label>`}</div>
    ${doz.length ? `<small>Saatinde alınanlar</small>${doz.map(d => `<div class="ec-satir"><span>${escapeHtml(d.m.name)} <em>${d.kim}</em></span><b>${d.adet} doz</b></div>`).join("")}<p>Sizin yazdığınız saatlerden hesapladım. Yol uzarsa diye bir günlük fazlasını koymayı eczacınıza sorun.</p>` : `<p>Saati yazılmış ilaç yok. Yazarsan kaç doz gerektiğini hesaplarım.</p>`}
    <small>Küçük paket, evdekilerden</small>${kucuk.map(k => `<div class="ec-satir ${k.m ? "" : "yok"}"><span>${k.ad}</span><b>${k.m ? `${escapeHtml(k.m.name)}${k.m.yer ? ` <em>📍 ${escapeHtml(k.m.yer)}</em>` : ""}` : "evde yok"}</b></div>`).join("")}
    ${g && (doz.length || kucuk.some(k => k.m)) ? `<button class="btn btn-sm" style="width:100%;margin-top:10px;" onclick="pouchToSuitcase()">Valiz listesine yaz</button>` : ""}</div>`;
}

export function renderIlacDolabiHtml() {
  const all = activeMeds(), gecen = all.filter(tarihiGecti).length, yakin = all.filter(m => m.expiryDate && !tarihiGecti(m) && daysUntil(m.expiryDate) <= 30).length;
  const ariyor = Boolean(medSearch.trim()) || selectedSymptom !== "Tümü", ayni = ayniEtken(all.filter(m => !tarihiGecti(m))), s = secili && canliMed(secili);
  return `<div class="ec">
    <input class="ec-ara" type="search" aria-label="Şikâyet ya da ilaç ara" placeholder="Neyin var? Grip, başım ağrıyor…" value="${escapeHtml(medSearch)}" oninput="setMedSearchQuery(this.value)" />
    <div class="ec-cipler">${SYMPTOM_CHIPS.slice(1).map(c => `<button type="button" class="chip ${selectedSymptom === c.id ? "active" : ""}" onclick="setMedSymptomFilter('${c.id}')">${c.label}</button>`).join("")}</div>
    ${ariyor ? cevapHtml() : `
      ${all.length ? dolapHtml(all) : `<div class="empty" style="padding:18px 8px;">Dolap boş. Kutunun fotoğrafını çek, adını ve tarihini ben yazayım.</div>`}
      ${s ? `<div id="medSecili">${ilacKarti(s)}</div>` : ""}
      ${gecen || yakin ? `<div class="ec-not">${[gecen ? `${gecen} kutunun tarihi geçti` : "", yakin ? `${yakin} kutunun tarihi 30 gün içinde doluyor` : ""].filter(Boolean).join(", ")}.</div>` : ""}
      ${ayni.map(a => `<div class="ec-ayni"><b>Aynı şey, farklı kutu</b><div>${a.l.map(m => `<button type="button" onclick="openMedBox(${m.id})">${escapeHtml(m.name)}</button>`).join("<i>=</i>")}</div><small>Etken madde: ${escapeHtml(a.etken)}. Birlikte alma. Biri evdeyken ötekini satın alman gerekmez.</small></div>`).join("")}`}
    <div class="ec-dugme"><label class="btn btn-sm">${medScanBusy ? "Okunuyor…" : "📸 Kutuyu tara"}<input type="file" accept="image/*" capture="environment" hidden ${medScanBusy ? "disabled" : ""} onchange="handleMedPhotoScan(event)" /></label><button class="btn btn-sm btn-ghost" onclick="toggleMedAddForm()">${medAddOpen ? "Kapat" : "Elle ekle"}</button><button class="btn btn-sm btn-ghost" onclick="toggleTravelPouch()">🧳 Seyahat kesesi</button></div>
    ${medAddOpen ? `<div class="ec-kart"><input id="medNameInput" placeholder="İlacın adı (Parol 500 mg)" />
      <div class="grid-2"><input id="medActiveInput" placeholder="Etken madde" /><input id="medExpiryInput" type="date" aria-label="Son kullanma tarihi" /></div>
      <div class="grid-2"><input id="medSymInput" placeholder="Ne için (Ateş, Mide)" /><input id="medQtyInput" placeholder="Miktar (1 kutu)" /></div>
      <input id="medYerInput" placeholder="Nerede duruyor (Mutfak üst dolap)" list="medYerler" /><datalist id="medYerler">${[...new Set(all.map(m => m.yer).filter(Boolean))].map(y => `<option value="${escapeHtml(y)}">`).join("")}</datalist>
      <input id="medNotesInput" placeholder="Kısa not" /><button class="btn btn-green btn-sm" style="width:100%;" onclick="addMedicineManual()">Dolaba koy</button></div>` : ""}
    ${keseAcik ? keseHtml() : ""}
    <p class="ec-dip">Dolapta yazılı olanı gösterir, teşhis koymaz, doz söylemez. Kullanmadan önce kâğıdını oku. Başka ilaç kullanıyorsan ya da emin değilsen önce eczacına sor.</p>
  </div>`;
}
