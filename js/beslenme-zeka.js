// Beslenme Zekâsı (v9.54.0 — Mevcut Ekrana Gömülü):
// - Mevcut öğün input'unda sık yediklerin için anlık combobox
// - Arka planda 100 dışarı öğünü veri tabanı ("Dışarıda mı yiyorsun?" Evet/Hayır)
// - Normal öğünlerden otomatik kafein algılama + yalnızca kesim/limit aşımında uyarı
// - Mevcut barkod ekranında "Karşılaştır" butonu ile 2 ürün yan yana kıyaslama
// - Mevcut su barında dinamik hedef + yalnızca gerideysen sessizce uyaran "Hadi su iç" bildirimi
// - Mevcut günlük özet satırında tek hap: haftalık kalori bankası & aç/kapa 16:8 oruç
import { state, saveLocal, todayISO, escapeHtml } from "./state.js?v=9.88.1";
import { pushPersonalToCloud } from "./firebase.js?v=9.88.1";
import { showToast, haptic } from "./ui.js?v=9.88.1";
import { gecHaberEkle, gecHaberSil } from "./notify.js?v=9.88.1";
import { ogunDuzeltmeleri, duzeltmeAnahtari } from "./mikro.js?v=9.88.1";
import { DISARI_OGUNLER } from "./disari-ogun.js?v=9.88.1";

let _kanca = { ogunEkle: () => {}, addWater: () => {}, render: () => {}, gunHedefi: () => ({ kcal: 2100 }) };
let _disariReddedilen = "";
let _kiasA = null;

function bzAyar() {
  if (!state.spor) state.spor = {};
  if (!state.spor.beslenmeZeka || typeof state.spor.beslenmeZeka !== "object") {
    state.spor.beslenmeZeka = {
      orucAcik: false,
      orucSaat: 16,
      sonOgunTs: 0,
      suBildirim: true,
      suAralikSaat: 2,
      uykuSaat: "23:30",
      kafein: {}
    };
  }
  return state.spor.beslenmeZeka;
}

export function bzKancaKur(kanca = {}) {
  _kanca = { ..._kanca, ...kanca };
  // Akıllı su bildirimi: zaten hedefin yolundaysan rahatsız etmez; gerideysen "Hadi su iç" der
  gecHaberEkle("su", () => {
    const a = bzAyar();
    if (!a.suBildirim) return [];
    const bugun = todayISO();
    const icilen = state.spor?.nutrition?.days?.[bugun]?.waterMl || 0;
    const hedef = bzDinamikSuHedefi().hedefMl;
    if (icilen >= hedef) return [];
    const simdi = Date.now();
    const saatSimdi = new Date(simdi).getHours();
    // Gün içi beklenen tempo (09:00–21:00 arası doğrusal)
    const gecenOran = Math.max(0, Math.min(1, (saatSimdi - 9) / 12));
    if (saatSimdi >= 9 && saatSimdi <= 21 && icilen >= hedef * gecenOran * 0.9) return [];
    const aralikMs = Math.max(1, Number(a.suAralikSaat) || 2) * 3600000;
    const liste = [];
    for (let i = 1; i <= 3; i++) {
      const an = simdi + i * aralikMs;
      const saat = new Date(an).getHours();
      if (saat < 9 || saat >= 22) continue;
      liste.push({
        kimlik: `hatirlat-${i}`,
        an,
        baslik: "💧 Hadi su iç!",
        metin: `Bugün ${icilen} / ${hedef} ml içtin. Bir bardak (+250 ml) içip kaydet.`
      });
    }
    return liste;
  });
}

// Sıcaklık + spor bazlı dinamik su hedefi (mevcut su barına doğrudan yedirilir)
export function bzDinamikSuHedefi(tabanVerilen) {
  const taban = Number(tabanVerilen) || Number(state.spor?.nutrition?.targets?.waterMl) || 2500;
  const bugun = todayISO();
  const sporVar = (state.spor?.history || []).some(h => h?.date === bugun) || state.spor?.activeSession?.date === bugun;
  const sicak = Number(state.weather?.current?.temp ?? state.weather?.temp ?? 0);
  let bonus = 0;
  const sebep = [];
  if (sporVar) { bonus += 500; sebep.push("spor"); }
  if (sicak >= 28) { bonus += 400; sebep.push(`${Math.round(sicak)}°C`); }
  else if (sicak >= 24) { bonus += 200; sebep.push(`${Math.round(sicak)}°C`); }
  return { taban, bonus, hedefMl: taban + bonus, sebep: sebep.join(" + ") };
}

export function bzSuBildirimAcik() {
  return Boolean(bzAyar().suBildirim);
}

export function bzSuBildirimToggle() {
  const a = bzAyar();
  a.suBildirim = !a.suBildirim;
  saveLocal();
  pushPersonalToCloud();
  if (!a.suBildirim) gecHaberSil("su", ["hatirlat-1", "hatirlat-2", "hatirlat-3"]);
  haptic("light");
  showToast(a.suBildirim ? "💧 Akıllı su uyarısı açık — sadece geride kalırsan haber verir." : "💧 Su bildirimi kapatıldı.");
  _kanca.render();
}

export function bzSuHizliEkle(ml = 250) {
  _kanca.addWater(ml);
}

// Aç/Kapa 16:8 Aralıklı Oruç (sadece mevcut özet satırında ufak hap)
export function bzOrucToggle() {
  const a = bzAyar();
  a.orucAcik = !a.orucAcik;
  if (a.orucAcik && !a.sonOgunTs) a.sonOgunTs = Date.now();
  saveLocal();
  pushPersonalToCloud();
  haptic("light");
  showToast(a.orucAcik ? "⏳ 16:8 Oruç sayacı açıldı." : "⏳ Oruç sayacı kapatıldı.");
  _kanca.render();
}

export function bzOrucBaslat() {
  const a = bzAyar();
  a.orucAcik = true;
  a.sonOgunTs = Date.now();
  saveLocal();
  pushPersonalToCloud();
  haptic("medium");
  showToast("⏳ Son öğün şimdi işaretlendi — 16 saatlik pencere başladı.");
  _kanca.render();
}

function bzOrucBilgi() {
  const a = bzAyar();
  if (!a.orucAcik) return null;
  const saat = Number(a.orucSaat) || 16;
  const gecenDk = a.sonOgunTs ? Math.max(0, Math.floor((Date.now() - a.sonOgunTs) / 60000)) : 0;
  const s = Math.floor(gecenDk / 60), d = gecenDk % 60;
  return { tamam: gecenDk >= saat * 60, metin: `${s}s ${d}dk / ${saat}s` };
}

// Akıllı Haftalık Kalori Bankası (mevcut özet satırına tek hap)
function bzHaftalikBanka() {
  const days = state.spor?.nutrition?.days || {};
  const bugun = new Date();
  const pazartesiFark = (bugun.getDay() + 6) % 7;
  let alinan = 0, hedefToplam = 0, kayitliGun = 0;
  for (let i = 0; i < pazartesiFark; i++) {
    const dt = new Date(bugun);
    dt.setDate(bugun.getDate() - (pazartesiFark - i));
    const iso = dt.toISOString().slice(0, 10);
    const d = days[iso];
    const kcal = (d?.meals || []).reduce((s, m) => s + (Number(m.kcal) || 0), 0);
    if (kcal > 0) {
      alinan += kcal;
      hedefToplam += _kanca.gunHedefi(iso)?.kcal || 2100;
      kayitliGun++;
    }
  }
  const kalanGun = Math.max(1, 7 - pazartesiFark);
  const fark = Math.round(hedefToplam - alinan);
  const gunlukPay = Math.round(fark / kalanGun);
  return { kayitliGun, fark, gunlukPay };
}

export function bzOzetHapHtml() {
  const banka = bzHaftalikBanka();
  const oruc = bzOrucBilgi();
  const bankaTxt = banka.kayitliGun > 0
    ? (banka.fark >= 0
        ? `<span class="bz-hap bz-hap-ok">🏦 Hafta +${banka.fark} kcal (+${banka.gunlukPay}/g)</span>`
        : `<span class="bz-hap bz-hap-warn">🏦 Hafta ${banka.fark} kcal (${banka.gunlukPay}/g)</span>`)
    : "";
  const orucBtn = oruc
    ? `<button type="button" class="bz-hap ${oruc.tamam ? "bz-hap-ok" : "bz-hap-info"}" onclick="bzOrucToggle()" title="Kapatmak için dokun">⏳ ${oruc.metin}</button>
       <button type="button" class="bz-hap" onclick="bzOrucBaslat()" title="Son öğünü şimdi başlat">↺</button>`
    : `<button type="button" class="bz-hap" onclick="bzOrucToggle()">⏳ Oruç</button>`;
  return `<div class="bz-ozet-row">${bankaTxt}${orucBtn}</div>`;
}

// Normal öğünlerden otomatik kafein algılama (ayrı kafein menüsü yok)
const KAFEIN_KURALLAR = [
  [/espresso|double\s*shot/i, 75],
  [/filtre\s*kahve|americano|cold\s*brew/i, 120],
  [/latte|cappuccino|flat\s*white|macchiato|mocha|cortado|kahve/i, 75],
  [/t[üu]rk\s*kahvesi/i, 65],
  [/enerji\s*i[çc]ece[ğg]i|red\s*bull|monster/i, 80],
  [/matcha|ye[şs]il\s*[çc]ay|[çc]ay/i, 35],
  [/kola|cola|pepsi/i, 35]
];

export function bzOgunKafeinKontrol(meal) {
  const ad = String(meal?.name || "").trim();
  if (!ad) return;
  let mg = 0;
  for (const [rx, val] of KAFEIN_KURALLAR) {
    if (rx.test(ad)) { mg = val; break; }
  }
  if (!mg) return;
  const a = bzAyar();
  const bugun = todayISO();
  if (!a.kafein) a.kafein = {};
  if (!Array.isArray(a.kafein[bugun])) a.kafein[bugun] = [];
  a.kafein[bugun].push({ ad, mg, ts: Date.now() });
  const toplam = a.kafein[bugun].reduce((s, x) => s + (Number(x.mg) || 0), 0);
  const [uh] = String(a.uykuSaat || "23:30").split(":").map(Number);
  const kesim = ((uh || 23) - 8 + 24) % 24;
  const simdiSaat = new Date().getHours();
  saveLocal();
  if (toplam >= 350) {
    showToast(`☕ Günlük kafein ${toplam} mg oldu (400 mg sınırına yaklaştın).`, { duration: 4200 });
  } else if (simdiSaat >= kesim) {
    showToast(`🌙 Kafein kesim saatini (${String(kesim).padStart(2, "0")}:00) geçtin — uyku için bundan sonra kafeinsiz tercih et.`, { duration: 4200 });
  }
}

// Sık yediklerin + 100 dışarı öğünü: mevcut öğün input'unda yazarken alttan açılan ufak combobox
function normTr(s) {
  return String(s || "").toLowerCase().replace(/ı/g, "i").replace(/İ/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c").trim();
}

function sikOgunHavuzu() {
  const days = state.spor?.nutrition?.days || {};
  const map = new Map();
  for (const fav of (state.spor?.nutrition?.favorites || [])) {
    const key = normTr(fav?.name);
    if (!key) continue;
    map.set(key, { name: fav.name, kcal: Math.round(fav.kcal || 0), protein: Math.round(fav.protein || 0), carbs: Math.round(fav.carbs || 0), fat: Math.round(fav.fat || 0), sayi: 5, kaynak: "Favori" });
  }
  // En yeni gün önce: öneride en son yazılan değer çıkar, eski yanlış değer geri gelmez.
  const gunler = Object.keys(days).sort().slice(-30).reverse();
  for (const iso of gunler) {
    for (const m of (days[iso]?.meals || [])) {
      const key = normTr(m?.name);
      if (!key || !(m.kcal > 0)) continue;
      const cur = map.get(key) || { name: m.name, kcal: Math.round(m.kcal), protein: Math.round(m.protein || 0), carbs: Math.round(m.carbs || 0), fat: Math.round(m.fat || 0), sayi: 0, kaynak: "Sık" };
      cur.sayi += 1;
      map.set(key, cur);
    }
  }
  const duzeltme = ogunDuzeltmeleri(days);
  map.forEach((v, k) => {
    const d = duzeltme.get(duzeltmeAnahtari(v.name));
    if (d) Object.assign(v, { kcal: d.kcal, protein: d.protein, carbs: d.carbs, fat: d.fat });
  });
  return [...map.values()].sort((a, b) => b.sayi - a.sayi);
}

export function bzOneriGuncelle(metin = "") {
  const box = document.getElementById("mealSmartSuggest");
  if (!box) return;
  const q = normTr(metin);
  if (q.length < 2) { box.innerHTML = ""; return; }

  // 1) Sık yediklerin / favoriler combobox (en fazla 4 öneri)
  const siklar = sikOgunHavuzu().filter(m => normTr(m.name).includes(q)).slice(0, 4);

  // 2) Arka plan 100 dışarı öğünü eşleşmesi (yalnızca reddedilmemişse)
  let disariIdx = -1;
  if (_disariReddedilen !== q) {
    disariIdx = DISARI_OGUNLER.findIndex(x => normTr(x[0]).includes(q) || q.includes(normTr(x[0].split("(")[0])));
  }

  let html = "";
  if (siklar.length) {
    html += `<div class="bz-combo">${siklar.map(m =>
      `<button type="button" class="bz-combo-item" onclick="bzSikSec('${encodeURIComponent(m.name)}',${m.kcal},${m.protein},${m.carbs},${m.fat})">
        <span><b>${escapeHtml(m.name)}</b> <small class="muted">(${m.kaynak})</small></span>
        <span class="bz-combo-kcal">${m.kcal} kcal</span>
      </button>`
    ).join("")}</div>`;
  }
  if (disariIdx >= 0) {
    const d = DISARI_OGUNLER[disariIdx];
    html += `<div class="bz-disari-soru">
      <span>🍽️ <b>${escapeHtml(d[0])}</b> — Dışarıda mı yiyorsun?</span>
      <div class="bz-disari-btns">
        <button type="button" class="btn btn-xs btn-cyan" onclick="bzDisariOnayla(${disariIdx})">Evet (${d[2]} kcal)</button>
        <button type="button" class="btn btn-xs btn-ghost" onclick="bzDisariReddet('${escapeHtml(q)}')">Hayır, evde</button>
      </div>
    </div>`;
  }
  box.innerHTML = html;
}

export function bzSikSec(encName, kcal, protein, carbs, fat) {
  const name = decodeURIComponent(encName);
  _kanca.ogunEkle({ name, kcal: Number(kcal), protein: Number(protein), carbs: Number(carbs), fat: Number(fat), source: "quick" });
  const inp = document.getElementById("mealTextInput");
  if (inp) inp.value = "";
  const box = document.getElementById("mealSmartSuggest");
  if (box) box.innerHTML = "";
  haptic("light");
}

export function bzDisariOnayla(idx) {
  const item = DISARI_OGUNLER[Number(idx)];
  if (!item) return;
  _kanca.ogunEkle({
    name: `${item[0]} (Dışarıda)`,
    kcal: item[2], protein: item[3], carbs: item[4], fat: item[5],
    source: "disari"
  });
  const inp = document.getElementById("mealTextInput");
  if (inp) inp.value = "";
  const box = document.getElementById("mealSmartSuggest");
  if (box) box.innerHTML = "";
  haptic("medium");
}

export function bzDisariReddet(q) {
  _disariReddedilen = String(q || "");
  const box = document.getElementById("mealSmartSuggest");
  if (box) {
    const soru = box.querySelector(".bz-disari-soru");
    if (soru) soru.remove();
  }
}

// Mevcut Barkod Ekranı İçi 2 Ürün Karşılaştırma
export function bzBarkodKiyasBaslat(prod) {
  if (!prod?.per100) return;
  _kiasA = {
    name: prod.name || "Ürün 1",
    kcal: Math.round(Number(prod.per100.kcal) || 0),
    protein: Math.round((Number(prod.per100.protein) || 0) * 10) / 10,
    carbs: Math.round((Number(prod.per100.carbs) || 0) * 10) / 10,
    fat: Math.round((Number(prod.per100.fat) || 0) * 10) / 10
  };
  haptic("light");
  bzBarkodKiyasCiz(null);
  showToast("⚖️ 1. ürün hafızada — şimdi 2. ürünün barkodunu okut veya yaz.");
}

export function bzBarkodKiyasKapat() {
  _kiasA = null;
  const el = document.getElementById("barcodeCompareBox");
  if (el) el.innerHTML = "";
}

export function bzBarkodKiyasCiz(prodB) {
  const el = document.getElementById("barcodeCompareBox");
  if (!el) return;
  if (!_kiasA) { el.innerHTML = ""; return; }
  if (!prodB?.per100 || prodB.name === _kiasA.name) {
    el.innerHTML = `<div class="bz-disari-soru" style="margin-top:8px;">
      <span>⚖️ Kıyaslama için <b>${escapeHtml(_kiasA.name)}</b> seçildi — 2. ürünü okut veya ara.</span>
      <button type="button" class="btn btn-xs btn-ghost" onclick="bzBarkodKiyasKapat()">İptal</button>
    </div>`;
    return;
  }
  const b = {
    name: prodB.name || "Ürün 2",
    kcal: Math.round(Number(prodB.per100.kcal) || 0),
    protein: Math.round((Number(prodB.per100.protein) || 0) * 10) / 10,
    carbs: Math.round((Number(prodB.per100.carbs) || 0) * 10) / 10,
    fat: Math.round((Number(prodB.per100.fat) || 0) * 10) / 10
  };
  const a = _kiasA;
  const skorA = a.protein * 4 - a.kcal * 0.04;
  const skorB = b.protein * 4 - b.kcal * 0.04;
  const kazanan = Math.abs(skorA - skorB) < 2 ? "Benzer profil" : (skorA > skorB ? a.name : b.name);
  el.innerHTML = `<div class="section-box" style="margin-top:8px;border-color:rgba(34,211,238,0.4);">
    <div class="row" style="margin-bottom:6px;">
      <b style="font-size:12.5px;">⚖️ 100g Yan Yana Karşılaştırma</b>
      <button type="button" class="btn btn-xs btn-ghost" onclick="bzBarkodKiyasKapat()">Kapat</button>
    </div>
    <div class="bz-kias-grid">
      <div><b>${escapeHtml(a.name)}</b><br>${a.kcal} kcal<br>P: ${a.protein}g • K: ${a.carbs}g • Y: ${a.fat}g</div>
      <div><b>${escapeHtml(b.name)}</b><br>${b.kcal} kcal<br>P: ${b.protein}g • K: ${b.carbs}g • Y: ${b.fat}g</div>
    </div>
    <div class="muted" style="font-size:12px;margin-top:6px;">Protein/kalori dengesinde öne çıkan: <b style="color:#34d399;">${escapeHtml(kazanan)}</b></div>
  </div>`;
}

