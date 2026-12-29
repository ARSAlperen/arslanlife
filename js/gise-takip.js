// Sanatçı takibi: filmdeki gibi kişi seçilir. Arama (fotoğraflı), Takip ettiklerim ve kişinin sayfası.
// Takip kaydı gise listesindedir; bildirimi scripts/gise_kisisel.py yalnız yeni açıklanan Ankara tarihi için yollar.
import { state, todayISO } from "./state.js?v=9.48.10";
import { tik, filmIs, tmdb, tmdbAcik } from "./film-veri.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";
import { sayfaAc, sayfaCiz, bas, afis, satir, trSatir, e } from "./gise.js?v=9.48.10";
import { V, TR, trYukle, trBul, giseYaz, giseCiz, kayitlar, canli, zevkler, ben, es, adi, duz, kisaGun, goreceli, ilkSeans, TUR_AD } from "./gise-veri.js?v=9.48.10";

export const takiplerim = (kim = ben()) => kayitlar("takip").filter(t => t.kim === kim && !t.birak);
const kaydim = (ad) => takiplerim().find(t => duz(t.ad) === duz(ad));
// Saat başı taramasıyla (scripts/gise_kisisel.py) aynı kural: "&/ve/and", "Korosu/Koro", bitişik yazım, sözcük sırası.
const ESLER = { korosu: "koro", orkestrasi: "orkestra", toplulugu: "topluluk", grubu: "grup" };
const sozler = (s) => duz(String(s).replace(/&/g, " ve ")).split(" ").filter(x => x && x !== "ve" && x !== "and").map(x => ESLER[x] || x);
export function gecer(ad, yazi) {
  const a = sozler(ad), t = sozler(yazi), n = a.length, sirali = [...a].sort().join(" "), bitisik = [a.join(""), duz(ad).replace(/ /g, "")].filter(b => b.length >= 6);
  if (!n) return false;
  return t.some((_, i) => (i + n <= t.length && t.slice(i, i + n).sort().join(" ") === sirali) || [1, 2, 3, 4].some(u => bitisik.includes(t.slice(i, i + u).join(""))));
}
const SEHIR_ADLARI = ["viyana vienna wien", "munih munich", "londra london", "roma rome", "venedik venice", "floransa florence", "milano milan", "napoli naples", "prag prague praha", "budapeste budapest", "varsova warsaw", "krakov krakow", "lizbon lisbon", "barselona barcelona", "kopenhag copenhagen", "stokholm stockholm", "cenevre geneva", "zurih zurich", "bruksel brussels", "koln cologne", "atina athens", "selanik thessaloniki", "sofya sofia", "belgrad belgrade", "bukres bucharest", "saraybosna sarajevo", "uskup skopje", "tiflis tbilisi", "moskova moscow", "kahire cairo", "marsilya marseille", "nurnberg nuremberg", "torino turin"];
const sehirIz = (s) => SEHIR_ADLARI.find(g => g.split(" ").includes(duz(s)))?.split(" ")[0] || duz(s);
const anma = (s) => /(^| )(tribute|anma|anisina|cover)( |$)/.test(duz(s));
const uyar = (soz, ad) => duz(soz).split(" ").every(k => duz(ad).includes(k));

// ---------- seyahatler: kayıtlı gezinin günlerinde o şehirdeki tarih de haber verilir ----------
const seyahatte = (q) => q.sehir && q.sehir !== "Ankara" && canli(state.shared.trips).some(t => t.startDate && t.startDate <= q.an.slice(0, 10) && q.an.slice(0, 10) <= (t.endDate || t.startDate) && String(t.destination || t.title || "").split(/\s*(?:[,&/+;]|\s-\s|\s–\s|→|\sve\s)\s*/).some(s => sehirIz(s) === sehirIz(q.sehir)));

// ---------- bir adın tarihleri ----------
function tarihler(ad) {
  const tamam = (baslik) => anma(ad) || !anma(baslik);
  const bizde = V.l.filter(x => gecer(ad, `${x.ad} ${(x.kisi || []).join(" ")}`) && tamam(x.ad)).map(x => ({ x, s: ilkSeans(x) })).filter(o => o.s);
  const tr = trBul(ad).concat(TR.l.filter(q => q.an.slice(0, 10) >= todayISO())).filter((q, i, l) => gecer(ad, q.ad) && tamam(q.ad) && l.findIndex(y => y.url === q.url && y.an === q.an) === i);
  const ankara = [...bizde.map(o => ({ an: o.s.an, html: () => satir(o.x, e(`${goreceli(o.s.an)}, ${o.s.mekan}`), "", o.s) })),
    ...tr.filter(q => q.sehir === "Ankara").map(q => ({ an: q.an, html: () => trSatir(q) }))].sort((a, b) => a.an.localeCompare(b.an));
  return { ankara, disi: tr.filter(q => q.sehir !== "Ankara").sort((a, b) => a.an.localeCompare(b.an)), img: bizde.find(o => o.x.img)?.x.img || "" };
}

// ---------- kişiler: bilet listeleri, Deezer, TMDB, Vikipedi ----------
const bulunan = new Map(); // sade ad -> {ad, tanim, img}
const MESLEK = /şarkıcı|müzisyen|komedyen|oyuncu|grup|grubu|topluluk|koro|yazar|sanatçı|yönetmen|besteci|orkestra|rapçi|müzik|dansçı|sunucu/i;
function biletten(soz) {
  const out = [];
  const ekle = (ad, tanim, img) => { if (ad.split(" ").length <= 5 && uyar(soz, ad)) out.push({ ad, tanim, img, bilet: true }); };
  for (const x of [...V.l, ...TR.l]) {
    const [bas_, ...gerisi] = String(x.ad).split(/\s+[-–|]\s+|:\s+/);
    ekle(bas_.trim(), gerisi.length ? `Turnede: ${gerisi.join(" ")}` : TUR_AD[x.tur] || "Bilet listesinde", x.img || "");
    (x.kisi || []).forEach(k => ekle(k, TUR_AD[x.tur] || "Sahnede", x.img || ""));
  }
  return out;
}
let jsonpNo = 0;
const deezer = (soz) => new Promise((cevap) => {
  const ad = `arslanKisi${Date.now()}${++jsonpNo}`, s = document.createElement("script");
  const bitir = (l) => { clearTimeout(sure); delete window[ad]; s.remove(); cevap(l); };
  const sure = setTimeout(() => bitir([]), 6000);
  window[ad] = (d) => bitir((d?.data || []).map(a => ({ ad: a.name, tanim: "Müzisyen", img: a.picture_big || a.picture_medium || "" })));
  s.onerror = () => bitir([]);
  s.src = `https://api.deezer.com/search/artist?q=${encodeURIComponent(soz)}&limit=6&output=jsonp&callback=${ad}`;
  document.body.appendChild(s);
});
const MESLEK_AD = { Acting: "Oyuncu", Directing: "Yönetmen", Writing: "Yazar" };
const tmdbKisi = async (soz) => (tmdbAcik() ? ((await tmdb("search/person", `&query=${encodeURIComponent(soz)}`, 6000))?.results || []).slice(0, 6).map(p => ({ ad: p.name, tanim: MESLEK_AD[p.known_for_department] || "Sinema", img: p.profile_path ? `https://image.tmdb.org/t/p/w342${p.profile_path}` : "" })) : []);
async function viki(soz) {
  const r = await fetch(`https://tr.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(soz)}&gsrlimit=6&prop=pageimages|description&piprop=thumbnail&pithumbsize=500`);
  return Object.values((await r.json())?.query?.pages || {}).sort((a, b) => a.index - b.index).filter(p => MESLEK.test(p.description || ""))
    .map(p => ({ ad: p.title.replace(/\s*\(.*\)$/, ""), tanim: p.description, img: p.thumbnail?.source || "", viki: true }));
}
export async function kisiler(soz) {
  await trYukle();
  const [w, d, t] = await Promise.all([viki(soz), deezer(soz), tmdbKisi(soz)].map(p => p.catch(() => [])));
  const m = new Map();
  for (const k of [...biletten(soz), ...w, ...d, ...t]) {
    if (!k.ad || !uyar(soz, k.ad) || konuMu(`${k.ad} ${k.tanim}`)) continue;
    const iz = duz(k.ad), o = m.get(iz);
    if (!o) { m.set(iz, { ...k, foto: Boolean(k.img) && !k.bilet }); continue; }
    if (k.viki) o.tanim = k.tanim;
    // Kişinin kendi fotoğrafı etkinlik afişinden önce gelir.
    if (k.img && (!o.img || (!o.foto && !k.bilet))) { o.img = k.img; o.foto = !k.bilet; }
  }
  // "Ad Soyad Gösteri Adı" diye yazılmış bilet satırı ayrı kişi sayılmaz.
  const l = [...m].filter(([iz, k]) => !k.bilet || ![...m.keys()].some(a => a.includes(" ") && iz.startsWith(`${a} `))).map(([, k]) => k).slice(0, 12);
  l.forEach(k => bulunan.set(duz(k.ad), k));
  return l;
}
// Eski takiplerin ve müzik kartı adlarının fotoğrafı bir kez aranır.
const arandi = new Set();
function fotoBul(ad) {
  const iz = duz(ad);
  if (arandi.has(iz) || bulunan.get(iz)?.img) return;
  arandi.add(iz);
  kisiler(ad).then(() => {
    const k = bulunan.get(iz), t = kaydim(ad);
    if (!k?.img) return;
    if (t && !t.img) giseYaz({ id: t.id, img: k.img, tanim: t.tanim || k.tanim });
    sayfaCiz();
  }).catch(() => {});
}
const bilgi = (ad) => { const t = kaydim(ad) || kayitlar("takip").find(x => duz(x.ad) === duz(ad) && x.img), k = bulunan.get(duz(ad)); return { ad, img: t?.img || k?.img || tarihler(ad).img, tanim: t?.tanim || k?.tanim || "" }; };
const foto = (k, sinif) => afis({ ad: k.ad, img: k.img, tur: "konser" }, sinif);

function takipYaz(ad, birak) {
  const k = bilgi(ad);
  giseYaz({ id: `takip-${ben()}-${duz(ad)}`, tip: "takip", ad, kim: ben(), tur: "sanatci", yer: "ankara", birak, deleted: false, ...(k.img ? { img: k.img } : {}), ...(k.tanim ? { tanim: k.tanim } : {}) });
  showToast(birak ? `${ad} artık takipte değil.` : `${ad} takipte. Ankara'da yeni tarih çıkınca haber veririm.`, { type: "success", duration: 4000 });
  sayfaCiz(); giseCiz(); aramaYaz();
}

// ---------- 1. ara ve seç ----------
let soz = "", sonuc = [], araniyor = false, bekle = 0;
function sonucHtml() {
  const yazi = soz.trim().replace(/\s+/g, " ").slice(0, 60);
  const kart = sevilen();
  const liste = duz(yazi).length < 3 ? "" : `<h3>Kişiler</h3>${sonuc.map(k => `<div class="fv-satir"><div class="ac" role="button" tabindex="0" ${tik("gsKisi", k.ad)}>${foto(k, "kucuk")}<span><b>${e(k.ad)}</b><small>${e(k.tanim)}</small></span></div><button ${tik("gsKisiTakip", k.ad)}>${kaydim(k.ad) ? "✓ Takipte" : "Takip et"}</button></div>`).join("") || `<p class="fv-dip">${araniyor ? "Arıyorum…" : "Bu adla biri bulunamadı."}</p>`}
    ${konuMu(yazi) || sonuc.some(k => duz(k.ad) === duz(yazi)) ? "" : `<button class="fv-genis" ${tik("gsKisiTakip", yazi)}>${kaydim(yazi) ? "✓" : "＋"} “${e(yazi)}” yazısını takip et</button>`}`;
  return `${liste}${kart.length ? `<h3>Müzik kartınızdan</h3><div class="gs-kisiler">${kart.map(a => `<div><button class="gs-kisi" aria-label="${e(a)}" ${tik("gsKisi", a)}>${foto(bilgi(a), "")}</button><b>${e(a)}</b><button class="gs-ekle" ${tik("gsKisiTakip", a)}>＋ Takip</button></div>`).join("")}</div>` : ""}`;
}
const sevilen = () => [...zevkler()[ben()].sanatci.values()].filter(a => a.p >= 0.8 && !kayitlar("takip").some(t => t.kim === ben() && duz(t.ad) === duz(a.ad))).slice(0, 9).map(a => a.ad);
const araEkran = () => `${bas("Kimi takip edelim?", "Sanatçı, komedyen, topluluk")}<div class="ft-ic"><div class="fv-ara"><input id="gsKisiKutu" type="search" value="${e(soz)}" maxlength="60" placeholder="Adını yaz" oninput="flm('gsKisiYaz',encodeURIComponent(this.value))" /></div><div id="gsKisiSonuc">${sonucHtml()}</div></div>`;
function aramaYaz() { const k = document.getElementById("gsKisiSonuc"); if (k) k.innerHTML = sonucHtml(); }
function ara() {
  clearTimeout(bekle);
  const q = soz.trim();
  sonuc = []; araniyor = duz(q).length >= 3;
  aramaYaz();
  if (!araniyor) return;
  bekle = setTimeout(() => kisiler(q).catch(() => []).then(l => { if (q !== soz.trim()) return; sonuc = l; araniyor = false; aramaYaz(); }), 400);
}

// ---------- 2. takip ettiklerim ----------
let sekme = "ben";
function durumYazi(ad) {
  const t = tarihler(ad), d = t.disi[0];
  if (!TR.hazir && !t.ankara.length) return TR.hata ? "Türkiye listesi alınamadı." : "Bakıyorum…";
  const yol = t.disi.find(seyahatte), ek = kaydim(ad)?.sehirler || [];
  const yolda = yol ? `<br><i class="gs-var">✈️ Seyahatinde: ${e(yol.sehir)}, ${e(kisaGun(yol.an))}</i>` : "";
  const sehir = ek.length ? `<br>Ayrıca: ${e(ek.join(", "))}` : "";
  if (t.ankara.length) return `<i class="gs-var">Ankara: ${e(kisaGun(t.ankara[0].an))}</i><br>Yenisi bekleniyor${yolda}${sehir}`;
  return `Ankara'da tarih yok, bekleniyor${yol ? yolda : d ? `<br>${e(d.sehir || "Başka şehir")}: ${e(kisaGun(d.an))}` : ""}${sehir}`;
}
function takipEkran() {
  const o = takiplerim(es()), l = sekme === "ben" ? takiplerim() : sekme === "es" ? o : takiplerim().filter(t => o.some(y => duz(y.ad) === duz(t.ad)));
  l.filter(t => !t.img).forEach(t => fotoBul(t.ad));
  return `${bas("Takip ettiklerim", "Yeni Ankara tarihi açıklanınca haber gelir")}<div class="ft-ic">
    <div class="fv-cip">${[["ben", "Benim"], ["es", adi(es())], ["ortak", "Ortak"]].map(([k, a]) => `<button class="${k === sekme ? "sec" : ""}" ${tik("gsTakipSekme", k)}>${e(a)}</button>`).join("")}</div>
    ${l.map(t => `<div class="fv-satir"><div class="ac" role="button" tabindex="0" ${tik("gsKisi", t.ad)}>${foto(bilgi(t.ad), "kucuk")}<span><b>${e(t.ad)}</b><small>${durumYazi(t.ad)}</small></span></div><em class="var">›</em></div>`).join("") || `<div class="fv-kart orta"><b>${sekme === "ortak" ? "Ortak takip yok" : "Henüz kimse yok"}</b><p>Aşağıdan kişi ara.</p></div>`}
    <button class="fv-genis his" ${tik("gsKisiAra", "")}>＋ Yeni kişi takip et</button></div>`;
}

// ---------- 3. kişinin sayfası ----------
let kisiAd = "";
// Ankara hep açık; başka şehir istenirse eklenir. Kayıtlı seyahatler kendiliğinden sayılır.
function sehirSec(kayit) {
  const ek = kayit.sehirler || [], hepsi = [...new Set(TR.l.map(q => q.sehir).filter(s => s && s !== "Ankara" && !ek.includes(s)))].sort((a, b) => a.localeCompare(b, "tr"));
  return `<div class="gs-adlar">${ek.map(s => `<button ${tik("gsKisiSehirSil", s)}>${e(s)} ✕</button>`).join("")}</div>
    <select class="gs-sehir" aria-label="Şehir ekle" onchange="flm('gsKisiSehir',encodeURIComponent(this.value))"><option value="">＋ Ankara dışında şehir ekle</option>${hepsi.map(s => `<option>${e(s)}</option>`).join("")}</select>
    <p class="fv-dip">Kayıtlı seyahat günlerinde o şehirde çalıyorsa ayrıca haber gelir.</p>`;
}
function sehirYaz(degis) {
  const t = kaydim(kisiAd);
  if (!t) return;
  giseYaz({ id: t.id, sehirler: degis(t.sehirler || []).slice(0, 12) });
  sayfaCiz();
}
function kisiEkran() {
  const k = bilgi(kisiAd), t = tarihler(kisiAd), takipte = kaydim(kisiAd);
  if (!k.img) fotoBul(kisiAd);
  return `${bas(kisiAd, k.tanim)}<div class="ft-ic"><div class="gs-kisi-foto">${foto(k, "")}</div>
    <button class="fv-genis ${takipte ? "" : "his"}" ${tik("gsKisiTakip", kisiAd)}>${takipte ? "✓ Takiptesin · Ankara (bırak)" : "🔔 Takip et · Ankara"}</button>
    ${takipte ? sehirSec(takipte) : ""}
    ${t.disi.some(seyahatte) ? `<h3>✈️ Seyahatinde</h3>${t.disi.filter(seyahatte).map(trSatir).join("")}` : ""}
    <h3>Ankara</h3>${t.ankara.map(a => a.html()).join("") || `<p class="fv-dip">${TR.hazir ? "Şu an satışta tarih yok." : TR.hata ? "Türkiye listesi alınamadı." : "Bakıyorum…"}</p>`}
    ${t.ankara.length ? `<p class="fv-dip">Bu tarihleri biliyorsun; bildirim yalnız sonradan eklenen tarihe gelir.</p>` : ""}
    ${t.disi.length ? `<h3>Başka şehirler<span>${t.disi.length}</span></h3>${t.disi.slice(0, 30).map(trSatir).join("")}` : ""}</div>`;
}

const tazele = () => trYukle().then(sayfaCiz);
filmIs({
  gsTakiplerim: () => { sayfaAc("Takiplerim", takipEkran); tazele(); },
  gsTakipSekme: (k) => { sekme = k; sayfaCiz(); },
  gsKisiAra: (q = "") => { soz = q; sonuc = []; sayfaAc("KisiAra", araEkran); ara(); sevilen().forEach(fotoBul); tazele(); },
  gsKisiYaz: (q) => { soz = q; ara(); },
  gsKisi: (ad) => { kisiAd = ad; sayfaAc("Kisi", kisiEkran); tazele(); },
  gsKisiSehir: (s) => { if (s) sehirYaz(l => [...new Set([...l, s])]); },
  gsKisiSehirSil: (s) => sehirYaz(l => l.filter(x => x !== s)),
  gsKisiTakip: (ad) => takipYaz(ad, Boolean(kaydim(ad)))
});
