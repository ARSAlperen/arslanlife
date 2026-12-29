// JARVIS'in uzun vadeli tarafı: hedefler, modüller arası bağlantılar, iPhone takvimi, eşe not, sistem bekçisi.
import { sesHtml } from "./sesnot.js?v=9.48.10";
import { state, saveLocal, todayISO, profileDisplayName, partnerProfileId, escapeHtml } from "./state.js?v=9.48.10";
import { profilHazir, ortakHazir, pushSharedToCloud, bolumYazmaHatasi } from "./firebase.js?v=9.48.10";
import { getPlanWeightRecord, getProfileGoal, getLatestWeightRecord } from "./beslenme.js?v=9.48.10";
import { loadSmartHomeData } from "./ev.js?v=9.48.10";
import { eseHaber, bildirimOlur } from "./notify.js?v=9.48.10";
import { gunEkle } from "./brifing.js?v=9.48.10";

const tr = (n, k = 1) => (Math.round(n * 10 ** k) / 10 ** k).toLocaleString("tr-TR");
const gunFark = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const ort = (l) => l.reduce((a, b) => a + b, 0) / l.length;

// ---- hedefler: jarvis.hedefler [{ id, ad, olcu, birim, bas, basTarih, hedef, bitis, simdi }] ----
export const OLCU = { kilo: "kg", yag: "% yağ", kitap: "kitap", elle: "" };
export function hedefOlc(h) {
  if (h.olcu === "kilo") return getPlanWeightRecord()?.kg ?? h.bas;
  if (h.olcu === "yag") return getLatestWeightRecord()?.fatPct ?? h.bas;
  if (h.olcu === "kitap") {
    const ben = state.config.profile === "zeynep" ? "zeynep" : "alperen", yil = Number(h.basTarih.slice(0, 4));
    return (state.shared.books || []).filter(b => b && !b.deleted && b[ben]?.status === "read" && Number(b[ben].finishedYear) >= yil).length;
  }
  return Number(h.simdi ?? h.bas);
}
// Kilo hedefinde güvenli hız denetlenir; hafif düzende kilo ve yağ hedefi konmaz.
export function hedefDenetle(h) {
  if ((h.olcu === "kilo" || h.olcu === "yag") && getProfileGoal().hafif) return "Hafif düzendeyken kilo hedefi koymuyorum";
  const gun = gunFark(todayISO(), h.bitis);
  if (gun < 1) return "Hedefin tarihi ileride olmalı";
  if (h.hedef === h.bas) return "Zaten o noktadasın";
  if (h.olcu === "kilo") {
    const hafta = Math.abs(h.hedef - h.bas) / (gun / 7), sinir = h.hedef < h.bas ? h.bas * 0.01 : h.bas * 0.005;
    if (hafta > sinir) return `Haftada ${tr(hafta)} kg çok hızlı. ${tr(h.hedef)} kg için en erken ${gunEkle(todayISO(), Math.ceil(Math.abs(h.hedef - h.bas) / sinir * 7)).split("-").reverse().join(".")} olur`;
  }
  return "";
}
export function hedefDurumu(h) {
  const simdi = hedefOlc(h), yol = h.hedef - h.bas, toplam = Math.max(1, gunFark(h.basTarih, h.bitis)), gecen = Math.max(0, Math.min(toplam, gunFark(h.basTarih, todayISO())));
  const oran = yol ? (simdi - h.bas) / yol : 1, beklenen = gecen / toplam, kalanGun = gunFark(todayISO(), h.bitis);
  return { simdi, yuzde: Math.max(0, Math.min(100, Math.round(oran * 100))), bitti: oran >= 1, kalanGun, geride: gecen >= 7 && oran < beklenen - 0.1, haftalik: kalanGun > 0 ? (h.hedef - simdi) / (kalanGun / 7) : 0 };
}
export function hedefSozu(h) {
  const d = hedefDurumu(h), b = h.birim ? ` ${h.birim}` : "";
  const durum = d.bitti ? "tamam 🎉" : d.kalanGun < 0 ? "süresi doldu" : `haftada ${tr(Math.abs(d.haftalik), Math.abs(d.haftalik) < 1 ? 2 : 1)}${b} gerekiyor${d.geride ? ", geride" : ""}`;
  return `${h.ad}: şu an ${tr(d.simdi)}${b}, hedef ${tr(h.hedef)}${b} (${h.bitis.split("-").reverse().join(".")}), %${d.yuzde}, ${durum}`;
}

// ---- bağlantılar: son 60 günün kayıtlarından gözlem ----
// En az 6'şar günlük iki grup ve belirgin fark yoksa hiçbir şey söylenmez; sebep iddia edilmez.
export function baglantilar() {
  const bugun = todayISO(), n = state.spor.nutrition?.days || {}, uyku = state.spor.sleep?.logs || {}, hedefUyku = Number(state.spor.sleep?.targetHours) || 7.5;
  const gunler = Array.from({ length: 60 }, (_, i) => gunEkle(bugun, -i - 1)).map(g => {
    const m = n[g]?.meals || [], h = (state.spor.history || []).filter(x => x && x.date === g), t = (k) => m.reduce((a, x) => a + (Number(x[k]) || 0), 0);
    const dolu = m.length >= 2, hacim = h.reduce((a, x) => a + (Number(x.volumeKg) || 0), 0);
    return {
      uyku: Number(uyku[g]?.hours) || null, ertesiUyku: Number(uyku[gunEkle(g, 1)]?.hours) || null, spor: h.length > 0, sonu: [0, 6].includes(new Date(`${g}T12:00:00`).getDay()),
      protein: dolu ? t("protein") : null, kcal: dolu ? t("kcal") : null, su: Number(n[g]?.waterMl) || null, hacim: hacim || null, dolu
    };
  });
  const SORU = [
    [g => g.uyku && g.uyku < hedefUyku - 0.75, g => g.uyku && g.uyku >= hedefUyku - 0.75, "Az uyuduğun günlerde", [["protein", "proteinin", "g"], ["kcal", "kalorin", "kcal"], ["hacim", "kaldırdığın toplam ağırlık", "kg"]]],
    [g => g.spor, g => !g.spor, "Spor yaptığın günlerde", [["protein", "proteinin", "g"], ["su", "içtiğin su", "ml"], ["ertesiUyku", "o geceki uykun", "saat"]]],
    [g => g.sonu, g => !g.sonu, "Hafta sonları", [["kcal", "kalorin", "kcal"], ["protein", "proteinin", "g"], ["su", "içtiğin su", "ml"]]]
  ], out = [];
  SORU.forEach(([a, b, bas, alanlar]) => alanlar.forEach(([k, ad, birim]) => {
    const x = gunler.filter(g => a(g) && g[k] != null).map(g => g[k]), y = gunler.filter(g => b(g) && g[k] != null).map(g => g[k]);
    if (x.length < 6 || y.length < 6) return;
    const ox = ort(x), oy = ort(y), v = Math.sqrt((ort(x.map(z => (z - ox) ** 2)) + ort(y.map(z => (z - oy) ** 2))) / 2) || 1, etki = Math.abs(ox - oy) / v, fark = (ox - oy) / oy;
    if (etki < 0.6 || Math.abs(fark) < 0.08) return;
    out.push({ etki, metin: `${bas} ${ad} ortalama ${tr(Math.abs(ox - oy), birim === "saat" ? 1 : 0)} ${birim} ${ox < oy ? "daha az" : "daha fazla"} (${x.length} güne karşı ${y.length} gün).` });
  }));
  return out.sort((p, q) => q.etki - p.etki).slice(0, 3).map(x => x.metin);
}

// ---- iPhone takvimi: kestirme "başlangıç|bitiş|ad" satırlarını panoya koyar ----
function zamanOku(s) {
  const m = String(s || "").match(/(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);
  if (m) return { gun: `${m[1]}-${m[2]}-${m[3]}`, saat: `${m[4]}:${m[5]}` };
  const d = new Date(String(s || "").replace(/\s+at\s+/i, " ").replace(/\u202f/g, " "));
  if (Number.isNaN(d.getTime())) return null;
  const i = (n) => String(n).padStart(2, "0");
  return { gun: `${d.getFullYear()}-${i(d.getMonth() + 1)}-${i(d.getDate())}`, saat: `${i(d.getHours())}:${i(d.getMinutes())}` };
}
export function takvimOku(metin, adlar) {
  const gorulen = new Set();
  return String(metin || "").split(/\r?\n/).map(s => s.split("|").map(x => x.trim())).filter(p => p.length >= 2).map(([b, s, ...ad]) => {
    const bas = zamanOku(b), bit = zamanOku(s);
    if (!bas || !bit || bas.gun < todayISO()) return null;
    const tum = bas.gun !== bit.gun, k = `${bas.gun}${bas.saat}${bit.saat}${ad}`;
    if (gorulen.has(k)) return null;
    gorulen.add(k);
    return { gun: bas.gun, bas: tum ? "" : bas.saat, bit: tum ? "" : bit.saat, ad: adlar ? ad.join("|").slice(0, 80) : "" };
  }).filter(Boolean).sort((x, y) => (x.gun + x.bas).localeCompare(y.gun + y.bas)).slice(0, 80);
}

// ---- eşe not: shared.jarvisPosta [{ id, updatedAt, kimden, kime, metin, cevap, goruldu, an?, ses? }] ----
// `an` gelmeden not eşin ekranında görünmez (js/eseyaz.js).
const ben = () => state.config.profile || "alperen";
export const postaListe = () => (Array.isArray(state.shared.jarvisPosta) ? state.shared.jarvisPosta : []).filter(p => p && !p.deleted);
export const postaBana = () => postaListe().filter(p => p.kime === ben() && !p.cevap && !(p.an > Date.now()));
const postaCevap = () => postaListe().filter(p => p.kimden === ben() && p.cevap && !p.goruldu);
export const eseBildir = eseHaber;
export const notKimlik = (id) => `not-${id}`; // sıradaki bildirimi geri almak için
function postaYaz(p, yeni) {
  Object.assign(p, yeni, { updatedAt: Date.now() });
  // Kapanan notlar birikmesin: 14 günden eskiler silindi işaretlenir.
  postaListe().filter(x => (x.goruldu || x.cevap) && x.id < Date.now() - 14 * 86400000).forEach(x => { x.deleted = true; x.updatedAt = Date.now(); });
  saveLocal();
  pushSharedToCloud(true);
  postaCiz();
}
export function postaCevapla(id, soz = "") {
  const p = postaListe().find(x => x.id === id), c = (soz || prompt("Cevabın:") || "").trim().slice(0, 300);
  if (!p || !c) return;
  postaYaz(p, { cevap: c });
  eseBildir(`${profileDisplayName()} cevap verdi`, `"${p.metin.slice(0, 80)}": ${c}`, { git: "jarvis" });
}
// Düğmeli soru (esine_sor) kendi seçeneklerini taşır; düz notta iki hazır cevap vardır.
export const postaSecenek = (p) => (Array.isArray(p.secenek) && p.secenek.length ? p.secenek.map(s => String(s).slice(0, 30)) : ["Tamam 👍", "Şu an olmaz"]);
export function postaSec(id, i) { const p = postaListe().find(x => x.id === id), c = p && postaSecenek(p)[i]; if (c) postaCevapla(id, c); }
export function postaGoruldu(id) {
  const p = postaListe().find(x => x.id === id);
  if (p) postaYaz(p, { goruldu: true });
}
export function postaCiz() {
  const el = document.getElementById("jarvisPosta");
  if (!el) return;
  const es = escapeHtml(profileDisplayName(partnerProfileId()));
  el.innerHTML = [
    ...postaBana().slice(0, 3).map(p => p.metin === "💗" ? `<div class="card jv-posta kk-kalpkart"><span>💗</span><b>${es} seni düşünüyor</b><button class="btn btn-sm btn-ghost" onclick="postaCevapla(${p.id}, '💗')">💗 Karşılık ver</button></div>` : `<div class="card jv-posta"><b>💬 ${es}</b><div class="jv-yazi">${escapeHtml(p.metin)}</div>${sesHtml(p)}
      <div class="chip-wrap" style="margin:8px 0 0;">${postaSecenek(p).map((c, i) => `<button class="chip${p.secenek ? " active-cyan" : ""}" onclick="postaSec(${p.id}, ${i})">${escapeHtml(c)}</button>`).join("")}<button class="chip" onclick="postaCevapla(${p.id})">Yaz…</button></div></div>`),
    ...postaCevap().slice(0, 3).map(p => `<div class="card jv-posta"><div class="row"><div style="flex:1;min-width:0;"><b>💬 ${es}: ${escapeHtml(p.cevap)}</b><div class="muted">${escapeHtml(p.metin)}</div></div><button class="btn btn-xs btn-ghost" onclick="postaGoruldu(${p.id})">Gördüm</button></div></div>`)
  ].join("");
}

// ---- sistem bekçisi ----
const REPO = "ARSAlperen/arslanlife", SAKLA = "arslanlife_bekci", ARA = 12 * 3600000;
const BETIK = [["yedek.yml", "Gecelik yedek", 40], ["jarvis-briefing.yml", "Brifing hazırlığı", 30], ["smarthome.yml", "Akıllı ev verisi", 20], ["feed.yml", "Akış haberleri", 40]];
let son = null;
try { son = JSON.parse(localStorage.getItem(SAKLA)); } catch {}
const saatOnce = (t) => (Date.now() - Date.parse(t)) / 3600000;
async function betikler() {
  return Promise.all(BETIK.map(async ([d, ad, sinir]) => {
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${d}/runs?per_page=1&status=completed`);
    if (!r.ok) throw new Error(String(r.status));
    const x = (await r.json()).workflow_runs?.[0];
    if (!x) return { ad, ok: false, soz: "hiç çalışmamış" };
    const h = saatOnce(x.created_at);
    if (x.conclusion !== "success") return { ad, ok: false, soz: "son çalışması hata verdi" };
    return { ad, ok: h < sinir, soz: h < sinir ? "çalışıyor" : `${Math.round(h)} saattir çalışmadı` };
  }));
}
export async function sistemBak(zorla = false) {
  if (zorla || !son || Date.now() - son.at > ARA) {
    let uzak = son?.uzak || [];
    try { uzak = await betikler(); son = { at: Date.now(), uzak }; try { localStorage.setItem(SAKLA, JSON.stringify(son)); } catch {} } catch { /* İnternet yoksa eski sonuç kalır, arıza sayılmaz. */ }
  }
  try { await loadSmartHomeData(false); } catch {}
  return sistemDurumu();
}
export function sistemDurumu() {
  const c = state.config, l = [], ekle = (ad, ok, iyi, kotu) => l.push({ ad, ok, soz: ok ? iyi : kotu }), hata = bolumYazmaHatasi();
  ekle("Bulut", Boolean((c.firebaseRaw || "").trim()) && profilHazir() && ortakHazir() && !hata, "eşitleniyor", hata ? `yazma hatası: ${hata}` : navigator.onLine === false ? "internet yok" : "bağlı değil");
  ekle("Gemini", Boolean(c.geminiKey), "anahtar var", "anahtar yok");
  ekle("Bildirim", bildirimOlur(), "açık", "bu telefonda kapalı");
  ekle(`${profileDisplayName(partnerProfileId())} bildirimi`, Boolean(state.partnerPush || state.partnerNtfy), "açık", "onun telefonunda kapalı");
  return [...l, ...(son?.uzak || [])];
}
// Ana ekrandaki "Yaklaşanlar" kartına yalnız sunucu betiği arızası düşer; ayar eksikleri panelde kalır.
export const sistemUyarilari = () => (son?.uzak || []).filter(x => !x.ok).map(x => ({ kind: "jarvis", git: ["jarvis", "yetki"], icon: "🛠️", title: `${x.ad}: ${x.soz}`, badge: "Bak", urgent: false }));
