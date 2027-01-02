// Masa gecesi: yan yana iki telefonla kart kart oynanan akşam. İnternet yoksa da kartlar ilerler, cevaplar sesli söylenir.
// Kayıtlar shared.oyun içindedir (oyunlarla aynı eşitleme; panel adı "oy-" ile başladığı için açıkken 5 sn'de bir tazelenir).
// "masa-yer": { o: gece kimliği, i: kart sırası, d: {sıra: değiştirme}, h: {sıra: sıkıldık} } — iki telefon da yazar, yenisi geçer.
// "masa-c-<kart>-<kişi>": { o, v } — herkes yalnız kendininkini yazar. "masa-kapsul-2027-<kişi>" ve "masa-ozet-<gün>" kalıcıdır.
// Fotoğraflar buluta gitmez, çeken telefonda kalır.
import { D } from "./oyun-kap.js?v=9.90.1";
import { panelEkle } from "./panel.js?v=9.90.1";
import { konuMu } from "./suzgec.js?v=9.90.1";
import { BOLUM, DESTE, YEDEK, HIZLI, GOREV, CEZA, ODUL, LAF, TUR, SINEMA } from "./masa-kart.js?v=9.90.1";
import { SURPRIZ, SIR, KELIME_AGI, KUPON, RA_KARAR, FIYAT, DEDEKTIF } from "./masa-icerik.js?v=9.90.1";
import { oyunlarKur, ulkeBul } from "./masa-oyun.js?v=9.90.1";
import { radarBak, radarYaz } from "./firebase.js?v=9.90.1";

const DUZ = DESTE.flatMap((l, b) => l.map(k => ({ ...k, bolum: b })));
export const YERLER = { restoran: "🍽️ Restoran ya da kafe", ev: "🏠 Evde", araba: "🚗 Arabada" };
// Arabada kimse ekrana yazmaz: yalnız sesli okunup konuşulan kartlar kalır.
const SESLI = ["soz", "karanlik", "sec", "kim", "yerine", "gizli", "kelime", "hikaye"];
const sirala = {};
// r. turun destesi: sabit olmayan kartlar havuzdan sırayla yenilenir, küçük kartların yarısı bir tura, yarısı ötekine düşer.
export function sira(r = 1, yer = "restoran") {
  const ad = `${r}-${yer}`;
  if (sirala[ad]) return sirala[ad];
  const say = {}, yari = {};
  return (sirala[ad] = DUZ.flatMap(k => {
    const l = YEDEK[k.tip], n = (say[k.tip] = (say[k.tip] || 0) + 1) - 1, kucuk = l && !k.sabit && !k.l && ["sec", "kim", "gizli", "yerine"].includes(k.tip);
    if (kucuk && (yari[k.tip] = (yari[k.tip] || 0) + 1) % 2 !== r % 2) return [];
    let x = k;
    if (r > 2 && l && !k.sabit && !k.l) {
      const adet = DUZ.filter(y => y.tip === k.tip && !y.sabit && !y.l).length;
      x = { ...l[((r - 3) * adet + n) % l.length], bolum: k.bolum, kedi: k.kedi };
    }
    if ((yer !== "restoran" && x.yer === "r") || (yer === "araba" && !SESLI.includes(x.tip))) return [];
    return [x.l ? { ...x, s: x.l[(r - 1) % x.l.length] } : x];
  }));
}
const desten = (y) => sira(y?.r || 1, y?.yer || "restoran");
// Luna'nın harfleri ve sürpriz görevler desteye eşit aralıkla serpilir.
const serpme = (y, i, kac, kay) => { const adim = Math.floor((desten(y).length - 6) / kac), n = i - kay; return n >= 0 && n % adim === 0 && n / adim < kac ? n / adim : -1; };

const GECE = 20 * 3600000, FOTO = "arslanlife_masa_foto", AD = { alperen: "Alperen", zeynep: "Zeynep" };
const ciz = () => D.ciz();
const kod = (s) => D.kod(s);
const yerKaydi = () => D.kayit("masa-yer");
const surenGece = () => { const y = yerKaydi(); return y && y.s === 2 && Date.now() - y.o < GECE ? y : null; };
const yerYaz = (v) => { const y = yerKaydi(); D.yaz("masa-yer", { t: D.bugun(), s: 2, o: y.o, r: y.r || 1, yer: y.yer, i: y.i, d: y.d || {}, h: y.h || {}, ...v }); };
const oku = (o, id, k) => { const x = D.kayit(`masa-c-${id}-${k}`); return x?.o === o ? x.v : undefined; };
const benim = (o, id) => oku(o, id, D.ben());
const onun = (o, id) => oku(o, id, D.esId());
const yazBen = (o, id, v) => D.yaz(`masa-c-${id}-${D.ben()}`, { t: D.bugun(), o, v });

// Sıradaki yerde hangi kart duruyor? Değiştirme ve "sıkıldık" iki telefonda aynı sonucu verir.
export function kartAl(y, i = y.i) {
  const deste = desten(y), asil = deste[i];
  if (y.h?.[i]) return { ...HIZLI[(y.h[i] - 1) % HIZLI.length], bolum: asil.bolum };
  const n = y.d?.[i];
  if (!n) return asil;
  if (asil.tip === "gorev") return { ...asil, degisim: n };
  // Destede olmayan yedeklerden, sondan başlayarak.
  const l = (YEDEK[asil.tip] || []).filter(x => !deste.some(k => k.id === x.id)).reverse();
  return l.length ? { ...l[(n - 1) % l.length], bolum: asil.bolum } : asil;
}
const degisir = (k) => k.tip === "gorev" || Boolean(YEDEK[k.tip] && !k.sabit && !k.l);
// Her turda ve iki kişide ayrı görevler.
const gorevNo = (y, id, kisi) => { const s = desten(y).filter(x => x.tip === "gorev").findIndex(x => x.id === id), i = desten(y).findIndex(x => x.id === id); return (((y.r || 1) - 1) * 6 + s * 2 + (kisi === "alperen" ? 0 : 1) + (y.d?.[i] || 0) * 6) % GOREV.length; };

// ---- eylemler ----
let gizliGorev = false, sirSakli = null, turYarim = "", sinemaAcik = false, cizgiler = [], raAcik = false, sayacSon = 0, sayacSaat = null;
const sayacYazi = () => (sayacSon > Date.now() ? `${Math.ceil((sayacSon - Date.now()) / 1000)} sn` : sayacSon ? "Süre doldu!" : "");
function sayacKur() {
  clearInterval(sayacSaat);
  sayacSaat = setInterval(() => { const e = alan("msSayac"); if (e) e.textContent = sayacYazi(); if (sayacSon <= Date.now()) clearInterval(sayacSaat); }, 500);
}
function git(i) {
  const y = surenGece();
  if (!y) return;
  yerYaz({ i: Math.max(0, Math.min(desten(y).length - 1, i)) });
  ciz();
  document.querySelector("#kkPanel .kk-cek")?.scrollTo?.(0, 0);
}
const alan = (id) => document.getElementById(id);
function temizYazi(id) {
  const s = String(alan(id)?.value || "").trim().slice(0, 200);
  if (!s) { alan(id)?.focus(); return null; }
  if (konuMu(s)) { D.toast("Bunu kaydedemedim, başka türlü yaz."); return null; }
  return s;
}
const bosalt = (...ids) => ids.forEach(id => { const e = alan(id); if (e) { e.blur(); e.value = ""; } });

const EYLEM = {
  basla: (yer = "restoran", bastan) => { const r = bastan ? 1 : (yerKaydi()?.r || 0) + 1; cizgiler = []; D.yaz("masa-yer", { t: D.bugun(), s: 2, o: Date.now(), r, yer, i: 0, d: {}, h: {} }); ciz(); },
  git: (i) => git(i),
  atla: () => { const y = surenGece(); if (!y) return; const l = desten(y), i = l.findIndex((k, n) => n > y.i && k.bolum !== l[y.i].bolum); git(i < 0 ? l.length - 1 : i); },
  sayac: (sn) => { sayacSon = Date.now() + sn * 1000; sayacKur(); ciz(); },
  raSor: () => { raAcik = true; ciz(); },
  agiTamam: (id, x) => { const y = surenGece(); yazBen(y.o, id, x); ciz(); },
  kupon: (i) => { const y = surenGece(); D.yaz(`masa-kupon-${y.o}`, { t: D.bugun(), kime: kazanan(y.o), ne: KUPON[i] }); ciz(); },
  kuponBitti: (o) => { const x = D.kayit(`masa-kupon-${o}`); if (x) D.yaz(`masa-kupon-${o}`, { ...x, bitti: true }); ciz(); },
  ileri: () => git((surenGece()?.i ?? 0) + 1),
  geri: () => git((surenGece()?.i ?? 0) - 1),
  bolum: (b) => git(desten(surenGece()).findIndex(k => k.bolum === b)),
  degis: () => { const y = surenGece(); if (!y) return; const h = { ...y.h }, d = { ...y.d }; if (h[y.i]) h[y.i]++; else d[y.i] = (d[y.i] || 0) + 1; sirSakli = null; yerYaz({ d, h }); ciz(); },
  sikildik: () => { const y = surenGece(); if (!y) return; sirSakli = null; yerYaz({ h: { ...y.h, [y.i]: (y.h?.[y.i] || Math.floor(Math.random() * HIZLI.length)) + 1 } }); ciz(); },
  asil: () => { const y = surenGece(); if (!y) return; const h = { ...y.h }; delete h[y.i]; yerYaz({ h }); ciz(); },
  sec: (x) => {
    const y = surenGece(), k = kartAl(y);
    if (benim(y.o, k.id) !== undefined) return;
    if (sirSakli === null) sirSakli = x; else { yazBen(y.o, k.id, `${sirSakli}${x}`); sirSakli = null; }
    ciz();
  },
  kim: (x) => { const y = surenGece(), k = kartAl(y); yazBen(y.o, k.id, x ? "zeynep" : "alperen"); ciz(); },
  yaz: () => { const y = surenGece(), k = kartAl(y), s = temizYazi("msYazi"); if (s === null) return; bosalt("msYazi"); yazBen(y.o, k.id, s); ciz(); },
  yerine: () => {
    const y = surenGece(), k = kartAl(y), ben = temizYazi("msBen");
    if (ben === null) return;
    const tahmin = temizYazi("msTahmin");
    if (tahmin === null) return;
    bosalt("msBen", "msTahmin");
    yazBen(y.o, k.id, { ben, tahmin });
    ciz();
  },
  // Onun beni tahmini tuttu mu? Puan tahmin edene yazılır.
  bildi: (x) => { const y = surenGece(), k = kartAl(y), v = benim(y.o, k.id); if (!v) return; yazBen(y.o, k.id, { ...v, hak: x ? 1 : 0 }); ciz(); },
  tur: (x) => {
    const y = surenGece(), k = kartAl(y);
    if (benim(y.o, k.id) !== undefined) return;
    turYarim = `${turYarim}${x}`;
    if (turYarim.length >= 10) { yazBen(y.o, k.id, turYarim); turYarim = ""; }
    ciz();
  },
  kelime: () => {
    const y = surenGece(), k = kartAl(y), s = temizYazi("msKelime");
    if (s === null) return;
    bosalt("msKelime");
    yazBen(y.o, k.id, [...(benim(y.o, k.id) || []), s.split(/\s+/)[0]]);
    ciz();
  },
  defter: (id) => { defterAcik = defterAcik === id ? "" : id; ciz(); },
  serit: (ad, acik) => { if (acik) acikSerit.add(ad); else acikSerit.delete(ad); },
  cizGeri: (hepsi) => { if (hepsi) cizgiler = []; else cizgiler.pop(); ciz(); },
  cizGonder: () => { const y = surenGece(), k = kartAl(y); if (cizgiler.join("").length < 8) { D.toast("Önce bir şeyler çiz."); return; } yazBen(y.o, k.id, cizgiler.join(" ")); cizgiler = []; ciz(); },
  yalan: () => {
    const y = surenGece(), k = kartAl(y), l = [];
    for (const id of ["msH1", "msH2", "msU"]) { const s = temizYazi(id); if (s === null) return; l.push(s); }
    bosalt("msH1", "msH2", "msU");
    // Uydurmanın yeri karışır.
    const u = Math.floor(Math.random() * 3), m = l.slice(0, 2);
    m.splice(u, 0, l[2]);
    yazBen(y.o, k.id, { l: m, u });
    ciz();
  },
  yakala: (x) => { const y = surenGece(), k = kartAl(y); if (benim(y.o, `${k.id}-t`) === undefined) yazBen(y.o, `${k.id}-t`, x); ciz(); },
  sinema: () => { sinemaAcik = !sinemaAcik; ciz(); },
  sinemaYeni: () => { const y = surenGece(), k = kartAl(y); yazBen(y.o, k.id, (benim(y.o, k.id) || 0) + 1); sinemaAcik = true; ciz(); },
  gorevGoster: () => { gizliGorev = !gizliGorev; ciz(); },
  gorevSonuc: (id, x) => { const y = surenGece(); yazBen(y.o, id, x); D.toast(x === 1 ? "Görev tamam, puan senin." : "Yakalandın. Olur böyle."); ciz(); },
  cumle: () => {
    const y = surenGece(), k = kartAl(y), s = temizYazi("msCumle");
    if (s === null) return;
    bosalt("msCumle");
    yazBen(y.o, k.id, [...(benim(y.o, k.id) || []), s.split(/\s+/).slice(0, 3).join(" ")]);
    ciz();
  },
  oku: () => {
    const y = surenGece(), k = kartAl(y), m = hikaye(y.o, k.id).join(" ");
    if (!m || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(m);
    u.lang = "tr-TR"; u.rate = 0.9; u.pitch = 0.8;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  },
  cark: () => { const y = surenGece(), k = kartAl(y); D.yaz(`masa-c-${k.id}-cark`, { t: D.bugun(), o: y.o, v: Math.floor(Math.random() * CEZA.length) }); ciz(); },
  kapsul: () => {
    const l = [1, 2, 3].map(n => String(alan(`msKap${n}`)?.value || "").trim().slice(0, 200)).filter(Boolean);
    if (!l.length) { alan("msKap1")?.focus(); return; }
    if (l.some(konuMu)) { D.toast("Bunu kaydedemedim, başka türlü yaz."); return; }
    bosalt("msKap1", "msKap2", "msKap3");
    D.yaz(`masa-kapsul-2027-${D.ben()}`, { t: D.bugun(), v: l });
    ciz();
  },
  odul: (n, x) => { const y = surenGece(), v = { ...(benim(y.o, "k3") || {}) }; v[n] = x ? "zeynep" : "alperen"; yazBen(y.o, "k3", v); ciz(); },
  kaydet: () => {
    const y = surenGece();
    const c = desten(y).filter(k => k.tip === "ciz" || k.tip === "zincir").map(k => [oku(y.o, k.id, "alperen"), oku(y.o, k.id, "zeynep")].filter(Boolean).join(" ")).filter(Boolean);
    D.yaz(`masa-ozet-${y.o}`, { t: D.bugun(), v: [...ozetSatirlari(y), masal(y)], f: geceFotolari(y), c });
    D.toast("Anı defterine eklendi.");
    ciz();
  }
};
export function masaYap(eylem, ...x) { (EYLEM[eylem] || OYUN.EYLEM[eylem])?.(...x); }

// ---- fotoğraf: küçültülmüş hâli kendi belgesinde buluta gider (rooms/{oda}/radar/masa_foto_*), öteki telefon oradan alır ----
const fotolar = () => { try { return JSON.parse(localStorage.getItem(FOTO)) || {}; } catch { return {}; } };
const bellek = {}, soran = {};
function fotoKoy(ad, veri) {
  bellek[ad] = veri;
  const x = { ...fotolar(), [ad]: veri };
  // Telefonda yer dolmasın: en yeni yirmi kare tutulur, gerisi buluttan gelir.
  Object.keys(x).slice(0, -20).forEach(k => delete x[k]);
  try { localStorage.setItem(FOTO, JSON.stringify(x)); } catch {}
}
function fotoAl(ad) {
  const v = bellek[ad] || fotolar()[ad];
  if (v) return (bellek[ad] = v);
  if (!(Date.now() - soran[ad] < 4000)) { soran[ad] = Date.now(); radarBak(ad).then(({ veri }) => { if (veri?.d) { fotoKoy(ad, veri.d); ciz(); } }); }
  return "";
}
const fotoResim = (ad, sinif, stil = "") => { const v = fotoAl(ad); return v.startsWith("data:image/jpeg") ? `<img class="${sinif}" style="${stil}" alt="Geceden kare" src="${v}" />` : `<div class="ms-bekle">Fotoğraf yükleniyor…</div>`; };
const fotoDugme = (yazi) => `<label class="kk-d dolu tam ms-dosya">📸 ${yazi}<input type="file" accept="image/*" capture="user" onchange="masaFoto(this)" /></label>`;
const geceFotolari = (y) => desten(y).filter(k => k.tip === "foto" || k.tip === "yakin").flatMap(k => ["alperen", "zeynep"].map(p => oku(y.o, k.id, p))).filter(v => typeof v === "string" && v.startsWith("masa_foto_"));
export async function masaFoto(girdi) {
  const d = girdi?.files?.[0], y = surenGece();
  if (!d || !y) return;
  const k = kartAl(y), url = URL.createObjectURL(d);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    const o = Math.min(1, 720 / Math.max(im.width, im.height)), c = document.createElement("canvas");
    c.width = Math.round(im.width * o); c.height = Math.round(im.height * o);
    c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    const ad = `masa_foto_${y.o}_${k.id}_${D.ben()}`, veri = c.toDataURL("image/jpeg", 0.6);
    fotoKoy(ad, veri);
    yazBen(y.o, k.id, ad);
    radarYaz(ad, { d: veri }).then(ok => { if (!ok) D.toast("Fotoğraf yalnız bu telefonda kaldı, bağlantı gelince yeniden çek."); });
  } catch { D.toast("Fotoğraf alınamadı. Kamera uygulamasıyla da çekebilirsin."); } finally { URL.revokeObjectURL(url); }
  ciz();
}
// Gecenin kareleri tek resimde: basılı tutup kaydedilir.
let kolajAdi = "", kolajResmi = "";
function kolaj(adlar) {
  const l = adlar.map(fotoAl).filter(Boolean), ad = `${adlar.join()}|${l.length}`;
  if (l.length < 2 || typeof Image === "undefined") return "";
  if (kolajAdi !== ad) {
    kolajAdi = ad; kolajResmi = "";
    Promise.all(l.map(src => { const im = new Image(); im.src = src; return im.decode().then(() => im); })).then(ims => {
      const c = document.createElement("canvas"), x = c.getContext("2d");
      c.width = 720; c.height = Math.ceil(ims.length / 2) * 360;
      ims.forEach((im, i) => { const k = Math.min(im.width, im.height); x.drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, (i % 2) * 360, Math.floor(i / 2) * 360, 360, 360); });
      kolajResmi = c.toDataURL("image/jpeg", 0.8);
      ciz();
    }).catch(() => {});
  }
  return kolajResmi;
}

// ---- hesap ----
export function puanlar(o, kartlar = desten(yerKaydi())) {
  const p = { alperen: { tahmin: 0, gorev: 0, yakalandi: 0 }, zeynep: { tahmin: 0, gorev: 0, yakalandi: 0 }, uyum: 0 };
  const tum = [...kartlar, ...Object.values(YEDEK).flat(), ...HIZLI], gorulen = new Set();
  for (const k of tum) {
    if (gorulen.has(k.id)) continue;
    gorulen.add(k.id);
    const a = oku(o, k.id, "alperen"), z = oku(o, k.id, "zeynep");
    if (k.tip === "gorev") for (const [kisi, v] of [["alperen", a], ["zeynep", z]]) { if (v === 1) p[kisi].gorev++; if (v === 0) p[kisi].yakalandi++; }
    if (k.tip === "kim" && a && a === z) p.uyum++;
    const tur = (yerKaydi()?.r || 1) - 1;
    for (const [kisi, v] of [["alperen", a], ["zeynep", z]]) {
      if (k.tip === "fiyat" && typeof v === "string") p[kisi].tahmin += FIYAT[tur % FIYAT.length].filter((q, i) => Number(v[i]) === q[2]).length;
      if (k.tip === "dedektif" && v === DEDEKTIF[tur % DEDEKTIF.length].suclu) p[kisi].tahmin++;
      if (k.tip === "agi" && v === 1) p[kisi].gorev++;
    }
    if (k.tip === "sec" && a && z) { if (a[1] === z[0]) p.alperen.tahmin++; if (z[1] === a[0]) p.zeynep.tahmin++; }
    if (k.tip === "yerine") { if (a?.hak) p.zeynep.tahmin++; if (z?.hak) p.alperen.tahmin++; }
    if (k.tip === "yalan") for (const [kisi, onunki] of [["alperen", z], ["zeynep", a]]) if (onunki && oku(o, `${k.id}-t`, kisi) === onunki.u) p[kisi].tahmin++;
  }
  return p;
}
const hikaye = (o, id) => {
  const a = oku(o, id, "alperen") || [], z = oku(o, id, "zeynep") || [];
  return Array.from({ length: a.length + z.length }, (_, n) => (n % 2 ? z : a)[Math.floor(n / 2)]).filter(Boolean);
};
const kazanan = (o) => { const p = puanlar(o), a = p.alperen.tahmin + p.alperen.gorev, z = p.zeynep.tahmin + p.zeynep.gorev; return a === z ? "" : a > z ? "alperen" : "zeynep"; };
// Gecenin masalı: cevaplardan kurulur, yapay zekâ kullanılmaz.
function masal(y) {
  const al = (id, k) => oku(y.o, id, k), biri = (id) => al(id, "alperen") || al(id, "zeynep");
  const c = [`Bir varmış bir yokmuş, ${y.yer === "araba" ? "yolda giden" : y.yer === "ev" ? "evinden çıkmayan" : "bir masaya oturan"} iki kişi varmış.`];
  if (biri("a2")) c.push(`Sabaha gazeteler şöyle yazmış: “${biri("a2")}”.`);
  const u = [al("u1", "alperen"), al("u1", "zeynep")];
  if (u.every(v => v?.length === 12)) c.push(`Meğer onların ülkesi ${ulkeBul(...u).ad} imiş.`);
  if (biri("a3-ad")) c.push(`Yolda ${biri("a3-ad")} adında bir yaratıkla tanışmışlar.`);
  if (biri("y1")) c.push(`2027'de ${biri("y1")} için sözleşmişler.`);
  if (biri("y3")) c.push(`Üstüne bir de ${biri("y3")} denemeye karar vermişler.`);
  c.push("Ra ve Luna ise bütün bunlar olurken uyumuş.");
  return c.join(" ");
}
const uyumYuzde = (o, id) => { const a = oku(o, id, "alperen"), z = oku(o, id, "zeynep"); return a && z ? [...a].filter((x, i) => x === z[i]).length * 10 : null; };
function ozetSatirlari(y) {
  const p = puanlar(y.o), l = [`Tur: ${y.r || 1}`, `Aynı cevabı verdiğiniz “kim” kartı: ${p.uyum}`, `Doğru tahmin: Alperen ${p.alperen.tahmin}, Zeynep ${p.zeynep.tahmin}`, `Tamamlanan gizli görev: Alperen ${p.alperen.gorev}, Zeynep ${p.zeynep.gorev}`];
  const iki = (ad, id) => { const a = oku(y.o, id, "alperen"), z = oku(y.o, id, "zeynep"); if (a || z) l.push(`${ad}: ${[a && `Alperen “${a}”`, z && `Zeynep “${z}”`].filter(Boolean).join(", ")}`); };
  iki("Gidilecek yer", "y1"); iki("İzlenecek", "y2"); iki("İlk kez denenecek", "y3"); iki("Dilekler", "k1");
  const t = uyumYuzde(y.o, "n1");
  if (t !== null) l.push(`Hızlı tur uyumu: %${t}`);
  const h = hikaye(y.o, "o1");
  if (h.length) l.push(`Masal: ${h.join(" ")}`);
  return l;
}

// ---- çizim ----
const dugme = (eylem, yazi, x = "", ek = "dolu tam") => `<button class="kk-d ${ek}" onclick="masaYap('${eylem}'${x === "" ? "" : `,${x}`})">${yazi}</button>`;
const sade = (s) => String(s || "").toLocaleLowerCase("tr-TR").replace(/ı/g, "i").replace(/[^a-zçğöşü0-9i]/g, "");
const iki = (a, b) => `<div class="ms-yan"><div><small>Sen</small><b>${a}</b></div><div><small>${kod(D.es())}</small><b>${b}</b></div></div>`;
const bekle = () => `<div class="ms-bekle">Seninki kayıtlı. ${kod(D.es())} yazınca ikisi birden açılır. Gelmezse telefonları çevirip sesli söyleyin.</div>`;
const laf = (tuttu, n) => `<div class="ms-laf">${(tuttu ? LAF.uyum : LAF.ayri)[n % 2]}</div>`;
const girdi = (id, ipucu, eylem) => `<input id="${id}" class="ms-in" placeholder="${ipucu}" autocomplete="off" enterkeyhint="done"${eylem ? ` onkeydown="if(event.key==='Enter')masaYap('${eylem}')"` : ""} />`;
const sayacDugme = (sn, yazi) => `${dugme("sayac", `⏱️ ${yazi}`, sn, "tam")}<div id="msSayac" class="ms-sayac">${sayacYazi()}</div>`;
const tuvalim = (zemin = "") => `${D.tuval(zemin + D.cizgiSvg(cizgiler), 'id="msTuval"')}<div class="ms-ikili">${dugme("cizGeri", "Geri al", 0, "")}${dugme("cizGeri", "Temizle", 1, "")}</div>${dugme("cizGonder", "Gönder")}`;
const yazAc = (y, k, soru, ipucu) => {
  const a = benim(y.o, k.id), z = onun(y.o, k.id), s = `<p class="ms-metin">${soru}</p>`;
  if (a === undefined) return `${s}${girdi("msYazi", ipucu, "yaz")}${dugme("yaz", "Kilitle")}`;
  return `${s}${z === undefined ? `<div class="ms-kendi">${kod(a)}</div>${bekle()}` : iki(kod(a), kod(z))}`;
};
const OYUN = oyunlarKur({ benim, onun, yazBen, dugme, girdi, bekle, kod, D, ciz, temizYazi, bosalt, yazAc, tuvalim, sayacDugme, fotoResim, fotoDugme, geceFotolari, gece: () => surenGece(), kart: (y) => kartAl(y) });
const kedi = (s) => { if (!s) return ""; const [ad, m] = s.split("|"); return `<div class="ms-kedi"><img alt="" src="kedi/${ad}-bakan-0.webp" /><span>${kod(m)}</span></div>`; };

const HTML = {
  soz: (k) => `<p class="ms-metin">${kod(k.s)}</p>`,
  karanlik: () => `<p class="ms-metin">Telefonları masaya ters koyun. Soru bu kadar, acele yok.</p>`,
  sec: (k, y) => {
    const a = benim(y.o, k.id), z = onun(y.o, k.id);
    if (a !== undefined) {
      if (z === undefined) return bekle();
      return `${iki(kod(k.s[a[0]]), kod(k.s[z[0]]))}<div class="ms-not">Sen onu ${a[1] === z[0] ? "bildin ✓" : "bilemedin"}, o seni ${z[1] === a[0] ? "bildi ✓" : "bilemedi"}.</div>`;
    }
    return `<p class="ms-metin">${sirSakli === null ? "Sen hangisini seçersin?" : `${kod(D.es())} hangisini seçer?`}</p><div class="oy-iki ${sirSakli === null ? "" : "es"}">${k.s.map((s, i) => `<button onclick="masaYap('sec',${i})">${kod(s)}</button>`).join("")}</div>`;
  },
  kim: (k, y, n) => {
    const a = benim(y.o, k.id), z = onun(y.o, k.id);
    if (a && z) return `${iki(AD[a], AD[z])}${laf(a === z, n)}`;
    return `${a ? bekle() : ""}<div class="oy-iki">${["alperen", "zeynep"].map((p, i) => `<button class="${a === p ? "ms-sec" : ""}" onclick="masaYap('kim',${i})">${AD[p]}</button>`).join("")}</div>`;
  },
  gizli: (k, y) => {
    const a = benim(y.o, k.id), z = onun(y.o, k.id);
    const s = k.s ? `<p class="ms-metin">${kod(k.s)}</p>` : "";
    if (a === undefined) return `${s}${girdi("msYazi", "Yalnız sen görüyorsun", "yaz")}${dugme("yaz", "Kilitle")}`;
    return `${s}${z === undefined ? `<div class="ms-kendi">${kod(a)}</div>${bekle()}` : iki(kod(a), kod(z))}`;
  },
  yerine: (k, y) => {
    const a = benim(y.o, k.id), z = onun(y.o, k.id);
    if (!a) return `${girdi("msBen", "Senin cevabın")}${girdi("msTahmin", `${D.es()} ne der?`, "yerine")}${dugme("yerine", "Kilitle")}`;
    if (!z) return bekle();
    return `<div class="kk-alt">Sen</div>${iki(kod(a.ben), `<i>seni şöyle bildi:</i> ${kod(z.tahmin)}`)}<div class="kk-alt">${kod(D.es())}</div><div class="ms-yan"><div><small>Onun cevabı</small><b>${kod(z.ben)}</b></div><div><small>Senin tahminin</small><b>${kod(a.tahmin)}</b></div></div>
      ${a.hak === undefined ? `<p class="ms-metin">${kod(D.es())} seni bildi mi?</p><div class="ms-ikili">${dugme("bildi", "Bildi ✓", 1, "dolu")}${dugme("bildi", "Bilemedi", 0, "")}</div>` : `<div class="ms-not">${a.hak ? "Puan ona." : "Puan yok."}</div>`}`;
  },
  gorev: (k, y) => {
    const g = GOREV[gorevNo(y, k.id, D.ben())];
    return `<p class="ms-metin">Ekranını ona gösterme. Görevin gece boyunca geçerli, yapınca ya da yakalanınca işaretle.</p>${dugme("gorevGoster", gizliGorev ? "Gizle" : "Görevimi göster", "", "tam")}${gizliGorev ? `<div class="ms-gorev">${kod(g)}</div>` : ""}`;
  },
  hikaye: (k, y) => {
    const l = hikaye(y.o, k.id), a = (benim(y.o, k.id) || []).length, z = (onun(y.o, k.id) || []).length, sira = D.ben() === "alperen" ? a <= z : a < z;
    return `<p class="ms-metin">${kod(k.s)}</p><div class="ms-masal">${l.length ? kod(l.join(" ")) : "Bir varmış, bir yokmuş…"}</div>${sira ? `${girdi("msCumle", "En fazla üç kelime", "cumle")}${dugme("cumle", "Ekle")}` : `<div class="ms-bekle">Sıra ${kod(D.es())}'de.</div>`}${l.length > 3 ? dugme("oku", "🔊 JARVIS okusun", "", "tam") : ""}`;
  },
  agi: (k, y) => {
    const w = KELIME_AGI[(((y.r || 1) - 1) * 2 + (D.ben() === "alperen" ? 0 : 1)) % KELIME_AGI.length];
    return `<p class="ms-metin">${kod(k.s)}</p>${dugme("gorevGoster", gizliGorev ? "Gizle" : "Kelimemi göster", "", "tam")}${gizliGorev ? `<div class="ms-gorev">${kod(w)}</div>` : ""}`;
  },
  foto: (k, y) => {
    const a = benim(y.o, k.id), z = onun(y.o, k.id);
    return `${k.s ? `<p class="ms-metin">${kod(k.s)}</p>` : ""}${[a, z].filter(Boolean).map(v => fotoResim(v, "ms-foto")).join("")}${fotoDugme(a ? "Yeniden çek" : "Çek")}<small class="muted">Biriniz çekse yeter; fotoğraf öteki telefonda da görünür.</small>`;
  },
  cark: (k, y) => {
    const x = D.kayit(`masa-c-${k.id}-cark`), v = x?.o === y.o ? x.v : undefined;
    return `<p class="ms-metin">${kod(k.s)}</p>${v === undefined ? dugme("cark", "🎡 Çevir") : `<div class="ms-gorev">${kod(CEZA[v])}</div>${dugme("cark", "Bir daha çevir", "", "tam")}`}`;
  },
  kapsul: (k) => {
    const a = D.kayit(`masa-kapsul-2027-${D.ben()}`), z = D.kayit(`masa-kapsul-2027-${D.esId()}`);
    return `<p class="ms-metin">${kod(k.s)}</p>${a ? `<div class="ms-gorev">🔒 Kapsülün mühürlendi.</div><div class="ms-not">${z ? `${kod(D.es())} de mühürledi.` : `${kod(D.es())} henüz mühürlemedi.`}</div>` : `${[1, 2, 3].map(n => girdi(`msKap${n}`, `Tahmin ${n}`)).join("")}${dugme("kapsul", "Mühürle")}`}`;
  },
  odul: (k, y) => {
    const a = benim(y.o, "k3") || {}, z = onun(y.o, "k3") || {};
    return `<p class="ms-metin">İkiniz de oylayın. Aynı adı seçtiğiniz ödül diplomaya dönüşür.</p>${ODUL.map((ad, n) => `<div class="kk-alt">${ad}</div><div class="ms-ikili">${["alperen", "zeynep"].map((p, i) => dugme("odul", AD[p], `${n},${i}`, a[n] === p ? "dolu" : "")).join("")}</div>${a[n] && z[n] ? (a[n] === z[n] ? `<div class="ms-diploma">🏅 ${ad}: <b>${AD[a[n]]}</b></div>` : `<div class="ms-not">Anlaşamadınız, yeniden oylayın ya da çarka bırakın.</div>`) : ""}`).join("")}`;
  },
  tur: (k, y) => {
    const a = benim(y.o, k.id), z = onun(y.o, k.id), l = Array.from({ length: 10 }, (_, i) => TUR[((((y.r || 1) - 1) * 10) + i) % TUR.length]);
    if (a !== undefined) return z === undefined ? bekle() : `<div class="ms-diploma">Uyum: <b>%${uyumYuzde(y.o, k.id)}</b></div>${l.map((c, i) => `<div class="ms-satir">${a[i] === z[i] ? "💞" : "↔️"} Sen: ${kod(c[a[i]])}. ${kod(D.es())}: ${kod(c[z[i]])}</div>`).join("")}`;
    const n = turYarim.length;
    return `<div class="ms-no">${n + 1} / 10</div><div class="oy-iki">${l[n].map((s, i) => `<button onclick="masaYap('tur',${i})">${kod(s)}</button>`).join("")}</div>`;
  },
  kelime: (k, y) => {
    const a = benim(y.o, k.id) || [], z = onun(y.o, k.id) || [], ortak = Math.min(a.length, z.length);
    const tuttu = ortak > 0 && sade(a[ortak - 1]) === sade(z[ortak - 1]);
    return `<p class="ms-metin">${kod(k.s)} aklınıza gelen tek kelime ne? Aynısını bulana kadar.</p>${Array.from({ length: ortak }, (_, i) => `<div class="ms-satir">${i + 1}. Sen: ${kod(a[i])}. ${kod(D.es())}: ${kod(z[i])}</div>`).join("")}${tuttu ? `<div class="ms-diploma">🎉 ${ortak}. denemede buluştunuz.</div>` : a.length > z.length ? `<div class="ms-kendi">${kod(a.at(-1))}</div>${bekle()}` : `${girdi("msKelime", "Tek kelime", "kelime")}${dugme("kelime", "Gönder")}`}`;
  },
  ciz: (k, y) => {
    const a = benim(y.o, k.id), z = onun(y.o, k.id), s = `<p class="ms-metin">${kod(k.s)}</p>`;
    const resim = (v) => D.tuval(D.cizgiSvg(D.guvenliResim(v)));
    if (a === undefined) return `${s}${tuvalim()}`;
    return z === undefined ? `${s}<div class="oy-ufak">${resim(a)}</div>${bekle()}` : `<div class="ms-yan"><div><small>Sen</small>${resim(a)}</div><div><small>${kod(D.es())}</small>${resim(z)}</div></div>`;
  },
  yalan: (k, y) => {
    const a = benim(y.o, k.id), z = onun(y.o, k.id), t = benim(y.o, `${k.id}-t`), et = onun(y.o, `${k.id}-t`);
    if (!a) return `<p class="ms-metin">${kod(k.s)}</p>${girdi("msH1", "Hayalim 1")}${girdi("msH2", "Hayalim 2")}${girdi("msU", "Uydurma")}${dugme("yalan", "Kilitle")}`;
    if (!z) return bekle();
    return `<p class="ms-metin">Onunkilerden hangisi uydurma?</p>${z.l.map((s, i) => `<button class="ms-secenek ${t === undefined ? "" : i === z.u ? "dogru" : i === t ? "yanlis" : ""}" onclick="masaYap('yakala',${i})">${kod(s)}</button>`).join("")}
      ${t === undefined ? "" : `<div class="ms-not">${t === z.u ? "Yakaladın!" : "Kandırdı seni."} ${et === undefined ? `${kod(D.es())} henüz seçmedi.` : et === a.u ? "O da seninkini yakaladı." : "Sen de onu kandırdın."}</div>`}`;
  },
  sinema: (k, y) => {
    const n = benim(y.o, k.id) || 0, w = SINEMA[(((y.r || 1) - 1) * 6 + n * 2 + (D.ben() === "alperen" ? 0 : 1)) % SINEMA.length];
    return `<p class="ms-metin">${kod(k.s)}</p>${dugme("sinema", sinemaAcik ? "Gizle" : "Kelimemi göster", "", "tam")}${sinemaAcik ? `<div class="ms-gorev">${kod(w)}</div>` : ""}${dugme("sinemaYeni", "Yeni kelime", "", "tam")}`;
  },
  ozet: (k, y) => {
    const f = geceFotolari(y), p = puanlar(y.o), kz = kazanan(y.o), kp = D.kayit(`masa-kupon-${y.o}`), resim = kolaj(f);
    const usta = p.alperen.tahmin === p.zeynep.tahmin ? "İkiniz de" : AD[p.alperen.tahmin > p.zeynep.tahmin ? "alperen" : "zeynep"];
    return `<div class="ms-masal">${kod(masal(y))}</div><div class="ms-diploma">🔮 En iyi tahminci: <b>${usta}</b></div>${ozetSatirlari(y).map(s => `<div class="ms-satir">${kod(s)}</div>`).join("")}
      ${kp ? `<div class="ms-diploma">🎟️ ${AD[kp.kime] || "İkinizin"} kuponu: <b>${kod(kp.ne)}</b></div>` : `<div class="kk-alt">${kz ? `${AD[kz]} kazandı. Kuponunu seçsin.` : "Berabere! Ortak kupon seçin."}</div>${KUPON.map((s, i) => `<button class="ms-secenek" onclick="masaYap('kupon',${i})">${kod(s)}</button>`).join("")}`}
      ${resim ? `<img class="ms-foto" alt="Gecenin kolajı" src="${resim}" /><small class="muted">Saklamak için resme basılı tut, “Save to Photos”.</small>` : f.map(a => fotoResim(a, "ms-foto")).join("")}${dugme("kaydet", "Anı defterine ekle")}`;
  }
};

function agiSeridi(y, simdi) {
  const k = desten(y).slice(0, simdi).find(x => x.tip === "agi");
  if (!k || benim(y.o, k.id) !== undefined) return "";
  const w = KELIME_AGI[(((y.r || 1) - 1) * 2 + (D.ben() === "alperen" ? 0 : 1)) % KELIME_AGI.length];
  return `<details ${serit("agi")}><summary>🕸️ Gizli kelimem</summary><p>${kod(w)}</p><div class="ms-ikili">${dugme("agiTamam", "Söylettim ✓", `'${k.id}',1`, "dolu")}${dugme("agiTamam", "Olmadı", `'${k.id}',0`, "")}</div></details>`;
}
function gorevSeridi(y, simdi) {
  const acik = desten(y).slice(0, simdi).filter(k => k.tip === "gorev" && benim(y.o, k.id) === undefined).at(-1);
  if (!acik) return "";
  const g = GOREV[gorevNo(y, acik.id, D.ben())];
  return `<details ${serit("gorev")}><summary>🤫 Gizli görevim</summary><p>${kod(g)}</p><div class="ms-ikili">${dugme("gorevSonuc", "Başardım", `'${acik.id}',1`, "dolu")}${dugme("gorevSonuc", "Yakalandım", `'${acik.id}',0`, "")}</div></details>`;
}

const baslaDugmeleri = (bastan) => Object.entries(YERLER).map(([id, ad], i) => `<button class="kk-d ${i ? "" : "dolu"} tam" onclick="masaYap('basla','${id}'${bastan ? ",1" : ""})">${ad}</button>`).join("");
const kuponlar = () => (D.hepsi?.() || []).filter(x => x?.id?.startsWith("masa-kupon-") && !x.bitti).map(x => `<div class="ms-satir">🎟️ ${AD[x.kime] || "İkiniz"}: <b>${kod(x.ne)}</b> <button class="kk-d" onclick="masaYap('kuponBitti',${Number(x.id.slice(11))})">Kullanıldı</button></div>`).join("");
// Anı defteri: resimler açılınca yüklenir.
let defterAcik = "";
const defter = () => {
  const l = (D.hepsi?.() || []).filter(x => x?.id?.startsWith("masa-ozet-")).sort((a, b) => (a.id < b.id ? 1 : -1));
  return l.length ? `<div class="kk-alt">📖 Anı defteri</div>${l.map(x => `<button class="ms-secenek" onclick="masaYap('defter','${x.id}')">${new Date(`${x.t}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}</button>${defterAcik === x.id ? `<div class="ms-serit">${x.v.map(s => `<div class="ms-satir">${kod(s)}</div>`).join("")}${(x.f || []).map(a => fotoResim(a, "ms-foto")).join("")}${(x.c || []).map(c => D.tuval(D.cizgiSvg(D.guvenliResim(c)))).join("")}</div>` : ""}`).join("")}` : "";
};
// Skor şeridi.
const skor = (y) => { const p = puanlar(y.o), t = (k) => p[k].tahmin + p[k].gorev; return `<div class="ms-skor"><span>🤝 Uyum ${p.uyum}</span><span>Sen ${t(D.ben())}</span><span>${kod(D.es())} ${t(D.esId())}</span></div>`; };
function ekler(y, i, k) {
  const luna = serpme(y, i, 6, 2), sur = serpme(y, i, 3, 6), [kelime] = SIR[((y.r || 1) - 1) % SIR.length];
  let x = "";
  if (luna >= 0 && y.yer !== "araba" && (luna % 2 === 0) === (D.ben() === "alperen")) x += `<div class="ms-luna">🐾 Luna'nın notu: ${luna + 1}. harf “${kelime[luna]}”. Aklında tut.</div>`;
  if (sur >= 0 && y.yer !== "araba") x += `<div class="ms-surpriz"><b>Sürpriz görev</b><div>${kod(SURPRIZ[(sur + ((y.r || 1) - 1) * 3) % SURPRIZ.length])}</div>${sayacDugme(60, "60 saniye")}</div>`;
  const a = benim(y.o, k.id), z = onun(y.o, k.id);
  if (["kim", "sec", "gizli"].includes(k.tip) && a !== undefined && z !== undefined && String(a)[0] !== String(z)[0]) {
    const n = (Math.floor(y.o / 1000) + i) % 8;
    x += raAcik ? `<div class="ms-luna">⚖️ Ra: ${n % 2 ? "Zeynep" : "Alperen"} ${RA_KARAR[n % RA_KARAR.length]}</div>` : dugme("raSor", "⚖️ Ra karar versin", "", "tam");
  }
  return x;
}
// Arabada kart yalnız okunur; yanda oturan okur, sürücü telefona bakmaz.
const sesli = (k) => `<p class="ms-metin">${k.tip === "sec" ? `${kod(k.s[0])} mı, ${kod(k.s[1])} mı? Önce karşındakinin cevabını tahmin et.` : k.tip === "kim" ? "Üç deyince ikiniz de bir ad söyleyin." : k.tip === "yerine" ? "Önce onun cevabını sen tahmin et, sonra o söylesin." : kod(k.s || "Sırayla cevaplayın.")}</p>`;

// Kart eşin dokunuşuyla da değişebilir: yarım kalan seçim, çizim, yazı ve açık gizli görev yeni karta taşınmaz.
let sonKart = "";
function kartDegistiyse(ad) {
  if (ad === sonKart) return;
  sonKart = ad;
  sirSakli = null; gizliGorev = false; turYarim = ""; sinemaAcik = false; cizgiler = []; raAcik = false; sayacSon = 0;
  bosalt("msYazi", "msBen", "msTahmin", "msCumle", "msKelime", "msH1", "msH2", "msU", "msKap1", "msKap2", "msKap3", "msT0", "msT1", "msT2", "msT3", "msAd", "msE", "msC", "msG");
  acikSerit.clear();
  if (typeof setTimeout === "function") setTimeout(() => document.querySelector("#kkPanel .kk-cek")?.scrollTo?.(0, 0), 0);
}
// Açılan bölümler, eşten kayıt gelip ekran yeniden çizilince kapanmasın.
const acikSerit = new Set();
const serit = (ad) => `class="ms-serit" ${acikSerit.has(ad) ? "open" : ""} ontoggle="masaYap('serit','${ad}',this.open)"`;

const macDugme = () => `<button class="kk-d tam ms-macera ms-kacis" onclick="kkPanel('oy-kacis')">⏳ Kaçış hikâyesi (2 saat)</button><button class="kk-d tam ms-macera ms-program" onclick="kkPanel('oy-program')">🎬 Gece programı (7 bölüm)</button><button class="kk-d tam ms-macera" onclick="kkPanel('oy-macera')">🗺️ Canlı macera${D.kayit("masa-mac")?.s?.length ? " (sürüyor)" : " (yapay zekâ anlatır)"}</button>`;

export function masaHtml() {
  const y = surenGece();
  if (!y) {
    const r = (yerKaydi()?.r || 0) + 1;
    return `<div class="ms"><p class="ms-metin">İkiniz yan yana, iki telefon. Gülmek ve sohbet. Nerede oynuyorsunuz? Biriniz seçsin, ötekinde kendiliğinden açılır.</p>${r > 1 ? `<div class="ms-no">${r}. tur</div>` : ""}${macDugme()}${baslaDugmeleri()}${r > 1 ? `<details class="ms-serit"><summary>1. turdan başla</summary>${baslaDugmeleri(true)}</details>` : ""}<small class="muted">Başlamadan ikiniz de uygulamayı bir kez kapatıp açın. Arabada sürücü telefona bakmaz: yandaki okur.</small>${kuponlar()}${defter()}</div>`;
  }
  const deste = desten(y), i = Math.max(0, Math.min(deste.length - 1, y.i)), k = kartAl(y, i), asil = deste[i], son = deste.length - 1, araba = y.yer === "araba";
  kartDegistiyse(`${y.o}:${i}:${k.id}`);
  const cevapli = ["sec", "kim", "gizli", "yerine", "tur", "ciz", "yalan", "fiyat", "dedektif", "diz", "ulke", "artirma", "evren", "icat", "manset", "zincir", "sifre", "yakin", "sirala", "fragman"].includes(k.tip), bekliyor = !araba && cevapli && onun(y.o, k.id) === undefined;
  const ciziyor = !araba && (k.tip === "ciz" || k.tip === "zincir") && benim(y.o, k.id) === undefined;
  const icerik = () => (araba ? sesli(k) : (HTML[k.tip] || OYUN.HTML[k.tip])(k, y, i));
  // Çizerken ekran kaymaz (css): yalnız tuval ve düğmeleri durur.
  if (ciziyor) return `<div class="ms ms-ciz"><div class="ms-kart"><div class="ms-no">${i + 1} / ${deste.length}</div><h3>${kod(k.b)}</h3>${icerik()}</div><div class="ms-alt">${dugme("geri", "‹ Önceki", "", "")}${dugme("ileri", "Pas", "", "")}${dugme("atla", "Aşamayı atla", "", "")}</div></div>`;
  const bolumler = [...new Set(deste.map(x => x.bolum))];
  return `<div class="ms ${k.tip === "karanlik" ? "ms-karanlik" : ""} ${k.tip === "ra" ? "ms-ra" : ""}">
    <div class="ms-bolum">${bolumler.map(n => `<button class="${n === asil.bolum ? "sec" : ""}" onclick="masaYap('bolum',${n})">${BOLUM[n]}</button>`).join("")}</div>
    ${macDugme()}
    ${araba ? "" : skor(y)}
    <div class="ms-kart">${kedi(k.kedi)}<div class="ms-no">${y.r > 1 ? `${y.r}. tur, ` : ""}${i + 1} / ${deste.length}</div><h3>${kod(k.b)}</h3>${icerik()}</div>
    ${ekler(y, i, k)}
    ${araba || k.tip === "gorev" || k.tip === "agi" ? "" : gorevSeridi(y, i) + agiSeridi(y, i)}
    ${i < son ? dugme("ileri", bekliyor ? "Beklemeden geç ›" : "Sıradaki ›", "", bekliyor ? "tam ms-ileri" : "dolu tam ms-ileri") : ""}
    <div class="ms-alt">${i ? dugme("geri", "‹ Önceki", "", "") : ""}${i < son ? dugme("ileri", "Pas", "", "") : ""}${degisir(asil) || y.h?.[i] ? dugme("degis", "Değiştir", "", "") : ""}${araba ? "" : dugme("sikildik", "Sıkıldık", "", "")}${asil.bolum < BOLUM.length - 1 ? dugme("atla", "Aşamayı atla ⏭", "", "") : ""}${y.h?.[i] ? dugme("asil", "Eski karta dön", "", "") : ""}</div>
    <details ${serit("oyunlar")}><summary>Bütün oyunlar</summary>${deste.map((x, n) => `${n === 0 || x.bolum !== deste[n - 1].bolum ? `<div class="kk-alt">${BOLUM[x.bolum]}</div>` : ""}<button class="ms-secenek ${n === i ? "dogru" : ""}" onclick="masaYap('git',${n})">${kod(x.b === "Hangisi?" ? `${x.s[0]} / ${x.s[1]}` : x.b)}</button>`).join("")}</details>
    ${i === son ? dugme("basla", `🔁 ${(y.r || 1) + 1}. turu başlat`, `'${y.yer || "restoran"}'`) : ""}
  </div>`;
}

export const masaSuruyor = () => Boolean(surenGece());
export function masaSatiri() {
  const gun = D.bugun?.().slice(5);
  if (!masaSuruyor() && gun !== "12-31" && gun !== "01-01") return "";
  return `<button class="jv-sirada" onclick="kkPanel('oy-masa')"><span class="muted">Bu gece</span> <b>🕯️</b> <span>Masa gecesi${masaSuruyor() ? " sürüyor" : ""}</span><span class="muted">›</span></button>`;
}
// Parmakla çizim oyunlardaki tuvali kullanır.
export function masaKur() {
  if (D.TUVAL) D.TUVAL.msTuval = { panel: "oy-masa", dolu: () => cizgiler.join(" ").length >= 2600, renk: () => 0, bitti: (v) => { cizgiler.push(v); ciz(); } };
}
panelEkle("oy-masa", () => ({ ad: "🕯️ Masa gecesi", ic: masaHtml() }), { ortak: true });
