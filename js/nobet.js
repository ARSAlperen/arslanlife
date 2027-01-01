// Son Nöbet: iki telefonla oynanan ışık ve gölge oyunu (deneme turu, İskele odası).
// Kendi başına bir bölüm: uygulamadan yalnız { ben, bulut } alır; ileride ayrı uygulamaya taşınabilir.
// Fenerci'nin telefonu lambayı, Gölge'nin telefonu gölge kadını hesaplar; ikisi birbirine yalnız konum yollar.
import * as F from "./nobet-fizik.js?v=9.88.1";
import { PARCA, OLCEK } from "./nobet-parca.js?v=9.88.1";
import { baglan } from "./nobet-ag.js?v=9.88.1";

const ATLAS = new URL("../nobet/parcalar.webp", import.meta.url).href;
const ARKA = new URL("../nobet/iskele.jpg", import.meta.url).href;
const POZ = ["k_yer", "k_alt", "k_bel", "k_ust"];
const ROL_AD = { fenerci: "Fenerci", golge: "Gölge" };
const IPUCU = [
  "İlk adım: fenerci lambayı Yukarı alsın. Gölge, ▶ basılıyken Zıpla ile korkuluğun gölgesine çıksın.",
  "Tek bir lamba ayarı yetmez. Gölge bir basamakta dururken ayarı değiştirin: basamak onu da taşır.",
  "Kirişi itmek için lamba Uzak olmalı. Önce sekinin gölgesine yaklaşın, sonra uzaklaştırın."
];

let K = null; // açık oyun
export const durumBak = () => K; // testler için

const resim = (src) => new Promise((tamam, olmadi) => { const i = new Image(); i.onload = () => tamam(i); i.onerror = olmadi; i.src = src; });

const yeniDurum = (tur = 0) => ({
  tur, asama: 0, // 0: kiriş yukarıda, 1: köprü kuruldu, 2: kapıdan geçildi
  f: { x: 130, h: 2, d: 1 }, L: F.isik(130, F.YUKSEKLIK[2], F.UZAKLIK[1]), g: F.yeniGolge(), dus: 0, anim: 0
});

export function ac({ ben, bulut }) {
  if (K) return;
  const kok = document.createElement("div");
  kok.className = "nb";
  kok.innerHTML = `<style>${STIL}</style><div class="nb-ust"><button data-is="kapat" aria-label="Kapat">✕</button><span class="nb-bag"></span><button data-is="ipucu">İpucu</button><button data-is="bastan">Baştan</button></div><div class="nb-sahne"><canvas width="${F.EN}" height="${F.BOY}"></canvas></div><div class="nb-soz"></div><div class="nb-alt"></div><div class="nb-kart"></div>`;
  document.body.appendChild(kok);
  K = {
    kok, ben, bulut, es: ben === "alperen" ? "zeynep" : "alperen", rol: "", tek: false, ...yeniDurum(), basili: {}, esRol: "",
    bag: "bekliyor", soz: "", sozSure: 0, ipucu: 0, son: 0, gonderim: 0, ag: null, kare: 0, olay: new AbortController()
  };
  const o = { signal: K.olay.signal };
  kok.addEventListener("pointerdown", bas, o);
  addEventListener("pointerup", birak, o);
  addEventListener("pointercancel", birak, o);
  kok.addEventListener("contextmenu", (e) => e.preventDefault(), o);
  kok.addEventListener("touchmove", (e) => e.preventDefault(), { ...o, passive: false });
  navigator.wakeLock?.request("screen").then((k) => { if (K) K.uyanik = k; else k.release(); }).catch(() => {});
  document.addEventListener("visibilitychange", () => { if (K) { K.basili = {}; if (!document.hidden) navigator.wakeLock?.request("screen").then((k) => { if (K) K.uyanik = k; }).catch(() => {}); } }, o);
  kart(`<h2>Son Nöbet</h2><p>Görseller yükleniyor…</p>`);
  Promise.all([resim(ATLAS), resim(ARKA)]).then(([atlas, arka]) => {
    if (!K) return;
    K.atlas = atlas; K.arka = arka; K.siyah = siyahKopya(atlas);
    secim();
  }).catch(() => kart(`<h2>Son Nöbet</h2><p>Görseller inemedi. İnterneti kontrol edip yeniden aç.</p><button data-is="kapat">Kapat</button>`));
}

function kapat() {
  if (!K) return;
  cancelAnimationFrame(K.kare);
  K.olay.abort();
  K.ag?.kapat();
  K.uyanik?.release().catch(() => {});
  K.kok.remove();
  K = null;
}

function kart(ic) {
  const e = K.kok.querySelector(".nb-kart");
  e.innerHTML = ic ? `<div>${ic}</div>` : "";
  e.style.display = ic ? "flex" : "none";
}
const secim = () => kart(`<h2>Son Nöbet</h2><p>Yıllar sonra adaya döndün. Lambayı yaktığında duvarda bir kadın gölgesi belirdi. Kule kapısı karşıda, köprü ise çoktan yıkılmış.</p><p>İki telefon, iki rol. Yan yana oturun, konuşun.</p>
  <button data-is="rol" data-v="fenerci">🏮 Fenerci<small>Yürür, lambayı yönetir</small></button><button data-is="rol" data-v="golge">🌑 Gölge<small>Yalnız gölgelerin üstünde yürür</small></button>
  <button class="nb-ince" data-is="tek">Tek telefonda dene</button><button class="nb-ince" data-is="kapat">Vazgeç</button>`);

function basla(rol, tek) {
  K.rol = rol; K.tek = tek;
  kart("");
  if (!tek) K.ag = baglan({ ben: K.ben, es: K.es, bulut: K.bulut, mesaj: gelen, durum: (d) => { if (K) { K.bag = d; ustYaz(); } } });
  tuslar(); ustYaz();
  soz(rol === "fenerci" ? "Gölge korkuluğun gölgesine zıplayacak. Lambayı yükseltirsen o gölge alçalır." : "▶ basılıyken Zıpla: ilk durağın korkuluğun gölgesi. Yetişemiyorsan fenerci lambayı yükseltsin.", 6);
  K.son = performance.now();
  K.kare = requestAnimationFrame(dongu);
}

function ustYaz() {
  const e = K.kok.querySelector(".nb-bag");
  if (K.tek) { e.textContent = "Tek telefon"; return; }
  const ayni = K.esRol === K.rol;
  e.textContent = `${ROL_AD[K.rol]} · ${ayni ? "İkiniz de aynı rolde!" : { dogrudan: "🟢 bağlı", yedek: "🟡 yavaş bağlantı", bekliyor: "⏳ eşin bekleniyor", yok: "🔴 bulut kapalı" }[K.bag]}`;
}

function soz(metin, sure = 4) {
  K.soz = metin; K.sozSure = sure;
  K.kok.querySelector(".nb-soz").textContent = metin;
}

function tuslar() {
  const alt = K.kok.querySelector(".nb-alt");
  const yon = (k) => `<button class="nb-b" data-tut="${k}-sol">◀</button><button class="nb-b" data-tut="${k}-sag">▶</button>`;
  const secenek = (is, ad, liste) => `<div class="nb-sira"><span>${ad}</span>${liste.map(([v, y]) => `<button data-is="${is}" data-v="${v}" class="${K.f[is] === v ? "sec" : ""}">${y}</button>`).join("")}</div>`;
  const sekme = K.tek ? `<div class="nb-sira">${["fenerci", "golge"].map((r) => `<button data-is="sekme" data-v="${r}" class="${K.rol === r ? "sec" : ""}">${ROL_AD[r]}</button>`).join("")}</div>` : "";
  alt.innerHTML = sekme + (K.rol === "fenerci"
    ? secenek("h", "Lamba", [[0, "Yere"], [1, "Aşağı"], [2, "Bel"], [3, "Yukarı"]]) + secenek("d", "Duvara", [[0, "Yakın"], [1, "Orta"], [2, "Uzak"]]) + `<div class="nb-sira nb-yur">${yon("f")}</div>`
    : `<div class="nb-sira nb-yur">${yon("g")}<button class="nb-b" data-tut="zipla">Zıpla</button><button class="nb-b" data-is="it">İt</button></div>`);
}

function bas(e) {
  const b = e.target.closest("button");
  if (!b || !K) return;
  e.preventDefault();
  if (b.dataset.tut) { K.basili[e.pointerId] = b.dataset.tut; return; }
  const { is, v } = b.dataset;
  if (is === "kapat") kapat();
  else if (is === "rol") basla(v, false);
  else if (is === "tek") basla("fenerci", true);
  else if (is === "sekme") { K.rol = v; tuslar(); }
  else if (is === "h" || is === "d") { K.f[is] = Number(v); tuslar(); }
  else if (is === "it") it();
  else if (is === "ipucu") { soz(IPUCU[K.ipucu % IPUCU.length], 9); K.ipucu++; }
  else if (is === "bastan") {
    if (b.dataset.emin) { b.dataset.emin = ""; b.textContent = "Baştan"; Object.assign(K, yeniDurum(Date.now())); tuslar(); }
    else { b.dataset.emin = "1"; b.textContent = "Emin misin?"; setTimeout(() => { b.dataset.emin = ""; b.textContent = "Baştan"; }, 2500); }
  } else if (is === "devam") kart("");
}
function birak(e) { if (K) delete K.basili[e.pointerId]; }
const tutuluyor = (k) => Object.values(K.basili).includes(k);

function it() {
  if (K.asama > 0) return;
  const r = F.itme(K.g, K.L);
  if (r.olur) kopru(); else soz(r.neden);
}
function kopru() {
  K.asama = 1; K.dus = 0;
  soz("Kiriş düştü, köprü oldu! Fenerci lambayı alıp karşıya geçebilir.", 7);
}
function son() {
  K.asama = 2;
  kart(`<h2>Kapı açıldı</h2><p>Eşiğin ardında bir seyir defteri duruyor. Son sayfadaki yazı senin el yazın:</p><p class="nb-el">"Lambayı o gece ben söndürmedim."</p><p>Altındaki tarih: yarın.</p><p><small>Deneme turu burada biter. Takıldığınız, sevdiğiniz, sıkıldığınız yerleri Claude'a yazın.</small></p><button data-is="devam">Odaya bak</button><button class="nb-ince" data-is="kapat">Kapat</button>`);
}

// Eşten gelen durum. tur büyükse eş "Baştan" demiştir; aşama yalnız ileri gider.
function gelen(m) {
  if (!K) return;
  if (m.tur > K.tur) { Object.assign(K, yeniDurum(m.tur)); tuslar(); }
  if (m.tur < K.tur) return;
  if (K.esRol !== m.r) { K.esRol = m.r; ustYaz(); }
  if (m.r === K.rol) return;
  if (m.r === "fenerci" && m.f) K.f = m.f;
  if (m.r === "golge" && m.g) K.gHedef = m.g;
  if (m.asama > K.asama) { if (m.asama === 1) kopru(); else son(); }
}

function guncelle(dt) {
  const benimF = K.tek || K.rol === "fenerci", benimG = K.tek || K.rol === "golge";
  const yonF = (tutuluyor("f-sag") ? 1 : 0) - (tutuluyor("f-sol") ? 1 : 0);
  K.yurur = false;
  if (benimF && yonF) {
    const sag = K.asama > 0 ? F.SAG_X : F.SOL_X;
    const x = Math.max(F.KAPAK_X, Math.min(sag, K.f.x + yonF * 150 * dt));
    K.yurur = x !== K.f.x; K.f.x = x; K.yon = yonF;
  } else if (!benimF) { K.yurur = Math.abs((K.sonFx ?? K.f.x) - K.f.x) > 0.3; }
  K.sonFx = K.f.x;

  // Lamba hedefe yumuşakça kayar; gölgeler de onunla.
  const h = F.YUKSEKLIK[K.f.h], hedef = F.isik(K.f.x, h, F.UZAKLIK[K.f.d]), a = Math.min(1, dt * 5);
  const once = F.basamaklar(K.L);
  K.L = { x: K.L.x + (hedef.x - K.L.x) * a, y: K.L.y + (hedef.y - K.L.y) * a, s: K.L.s + (hedef.s - K.L.s) * a };
  const simdi = F.basamaklar(K.L);

  if (K.asama > 0 && K.f.x > F.SOL_X + 20) {
    // Fenerci karşıya geçiyor: gölge sahibinin yanına döner.
    const y = F.ZEMIN_Y;
    K.g = { x: K.f.x - 75, y, vy: 0, on: -1, yon: K.yon || 1, yurur: K.yurur };
  } else if (benimG) {
    const yon = (tutuluyor("g-sag") ? 1 : 0) - (tutuluyor("g-sol") ? 1 : 0);
    const zipla = tutuluyor("zipla") && !K.zipladi;
    K.zipladi = tutuluyor("zipla");
    K.g = F.adim(K.g, { yon, zipla }, dt, simdi, once);
    if (K.g.y > F.BOY + 60) { K.g = F.yeniGolge(K.f.x); soz("Karanlığa düştü ve fenercinin ayağının dibine döndü."); }
  } else if (K.gHedef) {
    const t = K.gHedef, b = Math.min(1, dt * 14);
    const uzak = Math.hypot(t.x - K.g.x, t.y - K.g.y) > 200;
    K.g = { ...t, x: uzak ? t.x : K.g.x + (t.x - K.g.x) * b, y: uzak ? t.y : K.g.y + (t.y - K.g.y) * b };
  }
  if (K.asama === 1 && K.f.x >= F.KAPI_X && benimF) son();
  K.dus = Math.min(1, K.dus + dt * 1.6);
  K.anim += dt;
  if (K.sozSure > 0 && (K.sozSure -= dt) <= 0) K.kok.querySelector(".nb-soz").textContent = "";
}

function dongu(simdi) {
  if (!K) return;
  const dt = Math.min(0.033, (simdi - K.son) / 1000 || 0);
  K.son = simdi;
  guncelle(dt);
  ciz();
  if (K.ag && simdi - K.gonderim > 45) {
    K.gonderim = simdi;
    const g = K.g, y = (n) => Math.round(n);
    K.ag.gonder({ r: K.rol, tur: K.tur, asama: K.asama, ...(K.rol === "fenerci" ? { f: { x: y(K.f.x), h: K.f.h, d: K.f.d } } : { g: { x: y(g.x), y: y(g.y), vy: y(g.vy), on: g.on, yon: g.yon, yurur: g.yurur } }) });
  }
  K.kare = requestAnimationFrame(dongu);
}

// ---- Çizim ----
function siyahKopya(atlas) {
  const c = document.createElement("canvas");
  c.width = atlas.width; c.height = atlas.height;
  const x = c.getContext("2d");
  x.drawImage(atlas, 0, 0);
  x.globalCompositeOperation = "source-in";
  x.fillStyle = "#03040b";
  x.fillRect(0, 0, c.width, c.height);
  // Gölgenin nerede olduğu karanlıkta da seçilsin diye soğuk bir hale (bir kez çizilir).
  const h = document.createElement("canvas");
  h.width = c.width; h.height = c.height;
  const y = h.getContext("2d");
  y.shadowColor = "rgba(125,175,255,.95)"; y.shadowBlur = 7;
  y.drawImage(c, 0, 0);
  y.drawImage(c, 0, 0);
  return h;
}
function parca(g, ad, x, y, w, h, kaynak = K.atlas) {
  const p = PARCA[ad];
  g.drawImage(kaynak, p.x, p.y, p.w, p.h, x, y, w, h ?? (p.h * w) / p.w);
}
// Ayak noktasından: parçayı kendi ölçüsünde çizer; yon -1 ise aynalar.
function kisi(g, ad, x, y, yon = 1) {
  const p = PARCA[ad], w = p.w / OLCEK, h = p.h / OLCEK;
  g.save();
  g.translate(x, y);
  g.scale(yon, 1);
  g.drawImage(K.atlas, p.x, p.y, p.w, p.h, -p.ax / OLCEK, -h, w, h);
  g.restore();
}
const yukseklikOrani = (ad) => PARCA[ad].h / PARCA[ad].w;
// Gerçek nesnelerin ekrandaki yeri (üst yüzey = fizikteki y).
function nesneKutusu(i) {
  const n = F.NESNE[i], w = n.x2 - n.x1;
  return { ad: n.ad, x: n.x1, y: n.y - 4, w, h: w * yukseklikOrani(n.ad) };
}
const kirisKutusu = () => { const n = F.NESNE[F.KIRIS_NESNE], w = 190, h = w * yukseklikOrani("kiris"); return { x: n.x1 - 20, y: n.y - h + 2, w, h }; };

function ciz() {
  const c = K.kok.querySelector("canvas"), g = c.getContext("2d"), L = K.L;
  g.drawImage(K.arka, 0, 0, F.EN, F.BOY);
  // Karanlık ve lamba ışığı
  const r = 360 + L.s * 190;
  let q = g.createRadialGradient(L.x, L.y, 30, L.x, L.y, r);
  q.addColorStop(0, "rgba(6,8,20,0)"); q.addColorStop(0.55, "rgba(6,8,20,.38)"); q.addColorStop(1, "rgba(6,8,20,.74)");
  g.fillStyle = q; g.fillRect(0, 0, F.EN, F.BOY);
  g.globalCompositeOperation = "lighter";
  q = g.createRadialGradient(L.x, L.y, 0, L.x, L.y, r * 0.8);
  q.addColorStop(0, "rgba(185,130,55,.55)"); q.addColorStop(1, "rgba(150,100,35,0)");
  g.fillStyle = q; g.fillRect(0, 0, F.EN, F.BOY);
  g.globalCompositeOperation = "source-over";

  // Gölgeler: gerçek nesnenin lambadan büyütülmüş siyah kopyası.
  const golge = (k, ad) => parca(g, ad, L.x + L.s * (k.x - L.x), L.y + L.s * (k.y - L.y), k.w * L.s, k.h * L.s, K.siyah);
  g.globalAlpha = 0.9;
  F.NESNE.forEach((_, i) => { const k = nesneKutusu(i); golge(k, k.ad); });
  if (K.asama === 0) golge(kirisKutusu(), "kiris");
  g.globalAlpha = 1;
  // Basılabilen gölge kenarları soğuk bir çizgiyle belli olur.
  g.lineWidth = 6; g.lineCap = "round"; g.shadowColor = "rgba(140,190,255,.9)"; g.shadowBlur = 10;
  F.basamaklar(L).forEach((b, i) => {
    if (!F.gecerli(b)) return;
    g.strokeStyle = K.g.on === i ? "#e4f1ff" : "rgba(165,205,255,.85)";
    g.beginPath(); g.moveTo(b.x1, b.y); g.lineTo(b.x2, b.y); g.stroke();
  });
  g.shadowBlur = 0;

  // Gerçek dünya
  parca(g, "ada", -15, F.ZEMIN_Y - 6, 352);
  parca(g, "ada", F.SAG_SEKI.x1, F.ZEMIN_Y - 6, 235);
  parca(g, "kapi", 668, F.ZEMIN_Y - 152, 95);
  F.NESNE.forEach((_, i) => { const k = nesneKutusu(i); parca(g, k.ad, k.x, k.y, k.w, k.h); });
  const ki = kirisKutusu();
  if (K.asama === 0) parca(g, "kiris", ki.x, ki.y, ki.w, ki.h);
  else {
    const t = K.dus * K.dus, x = ki.x + (F.ZEMIN.x2 - 35 - ki.x) * t, y = ki.y + (F.ZEMIN_Y - 10 - ki.y) * t;
    parca(g, "kiris", x, y, ki.w + (270 - ki.w) * t, ki.h);
  }

  // Fenerci
  const kare = Math.floor(K.anim * 10) % 8;
  const yurur = K.yurur && K.f.h === 2;
  const fad = yurur ? `k_yur${kare}` : POZ[K.f.h];
  kisi(g, fad, K.f.x, F.ZEMIN_Y + 2 - (K.yurur && !yurur ? Math.abs(Math.sin(K.anim * 9)) * 6 : 0));
  // Gölge kadın
  const o = K.g;
  const havada = o.on < 0 && o.vy !== 0;
  const gad = havada ? (o.vy < 0 ? "g_zip" : "g_dus") : o.yurur ? `g_yur${kare}` : "g_dur";
  g.shadowColor = "rgba(150,190,255,.75)"; g.shadowBlur = 16;
  kisi(g, gad, o.x, o.y + 2 + (gad === "g_dur" ? Math.sin(K.anim * 2) * 2 : 0), o.yon);
  g.shadowBlur = 0;

  g.globalCompositeOperation = "lighter";
  q = g.createRadialGradient(L.x, L.y, 0, L.x, L.y, 46);
  q.addColorStop(0, "rgba(255,215,130,.75)"); q.addColorStop(1, "rgba(255,180,80,0)");
  g.fillStyle = q; g.beginPath(); g.arc(L.x, L.y, 46, 0, 7); g.fill();
  g.globalCompositeOperation = "source-over";

  // Yağmur
  g.strokeStyle = "rgba(190,210,255,.16)"; g.lineWidth = 2; g.beginPath();
  for (let i = 0; i < 90; i++) {
    const y = ((i * 233 + K.anim * 900) % 1450) - 60, x = (i * 149 + 40) % 800 - y * 0.12;
    g.moveTo(x, y); g.lineTo(x - 4, y + 30);
  }
  g.stroke();
}

const STIL = `
.nb{position:fixed;inset:0;z-index:100000;background:#070912;color:#e9e4d6;display:flex;flex-direction:column;align-items:stretch;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);font:15px/1.4 -apple-system,system-ui,sans-serif;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:none}
.nb button{font:inherit;color:#e9e4d6;background:#1b2033;border:1px solid #333b58;border-radius:11px;min-height:40px;padding:6px 10px;touch-action:none}
.nb button:active{background:#3a4368}
.nb-ust{display:flex;gap:8px;align-items:center;padding:6px 8px}
.nb-ust button{min-height:34px;padding:3px 11px;font-size:14px}
.nb-bag{flex:1;font-size:13px;color:#aab0c8;text-align:center}
.nb-sahne{flex:1;min-height:0;display:flex;justify-content:center;align-items:center}
.nb-sahne canvas{max-width:100%;max-height:100%;aspect-ratio:756/1344;height:100%;object-fit:contain}
.nb-soz{min-height:36px;padding:2px 12px;text-align:center;font-size:13px;color:#ffd98e}
.nb-alt{padding:0 8px 8px;display:flex;flex-direction:column;gap:6px}
.nb-sira{display:flex;gap:6px;align-items:center}
.nb-sira span{width:52px;font-size:12px;color:#8f96b5}
.nb-sira button{flex:1}
.nb-sira button.sec{background:#c8913a;border-color:#e9b45c;color:#170f02;font-weight:700}
.nb-yur button{min-height:52px;font-size:18px}
.nb-kart{position:absolute;inset:0;background:rgba(5,7,15,.9);display:none;align-items:center;justify-content:center;padding:22px;overflow:auto}
.nb-kart>div{max-width:360px;display:flex;flex-direction:column;gap:10px;text-align:center}
.nb-kart h2{font:700 30px/1.2 Georgia,serif;color:#f2c879;margin:0}
.nb-kart p{margin:0}
.nb-kart small{display:block;font-size:12px;color:#9aa1c0}
.nb-kart .nb-ince{background:transparent;border-color:#2a3048;color:#aab0c8}
.nb-el{font:italic 20px/1.4 Georgia,serif;color:#f2c879}
`;
