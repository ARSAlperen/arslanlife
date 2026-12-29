// Beslenme Zekâsı (Dalga 3): 100 dışarı öğünü, aç/kapa aralıklı oruç (16:8), akıllı haftalık
// kalori bankası, kafein kesim uyarısı, sık öğün tek tık fişleri, 2 barkod yan yana kıyaslama,
// sıcaklık/spor bazlı dinamik su hedefi + gün içi "Hadi su iç" push bildirimi.
import { state, saveLocal, todayISO, escapeHtml } from "./state.js?v=9.53.2";
import { pushPersonalToCloud } from "./firebase.js?v=9.53.2";
import { showToast, haptic } from "./ui.js?v=9.53.2";
import { gecHaberEkle, gecHaberSil } from "./notify.js?v=9.53.2";
import { DISARI_OGUNLER, DISARI_KATEGORILER } from "./disari-ogun.js?v=9.53.2";

let _kanca = { ogunEkle: () => {}, addWater: () => {}, render: () => {}, gunHedefi: () => ({ kcal: 2100 }) };
let _disariAra = "", _disariKat = "Tümü", _disariCarpan = 1;
let _kiasA = null, _kiasB = null, _kiasYukleniyor = false;

function bzAyar() {
  if (!state.spor) state.spor = {};
  if (!state.spor.beslenmeZeka || typeof state.spor.beslenmeZeka !== "object") {
    state.spor.beslenmeZeka = {
      orucAcik: false,
      orucSaat: 16,
      sonOgunTs: 0,
      suBildirim: false,
      suAralikSaat: 2,
      uykuSaat: "23:30",
      kafein: {} // { "YYYY-MM-DD": [{ ad, mg, ts }] }
    };
  }
  return state.spor.beslenmeZeka;
}

export function bzKancaKur(kanca = {}) {
  _kanca = { ..._kanca, ...kanca };
  // 100/#16 — Gün içi "Hadi su iç" push bildirim kuyruğu (notify.js gecHaberEkle ile yerel + Worker uyumlu)
  gecHaberEkle("su", () => {
    const a = bzAyar();
    if (!a.suBildirim) return [];
    const bugun = todayISO();
    const icilen = state.spor?.nutrition?.days?.[bugun]?.waterMl || 0;
    const hedef = bzDinamikSuHedefi().hedefMl;
    if (icilen >= hedef) return [];
    const simdi = Date.now();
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
        metin: `Bugün ${icilen} / ${hedef} ml içtin. Bir bardak (+250 ml) içip tek dokunuşla kaydet.`
      });
    }
    return liste;
  });
}

// 100/#16 — Sıcaklık ve spor bazlı dinamik su hedefi
export function bzDinamikSuHedefi() {
  const taban = Number(state.spor?.nutrition?.targets?.waterMl) || 2500;
  const bugun = todayISO();
  const sporVar = Boolean(state.spor?.activeSession) || (state.spor?.history || []).some(h => h?.date === bugun);
  let sicakC = 0;
  try {
    const w = state.weatherCache || state.weather || {};
    sicakC = Number(w.temp ?? w.current?.temp_c ?? w.current?.temperature_2m ?? 0) || 0;
  } catch {}
  const bonusSpor = sporVar ? 500 : 0;
  const bonusSicak = sicakC >= 28 ? 500 : 0;
  const hedefMl = taban + bonusSpor + bonusSicak;
  const neden = [bonusSpor ? "+500 ml spor" : "", bonusSicak ? `+500 ml sıcak (${Math.round(sicakC)}°C)` : ""].filter(Boolean).join(" · ");
  return { taban, hedefMl, bonus: bonusSpor + bonusSicak, neden };
}

export function bzSuBildirimToggle() {
  const a = bzAyar();
  a.suBildirim = !a.suBildirim;
  saveLocal();
  pushPersonalToCloud(true);
  if (!a.suBildirim) {
    gecHaberSil("su", ["hatirlat-1", "hatirlat-2", "hatirlat-3"]).catch(() => {});
  }
  haptic("light");
  showToast(a.suBildirim ? "💧 Gün içi 'Hadi su iç' hatırlatıcı açıldı (2 saatte bir)." : "💧 Su hatırlatıcı kapatıldı.");
  _kanca.render();
}

export function bzSuHizliEkle(ml) {
  _kanca.addWater(ml);
  haptic("success");
  showToast(`💧 +${ml} ml su kaydedildi!`, { type: "success" });
  const bugun = todayISO();
  if ((state.spor?.nutrition?.days?.[bugun]?.waterMl || 0) >= bzDinamikSuHedefi().hedefMl) {
    gecHaberSil("su", ["hatirlat-1", "hatirlat-2", "hatirlat-3"]).catch(() => {});
  }
}

// 100/#11 — Aralıklı oruç (16:8) canlı pencere sayacı (Aç/Kapa anahtarı!)
export function bzOrucToggle() {
  const a = bzAyar();
  a.orucAcik = !a.orucAcik;
  if (a.orucAcik && !a.sonOgunTs) a.sonOgunTs = Date.now();
  saveLocal();
  pushPersonalToCloud(true);
  haptic("light");
  showToast(a.orucAcik ? "⏳ Aralıklı oruç (16:8) açıldı." : "⏳ Aralıklı oruç kapatıldı.");
  _kanca.render();
}

export function bzOrucBaslat() {
  const a = bzAyar();
  a.orucAcik = true;
  a.sonOgunTs = Date.now();
  saveLocal();
  pushPersonalToCloud(true);
  haptic("success");
  showToast("⏳ Son öğün şimdi olarak işaretlendi — 16 saatlik açlık penceresi başladı!", { type: "success" });
  _kanca.render();
}

function orucKartHtml() {
  const a = bzAyar();
  if (!a.orucAcik) {
    return `<div class="row bz-mini-toggle">
      <span class="muted" style="font-size:12.5px;">⏳ Aralıklı Oruç (16:8) şu an kapalı</span>
      <button type="button" class="btn btn-xs btn-ghost" onclick="bzOrucToggle()">Aç</button>
    </div>`;
  }
  const hedefMs = (Number(a.orucSaat) || 16) * 3600000;
  const gecenMs = a.sonOgunTs ? Math.max(0, Date.now() - a.sonOgunTs) : 0;
  const kalanMs = Math.max(0, hedefMs - gecenMs);
  const yuzde = Math.min(100, Math.round((gecenMs / hedefMs) * 100));
  const sa = Math.floor(kalanMs / 3600000), dk = Math.floor((kalanMs % 3600000) / 60000);
  const acilisSaat = a.sonOgunTs ? new Date(a.sonOgunTs + hedefMs).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "--:--";
  const bitti = kalanMs === 0 && a.sonOgunTs > 0;
  return `<div class="bz-box">
    <div class="row" style="margin-bottom:4px;">
      <b>⏳ Aralıklı Oruç (16:8)</b>
      <div style="display:flex;gap:5px;">
        <button type="button" class="btn btn-xs btn-cyan" onclick="bzOrucBaslat()">Son öğünü bitirdim</button>
        <button type="button" class="btn btn-xs btn-ghost" onclick="bzOrucToggle()">Kapat</button>
      </div>
    </div>
    <div class="bz-bar"><i style="width:${yuzde}%;background:${bitti ? "#10b981" : "#38bdf8"};"></i></div>
    <div class="row" style="font-size:12px;margin-top:4px;">
      <span>${bitti ? "✅ Yeme penceresi açık!" : `Kalan: <b>${sa} sa ${dk} dk</b>`}</span>
      <span class="muted">Açılış: ${acilisSaat} (%${yuzde})</span>
    </div>
  </div>`;
}

// 100/#13 — Akıllı haftalık kalori bankası (spor/dinlenme günü + hafta sonu esnek pay)
function haftalikBankaHtml() {
  const bugun = new Date();
  const gunNo = (bugun.getDay() + 6) % 7; // Pzt=0 ... Paz=6
  const pazartesi = new Date(bugun);
  pazartesi.setDate(bugun.getDate() - gunNo);
  let haftaHedef = 0, haftaYenen = 0, doluGun = 0;
  for (let i = 0; i <= gunNo; i++) {
    const d = new Date(pazartesi);
    d.setDate(pazartesi.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const h = _kanca.gunHedefi(iso)?.kcal || 2100;
    const gun = state.spor?.nutrition?.days?.[iso];
    const kcal = (gun?.meals || []).reduce((s, m) => s + (Number(m.kcal) || 0), 0);
    if (kcal > 0) {
      haftaHedef += h;
      haftaYenen += kcal;
      doluGun++;
    }
  }
  const fark = Math.round(haftaHedef - haftaYenen); // + ise tasarruf, - ise fazla
  const kalanGun = Math.max(1, 6 - gunNo);
  const gunBasi = Math.round(fark / kalanGun);
  const durum = !doluGun
    ? "Bu hafta öğün girdikçe hafta sonu esnek kalori payın burada hesaplanır."
    : fark >= 150
    ? `Bu hafta <b>+${fark} kcal</b> güvenli bütçe biriktirdin. Kalan ${kalanGun} günde günde <b>+${gunBasi} kcal</b> (veya hafta sonu tek akşamda esnek öğün) kullanabilirsin.`
    : fark <= -250
    ? `Bu hafta hedefin <b>${Math.abs(fark)} kcal</b> üstündesin. Kalan ${kalanGun} günde günde yalnızca <b>${Math.abs(gunBasi)} kcal</b> hafif kısarak haftayı tam dengede kapatabilirsin.`
    : `Haftalık kalori dengen tam hedefte (${fark >= 0 ? "+" : ""}${fark} kcal). Harika gidiyorsun!`;
  return `<div class="bz-box">
    <div class="row" style="margin-bottom:4px;">
      <b>🏦 Akıllı Haftalık Kalori Bankası</b>
      <span class="badge ${fark >= 0 ? "green" : ""}">${fark >= 0 ? "+" : ""}${fark} kcal</span>
    </div>
    <div style="font-size:12.5px;line-height:1.45;">${durum}</div>
  </div>`;
}

// 35/#08 — Kafein kesim saati ve uyku kalitesi uyarısı
export function bzKafeinEkle(ad, mg) {
  const a = bzAyar();
  const bugun = todayISO();
  if (!a.kafein || typeof a.kafein !== "object") a.kafein = {};
  if (!Array.isArray(a.kafein[bugun])) a.kafein[bugun] = [];
  a.kafein[bugun].push({ ad, mg, ts: Date.now() });
  saveLocal();
  pushPersonalToCloud(true);
  haptic("light");
  const uykuSaat = Number(String(a.uykuSaat || "23:30").split(":")[0]) || 23;
  const kesim = (uykuSaat - 8 + 24) % 24;
  const simdiSaat = new Date().getHours();
  if (simdiSaat >= kesim) {
    showToast(`☕ ${ad} (${mg} mg) eklendi — Uyarı: uyku kesim saatini (${String(kesim).padStart(2, "0")}:00) geçtin!`, { duration: 4800 });
  } else {
    showToast(`☕ ${ad} (+${mg} mg kafein) kaydedildi.`, { type: "success" });
  }
  _kanca.render();
}

function kafeinKartHtml() {
  const a = bzAyar();
  const bugun = todayISO();
  const liste = Array.isArray(a.kafein?.[bugun]) ? a.kafein[bugun] : [];
  const toplam = liste.reduce((s, x) => s + (Number(x.mg) || 0), 0);
  const uykuSaat = Number(String(a.uykuSaat || "23:30").split(":")[0]) || 23;
  const kesim = (uykuSaat - 8 + 24) % 24;
  const gec = new Date().getHours() >= kesim;
  return `<div class="bz-box">
    <div class="row" style="margin-bottom:6px;">
      <b>☕ Kafein &amp; Uyku Kesimi (${toplam} / 400 mg)</b>
      <span class="muted" style="font-size:11.5px;">Kesim: ${String(kesim).padStart(2, "0")}:00</span>
    </div>
    ${gec ? `<div class="bz-warn">🌙 Uyku kalitesi için kafein kesim saatini geçtin; kafeinsiz tercih et.</div>` : ""}
    <div style="display:flex;flex-wrap:wrap;gap:5px;">
      <button type="button" class="btn btn-xs btn-ghost" onclick="bzKafeinEkle('Türk Kahvesi',65)">+ Türk Kahvesi (65mg)</button>
      <button type="button" class="btn btn-xs btn-ghost" onclick="bzKafeinEkle('Filtre / Americano',120)">+ Filtre/Amer. (120mg)</button>
      <button type="button" class="btn btn-xs btn-ghost" onclick="bzKafeinEkle('Espresso / Latte',75)">+ Espresso (75mg)</button>
      <button type="button" class="btn btn-xs btn-ghost" onclick="bzKafeinEkle('Çay',35)">+ Çay (35mg)</button>
    </div>
  </div>`;
}

// 35/#10 — Sık yenen öğün tek dokunuş fişleri
function sikOgunlerBul() {
  const days = state.spor?.nutrition?.days || {};
  const harita = new Map();
  Object.values(days).forEach(d => {
    (d?.meals || []).forEach(m => {
      const ad = String(m?.name || "").trim();
      if (!ad || ad.length < 2 || Number(m.kcal) <= 0) return;
      const k = ad.toLowerCase();
      const prev = harita.get(k);
      if (prev) prev.n++;
      else harita.set(k, { n: 1, name: ad, kcal: Math.round(Number(m.kcal) || 0), protein: Math.round(Number(m.protein) || 0), carbs: Math.round(Number(m.carbs) || 0), fat: Math.round(Number(m.fat) || 0) });
    });
  });
  return Array.from(harita.values()).sort((a, b) => b.n - a.n).slice(0, 6);
}

export function bzSikOgunEkle(idx) {
  const liste = sikOgunlerBul();
  const m = liste[idx];
  if (!m) return;
  _kanca.ogunEkle({ name: m.name, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, source: "quick" });
  haptic("success");
  showToast(`⚡ ${m.name} (${m.kcal} kcal) eklendi!`, { type: "success" });
}

// 100/#15 — 100 Dışarı Öğünü Kataloğu etkileşimleri
export function bzDisariAra(v) { _disariAra = String(v || "").trim().toLowerCase(); bzDisariListeCiz(); }
export function bzDisariKatSec(k) { _disariKat = k; bzDisariListeCiz(); }
export function bzDisariCarpanSec(c) { _disariCarpan = Number(c) || 1; bzDisariListeCiz(); }

export function bzDisariEkle(idx) {
  const item = DISARI_OGUNLER[idx];
  if (!item) return;
  const [ad, , kcal, p, k, y] = item;
  const c = _disariCarpan || 1;
  const etiket = c === 1 ? ad : `${ad} (${c}×)`;
  _kanca.ogunEkle({
    name: etiket,
    kcal: Math.round(kcal * c),
    protein: Math.round(p * c),
    carbs: Math.round(k * c),
    fat: Math.round(y * c),
    source: "disari100"
  });
  haptic("success");
  showToast(`🍽️ ${etiket} (${Math.round(kcal * c)} kcal) eklendi!`, { type: "success" });
}

export function bzDisariListeCiz() {
  const box = document.getElementById("bzDisariListe");
  if (!box) return;
  const sonuclar = DISARI_OGUNLER.map((x, idx) => ({ x, idx })).filter(({ x }) => {
    if (_disariKat !== "Tümü" && x[1] !== _disariKat) return false;
    if (_disariAra && !`${x[0]} ${x[1]}`.toLowerCase().includes(_disariAra)) return false;
    return true;
  });
  const goster = sonuclar.slice(0, 24);
  box.innerHTML = goster.length ? goster.map(({ x, idx }) => {
    const c = _disariCarpan || 1;
    return `<div class="bz-disari-row">
      <div><b>${escapeHtml(x[0])}</b><small class="muted">${Math.round(x[2]*c)} kcal · P ${Math.round(x[3]*c)}g · K ${Math.round(x[4]*c)}g · Y ${Math.round(x[5]*c)}g</small></div>
      <button type="button" class="btn btn-xs btn-cyan" onclick="bzDisariEkle(${idx})">+ Ekle</button>
    </div>`;
  }).join("") + (sonuclar.length > 24 ? `<div class="muted" style="text-align:center;font-size:11.5px;margin-top:6px;">${sonuclar.length} öğünden ilk 24'ü — aratarak daraltabilirsin.</div>` : "")
  : `<div class="muted">Eşleşen dışarı öğünü bulunamadı.</div>`;
}

// 35/#07 — Barkodla 2 ürünü yan yana kıyaslama (OpenFoodFacts ücretsiz API)
async function barkodGetir(kod) {
  const r = await fetch(`https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(kod)}.json`);
  const d = await r.json();
  if (!d || d.status !== 1 || !d.product) return null;
  const p = d.product, n = p.nutriments || {};
  return {
    kod,
    ad: p.product_name_tr || p.product_name || `Ürün ${kod}`,
    kcal: Math.round(Number(n["energy-kcal_100g"] || 0)),
    protein: +(Number(n.proteins_100g || 0)).toFixed(1),
    seker: +(Number(n.sugars_100g || 0)).toFixed(1),
    yag: +(Number(n.fat_100g || 0)).toFixed(1)
  };
}

export async function bzBarkodKiyasla() {
  const a = (document.getElementById("bzBarkodA")?.value || "").trim();
  const b = (document.getElementById("bzBarkodB")?.value || "").trim();
  if (a.length < 6 || b.length < 6) { showToast("İki ürünün barkod numarasını gir."); return; }
  _kiasYukleniyor = true;
  _kanca.render();
  try {
    const [ua, ub] = await Promise.all([barkodGetir(a), barkodGetir(b)]);
    _kiasA = ua; _kiasB = ub;
    if (!ua || !ub) showToast("Ürünlerden biri OpenFoodFacts'te bulunamadı.", { type: "error" });
    else haptic("success");
  } catch {
    showToast("Barkod sorgusu başarısız (internet bağlantını kontrol et).", { type: "error" });
  } finally {
    _kiasYukleniyor = false;
    _kanca.render();
  }
}

export function bzPanelHtml() {
  const su = bzDinamikSuHedefi();
  const a = bzAyar();
  const siklar = sikOgunlerBul();
  return `<div class="card bz-card">
    <div class="row" style="margin-bottom:6px;">
      <b>💧 Dinamik Su Hedefi: ${su.hedefMl} ml</b>
      <button type="button" class="btn btn-xs ${a.suBildirim ? "btn-cyan" : "btn-ghost"}" onclick="bzSuBildirimToggle()">${a.suBildirim ? "🔔 Su Bildirimi Açık" : "🔕 Hadi Su İç Bildirimi"}</button>
    </div>
    ${su.neden ? `<div class="muted" style="font-size:12px;margin-bottom:6px;">Bonus: ${escapeHtml(su.neden)}</div>` : ""}
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
      <button type="button" class="btn btn-xs btn-cyan" onclick="bzSuHizliEkle(250)">+250 ml Bardak</button>
      <button type="button" class="btn btn-xs btn-cyan" onclick="bzSuHizliEkle(500)">+500 ml Şişe</button>
      <button type="button" class="btn btn-xs btn-purple" onclick="bzSuHizliEkle(750)">+750 ml Matara</button>
    </div>
    ${orucKartHtml()}
    ${haftalikBankaHtml()}
    ${siklar.length ? `<div class="bz-box">
      <div style="font-weight:700;font-size:12.5px;margin-bottom:6px;">⚡ Sık Yediklerin (Tek Dokunuş)</div>
      <div style="display:flex;flex-wrap:wrap;gap:5px;">
        ${siklar.map((m, idx) => `<button type="button" class="btn btn-xs btn-ghost" onclick="bzSikOgunEkle(${idx})">+ ${escapeHtml(m.name.slice(0, 24))} (${m.kcal})</button>`).join("")}
      </div>
    </div>` : ""}
    ${kafeinKartHtml()}

    <details class="bz-det">
      <summary>🍽️ Dışarıda Yeme Kataloğu (100 Türk &amp; Dünya Öğünü)</summary>
      <div style="margin-top:8px;">
        <input type="search" placeholder="Pide, İskender, döner, latte, sushi ara..." value="${escapeHtml(_disariAra)}" oninput="bzDisariAra(this.value)" style="margin-bottom:6px;" />
        <div class="row" style="gap:4px;flex-wrap:wrap;margin-bottom:6px;">
          ${DISARI_KATEGORILER.map(k => `<button type="button" class="btn btn-xs ${_disariKat === k ? "btn-cyan" : "btn-ghost"}" onclick="bzDisariKatSec('${k}')">${k}</button>`).join("")}
        </div>
        <div class="row" style="gap:4px;margin-bottom:8px;justify-content:flex-start;">
          <span class="muted" style="font-size:12px;">Porsiyon:</span>
          ${[0.5, 1, 1.5].map(c => `<button type="button" class="btn btn-xs ${_disariCarpan === c ? "btn-purple" : "btn-ghost"}" onclick="bzDisariCarpanSec(${c})">${c}×</button>`).join("")}
        </div>
        <div id="bzDisariListe"></div>
      </div>
    </details>

    <details class="bz-det">
      <summary>🏷️ Barkodla 2 Ürünü Yan Yana Kıyasla (100g)</summary>
      <div style="margin-top:8px;">
        <div class="grid-2" style="gap:6px;margin-bottom:6px;">
          <input id="bzBarkodA" type="text" inputmode="numeric" placeholder="1. Barkod no" style="margin:0;" />
          <input id="bzBarkodB" type="text" inputmode="numeric" placeholder="2. Barkod no" style="margin:0;" />
        </div>
        <button type="button" class="btn btn-xs btn-cyan" style="width:100%;" onclick="bzBarkodKiyasla()">${_kiasYukleniyor ? "Sorgulanıyor..." : "Yan Yana Kıyasla"}</button>
        ${_kiasA && _kiasB ? `<div class="bz-kiyas">
          <div class="bz-k-col"><b>${escapeHtml(_kiasA.ad.slice(0, 26))}</b><span>${_kiasA.kcal} kcal</span><span>Protein: <b>${_kiasA.protein}g</b></span><span>Şeker: ${_kiasA.seker}g</span><span>Yağ: ${_kiasA.yag}g</span></div>
          <div class="bz-k-col"><b>${escapeHtml(_kiasB.ad.slice(0, 26))}</b><span>${_kiasB.kcal} kcal</span><span>Protein: <b>${_kiasB.protein}g</b></span><span>Şeker: ${_kiasB.seker}g</span><span>Yağ: ${_kiasB.yag}g</span></div>
        </div>` : ""}
      </div>
    </details>
  </div>`;
}
