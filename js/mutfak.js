// Mutfak: haftalık yemek planı + ortak alışveriş listesi, dolap fotoğrafından öneri, menü fotoğrafından seçim.
// Tek yemek pişer, porsiyon kişiye göre değişir. Plan ortak kayıttadır (shared.yemekPlani), son değiştiren geçerlidir.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=8.42.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.42.0";
import { pushSharedToCloud } from "./firebase.js?v=8.42.0";
import { showToast, fotoKucult } from "./ui.js?v=8.42.0";
import { getProfileGoal, getPregnancyInfo, gunHedefi, ogunEkle, kutuyaKoy } from "./beslenme.js?v=8.42.0";
import { haftaMikro, mikroEksikleri, gidaUyari, katla } from "./mikro.js?v=8.42.0";
import { alisveriseEkle, alisverisDevret, AISLES } from "./liste.js?v=8.42.0";

let yenile = () => {};
export function registerMutfakHook(cb) { yenile = cb; }

const KISILER = ["alperen", "zeynep"];
const ben = () => (state.config?.profile === "zeynep" ? "zeynep" : "alperen");
const OGUNLER = { aksam: ["akşam"], ogleaksam: ["öğle", "akşam"], hepsi: ["kahvaltı", "öğle", "akşam"] };

let panel = "";            // "" | "plan" | "dolap" | "menu"
let busy = "";
let durum = "";
let planGun = 3, planOgun = "aksam", planNot = "";
let acikYemek = "";
let listeAcik = false;
const cikarilan = new Set();
let dolapFoto = [], dolap = null;
let menu = null;

export function mutfakPanel(p, ac = false) { panel = panel === p && !ac ? "" : p; durum = ""; yenile(); }
export function mutfakPlanAyar(alan, v) {
  if (alan === "gun") planGun = [3, 5, 7].includes(Number(v)) ? Number(v) : 3;
  if (alan === "ogun" && OGUNLER[v]) planOgun = v;
  if (alan === "not") { planNot = String(v || "").slice(0, 200); return; }
  yenile();
}
export function mutfakYemekAc(id) { acikYemek = acikYemek === id ? "" : id; yenile(); }
export function mutfakListeAc() { listeAcik = !listeAcik; cikarilan.clear(); if (listeAcik) alisverisDevret(); yenile(); }
export function mutfakMalzemeSec(k) { if (cikarilan.has(k)) cikarilan.delete(k); else cikarilan.add(k); yenile(); }

// ================= KİŞİ BİLGİSİ =================
// Eşin hedefi ve son öğünleri, bu telefonda zaten okunan eş profilinden gelir; oraya hiçbir şey yazılmaz.
function kisi(p) {
  const kendi = p === ben();
  const es = kendi ? null : (state.partnerBeslenme || {});
  const pg = kendi ? getProfileGoal() : getProfileGoal(p, es.profileGoal);
  const tur = pg.pregnant ? "gebe" : (pg.gender === "female" ? "kadin" : "erkek");
  const h = kendi ? gunHedefi(todayISO()) : (es.targets || (p === "zeynep" ? { kcal: 2100, protein: 95 } : { kcal: 2300, protein: 160 }));
  const hafta = haftaMikro(tur, kendi ? undefined : (es.days || {}));
  return { p, ad: profileDisplayName(p), tur, pg, kcal: h.kcal, protein: h.protein, eksik: hafta ? mikroEksikleri(hafta, tur).slice(0, 4) : [], hafta: pg.pregnant ? getPregnancyInfo(pg).weeks : 0 };
}

const GEBE_KURAL = "Zeynep hamile: çiğ/az pişmiş et, balık ve yumurta, pastörize olmayan ya da küflü peynir, soğuk şarküteri, füme ürün, ciğer, kılıç balığı, alkol YOK. Zeynep'e kalori kısıtlaması önerme.";
function kisiMetni() {
  return KISILER.map(p => {
    const k = kisi(p);
    const amac = k.tur === "gebe" ? `${k.hafta}. haftada hamile` : ({ cut: "yağ yakarken kasını korumak istiyor", bulk: "kas kazanmak istiyor" }[k.pg.goalType] || "kilosunu korumak istiyor");
    return `- ${k.ad}: ${amac}, günlük ${k.kcal} kcal, ${k.protein} g protein${k.eksik.length ? `, son günlerde az aldığı: ${k.eksik.join(", ")}` : ""}.`;
  }).join("\n") + (kisi("zeynep").tur === "gebe" ? `\n${GEBE_KURAL}` : "");
}

const KISI_ORNEK = `"alperen":{"porsiyon":"1,5 tabak","kcal":720,"protein":48,"karb":70,"yag":24},"zeynep":{"porsiyon":"1 tabak","kcal":520,"protein":32,"karb":55,"yag":18}`;
const YEMEK_ORNEK = `"ad":"Fırında somon ve bulgur","dk":35,"malzeme":[["Somon","400 g","Et & Şarküteri"],["Bulgur","200 g","Temel Gıda"]],${KISI_ORNEK},"neden":"Omega-3 ve D vitamini"`;

const say = (v, ust = 5000) => Math.max(0, Math.min(ust, Math.round(Number(String(v ?? "").replace(",", ".")) || 0)));
function porsiyonOku(h) {
  const o = { porsiyon: String(h?.porsiyon || "1 porsiyon").slice(0, 60), kcal: say(h?.kcal, 3000), protein: say(h?.protein, 250), carbs: say(h?.karb, 400), fat: say(h?.yag, 250) };
  return o.kcal ? o : null;
}
let sayac = 0;
function yemekOku(h, ek = {}) {
  const ad = String(h?.ad || "").trim().slice(0, 90);
  const kisiler = Object.fromEntries(KISILER.map(p => [p, porsiyonOku(h?.[p])]));
  if (!ad || !kisiler.alperen || !kisiler.zeynep) return null;
  const malzeme = (Array.isArray(h.malzeme) ? h.malzeme : []).map(m => {
    const [n, miktar, reyon] = Array.isArray(m) ? m : [m, "", ""];
    return { ad: String(n || "").trim().slice(0, 50), miktar: String(miktar || "").trim().slice(0, 30), reyon: AISLES.includes(reyon) ? reyon : "" };
  }).filter(m => m.ad).slice(0, 16);
  return { id: `y${Date.now()}${sayac++}`, ad, dk: say(h.dk, 300), malzeme, kisi: kisiler, neden: String(h.neden || "").slice(0, 120), ...ek };
}

// ================= HAFTALIK PLAN =================
export const getYemekPlani = () => (state.shared?.yemekPlani && Array.isArray(state.shared.yemekPlani.ogunler) ? state.shared.yemekPlani : null);
function planKaydet(plan) {
  state.shared.yemekPlani = { ...plan, updatedAt: Date.now() };
  saveLocal();
  pushSharedToCloud();
}
function gunEkle(iso, n) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const gunAdi = (iso) => iso === todayISO() ? "Bugün" : (iso === gunEkle(todayISO(), 1) ? "Yarın" : new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "short" }));
const hataMetni = (e) => (e?.message === "NO_KEY" ? "Ayarlar'dan Gemini anahtarı eklenmeli." : (e?.message || "bağlantı hatası"));

async function calistir(ad, metin, is) {
  if (busy) { showToast("Önceki iş sürüyor, birazdan tekrar dene."); return; }
  busy = ad;
  durum = metin;
  yenile();
  try {
    await is();
    durum = "";
  } catch (e) {
    console.warn("Mutfak:", e);
    durum = `Olmadı: ${hataMetni(e)} Tekrar deneyebilirsin.`;
  } finally {
    busy = "";
    yenile();
  }
}

export function planOlustur() {
  return calistir("plan", "Plan hazırlanıyor...", async () => {
    const gunSayisi = planGun, bas = todayISO();
    const saat = new Date().getHours();
    const yerler = [];
    for (let g = 0; g < gunSayisi; g++) OGUNLER[planOgun].forEach(o => {
      // Bugünün geçmiş öğünleri planlanmaz.
      if (g === 0 && ((o === "kahvaltı" && saat >= 11) || (o === "öğle" && saat >= 15) || (o === "akşam" && saat >= 22))) return;
      yerler.push({ iso: gunEkle(bas, g), ogun: o });
    });
    if (!yerler.length) yerler.push({ iso: gunEkle(bas, 1), ogun: "akşam" });
    const sonYenen = Object.keys(state.spor?.nutrition?.days || {}).sort().slice(-5).flatMap(k => (state.spor.nutrition.days[k].meals || []).map(m => m.name)).slice(-12);
    const ogunler = [];
    // Uzun plan parça parça istenir: tek uzun cevap yarıda kesilmesin.
    for (let i = 0; i < yerler.length; i += 7) {
      const parca = yerler.slice(i, i + 7);
      if (yerler.length > 7) { durum = `Plan hazırlanıyor... (${i + 1}-${i + parca.length} / ${yerler.length} öğün)`; yenile(); }
      const ham = await callGemini([{ text: `Türkiye'de yaşayan bir çift için ortak yemek planı yap. Tek yemek pişecek, porsiyonlar kişiye göre değişecek.
${kisiMetni()}
Planlanacak öğünler (sırasıyla):
${parca.map((y, n) => `${n + 1}) ${gunAdi(y.iso)} ${y.ogun}`).join("\n")}
Kurallar:
- Az aldıkları vitamin ve mineralleri plana yay. Haftada 2 kez balık, 2 kez baklagil hedefle.
- Hafta içi en çok 40 dakika süren, marketten kolay bulunan malzemeli Türk mutfağı ağırlıklı yemekler seç. Aynı malzemeyi birkaç öğünde kullan ki israf olmasın.
- Porsiyonu kişinin günlük hedefine göre ayarla: kahvaltı yaklaşık %25, öğle %30, akşam %35.
- Malzeme miktarlarını iki kişinin toplamı için yaz. Tuz, su, karabiber yazma. Reyon yalnız şunlardan biri: ${AISLES.join(", ")}.
${sonYenen.length ? `- Son günlerde yediler, tekrar etme: ${sonYenen.join(", ")}.\n` : ""}${ogunler.length ? `- Planda zaten var, tekrar etme: ${ogunler.map(o => o.ad).join(", ")}.\n` : ""}${planNot ? `- Çiftin notu (yemek tercihi olarak değerlendir): ${planNot}\n` : ""}SADECE şu JSON'u dön, sıra numarasıyla:
{"1":{${YEMEK_ORNEK}}}` }], true, { preferLite: true, maxOutputTokens: 650 * parca.length + 400 });
      const j = extractJsonObject(ham) || {};
      parca.forEach((y, n) => { const o = yemekOku(j[String(n + 1)], y); if (o) ogunler.push(o); });
    }
    if (!ogunler.length) throw new Error("Plan okunamadı.");
    const eski = getYemekPlani();
    planKaydet({ id: Date.now(), baslangic: bas, ekleyen: ben(), ogunler });
    cikarilan.clear();
    listeAcik = false;
    showToast(`📅 ${ogunler.length} öğünlük plan hazır${ogunler.length < yerler.length ? ` (${yerler.length - ogunler.length} öğün hesaplanamadı)` : ""}. İkinizin telefonunda da görünür.`, eski?.ogunler.length ? { undoLabel: "Eski planı geri al", onUndo: () => { planKaydet(eski); yenile(); } } : { type: "success", duration: 4200 });
  });
}

const planYemek = (id) => getYemekPlani()?.ogunler.find(o => o.id === id);

export function planDegistir(id) {
  const eski = planYemek(id);
  if (!eski) return;
  return calistir(id, "Yerine başka bir yemek bulunuyor...", async () => {
    const plan = getYemekPlani();
    const ham = await callGemini([{ text: `Bir çiftin ortak yemek planında "${eski.ad}" yerine ${eski.ogun} öğünü için BAŞKA bir yemek öner. En çok 40 dakika sürsün.
${kisiMetni()}
Planda olanlar, bunları önerme: ${plan.ogunler.map(o => o.ad).join(", ")}.
Malzeme miktarı iki kişi toplamı. Reyon yalnız: ${AISLES.join(", ")}.
SADECE şu JSON'u dön: {${YEMEK_ORNEK}}` }], true, { preferLite: true, maxOutputTokens: 900 });
    const yeni = yemekOku(extractJsonObject(ham), { iso: eski.iso, ogun: eski.ogun });
    if (!yeni) throw new Error("Öneri okunamadı.");
    // Bekleme sırasında eş planı değiştirmiş olabilir: güncel plan üzerinden yazılır.
    const guncel = getYemekPlani();
    if (!guncel?.ogunler.some(o => o.id === id)) return;
    planKaydet({ ...guncel, ogunler: guncel.ogunler.map(o => o.id === id ? yeni : o) });
    acikYemek = yeni.id;
  });
}

export function planCikar(id) {
  const plan = getYemekPlani();
  const i = plan ? plan.ogunler.findIndex(o => o.id === id) : -1;
  if (i < 0) return;
  const silinen = plan.ogunler[i];
  planKaydet({ ...plan, ogunler: plan.ogunler.filter(o => o.id !== id) });
  showToast(`${silinen.ad} plandan çıktı`, { undoLabel: "Geri Al", onUndo: () => {
    const p = getYemekPlani() || { id: Date.now(), baslangic: silinen.iso, ogunler: [] };
    const l = [...p.ogunler];
    l.splice(Math.min(i, l.length), 0, silinen);
    planKaydet({ ...p, ogunler: l });
    yenile();
  } });
  yenile();
}

export function tarifGetir(kaynak, id) {
  const y = kaynak === "dolap" ? dolap?.yemekler.find(o => o.id === id) : planYemek(id);
  if (!y || y.tarif) return;
  return calistir(id, "Tarif yazılıyor...", async () => {
    const ham = await callGemini([{ text: `"${y.ad}" için iki kişilik kısa tarif yaz. Malzemeler: ${y.malzeme.map(m => `${m.ad} ${m.miktar}`.trim()).join(", ")}.${kisi("zeynep").tur === "gebe" ? " Et, balık ve yumurta tam pişmeli; gerekiyorsa pişme derecesini yaz." : ""}
SADECE şu JSON'u dön, en çok 7 kısa adım: {"tarif":["Fırını 200 dereceye ısıt."]}` }], true, { preferLite: true, maxOutputTokens: 500 });
    const tarif = (extractJsonObject(ham)?.tarif || []).map(x => String(x || "").trim().slice(0, 240)).filter(Boolean).slice(0, 8);
    if (!tarif.length) throw new Error("Tarif okunamadı.");
    if (kaynak === "dolap") { y.tarif = tarif; return; }
    const plan = getYemekPlani();
    if (plan) planKaydet({ ...plan, ogunler: plan.ogunler.map(o => o.id === id ? { ...o, tarif } : o) });
  });
}

// Tarifin tek biçimi: plandaki, dolaptan çıkan ya da defterdeki yemek.
export function tarifBul(kaynak, id) {
  if (kaynak === "defter") { const t = tarifler().find(x => String(x.id) === String(id)); return t && { ad: t.ad, malzeme: t.malzeme, adimlar: t.yapilis || [] }; }
  const y = kaynak === "dolap" ? dolap?.yemekler.find(o => o.id === id) : planYemek(id);
  return y && { ad: y.ad, malzeme: y.malzeme.map(x => `${x.ad} ${x.miktar}`.trim()), adimlar: y.tarif || [] };
}

// ================= YEDİK =================
function ogunYap(y, p) {
  const k = y.kisi[p];
  return { name: y.ad, kcal: k.kcal, protein: k.protein, carbs: k.carbs, fat: k.fat, note: k.porsiyon, icerik: y.malzeme.map(m => m.ad).slice(0, 8), source: "plan" };
}
export function yemekYendi(kaynak, id, kim) {
  const y = kaynak === "dolap" ? dolap?.yemekler.find(o => o.id === id) : planYemek(id);
  if (!y) return;
  const b = ben(), es = partnerProfileId();
  const iso = todayISO();
  if (y.yendi?.[b]) { showToast("Bunu zaten günlüğüne ekledin."); return; }
  const isaret = { ...(y.yendi || {}), [b]: Date.now() };
  if (kim === "ikimiz" && !y.yendi?.[es]) { kutuyaKoy(es, iso, ogunYap(y, es)); isaret[es] = Date.now(); }
  if (kaynak === "dolap") y.yendi = isaret;
  else {
    const plan = getYemekPlani();
    planKaydet({ ...plan, ogunler: plan.ogunler.map(o => o.id === id ? { ...o, yendi: isaret } : o) });
  }
  ogunEkle(ogunYap(y, b), iso);
  if (kim === "ikimiz") showToast(`👫 ${y.ad} ikinizin günlüğüne eklendi, herkese kendi porsiyonuyla.`, { type: "success", duration: 3800 });
}

// ================= ALIŞVERİŞ =================
const TEMEL = /^(tuz|su|karabiber|sivi yag|zeytinyagi|pul biber|kimyon|nane|seker|un)$/;
// "300 g" + "200 g" = "500 g"; birimi farklı olanlar yan yana yazılır.
function miktarTopla(liste) {
  const top = new Map(), diger = [];
  liste.filter(Boolean).forEach(m => {
    const e = String(m).replace(/(\d),(\d)/g, "$1.$2").match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
    if (!e) { if (!diger.includes(m)) diger.push(m); return; }
    let n = parseFloat(e[1]), b = e[2].trim().toLocaleLowerCase("tr-TR");
    if (b === "kg") { n *= 1000; b = "g"; } else if (b === "gr" || b === "gram") b = "g"; else if (b === "l" || b === "litre" || b === "lt") { n *= 1000; b = "ml"; }
    top.set(b, (top.get(b) || 0) + n);
  });
  return [...[...top].map(([b, n]) => {
    const buyuk = n >= 1000 && (b === "g" || b === "ml");
    return `${(buyuk ? n / 1000 : Math.round(n * 10) / 10).toLocaleString("tr-TR")} ${buyuk ? (b === "g" ? "kg" : "L") : b}`.trim();
  }), ...diger].join(" + ");
}
export function planMalzemeleri(ogunler) {
  const harita = new Map();
  ogunler.forEach(o => o.malzeme.forEach(m => {
    const k = katla(m.ad).replace(/[^a-z ]/g, "").trim();
    if (!k) return;
    if (!harita.has(k)) harita.set(k, { k, ad: m.ad, reyon: m.reyon, miktar: [] });
    harita.get(k).miktar.push(m.miktar);
  }));
  const evde = (dolap?.gordum || []).map(katla);
  const listede = (state.shared?.alisveris?.[todayISO()] || []).filter(x => x && !x.deleted && !x.done).map(x => katla(x.text));
  return [...harita.values()].map(x => ({
    ...x, miktar: miktarTopla(x.miktar),
    durum: listede.some(l => l === x.k || l.startsWith(`${x.k} (`)) ? "listede" : (TEMEL.test(x.k) || evde.some(e => e === x.k || x.k.startsWith(`${e} `)) ? "evde" : "")
  })).sort((a, b) => AISLES.indexOf(a.reyon || "Diğer") - AISLES.indexOf(b.reyon || "Diğer"));
}
const kalanOgunler = () => (getYemekPlani()?.ogunler || []).filter(o => o.iso >= todayISO() && !o.yendi);
// Evde olan ya da listede bulunan kapalı başlar; dokununca durum tersine döner.
const alinacak = (m) => (m.durum ? cikarilan.has(m.k) : !cikarilan.has(m.k));

export function planListeyeEkle() {
  const secilen = planMalzemeleri(kalanOgunler()).filter(alinacak);
  if (!secilen.length) { showToast("Seçili malzeme yok."); return; }
  const n = alisveriseEkle(secilen.map(m => ({ text: m.miktar ? `${m.ad} (${m.miktar})` : m.ad, aisle: m.reyon })));
  listeAcik = false;
  cikarilan.clear();
  showToast(`🛒 ${n} malzeme ortak alışveriş listesine eklendi.`, { type: "success" });
  yenile();
}
export function dolapEksikEkle(id) {
  const y = dolap?.yemekler.find(o => o.id === id);
  const eksik = y?.malzeme.filter(m => !m.var) || [];
  if (!eksik.length) return;
  const n = alisveriseEkle(eksik.map(m => ({ text: m.miktar ? `${m.ad} (${m.miktar})` : m.ad, aisle: m.reyon })));
  showToast(n ? `🛒 ${n} eksik listeye eklendi.` : "Eksikler zaten listede.", { type: "success" });
}

// ================= FOTOĞRAF =================
const resim = (data) => ({ inlineData: { mimeType: "image/jpeg", data } });

export async function dolapFotoEkle(e) {
  const files = [...(e?.target?.files || [])];
  if (e?.target) e.target.value = "";
  for (const f of files.slice(0, 3 - dolapFoto.length)) {
    try { dolapFoto.push(await fotoKucult(f)); } catch (err) { showToast(err.message, { type: "error" }); }
  }
  yenile();
}
export function dolapTemizle() { dolapFoto = []; dolap = null; durum = ""; yenile(); }

export function dolapOner() {
  const elle = document.getElementById("dolapYazi")?.value.trim() || "";
  if (!dolapFoto.length && !elle) { showToast("Dolabın fotoğrafını çek ya da evde olanları yaz.", { type: "error" }); return; }
  return calistir("dolap", "Elindekilere bakıyorum...", async () => {
    const ham = await callGemini([{ text: `${dolapFoto.length ? "Fotoğraflar bir buzdolabı veya kiler. Görünen yiyecekleri say; emin olmadığını yazma. " : ""}${elle ? `Evde ayrıca var: ${elle}. ` : ""}Bunlarla ŞİMDİ yapılabilecek 3 farklı yemek öner. En az biri hiç eksik istemesin, diğerlerinde en çok 2 eksik olsun.
${kisiMetni()}
Malzeme miktarı iki kişi toplamı, son alan evde varsa true. Reyon yalnız: ${AISLES.join(", ")}. Çabuk bozulacak olanları önce kullan.
SADECE şu JSON'u dön: {"gordum":["yumurta","ıspanak"],"yemekler":[{"ad":"Ispanaklı omlet","dk":15,"malzeme":[["Yumurta","5 adet","Süt & Kahvaltılık",true],["Beyaz peynir","60 g","Süt & Kahvaltılık",false]],${KISI_ORNEK},"neden":"Folat ve kolin"}]}` }, ...dolapFoto.map(resim)], true, { preferLite: false, quick: true, maxOutputTokens: 2600 });
    const j = extractJsonObject(ham) || {};
    const yemekler = (Array.isArray(j.yemekler) ? j.yemekler : []).slice(0, 3).map(h => {
      const y = yemekOku(h);
      if (y) y.malzeme.forEach(m => { m.var = (h.malzeme || []).some(x => Array.isArray(x) && String(x[0]).trim().slice(0, 50) === m.ad && x[3] === true); });
      return y;
    }).filter(Boolean);
    if (!yemekler.length) throw new Error("Yiyecek seçemedim, daha yakından ve aydınlık çekmeyi dene.");
    dolap = { gordum: (Array.isArray(j.gordum) ? j.gordum : []).map(x => String(x).trim().slice(0, 40)).filter(Boolean).slice(0, 30), yemekler };
    dolapFoto = [];
  });
}
export function dolapPlanaKoy(id) {
  const y = dolap?.yemekler.find(o => o.id === id);
  if (!y) return;
  const plan = getYemekPlani() || { id: Date.now(), baslangic: todayISO(), ekleyen: ben(), ogunler: [] };
  if (plan.ogunler.some(o => o.id === id)) { showToast("Zaten planda."); return; }
  const ogun = new Date().getHours() < 15 ? "öğle" : "akşam";
  const yeni = { ...y, malzeme: y.malzeme.map(({ var: _v, ...m }) => m), iso: todayISO(), ogun };
  planKaydet({ ...plan, ogunler: [yeni, ...plan.ogunler] });
  showToast(`📅 ${y.ad} bugünün planına eklendi.`, { type: "success" });
  yenile();
}

export function menuFoto(e) {
  const files = [...(e?.target?.files || [])].slice(0, 3);
  if (e?.target) e.target.value = "";
  if (!files.length) return;
  return calistir("menu", "Menü okunuyor...", async () => {
    const foto = [];
    for (const f of files) foto.push(await fotoKucult(f, 1600));
    const ham = await callGemini([{ text: `Fotoğraflar bir restoran menüsü. YALNIZ menüde yazan yemeklerden seç, menüde olmayanı yazma. Her kişi için en iyi 2 seçim ve uzak durması gereken en çok 2 yemek söyle.
${kisiMetni()}
"soyle" alanına garsona söylenecek küçük değişikliği yaz (örn. "sos ayrı gelsin", "iyi pişmiş olsun"), yoksa boş bırak.
SADECE şu JSON'u dön: {"alperen":{"sec":[{"ad":"Izgara levrek","kcal":520,"protein":45,"karb":20,"yag":22,"neden":"Yüksek protein","soyle":"Pilav yerine salata"}],"kacin":[{"ad":"Kremalı makarna","neden":"Çok yağlı"}]},"zeynep":{"sec":[],"kacin":[]}}
Menü okunmuyorsa {"yok":true} dön.` }, ...foto.map(resim)], true, { preferLite: false, quick: true, maxOutputTokens: 2000 });
    const j = extractJsonObject(ham) || {};
    const oku = (h) => ({
      sec: (Array.isArray(h?.sec) ? h.sec : []).slice(0, 2).map(x => ({ ad: String(x.ad || "").trim().slice(0, 80), kcal: say(x.kcal, 3000), protein: say(x.protein, 250), carbs: say(x.karb, 400), fat: say(x.yag, 250), neden: String(x.neden || "").slice(0, 140), soyle: String(x.soyle || "").slice(0, 120) })).filter(x => x.ad),
      kacin: (Array.isArray(h?.kacin) ? h.kacin : []).slice(0, 2).map(x => ({ ad: String(x.ad || "").trim().slice(0, 80), neden: String(x.neden || "").slice(0, 120) })).filter(x => x.ad)
    });
    const sonuc = { alperen: oku(j.alperen), zeynep: oku(j.zeynep) };
    if (j.yok || (!sonuc.alperen.sec.length && !sonuc.zeynep.sec.length)) throw new Error("Menüyü okuyamadım, daha yakından çekmeyi dene.");
    menu = sonuc;
  });
}
export function menuYendi(p, i) {
  const x = menu?.[p]?.sec[i];
  if (!x || x.yendi) return;
  const meal = { name: x.ad, kcal: x.kcal, protein: x.protein, carbs: x.carbs, fat: x.fat, note: "Menüden seçildi, tahmin", source: "menu" };
  x.yendi = true;
  if (p === ben()) ogunEkle(meal, todayISO());
  else { kutuyaKoy(p, todayISO(), meal); showToast(`👫 ${x.ad}, ${profileDisplayName(p)} için gönderildi.`, { type: "success" }); yenile(); }
}

// ================= EKRAN =================
const chip = (acik, tik, ad) => `<div class="chip ${acik ? "active-cyan" : ""}" onclick="${tik}">${ad}</div>`;
const durumHtml = (ad) => (durum && (!busy || busy === ad || ad === "*") ? `<div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(167,139,250,0.14);font-size:12.5px;">${busy ? "⏳ " : ""}${escapeHtml(durum)}</div>` : "");
const riskHtml = (y) => {
  if (kisi("zeynep").tur !== "gebe") return "";
  const u = gidaUyari({ name: y.ad, icerik: (y.malzeme || []).map(m => m.ad) });
  return u ? `<div style="font-size:11.5px;color:#fcd34d;margin-top:3px;">⚠️ Zeynep için: ${u}</div>` : "";
};

function yemekDetay(y, kaynak) {
  const gun = kaynak === "plan" ? y.iso : todayISO();
  const b = ben(), es = partnerProfileId();
  return `<div style="font-size:12px;line-height:1.55;margin-top:6px;">
    ${[b, es].map(p => `<div><b>${profileDisplayName(p)}:</b> ${escapeHtml(y.kisi[p].porsiyon)}, ${y.kisi[p].kcal} kcal, ${y.kisi[p].protein} g protein</div>`).join("")}
    <div class="muted" style="margin-top:4px;">${y.malzeme.map(m => `${kaynak === "dolap" ? (m.var ? "✓ " : "🛒 ") : ""}${escapeHtml(m.ad)}${m.miktar ? ` ${escapeHtml(m.miktar)}` : ""}`).join(" • ")}</div>
    ${y.tarif ? `<ol style="margin:8px 0 0;padding-left:18px;">${y.tarif.map(t => `<li style="margin-bottom:3px;">${escapeHtml(t)}</li>`).join("")}</ol>` : ""}
    <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;">
      <button class="btn btn-xs btn-cyan" onclick="mutfakEller('${kaynak}','${y.id}')" ${busy ? "disabled" : ""}>👩‍🍳 Pişirelim</button>
      ${gun <= todayISO() && !y.yendi?.[b] ? `<button class="btn btn-xs btn-green" onclick="yemekYendi('${kaynak}','${y.id}','ikimiz')">👫 İkimiz de yedik</button>
      <button class="btn btn-xs btn-ghost" onclick="yemekYendi('${kaynak}','${y.id}','ben')">Yalnız ben</button>` : ""}
      ${y.tarif ? "" : `<button class="btn btn-xs btn-purple" onclick="tarifGetir('${kaynak}','${y.id}')" ${busy ? "disabled" : ""}>📖 Tarif</button>`}
      ${kaynak === "plan" ? `<button class="btn btn-xs btn-ghost" onclick="planDegistir('${y.id}')" ${busy ? "disabled" : ""}>🔄 Başkası olsun</button>
      <button class="btn btn-xs btn-ghost" onclick="planCikar('${y.id}')">✕ Çıkar</button>`
      : `<button class="btn btn-xs btn-ghost" onclick="dolapPlanaKoy('${y.id}')">📅 Bugüne planla</button>
      ${y.malzeme.some(m => !m.var) ? `<button class="btn btn-xs btn-ghost" onclick="dolapEksikEkle('${y.id}')">🛒 Eksikleri listeye</button>` : ""}`}
    </div>
    ${busy === y.id ? durumHtml(y.id) : ""}
  </div>`;
}
function yemekSatir(y, kaynak) {
  const acik = acikYemek === y.id;
  return `<div style="padding:8px 0;border-bottom:1px solid rgba(148,163,184,0.1);">
    <div onclick="mutfakYemekAc('${y.id}')" style="cursor:pointer;">
      <div class="row" style="gap:8px;"><span style="font-weight:600;font-size:13.5px;">${y.yendi ? "✅ " : ""}${escapeHtml(y.ad)}</span><span class="muted" style="font-size:11px;white-space:nowrap;">${y.ogun ? `${y.ogun} • ` : ""}${y.dk ? `${y.dk} dk` : ""} ${acik ? "▴" : "▾"}</span></div>
      ${y.neden ? `<div class="muted" style="font-size:11.5px;">${escapeHtml(y.neden)}</div>` : ""}
    </div>
    ${riskHtml(y)}
    ${acik ? yemekDetay(y, kaynak) : ""}
  </div>`;
}

function planHtml() {
  const plan = getYemekPlani();
  const gelecek = (plan?.ogunler || []).filter(o => o.iso >= todayISO());
  const gunler = [...new Set(gelecek.map(o => o.iso))].sort();
  const malz = listeAcik ? planMalzemeleri(kalanOgunler()) : [];
  return `
    ${gunler.map(iso => `<div style="margin-top:8px;"><div style="font-size:11.5px;font-weight:700;color:#93c5fd;">${gunAdi(iso)}</div>${gelecek.filter(o => o.iso === iso).map(o => yemekSatir(o, "plan")).join("")}</div>`).join("")}
    ${gelecek.length ? `<button class="btn btn-sm btn-cyan" style="width:100%;margin-top:10px;" onclick="mutfakListeAc()">${listeAcik ? "Malzemeleri kapat" : "🛒 Malzemeleri alışveriş listesine ekle"}</button>` : ""}
    ${listeAcik ? `<div class="section-box" style="margin-top:8px;padding:8px 10px;">
      <div class="muted" style="font-size:11.5px;margin-bottom:6px;">Evde olanın işaretini kaldır, kalanı eklensin.</div>
      ${malz.map(m => `<div onclick="mutfakMalzemeSec('${m.k}')" style="display:flex;gap:8px;align-items:center;padding:5px 0;cursor:pointer;font-size:12.5px;">
        <span style="opacity:${alinacak(m) ? 1 : 0.45};">${alinacak(m) ? "☑️" : "⬜"} ${escapeHtml(m.ad)} <span class="muted">${escapeHtml(m.miktar)}</span></span>
        ${m.durum ? `<span class="muted" style="font-size:10.5px;margin-left:auto;">${m.durum === "listede" ? "listede var" : "evde olabilir"}</span>` : ""}</div>`).join("")}
      <button class="btn btn-sm btn-green" style="width:100%;margin-top:8px;" onclick="planListeyeEkle()">${malz.filter(alinacak).length} malzemeyi listeye ekle</button>
    </div>` : ""}
    <div class="section-box" style="margin-top:10px;padding:10px;">
      <div style="font-weight:600;font-size:12.5px;margin-bottom:6px;">${gelecek.length ? "Yeni plan (eskisinin yerine geçer)" : "Kaç gün, hangi öğünler?"}</div>
      <div class="chip-row" style="margin-bottom:6px;">${[3, 5, 7].map(n => chip(planGun === n, `mutfakPlanAyar('gun',${n})`, `${n} gün`)).join("")}</div>
      <div class="chip-row" style="margin-bottom:6px;">${[["aksam", "Akşam"], ["ogleaksam", "Öğle + akşam"], ["hepsi", "Üç öğün"]].map(([k, ad]) => chip(planOgun === k, `mutfakPlanAyar('ogun','${k}')`, ad)).join("")}</div>
      <input id="planNot" type="text" value="${escapeHtml(planNot)}" placeholder="İsteğin varsa yaz: evde tavuk var, çarşamba dışarıdayız" oninput="mutfakPlanAyar('not', this.value)" style="margin-bottom:8px;" />
      <button class="btn btn-sm btn-purple" style="width:100%;" onclick="planOlustur()" ${busy ? "disabled" : ""}>✨ Planı hazırla</button>
    </div>
    ${durumHtml("plan")}`;
}

function dolapHtml() {
  return `
    ${dolap ? `${dolap.gordum.length ? `<div class="muted" style="font-size:11.5px;margin-bottom:4px;">Gördüklerim: ${escapeHtml(dolap.gordum.join(", "))}</div>` : ""}
      ${dolap.yemekler.map(y => yemekSatir(y, "dolap")).join("")}
      <button class="btn btn-xs btn-ghost" style="width:100%;margin-top:8px;" onclick="dolapTemizle()">Yeni fotoğrafla baştan</button>`
    : `<label class="btn btn-sm btn-cyan" style="width:100%;cursor:pointer;margin-bottom:8px;">📷 Dolabın fotoğrafını ekle (${dolapFoto.length}/3)
        <input type="file" accept="image/*" multiple style="display:none;" onchange="dolapFotoEkle(event)" ${busy || dolapFoto.length >= 3 ? "disabled" : ""} /></label>
      <input id="dolapYazi" type="text" placeholder="Görünmeyen ne var? örn. yumurta, bulgur, dondurulmuş somon" style="margin-bottom:8px;" />
      <button class="btn btn-sm btn-purple" style="width:100%;" onclick="dolapOner()" ${busy ? "disabled" : ""}>✨ Bunlarla ne pişer?</button>`}
    ${durumHtml("dolap")}`;
}

function menuHtml() {
  const sira = [ben(), partnerProfileId()];
  return `
    <label class="btn btn-sm btn-cyan" style="width:100%;cursor:pointer;">📷 ${menu ? "Başka menü çek" : "Menünün fotoğrafını çek (en çok 3 sayfa)"}
      <input type="file" accept="image/*" multiple style="display:none;" onchange="menuFoto(event)" ${busy ? "disabled" : ""} /></label>
    ${durumHtml("menu")}
    ${menu ? sira.map(p => `<div class="section-box" style="margin-top:8px;padding:9px 10px;">
      <div style="font-weight:700;font-size:13px;margin-bottom:4px;">${profileDisplayName(p)}</div>
      ${menu[p].sec.map((x, i) => `<div style="padding:6px 0;font-size:12.5px;line-height:1.45;">
        <div class="row" style="gap:8px;"><b>${i === 0 ? "🥇" : "🥈"} ${escapeHtml(x.ad)}</b><button class="btn btn-xs ${x.yendi ? "btn-ghost" : "btn-green"}" onclick="menuYendi('${p}',${i})" ${x.yendi ? "disabled" : ""}>${x.yendi ? "Eklendi" : "Yedi"}</button></div>
        <div class="muted" style="font-size:11.5px;">~${x.kcal} kcal, ${x.protein} g protein. ${escapeHtml(x.neden)}</div>
        ${x.soyle ? `<div style="font-size:11.5px;color:#93c5fd;">🗣️ ${escapeHtml(x.soyle)}</div>` : ""}
        ${p === "zeynep" ? riskHtml(x) : ""}</div>`).join("")}
      ${menu[p].kacin.length ? `<div style="font-size:11.5px;color:#fda4af;">Uzak dur: ${menu[p].kacin.map(x => `${escapeHtml(x.ad)}${x.neden ? ` (${escapeHtml(x.neden)})` : ""}`).join(", ")}</div>` : ""}
    </div>`).join("") : ""}`;
}

// Tarif defteri: shared.tarifler, JARVIS'e paylaşılan tariflerden dolar.
const tarifler = () => (state.shared.tarifler || []).filter(t => t && !t.deleted);
const tarifHtml = () => tarifler().map(t => `<details style="margin-top:8px;"><summary><b>${escapeHtml(t.ad)}</b>${t.porsiyon ? ` <span class="muted">${t.porsiyon} kişilik</span>` : ""}</summary>
  <ul style="padding-left:18px;margin:8px 0;">${t.malzeme.map(m => `<li>${escapeHtml(m)}</li>`).join("")}</ul>${t.yapilis.length ? `<ol style="padding-left:18px;margin:8px 0;line-height:1.5;">${t.yapilis.map(y => `<li>${escapeHtml(y)}</li>`).join("")}</ol>` : ""}
  <div style="display:flex;gap:6px;flex-wrap:wrap;">${t.yapilis.length ? `<button class="btn btn-xs btn-cyan" onclick="mutfakEller('defter','${t.id}')">👩‍🍳 Pişirelim</button>` : ""}<button class="btn btn-xs btn-cyan" onclick="tarifListeye(${t.id})">🛒 Malzemeleri listeye ekle</button>${t.link ? `<a class="btn btn-xs btn-ghost" target="_blank" rel="noopener" href="${escapeHtml(t.link)}">Kaynağı aç</a>` : ""}<button class="btn btn-xs btn-ghost" title="Sil" onclick="tarifSil(${t.id})">🗑️</button></div></details>`).join("");
export function tarifListeye(id) {
  const t = tarifler().find(x => x.id === id), n = t ? alisveriseEkle(t.malzeme.map(text => ({ text }))) : 0;
  saveLocal();
  pushSharedToCloud();
  showToast(n ? `🛒 ${n} malzeme listeye eklendi.` : "Hepsi zaten listede.", { type: "success" });
}
export function tarifSil(id) {
  const t = tarifler().find(x => x.id === id);
  if (!t) return;
  const yaz = (sil) => { t.deleted = sil; t.updatedAt = Date.now(); if (!tarifler().length) panel = ""; saveLocal(); pushSharedToCloud(); yenile(); };
  yaz(true);
  showToast(`"${t.ad}" silindi.`, { undoLabel: "Geri Al", onUndo: () => yaz(false) });
}

export function mutfakHtml() {
  const bugun = (getYemekPlani()?.ogunler || []).filter(o => o.iso === todayISO() && !o.yendi?.[ben()]);
  const dugme = (p, ad) => `<button class="btn btn-sm ${panel === p ? "btn-cyan" : "btn-ghost"}" style="flex:1;padding-left:4px;padding-right:4px;" onclick="mutfakPanel('${p}')">${ad}</button>`;
  return `<div class="card">
    <div style="font-weight:700;margin-bottom:8px;">👩‍🍳 Mutfak</div>
    <div style="display:flex;gap:6px;">${dugme("plan", "📅 Yemek planı")}${dugme("dolap", "🧊 Dolap")}${dugme("menu", "📖 Menü")}${tarifler().length ? dugme("tarif", "📒 Tarifler") : ""}</div>
    ${panel ? `<div style="margin-top:10px;">${panel === "plan" ? planHtml() : (panel === "dolap" ? dolapHtml() : panel === "tarif" ? tarifHtml() : menuHtml())}</div>`
    : `${bugun.length ? `<div style="margin-top:6px;">${bugun.map(o => yemekSatir(o, "plan")).join("")}</div>` : ""}${durumHtml("*")}`}
  </div>`;
}
