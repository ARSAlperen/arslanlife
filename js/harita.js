// Etkileşimli harita ekranı: bütün harita, ilçe alt haritaları, tür süzgeci, işaretli liste ve sıralı toplama.
import { showToast, sadeYazi } from "./ui.js?v=9.59.0";
import { psAc, psTamAd, psBas, tik, girdi, psIs, escapeHtml } from "./ps-tam.js?v=9.59.0";
import { kupaAl } from "./ps-kupa-veri.js?v=9.59.0";
import { PAKET, SINIF, haritaAl, haritaHazir, esle, kapsam, yapilan, isaretle, tasi, sirala, IGNE, igneKur, igneEkle, igneYaz, igneSil } from "./harita-veri.js?v=9.59.0";
import { YUZ, kupaEtiketi, yuzDurum, yuzYaz } from "./harita-yuz.js?v=9.59.0";
import { motorKur } from "./harita-motor.js?v=9.59.0";

const AYAR = "arslanlife-harita-ayar";
let h = null, motor = null; // h: ekranın durumu
const VARSAYILAN_KAPALI = ["stick-ups", "gun-stores"];
const baslangic = () => {
  let a = {};
  try { a = JSON.parse(localStorage.getItem(AYAR) || "{}"); } catch {}
  const kapali = new Set(a.kapali || []);
  if (!a.v959) VARSAYILAN_KAPALI.forEach(t => kapali.add(t));
  return { sinif: SINIF[a.sinif] ? a.sinif : "", kapali, gizle: a.gizle !== false, kupalik: Boolean(a.kupalik), filtreler: Array.isArray(a.filtreler) ? a.filtreler : [] };
};
const sakla = () => localStorage.setItem(AYAR, JSON.stringify({ sinif: h.sinif, kapali: [...h.kapali], gizle: h.gizle, kupalik: h.kupalik, filtreler: h.filtreler, v959: 1 }));
const veri = () => haritaHazir(h.id);
const ilceAd = (d) => (d.ad === d.bolge ? d.ad : `${d.ad}, ${d.bolge}`);
const secimde = (p) => !h.secili || h.secili.has(p.d);
const turde = (p) => (!h.kacan || p.kacar) && (!h.sinif || p.t.sinif === h.sinif) && !h.kapali.has(p.t.id) && !(h.kupalik && (p.kupaDegil || kupaEtiketi(h.id, p.t.id).k === "yok"));
// Süzgeçten geçen ve seçili ilçede olan noktalar.
const suzulen = () => veri().nokta.filter(p => turde(p) && secimde(p));

// ---------- tuvale ne çizilecek ----------
function sahne(olcek) {
  if (motor) h.gorunum = motor.gorunum();
  const v = veri(), y = yapilan(v), l = suzulen(), kalan = l.filter(p => !y(p));
  const temel = { izgara: v.izgara, secili: h.secili, sec: h.sec, sira: h.sira };
  if (!h.secili && !h.sira && olcek < 0.085) {
    const bolge = olcek < 0.04, m = new Map();
    kalan.forEach(p => { const d = v.ilceler[p.d], a = bolge ? d.bolge : ilceAd(d); let b = m.get(a); if (!b) m.set(a, b = { ad: bolge ? d.bolge : d.ad, anahtar: a, bolge, n: 0, xs: [], ys: [] }); b.n++; b.xs.push(p.x); b.ys.push(p.y); });
    const orta = (l) => l.sort((a, b) => a - b)[l.length >> 1];
    // Üst üste binenlerden az noktalısı gizlenir; yaklaşınca görünür.
    const balon = [], s = [...m.values()].map(b => ({ ...b, x: orta(b.xs), y: orta(b.ys) })).sort((a, b) => b.n - a.n);
    for (const b of s) if (!balon.some(a => Math.abs(a.x - b.x) * olcek < 74 && Math.abs(a.y - b.y) * olcek < 36)) balon.push(b);
    return { ...temel, balon };
  }
  return { ...temel, nokta: (h.gizle ? kalan : l).map(p => ({ p, renk: p.t.renk, im: p.t.im, bitti: y(p), kilit: Boolean(p.kosul) })) };
}

// ---------- alt panel ----------
const uzaklik = (a, b) => { const m = Math.hypot(a.x - b.x, a.y - b.y); return m > 950 ? `${(m / 1000).toFixed(1).replace(".", ",")} km` : `${Math.round(m / 10) * 10} m`; };
const resim = (p) => {
  const u = p.p?.r?.[h.resim || 0] || p.p?.r?.[0] || p.foto;
  if (!/^https:\/\/(www\.powerpyx\.com\/wp-content\/uploads|gta6help\.com\/images)\/[\w./%-]+$/.test(u || "")) return "";
  return `<button class="hr-resim ${h.buyuk ? "buyuk" : ""}" aria-label="Büyüt" ${tik("hrBuyut")}><img src="${escapeHtml(u)}" alt="" referrerpolicy="no-referrer" onerror="this.parentNode.remove()" /></button>${p.p?.r?.length > 1 ? `<div class="hr-serit">${p.p.r.map((_, i) => `<button class="${i === (h.resim || 0) ? "sec" : ""}" ${tik("hrResim", i)}>${i + 1}</button>`).join("")}</div>` : ""}`;
};
const etiket = (tur) => { const e = kupaEtiketi(h.id, tur); return e.k ? `<p class="hr-kupa ${e.k}">${e.k === "yok" ? "⚪" : "🏆"} ${escapeHtml(e.soz)}</p>` : ""; };
// Fotoğrafı olmayan noktalar için hazır arama
const ara = (p, ne) => {
  const q = encodeURIComponent([PAKET[h.id].ara, p.t.en, p.ad !== p.t.en ? p.ad : "", veri().ilceler[p.d].ad, "location"].filter(Boolean).join(" "));
  return ne === "video" ? `https://www.youtube.com/results?search_query=${q}` : `https://www.google.com/search?udm=2&amp;q=${q}`;
};
const aramalar = (p) => `<div class="fv-ikili"><a class="pg-dugme" href="${ara(p, "resim")}" target="_blank" rel="noopener">🔍 Resim ara</a><a class="pg-dugme" href="${ara(p, "video")}" target="_blank" rel="noopener">▶️ Video ara</a></div>`;
// 👁️: dokunmadan ne olduğu yazmaz; açınca asıl ad, ayrıntı, fotoğraf ve hazır arama gelir.
function gozBolumu(p) {
  if (h.goz !== p.k) return `<button class="pg-dugme" aria-expanded="false" ${tik("hrGoz", p.k)}>👁️ Ne göreceğim?</button>`;
  const g = p.goz;
  return `<button class="pg-dugme" aria-expanded="true" ${tik("hrGoz", "")}>🙈 Gizle</button>${g.ad ? `<p><b>${escapeHtml(g.ad)}</b></p>` : ""}${g.foto ? resim({ foto: g.foto }) : ""}${g.not ? `<p>${escapeHtml(g.not)}</p>` : ""}${p.sakli ? aramalar({ ...p, ad: g.ara || g.ad || p.ad }) : ""}`;
}
function noktaKarti(p) {
  const v = veri(), b = yapilan(v)(p), d = v.ilceler[p.d], sirada = h.sira?.[0] === p;
  if (p.t.sinif === "igne") return igneKarti(p, b, d);
  return `<div class="hr-bas"><div><b>${p.t.im} ${escapeHtml(p.t.ad)}</b><small>${escapeHtml([p.t.kart || p.ad !== p.t.en ? p.ad : "", ilceAd(d)].filter(Boolean).join(" · "))}</small></div><button aria-label="Kapat" ${tik(h.sira ? "hrSiraBitir" : "hrSec", "")}>✕</button></div>
    ${h.sira ? `<small class="hr-soluk">Sırada ${h.sira.length} nokta kaldı${h.sira[1] ? `, sonraki ${uzaklik(p, h.sira[1])} ötede` : ""}.</small>` : ""}
    ${p.kupaDegil ? `<p class="hr-kupa yok">⚪ ${escapeHtml(p.kupaDegil)}</p>` : etiket(p.t.id)}${p.kosul ? `<p class="hr-kupa">🔒 ${escapeHtml(p.kosul)}</p>` : ""}${p.kacar ? `<p class="hr-kupa">⏳ Kaçırılabilir: ${escapeHtml(p.kacar)}</p>` : ""}${resim(p)}${p.p?.tr ? `<p>${escapeHtml(p.p.tr)}</p>` : ""}${p.not ? `<p>Not: ${escapeHtml(p.not)}</p>` : ""}
    ${p.goz ? gozBolumu(p) : ""}${p.sakli ? "" : aramalar(p)}
    <button class="hr-ana" ${tik("hrYap", p.k)}>${b ? "✓ Yapıldı, geri al" : sirada ? "✓ Yaptım, sıradaki" : "✓ Yaptım"}</button>
    <div class="fv-ikili">${sirada ? `<button ${tik("hrAtla")}>Atla ›</button><button ${tik("hrSiraBitir")}>Sıralamayı bitir</button>` : `<button ${tik("hrSira", p.k)}>Buradan sırayla</button>${/^https:\/\//.test(p.p?.url || "") ? `<a class="pg-dugme" href="${escapeHtml(p.p.url)}" target="_blank" rel="noopener">Rehberi aç</a>` : `<button ${tik("hrSec", "")}>Haritaya dön</button>`}`}</div>`;
}
const igneKarti = (p, b, d) => `<div class="hr-bas"><div><b>${p.t.im} ${escapeHtml(p.ad)}</b><small>${escapeHtml(ilceAd(d))}</small></div><button aria-label="Kapat" ${tik("hrSec", "")}>✕</button></div>
    <input class="hr-yazi" aria-label="İğnenin adı" placeholder="Ad ver" maxlength="60" value="${escapeHtml(p.ad === "İğne" ? "" : p.ad)}" onchange="${girdi("hrIgneAd", p.k)}" />
    <textarea class="hr-yazi" aria-label="Not" placeholder="Not yaz" rows="2" maxlength="300" onchange="${girdi("hrIgneNot", p.k)}">${escapeHtml(p.not)}</textarea>
    <div class="hr-simge">${IGNE.map(([im, ad], i) => `<button aria-label="${ad}" class="${p.t.id === `igne-${i}` ? "sec" : ""}" ${tik("hrIgneTur", p.k, i)}>${im}</button>`).join("")}</div>
    <button class="hr-ana" ${tik("hrYap", p.k)}>${b ? "✓ Yapıldı, geri al" : "✓ Yaptım"}</button>
    <div class="fv-ikili"><button ${tik("hrSira", p.k)}>Buradan sırayla</button><button ${tik("hrIgneSil", p.k)}>🗑️ İğneyi sil</button></div>`;
const rehber = () => (h.kid ? kupaAl(h.kid).r?.top : null);
function kapsamSoz() {
  const l = rehber();
  if (!l?.length) return "📊 Kapsam: ne eksik?";
  const k = kapsam(veri(), l);
  return k.yok ? `📊 Kapsam: ${k.yok} parça haritaya konamadı` : "📊 Kapsam: rehberdeki her parça haritada";
}
function kapsamPaneli() {
  const v = veri(), l = rehber();
  if (!l?.length) return `${panelBas("Kapsam")}<div class="hr-kay"><p class="hr-soluk">Bu oyunun rehber listesi henüz gelmedi, karşılaştıracak bir şey yok. Haritada ${v.nokta.length} nokta var.</p></div>`;
  const k = kapsam(v, l);
  const kart = (s) => {
    const acik = h.acikKapsam === s.ad, durum = s.yok ? "kirmizi" : s.ayri ? "sari" : "yesil";
    const soz = [s.ortak ? `${s.ortak} ortak` : "", s.ayri ? `${s.ayri} ayrı` : "", s.yok ? `${s.yok} konamadı` : ""].filter(Boolean).join(" · ");
    const ayrinti = !acik ? "" : `<div class="hr-ayrinti"><p>Rehber ${s.soylenen} diyor, haritada bu türden ${s.harita} nokta var.${s.harita > s.soylenen ? " Haritadaki fazlalar rehberin listesinde yok." : ""}</p>
      ${s.ortak ? `<p><b>${s.ortak} ortak:</b> haritada işaretleyince eksik listesinde de işaretlenir.</p>` : ""}
      ${s.ayri ? `<p><b>${s.ayri} ayrı:</b> haritada bu türden nokta var ama hangisinin hangisi olduğu adından çıkmıyor. İki yerde ayrı işaretlenir.</p>` : ""}
      ${s.yok ? `<p><b>${s.yok} konamadı:</b> ${s.harita ? "açık haritada bu türden yeterince nokta yok. Hangilerinin eksik olduğunu adlardan çıkaramıyorum." : "açık haritada bu liste için hiç konum yok."}</p>` : ""}
      ${s.okunmayan ? `<p>${s.okunmayan} parçayı rehber sayfasından okuyamadım.</p>` : ""}
      ${s.adsiz.length ? `<p class="hr-soluk">Haritada adıyla bulunamayanlar (${s.adsiz.length}):</p><ul>${s.adsiz.map(q => `<li>${escapeHtml(q.ad || `${q.tur || "Parça"} ${q.no || ""}`)}</li>`).join("")}</ul>` : ""}
      <div class="fv-ikili">${s.listeler.filter(t => t.l?.length).map(t => `<button ${tik("psParca", h.kid, l.indexOf(t))}>Listeyi aç${s.listeler.length > 1 ? `: ${escapeHtml(t.konu || t.ad)}` : ""}</button>`).join("")}${s.harita ? `<button ${tik("hrYalnizlar", s.turler.join())}>Haritada göster</button>` : ""}</div>
      ${s.listeler.filter(t => /^https:\/\//.test(t.url || "")).map(t => `<a href="${escapeHtml(t.url)}" target="_blank" rel="noopener">Kaynağı aç ›</a>`).join(" ")}</div>`;
    return `<div class="hr-satir"><button class="ac" aria-expanded="${acik}" ${tik("hrKapsamAc", acik ? "" : s.ad)}><i class="hr-nokta ${durum}"></i><span>${escapeHtml(s.ad)}<small>${escapeHtml(soz)}</small></span><em>${acik ? "⌄" : "›"}</em></button></div>${ayrinti}`;
  };
  return `${panelBas("Kapsam", "Rehber listeleri ile harita karşılaştırması")}<div class="hr-kay">
    <p>Rehberde <b>${k.toplam}</b> parça var: <b>${k.ortak}</b> haritada ve ortak işaretli, <b>${k.ayri}</b> haritada ama ayrı işaretlenir, <b>${k.yok}</b> haritaya konamadı.</p>
    ${k.satirlar.map(kart).join("")}
    <h4>Haritada olup rehberde listesi olmayanlar</h4>${k.listesiz.map(({ t, n }) => `<div class="hr-satir"><button class="ac" ${tik("hrYalnizlar", t.id)}><span>${t.im} ${escapeHtml(t.ad)}</span><em>${n} ›</em></button></div>`).join("")}</div>`;
}
function ozet() {
  const v = veri(), y = yapilan(v), l = suzulen(), n = l.filter(y).length;
  const d = h.secili ? v.ilceler[[...h.secili][0]] : null;
  return `<div class="hr-say"><b>${d ? escapeHtml(h.secimAd) : "Bütün harita"}</b><span>${l.length - n} kaldı · ${n} yapıldı</span></div>${h.kapali.size ? `<button class="hr-ana ince" ${tik("hrTumTur")}>Bütün türleri göster</button>` : ""}<u class="hr-cubuk"><i style="width:${l.length ? Math.round(100 * n / l.length) : 0}%"></i></u>
    <div class="hr-dugmeler"><button ${tik("hrPanel", "ilce")}>🏙️ İlçe seç</button><button ${tik("hrPanel", "tur")}>🎛️ Filtre</button><button ${tik("hrPanel", "liste")}>☑️ Liste</button><button ${tik("hrSira", "")}>🧭 Sırayla</button>${YUZ[h.id] ? `<button class="genis" ${tik("hrPanel", "yuz")}>${yuzSoz()}</button>` : ""}<button class="genis" ${tik("hrPanel", "kapsam")}>${kapsamSoz()}</button></div><small class="hr-kaynak">${escapeHtml(PAKET[h.id].kaynak)}</small>`;
}
const bicim = (n) => n.toLocaleString("tr-TR");
const durum = () => yuzDurum(veri(), yapilan(veri()));
function yuzSoz() { const l = durum().flatMap(g => g.l); return `🏆 %100: ${l.filter(x => x.tamam).length} / ${l.length} satır tamam`; }
function yuzSatiri(x) {
  const oran = Math.min(100, Math.round(100 * x.deger / x.hedef));
  const soz = x.tamam ? "✓ tamam" : `${bicim(x.hedef - x.deger)} kaldı${x.toplam > x.hedef ? ` · oyunda ${bicim(x.toplam)}` : ""}${x.oto_ ? ` · haritadan ${x.oto_}` : ""}`;
  const giris = x.hedef === 1 ? `<button class="yalniz" ${tik("hrYuzTik", x.id, x.deger ? 0 : 1)}>${x.deger ? "Geri al" : "Bitti"}</button>`
    : `<input class="hr-sayi" type="number" inputmode="numeric" aria-label="${escapeHtml(x.ad)}: yaptığın" value="${x.deger}" onchange="${girdi("hrYuz", x.id)}" /><em>/ ${bicim(x.hedef)}</em>`;
  return `<div class="hr-yuz ${x.tamam ? "al" : ""}"><div><span>${escapeHtml(x.ad)}<small>${escapeHtml(soz)}</small></span>${giris}</div>${x.not ? `<small>${escapeHtml(x.not)}</small>` : ""}<u class="hr-cubuk"><i style="width:${oran}%"></i></u>${x.turler || x.kart ? `<button class="yalniz" ${tik("hrYalnizlar", x.kart ? veri().turler.filter(t => t.kart).map(t => t.id).join() : x.turler.join())}>Haritada göster</button>` : ""}</div>`;
}
const yuzPaneli = () => `${panelBas("%100 listesi", "Sayıyı oyundaki Progress > Stats > 100% Completion ekranından yazabilirsin")}<div class="hr-kay">${durum().map(g => `<h4>${escapeHtml(g.ad)}</h4>${g.l.map(yuzSatiri).join("")}`).join("")}<p class="hr-soluk">"Şart değil" denen türler %100 listesinde ve kupa adlarında yok. 80 meydan okumanın içeriği ayrıca doğrulanmadı.</p></div>`;
const panelBas = (ad, alt = "") => `<div class="hr-bas"><div><b>${escapeHtml(ad)}</b>${alt ? `<small>${escapeHtml(alt)}</small>` : ""}</div><button aria-label="Kapat" ${tik("hrPanel", "")}>✕</button></div>`;
const ayni = (f) => f.kapali.length === h.kapali.size && f.kapali.every(id => h.kapali.has(id));
function filtreAdi() {
  const l = veri().turler, kapali = l.filter(t => h.kapali.has(t.id)), acik = l.filter(t => !h.kapali.has(t.id));
  const adlar = (a) => a.map(t => t.ad).join(", ");
  return kapali.length <= 2 ? `${adlar(kapali)} hariç` : acik.length <= 2 ? `Yalnız ${adlar(acik)}` : `${acik.length} türlük filtre`;
}
function turPaneli() {
  const v = veri(), y = yapilan(v), say = new Map();
  v.nokta.filter(secimde).forEach(p => { const s = say.get(p.t.id) || [0, 0]; s[1]++; if (!y(p)) s[0]++; say.set(p.t.id, s); });
  const bolum = (sinif) => {
    const l = v.turler.filter(t => t.sinif === sinif && say.has(t.id));
    if (!l.length) return "";
    return `<h4>${SINIF[sinif]}<button ${tik("hrSinifAc", sinif)}>${l.every(t => h.kapali.has(t.id)) ? "Hepsini aç" : "Hepsini kapat"}</button></h4>${l.map(t => { const [kalan, tum] = say.get(t.id), acik = !h.kapali.has(t.id); return `<div class="hr-tur ${acik ? "" : "kapali"}"><button class="ac" aria-pressed="${acik}" ${tik("hrTur", t.id)}><i style="background:${t.renk}">${acik ? t.im : ""}</i><span>${escapeHtml(t.ad)}${kupaEtiketi(h.id, t.id).k ? `<small>${escapeHtml(kupaEtiketi(h.id, t.id).soz)}</small>` : ""}</span><em>${kalan} / ${tum}</em></button><button class="yalniz" ${tik("hrYalniz", t.id)}>Yalnız bu</button></div>`; }).join("")}`;
  };
  const kayitli = h.filtreler.map((f, i) => `<div class="hr-satir"><button class="ac" ${tik("hrFiltre", i)}><span>💾 ${escapeHtml(f.ad)}</span><em>${ayni(f) ? "açık" : ""}</em></button><button class="yalniz" ${tik("hrFiltreSil", i)}>Sil</button></div>`).join("");
  return `${panelBas("Filtre", "Görmek istemediğin türe dokun, sonra kaydet")}<div class="hr-kay">${kayitli ? `<h4>Filtrelerim</h4>${kayitli}` : ""}${h.kapali.size && !h.filtreler.some(ayni) ? `<button class="hr-ana ince" ${tik("hrFiltreKaydet")}>💾 Bu filtreyi kaydet: ${escapeHtml(filtreAdi())}</button>` : ""}${h.kapali.size ? `<button class="hr-ana ince" ${tik("hrTumTur")}>Bütün türleri göster</button>` : ""}${(h.sinif ? [h.sinif] : Object.keys(SINIF)).map(bolum).join("")}</div>`;
}
function ilcePaneli() {
  const v = veri(), y = yapilan(v), m = new Map();
  v.nokta.filter(turde).forEach(p => { if (y(p)) return; const d = v.ilceler[p.d]; let b = m.get(d.bolge); if (!b) m.set(d.bolge, b = { n: 0, l: new Map() }); b.n++; b.l.set(d.ad, (b.l.get(d.ad) || 0) + 1); });
  const bolgeler = [...m].sort((a, b) => b[1].n - a[1].n);
  return `${panelBas("İlçe seç", "Yanındaki sayı kalanlar")}<div class="hr-kay">${h.secili ? `<button class="hr-ana ince" ${tik("hrBolge", "")}>Bütün haritaya dön</button>` : ""}${bolgeler.map(([ad, b]) => {
    const acik = h.acikBolge === ad, tek = b.l.size === 1 && b.l.has(ad);
    return `<div class="hr-satir"><button class="ac" ${tik("hrBolge", ad)}><span>${escapeHtml(ad)}</span><em>${b.n}</em></button>${tek ? "" : `<button class="yalniz" aria-expanded="${acik}" ${tik("hrAcBolge", acik ? "" : ad)}>${acik ? "Kapat" : `${b.l.size} ilçe`}</button>`}</div>${acik && !tek ? [...b.l].sort((a, b) => b[1] - a[1]).map(([i, n]) => `<div class="hr-satir alt"><button class="ac" ${tik("hrIlce", i, ad)}><span>${escapeHtml(i === ad ? `${i} (merkez)` : i)}</span><em>${n}</em></button></div>`).join("") : ""}`;
  }).join("")}</div>`;
}
function listeSecimi() {
  const v = veri(), y = yapilan(v), q = sadeYazi(h.q || "").trim();
  return suzulen().filter(p => (!h.gizle || !y(p)) && (!q || sadeYazi(`${p.t.ad} ${p.ad} ${ilceAd(v.ilceler[p.d])}`).includes(q)))
    .sort((a, b) => a.t.ad.localeCompare(b.t.ad, "tr") || v.ilceler[a.d].ad.localeCompare(v.ilceler[b.d].ad, "tr") || a.ad.localeCompare(b.ad, "tr", { numeric: true }));
}
function satirlar() {
  const v = veri(), y = yapilan(v), l = listeSecimi();
  let once = "";
  return (l.slice(0, h.n).map(p => {
    const bas = p.t.id !== once ? `<h4>${p.t.im} ${escapeHtml(p.t.ad)}<button ${tik("hrHepsi", p.t.id)}>Hepsini yaptım</button></h4>` : "", b = y(p);
    once = p.t.id;
    return `${bas}<div class="hr-satir ${b ? "al" : ""}"><button class="tk" role="checkbox" aria-checked="${b}" aria-label="Yapıldı" ${tik("hrTik", p.k)}>${b ? "✓" : ""}</button><button class="ac" ${tik("hrGoster", p.k)}><span>${escapeHtml(p.ad)}<small>${escapeHtml(ilceAd(v.ilceler[p.d]))}</small></span><em>›</em></button></div>`;
  }).join("") || `<p class="hr-soluk">${q_()}</p>`) + (l.length > h.n ? `<button class="hr-ana ince" ${tik("hrDaha")}>${l.length - h.n} nokta daha</button>` : "");
}
const q_ = () => (h.q ? "Buna uyan nokta yok." : "✓ Burada seçtiğin türlerden kalan yok.");
const listePaneli = () => { const l = listeSecimi(); return `${panelBas(h.secili ? h.secimAd : "Liste", `${l.length} nokta · yaptığını işaretle, düşsün`)}<div class="fv-ara"><input type="search" id="hrAra" value="${escapeHtml(h.q || "")}" placeholder="Tür, ad ya da ilçe ara" oninput="${girdi("hrQ")}" /></div><div class="hr-kay" id="hrSatirlar">${satirlar()}</div>`; };
const panel = () => (h.panel === "tur" ? turPaneli() : h.panel === "ilce" ? ilcePaneli() : h.panel === "liste" ? listePaneli() : h.panel === "kapsam" ? kapsamPaneli() : h.panel === "yuz" ? yuzPaneli() : h.sec ? noktaKarti(h.sec) : ozet());

// ---------- ekran ----------
const ustCip = () => `<button ${tik("hrPanel", "tur")}>🎛️ Filtre</button>${h.filtreler.map((f, i) => `<button class="${ayni(f) ? "sec" : ""}" aria-pressed="${ayni(f)}" ${tik("hrFiltre", i)}>${escapeHtml(f.ad)}</button>`).join("")}${[["", "Hepsi"], ...Object.entries(SINIF)].map(([k, ad]) => `<button class="${h.sinif === k ? "sec" : ""}" aria-pressed="${h.sinif === k}" ${tik("hrSinif", k)}>${ad}</button>`).join("")}${YUZ[h.id] ? `<button class="${h.kupalik ? "sec" : ""}" aria-pressed="${h.kupalik}" ${tik("hrKupalik")}>🏆 Kupalık</button>` : ""}<button class="${h.kacan ? "sec" : ""}" aria-pressed="${Boolean(h.kacan)}" ${tik("hrKacan")}>⏳ Kaçırılabilir</button>`;
const altDugme = () => `<button class="${h.gizle ? "sec" : ""}" aria-pressed="${h.gizle}" ${tik("hrGizle")}>Yapılanı gizle</button><button class="${h.isaret ? "sec" : ""}" aria-pressed="${h.isaret}" ${tik("hrIsaret")}>✓ İşaretle</button><button class="${h.igne ? "sec" : ""}" aria-pressed="${Boolean(h.igne)}" ${tik("hrIgneKoy")}>📌 İğne</button>`;
// Kabuk sabit kalır (tuval yeniden kurulmasın); değişen yerler ayrı yazılır.
const ekran = () => `${psBas(PAKET[h.id].ad)}<div class="hr"><div class="hr-cip" id="hrCip"></div><div class="hr-alan"><canvas id="hrTuval" aria-label="Harita"></canvas><div class="hr-yak"><button aria-label="Yakınlaştır" ${tik("hrYak", 2)}>+</button><button aria-label="Uzaklaştır" ${tik("hrYak", 0.5)}>−</button></div><div class="hr-mod" id="hrMod"></div><div class="hr-yok" id="hrYok"></div></div><div class="hr-alt" id="hrAlt"></div></div>`;
const yaz = (id, html) => { const e = document.getElementById(id); if (e && e._h !== html) { e.innerHTML = html; e._h = html; } };
function tazele() {
  if (psTamAd() !== "canli") return;
  const v = veri();
  if (!v) { yaz("hrYok", h.hata ? `<b>Harita indirilemedi</b><p>İnternetini kontrol edip yeniden dene.</p><button class="hr-ana" ${tik("hrDene")}>Yeniden dene</button>` : "<b>Harita geliyor…</b><p>İlk açılışta noktalar indiriliyor.</p>"); return; }
  yaz("hrYok", "");
  bagla();
  igneKur(v);
  if (h.sec?.t.sinif === "igne" && !v.nokta.includes(h.sec)) h.sec = null;
  yaz("hrCip", ustCip());
  yaz("hrMod", altDugme());
  const alt = document.getElementById("hrAlt"), kay = alt?.querySelector(".hr-kay")?.scrollTop || 0, ara = document.activeElement?.id === "hrAra" || document.activeElement?.classList.contains("hr-sayi") || document.activeElement?.classList.contains("hr-yazi");
  if (!ara) { yaz("hrAlt", panel()); const k = alt?.querySelector(".hr-kay"); if (k) k.scrollTop = kay; }
  if (alt) alt.className = `hr-alt ${h.panel ? "uzun" : ""}`;
  motor?.ciz();
}
// Eksik listesi gelince noktalar onunla eşlenir.
function bagla() {
  if (!h.kid || h.baglandi === veri()) return;
  const r = kupaAl(h.kid).r;
  if (!r) return;
  esle(veri(), h.kid, r.top);
  tasi(veri());
  h.baglandi = veri();
}
function kur() {
  const t = document.getElementById("hrTuval");
  if (!t) return;
  if (veri() && t !== h.tuval) {
    motor?.kapat();
    h.tuval = t;
    igneKur(veri());
    motor = motorKur(t, PAKET[h.id], { sahne, dokun });
    const g = h.gorunum;
    if (g) motor.git(g.x, g.y, g.s); else motor.sigdir(veri().nokta, 20);
  }
  tazele();
}
function yukle() {
  h.hata = false;
  haritaAl(h.id).then(() => { if (psTamAd() === "canli") kur(); }).catch(() => { h.hata = true; tazele(); });
}
const bul = (k) => veri().nokta.find(p => p.k === k);
function sec(p, yakinlas = false) { h.goz = "";
  h.sec = p; h.resim = 0; h.buyuk = false; h.panel = "";
  if (p && yakinlas) motor?.git(p.x, p.y - 60 / 0.45, Math.max(0.45, motor.gorunum().s));
}
function tikle(noktalar, evet, soz = "") {
  const v = veri();
  isaretle(v, noktalar, evet);
  if (soz) showToast(soz, { type: "success", undoLabel: "Geri al", onUndo: () => { isaretle(v, noktalar, !evet); tazele(); } });
}
function siraIlerle() {
  h.sira = h.sira.slice(1);
  if (!h.sira.length) { h.sira = null; sec(null); showToast("Sıradaki bütün noktalar bitti.", { type: "success" }); }
  else sec(h.sira[0], true);
}
function dokun({ balon, nokta, x, y }) {
  if (h.igne && !balon) {
    h.igne = false; h.sira = null;
    sec(nokta?.t.sinif === "igne" ? nokta : igneEkle(veri(), x, y));
    return tazele();
  }
  if (balon) return balon.bolge ? secBolge(balon.ad) : secIlce(balon.ad, balon.anahtar.split(", ").at(-1));
  if (nokta && h.isaret) { const b = !yapilan(veri())(nokta); tikle([nokta], b, `${nokta.t.ad}: ${b ? "yapıldı" : "işareti kaldırıldı"}.`); return tazele(); }
  if (!h.sira) sec(nokta); else if (nokta) { h.sira = [nokta, ...h.sira.filter(p => p !== nokta)]; sec(nokta); }
  h.panel = "";
  tazele();
}
function sigdirSecim() {
  const l = veri().nokta.filter(secimde);
  motor?.sigdir(h.secili ? l : veri().nokta, h.secili ? 50 : 20);
}
// Panel küçüldükten sonra sığdır: harita alanının yeni boyu bir çizim sonra belli olur.
function secim(set, ad) { h.secili = set; h.secimAd = ad; h.sec = null; h.sira = null; h.panel = ""; tazele(); requestAnimationFrame(() => requestAnimationFrame(sigdirSecim)); }
const secBolge = (ad) => secim(ad ? new Set(veri().ilceler.filter(d => d.bolge === ad).map(d => d.i)) : null, ad);
const secIlce = (ad, bolge) => secim(new Set(veri().ilceler.filter(d => d.ad === ad && d.bolge === bolge).map(d => d.i)), ad === bolge ? ad : `${ad}, ${bolge}`);

psIs({
  psHarita2: (paket, kid = "") => {
    if (h?.id !== paket) h = { id: paket, ...baslangic(), secili: null, secimAd: "", sec: null, sira: null, panel: "", q: "", n: 60 };
    h.kid = kid; h.baglandi = null; h.tuval = null;
    psAc("canli", ekran, { sonra: kur });
    if (!veri()) yukle();
  },
  hrDene: () => { yukle(); tazele(); },
  hrYak: (k) => motor?.yakinlas(Number(k)),
  hrSinif: (k) => { h.sinif = k; h.sec = null; h.sira = null; sakla(); tazele(); },
  hrGizle: () => { h.gizle = !h.gizle; sakla(); tazele(); },
  hrIsaret: () => { h.isaret = !h.isaret; h.sec = null; h.sira = null; h.panel = ""; if (h.isaret) showToast("İşaretleme açık: noktaya dokunman yeter.", { type: "success" }); tazele(); },
  hrPanel: (p) => { h.panel = p; h.sec = null; h.sira = null; h.q = ""; h.n = 60; h.acikBolge = ""; tazele(); },
  hrTur: (id) => { h.kapali.has(id) ? h.kapali.delete(id) : h.kapali.add(id); sakla(); tazele(); },
  hrYalniz: (id) => { h.kapali = new Set(veri().turler.filter(t => t.id !== id).map(t => t.id)); h.panel = ""; sakla(); sigdirSecim(); tazele(); },
  hrKapsamAc: (ad) => { h.acikKapsam = ad; tazele(); },
  hrYalnizlar: (idler) => { const s = new Set(String(idler).split(",")); h.kapali = new Set(veri().turler.filter(t => !s.has(t.id)).map(t => t.id)); h.sinif = ""; h.secili = null; h.panel = ""; sakla(); tazele(); requestAnimationFrame(() => requestAnimationFrame(sigdirSecim)); },
  hrKacan: () => { h.kacan = !h.kacan; h.sec = null; h.sira = null; tazele(); if (h.kacan) requestAnimationFrame(() => requestAnimationFrame(() => motor?.sigdir(suzulen(), 60))); },
  hrIgneKoy: () => { h.igne = !h.igne; h.isaret = false; h.sec = null; h.sira = null; h.panel = ""; if (h.igne) { h.sinif = ""; showToast("Haritada iğnenin duracağı yere dokun. Uzaktaysan önce yakınlaş.", { type: "success" }); } tazele(); },
  hrIgneAd: (k, v) => { igneYaz(veri(), k, { ad: decodeURIComponent(v).trim() }); tazele(); },
  hrIgneNot: (k, v) => { igneYaz(veri(), k, { not: decodeURIComponent(v).trim() }); tazele(); },
  hrIgneTur: (k, i) => { document.activeElement?.blur(); igneYaz(veri(), k, { tur: Number(i) }); h.kapali.delete(`igne-${i}`); const a = document.getElementById("hrAlt"); if (a) a._h = ""; tazele(); },
  hrIgneSil: (k) => { igneSil(veri(), k); sec(null); showToast("İğne silindi.", { type: "success" }); tazele(); },
  hrFiltre: (i) => { const f = h.filtreler[i]; h.kapali = new Set(ayni(f) ? [] : f.kapali); h.sinif = ""; h.sec = null; h.sira = null; sakla(); tazele(); },
  hrFiltreKaydet: () => { h.filtreler = [...h.filtreler, { ad: filtreAdi(), kapali: [...h.kapali] }]; sakla(); showToast("Filtre kaydedildi; üst sırada duruyor.", { type: "success" }); tazele(); },
  hrFiltreSil: (i) => { h.filtreler = h.filtreler.filter((_, j) => j !== Number(i)); sakla(); tazele(); },
  hrKupalik: () => { h.kupalik = !h.kupalik; h.sec = null; h.sira = null; sakla(); tazele(); },
  hrYuz: (id, v) => { document.activeElement?.blur(); yuzYaz(h.id, id, decodeURIComponent(v)); const a = document.getElementById("hrAlt"); if (a) a._h = ""; tazele(); },
  hrYuzTik: (id, v) => { yuzYaz(h.id, id, v); tazele(); },
  hrTumTur: () => { h.kapali = new Set(); sakla(); tazele(); },
  hrSinifAc: (s) => { const l = veri().turler.filter(t => t.sinif === s), ac = l.every(t => h.kapali.has(t.id)); l.forEach(t => (ac ? h.kapali.delete(t.id) : h.kapali.add(t.id))); sakla(); tazele(); },
  hrBolge: (ad) => secBolge(ad),
  hrAcBolge: (ad) => { h.acikBolge = ad; tazele(); },
  hrIlce: (ad, bolge) => secIlce(ad, bolge),
  hrSec: () => { sec(null); tazele(); },
  hrResim: (i) => { h.resim = Number(i); tazele(); },
  hrGoz: (k) => { h.goz = k; tazele(); },
  hrBuyut: () => { h.buyuk = !h.buyuk; tazele(); },
  hrYap: (k) => {
    const p = bul(k), v = !yapilan(veri())(p), sirada = h.sira?.[0] === p;
    tikle([p], v, v && !sirada ? "İşaretlendi." : "");
    if (sirada && v) siraIlerle(); else if (v && h.gizle) sec(null);
    tazele();
  },
  // Sıra: listede ve haritada ne seçiliyse ondan kalanlar. Bütün harita açıksa ekranda görünenler.
  hrSira: (k) => {
    const y = yapilan(veri()), bas = k ? bul(k) : null, g = motor.gorunum();
    let l = suzulen().filter(p => !y(p));
    if (!h.secili) { const gor = l.filter(p => motor.gorunen(p)); if (gor.length) l = gor; }
    if (bas && !l.includes(bas)) l.push(bas);
    if (!l.length) { showToast("Burada sıralanacak nokta kalmadı.", { type: "success" }); return; }
    h.sira = sirala(l, bas?.x ?? g.x, bas?.y ?? g.y).slice(0, 60);
    sec(h.sira[0], true); tazele();
  },
  hrAtla: () => { siraIlerle(); tazele(); },
  hrSiraBitir: () => { h.sira = null; sec(null); tazele(); },
  hrTik: (k) => { const p = bul(k); tikle([p], !yapilan(veri())(p)); tazele(); },
  hrGoster: (k) => { sec(bul(k), true); tazele(); },
  hrHepsi: (tur) => { const y = yapilan(veri()), l = listeSecimi().filter(p => p.t.id === tur && !y(p)); if (!l.length) return; tikle(l, true, `${l.length} nokta işaretlendi.`); tazele(); },
  hrQ: (v) => { h.q = decodeURIComponent(v); h.n = 60; yaz("hrSatirlar", satirlar()); },
  hrDaha: () => { h.n += 100; tazele(); }
});
