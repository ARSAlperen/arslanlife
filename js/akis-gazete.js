// Akış'ın açılış ekranı: günde iki baskılık gazete, üstünde canlı şerit; haberden olay dosyasına geçilir.
// Yalnız çizer; seçim kuralları akis-sira.js'te, durum akis.js'te.
import { escapeHtml as e } from "./state.js?v=9.67.0";

const saat = (ts) => (ts ? new Date(ts).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "");
const gorsel = (c, sinif) => `<div class="${sinif}">${c.image ? `<img src="${e(c.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</div>`;
const kaynak = (c) => (Number(c.sourceCount) > 1 ? `${c.sourceCount} kaynak` : e(c.source || ""));

const tirnak = (id) => e(String(id)).replace(/&#0?39;|'/g, "");
const boyDugme = '<button class="gz-boy" onclick="akisYaziBoyu()" aria-label="Yazı boyu"><small>A</small>A</button>';
const satir = (c, ek = "") => `<li><button onclick="akisBaskiAc('${tirnak(c.id)}')">${e(c.title)}</button>${ek}</li>`;
function geziKose(g) {
  if (!g) return "";
  const yer = e(String(g.gezi.destination || g.gezi.title || "").split(",")[0]);
  return `<section class="gz-kose"><h5>✈️ ${yer} · ${g.gun ? `${g.gun} gün kaldı` : "yoldasın"}</h5>${g.haber.length ? `<ul>${g.haber.map(c => satir(c)).join("")}</ul>` : "<p>Oradan yeni haber yok.</p>"}<button class="gz-dosya" onclick="openApp('seyahat')">Hava ve plan</button></section>`;
}
const soruKose = (konu) => (konu ? `<section class="gz-kose"><h5>Bu hafta ${e(konu)} haberini çok gösterdim. Devam mı?</h5><div class="gz-cevap"><button onclick="akisHafta('devam')">Devam</button><button onclick="akisHafta('az')">Azalt</button><button onclick="akisHafta('sustur')">Bir hafta sustur</button></div></section>` : "");
const ankaraKose = (l) => (l.length ? `<section class="gz-kose"><h5>Ankara köşesi</h5><ul>${l.map(c => satir(c)).join("")}</ul></section>` : "");
const radarKose = (l) => (l.length ? `<section class="gz-kose"><h5>Listendekilerden haber</h5><ul>${l.map(({ c, ad, tarih, yazildi }) => satir(c, `<small>Listende: ${e(ad)}</small>${tarih ? `<button class="gz-dosya" onclick="akisTakvime('${tirnak(c.id)}')"${yazildi ? " disabled" : ""}>${yazildi ? "Takvimde ✓" : `${new Date(`${tarih}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} · takvime ekle`}</button>` : ""}`)).join("")}</ul></section>` : "");

export function gazeteHtml({ kimlik, kartlar, canli, gorulen, yeni, dosya, bekle, gezi = null, soru = "", ankara = [], radar = [], bolumler = [], bolum = "", gelenler = [], beri = "" }) {
  const sabah = kimlik.endsWith("sabah"), okunan = kartlar.filter(c => gorulen.has(c.id)).length, yeniler = new Set(gelenler.map(c => c.id));
  const [bas, ...kalan] = kartlar.filter(c => !yeniler.has(c.id) && (!bolum || c.category === bolum));
  const gun = new Date(`${kimlik.slice(0, 10)}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });
  const alt = (c) => `<small>${kaynak(c)} · ${saat(c.publishedAt)}${gorulen.has(c.id) ? " · okundu ✓" : ""}</small>${dosya.get(c.id) ? `<button class="gz-dosya" onclick="event.stopPropagation();akisDosya('${c.id}')">Olay dosyası · ${dosya.get(c.id)} haber daha</button>` : ""}`;
  const satirHtml = (c) => `<article class="gz-satir${gorulen.has(c.id) ? " okundu" : ""}" data-gz="${tirnak(c.id)}" onclick="akisBaskiAc('${tirnak(c.id)}')">${gorsel(c, "gz-kucuk")}<div><h3>${yeniler.has(c.id) ? "<b class=\"gz-yeni\">Yeni</b> " : ""}${e(c.title)}</h3>${alt(c)}</div></article>`;
  return `<div class="gz" id="akKaydir">
    <div class="gz-ust"><button class="gz-geri" onclick="goBack()" aria-label="Geri">‹</button><div><h1>${sabah ? "Sabah" : "Akşam"} baskısı</h1><p>${gun}${kartlar.length ? ` · ${kartlar.length} haber · ${okunan} okundu` : ""}</p></div>${boyDugme}</div>
    ${bolumler.length > 1 ? `<div class="gz-bolum">${[{ id: "", ad: "Hepsi" }, ...bolumler].map(b => `<button${b.id === bolum ? ' class="acik"' : ""} onclick="akisBolum('${b.id}')">${e(b.ad)}</button>`).join("")}</div>` : ""}
    ${gelenler.length ? `${gelenler.map(satirHtml).join("")}<p class="gz-cizgi">↑ Son bakışından (${beri}) beri ${gelenler.length} yeni ↑</p>` : ""}
    ${canli.length && !gelenler.length && !bolum ? `<section class="gz-canli"><h5><i></i>Son dakika</h5>${canli.map(c => `<button onclick="akisBaskiAc('${c.id}')"><time>${saat(c.publishedAt)}</time><span>${yeni(c) && !gorulen.has(c.id) ? "<b>Yeni</b> " : ""}${e(c.title)}</span></button>`).join("")}<button class="gz-hepsi" onclick="setAkisFilter('haberler')">Hepsini aç</button></section>` : ""}
    ${geziKose(gezi)}${soruKose(soru)}
    ${bas ? `<article class="gz-bas${gorulen.has(bas.id) ? " okundu" : ""}" data-gz="${tirnak(bas.id)}" onclick="akisBaskiAc('${bas.id}')">${gorsel(bas, "gz-foto")}<h2>${e(bas.title)}</h2><p>${e(bas.summary || "")}</p>${alt(bas)}</article>` : `<p class="gz-bos">${bekle ? "Haberler geliyor." : "Şu an gösterecek haber yok."}</p>`}
    ${kalan.map(satirHtml).join("")}
    ${ankaraKose(ankara)}${radarKose(radar)}
    ${kartlar.length ? `<p class="gz-son">${okunan >= kartlar.length ? "Baskı bitti. Bugünlük tamamsın." : `Baskının sonu. ${kartlar.length - okunan} haber okunmadı.`}</p>` : ""}
  </div>
  <div class="gz-alt">${kartlar.length ? `<button class="ana" onclick="akisBaskiAc('')">${okunan && okunan < kartlar.length ? "Devam et" : "Baştan oku"}</button>` : ""}</div>`;
}

export function dosyaHtml({ kart, ogeler, takipte, gorulen, yeni }) {
  const son = ogeler[0] || kart;
  return `<div class="gz koyu" id="akKaydir">
    <div class="gz-ust"><button class="gz-geri" onclick="goBack()" aria-label="Geri">‹</button><div><h1>Olay dosyası</h1></div>${kart.isNews ? `<button class="gz-takip" onclick="akisDosyaTakip('${kart.id}')">${takipte ? "Takipte ✓" : "Takip et"}</button>` : ""}</div>
    <h2>${e(kart.title)}</h2>
    <p class="gz-ozet"><b>Son durum:</b> ${e(son.summary || "")}</p>
    <ol class="gz-zaman">${ogeler.map(c => `<li${c.url && !c.acilir ? "" : ` onclick="openAkisDetail('${c.id}')"`}><time>${new Date(c.publishedAt || Date.now()).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} ${saat(c.publishedAt)}</time>${yeni(c) && !gorulen.has(c.id) ? " <em>Yeni</em>" : ""}<b>${e(c.title)}</b><small>${c.url && !c.acilir ? `<a href="${e(c.url)}" target="_blank" rel="noopener">Kaynağı aç</a>` : kaynak(c)}</small></li>`).join("")}</ol>
  </div>`;
}
