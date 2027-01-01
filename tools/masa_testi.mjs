// Masa gecesi testi: iki telefon aynı desteyi görür mü, cevaplar karşılıklı açılır mı, ikinci tur yeni mi?
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/masa_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";
const KOK = new URL("../js/", import.meta.url).href, V = "?v=" + readFileSync(new URL("state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
document.addEventListener ||= () => {};
const kutular = {};
globalThis.document = { getElementById: (id) => kutular[id] || null, querySelector: () => null, addEventListener() {}, hidden: false };
const al = (ad) => import(KOK + ad + V), { state } = await al("state.js");
await al("oyunlar.js");
const M = await al("masa.js"), K = await al("masa-kart.js"), { D } = await al("oyun-kap.js"), { konuMu } = await al("suzgec.js");
let hata = 0;
const ok = (k, ad) => { console.log(k ? "TAMAM" : "HATA ", ad); if (!k) hata++; };
const kim = (k) => { state.config.profile = k; };
const yaz = (...l) => l.forEach(([id, v]) => { kutular[id] = { value: v, focus() {}, blur() {} }; });
D.ciz = () => {}; D.toast = () => {};

const I = await al("masa-icerik.js"), { ulkeBul } = await al("masa-oyun.js");
const t1 = M.sira(1), t2 = M.sira(2), t3 = M.sira(3);
ok([t1, t2, t3, M.sira(1, "ev"), M.sira(1, "araba"), M.sira(4)].every(l => new Set(l.map(k => k.id)).size === l.length && l.length > 20), `turlarda kart yinelenmiyor (${t1.length}, ${t2.length}, ${t3.length}; evde ${M.sira(1, "ev").length}, arabada ${M.sira(1, "araba").length})`);
const eski = new Set(t1.map(k => `${k.id}|${k.s}`)), yeni = t2.filter(k => !eski.has(`${k.id}|${k.s}`)).length;
ok(yeni >= 10, `ikinci turda ${yeni} kart yeni, oyunların içeriği de döner`);
const turler = ["fiyat", "dedektif", "diz", "agi", "ulke", "evren", "artirma", "icat", "manset", "zincir", "sifre", "yakin", "sirala", "ra", "sir", "fragman"];
ok([t1, t2].every(l => turler.every(t => l.some(k => k.tip === t))), "seçilen bütün oyunlar her turda var");
ok(M.sira(1, "ev").every(k => k.yer !== "r") && M.sira(1, "araba").every(k => !["ciz", "foto", "zincir", "yakin", "gorev"].includes(k.tip)), "evde restoran kartı, arabada ekran işi yok");
ok(!konuMu(JSON.stringify([K, I])), "metinler süzgeçten temiz geçiyor");
// Yarım bilgi: iki kişinin ipuçları birlikte tek cevap bırakır, tek başına bırakmaz.
const diziler = (n) => (n.length === 4 ? [n] : [0, 1, 2, 3].filter(x => !n.includes(x)).flatMap(x => diziler([...n, x])));
const sol = (d, a, b) => d.indexOf(a) + 1 === d.indexOf(b), yan = (d, a, b) => Math.abs(d.indexOf(a) - d.indexOf(b)) === 1, uc = (d, a) => d[0] === a || d[3] === a;
const kural = [
  { alperen: [(d) => uc(d, 3), (d) => sol(d, 0, 1)], zeynep: [(d) => yan(d, 2, 3), (d) => d[0] !== 3] },
  { alperen: [(d) => d[0] === 3, (d) => !yan(d, 0, 1)], zeynep: [(d) => sol(d, 1, 2), (d) => d[3] === 0] }
];
ok(I.DIZ.every((z, n) => { const cozum = (l) => diziler([]).filter(d => l.every(f => f(d))); const t = cozum([...kural[n].alperen, ...kural[n].zeynep]); return t.length === 1 && t[0].join() === z.cevap.join() && cozum(kural[n].alperen).length > 1 && cozum(kural[n].zeynep).length > 1; }), "yarım bilgi bulmacalarının tek cevabı var, ikisi de gerekiyor");
// Ülke: cevaplar değiştikçe ülke de değişir.
const z = (n) => { let x = n * 2654435761 % 4294967296; return () => (x = (x * 1103515245 + 12345) % 4294967296) >>> 16; };
const cikan = {}; for (let i = 0; i < 2000; i++) { const r = z(i + 1), v = () => I.ULKE_SORU.map(() => r() % 3).join(""); const u = ulkeBul(v(), v()).ad; cikan[u] = (cikan[u] || 0) + 1; }
ok(Object.keys(cikan).length >= 14 && Math.max(...Object.values(cikan)) < 400, `ülke dağılımı: ${Object.keys(cikan).length} ülke, en sık ${Math.max(...Object.values(cikan))}/2000`);
ok(I.ULKE_SORU.length >= 10 && I.FIYAT.flat().every(q => q[1].length === 3 && q[2] >= 0 && q[2] < 3), "en az on ülke sorusu, fiyat soruları düzgün");

state.shared.oyun = []; kim("alperen"); M.masaYap("basla", "restoran");
const git = (i) => { const y = D.kayit("masa-yer"); D.yaz("masa-yer", { ...y, i, d: y.d, h: y.h }); };
const yk = (id, v) => D.yaz(`masa-c-${id}`, { t: D.bugun(), o: D.kayit("masa-yer").o, v });
const bul = (tip) => t1.findIndex(k => k.tip === tip);
// Her kartın ekranı iki kişide de çizilir.
let bozuk = [];
for (let i = 0; i < t1.length; i++) { git(i); for (const k of ["alperen", "zeynep"]) { kim(k); const s = M.masaHtml(); if (/undefined|NaN|\[object/.test(s)) bozuk.push(`${t1[i].id}:${k}`); } }
ok(!bozuk.length, `bütün kartlar çiziliyor ${bozuk.join(" ")}`);

// Gizli cevap: biri yazınca öteki göremez, ikisi yazınca açılır.
git(bul("gizli"));
kim("alperen"); yaz(["msYazi", "mavi şemsiye"]); M.masaYap("yaz");
kim("zeynep"); ok(!M.masaHtml().includes("mavi şemsiye"), "eşin cevabı ben yazmadan görünmez");
yaz(["msYazi", "dev tuzluk"]); M.masaYap("yaz");
ok(M.masaHtml().includes("mavi şemsiye") && M.masaHtml().includes("dev tuzluk"), "ikisi de yazınca birlikte açılır");

git(bul("sec"));
kim("alperen"); M.masaYap("sec", 0); M.masaYap("sec", 1);
kim("zeynep"); M.masaYap("sec", 1); M.masaYap("sec", 0);
const o = D.kayit("masa-yer").o;
ok(M.puanlar(o).alperen.tahmin === 1 && M.puanlar(o).zeynep.tahmin === 1, "tahmin puanı");

git(bul("tur"));
for (const k of ["alperen", "zeynep"]) { kim(k); for (let i = 0; i < 10; i++) M.masaYap("tur", k === "alperen" || i < 7 ? 0 : 1); }
ok(M.masaHtml().includes("%70"), "hızlı tur uyum yüzdesi");

git(bul("yalan"));
kim("alperen"); yaz(["msH1", "balon turu"], ["msH2", "karavan"], ["msU", "ay yolculuğu"]); M.masaYap("yalan");
const v = D.kayit(`masa-c-${t1[bul("yalan")].id}-alperen`).v;
ok(v.l[v.u] === "ay yolculuğu" && v.l.length === 3, "uydurmanın yeri saklanır");

git(bul("gorev"));
kim("alperen"); M.masaHtml(); M.masaYap("gorevGoster"); const g1 = M.masaHtml().match(/ms-gorev">([^<]+)/)?.[1];
kim("zeynep"); const g2 = M.masaHtml().match(/ms-gorev">([^<]+)/)?.[1];
ok(g1 && g2 && g1 !== g2, "iki telefonda ayrı gizli görev");

git(bul("kim")); const once = M.kartAl(D.kayit("masa-yer")).b; M.masaYap("degis");
const sonra = M.kartAl(D.kayit("masa-yer"));
ok(sonra.b !== once && !t1.some(k => k.id === sonra.id), "Değiştir destede olmayan kart getirir");
M.masaYap("sikildik"); ok(K.HIZLI.some(k => k.id === M.kartAl(D.kayit("masa-yer")).id), "Sıkıldık hızlı kart getirir");

git(bul("fiyat")); for (const k of ["alperen", "zeynep"]) { kim(k); for (let i = 0; i < 6; i++) M.masaYap("fiyat", I.FIYAT[0][i][2]); }
ok(M.masaHtml().includes("Sen 6"), "doğru fiyat tahmini puan olur");
{ const bul0 = globalThis.document.getElementById; globalThis.document.getElementById = () => ({ value: "yastik", focus() {}, blur() {} });
  git(bul("sir")); kim("alperen"); M.masaYap("sirCoz"); ok(M.masaHtml().includes("Doğru: YASTIK"), "noktalı i ile yazılan cevap da doğru sayılır"); globalThis.document.getElementById = bul0; }
git(bul("dedektif")); kim("alperen"); M.masaYap("oyla", 1); ok(!M.masaHtml().includes(I.DEDEKTIF[0].cozum.slice(0, 20)), "çözüm ikisi de oylamadan görünmez");
kim("zeynep"); M.masaYap("oyla", 0); ok(M.masaHtml().includes("Bıyığındaki"), "iki oy gelince çözüm açılır");
git(bul("artirma")); yaz(["msT0", "70"], ["msT1", "50"]); M.masaYap("artirma"); ok(D.kayit(`masa-c-${t1[bul("artirma")].id}-zeynep`) === undefined, "açık artırmada 100 lira aşılamaz");
git(0); M.masaYap("atla"); ok(t1[D.kayit("masa-yer").i].bolum === 1, "aşama atlama sonraki bölüme gider");
git(t1.length - 1); ok(M.masaHtml().includes("2. turu başlat") && M.masaHtml().includes("Anı defterine ekle"), "son kartta özet ve ikinci tur");
M.masaYap("kupon", 0); ok(D.kayit(`masa-kupon-${o}`)?.ne === I.KUPON[0], "kupon kaydedilir");
M.masaYap("kaydet"); ok(D.kayit(`masa-ozet-${o}`)?.v.at(-1).startsWith("Bir varmış"), "anı defterine masalıyla girer");
// Firestore iç içe diziyi kabul etmez: tek bir tane bile oyun bölümünün eşitlenmesini durdurur.
const icIce = (v, dizide) => (Array.isArray(v) ? dizide || v.some(x => icIce(x, true)) : v && typeof v === "object" ? Object.values(v).some(x => icIce(x, false)) : v === undefined);
for (const tip of ["ciz", "zincir"]) { git(bul(tip)); for (const k of ["alperen", "zeynep"]) yk(`${t1[bul(tip)].id}-${k}`, "0AAKKUU"); }
kim("alperen"); git(t1.length - 1); M.masaYap("kaydet");
ok(D.kayit(`masa-ozet-${o}`).c.length === 2 && !state.shared.oyun.some(x => icIce(x, true)), "kayıtların hiçbirinde iç içe dizi ya da boş değer yok");
M.masaYap("basla", "restoran");
const y = D.kayit("masa-yer");
ok(y.r === 2 && y.i === 0 && y.o >= o && M.masaHtml().includes("2. tur"), "ikinci tur baştan başlar");
// Eş kartı ilerletince yarım seçim ve açık gizli görev yeni karta taşınmaz.
M.masaYap("basla", "restoran"); git(bul("gorev")); M.masaHtml(); M.masaYap("gorevGoster");
ok(M.masaHtml().includes("ms-gorev"), "gizli görev açılır");
git(bul("gorev") + 1); M.masaHtml(); git(bul("gorev"));
ok(!M.masaHtml().includes('class="ms-gorev"'), "eş ilerletince gizli görev kapanır");
const iki = t1.map((k, i) => (k.tip === "sec" ? i : -1)).filter(i => i >= 0);
git(iki[0]); M.masaHtml(); M.masaYap("sec", 1); git(iki[1]);
ok(M.masaHtml().includes("Sen hangisini seçersin?"), "yarım seçim sonraki karta geçmez");
// Canlı macera: iki hamle gelince sahne ilerler; yapay zekâ yoksa hikâye durmaz.
const C = await al("masa-macera.js");
const cevap = JSON.stringify({ metin: "Müzede bir heykel göz kırptı.", gizli: { alperen: "anahtar sende", zeynep: "heykeli tanıyorsun" }, secenek: { alperen: ["a", "b", "c"], zeynep: ["d", "e", "f"] } });
ok(C.sahneOku(cevap)?.secenek.zeynep.length === 3 && C.sahneOku("bozuk") === null && C.sahneOku('{"metin":"x"}') === null, "anlatıcı cevabı okunur, eksiği alınmaz");
D.yaz("masa-mac", { t: "2026-12-31", o: 5, tema: "müze", s: [C.sahneOku(cevap)] });
kim("alperen"); ok(C.macHtml().includes("anahtar sende") && !C.macHtml().includes("heykeli tanıyorsun"), "gizli bilgi yalnız sahibine");
C.macYap("sec", 0); kim("zeynep"); state.config.geminiKey = ""; C.macYap("sec", 1); await new Promise(r => setTimeout(r, 20));
ok(C.macHtml().includes("Yapay zekâsız devam et"), "anahtar yoksa yedek yol çıkar");
C.macYap("yedek"); const mac = D.kayit("masa-mac");
ok(mac.s.length === 2 && mac.s[0].h.alperen === "a" && mac.s[0].h.zeynep === "e", "hamleler hikâyeye yazılır, sahne ilerler");
ok(!state.shared.oyun.some(x => icIce(x, true)), "macera kayıtlarında da iç içe dizi yok");
// Gece programı: yapay zekâ yokken her bölüm hazır içerikle iki telefondan sonuna kadar yürür (sorgu soruları hariç).
const G = await al("masa-program.js");
const eskiBul = globalThis.document.getElementById;
globalThis.document.getElementById = () => ({ value: "elma", focus() {} });
state.config.geminiKey = "";
const bekle2 = () => new Promise(r => setTimeout(r, 15));
kim("alperen"); G.prYap("bastan");
let adim = 0, gorulen = new Set(), sorgu = false;
while (adim++ < 600) {
  const p = D.kayit("masa-pr"); gorulen.add(p.b);
  let ilerledi = false;
  for (const k of ["alperen", "zeynep"]) {
    kim(k); const h = G.prHtml();
    if (/undefined|\[object/.test(h)) throw new Error("bozuk ekran: bölüm " + p.b);
    const d = [...h.matchAll(/onclick="prYap\('(\w+)'(?:,([^)]*))?\)"/g)].map(m => [m[1], m[2]]).filter(([e, x]) => !["bastan", "joker"].includes(e) && !(e === "bolum" && +x <= p.b));
    let s = d.find(([e]) => e !== "bolum" && e !== "sorgula");
    if (p.b === 0 && !p.a && p.vaka) { s = ["sucla"]; sorgu = true; }
    if (!s && h.includes("Sıradaki:")) s = d.find(([e]) => e === "bolum");
    if (!s) continue;
    const once = JSON.stringify(state.shared.oyun);
    G.prYap(s[0], ...(s[1] === undefined ? [] : [s[1].startsWith("'") ? s[1].slice(1, -1) : +s[1]])); await bekle2();
    if (JSON.stringify(state.shared.oyun) !== once) ilerledi = true;
  }
  if (!ilerledi) break;
}
kim("alperen");
ok(gorulen.size === 7 && sorgu && G.prHtml().includes("Program bitti"), `yedi bölüm sonuna kadar yürür (${gorulen.size} bölüm, ${D.kayit("masa-pr").b}. bölüm, ${adim} adım)`);
ok(!state.shared.oyun.some(x => icIce(x, true)), "program kayıtlarında da iç içe dizi yok");
globalThis.document.getElementById = eskiBul;
// Kaçış hikâyesi: her adımda doğru cevap iki telefonun ekranından çıkarılan bilgiyle verilince 12 bölüm biter.
const KC = await al("masa-kacis.js"), BL = await al("masa-kacis-bulmaca.js");
const zaman = globalThis.setTimeout; globalThis.setTimeout = (f, ms) => (ms > 1000 ? 0 : zaman(f, ms));
kim("alperen"); KC.kcYap("basla");
let n = 0;
for (; n < 200; n++) {
  const p = D.kayit("masa-kac"); if (p.b >= BL.BOLUMLER.length) break;
  const b = BL.BOLUMLER[p.b];
  for (const k of ["alperen", "zeynep"]) { kim(k); const h = KC.kcHtml(); if (/undefined|NaN|\[object/.test(h)) throw new Error(`bozuk ekran: bölüm ${p.b} adım ${p.r}`); }
  if (p.r >= b.adim) { KC.kcYap("bolum", p.b + 1); continue; }
  coz(p, b);
  const s = D.kayit("masa-kac"); if (s.b === p.b && s.r === p.r) { ok(false, `bölüm ${p.b + 1} adım ${p.r + 1} geçilemedi (deneme ${s.d})`); break; }
}
function coz(p, b) {
  const SON = [0, 2, 1, 7, 4, 5];
  const i = p.b === 11 ? SON[p.r] : p.b, asil = p.b === 11 ? SON[p.r] : p.b;
  const r = p.b === 11 ? [5, 5, 3, 3, 5, 5][p.r] : p.r;
  const q = p.b === 11 ? b.kur(null, p.r, p) : b.kur(BL.tohum(p.o, p.b, p.r, b.yenile ? p.d : 0), p.r, p);
  const okuyan = ["alperen", "zeynep"][(p.b + p.r) % 2], yapan = okuyan === "alperen" ? "zeynep" : "alperen";
  const y = (...a) => { kim(yapan); KC.kcYap(...a); };
  if (asil === 0) for (const x of q.kod) y("tus", q.liste[x][1]);
  if (asil === 1) { const onceki = new Map([[0, null]]), sira = [0]; while (sira.length) { const u = sira.shift(); [[u - q.n, u >= q.n, 0], [u + 1, u % q.n < q.n - 1, 1], [u + q.n, u < q.n * (q.n - 1), 2], [u - 1, u % q.n > 0, 3]].forEach(([v, ic, d]) => { if (ic && !q.duvar.has(q.ad(u, v)) && !onceki.has(v)) { onceki.set(v, [u, d]); sira.push(v); } }); } const yol = []; for (let u = q.n * q.n - 1; u; u = onceki.get(u)[0]) yol.unshift(onceki.get(u)[1]); for (const d of yol) y("yon", d); }
  if (asil === 2) y("kes", q.dogru);
  if (i === 3) for (const k of q.yol) y("bas", k);
  if (asil === 4 || asil === 5) for (const k of ["alperen", "zeynep"]) { kim(k); KC.kcYap("sec", asil === 4 ? q.dogru : q.duzen[k].indexOf(q.dogru)); }
  if (asil === 6) for (const k of ["alperen", "zeynep"]) { kim(k); KC.kcHtml(); q[k].forEach((x, j) => { for (let t = 0; t < x[0]; t++) KC.kcYap("cevir", j, 1); }); KC.kcYap("yayin"); }
  if (asil === 7) for (const x of q.sira) y("yak", x);
  if (asil === 8) { kim(yapan); KC.kcHtml(); q.d.forEach((v, j) => { for (let t = 0; t < v; t++) KC.kcYap("boya", j); }); KC.kcYap("bitir"); }
  if (asil === 9) { for (const x of q.sec) for (let t = 0; t < x.n; t++) y("dokun", x.e); y("soyle"); }
  if (asil === 10) for (const k of ["alperen", "zeynep"]) { kim(k); KC.kcHtml(); const h = q[k]; let bul; for (let m = 1; m < 32 && !bul; m++) { const s = [0, 1, 2, 3, 4].filter(j => m >> j & 1); if (s.reduce((t, j) => t + h.a[j], 0) === h.hedef) bul = s; } bul.forEach(j => KC.kcYap("koy", j)); KC.kcYap("tart"); }
}
kim("alperen");
ok(D.kayit("masa-kac").b === 12 && KC.kcHtml().includes("çıktınız"), `kaçış hikâyesi 12 bölüm iki telefonla bitiyor (${n} adım)`);
ok(!state.shared.oyun.some(x => icIce(x, true)), "kaçış kayıtlarında da iç içe dizi yok");
globalThis.setTimeout = zaman;
process.exit(hata ? 1 : 0);
