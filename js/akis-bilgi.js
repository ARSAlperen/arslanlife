// Akış'ın öğreten tarafı: her gün 15 kaynaklı bilgi kartı (Vikipedi), haberin arkasındaki bilgi, derinleşen konu; ayrıca okunan olayın yalnız yeni kısmı.
// Metin her zaman Vikipedi maddesinden gelir; Gemini yalnız konu seçer ve o metni kısaltır. Gemini yoksa kartlar maddenin girişiyle çıkar.
import { state } from "./state.js?v=8.72.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.72.0";
import { akisAlan, agirMi, kokler, ayniOlay } from "./akis-sayi.js?v=8.72.0";
import { sevdikleri, KONULAR } from "./akis-ilgi.js?v=8.72.0";

const DEPO = "arslanlife_akis_bilgi", YENI = "arslanlife_akis_yeni", GUNLUK = 15, GUN = 86400000;
const TUR = ["bilim", "tarih", "teknoloji", "ekonomi", "spor", "dunya", "turkiye", "ilginc"];
const kisa = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const oku = (k, y) => { try { return JSON.parse(localStorage.getItem(k)) || y; } catch { return y; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.warn("Akış bilgisi:", e); } };
const gunAdi = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const ben = () => state.config?.profile || "alperen";
const aiVar = () => Boolean(state.config?.geminiKey);
const sor = async (metin, n) => extractJsonObject(await callGemini([{ text: metin }], true, { maxOutputTokens: n, temperature: 0.5, quick: true }));

// Yapay zeka yokken sırayla kullanılan maddeler; her gün on tanesi.
const MADDE = ("bilim:Kara delik|Kuantum dolanıklığı|DNA|Ahtapot|Bal arısı|Mavi balina|Su ayısı|Kuzey ışıkları|Levha hareketleri|Büyük Patlama|Nötron yıldızı|Fotosentez|Bağışıklık sistemi|Plasebo|Penisilin|Mariana Çukuru|James Webb Uzay Teleskobu|Uluslararası Uzay İstasyonu|Voyager 1|Jüpiter|Titan (uydu)|Mantar|Mercan resifi|Kedi|Göç (kuş)|Uyku|Bellek|Epigenetik|Antibiyotik direnci|CRISPR|" +
  "tarih:Göbeklitepe|Çatalhöyük|Hititler|Kadeş Antlaşması|Antikythera düzeneği|İskenderiye Kütüphanesi|Pompeii|İpek Yolu|Piri Reis haritası|Ayasofya|Fatih Sultan Mehmed|Mimar Sinan|Evliya Çelebi|Galileo Galilei|Rosetta Taşı|Terracotta Ordusu|Machu Picchu|Efes|Nemrut Dağı|Troya|Matbaa|Sanayi Devrimi|Apollo 11|Berlin Duvarı|Lale Devri|" +
  "teknoloji:Alan Turing|Enigma (makine)|İnternet|Transistör|GPS|Yapay sinir ağı|Lityum iyon pil|Hipersonik uçuş|Rüzgâr tüneli|Jet motoru|Ada Lovelace|Kuantum bilgisayarı|Maglev|Fiber optik|Concorde|" +
  "ekonomi:Lale çılgınlığı|Büyük Buhran|Enflasyon|Bretton Woods sistemi|Merkez bankası|Bileşik faiz|Oyun teorisi|Batık maliyet|Altın standardı|Kapalıçarşı|" +
  "ilginc:Kahve|Çikolata|Satranç|Mona Lisa|Vincent van Gogh|Ludwig van Beethoven|Stanley Kubrick|Bermuda Şeytan Üçgeni|Voynich el yazması|Zeigarnik etkisi|Dunning-Kruger etkisi|Sinestezi|Placebo etkisi|Altın oran|Esperanto|" +
  "spor:Formula 1|Ayrton Senna|Maraton|Olimpiyat Oyunları|Naim Süleymanoğlu|dunya:İzlanda|Japonya|Antarktika|Singapur|Venedik|turkiye:Kapadokya|Pamukkale|Van Gölü|Tuz Gölü|Sümela Manastırı|Safranbolu|Ankara Kalesi").split("|").reduce((l, x) => { const m = x.match(/^([a-z]+):(.+)$/); l.push({ tur: m ? m[1] : l.at(-1).tur, ad: m ? m[2] : x }); return l; }, []);

export const bilgiKartlari = () => { const d = oku(DEPO, null); return [...diziKartlari(), ...(d?.kim === ben() ? d.kartlar : [])]; };

// ---- Vikipedi ----
const resimMi = (u) => u && !/\.svg/i.test(u);
async function maddeAl(adlar) {
  const out = new Map(), istek = async (ek) => {
    const r = await fetch(`https://tr.wikipedia.org/w/api.php?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", origin: "*", redirects: "1", prop: "extracts|pageimages|info", exintro: "1", explaintext: "1", exlimit: "20", piprop: "thumbnail", pithumbsize: "1000", inprop: "url", ...ek })}`);
    if (!r.ok) throw new Error(`Vikipedi ${r.status}`);
    return (await r.json()).query || {};
  };
  const kayit = (p) => ({ ad: p.title, metin: String(p.extract || "").replace(/\s*\([^)]{0,3}\)/g, "").trim(), gorsel: resimMi(p.thumbnail?.source) ? p.thumbnail.source : "", url: p.fullurl || "" });
  for (let i = 0; i < adlar.length; i += 20) {
    const l = adlar.slice(i, i + 20), q = await istek({ titles: l.join("|") }), yol = new Map([...(q.normalized || []), ...(q.redirects || [])].map(x => [x.from, x.to]));
    const sayfa = new Map((q.pages || []).filter(p => !p.missing).map(p => [p.title, p]));
    l.forEach(ad => { let s = ad; for (let k = 0; k < 3 && yol.has(s); k++) s = yol.get(s); const p = sayfa.get(s); if (p && String(p.extract || "").length > 220) out.set(ad, kayit(p)); });
  }
  // Tam adı tutmayan en çok altı madde aranarak bulunur; başlık ilgisizse alınmaz.
  await Promise.all(adlar.filter(ad => !out.has(ad)).slice(0, 6).map(async ad => {
    const p = ((await istek({ generator: "search", gsrsearch: ad, gsrlimit: "1", gsrnamespace: "0" })).pages || [])[0], a = kokler(ad), b = kokler(p?.title);
    if (p && String(p.extract || "").length > 220 && a.some(w => b.includes(w))) out.set(ad, kayit(p));
  }));
  return out;
}
async function tarihteBugun() {
  const d = new Date(), r = await fetch(`https://tr.wikipedia.org/api/rest_v1/feed/onthisday/events/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`);
  if (!r.ok) return [];
  return ((await r.json()).events || []).map(o => ({ o, p: (o.pages || []).find(p => resimMi(p.thumbnail?.source) && String(p.extract || "").length > 160) }))
    .filter(x => x.p && x.o.text?.length > 25 && !agirMi({ title: x.o.text, summary: "" })).sort((x, y) => y.p.extract.length - x.p.extract.length).slice(0, 12)
    .sort((x, y) => (x.o.year * 7) % 13 - (y.o.year * 7) % 13).slice(0, 3)
    .map(({ o, p }) => ({ tur: "tarih", bas: o.text.length < 80 ? `${o.year}: ${o.text}` : `${o.year} yılında bugün`, on: `${o.year} yılında bugün: ${o.text}`, m: { ad: p.titles?.normalized || p.title, metin: `${o.year} yılında bugün: ${o.text} ${p.extract}`, gorsel: p.originalimage?.width < 2400 ? p.originalimage.source : p.thumbnail.source, url: p.content_urls?.mobile?.page || "" } }));
}
// Zaman makinesi için: bugünün tarihinde, istenen yıla en yakın (1950 öncesi) beş olay, eskiden yeniye.
export async function eskiOlaylar(hedef) {
  const d = new Date(), r = await fetch(`https://tr.wikipedia.org/api/rest_v1/feed/onthisday/events/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`);
  if (!r.ok) throw new Error(`Vikipedi ${r.status}`);
  return ((await r.json()).events || []).filter(o => o.year > 1850 && o.year < 1950 && o.text?.length > 20).sort((x, y) => Math.abs(x.year - hedef) - Math.abs(y.year - hedef)).slice(0, 5).sort((x, y) => x.year - y.year)
    .map(o => { const p = (o.pages || []).find(q => String(q.extract || "").length > 80); return { yil: o.year, t: o.text, d: `${o.text} ${p?.extract || ""}`, url: p?.content_urls?.mobile?.page || "" }; });
}
const cumle = (m, n = 260) => { let o = ""; for (const c of m.replace(/\s+/g, " ").split(/(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ])/)) { if (o && o.length + c.length > n) break; o = `${o} ${c}`.trim(); } return kisa(o, n + 90); };

// ---- günün on beşi ----
async function planla(haberler, eskiler) {
  const sev = sevdikleri(6), h = haberler.filter(c => c.isNews && !agirMi(c)).slice(0, 26);
  const r = await sor(`Bir okur için bugün öğreneceği 12 bilgi konusu seç. Her konu Türkçe Vikipedi'de kendi maddesi OLAN gerçek bir başlık olmalı (ara alanına madde adını aynen yaz).
- 5 tanesi tip "haber": aşağıdaki haberlerden birinin arkasındaki kavramı, yeri, kişiyi ya da olayı öğretsin (asgari ücret haberine "Enflasyon" gibi). i: haberin sırası.
- 5 tanesi tip "konu": okurun sevdiği konulardan, seviyesine göre. başlangıç: temel ve şaşırtıcı; orta: az bilinen; ileri: uzmanlaşmış alt başlık. Seviye yükseldikçe derinleş, genel maddeyi tekrar seçme.
- 2 tanesi tip "surpriz": okurun hiç bakmadığı bir alandan, merak uyandıran.
SEVDİĞİ KONULAR: ${sev.length ? sev.map(k => `${k.ad} (${k.seviye})`).join(", ") : "henüz belli değil, çeşitli seç"}
SON GÜNLERDE ANLATILANLAR, tekrar etme: ${eskiler.slice(0, 45).join(", ") || "yok"}
HABERLER: ${JSON.stringify(h.map((c, i) => ({ i, b: kisa(c.title, 100) })))}
soru: karta başlık olacak merak uyandıran kısa soru ya da cümle (en çok 9 kelime). tur: ${TUR.join("|")}.
SADECE JSON: {"l":[{"tip":"haber","i":0,"konu":"","ara":"","soru":"","tur":""}]}`, 1800);
  return (Array.isArray(r?.l) ? r.l : []).filter(x => kisa(x?.ara, 80)).slice(0, 14).map(x => ({ tur: TUR.includes(x.tur) ? x.tur : "ilginc", ara: kisa(x.ara, 80), soru: kisa(x.soru, 100), haber: x.tip === "haber" ? h[x.i] : null, konu: x.tip === "konu" && KONULAR.includes(x.konu) ? x.konu : "", seviye: x.tip === "konu" ? sev.find(k => k.ad === x.konu)?.seviye || "" : "" }));
}
async function yazdir(l) {
  const r = await sor(`Aşağıdaki Vikipedi metinlerinden bilgi kartı yaz. YALNIZ verilen metindeki bilgiyi kullan; metinde olmayan tarih, rakam ya da iddia ekleme.
Her biri için: i, title (en çok 9 kelime, somut ve merak uyandıran, tık tuzağı değil; "soru" uygunsa onu kullan ama cevabı metinde olsun), summary (en şaşırtıcı bilgi, 1-2 cümle), deep (4-6 cümle, sade Türkçe, iyi bir öğretmen gibi; h varsa son cümle o habere bağlasın).
SADECE JSON: {"l":[{"i":0,"title":"","summary":"","deep":""}]}
${JSON.stringify(l.map((x, i) => ({ i, ad: x.m.ad, soru: x.soru || "", ...(x.haber ? { h: kisa(x.haber.title, 100) } : {}), ...(x.seviye ? { seviye: x.seviye } : {}), metin: kisa(x.m.metin, 1300) })))}`, 7000);
  return new Map((Array.isArray(r?.l) ? r.l : []).filter(y => y?.title && y.summary && y.deep).map(y => [y.i, y]));
}
export async function bilgiHazirla(haberler) {
  const gun = gunAdi(), d = oku(DEPO, null), eski = d?.kim === ben() ? d : { kartlar: [], anlatilan: [] };
  if (eski.gun === gun && (eski.ai || !aiVar() || eski.deneme >= 2)) return false;
  let plan = [];
  if (aiVar()) try { plan = await planla(haberler, eski.anlatilan || []); } catch (e) { console.warn("Akış bilgi planı:", e); }
  const tb = await tarihteBugun().catch(() => []), eksik = GUNLUK - tb.length - plan.length;
  if (eksik > 0) { const n = Math.floor(Date.now() / GUN) * 10; for (let i = 0; i < eksik; i++) { const m = MADDE[((n + i) * 37) % MADDE.length]; plan.push({ tur: m.tur, ara: m.ad, soru: "" }); } }
  const madde = await maddeAl([...new Set(plan.map(x => x.ara))]), gordu = new Set();
  const l = [...plan.map(x => ({ ...x, m: madde.get(x.ara) })), ...tb].filter(x => x.m && !gordu.has(x.m.ad) && gordu.add(x.m.ad));
  if (!l.length) return false;
  let y = new Map();
  if (aiVar()) try { for (let i = 0; i < l.length; i += 8) (await yazdir(l.slice(i, i + 8))).forEach((v, k) => y.set(i + k, v)); } catch (e) { console.warn("Akış bilgi yazımı:", e); }
  const t = Date.now(), yeni = l.map((x, i) => {
    const a = y.get(i);
    return { id: `bilgi-${gun}-${i}`, category: x.tur, tags: [], ...(x.konu ? { konu: x.konu } : {}), ...(x.seviye ? { seviye: x.seviye } : {}), ...(x.haber ? { haberId: x.haber.id, haberAd: kisa(x.haber.title, 100) } : {}), title: kisa(a?.title || x.bas || x.m.ad, 120), summary: kisa(a?.summary || x.on || cumle(x.m.metin), 340), deep: kisa(a?.deep || x.m.metin, 1300), highlights: [], source: `Vikipedi, ${x.m.ad}`, url: x.m.url, image: x.m.gorsel, publishedAt: t - i * 1000 };
  });
  const kalan = eski.gun === gun ? [] : eski.kartlar.filter(c => t - c.publishedAt < 3 * GUN);
  yaz(DEPO, { gun, kim: ben(), ai: y.size ? 1 : 0, deneme: (eski.gun === gun ? eski.deneme || 0 : 0) + 1, kartlar: [...yeni, ...kalan].slice(0, 45), anlatilan: [...l.map(x => x.m.ad), ...(eski.anlatilan || [])].slice(0, 120) });
  return true;
}

// İstek üzerine beş kart: konuyu yapay zekâ seçer, metin yine Vikipedi maddesinden gelir. Maddesi bulunamayan kart çıkmaz.
export async function konudanKart(konu, tur, olanlar) {
  const sev = sevdikleri(6).map(k => k.ad).join(", ");
  const r = await sor(`Bir okur ${konu ? `"${kisa(konu, 80)}" konusunda` : tur ? `"${tur}" türünde` : `sevdiği konularda (${sev || "çeşitli"})`} beş yeni şey öğrenmek istiyor. Birbirinden farklı açılardan 9 konu seç; her biri Türkçe Vikipedi'de kendi maddesi OLAN gerçek bir başlık olsun (ara alanına madde adını aynen yaz).
ZATEN OKUDUKLARI, tekrar etme: ${olanlar.map(x => kisa(x, 70)).join(" | ") || "yok"}
soru: merak uyandıran kısa başlık (en çok 9 kelime). tur: ${TUR.join("|")}.
SADECE JSON: {"l":[{"ara":"","soru":"","tur":""}]}`, 900);
  const plan = (Array.isArray(r?.l) ? r.l : []).filter(x => kisa(x?.ara, 80)).map(x => ({ ara: kisa(x.ara, 80), soru: kisa(x.soru, 100), tur: TUR.includes(x.tur) ? x.tur : "ilginc" }));
  if (!plan.length) return [];
  const madde = await maddeAl([...new Set(plan.map(x => x.ara))]), gordu = new Set(bilgiKartlari().map(c => String(c.source).replace("Vikipedi, ", "")));
  const l = plan.map(x => ({ ...x, m: madde.get(x.ara) })).filter(x => x.m && !gordu.has(x.m.ad) && gordu.add(x.m.ad)).slice(0, 5);
  if (!l.length) return [];
  const y = await yazdir(l).catch(() => new Map()), t = Date.now();
  return l.map((x, i) => { const a = y.get(i); return { id: `ai-${t}-${i}`, category: x.tur, customTopic: konu || null, tags: konu ? [konu.toLocaleLowerCase("tr-TR")] : [], title: kisa(a?.title || x.m.ad, 120), summary: kisa(a?.summary || cumle(x.m.metin), 340), deep: kisa(a?.deep || x.m.metin, 1300), highlights: [], source: `Vikipedi, ${x.m.ad}`, url: x.m.url, image: x.m.gorsel, publishedAt: t - i * 1000 }; });
}

// ---- beş günlük merak dizisi: en sevilen konuda, her gün bir öncekinin üstüne kurulan bir bölüm ----
const DIZI = "arslanlife_akis_dizi";
const gunFarki = (a) => Math.round((new Date(`${gunAdi()}T12:00:00`) - new Date(`${a}T12:00:00`)) / GUN);
export function diziKartlari() { const d = oku(DIZI, null); return d?.kim === ben() ? d.kartlar.slice(0, gunFarki(d.bas) + 1).map((c, i) => ({ ...c, publishedAt: new Date(`${d.bas}T07:00:00`).getTime() + i * GUN })) : []; }
export async function diziHazirla() {
  const d = oku(DIZI, null), eski = d?.kim === ben() ? d : null;
  if (!aiVar() || (eski && gunFarki(eski.bas) < 5) || oku(`${DIZI}_deneme`, "") === gunAdi()) return false;
  const gecmis = eski?.konular || [], konu = sevdikleri(8).map(k => k.ad).find(k => !gecmis.slice(0, 4).includes(k));
  if (!konu) return false;
  yaz(`${DIZI}_deneme`, gunAdi()); // günde bir deneme
  const r = await sor(`"${konu}" konusunu beş günde öğreten bir dizi planla. Her gün bir bölüm; her bölüm öncekinin üstüne kurulsun, son bölüm şaşırtıcı bir yere varsın.
ad: dizinin adı (en çok 5 kelime). Her bölüm: ara (Türkçe Vikipedi'de kendi maddesi OLAN gerçek başlık), soru (merak uyandıran başlık, en çok 9 kelime). Yedi bölüm yaz, ikisi yedek kalacak.
SADECE JSON: {"ad":"","l":[{"ara":"","soru":""}]}`, 900);
  const plan = (Array.isArray(r?.l) ? r.l : []).filter(x => kisa(x?.ara, 80)).map(x => ({ ara: kisa(x.ara, 80), soru: kisa(x.soru, 100) })), madde = await maddeAl([...new Set(plan.map(x => x.ara))]), gordu = new Set();
  const l = plan.map(x => ({ ...x, seviye: "", m: madde.get(x.ara) })).filter(x => x.m && !gordu.has(x.m.ad) && gordu.add(x.m.ad)).slice(0, 5);
  if (l.length < 5) return false;
  const y = await yazdir(l), bas = gunAdi(), ad = kisa(r.ad, 50) || konu;
  yaz(DIZI, { kim: ben(), bas, konu, konular: [konu, ...gecmis].slice(0, 12), kartlar: l.map((x, i) => ({ id: `dizi-${bas}-${i}`, category: "ilginc", tags: [], konu, dizi: { ad, n: i + 1 }, title: kisa(y.get(i)?.title || x.soru || x.m.ad, 120), summary: kisa(y.get(i)?.summary || cumle(x.m.metin), 340), deep: kisa(y.get(i)?.deep || x.m.metin, 1300), highlights: [], source: `Vikipedi, ${x.m.ad}`, url: x.m.url, image: x.m.gorsel })) });
  return true;
}

// ---- yalnız yeni kısmı: okunan olayın yeni haberi, bilinenin üstüne ne eklediğini söyler; yeni bir şey yoksa akışa girmez ----
let yeniler = null;
const yeniTum = () => (yeniler ||= oku(YENI, {}));
export const yeniKismi = (id) => yeniTum()[id] || null;
export async function yeniBul(haberler) {
  if (!aiVar()) return false;
  const a = akisAlan(), t = Date.now(), okunan = a.okunan.filter(x => t - x.ts < 8 * GUN).map(x => ({ ...x, kok: kokler(x.t) })), gordu = new Set(a.seenIds || []);
  const l = haberler.filter(c => c.isNews && !gordu.has(c.id) && !yeniTum()[c.id]).map(c => { const kok = kokler(c.title); return { c, o: okunan.filter(x => x.id !== c.id && x.ts < t && ayniOlay(x.kok, kok)).slice(0, 2) }; }).filter(x => x.o.length).slice(0, 10);
  if (!l.length) return false;
  const r = await sor(`Okur aşağıdaki olayların önceki haberini okudu. Her yeni haber için durum yaz:
"yeni": aynı olay ve yeni bir gelişme var (yeni: yalnız yeni olan, en çok 2 kısa cümle, metindeki bilgiyle). "ayni": aynı olay, yeni bilgi yok. "baska": başka bir olay. Emin değilsen "baska".
SADECE JSON: {"l":[{"n":0,"durum":"yeni","yeni":""}]}
${JSON.stringify(l.map((x, n) => ({ n, okudu: x.o.map(o => o.t), haber: `${x.c.title}. ${kisa(x.c.deep || x.c.summary, 600)}` })))}`, 1800);
  const ek = {};
  (Array.isArray(r?.l) ? r.l : []).forEach(y => {
    const x = l[y?.n];
    if (!x) return;
    ek[x.c.id] = y.durum === "yeni" && kisa(y.yeni, 300) ? { y: kisa(y.yeni, 300), e: kisa(x.o[0].t, 100) } : y.durum === "ayni" ? { ayni: 1 } : { baska: 1 };
  });
  yeniler = Object.fromEntries([...Object.entries(yeniTum()), ...Object.entries(ek)].slice(-200));
  yaz(YENI, yeniler);
  return Object.keys(ek).length > 0;
}
