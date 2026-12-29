// Kupa odası ekranları: oda, platin yolu, tek kupa, sıradaki av, vitrin. Veri js/ps-kupa-veri.js, parça listeleri js/ps-parca.js, kutlama js/ps-platin.js.
import { state, todayISO } from "./state.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { internetteAra } from "./internet.js?v=9.48.10";
import { metinSuz } from "./suzgec.js?v=9.48.10";
import { dinle } from "./akis-dergi.js?v=9.48.10";
import { V, ps, kaydet, kapak, kalanGun, tarih, paketli, psBag, oyunKod } from "./ps-veri.js?v=9.48.10";
import { psAc, psTamCiz, psTamAd, psBas, satir, cip, tik, psIs, escapeHtml } from "./ps-tam.js?v=9.48.10";
import { durumYaz } from "./ps-oyun.js?v=9.48.10";
import { K, TUR, kk, kupaYukle, kupaAl, turGruplari, kupaOyunlari, kidOyun, platinli, platinVar, yuzde, kalanSaat, kalanKupa, bitis, yakinlar, azKaldi, suren, platinler, gunSuresi, gruplar, not, sayac, saydir, adimlar, buAksam, parcaSay, avlar, uzakDur, kapali, paketTelas, rehberIste } from "./ps-kupa-veri.js?v=9.48.10";
import "./ps-parca.js?v=9.48.10";
import "./harita.js?v=9.48.10";
import { paketOyun } from "./harita-veri.js?v=9.48.10";

const RENK = { P: ["#cfe6ff", "#6ea8e0"], G: ["#ffe08a", "#d9971c"], S: ["#eef2f8", "#97a3b6"], B: ["#eab38a", "#a8602c"] };
export const kupaSim = (t, boy = 30) => { const [a, b] = RENK[t] || RENK.B; return `<svg class="kp-sim" width="${boy}" height="${boy}" viewBox="0 0 48 48" aria-label="${TUR[t] || "Kupa"}"><defs><linearGradient id="kp${t}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><path d="M12 5H36V18Q36 30 24 30Q12 30 12 18Z" fill="url(#kp${t})"/><path d="M12 9H5Q5 21 14 23M36 9H43Q43 21 34 23" fill="none" stroke="${b}" stroke-width="3.4"/><path d="M21.5 30H26.5V36H21.5Z" fill="${b}"/><path d="M14 36H34V43H14Z" fill="url(#kp${t})"/><path d="M24 10L26 15H31L27 18L28.5 23L24 20L19.5 23L21 18L17 15H22Z" fill="#0b1224" opacity=".32"/></svg>`; };
export const halka = (y, boy = 92) => `<svg class="kp-halka" width="${boy}" height="${boy}" viewBox="0 0 92 92" role="img" aria-label="Yüzde ${y}"><circle cx="46" cy="46" r="39" fill="none" stroke="#ffffff26" stroke-width="8"/><circle cx="46" cy="46" r="39" fill="none" stroke="#8ec5ff" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(245 * y / 100).toFixed(0)} 245" transform="rotate(-90 46 46)"/><text x="46" y="52.5" text-anchor="middle" fill="#fff" font-size="19" font-weight="800">%${y}</text></svg>`;
const nadir = (n) => (n > 0 ? `%${String(n).replace(".", ",")}` : "");
const saatSoz = (s) => (s ? `≈${s} saat` : "");
const sureDk = (d) => (d >= 60 ? `≈${(d / 60).toFixed(1).replace(".0", "").replace(".", ",")} saat` : d ? `≈${d} dk` : "");
const birles = (...l) => l.filter(Boolean).join(" · ");
const bos = (b, p = "") => `<div class="fv-kart orta"><b>${b}</b>${p ? `<p>${p}</p>` : ""}</div>`;
// Gizli kupanın adı ve şartı, dokunup açana kadar görünmez.
const acilan = new Set();
const gizliMi = (kid, x) => Boolean(x.giz && !x.e && !acilan.has(`${kid}:${x.i}`));

// ---------- kupa odası ----------
let vakit = 60;
function kupaSatir(kid, x, n = {}, sag = "", alt = "") {
  const g = gizliMi(kid, x), s = sayac(kid, x, n);
  return `<button class="kp-satir ${x.e ? "al" : ""}" ${tik("psKupa", kid, x.i)}>${kupaSim(x.t, 32)}<span><b>${g ? "🙈 Gizli kupa" : escapeHtml(x.ad)}</b><small>${escapeHtml(alt || (x.e ? `${tarih(x.e, { day: "numeric", month: "long", year: "numeric" })} günü aldın` : birles(s ? `${s.p} / ${s.h}` : "", n.kac ? "Kaçırılabilir" : "", n.hat ? "Hatalı olabiliyor" : "", n.cev ? "Çevrim içi" : "", !s && !n.kac && !n.hat && !n.cev ? (g ? "Dokunursan açılır" : x.ac || "") : "")))}</small>${s && !x.e ? `<u><i style="width:${Math.round(100 * s.p / s.h)}%"></i></u>` : ""}</span>${x.e ? "<em>✓</em>" : n.kac ? '<em class="kac">!</em>' : sag ? `<em>${sag}</em>` : ""}</button>`;
}
function odaEkran() {
  const kup = V.psn?.ozet?.kupa || [], y = yakinlar(), b = y[0], az = azKaldi().filter(x => x !== b), aks = buAksam(vakit), h = kk().hedef, hx = h && h.gun === todayISO() ? kidOyun(h.kid) : null, hk = hx && kupaAl(h.kid).d?.k.find(k => k.i === h.i);
  if (!V.psn?.oyun?.length) return `${psBas("Kupa odası")}<div class="ft-ic pg">${bos("Kupaların hesabından gelecek", "PlayStation hesabın bağlanınca burası kendiliğinden dolar.")}<button class="fv-genis" ${tik("psAyarlar")}>Hesap ayarına bak</button></div>`;
  // Süren oyunun kaçırılabilir kupası en üstte uyarılır.
  const uyar = suren().slice(0, 3).map(x => ({ x, r: kupaAl(x.kid).r })).find(({ x, r }) => r?.kacirSoz && kupaAl(x.kid).d?.k.some(k => !k.e && not(r, k.i).kac));
  return `${psBas("Kupa odası", K.t ? `Hesabından, ${new Date(K.t).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}` : "")}<div class="ft-ic pg">
    ${b ? `<button class="kp-yakin" ${tik("psYol", b.kid)}>${kapak(b.o, 720)}<div>${halka(yuzde(b))}<span><small>EN YAKIN PLATİN</small><b>${escapeHtml(b.o.ad)}</b><p>${escapeHtml(birles(`${kalanKupa(b)} kupa kaldı`, saatSoz(kalanSaat(b, kupaAl(b.kid).r))))}</p></span></div></button><button class="kp-mavi" ${tik("psYol", b.kid)}>Yola devam et</button>` : bos("Yarım platinin yok", "Sıradaki avını seçelim.")}
    ${kup.length ? `<div class="pg-sayi">${["P", "G", "S", "B"].map((t, i) => `<div>${kupaSim(t, 28)}<b>${(kup[i] || 0).toLocaleString("tr-TR")}</b></div>`).join("")}</div>` : ""}
    ${K.hazir ? "" : `<div class="fv-kart mavi"><b>Kupaların tek tek hazırlanıyor</b><p>${K.hata ? `Buluttan okunamadı (${escapeHtml(K.hata)}), yeniden deneyeceğim.` : "İlk hazırlık birkaç güncellemede tamamlanır. Hesabın her gün saat 10 ve 20 civarında okunur."}</p></div>`}
    ${K.kopuk && Date.now() - Date.parse(K.kopuk) > 2 * 86400000 ? `<div class="fv-kart"><p>Rehber kaynağına ${new Date(K.kopuk).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} gününden beri ulaşılamıyor; yeni yol haritaları gecikebilir.</p></div>` : ""}
    ${hk && !hk.e ? `<section class="fv-raf"><h3>Bugün bunu kovalıyorsun</h3><div class="fv-kart">${kupaSatir(h.kid, hk, not(kupaAl(h.kid).r, hk.i), "", hx.o.ad)}</div></section>` : ""}
    ${uyar ? `<button class="fv-kart kp-uyari" ${tik("psYol", uyar.x.kid)}><b>⚠️ ${escapeHtml(uyar.x.o.ad)}: kaçırma</b><p>${escapeHtml(metinSuz(uyar.r.kacirSoz))}</p></button>` : ""}
    <section class="fv-raf"><h3>Bu akşam alınabilir <span>ne kadar vaktin var?</span></h3>${cip([[30, "30 dakika"], [60, "1 saat"], [120, "2 saat"]], vakit, "psKupaVakit")}<div class="fv-kart">${aks.length ? aks.map(({ x, k, sure, soz }) => kupaSatir(x.kid, k, not(kupaAl(x.kid).r, k.i), sureDk(sure), birles(soz, x.o.ad))).join("") : `<p>${K.hazir ? "Bu süreye sığan, neredeyse bitmiş bir kupa görmüyorum. Süreyi artır ya da yola devam et." : "Kupaların hazırlanınca burada görünür."}</p>`}</div></section>
    ${az.length ? `<section class="fv-raf"><h3>Az kaldı <span>bırakmıştın</span></h3><div class="fv-sira">${az.slice(0, 12).map(x => `<button class="pg-karo" ${tik("psYol", x.kid)}>${kapak(x.o)}<u class="kp-cubuk"><i style="width:${yuzde(x)}%"></i></u><small>${escapeHtml(birles(`${kalanKupa(x)} kupa`, saatSoz(kalanSaat(x))))}</small></button>`).join("")}</div></section>` : ""}
    <div class="fv-ikili"><button ${tik("psAv")}>🎯 Sıradaki av</button><button ${tik("psVitrin")}>🏆 Platin vitrini</button></div>
    ${y.length > 1 ? `<section class="fv-raf kp-hepsi"><h3>Yoldaki platinler <span>${y.length} oyun</span></h3><div class="fv-kart">${y.slice(0, kac).map(x => yolSatir(x)).join("")}</div>${y.length > kac ? `<button class="fv-genis" ${tik("psKupaDaha")}>${y.length - kac} oyun daha</button>` : ""}</section>` : ""}
    ${kapaliKart()}</div>`;
}
let kac = 8;
const yolSatir = (x) => `<button class="kp-satir" ${tik("psYol", x.kid)}><span class="pg-kucuk">${kapak(x.o, 160)}</span><span><b>${escapeHtml(x.o.ad)}</b><small>${escapeHtml(birles(`%${yuzde(x)}`, `${kalanKupa(x)} kupa`, saatSoz(kalanSaat(x))))}</small><u><i style="width:${yuzde(x)}%"></i></u></span></button>`;
const kapaliKart = () => { const l = kupaOyunlari().filter(x => platinVar(x) && !platinli(x) && kapali(x.o)); return l.length ? `<div class="fv-kart"><b>🔌 Platini artık alınamayanlar</b><p>${escapeHtml(l.slice(0, 6).map(x => x.o.ad).join(", "))}. Listeden çıkardım, uğraşma.</p></div>` : ""; };

// ---------- platin yolu ----------
let kid = "", kupaNo = -1, acikAdim = -1, mesgul = false, gorunum = "tur", acikTur = "";
const oy = () => kidOyun(kid);
const kaynak = (r) => (/^https:\/\//.test(r?.url || "") ? `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener">PowerPyx rehberini aç</a>` : "");
function yolEkran() {
  const x = oy(), { bekle, d, r, hata } = kupaAl(kid);
  if (!x) return `${psBas("Platin yolu")}<div class="ft-ic pg">${bos("Bu oyun hesabında görünmüyor")}</div>`;
  const bas = psBas(x.o.ad, r?.oyun ? `Platin yolu, ${r.oyun} tur` : "Platin yolu");
  if (!d) return `${bas}<div class="ft-ic pg">${haritaDugme(x.o, kid)}${bos(bekle ? "Kupalar geliyor…" : hata ? "Buluttan okuyamadım" : "Bu oyunun kupaları daha hazırlanmadı", bekle ? "" : hata ? "Birkaç saniye sonra yeniden aç." : "Hesabın her gün saat 10 ve 20 civarında okunuyor, sıradakilerden biri de bu.")}${bekle || hata ? "" : isteDugme()}</div>`;
  const { ana, ek } = gruplar(d, r), al = ana.filter(k => k.e).length, kac_ = ana.filter(k => !k.e && not(r, k.i).kac), ad = adimlar(d, r), plat = ana.find(k => k.t === "P"), hat = ana.filter(k => !k.e && not(r, k.i).hat), top = (r?.top || []).filter(t => t.l.length), tumu = top.flatMap(t => t.l), tikli = parcaSay(kid, tumu), bitti = platinli(x);
  return `${bas}<div class="ft-ic pg">
    <div class="fv-kart kp-ozet">${halka(yuzde(x))}<div><b>${bitti ? "🏆 Platin senin" : escapeHtml(birles(`${ana.length - al} kupa`, saatSoz(kalanSaat(x, r))))}</b><p>${escapeHtml(birles(r?.zor ? `Zorluk ${String(r.zor).replace(".", ",")}/10` : "", r?.url ? (r.cevrim ? `${r.cevrim} çevrim içi kupa` : "Çevrim içi kupa yok") : ""))}</p>${bitti ? "" : `<p class="kp-yesil">${escapeHtml(bitis(x, r))}</p>`}</div></div>
    ${r?.kapali && !bitti ? `<div class="fv-kart kp-kirmizi"><b>🔌 Platini alınamayabilir</b><p>Kaynak, sunucusu kapandığı için alınamayan kupa olduğunu yazıyor. ${kaynak(r)}</p></div>` : ""}
    ${!bitti && r?.url && (r.kacirSoz || kac_.length) ? `<div class="fv-kart kp-kirmizi"><b>Önce bunu bil</b><p>${escapeHtml(metinSuz(r.kacirSoz || `${kac_.length} kupa kaçırılabilir.`))}</p>${kac_.map(k => `<button class="kp-ince" ${tik("psKupa", kid, k.i)}>${kupaSim(k.t, 22)}${gizliMi(kid, k) ? "Gizli kupa" : escapeHtml(k.ad)} ›</button>`).join("")}</div>` : ""}
    ${hat.length && r?.hataSoz ? `<div class="fv-kart kp-uyari"><b>🐞 Takılabilen kupa var</b><p>${escapeHtml(metinSuz(r.hataSoz))}</p>${hat.slice(0, 4).map(k => `<button class="kp-ince" ${tik("psKupa", kid, k.i)}>${kupaSim(k.t, 22)}${gizliMi(kid, k) ? "Gizli kupa" : escapeHtml(k.ad)} ›</button>`).join("")}</div>` : ""}
    ${haritaDugme(x.o, kid)}
    ${tumu.length ? `<button class="fv-satirdugme kp-parca" ${tik("psParca", kid)}><span>🗺️</span><div><b>Eksik listesi</b><small>${tikli} / ${tumu.length} parça bulundu, her birinin yeri resimli</small><u><i style="width:${Math.round(100 * tikli / tumu.length)}%"></i></u></div><em>›</em></button>` : ""}
    ${!r ? `<div class="fv-kart mavi"><b>Yol daha hazırlanmadı</b><p>${kk().istek.includes(kid) ? "Sıraya aldım. Saat 10 ya da 20 civarındaki güncellemede hazır olur." : "Oynamaya başladığın oyunların yolu kendiliğinden hazırlanır."}</p>${kk().istek.includes(kid) ? "" : isteDugme()}</div>` : !r.url ? `<p class="soluk">Bu oyun için güvenilir bir rehber bulamadım. Sıra, kupa listesinden bir tahmin.</p>` : ""}
    ${cip([["tur", "Türüne göre"], ["sira", "Sırasına göre"]], gorunum, "psGorunum")}
    ${gorunum === "tur" ? turGruplari(d, r).map(g => { const kalan = g.l.filter(k => !k.e), ac = acikTur === g.id; return `<section class="fv-kart kp-tur"><button class="bas" aria-expanded="${ac}" ${tik("psTurAc", ac ? "" : g.id)}><b>${g.ad}</b><small>${kalan.length ? `${kalan.length} kupa kaldı · ${g.l.length - kalan.length} alındı` : `${g.l.length} kupanın hepsi alındı ✓`}</small></button>${ac ? [...kalan, ...g.l.filter(k => k.e)].map(k => kupaSatir(kid, k, not(r, k.i))).join("") : ""}</section>`; }).join("") + (plat ? `<button class="kp-satir" ${tik("psKupa", kid, plat.i)}>${kupaSim("P", 32)}<span><b>Platin</b><small>${plat.e ? "Aldın" : plat.n ? `Oyuncuların ${nadir(plat.n)}'${ek_(plat.n)} var` : ""}</small></span></button>` : "") : ""}
    <div class="kp-yol" ${gorunum === "tur" ? "hidden" : ""}>${ad.map(a => { const acik = acikAdim === a.no || (acikAdim < 0 && a.simdi); return `<section class="${a.bitti ? "bitti" : a.simdi ? "simdi" : ""}"><i>${a.bitti ? "✓" : a.no + 1}</i><div><button class="bas" aria-expanded="${acik}" ${tik("psAdim", acik ? -2 : a.no)}><b>${escapeHtml(metinSuz(a.ad))}</b><small>${escapeHtml(a.bitti ? `${a.l.length} kupa alındı` : birles(a.simdi ? "Şimdi buradasın" : "", `${a.kalan.length} kupa`, saatSoz(a.saat && a.kalan.length ? Math.max(1, Math.round(a.saat * a.kalan.length / a.l.length)) : 0)))}</small></button>${acik ? `${a.soz ? `<p>${escapeHtml(metinSuz(a.soz))}</p>` : ""}${[...a.kalan, ...a.l.filter(k => k.e)].map(k => kupaSatir(kid, k, not(r, k.i))).join("")}` : ""}</div></section>`; }).join("")}
      ${plat ? `<section class="${plat.e ? "bitti" : ""}"><i>${kupaSim("P", 22)}</i><div><button class="bas" ${tik("psKupa", kid, plat.i)}><b>Platin</b><small>${plat.e ? `${tarih(plat.e, { day: "numeric", month: "long", year: "numeric" })} günü aldın` : plat.n ? `Oyuncuların ${nadir(plat.n)}'${ek_(plat.n)} var` : ""}</small></button></div></section>` : ""}</div>
    ${ek.map(g => `<details class="fv-kart"><summary>Ek paket: ${escapeHtml(g.ad)} (${g.l.filter(k => k.e).length}/${g.l.length})</summary><small>Platin için gerekmez.</small>${g.l.map(k => kupaSatir(kid, k, not(r, k.i))).join("")}</details>`).join("")}
    ${r?.url ? `<p class="soluk">Kısa anlatımlar şu kaynaktan: ${kaynak(r)}. Süreler tahmin.</p>` : ""}
    <div class="fv-ikili"><button ${tik("psOyun", x.o.kod, x.o.ad)}>Oyunun sayfası</button>${psBag(x.o, "PS App'te aç", "pg-dugme")}</div></div>`;
}
const haritaDugme = (o, kid) => { const p = paketOyun(o); return p ? `<button class="fv-satirdugme kp-parca" ${tik("psHarita2", p.id, kid)}><span>🧭</span><div><b>Etkileşimli harita</b><small>Her şey tek haritada: ilçe seç, türleri süz, yaptığını işaretle</small></div><em>›</em></button>` : ""; };
const isteDugme = () => `<button class="fv-genis" ${tik("psYolIste", kid)}>Bunu öne al</button>`;
// "%6,1'inde", "%9'unda": sondaki rakamın okunuşuna göre ek.
const ON = { 10: "unda", 20: "sinde", 30: "unda", 40: "ında", 50: "sinde", 60: "ında", 70: "inde", 80: "inde", 90: "ında" };
const ek_ = (n) => ON[n] || ["ında", "inde", "sinde", "ünde", "ünde", "inde", "sında", "sinde", "inde", "unda"][Number(String(n).at(-1))] || "inde";

// ---------- tek kupa ----------
let netler = {};
function kupaEkran() {
  const x = oy(), { d, r } = kupaAl(kid), k = d?.k.find(y => y.i === kupaNo);
  if (!x || !k) return `${psBas("Kupa")}<div class="ft-ic pg">${bos("Kupa geliyor…")}</div>`;
  const n = not(r, k.i), s = sayac(kid, k, n), g = gizliMi(kid, k), net = netler[`${kid}:${k.i}`], listeler = (n.y || []).map(i => [i, r.top[i]]).filter(([, t]) => t?.l.length), acik = acilan.has(`s${kid}:${k.i}`);
  const bas = psBas(x.o.ad, k.e ? "Alınan kupa" : "Kupa");
  if (g) return `${bas}<div class="ft-ic pg orta kp-tek">${kupaSim(k.t, 120)}<h2>🙈 Gizli kupa</h2><p>${TUR[k.t]}${k.n ? ` · oyuncuların ${nadir(k.n)}'${ek_(k.n)} var` : ""}</p><div class="fv-kart kp-mor"><b>Hikâyeyi açık edebilir</b><p>Adı ve nasıl alındığı gizli.${n.kac ? " Bu kupa kaçırılabilir, hangi adımda olduğuna yoldan bakabilirsin." : ""}</p></div><button class="ft-sari kp-mavi" ${tik("psKupaGoster", kid, k.i)}>Yine de göster</button></div>`;
  return `${bas}<div class="ft-ic pg kp-tek"><div class="orta">${/^https:\/\/[\w.-]+\.playstation\.(?:net|com)\//.test(k.ik || "") ? `<img class="kp-ikon" src="${escapeHtml(k.ik)}" alt="" onerror="this.remove()" />` : ""}${kupaSim(k.t, 74)}<h2>${escapeHtml(k.ad)}</h2><p>${escapeHtml(k.ac)}</p><small>${TUR[k.t]}${k.n ? ` · oyuncuların ${nadir(k.n)}'${ek_(k.n)} var` : ""}</small></div>
    ${k.e ? `<div class="fv-kart kp-yesilk"><b>✓ ${tarih(k.e, { day: "numeric", month: "long", year: "numeric" })} günü aldın</b></div>` : ""}
    ${n.kac && !k.e ? `<div class="fv-kart kp-kirmizi"><b>! Kaçırılabilir</b><p>Zamanında alınmazsa geri dönmek zor. Aşağıyı o bölüme gelmeden oku.</p></div>` : ""}
    ${n.hat && !k.e ? `<div class="fv-kart kp-uyari"><b>🐞 Bazen takılıyor</b><p>${escapeHtml(metinSuz(r.hataSoz || "Kaynak bu kupada hata bildirildiğini yazıyor. Önce kaydını yedekle."))}</p></div>` : ""}
    ${s && !k.e ? `<div class="fv-kart kp-sayac"><button aria-label="Bir azalt" ${tik("psSay", -1)}>−</button><div><b>${s.p} / ${s.h}</b><small>${s.oto ? "PS5'ten geliyor, elle de sayarsın" : "Oyun saymıyor, sen say"}</small></div><button aria-label="Bir artır" ${tik("psSay", 1)}>+</button><u><i style="width:${Math.round(100 * s.p / s.h)}%"></i></u></div>` : ""}
    ${listeler.map(([i, t]) => `<button class="fv-satirdugme kp-parca" ${tik("psParca", kid, i)}><span>🗺️</span><div><b>${escapeHtml(t.konu || t.ad)}</b><small>${parcaSay(kid, t.l)} / ${t.l.length} bulundu, eksikleri resimli gör</small></div><em>›</em></button>`).join("")}
    ${n.n ? `<div class="fv-kart"><b>Kısa yol</b><p>${escapeHtml(metinSuz(n.n))}</p><small>PowerPyx rehberinden özetlendi. ${kaynak(r)}</small></div>` : net ? `<div class="fv-kart"><b>Kısa yol</b><p>${escapeHtml(net.m)}</p><small>İnternetten toplandı, kesin olmayabilir.${net.k.map(y => ` <a href="${escapeHtml(y.url)}" target="_blank" rel="noopener">${escapeHtml(y.ad)}</a>`).join("")}</small></div>` : k.t !== "P" && !k.e ? `<button class="fv-genis" ${tik("psKupaNet")} ${mesgul ? "disabled" : ""}>${mesgul ? "Bakıyorum…" : "Nasıl alınır, internetten bak"}</button>` : ""}
    ${n.s ? `<button class="fv-kart kp-mor" ${tik("psSpoiler")}><b>${acik ? "Hikâyeyi açık eden kısım" : "🙈 Hikâye sızdıran kısım gizli"}</b><p>${acik ? escapeHtml(metinSuz(n.s)) : "Dokunursan açılır."}</p></button>` : ""}
    <div class="fv-ikili"><a class="pg-dugme" href="${n.v ? `https://www.youtube.com/watch?v=${n.v}` : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${x.o.en || x.o.ad} ${k.en || k.ad} trophy guide`)}`}" target="_blank" rel="noopener">▶ ${n.v ? "Videosu" : "Video ara"}</a><button ${tik("psKupaOku")}>🎙️ JARVIS okusun</button></div>
    ${k.e || k.t === "P" ? "" : `<button class="ft-sari kp-mavi" ${tik("psKovala")}>${kk().hedef?.kid === kid && kk().hedef.i === k.i && kk().hedef.gun === todayISO() ? "✓ Bugün bunu kovalıyorsun" : "Bugün bunu kovala"}</button><p class="soluk orta">Oyunun notuna yazılır, kupa odasının başında durur.</p>`}</div>`;
}
const okunan = (x, k, n, net) => [`${x.o.ad}. ${k.ad}.`, k.ac, n.kac ? "Dikkat, bu kupa kaçırılabilir." : "", metinSuz(n.n || net?.m || "Bunun için elimde rehber yok.")];

// ---------- sıradaki av ----------
let av = { suz: "bana", i: 0 };
const AV = { bana: ["Sana göre", () => true], kisa: ["20 saatten kısa", x => x.saat <= 20], kolay: ["Kolay", x => x.zor && x.zor <= 3], paket: ["Pakette", x => paketli(x.o)], bende: ["Kitaplığında", x => ["satin", "plus"].includes(x.o.sahip)] };
function avEkran() {
  const l = avlar().filter(AV[av.suz][1]), x = l[av.i % Math.max(1, l.length)], t = paketTelas(), u = uzakDur();
  return `${psBas("Sıradaki av", "Sana uyan platinler")}<div class="ft-ic pg">${cip(Object.entries(AV).map(([k, [ad]]) => [k, ad]), av.suz, "psAvSuz")}
    ${x ? `<div class="pg-cevap"><button class="pg-resim" ${tik("psOyun", x.o.kod, x.o.ad)}>${kapak(x.o, 720)}</button><b>${escapeHtml(x.o.ad)}</b><p>${escapeHtml(birles(`%${x.u.p} sana göre`, x.u.neden, paketli(x.o) ? "pakette" : "kitaplığında", x.a.cevrim ? `${x.a.cevrim} çevrim içi kupa` : "çevrim içi kupa yok"))}</p>
      <div class="pg-sayi"><div><b>${Math.round(x.saat)} saat</b><small>platin süresi</small></div><div><b>${x.zor ? `${String(x.zor).replace(".", ",")}/10` : "?"}</b><small>zorluk</small></div><div><b>${x.a.kacir}</b><small>kaçırılabilir</small></div></div></div>
      <div class="fv-ikili"><button ${tik("psAvBaska")}>Başka</button><button class="kp-beyaz" ${tik("psAvla", x.o.kod)}>Bunu avla</button></div>` : bos("Bu süzgece uyan av yok", Object.keys(K.av).length ? "Başka bir süzgeç dene." : "Oyunların platin zorluğu ve süresi her güncellemede yirmişer yirmişer toplanıyor.")}
    ${t.length ? `<section class="fv-raf"><h3>Paketten çıkmadan yetişir mi?</h3><div class="fv-kart">${t.slice(0, 6).map(y => satir(y.o, escapeHtml(`${tarih(y.o.gidis)} günü gidiyor · ${y.saat} saat, ${y.olur ? `günde ${y.gunluk < 1 ? `${Math.max(10, Math.ceil(y.gunluk * 6) * 10)} dakika` : `${y.gunluk.toFixed(1).replace(".0", "").replace(".", ",")} saat`} yeter` : "platine yetişmez"}`), `<em class="var"><b class="${y.olur ? "pg-y" : "pg-k"}">${y.gun} gün</b></em>`)).join("")}</div></section>` : ""}
    ${u.length ? `<section class="fv-raf"><h3>Uzak dur <span>önermiyorum</span></h3><div class="fv-kart">${u.map(o => satir(o, kapali(o) ? "Sunucusu kapandı, platini alınamıyor" : `${K.av[o.kod].cevrim} çevrim içi kupa var`)).join("")}</div></section>` : ""}
    <p class="soluk">Süre ve zorluk PowerPyx'in değerlendirmesinden. Kaynağı olmayan oyunu önermem.</p></div>`;
}

// ---------- vitrin ----------
let vit = "tarih";
const VIT = { tarih: "Tarih", nadir: "En nadir", hizli: "En hızlı", uzun: "En uzun" };
function vitrinEkran() {
  const l = platinler(), n = V.psn?.ozet?.kupa?.[0] || l.length, nad = l.filter(x => x.z?.pn > 0).sort((a, b) => a.z.pn - b.z.pn), hizli = l.filter(gunSuresi).sort((a, b) => gunSuresi(a) - gunSuresi(b)), uzun = l.filter(x => x.o.psn.dk).sort((a, b) => b.o.psn.dk - a.o.psn.dk), yil = todayISO().slice(0, 4), bu = l.filter(x => x.z?.plat?.startsWith(yil)).length, sirali = { tarih: l, nadir: nad, hizli, uzun }[vit], y = yakinlar()[0];
  const alt = (x) => (vit === "hizli" ? `${gunSuresi(x)} gün` : vit === "uzun" ? `${Math.round(x.o.psn.dk / 60)} saat` : birles(x.z?.plat ? tarih(x.z.plat, { month: "short", year: "numeric" }) : "", nadir(x.z?.pn)));
  const kart = (x) => `<button ${tik("psPlatin", x.kid)}>${kapak(x.o)}${kupaSim("P", 34)}<b>${escapeHtml(x.o.ad)}</b><small>${escapeHtml(alt(x))}</small></button>`, hucre = [...sirali.map(kart), ...(vit === "tarih" && y ? [`<button class="bos" ${tik("psYol", y.kid)}><span>?</span><b>${n + 1}. platin</b><small>Sırada ${escapeHtml(y.o.ad)}</small></button>`] : [])];
  // Sıradaki boş yer rafın başında durur.
  if (vit === "tarih" && y) hucre.unshift(hucre.pop());
  return `${psBas("Platin vitrini", `${n} platin`)}<div class="ft-ic pg">${cip(Object.entries(VIT), vit, "psVitSuz")}
    ${vit === "tarih" ? `<div class="fv-uclu kp-en">${[["En nadir", nad[0], x => nadir(x.z.pn)], ["En hızlı", hizli[0], x => `${gunSuresi(x)} gün`], ["En uzun", uzun[0], x => `${Math.round(x.o.psn.dk / 60)} saat`]].filter(([, x]) => x).map(([ad, x, f]) => `<button ${tik("psPlatin", x.kid)}><small>${ad}</small><b>${f(x)}</b><small>${escapeHtml(x.o.ad)}</small></button>`).join("")}</div>${bu ? `<p class="kp-yil">${yil} yılında ${bu} platin aldın.</p>` : ""}` : ""}
    ${Array.from({ length: Math.ceil(hucre.length / 3) }, (_, i) => `<div class="kp-raf">${hucre.slice(i * 3, i * 3 + 3).join("")}</div>`).join("") || bos("Vitrin boş", "İlk platinini buraya koyacağız.")}</div>`;
}

psIs({
  psKupalar: () => { kupaYukle(); psAc("kupa", odaEkran); }, psKupaVakit: (d) => { vakit = Number(d); psTamCiz(); }, psKupaDaha: () => { kac += 20; psTamCiz(); },
  psYol: (k) => { kid = k; acikAdim = -1; acikTur = ""; psAc("yol", yolEkran); }, psGorunum: (v) => { gorunum = v; psTamCiz(); }, psTurAc: (v) => { acikTur = v; psTamCiz(); }, psAdim: (n) => { acikAdim = Number(n); psTamCiz(); }, psYolIste: (k) => { rehberIste(k); showToast("Sıranın başına aldım. Bir sonraki güncellemede hazır olur.", { type: "success" }); psTamCiz(); },
  psKupa: (k, i) => { kid = k; kupaNo = Number(i); psAc("tekkupa", kupaEkran); },
  psKupaGoster: (k, i) => { acilan.add(`${k}:${i}`); psTamCiz(); }, psSpoiler: () => { const a = `s${kid}:${kupaNo}`; if (!acilan.delete(a)) acilan.add(a); psTamCiz(); },
  psSay: (f) => { const { d, r } = kupaAl(kid), k = d.k.find(y => y.i === kupaNo); saydir(kid, k, not(r, k.i), Number(f)); psTamCiz(); },
  psKupaOku: () => { const { d, r } = kupaAl(kid), k = d.k.find(y => y.i === kupaNo); dinle(okunan(oy(), k, not(r, k.i), netler[`${kid}:${k.i}`])); },
  psKovala: () => {
    const x = oy(), k = kupaAl(kid).d.k.find(y => y.i === kupaNo), p = ps();
    kk().hedef = { kid, i: k.i, gun: todayISO() };
    let o = p.oynanan.find(y => oyunKod(y.ad) === x.o.kod && !y.durum);
    if (!o) p.oynanan.unshift(o = { id: Date.now(), ad: x.o.ad, basladi: x.o.psn.ilk || todayISO(), not: "", durum: "" });
    o.not = `Kupa: ${k.giz ? "gizli kupa" : k.ad}`.slice(0, 160);
    kaydet(); psTamCiz(); showToast("Bugünün avı bu.", { type: "success" });
  },
  psKupaNet: async () => {
    const x = oy(), k = kupaAl(kid).d.k.find(y => y.i === kupaNo), a = `${kid}:${k.i}`;
    if (mesgul) return;
    mesgul = true; psTamCiz();
    try {
      const c = await internetteAra(`"${x.o.en || x.o.ad}" oyununda "${k.en || k.ad}" kupası (${k.enAc || k.ac}) nasıl alınır? En çok üç kısa Türkçe cümle. Hikâyeyi açık etme. Kaçırılabiliyorsa söyle. Emin değilsen bilmediğini yaz.`, { sorgu: `${x.o.en || x.o.ad} ${k.en || k.ad} trophy guide` });
      netler[a] = { m: metinSuz(String(c.metin || "")).slice(0, 700), k: (c.kaynak || []).filter(y => /^https:\/\//.test(y.url || "")).slice(0, 2).map(y => ({ ad: String(y.ad || "kaynak").slice(0, 40), url: y.url })) };
    } catch { showToast(state.config.geminiKey ? "Şu an bulamadım, biraz sonra dene." : "Bunun için Ayarlar'da Gemini anahtarı gerekiyor.", { type: "error" }); }
    mesgul = false;
    if (psTamAd() === "tekkupa") psTamCiz();
  },
  psAv: () => { av = { suz: "bana", i: 0 }; kupaYukle(); psAc("av", avEkran); }, psAvSuz: (k) => { av = { suz: k, i: 0 }; psTamCiz(); }, psAvBaska: () => { av.i++; psTamCiz(); },
  psAvla: (kod) => { const x = avlar().find(y => y.o.kod === kod); if (!x) return; durumYaz(x.o, "sirada"); showToast("Sıraya koydum. Oyunu bir kez açınca platin yolu ve kaçırılabilirleri kendiliğinden hazırlanır.", { type: "success", duration: 6000 }); window.flm?.("psOyun", kod); },
  psVitrin: () => { vit = "tarih"; kupaYukle(); psAc("vitrin", vitrinEkran); }, psVitSuz: (k) => { vit = k; psTamCiz(); }
});

// Oyun sayfasındaki kupa düğmesi ve ana sayfadaki kapı sözü.
export const kupaDugme = (o) => (o.psn?.kid && o.psn.kupT ? `<button class="fv-satirdugme" ${tik("psYol", o.psn.kid)}><span>🏆</span><div><b>${o.psn.kup?.[0] ? "Platin senin" : platinVar({ o }) ? "Platin yolu" : "Kupaları"}</b><small>${o.psn.kup?.[0] ? "Kupalarına bak" : `%${yuzde({ o, z: K.oy[o.psn.kid] })} tamam, sıradaki adımı gör`}</small></div><em>›</em></button>` : "");
export const kupaKapiSoz = () => { const b = V.psn?.oyun?.length ? yakinlar()[0] : null; return b ? `En yakın platin: ${b.o.ad}, %${yuzde(b)}` : "Platin yolu, sıradaki av, vitrin"; };
