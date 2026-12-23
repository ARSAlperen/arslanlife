// Dergi'nin ek bölümleri: evden haberler, muhabirlik, eşin seçtiği kapak, hangisi uydurma, zaman makinesi, haber küresi, yılın kitabı, haberi işe çevirme.
// Ortak kayıtlar shared.akisOrtak içindedir (tur: muhabir | kapak | uydurma); fotoğraflar rooms/{oda}/radar/foto_* belgelerinde durur.
import { state, escapeHtml as e, profileDisplayName, partnerProfileId, todayISO } from "./state.js?v=8.45.0";
import { radarOku, radarYaz } from "./firebase.js?v=8.45.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.45.0";
import { showToast } from "./ui.js?v=8.45.0";
import { olaylariGetir } from "./olaylar.js?v=8.45.0";
import { resimAc, kucult } from "./ev-esya.js?v=8.45.0";
import { fiyatIzle } from "./ev.js?v=8.45.0";
import { dunyaSayi, ulkeAdi, bayrak } from "./dunya.js?v=8.45.0";
import { getPregnancyProgress } from "./gebelik.js?v=8.45.0";
import { HARITA } from "./dunya-harita.js?v=8.45.0";
import { eskiOlaylar } from "./akis-bilgi.js?v=8.45.0";
import { sevdikleri } from "./akis-ilgi.js?v=8.45.0";
import * as S from "./akis-sayi.js?v=8.45.0";

let api = {};
export const ekHook = (o) => { api = o; };
const GUN = 86400000;
const ben = () => state.config?.profile || "alperen", esim = () => profileDisplayName(partnerProfileId());
const el = (id) => document.getElementById(id);
const kisa = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const oku = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (x) { console.warn("Akış ekleri:", x); } };
const aiVar = () => Boolean(state.config?.geminiKey);
const anahtarYok = () => { if (aiVar()) return false; showToast("Bunun için Ayarlar'a Gemini anahtarı ekle."); return true; };
const sor = async (parca, n = 1200) => extractJsonObject(await callGemini(Array.isArray(parca) ? parca : [{ text: parca }], true, { maxOutputTokens: n, temperature: 0.7, quick: true }));
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const uzunTarih = (t) => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
const ust = (ad) => `<header class="ak-ust"><button class="ak-geri" onclick="akisGit('dergi')" aria-label="Geri">‹</button><h2>${ad}</h2></header>`;
const bekleSozu = (m) => `<p class="ak-durum">${m}</p>`;

// ---- eşin seçtiği kapak: haftada bir, son seçim geçerlidir ----
const kapakKaydi = (kim) => S.ortak("kapak").find(x => x.kim === kim && x.hafta === S.haftaAdi());
export function akisKapakYap(id) {
  const c = api.kart(id);
  if (!c) return;
  S.ortakYaz([{ id: `kapak-${ben()}-${Date.now()}`, tur: "kapak", kim: ben(), hafta: S.haftaAdi(), kart: { id: c.id, title: kisa(c.title, 120), summary: kisa(c.summary, 340), deep: kisa(c.deep, 1300), image: c.image || "", url: c.url || "", source: c.source || "", category: c.category || "ilginc", isNews: Boolean(c.isNews) } }]);
  showToast(`Bu haftanın kapağı ${esim()} için seçildi.`);
}
export const kapakKarti = (id) => S.ortak("kapak").find(x => x.kart.id === id)?.kart || null;
const kapakCiz = () => { const x = kapakKaydi(partnerProfileId()); return x ? `<button class="ak-eskapak" onclick="akisOku('${x.kart.id}')"><small>${e(esim())} bu haftanın kapağını sana seçti</small><b>${e(x.kart.title)}</b><span>${e(x.kart.summary)}</span></button>` : ""; };

// ---- muhabir sensin ----
const foto = new Map();
let taslak = { foto: "", haber: null, mesgul: false, metin: "" };
async function fotoGetir(id) {
  if (foto.has(id)) return;
  foto.set(id, "");
  const d = await radarOku(`foto_${id}`);
  if (!d?.v) { setTimeout(() => foto.delete(id), 60000); return; }
  foto.set(id, d.v);
  document.querySelectorAll(`[data-ak-foto="${id}"]`).forEach(x => { x.src = d.v; x.hidden = false; });
}
const haberCiz = (h) => {
  if (h.foto) fotoGetir(h.foto);
  return `<article class="ak-evhaber">${h.foto ? `<img data-ak-foto="${h.foto}" alt="" ${foto.get(h.foto) ? `src="${foto.get(h.foto)}"` : "hidden"}>` : ""}<small>Muhabir ${e(profileDisplayName(h.kim))}, ${uzunTarih(h.createdAt)}</small><h4>${e(h.b)}</h4><p>${e(h.m)}</p></article>`;
};
function muhabirCiz() {
  const t = taslak, l = S.ortak("muhabir").slice(0, 12);
  return `<div class="ak-gazete" id="akKaydir">${ust("Muhabir sensin")}
    <p class="ak-acik">Bir fotoğraf ve iki cümle yeter. Haber ${e(esim())} için kapağa çıkar.</p>
    ${t.foto ? `<img class="ak-muhfoto" src="${t.foto}" alt="Seçtiğin fotoğraf">` : ""}
    <label class="ak-dosya">${t.foto ? "Fotoğrafı değiştir" : "Fotoğraf ekle"}<input type="file" accept="image/*" onchange="akisMuhabirFoto(this)"></label>
    <label>Ne oldu?<textarea id="akMuhabir" rows="3" maxlength="400" placeholder="Ra bugün perdeye tırmandı. İnemeyince bana baktı.">${e(t.metin)}</textarea></label>
    ${t.haber ? `<article class="ak-onizle"><h4>${e(t.haber.b)}</h4><p>${e(t.haber.m)}</p></article><div class="ak-ikili"><button class="ak-koyu" onclick="akisMuhabirGonder()">Yayımla</button><button onclick="akisMuhabirYaz()">Yeniden yaz</button></div>` : `<button class="ak-koyu" onclick="akisMuhabirYaz()"${t.mesgul ? " disabled" : ""}>${t.mesgul ? "Yazılıyor" : "Haberi yaz"}</button>`}
    ${l.length ? `<h4>Arşiv</h4>${l.map(haberCiz).join("")}` : ""}</div>`;
}
const metniAl = () => { taslak.metin = kisa(el("akMuhabir")?.value ?? taslak.metin, 400); };
export async function akisMuhabirFoto(g) {
  const d = g.files?.[0];
  if (!d) return;
  metniAl();
  try { taslak.foto = kucult(await resimAc(d), 900, 0.72); } catch { showToast("Bu fotoğraf açılamadı."); }
  api.ciz();
}
export async function akisMuhabirYaz() {
  metniAl();
  if (taslak.metin.length < 8) { showToast("Ne olduğunu bir iki cümleyle yaz."); return; }
  taslak.haber = null;
  // Anahtar yoksa kişinin kendi cümleleri haber olur.
  const [ilk, ...kalan] = taslak.metin.split(/(?<=[.!?])\s+/), kendi = { b: kisa(ilk.replace(/[.]$/, ""), 90), m: kisa(kalan.join(" ") || ilk, 400) };
  if (!aiVar()) { taslak.haber = kendi; api.ciz(); return; }
  taslak.mesgul = true; api.ciz();
  try {
    const r = await sor(`Bir çiftin ev gazetesi için kısa haber yaz. Olay: "${taslak.metin}". Muhabir: ${profileDisplayName()}.
Ciddi bir gazete dilini günlük olaya uygulayarak sıcak bir mizah yap. Yalnız anlatılanı kullan, olay ekleme, kimseyi küçük düşürme.
b: başlık (en çok 9 kelime), m: 2-3 cümle.
SADECE JSON: {"b":"","m":""}`, 500);
    taslak.haber = r?.b && r.m ? { b: kisa(r.b, 100), m: kisa(r.m, 420) } : kendi;
  } catch (x) { taslak.haber = kendi; console.warn("Muhabir:", x); }
  taslak.mesgul = false; api.ciz();
}
export async function akisMuhabirGonder() {
  const t = taslak, id = Date.now();
  if (!t.haber || t.mesgul) return;
  t.mesgul = true;
  if (t.foto && !await radarYaz(`foto_${id}`, { v: t.foto, updatedAt: id })) { t.mesgul = false; showToast("Fotoğraf gönderilemedi, internet gelince yeniden dene."); return; }
  if (t.foto) foto.set(id, t.foto);
  S.ortakYaz([{ id: `muhabir-${id}`, tur: "muhabir", kim: ben(), b: t.haber.b, m: t.haber.m, ...(t.foto ? { foto: id } : {}) }]);
  taslak = { foto: "", haber: null, mesgul: false, metin: "" };
  showToast("Haberin yayımlandı."); api.git("dergi");
}

// ---- Arslan ailesinden haberler: zaman çizgisindeki kayıtlardan, yapay zekaya hiçbir şey gitmeden ----
let olaylar = null, olayTs = 0;
async function olaylariTazele() {
  if (Date.now() - olayTs < 10 * 60000) return;
  olayTs = Date.now();
  olaylar = await olaylariGetir(80);
  if (api.ekran?.() === "dergi") api.ciz();
}
export function evHaberleri(l = olaylar || [], t = Date.now()) {
  const yeni = l.filter(o => t - o.ts < 36 * 3600000), ad = (o) => profileDisplayName(o.by), out = [], sec = (a, x) => a[x % a.length], say = (k) => yeni.filter(o => o.modul === k);
  const sp = say("spor").find(o => o.tip === "antrenman");
  if (sp) out.push([sec([`${ad(sp)} salonda sahneye çıktı`, `Demirler ${ad(sp)} ile yeniden karşılaştı`], sp.ts), `${sp.baslik}: ${sp.ayrinti.replaceAll(" • ", ", ")}.`]);
  const g = say("liste").filter(o => o.tip === "gorev");
  if (g.length) { const kisi = [...new Set(g.map(ad))]; out.push([sec(["Yapılacaklar listesi kan kaybediyor", "Listede çözülme başladı"], g.length), `Son bir buçuk günde ${g.length} iş bitti. Bitiren: ${kisi.join(" ve ")}.`]); }
  const k = say("kitap")[0];
  if (k) out.push([`${ad(k)} bir kitabı daha devirdi`, `"${k.baslik}" okundu rafına kalktı.`]);
  const og = say("beslenme").filter(o => o.tip === "ogun");
  if (og.length) out.push(["Mutfaktan son dakika", `${og.length > 1 ? `${og.length} öğün kayda geçti, sonuncusu` : "Kayda geçen öğün"}: ${og[0].baslik}.`]);
  const d = canli(state.shared.dunya).filter(x => x.tur === "yapildi").sort((a, b) => String(b.tarih).localeCompare(String(a.tarih)))[0];
  if (d && t - new Date(`${d.tarih}T12:00:00`).getTime() < 3 * GUN) out.push([`Evde ${ulkeAdi(d.ulke)} rüzgarı`, `Sofrada ${d.yemek} vardı.`]);
  const gezi = canli(state.shared.trips).filter(x => x.startDate >= todayISO()).sort((a, b) => a.startDate.localeCompare(b.startDate))[0], kalan = gezi ? Math.round((new Date(`${gezi.startDate}T12:00:00`) - new Date(`${todayISO()}T12:00:00`)) / GUN) : 99;
  if (kalan < 31) out.push([kalan ? `Bavullar için geri sayım: ${kalan} gün` : "Aile yola çıkıyor", `Rota: ${gezi.title || gezi.destination}.`]);
  return out.slice(0, 4).map(([b, m]) => ({ b, m: kisa(m, 200) }));
}

// ---- hangisi uydurma ----
export async function uydurmaKur() {
  const id = `uydurma-${todayISO()}`;
  if (!aiVar() || S.ortakBul(id)) return false;
  const l = api.liste().filter(c => c.isNews && !S.agirMi(c) && c.dil !== "en" && ["bilim", "ilginc", "teknoloji", "dunya", "spor"].includes(c.category)).slice(0, 26);
  if (l.length < 6) return false;
  const r = await sor(`İki kişilik "hangisi uydurma" oyunu. Aşağıdaki GERÇEK haberlerden en inanılmaz görünen iki tanesini seç (gercek: sıra numaraları) ve onların arasına saklanacak bir UYDURMA başlık yaz.
Uydurma: inandırıcı, eğlenceli, zararsız; gerçek bir kişi, şirket, parti, sağlık önerisi ya da felaket içermesin. gercekler ve uydurma aynı üslupta, en çok 12 kelime. neden: uydurmanın neden doğru olmadığı, bir cümle.
SADECE JSON: {"gercek":[{"i":0,"b":""},{"i":0,"b":""}],"uydurma":"","neden":""}
HABERLER: ${JSON.stringify(l.map((c, i) => ({ i, b: c.title, m: kisa(c.summary, 140) })))}`, 700);
  const g = (Array.isArray(r?.gercek) ? r.gercek : []).filter(x => l[x?.i] && x.b).slice(0, 2);
  if (g.length < 2 || g[0].i === g[1].i || !r.uydurma || S.ortakBul(id)) return false;
  const s = Number(todayISO().slice(-2)) * 7 % 3, sec = g.map(x => ({ b: kisa(x.b, 120), url: l[x.i].url || "" }));
  sec.splice(s, 0, { b: kisa(r.uydurma, 120), url: "" });
  S.ortakYaz([{ id, tur: "uydurma", sec, s, neden: kisa(r.neden, 200), oy: {} }]);
  return true;
}
export function akisUydurma(id, s) { const t = S.ortakBul(id); if (t && !t.oy?.[ben()]) S.ortakYaz([{ ...t, oy: { ...t.oy, [ben()]: { s, ts: Date.now() } } }]); api.ciz(); }
export function uydurmaSkor() { const l = S.ortak("uydurma"), n = (k) => l.filter(x => x.oy?.[k]?.s === x.s).length; return { ben: n(ben()), es: n(partnerProfileId()) }; }
function uydurmaCiz() {
  const x = S.ortakBul(`uydurma-${todayISO()}`);
  if (!x) return "";
  const o = x.oy?.[ben()], p = x.oy?.[partnerProfileId()], sk = uydurmaSkor();
  return `<section class="ak-tahmin ak-uydurma"><h5>Hangisi uydurma?</h5>${o ? `<p><b>${o.s === x.s ? "Yakaladın." : "Bu sefer seni kandırdı."}</b> ${e(x.neden)}</p>${x.sec.map((y, i) => `<p>${i === x.s ? `Uydurma: ${e(y.b)}` : y.url ? `Gerçek: <a href="${e(y.url)}" target="_blank" rel="noopener">${e(y.b)}</a>` : `Gerçek: ${e(y.b)}`}</p>`).join("")}<small>${p ? `${e(esim())} ${p.s === x.s ? "de yakaladı" : "kandı"}. ` : `${e(esim())} henüz seçmedi. `}Toplam: sen ${sk.ben}, ${e(esim())} ${sk.es}</small>` : `<p>İkisi bugünün gerçek haberi, biri uydurma.</p><div class="ak-secenek dikey">${x.sec.map((y, i) => `<button onclick="akisUydurma('${x.id}',${i})">${e(y.b)}</button>`).join("")}</div>`}</section>`;
}

// ---- zaman makinesi ----
const ZAMAN = "arslanlife_akis_zaman";
let zaman = { yil: "gecmis", mesgul: false, hata: "" };
const gelecekTarih = () => { const d = state.shared?.pregnancy?.startDate ? new Date(`${getPregnancyProgress().dueISO}T12:00:00`) : null; if (!d || isNaN(d)) return null; d.setFullYear(d.getFullYear() + 18); return d; };
const zamanOku = () => { const d = oku(ZAMAN); return d?.gun === todayISO() ? d : { gun: todayISO() }; };
export function akisZaman(yil) { zaman = { yil, mesgul: false, hata: "" }; api.ciz(); if (!zamanOku()[yil]) zamanKur(yil); }
async function zamanKur(yil) {
  if (zaman.mesgul) return;
  zaman.mesgul = true; api.ciz();
  try {
    let s = null;
    if (yil === "gecmis") {
      const l = await eskiOlaylar(new Date().getFullYear() - 100);
      if (!l.length) throw new Error("kayıt yok");
      s = { ad: "Yüz yıl öncesinin gündemi", alt: "Olaylar Vikipedi'den, bugünün tarihinde yaşandı.", l: l.map(x => ({ b: `${x.yil}: ${kisa(x.t, 90)}`, m: kisa(x.d, 320), url: x.url })) };
      if (aiVar()) try {
        const r = await sor(`Aşağıdaki gerçek olayları, o günlerin Türk gazetelerinin ağırbaşlı ama anlaşılır diliyle kısa haberlere çevir. Yalnız verilen bilgiyi kullan. b (en çok 9 kelime), m (2 cümle).
SADECE JSON: {"l":[{"i":0,"b":"","m":""}]}
${JSON.stringify(l.map((x, i) => ({ i, yil: x.yil, olay: x.t, bilgi: kisa(x.d, 500) })))}`, 1600);
        (r?.l || []).forEach(x => { if (s.l[x?.i] && x.b && x.m) Object.assign(s.l[x.i], { b: `${l[x.i].yil}: ${kisa(x.b, 90)}`, m: kisa(x.m, 340) }); });
      } catch (x) { console.warn("Zaman makinesi:", x); }
    } else {
      const d = gelecekTarih();
      if (!aiVar()) throw new Error("anahtar");
      const r = await sor(`${uzunTarih(d)} tarihli HAYALİ bir gazetenin ön sayfasını yaz. O gün bir çiftin oğlu 18 yaşına giriyor. Umutlu, zeki, inandırıcı ve biraz esprili bir gelecek; gerçek kişi, parti ya da şirket adı kullanma, felaket yazma.
Beş haber: bilim, Ankara'da günlük hayat, spor, teknoloji ve sonuncusu "18 yaşına giren oğlan" haberi. b (en çok 9 kelime), m (2 cümle).
Bugünün gündeminden esinlen: ${JSON.stringify(api.liste().filter(c => c.isNews && !S.agirMi(c)).slice(0, 8).map(c => c.title))}
SADECE JSON: {"l":[{"b":"","m":""}]}`, 1600);
      const l = (Array.isArray(r?.l) ? r.l : []).filter(x => x?.b && x.m).slice(0, 5);
      if (l.length < 3) throw new Error("eksik cevap");
      s = { ad: uzunTarih(d), alt: "Oğlunuzun 18. doğum günü. Buradaki her şey hayal.", l: l.map(x => ({ b: kisa(x.b, 100), m: kisa(x.m, 340) })) };
    }
    yaz(ZAMAN, { ...zamanOku(), [yil]: s });
  } catch (x) { zaman.hata = x.message === "anahtar" ? "Gelecek sayısı için Ayarlar'a Gemini anahtarı ekle." : "Bu sayı şu an hazırlanamadı."; console.warn("Zaman makinesi:", x); }
  zaman.mesgul = false;
  if (api.ekran?.() === "zaman") api.ciz();
}
function zamanCiz() {
  const s = zamanOku()[zaman.yil], g = gelecekTarih();
  return `<div class="ak-gazete ak-zaman ${zaman.yil}" id="akKaydir">${ust("Zaman makinesi")}
    <div class="ak-ikili"><button class="${zaman.yil === "gecmis" ? "ak-koyu" : ""}" onclick="akisZaman('gecmis')">${new Date().getFullYear() - 100} dolayları</button>${g ? `<button class="${zaman.yil === "gelecek" ? "ak-koyu" : ""}" onclick="akisZaman('gelecek')">${g.getFullYear()}</button>` : ""}</div>
    ${s ? `<article><small>${e(s.alt)}</small><h1>${e(s.ad)}</h1>${s.l.map(x => `<h4>${e(x.b)}</h4><p>${e(x.m)}</p>${x.url ? `<p><a href="${e(x.url)}" target="_blank" rel="noopener">Kaynağı</a></p>` : ""}`).join("")}</article>` : zaman.hata ? `${bekleSozu(zaman.hata)}<button class="ak-koyu" onclick="akisZaman('${zaman.yil}')">Yeniden dene</button>` : bekleSozu("Sayı basılıyor.")}</div>`;
}

// ---- haber küresi ----
// Harita düz çizimdir: x = 477 + 2,75 * boylam, y = 260 - 3,06 * enlem. Buradan küreye geri açılır.
const RAD = Math.PI / 180;
let cokgen = null, kure = { b: 35, e: 25, ulke: "", hiz: 0 };
const cokgenler = () => (cokgen ||= Object.entries(HARITA).map(([k, [x, y, d]]) => ({ k, orta: [(x - 477) / 2.75, (260 - y) / 3.06], l: d.split("M").filter(Boolean).map(p => {
  const n = p.replace("z", "").split("l"), [bx, by] = n[0].trim().split(/[ ,]+/).map(Number), out = [[bx, by]], f = (n[1] || "").match(/-?\d+(?:\.\d+)?/g)?.map(Number) || [];
  for (let i = 0, a = bx, c = by; i + 1 < f.length; i += 2) { a += f[i]; c += f[i + 1]; out.push([a, c]); }
  return out.map(([a, c]) => [(a - 477) / 2.75 * RAD, Math.max(-88, Math.min(88, (260 - c) / 3.06)) * RAD]);
}) })));
const EK_AD = { US: "abd|amerika|trump|beyaz saray|washington|new york|nasa", GB: "ingiltere|birleşik krallık|londra", PS: "gazze|filistin|batı şeria", RU: "rusya|rus|moskova|kremlin|putin", IL: "israil|netanyahu", UA: "ukrayna|kiev|zelenski", CN: "çin|pekin", TR: "türkiye|ankara|istanbul|izmir", KR: "güney kore|seul", KP: "kuzey kore", CD: "kongo demokratik", CZ: "çekya|prag", FR: "fransa|paris|macron", DE: "almanya|berlin", IT: "italya|roma", ES: "ispanya|madrid", JP: "japonya|tokyo", GR: "yunanistan|atina" };
let adlar = null;
const ulkeDuzen = () => (adlar ||= Object.keys(HARITA).map(k => { const ad = EK_AD[k] || ulkeAdi(k).toLocaleLowerCase("tr").replace(/[.*+?^${}()[\]\\]/g, "\\$&"); return [k, new RegExp(`(?<![\\p{L}])(?:${ad})(?=$|[^\\p{L}]|(?:l[ıiuü])(?![\\p{L}]))`, "u")]; }));
export function ulkeleri(metin) { const m = String(metin || "").toLocaleLowerCase("tr"); return ulkeDuzen().filter(([, r]) => r.test(m)).map(([k]) => k); }
function kureVerisi() {
  const haber = {}, gezi = new Set(canli(state.shared.trips).filter(t => (t.endDate || t.startDate || "9") < todayISO()).flatMap(t => ulkeleri(`${t.destination || ""} ${t.title || ""}`)));
  api.liste().filter(c => c.isNews && Date.now() - c.publishedAt < 3 * GUN).forEach(c => ulkeleri(c.title).forEach(k => (haber[k] ||= []).push(c)));
  return { haber, gezi, yemek: dunyaSayi() };
}
let kv = null, kureRaf = 0;
function kureCiz() {
  kv = kureVerisi();
  const l = Object.entries(kv.haber).sort((a, b) => b[1].length - a[1].length), k = kure.ulke, h = kv.haber[k] || [];
  return `<div class="ak-gazete ak-kure" id="akKaydir">${ust("Haber küresi")}<canvas id="akKure" aria-label="Dünya küresi. Sürükleyerek çevir, ülkeye dokun."></canvas>
    <p class="ak-kureren"><i style="background:#ffb454"></i>haber var <i style="background:#5fd0a5"></i>gittiniz <i style="background:#f08bb4"></i>yemeğini yaptınız</p>
    ${k ? `<h4>${bayrak(k)} ${e(ulkeAdi(k))}</h4><p class="ak-acik">${[kv.gezi.has(k) ? "Buraya gittiniz." : "", kv.yemek[k] ? `Bu ülkeden ${kv.yemek[k]} yemek yaptınız.` : ""].filter(Boolean).join(" ")}${h.length ? "" : " Son üç günde burası için haber yok."}</p>${h.slice(0, 8).map(c => `<button class="ak-kurehaber" onclick="openAkisDetail('${c.id}')">${e(c.title)}</button>`).join("")}` : `<p class="ak-acik">Küreyi çevir, bir ülkeye dokun.</p>`}
    <div class="ak-secenek">${l.slice(0, 10).map(([u, x]) => `<button onclick="akisUlke('${u}')">${bayrak(u)} ${e(ulkeAdi(u))} ${x.length}</button>`).join("")}</div></div>`;
}
export function akisUlke(k) { const u = cokgenler().find(x => x.k === k); if (u) Object.assign(kure, { b: u.orta[0], e: Math.max(-55, Math.min(55, u.orta[1])) }); kure.ulke = k; api.ciz(); }
function kureBoya() {
  const c = el("akKure");
  if (!c) return;
  const w = c.clientWidth, o = Math.min(3, devicePixelRatio || 1), R = w * 0.47, x = c.getContext("2d"), b0 = kure.b * RAD, e0 = kure.e * RAD, S0 = Math.sin(e0), C0 = Math.cos(e0);
  if (c.width !== Math.round(w * o)) { c.width = c.height = Math.round(w * o); c.style.height = `${w}px`; }
  x.setTransform(o, 0, 0, o, w / 2 * o, w / 2 * o);
  x.clearRect(-w, -w, 2 * w, 2 * w);
  const g = x.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
  g.addColorStop(0, "#2a4a78"); g.addColorStop(1, "#0d1a33");
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, R, 0, 7); x.fill();
  kure.yol = [];
  cokgenler().forEach(u => {
    const p = new Path2D(); let var1 = false;
    u.l.forEach(l => {
      const n = l.map(([b, en]) => { const cb = Math.cos(en), d = b - b0, z = S0 * Math.sin(en) + C0 * cb * Math.cos(d); return [cb * Math.sin(d), -(C0 * Math.sin(en) - S0 * cb * Math.cos(d)), z]; });
      if (!n.some(q => q[2] > 0)) return;
      var1 = true;
      // Arkada kalan nokta kürenin kenarına çekilir.
      n.forEach(([a, c2, z], i) => { const m = z > 0 ? 1 : 1 / (Math.hypot(a, c2) || 1); p[i ? "lineTo" : "moveTo"](a * m * R, c2 * m * R); });
      p.closePath();
    });
    if (!var1) return;
    const haber = kv?.haber[u.k]?.length || 0;
    x.fillStyle = u.k === kure.ulke ? "#ffffff" : haber ? `rgba(255,180,84,${Math.min(1, 0.55 + haber * 0.09)})` : kv?.gezi.has(u.k) ? "#5fd0a5" : kv?.yemek[u.k] ? "#f08bb4" : "#48618c";
    x.fill(p);
    // Haberi olan ülkede gezi ve yemek kenar çizgisiyle görünür.
    const cizgi = haber && (kv.gezi.has(u.k) ? "#5fd0a5" : kv.yemek[u.k] ? "#f08bb4" : "");
    x.strokeStyle = cizgi || "#0d1a33"; x.lineWidth = cizgi ? 2 : 0.6; x.stroke(p);
    kure.yol.push([u.k, p]);
  });
}
function kureKur() {
  const c = el("akKure");
  if (!c) return;
  kureBoya();
  let s = null;
  const boya = () => { cancelAnimationFrame(kureRaf); kureRaf = requestAnimationFrame(kureBoya); };
  c.onpointerdown = (v) => { s = { x: v.clientX, y: v.clientY, b: kure.b, e: kure.e, git: 0 }; c.setPointerCapture?.(v.pointerId); };
  c.onpointermove = (v) => { if (!s) return; const dx = v.clientX - s.x, dy = v.clientY - s.y, k = 110 / c.clientWidth; s.git = Math.max(s.git, Math.hypot(dx, dy)); kure.b = s.b - dx * k; kure.e = Math.max(-75, Math.min(75, s.e + dy * k)); boya(); };
  c.onpointerup = (v) => {
    const dokunus = s && s.git < 8; s = null;
    if (!dokunus) return;
    const r = c.getBoundingClientRect(), x = c.getContext("2d"), o = c.width / c.clientWidth, u = kure.yol.findLast(([, p]) => x.isPointInPath(p, (v.clientX - r.left) * o, (v.clientY - r.top) * o));
    if (u) { kure.ulke = u[0]; api.ciz(); }
  };
  c.onpointercancel = () => { s = null; };
}

// ---- yılın kitabı ----
function kitapIc() {
  const yil = new Date().getFullYear(), bu = (x) => new Date(x.createdAt).getFullYear() === yil, g = S.gazeteler().filter(bu).reverse(), m = S.ortak("muhabir").filter(bu).reverse(), k = S.ortak("kapak").filter(bu).reverse(), so = S.ortak("sofra").filter(bu).reverse(), sk = S.tahminSkor(), uy = uydurmaSkor(), konu = sevdikleri(6).map(x => x.ad), ark = oku("arslanlife_akis_arsiv") || [];
  const ay = {}; ark.filter(x => new Date(x.ts).getFullYear() === yil).reverse().forEach(x => { const a = new Date(x.ts).toLocaleDateString("tr-TR", { month: "long" }); (ay[a] ||= []).push(x); });
  m.forEach(h => { if (h.foto) fotoGetir(h.foto); });
  const bol = (ad, ic) => (ic ? `<section><h2>${ad}</h2>${ic}</section>` : "");
  return `<header><small>Arslan ailesi</small><h1>${yil} yılının kitabı</h1><p>${[g.length && `${g.length} gazete`, m.length && `${m.length} ev haberi`, k.length && `${k.length} kapak seçimi`].filter(Boolean).join(", ") || "Bu kitap siz okudukça dolacak."}</p></header>
    ${bol("Merak ettiklerimiz", konu.length ? `<p>${e(profileDisplayName())} bu yıl en çok bunları okudu: ${e(konu.join(", "))}.</p>` : "")}
    ${bol("Evden haberler", m.map(haberCiz).join(""))}
    ${bol("Oğlumuza gazeteler", g.map(x => `<article><small>${uzunTarih(`${x.hafta}T12:00:00`)} haftası</small><h4>${e(x.manset)}</h4><p>${e(x.giris)}</p>${x.haberler.map(y => `<p><b>${e(y.b)}.</b> ${e(y.m)}</p>`).join("")}${Object.entries(x.notlar || {}).map(([p, n]) => `<p><i>${e(profileDisplayName(p))}: ${e(n.m)}</i></p>`).join("")}</article>`).join(""))}
    ${bol("Birbirimize seçtiğimiz kapaklar", k.map(x => `<p><b>${e(profileDisplayName(x.kim))}:</b> ${e(x.kart.title)}</p>`).join(""))}
    ${bol("Sofrada konuştuklarımız", so.slice(-30).map(x => `<p>${e(x.soru)}</p>`).join(""))}
    ${bol("Ay ay okuduklarım", Object.entries(ay).map(([a, l]) => `<h4>${a}</h4>${l.slice(0, 8).map(x => `<p>${e(x.t)}</p>`).join("")}`).join(""))}
    ${bol("Skor", sk.top || uy.ben || uy.es ? `<p>Bilinen tahmin: ${e(profileDisplayName())} ${sk.ben}, ${e(esim())} ${sk.es}. Yakalanan uydurma haber: ${e(profileDisplayName())} ${uy.ben}, ${e(esim())} ${uy.es}.</p>` : "")}`;
}
const yilKitapCiz = () => `<div class="ak-gazete ak-kitap" id="akKaydir">${ust("Yılın kitabı")}<div class="ak-ikili"><button class="ak-koyu" onclick="akisKitapYazdir()">Yazdır</button><button onclick="akisKitapPaylas()">Dosya olarak paylaş</button></div><div id="akKitap">${kitapIc()}</div></div>`;
export function akisKitapYazdir() {
  const k = document.createElement("div");
  k.id = "akBaski"; k.innerHTML = el("akKitap")?.innerHTML || "";
  document.body.append(k); document.body.classList.add("ak-baski");
  const bit = () => { k.remove(); document.body.classList.remove("ak-baski"); };
  addEventListener("afterprint", bit, { once: true });
  try { window.print(); } catch { bit(); }
  setTimeout(bit, 60000);
}
export async function akisKitapPaylas() {
  const yil = new Date().getFullYear(), html = `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${yil} yılının kitabı</title><style>body{font:18px/1.55 Georgia,serif;max-width:680px;margin:40px auto;padding:0 22px;color:#241f1a}h1{font-size:42px;line-height:1.1}h2{margin-top:48px;border-top:2px solid;padding-top:14px;break-after:avoid}h4{font-size:21px;margin:20px 0 4px}p{margin:4px 0 10px}small{color:#75695c}img{width:100%;border-radius:6px}article{break-inside:avoid}[hidden]{display:none}</style>${el("akKitap")?.innerHTML || ""}</html>`;
  const f = new File([html], `yilin-kitabi-${yil}.html`, { type: "text/html" });
  try {
    if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: `${yil} yılının kitabı` }); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  } catch (x) { if (x.name !== "AbortError") showToast("Dosya paylaşılamadı."); }
}

// ---- haber iş yapsın: JARVIS en çok üç iş önerir, dokununca olur ----
const isler = {};
export async function isOner(c) {
  if (isler[c.id] || !aiVar()) return;
  isler[c.id] = { bekle: 1 };
  try {
    const r = await sor(`Bugün ${todayISO()}. Aşağıdaki haberden okurun GERÇEKTEN yapabileceği en çok üç iş çıkar. İş yoksa boş liste ver, zorlama.
tur "gorev": bir gün içinde yapılacak iş (metin, tarih). tur "etkinlik": haberde tarihi yazan etkinlik, maç, son başvuru, yayın günü (metin, tarih, varsa saat ve yer). tur "fiyat": haberde geçen, satın alınabilir belirli bir ürün (metin: ürün adı).
Tarih YYYY-MM-DD ve bugünden önce olamaz; haberde yazmayan tarihi uydurma, gorev için uygun gün seç.
SADECE JSON: {"l":[{"tur":"","metin":"","tarih":"","saat":"","yer":""}]}
HABER: ${c.title}. ${kisa(c.deep || c.summary, 1200)}`, 600);
    isler[c.id] = { l: (Array.isArray(r?.l) ? r.l : []).filter(x => kisa(x?.metin, 90) && (x.tur === "fiyat" || (["gorev", "etkinlik"].includes(x.tur) && /^\d{4}-\d\d-\d\d$/.test(x.tarih) && x.tarih >= todayISO()))).slice(0, 3).map(x => ({ tur: x.tur, metin: kisa(x.metin, 90), tarih: x.tarih || "", saat: /^\d\d:\d\d$/.test(x.saat) ? x.saat : "", yer: kisa(x.yer, 60) })) };
  } catch (x) { delete isler[c.id]; console.warn("Haber işi:", x); }
}
const gunYaz = (t) => new Date(`${t}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
export function isOneriCiz(id) {
  const x = isler[id];
  if (!aiVar()) return "";
  if (!x || x.bekle) return `<p class="ak-isoneri">JARVIS bu haberden iş çıkarıyor.</p>`;
  if (!x.l.length) return `<p class="ak-isoneri">Bu haberden çıkan hazır bir iş yok. Aşağıdan kendin aktarabilirsin.</p>`;
  return `<div class="ak-isoneri">${x.l.map((y, i) => `<button${y.oldu ? " disabled" : ""} onclick="akisIsYap('${id}',${i})"><b>${{ gorev: "Göreve ekle", etkinlik: "Takvime ekle", fiyat: "Fiyatını izle" }[y.tur]}${y.oldu ? ", eklendi" : ""}</b>${e(y.metin)}${y.tarih ? `, ${gunYaz(y.tarih)}` : ""}${y.saat ? ` ${y.saat}` : ""}</button>`).join("")}</div>`;
}
export async function akisIsYap(id, i) {
  const y = isler[id]?.l?.[i];
  if (!y || y.oldu) return;
  y.oldu = 1;
  if (y.tur === "fiyat") { fiyatIzle(y.metin); showToast(`"${y.metin}" fiyat radarında.`); }
  else await window.jarvisYaptir(y.tur === "gorev" ? { is: "gorev_ekle", metin: y.metin, tarih: y.tarih, kime: profileDisplayName() } : { is: "etkinlik_ekle", baslik: y.metin, tarih: y.tarih, saat: y.saat, yer: y.yer, tur: "Etkinlik" }, "");
  api.isYenile?.();
}

// ---- Dergi'ye eklenen parçalar ----
export function ekUst() {
  const h = S.ortak("muhabir").find(x => x.kim !== ben() && Date.now() - x.createdAt < 2 * GUN);
  return `${kapakCiz()}${h ? haberCiz(h) : ""}`;
}
export function ekOrta() {
  olaylariTazele().catch(x => console.warn("Ev haberleri:", x));
  const l = evHaberleri();
  return `${l.length ? `<section class="ak-ev"><h5>Arslan ailesinden</h5>${l.map(x => `<h4>${e(x.b)}</h4><p>${e(x.m)}</p>`).join("")}</section>` : ""}${uydurmaCiz()}`;
}
export const ekKapilar = () => `<button onclick="akisGit('muhabir')"><b>Muhabir sensin</b><span>Evden haber geç</span></button>
      <button onclick="akisGit('kure')"><b>Haber küresi</b><span>Ülke ülke gündem</span></button>
      <button onclick="akisGit('zaman');akisZaman('gecmis')"><b>Zaman makinesi</b><span>Yüz yıl önce, 18 yıl sonra</span></button>
      <button onclick="akisGit('yilkitap')"><b>Yılın kitabı</b><span>Biriken her şey, basılabilir</span></button>`;
export const EK_EKRAN = { muhabir: [muhabirCiz], zaman: [zamanCiz], kure: [kureCiz, kureKur], yilkitap: [yilKitapCiz] };
