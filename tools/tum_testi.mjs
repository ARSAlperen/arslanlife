// Tüm vücut planı testi: gün sırası, kapalı üst vücut, korunan bölge, adım hedefi, küçük kilo adımları ve öteki programa etkisi yok mu?
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/tum_testi.mjs   (Rakamlar uydurmadır.)
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";
const KOK = new URL("../js/", import.meta.url).href, V = "?v=" + readFileSync(new URL("state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const GercekDate = Date; let an = GercekDate.parse("2027-02-01T12:00:00+03:00");
globalThis.Date = class extends GercekDate { constructor(...a) { super(...(a.length ? a : [an])); } static now() { return an; } };
process.env.TZ = "Europe/Istanbul";
const al = (ad) => import(KOK + ad + ".js" + V);
const { state, todayISO } = await al("state"), A = await al("antrenor"), P = await al("program"), T = await al("tum-program"), V2 = await al("tum-vucut"), B = await al("beslenme"), K = await al("koc"), U = await al("vucut"), S = await al("spor");
let hata = 0;
const ok = (k, ad) => { console.log(k ? "TAMAM" : "HATA ", ad); if (!k) hata++; };
const gunIleri = (n) => { an += n * 86400000; };
const adlar = (p) => p.blocks.flatMap(b => b.items.map(i => i.name));
const setSay = (p) => p.blocks.reduce((t, b) => t + b.items.reduce((s, i) => s + i.sets.length, 0), 0);
const UST = /pulldown|chest press|row|rotation|pushdown|biceps/i;
const yap = (kg = 20) => {
  const p = P.getGunProgrami();
  p.blocks.forEach(b => b.items.forEach(it => { it.sets = it.sets.map(() => ({ kg: String(kg), reps: "10", done: true })); }));
  state.spor.history.unshift({ id: an, date: todayISO(), type: "G", title: p.title, durationMin: 45, blocks: p.blocks, planGun: p.gun });
  return p;
};
state.config.profile = "zeynep";

// Kurulmadan önce
ok(!V2.isTum() && B.getProfileGoal().hafif, "kurulmadan önce hafif düzen aynen durur");
T.tumKurAc();
for (const [k, v] of Object.entries({ boy: "168", yas: "30", kilo: "80", hedef: "40" })) T.tumYaz(k, v);
T.tumKur();
ok(!V2.isTum(), "sağlıksız düşük hedef kabul edilmez");
T.tumYaz("hedef", "68"); T.tumSec("koru", "omuz"); T.tumKur();
ok(V2.isTum() && V2.ustAcik() && V2.korunan().includes("omuz") && !B.getProfileGoal().hafif && B.getProfileGoal().nazik, "kurulum planı açar, üst vücut açık başlar");
T.tumUst(false);

// Gün sırası ve ilk gün
let p = P.getGunProgrami();
ok(p.gun === "A" && ["A", "B", "C"].every(g => !adlar(P.getGunProgrami(g)).some(n => UST.test(n))), "üst vücut kapalıyken hiçbir günde üst vücut hareketi yok");
T.tumUst(true); p = P.getGunProgrami();
ok(["A", "B", "C"].every(g => P.getGunProgrami(g).dk >= 48), "ilk antrenman da 50 dakika civarı: " + p.dk);
T.tumUst(false);
ok(yap().gun === "A" && P.getGunProgrami().rest, "çalışılan gün dinlenme önerilir");
gunIleri(2); ok(yap().gun === "B", "sonra B");
gunIleri(5); ok(yap().gun === "C", "beş gün ara verilse de C'den devam");
gunIleri(2); ok(P.getGunProgrami().gun === "A", "sonra yine A");
T.tumUst(true);
const abc = ["A", "B", "C"].map(g => P.getGunProgrami(g));
ok(abc.every(x => adlar(x).some(n => UST.test(n))), "açılınca üst vücut her güne girer");
ok(abc.every(x => adlar(x).every(n => !V2.riskNotu(n))), "programda korunan bölgeyi zorlayan hareket yok");
ok(Object.values(V2.H).every(x => x.alts.every(n => !V2.riskNotu(n))), "yedek hareketlerde de yok");
ok(["Overhead Press", "Dips", "Upright Row", "Barbell Back Squat", "Behind-the-Neck Pulldown", "INCLINE BENCH PRESS"].every(n => V2.riskNotu(n)), "elle yazılan riskli hareket uyarılır");
ok(abc.every(x => x.dk <= 63), "günler bir saate sığar: " + abc.map(x => `${x.gun} ${setSay(x)} set ${x.dk} dk`).join(", "));
const harita = Object.fromEntries(A.getMuscleMap().map(m => [m.muscle, m]));
ok(["kalça", "ön bacak", "arka bacak", "sırt"].every(m => harita[m]), "kas haritasında bacak ve kalça var");
ok(Object.values(V2.H).every(x => A.muscleOf(x) === x.muscle && A.muscleOf({ name: x.name }) === x.muscle), "her hareket doğru kasa sayılır, adından da: " + Object.values(V2.H).filter(x => A.muscleOf({ name: x.name }) !== x.muscle).map(x => x.name));
ok(Object.values(V2.H).every(x => K.getFormCue(x.name)), "her hareketin kısa tarifi var: " + Object.values(V2.H).filter(x => !K.getFormCue(x.name)).map(x => x.name));

// Tam program elli dakika civarıdır
{
  const yedek = [an, state.spor.history];
  state.spor.history = [];
  for (let i = 0; i < 9; i++) { yap(20 + i); gunIleri(i % 3 === 2 ? 3 : 2); }
  const tam = ["A", "B", "C"].map(g => P.getGunProgrami(g)), kapali = (T.tumUst(false), ["A", "B", "C"].map(g => P.getGunProgrami(g)));
  T.tumUst(true);
  ok(tam.every(x => x.dk >= 46 && x.dk <= 56), "üst vücut açıkken gün 50 dakika civarı: " + tam.map(x => `${x.gun} ${setSay(x)} set ${x.dk} dk`).join(", "));
  ok(kapali.every(x => x.dk >= 30 && x.dk <= 42), "kapalıyken 35 dakika civarı: " + kapali.map(x => `${x.gun} ${setSay(x)} set ${x.dk} dk`).join(", "));
  const m = A.getMuscleMap();
  ok(m.every(x => x.status !== "fazla"), "haftalık set aşırıya kaçmaz: " + m.map(x => `${x.muscle} ${x.sets}`).join(", "));
  [an, state.spor.history] = yedek;
}

// Aradan sonra kolay başlar
const ex = P.getGunProgrami("A").blocks[0].items[0], once = A.getOverloadSuggestion(ex);
gunIleri(12);
const sonra = A.getOverloadSuggestion(P.getGunProgrami("A").blocks[0].items[0]);
ok(once.nextKg > 20 && sonra.nextKg < 20, `uzun aradan sonra kilo düşer (${once?.nextKg}, ${sonra?.nextKg})`);
ok(!/kaçır|eksik|geride/i.test(P.getGunProgrami().reason + P.getHaftaRaporu(0).tekSey) && !P.getHaftaRaporu(0).eksik.length, "ara verince suçlayan söz yok: " + P.getHaftaRaporu(0).tekSey);

// Elle seçilen riskli hareket programa yerleşmez; bölge kuralı planı değiştirir
for (let i = 0; i < 3; i++) state.spor.history.unshift({ id: an + i, date: todayISO(), type: "G", planGun: "A", blocks: [{ items: [{ id: "t_lat", name: "Behind-the-Neck Pulldown", sets: [{ kg: "20", reps: "10", done: true }] }] }] });
ok(!["A", "B", "C"].some(g => adlar(P.getGunProgrami(g)).some(n => V2.riskNotu(n))), "elle yapılan riskli hareket alışkanlık olmaz");
T.tumKoru("diz");
ok(["A", "B", "C"].every(g => { const l = adlar(P.getGunProgrami(g)); return l.length >= 2 && !l.some(n => /leg press|squat|leg extension/i.test(n)); }), "diz korununca dizi zorlayanlar çıkar, gün boş kalmaz");
T.tumKoru("diz");

// Beslenme ve kilo
const plan = B.calcProfileNutritionPlan(null, B.getProfileGoal());
ok(plan.kcal >= plan.tdee - 505 && plan.kcal < plan.tdee && plan.protein === 119, `açık en çok 500, protein hedef kiloya göre (${plan.kcal}/${plan.tdee}, ${plan.protein} g)`);
ok(B.calcProfileNutritionPlan(null, { ...B.getProfileGoal(), kcalAyar: -400 }).kcal >= plan.tdee - 505, "elle ayar da 500 sınırını geçmez");
const pg = B.getProfileGoal();
ok(B.sonrakiAdim(pg, 80).kg === 77 && B.sonrakiAdim(pg, 76.8).kg === 74 && B.sonrakiAdim(pg, 76.8).gecilen === 1 && B.sonrakiAdim(pg, 68).bitti, "kilo üçer kiloluk adımlarla ilerler");
const gunL = (n, kg) => ({ date: new Date(an - n * 86400000).toISOString().slice(0, 10), effKg: kg });
const artan = U.nazikCumle([gunL(10, 79), gunL(5, 79.6), gunL(0, 80.4)], pg);
ok(!/uyari|yağ|68/.test(artan) && /77/.test(artan), "artışta uyarı ve toplam hedef yok: " + artan.replace(/<[^>]+>/g, ""));

// Adım
T.adimEkle(4000, "2027-02-10"); T.adimEkle(5000, "2027-02-11");
ok(/İlk hedefin/.test(T.adimEkle(4500, "2027-02-12")) && state.spor.coach.adimHedef.hedef === 5500, "ilk hedef kendi ortalaması artı bin");
an = GercekDate.parse("2027-02-27T12:00:00+03:00");
let m = ""; for (let d = 20; d <= 27; d++) m = T.adimEkle(5600, `2027-02-${d}`) || m;
ok(state.spor.coach.adimHedef.hedef === 6500, "iki hafta tutunca bin artar");

// Ekranlar
const kutu = { innerHTML: "", classList: { contains: () => false }, querySelectorAll: () => [], contains: () => false }, bos = globalThis.document;
globalThis.document = { getElementById: (id) => (id === "spor-content" ? kutu : null), querySelector: () => null, querySelectorAll: () => [], activeElement: null, addEventListener() {}, createElement: () => bos };
const ciz = (tab) => { S.setSporTab(tab); return kutu.innerHTML; };
ok(/Gün [ABC]/.test(ciz("ozet")) && !/Pilates|undefined|NaN/.test(kutu.innerHTML), "özet ekranı çizilir");
ok(/Kas Haritası/.test(ciz("analitik")) && !/undefined|NaN/.test(kutu.innerHTML), "gidişat ekranı çizilir");
ok(ciz("hoca").length > 100, "koç ekranı çizilir");

// Öteki program etkilenmez
state.config.profile = "alperen"; state.spor.coach = {}; state.spor.profileGoal = {}; state.spor.history = [];
const eski = P.getGunProgrami();
ok(!eski.gun && !adlar(eski).some(n => /leg|squat|thrust/i.test(n)) && !Object.keys(A.agriAlanlari()).includes("diz") && !B.getProfileGoal().nazik, "plan kurulmayan telefonda program değişmez");
ok(A.muscleOf({ name: "Hammer Curl" }) === "biceps", "eski hareket adları eski kasında");
console.log(hata ? `${hata} HATA` : "Hepsi tamam");
process.exit(hata ? 1 : 0);
