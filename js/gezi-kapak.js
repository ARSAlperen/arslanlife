// Seyahat kapağı: gökyüzü gidilen şehrin o anki saatine ve havasına göre çizilir, uçak yola kalan süreye göre ilerler.
// Tadılacaklar ve günün cümlesi geziye bir kez yazılır (trip.tat, trip.soz); iki telefonda aynı görünür.
import { state, saveLocal, todayISO, daysUntil, escapeHtml, formatShortDate } from "./state.js?v=9.48.10";
import { pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { fetchWithTimeout, sadeYazi, showToast } from "./ui.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";

const DEPO = "arslanlife_sehir";
const benKim = () => (state.config.profile === "zeynep" ? "zeynep" : "alperen");
const depo = () => { try { return JSON.parse(localStorage.getItem(DEPO)) || {}; } catch { return {}; } };
let ciz = () => {}, secili = {}, bekleyen = new Set(), tatMesgul = 0;
export function kapakKancasi(cb) { ciz = cb; }

// "Viyana & Prag" iki şehirdir. Şehir alanı boşsa gezinin adına bakılır; ad şehir değilse ("Bahar tatili") hava uydurulmaz.
export function geziSehirleri(trip) {
  const yazili = (trip.destination || "").trim();
  return { kesin: !!yazili, adlar: (yazili || trip.title || "").split(/\s*(?:[,&/+;]|\s-\s|\s–\s|→|\sve\s)\s*/i).map(x => x.trim()).filter(x => x.length > 1).slice(0, 5) };
}
// Şehrin yeri bir kez bulunur, havası yarım saatte bir tazelenir.
async function sehirGetir(ad, kesin) {
  const k = sadeYazi(ad), d = depo(), e = d[k];
  if (bekleyen.has(k) || (e && Date.now() - e.ts < 30 * 60000)) return;
  bekleyen.add(k);
  try {
    let yer = e?.yer;
    if (!yer && !e?.yok) {
      const loc = (await (await fetchWithTimeout(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(ad)}&count=1&language=tr&format=json`, {}, 8000)).json())?.results?.[0];
      if (loc && (kesin || k.split(" ").includes(sadeYazi(loc.name).split(" ")[0]))) yer = { ad: loc.name, lat: loc.latitude, lng: loc.longitude, dilim: loc.timezone, ulke: loc.country_code || "" };
    }
    const c = yer && (await (await fetchWithTimeout(`https://api.open-meteo.com/v1/forecast?latitude=${yer.lat}&longitude=${yer.lng}&timezone=auto&current=temperature_2m,weather_code`, {}, 8000)).json())?.current;
    const son = depo();
    son[k] = { ts: Date.now(), ...(yer ? { yer } : { yok: true }), ...(c ? { derece: Math.round(c.temperature_2m), kod: c.weather_code } : {}) };
    localStorage.setItem(DEPO, JSON.stringify(Object.fromEntries(Object.entries(son).sort((a, b) => b[1].ts - a[1].ts).slice(0, 12))));
    ciz();
    window.kkCiz?.();
  } catch {} finally { bekleyen.delete(k); }
}
// Şehrin yeri, saati ve havası; bilinmiyorsa arkada istenir ve gelince ekran yenilenir.
export function sehirBilgisi(ad, kesin) {
  const b = depo()[sadeYazi(ad)];
  sehirGetir(ad, kesin);
  let saatYazi = "";
  if (b?.yer?.dilim) try { saatYazi = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: b.yer.dilim }).format(new Date()); } catch {}
  return b ? { ...b, saatYazi, saat: saatYazi ? Number(saatYazi.slice(0, 2)) : null } : null;
}
export function sehirSec(id) {
  const t = (state.shared.trips || []).find(x => x.id === id), n = t ? geziSehirleri(t).adlar.length : 0;
  if (n > 1) { secili[id] = ((secili[id] || 0) + 1) % n; ciz(); }
}

// ---- çizim ----
const kar = (k) => [71, 73, 75, 77, 85, 86].includes(k), yagmur = (k) => (k >= 51 && k <= 67) || (k >= 80 && k <= 82) || k >= 95;
const havaSozu = (k) => (k == null ? "" : kar(k) ? "kar yağıyor" : yagmur(k) ? "yağmur yağıyor" : k >= 45 && k <= 48 ? "sisli" : k === 3 ? "kapalı" : k === 2 ? "parçalı bulutlu" : "açık");
const cember = (cx, cy, r, n, f) => Array.from({ length: n }, (_, i) => f(cx + r * Math.cos(i * 2 * Math.PI / n), cy + r * Math.sin(i * 2 * Math.PI / n))).join("");
// Tanınan şehirlerin simgesi; zemin y = 252, sağ yanda durur.
const SIMGE = {
  dolap: (c) => `<g fill="none" stroke="${c}" stroke-width="1.6"><circle cx="312" cy="206" r="32"/>${cember(312, 206, 32, 10, (x, y) => `<path d="M312 206L${x.toFixed(1)} ${y.toFixed(1)}"/>`)}<path d="M312 206l-14 48M312 206l14 48" stroke-width="2.4"/></g>${cember(312, 206, 32, 10, (x, y) => `<rect x="${(x - 3).toFixed(1)}" y="${(y - 1).toFixed(1)}" width="6" height="6" rx="1.5" fill="#ffd98a"/>`)}`,
  kule: (c) => `<path d="M312 128l3 34c2 30 10 62 26 92h-14c-4-14-26-14-30 0h-14c16-30 24-62 26-92z" fill="${c}"/><path d="M300 200h24M294 222h36" stroke="#0004" stroke-width="2"/>`,
  kemer: (c) => `<path d="M262 252v-62q50-20 88 6v56z" fill="${c}"/>${[0, 1, 2].map(s => Array.from({ length: 6 }, (_, i) => `<path d="M${268 + i * 14} ${212 + s * 19}v-7a4 4 0 018 0v7z" fill="#0005"/>`).join("")).join("")}`,
  kubbe: (c) => `<path d="M262 252v-24h14q0-34 30-40v-8q30 8 32 48h14v24z" fill="${c}"/><path d="M254 252v-88l4-14 4 14v88zM350 252v-88l4-14 4 14v88z" fill="${c}"/>`,
  kopru: (c) => `<path d="M236 252q60-44 120 0h-10q-50-32-100 0z" fill="${c}"/><path d="M262 238v-60l8-18 8 18v54zM318 236v-54l8-18 8 18v60z" fill="${c}"/>`,
  tapinak: (c) => `${[0, 1, 2].map(i => `<path d="M${270 + i * 8} ${238 - i * 28}q${42 - i * 8} -4 ${84 - i * 16} 0l-12-14h${-(60 - i * 16)}z" fill="${c}"/><rect x="${284 + i * 6}" y="${236 - i * 28}" width="${56 - i * 12}" height="16" fill="${c}"/>`).join("")}<path d="M312 166v-24" stroke="${c}" stroke-width="3"/>`,
  degirmen: (c) => `<path d="M298 252l6-62h18l6 62z" fill="${c}"/><g stroke="${c}" stroke-width="4"><path d="M313 192l-30-30M313 192l30-30M313 192l-30 30M313 192l30 30"/></g>`,
  sutun: (c) => `<path d="M264 204l46-20 46 20v8h-92z" fill="${c}"/>${[0, 1, 2, 3, 4].map(i => `<rect x="${268 + i * 19}" y="214" width="8" height="32" fill="${c}"/>`).join("")}<rect x="262" y="246" width="96" height="8" fill="${c}"/>`,
  balon: () => [[300, 118, 20, "#e8804f"], [340, 158, 14, "#e9b44c"], [262, 164, 11, "#c86b8a"]].map(([x, y, r, c]) => `<path d="M${x} ${y - r}a${r} ${r} 0 01${r} ${r}q0 ${r * 0.9} -${r * 0.7} ${r * 1.4}h-${r * 0.6}q-${r * 0.7}-${r * 0.5}-${r * 0.7}-${r * 1.4}a${r} ${r} 0 01${r}-${r}z" fill="${c}"/><rect x="${x - r * 0.2}" y="${y + r * 1.5}" width="${r * 0.4}" height="${r * 0.35}" fill="#4a2f22"/>`).join(""),
  palmiye: (c) => `<path d="M318 252q-8-40 4-72" stroke="${c}" stroke-width="6" fill="none"/><path d="M322 180q-30-22-44 6 24-10 44-6zM322 180q30-22 40 8-22-12-40-8zM322 180q-6-32-32-26 22 6 32 26zM322 180q8-30 32-22-22 4-32 22z" fill="${c}"/>`
};
const SEHIR_SIMGE = [["dolap", "viyana|londra"], ["kule", "paris|tokyo"], ["kemer", "roma|verona"], ["kubbe", "istanbul|edirne|konya|floransa|vatikan|bursa"], ["kopru", "prag|budapeste|new york|san francisco|porto|lizbon|saraybosna|mostar"],
  ["tapinak", "kyoto|osaka|seul|bangkok|pekin|hanoi|bali"], ["degirmen", "amsterdam|rotterdam|mikonos"], ["sutun", "atina|efes|selcuk|berlin|selanik"], ["balon", "kapadokya|goreme|urgup|nevsehir"], ["palmiye", "antalya|bodrum|barselona|barcelona|dubai|marakes|miami|kas|fethiye|cesme|nice|alanya"]];
const simgeBul = (ad) => { const s = sadeYazi(ad); return SEHIR_SIMGE.find(([, l]) => l.split("|").some(x => s.includes(x)))?.[0] || ""; };
export const simgeCiz = (ad, renk) => { const s = simgeBul(ad); return s ? SIMGE[s](renk) : ""; };
// Yer adından hep aynı çıkan sayılar: her şehrin silueti farklı ama her açılışta aynıdır.
function* sayilar(ad) { let h = 2166136261; for (const c of String(ad)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); for (;;) { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; yield (h >>> 0) / 4294967296; } }

export function siluet(ad, renk, isik) {
  const g = sayilar(ad), al = () => g.next().value, bitis = simgeBul(ad) && simgeBul(ad) !== "balon" ? 262 : 356;
  let x = 0, d = "M0 330V252", pencere = "";
  while (x < bitis) {
    const w = 18 + al() * 26, h = 14 + al() * 40, y = 252 - h, son = Math.min(bitis, x + w);
    d += al() > 0.72 ? `H${x.toFixed(0)}L${((x + son) / 2).toFixed(0)} ${(y - 26).toFixed(0)}L${son.toFixed(0)} ${y.toFixed(0)}` : `H${x.toFixed(0)}V${y.toFixed(0)}H${son.toFixed(0)}`;
    if (isik) for (let i = 0; i < 3; i++) if (al() > 0.35) pencere += `<rect x="${(x + 3 + al() * Math.max(1, w - 9)).toFixed(0)}" y="${(y + 6 + al() * Math.max(2, h - 10)).toFixed(0)}" width="3.5" height="5" rx="1"/>`;
    x = son;
  }
  return `<path d="${d}V252H356V330Z" fill="${renk}"/><g fill="#ffd98a" opacity="0.5">${pencere}</g>`;
}
export function kapakSvg(ad, saat, kod, yol) {
  const gece = saat < 6 || saat >= 20, sabah = saat >= 6 && saat < 9, aksam = saat >= 17 && saat < 20, kapali = kod >= 3;
  const [a, b, c, bina] = gece ? ["#0c133c", "#33327a", "#74568c", "#1c1c4c"] : sabah ? ["#5472b8", "#e8a08f", "#f8d3a2", "#4a4470"] : aksam ? ["#27346f", "#c2627a", "#f2b27a", "#33254e"] : kapali ? ["#53657f", "#8b9cb2", "#b9c4d0", "#39475d"] : ["#1f63b8", "#5fa3dd", "#bfe0ee", "#2c4a72"];
  const g = sayilar(`${ad}-yildiz`), al = () => g.next().value, isaret = simgeBul(ad), renk = gece ? "#c98fb4" : bina;
  const gok = gece && !kapali ? Array.from({ length: 36 }, () => `<circle cx="${(al() * 356).toFixed(0)}" cy="${(al() * 170).toFixed(0)}" r="${(0.5 + al()).toFixed(1)}" opacity="${(0.3 + al() * 0.6).toFixed(2)}"/>`).join("") : "";
  const isikli = gece ? `<mask id="gkAy"><rect width="356" height="330" fill="#fff"/><circle cx="313" cy="52" r="14" fill="#000"/></mask><circle cx="320" cy="56" r="15" fill="#f4ecd2" mask="url(#gkAy)"/>` : kapali ? "" : `<circle cx="${sabah ? 70 : aksam ? 246 : 316}" cy="${sabah || aksam ? 150 : 56}" r="22" fill="#ffeab8"/>`;
  const bulut = kapali ? [[60, 60, 1], [230, 42, 0.8], [300, 96, 1.1]].map(([x, y, o]) => `<path transform="translate(${x} ${y}) scale(${o})" d="M-40 12a14 14 0 012-28 22 22 0 0142-6 18 18 0 0126 14 12 12 0 010 20z" fill="#fff" opacity="${gece ? 0.12 : 0.35}"/>`).join("") : "";
  const yagan = kar(kod) || yagmur(kod) ? `<g class="gk-${kar(kod) ? "kar" : "yagmur"}">${Array.from({ length: 30 }, () => { const x = (al() * 356).toFixed(0), y = (al() * 230 - 230).toFixed(0), z = `style="animation-delay:-${(al() * 6).toFixed(1)}s"`; return kar(kod) ? `<circle ${z} cx="${x}" cy="${y}" r="${(1 + al() * 1.3).toFixed(1)}"/>` : `<path ${z} d="M${x} ${y}l-3 11"/>`; }).join("")}</g>` : "";
  // Uçağın yolu: (18,118) ile (338,118) arasında yay; yol 0-1 arasında.
  const t = Math.min(1, Math.max(0, yol)), nokta = (u) => [18 + 320 * u, 118 - 4 * 38 * u * (1 - u)], [ux, uy] = nokta(t), aci = Math.atan2(-152 * (1 - 2 * t), 320) * 180 / Math.PI;
  const gecen = Array.from({ length: 13 }, (_, i) => nokta(t * i / 12)).map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
  const ucak = yol < 0 ? "" : `<path d="M18 118Q178 42 338 118" fill="none" stroke="#fff" stroke-opacity="0.45" stroke-width="2" stroke-dasharray="2 6"/><path d="${gecen}" fill="none" stroke="#fff" stroke-width="2.5"/><circle cx="18" cy="118" r="4" fill="#fff"/><circle cx="338" cy="118" r="4" fill="#ffd98a"/><path transform="translate(${ux.toFixed(1)} ${uy.toFixed(1)}) rotate(${aci.toFixed(1)}) scale(1.15)" d="M14 0L-8-3l-5-7h-4l3 9-9 1v2l9 1-3 9h4l5-7z" fill="#fff"/>`;
  return `<svg class="gk-resim" viewBox="0 0 356 330" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><defs><linearGradient id="gkGok" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="0.55" stop-color="${b}"/><stop offset="0.78" stop-color="${c}"/></linearGradient><linearGradient id="gkAlt" x2="0" y2="1"><stop offset="0.5" stop-color="#0a0f18" stop-opacity="0"/><stop offset="0.86" stop-color="#0a0f18" stop-opacity="0.72"/><stop offset="1" stop-color="#0a0f18"/></linearGradient></defs>
    <rect width="356" height="330" fill="url(#gkGok)"/><g fill="#fff">${gok}</g>${isikli}${bulut}${siluet(ad, bina, gece || aksam)}${isaret ? SIMGE[isaret](renk) : ""}${yagan}<rect width="356" height="330" fill="url(#gkAlt)"/>${ucak}</svg>`;
}

// ---- kapak ----
export function kapakHtml(trip) {
  const { kesin, adlar } = geziSehirleri(trip), sira = (secili[trip.id] || 0) % Math.max(1, adlar.length), ad = adlar[sira] || trip.title, bilgi = depo()[sadeYazi(ad)];
  if (adlar.length) sehirGetir(ad, kesin);
  const bugun = todayISO(), kalan = daysUntil(trip.startDate), uzunluk = Math.round((Date.parse(trip.endDate) - Date.parse(trip.startDate)) / 86400000) + 1;
  const yolda = bugun >= trip.startDate && bugun <= trip.endDate, bitti = bugun > trip.endDate;
  let saat = new Date().getHours(), saatYazi = "";
  if (bilgi?.yer?.dilim) try {
    saatYazi = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: bilgi.yer.dilim }).format(new Date());
    saat = Number(saatYazi.slice(0, 2));
  } catch {}
  // Uçak geziyi yazdığın günden kalkışa kadar yol alır; en az 30 günlük yol sayılır ki son dakika gezilerinde de ilerlesin.
  const toplam = Math.min(180, Math.max(30, Math.round((Date.parse(trip.startDate) - trip.id) / 86400000))), yol = bitti || yolda ? -1 : 1 - Math.min(1, kalan / toplam);
  const buyuk = bitti ? "Döndünüz" : yolda ? `${1 - kalan}. gün` : kalan === 0 ? "Bugün" : `${kalan} gün`;
  const an = bilgi?.yer ? `${bilgi.yer.ad}: saat ${saatYazi}${bilgi.derece != null ? `, ${bilgi.derece} derece, ${havaSozu(bilgi.kod)}` : ""}` : `${uzunluk} günlük gezi`;
  return `<div class="gk" onclick="sehirSec(${trip.id})">
    ${kapakSvg(ad, saat, bilgi?.kod ?? 0, yol)}
    <div class="gk-ust" onclick="event.stopPropagation()"><button class="btn btn-xs btn-ghost" onclick="toggleTripEdit(${trip.id})" aria-label="Geziyi düzenle">✏️</button><button class="btn btn-xs btn-ghost" onclick="toggleNewTripForm()" aria-label="Yeni gezi">＋</button></div>
    <div class="gk-yazi"><div class="gk-gun">${buyuk}</div><div class="gk-ad">${escapeHtml(trip.title)}</div><div class="gk-an">${formatShortDate(trip.startDate)} – ${formatShortDate(trip.endDate)}</div><div class="gk-an">${escapeHtml(an)}${adlar.length > 1 ? ` <span class="gk-nokta">${adlar.map((_, i) => `<i class="${i === sira ? "sec" : ""}"></i>`).join("")}</span>` : ""}</div></div>
  </div>`;
}

// ---- tadılacaklar ve günün cümlesi ----
const kaydet = (trip) => { trip.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(); ciz(); };
export async function tatHazirla(id, elle = false) {
  const trip = (state.shared.trips || []).find(x => x.id === id && !x.deleted), sehir = trip && geziSehirleri(trip).adlar.join(", ");
  if (!sehir || tatMesgul || !state.config.geminiKey) { if (elle && !state.config.geminiKey) showToast("Bunun için Ayarlar'a Gemini anahtarı gerekli.", { type: "error" }); return; }
  const iz = `arslanlife_tat_${id}`;
  if (!elle && localStorage.getItem(iz) === todayISO()) return; // olmadıysa kendiliğinden günde bir kez denenir
  localStorage.setItem(iz, todayISO());
  tatMesgul = id;
  ciz();
  try {
    const p = extractJsonObject(await callGemini(`"${sehir}" gezisine giden, yerel yemekleri tatmayı seven bir çift için SADECE şu JSON'u döndür:
{"sehirMi":true,"tatlar":[{"ad":"yemeğin yerel adı","sehir":"hangi şehir","ne":"en çok 8 kelimeyle ne olduğu"}],"cumleler":[{"dil":"BCP47 kodu, örn. de-AT","soz":"yerel dilde kısa cümle","okunus":"Türkçe okunuşu","anlam":"Türkçesi"}]}
Tatlar: 6 tane, gerçekten o şehre özgü yemek, sokak lezzeti ve tatlı. Cümleler: 7 tane, lokantada, yolda ve teşekkür ederken işe yarayan. Türkçe konuşulan yerse cumleler boş dizi olsun. Yer adı yoksa sehirMi false olsun. Emin olmadığın şeyi yazma.`, true)) || {};
    if (p.sehirMi === false) throw new Error("gezinin şehrini ✏️ ile yaz");
    const y = (x, n) => String(x || "").trim().slice(0, n), eski = new Map((trip.tat || []).filter(t => t.kim || t.elle).map(t => [sadeYazi(t.ad), t]));
    const tat = (p.tatlar || []).map((t, i) => ({ id: Date.now() + i, ad: y(t?.ad, 50), sehir: y(t?.sehir, 40), ne: y(t?.ne, 90) })).filter(t => t.ad && !konuMu(`${t.ad} ${t.ne}`) && !eski.has(sadeYazi(t.ad))).slice(0, 8);
    if (!tat.length) throw new Error("liste gelmedi");
    trip.tat = [...eski.values(), ...tat];
    trip.soz = (p.cumleler || []).map(c => ({ dil: y(c?.dil, 10), soz: y(c?.soz, 90), okunus: y(c?.okunus, 90), anlam: y(c?.anlam, 90) })).filter(c => c.soz && c.anlam && !konuMu(c.anlam)).slice(0, 10);
    trip.tatYer = sehir;
    kaydet(trip);
  } catch (e) { if (elle) showToast(`Liste hazırlanamadı: ${e.message || "bağlantı"}`, { type: "error" }); } finally { tatMesgul = 0; ciz(); }
}
export function tatIsaretle(id, tatId) {
  const trip = (state.shared.trips || []).find(x => x.id === id), t = trip?.tat?.find(x => x.id === tatId);
  if (!t) return;
  if (t.kim) { delete t.kim; delete t.tarih; } else { t.kim = benKim(); t.tarih = todayISO(); navigator.vibrate?.(15); }
  kaydet(trip);
}
export function tatEkle(id) {
  const trip = (state.shared.trips || []).find(x => x.id === id), ad = (document.getElementById("gkTat")?.value || "").trim().slice(0, 50);
  if (!trip || !ad) return;
  document.activeElement?.blur?.();
  (trip.tat ||= []).push({ id: Date.now(), ad, sehir: "", ne: "", elle: true });
  kaydet(trip);
}
export function sozOku(id) {
  const c = gununSozu((state.shared.trips || []).find(x => x.id === id));
  if (!c || !("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(c.soz), { lang: c.dil || "en-US", rate: 0.85 }));
}
const gununSozu = (trip) => { const l = trip?.soz || []; return l.length ? l[Math.floor(Date.parse(todayISO()) / 86400000) % l.length] : null; };
export function geziPuan(id, puan) {
  const trip = (state.shared.trips || []).find(x => x.id === id);
  if (!trip) return;
  trip.puan = { ...(trip.puan || {}), [benKim()]: puan };
  kaydet(trip);
}
export function geziAni(id, alan, deger) {
  const trip = (state.shared.trips || []).find(x => x.id === id);
  if (!trip || !["enYer", "enLokma"].includes(alan)) return;
  trip[alan] = String(deger || "").trim().slice(0, 120);
  kaydet(trip);
}

export function kapakAltHtml(trip) {
  const tat = trip.tat || [], tadilan = tat.filter(t => t.kim).length, c = gununSozu(trip), bitti = todayISO() > trip.endDate, sehirler = geziSehirleri(trip).adlar.join(", ");
  if (!bitti && sehirler && (!tat.some(t => !t.elle) || (trip.tatYer && trip.tatYer !== sehirler))) setTimeout(() => tatHazirla(trip.id), 0);
  const ben = trip.puan?.[benKim()] || 0, es = trip.puan?.[benKim() === "zeynep" ? "alperen" : "zeynep"] || 0;
  return `${bitti ? `<div class="card"><div style="font-weight:700;margin-bottom:8px;">Nasıl geçti? Puanın ${ben || "yok"}${es ? `, eşinin ${es}` : ""}</div>
      <div class="gk-puan">${Array.from({ length: 10 }, (_, i) => `<button class="${i < ben ? "sec" : ""}" onclick="geziPuan(${trip.id},${i + 1})">${i + 1}</button>`).join("")}</div>
      <input placeholder="En sevdiğin yer" value="${escapeHtml(trip.enYer || "")}" onchange="geziAni(${trip.id},'enYer',this.value)" />
      <input style="margin-bottom:0;" placeholder="En iyi lokma" value="${escapeHtml(trip.enLokma || "")}" onchange="geziAni(${trip.id},'enLokma',this.value)" /></div>` : ""}
    <div class="card"><div class="row" style="margin-bottom:9px;"><div style="font-weight:700;">🍽️ ${bitti ? "Tattıklarınız" : "Tatmadan dönme"}</div><span class="muted">${tadilan} / ${tat.length}</span></div>
      ${tat.map(t => `<div class="gk-tat ${t.kim ? "oldu" : ""}" onclick="tatIsaretle(${trip.id},${t.id})"><span class="check-btn check-btn-sm ${t.kim ? "done" : ""}">✓</span><div><b>${escapeHtml(t.ad)}</b>${t.ne ? `<div class="muted">${escapeHtml(t.ne)}</div>` : ""}</div></div>`).join("") || `<div class="muted" style="margin-bottom:8px;">${tatMesgul === trip.id ? "⏳ Liste hazırlanıyor..." : "Şehrin lezzetleri burada durur, tattıkça işaretlersin."}</div>`}
      <div class="row" style="gap:6px;margin-top:8px;"><input id="gkTat" style="margin:0;flex:1;" placeholder="Bir lezzet ekle" onkeydown="if(event.key==='Enter')tatEkle(${trip.id})" /><button class="btn btn-sm btn-ghost" onclick="tatEkle(${trip.id})">Ekle</button>${tat.length || tatMesgul ? "" : `<button class="btn btn-sm btn-cyan" onclick="tatHazirla(${trip.id},true)">Öner</button>`}</div></div>
    ${c && !bitti ? `<div class="card row" style="gap:10px;"><div style="flex:1;min-width:0;"><div class="muted">Günün cümlesi: ${escapeHtml(c.anlam)}</div><div style="font-weight:700;font-size:16px;margin-top:2px;">${escapeHtml(c.soz)}</div>${c.okunus ? `<div class="muted">Okunuşu: ${escapeHtml(c.okunus)}</div>` : ""}</div><button class="btn btn-sm btn-ghost" onclick="sozOku(${trip.id})" aria-label="Sesli oku">🔊</button></div>` : ""}`;
}
