// Ayarlar: üstte sağlık durumu, altında beş kapı. Kapının içi index.html'de `data-kapi` bölümlerinde durur.
import { state, saveLocal, escapeHtml } from "./state.js?v=9.69.0";
import { pushPersonalToCloud, radarOku } from "./firebase.js?v=9.69.0";
import { copCiz } from "./cop.js?v=9.69.0";
import { showToast } from "./ui.js?v=9.69.0";
import { bildirimOlur, getNtfyTopic, sessizAyar } from "./notify.js?v=9.69.0";
import { pushAc, pushAcik, pushKapat, sunucuVar } from "./bildirim.js?v=9.69.0";
import { smartHomeYasi } from "./akilliev.js?v=9.69.0";
import { brifingSirala } from "./brifing-kur.js?v=9.69.0";
import { aiKotaHook, aiKotaHtml } from "./ai-kota.js?v=9.69.0";
import { kapiAcik } from "./jarvis-kapi.js?v=9.69.0";
import { bildirimAyarHtml } from "./jarvis-panel.js?v=9.69.0";
import { veriKasaCiz, ekranKullanimCiz } from "./veri-kasa.js?v=9.69.0";
import { temaPanelCiz, yenilikSatirHtml } from "./yenilik.js?v=9.69.0";
import { iosKopruPanelCiz } from "./ios-kopru.js?v=9.69.0";
import { szKocAyarCiz } from "./spor-zeka.js?v=9.69.0";
import { jzBelgeCiz, jzKancaKur } from "./jarvis-zeka.js?v=9.69.0";

const KAPI = { ben: ["👤", "Ben", "Profil, alt çubuk"], gorunum: ["🎨", "Görünüm", "Simge, ana ekran, Akış"], bildirim: ["🔔", "Bildirim", "Ne zaman, hangi konuda"], guvenlik: ["🔐", "Güvenlik", "Kilit, yedek, silinenler"], baglanti: ["🔗", "Bağlantılar", "Kestirmeler, müzik, eşleştirme, Gelişmiş"] };
let kapi = "", saglikOku = () => ({});
export function ayarlarKur(oku) { saglikOku = oku; aiKotaHook(() => { if (!kapi && !document.getElementById("settingsModal")?.classList.contains("hidden")) ayarlarCiz(); }); }

const sure = (dk) => (dk == null ? "bilinmiyor" : dk < 2 ? "şimdi" : dk < 60 ? `${dk} dk önce` : dk < 1440 ? `${Math.round(dk / 60)} saat önce` : `${Math.round(dk / 1440)} gün önce`);
// Bulut satırı: bağlı olmak yetmez, gönderilmeyi bekleyen değişiklik varsa onu söyler.
function esitSozu(bulut) {
  const m = state.meta || {}, bekler = m.dirtyShared || m.dirtyPersonal, son = Math.max(m.sharedUpdatedAt || 0, m.personalUpdatedAt || 0);
  if (navigator.onLine === false) return bekler ? "internet yok, değişiklikler bekliyor" : "internet yok";
  if (bekler) return bulut === "online" ? "gönderiliyor" : `${bulut === "error" ? "bağlanamadı" : "bağlı değil"}, değişiklikler bekliyor`;
  return bulut === "error" ? "bağlanamadı" : bulut !== "online" ? "bekliyor" : son ? `son değişiklik ${sure(Math.floor((Date.now() - son) / 60000))}` : "bağlı";
}
// Ücretsiz sınır 1 GiB'dir. Boyu gece yedeği ölçer (scripts/firestore_yedek.py), telefon yalnız sonucu okur.
const SINIR = 1024 ** 3;
let dolu = null, doluBak = 0;
export const boySoz = (b) => { const m = b / 1048576; return m >= 1024 ? `${(m / 1024).toFixed(2).replace(".", ",")} GB` : m >= 10 ? `${Math.round(m)} MB` : `${m.toFixed(1).replace(".", ",")} MB`; };
// Artış en az bir haftalık ölçümden hesaplanır; azalıyorsa ya da ölçüm azsa söz edilmez.
export function doluSoz(d) {
  const y = d.bayt / SINIR * 100, l = d.gunler || [], a = l[0], z = l.at(-1), gun = a ? (Date.parse(z.g) - Date.parse(a.g)) / 86400000 : 0, ay = gun >= 7 ? (z.b - a.b) / gun * 30 : 0;
  const yil = ay > 0 ? (SINIR - d.bayt) / ay / 12 : 0;
  return { yuzde: y, soz: `${boySoz(d.bayt)} / 1 GB, ${y < 1 ? "yüzde 1'den az" : `yüzde ${Math.round(y)}`}`,
    alt: [`Fotoğraf ${boySoz(d.tur?.foto || 0)}, ses ${boySoz(d.tur?.ses || 0)}, öteki kayıtlar ${boySoz(d.tur?.kayit || 0)}.`, gun < 7 ? "" : ay < 1048576 ? "Neredeyse hiç büyümüyor." : `Ayda yaklaşık ${boySoz(ay)} artıyor, bu hızla ${yil >= 2 ? `${yil > 50 ? "50 yıldan uzun" : `${Math.floor(yil)} yıl`}` : `${Math.max(1, Math.floor(yil * 12))} ay`} yeter.`].filter(Boolean).join(" ") };
}
function doluHtml() {
  if (Date.now() - doluBak > 3600000) { doluBak = Date.now(); radarOku("doluluk").then(d => { if (d?.bayt) { dolu = d; ayarlarCiz(); } else doluBak = 0; }); }
  if (!dolu) return "";
  const s = doluSoz(dolu), renk = s.yuzde >= 90 ? "kotu" : s.yuzde >= 70 ? "orta" : "iyi";
  return `<div class="card ay-dolu"><div class="mk-satir ay-durum"><i class="${renk}"></i><b>Bulut doluluğu</b><small>${s.soz}</small></div><div class="ay-cubuk"><u class="${renk}" style="width:${Math.min(100, Math.max(1.5, s.yuzde))}%"></u></div><p class="muted">${s.alt} Yaklaşık ölçüm, her gece yenilenir.</p></div>`;
}
function saglik() {
  const { bulut, ai } = saglikOku(), acik = state.config.ntfyEnabled !== false, ev = smartHomeYasi(), l = [];
  l.push(["Bulut", bulut === "online" ? 1 : bulut === "error" ? -1 : 0, esitSozu(bulut), "ayarKapi('baglanti',true)"]);
  l.push(["Yapay zekâ", { online: 1, error: -1 }[ai] || 0, { online: "çalışıyor", error: "yanıt vermiyor", checking: "deneniyor" }[ai] || "anahtar yok", "ayarKapi('baglanti',true)"]);
  l.push(["Bildirim", bildirimOlur() ? 1 : 0, bildirimOlur() ? (pushAcik() ? "açık" : "ntfy ile") : "kapalı", "ayarKapi('bildirim')"]);
  // Uygulama kapalıyken çalışan JARVIS her telefonda bir kez elle açılır; kapalıysa satır açma ekranına götürür.
  l.push(["Uygulama kapalıyken JARVIS", kapiAcik() ? 1 : 0, kapiAcik() ? "açık" : "kapalı, aç ›", "closeSettings();kkPanel('jarviskapi')"]);
  // Tartı satırı iki telefonda da durur: kayıt yoksa bağlantının kurulu olmadığı buradan anlaşılır.
  const t = (state.spor.bodyLogs || []).filter(x => x?.date && Number(x.kg) > 0).at(-1), g = t ? Math.round((new Date().setHours(12, 0, 0, 0) - new Date(`${t.date}T12:00:00`)) / 86400000) : null;
  l.push(["Tartı", g == null || g > 10 ? 0 : 1, g == null ? "henüz ölçüm yok" : g <= 0 ? "bugün" : g === 1 ? "dün" : `${g} gün önce`, "closeSettings();openApp('vucut')"]);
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
  if (kapi === "ben") { jzKancaKur({ ayarlarCiz }); jzBelgeCiz(); }
  if (kapi === "gorunum") temaPanelCiz();
  if (kapi === "bildirim") { bildirimCiz(); szKocAyarCiz(); }
  if (kapi === "guvenlik") { copCiz(); veriKasaCiz(); }
  if (kapi === "baglanti") iosKopruPanelCiz();
  if (kapi) return;
  box.innerHTML = `<div class="card mk-liste">${saglik().map(([ad, d, soz, f]) => `<div class="mk-satir ay-durum" onclick="${f}"><i class="${d > 0 ? "iyi" : d < 0 ? "kotu" : "orta"}"></i><b>${ad}</b><small>${escapeHtml(soz)}</small></div>`).join("")}</div>${doluHtml()}${aiKotaHtml()}${yenilikSatirHtml()}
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
  if (a) a.checked = state.config.ntfyEnabled !== false && (pushAcik() || Boolean(getNtfyTopic()));
  const p = document.getElementById("ayarPush");
  if (p) p.innerHTML = pushAcik() ? `<div class="row"><span>ArslanLife adıyla geliyor</span><button class="btn btn-xs btn-cyan" type="button" onclick="testNtfyNotification()">Dene</button></div>`
    : !sunucuVar() ? `<div class="muted">Kendi bildirimimizin sunucusu henüz kurulmadı.${getNtfyTopic() ? " Şimdilik ntfy ile geliyor." : ""}</div>`
    : `<div class="muted" style="margin-bottom:8px;">Bildirimler ayrı uygulama gerekmeden, ArslanLife adıyla gelir.</div><button class="btn btn-cyan" type="button" style="width:100%;" onclick="bildirimPush()">Bu telefonda aç</button>`;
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
export function haberTurYaz(tur) {
  const l = state.config.bildirimKapali || [];
  state.config.bildirimKapali = l.includes(tur) ? l.filter(x => x !== tur) : [...l, tur];
  saveLocal();
  pushPersonalToCloud(true);
  brifingSirala(true).catch(() => {});
  ayarlarCiz();
  document.dispatchEvent(new Event("arslan:kilit"));
}
// İzin penceresi dokunuşla açılmalı: pushAc ilk iş olarak izni ister.
export async function bildirimPush() {
  const engel = await pushAc();
  if (!engel) { state.config.ntfyEnabled = true; saveLocal(); }
  ayarlarCiz();
  showToast(engel || "Bildirimler ArslanLife adıyla gelecek.", engel ? { type: "error", duration: 5000 } : { type: "success" });
}
export function bildirimAc(acik) {
  if (acik && !pushAcik() && sunucuVar()) { bildirimPush(); return; }
  if (!acik && state.config.webBildirim) { state.config.ntfyEnabled = false; brifingSirala(true).catch(() => {}).then(pushKapat).then(ayarlarCiz); }
  state.config.ntfyEnabled = Boolean(acik);
  saveLocal();
  pushPersonalToCloud(true);
  brifingSirala(true).catch(() => {});
  ayarlarCiz();
  showToast(acik ? "Bildirimler açıldı." : "Bildirimler kapandı, sıradakiler de kaldırıldı.");
}
