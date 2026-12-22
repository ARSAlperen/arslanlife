// Günün gizemi: her gün bir dakikalık olay. İpuçları iki telefona bölünür, ikiniz konuşmadan çözülmez.
// Bulmaca tarihten hesaplanır: iki telefonda aynıdır ve tek çözümü olduğu denetlenir. Yapay zekâ yalnız hikâyeyi yazar, mantığa karışmaz.
// shared.gizem [{ id: tarih, updatedAt, ikon, baslik, olay, kisiler: [6 ad], son }], shared.gizemOy [{ id: "<tarih>-<profil>", updatedAt, secim }]
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=8.32.0";
import { pushSharedToCloud, ortakHazir } from "./firebase.js?v=8.32.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.32.0";
import { panelEkle, kutuEkle } from "./panel.js?v=8.32.0";
import { eseBildir } from "./jarvis-beyin.js?v=8.32.0";
import { gunEkle } from "./brifing.js?v=8.32.0";

const ben = () => state.config.profile || "alperen";
const es = () => profileDisplayName(partnerProfileId());
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const kisa = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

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
  ["🎻", "Gece yarısı kemanı", "Saat 03.00'te apartmanda keman çaldı. Sabah herkes “ben değildim” diyor.", ["Konservatuvarlı Ece", "Sağır numarası yapan dede", "Kemancı kedi sahibi", "Doktor Nihat", "Halı yıkamacı", "Yeni taşınan"], "Bebeğe ninni provası yapıyormuş, bebeği yok."],
  ["🍉", "Karpuz ortadan ikiye", "Buzdolabındaki karpuzun yalnız ortası oyulmuş. En tatlı yeri gitmiş.", ["Manav Hıdır", "Kaşık koleksiyoncusu", "Yaz komşusu", "Cerrah Pınar", "Halı sahacı", "Kuzen Tolga"], "Kaşık hâlâ cebinde, üstünde karpuz çekirdeği."],
  ["🛗", "Asansördeki şiir", "Asansör aynasına rujla bir şiir yazılmış. Kafiyesi berbat, cesareti büyük.", ["Şair Müştak", "Yönetici Hanım", "Kargocu", "Edebiyatçı Nur", "Berber Yaşar", "Gizli hayran"], "Şiir asansörün kendisine yazılmış, sevda çok derin."],
  ["🧿", "Kaybolan nazarlık", "Kapıdaki nazarlık gitti, yerine bir limon asılmış.", ["Limoncu", "Aktar Güldane", "Batıl inançlı kuzen", "Emlakçı", "Turşucu", "Kapıcı Rıza"], "Limon daha etkiliymiş, üstelik salataya da olur."]
];
// ---- bulmaca ----
function zar(tohum) { let s = [...tohum].reduce((t, c) => (Math.imul(t, 33) + c.charCodeAt(0)) >>> 0, 5381); return (n) => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; }; }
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
    return (onbellek[tarih] = { kisi, suc, ipucu: { alperen: t.slice(0, 2), zeynep: t.slice(2) }, hikaye: z(HIKAYE.length), kalan: { alperen: A, zeynep: B } });
  }
}
const hikaye = (t) => { const k = canli(state.shared.gizem).find(x => x.id === t); if (k) return k; const h = HIKAYE[bulmaca(t).hikaye]; return { ikon: h[0], baslik: h[1], olay: h[2], kisiler: h[3], son: h[4] }; };
const oy = (t, k) => canli(state.shared.gizemOy).find(x => x.id === `${t}-${k}`)?.secim;
const acildi = (t) => t < todayISO() || (oy(t, "alperen") !== undefined && oy(t, "zeynep") !== undefined);
const cozuldu = (t) => ["alperen", "zeynep"].every(k => oy(t, k) === bulmaca(t).suc);
export function gizemSeri() { let n = 0, t = cozuldu(todayISO()) ? todayISO() : gunEkle(todayISO(), -1); while (n < 400 && cozuldu(t)) { n++; t = gunEkle(t, -1); } return n; }

// Hikâye her gün yeni yazılır; yazılamazsa hazır hikâye kalır. Oy verildiyse artık değişmez.
let mesgul = false;
export async function gizemHazirla() {
  const t = todayISO();
  if (mesgul || !ortakHazir() || !state.config.geminiKey || canli(state.shared.gizem).some(x => x.id === t) || oy(t, "alperen") !== undefined || oy(t, "zeynep") !== undefined) return;
  mesgul = true;
  try {
    const eski = canli(state.shared.gizem).slice(-10).map(x => x.baslik).join("; ");
    const r = extractJsonObject(await callGemini(`Bir çiftin her akşam birlikte çözdüğü bir dakikalık KOMİK gizem için yalnız hikâyeyi yaz. Türkiye'de bir apartman ya da mahalle; suç küçük ve saçma (kayıp börek, sahte bıyık gibi). Şiddet, korku, siyaset, din yok.
Şüphelilerin boyu, elindeki ve ayağındaki şeyden söz ETME; suçluyu ima etme.${eski ? ` Bunlara benzemesin: ${eski}` : ""}
SADECE JSON: {"ikon":"tek emoji","baslik":"en çok 5 kelime","olay":"en çok 25 kelime","kisiler":["6 komik şüpheli adı ya da lakabı, en çok 3 kelime"],"son":"yakalanan kişinin komik itirafı, ad kullanma, en çok 18 kelime"}`, true, { fast: true, maxOutputTokens: 700, temperature: 1.1 }));
    const kisiler = [...new Set((r?.kisiler || []).map(x => kisa(x, 28)).filter(Boolean))];
    if (r?.baslik && r?.olay && kisiler.length >= 6 && oy(t, "alperen") === undefined && oy(t, "zeynep") === undefined && !canli(state.shared.gizem).some(x => x.id === t)) {
      state.shared.gizem = [...canli(state.shared.gizem).slice(-29), { id: t, updatedAt: Date.now(), ikon: kisa(r.ikon, 8) || "🕵️", baslik: kisa(r.baslik, 50), olay: kisa(r.olay, 260), kisiler: kisiler.slice(0, 6), son: kisa(r.son, 200) }];
      saveLocal();
      pushSharedToCloud(true);
      window.kkCiz?.();
    }
  } catch (e) { console.warn("Günün gizemi:", e); }
  mesgul = false;
}
export function gizemSec(i) {
  const t = todayISO(), k = `${t}-${ben()}`;
  if (acildi(t) || !(i >= 0 && i < 6)) return;
  const ilk = oy(t, ben()) === undefined;
  state.shared.gizemOy = [...(state.shared.gizemOy || []).filter(x => x?.id !== k), { id: k, secim: i, updatedAt: Date.now() }].slice(-800);
  saveLocal();
  pushSharedToCloud(true);
  if (acildi(t)) eseBildir("🕵️ Günün gizemi", "İkiniz de seçtiniz, suçlu ortaya çıktı!"); else if (ilk) eseBildir("🕵️ Günün gizemi", `${profileDisplayName()} birinden şüpheleniyor. İpuçlarının yarısı sende.`);
  window.kkCiz?.();
}
function sonucHtml(t) {
  const b = bulmaca(t), h = hikaye(t), biz = ["alperen", "zeynep"].map(k => [profileDisplayName(k), oy(t, k)]);
  return `<div class="is-sampiyon"><small>Suçlu</small><b>${escapeHtml(h.kisiler[b.suc])}</b><span>${escapeHtml(h.son)}</span></div><div class="kk-tamam">${cozuldu(t) ? `İkiniz de bildiniz! ${gizemSeri() > 1 ? `Üst üste ${gizemSeri()} gün.` : "Seri başladı."}` : biz.map(([a, s]) => `${escapeHtml(a)}: ${s === undefined ? "seçmedi" : s === b.suc ? "bildi ✓" : `${escapeHtml(h.kisiler[s])} dedi`}`).join(". ")}</div>`;
}
panelEkle("gizem", () => {
  const t = todayISO(), b = bulmaca(t), h = hikaye(t), s = oy(t, ben()), acik = acildi(t), dun = gunEkle(t, -1);
  return { ad: `${h.ikon} ${escapeHtml(h.baslik)}`, ic: `<p class="kk-goz">${escapeHtml(h.olay)}</p>
    ${acik ? sonucHtml(t) : `<div class="gz-ipucu"><small>Sendeki ipuçları</small>${b.ipucu[ben()].map(x => `<p>🔎 ${escapeHtml(x)}</p>`).join("")}<small>Öteki ikisi ${escapeHtml(es())} tarafında. Göstermeden, konuşarak çözün.</small></div>`}
    <div class="gz-kisiler">${b.kisi.map((k, i) => `<button class="${s === i ? "secili" : ""} ${acik && i === b.suc ? "suclu" : ""}" ${acik ? "disabled" : ""} onclick="gizemSec(${i})"><b>${escapeHtml(h.kisiler[i])}</b><small>${OZELLIK.map((o, n) => o.deger[k[n]][0]).join(", ")}</small></button>`).join("")}</div>
    ${acik ? "" : s === undefined ? `<small class="muted">Suçluyu bulunca adına dokun.</small>` : `<div class="kk-tamam">Şüphelin kayıtlı. ${escapeHtml(es())} seçince suçlu açıklanacak, o zamana dek değiştirebilirsin.</div>`}
    ${oy(dun, "alperen") !== undefined || oy(dun, "zeynep") !== undefined ? `<details><summary>Dünkü gizemin sonu: ${escapeHtml(hikaye(dun).baslik)}</summary>${sonucHtml(dun)}</details>` : ""}` };
});
const kisaDurum = () => { const t = todayISO(), s = oy(t, ben()); return acildi(t) ? (cozuldu(t) ? "Çözdünüz ✓" : "Suçlu ortaya çıktı") : s === undefined ? hikaye(t).baslik : `${es()} bekleniyor`; };
kutuEkle("gizem", () => ["🕵️", "Günün gizemi", kisaDurum()]);
const GORDU = "arslanlife_gizem";
export function gizemSatiri() {
  const t = todayISO(), s = oy(t, ben());
  if (s !== undefined && !acildi(t)) return "";
  if (acildi(t)) { try { if (localStorage.getItem(GORDU) === t) return ""; } catch {} }
  return `<button class="jv-sirada" onclick="gizemGordum();kkPanel('gizem')"><span class="muted">Gizem</span> <b>${hikaye(t).ikon}</b> <span>${escapeHtml(kisaDurum())}</span><span class="muted">›</span></button>`;
}
export function gizemGordum() { if (acildi(todayISO())) try { localStorage.setItem(GORDU, todayISO()); } catch {} }
