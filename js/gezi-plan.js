// Gezinin günlerini kurar: yakın yerler aynı güne düşer, kapalı olan güne konmaz, gün batımı en güzel noktaya denk gelir. Hesap burada, yapay zekaya sorulmaz.
import { metre } from "./yer.js?v=8.90.2";

export const dk = (s) => { const m = String(s || "").match(/^(\d{1,2}):(\d\d)$/); return m ? m[1] * 60 + Number(m[2]) : null; };
export const saat = (d) => { const x = ((Math.round(d) % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`; };
const bes = (d) => Math.ceil(d / 5) * 5;
// Kuş uçuşu mesafe sokakta yaklaşık üçte bir uzar; dakikada 75 metre yürünür.
export const yurume = (a, b) => (a?.lat && b?.lat ? Math.round(metre(a, b) * 1.3 / 75) : null);
// Yarım saatten uzun yürüyüş yerine toplu taşıma sayılır.
export const yolDk = (a, b) => { const y = yurume(a, b); return y == null ? 20 : y <= 30 ? Math.max(3, y) : Math.min(60, Math.round(12 + y / 4)); };
export const haftaGun = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay() || 7;
export const gunEkle = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const acikMi = (y, hg) => !(y.kapali || []).includes(hg);
const enYakin = (l, a) => l.reduce((e, x) => (!e || metre(x, a) - (x.o || 1) * 150 < metre(e, a) - (e.o || 1) * 150 ? x : e), null);

// gunler: [{ tarih, s, bas, son, batim, merkez }]; yerler: konumu bilinen yerler. Dönen: her gün için [{ y: kimlik, t: "09:30" }].
export function planla(gunler, yerler, kullan = new Set()) {
  const uygun = (tur, g, ek = () => true) => yerler.filter(y => y.tur === tur && y.s === g.s && y.lat && !kullan.has(y.id) && acikMi(y, haftaGun(g.tarih)) && ek(y));
  // Yerler günlere eşit yayılır ki son günler boş kalmasın.
  const pay = (s) => Math.min(4, Math.max(2, Math.ceil(yerler.filter(y => y.tur === "gor" && y.s === s && y.lat && y.iyi !== "gunbatimi" && y.iyi !== "aksam").length / gunler.filter(g => g.s === s).length)));
  return gunler.map((g) => {
    const l = [], koy = (y, t, sure) => { l.push({ y: y.id, t: saat(t) }); kullan.add(y.id); konum = y; return t + sure; };
    let konum = g.merkez, t = g.bas;
    const son = g.son, batim = g.batim;
    // Günün gezilecekleri: en önemli yerden başlanır, yanına en yakınları eklenir.
    const yer = Math.max(0, Math.min(son, 18 * 60 + 30) - t - 80);
    const secim = [];
    let top = 0;
    while (secim.length < pay(g.s)) {
      const aday = uygun("gor", g, y => !secim.includes(y) && y.iyi !== "gunbatimi" && y.iyi !== "aksam");
      const x = secim.length ? enYakin(aday.filter(y => metre(y, secim[0]) < 4500 || y.o === 3), secim[0]) : [...aday].sort((a, b) => (b.o || 1) - (a.o || 1) || metre(a, konum) - metre(b, konum))[0];
      if (!x || top + (x.dk || 60) + 20 > yer) break;
      secim.push(x); top += (x.dk || 60) + 20;
    }
    const altin = batim && batim > t + 60 && batim < son ? enYakin(uygun("gor", g, y => y.iyi === "gunbatimi" && !secim.includes(y)), secim.at(-1) || konum) : null;
    if (t <= 600) { const k = enYakin([...uygun("ye", g, y => (y.ogun || []).includes("kahvalti")), ...uygun("ic", g, y => y.ic === "kahve")], secim[0] || konum); if (k) t = koy(k, bes(t), 40); }
    let yemek = t >= 14 * 60 + 30, kahve = false;
    const ogle = () => { const a = uygun("ye", g, y => !(y.ogun || []).length || y.ogun.some(o => o === "ogle" || o === "atistir")), k = enYakin(a.filter(y => y.fiyat !== "€€€"), konum) || enYakin(a, konum); yemek = true; if (k && metre(k, konum) < 6000) t = koy(k, bes(t + yolDk(konum, k)), 70); };
    const kalan = [...secim];
    while (kalan.length) {
      if (!yemek && t >= 12 * 60 + 10) ogle();
      const x = enYakin(kalan, konum);
      kalan.splice(kalan.indexOf(x), 1);
      const b = bes(t + yolDk(konum, x));
      if (altin && b + (x.dk || 60) > batim - 40) continue;
      t = koy(x, b, x.dk || 60);
      if (yemek && !kahve && t >= 15 * 60 + 30 && t < 17 * 60 && kalan.length) { const k = enYakin(uygun("ic", g, y => y.ic === "kahve"), konum); if (k && metre(k, konum) < 900) { t = koy(k, bes(t + yolDk(konum, k)), 35); kahve = true; } }
    }
    if (!yemek && t < 15 * 60 && son > t + 70) { t = Math.max(t, 12 * 60 + 15); ogle(); }
    if (altin) t = koy(altin, Math.max(bes(t + yolDk(konum, altin)), bes(batim - 45)), 55);
    // Kışın güneş erken batar: akşam yemeğine kadar yakındaki kapalı bir yer, o yoksa bir kahve.
    const bos = Math.min(son, 19 * 60);
    if (bos - t > 75) {
      const m = enYakin(uygun("gor", g, y => !y.acik && y.o < 3 && y.iyi !== "sabah" && t + yolDk(konum, y) + (y.dk || 60) <= 18 * 60), konum);
      if (m && metre(m, konum) < 8000) t = koy(m, bes(t + yolDk(konum, m)), m.dk || 60);
      const k = bos - t > 60 && enYakin(uygun("ic", g, y => y.ic === "kahve"), konum);
      if (k && metre(k, konum) < 8000) t = koy(k, bes(t + yolDk(konum, k)), 40);
    }
    if (son >= 20 * 60) {
      const a = uygun("ye", g, y => !(y.ogun || []).length || y.ogun.includes("aksam")), k = enYakin(a, konum);
      if (k) t = koy(k, bes(Math.max(t + yolDk(konum, k), 19 * 60)), 90);
      const b = son >= 21 * 60 + 30 && enYakin(uygun("ic", g, y => y.ic !== "kahve"), konum);
      if (b && metre(b, konum) < 4000) koy(b, bes(Math.max(t + yolDk(konum, b), 20 * 60 + 45)), 75);
    }
    return l;
  });
}
// Duraklar arası yolu hesaplar; saati geçmişe düşen durağı ileri iter, elle verilen saate dokunmaz.
export function ilerlet(l, bul) {
  let t = 0, once = null;
  return l.map(d => {
    const y = bul(d.y), en = once ? bes(t + yolDk(once, y)) : 0, b = d.sabit ? dk(d.t) : Math.max(dk(d.t) ?? en, en);
    if (y) { t = b + (y.tur === "gor" ? y.dk || 60 : y.tur === "ye" ? 70 : 45); once = y; }
    return { ...d, t: saat(b) };
  });
}
// En az şey kaçıracak durak: önemi düşük, yolu uzun olan.
export function atlanacak(l, bul) {
  const a = l.map((d, i) => ({ d, y: bul(d.y), i })).filter(x => x.y && !x.d.bitti && x.y.tur === "gor");
  return a.length ? a.sort((p, q) => (p.y.o || 1) - (q.y.o || 1) || (q.y.dk || 0) - (p.y.dk || 0))[0] : null;
}
