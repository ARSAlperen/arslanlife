import { state, saveLocal, todayISO } from "./state.js?v=8.27.0";
import { showToast } from "./ui.js?v=8.27.0";

export function getNtfyTopic() {
  return String(state.config?.ntfyTopic || "").trim().replace(/^https?:\/\/ntfy\.sh\//i, "").replace(/^\/+/, "");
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
