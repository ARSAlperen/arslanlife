// Günün gizeminin bulmacası (24 Aralık 2026'dan beri). Yalnız tarihten hesaplanır: iki telefonda aynıdır, tek çözümü olduğu denetlenir.
// Zorluk haftanın gününe göre artar. Bazı günler tanıklardan biri ya da ikisi yalan söyler; suçlu, tam o kadar tanığı yalancı çıkaran kişidir.
export const YENI_GUN = "2026-12-24";
export const gunNo = (t) => Math.round(Date.parse(`${t}T00:00:00Z`) / 864e5);
export function zar(tohum) { let s = [...tohum].reduce((t, c) => (Math.imul(t, 33) + c.charCodeAt(0)) >>> 0, 5381); return (n) => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; }; }

// deger: [kartta, doğru sözü, yanlış sözü, ad hâli]; ayni: [başka biriyle aynıysa, değilse]
export const OZELLIK = [
  { ad: "boy", ayni: ["aynı boydaydı", "aynı boyda değildi"], deger: [["uzun boylu", "uzun boyluydu", "uzun boylu değildi", "uzun boy"], ["kısa boylu", "kısa boyluydu", "kısa boylu değildi", "kısa boy"]] },
  { ad: "el", ayni: ["elinde aynı şeyi taşıyordu", "elinde aynı şeyi taşımıyordu"], deger: [["simitli", "elinde simit taşıyordu", "elinde simit taşımıyordu", "simit"], ["şemsiyeli", "elinde şemsiye taşıyordu", "elinde şemsiye taşımıyordu", "şemsiye"], ["kitaplı", "elinde kitap taşıyordu", "elinde kitap taşımıyordu", "kitap"]] },
  { ad: "ayak", ayni: ["ayağına aynı şeyi giymişti", "ayağına aynı şeyi giymemişti"], deger: [["terlikli", "terlik giymişti", "terlik giymemişti", "terlik"], ["çizmeli", "çizme giymişti", "çizme giymemişti", "çizme"], ["kırmızı ayakkabılı", "kırmızı ayakkabı giymişti", "kırmızı ayakkabı giymemişti", "kırmızı ayakkabı"]] },
  { ad: "takı", ayni: ["aynı aksesuarı takmıştı", "aynı aksesuarı takmamıştı"], deger: [["şapkalı", "şapka takmıştı", "şapka takmamıştı", "şapka"], ["gözlüklü", "gözlük takmıştı", "gözlük takmamıştı", "gözlük"], ["papyonlu", "papyon takmıştı", "papyon takmamıştı", "papyon"]] }
];
export const TANIK = ["Kapıcı", "Güvenlik kamerası", "Komşu teyze", "Bakkal", "Kurye", "Apartman yöneticisi", "Luna (miyavlayarak)", "Ra (gözlerini kısarak)", "Üst kattaki çocuk", "Taksici", "Asansördeki dede", "Balkondaki papağan"];
const SEVIYE = {
  isinma: { ad: "Isınma", yildiz: 1, kisi: 8, ipucu: 3, yalan: 0 },
  yalanci: { ad: "Yalancı tanık", yildiz: 2, kisi: 8, ipucu: 3, yalan: 1 },
  buyuk: { ad: "Büyük dava", yildiz: 3, kisi: 10, ipucu: 4, yalan: 2 }
};
export const seviye = (t) => SEVIYE[["buyuk", "isinma", "isinma", "yalanci", "yalanci", "yalanci", "buyuk"][new Date(`${t}T12:00:00Z`).getUTCDay()]];

const onbellek = {};
// Dönen ipucu: { tanik, soz, kisi? (sözdeki {k} yerine adı gelecek şüpheli), yalan, tutar: [şüpheli başına doğru mu] }
export function bulmaca2(tarih) {
  if (onbellek[tarih]) return onbellek[tarih];
  const sv = seviye(tarih), z = zar(`gizem2-${tarih}`), sec = (l) => l.splice(z(l.length), 1)[0], N = sv.kisi, hepsi = [...Array(N).keys()];
  for (;;) {
    const tum = [];
    for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) for (let d = 0; d < 3; d++) tum.push([a, b, c, d]);
    const kisi = hepsi.map(() => sec(tum)), suc = z(N);
    const rast = () => { const i = z(4); return [i, z(OZELLIK[i].deger.length)]; };
    const uret = () => {
      const tur = z(6), [i, v] = rast(), o = OZELLIK[i], d = o.deger[v];
      if (tur === 0) return { tur: "var", soz: `Suçlu ${d[1]}.`, dogru: (n) => kisi[n][i] === v };
      if (tur === 1) return { tur: "yok", soz: `Suçlu ${d[2]}.`, dogru: (n) => kisi[n][i] !== v };
      if (tur === 2) { const k = z(N), ayni = z(2) === 0; return { tur: "kiyas", kisi: k, soz: `Suçlu, {k} ile ${o.ayni[ayni ? 0 : 1]}.`, dogru: (n) => n !== k && (kisi[n][i] === kisi[k][i]) === ayni }; }
      const [j, w] = rast();
      if (j === i) return null;
      const e = OZELLIK[j].deger[w];
      if (tur === 3) return { tur: "birlikte", soz: `Suçluda ${d[3]} ile ${e[3]} bir arada yoktu.`, dogru: (n) => !(kisi[n][i] === v && kisi[n][j] === w) };
      return { tur: "yada", soz: `Suçlu ya ${d[1]} ya da ${e[1]}. Belki ikisi de.`, dogru: (n) => kisi[n][i] === v || kisi[n][j] === w };
    };
    const l = [];
    for (let dene = 0; dene < 60 && l.length < sv.ipucu * 2; dene++) {
      const x = uret();
      if (!x || l.some(y => y.soz === x.soz) || (x.tur === "var" && l.some(y => y.tur === "var")) || l.filter(y => y.tur === x.tur).length >= 3) continue;
      x.tutar = hepsi.map(n => x.dogru(n));
      const sayi = x.tutar.filter(Boolean).length;
      if (sayi < 2 || sayi > N - 1 || x.tutar[suc] !== (l.length >= sv.yalan)) continue;
      l.push(x);
    }
    if (l.length < sv.ipucu * 2) continue;
    // Yalancılar karıştırılır, sonra ipuçları iki telefona bölünür.
    const kar = [], kalan = [...l];
    while (kalan.length) kar.push(sec(kalan));
    const uyan = (x) => hepsi.filter(n => x.filter(c => !c.tutar[n]).length === sv.yalan), olur = (x) => hepsi.filter(n => x.filter(c => !c.tutar[n]).length <= sv.yalan);
    const A = kar.slice(0, sv.ipucu), B = kar.slice(sv.ipucu), son = uyan(kar);
    // Birlikte tek kişi kalır; tek telefon en az üç şüpheliyle kalır.
    if (son.length !== 1 || son[0] !== suc || olur(A).length < 3 || olur(B).length < 3) continue;
    // Kimse yalan söylemiyorsa ipuçlarının çoğu gerçekten gereklidir.
    if (!sv.yalan && kar.filter(c => uyan(kar.filter(x => x !== c)).length > 1).length < 3) continue;
    const tanik = [...TANIK], bit = (x) => x.map(c => ({ tanik: sec(tanik), soz: c.soz, kisi: c.kisi, yalan: !c.tutar[suc], tutar: c.tutar }));
    const masum = hepsi.filter(n => n !== suc);
    return (onbellek[tarih] = { sv, kisi, suc, ipucu: { alperen: bit(A), zeynep: bit(B) }, temiz: { alperen: sec(masum), zeynep: sec(masum) }, kalan: { alperen: olur(A), zeynep: olur(B) } });
  }
}

// ---- şüphelinin küçük resmi: dört özellik de görünür ----
const TEN = ["#f3c9a5", "#e0a878", "#c98a5b", "#f7d9be"], RENK = ["#60a5fa", "#f472b6", "#34d399", "#a78bfa", "#fb923c", "#22d3ee", "#facc15", "#f87171", "#94a3b8", "#4ade80"], SAC = ["#3b2417", "#1f2937", "#92400e", "#6b7280", "#b45309"];
export function supheliCiz([boy, el, ayak, taki], i) {
  const u = boy === 0, y = u ? 0 : 20, ten = TEN[i % 4], sac = SAC[i % 5], bel = 84;
  const ES = [
    `<circle cx="66" cy="66" r="8" fill="none" stroke="#b45309" stroke-width="5"/><circle cx="66" cy="66" r="8" fill="none" stroke="#fde68a" stroke-width="1.5" stroke-dasharray="1 5"/>`,
    `<path d="M66 84V38" stroke="#e2e8f0" stroke-width="2.5"/><path d="M50 42a16 15 0 0 1 32 0q-4-4-8 0-4-4-8 0-4-4-8 0-4-4-8 0z" fill="#ef4444"/>`,
    `<rect x="56" y="58" width="19" height="15" rx="2" fill="#2563eb"/><path d="M59 58v15M63 63h8M63 67h8" stroke="#dbeafe" stroke-width="1.6"/>`][el];
  const AY = [
    `<ellipse cx="33" cy="106" rx="9" ry="4" fill="#fbbf24"/><ellipse cx="51" cy="106" rx="9" ry="4" fill="#fbbf24"/><path d="M29 104h8M47 104h8" stroke="#92400e" stroke-width="2.5"/>`,
    `<path d="M31 90h9v18H25q0-6 6-7zM45 90h9v11q6 1 6 7H45z" fill="#78350f"/>`,
    `<path d="M32 101h8v7H24q1-5 8-7zM46 101h8q7 2 8 7H46z" fill="#ef4444"/>`][ayak];
  const TK = [
    `<path d="M29 ${20 + y}q0-14 13-14t13 14z" fill="#1e293b"/><rect x="23" y="${18 + y}" width="38" height="4.5" rx="2" fill="#1e293b"/><path d="M29.500 ${16.500 + y}h25" stroke="#facc15" stroke-width="2.500"/>`,
    `<g fill="#fff" fill-opacity=".35" stroke="#0f172a" stroke-width="2.200"><circle cx="36" cy="${28 + y}" r="5.500"/><circle cx="48" cy="${28 + y}" r="5.500"/></g>`,
    `<path d="M42 ${44 + y}l-9-5v10zM42 ${44 + y}l9-5v10z" fill="#dc2626"/><circle cx="42" cy="${44 + y}" r="2.200" fill="#7f1d1d"/>`][taki];
  return `<svg viewBox="8 4 78 108" aria-hidden="true"><path d="M36 ${bel - 4}V104M48 ${bel - 4}V104" stroke="#334155" stroke-width="7"/>${AY}<path d="M28 ${bel + 4}V${52 + y}q0-10 14-10t14 10V${bel + 4}z" fill="${RENK[i % 10]}"/><path d="M53 ${54 + y}Q62 ${60 + y} 65 ${el === 0 ? 74 : 70}M31 ${54 + y}q-7 8-5 18" stroke="${ten}" stroke-width="5.500" fill="none" stroke-linecap="round"/><path d="M29 ${27 + y}q0-15 13-15t13 15z" fill="${sac}"/><circle cx="42" cy="${28 + y}" r="12" fill="${ten}"/><path d="M30 ${25 + y}q4-9 12-9t12 9q-12-5-24 0z" fill="${sac}"/><circle cx="37" cy="${28 + y}" r="1.700"/><circle cx="47" cy="${28 + y}" r="1.700"/><path d="M38 ${34 + y}q4 ${i % 2 ? 3 : -1} 8 0" stroke="#7c2d12" stroke-width="1.700" fill="none"/>${TK}${ES}</svg>`;
}
