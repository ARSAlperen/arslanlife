// Para, satın alma ve seyahat kayıtları testi: bütçe ve gezi listeleri iki telefonda kaybolmasın, tek ürünün iadesi
// ötekini kapatmasın, eski fiyat "Al" demesin, açık fatura ayları görünsün, iki kart birbirini ezmesin.
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/para_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";
const J = new URL("../js/", import.meta.url).href;
const V = "?v=" + readFileSync(new URL("state.js", J), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const { state, mergeTrips, mergeButce, butceYaz, todayISO } = await import(J + "state.js" + V);
const fb = await import(J + "firebase.js" + V);
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL") + " " + m); if (!c) process.exitCode = 1; };
const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));

// ---- bütçe ve gezi, sahte bulutla ----
const S = globalThis.__STORE = new Map(); globalThis.__STATS = { writes: 0, reads: 0 };
const R = "rooms/ARSLAN", B = R + "/bolumler/";
S.set(R, { bolumlu: true, updatedAt: 1 }); S.set(R + "/profiles/alperen", { bolumlu: true, updatedAt: 1 });
S.set(B + "ortak__budgets", { v: { Market: 10000, "Eğlence": 2000 }, sahip: "ortak", bolum: "budgets", updatedAt: 100 });
S.set(B + "ortak__trips", { v: [{ id: 1, updatedAt: 1000, title: "T", bookings: [], packing: [], itinerary: [] }], sahip: "ortak", bolum: "trips", updatedAt: 100 });
state.config.firebaseRaw = '{"apiKey":"k","projectId":"p"}'; state.config.profile = "alperen"; state.config.room = "ARSLAN";
await fb.initFirebase(); await wait();
state.shared.budgets = butceYaz(state.shared.budgets, "Market", 15000); await fb.pushSharedToCloud(true); await wait();
ok(S.get(B + "ortak__budgets").v.Market === 15000 && state.shared.budgets.Market === 15000, "1: değişen bütçe bulutta kalıyor");
state.shared.budgets = butceYaz(state.shared.budgets, "Eğlence", 0); await fb.pushSharedToCloud(true); await wait();
ok(!("Eğlence" in S.get(B + "ortak__budgets").v) && !("Eğlence" in state.shared.budgets), "1: silinen bütçe geri gelmiyor");
ok(mergeButce({ Market: 1 }, { Market: 2 }).Market === 2, "1: damgasız eski kayıtta bulut kazanır");
ok(mergeButce(butceYaz({}, "Market", 5, 10), butceYaz({}, "Market", 7, 20)).Market === 7, "1: eşin yeni çizgisi gelir");

const t = state.shared.trips[0];
t.packing.push({ id: 11, text: "A" }); t.updatedAt = 2000;
S.set(B + "ortak__trips", { v: [{ id: 1, updatedAt: 3000, title: "T", packing: [], itinerary: [], bookings: [{ id: 12, title: "B" }] }], sahip: "ortak", bolum: "trips", updatedAt: 200 });
await fb.pushSharedToCloud(true); await wait();
const c = S.get(B + "ortak__trips").v[0];
ok(c.packing.length === 1 && c.bookings.length === 1, "2: iki telefonun eklediği de duruyor");
const eski = { id: 1, updatedAt: 1, packing: [{ id: 11, text: "A" }] }, silen = { id: 1, updatedAt: 2, packing: [], silinen: { 11: 50 } };
ok(mergeTrips([eski], [silen])[0].packing.length === 0 && mergeTrips([silen], [eski])[0].packing.length === 0, "2: silinen madde geri gelmiyor");
ok(mergeTrips([{ ...eski, packing: [{ id: 11, text: "A", u: 60 }] }], [silen])[0].packing.length === 1, "2: geri alınan madde kalıyor");
const isaret = mergeTrips([{ id: 1, updatedAt: 5, packing: [{ id: 11, done: true, u: 5 }] }], [{ id: 1, updatedAt: 9, packing: [{ id: 11, done: false }] }]);
ok(isaret[0].packing[0].done === true, "2: işaret, eşin başka değişikliğiyle silinmiyor");

// ---- iade e-postası ve eski fiyat ----
const ara = await import(J + "satin-ara.js" + V), veri = await import(J + "satin-veri.js" + V);
const siparis = () => ["Kahve makinesi", "Masa lambası"].map((name, i) => ({ id: i + 1, updatedAt: i + 1, name, asama: "iade", iadeSon: "2099-01-05", alim: { siparisNo: "X1" } }));
const dene = (urunler) => { state.shared.priceWatch = siparis(); ara.siparisIsle({ tur: "iade", siparisNo: "X1", urunler }); return state.shared.priceWatch.map(u => u.asama).join(); };
ok(dene([{ ad: "Masa lambası" }]) === "iade,verildi", "3: yalnız adı geçen ürün iade sayılıyor");
ok(dene([]) === "iade,iade", "3: ad yoksa hiçbiri kapanmıyor");
const gunOnce = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const karar = (son) => { veri.F.items["9"] = { currentPrice: 900, son, points: [] }; return veri.karar({ id: 9, asama: "bekle", name: "z", targetPrice: 1000 }).soz; };
ok(karar(gunOnce(1)) === "Al" && karar(gunOnce(60)) === "Eski fiyat", "4: eski fiyat Al demiyor");

// ---- fatura ayları ve kart faturaları ----
const { faturaVadesi } = await import(J + "brifing.js" + V);
ok(faturaVadesi({ id: 1, dueDay: 10, paidMonths: ["2026-09"] }, "2026-12-28")?.ay === "2026-10", "5: açık kalan en eski ay görünüyor");
ok(faturaVadesi({ id: 1, dueDay: 10, paidMonths: [] }, "2026-12-28")?.ay === "2026-12", "5: hiç işaretlemeyende geçmiş yığılmıyor");
ok(faturaVadesi({ id: 1, dueDay: 10, paidMonths: ["2026-11", "2026-12"] }, "2026-12-28")?.ay === "2027-01", "5: ödenmişse gelecek ay");
const { kartFaturasi } = await import(J + "cuzdan.js" + V);
const bir = { dueDay: 5, tutarlar: { "2027-01": 100 } };
ok(kartFaturasi([bir], { gun: "2027-02-07", borc: 300 }) === bir, "6: aynı kartın yeni ayı aynı faturaya");
ok(!kartFaturasi([bir], { gun: "2027-01-18", borc: 300 }) && !kartFaturasi([bir], { gun: "2027-01-05", borc: 300 }), "6: ikinci kart ayrı fatura");
process.exit(process.exitCode || 0);
