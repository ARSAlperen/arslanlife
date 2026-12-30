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

// Akış'a söz: yazılan cümle görünür kurala dönüşür
const { sozCoz, gizliMi, tarihBul, yaklasanGezi, geziHaberleri, haftalikSoru } = await import("../js/akis-kural.js");
const KONU = ["Formula 1", "Futbol"];
assert.deepEqual(sozCoz("Daha az siyaset, F1'de yalnız yarış sonucu", KONU).map(k => [k.tur, k.konu]), [["az", "Siyaset"], ["sonuc", "Formula 1"]]);
assert.deepEqual(sozCoz("magazin gösterme; daha çok futbol", KONU).map(k => [k.tur, k.konu]), [["asla", "magazin"], ["cok", "Futbol"]]);
assert.deepEqual(sozCoz("merhaba nasılsın", KONU), []);
const f1 = () => ["Formula 1"], kural = { kurallar: [{ tur: "sonuc", konu: "Formula 1" }], kaynak: { A: -1 } };
assert.equal(gizliMi({ isNews: true, title: "Verstappen yeni kaskını tanıttı", source: "B" }, kural, f1), true);
assert.equal(gizliMi({ isNews: true, title: "Verstappen yarışı kazandı", source: "B" }, kural, f1), false);
assert.equal(gizliMi({ isNews: true, title: "Yarışı kim kazandı", source: "A", sources: ["A"] }, kural, f1), true);
assert.equal(tarihBul("Film 12 Mart'ta gösterime girecek", "2026-12-30"), "2027-03-12");
assert.equal(tarihBul("2 Ocak 2026 günü açıklandı", "2026-12-30"), "");
const gezi = yaklasanGezi([{ destination: "Roma, İtalya", startDate: "2027-01-10", endDate: "2027-01-14" }], "2026-12-30");
assert.equal(geziHaberleri([{ title: "Roma'da müze açıldı" }, { title: "Roma'da toplu taşıma grevi", publishedAt: 0 }, { title: "Romanya seçimi" }], gezi)[0].title, "Roma'da toplu taşıma grevi");
assert.equal(haftalikSoru({ bas: 1, say: { Futbol: 20 } }, 8 * 86400000), "Futbol");

// Uzun video: yazılanlar başta kaldıysa kalanı parça parça istenir
const { eksikParcalar, parcaEkle } = await import("../bildirim/video.js");
const bas10 = { sure: "1:30:00", liste: [{ an: "0:00", ad: "a" }, { an: "9:30", ad: "b" }], deep: "ilk" };
const pl = eksikParcalar(bas10);
assert.equal(pl[0][0], 600);
assert.equal(pl.at(-1)[1], 5400);
assert.ok(pl.length <= 6);
assert.deepEqual(eksikParcalar({ sure: "1:30:00", liste: [{ an: "1:20:00" }] }), []);
assert.deepEqual(eksikParcalar({ sure: "12:00", liste: [] }), []);
assert.equal(parcaEkle(bas10, [600, 1800], { liste: [{ an: "1:00", ad: "c" }] }).liste.at(-1).an, "0:11:00");
assert.equal(parcaEkle(bas10, [600, 1800], { liste: [{ an: "15:00", ad: "c" }] }).liste.at(-1).an, "0:15:00");

// Gazete satırı hareketi: sola sakla, sağa okundu; dikey kaydırma sayılmaz
const { yatayHareket } = await import("../js/akis-hareket.js");
assert.deepEqual([yatayHareket(-100, 5), yatayHareket(100, -10), yatayHareket(60, 0), yatayHareket(100, 90)], ["sakla", "okundu", "", ""]);

console.log("Akış testi geçti.");
