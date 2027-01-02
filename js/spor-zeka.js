// Akıllı Spor Beyni (v9.54.0 — Sade & Mevcut Ekrana Gömülü):
// - 8 kas toparlanma & kota: varsayılan KAPALI, tek satır akıllı özet + açılır ok
// - 3 dk dinamik ısınma: soru sormadan antrenman başlarken ilk blok olarak otomatik eklenir
// - Eklem ağrısı ikamesi: mevcut "Değiştir" (altModal) penceresinin en üstünde
// - Koç Ses Testi & Tempo 3-1-1: Ayarlar menüsünde (1. sette yazıyla gösterir)
// - Watch nabız & HRV: mevcut Vücut ekranında
// - Canlı çift salon satırı: yalnızca ikiniz de aktifken üstte ince tek satır
import { state, saveLocal, todayISO, escapeHtml, partnerProfileId } from "./state.js?v=9.93.0";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=9.93.0";
import { showToast, haptic } from "./ui.js?v=9.93.0";
import { watchVerisi, nabizBantlari } from "./ios-kopru.js?v=9.93.0";

const KAS_HARITA = [
  { ad: "Göğüs", saat: 48, itis: true },
  { ad: "Sırt", saat: 48, itis: false },
  { ad: "Omuz", saat: 48, itis: true },
  { ad: "Biceps", saat: 36, itis: false },
  { ad: "Triceps", saat: 36, itis: true },
  { ad: "Bacak", saat: 72, itis: null },
  { ad: "Karın", saat: 24, itis: null }
];
// Sıra önemli, ilk eşleşen kazanır: "Shoulder Press" göğüs, "Lateral Raise" sırt, "Overhead Triceps" omuz sayılmasın.
// Arka omuz hareketleri Omuz'a yazılır ama çekiş sayılır.
const KAS_KURAL = [
  ["Karın", /dead bug|pallof|plank|bird dog|crunch|karın|hollow|twist|\babs?\b|hanging leg raise/i],
  ["Bacak", /squat|\bleg\b|lunge|bulgarian|rdl|deadlift|hamstring|quad|calf|hip\s*thrust|glute|abduction|back extension|pull-through|step-up|kalça|bacak/i],
  ["Omuz", /face\s*pull|rear delt|reverse|external rotation|pull-apart|arka omuz/i, false],
  ["Sırt", /pulldown|pull-?up|pullover|\brows?\b|\bchin\b|barfiks|shrug|\blat\b|sırt/i],
  ["Triceps", /tricep|pushdown|skull|kickback|(overhead|cable|dumbbell) extension/i],
  ["Biceps", /curl|bicep|hammer|preacher/i],
  ["Omuz", /shoulder|omuz|lateral|arnold|raise|delt|upright|ohp|overhead/i],
  ["Göğüs", /chest|bench|fly|pec|push-?\s?up|press|incline|decline|göğüs/i],
  ["Triceps", /dips?\b/i]
];

const EKLEM_HARITA = {
  omuz: { ad: "Omuz", rx: /overhead|ohp|bench|incline|dip|upright|lateral/i, ikame: "Floor Press (nötr tutuş)" },
  dirsek: { ad: "Dirsek", rx: /skull|tricep\s*ext|barbell\s*curl|dip|chin/i, ikame: "Cable Pushdown (halat)" },
  bel: { ad: "Bel", rx: /deadlift|barbell\s*row|back\s*squat|good\s*morning/i, ikame: "Chest-Supported Row / Goblet Squat" },
  diz: { ad: "Diz", rx: /squat|lunge|leg\s*ext|bulgarian|jump/i, ikame: "Hip Thrust / Romanian Deadlift" },
  bilek: { ad: "Bilek", rx: /barbell\s*curl|push\s*up|front\s*squat|bench/i, ikame: "Dumbbell Neutral-Grip Press" }
};

const TEMPO_KEY = "arslanlife_tempo_v1";
let _tempoAcik = localStorage.getItem(TEMPO_KEY) === "1";

function kasTespit(ad = "") {
  const k = KAS_KURAL.find(x => x[1].test(String(ad || "")));
  if (!k) return null;
  const kas = KAS_HARITA.find(x => x.ad === k[0]);
  return k.length > 2 ? { ...kas, itis: k[2] } : kas;
}

export function kasAnalizHesapla() {
  const simdi = Date.now();
  const haftaOnce = simdi - 7 * 86400000;
  const sonYuk = {}, haftalikSet = {};
  let itis = 0, cekis = 0;

  for (const h of (state.spor?.history || [])) {
    if (!h?.date) continue;
    const ts = new Date(`${h.date}T18:00:00`).getTime();
    if (!Number.isFinite(ts)) continue;
    for (const blk of (h.blocks || [])) {
      if (blk?.isinma) continue;
      for (const it of (blk.items || [])) {
        const k = kasTespit(it?.name);
        if (!k) continue;
        const done = (it.sets || []).filter(s => s?.done || parseFloat(s?.reps) > 0).length; // yapılmayan set sayılmaz
        if (!done) continue;
        if (!sonYuk[k.ad] || ts > sonYuk[k.ad]) sonYuk[k.ad] = ts;
        if (ts >= haftaOnce) {
          haftalikSet[k.ad] = (haftalikSet[k.ad] || 0) + done;
          if (k.itis === true) itis += done;
          if (k.itis === false) cekis += done;
        }
      }
    }
  }

  const toparlanma = {};
  const yorgunlar = [], hazirlar = [];
  for (const k of KAS_HARITA) {
    const ts = sonYuk[k.ad];
    const pct = ts ? Math.min(100, Math.round(((simdi - ts) / 3600000 / k.saat) * 100)) : 100;
    toparlanma[k.ad] = pct;
    if (pct < 70) yorgunlar.push(`${k.ad} %${pct}`);
    else if (pct >= 90) hazirlar.push(k.ad);
  }

  let oneriCumle = "";
  if (yorgunlar.length) {
    oneriCumle = `${yorgunlar.slice(0, 2).join(", ")} henüz dinleniyor${hazirlar.length ? ` — bugün ${hazirlar.slice(0, 2).join(" / ")} daha verimli.` : "."}`;
  } else {
    oneriCumle = "Tüm kaslar toparlandı — programdaki güne hazırsın.";
  }

  let dengeUyari = "";
  if (itis + cekis >= 8) {
    const oran = itis / Math.max(1, cekis);
    if (oran > 1.45) dengeUyari = `İtiş (${itis}) / Çekiş (${cekis}) dengesi itişe kaymış — 1 çekiş hareketi ekle.`;
    else if (oran < 0.65) dengeUyari = `Çekiş (${cekis}) / İtiş (${itis}) dengesi çekişe kaymış — itiş hacmini artırabilirsin.`;
  }

  return { toparlanma, haftalikSet, itis, cekis, oneriCumle, dengeUyari };
}

// 3 dk Dinamik Isınma: soru sormadan antrenman başlarken ilk blok olarak otomatik eklenir
export function szOtomatikIsinmaBloku(title = "", blocks = []) {
  const hepsi = `${title} ${(blocks || []).flatMap(b => (b.items || []).map(i => i.name || "")).join(" ")}`;
  const alt = /bacak|leg|squat|alt\s*v[üu]cut|lower|kal[çc]a/i.test(hepsi);
  const ust = /g[öo][ğg][üu]s|s[ıi]rt|omuz|kol|iti[şs]|[çc]eki[şs]|[üu]st\s*v[üu]cut|upper|push|pull/i.test(hepsi);
  const liste = alt && !ust
    ? [
        { name: "Kalça Dairesi & Bacak Savurma (60 sn)", reps: "60 sn" },
        { name: "Derin Squat Bekleme & Açma (60 sn)", reps: "60 sn" },
        { name: "Glute Bridge & Ayak Bileği Mobilite (60 sn)", reps: "60 sn" }
      ]
    : ust && !alt
    ? [
        { name: "Kol Çevirme & Omuz Açma (60 sn)", reps: "60 sn" },
        { name: "Bant Pull-Apart & Kürek Sıkıştırma (60 sn)", reps: "60 sn" },
        { name: "Göğüs Açma & Torasik Rotasyon (60 sn)", reps: "60 sn" }
      ]
    : [
        { name: "Omuz & Torasik Açma (60 sn)", reps: "60 sn" },
        { name: "Kalça Mobilite & Derin Squat (60 sn)", reps: "60 sn" },
        { name: "Hafif Nabız Yükseltme — Jumping Jack / Yürüyüş (60 sn)", reps: "60 sn" }
      ];
  return {
    id: `isinma-${Date.now()}`,
    title: "🔥 3 dk Dinamik Isınma (Otomatik)",
    isinma: true,
    label: "3 dk Isınma",
    rest: 0,
    items: liste.map((x, idx) => ({
      id: `warm-${idx}-${Date.now()}`,
      name: x.name,
      code: String(idx + 1),
      repsTarget: x.reps,
      bw: true,
      alts: [x.name],
      sets: [{ kg: 0, reps: 1, done: false }]
    }))
  };
}

// Mevcut "Değiştir" (altModal) penceresinin en üstüne eklem ağrısı filtresi
export function szAgriModalHtml(exName = "") {
  return `<div class="sz-agri-modal">
    <div class="muted" style="font-size:12px;margin-bottom:6px;">🩺 Ağrıyan eklem varsa seç (güvenli ikame önerir):</div>
    <div class="sz-agri-chips">
      ${Object.entries(EKLEM_HARITA).map(([k, v]) =>
        `<button type="button" class="btn btn-xs btn-ghost" onclick="szAgriIkameSec('${k}','${encodeURIComponent(exName)}')">${v.ad}</button>`
      ).join("")}
    </div>
    <div id="szAgriOneriBox"></div>
  </div>`;
}

export function szAgriIkameSec(eklem, encName) {
  const k = EKLEM_HARITA[eklem];
  const box = document.getElementById("szAgriOneriBox");
  if (!k || !box) return;
  const exName = decodeURIComponent(encName || "");
  const riskli = k.rx.test(exName);
  haptic("light");
  box.innerHTML = `<div class="sz-uyari-mini" style="margin-top:8px;">
    <span>${riskli ? `⚠️ <b>${k.ad}</b> için bu hareket zorlayıcı.` : `🩺 <b>${k.ad}</b> dostu güvenli seçenek:`} <b>${escapeHtml(k.ikame)}</b></span>
    <button type="button" class="btn btn-xs btn-cyan" onclick="selectAltEncoded('${encodeURIComponent(k.ikame)}')">Bunu seç</button>
  </div>`;
}

// Tek elle ±2.5 kg / +1 tekrar ve Dropset (−%25)
export function szTekElAdim(bIdx, iIdx, alan, fark) {
  const ex = state.spor?.activeSession?.blocks?.[bIdx]?.items?.[iIdx];
  if (!ex || !Array.isArray(ex.sets) || !ex.sets.length) return;
  const s = ex.sets.find(x => !x.done) || ex.sets[ex.sets.length - 1];
  if (alan === "kg") s.kg = Math.max(0, Math.round(((Number(s.kg) || 0) + fark) * 2) / 2);
  else s.reps = Math.max(1, (Number(s.reps) || 0) + fark);
  saveLocal();
  haptic("light");
  document.dispatchEvent(new Event("arslan:spor-yenile"));
}

// Kilo boş bırakılır: set sırası gelince bir önceki setten hesaplanır (koc.js setKg). İkinci dokunuş geri alır.
export function szDropsetEkle(bIdx, iIdx) {
  const ex = state.spor?.activeSession?.blocks?.[bIdx]?.items?.[iIdx];
  if (!ex || !Array.isArray(ex.sets) || !ex.sets.length) return;
  const son = ex.sets[ex.sets.length - 1];
  const geri = son.drop && !son.done;
  if (geri) ex.sets.pop();
  else ex.sets.push({ kg: "", reps: "", done: false, drop: true });
  saveLocal();
  haptic("medium");
  showToast(geri ? "Drop set kaldırıldı." : "⚡ Son sete drop set eklendi.");
  document.dispatchEvent(new Event("arslan:spor-yenile"));
}

export function szYorgunIndir(bIdx, iIdx) {
  const ex = state.spor?.activeSession?.blocks?.[bIdx]?.items?.[iIdx];
  if (!ex || !Array.isArray(ex.sets)) return;
  ex.sets.forEach(s => { if (!s.done && s.kg > 0) s.kg = Math.max(2.5, Math.round((s.kg * 0.9) / 2.5) * 2.5); });
  saveLocal();
  haptic("light");
  showToast("🎯 Ağırlık −%10 hafifletildi.");
  document.dispatchEvent(new Event("arslan:spor-yenile"));
}

// Tempo 3-1-1 (Yalnızca 1. sette yazıyla gösterir; ayarı Ayarlar menüsünde)
export function szTempoAcik() { return _tempoAcik; }

export function szTempoToggle() {
  _tempoAcik = !_tempoAcik;
  try { localStorage.setItem(TEMPO_KEY, _tempoAcik ? "1" : "0"); } catch {}
  haptic("light");
  showToast(_tempoAcik ? "⏱️ Tempo 3-1-1 açık (yalnızca 1. sette yazıyla gösterir)." : "⏱️ Tempo 3-1-1 kapatıldı.");
  szKocAyarCiz();
}

// Yazıyla gösterilir: telefonun sesiyle okunursa koçun sesiyle üst üste biniyordu.
export function szIlkSetTempoAnlat(exName, sIdx) {
  if (!_tempoAcik || Number(sIdx) !== 0) return;
  showToast(`⏱️ ${exName}: 3 sn indir, 1 sn bekle, 1 sn güçlü kaldır.`, { duration: 5000 });
}

// Canlı Çift Salon Eşlikçisi (yalnızca ikiniz de aktifken görünür)
export function szCanliEsGuncelle(hareket = "", setNo = 0, toplamSet = 0, bitti = false) {
  if (!state.shared) state.shared = {};
  if (!state.shared.canliSpor) state.shared.canliSpor = {};
  const ben = state.activeProfile || "alperen";
  if (bitti) delete state.shared.canliSpor[ben];
  else state.shared.canliSpor[ben] = { hareket, setNo, toplamSet, ts: Date.now() };
  saveLocal();
  pushSharedToCloud();
}

function canliEsSeritHtml() {
  if (!state.spor?.activeSession) return "";
  const esId = partnerProfileId(state.activeProfile || "alperen");
  const es = state.shared?.canliSpor?.[esId];
  if (!es || (Date.now() - (es.ts || 0)) > 45 * 60000) return "";
  const ad = esId === "zeynep" ? "Zeynep" : "Alperen";
  return `<div class="sz-partner-bar">
    <span>🤝 <b>${ad}</b> şu an salonda: ${escapeHtml(es.hareket || "Antrenmanda")}${es.setNo ? ` (${es.setNo}/${es.toplamSet || "?"})` : ""}</span>
  </div>`;
}

// Koç Sesi & Tempo 3-1-1 — Ayarlar > Bildirim menüsünün içine çizilir
export function szKocTeshisCalistir() {
  const synth = "speechSynthesis" in window;
  const voices = synth ? (window.speechSynthesis.getVoices() || []) : [];
  const tr = voices.filter(v => /tr/i.test(v.lang));
  if (synth) {
    try {
      const u = new SpeechSynthesisUtterance("Koç sesi hazır, iyi antrenmanlar.");
      u.lang = "tr-TR";
      window.speechSynthesis.speak(u);
    } catch {}
  }
  showToast(`🩺 Ses: ${synth ? "Açık" : "Yok"} • TR ses: ${tr.length}`, { duration: 4000 });
}

export function szKocAyarCiz() {
  const el = document.getElementById("kocAyarPanel");
  if (!el) return;
  el.innerHTML = `<div class="section-box">
    <div style="font-weight:700;font-size:13px;margin-bottom:8px;">🎙️ Spor Koçu Sesi</div>
    <div class="row" style="margin-bottom:8px;">
      <div>
        <div style="font-size:13px;font-weight:600;">Tempo 3-1-1 (Yalnızca 1. Set)</div>
        <div class="muted" style="font-size:12px;">İlk sette 3-1-1 ritmini anlatır, sonraki setlerde susar.</div>
      </div>
      <button type="button" class="btn btn-xs ${_tempoAcik ? "btn-cyan" : "btn-ghost"}" onclick="szTempoToggle()">${_tempoAcik ? "Açık" : "Kapalı"}</button>
    </div>
    <div class="row">
      <span class="muted" style="font-size:12px;">Telefon ses çıkışı ve Türkçe koç sesini sına</span>
      <button type="button" class="btn btn-xs btn-ghost" onclick="szKocTeshisCalistir()">🩺 Ses Testi</button>
    </div>
  </div>`;
}

// Vücut ekranına gömülü Apple Watch Nabız & HRV satırı
export function szWatchVucutHtml() {
  const w = watchVerisi();
  const nb = nabizBantlari(w);
  return `<details class="sz-ozet-det" style="margin-top:8px;">
    <summary><span>⌚ Watch Nabız: <b>${w.dinlenmeNabiz || "—"}</b> bpm${w.hrv ? ` • HRV ${w.hrv} ms` : ""}</span><span class="sz-ok">▸</span></summary>
    <div style="padding-top:8px;">
      <div class="sz-zone-list">
        ${nb.zones.map(z => `<div class="sz-zone-row"><span style="color:${z.renk};font-weight:700;">${z.ad}</span><b>${z.aralik[0]}–${z.aralik[1]} bpm</b></div>`).join("")}
      </div>
      <button type="button" class="btn btn-xs btn-cyan" style="width:100%;margin-top:6px;" onclick="watchElleKaydet()">Nabız &amp; HRV Güncelle</button>
    </div>
  </details>`;
}

// Spor ekranı üst şeridi:
// - Aktif antrenmanda: 9 sabit buton YOK! Yalnızca ikiniz de salondaysanız tek satır canlı eş.
// - Ana ekranda: Varsayılan KAPALI tek satır akıllı özet + yanındaki ok ile açılan 8 kas detayı.
export function szUstSeritHtml(tab) {
  if (tab === "aktif") return canliEsSeritHtml();

  const analiz = kasAnalizHesapla();
  const ozetSatir = analiz.dengeUyari || analiz.oneriCumle;
  return `<details class="sz-ozet-det">
    <summary><span>💡 ${escapeHtml(ozetSatir)}</span><span class="sz-ok">▸</span></summary>
    <div class="sz-kas-grid" style="margin-top:8px;">
      ${KAS_HARITA.map(k => {
        const pct = analiz.toparlanma[k.ad] ?? 100;
        const sets = analiz.haftalikSet[k.ad] || 0;
        const renk = pct < 65 ? "#fb7185" : (pct < 85 ? "#fbbf24" : "#34d399");
        const kotaRenk = sets >= 10 && sets <= 20 ? "#34d399" : (sets > 20 ? "#fb7185" : "#38bdf8");
        return `<div class="sz-kas-item">
          <div class="sz-kas-top"><span>${k.ad}</span><small style="color:${renk};">${pct >= 90 ? "dinlendi" : `%${pct} dinlendi`}</small></div>
          <div class="sz-kota-bar"><i style="width:${Math.min(100, Math.round((sets / 20) * 100))}%;background:${kotaRenk};"></i></div>
          <div class="sz-kas-alt">7 günde ${sets}/14 set</div>
        </div>`;
      }).join("")}
    </div>
  </details>`;
}

// Aktif harekette yalnızca tek elle adım & dropset (+ yorgun kas varsa tek satır hafifletme)
export function szAktifHareketEkHtml(ex, bIdx, iIdx) {
  if (!ex || state.spor?.activeSession?.blocks?.[bIdx]?.isinma) return "";
  const k = kasTespit(ex.name);
  const analiz = kasAnalizHesapla();
  let uyariHtml = "";
  if (k && (analiz.toparlanma[k.ad] ?? 100) < 60) {
    uyariHtml = `<div class="sz-uyari-mini">
      <span>⚠️ ${k.ad} %${analiz.toparlanma[k.ad]} toparlandı</span>
      <button type="button" class="btn btn-xs btn-ghost" onclick="szYorgunIndir(${bIdx},${iIdx})">−%10 hafiflet</button>
    </div>`;
  }
  const bw = Boolean(ex.bw);
  return `${uyariHtml}
  <div class="sz-step-bar">
    ${!bw ? `<button type="button" class="btn btn-xs btn-ghost" onclick="szTekElAdim(${bIdx},${iIdx},'kg',-2.5)">−2.5 kg</button>
    <button type="button" class="btn btn-xs btn-cyan" onclick="szTekElAdim(${bIdx},${iIdx},'kg',2.5)">+2.5 kg</button>` : ""}
    <button type="button" class="btn btn-xs btn-cyan" onclick="szTekElAdim(${bIdx},${iIdx},'reps',1)">+1 tekrar</button>
    <button type="button" class="btn btn-xs btn-purple" onclick="szDropsetEkle(${bIdx},${iIdx})">⚡ Dropset</button>
  </div>`;
}

