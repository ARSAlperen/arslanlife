// Ana ekran ve planlama: etkinlik uyarısının saati, biten taksit, görev okuyucu, saatli kayıtlar, silinen seri.
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/plan_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";

const KOK = new URL("../", import.meta.url), J = new URL("js/", KOK).href;
const V = "?v=" + readFileSync(new URL("js/state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const B = await import(J + "brifing.js" + V), { state } = await import(J + "state.js" + V);
const { gorevOku } = await import(J + "liste.js" + V), T = await import(J + "tekrar.js" + V), C = await import(J + "cop.js" + V);
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL") + " " + m); if (!c) process.exitCode = 1; };

const geceSonu = eval("(" + readFileSync(new URL("bildirim/worker.js", KOK), "utf8").match(/function geceSonu[\s\S]*?\n}\n/)[0] + ")");
const et = (date, time, ek = {}) => ({ id: 1, title: "Randevu", date, time, ...ek });
const uyari = (tarih, events, ek = {}) => B.uyariSirasi(B.uyarilar({ tarih, shared: { events }, spor: {}, ...ek }), "a", tarih, 0);
// Her uyarı, sunucu gece bekletse bile etkinlikten önce ulaşır.
for (const [gun, saat] of [["2027-01-02", "09:00"], ["2027-01-02", "10:15"], ["2027-01-04", "07:00"], ["2027-01-04", "08:15"], ["2027-01-04", "09:00"], ["2027-01-04", "18:00"], ["2027-01-03", "00:30"]]) {
  const l = [B.gunEkle(gun, -1), gun].flatMap(t => uyari(t, [et(gun, saat)])).filter(b => b.kimlik.includes("etkinlik"));
  ok(l.length === 1 && (geceSonu(l[0].an) || l[0].an) < B.brifingAni(gun, saat), `etkinlik ${gun} ${saat}: tek uyarı, zamanında`);
}
const plan = [et("2027-01-04", "18:00", { plan: true, kime: "Zeynep" })];
ok(!uyari("2027-01-04", plan, { ben: "Alperen" }).length && uyari("2027-01-04", plan, { ben: "Zeynep" }).length === 1, "eşin planı yalnız ona");
const taksit = { id: 2, name: "Taksit", dueDay: 15, ilkAy: "2026-03", sonAy: "2026-06", paidMonths: [] };
const odeme = (t) => B.uyarilar({ tarih: t, shared: { bills: [taksit] }, spor: {} }).some(u => u.tur === "odeme");
ok(odeme("2026-06-15") && !odeme("2027-01-15") && !odeme("2026-02-15"), "taksit yalnız süresince hatırlatılır");

const oku = (s) => gorevOku(s, "2026-12-28");
ok(!oku("15.01 vergi öde").saat && !oku("faturayı yatır 12.50").saat, "noktalı sayı saat değil");
ok(oku("toplantı 14.30").saat === "14:30" && oku("saat 12.50 ara").saat === "12:50" && oku("9:05 ara").saat === "09:05" && oku("9.10'da ara").saat === "09:10", "noktalı ve iki noktalı saat");
ok(oku("akşam 8'de ara").saat === "20:00" && oku("sabah 9 da koşu").saat === "09:00" && oku("akşam 8 kişilik yemek").saat === "", "akşam / sabah saati");
ok(oku("5 ocak pasaport").tarih.endsWith("-01-05") && oku("pasaport 12 mart 2030").tarih === "2030-03-12" && oku("31 nisan deneme").metin === "31 nisan deneme", "gün ve ay adı");

const s = { gorev: { "2027-01-04": [{ id: 3, text: "Ara", saat: "09:00", assignee: "Zeynep" }, { id: 4, text: "Bitti", saat: "10:00", done: true }] } };
ok(B.saatliKayitlar(s, { profil: "zeynep", ad: "Zeynep", gunler: ["2027-01-04"] }).map(x => x.id).join() === "g3", "saatli görev atanana");
ok(B.bitenSaatliler(s, "zeynep", ["2027-01-04"]).join() === "hatirla-zeynep-g4-2027-01-04", "biten saatli görev sıradan çıkar");

state.shared.seriler = []; state.shared.events = [];
const bugun = new Date().toISOString().slice(0, 10);
const seri = T.seriKaydi(Date.now(), { title: "Ders", time: "10:00" }, { tip: "hafta", gunler: [0, 1, 2, 3, 4, 5, 6] }, bugun, B.gunEkle(bugun, 10));
state.shared.seriler.push(seri); T.seriEsle(seri);
const say = () => state.shared.events.filter(e => !e.deleted).length, ilk = say();
Object.assign(seri, { deleted: true, updatedAt: Date.now() + 1 }); T.seriEsle(seri);
const html = C.copHtml();
ok(ilk > 1 && say() === 0 && (html.match(/Ders/g) || []).length === 1, "silinen seri çöpte tek satır");
await new Promise(r => setTimeout(r, 5));
C.copGeri(0); T.serileriEsle();
ok(say() === ilk && !seri.deleted, "seri bütün günleriyle geri gelir ve kalır");
process.exit(process.exitCode || 0);
