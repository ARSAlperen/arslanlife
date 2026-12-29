// Haberde anlatılan yerler: kartın kendi sayfasında fotoğrafıyla durur; dokununca yerin sayfası Akış'ın üstünde açılır.
// "Gitmek istiyorum" yeri Dünyam'daki hayal listesine koyar, "Gezi planla" Seyahat bölümünde yeni gezi formunu doldurur.
// Adları derleyici yazar (feed.json `yerler`); fotoğraf Vikipedi'den sayfa açılınca gelir. Dışarıya yalnız yerin adı gider.
import { escapeHtml as e } from "./state.js?v=9.48.10";
import { sehirBul, fotoBul, haritaYer } from "./gezi-kaynak.js?v=9.48.10";
import { dunyamSehir, dunyamSehirSil, dunyamYer } from "./dunyam.js?v=9.48.10";
import { tamAc, tamCiz, tamKapat, tamAd, tamBaslik } from "./film-tam.js?v=9.48.10";
import { filmIs, tik, afisRenk } from "./film-veri.js?v=9.48.10";

const foto = new Map(), sehir = new Map(); // "ad|şehir" -> [{ u, k, s }] ya da null (aranıyor)
const anahtar = (y) => `${y.en}|${y.sehir}`;
const yerleri = (c) => c.yerler || [];
export const yerVar = (c) => yerleri(c).length > 0;
export const yerDugme = (c) => `<button class="ai-dugme" onclick="event.stopPropagation();akisSayfaAc(this,'yer')">${yerleri(c).length > 1 ? `${yerleri(c).length} yeri gez` : `${e(yerleri(c)[0].ad)}, yakından bak`}</button>`;
let ciz = () => {}, acik = null;
export const yerHook = (f) => { ciz = f; };

// Satırda yalnız yerin kendi fotoğrafı durur; bulunamadıysa kutu kalkar, şehrin fotoğrafı tam ekranda adıyla görünür.
const resim = (y) => { const l = foto.get(anahtar(y)), f = l?.[0]; if (l && (!f || f.sehirden)) return ""; return `<span class="ai-yer-foto" style="background:${afisRenk(y.ad)}">${f ? `<img src="${e(f.u)}" loading="lazy" alt="" referrerpolicy="no-referrer" onerror="this.remove()" />` : ""}</span>`; };
const nerede = (y) => (y.ad === y.sehir ? y.ulke : `${y.sehir}, ${y.ulke}`);
const istek = (y) => {
  const d = dunyamYer(y.kod, y.sehir);
  return d === "gittim" ? "<em>Gittiniz</em>" : d === "hayal" ? "<em>Hayal listende</em>" : "";
};
export function yerHtml(c) {
  return `<ul class="ai-yapim ai-yerler">${yerleri(c).map((y, i) => `<li><div class="ac" data-akis-no-dbl="1" role="button" tabindex="0" aria-label="${e(y.ad)}: ayrıntılar" ${tik("akisYer", c.id, i)}>${resim(y)}<div><b>${e(y.ad)}</b><small>${e(nerede(y))}</small>${istek(y)}${y.not ? `<p>${e(y.not)}</p>` : ""}</div></div></li>`).join("")}</ul>
    <div class="ai-yapim-git"><button class="ai-dugme" onclick="event.stopPropagation();openApp('seyahat')">Seyahat bölümünü aç</button></div>`;
}

const sehriBul = (y) => { const k = `${y.sehir}|${y.kod}`; if (!sehir.has(k)) sehir.set(k, sehirBul(y.sehir, y.kod).catch(() => null)); return sehir.get(k); };
async function fotoGetir(y) {
  const k = anahtar(y);
  if (foto.has(k)) return;
  foto.set(k, null);
  try {
    const s = await sehriBul(y), kendi = y.ad === y.sehir;
    // Yerin kendi fotoğrafı yoksa şehrinki gelir ve altında hangi şehir olduğu yazar.
    // Şehrin yeri biliniyorsa fotoğraf o şehrin yakınındaki yerden seçilir; bilinmiyorsa yalnız adı tutan sayfa alınır.
    const l = await fotoBul(y.en, s, s && !kendi ? "gor" : "semt", 3, false);
    foto.set(k, l.length || !s || kendi ? l : (await fotoBul(s.en, s, "semt", 1, false)).map(f => ({ ...f, sehirden: true, k: `Fotoğraf: ${y.sehir}${f.k ? ` · ${f.k}` : ""}` })));
  } catch { foto.delete(k); }
}
export async function yerGetir(c) {
  for (const y of yerleri(c)) { if (foto.has(anahtar(y))) continue; await fotoGetir(y); ciz(c.id); if (tamAd() === "akisyer") tamCiz(); }
}

function sayfaHtml() {
  const y = acik, d = dunyamYer(y.kod, y.sehir), l = foto.get(anahtar(y));
  return `${tamBaslik(e(y.ad), e(nerede(y)))}<div class="ay-yer">
    <div class="ay-yer-foto" style="background:${afisRenk(y.ad)}">${(l || []).map(f => `<figure><img src="${e(f.u)}" alt="${e(y.ad)}" referrerpolicy="no-referrer" onerror="this.parentElement.remove()" /><figcaption>${e(f.k || "")}</figcaption></figure>`).join("") || `<p>${l === null || l === undefined ? "Fotoğraf aranıyor" : "Fotoğraf bulunamadı"}</p>`}</div>
    ${y.not ? `<p class="ay-yer-not">${e(y.not)}</p>` : ""}
    ${d === "gittim" ? `<p class="ay-yer-durum">${e(y.sehir)} gittiğiniz şehirler arasında.</p>` : `<button class="ay-yer-ana ${d ? "secili" : ""}" ${tik("akisYerIstek")}>${d ? `${e(y.sehir)} hayal listende, çıkar` : `${e(y.sehir)}: gitmek istiyorum`}</button>`}
    <div class="ay-yer-is"><button ${tik("akisYerGezi")}>Gezi planla</button><a href="${e(haritaYer(y.en, `${y.sehir}, ${y.ulke}`))}" target="_blank" rel="noopener">Haritada aç</a></div></div>`;
}
let kartBul = () => null;
export const yerKartBul = (f) => { kartBul = f; };
filmIs({
  akisYer: (id, i) => { const c = kartBul(id); acik = c?.yerler?.[i]; if (!acik) return; tamAc("akisyer", sayfaHtml, { sinif: "akis-yer" }); fotoGetir(acik).then(() => { if (tamAd() === "akisyer") tamCiz(); }); },
  akisYerIstek: () => { const d = dunyamYer(acik.kod, acik.sehir); if (d === "hayal") dunyamSehirSil(dunyamYer(acik.kod, acik.sehir, true)); else dunyamSehir(acik.kod, acik.sehir, "hayal"); tamCiz(); },
  akisYerGezi: () => { const y = acik; tamKapat(); window.openApp("seyahat"); window.geziTaslagi({ title: y.sehir, destination: y.sehir, startDate: "", endDate: "", kod: y.kod }); }
});
