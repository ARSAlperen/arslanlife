// Oyun sayfası: durum, puan, al ya da bekle, sürümler, hedef fiyat, çıkış günü, incelemeler ve oyunun dünyası (seri sırası, gerçek yerler, müzik, kitap ve film).
import { state, todayISO } from "./state.js?v=9.88.0";
import { showToast, fetchWithTimeout, tutarOku } from "./ui.js?v=9.88.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.88.0";
import { internetteAra } from "./internet.js?v=9.88.0";
import { metinSuz } from "./suzgec.js?v=9.88.0";
import { kestirmeHarcama } from "./ev.js?v=9.88.0";
import { ps, kaydet, oyunAl, oyunYa, oyunBul, kayitYaz, DURUM, SAHIP, alinirMi, akilliHedef, indirimde, gercekDip, tl, tarih, kalanGun, gunSoz, sureSoz, uyum, kapak, psBag, psAdres, sonGunu, yetisir, paketli, seriKok, hepsi, oyunKod, kisaAd, oynadiMi } from "./ps-veri.js?v=9.88.0";
import { kupaDugme } from "./ps-kupa.js?v=9.88.0";
import { psAc, psTamCiz, psTamAd, tik, girdi, psIs, escapeHtml, satir } from "./ps-tam.js?v=9.88.0";
import { psFiyatGrafikHtml } from "./ps-deger.js?v=9.88.0";

// ---------- telefonda saklanan ek bilgi ----------
const DEPO = "arslanlife_ps_bilgi";
let bilgiler = null;
const oku = () => { if (!bilgiler) try { bilgiler = JSON.parse(localStorage.getItem(DEPO)) || {}; } catch { bilgiler = {}; } return bilgiler; };
const bilgi = (kod) => oku()[kod] || {};
function bilgiYaz(kod, yeni) {
  const h = oku();
  h[kod] = { ...(h[kod] || {}), ...yeni, t: Date.now() };
  Object.entries(h).sort((a, b) => b[1].t - a[1].t).slice(80).forEach(([k]) => delete h[k]);
  try { localStorage.setItem(DEPO, JSON.stringify(h)); } catch {}
}
let secili = null, mesgul = "", hata = "";
const simdiki = () => (secili ? oyunAl(secili.kod) || secili : null);

// ---------- 39, 70: PlatPrices (isteğe bağlı kendi anahtarı): en düşük fiyat, süre, platin zorluğu ----------
// Şartları verinin yeniden yayımlanmasına izin vermiyor; bu yüzden yalnız telefonda durur, depoya ve buluta yazılmaz.
export async function platGetir(o) {
  const anahtar = (state.config.platKey || "").trim(), no = (o.id || o.f?.id || "").match(/(PPSA|CUSA)\d{5}/)?.[0], b = bilgi(o.kod);
  if (!anahtar || !no || Date.now() - (b.platT || 0) < 7 * 86400000) return b.plat || null;
  try {
    const r = await fetchWithTimeout(`https://platprices.com/api/v2/games/by-psnid/${no}?region=tr`, { headers: { "X-API-Key": anahtar } }, 9000), j = await r.json(), x = Array.isArray(j?.data) ? j.data[0] : j?.data;
    if (!j?.success || !x) { bilgiYaz(o.kod, { platT: Date.now(), platHata: j?.error?.code || "" }); return null; }
    const plat = { dip: (Number(x.LowestEverPrice) || 0) / 100, saat: Math.round((Number(x.HLTBMain) || 0) / 60), zor: Number(x.Difficulty) || 0, psaat: Number(x.HoursLow) || 0, psaatC: Number(x.HoursHigh) || 0 };
    bilgiYaz(o.kod, { plat, platT: Date.now(), platHata: "" });
    return plat;
  } catch { return null; }
}
const platKoy = (o) => { const p = bilgi(o.kod).plat; if (p) { o.plat = p; if (p.saat) { o.saat = p.saat; o.saatKesin = true; } if (p.zor) o.zor = p.zor; if (p.psaat) o.psaat = p.psaat; } return o; };

// ---------- yapay zekâ ve internet: yalnız istenince ----------
async function isle(ad, f) {
  if (mesgul) return;
  const kod = secili?.kod;
  mesgul = ad; hata = ""; psTamCiz();
  try { await f(); } catch (e) { if (secili?.kod === kod) hata = e?.message && e.message.length < 90 && e.message !== "NO_KEY" ? e.message : "Şu an getiremedim, biraz sonra yeniden dene."; }
  mesgul = "";
  if (psTamAd() === "oyun") psTamCiz();
}
const kisa = (s, n) => metinSuz(String(s || "")).slice(0, n);
// 41, 99, 100, 101 tek soruda.
const dunyaGetir = () => isle("dunya", async () => {
  const o = simdiki(), j = extractJsonObject(await callGemini(`"${o.ad}" adlı PlayStation oyununun dünyasını anlat. Emin olmadığını yazma, boş bırak; uydurma. Spoiler verme. Türkçe yaz.
SADECE JSON: {"seri":[{"ad":"serinin ana oyunları, çıkış sırasıyla, özgün adları","yil":"2010"}],"yer":[{"ad":"oyunun geçtiği ya da esinlendiği GERÇEK yer","ulke":"","neden":"en çok 10 kelime"}],"muzik":{"besteci":"","tarif":"oyunun müziğinin havası, tek cümle"},"eser":[{"tur":"film|dizi|kitap","ad":"özgün adı","yil":"","neden":"bağı, en çok 8 kelime"}]}
En çok: seri 12, yer 4, eser 5.`, true, { maxOutputTokens: 1800, temperature: 0.2 })) || {}, l = (x, n) => (Array.isArray(x) ? x : []).filter(y => y?.ad).slice(0, n);
  bilgiYaz(o.kod, { dunya: { seri: l(j.seri, 12).map(x => ({ ad: kisa(x.ad, 70), yil: kisa(x.yil, 4) })), yer: l(j.yer, 4).map(x => ({ ad: kisa(x.ad, 60), ulke: kisa(x.ulke, 30), neden: kisa(x.neden, 90) })), muzik: { besteci: kisa(j.muzik?.besteci, 60), tarif: kisa(j.muzik?.tarif, 140) }, eser: l(j.eser, 5).map(x => ({ tur: ["film", "dizi", "kitap"].includes(x.tur) ? x.tur : "film", ad: kisa(x.ad, 70), yil: kisa(x.yil, 4), neden: kisa(x.neden, 80) })) } });
});
// 82: çıkan oyunun incelemeleri, 76: disk fiyatı
const araYaz = (alan, soru, sorgu) => isle(alan, async () => { const o = simdiki(), r = await internetteAra(soru(o), { sorgu: sorgu(o) }); bilgiYaz(o.kod, { [alan]: { m: kisa(r.metin, 700), kaynak: (r.kaynak || []).slice(0, 3).map(k => ({ ad: kisa(k.ad, 40), url: String(k.url || "") })), gun: todayISO() } }); });
const inceleme = () => araYaz("inceleme", o => `"${o.ad}" oyununun PS5 inceleme sonuçları: ortalama puan (OpenCritic ya da Metacritic), en çok övülen iki şey, en çok eleştirilen iki şey, PS5'te teknik sorun var mı? En çok beş kısa Türkçe cümle.`, o => `${o.ad} PS5 review scores OpenCritic performance`);
const disk = () => araYaz("disk", o => `"${o.ad}" PS5 kutulu (disk) oyununun Türkiye'deki güncel fiyatı nedir, hangi mağazada? En ucuz iki satıcıyı fiyatıyla yaz. Bulamazsan bulamadığını söyle.`, o => `${o.ad} PS5 oyun kutulu fiyat TL`);
const bulgu = (x) => `<p>${escapeHtml(x.m).replace(/\n+/g, "<br>")}</p><small>${tarih(x.gun)}${x.kaynak.length ? ` · ${x.kaynak.map(k => (/^https:\/\//.test(k.url) ? `<a href="${escapeHtml(k.url)}" target="_blank" rel="noopener">${escapeHtml(k.ad)}</a>` : escapeHtml(k.ad))).join(", ")}` : ""}</small>`;

// ---------- 74: oyun bütçesi ----------
const OYUN_YERI = /playstation|ps store|psn|sony interactive/i;
export const buAyOyun = () => { const a = todayISO().slice(0, 7); return (state.shared.expenses || []).filter(e => e && !e.deleted && String(e.date || "").startsWith(a) && OYUN_YERI.test(e.merchant || "")).reduce((t, e) => t + (Number(e.amount) || 0), 0); };

// ---------- ekran ----------
function fiyatKart(o) {
  const f = o.f, a = alinirMi(o), t = o.takip && !o.takip.owned ? o.takip : null, var_ = a.k === "var";
  if (var_ && !t) return "";
  const kayitlar = f ? [indirimde(o) ? `<b class="pg-f">${tl(f.fiyat)}</b> <s>${tl(f.taban)}</s> <i class="pg-y">%${f.yuzde}</i>` : `<b>${tl(f.taban)}</b>`, f.plusFiyat && f.plusFiyat < f.fiyat ? `<span class="pg-plus">+ Plus ile ${tl(f.plusFiyat)}</span>` : ""].filter(Boolean).join(" ") : "";
  const alt = f ? [indirimde(o) && f.bitis ? `İndirimin son günü ${tarih(sonGunu(f.bitis), { day: "numeric", month: "long", weekday: "long" })}` : "", o.plat?.dip ? `Şimdiye kadarki en düşük fiyat ${tl(o.plat.dip)}` : gercekDip(f) ? "Kaydımdaki en düşük fiyat" : f.dip && f.dip < f.fiyat ? `Gördüğüm en düşük ${tl(f.dip)}, ${tarih(f.dipGun)}` : ""].filter(Boolean) : [];
  const s = o.surumFiyat || (o.surumler?.length > 1 ? [...o.surumler].sort((x, y) => x.fiyat - y.fiyat).map(x => ({ ad: x.ad, id: x.id, f: tl(x.fiyat) })) : []);
  return `<div class="fv-kart pg-karar k-${a.k}"><b>${escapeHtml(a.ad)}</b><p>${escapeHtml(a.soz)}</p>${kayitlar ? `<div class="pg-fiyat">${kayitlar}</div>` : ""}${alt.map(x => `<small>${escapeHtml(x)}.</small>`).join("")}${f ? psFiyatGrafikHtml(o) : ""}
    ${s.length > 1 ? `<details><summary>Hangi sürüm? (${s.length})</summary>${s.map((x, i) => `<div class="pg-surum"><span>${escapeHtml(x.ad)}</span><b>${escapeHtml(x.f)}</b></div>${i ? "" : "<small>Oyunun kendisi için bu yeter, ötekiler ek içerik katar.</small>"}`).join("")}</details>` : ""}
    <div class="pg-hedef"><label>Hedef fiyat <input inputmode="numeric" placeholder="${akilliHedef(o) || "₺"}" value="${t?.targetPrice || ""}" onchange="${girdi("psHedef")}" /></label>${akilliHedef(o) && t?.targetPrice !== akilliHedef(o) ? `<button ${tik("psHedef", String(akilliHedef(o)))}>Önerim ${tl(akilliHedef(o))}</button>` : ""}</div>
    <small>${t ? `Fiyatını izliyorum${t.targetPrice ? "" : ", iyi bir indirim gelince haber veririm"}.` : "Hedef yazınca izlemeye başlarım, inince telefonuna haber gelir."}</small>
    <div class="fv-ikili"><button ${tik(t ? "psIzleme" : "psIzle")}>${t ? "İzlemeyi bırak" : "🔔 Fiyatını izle"}</button><button ${tik("psAldim")}>Satın aldım</button></div></div>`;
}
function cikisKart(o) {
  if (!o.cikis || kalanGun(o.cikis) < -45 || !(o.bekle || kalanGun(o.cikis) >= 0)) return "";
  const n = kalanGun(o.cikis);
  return `<div class="fv-kart mavi"><b>🚀 ${n > 0 ? `${tarih(o.cikis, { day: "numeric", month: "long", weekday: "long" })}, ${gunSoz(n)} var` : n === 0 ? "Bugün çıktı" : `${tarih(o.cikis)} günü çıktı`}</b>${o.oncekiGun ? `<p>Önce ${tarih(o.oncekiGun)} denmişti, gün değişti.</p>` : ""}${n > 0 ? `<button class="fv-genis" ${tik("psBekle")}>${o.bekle ? "Beklemeyi bırak" : "📅 Bekliyorum, çıkınca haber ver"}</button>` : ""}</div>`;
}
function hesapKart(o) {
  const x = o.psn, l = [];
  if (x?.dk) l.push(["Oynadığın", sureSoz(x.dk)]);
  if (o.saat > 0) l.push([o.saatKesin ? "Hikâye" : "Hikâye ≈", `${o.saat} saat`]);
  if (x?.kup) l.push(["Kupa", `%${x.y || 0}`]);
  if (o.psaat > 0 && !x?.kup?.[0]) l.push([o.plat?.zor ? "Platin" : "Platin ≈", `${o.psaat} saat`]);
  if (o.zor > 0 && !x?.kup?.[0]) l.push(["Zorluk", `${o.zor}/10`]);
  if (x?.kup?.[0]) l.push(["Platin", "🏆 Alındı"]);
  return l.length ? `<div class="pg-sayi">${l.slice(0, 4).map(([a, b]) => `<div><b>${b}</b><small>${a}</small></div>`).join("")}</div>` : "";
}
function dunyaKart(o) {
  const d = bilgi(o.kod).dunya;
  if (!d) return `<button class="fv-satirdugme" ${tik("psDunya")} ${mesgul ? "disabled" : ""}><span>🌍</span><div><b>${mesgul === "dunya" ? "Bakıyorum…" : "Oyunun dünyası"}</b><small>Serinin sırası, gerçek yerleri, müziği, filmi ve kitabı</small></div><em>›</em></button>`;
  const seri = d.seri.map(s => ({ s, o: oyunBul(s.ad) })), sec = (ne, i) => tik("psDunyaEkle", ne, i);
  return `${seri.length > 1 ? `<section class="fv-raf"><h3>Serinin sırası <span>${seri.filter(x => x.o && oynadiMi(x.o)).length}/${seri.length} oynadın</span></h3><div class="fv-kart">${seri.map(({ s, o: x }) => `<button class="pg-seri ${oyunKod(s.ad) === o.kod ? "bu" : ""}" ${tik("psOyun", x?.kod || oyunKod(s.ad), s.ad)}><i>${x && oynadiMi(x) ? "✓" : ""}</i><span>${escapeHtml(s.ad)}</span><small>${escapeHtml(s.yil)}${x && !oynadiMi(x) && paketli(x) ? " · pakette" : ""}</small></button>`).join("")}</div></section>` : ""}
    ${d.yer.length ? `<section class="fv-raf"><h3>Gerçek yerleri</h3><div class="fv-kart">${d.yer.map((y, i) => `<div class="fv-satir"><div class="ac"><span><b>📍 ${escapeHtml(y.ad)}</b><small>${escapeHtml([y.ulke, y.neden].filter(Boolean).join(" · "))}</small></span></div><button ${sec("yer", i)}>Gidelim</button></div>`).join("")}</div></section>` : ""}
    ${d.muzik.tarif || d.muzik.besteci ? `<div class="fv-kart"><b>🎵 Müziği</b><p>${escapeHtml([d.muzik.besteci, d.muzik.tarif].filter(Boolean).join(". "))}</p><button class="fv-genis" ${sec("muzik", 0)}>Bu havada liste kur</button></div>` : ""}
    ${d.eser.length ? `<section class="fv-raf"><h3>Kitabı, filmi, dizisi</h3><div class="fv-kart">${d.eser.map((e, i) => `<div class="fv-satir"><div class="ac"><span><b>${{ film: "🎬", dizi: "📺", kitap: "📚" }[e.tur]} ${escapeHtml(e.ad)}</b><small>${escapeHtml([e.yil, e.neden].filter(Boolean).join(" · "))}</small></span></div><button ${sec("eser", i)}>Ekle</button></div>`).join("")}</div></section>` : ""}`;
}
function ekran() {
  const o = platKoy(simdiki()), b = bilgi(o.kod), u = uyum(o), p = o.kayit?.puan || 0, elle = Boolean(o.kayit?.durum), cikti = !o.cikis || kalanGun(o.cikis) <= 0;
  return `<header class="pg-ust">${kapak(o, 720)}<nav><button aria-label="Geri" ${tik("psGeri")}>‹</button>${psBag(o)}</nav></header><div class="ft-ic pg pg-oyun">
    <h2>${escapeHtml(o.ad)}</h2><p class="kunye">${escapeHtml([o.tur.join(", "), o.yil, o.yerel ? "Koltukta iki kişi" : "", o.cevrim ? "Çevrim içi" : ""].filter(Boolean).join(" · "))}</p>${o.soz ? `<p>${escapeHtml(o.soz)}</p>` : ""}
    ${!oynadiMi(o) && u.p >= 62 ? `<p class="pg-u">%${u.p} sana göre: ${escapeHtml(u.neden)}</p>` : ""}
    ${hesapKart(o)}${kupaDugme(o)}
    <div class="fv-cip pg-durum" role="group" aria-label="Durum">${Object.entries(DURUM).map(([k, ad]) => `<button class="${o.durum === k ? "sec" : ""}" ${tik("psDurum", k)}>${ad}</button>`).join("")}</div>
    <small class="soluk">${[o.sahip ? SAHIP[o.sahip] : "", o.durum && !elle ? (o.psn ? "Durumu hesabından anladım" : "") : elle ? "Durumu sen seçtin" : ""].filter(Boolean).join(" · ")}</small>
    ${o.durum === "oynuyor" ? `<label class="pg-not">Kaldığın yer <input value="${escapeHtml(o.oyna?.not || "")}" placeholder="Bölüm, görev, sıradaki iş" onchange="${girdi("psNot")}" /></label>` : ""}
    ${cikti ? `<div class="ds-yildiz" role="group" aria-label="Puanım">${[1, 2, 3, 4, 5].map(n => `<button class="${n <= p ? "tam" : ""}" aria-label="${n} yıldız" ${tik("psPuan", n)}>★</button>`).join("")}</div>` : ""}
    ${o.gidis && kalanGun(o.gidis) >= 0 && ["satin", "plus"].includes(o.sahip) ? `<div class="fv-kart pg-karar k-bekle"><b>🚪 ${tarih(o.gidis)} günü PS Plus'tan çıkıyor</b><p>${escapeHtml(yetisir(o))}.</p></div>` : ""}
    ${cikisKart(o)}
    ${fiyatKart(o)}
    ${o.deneme && !paketli(o) && !["satin", "plus"].includes(o.sahip) ? `<div class="fv-kart"><b>⏱️ Önce dene</b><p>Deluxe üyeliğinde ücretsiz deneme sürümü var. İlerlemen satın alınca kalır.</p></div>` : ""}
    ${o.cikis && kalanGun(o.cikis) <= 0 && kalanGun(o.cikis) > -60 || b.inceleme ? `<div class="fv-kart"><b>📝 İncelemeler</b>${b.inceleme ? bulgu(b.inceleme) : `<p>${mesgul === "inceleme" ? "Topluyorum…" : "Çıktı, incelemelerin özetini getireyim mi?"}</p>`}<button class="fv-genis" ${tik("psInceleme")} ${mesgul ? "disabled" : ""}>${b.inceleme ? "Yenile" : "Özeti getir"}</button></div>` : ""}
    ${o.f && !paketli(o) && !["satin", "plus"].includes(o.sahip) ? (b.disk ? `<div class="fv-kart"><b>💿 Kutulu fiyatı</b>${bulgu(b.disk)}<button class="fv-genis" ${tik("psDisk")} ${mesgul ? "disabled" : ""}>Yenile</button></div>` : `<button class="fv-genis" ${tik("psDisk")} ${mesgul ? "disabled" : ""}>${mesgul === "disk" ? "Arıyorum…" : "💿 Kutulu fiyatına bak"}</button>`) : ""}
    ${hata ? `<p class="soluk">${escapeHtml(hata)}</p>` : ""}
    ${dunyaKart(o)}
    ${seriRaf(o)}
    <div class="fv-ikili">${["satin", "plus"].includes(o.sahip) ? `<button ${tik("psSahip", "yok")}>Bende yok</button>` : `<button ${tik("psSahip", "satin")}>Zaten bende var</button>`}<button ${tik("psGizle")}>${ps().ignored.some(x => oyunKod(x) === o.kod) ? "Yeniden öner" : "Bir daha önerme"}</button></div></div>`;
}
// Serinin havuzdaki öteki oyunları: ad benzerliğinden, yapay zekâsız.
function seriRaf(o) {
  const k = seriKok(o.ad);
  if (k.length < 4 || bilgi(o.kod).dunya?.seri?.length > 1) return "";
  const l = hepsi().filter(x => x.kod !== o.kod && seriKok(x.ad) === k).slice(0, 8);
  return l.length ? `<section class="fv-raf"><h3>Aynı seriden</h3><div class="fv-kart">${l.map(x => satir(x, [oynadiMi(x) ? "✓ Oynadın" : "Oynamadın", paketli(x) ? "pakette" : indirimde(x) ? tl(x.f.fiyat) : ""].filter(Boolean).join(" · "))).join("")}</div></section>` : "";
}

export function oyunAc(kod, ad = "") {
  secili = oyunAl(kod) || oyunYa(ad || kod); hata = "";
  psAc("oyun", ekran);
  const o = simdiki(), b = bilgi(o.kod);
  platGetir(o).then(p => { if (p && secili?.kod === o.kod && psTamAd() === "oyun") psTamCiz(); });
  // Beklediği oyun çıktıysa incelemeler sormadan gelir.
  if (o.bekle && o.cikis && kalanGun(o.cikis) <= 0 && kalanGun(o.cikis) > -30 && !b.inceleme && state.config.geminiKey) inceleme();
}

// ---------- işler ----------
export function durumYaz(o, d) {
  const p = ps(), simdi = todayISO();
  const x = p.oynanan.find(y => oyunKod(y.ad) === o.kod && !y.durum);
  if (d === "oynuyor" && !x) p.oynanan.unshift({ id: Date.now(), ad: o.ad, basladi: simdi, not: "", durum: "" });
  if (x && ["bitti", "biraktim"].includes(d)) Object.assign(x, { durum: d === "bitti" ? "bitti" : "birakti", bitis: simdi });
  else if (x && d !== "oynuyor") p.oynanan = p.oynanan.filter(y => y !== x);
  return kayitYaz(o, { durum: d });
}
export function izle(o, hedef = 0) {
  const p = ps(), g = p.games.find(x => oyunKod(x.name) === o.kod);
  if (g) Object.assign(g, { owned: false, ...(hedef ? { targetPrice: hedef } : {}) });
  else p.games.unshift({ id: Date.now(), name: o.ad, targetPrice: hedef, owned: false, note: "", ...(o.f?.id || o.id ? { pid: o.f?.id || o.id } : {}) });
  kaydet();
}
export const izleme = (o) => { const p = ps(); p.games = p.games.filter(g => g.owned || oyunKod(g.name) !== o.kod); kaydet(); };
export function bekle(o, v = true) {
  const p = ps();
  p.releases = p.releases.filter(r => oyunKod(r.name) !== o.kod);
  if (v) p.releases.unshift({ id: Date.now(), name: o.ad, date: o.cikis || "", note: "", ...(o.id ? { pid: o.id } : {}) });
  kaydet();
}
// Yer Mekân'a, film Film'e, kitap Kitaplığa, müzik DJ'e gider: hepsi JARVIS'in kendi işleriyle yapılır.
let yaptir = async () => ({ sonuc: [] });
export const psIsKur = (f) => { yaptir = f; };
const DUNYA_IS = {
  yer: (y) => ({ is: "mekan_ekle", ad: y.ad, sehir: y.ulke, durum: "wishlist", tur: "Turistik / Tarihi" }),
  eser: (e) => (e.tur === "kitap" ? { is: "kitap_ekle", ad: e.ad } : { is: "film_ekle", ad: e.ad, durum: "izleyecegim" }),
  muzik: (m, o) => ({ is: "liste_kur", tarif: `"${o.ad}" oyununun müziğinin havasında. ${m.tarif}${m.besteci ? ` Besteci ${m.besteci}.` : ""}`, adet: 14 })
};
psIs({
  psOyun: (kod, ad) => oyunAc(kod, ad),
  psDurum: (d) => { const o = simdiki(); if (!o) return; if (o.kayit?.durum === d) kayitYaz(o, { durum: "" }); else durumYaz(o, d); if (d === "bitti") showToast(`🏆 ${o.ad} bitti, eline sağlık.`, { type: "success" }); psTamCiz(); },
  psNot: (v) => { const o = simdiki(), p = ps(); let x = p.oynanan.find(y => oyunKod(y.ad) === o.kod && !y.durum); if (!x) p.oynanan.unshift(x = { id: Date.now(), ad: o.ad, basladi: o.psn?.ilk || todayISO(), not: "", durum: "" }); x.not = v.trim().slice(0, 160); kaydet(); },
  psPuan: (n) => { const o = simdiki(); kayitYaz(o, { puan: o.kayit?.puan === n ? "" : n }); psTamCiz(); },
  psSahip: (s) => { const o = simdiki(); kayitYaz(o, { sahip: s }); psTamCiz(); },
  psIzle: () => { izle(simdiki()); psTamCiz(); showToast("Fiyatını izliyorum. İyi bir indirim gelince haber veririm.", { type: "success" }); }, psIzleme: () => { izleme(simdiki()); psTamCiz(); },
  psHedef: (v) => { const n = Math.max(0, Math.round(tutarOku(v) || 0)), o = simdiki(); izle(o, n); if (!n) { const g = ps().games.find(x => oyunKod(x.name) === o.kod); if (g) g.targetPrice = 0; kaydet(); } psTamCiz(); if (n) showToast(`${tl(n)} ve altına inince haber veririm.`, { type: "success" }); },
  psAldim: () => {
    const o = simdiki(), v = prompt(`${o.ad} için ne ödedin? (₺, harcamalara yazılır; yazmak istemezsen boş bırak)`, o.f ? String(Math.round(o.f.fiyat)) : "");
    if (v === null) return;
    const n = tutarOku(v) || 0;
    kayitYaz(o, { sahip: "satin", durum: o.durum === "birgun" || !o.durum ? "sirada" : o.kayit?.durum || "" }); izleme(o);
    if (n > 0) kestirmeHarcama({ merchant: `PlayStation: ${o.ad}`, amount: n, cat: "Eğlence", yine: true });
    const t = buAyOyun(), b = Number(ps().ayar.butce) || 0;
    showToast(`Rafına eklendi${n > 0 ? `, ${tl(n)} harcamalara yazıldı` : ""}.${b ? ` Bu ay oyuna ${tl(t)}, bütçe ${tl(b)}.` : ""}`, { type: "success", duration: 5000 }); psTamCiz();
  },
  psBekle: () => { const o = simdiki(); bekle(o, !o.bekle); psTamCiz(); },
  psGizle: () => { const p = ps(), o = simdiki(), var_ = p.ignored.some(x => oyunKod(x) === o.kod); p.ignored = var_ ? p.ignored.filter(x => oyunKod(x) !== o.kod) : [o.ad, ...p.ignored]; if (var_) delete p.aksam[o.kod]; kaydet(); psTamCiz(); showToast(var_ ? "Yeniden önerebilirim." : "Bir daha önermem."); },
  psDunya: dunyaGetir, psInceleme: inceleme, psDisk: disk,
  psDunyaEkle: async (ne, i) => {
    const o = simdiki(), d = bilgi(o.kod).dunya;
    if (!d) return;
    const r = await yaptir([DUNYA_IS[ne](ne === "muzik" ? d.muzik : d[{ yer: "yer", eser: "eser" }[ne]][i], o)], { onayli: true }), x = r?.sonuc?.[0];
    if (x) showToast(x.metin, { type: x.ok ? "success" : "error" });
  }
});
export { kisaAd, psAdres };
