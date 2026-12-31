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

const t1 = M.sira(1), t2 = M.sira(2), t3 = M.sira(3);
ok([t1, t2, t3].every(l => new Set(l.map(k => k.id)).size === l.length && l.length === t1.length), `üç turda da ${t1.length} ayrı kart`);
const degisen = t1.filter((k, i) => k.id !== t2[i].id || k.s?.toString() !== t2[i].s?.toString()).length;
ok(degisen > t1.length * 0.6, `ikinci turda kartların çoğu yeni (${degisen}/${t1.length})`);
ok(t2.every((k, i) => k.tip === t1[i].tip && k.bolum === t1[i].bolum), "ikinci tur aynı akışta");
ok(!konuMu(JSON.stringify(K)), "metinler süzgeçten temiz geçiyor");

state.shared.oyun = []; kim("alperen"); M.masaYap("basla");
const git = (i) => { const y = D.kayit("masa-yer"); D.yaz("masa-yer", { ...y, i, d: y.d, h: y.h }); };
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
kim("alperen"); M.masaYap("gorevGoster"); const g1 = M.masaHtml().match(/ms-gorev">([^<]+)/)?.[1];
kim("zeynep"); const g2 = M.masaHtml().match(/ms-gorev">([^<]+)/)?.[1];
ok(g1 && g2 && g1 !== g2, "iki telefonda ayrı gizli görev");

git(bul("kim")); const once = M.kartAl(D.kayit("masa-yer")).b; M.masaYap("degis");
const sonra = M.kartAl(D.kayit("masa-yer"));
ok(sonra.b !== once && !t1.some(k => k.id === sonra.id), "Değiştir destede olmayan kart getirir");
M.masaYap("sikildik"); ok(K.HIZLI.some(k => k.id === M.kartAl(D.kayit("masa-yer")).id), "Sıkıldık hızlı kart getirir");

git(t1.length - 1); ok(M.masaHtml().includes("2. turu başlat"), "son kartta ikinci tur düğmesi");
M.masaYap("basla");
const y = D.kayit("masa-yer");
ok(y.r === 2 && y.i === 0 && y.o >= o && M.masaHtml().includes("2. tur"), "ikinci tur baştan başlar");
process.exit(hata ? 1 : 0);
