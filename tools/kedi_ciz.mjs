// Luna ve Ra'nın üç boyutlu oyuncak görünümlü pozlarını çizer: kedi/*.webp ve js/kedi-poz.js üretir.
// Yüz ölçüleri gerçek hâllerinden: göz aralığı, kulak yeri, alın şeridi, yanak ve göğüs lekeleri. Fotoğraf kullanılmaz.
// Çalıştır: NODE_PATH=$(npm root -g) node tools/kedi_ciz.mjs   (Playwright ister). Görseli değiştirmek için buradaki çizimi değiştir.
import { createRequire } from "module";
import { readdirSync, unlinkSync, writeFileSync } from "fs";
const { chromium } = createRequire(import.meta.url)("playwright");
const KOK = new URL("..", import.meta.url).pathname;

const R = {
  luna: { ana: "#1d1e24", golge: "#121317", isik: "#33353f", beyaz: "#fbf7f0", beyazG: "#e2dacd", kulak: "#5a4043", goz: "#d9c94f", burun: "#ec9f9b", biyik: "#fff" },
  ra: { ana: "#57524f", golge: "#2b2827", isik: "#8b847e", beyaz: "#a29a92", beyazG: "#7d766f", kulak: "#94766a", goz: "#a5c983", burun: "#0d0c0c", biyik: "#d9d2c9" }
};
const cift = (ic) => `${ic}<g transform="scale(-1 1)">${ic}</g>`;

// Göz: koyu çerçeve, iki tonlu iris, iri göz bebeği, iki parıltı. Ra'da üst kapak bakışı kısar.
function iriGoz(kim) {
  const r = 11.5, [ust, alt] = kim === "luna" ? ["#a8982f", "#e6d75c"] : ["#6f9a57", "#b4d992"];
  return [-21, 21].map(x => `<ellipse cx="${x}" cy="1" rx="${r + 2}" ry="${r + 1.5}" fill="#0a0a0c"/><circle cx="${x}" cy="1" r="${r}" fill="${ust}"/><circle cx="${x}" cy="3" r="${r * 0.86}" fill="${alt}"/><ellipse cx="${x}" cy="1" rx="${r * 0.62}" ry="${r * 0.76}" fill="#08080a"/><circle cx="${x - r * 0.32}" cy="${-r * 0.35}" r="${r * 0.3}" fill="#fff"/><circle cx="${x + r * 0.35}" cy="${r * 0.45}" r="${r * 0.14}" fill="#fff"/>${kim === "ra" ? `<path d="M${x - 14.5} -4Q${x} -14.4 ${x + 14.5} -4Q${x + 12} -14 ${x} -14.5Q${x - 12} -14 ${x - 14.5} -4Z" fill="#4a4542"/><path d="M${x - 13.5} -3.5Q${x} -12 ${x + 13.5} -3.5" stroke="#0c0b0b" stroke-width="2.6" fill="none"/>` : ""}`).join("");
}
// ---- baş: göz hizası y=0, yanaktan yanağa 100 birim ----
function lunaBas(uyku) {
  const c = R.luna;
  return `<g class="kd">${cift(`<path d="M24 -38 Q38 -58 59 -69 Q63 -43 47 -13Z" fill="${c.ana}"/>`)}<path d="M0 -45 C20 -46 35 -41 43 -27 C51 -13 53 2 49 13 L54 17 L46 21 C38 36 20 43 0 43 C-20 43 -38 36 -46 21 L-54 17 L-49 13 C-53 2 -51 -13 -43 -27 C-35 -41 -20 -46 0 -45Z" fill="${c.ana}"/></g>
${cift(`<path d="M32 -38 Q42 -52 55 -60 Q56 -42 45 -22Z" fill="${c.kulak}"/><path d="M34 -37 Q41 -40 47 -34 L45 -22Z" fill="${c.ana}" opacity=".55"/>`)}
<path d="M-38 -26 Q-28 -39 -13 -41 M38 -26 Q28 -39 14 -41" stroke="${c.isik}" stroke-width="3" fill="none" stroke-linecap="round" opacity=".7"/>
<path d="M0 -40 L3 -34 L7 -31 C11 -20 9 -8 11 2 C14 13 22 21 33 27 C27 37 14 43 0 43 C-20 43 -37 36 -45 22 L-54 17 L-48 13 C-37 9 -24 14 -15 5 C-13 -7 -13 -21 -7 -31 L-3 -33Z" fill="${c.beyaz}"/>
<path d="M-38 29 Q-20 42 0 41 Q14 41 25 34 Q14 43 0 43 Q-24 43 -38 29Z" fill="${c.beyazG}"/><path d="M-10 6 Q-13 14 -12 21 M10 6 Q13 14 12 21" stroke="${c.beyazG}" stroke-width="1.6" fill="none"/>
${uyku ? kapali(c, 21) : iriGoz("luna")}
<path d="M-7 21 Q0 17 7 21 Q5 28 0 30 Q-5 28 -7 21Z" fill="${c.burun}"/><path d="M-4 21.5Q0 20 3 21.5" stroke="#fff" stroke-width="1.2" fill="none" opacity=".6"/>${agiz("#8b6f6c")}${biyik(c.biyik, 0.95)}`;
}
function raBas(uyku) {
  const c = R.ra;
  return `<g class="kd">${cift(`<path d="M17 -50 Q33 -72 57 -84 Q61 -52 45 -20Z" fill="${c.golge}"/>`)}<path d="M0 -56 C19 -57 33 -50 41 -34 C48 -18 50 -2 47 9 L52 14 L44 18 C36 32 18 42 0 42 C-18 42 -36 32 -44 18 L-52 14 L-47 9 C-50 -2 -48 -18 -41 -34 C-33 -50 -19 -57 0 -56Z" fill="${c.ana}"/></g>
${cift(`<path d="M28 -49 Q39 -64 52 -72 Q54 -49 43 -27Z" fill="${c.kulak}"/><path d="M29 -48 Q40 -48 48 -60 M33 -43 Q41 -42 49 -49 M37 -37 Q42 -36 47 -40" stroke="#cdbcae" stroke-width="1.5" fill="none" opacity=".8" stroke-linecap="round"/>`)}
${cift(`<path d="M14 -40 Q33 -42 39 -24 Q41 -14 36 -9 Q26 -17 13 -13Z" fill="${c.isik}" opacity=".75"/><path d="M46 -2 Q47 14 38 21 Q26 31 17 29 Q15 14 24 9 Q37 8 46 -2Z" fill="${c.isik}" opacity=".7"/>`)}
<path d="M-15 -55 Q-17 -36 -10 -20 Q-13 -4 -11 8 Q-22 14 -23 24 Q-14 39 0 40 Q14 39 23 24 Q22 14 11 8 Q13 -4 10 -20 Q17 -36 15 -55 Q0 -58 -15 -55Z" fill="#1e1b1a"/>
${cift(`<path d="M21 -51 Q19 -40 23 -31 M30 -46 Q28 -38 31 -30 M48 4 Q38 6 29 14 M47 12 Q37 16 29 24 M39 -24 Q45 -18 47 -10" stroke="${c.golge}" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M12 -16 Q16 -22 23 -22" stroke="#c3bbb2" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".85"/>`)}
<path d="M-6 -8 Q0 -11 6 -8 L7 17 H-7Z" fill="#3a3634"/><path d="M-3 -52 Q-4 -40 -2 -30 M4 -52 Q5 -40 3 -30" stroke="#47423f" stroke-width="2" fill="none" stroke-linecap="round"/>
${uyku ? kapali(c, 21) : iriGoz("ra")}
<path d="M-7.5 20 Q0 16 7.5 20 Q5 28 0 30 Q-5 28 -7.5 20Z" fill="${c.burun}"/><path d="M-4 20Q0 18.5 4 20" stroke="#6d6763" stroke-width="1.3" fill="none"/>${agiz("#79716b")}${biyik(c.biyik, 0.75)}`;
}
const kapali = (c, x) => cift(`<path d="M${x - 9} 0 Q${x} 8 ${x + 9} -1" stroke="#050505" stroke-width="2.8" fill="none" stroke-linecap="round"/><path d="M${x - 8} 3.5 Q${x} 11 ${x + 8} 2.5" stroke="${c.isik}" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".8"/>`);
const agiz = (r) => `<path d="M0 30V33 M0 33 Q-6 38 -12 35 M0 33 Q6 38 12 35" stroke="${r}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`;
const biyik = (r, o) => `<g opacity="${o}">${cift(`<path d="M17 25 Q42 19 66 25 M17 28 Q42 27 64 36 M16 31 Q36 34 54 46" stroke="${r}" stroke-width="1.1" fill="none" stroke-linecap="round"/>`)}</g>`;
const kediBas = (kim, uyku = 0) => (kim === "ra" ? raBas(uyku) : lunaBas(uyku));

// ---- gövdeler: taban y=0. Her poz { h: toplam boy, ciz(kim, uyku) } ----
const bas = (kim, x, y, k, uyku, aci = 0) => `<g transform="translate(${x} ${y}) rotate(${aci}) scale(${k})">${kediBas(kim, uyku)}</g>`;
const kuyruk = (kim, d, w = 15) => {
  const c = R[kim];
  return `<g class="kd-k"><path d="${d}" fill="none" stroke="${kim === "ra" ? c.golge : c.ana}" stroke-width="${w}" stroke-linecap="round"/></g>${kim === "ra" ? `<path d="${d}" fill="none" stroke="${c.isik}" stroke-width="${w - 3}" stroke-dasharray="4 13" opacity=".7"/>` : `<path d="${d}" fill="none" stroke="${c.isik}" stroke-width="3" stroke-linecap="round" opacity=".45"/>`}`;
};
const pati = (kim, x, y, w = 22) => `<g class="kd"><path d="M${x - w / 2} ${y} Q${x - w / 2} ${y - 13} ${x} ${y - 13} Q${x + w / 2} ${y - 13} ${x + w / 2} ${y}Z" fill="${kim === "ra" ? "#1e1b1a" : R.luna.beyaz}"/></g><path d="M${x - 4} ${y - 1}v-6M${x + 4} ${y - 1}v-6" stroke="${kim === "ra" ? "#57524f" : "#c5bbab"}" stroke-width="1.6" stroke-linecap="round"/>`;
const serit = (d) => `<path d="${d}" stroke="${R.ra.golge}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".85"/>`;
// Göğüs: Luna'da sivri inen beyaz önlük, Ra'da açık gri tüy ve koyu halkalar
const gogus = (kim, y, boy = 1) => `<g transform="translate(0 ${y * (1 - boy)}) scale(1 ${boy})">${onluk(kim, y)}</g>`;
const onluk = (kim, y) => (kim === "ra"
  ? `<path d="M-34 ${y} Q-30 ${y + 34} 0 ${y + 48} Q30 ${y + 34} 34 ${y}Z" fill="${R.ra.beyaz}" opacity=".7"/>${serit(`M-33 ${y + 10} Q0 ${y + 27} 33 ${y + 10}`)}${serit(`M-28 ${y + 27} Q0 ${y + 43} 28 ${y + 27}`)}`
  : `<path d="M-37 ${y} C-33 ${y + 24} -15 ${y + 36} -4 ${y + 58} L0 ${y + 66} L5 ${y + 56} C15 ${y + 34} 31 ${y + 22} 36 ${y}Z" fill="${R.luna.beyaz}"/><path d="M-20 ${y + 28} l5 -3 1 7 5 -3 1 8 M20 ${y + 26} l-5 -2 -2 7 -4 -3 -2 8" stroke="${R.luna.beyazG}" stroke-width="1.8" fill="none" stroke-linejoin="round"/>`);
const POZ = {
  otur: { h: 206, ciz: (k, u) => `<g class="yu-kuyruk">${kuyruk(k, "M38 -10 C78 -2 84 -38 68 -58 C62 -66 66 -76 74 -76")}</g><g class="kd"><path d="M-33 -112 C-48 -90 -60 -40 -52 -8 Q-50 0 -40 0 H40 Q50 0 52 -8 C60 -40 48 -90 33 -112Z" fill="${R[k].ana}"/></g><path d="M-50 -34 Q-52 -12 -42 -3 M50 -34 Q52 -12 42 -3" stroke="${R[k].isik}" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>${k === "ra" ? serit("M-52 -52Q-44 -48 -36 -50M52 -52Q44 -48 36 -50M-54 -30Q-46 -26 -38 -29M54 -30Q46 -26 38 -29") : ""}
    <path d="M-25 -70 C-29 -40 -27 -18 -26 -4 H-3 L-2 -62Z M25 -70 C29 -40 27 -18 26 -4 H3 L2 -62Z" fill="${k === "ra" ? "#706a65" : R.luna.ana}"/>${gogus(k, -112)}<path d="M0 -54V-6" stroke="${R[k].golge}" stroke-width="3.5"/>${k === "ra" ? serit("M-26 -42Q-15 -37 -5 -42M26 -42Q15 -37 5 -42M-27 -25Q-15 -20 -5 -25M27 -25Q15 -20 5 -25") : ""}${pati(k, -15, 0)}${pati(k, 15, 0)}${bas(k, 0, -140, 1, u)}` },
  tostum: { h: 136, ciz: (k, u) => `<g class="kd"><path d="M-66 0 C-90 -8 -84 -52 -46 -66 H46 C84 -52 90 -8 66 0Z" fill="${R[k].ana}"/></g><path d="M-72 -14 Q-76 -42 -50 -56 M72 -14 Q76 -42 50 -56" stroke="${R[k].isik}" stroke-width="3.5" fill="none" opacity=".5" stroke-linecap="round"/>${k === "ra" ? serit("M-74 -36Q-62 -34 -54 -40M74 -36Q62 -34 54 -40M-76 -18Q-62 -16 -52 -22M76 -18Q62 -16 52 -22") : ""}${gogus(k, -52, 0.74)}<path d="M-44 0 Q-46 -20 -24 -20 Q-5 -20 -4 0Z M44 0 Q46 -20 24 -20 Q5 -20 4 0Z" fill="${k === "ra" ? "#706a65" : R.luna.ana}"/><path d="M-42 -8Q-36 -20 -22 -19M42 -8Q36 -20 22 -19" stroke="${R[k].isik}" stroke-width="2.5" fill="none" opacity=".6"/>${k === "luna" ? `<path d="M-4 0 Q-6 -12 0 -14 Q6 -12 4 0Z" fill="${R.luna.beyaz}"/>` : ""}${bas(k, 0, -70, 1, u)}` },
  kivrik: { h: 92, ciz: (k, u) => `<g class="kd"><path d="M-78 -4 C-92 -40 -52 -80 6 -80 C62 -80 90 -48 82 -18 Q78 0 58 0 H-60 Q-74 0 -78 -4Z" fill="${R[k].ana}"/></g><path d="M-30 -64 Q20 -84 62 -52" stroke="${R[k].isik}" stroke-width="5" fill="none" opacity=".45" stroke-linecap="round"/>${k === "ra" ? serit("M10 -78Q18 -62 12 -48M34 -74Q42 -58 36 -42M56 -62Q62 -48 56 -34") : ""}<g>${kuyruk(k, "M74 -18 C62 6 10 0 -18 -6", 16)}</g>${bas(k, -34, -36, 0.82, 1, -10)}` },
  kos: { h: 128, ciz: (k, u) => `<g class="yu-kuyruk arka">${kuyruk(k, "M-74 -66 C-104 -74 -108 -104 -128 -104", 13)}</g><g class="yu-bacak iki" fill="${R[k].golge}"><path d="M-62 -44 L-88 -8 L-74 -2 L-42 -36Z"/><path d="M34 -42 L62 -10 L74 -18 L52 -50Z"/></g><g class="kd"><path d="M-80 -56 C-78 -82 -44 -84 0 -80 C36 -84 64 -84 68 -62 C70 -40 44 -32 8 -34 C-30 -30 -78 -28 -80 -56Z" fill="${R[k].ana}"/></g><path d="M-62 -74 Q0 -82 44 -76" stroke="${R[k].isik}" stroke-width="4" fill="none" opacity=".5" stroke-linecap="round"/>${k === "ra" ? serit("M-48 -76Q-44 -62 -50 -46M-24 -78Q-20 -62 -26 -42M2 -78Q6 -62 0 -42") : `<path d="M8 -36 Q38 -30 60 -46 Q64 -60 54 -66 Q30 -46 8 -36Z" fill="${R.luna.beyaz}"/>`}<g class="yu-bacak"><path d="M-70 -48 L-66 -6 L-50 -6 L-46 -40Z M36 -46 L44 -6 L60 -6 L58 -50Z" fill="${k === "ra" ? "#706a65" : R.luna.ana}"/>${pati(k, -57, 0, 20)}${pati(k, 53, 0, 20)}</g>${bas(k, 64, -78, 0.78, u)}` },
  pati: { h: 206, ciz: (k, u) => `<g class="yu-kuyruk">${kuyruk(k, "M38 -10 C78 -2 84 -38 68 -58 C62 -66 66 -76 74 -76")}</g><g class="kd"><path d="M-33 -112 C-46 -90 -58 -40 -50 -8 Q-48 0 -38 0 H40 Q50 0 52 -8 C60 -40 48 -90 33 -112Z" fill="${R[k].ana}"/></g>${k === "ra" ? serit("M52 -52Q44 -48 36 -50M54 -30Q46 -26 38 -29") : ""}<path d="M25 -70 C29 -40 27 -18 26 -4 H3 L2 -62Z" fill="${k === "ra" ? "#706a65" : R.luna.ana}"/>${gogus(k, -112)}${pati(k, 15, 0)}<path d="M-30 0 Q-44 -14 -30 -28 Q-14 -24 -10 0Z" fill="${R[k].ana}"/>
    <g class="yu-pati"><g class="kd-k"><path d="M-22 -88 Q-48 -84 -74 -98" stroke="${k === "ra" ? "#706a65" : R.luna.ana}" stroke-width="20" stroke-linecap="round" fill="none"/></g>${k === "ra" ? serit("M-40 -96L-42 -78M-56 -100L-60 -84") : ""}<circle cx="-78" cy="-100" r="11" fill="${k === "ra" ? "#1e1b1a" : R.luna.beyaz}"/></g>${bas(k, 0, -140, 1, u, -7)}` },
  // Sırtını dönmüş (küs): yüz yok, kulakların arkası ve sırt görünür
  arka: { h: 206, ciz: (k) => `<g class="kd"><path d="M-33 -112 C-48 -90 -64 -40 -56 -8 Q-54 0 -44 0 H44 Q54 0 56 -8 C64 -40 48 -90 33 -112Z" fill="${R[k].ana}"/></g><path d="M-52 -34 Q-54 -12 -44 -3 M52 -34 Q54 -12 44 -3" stroke="${R[k].isik}" stroke-width="3" fill="none" opacity=".5" stroke-linecap="round"/>${k === "ra" ? serit("M0 -100V-16M-30 -84Q-20 -76 -8 -78M30 -84Q20 -76 8 -78M-40 -58Q-24 -48 -8 -51M40 -58Q24 -48 8 -51M-46 -32Q-26 -22 -8 -25M46 -32Q26 -22 8 -25") : `<path d="M0 -96V-20" stroke="${R.luna.isik}" stroke-width="4" opacity=".4" stroke-linecap="round"/>`}<g transform="translate(0 -140)">${cift(k === "ra" ? `<path d="M17 -50 Q33 -72 57 -84 Q61 -52 45 -20Z" fill="${R.ra.golge}"/>` : `<path d="M24 -38 Q38 -58 59 -69 Q63 -43 47 -13Z" fill="${R.luna.ana}"/>`)}<path d="M0 -50 C20 -51 35 -45 43 -29 C52 -12 53 6 46 20 C37 36 20 42 0 42 C-20 42 -37 36 -46 20 C-53 6 -52 -12 -43 -29 C-35 -45 -20 -51 0 -50Z" fill="${R[k].ana}"/>${k === "ra" ? serit("M-12 -46Q-14 -20 -10 6M0 -48V10M12 -46Q14 -20 10 6M-30 -34Q-32 -16 -28 0M30 -34Q32 -16 28 0") : `<path d="M-34 -24 Q-24 -38 -8 -41" stroke="${R.luna.isik}" stroke-width="3.5" fill="none" stroke-linecap="round" opacity=".7"/>`}</g><g class="yu-kuyruk">${kuyruk(k, "M30 -8 C76 6 92 -26 74 -46")}</g>` },
  // Bir kenarın üstünden bakan: baş ve iki pati, taban o kenardır
  bakan: { h: 110, ciz: (k, u) => `<g class="kd"><path d="M-44 3 Q-46 -20 0 -20 Q46 -20 44 3Z" fill="${R[k].ana}"/></g>${bas(k, 0, -44, 1, u)}${pati(k, -36, 8, 26)}${pati(k, 36, 8, 26)}` },
  // Yüksekte yayılan: bir pati ve kuyruk aşağı sarkar
  sarkan: { h: 128, ciz: (k, u) => `<g class="yu-kuyruk asagi">${kuyruk(k, "M66 -14 C92 -4 84 34 74 52 C70 62 78 70 86 66", 14)}</g><g class="kd"><path d="M-52 0 C-70 -14 -58 -54 -30 -60 H26 C66 -60 90 -30 80 0Z" fill="${R[k].ana}"/></g><path d="M20 -54 Q62 -50 74 -20" stroke="${R[k].isik}" stroke-width="3.5" fill="none" opacity=".5" stroke-linecap="round"/>${k === "ra" ? serit("M36 -56Q42 -42 38 -28M58 -46Q62 -34 58 -20") : ""}<g transform="translate(-14 0)">${gogus(k, -48, 0.7)}</g><path d="M-46 -14 L-44 22 H-26 L-24 -14Z" fill="${k === "ra" ? "#706a65" : R.luna.ana}"/>${pati(k, -35, 30, 20)}${pati(k, 0, 1, 24)}${bas(k, -14, -62, 1, u)}` }
};

// ---- üretim ----
const K = 2.4, YARI = 420, TABAN = 560; // K: poz birimi başına piksel; tuval 840 x 780, taban çizgisi y=560
const SUZGEC = `<filter id="kil" x="0" y="0" width="840" height="780" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="14" result="b"/><feDiffuseLighting in="b" surfaceScale="19" diffuseConstant="1.25" lighting-color="#fff" result="d"><feDistantLight azimuth="235" elevation="50"/></feDiffuseLighting><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.15" k2=".05" result="m"/><feSpecularLighting in="b" surfaceScale="12" specularConstant=".5" specularExponent="26" lighting-color="#fff" result="s"><feDistantLight azimuth="235" elevation="30"/></feSpecularLighting><feComposite in="m" in2="s" operator="arithmetic" k2="1" k3=".55" result="t"/><feComposite in="t" in2="SourceAlpha" operator="in"/></filter>`;
const tarayici = await chromium.launch(), sayfa = await tarayici.newPage();
const POZLAR = Object.fromEntries(["luna", "ra"].flatMap(kim => Object.entries(POZ).map(([ad, p]) => [`${kim}-${ad}`, { h: p.h, acik: p.ciz(kim, 0), kapali: p.ciz(kim, 1), kirp: !["kivrik", "kos", "arka"].includes(ad) }])));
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
}, { POZLAR, K, YARI, TABAN, SUZGEC });
await tarayici.close();
readdirSync(`${KOK}kedi`).filter(d => d.endsWith(".webp")).forEach(d => unlinkSync(`${KOK}kedi/${d}`));
const tablo = Object.entries(sonuc).map(([ad, { h, l }]) => {
  l.forEach((k, i) => writeFileSync(`${KOK}kedi/${ad}-${i}.webp`, Buffer.from(k.veri, "base64")));
  return `  "${ad}": { h: ${h}, l: [${l.map(k => JSON.stringify([k.sinif, ...k.yer])).join(", ")}] }`;
});
writeFileSync(`${KOK}js/kedi-poz.js`, `// tools/kedi_ciz.mjs üretir, elle değiştirme. h: pozun boyu; l: katmanlar [hareket sınıfı, x, y, en, boy], i. katmanın dosyası kedi/<poz>-<i>.webp.\nexport const KEDI_POZ = {\n${tablo.join(",\n")}\n};\n`);
console.log(`${tablo.length} poz, ${readdirSync(`${KOK}kedi`).length} dosya`);
