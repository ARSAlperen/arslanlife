// Ne kaldırdın? Antrenmanın toplam kilosu gerçek şeylerle tartılır. Ağırlıklar yaklaşık, yaygın değerlerdir (kg).
import { state, escapeHtml } from "./state.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";

const tr = (n) => Math.round(Number(n) || 0).toLocaleString("tr-TR");
// ad: tek, cok: sayıyla birlikte (Türkçede ek almaz); h: kefedeki yüksekliği
const SEY = [
  { k: "bisiklet", ad: "bisiklet", kg: 12, h: 30 }, { k: "kopek", ad: "çoban köpeği", kg: 45, h: 34 }, { k: "motor", ad: "motosiklet", kg: 200, h: 38 }, { k: "at", ad: "at", kg: 500, h: 46 },
  { k: "araba", ad: "otomobil", kg: 1300, h: 42 }, { k: "minibus", ad: "minibüs", kg: 2900, h: 58 }, { k: "fil", ad: "fil", kg: 5000, h: 78 }, { k: "otobus", ad: "otobüs", kg: 12000, h: 74 }
];
const SAYI = ["", "Bir", "İki", "Üç", "Dört", "Beş", "Altı", "Yedi", "Sekiz", "Dokuz"];
// Sıradaki basamaklar: tek başına söylenince akılda kalan ağırlıklar.
const BASAMAK = [[100, "dolu bir buzdolabı"], [200, "bir motosiklet"], [500, "bir at"], [1300, "bir otomobil"], [2300, "bir gergedan"], [2900, "bir minibüs"], [4000, "bir Asya fili"], [5000, "bir Afrika fili"], [6500, "yüklü bir kamyonet"], [8000, "bir T. rex"], [10000, "iki Afrika fili"], [12000, "bir belediye otobüsü"], [15000, "dolu bir çöp kamyonu"], [20000, "beş Asya fili"], [41000, "boş bir yolcu uçağı"], [80000, "iki yolcu uçağı"]];

// En büyük uyan şey, sonra kalanı dolduran bir ikinci: "bir minibüs ve iki at".
export function karsilik(kg) {
  const l = [];
  let kalan = kg;
  for (const s of [...SEY].reverse()) {
    if (l.length === 2) break;
    const n = Math.min(9, Math.floor(kalan / s.kg));
    // İkinci sıradaki küçük parçalar resmi kalabalıklaştırır: en çok üç tane ve toplamın en az yirmide biri.
    if (!n || (l.length && (n > 3 || n * s.kg < kg / 20))) continue;
    l.push({ ...s, n });
    kalan -= n * s.kg;
  }
  return l;
}
export const karsilikSozu = (kg) => { const l = karsilik(kg); return l.map((x, i) => `${i ? SAYI[x.n].toLocaleLowerCase("tr-TR") : SAYI[x.n]} ${x.ad}`).join(" ve "); };
export const siradaki = (kg) => { const i = BASAMAK.findIndex(([x]) => x > kg), b = BASAMAK[i]; return b ? { ad: b[1], kalan: b[0] - kg, oran: Math.max(0.04, (kg - (BASAMAK[i - 1]?.[0] || 0)) / (b[0] - (BASAMAK[i - 1]?.[0] || 0))) } : null; };

// Çizimler 0 0 noktasından yukarı doğru, eni yaklaşık h * 1.6.
const RESIM = {
  bisiklet: `<g fill="none" stroke="#7fd0ff" stroke-width="3"><circle cx="-15" cy="-10" r="10"/><circle cx="15" cy="-10" r="10"/><path d="M-15-10L-5-26H10L15-10M-5-26L2-10H-15M10-26l-2-6h7"/></g>`,
  kopek: `<g fill="#c99a5b"><path d="M-22-22h26l6-12 9 3 5 7-8 4-3 6v14h-6v-12h-16V0h-6v-14l-7-2z"/><path d="M-22-22l-8-9 3-1 9 8z"/></g><path d="M9-34l-4 8 6 2z" fill="#6f4a22"/>`,
  motor: `<g><circle cx="-19" cy="-10" r="10" fill="#1b2133" stroke="#aab4cc" stroke-width="3"/><circle cx="20" cy="-10" r="10" fill="#1b2133" stroke="#aab4cc" stroke-width="3"/><path d="M-20-12l8-12h22l10 12h-10l-6 6H-6z" fill="#e2574c"/><path d="M-26-28h22v5h-22zM10-24l5-12h8" fill="none" stroke="#dfe6f5" stroke-width="4"/></g>`,
  at: `<path d="M-26 0v-22q2-10 15-11h18l7-13 11 5-2 11-8 3v9l-4 3V0h-6v-13H-19V0z" fill="#b9854f"/><path d="M-26-24q-7 5-4 15" fill="none" stroke="#7b5230" stroke-width="4"/><path d="M7-34l7-13 4 1-6 14z" fill="#7b5230"/>`,
  araba: `<path d="M-38-8v-13q0-5 8-6l10-13h26q5 0 11 13l14 3q7 1 7 8v8z" fill="#4f9df0"/><path d="M-20-28l7-9h9v9zM0-37h6l8 9H0z" fill="#cfe9ff"/><circle cx="-21" cy="-8" r="8" fill="#1b2133"/><circle cx="21" cy="-8" r="8" fill="#1b2133"/>`,
  minibus: `<path d="M-50-9v-36q0-10 10-10h66q14 0 20 18l7 9v19z" fill="#ffcf5a"/><path d="M-41-46h18v15h-18zM-17-46H1v15h-18zM8-46h15q6 2 9 15H8z" fill="#9fd2f2"/><circle cx="-26" cy="-9" r="9.5" fill="#1b2133"/><circle cx="29" cy="-9" r="9.5" fill="#1b2133"/>`,
  fil: `<path d="M-46-34q2-30 38-32 14 0 20 6 12-10 26-2 14 8 12 28 0 14 5 20l-7 4q-8-6-8-20l-6-2q-2 9-10 10V0h-15v-18h-16V0h-15v-14q-20-2-24-20z" fill="#9aa4ba"/><path d="M12-60q-12 4-8 20 4 12 16 8 6-14-8-28z" fill="#7d879f"/><circle cx="33" cy="-50" r="2.4" fill="#1b2133"/><path d="M34-36q8 4 14 0-2 8-13 6z" fill="#fff"/>`,
  otobus: `<path d="M-68-9v-49q0-9 9-9H60q9 0 9 9v49z" fill="#e2574c"/>${[-60, -36, -12, 12, 36].map(x => `<path d="M${x}-58h19v20h-19z" fill="#cfe9ff"/>`).join("")}<circle cx="-40" cy="-9" r="10" fill="#1b2133"/><circle cx="42" cy="-9" r="10" fill="#1b2133"/>`
};
const EN = { bisiklet: 52, kopek: 50, motor: 62, at: 56, araba: 80, minibus: 106, fil: 104, otobus: 140 };
// Büyükler alta yan yana, küçükler onların üstüne dizilir ve kefeye sığacak kadar küçülür.
function yuk(l) {
  const sira = (x, alt) => { const n = Math.min(3, x.n), en = EN[x.k] * n; return { ic: Array.from({ length: n }, (_, i) => `<g transform="translate(${-en / 2 + EN[x.k] * (i + 0.5)} ${alt})">${RESIM[x.k]}</g>`).join("") + (x.n > 3 ? `<text x="${en / 2 + 4}" y="${alt - 14}" font-size="22" font-weight="800" fill="#ffcf5a">×${x.n}</text>` : ""), en: en + (x.n > 3 ? 70 : 0) }; };
  if (!l.length) return "";
  const a = sira(l[0], 0), b = l[1] ? sira(l[1], -l[0].h + 3) : { ic: "", en: 0 }, olcek = Math.min(1.15, 118 / Math.max(a.en, b.en), 118 / (l[0].h + (l[1]?.h || 0)));
  return `<g transform="scale(${olcek.toFixed(3)})">${a.ic}${b.ic}</g>`;
}
export function teraziSvg(kg) {
  const sporcu = `<path d="M-14 0v-26h28V0z" fill="#2f3a57"/><circle cy="-66" r="13" fill="#f0c39a"/><path d="M-25-24q0-28 25-28t25 28z" fill="#3b82f6"/><path d="M-20-44l-10-38M20-44l10-38" stroke="#f0c39a" stroke-width="8" stroke-linecap="round"/><path d="M-44-86h88" stroke="#dfe6f5" stroke-width="6" stroke-linecap="round"/><path d="M-46-101v30M46-101v30" stroke="#ff6f61" stroke-width="10" stroke-linecap="round"/>`;
  return `<svg class="tz-svg" viewBox="0 0 360 300" role="img" aria-label="Terazide sen ve ${escapeHtml(karsilikSozu(kg))}"><path d="M180 60v220M124 284h112" stroke="#cfd6e6" stroke-width="10" stroke-linecap="round"/>
    <g class="tz-kol"><path d="M62 60h236" stroke="#cfd6e6" stroke-width="9" stroke-linecap="round"/><circle cx="180" cy="60" r="12" fill="#ffcf5a"/></g>
    <g class="tz-sol"><path d="M66 60L20 196M66 60l46 136" stroke="#7f8aa8" stroke-width="2.5"/><path d="M10 196h112q-7 26-56 26t-56-26z" fill="#5a6687"/><g transform="translate(66 196)">${sporcu}</g></g>
    <g class="tz-sag"><path d="M294 60l-58 136M294 60l58 136" stroke="#7f8aa8" stroke-width="2.5"/><path d="M228 196h132q-8 28-66 28t-66-28z" fill="#5a6687"/><g transform="translate(294 196)">${yuk(karsilik(kg))}</g></g></svg>`;
}
const canliGecmis = () => (state.spor.history || []).filter(h => h && !h.deleted && !h.hafif);
// Aynı günkü seans değil, bir önceki antrenmanla karşılaştırır.
function onceki(h) { const l = canliGecmis(), i = l.findIndex(x => x.id === h.id); return l.slice(i + 1).find(x => Number(x.volumeKg) > 0 && (!h.type || x.type === h.type)) || l.slice(i + 1).find(x => Number(x.volumeKg) > 0); }
export function teraziHtml(h) {
  const kg = Math.round(Number(h?.volumeKg) || 0);
  if (kg < 12 || h.hafif) return "";
  const o = onceki(h), eski = o ? karsilikSozu(o.volumeKg) : "", yeni = karsilikSozu(kg), s = siradaki(kg), fark = o ? kg - o.volumeKg : 0;
  const gun = o ? new Date(`${o.date}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" }) : "";
  return `<div class="tz"><div class="tz-ust">Toplam <b>${tr(kg)} kg</b> kaldırdın</div>${teraziSvg(kg)}
    <div class="tz-alt"><b>Yaklaşık ${escapeHtml(yeni.toLocaleLowerCase("tr-TR"))}</b>${o ? `<p>${gun}: ${eski === yeni ? "yine bu kadardı" : eski.toLocaleLowerCase("tr-TR")}${fark ? `, bugün ${tr(Math.abs(fark))} kg ${fark > 0 ? "fazla" : "az"}` : ""}.</p>` : `<p>İlk tartın bu. Sonraki antrenman bununla karşılaşacak.</p>`}
    ${s ? `<strong>Sırada: ${s.ad}, ${tr(s.kalan)} kg kaldı</strong><div class="tz-cubuk"><i style="width:${Math.round(s.oran * 100)}%"></i></div>` : ""}</div></div>`;
}
// Geçmiş listesinden eski bir antrenman da tartılabilir.
let acik = 0;
export function teraziAc(id) { acik = id; window.kkPanel("terazi"); }
panelEkle("terazi", () => { const h = canliGecmis().find(x => x.id === acik); return { ad: "⚖️ Ne kaldırdın?", ic: (h && teraziHtml(h)) || `<div class="kk-tamam">Bu antrenmanda tartılacak kilo yok.</div>` }; });
