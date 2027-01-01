// Öğünde porsiyon düğmeleri: her öğünde var, yarımşar değişir.
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/porsiyon_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";

const KOK = new URL("../", import.meta.url), J = new URL("js/", KOK).href;
const V = "?v=" + readFileSync(new URL("js/state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const b = await import(J + "beslenme.js" + V);
const ok = (c, msg) => { console.log((c ? "OK  " : "FAIL") + " " + msg); if (!c) process.exitCode = 1; };
const ekle = (m) => b.ogunEkle({ protein: 10, carbs: 20, fat: 4, ...m }, undefined, { sessiz: true });

let m = ekle({ name: "Bir Dilim Ekmek", kcal: 75 });
b.adjustMealQty(m.id, 0.5);
const bul = (id) => b.getDayNutrition().day.meals.find(x => x.id === id);
ok(bul(m.id).qty === 1.5 && bul(m.id).unit === "dilim" && bul(m.id).kcal === 113, "sözle yazılan adet: 1 dilim -> 1,5 dilim");

m = ekle({ name: "2 yumurta, 1 dilim ekmek", kcal: 235, note: "Yumurta 100 g (yaklaşık)" });
b.adjustMealQty(m.id, 0.5);
ok(bul(m.id).unit === "porsiyon" && bul(m.id).kcal === 353 && bul(m.id).note === "Yumurta 100 g (yaklaşık)", "karışık öğün: 1,5 porsiyon, not korunur");

m = ekle({ name: "2 kase mercimek çorbası", kcal: 280, source: "liste", note: "Mercimek çorbası 500 g (yaklaşık)" });
b.adjustMealQty(m.id, -0.5);
ok(bul(m.id).qty === 1.5 && bul(m.id).kcal === 210 && bul(m.id).note === "Mercimek çorbası 375 g (yaklaşık)", "kase yarım azalır, gramaj da");
b.adjustMealQty(m.id, -0.5); b.adjustMealQty(m.id, -0.5); b.adjustMealQty(m.id, -0.5);
ok(bul(m.id).qty === 0.5, "yarımın altına inmez");

m = ekle({ name: "Tavuk", kcal: 300, qty: 200, unit: "g", unitBase: { kcal: 1.5, protein: 0, carbs: 0, fat: 0 } });
b.adjustMealQty(m.id, 0.5);
ok(bul(m.id).unit === "porsiyon" && bul(m.id).kcal === 450, "gramlı kayıt porsiyon sayılır");
process.exit(process.exitCode || 0);
