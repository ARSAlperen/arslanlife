// Uygulama taraması: tek dokunuşla bütün ekranları, sekmeleri ve panelleri çizer, düğmelerin işlevlerini ve bağlı servisleri yoklar.
// Hiçbir düğmeye basmaz. Tarama boyunca yapay zekâ, arama, bildirim ve cihaz istekleri dışarı çıkmaz; çizimin değiştirdiği kayıt geri alınır.
import { state, saveLocal, escapeHtml } from "./state.js?v=9.17.0";
import { parseFirebaseConfig, estimateCloudDocSizes, pushPersonalToCloud, pushSharedToCloud, radarOku } from "./firebase.js?v=9.17.0";
import { extractJsonObject } from "./gemini.js?v=9.17.0";
import { hataPaneli, recordAppError, renderErrorLogModal, taramaHatasiKapat } from "./diagnostics.js?v=9.17.0";
import { EK_KUTU, EK_PANEL } from "./panel.js?v=9.17.0";
import { evPanelleri } from "./anaekran.js?v=9.17.0";
import { ISLER } from "./jarvis-is.js?v=9.17.0";
import { showToast } from "./ui.js?v=9.17.0";

const EKRAN = { home: "Ana ekran", jarvis: "JARVIS", spor: "Spor", beslenme: "Beslenme", vucut: "Vücut", akis: "Akış", film: "Film", mekan: "Mekân", liste: "Görevler", muzik: "Müzik", seyahat: "Seyahat", akilliev: "Akıllı ev", ev: "Ev", etkinlik: "Gişe", takvim: "Takvim", ikimiz: "İkimiz", hepsi: "Hepsi", kitap: "Kitap", hava: "Hava", ps5: "PS5" };
// Yalnız ekran içinde gezdiren sekme düğmeleri; başka hiçbir düğme çalıştırılmaz.
const SEKME = /^(set(?:Spor|Vucut|Film|Mekan|Muzik|Seyahat|Ev|Etkinlik|Ikimiz|Kitap|Ps5|SmartHome|Kisisel)(?:Sub)?Tab|setListMode)\('([\w-]+)'\)$/;
// Bir gün ya da kayıt seçilince açılan pencereler; seçim olmadan boş gelmeleri hata değildir.
const SECIMLI = new Set(["dolapgun", "birlesim"]);
const KAPALI = "tarama-kapali", HIZ = "arslanlife_hiz", KORU = new Set(["arslanlife_state", "arslanlife_error_log", "arslanlife_kucuk_hata", HIZ]);
const sozTemiz = (e) => (window.__arslanTemiz || String)(e?.message || String(e));
const bekle = (ms) => new Promise(r => setTimeout(r, ms));
let araclar = null, durum = null; // { surer, adim, yuzde, sonuc: [{ ad, d: "ok"|"hata"|"bilgi", m }], bitis }
export function taramaKur(a) { araclar = a; }

// ---- çizim yoklaması ----
const BOZUK = [[/(^|[\s>:(])undefined([\s<.,)]|$)/, "undefined"], [/(^|[\s>:(₺%])NaN([\s<.,)%₺]|$)/, "NaN"], [/\[object \w+\]/, "[object Object]"], [/Invalid Date/, "Invalid Date"]];
// Yazının kendisi kayda geçmez, yalnız bozuk sözcüğün adı geçer: günlüğü eş de görür.
const bozukSoz = (metin) => BOZUK.find(([r]) => r.test(metin))?.[1] || "";
const SOZCUK = new Set(["if", "for", "while", "switch", "return", "function", "typeof", "catch", "void", "new"]);
export function islevAdlari(kok) {
  const ad = new Set();
  kok.querySelectorAll("*").forEach(e => [...e.attributes].forEach(a => {
    if (!a.name.startsWith("on") || !a.value) return;
    const kod = a.value.replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g, "''");
    for (const [, n] of kod.matchAll(/(?<![\w$.])(?:window\.)?([A-Za-z_$][\w$]*)\s*\(/g)) if (!SOZCUK.has(n)) ad.add(n);
  }));
  return ad;
}

// Çizim sırasında değişen kayıtlar (okundu işareti gibi) eski haline döner; o arada buluttan gelen değişikliğe dokunulmaz.
function izsiz(f) {
  const kok = [state, state.shared].map(o => [o, Object.fromEntries(Object.entries(o).filter(([k]) => !(o === state && k === "shared")).map(([k, v]) => [k, JSON.stringify(v)]))]);
  window.__arslanTarama.ciziyor = true;
  try { return f(); } finally {
    window.__arslanTarama.ciziyor = false;
    kok.forEach(([o, eski]) => {
      Object.keys(o).forEach(k => { if (!(k in eski) && !(o === state && k === "shared")) delete o[k]; });
      Object.entries(eski).forEach(([k, v]) => { if (JSON.stringify(o[k]) !== v) o[k] = v === undefined ? undefined : JSON.parse(v); });
    });
  }
}

function kapat() {
  const eski = { fetch: window.fetch, WebSocket: window.WebSocket, cal: HTMLMediaElement.prototype.play, depo: {} };
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!KORU.has(k)) eski.depo[k] = localStorage.getItem(k); }
  window.fetch = (u, o = {}) => {
    const yer = String(u?.url || u), yol = String(o.method || u?.method || "GET").toUpperCase();
    const bulut = /(firestore|identitytoolkit|securetoken)\.googleapis\.com/.test(yer);
    if (!bulut && (yol !== "GET" || /generativelanguage|tavily|ntfy/.test(yer))) return Promise.reject(new Error(KAPALI));
    return eski.fetch.call(window, u, o);
  };
  window.WebSocket = function () { throw new Error(KAPALI); };
  HTMLMediaElement.prototype.play = () => Promise.resolve(); // tarama ses çıkarmaz; çalmakta olan sürer
  return eski;
}
function ac(eski) {
  window.fetch = eski.fetch;
  window.WebSocket = eski.WebSocket;
  HTMLMediaElement.prototype.play = eski.cal;
  // "Bugün denendi" gibi işaretler taramadan önceki haline döner.
  Object.keys(localStorage).forEach(k => { if (!KORU.has(k) && !(k in eski.depo)) localStorage.removeItem(k); });
  Object.entries(eski.depo).forEach(([k, v]) => { try { if (localStorage.getItem(k) !== v) localStorage.setItem(k, v); } catch {} });
}

// ---- servis ve işlev yoklamaları: "" iyi, "?…" bilgi, başka yazı hata ----
const yas = (t) => (Date.now() - new Date(t).getTime()) / 3600000;
const dosya = async (f, ad, alan, saat) => {
  const r = await f(`data/${ad}?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) return `Dosya açılmadı (${r.status})`;
  const t = alan ? (await r.json())?.[alan] : (await r.json(), 0), s = t ? yas(t) : 0;
  return s > saat ? `${s < 48 ? `${Math.round(s)} saattir` : `${Math.round(s / 24)} gündür`} yenilenmedi` : "";
};
const YOKLA = [
  ["Telefona kaydetme", () => { const k = "arslanlife_tarama_dene"; localStorage.setItem(k, "1"); const o = localStorage.getItem(k); localStorage.removeItem(k); return o === "1" ? "" : "Yazılan okunamadı"; }],
  ["Bulut bağlantısı", async () => {
    if (!(state.config.firebaseRaw || "").trim()) return "?Bu telefonda bulut kurulu değil";
    if (parseFirebaseConfig(state.config.firebaseRaw).error) return "Bulut ayarı okunamıyor";
    const c = document.getElementById("syncDot")?.classList;
    if (c?.contains("error")) return "Bulut hata veriyor";
    if (!c?.contains("online")) return "?Bulut henüz bağlanmadı";
    await radarOku("tarama");
    return "";
  }],
  ["Bulut kaydının boyu", () => { const b = estimateCloudDocSizes(), k = Math.max(b.ortak, b.kisisel); return k > 850 ? `Kayıt ${k} KB, sınır ${b.sinir} KB` : ""; }],
  ["Yapay zekâ anahtarı", async (f) => {
    const k = (state.config.geminiKey || "").trim();
    if (!k) return "?Bu telefonda anahtar yok";
    const r = await f(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(k)}`); // yalnız listeyi okur, kotadan yemez
    return r.ok ? "" : r.status === 429 ? "?Şu an yoğun, birazdan düzelir" : `Google anahtarı kabul etmedi (${r.status})`;
  }],
  ["Hava durumu", async (f) => { const r = await f("https://api.open-meteo.com/v1/forecast?latitude=39.9&longitude=32.8&current=temperature_2m"); return r.ok ? "" : `Hava servisi yanıt vermedi (${r.status})`; }],
  ["Akış haberleri", (f) => dosya(f, "feed.json", "updatedAt", 30)],
  ["Etkinlik listesi", (f) => dosya(f, "gise.json", "t", 48)],
  ["Maç fikstürü", (f) => dosya(f, "fikstur.json", "guncel", 72)],
  ["PS5 fiyatları", (f) => dosya(f, "ps5-prices.json", "", 0)],
  ["PS Plus listesi", (f) => dosya(f, "ps-plus.json", "updatedAt", 72)],
  ["Yapay zekâ cevabını okuma", () => (extractJsonObject('```json\n{"a":[1,2]}\n```')?.a?.[1] === 2 ? "" : "Cevap çözülemedi")],
  ["Fotoğraf hazırlama", () => { const c = document.createElement("canvas"); c.width = c.height = 8; c.getContext("2d").fillRect(0, 0, 8, 8); return c.toDataURL("image/jpeg", 0.7).startsWith("data:image/jpeg") ? "" : "Fotoğraf küçültülemiyor"; }],
  ["JARVIS'in işleri", () => { const b = Object.entries(ISLER).filter(([, i]) => typeof i?.yap !== "function" || !i.tarif).map(([k]) => k); return b.length ? `Eksik iş: ${b.slice(0, 5).join(", ")}` : ""; }],
  ["Mikrofon", () => (navigator.mediaDevices?.getUserMedia ? "" : "?Bu tarayıcı mikrofona izin vermiyor")],
  ["Ses çalma", () => (window.AudioContext || window.webkitAudioContext ? "" : "Ses motoru yok")],
  ["Bildirim izni", () => (!("Notification" in window) ? "?Bu tarayıcıda bildirim yok" : Notification.permission === "denied" ? "?Telefon ayarlarından kapatılmış" : "")],
  ["Çevrimdışı açılış", async () => { if (!("serviceWorker" in navigator)) return "?Bu tarayıcı desteklemiyor"; return (await navigator.serviceWorker.getRegistration()) ? "" : "?Henüz kurulmadı, bir dahaki açılışta kurulur"; }]
];
async function yokla([ad, f], ag) {
  const sinir = Symbol("sınır");
  try {
    const r = await Promise.race([f(ag), bekle(9000).then(() => sinir)]);
    if (r === sinir) return { ad, d: navigator.onLine === false ? "bilgi" : "hata", m: "Dokuz saniyede yanıt gelmedi" };
    return !r ? { ad, d: "ok", m: "" } : r[0] === "?" ? { ad, d: "bilgi", m: r.slice(1) } : { ad, d: "hata", m: r };
  } catch (e) {
    const ag2 = /fetch|load failed|network/i.test(String(e?.message));
    return { ad, d: navigator.onLine === false && ag2 ? "bilgi" : "hata", m: navigator.onLine === false && ag2 ? "İnternet yokken denenemedi" : ag2 ? "Ulaşılamadı" : sozTemiz(e) };
  }
}

// ---- tarama ----
function goster(adim, yuzde) { Object.assign(durum, { adim, yuzde }); const a = document.getElementById("trAdim"), c = document.getElementById("trCubuk"); if (a) a.textContent = adim; if (c) c.style.width = `${yuzde}%`; }
export async function uygulamaTara() {
  if (durum?.surer || !araclar) return;
  const bas = araclar.ekran(), y = window.scrollY, sonuc = [], islev = new Set(), yakalanan = [];
  durum = { surer: true, adim: "Başlıyor…", yuzde: 1, sonuc: [] };
  renderErrorLogModal();
  let simdi = "Uygulama";
  window.__arslanTarama = { bekleyen: new Set(), hata: (e) => { if (!String(e.message).includes(KAPALI)) yakalanan.push({ ad: simdi, d: "hata", m: e.message, yer: e.location, iz: e.stack }); } };
  const eski = kapat();
  const dene = (ad, f) => {
    simdi = ad;
    const t = performance.now();
    try {
      const b = izsiz(f) || "";
      sonuc.push({ ad, ms: performance.now() - t, d: b ? "hata" : "ok", m: b });
    } catch (e) { sonuc.push({ ad, ms: performance.now() - t, d: "hata", m: sozTemiz(e), iz: e?.stack }); }
  };
  const kutuBak = (k) => {
    if (!k) return "Ekranın yeri bulunamadı";
    islevAdlari(k).forEach(n => islev.add(n));
    const b = bozukSoz(k.innerText || k.textContent || "");
    return b ? `Ekranda "${b}" yazıyor` : k.innerHTML.trim().length < 40 ? "Boş geldi" : "";
  };
  try {
    const ekranlar = Object.keys(EKRAN).filter(k => document.getElementById(`view-${k}`) && (k !== "ps5" || araclar.ps5()));
    for (const [i, k] of ekranlar.entries()) {
      goster(`${EKRAN[k]} açılıyor`, 2 + Math.round(48 * i / ekranlar.length));
      const kap = () => document.getElementById(`view-${k}`);
      // Akış gösterilmeden çizilir; yoksa kartlar okunmuş sayılır.
      dene(EKRAN[k], () => { if (k !== "akis") araclar.goster(k); araclar.ciz(k); return kutuBak(kap()); });
      const ilk = sonuc.at(-1).m; // ekranın her sekmesinde yineleyen kusur bir kez yazılır
      const sekme = [...new Map([...(kap()?.querySelectorAll("[onclick]") || [])].map(b => [b.getAttribute("onclick").trim(), b]).filter(([o]) => SEKME.test(o)))];
      const acik = sekme.find(([, b]) => /(^|\s)(active|sec|secili|acik|btn-purple)(\s|$)/.test(b.className) || b.getAttribute("aria-selected") === "true")?.[0];
      const gec = (o) => { const [, f, a] = o.match(SEKME); window[f](a); };
      for (const [o, b] of sekme) { const s = (b.textContent || "").replace(/[^\p{L}\p{N} ]/gu, "").trim(); dene(`${EKRAN[k]} > ${s && s.length < 17 ? s : o.match(SEKME)[2]}`, () => { gec(o); const m = kutuBak(kap()); return m === ilk ? "" : m; }); }
      if (acik) try { izsiz(() => gec(acik)); } catch {}
      await bekle(30);
    }
    const paneller = { ...evPanelleri(), ...EK_PANEL }, adlar = Object.keys(paneller).filter(k => !SECIMLI.has(k));
    for (const [i, k] of adlar.entries()) {
      if (i % 8 === 0) { goster(`Alt pencereler (${i + 1}/${adlar.length})`, 50 + Math.round(20 * i / adlar.length)); await bekle(10); }
      dene(`Alt pencere: ${k}`, () => { const p = paneller[k](), d = document.createElement("div"); d.innerHTML = `${p?.ad || ""}${p?.ic || ""}`.replace(/<(img|audio|video|iframe|source)\b/gi, "<i data-$1"); islevAdlari(d).forEach(n => islev.add(n)); return !p?.ad || !p.ic ? "Boş geldi" : bozukSoz(d.textContent) ? `Pencerede "${bozukSoz(d.textContent)}" yazıyor` : ""; });
    }
    Object.keys(EK_KUTU).forEach(k => dene(`Kutu: ${k}`, () => (EK_KUTU[k]()?.[1] ? "" : "Boş geldi")));
    goster("Düğmeler yoklanıyor", 72);
    islevAdlari(document.body).forEach(n => islev.add(n));
    const kayip = [...islev].filter(n => typeof window[n] !== "function");
    kayip.forEach(n => sonuc.push({ ad: `Düğme: ${n}`, d: "hata", m: "Basınca hiçbir şey olmaz, işlevi yok" }));
    sonuc.push({ ad: `${islev.size - kayip.length} düğme işlevi`, tur: "islev", say: islev.size, d: "ok", m: "" });
    goster("Bağlantılar deneniyor", 78);
    let n = 0;
    sonuc.push(...await Promise.all(YOKLA.map(x => yokla(x, eski.fetch.bind(window)).then(r => { goster("Bağlantılar deneniyor", 78 + Math.round(20 * ++n / YOKLA.length)); return { ...r, servis: true }; }))));
  } catch (e) { sonuc.push({ ad: simdi, d: "hata", m: e?.message || String(e), iz: e?.stack }); }
  finally {
    ac(eski);
    const kalan = window.__arslanTarama.bekleyen;
    window.__arslanTarama = null;
    try { araclar.goster(bas); araclar.ciz(bas); window.scrollTo({ top: y, behavior: "instant" }); } catch (e) { console.warn("Tarama dönüşü:", e?.message); }
    saveLocal();
    if (kalan.has("ortak")) pushSharedToCloud();
    if (kalan.has("kisisel")) pushPersonalToCloud();
  }
  const gorulen = new Set(), hatalar = [...sonuc.filter(x => x.d === "hata"), ...yakalanan].filter(x => { const a = `${x.ad}|${x.m}`; return !gorulen.has(a) && gorulen.add(a); });
  taramaHatasiKapat(hatalar.map(x => `${x.ad}: ${x.m}`)); // bu kez geçen eski tarama hataları listeden düşer
  hatalar.slice(0, 15).forEach(x => recordAppError("tarama", { message: `${x.ad}: ${x.m}`, stack: x.iz || "" }, false, { yer: x.yer || "", ekran: x.ad }));
  durum = { surer: false, bitis: Date.now(), hatalar, bilgi: sonuc.filter(x => x.d === "bilgi"), cizim: sonuc.filter(x => x.ms != null).length, islev: sonuc.find(x => x.tur === "islev")?.say || 0, servis: sonuc.filter(x => x.servis).length, yavas: sonuc.filter(x => x.ms > 120).sort((a, b) => b.ms - a.ms).slice(0, 3).map(x => [x.ad, Math.round(x.ms)]) };
  renderErrorLogModal();
  return durum;
}

// ---- hız göstergesi ----
const hizOku = () => { try { const l = JSON.parse(localStorage.getItem(HIZ)); return Array.isArray(l) ? l : []; } catch { return []; } };
const hizYaz = (k) => { try { localStorage.setItem(HIZ, JSON.stringify([...hizOku(), k].slice(-400))); } catch {} };
export function hizAcilis() { hizYaz({ t: Date.now(), e: "acilis", ms: Math.round(performance.now()) }); }
export function hizOlc(ekran, bas) {
  if (window.__arslanTarama || document.hidden) return;
  requestAnimationFrame(() => setTimeout(() => { if (!document.hidden) hizYaz({ t: Date.now(), e: ekran, ms: Math.round(performance.now() - bas) }); }));
}
const orta = (l) => { const s = l.map(x => x.ms).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const GUN = 86400000, KB = (s) => Math.round(s * 2 / 1024); // iPhone yazıyı harf başına iki bayt tutar
// Silinince kendiliğinden yeniden inen kopyalar. Kayıt, ayar ve park fotoğrafı bu listeye girmez.
const KOPYA = ["arslanlife_vizyon_tr_v1", "arslanlife_ankara_events", "arslanlife_gise", "arslanlife_gemini_modeller"];
const kopyalar = () => Object.keys(localStorage).filter(k => /^arslanlife_/.test(k) && (KOPYA.includes(k) || /_cache(_|$)/.test(k)));
export function hizBilgi(l = hizOku(), an = Date.now()) {
  const yeni = l.filter(x => an - x.t < 3 * GUN), once = l.filter(x => an - x.t >= 3 * GUN && an - x.t < 24 * GUN);
  // Aynı ekranlar kendi geçmişiyle ölçülür; yalnız ağır ekranlar açıldı diye uygulama yavaş sayılmaz.
  const oran = [...new Set(yeni.map(x => x.e))].map(e => [e, yeni.filter(x => x.e === e), once.filter(x => x.e === e)]).filter(([, a, b]) => a.length >= 3 && b.length >= 3).map(([e, a, b]) => ({ e, a: orta(a), b: orta(b) }));
  const agir = oran.filter(x => x.a > x.b * 1.5 && x.a - x.b > 80).sort((x, y) => (y.a - y.b) - (x.a - x.b));
  const ekranMs = orta(yeni.filter(x => x.e !== "acilis")), acilisMs = orta(yeni.filter(x => x.e === "acilis"));
  const kopya = kopyalar().reduce((t, k) => t + localStorage.getItem(k).length, 0), hepsi = Object.keys(localStorage).reduce((t, k) => t + k.length + localStorage.getItem(k).length, 0);
  const neden = [];
  if (KB(hepsi) > 4000) neden.push(`Bu telefondaki kayıtlar ${(KB(hepsi) / 1024).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} MB oldu, sınır 5 MB civarı.`);
  if (KB(kopya) > 700) neden.push(`Yeniden indirilebilen kopyalar ${KB(kopya)} KB tutuyor.`);
  const veri = KB(JSON.stringify(state).length);
  if (veri > 2500) neden.push(`Kayıtların kendisi ${veri} KB, her değişiklikte baştan yazılıyor.`);
  if (agir.length && !neden.length) neden.push(agir.length > 2 ? "Bütün ekranlar birlikte yavaşladı. Telefon ısınmış ya da pil tasarrufunda olabilir; uygulamayı kapatıp açmak çoğu zaman yeter." : "Yavaşlık yalnız bu ekranda, telefonla ilgisi yok.");
  return { ekranMs, acilisMs, agir: agir.slice(0, 2), yavas: agir.length > 0 || ekranMs > 500, neden, kopya: KB(kopya), hepsi: KB(hepsi), ornek: yeni.length };
}
export function hizYerAc() {
  const k = kopyalar(), kb = hizBilgi().kopya;
  if (!k.length || !confirm(`${kb} KB yer açayım mı? Yalnız yeniden inebilen kopyalar silinir, kayıtların durur.`)) return;
  k.forEach(x => localStorage.removeItem(x));
  showToast(`${kb} KB yer açıldı.`, { type: "success" });
  renderErrorLogModal();
}

// ---- görünüş ----
const sn = (ms) => (ms < 950 ? `${ms} ms` : `${(ms / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} sn`);
function hizHtml() {
  const h = hizBilgi(), ad = (e) => (e === "acilis" ? "Uygulamanın açılışı" : EKRAN[e] || e);
  if (h.ornek < 5) return `<div class="tr-hiz"><b>⚡ Hız</b><p>Ölçmeye yeni başladım. Birkaç ekran daha açınca burada görünecek.</p></div>`;
  const p = Math.max(4, Math.min(96, Math.round(100 - h.ekranMs / 8)));
  return `<div class="tr-hiz ${h.yavas ? "agir" : ""}"><b>⚡ ${h.yavas ? "Uygulama yavaşladı" : "Uygulama hızlı"}</b><div class="tr-olcek"><i style="left:${p}%"></i></div>
    <p>Bir ekran ortalama ${sn(h.ekranMs)} içinde açılıyor${h.acilisMs ? `, uygulama ${sn(h.acilisMs)} içinde` : ""}.</p>
    ${h.agir.map(x => `<p>${escapeHtml(ad(x.e))}: eskiden ${sn(x.b)}, şimdi ${sn(x.a)}.</p>`).join("")}${h.yavas || h.hepsi > 4000 ? h.neden.map(n => `<p>${escapeHtml(n)}</p>`).join("") : ""}
    ${h.kopya > 150 ? `<button class="kk-d" onclick="hizYerAc()">${h.kopya} KB yer aç</button>` : ""}</div>`;
}
function taramaHtml() {
  const d = durum;
  if (d?.surer) return `<div class="tr-kart"><b id="trAdim">${escapeHtml(d.adim)}</b><div class="tr-cubuk"><i id="trCubuk" style="width:${d.yuzde}%"></i></div><small>Ekranlar arkada tek tek açılıyor. Hiçbir düğmeye basılmaz, kimseye bir şey gitmez.</small></div>`;
  const dugme = `<button class="kk-d dolu tam" onclick="uygulamaTara()">🩺 ${d ? "Yeniden tara" : "Bütün uygulamayı tara"}</button>`;
  if (!d) return `<div class="tr-kart"><b>Her şey çalışıyor mu?</b><small>Bütün ekranları, sekmeleri, düğmeleri ve bağlantıları sırayla yoklarım. Çalışmayan varsa aşağıdaki listeye düşer.</small>${dugme}</div>`;
  return `<div class="tr-kart ${d.hatalar.length ? "kotu" : "iyi"}"><b>${d.hatalar.length ? `${d.hatalar.length} sorun buldum` : "Hepsi çalışıyor"}</b>
    <small>${d.cizim} ekran, sekme ve pencere, ${d.islev} düğme işlevi, ${d.servis} bağlantı ve araç yoklandı. Saat ${new Date(d.bitis).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}.</small>
    ${d.hatalar.slice(0, 15).map(x => `<div class="tr-satir">❌ <span><b>${escapeHtml(x.ad)}</b>${escapeHtml(String(x.m).slice(0, 140))}</span></div>`).join("")}
    ${d.bilgi.map(x => `<div class="tr-satir">ℹ️ <span><b>${escapeHtml(x.ad)}</b>${escapeHtml(x.m)}</span></div>`).join("")}
    ${d.yavas.length ? `<div class="tr-satir">🐢 <span><b>En ağır açılanlar</b>${d.yavas.map(([a, m]) => `${escapeHtml(a)} ${sn(m)}`).join(", ")}</span></div>` : ""}${dugme}</div>`;
}
hataPaneli(() => hizHtml() + taramaHtml());
