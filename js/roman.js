// Çizgi romanın işleri: pazar sayısı ve arşiv, sonunu seç, yarım kare, oğlunuzun kitabı ve sayfayı resim olarak paylaşma.
// shared.romanSayi [{ id: "s-<pazar>", updatedAt, no, baslik }] yalnız dizin; sayfalar rooms/{oda}/radar/sayi_<pazar> { sayfalar: [{ kareler }], yarim } belgesinde.
// shared.yarimKare [{ id: "<gün>-<profil>", updatedAt, tarih, kim, soz }], shared.kitapNot [{ id: "<hafta>-<profil>", updatedAt, hafta, kim, metin }]
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=8.38.0";
import { pushSharedToCloud, radarOku, radarYaz, ortakHazir } from "./firebase.js?v=8.38.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.38.0";
import { showToast } from "./ui.js?v=8.38.0";
import { panelEkle } from "./panel.js?v=8.38.0";
import { eseBildir } from "./jarvis-beyin.js?v=8.38.0";
import { getPregnancyProgress, haftaMeyvesi } from "./gebelik.js?v=8.38.0";
import { ulkeAdi } from "./dunya.js?v=8.38.0";
import { romanCiz } from "./ev-cizim.js?v=8.38.0";
import { kapakCiz, yarimCiz, kitapKapak, kitapSayfa, kitapSon } from "./roman-cizim.js?v=8.38.0";

const ben = () => state.config.profile || "alperen", es = () => profileDisplayName(partnerProfileId()), el = (id) => document.getElementById(id);
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const oku = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const temiz = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
const gunEkle = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const gunYaz = (iso, o = { day: "numeric", month: "long" }) => new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", o);
const ortakEkle = (ad, x) => { state.shared[ad] = [...(Array.isArray(state.shared[ad]) ? state.shared[ad] : []).filter(y => y?.id !== x.id), { ...x, updatedAt: Date.now() }]; saveLocal(); pushSharedToCloud(true); };

// ---- sonunu seç: son kare için iki yol ----
const SON = "arslanlife_roman_son";
const SONLAR = {
  bos: [["🛋️ Koltuk", { kim: "iki", soz: "Koltuk kazandı. Hakemler zaten koltuktaydı." }], ["🚪 Dışarı", { kim: "cift", soz: "Atkılar takıldı! Kediler pencereden el salladı. Sanırım." }]],
  spor: [["💪 Bir set daha", { kim: "ben", efekt: "GÜM!", soz: "Son set! Ra sayarken üçü iki kere saydı!" }], ["🐈 Kediyle ısın", { kim: "ra", soz: "Isınma bitti. Ben yoruldum, sen devam et." }]],
  nazik: [["🌿 Derin nefes", { kim: "ben", soz: "Bir nefes bana, bir nefes oğluma." }], ["🐈 Kediyle esne", { kim: "luna", soz: "Önce patiler, sonra sırt. Beni izle." }]],
  yemek: [["🍝 Evde pişir", { kim: "cift", soz: "Tuzu kim koydu? İkimiz de! Eyvah." }], ["🤫 Gizli tatlı", { kim: "luna", soz: "Tatlıyı gördüm. Susmamın bedeli var." }]],
  etkinlik: [["⏰ Erken çık", { kim: "cift", soz: "Erken vardık! Bunu kimse yazmayacak ama biz biliyoruz." }], ["🏃 Son dakika", { kim: "cift", efekt: "VINN!", soz: "Anahtar kedideydi! Yetiştik ama." }]],
  is: [["🚀 Hemen başla", { kim: "ben", efekt: "HOP!", soz: "Kediler şaşkın: gerçekten başladı!" }], ["☕ Önce kahve", { kim: "ra", soz: "Kahveyi doğru seçtin. İş kaçmaz, denedim." }]]
};
const sonTuru = (n, nazik) => (!n ? "bos" : n.tur === "spor" ? (nazik ? "nazik" : "spor") : SONLAR[n.tur] ? n.tur : "is");
const sonAnahtar = (n) => `${todayISO()}|${new Date().getHours() < 14 ? "s" : "a"}|${n?.ad || ""}`;
// Seçilmişse son karenin yerine geçen kare, yoksa null
export function sonKare(n, nazik) {
  const s = oku(SON);
  if (s.k !== sonAnahtar(n)) return null;
  const k = SONLAR[sonTuru(n, nazik)][s.i]?.[1];
  return k ? { ...k, kim: k.kim === "ben" ? ben() : k.kim, ust: n ? `${n.saat} ${n.ad}` : "" } : null;
}
let sonSira = null;
export function romanSonSec(i) { yaz(SON, i < 0 ? {} : { k: sonAnahtar(sonSira), i }); window.yuCizYeniden(); }

// Çizgi romanın altındaki satır: son seçimi ve kısa yollar
export function romanAlt(n, nazik) {
  sonSira = n;
  const l = SONLAR[sonTuru(n, nazik)], secili = oku(SON).k === sonAnahtar(n) ? oku(SON).i : -1, y = yarimDurum(), s = sayilar()[0], yeni = s && oku(SAYI_GORULDU).id !== s.id;
  return `<div class="ro-son"><small>${secili < 0 ? "Sonunu sen seç" : "Son böyle bitti"}</small>${l.map(([d], i) => `<button class="${secili === i ? "acik" : ""}" onclick="romanSonSec(${secili === i ? -1 : i})">${d}</button>`).join("")}</div>
    <div class="ro-yol"><button class="${y.sira ? "yeni" : ""}" onclick="kkPanel('yarimkare')">✍️ ${y.sira ? "Sıra sende" : "Yarım kare"}</button>${s ? `<button class="${yeni ? "yeni" : ""}" onclick="sayiAc()">🗞️ ${yeni ? "Yeni sayı" : "Sayılar"}</button>` : ""}${kitapVar() ? `<button onclick="kitapAc()">📖 Kitabı</button>` : ""}<button onclick="romanPaylas('ana')">📤 Paylaş</button></div>`;
}

// ---- yarım kare: günde bir sahne, iki balon ----
const SAHNE = ["Luna kumandayı sakladı ve hiçbir şey olmamış gibi oturuyor.", "Ra buzdolabının önünde nöbet tutuyor, geçiş ücreti istiyor.", "Kapı çaldı. Kargo gelmiş ama kimse bir şey söylemedi.", "Beşiğin içinden iki pati görünüyor.", "Elektrik kesildi. Karanlıkta dört göz parlıyor.", "Makarna taştı. Mutfak artık bir göl.", "Luna konuşmaya başladı ve ilk sözü sizin hakkınızda.", "Pazar sabahı saat altı. Ra göğsünüzde oturuyor.", "Bebek arabasını kurdunuz. Elinizde üç vida kaldı.", "Uzaylılar bahçeye indi, kedi maması soruyorlar.", "Son dilim kek kayıp. Herkes masum.", "Dışarıda kar var. Anahtar içeride kaldı.", "Televizyon kendi kendine açıldı, belgesel: kediler.", "Yirmi yıl sonra oğlunuz bu evi arkadaşına anlatıyor.", "Süpürge isyan etti ve odaya kapandı.", "Komşu geldi: yukarıdan at sesi geliyormuş.", "Haritayı ters tuttunuz ama kimse söylemiyor.", "Ra sizin yerinize işe gitti. Patron çok memnun.", "İkiniz aynı anda aynı şeyi söylediniz.", "Valiz hazır. İçinde bir kedi var.", "Zaman makinesi salonda duruyor, tek tuşu var."];
const gunNo = (iso) => Math.round(Date.parse(`${iso}T12:00:00Z`) / 86400000);
const sahneAl = (iso) => SAHNE[gunNo(iso) % SAHNE.length];
const yarimOku = (iso, kim) => canli(state.shared.yarimKare).find(x => x.id === `${iso}-${kim}`)?.soz || "";
const yarimKare = (iso) => ({ sahne: sahneAl(iso), a: yarimOku(iso, "alperen"), z: yarimOku(iso, "zeynep"), tohum: gunNo(iso) % 6 });
export function yarimDurum() { const b = todayISO(), bende = yarimOku(b, ben()), onda = yarimOku(b, partnerProfileId()); return { bende: Boolean(bende), onda: Boolean(onda), sira: Boolean(onda && !bende) }; }
panelEkle("yarimkare", () => {
  const b = todayISO(), k = yarimKare(b), d = yarimDurum(), tamam = d.bende && d.onda, alp = ben() === "alperen";
  // Eşin balonu ikisi de yazana kadar kapalıdır.
  const goster = tamam ? k : { ...k, a: alp ? k.a : d.onda ? "🤐 Yazdı, saklıyor" : "", z: alp ? (d.onda ? "🤐 Yazdı, saklıyor" : "") : k.z };
  const eski = [...new Set(canli(state.shared.yarimKare).map(x => x.tarih))].filter(t => t < b && yarimOku(t, "alperen") && yarimOku(t, "zeynep")).sort().reverse().slice(0, 7);
  return { ad: "✍️ Yarım kare", ic: `<div class="ro-sayfa" id="roYarim">${yarimCiz(goster)}</div>
    ${tamam ? `<p class="eh-soz">Kare tamamlandı.</p><button class="kk-d dolu tam" onclick="romanPaylas('yarim')">📤 Kareyi paylaş</button>` : `<div class="kk-ekle"><input id="roYaz" maxlength="70" placeholder="${d.bende ? "Balonunu değiştir" : "Senin balonun"}" enterkeyhint="done" onkeydown="if(event.key==='Enter')yarimYaz()" /><button class="kk-d dolu" onclick="yarimYaz()">Yaz</button></div><p class="eh-soz">${d.bende ? `${escapeHtml(es())} yazınca iki balon birden açılacak.` : d.onda ? `${escapeHtml(es())} yazdı. Sen yazınca ikisi birden açılır.` : "Biriniz yazar, öbürü görmeden tamamlar."}</p>`}
    ${eski.length ? `<div class="kk-alt">Önceki kareler</div>${eski.map(t => `<div class="ro-sayfa kucuk">${yarimCiz(yarimKare(t))}<small>${gunYaz(t)}</small></div>`).join("")}` : ""}` };
});
export function yarimYaz() {
  const soz = temiz(el("roYaz")?.value, 70), b = todayISO(), d = yarimDurum();
  if (!soz) return;
  el("roYaz").value = "";
  // Bir aydan eskiler silindi işaretlenir; pazar sayılarında zaten durur.
  const sinir = gunEkle(b, -30);
  canli(state.shared.yarimKare).filter(x => x.tarih < sinir).forEach(x => { x.deleted = true; x.updatedAt = Date.now(); });
  ortakEkle("yarimKare", { id: `${b}-${ben()}`, tarih: b, kim: ben(), soz });
  if (!d.bende) eseBildir(d.onda ? "✍️ Yarım kare tamamlandı" : "✍️ Yarım kare seni bekliyor", d.onda ? "İki balon da açıldı, evin çizgi romanına bak." : `${profileDisplayName()} balonunu yazdı. ${sahneAl(b)}`);
  window.kkPanel("yarimkare");
  window.kkCiz();
}

// ---- pazar sayısı ----
const SAYI_GORULDU = "arslanlife_sayi", sayiIc = new Map();
const sayilar = () => canli(state.shared.romanSayi).sort((a, b) => b.id.localeCompare(a.id));
export const yeniSayi = () => { const s = sayilar()[0]; return s && oku(SAYI_GORULDU).id !== s.id ? s.baslik : ""; };
function sonPazar() { const d = new Date(), b = todayISO(), g = d.getDay(); return g === 0 && d.getHours() < 8 ? gunEkle(b, -7) : gunEkle(b, -g); }
function haftaOlgu(pazar) {
  const bas = gunEkle(pazar, -6), ic = (t) => t >= bas && t <= pazar, an = (ms) => { const x = Number(ms) || 0; return x && ic(new Date(x).toLocaleDateString("sv-SE")); }, g = state.shared.pregnancy?.startDate ? getPregnancyProgress() : null;
  return {
    is: Object.entries(state.shared.gorev || {}).filter(([t]) => ic(t)).flatMap(([, l]) => canli(l)).filter(x => x.done).length,
    spor: new Set(canli(state.spor.history).map(x => x.date).filter(t => t && ic(t))).size,
    yemek: canli(state.shared.dunya).filter(x => x.tur === "yapildi" && ic(x.tarih || "")).map(x => `${x.yemek} (${ulkeAdi(x.ulke)})`).slice(0, 3),
    film: [...canli(state.films), ...canli(state.partnerFilms)].filter(f => f.status === "izledim" && an(f.updatedAt)).map(f => f.title).slice(0, 2),
    hafta: g && g.remainingDays > 0 ? g.weeks : 0,
    yarim: Array.from({ length: 7 }, (_, i) => yarimKare(gunEkle(bas, i))).filter(k => k.a && k.z)
  };
}
const kisalt = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trim()}…` : s);
// Hazır sayfalar: altı sayfa, her biri üç kare. Yapay zekâ cevap vermezse bunlar basılır.
function hazirSayfalar(o, no) {
  const K = (kim, soz, ek = {}) => ({ kim, soz, ...ek }), b = ben(), sec = (l) => l[no % l.length];
  return [
    [K("cift", sec(["Yeni bir hafta. Plan büyük, koltuk rahat.", "Pazartesi geldi. Kimse davet etmemişti."]), { anlatim: 1 }), K("luna", "Bu hafta kural koyuyorum: kapılar açık kalacak."), K("ra", "Ben kural okumam. Üstüne otururum.")],
    [K(b, o.spor ? `Bu hafta ${o.spor} gün spor yaptım!` : "Bu hafta spor ayakkabılarım beni özledi.", o.spor ? { efekt: "HOP!" } : {}), K("ra", o.spor ? "Ben saydım. Bir kısmını uyuyarak." : "Ayakkabının içinde uyudum. Boşa gitmedi."), K("luna", "Ben de kapıya kadar koştum. Mama sesi sandım.")],
    [K("cift", o.yemek.length ? kisalt(`Mutfaktan çıkan: ${o.yemek[0]}!`, 60) : "Mutfakta bu hafta klasikler sahnedeydi."), K("ra", "Tezgâhta iz bulundu. Şüpheli dört ayaklı."), K("luna", "O patiler bana ait değil. Biraz ait.")],
    [K("ra", "Gece saat üç. Koridor tam bir yarış pisti.", { anlatim: 1 }), K("luna", "Bir bardak düştü. Yer çekimi suçludur."), K("iki", "Tanık yok. Kanıt süpürüldü. Dava kapandı.")],
    [K("cift", o.film.length ? kisalt(`Perde açıldı: ${o.film[0]}`, 56) : "Akşam oldu, battaniye paylaşım savaşı başladı."), K("luna", "Battaniyenin ortası benim. Kenarlar pazarlığa açık."), K("ra", "Filmin sonunu söylemem. Uyudum çünkü.")],
    [K("iki", o.is ? `Bu hafta ${o.is} iş bitti. Kediler sıfır işle birinci.` : "Bu hafta liste dinlendi. Biz de."), K("cift", o.hafta ? `Bebek ${o.hafta} haftalık. Kahramanlar üçe çıkıyor!` : "Kahramanlar el ele, yeni haftaya!"), K("luna", "Devamı haftaya. Mama gelirse.")]
  ];
}
const KISI = new Set(["luna", "ra", "alperen", "zeynep", "cift", "iki"]);
export function sayiCevap(r, hazir) {
  const s = Array.isArray(r?.sayfalar) ? r.sayfalar : [];
  return hazir.map((h, i) => {
    const k = (Array.isArray(s[i]?.kareler) ? s[i].kareler : []).slice(0, 3).map(x => ({ kim: x?.kim, soz: temiz(x?.soz, 200) }));
    return k.length === 3 && k.every(x => KISI.has(x.kim) && x.soz.length > 3 && x.soz.length <= 70) ? k : h;
  });
}
let mesgul = false;
export async function sayiHazirla() {
  const p = sonPazar(), id = `s-${p}`;
  if (mesgul || !ortakHazir() || (state.shared.romanSayi || []).some(x => x?.id === id)) return;
  mesgul = true;
  try {
    const o = haftaOlgu(p), no = (state.shared.romanSayi || []).filter(Boolean).length + 1, hazir = hazirSayfalar(o, no);
    let sayfalar = hazir, baslik = ["Bardak davası", "Koltuk kimin?", "Gece yarısı yarışı", "Kayıp mama vakası", "Patiler konuşuyor"][no % 5];
    if (state.config.geminiKey) {
      try {
        const r = extractJsonObject(await callGemini(`Bir çiftin (Alperen ve Zeynep) ve iki ev kedisinin haftalık çizgi romanını yaz. Luna siyah beyaz, ukala ve titiz; Ra koyu gri, tembel ve muzip. Altı sayfa, her sayfada üç kare, tek bir komik hikâye haftadan haftaya sürer gibi aksın; sonu haftaya merak bıraksın.
BU HAFTANIN GERÇEK OLAYLARI (yalnız bunları kullan, başka gerçek olay uydurma): biten iş sayısı ${o.is}; ${profileDisplayName()} ${o.spor} gün spor yaptı; pişen dünya yemekleri: ${o.yemek.join(", ") || "yok"}; izlenen film: ${o.film.join(", ") || "yok"}${o.hafta ? "; evde bir bebek bekleniyor" : ""}.
Kedilerin yaramazlıkları serbestçe hayal ürünüdür. Türkçe, sıcak, komik; sağlık, kilo, para ve gebelik riski hakkında şaka yok, kimseyi kırma. Her söz en çok 60 harf, konuşma dili.
kim yalnız şunlardan biri: luna, ra, alperen, zeynep, cift (ikisi birlikte), iki (kediler birlikte).
SADECE JSON: {"baslik":"en çok 26 harf","sayfalar":[{"kareler":[{"kim":"luna","soz":"..."},{"kim":"cift","soz":"..."},{"kim":"ra","soz":"..."}]}]}`, true, { fast: true, maxOutputTokens: 3000, temperature: 1 }));
        sayfalar = sayiCevap(r, hazir);
        const b = temiz(r?.baslik, 60);
        if (b.length > 3 && b.length <= 34) baslik = b;
      } catch (e) { console.warn("Pazar sayısı:", e); }
    }
    if ((state.shared.romanSayi || []).some(x => x?.id === id)) return;
    const veri = { sayfalar: sayfalar.map(kareler => ({ kareler })), yarim: o.yarim };
    if (!await radarYaz(`sayi_${p}`, veri)) return;
    sayiIc.set(id, veri);
    ortakEkle("romanSayi", { id, no, baslik });
    window.kkCiz?.();
  } finally { mesgul = false; }
}
let okunan = { tur: "", id: "", i: 0 };
function sayiSayfalari(s) {
  const v = sayiIc.get(s.id), p = s.id.slice(2);
  return [kapakCiz({ no: s.no, tarih: `${gunYaz(gunEkle(p, -6))} - ${gunYaz(p, { day: "numeric", month: "long", year: "numeric" })}`, baslik: s.baslik }), ...(v ? v.sayfalar.map((x, i) => romanCiz(x.kareler, s.no + i, "sy")) : []), ...(v?.yarim || []).map(yarimCiz)];
}
export async function sayiAc(id = sayilar()[0]?.id) {
  const s = sayilar().find(x => x.id === id);
  if (!s) return;
  okunan = { tur: "sayi", id, i: 0 };
  if (id === sayilar()[0].id) yaz(SAYI_GORULDU, { id });
  window.kkPanel("romanoku");
  if (sayiIc.has(id)) return;
  const v = await radarOku(`sayi_${id.slice(2)}`);
  if (v?.sayfalar) sayiIc.set(id, v); else showToast("Sayfalar şu an gelmedi, internet gelince yeniden aç.");
  if (el("roSayfa") && okunan.id === id) window.kkPanel("romanoku");
}

// ---- oğlunuzun kitabı: her haftanın sözü bir sayfa ----
const bebekSozleri = () => canli(state.shared.bebekSesi).filter(x => x.hafta && x.metin).sort((a, b) => a.hafta - b.hafta);
const kitapVar = () => bebekSozleri().length > 0;
const kitapNotlari = (h) => ["alperen", "zeynep"].map(k => canli(state.shared.kitapNot).find(x => x.id === `${h}-${k}`)).filter(x => x?.metin).map(x => ({ kim: profileDisplayName(x.kim), metin: x.metin }));
const dogdu = () => Boolean(state.shared.pregnancy?.startDate) && getPregnancyProgress().remainingDays <= 0;
function kitapSayfalari() {
  const l = bebekSozleri(), g = dogdu();
  return [kitapKapak({ ad: g ? "Sen gelmeden önce" : "Oğlumuzun kitabı", alt: g ? "Annenle babanın ilk hediyesi" : "Her hafta bir sayfa, doğduğu gün bir kitap" }), ...l.map(x => kitapSayfa({ hafta: x.hafta, metin: x.metin, meyve: haftaMeyvesi(x.hafta), notlar: kitapNotlari(x.hafta) })), ...(g ? [kitapSon({ baslik: "Hoş geldin oğlum", metin: `Bu kitabı sen gelmeden önce, ${l.length} hafta boyunca seni beklerken yazdık. Bundan sonrasını birlikte yazacağız.` })] : [])];
}
export function kitapAc() { okunan = { tur: "kitap", id: "kitap", i: Math.max(0, dogdu() ? 0 : bebekSozleri().length) }; window.kkPanel("romanoku"); }
export function kitapNotYaz() {
  const x = bebekSozleri()[okunan.i - 1], metin = temiz(el("roNot")?.value, 48);
  if (!x || okunan.tur !== "kitap") return;
  el("roNot").value = "";
  ortakEkle("kitapNot", { id: `${x.hafta}-${ben()}`, hafta: x.hafta, kim: ben(), metin });
  window.kkPanel("romanoku");
}

// ---- okuma paneli ----
panelEkle("romanoku", () => {
  const kitap = okunan.tur === "kitap", s = sayilar().find(x => x.id === okunan.id), l = kitap ? kitapSayfalari() : s ? sayiSayfalari(s) : [];
  if (!l.length) return { ad: "🗞️ Pazar sayısı", ic: `<div class="kk-tamam">İlk sayı pazar günü burada.</div>` };
  const i = okunan.i = Math.max(0, Math.min(l.length - 1, okunan.i)), h = kitap ? bebekSozleri()[i - 1] : null, yukleniyor = !kitap && !sayiIc.has(s.id);
  return { ad: kitap ? "📖 Oğlunuzun kitabı" : `🗞️ Sayı ${s.no}`, ic: `<div class="ro-sayfa" id="roSayfa" onclick="romanCevir(1)">${l[i]}</div>
    <div class="ro-cevir"><button class="kk-d" ${i ? "" : "disabled"} onclick="romanCevir(-1)">‹</button><span>${yukleniyor ? "Sayfalar geliyor…" : `${i + 1} / ${l.length}`}</span><button class="kk-d" ${i < l.length - 1 ? "" : "disabled"} onclick="romanCevir(1)">›</button></div>
    ${h ? `<div class="kk-ekle"><input id="roNot" maxlength="48" placeholder="Bu haftaya bir satır ekle" enterkeyhint="done" onkeydown="if(event.key==='Enter')kitapNotYaz()" /><button class="kk-d" onclick="kitapNotYaz()">Ekle</button></div>` : ""}
    <button class="kk-d dolu tam" onclick="romanPaylas('sayfa')">📤 Bu sayfayı paylaş</button>${l.length > 1 && !yukleniyor ? `<button class="kk-d tam" onclick="romanPaylas('hepsi')">🖼️ Bütün ${kitap ? "kitabı" : "sayıyı"} resim olarak al</button>` : ""}
    ${!kitap && sayilar().length > 1 ? `<div class="kk-alt">Arşiv</div>${sayilar().map(x => `<div class="kk-is" role="button" onclick="sayiAc('${escapeHtml(x.id)}')"><span class="kk-ik">🗞️</span><div><b>${escapeHtml(x.baslik)}</b><small>Sayı ${Number(x.no)}, ${gunYaz(x.id.slice(2))}</small></div></div>`).join("")}` : ""}` };
});
export function romanCevir(yon) {
  const n = okunan.tur === "kitap" ? kitapSayfalari().length : sayiSayfalari(sayilar().find(x => x.id === okunan.id)).length;
  if (okunan.i + yon < 0 || okunan.i + yon >= n) return;
  okunan.i += yon;
  window.kkPanel("romanoku");
}

// ---- resim olarak paylaş ----
const gomulu = new Map();
async function gom(adres) {
  if (!gomulu.has(adres)) {
    const b = await (await fetch(adres)).blob();
    gomulu.set(adres, await new Promise((ok, hata) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = hata; r.readAsDataURL(b); }));
  }
  return gomulu.get(adres);
}
async function resimYap(svgMetni, alt) {
  const kap = document.createElement("div");
  kap.innerHTML = svgMetni;
  const s = kap.querySelector("svg");
  s.querySelectorAll(".yu-kirp").forEach(x => x.remove()); // göz kapakları ekranda biçemle gizlenir, resimde olmamalı
  for (const i of s.querySelectorAll("image")) i.setAttribute("href", await gom(i.getAttribute("href")));
  s.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  s.setAttribute("width", "1170");
  s.setAttribute("height", "1056");
  const r = new Image();
  r.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(s))}`;
  await r.decode();
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = 1170;
  c.height = 1116;
  // Safari gömülü kedi resimlerini ilk çizimde boş bırakabilir; kısa bir aradan sonra ikinci kez çizilir.
  x.drawImage(r, 0, 0, 1170, 1056);
  await new Promise(t => setTimeout(t, 120));
  x.fillStyle = "#111";
  x.fillRect(0, 0, 1170, 1116);
  x.drawImage(r, 0, 0, 1170, 1056);
  x.fillStyle = "#fde047";
  x.font = "800 30px Inter, sans-serif";
  x.fillText(alt, 30, 1097);
  return new Promise((ok, hata) => c.toBlob(b => (b ? ok(b) : hata(new Error("resim"))), "image/jpeg", 0.92));
}
let hazirDosya = [], onizleme = "";
panelEkle("paylas", () => ({ ad: "📤 Resim hazır", ic: `<div class="ro-sayfa"><img src="${onizleme}" alt="Paylaşılacak sayfa" /></div><button class="kk-d dolu tam" onclick="romanGonder()">${hazirDosya.length > 1 ? `${hazirDosya.length} resmi gönder` : "Gönder"}</button>` }));
export async function romanGonder() {
  if (navigator.canShare?.({ files: hazirDosya })) {
    try { await navigator.share({ files: hazirDosya }); return true; } catch (e) { if (e?.name === "AbortError") return true; return false; }
  }
  hazirDosya.forEach(f => { const a = document.createElement("a"), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 20000); });
  showToast("Resim indirildi.");
  return true;
}
export async function romanPaylas(ne) {
  const sayfa = ne === "ana" ? [document.querySelector("#yuSahne svg")?.outerHTML] : ne === "yarim" ? [yarimCiz(yarimKare(todayISO()))] : (() => { const l = okunan.tur === "kitap" ? kitapSayfalari() : sayiSayfalari(sayilar().find(x => x.id === okunan.id)); return ne === "hepsi" ? l : [l[okunan.i]]; })();
  if (!sayfa[0]) return;
  if (sayfa.length > 1) showToast("🖼️ Sayfalar resme çevriliyor…");
  try {
    const alt = `${okunan.tur === "kitap" && ne !== "ana" && ne !== "yarim" ? "Oğlumuzun kitabı" : "Arslan Evi"}, ${gunYaz(todayISO(), { day: "numeric", month: "long", year: "numeric" })}`, l = [];
    for (const [i, s] of sayfa.entries()) l.push(new File([await resimYap(s, alt)], `arslan-evi-${i + 1}.jpg`, { type: "image/jpeg" }));
    hazirDosya = l;
  } catch (e) { console.warn("Resim yapılamadı:", e?.message); showToast("Resim yapılamadı, yeniden dener misin?", { type: "error" }); return; }
  // Telefon, hazırlık uzarsa paylaşma ekranını açtırmaz; o zaman ikinci bir dokunuş istenir.
  if (await romanGonder()) return;
  if (onizleme) URL.revokeObjectURL(onizleme);
  onizleme = URL.createObjectURL(hazirDosya[0]);
  window.kkPanel("paylas");
}
