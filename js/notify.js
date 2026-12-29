import { state, saveLocal, todayISO, partnerProfileId } from "./state.js?v=9.55.0";
import { showToast } from "./ui.js?v=9.55.0";
import { pushAcik, pushYolla, pushSil } from "./bildirim.js?v=9.55.0";

export function getNtfyTopic() {
  return String(state.config?.ntfyTopic || "").trim().replace(/^https?:\/\/ntfy\.sh\//i, "").replace(/^\/+/, "");
}

// Bildirim iki yoldan gider: önce uygulamanın kendi bildirimi (bildirim.js), o telefonda açık değilse ntfy kanalı.
const ben = () => state.config?.profile || "alperen";
export const bildirimOlur = () => state.config?.ntfyEnabled !== false && (pushAcik() || Boolean(getNtfyTopic()));

// Haber türü bildirimin açtığı ekrandan bulunur; kişi istemediği türü Ayarlar'dan kapatır (config.bildirimKapali).
// Türü olmayanlar (eşin notu, ilaç saati, kurulan hatırlatma) her zaman gelir. scripts/bildirim.py aynı adları kullanır.
export const HABER_TUR = { gorev: "✅ Görevler", para: "💰 Fatura ve fiyat", ev: "🏠 Ev ve kediler", eglence: "🎬 Eğlence ve gezi", akis: "📰 Akışta yeni haber" };
const EKRAN_TUR = { liste: "gorev", ev: "para", satinalma: "para", akilliev: "ev", ...Object.fromEntries(["akis", "etkinlik", "film", "ikimiz", "kitap", "mekan", "muzik", "panel", "ps5", "seyahat"].map(k => [k, "eglence"])) };
const haberTuru = (git) => (/^panel&ad=(evposta|buzdolabi)/.test(git) ? "" : EKRAN_TUR[String(git).split("&")[0]] || "");
export const haberIster = (kapali, tur) => !(Array.isArray(kapali) && kapali.includes(tur));

// Sessiz saat: eşe giden haber o aralıkta sırada bekler, aralık bitince ulaşır. Antrenmandaysa sessiz gelir. { acil } ikisini de geçer.
export const SESSIZ = { bas: "23:00", son: "08:00", kapali: false };
export const sessizAyar = () => ({ ...SESSIZ, ...(state.config?.sessiz || {}) });
export function sessizBitis(ayar, simdi = new Date()) {
  const a = { ...SESSIZ, ...(ayar || {}) }, dk = (s) => { const [h, m] = String(s).split(":").map(Number); return h * 60 + m; };
  const n = simdi.getHours() * 60 + simdi.getMinutes(), b = dk(a.bas), e = dk(a.son);
  if (a.kapali || !(b !== e) || !(b < e ? n >= b && n < e : n >= b || n < e)) return 0;
  const t = new Date(simdi);
  t.setHours(Math.floor(e / 60), e % 60, 0, 0);
  if (t <= simdi) t.setDate(t.getDate() + 1);
  return Math.round(t / 1000);
}
export async function eseHaber(baslik, metin, { acil = false, git = "", tur = haberTuru(git), an = 0, kimlik = "" } = {}) {
  if (!acil && !haberIster(state.partnerBildirimKapali, tur)) return false;
  const bitis = acil ? 0 : sessizBitis(state.partnerSessiz, new Date(an || Date.now())) || Math.round(an / 1000), sporda = !acil && !an && Date.now() - Number(state.partnerSporBas || 0) < 2 * 3600000;
  const kanal = String(state.partnerNtfy || "").trim();
  if (await pushYolla([{ kime: partnerProfileId(ben()), baslik, metin: String(metin).slice(0, 600), an: bitis, git, sessiz: sporda, ...(acil ? { acil } : {}), ...(kimlik ? { id: kimlik } : {}) }])) return true;
  if (!kanal) return false;
  return fetch("https://ntfy.sh/", {
    method: "POST",
    body: JSON.stringify({ topic: kanal, title: baslik, message: String(metin).slice(0, 600), priority: sporda ? 2 : 4, tags: ["speech_balloon"], click: `${window.location.origin}${window.location.pathname}${git ? `?open=${git}` : ""}`, ...(bitis * 1000 > Date.now() + 12000 ? { delay: String(bitis) } : {}) })
  }).then(r => r.ok, () => false);
}

export async function sendNtfy({ title = "ArslanLife", message = "", priority = 3, tags = ["sparkles"], git = "", kimlik = "", acil = false } = {}) {
  if (!haberIster(state.config?.bildirimKapali, haberTuru(git))) return false;
  const topic = getNtfyTopic(), click = `${window.location.origin}${window.location.pathname}${git ? `?open=${git}` : ""}`;
  if (!bildirimOlur() || !message) return false;
  if (pushAcik() && await pushYolla([{ kime: ben(), baslik: title, metin: String(message).slice(0, 600), git, sessiz: priority <= 2, ...(kimlik ? { id: kimlik } : {}), ...(acil ? { acil } : {}) }])) return true;
  if (!topic) return false;
  try {
    const payload = {
      topic,
      title: String(title || "ArslanLife").slice(0, 120),
      message: String(message).slice(0, 600),
      priority: Number(priority) || 3,
      tags: Array.isArray(tags) ? tags : ["sparkles"],
      click
    };
    const r = await fetch("https://ntfy.sh/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    return r.ok;
  } catch {
    return false;
  }
}

// Telefon kilitlenince sayfa durur: süren sayaçların haberi o an sıraya konur, geri dönünce sıradan çıkar.
// oku() → [{ kimlik, an (ms), baslik, metin }]
const gecHaberler = {};
let siradaki = [];
export function gecHaberEkle(ad, oku) { gecHaberler[ad] = oku; }

// Sıraya konmuş haberleri adıyla geri çeker. Uygulama arada kapanıp açıldıysa `siradaki` boştur,
// bu yüzden kimlikler yeniden kurulur. Sunucuya ulaşılamazsa false döner, çağıran yine dener.
export async function gecHaberSil(ad, kimlikler) {
  const ids = kimlikler.map(k => `${ad}-${ben()}-${k}`), topic = getNtfyTopic();
  siradaki = siradaki.filter(b => !ids.includes(b.id));
  if (pushAcik()) return pushSil(ids, true);
  if (topic) ids.forEach(id => fetch(`https://ntfy.sh/${encodeURIComponent(topic)}/${encodeURIComponent(id)}/delete`).catch(() => {}));
  return true;
}
document.addEventListener("visibilitychange", () => {
  const topic = getNtfyTopic(), simdi = Date.now();
  if (!document.hidden) {
    const geri = siradaki.filter(b => b.an > simdi + 1000);
    if (geri.some(b => b.push)) pushSil(geri.filter(b => b.push).map(b => b.id));
    geri.filter(b => !b.push).forEach(b => fetch(`https://ntfy.sh/${encodeURIComponent(b.topic)}/${encodeURIComponent(b.id)}/delete`).catch(() => {}));
    siradaki = [];
    return;
  }
  if (!bildirimOlur()) return;
  if (pushAcik()) {
    const l = Object.entries(gecHaberler).flatMap(([ad, oku]) => oku().filter(b => b.an > simdi + 3000).slice(0, 4).map(b => ({ id: `${ad}-${ben()}-${b.kimlik}`, kime: ben(), an: Math.round(b.an / 1000), baslik: b.baslik, metin: b.metin, git: { koc: "spor", mutfak: "beslenme" }[ad] || "" })));
    siradaki.push(...l.map(b => ({ id: b.id, an: b.an * 1000, push: true })));
    if (l.length) pushYolla(l, true); // Sayfa kapanırken sonuç beklenemez, ntfy'a düşülmez.
    return;
  }
  Object.entries(gecHaberler).forEach(([ad, oku]) => {
    // ntfy 10 saniyeden kısa gecikmeyi kabul etmez.
    oku().filter(b => b.an > simdi + 12000).slice(0, 4).forEach(b => {
      const id = `${ad}-${state.config.profile || "alperen"}-${b.kimlik}`;
      siradaki.push({ id, an: b.an, topic });
      fetch("https://ntfy.sh/", { method: "POST", keepalive: true, body: JSON.stringify({ topic, sequence_id: id, delay: String(Math.round(b.an / 1000)), title: b.baslik, message: b.metin, priority: 4, tags: ["alarm_clock"], click: `${window.location.origin}${window.location.pathname}` }) }).catch(() => {});
    });
  });
});

export async function testNtfyNotification() {
  const inp = document.getElementById("cfgNtfyTopic");
  if (inp && inp.value.trim()) {
    state.config.ntfyTopic = inp.value.trim().replace(/^https?:\/\/ntfy\.sh\//i, "").replace(/^\/+/, "");
    saveLocal();
  }
  if (!bildirimOlur()) { showToast("Önce bu telefonda bildirimi aç.", { type: "error" }); return; }
  const ok = await sendNtfy({ title: "ArslanLife", message: "Bildirimler bu telefona geliyor.", priority: 4, tags: ["bell"], acil: true });
  if (ok) {
    showToast("Deneme bildirimi yolda.", { type: "success", duration: 4200 });
  } else {
    showToast("Bildirim gönderilemedi, interneti kontrol et.", { type: "error" });
  }
}

// Ana ekran gün içinde defalarca tazelenir. "Bugün gönderdim" bilgisi önce bellekte tutulur: telefonda yer kalmayıp
// yazılamazsa uyarı her tazelemede yeniden gitmesin. Sunucu da "gunluk-" kimliğini kişiye günde bir kez yollar.
let gunlukGun = "";
export function notifyDailyUrgentOnce(alerts = []) {
  if (!bildirimOlur()) return;
  const urgent = (alerts || []).filter(a => a && a.urgent);
  if (!urgent.length) return;
  const gun = todayISO(), on = "arslanlife_ntfy_daily_", key = `${on}${gun}`;
  if (gunlukGun === gun) return;
  gunlukGun = gun;
  try {
    if (localStorage.getItem(key)) return;
    Object.keys(localStorage).filter(k => k.startsWith(on)).forEach(k => localStorage.removeItem(k));
    localStorage.setItem(key, "1");
  } catch (e) { console.warn("Günlük uyarı işareti yazılamadı:", e?.name); }
  const lines = urgent.slice(0, 4).map(a => `${a.icon || "🔔"} ${a.title} (${a.badge || "Bugün"})`);
  sendNtfy({
    title: `🔔 ArslanLife Günün Önemli Uyarıları (${urgent.length})`,
    message: lines.join("\n"),
    priority: 4,
    tags: ["bell"],
    kimlik: `gunluk-${ben()}-${gun}`
  });
}
