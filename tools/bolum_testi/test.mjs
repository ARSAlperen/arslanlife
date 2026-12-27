// Bölümlü veri (aşama 3) testi: sahte bir Firestore ile eski belgeden geçişi, eşzamanlı yazımı, yazma hatasını ve
// yeniden açılışı dener. Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/bolum_testi/test.mjs
import "./stub.mjs";
import { readFileSync } from "node:fs";
const J = new URL("../../js/", import.meta.url).href;
const V = "?v=" + readFileSync(new URL("state.js", J), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const { state } = await import(J + "state.js" + V);
const olay = {}, belge = globalThis.document;
globalThis.document = new Proxy(function () {}, { get: (t, p) => p === "addEventListener" ? (ad, f) => { olay[ad] = f; } : p === "hidden" ? false : belge[p] });
const fb = await import(J + "firebase.js" + V);
const S = globalThis.__STORE = new Map(); globalThis.__STATS = { writes: 0, reads: 0 };
const wait = (ms = 80) => new Promise(r => setTimeout(r, ms));
const R = "rooms/ARSLAN", B = R + "/bolumler/";
S.set(R, { shared: { priceWatch: [{ id: "a", name: "A", updatedAt: 200 }], customActivities: ["yoga"], backlog: [{ id: "b1", text: "x", updatedAt: 200 }] }, updatedAt: 200 });
S.set(B + "ortak__priceWatch", { v: [], sahip: "ortak", bolum: "priceWatch", updatedAt: 100 });
S.set(B + "ortak__backlog", { v: [{ id: "b1", text: "x", updatedAt: 200 }], sahip: "ortak", bolum: "backlog", updatedAt: 100 });
S.set(R + "/profiles/alperen", { spor: { history: [{ id: 1 }] }, films: [{ id: "f1", title: "F" }], w: "80", updatedAt: 200 });
S.set(B + "alperen__films", { v: [], sahip: "alperen", bolum: "films", updatedAt: 100 });
state.config.firebaseRaw = '{"apiKey":"k","projectId":"p"}'; state.config.profile = "alperen"; state.config.room = "ARSLAN";
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL") + " " + m); if (!c) process.exitCode = 1; };
// PlayStation: ilk okuma buluttan önce yapılır, bağlantı kurulunca hesap verisi yine de gelmeli
const pv = await import(J + "ps-veri.js" + V), eskiFetch = globalThis.fetch;
globalThis.fetch = async () => new Response('{"deals":[]}');
S.set(R + "/radar/psn", { oyun: [{ ad: "Deneme", dk: 60 }] });
await pv.psYukle();
const once = pv.V.psn;
let r = await fb.initFirebase(); await wait();
await pv.psBulutGeldi(); globalThis.fetch = eskiFetch;
ok(once === null && pv.V.psn?.oyun?.length === 1, "0: PlayStation hesabı bağlantıdan sonra okundu");
ok(r.ok, "init");
ok(state.shared.priceWatch.some(x => x.id === "a"), "1: eski belgedeki fiyat takibi görünüyor");
ok(state.films.some(f => f.id === "f1"), "1: eski profildeki film görünüyor (bölüm eski)");
ok((state.shared.customActivities || []).includes("yoga"), "1: customActivities yoga");
// geçiş yazımı
await fb.pushSharedToCloud(true); await fb.pushPersonalToCloud(true); await wait();
ok(S.get(B + "ortak__priceWatch").v.some(x => x.id === "a"), "2: bölüm güncellendi (priceWatch a)");
ok(S.get(B + "alperen__films").v.some(x => x.id === "f1"), "2: film bölümü güncellendi");
ok(S.get(R).bolumlu === true && S.get(R).shared.priceWatch.length === 1, "2: oda belgesi işaretli ve büyümedi");
ok(S.get(R + "/profiles/alperen").bolumlu === true && S.get(R + "/profiles/alperen").w === "80", "2: profil işaretli, Mi Scale alanı duruyor");
ok(Object.keys(S.get(B + "ortak__backlog") || {}).length > 0, "2: backlog bölümü var");
// eşzamanlı yazım: eş c ekler (dinleyiciye haber vermeden), biz d ekleriz
const pw = S.get(B + "ortak__priceWatch"); pw.v.push({ id: "c", name: "C", updatedAt: 300 }); S.set(B + "ortak__priceWatch", pw);
state.shared.priceWatch.push({ id: "d", name: "D", updatedAt: 301 });
state.shared.customActivities = []; // kullanıcı yoga'yı sildi
await fb.pushSharedToCloud(true); await wait();
const ids = S.get(B + "ortak__priceWatch").v.map(x => x.id).sort().join(",");
ok(ids === "a,c,d", "3: eşin ve bizim eklediğimiz ikisi de kaldı (" + ids + ")");
// büyük kişisel değişiklik
state.spor.history.push({ id: 2 }); await fb.pushPersonalToCloud(true); await wait();
ok(S.get(B + "alperen__spor").v.history.length === 2, "4: spor bölümü yazıldı");
ok((S.get(R + "/profiles/alperen").spor.history || []).length === 1, "4: eski profil belgesi büyümedi");
// yeniden açılış: telefon verisi sıfır
state.shared.priceWatch = []; state.films = []; state.spor.history = []; state.shared.customActivities = []; state.meta.personalUpdatedAt = 0;
r = await fb.initFirebase(); await wait(150);
ok(state.shared.priceWatch.map(x => x.id).sort().join(",") === "a,c,d", "5: yeniden açılışta ortak veri bölümlerden geldi");
ok(state.films.some(f => f.id === "f1") && state.spor.history.length === 2, "5: kişisel veri bölümlerden geldi");
ok(JSON.stringify(state.shared.customActivities) === JSON.stringify(S.get(B + "ortak__customActivities").v), "5: customActivities buluttaki bölümle aynı");
S.get(R).shared.parkingPin = { savedAt: 9e12, name: "eski" };
state.shared.parkingPin = { savedAt: 1000, name: "yeni" }; await fb.pushSharedToCloud(true); await wait();
state.shared.parkingPin = null;
await fb.initFirebase(); await wait(150);
ok(state.shared.parkingPin?.name === "yeni", "6: donmuş eski belgedeki değer geri gelmedi (" + state.shared.parkingPin?.name + ")");
// PlayStation: bulut okunamazsa neden yazılır, eski veri durur ve yarım saat beklenmeden yeniden okunur
globalThis.fetch = async () => new Response('{"deals":[]}');
S.set(R + "/radar/psn", { oyun: [{ ad: "Deneme" }, { ad: "Deneme iki" }] });
globalThis.__OKUMA = true; await pv.psYukle(true); globalThis.__OKUMA = false;
ok(pv.V.psnHata === "unavailable" && pv.V.psn.oyun.length === 1, "0: okuma hatasının nedeni tutuldu, eski hesap verisi durdu");
await pv.psYukle(); globalThis.fetch = eskiFetch;
ok(pv.V.psnHata === "" && pv.V.psn.oyun.length === 2, "0: hatadan sonra beklemeden yeniden okundu");
const onceki = S.get(R + "/profiles/alperen").updatedAt;
globalThis.__FAIL = true; state.spor.history.push({ id: 3 }); const rr = await fb.pushPersonalToCloud(true); globalThis.__FAIL = false;
ok(!rr.ok && state.meta.dirtyPersonal === true && S.get(R + "/profiles/alperen").updatedAt === onceki, "7: bölüm yazılamayınca kayıt kuyrukta kaldı, profil belgesine dokunulmadı");
await fb.pushPersonalToCloud(true); await wait();
ok(S.get(B + "alperen__spor").v.history.length === 3 && !state.meta.dirtyPersonal, "7: bir sonraki denemede yazıldı");
// tartı kutusu: kestirme uygulama arka plandayken yazar (dinleyici haber almaz), ekrana dönünce okunmalı
const yediGun = ["20", "21", "22", "23", "24", "25", "26"].map(g => `2026-12-${g} 07:41|81.${g[1]}`).join("\n");
let kutu = null;
fb.registerFirebaseCallbacks({ onScaleInbox: (x) => { kutu = x; } });
S.set(R + "/profiles/alperen", { ...S.get(R + "/profiles/alperen"), w: yediGun });
await olay.visibilitychange(); await wait();
ok(kutu?.w === yediGun, "8: arka planda gelen 7 günlük tartı ekrana dönünce okundu");
const sinir = Number(readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8").match(/size\(\) <= (\d+)/)[1]);
ok(sinir >= yediGun.length * 4, "8: kural 7 günlük tartı metnine izin veriyor (" + yediGun.length + " / " + sinir + ")");
// oyun hamlesi: kendi yazımımız beklerken gelen ortak kayıt kaybolmamalı; dinleyici sussa da sunucudan okunmalı
const fs = await import("./sahte/fs.mjs"), hamle = (h, ts) => ({ v: [{ id: "dortpati", h, updatedAt: ts }], sahip: "ortak", bolum: "oyun", updatedAt: ts });
globalThis.__BEKLEYEN = true; await fs.setDoc({ path: B + "ortak__oyun" }, hamle("3", 500)); await wait(); globalThis.__BEKLEYEN = false;
ok(state.shared.oyun.find(x => x.id === "dortpati")?.h === "3", "9: kendi yazımımız beklerken gelen eş hamlesi işlendi");
S.set(B + "ortak__oyun", hamle("34", 600)); // dinleyiciye haber yok
await fb.oyunTazele();
ok(state.shared.oyun.find(x => x.id === "dortpati")?.h === "34", "10: dinleyici sustuğunda hamle sunucudan okundu");
console.log("yazma:", globalThis.__STATS.writes, "okuma:", globalThis.__STATS.reads);
process.exit();
