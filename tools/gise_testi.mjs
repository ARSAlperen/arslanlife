// Gişe testi: puan, sebep cümlesi, iki kişilik fiyat, iade günü, gece planı, koçan defteri ve eski uydurma saat.
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/gise_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";
const KOK = new URL("../js/", import.meta.url).href, V_ = "?v=" + readFileSync(new URL("state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
process.env.TZ = "Europe/Istanbul";
const GercekDate = Date; let an = GercekDate.parse("2026-12-27T17:00:00+03:00");
globalThis.Date = class extends GercekDate { constructor(...a) { super(...(a.length ? a : [an])); } static now() { return an; } };
const { state } = await import(KOK + "state.js" + V_), G = await import(KOK + "gise-veri.js" + V_), N = await import(KOK + "gise-gece.js" + V_), U = await import(KOK + "gise-uzak.js" + V_), S = await import(KOK + "gise-sor.js" + V_);
let hata = 0;
const ok = (k, ad) => { console.log(k ? "TAMAM" : "HATA ", ad); if (!k) hata++; };
const ses = (a, f = 500, d = "var", ek = {}) => ({ an: a, mekan: "Deneme Sahnesi", s: [["Satıcı", f, d, "https://ornek.invalid"]], ...ek });
const kur = (l) => { G.isle({ t: 1, l: l.map(x => ({ tur: "tiyatro", ilk: "2026-12-01", ...x })) }); G.zevkSifirla(); };
state.config.profile = "alperen"; state.shared.events = []; state.shared.gise = []; state.shared.kocan = [];

kur([
  { id: "a", ad: "Birinci Oyun", tarz: ["komedi"], seans: [ses("2026-12-26T20:00"), ses("2026-12-30T20:00", 400)] },
  { id: "b", ad: "İkinci Oyun", tarz: ["dram"], kurum: "dob", tur: "opera", seans: [ses("2027-01-20T20:00", 100, "yakinda", { sat: "2026-12-28T10:30" })] },
  { id: "c", ad: "Üçüncü Konser", tur: "konser", kisi: ["Deneme Grubu"], seans: [ses("2027-01-05T21:00", 900, "var", { kat: [["Ucuz", 700, 100, 100, 50], ["Orta", 900, 100, 40, 60]] })] },
  { id: "d", ad: "Dördüncü Oyun", seans: [ses("2027-01-02T20:00", 300, "yok")] },
  { id: "e", ad: "Beşinci Gösteri, son turne", tur: "gosteri", seans: [ses("2027-01-08", 250)] },
  { id: "f", ad: "Geçmiş Oyun", seans: [ses("2026-12-20T20:00")] }
]);
ok(G.etkinlik("a").seans.length === 1 && !G.etkinlik("f"), "geçen geceler listeden düşer");
ok(G.dolu(G.etkinlik("d").seans[0]) && !G.sizeGore().some(o => o.x.id === "d"), "dolu gece önerilmez");
ok(G.acilislar().map(o => o.x.id).join() === "b", "satışı açılacaklar yalnız sitede yazan saatle");
let f = G.ikiKisi(G.etkinlik("c").seans[0]);
ok(f.tutar === 1920 && f.hizmet === 60, "iki kişinin fiyatı hizmet bedeliyle");
ok(/en ucuz yerler dolmuş/i.test(G.neden(G.etkinlik("c")).hayir), "dolan ucuz grup sebep cümlesinde");
ok(G.iadeAn(G.etkinlik("b"), "2027-01-20T20:00") === "2027-01-18T20:00" && G.iadeAn(G.etkinlik("a"), "2026-12-30T20:00") === "", "iade günü bilinen kuraldan, bilinmeyende boş");
ok(G.kapananlar().map(o => o.x.id).join() === "e", "kapanmadan gör yalnız dayanağı olanı alır");
ok(/henüz az biliyorum/.test(G.neden(G.etkinlik("a")).evet), "iz yokken tahmin olduğunu söyler");
an = GercekDate.parse("2026-12-28T10:31:00+03:00");
kur([{ id: "b", ad: "İkinci Oyun", seans: [ses("2027-01-20T20:00", 100, "yakinda", { sat: "2026-12-28T10:30" })] }]);
ok(G.alinir(G.etkinlik("b").seans[0]) && !G.acilislar().length, "satış saati gelince yeni tarama beklenmeden satışta");
an = GercekDate.parse("2026-12-27T17:00:00+03:00");

// İki kişinin zevki ayrı tutulur.
const uclu = [1, 2, 3].map(i => ({ id: `k${i}`, ad: `Komedi ${i}`, tarz: ["komedi"], seans: [ses("2027-01-1" + i + "T20:00", 200 * i)] }));
kur([...uclu, { id: "y", ad: "Yeni Komedi", tarz: ["komedi"], seans: [ses("2027-01-15T20:00")] }, { id: "k", ad: "Büyük Konser", tur: "konser", kisi: ["Deneme Grubu"], seans: [ses("2027-01-16T21:00")] }]);
uclu.forEach(x => G.giseYaz({ id: `oy-alperen-${x.id}`, tip: "oy", g: x.id, kim: "alperen", v: -1, tarz: ["komedi"], tur: "tiyatro" }));
let u = G.uyum(G.etkinlik("y"));
ok(u.alperen.p < 0.4 && u.zeynep.p >= 0.5, "birinin geçtiği tür yalnız onun puanını düşürür");
ok(/3 kez geçtin/.test(G.neden(G.etkinlik("y")).hayir), "neden uymaz: sayısı gerçek oydan");
S.pesineDus("Deneme Grubu", "zeynep");
u = G.uyum(G.etkinlik("k"));
ok(u.zeynep.p > 0.9 && u.alperen.p < 0.6 && /Zeynep için takipte/.test(G.neden(G.etkinlik("k")).evet), "eşinin takip ettiği ad onun adıyla söylenir");
let r = await S.uygunBul({ butce: 700 });
ok(r.secim.length === 1 && r.secim[0].x.id === "k1", "bütçe iki kişilik hesaplanır: " + r.metin.slice(0, 70));
r = await S.uygunBul({ butce: 100 });
ok(/altında ikinize yer yok/.test(r.metin) && r.secim.length <= 1, "bütçeye uyan yoksa uydurmaz, en yakınını söyler");

// Gecenin planı.
const ev = { id: 11, title: "Birinci Oyun", date: "2026-12-30", time: "20:00", venue: "Deneme Sahnesi", cat: "Tiyatro", biletli: true, updatedAt: 1 };
let p = N.planKur(ev, 30), sirali = p.l.every((x, i) => !i || x.s >= p.l[i - 1].s);
ok(sirali && p.l.at(-2).s === 1200 && !p.uyari, "plan sırayla ve perdeden geriye");
ok(N.planKur({ ...ev, time: "" }) === null, "saati belli olmayan gecede plan kurulmaz");
ok(/kaçırırsınız/.test(N.planKur({ ...ev, gecikme: 150 }, 30).uyari), "büyük gecikmede uyarır");
ok(N.sorular({ id: 11, tur: "tiyatro" }).length === 3 && new Set(N.sorular({ id: 12, tur: "spor" })).size === 3, "dönüş yolu için üç ayrı soru");

// Koçan: yalnız biletli ve bitmiş geceler.
state.shared.events = [{ ...ev, id: 21, date: "2026-12-20" }, { ...ev, id: 22 }, { id: 23, title: "Bir toplantı", date: "2026-12-20", time: "10:00", cat: "Buluşma", updatedAt: 1 }];
ok(N.kocanIsle() && N.geceler().map(k => k.ev).join() === "21", "biten biletli gece deftere geçer, ötekiler geçmez");
ok(!N.kocanIsle(), "ikinci kez yazılmaz");
state.shared.kocan[0].deleted = true;
ok(!N.kocanIsle() && !N.geceler().length, "çıkarılan gece geri gelmez");

const m = U.macEvre({ an: GercekDate.parse("2027-01-17T19:00:00+03:00") });
ok(m.map(x => x.gun).join() === "2027-01-11,2027-01-12,2027-01-13", "maç satış evreleri 6, 5 ve 4 gün önce");
const kaynak = ["etkinlik.js", "aksam.js", "disari.js", "gise.js", "gise-gece.js", "gise-veri.js"].map(d => readFileSync(new URL(d, KOK), "utf8")).join("\n");
ok(!/(time|saat)\s*(\|\||\?\?)\s*["'`]20[:.]00/.test(kaynak), "bilinmeyen saatin yerine 20.00 yazılmaz");
// Türkiye araması: Ankara dışı şehriyle gelir, listede duran gece ikilenmez.
kur([{ id: "a", ad: "Birinci Oyun", seans: [ses("2027-01-10T20:00")] }]);
G.trIsle({ l: [["Koro Istanbul", "2027-01-16", "İstanbul", "", "/istanbul/koro-istanbul-16-ocak-2027", 0], ["Birinci Oyun", "2027-01-10T20:00", "Ankara", "Salon", "x1", 0], ["Eski Koro", "2026-01-01", "İzmir", "", "x2", 0]] });
let t = G.trBul("koro istanbul");
ok(t.length === 1 && t[0].sehir === "İstanbul" && t[0].url === "https://bilettakvimi.com/istanbul/koro-istanbul-16-ocak-2027", "Ankara dışındaki konser şehri ve adresiyle bulunur");
ok(!G.trBul("birinci oyun").length && !G.trBul("eski koro").length, "Ankara listesindeki ve geçmiş gece ikinci kez gelmez");
G.TR.okundu = Date.now();
r = await S.uygunBul({ soz: "Koro İstanbul" });
ok(/İstanbul/.test(r.metin) && /Ankara'ya gelince haber/.test(r.metin), "JARVIS Ankara dışını söyler ve beklemeyi önerir");
S.pesineDus("Koro İstanbul", "", "ankara");
ok(state.shared.gise.some(x => x.tip === "takip" && x.yer === "ankara"), "Ankara'ya gelince bekleme kaydedilir");
console.log(hata ? `${hata} hata` : "Hepsi tamam");
process.exit(hata ? 1 : 0);
