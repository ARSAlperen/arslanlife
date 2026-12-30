// Scriptable'a yapıştırılan kod (js/ev-pencere.js kopyalar). Uygulamada çalışmaz: iPhone'daki Scriptable'ın kendi nesnelerini kullanır.
// Sırada ne olduğu ve kedilerin ne diyeceği orada, saate göre seçilir; uygulama açılmasa da üç gün boyunca doğru kalır.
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
// Gece kediler uyur.
const vakit = dk >= g[0] && dk < g[1] ? "gunduz" : dk >= g[1] && dk < d[1] ? "aksam" : dk < g[0] && dk >= d[0] ? "aksam" : "gece";
const bugun = isoGun(simdi), yarin = isoGun(new Date(simdi.getTime() + 86400000));
const GUN = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const sira = [];
for (const x of veri.gunler) if (x.t >= bugun) for (const y of x.l) if (x.t > bugun || y.b >= dk) sira.push({ gun: x.t === bugun ? "" : x.t === yarin ? "Yarın " : GUN[new Date(x.t + "T12:00:00").getDay()] + " ", t: x.t, b: y.b, ikon: y.ikon, ad: y.ad.replace(/ *\([^)]*\)$/, "") });
const gunVeri = veri.gunler.find(x => x.t === bugun), kalan = gunVeri ? gunVeri.is : 0;
const notVar = not && not.metin && Date.now() - not.ts < 48 * 3600000, uyku = vakit === "gece";

// ---- sözler: Ra planı söyler, Luna cevap verir ----
const tur = (x) => !x ? "bos" : /🏋|🤸/.test(x.ikon) ? "spor" : x.ikon === "🍽️" ? "yemek" : x.ikon === "✅" ? "gorev" : x.ikon === "💼" ? "toplanti" : "etkinlik";
const LAF = {
  spor: ["Bana ne.", "Sen git, uyurum.", "Havlunu unutma.", "Ben ısındım bile.", "Sayması benden.", "Terli gelme."],
  yemek: ["Asıl konu bu.", "Bana da koy.", "Yerim hazır.", "Kokusu geldi.", "Tabak benim.", "Nihayet."],
  gorev: ["Hemen bitir.", "Ben denetlerim.", "Kolay gelsin.", "Yarına kalmasın.", "Ben olsam uyurdum."],
  toplanti: ["Yine mi?", "Kısa kes.", "Klavyeye yatarım.", "Kamera benim.", "Sıkıcı."],
  etkinlik: ["Geç kalma.", "Bizi de götür.", "Güzel giyin.", "Bana da al.", "Evi biz bekleriz."],
  bos: ["Oh, uyuyalım.", "O zaman oyun.", "Koltuk benim.", "Keyfimize bakalım."]
};
// Pencere her yenilendiğinde söz ve poz değişsin diye gün yarım saatlik dilimlere bölünür.
const dilim = Math.floor(simdi.getTime() / 1800000), karma = (a) => { let n = 0; for (const c of a) n = (n * 31 + c.charCodeAt(0)) % 9973; return n; };
const laf = (x) => { const l = LAF[tur(x)], a = bugun + (x ? x.b + x.ad : ""); return l[(karma(a) + dilim) % l.length]; };
// 18:30'da, 19:35'te, 20:00'de: ek, okunan son sayıya uyar.
const ek = (b) => { const n = b % 60 || Math.floor(b / 60); return n === 0 ? "da" : n % 10 ? ["", "de", "de", "te", "te", "te", "da", "de", "de", "da"][n % 10] : { 10: "da", 20: "de", 30: "da", 40: "ta", 50: "de" }[n]; };
const kucuk = (x) => ["spor", "yemek"].includes(tur(x)) ? x.ad.toLocaleLowerCase("tr") : x.ad;
const ilk = sira[0], ikinci = sira[1] && ilk.t === sira[1].t ? sira[1] : null, isler = kalan ? kalan + " iş kaldı" : gunVeri && gunVeri.l.length ? "Bugünün işi bitti" : "";
// Veri üç günlük: hepsi geçmişte kaldıysa "boş" denmez, uygulama açılmalı.
const guncel = veri.gunler.some(x => x.t >= bugun);
const bosSoz = !guncel ? "ArslanLife'ı bir kez aç." : kalan ? "Plan yok ama " + kalan + " iş duruyor." : "Önümüz bomboş.";
const raSoz = ilk ? ilk.gun + saatYaz(ilk.b) + "'" + ek(ilk.b) + " " + kucuk(ilk) + " var." : bosSoz;
const kisa = (x) => (tur(x) === "yemek" ? "yemek" : kucuk(x)), ikinciSoz = ikinci ? saatYaz(ikinci.b) + " " + kisa(ikinci) : "";
const lunaSoz = notVar ? not.kimden + ": " + not.metin : uyku ? ["Zzz…", "Mırrr…", "Işığı kapat."][dilim % 3] : ikinci ? ikinciSoz + "." + (ikinciSoz.length < 20 ? " " + laf(ikinci) : "") : laf(ilk);

// ---- resimler: site bir kez verir, telefonda kalır ----
async function kediResmi(ad) {
  ad = ad.replace("pencere-ra-", "pencere-ra2-"); // Ra yeniden çizildi: telefon eski resmi saklamasın diye adı yeni
  const p = yol(ad + ".png");
  if (fm.fileExists(p)) return fm.readImage(p);
  try {
    const r = new Request("https://arsalperen.github.io/arslanlife/kedi/" + ad + ".png");
    r.timeoutInterval = 8;
    const i = await r.loadImage();
    fm.writeImage(p, i);
    return i;
  } catch (e) { return null; }
}
// Poz sıradaki işe göre seçilir: listenin başındakiler o işin pozudur, sonrakiler her zamanki hâlleri. Sayılar resmin boy oranı (tools/pencere_ciz.py yazar).
const POZ = {"ra-otur": 1.04, "ra-kivrik": 0.48, "ra-minder": 0.54, "ra-tostum": 0.66, "ra-arka": 1.04, "ra-kos": 0.62, "ra-kutu": 0.87, "ra-kase": 1.04, "ra-laptop": 1.04, "ra-gozluk": 1.04, "ra-atki": 1.04, "ra-pati": 1.08, "ra-halter": 1.08, "ra-supurge": 1.14, "luna-otur": 0.93, "luna-kivrik": 0.44, "luna-minder": 0.5, "luna-tostum": 0.62, "luna-arka": 0.93, "luna-kos": 0.59, "luna-kutu": 0.82, "luna-kase": 0.93, "luna-laptop": 0.93, "luna-gozluk": 0.93, "luna-atki": 0.93, "luna-pati": 0.96, "luna-mektup": 0.93, "luna-yumak": 0.96};
const HER = { ra: ["otur", "kutu", "pati", "supurge", "tostum", "kos", "gozluk", "arka"], luna: ["yumak", "otur", "arka", "kutu", "pati", "tostum", "kos", "gozluk"] };
const ISE = {
  spor: { ra: ["halter", "atki"], luna: ["tostum", "arka"] }, yemek: { ra: ["kase"], luna: ["kase"] }, gorev: { ra: ["laptop"], luna: ["otur"] },
  toplanti: { ra: ["laptop"], luna: ["laptop"] }, etkinlik: { ra: ["gozluk"], luna: ["gozluk", "atki"] }, bos: { ra: ["tostum"], luna: ["yumak"] }
};
// İşin pozu iki dilimde bir gelir, arada başka hâlleri görünür. Not varsa Luna mektubu taşır.
function pozSec(kim) {
  if (uyku) return ["minder", "kivrik"][(dilim + (kim === "ra" ? 0 : 1)) % 2];
  if (kim === "luna" && notVar) return "mektup";
  const ise = ISE[tur(kim === "luna" && ikinci ? ikinci : ilk)][kim], n = Math.floor(dilim / 2) + (kim === "ra" ? 0 : 3);
  return dilim % 2 ? HER[kim].filter(p => !ise.includes(p))[n % (HER[kim].filter(p => !ise.includes(p)).length)] : ise[n % ise.length];
}
const pozlar = { ra: "ra-" + pozSec("ra"), luna: "luna-" + pozSec("luna") };
const ra = await kediResmi("pencere-" + pozlar.ra), luna = await kediResmi("pencere-" + pozlar.luna);
const boy = config.widgetFamily || "large", ekran = Device.screenSize(), orta = Math.min(ekran.width, ekran.height) * 0.862;
const H = boy === "large" ? orta * 1.047 : orta * 0.467, W = boy === "small" ? H : orta;
const ZEMIN = new Color("#fbfaf7"), KOYU = new Color("#1b1f2a"), GRI = new Color("#6b7280"), SARI = new Color("#ffe3a6"), MAVI = new Color("#d5ecfb");
const kediBoy = (boy === "large" ? 0.36 : boy === "medium" ? 0.54 : 0.37) * H;
// Kediler zemin resminin içindedir: pencere kenar boşluğu bıraksa da alt kenara otururlar.
function zemin() {
  const c = new DrawContext();
  c.size = new Size(W, H);
  c.respectScreenScale = true;
  c.opaque = true;
  c.setFillColor(ZEMIN);
  c.fillRect(new Rect(0, 0, W, H));
  const koy = (i, sag, ad) => { if (!i) return; const enCok = W * (boy === "small" ? 0.4 : boy === "medium" ? 0.25 : 0.34), dogal = kediBoy * POZ[ad], en = Math.min(enCok, dogal * i.size.width / i.size.height), h = en * i.size.height / i.size.width, kenar = W * (boy === "small" ? 0.1 : 0.045); c.drawImageInRect(i, new Rect(sag ? W - kenar - en : kenar, H - h, en, h)); };
  koy(ra, false, pozlar.ra);
  koy(luna, true, pozlar.luna);
  return c.getImage();
}
function uc(renk, en, h, n) {
  const c = new DrawContext(), p = new Path();
  c.size = new Size(en, h);
  c.respectScreenScale = true;
  c.opaque = false;
  p.move(new Point(n[0][0], n[0][1]));
  p.addLine(new Point(n[1][0], n[1][1]));
  p.addLine(new Point(n[2][0], n[2][1]));
  p.closeSubpath();
  c.addPath(p);
  c.setFillColor(renk);
  c.fillPath();
  return c.getImage();
}
const UC = { ra: () => uc(SARI, 18, 11, [[0, 0], [18, 0], [3, 11]]), luna: () => uc(MAVI, 18, 11, [[0, 0], [18, 0], [15, 11]]), yan: () => uc(MAVI, 11, 16, [[0, 0], [11, 9], [0, 15]]) };
const w = new ListWidget(), kilit = boy.startsWith("accessory");
if (!kilit) w.backgroundImage = zemin();
const sat = (k) => { const s = k.addStack(); s.centerAlignContent(); return s; };
const yazi = (k, s, p, r, satir, kalin) => { const t = k.addText(s); t.font = kalin === 0 ? Font.semiboldSystemFont(p) : Font.boldSystemFont(p); t.textColor = r; t.lineLimit = satir; t.minimumScaleFactor = 0.75; return t; };
const balon = (k, s, p, renk, satir) => { const b = k.addStack(); b.backgroundColor = renk; b.cornerRadius = p; b.setPadding(p * 0.55, p * 0.85, p * 0.55, p * 0.85); yazi(b, s, p, KOYU, satir); };
const resimKoy = (k, i, en, h) => { const x = k.addImage(i); x.imageSize = new Size(en, h); };
const raSatiri = (sol, soz, p, satir) => { let s = sat(w); s.addSpacer(sol); balon(s, soz, p, SARI, satir); s.addSpacer(); s = sat(w); s.addSpacer(sol + 12); resimKoy(s, UC.ra(), 18, 11); s.addSpacer(); };
const lunaSatiri = (sol, soz, p, satir) => { let s = sat(w); s.addSpacer(sol); s.addSpacer(); balon(s, soz, p, MAVI, satir); s = sat(w); s.addSpacer(); resimKoy(s, UC.luna(), 18, 11); s.addSpacer(boy === "large" ? 34 : 20); };
// ---- kilit ekranı: iki bilet ----
// iPhone kilit ekranında pencerenin zeminini göstermez ve renkleri kaldırır: bilet tek resim olarak çizilir. En geniş pencere sıranın yarısıdır.
// Soldaki bilet sıradaki planı yazar. Parameter alanına 2 yazılan sağdaki, en önemli olanı: eşin notu, yeni bildirim, sonraki plan, kalan işler.
const en = (s, p) => { let n = 0; for (const c of s) n += "ilıjtfrİI.,:;' !|".includes(c) ? 0.36 : "mwMW".includes(c) ? 0.9 : c === c.toLocaleUpperCase("tr") && c !== c.toLocaleLowerCase("tr") ? 0.7 : c > "\u2fff" ? 1.2 : 0.59; return n * p; };
const kes = (s, p, yer) => { if (en(s, p) <= yer) return s; let a = Array.from(s); while (a.length > 1 && en(a.join("") + "…", p) > yer) a.pop(); return a.join("").trim() + "…"; };
function satirla(s, p, yer, kac) {
  const l = [""];
  for (const k of s.split(/\s+/)) { const y = (l[l.length - 1] + " " + k).trim(); if (l.length === kac || !l[l.length - 1] || en(y, p) <= yer) l[l.length - 1] = y; else l.push(k); }
  return l.map(x => kes(x, p, yer));
}
async function yeniBildirim() {
  const l = json(await al("gelen")) || [], x = l.find(b => b.id > (veri.gorulen || 0) && Date.now() - b.ts < 3 * 3600000);
  if (!x) return null;
  // Uygulamadaki süzgecin aynısı siteden okunur; okunamazsa bildirim yazılmaz.
  try {
    const p = yol("suzgec.txt");
    let s = fm.fileExists(p) && Date.now() - fm.modificationDate(p).getTime() < 24 * 3600000 ? fm.readString(p) : "";
    if (!s) { const r = new Request("https://arsalperen.github.io/arslanlife/js/suzgec.js"); r.timeoutInterval = 6; s = await r.loadString(); }
    const kural = s.split("\n").filter(a => /^(export )?const (ONCE|KOK|KONU|SEMBOL|kucuk|konuMu) =/.test(a)).map(a => a.replace("export ", ""));
    const konuMu = new Function(kural.join("\n") + "\nreturn konuMu;")();
    if (typeof konuMu("") !== "boolean") return null;
    fm.writeString(p, s);
    return konuMu(x.baslik + " " + x.metin) ? null : x;
  } catch (e) { return null; }
}
const simgesiz = (s) => String(s || "").replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]/gu, "").replace(/\s+/g, " ").trim();
const sporNot = veri.spor ? simgesiz(veri.spor) : "";
const planBileti = (x, ust) => ({ ust: x.gun ? x.gun.trim() : ust, buyuk: saatYaz(x.b), alt: kucuk(x) });
const isBileti = () => ({ ust: "Bugün", buyuk: kalan + " iş", alt: gunVeri.ilkIs || "kaldı" });
async function biletSec(ikinciMi) {
  if (!ikinciMi) return ilk ? planBileti(ilk, "Sıradaki") : kalan ? isBileti() : { ust: "Bugün", buyuk: guncel ? (sporNot && sporNot.startsWith("Spor") ? "Spor" : "Boş") : "?", alt: guncel ? (sporNot || "önümüz bomboş") : "uygulamayı bir kez aç" };
  if (notVar) return { ust: not.kimden + " yazdı", metin: simgesiz(not.metin) || "Seni düşünüyor", poz: "luna-mektup" };
  const b = await yeniBildirim();
  if (b) return { ust: "Bildirim " + saatYaz(new Date(b.ts).getHours() * 60 + new Date(b.ts).getMinutes()), metin: simgesiz(b.baslik) || simgesiz(b.metin) };
  if (ikinci) return planBileti(ikinci, "Sonra");
  if (kalan && ilk) return isBileti();
  if (sira[1]) return planBileti(sira[1], "Sonra");
  return { ust: "Luna", metin: uyku ? "Mırrr… Işığı kapat." : laf(ilk) };
}
async function biletCiz(ikinciMi) {
  const x = await biletSec(ikinciMi), genis = ekran.width >= 412, G = genis ? 166 : ekran.width < 380 ? 148 : 154, Y = genis ? 76 : ekran.width < 380 ? 68 : 72;
  const c = new DrawContext(), p = new Path(), kocan = 50, sol = G - kocan, r = 11, o = Y / 2, t = 6, k = t * 0.5523;
  c.size = new Size(G, Y);
  c.respectScreenScale = true;
  c.opaque = false;
  // iPhone burada yalnız aydınlatır: beyaz beyaz kalır, siyah arkadaki duvar kâğıdı olur. Bu yüzden yazı beyazdır, dolu beyaz yalnız kedinin koçanındadır.
  const nokta = (a, b) => new Point(a, b);
  p.move(nokta(sol + 5, 0));
  p.addLine(nokta(G - r, 0));
  p.addQuadCurve(nokta(G, r), nokta(G, 0));
  p.addLine(nokta(G, o - t));
  p.addCurve(nokta(G - t, o), nokta(G - k, o - t), nokta(G - t, o - k));
  p.addCurve(nokta(G, o + t), nokta(G - t, o + k), nokta(G - k, o + t));
  p.addLine(nokta(G, Y - r));
  p.addQuadCurve(nokta(G - r, Y), nokta(G, Y));
  p.addLine(nokta(sol + 5, Y));
  p.addQuadCurve(nokta(sol, Y - 5), nokta(sol, Y));
  p.addLine(nokta(sol, 5));
  p.addQuadCurve(nokta(sol + 5, 0), nokta(sol, 0));
  p.closeSubpath();
  c.addPath(p);
  c.setFillColor(new Color("#ffffff"));
  c.fillPath();
  // Koparma çizgisi
  for (let y = 5; y < Y - 4; y += 7) c.fillRect(new Rect(sol - 5, y, 1.6, 3.6));
  const kedi = await kediResmi("pencere-" + (x.poz || (ikinciMi ? pozlar.luna : pozlar.ra)));
  if (kedi) { const w0 = Math.min(kocan - 6, Y * 0.82 * kedi.size.width / kedi.size.height), h1 = w0 * kedi.size.height / kedi.size.width; c.drawImageInRect(kedi, new Rect(sol + (kocan - w0) / 2, Y - h1, w0, h1)); }
  const yer = sol - 12, yazdir = (s, boyut, y, font) => { c.setFont(font || Font.boldSystemFont(boyut)); c.setTextColor(new Color("#ffffff")); c.drawTextInRect(s, new Rect(4, y, yer + 6, boyut * 1.4)); };
  c.setTextAlignedLeft();
  yazdir(kes(x.ust.toLocaleUpperCase("tr"), 10, yer), 10, Y * 0.08);
  if (x.metin) satirla(x.metin, 13, yer, 3).forEach((s, i) => yazdir(s, 13, Y * 0.25 + i * 15.5));
  else {
    const tek = en(x.alt, 13) <= yer, l = tek ? [x.alt] : satirla(x.alt, 11.5, yer, 2), b = tek ? 29 : 22;
    yazdir(x.buyuk, b, Y * 0.2, Font.heavySystemFont(b));
    l.forEach((s, i) => yazdir(s, tek ? 13 : 11.5, tek ? Y * 0.69 : Y * 0.55 + i * 14));
  }
  const i = w.addImage(c.getImage());
  i.imageSize = new Size(G, Y);
}
// Yeni görünüş iki saat beklemesin: YUKLE'nin sakladığı kod 20 dakikadan eskiyse burada tazelenir, sonraki yenilemede kullanılır.
async function koduTazele() {
  try {
    const p = fm.joinPath(fm.cacheDirectory(), "arslanlife-pencere-kod.txt");
    if (!fm.fileExists(p) || Date.now() - fm.modificationDate(p).getTime() < 20 * 60000) return;
    const r = new Request("https://arsalperen.github.io/arslanlife/js/ev-pencere-kod.js?t=" + Date.now());
    r.timeoutInterval = 5;
    const s = (await r.loadString()).split("//<" + "KOD>")[1].split("//</" + "KOD>")[0];
    if (s.length > 1000) fm.writeString(p, s);
  } catch (e) {}
}
async function kilitCiz() {
  w.setPadding(0, 0, 0, 0);
  w.addAccessoryWidgetBackground = boy === "accessoryCircular";
  if (boy === "accessoryRectangular") return biletCiz(String(args.widgetParameter || "").trim() === "2");
  if (boy === "accessoryInline") { w.addText(ilk ? ilk.gun + saatYaz(ilk.b) + " " + kucuk(ilk) : sporNot || isler || "Plan yok"); return; }
  for (const [s, p] of kalan ? [[String(kalan), 26], ["iş", 12]] : ilk ? [[saatYaz(ilk.b), 19], [ilk.gun ? ilk.gun.trim().slice(0, 3) : "bugün", 11]] : [["Boş", 18]]) { const t = w.addText(s); t.font = Font.boldSystemFont(p); t.centerAlignText(); t.lineLimit = 1; t.minimumScaleFactor = 0.6; }
}
if (kilit) await kilitCiz();
else if (boy === "small") {
  w.setPadding(H * 0.065, 10, 0, 10);
  raSatiri(0, ilk ? ilk.gun + saatYaz(ilk.b) + " " + kucuk(ilk) : bosSoz, 13, 2);
  lunaSatiri(0, notVar ? not.kimden + " not bıraktı" : uyku ? "Zzz…" : laf(ilk), 12, 1);
  w.addSpacer();
} else if (boy === "medium") {
  w.setPadding(H * 0.075, 12, 8, 12);
  raSatiri(W * 0.17, raSoz, 15, notVar && lunaSoz.length > 40 ? 1 : 2);
  const s = sat(w);
  s.addSpacer(W * 0.215);
  s.addSpacer();
  balon(s, lunaSoz, 13.5, MAVI, notVar ? 3 : 2);
  resimKoy(s, UC.yan(), 11, 16);
  s.addSpacer(W * 0.215);
  w.addSpacer();
  const alt = [notVar ? ikinciSoz : "", sporNot, isler.replace(" kaldı", notVar && ikinci ? "" : " kaldı")].filter(Boolean).join(" · ");
  if (alt) { const a = sat(w); a.addSpacer(W * 0.24); a.addSpacer(); yazi(a, alt, 11.5, GRI, 1, 0); a.addSpacer(); a.addSpacer(W * 0.24); }
} else {
  w.setPadding(16, 16, 0, 16);
  const u = sat(w);
  yazi(u, GUN[simdi.getDay()] + " " + simdi.getDate(), 14, new Color("#d9412f"), 1);
  u.addSpacer();
  if (isler) yazi(u, isler, 13, GRI, 1, 0);
  w.addSpacer(8);
  sira.slice(1, notVar ? 3 : 4).forEach((x, i) => { const s = sat(w), a = x.gun + saatYaz(x.b), z = sat(s); z.size = new Size(a.length * 8.6 + 4, 20); yazi(z, a, 14.5, new Color(["#2f8f66", "#2563eb", "#9d3a66"][i]), 1); z.addSpacer(); s.addSpacer(6); yazi(s, x.ad, 15, KOYU, 1); s.addSpacer(); w.addSpacer(5); });
  w.addSpacer();
  raSatiri(0, raSoz, 17, 2);
  lunaSatiri(50, notVar || uyku ? lunaSoz : laf(ilk), 15.5, 3);
  w.addSpacer(kediBoy * (uyku ? 0.6 : 1) + 2);
}
// iPhone pencereyi kendi istediği zaman tazeler; bu yalnız en erken ne zaman olacağını söyler.
const sonraki = sira[0] && sira[0].t === bugun ? new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate(), 0, sira[0].b + 1).getTime() : Infinity;
w.refreshAfterDate = new Date(Math.min(Date.now() + 20 * 60000, Math.max(Date.now() + 5 * 60000, sonraki)));
// iPhone ana ekrana eklenmiş web uygulamasını Scriptable'dan açtırmıyor (webapp:// denendi, 25 Ara 2026). Kestirmeler'deki "ArslanLife" kestirmesi açmayı üstlenir.
if (veri.dokun === "kestirme") w.url = "shortcuts://run-shortcut?name=ArslanLife";
if (config.runsInWidget) Script.setWidget(w);
else await w.presentLarge();
await koduTazele();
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
