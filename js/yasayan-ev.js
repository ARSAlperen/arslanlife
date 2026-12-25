// Ana ekranın üst bölümü: yaşayan ev ve günün çizgi romanı. Luna ile Ra evde gezer, yaramazlık yapar, konuşur ve iş önerir.
// 07:00-10:00 ve 18:00-21:00 arası çizgi roman, kalan saatlerde ev görünür. Kaydırınca elle geçilir, 📌 birini sabitler (bu telefonda).
import { state, escapeHtml, todayISO } from "./state.js?v=8.93.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.93.0";
import { showToast } from "./ui.js?v=8.93.0";
import { kutlamaAl, kusDokun } from "./ev-hayat.js?v=8.93.0";
import { lunaTuvaletBitti } from "./ev-esya.js?v=8.93.0";
import { pansiyonVeri, pansiyonCiz, pansiyonEvde, yoldakiGezi } from "./pansiyon.js?v=8.93.0";
import { sonKare, romanAlt } from "./roman.js?v=8.93.0";
import { odakGoster } from "./ev-oyun.js?v=8.93.0";
import { sepetCiz, simdiSoner, geceDe } from "./ev-nese.js?v=8.93.0";
import { alkisAl, romanOzel } from "./kedi-oyun.js?v=8.93.0";
import { sirCiz, bodrumBak, kareSakla } from "./ev-sir.js?v=8.93.0";
import { KEDI, OLAY_SOZ, KEDI_ATISMA, yardimSozleri, kediIstem, kediCevap } from "./kedi-soz.js?v=8.93.0";
import { kediGiydir, OLAY, HAYAT, kutlamaCiz, kediGorselleri, olayCiz, evCiz, romanCiz, kisi, kisiYeri, yatakta, disarida } from "./ev-cizim.js?v=8.93.0";

const AYAR = "arslanlife_ust", TAZE = "arslanlife_kedi_soz", el = (id) => document.getElementById(id);
const oku = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const simdiDk = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const rast = (l) => l[Math.floor(Math.random() * l.length)];

// ---- hangi görünüm ----
const SINIR = [420, 600, 1080, 1260];
// Gezide çizgi roman araya girmez, pansiyon görünür.
const otomatik = (m = simdiDk()) => (!yoldakiGezi() && (m >= 420 && m < 600) || (m >= 1080 && m < 1260) ? "roman" : "ev");
const dilim = (m = simdiDk()) => `${todayISO()}|${SINIR.filter(x => x <= m).length}`;
export function ustMod() { const a = oku(AYAR); return a.sabit || (a.elle && a.dilim === dilim() ? a.elle : otomatik()); }
export function yuMod(mod) {
  const a = oku(AYAR);
  if (mod === ustMod()) return;
  yaz(AYAR, a.sabit ? { sabit: mod } : { elle: mod, dilim: dilim() });
  ustYenile();
}
export function yuSabitle() {
  const a = oku(AYAR), mod = ustMod();
  yaz(AYAR, a.sabit ? {} : { sabit: mod });
  showToast(a.sabit ? "Görünüm yine saate göre değişecek." : `📌 ${mod === "ev" ? "Ev" : "Çizgi roman"} hep burada kalacak.`);
  ustYenile();
}

// ---- kediler ne yapıyor ----
const YAN = new Set(["klavye", "bardak", "koltuk", "hakem"]);
let veri = null, imza = "", an = { luna: null, ra: null, iki: null }, olaySn = 0, olayBekle = 50, sira = 0;
function uygunlar(kim) {
  const s = new Date().getHours(), gece = s >= 23 || s < 7, diger = an[kim === "luna" ? "ra" : "luna"], dolu = (o) => veri.kisiler.some(k => k.oda === o);
  let l = OLAY.filter(x => x.kim === kim && x.id !== an[kim]?.id && (x.oda !== diger?.oda) && !(x.oda === "cati" && zorunlu(kim === "luna" ? "ra" : "luna")) && olur(x));
  if (kim === "ra" && veri.olgu.supurge && !dolu("salon") && diger?.oda !== "salon") l = l.filter(x => x.id === "supurge");
  else if (gece) { const u = l.filter(x => ["yatak", "yayil", "minder", "otur", "berjer", "dolap"].includes(x.id)); if (u.length) l = u; }
  else if (veri.kar && Math.random() < 0.3) { const u = l.filter(x => x.id === "kar"); if (u.length) l = u; }
  return l;
}
const olur = (x) => { const n = veri.kisiler.filter(k => k.oda === x.oda).length; return !(x.ne && !x.ne(veri)) && !(x.bos && n) && (!n || (YAN.has(x.id) && n === 1)); };
// Sebebi olan sahne (küs, zarf, çalınan iş) rastgele sahnenin önüne geçer.
const zorunlu = (kim) => { const h = veri.hayat || {}; return kim === "luna" ? (h.kus ? HAYAT.kus : h.tuvalet ? HAYAT.tuvalet : h.posta ? HAYAT.posta : null) : h.calinti ? HAYAT.calinti : null; };
// Fırtınada battaniye altı, ikiniz de uyuyunca çatıda uyku: iki kedi birlikte. Küslük dokunmayla çözüldüğü için önce gelir.
const birlikte = () => (veri.hayat?.kus || veri.kacak ? null : veri.firtina ? HAYAT.battaniye : veri.uykuda ? HAYAT.uyku : null);
function olaySec(kim) { if (kim === "ra" && veri.kacak) { an.ra = null; return; } const z = zorunlu(kim); if (z) { an[kim] = z; return; } const l = uygunlar(kim); if (l.length) an[kim] = rast(l); }
function kedilerCiz() { return an.iki ? olayCiz(an.iki) : [an.luna, an.ra].filter(Boolean).map(olayCiz).join(""); }
function sahneDegis() {
  if (birlikte()) { olaySn = 0; return; }
  if (an.luna?.id === "tuvalet" && !an.iki) { lunaTuvaletBitti(veri.hayat.tuvalet); veri.hayat.tuvalet = 0; }
  const kalan = soz?.sahne ? soz.kim : ""; // yerinden söz eden kedi, sözü ekrandayken yerinden kalkmaz
  if (an.iki) { an.iki = null; olaySec("luna"); olaySec("ra"); }
  else if (!kalan && !veri.kacak && !zorunlu("luna") && !zorunlu("ra") && Math.random() < 0.13 && !veri.kisiler.some(k => ["mutfak", "salon", "spor"].includes(k.oda))) an.iki = OLAY.find(x => x.id === "kovala");
  else olaySec(kalan ? (kalan === "ra" ? "luna" : "ra") : sira++ % 2 ? "ra" : "luna");
  olaySn = 0;
  olayBekle = an.iki ? 7 : 50 + Math.random() * 20;
  // Işık kedinin gittiği odada da yanar; gündüz yalnız kedi katmanı yenilenir.
  if (veri.gece) evYaz(); else { const g = el("yuKediler"); if (g) g.innerHTML = kedilerCiz(); }
}

// ---- konuşma ----
let soz = null, kuyruk = [], sozSn = 0, tur = 0, son = [], ilk = "";
// Kendiliğinden söz beş dakikada birdir (ekrandan ayrı geçen süre de sayılır); arada son söz balonda kalır. Atışmanın devamı okuma hızında akar.
const SESSIZ = 5 * 60000;
let sozAn = 0;
const vakti = () => (kuyruk.length ? sozSn >= surec(soz.soz) + 1 : Date.now() - sozAn >= SESSIZ && olaySn >= 4 && olaySn < 20);
const surec = (s) => Math.min(11, 4.5 + s.length * 0.055);
function taze() { const t = oku(TAZE); return t.gun === todayISO() ? t : { l: [], at: [] }; }
const yeni = (l, f) => l.filter(x => !son.includes(f(x)));
function sonrakiSoz(kim = "") {
  if (kuyruk.length && !kim) return kuyruk.shift();
  kuyruk = [];
  const t = taze(), yardim = yeni(yardimSozleri(veri.olgu), x => x.soz), olay = (k) => { const o = an.iki || an[k]; return o ? yeni((OLAY_SOZ[o.id] || []).map(s => ({ kim: k, soz: s, sahne: 1 })), x => x.soz) : []; };
  if (kim) return rast([...olay(kim), ...yeni(t.l || [], x => x.soz).filter(x => x.kim === kim), ...yardim.filter(x => x.kim === kim)]) || rast(OLAY_SOZ[kim === "luna" ? "minder" : "otur"].map(s => ({ kim, soz: s })));
  const adim = tur++ % 5;
  if (adim % 2 === 0 && yardim.length) return yardim[0];
  if (adim === 3) {
    const a = rast(yeni([...KEDI_ATISMA, ...(t.at || [])], x => x[0][1]));
    if (a) { kuyruk = a.slice(1).map(([k, s]) => ({ kim: k, soz: s })); return { kim: a[0][0], soz: a[0][1] }; }
  }
  const k = tur % 2 ? "ra" : "luna";
  return rast([...olay(k), ...yeni(t.l || [], x => x.soz)]) || yardim[0] || rast(olay(k === "ra" ? "luna" : "ra")) || { kim: k, soz: rast(OLAY_SOZ[k === "ra" ? "otur" : "minder"]) };
}
function konus(s) {
  soz = s;
  sozSn = 0;
  sozAn = Date.now();
  son = [...son, s.soz].slice(-45);
  const b = el("yuBalon");
  if (!b) return;
  b.className = `yu-balon ${s.kim}`;
  b.innerHTML = balonIc(s);
  if (s.kim !== "jarvis") hareket(s.kim, "yu-konus");
}
const balonIc = (s) => `<i class="yu-yuz ${s.kim}">${s.kim === "jarvis" ? s.ikon || "🤖" : ""}</i><div><small>${s.kim === "jarvis" ? escapeHtml(s.ad || "JARVIS") : `${KEDI[s.kim].ad}${s.kim === "ra" && veri?.kacak ? ", bir yerlerden" : ""}`}</small><p>${escapeHtml(s.soz)}</p>${s.d ? `<button onclick="event.stopPropagation();${s.i}">${escapeHtml(s.d)}</button>` : ""}</div>`;
function hareket(kim, sinif) {
  document.querySelectorAll(`#yuKediler [data-kedi="${kim}"]`).forEach(g => { g.classList.remove(sinif); g.getBoundingClientRect(); g.classList.add(sinif); setTimeout(() => g.classList.remove(sinif), 1300); });
}
// Kedinin ağzından dışarıdan söz (js/ucak.js). Balon yoksa (çizgi roman, oyun) bir şey olmaz.
export function yuSoyle(s) { if (veri && el("yuBalon")) { kuyruk = []; konus(s); } }
export function yuKonus(kim = "") { if (veri) konus(sonrakiSoz(kim)); }

// Günde bir kez taze sözler istenir; cevap gelmezse hazır sözler yeter.
let tazeleniyor = false, ekranSn = 0;
async function tazeSozAl() {
  const t = oku(TAZE);
  if (tazeleniyor || !state.config.geminiKey || t.gun === todayISO() || (t.dene === todayISO() && t.kac >= 2)) return;
  tazeleniyor = true;
  yaz(TAZE, { dene: todayISO(), kac: t.dene === todayISO() ? (t.kac || 0) + 1 : 1 });
  try {
    const r = kediCevap(extractJsonObject(await callGemini(kediIstem({ gunAd: new Date().toLocaleDateString("tr-TR", { weekday: "long", month: "long" }), havaSoz: veri.havaSoz }), true, { fast: true, maxOutputTokens: 2200, temperature: 1.1 })));
    if (r) yaz(TAZE, { gun: todayISO(), ...r });
  } catch (e) { console.warn("Kedi sözleri:", e); }
  tazeleniyor = false;
}

// ---- çizgi roman hikâyesi ----
let bastan = 0;
function hikaye() {
  const o = veri.olgu, s = new Date(), saat = s.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }), sabah = s.getHours() < 12, t = s.getDate() * 7 + s.getHours() + bastan * 3, sec = (l, k = 0) => l[(t + k) % l.length], n = veri.sirada, ben = veri.ben;
  const hava = veri.havaSoz ? `Dışarısı ${o.hava.derece} derece, ${veri.havaSoz}.` : "";
  const bir = { kim: ben, anlatim: 1, soz: sec(sabah
    ? [`${o.gunAd}, ${saat}. Kahramanımız uyandı. ${hava}`, `${saat}. Kahve kokusu, iki kedi, bir plan.`, `Şehir uyanıyor. ${hava || "Kahraman gözlüğünü taktı."}`, `Dün bitti. ${o.gunAd} başlıyor.`]
    : [`${o.gunAd}, ${saat}. Mesai bitti sanıyordu…`, `${saat}. Kahraman eve döndü. ${hava}`, `Akşam çöktü. ${hava || "Anahtar kapıda döndü."}`, `Uzun bir günün ardından, ${saat}…`]) };
  const tepki = [
    ...(o.hava?.kar ? [["ra", "Kar var. Bugün evden çalışıyorum. Yarın da."], ["luna", "Kar yağıyor! Pencere benim, itiraz istemem."]] : []),
    ...(o.yagmur ? [["luna", "Yağmur gelecek. Şemsiyeyi unutan ıslanır."]] : []),
    ...(o.mamaAz ? [["luna", "Mama azalıyor. Hikâye burada gerilime dönüyor."]] : []),
    ...(o.geciken ? [["ra", `${o.geciken} gecikmiş iş mi? Kötü adam belli oldu.`]] : []),
    ...(o.urun && !sabah ? [["luna", `Listede ${o.urun} ürün vardı. Poşetler nerede?`]] : []),
    ...(sabah ? [["ra", "Beş dakika daha. Bu bir öneri değil."], ["luna", "Mama. Sonra konuşuruz."], ["ra", "Gitme. Ya da git ama mama bırak."], ["luna", "Saçın dağılmış. Benimki kusursuz."]]
      : [["ra", "Nerede kaldın? Mama nerede?"], ["luna", "Evi koruduk. Bir bardak şehit düştü."], ["ra", "Bana dokunma. Tamam, biraz dokun."], ["luna", "Koltuğu ısıttım. Hesabı sonra keserim."]])
  ], [tk, ts] = sec(tepki, 1), iki = { kim: tk, soz: ts };
  const ust = n ? `${n.saat} ${n.ad}` : "";
  const uc = !n ? { kim: "iki", soz: sec(["Bugün plan yok. En sevdiğimiz plan bu.", "Önümüz açık. Koltuk da öyle.", "Devamı yarın. Şimdi kucak saati."]) }
    : n.tur === "spor" && veri.nazik ? { kim: ben, ust, soz: sec(["Kısa bir hareket, derin bir nefes.", "Yavaş yavaş, kedi gibi esneyelim.", "On beş dakika bana, gerisi koltuğa."]) }
    : n.tur === "spor" ? { kim: ben, efekt: sec(["HOP!", "GÜM!", "ÇAT!"]), ust, soz: sec(["Ra saysın, ben kaldırayım!", "Bu ağırlık bugün kalkacak!", "Bir set daha, sonra mama!"]) }
    : n.tur === "yemek" ? { kim: "cift", ust, soz: sec(["Geciken bulaşığı yıkar!", "Kediler masaya bakmasın!", "Sofrayı kuran tatlıyı seçer!"]) }
    : n.tur === "etkinlik" ? { kim: sec(["cift", "luna"]), ust, soz: sec(["Hazır mıyız? Beş dakikaya çıkıyoruz.", "Anahtar, telefon, atkı. Tamam!", "Bunu kaçırmak yok."]) }
    : { kim: sec(["luna", "ra"], 2), ust, soz: sec(["Git, kazan, gel. Mama pahalı.", "Sen çalış, ben denetlerim.", "Akşama kadar ev bizde. Merak etme. Biraz et."]) };
  const son = sonKare(n, veri.nazik);
  return { kareler: romanOzel([bir, iki, son || uc], { sabah, saat, gunAd: o.gunAd, sirada: n, nazik: veri.nazik, ben, kar: Boolean(o.hava?.kar), yagmur: veri.yagmur, sec, secilenSon: Boolean(son) }), t };
}
export const yuCizYeniden = () => ustYenile();
export function yuBastan() { bastan++; ustYenile(); }

// ---- çizim ----
function evYaz() {
  const k = el("yuSahne");
  if (!k || ustMod() !== "ev") return;
  const gezi = pansiyonVeri();
  if (gezi && !pansiyonEvde()) { k.innerHTML = pansiyonCiz(gezi, veri); return; }
  const sonen = simdiSoner(), lamba = {}, oda = {}, kedide = an.iki ? ["mutfak", "salon", "spor"] : [an.luna?.oda, an.ra?.oda];
  veri.kisiler.forEach(x => { if (x.oda !== "yatak") lamba[x.oda] = 1; });
  [...kedide, veri.parlak].forEach(x => { if (x) lamba[x] = 1; });
  if (veri.kisiler.some(x => x.oda === "yatak")) lamba.yatak = 0;
  ["calisma", "mutfak", "salon", "spor", "okuma"].forEach(o => {
    const l = veri.kisiler.filter(x => x.oda === o);
    if (l.length) oda[o] = { kisi: l.map((x, i) => kisi(x.kim, kisiYeri[o] + (o === "salon" && veri.mac ? 21 : 0) + (i ? (o === "mutfak" ? -32 : o === "salon" ? (veri.mac ? 25 : 42) : 26) : 0), { salon: 66, mutfak: 69, spor: 65 }[o] || 68, o === "spor" && !veri.nazik ? "halter" : "")).join("") };
  });
  oda.yatak = { yatanlar: yatakta(veri.kisiler.filter(x => x.oda === "yatak").map(x => x.kim)) };
  oda.mutfak = { ...(oda.mutfak || {}), buhar: Boolean(oda.mutfak) || veri.parlak === "mutfak" };
  k.innerHTML = evCiz({ ...veri, sonen, sir: sirCiz(), sepet: sepetCiz(), oda, lamba, disari: veri.kisiler.filter(x => x.oda === "disari").map((x, i) => disarida(x.kim, i)).join(""), kediler: kedilerCiz() }) + (gezi ? `<button type="button" class="pn-gec" onclick="pansiyonGec()">🧳 Pansiyona dön</button>` : "");
}
const ustYenile = () => { imza = ""; if (veri) yasayanCiz(veri); };
// v: anaekran.js içindeki ustVeri(); s: o anın cümlesi ve düğmeleri
export function yasayanCiz(v) {
  const kutu = el("kkUst");
  veri = v;
  const mod = ustMod(), sabit = oku(AYAR).sabit, yeniImza = JSON.stringify([mod, sabit, pansiyonVeri(), v.hayat, { ...v.esya, foto: 0 }, v.s, v.tarih, v.kilik?.ad, v.parlak, v.etiket, v.kisiler, v.nazik, v.mamaAz, v.kar, v.yagmur, v.bulut, v.birikim, v.gece, v.sis, v.olgu.kapak, v.olgu.ziyaretci, v.firtina, v.uykuda, v.kacak, v.duman, v.giyim, v.mac, v.nese, mod === "roman" ? [bastan, new Date().getHours(), v.sirada, v.roman] : 0]);
  if (yeniImza === imza && el("yuSahne")) return;
  imza = yeniImza;
  kediGiydir(v.giyim);
  const b = birlikte();
  if (b) an.iki = b;
  else if (an.iki && Object.values(HAYAT).includes(an.iki)) { an.iki = null; olaySec("luna"); olaySec("ra"); }
  if (v.kacak && an.iki) an.iki = null;
  ["luna", "ra"].forEach(k => { const z = k === "ra" && v.kacak ? null : zorunlu(k); if (k === "ra" && v.kacak) an.ra = null; else if (z ? an[k] !== z : !an[k] || Object.values(HAYAT).includes(an[k]) || !olur(an[k])) olaySec(k); });
  if (an.iki && !b && (zorunlu("luna") || zorunlu("ra"))) an.iki = null;
  // Önemli olan önce: açılışta ve o anın cümlesi değişince ilk söz odur.
  if (!soz || ilk !== v.s.soz) { ilk = v.s.soz; soz = v.kilik ? { kim: "jarvis", ikon: v.kilik.ikon, ad: v.kilik.ad, soz: v.kilikSoz } : { kim: v.gece ? "ra" : "luna", soz: v.s.soz }; sozSn = 0; sozAn = Date.now(); son.push(soz.soz); kuyruk = []; }
  const ikinci = v.s.d2 ? [v.s.d2, v.s.i2] : v.s.i === "jarvisGunAc()" ? ["🎲 Ne yapsam?", "askJarvisQuick('Şimdi ne yapsam? Benim yerime karar ver', 'ev')"] : ["☀️ Günüm", "jarvisGunAc()"];
  kutu.innerHTML = `<div class="yu-ust"><span class="kk-tarih">${escapeHtml(v.tarih)}${v.kilik ? ` <button class="kl-rozet" onclick="kilikGor()">${v.kilik.ikon} ${escapeHtml(v.kilik.ad)}</button>` : ""}</span><span class="yu-sec">${mod === "roman" ? `<button title="Baştan çiz" onclick="yuBastan()">🎲</button>` : `<button title="Lazer oyunu" onclick="lazerAc()">🔴</button><button title="Kar küresi" onclick="kureAc()">🔮</button><button title="Odak nöbeti" onclick="kkPanel('odaknobeti')">⏳</button><button title="Yakınlaş, uzaklaş" onclick="yakinAc(3)">🌍</button>`}<button class="${mod === "ev" ? "acik" : ""}" title="Ev" onclick="yuMod('ev')">🏠</button><button class="${mod === "roman" ? "acik" : ""}" title="Çizgi roman" onclick="yuMod('roman')">💥</button><button class="${sabit ? "acik" : ""}" title="${sabit ? "Sabitlemeyi kaldır" : "Bunu sabitle"}" onclick="yuSabitle()">📌</button></span></div>
    <div class="yu ${mod}">${mod === "ev" ? `<div id="yuBalon" class="yu-balon ${soz.kim}" onclick="yuKonus()">${balonIc(soz)}</div>` : ""}<div id="yuSahne"></div>${mod === "roman" ? romanAlt(v.sirada, v.nazik) : ""}</div>
    <div class="kk-an"><button onclick="${v.s.i}">${escapeHtml(v.s.d)}</button><button class="ikinci" onclick="${ikinci[1]}">${ikinci[0]}</button></div>`;
  if (mod === "ev") { evYaz(); odakGoster(); }
  else { const h = hikaye(); el("yuSahne").innerHTML = romanCiz(h.kareler, h.t); }
  baslat();
}
export function yuUyku() { const s = new Date().getHours(); if (s >= 21 || s < 4) { geceDe(); window.askJarvisQuick("İyi geceler", "ev"); } else window.openApp("vucut"); }

// ---- kutlama: ekran görünürken bir kez, dokununca ya da dokuz saniyede kapanır ----
function kutla() {
  const k = document.querySelector("#kkUst .yu");
  if (!k || k.querySelector(".yu-kutla, .lz, .od")) return;
  const x = kutlamaAl() || alkisAl();
  if (!x) return;
  k.insertAdjacentHTML("beforeend", kutlamaCiz(x));
  const p = k.lastElementChild;
  setTimeout(() => p.remove(), 9000);
}

// ---- saat: yalnız ana ekran görünürken çalışır ----
let kuruldu = false;
export const evGorunur = () => Boolean(gorunur() && el("yuBalon") && !document.querySelector(".lz, .od, .yu-kutla"));
export const ustVerisi = () => veri;
const gorunur = () => !document.hidden && ["home", undefined].includes(document.body.dataset.ekran) && el("yuSahne") && window.scrollY < 460 && !document.body.classList.contains("kk-panel-acik");
function baslat() {
  if (kuruldu) return;
  kuruldu = true;
  // Pozlar önden iner, kedi yeni odaya geçerken boş görünmez.
  setTimeout(() => kediGorselleri().forEach(u => { new Image().src = u; }), 2500);
  setInterval(() => {
    if (!gorunur()) return;
    if (++ekranSn === 25) tazeSozAl();
    if (ekranSn > 1) kutla();
    if (ekranSn === 8) { bodrumBak(); kareSakla(veri); }
    if (ustMod() !== (el("yuBalon") ? "ev" : "roman")) { window.kkCiz?.(); return; }
    if (!el("yuBalon")) return;
    if (document.querySelector(".lz, .od")) return; // oyun ve odak sırasında kediler susar
    sozSn++;
    if (vakti()) konus(sonrakiSoz());
    if (++olaySn >= olayBekle && !kuyruk.length) sahneDegis();
  }, 1000);
  const k = el("kkUst");
  k.addEventListener("click", (e) => {
    const g = e.target.closest?.("[data-kedi]");
    if (!g || !el("yuBalon")) return;
    e.stopPropagation();
    const s = an[g.dataset.kedi];
    if (s?.panel) { window.kkPanel(s.panel); return; }
    if (s?.id === "kus") {
      const kalan = kusDokun();
      window.kkCiz();
      hareket("luna", "yu-zipla");
      konus({ kim: "luna", soz: kalan ? "Yumuşamadım. Biraz yumuşadım. Bir kere daha dokun." : "Tamam, barıştık. Ama bunu hatırlayacağım. Mama ile unutabilirim." });
      return;
    }
    hareket(g.dataset.kedi, "yu-zipla");
    konus(sonrakiSoz(g.dataset.kedi));
  }, true);
  let x0 = null, y0 = 0;
  k.addEventListener("touchstart", (e) => { const t = e.touches[0]; x0 = e.touches.length === 1 && t.clientX > 36 && t.clientX < window.innerWidth - 52 && e.target.closest(".yu") ? t.clientX : null; y0 = t.clientY; }, { passive: true });
  k.addEventListener("touchend", (e) => {
    const t = e.changedTouches[0];
    if (x0 != null && Math.abs(t.clientX - x0) > 55 && Math.abs(t.clientX - x0) > Math.abs(t.clientY - y0) * 1.8) yuMod(ustMod() === "ev" ? "roman" : "ev");
    x0 = null;
  }, { passive: true });
}
