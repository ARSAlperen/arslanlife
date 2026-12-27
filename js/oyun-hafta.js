// Günlere yayılan oyunlar: mama avı (hafta boyu, günde beş atış) ve dört pati (vakit buldukça birer hamle).
// shared.oyun: "mama-<hafta % 2>-<profil>" { t: pazartesi, g: saklandığı gün, yer: "0,1,2|…", atis: "5,9" } ve tek kayıt "dortpati" { t, no, h: "3342", bas, k: { alperen, zeynep } }.
import { zar } from "./gizem-bulmaca.js?v=9.7.0";
import { D, YENI, dugme, karsi, skor } from "./oyun-kap.js?v=9.7.0";

// ---- mama avı: 7x7, üç, iki ve iki kutuluk mamalar ----
const N = 7, BOY = [3, 2, 2], KUTU = 7, GUNLUK = 5;
const mamaKayit = (bas, k) => { const x = D.kayit(`mama-${D.hafta(bas) % 2}-${k}`); return x?.t === bas ? x : null; };
const kutular = (yer) => String(yer || "").split("|").map(g => g.split(",").map(Number));
const sayilar = (s) => String(s || "").split(",").filter(Boolean).map(Number);
export function mamaDiz(z) {
  for (;;) {
    const dolu = new Set(), l = [];
    for (const b of BOY) {
      const yan = z(2), x = z(yan ? N - b + 1 : N), y = z(yan ? N : N - b + 1), g = Array.from({ length: b }, (_, i) => (yan ? y * N + x + i : (y + i) * N + x));
      if (g.some(c => dolu.has(c))) break;
      g.forEach(c => dolu.add(c)); l.push(g);
    }
    if (l.length === BOY.length) return l.map(g => g.join(",")).join("|");
  }
}
const bulunan = (atis, yer) => { const s = new Set(kutular(yer).flat()); return sayilar(atis).filter(c => s.has(c)).length; };
// Av, ikisi de saklayınca başlar; o günden sonra her gün beş atış eklenir, kullanılmayan kaybolmaz.
const hakKac = (t, x, o) => (D.gunFark(x.g > o.g ? x.g : o.g, t) + 1) * GUNLUK - sayilar(x.atis).length;
// Haftalık puan: hepsini bulan 5, bulamayan iki kutuya bir.
export function mamaPuani(bas, k) { const x = mamaKayit(bas, k), o = mamaKayit(bas, karsi(k)); if (!x || !o) return 0; const n = bulunan(x.atis, o.yer); return n >= KUTU ? 5 : Math.floor(n / 2); }
let diz = "";
const izgara = (kare) => `<div class="mm-izgara">${Array.from({ length: N * N }, (_, i) => kare(i)).join("")}</div>`;
YENI.mama = {
  ikon: "🥫", ad: "Mama avı", alt: "Hafta boyu, günde beş atış", hafta: true,
  durum(t) {
    const bas = D.pazartesi(t), m = mamaKayit(bas, D.ben()), o = mamaKayit(bas, D.esId());
    if (!m) return [o ? `${D.es()} mamalarını sakladı, sen de sakla` : "Bu haftanın mamalarını sakla", true];
    if (!o) return [`${D.es()} mamalarını daha saklamadı`, false];
    const n = bulunan(m.atis, o.yer), h = hakKac(t, m, o);
    return n >= KUTU ? ["Bütün mamaları buldun 🎉", false] : [`${n}/${KUTU} buldun, ${h ? `${h} atışın var` : "yarın beş atış daha"}`, h > 0];
  },
  yap: {
    karistir() { diz = mamaDiz((n) => Math.floor(Math.random() * n)); D.ciz(); },
    sakla() {
      const t = D.bugun(), bas = D.pazartesi(t);
      if (mamaKayit(bas, D.ben()) || !diz) return;
      D.yaz(`mama-${D.hafta(bas) % 2}-${D.ben()}`, { t: bas, g: t, yer: diz, atis: "" });
      diz = "";
      if (!mamaKayit(bas, D.esId())) D.haber("🥫 Mama avı başladı", `${D.adim()} mamalarını sakladı. Sen de sakla, av başlasın.`, "mama");
      D.ciz();
    },
    at(i) {
      const t = D.bugun(), bas = D.pazartesi(t), m = mamaKayit(bas, D.ben()), o = mamaKayit(bas, D.esId()), l = sayilar(m?.atis);
      if (!m || !o || l.includes(i) || hakKac(t, m, o) <= 0 || bulunan(m.atis, o.yer) >= KUTU) return;
      const atis = [...l, i].join(","), once = bulunan(m.atis, o.yer), n = bulunan(atis, o.yer), { id, updatedAt, ...v } = m;
      D.yaz(id, { ...v, atis });
      if (n > once) navigator.vibrate?.(40);
      if (n >= KUTU) D.haber("🥫 Mamaların bitti", `${D.adim()} sakladığın bütün mamaları buldu!`, "mama");
      else if (hakKac(t, { ...v, atis }, o) === 0) D.haber("🥫 Mama avı", `${D.adim()} atışlarını yaptı, ${n} mama buldu. Sıra sende.`, "mama");
      D.ciz();
    }
  },
  html(t) {
    const bas = D.pazartesi(t), m = mamaKayit(bas, D.ben()), o = mamaKayit(bas, D.esId()), es = D.kod(D.es()), g = D.pazartesi(D.gunEkle(bas, -1)), gm = mamaKayit(g, D.ben()), go = mamaKayit(g, D.esId());
    const gecen = gm && go ? `<div class="oy-not">Geçen hafta sen ${bulunan(gm.atis, go.yer)}, ${es} ${bulunan(go.atis, gm.yer)} kutu buldu.</div>` : "";
    if (!m) { diz ||= mamaDiz(zar(`mama-${bas}-${D.ben()}`)); const s = new Set(kutular(diz).flat()); return `${gecen}<p class="oy-soru">Mamalarını nereye saklayacaksın?</p>${izgara(i => `<i class="${s.has(i) ? "mama" : ""}">${s.has(i) ? "🥫" : ""}</i>`)}<div class="ig-alt">${dugme("mama", "karistir", "🔀 Başka yere", "", "")}${dugme("mama", "sakla", "Buraya sakla", "", "dolu")}</div><small class="muted">${es} bunları arayacak, sen de onunkileri. Günde beş atış, kullanmadığın ertesi güne kalır. Pazar gecesi biter.</small>`; }
    const kendi = (x) => { const s = new Set(kutular(m.yer).flat()), a = new Set(sayilar(x?.atis)); return `<div class="kk-alt">Senin mamaların${x ? `, ${es} ${bulunan(x.atis, m.yer)} tanesini buldu` : ""}</div><div class="mm-ufak">${izgara(i => `<i class="${s.has(i) ? (a.has(i) ? "yendi" : "mama") : a.has(i) ? "bos" : ""}">${s.has(i) ? (a.has(i) ? "😿" : "🥫") : a.has(i) ? "·" : ""}</i>`)}</div>`; };
    if (!o) return `${gecen}${D.bekle(`${D.es()} de saklayınca av başlayacak.`)}${kendi(null)}`;
    const l = new Set(sayilar(m.atis)), s = new Set(kutular(o.yer).flat()), n = bulunan(m.atis, o.yer), h = hakKac(t, m, o), son = kutular(o.yer), bitti = (i) => son.find(x => x.includes(i))?.every(c => l.has(c));
    return `${gecen}${skor(`${n}/${KUTU}`, `${bulunan(o.atis, m.yer)}/${KUTU}`, es)}<p class="oy-soru">${n >= KUTU ? "Hepsini buldun! 🎉" : h ? `${es} nereye sakladı? <b>${h} atışın var</b>` : "Bugünkü atışların bitti, yarın beş tane daha."}</p>${izgara(i => (l.has(i) ? `<i class="${s.has(i) ? (bitti(i) ? "tam" : "mama") : "bos"}">${s.has(i) ? "🥫" : "·"}</i>` : `<button aria-label="${"ABCDEFG"[i % N]}${Math.floor(i / N) + 1}" ${h && n < KUTU ? "" : "disabled"} onclick="oyunYap('mama','at',${i})"></button>`))}<small class="muted">Üçlü bir, ikili iki mama var. Yeşil olan bütünüyle bulundu.</small>${kendi(o)}`;
  }
};

// ---- dört pati ----
const SU = 7, SA = 6;
export function dortTahta(h) { const s = Array.from({ length: SU }, () => []); [...h].forEach((c, i) => s[c]?.push(i % 2)); return s; }
export function dortKazanan(h) {
  const s = dortTahta(h), al = (x, y) => s[x]?.[y];
  for (let x = 0; x < SU; x++) for (let y = 0; y < SA; y++) { const k = al(x, y); if (k === undefined) continue; for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) if ([1, 2, 3].every(n => al(x + a * n, y + b * n) === k)) return { k, l: [0, 1, 2, 3].map(n => `${x + a * n},${y + b * n}`) }; }
  return null;
}
const dort = () => D.kayit("dortpati") || { no: 0, h: "", bas: "alperen", k: { alperen: 0, zeynep: 0 } };
const dortSira = (o) => (o.h.length % 2 ? karsi(o.bas) : o.bas), dolu = (o) => o.h.length >= SU * SA;
YENI.dortpati = {
  ikon: "🔴", ad: "Dört pati", alt: "Dört kediyi yan yana getir", hafta: true,
  durum() { const o = dort(), w = dortKazanan(o.h); return w || dolu(o) ? ["Oyun bitti, yenisi hazır", true] : dortSira(o) === D.ben() ? ["Sıra sende", true] : [`${D.es()} düşünüyor`, false]; },
  yap: {
    at(c) {
      const o = dort();
      if (dortSira(o) !== D.ben() || dortKazanan(o.h) || dortTahta(o.h)[c].length >= SA) return;
      const h = o.h + c, w = dortKazanan(h);
      D.yaz("dortpati", { t: D.bugun(), no: o.no, h, bas: o.bas, k: w ? { ...o.k, [D.ben()]: (o.k[D.ben()] || 0) + 1 } : o.k });
      D.haber("🔴 Dört pati", w ? `${D.adim()} dört kediyi yan yana getirdi!` : `${D.adim()} oynadı, sıra sende.`, "dortpati");
      D.ciz();
    },
    // Yeni oyuna kaybeden başlar; iki telefon aynı anda bassa da aynı kayıt çıkar.
    yeni() { const o = dort(), w = dortKazanan(o.h); if (!w && !dolu(o)) return; D.yaz("dortpati", { t: D.bugun(), no: o.no + 1, h: "", bas: w ? karsi(w.k ? karsi(o.bas) : o.bas) : karsi(o.bas), k: o.k }); D.ciz(); }
  },
  html() {
    const o = dort(), s = dortTahta(o.h), w = dortKazanan(o.h), sen = dortSira(o) === D.ben(), es = D.kod(D.es()), son = Number(o.h.at(-1)), kim = (i) => (i ? karsi(o.bas) : o.bas), ked = { alperen: "ra", zeynep: "luna" };
    return `${skor(o.k[D.ben()] || 0, o.k[D.esId()] || 0, es)}<p class="oy-soru">${w ? (kim(w.k) === D.ben() ? "Kazandın! 🎉" : `${es} kazandı.`) : dolu(o) ? "Tahta doldu, berabere." : sen ? `Sıra sende, senin kedin ${D.ben() === "alperen" ? "Ra" : "Luna"}` : `${es} oynayacak`}</p>
      <div class="dp-tahta">${s.map((l, x) => `<button aria-label="${x + 1}. sütun" ${sen && !w && l.length < SA ? "" : "disabled"} onclick="oyunYap('dortpati','at',${x})">${Array.from({ length: SA }, (_, i) => { const y = SA - 1 - i, k = l[y]; return `<i class="${k === undefined ? "" : kim(k)} ${w?.l.includes(`${x},${y}`) ? "dort" : ""} ${x === son && y === l.length - 1 ? "son" : ""}">${k === undefined ? "" : `<img alt="" src="kedi/${ked[kim(k)]}-bakan-0.webp" />`}</i>`; }).join("")}</button>`).join("")}</div>
      ${w || dolu(o) ? dugme("dortpati", "yeni", "Yeni oyun") : ""}<small class="muted">Sütuna dokun, kedin en alta iner. Hamleni yapınca ${es}'e haber gider, acelesi yok.</small>`;
  }
};
