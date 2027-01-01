// Harcama havası: ekstre yüklenir, JARVIS kişiyi harcamasından tanır, sorar, uygulamayı ona göre ayarlar, küçük hedef önerir.
// Hesap telefonda yapılır. Kayıtlar shared.expenses içindedir; cevaplar ve hedef jarvis.cuzdan içinde kişiye özeldir.
import { state, saveLocal, todayISO, currentMonthKey, escapeHtml, formatShortDate, profileDisplayName, ayAdi } from "./state.js?v=9.89.0";
import { pushSharedToCloud, pushPersonalToCloud } from "./firebase.js?v=9.89.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.89.0";
import { panelEkle, kutuEkle } from "./panel.js?v=9.89.0";
import { showToast, sadeYazi } from "./ui.js?v=9.89.0";
import { gunEkle } from "./brifing.js?v=9.89.0";
import { ozelKapali, ozelKilitHtml } from "./security.js?v=9.89.0";
import { logOlay } from "./olaylar.js?v=9.89.0";
import { EXPENSE_CATS, isyeriAnahtari, ogrenilenKategori, guessExpenseCategory, activeExpenses, activeBills, expenseFingerprint, ayniAlisveris } from "./ev.js?v=9.89.0";
import { ekstreOku } from "./ekstre-oku.js?v=9.89.0";
import { konuMu } from "./suzgec.js?v=9.89.0";

const tl = (n) => `${Math.round(n).toLocaleString("tr-TR")} ₺`;
const yuvarla = (n) => { const b = n >= 5000 ? 500 : n >= 1000 ? 100 : 50; return Math.round(n / b) * b; };
const ortanca = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };
const topla = (l) => l.reduce((t, e) => t + (Number(e.amount) || 0), 0);
const ikon = (kat) => EXPENSE_CATS.find(c => c.id === kat)?.icon || "📦";
const ayEkle = (ay, n) => { const d = new Date(+ay.slice(0, 4), +ay.slice(5, 7) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const ciz = () => { window.kkCiz?.(); window.renderEv?.(); };
const grupla = (l, f) => { const g = {}; l.forEach(e => { const k = f(e); if (k) (g[k] ||= []).push(e); }); return g; };
const ESNEK = ["Yeme-İçme", "Alışveriş", "Eğlence", "Ulaşım & Yakıt", "Market"];
const HAFTA = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
function cz() {
  if (!state.jarvis || typeof state.jarvis !== "object") state.jarvis = {};
  const c = state.jarvis.cuzdan && typeof state.jarvis.cuzdan === "object" ? state.jarvis.cuzdan : (state.jarvis.cuzdan = {});
  c.cevap ||= {};
  return c;
}
const kisiselKaydet = () => { saveLocal(); pushPersonalToCloud(); };
const ortakKaydet = () => { saveLocal(); pushSharedToCloud(); };
const hepsi = () => activeExpenses().filter(e => e.date && e.amount > 0 && !konuMu(e.merchant));
// Tanıma kişinin kendi kayıtlarından yapılır; adı yazılı kaydı azsa evin tamamına bakılır.
function benim(l) { const b = l.filter(e => e.owner === profileDisplayName()); return b.length >= 10 ? b : l; }

// ---- 21.10 Harcama havası: bu ayın gidişi, geçmiş ayların aynı gününe kadarki hâliyle karşılaştırılır ----
const HAVA = {
  gunes: ["☀️", "Güneşli", "Alıştığından az harcıyorsun."], bulut: ["⛅", "Parçalı bulutlu", "Alıştığın gibi gidiyor."],
  yagmur: ["🌧️", "Yağmurlu", "Alıştığından biraz fazla gitti."], firtina: ["⛈️", "Fırtınalı", "Bu ay belirgin biçimde hızlı gidiyor."], bilinmez: ["🌫️", "Sisli", ""]
};
export function harcamaHavasi() {
  const l = hepsi().filter(e => !e.tek), ay = currentMonthKey(), bu = l.filter(e => e.date.startsWith(ay) && e.date <= todayISO());
  const eskiler = [1, 2, 3].map(n => ayEkle(ay, -n)).map(a => l.filter(e => e.date.startsWith(a))).filter(x => x.length >= 5);
  const yok = (soz) => ({ tur: "bilinmez", ikon: HAVA.bilinmez[0], ad: HAVA.bilinmez[1], soz, toplam: topla(bu) });
  if (!eskiler.length) return yok("Karşılaştıracak geçmiş ay yok. Bir ekstre yükle, havayı söyleyeyim.");
  if (bu.length < 3) return yok(`${ayAdi(ay).split(" ")[0]} için henüz yeterli kayıt yok.`);
  // Son kaydın gününe kadar bakılır: ekstresi henüz yüklenmemiş günler "az harcadın" sayılmasın.
  const gun = bu.reduce((m, e) => (e.date > m ? e.date : m), "").slice(8), kiyas = eskiler.reduce((t, x) => t + topla(x.filter(e => e.date.slice(8) <= gun)), 0) / eskiler.length, toplam = topla(bu);
  if (kiyas <= 0) return yok("Ay daha yeni başladı.");
  const oran = toplam / kiyas, tur = oran <= 0.92 ? "gunes" : oran <= 1.12 ? "bulut" : oran <= 1.4 ? "yagmur" : "firtina", [i, ad, soz] = HAVA[tur];
  return { tur, ikon: i, ad, soz, toplam, kiyas, gun: +gun, fark: toplam - kiyas };
}

// ---- 21.5 Sessiz sızıntı: tek tek küçük, toplamı büyük olan yer ----
export function sizinti() {
  const l = hepsi().filter(e => !e.tek), son = l.reduce((m, e) => (e.date > m && e.date <= todayISO() ? e.date : m), "");
  if (!son) return null;
  const bas = gunEkle(son, -30), ay = l.filter(e => e.date > bas && e.date <= son), tum = topla(ay);
  if (ay.length < 8) return null;
  const sinir = Math.max(ortanca(ay.map(e => e.amount)), tum * 0.012);
  const aday = (g, ad) => Object.entries(g).map(([k, x]) => ({ k, x, ad: ad(k, x), n: x.length, toplam: topla(x), biri: ortanca(x.map(e => e.amount)) })).filter(a => a.n >= 4 && a.biri <= sinir && a.toplam >= tum * 0.03);
  const kucuk = ay.filter(e => !["Fatura & Abonelik", "Sağlık & Spor", "Market"].includes(e.category));
  const yer = aday(grupla(kucuk, e => isyeriAnahtari(e.merchant)), (k, x) => x[0].merchant), tur = aday(grupla(kucuk.filter(e => e.amount <= sinir && e.category !== "Diğer"), e => e.category), k => `küçük ${k.toLocaleLowerCase("tr-TR")} harcamaları`);
  const s = yer.sort((a, b) => b.toplam - a.toplam)[0] || tur.sort((a, b) => b.toplam - a.toplam)[0];
  return s ? { ...s, yil: s.toplam * 12, kat: s.x[0].category } : null;
}

// ---- Tanı: harcamadan çıkan alışkanlıklar ----
export function harcamaTanisi() {
  const son = gunEkle(todayISO(), -120), l = benim(hepsi().filter(e => !e.tek && e.date >= son)), c = [];
  if (l.length < 10) return c;
  const yer = Object.values(grupla(l.filter(e => e.category !== "Fatura & Abonelik"), e => isyeriAnahtari(e.merchant))).sort((a, b) => b.length - a.length)[0];
  if (yer?.length >= 4) c.push({ i: ikon(yer[0].category), ad: "İkinci adresin", soz: `${yer[0].merchant}: ${yer.length} kez uğradın, her seferinde ortalama ${tl(topla(yer) / yer.length)} bıraktın.` });
  const gunler = grupla(l.filter(e => e.category !== "Fatura & Abonelik"), e => String(new Date(`${e.date}T12:00:00`).getDay())), [g, gl] = Object.entries(gunler).sort((a, b) => b[1].length - a[1].length)[0] || [];
  if (gl && gl.length >= 4 && gl.length / l.length > 0.2) c.push({ i: "🗓️", ad: `${HAFTA[g]} insanısın`, soz: `Alışverişlerinin %${Math.round(gl.length / l.length * 100)} kadarı ${HAFTA[g].toLocaleLowerCase("tr-TR")} günü. En çok da ${Object.entries(grupla(gl, e => e.category)).sort((a, b) => b[1].length - a[1].length)[0][0].toLocaleLowerCase("tr-TR")}.` });
  const market = l.filter(e => e.category === "Market");
  if (market.length >= 5) { const o = ortanca(market.map(e => e.amount)), b = Math.max(...market.map(e => e.amount)); c.push(b > o * 3 ? { i: "🧺", ad: "Parça parça alıyorsun", soz: `Market sepetin çoğunlukla ${tl(o)} civarında, arada ${tl(b)} tutan büyük bir tur var.` } : { i: "🧺", ad: "Sepetin düzenli", soz: `Market sepetin hep ${tl(o)} civarında. Şaşırtmıyorsun.` }); }
  const gunSet = new Set(l.map(e => e.date)), ilk = [...gunSet].sort()[0], sonG = [...gunSet].sort().pop();
  let seri = 0, en = 0, bit = "";
  for (let d = ilk; d <= sonG; d = gunEkle(d, 1)) { seri = gunSet.has(d) ? 0 : seri + 1; if (seri > en) { en = seri; bit = d; } }
  if (en >= 2) c.push({ i: "🌿", ad: `${en} gün hiç harcamadan`, soz: `En uzun sakin serin ${formatShortDate(bit)} günü bitti. Yapabildiğini biliyoruz.` });
  const buAy = l.filter(e => e.date.startsWith(sonG.slice(0, 7))), once = new Set(l.filter(e => e.date < `${sonG.slice(0, 7)}-01`).map(e => isyeriAnahtari(e.merchant))), yeni = Object.values(grupla(buAy, e => isyeriAnahtari(e.merchant))).filter(x => !once.has(isyeriAnahtari(x[0].merchant)));
  if (once.size >= 5 && yeni.length >= 2) c.push({ i: "🧭", ad: "Yeni yer denemeyi seviyorsun", soz: `Son ay ${yeni.length} yeni yer: ${yeni.slice(0, 3).map(x => x[0].merchant).join(", ")}.` });
  return c;
}
// Bu ay düşen türler: teşvik için yalnız iyi haber.
function iyiHaber() {
  const l = hepsi().filter(e => !e.tek), h = harcamaHavasi();
  if (!h.gun) return null;
  const ay = currentMonthKey(), e1 = ayEkle(ay, -1), g = String(h.gun).padStart(2, "0"), al = (a, k) => topla(l.filter(e => e.date.startsWith(a) && e.date.slice(8) <= g && e.category === k));
  return EXPENSE_CATS.filter(c => c.id !== "Diğer").map(c => ({ kat: c.id, az: al(e1, c.id) - al(ay, c.id), eski: al(e1, c.id) })).filter(x => x.az > 0 && x.az >= x.eski * 0.15 && x.eski > 0).sort((a, b) => b.az - a.az)[0] || null;
}

// ---- Sorgula ve uyarla: tek tek soru. Cevap ya kaydı ya da ayarı değiştirir. ----
const gecti = new Set(); // "sonra" denenler, bu açılışlık
function sorular() {
  const c = cz(), l = hepsi(), s = [], ekle = (x) => { if (!c.cevap[x.k] && !gecti.has(x.k)) s.push(x); };
  // Birden çok kart olabilir: her ekstre için ayrı soru. İlk kartın anahtarı eskisi gibi kalır.
  (c.kartlar || (c.kart ? [c.kart] : [])).forEach((ak, i, l) => {
    const ayniGun = l.findIndex(x => x.gun === ak.gun) !== i;
    if (ak?.gun >= todayISO() && ak.borc) ekle({ k: ayniGun ? `kart:${ak.gun}:${ak.borc}` : `kart:${ak.gun}`, tur: "kart", kart: ak, soz: `Kart ekstrenin son ödeme günü ${formatShortDate(ak.gun)}, borcu ${tl(ak.borc)}. Faturalara yazayım mı? Günü gelince hatırlatırım.`, d: [["Yaz", "evet"], ["Gerek yok", "hayir"]] });
  });
  const yer = Object.entries(grupla(l, e => isyeriAnahtari(e.merchant)));
  yer.filter(([k, x]) => x.every(e => e.category === "Diğer") && !ogrenilenKategori(x[0].merchant) && k).sort((a, b) => topla(b[1]) - topla(a[1])).slice(0, 8)
    .forEach(([k, x]) => ekle({ k: `yer:${k}`, tur: "yer", soz: `"${x[0].merchant}" nedir? ${x.length > 1 ? `${x.length} kez, toplam ${tl(topla(x))}` : tl(topla(x))}.`, d: [...EXPENSE_CATS.map((t, i) => [`${t.icon} ${t.id}`, String(i)])], anahtar: k }));
  const fatura = activeBills().map(b => isyeriAnahtari(b.name).split(" ")[0]).filter(Boolean);
  yer.forEach(([k, x]) => {
    const aylar = grupla(x, e => e.date.slice(0, 7)), n = Object.keys(aylar).length, o = ortanca(x.map(e => e.amount));
    if (n < 2 || Object.values(aylar).some(a => a.length > 1) || x.some(e => Math.abs(e.amount - o) > o * 0.05) || fatura.includes(k.split(" ")[0])) return;
    const yeni = x.reduce((a, b) => (a.date > b.date ? a : b));
    if (yeni.date < gunEkle(todayISO(), -62)) return;
    ekle({ k: `duzenli:${k}`, tur: "duzenli", soz: `${x[0].merchant} her ay ${tl(o)} alıyor. Her ayın ${+yeni.date.slice(8)}. günü için faturalara ekleyeyim mi?`, d: [["Ekle", "evet"], ["Gerek yok", "hayir"]], ad: x[0].merchant, tutar: Math.round(yeni.amount), gun: +yeni.date.slice(8) });
  });
  const tum = ortanca(l.map(e => e.amount)), yeniL = l.filter(e => e.date > gunEkle(todayISO(), -75));
  yeniL.filter(e => !e.tek && e.amount > tum * 8 && e.amount > topla(yeniL) * 0.12 && e.category !== "Fatura & Abonelik").slice(0, 3)
    .forEach(e => ekle({ k: `tek:${e.id}`, tur: "tek", soz: `${formatShortDate(e.date)} günü ${e.merchant} ${tl(e.amount)}. Bir kerelik bir şey miydi? Öyleyse alışkanlık hesabına katmayayım.`, d: [["Bir kerelik", "evet"], ["Hep olur", "hayir"]], id: e.id }));
  const ay = currentMonthKey(), dolu = [1, 2, 3].map(n => ayEkle(ay, -n)).filter(a => l.filter(e => e.date.startsWith(a)).length >= 5);
  if (dolu.length >= 2) EXPENSE_CATS.filter(t => !["Diğer", "Fatura & Abonelik", "Sağlık & Spor"].includes(t.id) && !Number(state.shared.budgets?.[t.id])).forEach(t => {
    const o = ortanca(dolu.map(a => topla(l.filter(e => !e.tek && e.date.startsWith(a) && e.category === t.id))));
    if (o >= 500) ekle({ k: `sinir:${t.id}`, tur: "sinir", soz: `${t.icon} ${t.id} için ayda ${tl(o)} civarı harcıyorsun. Bütçe çizgisini ${tl(yuvarla(o))} yapayım mı? Yaklaşınca çubuk renk değiştirir.`, d: [["Çiz", "evet"], ["İstemem", "hayir"]], kat: t.id, sinir: yuvarla(o) });
  });
  return s;
}
export function cuzdanCevap(k, v) {
  const s = sorular().find(x => x.k === k);
  if (!s) return;
  if (v === "sonra") { gecti.add(k); ciz(); return; }
  const c = cz(), now = Date.now();
  c.cevap[k] = now;
  const kayit = Object.entries(c.cevap); if (kayit.length > 150) c.cevap = Object.fromEntries(kayit.sort((a, b) => b[1] - a[1]).slice(0, 120));
  let soz = "Tamam, bir daha sormam.";
  if (s.tur === "yer") {
    const kat = EXPENSE_CATS[+v]?.id;
    if (!kat) return;
    state.shared.harcamaTurleri = { ...(state.shared.harcamaTurleri || {}), [s.anahtar]: { r: kat, t: now } };
    const l = activeExpenses().filter(e => isyeriAnahtari(e.merchant) === s.anahtar);
    l.forEach(e => { e.category = kat; e.updatedAt = now; });
    soz = `Öğrendim: ${l[0]?.merchant || "burası"} ${kat}.`;
  } else if (v === "evet" && s.tur === "duzenli") {
    state.shared.bills.unshift({ id: now, name: s.ad.slice(0, 40), kind: "Fatura", amount: s.tutar, dueDay: s.gun, paidMonths: [currentMonthKey()], tutarlar: {}, updatedAt: now });
    logOlay("ev", "fatura", s.ad.slice(0, 40), "Fatura eklendi"); soz = `${s.ad} faturalara eklendi.`;
  } else if (v === "evet" && s.tur === "kart") {
    const k = s.kart, ay = k.gun.slice(0, 7), kartlar = activeBills().filter(x => x.ekstre), b = kartFaturasi(kartlar, k);
    if (b) Object.assign(b, { dueDay: +k.gun.slice(8), tutarlar: { ...(b.tutarlar || {}), [ay]: Math.round(k.borc) }, updatedAt: now });
    else state.shared.bills.unshift({ id: now, name: kartlar.length ? `Kredi kartı ${kartlar.length + 1}` : "Kredi kartı", kind: "Fatura", ekstre: true, amount: 0, dueDay: +k.gun.slice(8), paidMonths: ay > currentMonthKey() ? [currentMonthKey()] : [], tutarlar: { [ay]: Math.round(k.borc) }, updatedAt: now });
    soz = "Kart ödemesi faturalara yazıldı.";
  } else if (v === "evet" && s.tur === "tek") { const e = activeExpenses().find(x => x.id === s.id); if (e) { e.tek = true; e.updatedAt = now; } soz = "Hesaba katmıyorum."; }
  else if (v === "evet" && s.tur === "sinir") { state.shared.budgets = butceYaz(state.shared.budgets, s.kat, s.sinir); soz = `${s.kat} çizgisi ${tl(s.sinir)}.`; }
  kisiselKaydet(); ortakKaydet(); ciz(); showToast(soz, { type: "success" });
}

// Ekstrenin hangi kart faturasına ait olduğu: son ödeme günü yakın (hafta sonu kayması) ve o aya başka bir tutar yazılmamış olan.
export function kartFaturasi(faturalar, k) {
  const gun = +k.gun.slice(8), ay = k.gun.slice(0, 7), borc = Math.round(k.borc);
  const uzak = (b) => { const f = Math.abs((Number(b.dueDay) || 1) - gun); return Math.min(f, 31 - f); };
  return faturalar.filter(b => uzak(b) <= 4 && (b.tutarlar?.[ay] == null || b.tutarlar[ay] === borc)).sort((a, b) => uzak(a) - uzak(b))[0];
}

// ---- Teşvik: kendi ortalamasından küçük bir hedef ----
let hedefSira = 0;
function hedefOneri() {
  const l = hepsi().filter(e => !e.tek), ay = currentMonthKey(), dolu = [1, 2, 3].map(n => ayEkle(ay, -n)).filter(a => l.filter(e => e.date.startsWith(a)).length >= 5);
  if (!dolu.length) return null;
  const o = ESNEK.map(k => ({ kat: k, ort: ortanca(dolu.map(a => topla(l.filter(e => e.date.startsWith(a) && e.category === k)))) })).filter(x => x.ort >= 300).sort((a, b) => b.ort * (b.kat === "Market" ? 0.4 : 1) - a.ort * (a.kat === "Market" ? 0.4 : 1));
  if (!o.length) return null;
  const x = o[hedefSira % o.length], gun = +todayISO().slice(8), tavan = yuvarla(x.ort * 0.9), giden = topla(l.filter(e => e.date.startsWith(ay) && e.category === x.kat));
  return { ...x, tavan, ay: gun > 20 || giden > tavan * 0.9 ? ayEkle(ay, 1) : ay, kalan: Math.round(x.ort - tavan), cok: o.length > 1 };
}
function hedefDurum() {
  const h = cz().hedef;
  if (!h) return null;
  const giden = topla(hepsi().filter(e => !e.tek && e.date.startsWith(h.ay) && e.category === h.kat)), ay = currentMonthKey(), kayit = hepsi().filter(e => e.date.startsWith(h.ay)).length;
  return { ...h, giden, bitti: ay > h.ay, basla: ay < h.ay, kayit, tuttu: giden <= h.tavan };
}
export function cuzdanHedef(ne) {
  const c = cz();
  if (ne === "baska") { hedefSira++; ciz(); return; }
  if (ne === "al") { const o = hedefOneri(); if (!o) return; c.hedef = { kat: o.kat, tavan: o.tavan, ort: Math.round(o.ort), ay: o.ay, t: Date.now() }; showToast(`Hedefin hazır: ${o.kat} ${tl(o.tavan)}.`, { type: "success" }); }
  if (ne === "birak") c.hedef = null;
  if (ne === "yeni") { const h = hedefDurum(); if (h?.kayit >= 5) c.seri = h.tuttu ? (c.seri || 0) + 1 : 0; c.hedef = null; }
  kisiselKaydet(); ciz();
}

// ---- Ekstre yükleme ----
// Aynı kartın farklı aylara ait iki ekstresinden yenisi kalır; aynı aydaki farklı tutarlar ayrı karttır.
function kartEkle(l, k) {
  const i = l.findIndex(x => x.gun.slice(0, 7) !== k.gun.slice(0, 7) && Math.abs(+x.gun.slice(8) - +k.gun.slice(8)) <= 4);
  if (i >= 0) { if (k.gun > l[i].gun) l[i] = k; }
  else if (!l.some(x => x.gun === k.gun && x.borc === k.borc)) l.push(k);
}
let taslak = null, mesgul = "", hataSoz = "";
let sifreCoz = null; // { yanlis, bitir }
const TUR_AD = { harcama: "Harcama", iade: "İade", odeme: "Kart borcu ödemesi", transfer: "Havale ve EFT", nakit: "Nakit çekim", birikim: "Birikim ve yatırım", gelen: "Gelen para" };
const sifreSor = (yanlis) => new Promise(bitir => { sifreCoz = { yanlis, bitir }; ciz(); setTimeout(() => document.getElementById("ekSifre")?.focus(), 80); });
export function ekstreSifre(vaz) { const s = sifreCoz, v = vaz ? "" : document.getElementById("ekSifre")?.value || ""; if (!s || (!vaz && !v)) return; sifreCoz = null; s.bitir(v); ciz(); }
export async function ekstreSec(event) {
  const dosyalar = [...(event?.target?.files || [])];
  if (event?.target) event.target.value = "";
  if (!dosyalar.length || mesgul) return;
  hataSoz = ""; taslak = null; mesgul = "Okuyorum…"; ciz();
  const l = [], hatali = [];
  const kartlar = [];
  for (const d of dosyalar.slice(0, 12)) {
    try {
      const s = await ekstreOku(d, sifreSor);
      if (!s.satirlar.length) hatali.push(`${d.name}: harcama satırı bulamadım.`);
      s.satirlar.forEach(x => l.push({ ...x, tip: s.tip }));
      if (s.sonOdeme && s.borc) kartEkle(kartlar, { gun: s.sonOdeme, borc: s.borc });
    } catch (e) {
      if (e?.vazgec) continue;
      hatali.push(`${d.name}: ${e?.resim ? "bu PDF'in içi resim. Ekran görüntüsü düğmesinden sayfaların fotoğrafını ver." : e?.eskiExcel ? "eski Excel biçimi. Bankada PDF, xlsx ya da CSV seçip yeniden indir." : "okuyamadım. Bankadan PDF ya da CSV olarak yeniden indirmeyi dene."}`);
    }
  }
  mesgul = ""; hataSoz = hatali.join("\n");
  if (l.length) {
    // Kayıtlı olanlar elenir. Aynı gün aynı yerden iki kahve varsa ikisi de kalır: sayı sayıya bakılır.
    const var2 = {}; activeExpenses().forEach(e => { const k = expenseFingerprint(e.date, e.amount, e.merchant); var2[k] = (var2[k] || 0) + 1; });
    const baska = new Set();
    taslak = { kartlar, eski: 0, l: [] };
    l.forEach((x, i) => {
      const k = expenseFingerprint(x.date, x.amount, x.merchant);
      if (var2[k] > 0) { var2[k]--; taslak.eski++; return; }
      const a = x.tur === "harcama" ? ayniAlisveris(x.date, x.amount, x.merchant, "Ekstre") : null;
      if (a && !baska.has(a.id)) { baska.add(a.id); taslak.eski++; return; }
      const kat = guessExpenseCategory(x.merchant);
      taslak.l.push({ ...x, i, kat, al: x.tur === "harcama" && !konuMu(x.merchant) });
    });
    // İade, aynı yerdeki aynı tutarlı alışverişi siler.
    taslak.l.filter(x => x.tur === "iade").forEach(x => { const e = taslak.l.find(y => y.al && Math.abs(y.amount - x.amount) < 0.01 && isyeriAnahtari(y.merchant).split(" ")[0] === isyeriAnahtari(x.merchant).split(" ")[0]); if (e) { e.al = false; e.iadeli = true; } });
    if (!taslak.l.some(x => !["odeme", "gelen", "iade"].includes(x.tur))) { taslak = null; hataSoz = [hataSoz, "Bu ekstredeki her şey zaten kayıtlı."].filter(Boolean).join("\n"); }
  }
  ciz();
}
export function ekstreTik(i) { const x = taslak?.l.find(y => y.i === i); if (x) { x.al = !x.al; ciz(); } }
export function ekstreGrup(tur) { const l = taslak?.l.filter(x => x.tur === tur) || [], ac = !l.every(x => x.al); l.forEach(x => { x.al = ac; }); ciz(); }
export function ekstreVazgec() { taslak = null; hataSoz = ""; ciz(); }
const bilinmeyen = () => [...new Map((taslak?.l || []).filter(x => x.al && x.tur === "harcama" && x.kat === "Diğer").map(x => [isyeriAnahtari(x.merchant), x])).values()];
// Yalnız işyeri adları gider: tutar, tarih ve havale satırı gitmez.
export async function ekstreYerSor() {
  const l = bilinmeyen().slice(0, 60);
  if (!l.length || mesgul) return;
  mesgul = "İşyerlerini soruyorum…"; ciz();
  try {
    const c = extractJsonObject(await callGemini([{ text: `Türkiye'deki işyeri adları listesi. Her birinin türünü şu listeden seç: ${EXPENSE_CATS.map(k => k.id).join(", ")}. Emin olmadığına "Diğer" yaz. SADECE JSON döndür: {"l":[{"n":1,"tur":"Market"}]}\n${l.map((x, i) => `${i + 1}. ${x.merchant}`).join("\n")}` }], true, { preferLite: true }));
    let n = 0;
    (c?.l || []).forEach(o => { const x = l[+o.n - 1], k = EXPENSE_CATS.find(t => t.id === o.tur && t.id !== "Diğer"); if (x && k) { const a = isyeriAnahtari(x.merchant); taslak?.l.forEach(y => { if (isyeriAnahtari(y.merchant) === a) y.kat = k.id; }); n++; } });
    showToast(n ? `${n} yeri tanıdım.` : "Bu yerleri ben de çıkaramadım, sonra sana sorarım.");
  } catch { showToast("Şu an soramadım. Kaydet, sonra tek tek sorarım.", { type: "error" }); }
  mesgul = ""; ciz();
}
export function ekstreKaydet() {
  const l = taslak?.l.filter(x => x.al) || [];
  if (!l.length) { showToast("İşaretli satır yok."); return; }
  if (!Array.isArray(state.shared.expenses)) state.shared.expenses = [];
  const now = Date.now(), kim = profileDisplayName(), c = cz(), idler = new Set(), eskiKart = c.kart, eskiKartlar = c.kartlar, eskiTaksit = c.taksit;
  l.forEach((x, i) => { const id = now + i; idler.add(id); state.shared.expenses.unshift({ id, updatedAt: id, date: x.date, merchant: x.merchant, amount: x.amount, category: x.kat, owner: kim, source: "Ekstre" }); });
  const taksit = taslak.l.filter(x => x.taksit && x.tur === "harcama" && x.taksit.kac > x.taksit.no);
  if (taksit.length) c.taksit = { ay: taksit.reduce((m, x) => (x.date > m ? x.date : m), "").slice(0, 7), toplam: Math.round(topla(taksit)), n: taksit.length, enUzun: Math.max(...taksit.map(x => x.taksit.kac - x.taksit.no)) };
  if (taslak.kartlar?.length) { c.kartlar = taslak.kartlar; delete c.kart; }
  c.son = { t: now, n: l.length };
  taslak = null; hataSoz = ""; gecti.clear();
  logOlay("ev", "harcama", "Ekstre yüklendi", `${l.length} yeni kayıt`);
  kisiselKaydet(); ortakKaydet(); ciz();
  document.querySelector(".kk-panel")?.scrollTo?.({ top: 0 });
  showToast(`💳 ${l.length} harcama yazıldı. Bakalım seni ne kadar tanıyorum.`, { type: "success", undoLabel: "Geri Al", duration: 6000, onUndo: () => {
    const t = Date.now(); activeExpenses().forEach(e => { if (idler.has(e.id)) { e.deleted = true; e.updatedAt = t; } });
    if (eskiKart) c.kart = eskiKart; else delete c.kart;
    if (eskiKartlar) c.kartlar = eskiKartlar; else delete c.kartlar;
    if (eskiTaksit) c.taksit = eskiTaksit; else delete c.taksit;
    kisiselKaydet(); ortakKaydet(); ciz();
  } });
}

// ---- JARVIS'in yorumu: tutar gitmez, yalnız oranlar gider ----
let yorum = null;
export async function cuzdanYorum() {
  if (yorum?.bekle) return;
  const l = benim(hepsi().filter(e => !e.tek && e.date >= gunEkle(todayISO(), -90))), t = topla(l);
  if (l.length < 10 || !t) { showToast("Önce biraz kayıt gerek. Bir ekstre yükle."); return; }
  yorum = { bekle: true }; ciz();
  const oran = Object.entries(grupla(l, e => e.category)).map(([k, x]) => `${k}: harcamanın %${Math.round(topla(x) / t * 100)}, alışveriş sayısının %${Math.round(x.length / l.length * 100)}`).join("; ");
  const hs = l.filter(e => [0, 6].includes(new Date(`${e.date}T12:00:00`).getDay())).length, h = harcamaHavasi();
  try {
    const m = await callGemini([{ text: `Sen JARVIS'sin: zeki, sıcak, hafif esprili bir yardımcı. Kişinin son üç aylık harcama ORANLARI (tutar yok): ${oran}. Hafta sonu payı %${Math.round(hs / l.length * 100)}. Bu ayın gidişi: ${h.ad}.
Türkçe, en çok 4 kısa cümle yaz: nasıl biri olduğunu bu oranlardan anlat, güzel bir yanını söyle, bu hafta deneyeceği tek küçük ve somut şey öner, sonunda onu düşündürecek tek bir soru sor. Yargılama, ders verme, rakam uydurma, sağlık ya da aile hakkında tahmin yürütme.` }], false, { preferLite: true, maxOutputTokens: 400 });
    yorum = { metin: String(m || "").trim().slice(0, 900) };
  } catch { yorum = { metin: "" }; showToast("Şu an düşünemedim, birazdan yeniden dene.", { type: "error" }); }
  ciz();
}

// ---- çizim ----
const GOK = {
  gunes: `<circle class="cz-gunes" cx="250" cy="44" r="24" fill="#fde047"/>`,
  bulut: `<circle cx="244" cy="38" r="20" fill="#fde047"/>${bulut(222, 56, "#fff")}`,
  yagmur: `${bulut(214, 44, "#dbe4f0")}${damla(6)}`,
  firtina: `${bulut(214, 40, "#94a3b8")}<path class="cz-simsek" d="M246 60l-12 20h11l-8 19 22-26h-11l8-13z" fill="#fde047"/>${damla(8)}`,
  bilinmez: `<g stroke="#e2e8f0" stroke-width="7" stroke-linecap="round" opacity=".6"><path d="M196 34h84M214 50h84M190 66h80"/></g>`
};
function bulut(x, y, r) { return `<g class="cz-bulut" fill="${r}"><ellipse cx="${x + 30}" cy="${y}" rx="38" ry="15"/><circle cx="${x + 20}" cy="${y - 11}" r="15"/><circle cx="${x + 42}" cy="${y - 13}" r="19"/></g>`; }
function damla(n) { return `<g stroke="#bfdbfe" stroke-width="3" stroke-linecap="round">${Array.from({ length: n }, (_, i) => `<path class="cz-damla" style="animation-delay:${(i * 0.37) % 1.1}s" d="M${204 + i * 11} 64l-3 9"/>`).join("")}</g>`; }
// ---- 35/#21 Abonelik gizli zam dedektörü ----
export function abonelikZamlari() {
  const l = hepsi().filter(e => !e.tek), yer = grupla(l, e => isyeriAnahtari(e.merchant)), zamlilar = [];
  Object.values(yer).forEach(x => {
    const aylar = grupla(x, e => e.date.slice(0, 7)), sir = Object.keys(aylar).sort();
    if (sir.length < 2) return;
    const sonAy = sir.at(-1), onceAy = sir.at(-2);
    if (aylar[sonAy].length !== 1 || aylar[onceAy].length !== 1) return;
    const sonT = Number(aylar[sonAy][0].amount) || 0, onceT = Number(aylar[onceAy][0].amount) || 0;
    if (onceT <= 0 || sonT <= onceT) return;
    const fark = sonT - onceT, yuzde = Math.round((fark / onceT) * 100);
    if (yuzde >= 5 && fark >= 10) zamlilar.push({ ad: aylar[sonAy][0].merchant, onceT, sonT, fark, yuzde, ay: sonAy });
  });
  return zamlilar.sort((a, b) => b.fark - a.fark).slice(0, 5);
}

// ---- 35/#22 Ay ortası hızından ay sonu bütçe tahmini ----
export function aySonuTahmini() {
  const ay = currentMonthKey(), [y, m] = ay.split("-").map(Number), ayGun = new Date(y, m, 0).getDate();
  const l = hepsi().filter(e => !e.tek && e.date.startsWith(ay) && e.date <= todayISO());
  const gun = Math.max(1, Number(todayISO().slice(8)));
  if (gun < 5 || l.length < 3) return null;
  const toplam = topla(l), gunluk = toplam / gun, tahmin = Math.round(gunluk * ayGun);
  const butceTop = Object.values(state.shared.budgets || {}).reduce((t, v) => t + (Number(v) || 0), 0);
  const eskiler = [1, 2, 3].map(n => ayEkle(ay, -n)).map(a => topla(hepsi().filter(e => !e.tek && e.date.startsWith(a)))).filter(x => x > 0);
  const referans = butceTop > 0 ? butceTop : (eskiler.length ? Math.round(eskiler.reduce((a, b) => a + b, 0) / eskiler.length) : 0);
  const asim = referans ? tahmin - referans : 0;
  return { gun, ayGun, toplam: Math.round(toplam), tahmin, referans, kaynak: butceTop > 0 ? "bütçe" : "ortalama", asim };
}

// ---- 100/#52 Aylık nakit akışı ve gün gün fatura çıkış takvimi ----
export function faturaTakvimi() {
  const ay = currentMonthKey(), faturalar = activeBills().filter(b => Number(b.dueDay) >= 1);
  if (!faturalar.length) return null;
  const tutar = (b) => Number(b.tutarlar?.[ay] ?? b.amount) || 0;
  const haftalar = [
    { ad: "1–7", bas: 1, bit: 7, top: 0, l: [] },
    { ad: "8–14", bas: 8, bit: 14, top: 0, l: [] },
    { ad: "15–21", bas: 15, bit: 21, top: 0, l: [] },
    { ad: "22–31", bas: 22, bit: 31, top: 0, l: [] }
  ];
  const sirali = [...faturalar].sort((a, b) => (Number(a.dueDay) || 1) - (Number(b.dueDay) || 1));
  sirali.forEach(b => {
    const g = Number(b.dueDay) || 1, t = tutar(b), odendi = (b.paidMonths || []).includes(ay);
    const h = haftalar.find(w => g >= w.bas && g <= w.bit) || haftalar[3];
    h.top += t;
    h.l.push({ ad: b.name, gun: g, tutar: t, odendi });
  });
  const enYogun = [...haftalar].sort((a, b) => b.top - a.top)[0];
  return { haftalar, enYogun, toplam: haftalar.reduce((t, h) => t + h.top, 0) };
}

const havaHtml = (h) => `<div class="cz-hava h-${h.tur}"><svg viewBox="0 0 310 110" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">${GOK[h.tur]}</svg><small>${ayAdi(currentMonthKey())}</small><b>${h.ad}</b>${h.toplam ? `<strong>${tl(h.toplam)}</strong>` : ""}<p>${escapeHtml(h.soz)}${h.kiyas ? ` Ayın ${h.gun}. gününe kadar ortalaman ${tl(h.kiyas)}.` : ""}</p></div>`;
const tahminHtml = () => {
  const t = aySonuTahmini();
  if (!t) return "";
  const uyari = t.referans && t.asim > 0;
  return `<div class="cz-serit-ek${uyari ? " uyari" : ""}"><b>📈 Ay sonu tahmini: ${tl(t.tahmin)}</b><small>${t.gun}/${t.ayGun}. gün hızıyla${t.referans ? (t.asim > 0 ? ` · ${t.kaynak} hedefini ${tl(t.asim)} aşabilir` : ` · ${t.kaynak} içinde (${tl(-t.asim)} pay)`) : ""}</small></div>`;
};
const zamHtml = () => {
  const l = abonelikZamlari();
  if (!l.length) return "";
  return `<div class="cz-kart cz-zam"><b>🔴 Gizli abonelik zammı (${l.length})</b>${l.map(z => `<div class="cz-zam-satir"><span>${escapeHtml(z.ad)}</span><em>${tl(z.onceT)} → <b>${tl(z.sonT)}</b> (+%${z.yuzde})</em></div>`).join("")}</div>`;
};
const nakitTakvimHtml = () => {
  const f = faturaTakvimi();
  if (!f) return "";
  const maks = Math.max(1, ...f.haftalar.map(h => h.top));
  return `<details class="cz-kart cz-nakit"><summary><b>📅 Fatura çıkış takvimi</b><small>${f.enYogun?.top ? `En yoğun: ${f.enYogun.ad}. günler (${tl(f.enYogun.top)})` : `${tl(f.toplam)}`}</small></summary>
    <div class="cz-nakit-bar">${f.haftalar.map(h => `<div class="cz-nk-col"><em>${h.top ? tl(h.top) : "—"}</em><div class="cz-nk-iz"><i style="height:${Math.max(8, Math.round(h.top / maks * 100))}%;background:${h === f.enYogun && h.top ? "#f43f5e" : "#38bdf8"};"></i></div><b>${h.ad}</b></div>`).join("")}</div>
    <div class="cz-nk-liste">${f.haftalar.flatMap(h => h.l).map(x => `<div class="cz-nk-satir${x.odendi ? " bitti" : ""}"><span>${x.gun}. gün · ${escapeHtml(x.ad)}</span><b>${x.tutar ? tl(x.tutar) : "Tutar yok"}${x.odendi ? " ✓" : ""}</b></div>`).join("")}</div></details>`;
};
const sizintiHtml = (s) => `<div class="cz-kart cz-siz"><svg viewBox="0 0 64 80" aria-hidden="true"><path d="M8 14h26a14 14 0 0 1 14 14v8H36v-6a4 4 0 0 0-4-4H8z" fill="#94a3b8"/><rect x="17" y="4" width="16" height="5" rx="2.5" fill="#64748b"/><path d="M23 8h4v7h-4z" fill="#64748b"/><path class="cz-tip" d="M42 42c5 7 6 9 6 11a6 6 0 0 1-12 0c0-2 1-4 6-11z" fill="#60a5fa"/><path d="M22 70h40l-4 9H26z" fill="#475569"/></svg>
  <div><b>Sessiz sızıntı</b><p>${escapeHtml(s.ad.replace(/^./, c => c.toLocaleUpperCase("tr-TR")))}: 30 günde ${s.n} kez, her biri ${tl(s.biri)} civarında. Toplamı <strong>${tl(s.toplam)}</strong>.</p><small>Böyle giderse yılda ${tl(s.yil)}. Yarısını kessen ayda ${tl(s.toplam / 2)} cebinde kalır.</small></div></div>`;
function soruHtml(l) {
  const s = l[0];
  return `<div class="cz-kart cz-soru"><small>JARVIS soruyor${l.length > 1 ? `, ${l.length} sorudan ilki` : ""}</small><p>${escapeHtml(s.soz)}</p><div class="cz-cip">${s.d.map(([ad, v]) => `<button data-k="${escapeHtml(s.k)}" onclick="cuzdanCevap(this.dataset.k,'${v}')">${escapeHtml(ad)}</button>`).join("")}<button class="son" data-k="${escapeHtml(s.k)}" onclick="cuzdanCevap(this.dataset.k,'sonra')">Sonra</button></div></div>`;
}
function hedefHtml() {
  const h = hedefDurum(), seri = cz().seri || 0;
  if (h?.bitti) return `<div class="cz-kart"><b>${h.kayit < 5 ? "Ayın ekstresi eksik" : h.tuttu ? "🎉 Hedefi tuttun" : "Az kaldı"}</b><p>${h.kayit < 5 ? `${ayAdi(h.ay)} hedefini ölçmem için o ayın ekstresini yükle.` : h.tuttu ? `${h.kat} ${tl(h.giden)} ile bitti, ortalamandan ${tl(Math.max(0, h.ort - h.giden))} az. Bunu kendine güzel bir şeye ayırabilirsin.` : `${h.kat} ${tl(h.giden)} ile bitti, çizgi ${tl(h.tavan)} idi. Çizgiyi biraz gevşetip yeniden deneyelim.`}</p><div class="kk-dugmeler"><button class="kk-d dolu" onclick="cuzdanHedef('yeni')">Yeni hedef</button></div></div>`;
  if (h) { const o = Math.min(100, h.giden / h.tavan * 100), [y, a] = h.ay.split("-").map(Number), kalanGun = new Date(y, a, 0).getDate() - +todayISO().slice(8) + 1, kalan = h.tavan - h.giden; return `<div class="cz-kart"><b>${ikon(h.kat)} Hedefin: ${escapeHtml(h.kat)}</b><div class="cz-yol"><i style="width:${o}%" class="${kalan < 0 ? "tasti" : ""}"></i></div><p>${h.basla ? `${ayAdi(h.ay)} başında başlıyor. Çizgi ${tl(h.tavan)}.` : kalan >= 0 ? `${tl(h.giden)} gitti, ${tl(kalan)} kaldı. Günde ${tl(kalan / kalanGun)} ile tutar.` : `Çizgiyi ${tl(-kalan)} geçtin. Ayın kalanını sakin geçirmek yine de fark eder.`}${seri ? ` Üst üste ${seri} ay tuttun.` : ""}</p><div class="cz-cip"><button class="son" onclick="cuzdanHedef('birak')">Hedefi bırak</button></div></div>`; }
  const o = hedefOneri();
  return o ? `<div class="cz-kart"><b>Küçük bir hedef ister misin?</b><p>${ikon(o.kat)} ${escapeHtml(o.kat)}: ortalaman ${tl(o.ort)}. ${ayAdi(o.ay).split(" ")[0]} ayında ${tl(o.tavan)} ile bitirirsen ${tl(o.kalan)} sana kalır.${seri ? ` Üst üste ${seri} ay tuttun.` : ""}</p><div class="cz-cip"><button class="dolu" onclick="cuzdanHedef('al')">Varım</button>${o.cok ? `<button onclick="cuzdanHedef('baska')">Başka bir şey</button>` : ""}</div></div>` : "";
}
const grupAc = new Set(["harcama"]);
export function ekstreAc(tur) { grupAc.has(tur) ? grupAc.delete(tur) : grupAc.add(tur); ciz(); }
function yukleHtml() {
  if (sifreCoz) return `<div class="cz-kart"><b>🔐 Bu ekstre şifreli</b><p>${sifreCoz.yanlis ? "Bu şifre açmadı, bir daha dene. " : ""}Bankanın verdiği PDF şifresini yaz. Şifre yalnız bu telefonda kullanılır, saklanmaz.</p><form onsubmit="event.preventDefault();ekstreSifre()"><input id="ekSifre" type="password" autocomplete="off" placeholder="PDF şifresi" /><div class="cz-cip"><button class="dolu">Aç</button><button type="button" class="son" onclick="ekstreSifre(true)">Vazgeç</button></div></form></div>`;
  if (mesgul) return `<div class="cz-kart"><p class="jv-bekle">${mesgul}</p></div>`;
  if (taslak) {
    const sec = taslak.l.filter(x => x.al), bil = bilinmeyen().length;
    return `<div class="cz-kart cz-onizle"><b>Ekstreni okudum</b><p>${sec.length} harcama, toplam ${tl(topla(sec))}.${taslak.eski ? ` ${taslak.eski} satır zaten kayıtlıydı, atladım.` : ""} İstemediğinin işaretini kaldır, sonra kaydet.${taslak.l.some(x => x.tur === "transfer" && !x.al) ? " Havaleleri işaretlemedim; içinde kira gibi bir gider varsa aç ve işaretle." : ""}</p>
      ${bil ? `<div class="cz-cip"><button onclick="ekstreYerSor()">✨ Tanımadığım ${bil} yeri Gemini'ye sor</button></div><small>Yalnız işyeri adları gider; tutar ve tarih gitmez.</small>` : ""}
      ${["transfer", "nakit", "birikim", "harcama", "iade", "odeme", "gelen"].map(t => { const l = taslak.l.filter(x => x.tur === t); return l.length ? `<div class="cz-grup"><button class="cz-gbas" onclick="ekstreAc('${t}')"><b>${TUR_AD[t]}</b> ${l.length} satır ${grupAc.has(t) ? "▾" : "▸"}</button>${["harcama", "transfer", "nakit"].includes(t) ? `<button class="cz-hep" onclick="ekstreGrup('${t}')">${l.every(x => x.al) ? "Hiçbiri" : "Hepsi"}</button>` : ""}</div>
        ${grupAc.has(t) ? l.sort((a, b) => b.date.localeCompare(a.date)).map(x => `<label class="cz-satir ${x.al ? "" : "yok"}">${["odeme", "gelen", "iade"].includes(t) ? "<i></i>" : `<input type="checkbox" ${x.al ? "checked" : ""} onchange="ekstreTik(${x.i})" />`}<span>${t === "harcama" ? `${ikon(x.kat)} ` : ""}${escapeHtml(x.merchant)}<small>${formatShortDate(x.date)}${x.taksit ? ` · taksit ${x.taksit.no}/${x.taksit.kac}` : ""}${x.iadeli ? " · iade edilmiş" : ""}</small></span><em>${x.amount.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ₺</em></label>`).join("") : ""}` : ""; }).join("")}
      <div class="cz-kaydet"><button class="kk-d dolu" onclick="ekstreKaydet()">${sec.length} harcamayı kaydet</button><button class="kk-d" onclick="ekstreVazgec()">Vazgeç</button></div></div>`;
  }
  return `<div class="cz-kart cz-yukle">${hataSoz ? `<p class="cz-hata">${escapeHtml(hataSoz).replace(/\n/g, "<br>")}</p>` : ""}<label class="kk-d dolu">📄 Ekstre yükle<input type="file" multiple accept=".pdf,.xlsx,.xls,.csv,.txt,application/pdf,text/csv,text/plain,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onchange="ekstreSec(event)" /></label><small>Kart ekstresi ya da hesap dökümü: PDF, Excel, CSV. Birkaç ayı birden seçebilirsin. Dosya bu telefonda okunur, hiçbir yere gönderilmez.</small></div>`;
}
panelEkle("cuzdan", () => {
  if (ozelKapali()) return { ad: "Harcama havası", ic: ozelKilitHtml("Harcamaların") };
  if (taslak || mesgul || sifreCoz) return { ad: "Ekstre", ic: yukleHtml() };
  const h = harcamaHavasi(), s = sizinti(), t = harcamaTanisi(), q = sorular(), iyi = iyiHaber(), tk = cz().taksit;
  return { ad: "Harcama havası", ic: `${havaHtml(h)}
    ${tahminHtml()}
    ${zamHtml()}
    ${nakitTakvimHtml()}
    ${iyi ? `<p class="cz-iyi">👏 ${escapeHtml(iyi.kat)} geçen ayın aynı gününe göre ${tl(iyi.az)} daha az.</p>` : ""}
    ${q.length ? soruHtml(q) : ""}
    ${t.length ? `<h4 class="cz-h">Seni böyle tanıyorum</h4><div class="cz-tani">${t.map(x => `<div><i>${x.i}</i><b>${escapeHtml(x.ad)}</b><p>${escapeHtml(x.soz)}</p></div>`).join("")}</div>
      ${yorum?.metin ? `<div class="cz-kart cz-yorum"><p>${escapeHtml(yorum.metin).replace(/\n+/g, "<br>")}</p></div>` : ""}<div class="cz-cip"><button ${yorum?.bekle ? "disabled" : ""} onclick="cuzdanYorum()">${yorum?.bekle ? "Düşünüyorum…" : yorum?.metin ? "Bir daha anlat" : "✨ JARVIS beni anlatsın"}</button></div>${yorum ? "" : `<small class="cz-not">Yalnız oranlar gider, tutar gitmez.</small>`}` : ""}
    ${s ? sizintiHtml(s) : ""}
    ${hedefHtml()}
    ${tk && tk.ay >= ayEkle(currentMonthKey(), -1) ? `<p class="cz-not">Kartında süren ${tk.n} taksit var: ayda ${tl(tk.toplam)}, en uzunu ${tk.enUzun} ay daha.</p>` : ""}
    ${yukleHtml()}
    <div class="kk-dugmeler"><button class="kk-d" onclick="kkPanelKapat();openApp('ev');setEvTab('harcama')">Bütün harcamalar</button></div>` };
}, { ortak: true });
kutuEkle("cuzdan", () => {
  if (ozelKapali()) return ["💳", "Harcama havası", "Kilitli"];
  const h = harcamaHavasi(), q = sorular().length;
  return [h.ikon, "Harcama havası", h.tur === "bilinmez" ? (hepsi().length ? "Kayıt bekliyor" : "Ekstre yükle") : q ? `${h.ad}, ${q} soru var` : h.ad];
});
export const cuzdanSerit = () => { if (ozelKapali()) return ""; const h = harcamaHavasi(); return `<i>${h.ikon}</i><span><b>Harcama havası: ${h.ad}</b><small>Seni ne kadar tanıdım, sızıntı, hedef</small></span><em>›</em>`; };
export function cuzdanAc() { window.kkPanel?.("cuzdan"); }

// JARVIS'in bilgisi: tutarlar yuvarlak, işyeri adı en çok bir tane.
export function cuzdanOzeti() {
  const h = harcamaHavasi(), s = sizinti(), hd = hedefDurum(), l = [];
  if (h.kiyas) l.push(`ayın gidişi ${h.ad} (${h.soz})`);
  harcamaTanisi().forEach(t => l.push(t.ad));
  if (s) l.push(`küçük küçük biriken: ${s.kat}, 30 günde ${s.n} kez, yaklaşık ${yuvarla(s.toplam)} ₺`);
  if (hd && !hd.bitti) l.push(`hedefi: ${hd.kat} en çok ${hd.tavan} ₺`);
  return l.join(" | ");
}
