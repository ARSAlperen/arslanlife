// Haritanın çizimi ve parmakla gezilmesi: karolar, noktalar, sayı balonları, ilçe sınırı, sıra çizgisi. Kitaplık kullanmaz.
const karolar = new Map(); // adres -> Image
const simgeler = new Map(); // "im|px" -> { t, sx, sy, sw, sh } | null
// iOS/WebKit tuvalde bazı emojileri sağa/alta kaydırır; her simgeyi bir kez çizip gerçek piksel kutusuna göre tam ortalıyoruz.
function simgeAl(im, px) {
  const anahtar = `${im}|${px}`;
  if (simgeler.has(anahtar)) return simgeler.get(anahtar);
  if (typeof document === "undefined") { simgeler.set(anahtar, null); return null; }
  const S = Math.ceil(px * 3.4);
  const t = document.createElement("canvas");
  t.width = t.height = S;
  const x = t.getContext("2d", { willReadFrequently: true });
  if (!x) { simgeler.set(anahtar, null); return null; }
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = `${px}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",system-ui`;
  x.fillStyle = "#fff";
  x.fillText(im, S / 2, S / 2);
  let veri;
  try { veri = x.getImageData(0, 0, S, S).data; } catch { simgeler.set(anahtar, null); return null; }
  let x0 = S, y0 = S, x1 = -1, y1 = -1;
  for (let py = 0; py < S; py++) {
    const sat = py * S * 4;
    for (let px_ = 0; px_ < S; px_++) {
      if (veri[sat + px_ * 4 + 3] > 12) {
        if (px_ < x0) x0 = px_;
        if (px_ > x1) x1 = px_;
        if (py < y0) y0 = py;
        if (py > y1) y1 = py;
      }
    }
  }
  const sonuc = x1 >= x0 ? { t, sx: x0, sy: y0, sw: x1 - x0 + 1, sh: y1 - y0 + 1 } : null;
  if (simgeler.size > 300) simgeler.delete(simgeler.keys().next().value);
  simgeler.set(anahtar, sonuc);
  return sonuc;
}
function simgeCiz(c, im, x, y, r, dpr) {
  const s = simgeAl(im, Math.round((r + 2) * dpr));
  if (!s) { c.font = `${r + 1}px system-ui`; c.fillStyle = "#fff"; c.fillText(im, x, y + 1); return; }
  const hedef = r * 1.34, k = hedef / Math.max(s.sw, s.sh);
  const dw = s.sw * k, dh = s.sh * k;
  c.drawImage(s.t, s.sx, s.sy, s.sw, s.sh, x - dw / 2, y - dh / 2, dw, dh);
}
export function motorKur(tuval, paket, { sahne, dokun, bitti }) {
  const c = tuval.getContext("2d");
  let g = { x: 0, y: 1000, s: 0.02 }, en = 0, boy = 0, dpr = 1, kare = 0, olu = false;
  const enAz = () => Math.min(en / (paket.alan[2] - paket.alan[0]), boy / (paket.alan[3] - paket.alan[1])) * 0.9 || 0.01;
  const sinirla = () => { g.s = Math.max(enAz(), Math.min(1.6, g.s)); g.x = Math.max(paket.alan[0], Math.min(paket.alan[2], g.x)); g.y = Math.max(paket.alan[1], Math.min(paket.alan[3], g.y)); };
  const ekran = (x, y) => [(x - g.x) * g.s + en / 2, (g.y - y) * g.s + boy / 2];
  const dunya = (px, py) => [(px - en / 2) / g.s + g.x, g.y - (py - boy / 2) / g.s];
  const ciz = () => { if (!kare && !olu) kare = requestAnimationFrame(boya); };
  function karo(z, r, k) {
    const a = `${paket.karo}${z}/${z},${r},${k}.jpg`;
    let i = karolar.get(a);
    if (!i) { i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => { i.tamam = true; ciz(); }; i.src = a; karolar.set(a, i); if (karolar.size > 600) karolar.delete(karolar.keys().next().value); }
    return i;
  }
  function zemin() {
    const z = Math.max(0, Math.min(paket.enBuyukZ, Math.ceil(Math.log2(32 * g.s * dpr) - 0.35)));
    const [x0, y0] = dunya(0, 0), [x1, y1] = dunya(en, boy);
    for (const kat of z > 1 ? [1, z] : [z]) {
      const b = 256 * 32 / 2 ** kat, son = 2 * paket.yari / b - 1;
      for (let r = Math.max(0, Math.floor((paket.yari - y0) / b)); r <= Math.min(son, Math.floor((paket.yari - y1) / b)); r++) for (let k = Math.max(0, Math.floor((x0 + paket.yari) / b)); k <= Math.min(son, Math.floor((x1 + paket.yari) / b)); k++) {
        const i = karo(kat, r, k);
        if (!i.tamam) continue;
        const [px, py] = ekran(k * b - paket.yari, paket.yari - r * b);
        c.drawImage(i, px, py, b * g.s + 0.6, b * g.s + 0.6);
      }
    }
  }
  // Seçili ilçenin dışı karartılır, sınırı çizilir; uzaktan bakınca bütün ilçe sınırları ince görünür.
  function sinirlar(iz, secili) {
    const { n, g: h, h: m } = iz, [x0, y0] = dunya(0, 0), [x1, y1] = dunya(en, boy);
    const k0 = Math.max(0, Math.floor((x0 + paket.yari) / m)), k1 = Math.min(n - 2, Math.ceil((x1 + paket.yari) / m)), r0 = Math.max(0, Math.floor((paket.yari - y0) / m)), r1 = Math.min(n - 2, Math.ceil((paket.yari - y1) / m));
    const b = m * g.s, cizgi = new Path2D(), perde = new Path2D();
    for (let r = r0; r <= r1; r++) {
      let bas = -1;
      for (let k = k0; k <= k1 + 1; k++) {
        const v = h[r * n + k], [px, py] = ekran(k * m - paket.yari, paket.yari - r * m);
        if (secili) {
          const dis = k <= k1 && !secili.has(v);
          if (dis && bas < 0) bas = px;
          if (!dis && bas >= 0) { perde.rect(bas, py, px - bas, b + 0.5); bas = -1; }
        }
        if (k > k1) break;
        const sag = h[r * n + k + 1], alt = h[(r + 1) * n + k];
        const fark = (u) => (secili ? secili.has(v) !== secili.has(u) : u !== v && u >= 0 && v >= 0);
        if (fark(sag)) { cizgi.moveTo(px + b, py); cizgi.lineTo(px + b, py + b); }
        if (fark(alt)) { cizgi.moveTo(px, py + b); cizgi.lineTo(px + b, py + b); }
      }
    }
    if (secili) { c.fillStyle = "rgba(8,11,20,.5)"; c.fill(perde); }
    c.strokeStyle = secili ? "#fff" : "rgba(255,255,255,.4)"; c.lineWidth = secili ? 2 : 1; c.stroke(cizgi);
  }
  const daire = (x, y, r, renk, kenar = "#fff", w = 1.5) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = renk; c.fill(); c.lineWidth = w; c.strokeStyle = kenar; c.stroke(); };
  function boya() {
    kare = 0;
    if (olu || !en) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = "#2e90b0"; c.fillRect(0, 0, en, boy);
    zemin();
    const s = sahne(g.s);
    if (s.izgara) sinirlar(s.izgara, s.secili);
    c.textAlign = "center"; c.textBaseline = "middle";
    if (s.sira?.length) {
      c.beginPath();
      s.sira.slice(0, 8).forEach((p, i) => { const [x, y] = ekran(p.x, p.y); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
      c.strokeStyle = "#fff"; c.lineWidth = 3; c.setLineDash([7, 6]); c.stroke(); c.setLineDash([]);
    }
    const r = g.s < 0.09 ? 5 : g.s < 0.2 ? 8 : 12;
    for (const { p, renk, im, bitti: b, kilit } of s.nokta || []) {
      const [x, y] = ekran(p.x, p.y);
      if (x < -20 || y < -20 || x > en + 20 || y > boy + 20) continue;
      c.globalAlpha = b ? 0.6 : 1;
      daire(x, y, r, b ? "#6b7280" : renk);
      if (r > 7) {
        if (b) { c.font = `bold ${r + 1}px system-ui`; c.fillStyle = "#fff"; c.fillText("✓", x, y + 0.5); }
        else simgeCiz(c, im, x, y, r, dpr);
      }
      // Ön koşulu olan noktanın köşesinde küçük kilit.
      if (kilit && !b && r > 7) simgeCiz(c, "🔒", x + r * 0.8, y + r * 0.8, r * 0.65, dpr);
      c.globalAlpha = 1;
    }
    (s.sira || []).slice(0, 8).forEach((p, i) => { const [x, y] = ekran(p.x, p.y); daire(x + r, y - r, 8, "#fff", "#111", 1); c.fillStyle = "#111"; c.font = "bold 10px system-ui"; c.fillText(String(i + 1), x + r, y - r + 0.5); });
    if (s.sec) { const [x, y] = ekran(s.sec.x, s.sec.y); c.beginPath(); c.arc(x, y, r + 6, 0, 7); c.lineWidth = 3.5; c.strokeStyle = "#fff"; c.stroke(); }
    for (const b of s.balon || []) {
      const [x, y] = ekran(b.x, b.y);
      c.font = "600 11px system-ui";
      const w = Math.max(c.measureText(b.ad).width, 24) + 14;
      c.fillStyle = "rgba(17,23,34,.92)"; c.strokeStyle = "rgba(255,255,255,.55)"; c.lineWidth = 1;
      c.beginPath(); c.roundRect(x - w / 2, y - 17, w, 34, 10); c.fill(); c.stroke();
      c.fillStyle = "#cbd5e1"; c.fillText(b.ad, x, y - 7); c.fillStyle = "#fff"; c.font = "bold 13px system-ui"; c.fillText(String(b.n), x, y + 8);
      b.kutu = [x - w / 2, y - 17, w, 34];
    }
    bitti?.(s);
    tuval._sahne = s;
  }
  function boyutla() {
    const d = tuval.getBoundingClientRect();
    if (!d.width) return;
    dpr = Math.min(3, globalThis.devicePixelRatio || 1); en = d.width; boy = d.height;
    tuval.width = Math.round(en * dpr); tuval.height = Math.round(boy * dpr);
    sinirla(); ciz();
  }
  function yakinlas(k, px, py) {
    const [x, y] = dunya(px, py);
    g.s *= k; sinirla();
    g.x = x - (px - en / 2) / g.s; g.y = y + (py - boy / 2) / g.s;
    sinirla(); ciz();
  }
  // Verilen noktaların hepsi görünecek biçimde yaklaşır.
  function sigdir(l, pay = 60) {
    if (!l.length) return;
    const xs = l.map(p => p.x), ys = l.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    g = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, s: Math.min((en - pay) / Math.max(200, x1 - x0), (boy - pay) / Math.max(200, y1 - y0), 0.7) };
    sinirla(); ciz();
  }
  const parmak = new Map();
  let basildi = null;
  const yer = (e) => { const d = tuval.getBoundingClientRect(); return [e.clientX - d.left, e.clientY - d.top]; };
  // Kenardan kaydırınca geri dönme ve aşağı çekme, haritayı gezerken araya girmesin.
  for (const o of ["touchstart", "touchmove"]) tuval.addEventListener(o, (e) => e.stopPropagation(), { passive: true });
  tuval.addEventListener("pointerdown", (e) => { tuval.setPointerCapture?.(e.pointerId); parmak.set(e.pointerId, yer(e)); basildi = parmak.size === 1 ? { a: yer(e), t: Date.now() } : null; });
  tuval.addEventListener("pointermove", (e) => {
    const once = parmak.get(e.pointerId);
    if (!once) return;
    const simdi = yer(e);
    if (parmak.size === 1) { g.x -= (simdi[0] - once[0]) / g.s; g.y += (simdi[1] - once[1]) / g.s; parmak.set(e.pointerId, simdi); sinirla(); ciz(); }
    else {
      const oteki = [...parmak].find(([id]) => id !== e.pointerId)[1];
      const u0 = Math.hypot(once[0] - oteki[0], once[1] - oteki[1]), u1 = Math.hypot(simdi[0] - oteki[0], simdi[1] - oteki[1]);
      parmak.set(e.pointerId, simdi);
      g.x -= (simdi[0] - once[0]) / 2 / g.s; g.y += (simdi[1] - once[1]) / 2 / g.s;
      if (u0 > 8) yakinlas(u1 / u0, (simdi[0] + oteki[0]) / 2, (simdi[1] + oteki[1]) / 2);
    }
  });
  const birak = (e) => {
    parmak.delete(e.pointerId);
    if (e.type === "pointerup" && basildi && Date.now() - basildi.t < 600) {
      const [px, py] = yer(e);
      if (Math.hypot(px - basildi.a[0], py - basildi.a[1]) < 8) {
        const s = tuval._sahne || {}, b = (s.balon || []).find(b => b.kutu && px >= b.kutu[0] && px <= b.kutu[0] + b.kutu[2] && py >= b.kutu[1] && py <= b.kutu[1] + b.kutu[3]);
        let en_ = null, m = 24;
        if (!b) for (const x of s.nokta || []) { const [x1, y1] = ekran(x.p.x, x.p.y), u = Math.hypot(x1 - px, y1 - py); if (u < m) { m = u; en_ = x.p; } }
        const [x, y] = dunya(px, py);
        dokun({ balon: b || null, nokta: en_, x, y });
      }
    }
    basildi = null;
  };
  tuval.addEventListener("pointerup", birak);
  tuval.addEventListener("pointercancel", birak);
  tuval.addEventListener("wheel", (e) => { e.preventDefault(); yakinlas(e.deltaY < 0 ? 1.25 : 0.8, ...yer(e)); }, { passive: false });
  const izle = globalThis.ResizeObserver ? new ResizeObserver(boyutla) : null;
  izle?.observe(tuval);
  boyutla();
  return {
    ciz, sigdir, yakinlas: (k) => yakinlas(k, en / 2, boy / 2),
    git(x, y, s) { g = { x, y, s: s || g.s }; sinirla(); ciz(); },
    gorunum: () => ({ ...g }),
    gorunen(p) { const [x, y] = ekran(p.x, p.y); return x >= 0 && y >= 0 && x <= en && y <= boy; },
    kapat() { olu = true; izle?.disconnect(); cancelAnimationFrame(kare); }
  };
}
