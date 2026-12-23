import { state, saveLocal, todayISO } from "./state.js?v=8.70.0";
import { showToast } from "./ui.js?v=8.70.0";

export function getNtfyTopic() {
  return String(state.config?.ntfyTopic || "").trim().replace(/^https?:\/\/ntfy\.sh\//i, "").replace(/^\/+/, "");
}

// Sessiz saat: eşe giden haber o aralıkta ntfy'da bekler, aralık bitince ulaşır. Antrenmandaysa sessiz gelir. { acil } ikisini de geçer.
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
export async function eseHaber(baslik, metin, { acil = false } = {}) {
  const kanal = String(state.partnerNtfy || "").trim();
  if (!kanal) return false;
  const bitis = acil ? 0 : sessizBitis(state.partnerSessiz), sporda = !acil && Date.now() - Number(state.partnerSporBas || 0) < 2 * 3600000;
  return fetch("https://ntfy.sh/", {
    method: "POST",
    body: JSON.stringify({ topic: kanal, title: baslik, message: String(metin).slice(0, 600), priority: sporda ? 2 : 4, tags: ["speech_balloon"], click: `${window.location.origin}${window.location.pathname}`, ...(bitis * 1000 > Date.now() + 12000 ? { delay: String(bitis) } : {}) })
  }).then(r => r.ok, () => false);
}

export async function sendNtfy({ title = "ArslanLife", message = "", priority = 3, tags = ["sparkles"], click = "" } = {}) {
  const topic = getNtfyTopic();
  if (!topic || state.config?.ntfyEnabled === false || !message) return false;
  try {
    const payload = {
      topic,
      title: String(title || "ArslanLife").slice(0, 120),
      message: String(message).slice(0, 600),
      priority: Number(priority) || 3,
      tags: Array.isArray(tags) ? tags : ["sparkles"]
    };
    if (click) payload.click = click;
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

// Telefon kilitlenince sayfa durur: süren sayaçların haberi o an ntfy'da sıraya konur, geri dönünce sıradan çıkar.
// oku() → [{ kimlik, an (ms), baslik, metin }]
const gecHaberler = {};
let siradaki = [];
export function gecHaberEkle(ad, oku) { gecHaberler[ad] = oku; }
document.addEventListener("visibilitychange", () => {
  const topic = getNtfyTopic(), simdi = Date.now();
  if (!document.hidden) {
    siradaki.filter(b => b.an > simdi + 1000).forEach(b => fetch(`https://ntfy.sh/${encodeURIComponent(b.topic)}/${encodeURIComponent(b.id)}/delete`).catch(() => {}));
    siradaki = [];
    return;
  }
  if (!topic || state.config?.ntfyEnabled === false) return;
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
  const topic = getNtfyTopic();
  if (!topic) {
    showToast("Önce ntfy kanal adını yaz (örn: arslanlife-7392).", { type: "error" });
    return;
  }
  showToast("📲 Test bildirimi gönderiliyor...", { type: "info" });
  const ok = await sendNtfy({
    title: "🔔 ArslanLife Bildirim Testi",
    message: "Harika! iPhone kilit ekranı bildirimlerin aktif. Yeni görev, özel gün ve fiyat düşüşleri artık anında düşecek.",
    priority: 4,
    tags: ["bell", "tada"],
    click: window.location.origin + window.location.pathname
  });
  if (ok) {
    showToast("✅ Test bildirimi gönderildi! iPhone ekranını kontrol et.", { type: "success", duration: 4200 });
  } else {
    showToast("❌ Bildirim gönderilemedi; kanal adını ve interneti kontrol et.", { type: "error" });
  }
}

export function notifyDailyUrgentOnce(alerts = []) {
  const topic = getNtfyTopic();
  if (!topic || state.config?.ntfyEnabled === false) return;
  const urgent = (alerts || []).filter(a => a && a.urgent);
  if (!urgent.length) return;
  const key = `arslanlife_ntfy_daily_${todayISO()}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
  } catch {}
  const lines = urgent.slice(0, 4).map(a => `${a.icon || "🔔"} ${a.title} (${a.badge || "Bugün"})`);
  sendNtfy({
    title: `🔔 ArslanLife Günün Önemli Uyarıları (${urgent.length})`,
    message: lines.join("\n"),
    priority: 4,
    tags: ["bell"],
    click: window.location.origin + window.location.pathname
  });
}
