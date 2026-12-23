// Müzik ekranının kendiliğinden çalışan kısmı: açılıştaki hazır liste, favori grupları,
// DJ ile konuşma, haftalık liste ve bebeğin ninnisi. Zevk hafızası dj.js, liste üretimi muzik.js içindedir.
import { state, saveLocal, escapeHtml, todayISO, profileDisplayName } from "./state.js?v=8.43.0";
import { pushPersonalToCloud, pushSharedToCloud, profilHazir } from "./firebase.js?v=8.43.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.43.0";
import { showToast } from "./ui.js?v=8.43.0";
import { getProfileGoal } from "./beslenme.js?v=8.43.0";
import { addDaysISO } from "./antrenor.js?v=8.43.0";
import { zevk, zevkIstemi, engelliMi } from "./dj.js?v=8.43.0";
import { unutulanHtml } from "./kayit.js?v=8.43.0";
import { OZ_ISTEM, ozOku, tadimdanGelenler, tadimCalindi, surprizYonu } from "./tanima.js?v=8.43.0";
import { ozelRuhlar, ozelRuh, ozelKullanildi, gecisTanim, gecisAyar, ruhCipler, yolHtml, yolOzet } from "./yolculuk.js?v=8.43.0";
import {
  renderMuzik, sarkiAnahtar, sarkiDogrula, listeKuruluyor, kurulumNotu, listeAc, listeAktar, secMuzik, generateMusicRecommendations, antrenmanPlani, calmaDurumu
} from "./muzik.js?v=8.43.0";

export const metin = (v, n) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);
export const satir = (t) => `${t.artist} - ${t.title}`;
export const bekle = (ms) => new Promise(r => setTimeout(r, ms));
export const adaylar = (l) => (Array.isArray(l) ? l : []).filter(t => t && t.title && t.artist).map(t => ({ ...t, title: metin(t.title, 90), artist: metin(t.artist, 70), genre: metin(t.genre, 40), reason: metin(t.reason, 90) }));
export const enerjiOku = (v) => Math.max(1, Math.min(5, Math.round(Number(v)) || 3));
// Teknik hata metni kullanıcıya çıkmaz; kendi yazdığımız ve Gemini'nin Türkçe açıklamaları kalır.
export const hataSozu = (e, sade) => { const m = String(e?.message || ""); return m === "NO_KEY" ? "Ayarlar'dan Gemini anahtarı eklenmeli." : !m || /HTTP|fetch|JSON|abort|undefined|null|load failed/i.test(m) ? sade : m; };

// ================= FAVORİ GRUPLARI =================
// Her favoriye bir kez enerji (1-5), tür grubu ve özellikleri yazılır: t.enerji, t.grup, t.oz, t.bpm, t.yil.
export const GRUPLAR = {
  Pop: "🎤", "Dans / Elektronik": "🎛️", "Rock / Metal": "🎸", "Rap / R&B": "🔥", "Epik / Folk": "⚔️", "Akustik / Caz": "🎻", Diğer: "🎵"
};
const TUR_KURAL = [
  [/metal|rock|punk|grunge/, "Rock / Metal"], [/rap|hip.?hop|r&b|trap|soul|drill/, "Rap / R&B"], [/viking|nordic|folk|epic|soundtrack|world|halk/, "Epik / Folk"],
  [/dance|house|electro|edm|techno|trance|disco|phonk|synth/, "Dans / Elektronik"], [/acoustic|akustik|jazz|caz|blues|classical|klasik|piano|ambient/, "Akustik / Caz"], [/pop/, "Pop"]
];
const turdenGrup = (g) => TUR_KURAL.find(([r]) => r.test(String(g || "").toLowerCase()))?.[1] || "Diğer";
export const grupOku = (t) => (GRUPLAR[t.grup] ? t.grup : turdenGrup(t.genre));
let taniCalisiyor = false;

export async function favoriTani() {
  if (taniCalisiyor || !state.config.geminiKey || !profilHazir() || navigator.onLine === false) return;
  taniCalisiyor = true;
  let yazilan = 0;
  try {
    for (let tur = 0; tur < 5; tur++) {
      // Önerilmeyenler de tanınır: neyi sevmediği özelliklerden anlaşılır.
      const hepsi = () => [...(state.music?.favorites || []), ...(state.music?.disliked || [])];
      const l = hepsi().filter(t => t.title && (!t.enerji || t.yil === undefined)).slice(0, 25);
      if (!l.length) break;
      const ham = await callGemini([{ text: `Şarkıları tanı. e = enerji: 1 çok sakin, 3 orta, 5 çok hareketli. g = grup, şunlardan biri: ${Object.keys(GRUPLAR).join(", ")}. bpm ve yil (çıkış yılı): bilmiyorsan 0 yaz, uydurma. ${OZ_ISTEM}
${l.map((t, i) => `${i}. ${satir(t)}${t.genre ? ` (${t.genre})` : ""}`).join("\n")}
SADECE şu JSON'u dön: {"s":[{"i":0,"e":3,"g":"Pop","bpm":0,"yil":0,"oz":[]}]}` }], true, { preferLite: true, fast: true, maxOutputTokens: 3600, temperature: 0.1 });
      const cevap = new Map((extractJsonObject(ham)?.s || []).filter(x => x && typeof x === "object").map(x => [Number(x.i), x]));
      if (!cevap.size) break;
      l.forEach((eski, i) => {
        const t = hepsi().find(x => x.id === eski.id && x.title === eski.title), c = cevap.get(i) || {};
        if (!t) return;
        // Cevapta atlanan şarkı orta enerjiyle yazılır, her açılışta yeniden sorulmasın.
        t.enerji = t.enerji || enerjiOku(c.e);
        t.grup = t.grup || (GRUPLAR[c.g] ? c.g : turdenGrup(t.genre));
        t.bpm = c.bpm >= 40 && c.bpm <= 220 ? Math.round(c.bpm) : 0;
        t.yil = c.yil >= 1900 && c.yil <= new Date().getFullYear() ? Math.round(c.yil) : 0;
        if (!t.oz?.length) t.oz = ozOku(c.oz);
        yazilan++;
      });
      saveLocal();
    }
  } catch (e) {
    console.warn("Favori grupları:", e);
  } finally {
    taniCalisiyor = false;
    if (yazilan) { pushPersonalToCloud(); renderMuzik(); }
  }
}

const SUZGEC = { "🔥 Hareketli": (t) => t.enerji >= 4, "🌙 Sakin": (t) => t.enerji && t.enerji <= 2 };
export function favoriSuzgecleri(favs) {
  const l = [
    ...Object.entries(SUZGEC).map(([k, f]) => ({ k, ad: k, n: favs.filter(f).length })),
    ...Object.entries(GRUPLAR).map(([k, ikon]) => ({ k, ad: `${ikon} ${k}`, n: favs.filter(t => grupOku(t) === k).length }))
  ].filter(x => x.n);
  return l.length > 1 ? l : [];
}
export const favoriUyar = (t, k) => (SUZGEC[k] ? Boolean(SUZGEC[k](t)) : grupOku(t) === k);

// ================= AÇILIŞTAKİ HAZIR LİSTE =================
const ENERJI = { Antrenman: [4, 5], Enerjik: [4, 5], Yolculuk: [3, 5], Odaklanma: [1, 3], Sakin: [1, 2], Akşam: [2, 3] };
export function enerjiUyar(t, mood) {
  if (!t.enerji) return t.mood === mood;
  const [a, b] = mood === "Antrenman" && getProfileGoal().pregnant ? [2, 4] : ENERJI[mood] || [1, 5];
  return t.enerji >= a && t.enerji <= b;
}

// Ruh hali: kişi tek dokunuşla seçer, seçimi saat dilimine göre öğrenilir.
export const RUH = {
  hareketli: { ikon: "⚡", ad: "Hareketli", mood: "Enerjik", enerji: [4, 5], tarif: "uyandıran, neşeli, enerjisi yüksek; 115-135 BPM" },
  viking: { ikon: "⚔️", ad: "Viking", mood: "Yolculuk", enerji: [2, 5], kisi: "alperen", grup: "Epik / Folk", dil: "İskandinav dilleri ve İngilizce; Türkçe koyma. Bir sanatçıdan en çok 2.", tarif: "epik İskandinav: savaş davulları, boğaz şarkısı, dark Nordic folk, Viking metal, destansı koro (SKÁLD, Heilung, Wardruna, Danheim çizgisi); güç ve yol hissi versin" },
  ritim: { ikon: "🚶", kisi: "zeynep", ad: "Rahat ritim", mood: "Yolculuk", enerji: [2, 4], tarif: "yürüyüş temposunda, kafa sallatan rahat groove: reggae, funk, soul, indie pop; 85-110 BPM, ne uyutan ne yoran" },
  sakin: { ikon: "🌙", ad: "Sakin", mood: "Sakin", enerji: [1, 2], tarif: "yumuşak, sıcak, dingin; 60-90 BPM, kasvetsiz" },
  odak: { ikon: "🎯", ad: "Odak", mood: "Odaklanma", enerji: [1, 3], tarif: "çalışırken dikkat dağıtmayan, sözsüz ya da az sözlü, akışta tutan" },
  tempolu: { ikon: "🔥", ad: "Tempolu", mood: "Antrenman", enerji: [4, 5], tarif: "ağırlık antrenmanı için güçlü vuruşlu, 125-165 BPM; dinleyicinin hareketli favorilerine tarzca yakın" }
};
// Ekranda görünmeyen havuzlar: hızlı tadım ve listelere karışan sürpriz.
const GIZLI = {
  tadim: { ad: "Hızlı tadım", enerji: [1, 5], sesli: true, tarif: "tek bir ruh hali değil: zevkini ölçecek karışık bir deste",
    kural: () => `Desteyi şöyle böl ve karıştır: 12 şarkı zevkine yakın ama yeni, 11 şarkı komşu sahnelerden, 7 şarkı zevkinin dışından (bunlara "surpriz":true yaz). Birbirine benzeyenleri art arda koyma; vokal, çalgı, tempo ve dil çeşitli olsun ki neyi sevdiği anlaşılsın. Şarkının ilk 30 saniyesi değil en bilinen yeri çalacak, nakaratı güçlü olanları seç.` },
  surpriz: { ad: "Sürpriz", enerji: [1, 5], tarif: "zevkinin DIŞINDAN ama kendi alanında çok iyi, kapıdan içeri çeken şarkılar",
    kural: () => { const { acik, kapali } = surprizYonu(); return `Aşağıdaki zevk bilgisini tersinden kullan: sevdiği türleri ve sanatçıları YAZMA. Her şarkı farklı bir tür ya da ülkeden olsun, enerjileri 1'den 5'e dağılsın.${acik.length ? ` Daha önce tutan sürprizler: ${acik.join(", ")}. Bir kısmı bunların komşusu olsun.` : ""}${kapali.length ? ` Tutmayan türler, yazma: ${kapali.join(", ")}.` : ""}`; } }
};
export const ruhTanim = (k) => RUH[k] || ozelRuh(k) || gecisTanim(k) || GIZLI[k] || null;
const secilebilir = (k) => ruhlar().includes(k) || Boolean(gecisTanim(k));
export const ruhlar = () => [...Object.keys(RUH), ...ozelRuhlar().map(x => x.id)].filter(k => ozelRuh(k) || ((k !== "tempolu" || !getProfileGoal().pregnant) && (!RUH[k].kisi || RUH[k].kisi === (state.config.profile || "alperen"))));
// Favori bu ruh haline uyuyor mu? Viking gibi türe bağlı olanlarda enerji değil tür belirler.
export const ruhaUyar = (t, k) => { const r = ruhTanim(k); return r.grup ? grupOku(t) === r.grup : t.enerji ? t.enerji >= r.enerji[0] && t.enerji <= r.enerji[1] : t.mood === r.mood; };

// Saat ve günün programına göre neredeyiz; ruh = ilk öneri, öğrenilen seçim onun yerine geçer.
export function simdiNe(d = new Date()) {
  const h = d.getHours() + d.getMinutes() / 60, haftaSonu = [0, 6].includes(d.getDay()), ara = state.config.profile === "zeynep" ? "ritim" : "sakin";
  if (state.spor.activeSession) return { k: "spor", ikon: "🏋️", ad: "Antrenman", ruh: "tempolu" };
  if (h < 5 || h >= 23) return { k: "gece", ikon: "🌙", ad: "Gece", ruh: "sakin" };
  if (haftaSonu && h < 17) return h < 11 ? { k: "haftasonu_sabah", ikon: "☕", ad: "Hafta sonu sabahı", ruh: ara } : { k: "haftasonu", ikon: "🌤️", ad: "Hafta sonu", ruh: "hareketli" };
  if (h < 9.5) return state.config.profile !== "zeynep" && h >= 7.5 ? { k: "yol", ikon: "🚗", ad: "İşe giderken", ruh: "hareketli" } : { k: "sabah", ikon: "☀️", ad: "Güne başlarken", ruh: "hareketli" };
  if (h < 17) return { k: "is", ikon: "💻", ad: "Çalışırken", ruh: "odak" };
  if (h < 21) {
    const p = antrenmanPlani();
    if (!p.gebe && p.ad !== "Antrenman" && !state.spor.history.some(x => x.date === todayISO())) return { k: "spor", ikon: "🏋️", ad: `Spor: ${p.ad}`, ruh: "tempolu" };
    if (h < 19) return { k: "donus", ikon: "🚗", ad: "Eve dönüş", ruh: "hareketli" };
  }
  return { k: "aksam", ikon: "🍷", ad: "Akşam", ruh: ara };
}

// music.ruh: { say: {dilim: {ruh: puan}}, not: {ruh: {iyi, kotu}}, son }
function ruhKayit() {
  if (!state.music.ruh || typeof state.music.ruh !== "object") state.music.ruh = {};
  const r = state.music.ruh;
  if (!r.say) r.say = {};
  if (!r.not) r.not = {};
  return r;
}
let secili = null; // { dilim, ruh }: bu açılışta elle seçilen
export function ruhSimdi(an = simdiNe()) {
  if (secili?.dilim === an.k && secilebilir(secili.ruh)) return secili.ruh;
  const enCok = Object.entries(ruhKayit().say[an.k] || {}).filter(([k]) => secilebilir(k)).sort((a, b) => b[1] - a[1])[0];
  const ruh = enCok && enCok[1] >= 1.5 ? enCok[0] : an.ruh;
  return secilebilir(ruh) ? ruh : "hareketli";
}
export function ruhSec(k) {
  if (!secilebilir(k)) return;
  secili = { dilim: simdiNe().k, ruh: k };
  renderMuzik();
  havuzDoldur(k);
}
// Son seçimler ağır basar: her başlatmada eski puanlar biraz söner.
function ruhOgren(dilim, ruh) {
  const r = ruhKayit(), s = { ...(r.say[dilim] || {}) };
  Object.keys(s).forEach(k => { s[k] = Math.round(s[k] * 85) / 100; });
  s[ruh] = (s[ruh] || 0) + 1;
  r.say[dilim] = s;
}

// Silinen ruh halinin izleri gider; dönen işlev geri alır. yalnizHavuz: tarif değişti, öğrenilenler kalır.
export function ruhUnut(k, yalnizHavuz = false) {
  const r = ruhKayit(), eskiSay = JSON.parse(JSON.stringify(r.say)), eskiNot = r.not[k], eskiHavuz = havuz()[k];
  delete havuz()[k];
  havuzYaz();
  if (!yalnizHavuz) {
    Object.values(r.say).forEach(s => Object.keys(s).filter(x => x.split("-").includes(k)).forEach(x => { delete s[x]; }));
    delete r.not[k];
  }
  return () => { r.say = eskiSay; if (eskiNot) r.not[k] = eskiNot; if (eskiHavuz) { havuz()[k] = eskiHavuz; havuzYaz(); } };
}

// ================= YENİ ŞARKI HAVUZU =================
// Her ruh hali için önceden doğrulanmış, kişinin duymadığı şarkılar. Yeniden üretilebildiği için yalnız telefonda durur.
const karma = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export const iz = (t) => karma(sarkiAnahtar(t)).toString(36);
const HAVUZ = "arslanlife_muzik_havuz";
const HAVUZ_AZ = 16;
let havuzBellek = null;
function havuz() {
  const kisi = state.config.profile || "alperen";
  if (havuzBellek?.kisi !== kisi) {
    let l = {};
    try { l = JSON.parse(localStorage.getItem(`${HAVUZ}_${kisi}`) || "{}") || {}; } catch {}
    havuzBellek = { kisi, l };
  }
  return havuzBellek.l;
}
function havuzYaz() { try { localStorage.setItem(`${HAVUZ}_${havuzBellek.kisi}`, JSON.stringify(havuzBellek.l)); } catch {} }

// Favori, kitaplık, önerilmeyen ve daha önce listesine girmiş şarkılar "yeni" sayılmaz.
export function bilinenler() {
  const m = state.music;
  return new Set([...m.favorites, ...m.disliked, ...(m.haftalik?.sarkilar || []), ...m.history.flatMap(h => h.tracks || []), ...(m.kayit?.l || []).map(x => ({ title: x.t, artist: x.a }))].map(iz).concat(m.duyulan || []));
}
// muzik.js doğrulamasında kullanılan açık anahtarlar (duyulan izleri kısaltılmış olduğundan burada yoktur).
export const bilinenAnahtarlar = () => [...state.music.favorites, ...state.music.history.flatMap(h => h.tracks || []), ...(state.music.kayit?.l || []).map(x => ({ title: x.t, artist: x.a }))].map(sarkiAnahtar);
export function duyulduYaz(l) {
  state.music.duyulan = [...new Set([...l.map(iz), ...(state.music.duyulan || [])])].slice(0, 1200);
}
export function havuzYeni(ruh) {
  const b = bilinenler();
  return (havuz()[ruh] || []).filter(t => !b.has(iz(t)) && !engelliMi(t));
}

let dolan = "", havuzHata = "", hataRuh = "", bekleyen = ""; // bekleyen: başka havuz dolarken istenen
export const havuzDurumu = (k) => ({ doluyor: dolan === k || bekleyen === k, hata: hataRuh === k ? havuzHata : "" });
export async function havuzDoldur(ruh, zorla = false) {
  const tanim = ruhTanim(ruh);
  if (!tanim) return;
  if (!state.config.geminiKey || !profilHazir() || navigator.onLine === false) {
    [hataRuh, havuzHata] = [ruh, !state.config.geminiKey ? "Ayarlar'dan Gemini anahtarı eklenmeli." : navigator.onLine === false ? "İnternet yok, bağlanınca tekrar dene." : "Bilgilerin yükleniyor, birazdan tekrar dene."];
    return;
  }
  if (dolan) { if (dolan !== ruh) bekleyen = ruh; return; }
  const eldeki = havuzYeni(ruh);
  if (eldeki.length >= HAVUZ_AZ && !zorla) return;
  dolan = ruh;
  if (bekleyen === ruh) bekleyen = "";
  havuzHata = hataRuh = "";
  renderMuzik();
  const kisi = state.config.profile;
  try {
    const m = state.music, not = ruhKayit().not[ruh] || {}, b = bilinenler();
    const ornek = GIZLI[ruh] ? [] : m.favorites.filter(t => ruhaUyar(t, ruh)).slice(0, 12), akis = tanim.akis;
    const ham = await callGemini([{ text: `Sen DJ YK'sın. Dinleyicinin DAHA ÖNCE DUYMADIĞI 30 şarkı bul. ${GIZLI[ruh] ? "Konu" : "Ruh hali"}: ${tanim.ad} (${tanim.tarif}).${tanim.soz ? ` Dinleyicinin kendi sözü: "${tanim.soz}".` : ""}
${akis ? `Liste bir yoldur. Başı: ${akis.bas}. Sonu: ${akis.son}. Her şarkıya yer yaz: 0 yolun başı, 100 sonu. 30 şarkıyı 0-100 arasına eşit dağıt; tempo ve enerji sıçramadan değişsin.` : ""}${tanim.kural ? tanim.kural() : ""}
Amaç yeni şeyler keşfettirmek: favorilerini geri verme. Zevkini yalnız yön olarak kullan; aynı sahneden, dönemden ya da prodüksiyondan ona yeni gelecek isimlere git. En çok 4 şarkı tanıdığı sanatçılardan olabilir, onlar da az bilinen parçaları.
${tanim.grup ? "Ruh halinin türü, aşağıdaki genel zevkten önce gelir; bu türün dışına çıkma.\n" : ""}${zevkIstemi()}
${ornek.length ? `Bu ruh halindeki favorileri (YAZMA, yön için): ${ornek.map(satir).join(", ")}.` : ""}
${not.iyi?.length ? `Bu ruh halinde beğendiği listelerden: ${not.iyi.slice(0, 12).join(", ")}. Bu yönü sürdür.` : ""}
${not.kotu?.length ? `Bu ruh halinde beğenmediği listelerden: ${not.kotu.slice(0, 12).join(", ")}. Bu yönden uzaklaş.` : ""}
${eldeki.length ? `Bunları yazma: ${eldeki.map(satir).join(", ")}.` : ""}
${getProfileGoal().pregnant ? "Dinleyici hamile: sert ve agresif şarkı koyma." : ""}
${tanim.dil || "Türkçe ve yabancı karışık. Her sanatçıdan en çok 1."} Yalnız Apple Music Türkiye'de gerçekten olan şarkılar. enerji 1-5. ${OZ_ISTEM}
SADECE şu JSON'u dön: {"tracks":[{"title":"","artist":"","genre":"","enerji":3,"oz":[]${akis ? ',"yer":0' : ""}${ruh === "tadim" ? ',"surpriz":false' : ""}}]}` }], true, { preferLite: true, fast: true, maxOutputTokens: 4600, temperature: 0.95 });
    const aday = adaylar(extractJsonObject(ham)?.tracks).filter(t => !b.has(iz(t)));
    // Katalog adı düzeltebilir; şarkı kendi adayına reason'da taşınan sırayla bağlanır.
    const { accepted } = await sarkiDogrula(aday.map((t, i) => ({ ...t, reason: String(i) })), 20, undefined, { sesli: tanim.sesli });
    if (state.config.profile !== kisi || !ruhTanim(ruh)) return;
    const var_ = new Set([...b, ...eldeki.map(iz)]);
    const gelen = accepted.filter(t => !var_.has(iz(t)) && var_.add(iz(t))).map(t => {
      const { mood: _m, reason: _r, ...k } = t, a = aday[Number(t.reason)] || {};
      const surpriz = ruh === "surpriz" || (ruh === "tadim" && a.surpriz === true);
      return { ...k, enerji: enerjiOku(a.enerji), oz: ozOku(a.oz), reason: surpriz ? "🎲 Sürpriz" : "🧭 Yeni", ...(surpriz ? { surpriz } : {}), ...(akis ? { yer: Math.max(0, Math.min(100, Number(a.yer) || 0)) } : {}) };
    });
    if (!gelen.length) throw new Error("Yeni şarkı bulunamadı, birazdan tekrar dene.");
    havuz()[ruh] = [...eldeki.filter(t => !gecilen.has(iz(t))), ...gelen, ...eldeki.filter(t => gecilen.has(iz(t)))].slice(0, 45);
    havuzYaz();
  } catch (e) {
    [hataRuh, havuzHata] = [ruh, hataSozu(e, "Şu an yeni şarkı alamadım, birazdan tekrar dene.")];
    console.warn("Şarkı havuzu:", e);
  } finally {
    dolan = "";
    renderMuzik();
    // Beklerken başka ruh hali seçildiyse sıra onda.
    const sonra = bekleyen || (secili && secili.ruh !== ruh && !havuzYeni(secili.ruh).length ? secili.ruh : "");
    bekleyen = "";
    if (sonra && sonra !== ruh) havuzDoldur(sonra, sonra === "tadim");
  }
}
// Müzik açılınca: önce şu anki ruh hali, sonra bu saatte en çok seçilen diğerleri hazırlanır (açılış başına en çok 2 ruh hali).
export async function havuzHazirla() {
  const an = simdiNe(), ilk = ruhSimdi(an), say = ruhKayit().say[an.k] || {};
  const sira = [ilk, ...ruhlar().filter(k => k !== ilk).sort((a, b) => (say[b] || 0) - (say[a] || 0))].filter(k => havuzYeni(k).length < HAVUZ_AZ).slice(0, 2);
  await sirayla(sira);
}
// Sürpriz ve tadım destesi az tüketilir: haftalık listeden sonra, yalnız azalınca hazırlanır.
export const havuzEk = () => sirayla(["surpriz", "tadim"].filter(k => havuzYeni(k).length < 10));
async function sirayla(sira) {
  for (const k of sira) {
    while (listeKuruluyor()) await bekle(2000);
    await havuzDoldur(k);
    await bekle(4000);
  }
}

// ================= AÇILIŞ LİSTESİ =================
const LISTE = 15;
const YENILIK = { yeni: { ad: "🧭 Çoğu yeni", bildik: 2 }, denge: { ad: "⚖️ Yarı yarıya", bildik: 7 }, bildik: { ad: "⭐ Bildiklerim", bildik: 12 } };
export const yenilikSimdi = () => (YENILIK[state.music.yenilik] ? state.music.yenilik : "yeni");
export function yenilikDegistir() {
  const k = Object.keys(YENILIK);
  state.music.yenilik = k[(k.indexOf(yenilikSimdi()) + 1) % k.length];
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
}
let kaydir = 0;
const gecilen = new Set();
export function hazirListe(an = simdiNe(), ruh = ruhSimdi(an)) {
  const m = state.music;
  if (an.k === "spor" && ruh === "tempolu" && m.antrenmanGunu === todayISO() && m.lastRecs.some(t => t.bolum)) return m.lastRecs;
  if (ruhTanim(ruh).akis) return akisListe(ruh);
  const havuzdan = havuzYeni(ruh), azBildik = yenilikSimdi() !== "bildik";
  const tadim = tadimdanGelenler().filter(t => ruhaUyar(t, ruh)).slice(0, 4).map(t => ({ ...t, tadimdan: true, reason: "💘 Tadımdan" })), tadimK = new Set(tadim.map(sarkiAnahtar));
  const fav = m.favorites.filter(t => ruhaUyar(t, ruh) && !engelliMi(t) && !tadimK.has(sarkiAnahtar(t)))
    .map(t => [karma(`${todayISO()}${ruh}${kaydir}${sarkiAnahtar(t)}`), t]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
  // Sporda sevdiği tempoya yakın kalmak ister, orada iki tanıdık fazla girer.
  let bildik = YENILIK[yenilikSimdi()].bildik + (ruh === "tempolu" && yenilikSimdi() === "yeni" ? 2 : 0);
  // Yeni şarkı alınamıyorsa (anahtar yok, çevrimdışı) boş ekran yerine favoriler.
  if (!havuzdan.length && (!state.config.geminiKey || navigator.onLine === false || havuzHata)) bildik = LISTE;
  // Her listede tarzının dışından tek şarkı; ruh halinin enerjisini bozmaz.
  const [ea, eb] = ruhTanim(ruh).enerji, sur = azBildik && havuzdan.length ? havuzYeni("surpriz").filter(t => t.enerji >= ea && t.enerji <= eb).sort((x, y) => gecilen.has(iz(x)) - gecilen.has(iz(y))).slice(0, 1) : [];
  const nFav = Math.min(bildik, fav.length), nYeni = Math.min(LISTE - nFav - tadim.length - sur.length, havuzdan.length);
  if (nYeni + nFav < 6 || (nYeni < 4 && bildik < LISTE && yenilikSimdi() !== "bildik")) return [];
  // "Başka şarkılar" ile geçilenler ancak başka yeni kalmayınca geri gelir.
  const l = [...havuzdan.filter(t => !gecilen.has(iz(t))), ...havuzdan.filter(t => gecilen.has(iz(t)))].slice(0, nYeni);
  // Tanıdıklar aralara dağılır, liste yeni bir şarkıyla açılır.
  fav.slice(0, nFav).forEach((t, i) => l.splice(Math.min(l.length, Math.round((i + 1) * LISTE / (nFav + 1))), 0, t));
  tadim.forEach((t, i) => l.splice(Math.min(l.length, 1 + i * 3), 0, t));
  sur.forEach(t => l.splice(Math.min(l.length, 8), 0, t));
  return l;
}
// Geçiş listesi: şarkılar yoldaki yerine göre dizilir, uzunluğu yolun süresi belirler.
const SARKI_DK = 3.6;
function akisListe(ruh) {
  const { eb, es } = ruhTanim(ruh).akis, n = Math.max(6, Math.round(gecisAyar().dk / SARKI_DK));
  const taze = havuzYeni(ruh), once = taze.filter(t => !gecilen.has(iz(t)));
  const nFav = Math.round(n * YENILIK[yenilikSimdi()].bildik / LISTE);
  // Favorinin yeri enerjisinden çıkar; iki uç aynı enerjideyse ortaya düşer.
  const fav = state.music.favorites.filter(t => t.enerji && t.enerji >= Math.min(eb, es) - 0.5 && t.enerji <= Math.max(eb, es) + 0.5 && !engelliMi(t))
    .map(t => ({ ...t, yer: eb === es ? 50 : Math.max(0, Math.min(100, (t.enerji - eb) / (es - eb) * 100)) }))
    .sort((x, y) => karma(todayISO() + kaydir + x.id) - karma(todayISO() + kaydir + y.id)).slice(0, nFav);
  const l = (once.length >= n - fav.length ? once : [...once, ...taze.filter(t => gecilen.has(iz(t)))]).slice().sort((x, y) => x.yer - y.yer);
  if (l.length + fav.length < 6) return [];
  const al = Math.min(l.length, n - fav.length);
  const secim = Array.from({ length: al }, (_, i) => l[al === 1 ? 0 : Math.round(i * (l.length - 1) / (al - 1))]);
  return [...secim, ...fav].sort((x, y) => x.yer - y.yer);
}
// Listeyi geçmişe yazar, şarkılarını duyuldu sayar ve Apple Music'e yollar.
export function calBaslat(ad, l, mood = "Yolculuk") {
  if (!l.length) return;
  gecmiseYaz(ad, l, mood);
  duyulduYaz(l);
  tadimCalindi(l);
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
  listeAktar(ad, l);
}
// Sabah çalan şarkıyı sonra bulabilsin diye. Gün boyu listeler kişisel belgeyi şişirmesin: ilk 40 şarkı.
function gecmiseYaz(ad, l, mood) {
  state.music.history = [{ id: `pl_${Date.now()}`, title: ad, mood, style: "", createdAt: new Date().toISOString(), tracks: l.slice(0, 40) }, ...state.music.history].slice(0, 10);
}
export function hazirDegistir() {
  const ruh = ruhSimdi();
  hazirListe().forEach(t => gecilen.add(iz(t)));
  kaydir++;
  renderMuzik();
  if (havuzYeni(ruh).filter(t => !gecilen.has(iz(t))).length < (ruhTanim(ruh).akis ? 18 : LISTE)) havuzDoldur(ruh, true);
}
export function hazirBaslat(aktar) {
  const an = simdiNe(), ruh = ruhSimdi(an), l = hazirListe(an, ruh);
  if (!l.length) { havuzDoldur(ruh); return; }
  const mood = ruhTanim(ruh).mood;
  const hazirSpor = l === state.music.lastRecs;
  const ad = hazirSpor ? state.music.lastPlaylistTitle : `${ruhTanim(ruh).ikon} ${ruhTanim(ruh).ad} • ${new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}`;
  const fav = new Set(state.music.favorites.map(sarkiAnahtar)), yeniler = l.filter(t => !fav.has(sarkiAnahtar(t)));
  if (!hazirSpor) listeAc(ad, l);
  if (!aktar) return;
  ruhOgren(an.k, ruh);
  ruhKayit().son = { ts: Date.now(), ruh, yer: an.ad, sarkilar: yeniler.slice(0, 12).map(satir) };
  if (!hazirSpor) {
    gecmiseYaz(ad, l, mood);
    duyulduYaz(yeniler);
    tadimCalindi(l);
    ozelKullanildi(ruh);
    kaydir = 0;
  }
  saveLocal();
  pushPersonalToCloud();
  listeAktar(ad, l);
}
export function hazirKur() {
  if (listeKuruluyor()) return;
  secMuzik("Antrenman");
  generateMusicRecommendations();
}

// Başlatılan listeden bir süre sonra tek soru sorulur; cevap o ruh halinin sonraki şarkılarını yönlendirir.
function sorulacak() {
  const s = ruhKayit().son;
  return s && !s.cevap && ruhTanim(s.ruh) && s.sarkilar?.length && Date.now() - s.ts > 15 * 60000 && Date.now() - s.ts < 36 * 3600000 ? s : null;
}
export function ruhCevap(iyi) {
  const s = sorulacak(), r = ruhKayit();
  if (!s) return;
  const n = r.not[s.ruh] || { iyi: [], kotu: [] }, k = iyi ? "iyi" : "kotu";
  r.not[s.ruh] = { ...n, [k]: [...new Set([...s.sarkilar, ...(n[k] || [])])].slice(0, 30) };
  s.cevap = iyi ? "iyi" : "kotu";
  if (!iyi) { havuz()[s.ruh] = []; havuzYaz(); } // aynı yönde seçilmiş şarkılar da gitsin
  saveLocal();
  pushPersonalToCloud();
  showToast(iyi ? "👍 Bu yönde devam ediyorum." : "👎 Yön değiştiriyorum, yeni şarkılar arıyorum.", { type: "success" });
  renderMuzik();
  if (!iyi) havuzDoldur(s.ruh);
}

export function hazirHtml() {
  const an = simdiNe(), ruh = ruhSimdi(an), l = hazirListe(an, ruh), h = haftalikGuncel(), s = sorulacak();
  const fav = new Set(state.music.favorites.map(sarkiAnahtar));
  const yeni = l.filter(t => t.tadimdan || !fav.has(sarkiAnahtar(t))).length, surpriz = l.some(t => t.surpriz && !t.tadimdan && !fav.has(sarkiAnahtar(t))), doluyor = dolan === ruh;
  const kapak = l.map(t => t.artwork).filter(Boolean).slice(0, 4);
  return `${s ? `<div class="card" style="padding:10px 14px;"><div class="row" style="gap:8px;"><div style="flex:1;font-size:13px;">${escapeHtml(ruhTanim(s.ruh).ikon)} ${escapeHtml(s.yer)} çalan liste nasıldı?</div>
      <button class="btn btn-sm btn-ghost" onclick="ruhCevap(true)">👍</button><button class="btn btn-sm btn-ghost" onclick="ruhCevap(false)">👎</button></div></div>` : ""}
  <div class="card" style="background:linear-gradient(135deg,rgba(236,72,153,0.16),rgba(139,92,246,0.16));border-color:rgba(236,72,153,0.3);">
    <div class="row" style="margin-bottom:10px;"><div style="font-weight:800;font-size:16px;">${an.ikon} ${escapeHtml(an.ad)}</div>
      <button class="btn btn-xs btn-ghost" onclick="yenilikDegistir()" title="Yeni ve bildik şarkı oranı">${YENILIK[yenilikSimdi()].ad}</button></div>
    ${ruhCipler(ruh)}
    ${l.length ? `<div style="display:flex;gap:12px;align-items:center;">
      ${kapak.length === 4 ? `<div style="width:54px;height:54px;border-radius:12px;overflow:hidden;flex-shrink:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;">${kapak.map(u => `<img src="${escapeHtml(u)}" style="width:100%;height:100%;object-fit:cover;" />`).join("")}</div>` : ""}
      <div style="flex:1;min-width:0;"><div style="font-weight:600;font-size:13px;">${yeni ? `${yeni} yeni` : ""}${yeni && l.length - yeni ? ", " : ""}${l.length - yeni ? `${l.length - yeni} bildik` : ""} şarkı${surpriz ? " • 🎲 1 sürpriz" : ""}</div>
        <div class="muted" style="font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml([...new Set(l.map(t => t.artist))].slice(0, 4).join(", "))}</div></div></div>` : ""}
    ${listeKuruluyor() ? `<button class="btn btn-music" style="margin-top:12px;" disabled>${escapeHtml(kurulumNotu())}</button>`
    : l.length ? `<button class="btn btn-music" style="margin-top:12px;font-size:16px;" onclick="hazirBaslat(true)">▶️ Başlat</button>
      <div style="display:flex;gap:8px;margin-top:8px;">
        <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="hazirBaslat(false)">📃 Listeyi gör</button>
        ${an.k === "spor" && ruh === "tempolu" ? `<button class="btn btn-sm btn-ghost" style="flex:1;" onclick="hazirKur()">🏋️ Programa göre kur</button>`
          : `<button class="btn btn-sm btn-ghost" style="flex:1;" onclick="hazirDegistir()">🔄 Başka şarkılar</button>`}
      </div>${doluyor ? `<div class="muted" style="font-size:11.5px;margin-top:6px;">🧭 Arkadan yeni şarkılar ekleniyor...</div>` : ""}`
    : `<button class="btn btn-music" style="font-size:15px;" onclick="havuzDoldur('${ruh}')" ${dolan ? "disabled" : ""}>${doluyor ? "🧭 Sana yeni şarkılar arıyorum..." : dolan ? "⏳ Birazdan sıra bunda..." : "🧭 Yeni şarkılar bul"}</button>
      ${havuzHata && !dolan && hataRuh === ruh ? `<div style="font-size:12px;color:#fda4af;margin-top:6px;">⚠️ ${escapeHtml(havuzHata)}</div>` : ""}`}
    ${h ? `<div onclick="haftalikAc()" class="row" style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.1);cursor:pointer;">
      <div style="font-size:13px;font-weight:600;">📅 Haftanın ${h.sarkilar.length} şarkısı hazır</div><span class="muted" style="font-size:12px;">Aç ›</span></div>` : ""}
    ${unutulanHtml()}
  </div>
  <div class="grid-2" style="gap:8px;margin-bottom:12px;">
    <button class="btn btn-ghost" style="padding:12px 8px;line-height:1.3;flex-direction:column;gap:2px;" onclick="tadimAc()">👆 Hızlı tadım<span class="muted" style="font-size:11px;font-weight:500;">10 şarkı, 2 dakika</span></button>
    <button class="btn btn-ghost" style="padding:12px 8px;line-height:1.3;flex-direction:column;gap:2px;" onclick="yolAc()">🧭 Yolculuk<span class="muted" style="font-size:11px;font-weight:500;">${escapeHtml(yolOzet())}</span></button></div>
  ${yolHtml()}`;
}

// ================= DJ İLE KONUŞMA =================
let sozBusy = false, sozCevap = "";
export async function djSoyle(istek = "") {
  const el = document.getElementById("djSoz"), soz = metin(istek || el?.value, 300);
  const liste = state.music.lastRecs;
  if (!soz || sozBusy || listeKuruluyor() || !liste.length) return;
  if (!state.config.geminiKey) { showToast("Ayarlar'dan Gemini anahtarı eklenmeli.", { type: "error" }); return; }
  sozBusy = true;
  sozCevap = "";
  renderMuzik();
  try {
    const bolumlu = liste.some(t => t.bolum);
    const ham = await callGemini([{ text: `Sen DJ YK'sın. "${state.music.lastPlaylistTitle}" listesini dinleyicinin isteğine göre DÜZELT, baştan kurma. İsteğin dokunmadığı şarkılar kalsın.
Liste:
${liste.map((t, i) => `${i}. ${satir(t)}${t.genre ? ` (${t.genre})` : ""}${t.bolum ? ` [${t.bolum}]` : ""}`).join("\n")}
Dinleyicinin isteği: "${soz}"
${zevkIstemi()}
Kurallar:
- cikar: çıkacak şarkıların sıra numaraları.
- ekleAdet: kaç yeni şarkı girecek. Kullanıcı sayı söylemediyse çıkardığın kadar.
- ekle: ekleAdet'in iki katı aday (bazıları katalogda bulunamayabilir). Yalnız Apple Music Türkiye'de gerçekten olan şarkılar, listedekileri tekrar yazma.${bolumlu ? " Her adaya bolum yaz: isinma, agir ya da sakin." : ""}
- sira: kullanıcı sıralamayı değiştirmek isterse kalan şarkıların yeni sırası, istemezse boş.
- kural: kullanıcı "bir daha", "hep", "asla" gibi kalıcı bir istek söylediyse tek kısa cümle, yoksa boş.
- cevap: ne yaptığını söyleyen en çok 15 kelimelik Türkçe cümle.
SADECE şu JSON'u dön: {"cikar":[0],"ekleAdet":0,"ekle":[{"title":"","artist":"","genre":"","reason":""${bolumlu ? ',"bolum":"agir"' : ""}}],"sira":[],"kural":"","cevap":""}` }], true, { fast: true, maxOutputTokens: 2200, temperature: 0.6 });
    const c = extractJsonObject(ham);
    if (!c) throw new Error("DJ'in cevabı okunamadı, tekrar dene.");
    // Beklerken liste değiştiyse eski sıra numaraları yanlış şarkıya denk gelir.
    if (state.music.lastRecs.map(t => t.id).join() !== liste.map(t => t.id).join()) throw new Error("Liste bu arada değişti, tekrar söyle.");
    const cikar = new Set((c.cikar || []).map(Number).filter(i => liste[i]));
    const var_ = new Set(liste.map(sarkiAnahtar));
    const aday = adaylar(c.ekle).filter(t => !var_.has(sarkiAnahtar(t)));
    const adet = Math.max(0, Math.min(15, Math.round(Number(c.ekleAdet)) || 0));
    let yeni = [];
    if (adet && aday.length) {
      const { accepted } = await sarkiDogrula(aday, adet);
      yeni = accepted.filter(t => !var_.has(sarkiAnahtar(t)));
    }
    const eski = [...liste], eskiKural = [...zevk().kurallar];
    const sira = [...new Set((c.sira || []).map(Number))].filter(i => liste[i] && !cikar.has(i));
    const kalan = [...sira, ...liste.map((_, i) => i).filter(i => !cikar.has(i) && !sira.includes(i))].map(i => liste[i]);
    let son = [...kalan, ...yeni];
    if (bolumlu) {
      const B = ["isinma", "agir", "sakin"];
      yeni.forEach(t => { const b = aday.find(a => sarkiAnahtar(a) === sarkiAnahtar(t))?.bolum; t.bolum = B.includes(b) ? b : "agir"; });
      son = B.flatMap(b => son.filter(t => (B.includes(t.bolum) ? t.bolum : "agir") === b));
    } else if (yeni.length && !sira.length) {
      // Yeni şarkılar sona yığılmasın, listeye dağılsın.
      son = [...kalan];
      yeni.forEach((t, i) => son.splice(Math.round((i + 1) * (son.length + 1) / (yeni.length + 1)), 0, t));
    }
    if (!son.length) throw new Error("Bu istek listeyi boşaltıyordu, olduğu gibi bıraktım.");
    const kural = metin(c.kural, 120);
    if (kural && !zevk().kurallar.includes(kural)) zevk().kurallar = [kural, ...zevk().kurallar].slice(0, 10);
    listeYaz(son);
    sozCevap = `${metin(c.cevap, 160) || "Listeyi güncelledim."}${adet && yeni.length < adet ? ` (${adet} yerine ${yeni.length} yeni şarkı bulabildim.)` : ""}`;
    if (document.getElementById("djSoz")) document.getElementById("djSoz").value = "";
    showToast(`🎧 ${cikar.size ? `${cikar.size} şarkı çıktı` : ""}${cikar.size && yeni.length ? ", " : ""}${yeni.length ? `${yeni.length} şarkı girdi` : ""}${!cikar.size && !yeni.length ? "Liste güncellendi" : ""}`, {
      duration: 6000, undoLabel: "Geri Al", onUndo: () => { zevk().kurallar = eskiKural; sozCevap = ""; listeYaz(eski); renderMuzik(); }
    });
  } catch (e) {
    sozCevap = `⚠️ ${e.message || "Olmadı, tekrar dene."}`;
  } finally {
    sozBusy = false;
    renderMuzik();
  }
  return sozCevap;
}
function listeYaz(l) {
  state.music.lastRecs = l;
  const h = state.music.history[0];
  if (h && h.title === state.music.lastPlaylistTitle) h.tracks = [...l];
  saveLocal();
  pushPersonalToCloud();
}
export const djSozTemizle = () => { sozCevap = ""; };
export function djSozHtml() {
  return `<div style="margin-bottom:10px;">
    <div style="display:flex;gap:8px;">
      <input id="djSoz" placeholder="DJ'e söyle: 90'lardan iki tane kat" style="margin-bottom:0;flex:1;min-width:0;" onkeydown="if(event.key==='Enter')djSoyle()" ${sozBusy ? "disabled" : ""} />
      <button class="btn btn-sm btn-purple" style="flex-shrink:0;" onclick="djSoyle()" ${sozBusy ? "disabled" : ""}>${sozBusy ? "⏳" : "Söyle"}</button>
    </div>
    ${sozCevap ? `<div style="font-size:12px;color:#c4b5fd;margin-top:6px;">🎛️ ${escapeHtml(sozCevap)}</div>` : ""}
  </div>`;
}
export function djKuralSil(i) {
  zevk().kurallar.splice(i, 1);
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
}

// ================= HAFTALIK LİSTE =================
// music.haftalik: { hafta: pazartesi ISO, sarkilar, tepki: {şarkıAnahtarı: olay} }
const pazartesi = () => { const t = todayISO(); return addDaysISO(t, -((new Date(`${t}T12:00:00`).getDay() + 6) % 7)); };
const haftalikGuncel = () => (state.music.haftalik?.hafta === pazartesi() && state.music.haftalik.sarkilar?.length ? state.music.haftalik : null);
let haftaBusy = false;

export async function haftalikKur() {
  const m = state.music;
  if (haftaBusy || haftalikGuncel() || !state.config.geminiKey || !profilHazir() || navigator.onLine === false) return;
  if ((m.favorites.length + zevk().ornek.length) < 5) return;
  haftaBusy = true;
  try {
    const onceki = m.haftalik, fav = new Set(m.favorites.map(sarkiAnahtar));
    const durum = (t) => (fav.has(sarkiAnahtar(t)) ? "tuttu" : onceki?.tepki?.[sarkiAnahtar(t)]);
    const iyi = (onceki?.sarkilar || []).filter(t => ["tuttu", "dinledi", "dinlediGercek", "benzer", "gonderdi"].includes(durum(t)));
    const kotu = (onceki?.sarkilar || []).filter(t => ["gecti", "gectiGercek", "degistirdi", "istemedi"].includes(durum(t)));
    const var_ = new Set([...m.favorites, ...m.disliked, ...(onceki?.sarkilar || [])].map(sarkiAnahtar));
    const ham = await callGemini([{ text: `Sen DJ YK'sın. Dinleyiciye bu haftanın 20 şarkılık kişisel listesini kuruyorsun. 28 aday ver: yarısı sevdiklerine çok yakın (tur: "yakin"), yarısı aynı ruhta ama muhtemelen hiç duymadığı isimler (tur: "kesif"). İkisini karışık sırala.
${zevkIstemi()}
Son sevdikleri (bunları koyma, zevki anlamak için): ${m.favorites.slice(0, 25).map(satir).join(", ")}.
${iyi.length ? `Geçen haftanın listesinden sevdikleri, bu yönü artır: ${iyi.map(satir).join(", ")}.` : ""}
${kotu.length ? `Geçen haftadan geçtikleri, bu yönden uzak dur: ${kotu.map(satir).join(", ")}.` : ""}
${onceki?.sarkilar?.length ? `Bunları tekrar yazma: ${onceki.sarkilar.map(satir).join(", ")}.` : ""}
${getProfileGoal().pregnant ? "Dinleyici hamile: sert ve agresif şarkı koyma." : ""}
Yalnız Apple Music Türkiye'de gerçekten olan şarkılar. Her sanatçıdan en çok 1. reason en çok 6 kelime. enerji 1-5.
SADECE şu JSON'u dön: {"tracks":[{"title":"","artist":"","genre":"","reason":"","tur":"yakin","enerji":3}]}` }], true, { preferLite: true, fast: true, maxOutputTokens: 3600, temperature: 0.8 });
    const aday = adaylar(extractJsonObject(ham)?.tracks).filter(t => !var_.has(sarkiAnahtar(t)));
    while (listeKuruluyor()) await bekle(2000);
    const { accepted } = await sarkiDogrula(aday, 20);
    const sarkilar = accepted.filter(t => !var_.has(sarkiAnahtar(t))).map(t => {
      const a = aday.find(x => sarkiAnahtar(x) === sarkiAnahtar(t)), { mood: _m, ...k } = t;
      return { ...k, enerji: enerjiOku(a?.enerji), reason: `${a?.tur === "kesif" ? "🧭 Keşif" : "💜 Sana yakın"}${t.reason ? ` • ${t.reason}` : ""}` };
    });
    if (sarkilar.length < 8) return; // katalog cevap vermedi, sonraki açılışta yeniden denenir
    state.music.haftalik = { hafta: pazartesi(), sarkilar, tepki: {} };
    saveLocal();
    pushPersonalToCloud();
    renderMuzik();
  } catch (e) {
    console.warn("Haftalık liste:", e);
  } finally {
    haftaBusy = false;
  }
}
export function haftalikAc() {
  const h = haftalikGuncel();
  if (!h) return;
  listeAc(`📅 Haftanın Listesi (${new Date(`${h.hafta}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })})`, h.sarkilar);
}

// ================= BEBEĞİN NİNNİSİ =================
// shared.ninni: { id, ...şarkı, ekleyen, updatedAt, deleted }. firebase.js mergeById ile birleşir.
const NINNI_EN_COK = 5;
export const ninniListe = () => (Array.isArray(state.shared.ninni) ? state.shared.ninni : []).filter(t => t && !t.deleted && t.title);
export const ninniVar = () => Boolean(state.shared.pregnancy?.startDate) || ninniListe().length > 0;
let oneri = [], ninniBusy = false;
export const ninniOneriListe = () => oneri;

export function ninniEkle(track) {
  if (!track) return;
  const l = ninniListe();
  if (l.some(t => sarkiAnahtar(t) === sarkiAnahtar(track))) { showToast("🌙 Zaten ninni listesinde.", { type: "info" }); return; }
  if (l.length >= NINNI_EN_COK) { showToast(`Bebek az sayıda melodiyi tanır, en çok ${NINNI_EN_COK} şarkı. Önce birini çıkar.`, { type: "info", duration: 4500 }); return; }
  const id = `ninni_${sarkiAnahtar(track)}`;
  const kayit = { id, title: track.title, artist: track.artist, artwork: track.artwork || "", previewUrl: track.previewUrl || "", appleUrl: track.appleUrl || "", durationMs: track.durationMs || 210000, exportQuery: track.exportQuery || satir(track), ekleyen: profileDisplayName(), updatedAt: Date.now(), deleted: false };
  state.shared.ninni = [...(state.shared.ninni || []).filter(t => t.id !== id), kayit];
  oneri = oneri.filter(t => t !== track);
  ninniYaz();
  showToast(`🌙 "${track.title}" ninni listesine eklendi.`, { type: "success" });
}
export const ninniOneriEkle = (i) => ninniEkle(oneri[i]);
export function ninniSil(id) {
  state.shared.ninni = (state.shared.ninni || []).map(t => (t.id === id ? { id, deleted: true, updatedAt: Date.now() } : t));
  ninniYaz();
}
function ninniYaz() { saveLocal(); pushSharedToCloud(); renderMuzik(); }
export async function ninniOner() {
  if (ninniBusy) return;
  if (!state.config.geminiKey) { showToast("Ayarlar'dan Gemini anahtarı eklenmeli.", { type: "error" }); return; }
  ninniBusy = true;
  renderMuzik();
  try {
    const var_ = new Set([...ninniListe(), ...oneri].map(sarkiAnahtar));
    const ham = await callGemini([{ text: `Doğacak bebeklerine her akşam kısık sesle çalacakları melodiyi seçen bir çifte 10 aday öner. Hepsi sade ve tekrar eden melodili, sakin, 60-80 BPM. Yarısı Türkçe ninni ya da yumuşak Türkçe şarkı, yarısı piyano ya da müzik kutusu. Yalnız Apple Music Türkiye'de gerçekten olan kayıtlar.
${var_.size ? `Bunları yazma: ${[...ninniListe(), ...oneri].map(satir).join(", ")}.` : ""}
SADECE şu JSON'u dön: {"tracks":[{"title":"","artist":"","genre":"","reason":"en çok 6 kelime"}]}` }], true, { fast: true, maxOutputTokens: 1200, temperature: 0.8 });
    const { accepted } = await sarkiDogrula(adaylar(extractJsonObject(ham)?.tracks).filter(t => !var_.has(sarkiAnahtar(t))), 5);
    if (!accepted.length) throw new Error("Katalogda uygun ninni bulunamadı, tekrar dene.");
    oneri = accepted;
  } catch (e) {
    showToast(e.message, { type: "error" });
  } finally {
    ninniBusy = false;
    renderMuzik();
  }
}
export const ninniAktar = () => listeAktar("ArslanLife Ninni", ninniListe());

export function ninniHtml() {
  if (!ninniVar()) return "";
  const l = ninniListe();
  const sira = (t, i, mod, dugme) => `<div class="row" style="padding:7px 0;border-top:1px solid rgba(255,255,255,0.07);gap:8px;">
    <button class="btn btn-xs btn-ghost" onclick="playTrackPreview(${i},'${mod}')">${calmaDurumu(mod, i) ? "⏸" : "▶"}</button>
    <div style="flex:1;min-width:0;"><div style="font-weight:600;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.title)}</div>
      <div class="muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.artist)}${t.ekleyen ? ` • ${escapeHtml(t.ekleyen)}` : ""}</div></div>${dugme}</div>`;
  return `<div class="card">
    <div class="row" style="margin-bottom:4px;"><div style="font-weight:700;font-size:14px;">🌙 Bebeğin ninnisi</div>${l.length ? `<button class="btn btn-xs btn-purple" onclick="ninniAktar()">🍎 Aktar</button>` : ""}</div>
    <div class="muted" style="font-size:11.5px;margin-bottom:6px;">3-4 sakin parça seçin, akşamları odada kısık sesle çalın. Kulaklık ya da hoparlör karna konmaz.</div>
    ${l.map((t, i) => sira(t, i, "ninni", `<button class="btn btn-xs btn-ghost" onclick="ninniSil(decodeURIComponent('${encodeURIComponent(t.id).replace(/'/g, "%27")}'))" title="Çıkar">✕</button>`)).join("")}
    ${oneri.length ? `<div class="muted" style="font-size:11.5px;margin-top:8px;">Öneriler</div>${oneri.map((t, i) => sira(t, i, "ninniOneri", `<button class="btn btn-xs btn-amber" onclick="ninniOneriEkle(${i})" title="Ekle">＋</button>`)).join("")}` : ""}
    <button class="btn btn-sm btn-ghost" style="width:100%;margin-top:8px;" onclick="ninniOner()" ${ninniBusy ? "disabled" : ""}>${ninniBusy ? "⏳ Arıyorum..." : "✨ Ninni öner"}</button>
  </div>`;
}
