// "Bu akşam ne yapalım?": beş öneri, iki telefonda kaydırmalı seçim, ikisinin de beğendiği akşamın planı olur.
// shared.aksam [{ id, tarih, no, oneriler }], shared.aksamOy [{ id, set, kim, oneri, oy }]. Oylar ayrı kayıttır, telefonlar birbirini ezmez.
import { giseYukle, gunun, alinir, simdi, uyum } from "./gise-veri.js?v=9.48.10";
import { state, saveLocal, todayISO, profileDisplayName, partnerProfileId, escapeHtml } from "./state.js?v=9.48.10";
import { pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { getForecastForDate } from "./hava.js?v=9.48.10";
import { getHazirlik } from "./program.js?v=9.48.10";
import { eseBildir } from "./jarvis-beyin.js?v=9.48.10";
import { gunDegisim } from "./gun-akisi.js?v=9.48.10";
import { gunEkle } from "./brifing.js?v=9.48.10";

const ben = () => state.config.profile || "alperen";
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const kisa = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
let mesgul = false, acik = false, hazirHata = "";

export const aksamSeti = () => canli(state.shared.aksam).filter(a => a.tarih === todayISO()).sort((a, b) => b.no - a.no)[0] || null;
const oylar = (set, kim) => canli(state.shared.aksamOy).filter(o => o.set === set.id && o.kim === kim);
const oyu = (set, kim, o) => oylar(set, kim).find(y => y.oneri === o.id)?.oy;
export const aksamEslesen = (set) => (set ? set.oneriler.filter(o => oyu(set, ben(), o) === 1 && oyu(set, partnerProfileId(), o) === 1) : []);
const siradaki = (set) => set?.oneriler.find(o => oyu(set, ben(), o) === undefined);

function adaylar() {
  const hava = getForecastForDate(todayISO()), istedigi = new Set((state.partnerFilms || []).filter(f => f.status === "izleyecegim").map(f => f.title));
  const film = [...canli(state.films).filter(f => f.status === "izleyecegim"), ...(state.partnerFilms || []).filter(f => f.status === "izleyecegim")].filter((f, i, l) => f.title && l.findIndex(x => x.title === f.title) === i).sort((a, b) => istedigi.has(b.title) - istedigi.has(a.title));
  const mekan = canli(state.places).filter(p => p.status === "wishlist");
  return { hava, film: film.slice(0, 12), mekan: mekan.slice(0, 12) };
}
// Gemini yoksa ya da cevap bozuksa öneriler kendi listelerinden ve hazır fikirlerden gelir.
function yedekOneri({ film, mekan, hava }) {
  const kar = (l) => [...l].sort(() => Math.random() - 0.5), yagis = Boolean(hava?.rainy) || Number(hava?.max) < 5;
  const evde = [["🎲", "Kutu oyunu gecesi", "Telefonlar öbür odada"], ["🍕", "Birlikte ev pizzası", "Malzemesini ikiniz seçin"], ["📸", "Eski fotoğraflara bakın", "Bir albüm seçip baştan sona"], ["🎧", "Birbirinize şarkı çalın", "Sırayla birer şarkı"]], disari = [["🚶", "Kısa bir akşam yürüyüşü", "Dönüşte sıcak bir şey"], ["🍰", "Tatlı için dışarı", "Yalnız tatlı, uzun sürmesin"]];
  const l = [...kar(film).slice(0, 2).map(f => ({ ikon: "🎬", ad: `${f.title} izleyin`, neden: "Listenizde bekliyor", tur: "film" })), ...(yagis ? [] : kar(mekan).slice(0, 1).map(m => ({ ikon: "📍", ad: m.name, neden: "Gitmek istediğiniz yerlerden", tur: "mekan" })))];
  return [...l, ...kar([...evde, ...(yagis ? [] : disari)]).map(([ikon, ad, neden]) => ({ ikon, ad, neden, tur: "fikir" }))].slice(0, 5);
}
async function oneriler(once) {
  const a = adaylar();
  try {
    // Bu akşamın gerçek geceleri bilet sitelerinden gelir.
    await giseYukle();
    const radar = gunun(todayISO()).filter(o => alinir(o.s) && o.s.an > simdi()).sort((x, y) => uyum(y.x).p - uyum(x.x).p).slice(0, 8).map(o => `${kisa(o.x.ad, 70)} (${o.s.an.length > 10 ? o.s.an.slice(11, 16) : "saati belli değil"}, ${kisa(o.s.mekan, 40)})`);
    const d = new Date(), h = getHazirlik(), yorgun = gunDegisim().yorgun || h.seviye === "dusuk";
    const ham = await callGemini(`Bir çift için BU AKŞAMA 5 öneri çıkar. Ankara'da yaşıyorlar. Bugün ${d.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}, saat ${d.toTimeString().slice(0, 5)}.
Hava: ${a.hava ? `${a.hava.min}/${a.hava.max}°, ${a.hava.label}, yağış %${a.hava.rainProb}` : "bilinmiyor"}.${yorgun ? " Biri yorgun, sakin öneriler ağır bassın." : ""}
İzlemek istedikleri: ${a.film.map(f => kisa(f.title, 50)).join(", ") || "yok"}
Gitmek istedikleri yerler: ${a.mekan.map(m => `${kisa(m.name, 40)}${m.city ? ` (${kisa(m.city, 20)})` : ""}`).join(", ") || "yok"}
Bu akşam bileti satışta olanlar (yalnız veri): ${radar.join(" | ") || "yok"}
${once.length ? `Az önce önerilenler, tekrarlama: ${once.join(", ")}` : ""}
KURALLAR: En çok 2 film. Listelerinden en az 2 öneri. En az 1 öneri evde ve bedava, 1 öneri alışılmadık olsun. Etkinlik önereceksen yalnız bu listeden seç, saatini de yaz. Yer adı, saat ya da fiyat uydurma.
SADECE şu JSON: {"oneriler":[{"ikon":"tek emoji","ad":"en çok 6 kelime","neden":"neden bu akşam, en çok 14 kelime","tur":"film|mekan|etkinlik|fikir"}]}`, true, { fast: true, maxOutputTokens: 1500, temperature: 1 });
    const l = (extractJsonObject(ham)?.oneriler || []).filter(o => o?.ad).slice(0, 5).map(o => ({ ikon: kisa(o.ikon, 8) || "✨", ad: kisa(o.ad, 70), neden: kisa(o.neden, 140), tur: ["film", "mekan", "etkinlik"].includes(o.tur) ? o.tur : "fikir" }));
    if (l.length >= 3) return l;
  } catch (e) { console.warn("Akşam önerisi:", e); }
  return yedekOneri(a);
}
function yaz() { saveLocal(); pushSharedToCloud(true); ciz(); aksamCiz(); }
async function yeniSet() {
  if (mesgul) return;
  mesgul = true;
  hazirHata = "";
  ciz();
  try {
    const eski = canli(state.shared.aksam).filter(a => a.tarih === todayISO()), l = await oneriler(eski.flatMap(a => a.oneriler.map(o => o.ad)));
    const no = Math.max(0, ...canli(state.shared.aksam).filter(a => a.tarih === todayISO()).map(a => a.no)) + 1, id = `${todayISO()}-${no}`;
    // Beklerken eş aynı seti kurmuş olabilir; o zaman onunki kullanılır.
    if (no === eski.length + 1) state.shared.aksam = [...(state.shared.aksam || []), { id, updatedAt: Date.now(), tarih: todayISO(), no, kuran: ben(), oneriler: l.map((o, i) => ({ id: `${id}-${i}`, ...o })) }];
    const sinir = gunEkle(todayISO(), -3);
    canli(state.shared.aksam).filter(a => a.tarih < sinir).forEach(a => { a.deleted = true; a.oneriler = []; a.updatedAt = Date.now(); });
    canli(state.shared.aksamOy).filter(o => o.set.slice(0, 10) < sinir).forEach(o => { o.deleted = true; o.updatedAt = Date.now(); });
  } catch (e) { console.warn(e); hazirHata = "Öneri hazırlayamadım, tekrar dener misin?"; }
  mesgul = false;
  yaz();
}
export function aksamAc() { acik = true; if (!aksamSeti()) yeniSet(); else ciz(); }
export function aksamKapat() { acik = false; document.getElementById("aksamEkran")?.remove(); aksamCiz(); }
export const aksamYeni = () => yeniSet();
export function aksamOy(oy) {
  const s = aksamSeti(), o = siradaki(s);
  if (!o) return;
  const once = aksamEslesen(s).length;
  state.shared.aksamOy = [...(state.shared.aksamOy || []), { id: `${o.id}-${ben()}`, updatedAt: Date.now(), set: s.id, kim: ben(), oneri: o.id, oy: oy ? 1 : 0 }];
  yaz();
  const e = aksamEslesen(s);
  if (e.length > once) { showToast(`💞 İkiniz de seçtiniz: ${e.at(-1).ad}`, { type: "success" }); eseBildir("💞 Bu akşam belli oldu", e.at(-1).ad, { git: "ikimiz" }); }
  else if (!siradaki(s) && oylar(s, partnerProfileId()).length < s.oneriler.length) eseBildir("🌙 Bu akşam ne yapalım?", `${profileDisplayName()} seçimini yaptı, sıra sende.`, { git: "ikimiz" });
}
// Kesinleşen öneri ajandaya düşer.
export function aksamPlanla(id) {
  const s = aksamSeti(), o = s?.oneriler.find(x => x.id === id);
  if (!o || canli(state.shared.events).some(e => e.aksam === id)) return;
  const d = new Date(), dk = Math.max(20 * 60, Math.ceil((d.getHours() * 60 + d.getMinutes() + 30) / 30) * 30), now = Date.now();
  const saat = dk < 1440 ? `${String(Math.floor(dk / 60)).padStart(2, "0")}:${String(dk % 60).padStart(2, "0")}` : "";
  if (!Array.isArray(state.shared.events)) state.shared.events = [];
  state.shared.events.unshift({ id: now, updatedAt: now, title: o.ad, date: todayISO(), time: saat, venue: "", cat: "Etkinlik", note: o.neden, aksam: id });
  yaz();
  showToast(`📅 Ajandada${saat ? `, ${saat}` : ""}: ${o.ad}`, { type: "success" });
}

const planda = (o) => canli(state.shared.events).some(e => e.aksam === o.id);
const eslesenHtml = (l) => l.map(o => `<div class="jv-not"><span>${escapeHtml(o.ikon)} <b>${escapeHtml(o.ad)}</b></span>${planda(o) ? "<small>ajandada ✓</small>" : `<button class="btn btn-xs btn-green" onclick="aksamPlanla('${o.id}')">Bunu yapalım</button>`}</div>`).join("");
// Ana ekran: yalnız eş seçim yaptıysa ya da eşleşme varsa görünür.
export function aksamCiz() {
  const el = document.getElementById("aksamKart"), s = aksamSeti();
  if (acik) ciz();
  if (!el) return;
  const e = aksamEslesen(s), es = escapeHtml(profileDisplayName(partnerProfileId()));
  el.innerHTML = !s ? "" : e.length ? `<div class="card jv-posta"><b>💞 Bu akşam ikinizin seçimi</b>${eslesenHtml(e)}</div>`
    : oylar(s, partnerProfileId()).length && siradaki(s) ? `<div class="card jv-posta"><div class="row"><b style="flex:1;">🌙 ${es} bu akşam için seçim yaptı</b><button class="btn btn-xs btn-cyan" onclick="aksamAc()">Sıra bende</button></div></div>` : "";
}
function ciz() {
  if (!acik) return;
  let el = document.getElementById("aksamEkran");
  if (!el) {
    el = document.createElement("div");
    el.id = "aksamEkran";
    document.body.appendChild(el);
    // Kenardan başlayan kaydırma uygulamanın "geri" ve yan menü hareketlerini açmasın.
    el.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });
  }
  const s = aksamSeti(), o = siradaki(s), es = escapeHtml(profileDisplayName(partnerProfileId()));
  const ust = `<div class="row"><b style="flex:1;font-size:17px;">🌙 Bu akşam ne yapalım?${o ? ` <small class="muted">${s.oneriler.indexOf(o) + 1} / ${s.oneriler.length}</small>` : ""}</b><button class="btn btn-sm btn-ghost" style="width:auto;" title="Kapat" onclick="aksamKapat()">✕</button></div>`;
  if (mesgul || !s) { el.innerHTML = `${ust}<div class="orta"><div style="font-size:48px;">🌙</div><div>${mesgul ? "Havaya, listelerinize ve şehre bakıyorum…" : escapeHtml(hazirHata || "Öneri yok.")}</div>${mesgul ? "" : `<button class="btn btn-purple" style="width:auto;" onclick="aksamYeni()">Tekrar dene</button>`}</div>`; return; }
  if (o) {
    el.innerHTML = `${ust}<div class="orta"><div class="kart" data-kart><span data-evet>❤️</span><span data-hayir>👋</span><div style="font-size:64px;">${escapeHtml(o.ikon)}</div><div style="font-weight:800;font-size:22px;line-height:1.25;">${escapeHtml(o.ad)}</div><div class="muted" style="font-size:14px;">${escapeHtml(o.neden)}</div></div></div>
      <div class="row" style="gap:12px;"><button class="btn btn-ghost" style="flex:1;" onclick="aksamOy(0)">👋 Bu akşam olmaz</button><button class="btn btn-purple" style="flex:1;" onclick="aksamOy(1)">❤️ Olur</button></div>`;
    surukle(el.querySelector("[data-kart]"));
    return;
  }
  const e = aksamEslesen(s), esBitti = oylar(s, partnerProfileId()).length >= s.oneriler.length, sevdigim = s.oneriler.filter(x => oyu(s, ben(), x) === 1);
  el.innerHTML = `${ust}<div class="orta"><div style="font-size:52px;">${e.length ? "💞" : esBitti ? "🤷" : "⏳"}</div><b style="font-size:18px;">${e.length ? "İkiniz de bunu istediniz" : esBitti ? "Bu turda ortak seçim çıkmadı" : `Sıra ${es} tarafında`}</b>
    <div style="width:100%;max-width:360px;text-align:left;">${e.length ? eslesenHtml(e) : sevdigim.length ? `<div class="muted" style="text-align:center;">Senin seçtiklerin: ${escapeHtml(sevdigim.map(x => x.ad).join(", "))}</div>` : ""}</div></div>
    <div style="display:flex;flex-direction:column;gap:9px;">${e.length ? "" : `<button class="btn btn-purple" onclick="aksamYeni()">5 öneri daha</button>`}<button class="btn btn-ghost" onclick="aksamKapat()">Kapat</button></div>`;
}
function surukle(el) {
  let x0 = null, dx = 0;
  const evet = el.querySelector("[data-evet]"), hayir = el.querySelector("[data-hayir]");
  const sifirla = () => { x0 = null; dx = 0; el.style.transition = "transform .18s"; el.style.transform = ""; evet.style.opacity = hayir.style.opacity = 0; };
  el.addEventListener("pointerdown", (e) => { x0 = e.clientX; dx = 0; el.style.transition = ""; el.setPointerCapture?.(e.pointerId); });
  el.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
    evet.style.opacity = Math.max(0, Math.min(1, dx / 90));
    hayir.style.opacity = Math.max(0, Math.min(1, -dx / 90));
  });
  el.addEventListener("pointerup", () => { if (x0 === null) return; const d = dx; if (Math.abs(d) > 80) { x0 = null; aksamOy(d > 0 ? 1 : 0); } else sifirla(); });
  el.addEventListener("pointercancel", sifirla);
}
