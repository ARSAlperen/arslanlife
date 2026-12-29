// Dünyam: gezilen ülkeler haritada yanar, her şehrin beş yeri ve beş lezzeti tek tek işaretlenir, sıradaki rota buradan seçilir.
// shared.dunyam [{ id: "u-IT", kod, durum: "gittim"|"hayal", kim: { alperen, zeynep } }
//   | { id: "s-IT-roma", kod, ad, durum, kim, yer: [{ ad, ne, g }], tat: [{ ad, ne, g }], bilgi: [sevilen bilgi] }      g ve kim: { alperen: 1, zeynep: 1 }
//   | { id: "r-<an>-<sıra>", rota: { ad, kod, sehirler, neden, yer, tat, ay }, gun, oy: { alperen: 1|-1 } }]
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName } from "./state.js?v=9.48.10";
import { pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { fetchWithTimeout, sadeYazi, showToast } from "./ui.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";
import { ulkeAdi, bayrak } from "./dunya.js?v=9.48.10";
import { kartKur, kartKapsam, kartHtml } from "./dunyam-kart.js?v=9.48.10";
import { eseBildir } from "./jarvis-beyin.js?v=9.48.10";

// İşaretlemeyi hızlandıran bilinen şehirler; burada olmayan şehir yazılarak eklenir.
const SEHIRLER = Object.fromEntries(`TR|İstanbul,Ankara,İzmir,Antalya,Kapadokya,Gaziantep,Trabzon,Bursa,Bodrum,Mardin,Çanakkale,Eskişehir,Konya,Fethiye,Kaş,Safranbolu,Rize,Van,Hatay,Şanlıurfa,Diyarbakır,Edirne,Amasra,Pamukkale
IT|Roma,Venedik,Floransa,Milano,Napoli,Bologna,Torino,Palermo
FR|Paris,Nice,Lyon,Marsilya,Strazburg,Bordeaux
ES|Barselona,Madrid,Sevilla,Valensiya,Granada,Bilbao
PT|Lizbon,Porto,Sintra,Faro
DE|Berlin,Münih,Hamburg,Köln,Frankfurt,Dresden
AT|Viyana,Salzburg,Innsbruck,Hallstatt
CH|Zürih,Cenevre,Luzern,Bern,Interlaken
NL|Amsterdam,Rotterdam,Lahey,Utrecht
BE|Brüksel,Brugge,Gent,Anvers
GB|Londra,Edinburgh,Manchester,Liverpool,Oxford
IE|Dublin,Galway,Cork
GR|Atina,Selanik,Santorini,Rodos,Midilli,Girit,Sakız
BG|Sofya,Filibe,Varna,Burgaz
RO|Bükreş,Braşov,Cluj,Sibiu
HU|Budapeşte,Szentendre,Eger
CZ|Prag,Český Krumlov,Brno,Karlovy Vary
SK|Bratislava,Košice
PL|Krakow,Varşova,Gdańsk,Wrocław
HR|Dubrovnik,Split,Zagreb,Zadar
SI|Ljubljana,Bled,Piran
RS|Belgrad,Novi Sad,Niş
BA|Saraybosna,Mostar,Travnik
ME|Kotor,Budva,Podgorica
MK|Üsküp,Ohri,Manastır
AL|Tiran,Berat,Saranda
XK|Priştine,Prizren
DK|Kopenhag,Aarhus
SE|Stockholm,Göteborg,Malmö
NO|Oslo,Bergen,Tromsø
FI|Helsinki,Rovaniemi
IS|Reykjavik,Vik
EE|Tallinn,Tartu
LV|Riga
LT|Vilnius,Kaunas
UA|Kiev,Lviv,Odessa
RU|Moskova,St. Petersburg,Kazan
GE|Tiflis,Batum,Mtsheta
AZ|Bakü,Şeki,Gence
CY|Lefkoşa,Girne,Gazimağusa
MT|Valletta,Mdina
AE|Dubai,Abu Dabi
QA|Doha
JO|Petra,Amman
EG|Kahire,Luksor,Şarm El-Şeyh,Hurgada
MA|Marakeş,Fes,Şafşavan,Kazablanka
TN|Tunus,Hammamet
US|New York,San Francisco,Los Angeles,Las Vegas,Miami,Chicago
CA|Toronto,Vancouver,Montreal
MX|Mexico City,Cancún,Oaxaca
CU|Havana
BR|Rio de Janeiro,São Paulo
AR|Buenos Aires
PE|Cusco,Lima
JP|Tokyo,Kyoto,Osaka,Nara,Hiroşima
KR|Seul,Busan
CN|Pekin,Şanghay,Xian
TH|Bangkok,Phuket,Chiang Mai
VN|Hanoi,Hoi An,Ho Chi Minh
ID|Bali,Yogyakarta
SG|Singapur
MY|Kuala Lumpur,Penang
IN|Delhi,Jaipur,Agra,Mumbai
LK|Kandy,Ella,Galle
MV|Male
UZ|Semerkant,Buhara,Taşkent
KZ|Almatı,Astana
TZ|Zanzibar,Arusha
ZA|Cape Town,Johannesburg
KE|Nairobi
AU|Sidney,Melbourne
NZ|Auckland,Queenstown`.split("\n").map(s => { const [k, l] = s.split("|"); return [k, l.split(",")]; }));
// Haritada görünmeyecek kadar küçük ülkeler; yalnız listede ve aramada durur.
const KUCUK = ["MT", "SG", "MC", "SM", "VA", "LI", "AD", "MV", "BH", "HK", "MO", "MU", "SC", "CV", "BB", "KM", "ST"];

const ben = () => (state.config.profile === "zeynep" ? "zeynep" : "alperen");
const canli = () => (Array.isArray(state.shared.dunyam) ? state.shared.dunyam : []).filter(x => x && !x.deleted);
const bul = (id) => canli().find(x => x.id === id);
const ulkeler = () => canli().filter(x => String(x.id).startsWith("u-"));
const sehirler = (kod) => canli().filter(x => String(x.id).startsWith("s-") && (!kod || x.kod === kod));
const sehirId = (kod, ad) => `s-${kod}-${sadeYazi(ad).replace(/ /g, "-")}`;
const tamam = (l) => (l || []).filter(x => Object.values(x.g || {}).some(Boolean)).length;
let harita = null, haritaIstendi = false, seciliUlke = "", seciliSehir = "", arama = "", liste = false, mesgul = "", rotaAcik = false, bakis = null;
let rotaAyar = { gun: 5, butce: "orta", agirlik: "ikisi" }, ciz = () => {};
export function dunyamKancasi(cb) { ciz = cb; }
const kiminle = () => (localStorage.getItem("arslanlife_dunyam_kim") === "ben" ? "ben" : "ikimiz");

function yaz(kayit, degisen) {
  state.shared.dunyam = [...(state.shared.dunyam || []).filter(x => x?.id !== kayit.id), { ...kayit, ...degisen, updatedAt: Date.now() }];
}
function kaydet() { saveLocal(); pushSharedToCloud(); ciz(); }
const kimler = (eski) => ({ ...(eski || {}), [ben()]: 1, ...(kiminle() === "ikimiz" ? { alperen: 1, zeynep: 1 } : {}) });

// ---- işaretleme ----
export function dunyamKim(k) { localStorage.setItem("arslanlife_dunyam_kim", k); ciz(); }
function ulkeYaz(kod, durum) {
  const e = bul(`u-${kod}`) || {};
  // Gidilen ülke, hayal edilen bir şehir yüzünden hayale dönmez.
  if (durum === "hayal" && e.durum === "gittim") return;
  yaz({ id: `u-${kod}`, kod }, { durum, kim: kimler(durum === e.durum ? e.kim : null) });
}
export function dunyamUlke(kod, durum) {
  const e = bul(`u-${kod}`);
  if (e?.durum === durum) {
    if (sehirler(kod).some(s => s.durum === durum) && !confirm(`${ulkeAdi(kod)} ve işaretli şehirleri kaldırılsın mı?`)) return;
    sehirler(kod).filter(s => s.durum === durum || durum === "gittim").forEach(s => yaz(s, { deleted: true }));
    yaz(e, { deleted: true });
    seciliSehir = "";
  } else {
    if (durum === "hayal" && e) yaz(e, { durum, kim: kimler(null) }); else ulkeYaz(kod, durum);
    navigator.vibrate?.(durum === "gittim" ? [12, 40, 20] : 12);
  }
  kaydet();
}
export function dunyamSehir(kod, ad, durum = "gittim") {
  const id = sehirId(kod, ad), e = bul(id);
  if (e && e.durum === durum) { seciliSehir = seciliSehir === id ? "" : id; ciz(); if (seciliSehir) dunyamDoldur(id); return; }
  yaz({ yer: [], tat: [], bilgi: [], ...(e || {}), id, kod, ad: String(ad).slice(0, 60) }, { durum, kim: kimler(e?.kim) });
  ulkeYaz(kod, durum);
  seciliUlke = kod; seciliSehir = id; arama = "";
  navigator.vibrate?.(12);
  kaydet();
  dunyamDoldur(id);
}
// Bir şehrin Dünyam'daki durumu: "gittim", "hayal" ya da boş; kimlik istenirse kaydın kimliği.
export const dunyamYer = (kod, ad, kimlik) => { const x = bul(sehirId(kod, ad)); return (kimlik ? x?.id : x?.durum) || ""; };
export function dunyamSehirSil(id) {
  const e = bul(id);
  if (!e) return;
  yaz(e, { deleted: true });
  seciliSehir = "";
  kaydet();
  showToast(`${e.ad} kaldırıldı.`, { undoLabel: "Geri al", onUndo: () => { yaz(e, { deleted: false }); kaydet(); } });
}
export function dunyamIsaret(id, tur, i) {
  const e = bul(id), x = e?.[tur]?.[i];
  if (!x) return;
  const l = e[tur].map((y, j) => (j === i ? { ...y, g: { ...(y.g || {}), [ben()]: y.g?.[ben()] ? 0 : 1 } } : y)), once = tamam(e.yer) + tamam(e.tat);
  yaz(e, { [tur]: l });
  kaydet();
  const y = bul(id), n = y.yer.length + y.tat.length, simdi = tamam(y.yer) + tamam(y.tat);
  if (simdi === n && once < n) { navigator.vibrate?.([20, 50, 20, 50, 60]); showToast(`🏆 ${e.ad} tamamlandı!`, { type: "success", duration: 4500 }); } else navigator.vibrate?.(8);
}
export function dunyamEkle(id, tur) {
  const e = bul(id), ad = document.getElementById(`dm-${tur}`)?.value.trim().slice(0, 60);
  if (!e || !ad) return;
  document.activeElement?.blur?.();
  yaz(e, { [tur]: [...(e[tur] || []), { ad, ne: "", elle: 1, g: { [ben()]: 1 } }] });
  kaydet();
}

// Gidilen gezide tadıldı diye işaretlenenler baştan işaretli gelir.
function gezidenTatlar(ad) {
  const s = sadeYazi(ad);
  return (state.shared.trips || []).filter(t => t && !t.deleted).flatMap(t => t.tat || []).filter(t => t.kim && sadeYazi(t.sehir) === s).map(t => ({ ad: t.ad, ne: t.ne || "", g: { [t.kim]: 1 } }));
}
export async function dunyamDoldur(id, elle = false) {
  const e = bul(id);
  if (!e || mesgul || (e.yer || []).some(x => !x.elle)) return;
  if (!state.config.geminiKey) { if (elle) showToast("Bunun için Ayarlar'a Gemini anahtarı gerekli.", { type: "error" }); return; }
  mesgul = id;
  ciz();
  try {
    const p = extractJsonObject(await callGemini(`${e.ad}, ${ulkeAdi(e.kod)} için SADECE şu JSON'u döndür:
{"yerler":[{"ad":"yer adı","ne":"en çok 7 kelimeyle neden görülür"}],"tatlar":[{"ad":"yemeğin yerel adı","ne":"en çok 7 kelimeyle ne olduğu"}]}
Yerler 5 tane: en bilinenlerden, gidenin mutlaka hatırlayacağı. Tatlar 5 tane: o şehre ya da bölgeye özgü yemek, sokak lezzeti, tatlı. Türkçe yaz. Emin olmadığın şeyi yazma.`, true, { fast: true, maxOutputTokens: 1400 })) || {};
    const y = (s, n) => String(s || "").trim().slice(0, n), l = (v) => (Array.isArray(v) ? v : []).map(x => ({ ad: y(x?.ad, 60), ne: y(x?.ne, 80) })).filter(x => x.ad && !konuMu(`${x.ad} ${x.ne}`)).slice(0, 5);
    const simdi = bul(id);
    if (!simdi) return;
    const birlestir = (eski, yeni) => { const v = new Set((eski || []).map(x => sadeYazi(x.ad))); return [...(eski || []), ...yeni.filter(x => !v.has(sadeYazi(x.ad)))].slice(0, 12); };
    const yer = l(p.yerler), tat = l(p.tatlar);
    if (!yer.length || !tat.length) throw new Error("liste gelmedi");
    yaz(simdi, { yer: birlestir(simdi.yer, yer), tat: birlestir(birlestir(simdi.tat, gezidenTatlar(simdi.ad)), tat).slice(0, 10) });
    saveLocal();
    pushSharedToCloud();
  } catch (h) { console.warn("Dünyam:", h); if (elle) showToast("Liste hazırlanamadı, birazdan yeniden dene.", { type: "error" }); }
  finally { mesgul = ""; ciz(); if (seciliSehir && seciliSehir !== id) dunyamDoldur(seciliSehir); }
}

// ---- arama ve liste ----
const kodlar = () => [...new Set([...Object.keys(harita || SEHIRLER), ...Object.keys(SEHIRLER), ...KUCUK])].filter(k => /^[A-Z]{2}$/.test(k) && !["FK", "TF"].includes(k));
export function dunyamAra(v) {
  arama = v;
  const k = document.getElementById("dmSonuc");
  if (k) k.innerHTML = sonucHtml();
}
function sonucHtml() {
  const s = sadeYazi(arama);
  if (s.length < 2) return "";
  const u = kodlar().filter(k => sadeYazi(ulkeAdi(k)).split(" ").some(x => x.startsWith(s)) || sadeYazi(ulkeAdi(k)).startsWith(s)).slice(0, 5);
  const c = Object.entries(SEHIRLER).flatMap(([k, l]) => l.map((ad, i) => [k, ad, i])).filter(([, ad]) => sadeYazi(ad).startsWith(s)).slice(0, 6);
  const tam = c.some(([, ad]) => sadeYazi(ad) === s) || u.some(k => sadeYazi(ulkeAdi(k)) === s);
  return `<div class="card mk-liste">${u.map(k => `<div class="mk-satir"><div class="mk-bas" onclick="dunyamSec('${k}')"><span>${bayrak(k)}</span><div><b>${escapeHtml(ulkeAdi(k))}</b><small>Ülke</small></div><span class="muted">›</span></div></div>`).join("")}
    ${c.map(([k, ad, i]) => `<div class="mk-satir"><div class="mk-bas" onclick="dunyamHazir('${k}',${i})"><span>${bayrak(k)}</span><div><b>${escapeHtml(ad)}</b><small>${escapeHtml(ulkeAdi(k))}</small></div><span class="mk-yol">${bul(sehirId(k, ad)) ? "Aç" : "Gittim"}</span></div></div>`).join("")}
    ${tam ? "" : `<div class="mk-satir"><div class="mk-bas" onclick="dunyamSehirAra()"><span>🔎</span><div><b>“${escapeHtml(arama.trim())}” şehrini ara</b><small>Bulunca ülkesiyle ekler</small></div></div></div>`}</div>`;
}
export function dunyamHazir(kod, i, durum) { const ad = SEHIRLER[kod]?.[i]; if (ad) dunyamSehir(kod, ad, durum || bul(sehirId(kod, ad))?.durum || "gittim"); }
export async function dunyamSehirAra(kod = "") {
  const ad = (kod ? document.getElementById("dmSehir")?.value : arama).trim();
  if (ad.length < 2) return;
  const durum = kod && bul(`u-${kod}`)?.durum === "hayal" ? "hayal" : "gittim";
  try {
    const l = (await (await fetchWithTimeout(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(ad)}&count=8&language=tr&format=json`, {}, 8000)).json())?.results || [];
    const x = l.find(r => !kod || r.country_code === kod);
    if (x) { document.activeElement?.blur?.(); dunyamSehir(x.country_code, x.name, durum); showToast(`${x.name}, ${ulkeAdi(x.country_code)} işaretlendi.`, { type: "success" }); return; }
  } catch { /* internet yoksa ülkesi bilinen şehir yine de yazılır */ }
  if (kod) { document.activeElement?.blur?.(); dunyamSehir(kod, ad, durum); } else showToast("Bulamadım. Önce ülkesini seç, sonra şehri yaz.", { type: "error" });
}
export function dunyamSec(kod) { seciliUlke = seciliUlke === kod ? "" : kod; seciliSehir = ""; arama = ""; ciz(); if (seciliUlke) document.getElementById("dmUlke")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
export function dunyamListe() { liste = !liste; ciz(); }
export function dunyamListeden(kod) {
  const y = document.getElementById("dmListe")?.scrollTop || 0;
  if (bul(`u-${kod}`)?.durum === "gittim") dunyamUlke(kod, "gittim"); else { ulkeYaz(kod, "gittim"); navigator.vibrate?.(10); kaydet(); }
  const l = document.getElementById("dmListe");
  if (l) l.scrollTop = y;
}

// ---- harita: sürükle, iki parmakla ya da düğmeyle yakınlaş ----
const AVRUPA = [440, 75, 190, 116];
function sinir([x, y, w]) { w = Math.max(60, Math.min(1000, w)); const h = w * 0.61; return [Math.max(0, Math.min(1000 - w, x)), Math.max(-90, Math.min(520 - h, y)), w, h]; }
export function dunyamYakin(k) {
  const [x, y, w, h] = bakis, n = k === 0 ? 1000 : w * (k > 0 ? 0.6 : 1.65);
  bakis = k === 0 ? sinir([0, -90, 1000]) : sinir([x + w / 2 - n / 2, y + h / 2 - n * 0.305, n]);
  document.getElementById("dmHarita")?.setAttribute("viewBox", bakis.join(" "));
}
function haritaKur() {
  const s = document.getElementById("dmHarita");
  if (!s) return;
  const p = new Map();
  let bas = null, oynadi = false;
  const olc = () => { const l = [...p.values()]; return { x: l.reduce((a, b) => a + b[0], 0) / l.length, y: l.reduce((a, b) => a + b[1], 0) / l.length, d: l.length > 1 ? Math.hypot(l[0][0] - l[1][0], l[0][1] - l[1][1]) : 0, b: bakis }; };
  s.onpointerdown = (e) => { if (!p.size) oynadi = false; p.set(e.pointerId, [e.clientX, e.clientY]); bas = olc(); };
  s.onpointermove = (e) => {
    if (!p.has(e.pointerId)) return;
    p.set(e.pointerId, [e.clientX, e.clientY]);
    const o = olc(), r = s.getBoundingClientRect();
    if (!oynadi && Math.hypot(o.x - bas.x, o.y - bas.y) < 8 && Math.abs(o.d - bas.d) < 8) return;
    if (!oynadi) { oynadi = true; try { s.setPointerCapture(e.pointerId); } catch { /* parmak kalkmış olabilir */ } }
    const [x, y, w, h] = bas.b, n = bas.d && o.d ? Math.max(60, Math.min(1000, w * bas.d / o.d)) : w, fx = (bas.x - r.left) / r.width, fy = (bas.y - r.top) / r.height;
    bakis = sinir([x + fx * w - (o.x - r.left) / r.width * n, y + fy * h - (o.y - r.top) / r.height * n * 0.61, n]);
    s.setAttribute("viewBox", bakis.join(" "));
  };
  s.onpointerup = s.onpointercancel = (e) => { p.delete(e.pointerId); if (p.size) bas = olc(); };
  s.onclick = (e) => { const k = e.target.dataset?.k; if (!oynadi && k) dunyamSec(k); };
}
function haritaHtml() {
  if (!harita) {
    if (!haritaIstendi) { haritaIstendi = true; import("./dunya-harita.js?v=9.48.10").then(m => { harita = m.HARITA; ciz(); }).catch(() => { haritaIstendi = false; }); }
    return `<div class="dm-harita bos">Harita açılıyor…</div>`;
  }
  bakis ||= sinir(AVRUPA);
  const renk = (k) => {
    const u = bul(`u-${k}`);
    if (!u) return "";
    if (u.durum === "hayal") return `fill="#e879a6"`;
    // Şehirlerinde tamamlanan her yer ve lezzet ülkeyi biraz daha parlatır.
    const l = sehirler(k).filter(s => s.durum === "gittim"), n = l.reduce((a, s) => a + s.yer.length + s.tat.length, 0), t = l.reduce((a, s) => a + tamam(s.yer) + tamam(s.tat), 0), p = n ? t / n : 0;
    return `fill="rgb(${Math.round(190 + 65 * p)},${Math.round(136 + 72 * p)},${Math.round(38 + 52 * p)})"`;
  };
  return `<div class="dm-harita" data-kaymaz><svg id="dmHarita" viewBox="${bakis.join(" ")}" role="img" aria-label="Gezdiğimiz ülkeler haritası">${Object.entries(harita).map(([k, [, , d]]) => `<path d="${d}" ${k[0] === "_" ? "" : `data-k="${k}"`} ${renk(k)} class="${seciliUlke === k ? "secili" : ""}"/>`).join("")}</svg>
    <div><button onclick="dunyamYakin(1)" aria-label="Yakınlaş">+</button><button onclick="dunyamYakin(-1)" aria-label="Uzaklaş">−</button><button onclick="dunyamYakin(0)" aria-label="Bütün dünya">🌍</button></div></div>`;
}

// ---- parçalar ----
const halka = (p) => { const u = 2 * Math.PI * 19; return `<svg viewBox="-24 -24 48 48" width="54" height="54"><circle r="19" fill="none" stroke="#2a3448" stroke-width="5"/>${p ? `<circle r="19" fill="none" stroke="#ffc94d" stroke-width="5" stroke-linecap="round" stroke-dasharray="${u * p} ${u}" transform="rotate(-90)"/>` : ""}<text y="4" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">%${Math.round(p * 100)}</text></svg>`; };
const kimHarf = (g) => [["alperen", "A"], ["zeynep", "Z"]].filter(([k]) => g?.[k]).map(([k, h]) => `<i class="${h.toLowerCase()}" title="${profileDisplayName(k)}">${h}</i>`).join("");
function sehirHtml(id) {
  const e = bul(id);
  if (!e) return "";
  const y = tamam(e.yer), t = tamam(e.tat), n = e.yer.length + e.tat.length, bekle = mesgul === id;
  const sutun = (tur, ad) => `<div><b class="dm-sb">${ad}</b>${(e[tur] || []).map((x, i) => `<button class="dm-is ${Object.values(x.g || {}).some(Boolean) ? "oldu" : ""}" onclick="dunyamIsaret('${id}','${tur}',${i})" aria-pressed="${!!x.g?.[ben()]}"><span>${Object.values(x.g || {}).some(Boolean) ? "✓" : "○"}</span><div>${escapeHtml(x.ad)}${kimHarf(x.g)}${x.ne ? `<small>${escapeHtml(x.ne)}</small>` : ""}</div></button>`).join("")}
    <input id="dm-${tur}" placeholder="${tur === "yer" ? "Yer ekle" : "Lezzet ekle"}" enterkeyhint="done" onkeydown="if(event.key==='Enter')dunyamEkle('${id}','${tur}')" /></div>`;
  return `<div class="card"><div class="dm-bas">${halka(n ? (y + t) / n : 0)}<div><b>${escapeHtml(e.ad)} ${bayrak(e.kod)}</b><small>${e.durum === "hayal" ? "Hayaliniz" : `${y} yer, ${t} lezzet tamam`}</small></div><button class="btn btn-xs btn-ghost" onclick="dunyamSehirSil('${id}')">Kaldır</button></div>
    ${e.durum === "hayal" ? `<button class="btn btn-sm btn-green" style="width:100%;margin-top:10px;" onclick="dunyamGittik('${id}')">Artık gittik</button>` : ""}
    <div class="dm-iki">${sutun("yer", "🏛️ Gördüm")}${sutun("tat", "🍽️ Tattım")}</div>
    ${bekle ? `<div class="muted" style="margin-top:8px;">Beş yer ve beş lezzet hazırlanıyor…</div>` : e.yer.some(x => !x.elle) ? "" : `<button class="btn btn-sm btn-cyan" style="width:100%;margin-top:10px;" onclick="dunyamDoldur('${id}',true)">Beş yer ve beş lezzeti getir</button>`}
    ${e.bilgi?.length ? `<details class="dm-bilgi"><summary>❤️ Sevdiğiniz bilgiler (${e.bilgi.length})</summary>${e.bilgi.map(b => `<p>${escapeHtml(b)}</p>`).join("")}</details>` : ""}</div>`;
}
export function dunyamGittik(id) { const e = bul(id); if (e) dunyamSehir(e.kod, e.ad, "gittim"); }
function ulkeHtml() {
  const k = seciliUlke, u = bul(`u-${k}`), kayitli = sehirler(k), hazir = (SEHIRLER[k] || []).map((ad, i) => [ad, i]).filter(([ad]) => !bul(sehirId(k, ad))), hayal = u?.durum === "hayal" ? "hayal" : "gittim";
  return `<div class="card" id="dmUlke"><div class="row" style="margin-bottom:10px;"><b style="font-size:18px;">${bayrak(k)} ${escapeHtml(ulkeAdi(k))}</b><button class="btn btn-xs btn-ghost" onclick="dunyamSec('${k}')">Kapat</button></div>
    <div class="dm-iki dm-durum"><button class="${u?.durum === "gittim" ? "altin" : ""}" onclick="dunyamUlke('${k}','gittim')">${u?.durum === "gittim" ? "✓ Gittim" : "Gittim"}</button><button class="${u?.durum === "hayal" ? "pembe" : ""}" onclick="dunyamUlke('${k}','hayal')">${u?.durum === "hayal" ? "✓ Hayalim" : "Hayalim"}</button></div>
    <div class="muted" style="margin:10px 0 7px;">Hangi şehirlerine${hayal === "hayal" ? " gitmek istiyorsun" : " gittin"}? Dokun, işaretlensin.</div>
    <div class="chip-wrap">${kayitli.map(s => `<button class="chip ${seciliSehir === s.id ? "active" : ""} dm-var ${s.durum}" onclick="dunyamAc('${s.id}')">${s.durum === "hayal" ? "♡" : "✓"} ${escapeHtml(s.ad)}</button>`).join("")}${hazir.map(([ad, i]) => `<button class="chip" onclick="dunyamHazir('${k}',${i},'${hayal}')">${escapeHtml(ad)}</button>`).join("")}</div>
    <div class="row" style="gap:6px;"><input id="dmSehir" style="margin:0;flex:1;" placeholder="Başka bir şehir yaz" enterkeyhint="done" onkeydown="if(event.key==='Enter')dunyamSehirAra('${k}')" /><button class="btn btn-sm btn-ghost" onclick="dunyamSehirAra('${k}')">Ekle</button></div></div>`;
}
export function dunyamAc(id) { const e = bul(id); if (!e) return; seciliUlke = e.kod; seciliSehir = seciliSehir === id ? "" : id; ciz(); if (seciliSehir) dunyamDoldur(id); }

// Yakınlaşma haritası için (js/yakinlas.js): ülke başına durum ve o ülkeye yapılmış ya da planlanmış geziler, yenisi önce.
export function dunyamGezileri() {
  const yer = new Map([...Object.entries(SEHIRLER).flatMap(([k, s]) => s.map(x => [sadeYazi(x), k])), ...kodlar().map(k => [sadeYazi(ulkeAdi(k)), k])]), o = {};
  ulkeler().forEach(u => { o[u.kod] = { durum: u.durum, gezi: [] }; });
  (state.shared.trips || []).filter(t => t && !t.deleted && t.startDate).sort((a, b) => String(b.startDate).localeCompare(String(a.startDate))).forEach(t => {
    const l = new Set(`${t.destination || ""},${t.title || ""}`.split(/[,&/+]|\sve\s|\s-\s/).map(x => yer.get(sadeYazi(x))).filter(Boolean));
    l.forEach(k => { (o[k] ||= { durum: "", gezi: [] }).gezi.push({ id: t.id, ad: t.title || t.destination, bas: t.startDate }); if (t.startDate <= todayISO()) o[k].durum = "gittim"; });
  });
  return o;
}
export function dunyamGoster(kod) { seciliUlke = kod; seciliSehir = ""; arama = ""; ciz(); document.getElementById("dmUlke")?.scrollIntoView({ block: "nearest" }); }

// Mekanlardaki ve biten gezilerdeki ülkelerden henüz işaretlenmemiş olanlar.
function bulunanlar() {
  const ad = new Map(kodlar().map(k => [sadeYazi(ulkeAdi(k)), k])), l = new Set();
  (state.places || []).filter(p => p && !p.deleted && p.status !== "wishlist").forEach(p => { const k = ad.get(sadeYazi(p.country)); if (k) l.add(k); });
  const c = new Map(Object.entries(SEHIRLER).flatMap(([k, s]) => s.map(x => [sadeYazi(x), k])));
  (state.shared.trips || []).filter(t => t && !t.deleted && t.endDate && t.endDate < todayISO()).forEach(t => String(t.destination || t.title || "").split(/[,&/+]|\sve\s/).forEach(x => { const k = c.get(sadeYazi(x)); if (k) l.add(k); }));
  return [...l].filter(k => bul(`u-${k}`)?.durum !== "gittim");
}

// ---- sıradaki rota ----
export function dunyamRota() { rotaAcik = !rotaAcik; ciz(); }
export function dunyamRotaAyar(k, v) { rotaAyar = { ...rotaAyar, [k]: v }; ciz(); }
const rotalar = () => canli().filter(x => x.rota).sort((a, b) => (a.id < b.id ? -1 : 1));
const ikisi = (r) => r.oy?.alperen > 0 && r.oy?.zeynep > 0;
export async function dunyamRotaBul() {
  if (mesgul) return;
  if (!state.config.geminiKey) { showToast("Rota için Ayarlar'a Gemini anahtarı gerekli.", { type: "error" }); return; }
  mesgul = "rota";
  ciz();
  try {
    const g = sehirler().filter(s => s.durum === "gittim"), sev = (t) => g.flatMap(s => (s[t] || []).filter(x => Object.values(x.g || {}).some(Boolean)).map(x => x.ad)).slice(-25).join(", ") || "bilinmiyor";
    const p = extractJsonObject(await callGemini(`Türkiye'den yola çıkan bir çifte birbirinden farklı 3 gezi rotası öner. Hem gezmeyi hem yerel yemekleri tatmayı severler.
Süre ${rotaAyar.gun} gün. Bütçe: ${rotaAyar.butce}. Ağırlık: ${{ gez: "görülecek yerler", ye: "yerel yemek", ikisi: "ikisi eşit" }[rotaAyar.agirlik]}. Ay: ${new Date().toLocaleDateString("tr-TR", { month: "long" })}.
Gittikleri şehirler: ${g.map(s => s.ad).join(", ") || "bilinmiyor"}. Gittikleri ülkeler: ${ulkeler().filter(u => u.durum === "gittim").map(u => ulkeAdi(u.kod)).join(", ") || "bilinmiyor"}.
Gördükleri: ${sev("yer")}. Tattıkları: ${sev("tat")}. Hayalleri: ${canli().filter(x => x.durum === "hayal").map(x => x.ad || ulkeAdi(x.kod)).join(", ") || "yok"}.
Gittikleri şehirleri önerme. Şehir sayısı süreye uysun. "neden" gördükleri ya da tattıklarıyla bağ kursun; bilgi yoksa uydurma. SADECE JSON:
{"rotalar":[{"ad":"kısa ad","kod":"ISO 3166 iki harf","sehirler":["şehir"],"neden":"en çok 25 kelime","yer":["görülecek 3 yer"],"tat":["tadılacak 3 lezzet"],"ay":"en iyi aylar"}]}`, true, { zor: true, maxOutputTokens: 1800 })) || {};
    const y = (s, n) => String(s || "").trim().slice(0, n), l = (v, n) => (Array.isArray(v) ? v : []).map(x => y(x, 50)).filter(Boolean).slice(0, n);
    const yeni = (Array.isArray(p.rotalar) ? p.rotalar : []).map(r => ({ ad: y(r?.ad, 60), kod: y(r?.kod, 2).toUpperCase(), sehirler: l(r?.sehirler, 4), neden: y(r?.neden, 260), yer: l(r?.yer, 3), tat: l(r?.tat, 3), ay: y(r?.ay, 50) }))
      .filter(r => r.ad && /^[A-Z]{2}$/.test(r.kod) && r.sehirler.length && !konuMu(JSON.stringify(r))).slice(0, 3);
    if (!yeni.length) throw new Error("rota gelmedi");
    // İkinizin de istediği rota kalır, ötekiler yenilere yer açar.
    rotalar().filter(r => !ikisi(r)).forEach(r => yaz(r, { deleted: true }));
    const an = Date.now();
    yeni.forEach((rota, i) => yaz({ id: `r-${an}-${i}`, rota, gun: rotaAyar.gun, oy: {} }, {}));
    rotaAcik = false;
    saveLocal();
    pushSharedToCloud();
    eseBildir("🧭 Sıradaki rota", `${profileDisplayName()} üç rota buldu, sen hangisini istersin?`, { git: "seyahat" });
  } catch (h) { console.warn("Rota:", h); showToast("Rota bulunamadı, birazdan yeniden dene.", { type: "error" }); }
  mesgul = "";
  ciz();
}
export function dunyamOy(id, oy) {
  const r = bul(id);
  if (!r) return;
  const once = ikisi(r);
  yaz(r, { oy: { ...(r.oy || {}), [ben()]: r.oy?.[ben()] === oy ? 0 : oy } });
  if (!once && ikisi(bul(id))) {
    ulkeYaz(r.rota.kod, "hayal");
    navigator.vibrate?.([20, 50, 60]);
    showToast(`💞 İkiniz de istediniz: ${r.rota.ad}`, { type: "success", duration: 4500 });
    eseBildir("💞 Rota belli oldu", `İkiniz de istediniz: ${r.rota.ad}`, { git: "seyahat" });
  }
  kaydet();
}
export function dunyamGeziyeCevir(id) {
  const r = bul(id);
  if (!r) return;
  const bas = new Date(); bas.setDate(bas.getDate() + 45);
  const son = new Date(bas); son.setDate(son.getDate() + Math.max(1, r.gun || 5) - 1);
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  window.geziTaslagi({ title: r.rota.ad, destination: r.rota.sehirler.join(", "), startDate: iso(bas), endDate: iso(son) });
  showToast("Tarihleri seçip kaydet, gerisi hazır.", { duration: 4000 });
}
function rotaHtml() {
  const l = rotalar(), es = ben() === "zeynep" ? "alperen" : "zeynep", sec = (k, v, ad) => `<button class="chip ${rotaAyar[k] === v ? "active" : ""}" onclick="dunyamRotaAyar('${k}',${typeof v === "number" ? v : `'${v}'`})">${ad}</button>`;
  return `<div class="card"><div class="mk-bas" onclick="dunyamRota()"><span>🧭</span><div><b>Sırada ne var?</b><small>Gördüklerinize ve damağınıza göre üç rota</small></div><span class="mk-yol dolu">${rotaAcik ? "Kapat" : l.length ? "Yenile" : "Seç"}</span></div>
    ${rotaAcik ? `<div class="chip-wrap">${[3, 5, 7, 10].map(n => sec("gun", n, `${n} gün`)).join("")}</div><div class="chip-wrap">${sec("butce", "uygun", "Uygun")}${sec("butce", "orta", "Orta")}${sec("butce", "rahat", "Rahat")}</div><div class="chip-wrap">${sec("agirlik", "gez", "Gezmek")}${sec("agirlik", "ye", "Yemek")}${sec("agirlik", "ikisi", "İkisi de")}</div>
      <button class="btn btn-purple" onclick="dunyamRotaBul()" ${mesgul ? "disabled" : ""}>${mesgul === "rota" ? "Rotalar aranıyor…" : "Üç rota bul"}</button>` : ""}</div>
    ${l.map(r => { const o = r.oy || {}, x = r.rota; return `<div class="card dm-rota ${ikisi(r) ? "eslesti" : ""}"><div class="row"><b style="font-size:17px;">${bayrak(x.kod)} ${escapeHtml(x.ad)}</b><small class="muted">${r.gun} gün</small></div>
      <p>${escapeHtml(x.neden)}</p><small>🏛️ ${escapeHtml(x.yer.join(", "))}</small><small>🍽️ ${escapeHtml(x.tat.join(", "))}</small>${x.ay ? `<small>📅 En iyisi: ${escapeHtml(x.ay)}</small>` : ""}
      ${ikisi(r) ? `<button class="btn btn-green" style="margin-top:11px;" onclick="dunyamGeziyeCevir('${r.id}')">💞 İkiniz de istediniz, geziyi kur</button>` : `<div class="dm-iki dm-durum" style="margin-top:11px;"><button class="${o[ben()] > 0 ? "altin" : ""}" onclick="dunyamOy('${r.id}',1)">İsterim</button><button class="${o[ben()] < 0 ? "secik" : ""}" onclick="dunyamOy('${r.id}',-1)">Bana göre değil</button></div>${o[es] ? `<small>${escapeHtml(profileDisplayName(es))} ${o[ben()] ? (o[es] > 0 ? "istiyor" : "istemiyor") : "seçimini yaptı, sen de seç"}</small>` : ""}`}</div>`; }).join("")}
    ${l.length ? `<p class="muted" style="margin:0 4px 12px;font-size:12px;">Bilet almadan önce vize ve fiyatı ayrıca kontrol edin.</p>` : ""}`;
}

kartKur(() => sehirler(), (id, soz) => {
  const e = bul(id);
  if (!e) return;
  const l = e.bilgi || [];
  yaz(e, { bilgi: l.includes(soz) ? l.filter(x => x !== soz) : [...l, soz].slice(-15) });
  saveLocal();
  pushSharedToCloud();
});
export function dunyamHtml() {
  const u = ulkeler().filter(x => x.durum === "gittim"), s = sehirler().filter(x => x.durum === "gittim"), tat = s.reduce((a, x) => a + tamam(x.tat), 0), oneri = seciliUlke || liste ? [] : bulunanlar();
  const son = seciliUlke ? [] : [...s].sort((a, b) => b.updatedAt - a.updatedAt), kim = kiminle();
  setTimeout(haritaKur, 0);
  // Bir şehir açıksa deste onun, değilse bütün şehirlerin karışığıdır.
  kartKapsam(seciliSehir);
  return `<div class="mk-ust"><h2>Dünyam</h2><div class="dm-kim"><button class="${kim === "ben" ? "sec" : ""}" onclick="dunyamKim('ben')">Ben</button><button class="${kim === "ikimiz" ? "sec" : ""}" onclick="dunyamKim('ikimiz')">İkimiz</button></div></div>
    ${haritaHtml()}
    <div class="dm-sayi">${[[u.length, "ülke"], [s.length, "şehir"], [tat, "lezzet"], [`%${Math.round(u.length / 1.95)}`, "dünya"]].map(([n, ad]) => `<div><b>${n}</b>${ad}</div>`).join("")}</div>
    <input id="dmAra" value="${escapeHtml(arama)}" placeholder="Ülke ya da şehir yaz" autocomplete="off" oninput="dunyamAra(this.value)" />
    <div id="dmSonuc">${sonucHtml()}</div>
    <button class="aj-gecmis" onclick="dunyamListe()">${liste ? "Listeyi kapat" : "Ülkeleri listeden işaretle"}</button>
    ${liste ? `<div class="card"><div class="muted" style="margin-bottom:8px;">${kim === "ikimiz" ? "İkiniz için" : "Yalnız senin için"} işaretleniyor</div><div id="dmListe" class="dm-liste">${kodlar().map(k => [k, ulkeAdi(k)]).sort((a, b) => a[1].localeCompare(b[1], "tr")).map(([k, ad]) => `<button class="${bul(`u-${k}`)?.durum === "gittim" ? "altin" : ""}" onclick="dunyamListeden('${k}')">${bayrak(k)} ${escapeHtml(ad)}</button>`).join("")}</div></div>` : ""}
    ${oneri.length ? `<div class="card"><div class="muted" style="margin-bottom:8px;">Kayıtlarında geçiyor, gittiyseniz dokun</div><div class="chip-wrap" style="margin:0;">${oneri.map(k => `<button class="chip" onclick="dunyamListeden('${k}')">${bayrak(k)} ${escapeHtml(ulkeAdi(k))}</button>`).join("")}</div></div>` : ""}
    ${seciliUlke ? ulkeHtml() : ""}${seciliSehir ? sehirHtml(seciliSehir) : ""}
    ${kartHtml()}
    ${son.length ? `${son[0] && !seciliSehir ? sehirHtml(son[0].id) : ""}${son.length > 1 ? `<div class="aj-gun">Şehirleriniz</div><div class="chip-wrap">${son.slice(1).map(x => `<button class="chip dm-var gittim" onclick="dunyamAc('${x.id}')">${bayrak(x.kod)} ${escapeHtml(x.ad)} ${tamam(x.yer) + tamam(x.tat)}/${x.yer.length + x.tat.length || 10}</button>`).join("")}</div>` : ""}` : ""}
    ${u.length || s.length ? "" : `<div class="card muted">Haritada bir ülkeye dokun ya da yukarıya yaz. Gittiğin ülke altın gibi yanar.</div>`}
    ${rotaHtml()}`;
}
// Gezide "gördük" ve "tattık" denenler Dünyam'a işlenir; aynı adlı kayıt ikinci kez yazılmaz.
export function dunyamaIsle(kod, ad, yerler, tatlar) {
  const id = sehirId(kod, ad), e = bul(id) || { yer: [], tat: [], bilgi: [] }, k = (l, yeni) => {
    const c = (l || []).map(x => ({ ...x }));
    yeni.forEach(n => { const x = c.find(y => sadeYazi(y.ad) === sadeYazi(n)); if (x) x.g = { ...(x.g || {}), [ben()]: 1 }; else c.push({ ad: n, ne: "", elle: 1, g: { [ben()]: 1 } }); });
    return c;
  };
  yaz({ ...e, id, kod, ad }, { durum: "gittim", kim: kimler(e.kim), yer: k(e.yer, yerler), tat: k(e.tat, tatlar) });
  ulkeYaz(kod, "gittim");
  kaydet();
}
