// Etkileşimli harita testi: nokta dosyasını okuma, ilçeler, eksik listesiyle eşleme, işaretler, sıralı toplama. Bütün veri uydurmadır.
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/harita_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";
const KOK = new URL("../js/", import.meta.url).href, V = "?v=" + readFileSync(new URL("state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const { state } = await import(KOK + "state.js" + V), m = await import(KOK + "harita-veri.js" + V);
let hata = 0;
const ok = (x, ad) => { console.log(x ? "TAMAM" : "HATA ", ad); if (!x) hata++; };
const bas = "key,name,category,categoryName,group,x,y,area,near,note,photoUrl";
const veri = [bas,
  'game:a-1,"Ali Veli - Deep Red",cards-ornek,Ornek Team,Collectible cards,0,0,,"Orta Mah, Liman",,',
  "game:a-2,Briana Ay - Blue,cards-ornek,Ornek Team,Collectible cards,100,0,,Orta Mah,,",
  "game:s-1,Safe,safes,Safes,Crime,5000,5000,Tepe,,\"Kod 1,2\",https://baska.example/x.jpg",
  "game:s-2,Safe,safes,Safes,Crime,5100,5000,,,,",
  "game:b-1,Ev,house,Houses,Landmarks,10,10,,Leonida,,"].join("\n");
const v = m.kur(veri, m.PAKET.gta6), [a1, a2, s1, s2] = v.nokta, ilce = (p) => v.ilceler[p.d];
ok(v.nokta.length === 4 && s1.not === "Kod 1,2" && !s1.foto, "yalnız toplanacak ve yapılacaklar; tırnaklı alan; yabancı resim adresi alınmaz");
ok(ilce(a1).ad === "Orta Mah" && ilce(a1).bolge === "Liman" && a1.d === a2.d, "şehri yazmayan nokta aynı ilçeye bağlanır");
ok(ilce(s2).ad === "Tepe", "adı olmayan nokta en yakın ilçeye konur");
ok(a1.t.sinif === "topla" && s1.t.sinif === "yap" && s1.t.ad === "Kasalar", "tür sınıfı ve Türkçe adı");
const liste = [{ ad: "Ornek Team Card Set", url: "https://www.powerpyx.com/x", l: [{ id: "p1", ad: "Card 1: Ali Veli (Red)" }, { id: "p2", ad: "Card 2: Brianna Ay (Blue)" }, { id: "p3", ad: "Safe" }] }];
ok(m.esle(v, "K1", liste) === 2 && a1.p.id === "p1" && a2.p.id === "p2" && !s1.p, "kart renk ve küçük yazım farkıyla eşlenir, belirsiz ad eşlenmez");
ok(!m.yapilan(v)(a1), "başta yapılmamış");
state.ps5.kupa.tik = { K1: ["p1"] };
ok(m.yapilan(v)(a1), "eksik listesinde bulunan haritada da yapılmış");
m.isaretle(v, [a2, s1], true);
ok(m.yapilan(v)(a2) && m.yapilan(v)(s1) && state.ps5.kupa.tik.K1.includes("p2"), "haritadaki işaret listeye de yazılır");
m.isaretle(v, [a1, a2], false);
ok(!m.yapilan(v)(a1) && !m.yapilan(v)(a2) && !state.ps5.kupa.tik.K1, "geri alınca ikisinden de düşer");
state.ps5.kupa.harita.gta6 = ["a-1"];
ok(m.tasi(v) === 1 && state.ps5.kupa.tik.K1.includes("p1") && !state.ps5.kupa.harita.gta6.includes("a-1"), "eşleşmeden önce konan işaret listeye taşınır");
delete state.ps5.kupa.tik.K1;
ok(!m.yapilan(v)(a1), "listeden geri alınınca haritadan da düşer");
ok(m.sirala([s2, a2, s1], 0, 0).map(p => p.k).join() === "a-2,s-1,s-2", "sıra hep en yakın olana geçer");
const k = m.kapsam(v, [liste[0], { ad: "All Safe Locations", l: [{ id: "g1", ad: "Kayıp" }], soyledi: 3 }, { ad: "All Bank Jobs", l: [{ id: "b1", ad: "Banka" }] }]);
ok(k.toplam === 7 && k.ortak === 2 && k.ayri === 0 && k.yok === 5 && k.satirlar.find(s => s.ad === "All Safe Locations").okunmayan === 2 && k.listesiz.some(x => x.t.id === "safes" && x.n === 2), "kapsam: ortak, konamayan, okunmayan ve rehberi olmayan tür");
ok(m.paketOyun({ ad: "Grand Theft Auto VI" })?.id === "gta6" && !m.paketOyun({ ad: "Grand Theft Auto V" }), "yalnız haritası olan oyun");
const y = await import(KOK + "harita-yuz.js" + V);
ok(y.satirlarHepsi("gta6").length === 35, "%100 listesi 35 satır");
ok(y.kupaEtiketi("gta6", "safes").k === "yok" && y.kupaEtiketi("gta6", "meditations").k === "hepsi" && y.kupaEtiketi("gta6", "cocaine-flamingos").k === "sayi" && y.kupaEtiketi("gta6", "cards-ornek").k === "sayi" && !y.kupaEtiketi("gta6", "contacts").k, "kupa etiketleri");
const satir = (id) => y.yuzDurum(v, m.yapilan(v)).flatMap(g => g.l).find(x => x.id === id);
state.ps5.kupa.tik = {}; state.ps5.kupa.harita = { gta6: ["a-1", "a-2"] }; v.nokta.forEach(p => { p.p = null; });
ok(satir("kart").deger === 1 && satir("waink").deger === 0, "biten kart seti haritadan sayılır");
y.yuzYaz("gta6", "waink", 40); y.yuzYaz("gta6", "cete", 99); y.yuzYaz("gta6", "narko", "120000");
ok(satir("waink").deger === 40 && satir("cete").deger === 39 && satir("narko").tamam, "elle yazılan sayı, üst sınır");
process.exit(hata ? 1 : 0);
