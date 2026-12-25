// Scriptable'a yapıştırılan kod (js/ev-pencere.js kopyalar). Uygulamada çalışmaz: iPhone'daki Scriptable'ın kendi nesnelerini kullanır.
// Sırada ne olduğu ve hangi resmin çıkacağı orada, saate göre seçilir; uygulama açılmasa da üç gün boyunca doğru kalır.
// Yapıştırılan metin bu dosyanın yayındaki hâline de bakar (YUKLE): görünüş değişince yeniden yapıştırmak gerekmez. İşaretler arasındaki bölüm düz metin olarak okunur, içine ters tırnak yazma.
const SITE = "https://arsalperen.github.io/arslanlife/";
const KOD = String.raw`//<KOD>
const fm = FileManager.local(), dizin = fm.joinPath(fm.cacheDirectory(), "arslanlife-pencere");
if (!fm.fileExists(dizin)) fm.createDirectory(dizin);
const yol = (ad) => fm.joinPath(dizin, ad);
// Sunucudan okur; internet yoksa son okunan durur. enEski: bu kadar saatten taze kopya varsa sunucuya gidilmez.
async function al(ad, enEski) {
  const p = yol(ad), var1 = fm.fileExists(p);
  if (var1 && enEski && Date.now() - fm.modificationDate(p).getTime() < enEski * 3600000) return fm.readString(p);
  try {
    const r = new Request(ADRES);
    r.method = "POST";
    r.timeoutInterval = 8;
    r.headers = { "Content-Type": "text/plain" };
    r.body = JSON.stringify({ is: "pencere", kisi: KISI, izin: IZIN, ad });
    const j = await r.loadJSON();
    if (j && j.ok) { fm.writeString(p, j.govde); return j.govde; }
  } catch (e) {}
  return var1 ? fm.readString(p) : null;
}
const json = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
const simdi = new Date(), dk = simdi.getHours() * 60 + simdi.getMinutes(), iki = (n) => String(n).padStart(2, "0");
const isoGun = (d) => d.getFullYear() + "-" + iki(d.getMonth() + 1) + "-" + iki(d.getDate());
const saatYaz = (m) => iki(Math.floor(m / 60)) + ":" + iki(m % 60);
const veri = json(await al("veri")) || { gunler: [] }, not = json(await al("not"));
const g = veri.gunes || [480, 1080], d = veri.duzen || [450, 1410];
const vakit = dk >= g[0] && dk < g[1] ? "gunduz" : dk >= g[1] && dk < d[1] ? "aksam" : dk < g[0] && dk >= d[0] ? "aksam" : "gece";
const ham = await al(vakit, 6), resim = ham ? Image.fromData(Data.fromBase64String(ham)) : null;

const bugun = isoGun(simdi), yarin = isoGun(new Date(simdi.getTime() + 86400000));
const GUN = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"], AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const sira = [];
for (const x of veri.gunler) if (x.t >= bugun) for (const y of x.l) if (x.t > bugun || y.b >= dk) sira.push({ gun: x.t === bugun ? "" : x.t === yarin ? "Yarın " : GUN[new Date(x.t + "T12:00:00").getDay()] + " ", t: x.t, b: y.b, ikon: y.ikon, ad: y.ad });
const gunVeri = veri.gunler.find(x => x.t === bugun), kalan = gunVeri ? gunVeri.is : 0;
const notVar = not && not.metin && Date.now() - not.ts < 48 * 3600000;

const w = new ListWidget(), boy = config.widgetFamily || "large", beyaz = Color.white(), soluk = new Color("#ffffff", 0.72);
const renk = { gunduz: ["#4aa3e0", "#bfe3f7"], aksam: ["#3a2a6b", "#c9607a"], gece: ["#0a0f2e", "#27305f"] }[vakit];
const ger = new LinearGradient();
ger.colors = [new Color(renk[0]), new Color(renk[1])];
ger.locations = [0, 1];
w.backgroundGradient = ger;
const metin = (k, s, p, kalin, r, satir) => { const t = k.addText(s); t.font = kalin ? Font.boldSystemFont(p) : Font.systemFont(p); t.textColor = r || beyaz; t.lineLimit = satir || 1; t.minimumScaleFactor = 0.75; if (vakit === "gunduz") { t.shadowColor = new Color("#0b2a45", 0.55); t.shadowRadius = 2; } return t; };
const ev = (k, en) => { if (!resim) return; const i = k.addImage(resim); i.imageSize = new Size(en, Math.round(en * 352 / 390)); };
function siradaki(k, kac, buyuk) {
  if (!sira.length) { metin(k, veri.gunler.length ? "Önün açık" : "Uygulamayı bir kez aç", buyuk, true, beyaz, 2); return; }
  sira.slice(0, kac).forEach((x, i) => {
    if (i) k.addSpacer(4);
    if (i) { metin(k, x.gun + saatYaz(x.b) + "  " + x.ad, 13, false, soluk, 1); return; }
    metin(k, x.gun + saatYaz(x.b), buyuk, true);
    metin(k, x.ikon + " " + x.ad, 14, true, beyaz, 2);
  });
}
function kagit(k, satir) {
  if (!notVar) return;
  const s = k.addStack();
  s.backgroundColor = new Color("#fde68a");
  s.cornerRadius = 7;
  s.setPadding(5, 8, 5, 8);
  const t = s.addText(not.kimden + ": " + not.metin);
  t.font = Font.mediumSystemFont(12);
  t.textColor = new Color("#3b2a1a");
  t.lineLimit = satir;
}
const isler = kalan ? kalan + " iş kaldı" : gunVeri ? "Bugünün işi bitti" : "";
if (boy === "small") {
  w.setPadding(8, 10, 10, 10);
  const u = w.addStack(); u.addSpacer(); ev(u, 104); u.addSpacer();
  w.addSpacer(2);
  if (notVar) kagit(w, 2);
  else if (sira[0]) { metin(w, sira[0].gun + saatYaz(sira[0].b), 15, true); metin(w, sira[0].ad, 12, false); }
  else metin(w, isler || "Önün açık", 13, true);
} else if (boy === "medium") {
  w.setPadding(8, 8, 8, 14);
  const y = w.addStack();
  y.centerAlignContent();
  ev(y, 156);
  y.addSpacer(8);
  const s = y.addStack();
  s.layoutVertically();
  metin(s, simdi.getDate() + " " + AY[simdi.getMonth()] + " " + GUN[simdi.getDay()], 11, false, soluk);
  siradaki(s, notVar ? 1 : 2, 24);
  s.addSpacer(5);
  if (notVar) kagit(s, 2);
  if (isler) { s.addSpacer(3); metin(s, isler, 11, false, soluk); }
  y.addSpacer();
} else {
  w.setPadding(10, 14, 14, 14);
  const u = w.addStack(); u.addSpacer(); ev(u, 256); u.addSpacer();
  w.addSpacer(6);
  siradaki(w, notVar ? 2 : 3, 24);
  w.addSpacer(6);
  kagit(w, 2);
  if (isler) { w.addSpacer(4); metin(w, isler, 12, false, soluk); }
}
// iPhone pencereyi kendi istediği zaman tazeler; bu yalnız en erken ne zaman olacağını söyler.
const sonraki = sira[0] && sira[0].t === bugun ? new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate(), 0, sira[0].b + 1).getTime() : Infinity;
w.refreshAfterDate = new Date(Math.min(Date.now() + 20 * 60000, Math.max(Date.now() + 5 * 60000, sonraki)));
// iOS 26: webapp:// ana ekrana eklenmiş uygulamayı açar, https:// Safari'yi açar. Adres verilmezse dokununca Scriptable açılır.
if (veri.dokun !== 0) w.url = "webapp://arsalperen.github.io/arslanlife/";
if (config.runsInWidget) Script.setWidget(w);
else await w.presentLarge();
Script.complete();
//</KOD>`;
const YUKLE = String.raw`
// Yayındaki yeni görünüşü alır; alamazsa bu metindeki görünüşle devam eder.
const Kos = Object.getPrototypeOf(async function () {}).constructor;
async function yeniKod() {
  const f = FileManager.local(), p = f.joinPath(f.cacheDirectory(), "arslanlife-pencere-kod.txt");
  if (f.fileExists(p) && Date.now() - f.modificationDate(p).getTime() < 2 * 3600000) return f.readString(p);
  try {
    const r = new Request(SITE + "js/ev-pencere-kod.js?t=" + Date.now());
    r.timeoutInterval = 6;
    const s = (await r.loadString()).split("//<" + "KOD>")[1].split("//</" + "KOD>")[0];
    if (s.length > 1000) { f.writeString(p, s); return s; }
  } catch (e) {}
  return f.fileExists(p) ? f.readString(p) : null;
}
let tamam = false;
try {
  const s = await yeniKod();
  if (s) { await new Kos("ADRES", "KISI", "IZIN", s)(ADRES, KISI, IZIN); tamam = true; }
} catch (e) { console.warn(String(e)); }
if (!tamam) await (async () => {`;
export const pencereKodu = ({ adres, kisi, izin }) => `// ArslanLife ev penceresi. Bu kodda yalnız pencereyi okuyan bir anahtar var, yine de kimseyle paylaşma.
const ADRES = ${JSON.stringify(adres)}, KISI = ${JSON.stringify(kisi)}, IZIN = ${JSON.stringify(izin)}, SITE = ${JSON.stringify(SITE)};${YUKLE}
${KOD}
})();
`;
