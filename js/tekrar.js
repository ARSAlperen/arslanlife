// Ajandada tekrarlayan kayıtlar ("her pazar 10'da pilates"). Kural shared.seriler içinde durur:
// { id, updatedAt, sablon: { title, time, venue, cat, note, plan, kime, sure, kisi, randevu, kunye }, kural, bas, bitis, atla: [gün] }.
// kural: { tip: "hafta", ara: 1|2, gunler: [0 pazar … 6 cumartesi] } ya da { tip: "ay", ayGunu }.
// Önündeki günler shared.events içine gerçek kayıt olarak yazılır (e.seri, e.seriGun); ajanda, ay, brifing, bildirim ve yol süresi
// kendiliğinden çalışır. Kimlikler gün ve seriden çıktığı için iki telefon aynı kaydı iki kez yazmaz.
import { state, todayISO } from "./state.js?v=9.48.10";
import { gunEkle } from "./brifing.js?v=9.48.10";

const GUN_AD = ["pazar", "pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi"];
export const PLAN_TUR = { "Spor dersi": "🏃", "Kurs / Ders": "📚", "Toplantı": "💼", "Buluşma": "☕", "Plan": "🗓️" };
const RANDEVU_IKON = { Doktor: "🩺", Diş: "🦷", Tahlil: "🧪", Veteriner: "🐈", Kuaför: "💇", Araç: "🚗", "Resmî işlem": "🏛️", Usta: "🔧" };
export const TEKRAR_SEC = { haftalik: "Her hafta", ikihaftada: "İki haftada bir", aylik: "Her ay", haftaici: "Hafta içi her gün", gunluk: "Her gün" };
const sade = (s) => String(s || "").toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9]+/g, " ").trim();
const GUN_SADE = GUN_AD.map(sade);
export const haftaGunu = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const gunNo = (iso) => Math.floor(Date.parse(`${iso}T00:00:00Z`) / 86400000);
const pazartesi = (iso) => gunNo(iso) - ((haftaGunu(iso) + 6) % 7);

// Kaydın simgesi: önce adından (pilates bir maç değildir), yoksa türünden.
const AD_IKON = [[/pilates|yoga|meditasyon/, "🧘"], [/voleybol/, "🏐"], [/basketbol/, "🏀"], [/yuzme|havuz/, "🏊"], [/tenis|padel/, "🎾"], [/kosu/, "🏃"], [/bisiklet/, "🚴"], [/fitness|spor salonu|agirlik|antrenman/, "🏋️"], [/\bdans\b/, "💃"], [/ingilizce|almanca|\bders|\bkurs/, "📚"], [/toplanti/, "💼"]];
export function kayitIkon(e, yedek = "🎟️") {
  if (e?.randevu) return RANDEVU_IKON[e.randevu.tur] || "📅";
  const ad = sade(e?.title), kendi = Boolean(e?.plan) || /spor/i.test(e?.cat || "");
  return (kendi && !/\bmac/.test(ad) && AD_IKON.find(([r]) => r.test(ad))?.[1]) || PLAN_TUR[e?.cat] || yedek;
}
export const kimin = (e) => e?.randevu?.kime || e?.kime || "";

// ---- kural ----
const gunSay = (v) => { const n = typeof v === "string" && !/^\d$/.test(v.trim()) ? GUN_SADE.indexOf(sade(v)) : Number(v); return Number.isInteger(n) && n >= 0 && n <= 6 ? n : -1; };
export function kuralKur(tekrar, gunler, tarih) {
  const t = Object.hasOwn(TEKRAR_SEC, String(tekrar)) ? tekrar : "", l = [...new Set((Array.isArray(gunler) ? gunler : gunler == null || gunler === "" ? [] : [gunler]).map(gunSay).filter(n => n >= 0))].sort();
  if (t === "aylik") return { tip: "ay", ayGunu: Number((tarih || todayISO()).slice(8)) };
  if (t === "haftaici") return { tip: "hafta", ara: 1, gunler: [1, 2, 3, 4, 5] };
  if (t === "gunluk") return { tip: "hafta", ara: 1, gunler: [0, 1, 2, 3, 4, 5, 6] };
  if (!t) return null;
  if (!l.length && !tarih) return null;
  return { tip: "hafta", ara: t === "ikihaftada" ? 2 : 1, gunler: l.length ? l : [haftaGunu(tarih)] };
}
// Kişi "her pazar" dediği hâlde model tekrarı yazmadıysa söz okunur. Bulunamazsa null.
export function sozdenTekrar(soz) {
  const s = ` ${sade(soz)} `, g = "(?:pazartesi|sali|carsamba|persembe|cumartesi|cuma|pazar)", bul = (m) => (m ? [...m.matchAll(new RegExp(`\\b${g}`, "g"))].map(x => GUN_SADE.indexOf(x[0])) : []);
  const iki = /\biki haftada bir\b|\b2 haftada bir\b/.test(s);
  if (/\bhafta ?ici (her gun|hergun)\b|\bher hafta ici\b/.test(s)) return { tekrar: "haftaici", gunler: [] };
  const her = s.match(new RegExp(`\\bher (?:hafta )?((?:${g}\\b ?(?:ve |ile |bir de )?)+)`))?.[1] || s.match(new RegExp(`((?:${g}\\b ?(?:ve |ile )?)+)gunleri\\b`))?.[1] || s.match(new RegExp(`\\b${g}(?:lari|leri)\\b(?: (?:ve )?${g}(?:lari|leri)\\b)*`))?.[0];
  if (her) return { tekrar: iki ? "ikihaftada" : "haftalik", gunler: bul(her) };
  if (iki) return { tekrar: "ikihaftada", gunler: [] };
  if (/\bher gun\b|\bhergun\b/.test(s)) return { tekrar: "gunluk", gunler: [] };
  if (/\bher hafta\b|\bhaftada bir\b/.test(s)) return { tekrar: "haftalik", gunler: [] };
  if (/\bher ay(in)?\b|\bayda bir\b/.test(s) && !/\b(\d+|iki|uc|dort|bes|alti|on|on iki) ayda bir\b/.test(s)) return { tekrar: "aylik", gunler: [] };
  return null;
}
// Sözde adı geçen bütün haftanın günleri: "pazar 10'da, perşembeleri 19'da" → [0, 4].
const GUN_SOZ = /\b(pazartesi|sali|carsamba|persembe|cumartesi|cuma|pazar)(?:lari|leri|lara|lere|yi|ya|ye|i|a|e|da|de|dan|den)?\b/g;
export const sozdekiGunler = (soz) => [...new Set([...sade(soz).matchAll(GUN_SOZ)].map(x => GUN_SADE.indexOf(x[1])))];
// Düzenli bir şey anlatılırken adı geçip hiçbir işe yazılmayan günler. Yalnız uyarı içindir: kişi o günden vazgeçmiş de olabilir.
export function eksikGunler(isler, soz) {
  const l = (Array.isArray(isler) ? isler : []).filter(x => x?.is), duzenli = l.filter(x => ["plan_ekle", "randevu_ekle", "etkinlik_ekle"].includes(x.is) && x.tekrar || x.is === "tekrarlayan_is");
  const soylenen = sozdekiGunler(soz);
  if (!duzenli.length || soylenen.length < 2 || duzenli.some(x => ["haftaici", "gunluk", "aylik"].includes(x.tekrar) || x.gun === "her")) return [];
  const var_ = new Set(l.flatMap(x => [...(Array.isArray(x.gunler) ? x.gunler : [x.gunler]), x.hangiGun, x.is === "tekrarlayan_is" ? x.gun : null, ...[x.tarih, x.gun].map(t => (/^\d{4}-\d{2}-\d{2}$/.test(t || "") ? haftaGunu(t) : null))]).filter(n => n != null && n !== "").map(gunSay));
  return soylenen.filter(n => !var_.has(n));
}
export const gunAdlari = (l) => l.map(n => GUN_AD[n]).join(", ").replace(/, ([^,]*)$/, " ve $1");
export function kuralSozu(k) {
  if (!k) return "";
  if (k.tip === "ay") return `her ayın ${k.ayGunu}. günü`;
  const g = [...k.gunler].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (g.length === 7) return "her gün";
  if (g.join() === "1,2,3,4,5") return "hafta içi her gün";
  return `${k.ara === 2 ? "iki haftada bir" : "her"} ${g.map(n => GUN_AD[n]).join(", ").replace(/, ([^,]*)$/, " ve $1")}`;
}
export const kuralSec = (k) => (!k ? "" : k.tip === "ay" ? "aylik" : k.gunler.length === 7 ? "gunluk" : k.gunler.join() === "1,2,3,4,5" ? "haftaici" : k.ara === 2 ? "ikihaftada" : "haftalik");
function uyar(k, bas, gun) {
  if (gun < bas) return false;
  if (k.tip === "ay") { const [y, a, g] = gun.split("-").map(Number); return g === Math.min(k.ayGunu, new Date(Date.UTC(y, a, 0)).getUTCDate()); }
  return k.gunler.includes(haftaGunu(gun)) && ((pazartesi(gun) - pazartesi(bas)) / 7) % (k.ara || 1) === 0;
}
// Kuralın ilk günü. Bugünse ve saati geçtiyse sıradaki günden başlar.
export function ilkGun(k, tarih = "", saat = "", simdi = new Date()) {
  const b = todayISO(), su = `${String(simdi.getHours()).padStart(2, "0")}:${String(simdi.getMinutes()).padStart(2, "0")}`;
  let g = tarih && tarih > b ? tarih : b;
  if (g === b && saat && saat <= su) g = gunEkle(g, 1);
  for (let i = 0; i < 40; i++, g = gunEkle(g, 1)) if (uyar({ ...k, ara: 1 }, g, g)) return g;
  return g;
}

// ---- seri ve günleri ----
export const seriler = () => (Array.isArray(state.shared.seriler) ? state.shared.seriler : []).filter(s => s?.kural && s.sablon);
export const seriBul = (e) => (e?.seri ? seriler().find(s => s.id === e.seri && !s.deleted) || null : null);
// Aynı planın saati farklı günleri ayrı serilerde durur ("pazar 10, perşembe 19"); adı ve kişisi aynı olanlar tek plan sayılır.
export const kardesler = (s) => (s ? seriler().filter(x => !x.deleted && sade(x.sablon.title) === sade(s.sablon.title) && kimin(x.sablon) === kimin(s.sablon)) : []);
export const planSozu = (l) => l.map(s => `${kuralSozu(s.kural)}${s.sablon.time ? ` ${s.sablon.time}` : ""}`).join(", ");
export const seriSozu = (e) => kuralSozu(seriBul(e)?.kural);
const olayNo = (s, gun) => s.id * 4000 + (gunNo(gun) % 4000);
const olayi = (s, gun) => ({ ...JSON.parse(JSON.stringify(s.sablon)), id: olayNo(s, gun), updatedAt: s.updatedAt, date: gun, seri: s.id, seriGun: gun });
// Serinin önündeki günlerini kuralla eşitler: eksiği yazar, eskiyi yeniler, kuraldan çıkanı kaldırır. Kaç kayıt değiştiğini döndürür.
// Tek günü değiştirilen kayda (seriOzel) ve geçmişe dokunmaz. Aynı durumda yeniden çalışırsa hiçbir şey değişmez.
export function seriEsle(s) {
  const b = todayISO(), hepsi = (state.shared.events ||= []), benim = hepsi.filter(e => e?.seri === s.id && e.date >= b);
  let n = 0;
  const kaldir = (e) => { Object.assign(e, { deleted: true, updatedAt: Math.max(s.updatedAt, (Number(e.updatedAt) || 0) + 1) }); n++; };
  if (s.deleted) { benim.filter(e => !e.deleted).forEach(kaldir); return n; }
  const son = [gunEkle(b, s.kural.tip === "hafta" && s.kural.gunler.length > 4 ? 21 : 62), s.bitis || "9999"].sort()[0], atla = new Set(s.atla || []), olmali = new Set();
  for (let g = s.bas > b ? s.bas : b; g <= son; g = gunEkle(g, 1)) if (uyar(s.kural, s.bas, g) && !atla.has(g)) olmali.add(g);
  for (const g of olmali) {
    const e = hepsi.find(x => x?.id === olayNo(s, g));
    if (!e) { hepsi.unshift(olayi(s, g)); n++; continue; }
    if ((Number(e.updatedAt) || 0) >= s.updatedAt || (e.seriOzel && !e.deleted)) continue;
    if (e.seriOzel) Object.assign(e, { deleted: false, updatedAt: s.updatedAt });
    else { Object.keys(e).forEach(k => delete e[k]); Object.assign(e, olayi(s, g)); }
    n++;
  }
  benim.filter(e => !e.deleted && !olmali.has(e.seriGun) && (!e.seriOzel || atla.has(e.seriGun))).forEach(kaldir);
  return n;
}
export const serileriEsle = () => seriler().reduce((n, s) => n + seriEsle(s), 0);
export const seriKaydi = (id, sablon, kural, bas, bitis = "") => ({ id, updatedAt: id, sablon, kural, bas, bitis, atla: [] });
export const seriSonraki = (s) => (state.shared.events || []).filter(e => e && !e.deleted && e.seri === s.id && e.date >= todayISO()).sort((a, b) => `${a.date}${a.time || ""}`.localeCompare(`${b.date}${b.time || ""}`))[0] || null;

// Listelerde aynı serinin yalnız sıradaki günü görünür; günü ayrıca değiştirilen kayıt kendi yerinde kalır.
export function tekil(liste) {
  const b = todayISO(), ilk = new Map();
  liste.forEach(e => { if (e?.seri && !e.seriOzel && e.date >= b && (!ilk.has(e.seri) || e.date < ilk.get(e.seri).date)) ilk.set(e.seri, e); });
  return liste.filter(e => !e?.seri || (e.seriOzel ? true : ilk.get(e.seri) === e));
}
// Yerin künyesi serinin bütün günlerine yazılır, her hafta yeniden aranmaz.
export function kunyeYaz(e, kunye) {
  const s = seriBul(e);
  Object.assign(e, { kunye, updatedAt: Date.now() });
  if (s && s.sablon.venue === e.venue) { s.sablon = { ...s.sablon, kunye }; s.updatedAt = Date.now() + 1; seriEsle(s); }
}

// Bileti olan gece: Gişe'den kaydedilenler ve ajandaya tek seferlik yazılmış konserle tiyatrolar. Maç evde de izlenir, ancak biletli denirse sayılır.
export const biletliKayit = (e) => e.biletli === true || (e.biletli !== false && !e.seri && ["Konser", "Tiyatro"].includes(e.cat));
