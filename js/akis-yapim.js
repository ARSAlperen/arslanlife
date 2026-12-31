// Haberde geçen film, dizi ve oyunlar: kartın kendi sayfasında afişiyle durur; dokununca film ya da PlayStation bölümündeki sayfası Akış'ın üstünde açılır.
// Kapatınca aynı habere dönülür. Adları derleyici yazar (feed.json `yapimlar`, `oyunlar`); bilgi TMDB'den ve oyun listesinden sayfa açılınca gelir.
import { listedeki } from "./akis-sira.js?v=9.81.2";
import { escapeHtml as e } from "./state.js?v=9.81.2";
import { tmdbAcik, detayGetir, detayIsle, filmBul, esBul, anahtar, filmTur, kucukAfis, platformSimgeler, normTitle, uygun, tik, filmIs, puanSayi, adi, es, tmdb, listeKaydi, filmTazele, ortPuan } from "./film-veri.js?v=9.81.2";
import { tmdbAdaylar } from "./film-oneri.js?v=9.81.2";
import { filmListeyeAl } from "./film.js?v=9.81.2";
import { isPs5EnabledForProfile, psYukle, oyunBul, oyunYa, oynadiMi, paketli, kapak, V } from "./ps-veri.js?v=9.81.2";
import { fiyatSoz } from "./ps-tam.js?v=9.81.2";
import { sureYaz, videoBozuk } from "./akis-cubuk.js?v=9.81.2";
import { yerVar } from "./akis-yer.js?v=9.81.2";
import "./ps-oyun.js?v=9.81.2"; // psOyun işini kaydeder

const bulunan = new Map(); // kart kimliği -> { f: [film ya da null], durum: "bekle" | "tamam" | "hata" }
const duz = (s) => normTitle(s).replace(/^the/, "");
const filmleri = (c) => (tmdbAcik() ? c.yapimlar || [] : []);
const oyunlari = (c) => (isPs5EnabledForProfile() ? c.oyunlar || [] : []);
export const yapimVar = (c) => filmleri(c).length + oyunlari(c).length > 0;
// Üstteki konu sekmeleri. Yeni bir konu (ör. seyahat) buraya bir satır eklenerek gelir: `uyar` kartın o sekmede durup durmayacağını söyler.
// Yapım haberin asıl konusu olmalı: başlıkta ya da özette adı geçmeli ya da haberde birden çok yapım olmalı.
const asil = (c, adlar) => adlar.length > 1 || (adlar.length === 1 && duz(`${c.title} ${c.summary}`).includes(duz(adlar[0])));
const KONU_SEKME = [
  { id: "film", label: "🍿 Film", uyar: (c) => asil(c, (c.yapimlar || []).map(x => x.ad)), acik: () => true },
  { id: "oyun", label: "🎮 Oyun", uyar: (c) => asil(c, c.oyunlar || []), acik: isPs5EnabledForProfile },
  { id: "seyahat", label: "🧳 Seyahat", uyar: (c) => yerVar(c) || c.konu === "Seyahat", acik: () => true }
];
export const konuSekmeleri = () => KONU_SEKME.filter(k => k.acik());
export const konuSekmesi = (id) => konuSekmeleri().find(k => k.id === id);
const satiri = (c, ad) => (c.liste || []).find(x => { const a = duz(x.ad), b = duz(ad); return a === b || (b.length > 4 && a.includes(b)) || (a.length > 4 && b.includes(a)); });
// Haberin listesi zaten bu yapımlardan oluşuyorsa ayrı liste sayfası gerekmez: sırası ve notu burada yazar.
export const listeyiKapsar = (c) => (yapimVar(c) || yerVar(c)) && (c.liste || []).length > 0 && c.liste.every(x => [...filmleri(c).map(y => y.ad), ...oyunlari(c), ...(c.yerler || []).map(y => y.ad)].some(ad => satiri({ liste: [x] }, ad)));
const cesit = (c) => { const f = filmleri(c), dizi = f.filter(x => x.tip === "dizi").length; return { film: f.length - dizi, dizi, oyun: oyunlari(c).length }; };
export function yapimBaslik(c) {
  const { film, dizi, oyun } = cesit(c), l = [film && (film > 1 ? "Filmler" : "Film"), dizi && (dizi > 1 ? "diziler" : "dizi"), oyun && (oyun > 1 ? "oyunlar" : "oyun")].filter(Boolean), s = l.length > 1 ? `${l.slice(0, -1).join(", ")} ve ${l.at(-1)}` : l[0] || "";
  return s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1);
}
export function yapimDugme(c) {
  const { film, dizi, oyun } = cesit(c), n = film + dizi + oyun, ne = !oyun ? (dizi ? (film ? "yapımı" : "diziyi") : "filmi") : film + dizi ? "yapımı" : "oyunu";
  return `<button class="ai-dugme" onclick="event.stopPropagation();akisYapimAc(this)">${n > 1 ? `${n} ` : ""}${n > 1 ? ne : ne.charAt(0).toLocaleUpperCase("tr-TR") + ne.slice(1)} incele${listedeki(c, n)}</button>`;
}

function durumu(f) {
  const v = filmBul(f), o = esBul(f);
  if (v?.status === "izledim") return `<em>${Number(v.myRate) ? `★ ${puanSayi(v.myRate)}` : "İzledin"}</em>`;
  if (v) return "<em>Listende</em>";
  return `<button class="ai-ekle-dugme" ${tik("akisListeme", anahtar(f))} aria-label="${e(f.title)}: listeme ekle">Listeme ekle</button>${o?.status === "izleyecegim" ? `<small>${e(adi(es()))} istiyor</small>` : ""}`;
}
const cerceve = (gorsel, ic, sag, tikla, ad) => `<li class="${sag ? "sagli" : ""}">${tikla ? `<div class="ac" data-akis-no-dbl="1" role="button" tabindex="0" aria-label="${e(ad)}: ayrıntılar" ${tikla}>` : '<div class="ac">'}${gorsel}<div>${ic}</div></div>${sag ? `<div class="sag" data-akis-no-dbl="1">${sag}</div>` : ""}</li>`;
function filmSatiri(c, x, f, bekliyor) {
  const s = satiri(c, x.ad), no = s?.not ? `<p>${e(s.not)}</p>` : "", sira = c.sirali && s?.sira ? `${s.sira}. ` : "";
  if (!f) return cerceve(kucukAfis({ title: x.ad }), `<b>${sira}${e(x.ad)}</b><small>${bekliyor ? "Aranıyor" : "Film listesinde bulunamadı"}</small>${no}`, "", "", x.ad);
  const alt = [duz(f.title) !== duz(x.ad) ? x.ad : "", f.year, filmTur(f) === "tv" ? "dizi" : "film", ortPuan(f)].filter(Boolean).join(", ");
  return cerceve(kucukAfis(f), `<b>${sira}${e(f.title)}</b><small>${e(alt)}</small>${platformSimgeler(f)}${no}`, durumu(f), tik("detay", anahtar(f)), f.title);
}
// Kanal videosunda o bölümün başladığı dakika; dokununca video oradan oynar.
export const anDugme = (c, x) => (c.kisaVideo?.uzun && Number.isFinite(x?.an) && !videoBozuk(c.kisaVideo.video) ? `<button class="ai-an" data-akis-no-dbl="1" onclick="event.stopPropagation();akisIzle('${c.id}',${Math.floor(x.an)})" aria-label="${e(x.ad)}: videoyu buradan izle"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15L20 12z"/></svg>${sureYaz(x.an)}</button>` : "");
function oyunSatiri(c, ad) {
  const o = oyunBul(ad), y = o || oyunYa(ad), s = satiri(c, ad), sira = c.sirali && s?.sira ? `${s.sira}. ` : "";
  const alt = !o ? (V.hazir ? "Katalogda yok · aç ve bak" : "Aranıyor") : [oynadiMi(o) ? "Oynadın" : "", paketli(o) ? "PS Plus paketinde" : ""].filter(Boolean).join(", ");
  return cerceve(kapak(y, 120), `<b>${sira}${e(ad)}</b>${alt ? `<small>${alt}</small>` : ""}${o?.f && !paketli(o) ? `<small>${fiyatSoz(o)}</small>` : ""}${s?.not ? `<p>${e(s.not)}</p>` : ""}${anDugme(c, s)}`, "", tik("psOyun", y.kod, y.ad), ad);
}
export function yapimHtml(c) {
  const b = bulunan.get(c.id), f = filmleri(c), o = oyunlari(c);
  return `<ul class="ai-yapim">${f.map((x, i) => filmSatiri(c, x, b?.f[i], !b || b.durum === "bekle")).join("")}${o.map(ad => oyunSatiri(c, ad)).join("")}</ul>${b?.durum === "hata" ? `<button class="ai-dugme" onclick="event.stopPropagation();akisYapimYenile('${e(c.id)}')">Bilgiler gelmedi, yeniden dene</button>` : ""}
    <div class="ai-yapim-git">${f.length ? `<button class="ai-dugme" onclick="event.stopPropagation();openApp('film')">Film bölümünü aç</button>` : ""}${o.length ? `<button class="ai-dugme" onclick="event.stopPropagation();openApp('ps5')">PlayStation bölümünü aç</button>` : ""}</div>`;
}

// Yanlış film göstermektense göstermemek. Haberdeki yıl çoğu kez yapay zekanın tahminidir: tutarsa güvenilir,
// tutmazsa adı ve türü birebir aynı olan tek yapım ya da yeni çıkan/çıkacak olan alınır.
const kalitePuan = (y) => (Number(y.oy) || 0) * 10 + (y.overview ? 50 : 0) + (y.poster ? 30 : 0) + (Number(y.vote) > 0 ? 20 : 0);
const enIyisi = (arr) => [...arr].sort((a, b) => kalitePuan(b) - kalitePuan(a))[0] || null;
export function yapimSec(l, x, buYil = new Date().getFullYear()) {
  const n = duz(x.ad), tur = x.tip === "dizi" ? "tv" : "movie", adlar = (y) => [y.title, y.originalTitle, y.trAd].filter(Boolean).map(duz);
  const yakin = (y) => Boolean(x.yil && y.year) && Math.abs(Number(y.year) - Number(x.yil)) <= 1, ayniTur = (y) => filmTur(y) === tur;
  const ayni = [...l.filter(y => adlar(y).includes(n))].sort((a, b) => kalitePuan(b) - kalitePuan(a));
  const t = ayni.filter(ayniTur), yeni = t.filter(y => !y.year || Number(y.year) >= buYil - 1);
  return enIyisi(t.filter(yakin)) || (t.length === 1 && t[0]) || (yeni.length === 1 && yeni[0]) || (!x.yil && enIyisi(t)) || enIyisi(ayni.filter(yakin))
    || enIyisi(l.filter(y => ayniTur(y) && (yakin(y) || (!x.yil && Number(y.year) >= buYil - 1)) && adlar(y).some(a => a.length > 3 && n.length > 3 && (a.includes(n) || n.includes(a))))) || null;
}
async function filmiBul(x) {
  const l = await tmdbAdaylar(x.ad, x.yil, x.tip === "dizi" ? "tv" : "movie");
  if (!l) return undefined; // bağlantı yok
  let f = yapimSec(l, x);
  // Haberler yapımı İngilizce adıyla anar; TMDB'nin Türkçe adı ya da özgün (ör. Japonca) adı tutmayabilir: İngilizce adlarla bir daha bakılır.
  if (!f) {
    const en = await tmdb("search/multi", `&language=en-US&query=${encodeURIComponent(x.ad)}`, 6000);
    if (!en) return undefined;
    f = yapimSec((en.results || []).filter(y => y.media_type === "movie" || y.media_type === "tv").map(y => listeKaydi(y)), x);
  }
  if (!f || !uygun(f)) return null;
  const kayitli = filmBul(f);
  if (kayitli) { if (!kayitli.puanT) await filmTazele(kayitli).catch(() => {}); return kayitli; }
  const d = await detayGetir(f);
  let ozet = d?.overview || f.overview || "";
  if (!ozet && f.id) {
    const enD = await tmdb(`${filmTur(f)}/${f.id}`, "&language=en-US", 5000).catch(() => null);
    if (enD?.overview) ozet = enD.overview;
  }
  return d ? detayIsle({ ...f, overview: ozet }, d) : { ...f, overview: ozet };
}
let ciz = () => {};
export const yapimHook = (f) => { ciz = f; };
export async function yapimGetir(c, zorla = false) {
  const b = bulunan.get(c.id);
  if (oyunlari(c).length && !V.hazir) psYukle().then(() => ciz(c.id)).catch(() => {});
  if (!filmleri(c).length || (b && (!zorla || b.durum === "bekle"))) return;
  const yeni = { f: [], durum: "bekle" };
  bulunan.set(c.id, yeni); ciz(c.id);
  const l = await Promise.all(filmleri(c).map(x => filmiBul(x).catch(() => undefined)));
  yeni.f = l; yeni.durum = l.some(x => x === undefined) ? "hata" : "tamam";
  ciz(c.id);
}
filmIs({ akisListeme: (k) => { const f = [...bulunan.values()].flatMap(b => b.f).find(x => x && anahtar(x) === k); if (f) { filmListeyeAl(f); ciz(); } } });
