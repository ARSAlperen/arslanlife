// Akış'ın açılış ekranı: günde iki baskılık gazete, üstünde canlı şerit; haberden olay dosyasına geçilir.
// Yalnız çizer; seçim kuralları akis-sira.js'te, durum akis.js'te.
import { escapeHtml as e } from "./state.js?v=9.64.0";

const saat = (ts) => (ts ? new Date(ts).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "");
const gorsel = (c, sinif) => `<div class="${sinif}">${c.image ? `<img src="${e(c.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</div>`;
const kaynak = (c) => (Number(c.sourceCount) > 1 ? `${c.sourceCount} kaynak` : e(c.source || ""));

export function gazeteHtml({ kimlik, kartlar, canli, gorulen, yeni, dosya, bekle }) {
  const sabah = kimlik.endsWith("sabah"), okunan = kartlar.filter(c => gorulen.has(c.id)).length, [bas, ...kalan] = kartlar;
  const gun = new Date(`${kimlik.slice(0, 10)}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });
  const alt = (c) => `<small>${kaynak(c)} · ${saat(c.publishedAt)}${gorulen.has(c.id) ? " · okundu ✓" : ""}</small>${dosya.get(c.id) ? `<button class="gz-dosya" onclick="event.stopPropagation();akisDosya('${c.id}')">Olay dosyası · ${dosya.get(c.id)} haber daha</button>` : ""}`;
  return `<div class="gz" id="akKaydir">
    <div class="gz-ust"><button class="gz-geri" onclick="goBack()" aria-label="Geri">‹</button><div><h1>${sabah ? "Sabah" : "Akşam"} baskısı</h1><p>${gun}${kartlar.length ? ` · ${kartlar.length} haber · ${okunan} okundu` : ""}</p></div><button class="gz-geri" onclick="akisSuz()" aria-label="Menü">☰</button></div>
    ${canli.length ? `<section class="gz-canli"><h5><i></i>Son dakika</h5>${canli.map(c => `<button onclick="akisBaskiAc('${c.id}')"><time>${saat(c.publishedAt)}</time><span>${yeni(c) && !gorulen.has(c.id) ? "<b>Yeni</b> " : ""}${e(c.title)}</span></button>`).join("")}<button class="gz-hepsi" onclick="setAkisFilter('haberler')">Hepsini aç</button></section>` : ""}
    ${bas ? `<article class="gz-bas${gorulen.has(bas.id) ? " okundu" : ""}" onclick="akisBaskiAc('${bas.id}')">${gorsel(bas, "gz-foto")}<h2>${e(bas.title)}</h2><p>${e(bas.summary || "")}</p>${alt(bas)}</article>` : `<p class="gz-bos">${bekle ? "Haberler geliyor." : "Şu an gösterecek haber yok."}</p>`}
    ${kalan.map(c => `<article class="gz-satir${gorulen.has(c.id) ? " okundu" : ""}" onclick="akisBaskiAc('${c.id}')">${gorsel(c, "gz-kucuk")}<div><h3>${e(c.title)}</h3>${alt(c)}</div></article>`).join("")}
    ${kartlar.length ? `<p class="gz-son">${okunan >= kartlar.length ? "Baskı bitti. Bugünlük tamamsın." : `Baskının sonu. ${kartlar.length - okunan} haber okunmadı.`}</p>` : ""}
  </div>
  <div class="gz-alt">${kartlar.length ? `<button class="ana" onclick="akisBaskiAc('')">${okunan && okunan < kartlar.length ? "Devam et" : "Baştan oku"}</button>` : ""}<button onclick="akisGit('ilk')">Kaydırarak gez</button><button onclick="akisGit('dergi')">Dergi</button></div>`;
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
