// Gezi rehberinin kaynakları: şehrin yeri ve havası, gezi sitesindeki yer listesi, haritada var mı kontrolü, fotoğraflar, Google Haritalar, gün batımı.
// Dışarıya yalnız yer adları gider; kişinin adı, biletleri ve kayıtları gönderilmez.
// Google'dan gelen puan, saat, yorum ve fotoğraf saklanmaz (kullanım kuralı); her açılışta canlı istenir, yalnız o an bellekte durur.
import { state } from "./state.js?v=8.90.1";
import { fetchWithTimeout, sadeYazi } from "./ui.js?v=8.90.1";
import { aramaGorsel } from "./internet.js?v=8.90.1";
import { metre } from "./yer.js?v=8.90.1";

const json = async (u, o = {}, ms = 9000) => { const r = await fetchWithTimeout(u, o, ms); if (!r.ok) throw Object.assign(new Error(String(r.status)), { kod: r.status }); return r.json(); };
const bekle = (ms) => new Promise(r => setTimeout(r, ms));
const wiki = (kok, p) => json(`https://${kok}/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", origin: "*", ...p })}`);
export const kelimeler = (s) => sadeYazi(s).split(" ").filter(w => w.length > 2 && !["the", "and", "der", "die", "das", "von", "del", "les", "des"].includes(w));
// İki ad aynı yer mi? Ekler ve sıra farkı önemsenmez.
export function benzer(a, b, oran = 0.6) {
  const x = kelimeler(a), m = ` ${sadeYazi(b)} `;
  return x.length > 0 && x.filter(w => m.includes(w.slice(0, Math.max(4, w.length - 2)))).length / x.length >= oran;
}

// ---- şehir ----
export async function sehirBul(ad) {
  const ara = (dil) => json(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(ad)}&count=1&language=${dil}&format=json`).then(j => j?.results?.[0]);
  const tr = await ara("tr");
  if (!tr) return null;
  const en = await json(`https://geocoding-api.open-meteo.com/v1/get?id=${tr.id}&language=en`).catch(() => null);
  return { ad: tr.name, en: en?.name || tr.name, ulke: tr.country || "", ulkeEn: en?.country || "", kod: tr.country_code || "", lat: tr.latitude, lng: tr.longitude, dilim: tr.timezone || "Europe/Istanbul" };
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
let sonSoru = 0;
export async function osmBul(ad, s) {
  const d = 0.35, ara = async (q) => {
    const kala = 1100 - (Date.now() - sonSoru); // sunucunun kuralı: saniyede en çok bir soru
    sonSoru = Date.now() + Math.max(0, kala);
    if (kala > 0) await bekle(kala);
    return json(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ format: "jsonv2", limit: "3", extratags: "1", namedetails: "1", bounded: "1", "accept-language": "tr,en", viewbox: `${s.lng - d},${s.lat + d},${s.lng + d},${s.lat - d}`, q })}`);
  };
  const x = (await ara(ad)).find(y => [y.name, ...Object.values(y.namedetails || {})].some(n => n && (benzer(ad, n, 0.5) || benzer(n, ad, 0.7))));
  return x ? { lat: Number(x.lat), lng: Number(x.lon), saatHam: x.extratags?.opening_hours || "", site: x.extratags?.website || "" } : null;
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
const nokta = (x) => (x.lat ? `${x.lat},${x.lng}` : x.ad);
export const haritaYer = (ad, sehir, pid) => `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${ad}, ${sehir}`, ...(pid ? { query_place_id: pid } : {}) })}`;
export const haritaYol = (a, b, mod = "transit", ara = []) => `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", ...(a ? { origin: nokta(a) } : {}), destination: nokta(b), travelmode: mod, ...(ara.length ? { waypoints: ara.map(nokta).join("|") } : {}) })}`;
export function gomuluHarita(l) {
  const k = encodeURIComponent(mapsKey()), n = (x) => encodeURIComponent(nokta(x));
  if (l.length < 2) return `https://www.google.com/maps/embed/v1/place?key=${k}&language=tr&q=${n(l[0])}`;
  return `https://www.google.com/maps/embed/v1/directions?key=${k}&language=tr&mode=walking&origin=${n(l[0])}&destination=${n(l.at(-1))}${l.length > 2 ? `&waypoints=${l.slice(1, -1).map(n).join("%7C")}` : ""}`;
}

// ---- fotoğraf ----
const RESIM = /^https:\/\/[^\s"'<>]+$/, KOTU = /\b(map|plan|logo|coat of arms|flag|locator|icon|seal|diagram|wappen|karte)\b|\.svg|\.pdf|\.tiff?$/i;
// Vikipedi ve ortak fotoğraf deposu: ünlü yerler ve yemekler için en doğru kaynak.
async function depodan(ad, sehir, n) {
  const j = await wiki("commons.wikimedia.org", { action: "query", generator: "search", gsrnamespace: "6", gsrlimit: "12", gsrsearch: `${ad} ${sehir} filetype:bitmap`, prop: "imageinfo", iiprop: "url|size|mime|extmetadata", iiextmetadatafilter: "Artist|LicenseShortName", iiurlwidth: "960" });
  return (j?.query?.pages || []).sort((a, b) => a.index - b.index).map(p => ({ t: p.title.replace(/^File:/, ""), i: p.imageinfo?.[0] })).filter(({ t, i }) => i?.thumburl && !KOTU.test(t) && benzer(ad, t, 0.6) && i.width >= 700 && i.width / i.height > 0.55)
    .slice(0, n).map(({ i }) => ({ u: i.thumburl, k: `${soy(i.extmetadata?.Artist?.value).slice(0, 40)}${i.extmetadata?.LicenseShortName?.value ? `, ${i.extmetadata.LicenseShortName.value}` : ""}`.replace(/^, /, ""), s: i.descriptionurl }));
}
async function ansiklopediden(ad, sehir) {
  const j = await wiki("en.wikipedia.org", { action: "query", generator: "search", gsrlimit: "3", gsrsearch: `${ad} ${sehir}`, prop: "pageimages|info", inprop: "url", piprop: "thumbnail", pithumbsize: "960" });
  const p = (j?.query?.pages || []).sort((a, b) => a.index - b.index).find(x => x.thumbnail?.source && !KOTU.test(x.thumbnail.source) && (benzer(ad, x.title) || benzer(x.title, ad, 0.8)));
  return p ? [{ u: p.thumbnail.source, k: "Vikipedi", s: p.fullurl }] : [];
}
// Webden gelen görselde açıklaması ya da adresi yerin adıyla tutan öne alınır.
async function webden(ad, sehir, ek, n) {
  const l = (await aramaGorsel(`${ad} ${sehir} ${ek}`)).filter(x => RESIM.test(x.url) && !KOTU.test(x.url.split("/").pop()));
  const puan = (x) => (benzer(ad, x.soz || "", 0.5) ? 2 : 0) + (benzer(ad, decodeURIComponent(x.url.replace(/%(?![0-9a-f]{2})/gi, "")), 0.5) ? 1 : 0);
  return l.map(x => ({ ...x, p: puan(x) })).sort((a, b) => b.p - a.p).filter((x, i) => x.p > 0 || i === 0).slice(0, n).map(x => ({ u: x.url, k: new URL(x.url).hostname.replace(/^www\./, "").slice(0, 40), ...(x.p ? {} : { belki: 1 }) }));
}
// tur: gor | ye | ic | tabak | semt
export async function fotoBul(ad, sehir, tur, n = 3) {
  const l = [], ekle = async (f) => { if (l.length >= n) return; try { (await f()).forEach(x => { if (l.length < n && RESIM.test(x.u) && !l.some(y => y.u === x.u)) l.push(x); }); } catch (e) { console.warn("Gezi fotoğrafı:", e?.message); } };
  const s = tur === "tabak" ? "" : sehir;
  if (tur === "tabak") await ekle(() => ansiklopediden(ad, "dish"));
  if (tur !== "ye" && tur !== "ic") await ekle(() => depodan(ad, s, n));
  if (tur === "gor" && !l.length) await ekle(() => ansiklopediden(ad, s));
  if (!l.length) await ekle(() => webden(ad, sehir, tur === "tabak" ? "food" : tur === "gor" || tur === "semt" ? "" : "restaurant interior", n));
  return l;
}
// Fotoğraflar telefona iner; yurt dışında internet yokken de açılır.
export async function fotoIndir(adresler) {
  if (!("caches" in window)) return 0;
  const d = await caches.open("arslanlife-gezi");
  let n = 0;
  for (const u of adresler) {
    try {
      if (!await d.match(u)) { const al = (mode) => fetch(u, { mode, referrerPolicy: "no-referrer" }), r = await al("cors").catch(() => al("no-cors")); if (r.ok || r.type === "opaque") await d.put(u, r); else continue; }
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
