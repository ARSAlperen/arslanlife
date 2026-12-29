// Hava ekranının tepesindeki buğulu cam: parmakla silinen yerde ilerleyen saatler görünür. Veriyi hava.js verir.
import { escapeHtml } from "./state.js?v=9.48.10";
import { kedi } from "./ev-cizim.js?v=9.48.10";

const BOY = 292, KALIN = 46;
const karMi = (k) => [71, 73, 75, 77, 85, 86].includes(k), yagmurMu = (k) => (k >= 51 && k <= 67) || (k >= 80 && k <= 82) || k >= 95;
// Yeniden çizimde silinen yerler kaybolmasın diye parmak izleri (0-1 arası) yere göre saklanır.
let iz = [], izYer = "";

function manzara(kod, saat) {
  const gece = saat < 7 || saat >= 19, sabah = saat >= 7 && saat < 9, aksam = saat >= 17 && saat < 19, kapali = kod >= 3;
  const [a, b, bina] = gece ? (kapali ? ["#2b3c63", "#93a6c4", "#28344f"] : ["#0f1a44", "#5a5f9a", "#1b2342"]) : kapali ? ["#6d7f98", "#c3ccd8", "#4a5a72"] : sabah ? ["#6f8fd0", "#f7cfa6", "#4a4a70"] : aksam ? ["#3b4a8c", "#f0a57a", "#3a2f55"] : ["#2f7bd0", "#bfe3f3", "#3d5f86"];
  let n = 5;
  const r = () => { n = (n * 1103515245 + 12345) >>> 0; return (n >>> 8) / 16777216; };
  const yagan = karMi(kod) || yagmurMu(kod) ? `<g class="gk-${karMi(kod) ? "kar" : "yagmur"}">${Array.from({ length: 46 }, () => { const x = (r() * 340).toFixed(0), y = (r() * 230 - 230).toFixed(0), z = `style="animation-delay:-${(r() * 6).toFixed(1)}s"`; return karMi(kod) ? `<circle ${z} cx="${x}" cy="${y}" r="${(1.4 + r() * 1.6).toFixed(1)}"/>` : `<path ${z} d="M${x} ${y}l-3 11"/>`; }).join("")}</g>` : "";
  const gokte = gece && !kapali ? `<g fill="#fff">${Array.from({ length: 26 }, () => `<circle cx="${(r() * 340).toFixed(0)}" cy="${(r() * 170).toFixed(0)}" r="${(0.6 + r()).toFixed(1)}" opacity=".8"/>`).join("")}</g><circle cx="290" cy="44" r="15" fill="#f4ecd2"/>` : kapali ? `<path d="M30 60a16 16 0 014-31 26 26 0 0148-6 20 20 0 0128 15 13 13 0 010 22zM210 44a13 13 0 013-25 21 21 0 0139-5 16 16 0 0123 12 11 11 0 010 18z" fill="#fff" opacity="${gece ? 0.16 : 0.45}"/>` : `<circle cx="288" cy="${sabah || aksam ? 150 : 48}" r="22" fill="#ffe9a8"/>`;
  return `<svg viewBox="0 0 340 ${BOY}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="pcGok" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="340" height="${BOY}" fill="url(#pcGok)"/>${gokte}<path d="M0 ${BOY}v-54h42v-30h34v30h30v-52h46v52h32v-24h40v36h34v-48h42v90z" fill="${bina}"/>${gece || aksam || kapali ? [[16, 252], [54, 228], [116, 206], [134, 226], [196, 236], [268, 230], [284, 250]].map(([x, y]) => `<rect x="${x}" y="${y}" width="8" height="11" rx="1" fill="#ffd98a"/>`).join("") : ""}${yagan}</svg>`;
}
// Beş durak: bugünün kalanı ve gerekirse yarın sabah.
function duraklar(h, bas) {
  return [2, 5, 8, 12, 18].map(k => bas + k).filter(i => h.time?.[i] != null && h.temperature_2m?.[i] != null).map(i => {
    const d = Math.round(h.temperature_2m[i]), k = h.weather_code?.[i], y = h.precipitation_probability?.[i] ?? 0, yarin = h.time[i].slice(0, 10) !== h.time[bas].slice(0, 10);
    const ne = karMi(k) ? (d <= 0 ? "kar, yol tutar" : "kar") : yagmurMu(k) && y >= 30 ? (d <= 0 ? "buz olabilir" : `yağmur %${y}`) : k === 45 || k === 48 ? "sis" : d <= 0 ? "ayaz" : k === 3 ? "kapalı" : k >= 1 ? "az bulutlu" : "açık";
    return { saat: `${yarin ? "yarın " : ""}${h.time[i].slice(11, 16)}`, soz: `${d}°, ${ne}`, d, k, y };
  });
}
function ogut(l, simdi) {
  const kar = l.find(x => karMi(x.k)), buz = l.find(x => x.d <= 0 && (karMi(x.k) || (yagmurMu(x.k) && x.y >= 30)));
  if (buz) return "Arabayı içeri çekmek iyi olur.";
  if (kar) return "Bot ve eldiven kapının yanında dursun.";
  const soguk = l.find(x => x.d <= 0);
  return soguk && simdi > 0 ? `${soguk.saat} gibi sıfırın altına iniyor, camlar buzlanabilir.` : "";
}
export function pencereHtml({ yer, simdi, ne, kod, hourly, bas, cumle, not }) {
  const l = duraklar(hourly, bas), saat = Number((hourly.time?.[bas] || "").slice(11, 13)) || 0;
  if (l.length < 3) return "";
  if (izYer !== yer) { izYer = yer; iz = []; }
  setTimeout(kur, 0);
  return `<div class="card pc"><div class="pc-ust"><b>Pencereyi sil</b><button class="btn btn-xs btn-ghost" id="pcDugme" onclick="pcHohla()">${iz.length ? "Hohla" : "Hepsini sil"}</button></div>
    <div class="pc-cerceve"><div class="pc-cam" id="pcCam" style="height:${BOY}px">${manzara(kod, saat)}<ul>${l.map((x, i) => `<li style="margin-left:${[4, 20, 9, 24, 6][i]}%"><b>${x.saat}</b><span>${escapeHtml(x.soz)}</span></li>`).join("")}</ul><canvas aria-hidden="true"></canvas></div>
    <svg class="yu-svg pc-kedi" viewBox="-60 0 120 122" aria-hidden="true">${kedi("luna-arka", 0, 118, 112)}</svg></div>
    <div class="pc-alt"><b>Şimdi ${simdi}°, ${escapeHtml(ne.toLocaleLowerCase("tr-TR"))}</b>${cumle ? `<p>${escapeHtml(cumle)}</p>` : ""}${ogut(l, simdi) || not ? `<strong>${escapeHtml(ogut(l, simdi) || not)}</strong>` : ""}</div></div>`;
}

function bugula(c, g, w) {
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, w, BOY);
  const d = g.createLinearGradient(0, 0, 0, BOY);
  d.addColorStop(0, "rgba(205,214,226,.95)");
  d.addColorStop(1, "rgba(186,198,214,.97)");
  g.fillStyle = d;
  g.fillRect(0, 0, w, BOY);
  let n = 11;
  const r = () => { n = (n * 1103515245 + 12345) >>> 0; return (n >>> 8) / 16777216; };
  for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * w, r() * BOY, 1 + r() * 2, 1.5 + r() * 3.4, 0, 0, 7); g.fill(); }
  g.fillStyle = "rgba(70,86,112,.75)";
  g.font = `700 27px "El Yazisi", cursive`;
  g.textAlign = "center";
  if (!iz.length) g.fillText("parmağınla sil", w / 2, BOY / 2 - 20);
  g.globalCompositeOperation = "destination-out";
  g.lineCap = g.lineJoin = "round";
}
const cizgi = (g, w, a, b) => { g.lineWidth = KALIN; g.strokeStyle = "rgba(0,0,0,.92)"; g.beginPath(); g.moveTo(a[0] * w, a[1] * BOY); g.lineTo(b[0] * w + 0.1, b[1] * BOY); g.stroke(); };
function kur() {
  const cam = document.getElementById("pcCam"), c = cam?.querySelector("canvas");
  if (!c || c.dataset.bagli || !cam.clientWidth) return;
  c.dataset.bagli = "1";
  const w = cam.clientWidth, o = Math.min(2, window.devicePixelRatio || 1), g = c.getContext("2d");
  c.width = w * o;
  c.height = BOY * o;
  g.scale(o, o);
  const bastan = () => { bugula(c, g, w); iz.forEach(yol => yol.forEach((p, i) => cizgi(g, w, yol[Math.max(0, i - 1)], p))); };
  bastan();
  if (!iz.length) document.fonts?.load(`700 27px "El Yazisi"`, "parmağınla").then(() => { if (!iz.length && c.isConnected) bastan(); }).catch(() => {});
  let yol = null;
  const yer = (e) => { const k = c.getBoundingClientRect(); return [(e.clientX - k.left) / k.width, (e.clientY - k.top) / k.height]; };
  c.addEventListener("pointerdown", (e) => {
    const ilk = !iz.length, p = yer(e);
    yol = [p];
    iz.push(yol);
    if (iz.length > 60) iz.shift();
    if (ilk) bastan(); else cizgi(g, w, p, p);
    try { c.setPointerCapture(e.pointerId); } catch {}
    const d = document.getElementById("pcDugme");
    if (d) d.textContent = "Hohla";
  });
  c.addEventListener("pointermove", (e) => {
    if (!yol) return;
    const p = yer(e), s = yol.at(-1);
    if (Math.hypot((p[0] - s[0]) * w, (p[1] - s[1]) * BOY) < 3) return;
    cizgi(g, w, s, p);
    yol.push(p);
  });
  ["pointerup", "pointercancel"].forEach(t => c.addEventListener(t, () => { yol = null; }));
}
// Silinmişse yeniden buğulanır, buğuluysa tamamı açılır.
export function pcHohla() {
  const cam = document.getElementById("pcCam"), c = cam?.querySelector("canvas"), d = document.getElementById("pcDugme");
  if (!c) return;
  iz = iz.length ? [] : Array.from({ length: 9 }, (_, i) => [[0, i / 8], [1, i / 8]]);
  if (d) d.textContent = iz.length ? "Hohla" : "Hepsini sil";
  const yeni = c.cloneNode(false);
  delete yeni.dataset.bagli;
  c.replaceWith(yeni);
  kur();
}
