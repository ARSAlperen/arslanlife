// İki telefonu eşleştirme: ayarlar karekodla ya da kopyalanan kodla taşınır, kod on dakikada geçersiz olur.
// Anahtarlar hiçbir sunucuya yazılmaz. Karekod parçalara bölünür ve sırayla döner: her kare seyrek kaldığından kolay okunur, tek karenin fotoğrafı işe yaramaz.
import { state, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { parseFirebaseConfig } from "./firebase.js?v=9.48.10";
import { ozelAc, ozelKapali } from "./security.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";

export const ESLESTIR_OMUR = 10 * 60000;
const ON = "ARSLAN-PAIR:", PARCA_BOY = 230;
const ALAN = { r: "room", f: "firebaseRaw", t: "tmdbKey", o: "omdbKey", l: "mdblistKey", pp: "platKey", v: "tavilyKey", h: "mapsKey", g: "geminiKey", mg: "appleMusicGym", mv: "appleMusicVolleyball" };
// Yalnız aynı kişinin yeni telefonuna giden alanlar; eşin telefonu kendi girişini ve bildirim kanalını kullanır.
const KISISEL = { e: "authEmail", s: "authPass", n: "ntfyTopic" };
const KITAPLIK = {
  yaz: ["qrcode", "qrcode-generator@1.4.4/qrcode.js", "sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k"],
  oku: ["Html5Qrcode", "html5-qrcode@2.3.8/html5-qrcode.min.js", "sha384-c9d8RFSL+u3exBOJ4Yp3HUJXS4znl9f+z66d1y54ig+ea249SpqR+w1wyvXz/lk+"]
};
let uygula = async () => {}, kime = "es", kod = "", bitis = 0, sayac = 0, donme = 0, okuyucu = null, parca = {}, acilis = 0;
export function eslestirKur(fn) { uygula = fn; }

const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const b64Coz = (s) => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));

export function kodYap(kim = kime, t = Date.now()) {
  const c = state.config, ben = c.profile || "alperen", o = { z: t, p: kim === "ben" ? ben : partnerProfileId(ben) };
  for (const [k, ad] of Object.entries(kim === "ben" ? { ...ALAN, ...KISISEL } : ALAN)) if (c[ad]) o[k] = String(c[ad]).trim();
  const cfg = parseFirebaseConfig(o.f || "").config;
  if (cfg) o.f = JSON.stringify(cfg);
  return ON + b64(JSON.stringify(o));
}
// { ayar, profil } döner; süresi geçmiş ya da bozuk kodda anlaşılır bir hata atar.
export function kodCoz(ham, simdi = Date.now()) {
  const s = String(ham || "").replace(/\s+/g, "");
  let o = null;
  try { o = JSON.parse(b64Coz(s.startsWith(ON) ? s.slice(ON.length) : s)); } catch {}
  if (!o || typeof o !== "object") throw new Error("Bu bir eşleştirme kodu değil ya da eksik kopyalanmış.");
  if (!Number.isFinite(o.z)) throw new Error("Bu kod eski sürümden. Öbür telefonu güncelleyip yeni kod al.");
  if (Math.abs(simdi - o.z) > ESLESTIR_OMUR) throw new Error("Kodun süresi dolmuş. Öbür telefonda yenisini aç.");
  const ayar = {};
  for (const [k, ad] of Object.entries({ ...ALAN, ...KISISEL })) if (typeof o[k] === "string" && o[k]) ayar[ad] = o[k];
  if (ayar.room) ayar.room = ayar.room.replace(/\s+/g, "").toUpperCase();
  return { ayar, profil: ["alperen", "zeynep"].includes(o.p) ? o.p : "" };
}
export function parcala(k) {
  const govde = k.slice(ON.length), n = Math.ceil(govde.length / PARCA_BOY), no = Math.random().toString(36).slice(2, 6);
  return Array.from({ length: n }, (_, i) => `AL2|${no}|${i + 1}|${n}|${govde.slice(i * PARCA_BOY, (i + 1) * PARCA_BOY)}`);
}
// Okunan kareyi biriktirir; hepsi gelince kodun tamamını, gelmediyse { var, n } döner.
export function parcaEkle(depo, yazi) {
  if (String(yazi).startsWith(ON)) return { kod: String(yazi) };
  const m = String(yazi).match(/^AL2\|(\w+)\|(\d+)\|(\d+)\|(.+)$/);
  if (!m) return null;
  if (depo.no !== m[1]) { depo.no = m[1]; depo.l = {}; }
  depo.l[m[2]] = m[4];
  const n = Number(m[3]), gelen = Object.keys(depo.l).length;
  return gelen < n ? { var: gelen, n } : { kod: ON + Array.from({ length: n }, (_, i) => depo.l[i + 1]).join("") };
}

function kitaplik(ne) {
  const [ad, yol, integrity] = KITAPLIK[ne];
  if (window[ad]) return Promise.resolve();
  const dene = (kok) => new Promise((ok, hata) => { const s = Object.assign(document.createElement("script"), { src: kok + yol, integrity, crossOrigin: "anonymous", onload: ok, onerror: hata }); document.head.appendChild(s); });
  return dene("https://cdn.jsdelivr.net/npm/").catch(() => dene("https://unpkg.com/"));
}

function pencere(html) {
  let el = document.getElementById("esPencere");
  if (!el) {
    el = Object.assign(document.createElement("div"), { id: "esPencere", className: "modal-backdrop es-pencere", onclick: (ev) => { if (ev.target === el) eslestirKapat(); } });
    document.body.appendChild(el);
  }
  el.innerHTML = `<div class="modal">${html}</div>`;
}
const acikMi = () => Boolean(document.getElementById("esPencere"));
function kameraDur() { const o = okuyucu; okuyucu = null; if (o) o.stop().then(() => o.clear()).catch(() => {}); }
export function eslestirKapat() {
  acilis++; clearInterval(sayac); clearInterval(donme); kameraDur();
  kod = ""; parca = {};
  document.getElementById("esPencere")?.remove();
}
document.addEventListener("visibilitychange", () => { if (document.hidden && acikMi()) eslestirKapat(); });

export function eslestirGoster(kim = "es") {
  if (ozelKapali()) { ozelAc(() => eslestirGoster(kim)); return; }
  if (!(state.config.firebaseRaw || "").trim()) { showToast("Bu telefon buluta bağlı değil, önce onu bağla.", { type: "error" }); return; }
  eslestirKapat();
  kime = kim === "ben" ? "ben" : "es"; kod = kodYap(kime); bitis = Date.now() + ESLESTIR_OMUR;
  const es = profileDisplayName(partnerProfileId(state.config.profile || "alperen"));
  pencere(`<h3>Öbür telefonu eşleştir</h3>
    <div class="row es-kim"><button class="chip${kime === "es" ? " active" : ""}" onclick="eslestirGoster('es')">${escapeHtml(es)} için</button><button class="chip${kime === "ben" ? " active" : ""}" onclick="eslestirGoster('ben')">Benim yeni telefonum</button></div>
    <div id="esKare" class="es-kare" role="img" aria-label="Eşleştirme karekodu">Hazırlanıyor</div>
    <p id="esSure" class="es-sure"></p>
    <p class="muted">Öbür telefonda Ayarlar, Bağlantılar, Karekod okut. Kareler kendiliğinden değişir, telefonu sabit tut.</p>
    <p class="muted">${kime === "ben" ? "Giriş bilgin ve bildirim kanalın da taşınır." : "Senin giriş bilgin ve bildirim kanalın taşınmaz."} Karekodda anahtarların var, başkasına gösterme.</p>
    <div class="row"><button class="btn btn-sm btn-ghost" onclick="eslestirKopyala()">Kodu kopyala</button><button class="btn btn-sm btn-ghost" onclick="eslestirKapat()">Kapat</button></div>`);
  const tik = () => {
    const k = Math.ceil((bitis - Date.now()) / 1000), el = document.getElementById("esSure");
    if (k > 0) { if (el) el.textContent = `${Math.floor(k / 60)}.${String(k % 60).padStart(2, "0")} sonra geçersiz olur`; return; }
    clearInterval(sayac); clearInterval(donme); kod = "";
    if (el) el.textContent = "";
    const kare = document.getElementById("esKare");
    if (kare) kare.innerHTML = `<button class="btn btn-cyan" onclick="eslestirGoster('${kime}')">Süresi doldu, yenisini göster</button>`;
  };
  tik(); sayac = setInterval(tik, 1000);
  const no = acilis;
  kitaplik("yaz").then(() => {
    if (no !== acilis) return;
    const kareler = parcala(kod);
    // Kamera bir deseni okuyamazsa takılmasın diye her parça iki ayrı desenle, sırayla gösterilir.
    const l = ["M", "L"].flatMap(sev => kareler.map((p, i, h) => { const q = window.qrcode(0, sev); q.addData(p, "Byte"); q.make(); return `${q.createSvgTag({ cellSize: 4, margin: 16, scalable: true })}<span>${i + 1} / ${h.length}</span>`; }));
    let i = 0;
    const ciz = () => { const el = document.getElementById("esKare"); if (el) el.innerHTML = l[i++ % l.length]; };
    ciz(); donme = setInterval(ciz, 1300);
  }).catch(() => { const el = document.getElementById("esKare"); if (no === acilis && el) el.textContent = "Karekod hazırlanamadı. İnternete bak ya da kodu kopyala."; });
}
export async function eslestirKopyala() {
  if (!kod) { showToast("Kodun süresi doldu, yenisini göster.", { type: "error" }); return; }
  try { await navigator.clipboard.writeText(kod); showToast("Kod kopyalandı, on dakika geçerli.", { type: "success" }); } catch { prompt("Kodu elle kopyala:", kod); }
}

async function gelen(ham) {
  let k;
  try { k = kodCoz(ham); } catch (e) { showToast(e.message, { type: "error", duration: 5000 }); return false; }
  eslestirKapat();
  await uygula(k);
  return true;
}
export async function eslestirOkut() {
  eslestirKapat();
  pencere(`<h3>Karekod okut</h3><div id="esOkuyucu" class="es-okuyucu"></div><p id="esDurum" class="es-sure" aria-live="polite">Kamera açılıyor</p>
    <div class="row"><button class="btn btn-sm btn-ghost" onclick="eslestirYapistir()">Kodu yapıştır</button><button class="btn btn-sm btn-ghost" onclick="eslestirKapat()">Kapat</button></div>`);
  const no = acilis, soz = (s) => { const el = document.getElementById("esDurum"); if (no === acilis && el) el.textContent = s; };
  let son = "";
  const okundu = (yazi) => {
    if (no !== acilis || yazi === son) return;
    son = yazi;
    const s = parcaEkle(parca, yazi);
    if (!s) soz("Bu ArslanLife karekodu değil.");
    else if (s.kod) { parca = {}; gelen(s.kod).then(ok => { if (!ok) soz("Öbür telefonda yeni karekod aç."); }); }
    else soz(`${s.n} karenin ${s.var} tanesi okundu, sabit tut`);
  };
  let o = null;
  try {
    await kitaplik("oku");
    if (no !== acilis) return;
    o = new window.Html5Qrcode("esOkuyucu", { verbose: false, formatsToSupport: [0] });
    await o.start({ facingMode: "environment" }, { fps: 12 }, okundu, () => {});
    if (no !== acilis) { o.stop().then(() => o.clear()).catch(() => {}); return; } // kamera açılırken pencere kapandı
    okuyucu = o;
    document.querySelector("#esOkuyucu video")?.setAttribute("playsinline", "");
    soz("Öbür telefondaki karekoda tut");
  } catch (e) { console.warn("Eşleştirme kamerası:", e?.name || e); soz("Kamera açılamadı. Öbür telefonda kodu kopyalayıp burada yapıştırabilirsin."); }
}
export async function eslestirYapistir() {
  let ham = "";
  try { ham = (await navigator.clipboard.readText()) || ""; } catch {}
  if (!ham.trim().startsWith(ON)) ham = prompt("Öbür telefondan kopyaladığın kodu yapıştır:") || "";
  if (ham.trim()) await gelen(ham);
}
