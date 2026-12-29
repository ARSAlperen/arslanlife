// Kör labirent (v9.4.0): yolu yürüyen duvarları görmez, eşinin telefonundaki harita her şeyi gösterir.
// Labirent, eşyalar ve günün kuralı tarihten hesaplanır, iki telefonda aynıdır. Her labirentin tuzaksız ve süpürgesiz tam çözümü olduğu üretirken denetlenir.
// Koşu (kos) yalnız bu telefonda ve bellekte durur; hak ve en iyi sonuç oyunlar.js'nin yarım kaydındadır.
import { escapeHtml, profileDisplayName, todayISO } from "./state.js?v=9.48.10";
import { gunNo, zar } from "./gizem-bulmaca.js?v=9.48.10";

export const BOY = 8, SURE = 150, CAN = 3, HAK = 3, MIYAV = 3;
const YON = [[0, -1], [1, 0], [0, 1], [-1, 0]], TAM = 15, KAPI = BOY * BOY - 1;
export const KURAL = [
  { ad: "Yürüyen duvarlar", ikon: "🧱", kos: "Anahtarı alınca duvarlar yer değiştirir. Eski yolu unut.", rehber: "İki harita var: anahtardan önce ve sonra." },
  { ad: "Ayna günü", ikon: "🪞", kos: "Rehberin haritası aynadan yansıyor. Sağ dediğinde bir daha düşün.", rehber: "Bu harita sağı solu ters gösterir. Sağ gördüğün aslında sol." },
  { ad: "Buz günü", ikon: "🧊", kos: "Yer buz. Yürümeye başlayınca duvara kadar kayarsın.", rehber: "Yer buz: her adımda duvara kadar kayıyor. Nerede duracağını hesapla." },
  { ad: "Hayvan dili", ikon: "🐮", kos: "Rehberin yalnız hayvan sesi çıkarabilir. Hangi ses hangi yön, bulmak sana kalmış.", rehber: "Konuşmak yasak. Yalnız bu dört sesi çıkarabilirsin, ne anlama geldiğini söyleme." },
  { ad: "Unutkan kedi", ikon: "💭", kos: "Bulduğun duvarlar üç saniyede silinir.", rehber: "Bulduğu duvarları hemen unutuyor. Aynı yere ikinci kez çarptırma." }
];
export const gununKurali = (t) => gunNo(t) % KURAL.length;
const kx = (c) => c % BOY, ky = (c) => Math.floor(c / BOY);
const komsu = (c, d) => { const x = kx(c) + YON[d][0], y = ky(c) + YON[d][1]; return x < 0 || y < 0 || x >= BOY || y >= BOY ? -1 : y * BOY + x; };

// ---- üretim ----
function duvarlar(z, ek) {
  const acik = Array.from({ length: BOY * BOY }, () => [0, 0, 0, 0]), gor = new Set([0]), yig = [0];
  const ac = (c, d) => { acik[c][d] = 1; acik[komsu(c, d)][(d + 2) % 4] = 1; };
  while (yig.length) {
    const c = yig.at(-1), l = [0, 1, 2, 3].filter(d => komsu(c, d) >= 0 && !gor.has(komsu(c, d)));
    if (!l.length) { yig.pop(); continue; }
    const d = l[z(l.length)];
    ac(c, d); gor.add(komsu(c, d)); yig.push(komsu(c, d));
  }
  // Birkaç duvar daha açılır: tek yol kalmasın, tuzağın çevresinden dolanılabilsin.
  for (let i = 0; i < ek;) { const c = z(BOY * BOY), d = 1 + z(2); if (komsu(c, d) >= 0 && !acik[c][d]) { ac(c, d); i++; } }
  return acik;
}
// Bir hareketin geçtiği kareler. Buzda duvara, kapıya ya da duvarların değiştiği ana kadar kayar.
export function gecilen(acik, c, d, buz) { const l = []; while (acik[c][d]) { c = komsu(c, d); l.push(c); if (!buz || c === KAPI) break; } return l; }
const topla = (l, m, c) => (c === l.anahtar ? m | 1 : m) | (l.balik.includes(c) ? 2 << l.balik.indexOf(c) : 0);
// En kısa tam çözüm: anahtar ve üç balık alınıp kapıya varılır. Tuzağa ve süpürgenin yoluna hiç girmez. Dönen: yön listesi ya da null.
export function coz(l, yasak = new Set([...l.tuzak, ...l.tur]), hedef = TAM) {
  const once = new Int32Array(BOY * BOY * 16).fill(-1), sira = [0];
  once[0] = 0;
  for (let i = 0; i < sira.length; i++) {
    const s = sira[i], c = s >> 4, m = s & 15;
    if (c === KAPI && (m & hedef) === hedef) { const yol = []; for (let k = s; k; k = once[k] >> 2) yol.unshift(once[k] & 3); return yol; }
    for (let d = 0; d < 4; d++) {
      const g = gecilen(l.kat[m & 1 && l.kat[1] ? 1 : 0], c, d, l.buz);
      if (!g.length || g.some(k => yasak.has(k))) continue;
      const n = (g.at(-1) << 4) | g.reduce((a, k) => topla(l, a, k), m);
      if (once[n] < 0) { once[n] = (s << 2) | d; sira.push(n); }
    }
  }
  return null;
}
const bellek = {};
export function labirent(t, k) {
  const ad = `${t}-${k}`;
  if (bellek[ad]) return bellek[ad];
  const z = zar(`labirent2-${ad}`), kural = gununKurali(t), buz = kural === 2;
  for (;;) {
    const l = { kural, buz, kat: [duvarlar(z, buz ? 12 : 13)], tuzak: [], tur: [], balik: [], anahtar: 0 }, bos = [...Array(BOY * BOY).keys()].filter(c => c !== KAPI && kx(c) + ky(c) > 2);
    const al = (uygun = () => true) => { const u = bos.filter(uygun); if (!u.length) return -1; const c = u[z(u.length)]; bos.splice(bos.indexOf(c), 1); return c; };
    // Anahtar kapıdan ve başlangıçtan uzak bir köşede durur, yani yol hep dolambaçlıdır.
    l.anahtar = al(z(2) ? (c) => kx(c) >= 5 && ky(c) <= 2 : (c) => kx(c) <= 2 && ky(c) >= 5);
    // Süpürge ve ilk tuzak en kısa yolun üstüne konur: kestirmeden giden yakalanır.
    const duz = coz(l, new Set(), 1);
    if (!duz) continue;
    let c = 0;
    const yol = duz.flatMap(d => { const g = gecilen(l.kat[0], c, d, buz); c = g.at(-1); return g; }), n = yol.indexOf(l.anahtar), bas = 3 + z(Math.max(1, n - 8));
    l.tur = yol.slice(bas, bas + (buz ? 3 : 4));
    if (n < 8 || new Set(l.tur).size < l.tur.length || l.tur.length < 3 || l.tur.some(x => !bos.includes(x))) continue;
    if (kural === 0) { l.kat.push(duvarlar(z, 13)); l.tur.slice(1).forEach((b, i) => { const a = l.tur[i], d = [0, 1, 2, 3].find(e => komsu(a, e) === b); l.kat[1][a][d] = 1; l.kat[1][b][(d + 2) % 4] = 1; }); }
    l.tur.forEach(x => bos.splice(bos.indexOf(x), 1));
    l.balik = [al(), al(), al()];
    l.tuzak = [al(x => yol.includes(x)), al(), al(), al()];
    if ([...l.balik, ...l.tuzak].includes(-1)) continue;
    const cozum = coz(l);
    if (!cozum || cozum.length < (buz ? 13 : 28) || cozum.length > 52) continue;
    l.cozum = cozum;
    const ses = ["miyav", "hav hav", "möö", "vak vak"];
    l.ses = YON.map(() => ses.splice(z(ses.length), 1)[0]);
    return (bellek[ad] = l);
  }
}

// ---- koşu: saatten bağımsız kurallar, sınanabilsin diye ekrandan ayrı ----
export function yeniKosu(t, k) { return { t, l: labirent(t, k), c: 0, m: 0, can: CAN, kalan: SURE * 1000, duvar: {}, iz: new Set([0]), cukur: new Set(), miyav: MIYAV, eko: 0, sup: 0, supYon: 1, carp: 0, soz: "", son: null }; }
export const yildiz = (o) => (o.son !== "cikti" ? 0 : 1 + (o.m === TAM ? 1 : 0) + (o.can === CAN ? 1 : 0));
const supKare = (o) => o.l.tur[o.sup];
function yan(o, soz) { o.can--; o.soz = soz; o.olay = "yandi"; if (o.can <= 0) o.son = "can"; else { o.c = 0; o.iz.add(0); } }
export function supAdim(o) {
  if (o.sup + o.supYon < 0 || o.sup + o.supYon >= o.l.tur.length) o.supYon *= -1;
  o.sup += o.supYon;
  if (supKare(o) === o.c) yan(o, "Süpürge seni yakaladı! Başa döndün.");
}
export function adim(o, d) {
  const acik = o.l.kat[o.m & 1 && o.l.kat[1] ? 1 : 0], g = gecilen(acik, o.c, d, o.l.buz), once = o.m;
  o.olay = ""; o.soz = "";
  const son = g.at(-1) ?? o.c;
  // Buzda kayınca durduran duvar da görünür.
  if ((!g.length || (o.l.buz && son !== KAPI)) && komsu(son, d) >= 0) o.duvar[`${son},${d}`] = Date.now();
  if (!g.length) { o.carp++; o.kalan -= 4000; o.olay = "carpti"; o.soz = "Güm! Duvar, 4 saniye gitti."; }
  for (const c of g) {
    o.c = c; o.iz.add(c); o.m = topla(o.l, o.m, c);
    if (o.l.tuzak.includes(c)) { o.cukur.add(c); yan(o, "Çukura düştün! Başa döndün."); break; }
    if (c === supKare(o)) { yan(o, "Süpürgeye tosladın! Başa döndün."); break; }
  }
  if (!o.olay && o.m !== once) { o.olay = "aldi"; o.soz = (o.m & 1) && !(once & 1) ? (o.l.kat[1] ? "Anahtar sende! Duvarlar yer değiştirdi." : "Anahtar sende! Şimdi kapıya.") : "Balık!"; }
  if ((o.m & 1) && !(once & 1) && o.l.kat[1]) o.duvar = {};
  if (o.c === KAPI && !o.son) { if (o.m & 1) o.son = "cikti"; else o.soz = "Kapı kilitli. Önce anahtar."; }
  if (o.kalan <= 0 && !o.son) o.son = "sure";
}

// ---- çizim ----
const K = 40, W = BOY * K, KOD = "ABCDEFGH";
export const yer = (c) => `${KOD[kx(c)]}${ky(c) + 1}`;
const duvarYol = (c, d) => `M${kx(c) * K + (d === 1 ? K : 0)} ${ky(c) * K + (d === 2 ? K : 0)}${d % 2 ? "v" : "h"}${K}`;
const tamDuvar = (acik) => acik.map((a, c) => [1, 2].filter(d => komsu(c, d) >= 0 && !a[d]).map(d => duvarYol(c, d)).join("")).join("");
const orta = (c) => [kx(c) * K + K / 2, ky(c) * K + K / 2];
// ayna: konum yansır, simge ve yazı düz kalır.
const simge = (c, s, ayna, b = 22) => { const [x, y] = orta(c); return `<text x="${ayna ? W - x : x}" y="${y + b * 0.36}" font-size="${b}" text-anchor="middle">${s}</text>`; };
const kedi = (k) => (k === "alperen" ? "ra" : "luna");
// Kediler koyu tüylü: karanlık tahtada seçilsin diye arkalarında açık renk bir daire durur.
const kediResim = (k) => `<circle r="${K / 2 - 3}" fill="${k === "alperen" ? "#fde68a" : "#fbcfe8"}"/><image href="kedi/${kedi(k)}-bakan-0.webp" x="${-K / 2 + 5}" y="${-K / 2 + 5}" width="${K - 10}" height="${K - 10}"/>`;
const cerceve = (ic, ek = "") => `<svg class="lb-svg" viewBox="-16 -16 ${W + 20} ${W + 20}" ${ek}>${[...KOD].map((h, i) => `<text class="lb-kod" x="${i * K + K / 2}" y="-5">${h}</text><text class="lb-kod" x="-9" y="${i * K + K / 2 + 4}">${i + 1}</text>`).join("")}<rect width="${W}" height="${W}" rx="8" fill="#0b1226"/>${ic}<rect width="${W}" height="${W}" rx="8" fill="none" stroke="#94a3b8" stroke-width="4"/></svg>`;
export function haritaSvg(l, k, kat = 0) {
  const a = l.kural === 1, [p, q] = [orta(l.tur[0]), orta(l.tur.at(-1))], tur = l.tur.map(orta).map(([x, y]) => `${x},${y}`).join(" ");
  const sekil = `<polyline points="${tur}" fill="none" stroke="#f43f5e" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" opacity=".38"/><path d="${tamDuvar(l.kat[kat] || l.kat[0])}" stroke="#fbbf24" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  const [kxx, kyy] = orta(0);
  let r = cerceve(`${a ? `<g transform="translate(${W} 0) scale(-1 1)">${sekil}</g>` : sekil}${l.tuzak.map(c => simge(c, "🕳️", a)).join("")}${l.balik.map(c => simge(c, "🐟", a, 19)).join("")}${simge(l.anahtar, "🔑", a)}${simge(KAPI, "🚪", a, 24)}${simge(l.tur[1], "🧹", a, 18)}<g transform="translate(${a ? W - kxx : kxx} ${kyy})">${kediResim(k)}</g>`);
  // Aynada harfler de ters sırada yazılır, yoksa kare adları yürüyenin ekranıyla tutmaz.
  if (a) r = r.replace(/(<text class="lb-kod" x="[\d.]+" y="-5">)([A-H])/g, (_, b, h) => b + KOD[BOY - 1 - KOD.indexOf(h)]);
  return r;
}
function gorunen(o) {
  const an = Date.now(), acik = o.l.kat[o.m & 1 && o.l.kat[1] ? 1 : 0], eko = an < o.eko, yakin = (c) => Math.max(Math.abs(kx(c) - kx(o.c)), Math.abs(ky(c) - ky(o.c)));
  const bulunan = Object.entries(o.duvar).filter(([, z]) => o.l.kural !== 4 || an - z < 3000).map(([a]) => duvarYol(...a.split(",").map(Number))).join("");
  const yanki = eko ? acik.map((a, c) => (yakin(c) <= 2 ? [0, 1, 2, 3].filter(d => komsu(c, d) >= 0 && !a[d]).map(d => duvarYol(c, d)).join("") : "")).join("") : "";
  return {
    iz: [...o.iz].map(c => `<rect x="${kx(c) * K + 4}" y="${ky(c) * K + 4}" width="${K - 8}" height="${K - 8}" rx="8"/>`).join(""),
    duvar: `<path d="${bulunan}" stroke="#fbbf24"/><path d="${yanki}" stroke="#67e8f9"/>`,
    // Anahtarın yeri baştan belli değildir; eşya iki kare yakındayken ya da miyavlayınca görünür.
    esya: `${o.l.balik.map((c, i) => (o.m & (2 << i) || yakin(c) > 1 ? "" : simge(c, "🐟", 0, 19))).join("")}${o.m & 1 || yakin(o.l.anahtar) > (eko ? 2 : 1) ? "" : simge(o.l.anahtar, "🔑")}${simge(KAPI, o.m & 1 ? "🚪" : "🔒", 0, 24)}${o.l.tuzak.map(c => (o.cukur.has(c) || (eko && yakin(c) <= 2) ? simge(c, "🕳️") : "")).join("")}`,
    sup: yakin(supKare(o)) <= 2 ? 1 : 0
  };
}
const kaydir = (c) => { const [x, y] = orta(c); return `transform:translate(${x}px,${y}px)`; };
function kosuSvg(o, k) {
  const g = gorunen(o);
  return cerceve(`<defs><radialGradient id="lbFener"><stop offset="0" stop-color="#60a5fa" stop-opacity=".5"/><stop offset="1" stop-color="#60a5fa" stop-opacity="0"/></radialGradient></defs><g id="lbIz" fill="#1d4ed8" opacity=".33">${g.iz}</g><g id="lbIsik" class="lb-git" style="${kaydir(o.c)}"><circle r="${K * 2.1}" fill="url(#lbFener)"/></g><g id="lbDuvar" stroke-width="4.5" stroke-linecap="round" fill="none">${g.duvar}</g><g id="lbEsya">${g.esya}</g><g id="lbSup" class="lb-sup" style="${kaydir(supKare(o))};opacity:${g.sup}"><circle r="14" fill="#f43f5e"/><circle r="8" fill="#0b1226"/><circle r="3" fill="#fecdd3"/></g><g id="lbKedi" class="lb-git" style="${kaydir(o.c)}">${kediResim(k)}</g>`, `id="lbTahta"`);
}

// ---- ekran. dep: oyunlar.js'nin kayıt işlevleri ----
let dep = null, kos = null, saat = 0, harita = false, kat = 0, supSaat = 0, onceki = 0;
export function labirentKur(d) { dep = d; }
const el = (i) => document.getElementById(i);
const sureYaz = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const ustYazi = (o) => `<span>${"❤️".repeat(o.can)}${"🖤".repeat(CAN - o.can)}</span><b id="lbSaat">${sureYaz(o.kalan)}</b><span>${o.m & 1 ? "🔑" : "▫️"} ${[0, 1, 2].map(i => (o.m & (2 << i) ? "🐟" : "·")).join("")}</span>`;
const miyavYazi = (o) => `📣 Miyavla (${o.miyav})`;
function tazele() {
  const o = kos;
  if (!o || !el("lbTahta")) return;
  const g = gorunen(o);
  el("lbIz").innerHTML = g.iz; el("lbDuvar").innerHTML = g.duvar; el("lbEsya").innerHTML = g.esya;
  el("lbKedi").style.cssText = el("lbIsik").style.cssText = kaydir(o.c);
  el("lbSup").style.cssText = `${kaydir(supKare(o))};opacity:${g.sup}`;
  el("lbUst").innerHTML = ustYazi(o);
  el("lbSoz").textContent = o.soz || `${profileDisplayName()} şu an ${yer(o.c)} karesinde`;
  el("lbMiyav").textContent = miyavYazi(o);
  el("lbMiyav").disabled = !o.miyav;
}
function salla(ad) { const t = el("lbTahta"); if (!t || !ad) return; t.classList.remove("carpti", "yandi", "aldi"); void t.getBoundingClientRect(); t.classList.add(ad); }
function tik() {
  const an = Date.now(), o = kos;
  if (!o) { clearInterval(saat); return; }
  o.kalan -= an - onceki; onceki = an;
  if (an - supSaat >= 850) { supSaat = an; o.olay = ""; supAdim(o); salla(o.olay); }
  if (o.kalan <= 0 && !o.son) o.son = "sure";
  if (o.son) { bitti(); return; }
  tazele();
  el("lbSaat")?.classList.toggle("az", o.kalan < 20000);
}
function bitti() {
  const o = kos, y = dep.yarim("labirent"), n = yildiz(o), sn = Math.round(SURE - o.kalan / 1000), b = [1, 2, 3].filter(i => o.m & (1 << i)).length;
  clearInterval(saat); kos = null;
  if (o.t !== todayISO()) { dep.ciz(); return; }
  const yeni = { ...y, son: { neden: o.son, n, sn, b } };
  if (n && (!y.iyi || n > y.iyi.n || (n === y.iyi.n && sn < y.iyi.sn))) yeni.iyi = { n, sn, b };
  dep.yarimYaz("labirent", yeni);
  if (n === 3 || yeni.hak >= HAK) labYeter(); else dep.ciz();
}
export function labBasla() {
  const t = todayISO(), y = dep.yarim("labirent");
  if (kos || (y.hak || 0) >= HAK || dep.bitti(t)) return;
  // Hak başlarken düşer: uygulamayı kapatıp açmak yeni hak vermez.
  dep.yarimYaz("labirent", { ...y, hak: (y.hak || 0) + 1 });
  kos = yeniKosu(t, dep.ben()); onceki = supSaat = Date.now(); harita = false;
  clearInterval(saat); saat = setInterval(tik, 150);
  dep.ciz();
}
export function labYeter() { const i = dep.yarim("labirent").iyi; dep.bitir("labirent", i?.n || 0, i ? `${i.n}|${i.sn}|${i.b}` : "0"); }
export function oyunYuru(d) { if (!kos || kos.son || !YON[d]) return; adim(kos, d); salla(kos.olay); if (kos.son) bitti(); else tazele(); }
export function labMiyav() { if (!kos?.miyav) return; kos.miyav--; kos.eko = Date.now() + 2000; kos.soz = "Miyaaav! Duvarlar yankılandı."; tazele(); }
export function oyunHarita(v) { harita = Boolean(v); dep.ciz(); }
export function labKat(v) { kat = v ? 1 : 0; dep.ciz(); }
// Parmak: tahtada kaydırmak yürütür; parmağı kaldırmadan yön değiştirilebilir.
let par = null;
document.addEventListener("pointerdown", (e) => { if (e.target.closest?.("#lbTahta")) par = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
document.addEventListener("pointermove", (e) => {
  if (!par || e.pointerId !== par.id) return;
  const x = e.clientX - par.x, y = e.clientY - par.y;
  if (Math.max(Math.abs(x), Math.abs(y)) < 30) return;
  par.x = e.clientX; par.y = e.clientY;
  oyunYuru(Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0);
});
["pointerup", "pointercancel"].forEach(a => document.addEventListener(a, () => { par = null; }));

const YILDIZ = (n) => "⭐".repeat(n) + "☆".repeat(3 - n);
const sonucSoz = (v) => { const [n, sn, b] = String(v).split("|"); return sn === undefined ? (n === "0" ? "çıkamadı" : "çıktı") : `${YILDIZ(Number(n))}, ${sureYaz(sn * 1000)} içinde, ${b} balıkla`; };
const NEDEN = { can: "Canların bitti.", sure: "Süre doldu.", cikti: "Çıktın!" };
export function labirentHtml(t) {
  const ben = dep.ben(), a = dep.oku(t, "labirent", ben), b = dep.oku(t, "labirent", dep.esId()), es = escapeHtml(dep.es()), ku = KURAL[gununKurali(t)];
  const sekme = `<div class="oy-sekme"><button class="${harita ? "" : "sec"}" onclick="oyunHarita(0)">Ben yürüyorum</button><button class="${harita ? "sec" : ""}" onclick="oyunHarita(1)">Ben rehberim</button></div>`;
  const kart = (s) => `<div class="lb-kural"><span>${ku.ikon}</span><div><b>Bugün: ${ku.ad}</b><small>${s}</small></div></div>`;
  if (harita) {
    const l = labirent(t, dep.esId());
    return `${sekme}${kart(ku.rehber)}${ku.ikon === "🐮" ? `<div class="lb-ses">${["⬆️", "➡️", "⬇️", "⬅️"].map((o, i) => `<span>${o} ${l.ses[i]}</span>`).join("")}</div>` : ""}${l.kat[1] ? `<div class="oy-sekme"><button class="${kat ? "" : "sec"}" onclick="labKat(0)">Anahtardan önce</button><button class="${kat ? "sec" : ""}" onclick="labKat(1)">Anahtardan sonra</button></div>` : ""}${haritaSvg(l, dep.esId(), kat)}
      <small class="muted">${b ? `${es} bitirdi: ${sonucSoz(b.v)}.` : `${es} bunların hiçbirini görmüyor. Önce 🔑, sonra 🚪. 🕳️ çukur, kırmızı şerit süpürgenin gidip geldiği yol. Üç 🐟 bir yıldız eder.`}</small>`;
  }
  if (a) { const l = labirent(t, ben); return `${sekme}<div class="oy-skor"><b>${a.puan ? YILDIZ(a.puan) : "🙀"}</b><span>Sen</span><b>${b ? (b.puan ? YILDIZ(b.puan) : "🙀") : "?"}</b><span>${es}</span></div>${haritaSvg({ ...l, kural: -1 }, ben, 0)}<div class="kk-tamam">Sen: ${sonucSoz(a.v)}.${b ? ` ${es}: ${sonucSoz(b.v)}.` : ""}</div>`; }
  if (kos?.t === t) return `<div class="lb-ust" id="lbUst">${ustYazi(kos)}</div>${kosuSvg(kos, ben)}<div class="oy-adim" id="lbSoz">${escapeHtml(kos.soz || `${ku.ikon} ${ku.ad}. Sol üstten başla.`)}</div>
    <div class="oy-ok">${["⬆️", "➡️", "⬇️", "⬅️"].map((o, d) => `<button title="${["Yukarı", "Sağ", "Aşağı", "Sol"][d]}" onclick="oyunYuru(${d})">${o}</button>`).join("")}</div><button class="kk-d tam" id="lbMiyav" onclick="labMiyav()" ${kos.miyav ? "" : "disabled"}>${miyavYazi(kos)}</button>`;
  const y = dep.yarim("labirent"), hak = HAK - (y.hak || 0);
  return `${sekme}${kart(ku.kos)}${y.son ? `<div class="oy-not"><b>${NEDEN[y.son.neden]}</b> ${y.son.n ? `${YILDIZ(y.son.n)} ${sureYaz(y.son.sn * 1000)}` : `${hak} hakkın kaldı.`}</div>` : ""}
    <ul class="lb-liste"><li>🔑 Karanlıkta anahtarı bul, sonra kapıya koş.</li><li>⏳ ${sureYaz(SURE * 1000)} süren, üç canın var. Duvar 4 saniye yer.</li><li>🕳️ Çukur ve süpürge can alır, başa döndürür.</li><li>📣 Üç kez miyavlayabilirsin: çevrendeki duvarlar bir an görünür.</li></ul>
    ${hak > 0 ? `<button class="kk-d dolu tam" onclick="labBasla()">${y.hak ? `Bir daha (${hak} hak)` : "Işıkları söndür, başla"}</button>` : ""}${y.iyi || hak <= 0 ? `<button class="kk-d tam" onclick="labYeter()">${y.iyi ? `${YILDIZ(y.iyi.n)} bana yeter` : "Sonucu kaydet"}</button>` : ""}
    <small class="muted">⭐ çıkmak, ⭐ üç balığı toplamak, ⭐ hiç can kaybetmemek. Haritan ${es}'in telefonunda, “Ben rehberim” bölümünde. Yanında yoksa telefonla arasın.</small>`;
}
