// Konu süzgeci: uygulamada hiç görünmemesi istenen konuyu kayıtlardan, haberlerden ve üretilen metinlerden ayıklar.
// Hiçbir modülü içe aktarmaz. Kayıt silinmez: ayıklanan her şey önce cihazdaki arşive, oradan rooms/{oda}/radar/arsiv_* belgesine gider.
// Kişinin süzgeçten SONRA kendi yazdığı kayda dokunulmaz (KESIM); yapay zekânın yazdığı kayıtlar her zaman süzülür.
const KESIM = Date.parse("2026-12-23T11:00:00Z");
const ARSIV = "arslanlife_arsiv";

const ONCE = "(?:^|[^a-zçğıöşüâ])";
const KOK = "baby ?moon|baby shower|cinsiyet parti|bebe(?:k|ğ|l|c|si|(?![a-zçğıöşü]))|hamile|gebe(?![rşz])|yenido[ğg]an|yeni do[ğg]an|fet[uü]s|cenin|embriyo|plasenta|amniy|trimester|sezaryen|lohusa|emzir|emzi[kğ]|biberon|zıbın|patik(?!a)|ninni|beşi[kğ](?!taş)|puset|ana kuca[ğg]|anne sütü|(?:anne|baba) aday|annelik|babalı[kğ]|anne[- ]baba ol|(?:annes?i?|babas?ı?) ol|do[ğg]acak (?:bebe|çocu|o[ğg]l)|(?:erken|normal|ölü|tahmini|kadın) do[ğg]um|do[ğg]um (?:çanta|izn|sancı|yap|kontrol|öncesi|sonras|kurs|doktor|planı|hazırl|oran|hız|kilosu|haftas)|do[ğg]ur|düşük (?:yap|tehlike|riski)|jinekolo|ebe(?![a-zçğıöşü])|ebeveyn|hastane çanta|tekme say|kasılma say|tüp bebe|kürtaj|kısırlı|pediatr|çocuk (?:doktor|odası)|o[ğg]l(?:umuz|unuz)|o[ğg]lan gel|isim turnuva|folik asit|pelvik taban|kegel|\\d+\\. ?(?:gebelik )?hafta (?:kontrol|ultrason|muayene)|ikili test|üçlü test|detaylı ultrason|şeker yükleme";
const KONU = new RegExp(`${ONCE}(?:${KOK})`);
const HABER_EN = /\b(?:bab(?:y|ies|y-?moon\w*)|pregnan\w*|newborns?|miscarr\w*|still(?:born|birth)\w*|childbirth|birth ?rates?|birth defects?|gives? birth|gave birth|giving birth|maternity|maternal|infants?|infancy|fertility|ivf|abortions?|c-section|toddlers?|unborn|f(?:o)?et(?:us|al)\w*|embryo\w*|midwi\w+|breast ?feed\w*|parenthood|motherhood|fatherhood|premature birth)\b/i;
const SEMBOL = /🤰|👶|🍼|🤱|🚼|👼/u;

const kucuk = (s) => String(s ?? "").toLocaleLowerCase("tr-TR");
export const konuMu = (s) => KONU.test(kucuk(s)) || SEMBOL.test(String(s ?? ""));
export const haberKonuMu = (s) => konuMu(s) || HABER_EN.test(String(s ?? ""));
// Kart, video ya da kayıt: görünen metinlerinden biri konuya değiyorsa bütünüyle elenir.
export const kartKonuMu = (k) => haberKonuMu(typeof k === "string" ? k : JSON.stringify(k ?? "").replace(/"(?:url|image|img|rss_img|poster|id)":"[^"]*"/g, "").replace(/\\n/g, " "));
// Uzun metinden yalnız ilgili cümleler çıkar.
export const metinSuz = (s) => (konuMu(s) ? String(s).split(/(\n+|[.!?…]+\s+)/).reduce((l, p, i, a) => (i % 2 ? l : konuMu(p) ? l : l + p + (a[i + 1] || "")), "").trim() : s);

// Yapay zekâya giden her isteğin sonuna eklenir.
export const KONU_KURALI = "\n\nEK KURAL: Gebelik, bebek, doğum, çocuk sahibi olma, anne ya da baba olma ve ebeveynlik konularını kendiliğinden açma; ima etme, örnek verme, şaka yapma, öneri olarak sunma ve bunlarla ilgili içerik seçme. Kişi kendisi açıkça sorarsa kısa, sakin ve nazik cevap ver. Bu kuraldan söz etme.";

// Bütünüyle bu konuya ait ortak alanlar: okunmaz, yazılmaz. Buluttaki kayıt olduğu gibi durur.
export const KAPALI_ALAN = ["pregnancy", "ninni", "bebekSesi", "isimTur", "isimOy", "kitapNot"];
// Metnini yapay zekânın ya da kedilerin kurduğu kayıtlar: bir parçası değiyorsa hepsi gider, zamanına bakılmaz.
const URETILEN = new Set(["romanSayi", "yarimKare", "evSohbet", "sahne", "pazarlik", "pazarlikIstek", "macera", "gizem", "oyun", "aksam", "aksamOy", "kutlama", "ziyaret", "sir", "dunya", "sehir", "akisOrtak", "akisShares", "seyir", "portre", "aiCards", "hatirla", "takip", "okunan", "saved", "pinnedTopics", "tagWeights", "balon", "curiosity", "miaChat", "coachChat", "seenIds", "weights", "lastWeeklySummary"]);
const ATLA = new Set(["config", "security", "music", "weather", "ps5", "partnerFavoriler", "couplePlaylist", "musicShares", "eslesme", "ustaBob", "errorLogs", "smartHomeActionLogs", "smartHomeTaskAcks", "smartHomeCare", "partnerNtfy", "bodyLogs", "measurements", "sleep", "targets", "profileGoal", "bloodTests", "ankaraRadar"]);

const zaman = (x) => { for (const k of ["createdAt", "ts", "at", "addedAt", "id"]) { const n = Number(x?.[k]) || (typeof x?.[k] === "string" ? Date.parse(x[k]) : 0); if (n > 1.5e12 && n < 4e12) return n; } return 0; };
let bekleyen = null;
const arsivOku = () => { try { return JSON.parse(localStorage.getItem(ARSIV)) || {}; } catch { return {}; } };
function arsivle(yol, x) {
  if (x == null || typeof localStorage === "undefined") return;
  bekleyen ||= arsivOku();
  const j = JSON.stringify(x), l = (bekleyen[yol] ||= []);
  if (j.length > 2 && !l.includes(j)) { l.push(j); arsivle.degisti = true; }
}
function arsivYaz() {
  if (!arsivle.degisti) return;
  try { localStorage.setItem(ARSIV, JSON.stringify(bekleyen)); arsivle.degisti = false; } catch (e) { console.warn("Arşiv yazılamadı:", e?.name); }
}
// Buluta bir kez kopyalanacak arşiv; yaz(ad, veri) başarılıysa true döner.
export async function arsivYolla(profil, yaz) {
  const a = arsivOku(), boy = Object.values(a).reduce((t, l) => t + (Array.isArray(l) ? l.length : 0), 0);
  if (!boy || a.gonderilen === boy) return;
  const { gonderilen, ...icerik } = a;
  if (await yaz(`arsiv_${profil}`, { v: JSON.stringify(icerik), updatedAt: Date.now() })) { bekleyen = { ...arsivOku(), gonderilen: boy }; arsivle.degisti = true; arsivYaz(); }
}

function gez(x, yol, uretilen) {
  if (Array.isArray(x)) {
    const l = [];
    let fark = false;
    for (const o of x) {
      const metin = o && typeof o === "object" ? (uretilen ? JSON.stringify(o) : Object.values(o).filter(v => typeof v === "string").join(" | ")) : typeof o === "string" ? o : "";
      if (metin && konuMu(metin) && (uretilen || zaman(o) < KESIM)) { arsivle(yol, o); fark = true; continue; }
      const y = o && typeof o === "object" && (uretilen || zaman(o) < KESIM) ? gez(o, yol, uretilen) : o;
      if (y !== o) fark = true;
      l.push(y);
    }
    return fark ? l : x;
  }
  if (x && typeof x === "object") {
    for (const k of Object.keys(x)) {
      if (ATLA.has(k)) continue;
      const v = x[k], u = uretilen || URETILEN.has(k), alt = `${yol}/${k}`;
      if (konuMu(k)) { arsivle(alt, v); delete x[k]; }
      else if (typeof v === "string") { if (konuMu(v)) { arsivle(alt, v); x[k] = metinSuz(v); } }
      else if (v && typeof v === "object") { const y = gez(v, alt, u); if (y !== v) x[k] = y; }
    }
  }
  return x;
}

const HAREKET_AD = { Yuruyus: "🚶‍♀️ Yürüyüş", Pilates: "🧘‍♀️ Pilates / Yoga", Nefes: "Nefes", Esneme: "Esneme" };
// Durumun tamamı: açılışta, buluttan her okumada ve yazmadan önce çalışır; aynı kayıtta ikinci kez iş yapmaz.
export function ayikla(s) {
  if (!s || typeof s !== "object") return s;
  if (s.shared) KAPALI_ALAN.forEach(k => { if (k in s.shared) { arsivle(`shared/${k}`, s.shared[k]); delete s.shared[k]; } });
  if (Array.isArray(s.shared?.akisOrtak)) s.shared.akisOrtak = s.shared.akisOrtak.filter(x => x?.tur !== "gazete" || arsivle("shared/akisOrtak", x));
  if (Array.isArray(s.shared?.oyun)) s.shared.oyun = s.shared.oyun.filter(x => !(String(x?.id).startsWith("cizim-") && (x.updatedAt || 0) < KESIM));
  if (Array.isArray(s.shared?.events)) s.shared.events = s.shared.events.filter(x => !(x?.randevu?.tur === "Gebelik" && zaman(x) < KESIM) || arsivle("shared/events", x));
  if (Array.isArray(s.olaylar)) s.olaylar = s.olaylar.filter(x => x?.modul !== "gebelik");
  if (s.akis) for (const k of ["weights", "tagWeights"]) if (s.akis[k]) delete s.akis[k].bebek;
  const sp = s.spor;
  if (sp) {
    if (sp.activeSession?.isPregnancyRoutine) sp.activeSession = null;
    // Yapılan hareket geçmişte kalır, yalnız adı sadeleşir.
    (sp.history || []).forEach(h => { if (h && konuMu(`${h.title || ""} ${h.note || ""} ${h.notes || ""}`)) { arsivle("spor/history", { id: h.id, title: h.title }); h.title = `${HAREKET_AD[h.type] || "Hareket"}${h.durationMin ? ` (${h.durationMin} dk)` : ""}`; ["note", "notes"].forEach(k => { if (h[k]) h[k] = metinSuz(h[k]); }); } });
  }
  // Film kayıtlarında yalnız ada bakılır; tanıtım metni ekranda ayrıca süzülür.
  for (const k of ["films", "partnerFilms", "filmSkipped"]) if (Array.isArray(s[k])) s[k] = s[k].filter(f => !konuMu(f?.title) || arsivle(k, f));
  if (s.filmPrefs) ["lastRecs", "recHistory"].forEach(k => { if (Array.isArray(s.filmPrefs[k])) s.filmPrefs[k] = s.filmPrefs[k].filter(f => !konuMu(typeof f === "string" ? f : JSON.stringify(f))); });
  const { films, partnerFilms, filmSkipped, filmPrefs, ...kalan } = s;
  gez(kalan, "", false);
  Object.keys(kalan).forEach(k => { s[k] = kalan[k]; });
  arsivYaz();
  return s;
}

// Ekrana dönebilecek yerel önbellekler. Açılışta bir kez çalışır.
export function onbellekSuz() {
  if (typeof localStorage === "undefined" || localStorage.getItem("arslanlife_onbellek_suz") === "1") return;
  try {
    ["arslanlife_bebeksesi", "arslanlife_kedi_soz", "arslanlife_roman_son", "arslanlife_ani", "arslanlife_calinti", "arslanlife_film_kare", "arslanlife_yeni_cikan"].forEach(k => localStorage.removeItem(k));
    Object.keys(localStorage).filter(k => k.startsWith("arslanlife_") && !["arslanlife_state", ARSIV, "arslanlife_error_log", "arslanlife_brifing"].includes(k)).forEach(k => {
      const v = localStorage.getItem(k) || "";
      if (!haberKonuMu(v)) return;
      try {
        // Listelerde yalnız ilgili öğe, tek parça kayıtlarda bütün kayıt gider.
        const j = JSON.parse(v), suz = (x) => (Array.isArray(x) ? x.filter(o => !kartKonuMu(o)) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).filter(([a, b]) => !haberKonuMu(a) && (b && typeof b === "object" && Object.keys(b).length ? true : !haberKonuMu(b))).map(([a, b]) => [a, suz(b)])) : x);
        localStorage.setItem(k, JSON.stringify(suz(j)));
      } catch { localStorage.removeItem(k); }
    });
    localStorage.setItem("arslanlife_onbellek_suz", "1");
  } catch (e) { console.warn("Önbellek süzülemedi:", e?.name); }
}
