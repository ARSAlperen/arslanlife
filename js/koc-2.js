// ================= SPOR KOÇ 2.0: HİBRİT ERKEK SES, KİLİT EKRANI, DİNLENME ÖĞRENİMİ, RAPOR & SOĞUMA =================
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName } from "./state.js?v=9.76.1";
import { pushPersonalToCloud } from "./firebase.js?v=9.76.1";
import { callGemini } from "./gemini.js?v=9.76.1";
import { kotaSay } from "./kota.js?v=9.76.1";
import { showToast } from "./ui.js?v=9.76.1";
import { hazirSesBul } from "./koc-ses.js?v=9.76.1";
import {
  PHASES, PAIN_AREAS, calcEpley1RM, exerciseKey, getExerciseLogs, getPhase, ensureCoach,
  getMuscleMap, muscleOf, isStrengthEntry, isAssisted, donemOlcu
} from "./antrenor.js?v=9.76.1";
import { getDayNutrition } from "./beslenme.js?v=9.76.1";

const TTS_VARSAYILAN = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-2.5-flash-preview-tts",
  "gemini-2.5-pro-preview-tts"
];
const TTS_MODEL_CACHE_KEY = "arslanlife_koc_tts_modeller";
const TTS_VOICE = "Charon"; // Tok, sıcak, insansı erkek koç sesi
const TTS_KOTA_KEY = "koc-tts";
const CANLI_BEKLEME_MS = 2500; // yapay zekâ sesi bu sürede gelmezse telefonun erkek sesi hemen söyler
const YEDEKSIZ_BEKLEME_MS = 6000; // erkek ses yoksa yapay zekâ sesi biraz daha beklenir
const sesOnbellek = new Map(); // { b64, mime, rate } — kısa kalıplar bellekten sıfır gecikmeyle çalar
const bekleyenIstek = new Map(); // aynı cümle için eşzamanlı tek ağ isteği
const modelBekleme = new Map(); // model -> bekleme bitiş ms (tek model 429 verince diğerleri kilitlenmez)
let ttsCtx = null;
let aktifKaynak = null;
let aktifSesId = 0;
let aktifTtsModel = "";
let ttsModelListesi = null;
let sonTtsHata = "";
let yedekUyariGosterildi = false;
let sesModu = "gemini"; // "gemini" | "cihaz"
let sonRaporSess = null;

// iOS Safari speechSynthesis ses listesini erken uyandır
try {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", () => { window.speechSynthesis.getVoices(); });
  }
} catch {}

// ---- 0. Ses yüksekliği (Spor ekranındaki ayar) ----
const sesYuzde = () => Math.max(20, Math.min(150, Number(state.spor?.coach?.sesGucu) || 100));
let sesAyarAcik = false;

export function kocSesAyarHtml() {
  const v = sesYuzde();
  return `
    <details class="card" ${sesAyarAcik ? "open" : ""} ontoggle="kocSesAyarAcKapa(this.open)">
      <summary style="cursor:pointer;font-weight:700;font-size:14px;">🔊 Koç sesi yüksekliği: <span id="kocSesYuzde">%${v}</span></summary>
      <input type="range" min="20" max="150" step="10" value="${v}" style="width:100%;margin:12px 0 8px;" aria-label="Koç sesi yüksekliği"
        oninput="kocSesGucu(this.value)" onchange="kocSesGucu(this.value, true)" />
      <button type="button" class="btn btn-sm btn-ghost" style="width:100%;" onclick="kocSesDene()">▶ Dene</button>
    </details>`;
}
export function kocSesAyarAcKapa(acik) { sesAyarAcik = acik; }
export function kocSesGucu(v, kaydet = false) {
  const c = ensureCoach();
  c.sesGucu = Number(v) || 100;
  const yazi = document.getElementById("kocSesYuzde");
  if (yazi) yazi.textContent = `%${sesYuzde()}`;
  if (!kaydet) return;
  saveLocal();
  pushPersonalToCloud();
}
export function kocSesDene() {
  cihazSesiniAc();
  kocSesCal("Süre doldu, hadi bakalım.");
}

// ---- 1. Web Audio WAV/PCM Oynatıcı (Apple Music durmaz; koç müziğin üstünden konuşur) ----
// Web uygulaması iPhone'da başka uygulamanın sesini kısamaz: WebKit "transient" ile "ambient"ı aynı
// "Ambient" oturumuna çevirir. Ambient müzikle karışır ama telefon Sessiz moddayken duyulmaz.
const GEC_SOZ_MS = 20000; // ses motoru kapalıyken gelen cümle, ilk dokunuşta bu süre içindeyse söylenir
let bekleyenSes = null; // { kayit, ts }

function sesOturumAyarla(tip = "ambient") {
  try {
    if (navigator.audioSession) navigator.audioSession.type = tip;
  } catch {}
}

export function kocSesHazirla() {
  sesOturumAyarla();
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // Dokunuş dışında açılan yeni bir ses motoru iOS'ta hiç çalışmaz; var olanı kapatma, uyandır.
    if (!ttsCtx || ttsCtx.state === "closed") ttsCtx = new AC();
    if (ttsCtx.state !== "running") ttsCtx.resume().catch(() => {});
  } catch {}
}

// iOS resume() izin yokken hiç sonuçlanmayabilir; beklemeyi sınırla.
async function motorUyandi() {
  if (!ttsCtx) return false;
  if (ttsCtx.state !== "running") {
    await Promise.race([ttsCtx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1200))]);
  }
  return ttsCtx?.state === "running";
}

// iOS telefon sesini de yalnız bir dokunuşta açılan ilk cümleden sonra konuşturur.
let cihazSesiAcik = false;
function cihazSesiniAc() {
  if (cihazSesiAcik || !("speechSynthesis" in window) || window.speechSynthesis.speaking) return;
  try {
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0;
    window.speechSynthesis.speak(u);
    cihazSesiAcik = true;
  } catch {}
}

// Antrenman sürerken her dokunuş ses motorunu uyandırır (ekran kilidi, arama ya da yeniden açılış sonrası).
function dokunusUyandir() {
  if (!state.spor?.coach?.ses || !state.spor?.activeSession) return;
  kocSesHazirla();
  cihazSesiniAc();
  const ctx = ttsCtx;
  if (!ctx) return;
  const soyleBekleyen = () => {
    const b = bekleyenSes;
    bekleyenSes = null;
    if (b && Date.now() - b.ts < GEC_SOZ_MS) sesVerisiCal(b.kayit).catch(() => {});
  };
  if (ctx.state === "running") { if (bekleyenSes) soyleBekleyen(); return; }
  ctx.resume().then(() => { if (bekleyenSes) soyleBekleyen(); }).catch(() => {});
  // Dokunuşa rağmen uyanmayan (takılı kalmış) motor, yine dokunuş içinde yenilensin.
  if (ctx.state === "interrupted") {
    try { ctx.close().catch(() => {}); } catch {}
    ttsCtx = null;
    kocSesHazirla();
  }
}
try {
  ["touchend", "click"].forEach((t) => document.addEventListener(t, dokunusUyandir, { capture: true, passive: true }));
} catch {}

async function sesVerisiCal(kayit) {
  kocSesHazirla();
  if (!ttsCtx || !(kayit?.b64 || kayit?.parcalar)) return false;
  if (!(await motorUyandi())) {
    bekleyenSes = { kayit, ts: Date.now() };
    showToast("🔊 Koçu duymak için ekrana bir kez dokun.", { duration: 5000 });
    return true;
  }
  bekleyenSes = null;
  let buf = null;
  if (kayit.parcalar) {
    buf = await parcalariBirlestir(kayit.parcalar);
    return bufferCal(buf);
  }
  const bin = atob(kayit.b64);
  if (bin.length < 4) return false;
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const riffMi = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;
  const kodluMu = riffMi || /wav|mpeg|mp3|ogg|mp4|aac/i.test(kayit.mime || "");
  if (kodluMu) {
    buf = await ttsCtx.decodeAudioData(bytes.buffer.slice(0));
  } else {
    const n = Math.floor(bytes.length / 2);
    if (!n) return false;
    const dv = new DataView(bytes.buffer);
    buf = ttsCtx.createBuffer(1, n, kayit.rate || 24000);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = dv.getInt16(i * 2, true) / 32768;
  }
  return bufferCal(buf);
}

// Hazır kayıt parçaları kısa bir nefesle tek cümle gibi çalar.
async function parcalariBirlestir(parcalar) {
  const l = await Promise.all(parcalar.map((p) => ttsCtx.decodeAudioData(p.slice(0))));
  if (l.length === 1) return l[0];
  const hiz = l[0].sampleRate || ttsCtx.sampleRate, ara = Math.round(hiz * 0.08);
  const buf = ttsCtx.createBuffer(1, l.reduce((t, b) => t + b.length + ara, 0), hiz);
  const ch = buf.getChannelData(0);
  let yer = 0;
  l.forEach((b) => { ch.set(b.getChannelData(0), yer); yer += b.length + ara; });
  return buf;
}

function bufferCal(buf) {
  if (!buf) return false;
  try { window.speechSynthesis?.cancel(); } catch {}
  try { if (aktifKaynak) { aktifKaynak.stop(); aktifKaynak.disconnect(); } } catch {}
  const src = ttsCtx.createBufferSource();
  const gain = ttsCtx.createGain();
  // Müzik kısılamadığı için koç sesi yükseltilir; sıkıştırıcı patlamayı önler.
  gain.gain.value = 2.4;
  const sikistir = ttsCtx.createDynamicsCompressor();
  sikistir.threshold.value = -10;
  sikistir.knee.value = 6;
  sikistir.ratio.value = 12;
  sikistir.attack.value = 0.003;
  sikistir.release.value = 0.2;
  const ayar = ttsCtx.createGain();
  ayar.gain.value = sesYuzde() / 100;
  src.buffer = buf;
  src.connect(gain);
  gain.connect(sikistir);
  sikistir.connect(ayar);
  ayar.connect(ttsCtx.destination);
  aktifKaynak = src;
  src.onended = () => { if (aktifKaynak === src) aktifKaynak = null; };
  src.start(0);
  return true;
}

function kisaZilCal() {
  try {
    kocSesHazirla();
    if (!ttsCtx) return;
    const now = ttsCtx.currentTime;
    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ttsCtx.createOscillator();
      const gain = ttsCtx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18 * sesYuzde() / 100, now + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.13);
      osc.connect(gain);
      gain.connect(ttsCtx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.14);
    });
  } catch {}
}

// ---- 2. Hibrit Erkek Koç Sesi (A: Gemini 3.8 TTS Charon -> B: Yalnız Cihaz Erkek Türkçe Cem -> C: kısa zil) ----
const temizle = (t) => String(t || "").replace(/[^\p{L}\p{N}\s.,!?:'%–-]/gu, "").replace(/\s+/g, " ").trim();

function ttsModelPuan(ad) {
  const s = String(ad || "").toLowerCase();
  if (s.includes("3.8-flash-lite-tts")) return 100;
  if (s.includes("3.8-flash-tts")) return 90;
  if (s.includes("3.1-flash-tts")) return 80;
  if (s.includes("2.5-flash-preview-tts")) return 70;
  if (s.includes("2.5-pro-preview-tts")) return 60;
  return 50;
}

async function ttsModelleriAl(key) {
  if (!ttsModelListesi) {
    try {
      const ham = localStorage.getItem(TTS_MODEL_CACHE_KEY);
      if (ham) {
        const parsed = JSON.parse(ham);
        if (parsed && Array.isArray(parsed.list) && parsed.list.length && Date.now() - (parsed.ts || 0) < 24 * 3600000) {
          ttsModelListesi = parsed.list;
        }
      }
    } catch {}
  }
  if (!ttsModelListesi && key && navigator.onLine) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 4000);
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}&pageSize=100`,
        { signal: ctrl.signal }
      );
      clearTimeout(t);
      if (r.ok) {
        const data = await r.json();
        const bulunan = (data?.models || [])
          .filter(m => /tts/i.test(m.name || "") && Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
          .map(m => String(m.name).replace(/^models\//, ""))
          .sort((a, b) => ttsModelPuan(b) - ttsModelPuan(a));
        if (bulunan.length) {
          ttsModelListesi = [...new Set([...bulunan, ...TTS_VARSAYILAN])];
          try { localStorage.setItem(TTS_MODEL_CACHE_KEY, JSON.stringify({ ts: Date.now(), list: ttsModelListesi })); } catch {}
        }
      }
    } catch {
      clearTimeout(t);
    }
  }
  const liste = ttsModelListesi?.length ? ttsModelListesi : TTS_VARSAYILAN;
  return aktifTtsModel ? [aktifTtsModel, ...liste.filter(m => m !== aktifTtsModel)] : liste;
}

function erkekSesSec() {
  const list = window.speechSynthesis?.getVoices?.() || [];
  const tr = list.filter(v => /^tr\b/i.test(v.lang || ""));
  const erkekler = tr.filter(v => /\b(cem|emre|ahmet|mehmet|kerem|tolga|murat|male|erkek)\b/i.test(v.name || ""));
  // Telefonun kadın sesi (Yelda) sporda istenmiyor: erkek ses yoksa konuşulmaz, kısa zil çalar.
  return erkekler.find(v => /enhanced|premium|siri|geliştirilmiş/i.test(v.name || "")) || erkekler[0] || null;
}

function cihazlaSoyle(metin) {
  const v = "speechSynthesis" in window ? erkekSesSec() : null;
  if (sonTtsHata && !yedekUyariGosterildi) {
    yedekUyariGosterildi = true;
    showToast(v ? `🔊 Koç telefonun sesiyle konuşuyor (${sonTtsHata}).` : `🔔 Koçun sesi şu an gelmedi (${sonTtsHata}), zil çalıyorum.`, { duration: 4000 });
  }
  if (!v) { kisaZilCal(); return; }
  // İki ses üst üste binmesin: çalan kayıt susar.
  try { if (aktifKaynak) aktifKaynak.stop(); } catch {}
  try {
    sesOturumAyarla();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(metin);
    u.lang = "tr-TR";
    u.voice = v;
    u.rate = 0.98;
    u.pitch = 0.96;
    u.volume = Math.min(1, sesYuzde() / 100);
    window.speechSynthesis.speak(u);
  } catch {}
}

export function kocSesModu() { return sesModu; }

export function kocSesDur() {
  aktifSesId++;
  bekleyenSes = null;
  try { if (aktifKaynak) { aktifKaynak.stop(); aktifKaynak.disconnect(); aktifKaynak = null; } } catch {}
  try { window.speechSynthesis?.cancel(); } catch {}
}

async function geminiTtsAl(metin) {
  const key = (state.config?.geminiKey || "").trim();
  if (!key) { sonTtsHata = "Gemini anahtarı yok"; return null; }
  if (!navigator.onLine) { sonTtsHata = "internet yok"; return null; }
  const k = metin.toLowerCase();
  if (sesOnbellek.has(k)) return sesOnbellek.get(k);
  if (bekleyenIstek.has(k)) return await bekleyenIstek.get(k);

  const istek = (async () => {
    const modeller = await ttsModelleriAl(key);
    const simdi = Date.now();
    const hazir = modeller.filter(m => (modelBekleme.get(m) || 0) <= simdi);
    const dene = hazir.length ? hazir : modeller;
    let sonKod = "";
    for (const model of dene) {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 7500);
      try {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: ctrl.signal,
            body: JSON.stringify({
              contents: [{ parts: [{ text: metin }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: TTS_VOICE } } }
              }
            })
          }
        );
        clearTimeout(t);
        if (!r.ok) {
          let errMsg = "";
          try { const err = await r.json(); errMsg = String(err?.error?.message || ""); } catch {}
          if (r.status === 429) {
            const gunlukMu = /PerDay|limit:\s*0/i.test(errMsg);
            modelBekleme.set(model, Date.now() + (gunlukMu ? 30 * 60000 : 65000));
            sonKod = gunlukMu ? `${model}: limit` : "dakika sınırı (429)";
            continue; // tek model 429 verirse diğer TTS modellerini hemen dene
          }
          if (r.status === 404 || r.status === 400) {
            modelBekleme.set(model, Date.now() + 30 * 60000);
          }
          sonKod = `HTTP ${r.status}`;
          continue;
        }
        kotaSay(TTS_KOTA_KEY);
        const data = await r.json();
        const part = (data?.candidates?.[0]?.content?.parts || []).find(p => p.inlineData?.data);
        if (!part?.inlineData?.data) { sonKod = "boş ses"; continue; }
        aktifTtsModel = model;
        modelBekleme.delete(model);
        sonTtsHata = "";
        yedekUyariGosterildi = false;
        const mime = String(part.inlineData.mimeType || "");
        const rateMatch = mime.match(/rate=(\d+)/);
        const kayit = { b64: part.inlineData.data, mime, rate: rateMatch ? Number(rateMatch[1]) : 24000 };
        if (sesOnbellek.size >= 60) sesOnbellek.delete(sesOnbellek.keys().next().value);
        sesOnbellek.set(k, kayit);
        return kayit;
      } catch (e) {
        clearTimeout(t);
        sonKod = e?.name === "AbortError" ? "zaman aşımı" : "bağlantı hatası";
      }
    }
    sonTtsHata = sonKod || "TTS yanıt vermedi";
    return null;
  })();

  bekleyenIstek.set(k, istek);
  try {
    return await istek;
  } finally {
    bekleyenIstek.delete(k);
  }
}

export function kocSesOnHazirla(text) {
  if (!state.spor?.coach?.ses) return;
  const metin = temizle(text);
  if (!metin) return;
  const key = (state.config?.geminiKey || "").trim();
  if (!key || !navigator.onLine) return;
  const k = metin.toLowerCase();
  if (sesOnbellek.has(k) || bekleyenIstek.has(k)) return;
  geminiTtsAl(metin).catch(() => {});
}

export async function kocSesCal(text) {
  const metin = temizle(text);
  if (!metin) return;
  const id = ++aktifSesId;
  kocSesHazirla();
  let kayit = await hazirSesBul(metin);
  if (id !== aktifSesId) return;
  if (!kayit) {
    // Geç gelen yapay zekâ sesi belleğe yazılır, aynı cümle sonra onunla söylenir.
    let sure = null;
    kayit = await Promise.race([geminiTtsAl(metin), new Promise((r) => { sure = setTimeout(() => r(null), erkekSesSec() ? CANLI_BEKLEME_MS : YEDEKSIZ_BEKLEME_MS); })]);
    clearTimeout(sure);
    if (id !== aktifSesId) return;
  }
  if (kayit) {
    sesModu = "gemini";
    try {
      if (await sesVerisiCal(kayit)) return;
    } catch (e) {
      sonTtsHata = "ses çözülemedi";
    }
  }
  if (id !== aktifSesId) return;
  sesModu = "cihaz";
  cihazlaSoyle(metin);
}

// ---- 3. Müzik Dostu Arka Plan (Apple Music'i durdurmaz; kilit ekranı gerçek Web Push ile gelir) ----
export function kocArkaPlanBaslat() {
  kocSesHazirla();
}

export function kocArkaPlanDurdur() {
  bekleyenSes = null;
  sesOturumAyarla();
}

export function kocKilitEkraniGuncelle() {
  // Apple Music'in "Şimdi Çalınıyor" kilit ekranı kartını ezmemek için MediaSession devralınmaz.
}

// ---- 4. Profile Bağımsız Dinlenme Deseni Öğrenimi ----
const ANA_RE = /bench|press|squat|deadlift|row|pulldown|pull-up|barfiks|hip thrust|leg press|dips|lunge|rdl|romanian/i;

function dinlenmeTuru(block, ex) {
  if (block?.type === "superset" || (block?.items?.length || 0) > 1) return "super";
  return ANA_RE.test(String(ex?.name || "")) ? "ana" : "izole";
}

function medyan(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

export function dinlenmeOgren(sess, block, ex, set) {
  if (!sess || !set?.done) return;
  const now = Date.now();
  const oncekiTs = Number(sess._sonSetTs) || 0;
  sess._sonSetTs = now;
  if (!oncekiTs) return;
  const araSn = (now - oncekiTs) / 1000;
  const tekrar = parseFloat(set.reps) || 10;
  const setSuresi = Math.min(75, Math.max(15, tekrar * 3.5));
  const gercek = Math.round((araSn - setSuresi) / 5) * 5;
  // Toplu işaretleme (<20sn) veya salonda uzun sohbet/ara (>300sn) öğrenmeye girmez.
  if (araSn < 25 || gercek < 20 || gercek > 300) return;

  if (!Array.isArray(sess.dinlenmeOlcum)) sess.dinlenmeOlcum = [];
  const tur = dinlenmeTuru(block, ex);
  sess.dinlenmeOlcum.push({ tur, sn: gercek });

  const c = ensureCoach();
  if (!c.restStats || typeof c.restStats !== "object") c.restStats = { ana: [], izole: [], super: [] };
  if (!Array.isArray(c.restStats[tur])) c.restStats[tur] = [];
  c.restStats[tur].push(gercek);
  if (c.restStats[tur].length > 14) c.restStats[tur] = c.restStats[tur].slice(-14);
}

export function ogrenilenDinlenme(block, ex, varsayilan) {
  const def = Math.max(30, Number(varsayilan) || 75);
  const tur = dinlenmeTuru(block, ex);
  const list = state.spor?.coach?.restStats?.[tur];
  if (!Array.isArray(list) || list.length < 4) return { sec: def, ogrenildi: false, tur };
  const med = medyan(list);
  const minS = Math.max(40, def - 30);
  const maxS = Math.min(210, def + 45);
  const hedef = Math.round(Math.max(minS, Math.min(maxS, med)) / 5) * 5;
  return { sec: hedef, ogrenildi: Math.abs(hedef - def) >= 5, tur, medyan: med };
}

export function dinlenmeOzet() {
  const rs = state.spor?.coach?.restStats || {};
  const parca = [];
  if ((rs.ana || []).length >= 4) parca.push(`Ana hareket: ~${medyan(rs.ana)} sn`);
  if ((rs.izole || []).length >= 4) parca.push(`İzole: ~${medyan(rs.izole)} sn`);
  if ((rs.super || []).length >= 4) parca.push(`Süperset: ~${medyan(rs.super)} sn`);
  return parca;
}

// ---- 5. Kapsamlı Antrenman Sonu Hipertrofi & Geçmiş Raporu ----
function sessVol(blocks) {
  return (blocks || []).reduce((t, b) => t + (b.items || []).reduce((a, it) => a + (it.sets || []).reduce((s, x) => {
    const kg = parseFloat(x.kg) || 0, reps = parseFloat(x.reps) || 0;
    return s + ((x.done || (kg && reps)) ? kg * reps : 0);
  }, 0), 0), 0);
}

export function kocRaporHtml(sess, mins, volumeKg, prs, kocNotes = []) {
  sonRaporSess = { sess, mins, volumeKg, prs };
  const hist = (state.spor?.history || []).filter(h => h && h.id !== sess.id && isStrengthEntry(h));
  const son4 = hist.slice(0, 4);
  const ortHacim = son4.length ? Math.round(son4.reduce((a, h) => a + (Number(h.volumeKg) || sessVol(h.blocks)), 0) / son4.length) : 0;
  const hacimFark = ortHacim > 0 ? Math.round(((volumeKg - ortHacim) / ortHacim) * 100) : null;

  // Hareket bazlı geçmiş kıyaslama (en dikkat çeken 4 hareket)
  const gelisim = [];
  (sess.blocks || []).forEach(b => (b.items || []).forEach(it => {
    const done = (it.sets || []).filter(s => s.done || (s.kg && s.reps));
    if (!done.length || isAssisted(it.name)) return;
    const bugun1RM = Math.max(0, ...done.map(s => calcEpley1RM(s.kg, s.reps)));
    const logs = getExerciseLogs(it.name, 5).filter(l => l.id !== sess.id);
    const onceki = logs[0];
    if (!onceki || !bugun1RM) return;
    const onceki1RM = Math.max(0, ...(onceki.sets || []).map(s => calcEpley1RM(s.kg, s.reps)));
    if (!onceki1RM) return;
    const fark = Math.round((bugun1RM - onceki1RM) * 10) / 10;
    gelisim.push({ ad: it.name, bugun: Math.round(bugun1RM), fark });
  }));
  gelisim.sort((a, b) => Math.abs(b.fark) - Math.abs(a.fark));

  // Bugün çalışılan kasların haftalık hipertrofi hacmi
  const bugunKaslar = new Set((sess.blocks || []).flatMap(b => (b.items || []).filter(it => (it.sets || []).some(s => s.done || (s.kg && s.reps))).map(it => muscleOf(it))));
  const kasHaritasi = getMuscleMap().filter(m => bugunKaslar.has(m.muscle));

  // Zorluk (RIR) ve dinlenme analizi
  const tumSetler = (sess.blocks || []).flatMap(b => (b.items || []).flatMap(it => (it.sets || []).filter(s => s.done || (s.kg && s.reps))));
  const kolay = tumSetler.filter(s => s.his === "kolay").length;
  const tam = tumSetler.filter(s => s.his === "tam").length;
  const zor = tumSetler.filter(s => s.his === "zor").length;
  const puanli = kolay + tam + zor;
  const olcumler = sess.dinlenmeOlcum || [];
  const ortDinlenme = olcumler.length ? Math.round(olcumler.reduce((a, x) => a + x.sn, 0) / olcumler.length) : 0;
  const ogrenilen = dinlenmeOzet();

  const phase = getPhase();
  const proteinTarget = Number(state.spor?.nutrition?.targets?.protein) || 0;
  const proteinLeft = Math.round(proteinTarget - getDayNutrition(todayISO()).totals.protein);

  const trendBadge = hacimFark === null
    ? ""
    : `<span class="koc-pill ${hacimFark >= 0 ? "iyi" : "uyari"}">${hacimFark >= 0 ? "▲" : "▼"} Son 4 ortalamasına göre ${hacimFark >= 0 ? "+" : ""}%${hacimFark} hacim</span>`;

  const kasBarHtml = kasHaritasi.length ? `
    <div class="koc-rapor-blok">
      <div class="koc-rapor-baslik">📈 Hipertrofi Haftalık Hacmi (Bugün Çalışılanlar)</div>
      ${kasHaritasi.map(m => {
        const yuzde = Math.min(100, Math.round((m.sets / Math.max(1, m.max)) * 100));
        const durum = m.sets >= m.min && m.sets <= m.max ? "Optimal" : m.sets < m.min ? `${m.min - m.sets} set daha iyi olur` : "Tavan üstü";
        const renk = m.sets >= m.min && m.sets <= m.max ? "#34d399" : m.sets < m.min ? "#fbbf24" : "#f87171";
        return `<div class="koc-kas-satir">
          <div class="koc-kas-ust"><b style="text-transform:capitalize;">${escapeHtml(m.muscle)}</b><span>${m.sets} / ${m.min}-${m.max} set • <em style="color:${renk};font-style:normal;">${durum}</em></span></div>
          <div class="koc-kas-bar"><i style="width:${yuzde}%;background:${renk};"></i></div>
        </div>`;
      }).join("")}
    </div>` : "";

  const gelisimHtml = gelisim.length ? `
    <div class="koc-rapor-blok">
      <div class="koc-rapor-baslik">⚡ Geçmişe Göre Güç İlerlemesi (Tahmini 1RM)</div>
      ${gelisim.slice(0, 4).map(g => `
        <div class="koc-satir">
          <span>${escapeHtml(g.ad)}</span>
          <b style="color:${g.fark > 0 ? "#6ee7b7" : g.fark < 0 ? "#fca5a5" : "#cbd5e1"};">${g.bugun} kg (${g.fark > 0 ? `+${g.fark}` : g.fark === 0 ? "sabit" : g.fark} kg)</b>
        </div>`).join("")}
    </div>` : "";

  const eforHtml = (puanli || ortDinlenme || ogrenilen.length) ? `
    <div class="koc-rapor-blok">
      <div class="koc-rapor-baslik">🧠 Zorlanma & Dinlenme Tempon (${escapeHtml(profileDisplayName())})</div>
      ${puanli ? `<div class="al-fs-13" style="margin-bottom:4px;">Efor dağılımı: <b>${kolay}</b> kolay · <b>${tam}</b> tam · <b>${zor}</b> zor${zor / puanli >= 0.6 ? " — <span style='color:#fca5a5;'>yüksek merkezi yorgunluk, uyku ve proteine yüklen.</span>" : ""}</div>` : ""}
      ${ortDinlenme ? `<div class="al-fs-13">Bugünkü ortalama dinlenmen: <b>${ortDinlenme} sn</b></div>` : ""}
      ${ogrenilen.length ? `<div class="muted al-fs-12" style="margin-top:3px;">Öğrendiğim profil tempon: ${escapeHtml(ogrenilen.join(" · "))}</div>` : ""}
    </div>` : "";

  const notlar = [...kocNotes];
  if (proteinTarget && proteinLeft >= 20 && !notlar.some(n => n.includes("protein"))) {
    notlar.push(`Bugün ${proteinLeft} g protein açığın kaldı — toparlanma için sıradaki öğünde kapat.`);
  }
  if (phase && !notlar.some(n => n.includes("hafta"))) {
    notlar.push(`${PHASES[phase.kind].label} (${phase.week}. hafta) • ${donemOlcu()}.`);
  }

  return `
    <div class="koc-rapor-kart">
      <div class="koc-rapor-ust">
        <span>🏆 Koç Jr Detaylı Raporu</span>
        ${trendBadge}
      </div>
      ${kasBarHtml}
      ${gelisimHtml}
      ${eforHtml}
      ${notlar.length ? `<div class="koc-rapor-blok">
        <div class="koc-rapor-baslik">🎯 Sıradaki Antrenman & Toparlanma</div>
        ${notlar.map(n => `<div class="al-fs-13" style="margin-bottom:3px;">• ${escapeHtml(n)}</div>`).join("")}
      </div>` : ""}
      <div id="kocDerinYorumAlani" style="margin-top:8px;">
        <button type="button" class="btn btn-xs btn-ghost" style="width:100%;border:1px solid rgba(129,140,248,0.35);" onclick="kocDerinYorum()">🤖 Koç'tan Geçmişe Dayalı Derin Yorum Al</button>
      </div>
    </div>`;
}

export async function kocDerinYorum() {
  const alan = document.getElementById("kocDerinYorumAlani");
  if (!alan || !sonRaporSess) return;
  const { sess, mins, volumeKg, prs } = sonRaporSess;
  alan.innerHTML = `<div class="muted al-fs-12" style="padding:6px 0;">⏳ Koç Jr geçmiş antrenmanlarınla bugünü kıyaslıyor...</div>`;
  try {
    const kaslar = getMuscleMap().map(m => `${m.muscle}: ${m.sets}/${m.min}-${m.max}`).join(", ");
    const bugun = (sess.blocks || []).flatMap(b => b.items || []).map(it => {
      const s = (it.sets || []).filter(x => x.done || (x.kg && x.reps)).map(x => `${x.kg || 0}×${x.reps || 0}${x.his ? `(${x.his})` : ""}`).join(",");
      return s ? `${it.name}: ${s}` : "";
    }).filter(Boolean).join(" | ");
    const gecmis = (state.spor?.history || []).filter(h => h.id !== sess.id && isStrengthEntry(h)).slice(0, 5)
      .map(h => `${h.date} ${h.title}: ${h.volumeKg || 0}kg, ${h.durationMin || 0}dk`).join("; ");
    const istem = `Sen Koç Jr, samimi ve bilim tabanlı erkek hipertrofi antrenörüsün. ${profileDisplayName()} az önce antrenmanını bitirdi.
BUGÜN: ${sess.title}, ${mins} dk, toplam hacim ${volumeKg} kg${prs.length ? `, PR: ${prs.join(", ")}` : ""}. Hareketler: ${bugun}
SON 7 GÜN KAS HACMİ: ${kaslar}
ÖNCEKİ ANTRENMANLAR: ${gecmis || "ilk kayıt"}
3 kısa maddeyle (toplam en çok 75 kelime) doğrudan, insansı değerlendir: 1) Hipertrofi/ilerleme durumu, 2) Dikkat çeken tek nokta, 3) Bir sonraki seans için net hedef. Giriş cümlesi ve klişe övgü yok.`;
    const cevap = await callGemini(istem, false, { preferLite: true, maxOutputTokens: 320, temperature: 0.5 });
    alan.innerHTML = `<div class="koc-ai-yorum">${escapeHtml(cevap).replace(/\n/g, "<br>")}</div>`;
  } catch {
    alan.innerHTML = `<div class="muted al-fs-12">Derin yorum şu an alınamadı, yukarıdaki veri raporu güncel.</div>`;
  }
}

// ---- 6. Akıllı Antrenman Sonu Soğuma & Mobilite Planı ----
const MOBILITE_HAVUZU = {
  nefes: { ad: "90/90 Diyafram Nefesi", sure: 45, talimat: "Sırt üstü uzan, bacakları sehpaya koy. 4 sn burundan al, 6 sn ağızdan yavaşça ver; nabzı düşür." },
  "göğüs": [
    { ad: "Kapı / Direk Göğüs Açma", sure: 45, talimat: "Ön kolunu direğe yasla, gövdeni ters yöne hafifçe çevir. Göğüs önü açılsın, omuz öne düşmesin." },
    { ad: "Torasik Open Book (Sırt Açma)", sure: 45, talimat: "Yan yat, üst diz yerde sabit. Üst kolunu yay çizerek karşıya aç, nefes verirken göğsünü rahatlat." }
  ],
  "sırt": [
    { ad: "Child's Pose Lat Esnetme", sure: 45, talimat: "Dizlerin üzerinde öne uzan, kollarını hafif sağa sonra sola yürüt; koltuk altından bele kadar kanatların uzasın." },
    { ad: "Kedi-İnek Omurga Mobilitesi", sure: 40, talimat: "Dört ayak üstünde nefes alırken göğsü aç, verirken sırtı yuvarla. Yavaş ve akıcı 8-10 tekrar." }
  ],
  omuz: [
    { ad: "Duvar Meleği (Omuz Mobilitesi)", sure: 45, talimat: "Sırt ve kolların arkası duvara değsin. Kollarını yavaşça yukarı kaydırıp indir, belini duvardan ayırma." },
    { ad: "Çapraz Kol Arka Omuz Esnetme", sure: 40, talimat: "Bir kolunu göğsünün önünden geçir, diğer elinle dirsek üstünden hafifçe çek. Omuz aşağıda kalsın." }
  ],
  "arka omuz": [
    { ad: "Thread the Needle (İğne İplik)", sure: 45, talimat: "Dört ayak pozisyonunda bir kolunu diğerinin altından uzatıp omzunu yere yaklaştır. Arka omuz ve kürek arası gevşesin." }
  ],
  biceps: [
    { ad: "Duvar Biceps & Ön Kol Açma", sure: 40, talimat: "Avuç için geriye bakacak şekilde elini duvara koy, gövdeni hafifçe ters yöne çevir. Biceps ve ön kol açılsın." }
  ],
  triceps: [
    { ad: "Baş Üstü Triceps Esnetme", sure: 40, talimat: "Bir elini sırtının ortasına koy, diğer elinle dirseğinden nazikçe aşağı it. Kaburgalar dışa taşmasın." }
  ],
  bacak: [
    { ad: "90/90 Kalça & Quad Açma", sure: 50, talimat: "İki dizin de 90° açıda yerde otur. Gövde dik öne eğil, ardından iki yana kontrollü geç." },
    { ad: "Ayakta / Yerde Hamstring Esnetme", sure: 45, talimat: "Topuğu öne uzat, sırtı düz tutarak kalçadan öne katlan. Diz arkasını zorlamadan gerilmeyi hisset." }
  ],
  "kalça": [
    { ad: "Güvercin / Figure-4 Kalça Esnetme", sure: 50, talimat: "Sırt üstü bir bileğini diğer dizinin üstüne koy, alttaki bacağı göğsüne çek. Kalça derinlemesine açılsın." }
  ],
  genel: [
    { ad: "Omuz Çevirme & Boyun Gevşetme", sure: 40, talimat: "Omuzları geriye doğru büyük dairelerle indir, başını sağa-sola nazikçe yatırıp nefes ver." }
  ]
};

export function sogumaPlaniOlustur(sess) {
  const skor = {};
  const setSay = {};
  let zorSay = 0, topSet = 0;
  const agri = new Set(sess?.adapt?.pain || []);

  (sess?.blocks || []).forEach(b => (b.items || []).forEach(it => {
    const done = (it.sets || []).filter(s => s.done || (s.kg && s.reps));
    if (!done.length) return;
    const kas = muscleOf(it) || "genel";
    let agirlik = 0;
    done.forEach(s => {
      topSet++;
      const carp = s.his === "zor" ? 1.55 : s.his === "kolay" ? 0.8 : 1.1;
      if (s.his === "zor") zorSay++;
      agirlik += carp;
    });
    skor[kas] = (skor[kas] || 0) + agirlik;
    setSay[kas] = (setSay[kas] || 0) + done.length;
  }));

  const sirali = Object.entries(skor).sort((a, b) => b[1] - a[1]);
  const plan = [];
  const yuksekZorluk = topSet >= 8 && (zorSay >= 3 || zorSay / Math.max(1, topSet) >= 0.35);

  // 1) Nabız ve sinir sistemini indirmek için başlangıç nefesi
  plan.push({
    ...MOBILITE_HAVUZU.nefes,
    sure: yuksekZorluk ? 60 : 45,
    neden: yuksekZorluk ? `Bugün ${zorSay} zor set attın — sinir sistemini ve nabzı indirir.` : "Antrenmandan toparlanma moduna yumuşak geçiş."
  });

  // 2) En çok yük binen kas gruplarına göre akıllı seçim
  for (const [kas, puan] of sirali) {
    if (plan.length >= 5) break;
    const havuz = MOBILITE_HAVUZU[kas] || MOBILITE_HAVUZU.genel;
    const secilen = havuz[0];
    if (!secilen || plan.some(p => p.ad === secilen.ad)) continue;
    // Ağrı varsa süreyi nazik tut, yüksek zorlanmada süreyi uzat
    const ek = puan >= 6 ? 15 : 0;
    const sure = agri.size ? Math.min(40, secilen.sure) : secilen.sure + ek;
    plan.push({
      ...secilen,
      sure,
      neden: `${setSay[kas]} set ${kas} çalıştın${puan >= 6 ? " (yüksek yük)" : ""} — gerginliği alır.`
    });
    // En ağır çalışan ilk kasa 2. mobilite hareketi ekle
    if (sirali[0]?.[0] === kas && havuz[1] && puan >= 5 && plan.length < 5) {
      plan.push({
        ...havuz[1],
        sure: havuz[1].sure + (yuksekZorluk ? 10 : 0),
        neden: `Günün ana bölgesi (${kas}) için ek eklem açıcı.`
      });
    }
  }

  if (plan.length < 4) {
    plan.push({ ...MOBILITE_HAVUZU.genel[0], neden: "Üst gövdeyi rahatlatır ve kapanışı dengeler." });
  }
  const toplamDk = Math.max(3, Math.round(plan.reduce((a, x) => a + x.sure, 0) / 60));
  return { adimlar: plan, toplamDk };
}

let sogumaDurum = null; // { adimlar, idx, kalan, timer }

export function sogumaKartHtml(sess) {
  const plan = sogumaPlaniOlustur(sess);
  sogumaDurum = { adimlar: plan.adimlar, idx: -1, kalan: 0, timer: null };
  return `
    <div id="kocSogumaKart" class="koc-soguma-kart">
      <div class="row" style="margin-bottom:6px;">
        <div>
          <div style="font-weight:800;font-size:14.5px;color:#6ee7b7;">🧘 Sana Özel Soğuma & Mobilite</div>
          <div class="muted al-fs-12">Bugünkü hareket ve zorlanmana göre kurgulandı • ~${plan.toplamDk} dk (${plan.adimlar.length} hareket)</div>
        </div>
      </div>
      <div id="kocSogumaGovde">
        ${plan.adimlar.map((a, i) => `
          <div class="koc-soguma-satir">
            <span class="koc-soguma-no">${i + 1}</span>
            <div style="flex:1;min-width:0;">
              <div style="font-weight:700;font-size:13px;">${escapeHtml(a.ad)} <span class="muted">(${a.sure} sn)</span></div>
              <div class="muted al-fs-12">${escapeHtml(a.neden)}</div>
            </div>
          </div>`).join("")}
        <button type="button" class="btn btn-green" style="width:100%;margin-top:8px;" onclick="kocSogumaBaslat()">▶️ Koçla Soğumayı Başlat</button>
      </div>
    </div>`;
}

function sogumaCiz() {
  const el = document.getElementById("kocSogumaGovde");
  if (!el || !sogumaDurum) return;
  const { adimlar, idx, kalan } = sogumaDurum;
  if (idx >= adimlar.length) {
    el.innerHTML = `<div style="text-align:center;padding:10px 4px;">
      <div style="font-size:24px;margin-bottom:4px;">✅</div>
      <div style="font-weight:700;color:#6ee7b7;">Soğuma tamamlandı! Eline sağlık.</div>
      <div class="muted al-fs-12" style="margin-top:2px;">Kasların toparlanmaya hazır, bol su içmeyi unutma.</div>
    </div>`;
    return;
  }
  const a = adimlar[idx];
  const pct = Math.max(0, Math.min(100, Math.round(((a.sure - kalan) / Math.max(1, a.sure)) * 100)));
  el.innerHTML = `
    <div class="koc-soguma-aktif">
      <div class="row" style="margin-bottom:4px;">
        <span class="muted al-fs-12">Hareket ${idx + 1}/${adimlar.length}</span>
        <b style="font-size:20px;color:#6ee7b7;font-variant-numeric:tabular-nums;">${kalan} sn</b>
      </div>
      <div style="font-weight:800;font-size:15px;margin-bottom:4px;">${escapeHtml(a.ad)}</div>
      <div class="al-fs-13" style="line-height:1.45;margin-bottom:6px;">${escapeHtml(a.talimat)}</div>
      <div class="muted al-fs-12" style="margin-bottom:8px;">💡 ${escapeHtml(a.neden)}</div>
      <div class="koc-kas-bar" style="margin-bottom:10px;"><i style="width:${pct}%;background:#34d399;"></i></div>
      <div class="row" style="gap:6px;">
        <button type="button" class="btn btn-xs btn-ghost" style="flex:1;" onclick="kocSogumaEkle(15)">+15 sn</button>
        <button type="button" class="btn btn-xs btn-purple" style="flex:1;" onclick="kocSogumaAdim(${idx + 1})">${idx + 1 < adimlar.length ? "Sonraki ›" : "Bitir ✓"}</button>
        <button type="button" class="btn btn-xs btn-ghost" onclick="kocSogumaDurdur()">Kapat</button>
      </div>
    </div>`;
}

export function kocSogumaBaslat() {
  if (!sogumaDurum?.adimlar?.length) return;
  kocArkaPlanBaslat();
  kocSogumaAdim(0);
}

export function kocSogumaAdim(yeniIdx) {
  if (!sogumaDurum) return;
  clearInterval(sogumaDurum.timer);
  sogumaDurum.idx = yeniIdx;
  if (yeniIdx >= sogumaDurum.adimlar.length) {
    sogumaDurum.timer = null;
    sogumaCiz();
    if (state.spor?.coach?.ses) kocSesCal("Soğuma bitti, harika iş çıkardın. Bol su iç ve güzel dinlen.");
    kocArkaPlanDurdur();
    return;
  }
  const a = sogumaDurum.adimlar[yeniIdx];
  sogumaDurum.kalan = a.sure;
  sogumaCiz();
  if (state.spor?.coach?.ses) {
    kocSesCal(`${yeniIdx === 0 ? "Soğumaya başlıyoruz. " : "Sıradaki hareket: "}${a.ad}. ${a.sure} saniye. ${a.talimat}`);
  }
  sogumaDurum.timer = setInterval(() => {
    if (!sogumaDurum) return;
    sogumaDurum.kalan--;
    if (sogumaDurum.kalan <= 0) {
      kocSogumaAdim(sogumaDurum.idx + 1);
      return;
    }
    if (sogumaDurum.kalan === 5 && state.spor?.coach?.ses) kocSesCal("Son 5 saniye, derin bir nefes ver.");
    sogumaCiz();
  }, 1000);
}

export function kocSogumaEkle(sn = 15) {
  if (!sogumaDurum || sogumaDurum.idx < 0) return;
  sogumaDurum.kalan += sn;
  sogumaCiz();
}

export function kocSogumaDurdur() {
  if (sogumaDurum?.timer) clearInterval(sogumaDurum.timer);
  sogumaDurum = null;
  kocSesDur();
  kocArkaPlanDurdur();
}
