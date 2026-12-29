// Gezideyken ana ekrandaki ev gidilen şehrin pansiyonuna döner: şehrin saati, havası ve simgesi; altta kedilerin evden attığı kart.
import { state, todayISO, daysUntil, escapeHtml } from "./state.js?v=9.48.10";
import { geziSehirleri, sehirBilgisi, siluet, simgeCiz } from "./gezi-kapak.js?v=9.48.10";
import { kedi, kisi } from "./ev-cizim.js?v=9.48.10";

const TABELA = { IT: "PENSIONE", FR: "PENSION", ES: "PENSIÓN", PT: "PENSÃO", CZ: "PENZION", SK: "PENZIÓN", HU: "PANZIÓ", GR: "ΠΑΝΣΙΟΝ", JP: "旅館", KR: "여관", CN: "旅馆", GB: "GUEST HOUSE", IE: "GUEST HOUSE", US: "INN", HR: "PANSION", BA: "PANSION", RS: "PANSION", BG: "ПАНСИОН", AL: "BUJTINË", DE: "PENSION", AT: "PENSION", NL: "PENSION", RO: "PENSIUNE", PL: "PENSJONAT" };
// Duvar, çatı ve kapı renkleri; şehir adına göre hep aynısı gelir.
const RENK = [["#d98f5c", "#a8492f", "#c05b3a", "#5a2f22"], ["#e6c27a", "#8a3f2c", "#a9553a", "#2f5a4a"], ["#c9d4c0", "#6b3f35", "#87554a", "#7a3a2a"], ["#e3a79a", "#5b4a6b", "#75628a", "#4a2f3f"], ["#a9c4d6", "#7a3b32", "#985046", "#2f3f5a"]];
let secili = 0, kartSira = 0, evde = false;
export const pansiyonEvde = () => evde;

export function yoldakiGezi() {
  const b = todayISO();
  return (state.shared.trips || []).filter(t => t && !t.deleted && t.startDate && t.endDate && t.startDate <= b && b <= t.endDate).sort((a, c) => c.startDate.localeCompare(a.startDate))[0] || null;
}
export function pansiyonVeri() {
  const t = yoldakiGezi();
  if (!t) return null;
  const { kesin, adlar } = geziSehirleri(t), gun = 1 - daysUntil(t.startDate), toplam = Math.round((Date.parse(t.endDate) - Date.parse(t.startDate)) / 864e5) + 1;
  // Birden çok şehir varsa günler sırayla paylaştırılır; tabelaya dokununca öbür şehre geçilir.
  const i = adlar.length ? (Math.min(adlar.length - 1, Math.floor((gun - 1) / toplam * adlar.length)) + secili) % adlar.length : 0, b = adlar.length ? sehirBilgisi(adlar[i], kesin) : null, simdi = new Date();
  // Şehir alanı boş ve ad bir yer değilse ("Bahar tatili") şehir uydurulmaz.
  const ad = b?.yer ? (kesin ? adlar[i] : b.yer.ad) : kesin ? adlar[i] : "";
  return { id: t.id, ad, tohum: ad || t.title || "tatil", baslik: t.title || "Gezi", gun, toplam, cok: adlar.length > 1, ulke: b?.yer?.ulke || "", saat: b?.saat ?? simdi.getHours(), saatYazi: b?.saatYazi || simdi.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }), kod: b?.kod ?? 0, derece: b?.derece ?? null, evde, kartSira };
}
export function pansiyonGec() { evde = !evde; window.kkCiz(); }
export function pansiyonSehir() { secili++; window.kkCiz(); }
export function pansiyonKart() { kartSira++; window.kkCiz(); }

// ---- kediler evden yazar ----
const KART = [
  ["luna", "Evde her şey yolunda. Vazoyu Ra kırmadı."], ["ra", "Yatağın ortası boş kalmasın diye oradayım."], ["luna", "Mama vaktinde geldi. İki kez istedim, bir kez geldi."],
  ["ra", "Koltuk sizi sordu. Ben de biraz sordum."], ["luna", "Pencereden kuş saydım. On bir. Biri beni gördü."], ["ra", "Süpürge gezdi, ben üstüne bindim. Yol uzunmuş."],
  ["luna", "Bitkiye bakmıyorum. Yaprağı kendi düştü."], ["ra", "Terliğin biri kayıp. Aramayın, güvende."], ["luna", "Gece üçte koştuk. Sebebi bizde kalsın."],
  ["ra", "Kokunuz yastıkta duruyor. Üstünde uyuyoruz."], ["luna", "Bana oradan balık getirin. Ra için kutu yeter."], ["ra", "Fotoğraf çekerken bizi düşünün. Güzel çıkarsınız."]
];
function kartSozu(p, v) {
  const l = [];
  if (p.gun === 1) l.push(["luna", "Kapı kapandı. Şimdi bu ev bizim. Yine de çabuk gelin."]);
  if (p.gun === p.toplam) l.push(["ra", "Bugün dönüyorsunuz. Yastıkları yerine koyduk."]);
  if (v?.mamaAz) l.push(["luna", "Mama azalıyor. Bu bir espri değil, birini arayın."]);
  const s = [...l, ...Array.from({ length: 4 }, (_, i) => KART[(p.gun * 5 + (Number(p.id) || 0) % 12 + i * 7) % 12])];
  return s[p.kartSira % s.length];
}
// İlk satır pulun soluna sığacak kadar kısadır.
function bol(s, n) { const l = [""]; s.split(" ").forEach(k => { if ((l.at(-1) + " " + k).trim().length > (l.length > 1 ? n : n - 7)) l.push(k); else l[l.length - 1] = (l.at(-1) + " " + k).trim(); }); return l; }

export function pansiyonCiz(p, v) {
  const gece = p.saat < 6 || p.saat >= 20, sabah = p.saat >= 6 && p.saat < 9, aksam = p.saat >= 17 && p.saat < 20, kapali = p.kod >= 3;
  const kar = [71, 73, 75, 77, 85, 86].includes(p.kod), yagmur = (p.kod >= 51 && p.kod <= 67) || (p.kod >= 80 && p.kod <= 82) || p.kod >= 95;
  const [a, b, c, bina] = gece ? ["#101840", "#54407c", "#d9785f", "#2b2148"] : sabah ? ["#5472b8", "#e8a08f", "#f8d3a2", "#4a4470"] : aksam ? ["#27346f", "#c2627a", "#f2b27a", "#33254e"] : kapali ? ["#53657f", "#8b9cb2", "#b9c4d0", "#39475d"] : ["#1f63b8", "#5fa3dd", "#bfe0ee", "#2c4a72"];
  let h = 7;
  for (const x of p.tohum) h = (h * 31 + x.charCodeAt(0)) >>> 0;
  const rast = () => { h = (h * 1103515245 + 12345) >>> 0; return (h >>> 8) / 16777216; };
  const [duvar, cati, kiremit, kapi] = RENK[(h >>> 9) % RENK.length], isik = gece || aksam || sabah, uyku = p.saat >= 1 && p.saat < 7;
  const pen = (x, y, dolu, kim) => `<g><rect x="${x - 3}" y="${y - 3}" width="46" height="54" rx="4" fill="#fff" opacity=".85"/><svg x="${x}" y="${y}" width="40" height="48" overflow="hidden"><rect width="40" height="48" fill="${isik && dolu && !uyku ? "#ffd98a" : isik ? "#3a3560" : "#a9cbe0"}"/>${kim && !uyku ? `<g transform="translate(20 62) scale(1.05)">${kisi(kim, 0, 0)}</g>` : ""}<path d="M20 0V48M0 ${kim && !uyku ? 0 : 20}H40" stroke="#fff" stroke-width="${kim && !uyku ? 0 : 2}"/></svg><path d="M${x - 12} ${y - 2}h9v52h-9zM${x + 43} ${y - 2}h9v52h-9z" fill="${kapi}"/><path d="M${x - 4} ${y + 51}h48v7h-48z" fill="${cati}"/>${[4, 14, 24, 34].map(i => `<circle cx="${x + i + 1}" cy="${y + 50}" r="4" fill="${i % 20 === 4 ? "#ff7f8f" : "#ffd45e"}"/>`).join("")}</g>`;
  const yildiz = gece && !kapali ? `<g fill="#fff">${Array.from({ length: 34 }, () => `<circle cx="${(rast() * 390).toFixed(0)}" cy="${(rast() * 170).toFixed(0)}" r="${(0.6 + rast()).toFixed(1)}" opacity="${(0.3 + rast() * 0.6).toFixed(2)}"/>`).join("")}</g>` : "";
  const isaret = gece ? (kapali ? "" : `<circle cx="336" cy="62" r="17" fill="#f4ecd2"/>`) : kapali ? "" : `<circle cx="${sabah ? 40 : 340}" cy="${sabah || aksam ? 150 : 62}" r="22" fill="#ffeab8"/>`;
  const yagan = kar || yagmur ? `<g class="gk-${kar ? "kar" : "yagmur"}">${Array.from({ length: 34 }, () => { const x = (rast() * 390).toFixed(0), y = (rast() * 240 - 240).toFixed(0), z = `style="animation-delay:-${(rast() * 6).toFixed(1)}s"`; return kar ? `<circle ${z} cx="${x}" cy="${y}" r="2"/>` : `<path ${z} d="M${x} ${y}l-3 11"/>`; }).join("")}</g>` : "";
  const bulut = kapali ? [[70, 78, 1.1], [300, 58, 0.9]].map(([x, y, o]) => `<path transform="translate(${x} ${y}) scale(${o})" d="M-40 12a14 14 0 012-28 22 22 0 0142-6 18 18 0 0126 14 12 12 0 010 20z" fill="#fff" opacity="${gece ? 0.14 : 0.4}"/>`).join("") : "";
  const [kim, soz] = kartSozu(p, v), satir = bol(soz, 21), tabela = TABELA[p.ulke] || "PANSİYON", ust = `${p.ad ? `${p.ad}, ` : ""}${p.saatYazi}`;
  return `<svg class="yu-svg" viewBox="0 0 390 520" role="group" aria-label="${escapeHtml(`${p.ad || p.baslik}, gezinin ${p.gun}. günü`)}"><defs><linearGradient id="pnGok" x2="0" y2="1"><stop stop-color="${a}" stop-opacity="0"/><stop offset=".16" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient></defs>
    <rect width="390" height="350" fill="url(#pnGok)"/>${yildiz}${isaret}${bulut}<g transform="translate(-8 70) scale(1.12)">${siluet(p.tohum, bina, isik)}</g><g transform="translate(-44 34) scale(1.22)">${simgeCiz(p.ad, gece ? "#1f1838" : bina)}</g>
    <rect x="88" y="160" width="190" height="190" rx="3" fill="${duvar}"/><path d="M76 162L183 112 290 162z" fill="${cati}"/>${[0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${90 + i * 27} 162l12-8 12 8z" fill="${kiremit}"/>`).join("")}
    ${pen(112, 180, 1, v?.ben || "alperen")}${pen(214, 180, 1, v?.ben === "zeynep" ? "alperen" : "zeynep")}${pen(112, 268, 0)}${pen(214, 268, 1)}
    <path d="M160 350v-62a23 23 0 0146 0v62z" fill="${kapi}"/><circle cx="198" cy="322" r="3" fill="#ffd98a"/>
    <g ${p.cok ? `role="button" aria-label="Öbür şehir" onclick="pansiyonSehir()"` : ""}><rect x="${183 - Math.max(48, tabela.length * 5.5 + 8)}" y="238" width="${Math.max(96, tabela.length * 11 + 16)}" height="24" rx="6" fill="#2b2148"/><text x="183" y="255" text-anchor="middle" font-size="13" font-weight="700" letter-spacing="1" fill="#ffd98a">${tabela}</text></g>
    <path d="M0 350H390V520H0z" fill="#3b2a3f"/>${Array.from({ length: 30 }, (_, i) => `<path d="M${(i % 10) * 42 - 14 + (Math.floor(i / 10) % 2) * 20} ${358 + Math.floor(i / 10) * 54}h34l5 11h-44z" fill="#4c3850"/>`).join("")}
    <text x="195" y="78" text-anchor="middle" font-size="19" font-weight="700" fill="#fff" ${p.cok ? `role="button" onclick="pansiyonSehir()"` : ""}>${escapeHtml(ust)}</text><text x="195" y="97" text-anchor="middle" font-size="13" fill="#fff" opacity=".85">${p.derece == null ? "" : `${p.derece}°, `}gezinin ${p.gun}. günü${p.toplam > 1 ? ` / ${p.toplam}` : ""}</text>${yagan}
    <g transform="rotate(-3 195 438)" role="button" aria-label="Kedilerin kartı" onclick="pansiyonKart()"><rect x="38" y="374" width="316" height="132" rx="7" fill="#0005" transform="translate(3 5)"/><rect x="38" y="374" width="316" height="132" rx="7" fill="#fbf4e4"/><rect x="50" y="386" width="122" height="108" rx="4" fill="#8fb7a8"/><path d="M50 470h122v20q0 4-4 4H54q-4 0-4-4z" fill="#b98a5c"/>
      ${kedi("luna-otur", 84, 490, 84)}${kedi("ra-otur", 138, 490, 82, { ters: 1 })}
      <g transform="translate(306 384)"><rect width="38" height="44" rx="2" fill="#e0567a"/><rect x="3" y="3" width="32" height="38" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 2"/><text x="19" y="28" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">EV</text></g>
      <g class="bd-el" font-size="21" fill="#23304d">${satir.map((s, i) => `<text x="184" y="${(satir.length > 3 ? 410 : 418) + i * 21}">${escapeHtml(s)}</text>`).join("")}<text x="342" y="500" text-anchor="end" font-size="19" fill="#b04a5a">${kim === "luna" ? "Luna" : "Ra"}</text></g></g></svg><button type="button" class="pn-gec" onclick="pansiyonGec()">🏠 Evi göster</button>`;
}
