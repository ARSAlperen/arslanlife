// Bitki sesi (susayan bitkinin odaya bakan penceresi), parmak testi, hasta odası ve taşınma haftası.
// Bitkinin ek alanları: toprak (bitki.js), hasta { bas, gunler: [{ gun, hal, soz }] }, balkon true|false, tasindi.
// Hasta fotoğrafları ortak belgeyi şişirmesin diye rooms/{oda}/radar/bitki_<id> içindedir: { fotolar: [{ gun, foto }] }.
import { state, saveLocal, todayISO, escapeHtml, formatShortDate } from "./state.js?v=9.48.10";
import { pushSharedToCloud, radarOku, radarYaz } from "./firebase.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { panelEkle, kutuEkle } from "./panel.js?v=9.48.10";
import { showToast, sadeYazi } from "./ui.js?v=9.48.10";
import { gunEkle } from "./brifing.js?v=9.48.10";
import { resimAc, kucult } from "./ev-esya.js?v=9.48.10";
import { activePlants, sulamaKalan, triggerRender, daysSince } from "./bitki.js?v=9.48.10";

const bul = (id) => activePlants().find(p => p.id === id);
const kaydet = (p) => { p.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(); };
const ciz = () => { triggerRender(); window.kkCiz?.(); };
const sec = (l, tuz) => l[[...`${todayISO()}${tuz}`].reduce((t, c) => (Math.imul(t, 31) + c.charCodeAt(0)) >>> 0, 3) % l.length];

// ---- 26.1 çizim: üç tür gövde. Yapraklar diriyken yukarı bakar, susayınca iner (--dus 0..1). ----
function govde(p) {
  const s = sadeYazi(`${p.name} ${p.species || ""}`);
  if (/orkide|cicek|cicegi|menekse|gul|lale|begonya|sardunya/.test(s)) return "cicek";
  if (/kaktus|pasa kilici|sansevieria|aloe|yesim|echeveria|haworthia|sukulent|zamia/.test(s)) return "etli";
  return "yaprak";
}
const YAPRAK = "M0 0C-13 -8 -15 -27 0 -40C15 -27 13 -8 0 0Z";
export function bitkiCiz(p, kalan = sulamaKalan(p)) {
  const dus = kalan > 1 ? 0 : kalan === 1 ? 0.12 : Math.min(1, 0.45 + -kalan * 0.12), tur = govde(p), renk = dus > 0.8 ? ["#a08b45", "#8a7436"] : dus > 0.3 ? ["#8aa14a", "#718a3c"] : ["#3f9d57", "#2f7f45"];
  const y = (x, aci, en, i) => `<g transform="translate(${x} ${78 - i * 3})"><g class="by-yap" style="--aci:${aci}deg;--ek:${(aci < 0 ? -1 : 1) * (tur === "etli" ? 26 : 74)}deg"><path d="${tur === "etli" ? "M-4 0C-7 -20 -5 -38 0 -48C5 -38 7 -20 4 0Z" : YAPRAK}" transform="scale(${en})" fill="${renk[i % 2]}"/><path d="M0 0V${-34 * en}" stroke="rgba(255,255,255,.35)" stroke-width="1"/></g></g>`;
  const l = tur === "etli" ? [[-7, -20, 0.9], [7, 20, 0.9], [-2, -7, 1.1], [3, 8, 1.05]] : [[-3, -62, 0.8], [3, 62, 0.8], [-2, -36, 1], [2, 36, 1], [0, -4, 1.1]];
  return `<svg class="by-bitki" viewBox="-44 0 88 112" style="--dus:${dus}" aria-hidden="true">${l.map(([x, a, e], i) => y(x, a, e, i)).join("")}${tur === "cicek" ? `<g transform="translate(0 74)"><g class="by-yap" style="--aci:8deg;--ek:58deg"><path d="M0 0C1 -20 -2 -36 0 -52" stroke="${renk[1]}" stroke-width="2.4" fill="none"/>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-60" rx="5" ry="8" transform="rotate(${a} 0 -53)" fill="#f472b6"/>`).join("")}<circle cx="0" cy="-53" r="4" fill="#fde047"/></g></g>` : ""}<path d="M-19 76H19L14 108H-14Z" fill="#d9643a"/><path d="M-22 74H22V82H-22Z" fill="#c2522b"/></svg>`;
}
const SOZ = {
  susuz: ["Yapraklarım aşağı bakıyor, fark ettin mi?", "Parmağını toprağıma sok, ne demek istediğimi anlarsın.", "Bir bardak su. Yanında sohbet de olur.", "Sesim çıkmıyor diye keyfim yerinde sanma."],
  iyi: ["Buradan salon pek güzel görünüyor.", "Bugün bir şey istemiyorum, geç otur.", "Yeni yaprak çalışıyorum, rahatsız etme.", "Suyum tamam. Biraz ışık sohbeti yapalım."]
};
let pencere = 0, pencereAn = 0, suland = 0; // seçili bitki iki dakika açık kalır, sonra en susuzu gelir
const sirali = () => activePlants().map(p => ({ p, k: sulamaKalan(p) })).sort((a, b) => a.k - b.k);
export function bitkiPencere(id) { pencere = id; pencereAn = Date.now(); suland = 0; window.kkPanel?.("bitkisesi"); }
export function bitkiSuVer(id) {
  const p = bul(id);
  if (!p) return;
  const eski = { lastWatered: p.lastWatered, toprak: p.toprak || null, sulamaSor: p.sulamaSor };
  Object.assign(p, { lastWatered: todayISO(), toprak: null, sulamaSor: false });
  kaydet(p); pencere = id; suland = Date.now();
  // Yaprak gözünün önünde doğrulsun: ekran yeniden çizilmeden yalnız duruşu değişir.
  const b = document.querySelector(".by-pencere .by-bitki");
  if (b) { document.querySelector(".by-pencere").classList.add("yagiyor"); b.style.setProperty("--dus", 0); setTimeout(ciz, 2600); } else ciz();
  showToast(`💧 ${p.name} sulandı.`, { type: "success", undoLabel: "Geri al", duration: 6000, onUndo: () => { suland = 0; Object.assign(p, eski); kaydet(p); ciz(); } });
}
const testHtml = (p) => `<div class="by-test"><span>☝️ Parmağını iki boğum toprağa sok:</span><button onclick="toprakTesti(${p.id},'kuru')">Kuru</button><button onclick="toprakTesti(${p.id},'nemli')">Nemli</button></div>`;
function pencereHtml({ p, k }) {
  const susuz = k <= 0, kuru = p.toprak?.hal === "kuru" && k <= 0, soz = suland && Date.now() - suland < 60000 ? "Oh. Şimdi dünya daha dik duruyor." : kuru ? "Kuruyum dedim sana. Bardak nerede?" : sec(susuz ? SOZ.susuz : SOZ.iyi, p.id);
  return `<div class="by-pencere ${susuz ? "susuz" : ""}"><div class="by-oda"><i class="by-lamba"></i><i class="by-koltuk"></i></div><div class="by-damla">${"<i></i>".repeat(7)}</div>${bitkiCiz(p, k)}<div class="by-esik"></div><p>${escapeHtml(soz)}</p></div>
    <div class="by-alt"><b>${escapeHtml(p.name)}</b><small>${susuz ? kuru ? "Toprağı kuru" : "Toprağına bakma günü" : `${k} gün sonra bakılacak`} · ${daysSince(p.lastWatered) > 90 ? "son sulama bilinmiyor" : daysSince(p.lastWatered) === 0 ? "bugün sulandı" : `${daysSince(p.lastWatered)} gün önce sulandı`}</small></div>
    ${kuru ? "" : testHtml(p)}<div class="kk-dugmeler"><button class="kk-d ${kuru ? "dolu" : ""}" onclick="bitkiSuVer(${p.id})">💧 Suladım</button><button class="kk-d" onclick="kkPanelKapat();openApp('akilliev');setSmartHomeSubTab('bitkiler')">Bakım sayfası</button></div>`;
}
panelEkle("bitkisesi", () => {
  if (Date.now() - pencereAn > 120000) pencere = 0;
  const l = sirali(), s = l.find(x => x.p.id === pencere) || l[0];
  if (s) { pencere = s.p.id; pencereAn = Date.now(); }
  return { ad: "🪴 Bitki penceresi", ic: !s ? `<p class="muted">Henüz bitki yok. Fotoğrafını çek, pencereye yerleşsin.</p><div class="kk-dugmeler"><button class="kk-d dolu" onclick="kkPanelKapat();openApp('akilliev');setSmartHomeSubTab('bitkiler')">Bitki ekle</button></div>`
    : `${pencereHtml(s)}${l.length > 1 ? `<div class="by-sira">${l.map(x => `<button class="${x === s ? "sec" : ""} ${x.k <= 0 ? "susuz" : ""}" onclick="bitkiPencere(${x.p.id})">${bitkiCiz(x.p, x.k)}<small>${escapeHtml(x.p.name)}</small></button>`).join("")}</div>` : ""}` };
}, { ortak: true });
kutuEkle("bitkisesi", () => {
  const l = sirali(), s = l.filter(x => x.k <= 0), h = l.filter(x => x.p.hasta), t = l.map(x => tasinma(x.p)).find(x => x?.simdi);
  return [s.length ? "🥀" : "🪴", "Bitki penceresi", !l.length ? "Pencere boş" : s.length ? `${s[0].p.name}: toprağına bak` : t ? t.kisa : h.length ? `${h[0].p.name} dinleniyor` : "Hepsi diri"];
});

// ---- 26.3 hasta odası ----
const fotolar = {}; // id → { yuklendi, l: [{ gun, foto }] }
async function fotoOku(id) {
  if (fotolar[id]) return;
  fotolar[id] = { l: [] };
  const v = await radarOku(`bitki_${id}`);
  if (v?.fotolar) { fotolar[id].l = birles(v.fotolar, fotolar[id].l); ciz(); }
}
const birles = (a, b) => [...new Map([...(a || []), ...(b || [])].filter(x => x?.gun && x.foto).map(x => [x.gun, x])).values()].sort((x, y) => x.gun.localeCompare(y.gun));
// En çok 14 kare: ilki her zaman kalır, iyileşme onunla ölçülür.
const seyrelt = (l) => (l.length <= 14 ? l : [l[0], ...l.slice(-13)]);
async function fotoYaz(id, foto) {
  const uzak = await radarOku(`bitki_${id}`), l = seyrelt(birles([...(uzak?.fotolar || []), ...(fotolar[id]?.l || [])], [{ gun: todayISO(), foto }]));
  fotolar[id] = { l };
  ciz();
  if (!await radarYaz(`bitki_${id}`, { fotolar: l })) showToast("Fotoğraf buluta gitmedi, yalnız şimdilik görünür.");
}
export async function bitkiHasta(id, b64 = "") {
  const p = bul(id);
  if (!p || p.hasta) return;
  p.hasta = { bas: todayISO(), gunler: [] };
  kaydet(p); ciz();
  if (b64) resimAc(await (await fetch(`data:image/jpeg;base64,${b64}`)).blob()).then(r => fotoYaz(id, kucult(r, 480, 0.6))).catch(() => {});
  showToast(`${p.name} hasta odasına alındı. Her gün tek foto yeter.`, { undoLabel: "Geri al", duration: 6000, onUndo: () => { p.hasta = null; kaydet(p); ciz(); } });
}
export function bitkiTaburcu(id) {
  const p = bul(id), eski = p?.hasta;
  if (!eski) return;
  p.hasta = null;
  p.gecmis = [...(p.gecmis || []), { bas: eski.bas, bit: todayISO() }].slice(-5);
  kaydet(p); ciz();
  showToast(`🎉 ${p.name} taburcu oldu.`, { type: "success", undoLabel: "Geri al", duration: 6000, onUndo: () => { p.hasta = eski; p.gecmis = p.gecmis.slice(0, -1); kaydet(p); ciz(); } });
}
let bakiyor = 0;
export async function hastaFoto(id, event) {
  const f = event?.target?.files?.[0], p = bul(id);
  if (event?.target) event.target.value = "";
  if (!f || !p?.hasta || bakiyor) return;
  bakiyor = id; ciz();
  try {
    await fotoOku(id);
    const r = await resimAc(f), foto = kucult(r, 480, 0.6), once = fotolar[id].l.filter(x => x.gun < todayISO()).at(-1);
    await fotoYaz(id, foto);
    let k = null;
    if (state.config.geminiKey) {
      const ek = (x) => ({ inlineData: { mimeType: "image/jpeg", data: x.split(",")[1] } });
      k = extractJsonObject(await callGemini([{ text: `Hasta bir ev bitkisi izleniyor: ${p.name} (${p.species || "tür bilinmiyor"}). Teşhis: ${String(p.lastDiagnosis?.text || "yok").slice(0, 500)}
${once ? `İlk resim ${once.gun} gününden, ikinci resim bugünden. İkisini karşılaştır.` : "Bugünün resmi, ilk kayıt."} Işık ve açı farkını hastalık sanma; emin değilsen "ayni" de. SADECE JSON: {"hal":"iyi|ayni|kotu","soz":"en çok 18 kelime, ne değişti","bugun":"bugün yapılacak tek iş, en çok 14 kelime"}` }, ...(once ? [ek(once.foto)] : []), ek(foto)], true, { fast: true, maxOutputTokens: 300 }));
    }
    const g = { gun: todayISO(), hal: ["iyi", "ayni", "kotu"].includes(k?.hal) && once ? k.hal : "", soz: String(k?.soz || "").slice(0, 160), bugun: String(k?.bugun || "").slice(0, 120) };
    p.hasta.gunler = [...(p.hasta.gunler || []).filter(x => x.gun !== g.gun), g].slice(-14);
    kaydet(p);
  } catch { showToast("Fotoğraf kaydedildi, karşılaştırmayı şu an yapamadım."); }
  bakiyor = 0; ciz();
}
export function hastaHal(id, hal) {
  const p = bul(id);
  if (!p?.hasta) return;
  const l = p.hasta.gunler ||= [], g = l.find(x => x.gun === todayISO());
  if (g) g.hal = hal; else l.push({ gun: todayISO(), hal, soz: "", bugun: "" });
  kaydet(p); ciz();
}
const HAL = { iyi: ["📈", "daha iyi"], ayni: ["➖", "aynı"], kotu: ["📉", "daha kötü"] };
function hastaHtml(p) {
  fotoOku(p.id);
  const l = fotolar[p.id]?.l || [], g = p.hasta.gunler || [], son = g.at(-1), bugunVar = l.some(x => x.gun === todayISO()), gun = daysSince(p.hasta.bas) + 1, iyi = g.slice(-3).length === 3 && g.slice(-3).every(x => x.hal === "iyi");
  return `<div class="by-hasta"><div class="by-hbas">${bitkiCiz(p, p.hasta && son?.hal === "iyi" ? 3 : 0)}<div><b>${escapeHtml(p.name)}</b><small>Hasta odasında ${gun}. gün${son?.hal ? `, ${HAL[son.hal][1]}` : ""}</small></div></div>
    ${l.length ? `<div class="by-film">${l.map(x => `<figure><img src="${escapeHtml(x.foto)}" alt="${escapeHtml(formatShortDate(x.gun))}"><figcaption>${HAL[g.find(y => y.gun === x.gun)?.hal]?.[0] || ""} ${formatShortDate(x.gun)}</figcaption></figure>`).join("")}</div>` : ""}
    ${son?.soz ? `<p>${escapeHtml(son.soz)}</p>` : ""}${son?.bugun && son.gun === todayISO() ? `<p class="by-is">Bugün: ${escapeHtml(son.bugun)}</p>` : ""}
    ${iyi ? `<p class="by-is">Üç gündür toparlıyor. Taburcu etmeye hazır görünüyor.</p>` : ""}
    <div class="cz-cip"><label class="kk-d ${bugunVar ? "" : "dolu"}">${bakiyor === p.id ? "Bakıyorum…" : bugunVar ? "Bugünü yeniden çek" : "📸 Bugünün fotoğrafı"}<input type="file" accept="image/*" capture="environment" hidden onchange="hastaFoto(${p.id}, event)" /></label>${bugunVar || l.length > 1 ? Object.entries(HAL).map(([k, [i, ad]]) => `<button class="${son?.gun === todayISO() && son.hal === k ? "dolu" : ""}" onclick="hastaHal(${p.id},'${k}')">${i} ${ad}</button>`).join("") : ""}<button onclick="bitkiTaburcu(${p.id})">İyileşti</button></div></div>`;
}

// ---- 26.6 taşınma haftası: son üç yılın gece sıcaklıklarından, yakın günlerde tahminden ----
// Eşik: gece bunun altına düşerse bitki dışarıda durmaz.
const esik = (p) => { const s = sadeYazi(`${p.name} ${p.species || ""}`); return /kaktus|sukulent|echeveria|sardunya|lavanta|zakkum|zeytin|biberiye/.test(s) ? 7 : /orkide|calathea|kalatya|maranta|difenbahya|areka/.test(s) ? 15 : 12; };
const IKLIM = "arslanlife_bitki_iklim";
let iklim = null, araniyor = false;
try { iklim = JSON.parse(localStorage.getItem(IKLIM)); } catch {}
const yer = () => { const w = state.weather || {}, l = (w.locations || []).find(x => x.id === w.selectedId) || w.lastGps || (w.locations || [])[0]; return Number.isFinite(l?.lat) && Number.isFinite(l?.lng) ? { lat: +l.lat.toFixed(1), lng: +l.lng.toFixed(1) } : null; };
// haftalar[0..51]: o haftanın gece en düşüğü (üç yılın ortalaması)
async function iklimAl() {
  const y = yer();
  if (!y || araniyor || (iklim?.yer === `${y.lat},${y.lng}` && Date.now() - iklim.t < 120 * 864e5)) return;
  araniyor = true;
  try {
    const yil = new Date().getFullYear(), r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=${y.lat}&longitude=${y.lng}&start_date=${yil - 3}-01-01&end_date=${yil - 1}-12-31&daily=temperature_2m_min&timezone=auto`), d = (await r.json()).daily, t = Array.from({ length: 52 }, () => []);
    d.time.forEach((g, i) => { const v = d.temperature_2m_min[i]; if (v != null) t[haftaNo(g)].push(v); });
    if (t.every(x => x.length > 5)) { iklim = { yer: `${y.lat},${y.lng}`, t: Date.now(), h: t.map(x => Math.round(x.reduce((a, b) => a + b, 0) / x.length * 10) / 10) }; localStorage.setItem(IKLIM, JSON.stringify(iklim)); ciz(); }
  } catch {}
}
const haftaNo = (g) => Math.min(51, Math.floor((Date.parse(`${g}T12:00:00Z`) - Date.parse(`${g.slice(0, 4)}-01-01T00:00:00Z`)) / 864e5 / 7));
const haftaGunu = (yil, n) => new Date(Date.UTC(yil, 0, 1 + n * 7)).toISOString().slice(0, 10);
const haftaAdi = (g) => { const a = new Date(`${g}T12:00:00`), b = new Date(`${gunEkle(g, 6)}T12:00:00`), ay = (d) => d.toLocaleDateString("tr-TR", { month: "long" }); return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${ay(b)}` : `${a.getDate()} ${ay(a)} – ${b.getDate()} ${ay(b)}`; };
function tahminGece() { try { const d = Object.values(JSON.parse(localStorage.getItem("arslanlife_weather_cache_v1") || "{}")).sort((a, b) => (b?.fetchedAt || 0) - (a?.fetchedAt || 0))[0]?.data?.daily, b = todayISO(); return (d?.time || []).map((g, i) => ({ g, d: d.temperature_2m_min[i] })).filter(x => x.g >= b && x.d != null); } catch { return []; } }
const disarida = (p) => /balkon|teras|bahce|disari/.test(sadeYazi(p.location));
// { soz, kisa, simdi, hedef: "balkon"|"ice" } ya da null
export function tasinma(p) {
  if (p.balkon === false && !disarida(p)) return null;
  const e = esik(p), gece = tahminGece(), soguk = gece.find(x => x.d < e), dis = disarida(p);
  if (dis && soguk) return { simdi: true, hedef: "ice", kisa: `${p.name} içeri girsin`, soz: `${formatShortDate(soguk.g)} gecesi ${Math.round(soguk.d)} dereceye iniyor. ${p.name} ondan önce içeri girsin.` };
  if (!iklim?.h) return { soz: "Bu şehrin gece sıcaklıklarını öğrenince haftasını söyleyeceğim." };
  const h = iklim.h, bugun = todayISO(), yil = +bugun.slice(0, 4), n = haftaNo(bugun);
  // Çıkış: ortalaması eşiğin 1 derece üstüne geçen ve sonrası da öyle kalan ilk hafta. Dönüş: yazdan sonra altına inen ilk haftadan bir önceki.
  const cik = h.findIndex((v, i) => i < 30 && h.slice(i, 30).every(x => x >= e + 1)), don = h.findIndex((v, i) => i > 30 && v < e + 1);
  if (cik < 0 || don < 0) return { soz: `Buranın geceleri ${p.name} için serin kalıyor. Hep içeride dursun.` };
  if (dis) return n >= don - 1 || n < cik ? { simdi: true, hedef: "ice", kisa: `${p.name} içeri girsin`, soz: `Geceler ${n < cik ? "hâlâ" : "artık"} serin. ${p.name} bu hafta içeri girsin.` } : { soz: `Balkonda keyfi yerinde. ${haftaAdi(haftaGunu(yil, don - 1))} haftası içeri alınır.` };
  if (n >= cik && n < don - 2) return soguk ? { soz: `Mevsimi geldi ama ${formatShortDate(soguk.g)} gecesi ${Math.round(soguk.d)} derece. Bir hafta daha beklesin.` } : { simdi: true, hedef: "balkon", kisa: `${p.name} balkona çıkabilir`, soz: `Balkon zamanı. ${p.name} bu hafta çıkabilir; ilk on gün gölgede dursun, yaprağı yanmasın.` };
  const g = haftaGunu(n >= cik ? yil + 1 : yil, cik);
  return { soz: `${gece.some(x => x.d < 5) ? "Şimdi pencereden bir kol boyu uzakta dursun, cam geceleri çok soğuk. " : ""}Balkona ${haftaAdi(g)} haftası çıkar.` };
}
export function bitkiBalkon(id, v) { const p = bul(id); if (p) { p.balkon = v; kaydet(p); ciz(); } }
export function bitkiTasindi(id, hedef) {
  const p = bul(id);
  if (!p) return;
  const eski = p.location;
  if (hedef === "balkon") { p.icYeri = eski; p.location = "Balkon"; } else p.location = p.icYeri || "Salon";
  p.balkon = true; kaydet(p); ciz();
  showToast(`${p.name}: ${p.location}`, { undoLabel: "Geri al", onUndo: () => { p.location = eski; kaydet(p); ciz(); } });
}

// ---- bitki sayfasına eklenenler ----
export function bitkiUst() {
  iklimAl();
  const l = sirali(), h = l.filter(x => x.p.hasta);
  if (!l.length) return "";
  return `<div class="by-raf"><div class="by-camlar">${l.map(x => `<button class="${x.k <= 0 ? "susuz" : ""}" onclick="bitkiPencere(${x.p.id})">${bitkiCiz(x.p, x.k)}<small>${escapeHtml(x.p.name)}</small></button>`).join("")}</div></div>${h.length ? `<div class="by-oda-bas">🩺 Hasta odası</div>${h.map(x => hastaHtml(x.p)).join("")}` : ""}`;
}
export function bitkiEk(p, kalan, test) {
  const t = tasinma(p);
  return `${kalan <= 0 && test !== "kuru" && !p.sulamaSor ? testHtml(p) : ""}
    ${t ? `<div class="by-tasi ${t.simdi ? "simdi" : ""}"><span>${disarida(p) ? "🌤️" : "🪟"} ${escapeHtml(t.soz)}</span>${t.simdi ? `<button onclick="bitkiTasindi(${p.id},'${t.hedef}')">Taşıdım</button>` : ""}${p.balkon == null && !disarida(p) ? `<button onclick="bitkiBalkon(${p.id},false)">Hep içeride kalsın</button>` : ""}</div>` : ""}`;
}
export function bitkiOzeti() {
  return activePlants().map(p => { const k = sulamaKalan(p), t = tasinma(p); return `${p.name}: ${k <= 0 ? "toprağına bakılmalı" : `${k} gün sonra bakılacak`}${p.hasta ? `, hasta odasında ${daysSince(p.hasta.bas) + 1}. gün${p.hasta.gunler?.at(-1)?.hal ? ` (${HAL[p.hasta.gunler.at(-1).hal][1]})` : ""}` : ""}${t ? `, ${t.soz}` : ""}`; }).join(" | ");
}
