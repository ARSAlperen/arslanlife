// Son Nöbet: iki telefonla oynanan ışık ve gölge oyunu (deneme turu, İskele odası).
// Kendi başına bir bölüm: uygulamadan yalnız { ben, bulut } alır; ileride ayrı uygulamaya taşınabilir.
// Fenerci'nin telefonu lambayı, Gölge'nin telefonu gölge kadını hesaplar; ikisi birbirine yalnız konum yollar.
import * as F from "./nobet-fizik.js?v=9.93.0";
import * as U from "./nobet-durak.js?v=9.93.0";
import { PARCA, OLCEK, KAPTAN, GOLGE, TEHDIT } from "./nobet-parca.js?v=9.93.0";
import { baglan } from "./nobet-ag.js?v=9.93.0";

const ATLAS = new URL("../nobet/parcalar.webp", import.meta.url).href;
const KAPTAN_RESIM = new URL("../nobet/kaptan.webp", import.meta.url).href;
const GOLGE_RESIM = new URL("../nobet/golge.webp", import.meta.url).href;
const ARKA = new URL("../nobet/iskele.jpg", import.meta.url).href;
const TEHDIT_RESIM = new URL("../nobet/tehdit.webp", import.meta.url).href;
// 1-3. durakların arka planı: gece ve şimşek hali.
const SAHNE = [1, 2, 3].flatMap((n) => [new URL(`../nobet/durak${n}.jpg`, import.meta.url).href, new URL(`../nobet/durak${n}s.jpg`, import.meta.url).href]);
const ROL_AD = { fenerci: "Fenerci", golge: "Gölge" };
// Sıradaki iş: [fenerciye, gölgeye]
const HEDEF = [
  ["Sağ çubuğu aşağı çek: korkuluğun gölgesi insin.", "Korkuluğun gölgesi inince üstüne zıpla."],
  ["Işığı sabit tut, Gölge mandala uzanacak.", "Sağa yürü, mandalın gölgesini çek."],
  ["Vinç serbest. Kancaya git ve lambayı as.", "Vinç serbest. Fenerci lambayı kancaya assın."],
  ["Işık sabit. Gölge vincin gölgesine çıksın.", "Vincin gölgesine zıpla."],
  ["Soldaki çarka git, \"Çarkı çevir\"i basılı tut.", "Vincin üstünde kal, seni taşıyacak."],
  ["Bekle: Gölge kirişi indirecek.", "Kirişin gölgesine yaklaş ve it."],
  ["Lambayı al, köprüden kapıya yürü.", "\"Dondur\"u basılı tut, fenerci geçsin."]
];
const IPUCU = [
  "Lamba yükseldikçe gölgeler alçalır. Kesik çizgiler hangi gölgenin kime ait olduğunu gösterir.",
  "Fenerci duvara yaklaşırsa gölgeler büyür, öne gelirse küçülür.",
  "Noktalı yay, zıplarsan nereye ineceğini gösterir.",
  "Gölge, Zıpla basılı tutulursa kısa süre süzülür: daha uzağa gider, daha yükseğe çıkmaz."
];

const KAYIT = "nobet_durak"; // bitirilen son yerden devam
const kayitliDurak = () => { try { return Math.min(U.DURAKLAR.length - 1, Math.max(0, +localStorage.getItem(KAYIT) || 0)); } catch { return 0; } };
const kaydet = (n) => { try { localStorage.setItem(KAYIT, n); } catch {} };

let K = null; // açık oyun
export const durumBak = () => K; // testler için

const resim = (src) => new Promise((tamam, olmadi) => { const i = new Image(); i.onload = () => tamam(i); i.onerror = olmadi; i.src = src; });

function yeniDurum(tur = 0, durak = 0) {
  const f = F.yeniFenerci();
  return { tur, durak, t: U.yeniTehdit(), basladi: false, sonKonum: null, sonGolge: null, vincOnce: null, oncekiAsili: false, f, L: F.lamba(f), g: F.yeniGolge(f.x), gHedef: null, p: 0, mandal: false, kiris: false, son: false, don: null, donKalan: F.DONDURMA, dus: 0, anim: 0, indi: -1, havadaydi: false, yol: 0, golgeYol: 0, yurur: false, cevir: false };
}

export function ac({ ben, bulut }) {
  if (K) return;
  const kok = document.createElement("div");
  kok.className = "nb";
  kok.innerHTML = `<style>${STIL}</style><div class="nb-ust"><button data-is="kapat" aria-label="Kapat">✕</button><span class="nb-bag"></span><button data-is="ipucu">İpucu</button><button data-is="bastan">Baştan</button></div><div class="nb-sahne"><canvas width="${F.EN}" height="${F.BOY}"></canvas><div class="nb-hedef"></div><div class="nb-soz"></div><div class="nb-alt"></div></div><div class="nb-kart"></div>`;
  document.body.appendChild(kok);
  K = {
    kok, ben, bulut, es: ben === "alperen" ? "zeynep" : "alperen", rol: "", tek: false, ...yeniDurum(0, kayitliDurak()), basili: {}, cubuk: {}, esRol: "",
    bag: "bekliyor", sozSure: 0, ipucu: 0, zaman: 0, gonderim: 0, ag: null, kare: 0, olay: new AbortController()
  };
  const o = { signal: K.olay.signal };
  kok.addEventListener("pointerdown", bas, o);
  addEventListener("pointermove", surukle, o);
  addEventListener("pointerup", birak, o);
  addEventListener("pointercancel", birak, o);
  kok.addEventListener("contextmenu", (e) => e.preventDefault(), o);
  kok.addEventListener("touchmove", (e) => e.preventDefault(), { ...o, passive: false });
  navigator.wakeLock?.request("screen").then((k) => { if (K) K.uyanik = k; else k.release(); }).catch(() => {});
  document.addEventListener("visibilitychange", () => { if (K) { K.basili = {}; for (const id in K.cubuk) cubukBirak(id); if (!document.hidden) navigator.wakeLock?.request("screen").then((k) => { if (K) K.uyanik = k; }).catch(() => {}); } }, o);
  kart(`<h2>Son Nöbet</h2><p>Görseller yükleniyor…</p>`);
  Promise.all([resim(ATLAS), resim(ARKA), resim(KAPTAN_RESIM), resim(GOLGE_RESIM), resim(TEHDIT_RESIM), ...SAHNE.map(resim)]).then(([atlas, arka, kaptan, golge, tehdit, ...sahne]) => {
    if (!K) return;
    K.atlas = atlas; K.arka = arka; K.kaptan = kaptan; K.golge = golge; K.tehdit = tehdit; K.sahne = sahne; K.siyah = siyahKopya(atlas);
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
const secim = () => kart(`<h2>Son Nöbet</h2><p>Yıllar sonra adaya döndün. Lambayı yaktığında duvarda bir kadın gölgesi belirdi. Kule kapısı karşıda, köprü ise çoktan yıkılmış.</p><p>Fenerci'nin ışığı Gölge'nin zemini, Gölge'nin eli Fenerci'nin yolu. Yan yana oturun, konuşun.</p>
  <button data-is="rol" data-v="fenerci">🏮 Fenerci<small>Yürür, lambayı tutar, çarkı çevirir</small></button><button data-is="rol" data-v="golge">🌑 Gölge<small>Gölgelerde yürür, gölgeyle gerçeği oynatır</small></button>
  <div class="nb-duraklar">Durak: ${U.DURAKLAR.map((d, i) => `<button data-is="durak" data-v="${i}" class="${K.durak === i ? "sec" : ""}">${i + 1}</button>`).join("")}</div>
  <button class="nb-ince" data-is="tek">Tek telefonda dene</button><button class="nb-ince" data-is="kapat">Vazgeç</button>`);

function basla(rol, tek) {
  K.rol = rol; K.tek = tek;
  kart("");
  ses(); // iOS sesi ancak dokunuşla açar
  if (!tek) K.ag = baglan({ ben: K.ben, es: K.es, bulut: K.bulut, mesaj: gelen, durum: (d) => { if (K) { K.bag = d; ustYaz(); } } });
  tuslar(); ustYaz();
  K.zaman = performance.now();
  K.kare = requestAnimationFrame(dongu);
}

function ustYaz() {
  const e = K.kok.querySelector(".nb-bag");
  if (K.tek) { e.textContent = "Tek telefon"; return; }
  const ayni = K.esRol === K.rol;
  e.textContent = `${ROL_AD[K.rol]} · ${ayni ? "İkiniz de aynı rolde!" : { dogrudan: "🟢 bağlı", yedek: "🟡 yavaş bağlantı", bekliyor: "⏳ eşin bekleniyor", yok: "🔴 bulut kapalı" }[K.bag]}`;
}

function soz(metin, sure = 4) {
  K.sozSure = sure;
  K.kok.querySelector(".nb-soz").textContent = metin;
}

// ---- Tuşlar: iki saydam çubuk ve duruma göre beliren düğmeler, oyunun üstünde ----
function tuslar() {
  K.basili = {}; K.cubuk = {};
  const cubuk = (ad, y) => `<div class="nb-cubuk" data-cubuk="${ad}"><i></i><span>${y}</span></div>`;
  const sekme = K.tek ? `<div class="nb-sekme">${["fenerci", "golge"].map((r) => `<button data-is="sekme" data-v="${r}" class="${K.rol === r ? "sec" : ""}">${ROL_AD[r]}</button>`).join("")}</div>` : "";
  K.kok.querySelector(".nb-alt").innerHTML = sekme + (K.rol === "fenerci"
    ? `${cubuk("sol", "yürü")}<div class="nb-orta"><button data-is="kanca" hidden></button><button data-tut="cevir" hidden>Çarkı çevir</button><button data-tut="siper" hidden>Siper et<small>basılı tut</small></button></div>${cubuk("sag", "gölge")}`
    : `${cubuk("sol", "yürü")}<div class="nb-orta"><button data-is="mandal" hidden>Mandalı çek</button><button data-is="it" hidden>Kirişi it</button><button data-tut="don" hidden>Dondur</button></div><button class="nb-zipla" data-tut="zipla">Zıpla<small>tut: süzül</small></button>`);
}
const durak = () => U.DURAKLAR[K.durak];
const yuzeyler = (L, p, don) => (durak().vinc ? F.basamaklar(L, p, don) : U.basamaklar(durak(), L, don));
// Dondurulabilen yalnız gölgedir; sabit sahanlıklar değil.
const golgede = () => K.g.on >= 0 && (durak().vinc || K.g.on < durak().nesne.length);
function dugmeler() {
  const q = (s) => K.kok.querySelector(s), ac = (e, k) => { if (e && e.hidden === k) e.hidden = !k; };
  const vinc = !!durak().vinc;
  if (K.rol === "fenerci") {
    const k = q("[data-is=kanca]");
    ac(k, vinc && F.kancada(K.f) && !K.son);
    if (k) { const y = K.f.asili ? "Lambayı al" : "Lambayı as"; if (k.textContent !== y) k.textContent = y; }
    ac(q("[data-tut=cevir]"), vinc && F.carkta(K.f) && K.p < 1);
    ac(q("[data-tut=siper]"), !!durak().dalga);
  } else {
    ac(q("[data-is=mandal]"), vinc && !K.mandal && K.g.on === 0 && F.mandalda(K.g, K.L));
    ac(q("[data-is=it]"), vinc && !K.kiris && K.g.on === F.VINC_NO && F.kiriste(K.g, K.L));
    const d = q("[data-tut=don]");
    ac(d, golgede() || !!K.don);
    if (d) { const y = K.don ? `Donuk ${Math.ceil(K.donKalan)}` : "Dondur"; if (d.textContent !== y) d.textContent = y; }
  }
}

function cubukYaz(id, e) {
  const c = K.cubuk[id], r = c.el.getBoundingClientRect(), yari = r.width / 2;
  let x = (e.clientX - r.left - yari) / (yari * 0.7), y = (e.clientY - r.top - yari) / (yari * 0.7);
  const boy = Math.hypot(x, y);
  if (boy > 1) { x /= boy; y /= boy; }
  c.x = Math.abs(x) < 0.18 ? 0 : x; c.y = Math.abs(y) < 0.18 ? 0 : y;
  c.el.firstElementChild.style.transform = `translate(${x * yari * 0.55}px, ${y * yari * 0.55}px)`;
}
function cubukBirak(id) { const c = K.cubuk[id]; if (c) { c.el.firstElementChild.style.transform = ""; delete K.cubuk[id]; } }
const cubuk = (ad) => Object.values(K.cubuk).find((c) => c.el.dataset.cubuk === ad) || { x: 0, y: 0 };

function bas(e) {
  if (!K) return;
  const c = e.target.closest("[data-cubuk]");
  if (c) { e.preventDefault(); K.cubuk[e.pointerId] = { el: c, x: 0, y: 0 }; cubukYaz(e.pointerId, e); return; }
  const b = e.target.closest("button");
  if (!b) return;
  e.preventDefault();
  if (b.dataset.tut) { K.basili[e.pointerId] = b.dataset.tut; return; }
  const { is, v } = b.dataset;
  if (is === "kapat") kapat();
  else if (is === "rol") basla(v, false);
  else if (is === "tek") basla("fenerci", true);
  else if (is === "sekme") { K.rol = v; tuslar(); }
  else if (is === "durak") { kaydet(+v); Object.assign(K, yeniDurum(Date.now(), +v)); secim(); }
  else if (is === "kanca") { if (F.kancada(K.f)) K.f = { ...K.f, asili: !K.f.asili }; }
  else if (is === "mandal") { if (F.mandalda(K.g, K.L)) { K.mandal = true; soz("Mandal açıldı, vinç serbest!"); } }
  else if (is === "it") { if (F.kiriste(K.g, K.L)) { K.kiris = true; K.dus = 0; soz("Kiriş düştü, köprü oldu!"); } }
  else if (is === "ipucu") {
    const liste = durak().vinc ? [HEDEF[adimNo()][K.rol === "fenerci" ? 0 : 1], ...IPUCU] : durak().ipucu;
    soz(liste[K.ipucu % liste.length], 8); K.ipucu++;
  }
  else if (is === "bastan") {
    if (b.dataset.emin) { b.dataset.emin = ""; b.textContent = "Baştan"; Object.assign(K, yeniDurum(Date.now(), K.durak)); tuslar(); }
    else { b.dataset.emin = "1"; b.textContent = "Emin misin?"; setTimeout(() => { b.dataset.emin = ""; b.textContent = "Baştan"; }, 2500); }
  } else if (is === "devam") kart("");
}
function surukle(e) { if (K && K.cubuk[e.pointerId]) cubukYaz(e.pointerId, e); }
function birak(e) { if (K) { delete K.basili[e.pointerId]; cubukBirak(e.pointerId); } }
const tutuluyor = (k) => Object.values(K.basili).includes(k);

// Yalnız Fenerci'nin telefonu (ya da tek telefon) çağırır; eş yeni turu mesajdan öğrenir.
function yenidenKur(no, sebep) {
  kaydet(no);
  Object.assign(K, yeniDurum(Date.now(), no), { sebep });
  tuslar(); soz(sebep, 5);
}
function bitti() {
  K.son = true; kaydet(0);
  kart(`<h2>Kapı açıldı</h2><p>Eşiğin ardında bir seyir defteri duruyor. Son sayfadaki yazı senin el yazın:</p><p class="nb-el">"Lambayı o gece ben söndürmedim."</p><p>Altındaki tarih: yarın.</p><p><small>Şimdilik burada bitiyor: 5-10. duraklar yolda. Takıldığınız, sevdiğiniz, sıkıldığınız yerleri Claude'a yazın.</small></p><button data-is="devam">Odaya bak</button><button class="nb-ince" data-is="kapat">Kapat</button>`);
}

// Eşten gelen durum. tur büyükse eş "Baştan" demiştir. Fenerci kendisini ve vinci, Gölge kendisini, mandalı ve kirişi yollar.
function gelen(m) {
  if (!K) return;
  const yeniDurakNo = m.r === "fenerci" && m.r !== K.rol ? m.durak : K.durak;
  if (m.tur > K.tur || (m.tur === K.tur && yeniDurakNo !== K.durak)) {
    Object.assign(K, yeniDurum(m.tur, yeniDurakNo)); tuslar();
    if (m.sebep) soz(m.sebep, 5);
  }
  if (m.tur < K.tur) return;
  if (K.esRol !== m.r) { K.esRol = m.r; ustYaz(); }
  if (m.r === K.rol) return;
  if (m.r === "fenerci") {
    K.f = m.f; K.p = m.p; if (m.t) K.t = m.t;
    if (m.son && !K.son) bitti();
  } else if (m.r === "golge") {
    K.gHedef = m.g; K.don = m.don || null;
    if (m.mandal && !K.mandal) { K.mandal = true; soz("Mandal açıldı, vinç serbest!"); }
    if (m.kiris && !K.kiris) { K.kiris = true; K.dus = 0; soz("Kiriş düştü, köprü oldu!"); }
  }
}

function guncelle(dt) {
  const benimF = K.tek || K.rol === "fenerci", benimG = K.tek || K.rol === "golge";
  const onceki = { x: K.f.x, z: K.f.z };
  const D = durak();
  if (Object.keys(K.cubuk).length || Object.keys(K.basili).length) K.basladi = true;
  if (benimF) {
    const aktif = K.rol === "fenerci";
    K.f.siper = !!D.dalga && aktif && tutuluyor("siper");
    // Tek telefonda diğer oyuncunun işini oyun yapar: Gölge'yi oynarken dalgaya karşı siper.
    if (D.dalga && K.tek && !aktif && K.t.dalga < 0.6 && K.t.dalga > -U.DALGA.suren) K.f.siper = true;
    K.cevir = aktif && tutuluyor("cevir");
    const yon = aktif ? cubuk("sol") : { x: 0, y: 0 }, el = aktif ? cubuk("sag") : { x: 0, y: 0 };
    K.f = F.yurut(K.f, yon, el, dt, K.kiris);
    // Tehditler eş bağlıyken ve oyun başlayınca işler.
    const ikisi = K.tek || (K.esRol === "golge" && K.bag !== "bekliyor" && K.bag !== "yok");
    if (!D.vinc && ikisi && K.basladi && !K.son) {
      const r = U.tehditAdim(D, K.t, { g: K.g, L: K.L, siper: K.f.siper }, dt);
      if (K.tek && r.t.karanlik > K.t.karanlik) r.t.karanlik = K.t.karanlik + dt / 2;
      K.t = r.t; K.f.sonuk = K.t.sonuk > 0;
      if (r.olay === "sondu") soz("Dalga lambayı söndürdü!", 3);
      else if (r.olay === "kurtuldu") soz("Alev kurtuldu.", 2);
      else if (r.olay === "yakalandi") return yenidenKur(K.durak, "Karanlıktaki Gölge'yi yakaladı. Durak baştan.");
      else if (r.olay === "yag") return yenidenKur(K.durak, "Lambanın yağı bitti. Durak baştan.");
    }
    if (!D.vinc && ikisi && U.cikista(D, K.g) && K.g.vy === 0) return yenidenKur(K.durak + 1, `${D.ad} geçildi.`);
    // Vinç yalnız ışık asılıyken, mandal açıkken ve Gölge üstündeyken döner.
    const binili = K.g.on === F.VINC_NO;
    if (!D.vinc) { /* vinç yalnız 4. durakta */ }
    else if (K.cevir && K.p < 1) {
      if (!K.mandal) soz("Vinç kilitli: Gölge mandalı açmalı.", 2);
      else if (!K.f.asili) soz("İki elin lazım: önce lambayı kancaya as.", 2);
      else if (!binili) soz("Önce Gölge vincin gölgesine çıksın.", 2);
      else K.p = Math.min(1, K.p + F.VINC.hiz * dt);
    } else if (!K.kiris && K.p > 0 && !binili && K.g.vy === 0) K.p = Math.max(0, K.p - 0.3 * dt); // boş vinç geri döner
  }
  // Adımlar gidilen yola bağlı: ayak kaymaz. Eşin telefonunda konum seyrek geldiği için kısa bir süre beklenir.
  const onceX = K.sonKonum?.x ?? K.f.x, onceZ = K.sonKonum?.z ?? K.f.z;
  const gidilen = Math.hypot(K.f.x - onceX, (K.f.z - onceZ) * 100) / F.olcek(K.f.z);
  K.sonKonum = { x: K.f.x, z: K.f.z };
  const geriGeri = (K.f.x - onceX) * (K.f.yon || 1) < -0.15; // yüzü bir yana, adımı öbür yana
  if (gidilen > 0.15) { K.yol += Math.min(gidilen, 8) * (geriGeri ? -1 : 1); K.durma = 0; } else K.durma = (K.durma || 0) + dt;
  K.yurur = K.durma < 0.12;
  const onceG = K.sonGolge ?? K.g.x, adimG = Math.abs(K.g.x - onceG);
  K.sonGolge = K.g.x;
  if (K.g.vy === 0 && adimG < 20) K.golgeYol += adimG;

  // Lamba hedefe yumuşakça kayar; gölgeler de onunla.
  // Eldeyken fener kaptanla birlikte gider; yalnız elin kendi hareketi yumuşatılır.
  const hedef = F.lamba(K.f), a = Math.min(1, dt * 10);
  const once = yuzeyler(K.L, K.vincOnce ?? K.p, K.don);
  if (!K.f.asili && !K.oncekiAsili) K.L = { ...K.L, x: K.L.x + K.f.x - onceX, y: K.L.y + F.ayakY(K.f.z) - F.ayakY(onceZ) };
  K.oncekiAsili = K.f.asili;
  K.L = { x: K.L.x + (hedef.x - K.L.x) * a, y: K.L.y + (hedef.y - K.L.y) * a, s: K.L.s + (hedef.s - K.L.s) * a, asili: hedef.asili, carpan: hedef.carpan };
  K.vincOnce = K.p;

  if (benimG) {
    const aktif = K.rol === "golge";
    // Dondurma: basılı tuttukça üstünde durulan gölge olduğu yerde kalır.
    // Tek telefonda Fenerci siper ederken Gölge'nin basamağını oyun dondurur.
    const tut = ((aktif && tutuluyor("don")) || (K.tek && !aktif && K.f.siper && (golgede() || K.don))) && K.donKalan > 0;
    let cozuldu = -1;
    if (tut) {
      if (!K.don && golgede()) K.don = { i: K.g.on, ...yuzeyler(K.L, K.p)[K.g.on] };
      if (K.don) K.donKalan = Math.max(0, K.donKalan - dt);
    } else {
      if (K.don) { cozuldu = K.don.i; K.don = null; }
      K.donKalan = Math.min(F.DONDURMA, K.donKalan + 1.5 * dt);
    }
    const simdi = yuzeyler(K.L, K.p, K.don);
    if (cozuldu >= 0) {
      once[cozuldu] = simdi[cozuldu];
      if (K.g.on === cozuldu && Math.abs(simdi[cozuldu].y - K.g.y) > 30) K.g = { ...K.g, on: -1, vy: 1 };
    }
    const yon = aktif ? cubuk("sol").x : 0;
    const zipla = aktif && tutuluyor("zipla") && !K.zipladi;
    K.zipladi = tutuluyor("zipla");
    K.g = F.adim(K.g, { yon, zipla, suzul: K.zipladi }, dt, simdi, once, K.kiris);
    if (K.g.y > F.BOY + 60) { K.g = D.vinc ? F.donus(K.f, K.L, K.p, K.kiris) : F.yeniGolge(Math.min(K.f.x, F.X_SOL)); soz("Gölge karanlığa düştü, son sağlam yerden devam."); }
  } else if (K.gHedef) {
    const t = K.gHedef, b = Math.min(1, dt * 14);
    const uzak = Math.hypot(t.x - K.g.x, t.y - K.g.y) > 200;
    K.g = { ...t, x: uzak ? t.x : K.g.x + (t.x - K.g.x) * b, y: uzak ? t.y : K.g.y + (t.y - K.g.y) * b };
  }
  if (benimF && !K.son && K.kiris && K.f.x >= F.KAPI_X) bitti();
  K.dus = Math.min(1, K.dus + dt * 1.6);
  K.anim += dt;
  if (K.sozSure > 0 && (K.sozSure -= dt) <= 0) K.kok.querySelector(".nb-soz").textContent = "";
}

const adimNo = () => (!K.mandal ? (K.g.on === 0 ? 1 : 0) : K.kiris ? 6 : K.p >= 1 ? 5 : !K.f.asili ? 2 : K.g.on === F.VINC_NO ? (F.kiriste(K.g, K.L) ? 5 : 4) : 3);

function dongu(simdi) {
  if (!K) return;
  const dt = Math.min(0.033, (simdi - K.zaman) / 1000 || 0);
  K.zaman = simdi;
  guncelle(dt);
  dugmeler();
  sesler(dt);
  const h = K.kok.querySelector(".nb-hedef"), metin = `${K.durak + 1}. ${durak().ad}: ${durak().hedef}`;
  if (h.textContent !== metin) h.textContent = metin;
  ciz();
  if (K.ag && simdi - K.gonderim > 45) {
    K.gonderim = simdi;
    const g = K.g, f = K.f, y = (n) => Math.round(n), i = (n) => Math.round(n * 100) / 100;
    K.ag.gonder(K.rol === "fenerci"
      ? { r: "fenerci", tur: K.tur, durak: K.durak, sebep: K.sebep || "", f: { x: y(f.x), z: i(f.z), hx: y(f.hx), hy: y(f.hy), yon: f.yon, asili: f.asili, siper: !!f.siper, sonuk: !!f.sonuk }, p: i(K.p), son: K.son, t: { yag: i(K.t.yag), karanlik: i(K.t.karanlik), dalga: i(K.t.dalga), sonuk: i(K.t.sonuk) } }
      : { r: "golge", tur: K.tur, g: { x: y(g.x), y: y(g.y), vy: y(g.vy), on: g.on, yon: g.yon, yurur: g.yurur, suzuyor: g.suzuyor, suz: i(g.suz ?? F.SUZULME) }, mandal: K.mandal, kiris: K.kiris, don: K.don && { i: K.don.i, x1: y(K.don.x1), x2: y(K.don.x2), y: y(K.don.y) } });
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
const boyu = (ad, w) => (PARCA[ad].h * w) / PARCA[ad].w;
// Ayak noktasından: parçayı kendi ölçüsünde çizer; yon -1 ise aynalar.
function kisi(g, ad, x, y, yon = 1, ol = 1) {
  const p = PARCA[ad], w = p.w / OLCEK, h = p.h / OLCEK;
  g.save();
  g.translate(x, y);
  g.scale(yon * ol, ol);
  g.drawImage(K.atlas, p.x, p.y, p.w, p.h, -p.ax / OLCEK, -h, w, h);
  g.restore();
}
// nobet/tehdit.webp'ten bir parça.
function th(g, ad, x, y, w, h) {
  const p = TEHDIT[ad];
  g.drawImage(K.tehdit, p.x, p.y, p.w, p.h, x, y, w, h ?? (p.h * w) / p.w);
}
const alevNo = () => (K.f.sonuk || K.t.sonuk > 0 ? 3 : K.t.yag < 0.25 ? 2 : K.t.yag < 0.55 ? 1 : 0);
function isikla(g, x, y, r, ic, dis = "rgba(0,0,0,0)") {
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  q.addColorStop(0, ic); q.addColorStop(1, dis);
  g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
function cizgi(g, noktalar, renk, kalin) {
  g.strokeStyle = renk; g.lineWidth = kalin; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath(); noktalar.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
}
// Kaptanın parçaları atlas pikselidir; dünyaya OLCEK ile bölünerek çizilir.
const kp = (g, p, x, y) => g.drawImage(K.kaptan, p.x, p.y, p.w, p.h, x, y, p.w / OLCEK, p.h / OLCEK);
// Bir kol parçasını eklem noktası a'da, ucu b'ye bakacak şekilde çizer.
function uzuv(g, p, a, b) {
  g.save();
  g.translate(a.x, a.y);
  g.rotate(Math.atan2(b.y - a.y, b.x - a.x) - Math.atan2(p.qy - p.py, p.qx - p.px));
  kp(g, p, -p.px / OLCEK, -p.py / OLCEK);
  g.restore();
}
const carkKolu = () => ({ x: F.CARK.x + 32 * Math.cos(K.p * 12), y: 915 + 32 * Math.sin(K.p * 12) });
// Kaptan: kolsuz gövde, omuzdan ve dirsekten dönen kol, elde fener. El fenerin ya da çarkın olduğu yere gider.
function fenerci(g) {
  const f = K.f, k = F.olcek(f.z), fy = F.ayakY(f.z), cevirir = f.asili && K.cevir;
  const yon = cevirir ? Math.sign(F.CARK.x - f.x) || -1 : f.yon || 1;
  g.fillStyle = "rgba(0,0,0,.45)"; g.beginPath(); g.ellipse(f.x, fy, 46 * k, 11 * k, 0, 0, 7); g.fill();
  if (f.siper && !f.asili) { // lambayı paltosunun içine alır
    const ad = durak().dalga && K.t.dalga <= 0 && K.t.dalga > -U.DALGA.suren ? "sipersu" : "siper", a = TEHDIT[ad];
    const h = (ad === "siper" ? 232 : 246) * k, w = (a.w * h) / a.h;
    g.save(); g.translate(f.x, fy + 3); g.scale(yon, 1); th(g, ad, -w * 0.52, -h, w, h); g.restore();
    return;
  }
  const p = KAPTAN[K.yurur ? `yur${((Math.floor(K.yol / 14) % 8) + 8) % 8}` : "dur"];
  const omuz = { x: F.OMUZ.x, y: -(p.h - p.sy) / OLCEK };
  const yerel = (d) => ({ x: ((d.x - f.x) * yon) / k, y: (d.y - fy) / k });
  let el;
  if (!f.asili) { const a = yerel(K.L); el = { x: a.x, y: a.y - F.ALEV }; }
  else if (cevirir) el = yerel(carkKolu());
  else el = { x: omuz.x + 10 + (K.yurur ? Math.sin((K.yol / 112) * 2 * Math.PI) * 18 : 0), y: omuz.y + 103 };
  // İki kemikli kol: dirsek nerede?
  const u = F.KOL.ust, o = F.KOL.on, dx = el.x - omuz.x, dy = el.y - omuz.y;
  const d = Math.max(o - u + 1, Math.min(u + o - 0.5, Math.hypot(dx, dy))), aci = Math.atan2(dy, dx);
  const bukum = Math.acos(Math.max(-1, Math.min(1, (u * u + d * d - o * o) / (2 * u * d))));
  const dirsek = { x: omuz.x + u * Math.cos(aci + bukum), y: omuz.y + u * Math.sin(aci + bukum) };
  const uc = { x: omuz.x + d * Math.cos(aci), y: omuz.y + d * Math.sin(aci) };
  g.save();
  g.translate(f.x, fy); g.scale(yon * k, k);
  kp(g, p, omuz.x - p.sx / OLCEK, -p.h / OLCEK);
  uzuv(g, KAPTAN.ust, omuz, dirsek);
  if (!f.asili) fener(g, uc.x, uc.y + F.ALEV);
  uzuv(g, KAPTAN.on, dirsek, uc);
  g.restore();
}
// (x, y) alevin yeri.
function fener(g, x, y) {
  th(g, `fener${alevNo()}`, x - 15.7, y - 43, 31.4, 69);
}
function golgeKadin(g, o, ad) {
  const p = GOLGE[ad];
  g.save();
  g.translate(o.x, o.y + 2 + (o.yurur || o.vy ? 0 : Math.sin(K.anim * 2) * 1.5));
  g.scale(o.yon, 1);
  g.drawImage(K.golge, p.x, p.y, p.w, p.h, -p.ax / OLCEK, -p.h / OLCEK, p.w / OLCEK, p.h / OLCEK);
  g.restore();
}

// 4. durak: vinç, mandal, kiriş.
function cizVinc(g, L, golgeEkrani) {
  // Gölgeler: gerçek nesnenin lambadan büyütülmüş siyah kopyası.
  const don = K.don, B = F.basamaklar(L, K.p, don), v = F.vincYeri(K.p), vx = v.x - F.VINC.en / 2, kk = F.KORKULUK;
  const golgesi = (ad, x, y, w, h) => { const n = F.nokta({ x, y }, L); parca(g, ad, n.x, n.y, w * L.s, h * L.s, K.siyah); };
  // Her gölge, nesnesine vuran ışık kadar görünür.
  const gorunur = (i) => (don?.i === i || K.g.on === i ? 1 : B[i].isik) * 0.92;
  const isMandal = F.isik(F.MANDAL, L), isKiris = F.isik(F.ORTA.kiris, L);
  const korkulukGolge = don?.i === 0 ? don : B[0], vincGolge = don?.i === F.VINC_NO ? don : B[F.VINC_NO];
  g.globalAlpha = gorunur(0);
  parca(g, "korkuluk", korkulukGolge.x1, korkulukGolge.y - 6, korkulukGolge.x2 - korkulukGolge.x1, undefined, K.siyah);
  g.globalAlpha = gorunur(F.VINC_NO);
  parca(g, "seki", vincGolge.x1, vincGolge.y - 5, vincGolge.x2 - vincGolge.x1, undefined, K.siyah);
  g.globalAlpha = isKiris * 0.92;
  if (!K.kiris) golgesi("kiris", F.KIRIS.x1, F.KIRIS.y, F.KIRIS.x2 - F.KIRIS.x1, F.KIRIS.boy);
  g.globalAlpha = 1;
  if (!K.kiris && isKiris >= F.YETER) { // itilebilen gölge: basamaktan farklı, turuncu kesik çerçeve
    const n = F.golge(F.KIRIS.x1, F.KIRIS.x2, F.KIRIS.y, L);
    g.setLineDash([12, 9]); g.strokeStyle = "rgba(255,190,110,.85)"; g.lineWidth = 4;
    g.strokeRect(n.x1, n.y, n.x2 - n.x1, F.KIRIS.boy * L.s); g.setLineDash([]);
  }
  const m = F.nokta(F.MANDAL, L), mdip = F.nokta({ x: F.MANDAL.x, y: F.MANDAL.y + 40 }, L), muc = F.nokta({ x: F.MANDAL.x + (K.mandal ? 22 : -22), y: F.MANDAL.y }, L);
  g.globalAlpha = isMandal;
  g.shadowColor = "rgba(140,190,255,.95)"; g.shadowBlur = 14;
  cizgi(g, [[mdip.x, mdip.y], [muc.x, muc.y]], "#0a0d1c", 13);
  g.fillStyle = "#0a0d1c"; g.beginPath(); g.arc(muc.x, muc.y, 15, 0, 7); g.fill();
  g.shadowBlur = 0; g.globalAlpha = 1;

  // Hangi gölge kimin: lambadan nesneye, oradan gölgesine kesik çizgi.
  g.setLineDash([8, 12]);
  for (const b of [[kk.x1, kk.y, 0], [kk.x2, kk.y, 0], [vx, v.y, 1], [vx + F.VINC.en, v.y, 1]]) {
    const n = F.nokta({ x: b[0], y: b[1] }, L);
    if (don?.i !== b[2]) cizgi(g, [[L.x, L.y], [n.x, n.y]], "rgba(255,205,130,.38)", 2);
  }
  if (!K.mandal) cizgi(g, [[L.x, L.y], [m.x, m.y]], "rgba(255,205,130,.38)", 2);
  g.setLineDash([]);
  // Basılabilen her şey aynı görünür: parlak, kalın kenar.
  g.shadowColor = "rgba(140,190,255,.95)"; g.shadowBlur = 14;
  B.forEach((b, i) => {
    if (!F.gecerli(b)) return;
    cizgi(g, [[b.x1, b.y], [b.x2, b.y]], don?.i === i ? "#7ff4ff" : K.g.on === i ? "#ffffff" : "#cfe4ff", don?.i === i ? 14 : 10);
  });
  g.shadowBlur = 0;

  // Gerçek dünya. Gölge'nin ekranında soluk: ona basamaz.
  g.fillStyle = "rgba(84,76,66,.9)";
  g.beginPath(); g.moveTo(0, 955); g.lineTo(255, 955); g.lineTo(315, 1042); g.lineTo(0, 1042); g.fill();
  parca(g, "ada", -15, F.ZEMIN_Y - 6, 352);
  parca(g, "ada", 540, F.ZEMIN_Y - 6, 235);
  parca(g, "kapi", 668, F.ZEMIN_Y - 152, 95);
  // Kanca ve çark fenercinin arkasında, duvarda.
  const H = F.KANCA.lamba;
  cizgi(g, [[F.KANCA.x - 20, 985], [F.KANCA.x - 20, H.y - 52], [H.x, H.y - 52], [H.x, H.y - 30]], "#6d5336", 10);
  const cx = F.CARK.x, cy = 915, don2 = K.p * 12;
  cizgi(g, [[cx, 985], [cx, cy]], "#6d5336", 14);
  g.strokeStyle = "#c99a55"; g.lineWidth = 8; g.beginPath(); g.arc(cx, cy, 32, 0, 7); g.stroke();
  for (let i = 0; i < 3; i++) { const a = don2 + (i * Math.PI) / 3, dx = 32 * Math.cos(a), dy = 32 * Math.sin(a); cizgi(g, [[cx - dx, cy - dy], [cx + dx, cy + dy]], "#c99a55", 5); }
  g.globalAlpha = golgeEkrani ? 0.6 : 1;
  parca(g, "korkuluk", kk.x1, kk.y - 4, kk.x2 - kk.x1);
  cizgi(g, [[735, 730], [735, 665], [v.x, 665]], "#7a5a39", 14);
  cizgi(g, [[v.x, 665], [v.x, v.y]], "#b99a6a", 4);
  parca(g, "seki", vx, v.y - 4, F.VINC.en);
  const kw = F.KIRIS.x2 - F.KIRIS.x1;
  if (!K.kiris) {
    cizgi(g, [[F.KIRIS.x1 + 15, F.KIRIS.y - 70], [F.KIRIS.x1 + 15, F.KIRIS.y]], "#6b6f7a", 3);
    cizgi(g, [[F.KIRIS.x2 - 15, F.KIRIS.y - 70], [F.KIRIS.x2 - 15, F.KIRIS.y]], "#6b6f7a", 3);
    parca(g, "kiris", F.KIRIS.x1, F.KIRIS.y, kw, boyu("kiris", kw));
  } else {
    const t = K.dus * K.dus;
    parca(g, "kiris", F.KIRIS.x1 + (270 - F.KIRIS.x1) * t, F.KIRIS.y + (F.ZEMIN_Y - 10 - F.KIRIS.y) * t, kw + (310 - kw) * t, 42);
  }
  g.globalAlpha = 1;
  // Gerçek mandal
  g.fillStyle = "#4b3b2c"; g.fillRect(F.MANDAL.x - 24, F.MANDAL.y + 36, 48, 14);
  const ux = F.MANDAL.x + (K.mandal ? 22 : -22);
  cizgi(g, [[F.MANDAL.x, F.MANDAL.y + 40], [ux, F.MANDAL.y]], "#d9a65a", 8);
  g.fillStyle = K.mandal ? "#7fd67f" : "#e4573d"; g.beginPath(); g.arc(ux, F.MANDAL.y, 9, 0, 7); g.fill();
  return { B };
}
// Merdiven durakları: gerçek nesneler, gölgeleri, sabit sahanlıklar, kapı.
function cizDurak(g, D, L, golgeEkrani) {
  const don = K.don, B = U.basamaklar(D, L, don);
  D.nesne.forEach((o, i) => {
    const b = B[i], isikta = don?.i === i || K.g.on === i ? 1 : b.isik ?? 1;
    g.globalAlpha = isikta * 0.92;
    parca(g, o.parca, b.x1, b.y - 5, b.x2 - b.x1, undefined, K.siyah);
    g.globalAlpha = 1;
    if (isikta > 0) {
      g.setLineDash([8, 12]);
      for (const [x, n] of [[o.x1, b.x1], [o.x2, b.x2]]) if (don?.i !== i) cizgi(g, [[L.x, L.y], [n, b.y]], "rgba(255,205,130,.38)", 2), cizgi(g, [[x, o.y], [x, o.y + 1]], "rgba(255,205,130,.5)", 4);
      g.setLineDash([]);
    }
  });
  g.shadowColor = "rgba(140,190,255,.95)"; g.shadowBlur = 14;
  D.nesne.forEach((o, i) => {
    const b = B[i];
    if (F.gecerli(b)) cizgi(g, [[b.x1, b.y], [b.x2, b.y]], don?.i === i ? "#7ff4ff" : K.g.on === i ? "#ffffff" : "#cfe4ff", don?.i === i ? 14 : 10);
  });
  g.shadowBlur = 0;
  g.fillStyle = "rgba(84,76,66,.9)";
  g.beginPath(); g.moveTo(0, 955); g.lineTo(255, 955); g.lineTo(315, 1042); g.lineTo(0, 1042); g.fill();
  parca(g, "ada", -15, F.ZEMIN_Y - 6, 352);
  D.sabit.forEach((s) => { parca(g, "seki", s.x1, s.y - 5, s.x2 - s.x1); cizgi(g, [[s.x1, s.y], [s.x2, s.y]], "#e8d9b0", 5); });
  const cikis = D.sabit[D.sabit.length - 1];
  const kx = Math.min(cikis.x2 - 104, F.EN - 108);
  th(g, Math.hypot(K.g.x - kx - 52, K.g.y - cikis.y) < 110 ? "kapiacik" : "kapikapali", kx, cikis.y - 118, 104, 122);
  g.globalAlpha = golgeEkrani ? 0.6 : 1;
  for (const o of D.nesne) {
    if (o.parca === "kiris") for (const x of [o.x1 + 8, o.x2 - 8]) cizgi(g, [[x, o.y - 90], [x, o.y]], "#6b6f7a", 3);
    parca(g, o.parca, o.x1, o.y - 4, o.x2 - o.x1);
  }
  g.globalAlpha = 1;
  return { B };
}
// Yağ göstergesi, karanlıktaki el, dalga.
function cizTehdit(g, D) {
  const t = K.t, gh = 170, gw = 88, x = F.EN - gw - 6, y = 96;
  if (t.yag < 0.25) isikla(g, x + gw / 2, y + gh / 2, 110, `rgba(255,70,45,${0.35 + 0.3 * Math.sin(K.anim * 9)})`, "rgba(255,70,45,0)");
  th(g, "yagbos", x, y, gw, gh);
  g.save(); g.beginPath(); g.rect(x, y + gh * (0.8 - 0.6 * t.yag), gw, gh); g.clip(); th(g, "yagdolu", x, y, gw, gh); g.restore();
  if (D.karanlik) {
    const p = Math.min(1, t.karanlik / U.KARANLIK.sure), o = K.g;
    if (t.karanlik < (K.karOnce ?? 0) - 0.001) K.cekiliyor = true; else if (t.karanlik > (K.karOnce ?? 0) + 0.001) K.cekiliyor = false;
    K.karOnce = t.karanlik;
    if (p > 0.01) {
      // Kenarlardan karanlık sarar, sağdan kol uzanır.
      g.globalAlpha = Math.min(0.68, p * 1.6); // en koyusunda bile oyun seçilsin
      th(g, `kenar${p < 0.4 ? 0 : p < 0.75 ? 1 : 2}`, 0, 0, F.EN, F.BOY);
      g.globalAlpha = K.cekiliyor ? Math.min(1, p * 2) : 1;
      const ad = K.cekiliyor ? "el7" : `el${p < 0.12 ? 1 : p < 0.35 ? 2 : p < 0.65 ? 3 : p < 0.9 ? 4 : 5}`, a = TEHDIT[ad];
      const uc = F.EN + (o.x + 20 - F.EN) * p, w = Math.max(240, F.EN + 30 - uc), h = Math.max(110, Math.min(250, (a.h * w) / a.w));
      th(g, ad, uc, o.y - 100 - h * 0.4 + Math.sin(K.anim * 11) * 5, w, h);
      g.globalAlpha = 1;
    }
  }
  if (D.dalga) {
    const ciz1 = (no, bx, w, alfa) => { const a = TEHDIT[`dalga${no}`], h = (a.h * w) / a.w; g.globalAlpha = alfa; th(g, `dalga${no}`, bx, F.ZEMIN_Y + 40 - h, w, h); g.globalAlpha = 1; };
    if (t.dalga > 0 && t.dalga <= U.DALGA.uyari) {
      const p = 1 - t.dalga / U.DALGA.uyari;
      ciz1(Math.min(2, Math.floor(p * 3)), -330 + p * 210, 420 + p * 180, 0.55 + 0.4 * p);
      g.fillStyle = "#9fdcff"; g.font = "bold 44px system-ui"; g.textAlign = "center"; g.fillText(`DALGA GELİYOR ${Math.ceil(t.dalga)}`, F.EN / 2, 300); g.textAlign = "left";
    } else if (t.dalga <= 0 && t.dalga > -U.DALGA.suren) {
      const p = -t.dalga / U.DALGA.suren;
      ciz1(3 + Math.min(2, Math.floor(p * 3)), -90 + p * 120, 720, 0.95 - 0.4 * p);
      if (p < 0.25) { g.fillStyle = `rgba(200,230,255,${0.5 * (1 - p * 4)})`; g.fillRect(0, 0, F.EN, F.BOY); }
    }
  }
}
// Sesler dosyasız, o anda üretilir: dalganın uğultusu ve karanlıkta kalp atışı.
let sesK = null;
function ses() {
  try { sesK ||= new (window.AudioContext || window.webkitAudioContext)(); sesK.resume(); } catch {}
  return sesK;
}
function ugultu(sure) {
  if (!sesK) return;
  const n = Math.floor(sesK.sampleRate * sure), tampon = sesK.createBuffer(1, n, sesK.sampleRate), v = tampon.getChannelData(0);
  for (let i = 0, y = 0; i < n; i++) { y = (y + 0.03 * (Math.random() * 2 - 1)) / 1.02; v[i] = y * 3.5 * Math.pow(i / n, 2) * Math.min(1, (n - i) / (n * 0.15)); }
  const k = sesK.createBufferSource(); k.buffer = tampon; k.connect(sesK.destination); k.start();
}
function tik(hz) {
  if (!sesK) return;
  const o = sesK.createOscillator(), a = sesK.createGain(), t = sesK.currentTime;
  o.frequency.value = hz; a.gain.setValueAtTime(0.5, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
  o.connect(a).connect(sesK.destination); o.start(t); o.stop(t + 0.2);
}
function sesler(dt) {
  const D = durak(), t = K.t;
  if (D.dalga) {
    const yakin = t.dalga > 0 && t.dalga <= U.DALGA.uyari;
    if (yakin && !K.ugulduyor) ugultu(t.dalga + 0.8);
    K.ugulduyor = yakin;
  }
  if (D.karanlik && t.karanlik > 0.3) {
    K.nabizSure = (K.nabizSure || 0) - dt;
    if (K.nabizSure <= 0) { K.nabizSure = 0.9 - 0.11 * t.karanlik; tik(62); }
  }
}

function ciz() {
  const c = K.kok.querySelector("canvas"), g = c.getContext("2d"), L = K.L, golgeEkrani = K.rol === "golge";
  // Durağın arka planı; dalga çarparken ve arada bir şimşek çakar.
  const sahneNo = durak().vinc ? -1 : K.durak, an = K.anim % 13;
  const simsek = (an > 11 && an < 11.12) || (an > 11.24 && an < 11.34) || (durak().dalga && K.t.dalga <= 0 && K.t.dalga > -0.5);
  g.drawImage(sahneNo < 0 ? K.arka : K.sahne[sahneNo * 2 + (simsek ? 1 : 0)], 0, 0, F.EN, F.BOY);
  // Karanlık ve lamba ışığı
  const c1 = L.carpan ?? 1;
  const r = c1 ? F.ISIK.son * c1 + (L.asili ? F.ISIK.askida : 0) + 60 : 70; // aydınlık halka: gölgelerin belirdiği yer
  let q = g.createRadialGradient(L.x, L.y, 30, L.x, L.y, r);
  q.addColorStop(0, "rgba(6,8,20,0)"); q.addColorStop(0.65, "rgba(6,8,20,.3)"); q.addColorStop(1, "rgba(6,8,20,.76)");
  g.fillStyle = q; g.fillRect(0, 0, F.EN, F.BOY);
  g.globalCompositeOperation = "lighter";
  isikla(g, L.x, L.y, r * 0.8, "rgba(185,130,55,.55)", "rgba(150,100,35,0)");
  g.globalCompositeOperation = "source-over";
  if (!c1) { g.fillStyle = "rgba(3,5,14,.5)"; g.fillRect(0, 0, F.EN, F.BOY); } // alev söndü

  const D = durak(), sahne = D.vinc ? cizVinc(g, L, golgeEkrani) : cizDurak(g, D, L, golgeEkrani);
  const B = sahne.B;
  fenerci(g);
  if (K.f.asili) fener(g, L.x, L.y);
  // Gölge kadın (önde çizilir)
  const o = K.g, kare = Math.floor(K.golgeYol / 20) % 8;
  const havada = o.on < 0 && o.vy !== 0;
  if (K.havadaydi && !havada) K.indi = K.anim;
  K.havadaydi = havada;
  g.shadowColor = "rgba(150,190,255,.85)"; g.shadowBlur = 16;
  // Zıplama: parmak ucunda itiş, yükseliş, tepe, iniş, yere konuş.
  const zip = havada ? (o.vy < -600 ? 1 : o.vy < -180 ? 2 : o.vy < 220 ? 3 : 4) : K.anim - K.indi < 0.14 ? 5 : 0;
  if (havada && o.suzuyor) { // süzülürken yatay uçar
    g.save(); g.translate(o.x, o.y - 100); g.scale(o.yon, 1); th(g, "ucus", -95, -80 + Math.sin(K.anim * 7) * 3, 190); g.restore();
  } else if (D.karanlik && K.t.karanlik > 1 && !zip && !o.yurur) { // karanlık onu dağıtıyor
    g.save(); g.translate(o.x, o.y + 2); g.scale(o.yon, 1); th(g, "eriyor", -95, -204, 164); g.restore();
  } else golgeKadin(g, o, zip ? `zip${zip}` : o.yurur ? `yur${kare}` : "yur7");
  // Süzülme hakkı: havadayken başının üstünde eriyen ince çizgi.
  if (havada) {
    const kalan = Math.max(0, o.suz ?? F.SUZULME) / F.SUZULME, ust = o.y - 222;
    cizgi(g, [[o.x - 30, ust], [o.x + 30, ust]], "rgba(20,26,46,.7)", 7);
    if (kalan > 0.02) cizgi(g, [[o.x - 30, ust], [o.x - 30 + 60 * kalan, ust]], "#8fd8ff", 5);
  }
  g.shadowBlur = 0;
  g.globalCompositeOperation = "lighter";
  const icte = K.f.siper && !K.f.asili, lx = icte ? K.f.x + (K.f.yon || 1) * 22 : L.x, ly = icte ? F.ayakY(K.f.z) - 122 * F.olcek(K.f.z) : L.y;
  const guc = [0.75, 0.6, 0.35, 0][alevNo()];
  isikla(g, lx, ly, 52, `rgba(255,215,130,${guc})`, "rgba(255,180,80,0)");
  g.globalCompositeOperation = "source-over";

  // Zıplarsan nereye inersin
  if (golgeEkrani && o.vy === 0) {
    const yon = Math.sign(cubuk("sol").x) || o.yon;
    let s = { ...o };
    g.fillStyle = "rgba(205,230,255,.9)";
    for (let i = 0; i < 90; i++) {
      s = F.adim(s, { yon, zipla: i === 0 }, 1 / 60, B, B, K.kiris);
      if (s.y > F.BOY) break;
      if (i > 3 && s.vy === 0) { g.strokeStyle = "#cde6ff"; g.lineWidth = 4; g.beginPath(); g.ellipse(s.x, s.y, 24, 9, 0, 0, 7); g.stroke(); break; }
      if (i % 5 === 2) { g.beginPath(); g.arc(s.x, s.y - 12, 5, 0, 7); g.fill(); }
    }
  }
  if (!D.vinc) cizTehdit(g, D);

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
.nb button[hidden]{display:none}
.nb-ust{display:flex;gap:8px;align-items:center;padding:6px 8px}
.nb-ust button{min-height:34px;padding:3px 11px;font-size:14px}
.nb-bag{flex:1;font-size:13px;color:#aab0c8;text-align:center}
.nb-sahne{flex:1;min-height:0;position:relative;display:flex;justify-content:center;align-items:flex-start}
.nb-sahne canvas{width:100%;height:100%;object-fit:contain;object-position:top}
.nb-hedef,.nb-soz{position:absolute;left:10px;right:10px;text-align:center;pointer-events:none;text-shadow:0 1px 3px #000,0 0 8px #000}
.nb-hedef{top:8px;font-size:15px;font-weight:600;color:#fff}
.nb-soz{top:52px;font-size:14px;color:#ffd98e}
.nb-alt{position:absolute;left:0;right:0;bottom:6px;display:flex;justify-content:space-between;align-items:flex-end;gap:4px;padding:0 8px;pointer-events:none}
.nb-alt>*{pointer-events:auto}
.nb-cubuk{flex:none;width:120px;height:120px;border-radius:50%;background:rgba(20,26,46,.22);border:2px solid rgba(215,228,255,.32);position:relative;touch-action:none}
.nb-cubuk i{position:absolute;left:32px;top:32px;width:52px;height:52px;border-radius:50%;background:rgba(215,228,255,.38)}
.nb-cubuk span{position:absolute;left:0;right:0;bottom:6px;text-align:center;font-size:11px;color:rgba(235,240,255,.6);pointer-events:none}
.nb-orta{display:flex;flex-direction:column;gap:8px;align-items:center;padding-bottom:8px}
.nb .nb-orta button,.nb .nb-zipla,.nb .nb-sekme button{background:rgba(22,28,50,.5);border-color:rgba(215,228,255,.35);font-weight:600}
.nb .nb-orta button{min-width:96px;font-size:14px;min-height:46px;border-radius:23px}
.nb .nb-duraklar{display:flex;gap:8px;align-items:center;justify-content:center;margin:6px 0}
.nb .nb-duraklar button{min-width:44px}
.nb .nb-duraklar button.sec{background:#c8913a;color:#14100a}
.nb .nb-orta small{display:block;font-size:11px;font-weight:400;opacity:.8}
.nb .nb-zipla small{display:block;font-size:11px;font-weight:400;opacity:.8}
.nb .nb-zipla{flex:none;width:112px;height:112px;border-radius:50%;background:rgba(200,145,58,.42);font-size:18px}
.nb-sekme{position:absolute;left:0;right:0;bottom:134px;display:flex;justify-content:center;gap:8px}
.nb .nb-sekme button{min-height:30px;font-size:13px}
.nb .nb-sekme button.sec{background:rgba(200,145,58,.75)}
.nb-kart{position:absolute;inset:0;background:rgba(5,7,15,.9);display:none;align-items:center;justify-content:center;padding:22px;overflow:auto}
.nb-kart>div{max-width:360px;display:flex;flex-direction:column;gap:10px;text-align:center}
.nb-kart h2{font:700 30px/1.2 Georgia,serif;color:#f2c879;margin:0}
.nb-kart p{margin:0}
.nb-kart small{display:block;font-size:12px;color:#9aa1c0}
.nb-kart .nb-ince{background:transparent;border-color:#2a3048;color:#aab0c8}
.nb-el{font:italic 20px/1.4 Georgia,serif;color:#f2c879}
`;
