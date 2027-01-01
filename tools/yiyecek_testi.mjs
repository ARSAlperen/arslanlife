// Kaynaklı yiyecek listesi, göz kararı ölçüler ve düzeltmelerin hatırlanması.
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/yiyecek_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";

const KOK = new URL("../", import.meta.url), J = new URL("js/", KOK).href;
const V = "?v=" + readFileSync(new URL("js/state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const m = await import(J + "mikro.js" + V), { LISTE } = await import(J + "yiyecek-listesi.js" + V);
const ok = (c, msg) => { console.log((c ? "OK  " : "FAIL") + " " + msg); if (!c) process.exitCode = 1; };
const t = (yazi, kcal, msg = yazi) => { const r = m.listeTahmin(yazi); ok(r && Math.abs(r.kcal - kcal) <= 3, `${msg}: ${r ? r.kcal : "listede değil"} (beklenen ${kcal})`); };
const yok = (yazi) => ok(m.listeTahmin(yazi) === null, `${yazi}: yapay zekâya bırakılır`);

// Her satır tam ve kalorisi makrolarıyla kabaca uyumlu.
const bozuk = LISTE.filter(s => { const [kel, ad, por, adet, makro, k] = s.split("|"), [c, p, kh, y] = (makro || "").split(" ").map(Number); return !(kel && ad && +por > 0 && +adet >= 0 && "utky".includes(k) && [c, p, kh, y].every(n => n >= 0) && c <= 900 && p + kh + y <= 101); });
ok(!bozuk.length, `liste satırları tam (${LISTE.length}) ${bozuk.slice(0, 3)}`);
const kelimeler = LISTE.flatMap(s => s.split("|")[0].split(","));
ok(new Set(kelimeler).size === kelimeler.length, "aynı kelime iki satırda yok");
// Her satır kendi adıyla bulunur.
const bulunmayan = LISTE.flatMap(s => { const [kel, ad] = s.split("|"); return kel.split(",").filter(k => !m.listeTahmin(k)?.not.startsWith(`${ad} `)); });
ok(!bulunmayan.length, `her besin kendi kelimesiyle bulunur ${bulunmayan.join("; ")}`);

t("Ankara simidi", 220);
t("1 ankara simidi", 220);
t("yarım simit", 110);
t("7 tane zeytin", 45);
t("8 dilim sucuk", 280);
t("Sucuk (8 dilim)", 280);
t("sucuk 8 dilim", 280);
t("1 kibrit kutusu beyaz peynir", 80);
t("kibrit kutusu kadar peynir", 80);
t("iki kibrit kutusu peynir", 159);
t("iskambil destesi kadar tavuk göğsü", 149);
t("1 avuç badem", 145);
t("bir yumruk pirinç pilavı", 195);
t("ceviz kadar tereyağı", 179);
t("2 yumurta, 1 dilim ekmek", 235);
t("1 çay bardağı süt", 61);
ok(m.listeTahmin("2 ankara simidi").qty === 2 && m.listeTahmin("2 ankara simidi").unit === "adet", "adet düğmesi için miktar döner");
ok(m.listeTahmin("ankara simidi").not.includes("60 g"), "notta gramaj yazar");
["tavuk sote", "peynirli omlet", "kıymalı börek yağlı", "az yağlı bir şey", "simitli sandviç", "kabak tatlısı", "kolay tarif", "anneannemin keki"].forEach(yok);
ok(m.yerelTahmin("kibrit kutusu kadar peynir").kcal === 80, "yapay zekâ yokken de ölçü anlaşılır");
ok(m.lokmaTahmin("kibrit kutusu kadar peynir").kcal === 80, "tek ısırıkta ölçü anlaşılır");
ok(m.listeBasvuru("ankara simidi ve tavuk sote").includes("Ankara simidi: 100 g = 367"), "yapay zekâya başvuru değerleri gider");

const gunler = { "2027-01-01": { meals: [{ duzeltme: { ad: "ankara simidi", kcal: 250, ts: 1 } }, { duzeltme: { ad: "ankara simidi", kcal: 240, ts: 2 } }] } };
ok(m.ogunDuzeltmeleri(gunler).get(m.duzeltmeAnahtari("Ankara  Simidi")).kcal === 240, "en son düzeltme kazanır");
