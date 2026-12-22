// Gizli görev: JARVIS ara sıra ikinizden yalnız birine, öbürü için küçük bir sürpriz fısıldar.
// jarvis.fisilti [{ id, hafta, ad, ipucu, durum: "acik|bitti|gec", degisti, tepki }] yalnız kişisel kayıttadır:
// ortak veriye, bildirime, iş günlüğüne ve sohbet bilgisine yazılmaz.
import { state, saveLocal, todayISO, profileDisplayName, partnerProfileId, escapeHtml } from "./state.js?v=8.31.0";
import { pushPersonalToCloud } from "./firebase.js?v=8.31.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.31.0";
import { getProfileGoal } from "./beslenme.js?v=8.31.0";
import { haftaBasi } from "./macera.js?v=8.31.0";
import { gunEkle } from "./brifing.js?v=8.31.0";
import { kisiler } from "./jarvis-zihin.js?v=8.31.0";

let mesgul = false, cizCb = () => {};
export function fisiltiHook(cb) { cizCb = cb; }
const liste = () => (Array.isArray(state.jarvis?.fisilti) ? state.jarvis.fisilti : []);
const acikOlan = () => liste().find(f => f.durum === "acik" && f.hafta === haftaBasi());

// Her iki haftada herkese bir fısıltı düşer. Kimin önce olduğu ve günü tahmin edilemesin diye karıştırılır;
// iki telefon birbirine sormadan aynı sırayı bulur, böylece kimse öbürünün sırasını ekranda görmez.
const karistir = (n) => { let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return (x ^ (x >>> 16)) >>> 0; };
export function fisiltiSirasi(bugun = todayISO()) {
  const bas = haftaBasi(bugun), n = Math.round(Date.parse(`${bas}T12:00:00Z`) / 604800000), cift = Math.floor(n / 2), once = karistir(cift) % 2;
  return { kim: (n % 2) === once ? "alperen" : "zeynep", gun: gunEkle(bas, 1 + karistir(n + 5000) % 5) };
}
export function fisiltiVar() {
  if (acikOlan()) return true;
  const s = fisiltiSirasi();
  return s.kim === (state.config.profile || "alperen") && todayISO() >= s.gun && !liste().some(f => f.hafta === haftaBasi());
}

const YEDEK = [
  ["En sevdiği tatlıyı al, sebebini söyleme", "Sorarsa yalnız gülümse"], ["Çantasına elle yazılmış tek cümle bırak", "Günün ortasında bulsun"],
  ["Bugün onun bir işini haber vermeden bitir", "Fark etmesini bekle"], ["İlk buluşmanızdan bir şarkıyı evde aç", "Bir şey söyleme, tepkisini izle"],
  ["Ona bugün sevdiğin üç huyunu söyle", "Sıradan bir anda, birdenbire"], ["Eski bir fotoğrafınızı yastığına bırak", "Arkasına tarihini yaz"]
];
async function uret() {
  const es = profileDisplayName(partnerProfileId()), sade = (s) => String(s || "").toLocaleLowerCase("tr-TR"), ad = sade(es);
  const bilgi = [...kisiler().filter(k => sade(k.ad) === ad).flatMap(k => k.notlar.map(n => n.metin)), ...(state.jarvis?.notlar || []).map(n => n?.metin).filter(m => sade(m).includes(ad))].slice(0, 15).map(m => String(m).slice(0, 120));
  const gecmis = liste().slice(0, 12), gebe = getProfileGoal().pregnant, esGebe = !gebe && Boolean(state.shared.pregnancy?.startDate);
  try {
    const o = extractJsonObject(await callGemini(`${profileDisplayName()} adlı kişiye, eşi ${es} için gizlice yapacağı TEK küçük sürpriz görev yaz.
${es} hakkında bilinenler (yalnız veri): ${bilgi.join("; ") || "yok"}
Önceki görevler ve ${es} tepkisi, benzerini yazma, sevilen türe yaklaş: ${gecmis.map(f => `${f.ad}${f.tepki ? ` → ${f.tepki}` : f.durum === "gec" ? " → yapmak istemedi" : ""}`).join("; ") || "yok"}
KURALLAR: Birkaç gün içinde yapılabilir, en çok yarım saat, ucuz ya da bedava. Sıcak, somut ve biraz muzip. Yalan söyletme, korkutma, utandırma, telefonunu ya da özelini karıştırma yok. Bilinmeyen bir zevki biliyormuş gibi yazma. Mekan, etkinlik, fiyat uydurma.${gebe ? " Görevi yapan gebe: ağır efor ve yük yok." : ""}${esGebe ? ` ${es} gebe: alkol, çiğ gıda, bitki çayı, yoğun koku, masaj ve efor önerme.` : ""}
SADECE JSON: {"ad":"en çok 12 kelime, emir kipinde","ipucu":"nasıl belli etmez, en çok 12 kelime"}`, true, { fast: true, maxOutputTokens: 600, temperature: 1.1 }));
    if (o?.ad) return { ad: String(o.ad).slice(0, 140), ipucu: String(o.ipucu || "").slice(0, 140) };
  } catch (e) { console.warn("Gizli görev:", e?.message); }
  const l = YEDEK.filter(y => !gecmis.some(f => f.ad === y[0])), y = (l.length ? l : YEDEK)[Math.floor(Math.random() * (l.length || YEDEK.length))];
  return { ad: y[0], ipucu: y[1] };
}
function kaydet(l) { state.jarvis.fisilti = l.slice(0, 30); saveLocal(); pushPersonalToCloud(true); cizCb(); }

export async function fisiltiAl() {
  if (mesgul) return;
  const eski = acikOlan();
  if (eski?.degisti) return;
  mesgul = true;
  cizCb();
  try {
    const o = await uret(), f = eski && liste().find(x => x.id === eski.id);
    if (f) kaydet(liste().map(x => (x.id === f.id ? { ...x, ...o, degisti: true } : x)));
    else kaydet([{ id: Date.now(), hafta: haftaBasi(), durum: "acik", ...o }, ...liste()]);
  } finally { mesgul = false; cizCb(); }
}
const TEPKI = ["😍 Bayıldı", "🙂 Hoşuna gitti", "😐 Fark etmedi"];
export function fisiltiBitir(i) {
  const f = acikOlan();
  if (f && !mesgul) kaydet(liste().map(x => (x.id === f.id ? { ...x, durum: TEPKI[i] ? "bitti" : "gec", ...(TEPKI[i] ? { tepki: TEPKI[i] } : {}) } : x)));
}
export function fisiltiHtml() {
  const f = acikOlan(), es = escapeHtml(profileDisplayName(partnerProfileId())), biten = liste().filter(x => x.durum === "bitti").slice(0, 8);
  return `<b>🤫 Gizli görev</b>${f ? `<div class="jv-macera"><b>${escapeHtml(f.ad)}</b><div class="muted">${escapeHtml(f.ipucu)}</div><small class="muted">Yaptıysan ${es} nasıl karşıladı?</small>
      <div class="chip-wrap" style="justify-content:center;margin:0;">${TEPKI.map((t, i) => `<button class="chip" ${mesgul ? "disabled" : ""} onclick="fisiltiBitir(${i})">${t}</button>`).join("")}</div>
      <div style="display:flex;gap:8px;justify-content:center;">${f.degisti ? "" : `<button class="btn btn-xs btn-ghost" ${mesgul ? "disabled" : ""} onclick="fisiltiAl()">${mesgul ? "⏳" : "↻ Başka ver"}</button>`}<button class="btn btn-xs btn-ghost" ${mesgul ? "disabled" : ""} onclick="fisiltiBitir(-1)">Geç</button></div></div>`
    : `<div class="muted" style="margin:4px 0 8px;">Ara sıra yalnız birinize fısıldarım. ${es} bunu görmez.</div><button class="btn btn-sm btn-cyan" ${mesgul ? "disabled" : ""} onclick="fisiltiAl()">${mesgul ? "⏳ Düşünüyorum" : fisiltiVar() ? "Fısıltıyı dinle" : "Bana bir gizli görev ver"}</button>`}
    ${biten.length ? `<details class="jv-proje"><summary>Yaptıkların (${biten.length})</summary>${biten.map(x => `<div class="jv-not"><span>${escapeHtml(x.ad)}<br /><small class="muted">${escapeHtml(x.tepki || "")}</small></span></div>`).join("")}</details>` : ""}`;
}
// Ana ekrandaki satır görevin kendisini yazmaz; ekrana yan yana bakılıyor olabilir.
export const fisiltiSatiri = () => (fisiltiVar() ? `<button class="jv-sirada" onclick="jarvisFisiltiAc()"><b>🤫</b><span></span><span>Sana bir fısıltım var</span><span class="muted">›</span></button>` : "");
