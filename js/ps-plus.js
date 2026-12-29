// PS Plus rafı: ayın oyunları ve son gün, ayrılacaklar, yeni gelenler, denemeler, klasikler, kaçan aylar, üyelik ve katalogda arama.
import { showToast, sadeYazi } from "./ui.js?v=9.48.10";
import { V, ps, kaydet, hepsi, oyunBul, aylikDurum, plusEkle, yetisir, tarih, kalanGun, gunSoz, uyum, enUyan, oynadiMi, ilgisiz, uygun, psBag, kapak, bildirAcik, paketli, oyunKod, sonrakiIndirim } from "./ps-veri.js?v=9.48.10";
import { psAc, psTamCiz, psBas, raf, satir, tik, cagir, girdi, psIs, escapeHtml } from "./ps-tam.js?v=9.48.10";

const AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const ayAd = (a) => AY[Number(String(a).slice(5)) - 1] || "";

// 14: ayın oyunları kartı. Ana sayfada da aynısı durur, hepsi eklenince küçülür.
export function aylikKart(kisa = false) {
  const a = aylikDurum();
  if (!a) return "";
  if (!a.kalan.length) return kisa ? "" : `<div class="fv-kart pg-ay tamam"><b>✓ ${ayAd(a.ay)} ayının oyunları kitaplığında</b><p>${a.l.map(x => escapeHtml(x.o.ad)).join(", ")}</p><button class="duz soluk" ${tik("psEkleGeri", a.ay)}>Yanlış işaretledim</button></div>`;
  return `<div class="pg-ay ${a.gun <= 3 ? "acil" : ""}"><div class="ust"><strong>${a.gun}</strong><div><b>${a.gun === 0 ? "Bugün son gün" : "gün kaldı"}</b><p>${ayAd(a.ay)} ayının ${a.l.length} oyununu ${tarih(a.sonGun, { day: "numeric", month: "long", weekday: "long" })} gününe kadar kitaplığına ekle. İndirmen gerekmez.</p></div></div>
    ${a.l.map(x => satir(x.o, `${(x.plat || []).join(", ")}${x.alindi ? "" : ` · ${escapeHtml(uyum(x.o).neden || "Üyelikle ücretsiz")}`}`, x.alindi ? `<em class="var">✓ Eklendi</em>` : `<div class="pg-iki">${psBag(x.o, "Aç", "pg-ac")}<button ${tik("psEkledim", x.k)}>Ekledim</button></div>`)).join("")}
    ${a.kalan.length > 1 ? `<button class="fv-genis" ${tik("psHepsiEkli")}>Hepsini ekledim</button>` : ""}</div>`;
}

// 22: "sana uyar mı" sıralaması
const pakette = () => hepsi().filter(o => paketli(o) && uygun(o));
const oynanmamis = (l) => l.filter(o => !oynadiMi(o) && !ilgisiz(o));
export const yeniGelen = () => { const l = pakette().filter(o => o.geldi), son = l.map(o => o.geldi).sort().at(-1); return son ? enUyan(l.filter(o => kalanGun(o.geldi) > -32 || o.geldi === son), 14).map(x => x.o) : []; };
export const sanaGore = (n = 12) => enUyan(oynanmamis(pakette()).filter(o => !o.gidis), n).map(x => x.o);
export const ayrilan = () => hepsi().filter(o => o.gidis && kalanGun(o.gidis) >= 0).sort((a, b) => a.gidis.localeCompare(b.gidis) || (b.durum === "oynuyor") - (a.durum === "oynuyor") || uyum(b).p - uyum(a).p);
export const birlikte = (n = 14) => {
  // Birlikte oynanan oyunda tür uyumunun yanında koltukta iki kişi oynanabilmesi ve hafifliği de sayılır; spor simülasyonları geriye düşer.
  const ek = (o) => (o.tur.some(t => ["Parti", "Bulmaca", "Aile"].includes(t)) ? 16 : 0) + (o.tur.some(t => ["Platform", "Macera"].includes(t)) ? 9 : 0) - (o.tur.some(t => ["Spor", "Dövüş", "Yarış"].includes(t)) ? 14 : 0) + (paketli(o) ? 8 : 0);
  return hepsi().filter(o => o.yerel && !oynadiMi(o) && !ilgisiz(o) && uygun(o) && (paketli(o) || ["satin", "plus"].includes(o.sahip) || o.f)).map(o => ({ o, p: uyum(o).p + ek(o) })).sort((a, b) => b.p - a.p).slice(0, n).map(x => x.o);
};

function uyelikKart() {
  const u = ps().ayar.uyelikSon, n = u ? kalanGun(u) : null, k = (V.plus.kampanya || []).find(x => kalanGun(x.gun) > -25), s = sonrakiIndirim();
  return `<div class="fv-kart"><b>💳 Üyelik</b><p>${u ? (n >= 0 ? `${tarih(u, { day: "numeric", month: "long", year: "numeric" })} günü bitiyor, ${gunSoz(n)} var.` : `${tarih(u)} günü bitmiş görünüyor.`) : "Bitiş gününü bir kez yazarsan önceden haber veririm."}${u && n < 60 ? ` ${k ? `Mağazada şu an ${escapeHtml(k.ad)} var, yenileme fiyatına bak.` : `Yenileme indirimi çoğu yıl ${escapeHtml(s.ad)} döneminde (${tarih(s.gun)} civarı) geliyor.`}` : ""}</p>
    <label class="pg-tarih">Bitiş günü <input type="date" value="${escapeHtml(u || "")}" onchange="${girdi("psAyar", "uyelikSon")}" /></label></div>`;
}
// 26: yalnız oynadığın oyunların ücretsiz Plus paketleri
export function paketlerim() {
  const l = hepsi().filter(o => ["oynuyor", "bitti"].includes(o.durum) && o.kod.length > 3);
  return (V.plus.paket || []).map(p => ({ p, o: l.find(o => oyunKod(p.ad).startsWith(`${o.kod} `)) })).filter(x => x.o && x.o.durum === "oynuyor").slice(0, 6);
}
function plusEkran() {
  const git = ayrilan(), d = V.plus.duyuru || {}, s = V.plus.sonraki, denemeL = enUyan(oynanmamis(hepsi().filter(o => o.deneme && !paketli(o) && uygun(o))), 14), klasik = enUyan(oynanmamis(pakette().filter(o => o.paket === "deluxe")), 14).map(x => x.o), kacan = (V.plus.gecmis || []).filter(g => g.ay !== V.plus.aylik?.ay && g.ay < (V.plus.aylik?.ay || "9")).slice(0, 6), pk = paketlerim();
  if (!V.plus.updatedAt) return `${psBas("PS Plus")}<div class="ft-ic"><div class="fv-kart orta"><b>Liste hazırlanıyor</b><p>PS Plus listesi günde iki kez mağazadan geliyor. Biraz sonra yeniden bak.</p></div></div>`;
  return `${psBas("PS Plus", "Deluxe, Türkiye listesi")}<div class="ft-ic pg">
    ${aylikKart()}
    ${s ? `<div class="fv-kart mavi"><b>📣 ${ayAd(s.ay)} ayının oyunları belli oldu</b><p>${tarih(s.bas, { day: "numeric", month: "long", weekday: "long" })} açılıyor. Alacağın varsa bekle, ücretsiz gelecek.</p>${s.oyunlar.map(x => { const o = oyunBul(x.ad); return o ? satir(o, escapeHtml(uyum(o).neden)) : `<p>${escapeHtml(x.ad)}</p>`; }).join("")}</div>`
      : d.aylik ? `<div class="fv-kart"><b>Sıradaki duyuru ${tarih(d.aylik, { day: "numeric", month: "long", weekday: "long" })}</b><p>Yeni ayın oyunları akşam 19.30 civarı açıklanıyor. Kataloğun yenileri ${tarih(d.katalog)}. İkisini de aynı akşam haber veririm.</p></div>` : ""}
    ${git.length ? `<section class="fv-raf"><h3>Gidenler <span>${git.length} oyun</span></h3><div class="fv-kart">${git.map(o => satir(o, `<em class="${o.durum === "oynuyor" ? "pg-k" : ""}">${o.durum === "oynuyor" ? "Şu an oynuyorsun. " : ""}${tarih(o.gidis)}</em> · ${escapeHtml(yetisir(o))}`)).join("")}<small>Süreler yaklaşıktır.</small></div></section>` : ""}
    ${raf("Kataloğa yeni gelenler", yeniGelen(), { sag: "sana uygunluk sırasıyla" })}
    ${raf("Sana göre pakette", sanaGore(14), { git: cagir("psKatalog", "") })}
    <button class="fv-satirdugme" ${tik("psKatalog", "")}><span>🔎</span><div><b>Bütün katalogda ara</b><small>${V.katalog.length} oyun: tür, süre, kaç kişilik</small></div><em>›</em></button>
    ${denemeL.length ? raf("Denemeler", denemeL.map(x => x.o), { sag: "almadan 1-5 saat oyna" }) : ""}
    ${raf("Klasikler köşesi", klasik, { sag: "yalnız Deluxe'te" })}
    ${pk.length ? `<section class="fv-raf"><h3>Oynadığın oyunlara ücretsiz paket</h3><div class="fv-kart">${pk.map(({ p, o }) => satir({ ...o, ad: p.ad.slice(0, 70), kapak: p.kapak || o.kapak }, "", psBag({ id: p.id, ad: p.ad }, "Aç", "pg-ac"))).join("")}</div></section>` : ""}
    <details class="fv-kart"><summary>Aylık oyun ile katalog arasındaki fark</summary><p><b>Ayın oyunları</b> bir ay açık kalır. O sürede eklersen üyeliğin sürdükçe senindir, eklemezsen kaçar.</p><p><b>Katalog</b> oyunları için acele yok, ama oyun katalogdan çıkınca eklemiş olsan da kapanır.</p><p>Üyelik biterse ikisi de kilitlenir, yenileyince geri gelir.</p></details>
    ${kacan.length ? `<details class="fv-kart"><summary>Geçmiş aylar</summary>${kacan.map(g => { const al = ps().plusAl[g.ay] || [], yok = g.adlar.filter((ad, i) => !al.includes(g.k?.[i] || ad) && !["satin", "plus"].includes(oyunBul(ad)?.sahip)); return `<p><b>${ayAd(g.ay)}</b> · ${g.adlar.map(ad => `${yok.includes(ad) ? "" : "✓ "}${escapeHtml(ad)}`).join(", ")}${yok.length ? "" : " · hepsi sende"}</p>`; }).join("")}<small>${V.psn?.alinanVar ? "✓ hesabında olanlar." : "Hesabın bağlanınca hangilerini kaçırdığın kendiliğinden işaretlenir."}</small></details>` : ""}
    ${(V.plus.gitti || []).length ? `<details class="fv-kart"><summary>Son çıkanlar</summary><p>${V.plus.gitti.map(g => escapeHtml(g.ad)).join(", ")}</p></details>` : ""}
    ${uyelikKart()}
    <p class="fv-dip">Kaynak: playstation.com Türkiye. Güncelleme ${escapeHtml(new Date(V.plus.updatedAt).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}</p></div>`;
}

// ---------- 31: katalogda arama ----------
let ara = { q: "", tur: "", sure: "", kisi: "", n: 24 };
const SURE = { kisa: ["Kısa, 10 saate kadar", (s) => s > 0 && s <= 10], orta: ["10-25 saat", (s) => s > 10 && s <= 25], uzun: ["Uzun", (s) => s > 25] };
function katalogListe() {
  const q = sadeYazi(ara.q);
  let l = pakette().filter(o => (!q || sadeYazi(o.ad).includes(q)) && (!ara.tur || o.tur.includes(ara.tur)) && (!ara.sure || SURE[ara.sure][1](o.saat)) && (!ara.kisi || (ara.kisi === "yerel" ? o.yerel : ara.kisi === "cevrim" ? o.cevrim : ara.kisi === "yeni" ? !oynadiMi(o) : o.paket === "deluxe")));
  return enUyan(l, 900);
}
function katalogEkran() {
  const turler = Object.entries(pakette().flatMap(o => o.tur).reduce((s, t) => ({ ...s, [t]: (s[t] || 0) + 1 }), {})).filter(([, n]) => n >= 6).sort((a, b) => b[1] - a[1]).map(([t]) => t), l = katalogListe(), sec = (k, bos, d) => `<select aria-label="${bos}" onchange="${girdi("psKatSuz", k)}"><option value="">${bos}</option>${d.map(([v, ad]) => `<option value="${escapeHtml(v)}" ${ara[k] === v ? "selected" : ""}>${escapeHtml(ad)}</option>`).join("")}</select>`;
  return `${psBas("Katalog", `${l.length} oyun, sana uygunluk sırasıyla`)}<div class="ft-ic pg"><div class="fv-ara"><input id="psKatAra" type="search" value="${escapeHtml(ara.q)}" placeholder="Oyun adı" oninput="${girdi("psKatSuz", "q")}" /></div>
    <div class="fv-cip">${sec("tur", "Tür", turler.map(t => [t, t]))}${sec("sure", "Süre", Object.entries(SURE).map(([k, [ad]]) => [k, ad]))}${sec("kisi", "Hepsi", [["yerel", "Koltukta iki kişi"], ["cevrim", "Çevrim içi"], ["yeni", "Oynamadıklarım"], ["klasik", "Klasikler"]])}</div>
    <div id="psKatL">${katL(l)}</div></div>`;
}
const katL = (l) => (l.slice(0, ara.n).map(({ o, u }) => satir(o, `${[o.tur.slice(0, 2).join(", "), o.saat > 0 ? `≈${o.saat} saat` : "", o.yerel ? "👫" : ""].filter(Boolean).join(" · ")}${u.p >= 62 ? `<br><em class="pg-u">${escapeHtml(u.neden)}</em>` : ""}`)).join("") || `<div class="fv-kart orta"><b>Buna uyan oyun yok</b><p>Süzgeçlerden birini kaldır.</p></div>`) + (l.length > ara.n ? `<button class="fv-genis" ${tik("psKatDaha")}>${l.length - ara.n} oyun daha</button>` : "");

psIs({
  psPlus: () => psAc("plus", plusEkran), psKatalog: (tur) => { ara = { q: "", tur, sure: "", kisi: "", n: 24 }; psAc("katalog", katalogEkran); },
  psKatSuz: (k, v) => { ara[k] = v; ara.n = 24; if (k === "q") { const e = document.getElementById("psKatL"); if (e) e.innerHTML = katL(katalogListe()); } else psTamCiz(); }, psKatDaha: () => { ara.n += 40; psTamCiz(); },
  psEkledim: (k) => { plusEkle(k); const a = aylikDurum(); showToast(a?.kalan.length ? `Eklendi, ${a.kalan.length} oyun kaldı.` : "Hepsi tamam. Bu ay için bir daha uyarmam.", { type: "success", undoLabel: "Geri al", onUndo: () => { plusEkle(k, false); yenile(); } }); yenile(); },
  psHepsiEkli: () => { const a = aylikDurum(); a.kalan.forEach(x => plusEkle(x.k)); showToast("Hepsi tamam. Bu ay için bir daha uyarmam.", { type: "success", undoLabel: "Geri al", onUndo: () => { a.kalan.forEach(x => plusEkle(x.k, false)); yenile(); } }); yenile(); },
  psEkleGeri: (ay) => { ps().plusAl[ay] = []; kaydet(); yenile(); },
  psAyar: (k, v) => { ps().ayar[k] = v; kaydet(); psTamCiz(); }, psBildir: (k) => { const a = ps().ayar; a.bildir = { ...(a.bildir || {}), [k]: !bildirAcik(k) }; kaydet(); psTamCiz(); }
});
let ciz = () => {};
export const psPlusHook = (f) => { ciz = f; };
const yenile = () => { psTamCiz(); ciz(); };
export { kapak, ayAd };
