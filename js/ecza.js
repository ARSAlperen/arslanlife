// İlaç dolabının aklı: şikâyetten evdeki kutuyu bulma, aynı etken maddeyi yakalama, seyahat kesesi. Ekran js/ilac.js'tedir.
// Yalnız dolapta kayıtlı kutuları sıralar. Doz söylemez, evde olmayan ilacın adını önermez, antibiyotiği şikâyete göre göstermez.
import { state, todayISO, daysUntil, profileDisplayName } from "./state.js?v=9.48.10";
import { sadeYazi } from "./ui.js?v=9.48.10";

export const ilaclar = () => (state.shared.medicines || []).filter(m => m && !m.deleted);
export const tarihiGecti = (m) => Boolean(m.expiryDate) && daysUntil(m.expiryDate) < 0;

// Yazılan söz sadeYazi'den geçer: küçük harf, Türkçe harfler düz.
const SORUN = [
  [/\bgrip|soguk alg|nezle|usut|ustume soguk|hastalaniyor/, ["Ateş", "Baş ağrısı", "Burun", "Boğaz", "Kas"]],
  [/\bbas(im|imin|in)?\b.*(agri|catl|zonk)|migren|\bbas agri/, ["Baş ağrısı"]],
  [/\bates/, ["Ateş"]],
  [/bogaz|oksur|balgam|yutkun|ses(im)? kis/, ["Boğaz"]],
  [/\bburun|\bburn|sinus|sinuz|hapsur/, ["Burun"]],
  [/alerji|kasin|kurdesen|polen/, ["Alerji"]],
  [/\bmide|bulant|\bkus|eksime|eksiyor|reflu|\bgaz|hazim|sisk|ishal|kabiz|\bkarn/, ["Mide"]],
  [/\bkas\b|kaslar|\bkasim\b|eklem|\bbel(im|i)?\b|sirt|boyn|boyun|burk|tutul|incin|\bdiz|omz|omuz/, ["Kas"]],
  [/\byara(m|si|lar|li)?\b|yaralan|yanik|yandi|kesik|kesti|siyrik|bocek|sivrisinek|ari sok/, ["Yara"]],
  [/\bdis(im|imde|lerim)?\b|\badet|\bregl|sanci/, ["Baş ağrısı"]],
  [/vitamin|takviye/, ["Vitamin"]]
];
const ACIL = [
  [/zehirlen|fazla ilac|cok ilac|ilac yutt|deterjan|camasir suyu/, "Zehirlenme şüphesinde hemen 114'ü (Zehir Danışma) ara, durum ağırsa 112."],
  [/nefes al|nefes dar|gogs|gogus agri|bayil|suur|felc|konusam|havale|cok kan|durmayan kan|dudag.* sis|dil.* sis/, "Bu acil olabilir. İlaç arama, 112'yi ara."]
];
// Kutuya şikâyet yazılmamışsa etken maddesinden anlaşılır.
const ETKEN = [
  [/parasetamol|ibuprofen|naproksen|deksketoprofen|asetilsalisilik|metamizol|flurbiprofen/, ["Baş ağrısı", "Ateş", "Kas"]],
  [/diklofenak|etofenamat|tiyokolsikosid|tizanidin/, ["Kas"]],
  [/psodoefedrin|fenilefrin|oksimetazolin|ksilometazolin|xylometazolin|oxymetazolin/, ["Burun"]],
  [/setirizin|cetirizin|loratadin|feksofenadin|feniramin|difenhidramin|rupatadin/, ["Alerji"]],
  [/prazol|famotidin|aljinat|simetikon|domperidon|metoklopramid|loperamid|bizmut/, ["Mide"]],
  [/ambroksol|asetilsistein|guaifenesin|dekstrometorfan|butamirat|benzidamin/, ["Boğaz"]],
  [/fusidik|dekspantenol|povidon|klorheksidin|gumus sulfadiazin/, ["Yara"]],
  [/askorbik|kolekalsiferol|kobalamin|folik/, ["Vitamin"]]
];
const ANTIBIYOTIK = /amoksisilin|amoxicillin|klavulan|clavulan|azithro|clarithro|cefur|ciproflox|levoflox|doxycyc|augmentin|amoklavin|klamoks|largopen|zitromax|macrol|klacid|cipro\b|azitromisin|klaritromisin|sefuroksim|sefdinir|sefiksim|sefaleksin|siprofloksasin|levofloksasin|moksifloksasin|doksisiklin|metronidazol|sulbaktam|ampisilin|fosfomisin/;

const ESAD = { paracetamol: "parasetamol", asetaminofen: "parasetamol", acetaminophen: "parasetamol", aspirin: "asetilsalisilik asit", "c vitamini": "askorbik asit", "vitamin c": "askorbik asit", "d3 vitamini": "kolekalsiferol", "vitamin d3": "kolekalsiferol" };
export function etkenler(m) {
  return [...new Set(String(m.activeIngredient || "").split(/[+,;/&]|\bve\b/).map(x => {
    const s = sadeYazi(x).replace(/\b\d+\b|\b(mg|ml|mcg|g|iu|hidroklorur|hcl|sodyum|potasyum|trometamol|maleat|dihidroklorur|psodoefedrin hcl)\b/g, " ").replace(/\s+/g, " ").trim();
    return ESAD[s] || s;
  }).filter(s => s.length > 3))];
}
export const antibiyotikMi = (m) => ANTIBIYOTIK.test(sadeYazi(`${m.activeIngredient} ${m.name}`));
export function etiketler(m) {
  const yazili = (m.symptoms || []).filter(s => s && s !== "Genel"), e = `${sadeYazi(m.activeIngredient)} ${etkenler(m).join(" ")}`;
  return [...new Set([...yazili, ...ETKEN.filter(([k]) => k.test(e)).flatMap(([, l]) => l)])];
}
export function sikayetCoz(metin) {
  const s = sadeYazi(metin);
  return { etiket: s ? [...new Set(SORUN.filter(([k]) => k.test(s)).flatMap(([, l]) => l))] : [], acil: ACIL.find(([k]) => k.test(s))?.[1] || "" };
}

const marka = (m) => sadeYazi(m.name).split(" ")[0];
// Aynı maddeyi taşıyan farklı markalar: [{ etken, l: [kutular] }]
export function ayniEtken(l = ilaclar()) {
  const g = {};
  l.forEach(m => etkenler(m).forEach(e => (g[e] ||= []).push(m)));
  return Object.entries(g).filter(([, x]) => new Set(x.map(marka)).size > 1).map(([etken, x]) => ({ etken, l: x }));
}
const kullanilan = (kim) => ilaclar().filter(m => m.dozlar?.[kim] && m.dozlar[kim].son >= todayISO());

// Şikâyete uyanlar: en çok şikâyeti karşılayan önce, eşitse tarihi önce dolan önce.
export function evdeBul(metin, etiket = sikayetCoz(metin).etiket) {
  const s = sadeYazi(metin), hepsi = ilaclar();
  const puanli = hepsi.map(m => {
    const uyan = etiketler(m).filter(e => etiket.some(x => sadeYazi(e).includes(sadeYazi(x)) || sadeYazi(x).includes(sadeYazi(e))));
    const ad = s.length > 1 && [m.name, m.activeIngredient, m.notes, m.yer, ...(m.symptoms || [])].some(y => sadeYazi(y).includes(s));
    return { m, uyan, ad };
  }).filter(x => x.ad || x.uyan.length);
  const uygun = puanli.filter(x => !tarihiGecti(x.m) && (x.ad || !antibiyotikMi(x.m)))
    .sort((a, b) => b.ad - a.ad || b.uyan.length - a.uyan.length || (a.m.expiryDate || "9999").localeCompare(b.m.expiryDate || "9999"));
  const ben = kullanilan(state.config.profile || "alperen");
  return {
    uygun, gecmis: puanli.filter(x => tarihiGecti(x.m)).map(x => x.m), antibiyotik: puanli.filter(x => !x.ad && !tarihiGecti(x.m) && antibiyotikMi(x.m)).map(x => x.m),
    cift: ayniEtken(uygun.map(x => x.m)),
    aldigin: ben.filter(b => uygun.some(x => x.m.id !== b.id && etkenler(x.m).some(e => etkenler(b).includes(e))))
  };
}

// JARVIS'e giden satır: yalnız ad, yer ve uyduğu şikâyet.
export function eczaSozu(soru) {
  const { etiket, acil } = sikayetCoz(soru);
  if (acil) return acil;
  if (!etiket.length) return "";
  const { uygun, cift } = evdeBul(soru, etiket);
  return `${uygun.length ? uygun.slice(0, 6).map(({ m, uyan }) => `${m.name}${m.yer ? ` (yeri: ${m.yer})` : ""}${uyan.length ? `, dolapta "${uyan.join(", ")}" için yazılı` : ""}`).join("; ") : "bu şikâyete uyan kutu evde yok"}${cift.length ? `. Aynı etken maddeyi taşıyanlar birlikte alınmaz: ${cift.map(c => c.l.map(m => m.name).join(" ve ")).join("; ")}` : ""}. Doz söyleme, evde olmayan ilaç adı verme; prospektüse ve eczacıya yönlendir.`;
}

// ---- seyahat kesesi ----
const gunSay = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1;
export const siradakiGezi = () => (state.shared.trips || []).filter(t => t && !t.deleted && t.startDate && (t.endDate || t.startDate) >= todayISO()).sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
const KESE = [["Ağrı ve ateş", ["Baş ağrısı", "Ateş"]], ["Mide", ["Mide"]], ["Alerji", ["Alerji"]], ["Boğaz ve burun", ["Boğaz", "Burun"]], ["Yara ve yanık", ["Yara"]]];
export function seyahatKesesi(bas, son) {
  const doz = ["alperen", "zeynep"].flatMap(kim => ilaclar().filter(m => m.dozlar?.[kim] && !tarihiGecti(m)).map(m => {
    const d = m.dozlar[kim], b = d.bas > bas ? d.bas : bas, s = d.son < son ? d.son : son;
    return b > s ? null : { m, kim: profileDisplayName(kim), gun: gunSay(b, s), adet: gunSay(b, s) * d.saatler.length, saatler: d.saatler };
  }).filter(Boolean));
  const kucuk = KESE.map(([ad, e]) => ({ ad, m: evdeBul("", e).uygun.find(x => !x.m.expiryDate || x.m.expiryDate >= son)?.m || null }));
  return { gun: gunSay(bas, son), doz, kucuk };
}
