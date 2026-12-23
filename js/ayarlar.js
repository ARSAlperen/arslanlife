// Ayarlar: üstte sağlık durumu, altında beş kapı. Kapının içi index.html'de `data-kapi` bölümlerinde durur.
import { state, saveLocal, escapeHtml } from "./state.js?v=8.72.0";
import { pushPersonalToCloud } from "./firebase.js?v=8.72.0";
import { copCiz } from "./cop.js?v=8.72.0";
import { showToast } from "./ui.js?v=8.72.0";
import { getNtfyTopic, sessizAyar } from "./notify.js?v=8.72.0";
import { getProfileGoal } from "./beslenme.js?v=8.72.0";
import { smartHomeYasi } from "./akilliev.js?v=8.72.0";
import { brifingSirala } from "./brifing-kur.js?v=8.72.0";
import { bildirimAyarHtml } from "./jarvis-panel.js?v=8.72.0";

const KAPI = { ben: ["👤", "Ben", "Profil, alt çubuk"], gorunum: ["🎨", "Görünüm", "Simge, ana ekran, Akış"], bildirim: ["🔔", "Bildirim", "Ne zaman, hangi konuda"], guvenlik: ["🔐", "Güvenlik", "Kilit, yedek, silinenler"], baglanti: ["🔗", "Bağlantılar", "Kestirmeler, müzik, eşleştirme, Gelişmiş"] };
let kapi = "", saglikOku = () => ({});
export function ayarlarKur(oku) { saglikOku = oku; }

const sure = (dk) => (dk == null ? "bilinmiyor" : dk < 2 ? "şimdi" : dk < 60 ? `${dk} dk önce` : dk < 1440 ? `${Math.round(dk / 60)} saat önce` : `${Math.round(dk / 1440)} gün önce`);
// Bulut satırı: bağlı olmak yetmez, gönderilmeyi bekleyen değişiklik varsa onu söyler.
function esitSozu(bulut) {
  const m = state.meta || {}, bekler = m.dirtyShared || m.dirtyPersonal, son = Math.max(m.sharedUpdatedAt || 0, m.personalUpdatedAt || 0);
  if (navigator.onLine === false) return bekler ? "internet yok, değişiklikler bekliyor" : "internet yok";
  if (bekler) return bulut === "online" ? "gönderiliyor" : `${bulut === "error" ? "bağlanamadı" : "bağlı değil"}, değişiklikler bekliyor`;
  return bulut === "error" ? "bağlanamadı" : bulut !== "online" ? "bekliyor" : son ? `son değişiklik ${sure(Math.floor((Date.now() - son) / 60000))}` : "bağlı";
}
function saglik() {
  const { bulut, ai } = saglikOku(), kanal = getNtfyTopic(), acik = state.config.ntfyEnabled !== false, ev = smartHomeYasi(), l = [];
  l.push(["Bulut", bulut === "online" ? 1 : bulut === "error" ? -1 : 0, esitSozu(bulut), "ayarKapi('baglanti',true)"]);
  l.push(["Yapay zekâ", { online: 1, error: -1 }[ai] || 0, { online: "çalışıyor", error: "yanıt vermiyor", checking: "deneniyor" }[ai] || "anahtar yok", "ayarKapi('baglanti',true)"]);
  l.push(["Bildirim", kanal && acik ? 1 : 0, !kanal ? "kanal yok" : acik ? "açık" : "kapalı", "ayarKapi('bildirim')"]);
  const t = getProfileGoal().hafif ? null : (state.spor.bodyLogs || []).filter(x => Number(x?.kg) > 0).at(-1);
  if (t?.date) { const g = Math.round((new Date().setHours(12, 0, 0, 0) - new Date(`${t.date}T12:00:00`)) / 86400000); l.push(["Tartı", g > 10 ? 0 : 1, g <= 0 ? "bugün" : g === 1 ? "dün" : `${g} gün önce`, "closeSettings();openApp('vucut')"]); }
  l.push(["Akıllı ev taraması", ev == null ? 0 : ev < 180 ? 1 : ev < 720 ? 0 : -1, sure(ev), "closeSettings();openApp('akilliev')"]);
  return l;
}
export function ayarlarCiz() {
  const box = document.getElementById("ayarAna");
  if (!box) return;
  box.classList.toggle("hidden", Boolean(kapi));
  document.querySelectorAll("#settingsModal [data-kapi]").forEach(e => e.classList.toggle("hidden", e.dataset.kapi !== kapi));
  document.getElementById("ayarBaslik").textContent = kapi ? KAPI[kapi][1] : "Ayarlar";
  document.getElementById("ayarGeri").classList.toggle("hidden", !kapi);
  if (kapi === "bildirim") bildirimCiz();
  if (kapi === "guvenlik") copCiz();
  if (kapi) return;
  box.innerHTML = `<div class="card mk-liste">${saglik().map(([ad, d, soz, f]) => `<div class="mk-satir ay-durum" onclick="${f}"><i class="${d > 0 ? "iyi" : d < 0 ? "kotu" : "orta"}"></i><b>${ad}</b><small>${escapeHtml(soz)}</small></div>`).join("")}</div>
    <div class="card mk-liste">${Object.entries(KAPI).map(([k, [i, ad, alt]]) => `<div class="mk-satir"><div class="mk-bas" onclick="ayarKapi('${k}')"><span>${i}</span><div><b>${ad}</b><small>${alt}</small></div><span class="muted">›</span></div></div>`).join("")}</div>
    <p class="muted" style="text-align:center;">Her değişiklik kendisi kaydolur</p>`;
}
export function ayarKapi(k = "", gelismis = false) {
  kapi = KAPI[k] ? k : "";
  ayarlarCiz();
  if (gelismis) document.getElementById("ayarGelismis").open = true;
  const m = document.querySelector("#settingsModal .modal");
  if (m) m.scrollTop = 0;
  if (gelismis) document.getElementById("ayarGelismis").scrollIntoView({ block: "start" });
}
export const ayarKapiAcik = () => Boolean(kapi);

function bildirimCiz() {
  const a = document.getElementById("ayarBildirimAcik"), t = document.getElementById("ayarBildirimTur");
  if (a) a.checked = state.config.ntfyEnabled !== false;
  // Kişi saat yazarken alan yeniden çizilmesin.
  if (t && !t.contains(document.activeElement)) t.innerHTML = bildirimAyarHtml();
}
export function sessizYaz(alan, deger) {
  const z = sessizAyar();
  if (alan === "kapali") z.kapali = !z.kapali;
  else if (/^\d\d:\d\d$/.test(deger)) z[alan] = deger;
  state.config.sessiz = z;
  saveLocal();
  pushPersonalToCloud(true);
  if (document.activeElement?.type === "time") document.activeElement.blur();
  ayarlarCiz();
  document.dispatchEvent(new Event("arslan:kilit"));
}
export function bildirimAc(acik) {
  state.config.ntfyEnabled = Boolean(acik);
  saveLocal();
  pushPersonalToCloud(true);
  brifingSirala(true).catch(() => {});
  ayarlarCiz();
  showToast(acik ? "Bildirimler açıldı." : "Bildirimler kapandı, sıradakiler de kaldırıldı.");
}
