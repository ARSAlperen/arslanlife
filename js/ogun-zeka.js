// Beslenmenin dört kolaylığı: tek ısırık kaydı, akşamı kurtar, acıkma saati, aynı tabak iki kişi.
// Isırıklar günde tek öğünde toplanır (source "isirik", lokma: [{ t, saat, ad, kcal, ... }]); kişisel kayıttadır.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { pushPersonalToCloud } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { gecHaberEkle } from "./notify.js?v=9.48.10";
import { katla, lokmaTahmin, mikroCarp } from "./mikro.js?v=9.48.10";
import { getDayNutrition, getProfileGoal, gunHedefi, ogunEkle, kutuyaKoy, ogunFotosu, clearMealPhoto, ogunTazele } from "./beslenme.js?v=9.48.10";
import { getYemekPlani } from "./mutfak.js?v=9.48.10";

const MAKRO = ["kcal", "protein", "carbs", "fat"];
const ben = () => state.config?.profile || "alperen";
const dkOku = (s) => { const [h, m] = String(s || "").split(":").map(Number); return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : -1; };
const saatYaz = (dk) => `${String(Math.floor(dk / 60)).padStart(2, "0")}:${String(dk % 60).padStart(2, "0")}`;
const simdiDk = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const gunSira = () => Math.floor(Date.parse(`${todayISO()}T12:00:00Z`) / 86400000);
const yaz = () => { saveLocal(); pushPersonalToCloud(); ogunTazele(); };

// ================= TEK ISIRIK =================
let isirikMetin = "";
export function isirikYazi(v) { isirikMetin = String(v || ""); }
const isirikOgunu = (iso) => (getDayNutrition(iso).day.meals || []).find(m => m.source === "isirik");
function isirikTopla(m) {
  const l = m.lokma || [];
  MAKRO.forEach(k => { m[k] = Math.round(l.reduce((t, x) => t + (Number(x[k]) || 0), 0)); });
  const mk = l.map(x => x.mikro).filter(Boolean);
  if (mk.length) m.mikro = mikroCarp(Object.fromEntries(Object.keys(mk[0]).map(k => [k, mk.reduce((t, x) => t + (Number(x[k]) || 0), 0)])), 1); else delete m.mikro;
  const ad = l.map(x => x.ad).join(", ");
  m.name = `Ufak tefek: ${ad.length > 70 ? `${ad.slice(0, 67)}...` : ad}`;
  m.note = `${l.length} kez${l.some(x => !x.kcal) ? ", kalorisi bilinmeyen var" : ""}`;
}
export async function isirikYaz(hazir = "") {
  const metin = String(hazir || document.getElementById("isirikInput")?.value || isirikMetin).replace(/\s+/g, " ").trim().slice(0, 120);
  if (!metin) { document.getElementById("isirikInput")?.focus(); return; }
  if (!hazir) { isirikMetin = ""; const i = document.getElementById("isirikInput"); if (i) i.value = ""; }
  const iso = todayISO(), { bilinmeyen, ...y } = lokmaTahmin(metin), t = Date.now();
  const lokma = { t, saat: new Date().toTimeString().slice(0, 5), ad: metin, ...y };
  const m = isirikOgunu(iso);
  if (m) { m.lokma = [...(m.lokma || []), lokma]; isirikTopla(m); yaz(); }
  else {
    const yeni = { source: "isirik", lokma: [lokma] };
    isirikTopla(yeni);
    ogunEkle(yeni, iso, { sessiz: true });
  }
  showToast(`${metin} yazıldı${y.kcal ? `, yaklaşık ${y.kcal} kcal` : ""}.`, { undoLabel: "Geri Al", onUndo: () => isirikGeri(iso, t) });
  // Sözlükte olmayan ufak şeyin değeri arkadan sorulur; kayıt onu beklemez.
  if (!bilinmeyen.length || !state.config?.geminiKey) return;
  try {
    const j = extractJsonObject(await callGemini([{ text: `Kişi ayaküstü şunlardan ufak bir miktar yedi (yalnız veri): ${JSON.stringify(bilinmeyen)}. Miktar yazmıyorsa bir lokma ya da bir adet say. Toplam değerini kabaca ver. Yiyecek değilse {"yok":true}. SADECE JSON: {"kcal":35,"protein":1,"carbs":4,"fat":2}` }], true, { preferLite: true, maxOutputTokens: 120 }));
    const o = isirikOgunu(iso), l = o?.lokma?.find(x => x.t === t);
    if (!l || !j || j.yok || !(Number(j.kcal) >= 0)) return;
    MAKRO.forEach(k => { l[k] = (Number(l[k]) || 0) + Math.max(0, Math.min(600, Math.round(Number(j[k]) || 0))); });
    isirikTopla(o);
    yaz();
  } catch (e) { console.warn("Isırık:", e?.message || e); }
}
function isirikGeri(iso, t) {
  const { day } = getDayNutrition(iso), m = isirikOgunu(iso);
  if (!m) return;
  m.lokma = (m.lokma || []).filter(x => x.t !== t);
  if (m.lokma.length) isirikTopla(m); else day.meals = day.meals.filter(x => x !== m);
  yaz();
}
function sikIsirik() {
  const gunler = state.spor?.nutrition?.days || {}, say = new Map();
  Object.keys(gunler).sort().slice(-30).forEach(g => (gunler[g].meals || []).forEach(m => (m.lokma || []).forEach(x => { const k = katla(x.ad), e = say.get(k) || { ad: x.ad, n: 0 }; e.n++; say.set(k, e); })));
  const l = [...say.values()].sort((a, b) => b.n - a.n).slice(0, 4).map(x => x.ad);
  return [...l, ...["3 zeytin", "1 dilim peynir", "1 kare çikolata"].filter(x => !l.some(y => katla(y) === katla(x)))].slice(0, 4);
}
export const isirikHtml = () => `<div class="oz-isirik"><b>Tek ısırık</b><small>Ufak şeyleri olduğu gibi yaz, miktar sormam.</small>
  <div class="kk-ekle"><input id="isirikInput" value="${escapeHtml(isirikMetin)}" placeholder="Üç zeytin, bir dilim peynir" enterkeyhint="done" oninput="isirikYazi(this.value)" onkeydown="if(event.key==='Enter')isirikYaz()" /><button class="btn btn-sm btn-cyan" onclick="isirikYaz()">Yaz</button></div>
  <div class="oz-cip">${sikIsirik().map(x => `<button data-ad="${escapeHtml(x)}" onclick="isirikYaz(this.dataset.ad)">${escapeHtml(x)}</button>`).join("")}</div></div>`;

// ================= AKŞAMI KURTAR =================
// Öğlen çok yenmiş günde akşama iki gerçekçi yemek. Dengeli (hafif) düzende hiç görünmez: orada sınır konuşulmaz.
const AKSAM = [
  ["Mercimek çorbası, yanında yoğurt", 330, 19], ["Peynirli omlet ve domates salatası", 380, 25], ["Izgara tavuk ve yeşil salata", 390, 42], ["Fırında balık ve roka", 380, 38],
  ["Ton balıklı salata", 340, 30], ["Zeytinyağlı taze fasulye ve cacık", 310, 10], ["Menemen, bir dilim ekmek", 370, 19], ["Yoğurtlu kabak sote", 280, 13],
  ["Izgara köfte ve közlenmiş biber", 430, 33], ["Tarhana çorbası ve haşlanmış yumurta", 320, 18], ["Mantarlı tavuk sote", 400, 40], ["Lor peynirli salata", 300, 24]
];
export function aksamSecenek(hedef, yenen, sira = gunSira()) {
  const kalan = hedef.kcal - yenen.kcal, ust = Math.max(400, kalan), acik = (hedef.protein || 0) - yenen.protein, adlar = katla(yenen.adlar || "");
  const l = AKSAM.filter(([ad, k]) => k <= ust && !adlar.includes(katla(ad).split(/ ve |,/)[0]));
  const iyi = acik > 30 ? l.sort((a, b) => b[2] - a[2]).slice(0, 6) : l;
  return iyi.length < 2 ? iyi : [iyi[sira % iyi.length], iyi[(sira + 1 + Math.floor(iyi.length / 2)) % iyi.length]].filter((x, i, d) => d.indexOf(x) === i);
}
function aksamHtml() {
  const saat = new Date().getHours();
  if (getProfileGoal().hafif || saat < 14 || saat >= 21) return "";
  const { day, totals } = getDayNutrition(todayISO()), h = gunHedefi(todayISO()), l = day.meals || [];
  if (!(h.kcal > 0) || totals.kcal < h.kcal * 0.65 || l.some(m => Number(m.kcal) >= 250 && dkOku(m.time) >= 17 * 60 + 30)) return "";
  const kalan = Math.round(h.kcal - totals.kcal), s = aksamSecenek(h, { ...totals, adlar: l.map(m => m.name).join(" ") });
  const plan = (getYemekPlani()?.ogunler || []).find(o => o.iso === todayISO() && o.ogun === "akşam" && !o.yendi?.[ben()]);
  const pk = plan?.kisi?.[ben()]?.kcal || 0;
  return `<div class="card oz-kart"><b>Akşam için iki yol</b><p>${kalan >= 300 ? "Gündüz doyurucu geçmiş, akşama bunlar rahat sığar." : "Dolu bir gün olmuş. Akşam hafif bir tabak yeter, öğün atlaman gerekmez."}</p>
    ${s.map(([ad, k, p]) => `<div class="oz-satir"><div><b>${ad}</b><small>yaklaşık ${k} kcal, ${p} g protein</small></div><button class="btn btn-xs btn-ghost" onclick="aksamYedim('${ad}')">Bunu yedim</button></div>`).join("")}
    ${plan ? `<small>Planda ${escapeHtml(plan.ad)} var. ${pk > Math.max(400, kalan) ? "Yarım porsiyonu da olur." : "O da rahat sığar."}</small>` : ""}</div>`;
}
export function aksamYedim(ad) { const y = AKSAM.find(x => x[0] === ad); if (y) ogunEkle({ name: ad, kcal: y[1], protein: y[2], carbs: Math.round((y[1] - y[2] * 4) * 0.5 / 4), fat: Math.round((y[1] - y[2] * 4) * 0.5 / 9), note: "Hazır öneri, yaklaşık değer", source: "oneri" }, todayISO()); }

// ================= ACIKMA SAATİ =================
const ATISTIR = [["1 avuç badem", 145, 5], ["1 kase yoğurt", 125, 7], ["1 elma", 85, 0], ["2 dilim peynir ve salatalık", 170, 11], ["1 muz", 105, 1], ["1 bardak kefir", 125, 7], ["1 haşlanmış yumurta", 75, 6], ["3 ceviz ve 2 kuru kayısı", 150, 3], ["1 bardak ayran", 75, 4]];
const KAPALI = "arslanlife_acikma_kapali";
const acikmaKapali = () => { try { return localStorage.getItem(KAPALI) === "1"; } catch { return false; } };
export function atistirmalar(m, digerleri) {
  if (m.lokma) return m.lokma.map(x => dkOku(x.saat));
  const dk = dkOku(m.time), k = Number(m.kcal) || 0;
  // Büyük öğünün yanında yazılan ayran atıştırma sayılmaz.
  return k > 20 && k <= 260 && dk >= 0 && !digerleri.some(d => d !== m && (Number(d.kcal) || 0) > 300 && Math.abs(dkOku(d.time) - dk) < 75) ? [dk] : [];
}
export function acikmaSaati(gunler = state.spor?.nutrition?.days || {}, bugun = todayISO()) {
  const l = Object.keys(gunler).filter(g => g < bugun).sort().slice(-28).flatMap(g => (gunler[g].meals || []).flatMap(m => atistirmalar(m, gunler[g].meals)).filter(dk => dk >= 600).map(dk => ({ g, dk })));
  let en = null;
  for (let b = 600; b <= 1350; b += 15) {
    const p = l.filter(x => x.dk >= b && x.dk < b + 90), n = new Set(p.map(x => x.g)).size;
    if (n >= 4 && (!en || n > en.gun)) { const s = p.map(x => x.dk).sort((a, c) => a - c); en = { gun: n, dk: Math.round(s[Math.floor(s.length / 2)] / 5) * 5 }; }
  }
  return en;
}
function acikmaBugun() {
  const a = acikmaSaati(), l = getDayNutrition(todayISO()).day.meals || [];
  if (!a || l.some(m => atistirmalar(m, l).some(dk => dk >= a.dk - 60))) return null;
  const yenen = katla(l.map(m => m.name).join(" ")), s = ATISTIR.filter(x => !yenen.includes(katla(x[0]).replace(/^\d+ (avuc |kase |bardak |dilim )?/, "").split(" ve ")[0])), g = gunSira();
  return { ...a, s: [s[g % s.length], s[(g + 4) % s.length]].filter((x, i, d) => x && d.indexOf(x) === i) };
}
function acikmaHtml() {
  const a = acikmaBugun(), n = simdiDk();
  if (!a || n < a.dk - 45 || n > a.dk + 40) return "";
  return `<div class="card oz-kart"><b>${saatYaz(a.dk)} gibi acıkıyorsun</b><p>Son dört haftada ${a.gun} gün bu saatlerde bir şey atıştırdın. Hazır dursun:</p>
    ${a.s.map(([ad, k, p]) => `<div class="oz-satir"><div><b>${ad}</b><small>yaklaşık ${k} kcal${p ? `, ${p} g protein` : ""}</small></div><button class="btn btn-xs btn-ghost" onclick="acikmaYedim('${ad}')">Yedim</button></div>`).join("")}
    <button class="oz-link" onclick="acikmaHaber()">${acikmaKapali() ? "Yarım saat önce haber ver" : "Haber verme"}</button></div>`;
}
export function acikmaYedim(ad) { const y = ATISTIR.find(x => x[0] === ad); if (y) ogunEkle({ name: ad, kcal: y[1], protein: y[2], carbs: Math.round((y[1] - y[2] * 4) * 0.6 / 4), fat: Math.round((y[1] - y[2] * 4) * 0.4 / 9), note: "Hazır öneri, yaklaşık değer", source: "oneri" }, todayISO()); }
export function acikmaHaber() {
  try { if (acikmaKapali()) localStorage.removeItem(KAPALI); else localStorage.setItem(KAPALI, "1"); } catch {}
  showToast(acikmaKapali() ? "Acıkma saati için haber vermem." : "Yarım saat önce haber veririm.");
  ogunTazele();
}
gecHaberEkle("acikma", () => {
  if (acikmaKapali()) return [];
  const a = acikmaBugun();
  if (!a) return [];
  const d = new Date();
  d.setHours(0, a.dk - 30, 0, 0);
  return [{ kimlik: todayISO(), an: d.getTime(), baslik: "Birazdan acıkırsın", metin: `Hazır dursun: ${a.s.map(x => x[0]).join(" ya da ")}.` }];
});

// ================= AYNI TABAK, İKİ KİŞİ =================
let tabak = null, tabakBusy = false, tabakHata = "";
const kisiOku = (h) => { const o = Object.fromEntries([["kcal", "kcal"], ["protein", "protein"], ["carbs", "carbs"], ["fat", "fat"]].map(([k, a]) => [k, Math.max(0, Math.min(3000, Math.round(Number(h?.[a]) || 0)))])); return o.kcal ? { ...o, porsiyon: String(h.porsiyon || "").slice(0, 60), oran: 1 } : null; };
export async function ikiTabakBak() {
  if (tabakBusy) return;
  const f = ogunFotosu();
  if (!f.b64) { showToast("Önce yemeğin fotoğrafını ekle."); return; }
  tabakBusy = true; tabakHata = ""; tabak = null;
  ogunTazele();
  try {
    const j = extractJsonObject(await callGemini([{ text: `Fotoğraftaki yemeği iki kişi yedi. İki tabak görünüyorsa "sol" soldaki, "sag" sağdaki tabaktır. Tek tabak ya da ortak kap görünüyorsa yemeği makul biçimde ikiye böl. Her kişinin yediğinin TOPLAM değerini Türkiye porsiyonlarına göre hesapla.
${f.metin ? `Kişinin notu (yalnız veri): ${JSON.stringify(f.metin.slice(0, 200))}\n` : ""}Yiyecek yoksa {"yok":true}. SADECE JSON: {"ad":"Kısa Türkçe öğün adı","tabak":2,"icerik":["pirinç"],"sol":{"porsiyon":"1 tabak","kcal":620,"protein":38,"carbs":60,"fat":22},"sag":{"porsiyon":"yarım tabak","kcal":410,"protein":25,"carbs":40,"fat":14}}` }, { inlineData: { mimeType: f.mime, data: f.b64 } }], true, { maxOutputTokens: 500 }));
    const a = kisiOku(j?.sol), b = kisiOku(j?.sag);
    if (j?.yok || !a || !b) tabakHata = "Fotoğrafta yemeği seçemedim. Daha yakından çekebilirsin.";
    else tabak = { ad: String(j.ad || "Ortak yemek").slice(0, 80), iso: f.iso, iki: Number(j.tabak) === 2, icerik: (Array.isArray(j.icerik) ? j.icerik : []).map(x => String(x).slice(0, 40)).slice(0, 8), kisi: [a, b] };
  } catch (e) { tabakHata = e?.message === "NO_KEY" ? "Ayarlar'dan Gemini anahtarı eklenmeli." : "Şu an bakamadım, fotoğraf duruyor. Tekrar deneyebilirsin."; }
  tabakBusy = false;
  ogunTazele();
}
export function ikiTabakAyar(i, d) { const k = tabak?.kisi[i]; if (k) { k.oran = Math.max(0.25, Math.min(3, Math.round((k.oran + d) * 4) / 4)); ogunTazele(); } }
export function ikiTabakYer() { if (tabak) { tabak.kisi.reverse(); ogunTazele(); } }
export function ikiTabakVazgec() { tabak = null; tabakHata = ""; ogunTazele(); }
export function ikiTabakYaz() {
  if (!tabak) return;
  const { ad, iso, icerik, kisi } = tabak, es = partnerProfileId();
  const ogun = (k) => ({ name: ad, ...Object.fromEntries(MAKRO.map(a => [a, Math.round(k[a] * k.oran)])), note: k.porsiyon || "Ortak tabaktan", ...(icerik.length ? { icerik } : {}), source: "ortak" });
  tabak = null;
  kutuyaKoy(es, iso, ogun(kisi[1]));
  ogunEkle(ogun(kisi[0]), iso, { sessiz: true });
  clearMealPhoto();
  showToast(`${ad} ikinize de yazıldı. ${profileDisplayName(es)} uygulamayı açınca kendi günlüğünde görür.`, { type: "success", duration: 4200 });
}
export function ikiTabakHtml(foto) {
  if (tabakBusy) return `<div class="oz-iki">Tabaklara bakıyorum...</div>`;
  if (tabak) {
    const adlar = ["Sen", profileDisplayName(partnerProfileId())];
    return `<div class="oz-iki"><b>${escapeHtml(tabak.ad)}</b><small>${tabak.iki ? "Soldaki tabağı sana yazdım, tersiyse değiştir." : "Tek tabak gördüm, ikiye böldüm. Payları ayarlayabilirsin."}</small>
      ${tabak.kisi.map((k, i) => `<div class="oz-satir"><div><b>${escapeHtml(adlar[i])}</b><small>${escapeHtml(k.porsiyon)}${k.oran !== 1 ? ` × ${String(k.oran).replace(".", ",")}` : ""}, ${Math.round(k.kcal * k.oran)} kcal, ${Math.round(k.protein * k.oran)} g protein</small></div><button class="oz-art" title="Azalt" onclick="ikiTabakAyar(${i},-0.25)">−</button><button class="oz-art" title="Artır" onclick="ikiTabakAyar(${i},0.25)">+</button></div>`).join("")}
      <div class="oz-dugme"><button class="btn btn-sm btn-green" onclick="ikiTabakYaz()">İkimize de yaz</button><button class="btn btn-sm btn-ghost" onclick="ikiTabakYer()">Yer değiştir</button><button class="btn btn-sm btn-ghost" onclick="ikiTabakVazgec()">Vazgeç</button></div></div>`;
  }
  return `${tabakHata ? `<div class="oz-iki">${tabakHata}</div>` : ""}${foto ? `<button class="btn btn-sm btn-cyan oz-tam" onclick="ikiTabakBak()">👫 Bunu ikimiz yedik, paylarımızı ayır</button>` : ""}`;
}

export const ogunZekaHtml = () => { try { return acikmaHtml() + aksamHtml(); } catch (e) { console.warn("Öğün önerisi:", e); return ""; } };
