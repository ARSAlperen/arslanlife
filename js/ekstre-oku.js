// Banka ve kart ekstresini telefonda okur: PDF, Excel (xlsx), Excel görünümlü HTML (xls), CSV, düz yazı.
// Dosya hiçbir yere gönderilmez. Çıktı: { tip: "kart"|"hesap", satirlar: [{ date, merchant, amount, tur, taksit }], sonOdeme, borc }
// tur: harcama | iade | odeme (kart borcu) | transfer | nakit | birikim | gelen
import { sadeYazi, parseTrNumber } from "./ui.js?v=9.48.10";

const AYLAR = ["oca", "sub", "mar", "nis", "may", "haz", "tem", "agu", "eyl", "eki", "kas", "ara"];
const iki = (n) => String(n).padStart(2, "0");
const gecerli = (y, a, g) => (a >= 1 && a <= 12 && g >= 1 && g <= 31 && y >= 2000 && y < 2100 ? `${y}-${iki(a)}-${iki(g)}` : "");

// Satırın başındaki tarih ve ondan sonrası. Yılı yazmayan ekstrede yıl belgeden gelir.
export function tarihAl(s, yil = 0) {
  let m = s.match(/^\D{0,3}(\d{4})[-./](\d{1,2})[-./](\d{1,2})(?!\d)/);
  if (m) return { date: gecerli(+m[1], +m[2], +m[3]), kalan: s.slice(m[0].length) };
  m = s.match(/^\D{0,3}(\d{1,2})[-./](\d{1,2})[-./](\d{4}|\d{2})(?!\d)/);
  if (m) return { date: gecerli(+(m[3].length === 2 ? `20${m[3]}` : m[3]), +m[2], +m[1]), kalan: s.slice(m[0].length) };
  m = s.match(/^\D{0,3}(\d{1,2})[\s.-]+([A-Za-zÇĞİÖŞÜçğıöşü]{3,8})\.?(?:[\s.-]+(\d{4}))?(?![\d,])/);
  if (m) {
    const ay = AYLAR.indexOf(sadeYazi(m[2]).slice(0, 3)) + 1, y = +(m[3] || yil);
    if (ay && y) return { date: gecerli(y, ay, +m[1]), kalan: s.slice(m[0].length) };
  }
  m = yil && s.match(/^\D{0,3}(\d{1,2})[./](\d{1,2})(?=\s)/);
  if (m) return { date: gecerli(yil, +m[2], +m[1]), kalan: s.slice(m[0].length) };
  return { date: "", kalan: s };
}

// Kuruşu yazılı tutarlar. Yabancı para ve "1.200,00 TL'lik işlemin taksidi" gibi anlatımlar tutar sayılmaz.
const TUTAR = /(^|[^\d.,/])([+-]?\s?\(?(?:\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2}|\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2})\)?)(?![\d.,]*\d)(\s?[+-](?![\d\s]*\d))?\s*(TL|TRY|₺|USD|EUR|GBP|CHF|\$|€|£)?(['’]?\s?l[iı]k)?/gi;
export function tutarlar(s) {
  const l = [];
  for (const m of s.matchAll(TUTAR)) {
    if (/USD|EUR|GBP|CHF|[$€£]/i.test(m[4] || "") || m[5]) continue;
    const ham = m[2].replace(/\s/g, ""), n = parseTrNumber(ham);
    if (n === null) continue;
    const son = (m[3] || "").trim(), isaret = ham.startsWith("+") || son === "+" ? "+" : n < 0 || son === "-" ? "-" : "";
    l.push({ n: Math.abs(n), isaret, yer: m.index + m[1].length });
  }
  return l;
}

const DISI = /\b(devreden|onceki donem|donem borcu|onceki bakiye|toplam|asgari|hesap ozeti|limit(?:iniz)?|kullanilabilir)\b/;
const KART_ODEME = /\b(odemeniz|odeme icin tesekkur|kart(?:i)? (?:borcu? )?odeme(?:si)?|kredi karti(?:na)? (?:borc )?(?:odeme|tahsilat)|kart borc|k karti odeme|hesaptan odeme|otomatik odeme talimati ile tahsil|cep subesi odeme|internet subesi odeme)\b/;
const TRANSFER = /\b(havale|eft|fast|virman|para transferi|gonderilen|swift|kolas)\b/;
const NAKIT = /\b(atm|nakit cekim|para cekme|nakit avans|qr ile cekim)\b/;
const BIRIKIM = /\b(fon alis|fon satis|hisse|altin (?:alis|satis)|vadeli|yatirim|birikim|bes odeme|bireysel emeklilik|doviz (?:alis|satis))\b/;
const GELEN = /\b(maas|gelen|yatan|faiz tahakkuk|emekli)\b/;
const IADE = /\b(iade|iptal|puan kullanim|bonus kullanim|indirim)\b/;

// İşyeri adını sadeleştirir: kart, hesap ve işlem numaraları kayda hiç girmez.
export function adTemizle(s) {
  let a = String(s || "").replace(/\bTR\s?\d{2}(?:\s?\d{4}){5}\s?\d{2}\b/gi, " ").replace(/(?:\d{4}[\s-]?)?[\d*xX]{2,4}[\s-]?[*xX]{2,4}[\s-]?[*xX\d]{0,4}[\s-]?\d{2,4}/g, " ")
    .replace(/\b\d{2}:\d{2}(?::\d{2})?\b/g, " ").replace(/\b\d[\d.,]*\s?(?:TL|TRY|₺)?\s?['’]?\s?l[iı]k(?:\s+işlem\S*|\s+islem\S*)?/gi, " ").replace(/\b\d[\d.,]*\s?(?:USD|EUR|GBP|CHF)\b/gi, " ").replace(/\b\d{6,}\b/g, " ").replace(/(\p{L}.*?)\s\d{3,5}(?=\s|$)/gu, "$1").replace(/\(?\b\d{1,2}\s?\/\s?\d{1,2}\b\)?(?:\s*\.?\s*taks[iıİI][td]\S*)?/gi, " ")
    .replace(/\b(?:TL|TRY|₺|sanal pos|pos|ref(?:erans)?(?: no)?|islem no|işlem no|taks[iıİI]t|provizyon|mastercard|visa|troy|e-?ticaret)\b[:.]?/gi, " ")
    .replace(/[*_|#]+/g, " ").replace(/\s+/g, " ").replace(/^[\s\-–,.:/]+|[\s\-–,.:/]+$/g, "").replace(/\s+(?:TR|TUR|TURKIYE|TÜRKİYE)$/i, "").trim();
  // Bankalar "MIGROS" yazar: içinde Türkçe harf geçmeyen satırda I harfi i okunur.
  if (a.length > 3 && !/[a-zçğıöşü]/.test(a)) a = (/[ÇĞİÖŞÜ]/.test(a) ? a.toLocaleLowerCase("tr-TR") : a.toLowerCase()).replace(/(^|[\s./&-])(\p{L})/gu, (t, b, h) => b + (h === "i" && !/[ÇĞİÖŞÜ]/.test(a) ? "I" : h.toLocaleUpperCase("tr-TR")));
  return a.slice(0, 60);
}
const taksitOku = (s) => { const m = s.match(/\b(\d{1,2})\s?\/\s?(\d{1,2})\b/); return m && +m[2] >= 2 && +m[2] <= 36 && +m[1] >= 1 && +m[1] <= +m[2] ? { no: +m[1], kac: +m[2] } : null; };

function turu(ad, isaret, kart) {
  const s = sadeYazi(ad);
  if (KART_ODEME.test(s)) return "odeme";
  if (BIRIKIM.test(s)) return "birikim";
  if (kart ? isaret === "+" && /\b(odeme|tahsilat)\b/.test(s) : isaret !== "-" && GELEN.test(s)) return kart ? "odeme" : "gelen";
  if (isaret === "+") return IADE.test(s) || kart ? "iade" : "gelen";
  if (NAKIT.test(s)) return "nakit";
  if (TRANSFER.test(s)) return "transfer";
  return IADE.test(s) && isaret !== "-" ? "iade" : "harcama";
}

// Hangi belge? Kart ekstresinin kendine özgü sözleri var.
function belgeTipi(yazi) {
  const s = sadeYazi(yazi.slice(0, 60000)), say = (l) => l.filter(k => s.includes(k)).length;
  return say(["donem borcu", "asgari", "son odeme tarihi", "hesap kesim", "kart limiti", "ekstre tarihi", "kart numarasi"]) > say(["bakiye", "iban", "hesap hareketleri", "vadesiz", "hesap no", "alacak"]) ? "kart" : "hesap";
}
const belgeYili = (yazi) => { const say = {}; (yazi.match(/\b20[2-4]\d\b/g) || []).forEach(y => { say[y] = (say[y] || 0) + 1; }); return +(Object.entries(say).sort((a, b) => b[1] - a[1])[0]?.[0] || new Date().getFullYear()); };

// Her satır: { date, ham, l: tutarlar }. İşaretler tüm belgeye bakılarak anlaşılır.
function isaretle(sat, tip) {
  const kart = tip === "kart";
  if (sat.some(x => x.yon)) return sat.map(x => ({ ...x, isaret: x.yon })); // borç ve alacak ayrı sütunda
  if (!kart && !sat.some(x => x.l[0].isaret === "-")) {
    // İşareti yazmayan hesap dökümü: yön, bakiyenin artıp azalmasından bulunur.
    const bak = sat.map(x => (x.l.length > 1 ? x.l[x.l.length - 1].n * (x.l[x.l.length - 1].isaret === "-" ? -1 : 1) : null));
    const eski = sat.length < 2 || sat[0].date <= sat[sat.length - 1].date;
    return sat.map((x, i) => {
      const o = eski ? bak[i - 1] : bak[i + 1], b = bak[i];
      if (o == null || b == null) return { ...x, isaret: x.l[0].isaret };
      return { ...x, isaret: Math.abs(b - o - x.l[0].n) < 0.02 ? "+" : Math.abs(o - b - x.l[0].n) < 0.02 ? "-" : x.l[0].isaret };
    });
  }
  // Kartta çoğunluk harcamadır: çoğu eksi yazılmışsa eksi harcama, artı ödeme demektir; değilse işaretli olan ödeme ya da iadedir.
  const eksi = sat.filter(x => x.l[0].isaret === "-").length, ters = kart && eksi <= sat.length / 2;
  return sat.map(x => ({ ...x, isaret: !kart ? x.l[0].isaret : ters ? (x.l[0].isaret ? "+" : "-") : x.l[0].isaret === "-" ? "-" : "+" }));
}

function topla(sat, yazi) {
  const tip = belgeTipi(yazi), satirlar = isaretle(sat, tip).map(x => {
    const ad = adTemizle(x.ham), t = taksitOku(x.ham);
    return { date: x.date, merchant: ad, amount: Math.round(x.l[0].n * 100) / 100, tur: turu(x.ham, x.isaret, tip === "kart"), ...(t ? { taksit: t } : {}) };
  }).filter(x => x.merchant.length > 1 && x.amount > 0);
  // Kart özeti: son ödeme günü ve dönem borcu varsa faturalara eklemek için.
  let sonOdeme = "", borc = 0;
  if (tip === "kart") for (const l of yazi.split("\n")) {
    const s = sadeYazi(l);
    if (!sonOdeme && /son odeme tarih/.test(s)) { const m = l.slice(l.search(/son\s+[öÖoO]deme/i)).match(/(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}\s+\p{L}{3,8}\s+\d{4})/u); if (m) sonOdeme = tarihAl(m[0]).date; }
    if (!borc && /donem borcu/.test(s) && !/onceki/.test(s)) borc = tutarlar(l.slice(Math.max(0, l.search(/borcu/i))))[0]?.n || 0;
  }
  return { tip, satirlar, sonOdeme, borc };
}

export function yaziOku(yazi) {
  const yil = belgeYili(yazi), sat = [];
  for (const ham of yazi.split("\n")) {
    let { date, kalan } = tarihAl(ham.trim(), yil);
    if (!date) continue;
    const iki2 = tarihAl(kalan.trim()); // valör tarihi
    if (iki2.date) kalan = iki2.kalan;
    const l = tutarlar(kalan);
    if (!l.length || DISI.test(sadeYazi(kalan.slice(0, 60)))) continue;
    const once = kalan.slice(0, l[0].yer), ad = /\p{L}{2}/u.test(once) ? once : kalan.replace(TUTAR, " ");
    sat.push({ date, ham: ad, l });
  }
  return topla(sat, yazi);
}

// Sütunlu belge: başlık satırı bulunursa sütunlar adıyla, bulunmazsa satır düz yazı gibi okunur.
export function tabloOku(tablo) {
  const yazi = tablo.map(r => r.map(h => (typeof h === "number" ? h.toFixed(2).replace(".", ",") : h)).join("  ")).join("\n");
  const bi = tablo.findIndex(r => { const s = r.map(h => sadeYazi(h)); return s.some(x => /\btarih/.test(x)) && s.some(x => /tutar|borc|miktar/.test(x)) && r.filter(h => String(h).trim()).length > 2; });
  if (bi < 0) return yaziOku(yazi);
  const b = tablo[bi].map(h => sadeYazi(h)), bul = (...k) => { for (const re of k) { const i = b.findIndex(x => re.test(x)); if (i >= 0) return i; } return -1; };
  const t = bul(/islem tarih/, /\btarih/), ad = bul(/aciklama/, /isyeri|uye is|magaza/, /detay/, /^islem$|islem adi|islem tipi|islem turu/), borc = bul(/^borc/, /harcama tutar/), alacak = bul(/^alacak/), tutar = bul(/tutar(?!.*(?:usd|eur|doviz|orijinal))/, /miktar/), taks = bul(/taksit/);
  const sayi = (h) => (typeof h === "number" ? h : parseTrNumber(h));
  const tarih = (h) => (typeof h === "number" && h > 36000 && h < 80000 ? new Date(Math.round((h - 25569) * 864e5)).toISOString().slice(0, 10) : tarihAl(String(h ?? "").trim(), belgeYili(yazi)).date);
  const sat = [];
  for (const r of tablo.slice(bi + 1)) {
    const date = tarih(r[t]);
    if (!date) continue;
    let n = null, yon = "";
    if (borc >= 0 && alacak >= 0) { const x = sayi(r[borc]), y = sayi(r[alacak]); n = x || y; yon = x ? "-" : "+"; } else n = sayi(r[tutar >= 0 ? tutar : borc]);
    if (!n) continue;
    const ham = `${ad >= 0 ? r[ad] : r.filter((h, i) => i !== t && typeof h === "string" && /\p{L}{2}/u.test(h)).sort((x, y) => y.length - x.length)[0] || ""} ${taks >= 0 ? r[taks] ?? "" : ""}`;
    if (DISI.test(sadeYazi(ham))) continue;
    const isaret = n < 0 ? "-" : /^\s*\+/.test(String(r[tutar] ?? "")) ? "+" : "";
    sat.push({ date, ham, yon, l: [{ n: Math.abs(n), isaret }] });
  }
  if (!sat.length) return yaziOku(yazi);
  // Tutarın işareti hesap dökümünde yönü söyler: en az bir eksi varsa işaretsizler gelen paradır.
  const s = topla(sat, `${yazi}\n`);
  if (s.tip === "hesap" && sat.some(x => x.l[0].isaret === "-")) s.satirlar.forEach((x, i) => { if (sat[i] && s.satirlar.length === sat.length && !sat[i].yon && !sat[i].l[0].isaret) x.tur = "gelen"; });
  return s;
}

function csvTablo(yazi) {
  const l = yazi.split(/\r?\n/).filter(x => x.trim()), ornek = l.slice(0, 30).join("\n"), say = (c) => ornek.split(c).length;
  const ayrac = [";", "\t", ",", "|"].map(c => [c, c === "," ? say(c) / 2 : say(c)]).sort((a, b) => b[1] - a[1])[0];
  if (ayrac[1] < 3) return null;
  return l.map(s => { const o = []; let c = "", t = false; for (const h of s) { if (h === '"') t = !t; else if (h === ayrac[0] && !t) { o.push(c.trim()); c = ""; } else c += h; } o.push(c.trim()); return o; });
}

// ---- xlsx: zip içindeki sayfayı tarayıcının kendi açıcısıyla okur ----
async function zipAc(buf) {
  const d = new DataView(buf), u = new Uint8Array(buf), out = {};
  let son = u.length - 22;
  while (son >= 0 && d.getUint32(son, true) !== 0x06054b50) son--;
  if (son < 0) throw new Error("zip");
  let p = d.getUint32(son + 16, true);
  for (let i = d.getUint16(son + 10, true); i > 0; i--) {
    const yontem = d.getUint16(p + 10, true), boy = d.getUint32(p + 20, true), adBoy = d.getUint16(p + 28, true), yer = d.getUint32(p + 42, true), ad = new TextDecoder().decode(u.subarray(p + 46, p + 46 + adBoy));
    p += 46 + adBoy + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
    if (!/sharedStrings\.xml$|worksheets\/sheet\d+\.xml$/.test(ad)) continue;
    const bas = yer + 30 + d.getUint16(yer + 26, true) + d.getUint16(yer + 28, true), veri = u.subarray(bas, bas + boy);
    out[ad] = yontem === 0 ? new TextDecoder().decode(veri) : await new Response(new Blob([veri]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
  }
  return out;
}
async function xlsxTablo(buf) {
  const z = await zipAc(buf), oku = (x) => new DOMParser().parseFromString(x, "application/xml"), hepsi = (e, t) => [...e.getElementsByTagNameNS("*", t)];
  const ortak = z["xl/sharedStrings.xml"] ? hepsi(oku(z["xl/sharedStrings.xml"]), "si").map(s => hepsi(s, "t").map(t => t.textContent).join("")) : [];
  return Object.keys(z).filter(k => /sheet\d+\.xml$/.test(k)).sort().map(k => hepsi(oku(z[k]), "row").map(r => {
    const s = [];
    hepsi(r, "c").forEach((c, i) => {
      const harf = (c.getAttribute("r") || "").replace(/\d/g, ""), sut = harf ? [...harf].reduce((n, h) => n * 26 + h.charCodeAt(0) - 64, 0) - 1 : i, tip = c.getAttribute("t"), v = hepsi(c, "v")[0]?.textContent ?? "";
      s[sut] = tip === "s" ? ortak[+v] ?? "" : tip === "inlineStr" ? hepsi(c, "t").map(t => t.textContent).join("") : tip === "str" || v === "" ? v : Number.isFinite(+v) ? +v : v;
    });
    return Array.from(s, h => h ?? "");
  })).sort((a, b) => b.length - a.length)[0] || [];
}

// ---- PDF: okuyucu yalnız gerekince yüklenir (kitaplik/pdf, Mozilla pdf.js 4.10.38) ----
let pdfHazir = null;
async function pdfYazi(buf, sifreSor) {
  pdfHazir ||= import("../kitaplik/pdf/pdf.min.js").then(k => { k.GlobalWorkerOptions.workerSrc = new URL("../kitaplik/pdf/pdf.worker.min.js", import.meta.url).href; return k; }).catch(e => { pdfHazir = null; throw e; });
  const k = await pdfHazir;
  let belge = null, sifre;
  for (let i = 0; !belge; i++) {
    try { belge = await k.getDocument({ data: new Uint8Array(buf.slice(0)), password: sifre, isEvalSupported: false, verbosity: 0 }).promise; }
    catch (e) {
      if (e?.name !== "PasswordException" || i > 3) throw e;
      sifre = await sifreSor(i > 0);
      if (!sifre) throw Object.assign(new Error("vazgec"), { vazgec: true });
    }
  }
  const satir = [];
  for (let n = 1; n <= Math.min(belge.numPages, 60); n++) {
    const s = await belge.getPage(n), l = [];
    for (const o of (await s.getTextContent()).items) {
      if (!o.str?.trim()) continue;
      const x = o.transform[4], y = o.transform[5], r = l.find(q => Math.abs(q.y - y) < 3);
      if (r) r.o.push({ x, w: o.width, s: o.str }); else l.push({ y, o: [{ x, w: o.width, s: o.str }] });
    }
    l.sort((a, b) => b.y - a.y).forEach(r => { let y = "", son = null; r.o.sort((a, b) => a.x - b.x).forEach(p => { y += (son === null ? "" : p.x - son > 6 ? "  " : p.x - son > 1 ? " " : "") + p.s; son = p.x + p.w; }); satir.push(y); });
    s.cleanup();
  }
  await belge.destroy();
  return satir.join("\n");
}

const coz = (buf) => {
  const u = new Uint8Array(buf);
  if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder("utf-16le").decode(buf);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { return new TextDecoder("windows-1254").decode(buf); }
};
// sifreSor(yanlisMi) → şifre ya da boş. Şifre saklanmaz.
export async function ekstreOku(dosya, sifreSor) {
  const buf = await dosya.arrayBuffer(), b = new Uint8Array(buf.slice(0, 8)), bas = String.fromCharCode(...b);
  if (bas.startsWith("%PDF")) { const y = await pdfYazi(buf, sifreSor); if (y.replace(/\s/g, "").length < 40) throw Object.assign(new Error("resim"), { resim: true }); return yaziOku(y); }
  if (bas.startsWith("PK")) return tabloOku(await xlsxTablo(buf));
  if (b[0] === 0xd0 && b[1] === 0xcf) throw Object.assign(new Error("eskiExcel"), { eskiExcel: true });
  const yazi = coz(buf).replace(/^\ufeff/, "");
  if (/<table/i.test(yazi)) return tabloOku([...new DOMParser().parseFromString(yazi, "text/html").querySelectorAll("tr")].map(r => [...r.cells].map(h => h.textContent.replace(/\s+/g, " ").trim())));
  const t = csvTablo(yazi);
  const s = t && tabloOku(t);
  return s?.satirlar.length ? s : yaziOku(yazi);
}
