// Yaşayan evin çizimleri: kedi pozları, odalar, hava, yaramazlık sahneleri ve çizgi roman kareleri. Yalnız SVG metni üretir, veri okumaz.
// Kedi görselleri kedi/ klasöründedir; tools/kedi_ciz.mjs çizer ve katman ölçülerini js/kedi-poz.js içine yazar.
import { escapeHtml } from "./state.js?v=8.42.0";
import { KEDI_POZ } from "./kedi-poz.js?v=8.42.0";

const yol = (p, i) => `kedi/${p}-${i}.webp?v=8.42.0`;
// Kedi: "luna-otur" gibi. cx yatay orta, alt taban çizgisi, h pozun boyu. ters: aynala, uyku: gözler kapalı kalır, sinif: hareket.
export function kedi(p, cx, alt, h, { ters = 0, uyku = 0, sinif = "" } = {}) {
  const { h: boy, l } = KEDI_POZ[p], k = h / boy;
  return `<g class="yu-yer" transform="translate(${cx} ${alt}) scale(${(ters ? -k : k).toFixed(4)} ${k.toFixed(4)})"><g class="yu-kedi ${sinif}" data-kedi="${p.split("-")[0]}"><g class="yu-nefes">${l.map(([s, x, y, w, b], i) => `<image class="${uyku && s === "yu-kirp" ? "" : s}" href="${yol(p, i)}" x="${x}" y="${y}" width="${w}" height="${b}" preserveAspectRatio="none"/>`).join("")}</g></g></g>`;
}
export const kediGorselleri = () => Object.entries(KEDI_POZ).flatMap(([p, { l }]) => l.map((_, i) => yol(p, i)));

// ---- insanlar: ayak noktası x, y ----
const GORUNUM = { alperen: { g: "#8f1d2c", s: "#2a1a14", ten: "#e8b48c" }, zeynep: { g: "#f4a3c8", s: "#3f2418", ten: "#efc3a0", kadin: 1 } };
const GOZLUK = `<path d="M-6.5 -42.5H6.5V-39.5Q5 -37.5 2 -39L0 -40.5 -2 -39Q-5 -37.5 -6.5 -39.5Z" fill="#10131f"/>`;
function bas(kim) {
  const { s, ten, kadin } = GORUNUM[kim];
  return kadin ? `<path d="M-9 -40 Q-10 -53 0 -53 Q10 -53 9 -40 L11 -28 H5 V-38 H-5 V-28 H-11Z" fill="${s}"/><circle cy="-39" r="8" fill="${ten}"/><path d="M-8 -41 Q-6 -49 2 -48 Q8 -47 8 -40 Q2 -44 -8 -41Z" fill="${s}"/>${GOZLUK}<path d="M-2.5 -35.5Q0 -33.5 2.5 -35.5" stroke="#b4545a" stroke-width="1.2" fill="none"/>`
    : `<circle cy="-39" r="8" fill="${ten}"/><path d="M-8.5 -40 Q-9 -50 0 -49.5 Q9 -50 8.5 -40 Q6 -45 0 -44.5 Q-6 -45 -8.5 -40Z" fill="${s}"/><path d="M-7.8 -38 Q-7 -29.5 0 -29.5 Q7 -29.5 7.8 -38 Q4 -35.5 0 -35.5 Q-4 -35.5 -7.8 -38Z" fill="${s}"/>${GOZLUK}`;
}
export function kisi(kim, x, y, poz = "", hamile = 0) {
  const { g, ten } = GORUNUM[kim], kol = poz === "halter"
    ? `<g class="yu-halter"><path d="M-7 -28 L-14 -44 M7 -28 L14 -44" stroke="${ten}" stroke-width="4" stroke-linecap="round"/><path d="M-26 -47H26" stroke="#dbe3f5" stroke-width="2.5"/><path d="M-24.5 -57V-37M24.5 -57V-37" stroke="#f43f5e" stroke-width="5" stroke-linecap="round"/></g>`
    : `<path d="M-7 -27 L-11 -14 M7 -27 L11 -14" stroke="${g}" stroke-width="4" stroke-linecap="round"/>`;
  return `<g transform="translate(${x} ${y})"><g class="yu-salin"><path d="M-5 0V-14H5V0H1V-10H-1V0Z" fill="#26304f"/><path d="M-8 -12 Q-9 -31 0 -31 Q9 -31 8 -12Z" fill="${g}"/>${bas(kim)}${hamile ? `<path d="M1 -14 Q15 -15 9 -25 Q6 -28 2 -27Z" fill="${g}" stroke="#d97ba7" stroke-width=".7"/>` : ""}${kol}</g></g>`;
}
// Yatakta: yalnız baş, gövde yorganın altında
const yatan = (kim, x, y) => `<g class="yu-yer" transform="translate(${x} ${y}) rotate(-78) translate(0 39) scale(.9)">${bas(kim)}</g>`;

// ---- odalar: 98 x 72 yerel ölçü ----
export const ODA = { bebek: [41, 178], yatak: [146, 178], calisma: [251, 178], mutfak: [41, 260], salon: [146, 260], spor: [251, 260], cati: [60, 82, 270, 84] };
const zemin = (r, y = 60) => `<rect y="${y}" width="98" height="${72 - y}" fill="${r}"/><path d="M0 ${y + 4}H98M0 ${y + 8}H98" stroke="#000" stroke-width=".4" opacity=".18"/>`;
const pencere = (x, y, gok) => `<rect x="${x - 1.5}" y="${y - 1.5}" width="23" height="23" rx="1.5" fill="#fff"/><rect x="${x}" y="${y}" width="20" height="20" fill="${gok}"/><path d="M${x + 10} ${y}v20M${x} ${y + 10}h20" stroke="#fff" stroke-width="1.4"/>`;
const avize = (x, h) => `<path d="M${x} 0V${h}" stroke="#4b3a2c" stroke-width=".8"/><path d="M${x - 7} ${h + 6}L${x - 3.5} ${h}H${x + 3.5}L${x + 7} ${h + 6}Z" fill="#fff3cf"/>`;
const isik = (x, y) => `<path d="M${x - 6} ${y}L${x - 34} 72H${x + 34}L${x + 6} ${y}Z" fill="url(#yuIsik)"/>`;
const BESIK_ON = `<path d="M24 43H74L69 62H29Z" fill="#fffaf0"/><path d="M24 43H74" stroke="#d9a566" stroke-width="3" stroke-linecap="round"/><path d="M34 45l2 16M43 45l1 16M53 45v16M62 45l-1 16" stroke="#e6d3b3" stroke-width="1.6"/><path d="M22 65 Q49 74 76 65" fill="none" stroke="#c98d4d" stroke-width="3" stroke-linecap="round"/>`;
const TEZGAH_ON = `<rect x="3" y="45" width="66" height="22" fill="#2f7567"/><path d="M25 45V67M47 45V67" stroke="#245a50"/><path d="M12 51h5M33 51h5M55 51h5" stroke="#d7c08a" stroke-width="1.4"/><rect x="1" y="42" width="70" height="4" rx="1" fill="#f6ead6"/>`;
const KOLTUK_ON = `<rect x="14" y="52" width="70" height="13" rx="4" fill="#b14655"/><rect x="8" y="42" width="11" height="24" rx="5" fill="#933a47"/><rect x="79" y="42" width="11" height="24" rx="5" fill="#933a47"/><path d="M49 53V64" stroke="#933a47" stroke-width=".8"/>`;
const MASA_ON = `<path d="M44 45H95" stroke="#8a5426" stroke-width="4.5" stroke-linecap="round"/><path d="M50 47V67M89 47V67" stroke="#74441d" stroke-width="3"/>`;
const YORGAN = `<path d="M34 46 Q56 38 88 46 V62 H34Z" fill="#d9c7f7"/><path d="M34 46 Q56 38 88 46" fill="none" stroke="#fff" stroke-width="3"/><path d="M48 50q10 -4 18 0M58 56q10 -4 20 0" stroke="#b9a2e6" stroke-width="1" fill="none"/>`;
// ---- emekle dolan eşyalar (js/ev-esya.js sayıları verir) ----
const dokunus = (is, x, y, w, h, ad) => `<rect role="button" aria-label="${ad}" onclick="event.stopPropagation();${is}" x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent"/>`;
// Bebek odası: her gebelik haftası bir parça, 37. haftada tamam. [hafta, ad, çizim]; sıra arkadan öne doğrudur.
export const BEBEK_PARCA = [
  [13, "duvara yıldızlar", `<g fill="#fff" opacity=".6"><circle cx="12" cy="14" r="1.3"/><circle cx="28" cy="20" r="1.3"/><circle cx="68" cy="8" r="1.3"/><circle cx="72" cy="36" r="1.3"/><circle cx="88" cy="42" r="1.3"/><circle cx="10" cy="40" r="1.3"/></g>`],
  [24, "bayrak süsleri", `<path d="M0 2Q36 9 72 2" fill="none" stroke="#fff" stroke-width=".7"/><path d="M6 3l6 1-3 5ZM30 5.3h6l-3 5ZM58 4.2l6-1-2 5.5Z" fill="#fb923c"/><path d="M18 4.6l6 .6-3 5ZM44 5.3l6-.4-3 5Z" fill="#fff7d6"/>`],
  [28, "bulut çıkartması", `<g fill="#fff" opacity=".9"><ellipse cx="66" cy="33" rx="7" ry="2.6"/><circle cx="64" cy="31" r="3"/><circle cx="68" cy="30.5" r="3.6"/></g>`],
  [29, "sıcak hava balonu", `<path d="M25 24a5.5 5.5 0 1 1 11 0Q34 29 32 31H29Q27 29 25 24Z" fill="#f97316"/><path d="M30.5 18.5Q27 24 30 31M30.5 18.5Q34 24 31 31" stroke="#fff" stroke-width=".9" fill="none"/><rect x="29" y="33" width="3" height="2.6" fill="#8a5426"/>`],
  [34, "boy cetveli", `<rect x="94" y="32" width="4" height="30" fill="#fde047"/><path d="M94 36h2M94 40h3M94 44h2M94 48h3M94 52h2M94 56h3" stroke="#92400e" stroke-width=".7"/>`],
  [19, "perde", `<path d="M70 5H98" stroke="#8a5426" stroke-width="1.4"/><path d="M71 6H79Q79 18 73 30H71ZM97 6H89Q89 18 95 30H97Z" fill="#5b8fd6"/><path d="M74 6Q75 16 72 28M94 6Q93 16 96 28" stroke="#fff" stroke-width=".6" opacity=".6" fill="none"/>`],
  [20, "duvar rafı", `<path d="M2 26H24" stroke="#c98d4d" stroke-width="2.2" stroke-linecap="round"/>`],
  [21, "ilk kitapları", `<path d="M5 25V17M8 25V18M11 25V16" stroke-width="2.4" stroke="#e11d48"/><path d="M8 25V18" stroke-width="2.4" stroke="#2563eb"/>`],
  [22, "oyuncak roket", `<path d="M19 10Q23 14 22 22H16Q15 14 19 10Z" fill="#fff"/><path d="M16 19L13.5 25H16.5ZM22 19L24.5 25H21.5Z" fill="#ef4444"/><circle cx="19" cy="16.5" r="1.5" fill="#38bdf8"/><path d="M17.5 22h3l-1.5 3Z" fill="#fbbf24"/>`],
  [27, "minik patikler", `<path d="M5 27V30M12 27V30" stroke="#fff" stroke-width=".6"/><path d="M3.5 30H7V33H10V36H5Q3.5 36 3.5 34ZM10.5 30H14V33H17V36H12Q10.5 36 10.5 34Z" fill="#60a5fa" stroke="#fff" stroke-width=".5"/>`],
  [14, "halı", `<ellipse cx="49" cy="67" rx="34" ry="4" fill="#7fb0d8"/>`],
  [25, "komodin", `<rect x="1" y="46" width="19" height="18" rx="1.5" fill="#fffaf0"/><path d="M1 52H20M1 58H20" stroke="#d9c5a0" stroke-width=".8"/><path d="M9 49h3M9 55h3M9 61h3" stroke="#c98d4d" stroke-width="1.3"/>`],
  [23, "gece lambası", `<circle cx="11" cy="41" r="7" fill="#fff2b8" opacity=".45"/><path d="M12.5 37a4.5 4.5 0 1 0 0 8.5 5.5 5.5 0 0 1 0-8.5Z" fill="#fde047"/>`],
  [26, "biberon", `<rect x="2.5" y="40" width="4" height="6" rx="1" fill="#fff"/><path d="M2.5 43H6.5V46H2.5Z" fill="#fef3c7"/><path d="M3 40H6L4.5 37Z" fill="#fb923c"/>`],
  [36, "bez paketi", `<rect x="13" y="39" width="7" height="7" rx="1" fill="#34d399"/><path d="M14.5 42.5h4" stroke="#fff" stroke-width="1.5"/>`],
  [33, "peluş zürafa", `<path d="M20 64V50Q20 48 22 48V34Q22 31 25 31H29V35H25.5V50H27V64" fill="#fbbf24"/><path d="M23 38h1.5M23 43h1.5M22 52h2M24 57h2" stroke="#92400e" stroke-width="1.5"/><path d="M24 31V28M26 31V28" stroke="#92400e" stroke-width=".9"/><circle cx="26.5" cy="33" r=".6"/>`],
  [15, "beşik", `<path d="M29 38H69V46H29Z" fill="#dfeffd"/>${BESIK_ON}`],
  [16, "yatak ve yastık", `<rect x="33" y="37" width="32" height="6.5" rx="3" fill="#7fb3f5"/><rect x="35" y="35.5" width="11" height="5" rx="2.5" fill="#fff"/>`],
  [31, "yumuşak battaniye", `<path d="M54 42Q61 39 68 42L66 56Q60 53 55 56Z" fill="#fbbf24"/><path d="M55 47Q61 44 67 47M55 51Q61 48 66 51" stroke="#fff" stroke-width=".9" fill="none"/>`],
  [17, "dönence", `<g class="yu-donence"><path d="M49 0V10M34 11H64" stroke="#fff" stroke-width="1.2"/><path d="M36 11v6M49 10v9M62 11v6" stroke="#fff" stroke-width=".6"/><path d="M36 17l1.3 2.7 3 .3-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.3Z" fill="#fde047"/><path d="M52 19a4 4 0 1 0 0 7 5 5 0 0 1 0-7Z" fill="#fff"/><circle cx="62" cy="20" r="3" fill="#fda4af"/></g>`],
  [32, "oyuncak sepeti", `<circle cx="80" cy="50" r="3.5" fill="#ef4444"/><path d="M88 52l3-6 3 6Z" fill="#38bdf8"/><path d="M76 51H97L95 63H78Z" fill="#c69460"/><path d="M76 54H97M77 58H96" stroke="#8a5426" stroke-width=".8"/>`],
  [18, "ayıcık", `<g transform="translate(86 63)"><circle cy="-5" r="5" fill="#b98352"/><circle cy="-12" r="4" fill="#c99363"/><circle cx="-3" cy="-15.5" r="1.5" fill="#b98352"/><circle cx="3" cy="-15.5" r="1.5" fill="#b98352"/><circle cx="-1.4" cy="-12.5" r=".6"/><circle cx="1.4" cy="-12.5" r=".6"/></g>`],
  [35, "harfli küpler", `<rect x="3" y="65" width="6" height="6" rx=".8" fill="#ef4444"/><rect x="9.5" y="65" width="6" height="6" rx=".8" fill="#2563eb"/><path d="M4.5 70l1.5-4 1.5 4M11 70v-4h2v2h-2h2.5v2Z" stroke="#fff" stroke-width=".7" fill="none"/>`],
  [30, "oyuncak tren", `<path d="M72 66H80V70H72ZM81.5 67H88V70H81.5ZM89.5 67H96V70H89.5Z" fill="#22c55e"/><path d="M72 63h3.5v3H72ZM77.5 63.5h1.5v2.5h-1.5Z" fill="#ef4444"/><g fill="#1f2937"><circle cx="74" cy="70.5" r="1.2"/><circle cx="78" cy="70.5" r="1.2"/><circle cx="83" cy="70.5" r="1.2"/><circle cx="87" cy="70.5" r="1.2"/><circle cx="91" cy="70.5" r="1.2"/><circle cx="94.5" cy="70.5" r="1.2"/></g>`],
  [37, "hastane çantası", `<path d="M22 63Q22 59 26 59Q30 59 30 63" fill="none" stroke="#1d4ed8" stroke-width="1.3"/><rect x="18" y="62" width="16" height="9" rx="2" fill="#60a5fa"/><path d="M26 69.5C22 66.5 23.5 63.5 26 65.5C28.5 63.5 30 66.5 26 69.5Z" fill="#fff"/>`]
];
const BOYA = `<path d="M10 63L20 26L30 63M13.5 50H26.5M16 41H24M18 33H22" stroke="#c98d4d" stroke-width="2" fill="none"/><path d="M44 0H72V34Q66 30 60 35T44 32Z" fill="#8fbfe6"/><rect x="52" y="54" width="12" height="10" rx="1" fill="#e5e7eb"/><path d="M52 57H64V59H52Z" fill="#60a5fa"/>`;
const bebekOdasi = (h, yeni) => (h < 13 ? BOYA : "") + BEBEK_PARCA.filter(x => x[0] <= h).map(x => (yeni === x[0] ? `<g class="yu-yeni">${x[2]}</g>` : x[2])).join("");
// Spor odası: birlikte her 10 antrenmanda bir eşya
const SPOR_ESYA = [
  `<circle cx="9" cy="56" r="7.5" fill="#38bdf8"/><path d="M3 53Q9 57 15 53M2 58Q9 62 16 58" stroke="#fff" stroke-width=".7" fill="none" opacity=".7"/>`,
  `<circle cx="53" cy="13" r="6" fill="#fff"/><circle cx="53" cy="13" r="6" fill="none" stroke="#1f2937" stroke-width="1.3"/><path d="M53 9.5V13L55.5 14.5" stroke="#1f2937" stroke-width="1.1" fill="none"/>`,
  `<rect x="36" y="44" width="6" height="18" rx="3" fill="#ec4899"/><path d="M36 49h6M36 57h6" stroke="#fff" stroke-width="1"/>`,
  `<path d="M66 0V8" stroke="#94a3b8" stroke-width="1.2"/><rect x="61" y="8" width="10" height="27" rx="4" fill="#dc2626"/><path d="M61 15h10M61 28h10" stroke="#7f1d1d" stroke-width="1.5"/>`,
  `<path class="yu-ampul" d="M44 18L38 29H42.5L40 38L48.5 26H44L47 18Z" fill="#fde047"/>`,
  `<path d="M4 9V4H36V9" fill="none" stroke="#cbd5e1" stroke-width="2"/><path d="M8 4H14M26 4H32" stroke="#111827" stroke-width="3"/>`,
  `<rect x="78" y="14" width="11" height="15" rx="1.5" fill="#111827"/><circle cx="83.5" cy="18" r="1.8" fill="#64748b"/><circle cx="83.5" cy="24" r="3.3" fill="#64748b"/>`,
  `<path class="yu-ampul" d="M0 1.2H98" stroke="#e879f9" stroke-width="2"/>`,
  `<path d="M46 40H60" stroke="#c98d4d" stroke-width="2"/><path d="M50 30H56V33Q56 36 53 36Q50 36 50 33Z" fill="#fbbf24"/><path d="M53 36V39M51 39H55M50 31H48V33H50M56 31H58V33H56" stroke="#fbbf24" stroke-width="1" fill="none"/>`
];
const salonEsyasi = (n) => SPOR_ESYA.slice(0, Math.floor(n / 10)).join("") + `<path d="M64 62a7 7 0 1 1 9 0Z" fill="${n >= 100 ? "#fbbf24" : "#22c1a1"}"/><path d="M66 51Q68.5 46 71 51" stroke="${n >= 100 ? "#fbbf24" : "#22c1a1"}" stroke-width="1.8" fill="none"/>`;
// Kitaplık: okunan her kitap bir sırt; raf dolunca pencerenin altında yığın başlar
const SIRT = ["#b91c1c", "#1d4ed8", "#0f766e", "#a16207", "#7e22ce", "#be185d", "#334155"];
const kitaplar = (n) => Array.from({ length: Math.min(n, 32) }, (_, i) => (i < 18
  ? `<path d="M${i < 12 ? 54 + i * 2.9 : 54 + (i - 12) * 2.9} ${i < 12 ? 13 : 25}v-${6.5 + (i * 7) % 4}" stroke="${SIRT[(i * 3) % 7]}" stroke-width="2.4"/>`
  : `<rect x="${4 + (i % 3)}" y="${59.8 - (i - 18) * 2.2}" width="${14 - (i * 5) % 3}" height="2" fill="${SIRT[(i * 3) % 7]}"/>`)).join("");
// Salon duvarı: kendi fotoğrafınız ve son izlenen üç filmin afişi
const cerceve = (src) => `<rect x="32.5" y="8" width="24" height="18" rx="1" fill="#7a4a2c"/><rect x="34" y="9.5" width="21" height="15" fill="#fff2d8"/>${src ? `<image href="${src}" x="34" y="9.5" width="21" height="15" preserveAspectRatio="xMidYMid slice"/>` : `<path d="M35 23.5l6-7 4 4 4-3 5 6Z" fill="#d95a52"/><circle cx="50" cy="13.5" r="1.8" fill="#f8c35a"/>`}${dokunus("kkPanel('cerceve')", 31, 4, 27, 31, "Fotoğraf çerçevesi")}`;
const afisler = (l = []) => l.map((f, i) => { const x = 59.5 + i * 8.6; return `<rect x="${x - 0.6}" y="9.4" width="8.2" height="12.2" fill="#1f2937"/><rect x="${x}" y="10" width="7" height="11" fill="${SIRT[(f.ad.length + i) % 7]}"/><text x="${x + 3.5}" y="17.8" text-anchor="middle" font-size="6" font-weight="800" fill="#fff" font-family="Inter,sans-serif">${escapeHtml(f.ad.slice(0, 1).toLocaleUpperCase("tr-TR"))}</text>${f.afis ? `<image href="${escapeHtml(f.afis)}" x="${x}" y="10" width="7" height="11" preserveAspectRatio="xMidYMid slice"/>` : ""}`; }).join("");
// Buzdolabı kapısı: pişirilen ülkelerin mıknatısları, eşin notu, alışveriş kâğıdı
const dolapKapisi = (e) => `<rect x="74" y="16" width="20" height="50" rx="2.5" fill="#e8eef3"/><path d="M74 34H94" stroke="#b8c4ce"/><path d="M76 27v5M76 37v8" stroke="#94a3b8" stroke-width="1.5"/>${(e.miknatis || []).slice(0, 6).map((b, i) => `<text x="${81.5 + (i % 3) * 4.8}" y="${23.5 + Math.floor(i / 3) * 6.5}" text-anchor="middle" font-size="5">${b}</text>`).join("")}${e.not ? `<g class="yu-kagit"><path d="M80 36H90V46H80Z" fill="#fde68a"/><path d="M85 44C81.5 41 83 38.5 85 40C87 38.5 88.5 41 85 44Z" fill="#f43f5e"/></g>` : ""}${e.urun ? `<path d="M79 48H90V62H79Z" fill="#fff" stroke="#cbd5e1" stroke-width=".5"/><path d="M81 51.5h7M81 54.5h6M81 57.5h7${e.urun > 3 ? "M81 60h4" : ""}" stroke="#64748b" stroke-width=".9"/><circle cx="84.5" cy="48.5" r="1.2" fill="#ef4444"/>` : ""}${dokunus("kkPanel('buzdolabi')", 73, 14, 24, 54, "Buzdolabı")}`;
// Tezgâhtaki saksı: gerçek bitkilerin en susuzu. durum 0 diri, 1 sulama günü, 2 gecikmiş
const YAPRAK = [
  `<path d="M10 35Q0 33 1 23Q9 26 10 35ZM10 35Q20 33 19 23Q11 26 10 35ZM10 35Q5 26 10 17Q15 26 10 35Z" fill="#3f9d57"/><path d="M10 35V20" stroke="#bbf7d0" stroke-width=".6"/>`,
  `<path d="M10 35Q1 36 0 29Q8 28 10 35ZM10 35Q19 36 20 29Q12 28 10 35ZM10 35Q6 28 11 21Q14 28 10 35Z" fill="#93a94a"/>`,
  `<path d="M10 35Q3 28 -1 38Q2 40 4 36Q7 34 10 35ZM10 35Q17 28 21 38Q18 40 16 36Q13 34 10 35ZM10 35Q9 27 15 25Q15 30 10 35Z" fill="#a9824a"/>`
];
const saksi = (b) => `<g>${YAPRAK[b?.durum || 0]}<path d="M5 35H15L13.5 43H6.5Z" fill="#d9643a"/><path d="M4.3 34.5H15.7" stroke="#b94f2b" stroke-width="1.8"/>${b?.durum ? `<path class="yu-ampul" d="M18 16Q22 21 18 23.5Q14 21 18 16Z" fill="#38bdf8" stroke="#fff" stroke-width=".7"/>` : ""}${b ? dokunus("evSula()", 0, 14, 23, 34, "Bitkiyi sula") : ""}</g>`;
// Evin havası: temizleyici tozlu ölçerse toz, temizse ışıltı
const havaKati = (h) => (h === "kirli" ? `<g class="yu-toz" fill="#8a6a3c">${Array.from({ length: 34 }, (_, i) => `<circle cx="${40 + (i * 97) % 306}" cy="${182 + (i * 61) % 146}" r="${1.2 + i % 3 * 0.7}" opacity="${0.35 + i % 3 * 0.12}"/>`).join("")}</g>` : h === "temiz" ? [[52, 196], [236, 190], [330, 200], [130, 274], [238, 286], [342, 270]].map(([x, y], i) => `<path class="yu-ampul" style="animation-delay:${i * 0.5}s" d="M${x} ${y - 4}L${x + 1} ${y - 1}L${x + 4} ${y}L${x + 1} ${y + 1}L${x} ${y + 4}L${x - 1} ${y + 1}L${x - 4} ${y}L${x - 1} ${y - 1}Z" fill="#fff"/>`).join("") : "");

export const ODALAR = {
  bebek: (o) => `<rect width="98" height="72" fill="#a9cfee"/>${pencere(74, 8, o.gok)}${zemin("#c99c6b", 62)}${bebekOdasi(o.e.hafta ?? 99, o.e.yeniParca)}`,
  yatak: (o) => `<rect width="98" height="72" fill="#7d68b0"/><path d="M0 0H98V9H0Z" fill="#6b579b"/>${pencere(66, 12, o.gok)}<rect x="22" y="12" width="20" height="14" rx="1" fill="#efe7fb"/><path d="M27 23l5-6 3 3 3-4 3 7Z" fill="#a78bda"/>${zemin("#8f6b4a", 62)}<rect x="14" y="30" width="6" height="36" rx="2" fill="#4c3b78"/><rect x="18" y="50" width="72" height="13" rx="3" fill="#f3ecff"/><path d="M20 63v4M87 63v4" stroke="#4c3b78" stroke-width="3"/><rect x="20" y="43" width="18" height="9" rx="4" fill="#fff"/>${o.yatanlar || ""}${YORGAN}<rect x="1" y="50" width="11" height="17" fill="#5c4a86"/><path d="M3 50h7l-1.5-6h-4Z" fill="${o.lamba.yatak ? "#ffe9a8" : "#cbb8ef"}"/>`,
  calisma: (o) => `<rect width="98" height="72" fill="#eab06a"/><rect y="0" width="98" height="72" fill="url(#yuCizgi)" opacity=".25"/>${pencere(10, 10, o.gok)}<path d="M52 14H88M52 26H80" stroke="#8a5426" stroke-width="2.4"/>${kitaplar(o.e.kitap ?? 9)}<circle cx="74" cy="22" r="3" fill="#6fae6f"/>${zemin("#a9703f", 62)}${o.kisi || ""}${o.laptop === false ? "" : `<rect x="62" y="30" width="20" height="13" rx="1.5" fill="#334155"/><rect x="63.5" y="31.5" width="17" height="10" fill="${o.lamba.calisma ? "#9bd8ff" : "#5b7288"}"/><path d="M59 43.5H86" stroke="#94a3b8" stroke-width="2"/>`}${MASA_ON}`,
  mutfak: (o) => `<rect width="98" height="72" fill="#62bca8"/><path d="M0 30H72V42H0Z" fill="url(#yuFayans)"/><rect x="4" y="5" width="22" height="16" rx="1.5" fill="#f6ead6"/><rect x="28" y="5" width="22" height="16" rx="1.5" fill="#f6ead6"/><path d="M15 5V21M39 5V21" stroke="#cdbb98" stroke-width=".8"/>${zemin("#d9c3a3", 64)}${dolapKapisi(o.e)}<rect x="29" y="31" width="20" height="11" rx="2" fill="#e5484d"/><path d="M27 34h3M48 34h3M29 31h20" stroke="#8f2529" stroke-width="1.8"/>${o.buhar ? `<g class="yu-buhar" stroke="#fff" stroke-width="1.5" fill="none" stroke-linecap="round"><path d="M34 28q-3 -4 0 -8"/><path d="M40 28q3 -4 0 -8"/><path d="M45 28q-3 -4 0 -8"/></g>` : ""}${TEZGAH_ON}${o.kisi || ""}${saksi(o.e.bitki)}`,
  salon: (o) => `<rect width="98" height="72" fill="#e9948b"/>${cerceve(o.e.foto)}${afisler(o.e.film)}${pencere(5, 9, o.gok)}${zemin("#b97a4c", 63)}<ellipse cx="49" cy="68.5" rx="44" ry="3.5" fill="#f3d9b8"/><path d="M92 66V26" stroke="#5a4032" stroke-width="1.8"/><path d="M84 27L88 15H95L98 27Z" fill="${o.lamba.salon ? "#ffeaa6" : "#f0dcc0"}"/><rect x="13" y="35" width="72" height="24" rx="7" fill="#c4525f"/><path d="M49 36V52" stroke="#a63f4d"/>${o.kisi || ""}${KOLTUK_ON}`,
  spor: (o) => `<rect width="98" height="72" fill="#4d64c8"/><path d="M0 0L98 34V44L0 10Z" fill="#5b73d8"/><rect x="7" y="9" width="26" height="36" rx="1" fill="#c7d7fb" opacity=".55"/><path d="M12 40L28 14M18 42L31 21" stroke="#fff" stroke-width="1.5" opacity=".5"/><rect y="62" width="98" height="10" fill="#29357f"/><path d="M75 30V60M91 30V60M75 38H91M75 50H91" stroke="#c7d2fe" stroke-width="1.8"/><g fill="#f43f5e"><circle cx="78" cy="35" r="3.5"/><circle cx="88" cy="35" r="3.5"/></g><g fill="#fbbf24"><circle cx="78" cy="47" r="3.5"/><circle cx="88" cy="47" r="3.5"/></g>${salonEsyasi(o.e.spor ?? 0)}${o.kisi || `<path d="M22 64H56" stroke="#dbe3f5" stroke-width="2.5"/><circle cx="26" cy="62" r="7" fill="#f43f5e"/><circle cx="52" cy="62" r="7" fill="#f43f5e"/><circle cx="26" cy="62" r="2" fill="#8f1d36"/><circle cx="52" cy="62" r="2" fill="#8f1d36"/>`}`
};
export const ODA_AD = { bebek: "Bebek odası", yatak: "Yatak odası", calisma: "Çalışma odası", mutfak: "Mutfak", salon: "Salon", spor: "Spor odası", cati: "Kedilerin çatısı" };
const ODA_IS = { bebek: "openApp('gebelik')", yatak: "yuUyku()", calisma: "openTasksFromHome()", mutfak: "kkPanel('beslenme')", salon: "aksamAc()", spor: "openApp('spor')", cati: "openApp('akilliev')" };

// ---- yaramazlıklar: oda, çizim ve isteğe bağlı koşul. Yerel ölçü odanındır; kediyi eşyanın arkasına almak için ön parça sonradan yeniden çizilir. ----
const zzz = (x, y) => `<g class="yu-zzz" fill="#fff" font-weight="800" font-family="Inter,sans-serif"><text x="${x}" y="${y}" font-size="8">z</text><text x="${x + 6}" y="${y - 7}" font-size="10">z</text><text x="${x + 13}" y="${y - 15}" font-size="12">Z</text></g>`;
const at = (x, y, ic) => `<g transform="translate(${x} ${y})">${ic}</g>`;
export const OLAY = [
  { id: "pervaz", kim: "luna", oda: "cati", ciz: () => kedi("luna-sarkan", 222, 38, 36) },
  { id: "minder", kim: "luna", oda: "cati", ciz: () => `<ellipse cx="98" cy="80" rx="36" ry="6" fill="#b5475a"/>${kedi("luna-tostum", 98, 80, 52)}` },
  { id: "besik", kim: "luna", oda: "bebek", ne: (o) => !(o.esya?.hafta < 15), ciz: () => `${kedi("luna-tostum", 49, 55, 33)}${BESIK_ON}` },
  { id: "tezgah", kim: "luna", oda: "mutfak", ciz: () => kedi("luna-otur", 58, 43, 38) },
  { id: "koltuk", kim: "luna", oda: "salon", ciz: () => `${kedi("luna-tostum", 62, 55, 37)}${KOLTUK_ON}` },
  { id: "klavye", kim: "luna", oda: "calisma", ciz: () => `${kedi("luna-tostum", 70, 45, 34)}${MASA_ON}<g class="yu-harf" fill="#fff" font-size="7" font-weight="800" font-family="monospace"><text x="46" y="26">g</text><text x="52" y="17">h</text><text x="90" y="22">k</text><text x="86" y="12">j</text></g>` },
  { id: "yatak", kim: "luna", oda: "yatak", bos: 1, ciz: () => `${YORGAN}${kedi("luna-kivrik", 62, 51, 28)}${zzz(70, 24)}` },
  { id: "kutu", kim: "luna", oda: "salon", ciz: () => `<path d="M10 49H50V70H10Z" fill="#c69460"/><path d="M10 49L4 43H18M50 49L56 43H42" fill="#dcb07c"/><path d="M27 49H33V56H27Z" fill="#e8cf9e"/><path d="M10 49H50" stroke="#a87542"/>${kedi("luna-bakan", 30, 49, 34, { sinif: "yu-bakin" })}` },
  { id: "yumak", kim: "luna", oda: "spor", ciz: () => `<path d="M30 66 Q50 60 70 67 T92 65" fill="none" stroke="#fb7185" stroke-width="1.5"/><g class="yu-yuvarlan"><circle cx="24" cy="62" r="7" fill="#fb7185"/><path d="M18 60q6 4 12 0M19 64q6 -6 10 -7M22 56q-1 7 3 12" stroke="#be123c" stroke-width="1" fill="none"/></g>${kedi("luna-pati", 50, 67, 46)}` },
  { id: "mamabekle", kim: "luna", oda: "mutfak", ciz: () => `${kedi("luna-otur", 60, 69, 44)}<path d="M20 63H40L37 70H23Z" fill="#60a5fa"/><path d="M20 63H40" stroke="#dbeafe" stroke-width="1.8"/>` },
  { id: "kar", kim: "luna", oda: "cati", ne: (o) => o.kar, ciz: () => kedi("luna-sarkan", 222, 38, 36, { sinif: "yu-bakin" }) },
  { id: "otur", kim: "ra", oda: "cati", ciz: () => kedi("ra-otur", 162, 82, 66) },
  { id: "bardak", kim: "ra", oda: "calisma", ciz: () => `${kedi("ra-pati", 70, 43, 38)}${MASA_ON}<g class="yu-dus"><path d="M44 35h8v8h-8Z" fill="#38bdf8"/><path d="M44 37h-3v4h3" fill="none" stroke="#38bdf8" stroke-width="1.5"/></g>` },
  { id: "supurge", kim: "ra", oda: "salon", ciz: () => `<g class="yu-gez">${kedi("ra-otur", 0, 63, 44)}<path d="M-17 69V66Q-17 62 0 62Q17 62 17 66V69Z" fill="#1f2937"/><path d="M-17 66H17" stroke="#64748b" stroke-width="1"/><circle cy="64" r="1.5" fill="#34d399"/></g>` },
  { id: "pusu", kim: "ra", oda: "salon", ciz: () => `${kedi("ra-bakan", 32, 36, 30)}` },
  { id: "dolap", kim: "ra", oda: "mutfak", ciz: () => `<rect x="74" y="34" width="20" height="32" fill="#fff8d8"/><path d="M75 45H93M75 55H93" stroke="#d8cfa2"/><rect x="77" y="40" width="5" height="5" fill="#fbbf24"/><circle cx="88" cy="52" r="3" fill="#ef4444"/><path d="M94 34L98 37V68L94 66Z" fill="#cfd8df"/>${kedi("ra-pati", 54, 69, 46, { ters: 1 })}` },
  { id: "yayil", kim: "ra", oda: "yatak", bos: 1, ciz: () => `${YORGAN}${kedi("ra-kivrik", 62, 51, 28)}${zzz(70, 24)}` },
  { id: "hakem", kim: "ra", oda: "spor", ciz: () => `<rect x="60" y="54" width="32" height="5" rx="2" fill="#111827"/><path d="M65 59V68M87 59V68" stroke="#94a3b8" stroke-width="2.5"/>${kedi("ra-otur", 76, 55, 42)}` },
  { id: "donence", kim: "ra", oda: "bebek", ne: (o) => !(o.esya?.hafta < 17), ciz: () => `${kedi("ra-pati", 20, 66, 46, { ters: 1, sinif: "yu-zipzip" })}<path d="M36 17l1.3 2.7 3 .3-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.3Z" fill="#fde047" class="yu-parla"/>` },
  { id: "saksi", kim: "ra", oda: "salon", ciz: () => `<g class="yu-egil"><path d="M8 68L6 55H20L18 68Z" fill="#d9643a"/><path d="M13 55Q-2 46 3 33Q12 40 13 55ZM13 55Q27 45 22 31Q13 40 13 55Z" fill="#3f9d6a"/></g><path d="M22 69q8 -4 16 0Z" fill="#5b3a24"/>${kedi("ra-pati", 40, 69, 46)}` },
  { id: "tuvaletkagidi", kim: "ra", oda: "yatak", bos: 1, ciz: () => `<path d="M6 40Q14 66 40 60T92 66" fill="none" stroke="#fff" stroke-width="6"/><path d="M6 40Q14 66 40 60T92 66" fill="none" stroke="#d6dbe6" stroke-width=".8" stroke-dasharray="1.5 6"/>${kedi("ra-pati", 40, 68, 46)}<circle cx="7" cy="38" r="6" fill="#fff"/><circle cx="7" cy="38" r="2" fill="#b9a68a"/>` },
  { id: "kar", kim: "ra", oda: "cati", ne: (o) => o.kar, ciz: () => kedi("ra-otur", 176, 82, 66, { sinif: "yu-bakin" }) },
  { id: "kovala", kim: "iki", oda: "kat", ciz: () => `<g class="yu-kos">${kedi("ra-kos", -44, 332, 42)}<path d="M-92 322h-14M-90 312h-18M-94 302h-10" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/></g><g class="yu-kos bir">${kedi("luna-kos", -44, 332, 40)}<path d="M-92 322h-14M-90 312h-18" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/></g>` }
];
// Hayattan gelen sahneler: rastgele seçilmez, ortada bir sebep varken görünür. Dokununca panel açılır.
export const HAYAT = {
  calinti: { id: "calinti", kim: "ra", oda: "cati", panel: "calinti", ciz: () => `${kedi("ra-otur", 168, 82, 68)}<g class="yu-yer" transform="translate(168 46)"><g class="yu-kagit"><path d="M-13 -5L12 -8L15 10L-10 13Z" fill="#fffdf2" stroke="#c9bd98" stroke-width=".8"/><path d="M-8 0L9 -2M-7 4L10 2M-6 8L4 7" stroke="#64748b" stroke-width="1.2" stroke-linecap="round"/><path d="M-13 -5L12 -8L11 -11L-12 -8Z" fill="#f43f5e"/></g></g>` },
  posta: { id: "posta", kim: "luna", oda: "cati", panel: "evposta", ciz: () => `<ellipse cx="98" cy="81" rx="28" ry="4" fill="#b5475a"/>${kedi("luna-otur", 98, 81, 64)}<g class="yu-yer" transform="translate(98 52)"><g class="yu-kagit"><rect x="-15" y="-8" width="30" height="19" rx="2" fill="#fff" stroke="#cbd5e1" stroke-width=".8"/><path d="M-15 -7L0 4L15 -7" fill="none" stroke="#94a3b8" stroke-width="1.2"/><path d="M0 7.5C-6 2 -4 -2 0 1C4 -2 6 2 0 7.5Z" fill="#f43f5e"/></g></g>` },
  tuvalet: { id: "tuvalet", kim: "luna", oda: "cati", ciz: () => `<path d="M6 82V52Q6 20 40 20Q74 20 74 52V82Z" fill="#8b94a3"/><path d="M12 82V54Q12 26 40 26" fill="none" stroke="#a9b2c0" stroke-width="2"/><ellipse cx="40" cy="55" rx="23" ry="22" fill="#2b3240"/>${kedi("luna-bakan", 40, 70, 36, { sinif: "yu-bakin" })}<path d="M10 68H70V82H10Z" fill="#9aa3b2"/><path d="M30 76h20" stroke="#dbe2ec" stroke-width="2.4" stroke-linecap="round"/><g class="yu-parla" fill="#e6cf9f"><circle cx="78" cy="70" r="1.6"/><circle cx="84" cy="76" r="1.3"/><circle cx="80" cy="79" r="1.8"/><circle cx="90" cy="80" r="1.4"/></g>` },
  kus: { id: "kus", kim: "luna", oda: "cati", ciz: () => `<ellipse cx="98" cy="81" rx="30" ry="4.5" fill="#b5475a"/>${kedi("luna-arka", 98, 81, 66)}<path class="yu-parla" d="M124 22l5 -5M129 28h7M124 34l5 4" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round"/>` }
};
export function olayCiz(x) {
  if (x.oda === "kat") return `<svg x="36" y="256" width="318" height="80" viewBox="36 256 318 80" overflow="hidden">${x.ciz()}</svg>`;
  const [ox, oy, w = 98, h = 72] = ODA[x.oda];
  return `<svg class="yu-giris" x="${ox}" y="${oy}" width="${w}" height="${h}" overflow="hidden">${x.ciz()}</svg>`;
}

// ---- dışarısı ----
const DAMLA = Array.from({ length: 110 }, (_, i) => [(i * i * 31 + i * 83) % 390, (i * i * 17 + i * 67) % 340, i % 5]);
export function yagis(tur, siddet = 1) {
  if (!tur) return "";
  const l = DAMLA.slice(0, Math.round(110 * siddet));
  return `<g class="yu-yagis ${tur}">${[0, -340].map(k => `<g transform="translate(0 ${k})">${l.map(([x, y, s]) => (tur === "kar" ? `<circle cx="${x}" cy="${y}" r="${1.1 + s * 0.4}" fill="#fff" opacity="${0.6 + s * 0.08}"/>` : `<path d="M${x} ${y}l-3 ${11 + s * 2}" stroke="#cfe6ff" stroke-width="1.2" opacity=".6"/>`)).join("")}</g>`).join("")}</g>`;
}
const bulut = (x, y, k, r, o, c) => `<g class="yu-bulut ${c}"><g transform="translate(${x} ${y}) scale(${k})" fill="${r}" opacity="${o}"><ellipse rx="34" ry="11"/><circle cx="-13" cy="-7" r="12"/><circle cx="7" cy="-11" r="16"/><circle cx="22" cy="-3" r="9"/></g></g>`;
// ---- özel gün süsleri (js/ev-hayat.js ozelGun): evin önüne ve içine çizilir ----
const AMPUL = ["#f43f5e", "#fbbf24", "#34d399", "#38bdf8", "#e879f9"];
const dizi = (x1, y1, x2, y2, n, k = 0) => Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return `<circle class="yu-ampul" style="animation-delay:${(i % 4) * 0.4}s" cx="${(x1 + (x2 - x1) * t).toFixed(1)}" cy="${(y1 + (y2 - y1) * t + (i % 2 ? 3 : 1)).toFixed(1)}" r="2.7" fill="${AMPUL[(i + k) % 5]}"/>`; }).join("");
const cam = `<g transform="translate(224 326)"><path d="M-3 0V-6H3V0Z" fill="#7a4a2c"/><path d="M0 -50L13 -31H8L17 -17H11L20 -5H-20L-11 -17H-17L-8 -31H-13Z" fill="#1f7a4d"/><path d="M-10 -31Q0 -26 11 -33M-14 -17Q0 -11 15 -19" stroke="#fde68a" stroke-width="1.3" fill="none"/><path d="M0 -57l1.8 4 4.3 .5-3.2 2.9.9 4.3L0 -47.5l-3.8 2.2.9-4.3-3.2-2.9 4.3-.5Z" fill="#fde047" class="yu-parla"/>${[[-5, -34], [5, -26], [-9, -20], [2, -15], [10, -9], [-12, -8], [-1, -40]].map(([x, y], i) => `<circle class="yu-ampul" style="animation-delay:${i * 0.3}s" cx="${x}" cy="${y}" r="2" fill="${AMPUL[i % 5]}"/>`).join("")}<g stroke="#fff" stroke-width="1.2"><rect x="-19" y="-7" width="11" height="8" fill="#e11d48"/><path d="M-13.5 -7V1"/><rect x="9" y="-9" width="10" height="10" fill="#2563eb"/><path d="M14 -9V1"/></g></g>`;
const kardanAdam = `<g transform="translate(372 346)"><ellipse cy="0" rx="14" ry="2.5" fill="#000" opacity=".12"/><circle cy="-9" r="10" fill="#fff"/><circle cy="-24" r="7.5" fill="#fff"/><circle cy="-35" r="5.5" fill="#fff"/><path d="M-6 -39H6M-4 -39V-46H4V-39Z" fill="#1f2937" stroke="#1f2937" stroke-width="1.8"/><path d="M0 -35L8 -33.5L0 -32.5Z" fill="#f97316"/><circle cx="-2" cy="-36.5" r=".9" fill="#111"/><circle cx="2.5" cy="-36.5" r=".9" fill="#111"/><path d="M-6 -30Q0 -27 6 -30L7 -27Q0 -24 -6 -27Z" fill="#dc2626"/><path d="M-7 -25L-15 -31M7 -25L14 -32" stroke="#7a4a2c" stroke-width="1.5" stroke-linecap="round"/><circle cy="-22" r=".9"/><circle cy="-17" r=".9"/></g>`;
// Türk bayrağı 30x20; ölçüler resmî oranlardan (hilal ve yıldız)
const bayrak = (yarim) => `<path d="M20 172V84" stroke="#e5e7eb" stroke-width="2.2"/><circle cx="20" cy="83" r="2" fill="#fbbf24"/><g class="yu-yer" transform="translate(21 ${yarim ? 104 : 86}) scale(1.15)"><g class="yu-bayrak"><rect width="30" height="20" fill="#e30a17"/><circle cx="10" cy="10" r="5" fill="#fff"/><circle cx="11.25" cy="10" r="4" fill="#e30a17"/><path d="M0 -2.5L.59 -.81 2.38 -.77 .95 .31 1.47 2.02 0 1 -1.47 2.02 -.95 .31 -2.38 -.77 -.59 -.81Z" transform="translate(16.9 10) rotate(-90)" fill="#fff"/></g></g>`;
const balonlar = [[46, 120, "#f43f5e"], [60, 106, "#fbbf24"], [340, 118, "#38bdf8"], [326, 104, "#a78bfa"]].map(([x, y, r], i) => `<g class="yu-bulut ${i % 2 ? "b" : ""}" style="animation-duration:${7 + i}s"><path d="M${x} ${y + 13}Q${x + 4} ${y + 30} ${x} ${y + 46}" stroke="#fff" stroke-width=".8" fill="none" opacity=".8"/><ellipse cx="${x}" cy="${y}" rx="10" ry="12.5" fill="${r}"/><path d="M${x - 2.5} ${y + 14.5}h5l-2.5 -3.5Z" fill="${r}"/><ellipse cx="${x - 3.5}" cy="${y - 4.5}" rx="2.2" ry="3.5" fill="#fff" opacity=".6"/></g>`).join("");
const kalpler = Array.from({ length: 7 }, (_, i) => `<g class="yu-yer" transform="translate(${66 + i * 43} ${i % 2 ? 58 : 46}) scale(1.3)"><path class="yu-buharkalp" style="animation-delay:${i * 0.6}s" d="M0 6C-9 -2 -6 -9 0 -4C6 -9 9 -2 0 6Z" fill="${i % 2 ? "#fb7185" : "#f43f5e"}"/></g>`).join("");
const cicekler = [44, 66, 330, 350].map((x, i) => `<g transform="translate(${x} 336)"><path d="M0 0V-13" stroke="#3f9d6a" stroke-width="2"/>${[0, 72, 144, 216, 288].map(a => `<ellipse cy="-4.5" rx="2.8" ry="4" transform="translate(0 -15) rotate(${a})" fill="${["#f472b6", "#fbbf24", "#fb7185", "#c084fc"][i]}"/>`).join("")}<circle cy="-15" r="2.3" fill="#fff7d6"/></g>`).join("");
const fisekler = [[80, 34, "#fde047"], [210, 22, "#fb7185"], [320, 40, "#38bdf8"], [150, 46, "#a3e635"]].map(([x, y, r], i) => `<g class="yu-fisek" style="animation-delay:${i * 0.7}s" stroke="${r}" stroke-width="2" stroke-linecap="round">${Array.from({ length: 12 }, (_, k) => { const a = k * Math.PI / 6; return `<path d="M${(x + Math.cos(a) * 7).toFixed(1)} ${(y + Math.sin(a) * 7).toFixed(1)}L${(x + Math.cos(a) * 22).toFixed(1)} ${(y + Math.sin(a) * 22).toFixed(1)}"/>`; }).join("")}</g>`).join("");
const serit = (yazi) => { const w = Math.min(300, yazi.length * 7.6 + 30); return `<g transform="translate(195 72)"><path d="M${-w / 2 - 12} -7L${-w / 2 - 4} 2L${-w / 2 - 12} 11H${-w / 2 + 8}V-7ZM${w / 2 + 12} -7L${w / 2 + 4} 2L${w / 2 + 12} 11H${w / 2 - 8}V-7Z" fill="#9f1239"/><rect x="${-w / 2}" y="-12" width="${w}" height="22" rx="3" fill="#e11d48"/><text y="4" text-anchor="middle" font-size="13" font-weight="800" fill="#fff" font-family="Inter,sans-serif">${escapeHtml(yazi)}</text></g>`; };
export function susler(g, d) {
  return `${g?.fisek ? fisekler : ""}${g?.bayrak ? bayrak(g.bayrak === "yarim") : ""}${g?.agac ? `${dizi(84, 70, 306, 70, 15)}${dizi(24, 172, 82, 74, 8, 2)}${dizi(366, 172, 308, 74, 8, 3)}${cam}${[[0, -28], [-5, -14], [5, -8], [3, -20]].map(([x, y], i) => `<circle class="yu-ampul" style="animation-delay:${i * 0.4}s" cx="${17 + x}" cy="${326 + y}" r="2.2" fill="${AMPUL[i]}"/>`).join("")}` : ""}${g?.balon ? balonlar : ""}${g?.kalp ? kalpler : ""}${g?.cicek ? cicekler : ""}${d.birikim && !d.disari ? kardanAdam : ""}${g?.yazi ? serit(g.yazi) : ""}`;
}
// Kutlama perdesi: iki kedi oynar, konfeti yağar
export const kutlamaCiz = (k) => `<div class="yu-kutla" onclick="this.remove()"><svg viewBox="0 0 390 300" aria-hidden="true">${Array.from({ length: 46 }, (_, i) => `<rect class="yu-konfeti" style="animation-delay:${-(i * 37 % 40) / 10}s;animation-duration:${2.4 + i % 5 * 0.4}s" x="${(i * 83 + 11) % 390}" y="-14" width="${5 + i % 3 * 2}" height="${9 - i % 3 * 2}" rx="1" fill="${AMPUL[i % 5]}"/>`).join("")}<g class="yu-dans">${kedi("luna-pati", 128, 292, 158)}</g><g class="yu-dans iki">${kedi("ra-pati", 262, 292, 158, { ters: 1 })}</g></svg><b>${escapeHtml(k.soz)}</b><span>${escapeHtml(k.alt)}</span></div>`;
// d: { gok, gece, kar, yagmur, bulut (0-3), sis, simsek, birikim (0-2), siddet, lamba{}, parlak, etiket, kisiler[], olaylar }
export function evCiz(d) {
  const oda = (ad) => {
    const [x, y] = ODA[ad], p = d.oda[ad] || {}, yanik = !d.gece || d.lamba[ad], ev = { gok: d.camGok, lamba: d.lamba, e: d.esya || {}, ...p };
    return `<g role="button" aria-label="${ODA_AD[ad]}" onclick="${ODA_IS[ad]}"><svg x="${x}" y="${y}" width="98" height="72" overflow="hidden">${ODALAR[ad](ev)}${d.gece && d.lamba[ad] ? `<g pointer-events="none">${avize(49, 3)}${isik(49, 9)}</g>` : ""}${yanik ? "" : `<rect width="98" height="72" fill="#0a1030" opacity=".6" pointer-events="none"/>`}</svg></g>`;
  };
  const kar = d.birikim, [px, py] = ODA[d.parlak] || [];
  const eW = Math.min(150, 20 + d.etiket.length * 6.6), eX = d.parlak ? Math.max(eW / 2 + 6, Math.min(384 - eW / 2, px + 49)) : 0;
  return `<svg class="yu-svg" viewBox="0 0 390 352" role="group" aria-label="Eviniz">
<defs><linearGradient id="yuIsik" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff2b8" stop-opacity=".5"/><stop offset="1" stop-color="#fff2b8" stop-opacity="0"/></linearGradient><linearGradient id="yuCati" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${d.gece ? "#f0b566" : "#cfeafa"}"/><stop offset="1" stop-color="${d.gece ? "#d98f45" : "#f3dfbd"}"/></linearGradient><linearGradient id="yuKiremit" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${d.gece ? "#8a3a34" : "#cf5a45"}"/><stop offset="1" stop-color="${d.gece ? "#6d2a29" : "#a93f33"}"/></linearGradient><pattern id="yuCizgi" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 0V7" stroke="#fff" stroke-width="1.5"/></pattern><pattern id="yuFayans" width="8" height="6" patternUnits="userSpaceOnUse"><rect width="8" height="6" fill="#8fd4c4"/><path d="M0 0H8M0 0V6" stroke="#fff" stroke-width=".7" opacity=".7"/></pattern><pattern id="yuTas" width="16" height="9" patternUnits="userSpaceOnUse"><path d="M0 0H16M4 0V4.5M12 4.5V9M0 4.5H16" stroke="#000" stroke-width=".6" opacity=".22"/></pattern></defs>
${d.gece ? (d.bulut < 3 ? `<g><circle cx="352" cy="92" r="15" fill="#f4f1dc"/><circle cx="347" cy="88" r="3" fill="#ddd8bd"/><circle cx="356" cy="97" r="2" fill="#ddd8bd"/></g>` : "") : d.bulut < 3 ? `<g class="yu-gunes"><circle cx="352" cy="92" r="28" fill="#fde047" opacity=".25"/><circle cx="352" cy="92" r="18" fill="#fde047"/></g>` : ""}
${d.bulut ? [bulut(38, 108, 1, d.gece ? "#8792b5" : "#fff", 0.85, "a"), bulut(344, 116, 0.8, d.gece ? "#7682a8" : "#f1f5fb", 0.8, "b"), ...(d.bulut > 2 ? [bulut(300, 84, 1.2, d.gece ? "#7682a8" : "#dfe6ef", 0.85, "a")] : [])].join("") : ""}
<path d="M0 336 Q195 320 390 336 V352 H0Z" fill="${kar ? "#f3f7ff" : d.gece ? "#24583a" : "#57a862"}"/>
<g><path d="M17 338V322" stroke="#6b4a30" stroke-width="4"/><path d="M17 270L31 304H24L34 326H0L10 304H3Z" fill="${d.gece ? "#1f5a40" : "#2f8a5a"}"/>${kar ? `<path d="M17 270L24 287Q17 283 10 287ZM10 304Q17 298 24 304L27 311Q17 304 7 311Z" fill="#fff"/>` : ""}</g>
<rect x="312" y="62" width="20" height="52" fill="#7a332b"/><rect x="312" y="62" width="20" height="52" fill="url(#yuTas)"/><rect x="309" y="58" width="26" height="6" rx="1.5" fill="${kar ? "#fff" : "#8f4036"}"/>${d.baca ? `<g class="yu-duman" fill="#fff"><circle cx="322" cy="50" r="5" opacity=".5"/><circle cx="326" cy="38" r="7" opacity=".35"/><circle cx="333" cy="24" r="9" opacity=".2"/></g>` : ""}
<path d="M22 174 L84 70 H306 L368 174Z" fill="url(#yuKiremit)"/><path d="M22 174 L84 70 H306 L368 174Z" fill="url(#yuTas)"/><path d="M96 82 H294 L330 166 H60Z" fill="url(#yuCati)"/>
<g role="button" aria-label="${ODA_AD.cati}" onclick="${ODA_IS.cati}"><path d="M96 82 H294 L330 166 H60Z" fill="transparent"/><path d="M60 163H330V169H60Z" fill="#8a5a34"/><path d="M96 82L60 166M294 82L330 166" stroke="#6b3a24" stroke-width="3"/>${d.gece ? `<path d="M195 82V92" stroke="#4b3a2c"/><circle cx="195" cy="95" r="3.5" fill="#fff6cf"/><circle cx="195" cy="95" r="16" fill="#fff2b8" opacity=".25"/>` : ""}
<path d="M282 163V122" stroke="#c49a62" stroke-width="7"/><path d="M279 128h7M279 134h7M279 140h7M279 146h7M279 152h7" stroke="#a37b45" stroke-width="1"/><rect x="250" y="120" width="60" height="6" rx="3" fill="#a9a39c"/><rect x="268" y="158" width="30" height="6" rx="2" fill="#a9a39c"/>
<g transform="translate(86 163)"><path d="M-12 0V-8Q-12 -21 0 -21Q12 -21 12 -8V0Z" fill="#8b94a3"/><ellipse cy="-11" rx="7.5" ry="7" fill="#2b3240"/><path d="M-5 -2h10" stroke="#c4ccd8" stroke-width="1.5"/></g><path d="M106 164L108.5 158H121.5L124 164Z" fill="#38bdf8"/><path d="M108.5 158h13" stroke="${d.mamaAz ? "#e2e8f0" : "#a16207"}" stroke-width="2.5"/></g>
${kar ? `<path d="M80 76 L84 66 Q195 ${kar > 1 ? 56 : 62} 306 66 L311 76 Q292 ${kar > 1 ? 86 : 79} 280 74 Q262 ${kar > 1 ? 87 : 79} 244 75 Q220 ${kar > 1 ? 88 : 80} 200 75 Q176 ${kar > 1 ? 87 : 79} 156 75 Q134 ${kar > 1 ? 87 : 79} 116 75 Q100 ${kar > 1 ? 88 : 80} 80 76Z" fill="#fff"/><path d="M22 174 L58 114 Q66 118 60 130 Q58 140 50 142 Q50 156 40 160 Q36 172 22 174Z M368 174 L332 114 Q324 118 330 130 Q332 140 340 142 Q340 156 350 160 Q354 172 368 174Z" fill="#fff"/>` : ""}
<rect x="34" y="172" width="322" height="164" fill="${d.gece ? "#d9c8b2" : "#f6e9d5"}"/>${["bebek", "yatak", "calisma", "mutfak", "salon", "spor"].map(oda).join("")}
<path d="M20 174H370" stroke="${kar ? "#fff" : "#7a4a2c"}" stroke-width="${kar > 1 ? 6 : 4}" stroke-linecap="round"/>
${d.sir || ""}${susler(d.hayat?.gun, d)}<g pointer-events="none">${havaKati(d.esya?.hava)}</g><g id="yuKediler">${d.kediler}</g>
${d.disari || ""}${d.parlak && ODA[d.parlak] ? `<g onclick="${ODA_IS[d.parlak]}" role="button"><rect class="yu-parlak" x="${px - 1.5}" y="${py - 1.5}" width="101" height="75" fill="none" stroke="#fde047" stroke-width="3"/><g transform="translate(${eX} ${py - 3})"><rect x="${-eW / 2}" y="-11" width="${eW}" height="21" rx="10.5" fill="#fde047"/><text y="4" text-anchor="middle" font-size="11.5" font-weight="800" fill="#1f2937" font-family="Inter,sans-serif">${escapeHtml(d.etiket)}</text></g></g>` : ""}
${d.sis ? `<g class="yu-sis" fill="#e5ebf3"><ellipse cx="90" cy="300" rx="190" ry="26" opacity=".35"/><ellipse cx="300" cy="190" rx="180" ry="20" opacity=".28"/><ellipse cx="140" cy="110" rx="170" ry="18" opacity=".28"/></g>` : ""}${d.simsek ? `<rect class="yu-simsek" width="390" height="352" fill="#fff"/>` : ""}</svg>`;
}
export const kisiYeri = { bebek: 14, calisma: 34, mutfak: 60, salon: 20, spor: 46 };
export const yatakta = (l) => l.map((k, i) => yatan(k, 27 - i * 2, 50 - i * 9)).reverse().join("");
export const disarida = (kim, sira) => kisi(kim, 372 - sira * 17, 345);

// ---- çizgi roman ----
export const yuz = (kim, x, y, k) => (kim === "zeynep"
  ? `<g transform="translate(${x} ${y}) scale(${k})" stroke="#111" stroke-width="2.2" stroke-linejoin="round"><path d="M-27 44 Q-36 -34 0 -36 Q36 -34 27 44Z" fill="#4a2a1a"/><path d="M-34 78 Q-30 32 0 32 Q30 32 34 78Z" fill="#f4a3c8"/><ellipse rx="22" ry="27" fill="#f1c4a0"/><path d="M-22 -4 Q-18 -30 4 -29 Q24 -27 22 -4 Q8 -18 -22 -4Z" fill="#4a2a1a"/><path d="M-20 -8H20V0Q14 7 4 0L0 -4L-4 0Q-14 7 -20 0Z" fill="#111"/><path d="M-8 15 Q0 23 8 15Z" fill="#fff"/></g>`
  : `<g transform="translate(${x} ${y}) scale(${k})" stroke="#111" stroke-width="2.2" stroke-linejoin="round"><path d="M-34 78 Q-30 32 0 32 Q30 32 34 78Z" fill="#8f1d2c"/><ellipse rx="22" ry="27" fill="#f1bd93"/><path d="M-23 -4 Q-28 -36 2 -36 Q28 -34 23 -4 Q18 -20 0 -19 Q-18 -20 -23 -4Z" fill="#2a1a14"/><path d="M-22 4 Q-20 32 0 32 Q20 32 22 4 Q12 12 0 10 Q-12 12 -22 4Z" fill="#2a1a14"/><path d="M-20 -8H20V0Q14 7 4 0L0 -4L-4 0Q-14 7 -20 0Z" fill="#111"/><path d="M-8 16 Q0 24 8 16Z" fill="#fff"/></g>`);
export function satirla(s, n) {
  const l = [""];
  String(s).split(/\s+/).forEach(k => { if ((l.at(-1) + " " + k).trim().length > n && l.at(-1)) l.push(k); else l[l.length - 1] = (l.at(-1) + " " + k).trim(); });
  return l;
}
export const ZEMIN = [["#fde047", "#fb923c"], ["#bae6fd", "#38bdf8"], ["#fbcfe8", "#f472b6"], ["#d9f99d", "#84cc16"], ["#ddd6fe", "#a78bfa"], ["#fed7aa", "#fb7185"]];
// Konuşma kutusu: kare içinde üstte ya da altta durur, yazı sığacak kadar satıra bölünür.
export function kutuYazi(soz, x, y, w, altta, uc) {
  const boy = 13.5, l = satirla(soz, Math.floor((w - 16) / 7)).slice(0, 4), h = l.length * 17 + 13, ty = altta ? y - h : y;
  return `${uc == null ? "" : `<path d="M${uc - 9} ${altta ? ty + 3 : ty + h - 3}L${uc} ${altta ? ty - 14 : ty + h + 14}L${uc + 9} ${altta ? ty + 3 : ty + h - 3}Z" fill="#fff" stroke="#111" stroke-width="2"/>`}<rect x="${x}" y="${ty}" width="${w}" height="${h}" rx="${uc == null ? 0 : 12}" fill="${uc == null ? "#fff7d6" : "#fff"}" stroke="#111" stroke-width="2.2"/>${uc == null ? "" : `<path d="M${uc - 7} ${altta ? ty + 2 : ty + h - 2}h14" stroke="#fff" stroke-width="4"/>`}${l.map((t, i) => `<text x="${x + w / 2}" y="${ty + 19 + i * 17}" text-anchor="middle" font-size="${boy}" font-weight="800" fill="#111">${escapeHtml(t)}</text>`).join("")}`;
}
export const PATLAMA = "M0-62l13 34 38-26-11 40 54-6-42 30 44 24-54 2 20 42-41-22-11 48-23-43-40 27 12-43-54 7 41-32-44-24 54-3-18-41 41 24Z";
// Kare: { kim, soz, ust (saat/anlatım), efekt, uyku }. Yerleşimler üç karelik sayfalardır.
const SAYFA = [
  [["M10 8H192L168 172H10Z", 10, 8, 160, 164], ["M204 8H380V172H180Z", 204, 8, 176, 164], ["M10 184H380V344H10Z", 10, 184, 370, 160]],
  [["M10 8H380V168H10Z", 10, 8, 370, 160], ["M10 180H176L200 344H10Z", 10, 180, 168, 164], ["M188 180H380V344H212Z", 212, 180, 168, 164]],
  [["M10 8H160L186 172H10Z", 10, 8, 152, 164], ["M172 8H380V172H198Z", 198, 8, 182, 164], ["M10 184H380V344H10Z", 10, 184, 370, 160]]
];
// on: aynı ekranda iki sayfa durursa kimlikler karışmasın diye önek.
export function romanCiz(kareler, tohum, on = "yu") {
  const s = SAYFA[tohum % SAYFA.length];
  return `<svg class="yu-svg" viewBox="0 0 390 352" role="group" aria-label="Günün çizgi romanı" font-family="Inter,sans-serif"><defs>${ZEMIN.map(([, b], i) => `<pattern id="${on}N${i}" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2" fill="${b}"/></pattern>`).join("")}${s.map(([p], i) => `<clipPath id="${on}K${i}"><path d="${p}"/></clipPath>`).join("")}</defs><rect width="390" height="352" fill="#fffaf0"/>
${s.map(([p, x, y, w, h], i) => {
    const k = kareler[i], z = (tohum + i * 2 + i) % ZEMIN.length, genis = w > 300, cx = genis ? x + w - 82 : x + w / 2, yx = genis ? x + 10 : x + 7, yw = genis ? w - 178 : w - 14, alt = y + h;
    // Dar karede alt yazı varsa kedi yazının üstünde oturur, yüzü kapanmaz.
    const kedim = !genis && k.ust && ["luna", "ra"].includes(k.kim) ? kedi(`${k.kim}-tostum`, cx, alt - 30, 82) : k.kim === "luna" ? (genis ? kedi("luna-tostum", cx - 2, alt + 4, 122, { uyku: k.uyku }) : kedi("luna-tostum", cx, alt + 26, 116, { uyku: k.uyku })) : k.kim === "ra" ? (genis ? kedi("ra-tostum", cx - 2, alt + 6, 118, { uyku: k.uyku }) : kedi("ra-otur", cx, alt + 88, 190)) : k.kim === "iki" ? `${kedi("ra-otur", cx + 34, alt + 30, 146)}${kedi("luna-tostum", cx - 34, alt + 6, 84)}` : k.kim === "cift" ? `${yuz("zeynep", cx + 34, alt - 52, 0.86)}${yuz("alperen", cx - 30, alt - 50, 0.9)}` : yuz(k.kim, cx, alt - (genis ? 58 : k.ust ? 70 : k.efekt ? 64 : 44), genis ? 1.15 : k.ust ? 0.88 : 0.98);
    return `<g clip-path="url(#${on}K${i})" class="yu-kare" style="animation-delay:${i * 0.18}s"><rect x="${x - 40}" y="${y}" width="${w + 80}" height="${h}" fill="${ZEMIN[z][0]}"/><rect x="${x - 40}" y="${y}" width="${w + 80}" height="${h}" fill="url(#${on}N${z})" opacity=".75"/>${k.efekt ? `<g transform="translate(${cx} ${y + h * 0.56}) scale(1.25)"><path d="${PATLAMA}" fill="#dc2626" stroke="#111" stroke-width="2.5"/></g>` : ""}${genis && k.anlatim ? kedi("luna-otur", x + 54, alt + 4, 82) + kedi("ra-otur", x + 128, alt + 4, 84) : ""}${kedim}${k.efekt && (genis || !k.ust) ? `<text transform="translate(${genis ? cx - 60 : cx} ${alt - 14}) rotate(-6)" text-anchor="middle" font-size="30" font-weight="900" fill="#fde047" stroke="#111" stroke-width="5" paint-order="stroke">${escapeHtml(k.efekt)}</text>` : ""}${kutuYazi(k.soz, yx, y + (genis ? (k.anlatim ? 12 : 40) : 7), yw, 0, k.anlatim ? null : genis ? yx + yw - 26 : cx)}${k.ust ? kutuYazi(k.ust, x + (genis ? 8 : 6), genis ? y + 6 : alt - 7, genis ? Math.min(yw, k.ust.length * 8.2 + 22) : w - 12, !genis, null) : ""}</g>`;
  }).join("")}<g fill="none" stroke="#111" stroke-width="4" stroke-linejoin="round">${s.map(([p]) => `<path d="${p}"/>`).join("")}</g></svg>`;
}
