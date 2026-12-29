// Toplanabilirlerin eksik listesi: bölüm bölüm, her parçanın yeri kaynağın kendi ekran görüntüsüyle. Resimler kopyalanmaz, kaynağın adresinden gösterilir.
import { showToast, sadeYazi } from "./ui.js?v=9.48.10";
import { psAc, psTamCiz, psBas, cip, tik, girdi, psIs, escapeHtml } from "./ps-tam.js?v=9.48.10";
import { paketOyun } from "./harita-veri.js?v=9.48.10";
import { kupaAl, kidOyun, parcaAd, bulundu, parcaTik, parcaSay, not, sayac } from "./ps-kupa-veri.js?v=9.48.10";

let s = { kid: "", liste: -1, eksik: true, q: "", n: 40 }, bak = { l: [], i: 0, r: 0, buyuk: false };
const resimAdres = (u) => (/^https:\/\/www\.powerpyx\.com\/wp-content\/uploads\/[\w./%-]+$/.test(u || "") ? u : "");
// Listede küçük boy yeter; kaynak her resmin 300 piksellik hâlini de tutuyor. Yoksa büyüğü gelir.
const kucuk = (u) => u.replace(/(\.\w+)$/, "-300x169$1");
const img = (u, sinif = "", kck = false) => { const a = resimAdres(u); return a ? `<img class="${sinif}" src="${escapeHtml(kck ? kucuk(a) : a)}" ${kck ? `onerror="this.onerror=null;this.src='${escapeHtml(a)}'"` : 'onerror="this.replaceWith(Object.assign(document.createElement(\'p\'),{textContent:\'Resim yüklenemedi, kaynağı aç.\'}))"'} alt="" loading="lazy" referrerpolicy="no-referrer" />` : ""; };
const listeler = () => (kupaAl(s.kid).r?.top || []).map((t, i) => ({ ...t, i }));
const dolu = () => listeler().filter(t => t.l.length);
const listeAd = (t) => t.konu || t.ad;
function secilen() {
  const q = sadeYazi(s.q).trim();
  return dolu().filter(t => s.liste < 0 || t.i === s.liste).flatMap(t => t.l.map(p => ({ p, t }))).filter(({ p }) => (!s.eksik || !bulundu(s.kid, p)) && (!q || sadeYazi(`${p.ad} ${p.tur} ${p.bolum} ${p.yer} ${p.tr || p.en || ""}`).includes(q)));
}
const baslik = ({ p, t }) => (s.liste < 0 && dolu().length > 1 && p.bolum ? `${listeAd(t)} · ${p.bolum}` : p.bolum || listeAd(t));
function icerik() {
  const l = secilen(), gor = l.slice(0, s.n);
  let once = "";
  return (gor.map((x, i) => {
    const b = baslik(x), yeni = b !== once ? `<h3>${escapeHtml(b)}<button ${tik("psParcaBolum", b)}>Hepsi bulundu</button></h3>` : "", tikli = bulundu(s.kid, x.p);
    once = b;
    return `${yeni}<div class="kp-yer ${tikli ? "al" : ""}"><button class="ac" ${tik("psParcaBak", i)}>${x.p.r[0] ? img(x.p.r[0], "", true) : "<i>📍</i>"}<span><b>${escapeHtml(parcaAd(x.p))}</b><small>${escapeHtml([x.p.ad ? x.p.tur : "", x.p.yer || x.p.tr || x.p.en].filter(Boolean).join(" · ").slice(0, 160))}</small></span></button><button class="tk" role="checkbox" aria-checked="${tikli}" aria-label="Bulundu" ${tik("psParcaTik", x.p.id)}>${tikli ? "✓" : ""}</button></div>`;
  }).join("") || `<div class="fv-kart orta"><b>${s.q ? "Buna uyan parça yok" : s.eksik ? "✓ Eksik kalmadı" : "Liste boş"}</b></div>`) + (l.length > s.n ? `<button class="fv-genis" ${tik("psParcaDaha")}>${l.length - s.n} parça daha</button>` : "");
}
// PS5'in kendi sayacı kaç parça olduğunu söyler ama hangileri olduğunu söylemez.
function karsilastir() {
  const { d, r } = kupaAl(s.kid);
  return (d?.k || []).filter(k => (not(r, k.i).y || []).some(i => s.liste < 0 || i === s.liste)).map(k => ({ k, c: sayac(s.kid, k, not(r, k.i)) })).filter(x => x.k.e || x.c?.oto).slice(0, 3)
    .map(({ k, c }) => (k.giz && !k.e ? "" : `<small>${k.e ? `✓ ${escapeHtml(k.ad)} kupasını aldın` : `${escapeHtml(k.ad)}: PS5 ${c.p} / ${c.h} sayıyor`}</small>`)).join("");
}
function ekran() {
  const x = kidOyun(s.kid), { bekle, r } = kupaAl(s.kid), l = dolu(), hepsi_ = l.filter(t => s.liste < 0 || t.i === s.liste).flatMap(t => t.l), bos = listeler().filter(t => !t.l.length), n = parcaSay(s.kid, hepsi_), ceviri = hepsi_.some(p => !p.tr && p.en);
  if (!r) return `${psBas("Eksik listesi")}<div class="ft-ic pg"><div class="fv-kart orta"><b>${bekle ? "Liste geliyor…" : "Bu oyunun listesi daha hazırlanmadı"}</b></div></div>`;
  return `${psBas("Eksik listesi", x?.o.ad || "")}<div class="ft-ic pg kp-liste">
    <div class="fv-kart kp-sayim"><b>${n} / ${hepsi_.length} bulundu</b><u><i style="width:${hepsi_.length ? Math.round(100 * n / hepsi_.length) : 0}%"></i></u>${karsilastir()}</div>
    ${paketOyun(x?.o) ? `<button class="fv-genis" ${tik("psHarita2", paketOyun(x.o).id, s.kid)}>🧭 Etkileşimli haritada gör</button>` : ""}
    <div class="fv-ikili">${r.harita?.r?.length ? `<button ${tik("psHarita")}>🗺️ Oyunun haritası</button>` : ""}<a class="pg-dugme" href="https://www.google.com/search?q=${encodeURIComponent(`${x?.o.en || x?.o.ad || ""} interactive map collectibles mapgenie`)}" target="_blank" rel="noopener">📍 Tıklanan haritalar</a></div>
    ${l.length > 6 ? `<select class="kp-sec" aria-label="Liste seç" onchange="${girdi("psParcaListeSec")}">${[[-1, "Hepsi"], ...l.map(t => [t.i, `${listeAd(t)} · ${parcaSay(s.kid, t.l)}/${t.l.length}`])].map(([v, ad]) => `<option value="${v}" ${v === s.liste ? "selected" : ""}>${escapeHtml(ad)}</option>`).join("")}</select>` : l.length > 1 ? cip([[-1, "Hepsi"], ...l.map(t => [t.i, `${listeAd(t)} ${parcaSay(s.kid, t.l)}/${t.l.length}`.replace(/&/g, "&amp;")])], s.liste, "psParcaListe") : ""}
    ${cip([["1", "Eksikler"], ["", "Hepsi"]], s.eksik ? "1" : "", "psParcaSuz")}
    <div class="fv-ara"><input type="search" id="psParcaAra" value="${escapeHtml(s.q)}" placeholder="Ad, bölüm ya da yer ara" oninput="${girdi("psParcaQ")}" /></div>
    <div id="psParcaL">${icerik()}</div>
    ${bos.length ? `<div class="fv-kart"><b>Kaynakta açılacak listeler</b><p>Bunların tamamını okuyamadım, eksik göstermemek için bağlantısını veriyorum.</p>${bos.map(t => `<a class="kp-ince" href="${escapeHtml(t.url)}" target="_blank" rel="noopener">${escapeHtml(t.ad)}${t.soyledi ? ` (${t.soyledi})` : ""} ›</a>`).join("")}</div>` : ""}
    ${l.some(t => (s.liste < 0 || t.i === s.liste) && t.soyledi > t.l.length) ? `<p class="soluk">Kaynak ${l.filter(t => (s.liste < 0 || t.i === s.liste) && t.soyledi > t.l.length).map(t => `${escapeHtml(listeAd(t))} için ${t.soyledi}`).join(", ")} parça diyor; aynı yerdeki parçalar tek satırda toplanmış olabilir.</p>` : ""}
    <p class="soluk">Yerler ve resimler PowerPyx'ten.${ceviri ? " Türkçesi hazır olmayan tarifler İngilizce görünür, sonraki güncellemede çevrilir." : ""}</p></div>`;
}
// ---------- tek parça: büyük resim, tarif, bulundu ----------
function bakEkran() {
  const x = bak.l[bak.i];
  if (!x) return psBas("Yeri");
  const { p, t } = x, tikli = bulundu(s.kid, p);
  return `${psBas(parcaAd(p), [p.ad ? p.tur : "", baslik(x)].filter(Boolean).join(" · "))}<div class="ft-ic pg kp-bak">
    ${p.r.length ? `<button class="kp-resim ${bak.buyuk ? "buyuk" : ""}" aria-label="Yakınlaştır" ${tik("psResimBuyut")}>${img(p.r[bak.r] || p.r[0])}</button>${p.r.length > 1 ? `<div class="kp-serit">${p.r.map((u, i) => `<button class="${i === bak.r ? "sec" : ""}" aria-label="${i + 1}. resim" ${tik("psResim", i)}>${img(u, "", true)}</button>`).join("")}</div>` : ""}<small class="soluk">${bak.buyuk ? "Kaydırarak gez, dokununca küçülür." : "Dokununca yakınlaşır."}</small>` : ""}
    ${p.yer ? `<p class="kp-konum">📍 ${escapeHtml(p.yer)}</p>` : ""}<p>${escapeHtml(p.tr || p.en || "")}</p>
    <button class="ft-sari kp-mavi" ${tik("psParcaAldim")}>${tikli ? "✓ Bulundu, geri al" : "Buldum, sıradaki eksik"}</button>
    <div class="fv-ikili"><button ${tik("psParcaGit", -1)} ${bak.i ? "" : "disabled"}>‹ Önceki</button><button ${tik("psParcaGit", 1)} ${bak.i < bak.l.length - 1 ? "" : "disabled"}>Sonraki ›</button></div>
    ${/^https:\/\//.test(t.url) ? `<p class="soluk orta"><a href="${escapeHtml(t.url)}" target="_blank" rel="noopener">PowerPyx'te aç</a> · ${bak.i + 1} / ${bak.l.length}</p>` : ""}</div>`;
}
let harita = { i: 0, buyuk: false };
function haritaEkran() {
  const h = kupaAl(s.kid).r?.harita;
  return `${psBas("Oyunun haritası", kidOyun(s.kid)?.o.ad || "")}<div class="ft-ic pg kp-bak"><button class="kp-resim ${harita.buyuk ? "buyuk" : ""}" ${tik("psHaritaBuyut")}>${img(h.r[harita.i])}</button>${h.r.length > 1 ? `<div class="kp-serit">${h.r.map((u, i) => `<button class="${i === harita.i ? "sec" : ""}" ${tik("psHaritaNo", i)}>${img(u, "", true)}</button>`).join("")}</div>` : ""}<p class="soluk orta"><a href="${escapeHtml(h.url)}" target="_blank" rel="noopener">PowerPyx'te aç</a></p></div>`;
}
const listeCiz = () => { const e = document.getElementById("psParcaL"); if (e) e.innerHTML = icerik(); };
psIs({
  psParca: (kid, i = -1) => { s = { kid, liste: Number(i), eksik: true, q: "", n: 40 }; psAc("parca", ekran); },
  psParcaListeSec: (v) => { s.liste = Number(decodeURIComponent(v)); s.n = 40; psTamCiz(); }, psParcaListe: (i) => { s.liste = Number(i); s.n = 40; psTamCiz(); }, psParcaSuz: (v) => { s.eksik = Boolean(v); s.n = 40; psTamCiz(); }, psParcaQ: (v) => { s.q = v; s.n = 40; listeCiz(); }, psParcaDaha: () => { s.n += 60; listeCiz(); },
  psParcaTik: (id) => { const p = dolu().flatMap(t => t.l).find(y => y.id === id); if (p) parcaTik(s.kid, [id], !bulundu(s.kid, p)); psTamCiz(); },
  psParcaBolum: (b) => { const l = secilen().filter(x => baslik(x) === b && !bulundu(s.kid, x.p)).map(x => x.p.id); if (!l.length) return; parcaTik(s.kid, l, true); psTamCiz(); showToast(`${l.length} parça işaretlendi.`, { type: "success", undoLabel: "Geri al", onUndo: () => { parcaTik(s.kid, l, false); psTamCiz(); } }); },
  psParcaBak: (i) => { bak = { l: secilen(), i: Number(i), r: 0, buyuk: false }; psAc("yeri", bakEkran); },
  psResim: (i) => { bak.r = Number(i); bak.buyuk = false; psTamCiz(); }, psResimBuyut: () => { bak.buyuk = !bak.buyuk; psTamCiz(); },
  psParcaGit: (y) => { bak = { ...bak, i: Math.max(0, Math.min(bak.l.length - 1, bak.i + Number(y))), r: 0, buyuk: false }; psTamCiz(); document.getElementById("filmTam").scrollTop = 0; },
  psParcaAldim: () => {
    const p = bak.l[bak.i].p, v = !bulundu(s.kid, p);
    parcaTik(s.kid, [p.id], v);
    if (v) { const j = bak.l.findIndex((x, i) => i > bak.i && !bulundu(s.kid, x.p)); if (j < 0) { showToast("Bu listede sırada eksik kalmadı.", { type: "success" }); psTamCiz(); return; } bak = { ...bak, i: j, r: 0, buyuk: false }; document.getElementById("filmTam").scrollTop = 0; }
    psTamCiz();
  },
  psHarita: () => { harita = { i: 0, buyuk: false }; psAc("harita", haritaEkran); }, psHaritaNo: (i) => { harita = { i: Number(i), buyuk: false }; psTamCiz(); }, psHaritaBuyut: () => { harita.buyuk = !harita.buyuk; psTamCiz(); }
});
