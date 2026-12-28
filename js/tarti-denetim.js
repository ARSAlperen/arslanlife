// Tartı ölçümü akla yatkın mı? Son ölçümlerle karşılaştırır; uymayan ölçüm kaydedilmez, yeniden tartılması istenir.
// Saf kurallar: DOM ve state yok (tools/tarti_denetim_testi.mjs).

const gunFarki = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const ortanca = (l) => { const s = [...l].sort((a, b) => a - b), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const tr = (n) => String(Math.round(n * 10) / 10).replace(".", ",");

// [alan, bir günlük pay, her ek gün için artış, en geniş pay, ad]
const KURALLAR = [
  ["kg", 2.5, 0.25, 6, "Kilo", (v) => `${tr(v)} kg`],
  ["fatPct", 1.5, 0.2, 4, "Yağ oranı", (v) => `%${tr(v)}`],
  ["lbmKg", 2.5, 0.2, 5, "Yağsız kütle", (v) => `${tr(v)} kg`]
];

// Uymuyorsa nedenini, uyuyorsa "" döndürür. Karşılaştırma: ölçümün tarihinden önceki 21 gündeki son 3 kayıt.
export function tartiSupheli(logs, olcum) {
  const once = (logs || []).filter(x => x?.date && x.date < olcum.date && gunFarki(x.date, olcum.date) <= 21)
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const [alan, pay, ek, tavan, ad, yaz] of KURALLAR) {
    const v = Number(olcum[alan]);
    const son = once.filter(x => Number(x[alan]) > 0).slice(-3);
    if (!(v > 0) || son.length < 2) continue;
    const ref = ortanca(son.map(x => Number(x[alan])));
    const izin = Math.min(tavan, pay + ek * Math.max(0, gunFarki(son[son.length - 1].date, olcum.date) - 1));
    if (Math.abs(v - ref) > izin + 1e-9) return `${ad} ${yaz(v)} geldi, son ölçümlerin ${yaz(ref)} civarında.`;
  }
  return "";
}

export const ayniOlcum = (a, b) => !!a && !!b && ["kg", "fatPct"].every(k => (a[k] == null || b[k] == null) ? true : Math.abs(a[k] - b[k]) < 0.05);
