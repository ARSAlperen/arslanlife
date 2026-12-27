// Gezi rehberinin kaynakları: şehrin yeri ve havası, gezi sitesindeki yer listesi, haritada var mı kontrolü, fotoğraflar, Google Haritalar, gün batımı.
// Dışarıya yalnız yer adları gider; kişinin adı, biletleri ve kayıtları gönderilmez.
// Google'dan gelen puan, saat, yorum ve fotoğraf saklanmaz (kullanım kuralı); her açılışta canlı istenir, yalnız o an bellekte durur.
import { state } from "./state.js?v=9.18.1";
import { fetchWithTimeout, sadeYazi } from "./ui.js?v=9.18.1";
import { aramaGorsel } from "./internet.js?v=9.18.1";
import { metre } from "./yer.js?v=9.18.1";

const json = async (u, o = {}, ms = 9000) => { const r = await fetchWithTimeout(u, o, ms); if (!r.ok) throw Object.assign(new Error(String(r.status)), { kod: r.status, bekle: Math.min(20, Number(r.headers.get("retry-after")) || 0) * 1000 }); return r.json(); };
const bekle = (ms) => new Promise(r => setTimeout(r, ms));
// Vikipedi ailesi arka arkaya gelen soruları sınırlar: sırayla sorulur, "çok istek" derse biraz beklenip yeniden denenir.
let wikiSira = Promise.resolve();
const wiki = (kok, p) => {
  const sor = async (kalan) => {
    try {
      const j = await json(`https://${kok}/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", origin: "*", ...p })}`);
      if (j?.error && !j.query) throw Object.assign(new Error(j.error.code), { kod: /busy|limit|lag/.test(j.error.code) ? 429 : 0 });
      return j;
    } catch (h) {
      if (h.kod !== 429 || !kalan) throw h;
      await bekle(h.bekle || 6000);
      return sor(kalan - 1);
    }
  };
  const r = wikiSira.then(() => sor(3));
  wikiSira = r.catch(() => {});
  return r;
};
export const kelimeler = (s) => sadeYazi(s).split(" ").filter(w => w.length > 2 && !["the", "and", "der", "die", "das", "von", "del", "les", "des"].includes(w));
// İki ad aynı yer mi? "Saray", "kilise" gibi genel sözler tek başına eşleşme saymaz; ekler ve sıra farkı önemsenmez.
const GENEL = new Set("schloss palace palazzo palais saray sarayi church kirche basilica basilika cathedral katedrali katedral dom duomo museum museo musee muze muzesi cami camii mosque medresesi manastiri monastery kloster abbey castle kale kalesi tower turm torre kule kulesi bridge kopru koprusu square platz piazza place meydani market markt mercato pazar pazari park garden garten street strasse restaurant restoran gasthaus osteria trattoria ristorante cafe kafe caffe kaffee kahvesi bar pub konagi saint san santa sankt old new great grand national".split(" "));
const ayirt = (s) => { const l = kelimeler(s), o = l.filter(w => !GENEL.has(w)); return o.length ? o : l; };
export function benzer(a, b, oran = 0.6) {
  const x = ayirt(a), m = ` ${sadeYazi(b)} `;
  return x.length > 0 && x.filter(w => m.includes(` ${w.slice(0, Math.max(4, w.length - 2))}`)).length / x.length >= oran;
}

// ---- şehir ----
const DIL = { TR: "tr", AT: "de", DE: "de", CH: "de", IT: "it", FR: "fr", BE: "fr", ES: "es", PT: "pt", NL: "nl", CZ: "cs", PL: "pl", HU: "hu", GR: "el", HR: "hr", RO: "ro", BG: "bg", RS: "sr", SE: "sv", NO: "no", DK: "da", FI: "fi", JP: "ja", RU: "ru", UA: "uk", MX: "es", AR: "es", BR: "pt" };
// kod: ülkenin iki harfli kodu; verilirse aynı adlı yerlerden o ülkedeki seçilir.
export async function sehirBul(ad, kod = "") {
  const ara = (dil) => json(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(ad)}&count=1&language=${dil}&format=json${kod ? `&countryCode=${kod}` : ""}`).then(j => j?.results?.[0]);
  const tr = await ara("tr");
  if (!tr) return null;
  const en = await json(`https://geocoding-api.open-meteo.com/v1/get?id=${tr.id}&language=en`).catch(() => null);
  // Fotoğraf ararken şehrin kendi dilindeki adı da gerekir: Wien, Bologna, Praha.
  const dil = DIL[tr.country_code] || "", kendi = dil && dil !== "tr" ? await json(`https://geocoding-api.open-meteo.com/v1/get?id=${tr.id}&language=${dil}`).catch(() => null) : null;
  return { ad: tr.name, en: en?.name || tr.name, dil, yerel: kendi?.name || "", ulke: tr.country || "", ulkeEn: en?.country || "", kod: tr.country_code || "", lat: tr.latitude, lng: tr.longitude, dilim: tr.timezone || "Europe/Istanbul" };
}
export async function gunHavasi(s, bas, son) {
  const j = await json(`https://api.open-meteo.com/v1/forecast?latitude=${s.lat}&longitude=${s.lng}&timezone=auto&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=16`), d = j?.daily || {};
  return Object.fromEntries((d.time || []).map((g, i) => [g, { max: Math.round(d.temperature_2m_max[i]), min: Math.round(d.temperature_2m_min[i]), yagis: d.precipitation_probability_max?.[i] ?? 0, kod: d.weather_code?.[i] ?? 0 }]).filter(([g, h]) => g >= bas && g <= son && Number.isFinite(h.max)));
}
// Gün batımı hesapla bulunur. Dönen: o şehrin saatiyle "19:45".
export function gunBatimi(iso, lat, lng, dilim) {
  const r = Math.PI / 180, an = Date.parse(`${iso}T12:00:00Z`), n = Math.floor(an / 86400000) - 10957 + 0.0008 - lng / 360;
  const M = (357.5291 + 0.98560028 * n) % 360, C = 1.9148 * Math.sin(M * r) + 0.02 * Math.sin(2 * M * r) + 0.0003 * Math.sin(3 * M * r), L = (M + C + 282.9372) % 360;
  const gecis = 2451545 + n + 0.0053 * Math.sin(M * r) - 0.0069 * Math.sin(2 * L * r), sd = Math.sin(L * r) * Math.sin(23.4397 * r), cw = (Math.sin(-0.833 * r) - Math.sin(lat * r) * sd) / (Math.cos(lat * r) * Math.cos(Math.asin(sd)));
  if (Math.abs(cw) > 1) return ""; // kutup gecesi ya da gündüzü
  const t = new Date((gecis + Math.acos(cw) / r / 360 - 2440587.5) * 86400000);
  return new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: dilim }).format(t);
}

// ---- Wikivoyage: gezginlerin yazdığı yer listesi; adı, konumu, saati ve fiyatı ayrı alanlarda durur ----
const TUR = { see: "gor", do: "gor", eat: "ye", drink: "ic" };
const soy = (s) => String(s || "").replace(/<ref[\s\S]*?<\/ref>|<[^>]+>/g, "").replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[\S+\s([^\]]*)\]/g, "$1").replace(/\{\{[^{}]*\}\}/g, "").replace(/'{2,}/g, "").replace(/\s+/g, " ").trim();
export function listeOku(metin) {
  const l = [];
  for (const m of String(metin).matchAll(/\{\{\s*(see|do|eat|drink|listing)\s*\|/gi)) {
    let i = m.index + 2, d = 1, k = 0, parca = "", alan = [];
    for (; i < metin.length && d > 0; i++) {
      const iki = metin.slice(i, i + 2);
      if (iki === "{{") { d++; parca += iki; i++; } else if (iki === "}}") { d--; if (d) parca += iki; i++; } else if (iki === "[[") { k++; parca += iki; i++; } else if (iki === "]]") { k--; parca += iki; i++; }
      else if (metin[i] === "|" && d === 1 && k <= 0) { alan.push(parca); parca = ""; } else parca += metin[i];
    }
    alan.push(parca);
    const o = Object.fromEntries(alan.slice(1).map(x => { const j = x.indexOf("="); return [x.slice(0, j).trim().toLowerCase(), soy(x.slice(j + 1))]; }).filter(([a]) => a)), tur = TUR[(m[1].toLowerCase() === "listing" ? o.type : m[1])?.toLowerCase()];
    if (tur && o.name) l.push({ tur, ad: o.name.slice(0, 90), lat: Number(o.lat) || 0, lng: Number(o.long) || 0, saat: (o.hours || "").slice(0, 160), fiyat: (o.price || "").slice(0, 100), ne: (o.content || "").slice(0, 170), site: /^https?:\/\//.test(o.url || "") ? o.url : "" });
  }
  return l;
}
export async function geziSitesi(s) {
  const ad = s.en, sayfa = (gen) => wiki("en.wikivoyage.org", { action: "query", prop: "revisions", rvprop: "content", rvslots: "main", ...gen });
  const oku = (j) => (j?.query?.pages || []).filter(p => !p.missing).map(p => ({ ad: p.title, m: p.revisions?.[0]?.slots?.main?.content || "" }));
  const ana = oku(await sayfa({ titles: ad, redirects: "1" })), alt = oku(await sayfa({ generator: "allpages", gapprefix: `${ana[0]?.ad || ad}/`, gaplimit: "20" }).catch(() => null));
  if (!ana.length) return null;
  const hepsi = [...ana, ...alt], liste = hepsi.flatMap(p => listeOku(p.m).map(x => ({ ...x, semt: p.ad.split("/")[1] || "" }))).filter((x, i, l) => l.findIndex(y => sadeYazi(y.ad) === sadeYazi(x.ad)) === i && (!x.lat || metre(x, s) < 60000));
  const bolum = (b) => soy((ana[0].m.match(new RegExp(`==\\s*${b}\\s*==([\\s\\S]*?)(?=\\n==[^=]|$)`, "i"))?.[1] || "").replace(/\{\{[\s\S]*?\}\}/g, "")).slice(0, 3500);
  return { liste, ulasim: `${bolum("Get in")}\n${bolum("Get around")}`.slice(0, 6000), guvenlik: bolum("Stay safe"), url: `https://en.wikivoyage.org/wiki/${encodeURIComponent(ana[0].ad.replace(/ /g, "_"))}` };
}

// ---- haritada var mı? ----
const GUN_TR = { Mo: "Pzt", Tu: "Sal", We: "Çar", Th: "Per", Fr: "Cum", Sa: "Cmt", Su: "Paz", PH: "resmî tatil", off: "kapalı", closed: "kapalı", Jan: "Oca", Feb: "Şub", Mar: "Mar", Apr: "Nis", May: "May", Jun: "Haz", Jul: "Tem", Aug: "Ağu", Sep: "Eyl", Oct: "Eki", Nov: "Kas", Dec: "Ara" };
const saatTr = (s) => String(s || "").replace(/\b[A-Za-z]{2,6}\b/g, w => GUN_TR[w] || w).replace(/,(?=\S)/g, ", ");
let sonSoru = 0;
export async function osmBul(ad, s) {
  const d = 0.35, ara = async (q) => {
    const kala = 1100 - (Date.now() - sonSoru); // sunucunun kuralı: saniyede en çok bir soru
    sonSoru = Date.now() + Math.max(0, kala);
    if (kala > 0) await bekle(kala);
    return json(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ format: "jsonv2", limit: "3", extratags: "1", namedetails: "1", bounded: "1", "accept-language": "tr,en", viewbox: `${s.lng - d},${s.lat + d},${s.lng + d},${s.lat - d}`, q })}`);
  };
  const x = (await ara(ad)).find(y => [y.name, ...Object.values(y.namedetails || {})].some(n => n && (benzer(ad, n, 0.5) || benzer(n, ad, 0.7))));
  return x ? { lat: Number(x.lat), lng: Number(x.lon), saatHam: saatTr(x.extratags?.opening_hours), site: x.extratags?.website || "" } : null;
}

// ---- Google Haritalar ----
export const mapsKey = () => (state.config.mapsKey || "").trim();
const gBellek = new Map();
const gKapali = {}; // servis başına: { t, neden }; aramanın hakkı bitince fotoğraf çalışmaya devam eder
const servis = (u) => (u.includes("/media") ? "foto" : u.includes("searchText") ? "ara" : u.includes("computeRoutes") ? "yol" : "yer");
export const googleDurum = () => Object.values(gKapali).find(x => Date.now() < x.t)?.neden || "";
async function gIste(u, o, alan) {
  if (!mapsKey()) throw new Error("anahtar yok");
  const s = servis(u);
  if (Date.now() < gKapali[s]?.t) throw new Error(gKapali[s].neden);
  const r = await fetchWithTimeout(u, { ...o, headers: { "Content-Type": "application/json", "X-Goog-Api-Key": mapsKey(), ...(alan ? { "X-Goog-FieldMask": alan } : {}) } }, 9000);
  if (r.ok) return r.json();
  if (r.status === 429) gKapali[s] = { t: Date.now() + 1800000, neden: "Google'ın bugünkü hakkı doldu, yarın yenilenir." };
  else if (r.status === 403) gKapali[s] = { t: Date.now() + 300000, neden: "Google anahtarı kabul etmedi. Üç servis açık mı, site sınırı doğru mu, bak." };
  throw new Error(gKapali[s]?.neden || `Google ${r.status}`);
}
// Ayarlar'da anahtar yazılınca bir kez denenir; yalnız kimlik istenir, bu sorgu ücretsizdir.
export async function googleDene() {
  Object.keys(gKapali).forEach(k => delete gKapali[k]);
  await gIste(`${GY}places:searchText`, { method: "POST", body: JSON.stringify({ textQuery: "Anıtkabir", pageSize: 1 }) }, "places.id");
}
const GY = "https://places.googleapis.com/v1/";
// Yeri bulur. Yalnız kimliği saklanabilir; konumu haritadan da gelmediyse en çok otuz gün tutulur.
export async function googleBul(ad, s) {
  const j = await gIste(`${GY}places:searchText`, { method: "POST", body: JSON.stringify({ textQuery: `${ad}, ${s.en}`, languageCode: "tr", pageSize: 1, locationBias: { circle: { center: { latitude: s.lat, longitude: s.lng }, radius: 25000 } } }) }, "places.id,places.displayName,places.location,places.businessStatus"), p = j?.places?.[0];
  const n = p?.displayName?.text || "";
  if (!p || !(benzer(ad, n, 0.4) || benzer(n, ad, 0.4)) || p.businessStatus === "CLOSED_PERMANENTLY" || !p.location || metre({ lat: p.location.latitude, lng: p.location.longitude }, s) > 60000) return null;
  return { pid: p.id, lat: p.location.latitude, lng: p.location.longitude };
}
export async function googleYer(pid) {
  if (gBellek.has(pid)) return gBellek.get(pid);
  const p = await gIste(`${GY}places/${encodeURIComponent(pid)}?languageCode=tr`, {}, "id,rating,userRatingCount,currentOpeningHours.openNow,regularOpeningHours.weekdayDescriptions,priceRange,photos,googleMapsUri,businessStatus");
  const y = { puan: p.rating || 0, oy: p.userRatingCount || 0, acik: p.currentOpeningHours?.openNow, saatler: p.regularOpeningHours?.weekdayDescriptions || [], para: p.priceRange ? [p.priceRange.startPrice?.units, p.priceRange.endPrice?.units].filter(Boolean).join(" - ") + ` ${p.priceRange.startPrice?.currencyCode || ""}` : "", foto: (p.photos || []).slice(0, 10).map(f => ({ ad: f.name, kim: f.authorAttributions?.[0]?.displayName || "" })), url: p.googleMapsUri || "" };
  gBellek.set(pid, y);
  return y;
}
export async function googleFoto(f) {
  if (gBellek.has(f.ad)) return gBellek.get(f.ad);
  const u = (await gIste(`${GY}${f.ad}/media?maxWidthPx=900&skipHttpRedirect=true`))?.photoUri || "";
  if (!/^https:\/\//.test(u)) throw new Error("fotoğraf yok");
  gBellek.set(f.ad, u);
  return u;
}
export const googleHazir = (k) => gBellek.get(k);
// Toplu taşımayla yol: hangi hat, hangi duraktan, kaç durak.
export async function googleYol(a, b, mod = "TRANSIT") {
  const n = (x) => ({ location: { latLng: { latitude: x.lat, longitude: x.lng } } }), k = `yol|${mod}|${a.lat},${a.lng}|${b.lat},${b.lng}`;
  if (gBellek.has(k)) return gBellek.get(k);
  const j = await gIste("https://routes.googleapis.com/directions/v2:computeRoutes", { method: "POST", body: JSON.stringify({ origin: n(a), destination: n(b), travelMode: mod, languageCode: "tr" }) }, "routes.localizedValues,routes.legs.steps.travelMode,routes.legs.steps.localizedValues,routes.legs.steps.transitDetails"), r = j?.routes?.[0];
  if (!r) throw new Error("Bu iki nokta arasında yol bulunamadı.");
  const y = { sure: r.localizedValues?.duration?.text || "", ucret: r.localizedValues?.transitFare?.text || "", adim: [] };
  (r.legs || []).flatMap(l => l.steps || []).forEach(s => {
    const t = s.transitDetails;
    if (t) y.adim.push({ hat: t.transitLine?.nameShort || t.transitLine?.name || "", tur: t.transitLine?.vehicle?.name?.text || "", bin: t.stopDetails?.departureStop?.name || "", in: t.stopDetails?.arrivalStop?.name || "", yon: t.headsign || "", say: t.stopCount || 0, renk: /^#[0-9a-f]{6}$/i.test(t.transitLine?.color || "") ? t.transitLine.color : "" });
    else if (y.adim.at(-1)?.yuru !== undefined) y.adim.at(-1).yuru += 1; else y.adim.push({ yuru: 1 });
  });
  gBellek.set(k, y);
  return y;
}
// Arabayla, o saatin trafiğine göre dakika.
export async function trafikliSure(a, b, an) {
  const n = (x) => ({ location: { latLng: { latitude: x.lat, longitude: x.lng } } });
  const j = await gIste("https://routes.googleapis.com/directions/v2:computeRoutes", { method: "POST", body: JSON.stringify({ origin: n(a), destination: n(b), travelMode: "DRIVE", routingPreference: "TRAFFIC_AWARE", departureTime: new Date(Math.max(Date.now() + 60000, an - 1800000)).toISOString() }) }, "routes.duration"), sn = parseInt(j?.routes?.[0]?.duration, 10);
  if (!(sn >= 0)) throw new Error("Bu iki nokta arasında yol bulunamadı.");
  return Math.ceil(sn / 60);
}
const nokta = (x) => (x.lat ? `${x.lat},${x.lng}` : x.ad);
export const haritaYer = (ad, sehir, pid) => `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${ad}, ${sehir}`, ...(pid ? { query_place_id: pid } : {}) })}`;
export const haritaYol = (a, b, mod = "transit", ara = []) => `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", ...(a ? { origin: nokta(a) } : {}), destination: nokta(b), travelmode: mod, ...(ara.length ? { waypoints: ara.map(nokta).join("|") } : {}) })}`;
export function gomuluHarita(l) {
  const k = encodeURIComponent(mapsKey()), n = (x) => encodeURIComponent(nokta(x));
  if (l.length < 2) return `https://www.google.com/maps/embed/v1/place?key=${k}&language=tr&q=${n(l[0])}`;
  return `https://www.google.com/maps/embed/v1/directions?key=${k}&language=tr&mode=walking&origin=${n(l[0])}&destination=${n(l.at(-1))}${l.length > 2 ? `&waypoints=${l.slice(1, -1).map(n).join("%7C")}` : ""}`;
}

// ---- fotoğraf ----
const RESIM = /^https:\/\/[^\s"'<>]+$/, KOTU = /(?:^|\D)(?:1[5-8]\d\d|19[0-6]\d)(?!\d)|\b(google art project|kitabe|kitabesi|plaque|inscription|sundial|postcard|painting|engraving|floor|organ|orgel|map|plan|logo|coat of arms|flag|locator|icon|seal|diagram|wappen|karte)\b|\.svg|\.pdf|\.tiff?$/i;
const sadeAdres = (u) => String(u).split("?")[0], dosya = (u) => decodeURIComponent(u.split("/").pop()).replace(/^\d+px-/, ""); // aynı fotoğraf iki kaynaktan gelirse bir kez
// Vikipedi: adın kendisi ya da yönlendirmesi doğru sayfaya götürür ("Stephansdom" gibi). Yerlerde sayfanın konumu şehrin içinde olmalı.
const SAYFA = { prop: "pageimages|info|coordinates", inprop: "url", piprop: "thumbnail", pithumbsize: "960", colimit: "20" };
const sayfaBellek = new Map(); // yer hem kontrol hem fotoğraf için sorulur, internete bir kez gidilir
function ansiklopediden(ad, s, yer) {
  const k = `${ad}|${s?.en}|${yer}`;
  if (!sayfaBellek.has(k)) sayfaBellek.set(k, sayfaBul(ad, s, yer).then(x => { if (!x) sayfaBellek.delete(k); return x; }));
  return sayfaBellek.get(k);
}
export const sayfaKonumu = async (ad, s) => (await ansiklopediden(ad, s, true))?.konum || null;
async function sayfaBul(ad, s, yer) {
  const uygun = (x) => {
    if (!x || x.missing || !x.thumbnail?.source || KOTU.test(decodeURIComponent(x.thumbnail.source).replace(/_/g, " "))) return false;
    if (!yer && /mutfa[ğg]ı|cuisine|küche|cucina|kuchyně|kuchnia|cocina|\blist of\b|listesi/i.test(x.title)) return false; // yemek adı mutfak sayfasına yönlenmiş, resmi o yemeğin değil
    const k = x.coordinates?.[0];
    return !yer || (k ? metre({ lat: k.lat, lng: k.lon }, s) < 60000 : false);
  };
  const al = (x, dil) => ({ f: [{ u: sadeAdres(x.thumbnail.source), k: "Vikipedi", s: x.fullurl }], ad: x.title, dil, konum: x.coordinates?.[0] ? { lat: x.coordinates[0].lat, lng: x.coordinates[0].lon } : null });
  for (const dil of new Set(["en", s?.dil].filter(Boolean))) {
    const t = await wiki(`${dil}.wikipedia.org`, { action: "query", titles: ad, redirects: "1", ...SAYFA }).catch(() => null), x = t?.query?.pages?.[0];
    if (uygun(x)) return al(x, dil);
    const a = await wiki(`${dil}.wikipedia.org`, { action: "query", generator: "search", gsrlimit: "4", gsrsearch: `${ad}${yer ? ` ${s.en}` : ""}`, ...SAYFA }).catch(() => null);
    const y = (a?.query?.pages || []).sort((p, q) => p.index - q.index).find(z => benzer(ad, z.title, 0.8) && uygun(z));
    if (y) return al(y, dil);
  }
  return null;
}
const BILGI = { prop: "imageinfo", iiprop: "url|size|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName", iiurlwidth: "960" };
// Dosya adında yerin adı geçmeyen, küçük ya da şerit gibi olan alınmaz.
const secFoto = (j, adlar) => (j?.query?.pages || []).sort((a, b) => (a.index || 0) - (b.index || 0)).map(p => ({ t: p.title.replace(/^[^:]+:/, ""), i: p.imageinfo?.[0] })).filter(({ t, i }) => i?.thumburl && !KOTU.test(t) && adlar.some(a => benzer(a, t, 0.8)) && i.width >= 700 && i.width / i.height > 0.55 && i.width / i.height < 2.6)
  .map(({ i }) => ({ u: sadeAdres(i.thumburl), k: `${soy(i.extmetadata?.Artist?.value).slice(0, 40)}${i.extmetadata?.LicenseShortName?.value ? `, ${i.extmetadata.LicenseShortName.value}` : ""}`.replace(/^, /, ""), s: i.descriptionurl }));
// Aynı yerin başka açıları: önce yerin kendi Vikipedi sayfasındaki fotoğraflar, yetmezse ortak depoda arama.
const sayfadan = async (x, ad) => secFoto(await wiki(`${x.dil}.wikipedia.org`, { action: "query", generator: "images", titles: x.ad, gimlimit: "50", ...BILGI }), [ad, x.ad]);
const depodan = async (ad, s) => secFoto(await wiki("commons.wikimedia.org", { action: "query", generator: "search", gsrnamespace: "6", gsrlimit: "20", gsrsearch: `${ad.replace(/,.*$/, "")}${s ? ` ${s.yerel || s.en}` : ""} filetype:bitmap`, ...BILGI }), [ad]);
// Webden gelen görselde açıklaması ya da adresi yerin adıyla tutan öne alınır.
async function webden(ad, sehir, ek, n) {
  const l = (await aramaGorsel(`${ad} ${sehir} ${ek}`)).filter(x => RESIM.test(x.url) && !KOTU.test(x.url.split("/").pop()));
  const puan = (x) => (benzer(ad, x.soz || "", 0.5) ? 2 : 0) + (benzer(ad, decodeURIComponent(x.url.replace(/%(?![0-9a-f]{2})/gi, "")), 0.5) ? 1 : 0);
  return l.map(x => ({ ...x, p: puan(x) })).sort((a, b) => b.p - a.p).filter((x, i) => x.p > 0 || i === 0).slice(0, n).map(x => ({ u: x.url, k: new URL(x.url).hostname.replace(/^www\./, "").slice(0, 40), ...(x.p ? {} : { belki: 1 }) }));
}
// s: şehir; tur: gor | ye | ic | tabak | arac | semt
// web: false ise yalnız ansiklopedi ve ortak depo; arama hakkı harcanmaz.
export async function fotoBul(ad, s, tur, n = 3, web = true) {
  let aksadi = false;
  const l = [], sehir = s?.en || "", ekle = async (f) => { if (l.length >= n) return; try { ((await f()) || []).forEach(x => { if (l.length < n && RESIM.test(x.u) && !l.some(y => dosya(y.u) === dosya(x.u))) l.push(x); }); } catch (e) { aksadi = true; console.warn("Gezi fotoğrafı:", e?.message); } };
  let x = null;
  if (["gor", "tabak", "semt"].includes(tur)) await ekle(async () => (x = await ansiklopediden(ad, s, tur === "gor"))?.f);
  if (x && tur !== "semt") await ekle(() => sayfadan(x, ad));
  if (["gor", "tabak", "arac"].includes(tur) && l.length < Math.min(2, n)) await ekle(() => depodan(ad, tur === "gor" ? s : null));
  if (!l.length && web) await ekle(() => webden(ad, sehir, { tabak: "food", ye: "restaurant", ic: "bar cafe" }[tur] || "", n));
  return l.length || !aksadi ? l : null; // null: bağlantı aksadı, sonra yeniden denenir
}
// Fotoğraflar telefona iner; yurt dışında internet yokken de açılır.
export async function fotoIndir(adresler) {
  if (!("caches" in window)) return 0;
  const d = await caches.open("arslanlife-gezi");
  let n = 0;
  for (const u of adresler) {
    try {
      if (!await d.match(u)) { const al = (mode) => fetch(u, { mode, referrerPolicy: "no-referrer" }), r = await Promise.race([al("cors").catch(() => al("no-cors")), bekle(15000).then(() => { throw new Error("yavaş"); })]); if (r.ok || r.type === "opaque") await d.put(u, r); else continue; }
      n++;
    } catch {}
  }
  return n;
}
export async function fotoTemizle(kalacak) {
  if (!("caches" in window)) return;
  const d = await caches.open("arslanlife-gezi"), k = new Set(kalacak);
  for (const r of await d.keys()) if (!k.has(r.url)) await d.delete(r);
}
