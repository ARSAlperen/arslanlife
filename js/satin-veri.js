// Satın alma bölümünün verisi: her ürün shared.priceWatch içinde tek kayıttır ve istekten eve kadar aynı kayıtta ilerler.
// asama: istek (aday aranıyor), bekle (fiyat izleniyor), yolda, iade (14 gün), evde, verildi (iade edildi).
// Fiyat sonuçları rooms/{oda}/radar/fiyat belgesindedir (scripts/fetch_price_watch.py yazar). Ekran çizmez.
import { state, todayISO, tirnakKod } from "./state.js?v=9.48.10";
import { radarOku, ortakHazir } from "./firebase.js?v=9.48.10";
import { canli, ortakKaydet, yeniId, adi } from "./film-veri.js?v=9.48.10";
import { gunEkle } from "./brifing.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";

const DEPO = "arslanlife_fiyat_radar";
export let F = { updatedAt: null, items: {}, tufe: {} };
const fYaz = (v) => { F = { updatedAt: v?.updatedAt || null, items: v?.items && typeof v.items === "object" ? v.items : {}, tufe: v?.tufe && typeof v.tufe === "object" ? v.tufe : {} }; };
try { fYaz(JSON.parse(localStorage.getItem(DEPO) || "null")); } catch {}
let okundu = 0, cizen = () => {};
export const satinCizHook = (f) => { cizen = f; };
export const satinCiz = () => cizen();
// "tamam", "bos" (henüz tarama yok) ya da "kopuk" (bulut bağlantısı yok).
export async function fiyatYukle(zorla = false) {
  if (!zorla && Date.now() - okundu < 10 * 60000) return "tamam";
  const b = await radarOku("fiyat");
  if (!b) return ortakHazir() ? "bos" : "kopuk";
  try { fYaz(JSON.parse(b.json)); localStorage.setItem(DEPO, JSON.stringify(F)); okundu = Date.now(); } catch { return "bos"; }
  cizen();
  return "tamam";
}

// ---------- yazı ----------
export const kes = (s, n = 120) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export const tl = (n) => `${Math.round(Number(n) || 0).toLocaleString("tr-TR")} TL`;
export const sayiYaz = (n) => Math.round(Number(n) || 0).toLocaleString("tr-TR");
const sade = (s) => String(s || "").toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9]+/g, " ").trim();
export const gunFark = (a, b = todayISO()) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86400000);
export const gunAd = (iso, yil = false) => (/^\d{4}-\d\d-\d\d$/.test(iso || "") ? new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", ...(yil || iso.slice(0, 4) !== todayISO().slice(0, 4) ? { year: "numeric" } : {}) }) : "");
export const kacGun = (n) => (n === 0 ? "bugün" : n === 1 ? "yarın" : n === -1 ? "dün" : n > 0 ? `${n} gün sonra` : `${-n} gün önce`);
export const yilEkle = (iso, y) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + y); return d.toISOString().slice(0, 10); };
export const adresMi = (u) => /^https:\/\/[^\s"'<>]+$/.test(String(u || ""));

// ---------- kayıtlar ----------
export const hepsi = () => canli(state.shared.priceWatch);
export const urunBul = (id) => hepsi().find(u => String(u.id) === String(id));
export const durak = (u) => (u.asama === "iade" && u.iadeSon && u.iadeSon < todayISO() ? "evde" : u.asama || "bekle");
export const duraktakiler = (...l) => hepsi().filter(u => l.includes(durak(u)));
export function yaz(u, yeni = {}) {
  const ek = { ...yeni, updatedAt: Date.now() };
  Object.assign(u, ek);
  // Bulut eşitlemesi kaydı yeni bir nesneyle değiştirir: uzun süren arama elindeki eski nesneye yazarsa sonuç kaybolurdu.
  const simdiki = (state.shared.priceWatch || []).find(x => String(x.id) === String(u.id));
  if (simdiki && simdiki !== u) Object.assign(simdiki, ek);
  ortakKaydet();
  return simdiki || u;
}
export function ekle(o) {
  if (!Array.isArray(state.shared.priceWatch)) state.shared.priceWatch = [];
  const u = { id: yeniId(), updatedAt: Date.now(), targetPrice: 0, addedBy: adi(), eklendi: todayISO(), ...o, name: kes(o.name, 120) || "Adsız ürün" };
  state.shared.priceWatch.unshift(u);
  ortakKaydet();
  return u;
}
// Konu süzgecinden geçmeyen ad kayda girmez.
export const adOlur = (s) => Boolean(kes(s)) && !konuMu(s);
export function linktenAd(url) {
  try {
    const p = decodeURIComponent(new URL(url).pathname).split("/").filter(Boolean), dp = p.indexOf("dp");
    const ham = (dp > 0 ? p[dp - 1] : p.filter(x => x.includes("-")).sort((a, b) => b.length - a.length)[0]) || "";
    const ad = ham.replace(/\.html?$/i, "").replace(/^en-ucuz-/i, "").replace(/(-fiyati?)?,\d+$/i, "").replace(/-pm?-[A-Z0-9]+$/i, "").replace(/-+/g, " ").trim();
    return ad.split(" ").map(x => (/\d/.test(x) ? x.toLocaleUpperCase("tr-TR") : x.charAt(0).toLocaleUpperCase("tr-TR") + x.slice(1))).join(" ").slice(0, 90);
  } catch { return ""; }
}
// Haberden, kitaptan, oyundan ve JARVIS'ten gelen ürün: adı ya da linki bellidir, fiyatı hemen izlenir.
export function fiyatIzle(ad, { url = "", hedef = 0, ...ek } = {}) {
  return ekle({ name: ad, targetPrice: Number(hedef) || 0, url: adresMi(url) ? url : "", akakceQuery: kes(ad, 90), asama: "bekle", ...ek }).id;
}

// Aynısı var mı: sözlerin çoğu tutuyorsa benzer sayılır; model numarası farklıysa sayılmaz.
const BOS_SOZ = new Set(["ve", "ile", "icin", "yeni", "siyah", "beyaz", "gri", "adet", "li", "lu", "tl", "bir"]);
export function benzer(ad, disi = 0) {
  const a = sade(ad).split(" ").filter(x => x.length > 1 && !BOS_SOZ.has(x));
  if (!a.length) return [];
  return hepsi().filter(u => u.id !== disi && durak(u) !== "verildi").filter(u => {
    const b = sade(`${u.name} ${u.marka || ""} ${u.model || ""}`).split(" ").filter(x => x.length > 1 && !BOS_SOZ.has(x)), ort = a.filter(x => b.includes(x));
    const ka = a.filter(x => /\d/.test(x)), kb = b.filter(x => /\d/.test(x));
    if (ka.length && kb.length && !ka.some(x => kb.includes(x))) return false;
    return ort.length / Math.min(a.length, new Set(b).size || 1) >= 0.6 && (ort.length > 1 || Math.min(a.length, b.length) === 1);
  });
}
export function benzerSozu(ad, disi = 0) {
  const x = benzer(ad, disi)[0];
  if (!x) return "";
  const evde = ["evde", "iade"].includes(durak(x));
  return evde ? `Evde benzeri var: ${x.name}${x.oda ? `, ${x.oda}` : ""}` : durak(x) === "yolda" ? `Benzeri yolda: ${x.name}` : `${x.addedBy && x.addedBy !== adi() ? `${x.addedBy} de eklemiş` : "Listede benzeri var"}: ${x.name}`;
}

// ---------- fiyat ----------
export const canliF = (u) => F.items[String(u.id)] || {};
export const resim = (u) => { const r = canliF(u).image || u.image || ""; return adresMi(r) ? r : ""; };
export const satista = (u) => canliF(u).stok !== false;
export const fiyati = (u) => Number(canliF(u).currentPrice) || Number(u.estPrice) || 0;
// Geçmişte yalnız değişen gün durur; hesaplar için gün gün açılır. Satışta olmadığı günler sayılmaz.
export function gunluk(u) {
  const f = canliF(u), l = (Array.isArray(f.points) ? f.points : []).filter(x => x?.d), son = f.son || l.at(-1)?.d, out = [];
  l.forEach((x, i) => { const bit = l[i + 1]?.d || (son && gunEkle(son, 1)); if (Number(x.p) > 0) for (let g = x.d, n = 0; g < bit && n < 1500; g = gunEkle(g, 1), n++) out.push({ d: g, p: Number(x.p) }); });
  return out;
}
const dilim = (l, y) => { const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * y))]; };
export function sahteIndirim(u) {
  const f = canliF(u), l = gunluk(u), p = Number(f.currentPrice);
  if (!p || l.length < 6) return "";
  let i = l.length - 1;
  while (i > 0 && l[i - 1].p === l.at(-1).p) i--;
  const once = l.slice(Math.max(0, i - 10), i), dususVar = i > 0 && l[i - 1].p > p * 1.03;
  // "Önceki fiyat", indirimden önceki son 10 günün en düşüğü olmak zorundadır.
  if (Number(f.etiketEski) > 0 && once.length >= 5) {
    const dip = Math.min(...once.map(x => x.p));
    if (f.etiketEski > dip * 1.03) return `Etikette önceki fiyat ${tl(f.etiketEski)} yazıyor. Bizim kaydımızda indirimden önceki 10 günün en düşüğü ${tl(dip)}.`;
  }
  if (dususVar) {
    let j = i - 1;
    while (j > 0 && l[j - 1].p > p * 1.03) j--;
    if (j > 0 && i - j <= 30 && l[j - 1].p <= p * 1.02) return `${kacGun(gunFark(l[j - 1].d))} de ${tl(l[j - 1].p)} idi. Araya ${tl(Math.max(...l.slice(j, i).map(x => x.p)))} yazıldı, bugün ${tl(p)}.`;
  }
  return "";
}
// Aylık TÜFE (yüzde). Kaynak: Merkez Bankası, Tüketici Fiyatları tablosu; yeni ayları tarama ekler (F.tufe).
const TUFE = { "2024-10": 2.88, "2024-11": 2.24, "2024-12": 1.03, "2025-01": 5.03, "2025-02": 2.27, "2025-03": 2.46, "2025-04": 3.00, "2025-05": 1.53, "2025-06": 1.37, "2025-07": 2.06, "2025-08": 2.04, "2025-09": 3.23, "2025-10": 2.55, "2025-11": 0.87, "2025-12": 0.89, "2026-01": 4.84, "2026-02": 2.96, "2026-03": 1.94, "2026-04": 4.18, "2026-05": 1.71, "2026-06": 0.99, "2026-07": 1.78, "2026-08": 1.84, "2026-09": 1.84, "2026-10": 2.58, "2026-11": 1.11 };
export const TUFE_ILK = "2024-09";
export function bugununParasi(p, ay) {
  const t = { ...TUFE, ...F.tufe };
  return Object.keys(t).filter(k => k > ay && k <= todayISO().slice(0, 7)).reduce((n, k) => n * (1 + t[k] / 100), p);
}
// Bir yıla en yakın eski fiyat: kaydımızdan (en az 60 gün) ya da kişinin yazdığı.
export function gercekUcuz(u) {
  const l = gunluk(u), p = fiyati(u), sinir = gunEkle(todayISO(), -60);
  const x = u.eskiF?.p ? { p: Number(u.eskiF.p), ay: u.eskiF.ay, elle: true } : (() => { const y = l.filter(g => g.d <= sinir).sort((a, b) => Math.abs(gunFark(a.d) + 365) - Math.abs(gunFark(b.d) + 365))[0]; return y ? { p: y.p, ay: y.d.slice(0, 7) } : null; })();
  if (!x || !p || x.ay < TUFE_ILK) return null;
  const b = bugununParasi(x.p, x.ay);
  return { ...x, bugun: b, yuzde: Math.round((p / b - 1) * 100), etiket: Math.round((p / x.p - 1) * 100) };
}
// Kargo ve kupondan sonra ödenecek tutar. Kargo null ise sayfada yazmıyordur.
export function odenecek(u) {
  const f = canliF(u), s = f.satici?.[0], etiket = s?.p && s.p + (s.kargo || 0) <= (Number(f.currentPrice) || Infinity) + (f.kargo || 0) ? s.p : fiyati(u);
  const kargo = u.kargoTutar ?? s?.kargo ?? f.kargo ?? null, kupon = Number(u.kupon) || 0;
  return { etiket, kargo, kupon, sayfaKupon: Number(f.kupon) || 0, magaza: s?.ad || "", toplam: Math.max(0, etiket - kupon) + (kargo || 0) };
}
const yuvarla = (n) => (n >= 10000 ? Math.floor(n / 100) * 100 : n >= 1000 ? Math.floor(n / 50) * 50 : Math.floor(n / 10) * 10);
export function hedefOner(u) {
  const p = fiyati(u), l = gunluk(u).slice(-365);
  if (!p) return null;
  if (l.length < 14) return { h: yuvarla(p * 0.92), neden: `${l.length ? `Henüz ${l.length} günlük kayıt var` : "Henüz fiyat kaydı yok"}, bugünkünün yüzde 8 altını yazdım.` };
  const dip = Math.min(...l.map(x => x.p)), ucuz = dilim(l.map(x => x.p), 0.1);
  if (p > ucuz * 1.02) return { h: yuvarla(ucuz), neden: `${l.length} günlük kayıtta her on günün birinde bu fiyata iniyor, en düşüğü ${tl(dip)}.` };
  return { h: yuvarla(p * 0.97), neden: `Bugün zaten kaydın en ucuz günlerinden. Bundan yüzde 3 aşağısı yeni bir dip olur.` };
}
const ESKI_GUN = 3;
const RADAR_NEDEN = { engel: "Mağaza taramayı engelledi", bulunamadi: "Fiyat sitesinde sonuç çıkmadı, adı kısalt", eslesmedi: "Bulunan ürünler ada uymadı, adı düzelt ya da link ver", fiyatsiz: "Sayfada fiyat yazmıyor", yok: "Link artık açılmıyor", acilmadi: "Sayfa açılmadı, yarın yeniden bakacağım" };
// Tek kelimelik karar: { soz, renk: iyi|bekle|dur|sus, neden, isik }. Yalnız kayıttaki veriye dayanır.
export function karar(u) {
  const f = canliF(u), p = fiyati(u), l = gunluk(u), n = l.length, hedef = Number(u.targetPrice) || 0, dayanak = n ? `${n} günlük kayda dayanıyor.` : "";
  const don = (soz, renk, ...neden) => ({ soz, renk, neden: neden.filter(Boolean), isik: renk === "iyi", dayanak });
  if (durak(u) === "istek") return don("Seç", "sus", u.adaylar?.length ? `${u.adaylar.length} aday hazır.` : "Önce adaylara bakalım.");
  if (f.stok === false) return don("Tükendi", "sus", "Satışa dönünce haber veririm.");
  if (!p) return don("Bakıyorum", "sus", f.neden ? `${RADAR_NEDEN[f.neden] || "Fiyat alınamadı"}.` : u.url ? "Sayfadan fiyatı okuyamadım. Sabah 10:30 taramasında yeniden denerim." : "Henüz fiyat yok, satıştakilere bakıyorum.");
  // Tarama birkaç gündür bu ürünü göremediyse eski fiyata bakarak "Al" denmez.
  if (f.son && gunFark(f.son) < -ESKI_GUN) return don("Eski fiyat", "sus", `Fiyatı en son ${gunAd(f.son)} gördüm, güncel olmayabilir. Mağazadan bakmadan karar verme.`);
  const sahte = sahteIndirim(u), yeni = u.bilgi?.yeni?.yakin ? u.bilgi.yeni.metin : "", sinir = Number(u.ustSinir) || 0, dip = n ? Math.min(...l.map(x => x.p)) : p, pahali = n ? l.filter(x => x.p > p * 1.005).length : 0;
  const son30 = l.filter(x => gunFark(x.d) >= -30).map(x => x.p), dip30 = son30.length ? Math.min(...son30) : p;
  const dipSoz = n >= 7 ? (p <= dip * 1.005 ? "Kayıttaki en düşük fiyatı." : `Kayıttaki en düşük fiyatın ${tl(p - dip)} üstünde.`) : "", gunSoz = n >= 7 && pahali ? `İzlediğimiz ${n} günün ${pahali} gününde daha pahalıydı.` : "";
  if (hedef && p <= hedef) return don("Al", "iyi", `Hedefinin ${p < hedef ? `${tl(hedef - p)} altında` : "tam üstünde"}.`, sahte ? "Etiketteki indirim doğru değil ama fiyat hedefinde." : dipSoz, yeni);
  if (yeni) return don("Bekle", "bekle", yeni, gunSoz);
  if (sahte) return don("Bekle", "bekle", sahte);
  if (sinir && p > sinir) return don("Pahalı", "dur", `Koyduğun sınırın ${tl(p - sinir)} üstünde.`, dipSoz);
  if (n < 7) return don("Erken", "sus", `${n ? `Yalnız ${n} günlük fiyat kaydı var` : "Henüz fiyat kaydı yok"}, bir haftada netleşir.`);
  if (hedef && p > hedef * 1.1) return don("Bekle", "bekle", `Hedefinin ${tl(p - hedef)} üstünde.`, dipSoz);
  if (n >= 14 && (p <= dip * 1.03 || pahali / n >= 0.8) && Math.max(...l.map(x => x.p)) > dip * 1.04) return don("Al", "iyi", dipSoz, gunSoz);
  if (p > dip30 * 1.05) return don("Bekle", "bekle", `Son 30 günde ${tl(dip30)} olmuştu.`, gunSoz);
  return don("Normal", "sus", "Fiyatı bugünlerde hep bu civarda.", hedef ? `Hedefin ${tl(hedef)}.` : "");
}

// ---------- alındı, geldi, iade ----------
export const IADE_GUN = 14, GARANTI_YIL = 2;
export function teslimAl(u, gun = todayISO()) {
  return yaz(u, { asama: "iade", iadeSon: gunEkle(gun, IADE_GUN), garantiSon: u.garantiSon || yilEkle(gun, GARANTI_YIL), alim: { ...(u.alim || {}), teslim: gun } });
}
// yer "magaza" ise ürün elden alınmıştır: 14 günlük cayma hakkı yalnız internet alışverişindedir.
export function alindi(u, { fiyat = 0, magaza = "", gun = todayISO(), yer = "net", ...ek } = {}) {
  const alim = { ...(u.alim || {}), fiyat: Number(fiyat) || 0, magaza: kes(magaza, 40), gun, ...ek };
  return yaz(u, yer === "magaza" ? { asama: "evde", alim: { ...alim, teslim: gun, elden: true }, garantiSon: yilEkle(gun, GARANTI_YIL) } : { asama: "yolda", alim });
}
// Aldıktan sonra fiyat düştüyse aradaki fark. Küçük oynama söylenmez.
export function sonraDustu(u) {
  const a = Number(u.alim?.fiyat), f = canliF(u), p = Number(f.currentPrice);
  return ["yolda", "iade"].includes(durak(u)) && a && p && f.stok !== false && f.son >= (u.alim.gun || "") && a - p >= Math.max(100, a * 0.05) ? Math.round(a - p) : 0;
}

// ---------- evdeki eşya ----------
export const ODALAR = [["Salon", "🛋️"], ["Mutfak", "🍳"], ["Yatak odası", "🛏️"], ["Çalışma odası", "🖥️"], ["Banyo", "🛁"], ["Antre", "🚪"], ["Balkon", "🌤️"], ["Kiler", "📦"]];
export const odasi = (u) => ODALAR.find(([o]) => o === u.oda)?.[0] || "Kiler";
export const alisGunu = (u) => u.alim?.teslim || u.alim?.gun || u.alinma || "";
export const degeri = (u) => Number(u.alim?.fiyat) || Number(u.deger) || 0;
export function kullanimi(u) {
  const k = u.kullanim || {}, bas = k.bas || u.eklendi || todayISO(), gun = Math.max(0, -gunFark(bas)), n = (Number(k.n) || 0) + Math.floor(gun * (Number(k.kac) || 0) / ({ gun: 1, hafta: 7, ay: 30 }[k.per] || 1));
  return { n, basi: n > 0 && degeri(u) ? degeri(u) / n : 0 };
}
export const bakimGunu = (u, b) => { const d = new Date(`${b.son || u.eklendi || todayISO()}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + (Number(b.ay) || 6)); return d.toISOString().slice(0, 10); };
export const bakimlar = () => duraktakiler("evde", "iade").flatMap(u => (u.bakim || []).map((b, i) => ({ u, b, i, gun: bakimGunu(u, b) }))).sort((a, b) => a.gun.localeCompare(b.gun));
// Ömrünün yüzde 85'ini geçen eşyanın yerine geleni şimdiden izlemek için.
export const omruDolan = () => duraktakiler("evde").filter(u => { const g = alisGunu(u); return Number(u.omur) > 0 && g && !u.siradakiSus && !hepsi().some(x => x.yerine === u.id) && -gunFark(g) >= u.omur * 365 * 0.85; });

// ---------- bugün yapılacaklar: ekranın tepesi, ana ekran satırları ve JARVIS buradan okur ----------
export function bugunIsleri() {
  const b = todayISO(), l = [];
  for (const u of hepsi()) {
    const d = durak(u), ek = (tur, onem, bas, alt) => l.push({ tur, onem, u, bas, alt });
    if (d === "iade") {
      const k = gunFark(u.iadeSon);
      if (sonraDustu(u)) ek("dustu", 2, `${u.name}: fiyatı ${tl(sonraDustu(u))} düştü`, `İade edip yeniden alırsan fark cebinde kalır, ${gunAd(u.iadeSon)} son gün`);
      else if (k <= 3 && !u.kalsin) ek("iade", k ? 1 : 0, "Geri verecek misin?", `${u.name}, iade hakkı ${k ? gunAd(u.iadeSon) : "bugün"} bitiyor`);
    } else if (d === "yolda") {
      const g = u.alim?.geliyor;
      if (g && g <= b) ek("paket", 1, g === b ? "Bugün geliyor" : "Geldi mi?", `${u.name}${g === b && u.alim.saat ? `, ${u.alim.saat} arası` : g < b ? `, ${gunAd(g)} bekleniyordu` : ""}`);
    } else if (d === "bekle") { const k = karar(u); if (k.isik) ek("al", 3, `${u.name}, ${tl(fiyati(u))}`, k.neden[0]); }
    else if (d === "evde") { const g = u.garantiSon ? gunFark(u.garantiSon) : -1; if (g >= 0 && g <= 30 && !u.garantiSus) ek("garanti", 4, `${u.name}: garantisi ${g ? `${g} gün sonra` : "bugün"} bitiyor`, "Bir sorunu varsa şimdi söyle"); }
  }
  bakimlar().filter(x => x.gun <= b).forEach(({ u, b: k, i }) => l.push({ tur: "bakim", onem: 5, u, i, bas: k.ad, alt: `${u.name}, vakti geldi` }));
  omruDolan().forEach(u => l.push({ tur: "omur", onem: 6, u, bas: `${u.name} yaşlandı`, alt: "Yerine geleni şimdiden izleyelim mi? Bozulunca acele almazsın." }));
  return l.sort((a, b2) => a.onem - b2.onem);
}
export const satinUyarilari = () => bugunIsleri().filter(x => x.onem < 5).slice(0, 4).map(x => ({ kind: "satinalma", git: ["satinalma", "", `satin-${x.u.id}`], icon: { iade: "↩️", dustu: "📉", paket: "📦", al: "🎯", garanti: "🛡️" }[x.tur], title: x.tur === "iade" ? x.u.name : x.bas, badge: { iade: `İade: ${kacGun(gunFark(x.u.iadeSon))}`, dustu: "Fiyatı düştü", paket: "Paket", al: "Al", garanti: "Garanti" }[x.tur], urgent: x.onem <= 1 }));

// ---------- JARVIS'in okuduğu özet: evdeki eşyanın kaça alındığı yazılmaz ----------
export function satinSozu() {
  const l = [], s = (u) => { const k = karar(u), p = fiyati(u); return `${kes(u.name, 60)}${u.varyant ? ` (${kes(u.varyant, 30)})` : ""}: ${p ? tl(p) : "fiyatı yok"}, karar "${k.soz}" (${kes(k.neden.join(" "), 200)} ${k.dayanak})${u.targetPrice ? `, hedef ${tl(u.targetPrice)}` : ""}${u.bilgi?.sikayet?.length ? `, yorumlardaki şikâyetler: ${u.bilgi.sikayet.map(x => kes(x.metin, 60)).join("; ")}` : ""}`; };
  const ist = duraktakiler("bekle", "istek"), yol = duraktakiler("yolda"), iade = duraktakiler("iade"), ev = duraktakiler("evde");
  if (ist.length) l.push(`İstenenler: ${ist.slice(0, 12).map(s).join(" | ")}`);
  if (yol.length) l.push(`Yolda: ${yol.slice(0, 8).map(u => `${kes(u.name, 50)}${u.alim?.geliyor ? `, ${u.alim.geliyor} bekleniyor` : ""}${u.alim?.kargo ? `, ${u.alim.kargo}` : ""}`).join(" | ")}`);
  if (iade.length) l.push(`İade süresinde: ${iade.slice(0, 8).map(u => `${kes(u.name, 50)}, son gün ${u.iadeSon}`).join(" | ")}`);
  if (ev.length) l.push(`Evdeki eşyalar: ${ev.slice(0, 60).map(u => `${kes(u.name, 40)}${u.model ? ` ${kes(u.model, 24)}` : ""} (${odasi(u)}${alisGunu(u) ? `, ${alisGunu(u).slice(0, 7)}` : ""})`).join("; ")}${ev.length > 60 ? ` (+${ev.length - 60})` : ""}`);
  return l.join("\n");
}
export { tirnakKod };
