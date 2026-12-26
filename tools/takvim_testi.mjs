// Takvim testi: tekrarlayan planlar gerçekten bütün ayrıntısıyla yazılıyor, değişiyor, siliniyor ve geri alınıyor mu?
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/takvim_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";
const KOK = new URL("../js/", import.meta.url).href, V = "?v=" + readFileSync(new URL("state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const GercekDate = Date; let an = GercekDate.parse("2026-12-26T17:13:00+03:00");
globalThis.Date = class extends GercekDate { constructor(...a) { super(...(a.length ? a : [an])); } static now() { return an; } };
process.env.TZ = "Europe/Istanbul";
const { state, mergeById } = await import(KOK + "state.js" + V), J = await import(KOK + "jarvis-is.js" + V), T = await import(KOK + "tekrar.js" + V), B = await import(KOK + "brifing.js" + V);
let hata = 0;
const ok = (k, ad) => { console.log(k ? "TAMAM" : "HATA ", ad); if (!k) hata++; };
const canli = () => state.shared.events.filter(e => !e.deleted).sort((a, b) => a.date.localeCompare(b.date));
const yap = async (is, soz = "") => { an += 1000; const r = await J.isleriYap([].concat(is), { soz }); an += 1000; return r.sonuc[0]; };
const geri = () => { an += 1000; J.isGeriAl(state.jarvis.gunluk[0].geri); };
const sifirla = () => { state.shared.events = []; state.shared.seriler = []; state.jarvis.gunluk = []; };
state.config.profile = "alperen"; sifirla();

// Bildirilen hata: tek seferlik ve maç gibi yazılmış eski kayıt da dururken aynı söz yeniden söylenir; model tekrarı unutmuş olsun.
state.shared.events = [{ id: 5, updatedAt: 5, title: "Pilates", date: "2026-12-27", time: "10:00", venue: "", cat: "Maç / Spor", note: "" }];
ok(T.kayitIkon(state.shared.events[0]) === "🧘", "eski kayıtta da pilates stadyum simgesi almaz");
let r = await yap({ is: "plan_ekle", baslik: "Pilates", tur: "Spor dersi", tarih: "2026-12-27", saat: "10:00" }, "Her pazar saat 10 da pilatesim var takvime işle");
ok(r.ok && /her pazar 10:00, Alperen\. İlki yarın/.test(r.metin) && /Süresi ve yeri boş/.test(r.metin), "cevap bütün ayrıntıyı söyler: " + r.metin.replace(/\n/g, " | "));
let l = canli();
ok(l.length === 9 && l.every(e => T.haftaGunu(e.date) === 0 && e.time === "10:00" && e.kime === "Alperen" && e.plan) && l[0].date === "2026-12-27", `önündeki her pazar yazıldı, eskisi ikilenmedi (${l.length})`);
ok(T.tekil(l).length === 1 && T.seriSozu(l[0]) === "her pazar", "listede tek satır, 'her pazar'");
ok(B.gununEtkinlikleri(state.shared, "2027-01-03").length === 1, "gelecek haftanın brifinginde de var");
ok(T.serileriEsle() === 0, "ikinci eşitleme hiçbir şey değiştirmez");
await yap({ is: "etkinlik_tasi", baslik: "pilates", sure: 50, yer: "Studio", kisi: "Elif" });
l = canli(); ok(l.length === 9 && l.every(e => e.sure === 50 && e.venue === "Studio" && e.kisi === "Elif"), "sonradan söylenen ayrıntı bütün haftalara yazılır");
await yap({ is: "etkinlik_tasi", baslik: "Pilates", gun: "2027-01-03", saat: "11:00", kapsam: "tek" });
ok(canli().filter(e => e.time === "11:00").map(e => e.date).join() === "2027-01-03", "tek haftanın saati değişir");
r = await yap({ is: "etkinlik_sil", baslik: "Pilates" });
ok(!r.ok && /hepsi mi/.test(r.metin), "belirsiz silmede sorar");
await yap({ is: "etkinlik_sil", baslik: "Pilates", gun: "2027-01-10", kapsam: "tek" });
ok(canli().length === 8 && !canli().some(e => e.date === "2027-01-10"), "yalnız o gün silinir");
state.shared.events = state.shared.events.filter(e => !e.deleted); T.serileriEsle();
ok(!canli().some(e => e.date === "2027-01-10"), "silinen gün, silme işareti ayıklansa da geri gelmez");
geri(); ok(canli().some(e => e.date === "2027-01-10"), "geri alınca gün döner");
await yap({ is: "etkinlik_sil", baslik: "Pilates", kapsam: "hepsi" }); ok(canli().length === 0, "hepsi silinir");
geri(); l = canli(); ok(l.length === 9 && l.some(e => e.time === "11:00"), "geri alınca hepsi, değişen haftasıyla döner");
an += 40 * 86400000; T.serileriEsle(); l = canli(); ok(l.at(-1).date > "2027-03-25" && l.some(e => e.date === "2026-12-27"), "zaman geçtikçe yeni haftalar eklenir, geçmiş kalır"); an -= 40 * 86400000;

// iki telefon
sifirla(); await yap({ is: "plan_ekle", baslik: "Kurs", tekrar: "haftalik", gunler: [2, 4], saat: "19:00", sure: 60, kime: "Zeynep", yer: "Kızılay", bitis: "2027-01-31" });
const es = JSON.parse(JSON.stringify(state.shared)); es.events = []; const bizim = state.shared; state.shared = es; T.serileriEsle();
ok(JSON.stringify(mergeById(bizim.events, es.events).map(e => e.id).sort()) === JSON.stringify(bizim.events.map(e => e.id).sort()), "iki telefon aynı günleri ikilemez"); state.shared = bizim;
l = canli(); ok(l.length === 10 && l.at(-1).date <= "2027-01-31" && l[0].date === "2026-12-29" && T.seriSozu(l[0]) === "her salı ve perşembe", "iki günlü ve bitişli plan");
geri(); ok(canli().length === 0, "ekleme geri alınır");

sifirla(); await yap({ is: "randevu_ekle", tur: "Doktor", baslik: "Fizik tedavi", kime: "Alperen", saat: "17:00" }, "Her çarşamba 17'de fizik tedavi var");
l = canli(); ok(l.length === 9 && l.every(e => e.randevu?.tur === "Doktor" && T.haftaGunu(e.date) === 3), "düzenli randevu randevu olarak kalır");
sifirla(); await yap({ is: "etkinlik_ekle", baslik: "Konser", tarih: "2026-12-29", saat: "20:00", tur: "Konser" }, "Salı konser var");
ok(canli().length === 1 && !canli()[0].seri && !canli()[0].plan, "tek konser tek kalır");
await yap({ is: "etkinlik_tasi", baslik: "Konser", tekrar: "haftalik", gunler: [2] }); ok(canli().length === 9, "tek kayıt düzenliye çevrilir");
sifirla(); await yap([{ is: "plan_ekle", baslik: "Pilates", tarih: "2026-12-27", saat: "10:00" }, { is: "plan_ekle", baslik: "Kahve", tarih: "2026-12-28", saat: "15:00" }], "her pazar pilates, yarın değil pazartesi kahve");
ok(canli().filter(e => e.title === "Kahve").length === 1, "birden çok kayıtta tahmin edilmez");
// Saati farklı günler: tek plan sayılır
const saatler = () => T.planSozu(T.seriler().filter(s => !s.deleted).sort((a, b) => a.kural.gunler[0] - b.kural.gunler[0]));
sifirla(); const iki = "Her pazar saat 10'da ve perşembe 19'da pilatesim var";
ok(T.eksikGunler([{ is: "plan_ekle", tekrar: "haftalik", gunler: [0] }], iki).join() === "4", "atlanan perşembe fark edilir");
ok(!T.eksikGunler([{ is: "plan_ekle", tekrar: "haftalik", gunler: [0] }, { is: "plan_ekle", tekrar: "haftalik", gunler: [4] }], iki).length, "ikisi de yazıldıysa uyarı yok");
ok(!T.eksikGunler([{ is: "plan_ekle", tekrar: "haftalik", gunler: [0] }, { is: "gorev_ekle", tarih: "2026-12-28" }], "her pazar pilates var, pazartesi de kargoyu ver").length, "başka işin günü eksik sayılmaz");
await yap([{ is: "plan_ekle", baslik: "Pilates", saat: "10:00", tekrar: "haftalik", gunler: [0], sure: 60 }, { is: "plan_ekle", baslik: "Pilates", saat: "19:00", tekrar: "haftalik", gunler: [4] }]);
ok(saatler() === "her pazar 10:00, her perşembe 19:00" && canli().every(e => e.sure === 60), "ikinci gün süreyi ilkinden alır");
r = await yap({ is: "etkinlik_tasi", baslik: "Pilates", yer: "Studio" }); ok(r.ok && canli().every(e => e.venue === "Studio"), "yer bütün günlere yazılır: " + r.metin);
geri(); ok(canli().every(e => !e.venue), "geri alınca ikisinden de çıkar");
r = await yap({ is: "etkinlik_tasi", baslik: "Pilates", saat: "20:00" }); ok(!r.ok && /Hangi günü/.test(r.metin), "saat değişirken hangi gün olduğunu sorar");
await yap({ is: "etkinlik_tasi", baslik: "Pilates", saat: "20:00", hangiGun: 4 }); ok(saatler() === "her pazar 10:00, her perşembe 20:00", "yalnız perşembenin saati değişir");
await yap({ is: "etkinlik_sil", baslik: "Pilates", kapsam: "hepsi", hangiGun: 4 }); ok(saatler() === "her pazar 10:00" && canli().every(e => T.haftaGunu(e.date) === 0), "yalnız perşembeler kalkar");
geri(); await yap({ is: "etkinlik_sil", baslik: "Pilates", kapsam: "hepsi" }); ok(!canli().length, "bırakınca iki gün de kalkar"); geri(); ok(saatler() === "her pazar 10:00, her perşembe 20:00", "geri alınca ikisi de döner");
await yap({ is: "plan_ekle", baslik: "Pilates", saat: "10:00", tekrar: "haftalik", gunler: [0, 2] }); ok(T.seriler().filter(s => !s.deleted).length === 3 && canli().filter(e => e.date === "2026-12-27").length === 1, "yazılı gün ikilenmez, yeni gün eklenir");
sifirla(); await yap({ is: "plan_ekle", baslik: "Kurs", saat: "19:00", tekrar: "haftalik", gunler: [2, 4] }); await yap({ is: "etkinlik_tasi", baslik: "Kurs", saat: "18:00", hangiGun: 4 });
ok(saatler() === "her salı 19:00, her perşembe 18:00", "birlikte yazılan iki günden biri ayrılır"); geri(); ok(saatler() === "her salı ve perşembe 19:00" && canli().length === new Set(canli().map(e => e.date)).size, "geri alınca yeniden tek olur, gün ikilenmez");
const S = (s) => { const t = T.sozdenTekrar(s); return t ? `${t.tekrar}:${t.gunler}` : ""; };
[["Her pazar 10'da", "haftalik:0"], ["her pazartesi ve çarşamba yedide", "haftalik:1,3"], ["salı günleri kurs", "haftalik:2"], ["cumaları dans", "haftalik:5"], ["iki haftada bir cumartesi", "ikihaftada:"], ["hafta içi her gün", "haftaici:"], ["her gün yedide", "gunluk:"], ["her ayın 15'inde", "aylik:"], ["pazar günü pilates var", ""], ["altı ayda bir kontrol", ""], ["cuma konser var", ""]].forEach(([s, b]) => ok(S(s) === b, `söz: ${s} → ${S(s) || "tek sefer"}`));
const say = (k, bas) => { sifirla(); const s = T.seriKaydi(1e12, { title: "x", time: "" }, k, bas); state.shared.seriler = [s]; T.seriEsle(s); return canli().map(e => e.date).join(); };
ok(say(T.kuralKur("ikihaftada", [0]), "2026-12-27") === "2026-12-27,2027-01-10,2027-01-24,2027-02-07,2027-02-21", "iki haftada bir");
ok(say({ tip: "ay", ayGunu: 31 }, "2026-12-31") === "2026-12-31,2027-01-31", "ayın 31'i");
console.log(hata ? `${hata} hata` : "Hepsi tamam"); process.exit(hata ? 1 : 0);
