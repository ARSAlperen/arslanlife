// Kedi oyunlarının resimleri: mahkeme, dublaj kareleri, atışma ve fal fincanı. Yalnız SVG metni üretir.
import { escapeHtml } from "./state.js?v=9.48.10";
import { kedi, yuz, kutuYazi, satirla, ZEMIN } from "./ev-cizim.js?v=9.48.10";

const svg = (ad, ic, boy = 352) => `<svg class="yu-svg" viewBox="0 0 390 ${boy}" role="img" aria-label="${ad}" font-family="Inter,sans-serif">${ic}<rect x="2.5" y="2.5" width="385" height="${boy - 5}" fill="none" stroke="#111" stroke-width="5"/></svg>`;
const fon = (id, [a, b], boy = 352) => `<defs><pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="2.2" fill="${b}"/></pattern></defs><rect width="390" height="${boy}" fill="${a}"/><rect width="390" height="${boy}" fill="url(#${id})" opacity=".7"/>`;
const yer = (y = 300, renk = "#b97a4c") => `<path d="M0 ${y}H390V352H0Z" fill="${renk}"/><path d="M0 ${y}H390" stroke="#111" stroke-width="3"/>`;

// ---- mahkeme ----
const perde = `<path d="M0 0H390V24Q360 40 330 24Q300 40 270 24Q240 40 210 24Q180 40 150 24Q120 40 90 24Q60 40 30 24Q15 32 0 26Z" fill="#7f1d1d"/>`;
const terazi = `<g transform="translate(195 128)" stroke="#92400e" stroke-width="3" fill="none"><path d="M0 -22V34M-34 -14Q0 -24 34 -14M-14 34H14"/><path d="M-34 -14L-44 10H-24ZM34 -14L24 10H44Z" fill="#fcd34d"/></g>`;
const kursu = (x, renk, ad) => `<path d="M${x - 66} 262H${x + 66}L${x + 60} 352H${x - 60}Z" fill="${renk}" stroke="#111" stroke-width="3"/><path d="M${x - 72} 254H${x + 72}V268H${x - 72}Z" fill="#8a5426" stroke="#111" stroke-width="3"/><text x="${x}" y="306" text-anchor="middle" font-size="15" font-weight="900" fill="#fff">${ad}</text>`;
export function mahkemeCiz({ ra, luna, is }) {
  const l = satirla(is, 14).slice(0, 3);
  return svg("Kedi mahkemesi", `<rect width="390" height="352" fill="#fde9c8"/><path d="M0 60H390" stroke="#e7c993" stroke-width="60" opacity=".5"/>${terazi}${perde}
${kedi("ra-otur", 78, 318, 158, { ters: 1 })}${kursu(78, "#5b21b6", "SAVCI RA")}<path d="M20 254l14 -26l26 9l-10 20Z" fill="#fff" stroke="#111" stroke-width="2"/>
${kedi("luna-otur", 312, 316, 152)}${kursu(312, "#0f766e", "AVUKAT LUNA")}
${kutuYazi(ra, 10, 34, 176, 0, 78)}${kutuYazi(luna, 204, 34, 176, 0, 312)}
${l[0] ? `<g transform="translate(195 270)"><path d="M-50 -${l.length * 17 + 14}H50V44H-50Z" fill="#fef08a" stroke="#111" stroke-width="2.5"/><path d="M-42 14V46M-21 14V46M0 14V46M21 14V46M42 14V46" stroke="#475569" stroke-width="5" stroke-linecap="round"/><text y="-${l.length * 17 - 3}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#b91c1c">SANIK</text>${l.map((s, i) => `<text y="${-(l.length - i) * 17 + 18}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#111">${escapeHtml(s.length > 14 ? `${s.slice(0, 13)}…` : s)}</text>`).join("")}</g><path d="M138 318H252" stroke="#111" stroke-width="5"/>` : ""}
<text x="195" y="342" text-anchor="middle" font-size="12.5" font-weight="900" fill="#111">${is ? "HÂKİM: SEN" : ""}</text>`);
}

// ---- dublaj: { ad (sahne yazısı), uc (konuşanın yatay yeri), ciz } ----
const bardak = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-14 -40H14L10 0H-10Z" fill="#7dd3fc" stroke="#111" stroke-width="3"/><path d="M-12 -26H12" stroke="#fff" stroke-width="3"/></g>`;
const masa = (y) => `<path d="M30 ${y}H360" stroke="#8a5426" stroke-width="15"/><path d="M58 ${y + 6}V352M332 ${y + 6}V352" stroke="#74441d" stroke-width="13"/>`;
export const DUB = [
  { ad: "Bardak kenara üç santim kaldı.", uc: 250, ciz: () => `${masa(270)}${kedi("ra-pati", 262, 265, 150)}${bardak(116, 262)}` },
  { ad: "Kargo açıldı. İçinden ürün değil, müdür çıktı.", uc: 196, ciz: () => `${yer()}<path d="M96 214H296V336H96Z" fill="#c69460" stroke="#111" stroke-width="3"/><path d="M96 214L66 184H140M296 214L326 184H252" fill="#dcb07c" stroke="#111" stroke-width="3"/>${kedi("luna-bakan", 196, 214, 100)}<path d="M96 215H296" stroke="#111" stroke-width="3"/>` },
  { ad: "Alperen tam oturacaktı ki yer dolmuş.", uc: 96, ciz: () => `${yer()}<rect x="150" y="196" width="226" height="118" rx="22" fill="#c4525f" stroke="#111" stroke-width="3"/>${kedi("ra-tostum", 262, 290, 112)}<rect x="142" y="270" width="242" height="44" rx="14" fill="#a63f4d" stroke="#111" stroke-width="3"/>${yuz("alperen", 78, 236, 1.4)}` },
  { ad: "Zeynep kitabın en heyecanlı yerinde.", uc: 100, ciz: () => `${yer()}${yuz("zeynep", 96, 230, 1.4)}<path d="M190 300L276 282L364 300V336L276 318L190 336Z" fill="#fff" stroke="#111" stroke-width="3"/><path d="M276 282V318" stroke="#111" stroke-width="2.5"/>${kedi("luna-tostum", 278, 306, 104)}` },
  { ad: "Buzdolabının ışığı yandı. Gece 03:12.", uc: 130, ciz: () => `<rect y="-200" width="390" height="552" fill="#111a3a"/>${yer(306, "#26304f")}<path d="M230 96H366V322H230Z" fill="#fff8d8" stroke="#111" stroke-width="3"/><path d="M230 150H366M230 206H366M230 262H366" stroke="#d8cfa2" stroke-width="4"/><circle cx="262" cy="136" r="12" fill="#ef4444"/><path d="M306 148L320 116L342 148Z" fill="#fbbf24"/><rect x="250" y="176" width="26" height="30" fill="#38bdf8"/><path d="M296 262Q316 226 344 262Z" fill="#f472b6"/><path d="M230 96L60 60V352H230Z" fill="#fef9c3" opacity=".16"/>${kedi("ra-otur", 132, 330, 162, { ters: 1 })}` },
  { ad: "İkisi aynı anda aynı mindere bakıyor.", uc: 116, ciz: () => `${yer()}<ellipse cx="196" cy="322" rx="66" ry="16" fill="#b5475a" stroke="#111" stroke-width="3"/>${kedi("luna-otur", 88, 326, 150)}${kedi("ra-otur", 306, 326, 158, { ters: 1 })}` },
  { ad: "Plan şuydu: beş dakika uzanıp kalkmak.", uc: 208, ciz: () => `${yer()}<rect x="40" y="236" width="312" height="84" rx="14" fill="#d9c7f7" stroke="#111" stroke-width="3"/><rect x="52" y="214" width="96" height="44" rx="18" fill="#fff" stroke="#111" stroke-width="3"/>${kedi("luna-kivrik", 218, 262, 80)}` },
  { ad: "Bavul hazırlanıyor. Biri çoktan binmiş.", uc: 200, ciz: () => `${yer()}<path d="M70 250H330V334H70Z" fill="#0ea5e9" stroke="#111" stroke-width="3"/><path d="M70 250L92 168H308L330 250Z" fill="#7dd3fc" stroke="#111" stroke-width="3"/>${kedi("ra-bakan", 200, 250, 104)}<path d="M70 251H330" stroke="#111" stroke-width="4"/><path d="M168 334V350H232V334" fill="none" stroke="#111" stroke-width="5"/>` },
  { ad: "Aile toplantısı. Gündem: kim yedi?", uc: 78, ciz: () => `${yer()}${yuz("alperen", 78, 240, 1.25)}${yuz("zeynep", 312, 240, 1.25)}${kedi("luna-otur", 164, 336, 116)}${kedi("ra-otur", 232, 336, 120)}` },
  { ad: "Pencerede bir kuş. Arada bir cam var.", uc: 120, ciz: () => `<rect x="196" y="98" width="164" height="150" fill="#bae6fd" stroke="#111" stroke-width="4"/><path d="M278 98V248M196 172H360" stroke="#fff" stroke-width="7"/><path d="M300 214q14 -26 34 -10l14 -6l-8 14q-8 18 -30 14Z" fill="#f97316" stroke="#111" stroke-width="2.5"/><circle cx="330" cy="206" r="2.5" fill="#111"/>${yer()}${kedi("luna-pati", 122, 330, 164, { ters: 1 })}` },
  { ad: "Bitki dün yerindeydi.", uc: 270, ciz: () => `${yer()}<g class="yu-yer" transform="translate(110 316) rotate(72)"><path d="M-22 0L-28 -46H28L22 0Z" fill="#d9643a" stroke="#111" stroke-width="3"/><path d="M0 -46Q-46 -72 -34 -118Q-2 -96 0 -46ZM0 -46Q46 -78 34 -122Q2 -96 0 -46Z" fill="#3f9d57" stroke="#111" stroke-width="2.5"/></g><path d="M96 330q34 -22 62 0Z" fill="#5b3a24"/>${kedi("ra-otur", 272, 330, 164)}` }
];
// sozler: [{ ad, soz, renk }]. Boş sözde kesik çizgili balon ve `bos` yazısı çıkar. İki balon alt alta sığsın diye resim yukarı doğru uzar.
export function dubCiz(no, sozler) {
  const s = DUB[no % DUB.length], cift = sozler.length > 1, w = cift ? 304 : 362;
  let y = 22;
  const balon = sozler.map((b, i) => {
    const x = i ? 72 : 14, h = b.soz ? satirla(b.soz, Math.floor((w - 16) / 7.7)).slice(0, 4).length * 17 + 13 : 40, uc = i === sozler.length - 1 ? s.uc : 40, ust = y;
    y += h + 32;
    const uclu = Math.max(x + 24, Math.min(x + w - 24, uc));
    return `${b.soz ? kutuYazi(b.soz, x, ust, w, 0, uclu) : `<rect x="${x}" y="${ust}" width="${w}" height="${h}" rx="12" fill="#fff" fill-opacity=".85" stroke="#111" stroke-width="2.2" stroke-dasharray="7 6"/><text x="${x + w / 2}" y="${ust + 25}" text-anchor="middle" font-size="13.5" font-weight="900" fill="#475569">${escapeHtml(b.bos)}</text>`}<g transform="translate(${i ? x + w - 84 : x + 12} ${ust - 14})"><rect width="72" height="17" rx="8.5" fill="${b.renk}" stroke="#111" stroke-width="1.8"/><text x="36" y="12.5" text-anchor="middle" font-size="10.5" font-weight="900" fill="#fff">${escapeHtml(b.ad)}</text></g>`;
  }).join(""), ek = cift ? Math.max(0, y - 74) : 0;
  return svg(s.ad, `${fon("dbN", ZEMIN[no % ZEMIN.length], 352 + ek)}<g transform="translate(0 ${ek})">${s.ciz()}${kutuYazi(s.ad, 8, 344, 374, 1, null)}</g>${balon}`, 352 + ek);
}

// ---- atışma ----
export function atismaCiz({ konu, luna, ra, kazanan }) {
  const tac = (x, y) => `<path d="M${x - 24} ${y}L${x - 28} ${y - 26}L${x - 11} ${y - 13}L${x} ${y - 32}L${x + 11} ${y - 13}L${x + 28} ${y - 26}L${x + 24} ${y}Z" fill="#fde047" stroke="#111" stroke-width="3"/>`;
  return svg("Kedi atışması", `<path d="M0 0H214L176 330H0Z" fill="#fda4af"/><path d="M214 0H390V330H176Z" fill="#93c5fd"/><path d="M214 0L176 330" stroke="#111" stroke-width="5"/>
<rect x="8" y="8" width="374" height="38" fill="#111"/><text x="195" y="33" text-anchor="middle" font-size="16.5" font-weight="900" fill="#fde047">${escapeHtml(konu)}</text>
${kedi("luna-otur", 94, 322, 158)}${kedi("ra-otur", 300, 322, 164, { ters: 1 })}${kazanan === "luna" ? tac(94, 172) : kazanan === "ra" ? tac(300, 170) : ""}
${kutuYazi(luna, 12, 58, 172, 0, 94)}${kutuYazi(ra, 206, 58, 172, 0, 300)}<g transform="translate(195 226)"><circle r="25" fill="#fde047" stroke="#111" stroke-width="3"/><text y="8" text-anchor="middle" font-size="21" font-weight="900">VS</text></g>`, 330);
}

// ---- fal ----
export function falCiz(soz) {
  return svg("Luna ve kahve fincanı", `<rect width="390" height="352" fill="#3b1d4e"/><g fill="#fde68a">${[[40, 40], [92, 74], [330, 42], [360, 96], [300, 84], [26, 118], [196, 26]].map(([x, y], i) => `<circle class="yu-ampul" style="animation-delay:${i * 0.3}s" cx="${x}" cy="${y}" r="${2 + i % 3}"/>`).join("")}</g><path d="M0 282H390V352H0Z" fill="#7f1d5b"/><path d="M0 282Q24 300 48 282T96 282T144 282T192 282T240 282T288 282T336 282T390 282" fill="none" stroke="#fde047" stroke-width="4"/>
${kedi("luna-pati", 256, 322, 178)}<g transform="translate(110 312)"><ellipse cy="6" rx="66" ry="13" fill="#fff" stroke="#111" stroke-width="3"/><path d="M-40 -48H40Q40 -2 0 0Q-40 -2 -40 -48Z" fill="#fff" stroke="#111" stroke-width="3"/><path d="M40 -40Q64 -40 58 -20Q52 -8 32 -12" fill="none" stroke="#111" stroke-width="5"/><ellipse cy="-48" rx="40" ry="9" fill="#5b2f16" stroke="#111" stroke-width="3"/><path d="M-28 -28Q0 -18 28 -28" stroke="#e11d48" stroke-width="4" fill="none"/><g class="yu-buhar" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"><path d="M-16 -66q-9 -13 0 -26"/><path d="M0 -70q9 -13 0 -26"/><path d="M16 -66q-9 -13 0 -26"/></g></g>
${soz ? kutuYazi(soz, 14, 14, 362, 0, 236) : ""}`);
}
