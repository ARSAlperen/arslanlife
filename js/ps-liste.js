// PlayStation listeleri: indirimler, kitaplık, çıkışlar, bütçe ve indirim takvimi, ekran görüntüsünden ekleme, ayarlar.
import { state, todayISO } from "./state.js?v=9.48.10";
import { showToast, sadeYazi, fotoKucult, tutarOku } from "./ui.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { V, ps, kaydet, hepsi, oyunYa, oyunKod, seriKok, enUyan, oynadiMi, ilgisiz, uygun, paketli, indirimde, gercekDip, alinirMi, puanBenim, BUYUK_INDIRIM, sonrakiIndirim, sonGunu, tl, tarih, kalanGun, gunSoz, bildirAcik, psYukle, kayitYaz, kisaAd } from "./ps-veri.js?v=9.48.10";
import { psAc, psTamCiz, psBas, satir, cip, fiyatSoz, karo, tik, cagir, girdi, psIs, escapeHtml } from "./ps-tam.js?v=9.48.10";
import { buAyOyun, izle, bekle } from "./ps-oyun.js?v=9.48.10";

const bende = (o) => ["satin", "plus"].includes(o.sahip);
const bos = (b, p = "") => `<div class="fv-kart orta"><b>${b}</b>${p ? `<p>${p}</p>` : ""}</div>`;

// ---------- 7, 9, 72, 77: indirimler ----------
const alinabilir = () => hepsi().filter(o => indirimde(o) && !bende(o) && !o.oynadi && !paketli(o) && !ilgisiz(o) && uygun(o));
// Ana sayfadaki beş indirim: hem zevkine uyan hem de fiyatı gerçekten iyi olanlar.
export const besIndirim = () => enUyan(alinabilir(), 400).map(({ o, u }) => ({ o, n: u.p + Math.min(80, o.f.yuzde) * 0.35 + (gercekDip(o.f) ? 14 : 0) + (alinirMi(o).k === "al" ? 10 : 0) })).sort((a, b) => b.n - a.n).slice(0, 5).map(x => x.o);
// Sonlanmaya iki gün kalmış, fiyatını beklediği oyunlar 71
export const beklenen = () => hepsi().filter(o => o.takip && !o.takip.owned && !bende(o)).sort((a, b) => indirimde(b) - indirimde(a) || (b.f?.yuzde || 0) - (a.f?.yuzde || 0));
let ind = { q: "", suz: "bana", n: 24 };
const IND = { bana: "Sana göre", dip: "En düşüğünde", yeni: "Yeni", son: "Bitiyor", plus: "Plus'a özel", ucuz: "500 ₺ altı" };
function indListe() {
  const q = sadeYazi(ind.q), l = q ? hepsi().filter(o => indirimde(o) && sadeYazi(o.ad).includes(q)) : alinabilir();
  if (ind.suz === "dip") return l.filter(o => gercekDip(o.f)).sort((a, b) => b.f.yuzde - a.f.yuzde);
  if (ind.suz === "son") return l.filter(o => o.f.bitis).sort((a, b) => a.f.bitis.localeCompare(b.f.bitis) || b.f.yuzde - a.f.yuzde);
  return enUyan(l.filter(o => (ind.suz === "yeni" ? o.f.yeni : ind.suz === "plus" ? o.f.plusFiyat && o.f.plusFiyat < o.f.fiyat : ind.suz === "ucuz" ? o.f.fiyat <= 500 : true)), 900).map(x => x.o);
}
const indL = () => { const l = indListe(); return (l.slice(0, ind.n).map(o => satir(o, `${fiyatSoz(o)}${o.f.plusFiyat && o.f.plusFiyat < o.f.fiyat ? ` · Plus ile ${tl(o.f.plusFiyat)}` : ""}${o.f.bitis ? `<br>${escapeHtml(tarih(sonGunu(o.f.bitis)))} son gün` : ""}`, `<em class="var"><b class="pg-y">%${o.f.yuzde}</b>${gercekDip(o.f) ? "<br>en düşüğü" : ""}</em>`)).join("") || bos(ind.suz === "dip" ? "Şu an kaydımdaki en düşük fiyatında oyun yok" : "Buna uyan indirim yok", ind.suz === "dip" ? "Bir oyunun en düşüğünü bilmem için fiyatının değiştiğini görmüş olmam gerekiyor. Kayıt her gün büyüyor." : "Başka bir süzgeç dene.")) + (l.length > ind.n ? `<button class="fv-genis" ${tik("psIndDaha")}>${l.length - ind.n} oyun daha</button>` : ""); };
const indirimEkran = () => `${psBas("İndirimler", "Pakette olan ve sende olanlar gizli")}<div class="ft-ic pg"><div class="fv-ara"><input id="psIndAra" type="search" value="${escapeHtml(ind.q)}" placeholder="İndirimde oyun ara" oninput="${girdi("psIndQ")}" /></div>${cip(Object.entries(IND), ind.suz, "psIndSuz")}<div id="psIndL">${indL()}</div></div>`;

// ---------- 8, 33, 34, 40: kitaplık ----------
let kit = { q: "", suz: "hepsi", n: 45 };
export const kitaplik = () => hepsi().filter(o => o.sahip || oynadiMi(o));
export const acilmamis = () => enUyan(hepsi().filter(o => bende(o) && !oynadiMi(o) && !ilgisiz(o)), 20).map(x => x.o);
const KIT = { hepsi: ["Hepsi", () => true], satin: ["Satın aldıkların", o => o.sahip === "satin"], plus: ["PS Plus", o => o.sahip === "plus"], oynadi: ["Oynadıkların", oynadiMi], kapali: ["Hiç açmadıkların", o => bende(o) && !oynadiMi(o)], oynuyor: ["Oynuyorum", o => o.durum === "oynuyor"], sirada: ["Sırada", o => o.durum === "sirada"], bitti: ["Bitti", o => o.durum === "bitti"], biraktim: ["Bıraktım", o => o.durum === "biraktim"], birgun: ["Bir gün", o => o.durum === "birgun"] };
const kitL = () => {
  const q = sadeYazi(kit.q), l = (kit.suz === "birgun" ? hepsi() : kitaplik()).filter(KIT[kit.suz][1]).filter(o => !q || sadeYazi(o.ad).includes(q)).sort((a, b) => String(b.psn?.son || "").localeCompare(String(a.psn?.son || "")) || puanBenim(b) - puanBenim(a) || a.ad.localeCompare(b.ad, "tr"));
  return (l.length ? `<div class="pg-duvar">${l.slice(0, kit.n).map(o => karo(o, o.kayit?.puan ? "★".repeat(o.kayit.puan) : o.psn?.y ? `%${o.psn.y} · ${o.ad}` : "")).join("")}</div>` : bos("Burada oyun yok", ["satin", "plus", "kapali"].includes(kit.suz) && !V.psn?.alinanVar ? "Bunu bilmem için PlayStation hesabının bağlanması gerekiyor." : "")) + (l.length > kit.n ? `<button class="fv-genis" ${tik("psKitDaha")}>${l.length - kit.n} oyun daha</button>` : "");
};
const kitEkran = () => { const n = kitaplik().length; return `${psBas("Kitaplığım", `${n} oyun`)}<div class="ft-ic pg"><div class="fv-ara"><input id="psKitAra" type="search" value="${escapeHtml(kit.q)}" placeholder="Kitaplıkta ara" oninput="${girdi("psKitQ")}" /></div>${cip(Object.entries(KIT).map(([k, [ad]]) => [k, ad]), kit.suz, "psKitSuz")}<div id="psKitL">${kitL()}</div><button class="fv-satirdugme" ${tik("psFoto")}><span>📷</span><div><b>Ekran görüntüsünden ekle</b><small>Kitaplık, istek listesi ya da mağaza ekranı</small></div><em>›</em></button></div>`; };

// ---------- 79, 80, 81, 83: çıkışlar ----------
// Beklenen ilk üç oyun ve oynadığı serilerin yenileri takvime kendiliğinden girer; çıkarılan bir daha eklenmez.
const ILK_UC = ["Until Dawn 2", "Metro 2039", "Tomb Raider: Legacy of Atlantis"];
export function cikisTamamla() {
  const p = ps();
  if (!V.cikis.length) return;
  p.ayar.cikisYok ||= [];
  const var_ = new Set([...p.releases.map(r => oyunKod(r.name)), ...p.ayar.cikisYok]), sevdigi = new Set(hepsi().filter(o => !o.cikis && (oynadiMi(o) || bende(o)) && !(o.kayit?.puan <= 2)).map(o => seriKok(o.ad)).filter(k => k.length > 3)), ek = [];
  hepsi().filter(o => o.cikis && kalanGun(o.cikis) >= 0 && !var_.has(o.kod) && !ilgisiz(o) && uygun(o)).forEach(o => { if (ILK_UC.some(a => oyunKod(a) === o.kod) || sevdigi.has(seriKok(o.ad))) ek.push({ id: Date.now() + ek.length, name: o.ad, date: o.cikis, note: "", oto: true, ...(o.id ? { pid: o.id } : {}) }); });
  // Eskiyen kayıtlar takvimden düşer.
  const eski = p.releases.length;
  p.releases = [...ek, ...p.releases.filter(r => !(r.oto && r.date && kalanGun(r.date) < -60))];
  if (ek.length || p.releases.length !== eski) kaydet();
}
export const bekledigim = () => hepsi().filter(o => o.bekle && !oynadiMi(o) && !(o.cikis && kalanGun(o.cikis) < -30)).sort((a, b) => String(a.cikis || "9").localeCompare(String(b.cikis || "9")));
export const cikanlar = (n = 14) => { const l = hepsi().filter(o => o.cikis && kalanGun(o.cikis) >= 0 && !o.bekle && !ilgisiz(o) && uygun(o)); return enUyan(l, n).map(x => x.o).sort((a, b) => a.cikis.localeCompare(b.cikis)); };
const cikisSoz = (o) => (o.cikis ? `${tarih(o.cikis, { day: "numeric", month: "long", weekday: "long" })}${kalanGun(o.cikis) >= 0 ? ` · ${gunSoz(kalanGun(o.cikis))}` : " · çıktı"}${o.oncekiGun ? "<br>Gün değişti" : ""}` : "Günü belli değil");
function cikisEkran() {
  const b = bekledigim(), c = cikanlar(40), y = V.plus.yayin;
  return `${psBas("Çıkışlar", "Günler mağazadan kendiliğinden güncellenir")}<div class="ft-ic pg">
    ${y?.gun && kalanGun(y.gun) > -14 ? `<div class="fv-kart mavi"><b>📺 ${escapeHtml(y.ad || "State of Play")}, ${tarih(y.gun)}</b><p>${kalanGun(y.gun) > 0 ? `${gunSoz(kalanGun(y.gun))} var. Ajanda'ya yazıldı.` : y.l?.length ? `Sana uyan duyurular: ${escapeHtml(y.l.slice(0, 3).join(", "))}.` : "Yayın yapıldı."}</p></div>` : ""}
    ${b.length ? `<section class="fv-raf"><h3>Beklediklerin <span>çıkınca haber veririm</span></h3><div class="fv-kart">${b.map(o => satir(o, cikisSoz(o), `<button ${tik("psBekleme", o.kod)}>Bırak</button>`)).join("")}</div></section>` : ""}
    <section class="fv-raf"><h3>Yakında çıkacaklar</h3><div class="fv-kart">${c.map(o => satir(o, cikisSoz(o), `<button ${tik("psBekleEkle", o.kod)}>Bekle</button>`)).join("") || "<p>Liste mağazadan geliyor.</p>"}</div></section>
    <p class="soluk">Ön sipariş önermem: dijital oyun tükenmez, incelemeler çıkış günü burada özetlenir.</p></div>`;
}

// ---------- 74, 75: bütçe ve büyük indirimler ----------
function butceEkran() {
  const t = buAyOyun(), b = Number(ps().ayar.butce) || 0, bugun = todayISO(), y = Number(bugun.slice(0, 4)), son = sonrakiIndirim(), l = BUYUK_INDIRIM.map(([ad, g]) => ({ ad, gun: `${y}-${g}` >= bugun ? `${y}-${g}` : `${y + 1}-${g}` })).sort((p, q) => p.gun.localeCompare(q.gun)), acik = (V.plus.kampanya || []).filter(k => kalanGun(k.gun) > -21);
  return `${psBas("Bütçe ve indirim takvimi")}<div class="ft-ic pg"><div class="fv-kart"><b>Bu ay oyuna ${tl(t)}</b>${b ? `<div class="ds-yol pg-but ${t > b ? "asti" : ""}"><i style="width:${Math.min(100, Math.round(t / b * 100))}%"></i></div><p>${t > b ? `Bütçeyi ${tl(t - b)} aştın. Kitaplığında açılmamış ${acilmamis().length} oyun var.` : `${tl(b - t)} kaldı.`}</p>` : "<p>Aylık bir tavan yazarsan kalanı gösteririm.</p>"}
    <div class="pg-hedef"><label>Aylık oyun bütçesi <input inputmode="numeric" placeholder="₺" value="${b || ""}" onchange="${girdi("psButceYaz")}" /></label></div><small>Harcamalar bölümündeki PlayStation kayıtlarından hesaplanır.</small></div>
    ${acik.map(k => `<div class="fv-kart mavi"><b>🏷️ ${escapeHtml(k.ad)}</b><p>${tarih(k.gun)} günü başladı, mağazada sürüyor.</p></div>`).join("")}
    <section class="fv-raf"><h3>Büyük indirimler</h3><div class="fv-kart">${l.map(x => `<div class="pg-surum"><span>${escapeHtml(x.ad)}</span><b>${tarih(x.gun)} civarı</b></div>`).join("")}<small>Geçen yılların günlerinden tahmin. Sıradaki: ${escapeHtml(son.ad)}, ${kalanGun(son.gun)} gün.</small></div></section></div>`;
}

// ---------- 35: ekran görüntüsünden ekleme ----------
let foto = null;
const FOTO_TUR = { kitaplik: "Kitaplığıma", plus: "PS Plus'tan aldıklarıma", istek: "Fiyatını izlediklerime" };
function fotoEkran() {
  const f = foto || {};
  return `${psBas("Ekran görüntüsünden ekle")}<div class="ft-ic pg">${f.bekle ? bos("Oyunları okuyorum…", "Birkaç saniye sürer.") : f.l?.length ? `<p class="soluk">Nereye ekleyeyim?</p>${cip(Object.entries(FOTO_TUR), f.tur, "psFotoTur")}<div class="fv-kart">${f.l.map((x, i) => `<label class="pg-sec"><input type="checkbox" ${x.sec ? "checked" : ""} onchange="${cagir("psFotoSec", i)}" /><span>${escapeHtml(x.ad)}${x.var ? "<small>zaten kayıtlı</small>" : ""}</span></label>`).join("")}</div><button class="ft-sari" ${tik("psFotoEkle")}>${f.l.filter(x => x.sec).length} oyunu ekle</button>`
    : `<div class="fv-kart"><b>Nasıl?</b><p>PS App'te kitaplığının ya da istek listenin ekran görüntüsünü al, buradan seç. Birkaç görüntüyü birlikte seçebilirsin.</p>${f.hata ? `<p>${escapeHtml(f.hata)}</p>` : ""}</div><label class="ft-sari pg-dosya">Görüntü seç<input type="file" accept="image/*" multiple onchange="psFotoOku(this)" /></label>`}</div>`;
}
export async function psFotoOku(kutu) {
  const d = [...(kutu.files || [])].slice(0, 6);
  if (!d.length) return;
  foto = { bekle: true }; psTamCiz();
  try {
    const parca = [];
    for (const f of d) parca.push({ inlineData: { mimeType: "image/jpeg", data: await fotoKucult(f, 1400) } });
    const j = extractJsonObject(await callGemini([{ text: `Bunlar PlayStation ekran görüntüleri (kitaplık, istek listesi, mağaza ya da kupa listesi). Görünen OYUNLARIN tam adlarını yaz; ek içerik, uygulama ve reklam yazma, göremediğini uydurma. SADECE JSON: {"tur":"kitaplik|plus|istek","oyun":["ad"]}. İstek listesi ya da mağaza ise istek, PS Plus etiketli kitaplıksa plus, değilse kitaplik.` }, ...parca], true, { maxOutputTokens: 2500, temperature: 0 })) || {};
    const gor = new Set(), l = (Array.isArray(j.oyun) ? j.oyun : []).map(a => kisaAd(String(a || "").slice(0, 90))).filter(a => { const k = oyunKod(a); return k && !gor.has(k) && gor.add(k); }).slice(0, 80).map(ad => { const v = Boolean(oyunYa(ad).sahip || oyunYa(ad).takip); return { ad, var: v, sec: !v }; });
    foto = l.length ? { l, tur: FOTO_TUR[j.tur] ? j.tur : "kitaplik" } : { hata: "Görüntüde oyun adı okuyamadım. Daha yakından çekilmiş bir görüntü dene." };
  } catch (e) { foto = { hata: state.config.geminiKey ? "Şu an okuyamadım, biraz sonra yeniden dene." : "Bunun için Ayarlar'da Gemini anahtarı gerekiyor." }; }
  psTamCiz();
}

// ---------- 96: ayarlar ----------
const BILDIR = { aylik: ["Ayın oyunları", "Bir hafta, 3 gün kala ve son gün"], duyuru: ["PS Plus duyuruları", "Açıklandığı akşam"], ayrilan: ["Paketten çıkanlar", "Oynadığın ya da sıraya koyduğun oyun gidiyorsa"], fiyat: ["Beklediğin fiyat", "Hedefe inince ve indirimin son günü"], cikis: ["Çıkışlar", "Gün değişince ve çıktığı gün"], yayin: ["State of Play", "Yayın günü"], uyelik: ["Üyelik bitişi", "Bir ay ve bir hafta kala"], kupa: ["Kupalar", "Yeni oyunun platin yolu hazır olunca, ayda bir de yarım kalan platin"] };
const HESAP_HATA = {
  anahtar: "Oyun aldığın hesabın anahtarı kabul edilmedi, yenilenmesi gerekiyor (PSN_NPSSO).",
  anahtar2: "Kupa hesabının anahtarı kabul edilmedi, yenilenmesi gerekiyor (PSN_NPSSO_OYUN).",
  ayni: "İki anahtar da aynı hesaptan alınmış. Safari'de çıkış yapıp oynadığın hesapla girerek ikincisini yeniden al."
};
// Hesap görünmüyorsa nedeni açık yazılır ki neresi bozuk belli olsun.
function hesapNeden(x) {
  if (x?.hata === "bos") return "Giriş çalışıyor ama PlayStation bu hesap için oyun da kupa da vermedi. Anahtar başka bir hesaptan alınmış olabilir.";
  if (HESAP_HATA[x?.hata]) return HESAP_HATA[x.hata];
  if (x) return "Hesap kaydı geldi ama içinde oyun yok.";
  if (V.psnHata === "kapali") return "Uygulama henüz buluta bağlanmadı. Birkaç saniye sonra Şimdi yenile'ye bas.";
  if (V.psnHata) return `Hesap kaydı buluttan okunamadı (${V.psnHata}). İnternetin zayıf olabilir, Şimdi yenile'ye bas.`;
  return "Bulutta hesap kaydı bulunamadı. Bağlanınca aldığın oyunlar, süreler ve kupalar kendiliğinden gelir.";
}
function ayarEkran() {
  const a = ps().ayar, x = V.psn, g = (t) => (t ? new Date(t).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "henüz gelmedi");
  return `${psBas("PlayStation ayarları")}<div class="ft-ic pg">
    <div class="fv-kart"><b>${x?.oyun?.length ? x.iki ? "✓ İki hesap da bağlı" : "✓ Hesap bağlı" : "Hesap bağlı değil"}</b><p>${x?.oyun?.length ? `${x.oyun.length} oyun hesabından geliyor. Son okuma ${escapeHtml(g(x.t))}.${x.iki ? " Alınanlar mağaza hesabından, kupalar oynadığın hesaptan." : ""}${HESAP_HATA[x.hata] ? ` ${escapeHtml(HESAP_HATA[x.hata])}` : ""}` : escapeHtml(hesapNeden(x))}</p></div>
    <p class="fv-dip">PlayStation anahtarları yaklaşık 60 günde bir yenilenir; bitmeye bir hafta kala bildirim gelir.</p>
    <section class="fv-raf"><h3>Haberler</h3><div class="fv-kart">${Object.entries(BILDIR).map(([k, [ad, alt]]) => `<label class="pg-sec"><span>${ad}<small>${alt}</small></span><input type="checkbox" ${bildirAcik(k) ? "checked" : ""} onchange="${cagir("psBildir", k)}" /></label>`).join("")}</div></section>
    <div class="fv-kart"><label class="pg-sec"><span>Bağlantıları aynı pencerede aç<small>PS App açılmayıp tarayıcı açılırsa bunu dene</small></span><input type="checkbox" ${a.baglanti === "ayni" ? "checked" : ""} onchange="${cagir("psAyar", "baglanti", a.baglanti === "ayni" ? "" : "ayni")}" /></label></div>
    <div class="fv-kart"><b>Bilgiler</b><p>Mağaza fiyatları ${escapeHtml(g(V.guncel))}, PS Plus ${escapeHtml(g(V.plus.updatedAt))}.</p><button class="fv-genis" ${tik("psTazele")}>Şimdi yenile</button></div>
    ${ps().ignored.length ? `<details class="fv-kart"><summary>Önermemi istemediklerin (${ps().ignored.length})</summary>${ps().ignored.map(ad => `<div class="pg-surum"><span>${escapeHtml(ad)}</span><button ${tik("psGizliAl", ad)}>Geri al</button></div>`).join("")}</details>` : ""}</div>`;
}

const icL = (id, h) => { const e = document.getElementById(id); if (e) e.innerHTML = h; };
psIs({
  psIndirim: () => { ind = { q: "", suz: "bana", n: 24 }; psAc("indirim", indirimEkran); }, psIndSuz: (k) => { ind = { ...ind, suz: k, n: 24 }; psTamCiz(); }, psIndQ: (v) => { ind.q = v; icL("psIndL", indL()); }, psIndDaha: () => { ind.n += 30; icL("psIndL", indL()); },
  psKitap: (k = "hepsi") => { kit = { q: "", suz: KIT[k] ? k : "hepsi", n: 45 }; psAc("kitaplik", kitEkran); }, psKitSuz: (k) => { kit = { ...kit, suz: k, n: 45 }; psTamCiz(); }, psKitQ: (v) => { kit.q = v; icL("psKitL", kitL()); }, psKitDaha: () => { kit.n += 60; icL("psKitL", kitL()); },
  psCikis: () => psAc("cikis", cikisEkran), psBekleEkle: (k) => { bekle(oyunYaKod(k)); psTamCiz(); showToast("Takvimine yazdım, çıkınca haber veririm.", { type: "success" }); },
  psBekleme: (k) => { const p = ps(); p.ayar.cikisYok = [...new Set([...(p.ayar.cikisYok || []), k])].slice(-80); bekle(oyunYaKod(k), false); psTamCiz(); },
  psButce: () => psAc("butce", butceEkran), psButceYaz: (v) => { ps().ayar.butce = Math.max(0, Math.round(tutarOku(v) || 0)); kaydet(); psTamCiz(); },
  psFoto: () => { foto = null; psAc("foto", fotoEkran); }, psFotoTur: (k) => { foto.tur = k; psTamCiz(); }, psFotoSec: (i) => { foto.l[i].sec = !foto.l[i].sec; psTamCiz(); },
  psFotoEkle: () => { const l = foto.l.filter(x => x.sec), t = foto.tur; l.forEach(x => { const o = oyunYa(x.ad); if (t === "istek") izle(o); else kayitYaz(o, { sahip: t === "plus" ? "plus" : "satin" }); }); foto = null; showToast(`${l.length} oyun eklendi.`, { type: "success" }); psTamCiz(); },
  psAyarlar: () => psAc("ayar", ayarEkran), psTazele: async () => { showToast("Bakıyorum…"); await psYukle(true); psTamCiz(); }, psGizliAl: (ad) => { const p = ps(); p.ignored = p.ignored.filter(x => x !== ad); delete p.aksam[oyunKod(ad)]; kaydet(); psTamCiz(); }
});
const oyunYaKod = (k) => hepsi().find(o => o.kod === k) || oyunYa(k);

