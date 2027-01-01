// JARVIS'in yapabildiği işler. Her iş gerçek sonucu ve geri alma adımlarını döndürür:
// { ok, metin, geri: [adım] }. Adımlar düz veridir, sohbetle birlikte saklanır.
import { yakindaBul } from "./yakinda.js?v=9.89.0";
import { liraya, tlYaz, bizimOlcu } from "./para.js?v=9.89.0";
import { odaKomutu, odaAdlari, sahneOzeti } from "./akilliev.js?v=9.89.0";
import { state, saveLocal, todayISO, profileDisplayName, partnerProfileId, ASSIGNEES, currentMonthKey, ayAdi } from "./state.js?v=9.89.0";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=9.89.0";
import { ogunEkle, getDayNutrition } from "./beslenme.js?v=9.89.0";
import { yerelTahmin } from "./mikro.js?v=9.89.0";
import { alisveriseEkle, getPendingTasks } from "./liste.js?v=9.89.0";
import { recordBodyComposition, startWorkoutSession } from "./spor.js?v=9.89.0";
import { filmAra } from "./film.js?v=9.89.0";
import { ayniFilm, izlemeler } from "./film-ortak.js?v=9.89.0";
import { rehberOku } from "./gezi-rehber.js?v=9.89.0";
import { addOrMergeBook } from "./kitap.js?v=9.89.0";
import { geocodeNominatim } from "./mekan.js?v=9.89.0";
import { showToast } from "./ui.js?v=9.89.0";
import { ruhlar, ruhTanim, ruhSec } from "./dinle.js?v=9.89.0";
import { djListe, listeKuruluyor } from "./muzik.js?v=9.89.0";
import { KONULAR } from "./akis-ilgi.js?v=9.89.0";
import { logOlay } from "./olaylar.js?v=9.89.0";
import { gunEkle, faturaVadesi, brifingAni, TEKRAR, UYARI_TUR } from "./brifing.js?v=9.89.0";
import { brifingOlur, brifingSirala, siradaMi } from "./brifing-kur.js?v=9.89.0";
import { internetteAra } from "./internet.js?v=9.89.0";
import { rutinler, uzmanaSor, UZMAN } from "./jarvis-ekip.js?v=9.89.0";

import { pushSil } from "./bildirim.js?v=9.89.0";
import { hedefDenetle, hedefOlc, hedefSozu, eseBildir, notKimlik, OLCU } from "./jarvis-beyin.js?v=9.89.0";
import { aramaSozu, projeler, projeDurumu, projeSozu, yaOlursa, kisiler } from "./jarvis-zihin.js?v=9.89.0";
import { RANDEVU_TUR, randevular, randevuKaydi, cakisan } from "./randevu.js?v=9.89.0";
import { kardesler, planSozu, PLAN_TUR, TEKRAR_SEC, kuralKur, kuralSozu, sozdenTekrar, ilkGun, seriler, seriBul, seriKaydi, seriEsle, serileriEsle, seriSonraki, kayitIkon, haftaGunu } from "./tekrar.js?v=9.89.0";
import { gunuDegistir, sporSuresiYerlesen, akisListesi, duzenOku } from "./gun-akisi.js?v=9.89.0";
import { aksamAc } from "./aksam.js?v=9.89.0";
import { uygunBul, izleSoyle, pesineDus } from "./gise-sor.js?v=9.89.0";
import { oyunSozu, aksamSozu, kupaSozu, oyunDurumYaz, oyunTakip, plusEkledim } from "./ps-sor.js?v=9.89.0";
import { psYukle, DURUM as PS_DURUM } from "./ps-veri.js?v=9.89.0";
import { alindi, teslimAl, yaz as satinYaz, ekle as satinEkle, duraktakiler, benzerSozu, adOlur, ODALAR, gunAd, tl, satinCiz } from "./satin-veri.js?v=9.89.0";
import { istekEkle } from "./satin-ara.js?v=9.89.0";
import { ozelKapali } from "./security.js?v=9.89.0";
import { hediyeler, hediyeGizliMi, HEDIYE_DURUM } from "./hediye.js?v=9.89.0";
import { HUY, huyOku, surprizler, surprizSozu, GIZLI_GUVENLI, ikiDil } from "./jarvis-huy.js?v=9.89.0";
import { inceleSozu, DENEY, deneyKur } from "./dedektif.js?v=9.89.0";
import { defterYaz, defterSatirlari, DEFTER_ALAN, DEFTER_TUR, DEFTER_KURAL } from "./defter.js?v=9.89.0";
import { fisiltiAl } from "./fisilti.js?v=9.89.0";
import { yerKaydet, YER_TUR } from "./yer.js?v=9.89.0";
import { sahneUret } from "./sahne.js?v=9.89.0";
import { planOlustur } from "./mutfak.js?v=9.89.0";
import { birakYolla, kapiAcik } from "./jarvis-kapi.js?v=9.89.0";
import { eksikTamamla, kunyeSozu } from "./jarvis-yol.js?v=9.89.0";
import { dunyaKaydi, ulkeAdi, bayrak } from "./dunya.js?v=9.89.0";

let ekranAc = () => {};
export const jarvisIsHook = (cb) => { ekranAc = cb; };

export const EKRANLAR = {
  spor: "Spor", beslenme: "Beslenme", vucut: "Vücut", liste: "Liste", ev: "Bütçe ve ev", satinalma: "Satın alma", akilliev: "Akıllı ev", etkinlik: "Gişe, biletler", takvim: "Takvim ve ajanda", muzik: "Müzik",
  film: "Film ve dizi", kitap: "Kitap", mekan: "Mekan", seyahat: "Seyahat", ikimiz: "İkimiz", hava: "Hava", akis: "Akış", ps5: "PlayStation"
};
const CIHAZ = {
  roborock: ["start", "pause", "dock"], xiaomi: ["power_on", "power_off", "mode_auto", "mode_sleep"], petzero: ["feed_1", "feed_2", "feed_3", "feed_4", "feed_5", "feed_6"], neakasa: ["clean", "level"], sahne: ["evden", "uyku", "misafir"]
};
// Onay düğmesinin yazısını model değil uygulama kurar: yazılan ile yapılan aynı olsun.
const CIHAZ_SOZ = {
  "roborock:start": "Süpürge bütün evi süpürsün", "roborock:pause": "Süpürge dursun", "roborock:dock": "Süpürge istasyona dönsün",
  "xiaomi:power_on": "Hava temizleyici açılsın", "xiaomi:power_off": "Hava temizleyici kapansın", "xiaomi:mode_auto": "Hava temizleyici otomatikte çalışsın", "xiaomi:mode_sleep": "Hava temizleyici sessiz çalışsın",
  "neakasa:clean": "Kum kabı temizlensin", "neakasa:level": "Kum düzlensin"
};
const HARCAMA = ["Market", "Yeme-İçme", "Fatura & Abonelik", "Ulaşım & Yakıt", "Alışveriş", "Sağlık & Spor", "Eğlence", "Diğer"];
const HAREKET = { salon: "Serbest", pilates: "Pilates", voleybol: "Voleybol", yuruyus: "Yuruyus", esneme: "Esneme", nefes: "Nefes" };
const HAREKET_AD = { Serbest: "Antrenman", Pilates: "Pilates", Voleybol: "Voleybol", Yuruyus: "Yürüyüş", Esneme: "Esneme", Nefes: "Nefes" };

// ---- yardımcılar ----
let sonId = 0;
export const yeniId = () => (sonId = Math.max(Date.now(), sonId + 1));
const yazi = (v, n = 160) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const sayi = (v) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const hata = (metin) => { throw new Error(metin); };
export const sade = (s) => String(s || "").toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9]+/g, " ").trim();

function tarihOku(v, varsayilan = todayISO()) {
  const s = sade(v);
  if (!s) return varsayilan;
  if (s === "bugun") return todayISO();
  if (s === "yarin") return gunEkle(todayISO(), 1);
  const t = String(v).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || gunEkle(t, 0) !== t) hata(`"${yazi(v, 30)}" tarihini anlayamadım`);
  return t;
}
const saatOku = (v) => { const m = String(v || "").match(/^(\d{1,2})[:.](\d{2})/); return m && m[1] < 24 && m[2] < 60 ? `${m[1].padStart(2, "0")}:${m[2]}` : ""; };
export function gunSozu(iso) {
  const b = todayISO();
  if (iso === b) return "bugün";
  if (iso === gunEkle(b, 1)) return "yarın";
  if (iso === gunEkle(b, -1)) return "dün";
  return new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });
}

const kelimeUyar = (a, b) => a === b || (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a)));
// Kayıt adla bulunur: önce tam ad, sonra içinde geçen, sonra bütün kelimeleri uyan. İki aday kalırsa tahmin edilmez, sorulur.
export function bul(liste, ad, oku, ne) {
  const q = sade(ad);
  if (!q) hata(`Hangi ${ne} olduğunu söylemedin`);
  const puan = (x) => {
    const t = sade(oku(x));
    if (!t) return 0;
    if (t === q) return 3;
    if (` ${t} `.includes(` ${q} `) || ` ${q} `.includes(` ${t} `)) return 2;
    const tk = t.split(" ");
    return q.split(" ").every(k => tk.some(w => kelimeUyar(w, k))) ? 1 : 0;
  };
  const p = liste.map(x => ({ x, p: puan(x) })).filter(y => y.p), en = Math.max(0, ...p.map(y => y.p));
  const a = p.filter(y => y.p === en).map(y => y.x);
  if (!a.length) hata(`"${yazi(ad, 50)}" adında ${ne} bulamadım`);
  if (new Set(a.map(x => sade(oku(x)))).size > 1) hata(`Birden fazla ${ne} uyuyor: ${a.slice(0, 4).map(x => oku(x)).join(", ")}. Hangisi?`);
  return a[0];
}

// ---- kayıt ve geri alma ----
// Yolda "#kimlik" dizideki kaydı bulur; sıra numarası eşitlemede değişebildiği için kullanılmaz.
const parca = (o, k) => (k.startsWith("#") ? (Array.isArray(o) ? o.find(x => String(x?.id) === k.slice(1)) : undefined) : o?.[k]);
const yolOku = (yol) => yol.split("/").reduce(parca, state);
function kaydet(ortak) {
  saveLocal();
  if (ortak) pushSharedToCloud(); else pushPersonalToCloud();
}
function diziEkle(yol, kayit, { sona = false } = {}) {
  const k = yol.split("/"), son = k.pop(), ust = k.reduce((o, a) => { const v = parca(o, a); return v && typeof v === "object" ? v : (o[a] = {}); }, state);
  if (!Array.isArray(ust[son])) ust[son] = [];
  ust[son][sona ? "push" : "unshift"](kayit);
  return { t: "ekle", yol, id: kayit.id };
}
// Alanları değiştirir; eski hâli geri alma adımı olarak döner.
function degistir(yol, kayit, yeni) {
  const eski = {}, yok = [];
  Object.keys(yeni).forEach(k => { if (kayit[k] === undefined) yok.push(k); else eski[k] = JSON.parse(JSON.stringify(kayit[k])); });
  Object.assign(kayit, yeni, { updatedAt: Date.now() });
  return { t: "eski", yol, id: kayit.id, eski, yok };
}
const ortakMi = (yol) => yol.startsWith("shared/") || yol === "places";

function adimGeriAl(a) {
  if (a.t === "su") {
    const { day } = getDayNutrition(a.gun);
    day.waterMl = Math.max(0, (day.waterMl || 0) - a.ml);
    return false;
  }
  if (a.t === "deger") {
    const ust = yolOku(a.yol);
    if (ust) { if (a.yok) delete ust[a.k]; else ust[a.k] = a.eski; }
    return ortakMi(a.yol);
  }
  if (a.t === "tarti") {
    ["bodyLogs", "weights"].forEach(k => {
      const l = (state.spor[k] || []).filter(x => x.date !== a.gun);
      state.spor[k] = [...l, ...(a[k] || [])].sort((x, y) => String(x.date).localeCompare(String(y.date)));
    });
    if (a.hedef) state.spor.nutrition.targets = a.hedef;
    return false;
  }
  if (!a.yol) return false;
  const arr = yolOku(a.yol), i = Array.isArray(arr) ? arr.findIndex(x => x && x.id === a.id) : -1;
  if (a.t === "koy") { if (Array.isArray(arr) && i < 0) arr.unshift(a.kayit); return ortakMi(a.yol); }
  if (i < 0) return ortakMi(a.yol);
  if (a.t === "eski") {
    Object.assign(arr[i], a.eski, { updatedAt: Date.now() });
    (a.yok || []).forEach(k => { delete arr[i][k]; });
  } else if (a.yol.startsWith("shared/trips/")) {
    arr.splice(i, 1);
  } else if (ortakMi(a.yol)) {
    // Ortak dizide kayıt silinmez, işaretlenir; yoksa eşin telefonu geri getirir.
    arr[i].deleted = true;
    arr[i].updatedAt = Date.now();
  } else arr.splice(i, 1);
  if (a.yol.startsWith("shared/trips/")) { const g = yolOku(a.yol.split("/").slice(0, 3).join("/")); if (g) g.updatedAt = Date.now(); }
  return ortakMi(a.yol);
}
export function isGeriAl(adimlar) {
  const nereler = [...(adimlar || [])].reverse().map(adimGeriAl);
  if ((adimlar || []).some(a => a.yol === "shared/seriler")) serileriEsle();
  if (nereler.includes(true)) kaydet(true);
  if (nereler.includes(false)) kaydet(false);
  if ((adimlar || []).some(a => a.yol === "jarvis/hatirlatma" || a.yol === "jarvis")) brifingSirala(true).catch(() => {});
  const notlar = (adimlar || []).filter(a => a.yol === "shared/jarvisPosta").map(a => notKimlik(a.id));
  if (notlar.length) pushSil(notlar);
}

// ---- işler ----
const kime = (v) => ASSIGNEES.find(a => sade(a) === sade(v)) || "İkimiz";
const tumAlisveris = () => Object.entries(state.shared.alisveris || {}).flatMap(([g, l]) => (l || []).filter(x => x && !x.deleted && !x.done).map(x => ({ x, g })));
const acikIsler = () => [
  ...getPendingTasks().map(x => ({ x, ad: x.text })),
  ...(ozelKapali() ? [] : state.personalTasks || []).filter(t => t && !t.done && !t.deleted).map(x => ({ x, ad: x.text, ozel: true }))
];
function gorevYaz(metin, tarih, kim, proje, ertele = 0, saat = "") {
  const id = yeniId();
  return diziEkle(`shared/gorev/${tarih}`, { id, updatedAt: id, text: metin, assignee: kim, done: false, ...(proje ? { proje } : {}), ...(ertele ? { ertele } : {}), ...(saat ? { saat } : {}) }, { sona: true });
}
const etkinlikler = () => (state.shared.events || []).filter(e => e && !e.deleted && e.date >= todayISO()).sort((a, b) => `${a.date}${a.time || ""}`.localeCompare(`${b.date}${b.time || ""}`));
const gunOgun = (a) => { const gun = tarihOku(a.tarih); return { gun, yol: `spor/nutrition/days/${gun}/meals`, l: getDayNutrition(gun).day.meals || [] }; };

// ---- ajanda: tek seferlik ve tekrarlayan kayıtlar (kural tekrar.js içinde) ----
const TEKRAR_TARIF = `"tekrar":"|${Object.keys(TEKRAR_SEC).join("|")}","gunler":[0],"bitis":"YYYY-MM-DD, yalnız söylendiyse"`;
const buyuk = (s) => s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1);
const sureOku = (v) => Math.min(720, Math.max(0, Math.round(sayi(v))));
const bosSozu = (l) => { const b = l.filter(Boolean); return b.length ? `\n${buyuk(b.join(", ").replace(/, ([^,]*)$/, " ve $1"))} boş, söylersen eklerim` : ""; };
// Kaydın bütün ayrıntısı tek satırda: kişi, süre, yer, hoca, not.
const ayrinti = (x) => [kiminSozu(x), x.sure ? `${x.sure} dk` : "", x.venue, x.kisi || x.randevu?.kisi, x.note].filter(Boolean).join(", ");
const kiminSozu = (x) => x.kime || (x.randevu ? x.randevu.kime : "");
// Aynı işin daha önce tek seferlik yazılmış kayıtları düzenli hâline katılır, takvimde iki kez durmaz.
function tekleriKat(sablon, kural) {
  const ad = sade(sablon.title), gun = (g) => (kural.tip === "ay" ? Number(g.slice(8)) === kural.ayGunu : kural.gunler.includes(haftaGunu(g)));
  const l = etkinlikler().filter(e => !e.seri && sade(e.title) === ad && gun(e.date) && (!e.time || !sablon.time || e.time === sablon.time));
  l.forEach(e => { sablon.time ||= e.time || ""; sablon.venue ||= e.venue || ""; sablon.note ||= e.note || ""; });
  return l.map(e => degistir("shared/events", e, { deleted: true }));
}
function seriYaz(sablon, kural, tarih, bitis, katma = null) {
  const geri = katma || tekleriKat(sablon, kural), id = yeniId(), bas = ilkGun(kural, tarih, sablon.time), son = bitis && bitis >= bas ? bitis : "";
  const s = seriKaydi(id, sablon, kural, bas, son);
  geri.push(diziEkle("shared/seriler", s));
  seriEsle(s);
  return { s, geri };
}
function seriDegistir(a, s0, h, yeni, kural, saat) {
  const { s, geri } = gunuAyir(s0, h), k = kural || (a.tarih && s.kural.tip === "hafta" && s.kural.gunler.length === 1 ? { ...s.kural, gunler: [haftaGunu(tarihOku(a.tarih))] } : s.kural), degisti = kuralSozu(k) !== kuralSozu(s.kural);
  geri.push(degistir("shared/seriler", s, { sablon: { ...s.sablon, ...yeni }, ...(degisti ? { kural: k, bas: ilkGun(k, tarihOku(a.tarih, ""), saat || s.sablon.time), atla: [] } : {}), ...(a.bitis ? { bitis: tarihOku(a.bitis) } : {}) }));
  seriEsle(s);
  return { metin: seriSonuc(s, "Sıradaki"), geri };
}
const seriSonuc = (s, bas = "") => { const e = seriSonraki(s), x = s.sablon; return `${kayitIkon(x, "🗓️")} ${x.title}: ${kuralSozu(s.kural)}${x.time ? ` ${x.time}` : ""}${ayrinti(x) ? `, ${ayrinti(x)}` : ""}${e ? `. ${bas || "İlki"} ${gunSozu(e.date)}` : ""}${s.bitis ? `, son gün ${gunSozu(s.bitis)}` : ""}`; };
const kuralOku = (a) => kuralKur(a.tekrar, a.gunler, tarihOku(a.tarih, "")) || (a.tekrar ? hata("Haftanın hangi günü tekrarlansın?") : null);
// "Hepsi" mi "tek gün" mü: sözden anlaşılmıyorsa null döner.
const kapsamOku = (a, e) => (!seriBul(e) ? "tek" : hangiOku(a) != null && !a.gun ? "hepsi" : a.kapsam === "hepsi" || a.kapsam === "tek" ? a.kapsam : a.gun ? "tek" : null);
function ajandaBul(a) {
  const gun = a.gun ? tarihOku(a.gun) : "", l = etkinlikler();
  const h = hangiOku(a), g = h == null ? [] : l.filter(e => seriBul(e)?.kural.gunler?.includes(h));
  return bul(gun && l.some(e => e.date === gun) ? l.filter(e => e.date === gun) : g.length ? g : l, a.baslik, x => x.title, "etkinlik");
}
const hangiOku = (a) => (/^[0-6]$/.test(String(a.hangiGun ?? "")) ? Number(a.hangiGun) : null);
// Birkaç günü olan serinin tek gününü ayırır: o gün kendi serisi olur, ötekiler olduğu gibi kalır.
function gunuAyir(s, h) {
  if (h == null || s.kural.tip !== "hafta" || s.kural.gunler.length < 2 || !s.kural.gunler.includes(h)) return { s, geri: [] };
  const kural = { ...s.kural, gunler: [h] }, y = seriKaydi(yeniId(), JSON.parse(JSON.stringify(s.sablon)), kural, s.bas, s.bitis);
  // Başlangıç aynı kalır ki iki haftada bir olanın sırası bozulmasın; geçmiş günler yeniden yazılmaz.
  y.atla = [...(s.atla || [])];
  const geri = [degistir("shared/seriler", s, { kural: { ...s.kural, gunler: s.kural.gunler.filter(n => n !== h) } }), diziEkle("shared/seriler", y)];
  seriEsle(s); seriEsle(y);
  return { s: y, geri };
}

// jarvis altındaki tek değeri eski hâline döndüren geri alma adımı.
const degerAdimi = (k, eski) => ({ t: "deger", yol: "jarvis", k, ...(eski === undefined ? { yok: true } : { eski }) });
function adimOku(l) {
  return (Array.isArray(l) ? l : []).slice(0, 15).map(x => ({ metin: yazi(x?.metin), tarih: tarihOku(x?.tarih), kime: kime(x?.kime) })).filter(x => x.metin);
}
// Yapılamayan istekler: jarvis.istekler [{ id, metin, kez }]. Depo herkese açık olduğu için yalnız kişisel kayıtta durur.
function istekYaz(metin) {
  const l = Array.isArray(state.jarvis.istekler) ? state.jarvis.istekler : [], v = l.find(x => sade(x.metin) === sade(metin));
  if (v) { v.kez = (v.kez || 1) + 1; v.son = Date.now(); } else l.unshift({ id: yeniId(), metin, kez: 1 });
  state.jarvis.istekler = l.slice(0, 40);
  kaydet(false);
}

// PlayStation işleri: değişen alanların önceki hâli geri almak için saklanır.
function psIsle(f) {
  const alan = ["games", "releases", "oynanan", "plusAl", "kayit"], eski = Object.fromEntries(alan.map(k => [k, JSON.stringify(state.ps5?.[k] ?? null)]));
  const metin = f();
  return { metin, geri: alan.filter(k => JSON.stringify(state.ps5?.[k] ?? null) !== eski[k]).map(k => ({ t: "deger", yol: "ps5", k, ...(eski[k] === "null" ? { yok: true } : { eski: JSON.parse(eski[k]) }) })) };
}
export const ISLER = {
  alisveris_ekle: { tarif: `{"is":"alisveris_ekle","urunler":["Süt","2 ekmek"]}`, yap(a) {
    const l = (Array.isArray(a.urunler) ? a.urunler : [a.urunler]).map(u => ({ text: yazi(u?.ad || u?.text || (typeof u === "string" ? u : ""), 80) })).filter(u => u.text);
    if (!l.length) hata("Ne alınacağını anlayamadım");
    const once = new Set(tumAlisveris().map(k => k.x.id)), n = alisveriseEkle(l), gun = todayISO();
    if (!n) return { metin: `🛒 Zaten listede: ${l.map(u => u.text).join(", ")}` };
    const yeni = tumAlisveris().filter(k => k.g === gun && !once.has(k.x.id) && l.some(u => u.text === k.x.text));
    return { metin: `🛒 Listeye eklendi: ${yeni.map(k => k.x.text).join(", ")}`, geri: yeni.map(k => ({ t: "ekle", yol: `shared/alisveris/${gun}`, id: k.x.id })) };
  } },
  alisveris_alindi: { tarif: `{"is":"alisveris_alindi","ad":"Süt"}`, ortak: true, yap(a) {
    const k = bul(tumAlisveris(), a.ad, y => y.x.text, "alışveriş ürünü");
    return { metin: `🛒 Alındı: ${k.x.text}`, geri: [degistir(`shared/alisveris/${k.g}`, k.x, { done: true })] };
  } },
  alisveris_sil: { tarif: `{"is":"alisveris_sil","ad":"Süt"}`, ortak: true, yap(a) {
    const k = bul(tumAlisveris(), a.ad, y => y.x.text, "alışveriş ürünü");
    return { metin: `🛒 Listeden çıktı: ${k.x.text}`, geri: [degistir(`shared/alisveris/${k.g}`, k.x, { deleted: true })] };
  } },
  gorev_ekle: { tarif: `{"is":"gorev_ekle","metin":"Kargoyu ver","tarih":"YYYY-MM-DD","saat":"yalnız söylendiyse","kime":"Alperen|Zeynep|İkimiz"}`, ortak: true, yap(a) {
    const metin = yazi(a.metin) || hata("Görevin ne olduğunu anlayamadım"), gun = tarihOku(a.tarih), k = kime(a.kime), saat = saatOku(a.saat), geri = [gorevYaz(metin, gun, k, "", 0, saat)];
    if (saat) document.dispatchEvent(new Event("arslan:sira")); // saati gelince bildirim gitsin
    return { metin: `✅ Görev (${gunSozu(gun)}${saat ? ` ${saat}` : ""}, ${k}): ${metin}`, geri };
  } },
  ozel_gorev_ekle: { sakli: true, tarif: `{"is":"ozel_gorev_ekle","metin":"yalnız kendine özel iş"}`, yap(a) {
    const metin = yazi(a.metin) || hata("Görevin ne olduğunu anlayamadım"), id = yeniId();
    return { metin: `🔒 Sana özel görev: ${metin}`, geri: [diziEkle("personalTasks", { id, updatedAt: id, text: metin, tag: "Kişisel", done: false, date: todayISO() })] };
  } },
  gorev_bitti: { tarif: `{"is":"gorev_bitti","metin":"Kargoyu ver"}`, yap(a) {
    const k = bul(acikIsler(), a.metin, y => y.ad, "görev"), x = k.x;
    if (k.ozel) return { metin: `✅ Bitti: ${k.ad}`, geri: [degistir("personalTasks", x, { done: true })] };
    let geri;
    if (x.isVirtualRoutine) { const id = yeniId(); geri = diziEkle(`shared/gorev/${x.date}`, { id, updatedAt: id, routineId: x.routineId, text: x.text, assignee: x.assignee, yapan: state.config.profile, done: true }, { sona: true }); }
    else geri = degistir(`shared/gorev/${x.date}`, state.shared.gorev[x.date].find(y => y.id === x.id), { done: true, yapan: state.config.profile });
    kaydet(true);
    logOlay("liste", "gorev", x.text, "Görev tamamlandı");
    return { metin: `✅ Bitti: ${k.ad}`, geri: [geri] };
  } },
  gorev_tasi: { tarif: `{"is":"gorev_tasi","metin":"Kargoyu ver","tarih":"YYYY-MM-DD"}`, ortak: true, yap(a) {
    const gun = tarihOku(a.tarih, gunEkle(todayISO(), 1)), k = bul(acikIsler().filter(y => !y.ozel), a.metin, y => y.ad, "görev"), x = k.x;
    if (x.isVirtualRoutine) hata(`"${k.ad}" tekrarlayan bir iş, tek günü taşınmıyor`);
    if (x.date === gun) return { metin: `📆 "${k.ad}" zaten ${gunSozu(gun)}` };
    const eski = degistir(`shared/gorev/${x.date}`, state.shared.gorev[x.date].find(y => y.id === x.id), { deleted: true });
    return { metin: `📆 "${k.ad}" artık ${gunSozu(gun)}`, geri: [eski, gorevYaz(x.text, gun, x.assignee || "İkimiz", x.proje, (Number(x.ertele) || 0) + (gun > todayISO() || x.date < todayISO() ? 1 : 0))] };
  } },
  gorev_sil: { tarif: `{"is":"gorev_sil","metin":"Kargoyu ver"}`, yap(a) {
    const k = bul(acikIsler(), a.metin, y => y.ad, "görev"), x = k.x;
    if (k.ozel) { state.personalTasks = state.personalTasks.filter(y => y.id !== x.id); return { metin: `🗑️ Görev silindi: ${k.ad}`, geri: [{ t: "koy", yol: "personalTasks", id: x.id, kayit: x }] }; }
    if (x.isVirtualRoutine) hata(`"${k.ad}" tekrarlayan bir iş, Liste ekranından kapatılır`);
    const geri = degistir(`shared/gorev/${x.date}`, state.shared.gorev[x.date].find(y => y.id === x.id), { deleted: true });
    kaydet(true);
    return { metin: `🗑️ Görev silindi: ${k.ad}`, geri: [geri] };
  } },
  fikir_ekle: { tarif: `{"is":"fikir_ekle","metin":"tarihsiz ortak iş ya da fikir"}`, ortak: true, yap(a) {
    const metin = yazi(a.metin) || hata("Fikri anlayamadım"), id = yeniId();
    return { metin: `📋 Tarihsiz işlere eklendi: ${metin}`, geri: [diziEkle("shared/backlog", { id, updatedAt: id, text: metin, assignee: kime(a.kime), done: false })] };
  } },
  // Kişinin karışık düşünceleri: iş, ev, hayat diye ayrılıp defterine yazılır. Eski not_ekle ve ozel_gorev_ekle sözleri de çalışmaya devam eder.
  defter_yaz: { tarif: `{"is":"defter_yaz","kayitlar":[{"alan":"${Object.keys(DEFTER_ALAN).join("|")}","konu":"kısa başlık","tur":"${Object.keys(DEFTER_TUR).join("|")}","metin":"tek düşünce","gun":"YYYY-MM-DD ya da boş","saat":"","kulucka":false}],"bitenler":["bitirdiği özel işin metni"]}  (yalnız kişinin göreceği defter: iş yerindeki işler, düşünce, karar, bilgi, soru, fikir, kendine özel iş. ${DEFTER_KURAL} Kişi "bu fikri kuluçkaya koy" derse kulucka true)`, yap(a) {
    const acik = defterSatirlari().filter(s => s.gorev && !s.x.done), biten = (Array.isArray(a.bitenler) ? a.bitenler : []).slice(0, 10).map(m => bul(acik, m, s => s.x.text, "defter işi").x.id);
    const r = defterYaz(a.kayitlar, { bitenler: biten });
    if (!r.geri.length) hata("Deftere yazacak yeni bir şey bulamadım");
    const alanlar = [...new Set(r.yazilan.map(y => y.alan))].map(k => { const l = r.yazilan.filter(y => y.alan === k); return `${DEFTER_ALAN[k].ikon} ${DEFTER_ALAN[k].ad}: ${l.map(y => yazi(y.x.text, 70)).join("; ")}`; });
    return { metin: `📓 ${[...alanlar, r.biten.length ? `✓ Bitti: ${r.biten.join("; ")}` : ""].filter(Boolean).join("\n")}`, geri: r.geri };
  } },
  cuzdan_ac: { sessiz: true, tarif: `{"is":"cuzdan_ac"}  (ekstre yüklemek, harcama alışkanlığını ya da sızıntıyı görmek isterse)`, yap() { setTimeout(() => window.kkPanel?.("cuzdan"), 300); return { metin: "💳 Harcama havası açıldı" }; } },
  defter_ac: { sessiz: true, tarif: `{"is":"defter_ac"}  (kişi defterini görmek isterse)`, yap() { setTimeout(() => window.kkPanel?.("defter"), 300); return { metin: "📓 Defterin açıldı" }; } },
  not_ekle: { sakli: true, tarif: `{"is":"not_ekle","metin":"kendine özel not"}`, yap(a) {
    const metin = yazi(a.metin, 600) || hata("Notu anlayamadım"), id = yeniId();
    return { metin: `📝 Not alındı: ${yazi(metin, 80)}`, geri: [diziEkle("personalNotes", { id, updatedAt: id, text: metin, tag: "Kişisel", date: todayISO() })] };
  } },
  randevu_ekle: { tarif: `{"is":"randevu_ekle","tur":"${Object.keys(RANDEVU_TUR).join("|")}","kime":"Alperen|Zeynep|İkimiz","tarih":"YYYY-MM-DD","saat":"14:30","yer":"hastane, semt","kisi":"doktorun ya da kişinin adı","baslik":"yalnız türden farklıysa, ör. Göz kontrolü","hazirlik":"aç gel","aralikAy":6,${TEKRAR_TARIF}}  (doktor, kuaför, usta, resmî işlem gibi alınan randevu; "6 ayda bir" kontrol için aralikAy, "her salı fizik tedavi" için tekrar ve gunler)`, ortak: true, yap(a) {
    const kural = kuralOku(a), gun = kural ? ilkGun(kural, tarihOku(a.tarih, ""), saatOku(a.saat)) : tarihOku(a.tarih, "") || hata("Randevu hangi gün?"), id = yeniId();
    if (gun < todayISO()) hata("Randevunun günü geçmiş görünüyor, tarihi tekrar söyler misin?");
    const e = randevuKaydi({ id, tur: a.tur, baslik: yazi(a.baslik, 60), kime: kime(a.kime), kisi: yazi(a.kisi, 60), tarih: gun, saat: saatOku(a.saat), yer: yazi(a.yer, 80), hazirlik: yazi(a.hazirlik, 100), aralikAy: kural ? 0 : a.aralikAy });
    if (kural) {
      const { id: _, updatedAt, date, ...sablon } = e, r = seriYaz(sablon, kural, gun, tarihOku(a.bitis, ""));
      return { metin: `${seriSonuc(r.s)}${bosSozu([sablon.time ? "" : "saati", sablon.venue ? "" : "yeri"])}`, geri: r.geri };
    }
    if (randevular().some(x => x.date === e.date && x.time === e.time && x.title === e.title)) return { metin: `📅 ${e.title} zaten kayıtlı` };
    const c = cakisan(e), eksik = [e.time ? "" : "saati", e.venue ? "" : "yeri"].filter(Boolean).join(" ve ");
    return { metin: `${RANDEVU_TUR[e.randevu.tur]} ${e.title}: ${gunSozu(gun)}${e.time ? ` ${e.time}` : ""}${e.venue ? `, ${e.venue}` : ""}${eksik ? `. ${eksik.charAt(0).toLocaleUpperCase("tr-TR")}${eksik.slice(1)} boş` : ""}${c ? `\n⚠️ Aynı saatlerde ${c} var` : ""}`, geri: [diziEkle("shared/events", e)] };
  } },
  randevu_sonuc: { tarif: `{"is":"randevu_sonuc","baslik":"Diş randevusu","sonuc":"doktorun söylediği, tek iki cümle"}  (geçmiş ya da bugünkü randevunun sonucu; ilaç, görev ve yeni randevu varsa ayrıca ekle)`, ortak: true, yap(a) {
    const l = randevular().filter(e => e.date <= todayISO()).sort((x, y) => y.date.localeCompare(x.date)), e = l.length === 1 ? l[0] : bul(l.filter((x, i) => l.findIndex(y => y.title === x.title) === i), a.baslik, x => x.title, "randevu");
    const sonuc = yazi(a.sonuc, 300) || hata("Randevu nasıl geçti?");
    return { metin: `📝 ${e.title}: ${sonuc}`, geri: [degistir("shared/events", e, { randevu: { ...e.randevu, sonuc } })] };
  } },
  plan_ekle: { tarif: `{"is":"plan_ekle","baslik":"Pilates","tur":"${Object.keys(PLAN_TUR).join("|")}","kime":"Alperen|Zeynep|İkimiz","tarih":"YYYY-MM-DD","saat":"10:00","sure":60,"yer":"","kisi":"hoca ya da buluşulacak kişi","not":"yanına alınacak ve söylenen diğer ayrıntı",${TEKRAR_TARIF}}  (kişinin kendi saatli planı: spor dersi, pilates, kurs, toplantı, buluşma. "Her pazar" gibi düzenliyse tekrar "haftalik" ve gunler [0]; 0 pazar, 1 pazartesi ... 6 cumartesi; tek seferlikse tekrar boş. Günlerin saati farklıysa ("pazar 10, perşembe 19") her saat için AYRI plan_ekle yaz, baslik aynı kalsın; söylenen hiçbir günü atlama. kime söylenmediyse konuşan kişidir. sure dakikadır. Söylenen HİÇBİR ayrıntıyı atlama, söylenmeyeni boş bırak ve sormadan kaydet)`, ortak: true, yap(a) {
    const baslik = yazi(a.baslik || a.metin, 80) || hata("Planın adını anlayamadım"), kural = kuralOku(a), saat = saatOku(a.saat), k = a.kime ? kime(a.kime) : profileDisplayName();
    const sablon = { title: baslik, time: saat, venue: yazi(a.yer, 80), cat: a.is === "etkinlik_ekle" ? yazi(a.tur, 30) || "Etkinlik" : Object.hasOwn(PLAN_TUR, String(a.tur)) ? a.tur : "Plan", note: yazi(a.not, 160), kime: k, sure: sureOku(a.sure), kisi: yazi(a.kisi, 60), ...(a.is === "etkinlik_ekle" ? {} : { plan: true }) };
    const eksik = (x) => bosSozu([x.time ? "" : "saati", x.sure ? "" : "süresi", x.venue ? "" : "yeri"]);
    // Aynı planın başka günü varsa söylenmeyen süre, yer ve kişi ondan alınır; zaten yazılı gün ikinci kez açılmaz.
    const kardes = kural ? kardesler({ sablon }) : [], dolu = (n) => kardes.find(s => s.kural.tip === "hafta" && (s.kural.ara || 1) === (kural.ara || 1) && s.kural.gunler.includes(n) && (!saat || !s.sablon.time || s.sablon.time === saat));
    if (kural?.tip === "hafta" && kural.gunler.some(dolu) && !kural.gunler.every(dolu)) kural.gunler = kural.gunler.filter(n => !dolu(n));
    if (!kural) {
      const gun = tarihOku(a.tarih, "") || hata(`"${baslik}" hangi gün?`), id = yeniId(), e = { id, updatedAt: id, ...sablon, date: gun };
      if (gun < todayISO()) hata("O gün geçmiş görünüyor, tarihi tekrar söyler misin?");
      if (etkinlikler().some(x => x.date === gun && x.time === saat && sade(x.title) === sade(baslik))) return { metin: `🗓️ ${baslik} zaten kayıtlı` };
      const c = cakisan(e);
      return { metin: `${kayitIkon(e, "🗓️")} ${baslik}: ${gunSozu(gun)}${saat ? ` ${saat}` : ""}${ayrinti(e) ? `, ${ayrinti(e)}` : ""}${eksik(e)}${c ? `\n⚠️ Aynı saatlerde ${c} var` : ""}`, geri: [diziEkle("shared/events", e)] };
    }
    // Aynı plan zaten düzenliyse ikincisi açılmaz, yeni söylenen ayrıntılar ona yazılır.
    const ayni = kural.tip === "hafta" ? (kural.gunler.every(dolu) ? dolu(kural.gunler[0]) : null) : kardes.find(s => kuralSozu(s.kural) === kuralSozu(kural) && (!saat || !s.sablon.time || s.sablon.time === saat));
    if (ayni) {
      const yeni = Object.fromEntries(Object.entries(sablon).filter(([ad, v]) => v && !["title", "cat"].includes(ad) && v !== ayni.sablon[ad]));
      if (!Object.keys(yeni).length) return { metin: `Zaten kayıtlı. ${seriSonuc(ayni, "Sıradaki")}` };
      const geri = [degistir("shared/seriler", ayni, { sablon: { ...ayni.sablon, ...yeni } })];
      seriEsle(ayni);
      return { metin: `${seriSonuc(ayni, "Sıradaki")}${eksik(ayni.sablon)}`, geri };
    }
    if (kardes[0]) ["sure", "venue", "kisi", "kunye"].forEach(x => { if (!sablon[x] && kardes[0].sablon[x] && !(x === "kunye" && sablon.venue !== kardes[0].sablon.venue)) sablon[x] = kardes[0].sablon[x]; });
    const { s, geri } = seriYaz(sablon, kural, tarihOku(a.tarih, ""), tarihOku(a.bitis, "")), e = seriSonraki(s), c = e ? cakisan(e) : "";
    return { metin: `${seriSonuc(s)}${eksik(s.sablon)}${c ? `\n⚠️ Aynı saatlerde ${c} var` : ""}`, geri };
  } },
  etkinlik_ekle: { tarif: `{"is":"etkinlik_ekle","baslik":"Konser","tarih":"YYYY-MM-DD","saat":"SS:DD, bilinmiyorsa boş","yer":"","tur":"Maç|Konser|Tiyatro|Sinema|Yemek|Etkinlik","not":"kanal, bilet gibi ek bilgi"}  (izlemeye ya da eğlenmeye gidilen olay: maç, konser, oyun, davet. Kişinin kendi dersi, kursu, sporu, toplantısı buraya DEĞİL plan_ekle'ye yazılır)`, ortak: true, yap(a) {
    if (kuralOku(a)) return ISLER.plan_ekle.yap({ ...a, kime: a.kime || "İkimiz" });
    const baslik = yazi(a.baslik, 100) || hata("Etkinliğin adını anlayamadım"), gun = tarihOku(a.tarih, "") || hata(`"${baslik}" hangi gün?`), id = yeniId(), saat = saatOku(a.saat);
    return { metin: `📅 ${baslik}, ${gunSozu(gun)}${saat ? ` ${saat}` : ""}`, geri: [diziEkle("shared/events", { id, updatedAt: id, title: baslik, date: gun, time: saat, venue: yazi(a.yer, 80), cat: yazi(a.tur, 30) || "Etkinlik", note: yazi(a.not, 160) })] };
  } },
  etkinlik_tasi: { tarif: `{"is":"etkinlik_tasi","baslik":"Konser","gun":"tekrarlayanın yalnız bir günü değişiyorsa o gün","tarih":"yeni gün","saat":"21:00","yer":"","sure":60,"kisi":"","not":"","kime":"","kapsam":"tek|hepsi","hangiGun":"haftanın yalnız bir günü değişiyorsa 0-6",${TEKRAR_TARIF}}  (ajandadaki kaydı taşır ya da bilgisini tamamlar; yalnız değişen alanları yaz. Randevu ve planlar için de. "Pilates artık 11'de" kapsam hepsi, "bu pazarki 11'de" kapsam tek, "perşembeleri artık 20'de" kapsam hepsi ve hangiGun 4. Yer, süre, kişi gibi ayrıntı aynı adlı planın bütün günlerine yazılır. Tek seferlik kaydı düzenli yapmak için tekrar ve gunler)`, ortak: true, yap(a) {
    const e = ajandaBul(a), s = seriBul(e), saat = saatOku(a.saat), kural = kuralOku(a), hepsi = s && (kapsamOku(a, e) || (a.tarih && !kural ? "tek" : "hepsi")) === "hepsi";
    const yeni = { ...(saat ? { time: saat } : {}), ...(yazi(a.yer) && yazi(a.yer, 80) !== e.venue ? { venue: yazi(a.yer, 80), kunye: null } : {}), ...(sureOku(a.sure) ? { sure: sureOku(a.sure) } : {}), ...(yazi(a.not) ? { note: yazi(a.not, 160) } : {}) };
    if (e.randevu) { if (yazi(a.kisi)) yeni.randevu = { ...e.randevu, kisi: yazi(a.kisi, 60) }; } else Object.assign(yeni, yazi(a.kisi) ? { kisi: yazi(a.kisi, 60) } : {}, a.kime ? { kime: kime(a.kime) } : {});
    if (hepsi) {
      const h = hangiOku(a), hepsiGrup = kardesler(s), saatli = saat || kural || a.tarih || a.bitis;
      if (h == null && hepsiGrup.length > 1 && saatli) hata(`${e.title} ${planSozu(hepsiGrup)}. Hangi günü değiştireyim?`);
      if (h == null && hepsiGrup.length > 1) {
        const geri = hepsiGrup.map(x => { const g = degistir("shared/seriler", x, { sablon: { ...x.sablon, ...yeni, ...(yeni.randevu ? { randevu: { ...x.sablon.randevu, kisi: yeni.randevu.kisi } } : {}) } }); seriEsle(x); return g; });
        return { metin: `${kayitIkon(s.sablon, "🗓️")} ${e.title}: ${planSozu(hepsiGrup)}${ayrinti(s.sablon) ? `, ${ayrinti(s.sablon)}` : ""}. Bütün günlerine yazdım`, geri };
      }
      return seriDegistir(a, s, h, yeni, kural, saat);
    }
    if (!s && kural) {
      const { id, updatedAt, date, deleted, seri, seriGun, seriOzel, ikimiz, aksam, transferred, ...kalan } = e, sil = [degistir("shared/events", e, { deleted: true })];
      const r = seriYaz({ ...kalan, ...yeni, ...(e.randevu ? {} : { plan: true, kime: yeni.kime || kalan.kime || profileDisplayName() }) }, kural, tarihOku(a.tarih, "") || date, tarihOku(a.bitis, ""), sil);
      return { metin: seriSonuc(r.s), geri: r.geri };
    }
    const gun = tarihOku(a.tarih, e.date), oncekiGun = e.date, geri = [degistir("shared/events", e, { ...yeni, date: gun, ...(s ? { seriOzel: true } : {}) })];
    return { metin: `${kayitIkon(e, "📅")} ${e.title} ${gun !== oncekiGun || saat ? "artık " : ""}${gunSozu(gun)}${e.time ? ` ${e.time}` : ""}${ayrinti(e) ? `, ${ayrinti(e)}` : ""}${s ? ". Diğer haftalar değişmedi" : ""}`, geri };
  } },
  etkinlik_sil: { tarif: `{"is":"etkinlik_sil","baslik":"Konser","gun":"tekrarlayanın yalnız o günü iptalse","kapsam":"tek|hepsi","hangiGun":"haftanın yalnız bir günü bırakıldıysa 0-6"}  (randevu ve planlar için de. "Bu pazarki pilates yok" kapsam tek ve gun; "pilatesi bıraktım" kapsam hepsi; "artık perşembeleri gitmiyorum" kapsam hepsi ve hangiGun 4)`, ortak: true, yap(a) {
    const e = ajandaBul(a), s = seriBul(e), kapsam = kapsamOku(a, e) || hata(`${e.title} tekrarlıyor (${planSozu(kardesler(s))}). Yalnız ${gunSozu(e.date)} mi, hepsi mi silinsin?`);
    if (kapsam === "hepsi" && s) {
      const h = hangiOku(a), ayri = gunuAyir(s, h), l = h == null ? kardesler(s) : [ayri.s], soz = planSozu(l);
      const geri = [...ayri.geri, ...l.map(x => { const g = degistir("shared/seriler", x, { deleted: true }); seriEsle(x); return g; })], kalan = h == null ? [] : kardesler(s).filter(x => !x.deleted);
      return { metin: `🗑️ ${e.title} (${soz}) takvimden kalktı${kalan.length ? `. Kalan: ${planSozu(kalan)}` : ""}`, geri };
    }
    const geri = [...(s ? [degistir("shared/seriler", s, { atla: [...(s.atla || []), e.seriGun] })] : []), degistir("shared/events", e, { deleted: true })];
    return { metin: `🗑️ Silindi: ${e.title}, ${gunSozu(e.date)}${s ? ". Diğer günler duruyor" : ""}`, geri };
  } },
  toplu_tasi: { tarif: `{"is":"toplu_tasi","tarih":"YYYY-MM-DD","dakika":60,"gune":"","ne":"hepsi|etkinlik|gorev|hatirlatma"}  (bir günün bütün saatli kayıtlarını birden kaydırır: "yarınki her şeyi bir saat ileri al" dakika 60, "yarım saat erkene" dakika -30; başka güne alınacaksa gune yaz, dakika 0)`, ortak: true, yap(a) {
    const gun = tarihOku(a.tarih), hedef = a.gune ? tarihOku(a.gune) : gun, dk = Math.round(sayi(a.dakika)), ne = ["etkinlik", "gorev", "hatirlatma"].includes(a.ne) ? a.ne : "hepsi", geri = [], l = [];
    if ((!dk && hedef === gun) || Math.abs(dk) > 1439) hata("Ne kadar kaydıracağımı söyle");
    const kay = (s) => { if (!saatOku(s)) return s || ""; const [h, m] = saatOku(s).split(":").map(Number), t = h * 60 + m + dk; if (t < 0 || t > 1439) hata(`${s} kaydı gün dışına taşıyor, onu ayrı söyle`); return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
    const olur = (x) => (ne === "hepsi" || ne === x), ev = olur("etkinlik") ? etkinlikler().filter(e => e.date === gun && (e.time || hedef !== gun)) : [], gr = olur("gorev") ? (state.shared.gorev?.[gun] || []).filter(g => g && !g.done && !g.deleted && !g.routineId && (g.saat || hedef !== gun)) : [], ht = olur("hatirlatma") ? (state.jarvis.hatirlatma || []).filter(h => h.tarih === gun && !h.tekrar) : [];
    // Önce hepsi hesaplanır: biri gün dışına taşarsa hiçbiri değişmez.
    [...ev.map(e => e.time), ...gr.map(g => g.saat), ...ht.map(h => h.saat)].forEach(kay);
    ev.forEach(e => { const s = kay(e.time); geri.push(degistir("shared/events", e, { date: hedef, time: s, ...(e.seri ? { seriOzel: true } : {}) })); l.push(`${s} ${e.title}`.trim()); });
    gr.forEach(g => { const s = kay(g.saat); if (hedef === gun) geri.push(degistir(`shared/gorev/${gun}`, g, { saat: s })); else { geri.push(degistir(`shared/gorev/${gun}`, g, { deleted: true }), gorevYaz(g.text, hedef, g.assignee || "İkimiz", g.proje, (Number(g.ertele) || 0) + (hedef > gun ? 1 : 0), s)); } l.push(`${s} ${g.text}`.trim()); });
    ht.forEach(h => { const s = kay(h.saat); geri.push(degistir("jarvis/hatirlatma", h, { tarih: hedef, saat: s })); l.push(`${s} ${h.metin}`); });
    if (!l.length) hata(`${gunSozu(gun)} kaydırılacak saatli bir şey yok`);
    kaydet(false);
    document.dispatchEvent(new Event("arslan:sira"));
    return { metin: `📆 ${l.length} kayıt taşındı (${gunSozu(hedef)}):\n${l.sort().join("\n")}${ev.some(e => e.randevu) ? "\n⚠️ Randevunun yalnız buradaki saati değişti, karşı tarafa haber ver" : ""}`, geri };
  } },
  eksik_tamamla: { tarif: `{"is":"eksik_tamamla","baslik":"Diş randevusu"}  (ajandadaki kaydın yerinin adresini, telefonunu ve kapanış saatini bulup kayda ekler)`, ortak: true, async yap(a) {
    const e = bul(etkinlikler(), a.baslik, x => x.title, "etkinlik"), kunye = await eksikTamamla(e);
    return { metin: `📍 ${e.title}\n${kunyeSozu(kunye)}\nKaynak: ${kunye.kaynak}. Gitmeden önce bir kez ara`, geri: (() => { const s = seriBul(e), l = [degistir("shared/events", e, { kunye })]; if (s && s.sablon.venue === e.venue) { l.unshift(degistir("shared/seriler", s, { sablon: { ...s.sablon, kunye } })); seriEsle(s); } return l; })() };
  } },
  ozel_gun_ekle: { tarif: `{"is":"ozel_gun_ekle","ad":"Ayşe","tur":"Doğum Günü|Yıldönümü|Özel Gün","tarih":"YYYY-MM-DD"}`, ortak: true, yap(a) {
    const ad = yazi(a.ad, 80) || hata("Kimin özel günü olduğunu anlayamadım"), gun = tarihOku(a.tarih, "") || hata(`${ad} için tarih gerekli`), id = yeniId(), tur = yazi(a.tur, 30) || "Doğum Günü";
    return { metin: `🎁 ${ad} (${tur}), ${new Date(`${gun}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}`, geri: [diziEkle("shared/specialDays", { id, updatedAt: id, name: ad, kind: tur, monthDay: gun.slice(5), year: null, giftIdea: "", deleted: false })] };
  } },
  yemek_ekle: { tarif: `{"is":"yemek_ekle","ad":"2 haşlanmış yumurta","kcal":155,"protein":13,"carbs":1,"fat":11,"adet":2,"birim":"adet","tarih":"YYYY-MM-DD"}`, yap(a) {
    const ad = yazi(a.ad, 100) || hata("Ne yediğini anlayamadım"), gun = tarihOku(a.tarih);
    const t = sayi(a.kcal) > 0 ? a : yerelTahmin(ad) || hata(`"${ad}" için kalori tahmini yapamadım`), d = (k) => Math.max(0, Math.round(sayi(t[k])));
    const m = { name: ad, kcal: d("kcal"), protein: d("protein"), carbs: d("carbs"), fat: d("fat"), note: "JARVIS tahmini", source: "jarvis" };
    const adet = Math.round(sayi(a.adet) * 10) / 10, birim = yazi(a.birim, 16).toLocaleLowerCase("tr-TR");
    if (adet > 0 && birim) Object.assign(m, { qty: adet, unit: birim, unitBase: { kcal: m.kcal / adet, protein: m.protein / adet, carbs: m.carbs / adet, fat: m.fat / adet } });
    const k = ogunEkle(m, gun, { sessiz: true });
    return { metin: `🍽️ ${k.name}: ${k.kcal} kcal, ${k.protein} g protein${gun === todayISO() ? "" : ` (${gunSozu(gun)})`}`, geri: [{ t: "ekle", yol: `spor/nutrition/days/${gun}/meals`, id: k.id }] };
  } },
  yemek_porsiyon: { tarif: `{"is":"yemek_porsiyon","ad":"Pilav","oran":0.5}`, yap(a) {
    const g = gunOgun(a), m = bul(g.l, a.ad, x => x.name, "öğün"), o = sayi(a.oran);
    if (!(o > 0 && o <= 10)) hata("Porsiyon oranını anlayamadım");
    const yeni = Object.fromEntries(["kcal", "protein", "carbs", "fat"].map(k => [k, Math.round(sayi(m[k]) * o)]));
    if (m.qty > 0) yeni.qty = Math.round(m.qty * o * 10) / 10;
    if (m.mikro) yeni.mikro = Object.fromEntries(Object.entries(m.mikro).map(([k, v]) => [k, typeof v === "number" ? Math.round(v * o * 100) / 100 : v]));
    return { metin: `🍽️ ${m.name} porsiyonu ×${String(o).replace(".", ",")}: ${yeni.kcal} kcal`, geri: [degistir(g.yol, m, yeni)] };
  } },
  yemek_sil: { tarif: `{"is":"yemek_sil","ad":"Pilav"}`, yap(a) {
    const g = gunOgun(a), m = bul(g.l, a.ad, x => x.name, "öğün"), { day } = getDayNutrition(g.gun);
    day.meals = day.meals.filter(x => x.id !== m.id);
    return { metin: `🗑️ Öğün silindi: ${m.name}`, geri: [{ t: "koy", yol: g.yol, id: m.id, kayit: m }] };
  } },
  su_ekle: { tarif: `{"is":"su_ekle","ml":500}`, yap(a) {
    const ml = Math.round(sayi(a.ml)), gun = tarihOku(a.tarih), { day } = getDayNutrition(gun);
    if (!ml || Math.abs(ml) > 5000) hata("Ne kadar su olduğunu anlayamadım");
    const once = day.waterMl || 0;
    day.waterMl = Math.max(0, once + ml);
    return { metin: `💧 ${ml > 0 ? "+" : ""}${ml} ml su, ${gunSozu(gun)} toplam ${(day.waterMl / 1000).toFixed(1).replace(".", ",")} L`, geri: [{ t: "su", gun, ml: day.waterMl - once }] };
  } },
  spor_kaydet: { tarif: `{"is":"spor_kaydet","tur":"pilates|yuruyus|voleybol|esneme|nefes|salon","dakika":60,"tarih":"YYYY-MM-DD"}`, yap(a) {
    const tur = HAREKET[sade(a.tur)] || hata("Hangi spor olduğunu anlayamadım"), gun = tarihOku(a.tarih), dk = Math.min(600, Math.round(sayi(a.dakika))), id = yeniId();
    return { metin: `🏋️ ${HAREKET_AD[tur]}${dk ? ` ${dk} dk` : ""} kaydedildi (${gunSozu(gun)})`, geri: [diziEkle("spor/history", { id, date: gun, type: tur, title: `${HAREKET_AD[tur]}${dk ? ` (${dk} dk)` : ""}`, blocks: [], ...(dk ? { durationMin: dk } : {}) })] };
  } },
  antrenman_baslat: { tarif: `{"is":"antrenman_baslat","kisa":false}  (günün programını açar; "keyfim yok, yorgunum ama gideceğim" derse kisa:true, 15 dakikalık üç hareket)`, yap(a) {
    const p = state.spor.activeSession;
    ekranAc("spor");
    if (p) return { metin: `🏋️ Süren antrenman açıldı: ${p.title}` };
    if (state.config.profile === "zeynep") return { metin: "🤸 Bugünün hareketleri açıldı" };
    startWorkoutSession("G", a?.kisa === true);
    return { metin: `🏋️ Başladı: ${state.spor.activeSession?.title || "Günün programı"}` };
  } },
  uyku_kaydet: { tarif: `{"is":"uyku_kaydet","saat":7.5,"tarih":"YYYY-MM-DD"}`, yap(a) {
    const h = Math.round(sayi(a.saat) * 10) / 10, gun = tarihOku(a.tarih);
    if (!(h > 0 && h <= 16)) hata("Uyku süresini anlayamadım");
    if (!state.spor.sleep || typeof state.spor.sleep !== "object") state.spor.sleep = { targetHours: 7.5, lastActiveAt: null, logs: {} };
    const l = state.spor.sleep.logs || (state.spor.sleep.logs = {}), eski = l[gun];
    l[gun] = { ...(eski || {}), hours: h, auto: false };
    return { metin: `😴 Uyku ${String(h).replace(".", ",")} saat (${gunSozu(gun)})`, geri: [{ t: "deger", yol: "spor/sleep/logs", k: gun, ...(eski ? { eski } : { yok: true }) }] };
  } },
  kilo_kaydet: { tarif: `{"is":"kilo_kaydet","kg":82.4}`, yap(a) {
    const gun = todayISO(), once = (k) => (state.spor[k] || []).filter(x => x.date === gun).map(x => ({ ...x })), eski = { bodyLogs: once("bodyLogs"), weights: once("weights"), hedef: { ...(state.spor.nutrition.targets || {}) } }; // Tartı günlük hedefi de değiştirir.
    const r = recordBodyComposition({ kg: sayi(a.kg), source: "JARVIS" });
    if (!r.ok) hata(r.supheli ? r.msg : "Kiloyu anlayamadım");
    return { metin: `⚖️ ${String(sayi(a.kg)).replace(".", ",")} kg kaydedildi`, geri: [{ t: "tarti", gun, ...eski }] };
  } },
  harcama_ekle: { tarif: `{"is":"harcama_ekle","yer":"Kahve","tutar":250,"kategori":"${HARCAMA.join("|")}","tarih":"YYYY-MM-DD"}`, ortak: true, yap(a) {
    const tutar = Math.round(sayi(a.tutar) * 100) / 100, yer = yazi(a.yer, 80) || "Harcama", id = yeniId(), kat = HARCAMA.includes(a.kategori) ? a.kategori : "Diğer";
    if (!(tutar > 0)) hata(`${yer} için tutar gerekli`);
    return { metin: `💳 ${yer}: ${tutar.toLocaleString("tr-TR")} ₺ (${kat})`, geri: [diziEkle("shared/expenses", { id, updatedAt: id, date: tarihOku(a.tarih), merchant: yer, amount: tutar, category: kat, owner: profileDisplayName(), source: "JARVIS" })] };
  } },
  fatura_odendi: { tarif: `{"is":"fatura_odendi","ad":"Elektrik"}`, ortak: true, yap(a) {
    const b = bul((state.shared.bills || []).filter(x => x && !x.deleted), a.ad, x => x.name, "fatura"), bu = currentMonthKey(), v = faturaVadesi(b, todayISO()), ay = v && v.ay < bu ? v.ay : bu, l = b.paidMonths || []; // geçen aydan kalan borç önce kapanır
    if (l.includes(ay)) return { metin: `💡 ${b.name} bu ay zaten ödenmiş` };
    return { metin: `💡 ${b.name} ${ay === bu ? "bu ay" : `(${ayAdi(ay)})`} ödendi`, geri: [degistir("shared/bills", b, { paidMonths: [...l, ay] })] };
  } },
  bitki_sulandi: { tarif: `{"is":"bitki_sulandi","ad":"Monstera"}  (hepsi için "ad":"hepsi")`, ortak: true, yap(a) {
    const l = (state.shared.plants || []).filter(p => p && !p.deleted);
    if (!l.length) hata("Kayıtlı bitki yok");
    const s = ["hepsi", "tumu", "bitkiler"].includes(sade(a.ad)) ? l : [bul(l, a.ad, p => p.name, "bitki")];
    return { metin: `🪴 Sulandı: ${s.map(p => p.name).join(", ")}`, geri: s.map(p => degistir("shared/plants", p, { lastWatered: todayISO(), toprak: null })) };
  } },
  film_ekle: { tarif: `{"is":"film_ekle","ad":"Dune","durum":"izleyecegim|izledim","puan":4,"eski":true}  (eski: yalnız eskiden izlenmiş, günü bilinmeyen yapımda; bugün izlendiyse yazma)`, async yap(a) {
    const ad = yazi(a.ad, 100) || hata("Hangi film olduğunu anlayamadım"), durum = a.durum === "izledim" ? "izledim" : "izleyecegim", p = Math.max(0, Math.min(5, Math.round(sayi(a.puan)))), eski = Boolean(a.eski);
    const soz = (f) => `🎬 ${f.title}${f.year ? ` (${f.year})` : ""}: ${durum === "izledim" ? "izlendi" : "izlenecekler listesinde"}${p ? `, ${p} yıldız` : ""}`;
    const izle = (f) => { const l = izlemeler(f); return l.some(x => x.t === todayISO()) ? l : [...l, { t: todayISO(), yer: "ev" }]; };
    const yeni = { status: durum, ...(durum === "izledim" && !eski ? { izlendi: todayISO(), izlenmeler: [{ t: todayISO(), yer: "ev" }] } : {}), ...(p ? { myRate: p } : {}) };
    let f = state.films.find(x => sade(x.title) === sade(ad));
    if (!f) {
      const b = await filmAra(ad);
      f = b && state.films.find(x => ayniFilm(x, b));
      if (!f) {
        const kayit = { id: yeniId(), title: ad, year: "", media_type: "movie", poster: "", vote: "-", ...(b || {}), ...yeni, myRate: p, favorite: false, addedAt: Date.now() };
        return { metin: soz(kayit), geri: [diziEkle("films", kayit)] };
      }
    }
    return { metin: soz(f), geri: [degistir("films", f, { ...yeni, ...(durum === "izledim" && !eski ? { izlenmeler: izle(f) } : {}) })] };
  } },
  oyun_sor: { sessiz: true, tarif: `{"is":"oyun_sor","ad":"God of War","kim":"tek|iki","vakit":"kisa|orta|uzun","kafa":"yorgun|hikaye|aksiyon|zor"}  (PlayStation: "alayım mı", fiyatı, süresi, pakette mi, ne zaman çıkıyor sorusunda ad yaz; "bu akşam ne oynasak" ise ad yazma, ötekileri doldur)`, async yap(a) {
    await psYukle();
    return { metin: a.ad ? oyunSozu(yazi(a.ad, 90)) : aksamSozu(a) };
  } },
  kupa_sor: { sessiz: true, tarif: `{"is":"kupa_sor","ad":"Metro Exodus","kupa":"kupanın adı ya da işi","ne":"yol|aksam|av","dakika":60}  (PlayStation kupa ve platin sorusu: bir kupa nasıl alınır, platine ne kaldı, hangi kupa kaçırılabilir ise ad ve söylediyse kupa; "bu akşam hangi kupayı alabilirim" ise ne aksam; "sırada hangi platini kovalayayım" ise ne av)`, async yap(a) {
    await psYukle();
    return { metin: await kupaSozu({ ad: yazi(a.ad, 90), kupa: yazi(a.kupa, 90), ne: String(a.ne || ""), dakika: sayi(a.dakika) }) };
  } },
  etkinlik_bul: { sessiz: true, tarif: `{"is":"etkinlik_bul","gun":"YYYY-MM-DD","son":"YYYY-MM-DD","butce":1000,"tur":"konser|tiyatro|opera|standup|klasik|festival|gosteri","soz":""}  (Ankara'da gidilecek etkinlik, konser, oyun arar, üç seçenek verir: "cuma akşamı ikimize ne var, bin lirayı geçmesin". gun aralığın ilk, son sonuncu günü; butce iki kişinin toplamı, söylenmediyse yazma; soz yalnız belirli bir ad ya da tarz söylendiyse)`, async yap(a) {
    const r = await uygunBul({ gun: a.gun ? tarihOku(a.gun) : "", son: a.son ? tarihOku(a.son) : "", butce: Math.max(0, Math.round(sayi(a.butce))), tur: yazi(a.tur, 20), soz: yazi(a.soz, 60) });
    return { metin: r.metin };
  } },
  etkinlik_izle: { tarif: `{"is":"etkinlik_izle","ad":"Fındıkkıran"}  (bir konserin, oyunun bileti: satışa çıkınca, yer açılınca ya da azalınca haber verilsin)`, async yap(a) {
    const ad = yazi(a.ad, 90) || hata("Hangi etkinlik olduğunu anlayamadım");
    return { metin: await izleSoyle(ad) || hata(`${ad} şu an bilet sitelerinde görünmüyor. Sanatçıysa peşine düşmemi söyle`) };
  } },
  sanatci_takip: { tarif: `{"is":"sanatci_takip","ad":"Heilung","kim":"alperen|zeynep|ikimiz","yer":"ankara"}  (bir sanatçının, oyuncunun, topluluğun yeni tarihlerini izlemek; kim söylenmediyse yazma; yer yalnız \"Ankara'ya gelince\" dendiyse)`, yap(a) {
    return { metin: pesineDus(yazi(a.ad, 60) || hata("Kimi izleyeceğimi anlayamadım"), String(a.kim || ""), String(a.yer || "")) };
  } },
  oyun_durum: { tarif: `{"is":"oyun_durum","ad":"Elden Ring","durum":"oynuyor|sirada|bitti|biraktim|birgun","puan":4,"not":"kaldığı yer"}  (PlayStation oyunu: başladı, bitirdi, bıraktı, sıraya koydu, puan verdi ya da kaldığı yeri söyledi; söylemediğini yazma)`, yap(a) {
    const ad = yazi(a.ad, 90) || hata("Hangi oyun olduğunu anlayamadım"), p = Math.max(0, Math.min(5, Math.round(sayi(a.puan)))), n = yazi(a.not, 160), d = Object.hasOwn(PS_DURUM, String(a.durum)) ? a.durum : "";
    if (!d && !p && !n) hata("Oyun için ne yazacağımı anlayamadım");
    return psIsle(() => oyunDurumYaz(ad, d, p, n));
  } },
  oyun_takip: { tarif: `{"is":"oyun_takip","ad":"Silent Hill 2","hedef":900}  (oyunun fiyatını izlemek; tutar söylediyse hedef. Daha çıkmadıysa çıkış gününü bekler. PlayStation dışındaki ürünlerde fiyat_izle)`, yap(a) {
    const ad = yazi(a.ad, 90) || hata("Hangi oyun olduğunu anlayamadım");
    return psIsle(() => oyunTakip(ad, Math.max(0, Math.round(sayi(a.hedef)))));
  } },
  ps_ekledim: { tarif: `{"is":"ps_ekledim","ad":""}  (PS Plus'ın bu ayki oyunlarını kitaplığına eklediğini söyledi; yalnız birini dediyse ad, hepsiyse boş)`, async yap(a) {
    await psYukle();
    return psIsle(() => plusEkledim(yazi(a.ad, 90)));
  } },
  film_listesi: { tarif: `{"is":"film_listesi","filmler":[{"ad":"Amélie","yil":"2001"},{"ad":"Dune"}]}  (birden çok film ya da dizi: bir listeden, ekran görüntüsünden ya da peş peşe söylenince hepsi TEK işte; tek yapım için film_ekle)`, async yap(a) {
    const l = (Array.isArray(a.filmler) ? a.filmler : []).map(x => ({ ad: yazi(x?.ad || (typeof x === "string" ? x : ""), 100), yil: yazi(x?.yil, 4) })).filter(x => x.ad).slice(0, 24);
    if (!l.length) hata("Hangi filmler olduğunu anlayamadım");
    const bulunan = await Promise.all(l.map(x => filmAra(x.ad, x.yil).catch(() => null))), geri = [], eklenen = [], vardi = [];
    l.forEach((x, i) => {
      const b = bulunan[i], aday = b || { title: x.ad, year: x.yil, media_type: "movie" }, eski = state.films.find(f => ayniFilm(f, aday));
      if (eski) { vardi.push(eski.title); return; }
      const kayit = { poster: "", vote: "-", ...aday, id: b?.id || yeniId(), status: "izleyecegim", myRate: 0, favorite: false, addedAt: Date.now() };
      geri.push(diziEkle("films", kayit)); eklenen.push(kayit.title);
    });
    return { metin: `🎬 ${eklenen.length ? `${eklenen.length} yapım listeye eklendi: ${eklenen.join(", ")}` : "Yeni yapım yok"}${vardi.length ? `. Zaten listede: ${vardi.join(", ")}` : ""}`, geri };
  } },
  kitap_ekle: { tarif: `{"is":"kitap_ekle","ad":"Kitap adı","yazar":""}`, ortak: true, yap(a) {
    const ad = yazi(a.ad, 120) || hata("Kitabın adını anlayamadım"), { book, existed } = addOrMergeBook({ title: ad, author: yazi(a.yazar, 80) });
    return existed ? { metin: `📚 "${book.title}" zaten kitaplıkta` } : { metin: `📚 Kitaplığa eklendi: ${book.title}`, geri: [{ t: "ekle", yol: "shared/books", id: book.id }] };
  } },
  mekan_ekle: { tarif: `{"is":"mekan_ekle","ad":"Mekan adı","sehir":"Ankara","durum":"wishlist|visited","tur":"Restoran|Kafe / Tatlı|Bar / Pub|Sokak Lezzeti|Turistik / Tarihi|Doğa / Gezi"}`, ortak: true, async yap(a) {
    const ad = yazi(a.ad, 100) || hata("Mekanın adını anlayamadım"), sehir = yazi(a.sehir, 60), gidildi = a.durum === "visited", id = yeniId();
    const k = await geocodeNominatim([ad, sehir, "Türkiye"].filter(Boolean).join(", "));
    const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([ad, sehir].filter(Boolean).join(" "))}`;
    return { metin: `📍 ${ad}${sehir ? `, ${sehir}` : ""}: ${gidildi ? "gidildi" : "gidilecek"}`, geri: [diziEkle("places", { id, updatedAt: id, name: ad, country: "Türkiye", city: sehir, cat: yazi(a.tur, 30) || "Restoran", status: gidildi ? "visited" : "wishlist", ...(gidildi ? { gidildi: todayISO() } : {}), rate: 5, note: "", map, lat: k ? k.lat : null, lng: k ? k.lng : null })] };
  } },
  gezi_kur: { tarif: `{"is":"gezi_kur","yer":"Viyana, Prag","baslangic":"YYYY-MM-DD","bitis":"YYYY-MM-DD"}  (yeni gezi; yer ve tarih yeter, fotoğraflı rehberi ve gün gün planı kendiliğinden hazırlanır. Tarih söylenmediyse önce sor)`, ortak: true, yap(a) {
    const yer = yazi(a.yer, 80) || hata("Nereye gidildiğini anlayamadım"), bas = String(a.baslangic || ""), bit = String(a.bitis || bas), id = yeniId();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(bas) || !/^\d{4}-\d{2}-\d{2}$/.test(bit) || bit < bas) hata("Gezinin tarihlerini anlayamadım");
    const geri = [diziEkle("shared/trips", { id, updatedAt: id, title: yer, destination: yer, startDate: bas, endDate: bit, currency: "EUR", bookings: [], itinerary: [], packing: [] })];
    if (bit >= todayISO()) setTimeout(() => window.grHazirla(id), 300);
    return { metin: `✈️ ${yer} gezisi kuruldu, rehberini hazırlıyorum`, geri };
  } },
  yakinda_bul: { sessiz: true, tarif: `{"is":"yakinda_bul","ne":"Akbank ATM"}  (ŞU AN bulunulan yerin yakınındaki yer: "en yakın ATM, eczane, benzinlik, market, kahveci nerede", "yakınımda Migros var mı". "ne" yalnız aranan şey. İnternet araması değil, bunu kullan. Ardından "göster, ekrana getir, haritada aç, götür" derse aynı "ne" ile YİNE bunu çalıştır: liste ekrana gelir)`, async yap(a) {
    const ne = yazi(a.ne, 60) || hata("Neyi aradığını anlayamadım");
    return { metin: await yakindaBul(ne) };
  } },
  gezi_rehberi: { sessiz: true, tarif: `{"is":"gezi_rehberi","gezi":"","bolum":"gor|ye|ic|yol|tuzak|altin|bugun|yakin"}  (hazır gezi rehberini açar: gor görülecekler, ye yemek ve lokanta, ic bar ve kahve, yol ulaşım ve bilet, tuzak uyarılar, altin gün batımı, bugun günün planı, yakin yakında yemek; hazır değilse hazırlar)`, yap(a) {
    const l = (state.shared.trips || []).filter(t => t && !t.deleted && (t.endDate || t.startDate) >= todayISO()).sort((x, y) => String(x.startDate).localeCompare(String(y.startDate)));
    if (!l.length) hata("Önünde kayıtlı bir gezi yok");
    const g = sade(a.gezi) ? bul(l, a.gezi, t => `${t.title} ${t.destination || ""}`, "gezi") : l[0], r = rehberOku(g.id), b = sade(a.bolum);
    if (!r) { window.grHazirla(g.id); return { metin: `📖 ${g.title} rehberini hazırlıyorum` }; }
    if (b === "yakin" && todayISO() >= r.bas) window.grAn(g.id, "ac");
    else if (b === "bugun" || b === "yakin") window.grAc(g.id, "gun", Math.max(0, r.gun.findIndex(x => x.tarih === todayISO())));
    else window.grAc(g.id, ["gor", "ye", "ic", "yol", "tuzak", "altin"].includes(b) ? b : "gor");
    return { metin: `📖 ${g.title} rehberi açıldı` };
  } },
  valiz_ekle: { tarif: `{"is":"valiz_ekle","gezi":"","urunler":["Şarj aleti"]}`, ortak: true, yap(a) {
    const l = (state.shared.trips || []).filter(t => t && !t.deleted && (t.endDate || t.startDate) >= todayISO());
    if (!l.length) hata("Önünde kayıtlı bir gezi yok");
    const g = sade(a.gezi) ? bul(l, a.gezi, t => t.title, "gezi") : [...l].sort((x, y) => String(x.startDate).localeCompare(String(y.startDate)))[0];
    const u = (Array.isArray(a.urunler) ? a.urunler : [a.urunler]).map(x => yazi(x, 60)).filter(Boolean);
    if (!u.length) hata("Valize ne ekleneceğini anlayamadım");
    const yol = `shared/trips/#${g.id}/packing`;
    const geri = u.map(text => diziEkle(yol, { id: yeniId(), text, who: "İkimiz", cat: "Diğer", done: false }));
    g.updatedAt = Date.now();
    return { metin: `🧳 ${g.title} valizine: ${u.join(", ")}`, geri };
  } },
  ilac_ekle: { tarif: `{"is":"ilac_ekle","ad":"İlaç adı","etken":"etken madde","skt":"YYYY-MM-DD","adet":"1 kutu"}  (evdeki ilaç dolabı)`, ortak: true, yap(a) {
    const ad = yazi(a.ad, 80) || hata("İlacın adını okuyamadım"), id = yeniId(), skt = /^\d{4}-\d{2}(-\d{2})?$/.test(a.skt || "") ? (a.skt.length === 7 ? `${a.skt}-28` : a.skt) : "";
    return { metin: `💊 İlaç dolabına: ${ad}${skt ? `, son kullanma ${skt.split("-").reverse().join(".")}` : ""}`, geri: [diziEkle("shared/medicines", { id, updatedAt: id, name: ad, activeIngredient: yazi(a.etken, 80), symptoms: ["Genel"], expiryDate: skt, qty: yazi(a.adet, 30) || "1 kutu", notes: "", addedBy: profileDisplayName(), addedAt: todayISO() })] };
  } },
  gun_degisti: { tarif: `{"is":"gun_degisti","olay":"mesgul|yorgun|spor_yok|sifirla","bas":"17:00","bit":"19:00","dakika":30,"ad":"Toplantı"}  (bugünün akışı bozuldu: "toplantı 19'a uzadı" mesgul ve bit, "yarım saat gecikiyorum" mesgul ve dakika, "yorgunum" yorgun; gün yeniden dizilir)`, yap(a) {
    const eski = state.jarvis.gun, yeni = gunuDegistir(a);
    if (yeni) {
      state.jarvis.gun = yeni;
      const dk = sporSuresiYerlesen();
      if (dk && dk < (yeni.sporDk || state.spor?.coach?.sure || 60)) yeni.sporDk = dk;
    } else delete state.jarvis.gun;
    return { metin: `☀️ Gün yeniden dizildi${akisListesi()}`, geri: [degerAdimi("gun", eski)] };
  } },
  duzen_ayar: { tarif: `{"is":"duzen_ayar","uyan":"07:00","isBas":"08:30","isBit":"17:30","yat":"23:30","isGun":[1,2,3,4,5]}  (kişinin her günkü saatleri; yalnız söylediği alanları yaz, 0 pazar)`, yap(a) {
    const eski = state.jarvis.duzen, yeni = { ...(eski || {}) };
    ["uyan", "isBas", "isBit", "yat"].forEach(k => { const s = saatOku(a[k]); if (s) yeni[k] = s; });
    if (Array.isArray(a.isGun)) yeni.isGun = [...new Set(a.isGun.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))];
    if (JSON.stringify(yeni) === JSON.stringify(eski || {})) hata("Hangi saatin değişeceğini anlayamadım");
    state.jarvis.duzen = yeni;
    const d = duzenOku();
    return { metin: `☀️ Düzenin: uyanma ${d.uyan}, iş ${d.isBas}-${d.isBit}, yatma ${d.yat}`, geri: [degerAdimi("duzen", eski)] };
  } },
  dedektif: { tarif: `{"is":"dedektif","konu":"yorgun|guc|genel"}  ("neden yorgunum", "neden güçlenemiyorum", "bana ne oluyor": kayıtları tarar, şüphelileri kanıtıyla sıralar)`, sessiz: true, yap(a) {
    const r = inceleSozu(["yorgun", "guc"].includes(a.konu) ? a.konu : "genel");
    return { metin: r.metin, ...(r.deney && !state.jarvis.deney ? { oneri: { is: "deney_baslat", deney: r.deney } } : {}) };
  } },
  deney_baslat: { tarif: `{"is":"deney_baslat","deney":"${Object.keys(DENEY).join("|")}"}  (dedektifin önerdiği üç günlük deneme)`, yap(a) {
    const d = Object.hasOwn(DENEY, String(a.deney)) ? deneyKur(a.deney) : hata("Hangi denemeyi başlatayım?"), eski = state.jarvis.deney;
    state.jarvis.deney = d;
    return { metin: `🧪 Başladı: ${DENEY[a.deney].ad}. Üç gün sonra sonucu birlikte bakarız`, geri: [degerAdimi("deney", eski)] };
  } },
  deney_bitir: { tarif: `{"is":"deney_bitir","sonuc":"kişinin nasıl hissettiği"}  (süren üç günlük deneme anlatılınca ya da bırakılınca)`, yap(a) {
    const eski = state.jarvis.deney || hata("Süren bir deneme yok"), ad = DENEY[eski.k]?.ad || "Deneme", sonuc = yazi(a.sonuc, 150), geri = [degerAdimi("deney", eski)];
    delete state.jarvis.deney;
    if (sonuc) geri.push(diziEkle("jarvis/notlar", { id: yeniId(), metin: `Deneme "${ad}": ${sonuc}` }));
    return { metin: `🧪 Deneme kapandı${sonuc ? `, sonucu aklımda: ${sonuc}` : ""}`, geri };
  } },
  karar: { tarif: `{"is":"karar","konu":"yemek|izle|is|genel","cevap":"TEK seçim, en çok 8 kelime","neden":"bu kişiye ve bugüne özel neden, en çok 18 kelime"}  ("benim yerime karar ver", "ne yesem", "ne izlesem", "hangisinden başlasam")`, sessiz: true, yap(a) {
    const cevap = yazi(a.cevap, 100) || hata("Karar veremedim, biraz daha anlatır mısın?"), id = yeniId();
    state.jarvis.kararlar = [{ id, konu: ["yemek", "izle", "is"].includes(a.konu) ? a.konu : "genel", cevap, neden: yazi(a.neden, 200), durum: "", red: "" }, ...(state.jarvis.kararlar || [])].slice(0, 40);
    return { karar: id };
  } },
  gizli_gorev: { tarif: `{"is":"gizli_gorev"}  ("bana gizli görev ver": eşi için küçük bir sürpriz fısıldar; görevi sen yazma)`, sessiz: true, yap() {
    window.jarvisFisiltiAc?.();
    fisiltiAl();
    return { metin: "🤫 Yukarıya bak, yalnız sana" };
  } },
  yer_kaydet: { tarif: `{"is":"yer_kaydet","tur":"${Object.keys(YER_TUR).join("|")}","ad":"Migros"}  ("burası benim marketim": kişinin ŞU AN bulunduğu yeri bu telefona kaydeder)`, sessiz: true, async yap(a) {
    const y = await yerKaydet(a.tur, yazi(a.ad, 40));
    return { metin: `📍 ${y.ad} kaydedildi. Oradayken uygulamayı açarsan ${YER_TUR[y.tur].ad === "Market" ? "liste" : y.tur === "salon" ? "antrenman" : "doktor soruları"} öne gelir` };
  } },
  bu_aksam: { tarif: `{"is":"bu_aksam"}  ("bu akşam ne yapalım": eşiyle kaydırarak seçecekleri 5 öneriyi açar)`, sessiz: true, yap() { aksamAc(); return { metin: "🌙 Akşam önerileri açıldı" }; } },
  sahne_kur: { tarif: `{"is":"sahne_kur","tema":"İtalya gecesi","tarih":"YYYY-MM-DD","saat":"20:00"}  ("cumartesi akşamını İtalya yap": yemek, müzik, film ve ışığı tek sahne olarak kurar)`, ortak: true, async yap(a) {
    const s = await sahneUret(yazi(a.tema, 160) || hata("Akşamı neye çevireyim?"), tarihOku(a.tarih, todayISO()), saatOku(a.saat) || "20:00");
    return { metin: `🎬 ${s.ad} hazır, ${gunSozu(s.tarih)} ${s.saat}${s.yemek ? `: ${s.yemek}` : ""}. Ana ekranda Yönetmen kutusunda`, geri: [diziEkle("shared/sahne", s)] };
  } },
  dunya_yemek: { tarif: `{"is":"dunya_yemek","ulke":"IT","yemek":"Lazanya","tarih":"YYYY-MM-DD"}  (başka ülkenin yemeğini yaptılar ya da yediler: dünya haritasında boyanır; ulke iki harfli ISO kodu)`, ortak: true, yap(a) {
    const r = dunyaKaydi(a.ulke, a.yemek, tarihOku(a.tarih, todayISO())), ad = `${bayrak(r.kayit.ulke)} ${ulkeAdi(r.kayit.ulke)}`;
    if (!r.yeni) return { metin: `🌍 ${r.kayit.yemek} zaten haritada (${ad})` };
    return { metin: `🌍 ${r.kayit.yemek} haritada: ${ad}, ${r.n} yemek`, geri: [diziEkle("shared/dunya", r.kayit)] };
  } },
  karakter_ayar: { tarif: `{"is":"karakter_ayar","mizah":0,"itme":2,"soz":1,"aksamSakin":true}  (senin karakterin; mizah 0 yok 2 bol, itme 0 nazik 2 sert, soz 0 çok kısa 2 ayrıntılı; yalnız istenen alanı yaz)`, yap(a) {
    const eski = state.jarvis.karakter, yeni = { ...(eski || {}) };
    Object.keys(HUY).forEach(k => { if ([0, 1, 2].includes(a[k])) yeni[k] = a[k]; });
    if (typeof a.aksamSakin === "boolean") yeni.aksamSakin = a.aksamSakin;
    if (JSON.stringify(yeni) === JSON.stringify(eski || {})) hata("Karakterimde neyi değiştireyim?");
    state.jarvis.karakter = yeni;
    const h = huyOku();
    return { metin: `🎭 ${Object.entries(HUY).map(([k, x]) => `${x.ad}: ${x.secenek[h[k]].toLocaleLowerCase("tr-TR")}`).join(", ")}${h.aksamSakin ? ", akşam sakin" : ""}`, geri: [degerAdimi("karakter", eski)] };
  } },
  satinal_ekle: { tarif: `{"is":"satinal_ekle","ad":"ürünün tam marka ve modeli ya da aranan şeyin kısa adı","ihtiyac":"model belli değilse kişinin sözü, ayrıntısı kısaltılmadan","olcut":["yağmura dayanıklı"],"ustSinir":5000,"varyant":"siyah, 42 numara","url":"varsa mağaza linki","fiyat":0,"hedef":0,"sorular":[{"soru":"sonucu en çok değiştirecek eksik bilgi","secenek":["","",""]}]}  (satın alınacak ürün; "kulaklık bakıyorum", "fiyatını takip et", "ucuzlarsa söyle". Market alışverişi alisveris_ekle, PlayStation oyunu oyun_takip. Model belli değilse ihtiyac yaz, sorular en çok 3. Hangi türün lazım olduğunu, özellikleri ve adayları uygulama kendisi araştırır; sen ürün önerme, "Satın alma ekranında araştırıyorum" de)`, ortak: true, yap(a) {
    const ad = yazi(a.ad, 90), r = istekEkle({ ad, ihtiyac: yazi(a.ihtiyac, 1500), url: a.url, fiyat: sayi(a.fiyat), resim: a.resim, hedef: sayi(a.hedef), ustSinir: sayi(a.ustSinir), olcut: a.olcut, varyant: yazi(a.varyant, 60), sorular: a.sorular }) || hata("Hangi ürünü ekleyeyim?");
    if (r.eski) return { metin: `🛍️ ${r.u.name} zaten vitrinde` };
    const b = benzerSozu(r.u.name, r.u.id);
    satinCiz();
    return { metin: `🛍️ ${r.u.name} vitrinde${r.u.targetPrice ? `, hedef ${tl(r.u.targetPrice)}` : ""}${b ? `. ${b}` : ""}`, geri: [{ t: "ekle", yol: "shared/priceWatch", id: r.u.id }] };
  } },
  satinal_aldim: { tarif: `{"is":"satinal_aldim","ad":"vitrindeki ya da yoldaki ürün","durum":"aldim|geldi|iade","fiyat":2150,"magaza":"","magazadan":false,"geliyor":"YYYY-MM-DD"}  (listedeki ürünü aldı, paketi geldi ya da iade etti; magazadan: elden aldıysa true. Harcamayı ayrıca harcama_ekle ile yaz)`, ortak: true, yap(a) {
    const u = bul(duraktakiler("istek", "bekle", "yolda", "iade"), a.ad, x => `${x.name} ${x.marka || ""}`, "ürün"), eski = JSON.parse(JSON.stringify(u));
    if (a.durum === "geldi") teslimAl(u);
    else if (a.durum === "iade") satinYaz(u, { asama: "verildi", iadeGun: todayISO() });
    else alindi(u, { fiyat: Math.max(0, sayi(a.fiyat) || 0), magaza: yazi(a.magaza, 40), yer: a.magazadan === true ? "magaza" : "net", ...(/^\d{4}-\d\d-\d\d$/.test(a.geliyor || "") ? { geliyor: a.geliyor } : {}) });
    satinCiz();
    return { metin: a.durum === "iade" ? `↩️ ${u.name} iade edildi` : u.iadeSon && a.durum === "geldi" ? `📦 ${u.name} geldi, iade için son gün ${gunAd(u.iadeSon)}` : `🛍️ ${u.name} ${a.magazadan === true ? "evde" : "yolda"}`, geri: [{ t: "eski", yol: "shared/priceWatch", id: u.id, eski, yok: Object.keys(u).filter(k => !(k in eski)) }] };
  } },
  esya_ekle: { tarif: `{"is":"esya_ekle","ad":"Dikey süpürge","oda":"${ODALAR.map(([o]) => o).join("|")}","marka":"","model":"","gun":"alındığı gün YYYY-MM-DD","fiyat":0,"magaza":""}  (evde zaten olan eşyayı kaydeder)`, ortak: true, yap(a) {
    const ad = yazi(a.ad, 90), gun = /^\d{4}-\d\d-\d\d$/.test(a.gun || "") && a.gun <= todayISO() ? a.gun : "";
    if (!adOlur(ad)) hata("Hangi eşyayı kaydedeyim?");
    const u = satinEkle({ name: ad, asama: "evde", oda: ODALAR.find(([o]) => sade(o) === sade(a.oda))?.[0] || "", marka: yazi(a.marka, 40), model: yazi(a.model, 40), alim: { gun, fiyat: Math.max(0, sayi(a.fiyat) || 0), magaza: yazi(a.magaza, 40) } });
    satinCiz();
    return { metin: `🏠 ${ad} evdekilere girdi${u.oda ? `, ${u.oda}` : ""}`, geri: [{ t: "ekle", yol: "shared/priceWatch", id: u.id }] };
  } },
  // Eski kayıtlardan ve eski kapı özetinden gelebilir.
  fiyat_izle: { sakli: true, tarif: `{"is":"fiyat_izle","ad":"","url":"","hedef":0}`, ortak: true, yap: (a) => ISLER.satinal_ekle.yap(a) },
  kart_kopyala: { tarif: `{"is":"kart_kopyala","ad":"bilgi kartının başlığı"}  (IBAN, adres, plaka, abone no istenirse; içeriği sen yazma)`, sorarak: true, yap(a) {
    const k = bul((state.shared.quickCards || []).filter(c => c && !c.deleted), a.ad, x => x.label, "bilgi kartı");
    // Panoya yazma yalnız dokunuşun içinde çalışır, bu yüzden iş hep onay düğmesiyle gelir.
    return navigator.clipboard.writeText(k.value).then(() => ({ metin: `📋 ${k.label} kopyalandı` }), () => hata(`${k.label} kopyalanamadı, Bilgi kartlarından dene`));
  } },
  hediye_ekle: { tarif: `{"is":"hediye_ekle","ad":"kime","metin":"mavi atkı","tutar":900}  (yalnız kişinin gördüğü hediye defteri; link varsa metne yaz, tutar isteğe bağlı)`, yap(a) {
    const kim = yazi(a.ad, 50) || hata("Hediye kimin için?"), metin = yazi(a.metin, 300) || hata("Hediye fikri ne?"), id = yeniId();
    if (hediyeler().some(h => sade(h.kim) === sade(kim) && sade(h.metin) === sade(metin))) return { metin: `📔 ${kim}: ${metin} zaten defterde` };
    return { metin: `📔 Hediye defteri, ${kim}: ${metin}`, geri: [diziEkle("jarvis/hediye", { id, kim, metin, durum: "fikir", gun: todayISO(), ...(sayi(a.tutar) > 0 ? { tutar: sayi(a.tutar) } : {}) })] };
  } },
  hediye_durum: { tarif: `{"is":"hediye_durum","metin":"mavi atkı","durum":"alindi|verildi|fikir"}`, yap(a) {
    const h = bul(hediyeler(), a.metin, x => x.metin, "hediye"), durum = HEDIYE_DURUM[a.durum] ? a.durum : "alindi";
    return { metin: `📔 ${h.kim}, ${h.metin}: ${HEDIYE_DURUM[durum]}`, geri: [degistir("jarvis/hediye", h, { durum, verildi: durum === "verildi" ? todayISO() : "" })] };
  } },
  hediye_sil: { tarif: `{"is":"hediye_sil","metin":"mavi atkı"}`, yap(a) {
    const h = bul(hediyeler(), a.metin, x => x.metin, "hediye");
    state.jarvis.hediye = state.jarvis.hediye.filter(x => x.id !== h.id);
    return { metin: `📔 Silindi: ${h.metin}`, geri: [{ t: "koy", yol: "jarvis/hediye", id: h.id, kayit: h }] };
  } },
  surpriz_ekle: { tarif: `{"is":"surpriz_ekle","ad":"Doğum günü yemeği","tarih":"YYYY-MM-DD","butce":3000,"adimlar":["Masa ayırt","Hediyeyi al"]}  (eşinden GİZLİ plan)`, yap(a) {
    const ad = yazi(a.ad, 80) || hata("Sürprizin adı ne olsun?"), l = (Array.isArray(a.adimlar) ? a.adimlar : []).map(x => yazi(x?.metin || x, 120)).filter(Boolean).slice(0, 12);
    const s = { id: yeniId(), ad, tarih: tarihOku(a.tarih, ""), butce: Math.max(0, sayi(a.butce)), notlar: [], adimlar: l.map(metin => ({ id: yeniId(), metin, bitti: false })) };
    return { metin: `🎁 ${surprizSozu(s)}`, geri: [diziEkle("jarvis/surpriz", s)] };
  } },
  surpriz_not: { tarif: `{"is":"surpriz_not","ad":"sürprizin adı","metin":"mavi elbiseyi beğendi","adim":false}  (adim true ise yapılacak adım olarak eklenir)`, yap(a) {
    const s = bul(surprizler(), a.ad, x => x.ad, "sürpriz"), metin = yazi(a.metin, 200) || hata("Ne not edeyim?");
    return { metin: `🎁 ${s.ad}: ${metin}`, geri: [diziEkle(`jarvis/surpriz/#${s.id}/${a.adim === true ? "adimlar" : "notlar"}`, { id: yeniId(), metin, ...(a.adim === true ? { bitti: false } : {}) }, { sona: true })] };
  } },
  surpriz_adim: { tarif: `{"is":"surpriz_adim","ad":"sürprizin adı","metin":"biten adım"}`, yap(a) {
    const s = bul(surprizler(), a.ad, x => x.ad, "sürpriz"), x = bul(s.adimlar.filter(y => !y.bitti), a.metin, y => y.metin, "adım");
    return { metin: `🎁 ${s.ad}: ${x.metin} bitti`, geri: [degistir(`jarvis/surpriz/#${s.id}/adimlar`, x, { bitti: true })] };
  } },
  surpriz_sil: { tarif: `{"is":"surpriz_sil","ad":"sürprizin adı"}`, yap(a) {
    const s = bul(surprizler(), a.ad, x => x.ad, "sürpriz");
    state.jarvis.surpriz = surprizler().filter(x => x.id !== s.id);
    return { metin: `🎁 Silindi: ${s.ad}`, geri: [{ t: "koy", yol: "jarvis/surpriz", id: s.id, kayit: s }] };
  } },
  tarif_kaydet: { tarif: `{"is":"tarif_kaydet","ad":"Mercimek çorbası","porsiyon":4,"malzeme":["1 su bardağı mercimek"],"yapilis":["Soğanı kavur"],"link":""}  (Mutfak'taki ortak tarif defteri)`, ortak: true, yap(a) {
    const ad = yazi(a.ad, 80) || hata("Tarifin adını çıkaramadım"), l = (x, n) => (Array.isArray(x) ? x : []).map(y => yazi(y, n)).filter(Boolean).slice(0, 40), id = yeniId(), malzeme = l(a.malzeme, 100);
    if (!malzeme.length) hata("Tarifin malzemelerini çıkaramadım");
    return { metin: `📒 Tarif defterine: ${ad} (${malzeme.length} malzeme)`, geri: [diziEkle("shared/tarifler", { id, updatedAt: id, ad, porsiyon: Math.max(0, Math.round(sayi(a.porsiyon))), malzeme, yapilis: l(a.yapilis, 400), link: /^https:\/\/\S+$/.test(a.link || "") ? String(a.link).slice(0, 500) : "" })] };
  } },
  tekrarlayan_is: { tarif: `{"is":"tekrarlayan_is","metin":"Çöpü at","gun":1,"kime":"İkimiz"}  (her hafta aynı gün; 0 pazar, 1 pazartesi ... 6 cumartesi; her gün için "gun":"her")`, ortak: true, yap(a) {
    const metin = yazi(a.metin) || hata("Hangi iş tekrarlansın?"), id = yeniId(), her = a.gun === "her", g = Number(a.gun);
    if (!her && !(a.gun !== "" && a.gun != null && Number.isInteger(g) && g >= 0 && g <= 6)) hata("Hangi gün tekrarlansın?");
    const ad = her ? "Her gün" : `Her ${["pazar", "pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi"][g]}`;
    return { metin: `🔁 ${ad}: ${metin}`, geri: [diziEkle("shared/routines", { id, updatedAt: id, text: metin, assignee: kime(a.kime), freq: her ? "daily" : "weekly", weekday: her ? 1 : g, dayOfMonth: 1, active: true })] };
  } },
  proje_kur: { tarif: `{"is":"proje_kur","ad":"Çalışma odası","bitis":"YYYY-MM-DD","adimlar":[{"metin":"Duvarı boyat","tarih":"YYYY-MM-DD","kime":"Alperen|Zeynep|İkimiz"}]}  (birkaç haftaya yayılan büyük iş; 3-12 somut adım, sırası ve günü mantıklı)`, ortak: true, sorarak: true, yap(a) {
    const ad = yazi(a.ad, 60) || hata("Projenin adı ne olsun?"), bitis = tarihOku(a.bitis, ""), id = yeniId();
    if (projeler().some(p => sade(p.ad) === sade(ad))) hata(`"${ad}" projesi zaten var`);
    const l = adimOku(a.adimlar);
    if (!l.length) hata("Projenin adımlarını çıkaramadım");
    const p = { id, updatedAt: id, ad, bitis };
    const geri = [diziEkle("shared/projeler", p), ...l.map(x => gorevYaz(x.metin, x.tarih, x.kime, id))];
    return { metin: `🏗️ ${projeSozu(p)}`, geri };
  } },
  proje_adim: { tarif: `{"is":"proje_adim","ad":"projenin adı","adimlar":[{"metin":"...","tarih":"YYYY-MM-DD","kime":"İkimiz"}]}  (var olan projeye adım ekler; adım bitince gorev_bitti, taşınınca gorev_tasi)`, ortak: true, yap(a) {
    const p = bul(projeler(), a.ad, x => x.ad, "proje"), l = adimOku(a.adimlar);
    if (!l.length) hata("Eklenecek adımı anlayamadım");
    const geri = l.map(x => gorevYaz(x.metin, x.tarih, x.kime, p.id));
    return { metin: `🏗️ ${p.ad} projesine eklendi: ${l.map(x => `${x.metin} (${gunSozu(x.tarih)})`).join(", ")}`, geri };
  } },
  proje_sil: { tarif: `{"is":"proje_sil","ad":"projenin adı"}  (açık adımlarıyla birlikte siler)`, ortak: true, sorarak: true, yap(a) {
    const p = bul(projeler(), a.ad, x => x.ad, "proje"), acik = projeDurumu(p).adim.filter(x => !x.bitti);
    const geri = [degistir("shared/projeler", p, { deleted: true }), ...acik.map(x => degistir(`shared/gorev/${x.gun}`, state.shared.gorev[x.gun].find(y => y.id === x.id), { deleted: true }))];
    return { metin: `🏗️ Proje silindi: ${p.ad} (${acik.length} açık adım)`, geri };
  } },
  kisi_not: { tarif: `{"is":"kisi_not","ad":"Ayşe","metin":"fıstığa alerjisi var"}  (arkadaş ya da akraba hakkında kalıcı bilgi: hediye, beden, sevdiği)`, ortak: true, yap(a) {
    const ad = yazi(a.ad, 50) || hata("Kimden söz ettiğini anlayamadım"), metin = yazi(a.metin, 200) || hata(`${ad} hakkında ne yazayım?`), id = yeniId();
    const k = kisiler().find(x => sade(x.ad) === sade(ad));
    if (k?.notlar.some(n => sade(n.metin) === sade(metin))) return { metin: `👤 ${k.ad}: bunu zaten biliyorum` };
    return { metin: `👤 ${k?.ad || ad}: ${metin}`, geri: [diziEkle("shared/kisiler", { id, updatedAt: id, ad: k?.ad || ad, metin })] };
  } },
  kisi_unut: { tarif: `{"is":"kisi_unut","ad":"Ayşe","metin":"silinecek bilgi"}`, ortak: true, yap(a) {
    const k = bul(kisiler(), a.ad, x => x.ad, "kişi"), n = bul(k.notlar, a.metin, x => x.metin, "bilgi");
    return { metin: `👤 ${k.ad}: "${n.metin}" silindi`, geri: [degistir("shared/kisiler", n, { deleted: true })] };
  } },
  ara: { tarif: `{"is":"ara","sozler":["lahmacun"],"tur":"yemek|spor|harcama|alışveriş|görev|etkinlik|gezi|film|mekan|kitap|bitki|ilaç|not"}  (geçmişte arar: "en son ne zaman", "kaç kez", "ne kadar harcadım"; sözler yalın hâlde, eş anlamlılarıyla; tur isteğe bağlı)`, sessiz: true, yap(a) {
    const l = (Array.isArray(a.sozler) ? a.sozler : [a.sozler]).map(x => yazi(x, 40)).filter(Boolean);
    if (!l.length) hata("Ne arayacağımı anlayamadım");
    const TUR = ["yemek", "spor", "harcama", "alışveriş", "görev", "etkinlik", "gezi", "film", "mekan", "kitap", "bitki", "ilaç", "not"];
    return { metin: aramaSozu(l, TUR.includes(a.tur) ? a.tur : "") };
  } },
  ya_olursa: { tarif: `{"is":"ya_olursa","tur":"kalori|birikim|harcama|hedef", kalori: "gunlukKcal":-300,"hafta":8; birikim: "aylik":5000,"ay":12,"hedef":100000,"simdiki":0; harcama: "kategori":"Yeme-İçme","yuzde":50; hedef: "ad":"hedefin adı","haftalik":0.5}  (sayısal "ya şöyle olursa" sorusu; hesabı uygulama yapar)`, sessiz: true, yap(a) { return { metin: yaOlursa(a) }; } },
  internette_ara: { tarif: `{"is":"internette_ara","soru":"Fenerbahçe'nin bugünkü maçı saat kaçta, hangi kanalda?"}  (uygulamada olmayan GÜNCEL bilgi: maç, hava dışı haber, fiyat, sefer, çalışma saati, vizyon, sonuç. Soruyu tek başına anlaşılır yaz; kişinin adını, sağlığını, adresini yazma)`, sessiz: true, async yap(a) {
    const r = await internetteAra(yazi(a.soru || a.metin, 300));
    return { metin: `🌐 ${r.metin}`, kaynak: r.kaynak };
  } },
  yapamadim: { tarif: `{"is":"yapamadim","istek":"kişinin istediği ama bu listede olmayan iş, tek cümle","cozum":"kişinin bunu şimdi nasıl halledeceği: kim, nerede, hangi adım; en çok 30 kelime"}`, sessiz: true, yap(a) {
    const istek = yazi(a.istek || a.metin, 200) || hata("Bu işi henüz yapamıyorum");
    istekYaz(istek);
    const cozum = yazi(a.cozum, 300);
    return { metin: `📌 Bunu ben yapamıyorum, geliştirme listeme yazdım${cozum ? `.\n💡 Şöyle çözersin: ${cozum}` : ""}` };
  } },
  yemek_plani: { tarif: `{"is":"yemek_plani"}  (Mutfak'ta haftanın yemek planını hazırlatır)`, yap() {
    ekranAc("beslenme");
    planOlustur();
    return { metin: "🍲 Yemek planı Mutfak'ta hazırlanıyor" };
  } },
  esine_yaz: { tarif: `{"is":"esine_yaz","metin":"eşine iletilecek kısa mesaj, kişinin ağzından","tarih":"","saat":""}  (tarih ve saat yalnız kişi ileri bir an söylediyse; not o ana kadar eşine görünmez)`, ortak: true, async yap(a) {
    const metin = yazi(a.metin, 400) || hata("Ne ileteceğimi anlayamadım"), es = partnerProfileId(), id = yeniId(), saat = saatOku(a.saat), an = saat ? brifingAni(tarihOku(a.tarih), saat) * 1000 : 0;
    if (saat && !(an > Date.now() && an < Date.now() + 7 * 86400000)) hata("Notu önümüzdeki yedi gün içinde bir saate bırakabilirim");
    const geri = [diziEkle("shared/jarvisPosta", { id, updatedAt: id, kimden: state.config.profile || "alperen", kime: es, metin, ...(an ? { an } : {}) })];
    const gitti = a._gitti || await eseBildir(`💬 ${profileDisplayName()}`, metin, { git: "panel&ad=evposta", an, kimlik: notKimlik(id) });
    if (an) return { metin: `💌 Not hazır, ${profileDisplayName(es)} ${gunSozu(tarihOku(a.tarih))} ${saat} olunca görecek: "${metin}"`, geri };
    return { metin: `💬 ${profileDisplayName(es)} için bıraktım: "${metin}"${gitti ? ", bildirimi gitti" : ". Bildirim gitmedi, uygulamayı açınca görecek"}`, geri };
  } },
  esine_sor: { tarif: `{"is":"esine_sor","soru":"Akşama balık mı makarna mı?","secenekler":["Balık","Makarna"]}  (eşine düğmeli soru gönderir, cevabı kişiye haber gelir; 2-3 kısa seçenek, seçenek belli değilse "Evet","Hayır")`, ortak: true, async yap(a) {
    const metin = yazi(a.soru || a.metin, 200) || hata("Ne soracağımı anlayamadım"), es = partnerProfileId(), id = yeniId(), s = (Array.isArray(a.secenekler) ? a.secenekler : []).map(x => yazi(x, 30)).filter(Boolean).slice(0, 3), secenek = s.length > 1 ? s : ["Evet", "Hayır"];
    const geri = [diziEkle("shared/jarvisPosta", { id, updatedAt: id, kimden: state.config.profile || "alperen", kime: es, metin, secenek })];
    const gitti = a._gitti || await eseBildir(`❓ ${profileDisplayName()} soruyor`, `${metin} ${secenek.join(" / ")}`, { git: "panel&ad=evposta", kimlik: notKimlik(id) });
    return { metin: `❓ ${profileDisplayName(es)} için sordum: "${metin}" (${secenek.join(", ")})${gitti ? ". Seçince haber veririm" : ". Bildirim gitmedi, uygulamayı açınca görecek"}`, geri };
  } },
  dil_ekle: { tarif: `{"is":"dil_ekle","soz":"bizim yer","anlam":"Kuğulu'daki kafe"}  (ikisinin arasındaki lakap, şaka ya da kısa ad açıklanınca; ikisinin asistanı da öğrenir)`, ortak: true, yap(a) {
    const soz = yazi(a.soz, 40) || hata("Hangi sözü öğreneceğimi anlayamadım"), anlam = yazi(a.anlam, 160) || hata(`"${soz}" ne demek?`), v = ikiDil().find(d => sade(d.soz) === sade(soz)), id = yeniId();
    if (v) return { metin: `🗝️ "${soz}" artık şu demek: ${anlam}`, geri: [degistir("shared/jarvisDil", v, { anlam })] };
    if (ikiDil().length >= 60) hata("Sözlüğünüz dolu (60 söz), önce birini sil");
    return { metin: `🗝️ Öğrendim: "${soz}", ${anlam}`, geri: [diziEkle("shared/jarvisDil", { id, updatedAt: id, soz, anlam })] };
  } },
  is_birak: { tarif: `{"is":"is_birak","istek":"kedi kabul eden üç otel bul, Eskişehir, hafta sonu"}  (uzun araştırma, karşılaştırma, seçenek bulma: kişi beklemez, sonuç kaynaklarıyla bildirim olarak gelir. İsteği tek başına anlaşılır yaz; ad, sağlık, ev adresi yazma)`, async yap(a) {
    const metin = yazi(a.istek || a.metin, 300);
    await birakYolla({ tur: "arastir", metin });
    return { metin: `🔎 Bende: ${metin}. Telefonu kapatabilirsin, bitince haber veririm` };
  } },
  hedef_koy: { tarif: `{"is":"hedef_koy","ad":"Yaza kadar 78 kilo","olcu":"kilo|yag|kitap|elle","hedef":78,"baslangic":0,"birim":"yalnız elle için","bitis":"YYYY-MM-DD"}`, yap(a) {
    const olcu = Object.hasOwn(OLCU, String(a.olcu)) ? a.olcu : "elle", hedef = sayi(a.hedef), bitis = tarihOku(a.bitis, "") || hata("Hedef ne zamana kadar?"), l = state.jarvis.hedefler || [];
    if (l.length >= 10) hata("10 hedefin var, önce birini bitir ya da sil");
    const h = { id: yeniId(), ad: yazi(a.ad, 60) || "Hedef", olcu, birim: OLCU[olcu] || yazi(a.birim, 15), basTarih: todayISO(), hedef, bitis, bas: sayi(a.baslangic) };
    if (olcu !== "elle") { h.bas = 0; h.bas = Number(hedefOlc({ ...h, bas: NaN })); if (!Number.isFinite(h.bas)) hata("Başlangıç için önce bir tartı kaydı gerekiyor"); }
    const sorun = hedefDenetle(h);
    if (sorun) hata(sorun);
    return { metin: `🎯 ${hedefSozu(h)}`, geri: [diziEkle("jarvis/hedefler", h)] };
  } },
  hedef_ilerle: { tarif: `{"is":"hedef_ilerle","ad":"hedefin adı","deger":12000}  (yalnız elle tutulan hedefin yeni toplam değeri)`, yap(a) {
    const h = bul(state.jarvis.hedefler || [], a.ad, x => x.ad, "hedef");
    if (h.olcu !== "elle") hata(`"${h.ad}" kendi kaydından ölçülüyor, elle değişmez`);
    const g = degistir("jarvis/hedefler", h, { simdi: sayi(a.deger) });
    return { metin: `🎯 ${hedefSozu(h)}`, geri: [g] };
  } },
  hedef_sil: { tarif: `{"is":"hedef_sil","ad":"hedefin adı"}`, yap(a) {
    const h = bul(state.jarvis.hedefler || [], a.ad, x => x.ad, "hedef");
    state.jarvis.hedefler = state.jarvis.hedefler.filter(x => x.id !== h.id);
    return { metin: `🎯 Hedef silindi: ${h.ad}`, geri: [{ t: "koy", yol: "jarvis/hedefler", id: h.id, kayit: h }] };
  } },
  muzik_hazirla: { tarif: () => `{"is":"muzik_hazirla","ruh":"${ruhlar().map(k => ruhTanim(k).ad).join("|")}"}`, yap(a) {
    const k = bul(ruhlar(), a.ruh, x => ruhTanim(x).ad, "ruh hali");
    ekranAc("muzik");
    ruhSec(k);
    return { metin: `🎧 ${ruhTanim(k).ad} listesi hazırlandı, Başlat'a bas` };
  } },
  liste_kur: { tarif: `{"is":"liste_kur","tarif":"Kişinin anlattığı her şey: sahne, his, kim için, tempo, dönem, dil, örnek sanatçı ya da şarkı, istemediği şeyler","adet":12,"dil":"Karışık|Türkçe|Yabancı","sakla":false}  (kişi NASIL bir müzik istediğini kendi sözleriyle anlatınca DJ'e yeni liste kurdurur; tarifi kısaltma, bildiğin bağlamı da ekle. "bunu kaydet" derse sakla true. Hazır ruh halini söylerse muzik_hazirla, var olan listeyi değiştirmek için uzmana_sor dj)`, yap(a) {
    const t = yazi(a.tarif, 700);
    if (t.length < 3) hata("Nasıl bir liste istediğini anlayamadım");
    if (listeKuruluyor()) hata("DJ şu an başka bir liste kuruyor, bitince yeniden söyle");
    if (!state.config.geminiKey) hata("Liste kurmak için Gemini anahtarı gerekiyor");
    ekranAc("muzik");
    djListe(t, { adet: sayi(a.adet) || 12, dil: yazi(a.dil, 12), sakla: a.sakla === true }).then(r => { if (r?.hata) showToast(r.hata, { type: "error" }); });
    return { metin: `🎧 DJ anlattığın listeyi kuruyor, Müzik ekranında birazdan hazır: ${yazi(t, 90)}` };
  } },
  sarki_bul: { tarif: `{"is":"sarki_bul","tarif":"kişinin aklındaki şarkı için söylediği her şey: söz parçası, melodinin havası, klip, nerede duyduğu"}  ("şu şarkı neydi", "aklıma takılan şarkı": üç aday bulup çaldırır; kendin ad tahmin etme)`, async yap(a) {
    const t = yazi(a.tarif, 600);
    if (t.length < 3) hata("Şarkıdan aklında ne kaldığını söyle");
    if (!state.config.geminiKey) hata("Bunun için Gemini anahtarı gerekiyor");
    const l = await window.mirilAc(t);
    if (!l?.length) hata("Bununla şarkıyı çıkaramadım, bir ayrıntı daha söyle");
    return { metin: `🎶 Üç adayım: ${l.map(x => `${x.title}, ${x.artist}`).join("; ")}. Ekranda dinleyebilirsin`.replace("Üç adayım", l.length === 3 ? "Üç adayım" : "Adayım") };
  } },
  haber_bekle: { tarif: `{"is":"haber_bekle","soz":"konser biletleri satışa çıkınca","ara":"internette aranacak kısa söz","gun":30}  ("... olunca / açıklanınca bana haber ver": her gün bakılır, gerçekleşince bir kez bildirim gider; gun: kaç gün beklenecek, en çok 90; saatli hatırlatma için kullanma)`, async yap(a) {
    const s = yazi(a.soz, 160);
    if (s.length < 6) hata("Ne olunca haber vereceğimi anlayamadım");
    if (kapiAcik()) {
      const gun = Math.min(90, Math.max(1, Math.round(sayi(a.gun)) || 30));
      await birakYolla({ tur: "nobet", metin: s, ara: yazi(a.ara, 200), gun });
      return { metin: `🔔 Söz: ${s}. Her gün bakıyorum, olunca haber veririm; ${gunSozu(gunEkle(todayISO(), gun))} gününe kadar olmazsa bıraktığımı söylerim` };
    }
    if (!await window.akisIstekEkle(s)) hata("İsteği ekleyemedim");
    return { metin: `🔔 Aklımda: ${s}. Olunca haber veririm` };
  } },
  akis_kural: { tarif: `{"is":"akis_kural","soz":"daha az siyaset, F1'de yalnız yarış sonucu"}  (Akış'a kalıcı kural: "daha az/çok X", "X'te yalnız sonuç", "asla X"; kişi nasıl dediyse öyle yaz)`, async yap(a) {
    const l = await window.akisKuralSoyle(yazi(a.soz, 200));
    if (!l?.length) hata("Bunu bir Akış kuralına çeviremedim");
    return { metin: `📰 Akış kuralı: ${l.join(", ")}. Akış menüsünden silebilirsin` };
  } },
  haber_sustur: { tarif: `{"is":"haber_sustur","konu":"Formula 1","geri":false}  ("şu konudan bıktım": Akış'ta o konu bir hafta susar, sonra kendi geri gelir; geri true ise hemen açar)`, yap(a) {
    const s = sade(a.konu), ad = KONULAR.find(k => sade(k) === s) || KONULAR.find(k => sade(k).includes(s) || s.includes(sade(k))) || yazi(a.konu, 40);
    if (s.length < 2) hata("Hangi konuyu susturacağımı anlayamadım");
    window.akisKonu(ad, a.geri === true ? "orucboz" : "oruc");
    return { metin: a.geri === true ? `📰 ${ad} haberleri geri açıldı` : `🤐 ${ad} haberleri bir hafta sustu, sonra kendi geri gelir` };
  } },
  fiyat_cevir: { sessiz: true, tarif: `{"is":"fiyat_cevir","tutar":28,"para":"EUR"}  (yurt dışı fiyatını liraya ve evin kendi ölçüsüne çevirir)`, yap(a) {
    const t = sayi(a.tutar), p = yazi(a.para, 3).toUpperCase() || "EUR", tl = t > 0 ? liraya(t, p) : null;
    if (tl == null) hata("Kayıtlı kur yok ya da tutarı anlayamadım");
    return { metin: `💶 ${t.toLocaleString("tr-TR")} ${p}, yaklaşık ${tlYaz(tl)}. ${bizimOlcu(tl)}`.trim() };
  } },
  uygulama_tara: { sessiz: true, tarif: `{"is":"uygulama_tara"}  (uygulamanın kendisini yokla: her şey çalışıyor mu, neden yavaş, hata var mı)`, yap() {
    window.openErrorLogModal();
    window.uygulamaTara();
    return { metin: "🩺 Uygulamayı tarıyorum, sonuç ekranda" };
  } },
  disari: { sessiz: true, tarif: `{"is":"disari","bolum":"cesaret|zarf|sir|roma|kutlama","sehir":""}  (cesaret: bu akşam son dakika etkinlik; zarf: eşe kapalı zarfla buluşma; sir: Ankara'nın bilinmeyen yeri; roma: gidilen bir şehri özleyince Ankara'da benzeri, sehir yaz; kutlama: para harcamadan kutlama)`, yap(a) {
    window.disariGoster(sade(a.bolum), yazi(a.sehir, 40));
    return { metin: "🎭 Dışarısı açıldı" };
  } },
  muze_rehberi: { tarif: `{"is":"muze_rehberi","muze":"Topkapı Sarayı, İstanbul"}  (müze gezisi: ne görmeli, neden, neye dikkat etmeli; müze adı söylenmediyse boş bırak)`, yap(a) {
    const m = yazi(a.muze, 80);
    window.muzeAc(m);
    return { metin: m ? `🖼️ ${m} rehberi açılıyor` : "🖼️ Müze rehberi açıldı" };
  } },
  kitap_kisiler: { tarif: `{"is":"kitap_kisiler","kitap":"Anna Karenina","kisi":"Vronski","konus":false}  (romanda kim kimdi, karakter ağacı; konus true: "Vronski'yle konuşmak istiyorum". Okunmamış yerden bilgi verme, bu işi çağır)`, yap(a) {
    const b = bul((state.shared.books || []).filter(x => x && !x.deleted), a.kitap, x => x.title, "kitap");
    window.agacAc(b.id, yazi(a.kisi, 60), a.konus === true);
    return { metin: `🌳 ${b.title}: ${a.kisi ? yazi(a.kisi, 60) : "karakter ağacı"} açıldı` };
  } },
  ekran_ac: { tarif: `{"is":"ekran_ac","ekran":"${Object.keys(EKRANLAR).join("|")}"}`, yap(a) {
    const k = sade(a.ekran);
    if (!EKRANLAR[k]) hata("Hangi ekranı açacağımı anlayamadım");
    ekranAc(k);
    return { metin: `🧭 ${EKRANLAR[k]} açıldı` };
  } },
  cihaz: { tarif: `{"is":"cihaz","cihaz":"roborock|xiaomi|petzero|neakasa|sahne","komut":"roborock: start|pause|dock|oda; xiaomi: power_on (aç)|power_off (kapat)|mode_auto|mode_sleep; petzero: feed_1…feed_6 (sayı porsiyondur); neakasa: clean|level (kumu düzle); sahne: evden (evden çıkıyoruz)|uyku|misafir","odalar":["yalnız komut oda ise: Salon"],"ad":"Süpürgeyi başlat"}`, yap(a) {
    if (a.cihaz === "roborock" && a.komut === "oda") {
      const k = odaKomutu(a.odalar) || hata(odaAdlari().length ? `O odayı bulamadım. Bildiklerim: ${odaAdlari().join(", ")}` : "Süpürgenin oda listesi henüz gelmedi");
      return { onay: { device: "roborock", action: k, label: `Süpürülecek: ${odaAdlari(k).join(", ")}` } };
    }
    if (!CIHAZ[a.cihaz]?.includes(a.komut)) hata("Bu cihaz komutunu bilmiyorum");
    return { onay: { device: a.cihaz, action: a.komut, label: a.cihaz === "sahne" ? sahneOzeti(a.komut) : a.cihaz === "petzero" ? `${a.komut.slice(5)} porsiyon mama verilsin` : CIHAZ_SOZ[`${a.cihaz}:${a.komut}`] } };
  } },
  hatirlat: { tarif: `{"is":"hatirlat","metin":"Zeynep'i ara","tarih":"YYYY-MM-DD","saat":"18:00","tekrar":"|${Object.keys(TEKRAR).join("|")}"}  (telefona bildirim; "yarım saat sonra" için saat yerine "dakika":30)`, async yap(a) {
    const metin = yazi(a.metin, 200) || hata("Neyi hatırlatacağımı anlayamadım");
    if (!brifingOlur()) hata("Bildirim gönderemiyorum: Ayarlar'dan bu telefonun bildirimini aç");
    let gun, saat;
    const dk = sayi(a.dakika), tekrar = TEKRAR[a.tekrar] ? a.tekrar : "";
    if (dk > 0) {
      const d = new Date(Math.ceil((Date.now() + dk * 60000) / 60000) * 60000 + 3 * 3600000).toISOString(); // Türkiye saati
      gun = d.slice(0, 10); saat = d.slice(11, 16);
    } else {
      saat = saatOku(a.saat) || hata("Saat kaçta hatırlatayım?");
      gun = tarihOku(a.tarih);
      if (!tekrar && brifingAni(gun, saat) * 1000 < Date.now()) { if (a.tarih && gun !== todayISO()) hata("O zaman geçmiş"); gun = gunEkle(gun, 1); }
    }
    const h = { id: yeniId(), metin, tarih: gun, saat, ...(tekrar ? { tekrar } : {}) };
    const adim = diziEkle("jarvis/hatirlatma", h);
    await brifingSirala(true);
    // Üç günden yakınsa bildirimin gerçekten sıraya girdiği görülmeden "tamam" denmez.
    const an = brifingAni(gun, saat) * 1000;
    if (an > Date.now() && an < Date.now() + 69 * 3600000 && !tekrar && !siradaMi(`-${h.id}-`)) { isGeriAl([adim]); hata("Hatırlatmayı kuramadım, internetini kontrol edip tekrar söyle"); }
    return { metin: `⏰ ${tekrar ? TEKRAR[tekrar] : gunSozu(gun)} ${saat}: ${metin}`, geri: [adim] };
  } },
  hatirlatma_sil: { tarif: `{"is":"hatirlatma_sil","metin":"Zeynep'i ara"}`, yap(a) {
    const h = bul(state.jarvis.hatirlatma || [], a.metin, x => x.metin, "hatırlatma");
    state.jarvis.hatirlatma = state.jarvis.hatirlatma.filter(x => x.id !== h.id);
    brifingSirala(true).catch(() => {});
    return { metin: `⏰ Hatırlatma silindi: ${h.metin}`, geri: [{ t: "koy", yol: "jarvis/hatirlatma", id: h.id, kayit: h }] };
  } },
  uyari_ayar: { tarif: `{"is":"uyari_ayar","tur":"${Object.keys(UYARI_TUR).join("|")}","acik":false}  (kendiliğinden gelen bir uyarı türünü susturur ya da açar)`, yap(a) {
    if (!Object.hasOwn(UYARI_TUR, String(a.tur))) hata("Hangi uyarı olduğunu anlayamadım");
    const eski = state.jarvis.uyariKapali, acik = a.acik === true;
    state.jarvis.uyariKapali = { ...(eski || {}), [a.tur]: !acik };
    brifingSirala(true).catch(() => {});
    return { metin: `${UYARI_TUR[a.tur]} uyarısı ${acik ? "açıldı" : "susturuldu"}`, geri: [{ t: "deger", yol: "jarvis", k: "uyariKapali", ...(eski ? { eski } : { yok: true }) }] };
  } },
  rutin_ekle: { tarif: `{"is":"rutin_ekle","ad":"Pazar sabahı","yapilacak":"rutin söylenince yapılacakların açık tarifi"}  (aynı ad varsa değiştirir)`, yap(a) {
    const ad = yazi(a.ad, 40) || hata("Rutinin adı ne olsun?"), yap = yazi(a.yapilacak, 500) || hata("Bu rutinde ne yapayım?"), eski = state.jarvis.rutinler, l = rutinler();
    if (l.length >= 20 && !l.some(r => sade(r.ad) === sade(ad))) hata("20 rutin var, önce birini sil");
    state.jarvis.rutinler = [...l.filter(r => sade(r.ad) !== sade(ad)), { id: yeniId(), ad, yap }];
    return { metin: `⚡ Rutin hazır: ${ad}`, geri: [{ t: "deger", yol: "jarvis", k: "rutinler", ...(eski ? { eski } : { yok: true }) }] };
  } },
  rutin_sil: { tarif: `{"is":"rutin_sil","ad":"Pazar sabahı"}`, yap(a) {
    const eski = state.jarvis.rutinler, r = bul(rutinler(), a.ad, x => x.ad, "rutin");
    state.jarvis.rutinler = rutinler().filter(x => x !== r);
    return { metin: `⚡ Rutin silindi: ${r.ad}`, geri: [{ t: "deger", yol: "jarvis", k: "rutinler", ...(eski ? { eski } : { yok: true }) }] };
  } },
  uzmana_sor: { tarif: () => `{"is":"uzmana_sor","uzman":"koc|mia|bob|dj","soru":"uzmana iletilecek tam soru"}  (${Object.entries(UZMAN).map(([k, u]) => `${k}: ${u().alan}`).join("; ")})`, async yap(a) {
    if (!Object.hasOwn(UZMAN, String(a.uzman))) hata("Hangi uzmana soracağımı anlayamadım");
    return { uzman: await uzmanaSor(a.uzman, yazi(a.soru, 400) || hata("Uzmana ne soracağımı anlayamadım")) };
  } },
  hatirla: { tarif: `{"is":"hatirla","metin":"kişi hakkında kalıcı, kısa bilgi"}`, yap(a) {
    const metin = yazi(a.metin, 200) || hata("Neyi hatırlayacağımı anlayamadım"), l = Array.isArray(state.jarvis.notlar) ? state.jarvis.notlar : [];
    if (l.some(n => sade(n.metin) === sade(metin))) return { metin: `🧠 Zaten aklımda: ${metin}` };
    if (l.length >= 80) hata("Hafızam dolu (80 not), önce birkaçını sil");
    return { metin: `🧠 Aklımda: ${metin}`, geri: [diziEkle("jarvis/notlar", { id: yeniId(), metin })] };
  } },
  unut: { tarif: `{"is":"unut","metin":"hafızadaki notun metni"}`, yap(a) {
    const n = bul(state.jarvis.notlar || [], a.metin, x => x.metin, "hafıza notu");
    state.jarvis.notlar = state.jarvis.notlar.filter(x => x.id !== n.id);
    return { metin: `🧠 Unuttum: ${n.metin}`, geri: [{ t: "koy", yol: "jarvis/notlar", id: n.id, kayit: n }] };
  } }
};

export const isTarifi = (k) => { const t = ISLER[k]?.tarif; return `- ${typeof t === "function" ? t() : t}`; };
export const isTarifleri = () => Object.values(ISLER).filter(i => !i.sakli).map(i => `- ${typeof i.tarif === "function" ? i.tarif() : i.tarif}`).join("\n");

// ---- yetki: her alan için "yap" (kendin yap), "sor" (önce sor), "karisma" ----
export const ALAN = {
  liste: { ad: "🛒 Liste ve görevler", isler: ["alisveris_ekle", "alisveris_alindi", "alisveris_sil", "gorev_ekle", "ozel_gorev_ekle", "gorev_bitti", "gorev_tasi", "gorev_sil", "fikir_ekle", "not_ekle", "defter_yaz", "tekrarlayan_is", "proje_kur", "proje_adim", "proje_sil"] },
  ajanda: { ad: "📅 Randevu, etkinlik, kişiler", isler: ["randevu_ekle", "randevu_sonuc", "plan_ekle", "etkinlik_bul", "etkinlik_izle", "sanatci_takip", "etkinlik_ekle", "etkinlik_tasi", "etkinlik_sil", "toplu_tasi", "eksik_tamamla", "ozel_gun_ekle", "valiz_ekle", "kisi_not", "kisi_unut"] },
  beslenme: { ad: "🍽️ Beslenme", isler: ["yemek_ekle", "yemek_porsiyon", "yemek_sil", "su_ekle", "yemek_plani", "tarif_kaydet"] },
  spor: { ad: "🏋️ Spor, uyku, kilo", isler: ["spor_kaydet", "uyku_kaydet", "kilo_kaydet"] },
  saglik: { ad: "🩺 İlaç dolabı", isler: ["ilac_ekle"] },
  eglence: { ad: "🎬 Film, oyun, kitap, mekan, bitki", isler: ["oyun_durum", "oyun_takip", "ps_ekledim", "film_ekle", "film_listesi", "kitap_ekle", "mekan_ekle", "bitki_sulandi", "dunya_yemek"] },
  para: { ad: "💳 Para", isler: ["harcama_ekle", "fatura_odendi"], ilk: "sor" },
  satin: { ad: "🛍️ Satın alma ve eşyalar", isler: ["satinal_ekle", "satinal_aldim", "esya_ekle", "fiyat_izle"] },
  es: { ad: "💬 Eşine yazma", isler: ["esine_yaz", "esine_sor"] },
  hatirlatma: { ad: "⏰ Hatırlatmalar", isler: ["hatirlat", "hatirlatma_sil"] },
  gezi: { ad: "✈️ Gezi planlama", isler: ["gezi_kur"] },
  ozel: { ad: "🎁 Sürpriz ve hediye defteri", isler: ["surpriz_ekle", "surpriz_not", "surpriz_adim", "surpriz_sil", "hediye_ekle", "hediye_durum", "hediye_sil"] },
  ayar: { ad: "⚙️ Ayar, rutin, hedef, unutma", isler: ["duzen_ayar", "uyari_ayar", "karakter_ayar", "rutin_ekle", "rutin_sil", "sahne_kur", "hedef_koy", "hedef_ilerle", "hedef_sil", "unut"] },
  cihaz: { ad: "🏠 Ev cihazları", isler: ["cihaz"], ilk: "sor", kilitli: true } // Kendi başına cihaz çalıştırmaz.
};
export const YETKI = { yap: "Kendin yap", sor: "Önce sor", karisma: "Karışma" };
export function yetkiOku(k) {
  const v = state.jarvis?.yetki?.[k], a = ALAN[k];
  return YETKI[v] && !(a.kilitli && v === "yap") ? v : a.ilk || "yap";
}
const isAlani = (is) => Object.keys(ALAN).find(k => ALAN[k].isler.includes(is));
const IS_ADI = { etkinlik_bul: "🎟️ Gişeye bak", etkinlik_izle: "🔔 Bileti izle", sanatci_takip: "🎤 Peşine düş", oyun_durum: "🎮 Oyun", oyun_takip: "🎮 Oyunu izle", ps_ekledim: "🎁 PS Plus oyunları eklendi", film_listesi: "🎬 Filmleri listeye", toplu_tasi: "📆 Topluca taşı", eksik_tamamla: "📍 Bilgisini tamamla", esine_sor: "❓ Eşine sor", dil_ekle: "🗝️ Sözlüğünüze", is_birak: "🔎 Araştır", gezi_kur: "✈️ Gezi kur", valiz_ekle: "🧳 Valize", defter_yaz: "📓 Deftere yaz", satinal_ekle: "🛍️ Vitrine koy", satinal_aldim: "🛍️ Aldım", esya_ekle: "🏠 Eşya", fiyat_izle: "🛍️ Vitrine koy", kart_kopyala: "📋 Kopyala", gun_degisti: "☀️ Günü yeniden diz", duzen_ayar: "☀️ Günlük düzen", karakter_ayar: "🎭 Karakter", tarif_kaydet: "📒 Tarif defterine", randevu_ekle: "📅 Randevu", randevu_sonuc: "📝 Randevu sonucu", proje_kur: "🏗️ Proje", proje_adim: "🏗️ Projeye ekle", proje_sil: "🗑️ Projeyi sil", tekrarlayan_is: "🔁 Tekrarla", kisi_not: "👤 Kişi", kisi_unut: "👤 Unut", harcama_ekle: "💳 Harcama", fatura_odendi: "💡 Ödendi", esine_yaz: "💬 Eşine yaz", gorev_ekle: "✅ Görev", gorev_tasi: "📆 Taşı", gorev_sil: "🗑️ Görevi sil", gorev_bitti: "✅ Bitti", alisveris_ekle: "🛒 Al", plan_ekle: "🗓️ Plan", etkinlik_ekle: "📅 Etkinlik", etkinlik_tasi: "📅 Değiştir", etkinlik_sil: "🗑️ Etkinliği sil", hatirlat: "⏰ Hatırlat", yemek_ekle: "🍽️ Öğün", yemek_plani: "🍲 Haftanın yemek planını hazırla", su_ekle: "💧 Su", kilo_kaydet: "⚖️ Kilo", uyku_kaydet: "😴 Uyku", spor_kaydet: "🏋️ Spor", ilac_ekle: "💊 İlaç dolabı" };
const AJANDA_EKLE = ["plan_ekle", "randevu_ekle", "etkinlik_ekle"];
// Güvence: kişi "her pazar" dedi, model tekrarı yazmadıysa söz esas alınır. Cümlede birden çok ajanda kaydı varsa tahmin edilmez.
export function tekrarTamamla(l, soz) {
  const a = l.filter(x => AJANDA_EKLE.includes(x?.is));
  if (a.length !== 1 || (a[0].tekrar && a[0].gunler?.length)) return l;
  const t = sozdenTekrar(soz);
  return t && (!a[0].tekrar || (a[0].tekrar === t.tekrar && t.gunler.length)) && !(a[0].aralikAy > 0) ? l.map(x => (x === a[0] ? { ...x, ...t, gunler: t.gunler.length ? t.gunler : x.gunler } : x)) : l;
}
export function isSozu(a) {
  if (a.is === "deney_baslat") return `🧪 Dene: ${DENEY[a.deney]?.ad || a.deney}`;
  if (a.is === "film_listesi") return `${IS_ADI.film_listesi}: ${(Array.isArray(a.filmler) ? a.filmler : []).map(x => yazi(x?.ad || x, 50)).join(", ")}`;
  if (a.is === "defter_yaz") return `📓 Deftere yaz: ${(Array.isArray(a.kayitlar) ? a.kayitlar : []).map(k => yazi(k?.metin, 70)).join("; ")}`;
  if (a.is === "toplu_tasi") return `${IS_ADI.toplu_tasi}: ${(() => { try { return gunSozu(tarihOku(a.tarih)); } catch { return ""; } })()}${sayi(a.dakika) ? `, ${sayi(a.dakika)} dakika` : ""}${a.gune ? `, yeni gün ${yazi(a.gune, 12)}` : ""}`;
  const ne = yazi(a.metin || a.soru || a.istek || a.soz || a.baslik || a.ad || a.yer || a.tur || (Array.isArray(a.urunler) ? a.urunler.map(u => u?.ad || u).join(", ") : a.urunler) || "", 120);
  let ne_zaman = "";
  try { if (a.tarih) ne_zaman = gunSozu(tarihOku(a.tarih)); } catch { ne_zaman = yazi(a.tarih, 12); }
  let tekrar = "";
  if (AJANDA_EKLE.includes(a.is) || a.is === "etkinlik_tasi") try { tekrar = kuralSozu(kuralOku(a)); } catch {}
  const ek = [tekrar || ne_zaman, saatOku(a.saat), AJANDA_EKLE.includes(a.is) && sayi(a.sure) ? `${sayi(a.sure)} dk` : "", a.baslik || a.tur ? yazi(a.yer, 60) : "", sayi(a.tutar) ? `${sayi(a.tutar).toLocaleString("tr-TR")} ₺` : "", sayi(a.ml) ? `${a.ml} ml` : "", sayi(a.kg) ? `${a.kg} kg` : "", kime(a.kime) === "İkimiz" ? "" : kime(a.kime)].filter(Boolean).join(", ");
  if (Array.isArray(a.adimlar)) {
    let l = [];
    try { l = adimOku(a.adimlar); } catch (e) { return `${IS_ADI[a.is]}: ${ne} (${e.message})`; }
    return `${IS_ADI[a.is]}: ${ne}\n${l.map(x => `• ${gunSozu(x.tarih)}: ${x.metin}${x.kime === "İkimiz" ? "" : ` (${x.kime})`}`).join("\n")}`;
  }
  return `${IS_ADI[a.is] || a.is.replace(/_/g, " ")}${ne ? `: ${ne}` : ""}${ek ? ` (${ek})` : ""}`;
}

// ---- günlük: jarvis.gunluk [{ id, ts, metin, geri?, geriAlindi? }], en yenisi başta ----
function gunlugeYaz(k) {
  const l = Array.isArray(state.jarvis.gunluk) ? state.jarvis.gunluk : [];
  // Geri alma bilgisi son 40 işte durur, kayıt şişmesin.
  state.jarvis.gunluk = [k, ...l].slice(0, 150).map((x, i) => { if (i < 40 || !x.geri) return x; const { geri, ...kalan } = x; return kalan; });
}
// "Neden yaptın?": kişinin kendi sözü ve modelin kısa gerekçesi işle birlikte saklanır.
const nedenYaz = (a, soz) => ({ ...(yazi(a.neden, 80) ? { neden: yazi(a.neden, 80) } : {}), ...(yazi(soz) ? { soz: yazi(soz, 140) } : {}) });
export const gunlukBul = (id) => (state.jarvis?.gunluk || []).find(x => x.id === id);

// İşleri sırayla yapar. Biri olmazsa diğerleri sürer; her birinin gerçek sonucu döner.
// onayli: kişi tek tek onayladı. hepsiSor: plan taslağı, hiçbir iş onaysız yapılmaz.
export async function isleriYap(liste, { onayli = false, hepsiSor = false, gizli = false, soz = "", kapi = false } = {}) {
  const sonuc = [], onaylar = [], uzmanlar = [], kararlar = [];
  // Sürpriz konuşması: eşin göreceği yere kendiliğinden bir şey yazılmaz, bildirim metni de içeriği söylemez.
  const l = tekrarTamamla((Array.isArray(liste) ? liste : []).slice(0, 25), soz), sir = gizli || l.some(a => String(a?.is).startsWith("surpriz_") || (String(a?.is).startsWith("hediye_") && hediyeGizliMi(a.ad || hediyeler().find(h => sade(h.metin).includes(sade(a.metin)))?.kim)));
  for (let a of l) {
    const is = Object.hasOwn(ISLER, String(a?.is)) ? ISLER[a.is] : null, id = `i${yeniId()}`;
    if (!is) { istekYaz(yazi(`${a?.is || "?"} ${a?.metin || a?.ad || ""}`)); sonuc.push({ id, ok: false, metin: "Bu işi henüz yapamıyorum" }); continue; }
    if (!kapi && a._gitti) { const { _gitti, ...kalan } = a; a = kalan; } // yalnız kapı "bildirimi gitti" diyebilir
    const alan = isAlani(a.is), yetki = alan ? yetkiOku(alan) : "yap";
    if (yetki === "karisma") { sonuc.push({ id, ok: false, metin: `${ALAN[alan].ad}: karışmamamı istemiştin` }); continue; }
    if (sir && !onayli && ["esine_yaz", "esine_sor", "is_birak", "haber_bekle", "uzmana_sor"].includes(a.is)) { sonuc.push({ id, ok: false, metin: "Sürpriz ortaya çıkmasın diye bunu yapmadım" }); continue; }
    if (sir && a.is === "hatirlat") {
      if (!state.config.webBildirim && state.partnerNtfy && state.partnerNtfy === state.config.ntfyTopic) { sonuc.push({ id, ok: false, metin: "İkinizin bildirim kanalı aynı, sürprizi ele verirdi. Hatırlatma kurmadım" }); continue; }
      a = { ...a, metin: "JARVIS'e bak, seni bekleyen bir işin var" };
    } else if (sir && !onayli && a.is !== "cihaz" && !GIZLI_GUVENLI.includes(a.is)) { onaylar.push({ id, label: `${isSozu(a)}\n⚠️ Bunu ${profileDisplayName(partnerProfileId())} de görür`, istek: JSON.stringify(a), executed: false }); continue; }
    if (!onayli && a.is !== "cihaz" && a.is !== "uzmana_sor" && !is.sessiz && (hepsiSor || is.sorarak || yetki === "sor")) { onaylar.push({ id, label: isSozu(a), istek: JSON.stringify(a), executed: false }); continue; }
    try {
      const r = await is.yap(a);
      if (r.onay) { onaylar.push({ id, ...r.onay, executed: false }); continue; }
      if (r.karar) { kararlar.push(r.karar); continue; }
      if (r.uzman) { uzmanlar.push(r.uzman); continue; }
      if (r.geri?.length) kaydet(Boolean(is.ortak));
      sonuc.push({ id, ok: true, metin: r.metin, ...(r.kaynak?.length ? { kaynak: r.kaynak } : {}) });
      if (r.oneri) onaylar.push({ id: `${id}o`, label: isSozu(r.oneri), istek: JSON.stringify(r.oneri), executed: false });
      if (!is.sessiz) gunlugeYaz({ id, ts: Date.now(), metin: sir ? "🤫 Sürprizle ilgili bir iş" : r.metin, ...(r.geri?.length ? { geri: r.geri } : {}), ...(sir ? {} : nedenYaz(a, soz)) });
    } catch (e) {
      sonuc.push({ id, ok: false, metin: e?.message || "Yapılamadı" });
    }
  }
  return { sonuc, onaylar, uzmanlar, kararlar, gizli: sir };
}
