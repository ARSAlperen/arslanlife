// PlayStation bölümünün verisi: mağaza ve PS Plus dosyaları, hesap verisi, kendi kayıtlarımız, zevk hesabı. Ekran çizmez; çizenler psCiz() ile haberdar olur.
// Kaynaklar: data/ps5-prices, ps-plus, ps-katalog, ps-cikis (scripts/ps_veri.py) ve Firestore radar/psn, ps-fiyat, ps-raf (scripts/ps_kisisel.py).
import { state, saveLocal, escapeHtml, todayISO } from "./state.js?v=9.48.10";
import { pushPersonalToCloud, radarBak } from "./firebase.js?v=9.48.10";
import { fetchWithTimeout } from "./ui.js?v=9.48.10";
import { haberKonuMu } from "./suzgec.js?v=9.48.10";

export const V = { plus: {}, katalog: [], deals: [], cikis: [], psn: null, psnHata: "kapali", fiyat: null, raf: [], guncel: "", hazir: false };
export const isPs5EnabledForProfile = () => (state.config.profile || "alperen") === "alperen";
let cizen = () => {};
export const psCizHook = (f) => { cizen = f; };
export const psCiz = () => cizen();

// ---------- kendi kayıtlarımız: state.ps5 ----------
// games: fiyatı izlenenler, kayit: { oyunKod: { ad, puan, durum, sahip, t } }, plusAl: { "2026-12": [konsept] }, gec: destede geçilenler,
// aksam: { oyunKod: "Başka" denme sayısı }, ayar: { butce, uyelikSon, bildir, baglanti }, kupa: kupa odasının kayıtları (js/ps-kupa-veri.js), oynanan: "şu an oynuyorum" ve notu.
export function ps() {
  if (!state.ps5 || typeof state.ps5 !== "object") state.ps5 = {};
  const p = state.ps5;
  for (const k of ["games", "ignored", "releases", "oynanan", "gec"]) if (!Array.isArray(p[k])) p[k] = [];
  for (const k of ["kayit", "plusAl", "aksam", "ayar", "kupa"]) if (!p[k] || typeof p[k] !== "object" || Array.isArray(p[k])) p[k] = {};
  return p;
}
export function kaydet() { havuz = null; saveLocal(); pushPersonalToCloud(); }

// ---------- ad karşılaştırma ----------
const SURUM = /\b(ps5|ps4|playstation 5|playstation 4|edition|edisyon|surum\w*|standard|standart|luks|version|deluxe|ultimate|complete|gold|premium|dijital|digital|definitive|special|launch|limited|legendary|director s cut|directors cut|game of the year|goty|bundle|paketi?|cross gen|crossgen|ve|and|the|icin)\b/g;
const ROMA = { ii: "2", iii: "3", iv: "4", vi: "6", vii: "7", viii: "8", ix: "9", xiii: "13", xiv: "14", xv: "15", xvi: "16" };
// Oyun adının karşılaştırma hâli: sürüm sözleri atılır, Roma rakamı sayıya döner. scripts/ps_magaza.py duz() ile aynı kural, biri değişirse öteki de değişir.
export const oyunKod = (ad) => String(ad || "").replace(/ı/g, "i").replace(/İ/g, "I").replace(/[™®]/g, " ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[’'`´]s\b/g, "s").replace(/[^a-z0-9]+/g, " ").replace(SURUM, " ").split(" ").filter(Boolean).map(k => ROMA[k] || k).join(" ");
export const kisaAd = (ad) => String(ad || "").replace(/[™®]/g, "").replace(/\s*[-–]?\s*(PS4|PS5)[^A-Za-z]*(&|ve|and|\|)?[^A-Za-z]*(PS4|PS5)?.*$/i, "").replace(/\s*[-–]\s*(Cross-Gen|Standard|Standart|Dijital|Digital)\b.*$/i, "").replace(/\s+(Standard|Standart) (Edition|Sürümü?)$/i, "").trim() || String(ad || "");
const GENEL = new Set(["game", "world", "star", "super", "dead", "dark", "last", "legend", "legends", "marvel", "marvels", "tales", "shadow", "metal", "black", "great", "between", "call", "lost", "house", "little", "assassin", "red", "life", "king", "final"]);
// Serinin adı: "Metro Exodus" -> "metro". Çok genel ilk söz tek başına seri sayılmaz.
export const seriKok = (ad) => { const l = oyunKod(ad).split(" ").filter(x => !/^(a|an|of|\d+)$/.test(x)); return GENEL.has(l[0]) ? l.slice(0, 2).join(" ") : l[0] || ""; };
const sayi = (ad) => oyunKod(ad).split(" ").filter(x => /^\d+$/.test(x)).join(" ");

// ---------- türler ----------
const TUR = { "Rol Yapma Oyunları": "RPG", "Stratejik Rol Yapma Oyunu": "RPG", "Dungeon Crawler": "RPG", "Destansı": "RPG", "Sürüş/Yarış": "Yarış", "Birinci Şahıs Nişancı": "Nişancı", "Üçüncü Şahıs Nişancı": "Nişancı", "2D Dövüş": "Dövüş", "3D Dövüş": "Dövüş", "Beat 'Em Up": "Dövüş", "Gizem": "Gizem", "Fantezi": "Fantastik", "Benzersiz": "Farklı", "Sanatsal/Deneysel": "Farklı", "Platform Oyunu": "Platform", "Görünmezlik": "Gizlilik", "Gündelik": "Rahat", "Aile": "Aile", "Parti": "Parti" };
export const turSade = (l) => [...new Set((l || []).map(t => TUR[t] || t))].filter(t => t && t !== "Farklı").slice(0, 4);

// ---------- yükleme ----------
let yukleniyor = null, sonYukleme = 0, deneme = 0;
const dosya = async (ad) => { try { const r = await fetchWithTimeout(`./data/${ad}.json?t=${Math.floor(Date.now() / 600000)}`, {}, 9000); return r?.ok ? await r.json() : null; } catch { return null; } };
export function psYukle(zorla = false) {
  if (!isPs5EnabledForProfile()) return Promise.resolve();
  if (yukleniyor || (!zorla && Date.now() - sonYukleme < 1800000)) return yukleniyor || Promise.resolve();
  yukleniyor = (async () => {
    const [f, plus, kat, cik, psn, fiyat, raf] = await Promise.all([dosya("ps5-prices"), dosya("ps-plus"), dosya("ps-katalog"), dosya("ps-cikis"), radarBak("psn"), radarBak("ps-fiyat"), radarBak("ps-raf")]);
    if (f?.deals) { V.deals = f.deals; V.guncel = f.updatedAt || ""; }
    if (plus) V.plus = plus;
    if (kat?.l) V.katalog = kat.l;
    if (cik?.l) V.cikis = cik.l;
    if (psn.veri) V.psn = psn.veri;
    if (fiyat.veri) V.fiyat = fiyat.veri;
    if (raf.veri?.l) V.raf = raf.veri.l;
    V.psnHata = psn.hata;
    // Bulut okunamadıysa yarım saat beklenmez: zayıf bağlantıda birkaç kez kendiliğinden yeniden denenir.
    const okundu = !psn.hata && !fiyat.hata && !raf.hata;
    if (okundu) deneme = 0; else if (psn.hata !== "kapali" && deneme < 4) setTimeout(() => psYukle(), 5000 * 2 ** deneme++);
    V.hazir = true; havuz = null; sonYukleme = okundu && (f || plus) ? Date.now() : 0;
    if (plusIsle()) kaydet();
  })().catch(e => console.warn("PlayStation verisi:", e?.message)).finally(() => { yukleniyor = null; psCiz(); });
  return yukleniyor;
}

// ---------- havuz: bir oyun hakkında bildiğimiz her şey tek kayıtta ----------
let havuz = null, havuzIz = [];
const iz = () => { const p = ps(); return [p, p.games, p.releases, p.oynanan, p.plusAl, p.kayit]; };
const SAHTE = /\b(dlc|season pass|sezon bileti|soundtrack|artbook|yukseltme\w*|upgrade)\b/;
export function oyunlar() {
  // Buluttan gelen ya da geri alınan kayıt listeleri değiştirir; o zaman havuz yeniden kurulur.
  if (havuz && iz().every((x, i) => x === havuzIz[i])) return havuz;
  const h = new Map(), p = ps(), uyan = new Map();
  const al = (ad, k = "") => {
    const kod = uyan.get(k) || oyunKod(ad);
    if (!kod) return null;
    if (!h.has(kod)) h.set(kod, { kod, ad: kisaAd(ad), tur: [] });
    if (k && !uyan.has(k)) uyan.set(k, kod);
    const o = h.get(kod);
    if (k && !o.k) o.k = k;
    return o;
  };
  const doldur = (o, x) => { for (const a of ["id", "kapak", "soz", "yil"]) if (!o[a] && x[a]) o[a] = x[a]; for (const a of ["saat", "zor", "psaat"]) if (!(o[a] > 0) && x[a] > 0) o[a] = x[a]; if (!o.tur.length && x.tur?.length) o.tur = turSade(x.tur); };
  V.katalog.forEach(x => { const o = al(x.ad, x.k); if (!o) return; doldur(o, x); o.paket = x.paket; o.yerel ||= x.yerel; o.cevrim ||= x.cevrim; o.geldi = x.geldi; if (x.en) { o.en = x.en; uyan.set(oyunKod(x.en), o.kod); } });
  (V.plus.deneme || []).forEach(x => { const o = al(x.ad, x.k); if (o) { doldur(o, x); o.deneme = true; } });
  (V.plus.ayrilan || []).forEach(x => { const o = al(x.ad, x.k); if (o) { doldur(o, x); o.gidis = x.gun; } });
  (V.plus.aylik?.oyunlar || []).forEach(x => { const o = al(x.ad, x.k); if (o) { doldur(o, x); o.aylik = V.plus.aylik.ay; o.sonGun = V.plus.aylik.sonGun; } });
  (V.plus.sonraki?.oyunlar || []).forEach(x => { const o = al(x.ad, x.k); if (o) { doldur(o, x); o.gelecekAy = V.plus.sonraki.bas; } });
  V.cikis.forEach(x => { const o = al(x.ad, x.k); if (o) { doldur(o, x); o.cikis = x.gun; o.cikisFiyat = x.fiyat; o.oncekiGun = x.oncekiGun; if (x.yerel > 1) o.yerel = true; } });
  V.deals.forEach(d => {
    if (SAHTE.test(oyunKod(d.name))) return;
    const o = al(d.name, d.k), f = { id: d.id, taban: d.basePrice, fiyat: d.discountedPrice, yuzde: d.discountPct, bitis: d.dealEndsAt || "", plusFiyat: d.plusFiyat || 0, dip: d.lowestPrice, dipGun: d.lowestDate, nokta: d.nokta || [], yeni: d.isNewDeal, ad: d.name };
    if (!o) return;
    (o.surumler ||= []).push(f);
    if (!o.f || f.fiyat < o.f.fiyat) o.f = f;
    doldur(o, { id: d.id, kapak: d.cover });
  });
  V.raf.forEach(x => { const o = al(x.ad, x.k); if (o) { doldur(o, x); if (Number(x.kisi) > 1) o.yerel = true; } });
  (V.fiyat?.l || []).forEach(x => {
    if (x.yok) return;
    const o = al(x.ad, x.k);
    if (!o) return;
    doldur(o, x);
    if (x.fiyat && (!o.f || x.fiyat <= o.f.fiyat)) o.f = { id: x.id, taban: x.taban, fiyat: x.fiyat, yuzde: x.taban ? Math.round(100 * (1 - x.fiyat / x.taban)) : 0, bitis: x.bitis || "", plusFiyat: x.plusFiyat || 0, dip: x.dip, dipGun: x.dipGun, nokta: o.f?.nokta || [], ad: x.magazaAd };
    if (x.surum?.length > 1) o.surumFiyat = x.surum;
  });
  (V.psn?.oyun || []).forEach(x => { const o = al(x.ad, x.k); if (!o) return; doldur(o, x); o.psn = x; if (x.dk || x.son || x.kup) o.oynadi = true; });
  p.games.forEach(g => { const o = al(g.name); if (!o) return; if (g.owned) o.elleSahip = true; else o.takip = g; });
  p.releases.forEach(r => { const o = al(r.name); if (o) { o.bekle = r; o.cikis ||= r.date; } });
  p.oynanan.forEach(x => { const o = al(x.ad); if (o && (!o.oyna || (o.oyna.durum && !x.durum))) o.oyna = x; });
  Object.entries(p.kayit).forEach(([kod, x]) => { const o = h.get(kod) || h.get(uyan.get(kod)) || al(x.ad); if (o) o.kayit = x; });
  h.forEach(o => { o.sahip = sahipligi(o); o.durum = durumu(o); });
  havuz = h; havuzIz = iz();
  havuz.uyan = uyan;
  return h;
}
export const oyunBul = (ad) => {
  const h = oyunlar(), kod = oyunKod(ad);
  if (!kod) return null;
  const tam = h.get(kod) || h.get(h.uyan.get(kod));
  if (tam) return tam;
  if (kod.length < 4) return null;
  const arananSayi = sayi(ad);
  let enIyi = null, enFark = Infinity;
  for (const [k, o] of h.entries()) {
    const uyar = k.startsWith(`${kod} `) || (k.length >= 4 && kod.startsWith(`${k} `));
    if (!uyar) continue;
    const adaySayi = sayi(o.ad || k);
    if (arananSayi && adaySayi && arananSayi !== adaySayi) continue;
    const fark = Math.abs(k.length - kod.length);
    if (fark < enFark) { enFark = fark; enIyi = o; }
  }
  return enIyi;
};
export const oyunAl = (kod) => oyunlar().get(kod) || null;
// Listemizde olmayan bir ad için boş kayıt.
export const oyunYa = (ad) => oyunBul(ad) || { kod: oyunKod(ad), ad: kisaAd(ad), tur: [], sahip: "", durum: "" };
export const hepsi = () => [...oyunlar().values()];

// ---------- 33 ve 34: sahiplik ve durum kendiliğinden ----------
// "satin": alınmış, "plus": PS Plus'la eklenmiş, "oynadi": yalnız oynandığını biliyoruz, "": bizde yok.
function sahipligi(o) {
  if (o.kayit?.sahip) return o.kayit.sahip === "yok" ? "" : o.kayit.sahip;
  if (o.psn?.al) return o.psn.al;
  if (o.elleSahip) return "satin";
  if (Object.entries(ps().plusAl).some(([ay, l]) => ay && l.includes(o.k))) return "plus";
  return o.oynadi ? "oynadi" : "";
}
export const DURUM = { oynuyor: "Oynuyorum", sirada: "Sırada", bitti: "Bitti", biraktim: "Bıraktım", birgun: "Bir gün" };
export const SAHIP = { satin: "Satın aldın", plus: "PS Plus'tan", oynadi: "Oynadın" };
const gunFark = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
export const kalanGun = (iso) => gunFark(todayISO(), String(iso).slice(0, 10));
function durumu(o) {
  const x = o.psn, k = o.kayit, son = x?.son || "";
  // Elle seçilen durum geçerlidir; ondan sonra yeniden oynandıysa hesap verisi öne geçer.
  if (k?.durum && !(son && k.t && son > new Date(k.t).toISOString().slice(0, 10) && k.durum !== "bitti")) return k.durum;
  if (o.oyna) return !o.oyna.durum ? "oynuyor" : o.oyna.durum === "bitti" ? "bitti" : "biraktim";
  if (x) {
    if (x.kup?.[0] || x.y >= 100 || (o.saat > 0 && x.dk >= o.saat * 54 && (x.y ?? 100) >= 30)) return "bitti";
    if (son) return gunFark(son, todayISO()) <= 45 ? "oynuyor" : "biraktim";
    if (x.al) return "sirada";
  }
  return o.takip || o.bekle ? "birgun" : "";
}
export function kayitYaz(o, yeni) {
  const p = ps(), kod = o.kod, eski = p.kayit[kod] || {};
  p.kayit[kod] = { ...eski, ad: o.ad, ...yeni, t: Date.now() };
  Object.keys(p.kayit[kod]).forEach(a => { if (p.kayit[kod][a] === "" || p.kayit[kod][a] == null) delete p.kayit[kod][a]; });
  kaydet();
  return eski;
}
export const oynadiMi = (o) => Boolean(o.oynadi || o.oyna || o.kayit?.puan || ["bitti", "biraktim", "oynuyor"].includes(o.durum));
// Açılışta dosyalar buluttan önce gelir; bağlantı kurulunca hesap, fiyat ve raf okunur.
export const psBulutGeldi = () => (yukleniyor || Promise.resolve()).then(() => psYukle());
// Tanıtım, liste ve önerilerde yeri olmayan başlıklar süzgeçten geçer.
export const uygun = (o) => !haberKonuMu(`${o.ad}. ${o.soz || ""}`);

// ---------- PS Plus ----------
export const paketli = (o) => Boolean((o.paket && !(o.gidis && kalanGun(o.gidis) < 0)) || o.aylik);
// Ayın oyunları: hesapta eklenmiş görünen kendiliğinden işaretlenir.
export function aylikDurum() {
  const a = V.plus.aylik;
  if (!a?.oyunlar?.length || kalanGun(a.sonGun) < 0) return null;
  const al = ps().plusAl[a.ay] || [], l = a.oyunlar.map(x => { const o = oyunAl(oyunKod(x.ad)) || oyunYa(x.ad); return { ...x, o, alindi: al.includes(x.k) || Boolean(o.psn?.al) }; });
  return { ...a, l, kalan: l.filter(x => !x.alindi), gun: kalanGun(a.sonGun) };
}
// Ayın oyunlarına üç gün kala ana ekrandaki "Bugün" kartına düşen iş. Kayıt tutulmaz: oyunlar eklenince (elle ya da hesaptan) kendiliğinden kalkar, eşin listesine girmez.
export function psGorevi() {
  const a = isPs5EnabledForProfile() ? aylikDurum() : null, n = a?.kalan.length || 0;
  if (!n || a.gun > 3) return null;
  return { metin: n === 1 ? `${kisaAd(a.kalan[0].ad)} oyununu kitaplığına ekle` : `PS Plus'ın ${n} oyununu kitaplığına ekle`, kalan: a.gun === 0 ? "Bugün son gün" : `${a.gun} gün kaldı` };
}
export function plusEkle(k, alindi = true, ay = V.plus.aylik?.ay) {
  if (!ay) return;
  const p = ps(), l = new Set(p.plusAl[ay] || []);
  if (alindi) l.add(k); else l.delete(k);
  p.plusAl[ay] = [...l];
  kaydet();
}
function plusIsle() {
  const a = V.plus.aylik, p = ps();
  if (!a?.oyunlar) return false;
  const eski = p.plusAl[a.ay] || [], yeni = a.oyunlar.filter(x => !eski.includes(x.k) && (V.psn?.oyun || []).some(y => y.al && (y.k === x.k || oyunKod(y.ad) === oyunKod(x.ad)))).map(x => x.k);
  if (yeni.length) p.plusAl[a.ay] = [...eski, ...yeni];
  // Yalnız son iki yılın işaretleri durur.
  Object.keys(p.plusAl).sort().slice(0, -24).forEach(k => delete p.plusAl[k]);
  return yeni.length > 0;
}
// 19: ayrılmadan yetişir mi? Süre tahmindir.
export function yetisir(o) {
  const gun = o.gidis ? kalanGun(o.gidis) : 0;
  if (!(gun > 0)) return "";
  if (!(o.saat > 0)) return `${gun} gün kaldı`;
  const kalanDk = Math.max(0, o.saat * 60 - (o.psn?.dk || 0)), g = Math.ceil(kalanDk / gun / 10) * 10;
  return g > 210 ? `${o.saat} saatlik oyun, ${gun} güne sığmaz` : g < 20 ? `${o.saat} saat, rahat yetişir` : `${o.saat} saat, günde ${g >= 60 ? `${(g / 60).toFixed(1).replace(".", ",").replace(",0", "")} saat` : `${g} dakika`} yeter`;
}

// ---------- fiyat ----------
export const tl = (n) => `${Math.round(Number(n) || 0).toLocaleString("tr-TR")} ₺`;
// En düşük fiyat ancak daha önce daha pahalı görülmüşse bir şey söyler; fiyatı hiç değişmemiş oyun dip sayılmaz.
export const gercekDip = (f) => { const l = (f?.nokta || []).map(x => Number(x[1])).filter(n => n > 0); return l.some(x => x > f.fiyat) && f.fiyat <= Math.min(...l, Number(f.dip) || Infinity); };
export const indirimde = (o) => Boolean(o.f && o.f.fiyat < o.f.taban && !(o.f.bitis && Date.parse(o.f.bitis) < Date.now()));
export const sonGunu = (iso) => { const d = new Date(iso); if (d.getHours() < 12) d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// Büyük indirimlerin geçen yıllardaki yaklaşık günleri.
export const BUYUK_INDIRIM = [["İlkbahar indirimi", "03-20"], ["Days of Play", "05-27"], ["Yaz indirimi", "07-16"], ["Kara Cuma", "11-20"], ["Yıl sonu indirimi", "12-20"]];
export function sonrakiIndirim() {
  const b = todayISO(), y = Number(b.slice(0, 4));
  return BUYUK_INDIRIM.flatMap(([ad, g]) => [{ ad, gun: `${y}-${g}` }, { ad, gun: `${y + 1}-${g}` }]).filter(x => x.gun > b).sort((p, q) => p.gun.localeCompare(q.gun))[0];
}
// 69: hedef, bugüne kadar görülen en düşük fiyattır; hiç inmemişse yarı fiyatı.
export const akilliHedef = (o) => { const f = o.f, d = o.plat?.dip || 0; if (!f && !d) return 0; const x = d || (f.dip && f.dip < f.taban * 0.8 ? f.dip : f.taban * 0.5); return Math.max(10, Math.round(x / 10) * 10); };
// 68, 23: al, bekle, alma.
export function alinirMi(o) {
  const f = o.f, h = o.takip?.targetPrice || 0;
  if (["satin", "plus"].includes(o.sahip)) return { k: "var", ad: "Sende var", soz: o.sahip === "plus" ? "PS Plus'la eklenmiş, üyelik sürdükçe oynarsın." : "Yeniden almana gerek yok." };
  if (o.aylik) return { k: "alma", ad: "Alma, ekle", soz: `Bu ayın PS Plus oyunu. ${tarih(o.sonGun)} gününe kadar ücretsiz ekle.` };
  if (o.gelecekAy) return { k: "alma", ad: "Alma, geliyor", soz: `${tarih(o.gelecekAy)} günü PS Plus'a ücretsiz geliyor.` };
  if (o.paket && o.gidis && kalanGun(o.gidis) >= 0) return indirimde(o) && f.yuzde >= 50 && !/sığmaz|kaldı/.test(yetisir(o)) ? { k: "alma", ad: "Önce pakette oyna", soz: `${tarih(o.gidis)} günü çıkıyor. ${yetisir(o)}.` } : { k: "bekle", ad: "Paketten çıkıyor", soz: `${tarih(o.gidis)} günü gidiyor. ${yetisir(o)}${indirimde(o) ? `, almak istersen şimdi ${tl(f.fiyat)}` : ""}.` };
  if (o.paket) return { k: "alma", ad: "Alma", soz: "Üyeliğinde zaten var, ücretsiz oynarsın." };
  if (o.cikis && kalanGun(o.cikis) > 0) return { k: "bekle", ad: "Ön sipariş verme", soz: `${tarih(o.cikis)} günü çıkıyor. Dijital oyun tükenmez, incelemeler gelince karar ver.` };
  if (!f) return { k: "", ad: "Fiyatı bilinmiyor", soz: o.takip ? "Sonraki taramada gelir, günde iki kez bakılıyor." : "Fiyatını izlersen sonraki taramada gelir." };
  const dip = o.plat?.dip || 0;
  if (indirimde(o)) {
    if (h && f.fiyat <= h) return { k: "al", ad: "Al", soz: `Hedefin ${tl(h)}, şimdi ${tl(f.fiyat)}.` };
    if (dip && f.fiyat <= dip * 1.02) return { k: "al", ad: "Al", soz: "Türkiye mağazasında görülen en düşük fiyatta." };
    if (dip && f.fiyat > dip * 1.25) return { k: "bekle", ad: "Bekle", soz: `Daha önce ${tl(dip)} olmuştu.` };
    if (gercekDip(f)) return { k: "al", ad: "Al", soz: "Kaydımdaki en düşük fiyat." };
    if (f.yuzde >= 60) return { k: "al", ad: "Alınır", soz: `Yüzde ${f.yuzde} indirim güçlü bir fiyat.` };
    if (f.yuzde < 40) return { k: "bekle", ad: "Bekle", soz: `Yüzde ${f.yuzde} küçük bir indirim. Hedef önerim ${tl(akilliHedef(o))}.` };
    return { k: "", ad: "İstiyorsan al", soz: `Yüzde ${f.yuzde} indirimde. Acelen yoksa ${tl(akilliHedef(o))} beklenebilir.` };
  }
  const s = sonrakiIndirim();
  return { k: "bekle", ad: "Bekle", soz: `İndirimde değil. ${s.ad} geçen yıllarda ${tarih(s.gun)} civarında başladı.` };
}

// ---------- zevk ----------
// Puanlar, kupalar ve oynama süresi türlere dağılır; seri ve tür uyumu buradan çıkar.
let zevkBellek = null;
export const puanBenim = (o) => o.kayit?.puan || (o.psn?.kup?.[0] ? 4.7 : o.psn?.y >= 75 ? 4.3 : o.psn?.dk > 1500 ? 4.2 : o.durum === "bitti" && o.oyna ? 4 : 0);
export function zevk() {
  const h = oyunlar();
  if (zevkBellek?.h === h) return zevkBellek;
  const tur = {}, seri = new Map();
  let n = 0, elle = 0;
  h.forEach(o => {
    // Puansız ama oynanmış oyun da ilgi gösterir; yalnız daha hafif sayılır.
    const g = puanBenim(o), p = g || (o.oynadi && !ilgisiz(o) ? 3.7 : 0), w = g ? 1 : 0.35;
    if (!p) return;
    n++; if (o.kayit?.puan) elle++;
    o.tur.forEach(t => { const x = (tur[t] ||= { n: 0, w: 0, top: 0 }); x.n++; x.w += w; x.top += p * w; });
    const k = seriKok(o.ad);
    if (k.length > 3) { const s = seri.get(k); if (!s || p > s.p) seri.set(k, { p, ad: o.ad }); }
  });
  Object.values(tur).forEach(x => { x.ort = (x.top + 3.2 * 2) / (x.w + 2); });
  return (zevkBellek = { h, tur, seri, n, elle });
}
// 0-100 arası uyum ve kısa neden.
export function uyum(o) {
  const z = zevk(), l = o.tur.map(t => [t, z.tur[t]]).filter(([, x]) => x), s = z.seri.get(seriKok(o.ad)), ort = l.length ? l.reduce((t, [, x]) => t + x.ort, 0) / l.length : 3.1;
  let p = 50 + (ort - 3.2) * 28;
  if (s && s.ad !== o.ad) p += (s.p - 3) * 16;
  const iyi = l.sort((a, b) => b[1].ort - a[1].ort)[0];
  const neden = s && s.ad !== o.ad && s.p >= 4 ? `${s.ad} sevmiştin` : s && s.ad !== o.ad && s.p > 3.5 ? `${s.ad} oynamıştın` : iyi && iyi[1].ort >= 3.7 ? `${iyi[0]} seviyorsun` : o.soz ? o.soz.replace(/\.$/, "") : o.tur.slice(0, 2).join(", ");
  return { p: Math.max(1, Math.min(99, Math.round(p))), neden };
}
export const enUyan = (l, n = 12) => l.map(o => ({ o, u: uyum(o) })).sort((a, b) => b.u.p - a.u.p || String(b.o.yil || "").localeCompare(String(a.o.yil || ""))).slice(0, n);
export const ilgisiz = (o) => ps().ignored.some(x => oyunKod(x) === o.kod) || (ps().aksam[o.kod] || 0) >= 3 || o.kayit?.puan <= 2 || o.kayit?.durum === "biraktim";

// ---------- yazı ----------
export const tarih = (iso, o = { day: "numeric", month: "long" }) => { const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("tr-TR", o); };
export const gunSoz = (n) => (n <= 0 ? "bugün" : n === 1 ? "yarın" : `${n} gün`);
export const sureSoz = (dk) => (dk >= 60 ? `${Math.round(dk / 60)} saat` : `${dk} dakika`);
const RENK = [["#1d4ed8", "#0b1120"], ["#7c2d12", "#111827"], ["#0f766e", "#0f172a"], ["#6d28d9", "#111827"], ["#9d174d", "#0f172a"], ["#334155", "#0b1120"]];
export const renk = (t) => { let h = 0; for (const c of String(t || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `linear-gradient(160deg,${RENK[h % 6].join(",")})`; };
// Mağaza resmi istenen genişlikte küçültülmüş gelir. Resim yoksa ya da yüklenmezse altındaki renk ve ad görünür.
export const kapak = (o, w = 240) => `<span class="pg-kapak" style="background:${renk(o.ad)}"><b>${escapeHtml(o.ad)}</b>${/^https:\/\/image\.api\.playstation\.com\//.test(o.kapak || "") ? `<img src="${escapeHtml(o.kapak.split("?")[0])}?w=${w}" loading="lazy" alt="" onerror="this.remove()" />` : ""}</span>`;

// ---------- 16: PlayStation uygulamasında aç ----------
// iPhone'da PS App yalnız /product/ ve /concept/ adreslerini üstleniyor; /search/ tarayıcıda kalıyordu.
export const psAdres = (o) => { const id = o.id || o.f?.id; return /^[A-Z]{2}\d{4}-/.test(id || "") ? `https://store.playstation.com/tr-tr/product/${id}` : /^\d+$/.test(o.k || "") ? `https://store.playstation.com/tr-tr/concept/${o.k}` : ""; };
export const psBag = (o, soz = "PS App'te aç", sinif = "") => { const a = psAdres(o); return `<a class="${sinif}" href="${a || `https://store.playstation.com/tr-tr/search/${encodeURIComponent(o.ad)}`}"${ps().ayar.baglanti === "ayni" ? "" : ` target="_blank"`} rel="noopener">${a ? soz : "Mağazada ara"}</a>`; };

// ---------- öteki bölümlerin kullandıkları ----------
export const bildirAcik = (k) => ps().ayar.bildir?.[k] !== false;
// 95: takvime giren günler.
export function psGunler() {
  if (!isPs5EnabledForProfile()) return [];
  const l = [], p = ps(), a = aylikDurum();
  if (a?.kalan.length) l.push({ gun: a.sonGun, ikon: "🎁", ad: "PS Plus ayın oyunları", alt: `Son gün, ${a.kalan.length} oyun eklenmedi`, acil: a.gun <= 3 });
  hepsi().forEach(o => {
    if (o.gidis && (["oynuyor", "sirada", "birgun"].includes(o.durum) || o.takip)) l.push({ gun: o.gidis, ikon: "🚪", ad: o.ad, alt: "PS Plus'tan çıkıyor" });
    if (o.bekle && o.cikis) l.push({ gun: o.cikis, ikon: "🎮", ad: o.ad, alt: "Çıkıyor" });
    if (o.takip && !o.takip.owned && indirimde(o) && o.f.bitis) l.push({ gun: sonGunu(o.f.bitis), ikon: "🏷️", ad: o.ad, alt: `${tl(o.f.fiyat)}, indirimin son günü` });
  });
  if (V.plus.yayin?.gun) l.push({ gun: V.plus.yayin.gun, ikon: "📺", ad: "State of Play", alt: "PlayStation yayını" });
  if (V.plus.duyuru?.aylik) l.push({ gun: V.plus.duyuru.aylik, ikon: "📣", ad: "PS Plus duyurusu", alt: "Yeni ayın oyunları akşam açıklanıyor" });
  if (/^\d{4}-\d\d-\d\d$/.test(p.ayar.uyelikSon || "")) l.push({ gun: p.ayar.uyelikSon, ikon: "💳", ad: "PS Plus üyeliği", alt: "Bitiş günü" });
  return l;
}
