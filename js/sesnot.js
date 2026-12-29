// Göreve ya da eşe bırakılan nota ses: en çok 60 saniye. Ses rooms/{oda}/radar/ses_<id> içinde durur, görevde yalnız { id, sn } yazar.
import { radarOku, radarYaz } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";

const EN_COK = 60;
let kayit = null, bekleyen = null, ciz = () => {};
// Gitmeyen ses uygulama kapanınca kaybolmasın.
const BEKLEYEN = "arslanlife_ses_bekleyen";
const sakla = () => { try { if (bekleyen) localStorage.setItem(BEKLEYEN, JSON.stringify({ ...bekleyen, gidiyor: false })); else localStorage.removeItem(BEKLEYEN); } catch {} };
try { bekleyen = JSON.parse(globalThis.localStorage?.getItem(BEKLEYEN)) || null; } catch {}
let calan = null, calanId = 0;
const bellek = {};
let hedefler = {};
// hedefler: { gorev: (ses) => …, not: (ses) => … }. Kayıt hangi ekranda başladıysa oraya döner.
export function sesKur(l, yenile) { hedefler = l; ciz = yenile; }

const sure = (sn) => `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, "0")}`;
export const sesHtml = (it) => (it.ses?.id ? `<button class="ses-cal" onclick="event.stopPropagation();sesCal(${Number(it.ses.id)})">${calanId === it.ses.id ? "⏸" : "▶"} Sesli not ${sure(Number(it.ses.sn) || 0)}</button>` : "");
export function sesKutusu(hedef = "gorev") {
  if ((kayit || bekleyen)?.hedef !== hedef) return "";
  if (kayit) return `<div class="ses-kutu"><span><i></i> <b id="sesSure">${sure(gecen())}</b></span><button class="btn btn-sm btn-ghost" onclick="sesVazgec()">Vazgeç</button><button class="btn btn-sm btn-green" onclick="sesBitir()">Bitir ve ekle</button></div>`;
  if (bekleyen) return `<div class="ses-kutu"><span>${bekleyen.gidiyor ? "Ses gönderiliyor…" : "Ses gitmedi, burada duruyor."}</span>${bekleyen.gidiyor ? "" : `<button class="btn btn-sm btn-ghost" onclick="sesVazgec()">Sil</button><button class="btn btn-sm btn-green" onclick="sesGonder()">Yeniden dene</button>`}</div>`;
  return "";
}
const gecen = () => Math.min(EN_COK, Math.round((Date.now() - kayit.bas) / 1000));
const kapat = (k) => { clearInterval(k.sayac); k.akis.getTracks().forEach(t => t.stop()); };

export async function sesBasla(hedef = "gorev") {
  if (kayit || bekleyen) return;
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { showToast("Bu telefonda ses kaydı açılamıyor.", { type: "error" }); return; }
  let akis;
  try { akis = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { showToast("Mikrofon izni verilmedi. iPhone Ayarları'ndan açabilirsin.", { type: "error", duration: 4500 }); return; }
  if (kayit) { akis.getTracks().forEach(t => t.stop()); return; }
  try {
    sesDur();
    const tur = ["audio/mp4", "audio/webm"].find(t => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(akis, { ...(tur ? { mimeType: tur } : {}), audioBitsPerSecond: 32000 }), k = { r, akis, parca: [], bas: Date.now(), iptal: false, hedef };
    r.ondataavailable = (e) => { if (e.data?.size) k.parca.push(e.data); };
    r.onstop = () => bitti(k);
    k.sayac = setInterval(() => { const el = document.getElementById("sesSure"); if (el) el.textContent = sure(gecen()); if (Date.now() - k.bas >= EN_COK * 1000) sesBitir(); }, 500);
    r.start();
    kayit = k;
  } catch { akis.getTracks().forEach(t => t.stop()); showToast("Ses kaydı başlatılamadı.", { type: "error" }); }
  ciz();
}
export function sesBitir() { if (kayit?.r.state === "recording") { kayit.sn = Math.max(1, gecen()); kayit.r.stop(); } }
export function sesVazgec() {
  if (kayit) { kayit.iptal = true; if (kayit.r.state === "recording") kayit.r.stop(); else bitti(kayit); return; }
  bekleyen = null; sakla(); ciz();
}
async function bitti(k) {
  if (kayit !== k) return;
  if (!k.sn) k.sn = Math.max(1, gecen());
  kapat(k); kayit = null;
  if (k.iptal || !k.parca.length) { if (!k.iptal) showToast("Ses alınamadı, bir daha dene.", { type: "error" }); ciz(); return; }
  const veri = await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(""); f.readAsDataURL(new Blob(k.parca, { type: k.r.mimeType || "audio/mp4" })); });
  // Firestore belgesi en çok 1 MB alır.
  if (!veri || veri.length > 950000) { showToast("Ses kaydedilemedi, daha kısa bir kayıt dene.", { type: "error" }); ciz(); return; }
  bekleyen = { id: Date.now(), sn: k.sn, veri, hedef: k.hedef };
  sakla();
  sesGonder();
}
// Görev ancak ses buluta gidince eklenir; yoksa eşin çalmayan bir not görür.
export async function sesGonder() {
  const b = bekleyen;
  if (!b || b.gidiyor) return;
  b.gidiyor = true; ciz();
  const oldu = await Promise.race([radarYaz(`ses_${b.id}`, { veri: b.veri, sn: b.sn, ts: b.id }), new Promise(ok => setTimeout(() => ok(false), 20000))]);
  b.gidiyor = false;
  if (bekleyen !== b) return;
  if (!oldu) { ciz(); return; }
  bellek[b.id] = b.veri; bekleyen = null; sakla();
  hedefler[b.hedef]({ id: b.id, sn: b.sn });
}

function sesDur() { if (calan) { calan.pause(); calan = null; } calanId = 0; }
export async function sesCal(id) {
  if (calanId === id) { sesDur(); ciz(); return; }
  sesDur();
  if (!bellek[id]) bellek[id] = (await radarOku(`ses_${id}`))?.veri || "";
  if (!/^data:audio\//.test(bellek[id])) { delete bellek[id]; showToast("Ses şu an alınamadı, internete bak.", { type: "error" }); return; }
  const a = new Audio(bellek[id]);
  a.onended = a.onerror = () => { if (calan === a) { sesDur(); ciz(); } };
  calan = a; calanId = id;
  // iPhone, ses internetten gelirken geçen süre yüzünden çalmayı reddedebilir; ikinci dokunuşta ses hazırdır.
  try { await a.play(); } catch { if (calan === a) { sesDur(); showToast("Ses hazır, bir daha dokun."); } }
  ciz();
}
document.addEventListener("visibilitychange", () => { if (document.hidden) { sesBitir(); } });
