// Film bölümünün verisi: TMDB ve OMDb, kendi listemiz, ortak seanslar, zevk hesabı. Ekran çizmez; çizenler filmCiz() ile haberdar olur.
import { state, saveLocal, profileDisplayName, partnerProfileId, escapeHtml, todayISO, tirnakKod } from "./state.js?v=9.48.10";
import { haberKonuMu } from "./suzgec.js?v=9.48.10";
import { pushPersonalToCloud, profilHazir, pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { showToast, fetchWithTimeout } from "./ui.js?v=9.48.10";
import { eseBildir } from "./jarvis-beyin.js?v=9.48.10";
import { ayniFilm, tmdbVar, filmTur, filmKod, izlemeler, platformAdi, normTitle, PLATFORMLAR, UCRETSIZ } from "./film-ortak.js?v=9.48.10";

// ---------- düğmeler: ekrandaki her film düğmesi flm('ad', …) çağırır, işler buraya yazılır ----------
export const IS = {};
export const filmIs = (o) => Object.assign(IS, o);
export function flm(ad, ...a) {
  if (!IS[ad]) { console.warn("Film düğmesi bulunamadı:", ad); return undefined; }
  return IS[ad](...a.map(x => (typeof x === "string" ? decodeURIComponent(x) : x)));
}
export const cagir = (ad, ...a) => `flm('${ad}'${a.map(x => (typeof x === "number" || typeof x === "boolean" ? `,${x}` : `,'${tirnakKod(String(x ?? ""))}'`)).join("")})`;
export const tik = (ad, ...a) => `onclick="${cagir(ad, ...a)}"`;
let cizen = () => {};
export const filmCizHook = (f) => { cizen = f; };
export const filmCiz = () => cizen();

// ---------- kişiler, kayıt ----------
export const ben = () => state.config.profile || "alperen";
export const es = () => partnerProfileId(ben());
export const adi = (kim) => profileDisplayName(kim);
export const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
export const filmler = () => canli(state.films);
export const esFilmler = () => canli(state.partnerFilms);
export const uygun = (x) => !haberKonuMu(`${x.title || x.name || ""}. ${x.original_title || x.original_name || x.originalTitle || ""}. ${x.overview || ""}`);
export function filmAyar() {
  const p = state.filmPrefs && typeof state.filmPrefs === "object" ? state.filmPrefs : (state.filmPrefs = {});
  for (const k of ["ownedPlatforms", "lastRecs", "recHistory", "disliked", "islenen", "gordum", "yollar", "puansizGec"]) if (!Array.isArray(p[k])) p[k] = [];
  if (!p.haber || typeof p.haber !== "object") p.haber = {};
  p.lastRecTitle ||= "";
  if (!Array.isArray(state.shared.filmShares)) state.shared.filmShares = [];
  if (!Array.isArray(state.shared.filmOrtak)) state.shared.filmOrtak = [];
  return p;
}
export function kaydet() { saveLocal(); pushPersonalToCloud(); }
export function ortakKaydet() { saveLocal(); pushSharedToCloud(true); }
export const ortaklar = (tur) => canli(state.shared.filmOrtak).filter(x => x.tur === tur);
export const ortakBul = (id) => canli(state.shared.filmOrtak).find(x => x.id === id);
let sonId = 0;
export const yeniId = () => (sonId = Math.max(Date.now(), sonId + 1));
export function ortakYaz(kayit, yeni = {}) {
  filmAyar();
  Object.assign(kayit, yeni, { updatedAt: Date.now() });
  if (!state.shared.filmOrtak.includes(kayit)) state.shared.filmOrtak.unshift(kayit);
  ortakKaydet();
  return kayit;
}
export const benimYaz = (kayit, yeni) => ortakYaz(kayit, { kisi: { ...(kayit.kisi || {}), [ben()]: { ...(kayit.kisi?.[ben()] || {}), ...yeni, t: Date.now() } } });

// ---------- ekrandaki yapımlar: düğmeler uzun kayıt taşımaz, kısa anahtar taşır ----------
const ekranda = new Map();
export const anahtar = (f) => { const k = `${filmTur(f)}-${f.id || normTitle(f.title)}`; ekranda.set(k, f); return k; };
// Listemizdeki kayıt varsa o, yoksa ekranda gösterilen hâli.
export const filmAl = (k) => { const x = ekranda.get(k), [t, id] = [k.slice(0, k.indexOf("-")), k.slice(k.indexOf("-") + 1)]; return filmler().find(f => filmTur(f) === t && String(f.id) === id) || (x && filmBul(x)) || x || null; };

// ---------- yazı ----------
export const sureYaz = (d) => (d >= 60 ? `${Math.floor(d / 60)} saat${d % 60 ? ` ${d % 60} dakika` : ""}` : `${d} dakika`);
export const saatYaz = (ts) => new Date(ts).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
export const gunYaz = (iso, o = { day: "numeric", month: "long" }) => new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", o);
export const puanSayi = (n) => String(Number(n) || 0).replace(".", ",");
export const yildizlar = (n) => { const t = Math.floor(n), y = n % 1 >= 0.5; return `<span class="fv-yildiz" aria-label="${puanSayi(n)} yıldız">${"★".repeat(t)}${y ? "½" : ""}<s>${"★".repeat(5 - t - (y ? 1 : 0))}</s></span>`; };
const sayiMi = (x) => /\d/.test(String(x || ""));
// Dış puanlar kendi simgeleriyle görünür. Domates 60 ve üstünde kırmızı, altında yeşil lekedir; yapay zekânın tahmini "?" ile ayrılır.
const PUAN_SIMGE = { imdb: ["imdb.png", "IMDb"], taze: ["taze.svg", "Rotten Tomatoes"], curuk: ["curuk.svg", "Rotten Tomatoes"], mc: ["metacritic.svg", "Metacritic"], seyirci: ["seyirci.svg", "Rotten Tomatoes seyirci"], az: ["seyirci-dusuk.svg", "Rotten Tomatoes seyirci"], lb: ["letterboxd.svg", "Letterboxd"], tmdb: ["tmdb.svg", "TMDB"] };
const puanSimge = (k) => `<img class="ps ${k}" src="icons/puan/${PUAN_SIMGE[k][0]}" alt="${PUAN_SIMGE[k][1]}" />`;
const rtSimge = (r) => (sayiMi(r) && parseInt(String(r).replace(/\D/g, ""), 10) < 60 ? "curuk" : "taze");
const puanYaz = (x) => `${String(x).replace(".", ",").replace(/[%~]/g, "")}${String(x).startsWith("~") ? "?" : ""}`;
export function disPuan(f) {
  const i = f.imdbScore || f.imdbEst, r = f.rtScore || f.rtEst, l = [];
  if (sayiMi(i)) l.push(`<span>${puanSimge("imdb")}${escapeHtml(puanYaz(i))}</span>`);
  if (sayiMi(r)) l.push(`<span>${puanSimge(rtSimge(r))}%${escapeHtml(puanYaz(r))}</span>`);
  if (!l.length && parseFloat(f.vote) > 0) l.push(`<span>${puanSimge("tmdb")}${escapeHtml(puanYaz(f.vote))}</span>`);
  return l.length ? `<span class="dp">${l.join("")}</span>` : "";
}
export function disPuanLink(f) {
  const ad = `${f.originalTitle || f.title}${f.year ? ` ${f.year}` : ""}`, i = f.imdbScore || f.imdbEst, r = f.rtScore || f.rtEst, yok = `<em>–</em>`, tv = filmTur(f) === "tv", ek = (k, v, u) => (sayiMi(v) ? `<a href="${u}" target="_blank" rel="noopener">${puanSimge(k)}${v}</a>` : "");
  const imdb = f.imdbId ? `https://www.imdb.com/title/${encodeURIComponent(f.imdbId)}/` : `https://www.imdb.com/find/?q=${encodeURIComponent(ad)}`;
  const rt = `https://www.rottentomatoes.com/search?search=${encodeURIComponent(f.originalTitle || f.title)}`;
  return `<div class="fv-puan"><a href="${imdb}" target="_blank" rel="noopener">${puanSimge("imdb")}${sayiMi(i) ? escapeHtml(puanYaz(i)) : yok}</a><a href="${rt}" target="_blank" rel="noopener">${puanSimge(rtSimge(r))}${sayiMi(r) ? `%${escapeHtml(puanYaz(r))}` : yok}</a>${ek(parseInt(f.rtSeyirci, 10) < 60 ? "az" : "seyirci", f.rtSeyirci ? `%${Number(f.rtSeyirci)}` : "", rt)}${ek("lb", f.letterboxd ? puanYaz(Number(f.letterboxd)) : "", `https://letterboxd.com/tmdb/${Number(f.id) || 0}`)}${ek("mc", Number(f.metascore) || "", `https://www.metacritic.com/search/${encodeURIComponent(f.originalTitle || f.title)}/?category=${tv ? 1 : 2}`)}</div>${f.awardBadge ? `<div class="fv-odul">🏆 ${String(f.awardBadge).split("|").map(x => escapeHtml(x.replace("🏆", "").trim())).join(" · ")}</div>` : ""}`;
}
const AFIS_RENK = [["#b45309", "#1c1917"], ["#4338ca", "#be185d"], ["#0f766e", "#164e63"], ["#991b1b", "#111827"], ["#0369a1", "#0f172a"], ["#6d28d9", "#1e1b4b"]];
export const afisRenk = (t) => { let h = 0; for (const c of String(t || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `linear-gradient(160deg,${AFIS_RENK[h % 6].join(",")})`; };
export const buyukAfis = (u, w) => String(u || "").replace(/\/t\/p\/w\d+\//, `/t/p/${w}/`);
// Afiş yoksa ya da yüklenmezse altındaki renk ve ad görünür.
export const afisIc = (f, w = "w342") => `<b>${escapeHtml(f.title)}</b>${f.poster ? `<img src="${escapeHtml(buyukAfis(f.poster, w))}" loading="lazy" alt="" onerror="this.remove()" />` : ""}`;
export const kucukAfis = (f, sinif = "") => `<span class="fv-kucuk ${sinif}" style="background:${afisRenk(f.title)}">${afisIc(f, "w154")}</span>`;

// ---------- abonelikler: ikinizin ortak listesi ----------
const ESKI_AD = { "Max": "HBO Max", "BluTV": "HBO Max", "Apple TV+": "Apple TV" };
export function aboneKaydi() {
  filmAyar();
  return ortakBul("abone") || null;
}
export function abonelikler() {
  const k = aboneKaydi(), eski = filmAyar().ownedPlatforms.map(p => ESKI_AD[p] || p);
  // Ortak kayıt açılana kadar bu telefondaki eski seçim geçerlidir.
  return PLATFORMLAR.filter(p => (k?.platform?.[p] ? k.platform[p].var : eski.includes(p)));
}
export function abonelikYaz(ad, yeni) {
  const simdi = Date.now(), k = aboneKaydi() || { id: "abone", tur: "abone", platform: {} }, platform = { ...(k.platform || {}) };
  abonelikler().forEach(p => { platform[p] ||= { var: true, t: 1 }; });
  platform[ad] = { ...(platform[ad] || {}), ...yeni, t: simdi };
  ortakYaz(k, { platform });
  filmAyar().ownedPlatforms = abonelikler();
  kaydet();
}
// Yayınlandığı abonelik platformları: önce bizim aboneliklerimiz.
export const platformlar = (f) => {
  const l = abonelikler(), ad = [...new Set((f?.providers || []).filter(p => p?.type !== "kiralik").map(p => platformAdi(p.name)).filter(Boolean))];
  // Ücretsiz platform yalnız aboneliklerimizin hiçbirinde yoksa sayılır.
  const abone = ad.filter(p => l.includes(p)), biz = abone.length ? abone : ad.filter(p => UCRETSIZ.includes(p));
  return { biz, oteki: ad.filter(p => !biz.includes(p) && !UCRETSIZ.includes(p)) };
};
export const bizimPlatform = (f) => platformlar(f).biz[0] || "";
// Platformların logoları uygulamanın içinde durur (icons/platform). Listede olmayan bir platform baş harfiyle görünür.
const PLATFORM_LOGO = { "Netflix": "netflix", "Disney+": "disney", "Amazon Prime Video": "prime", "HBO Max": "hbomax", "MUBI": "mubi", "Apple TV": "appletv", "GAIN": "gain", "Exxen": "exxen", "TOD": "tod", "tabii": "tabii", "TV+": "tvplus", "Crunchyroll": "crunchyroll", "puhutv": "puhutv" };
export const platformSimge = (p, gri = false) => `<i class="pl ${gri ? "gri" : ""}" role="img" aria-label="${escapeHtml(p)}${gri ? ", aboneliğiniz yok" : ""}" title="${escapeHtml(p)}">${PLATFORM_LOGO[p] ? `<img src="icons/platform/${PLATFORM_LOGO[p]}.png" alt="" />` : escapeHtml(p[0].toUpperCase())}</i>`;
// Bizde olan varsa yalnız onlar, renkli. Hiçbiri bizde değilse nerede olduğu gri simgeyle görünür. En çok üç simge, film sayfasında hepsi.
export const platformSimgeler = (f, sinif = "") => { const { biz, oteki } = platformlar(f), l = (biz.length ? biz.map(p => platformSimge(p)) : oteki.map(p => platformSimge(p, true))).slice(0, sinif === "buyuk" ? 13 : 3); return l.length ? `<span class="pls ${sinif}">${l.join("")}</span>` : ""; };
export const platformsuz = (f) => Boolean(f?.metaUpdatedAt && f.providers && !platformlar(f).biz.length && !platformlar(f).oteki.length);

// ---------- TMDB, OMDb ----------
export const tmdbAcik = () => Boolean(state.config.tmdbKey);
async function tmdbIstek(yol, ek, ms) {
  try {
    const r = await fetchWithTimeout(`https://api.themoviedb.org/3/${yol}?api_key=${encodeURIComponent(state.config.tmdbKey)}${ek.includes("&language=") ? "" : "&language=tr-TR"}${ek}`, {}, ms), d = await r.json();
    return r.ok && d && !d.status_code ? d : null;
  } catch { return null; }
}
// Ad ve kapak kuralı: Türk yapımı Türkçe; İngilizce yapım kendi adıyla, öteki dillerdekiler evrensel İngilizce adıyla yazılır; yabancıların kapağı İngilizce olandır. Konu metni Türkçe kalır.
// `trAd` eski (Türkçe) addır, yalnız eşleştirmede kullanılır. `adK` 2 ise kural uygulanmıştır; İngilizce cevap alınamadıysa konmaz.
const yapimlar = (d) => [d, ...["results", "cast", "crew", "parts"].flatMap(k => (Array.isArray(d[k]) ? d[k] : []))].filter(x => x?.id && x.original_language && (x.title || x.name));
const adAlani = (x) => (x.title ? "title" : "name");
function adYaz(x, ad) {
  const a = adAlani(x);
  if (ad && ad !== x[a]) { x.trAd = x[a]; x[a] = ad; }
}
function adlandir(d, en) {
  const kod = (x) => `${adAlani(x)}-${x.id}`, karsi = new Map(en ? yapimlar(en).map(x => [kod(x), x]) : []);
  for (const x of yapimlar(d)) {
    if (x.original_language === "tr") { adYaz(x, x.original_title || x.original_name); x.adK = 2; continue; }
    const y = karsi.get(kod(x));
    adYaz(x, x.original_language === "en" ? x.original_title || x.original_name : y?.title || y?.name);
    if (!y) continue;
    if (y.poster_path) x.poster_path = y.poster_path;
    x.adK = 2;
  }
}
export async function tmdb(yol, ek = "", ms = 7500) {
  if (!tmdbAcik()) return null;
  if (ek.includes("&language=")) return tmdbIstek(yol, ek, ms);
  const [d, en] = await Promise.all([tmdbIstek(yol, ek, ms), tmdbIstek(yol, `${ek.replace(/&append_to_response=[^&]*/, "")}&language=en-US`, ms)]);
  if (d) adlandir(d, en);
  return d;
}
const TUR_AD = { 28: "Aksiyon", 12: "Macera", 16: "Animasyon", 35: "Komedi", 80: "Suç", 99: "Belgesel", 18: "Dram", 10751: "Aile", 14: "Fantastik", 36: "Tarih", 27: "Korku", 10402: "Müzik", 9648: "Gizem", 10749: "Romantik", 878: "Bilim kurgu", 53: "Gerilim", 10752: "Savaş", 37: "Vahşi Batı", 10759: "Aksiyon", 10765: "Bilim kurgu", 10768: "Savaş" };
export const TUR_NO = { "Aksiyon": [28, 10759], "Macera": [12, 10759], "Animasyon": [16, 16], "Komedi": [35, 35], "Suç": [80, 80], "Belgesel": [99, 99], "Dram": [18, 18], "Fantastik": [14, 10765], "Tarih": [36, 18], "Korku": [27, 9648], "Müzik": [10402, 35], "Gizem": [9648, 9648], "Romantik": [10749, 18], "Bilim kurgu": [878, 10765], "Gerilim": [53, 9648], "Savaş": [10752, 10768] };
export const turSade = (g) => { const s = String(g || "").replace("Bilim-Kurgu", "Bilim kurgu").replace("Bilim Kurgu", "Bilim kurgu"); return s.split("&")[0].trim(); };
export const turler = (f) => [...new Set((f.genres || []).map(turSade))].filter(g => g && !["Aile", "Çocuklar", "TV film", "TV Film"].includes(g));
const gelecek = (t) => (t && t > todayISO() ? t : "");
export function listeKaydi(x, tur = "") {
  return {
    id: x.id, title: x.title || x.name || x.original_title || "", originalTitle: x.original_title || x.original_name || "", year: (x.release_date || x.first_air_date || "").slice(0, 4),
    media_type: x.media_type === "tv" || x.media_type === "movie" ? x.media_type : tur || "movie", poster: x.poster_path ? `https://image.tmdb.org/t/p/w342${x.poster_path}` : "",
    vote: x.vote_average ? x.vote_average.toFixed(1) : "-", oy: x.vote_count || 0, ...(gelecek(x.release_date) ? { cikis: x.release_date } : {}), ...(x.trAd ? { trAd: x.trAd } : {}), genres: [...new Set((x.genre_ids || []).map(n => TUR_AD[n]).filter(Boolean))].slice(0, 3), overview: x.overview || ""
  };
}

// Baktığımız puanların 10 üzerinden ortalaması. RT ve Metacritic 100, Letterboxd 5 üzerindendir. TMDB ortalamaya girmez.
const PUANLAR = [["IMDb", "imdbScore", 1], ["RT", "rtScore", 0.1], ["RT seyirci", "rtSeyirci", 0.1], ["Letterboxd", "letterboxd", 2], ["Metacritic", "metascore", 0.1]];
export function ortPuan(f) {
  const l = PUANLAR.map(([ad, alan, kat]) => [ad, parseFloat(f?.[alan]) * kat]).filter(([, v]) => v > 0);
  if (!l.length) return Number(f?.vote) ? `TMDB\u00a0${puanSayi(f.vote)}` : "";
  return `${l.length > 1 ? "Ortalama" : l[0][0]}\u00a0${puanSayi((l.reduce((t, [, v]) => t + v, 0) / l.length).toFixed(1))}`;
}

const kisaOy = (raw) => { const n = parseInt(String(raw || "").replace(/\D/g, ""), 10); return !n || n < 100 ? "" : n >= 1e6 ? `${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n); };
// "Won 2 Oscars. 129 wins & 298 nominations total" → "2 Oscar|129 ödül"
function odulYaz(s) {
  const l = [], t = String(s || "");
  for (const [d, ad] of [[/Won\s+(\d+)\s+Oscars?/i, "Oscar"], [/Nominated\s+for\s+(\d+)\s+Oscars?/i, "Oscar adaylığı"], [/Won\s+(\d+)\s+(?:Primetime\s+)?Emmys?/i, "Emmy"], [/Nominated\s+for\s+(\d+)\s+(?:Primetime\s+)?Emmys?/i, "Emmy adaylığı"], [/Won\s+(\d+)\s+Golden\s+Globes?/i, "Altın Küre"]]) { const m = t.match(d); if (m) l.push(`${m[1]} ${ad}`); }
  const n = t.match(/(\d+)\s+wins?/i);
  if (n) l.push(`${l.length ? "toplam " : ""}${n[1]} ödül`);
  return l.join("|");
}
// Letterboxd ve Rotten Tomatoes seyirci puanı MDBList'ten gelir (kişinin kendi ücretsiz anahtarı, günde 1.000 istek).
async function mdblist(f) {
  const key = (state.config.mdblistKey || "").trim();
  if (!key) return null;
  try {
    const r = await fetchWithTimeout(`https://api.mdblist.com/tmdb/${filmTur(f) === "tv" ? "show" : "movie"}/${Number(f.id)}?apikey=${encodeURIComponent(key)}`, {}, 6000), d = r.ok ? await r.json() : null;
    if (!Array.isArray(d?.ratings)) return null;
    const p = (ad) => { const v = Number(d.ratings.find(x => String(x.source).toLowerCase() === ad)?.value); return v > 0 ? v : 0; }, lb = p("letterboxd");
    return { imdb: p("imdb"), rt: p("tomatoes"), mc: p("metacritic"), rtSeyirci: p("popcorn") || "", letterboxd: lb ? (lb > 5 ? lb / 2 : lb).toFixed(1) : "" };
  } catch { return null; }
}
async function disPuanGetir(f, imdbId) {
  // Puanlar günde birkaç kez değişmez: üç günden tazeyse dış servislere yeniden gidilmez (günlük sınırlar korunur).
  if (f.puanT && Date.now() - f.puanT < 3 * 86400000 && f.imdbScore && (!(state.config.mdblistKey || "").trim() || f.mdb)) return {};
  const [o, m] = await Promise.all([omdb(imdbId), mdblist(f)]);
  if (!m) return o ? { ...o, puanT: Date.now() } : {};
  return { ...(o || {}), imdbScore: o?.imdbScore || (m.imdb ? m.imdb.toFixed(1) : ""), rtScore: o?.rtScore || (m.rt ? `${m.rt}%` : ""), metascore: o?.metascore || (m.mc ? String(m.mc) : ""), puanT: Date.now(), rtSeyirci: m.rtSeyirci, letterboxd: m.letterboxd, mdb: 1 };
}
async function omdb(imdbId) {
  const key = (state.config.omdbKey || "").trim();
  if (!key || !imdbId) return null;
  try {
    const d = await (await fetchWithTimeout(`https://www.omdbapi.com/?i=${encodeURIComponent(imdbId)}&apikey=${encodeURIComponent(key)}`, {}, 6000)).json(), var_ = (v) => (v && v !== "N/A" ? String(v) : "");
    if (!d || d.Response === "False") return null;
    return { imdbScore: var_(d.imdbRating), imdbVotes: kisaOy(d.imdbVotes), rtScore: var_((d.Ratings || []).find(x => x.Source === "Rotten Tomatoes")?.Value), metascore: var_(d.Metascore), awardBadge: odulYaz(d.Awards) };
  } catch { return null; }
}
// HBO'nun yeni bölümü Amerika'da gece yayınlanır, burada ertesi sabah açılır: günü bir ileri yazılır.
const GEC_KANAL = ["HBO", "HBO Max", "Max"];
const gunEkle = (iso, n) => { if (!iso || !n) return iso || ""; const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const yayinGunu = (iso, p) => gunEkle(iso, p?.gec);
// Kanalın kendi yapımı o platformdadır. Türkiye listesi yeni dizide geç kaldığında ve hiç tutmadığı platformlarda bu kullanılır.
const KANAL = { "HBO": "HBO Max", "HBO Max": "HBO Max", "Max": "HBO Max", "BluTV": "HBO Max", "Netflix": "Netflix", "Disney+": "Disney+", "Prime Video": "Amazon Prime Video", "Amazon Prime Video": "Amazon Prime Video", "Apple TV": "Apple TV", "Apple TV+": "Apple TV", "GAİN": "GAIN", "GAIN": "GAIN", "Exxen": "Exxen", "tabii": "tabii", "Tabii": "tabii", "TOD": "TOD", "puhutv": "puhutv", "puhuTV": "puhutv" };
export function kanalEkle(l, d) {
  if (!d.last_episode_to_air || (l || []).some(p => p.type !== "kiralik" && platformAdi(p.name))) return l || [];
  return [...new Set((d.networks || []).map(n => KANAL[n.name]).filter(Boolean))].map(name => ({ name, type: "kanal" })).concat(l || []);
}
// Dizinin sezonları, en son çıkan ve sıradaki bölümü. TMDB açıklanmış ama yayınlanmamış bölümleri de sayar; hangisi çıktı bununla bilinir.
const bolumKod = (x) => (x ? `S${x.season_number}B${x.episode_number}` : "");
export function diziMeta(d) {
  const sezon = (d.seasons || []).filter(s => s.season_number > 0).map(s => ({ number: s.season_number, episodes: s.episode_count || 1 })), gec = (d.networks || []).some(n => GEC_KANAL.includes(n.name)) ? 1 : 0, son = d.last_episode_to_air, sonra = d.next_episode_to_air;
  return { ...(sezon.length ? { seasons: sezon, totalSeasons: d.number_of_seasons || sezon.length, totalEpisodes: d.number_of_episodes || sezon.reduce((a, b) => a + b.episodes, 0) || 1 } : {}), gec, sonYayin: bolumKod(son), sonYayinGun: gunEkle(son?.air_date, gec), sonYayinSaat: "", nextEpisodeDate: gunEkle(sonra?.air_date, gec), nextEpisodeCode: bolumKod(sonra), nextEpisodeSaat: "" };
}
// Bölüm günleri TVmaze'den doğrulanır: ücretsiz, anahtarsız, yerli dizileri de bilir ve yayın saatini verir. Saat telefonun saatine çevrilir.
// Numaralaması TMDB ile uyuşmayan dizide ve bağlantı yoksa TMDB'nin günü kalır.
async function maze(yol) {
  try { const r = await fetchWithTimeout(`https://api.tvmaze.com/${yol}`, {}, 6000); return r.ok ? await r.json() : null; } catch { return null; }
}
const ikiHane = (n) => String(n).padStart(2, "0");
export async function mazeIsle(m, imdbId, mazeId = 0) {
  const id = mazeId || (imdbId && (await maze(`lookup/shows?imdb=${encodeURIComponent(imdbId)}`))?.id);
  if (!id) return m;
  m = { ...m, mazeId: id };
  const e = (await maze(`shows/${id}?embed[]=nextepisode&embed[]=previousepisode`))?._embedded;
  if (!e) return m;
  const oku = (x) => {
    if (!x?.season || !x.number || !x.airdate) return null;
    const d = x.airtime && x.airstamp ? new Date(x.airstamp) : null, t = d ? `${d.getFullYear()}-${ikiHane(d.getMonth() + 1)}-${ikiHane(d.getDate())}` : gunEkle(x.airdate, m.gec);
    return { kod: `S${x.season}B${x.number}`, t, saat: d ? `${ikiHane(d.getHours())}.${ikiHane(d.getMinutes())}` : "", ...(d ? { gec: Math.round((Date.parse(t) - Date.parse(x.airdate)) / 86400000) } : {}) };
  };
  const once = oku(e.previousepisode), sonra = oku(e.nextepisode), no = (k) => bolumSira(kodOku(k) || { season: 0 }), son = (x) => Object.assign(m, { sonYayin: x.kod, sonYayinGun: x.t, sonYayinSaat: x.saat }), sirada = (x) => Object.assign(m, { nextEpisodeCode: x?.kod || "", nextEpisodeDate: x?.t || "", nextEpisodeSaat: x?.saat || "" });
  if (once && once.kod === m.nextEpisodeCode) { son(once); sirada(sonra); }
  else if (sonra && sonra.kod === m.sonYayin) son(sonra);
  else {
    if (once && once.kod === m.sonYayin) son(once);
    if (sonra && (sonra.kod === m.nextEpisodeCode || (!m.nextEpisodeCode && once?.kod === m.sonYayin && no(sonra.kod) > no(m.sonYayin)))) sirada(sonra);
  }
  const g = (sonra || once)?.gec;
  return g === undefined ? m : { ...m, gec: g };
}
// Yapımın bütün bilgisi. Bağlantı kurulamazsa null döner; providers [] ise gerçekten hiçbir yerde yok demektir.
export async function detayGetir(f, { puan = true } = {}) {
  if (!tmdbVar(f)) return null;
  const tv = filmTur(f) === "tv", d = await tmdb(`${tv ? "tv" : "movie"}/${f.id}`, "&append_to_response=watch/providers,external_ids,videos,credits&include_video_language=tr,en,null");
  if (!d) return null;
  const tr = d["watch/providers"]?.results?.TR || {}, gorulen = new Set();
  const saglayan = (l, type) => (l || []).map(p => ({ name: p.provider_name, type }));
  const video = (d.videos?.results || []).filter(v => v.site === "YouTube"), fragman = video.find(v => v.type === "Trailer" && v.official) || video.find(v => v.type === "Trailer") || video.find(v => v.type === "Teaser") || video[0];
  const yon = tv ? d.created_by?.[0] : (d.credits?.crew || []).find(c => c.job === "Director");
  const imdbId = d.external_ids?.imdb_id || d.imdb_id || "";
  const donen = {
    title: d.title || d.name || f.title, adK: d.adK || 0, originalTitle: d.original_title || d.original_name || "", year: (d.release_date || d.first_air_date || "").slice(0, 4), poster: d.poster_path ? `https://image.tmdb.org/t/p/w342${d.poster_path}` : "", arka: d.backdrop_path || "",
    providers: [...saglayan(tr.flatrate, "abonelik"), ...saglayan([...(tr.free || []), ...(tr.ads || [])], "ucretsiz"), ...saglayan(tr.rent, "kiralik")].filter(p => !gorulen.has(p.name) && gorulen.add(p.name)).slice(0, 8), cikis: tv ? "" : gelecek(d.release_date),
    runtime: tv ? d.episode_run_time?.[0] || d.last_episode_to_air?.runtime || 0 : Number(d.runtime) || 0, genres: [...new Set((d.genres || []).map(g => turSade(g.name)))].slice(0, 3), imdbId,
    trailerKey: fragman?.key || "", director: yon ? { id: yon.id, name: yon.name } : null, cast: (d.credits?.cast || []).slice(0, 3).map(c => ({ id: c.id, name: c.name })), overview: d.overview || "", vote: d.vote_average ? d.vote_average.toFixed(1) : "",
    ...(tv ? { tvMeta: await mazeIsle(diziMeta(d), imdbId, f.progress?.mazeId) } : {}),
    ...((puan && await disPuanGetir(f, imdbId)) || {})
  };
  if (tv) donen.providers = kanalEkle(donen.providers, d);
  return donen;
}
// Yalnız TMDB kapağı değişir; elle verilen görsel kalır.
const kapakYaz = (f, yeni) => { if (yeni && (!f.poster || f.poster.startsWith("https://image.tmdb.org/"))) f.poster = yeni; };
// Gelen bilgiyi kayda işler. Platform listesi her seferinde baştan yazılır: yayından kalkan film "aboneliğinizde" görünmez.
export function detayIsle(f, d) {
  if (!d) return f;
  const once = bizimPlatform(f), bakildi = Boolean(f.metaUpdatedAt);
  for (const k of ["runtime", "imdbId", "imdbScore", "imdbVotes", "rtScore", "metascore", "rtSeyirci", "letterboxd", "mdb", "puanT", "awardBadge", "trailerKey", "director", "vote", "originalTitle"]) if (d[k]) f[k] = d[k];
  if (d.genres?.length) f.genres = d.genres;
  if (d.adK) { f.title = d.title; f.adK = d.adK; kapakYaz(f, d.poster); }
  if (d.cast?.length) f.cast = d.cast;
  if (!f.poster && d.poster) f.poster = d.poster;
  if (!f.year && d.year) f.year = d.year;
  f.providers = d.providers;
  if (d.cikis) f.cikis = d.cikis; else delete f.cikis;
  const simdi = bizimPlatform(f);
  if (!simdi) delete f.geldi;
  else if (bakildi && !once && !f.providers.some(p => p.type === "kanal")) f.geldi = { t: Date.now(), p: simdi };
  if (d.tvMeta) f.progress = { ...(f.progress || {}), season: f.progress?.season || 1, episode: f.progress?.episode || 0, ...d.tvMeta };
  f.metaUpdatedAt = Date.now();
  return f;
}
// Ortak kayıtta ve teklifte taşınan küçük hâl.
export const ozFilm = (f) => Object.fromEntries(Object.entries({ id: f.id, title: f.title, originalTitle: f.originalTitle, year: f.year, cikis: f.cikis, media_type: filmTur(f), poster: f.poster, vote: f.vote, runtime: f.runtime, genres: turler(f), imdbId: f.imdbId, imdbScore: f.imdbScore, rtScore: f.rtScore, trailerKey: f.trailerKey, director: f.director, providers: (f.providers || []).slice(0, 5) }).filter(([, v]) => v !== undefined && v !== null && v !== ""));

// Kuraldan önce Türkçe adı ya da kapağıyla kaydedilmiş yapımlar bir kez düzeltilir. Yalnız ad ve kapak değişir.
let adlaniyor = false;
export async function adlariDuzelt() {
  if (adlaniyor || !tmdbAcik() || !profilHazir()) return;
  adlaniyor = true;
  try {
    const l = filmler().filter(f => tmdbVar(f) && !(f.adK >= 2)).map(f => ({ id: f.id, tur: filmTur(f) }));
    for (let i = 0; i < l.length; i += 30) {
      const gelen = [];
      for (let j = i; j < Math.min(i + 30, l.length); j += 6) gelen.push(...await Promise.all(l.slice(j, Math.min(j + 6, i + 30)).map(async x => ({ ...x, d: await tmdb(`${x.tur}/${x.id}`) }))));
      let n = 0;
      // Kayıtlar beklerken buluttan yenilenmiş olabilir: kimlikle yeniden bulunur.
      for (const { id, tur, d } of gelen) {
        const f = d?.adK && filmler().find(y => y.id === id && filmTur(y) === tur);
        if (f) { f.title = d.title || d.name || f.title; f.adK = 2; kapakYaz(f, d.poster_path ? `https://image.tmdb.org/t/p/w342${d.poster_path}` : ""); n++; }
      }
      if (!n) break; // bağlantı yok
      kaydet(); filmCiz();
    }
  } finally { adlaniyor = false; }
}

const HER = 7 * 86400000;
let tazeleniyor = false;
// Listede bekleyenler haftada bir, izlenmişlerden bilgisi eksik olanlar bir kez tazelenir. Açılışta sessizce çalışır.
export async function filmleriTazele(en = 14) {
  if (tazeleniyor || !tmdbAcik()) return [];
  tazeleniyor = true;
  try {
    const simdi = Date.now(), bekleyen = filmler().filter(f => tmdbVar(f) && f.status === "izleyecegim" && simdi - (f.metaUpdatedAt || 0) > HER).sort((a, b) => (a.metaUpdatedAt || 0) - (b.metaUpdatedAt || 0));
    const eksik = filmler().filter(f => tmdbVar(f) && f.status !== "izleyecegim" && !f.metaUpdatedAt).sort((a, b) => (Number(b.myRate) || 0) - (Number(a.myRate) || 0));
    const l = [...bekleyen.slice(0, en), ...eksik.slice(0, Math.max(4, en - bekleyen.length))], gelen = [];
    for (let i = 0; i < l.length; i += 4) {
      await Promise.all(l.slice(i, i + 4).map(async f => {
        const d = await detayGetir(f);
        if (!d) return;
        const once = f.geldi?.t || 0;
        detayIsle(f, d);
        // İzlenmiş yüzlerce kayıt bulutta yer tutmasın; bunlar film sayfası açılınca yeniden gelir.
        if (f.status !== "izleyecegim") ["providers", "cast", "trailerKey", "awardBadge", "imdbVotes"].forEach(k => delete f[k]);
        if (f.status === "izleyecegim" && f.geldi && f.geldi.t !== once) gelen.push(f);
      }));
    }
    if (l.length) { kaydet(); filmCiz(); }
    return gelen;
  } finally { tazeleniyor = false; }
}
export async function filmTazele(f) {
  const d = await detayGetir(f);
  if (!d) return false;
  detayIsle(f, d);
  kaydet();
  filmCiz();
  return true;
}

// ---------- liste ----------
export const filmBul = (x) => filmler().find(f => ayniFilm(f, x));
export const esBul = (x) => esFilmler().find(f => ayniFilm(f, x));
export function filmEkle(x, status = "izleyecegim", ek = {}) {
  const f = { ...ozFilm(x), status, myRate: 0, favorite: false, addedAt: Date.now(), ...ek };
  f.id ||= yeniId();
  if (tmdbVar(f) && x.cast?.length) f.cast = x.cast;
  state.films.unshift(f);
  if (tmdbVar(f)) filmTazele(f);
  return f;
}
export function izlemeYaz(f, v = {}) {
  const l = izlemeler(f).map(x => ({ ...x })), t = v.t || todayISO();
  if (v.s && l.some(x => x.s === v.s)) return false;
  const ayni = l.find(x => x.t === t && !x.s);
  if (ayni) Object.assign(ayni, v, { t }); else l.push({ ...v, t });
  f.izlenmeler = l.sort((a, b) => (a.t < b.t ? -1 : 1));
  f.izlendi = f.izlenmeler.at(-1).t;
  f.status = "izledim";
  f.updatedAt = Date.now();
  delete f.basladi;
  delete f.yarim;
  return true;
}
export function izlemeSil(f, t) {
  const l = izlemeler(f).filter(x => x.t !== t);
  if (l.length) { f.izlenmeler = l; f.izlendi = l.at(-1).t; } else { delete f.izlenmeler; delete f.izlendi; }
  f.updatedAt = Date.now();
}
// İkinizin de istediği yapımlar.
export function getCoupleFilmMatches() {
  const l = esFilmler().filter(f => f.status === "izleyecegim");
  return filmler().filter(f => f.status === "izleyecegim" && l.some(x => ayniFilm(x, f)));
}
export const esIstiyor = (f) => esBul(f)?.status === "izleyecegim";

// ---------- diziler ----------
export const sezonBolum = (p, sn) => (p?.seasons || []).find(s => s.number === sn)?.episodes || (p?.totalEpisodes && (p?.totalSeasons || 1) === 1 ? p.totalEpisodes : 24);
export function sonrakiBolum(p) {
  const s = p?.season || 1, b = (p?.episode || 0) + 1;
  if (b <= sezonBolum(p, s)) return { s, b };
  return s < (p?.totalSeasons || 1) ? { s: s + 1, b: 1 } : null;
}
export function bolumSay(p) {
  if (!p) return { izlenen: 0, toplam: 0, yuzde: 0 };
  const toplam = p.totalEpisodes || 0, izlenen = p.seasons?.length ? p.seasons.reduce((a, s) => a + (s.number < p.season ? s.episodes : s.number === p.season ? Math.min(p.episode || 0, s.episodes) : 0), 0) : Math.max(0, ((p.season || 1) - 1) * 10 + (p.episode || 0));
  return { izlenen, toplam, yuzde: toplam ? Math.min(100, Math.round(izlenen / toplam * 100)) : 0 };
}
export const bolumSira = (p) => (p?.season || 1) * 1000 + (p?.episode || 0);
export const kodOku = (k) => { const m = String(k || "").match(/S(\d+)B(\d+)/); return m ? { season: Number(m[1]), episode: Number(m[2]) } : null; };
// Bölümün çıkış günü biliniyorsa odur, bilinmiyorsa "". Bölüm çıktıysa null döner.
export function bolumBekle(p, b) {
  if (!p || p.sonYayin === undefined) {
    const n = kodOku(p?.nextEpisodeCode);
    return n && p.nextEpisodeDate > todayISO() && bolumSira({ season: b.s, episode: b.b }) >= bolumSira(n) ? (bolumSira({ season: b.s, episode: b.b }) === bolumSira(n) ? p.nextEpisodeDate : "") : null;
  }
  const no = bolumSira({ season: b.s, episode: b.b }), son = kodOku(p.sonYayin), sonra = kodOku(p.nextEpisodeCode);
  if (son && no < bolumSira(son)) return null;
  const sonMu = son && no === bolumSira(son), sonraMi = sonra && no === bolumSira(sonra);
  if (!sonMu && !sonraMi) return "";
  const gun = sonMu ? p.sonYayinGun : p.nextEpisodeDate, saat = (sonMu ? p.sonYayinSaat : p.nextEpisodeSaat) || "";
  if (!gun) return sonMu ? null : "";
  const d = new Date(), simdi = `${ikiHane(d.getHours())}.${ikiHane(d.getMinutes())}`;
  return gun < todayISO() || (gun === todayISO() && (!saat || saat <= simdi)) ? null : gun;
}
// Şu an izlenemeyen yapım: sıradaki bölümü ya da kendisi daha çıkmadı. { t: gün ya da "", b: bölüm }
export function cikmadi(f) {
  if (filmTur(f) !== "tv") return f?.cikis && f.cikis > todayISO() ? { t: f.cikis } : null;
  const b = sonrakiBolum(f.progress), t = b ? bolumBekle(f.progress, b) : null;
  return t === null ? null : { t, b, saat: t === f.progress.nextEpisodeDate ? f.progress.nextEpisodeSaat || "" : t === f.progress.sonYayinGun ? f.progress.sonYayinSaat || "" : "" };
}
// Bütün bölümleri çıkmış mı: çıkmadıysa sezon ya da dizi "bitti" diye işaretlenemez.
export const hepsiCikti = (p, s = p?.totalSeasons || 1) => bolumBekle(p, { s, b: sezonBolum(p, s) }) === null;
// Diziyi verilen bölüme getirir; son bölümse dizi izlenmiş olur.
export function bolumYaz(f, s, b, v = {}) {
  f.progress = { totalSeasons: 1, totalEpisodes: 0, seasons: [], ...(f.progress || {}), season: s, episode: b };
  f.sonBolum = todayISO();
  f.updatedAt = Date.now();
  if (f.status !== "izledim" && !sonrakiBolum(f.progress) && f.progress.seasons.length && !f.progress.nextEpisodeDate) { izlemeYaz(f, v); return true; }
  return false;
}

// Dizinin son bölümü bitince film gibi puan sorulur.
const sonBolumMu = (f, b) => Boolean(b && f?.progress?.seasons?.length && !f.progress.nextEpisodeDate && !sonrakiBolum({ ...f.progress, season: b.s, episode: b.b }));

// ---------- seanslar: kim başlattıysa ikinizin de defterine işlenir ----------
export const seanslar = () => ortaklar("seans");
export const acikSeans = () => seanslar().find(s => !s.bitti && s.kim?.includes(ben()) && Date.now() - s.basladi < 36 * 3600000);
export function seansBasla(f, { birlikte = true, yer = "ev", p = bizimPlatform(f) } = {}) {
  const t = Date.now();
  seanslar().filter(s => !s.bitti && s.kim?.includes(ben())).forEach(s => Object.assign(s, { deleted: true, updatedAt: t }));
  const bolum = filmTur(f) === "tv" ? sonrakiBolum(f.progress) : null, s = { id: `sn-${yeniId()}`, tur: "seans", film: ozFilm(f), kim: birlikte ? [ben(), es()] : [ben()], kuran: ben(), basladi: t, gun: todayISO(), yer, ...(p ? { p } : {}), ...(bolum ? { bolum } : {}), kisi: {} };
  if (!filmBul(f)) { filmEkle(f); kaydet(); }
  ortakYaz(s);
  if (birlikte) eseBildir(bolum ? "📺 Dizi başlıyor" : "🎬 Film başlıyor", `${adi(ben())}: ${f.title}${f.runtime ? `, ${saatYaz(t + f.runtime * 60000)} gibi biter` : ""}`, { git: "film" });
  return s;
}
export const seansSil = (s) => ortakYaz(s, { deleted: true });
export function seansBitir(s, ek = {}) {
  ortakYaz(s, { bitti: Date.now(), ...ek, ...(sonBolumMu(filmBul(s.film), s.bolum) ? { son: true } : {}) });
  seansIsle();
}
// Aynı bölümdeyseniz "+1 bölüm" ikinizi birden ilerletir.
export function bolumBirlikte(f) {
  const bolum = sonrakiBolum(f.progress);
  if (!bolum) return;
  ortakYaz({ id: `sn-${yeniId()}`, tur: "seans", film: ozFilm(f), kim: [ben(), es()], kuran: ben(), basladi: Date.now(), bitti: Date.now(), gun: todayISO(), yer: "ev", p: bizimPlatform(f), bolum, ...(sonBolumMu(f, bolum) ? { son: true } : {}), kisi: {} });
  seansIsle();
}
// Sonradan işaretlenen izleme de aynı yoldan gider, eşin telefonu da bilsin.
export function izledikYaz(f, { birlikte = true, t = todayISO(), yer = "ev" } = {}) {
  if (!birlikte) {
    izlemeYaz(filmBul(f) || filmEkle(f), { t, yer, kim: 1, p: bizimPlatform(f) });
    kaydet();
    return null;
  }
  if (!filmBul(f)) filmEkle(f);
  const s = ortakYaz({ id: `sn-${yeniId()}`, tur: "seans", film: ozFilm(f), kim: [ben(), es()], kuran: ben(), basladi: Date.now(), bitti: Date.now(), gun: t, yer, p: bizimPlatform(f), kisi: {} });
  seansIsle();
  return s;
}
// Biten seanslar bu telefonun kendi listesine bir kez işlenir. Kişisel kayıt buluttan gelmeden çalışmaz.
export function seansIsle() {
  if (!state.meta?.personalUpdatedAt && !filmler().length) return 0;
  const p = filmAyar(), alt = Date.now() - 180 * 86400000; // telefon aylarca açılmasa da eşin işaretlediği izleme gelir
  let n = 0;
  for (const s of seanslar()) {
    if (!s.bitti || s.bitti < alt || !s.kim?.includes(ben()) || p.islenen.includes(s.id)) continue;
    const f = filmBul(s.film) || filmEkle(s.film), v = { t: s.gun, yer: s.yer || "ev", s: s.id, kim: s.kim.length, ...(s.p ? { p: s.p } : {}) };
    if (s.yarimDk) { if (f.status !== "izledim") f.yarim = { dk: s.yarimDk, t: s.gun }; }
    else if (s.bolum) { if (bolumSira({ season: s.bolum.s, episode: s.bolum.b }) > bolumSira(f.progress)) bolumYaz(f, s.bolum.s, s.bolum.b, v); }
    else izlemeYaz(f, v);
    const pu = Number(s.kisi?.[ben()]?.puan);
    if (pu > 0) f.myRate = pu;
    p.islenen = [s.id, ...p.islenen].slice(0, 600);
    n++;
  }
  if (n) kaydet();
  return n;
}

// ---------- zevk: verilen puanlardan tür, yönetmen ve yıl eğilimi ----------
let zevkBellek = {};
export function zevkCikar(l, ad = "") {
  const puanli = l.filter(f => (f.status === "izledim" && Number(f.myRate) > 0) || f.status === "biraktim"), iz = `${puanli.length}|${puanli.reduce((a, f) => a + (Number(f.myRate) || 0) + (f.favorite ? 0.01 : 0) + (f.genres?.length || 0) * 0.001, 0)}`;
  if (ad && zevkBellek[ad]?.iz === iz) return zevkBellek[ad];
  const top = { tur: {}, yon: {}, on: {} }, kat = (k, a, d, p) => { const o = (top[k][a] ||= { n: 0, d: 0, p: 0 }); o.n++; o.d += d; o.p += p; };
  for (const f of puanli) {
    const p = f.status === "biraktim" ? 1.5 : Number(f.myRate), d = p - 3 + (f.favorite ? 1 : 0);
    turler(f).forEach(g => kat("tur", g, d, p));
    if (f.director?.name) kat("yon", f.director.name, d, p);
    if (f.year) kat("on", String(f.year).slice(0, 3), d, p);
  }
  // Az sayıda puan büyük söz söylemesin: paydaya sabit eklenir.
  for (const k of ["tur", "yon", "on"]) Object.values(top[k]).forEach(o => { o.ort = o.p / o.n; o.w = o.d / (o.n + (k === "yon" ? 1 : 3)); });
  const z = { ...top, n: puanli.length, iz };
  if (ad) zevkBellek[ad] = z;
  return z;
}
export const benimZevk = () => zevkCikar(filmler(), "ben");
export const esZevk = () => zevkCikar(esFilmler(), "es");
// 0 ile 100 arası, 50 "bilmiyorum" demektir.
export function uyum(f, z) {
  const g = turler(f), tur = g.length ? g.reduce((a, x) => a + (z.tur[x]?.w || 0), 0) / g.length : 0;
  const kalite = (parseFloat(f.imdbScore || String(f.imdbEst || "").replace("~", "") || f.vote) || 6.8) - 6.8;
  const s = tur * 1.1 + (z.yon[f.director?.name]?.w || 0) * 0.8 + (z.on[String(f.year || "").slice(0, 3)]?.w || 0) * 0.35 + Math.max(-1.2, Math.min(1.2, kalite)) * 0.45;
  return Math.round(100 / (1 + Math.exp(-s)));
}
export function ortakUyum(f) {
  const a = uyum(f, benimZevk()), b = uyum(f, esZevk());
  return Math.round((a + b) / 2 - Math.abs(a - b) / 4);
}
const sevilen = (f) => f.favorite || Number(f.myRate) >= 4;
export function nedenSize(f) {
  const g = turler(f), benzer = (x) => !ayniFilm(x, f) && sevilen(x) && ((f.director?.name && x.director?.name === f.director.name) || turler(x).filter(t => g.includes(t)).length >= Math.min(2, g.length || 9));
  const l = filmler().filter(benzer).sort((a, b) => (b.director?.name === f.director?.name) - (a.director?.name === f.director?.name) || (Number(b.myRate) || 0) - (Number(a.myRate) || 0)), ortak = l.find(x => { const e = esBul(x); return e && sevilen(e); }), x = ortak || l[0];
  if (x) {
    const ayniYon = f.director?.name && x.director?.name === f.director.name;
    return `${ortak ? "İkiniz de" : "Sen"} “${x.title}” filmini ${ortak ? "sevdiniz" : "sevdin"}. Bu da ${ayniYon ? `aynı yönetmenden: ${f.director.name}.` : `aynı türden: ${turler(x).filter(t => g.includes(t)).join(", ").toLocaleLowerCase("tr-TR")}.`}`;
  }
  const z = benimZevk(), en = g.filter(t => z.tur[t]?.n >= 3 && z.tur[t].ort >= 3.7).sort((a, b) => z.tur[b].ort - z.tur[a].ort)[0];
  return en ? `${en} türüne verdiğin ${z.tur[en].n} puanın ortalaması ${puanSayi(z.tur[en].ort.toFixed(1))}.` : "";
}
// Yapay zekâya giden zevk özeti: yalnız film adları ve puanlar.
export function zevkYazisi() {
  const ozet = (l, z) => {
    const iyi = l.filter(f => f.status === "izledim" && sevilen(f)).sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || (b.myRate || 0) - (a.myRate || 0) || (b.addedAt || 0) - (a.addedAt || 0)).slice(0, 28).map(f => `${f.originalTitle || f.title}${f.myRate ? ` ${f.myRate}/5` : ""}`);
    const kotu = l.filter(f => f.status === "biraktim" || (f.status === "izledim" && f.myRate > 0 && f.myRate <= 2.5)).slice(0, 14).map(f => f.originalTitle || f.title), t = Object.entries(z.tur).filter(([, o]) => o.n >= 3).sort((a, b) => b[1].ort - a[1].ort);
    return `sevdikleri: ${iyi.join(", ") || "yok"}; sevmedikleri: ${kotu.join(", ") || "yok"}${t.length > 2 ? `; tür ortalamaları: ${t.map(([a, o]) => `${a} ${o.ort.toFixed(1)}`).join(", ")}` : ""}`;
  };
  return `${adi(ben())} ${ozet(filmler(), benimZevk())}\n${adi(es())} ${ozet(esFilmler(), esZevk())}`;
}
// İki kişinin ortak puanladıkları ve ne kadar aynı düşündükleri. Fark 0 ise %100, dört yıldız ise %0.
export function fikirBirligi(sinir = () => true) {
  const l = filmler().filter(f => f.status === "izledim" && f.myRate > 0 && sinir(f)).map(f => ({ f, a: Number(f.myRate), b: Number(esBul(f)?.status === "izledim" && esBul(f).myRate) || 0 })).filter(x => x.b);
  return { l, yuzde: l.length ? Math.round(100 - l.reduce((t, x) => t + Math.abs(x.a - x.b), 0) / l.length * 25) : null };
}
export { ayniFilm, tmdbVar, filmTur, filmKod, izlemeler, normTitle, platformAdi, PLATFORMLAR, UCRETSIZ, showToast, escapeHtml, todayISO, state, saveLocal, tirnakKod, fetchWithTimeout };
