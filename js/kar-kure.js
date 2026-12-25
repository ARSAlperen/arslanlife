// Kar küresi: ev cam bir kürenin içine girer. Telefon sallanınca (ya da parmakla savrulunca) kar kalkar, telefonun eğimine göre düşer, kediler tanelerin peşine düşer.
// Hareket algılayıcısı iPhone'da yalnız dokunuşla ve sorarak açılır; izin yoksa parmak ve "Salla" düğmesi yeter.
// İzin verildiği oturumda ana ekrandaki odalar da eğime göre derinleşir (derinlik).
import { kedi } from "./ev-cizim.js?v=8.92.2";

const el = (id) => document.getElementById(id), sinir = (x, a, b) => Math.max(a, Math.min(b, x));
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent), TANE = 170;
let k = null, dinliyor = false, onceki = null, egim = { x: 0, y: 1 }, orta = null, sonCiz = 0, cizilen = [0, 0];

// ---- algılayıcı ----
async function izinIste() {
  if (dinliyor || typeof DeviceMotionEvent === "undefined") return;
  try { if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== "granted") return; } catch { return; }
  dinliyor = true;
  window.addEventListener("devicemotion", hareket);
}
function hareket(e) {
  const a = e.accelerationIncludingGravity;
  if (a?.x == null) return;
  // iPhone yerçekiminin yönünü, Android ona karşı koyan kuvveti bildirir: işaretleri terstir.
  const s = IOS ? 1 : -1, x = s * a.x / 9.8, y = -s * a.y / 9.8, z = a.z / 9.8;
  if (onceki) {
    const guc = Math.hypot(x - onceki[0], y - onceki[1], z - onceki[2]);
    if (k && guc > 0.75) salla(Math.min(2.2, guc), x - onceki[0], y - onceki[1]);
  }
  onceki = [x, y, z];
  egim = { x: egim.x * 0.8 + x * 0.2, y: egim.y * 0.8 + y * 0.2 };
  derinlik();
}
// Odalar kendi penceresinin arkasında hafifçe kayar; kediler ters yöne kayınca öne çıkmış görünür.
function derinlik() {
  const simdi = performance.now();
  if (simdi - sonCiz < 40 || document.hidden) return;
  orta = orta == null ? egim.y : orta * 0.98 + egim.y * 0.02; // telefonun tutulduğu açı zamanla sıfır sayılır
  const dx = sinir(egim.x * 5, -2.4, 2.4), dy = sinir((egim.y - orta) * 6, -1.6, 1.6);
  if (Math.abs(dx - cizilen[0]) + Math.abs(dy - cizilen[1]) < 0.12) return;
  const kok = k?.p.querySelector(".kr-ev") || (window.scrollY < 460 && ["home", undefined].includes(document.body.dataset.ekran) && !document.body.classList.contains("kk-panel-acik") ? el("yuSahne") : null);
  if (!kok) return;
  sonCiz = simdi;
  cizilen = [dx, dy];
  kaydir(kok, dx, dy);
}
function kaydir(kok, dx, dy) {
  kok.querySelectorAll('g[role="button"] > svg[width="98"]').forEach(s => s.setAttribute("viewBox", `${(2.5 + dx).toFixed(2)} ${(1.8 + dy).toFixed(2)} 93 68.3`));
  kok.querySelector("#yuKediler")?.setAttribute("transform", `translate(${(-dx * 0.9).toFixed(2)} ${(-dy * 0.6).toFixed(2)})`);
}

// ---- küre ----
const kurKedi = (ad) => `<g id="kr-${ad}"><g class="kr-kos">${kedi(`${ad}-kos`, 0, 0, 40)}</g><g class="kr-pati">${kedi(`${ad}-pati`, 0, 0, 52)}</g><g class="kr-otur">${kedi(`${ad}-otur`, 0, 0, 50)}</g></g>`;
export function kureAc() {
  const s = document.querySelector("#kkUst .yu"), ev = document.querySelector("#yuSahne > svg");
  if (!s || !ev || s.querySelector(".lz, .od")) return;
  izinIste(); // dokunuşun içinde çağrılmalı, sonra çağrılırsa iPhone sormaz
  const kopya = ev.cloneNode(true);
  kopya.querySelector("#yuKediler")?.remove();
  kopya.querySelectorAll("[onclick]").forEach(x => x.removeAttribute("onclick"));
  const r = s.getBoundingClientRect(), R = Math.round(Math.min(r.width - 36, r.height - 74) / 2);
  s.insertAdjacentHTML("beforeend", `<div class="lz kure" id="evKure"><div class="kr-top" style="width:${2 * R}px;height:${2 * R}px;margin-left:${-R}px"><div class="kr-ev">${kopya.outerHTML.replace(/(\bid="|url\(#)yu/g, "$1kr")}</div><svg class="yu-svg kr-kedi" viewBox="0 0 ${2 * R} ${2 * R}">${kurKedi("ra")}${kurKedi("luna")}</svg><canvas width="${4 * R}" height="${4 * R}"></canvas><i class="kr-cam"></i></div>
    <svg class="kr-ayak" viewBox="0 0 260 56" aria-hidden="true"><path d="M44 0H216L238 40Q240 54 226 54H34Q20 54 22 40Z" fill="#6b3f22"/><path d="M44 0H216L221 9H39Z" fill="#8f5a34"/><path d="M30 40H230" stroke="#4a2a15" stroke-width="2"/><rect x="82" y="17" width="96" height="18" rx="4" fill="#e6c36a"/><text x="130" y="30.5" text-anchor="middle" font-size="12" font-weight="800" fill="#4a2a15" font-family="Inter,sans-serif">Arslan Evi</text></svg>
    <div class="lz-ust"><b id="krSkor">Luna 0, Ra 0</b><span></span><button class="kr-salla" onclick="kureSalla()">Salla</button><button onclick="kureKapat()" title="Kapat">✕</button></div></div>`);
  const p = el("evKure"), c = p.querySelector("canvas"), zemin = R + R * 0.66;
  k = { p, R, x: c.getContext("2d"), zemin, once: performance.now(), sonSalla: 0, l: Array.from({ length: TANE }, (_, i) => ({ x: R + (Math.random() - 0.5) * R, y: R * 1.8, vx: 0, vy: 0, b: 1.1 + Math.random() * 2, pay: Math.random() * R * 0.13, f: Math.random() * 7, dur: 1, i })),
    luna: { x: R * 0.7, z: 0, vz: 0, n: 0, dur: 0, yon: 1, hiz: R * 1.05 }, ra: { x: R * 1.3, z: 0, vz: 0, n: 0, dur: 0, yon: -1, hiz: R * 0.85 } };
  k.x.scale(2, 2);
  cizilen = [9, 9];
  let son = null;
  p.addEventListener("pointerdown", (e) => { if (!e.target.closest("button")) son = [e.clientX, e.clientY]; });
  p.addEventListener("pointermove", (e) => {
    if (!son || !k) return;
    const dx = e.clientX - son[0], dy = e.clientY - son[1];
    son = [e.clientX, e.clientY];
    if (Math.hypot(dx, dy) > 5) salla(Math.min(1.6, Math.hypot(dx, dy) / 16), dx / 24, dy / 24);
    if (!dinliyor) kaydir(p.querySelector(".kr-ev"), sinir(-(e.clientX - r.left - r.width / 2) / R * 2.4, -2.4, 2.4), 0);
  });
  ["pointerup", "pointercancel"].forEach(t => p.addEventListener(t, () => { son = null; }));
  kureSalla();
  requestAnimationFrame(adim);
}
export function kureKapat() { k = null; el("evKure")?.remove(); }
export function kureSalla() { salla(1.7, Math.random() - 0.5, -0.6); }
function salla(guc, dx, dy) {
  if (!k) return;
  const v = k.R * 1.5 * guc;
  k.sonSalla = performance.now();
  for (const t of k.l) {
    if (Math.random() > 0.35 + guc * 0.4) continue;
    t.dur = 0;
    t.vx += (dx * 0.8 + (Math.random() - 0.5) * 1.5) * v;
    t.vy += (dy * 0.5 - Math.random() * 1.1) * v;
  }
}
function adim(an) {
  if (!k) return;
  if (!k.p.isConnected || document.hidden) { kureKapat(); return; }
  const dt = sinir((an - k.once) / 1000, 0, 0.05), { R, x } = k;
  k.once = an;
  // Telefon masada yatarken de kar aşağı iner.
  let gx = dinliyor ? egim.x : 0, gy = dinliyor ? egim.y : 1;
  const boy = Math.hypot(gx, gy);
  if (boy < 0.35) { gy += 0.5; } else { gx /= Math.max(1, boy); gy /= Math.max(1, boy); }
  x.clearRect(0, 0, 2 * R, 2 * R);
  x.fillStyle = "#fff";
  const havada = [];
  for (const t of k.l) {
    if (!t.dur) {
      t.f += dt * 2;
      const s = Math.exp(-dt * 1.9); // havanın direnci: önce savrulur, sonra süzülür
      t.vx = t.vx * s + (gx * R * 0.55 + Math.sin(t.f) * R * 0.16) * dt * 1.6;
      t.vy = t.vy * s + gy * R * (0.42 + t.b * 0.1) * dt * 1.9;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
    } else if (dinliyor && ((t.x - R) * gx + (t.y - R) * gy) / R < 0.55) t.dur = 0; // küre çevrildi: yığın kayar
    const dx = t.x - R, dy = t.y - R, u = Math.hypot(dx, dy), dip = u ? (dx * gx + dy * gy) / u : 0, en = R - 3 - t.pay * sinir((dip - 0.78) * 5, 0, 1); // yığın ortada kalın, kenarda ince
    if (u > en) {
      const nx = dx / u, ny = dy / u, dik = t.vx * nx + t.vy * ny;
      t.x = R + nx * en;
      t.y = R + ny * en;
      if (dik > 0) { t.vx -= dik * nx * 1.25; t.vy -= dik * ny * 1.25; }
      if (dip > 0.8 && Math.hypot(t.vx, t.vy) < R * 0.55) { t.dur = 1; t.vx = t.vy = 0; }
    }
    if (!t.dur && t.y < k.zemin) havada.push(t);
    x.globalAlpha = t.dur ? 0.95 : 0.65 + t.b * 0.1;
    x.beginPath();
    x.arc(t.x, t.y, t.dur ? t.b + 1.4 : t.b, 0, 7);
    x.fill();
  }
  for (const ad of ["luna", "ra"]) kediAdim(ad, havada, an, dt);
  requestAnimationFrame(adim);
}
// Her kedi kendine en yakın taneyi kovalar, altına gelince zıplar.
function kediAdim(ad, havada, an, dt) {
  const c = k[ad], diger = k[ad === "luna" ? "ra" : "luna"], sol = k.R * 0.42, sag = k.R * 1.58;
  let hedef = null, en = 1e9;
  for (const t of havada) if (t.y > k.R * 0.75) { const u = Math.abs(t.x - c.x) + Math.abs(k.zemin - t.y) * 0.5 + (Math.abs(t.x - diger.x) < 40 ? 60 : 0); if (u < en) { en = u; hedef = t; } }
  let poz = "otur";
  if (c.z > 0 || c.vz > 0) { c.z = Math.max(0, c.z + c.vz * dt); c.vz -= k.R * 5.2 * dt; if (!c.z) c.vz = 0; poz = "pati"; }
  if (hedef) {
    const dx = hedef.x - c.x, yuk = k.zemin - hedef.y;
    if (Math.abs(dx) > 8 && an > c.dur) { c.yon = dx < 0 ? -1 : 1; c.x = sinir(c.x + Math.sign(dx) * Math.min(Math.abs(dx), c.hiz * dt), sol, sag); if (!c.z) poz = "kos"; }
    if (Math.abs(dx) < 26 && !c.z && an > c.dur && yuk < k.R * 0.75) { c.vz = k.R * (1.2 + yuk / k.R); poz = "pati"; }
    if (Math.abs(dx) < 24 && Math.abs(yuk - c.z - 26) < 22 && an > c.dur) {
      c.n++;
      c.dur = an + 550;
      Object.assign(hedef, { x: hedef.x, y: k.zemin + 6, vx: 0, vy: 0 });
      el("krSkor").textContent = `Luna ${k.luna.n}, Ra ${k.ra.n}`;
      navigator.vibrate?.(6);
    }
  }
  if (an < c.dur) poz = "pati";
  const g = el(`kr-${ad}`);
  g.setAttribute("class", `yu-yer ${poz}`);
  g.setAttribute("transform", `translate(${c.x.toFixed(1)} ${(k.zemin - c.z).toFixed(1)}) scale(${(poz === "kos" ? 1 : -1) * c.yon} 1)`);
}
