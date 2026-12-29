// Yarışlı oyunlar: iğneyi batır, Ra'yı yakala, kaç tane, kedi kulesi. Sorular iki telefonda aynıdır, sonuç ikisi de bitince açılır.
import { zar } from "./gizem-bulmaca.js?v=9.48.10";
import { D, YENI, dugme, yaris, skor } from "./oyun-kap.js?v=9.48.10";
import { KAC, YER_TR, YER_DUNYA } from "./oyun-havuz-2.js?v=9.48.10";

const el = (i) => document.getElementById(i);
const kazanan = (a, b, es) => (Number(a.v) === Number(b.v) ? "Berabere!" : Number(a.v) > Number(b.v) ? "Kazandın! 🎉" : `${es} kazandı.`);

// ---- iğne: yarım "igne8" { l: [[boylam, enlem, km]], igne: [boylam, enlem], goster }, v "boylam,enlem,km;…" ----
let HARITA = null, BILGI = {}, istendi = false, buyuk = null;
const haritaYukle = () => { if (HARITA || istendi) return; istendi = true; Promise.all([import("./igne-harita.js?v=9.48.10"), import("./igne-bilgi.js?v=9.48.10")]).then(([m, b]) => { BILGI = b.BILGI; HARITA = m; D.ciz(); }).catch(() => { istendi = false; }); };
export function uzaklik([a, b], [c, d]) { const r = Math.PI / 180, h = Math.sin((d - b) * r / 2) ** 2 + Math.cos(b * r) * Math.cos(d * r) * Math.sin((c - a) * r / 2) ** 2; return Math.round(12742 * Math.asin(Math.sqrt(h))); }
// Her gün beşi Türkiye'den, üçü dünyadan. n === 5: eski sürümde oynanmış sonucun soruları (üç + iki).
export const IGNE = 8;
export const igneSoru = (t, n = IGNE) => [...D.sec("igneTr", YER_TR, t, n === 5 ? 3 : 5).map(x => ["TURKIYE", ...x]), ...D.sec("igneDunya", YER_DUNYA, t, n === 5 ? 2 : 3).map(x => ["DUNYA", ...x])].map(([h, ad, e, l]) => ({ h, ad, yer: [Number(l), Number(e)] }));
const kmOku = (v) => String(v).split(";").map(x => x.split(",").map(Number));
const toplam = (v) => kmOku(v).reduce((s, x) => s + x[2], 0);
const ortalama = (v) => toplam(v) / kmOku(v).length; // iki telefon farklı sürümdeyse yer sayısı da farklı olabilir
export function yerKarti(ad) {
  const [foto, soz] = BILGI[ad] || [];
  if (!soz) return "";
  const dosya = foto.split("/").at(-2);
  return `<figure class="ig-kart">${foto ? `<img src="${foto}" alt="${D.kod(ad)}" onerror="this.parentNode.classList.add('fotosuz')" /><a href="https://commons.wikimedia.org/wiki/File:${dosya}" target="_blank" rel="noopener">Fotoğraf: Wikimedia</a>` : ""}<figcaption>${D.kod(soz)}</figcaption></figure>`;
}
const km = (n) => `${n.toLocaleString("tr-TR")} km`;
function harita(h, igneler, tik) {
  if (!HARITA) { haritaYukle(); return D.bekle("Harita açılıyor…"); }
  const m = HARITA[h], b = buyuk && tik && h === "DUNYA" ? 3 : 1, w = m.en / b, y = m.boy / b, [ox, oy] = b > 1 ? m.yer(...buyuk) : [m.en / 2, m.boy / 2], x0 = Math.max(0, Math.min(m.en - w, ox - w / 2)), y0 = Math.max(0, Math.min(m.boy - y, oy - y / 2)), o = 1 / b * (m.en / 1000);
  const cizgi = igneler.length > 1 ? igneler.slice(1).map(i => `<path d="M${m.yer(...igneler[0].yer).join(" ")}L${m.yer(...i.yer).join(" ")}" stroke="#fff" stroke-width="${3 * o}" stroke-dasharray="${8 * o}"/>`).join("") : "";
  return `<svg class="ig-harita" data-h="${h}" data-kutu="${x0},${y0},${w},${y}" viewBox="${x0} ${y0} ${w} ${y}" ${tik ? `onclick="oyunYap('igne','dokun',event)"` : ""}><path d="${m.kara}" fill="#15803d" stroke="#bbf7d0" stroke-width="${1.5 * o}" fill-rule="evenodd"/>${m.sinir ? `<path d="${m.sinir}" fill="none" stroke="#bbf7d0" stroke-width="${o}" opacity=".5"/>` : ""}${cizgi}${igneler.map(i => { const [x, z] = m.yer(...i.yer); return `<g transform="translate(${x} ${z}) scale(${o * 1.6})"><path d="M0 0L-9 -20A11 11 0 1 1 9 -20Z" fill="${i.renk}" stroke="#111" stroke-width="2"/><circle cy="-25" r="4" fill="#fff"/></g>`; }).join("")}</svg>`;
}
YENI.igne = {
  ikon: "📍", ad: "İğneyi batır", alt: "Sekiz yer, resimli anlatım",
  puan: (a, b) => (b?.puan === undefined ? 1 : ortalama(a.v) <= ortalama(b.v) ? 3 : 1),
  yap: {
    dokun(e) {
      const s = e.currentTarget, r = s.getBoundingClientRect(), [x, y, w, h] = s.dataset.kutu.split(",").map(Number), yer = HARITA[s.dataset.h].geri(x + (e.clientX - r.left) / r.width * w, y + (e.clientY - r.top) / r.height * h).map(n => Math.round(n * 100) / 100);
      D.yarimYaz("igne8", { ...D.yarim("igne8"), igne: yer });
      if (s.dataset.h === "DUNYA") buyuk ||= yer; // Türkiye zaten ekranı doldurur
      D.ciz();
    },
    uzaklas() { buyuk = null; D.ciz(); },
    batir() { const y = D.yarim("igne8"), l = y.l || [], q = igneSoru(D.bugun())[l.length]; if (!y.igne || !q || y.goster) return; buyuk = null; D.yarimYaz("igne8", { l: [...l, [...y.igne, uzaklik(y.igne, q.yer)]], goster: 1 }); D.ciz(); },
    sonraki() { const l = D.yarim("igne8").l || []; if (l.length >= IGNE) { D.bitir("igne", 1, l.map(x => x.join(",")).join(";")); return; } D.yarimYaz("igne8", { l }); D.ciz(); }
  },
  html(t) {
    const a = D.oku(t, "igne", D.ben()), q = igneSoru(t, a ? kmOku(a.v).length : IGNE), b = D.oku(t, "igne", D.esId()), es = D.kod(D.es());
    if (a) {
      const x = kmOku(a.v), y = b ? kmOku(b.v) : null, i = toplam(a.v), j = b && toplam(b.v), esit = y?.length === x.length, fark = b && ortalama(a.v) - ortalama(b.v);
      return `${skor(km(i), b ? km(j) : "?", es)}<div class="kk-tamam">${b ? (!fark ? "Berabere!" : fark < 0 ? "Kazandın, iğnelerin daha yakın! 🎉" : `${es} daha yakına batırdı.`) : `Toplam sapman bu. ${es} de oynayınca kazanan belli olacak.`}</div>${esit ? q.map((s, n) => `<div class="kk-alt">${D.kod(s.ad)}: sen ${km(x[n][2])}, ${es} ${km(y[n][2])}</div>${harita(s.h, [{ yer: s.yer, renk: "#facc15" }, { yer: x[n], renk: "#3b82f6" }, { yer: y[n], renk: "#ec4899" }].map(p => ({ ...p, yer: p.yer.slice(0, 2) })))}${yerKarti(s.ad)}`).join("") + `<small class="muted">Sarı doğru yer, mavi senin, pembe ${es}'in iğnesi.</small>` : q.map((s, n) => `<div class="kk-is"><span class="kk-ik">📍</span><div><b>${D.kod(s.ad)}</b><small>${km(x[n][2])} uzağa batırdın</small></div></div>${yerKarti(s.ad)}`).join("")}`;
    }
    const y = D.yarim("igne8"), l = y.l || [], n = y.goster ? l.length - 1 : l.length, s = q[n];
    if (y.goster) return `<div class="oy-adim">${n + 1} / ${IGNE}</div><p class="oy-soru">${D.kod(s.ad)}</p>${harita(s.h, [{ yer: s.yer, renk: "#facc15" }, { yer: l[n].slice(0, 2), renk: "#3b82f6" }])}<div class="kk-tamam">${km(l[n][2])} uzakta${l[n][2] < (s.h === "DUNYA" ? 250 : 40) ? ". Tam isabet! 🎯" : "."}</div>${yerKarti(s.ad)}${dugme("igne", "sonraki", n < IGNE - 1 ? "Sıradaki yer" : "Bitir")}`;
    return `<div class="oy-adim">${n + 1} / ${IGNE}</div><p class="oy-soru"><b>${D.kod(s.ad)}</b> nerede?</p>${harita(s.h, y.igne ? [{ yer: y.igne, renk: "#3b82f6" }] : [], 1)}<div class="ig-alt">${y.igne ? dugme("igne", "batir", "Buraya batır", "", "dolu") : ""}${buyuk ? dugme("igne", "uzaklas", "Haritanın bütünü", "", "") : ""}</div><small class="muted">${s.h === "DUNYA" ? "Haritaya dokun, orası yaklaşır; bir daha dokunup yerini düzelt." : "Haritaya dokun, iğneyi istediğin kadar oynat."} Sekiz yerin toplamında en yakın olan kazanır.</small>`;
  }
};

// ---- Ra'yı yakala: 30 saniyelik akış tarihten gelir. yarım { hak, iyi, son }, v: puan ----
const RSURE = 30000, RHAK = 2;
export function raAkisi(t, hak) {
  const z = zar(`ra-${t}-${hak}`), l = [], dolu = Array(9).fill(0);
  for (let an = 500; an < RSURE - 500;) {
    const h = 1 - an / RSURE * 0.5, bos = dolu.map((d, i) => (d <= an ? i : -1)).filter(i => i >= 0), kac = an > 10000 && z(3) === 0 ? 2 : 1;
    for (let k = 0; k < kac && bos.length; k++) { const d = bos.splice(z(bos.length), 1)[0], s = z(100), sure = Math.round(1150 * h); l.push({ an, son: an + sure, d, ne: s < 62 ? "ra" : s < 82 ? "luna" : "salata" }); dolu[d] = an + sure + 120; }
    an += Math.round((620 + z(260)) * h);
  }
  return l;
}
const RP = { ra: 1, luna: -2, salata: -3 };
let ra = null;
const raIc = (ne) => (ne === "salata" ? "🥒" : ne ? `<img alt="" src="kedi/${ne}-bakan-0.webp" />` : "");
function raKare() {
  if (!ra) return;
  const an = Date.now() - ra.bas, kutu = el("raDelik");
  if (an >= RSURE) { const p = ra.p, y = D.yarim("ra"), iyi = Math.max(p, y.iyi ?? -99); ra = null; D.don("oy-ra", false); D.yarimYaz("ra", { ...y, iyi, son: p }); if ((y.hak || 0) >= RHAK) D.bitir("ra", 1, iyi); else D.ciz(); return; }
  if (kutu) {
    for (let d = 0; d < 9; d++) { const x = ra.l.find(i => i.d === d && i.an <= an && an < i.son && !i.vur), b = kutu.children[d]; if (b.dataset.ne !== (x?.ne || "")) { b.dataset.ne = x?.ne || ""; b.innerHTML = raIc(x?.ne); } }
    el("raSaat").textContent = `0:${String(Math.ceil((RSURE - an) / 1000)).padStart(2, "0")}`;
  }
  requestAnimationFrame(raKare);
}
YENI.ra = {
  ikon: "🐾", ad: "Ra'yı yakala", alt: "30 saniye, Luna'ya dokunma",
  puan: yaris,
  yap: {
    basla() { const y = D.yarim("ra"); if (ra || (y.hak || 0) >= RHAK || D.bitti("ra")) return; D.yarimYaz("ra", { ...y, hak: (y.hak || 0) + 1 }); ra = { t: D.bugun(), bas: Date.now(), p: 0, l: raAkisi(D.bugun(), y.hak || 0) }; D.ciz(); D.don("oy-ra", true); requestAnimationFrame(raKare); },
    vur(d) {
      if (!ra) return;
      const an = Date.now() - ra.bas, x = ra.l.find(i => i.d === d && i.an <= an && an < i.son && !i.vur), b = el("raDelik")?.children[d];
      if (!x || !b) return;
      x.vur = 1; ra.p += RP[x.ne];
      el("raPuan").textContent = ra.p;
      b.classList.remove("iyi", "kotu"); void b.offsetWidth; b.classList.add(x.ne === "ra" ? "iyi" : "kotu");
    },
    yeter() { D.bitir("ra", 1, D.yarim("ra").iyi ?? 0); }
  },
  html(t) {
    const a = D.oku(t, "ra", D.ben()), b = D.oku(t, "ra", D.esId()), es = D.kod(D.es()), y = D.yarim("ra"), h = RHAK - (y.hak || 0);
    if (a) return `${skor(a.v, b ? b.v : "?", es)}${b ? `<div class="kk-tamam">${kazanan(a, b, es)}</div>` : D.bekle("Puanın kayıtlı. O da oynayınca kazanan belli olacak.")}`;
    if (ra?.t === t) return `<div class="lb-ust"><b id="raSaat">0:30</b><span>Puan <b id="raPuan">${ra.p}</b></span></div><div class="ra-delik" id="raDelik">${Array.from({ length: 9 }, (_, i) => `<button aria-label="${i + 1}. delik" data-ne="" onpointerdown="oyunYap('ra','vur',${i})"></button>`).join("")}</div>`;
    return `<div class="ra-kim"><span><img alt="Ra" src="kedi/ra-bakan-0.webp" /><b>+1</b></span><span><img alt="Luna" src="kedi/luna-bakan-0.webp" /><b>−2</b></span><span><i>🥒</i><b>−3</b></span></div>${y.son !== undefined ? skor(y.son, y.iyi, "").replace("<span>Sen</span>", "<span>Son deneme</span>").replace("<span></span>", "<span>En iyin</span>") : ""}${h > 0 ? dugme("ra", "basla", y.hak ? `Bir daha (${h} hak)` : "Başla") : ""}${y.hak ? dugme("ra", "yeter", "Bu puan yeter", "", "tam") : ""}<small class="muted">Gittikçe hızlanır. İki hakkın var, en iyisi sayılır.</small>`;
  }
};

// ---- kaç tane: yarım { l: [[tahmin, pati]] , pati }, v "tahmin:pati;…" ----
const SORU = 5, PATI = 10;
const kacSoru = (t) => D.sec("kac", KAC, t, SORU);
const kacOku = (v) => String(v).split(";").map(x => x.split(":").map(Number));
export function kacKazanc(benim, onun, cevaplar) { return benim.map(([g, p], i) => (Math.abs(g - cevaplar[i]) <= Math.abs(onun[i][0] - cevaplar[i]) ? p : 0)); }
const topla = (l) => l.reduce((s, x) => s + x, 0);
YENI.kactane = {
  ikon: "⚖️", ad: "Kaç tane?", alt: "Tahmin et, patini ortaya koy",
  puan(a, b, t) { if (b?.puan === undefined) return 1; const c = kacSoru(t).map(s => Number(s[1])), x = kacOku(a.v), y = kacOku(b.v); return topla(kacKazanc(x, y, c)) >= topla(kacKazanc(y, x, c)) ? 3 : 1; },
  yap: {
    pati(n) { D.yarimYaz("kactane", { ...D.yarim("kactane"), pati: n }); D.ciz(); },
    koy() {
      const i = el("kcYaz"), s = (i?.value || "").trim().replace(/[.\s]/g, "").replace(",", "."), y = D.yarim("kactane"), l = y.l || [];
      if (s === "" || !Number.isFinite(Number(s))) { i?.focus(); return; }
      if (D.bitti("kactane")) return;
      i.value = "";
      const yeni = [...l, [Number(s), yeniPati(l, y.pati)]];
      D.yarimYaz("kactane", { l: yeni });
      if (yeni.length >= SORU) D.bitir("kactane", 1, yeni.map(x => x.join(":")).join(";")); else D.ciz();
    }
  },
  html(t) {
    const q = kacSoru(t), a = D.oku(t, "kactane", D.ben()), b = D.oku(t, "kactane", D.esId()), es = D.kod(D.es()), sayi = (n) => (n > 2100 || n % 1 ? n.toLocaleString("tr-TR") : String(n));
    if (a) {
      if (!b) return D.bekle("Tahminlerin kayıtlı. O da oynayınca cevaplar ve patiler açılacak.");
      const c = q.map(s => Number(s[1])), x = kacOku(a.v), y = kacOku(b.v), i = kacKazanc(x, y, c), j = kacKazanc(y, x, c);
      return `${skor(`${topla(i)} 🐾`, `${topla(j)} 🐾`, es)}<div class="kk-tamam">${kazanan({ v: topla(i) }, { v: topla(j) }, es)}</div>${q.map((s, n) => `<div class="kk-is"><span class="kk-ik">${i[n] && j[n] ? "🤝" : i[n] ? "✅" : "❌"}</span><div><b>${D.kod(s[0])} ${sayi(c[n])}</b><small>Sen ${sayi(x[n][0])} (${x[n][1]} pati), ${es} ${sayi(y[n][0])} (${y[n][1]} pati)</small></div></div>`).join("")}`;
    }
    const y = D.yarim("kactane"), l = y.l || [], n = l.length, s = q[n], son = n === SORU - 1, kalan = PATI - topla(l.map(x => x[1])), en = Math.min(5, kalan - (SORU - 1 - n)), p = yeniPati(l, y.pati);
    return `<div class="oy-adim">${n + 1} / ${SORU}, ${kalan} patin var</div><p class="oy-soru">${D.kod(s[0])}</p><div class="kc-sayi"><input id="kcYaz" inputmode="decimal" maxlength="9" placeholder="?" autocomplete="off" /><span>${D.kod(s[2])}</span></div><p class="kk-alt">Kaç pati koyuyorsun?</p><div class="kc-pati">${[1, 2, 3, 4, 5].map(i => `<button aria-label="${i} pati" class="${i <= p ? "sec" : ""}" ${i > en ? "disabled" : ""} onclick="oyunYap('kactane','pati',${i})">🐾</button>`).join("")}</div>${dugme("kactane", "koy", son ? "Koy ve bitir" : "Ortaya koy")}<small class="muted">Cevaba senden yakın olan çıkmazsa koyduğun patiler sende kalır. ${SORU} soruya toplam ${PATI} pati.</small>`;
  }
};
// Sonraki sorulara en az birer pati kalır.
function yeniPati(l, istek) { const en = Math.min(5, PATI - topla(l.map(x => x[1])) - (SORU - 1 - l.length)); return Math.max(1, Math.min(en, istek || Math.min(2, en))); }

// ---- kedi kulesi: yarım { hak, iyi, son }, v: kat ----
const KW = 320, KH = 420, KB = 58, KHAK = 3, KAYMA = 34;
let kule = null;
export const kuleYer = (n, an) => 160 + (92 + Math.min(40, n * 3)) * Math.sin(an / 1000 * (1.7 + Math.min(2.6, n * 0.13)));
export const kuleTut = (n, x, alt) => n === 0 || Math.abs(x - alt) <= KAYMA;
const resimler = {};
const kuleResim = (n) => { const ad = n % 2 ? "ra" : "luna"; if (!resimler[ad]) { resimler[ad] = new Image(); resimler[ad].src = `kedi/${ad}-bakan-0.webp`; } return resimler[ad]; };
function kuleKare() {
  const o = kule, c = el("klTuval");
  if (!o) return;
  if (!c) { requestAnimationFrame(kuleKare); return; }
  const g = c.getContext("2d"), an = Date.now(), n = o.kat.length, H = KB * 0.82, taban = KH - 24, hedefKam = Math.max(0, (n - 3) * H);
  o.kam += (hedefKam - o.kam) * 0.12;
  const y = (i) => taban - (i + 1) * H + o.kam, ciz = (i, x, yy, don = 0) => { const r = kuleResim(i); g.save(); g.translate(x, yy + KB / 2); g.rotate(don); if (r.complete && r.naturalWidth) g.drawImage(r, -KB / 2, -KB / 2, KB, KB); else { g.fillStyle = "#94a3b8"; g.fillRect(-KB / 2, -KB / 2, KB, KB); } g.restore(); };
  g.setTransform(c.width / KW, 0, 0, c.height / KH, 0, 0);
  const f = g.createLinearGradient(0, 0, 0, KH), d = Math.min(1, n / 20); f.addColorStop(0, d > 0.5 ? "#020617" : "#1e3a8a"); f.addColorStop(0.65, d > 0.5 ? "#1e1b4b" : "#7c3aed"); f.addColorStop(1, d > 0.5 ? "#4c1d95" : "#f472b6"); g.fillStyle = f; g.fillRect(0, 0, KW, KH);
  g.fillStyle = "#3f2a1c"; g.fillRect(0, taban + 4 + o.kam, KW, 400);
  o.kat.forEach((x, i) => { if (y(i) < KH + 10) ciz(i, x, y(i)); });
  if (o.dus) {
    const s = (an - o.dus.an) / 260, hy = y(n);
    if (o.dus.tuttu) { if (s >= 1) { const alt = o.kat.at(-1); if (n && Math.abs(o.dus.x - alt) < 5) { o.dus.x = alt; o.soz = "Tam!"; o.sozAn = an; } o.kat.push(o.dus.x); o.dus = null; o.bas = an; } else ciz(n, o.dus.x, 40 + (hy - 40) * s * s); }
    else if (s > 3.4) { kuleBitti(); return; } else ciz(n, o.dus.x + (o.dus.x > o.kat.at(-1) ? 1 : -1) * Math.max(0, s - 1) * 40, 40 + (hy - 40) * Math.min(1, s * s) + Math.max(0, s - 1) ** 2 * 120, Math.max(0, s - 1) * (o.dus.x > o.kat.at(-1) ? 1.6 : -1.6));
  } else { const x = kuleYer(n, an - o.bas); g.strokeStyle = "#e2e8f0"; g.lineWidth = 2; g.beginPath(); g.moveTo(160, -40); g.lineTo(x, 44); g.stroke(); ciz(n, x, 40); }
  g.fillStyle = "#fff"; g.font = "800 30px Inter, sans-serif"; g.textAlign = "left"; g.fillText(String(o.kat.length), 14, 38);
  if (an - (o.sozAn || 0) < 700) { g.font = "800 22px Inter, sans-serif"; g.textAlign = "center"; g.fillText(o.soz, 160, 150); }
  requestAnimationFrame(kuleKare);
}
function kuleBitti() { const n = kule.kat.length, y = D.yarim("kule"), iyi = Math.max(n, y.iyi || 0); kule = null; D.don("oy-kule", false); D.yarimYaz("kule", { ...y, iyi, son: n }); if ((y.hak || 0) >= KHAK) D.bitir("kule", 1, iyi); else D.ciz(); }
YENI.kule = {
  ikon: "🗼", ad: "Kedi kulesi", alt: "Zamanında bırak, en yükseği kur",
  puan: yaris,
  yap: {
    basla() { const y = D.yarim("kule"); if (kule || (y.hak || 0) >= KHAK || D.bitti("kule")) return; D.yarimYaz("kule", { ...y, hak: (y.hak || 0) + 1 }); kuleResim(0); kuleResim(1); kule = { t: D.bugun(), kat: [], bas: Date.now(), kam: 0, dus: null }; D.ciz(); D.don("oy-kule", true); requestAnimationFrame(kuleKare); },
    birak() { const o = kule; if (!o || o.dus) return; const n = o.kat.length, x = kuleYer(n, Date.now() - o.bas); o.dus = { x, an: Date.now(), tuttu: kuleTut(n, x, o.kat.at(-1)) }; },
    yeter() { D.bitir("kule", 1, D.yarim("kule").iyi || 0); }
  },
  html(t) {
    const a = D.oku(t, "kule", D.ben()), b = D.oku(t, "kule", D.esId()), es = D.kod(D.es()), y = D.yarim("kule"), h = KHAK - (y.hak || 0);
    if (a) return `${skor(`${a.v} kedi`, b ? `${b.v} kedi` : "?", es)}${b ? `<div class="kk-tamam">${kazanan(a, b, es)}</div>` : D.bekle("Kulen kayıtlı. O da oynayınca kazanan belli olacak.")}`;
    if (kule?.t === t) return `<canvas class="kl-tuval" id="klTuval" width="${KW * 2}" height="${KH * 2}" onpointerdown="oyunYap('kule','birak')"></canvas><small class="muted">Bırakmak için dokun.</small>`;
    return `<div class="kl-ornek">${["luna", "ra", "luna"].map((k, i) => `<img alt="" src="kedi/${k}-bakan-0.webp" style="margin-left:${[14, -10, 0][i]}px" />`).join("")}</div>${y.son !== undefined ? `<div class="oy-not">Son kulen ${y.son} kedi, en iyin ${y.iyi}.</div>` : ""}${h > 0 ? dugme("kule", "basla", y.hak ? `Bir daha (${h} hak)` : "Başla") : ""}${y.hak ? dugme("kule", "yeter", "Bu kule yeter", "", "tam") : ""}<small class="muted">Sallanan kediyi alttakinin üstüne bırak. Fazla yana düşerse kule biter, yükseldikçe hızlanır.</small>`;
  }
};
