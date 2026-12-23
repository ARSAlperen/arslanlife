import { renderUstaBobPanelHtml, registerUstaBobHook } from "./ustabob.js?v=8.56.0";
import { evKancasi } from "./akilliev.js?v=8.56.0";
import {
  state, saveLocal, todayISO, currentMonthKey, formatShortDate, daysUntil, escapeHtml, profileDisplayName
} from "./state.js?v=8.56.0";
import { pushSharedToCloud } from "./firebase.js?v=8.56.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.56.0";
import { showToast, sadeYazi, shareViaWhatsApp, WA_ICON_SVG } from "./ui.js?v=8.56.0";
import { sendNtfy } from "./notify.js?v=8.56.0";
import { faturaVadesi, faturaTutari } from "./brifing.js?v=8.56.0";
import { logOlay } from "./olaylar.js?v=8.56.0";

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

// Banka dökümünde adlar büyük harf gelir. 5 harften uzun adlar her yerde, 4 harfliler sözcük başında, kısalar tek başına aranır.
const EXPENSE_RULES = [
  ["Market", "yemeksepeti market,getir buyuk,getir carsi"],
  ["Yeme-İçme", "starbucks,kahve,coffee,cafe,kafe,restoran,restaurant,lokanta,kebap,burger,pizza,doner,yemeksepeti,trendyol yemek,getiryemek,getir yemek,mcdonald,mc donald,espresso,roastery,pastane,bistro"],
  ["Market", "migros,carrefour,bim,a101,sok,macro,file market,getir,manav,kasap,firin,market"],
  ["Fatura & Abonelik", "elektrik,su,aski,iski,dogalgaz,baskentgaz,enerjisa,turkcell,vodafone,turk telekom,superonline,netflix,spotify,apple com,youtube,icloud,amazon prime,exxen,blutv,aidat,kira,sigorta,vergi"],
  ["Ulaşım & Yakıt", "opet,shell,bp,petrol ofisi,aytemiz,total,akaryakit,otopark,hgs,ogs,taksi,uber,thy,turk hava yol,pegasus,ajet,tcdd,ego,iett,metro"],
  ["Alışveriş", "trendyol,hepsiburada,amazon,zara,mango,hm,h m,lcw,lc waikiki,mavi,boyner,decathlon,ikea,mediamarkt,media markt,teknosa,vatan,apple store,sephora,watsons,gratis,koton,pull bear,bershka,nike,adidas"],
  ["Sağlık & Spor", "eczane,hastane,klinik,doktor,dis,pilates,macfit,spor,fitness,saglik"],
  ["Eğlence", "sinema,cineverse,paribu,biletix,passo,bubilet,playstation,psn,steam,konser,tiyatro,muze"]
].map(([kat, l]) => [kat, l.split(",").map(k => (k.length > 4 ? k : k.length === 4 && k !== "kira" ? ` ${k}` : ` ${k} `))]);

// Kategorisi elle düzeltilen işyeri hatırlanır. Anahtar ilk iki sözcüktür: "MIGROS 4231 ANKARA" da "Migros" da aynı yeri bulur.
const isyeriAnahtari = (m) => sadeYazi(m).split(" ").filter(x => !/^\d+$/.test(x) && x.length > 1).slice(0, 2).join(" ");
function ogrenilenKategori(merchant) {
  const l = state.shared.harcamaTurleri || {}, k = isyeriAnahtari(merchant);
  return (l[k] || l[k.split(" ")[0]])?.r || "";
}

function guessExpenseCategory(merchant) {
  const ogrenilen = ogrenilenKategori(merchant);
  if (ogrenilen) return ogrenilen;
  const s = ` ${sadeYazi(merchant)} `;
  return EXPENSE_RULES.find(([, l]) => l.some(k => s.includes(k)))?.[0] || "Diğer";
}

const EV_TABS = ["fatura", "harcama", "arac", "radar", "ustabob", "akilli"];
export function setEvTab(tab) {
  currentEvTab = EV_TABS.includes(tab) ? tab : "fatura";
  tab = currentEvTab;
  EV_TABS.forEach(t => {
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
  const m = sadeYazi(merchant).replace(/ /g, "").slice(0, 18);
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

// Aynı alışveriş iki yoldan gelebilir: fişi çekilir ya da elle yazılır, sonra ekstrede de çıkar.
// Tutar kuruşu kuruşuna aynı, gün farkı en çok 3 ve kaynak farklıysa aynı alışveriş sayılır.
function ayniAlisveris(date, amount, merchant, kaynak) {
  const ilk = isyeriAnahtari(merchant).split(" ")[0], tur = guessExpenseCategory(merchant);
  return activeExpenses().find(e => (e.source || "Elle") !== kaynak
    && Math.round(e.amount * 100) === Math.round(amount * 100)
    && Math.abs((Date.parse(e.date) - Date.parse(date)) / 86400000) <= 3
    && (isyeriAnahtari(e.merchant).split(" ")[0] === ilk || (["Elle", "JARVIS"].includes(e.source || "Elle") && tur !== "Diğer" && e.category === tur)));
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
    if (ayniAlisveris(date, amt, merchant, sourceLabel)) { skipped++; return; }
    const cat = ogrenilenKategori(merchant) ? ogrenilenKategori(merchant) : EXPENSE_CATS.some(c => c.id === r.category) ? r.category : guessExpenseCategory(merchant);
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

export function fileToBase64Resized(file) {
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

// "kahve 180", "dün taksi 240,50", "1.250 market" gibi tek satırı okur.
function harcamaOku(ham) {
  let s = String(ham || "").trim(), gun = 0;
  s = s.replace(/(^|\s)(dün|bugün|evvelsi gün)(?=\s|$)/gi, (_, b, g) => { gun = /^d/i.test(g) ? 1 : /^e/i.test(g) ? 2 : 0; return " "; });
  const sayilar = [...s.matchAll(/(?:^|\s)(\d[\d.,]*)\s*(?:₺|tl|lira)?(?=\s|$)/gi)];
  const m = sayilar[sayilar.length - 1], tutar = m && parseTrNumber(m[1]);
  if (!tutar) return null;
  const ad = (s.slice(0, m.index) + " " + s.slice(m.index + m[0].length)).replace(/\s+/g, " ").trim();
  const t = new Date(); t.setDate(t.getDate() - gun);
  return { ad: ad ? ad[0].toLocaleUpperCase("tr-TR") + ad.slice(1) : "Harcama", tutar: Math.abs(tutar), tarih: `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}` };
}
export function addQuickExpense() {
  const kutu = document.getElementById("hizliHarcama"), h = harcamaOku(kutu?.value);
  if (!h) { showToast("Ne ve kaç lira olduğunu yaz, örneğin \"kahve 180\".", { type: "error" }); return; }
  if (!Array.isArray(state.shared.expenses)) state.shared.expenses = [];
  const now = Date.now(), kat = guessExpenseCategory(h.ad);
  state.shared.expenses.unshift({ id: now, updatedAt: now, date: h.tarih, merchant: h.ad.slice(0, 80), amount: Math.round(h.tutar * 100) / 100, category: kat, owner: profileDisplayName(), source: "Elle" });
  selectedExpenseMonth = h.tarih.slice(0, 7);
  kutu.value = "";
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(`${catMeta(kat).icon} ${h.ad}: ${h.tutar.toLocaleString("tr-TR")} ₺ (${kat})`, { type: "success", undoLabel: "Geri Al", onUndo: () => deleteExpenseItem(now) });
}

let acikHarcama = null;
export function toggleExpenseCategory(id) { acikHarcama = acikHarcama === id ? null : id; renderEv(); }
export function setExpenseCategory(id, sira) {
  const e = activeExpenses().find(x => x.id === id), kat = EXPENSE_CATS[sira]?.id;
  if (!e || !kat) return;
  const k = isyeriAnahtari(e.merchant), now = Date.now();
  const l = activeExpenses().filter(x => x.id === id || (k && isyeriAnahtari(x.merchant) === k)).filter(x => x.category !== kat);
  l.forEach(x => { x.category = kat; x.updatedAt = now; });
  if (k) state.shared.harcamaTurleri = { ...(state.shared.harcamaTurleri || {}), [k]: { r: kat, t: now } };
  acikHarcama = null;
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(`${e.merchant} artık ${kat}${l.length > 1 ? `, ${l.length} kayıt düzeldi` : ""}. Sonrakileri de böyle yazarım.`, { type: "success", duration: 4000 });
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

let duzenlenenFatura = null;
let faturaFotoMesgul = false;
let faturaTaslak = null; // fotoğraftan okunan, henüz kaydedilmemiş bilgi

const ayKaydir = (ay, n) => { const [y, m] = ay.split("-").map(Number), t = new Date(y, m - 1 + n, 1); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}`; };
const ayFarki = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
// Kalan taksit: bu ay ödenmediyse bu ay da sayılır.
function kalanTaksit(b, mk) {
  if (!b.sonAy) return 0;
  const bas = b.ilkAy > mk ? b.ilkAy : mk;
  return Math.max(0, ayFarki(bas, b.sonAy) + 1 - (b.paidMonths || []).filter(m => m >= bas && m <= b.sonAy).length);
}

export function billKindChanged() {
  document.getElementById("billTaksitInput")?.classList.toggle("hidden", document.getElementById("billKindSelect")?.value !== "Taksit");
}

export function addBill() {
  const oku = (id) => (document.getElementById(id)?.value || "").trim();
  const name = oku("billNameInput"), kind = oku("billKindSelect") || "Fatura", mk = currentMonthKey();
  const amount = Math.abs(parseTrNumber(oku("billAmountInput")) || 0), buAy = Math.abs(parseTrNumber(oku("billMonthInput")) || 0);
  const dueDay = Math.max(1, Math.min(31, parseInt(oku("billDueDayInput"), 10) || 15));
  if (!name) { showToast("Ödemenin adını yaz.", { type: "error" }); return; }
  const now = Date.now(), eski = duzenlenenFatura && state.shared.bills.find(x => x.id === duzenlenenFatura);
  const b = eski || { id: now, paidMonths: [] };
  let sonAy = "", ilkAy = "";
  if (kind === "Taksit") {
    const kac = parseInt(oku("billTaksitInput"), 10);
    if (!(kac > 0)) { showToast("Kaç taksit kaldığını yaz.", { type: "error" }); return; }
    // İlk ödenecek ay: bu ay ödendiyse ya da yeni eklenen taksidin günü geçtiyse gelecek ay.
    ilkAy = b.ilkAy || (dueDay < new Date().getDate() && !(b.paidMonths || []).includes(mk) ? ayKaydir(mk, 1) : mk);
    const bas = (b.paidMonths || []).includes(mk) || ilkAy > mk ? ayKaydir(mk, 1) : mk;
    sonAy = ayKaydir(bas, kac - 1);
  }
  const tutarlar = { ...(b.tutarlar || {}) };
  if (buAy) tutarlar[faturaTaslak?.ay || mk] = buAy; else if (eski && !faturaTaslak) delete tutarlar[mk];
  Object.assign(b, { name, kind, amount: amount || (eski ? 0 : buAy), dueDay, sonAy, ilkAy, tutarlar, updatedAt: now });
  if (!eski) {
    state.shared.bills.unshift(b);
    logOlay("ev", "fatura", name, `${kind} eklendi${b.amount ? " • " + b.amount + " TL" : ""}`);
  }
  duzenlenenFatura = null;
  faturaTaslak = null;
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(eski ? `${name} güncellendi.` : `${name} eklendi.`, { type: "success" });
}

// Fatura fotoğrafı formu doldurur, kaydetmek kişiye kalır. Kayıtlı bir faturaya benziyorsa onun bu ayki tutarı olur.
export async function handleBillPhoto(event) {
  const file = event?.target?.files?.[0];
  if (event?.target) event.target.value = "";
  if (!file || faturaFotoMesgul) return;
  if (!state.config.geminiKey) { showToast("Fatura okumak için Ayarlar'dan Gemini API anahtarı eklemelisin.", { type: "error" }); return; }
  faturaFotoMesgul = true;
  renderEv();
  try {
    const kayitli = activeBills();
    const p = extractJsonObject(await callGemini([
      { text: `Bu bir Türkiye faturasının fotoğrafı ya da ekran görüntüsü. Bugün ${todayISO()}. SADECE şu JSON'u döndür:
{"kurum":"kısa ad (örn. Enerjisa)","tur":"Elektrik|Su|Doğalgaz|İnternet|Telefon|Aidat|Diğer","tutar":845.3,"sonOdeme":"YYYY-MM-DD","kayitliAd":"aşağıdaki listeden bu faturayla aynı olan adı birebir yaz, yoksa boş bırak"}
Okuyamadığın alanı boş bırak, uydurma. Kayıtlı faturalar: ${kayitli.map(b => b.name).join(", ") || "yok"}` },
      { inlineData: { mimeType: "image/jpeg", data: await fileToBase64Resized(file) } }
    ], true)) || {};
    const tutar = typeof p.tutar === "number" ? p.tutar : Math.abs(parseTrNumber(p.tutar) || 0);
    if (!(tutar > 0)) throw new Error("tutar görünmüyor, daha yakından çek");
    const son = parseTrDate(p.sonOdeme), b = kayitli.find(x => p.kayitliAd && sadeYazi(x.name) === sadeYazi(p.kayitliAd));
    duzenlenenFatura = b?.id || null;
    faturaTaslak = { ad: b?.name || (p.tur && p.tur !== "Diğer" ? p.tur : p.kurum) || "", tutar, gun: son ? Number(son.slice(8)) : 0, ay: son ? son.slice(0, 7) : currentMonthKey() };
    showToast(`${faturaTaslak.ad || "Fatura"}: ${tutar.toLocaleString("tr-TR")} ₺ okundu. Kontrol edip kaydet.`, { type: "success", duration: 5000 });
  } catch (e) {
    showToast("Fatura okunamadı: " + (e.message || "bağlantı"), { type: "error", duration: 4000 });
  } finally {
    faturaFotoMesgul = false;
    renderEv();
    if (faturaTaslak) document.getElementById("billNameInput")?.scrollIntoView({ block: "center", behavior: "smooth" });
  }
}

export function toggleBillPaid(id, ay = "") {
  const b = state.shared.bills.find(x => x.id === id);
  if (!b) return;
  const mk = ay || currentMonthKey();
  if (!Array.isArray(b.paidMonths)) b.paidMonths = [];
  if (b.paidMonths.includes(mk)) b.paidMonths = b.paidMonths.filter(m => m !== mk);
  else { b.paidMonths.push(mk); logOlay("ev", "fatura", b.name || "Fatura", mk === currentMonthKey() ? "Bu ay ödendi" : "Gelecek ay için ödendi"); }
  b.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEv();
}

export function editBill(id) {
  duzenlenenFatura = id || null;
  faturaTaslak = null;
  renderEv();
  if (id) document.getElementById("billNameInput")?.scrollIntoView({ block: "center", behavior: "smooth" });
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

// Araç işleri ve "Yaptırdım" deyince bir sonrakinin kaç ay sonraya yazılacağı.
const ARAC_ISLERI = [["TÜVTÜRK Muayene", "🔧", 24], ["Trafik Sigortası", "🛡️", 12], ["Kasko", "🚘", 12], ["Periyodik Bakım", "🛢️", 12], ["MTV Ödemesi", "📄", 6], ["Lastik Değişimi", "🛞", 6]];
let duzenlenenArac = null;

// Kilometre ortak tek kayıttır: { km, tarih, onceki, updatedAt }. Günlük ortalama iki okuma arasından çıkar.
export function aracKmDurumu(v, k = state.shared.aracKm, bugun = todayISO()) {
  if (!v?.kmHedef || !k?.km) return null;
  const gun = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  const o = k.onceki, aralik = o ? gun(o.tarih, k.tarih) : 0, gunluk = aralik >= 7 && k.km > o.km ? (k.km - o.km) / aralik : 0;
  const tahmin = Math.round(k.km + gunluk * Math.max(0, gun(k.tarih, bugun))), kalan = v.kmHedef - tahmin;
  return { kalan, gun: gunluk ? Math.max(0, Math.round(kalan / gunluk)) : null, tahmini: tahmin !== k.km };
}
const kmYaz = (n) => Math.abs(Math.round(n)).toLocaleString("tr-TR");
const kmOku = (s) => Number(String(s || "").replace(/\D/g, "")) || 0;
export function saveVehicleKm() {
  const km = kmOku(document.getElementById("vehKmNow")?.value), k = state.shared.aracKm;
  if (!km) { showToast("Göstergedeki kilometreyi yaz.", { type: "error" }); return; }
  if (k?.km > km && !confirm(`Son kayıt ${kmYaz(k.km)} km. ${kmYaz(km)} km doğru mu?`)) return;
  // Kısa aralıkla girilen okuma ortalamayı bozmasın: eski okuma en az bir hafta öncesinden kalır.
  const uzak = k && Date.parse(todayISO()) - Date.parse(k.tarih) >= 7 * 86400000;
  const onceki = !k || k.km > km ? null : uzak || !k.onceki ? { km: k.km, tarih: k.tarih } : k.onceki;
  state.shared.aracKm = { km, tarih: todayISO(), onceki, updatedAt: Date.now() };
  document.activeElement?.blur?.();
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(`${kmYaz(km)} km kaydedildi.`, { type: "success" });
}

const ayEkle = (iso, ay) => {
  const [y, m, g] = iso.split("-").map(Number);
  const son = new Date(y, m + ay, 0).getDate(); // hedef ayın son günü
  const t = new Date(y, m - 1 + ay, Math.min(g, son), 12);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};
// MTV ocak ve temmuz sonunda ödenir; ötekiler dönemi kadar ileri gider.
// Sigorta süresi dolmadan yenilenirse yeni dönem eskisinin bittiği günden başlar.
function sonrakiAracTarihi(v, bugun = todayISO()) {
  if (v.type === "MTV Ödemesi") {
    const son = v.dueDate > bugun ? v.dueDate : bugun, y = Number(son.slice(0, 4));
    return [`${y}-01-31`, `${y}-07-31`, `${y + 1}-01-31`].find(t => t > son);
  }
  const ay = ARAC_ISLERI.find(x => x[0] === v.type)?.[2] || 12;
  const bastan = /Sigorta|Kasko/i.test(v.type) && v.dueDate > bugun ? v.dueDate : bugun;
  return ayEkle(bastan, ay);
}

export function vehicleTypeChanged() {
  document.getElementById("vehFreeInput")?.classList.toggle("hidden", document.getElementById("vehTypeSelect")?.value !== "diger");
}

export function editVehicleItem(id) {
  duzenlenenArac = id || null;
  renderEv();
  if (id) document.getElementById("vehTypeSelect")?.scrollIntoView({ block: "center", behavior: "smooth" });
}

export function addVehicleItem() {
  const secim = document.getElementById("vehTypeSelect")?.value || ARAC_ISLERI[0][0];
  const type = secim === "diger" ? (document.getElementById("vehFreeInput")?.value || "").trim() : secim;
  const dueDate = document.getElementById("vehDateInput")?.value || "";
  const note = (document.getElementById("vehNoteInput")?.value || "").trim();
  const kmHedef = kmOku(document.getElementById("vehKmInput")?.value), kmAralik = kmOku(document.getElementById("vehKmStep")?.value);
  if (!type) { showToast("Ne takip edilecek, adını yaz.", { type: "error" }); return; }
  if (!dueDate) { showToast("Lütfen son geçerlilik / randevu tarihini seç.", { type: "error" }); return; }
  const now = Date.now(), v = duzenlenenArac && state.shared.vehicle.find(x => x.id === duzenlenenArac);
  if (v) Object.assign(v, { type, dueDate, note, kmHedef, kmAralik, updatedAt: now });
  else state.shared.vehicle.unshift({ id: now, updatedAt: now, type, dueDate, note, kmHedef, kmAralik });
  duzenlenenArac = null;
  saveLocal();
  pushSharedToCloud();
  renderEv();
  showToast(`${type}: ${formatShortDate(dueDate)} kaydedildi.`, { type: "success" });
}

export function vehicleDone(id) {
  const v = state.shared.vehicle.find(x => x.id === id);
  if (!v) return;
  const once = { dueDate: v.dueDate, sonYapilan: v.sonYapilan || "", kmHedef: v.kmHedef || 0 };
  const kaydet = () => { v.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(); renderEv(); };
  v.dueDate = sonrakiAracTarihi(v);
  v.sonYapilan = todayISO();
  if (v.kmHedef) v.kmHedef = v.kmAralik && state.shared.aracKm?.km ? state.shared.aracKm.km + v.kmAralik : 0;
  kaydet();
  showToast(`${v.type} tamam. Sıradaki: ${formatShortDate(v.dueDate)} ${v.dueDate.slice(0, 4)}. Tarih farklıysa ✏️ ile düzelt.`, {
    type: "success", duration: 7000, undoLabel: "Geri Al",
    onUndo: () => { Object.assign(v, once); kaydet(); }
  });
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
  activeBills().forEach(b => {
    const v = faturaVadesi(b, todayISO());
    if (!v || v.kalan > 5) return;
    alerts.push({
      kind: "ev",
      git: ["ev", "fatura", `fatura-${b.id}`],
      icon: b.kind === "Abonelik" ? "🔄" : "💡",
      title: `${b.name}${faturaTutari(b, v.ay) ? ` (${faturaTutari(b, v.ay).toLocaleString("tr-TR")} ₺)` : ""}`,
      badge: v.kalan < 0 ? `${-v.kalan}g geçti` : v.kalan === 0 ? "Bugün" : `${v.kalan}g kaldı`,
      date: v.gun,
      urgent: v.kalan <= 1
    });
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
      return;
    }
    const k = aracKmDurumu(v);
    if (k && (k.kalan <= 1000 || (k.gun != null && k.gun <= 14))) alerts.push({
      kind: "ev", git: ["ev", "arac", `arac-${v.id}`], icon: "🚗", title: v.type,
      badge: k.kalan <= 0 ? `${kmYaz(k.kalan)} km geçti` : `${kmYaz(k.kalan)} km`, date: "", urgent: k.kalan <= 300
    });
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
    const buAyki = bills.filter(b => !b.sonAy || (b.sonAy >= mk && (b.ilkAy || "") <= mk));
    const totalMonthly = buAyki.reduce((s, b) => s + faturaTutari(b, mk), 0);
    const paidTotal = buAyki.filter(b => (b.paidMonths || []).includes(mk)).reduce((s, b) => s + faturaTutari(b, mk), 0);
    const duz = bills.find(b => b.id === duzenlenenFatura), taslak = faturaTaslak, tur = duz?.kind || "Fatura";
    const ayAdi = new Date((taslak?.ay || mk) + "-15T12:00:00").toLocaleDateString("tr-TR", { month: "long" });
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
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;">${duz ? `✏️ ${escapeHtml(duz.name)}` : "+ Fatura, abonelik ya da taksit ekle"}</div>
          ${duz || taslak ? `<button class="btn btn-xs btn-ghost" onclick="editBill()">Vazgeç</button>` : `<label class="btn btn-xs btn-purple" style="cursor:pointer;margin:0;">${faturaFotoMesgul ? "⏳ Okunuyor..." : "📸 Faturayı çek"}<input type="file" accept="image/*" style="display:none;" ${faturaFotoMesgul ? "disabled" : ""} onchange="handleBillPhoto(event)" /></label>`}
        </div>
        <div class="grid-2" style="gap:8px;">
          <input id="billNameInput" placeholder="Ad (örn. Elektrik, Netflix, Aidat)" value="${escapeHtml(taslak?.ad || duz?.name || "")}" />
          <select id="billKindSelect" onchange="billKindChanged()">
            ${[["Fatura", "💡"], ["Abonelik", "🔄"], ["Kira / Aidat", "🏠"], ["Taksit", "💳"]].map(([t, i]) => `<option value="${t}" ${tur === t ? "selected" : ""}>${i} ${t}</option>`).join("")}
          </select>
        </div>
        <div class="grid-2" style="gap:8px;">
          <input id="billAmountInput" inputmode="decimal" placeholder="Aylık tutar (₺)" value="${duz?.amount || ""}" />
          <input id="billDueDayInput" type="number" min="1" max="31" placeholder="Ödeme günü (1-31)" value="${taslak?.gun || duz?.dueDay || ""}" />
        </div>
        <input id="billTaksitInput" class="${tur === "Taksit" ? "" : "hidden"}" type="number" min="1" max="120" placeholder="Kaç taksit kaldı?" value="${duz?.sonAy ? kalanTaksit(duz, mk) : ""}" />
        ${duz || taslak ? `<div class="muted" style="font-size:11.5px;">${ayAdi} ayında gelen gerçek tutar (değişiyorsa)</div><input id="billMonthInput" inputmode="decimal" placeholder="Boş kalırsa aylık tutar sayılır" value="${taslak?.tutar || duz?.tutarlar?.[mk] || ""}" />` : ""}
        <button class="btn btn-green" onclick="addBill()">${duz ? "Değişikliği Kaydet" : "Kaydet"}</button>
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
                  <div class="muted">${escapeHtml(b.kind)} • Her ayın ${b.dueDay}. günü${b.sonAy ? ` • ${kalanTaksit(b, mk) ? `${kalanTaksit(b, mk)} taksit kaldı` : "bitti 🎉"}` : ""}</div>
                </div>
              </div>
              <span class="badge ${isPaid ? 'green' : 'amber'}">${faturaTutari(b, mk) ? faturaTutari(b, mk).toLocaleString("tr-TR") + " ₺" : "-"}</span>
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
        <div class="row" style="gap:6px;">
          <input id="hizliHarcama" placeholder="Hızlı ekle: kahve 180" enterkeyhint="done" style="margin:0;flex:1;" onkeydown="if(event.key==='Enter')addQuickExpense()" />
          <button class="btn btn-sm btn-green" onclick="addQuickExpense()">Ekle</button>
        </div>
      </div>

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
        <div style="font-weight:700;margin-bottom:6px;">İşlemler (${monthExp.length}) <span class="muted" style="font-weight:400;font-size:11px;">kategori için dokun</span></div>
        ${monthExp.slice(0, 60).map(e => {
          const meta = catMeta(e.category);
          return `
            <div class="list-item" data-kayit="harcama-${e.id}" style="flex-wrap:wrap;">
              <div style="min-width:0;flex:1;cursor:pointer;" role="button" title="Kategorisini değiştir" onclick="toggleExpenseCategory(${e.id})">
                <div style="font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${meta.icon} ${escapeHtml(e.merchant)}</div>
                <div class="muted" style="font-size:11px;">${formatShortDate(e.date)} • ${escapeHtml(e.category)}${e.owner ? ` • ${escapeHtml(e.owner)}` : ""}</div>
              </div>
              <span class="badge amber">${Number(e.amount).toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ₺</span>
              <button class="btn btn-xs btn-ghost" onclick="deleteExpenseItem(${e.id})">✕</button>
              ${acikHarcama === e.id ? `<div class="chip-row" style="flex-basis:100%;flex-wrap:wrap;margin:8px 0 0;">${EXPENSE_CATS.map((c, i) => `<button class="chip ${c.id === e.category ? "active" : ""}" onclick="setExpenseCategory(${e.id},${i})">${c.icon} ${c.id}</button>`).join("")}</div>` : ""}
            </div>`;
        }).join("")}
      </div>` : ""}`;
  } else if (currentEvTab === "arac") {
    const items = activeVehicleItems().sort((a, b) => (a.dueDate || "").localeCompare(b.dueDate || ""));
    const duz = items.find(v => v.id === duzenlenenArac);
    const serbest = !!duz && !ARAC_ISLERI.some(x => x[0] === duz.type);
    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:700;">${duz ? `✏️ ${escapeHtml(duz.type)}` : "🚗 Araç Takibi & Geri Sayım Ekle"}</div>
          ${duz ? `<button class="btn btn-xs btn-ghost" onclick="editVehicleItem()">Vazgeç</button>` : ""}
        </div>
        <select id="vehTypeSelect" onchange="vehicleTypeChanged()">
          ${ARAC_ISLERI.map(([ad, ikon]) => `<option value="${ad}" ${duz?.type === ad ? "selected" : ""}>${ikon} ${ad}</option>`).join("")}
          <option value="diger" ${serbest ? "selected" : ""}>✍️ Başka bir şey yaz</option>
        </select>
        <input id="vehFreeInput" class="${serbest ? "" : "hidden"}" placeholder="Örn. Egzoz pulu, HGS, ilk yardım çantası" value="${serbest ? escapeHtml(duz.type) : ""}" />
        <div class="grid-2" style="gap:8px;">
          <div><div class="muted">Son Tarih</div><input id="vehDateInput" type="date" value="${duz?.dueDate || todayISO()}" /></div>
          <div><div class="muted">Not / Plaka / Firma</div><input id="vehNoteInput" placeholder="Örn. 06 ABC 123, Allianz" value="${escapeHtml(duz?.note || "")}" /></div>
        </div>
        <div class="grid-2" style="gap:8px;">
          <div><div class="muted">Hangi km'de (isteğe bağlı)</div><input id="vehKmInput" inputmode="numeric" placeholder="Örn. 60.000" value="${duz?.kmHedef ? kmYaz(duz.kmHedef) : ""}" /></div>
          <div><div class="muted">Kaç km'de bir</div><input id="vehKmStep" inputmode="numeric" placeholder="Örn. 15.000" value="${duz?.kmAralik ? kmYaz(duz.kmAralik) : ""}" /></div>
        </div>
        <button class="btn btn-amber" onclick="addVehicleItem()">${duz ? "Değişikliği Kaydet" : "Geri Sayım Ekle"}</button>
      </div>

      <div class="card">
        <div class="row" style="gap:6px;margin-bottom:12px;">
          <div style="flex:1;font-size:13px;">${state.shared.aracKm?.km ? `Gösterge: <b>${kmYaz(state.shared.aracKm.km)} km</b> <span class="muted">${formatShortDate(state.shared.aracKm.tarih)}</span>` : `<span class="muted">Kilometreyi yaz, bakımı ona göre de sayayım.</span>`}</div>
          <input id="vehKmNow" inputmode="numeric" placeholder="Yeni km" style="margin:0;width:104px;" />
          <button class="btn btn-sm btn-ghost" onclick="saveVehicleKm()">Kaydet</button>
        </div>
        <div style="font-weight:700;margin-bottom:10px;">⏳ Yaklaşan Araç Tarihleri (${items.length})</div>
        ${items.length ? items.map(v => {
          const d = daysUntil(v.dueDate);
          const cls = d != null && d <= 10 ? "urgent" : d != null && d <= 30 ? "soon" : "";
          const km = aracKmDurumu(v);
          const dayLabel = d == null ? "-" : d < 0 ? `${Math.abs(d)}g geçti` : d === 0 ? "BUGÜN" : `${d} gün`;
          return `
            <div class="countdown-card ${cls}" data-kayit="arac-${v.id}">
              <div style="flex:1;min-width:0;">
                <div style="font-weight:700;font-size:14px;">${escapeHtml(v.type)}</div>
                <div class="muted">${formatShortDate(v.dueDate)}${String(v.dueDate || "").slice(0, 4) !== todayISO().slice(0, 4) ? ` ${String(v.dueDate || "").slice(0, 4)}` : ""}${v.note ? ` • ${escapeHtml(v.note)}` : ""}</div>
                ${v.kmHedef ? `<div style="font-size:12px;color:${km && km.kalan <= 1000 ? "#fcd34d" : "var(--muted)"};">🛣️ ${!km ? `${kmYaz(v.kmHedef)} km'de` : km.kalan <= 0 ? `${kmYaz(km.kalan)} km geçti` : `${km.tahmini ? "Yaklaşık " : ""}${kmYaz(km.kalan)} km kaldı${km.gun != null ? `, bu hızla ${km.gun} gün` : ""}`}</div>` : ""}
                ${v.sonYapilan ? `<div class="muted" style="font-size:11px;">Son yapılan: ${formatShortDate(v.sonYapilan)} ${v.sonYapilan.slice(0, 4)}</div>` : ""}
                <div style="display:flex;gap:6px;margin-top:6px;">
                  <button class="btn btn-xs btn-green" style="white-space:nowrap;" onclick="vehicleDone(${v.id})">✓ Yaptırdım</button>
                  <button class="btn btn-xs btn-ghost" style="white-space:nowrap;" onclick="editVehicleItem(${v.id})">✏️ Düzenle</button>
                </div>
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
export function registerEvHooks({ onReceiptSynced, onSmartHomeUpdate } = {}) {
  if (onReceiptSynced) onAfterReceiptHook = onReceiptSynced;
  if (onSmartHomeUpdate) evKancasi(onSmartHomeUpdate);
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
    const category = ogrenilenKategori(merchant) || (EXPENSE_CATS.some(c => c.id === parsed.category) ? parsed.category : "Market");

    // 1. Add to expenses (with dedup)
    if (!Array.isArray(state.shared.expenses)) state.shared.expenses = [];
    const now = Date.now();
    const kayitli = ayniAlisveris(date, total, merchant, "Fiş AI")
      || activeExpenses().find(e => expenseFingerprint(e.date, e.amount, e.merchant) === expenseFingerprint(date, total, merchant));
    if (!kayitli) state.shared.expenses.unshift({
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
    showToast(`🧾 ${merchant} (${Math.round(total).toLocaleString("tr-TR")} ₺) ${kayitli ? "zaten kayıtlı, ikinci kez eklenmedi" : "kaydedildi"}${extraMsg}`, { type: "success", duration: 4800 });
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
      "wikiQuery": "İngilizce görsel arama terimi (örn: Dyson V15 vacuum cleaner)",
      "akakceQuery": "Akakçe arama terimi (örn: Dyson V15 Detect Absolute)",
      "categoryIcon": "🎧"
    }
  ]
}
Kurallar:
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

// Başka ekranlardan (haber gibi) yalnız adıyla fiyat radarına ürün ekler; hedef fiyat sonradan yazılabilir.
export function fiyatIzle(ad) {
  if (!Array.isArray(state.shared.priceWatch)) state.shared.priceWatch = [];
  const now = Date.now();
  state.shared.priceWatch.unshift({ id: now, updatedAt: now, name: ad, specs: "", targetPrice: 0, estPrice: 0, image: "", categoryIcon: "🏷️", akakceQuery: ad, url: "", searchUrl: `https://www.akakce.com/arama/?q=${encodeURIComponent(ad)}`, addedBy: profileDisplayName() });
  saveLocal();
  pushSharedToCloud();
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
    estPrice: 0,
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
                    : `<span class="badge">Tarama bekleniyor</span>`}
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
        <input id="radarTargetInput" type="number" value="${escapeHtml(radarLastTarget)}" placeholder="Hedef fiyat (₺)" style="flex:1;min-width:0;margin:0;" />
        <button class="btn btn-purple" style="width:auto;flex-shrink:0;white-space:nowrap;" onclick="searchProductCandidates()">🔍 Resimli Bul</button>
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


function renderSixMonthCashflowCard() {
  const bills = activeBills();
  const now = new Date();
  const sabitler = bills.filter(b => !b.sonAy), instBills = bills.filter(b => b.sonAy);
  const months = [];
  const trMonths = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
  for (let i = 0; i < 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    let instSum = 0;
    let activeInstCount = 0;
    const ay = ayKaydir(currentMonthKey(), i), fixedMonthly = sabitler.reduce((t, b) => t + faturaTutari(b, ay), 0);
    instBills.forEach(b => {
      if (ay > b.sonAy || (b.ilkAy || "") > ay) return;
      instSum += faturaTutari(b, ay);
      activeInstCount++;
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

// Akıllı ev kendi dosyasında.
export * from "./akilliev.js?v=8.56.0";
