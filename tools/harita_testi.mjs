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
ok(y.kupaEtiketi("gta6", "safes").k === "yok" && y.kupaEtiketi("gta6", "meditations").k === "hepsi" && y.kupaEtiketi("gta6", "cocaine-flamingos").k === "sayi" && y.kupaEtiketi("gta6", "cards-ornek").k === "sayi" && !y.kupaEtiketi("gta6", "contacts").k && y.kupaEtiketi("gta6", "random-events").k === "yok", "kupa etiketleri");
const satir = (id) => y.yuzDurum(v, m.yapilan(v)).flatMap(g => g.l).find(x => x.id === id);
state.ps5.kupa.tik = {}; state.ps5.kupa.harita = { gta6: ["a-1", "a-2"] }; v.nokta.forEach(p => { p.p = null; });
ok(satir("kart").deger === 1 && satir("waink").deger === 0, "biten kart seti haritadan sayılır");
y.yuzYaz("gta6", "waink", 40); y.yuzYaz("gta6", "cete", 99); y.yuzYaz("gta6", "narko", "120000");
ok(satir("waink").deger === 40 && satir("cete").deger === 39 && satir("narko").tamam, "elle yazılan sayı, üst sınır");
// Drone karavanı ve bilardo masaları (uydurma yarış adlarıyla)
const d = m.kur([bas,
  "game:d-1,Birinci,drone-races,Drone,Stunts and races,0,0,,Orta Mah,,",
  "game:d-2,Ikinci,drone-races,Drone,Stunts and races,900,0,,Orta Mah,,",
  "game:d-3,Ucuncu,drone-races,Drone,Stunts and races,0,900,,Orta Mah,,",
  "game:p-1,Pool - Mavi Bar,pool,Pool,Activities,0,0,,Orta Mah,,",
  "game:p-2,Pool tables,pool,Pool,Activities,3000,0,,Hamlet,,",
  "game:p-3,Pool tables,pool,Pool,Activities,3006,0,,Hamlet,,",
  "game:p-4,Pool tables,pool,Pool,Activities,-3000,0,,Capri,,"].join("\n"), m.PAKET.gta6);
const rl = [{ ad: "All Drone Race Time Trial Locations", l: [{ id: "v1", ad: "Capri", en: "Birinci – Par Time: 1:00 Ikinci – Par Time: 1:10 Ucuncu – Par Time: 1:20" }] },
  { ad: "All Pool Opponent Locations", l: [{ id: "o1", ad: "The Mavi Bar", en: "A > Orta Mah, at The Mavi Bar." }, { id: "o2", ad: "Skeeter", en: "B > Hamlet, at Skeeter bar." }] }];
m.esle(d, "K2", rl); m.esle(d, "K2", rl);
const dr = d.nokta.filter(p => p.t.id === "drone-races"), bl = d.nokta.filter(p => p.t.id === "pool");
ok(dr.length === 1 && dr[0].ad === "Capri" && dr[0].x === -6477 && dr[0].p.id === "v1" && /süresini/.test(dr[0].kosul) && /Ikinci \(1:10\)/.test(dr[0].not), "drone: üç yarış tek karavan, yerinde ve ön koşullu");
ok(bl.length === 3 && bl.filter(p => p.p).map(p => p.ad).join() === "Pool - Mavi Bar,Skeeter" && bl.filter(p => p.kupaDegil).length === 1, "bilardo: rakipli masalar bağlanır, rakipsiz olan kupaya sayılmaz");
m.esle(d, "K2", []);
ok(d.nokta.length === 7 && d.nokta.every(p => p.x === p.x0 && !p.kosul && !p.kupaDegil), "rehber yoksa noktalar kaynaktaki gibi kalır");
// Hazır bağlantı tablosu (uydurma kimlik ve noktalar)
const { BAG } = await import(KOK + "harita-bag.js" + V);
BAG.gta6 += " t1=b-9 t2=yok-1";
const t = m.kur([bas, "game:b-9,Kasa,banks,Banks,Crime,0,0,,Orta Mah,,", "game:b-8,Vezne,banks,Banks,Crime,500,0,,Orta Mah,,"].join("\n"), m.PAKET.gta6);
const tl = [{ ad: "All Bank Jobs Locations", l: [{ id: "t1", ad: "Bambaska Bir Ad" }, { id: "t2", ad: "Kayip" }] }];
m.esle(t, "K3", tl); m.esle(t, "K3", tl);
ok(t.nokta.filter(p => p.p).length === 1 && t.nokta[0].p.id === "t1", "tablodaki parça adı tutmasa da tek noktaya bağlanır");
m.isaretle(t, [t.nokta[0]], true);
ok(state.ps5.kupa.tik.K3?.includes("t1") && !state.ps5.kupa.harita.gta6.includes("b-9"), "tablodan bağlanan noktanın işareti listeye geçer");
// Gizli görevler ve nadir araçlar
const sv = m.kur([bas,
  "game:e-1,Frampton Island Bunker,easter-eggs,Easter eggs,Activities,0,0,,Orta Mah,Approximate position,",
  "game:c-1,Deneme Araci,standout-vehicles,Standout,Cars and travel,100,0,,Orta Mah,,",
  "game:g-1,Benzinlik,gas-stations,Gas,Cars and travel,200,0,,Orta Mah,,"].join("\n"), m.PAKET.gta6, "gta6");
const gorevler = sv.nokta.filter(p => p.t.id === "secret-missions");
ok(gorevler.length > 10 && gorevler.some(p => p.k === "e-1" && /^Gizli görev \d+$/.test(p.ad) && p.sakli), "gizli görevler eklenir, var olan nokta adı saklanarak göreve dönüşür");
ok(sv.nokta.some(p => p.t.id === "side-missions" && /^Yan görev \d+ \(.+\)$/.test(p.ad)) && sv.nokta.some(p => p.t.id === "easter-eggs" && /^Sürpriz \d+$/.test(p.ad)), "yan görev ve sürprizler gelir, adları saklı");
ok(!sv.nokta.some(p => /\b(3612|010317|085355|7304)\b|Code \d/.test(p.not)), "açıklamalarda kasa ve kapı kodu yok");
ok(gorevler.some(p => p.k === "e-1" && /3612/.test(p.goz?.not)) && sv.nokta.filter(p => p.sakli && p.t.id !== "random-events").every(p => p.goz?.ad), "ayrıntı yalnız göz düğmesinin arkasında durur");
ok(sv.nokta.filter(p => p.t.id === "missables").length === 4 && sv.nokta.filter(p => p.t.id === "missables").every(p => p.kacar), "kaçabilecek işler uyarısıyla gelir");
const ol = m.kur([bas, "game:r-1,Couch Trap,random-events,Random events,Activities,0,0,,Orta Mah,,"].join("\n"), m.PAKET.gta6, "gta6").nokta.find(p => p.k === "r-1");
ok(ol.ad === "Rastgele olay" && /Koltuk tuzağı/.test(ol.goz.ad) && ol.goz.not, "rastgele olayın açıklaması göz düğmesinin arkasında");
ok(sv.nokta.some(p => p.k === "c-1" && /Nadir araç/.test(p.not)) && !sv.nokta.some(p => p.k === "g-1"), "nadir araç açıklamalı gelir, benzinlik gelmez");
// İkinci kaynak: yeni kayıtlar eklenir, aynı yerdekiler eklenmez
const ek = { groups: [{ en: "Standout Vehicles", categories: [{ id: 1, en: "Retro" }] }, { en: "Missions & Secrets", categories: [{ id: 2, en: "Easter Eggs" }] }],
  markers: [[10, 1, -100, 170, "Deneme Van", "", "**Location:** Somewhere\n**Access:** Locked\n**Security:** Alarmed\n**Tracker:** None"],
    [11, 1, -138.6667, 166.375, "Ayni Arac", "", ""], [12, 2, -90, 150, "Gizli Sey", "", "Door keypad code: 7304."]] };
const ev = m.kur([bas, "game:c-1,Deneme Araci,standout-vehicles,Standout,Cars and travel,100,0,,Orta Mah,,"].join("\n"), m.PAKET.gta6, "gta6", ek).nokta;
const van = ev.find(p => p.k === "uh:10"), sir = ev.find(p => p.k === "uh:12");
ok(van && /Kilitli\. Alarmlı\./.test(van.not) && !ev.some(p => p.k === "uh:11"), "ikinci kaynaktan araç gelir, aynı yerdeki tekrar gelmez");
ok(sir && /^Sürpriz \d+$/.test(sir.ad) && sir.goz.ad === "Gizli Sey" && !/7304/.test(sir.goz.not), "ikinci kaynağın sürprizi adı saklı ve kodsuz gelir");
// Yalnız il adı yazan nokta komşu ilçenin içinde delik açmaz
const dl = m.kur([bas, "game:a,A,safes,Safes,Crime,0,0,,\"Capri, Capri\",,", "game:b,B,safes,Safes,Crime,200,0,,Mariana County,,", "game:c,C,safes,Safes,Crime,400,0,,\"Capri, Capri\",,"].join("\n"), m.PAKET.gta6);
ok(dl.nokta.every(p => dl.ilceler[p.d].ad === "Capri"), "il adlı nokta içinde durduğu ilçeye yazılır");
// Kendi iğnelerin ve kaçırılabilirler
ok(sv.nokta.some(p => p.t.id === "unique-weapons" && p.kacar) && sv.nokta.some(p => p.t.id === "clothing-pickups"), "bedava silah ve kıyafetler eklenir, kaçırılabilirler işaretli");
const once = sv.nokta.length, ig = m.igneEkle(sv, 10, 20);
m.igneYaz(sv, ig.k, { ad: "Benim yerim", tur: 1 });
ok(sv.nokta.length === once + 1 && ig.ad === "Benim yerim" && ig.t.id === "igne-1" && sv.turler.some(t => t.id === "igne-1"), "iğne eklenir, adı ve simgesi değişir");
m.esle(sv, "K4", []); ok(sv.nokta.includes(ig) && ig.ad === "Benim yerim", "eşlemeden sonra iğne durur");
m.isaretle(sv, [ig], true); m.igneSil(sv, ig.k);
ok(sv.nokta.length === once && !sv.turler.some(t => t.sinif === "igne") && !state.ps5.kupa.harita.gta6.includes(ig.k) && !state.ps5.kupa.igne.gta6.length, "silinen iğne işaretiyle birlikte gider");
process.exit(hata ? 1 : 0);
