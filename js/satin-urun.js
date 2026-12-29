// Ürün sayfası: tek kelimelik karar, fiyat çizgisi, ödenecek tutar, üç aday, yorumların özü, aldım, iade sayacı.
import { todayISO } from "./state.js?v=9.48.10";
import { showToast, tutarOku } from "./ui.js?v=9.48.10";
import { eseBildir } from "./jarvis-beyin.js?v=9.48.10";
import { kestirmeHarcama, activeExpenses } from "./ev.js?v=9.48.10";
import { ben, es, adi } from "./film-veri.js?v=9.48.10";
import { urunBul, yaz, durak, karar, canliF, fiyati, gunluk, hedefOner, gercekUcuz, sahteIndirim, odenecek, benzerSozu, alindi, teslimAl, sonraDustu, gunFark, gunAd, kacGun, tl, sayiYaz, kes, adresMi, satinCiz, TUFE_ILK, IADE_GUN } from "./satin-veri.js?v=9.48.10";
import { saAc, saCiz, saGeri, bas, girdi, deger, e, tik, saIs } from "./satin-tam.js?v=9.48.10";
import { kare, cizgi } from "./satin-cizim.js?v=9.48.10";
import { adaylariBul, yolGoster, danis, sartEkle, zenginlestir, sayfadanFiyat, arastir, magazaAdi, aramaLinkleri, elleEkle, hataSozu, anahtarVar } from "./satin-ara.js?v=9.48.10";
import { alisveriseEkle } from "./liste.js?v=9.48.10";
import { arDestek, odanaKoy, olcuOlur } from "./satin-ar.js?v=9.48.10";
import { esyaSayfa } from "./satin-ev.js?v=9.48.10";

const mesgul = new Map(); // `${id}-aday` → yazı
const denendi = new Set();
const satir = (ad, d, ek = "") => `<div class="sa-sat ${ek}"><span>${ad}</span><b>${d}</b></div>`;
const baglanti = (u) => canliF(u).url || u.url || u.searchUrl || `https://www.akakce.com/arama/?q=${encodeURIComponent(u.akakceQuery || u.name)}`;
async function calis(u, tur, soz, is) {
  const k = `${u.id}-${tur}`;
  if (mesgul.has(k)) return;
  mesgul.set(k, soz); denendi.add(k);
  saCiz();
  try { await is(); } catch (x) { console.warn("Satın alma:", x?.message); showToast(hataSozu(x), { type: "error" }); }
  mesgul.delete(k);
  saCiz(); satinCiz();
}
const adayGetir = (u, bastan = false) => calis(u, "aday", "Satıştaki ürünlere bakıyorum…", async () => {
  const soyle = (s) => { mesgul.set(`${u.id}-aday`, s); saCiz(); };
  // Araştırma olmazsa adaylar yine gelir; karşılaştırma o zaman yalnız yazdığın şartlara bakar.
  const t0 = Date.now(); let arastirma = 0;
  if (anahtarVar() && (bastan || !u.rehber)) { soyle("Bu iş için ne lazım, araştırıyorum…"); try { await yolGoster(u); } catch (x) { console.warn("Yol gösterme:", x?.message); } soyle("Buna uyan ürünlere bakıyorum…"); }
  arastirma = Math.round((Date.now() - t0) / 1000);
  const g = await adaylariBul(u);
  if (g?.sureler) yaz(g, { sureler: { ...g.sureler, arastirma, toplam: Math.round((Date.now() - t0) / 1000) } });
}).then(() => dolduruver(u));
// Adaylar ekrandayken resim ve eksik özellikler arkada dolar; kişi bir şey yazıyorsa sayfa yeniden çizilmez.
async function dolduruver(u) {
  const k = `${u.id}-zengin`, g = urunBul(u.id);
  if (mesgul.has(k) || !g?.adaylar?.length) return;
  mesgul.set(k, "Resim ve eksik özellikleri tamamlıyorum…");
  const ciz = () => { if (!document.activeElement?.matches("input,textarea,select")) { saCiz(); satinCiz(); } };
  ciz();
  try { await zenginlestir(g); } catch (x) { console.warn("Satın alma:", x?.message); }
  mesgul.delete(k);
  ciz();
}
const bilgiGetir = (u) => calis(u, "bilgi", "Yorumları okuyorum…", () => arastir(u));

// ---------- parçalar ----------
const kararHtml = (u) => { const k = karar(u); return `<div class="sa-karar ${k.renk}">${k.soz}</div><p class="sa-neden">${e(k.neden.join(" "))}</p>${k.dayanak ? `<small class="sa-soluk">${k.dayanak}</small>` : ""}`; };
function grafikHtml(u) {
  const l = gunluk(u), h = Number(u.targetPrice) || 0;
  if (l.length < 2) return "";
  return `<div class="sa-kutu"><svg viewBox="0 0 328 126" class="sa-graf" role="img" aria-label="Fiyat geçmişi">${cizgi(l.map(x => x.p), { w: 328, h: 126, hedef: h && h > Math.min(...l.map(x => x.p)) * 0.6 ? h : 0, kalin: 3, renk: l.at(-1).p > l[0].p ? "#ff9d8a" : "#5fd39a" })}</svg><div class="sa-uclar"><span>${gunAd(l[0].d)}, ${sayiYaz(l[0].p)}</span><span>Bugün ${sayiYaz(l.at(-1).p)}</span></div></div>`;
}
function hedefHtml(u) {
  const o = hedefOner(u), h = Number(u.targetPrice) || 0;
  return `<div class="sa-kutu"><div class="sa-ust"><b>Hedef fiyat</b>${h ? `<span class="sa-altin">${tl(h)}</span>` : ""}</div>${o && (!h || o.h < h) ? `<p>${e(o.neden)}</p>` : ""}
    <div class="sa-girdi"><input id="saHedef" inputmode="decimal" aria-label="Hedef fiyat" placeholder="${o ? sayiYaz(o.h) : "Tutar"}" value="${h ? sayiYaz(h) : ""}" /><button class="d" ${tik("saHedefYaz", u.id)}>Kaydet</button></div>
    ${o && (!h || o.h < h) ? `<button class="d b tam" ${tik("saHedefYaz", u.id, o.h)}>${tl(o.h)} yap, inince haber ver</button>` : ""}</div>`;
}
function odemeHtml(u) {
  const o = odenecek(u), f = canliF(u);
  if (!o.etiket) return "";
  return `<div class="sa-kutu sik">${satir(o.magaza ? `Etiket, ${e(o.magaza)}` : "Etiket", sayiYaz(o.etiket))}
    <label class="sa-sat"><span>Kupon ve üyelik indirimi${o.sayfaKupon && !o.kupon ? `<small>Sayfada ${tl(o.sayfaKupon)} kupon yazıyor</small>` : ""}</span><input inputmode="decimal" value="${o.kupon ? sayiYaz(o.kupon) : ""}" placeholder="${o.sayfaKupon ? sayiYaz(o.sayfaKupon) : "yok"}" onchange="${girdi("saKupon", u.id)}" /></label>
    <label class="sa-sat"><span>Kargo${o.kargo === null ? "<small>Sayfada yazmıyor</small>" : ""}</span><input inputmode="decimal" value="${o.kargo ? sayiYaz(o.kargo) : ""}" placeholder="${o.kargo === 0 ? "ücretsiz" : "?"}" onchange="${girdi("saKargo", u.id)}" /></label>
    ${satir("Ödeyeceğin", tl(o.toplam), "son")}</div>
    ${(f.satici || []).length > 1 ? `<details class="sa-kutu"><summary><b>${f.satici.length} satıcı</b></summary>${f.satici.map(s => `<a class="sa-sat" ${adresMi(s.url) ? `href="${e(s.url)}" target="_blank" rel="noopener noreferrer"` : ""}><span>${e(s.ad)}</span><b>${sayiYaz(s.p)}${s.kargo ? ` + ${sayiYaz(s.kargo)}` : ""}</b></a>`).join("")}</details>` : ""}`;
}
function ucuzHtml(u) {
  const g = gercekUcuz(u), s = sahteIndirim(u), p = fiyati(u);
  const sahte = s ? `<div class="sa-kutu sahte"><i class="sa-damga">SAHTE İNDİRİM</i><p>${e(s)}</p></div>` : "";
  if (!p) return sahte;
  if (!g) return `${sahte}<details class="sa-kutu"><summary><b>Gerçekten ucuz mu?</b></summary><p>Eski fiyatını biliyorsan yaz, bugünün parasına çevireyim. Yazmazsan 60 gün sonra kendi kaydımızla hesaplarım.</p><div class="sa-girdi"><input id="saEskiP" inputmode="decimal" placeholder="Eski fiyat" /><input id="saEskiAy" type="month" min="${TUFE_ILK}" max="${todayISO().slice(0, 7)}" aria-label="Hangi ay" /></div><button class="d tam" ${tik("saEskiYaz", u.id)}>Hesapla</button></details>`;
  const ay = new Date(`${g.ay}-15`).toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
  return `${sahte}<div class="sa-kutu"><b class="sa-hukum">${g.yuzde === 0 ? "Gerçekte aynı fiyatta." : `Aslında ${ay} fiyatından yüzde ${Math.abs(g.yuzde)} daha ${g.yuzde < 0 ? "ucuz" : "pahalı"}.`}</b>
    <svg viewBox="0 0 328 70" class="sa-graf" aria-hidden="true">${cizgi([g.p, p], { w: 328, h: 70, renk: "#7d8794", mn: Math.min(g.p, p, g.bugun) * 0.97, mx: Math.max(g.p, p, g.bugun) * 1.03 })}${cizgi([g.bugun, p], { w: 328, h: 70, mn: Math.min(g.p, p, g.bugun) * 0.97, mx: Math.max(g.p, p, g.bugun) * 1.03 })}</svg>
    ${satir('<i class="sa-cizgi gri"></i>Etiketteki fiyat', `${sayiYaz(g.p)} › ${sayiYaz(p)}`)}${satir('<i class="sa-cizgi"></i>Bugünün parasıyla', `${sayiYaz(g.bugun)} › ${sayiYaz(p)}`)}<small class="sa-soluk">Genel enflasyona göre, Merkez Bankası tablosu.${g.elle ? ` <button class="sa-bag" ${tik("saEskiSil", u.id)}>Eski fiyatı sil</button>` : ""}</small></div>`;
}
const kacSoz = (x) => (x.yorum ? `${sayiYaz(x.yorum)} yorumda` : x.kac > 1 ? `${x.kac} yazıda` : "1 yazıda");
function bilgiHtml(u) {
  const b = u.bilgi, m = mesgul.get(`${u.id}-bilgi`);
  if (m) return `<div class="sa-kutu bekliyor"><p>${m}</p></div>`;
  if (!b) return `<button class="d tam" ${tik("saArastir", u.id)}>Yorumlarını oku, üç yıllık bedelini çıkar</button>`;
  const p = fiyati(u), yil = b.bedel.reduce((t, x) => t + x.yillik, 0);
  return `<h3 class="sa-h">En çok şikâyet edilen<span>${b.sikayet.length < 5 && b.sikayet.length ? `${b.sikayet.length} tane bulabildim` : ""}</span></h3><div class="sa-kutu sik">${b.sikayet.map((x, i) => `<div class="sa-sikayet"><i>${i + 1}</i><span>${e(x.metin)}</span><small>${kacSoz(x)}</small></div>`).join("") || "<p>Okuduğum yazılarda tekrar eden bir şikâyet yok.</p>"}</div>
    ${b.iyi.length ? `<p class="sa-iyi">Övülen: ${e(b.iyi.join(", ").toLocaleLowerCase("tr-TR"))}</p>` : ""}
    ${p ? `<h3 class="sa-h">Üç yıllık bedeli</h3><div class="sa-kutu sik">${satir("Fiyatı", sayiYaz(p))}${b.bedel.map(x => satir(`${e(x.ad)}, üç yıl${x.tahmin ? "<small>tahmin</small>" : ""}`, sayiYaz(x.yillik * 3))).join("")}${satir("Toplam", tl(p + yil * 3), "son")}</div>` : ""}
    ${b.yeni?.metin ? `<div class="sa-kutu ${b.yeni.yakin ? "uyar" : ""}"><b>${b.yeni.yakin ? "Yenisi yakında" : "Yeni model"}</b><p>${e(b.yeni.metin)}</p></div>` : ""}
    <small class="sa-soluk">${gunAd(b.gun)} günü okundu. ${b.kaynak.map(k => `<a href="${e(k.url)}" target="_blank" rel="noopener noreferrer">${e(k.ad)}</a>`).join(", ")} <button class="sa-bag" ${tik("saArastir", u.id)}>Yeniden oku</button></small>`;
}
export function olcuHtml(u) {
  const o = olcuOlur(u.olcu);
  // Kutu, 175 santimlik insan çizgisiyle aynı ölçekte durur; AR açılmayan telefonda da büyüklüğü anlatır.
  const en = o ? Math.max(o.en + 70, 120) : 0, oran = o ? Math.min(300 / en, 130 / Math.max(180, o.boy)) : 0;
  return `<h3 class="sa-h">Odana koy</h3><div class="sa-kutu">${o ? `<svg viewBox="0 0 328 140" class="sa-graf" aria-hidden="true"><path d="M0 136h328" stroke="#ffffff2e" stroke-width="2"/><g fill="#7d8794"><circle cx="44" cy="${136 - 164 * oran}" r="${11 * oran}"/><rect x="${44 - 20 * oran}" y="${136 - 150 * oran}" width="${40 * oran}" height="${150 * oran}" rx="${14 * oran}"/></g><rect x="${90}" y="${136 - o.boy * oran}" width="${o.en * oran}" height="${o.boy * oran}" rx="3" fill="#5fd39a55" stroke="#f7c15c" stroke-width="2.5"/></svg><p>En ${o.en}, boy ${o.boy}, derinlik ${o.derinlik} cm. Gri olan 175 cm boyunda biri.</p>` : "<p>Ölçülerini yaz, gerçek boyunda bir kutu olarak odana koyayım.</p>"}
    <div class="sa-girdi uc">${[["en", "En"], ["boy", "Boy"], ["derinlik", "Derinlik"]].map(([k, a]) => `<label>${a}<input id="saO${k}" inputmode="decimal" placeholder="cm" value="${u.olcu?.[k] || ""}" onchange="${girdi("saOlcu", u.id, k)}" /></label>`).join("")}</div>
    ${o ? `<button class="d b tam" ${tik("saOdana", u.id)}>Kamerada göster</button>` : ""}</div>`;
}
// ---------- yol gösterme ----------
function rehberHtml(u, kapali = false) {
  const r = u.rehber;
  if (!r) return "";
  const ic = `<p>${e(r.neden)}</p>${r.olmaz ? `<p class="sa-olmaz">${e(r.olmaz)}</p>` : ""}
    ${r.ozellik.length ? `<div class="sa-esik">${r.ozellik.map(x => `<div><span>${e(x.ad)}</span><b>${e(x.esik)}</b><small>${e(x.neden)}${x.genel ? " (genel bilgi)" : ""}</small></div>`).join("")}</div>` : ""}
    ${r.gereksiz.length ? `<p><b>Buna para verme:</b> ${e(r.gereksiz.join("; "))}</p>` : ""}`;
  const alt = `${r.dikkat.length ? `<div class="sa-kutu uyar"><b>Başlamadan önce</b>${r.dikkat.map(x => `<p>${e(x)}</p>`).join("")}</div>` : ""}
    ${r.yaninda.length ? `<h3 class="sa-h">Yanında gerekenler</h3><div class="sa-kutu sik">${r.yaninda.map((x, i) => `<div class="sa-sat"><span>${e(x.ad)}<small>${e(x.neden)}</small></span><span class="sa-mini"><button ${x.listede ? "disabled" : ""} ${tik("saYanEkle", u.id, i)}>${x.listede ? "Listede" : "Listeye ekle"}</button></span></div>`).join("")}</div>` : ""}
    ${r.almadan ? `<div class="sa-kutu"><b>Almadan olur mu?</b><p>${e(r.almadan)}</p></div>` : ""}
    <small class="sa-soluk">${gunAd(r.gun)} günü araştırıldı. ${r.kaynak.map(k => `<a href="${e(k.url)}" target="_blank" rel="noopener noreferrer">${e(k.ad)}</a>`).join(", ")}</small>`;
  return kapali ? `<details class="sa-kutu"><summary><b>Neden bu tür?</b></summary><h4 class="sa-tur">${e(r.tur)}</h4>${ic}</details>${alt}` : { ust: `<h3 class="sa-h">Sana lazım olan</h3><div class="sa-kutu sa-rehber"><h4 class="sa-tur">${e(r.tur)}</h4>${ic}</div>`, alt };
}
function danisHtml(u) {
  const m = mesgul.get(`${u.id}-danis`);
  return `<h3 class="sa-h">Aklına takılan</h3><div class="sa-kutu">${(u.sohbet || []).map(x => `<div class="sa-konus"><b>${e(x.s)}</b><p>${e(x.c)}</p></div>`).join("")}${m ? `<p class="sa-soluk">${m}</p>` : ""}<div class="sa-girdi"><input id="saDanis" maxlength="400" placeholder="Sor ya da şartını değiştir" aria-label="Sor ya da şartını değiştir" /><button class="d b" ${m || mesgul.has(`${u.id}-aday`) ? "disabled" : ""} ${tik("saDanis", u.id)}>Gönder</button></div></div>`;
}
const ayniHtml = (u) => { const s = benzerSozu(u.name, u.id); return s ? `<div class="sa-kutu uyar"><p>${e(s)}</p></div>` : ""; };
const ustHtml = (u, alt) => `<div class="sa-bas">${kare(u, 76)}<div><b>${e(u.name)}</b><small>${e(alt)}</small></div></div>`;
// Sayfa uzadıkça alttaki bağlantı bulunmuyordu: silme başlıkta da durur.
const silDugmesi = (u) => `<button aria-label="Listeden sil" ${tik("saSil", u.id)}>🗑️</button>`;
const altHtml = (u) => `<div class="sa-ince"><button class="sa-bag" ${tik("saDuzenle", u.id)}>Adını ve seçeneğini düzelt</button><button class="sa-bag" ${tik("saSil", u.id)}>Listeden sil</button></div>`;

// ---------- istek ve üç aday ----------
function istekSayfa(u) {
  const m = mesgul.get(`${u.id}-aday`), l = u.adaylar || [], sorulan = (u.sorular || []).filter(s => !s.cevap), reh = rehberHtml(u) || {};
  return `${bas(u.name, u.addedBy && u.addedBy !== adi() ? `${u.addedBy} ekledi` : "", silDugmesi(u))}<main class="ft-ic sa-ic">
    ${u.soz ? (u.soz.length > 160 ? `<details class="sa-uzun"><summary class="sa-soz">“${e(u.soz)}”</summary></details>` : `<blockquote class="sa-soz">“${e(u.soz)}”</blockquote>`) : ""}${ayniHtml(u)}
    ${!l.length ? `${(u.olcut || []).length || u.ustSinir || u.varyant ? `<h3 class="sa-h">Anladığım</h3><div class="sa-kutu sik">${satir("Ne", `${e(u.name)}${u.adet > 1 ? `, ${u.adet} adet` : ""}`)}${(u.olcut || []).map(o => satir("Şart", e(o))).join("")}${u.varyant ? satir("Yalnız", e(u.varyant)) : ""}${u.ustSinir ? satir("Üst sınır", tl(u.ustSinir)) : ""}</div>` : ""}
      ${sorulan.length ? `<h3 class="sa-h">${sorulan.length > 1 ? `${sorulan.length > 2 ? "Üç" : "İki"} sorum var` : "Tek sorum var"}</h3>${(u.sorular || []).map((s, i) => (s.cevap ? "" : `<div class="sa-kutu"><b>${e(s.soru)}</b><div class="sa-cipler">${s.secenek.map(c => `<button ${tik("saCevap", u.id, i, c)}>${e(c)}</button>`).join("")}<button ${tik("saCevap", u.id, i, "Fark etmez")}>Fark etmez</button></div></div>`)).join("")}` : ""}` : ""}
    ${m ? `<div class="sa-kutu bekliyor"><p>${m}</p></div>` : l.length ? `${reh.ust || ""}${sartHtml(u)}<h3 class="sa-h">Buna uyanlar</h3>${adayHtml(u)}${reh.alt || ""}` : `${u.adayYok ? `<div class="sa-kutu uyar"><b>Gösterecek ürün yok</b><p>Neden: ${e(u.adayYok.neden)}.</p>${Array.isArray(u.adayYok.detay) && u.adayYok.detay.length ? `<ul class="sa-detay">${u.adayYok.detay.map(x => `<li>${e(x)}</li>`).join("")}</ul>` : u.adayYok.ara ? `<p>Aradığım: “${e(u.adayYok.ara)}”.</p>` : ""}</div>${dukkanHtml(u)}${elleHtml(u)}` : ""}<button class="d b tam" ${tik("saAday", u.id)}>${u.adayYok ? "Yeniden dene" : sorulan.length ? "Soruları geç, araştır" : "Araştır, aday bul"}</button>${reh.ust || ""}${sartHtml(u)}${reh.alt || ""}`}
    ${m && reh.ust ? reh.ust : ""}${l.length || u.rehber ? danisHtml(u) : ""}
    ${altHtml(u)}</main>`;
}
// Her mağazada aynı aramanın hazır bağlantısı: ürün okunamasa da nereden bakılacağı belli olur.
const dukkanHtml = (u) => `<div class="sa-kutu"><b>Mağazalarda ara</b><div class="sa-cipler">${aramaLinkleri(u.adayYok?.ara || u.rehber?.ara?.[0] || u.akakceQuery || u.name).map(x => `<a href="${e(x.url)}" target="_blank" rel="noopener noreferrer">${x.ad} ↗</a>`).join("")}</div></div>`;
// Ek şart kutusu araştırmanın hemen altında: baştan aramadan daraltır.
function sartHtml(u) {
  if (!u.rehber) return "";
  const m = mesgul.get(`${u.id}-sart`);
  return `<div class="sa-kutu"><b>Şart ekle</b>${(u.ekSart || []).length ? `<div class="sa-cipler">${u.ekSart.map((s, i) => `<button ${tik("saSartSil", u.id, i)} aria-label="${e(s)} şartını kaldır">${e(s)} ✕</button>`).join("")}</div>` : ""}<div class="sa-girdi"><input id="saSartYaz" maxlength="120" placeholder="Örneğin: yalnız 19 inç" aria-label="Ek şart" /><button class="d b" ${m || mesgul.has(`${u.id}-aday`) ? "disabled" : ""} ${tik("saSart", u.id)}>Süz</button></div>${m ? `<p class="sa-soluk">${m}</p>` : ""}</div>`;
}
function adayHtml(u) {
  const l = u.adaylar, on = u.onAday ?? -1, sec = u.oy?.[ben()], esOy = u.oy?.[es()], secili = Number.isInteger(sec) ? sec : on >= 0 ? on : 0;
  const kisaAd = (a) => a?.kisa || kes(a?.ad, 40);
  return `${u.suzulmedi ? `<div class="sa-kutu uyar"><b>Karşılaştıramadım</b><p>Yapay zekâ cevap vermedi: bunlar süzülmemiş arama sonucu, şartlarına uymayan olabilir.</p><button class="d b tam" ${tik("saAday", u.id)}>Yeniden dene</button></div>` : ""}${u.adayKaynak ? `<p class="sa-soluk">${e(u.adayKaynak[0].toLocaleUpperCase("tr-TR") + u.adayKaynak.slice(1))}; adayları mağaza sayfalarından topladım.</p>` : ""}
    ${mesgul.has(`${u.id}-zengin`) ? `<p class="sa-soluk">${mesgul.get(`${u.id}-zengin`)}</p>` : ""}
    ${u.magazalar?.length ? `<p class="sa-soluk">Ürün bulduğum mağazalar: ${e(u.magazalar.join(", "))}.</p>` : ""}
    <p class="sa-soluk">Mağazadaki sayfası için karta iki kez dokun.</p>
    <div class="sa-adaylar">${l.map((a, i) => `<button class="${i === secili ? "sec" : ""}" ${tik("saOy", u.id, i)} aria-pressed="${i === secili}">
      <span class="sa-aust">${kare({ name: a.ad, image: a.resim, simge: u.simge }, 86)}<span class="sa-abilgi">${i === on ? `<i>Ben olsam bunu</i>` : ""}<b>${e(a.ad)}</b><strong>${tl(a.fiyat * (u.adet || 1))}</strong><em>${e([a.kisa, magazaAdi(a.url), a.temsili ? "resim internetten" : ""].filter(Boolean).join(" · "))}</em></span></span>
      <span class="sa-ozl">${(u.satirlar || []).map((s, n) => `<span><small>${e(s)}</small>${e(a.ozellik?.[n] || "Bilinmiyor")}</span>`).join("")}</span></button>`).join("")}</div>
    ${u.adayNeden ? `<div class="sa-kutu"><b>Ben olsam: ${e(kisaAd(l[on]))}</b><p>${e(u.adayNeden)}</p></div>` : ""}
    <div class="sa-kutu sik">${satir(`${e(l[secili].ad)}${u.adet > 1 ? `<small>Yukarıdaki tutar ${u.adet} adet için</small>` : ""}`, u.adet > 1 ? `Tanesi ${tl(l[secili].fiyat)}` : tl(l[secili].fiyat))}<a class="sa-sat" href="${e(l[secili].url)}" target="_blank" rel="noopener noreferrer"><span>${magazaAdi(l[secili].url) === "Akakçe" ? "Akakçe'de hangi mağaza ucuz, bak" : `Satan yer: ${e(magazaAdi(l[secili].url))}, sayfasını aç`}</span><b>↗</b></a></div>
    <button class="d b tam" ${tik("saSec", u.id, secili)}>Bunu izle</button><button class="d tam" ${tik("saAdaySil", u.id, secili)}>Seçili ürünü listeden çıkar</button>
    <div class="sa-oy"><span>${Number.isInteger(sec) ? `Sen ${e(kisaAd(l[sec]) || "bunu")} dedin` : "Bir ürüne dokun, seç"}</span></div><div class="sa-oy"><span>${Number.isInteger(esOy) && l[esOy] ? `${adi(es())} ${e(kisaAd(l[esOy]))} dedi` : `${adi(es())} henüz bakmadı`}</span>${Number.isInteger(esOy) ? "" : `<button ${tik("saEseSor", u.id)}>Sor</button>`}</div>
    ${elleHtml(u)}${dukkanHtml(u)}<button class="d tam" ${tik("saAday", u.id)}>Başka adaylar bul</button>
    ${u.sureler?.toplam >= 0 ? `<small class="sa-soluk">Son arama ${u.sureler.toplam} saniye sürdü (araştırma ${u.sureler.arastirma}, ürünleri bulma ${u.sureler.liste}, karşılaştırma ${u.sureler.secim}).</small>` : ""}`;
}
function elleHtml(u) {
  const m = mesgul.get(`${u.id}-elle`);
  return `<div class="sa-kutu"><b>Kendi bulduğunu ekle</b><p class="sa-soluk">Mağazada Paylaş > Bağlantıyı kopyala de, buraya yapıştır. Aynı özelliklerle yanına koyarım.</p><div class="sa-girdi"><input id="saLink" placeholder="Ürün linki" aria-label="Ürün linki" /></div><div class="sa-girdi"><input id="saLinkFiyat" inputmode="decimal" placeholder="Fiyat (okuyamazsam)" aria-label="Fiyat" /><button class="d b" ${m ? "disabled" : ""} ${tik("saElleEkle", u.id)}>Ekle</button></div>${m ? `<p class="sa-soluk">${m}</p>` : ""}</div>`;
}

// ---------- fiyat bekleyen ----------
function bekleSayfa(u) {
  const f = canliF(u), ilk = gunluk(u)[0]?.d;
  return `${bas("", "", silDugmesi(u))}<main class="ft-ic sa-ic">${ustHtml(u, [u.varyant, ilk ? `${-gunFark(ilk)} gündür izleniyor` : "bugün eklendi", u.addedBy && u.addedBy !== adi() ? `${u.addedBy} ekledi` : ""].filter(Boolean).join(", "))}
    ${mesgul.has(`${u.id}-fiyat`) ? `<div class="sa-kutu bekliyor"><p>${mesgul.get(`${u.id}-fiyat`)}</p></div>` : kararHtml(u)}${f.matchedTitle && !u.url ? `<small class="sa-soluk">Bulduğum ürün: ${e(f.matchedTitle)}. <button class="sa-bag" ${tik("saYanlis", u.id)}>Bu değil</button></small>` : ""}${ayniHtml(u)}${grafikHtml(u)}${odemeHtml(u)}
    <div class="sa-ikili"><a class="d" href="${e(baglanti(u))}" target="_blank" rel="noopener noreferrer">Mağazaya git</a><button class="d b" ${tik("saAldim", u.id)}>Aldım</button></div>
    ${hedefHtml(u)}${ucuzHtml(u)}${rehberHtml(u, true)}${bilgiHtml(u)}${olcuHtml(u)}${u.rehber ? danisHtml(u) : ""}${altHtml(u)}</main>`;
}

// ---------- yolda ve iade ----------
function yoldaSayfa(u) {
  const a = u.alim || {}, k = a.geliyor ? gunFark(a.geliyor) : null;
  return `${bas("", "", "")}<main class="ft-ic sa-ic">${ustHtml(u, [a.magaza, a.gun ? `${gunAd(a.gun)} alındı` : ""].filter(Boolean).join(", "))}
    <div class="sa-karar ${k !== null && k < 0 ? "bekle" : "iyi"}">${k === null ? "Yolda" : k < 0 ? "Gecikti" : k === 0 ? "Bugün" : k === 1 ? "Yarın" : `${k} gün`}</div><p class="sa-neden">${k === null ? "Geliş gününü bilmiyorum. Sipariş e-postasından ya da aşağıdan gelir." : `${gunAd(a.geliyor)}${a.saat ? `, ${e(a.saat)} arası` : ""}${k < 0 ? " bekleniyordu." : " bekleniyor."}`}</p>${dustuHtml(u)}
    <div class="sa-kutu sik"><label class="sa-sat"><span>Geliş günü</span><input type="date" value="${e(a.geliyor || "")}" onchange="${girdi("saAlim", u.id, "geliyor")}" /></label><label class="sa-sat"><span>Kargo</span><input value="${e(a.kargo || "")}" placeholder="Firma" maxlength="40" onchange="${girdi("saAlim", u.id, "kargo")}" /></label><label class="sa-sat"><span>Takip no</span><input value="${e(a.kargoNo || "")}" maxlength="40" onchange="${girdi("saAlim", u.id, "kargoNo")}" /></label>${satir("Ödenen", a.fiyat ? tl(a.fiyat) : "yazılmadı")}</div>
    ${a.kargoNo ? `<button class="d tam" ${tik("saKargoAc", u.id)}>Takip numarasını kopyala, kargoyu aç</button>` : ""}<button class="d b tam" ${tik("saGeldi", u.id)}>Geldi</button>${harcamaDugme(u)}
    <div class="sa-ince"><button class="sa-bag" ${tik("saVazgec", u.id)}>Almadım, geri al</button><button class="sa-bag" ${tik("saSil", u.id)}>Listeden sil</button></div></main>`;
}
const dustuHtml = (u) => { const f = sonraDustu(u); return f ? `<div class="sa-kutu yesil"><b>Fiyatı ${tl(f)} düştü</b><p>Bunu iade edip yenisini alırsan fark cebinde kalır. İnternetten alınanda iade kargosu satıcının bildirdiği firmayla ücretsizdir.</p><a class="d tam" href="${e(baglanti(u))}" target="_blank" rel="noopener noreferrer">Bugünkü fiyatını aç</a></div>` : ""; };
const harcamaDugme = (u) => (u.alim?.fiyat && !u.alim.harcama ? `<button class="d tam" ${tik("saHarcama", u.id)}>${tl(u.alim.fiyat)} harcamalara yaz</button>` : "");
function iadeSayfa(u) {
  const k = Math.max(0, gunFark(u.iadeSon)), cevre = 2 * Math.PI * 92;
  return `${bas("", "", "")}<main class="ft-ic sa-ic"><div class="sa-halka"><svg viewBox="0 0 206 206" aria-hidden="true"><circle cx="103" cy="103" r="92" fill="none" stroke="#ffffff1c" stroke-width="13"/><circle cx="103" cy="103" r="92" fill="none" stroke="${k <= 3 ? "#ff9d8a" : "#f7c15c"}" stroke-width="13" stroke-linecap="round" stroke-dasharray="${(Math.max(0.02, k / IADE_GUN) * cevre).toFixed(0)} 999" transform="rotate(-90 103 103)"/></svg><div><b>${k || "Son"}</b><span>${k ? "gün kaldı" : "gün bugün"}</span></div></div>
    <h2 class="sa-orta">${e(u.name)}</h2><p class="sa-orta sa-soluk">İade için son gün ${gunAd(u.iadeSon)}</p>${dustuHtml(u)}
    <div class="sa-ikili"><button class="d" ${tik("saKalsin", u.id)}>Kalsın</button><button class="d b" ${tik("saIade", u.id)}>İade ettim</button></div>
    <p class="sa-soluk">14 gün teslimle başlar, internetten alınanlar içindir ve neden göstermen gerekmez. Satıcıya süre bitmeden yazılı bildir. Kozmetik ve iç giyim gibi ürünlerde açılmış kutu geri alınmaz.</p>
    <div class="sa-kutu sik"><label class="sa-sat"><span>Teslim günü</span><input type="date" value="${e(u.alim?.teslim || "")}" max="${todayISO()}" onchange="${girdi("saTeslim", u.id)}" /></label>${satir("Ödenen", u.alim?.fiyat ? tl(u.alim.fiyat) : "yazılmadı")}</div>${harcamaDugme(u)}
    <button class="d tam" ${tik("saEsya", u.id)}>Evdeki kaydını aç</button></main>`;
}
export const urunSayfa = (id) => { const u = urunBul(id); if (!u) return `${bas("Silinmiş")}<main class="ft-ic sa-ic"><p>Bu ürün artık listede yok.</p></main>`; return { istek: istekSayfa, bekle: bekleSayfa, yolda: yoldaSayfa, iade: iadeSayfa }[durak(u)]?.(u) || esyaSayfa(u); };
async function hemenBak(u) {
  let bulundu = false;
  if (u.url) await calis(u, "fiyat", "Fiyata şimdi bakıyorum…", async () => { bulundu = await sayfadanFiyat(u); });
  else denendi.add(`${u.id}-fiyat`);
  const g = urunBul(u.id);
  if (bulundu && g && !g.bilgi && anahtarVar()) return bilgiGetir(g);
  if (bulundu || !g || g.url || durak(g) !== "bekle" || fiyati(g)) return;
  // Linksiz ve fiyatsız kayıt aslında bir aramadır: adaylar gelir, biri seçilince izlemeye döner.
  yaz(g, { asama: "istek", soz: g.soz || [g.name, g.varyant].filter(Boolean).join(", "), ...(g.varyant && !(g.ekSart || []).length ? { ekSart: [g.varyant] } : {}), adaylar: [], adayYok: null });
  saCiz(); satinCiz();
  adayGetir(g);
}
export function urunAc(id) {
  const u = urunBul(id);
  if (!u) return;
  saAc("urun", () => urunSayfa(id));
  const d = durak(u), k = (t) => `${u.id}-${t}`;
  // Sorusu kalmayan istekte adaylar, izlenen üründe yorumlar kendiliğinden bir kez gelir.
  if (d === "istek" && !u.adaylar?.length && !u.adayYok && !(u.sorular || []).some(s => !s.cevap) && !denendi.has(k("aday"))) adayGetir(u);
  // Özellikleri sayfadan okunmamış eski adaylar açılışta bir kez doldurulur.
  else if (d === "istek" && u.adaylar?.length && !u.ozlOkundu && anahtarVar() && !denendi.has(k("zengin"))) { denendi.add(k("zengin")); dolduruver(u); }
  // Fiyatı olmayan kayıt yarını beklemez: linki varsa sayfa şimdi okunur, yoksa satıştakiler şimdi aranır.
  else if (d === "bekle" && !fiyati(u) && !denendi.has(k("fiyat"))) hemenBak(u);
  else if (d === "bekle" && !u.bilgi && anahtarVar() && !denendi.has(k("bilgi"))) bilgiGetir(u);
}

// ---------- aldım ----------
let yer = "net";
function aldimSayfa(id) {
  const u = urunBul(id), o = odenecek(u), a = u.alim || {};
  return `${bas("Hayırlı olsun")}<main class="ft-ic sa-ic">${ustHtml(u, u.varyant || "")}
    <div class="sa-cipler iki"><button class="${yer === "net" ? "sec" : ""}" ${tik("saYer", id, "net")}>İnternetten</button><button class="${yer === "magaza" ? "sec" : ""}" ${tik("saYer", id, "magaza")}>Mağazadan</button></div>
    <div class="sa-kutu sik"><label class="sa-sat"><span>Ödediğin${u.adet > 1 ? `<small>${u.adet} adet</small>` : ""}</span><input id="saAFiyat" inputmode="decimal" value="${a.fiyat || o.toplam ? sayiYaz(a.fiyat || o.toplam * (u.adet || 1)) : ""}" placeholder="Tutar" /></label><label class="sa-sat"><span>Mağaza</span><input id="saAMagaza" maxlength="40" value="${e(a.magaza || o.magaza || "")}" placeholder="Nereden" /></label><label class="sa-sat"><span>Gün</span><input id="saAGun" type="date" max="${todayISO()}" value="${todayISO()}" /></label>${yer === "net" ? '<label class="sa-sat"><span>Ne zaman gelir</span><input id="saAGelis" type="date" /></label>' : ""}<label class="sa-sat"><span>Harcamalara yaz</span><input id="saAHarcama" type="checkbox" checked /></label></div>
    <button class="d b tam" ${tik("saAldimYaz", id)}>${yer === "net" ? "Yola çıkar" : "Eve koy"}</button>${yer === "magaza" ? '<p class="sa-soluk">Mağazadan elden alınanda 14 günlük yasal iade hakkı yoktur, mağazanın kendi kuralı geçerlidir.</p>' : ""}</main>`;
}
function harcamaYaz(u) {
  const { eski, yeni } = kestirmeHarcama({ merchant: u.alim.magaza || u.name, amount: Number(u.alim.fiyat), cat: "Alışveriş", tarih: u.alim.gun });
  yaz(u, { alim: { ...u.alim, harcama: true, ...(yeni ? { harcamaId: yeni.id } : {}) } });
  return eski ? "Harcama zaten yazılıymış." : "Harcamalara yazdım.";
}
let duzen = 0;
const duzenSayfa = (id) => { const u = urunBul(id); return `${bas("Düzelt")}<main class="ft-ic sa-ic"><label class="sa-alan">Adı<input id="saDAd" maxlength="120" value="${e(u.name)}" /></label><label class="sa-alan">Yalnız bu seçenek olsun<input id="saDVar" maxlength="60" value="${e(u.varyant || "")}" placeholder="siyah, 42 numara" /></label><p class="sa-soluk">Renk ve kapasite aramaya girer. Beden ve numara, mağaza linki varsa o sayfada ayrıca denetlenir.</p><label class="sa-alan">Mağaza linki<input id="saDUrl" inputmode="url" value="${e(u.url || "")}" placeholder="https://" /></label><label class="sa-alan">Üst sınır<input id="saDSinir" inputmode="decimal" value="${u.ustSinir ? sayiYaz(u.ustSinir) : ""}" placeholder="TL" /></label><button class="d b tam" ${tik("saDuzenYaz", id)}>Kaydet</button></main>`; };
const tutar = (ham) => { const n = tutarOku(ham); if (n === null) showToast("Tutarı okuyamadım. 15000 ya da 15.000 gibi yaz.", { type: "error" }); return n; };
const KARGO = [[/yurti/i, "https://www.yurticikargo.com/tr/online-servisler/gonderi-sorgula"], [/aras/i, "https://www.araskargo.com.tr/tr/online-servisler/kargo-takibi"], [/mng|dhl/i, "https://www.mngkargo.com.tr/gonderitakip"], [/s[üu]rat/i, "https://www.suratkargo.com.tr/KargoTakip/"], [/ptt/i, "https://gonderitakip.ptt.gov.tr/"], [/ups/i, "https://www.ups.com/track?loc=tr_TR"]];
// İade edilen ya da alınmayan ürünün yazdığımız harcaması sorularak silinir. Dönen işlev geri alır.
function harcamaSil(u) {
  const x = activeExpenses().find(e => e.id === u.alim?.harcamaId);
  if (!x || !confirm(`${tl(x.amount)} harcamalardan da silinsin mi?`)) return () => {};
  const yaz2 = (sil) => { x.deleted = sil; x.updatedAt = Date.now(); yaz(u, { alim: { ...u.alim, harcama: !sil } }); saveLocal(); pushSharedToCloud(); };
  yaz2(true);
  return () => yaz2(false);
}
const u_ = (id, f) => { const u = urunBul(id); return u ? f(u) : undefined; };

let sonDokunus = {};
saIs({
  saUrun: urunAc,
  saAday: (id) => u_(id, u => adayGetir(u)), saArastir: (id) => u_(id, u => bilgiGetir(u)),
  saCevap: (id, i, c) => u_(id, u => { yaz(u, { sorular: u.sorular.map((s, n) => (n === i ? { ...s, cevap: c } : s)) }); if (u.sorular.every(s => s.cevap)) adayGetir(u); else saCiz(); }),
  saDanis: (id) => u_(id, async u => { const s = deger("saDanis"); if (!s) return; let ne = ""; await calis(u, "danis", "Bakıyorum…", async () => { ne = await danis(u, s); }); if (ne) adayGetir(u, ne === "bastan"); }),
  saSart: (id) => u_(id, async u => { const s = deger("saSartYaz"); if (!s || mesgul.has(`${u.id}-aday`)) return; await calis(u, "sart", "Şartını ekliyorum…", () => sartEkle(u, s)); adayGetir(u); }),
  saSartSil: (id, i) => u_(id, u => { if (mesgul.has(`${u.id}-aday`)) return; yaz(u, { ekSart: (u.ekSart || []).filter((_, n) => n !== i) }); adayGetir(u, true); }),
  saYanEkle: (id, i) => u_(id, u => { const x = u.rehber?.yaninda[i]; if (!x) return; alisveriseEkle([{ text: x.ad }]); yaz(u, { rehber: { ...u.rehber, yaninda: u.rehber.yaninda.map((y, n) => (n === i ? { ...y, listede: true } : y)) } }); saCiz(); showToast("Alışveriş listesine ekledim.", { type: "success" }); }),
  // İki kez dokunulan kart mağazadaki sayfasını açar. İlk dokunuş sayfayı yeniden çizdiği için kart sırayla tanınır.
  saOy: (id, i) => u_(id, u => {
    const k = `${id}-${i}`, simdi = Date.now(), url = u.adaylar?.[i]?.url;
    if (sonDokunus.k === k && simdi - sonDokunus.t < 600 && adresMi(url)) { sonDokunus = {}; window.open(url, "_blank", "noopener"); return; }
    sonDokunus = { k, t: simdi };
    yaz(u, { oy: { ...(u.oy || {}), [ben()]: i } }); saCiz();
  }),
  saEseSor: (id) => u_(id, u => { eseBildir(`🛍️ ${adi()} fikrini soruyor`, `${u.name}: hangisi?`, { git: `satinalma&kayit=satin-${u.id}` }); showToast(`${adi(es())} haber aldı.`, { type: "success" }); }),
  saElleEkle: (id) => u_(id, async u => { const y = deger("saLink"), f = tutarOku(deger("saLinkFiyat")); if (!y) return; await calis(u, "elle", "Ürünü okuyorum…", () => elleEkle(u, y, f)); }),
  saAdaySil: (id, i) => u_(id, u => {
    const eski = { adaylar: u.adaylar, onAday: u.onAday, adayNeden: u.adayNeden, oy: u.oy, adayYok: u.adayYok }, kalan = (u.adaylar || []).filter((_, n) => n !== Number(i)), on = u.onAday ?? -1;
    yaz(u, { adaylar: kalan, onAday: on === Number(i) ? -1 : on > Number(i) ? on - 1 : on, adayNeden: on === Number(i) ? "" : u.adayNeden, oy: {}, ...(kalan.length ? {} : { adayYok: { gun: todayISO(), ara: u.akakceQuery || u.name, neden: "hepsini listeden çıkardın" } }) });
    saCiz(); showToast("Listeden çıkardım.", { undoLabel: "Geri al", onUndo: () => { yaz(u, eski); saCiz(); } });
  }),
  saSec: (id, i) => u_(id, u => { const a = u.adaylar?.[i]; if (!a) return; yaz(u, { asama: "bekle", ihtiyac: u.name, name: a.ad, url: a.url, image: a.resim, estPrice: a.fiyat, akakceQuery: kes(a.ad, 90), searchUrl: a.url }); urunAc(id); satinCiz(); showToast("Vitrine koydum, fiyatını her sabah izleyeceğim.", { type: "success" }); }),
  saYanlis: (id) => u_(id, u => { yaz(u, { asama: "istek", adaylar: [], url: "" }); urunAc(id); }),
  saHedefYaz: (id, n) => u_(id, u => { const h = n || tutar(deger("saHedef")); if (h === null) return; yaz(u, { targetPrice: h }); saCiz(); showToast(h ? `${tl(h)} olunca haber veririm.` : "Hedefi kaldırdım.", { type: "success" }); }),
  saKupon: (id, v) => u_(id, u => { const n = tutar(v); if (n !== null) yaz(u, { kupon: n }); saCiz(); }),
  saKargo: (id, v) => u_(id, u => { const n = tutar(v); if (n === null) { saCiz(); return; } if (v.trim()) u.kargoTutar = n; else delete u.kargoTutar; yaz(u); saCiz(); }),
  saEskiYaz: (id) => u_(id, u => { const p = tutar(deger("saEskiP")), ay = deger("saEskiAy"); if (!p || !/^\d{4}-\d\d$/.test(ay)) { showToast("Fiyatı ve ayı yaz."); return; } if (ay < TUFE_ILK) { showToast("Eylül 2024'ten sonrasını hesaplayabiliyorum."); return; } yaz(u, { eskiF: { p, ay } }); saCiz(); }),
  saEskiSil: (id) => u_(id, u => { delete u.eskiF; yaz(u); saCiz(); }),
  saOlcu: (id, k, v) => u_(id, u => { const n = Number(String(v).replace(",", ".")); yaz(u, { olcu: { ...(u.olcu || {}), [k]: n > 0 && n <= 600 ? n : 0 } }); saCiz(); }),
  saOdana: (id) => u_(id, u => { if (!arDestek()) { showToast("Kamerada göstermek iPhone'da açılır. Buradaki çizim aynı ölçülerle."); return; } odanaKoy(olcuOlur(u.olcu)); }),
  saAldim: (id) => { yer = "net"; saAc("aldim", () => aldimSayfa(id)); },
  saYer: (id, y) => { yer = y; saCiz(); },
  saAldimYaz: (id) => u_(id, u => {
    const fiyat = tutar(deger("saAFiyat")), gelis = deger("saAGelis"), yazilsin = document.getElementById("saAHarcama")?.checked;
    if (fiyat === null) return;
    alindi(u, { fiyat, magaza: deger("saAMagaza"), gun: deger("saAGun") || todayISO(), yer, ...(gelis ? { geliyor: gelis } : {}) });
    const s = yazilsin && fiyat ? harcamaYaz(u) : "";
    saGeri(); satinCiz();
    showToast(`${yer === "net" ? "Yola çıktı." : "Evdekilere girdi."} ${s}`, { type: "success" });
  }),
  saHarcama: (id) => u_(id, u => { showToast(harcamaYaz(u), { type: "success" }); saCiz(); }),
  saAlim: (id, k, v) => u_(id, u => { yaz(u, { alim: { ...(u.alim || {}), [k]: kes(v, 40) } }); saCiz(); satinCiz(); }),
  saGeldi: (id) => u_(id, u => { teslimAl(u); saCiz(); satinCiz(); showToast(`14 gün başladı, ${gunAd(u.iadeSon)} son gün.`, { type: "success" }); }),
  saTeslim: (id, v) => u_(id, u => { if (/^\d{4}-\d\d-\d\d$/.test(v) && v <= todayISO()) teslimAl(u, v); saCiz(); satinCiz(); }),
  saVazgec: (id) => u_(id, u => { harcamaSil(u); yaz(u, { asama: "bekle" }); saCiz(); satinCiz(); }),
  saKalsin: (id) => u_(id, u => { yaz(u, { kalsin: true, asama: "evde" }); saGeri(); satinCiz(); showToast("Evde. İade hakkı yine de sürüyor.", { undoLabel: "Geri al", onUndo: () => { yaz(u, { kalsin: false, asama: "iade" }); satinCiz(); } }); }),
  saIade: (id) => u_(id, u => { const geri = harcamaSil(u); yaz(u, { asama: "verildi", iadeGun: todayISO() }); saGeri(); satinCiz(); showToast("İade edildi, listeden kalktı.", { undoLabel: "Geri al", onUndo: () => { geri(); yaz(u, { asama: "iade" }); satinCiz(); } }); }),
  saKargoAc: (id) => u_(id, u => { navigator.clipboard?.writeText(u.alim.kargoNo).catch(() => {}); const k = KARGO.find(([r]) => r.test(u.alim.kargo || "")); window.open(k ? k[1] : `https://www.google.com/search?q=${encodeURIComponent(`${u.alim.kargo || "kargo"} takip`)}`, "_blank", "noopener"); }),
  saDuzenle: (id) => { duzen = id; saAc("duzen", () => duzenSayfa(duzen)); },
  saDuzenYaz: (id) => u_(id, u => {
    const ad = kes(deger("saDAd")), url = deger("saDUrl"), sinir = tutar(deger("saDSinir"));
    if (!ad || sinir === null) { if (!ad) showToast("Adını yaz."); return; }
    if (url && !adresMi(url)) { showToast("Link https ile başlamalı."); return; }
    yaz(u, { ...(ad !== u.name ? { name: ad, akakceQuery: ad } : {}), varyant: deger("saDVar"), url, ustSinir: sinir });
    saGeri(); satinCiz();
  }),
  saSil: (id) => u_(id, u => { yaz(u, { deleted: true }); saGeri(); satinCiz(); showToast("Sildim.", { undoLabel: "Geri al", onUndo: () => { yaz(u, { deleted: false }); satinCiz(); } }); })
});
