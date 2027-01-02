// Bugünün tabağı: yazılan öğünler tek tabakta dilim olur, eksik kalan grup boş dilim olarak görünür.
// Yalnız çizim ve metin üretir; veriyi beslenme.js verir.
import { escapeHtml } from "./state.js?v=9.91.0";
import { katla, kokle } from "./mikro.js?v=9.91.0";

// Sıra önemli: bir yemeğin rengi ilk uyan satırdan gelir.
const TUR = [
  ["protein", "#e79a86", /balik|balig(?!i?z)|somon|levrek|cupra|hamsi|karides|uskumru|palamut|istavrit|sardalya|midye/],
  ["protein", "#e2b77f", /tavuk|hindi|pilic|kanat/],
  ["protein", "#a55f38", /kofte(?!si)|bonfile|biftek|kiyma|\bdana|\bkuzu|kavurma|antrikot|steak|burger|kebap|doner|sucuk|manti|\bet(i|li)?\b/],
  ["protein", "#c07b3e", /mercimek|nohut|kuru fasulye|barbunya|borulce|humus|falafel/],
  ["protein", "#fbf3d6", /yumurta|omlet|menemen|yogurt|kefir|peynir|\blor\b|\bsutu?\b|ayran|cacik|protein|whey/],
  ["tahil", "#efe2b8", /pilav|bulgur|makarna|ekmek|ekmeg|tost|simit|pide|lahmacun|pizza|borek|pogaca|yulaf|kinoa|karabugday|cavdar|\bpirinc|sandvic|manti|eriste|durum|patates|musli|granola/],
  ["sebze", "#5f9e58", /salata|brokoli|ispanak|kabak|\broka|semizotu|pirasa|karnabahar|enginar|bamya|sebze|marul|avokado|domates|biber|havuc|patlican|yesillik|menemen|taze fasulye|lahana|dolma|turlu|cacik/],
  ["sebze", "#e27a55", /elma|muz|portakal|mandalina|armut|cilek|uzum|kivi|nar\b|karpuz|kavun|seftali|kayisi|meyve|yaban mersini|ananas|incir|erik/]
];
const SABAH = { protein: ["Menemen", "Peynirli omlet", "Katı haşlanmış yumurta"], tahil: ["Tam buğday ekmeği", "Yulaf ezmesi"], sebze: ["Domates, salatalık", "Bir elma"] };
const GRUP = { tahil: { ad: "tahıl", bas: 0, son: 105 }, sebze: { ad: "sebze ya da meyve", bas: 105, son: 235 }, protein: { ad: "protein", bas: 235, son: 360 } };
// Tarifi kolay, hepsi pişmiş yemekler; hafif düzende de aynı liste kullanılır.
const ONERI = {
  protein: ["Menemen", "Izgara tavuk", "Mercimek çorbası", "Nohut yemeği", "Fırında köfte"], tahil: ["Bulgur pilavı", "Tam buğday ekmeği", "Sebzeli makarna", "Fırında patates"],
  sebze: ["Zeytinyağlı taze fasulye", "Fırında sebze", "Zeytinyağlı pırasa", "Bir elma"]
};
// "Pilav, salata" sebze diliminde "salata" diye yazılır.
// Ayraçsız uzun adda ("Tavuk pilav salata") yalnız uyan kelime alınır.
const parcaAdi = (ad, re) => {
  const p = ad.split(/,|\+| ve | ile /).map(x => x.trim()).find(x => re.test(kokle(katla(x)))) || ad;
  return p.length > 13 ? p.split(" ").find(x => re.test(kokle(katla(x)))) || p : p;
};
export function tabakVeri(meals = [], totals = {}, hedef = {}) {
  const l = { tahil: [], sebze: [], protein: [] }, yan = [];
  meals.forEach(m => {
    const ad = String(m?.name || "").trim();
    if (!ad) return;
    const s = kokle(katla(`${ad} ${m.icerik || ""}`)), once = new Set();
    TUR.forEach(([g, renk, re]) => { if (!once.has(g) && re.test(s)) { once.add(g); l[g].push({ ad: parcaAdi(ad, re), renk }); } });
    if (!once.size) (Number(m.protein) >= 15 ? l.protein.push({ ad, renk: "#c99368" }) : yan.push(ad));
  });
  const dolu = { protein: l.protein.length ? Math.max(0.3, Math.min(1, (Number(totals.protein) || 0) / (Number(hedef.protein) || 100))) : 0, tahil: Math.min(1, l.tahil.length / 2), sebze: Math.min(1, l.sebze.length / 2) };
  return { l, yan, dolu, ogun: meals.length };
}
const nokta = (a, r) => { const t = (a - 90) * Math.PI / 180; return [Math.round((160 + r * Math.cos(t)) * 10) / 10, Math.round((160 + r * Math.sin(t)) * 10) / 10]; };
const dilim = (a, b, ek) => { const [x, y] = nokta(a, 112), [u, v] = nokta(b, 112); return `<path d="M160 160L${x} ${y}A112 112 0 ${b - a > 180 ? 1 : 0} 1 ${u} ${v}z" ${ek}/>`; };
// Dilimin üstündeki parçalar: pirinç taneleri, yapraklar ya da lokmalar. Yerleri sabittir, her açılışta aynı görünür.
function parca(g, a, b, renk) {
  const n = Math.max(2, Math.round((b - a) / (g === "tahil" ? 6 : 17))), s = [];
  for (let i = 0; i < n; i++) {
    const t = a + 7 + (b - a - 14) * ((i * 0.618 + 0.2) % 1), r = 42 + 58 * ((i * 0.37 + 0.35) % 1), [x, y] = nokta(t, r), d = (i * 67) % 180;
    if (g === "tahil") s.push(`<ellipse cx="${x}" cy="${y}" rx="5" ry="2.2" fill="#fff" opacity=".65" transform="rotate(${d} ${x} ${y})"/>`);
    else if (g === "sebze") s.push(i % 3 === 2 ? `<circle cx="${x}" cy="${y}" r="6.5" fill="#e2574c"/>` : `<ellipse cx="${x}" cy="${y}" rx="14" ry="8" fill="#fff" opacity=".2" transform="rotate(${d} ${x} ${y})"/>`);
    else s.push(renk === "#fbf3d6" ? `<circle cx="${x}" cy="${y}" r="13" fill="#fff"/><circle cx="${x}" cy="${y}" r="6.5" fill="#f5b52e"/>` : `<ellipse cx="${x}" cy="${y}" rx="15" ry="10" fill="#000" opacity=".16" transform="rotate(${d} ${x} ${y})"/>`);
  }
  return s.join("");
}
const kisa = (ad) => { const s = ad.replace(/^\s*\d+([.,]\d+)?\s*(g|gr|gram|ml|adet|kase|kâse|dilim|porsiyon|tabak|bardak)?\s+/i, "").split(/[,(+]| ve | ile /)[0].trim(); return s.length > 13 ? s.slice(0, 12).trim() + "…" : s; };
function tabakSvg({ l, dolu }) {
  let ic = "", yazi = "";
  Object.entries(GRUP).forEach(([g, { bas, son }]) => {
    const bit = bas + (son - bas) * dolu[g], adlar = l[g].slice(-3), en = adlar.length ? (bit - bas) / adlar.length : 0;
    adlar.forEach((y, i) => {
      const a = bas + en * i, b = a + en, [x, z] = nokta((a + b) / 2, 74);
      ic += dilim(a, b, `fill="${y.renk}" stroke="#ece8de" stroke-width="2"`) + parca(g, a, b, y.renk);
      if (en >= 24) yazi += `<text x="${x}" y="${z + 5}" text-anchor="middle">${escapeHtml(kisa(y.ad))}</text>`;
    });
    if (son - bit > 12) {
      const [x, z] = nokta((bit + son) / 2, 78);
      ic += dilim(bit + 2, son - 2, `class="tb-bos"`);
      if (son - bit >= 36) yazi += `<text class="tb-b" x="${x}" y="${z + 5}" text-anchor="middle">${adlar.length ? "boş" : g === "tahil" ? "tahıl" : g === "sebze" ? "sebze" : "protein"}</text>`;
    }
  });
  return `<svg class="tb-svg" viewBox="0 0 320 320" role="img" aria-label="Bugünün tabağı"><circle cx="164" cy="168" r="142" opacity=".28"/><circle cx="160" cy="160" r="142" fill="#f7f5ef"/><circle cx="160" cy="160" r="117" fill="#ece8de"/>${ic}<g class="tb-yazi">${yazi}</g></svg>`;
}
export function tabakHtml({ meals, totals, hedef, iso, bugun, saat = new Date().getHours() }) {
  const v = tabakVeri(meals, totals, hedef), eksik = Object.keys(GRUP).filter(g => v.dolu[g] < 0.85).sort((a, b) => v.dolu[a] - v.dolu[b])[0];
  const gun = Number(String(iso).slice(-2)) || 1, yenen = katla(meals.map(m => m.name).join(" ")), ne = saat < 11 ? "Kahvaltı" : saat < 16 ? "Öğle" : "Akşam";
  // Bugün yazılmış yemek yeniden önerilmez; liste güne göre döner.
  const s = eksik ? (saat < 11 ? SABAH : ONERI)[eksik].filter(o => !yenen.includes(katla(o))) : [], iki = [0, 1].map(i => s[(gun + i) % s.length]).filter((x, i, d) => x && d.indexOf(x) === i);
  const baslik = !v.ogun ? "Tabak henüz boş" : !eksik ? "Tabak tamam" : v.dolu[eksik] === 0 ? `Boş dilim ${GRUP[eksik].ad} bekliyor` : `Biraz daha ${GRUP[eksik].ad} sığar`;
  return `<div class="card tb"><div class="tb-ust"><b>${bugun ? "Bugünün tabağı" : "O günün tabağı"}</b><small>${v.ogun ? `${v.ogun} öğün, tek tabak` : "Öğün yazdıkça dilimler dolar"}</small></div>${tabakSvg(v)}
    ${v.yan.length ? `<p class="tb-yan">Tabağın yanında: ${escapeHtml(v.yan.slice(0, 4).map(kisa).join(", "))}</p>` : ""}
    <div class="tb-alt"><b>${baslik}</b>${bugun && eksik && iki.length ? `<small>${ne} için ${iki.length > 1 ? "iki kolay seçenek" : "kolay bir seçenek"}:</small><div>${iki.map(o => `<button onclick="tabakOner('${o}')">${o}</button>`).join("")}</div>` : `<small>${eksik ? "" : "Üç dilim de yerinde."}</small>`}</div></div>`;
}
