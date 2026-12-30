// Oyun testi: havuz adil mi, bombalar çözülüyor mu, kurallar ve puanlar doğru mu?
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/oyun_testi.mjs
import "./bolum_testi/stub.mjs";
import { readdirSync, readFileSync } from "node:fs";
const KOK = new URL("../js/", import.meta.url).href, V = "?v=" + readFileSync(new URL("state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
document.addEventListener ||= () => {};
const al = (ad) => import(KOK + ad + V), { state } = await al("state.js"), O = await al("oyunlar.js"), B = await al("oyun-bomba.js"), T = await al("oyun-tahmin.js"), Y = await al("oyun-yaris.js"), H = await al("oyun-hafta.js"), P = await al("oyun-havuz-2.js"), { zar } = await al("gizem-bulmaca.js"), K = await al("oyun-kap.js"), G = await al("igne-harita.js");
let hata = 0;
const ok = (k, ad) => { console.log(k ? "TAMAM" : "HATA ", ad); if (!k) hata++; };
const gun = (i) => new Date(Date.UTC(2026, 11, 27 + i)).toISOString().slice(0, 10), gunler = Array.from({ length: 400 }, (_, i) => gun(i));
state.config.profile = "alperen"; state.shared.oyun = [];

// Havuz
const say = {}; let tekrar = 0, dortlu = true, once = [];
for (const t of gunler) { const l = O.gununOyunlari(t); if (new Set(l).size !== 4) dortlu = false; l.forEach(o => { say[o] = (say[o] || 0) + 1; if (once.includes(o)) tekrar++; }); once = l; }
ok(dortlu, "her gün dört farklı oyun (gizemle beş)");
ok(Object.keys(say).length === 16 && Object.values(say).every(n => n >= 98 && n <= 102), `16 oyunun hepsi eşit gelir (${Object.values(say).join(" ")})`);
ok(tekrar === 0, `hiçbir oyun iki gün üst üste gelmez (${tekrar})`);
for (const n of [5, 7, 9, 13]) { const h = "abcdefghijklmnop".slice(0, n).split(""); let k = true, g = new Set(); for (let i = 0; i < 60; i++) { const l = O.dagit(h, 20000 + i); l.forEach(x => g.add(x)); if (new Set(l).size !== 4) k = false; } ok(k && g.size === n, `${n} oyunluk havuzda da dört farklı oyun, hepsi gelir`); }
state.shared.oyun = [{ id: "yok-hiz", t: gun(0), acik: false }];
ok(gunler.slice(1).every(t => { const l = O.gununOyunlari(t); return !l.includes("hiz") && new Set(l).size === 4; }), "kaldırılan oyun ertesi günden sonra gelmez, yeri dolar");
ok(gunler.slice(1, 200).every((t, i) => !O.gununOyunlari(t).some(o => O.gununOyunlari(gun(i)).includes(o))), "bir oyun kaldırılınca da üst üste tekrar yok");
state.shared.oyun = ["hiz", "emoji", "kule", "ra", "kasa", "igne", "bomba", "telepati", "kelime", "cizim", "labirent", "yasak"].map(o => ({ id: `yok-${o}`, t: gun(0) }));
ok(O.gununOyunlari(gun(9)).sort().join() === "burun,kactane,yalanci,yarimresim", "dört oyun kalınca hep o dördü gelir");
state.shared.oyun = [{ id: "yok-hiz", t: gun(0), acik: true }];
ok(gunler.some(t => O.gununOyunlari(t).includes("hiz")), "geri getirilen oyun yine gelir"); state.shared.oyun = [];

// Bomba
let bozuk = 0; const satir = {};
for (const t of gunler) for (const k of ["alperen", "zeynep"]) {
  const o = B.yeniBomba(t, k), i = o.b.kural.findIndex(x => x.tutar); satir[i] = (satir[i] || 0) + 1;
  B.hamle(o, "kablo", i < 0 ? o.b.yoksa : o.b.kural[i].kes);
  const s = o.b.sutun.filter(x => o.b.yuz.every(y => x.includes(y)));
  s[0].filter(y => o.b.yuz.includes(y)).forEach(y => B.hamle(o, "yuz", y));
  B.hamle(o, "dugme", (120 + o.b.rakam) * 1000);
  if (s.length !== 1 || o.cozuldu.size !== 3 || o.hata) bozuk++;
}
ok(!bozuk, `800 bomba kitaba göre hatasız çözülür (${JSON.stringify(satir)})`);

// Kasa, yasak kelime, burun
ok(T.kasaBak("0123", "0213").join() === "2,2" && T.kasaBak("0123", "4501").join() === "0,2" && T.kasaBak("0123", "0123").join() === "4,0", "kasa ipucu doğru sayar");
const w = ["Kahvaltı", ["sabah", "yemek", "yumurta", "çay", "peynir"]];
ok(T.yasakBul("Sabahları yapılır", w) === "sabah" && T.yasakBul("KAHVALTIDA olur", w) === "Kahvaltı" && T.yasakBul("Çayla güzel", w) === "çay" && !T.yasakBul("Pazarları iki saat sürer, sofrada yer kalmaz", w), "yasak kelime ekiyle yakalanır, serbest cümle geçer");
ok(T.burunDogru("kupa", "mavi kupa") && T.burunDogru("Kumanda", "kumanda") && !T.burunDogru("masa", "mavi kupa"), "burnunun dibinde cevabı esnek ama gevşek değil");
ok(P.YASAK.every(x => x[1].length === 5) && P.KAC.every(x => x.length === 3 && Number.isFinite(Number(x[1]))) && new Set(P.KAC.map(x => x[0])).size === P.KAC.length, `havuzlar düzgün (${P.YASAK.length} kelime, ${P.KAC.length} soru, ${P.YER_TR.length}+${P.YER_DUNYA.length} yer)`);

// İğne
const Bi = (await al("igne-bilgi.js")).BILGI;
ok([...P.YER_TR, ...P.YER_DUNYA].every(([ad]) => Bi[ad]?.[1].length > 30), "her yerin anlatımı var");
ok(gunler.slice(0, 60).every(t => { const l = Y.igneSoru(t); return l.length === 8 && l.filter(s => s.h === "DUNYA").length === 3 && new Set(l.map(s => s.ad)).size === 8 && Y.igneSoru(t, 5).length === 5; }), "iğne: her gün sekiz ayrı yer, eski sonuçlar beş soruyla okunur");
const ank = [32.85, 39.93], ist = [28.98, 41.01], km = Y.uzaklik(ank, ist);
ok(km > 340 && km < 360, `Ankara ile İstanbul ${km} km`);
ok(P.YER_TR.every(([, e, l]) => { const [x, y] = G.TURKIYE.yer(+l, +e); return x > 0 && x < 1000 && y > 0 && y < 445; }) && P.YER_DUNYA.every(([, e, l]) => { const [x, y] = G.DUNYA.yer(+l, +e); return x > 0 && x < 1000 && y > 0 && y < 392; }), "bütün yerler haritanın içinde");
const g = G.TURKIYE.geri(...G.TURKIYE.yer(...ank)); ok(Math.abs(g[0] - ank[0]) < 0.001 && Math.abs(g[1] - ank[1]) < 0.001, "harita gidiş dönüşü aynı yer");

// Ra, kule, kaç tane
ok(gunler.slice(0, 60).every(t => { const l = Y.raAkisi(t, 0), n = l.filter(x => x.ne === "ra").length; return n >= 20 && l.every((x, i) => l.every((y, j) => i === j || x.d !== y.d || x.son <= y.an || y.son <= x.an)); }), "Ra akışı: her gün en az 20 Ra, aynı delikte çakışma yok");
let kat = [160]; for (let n = 1; n < 25; n++) { let v = 0; for (let an = 0; an < 20000 && !v; an += 16) if (Y.kuleTut(n, Y.kuleYer(n, an), kat.at(-1))) v = Y.kuleYer(n, an); if (!v) break; kat.push(v); }
ok(kat.length === 25, "kule 25 kata kadar her zaman kurulabilir");
ok(Y.kacKazanc([[80, 3], [10, 2]], [[90, 5], [10, 1]], [81, 12]).join() === "3,2", "yakın olan patisini alır, berabere ikisi de alır");

// Mama ve dört pati
ok(Array.from({ length: 300 }, (_, i) => H.mamaDiz(zar(`x${i}`))).every(s => { const l = s.split("|").map(x => x.split(",").map(Number)); return l.map(x => x.length).join() === "3,2,2" && new Set(l.flat()).size === 7; }), "mamalar hep 3, 2, 2 ve üst üste binmez");
ok(H.dortKazanan("0101010")?.k === 0 && H.dortKazanan("01223363")  === null && H.dortKazanan("0011223")?.k === 0 && H.dortKazanan("01122323363")?.k === 0, "dört pati: dikey, yatay, çapraz");

// Sorular: oyun her geldiğinde yenisi, aynı dört günde iki kez gelse de
const sorular = (t) => K.D.sec("kac", P.KAC, t, 3).map(x => x[0]).join();
state.shared.oyun = ["hiz", "emoji", "kule", "ra", "kasa", "igne", "bomba", "kelime", "cizim", "labirent", "yasak"].map(o => ({ id: `yok-${o}`, t: "2026-12-30" }));
const gelen = gunler.filter(t => t >= "2027-01-01" && O.gununOyunlari(t).includes("kactane")).slice(0, 25);
ok(new Set(gelen.flatMap(t => sorular(t).split(","))).size === 75, `kaç tane: ${gelen.length} gelişte 75 ayrı soru`);
state.shared.oyun = [];
const H2 = await al("oyun-havuz.js");
ok(H2.TELEPATI_YENI.length >= 100 && new Set([...H2.TELEPATI, ...H2.TELEPATI_YENI].map(x => x.join("|"))).size === H2.TELEPATI.length + H2.TELEPATI_YENI.length, `telepati: ${H2.TELEPATI_YENI.length} yeni, yinelenmeyen soru`);

// Yarım resim: yapay zekâ puanı
ok(T.puanOku({ ust: { yaraticilik: 8, dogruluk: "7", yorum: "hoş" }, alt: { yaraticilik: 3, dogruluk: 4 } })?.ust.d === 7 && T.puanOku({ ust: { yaraticilik: 80, dogruluk: 7 }, alt: {} }) === null, "yapay zekâ cevabı okunur, bozuğu alınmaz");
const t1 = gun(9), yk = (ad, k, v) => state.shared.oyun.push({ id: K.D.kimlik(t1, ad, k), t: t1, ...v });
["alperen", "zeynep"].forEach(k => yk("yarimresim", k, { puan: 1, v: 1 }));
ok(O.oyunPuani(t1, "yarimresim", "zeynep") === 3, "puanlanmamış yarım resim ikisine de üç");
yk("yarimresim-puan", "ortak", { alperen: { y: 9, d: 8, not: "" }, zeynep: { y: 5, d: 6, not: "" } });
ok(O.oyunPuani(t1, "yarimresim", "alperen") === 3 && O.oyunPuani(t1, "yarimresim", "zeynep") === 1, "yapay zekânın yüksek verdiği kazanır");
ok(/yaratıcılık 9\/10, doğruluk 8\/10/.test((state.shared.oyun.push(...["alperen", "zeynep"].map(k => ({ id: K.D.kimlik(t1, "yarimresim-cizgi", k), t: t1, v: "0KKgKgg" }))), K.D.bugun = () => t1, K.YENI.yarimresim.html(t1))), "puanlar ekrana yazılır");
state.shared.oyun = [];

// Puan: her yeni oyun 0-3 arası
const t0 = gun(0), kay = (o, k, v) => state.shared.oyun.push({ id: `${Math.round(Date.parse(`${t0}T00:00:00Z`) / 864e5) % 14}-${o}-${k}`, t: t0, ...v });
kay("yalanci", "alperen", { puan: 2, v: 1 }); kay("yalanci", "zeynep", { puan: 0, v: 0 });
ok(O.oyunPuani(t0, "yalanci", "alperen") === 3 && O.oyunPuani(t0, "yalanci", "zeynep") === 0, "yakalanmayan yalan üç puan");
kay("ra", "alperen", { puan: 1, v: 12 }); kay("ra", "zeynep", { puan: 1, v: 15 });
ok(O.oyunPuani(t0, "ra", "alperen") === 1 && O.oyunPuani(t0, "ra", "zeynep") === 3, "yarışta yüksek olan üç puan");
state.config.profile = "alperen";
ok(Object.entries(K.YENI).every(([ad, o]) => { try { const s = o.html(t0); return typeof s === "string" && s.length > 40 && !/undefined|NaN/.test(s); } catch (e) { console.log(ad, e.message); return false; } }), `${Object.keys(K.YENI).length} yeni oyunun ilk ekranı açılıyor`);
// Oyunlar bildirim göndermez (27 Aralık 2026): yan yana oynanıyor.
ok(readdirSync(new URL("../js/", import.meta.url)).filter(f => /^(oyun|gizem|kedi-oyun|labirent)/.test(f)).every(f => !/eseHaber|eseBildir|sendNtfy|pushYolla/.test(readFileSync(new URL(f, KOK), "utf8"))), "oyunlar bildirim göndermiyor");
process.exit(hata ? 1 : 0);
