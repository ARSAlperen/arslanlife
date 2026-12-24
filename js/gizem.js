// Günün gizemi: her gün kısa bir olay. İpuçları iki telefona bölünür, ikiniz konuşmadan çözülmez.
// Bulmaca tarihten hesaplanır (yenisi gizem-bulmaca.js, eskisi aşağıda). Yapay zekâ yalnız hikâyeyi yazar, mantığa karışmaz.
// shared.gizem [{ id: tarih, updatedAt, v: 2, ikon, baslik, olay, kisiler: [10 ad], son }], shared.gizemOy [{ id: "<tarih>-<profil>", updatedAt, secim, joker }]
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=8.87.0";
import { pushSharedToCloud, ortakHazir } from "./firebase.js?v=8.87.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.87.0";
import { panelEkle } from "./panel.js?v=8.87.0";
import { eseBildir } from "./jarvis-beyin.js?v=8.87.0";
import { gunEkle } from "./brifing.js?v=8.87.0";
import { bulmaca2, supheliCiz, YENI_GUN, OZELLIK as OZELLIK2, gunNo, zar } from "./gizem-bulmaca.js?v=8.87.0";

const ben = () => state.config.profile || "alperen";
const es = () => profileDisplayName(partnerProfileId());
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const kisa = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

// ---- eski bulmaca: 23 Aralık 2026 ve öncesinin sonucu değişmesin diye durur ----
const OZELLIK = [
  { ad: "boy", deger: [["uzun boylu", "uzun boyluydu", "uzun boylu değildi"], ["kısa boylu", "kısa boyluydu", "kısa boylu değildi"]] },
  { ad: "el", deger: [["elinde simit", "elinde simit vardı", "elinde simit yoktu"], ["elinde şemsiye", "elinde şemsiye vardı", "elinde şemsiye yoktu"], ["elinde kitap", "elinde kitap vardı", "elinde kitap yoktu"]] },
  { ad: "ayak", deger: [["terlikli", "terlik giyiyordu", "terlik giymiyordu"], ["çizmeli", "çizme giyiyordu", "çizme giymiyordu"], ["kırmızı ayakkabılı", "kırmızı ayakkabı giyiyordu", "kırmızı ayakkabı giymiyordu"]] }
];
const TANIK = ["Kapıcı yemin ediyor:", "Kamera kaydında net görünüyor:", "Komşu teyze pencereden görmüş:", "Yerdeki izden belli:", "Kedi miyavlayarak anlattı:", "Bakkal hatırlıyor:", "Asansör aynasında yakalandı:"];
const HIKAYE = [
  ["🥐", "Kayıp son poğaça", "Mutfakta son peynirli poğaça duruyordu. Işıklar bir saniye söndü, poğaça yok oldu.", ["Kapıcı Rıza", "Falcı Nermin", "Emekli Albay", "Postacı Cevat", "Opera sanatçısı", "Sessiz komşu"], "Poğaçayı “tadına bakıyordum” diye savunuyor, kırıntılar bıyığında."],
  ["🧦", "Tek kalan çoraplar", "Çamaşır makinesinden yedi çorap çıktı, yedisi de tek. Eşleri bir çanta içinde bulundu.", ["Kuklacı Şevki", "Çorap tüccarı", "Üst kattaki gelin", "Masör Haydar", "Falcı Nermin", "Yoga hocası"], "Çoraplardan kedi kuklası yapıyormuş, gösteri cumartesi."],
  ["📺", "Kumandanın esrarı", "Maçın 89. dakikasında kanal değişti ve kumanda buharlaştı.", ["Hakem Orhan", "Dizi tutkunu teyze", "Tamirci Bekir", "Kuzen Tolga", "Antenci Şükrü", "Yan masadaki dede"], "Dizisinin finalini kaçıramazmış, kumanda yastığın içindeymiş."],
  ["🎂", "Pastadaki parmak izi", "Doğum günü pastasında tam ortada tek bir parmak izi var. Kimse kabul etmiyor.", ["Pastacı Lütfiye", "Diyetisyen Can", "Sihirbaz Mandrake", "Kayınço", "Balon satıcısı", "Fotoğrafçı"], "“Kıvamını kontrol ettim” dedi, üç kez kontrol etmiş."],
  ["🪴", "Dans eden saksı", "Sabah salondaki saksı üç metre ileride bulundu, toprağında ayak izi.", ["Gece bekçisi", "Bahçıvan Mümtaz", "Tango hocası", "Uyurgezer komşu", "Süpürge satıcısı", "Kaktüs koleksiyoncusu"], "Bitkiyle vals yapıyormuş, bitki de memnun görünüyor."],
  ["☂️", "Yağmursuz günün ıslak halısı", "Dışarıda güneş var ama antredeki halı sırılsıklam.", ["Balıkçı Temel", "Dalgıç Selma", "Çiçekçi", "Buz heykeltıraşı", "Akvaryumcu", "Sütçü İmam"], "Balığını gezmeye çıkarmış, kovayı antrede devirmiş."],
  ["🎻", "Gece yarısı kemanı", "Saat 03.00'te apartmanda keman çaldı. Sabah herkes “ben değildim” diyor.", ["Konservatuvarlı Ece", "Sağır numarası yapan dede", "Kemancı kedi sahibi", "Doktor Nihat", "Halı yıkamacı", "Yeni taşınan"], "Kedisine konser veriyormuş, kedisi yok."],
  ["🍉", "Karpuz ortadan ikiye", "Buzdolabındaki karpuzun yalnız ortası oyulmuş. En tatlı yeri gitmiş.", ["Manav Hıdır", "Kaşık koleksiyoncusu", "Yaz komşusu", "Cerrah Pınar", "Halı sahacı", "Kuzen Tolga"], "Kaşık hâlâ cebinde, üstünde karpuz çekirdeği."],
  ["🛗", "Asansördeki şiir", "Asansör aynasına rujla bir şiir yazılmış. Kafiyesi berbat, cesareti büyük.", ["Şair Müştak", "Yönetici Hanım", "Kargocu", "Edebiyatçı Nur", "Berber Yaşar", "Gizli hayran"], "Şiir asansörün kendisine yazılmış, sevda çok derin."],
  ["🧿", "Kaybolan nazarlık", "Kapıdaki nazarlık gitti, yerine bir limon asılmış.", ["Limoncu", "Aktar Güldane", "Batıl inançlı kuzen", "Emlakçı", "Turşucu", "Kapıcı Rıza"], "Limon daha etkiliymiş, üstelik salataya da olur."],
  ["🧢", "Heykelin şapkası", "Parktaki heykele bir gecede yün bere ve atkı giydirilmiş. Bere el örgüsü, ölçü tam.", ["Örgücü Sevim", "Heykeltıraş Macit", "Park bekçisi"], "“Üşüyordu” dedi, eldivenleri de yarına yetişecekmiş."],
  ["🛒", "Kaçan market arabası", "Bir market arabası üç sokak öteye tek başına gitmiş, içinde yalnız bir ananas var.", ["Kasiyer Gül", "Ananas ithalatçısı", "Kaykaycı Mert"], "Arabayı gezdiriyormuş, markette canı sıkılıyormuş."],
  ["🦜", "Yeni küfür öğrenen papağan", "Kibar papağan bir gecede tüm apartmanın sırlarını saymaya başladı. Biri ona ders vermiş.", ["Emekli öğretmen", "Radyocu Selim", "Dedikoducu Naciye"], "Papağanla diksiyon çalışıyormuş, konu biraz dağılmış."],
  ["🚲", "Havada asılı bisiklet", "Mahallenin bisikleti sabah çınar ağacının tepesinde bulundu. Zili hâlâ çalıyor.", ["İtfaiyeci Kemal", "Sirk emeklisi", "Bisikletçi Raif"], "Kuşlara tur attıracakmış, kuşlar ilgilenmemiş."],
  ["🎤", "Karaoke hırsızı", "Düğünün tek mikrofonu, damadın şarkısından üç saniye önce kayboldu.", ["Damadın halası", "Org çalan Fikret", "Garson Yunus"], "Damadı daha önce dinlemiş, herkesi kurtarmak istemiş."],
  ["🧊", "Eriyen kanıt", "Buzdan yapılmış kuğu heykelinin yalnız gagası kırılmış, bir bardak limonatada yüzüyor.", ["Limonatacı Hasan", "Kuğu uzmanı", "Terleyen misafir"], "Hava çok sıcakmış, gaga da tam bardağa göreymiş."],
  ["🛋️", "Yön değiştiren koltuk", "Bekleme salonundaki bütün koltuklar sabah duvara dönük bulundu.", ["Psikolog Aylin", "Mobilyacı Cengiz", "Utangaç hasta"], "Koltuklar da biraz dinlensin istemiş."],
  ["🎈", "Uçan terlik", "Balkondan bir terlik, on iki balona bağlı hâlde havalandı. Teki hâlâ kapıda.", ["Mucit Nuri", "Terlikçi Saadet", "Balon satıcısı"], "Diğer mahalleye terlik kargosu deniyormuş."],
  ["🐓", "Öğlen öten horoz", "Şehrin ortasında her gün 12.00'de bir horoz ötüyor ama ortada horoz yok.", ["Saatçi Vahit", "Köyünü özleyen amca", "Ses mühendisi"], "Öğle yemeğini kaçırmamak için kendisi ötüyormuş."],
  ["📚", "Son sayfası eksik romanlar", "Kütüphanedeki bütün polisiyelerin son sayfası yırtılmış, yerine “tahmin et” yazılmış.", ["Kütüphaneci Nalan", "Polisiye yazarı", "Sabırsız okur"], "Herkes sonu ona sorsun istemiş, çok yalnızmış."]
];
const YEDEK_AD = ["Kapıcı Rıza", "Falcı Nermin", "Emekli Albay", "Postacı Cevat", "Opera sanatçısı", "Sessiz komşu", "Mucit Nuri", "Kuzen Tolga", "Berber Yaşar", "Yoga hocası", "Turşucu Emine", "Gece bekçisi", "Sihirbaz Mandrake", "Taksici Ferdi", "Pilates eğitmeni", "Balıkçı Temel", "Astrolog Suna", "Kargocu Umut"];
// Her günün konusu ve yeri tarihten gelir: konu 31 gün, yer 11 gün dolmadan tekrar etmez.
const KONU = ["bir ses ya da müzik", "bir bitki ya da ağaç", "bir spor müsabakası", "bir düğün ya da nişan", "bir evcil hayvan (kedi hariç)", "bir asansör", "bir kıyafet", "bir oyuncak", "bir fotoğraf", "bir araba ya da otopark", "bir kitap ya da mektup", "bir tablo ya da heykel", "bir şaka", "bir hava olayı", "bir mobilya", "bir anahtar ya da kapı", "bir bilgisayar ya da telefon", "bir yarışma kupası", "bir balon ya da uçurtma", "bir kostüm", "bir tatlı", "bir saat", "bir tiyatro gösterisi", "bir koku", "bir deniz aracı", "bir koleksiyon", "bir temizlik aleti", "bir kuş", "bir harita ya da hazine", "bir aşk şiiri", "bir icat"];
const YER = ["apartman girişi", "vapur", "semt pazarı", "kütüphane", "düğün salonu", "sahil", "spor salonu", "müze", "tren istasyonu", "lunapark", "dağ evi"];
const onbellek = {};
export function bulmaca(tarih) {
  if (onbellek[tarih]) return onbellek[tarih];
  const z = zar(`gizem-${tarih}`), sec = (l) => l.splice(z(l.length), 1)[0];
  for (;;) {
    const tum = []; for (let a = 0; a < 2; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) tum.push([a, b, c]);
    const kisi = Array.from({ length: 6 }, () => sec(tum)), suc = z(6), ip = [];
    OZELLIK.forEach((o, i) => o.deger.forEach((d, v) => { const dogru = kisi[suc][i] === v; ip.push({ soz: d[dogru ? 1 : 2], kalan: kisi.map((k, n) => ((k[i] === v) === dogru ? n : -1)).filter(n => n >= 0) }); }));
    // Boşa giden (kimseyi elemeyen) ipucu verilmez.
    const iyi = ip.filter(x => x.kalan.length < 6 && x.kalan.length > 1), l = [];
    if (iyi.length < 4) continue;
    for (let i = 0; i < 4; i++) l.push(sec(iyi));
    const kes = (x) => [0, 1, 2, 3, 4, 5].filter(n => x.every(y => y.kalan.includes(n))), A = kes(l.slice(0, 2)), B = kes(l.slice(2));
    // Tek telefon en az iki şüpheliyle kalır, ikisi birlikte tek kişiyi bulur.
    if (A.length < 2 || B.length < 2 || kes(l).length !== 1) continue;
    const tanik = [...TANIK], t = l.map(x => `${sec(tanik)} suçlu ${x.soz}.`);
    return (onbellek[tarih] = { kisi, suc, ipucu: { alperen: t.slice(0, 2), zeynep: t.slice(2) }, hikaye: z(10), kalan: { alperen: A, zeynep: B } });
  }
}
const kayit = (t) => canli(state.shared.gizem).find(x => x.id === t);
// Hangi bulmaca: gün eski sürümün hikâyesiyle başladıysa eski kalır, iki telefon ayrı düşmesin.
const yeniMi = (t) => { const k = kayit(t); return k ? k.v === 2 : t >= YENI_GUN; };
const gunBul = (t) => (yeniMi(t) ? bulmaca2(t) : bulmaca(t));
function hikaye(t) {
  const k = kayit(t);
  if (k) return k;
  if (!yeniMi(t)) { const h = HIKAYE[bulmaca(t).hikaye]; return { ikon: h[0], baslik: h[1], olay: h[2], kisiler: h[3], son: h[4] }; }
  const h = HIKAYE[(gunNo(t) * 3) % HIKAYE.length], z = zar(`ad-${t}`), l = YEDEK_AD.filter(a => !h[3].includes(a)), kisiler = [...h[3]];
  while (kisiler.length < 10) kisiler.push(l.splice(z(l.length), 1)[0]);
  return { ikon: h[0], baslik: h[1], olay: h[2], kisiler, son: h[4] };
}
const oyKaydi = (t, k) => canli(state.shared.gizemOy).find(x => x.id === `${t}-${k}`);
const oy = (t, k) => oyKaydi(t, k)?.secim;
const ikisi = (t) => oy(t, "alperen") !== undefined && oy(t, "zeynep") !== undefined;
// Yeni gizemde ikiniz AYNI kişiyi seçince dosya kapanır; ayrı düşerseniz konuşup değiştirirsiniz.
const ayri = (t) => yeniMi(t) && ikisi(t) && oy(t, "alperen") !== oy(t, "zeynep");
const acildi = (t) => t < todayISO() || (ikisi(t) && !ayri(t));
const cozuldu = (t) => ikisi(t) && ["alperen", "zeynep"].every(k => oy(t, k) === gunBul(t).suc);
export function gizemSeri() { let n = 0, t = cozuldu(todayISO()) ? todayISO() : gunEkle(todayISO(), -1); while (n < 400 && cozuldu(t)) { n++; t = gunEkle(t, -1); } return n; }
// Çözülen dosya zorluğu kadar yıldız getirir, kullanılan her joker bir yıldız götürür (en az bir kalır).
const yildiz = (t) => (!cozuldu(t) ? 0 : !yeniMi(t) ? 1 : Math.max(1, bulmaca2(t).sv.yildiz + 1 - ["alperen", "zeynep"].filter(k => oyKaydi(t, k)?.joker !== undefined).length));
const RUTBE = [[0, "Çaylak"], [6, "Meraklı komşu"], [15, "Dedektif"], [35, "Başkomiser"], [70, "Mahallenin Sherlock'u"], [120, "Efsane ikili"]];
function rutbe() {
  const n = [...new Set(canli(state.shared.gizemOy).map(x => String(x.id).slice(0, 10)))].filter(t => t <= todayISO()).reduce((a, t) => a + yildiz(t), 0), i = RUTBE.findLastIndex(r => n >= r[0]);
  return { n, ad: RUTBE[i][1], sonra: RUTBE[i + 1] };
}

// Hikâye her gün yeni yazılır; yazılamazsa ya da eskilere benzerse hazır hikâye kalır. Oy verildiyse artık değişmez.
const SIRADAN = ["gize", "vaka", "olay", "kayı", "kayb", "esra", "sırr", "değil", "suçl", "çalı", "gece", "saba"];
const kokler = (m) => [...new Set(String(m || "").toLocaleLowerCase("tr-TR").replace(/ğ/g, "k").match(/[a-zçğıöşü]{4,}/g) || [])].map(k => k.slice(0, 4)).filter(k => !SIRADAN.includes(k));
export function benzer(yeni, eskiler) {
  const b = kokler(yeni.baslik), o = kokler(`${yeni.baslik} ${yeni.olay}`);
  return eskiler.some(e => { const eb = kokler(e.baslik), eo = kokler(`${e.baslik} ${e.olay}`); return b.some(k => eb.includes(k)) || o.filter(k => eo.includes(k)).length >= 3; });
}
let mesgul = false, denendi = "";
export async function gizemHazirla() {
  const t = todayISO();
  if (mesgul || denendi === t || t < YENI_GUN || !ortakHazir() || !state.config.geminiKey || kayit(t) || oyKaydi(t, "alperen") || oyKaydi(t, "zeynep")) return;
  mesgul = true;
  denendi = t;
  try {
    const eski = canli(state.shared.gizem).filter(x => x.id < t).sort((a, b) => a.id.localeCompare(b.id)).slice(-14), n = gunNo(t);
    for (let i = 0; i < 2 && !kayit(t); i++) {
      const r = extractJsonObject(await callGemini(`Bir çiftin birlikte çözdüğü kısa ve KOMİK bir gizem için yalnız hikâyeyi yaz. Suç küçük ve saçma olsun. Şiddet, korku, siyaset, din yok.
Bugünün konusu: ${KONU[(n * 7 + i * 3) % KONU.length]}. Yer: ${YER[(n * 4 + i) % YER.length]}. Hikâye bu konu ve yer etrafında dönsün, şaşırtıcı bir ayrıntısı olsun.
Şüphelilerin boyundan, elindekinden, ayağındakinden, şapka, gözlük ve papyondan söz ETME; suçluyu ima etme. Adlar birbirinden belirgin farklı olsun.
SADECE JSON: {"ikon":"tek emoji","baslik":"en çok 5 kelime","olay":"en çok 30 kelime","kisiler":["10 komik şüpheli adı ya da lakabı, en çok 2 kelime"],"son":"yakalanan kişinin komik itirafı, ad kullanma, en çok 18 kelime"}`, true, { fast: true, maxOutputTokens: 900, temperature: 1.1 }));
      const kisiler = [...new Set((r?.kisiler || []).map(x => kisa(x, 24)).filter(Boolean))];
      if (!r?.baslik || !r?.olay || kisiler.length < 10 || benzer(r, eski)) continue;
      if (kayit(t) || oyKaydi(t, "alperen") || oyKaydi(t, "zeynep")) break;
      state.shared.gizem = [...canli(state.shared.gizem).slice(-29), { id: t, updatedAt: Date.now(), v: 2, ikon: kisa(r.ikon, 8) || "🕵️", baslik: kisa(r.baslik, 50), olay: kisa(r.olay, 260), kisiler: kisiler.slice(0, 10), son: kisa(r.son, 200) }];
      saveLocal();
      pushSharedToCloud(true);
      window.kkCiz?.();
    }
  } catch (e) { console.warn("Günün gizemi:", e); }
  mesgul = false;
}
function yaz(t, degisen) {
  // Hazır hikâye de ilk hamlede kaydolur: sonradan gelen hikâye adları değiştirmesin.
  if (yeniMi(t) && !kayit(t)) state.shared.gizem = [...canli(state.shared.gizem).slice(-29), { id: t, updatedAt: Date.now(), v: 2, ...hikaye(t) }];
  const id = `${t}-${ben()}`, eski = oyKaydi(t, ben()) || {};
  state.shared.gizemOy = [...(state.shared.gizemOy || []).filter(x => x?.id !== id), { ...eski, id, ...degisen, updatedAt: Date.now() }].slice(-800);
  saveLocal();
  pushSharedToCloud(true);
}
export function gizemSec(i) {
  const t = todayISO();
  if (acildi(t) || !(i >= 0 && i < gunBul(t).kisi.length) || oy(t, ben()) === i) return;
  const ilk = oy(t, ben()) === undefined;
  yaz(t, { secim: i });
  if (acildi(t)) eseBildir("🕵️ Günün gizemi", yeniMi(t) ? "Aynı kişide birleştiniz, dosya açıldı!" : "İkiniz de seçtiniz, suçlu ortaya çıktı!", { git: "panel&ad=gizem" });
  else if (ayri(t)) eseBildir("🕵️ Günün gizemi", "Farklı kişilerden şüpheleniyorsunuz. Konuşup anlaşın.", { git: "panel&ad=gizem" });
  else if (ilk) eseBildir("🕵️ Günün gizemi", `${profileDisplayName()} birinden şüpheleniyor. İpuçlarının yarısı sende.`, { git: "panel&ad=gizem" });
  window.kkCiz?.();
}
// Joker, günde bir kez: yalanlı günde kendi tanığını dener, yalansız günde masum birini gösterir.
export function gizemJoker(i) {
  const t = todayISO();
  if (!yeniMi(t) || acildi(t) || oyKaydi(t, ben())?.joker !== undefined || !(i >= 0 && i < 4)) return;
  yaz(t, { joker: i });
  window.kkCiz?.();
}
// Eleme işaretleri yalnız bu telefonda durur.
const ELE = "arslanlife_gizem_ele";
const elenen = (t) => { try { const x = JSON.parse(localStorage.getItem(ELE)); return x?.t === t ? x.l : []; } catch { return []; } };
export function gizemEle(i) {
  const t = todayISO(), l = elenen(t);
  try { localStorage.setItem(ELE, JSON.stringify({ t, l: l.includes(i) ? l.filter(x => x !== i) : [...l, i] })); } catch {}
  window.kkCiz?.();
}
const soz = (c, h) => c.soz.replace("{k}", h.kisiler[c.kisi] || "");
function sonucHtml(t) {
  const b = gunBul(t), h = hikaye(t), biz = ["alperen", "zeynep"].map(k => [profileDisplayName(k), oy(t, k)]), yalan = yeniMi(t) ? [...b.ipucu.alperen, ...b.ipucu.zeynep].filter(c => c.yalan) : [];
  return `<div class="is-sampiyon">${yeniMi(t) ? `<div class="gz-damga">${supheliCiz(b.kisi[b.suc], b.suc)}</div>` : ""}<small>Suçlu</small><b>${escapeHtml(h.kisiler[b.suc])}</b><span>${escapeHtml(h.son)}</span>${yildiz(t) ? `<em class="gz-yildiz">${"★".repeat(yildiz(t))}</em>` : ""}</div>
    ${yalan.length ? `<p class="gz-yalan">🤥 Yalan söyleyen: ${yalan.map(c => `<b>${escapeHtml(c.tanik)}</b>, “${escapeHtml(soz(c, h))}”`).join(" ve ")}</p>` : ""}
    <div class="kk-tamam">${cozuldu(t) ? `İkiniz de bildiniz! ${gizemSeri() > 1 ? `Üst üste ${gizemSeri()} gün.` : "Seri başladı."}` : biz.map(([a, s]) => `${escapeHtml(a)}: ${s === undefined ? "seçmedi" : s === b.suc ? "bildi ✓" : `${escapeHtml(h.kisiler[s])} dedi`}`).join(". ")}</div>`;
}
const KURAL = (y) => (y ? `Tanıklardan <b>${y === 1 ? "biri" : "ikisi"} yalan söylüyor</b>, ama hangisi? Suçlu, tam ${y === 1 ? "bir" : "iki"} tanığı yalancı çıkaran kişidir.` : "Bugün bütün tanıklar doğru söylüyor.");
function ipucuHtml(t, b, h) {
  const j = oyKaydi(t, ben())?.joker, y = b.sv.yalan;
  return `<div class="gz-ipucu"><small>Sendeki tanıklar</small>${b.ipucu[ben()].map((c, i) => `<p><span>🔎 <b>${escapeHtml(c.tanik)}:</b> ${escapeHtml(soz(c, h))}</span>${j === i && y ? `<em class="${c.yalan ? "yalan" : ""}">${c.yalan ? "🤥 yalan" : "✓ doğru"}</em>` : j === undefined && y ? `<button onclick="gizemJoker(${i})">Dene</button>` : ""}</p>`).join("")}
    ${!y ? (j === undefined ? `<button class="gz-joker" onclick="gizemJoker(0)">🃏 Bir masumu göster</button>` : `<p><span>🃏 ${escapeHtml(h.kisiler[b.temiz[ben()]])} masum.</span></p>`) : j === undefined ? `<small>“Dene” yalan makinesidir: günde bir tanığını sınarsın.</small>` : ""}
    <small>Öteki ${b.sv.ipucu} tanık ${escapeHtml(es())} tarafında. Göstermeden, konuşarak çözün. Joker bir yıldız götürür.</small></div>`;
}
function yeniPanel(t) {
  const b = bulmaca2(t), h = hikaye(t), s = oy(t, ben()), acik = acildi(t), l = acik ? [] : elenen(t), r = rutbe();
  return `<div class="gz-seviye"><span>${"★".repeat(b.sv.yildiz)} ${b.sv.ad}</span><span>🎖️ ${r.ad}, ${r.n} yıldız</span></div><p class="kk-goz">${escapeHtml(h.olay)}</p>
    ${acik ? sonucHtml(t) : `<p class="gz-kural">${KURAL(b.sv.yalan)}</p>${ipucuHtml(t, b, h)}
    ${ayri(t) ? `<div class="gz-ayri">⚡ Ayrı düştünüz: ${escapeHtml(es())} başka birinden şüpheleniyor. Tanıkları yeniden karşılaştırın, seçiminizi değiştirebilirsiniz.</div>` : s !== undefined ? `<div class="kk-tamam">Şüphelin kayıtlı. ${escapeHtml(es())} de aynı kişiyi seçince dosya açılacak.</div>` : ""}`}
    <div class="gz-sahne">${b.kisi.map((k, i) => `<div class="gz-kart ${s === i ? "secili" : ""} ${l.includes(i) ? "elendi" : ""} ${acik && i === b.suc ? "suclu" : ""}">${supheliCiz(k, i)}<b>${escapeHtml(h.kisiler[i])}</b><small>${OZELLIK2.map((o, n) => o.deger[k[n]][0]).join(", ")}</small>${acik ? "" : `<div><button onclick="gizemEle(${i})">${l.includes(i) ? "Geri al" : "Ele"}</button><button class="sec" onclick="gizemSec(${i})">${s === i ? "Seçildi" : "Suçlu bu"}</button></div>`}</div>`).join("")}</div>
    ${r.sonra ? `<small class="muted">${r.sonra[1]} olmaya ${r.sonra[0] - r.n} yıldız kaldı.</small>` : ""}`;
}
function eskiPanel(t) {
  const b = bulmaca(t), h = hikaye(t), s = oy(t, ben()), acik = acildi(t);
  return `<p class="kk-goz">${escapeHtml(h.olay)}</p>
    ${acik ? sonucHtml(t) : `<div class="gz-ipucu"><small>Sendeki ipuçları</small>${b.ipucu[ben()].map(x => `<p>🔎 ${escapeHtml(x)}</p>`).join("")}<small>Öteki ikisi ${escapeHtml(es())} tarafında. Göstermeden, konuşarak çözün.</small></div>`}
    <div class="gz-kisiler">${b.kisi.map((k, i) => `<button class="${s === i ? "secili" : ""} ${acik && i === b.suc ? "suclu" : ""}" ${acik ? "disabled" : ""} onclick="gizemSec(${i})"><b>${escapeHtml(h.kisiler[i])}</b><small>${OZELLIK.map((o, n) => o.deger[k[n]][0]).join(", ")}</small></button>`).join("")}</div>
    ${acik ? "" : s === undefined ? `<small class="muted">Suçluyu bulunca adına dokun.</small>` : `<div class="kk-tamam">Şüphelin kayıtlı. ${escapeHtml(es())} seçince suçlu açıklanacak, o zamana dek değiştirebilirsin.</div>`}`;
}
panelEkle("gizem", () => {
  const t = todayISO(), h = hikaye(t), dun = gunEkle(t, -1);
  return { ad: `${h.ikon} ${escapeHtml(h.baslik)}`, ic: `${yeniMi(t) ? yeniPanel(t) : eskiPanel(t)}
    ${oy(dun, "alperen") !== undefined || oy(dun, "zeynep") !== undefined ? `<details><summary>Dünkü gizemin sonu: ${escapeHtml(hikaye(dun).baslik)}</summary>${sonucHtml(dun)}</details>` : ""}<button class="kk-d tam" onclick="kkPanel('oyunlar')">‹ Bütün oyunlar</button>` };
}, { ortak: true });
const kisaDurum = () => { const t = todayISO(), s = oy(t, ben()); return acildi(t) ? (cozuldu(t) ? "Çözdünüz ✓" : "Suçlu ortaya çıktı") : ayri(t) ? "Ayrı düştünüz, konuşun" : s === undefined ? hikaye(t).baslik : `${es()} bekleniyor`; };
// Oyunlar sayfasındaki satır: { alt, sen: sıra bende mi }
export const gizemDurumu = () => { const t = todayISO(); return { alt: kisaDurum(), sen: !acildi(t) && (oy(t, ben()) === undefined || ayri(t)) }; };
const GORDU = "arslanlife_gizem";
export function gizemSatiri() {
  const t = todayISO();
  // Oynanacak gizem oyun satırında sayılır; burada yalnız ayrı düşme ve sonuç görünür.
  if (!acildi(t) && !ayri(t)) return "";
  if (acildi(t)) { try { if (localStorage.getItem(GORDU) === t) return ""; } catch {} }
  return `<button class="jv-sirada" onclick="gizemGordum();kkPanel('gizem')"><span class="muted">Gizem</span> <b>${hikaye(t).ikon}</b> <span>${escapeHtml(kisaDurum())}</span><span class="muted">›</span></button>`;
}
export function gizemGordum() { if (acildi(todayISO())) try { localStorage.setItem(GORDU, todayISO()); } catch {} }
