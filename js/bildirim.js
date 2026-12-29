// Uygulamanın kendi bildirimi (web push). Göndermeyi ve saatli sırayı bildirim/worker.js yapar;
// adresi ve anahtarı rooms/{oda}/radar/bildirim belgesinden gelir, bu telefonda saklanır.
import { state, saveLocal } from "./state.js?v=9.48.10";
import { radarOku, pushPersonalToCloud } from "./firebase.js?v=9.48.10";
import { kalanIs } from "./simge.js?v=9.48.10";

const DEPO = "arslanlife_bildirim", HAFTA = 7 * 86400000;
const oku = () => { try { return JSON.parse(localStorage.getItem(DEPO)) || {}; } catch { return {}; } };
const yaz = (o) => { try { localStorage.setItem(DEPO, JSON.stringify(o)); } catch {} };
const ben = () => state.config?.profile || "alperen";

export const pushDestek = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const sunucuVar = () => Boolean(oku().url);
export const pushAcik = () => Boolean(state.config?.webBildirim && oku().url);

// Gövde düz metin gider: tarayıcı ön istek (CORS) atmaz, telefon kilitlenirken de yola çıkabilir.
export async function sunucu(veri, keepalive = false) {
  const { url, anahtar } = oku();
  if (!url) return null;
  try {
    const r = await fetch(url, { method: "POST", keepalive, body: JSON.stringify({ ...veri, anahtar }) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
// Ulaşan telefon varsa true. l: [{ kime, baslik, metin, id?, an? (sn), git?, sessiz?, rozet? }]
// rozet: simgedeki sayı. Hemen gidene kendiliğinden eklenir; saatli bildirimde eskimiş olabileceği için yalnız çağıran verirse gider.
export async function pushYolla(l, keepalive = false) {
  const r = await sunucu({ is: "yolla", l: l.map(({ git, ...b }) => ({ ...(b.an || b.kime === "herkes" ? {} : { rozet: kalanIs(undefined, b.kime) }), ...b, adres: git ? `?open=${git}` : "" })) }, keepalive);
  return (r?.alan || []).some(n => n > 0);
}
export const pushSil = (l, keepalive = false) => sunucu({ is: "sil", l }, keepalive).then(r => Boolean(r?.ok));

const anahtarBayt = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const ayniAnahtar = (a, s) => { const x = a?.options?.applicationServerKey; if (!x) return true; const p = new Uint8Array(x), q = anahtarBayt(s); return p.length === q.length && p.every((v, i) => v === q[i]); };

async function kaydol() {
  const d = oku(), kayit = await navigator.serviceWorker.register("./sw.js").then(() => navigator.serviceWorker.ready);
  let a = await kayit.pushManager.getSubscription();
  if (a && !ayniAnahtar(a, d.acik)) { await a.unsubscribe(); a = null; }
  a = a || await kayit.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: anahtarBayt(d.acik) });
  if (d.uc === a.endpoint && d.kisi === ben() && Date.now() - (d.ts || 0) < HAFTA) return true;
  const r = await sunucu({ is: "kaydol", kisi: ben(), abonelik: a.toJSON() });
  if (!r?.ok) return false;
  if (d.uc && d.uc !== a.endpoint) sunucu({ is: "cik", uc: d.uc });
  yaz({ ...oku(), uc: a.endpoint, kisi: ben(), ts: Date.now() });
  return true;
}
function isaretle(acik) {
  if (Boolean(state.config.webBildirim) === acik) return;
  state.config.webBildirim = acik;
  saveLocal();
  pushPersonalToCloud(true);
}

// Dokunuşla çağrılır: iPhone izin penceresini yalnız o zaman açar. "" ya da kişiye söylenecek engeli döner.
export async function pushAc() {
  if (!pushDestek()) return /iPhone|iPad/.test(navigator.userAgent) ? "Bunun için ArslanLife'ı ana ekrandaki simgesinden aç." : "Bu tarayıcı bildirimi desteklemiyor.";
  const izin = await Notification.requestPermission();
  if (izin !== "granted") return "Telefon izin vermedi. iPhone'da Ayarlar, Bildirimler, ArslanLife'tan açabilirsin.";
  if (!sunucuVar() && !await adresTazele()) return "Bildirim sunucusu henüz kurulmamış.";
  try {
    if (!await kaydol()) return "Bildirim sunucusu yanıt vermedi, biraz sonra yeniden dene.";
  } catch (e) { console.warn("Bildirim kaydı:", e?.name || e); return "Telefon bildirime kaydolamadı, uygulamayı kapatıp yeniden dene."; }
  isaretle(true);
  document.dispatchEvent(new Event("arslan:sira"));
  return "";
}
export async function pushKapat() {
  const d = oku();
  if (d.uc) await sunucu({ is: "cik", uc: d.uc });
  try { await (await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription())?.unsubscribe(); } catch {}
  yaz({ url: d.url, anahtar: d.anahtar, acik: d.acik });
  isaretle(false);
}

async function adresTazele() {
  const b = await radarOku("bildirim");
  if (!b?.url || !b.acik) return false;
  const d = oku();
  // Sunucu yeniden kurulduysa eski kayıt geçmez, ts silinince telefon yeniden kaydolur.
  if (d.url !== b.url || d.anahtar !== b.anahtar || d.acik !== b.acik) yaz({ ...d, url: b.url, anahtar: b.anahtar, acik: b.acik, ts: 0 });
  return true;
}
// Açılışta adresi tazeler; telefon kaydını düşürdüyse sormadan yeniler.
export async function pushTazele() {
  if (!await adresTazele() && !sunucuVar()) return;
  if (!state.config.webBildirim || !pushDestek()) return;
  if (Notification.permission !== "granted") { isaretle(false); return; }
  try { await kaydol(); } catch (e) { console.warn("Bildirim kaydı:", e?.name || e); }
}
export function bildirimBasla(ac) {
  setTimeout(() => pushTazele().catch(() => {}), 9000);
  // Açık uygulamada bildirime dokununca sayfa yenilenmeden ilgili ekrana gidilir (sw.js).
  navigator.serviceWorker?.addEventListener("message", (o) => { if (o.data?.tur === "bildirim") ac(String(o.data.adres || "")); });
}
