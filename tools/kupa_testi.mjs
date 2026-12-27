// Kupa odası testi: adımlar, sayaç, ek paket, eksik listesi ve çevrim içi eleme. Bütün veri uydurmadır.
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/kupa_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";
const KOK = new URL("../js/", import.meta.url).href, V = "?v=" + readFileSync(new URL("state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const { state } = await import(KOK + "state.js" + V), k = await import(KOK + "ps-kupa-veri.js" + V);
let hata = 0;
const ok = (x, ad) => { console.log(x ? "TAMAM" : "HATA ", ad); if (!x) hata++; };
state.config.profile = "alperen";
const d = { grup: { "001": "Ek paket" }, k: [{ i: 0, t: "P" }, { i: 1, t: "B", e: "2026-12-01" }, { i: 2, t: "S", h: 10, p: 4 }, { i: 3, t: "B" }, { i: 4, t: "B", g: "001" }] };
const r = { normal: [], adim: [{ ad: "Bir" }, { ad: "İki" }], kupa: { 1: { a: 0 }, 2: { a: 1 }, 3: { a: 7 }, 4: { a: 1 } } };
ok(k.gruplar(d, r).ek[0]?.l.length === 1, "ayrı oynanan ek paket ayrı durur");
ok(k.gruplar(d, { ...r, normal: ["001"] }).ek.length === 0, "normal oynarken alınan ek paket kupası ayrılmaz");
const a = k.adimlar(d, r);
ok(a[0].bitti && a[1].simdi && a[1].kalan.length === 2, "biten adım işaretli, sıradaki belli, sıra dışı kupa kaybolmuyor");
ok(k.adimlar(d, null).length === 1, "rehber yokken de yol kurulur");
k.saydir("X", d.k[2], {}, 1); ok(k.sayac("X", d.k[2]).p === 5, "elle sayılan artar");
ok(k.sayac("X", { ...d.k[2], p: 8 }).p === 8, "PS5'ten gelen sayı daha büyükse o geçer");
k.saydir("X", d.k[2], {}, 99); ok(k.sayac("X", d.k[2]).p === 10, "hedefi aşmaz");
const l = [{ id: "a", tur: "Mektup", no: 3, ad: "" }, { id: "b", tur: "Mektup", ad: "Zarf" }];
k.parcaTik("X", ["a"], true); ok(k.parcaSay("X", l) === 1 && k.bulundu("X", l[0]) && !k.bulundu("X", l[1]), "bulunan işaretlenir, eksik belli olur");
ok(k.parcaAd(l[0]) === "Mektup 3" && k.parcaAd(l[1]) === "Zarf", "adsız parça numarasıyla görünür");
k.parcaTik("X", ["a"], false); ok(!state.ps5.kupa.tik.X, "işaret kalkınca kayıt da kalkar");
k.K.av = { bir: { n: 40, cevrim: 0 }, iki: { n: 40, cevrim: 9 }, uc: { n: 40, cevrim: 1 }, dort: { n: 40, kapali: 1 } };
ok(!k.cevrimCok({ kod: "bir" }) && k.cevrimCok({ kod: "iki" }) && !k.cevrimCok({ kod: "uc" }) && k.kapali({ kod: "dort" }), "çevrim içi kupası çok olan ve alınamayan oyun elenir");
process.exit(hata ? 1 : 0);
