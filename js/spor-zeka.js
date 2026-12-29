// Spor Beyni (Dalga 2): tek elle ±2.5kg/+1 tekrar, 3 dk dinamik ısınma, proaktif kas yorgunluğu
// yönlendirmesi, dropset mini-set, Koç ses teşhisi, itiş/çekiş simetrisi, 10-20 set kotası,
// ağrı/ikame hareket haritası, yalnızca 1. sette TUT 3-1-1 tempo ve canlı çift salon eşlikçisi.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.54.0";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=9.54.0";
import { muscleOf, isBodyweight } from "./antrenor.js?v=9.54.0";
import { kocSesDene } from "./koc-2.js?v=9.54.0";
import { showToast, haptic } from "./ui.js?v=9.54.0";
import { watchVerisi, nabizBantlari } from "./ios-kopru.js?v=9.54.0";

const KAS_LISTE = ["Göğüs", "Sırt", "Omuz", "Bacak", "Kol", "Karın"];
const PUSH_KAS = new Set(["Göğüs", "Omuz"]);
const PULL_KAS = new Set(["Sırt"]);

const EKLEM_HARITA = {
  omuz: { ad: "Omuz", kacin: /overhead|shoulder press|arnold|dip|incline bench|barbell bench|upright/i, ikame: "Neutral Grip Dumbbell Press / Cable Lateral Raise" },
  bel: { ad: "Bel", kacin: /deadlift|barbell row|bent over|back squat|good morning/i, ikame: "Chest-Supported Row / Leg Press" },
  diz: { ad: "Diz", kacin: /squat|lunge|leg extension|bulgarian|jump/i, ikame: "Romanian Deadlift / Hip Thrust / Glute Bridge" },
  dirsek: { ad: "Dirsek", kacin: /skullcrusher|french press|preacher|close grip|triceps extension/i, ikame: "Cable Rope Pushdown / Hammer Curl" },
  bilek: { ad: "Bilek", kacin: /barbell curl|wrist|front squat|barbell bench/i, ikame: "Dumbbell Neutral Press / Cable Curl" }
};

const ISINMA_SETI = {
  ust: [
    ["Omuz Daireleri & Band Pull-Apart", "60 sn · Kürek kemiklerini ısıt"],
    ["Torasik Rotasyon & Göğüs Açma", "60 sn · Her iki yana 8 kontrollü dönüş"],
    ["Hafif Şınav / Boş Bar Tekrarı", "60 sn · 12 yavaş tekrar, eklemleri hazırla"]
  ],
  alt: [
    ["Kalça & Ayak Bileği Mobilite Salınımı", "60 sn · Sağ ve sol bacak kontrollü"],
    ["Vücut Ağırlığı Squat + 2 sn Bekleme", "60 sn · 12 derin ve kontrollü tekrar"],
    ["Glute Bridge & Yürüyen Lunge", "60 sn · Arka zinciri aktive et"]
  ]
};

let _isinmaTimer = null, _isinmaKalan = 0, _isinmaAdim = 0, _isinmaTur = "ust";
let _tempoAcik = false;
const _tempoAnlatildi = new Set();

function kasGrubuNormalize(exName) {
  const ham = String(muscleOf ? muscleOf(exName) : "").toLowerCase();
  const ad = String(exName || "").toLowerCase();
  if (ham.includes("göğüs") || ham.includes("chest") || /bench|chest|fly|pec|push.?up/.test(ad)) return "Göğüs";
  if (ham.includes("sırt") || ham.includes("back") || /row|pull.?up|lat|pulldown|deadlift|face pull/.test(ad)) return "Sırt";
  if (ham.includes("omuz") || ham.includes("shoulder") || /shoulder|lateral|overhead|delt|arnold/.test(ad)) return "Omuz";
  if (ham.includes("bacak") || ham.includes("leg") || ham.includes("glute") || /squat|leg|lunge|calf|hip thrust|rdl/.test(ad)) return "Bacak";
  if (ham.includes("kol") || ham.includes("bicep") || ham.includes("tricep") || /curl|tricep|pushdown|bicep/.test(ad)) return "Kol";
  if (ham.includes("karın") || ham.includes("core") || /plank|crunch|ab|core/.test(ad)) return "Karın";
  return "Göğüs";
}

// 35/#03 + 100/#02 + 100/#03 — Tek ortak kas-sağlık hesaplama motoru
export function kasAnaliziHesapla() {
  const simdi = Date.now();
  const yediGun = 7 * 86400000;
  const set7g = Object.fromEntries(KAS_LISTE.map(k => [k, 0]));
  const sonSaat = Object.fromEntries(KAS_LISTE.map(k => [k, 999]));
  const sonSetSayi = Object.fromEntries(KAS_LISTE.map(k => [k, 0]));
  let pushSet = 0, pullSet = 0;

  const gecmis = Array.isArray(state.spor?.history) ? state.spor.history : [];
  gecmis.forEach(h => {
    const ts = h?.date ? Date.parse(`${h.date}T12:00:00`) : 0;
    if (!ts || Number.isNaN(ts)) return;
    const saat = Math.max(1, (simdi - ts) / 3600000);
    const exs = Array.isArray(h.exercises) ? h.exercises : [];
    exs.forEach(ex => {
      const nSet = (ex.sets || []).filter(s => s && (s.done !== false) && (Number(s.reps) > 0 || Number(s.kg) > 0)).length || (ex.sets || []).length;
      if (!nSet) return;
      const k = kasGrubuNormalize(ex.name);
      if (simdi - ts <= yediGun) {
        set7g[k] = (set7g[k] || 0) + nSet;
        if (PUSH_KAS.has(k)) pushSet += nSet;
        if (PULL_KAS.has(k)) pullSet += nSet;
      }
      if (saat < sonSaat[k]) {
        sonSaat[k] = saat;
        sonSetSayi[k] = nSet;
      }
    });
  });

  // Apple Watch HRV bonusu (+%8 toparlanma yüksek HRV'de)
  const w = watchVerisi();
  const hrvBonus = (w.hrv >= 65) ? 8 : (w.hrv > 0 && w.hrv < 35 ? -8 : 0);

  const toparlanma = {};
  KAS_LISTE.forEach(k => {
    const s = sonSaat[k];
    if (s >= 96) { toparlanma[k] = 100; return; }
    const tabanSaat = k === "Bacak" || k === "Sırt" ? 66 : 48;
    const yukFaktor = Math.min(1.25, 0.85 + (sonSetSayi[k] || 3) * 0.04);
    const pct = Math.round(Math.min(100, Math.max(15, (s / (tabanSaat * yukFaktor)) * 100 + hrvBonus)));
    toparlanma[k] = pct;
  });

  const yorgunlar = KAS_LISTE.filter(k => toparlanma[k] < 60).sort((a, b) => toparlanma[a] - toparlanma[b]);
  const hazirlar = KAS_LISTE.filter(k => toparlanma[k] >= 85).sort((a, b) => set7g[a] - set7g[b]);
  const oran = pullSet > 0 ? +(pushSet / pullSet).toFixed(2) : (pushSet > 0 ? 2 : 1);
  let dengeUyari = "";
  if (pushSet + pullSet >= 8) {
    if (oran > 1.35) dengeUyari = `İtiş/Çekiş oranı ${oran}:1 (${pushSet} itiş / ${pullSet} çekiş) — omuz dengesi için bu hafta 3–4 set sırt/çekiş ekle.`;
    else if (oran < 0.68) dengeUyari = `Çekiş ağırlığı yüksek (${pushSet} itiş / ${pullSet} çekiş) — göğüs/omuz itiş hacmini dengeleyebilirsin.`;
  }

  let oneriCumle = "";
  if (yorgunlar.length && hazirlar.length) {
    oneriCumle = `${yorgunlar[0]} %${toparlanma[yorgunlar[0]]} toparlandı (dinlenmeli). Bugün ${hazirlar.slice(0, 2).join(" veya ")} (%${toparlanma[hazirlar[0]]}) çok daha verimli olur.`;
  } else if (hazirlar.length) {
    oneriCumle = `Kasların dinç! Haftalık hedefe göre bugün ${hazirlar[0]} (${set7g[hazirlar[0]]}/10 set) öncelikli seçilebilir.`;
  }

  return { set7g, toparlanma, yorgunlar, hazirlar, pushSet, pullSet, oran, dengeUyari, oneriCumle };
}

// 100/#04 — Aktif eklem hassasiyeti yönetimi
export function szAgriListesi() {
  if (!state.spor) state.spor = {};
  if (!Array.isArray(state.spor.aktifAgri)) state.spor.aktifAgri = [];
  return state.spor.aktifAgri;
}

export function szAgriToggle(eklem) {
  const l = szAgriListesi();
  state.spor.aktifAgri = l.includes(eklem) ? l.filter(x => x !== eklem) : [...l, eklem];
  saveLocal();
  haptic("light");
  document.dispatchEvent(new Event("arslan:spor-yenile"));
}

export function szIkameUygula(bIdx, iIdx, yeniAd) {
  const sess = state.spor?.activeSession;
  const ex = sess?.blocks?.[bIdx]?.items?.[iIdx];
  if (!ex) return;
  const eski = ex.name;
  ex.name = yeniAd;
  saveLocal();
  haptic("success");
  showToast(`🛡️ Güvenli ikame: ${eski} → ${yeniAd}`, { type: "success" });
  document.dispatchEvent(new Event("arslan:spor-yenile"));
}

// 35/#01 — Salonda tek elle ±2.5 kg ve +1 tekrar dokunma şeridi
export function szTekElAdim(bIdx, iIdx, alan, fark) {
  const sess = state.spor?.activeSession;
  const ex = sess?.blocks?.[bIdx]?.items?.[iIdx];
  if (!ex || !Array.isArray(ex.sets) || !ex.sets.length) return;
  let sIdx = ex.sets.findIndex(s => !s.done);
  if (sIdx < 0) sIdx = ex.sets.length - 1;
  const s = ex.sets[sIdx];
  const mevcut = parseFloat(String(s[alan] || "0").replace(",", ".")) || 0;
  const yeni = Math.max(0, +(mevcut + fark).toFixed(1));
  s[alan] = String(yeni);
  saveLocal();
  haptic("light");
  document.dispatchEvent(new Event("arslan:spor-yenile"));
}

// 35/#04 — Dropset akıllı mini-set (-%25 ağırlık)
export function szDropsetEkle(bIdx, iIdx) {
  const sess = state.spor?.activeSession;
  const ex = sess?.blocks?.[bIdx]?.items?.[iIdx];
  if (!ex || !Array.isArray(ex.sets)) return;
  const son = [...ex.sets].reverse().find(s => Number(s.kg) > 0) || ex.sets.at(-1) || {};
  const bazKg = parseFloat(String(son.kg || "0").replace(",", ".")) || 0;
  const dropKg = bazKg > 0 ? Math.max(2.5, Math.round((bazKg * 0.75) / 2.5) * 2.5) : "";
  ex.sets.push({ kg: dropKg ? String(dropKg) : "", reps: son.reps || "10", done: false, dropset: true });
  saveLocal();
  haptic("success");
  showToast(dropKg ? `⚡ Dropset eklendi: ${dropKg} kg (−%25)` : "⚡ Dropset mini-seti eklendi", { type: "success" });
  document.dispatchEvent(new Event("arslan:spor-yenile"));
}

// 35/#03 — Yorgun kasta tek tık -%10 güvenli yük indirimi
export function szYorgunIndir(bIdx, iIdx) {
  const sess = state.spor?.activeSession;
  const ex = sess?.blocks?.[bIdx]?.items?.[iIdx];
  if (!ex) return;
  let degisti = 0;
  (ex.sets || []).forEach(s => {
    if (!s.done && Number(s.kg) > 0) {
      s.kg = String(Math.max(2.5, Math.round((Number(s.kg) * 0.9) / 2.5) * 2.5));
      degisti++;
    }
  });
  saveLocal();
  haptic("light");
  showToast(degisti ? "🛡️ Yorgun kas koruması: kalan setler −%10 hafifletildi." : "Setlere ağırlık girince −%10 uygulanır.");
  document.dispatchEvent(new Event("arslan:spor-yenile"));
}

// 35/#02 — 3 dakikalık dinamik ısınma geri sayımı
export function szIsinmaBaslat(tur = "ust") {
  szIsinmaDurdur(true);
  _isinmaTur = tur === "alt" ? "alt" : "ust";
  _isinmaAdim = 0;
  _isinmaKalan = 60;
  haptic("success");
  const guncelle = () => {
    const el = document.getElementById("szIsinmaCanli");
    const liste = ISINMA_SETI[_isinmaTur];
    if (!el) return;
    const [ad, ipucu] = liste[_isinmaAdim] || ["Isınma tamamlandı!", "İlk ağır sete hazırsın"];
    el.innerHTML = `<div class="sz-isinma-canli">
      <div><b>${_isinmaAdim + 1}/3 · ${escapeHtml(ad)}</b><small>${escapeHtml(ipucu)}</small></div>
      <div class="sz-isinma-sag"><span class="sz-sn">${_isinmaKalan}s</span><button type="button" class="btn btn-xs btn-rose" onclick="szIsinmaDurdur()">Bitir</button></div>
    </div>`;
  };
  guncelle();
  _isinmaTimer = setInterval(() => {
    _isinmaKalan--;
    if (_isinmaKalan <= 0) {
      _isinmaAdim++;
      haptic("success");
      if (_isinmaAdim >= 3) {
        szIsinmaDurdur(true);
        showToast("🔥 3 dakikalık dinamik ısınma bitti! Antrenmana hazırsın.", { type: "success" });
        const el = document.getElementById("szIsinmaCanli");
        if (el) el.innerHTML = "";
        return;
      }
      _isinmaKalan = 60;
    }
    guncelle();
  }, 1000);
}

export function szIsinmaDurdur(sessiz = false) {
  if (_isinmaTimer) { clearInterval(_isinmaTimer); _isinmaTimer = null; }
  _isinmaKalan = 0;
  const el = document.getElementById("szIsinmaCanli");
  if (el) el.innerHTML = "";
  if (!sessiz) showToast("Isınma sayacı durduruldu.");
}

// 100/#06 — TUT 3-1-1 Tempo (YALNIZCA 1. SETTE kısa anlatım, sonraki setlerde sessiz!)
export function szTempoToggle() {
  _tempoAcik = !_tempoAcik;
  haptic("light");
  showToast(_tempoAcik ? "⏱️ Tempo (3-1-1) açık: yalnızca her hareketin 1. setinde kısaca anlatılır." : "⏱️ Tempo anlatımı kapatıldı.");
  document.dispatchEvent(new Event("arslan:spor-yenile"));
}

export function szIlkSetTempoAnlat(exName, sIdx) {
  if (!_tempoAcik || sIdx !== 0) return;
  const anahtar = `${state.spor?.activeSession?.startedAt || todayISO()}_${exName}`;
  if (_tempoAnlatildi.has(anahtar)) return;
  _tempoAnlatildi.add(anahtar);
  const mesaj = `${exName}, ilk set temposu: üç saniye kontrollü indir, bir saniye dipte tut, bir saniye güçlü kaldır. Kalan setler sende.`;
  showToast(`⏱️ 1. Set Tempo (3-1-1): 3 sn indir · 1 sn tut · 1 sn kaldır`, { duration: 4200 });
  try {
    if (typeof speechSynthesis !== "undefined") {
      const u = new SpeechSynthesisUtterance(mesaj);
      u.lang = "tr-TR";
      u.rate = 1.02;
      speechSynthesis.speak(u);
    }
  } catch {}
}

// 100/#10 — Aynı salonda canlı set eşlikçisi (YALNIZCA ikisi de aynı anda aktif spordayken!)
export function szCanliEsGuncelle(hareket = "", setNo = 0, toplamSet = 0, bitti = false) {
  if (!state.shared) state.shared = {};
  if (!state.shared.canliSpor || typeof state.shared.canliSpor !== "object") state.shared.canliSpor = {};
  const ben = state.config?.profile || "alperen";
  if (bitti || !state.spor?.activeSession) {
    state.shared.canliSpor[ben] = { aktif: false, ts: Date.now() };
  } else {
    state.shared.canliSpor[ben] = { aktif: true, hareket, setNo, toplamSet, ts: Date.now() };
  }
  saveLocal();
  try { pushSharedToCloud(false); } catch {}
}

function esCanliBannerHtml() {
  if (!state.spor?.activeSession) return "";
  const esId = partnerProfileId();
  const es = state.shared?.canliSpor?.[esId];
  if (!es || !es.aktif || (Date.now() - (Number(es.ts) || 0)) > 25 * 60000) return "";
  const esAd = profileDisplayName(esId);
  return `<div class="sz-partner-bar">
    <span>🤝 <b>${escapeHtml(esAd)}</b> de şu an salonda!</span>
    <small>${escapeHtml(es.hareket || "Antrenmanda")}${es.setNo ? ` · Set ${es.setNo}/${es.toplamSet || "?"}` : ""}</small>
  </div>`;
}

// 35/#34 — Spor Koç ses testi ve canlı teşhis (koc-2.js'e dokunmadan!)
export function szKocTeshisCalistir() {
  haptic("light");
  const online = navigator.onLine !== false;
  const audioSess = (typeof navigator !== "undefined" && navigator.audioSession) ? navigator.audioSession.type : "desteklenmiyor";
  let trSesler = 0;
  try { trSesler = (speechSynthesis.getVoices() || []).filter(v => /tr/i.test(v.lang)).length; } catch {}
  try { kocSesDene(); } catch {}
  const ozet = `🩺 Koç Teşhis · Ağ: ${online ? "Çevrimiçi" : "Çevrimdışı"} · Ses oturumu: ${audioSess} · TR ses: ${trSesler}`;
  showToast(ozet, { type: online ? "success" : "info", duration: 5200 });
}

// Spor Bugün & Aktif Ekran Üst Şeridi
export function szUstSeritHtml(tab) {
  const analiz = kasAnaliziHesapla();
  const agrilar = szAgriListesi();

  if (tab === "aktif") {
    return `${esCanliBannerHtml()}
    <div class="card sz-card">
      <div class="row" style="margin-bottom:6px;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-xs btn-cyan" onclick="szIsinmaBaslat('ust')">🔥 3 dk Üst Isınma</button>
        <button type="button" class="btn btn-xs btn-cyan" onclick="szIsinmaBaslat('alt')">🦵 3 dk Alt Isınma</button>
        <button type="button" class="btn btn-xs ${_tempoAcik ? "btn-purple" : "btn-ghost"}" onclick="szTempoToggle()">⏱️ Tempo 3-1-1 ${_tempoAcik ? "Açık" : "Kapalı"}</button>
        <button type="button" class="btn btn-xs btn-ghost" onclick="szKocTeshisCalistir()">🩺 Ses Testi</button>
      </div>
      <div id="szIsinmaCanli"></div>
      <div class="sz-agri-row">
        <span class="muted" style="font-size:11.5px;">Hassas eklem:</span>
        ${Object.entries(EKLEM_HARITA).map(([k, v]) => `<button type="button" class="btn btn-xs ${agrilar.includes(k) ? "btn-rose" : "btn-ghost"}" onclick="szAgriToggle('${k}')">${v.ad}</button>`).join("")}
      </div>
    </div>`;
  }

  if (tab !== "ozet") return "";
  const w = watchVerisi();
  const nb = nabizBantlari(w);

  return `<div class="card sz-card">
    <div class="row" style="margin-bottom:6px;">
      <b style="font-size:13.5px;">🧠 Akıllı Toparlanma &amp; Haftalık Set Kotası</b>
      <button type="button" class="btn btn-xs btn-ghost" onclick="szKocTeshisCalistir()">🩺 Koç Ses Testi</button>
    </div>
    ${analiz.oneriCumle ? `<div class="sz-oneri">💡 ${escapeHtml(analiz.oneriCumle)}</div>` : ""}
    ${analiz.dengeUyari ? `<div class="sz-uyari">⚖️ ${escapeHtml(analiz.dengeUyari)}</div>` : ""}
    <div class="sz-kas-grid">
      ${KAS_LISTE.map(k => {
        const pct = analiz.toparlanma[k];
        const sets = analiz.set7g[k];
        const renk = pct < 55 ? "#f59e0b" : "#10b981";
        const kotaRenk = sets >= 10 && sets <= 20 ? "#10b981" : sets > 20 ? "#f43f5e" : "#38bdf8";
        return `<div class="sz-kas-item">
          <div class="sz-kas-top"><span>${k}</span><small style="color:${renk};">%${pct}</small></div>
          <div class="sz-kota-bar"><i style="width:${Math.min(100, Math.round((sets / 20) * 100))}%;background:${kotaRenk};"></i></div>
          <small class="muted">${sets}/10–20 set</small>
        </div>`;
      }).join("")}
    </div>
    <details class="sz-watch-det">
      <summary>⌚ Apple Watch &amp; Nabız Bantları (Dinlenik ${nb.rhr} · Maks ${nb.maxHr}${w.hrv ? ` · HRV ${w.hrv}` : ""})</summary>
      <div class="sz-zone-list">
        ${nb.zones.map(z => `<div class="sz-zone-row"><span style="color:${z.renk};font-weight:700;">${z.ad}</span><b>${z.aralik[0]}–${z.aralik[1]} bpm</b></div>`).join("")}
      </div>
      <div class="grid-3" style="gap:6px;margin-top:8px;">
        <input id="szWatchRhr" type="number" inputmode="numeric" placeholder="Dinlenik bpm" value="${w.rhr || ''}" style="margin:0;padding:6px;font-size:13px;" />
        <input id="szWatchAge" type="number" inputmode="numeric" placeholder="Yaş" value="${w.age || ''}" style="margin:0;padding:6px;font-size:13px;" />
        <input id="szWatchHrv" type="number" inputmode="numeric" placeholder="HRV ms" value="${w.hrv || ''}" style="margin:0;padding:6px;font-size:13px;" />
      </div>
      <button type="button" class="btn btn-xs btn-cyan" style="width:100%;margin-top:6px;" onclick="watchElleKaydet()">Nabız &amp; HRV Güncelle</button>
    </details>
  </div>`;
}

// Aktif her hareketin içine tek elle adım, dropset, yorgun kas ve ağrı ikame şeridi
export function szAktifHareketEkHtml(ex, bIdx, iIdx) {
  const analiz = kasAnaliziHesapla();
  const kas = kasGrubuNormalize(ex.name);
  const top = analiz.toparlanma[kas] ?? 100;
  const agrilar = szAgriListesi();
  const bw = isBodyweight(ex.name);

  let uyariHtml = "";
  if (top < 55) {
    uyariHtml += `<div class="sz-uyari-mini">
      <span>⚠️ ${kas} %${top} toparlandı (yorgun)</span>
      <button type="button" class="btn btn-xs btn-ghost" onclick="szYorgunIndir(${bIdx},${iIdx})">−%10 hafiflet</button>
    </div>`;
  }
  for (const ek of agrilar) {
    const kural = EKLEM_HARITA[ek];
    if (kural && kural.kacin.test(ex.name || "")) {
      uyariHtml += `<div class="sz-uyari-mini">
        <span>🛡️ ${kural.ad} hassas: ${escapeHtml(kural.ikame)}</span>
        <button type="button" class="btn btn-xs btn-cyan" onclick="szIkameUygula(${bIdx},${iIdx},'${escapeHtml(kural.ikame)}')">Değiştir</button>
      </div>`;
      break;
    }
  }

  return `${uyariHtml}
  <div class="sz-step-bar">
    ${!bw ? `<button type="button" class="btn btn-xs btn-ghost" onclick="szTekElAdim(${bIdx},${iIdx},'kg',-2.5)">−2.5 kg</button>
    <button type="button" class="btn btn-xs btn-cyan" onclick="szTekElAdim(${bIdx},${iIdx},'kg',2.5)">+2.5 kg</button>` : ""}
    <button type="button" class="btn btn-xs btn-cyan" onclick="szTekElAdim(${bIdx},${iIdx},'reps',1)">+1 tekrar</button>
    <button type="button" class="btn btn-xs btn-purple" onclick="szDropsetEkle(${bIdx},${iIdx})">⚡ Dropset</button>
  </div>`;
}
