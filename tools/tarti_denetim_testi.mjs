// Tartı denetimi: akla yatkın olmayan ölçüm kaydedilmez. Uydurma değerlerle.
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/tarti_denetim_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";

const KOK = new URL("../", import.meta.url), J = new URL("js/", KOK).href;
const V = "?v=" + readFileSync(new URL("js/state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const st = await import(J + "state.js" + V), { state, todayISO } = st;
const belge = globalThis.document;
globalThis.document = new Proxy(function () {}, { get: (t, p) => p === "addEventListener" ? () => {} : p === "hidden" ? false : belge[p] });
const spor = await import(J + "spor.js" + V);
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL") + " " + m); if (!c) process.exitCode = 1; };
const gun = (n) => { const d = new Date(`${todayISO()}T12:00:00`); d.setDate(d.getDate() - n); return d.toLocaleDateString("sv-SE"); };
const kur = () => {
  state.spor.bodyLogs = [4, 3, 2, 1].map(n => ({ date: gun(n), kg: 80 + n * 0.2, fatPct: 20, lbmKg: 64 + n * 0.1, updatedAt: 1 }));
  state.spor.weights = state.spor.bodyLogs.map(x => ({ date: x.date, kg: x.kg, updatedAt: 1 }));
  state.spor.silinenTarti = {}; state.spor.tartiUyari = null;
};
const bugun = () => state.spor.bodyLogs.find(x => x.date === todayISO());
const t = (s) => `${todayISO()} ${s}`;

kur();
let r = spor.recordBodyComposition({ kg: 80, fatPct: 22.5 });
ok(!r.ok && r.supheli && !bugun() && state.spor.tartiUyari?.date === todayISO(), "1: yağ oranı bir günde sıçrayınca kaydedilmez, uyarı çıkar");
ok(spor.getTartiAlerts().length === 1 && spor.tartiUyariHtml().includes("yeniden tartıl"), "1: ana ekran uyarısı ve kart var");
r = spor.recordBodyComposition({ kg: 80, fatPct: 20.6 });
ok(r.ok && bugun().fatPct === 20.6 && !spor.getTartiAlerts().length, "2: yeniden tartı kaydedilir, uyarı kapanır");

kur();
ok(!spor.recordBodyComposition({ kg: 86 }).ok, "3: yalnız kiloda büyük sıçrama da reddedilir");
spor.tartiKabulEt();
ok(bugun()?.kg === 86 && bugun().onayli, "3: 'Doğru, kaydet' ile kaydedilir");
ok(!spor.tartiDenetle() && bugun(), "3: onaylanan ölçüm sonradan kenara alınmaz");

kur();
state.spor.bodyLogs.push({ date: todayISO(), kg: 80, fatPct: 23, lbmKg: 61.6, updatedAt: 2 });
ok(spor.tartiDenetle() && !bugun() && state.spor.tartiUyari, "4: önceden kaydedilmiş şüpheli ölçüm kenara alınır");
let p = spor.recordBodyCompositionBatch({ w: t("07:00|80"), f: t("07:00|0.23") });
ok(p.supheli && !bugun(), "4: kestirme aynı ölçümü yeniden yollayınca geri gelmez");
p = spor.recordBodyCompositionBatch({ w: t("07:00|80") + ";" + t("07:10|80"), f: t("07:00|0.23") + ";" + t("07:10|0.202") });
ok(p.ok && !p.supheli && bugun()?.fatPct === 20.2 && bugun().readings.length === 1, "5: aynı gün ikinci, düzgün tartı alınır (kilo aynı olsa da)");

kur(); state.spor.bodyLogs = state.spor.bodyLogs.slice(-1);
ok(spor.recordBodyComposition({ kg: 90, fatPct: 30 }).ok, "6: karşılaştıracak kayıt azsa denetim yok");
kur(); state.spor.bodyLogs.forEach((x, i) => x.date = gun(60 - i));
ok(spor.recordBodyComposition({ kg: 90, fatPct: 30 }).ok, "7: uzun aradan sonra denetim yok");
process.exit(process.exitCode || 0);
