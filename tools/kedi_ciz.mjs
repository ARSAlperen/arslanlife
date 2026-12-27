// Luna ve Ra'nın üç boyutlu oyuncak görünümlü pozlarını çizer: kedi/*.webp ve js/kedi-poz.js üretir.
// Yüz ölçüleri gerçek hâllerinden: göz aralığı, kulak yeri, alın şeridi, yanak ve göğüs lekeleri. Fotoğraf kullanılmaz.
// Çalıştır: NODE_PATH=$(npm root -g) node tools/kedi_ciz.mjs   (Playwright ister). Görseli değiştirmek için buradaki çizimi değiştir.
import { createRequire } from "module";
import { readdirSync, unlinkSync, writeFileSync } from "fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const KOK = new URL("..", import.meta.url).pathname;

const R = {
  luna: { ana: "#1d1e24", golge: "#121317", isik: "#33353f", beyaz: "#fbf7f0", beyazG: "#e2dacd", kulak: "#5a4043", goz: "#d9c94f", burun: "#ec9f9b", biyik: "#fff" },
  ra: { ana: "#352f2e", golge: "#171414", isik: "#6b615c", orta: "#4d4441", acik: "#5f5450", gumus: "#7c716c", kulak: "#5f5052", pati: "#1f1a1b", biyik: "#cfc8c2" }
};
const cift = (ic) => `${ic}<g transform="scale(-1 1)">${ic}</g>`;

// Luna'nın gözü: koyu çerçeve, iki tonlu iris, iri göz bebeği, iki parıltı.
function iriGoz() {
  const r = 11.5, [ust, alt] = ["#a8982f", "#e6d75c"];
  return [-21, 21].map(x => `<ellipse cx="${x}" cy="1" rx="${r + 2}" ry="${r + 1.5}" fill="#0a0a0c"/><circle cx="${x}" cy="1" r="${r}" fill="${ust}"/><circle cx="${x}" cy="3" r="${r * 0.86}" fill="${alt}"/><ellipse cx="${x}" cy="1" rx="${r * 0.62}" ry="${r * 0.76}" fill="#08080a"/><circle cx="${x - r * 0.32}" cy="${-r * 0.35}" r="${r * 0.3}" fill="#fff"/><circle cx="${x + r * 0.35}" cy="${r * 0.45}" r="${r * 0.14}" fill="#fff"/>`).join("");
}
// ---- baş: göz hizası y=0, yanaktan yanağa 100 birim ----
function lunaBas(uyku) {
  const c = R.luna;
  return `<g class="kd">${cift(`<path d="M24 -38 Q38 -58 59 -69 Q63 -43 47 -13Z" fill="${c.ana}"/>`)}<path d="M0 -45 C20 -46 35 -41 43 -27 C51 -13 53 2 49 13 L54 17 L46 21 C38 36 20 43 0 43 C-20 43 -38 36 -46 21 L-54 17 L-49 13 C-53 2 -51 -13 -43 -27 C-35 -41 -20 -46 0 -45Z" fill="${c.ana}"/></g>
${cift(`<path d="M32 -38 Q42 -52 55 -60 Q56 -42 45 -22Z" fill="${c.kulak}"/><path d="M34 -37 Q41 -40 47 -34 L45 -22Z" fill="${c.ana}" opacity=".55"/>`)}
<path d="M-38 -26 Q-28 -39 -13 -41 M38 -26 Q28 -39 14 -41" stroke="${c.isik}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
<path d="M0 -40 L3 -34 L7 -31 C11 -20 9 -8 11 2 C14 13 22 21 33 27 C27 37 14 43 0 43 C-20 43 -37 36 -45 22 L-54 17 L-48 13 C-37 9 -24 14 -15 5 C-13 -7 -13 -21 -7 -31 L-3 -33Z" fill="${c.beyaz}"/>
<path d="M-38 29 Q-20 42 0 41 Q14 41 25 34 Q14 43 0 43 Q-24 43 -38 29Z" fill="${c.beyazG}"/><path d="M-10 6 Q-13 14 -12 21 M10 6 Q13 14 12 21" stroke="${c.beyazG}" stroke-width="1.6" fill="none"/>
${uyku ? kapali(c, 21) : iriGoz()}
<path d="M-7 21 Q0 17 7 21 Q5 28 0 30 Q-5 28 -7 21Z" fill="${c.burun}"/><path d="M-4 21.5Q0 20 3 21.5" stroke="#fff" stroke-width="1.2" fill="none" opacity=".6"/>${agiz("#8b6f6c")}${biyik(c.biyik, 0.95)}`;
}
// Ra: ölçüler yüzünün gerçek hâlinden (göz hizası 0, yanaktan yanağa 100). Badem göz, alında mavimsi şerit, koyu yüz.
const yum = (s, ic) => `<g filter="url(#y${s})">${ic}</g>`; // hafif yumuşak kenar, yalnız yüzde
const RA_GOZ = "M-12.4 2.6 C-10.4 -4.4 -4 -9.2 3.5 -9.4 C10 -9.4 13.6 -6.4 12.8 -1.6 C11.4 5.2 5 9.6 -1.6 9.6 C-8.4 9.6 -13.4 7 -12.4 2.6Z";
const raGoz = (n) => `<g transform="translate(22.5 0)"><path d="${RA_GOZ}" fill="#0a0809" stroke="#0a0809" stroke-width="3.8" stroke-linejoin="round"/><path d="M-12.6 4 L-15.4 6.6" stroke="#0a0809" stroke-width="2.6" stroke-linecap="round"/><clipPath id="gk${n}"><path d="${RA_GOZ}"/></clipPath><g clip-path="url(#gk${n})"><rect x="-16" y="-14" width="32" height="28" fill="#6c9645"/>${yum(2, `<ellipse cx="0" cy="5" rx="11" ry="6" fill="#8fb65a"/><ellipse cx="-12" cy="6" rx="5" ry="4" fill="#b79a48"/><path d="M-16 -3 Q-2 -14 16 -11 V-16 H-16Z" fill="#33491f" opacity=".6"/>`)}<ellipse cx="0" cy="-.6" rx="3.4" ry="7.6" fill="#070607"/></g></g>`;
const raPirilti = (x) => `<ellipse cx="${x - 1.6}" cy="-4.6" rx="2.7" ry="2.3" fill="#fff"/><circle cx="${x + 4.4}" cy="4" r="1.2" fill="#fff" opacity=".85"/>`;
const raKapali = cift(`<path d="M11 3 Q22 10 34 -3" stroke="#070607" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M12 6.5 Q22 13 33 1.5" stroke="${R.ra.isik}" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".7"/>`);
const RA_KAFA = "M0 -37 C12 -38 22 -37 30 -31 C42 -24 50 -12 50.5 0 C53 8 53 16 50 22 L52 27 L45 30 C37 43 19 50.5 0 50.5 C-19 50.5 -37 43 -45 30 L-52 27 L-50 22 C-53 16 -53 8 -50.5 0 C-50 -12 -42 -24 -30 -31 C-22 -37 -12 -38 0 -37Z";
const RA_KULAK = "M17 -33 Q36 -54 60.5 -71 Q64 -38 49 -8Z";
function raBas(uyku) {
  const c = R.ra;
  return `<g class="kd">${cift(`<path d="${RA_KULAK}" fill="${c.golge}"/>`)}<path d="${RA_KAFA}" fill="${c.ana}"/></g><clipPath id="kf"><path d="${RA_KAFA}"/></clipPath>
${cift(`<path d="M25 -34 Q39 -50 56.5 -62 Q57 -36 47 -15 Q38 -27 25 -34Z" fill="${c.kulak}"/><path d="M27 -34 Q40 -38 50 -52 M31 -31 Q42 -34 53 -46 M36 -27 Q45 -29 53 -38 M41 -22 Q47 -24 51 -30" stroke="#857476" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".75"/><path d="M50 -54 Q57 -58 57 -62 Q58 -40 49 -18 Q54 -38 50 -54Z" fill="#3c3234" opacity=".8"/>`)}
<g clip-path="url(#kf)">
${yum(4, cift(`<path d="M54 16 Q40 18 33 28 Q30 40 20 52 L56 50Z" fill="#6a5d57"/><path d="M54 -10 Q42 -8 38 2 Q42 12 54 12Z" fill="#4c4340"/><path d="M16 -30 Q28 -26 36 -14 Q26 -14 15 -12Z" fill="#4a413e"/>`))}
${yum(2, `<path d="M-14 -40 C-15 -24 -12 -10 -12 2 C-14 10 -26 14 -28 26 C-27 40 -14 46 0 46 C14 46 27 40 28 26 C26 14 14 10 12 2 C12 -10 15 -24 14 -40Z" fill="#151212"/>`)}
${yum(1, `<path d="M-5.5 -38 Q-6 -20 -3.4 -7 Q0 -3 3.4 -7 Q6 -20 5.5 -38Z" fill="#33353c"/><path d="M-5 0 Q0 -3 5 0 L7.5 18 H-7.5Z" fill="#262120"/>`)}
${yum(1, cift(`<path d="M20 -36 Q18 -27 22 -17 M28 -32 Q27 -25 31 -17" stroke="${c.golge}" stroke-width="3.6" fill="none" stroke-linecap="round"/><path d="M36 -3 Q43 -4 52 2 M33 9 Q42 9 53 17 M31 18 Q39 21 46 32 M25 32 Q31 36 33 44" stroke="${c.golge}" stroke-width="4.2" fill="none" stroke-linecap="round"/><path d="M13 -13 Q16 -17 21 -16" stroke="#7d706a" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".7"/>`))}
</g>
${uyku ? raKapali : raGoz(1) + `<g transform="scale(-1 1)">${raGoz(2)}</g>` + raPirilti(-22.5) + raPirilti(22.5)}
<path d="M-9.4 23.5 Q-8 19.6 0 19.6 Q8 19.6 9.4 23.5 Q8 27 4.6 28 Q3 32 0 33 Q-3 32 -4.6 28 Q-8 27 -9.4 23.5Z" fill="#0f0d0e"/><path d="M-6 22.4 Q0 20.6 6 22.4" stroke="#6e6868" stroke-width="1.7" fill="none" stroke-linecap="round"/><path d="M-8 25.6 Q-6 24.4 -4.2 26 M8 25.6 Q6 24.4 4.2 26" stroke="#000" stroke-width="1.3" fill="none" stroke-linecap="round"/>
<path d="M0 33V36.5 M0 36.5 Q-5 41 -10.5 38 M0 36.5 Q5 41 10.5 38" stroke="#5f5551" stroke-width="1.6" fill="none" stroke-linecap="round"/>
<g opacity=".6">${cift(`<path d="M19 27 Q42 20 67 24 M19 30 Q42 28 66 35 M18 33 Q37 36 56 47" stroke="${c.biyik}" stroke-width=".95" fill="none" stroke-linecap="round"/>`)}</g>`;
}
const kapali = (c, x) => cift(`<path d="M${x - 9} 0 Q${x} 8 ${x + 9} -1" stroke="#050505" stroke-width="2.8" fill="none" stroke-linecap="round"/><path d="M${x - 8} 3.5 Q${x} 11 ${x + 8} 2.5" stroke="${c.isik}" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".8"/>`);
const agiz = (r) => `<path d="M0 30V33 M0 33 Q-6 38 -12 35 M0 33 Q6 38 12 35" stroke="${r}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`;
const biyik = (r, o) => `<g opacity="${o}">${cift(`<path d="M17 25 Q42 19 66 25 M17 28 Q42 27 64 36 M16 31 Q36 34 54 46" stroke="${r}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`)}</g>`;
const kediBas = (kim, uyku = 0) => (kim === "ra" ? raBas(uyku) : lunaBas(uyku));

// ---- gövdeler: taban y=0. Her poz { h: toplam boy, ciz(kim, uyku) } ----
// Ra'nın çenesi göz hizasından daha aşağıda: başı biraz yukarı oturur
const bas = (kim, x, y, k, uyku, aci = 0) => `<g transform="translate(${x} ${kim === "ra" ? y - 8 * k : y}) rotate(${aci}) scale(${k})">${kediBas(kim, uyku)}</g>`;
const kuyruk = (kim, d, w = 15) => {
  const c = R[kim];
  return `<g class="kd-k"><path d="${d}" fill="none" stroke="${kim === "ra" ? "#1d1919" : c.ana}" stroke-width="${w}" stroke-linecap="round"/></g><path d="${d}" fill="none" stroke="${kim === "ra" ? "#3a3231" : c.isik}" stroke-width="3" stroke-linecap="round" opacity="${kim === "ra" ? 0.9 : 0.45}"/>`;
};
const pati = (kim, x, y, w = 22) => `<g class="kd"><path d="M${x - w / 2} ${y} Q${x - w / 2} ${y - 13} ${x} ${y - 13} Q${x + w / 2} ${y - 13} ${x + w / 2} ${y}Z" fill="${kim === "ra" ? R.ra.pati : R.luna.beyaz}"/></g><path d="M${x - 4} ${y - 1}v-6M${x + 4} ${y - 1}v-6" stroke="${kim === "ra" ? "#6b605c" : "#c5bbab"}" stroke-width="1.6" stroke-linecap="round"/>`;
const serit = (d, w = 5) => `<path d="${d}" stroke="${R.ra.golge}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
// Göğüs: Luna'da sivri inen beyaz önlük, Ra'da dumanlı kahve tüy ve dağınık koyu çizgiler
const gogus = (kim, y, boy = 1) => `<g transform="translate(0 ${y * (1 - boy)}) scale(1 ${boy})">${onluk(kim, y)}</g>`;
const onluk = (kim, y) => (kim === "ra"
  ? `<path d="M-32 ${y} Q-27 ${y + 32} 0 ${y + 46} Q27 ${y + 32} 32 ${y}Z" fill="${R.ra.acik}"/>${serit(`M-31 ${y + 11} Q-16 ${y + 25} -4 ${y + 24}`)}${serit(`M6 ${y + 21} Q18 ${y + 23} 31 ${y + 9}`, 4)}${serit(`M-20 ${y + 32} Q-11 ${y + 38} -3 ${y + 36}`, 3.4)}${serit(`M4 ${y + 34} Q13 ${y + 35} 23 ${y + 26}`)}`
  : `<path d="M-37 ${y} C-33 ${y + 24} -15 ${y + 36} -4 ${y + 58} L0 ${y + 66} L5 ${y + 56} C15 ${y + 34} 31 ${y + 22} 36 ${y}Z" fill="${R.luna.beyaz}"/><path d="M-20 ${y + 28} l5 -3 1 7 5 -3 1 8 M20 ${y + 26} l-5 -2 -2 7 -4 -3 -2 8" stroke="${R.luna.beyazG}" stroke-width="1.8" fill="none" stroke-linejoin="round"/>`);
const POZ = {
  otur: { h: 206, ciz: (k, u) => `<g class="yu-kuyruk">${kuyruk(k, "M38 -10 C78 -2 84 -38 68 -58 C62 -66 66 -76 74 -76")}</g><g class="kd"><path d="M-33 -112 C-48 -90 -60 -40 -52 -8 Q-50 0 -40 0 H40 Q50 0 52 -8 C60 -40 48 -90 33 -112Z" fill="${R[k].ana}"/></g><path d="M-50 -34 Q-52 -12 -42 -3 M50 -34 Q52 -12 42 -3" stroke="${R[k].isik}" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>
    <path d="M-25 -70 C-29 -40 -27 -18 -26 -4 H-3 L-2 -62Z M25 -70 C29 -40 27 -18 26 -4 H3 L2 -62Z" fill="${R.luna.ana}"/>${gogus(k, -112)}<path d="M0 -54V-6" stroke="${R[k].golge}" stroke-width="3.5"/>${pati(k, -15, 0)}${pati(k, 15, 0)}${bas(k, 0, -140, 1, u)}` },
  tostum: { h: 136, ciz: (k, u) => `<g class="kd"><path d="M-66 0 C-90 -8 -84 -52 -46 -66 H46 C84 -52 90 -8 66 0Z" fill="${R[k].ana}"/></g><path d="M-72 -14 Q-76 -42 -50 -56 M72 -14 Q76 -42 50 -56" stroke="${R[k].isik}" stroke-width="3.5" fill="none" opacity=".5" stroke-linecap="round"/>${k === "ra" ? serit("M-69 -42Q-62 -42 -55 -50M72 -34Q64 -34 55 -42") + serit("M-73 -22Q-66 -22 -58 -29M73 -17Q66 -16 57 -23", 4) : ""}${gogus(k, -52, 0.74)}<path d="M-44 0 Q-46 -20 -24 -20 Q-5 -20 -4 0Z M44 0 Q46 -20 24 -20 Q5 -20 4 0Z" fill="${k === "ra" ? R.ra.orta : R.luna.ana}"/><path d="M-42 -8Q-36 -20 -22 -19M42 -8Q36 -20 22 -19" stroke="${R[k].isik}" stroke-width="2.5" fill="none" opacity=".6"/>${k === "luna" ? `<path d="M-4 0 Q-6 -12 0 -14 Q6 -12 4 0Z" fill="${R.luna.beyaz}"/>` : ""}${bas(k, 0, -70, 1, u)}` },
  kivrik: { h: 92, ciz: (k, u) => `<g class="kd"><path d="M-78 -4 C-92 -40 -52 -80 6 -80 C62 -80 90 -48 82 -18 Q78 0 58 0 H-60 Q-74 0 -78 -4Z" fill="${R[k].ana}"/></g><path d="M-30 -64 Q20 -84 62 -52" stroke="${R[k].isik}" stroke-width="5" fill="none" opacity=".45" stroke-linecap="round"/>${k === "ra" ? `<path d="M-6 -22 Q26 -46 62 -26 Q50 -8 14 -8Z" fill="${R.ra.acik}"/>` + serit("M6 -77Q15 -64 10 -52M34 -73Q41 -60 35 -46") + serit("M21 -70Q26 -62 23 -56M55 -62Q61 -50 55 -40M68 -48Q71 -40 67 -32M22 -38Q28 -30 25 -20M42 -36Q46 -28 42 -18", 3.8) : ""}<g>${kuyruk(k, "M74 -18 C62 6 10 0 -18 -6", 16)}</g>${bas(k, -34, -36, 0.82, 1, -10)}` },
  kos: { h: 128, ciz: (k, u) => `<g class="yu-kuyruk arka">${kuyruk(k, "M-74 -66 C-104 -74 -108 -104 -128 -104", 13)}</g><g class="yu-bacak iki" fill="${R[k].golge}"><path d="M-62 -44 L-88 -8 L-74 -2 L-42 -36Z"/><path d="M34 -42 L62 -10 L74 -18 L52 -50Z"/></g><g class="kd"><path d="M-80 -56 C-78 -82 -44 -84 0 -80 C36 -84 64 -84 68 -62 C70 -40 44 -32 8 -34 C-30 -30 -78 -28 -80 -56Z" fill="${R[k].ana}"/></g><path d="M-62 -74 Q0 -82 44 -76" stroke="${R[k].isik}" stroke-width="4" fill="none" opacity=".5" stroke-linecap="round"/>${k === "ra" ? `<path d="M-60 -36 Q-20 -46 34 -38 Q10 -30 -20 -31 Q-50 -30 -60 -36Z" fill="${R.ra.acik}"/>` + serit("M-54 -78Q-48 -66 -53 -52M-24 -79Q-18 -64 -24 -48") + serit("M-39 -78Q-35 -70 -38 -62M-9 -79Q-5 -70 -9 -60M8 -79Q14 -66 9 -52", 3.8) : `<path d="M8 -36 Q38 -30 60 -46 Q64 -60 54 -66 Q30 -46 8 -36Z" fill="${R.luna.beyaz}"/>`}<g class="yu-bacak"><path d="M-70 -48 L-66 -6 L-50 -6 L-46 -40Z M36 -46 L44 -6 L60 -6 L58 -50Z" fill="${k === "ra" ? R.ra.orta : R.luna.ana}"/>${pati(k, -57, 0, 20)}${pati(k, 53, 0, 20)}</g>${bas(k, 64, -78, 0.78, u)}` },
  pati: { h: 206, ciz: (k, u) => `<g class="yu-kuyruk">${kuyruk(k, "M38 -10 C78 -2 84 -38 68 -58 C62 -66 66 -76 74 -76")}</g><g class="kd"><path d="M-33 -112 C-46 -90 -58 -40 -50 -8 Q-48 0 -38 0 H40 Q50 0 52 -8 C60 -40 48 -90 33 -112Z" fill="${R[k].ana}"/></g><path d="M25 -70 C29 -40 27 -18 26 -4 H3 L2 -62Z" fill="${R.luna.ana}"/>${gogus(k, -112)}${pati(k, 15, 0)}<path d="M-30 0 Q-44 -14 -30 -28 Q-14 -24 -10 0Z" fill="${R[k].ana}"/>
    <g class="yu-pati"><g class="kd-k"><path d="M-22 -88 Q-48 -84 -74 -98" stroke="${R.luna.ana}" stroke-width="20" stroke-linecap="round" fill="none"/></g><circle cx="-78" cy="-100" r="11" fill="${R.luna.beyaz}"/></g>${bas(k, 0, -140, 1, u, -7)}` },
  // Sırtını dönmüş (küs): yüz yok, kulakların arkası ve sırt görünür
  arka: { h: 206, ciz: (k) => `<g class="kd"><path d="M-33 -112 C-48 -90 -64 -40 -56 -8 Q-54 0 -44 0 H44 Q54 0 56 -8 C64 -40 48 -90 33 -112Z" fill="${R[k].ana}"/></g><path d="M-52 -34 Q-54 -12 -44 -3 M52 -34 Q54 -12 44 -3" stroke="${R[k].isik}" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/><path d="M0 -96V-20" stroke="${R.luna.isik}" stroke-width="4" opacity=".4" stroke-linecap="round"/><g transform="translate(0 -140)">${cift(`<path d="M24 -38 Q38 -58 59 -69 Q63 -43 47 -13Z" fill="${R.luna.ana}"/>`)}<path d="M0 -50 C20 -51 35 -45 43 -29 C52 -12 53 6 46 20 C37 36 20 42 0 42 C-20 42 -37 36 -46 20 C-53 6 -52 -12 -43 -29 C-35 -45 -20 -51 0 -50Z" fill="${R[k].ana}"/><path d="M-34 -24 Q-24 -38 -8 -41" stroke="${R.luna.isik}" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".7"/></g><g class="yu-kuyruk">${kuyruk(k, "M30 -8 C76 6 92 -26 74 -46")}</g>` },
  // Bir kenarın üstünden bakan: baş ve iki pati, taban o kenardır
  bakan: { h: 110, ciz: (k, u) => `<g class="kd"><path d="M-44 3 Q-46 -20 0 -20 Q46 -20 44 3Z" fill="${R[k].ana}"/></g>${bas(k, 0, -44, 1, u)}${pati(k, -36, 8, 26)}${pati(k, 36, 8, 26)}` },
  // Yüksekte yayılan: bir pati ve kuyruk aşağı sarkar
  sarkan: { h: 128, ciz: (k, u) => `<g class="yu-kuyruk asagi">${kuyruk(k, "M66 -14 C92 -4 84 34 74 52 C70 62 78 70 86 66", 14)}</g><g class="kd"><path d="M-52 0 C-70 -14 -58 -54 -30 -60 H26 C66 -60 90 -30 80 0Z" fill="${R[k].ana}"/></g><path d="M20 -54 Q62 -50 74 -20" stroke="${R[k].isik}" stroke-width="3.5" fill="none" opacity=".5" stroke-linecap="round"/>${k === "ra" ? serit("M30 -58Q37 -46 32 -32M60 -45Q65 -34 60 -20") + serit("M46 -53Q50 -44 47 -36M46 -22Q50 -14 46 -6", 3.8) : ""}<g transform="translate(-14 0)">${gogus(k, -48, 0.7)}</g><path d="M-46 -14 L-44 22 H-26 L-24 -14Z" fill="${k === "ra" ? R.ra.orta : R.luna.ana}"/>${pati(k, -35, 30, 20)}${pati(k, 0, 1, 24)}${bas(k, -14, -62, 1, u)}` }
};

// Ra'nın dik pozları: gövdesi Luna'dan uzun ve ince, çizgileri dağınık, ön kolları açık, patileri siyah, kenarlar net
const RA_GOVDE = "M-31 -130 C-46 -104 -58 -44 -52 -8 Q-50 0 -40 0 H40 Q50 0 52 -8 C58 -44 46 -104 31 -130Z", RA_BAS = -156;
const RA_KUYRUK = "M38 -10 C80 -2 88 -42 70 -66 C64 -75 68 -86 77 -86";
const raGovde = (ic) => `<g class="kd"><path d="${RA_GOVDE}" fill="${R.ra.ana}"/><clipPath id="rg"><path d="${RA_GOVDE}"/></clipPath><g clip-path="url(#rg)">${ic}</g></g>`;
const raYan = (y) => `<g transform="scale(${y} 1)"><path d="M58 -56 Q42 -60 34 -38 Q31 -16 38 0 H60Z" fill="${R.ra.orta}"/>${serit("M57 -84Q47 -84 41 -72M58 -30Q48 -33 40 -21")}${serit("M58 -60Q48 -62 40 -50M57 -13Q49 -16 43 -9", 4)}</g>`;
const raOnluk = `<path d="M-30 -122 Q-26 -84 0 -68 Q26 -84 30 -122Z" fill="${R.ra.acik}"/>${serit("M-34 -101Q-18 -86 -5 -88M36 -86Q22 -73 5 -75")}${serit("M6 -92Q20 -92 33 -106M-37 -84Q-24 -73 -8 -73", 4)}`;
// Ön kol: koyu omuzdan açık renge, siyah çoraba iner
const raKol = `<path d="M26 -80 C30 -46 28 -20 27 0 H3 L2 -66Z" fill="${R.ra.orta}"/><path d="M27 -56 Q15 -63 4 -54 L3.5 -21 Q15 -16 27.5 -21Z" fill="${R.ra.gumus}"/>${serit("M28 -50Q20 -44 11 -46")}${serit("M4 -37Q11 -33 18 -35M28 -29Q22 -25 14 -27", 3.6)}<path d="M28 -22 Q15 -15 2 -22 V0 H28Z" fill="${R.ra.pati}"/>`;
const raAralik = `<path d="M0 -62V-6" stroke="#0f0c0c" stroke-width="3.5" stroke-linecap="round"/>`;
const RA_POZ = {
  otur: { h: 206, ciz: (k, u) => `<g class="yu-kuyruk">${kuyruk(k, RA_KUYRUK)}</g>${raGovde(raYan(1) + raYan(-1) + raOnluk + raKol + `<g transform="scale(-1 1)">${raKol}</g>`)}${raAralik}${pati(k, -15, 0)}${pati(k, 15, 0)}${bas(k, 0, RA_BAS, 1, u)}` },
  pati: { h: 206, ciz: (k, u) => `<g class="yu-kuyruk">${kuyruk(k, RA_KUYRUK)}</g>${raGovde(raYan(1) + raOnluk + raKol + `<path d="M-60 -52 Q-34 -62 -12 -30 Q-6 -10 -8 0 H-60Z" fill="${R.ra.orta}"/>${serit("M-55 -34Q-42 -36 -32 -24M-53 -14Q-42 -17 -32 -8")}`)}${pati(k, 15, 0)}${pati(k, -20, 0)}
    <g class="yu-pati"><g class="kd-k"><path d="M-22 -100 Q-48 -96 -74 -110" stroke="${R.ra.orta}" stroke-width="20" stroke-linecap="round" fill="none"/><path d="M-38 -99 Q-52 -100 -66 -106" stroke="${R.ra.gumus}" stroke-width="18" fill="none"/></g>${serit("M-42 -107L-43 -91M-56 -110L-59 -95", 4)}<circle cx="-78" cy="-112" r="11" fill="${R.ra.pati}"/></g>${bas(k, 0, RA_BAS, 1, u, -7)}` },
  // Sırtını dönmüş (küs)
  arka: { h: 206, ciz: (k) => `${raGovde(`<path d="M-60 -60 Q-34 -66 -30 -30 Q-32 -8 -40 0 H-60Z M60 -60 Q34 -66 30 -30 Q32 -8 40 0 H60Z" fill="${R.ra.orta}"/><path d="M-9 -124 Q-12 -60 -7 0 H7 Q12 -60 9 -124Z" fill="${R.ra.golge}"/>${serit("M-37 -98Q-24 -88 -13 -91M39 -86Q26 -75 13 -78M-50 -58Q-34 -50 -20 -54M53 -42Q38 -34 24 -39")}${serit("M36 -104Q26 -97 16 -99M-43 -78Q-30 -69 -18 -73M49 -64Q36 -57 22 -60M-54 -36Q-40 -28 -26 -33M-52 -17Q-42 -12 -32 -15M52 -21Q42 -15 32 -19", 4)}`)}<g transform="translate(0 ${RA_BAS - 8})">${cift(`<path d="${RA_KULAK}" fill="${R.ra.golge}"/>`)}<path d="${RA_KAFA}" fill="${R.ra.ana}"/><clipPath id="ra"><path d="${RA_KAFA}"/></clipPath><g clip-path="url(#ra)"><path d="M-7 -40 Q-10 0 -8 52 H8 Q10 0 7 -40Z" fill="${R.ra.golge}"/>${serit("M-19 -38Q-23 -18 -20 4M20 -38Q24 -20 21 0")}${serit("M-33 -30Q-37 -14 -34 0M34 -30Q38 -16 35 -4M-52 14Q-40 16 -30 26M52 12Q42 16 32 27M-44 34Q-32 34 -22 41M44 34Q33 35 24 42", 4)}</g></g><g class="yu-kuyruk">${kuyruk(k, "M30 -8 C76 6 92 -26 74 -46")}</g>` }
};

// ---- üretim ----
const K = 2.4, YARI = 420, TABAN = 590; // K: poz birimi başına piksel; tuval 840 x 780, taban çizgisi y=590
const SUZGEC = `<filter id="kil" x="0" y="0" width="840" height="780" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="14" result="b"/><feDiffuseLighting in="b" surfaceScale="19" diffuseConstant="1.25" lighting-color="#fff" result="d"><feDistantLight azimuth="235" elevation="50"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.15" k2=".05" result="m"/><feSpecularLighting in="b" surfaceScale="12" specularConstant=".5" specularExponent="26" lighting-color="#fff" result="s"><feDistantLight azimuth="235" elevation="30"/></feSpecularLighting><feComposite in="m" in2="s" operator="arithmetic" k2="1" k3=".55" result="t"/><feComposite in="t" in2="SourceAlpha" operator="in"/></filter>`;
// Ra'nın yüzündeki yumuşak kenarlar
const YUMUSAK = [[1, 0.5], [2, 1.2], [4, 3]].map(([ad, s]) => `<filter id="y${ad}" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="${s}"/></filter>`).join("");
const tarayici = await chromium.launch(), sayfa = await tarayici.newPage();
const POZLAR = Object.fromEntries(["luna", "ra"].flatMap(kim => Object.entries(kim === "ra" ? { ...POZ, ...RA_POZ } : POZ).map(([ad, p]) => [`${kim}-${ad}`, { h: p.h, acik: p.ciz(kim, 0), kapali: p.ciz(kim, 1), kirp: !["kivrik", "kos", "arka"].includes(ad) }])));
const sonuc = await sayfa.evaluate(async ({ POZLAR, K, YARI, TABAN, SUZGEC }) => {
  const boya = async (ic) => {
    const im = new Image();
    im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="840" height="780"><defs>${SUZGEC}</defs><g filter="url(#kil)"><g transform="translate(${YARI} ${TABAN}) scale(${K})">${ic}</g></g></svg>`);
    await im.decode();
    const t = Object.assign(document.createElement("canvas"), { width: 840, height: 780 }), c = t.getContext("2d", { willReadFrequently: true });
    c.drawImage(im, 0, 0);
    return c;
  };
  const kes = (c) => {
    const d = c.getImageData(0, 0, 840, 780).data;
    let a = 840, b = 780, e = 0, f = 0;
    for (let y = 0; y < 780; y++) for (let x = 0; x < 840; x++) if (d[(y * 840 + x) * 4 + 3] > 6) { a = Math.min(a, x); e = Math.max(e, x + 1); b = Math.min(b, y); f = Math.max(f, y + 1); }
    const t = Object.assign(document.createElement("canvas"), { width: e - a, height: f - b });
    t.getContext("2d").drawImage(c.canvas, -a, -b);
    return { veri: t.toDataURL("image/webp", 0.86).split(",")[1], yer: [(a - YARI) / K, (b - TABAN) / K, (e - a) / K, (f - b) / K].map(v => +v.toFixed(2)) };
  };
  // Hareketli grup (kuyruk, bacak, pati) kendi katmanı olur; aradaki her şey "govde" katmanında birleşir.
  const katmanlar = (ic) => {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g"), l = [];
    g.innerHTML = ic;
    for (const n of g.children) {
      const ad = (n.getAttribute("class") || "").startsWith("yu-") ? n.getAttribute("class") : "";
      if (ad || !l.length || l.at(-1)[0]) l.push([ad, ""]);
      l.at(-1)[1] += new XMLSerializer().serializeToString(n);
    }
    return l;
  };
  const cikti = {};
  for (const [ad, p] of Object.entries(POZLAR)) {
    const l = [];
    let bas;
    for (const [sinif, ic] of katmanlar(p.acik)) { const c = await boya(ic); l.push({ sinif, ...kes(c) }); bas = c; }
    if (p.kirp) { // kapalı göz: uyuyan çizimin göz çevresi
      const k = await boya(katmanlar(p.kapali).at(-1)[1]), x = bas.getImageData(0, 0, 840, 780).data, r = k.getImageData(0, 0, 840, 780), y = r.data;
      let a = 840, b = 780, e = 0, f = 0;
      for (let i = 0; i < y.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 24) { const u = i / 4 % 840, v = i / 4 / 840 | 0; a = Math.min(a, u); e = Math.max(e, u); b = Math.min(b, v); f = Math.max(f, v); }
      for (let i = 0; i < y.length; i += 4) { const u = i / 4 % 840, v = i / 4 / 840 | 0; if (u < a - 2 || u > e + 2 || v < b - 2 || v > f + 2) y[i + 3] = 0; }
      k.putImageData(r, 0, 0);
      l.push({ sinif: "yu-kirp", ...kes(k) });
    }
    cikti[ad] = { h: p.h, l };
  }
  return cikti;
}, { POZLAR, K, YARI, TABAN, SUZGEC: SUZGEC + YUMUSAK });
await tarayici.close();
readdirSync(`${KOK}kedi`).filter(d => d.endsWith(".webp")).forEach(d => unlinkSync(`${KOK}kedi/${d}`));
const tablo = Object.entries(sonuc).map(([ad, { h, l }]) => {
  l.forEach((k, i) => writeFileSync(`${KOK}kedi/${ad}-${i}.webp`, Buffer.from(k.veri, "base64")));
  return `  "${ad}": { h: ${h}, l: [${l.map(k => JSON.stringify([k.sinif, ...k.yer])).join(", ")}] }`;
});
writeFileSync(`${KOK}js/kedi-poz.js`, `// tools/kedi_ciz.mjs üretir, elle değiştirme. h: pozun boyu; l: katmanlar [hareket sınıfı, x, y, en, boy], i. katmanın dosyası kedi/<poz>-<i>.webp.\nexport const KEDI_POZ = {\n${tablo.join(",\n")}\n};\n`);
console.log(`${tablo.length} poz, ${readdirSync(`${KOK}kedi`).length} dosya`);
