// Çizgi romanın sayfaları: pazar kapağı, yarım kare ve oğlunuzun kitabı. Yalnız SVG metni üretir; paylaşılabilsin diye biçem sınıfına yaslanmaz.
import { escapeHtml } from "./state.js?v=8.39.0";
import { kedi, yuz, kutuYazi, satirla, ZEMIN, ODALAR } from "./ev-cizim.js?v=8.39.0";

const svg = (ad, ic) => `<svg class="yu-svg" viewBox="0 0 390 352" role="img" aria-label="${ad}" font-family="Inter,sans-serif">${ic}</svg>`;
const nokta = (id, renk) => `<pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="2.2" fill="${renk}"/></pattern>`;
const cerceve = `<rect x="4" y="4" width="382" height="344" fill="none" stroke="#111" stroke-width="5"/>`;

export function kapakCiz({ no, tarih, baslik }) {
  const [a, b] = ZEMIN[no % ZEMIN.length], l = satirla(baslik, 24).slice(0, 2);
  return svg("Pazar sayısının kapağı", `<defs>${nokta("kpN", b)}</defs><rect width="390" height="352" fill="${a}"/><rect width="390" height="352" fill="url(#kpN)" opacity=".7"/>
<g fill="#fff" opacity=".45">${Array.from({ length: 12 }, (_, i) => { const r = (k) => `${(195 + Math.cos(k) * 420).toFixed(0)} ${(250 + Math.sin(k) * 420).toFixed(0)}`, k = i * Math.PI / 6; return `<path d="M195 250L${r(k)}L${r(k + 0.24)}Z"/>`; }).join("")}</g>
${yuz("alperen", 92, 232, 1.5)}${yuz("zeynep", 298, 232, 1.5)}${kedi("ra-otur", 232, 350, 150)}${kedi("luna-otur", 158, 352, 142)}
<rect width="390" height="66" fill="#dc2626"/><path d="M0 66H390" stroke="#111" stroke-width="4"/><text x="16" y="47" font-size="38" font-weight="900" fill="#fde047" stroke="#111" stroke-width="6" paint-order="stroke" letter-spacing="1">ARSLAN EVİ</text>
<g transform="translate(334 42) rotate(8)"><circle r="31" fill="#fde047" stroke="#111" stroke-width="3"/><text y="-5" text-anchor="middle" font-size="11" font-weight="800">SAYI</text><text y="17" text-anchor="middle" font-size="23" font-weight="900">${Number(no)}</text></g>
<rect x="14" y="78" width="${Math.max(...l.map(x => x.length)) * 10.6 + 24}" height="${l.length * 23 + 12}" fill="#111"/>${l.map((x, i) => `<text x="26" y="${101 + i * 23}" font-size="18" font-weight="900" fill="#fff">${escapeHtml(x)}</text>`).join("")}
<text x="16" y="${90 + l.length * 23 + 18}" font-size="12.5" font-weight="800" fill="#111">${escapeHtml(tarih)}</text>${cerceve}`);
}

// a, z: Alperen'in ve Zeynep'in balonu. Boş olan kesik çizgili bekler.
export function yarimCiz({ sahne, a = "", z = "", tohum = 0 }) {
  const [r, b] = ZEMIN[tohum % ZEMIN.length];
  const bos = (x, soz) => `<rect x="${x}" y="70" width="176" height="60" rx="12" fill="#fff" fill-opacity=".55" stroke="#111" stroke-width="2.2" stroke-dasharray="6 6"/><text x="${x + 88}" y="105" text-anchor="middle" font-size="13" font-weight="800" fill="#111">${soz}</text>`;
  return svg("İkinizin karesi", `<defs>${nokta("yrN", b)}</defs><rect width="390" height="352" fill="${r}"/><rect width="390" height="352" fill="url(#yrN)" opacity=".7"/><path d="M0 306H390V352H0Z" fill="#b97a4c"/><path d="M0 306H390" stroke="#111" stroke-width="3"/>
${yuz("alperen", 78, 246, 1.35)}${yuz("zeynep", 312, 246, 1.35)}${kedi("ra-otur", 222, 340, 112)}${kedi("luna-tostum", 166, 342, 84)}
${kutuYazi(sahne, 10, 10, 370, 0, null)}${a ? kutuYazi(a, 12, 70, 180, 0, 84) : bos(12, "Alperen yazacak")}${z ? kutuYazi(z, 198, 70, 180, 0, 306) : bos(202, "Zeynep yazacak")}${cerceve}`);
}

const KAGIT = `<rect width="390" height="352" fill="#fdf6e3"/><path d="M22 0V352" stroke="#e7d6ac" stroke-width="2"/><rect x="5" y="5" width="380" height="342" rx="6" fill="none" stroke="#d9c08a" stroke-width="1.5"/>`;
const yazi = (l, x, y, ara, punto, ek = "") => l.map((t, i) => `<text x="${x}" y="${y + i * ara}" font-size="${punto}" ${ek}>${escapeHtml(t)}</text>`).join("");
const EL = `font-family="Georgia,serif" fill="#3b2a1a"`;
export function kitapKapak({ ad, alt }) {
  const l = satirla(ad, 18).slice(0, 2);
  return svg("Kitabın kapağı", `<rect width="390" height="352" fill="#27407a"/><rect x="12" y="12" width="366" height="328" rx="8" fill="none" stroke="#f6d98b" stroke-width="2"/>${[[60, 60], [330, 74], [34, 118], [362, 128], [196, 40], [350, 190], [40, 180]].map(([x, y], i) => `<path d="M${x} ${y - 6}l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8Z" fill="#fde68a" opacity="${i % 2 ? 0.6 : 1}"/>`).join("")}
<g text-anchor="middle">${yazi(l, 195, 118, 38, 33, `font-family="Georgia,serif" font-weight="700" fill="#fff7e0"`)}${yazi(satirla(alt, 40), 195, 118 + l.length * 38, 20, 14.5, `font-family="Georgia,serif" font-style="italic" fill="#f6d98b"`)}</g>
<path d="M60 332Q195 296 330 332Z" fill="#f6d98b" opacity=".35"/>${kedi("luna-otur", 160, 326, 104)}${kedi("ra-otur", 232, 326, 110)}`);
}
// notlar: [{ kim: ad, metin }]
export function kitapSayfa({ hafta, metin, meyve, notlar = [] }) {
  const l = satirla(metin, 42).slice(0, 7);
  return svg(`${hafta}. hafta`, `${KAGIT}<svg x="36" y="18" width="196" height="136" viewBox="0 0 98 68" preserveAspectRatio="xMidYMin slice">${ODALAR.bebek({ gok: "#8fd0f5", e: { hafta }, lamba: {} })}${kedi(hafta % 2 ? "luna-otur" : "ra-otur", 62, 66, 26)}</svg><rect x="36" y="18" width="196" height="136" fill="none" stroke="#8a5a34" stroke-width="4"/>
<g text-anchor="middle"><text x="306" y="78" font-size="50">${meyve.emoji}</text><text x="306" y="112" font-size="21" font-weight="700" ${EL}>${hafta}. hafta</text><text x="306" y="133" font-size="13" ${EL}>${escapeHtml(meyve.name)} kadarım</text></g>
${yazi(l, 36, 184, 20, 16.5, EL)}${yazi(notlar.slice(0, 2).map(n => `${n.kim}: ${n.metin}`), 36, 338 - (Math.min(2, notlar.length) - 1) * 18, 18, 12.5, `font-family="Georgia,serif" font-style="italic" fill="#8a4b1f"`)}`);
}
export const kitapSon = ({ baslik, metin }) => svg("Son sayfa", `${KAGIT}<g text-anchor="middle"><text x="195" y="70" font-size="27" font-weight="700" ${EL}>${escapeHtml(baslik)}</text>${yazi(satirla(metin, 40).slice(0, 5), 195, 104, 22, 16, EL)}</g>${yuz("alperen", 120, 268, 1.05)}${yuz("zeynep", 270, 268, 1.05)}${kedi("luna-tostum", 172, 344, 62)}${kedi("ra-tostum", 222, 344, 62)}`);
