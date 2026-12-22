// Haftanın görevi: çifte her hafta küçük, beklenmedik bir görev. Üst üste yapıldıkça zorlaşır.
// shared.macera [{ id: "m-<pazartesi>", hafta, seviye, ikon, ad, ipucu, durum: "acik|bitti|gec", degisti, ani }]
import { state, saveLocal, todayISO, profileDisplayName, escapeHtml } from "./state.js?v=8.39.0";
import { pushSharedToCloud, ortakHazir } from "./firebase.js?v=8.39.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.39.0";
import { showToast } from "./ui.js?v=8.39.0";
import { eseBildir } from "./jarvis-beyin.js?v=8.39.0";
import { gunEkle } from "./brifing.js?v=8.39.0";

let mesgul = false, cizCb = () => {};
export function maceraHook(cb) { cizCb = cb; }
const canli = () => (Array.isArray(state.shared.macera) ? state.shared.macera : []).filter(m => m && !m.deleted).sort((a, b) => b.hafta.localeCompare(a.hafta));
export function haftaBasi(iso = todayISO()) { return gunEkle(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7)); }
export const maceraBu = () => canli().find(m => m.hafta === haftaBasi()) || null;
// Üst üste kaç hafta yapıldı; bu hafta henüz açıksa seriyi bozmaz.
export function maceraSeri() {
  let n = 0;
  for (let h = maceraBu()?.durum === "bitti" ? haftaBasi() : gunEkle(haftaBasi(), -7); canli().some(m => m.hafta === h && m.durum === "bitti"); h = gunEkle(h, -7)) n++;
  return n;
}
const SEVIYE = ["Isınma", "Meraklı", "Cesur", "Kâşif", "Efsane"];
const YEDEK = [
  [["☕", "Hiç gitmediğiniz bir semtte kahve için", "Haritadan gözünüz kapalı bir semt seçin"], ["📵", "Bir akşam yemeğini telefonsuz yiyin", "Telefonlar başka odada"], ["💌", "Birbirinize elle üç cümle yazın", "Aynı anda açıp okuyun"]],
  [["🍜", "Hiç yapmadığınız bir ülkenin yemeğini pişirin", "Ülkeyi biri, tarifi öbürü seçsin"], ["📷", "Aynı günü ikiniz de 5 fotoğrafla anlatın", "Akşam yan yana koyun"]],
  [["🎭", "Bir günlüğüne rolleri değiştirin", "Kararları o gün öbürünüz versin"], ["🚌", "İlk gelen otobüse binip beş durak gidin", "İndiğiniz yerde bir şey keşfedin"]]
];
async function uret(seviye, eskiler) {
  const gebe = Boolean(state.shared.pregnancy?.startDate);
  try {
    const ham = await callGemini(`Ankara'da yaşayan bir çift için bu haftanın küçük, beklenmedik görevini yaz. Ay: ${new Date().toLocaleDateString("tr-TR", { month: "long" })}. Zorluk: ${seviye + 1}/5 (1: yarım saatlik kolay şey, 5: yarım günlük, alışkanlık bozan ama güvenli).
KURALLAR: Bir hafta içinde yapılabilir, ucuz ya da bedava, ikisi birlikte. Somut ve şaşırtıcı olsun, "vakit geçirin" gibi genel laf yok. Tehlikeli, utandırıcı ya da yabancıları rahatsız eden şey yok.${gebe ? " Biri gebe: alkol, ağır efor, düşme riski, sauna, çiğ gıda yok." : ""} Mekan adı, etkinlik ya da fiyat uydurma.
${eskiler.length ? `Önceden verilenler, benzerini yazma: ${eskiler.join("; ")}` : ""}
SADECE JSON: {"ikon":"tek emoji","ad":"en çok 9 kelime, emir kipinde","ipucu":"nasıl daha keyifli olur, en çok 14 kelime"}`, true, { fast: true, maxOutputTokens: 600, temperature: 1.1 });
    const o = extractJsonObject(ham);
    if (o?.ad) return { ikon: String(o.ikon || "🎯").slice(0, 8), ad: String(o.ad).slice(0, 110), ipucu: String(o.ipucu || "").slice(0, 160) };
  } catch (e) { console.warn("Haftanın görevi:", e); }
  const l = YEDEK.slice(0, Math.max(1, Math.min(3, seviye + 1))).flat().filter(x => !eskiler.includes(x[1])), [ikon, ad, ipucu] = (l.length ? l : YEDEK[0])[Math.floor(Math.random() * (l.length || YEDEK[0].length))];
  return { ikon, ad, ipucu };
}
function yaz(m, yeni) { Object.assign(m, yeni, { updatedAt: Date.now() }); saveLocal(); pushSharedToCloud(true); cizCb(); }
// Haftanın görevi yoksa kurar. Buluttan okunmadan kurulmaz, yoksa iki telefon iki ayrı görev verir.
export async function maceraHazirla() {
  if (mesgul || !ortakHazir() || maceraBu()) return;
  mesgul = true;
  try {
    const seviye = Math.min(4, maceraSeri()), o = await uret(seviye, canli().slice(0, 12).map(m => m.ad));
    if (!maceraBu()) {
      state.shared.macera = [...(state.shared.macera || []), { id: `m-${haftaBasi()}`, hafta: haftaBasi(), seviye, durum: "acik", updatedAt: Date.now(), ...o }];
      saveLocal();
      pushSharedToCloud(true);
    }
  } finally { mesgul = false; cizCb(); }
}
export async function maceraDegistir() {
  const m = maceraBu();
  if (!m || m.degisti || m.durum !== "acik" || mesgul) return;
  mesgul = true;
  cizCb();
  try { const o = await uret(m.seviye, canli().slice(0, 12).map(x => x.ad)); if (m.durum === "acik") yaz(maceraBu(), { ...o, degisti: true }); } finally { mesgul = false; cizCb(); }
}
export function maceraBitti() {
  const m = maceraBu();
  if (!m || m.durum !== "acik") return;
  const ani = prompt("Nasıldı? Tek cümle yeter (boş bırakabilirsin):");
  if (ani === null) return;
  yaz(m, { durum: "bitti", ani: ani.trim().slice(0, 200) });
  showToast(`🏅 ${maceraSeri()} hafta üst üste! Gelecek hafta biraz daha zor.`, { type: "success" });
  eseBildir("🏅 Haftanın görevi tamam", `${profileDisplayName()}: ${m.ad}`);
}
export function maceraHtml() {
  const m = maceraBu(), seri = maceraSeri(), gecmis = canli().filter(x => x !== m && x.durum === "bitti").slice(0, 8);
  return `<b>🎯 Haftanın görevi</b>${m ? `<div class="jv-macera"><div style="font-size:34px;">${escapeHtml(m.ikon)}</div><b>${escapeHtml(m.ad)}</b><div class="muted">${escapeHtml(m.ipucu)}</div><small class="muted">${SEVIYE[m.seviye] || ""}${seri ? ` • ${seri} hafta üst üste` : ""}</small>
      ${m.durum === "bitti" ? `<div>🏅 Yaptınız${m.ani ? `: “${escapeHtml(m.ani)}”` : ""}</div>` : `<div style="display:flex;gap:8px;justify-content:center;"><button class="btn btn-sm btn-green" onclick="maceraBitti()">✓ Yaptık</button>${m.degisti ? "" : `<button class="btn btn-sm btn-ghost" ${mesgul ? "disabled" : ""} onclick="maceraDegistir()">${mesgul ? "⏳" : "↻ Başka ver (1 hak)"}</button>`}</div>`}</div>`
    : `<div style="margin-top:8px;"><button class="btn btn-sm btn-cyan" ${mesgul ? "disabled" : ""} onclick="maceraIste()">${mesgul ? "⏳ Düşünüyorum" : "Bu haftanın görevini ver"}</button></div>`}
    ${gecmis.length ? `<details class="jv-proje"><summary>Yaptıklarınız (${gecmis.length})</summary>${gecmis.map(x => `<div class="jv-not"><span>${escapeHtml(x.ikon)} ${escapeHtml(x.ad)}${x.ani ? `<br /><small class="muted">“${escapeHtml(x.ani)}”</small>` : ""}</span></div>`).join("")}</details>` : ""}`;
}
export function maceraIste() {
  if (!ortakHazir()) { showToast("Bulut henüz okunmadı, birkaç saniye sonra tekrar dokun."); return; }
  maceraHazirla();
  cizCb();
}
// Ana ekranda yalnız cuma, cumartesi, pazar ve yapılmadıysa tek satır.
export function maceraSatiri() {
  const m = maceraBu(), g = new Date().getDay();
  return m?.durum === "acik" && [5, 6, 0].includes(g) ? `<button class="jv-sirada" onclick="jarvisMaceraAc()"><span class="muted">Görev</span> <b>${escapeHtml(m.ikon)}</b> <span>${escapeHtml(m.ad)}</span><span class="muted">›</span></button>` : "";
}
