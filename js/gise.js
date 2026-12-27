// Gişe: Etkinlik bölümünün ana ekranı ve onun sayfaları. Ana ekran (A) en üstte bugün yapılacak tek işi söyler.
// Öteki bakışlar: afiş destesi (D), şehir gecesi (B), sezon şeridi (C). Hepsi aynı veriyi okur (gise-veri.js).
import { state, todayISO, escapeHtml } from "./state.js?v=9.30.1";
import { tik, filmIs } from "./film-veri.js?v=9.30.1";
import { tamAc, tamCiz, tamKapat, tamAd, tamSonra } from "./film-tam.js?v=9.30.1";
import { surukle } from "./film-deste.js?v=9.30.1";
import { showToast } from "./ui.js?v=9.30.1";
import {
  V, giseYukle, giseCizHook, giseCiz, giseYaz, etkinlik, izlenen, oyu, kayitlar, biletler, biletliMi, uyum, neden, sizeGore, acilislar, kapananlar, gunun, bul, ben, es, adi, duz, simdi,
  TUR_AD, TUR_IKON, TR, trYukle, trBul, gunYaz, kisaGun, saatYaz, anYaz, kacGun, kalanYaz, goreceli, tl, alinir, dolu, enUcuz, etkinlikUcuz, ilkSeans, satici, grupDurumu, ikiKisi, iadeSaat, iadeAn
} from "./gise-veri.js?v=9.30.1";
import { konuMu } from "./suzgec.js?v=9.30.1";

const e = escapeHtml;
// ---------- sayfalar: aynı tam ekran kutusunda, geri dönülecek yer hatırlanır ----------
let yigin = [], gecis = false;
const goster = () => { const s = yigin.at(-1); tamAc(`gs${s.ad}`, s.ciz, { sinif: `gs-tam ${s.sinif || ""}`, kapan: kapandi }); tamSonra(s.sonra || (() => {})); };
function kapandi() { if (gecis) return; const s = yigin; yigin = []; s.forEach(x => x.kapan?.()); setTimeout(giseCiz, 0); }
export function sayfaAc(ad, ciz, { sonra, sinif, kapan } = {}) {
  gecis = true;
  if (yigin.at(-1)?.ad === ad) yigin.pop();
  yigin.push({ ad, ciz, sonra, sinif, kapan });
  goster();
  gecis = false;
  const k = document.getElementById("filmTam");
  if (k) k.scrollTop = 0;
}
export const sayfaCiz = () => { if (yigin.length && tamAd() === `gs${yigin.at(-1).ad}`) tamCiz(); };
export const sayfaAdi = () => (tamAd().startsWith("gs") && yigin.length ? yigin.at(-1).ad : "");
export const sayfaGeri = () => { yigin.pop()?.kapan?.(); if (!yigin.length) { tamKapat(); return; } gecis = true; goster(); gecis = false; };
export const bas = (ad, alt = "", sag = "") => `<header class="ft-bas"><button aria-label="${yigin.length > 1 ? "Geri" : "Kapat"}" ${tik("gsGeri")}>${yigin.length > 1 ? "‹" : "✕"}</button><div><b>${e(ad)}</b>${alt ? `<small>${e(alt)}</small>` : ""}</div>${sag}</header>`;

// ---------- parçalar ----------
const RENK = { konser: "#7c2d12,#0c0c0f", tiyatro: "#4c1d95,#0f172a", opera: "#0f2a5c,#3b1d6e", standup: "#92400e,#1c1917", klasik: "#134e4a,#042f2e", festival: "#9d174d,#1e1b4b", gosteri: "#1e3a8a,#111827", parti: "#86198f,#1e1b4b", spor: "#1e3a8a,#111827" };
// Afiş kırpılmaz: bütün hâli ortada durur, boşluğu kendi bulanık kopyası doldurur. Resmi açılmayan afişte ad yazar.
export const afis = (x, sinif = "") => `<span class="gs-afis ${sinif}" style="background:linear-gradient(160deg,${RENK[x.tur] || RENK.gosteri})"><b>${e(x.ad)}</b>${x.img ? `<i style="background-image:url('${e(x.img).replace(/'/g, "%27")}')"></i><img src="${e(x.img)}" alt="" loading="lazy" draggable="false" onerror="this.parentNode&&this.parentNode.querySelector(':scope>i')?.remove();this.remove()" />` : ""}</span>`;
const durumSoz = (x) => {
  const s = ilkSeans(x), f = etkinlikUcuz(x);
  if (x.seans.every(dolu)) return "Dolu, yer açılmasını bekler";
  if (!alinir(s) && s.sat) return `Satış ${goreceli(s.sat)} ${saatYaz(s.sat)}`;
  return `${goreceli(s.an)}${s.an.length > 10 ? ` ${saatYaz(s.an)}` : ""}${f ? `, ${tl(f)}` : ""}`;
};
export const karo = (x, alt = "") => `<button class="gs-karo" aria-label="${e(x.ad)}" ${tik("gsAc", x.id)}>${afis(x)}<b>${e(x.ad)}</b><small>${e(alt || durumSoz(x))}</small></button>`;
export const raf = (ad, l, { git = "", sag = "", alt = () => "" } = {}) => (l.length ? `<section class="fv-raf"><h3>${git ? `<button class="pg-baslik" ${git}>${ad} ›</button>` : ad}${sag ? `<span>${sag}</span>` : ""}</h3><div class="fv-sira">${l.map(x => karo(x, alt(x))).join("")}</div></section>` : "");
export const satir = (x, alt, sag = "", s = null) => `<div class="fv-satir gs-satir" data-kayit="gise-${e(x.id)}"><div class="ac" role="button" tabindex="0" ${tik("gsAc", x.id, s?.an || "")}>${afis(x, "kucuk")}<span><b>${e(x.ad)}</b><small>${alt}</small></span></div>${sag}</div>`;
const gorsel = (ev) => ({ ad: ev.title, img: ev.img || etkinlik(ev.g)?.img || "", tur: etkinlik(ev.g)?.tur || (/tiyatro/i.test(ev.cat) ? "tiyatro" : /maç/i.test(ev.cat) ? "spor" : "konser") });
export const biletSatir = (ev) => `<div class="fv-satir gs-satir" data-kayit="bilet-${ev.id}"><div class="ac" role="button" tabindex="0" ${tik("gsGece", ev.id)}>${afis(gorsel(ev), "kucuk")}<span><b>${e(ev.title)}</b><small>${e([gunYaz(ev.date), ev.time ? ev.time.replace(":", ".") : "saati belli değil", ev.venue].filter(Boolean).join(", "))}</small></span></div><em class="gs-kalan">${kalanYaz(ev.date)}</em></div>`;
export { gorsel, e };

// ---------- ana ekran ----------
const EK = { hero: [], kapi: [], satir: [] }; // gise-gece.js ve gise-uzak.js buraya kendi parçalarını koyar
export const ekle = (yer, f) => EK[yer].push(f);
// Tek iş: her aday bir önem sayısıyla gelir, en önemlisi görünür.
function hero() {
  const l = EK.hero.flatMap(f => f() || []), a = acilislar(), yarin = Date.now() + 40 * 3600000;
  const aday = a.filter(o => Date.parse(`${o.sat}:00+03:00`) < yarin).map(o => ({ o, p: izlenen(o.x.id) ? 2 : uyum(o.x).p })).filter(o => o.p > 0.42).sort((x, y) => y.p - x.p || x.o.sat.localeCompare(y.o.sat))[0];
  if (aday) {
    const { x, sat, seans } = aday.o, iz = izlenen(x.id);
    l.push({ p: aday.p >= 2 ? 80 : 55, ust: `${goreceli(sat)} ${saatYaz(sat)}`, ad: `${x.ad} satışa çıkıyor`, soz: `${seans.slice(0, 2).map(s => kisaGun(s.an)).join(" ve ")} gecesi. ${neden(x, seans[0]).evet}`, d: iz ? `<button ${tik("gsAc", x.id)}>Haber verilecek ✓</button>` : `<button ${tik("gsIzle", x.id, seans[0].an)}>5 dakika kala haber ver</button>`, x });
  }
  const azalan = kayitlar("izle").map(z => etkinlik(z.g)).filter(Boolean).map(x => ({ x, s: x.seans.find(s => (grupDurumu(s)?.pay || 0) >= 0.6) })).find(o => o.s);
  if (azalan) { const g = grupDurumu(azalan.s); l.push({ p: 70, ust: "Azalıyor", ad: azalan.x.ad, soz: `${gunYaz(azalan.s.an)}. En ucuz grubun yüzde ${Math.round(g.pay * 100)}’i doldu${g.sonraki ? `, sonraki ${tl(g.sonraki[1])}` : ""}.`, d: `<button ${tik("gsAc", azalan.x.id, azalan.s.an)}>Bilete bak</button>`, x: azalan.x }); }
  if (!l.length || Math.max(...l.map(x => x.p)) < 40) {
    const o = sizeGore({ n: 1, son: "9" }).find(q => !biletliMi(q.x.id));
    if (o) l.push({ p: 40, ust: durumSoz(o.x), ad: o.x.ad, soz: neden(o.x).evet, d: `<button ${tik("gsAc", o.x.id)}>Bak</button>`, x: o.x });
  }
  const h = l.sort((a, b) => b.p - a.p)[0];
  return h ? `<section class="gs-hero ${h.renk || ""}">${h.x ? `<div class="gs-hero-afis">${afis(h.x)}</div>` : ""}<small>${e(h.ust)}</small><b>${e(h.ad)}</b><p>${e(h.soz)}</p><div>${h.d}</div></section>` : "";
}
export function renderGise() {
  const k = document.getElementById("etkinlik-content");
  if (!k) return;
  if (!V.hazir) { giseYukle(); k.innerHTML = `<div class="gs-bas"><h2>Gişe</h2></div><div class="fv-kart orta"><b>Biletler geliyor…</b></div>`; return; }
  giseYukle();
  const bugun = todayISO(), elde = biletler().filter(x => x.date >= bugun).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)), iz = kayitlar("izle").map(z => etkinlik(z.g)).filter(x => x && !biletliMi(x.id));
  const uyan = sizeGore({ n: 14 }).map(o => o.x).filter(x => !biletliMi(x.id)), kap = kapananlar().slice(0, 10), ac = acilislar();
  const izAc = new Set(iz.map(x => x.id)), sira = [...ac.filter(o => izAc.has(o.x.id)), ...ac.filter(o => !izAc.has(o.x.id) && uyum(o.x).p > 0.42)].slice(0, 3);
  k.innerHTML = `<div class="gs-bas"><h2>Gişe</h2><div><button ${tik("gsAlarm")} aria-label="Alarmlarım">🔔${alarmlar().length ? `<small>${alarmlar().length}</small>` : ""}</button><button ${tik("gsAra")} aria-label="Etkinlik ara">🔎</button></div></div>
    ${hero()}
    <div class="gs-bakis"><button ${tik("gsDeste")}><span>🎴</span>Afişler</button><button ${tik("gsHarita")}><span>🌃</span>Şehir gecesi</button><button ${tik("gsSezon")}><span>🎟️</span>Sezon</button></div>
    ${elde.length ? `<section class="gs-kutu"><h3>Biletiniz hazır<span>${elde.length} gece</span></h3>${elde.slice(0, 4).map(biletSatir).join("")}</section>` : ""}
    ${raf("Size göre", uyan, { git: tik("gsAra"), sag: V.l.length ? `${V.l.length} etkinlik` : "" })}
    ${sira.length ? `<section class="gs-kutu"><h3><button class="pg-baslik" ${tik("gsNobet")}>Satışa çıkacaklar ›</button><span>${ac.length}</span></h3>${sira.map(acilisSatir).join("")}</section>` : ""}
    ${iz.length ? `<section class="gs-kutu"><h3>İzledikleriniz</h3>${iz.slice(0, 5).map(x => satir(x, e(durumSoz(x)))).join("")}</section>` : ""}
    ${raf("Kapanmadan gör", kap.map(o => o.x), { alt: (x) => kap.find(o => o.x === x).neden })}
    ${EK.satir.map(f => f() || "").join("")}
    <div class="fv-kapilar gs-kapilar">${EK.kapi.map(f => { const [ik, ad, is, n] = f(); return `<button ${is}><span>${ik}</span><b>${ad}</b>${n ? `<small>${e(n)}</small>` : ""}</button>`; }).join("")}<button class="genis ince" ${tik("gsElle")}><span>＋</span><div><b>Elle ekle</b><small>Davet, başka şehirde bir gece ya da biletten oku</small></div><em>›</em></button></div>
    <p class="fv-dip">${V.hata ? e(V.hata) : V.t ? `${Object.keys(V.kaynak).join(", ")}. Son bakış ${new Date(V.t).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.` : ""}</p>`;
}
const acilisSatir = ({ x, sat, seans }) => `<div class="gs-ac ${izlenen(x.id) ? "var" : ""}"><div class="ac" role="button" tabindex="0" ${tik("gsAc", x.id, seans[0].an)}><small>${e(goreceli(sat))}</small><b>${e(x.ad)}</b><small>${seans.length > 2 ? `${seans.length} gece, ilki ${kisaGun(seans[0].an)}` : seans.map(s => `${kisaGun(s.an)} ${saatYaz(s.an)}`).join(" ve ")}</small></div><strong>${saatYaz(sat)}</strong><button aria-label="${izlenen(x.id) ? "Haberi kapat" : "5 dakika kala haber ver"}" ${tik("gsIzle", x.id, seans[0].an)}>${izlenen(x.id) ? "🔔" : "🔕"}</button></div>`;

// ---------- satış takvimi ----------
const nobetEk = [];
export const nobetEkle = (f) => nobetEk.push(f);
function nobetEkran() {
  const l = acilislar(), g = new Map();
  l.forEach(o => { const k = o.sat.slice(0, 10); if (!g.has(k)) g.set(k, []); g.get(k).push(o); });
  const doluIz = V.l.filter(x => x.seans.length && x.seans.every(dolu)).sort((a, b) => Boolean(izlenen(b.id)) - Boolean(izlenen(a.id)) || uyum(b).p - uyum(a).p).slice(0, 8);
  return `${bas("Bilet nöbeti", "Satışı açılacak ve yer bekleyen geceler")}<div class="ft-ic">
    <p class="soluk">Gün ve saat bilet sitesinde yazdığı gibi. Zili açtığında ${"satıştan 5 dakika önce"} haber gelir, dokununca bilet sayfası açılır.</p>
    ${[...g].map(([gun, a]) => `<h3>${e(goreceli(gun))}<span>${goreceli(gun) === gunYaz(gun) ? "" : kisaGun(gun)}</span></h3>${a.map(acilisSatir).join("")}`).join("") || `<div class="fv-kart orta"><b>Şu an ilan edilmiş bir açılış yok</b><p>Yeni bir gün yazılınca burada görünür.</p></div>`}
    ${nobetEk.map(f => f() || "").join("")}
    ${doluIz.length ? `<h3>Tükendi, ama…</h3><p class="soluk">Bekletirsen yer açılınca ya da yeni gün eklenince haber veririm.</p>${doluIz.map(x => satir(x, e(x.seans.length > 1 ? `${x.seans.length} gecesi de dolu` : `${kisaGun(x.seans[0].an)} dolu`), `<button ${tik("gsIzle", x.id, "")}>${izlenen(x.id) ? "Bekliyor ✓" : "Beklet"}</button>`)).join("")}` : ""}</div>`;
}

// ---------- etkinlik sayfası ----------
let acik = "", secili = "";
export const acikSeans = () => { const x = etkinlik(acik); return x ? { x, s: x.seans.find(s => s.an === secili) || ilkSeans(x) } : null; };
function gecmisCizim(x) {
  const l = x.gecmis || [];
  if (!l.length || !etkinlikUcuz(x)) return "";
  const ilk = l[0], son = l.at(-1), fark = son[1] - ilk[1];
  if (l.length < 2) return `<div class="fv-kart gs-fiyat"><div><b>En ucuz bilet</b><strong>${tl(son[1])}</strong></div><small>${kisaGun(ilk[0])} gününden beri aynı.</small></div>`;
  const t0 = Date.parse(ilk[0]), t1 = Math.max(Date.parse(todayISO()), t0 + 86400000), mn = Math.min(...l.map(a => a[1])), mx = Math.max(...l.map(a => a[1])), X = (g) => 6 + (Date.parse(g) - t0) / (t1 - t0) * 308, Y = (f) => 58 - (f - mn) / (mx - mn || 1) * 44;
  const yol = l.map((a, i) => `${i ? `H${X(a[0]).toFixed(1)}V` : `M${X(a[0]).toFixed(1)} `}${Y(a[1]).toFixed(1)}`).join("") + "H314";
  return `<div class="fv-kart gs-fiyat"><div><b>En ucuz bilet</b><strong>${tl(son[1])}</strong></div><svg viewBox="0 0 320 78" role="img" aria-label="Fiyatın gidişi"><path d="${yol}" fill="none" stroke="#f5b84b" stroke-width="3.5" stroke-linejoin="round"/><circle cx="314" cy="${Y(son[1])}" r="5" fill="#fff"/><g fill="#a3acbd" font-size="12"><text x="4" y="76">${kisaGun(ilk[0])}, ${tl(ilk[1])}</text><text x="316" y="76" text-anchor="end">bugün</text></g></svg><small>${fark > 0 ? `İzlemeye başladığımdan beri ${tl(fark)} arttı.` : fark < 0 ? `İzlemeye başladığımdan beri ${tl(-fark)} düştü.` : "İnip çıktı, başladığı yerde."}</small></div>`;
}
const katHtml = (s) => {
  const k = (s.kat || []).filter(g => g[1]);
  return k.length < 2 ? "" : `<h3>Koltuk grupları</h3><div class="fv-kart gs-kat">${k.map(g => { const p = g[3] / g[2]; return `<div class="${p >= 1 ? "dolu" : ""}"><span>${e(g[0])}</span><u><i style="width:${Math.round(p * 100)}%"></i></u><b>${p >= 1 ? "Doldu" : tl(g[1])}</b></div>`; }).join("")}<small>Çubuk, o grubun ne kadarının dolduğunu gösterir.</small></div>`;
};
const DURUM = { var: "", az: "Az kaldı", yok: "Dolu", yakinda: "Satış açılmadı" };
function etkinlikEkran() {
  const o = acikSeans();
  if (!o) return `${bas("Etkinlik")}<div class="ft-ic"><div class="fv-kart orta"><b>${V.hazir ? "Bu etkinlik artık satışta değil" : "Geliyor…"}</b></div></div>`;
  const { x, s } = o, n = neden(x, s), iki = ikiKisi(s), g = grupDurumu(s), iade = iadeSaat(x), iAn = iadeAn(x, s.an), iz = izlenen(x.id), v = oyu(x.id), u = uyum(x), satis = satici(s), elde = biletliMi(x.id);
  const rozet = dolu(s) ? ["Dolu", "kir"] : s.sat ? [`Satış ${goreceli(s.sat)} ${saatYaz(s.sat)}`, "sari"] : g?.ucuzDoldu ? ["En ucuz yerler doldu", "kir"] : g?.pay >= 0.6 ? ["Azalıyor", "kir"] : x.ek && kacGun(x.ek[0]) > -5 ? ["Yeni gün eklendi", "yes"] : null;
  const yirmi4 = dolu(s) && x.kurum === "dob" && x.id.includes("findikkiran") && s.an.length > 10;
  return `${bas(x.ad, TUR_AD[x.tur])}<div class="ft-ic gs-et">
    <div class="gs-et-ust">${afis(x)}<div><b>${e(gunYaz(s.an))}</b><strong>${e(saatYaz(s.an))}</strong><small>${e(s.mekan || "Yeri belli değil")}</small>${rozet ? `<em class="${rozet[1]}">${e(rozet[0])}</em>` : ""}</div></div>
    ${x.seans.length > 1 ? `<div class="fv-cip">${x.seans.map(q => `<button class="${q.an === s.an ? "sec" : ""} ${dolu(q) ? "dolmus" : ""}" ${tik("gsSeans", q.an)}>${gunYaz(q.an, false)}${x.seans.filter(w => w.an.slice(0, 10) === q.an.slice(0, 10)).length > 1 ? ` ${saatYaz(q.an)}` : ""}</button>`).join("")}</div>` : ""}
    ${x.soz ? `<p class="gs-soz">${e(x.soz)}</p>` : ""}
    <div class="gs-neden"><div><i>👍</i><p>${e(n.evet)}</p></div>${n.hayir ? `<div><i>🤔</i><p>${e(n.hayir)}</p></div>` : ""}<div class="gs-uyum">${[ben(), es()].map(k => `<span><i class="fv-kisi ${k}">${adi(k)[0]}</i><u><i style="width:${Math.round(u[k].p * 100)}%"></i></u></span>`).join("")}</div></div>
    ${elde ? `<button class="fv-genis his" ${tik("gsGece", elde.id)}>Biletiniz var, geceyi aç</button>` : dolu(s) || s.sat ? `<button class="gs-buyuk ${iz ? "acik" : ""}" ${tik("gsIzle", x.id, s.sat ? s.an : "")}>${iz ? "🔔 Haber verilecek" : s.sat ? "5 dakika kala haber ver" : "Yer açılınca haber ver"}</button>` : `<a class="gs-buyuk" href="${e(satis[3])}" target="_blank" rel="noopener">Bilet al${enUcuz(s) ? `, ${tl(enUcuz(s))}` : ""}<small>${e(satis[0])}</small></a>`}
    ${iki ? `<p class="gs-iki">İkinize <b>${tl(iki.tutar)}</b>${iki.bilinir ? `, ${tl(iki.hizmet)} kişi başı hizmet bedeli içinde` : ". Hizmet bedeli kasada eklenebilir"}.</p>` : ""}
    ${yirmi4 ? `<div class="fv-kart gs-yirmi"><small>Temsilden 24 saat önce</small><strong>40</strong><b>koltuk yeniden açılıyor</b><p>Bu gece için: ${e(anYaz(new Date(Date.parse(`${s.an}:00+03:00`) - 21 * 3600000).toISOString().slice(0, 16)))}. ${iz ? "5 dakika önce haber vereceğim." : "Haber ver’e basarsan 5 dakika önce yazarım."}</p></div>` : ""}
    <h3>Nereden alınır</h3><div class="gs-satici">${s.s.map(y => `<a href="${e(y[3])}" target="_blank" rel="noopener" class="${y[2]}"><span><b>${e(y[0])}</b><small>${DURUM[y[2]] || (y[1] === enUcuz(s) ? "En ucuzu" : "Açık")}</small></span><strong>${y[1] ? tl(y[1]) : "Fiyata bak"}</strong></a>`).join("")}</div>
    ${katHtml(s)}${gecmisCizim(x)}
    <div class="fv-kart gs-iade"><b>${iade === 0 ? "↩️ İadesi yok" : iade ? `↩️ ${kisaGun(iAn || s.an)}${iAn ? ` ${saatYaz(iAn)}` : ""} kadar iade` : "↩️ İade kuralı sayfada yazmıyor"}</b><p>${iade === 0 ? "Satıcı bu biletin geri alınmadığını yazıyor. Emin olmadan almayın." : iade ? `Etkinliğe ${iade} saat kalana dek geri verebilirsiniz. Bileti alırsan karar gününü ben hatırlatırım.` : "Almadan önce satıcının iade koşuluna bakın."}</p></div>
    <div class="fv-uclu"><button class="${v > 0 ? "dolu" : ""}" ${tik("gsOy", x.id, 1)}>Giderim</button><button class="${v < 0 ? "dolu" : ""}" ${tik("gsOy", x.id, -1)}>Bana göre değil</button><button ${tik("gsIzle", x.id, "")}>${iz ? "İzleniyor ✓" : "İzle"}</button></div>
    ${elde ? "" : `<button class="fv-genis" ${tik("gsAldim", x.id, s.an)}>Bileti aldım</button>`}
    ${(x.kisi || []).length && ["konser", "standup", "klasik"].includes(x.tur) ? `<button class="fv-genis" ${tik("gsTakip", x.kisi[0])}>${takipte(x.kisi[0]) ? `${e(x.kisi[0])} peşindesin ✓` : `${e(x.kisi[0])} nereye gelirse haber ver`}</button>` : ""}
    ${x.ozet ? `<details class="fv-kart"><summary>Tanıtım yazısı</summary><p>${e(x.ozet)}</p></details>` : ""}</div>`;
}
export const takipte = (ad) => kayitlar("takip").some(t => t.kim === ben() && !t.birak && duz(t.ad) === duz(ad));
export function etkinlikAcG(g, an = "") { acik = g; secili = an; sayfaAc("Etkinlik", etkinlikEkran); }

// ---------- D: afiş destesi ----------
let deste = [], geri = [], bakildi = 0, toplam = 0;
function desteKur() {
  const l = V.l.filter(x => x.img && x.tur !== "parti" && !oyu(x.id) && x.seans.some(s => !dolu(s))), puan = new Map(l.map(x => [x, uyum(x)[ben()].p]));
  // Beğenme ihtimali yüksek olanlar önde; aynı tür art arda gelmesin diye her türün sırası açılır. Beşte bir kart bilerek uzaktan seçilir.
  const say = {}, sirali = [...l].sort((a, b) => puan.get(b) - puan.get(a)).map((x, i) => { say[x.tur] = (say[x.tur] || 0) + 1; return [x, i + say[x.tur] * 3]; }).sort((a, b) => a[1] - b[1]).map(([x]) => x);
  deste = sirali.flatMap((x, i) => (i % 5 === 4 && sirali.length > 40 ? [sirali[sirali.length - 1 - (i - 4) / 5], x] : [x]));
  deste = [...new Set(deste)].slice(0, 40);
  toplam = deste.length; bakildi = 0; geri = [];
}
function desteEkran() {
  const x = deste[0], s = x && ilkSeans(x), n = kayitlar("oy").filter(o => o.kim === ben()).length;
  return `${bas("Yeni afişler", x ? `${bakildi + 1} / ${toplam}` : "", `<button class="ft-geri" ${tik("gsDesteGeri")} ${geri.length ? "" : "disabled"} aria-label="Son kartı geri al">↩︎</button>`)}<div class="ft-ic gs-deste">
    ${x ? `<div class="ft-deste">${deste[1] ? `<div class="ft-kart arka">${afis(deste[1])}</div>` : ""}<div class="ft-kart" id="gsKart">${afis(x)}<strong class="ev">GİDERİM</strong><strong class="ha">BANA GÖRE DEĞİL</strong><strong class="yu">İZLE</strong></div></div>
    <div class="ft-alt"><b>${e(x.ad)}</b><p>${e([`${goreceli(s.an)}${s.an.length > 10 ? ` ${saatYaz(s.an)}` : ""}`, s.mekan, etkinlikUcuz(x) ? `${tl(etkinlikUcuz(x))}’den` : ""].filter(Boolean).join(", "))}</p><p>${e(x.soz || neden(x).evet)}</p></div>
    <div class="fv-uclu"><button ${tik("gsKaydir", "sol")}>Bana göre değil</button><button ${tik("gsAc", x.id)}>Ayrıntı</button><button class="dolu" ${tik("gsKaydir", "sag")}>Giderim</button></div>`
    : `<div class="fv-kart orta"><b>Bütün afişlere baktın</b><p>${n} seçimden öğrendim. Yeni etkinlik çıkınca deste yeniden dolar.</p></div>`}</div>`;
}
const desteBagla = () => surukle(document.getElementById("gsKart"), { sag: () => kaydir("sag"), sol: () => kaydir("sol"), yukari: () => kaydir("yukari") });
export function oyVer(g, v) {
  const x = etkinlik(g);
  if (!x) return;
  const var1 = oyu(g);
  giseYaz({ id: `oy-${ben()}-${g}`, tip: "oy", g, kim: ben(), v: var1 === v ? 0 : v, ad: x.ad, tur: x.tur, tarz: x.tarz || [] });
  // İkisi de isterse söylenir; bilet işi ikisinin.
  if (v > 0 && var1 !== v && oyu(g, es()) > 0) showToast(`${adi(es())} da bunu seçmişti. İkiniz de istiyorsunuz.`, { type: "success", duration: 4500 });
}
function kaydir(yon) {
  const x = deste.shift();
  if (!x) return;
  geri.push(x); bakildi++;
  if (yon === "yukari") { if (!izlenen(x.id)) izleAc(x.id, ""); oyVer(x.id, 1); } else oyVer(x.id, yon === "sag" ? 1 : -1);
  sayfaCiz();
}

// ---------- B: şehir gecesi ----------
// Ana yollar elle çizildi (yaklaşık), salonlar gerçek yerinde durur.
const K = { sol: 32.735, sag: 32.905, ust: 39.975, alt: 39.86 }, W = 390, H = 520;
const nokta = ([en, boy]) => [(boy - K.sol) / (K.sag - K.sol) * W, (K.ust - en) / (K.ust - K.alt) * H];
const YOL = [[[39.975, 32.853], [39.942, 32.8545], [39.9208, 32.8541], [39.9025, 32.8605], [39.886, 32.8605], [39.86, 32.852]], [[39.9155, 32.735], [39.91, 32.78], [39.9095, 32.81], [39.916, 32.835], [39.9208, 32.8541], [39.924, 32.875], [39.93, 32.905]], [[39.975, 32.826], [39.952, 32.832], [39.93, 32.826], [39.905, 32.815], [39.88, 32.815], [39.86, 32.80]], [[39.957, 32.735], [39.956, 32.78], [39.952, 32.832], [39.946, 32.86], [39.95, 32.905]], [[39.886, 32.735], [39.888, 32.78], [39.893, 32.815], [39.891, 32.845], [39.886, 32.8605], [39.895, 32.89], [39.91, 32.905]]];
const SEMT = [["Kızılay", 39.9195, 32.857], ["Ulus", 39.9435, 32.858], ["Çankaya", 39.888, 32.8655], ["Söğütözü", 39.9125, 32.79], ["Bahçeli", 39.9235, 32.82], ["Kale", 39.9405, 32.8665]];
let hGun = "", hMekan = "";
function haritaVeri() {
  const l = gunun(hGun).filter(o => o.x.tur !== "parti" || uyum(o.x).p > 0.3), m = new Map(), disari = [];
  for (const o of l) {
    const [x, y] = o.s.yer ? nokta(o.s.yer) : [-1, -1];
    if (x < 12 || y < 20 || x > W - 12 || y > H - 20) { disari.push(o); continue; }
    const k = [...m.values()].find(q => Math.hypot(q.x - x, q.y - y) < 17);
    if (k) k.l.push(o); else m.set(o.s.mekan, { x, y, ad: o.s.mekan, l: [o] });
  }
  return { l, m: [...m.values()], disari };
}
const kisaMekan = (s) => String(s).replace(/\s*[-–(,].*$/, "").replace(/\b(Ankara|Performance Hall|Kongre ve Sergi Merkezi|Kültür Merkezi|Konser Salonu)\b/g, "").replace(/\s+/g, " ").trim().slice(0, 20) || String(s).slice(0, 20);
function haritaEkran() {
  const { l, m, disari } = haritaVeri(), sec = m.find(q => q.ad === hMekan) || [...m].sort((a, b) => Math.max(...b.l.map(o => uyum(o.x).p)) - Math.max(...a.l.map(o => uyum(o.x).p)))[0], gunler = Array.from({ length: 21 }, (_, i) => { const d = new Date(`${todayISO()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });
  const onde = [...m].sort((a, b) => (b === sec) - (a === sec) || b.l.length - a.l.length), yazili = [];
  // Yazılar üst üste binmesin: yer kalmayan salonun ışığı yanar, adı yazılmaz.
  onde.forEach(q => { const kutu = { x: Math.max(50, Math.min(W - 50, q.x)), y: q.y + 24 }; if (!yazili.some(k => Math.abs(k.x - kutu.x) < 92 && Math.abs(k.y - kutu.y) < 32)) { yazili.push(kutu); q.yazi = kutu; } });
  const liste = sec ? sec.l : disari;
  return `${bas(goreceli(hGun), goreceli(hGun) === gunYaz(hGun) ? `${l.length} etkinlik` : `${gunYaz(hGun)}, ${l.length} etkinlik`)}<div class="gs-harita"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Işığı yanan salonlar"><defs><radialGradient id="gsIsik"><stop offset="0" stop-color="#ffd27a"/><stop offset=".25" stop-color="#f5a524" stop-opacity=".5"/><stop offset="1" stop-color="#f5a524" stop-opacity="0"/></radialGradient></defs>
    <g fill="#111a2e">${Array.from({ length: 90 }, (_, i) => `<rect x="${(i * 61) % 382}" y="${(i * 97) % 512}" width="${9 + (i * 7) % 13}" height="${9 + (i * 5) % 15}" rx="2"/>`).join("")}</g>
    ${YOL.map((y, i) => `<path d="M${y.map(p => nokta(p).map(n => n.toFixed(0)).join(" ")).join("L")}" fill="none" stroke="#22304d" stroke-width="${i < 3 ? 7 : 4.5}" stroke-linejoin="round" stroke-linecap="round"/>`).join("")}
    <g fill="#50607e" font-size="11" font-weight="600" text-anchor="middle">${SEMT.map(([ad, a, b]) => { const [x, y] = nokta([a, b]); return yazili.some(k => Math.abs(k.x - x) < 70 && Math.abs(k.y - y) < 26) ? "" : `<text x="${x.toFixed(0)}" y="${y.toFixed(0)}">${ad}</text>`; }).join("")}</g>
    ${m.map(q => `<g role="button" tabindex="0" aria-label="${e(q.ad)}, ${q.l.length} etkinlik" style="cursor:pointer" ${tik("gsMekan", q.ad)}><circle cx="${q.x.toFixed(0)}" cy="${q.y.toFixed(0)}" r="${Math.min(58, 30 + q.l.length * 7)}" fill="url(#gsIsik)" ${q === sec ? "" : 'opacity=".72"'}/><circle cx="${q.x.toFixed(0)}" cy="${q.y.toFixed(0)}" r="${q === sec ? 7 : 5}" fill="#fff3d1"/><circle cx="${q.x.toFixed(0)}" cy="${q.y.toFixed(0)}" r="22" fill="transparent"/></g>`).join("")}
    <g text-anchor="middle" style="pointer-events:none">${onde.filter(q => q.yazi).map(q => `<text x="${q.yazi.x.toFixed(0)}" y="${q.yazi.y.toFixed(0)}" fill="#fff" font-size="13" font-weight="700" stroke="#070b16" stroke-width="3" paint-order="stroke">${e(kisaMekan(q.ad))}</text><text x="${q.yazi.x.toFixed(0)}" y="${(q.yazi.y + 14).toFixed(0)}" fill="#ffd9a0" font-size="11.5" stroke="#070b16" stroke-width="3" paint-order="stroke">${e(q.l.length > 1 ? `${q.l.length} etkinlik` : `${q.l[0].x.ad.slice(0, 18)}${q.l[0].x.ad.length > 18 ? "…" : ""}`)}</text>`).join("")}</g></svg></div>
    <div class="ft-ic gs-harita-alt"><div class="fv-cip" id="gsGunler">${gunler.map(g => `<button class="${g === hGun ? "sec" : ""}" ${tik("gsHaritaGun", g)}>${gunYaz(g, false)}</button>`).join("")}</div>
    ${liste.length ? `${sec ? `<h3>${e(sec.ad)}</h3>` : ""}${liste.map(o => satir(o.x, e([saatYaz(o.s.an), dolu(o.s) ? "dolu" : o.s.sat ? `satış ${goreceli(o.s.sat)}` : enUcuz(o.s) ? tl(enUcuz(o.s)) : ""].filter(Boolean).join(", ")), "", o.s)).join("")}` : `<div class="fv-kart orta"><b>Bu gece salonlar karanlık</b><p>Başka bir gün seç.</p></div>`}
    ${sec && disari.length ? `<h3>Haritanın dışında<span>${disari.length}</span></h3>${disari.map(o => satir(o.x, e(`${saatYaz(o.s.an)}, ${o.s.mekan}`), "", o.s)).join("")}` : ""}</div>`;
}

// ---------- C: sezon şeridi ----------
const sezonEk = [];
export const sezonEkle = (f) => sezonEk.push(f); // f() → [{ an, ad, alt, sag, dolu, x, is }]
function sezonEkran() {
  const bugun = todayISO(), l = biletler().filter(x => x.date >= bugun).map(ev => ({ an: ev.date, ad: ev.title, alt: `${kisaGun(ev.date)}, ${ev.venue || ""}`, sag: "Biletli", dolu: true, x: gorsel(ev), is: tik("gsGece", ev.id) }));
  kayitlar("izle").map(z => etkinlik(z.g)).filter(x => x && !biletliMi(x.id)).forEach(x => { const s = ilkSeans(x); l.push({ an: s.an, ad: x.ad, alt: `${kisaGun(s.an)}, ${s.mekan}`, sag: s.sat ? "Bekliyor" : x.seans.every(dolu) ? "Dolu" : "Satışta", x, is: tik("gsAc", x.id) }); });
  kayitlar("oy").filter(o => o.v > 0 && oyu(o.g, o.kim === ben() ? es() : ben()) > 0 && o.kim === ben()).map(o => etkinlik(o.g)).filter(x => x && !izlenen(x.id) && !biletliMi(x.id)).forEach(x => { const s = ilkSeans(x); l.push({ an: s.an, ad: x.ad, alt: `${kisaGun(s.an)}, ikiniz de istediniz`, sag: "Satışta", x, is: tik("gsAc", x.id) }); });
  sezonEk.forEach(f => l.push(...(f() || [])));
  l.sort((a, b) => a.an.localeCompare(b.an));
  let ay = "";
  return `${bas("Sezon", `${l.filter(x => x.dolu).length} biletli gece`)}<div class="ft-ic gs-sezon">${l.map(x => { const a = x.an.slice(0, 7), yeni = a !== ay; ay = a; return `<div class="gs-serit">${yeni ? `<span>${new Date(`${a}-15T12:00:00`).toLocaleDateString("tr-TR", { month: "short" }).toLocaleUpperCase("tr-TR")}${a.slice(0, 4) !== bugun.slice(0, 4) ? `<small>${a.slice(0, 4)}</small>` : ""}</span>` : "<span></span>"}<button class="${x.dolu ? "dolu" : ""}" ${x.is}>${afis(x.x, "kucuk")}<div><b>${e(x.ad)}</b><small>${e(x.alt)}</small></div><em>${e(x.sag)}</em></button></div>`; }).join("") || `<div class="fv-kart orta"><b>Şerit daha boş</b><p>Bilet aldıkça ve afiş seçtikçe yılınız burada dizilir.</p></div>`}</div>`;
}

// ---------- arama ----------
let aTur = "", aZaman = "", aSoz = "";
const ZAMAN = { "": "Hepsi", hafta: "Bu hafta sonu", ay: "Bir ay", bin: "İkimize 1.000 ₺" };
function haftaSonu() { const d = new Date(`${todayISO()}T12:00:00Z`), g = d.getUTCDay(), i = (n) => { const x = new Date(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }; return g === 0 ? [i(0), i(0)] : [i(Math.max(0, 5 - g)), i(7 - g)]; }
function aramaListe() {
  const [b, s] = aZaman === "hafta" ? haftaSonu() : ["", ""], ay = (() => { const d = new Date(`${todayISO()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 31); return d.toISOString().slice(0, 10); })();
  const l = aZaman === "bin" ? bul({ butce: 1000, tur: aTur, soz: aSoz }).map(o => ({ x: o.x, s: o.s })) : V.l.filter(x => (!aTur || x.tur === aTur) && (!aSoz || duz(aSoz).split(" ").every(k => duz(`${x.ad} ${(x.kisi || []).join(" ")} ${(x.tarz || []).join(" ")} ${x.seans.map(q => q.mekan).join(" ")}`).includes(k)))).map(x => ({ x, s: aZaman === "hafta" ? x.seans.find(q => q.an.slice(0, 10) >= b && q.an.slice(0, 10) <= s) : aZaman === "ay" ? x.seans.find(q => q.an.slice(0, 10) <= ay) : ilkSeans(x) })).filter(o => o.s).sort((p, q) => uyum(q.x).p - uyum(p.x).p);
  const ankara = l.length ? `${l.slice(0, 80).map(o => satir(o.x, e(`${goreceli(o.s.an)}${o.s.an.length > 10 ? ` ${saatYaz(o.s.an)}` : ""}, ${o.s.mekan}`), `<em class="var">${dolu(o.s) ? "Dolu" : o.s.sat ? "Yakında" : enUcuz(o.s) ? tl(enUcuz(o.s)) : ""}</em>`, o.s)).join("")}${l.length > 80 ? `<p class="fv-dip">${l.length - 80} etkinlik daha var, aramayla daralt.</p>` : ""}` : "";
  const ara = aSoz.trim();
  if (duz(ara).length < 3 || konuMu(ara)) return ankara || bosArama;
  const d = aZaman === "bin" ? [] : trBul(ara, aZaman === "hafta" ? { bas: b, son: s } : aZaman === "ay" ? { son: ay } : {});
  const durum = !TR.hazir ? `<p class="fv-dip">${TR.hata ? "Türkiye listesi alınamadı, internet gelince yeniden yaz." : "Ankara dışına da bakıyorum…"}</p>` : "";
  const disi = d.length ? `<h3>${d.every(q => q.sehir === "Ankara") ? "Ankara'da ayrıca" : "Ankara dışında"}<span>${d.length}</span></h3>${d.slice(0, 40).map(trSatir).join("")}` : "";
  const bekle = l.length || d.some(q => q.sehir === "Ankara") ? "" : takipte(ara)
    ? `<p class="fv-dip">🔔 “${e(ara)}” bekleniyor. Ankara'da bileti çıkınca bildirim gelir, gün içinde saat başı bakılır.</p><button class="fv-genis" ${tik("gsTakip", ara)}>Beklemekten vazgeç</button>`
    : `${d.length || !TR.hazir ? "" : `<p class="fv-dip">Şu an Türkiye'de satışta bir tarihi görünmüyor.</p>`}<button class="fv-genis his" ${tik("gsBekle", ara)}>🔔 “${e(ara)}” Ankara'ya gelince haber ver</button>`;
  return ankara + bekle + disi + durum || bosArama;
}
// ---------- alarmlarım: kendi kurduklarım ve her adın şu an neye uyduğu ----------
const alarmlar = () => kayitlar("takip").filter(t => t.kim === ben() && !t.birak);
const adGecer = (ad, baslik) => ` ${duz(baslik)} `.includes(` ${duz(ad)} `); // saat başı taramasıyla aynı kural: ad, başlıkta bütün sözcüklerle
function alarmKarti(t) {
  const bizde = V.l.filter(x => adGecer(t.ad, `${x.ad} ${(x.kisi || []).join(" ")}`)), disi = trBul(t.ad).filter(q => adGecer(t.ad, q.ad));
  const bulunan = bizde.map(x => satir(x, e(`${goreceli(ilkSeans(x).an)}, ${ilkSeans(x).mekan}`), "", ilkSeans(x))).join("") + disi.slice(0, 8).map(trSatir).join("");
  return `<section class="gs-kutu"><h3>${e(t.ad)}</h3><p class="fv-dip">${t.yer === "ankara" ? "Ankara'da bileti çıkınca bildirim gelir." : "Yeni bir tarih açıklanınca bildirim gelir."}</p>
    ${bulunan || `<p class="fv-dip">${TR.hazir ? "Şu an Türkiye'de satışta, adı uyan bir etkinlik yok." : TR.hata ? "Türkiye listesi alınamadı." : "Bakıyorum…"}</p>`}
    <button class="fv-genis" ${tik("gsTakip", t.ad)}>Alarmı sil</button></section>`;
}
const alarmEkran = () => `${bas("Alarmlarım", "Adının altında şu an uyan etkinlikler")}<div class="ft-ic">
  ${alarmlar().map(alarmKarti).join("") || `<div class="fv-kart orta"><b>Kurulu alarm yok</b><p>Bir ad ara, “haber ver”e bas.</p></div>`}
  <button class="fv-genis his" ${tik("gsAra")}>🔎 Yeni alarm için ad ara</button></div>`;
const bosArama = `<div class="fv-kart orta"><b>Buna uyan bir şey yok</b><p>Süzgeci gevşet ya da adı kısalt.</p></div>`;
const trSatir = (q) => `<div class="fv-satir gs-satir"><a class="ac" href="${e(q.url)}" target="_blank" rel="noopener"><i class="gs-gun"><b>${Number(q.an.slice(8, 10))}</b>${new Date(`${q.an.slice(0, 10)}T12:00:00`).toLocaleDateString("tr-TR", { month: "short" })}</i><span><b>${e(q.ad)}</b><small>${e([q.sehir || "şehri sayfasında", q.an.length > 10 ? saatYaz(q.an) : "", q.mekan].filter(Boolean).join(", "))}${q.dolu ? ", dolu" : ""}</small></span></a></div>`;
const sonucYaz = () => { const k = document.getElementById("gsSonuc"); if (k) k.innerHTML = aramaListe(); };
const aramaEkran = () => `${bas("Bütün etkinlikler", "Ankara önde, aradığın ad bütün Türkiye’de")}<div class="ft-ic"><div class="fv-ara"><input id="gsAraKutu" type="search" value="${e(aSoz)}" placeholder="Ad, sahne, sanatçı ya da tarz" oninput="flm('gsAraYaz',encodeURIComponent(this.value))" /></div>
  <div class="fv-cip">${Object.entries(ZAMAN).map(([k, ad]) => `<button class="${k === aZaman ? "sec" : ""}" ${tik("gsZaman", k)}>${ad}</button>`).join("")}</div><div class="fv-cip">${[["", "Tümü"], ...Object.entries(TUR_AD).filter(([k]) => V.l.some(x => x.tur === k))].map(([k, ad]) => `<button class="${k === aTur ? "sec" : ""}" ${tik("gsTur", k)}>${TUR_IKON[k] || ""} ${ad}</button>`).join("")}</div>
  <div id="gsSonuc">${aramaListe()}</div></div>`;

// ---------- işler ----------
export function izleAc(g, an = "") {
  const v = izlenen(g), x = etkinlik(g);
  if (v) { giseYaz({ id: v.id, deleted: true }); showToast("Haber kapatıldı."); return false; }
  giseYaz({ id: `izle-${g}`, tip: "izle", g, an: "", ad: x?.ad || "", kim: ben(), ikimiz: true, deleted: false, ...(an && x?.seans.length > 1 && !x.seans.find(s => s.an === an)?.sat ? { an } : {}) });
  showToast("🔔 Tamam. Satış açılırken, yer açılınca, yeni gün eklenince ve ucuz yerler azalınca ikinize haber gelir.", { type: "success", duration: 5000 });
  return true;
}
const tazele = () => { sayfaCiz(); giseCiz(); };
filmIs({
  gsGeri: sayfaGeri,
  gsAc: (g, an = "") => etkinlikAcG(g, an),
  gsSeans: (an) => { secili = an; sayfaCiz(); },
  gsIzle: (g, an) => { izleAc(g, an); tazele(); },
  gsOy: (g, v) => { oyVer(g, v); tazele(); },
  gsTakip: (ad) => { const v = takipte(ad); giseYaz({ id: `takip-${ben()}-${duz(ad)}`, tip: "takip", ad, kim: ben(), tur: "sanatci", yer: "", birak: v, deleted: false }); showToast(v ? `${ad} artık takipte değil.` : `${ad} yeni bir tarih açıklayınca haber veririm.`, { type: "success" }); tazele(); },
  gsNobet: () => sayfaAc("Nobet", nobetEkran),
  gsDeste: () => { if (!deste.length) desteKur(); sayfaAc("Deste", desteEkran, { sonra: desteBagla }); },
  gsKaydir: (y) => kaydir(y),
  gsDesteGeri: () => { const x = geri.pop(); if (!x) return; giseYaz({ id: `oy-${ben()}-${x.id}`, v: 0, tip: "oy", g: x.id, kim: ben() }); deste.unshift(x); bakildi--; sayfaCiz(); },
  gsHarita: () => { hGun ||= todayISO(); if (hGun < todayISO()) hGun = todayISO(); if (!gunun(hGun).length) hGun = V.l.flatMap(x => x.seans).map(s => s.an.slice(0, 10)).sort()[0] || hGun; hMekan = ""; sayfaAc("Harita", haritaEkran, { sinif: "gs-gece" }); },
  gsHaritaGun: (g) => { const y = document.getElementById("gsGunler")?.scrollLeft || 0; hGun = g; hMekan = ""; sayfaCiz(); const k = document.getElementById("gsGunler"); if (k) k.scrollLeft = y; },
  gsMekan: (ad) => { const y = document.getElementById("gsGunler")?.scrollLeft || 0; hMekan = ad; sayfaCiz(); const k = document.getElementById("gsGunler"); if (k) k.scrollLeft = y; },
  gsSezon: () => sayfaAc("Sezon", sezonEkran),
  gsAlarm: () => { sayfaAc("Alarm", alarmEkran); trYukle().then(sayfaCiz); },
  gsAra: () => { sayfaAc("Ara", aramaEkran); trYukle().then(sonucYaz); },
  gsAraYaz: (s) => { aSoz = s; sonucYaz(); if (!TR.hazir) trYukle().then(sonucYaz); },
  gsBekle: (yazi) => {
    const ad = yazi.trim().replace(/\s+/g, " ").slice(0, 60).replace(/(^| )(\S)/g, (_, b, h) => b + h.toLocaleUpperCase("tr-TR"));
    giseYaz({ id: `takip-${ben()}-${duz(ad)}`, tip: "takip", ad, kim: ben(), tur: "sanatci", yer: "ankara", birak: false, deleted: false });
    showToast(`${ad} Ankara'ya gelince haber veririm.`, { type: "success", duration: 4000 });
    sonucYaz();
  },
  gsZaman: (z) => { aZaman = z; sayfaCiz(); }, gsTur: (t) => { aTur = t; sayfaCiz(); },
  gsElle: () => { window.openApp("takvim"); window.setEtkinlikTab("ajanda"); window.etkinlikForm(true); }
});
giseCizHook(() => { if (document.body.dataset.ekran === "etkinlik") renderGise(); sayfaCiz(); });
// Bildirimden: ?open=etkinlik&g=…&bilet=1 doğrudan satıcının sayfasına götürür; gitmezse düğmesi ekranda durur.
export async function giseBaglanti({ g = "", bilet = false }) {
  await giseYukle();
  if (!etkinlik(g)) { if (g) showToast("Bu etkinlik artık satışta görünmüyor."); return; }
  etkinlikAcG(g);
  const { s } = acikSeans(), y = satici(s);
  if (bilet && y?.[3]) setTimeout(() => { location.href = y[3]; }, 350);
}
export { simdi };
