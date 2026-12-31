// Takımların sıradaki futbol maçları. scripts/fikstur.py günde birkaç kez data/fikstur.json dosyasını yazar, telefon yalnız onu okur:
// ESPN bazı tarayıcıları geri çeviriyor, Google araması da kapalı olabiliyor. Bu dosya uygulamanın kendi adresinden gelir.
import { fetchWithTimeout } from "./ui.js?v=9.83.0";

const TAKIM = [
  [436, "Fenerbahçe", "fenerbahce|fener(?!li|ler)"], [432, "Galatasaray", "galatasaray|cimbom"], [1895, "Beşiktaş", "besiktas"], [997, "Trabzonspor", "trabzonspor"],
  [7914, "Başakşehir", "basaksehir"], [9078, "Alanyaspor", "alanyaspor"], [132335, "Amedspor", "amed ?(?:spor|sk|sfk)"], [7656, "Çaykur Rizespor", "rizespor"], [19267, "Erzurumspor", "erzurumspor"],
  [20729, "Eyüpspor", "eyupspor"], [20070, "Gaziantep FK", "gaziantep ?(?:fk|spor)"], [996, "Gençlerbirliği", "genclerbirligi"], [789, "Göztepe", "goztepe"], [6870, "Kasımpaşa", "kasimpasa"],
  [995, "Kocaelispor", "kocaelispor"], [7648, "Konyaspor", "konyaspor"], [11429, "Samsunspor", "samsunspor"], [132334, "Çorum FK", "corum ?(?:fk|spor)"], [465, "Türkiye Milli Takımı", "milli takim|milli mac|(?:turkiye|a milli)[a-z']* mac"]
].map(([id, ad, k]) => ({ id, ad, re: new RegExp(`(?:^|[^a-z])(?:${k})`) }));
const LIG = [[/Turkish Super Lig/i, "Süper Lig"], [/Turkish Cup/i, "Türkiye Kupası"], [/Turkish Super Cup/i, "Süper Kupa"], [/Champions League/i, "Şampiyonlar Ligi"], [/Europa League/i, "Avrupa Ligi"], [/Conference League/i, "Konferans Ligi"], [/Friendly/i, "Hazırlık maçı"]];
const SAKLA = "arslanlife_mac", TAZE = 3600000, TAKIMIM = "arslanlife_takim";

const duz = (s) => String(s || "").toLocaleLowerCase("tr-TR").replace(/[çğıöşüâî]/g, c => "cgiosuai"["çğıöşüâî".indexOf(c)]);
export const takimBul = (s) => { const t = duz(s); return TAKIM.filter(x => x.re.test(t)); };
// Sıradaki maç sorusu mu. JARVIS soruyu kendi sözüyle, bazen İngilizce yazar; takım adı geçiyorsa sorunun kalıbı aranmaz,
// yalnız fikstürün cevaplayamayacağı konular ayrılır: biten maç, başka dal, kadro ve transfer.
export function macSorusu(s) {
  const t = duz(s).replace(/\S+ (?:maci |mac )?degil/g, " "), ileri = /siradaki|sonraki|ilk mac|gelecek|yaklasan|ne zaman|hangi gun|saat kac|kacta|next|upcoming/.test(t);
  if (/basket|voley|euroleague|kadin|women|u-?19|transfer|kadro|sakat|teknik direktor|puan durumu|kacinci/.test(t)) return false;
  return /(?:^|[^a-z])mac|fikstur|derbi|raki[bp]|karsilas|musabaka|oyn[au]|program|takvim|match|fixture|(?:^|[^a-z])game|schedule/.test(t)
    && (ileri || !/skor|sonuc|kac kac|bitti|yendi|yenil|kazan|kaybet|score|result|(?:^|[^a-z])dun(?:ku)?(?:[^a-z]|$)/.test(t));
}

// Dosyada takım adları Türkçe harfsizdir; bilinen takım kendi adıyla yazılır.
const adi = ([id, ad]) => TAKIM.find(x => String(x.id) === String(id))?.ad || String(ad || "?");
export const maclariCoz = (l, simdi = Date.now()) => (Array.isArray(l) ? l : [])
  .map(m => ({ an: Date.parse(m.an), saatli: m.saatli !== false, ev: adi(m.ev), dep: adi(m.dep), lig: LIG.find(x => x[0].test(m.lig))?.[1] || m.lig, yer: m.yer || "" }))
  .filter(m => m.an > simdi - 2 * 3600000).sort((a, b) => a.an - b.an).slice(0, 8);
let dosya = null, dosyaTs = 0;
async function fikstur() {
  if (dosya && Date.now() - dosyaTs < TAZE) return dosya;
  try {
    const r = await fetchWithTimeout(`./data/fikstur.json?ts=${Math.floor(Date.now() / TAZE)}`, {}, 8000);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const d = await r.json();
    if (!d?.takim) throw new Error("boş dosya");
    dosya = d;
    dosyaTs = Date.now();
    try { localStorage.setItem(SAKLA, JSON.stringify(d)); } catch {}
  } catch (e) {
    console.warn("Fikstür:", e?.message);
    // Şebeke yoksa son okunan: geçen maçlar zaten elenir.
    if (!dosya) try { dosya = JSON.parse(localStorage.getItem(SAKLA) || "null"); } catch {}
    if (!dosya?.takim) { dosya = null; throw e; }
  }
  return dosya;
}
// Sorulan takım bu telefonda hatırlanır; sonraki konuşmada maçları JARVIS'in önünde hazır durur.
const takimim = () => { try { return JSON.parse(localStorage.getItem(TAKIMIM)) || []; } catch { return []; } };
const gunu = (m) => new Date(m.an).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric", weekday: "long" });
const saati = (m) => (m.saatli ? `saat ${new Date(m.an).toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" })}` : "saati henüz açıklanmadı");
const satir = (m) => `${gunu(m)}, ${saati(m)}: ${m.ev} - ${m.dep} (${m.lig}${m.yer ? `, ${m.yer}` : ""})`;

// Soruda tanınan bir takım varsa ve soru maçlarıyla ilgiliyse { metin, kaynak }, yoksa null.
async function yazdir(l) {
  const d = await fikstur(), s = l.map(t => ({ t, l: maclariCoz(d.takim[t.id]) })).filter(x => x.l.length);
  if (!s.length) return null;
  return { metin: s.map(x => `${x.t.ad} sıradaki maçlar, Türkiye saatiyle:\n${x.l.map(satir).join("\n")}`).join("\n\n"), kaynak: s.map(x => ({ ad: `${x.t.ad} fikstürü`, url: `https://www.espn.com/soccer/team/fixtures/_/id/${x.t.id}` })) };
}
export async function macCevabi(soru) {
  const l = takimBul(soru).slice(0, 2);
  if (!l.length || !macSorusu(soru)) return null;
  try { localStorage.setItem(TAKIMIM, JSON.stringify([...new Set([l[0].id, ...takimim()])].slice(0, 2))); } catch {}
  return yazdir(l);
}
// JARVIS'in bilgisine hazır konur: önce daha önce sorulan, sonra kişinin sözünde ya da hafızasında geçen takımlar.
export async function takimBilgisi(metinler) {
  const l = [...TAKIM.filter(t => takimim().includes(t.id)), ...metinler.flatMap(takimBul)].filter((t, i, a) => a.indexOf(t) === i).slice(0, 2);
  return l.length ? (await yazdir(l))?.metin || "" : "";
}

// Bir takımın sıradaki maçları (Gişe'nin maç bileti sayfası).
export const takimMaclari = async (id) => maclariCoz((await fikstur()).takim?.[id]);

// ---- maç akşamı: Fenerbahçe'nin maçı olan gün ev süslenir (js/ev-cizim.js macSusu) ----
// Fikstür dosyası başlayan maçı düşürebilir; o günün maçı bu telefonda ayrıca saklanır ki süs maç sürerken sönmesin.
const AKSAM = "arslanlife_mac_aksam", FB = 436, SAAT = 3600000;
let soruldu = 0, bugunku;
function fbSec(simdi) {
  const l = maclariCoz(dosya?.takim?.[FB], simdi).filter(m => m.saatli && new Date(m.an).toDateString() === new Date(simdi).toDateString());
  if (l[0]) { bugunku = l[0]; try { localStorage.setItem(AKSAM, JSON.stringify(l[0])); } catch {} }
  else if (bugunku === undefined) try { bugunku = JSON.parse(localStorage.getItem(AKSAM)); } catch { bugunku = null; }
  return bugunku;
}
// Süs maçtan üç saat önce, geç maçta 17.00'de başlar; maçın bitişine kadar durur. Saati açıklanmamış maç için süslenmez.
export function macAksami(simdi = Date.now(), hazir = () => {}) {
  if (simdi - soruldu > 3 * SAAT) { soruldu = simdi; fikstur().then(() => { if (macAksami()) hazir(); }).catch(() => {}); }
  const m = fbSec(simdi);
  if (!m?.an) return null;
  const bes = new Date(m.an).setHours(17, 0, 0, 0), bas = m.an > bes ? Math.min(m.an - 3 * SAAT, bes) : m.an - 3 * SAAT;
  if (simdi < bas || simdi > m.an + 2.25 * SAAT) return null;
  const evde = m.ev === "Fenerbahçe";
  return { durum: simdi < m.an ? "once" : "oyun", rakip: evde ? m.dep : m.ev, evde, lig: m.lig, saat: new Date(m.an).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) };
}

// Dalga 6: Yalnızca maç gününde Fenerbahçe Futbol, Erkek Basketbol ve Kadın Voleybol saat + kanal notları.
const FB_BRANS = [
  [String(FB), "⚽", [[/Süper Lig/i, "beIN Sports 1"], [/Türkiye Kupası|Süper Kupa/i, "ATV"], [/Şampiyonlar Ligi|Avrupa Ligi|Konferans Ligi/i, "TRT 1 / tabii"]]],
  ["fb_basket", "🏀", [[/EuroLeague/i, "S Sport"], [/Basketbol Süper Ligi|BSL|Türkiye Kupası/i, "beIN Sports 5"]]],
  ["fb_voleybol", "🏐", [[/Sultanlar Ligi|Kupa Voley|Voley Cup/i, "TRT Spor Yıldız"], [/CEV|Şampiyonlar Ligi/i, "TRT Spor"]]]
];
const FB_GUN_KEY = "arslanlife_fb_bugun";
const trGun = (ms) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
function fbBransSec(key, simdi) {
  const bugun = trGun(simdi);
  const l = maclariCoz(dosya?.takim?.[key], simdi).filter(m => m.saatli && trGun(m.an) === bugun);
  if (l[0]) {
    try {
      const k = JSON.parse(localStorage.getItem(FB_GUN_KEY) || "{}");
      k[key] = { g: bugun, m: l[0] };
      localStorage.setItem(FB_GUN_KEY, JSON.stringify(k));
    } catch {}
    return l[0];
  }
  try {
    const k = JSON.parse(localStorage.getItem(FB_GUN_KEY) || "{}")[key];
    if (k?.g === bugun && k.m?.an) return k.m;
  } catch {}
  return null;
}
export function fbBugunNotlari(simdi = Date.now(), hazir = () => {}) {
  if (simdi - soruldu > 3 * SAAT) { soruldu = simdi; fikstur().then(() => { if (fbBugunNotlari().length) hazir(); }).catch(() => {}); }
  const bugun = trGun(simdi), liste = [];
  for (const [key, ikon, kanallar] of FB_BRANS) {
    const m = fbBransSec(key, simdi);
    if (!m?.an || !m.saatli || trGun(m.an) !== bugun || simdi > m.an + 2.5 * SAAT) continue;
    const saat = new Date(m.an).toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" });
    const kanal = kanallar.find(([re]) => re.test(m.lig || ""))?.[1] || "";
    const fbEv = /fenerbah[çc]e/i.test(m.ev || "");
    const rakip = fbEv ? m.dep : m.ev;
    liste.push({ an: m.an, ikon, saat, kanal, rakip, lig: m.lig || "", metin: kanal ? `${saat} · ${kanal}` : saat });
  }
  return liste.sort((a, b) => a.an - b.an);
}
export const fbBugunNotu = (simdi = Date.now(), hazir = () => {}) => fbBugunNotlari(simdi, hazir)[0] || null;
