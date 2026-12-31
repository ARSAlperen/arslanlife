// Bar testi: tarifler tutarlı mı, yalnız evdekiler mi öneriliyor, puan ve ölçü iki telefonda aynı mı?
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/bar_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";
const KOK = new URL("../js/", import.meta.url).href, V = "?v=" + readFileSync(new URL("state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const kutular = {};
let kendi = [];
globalThis.document = { getElementById: (id) => kutular[id] || null, querySelector: () => null, querySelectorAll: () => kendi, addEventListener() {}, hidden: false };
window.showToast = () => {};
const al = (ad) => import(KOK + ad + V), { state } = await al("state.js");
const B = await al("bar.js"), I = await al("bar-icerik.js"), { konuMu } = await al("suzgec.js");
let hata = 0;
const ok = (k, ad) => { console.log(k ? "TAMAM" : "HATA ", ad); if (!k) hata++; };
const kim = (k) => { state.config.profile = k; };
B.barCizKur(() => {});
state.shared.bar = []; kim("alperen");

const mal = new Set(I.MALZEME.map(m => m.id)), tat = new Set(["", ...I.TATLAR.map(x => x[0])]);
ok(new Set(I.TARIFLER.map(t => t.id)).size === I.TARIFLER.length && I.TARIFLER.every(t => [...t.m, ...(t.z || [])].every(([k]) => mal.has(k)) && I.ADIMLAR[t.yontem] && tat.has(t.tat)), `${I.TARIFLER.length} tarifin malzemesi, yöntemi ve tadı tanımlı`);
ok(I.TARIFLER.every(t => !t.z || t.z.every(([k]) => I.MALZEME.find(m => m.id === k).grup !== "i")), "alkolsüz hallerde içki yok");
ok(I.DERSLER.slice(0, 6).every(d => I.TARIFLER.some(t => t.ders === d.n)), "her dersin tarifi var");
ok(!konuMu(JSON.stringify(I)), "metinler süzgeçten temiz geçiyor");

ok(!B.hazirlar(false).length, "dolap boşken alkollü öneri yok");
["viski", "limon", "soda"].forEach(k => B.barYap("dolap", k));
const h = B.hazirlar(false).map(t => t.id);
ok(h.includes("whiskeysour") && h.includes("viskisoda") && !h.includes("cintonik"), `yalnız evdekiler: ${h.join(", ")}`);
ok(B.alinacaklar(false).length > 0 && B.alinacaklar(false).every(a => !B.varMi(a.k)), "alınacaklar evde olmayanlardan");

B.barYap("tat", "eksi"); B.barYap("oner");
ok(/Yapmaya başla/.test(B.barHtml()), "öneri tarife götürüyor");
B.barYap("ac", "whiskeysour"); B.barYap("basla");
let n = 0; while (!/Nasıl oldu\?/.test(B.barHtml()) && n++ < 12) { ok(!/undefined|NaN|\[object/.test(B.barHtml()), `adım ${n} düzgün çiziliyor`); B.barYap("ileri"); }
ok(B.dersTamam(3) && !B.dersTamam(4), "bitirince o ders tamam");
B.barYap("puan", 4); B.barYap("olcu", "e"); B.barYap("olcu", "e");
ok(B.olcuUygula(I.TARIFLER.find(t => t.id === "whiskeysour"), ["limon", 30, "e"]) === 35, "daha ekşi bir kez, 5 ml artırır");
kim("zeynep"); B.barYap("puan", 5);
ok(/Alperen: ★★★★</.test(B.barHtml()), "eşin puanı görünüyor");

// Her tarif, adım ve sekme iki halde de bozuk yazı olmadan çizilir.
I.MALZEME.forEach(m => { if (!B.varMi(m.id)) B.barYap("dolap", m.id); });
const bozuk = [];
for (const alk of [0, 1]) for (const t of I.TARIFLER) {
  if (alk && !t.z) continue;
  B.barYap("alkol", alk); B.barYap("ac", t.id); const s = [B.barHtml()];
  B.barYap("basla"); for (let i = 0; i < B.adimlar(t, Boolean(alk)).length; i++) { s.push(B.barHtml()); B.barYap("ileri"); }
  if (s.some(x => /undefined|NaN|\[object/.test(x))) bozuk.push(t.id);
}
B.barYap("alkol", 0);
for (const k of ["aksam", "dolap", "okul"]) { B.barYap("sekme", k); if (/undefined|NaN|\[object/.test(B.barHtml())) bozuk.push(k); }
ok(!bozuk.length, `bütün ekranlar çiziliyor ${bozuk.join(" ")}`);

// Kendi içkin: kaydedilir, iç içe dizi yazmaz (Firestore reddeder), silinebilir.
kutular.brAd = { value: "Arslan usulü" }; kendi = [{ dataset: { k: "cin" }, value: "45" }, { dataset: { k: "elma" }, value: "90" }];
B.barYap("kendi"); B.barYap("kendiKaydet");
const k = state.shared.bar.find(x => x.id.startsWith("kendi-"));
ok(k && !state.shared.bar.some(x => Object.values(x).some(v => Array.isArray(v) && v.some(Array.isArray))), "kendi tarif iç içe dizisiz kaydedildi");
ok(B.hazirlar(false).some(t => t.id === k.id), "kendi tarif listede");
B.barYap("sil", k.id);
ok(!B.hazirlar(false).some(t => t.id === k.id), "silinince listeden kalkıyor");
process.exit(hata ? 1 : 0);
