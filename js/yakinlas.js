// Buzdolabından dünyaya: ev iki parmakla (ya da 🌍 düğmesiyle) açılır, tek hareketle dolabın notlarına, odaya, eve, Arslan Şehri'ne ve dünya haritasına gidilir.
// Tek bir kamera vardır: p = 0 dolap, 1 oda, 2 ev, 3 şehir, 4 dünya. Ev şehrin, şehir haritanın içinde kendi yerinde ve kendi ölçeğinde durur.
// Katmanlar büyütülmez, yalnız viewBox değişir: iPhone büyütülmüş katmanı tek parça saklamaya çalışıp belleği doldurabilir.
import { state, todayISO, escapeHtml, tirnakKod, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { ODA, ODA_AD } from "./ev-cizim.js?v=9.48.10";
import { sahne, sehirOku } from "./sehir.js?v=9.48.10";
import { bayrak } from "./dunya.js?v=9.48.10";
import { dunyamGezileri, dunyamGoster } from "./dunyam.js?v=9.48.10";
import { getPendingTasks, completeTaskFromHome } from "./liste.js?v=9.48.10";
import { benimMi } from "./anaekran.js?v=9.48.10";
import { postaBana } from "./jarvis-beyin.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";

const el = (id) => document.getElementById(id), sinir = (x, a, b) => Math.max(a, Math.min(b, x)), yumusak = (x) => { const t = sinir(x, 0, 1); return t * t * (3 - 2 * t); };
const DURAK = [["🧲", "Dolap"], ["🚪", "Oda"], ["🏠", "Ev"], ["🏙️", "Şehir"], ["🌍", "Dünya"]], EN = 4.8;
// Evin şehirdeki yeri (kapı eşiği) ve bir ev biriminin şehir birimi karşılığı; şehrin haritadaki yeri de aynı biçimde.
const EV = { x: 62, y: 199, k: 96 / 390 }, SEHIR = { x: 565, y: 139, k: 3.2 / 760 };
const evden = (n) => ({ x: EV.x + (n.x - 195) * EV.k, y: EV.y + (n.y - 340) * EV.k, w: n.w * EV.k });
const eve = (n) => ({ x: 195 + (n.x - EV.x) / EV.k, y: 340 + (n.y - EV.y) / EV.k, w: n.w / EV.k });
const sehirden = (n) => ({ x: SEHIR.x + (n.x - 190) * SEHIR.k, y: SEHIR.y + (n.y - 150) * SEHIR.k, w: n.w * SEHIR.k });
const sehre = (n) => ({ x: 190 + (n.x - SEHIR.x) / SEHIR.k, y: 150 + (n.y - SEHIR.y) / SEHIR.k, w: n.w / SEHIR.k });
// İki bakış arasında sabit bir noktaya doğru yakınlaşır: genişlik katlanarak, orta nokta genişlikle orantılı değişir.
export function araBakis(a, b, t) {
  const w = a.w * (b.w / a.w) ** t, g = Math.abs(b.w - a.w) < 1e-9 ? t : (w - a.w) / (b.w - a.w);
  return { x: a.x + (b.x - a.x) * g, y: a.y + (b.y - a.y) * g, w };
}

let y = null;
const odaBak = (ad) => { const [x, yy, w = 98, h = 72] = ODA[ad]; return { x: x + w / 2, y: yy + h / 2, w: w * 1.13 }; };
const DOLAP = { x: 41 + 84, y: 260 + 41, w: 22 };
function duraklar() {
  return { dolap: DOLAP, oda: odaBak(y.oda), ev: { x: 195, y: 190, w: 410 }, sehir: { x: y.sx, y: y.sy, w: 300 }, dunya: { x: y.dx, y: y.dy, w: 270 }, hepsi: { x: 500, y: 215, w: 1040 } };
}
const enAz = () => (y.oda === "mutfak" ? 0 : 1);

// ---- açılış ----
export function yakinAc(p = 2.35, oda = "mutfak", canli = false) {
  if (y) return;
  const ev = document.querySelector("#yuSahne > svg.yu-svg");
  if (!ev || document.querySelector(".lz, .od")) return;
  const kopya = ev.cloneNode(true);
  kopya.querySelectorAll("[onclick]").forEach(x => x.removeAttribute("onclick"));
  kopya.id = "ykEv";
  // Evin önündeki çimen ekranın altına kadar iner; şehre uzaklaşırken kaybolur.
  const cim = [...kopya.children].find(x => x.tagName === "path" && x.getAttribute("d").startsWith("M0 336"));
  cim?.insertAdjacentHTML("beforebegin", `<path id="ykCim" d="M-900 341H0Q195 320 390 341H1300V1600H-900Z" fill="${cim.getAttribute("fill")}"/>`);
  const s = sehirOku(), kutu = document.createElement("div");
  kutu.id = "yakin";
  kutu.className = "yk";
  kutu.style.background = el("kkGok")?.style.background || "#0b1233";
  kutu.innerHTML = `<svg id="ykDunya" aria-label="Dünya haritası"></svg>${sahne(s, { genis: true }).replace('class="kk-sehir"', 'class="kk-sehir" id="ykSehir"').replace(/shGok/g, "ykGok")}${kopya.outerHTML.replace(/(\bid="|url\(#)yu/g, "$1yk")}<div id="ykDolap"></div>
    <div class="yk-ust"><b id="ykAd"></b><button onclick="yakinKapat()" title="Kapat" aria-label="Kapat">✕</button></div>
    <div class="yk-alt"><div id="ykIs"></div><div class="yk-durak">${DURAK.map(([i, ad], n) => `<button data-p="${n}" onclick="yakinGit(${n})"><span>${i}</span>${ad}</button>`).join("")}</div></div>`;
  document.body.appendChild(kutu);
  document.body.classList.add("yk-acik");
  const r = kutu.getBoundingClientRect();
  y = { kutu, w: r.width, h: r.height, p: 2, oda, sx: 150, sy: 122, dx: 545, dy: 138, s, gezi: dunyamGezileri(), isim: "" };
  ["ykEv", "ykSehir", "ykDunya"].forEach(id => el(id).setAttribute("preserveAspectRatio", "xMidYMid slice"));
  dolapCiz();
  dunyaCiz();
  dokunKur(kutu);
  ciz();
  if (!canli) git(p);
}
export const yakinAcik = () => Boolean(y);
export function yakinKapat() {
  if (!y) return;
  cancelAnimationFrame(y.kare);
  y.kutu.remove();
  y = null;
  document.body.classList.remove("yk-acik");
}

// ---- katmanlar ----
async function dunyaCiz() {
  const { HARITA } = await import("./dunya-harita.js?v=9.48.10");
  if (!y) return;
  const renk = (k) => (k === "TR" ? "#f59e0b" : y.gezi[k]?.durum === "gittim" ? "#38bdf8" : y.gezi[k]?.durum === "hayal" ? "#e879a6" : "#2b3f70");
  el("ykDunya").innerHTML = `<rect x="-3000" y="-3000" width="7000" height="7000" fill="#0c1836"/>${Object.entries(HARITA).map(([k, [, , d]]) => `<path d="${d}" fill="${renk(k)}" ${k[0] === "_" ? "" : `data-k="${k}"`}/>`).join("")}<g id="ykIgne">${Object.entries(y.gezi).filter(([k, g]) => g.gezi.length && HARITA[k] && k !== "TR").map(([k]) => `<g class="yk-igne" data-k="${k}" data-x="${HARITA[k][0]}" data-y="${HARITA[k][1]}"><circle r="19" fill="transparent"/><circle r="12" fill="#fff"/><text y="5" text-anchor="middle" font-size="14">${bayrak(k)}</text></g>`).join("")}<g class="yk-igne" data-ev="1" data-x="${SEHIR.x}" data-y="${SEHIR.y}"><circle r="22" fill="transparent"/><circle r="14" fill="#fde047"/><text y="5.5" text-anchor="middle" font-size="16">🏠</text></g></g>`;
  ciz();
}
function dolapCiz() {
  const b = todayISO(), l = getPendingTasks().filter(t => t.date <= b && benimMi(t)).slice(0, 5), n = postaBana().filter(p => !konuMu(p.metin)).at(-1), es = profileDisplayName(partnerProfileId());
  const kimlik = (id) => (typeof id === "string" ? `decodeURIComponent('${tirnakKod(id)}')` : Number(id));
  el("ykDolap").innerHTML = `<div class="yk-kapi"><h2>Buzdolabı</h2>${n ? `<div class="bd-not"><small>${escapeHtml(es)}</small>${n.metin === "💗" ? "💗 Seni düşünüyor" : escapeHtml(n.metin)}</div>` : ""}${l.map((t, i) => `<div class="yk-not r${i % 3}"><button aria-label="Tamamla: ${escapeHtml(t.text)}" onclick="yakinBitir('${t.date}', ${kimlik(t.id)})"></button><span>${escapeHtml(t.text)}</span></div>`).join("") || `<p class="yk-bos">Bugünün notları bitti.</p>`}</div>`;
}
export function yakinBitir(gun, id) { completeTaskFromHome(gun, id); window.kkCiz?.(); if (y) { dolapCiz(); ciz(); } }

// ---- kamera ----
const bakisYaz = (id, n) => el(id).setAttribute("viewBox", `${n.x - n.w / 2} ${n.y - n.w * y.h / y.w / 2} ${n.w} ${n.w * y.h / y.w}`);
function goster(id, o) { const e = el(id); e.style.opacity = o; e.style.visibility = o < 0.01 ? "hidden" : "visible"; }
function ciz() {
  if (!y) return;
  const d = duraklar(), p = y.p;
  let ev = null, sehir = null, dunya = null;
  if (p <= 1) ev = araBakis(d.dolap, d.oda, p);
  else if (p <= 2) ev = araBakis(d.oda, d.ev, p - 1);
  else if (p <= 3) { sehir = araBakis(evden(d.ev), d.sehir, p - 2); ev = eve(sehir); }
  else if (p <= 4) { dunya = araBakis(sehirden(d.sehir), d.dunya, p - 3); sehir = sehre(dunya); ev = eve(sehir); }
  else dunya = araBakis(d.dunya, d.hepsi, (p - 4) / (EN - 4));
  const evO = p > 3 ? 1 - yumusak((p - 3) / 0.3) : 1 - 0.75 * yumusak(1 - p / 0.6), sehirO = p <= 2 ? 0 : p <= 3 ? yumusak((p - 2) / 0.45) : 1 - yumusak((p - 3.25) / 0.4), dunyaO = p <= 3 ? 0 : yumusak((p - 3) / 0.4);
  goster("ykEv", ev ? evO : 0);
  if (el("ykCim")) goster("ykCim", 1 - yumusak((p - 2) / 0.3));
  goster("ykSehir", sehir ? sehirO : 0);
  goster("ykDunya", dunyaO);
  if (ev && evO > 0.01) bakisYaz("ykEv", ev);
  if (sehir && sehirO > 0.01) bakisYaz("ykSehir", sehir);
  if (dunya) {
    bakisYaz("ykDunya", dunya);
    const k = dunya.w / y.w; // iğneler haritayla büyümez, parmak boyunda kalır
    document.querySelectorAll("#ykIgne > g").forEach(g => g.setAttribute("transform", `translate(${g.dataset.x} ${g.dataset.y}) scale(${k.toFixed(4)})`));
  }
  const dolap = el("ykDolap"), dO = p < 1 ? yumusak((0.75 - p) / 0.5) : 0;
  goster("ykDolap", dO);
  if (dO > 0.01) dolap.style.transform = `translate(${((DOLAP.x - ev.x) / ev.w * y.w).toFixed(1)}px, ${((DOLAP.y - ev.y) / ev.w * y.w).toFixed(1)}px) scale(${(d.dolap.w / ev.w).toFixed(4)})`;
  dolap.style.pointerEvents = p < 0.2 ? "auto" : "none";
  altCiz();
}
function altCiz() {
  const n = sinir(Math.round(y.p), 0, 4), imza = `${n}|${y.oda}`;
  if (imza === y.isim) return;
  y.isim = imza;
  el("ykAd").textContent = [`Bugünün notları`, ODA_AD[y.oda], "Eviniz", `Arslan ${y.s.unvan}`, "Gezdiğiniz dünya"][n];
  const sayi = Object.values(y.gezi).filter(g => g.durum === "gittim").length;
  el("ykIs").innerHTML = [
    `<button onclick="yakinOda()">🧊 Buzdolabını aç</button>`, `<button onclick="yakinOda()">${ODA_AD[y.oda]} için aç</button>`, `<p>Bir odaya dokun ya da iki parmakla uzaklaş</p>`,
    `<button onclick="yakinSehir()">Nüfus ${y.s.nufus.toLocaleString("tr-TR")}, şehri gez</button>`, `<p>${sayi ? `${sayi} ülke yanıyor. Dokun, gezisi açılsın` : "Gittiğiniz ülkeler burada yanar"}</p>`][n];
  y.kutu.querySelectorAll(".yk-durak button").forEach((b, i) => { b.classList.toggle("acik", i === n); b.disabled = i < enAz(); });
}
function git(hedef, sure = 520) {
  cancelAnimationFrame(y.kare);
  const bas = y.p, son = sinir(hedef, enAz(), EN), t0 = performance.now(), uzun = sure * Math.max(1, Math.abs(son - bas) * 0.8);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { y.p = son; ciz(); return; }
  const adim = (an) => {
    if (!y) return;
    const t = sinir((an - t0) / uzun, 0, 1);
    y.p = bas + (son - bas) * yumusak(t);
    ciz();
    if (t < 1) y.kare = requestAnimationFrame(adim);
  };
  y.kare = requestAnimationFrame(adim);
}
export function yakinGit(n) { if (!y) return; if (n === 0) y.oda = "mutfak"; git(n); }
const otur = (yon) => git(y.p > 4.12 ? y.p : Math.abs(y.p - Math.round(y.p)) < 0.18 ? Math.round(y.p) : yon > 0 ? Math.ceil(y.p) : Math.floor(y.p), 260);

// ---- dokunuş ----
const orta = (l) => ({ x: (l[0].clientX + l[1].clientX) / 2, y: (l[0].clientY + l[1].clientY) / 2, d: Math.hypot(l[0].clientX - l[1].clientX, l[0].clientY - l[1].clientY) });
// Ekrandaki nokta evin hangi odası: yalnız ev görünürken anlamlıdır.
function odaBul(cx, cy, s = el("ykEv")) {
  const m = s.getScreenCTM(), n = m && new DOMPoint(cx, cy).matrixTransform(m.inverse());
  return n && Object.keys(ODA).find(k => { const [x, yy, w = 98, h = 72] = ODA[k]; return n.x >= x && n.x <= x + w && n.y >= yy && n.y <= yy + h; });
}
function kistir(o, onceki) {
  // Parmakları açmak yaklaştırır. Parmak arası bir kat açılınca bir durak kadar gidilir.
  const f = Math.log2(Math.max(20, o.d) / Math.max(20, onceki.d));
  if (f > 0 && !y.sabitOda && y.p >= 1.85 && y.p <= 2.15) { const oda = odaBul(o.x, o.y); if (oda) y.oda = oda; }
  y.p = sinir(y.p - f * 0.95, enAz(), EN);
  y.yon = f > 0 ? -1 : f < 0 ? 1 : y.yon;
  if (y.p > 2.7) kaydir(o.x - onceki.x, o.y - onceki.y);
  ciz();
}
function kaydir(dx, dy) {
  if (y.p >= 3.5) { const k = 270 / y.w; y.dx = sinir(y.dx - dx * k, 120, 900); y.dy = sinir(y.dy - dy * k, 40, 360); } else if (y.p >= 2.5) { const k = 300 / y.w; y.sx = sinir(y.sx - dx * k, 140, 620); y.sy = sinir(y.sy - dy * k, 60, 170); }
}
function dokunKur(k) {
  let son = null, tek = null, oynadi = false, cift = false;
  k.addEventListener("touchstart", (e) => {
    if (e.touches.length === 2) { cancelAnimationFrame(y.kare); son = orta(e.touches); cift = oynadi = true; tek = null; } else if (e.touches.length === 1) { tek = [e.touches[0].clientX, e.touches[0].clientY]; oynadi = cift = false; }
  }, { passive: true });
  k.addEventListener("touchmove", (e) => {
    if (e.touches.length === 2 && son) { e.preventDefault(); const o = orta(e.touches); kistir(o, son); son = o; return; }
    if (!tek || e.touches.length !== 1) return;
    const [x, yy] = [e.touches[0].clientX, e.touches[0].clientY];
    if (!oynadi && Math.hypot(x - tek[0], yy - tek[1]) < 7) return;
    oynadi = true;
    if (y.p > 0.3) e.preventDefault();
    kaydir(x - tek[0], yy - tek[1]);
    tek = [x, yy];
    if (y.p >= 2.5) ciz();
  }, { passive: false });
  const birak = (e) => { if (e.touches.length < 2 && son) { son = null; otur(y.yon || 1); } if (!e.touches.length) tek = null; };
  k.addEventListener("touchend", birak);
  k.addEventListener("touchcancel", birak);
  k.addEventListener("click", (e) => {
    if (!y || oynadi || cift || e.target.closest(".yk-ust, .yk-alt, #ykDolap")) return;
    const n = Math.round(y.p);
    if (n === 4) { const g = e.target.closest?.("[data-k], [data-ev]"); if (g?.dataset.ev) git(2); else if (g) ulkeAc(g.dataset.k); return; }
    if (n === 3) { if (e.target.closest("#ykEv")) git(2); return; }
    const oda = odaBul(e.clientX, e.clientY);
    if (n === 1 && oda === y.oda) { if (oda === "mutfak") git(0); else yakinOda(); return; }
    if (oda) { y.oda = oda; y.isim = ""; git(1); }
  });
  k.addEventListener("wheel", (e) => { e.preventDefault(); y.p = sinir(y.p + e.deltaY * 0.0022, enAz(), EN); ciz(); }, { passive: false });
}

// ---- açılan yerler ----
export function yakinOda() {
  if (!y) return;
  const p = Math.round(y.p), oda = y.oda, is = document.querySelector(`#yuSahne g[aria-label="${ODA_AD[oda]}"]`)?.getAttribute("onclick");
  yakinKapat();
  if (p === 0) document.querySelector(".bd, .kk-is")?.scrollIntoView({ block: "start", behavior: "smooth" });
  else document.querySelector(`#yuSahne g[aria-label="${ODA_AD[oda]}"]`)?.dispatchEvent(new MouseEvent("click", { bubbles: Boolean(is) }));
}
export function yakinSehir() { yakinKapat(); window.kkPanel("sehir"); }
function ulkeAc(kod) {
  const g = y.gezi[kod]?.gezi || [], gecen = g.find(t => t.bas <= todayISO()) || g[0];
  yakinKapat();
  window.openApp("seyahat");
  if (gecen) { window.setSeyahatTab("plan"); window.selectTrip(gecen.id); } else { window.setSeyahatTab("dunyam"); dunyamGoster(kod); }
}

// ---- ana ekrandaki evden iki parmakla giriş ----
export function yakinKur() {
  const evde = (h) => h.closest?.("#kkUst .yu.ev") && !document.querySelector(".lz, .od, .yu-kutla");
  document.addEventListener("gesturestart", (e) => { if (y || evde(e.target)) e.preventDefault(); });
  document.addEventListener("touchstart", (e) => {
    if (y || e.touches.length !== 2 || !evde(e.target) || !evde(e.touches[0].target)) return;
    const ilk = orta(e.touches), oda = odaBul(ilk.x, ilk.y, document.querySelector("#yuSahne > svg.yu-svg"));
    let son = null;
    // Ev bu sırada yeniden çizilse de parmak ilk dokunulan parçaya bağlı kalır: dinleyiciler ona takılır.
    const hedefler = [...new Set([...e.touches].map(t => t.target))];
    const oynat = (m) => {
      if (m.touches.length !== 2) return;
      m.preventDefault();
      const o = orta(m.touches);
      if (!y) { if (Math.abs(Math.log2(o.d / ilk.d)) < 0.1) return; yakinAc(2, oda || "mutfak", true); if (!y) return; y.sabitOda = Boolean(oda); son = ilk; }
      if (son) kistir(o, son);
      son = o;
    };
    const bitir = () => { hedefler.forEach(h => { h.removeEventListener("touchmove", oynat); h.removeEventListener("touchend", bitir); h.removeEventListener("touchcancel", bitir); }); if (y) { y.sabitOda = false; if (son) otur(y.yon || 1); } };
    hedefler.forEach(h => { h.addEventListener("touchmove", oynat, { passive: false }); h.addEventListener("touchend", bitir); h.addEventListener("touchcancel", bitir); });
  }, { passive: true });
}
