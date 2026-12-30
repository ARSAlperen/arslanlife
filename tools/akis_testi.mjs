// "Yeni haber hep görünsün": bu hata bir kez yaşandı (yeni haber 325 kartın en sonuna düşüyordu), geri gelmesin.
import assert from "node:assert/strict";
import { bosDurum, gelisYaz, oturumBak, yeniMi, sirayiSurdur, zamanSirasi, oneAlinacak, payKes, EK_TAVAN, OTURUM_ARASI, baskiKimligi, baskiSec, ilgiliBul } from "../js/akis-sira.js";

const DK = 60000, SAAT = 3600000;
const kart = (id, saat, onem = 5) => ({ id, publishedAt: saat * SAAT, onem, isNews: true });
let t = 1000 * SAAT;

// İlk kullanım: hiçbir şey "yeni" değil
const d = bosDurum(null);
oturumBak(d, t); gelisYaz(d, ["a", "b", "c"], t); d.son = d.etkin = t;
assert.equal(["a", "b", "c"].filter(id => yeniMi(d, id)).length, 0);

// Sonradan gelen haber, uzun aradan sonra yeni sayılır; kısa aradan sonra oturum sürer
assert.equal(oturumBak(d, t + DK), false);
t += OTURUM_ARASI + DK;
assert.equal(oturumBak(d, t), true);
gelisYaz(d, ["a", "b", "c", "x"], t);
assert.deepEqual(["a", "b", "c", "x"].filter(id => yeniMi(d, id)), ["x"]);
// Arka planda inip hiç gösterilmeyen haber bir sonraki oturumda da yeni kalır
t += OTURUM_ARASI + DK;
oturumBak(d, t);
assert.equal(yeniMi(d, "x"), true);

// Sekme: görülmemişler zamana göre, görülenler altta
const gorulen = new Set(["a", "b"]);
const liste = [kart("a", 1), kart("b", 2), kart("c", 3), kart("x", 9)];
assert.deepEqual(zamanSirasi(liste, gorulen).map(c => c.id), ["x", "c", "b", "a"]);

// Okurken gelen haber bulunulan kartın hemen ardına girer, sona değil
const onceki = ["c", "b", "a"];
assert.deepEqual(sirayiSurdur(onceki, ["x", "c", "b", "a"], "c", new Set(["c"])), ["c", "x", "b", "a"]);
// Geri kaydırınca daha önce geçilen kartlar yer değiştirmez
assert.deepEqual(sirayiSurdur(["a", "b", "c", "d"], ["x", "a", "b", "c", "d"], "a", new Set(["a", "b", "c"])), ["a", "b", "c", "x", "d"]);
// Yeni oturum (önceki sıra yok): en yeni en üstte
assert.deepEqual(sirayiSurdur([], ["x", "c"], "", new Set()), ["x", "c"]);

// "Sana özel": yeni ve değerli olan öne, önem sırasıyla
const one = oneAlinacak([kart("p", 1, 7), kart("q", 2, 9), kart("r", 3, 4), kart("s", 4, 9)], { yeni: (id) => id !== "s", gorulen: new Set(), onem: (c) => c.onem, degerli: (c) => c.onem >= 6.5 });
assert.deepEqual(one.map(c => c.id), ["q", "p"]);

// Günün payı dolduktan sonra yeni çok önemli haber yine gelir, sıradanı gelmez, tavan aşılmaz
const elli = { sinir: 3, gorulen: ["1", "2", "3"] };
const hepsi = ["1", "2", "3", "4"].map(id => kart(id, +id)).concat(kart("acil", 9, 9));
const gecer = (c) => c.onem >= 8;
let pay = payKes(hepsi, elli, gecer);
assert.deepEqual(pay.cards.map(c => c.id), ["1", "2", "3", "acil"]);
assert.equal(pay.kalan, 1);
assert.deepEqual(payKes(hepsi, elli, gecer).cards.map(c => c.id), pay.cards.map(c => c.id));
elli.gorulen.push("acil"); // okunduktan sonra pay bir kart daha açmaz
assert.deepEqual(payKes(hepsi, elli, gecer).cards.map(c => c.id), ["1", "2", "3", "acil"]);
const cok = Array.from({ length: 30 }, (_, i) => kart(`z${i}`, i, 9));
assert.equal(payKes(cok, { sinir: 0, gorulen: [] }, gecer).cards.length, EK_TAVAN);

// Gazete: 05:00-17:00 sabah baskısı, gece yarısından sonrası önceki akşamın
assert.equal(baskiKimligi(new Date(2026, 11, 30, 9).getTime()), "2026-12-30-sabah");
assert.equal(baskiKimligi(new Date(2026, 11, 30, 18).getTime()), "2026-12-30-aksam");
assert.equal(baskiKimligi(new Date(2026, 11, 31, 2).getTime()), "2026-12-30-aksam");
const havuz = Array.from({ length: 30 }, (_, i) => ({ id: `h${i}`, category: i < 20 ? "dunya" : "spor", publishedAt: t, puan: 30 - i }));
const baski = baskiSec(havuz, { puan: (c) => c.puan, simdi: t });
assert.equal(baski.length, 15);
assert.equal(baski.filter(c => c.category === "spor").length, 4);
assert.equal(baski.filter(c => c.category === "dunya").length, 11); // tür tavanı dolunca boş yer en iyilerle tamamlanır

// Olay dosyası: aynı konunun haberleri bir araya gelir, ilgisizler girmez
const bk = (id, title, saat = 1) => ({ id, title, publishedAt: saat });
const kuba = [bk("a", "Trump Küba ile görüşmeler iyi gidiyor dedi"), bk("b", "Küba görüşmeleri için Trump'tan yeni açıklama", 3), bk("c", "Merkez Bankası faiz kararını açıkladı"), bk("d", "Küba'da turizm sezonu açıldı")];
assert.deepEqual(ilgiliBul(kuba[0], kuba).map(c => c.id), ["b"]);

console.log("Akış testi geçti.");
