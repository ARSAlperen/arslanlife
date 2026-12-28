// Kayıt kaybı testleri: internetsiz girilen kayıt, dolu depo, yedek yükleme ve sürümden sonra internetsiz açılış.
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/kayit_testi.mjs
import "./bolum_testi/stub.mjs";
import vm from "node:vm";
import { readFileSync, existsSync } from "node:fs";

const KOK = new URL("../", import.meta.url), J = new URL("js/", KOK).href;
const V = "?v=" + readFileSync(new URL("js/state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const st = await import(J + "state.js" + V), { state } = st;
const belge = globalThis.document;
globalThis.document = new Proxy(function () {}, { get: (t, p) => p === "addEventListener" ? () => {} : p === "hidden" ? false : belge[p] });
const fb = await import(J + "firebase.js" + V);
const S = globalThis.__STORE = new Map(); globalThis.__STATS = { writes: 0, reads: 0 };
const bekle = (ms = 250) => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL") + " " + m); if (!c) process.exitCode = 1; };
const R = "rooms/ARSLAN", bolum = (ad) => S.get(`${R}/bolumler/alperen__${ad}`)?.v;
// Uygulamanın kapanıp yeniden açılması: telefonda yalnız kaydedilen kalır.
const kapatAc = async () => { st.replaceState(JSON.parse(localStorage.getItem("arslanlife_state"))); await fb.initFirebase(); await bekle(); };
const durum = () => st.state;
const internet = (v) => { navigator.onLine = v; };

durum().config.firebaseRaw = '{"apiKey":"k","projectId":"p"}'; durum().config.profile = "alperen"; durum().config.room = "ARSLAN";
await fb.initFirebase(); await bekle();
durum().spor.history = [{ id: 1, date: "2026-12-20" }];
durum().films = [{ id: "f1", title: "Bir" }];
durum().spor.nutrition.days = { "2026-12-20": { meals: [{ id: "m1", name: "çorba" }], water: 3 } };
await fb.pushPersonalToCloud(true); await bekle();
ok(bolum("spor").history.length === 1 && !durum().meta.dirtyPersonal, "0: ilk kayıtlar bulutta");

// 1: internetsiz girilen kayıt yeniden açılışta silinmez
internet(false);
durum().spor.history.push({ id: 2, date: "2026-12-21" });
durum().films.push({ id: "f2", title: "İki" });
durum().personalNotes = [{ id: "n1", text: "not" }];
await fb.pushPersonalToCloud(true);
internet(true);
await kapatAc();
ok(durum().spor.history.length === 2 && durum().films.length === 2 && durum().personalNotes.length === 1, "1: internetsiz antrenman, film ve not telefonda duruyor");
ok(bolum("spor").history.length === 2 && bolum("films").length === 2 && bolum("personalNotes").length === 1, "1: hepsi buluta da gitti");

// 2: internetsiz silinen öğün ve düzeltilen su geri gelmez
internet(false);
durum().spor.nutrition.days["2026-12-20"] = { meals: [], water: 1 };
await fb.pushPersonalToCloud(true);
internet(true);
await kapatAc();
const gun = durum().spor.nutrition.days["2026-12-20"];
ok(gun.meals.length === 0 && gun.water === 1, "2: silinen öğün ve su düzeltmesi geri gelmedi");
ok(bolum("spor").nutrition.days["2026-12-20"].meals.length === 0, "2: buluttan da silindi");

// 3: bu telefonda ve başka cihazda ayrı ayrı eklenenlerin ikisi de kalır
internet(false);
durum().films.push({ id: "f3", title: "Telefonda" });
await fb.pushPersonalToCloud(true);
const uzak = S.get(`${R}/bolumler/alperen__films`); uzak.v = [...uzak.v, { id: "f4", title: "Bilgisayarda" }]; uzak.updatedAt = Date.now() + 1000;
internet(true);
await kapatAc();
ok(durum().films.map(f => f.id).sort().join() === "f1,f2,f3,f4", "3: iki cihazın eklediği de duruyor (" + durum().films.map(f => f.id) + ")");
ok(bolum("films").length === 4, "3: birleşen liste bulutta");

// 4: bekleyen kayıt yokken buluttaki değişiklik eskisi gibi alınır
const uzak2 = S.get(`${R}/bolumler/alperen__films`); uzak2.v = uzak2.v.filter(f => f.id !== "f4"); uzak2.updatedAt = Date.now() + 2000;
await kapatAc();
ok(durum().films.length === 3, "4: başka cihazda silinen film telefondan da kalktı");

// 5: telefonda yer doluyken kayıt yine buluta gider, ortak eşitleme kilitlenmez
const yaz = localStorage.setItem;
let uyari = 0;
st.yerDoluHaberi(() => uyari++);
localStorage.setItem = () => { throw new Error("QuotaExceededError"); };
durum().personalNotes.push({ id: "n2", text: "dolu" });
durum().shared.backlog = [{ id: "b1", text: "bir", updatedAt: Date.now() }];
await fb.pushPersonalToCloud(true); await fb.pushSharedToCloud(true); await bekle();
durum().shared.backlog.push({ id: "b2", text: "iki", updatedAt: Date.now() });
await fb.pushSharedToCloud(true); await bekle();
ok(bolum("personalNotes").length === 2, "5: depo doluyken kişisel kayıt buluta gitti");
ok(S.get(`${R}/bolumler/ortak__backlog`).v.length === 2, "5: ortak kayıtlar art arda gitti");
ok(uyari === 1, "5: yer doldu uyarısı bir kez çıktı (" + uyari + ")");
localStorage.setItem = yaz;
localStorage.arslanlife_gise = true; // sahte depoda anahtar listesi için
localStorage.setItem("arslanlife_gise", "x".repeat(10));
localStorage.setItem = (k, v) => { if (localStorage.getItem("arslanlife_gise")) throw new Error("dolu"); yaz(k, v); };
ok(st.saveLocal() === true && !localStorage.getItem("arslanlife_gise"), "5: yeniden inebilen kopya silinip kayıt yazıldı");
localStorage.setItem = yaz;

// 6: "Yedek yükle" bulut bağlıyken de geri yükler; sonradan eklenen ortak kayıt durur
const yedek = JSON.parse(JSON.stringify(st.yedekHazirla()));
durum().films = [{ id: "f9", title: "Yedekten sonra" }];
durum().personalNotes = [];
durum().shared.backlog = [{ id: "b1", deleted: true, updatedAt: Date.now() }, { id: "b2", text: "eşim değiştirdi", updatedAt: Date.now() }, { id: "b3", text: "sonradan", updatedAt: Date.now() }];
await fb.pushPersonalToCloud(true); await fb.pushSharedToCloud(true); await bekle();
st.yedekYukle(yedek);
await kapatAc(); await fb.pushSharedToCloud(true); await bekle();
ok(durum().films.map(f => f.id).sort().join() === "f1,f2,f3" && durum().personalNotes.length === 2, "6: kişisel kayıtlar yedeğe döndü");
ok(bolum("films").length === 3 && bolum("personalNotes").length === 2 && !durum().meta.yedekten, "6: bulut da yedeğe döndü");
const b = S.get(`${R}/bolumler/ortak__backlog`).v.filter(x => !x.deleted);
ok(b.map(x => x.id).sort().join() === "b1,b2,b3", "6: silinen geri geldi, sonradan eklenen durdu");
ok(b.find(x => x.id === "b2").text === "eşim değiştirdi", "6: sonradan değiştirilen ortak kayıt ezilmedi");

localStorage.setItem = () => { throw new Error("dolu"); };
const onceki = JSON.stringify(durum().films);
let hata = "";
try { st.yedekYukle({ ...yedek, films: [] }); } catch (e) { hata = e.message; }
ok(hata === "yer" && JSON.stringify(durum().films) === onceki, "6: yer yoksa yedek yüklenmez, kayıt değişmez");
localStorage.setItem = yaz;

// 7: yeni sürüm kurulunca bütün dosyalar iner, internetsiz açılır
const sw = readFileSync(new URL("sw.js", KOK), "utf8"), taban = "https://x.test/app/";
const depo = new Map(), tam = (i) => new URL(typeof i === "string" ? i : i.url, taban).href;
const kutu = (ad) => { if (!depo.has(ad)) depo.set(ad, new Map()); const m = depo.get(ad); return { put: async (i, r) => { m.set(tam(i), r); }, match: async (i) => m.get(tam(i))?.clone(), keys: async () => [...m.keys()].map(url => ({ url })) }; };
const olaylar = {};
let kopuk = false;
const agdan = async (adres) => {
  if (kopuk && String(adres).includes("/js/")) throw new TypeError("ağ yok");
  let yol = tam(adres).slice(taban.length).split("?")[0] || "index.html";
  const dosya = new URL(yol, KOK);
  return existsSync(dosya) ? new Response(readFileSync(dosya)) : new Response("", { status: 404 });
};
const self = { location: new URL("sw.js", taban), addEventListener: (ad, f) => { olaylar[ad] = f; }, skipWaiting() {}, clients: { claim() {} } };
vm.runInNewContext(sw, { self, fetch: agdan, URL, Response, setTimeout, clearTimeout, caches: { open: async (ad) => kutu(ad), keys: async () => [...depo.keys()], delete: async (ad) => depo.delete(ad) } });
const calistir = (ad) => { let p; olaylar[ad]({ waitUntil: (x) => { p = x; } }); return p; };
await kutu("eski").put("data/gise.json", new Response("{}"));
await kutu("eski").put("js/app.js?v=0", new Response(""));
kopuk = true;
ok(await calistir("install").then(() => false, () => true), "7: bağlantı koparsa yeni sürüm kurulmaz");
kopuk = false; depo.delete([...depo.keys()].find(k => k !== "eski"));
await calistir("install"); await calistir("activate");
const yeni = depo.get([...depo.keys()][0]);
const gereken = new Set(["index.html", "css/style.css" + V]), gez = (yol) => {
  for (const m of readFileSync(new URL(yol.split("?")[0], KOK), "utf8").matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)["'](\.{1,2}\/[^"'$]+)["']/g)) {
    const a = new URL(m[1], taban + yol).href.slice(taban.length);
    if (!gereken.has(a)) { gereken.add(a); gez(a); }
  }
};
gereken.add("js/app.js" + V); gez("js/app.js" + V);
const eksik = [...gereken].filter(a => !yeni.has(taban + a));
ok(gereken.size > 50 && !eksik.length, `7: ${gereken.size} dosya önbellekte` + (eksik.length ? ", eksik: " + eksik.slice(0, 5) : ""));
ok(yeni.has(taban + "data/gise.json") && !yeni.has(taban + "js/app.js?v=0") && depo.size === 1, "7: veri kopyası taşındı, eski sürüm silindi");
process.exit(process.exitCode || 0);
