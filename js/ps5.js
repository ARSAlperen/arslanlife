// PlayStation bölümünün tek sayfası: üstte acele iş, "şu an oynuyorum", kapılar ve kapaklı raflar. Veri js/ps-veri.js, sayfalar js/ps-*.js.
import { todayISO } from "./state.js?v=9.73.0";
import { odakKoruyarak, sadeYazi } from "./ui.js?v=9.73.0";
import { V, psCizHook, psYukle, psBulutGeldi, isPs5EnabledForProfile, hepsi, oyunAl, oyunKod, aylikDurum, indirimde, paketli, tl, tarih, kalanGun, gunSoz, sureSoz, kapak, uygun, yetisir, sonGunu } from "./ps-veri.js?v=9.73.0";
import { raf, satir, tik, girdi, cagir, psIs, psTamCiz, escapeHtml, fiyatSoz } from "./ps-tam.js?v=9.73.0";
import { aylikKart, yeniGelen, sanaGore, ayrilan, birlikte, psPlusHook } from "./ps-plus.js?v=9.73.0";
import { durumYaz } from "./ps-oyun.js?v=9.73.0";
import { ogrendim } from "./ps-deste.js?v=9.73.0";
import { kupaYukle } from "./ps-kupa-veri.js?v=9.73.0";
import { kupaKapiSoz } from "./ps-kupa.js?v=9.73.0";
import { platinBak } from "./ps-platin.js?v=9.73.0";
import { besIndirim, beklenen, kitaplik, acilmamis, bekledigim, cikanlar, cikisTamamla } from "./ps-liste.js?v=9.73.0";
import { pdPsHook, psOturumHtml, psFiyatKaydet, psDipBilgi } from "./ps-deger.js?v=9.73.0";

let evCiz = () => {}, arama = "", dahaAcik = false;
export const registerPs5Hook = (f) => { evCiz = f; };
export { isPs5EnabledForProfile };
const kupaEvresi = () => (V.hazir && V.psn ? kupaYukle() : null);
export const ps5BulutGeldi = () => psBulutGeldi().then(kupaEvresi);
export const loadPs5Deals = (zorla = false) => psYukle(zorla).then(kupaEvresi);
// Kutlama yalnız ana ekranda ya da PlayStation sayfasında, başka pencere açık değilken gelir.
const kutlanir = () => !document.hidden && ["view-home", "view-ps5"].some(i => { const e = document.getElementById(i); return e && !e.classList.contains("hidden"); }) && !document.querySelector(".kk-panel, .modal-backdrop:not(.hidden)");
psCizHook(() => { if (V.hazir) { cikisTamamla(); psFiyatKaydet(hepsi()); } renderPs5(); psTamCiz(); evCiz(); platinBak(kutlanir); });
pdPsHook(() => renderPs5());
psPlusHook(() => { renderPs5(); evCiz(); });

// ---------- şu an oynuyorum ----------
const oynananlar = () => hepsi().filter(o => o.durum === "oynuyor").sort((a, b) => String(b.psn?.son || b.oyna?.basladi || "").localeCompare(String(a.psn?.son || a.oyna?.basladi || "")));
export const ps5Oynanan = () => (isPs5EnabledForProfile() ? oynananlar() : []);
function oynuyorKart(l) {
  const o = l[0];
  if (!o) return "";
  const x = o.psn, alt = [x?.dk ? `${sureSoz(x.dk)} oynadın` : "", x?.y ? `kupa %${x.y}` : "", o.saat > 0 && !(x?.dk > o.saat * 60) ? `hikâye ≈${o.saat} saat` : ""].filter(Boolean).join(" · ");
  return `<div class="fv-hero pg-hero">${kapak(o, 720)}<div role="button" tabindex="0" ${tik("psOyun", o.kod, o.ad)}><small>Şu an oynuyorum</small><b>${escapeHtml(o.ad)}</b>${o.oyna?.not ? `<p>📍 ${escapeHtml(o.oyna.not)}</p>` : ""}${alt ? `<p>${escapeHtml(alt)}</p>` : ""}${o.gidis && kalanGun(o.gidis) >= 0 ? `<p class="pg-k">🚪 ${tarih(o.gidis)} günü paketten çıkıyor. ${escapeHtml(yetisir(o))}.</p>` : ""}</div>
    <section><button class="dolu" ${tik("psOyun", o.kod, o.ad)}>Aç</button><button ${tik("psHizli", "bitti", o.kod)}>Bitti</button><button ${tik("psHizli", "biraktim", o.kod)}>Bıraktım</button></section></div>`;
}

// ---------- 105: tek arama kutusu ----------
function aramaHtml() {
  const q = sadeYazi(arama).trim();
  if (q.length < 2) return "";
  const l = hepsi().filter(o => sadeYazi(o.ad).includes(q) && uygun(o)).sort((a, b) => sadeYazi(b.ad).startsWith(q) - sadeYazi(a.ad).startsWith(q) || Boolean(b.sahip) - Boolean(a.sahip) || a.ad.length - b.ad.length).slice(0, 12), tam = l.some(o => o.kod === oyunKod(arama));
  const soz = (o) => (["satin", "plus"].includes(o.sahip) ? "Sende var" : paketli(o) ? "Paketinde" : o.cikis && kalanGun(o.cikis) > 0 ? `${tarih(o.cikis)} çıkıyor` : o.f ? fiyatSoz(o) : o.sahip === "oynadi" ? "Oynadın" : "");
  return `<div class="fv-arama fv-kart">${l.map(o => satir(o, soz(o))).join("")}${tam ? "" : `<button class="fv-genis" ${tik("psOyun", "", arama.trim())}>“${escapeHtml(arama.trim())}” için sayfa aç</button>`}</div>`;
}

function sayfa() {
  const oy = oynananlar(), git = ayrilan(), bek = beklenen(), cik = [...bekledigim(), ...cikanlar(10)].filter((o, i, l) => l.indexOf(o) === i), kapali = acilmamis(), kit = kitaplik(), d = V.plus.duyuru?.aylik;
  if (!V.hazir) return `<div class="fv-kart orta"><b>PlayStation raflarını diziyorum…</b></div>`;
  return `${aylikKart(true)}
    ${oynuyorKart(oy)}
    ${psOturumHtml(hepsi())}
    <div class="fv-kapilar"><button class="genis" ${tik("psAksam")}><span>🎲</span><div><b>Bu akşam ne oynasak?</b><small>Üç soru, tek cevap</small></div><em>›</em></button>
      <button class="genis ince" ${tik("psKupalar")}><span>🏆</span><div><b>Kupa odası</b><small>${escapeHtml(kupaKapiSoz())}</small></div><em>›</em></button>
      <button class="genis ince" ${tik("psDeste")}><span>🃏</span><div><b>Oyunları puanla</b><small>${escapeHtml(ogrendim())}</small></div><em>›</em></button>
      <button ${tik("psPlus")}><span>➕</span><b>PS Plus</b></button><button ${tik("psBirlikte")}><span>👫</span><b>Birlikte</b></button><button ${tik("psIndirim")}><span>🏷️</span><b>İndirimler</b></button></div>
    ${raf("Bunları da oynuyorsun", oy.slice(1, 10))}
    ${git.length ? raf("Paketten gidenler", git.slice(0, 12), { sag: `${tarih(git[0].gidis)}`, alt: (o) => o.ad, git: cagir("psPlus") }) : ""}
    ${bek.length ? raf("Beklediğin fiyat", bek, { alt: (o) => (indirimde(o) ? `${tl(o.f.fiyat)}${psDipBilgi(o)?.dipMi ? " 🟢 Dip" : o.takip.targetPrice && o.f.fiyat <= o.takip.targetPrice ? " 🔥" : ""}` : o.takip.targetPrice ? `Hedef ${tl(o.takip.targetPrice)}` : o.f ? tl(o.f.taban) : "İzleniyor") }) : ""}
    ${raf("Sana göre beş indirim", besIndirim(), { alt: (o) => tl(o.f.fiyat), git: cagir("psIndirim") })}
    ${raf("Yaklaşan", cik.slice(0, 14), { alt: (o) => (o.cikis ? `${o.bekle ? "🔔 " : ""}${tarih(o.cikis, { day: "numeric", month: "short" })}` : "Günü belirsiz"), git: cagir("psCikis") })}
    ${raf("İkinize göre", birlikte(12), { sag: "oynamadıklarınız", git: cagir("psBirlikte") })}
    ${raf("Kitaplığım", kit.sort((a, b) => String(b.psn?.son || "").localeCompare(String(a.psn?.son || ""))).slice(0, 14), { sag: `${kit.length} oyun`, git: cagir("psKitap") })}
    <details class="pg-daha" ${dahaAcik ? "open" : ""} ontoggle="${cagir("psDaha").replace(/\)$/, ",this.open)")}"><summary>Daha fazla: pakettekiler ve açmadıkların</summary>
    ${raf("Sana göre pakette", sanaGore(14), { sag: "ücretsiz", git: cagir("psKatalog", "") })}
    ${raf("Yeni gelenler", yeniGelen().slice(0, 12), { git: cagir("psPlus") })}
    ${raf("Hiç açmadıkların", kapali.slice(0, 14), { sag: `${kapali.length} oyun`, git: cagir("psKitap", "kapali") })}
    </details>
    <div class="fv-uclu"><button ${tik("psKartim")}>🦸 Karakterim</button><button ${tik("psButce")}>💰 Bütçe</button><button ${tik("psAyarlar")}>⚙️ Ayarlar</button></div>
    <p class="fv-dip">${V.plus.updatedAt ? `Mağaza bilgisi ${escapeHtml(new Date(V.guncel || V.plus.updatedAt).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}${d ? ` · PS Plus duyurusu ${tarih(d)}` : ""}` : "PS Plus listesi ilk kez hazırlanıyor, günde iki kez yenilenir."}</p>`;
}
export function renderPs5() {
  const k = document.getElementById("ps5-content");
  if (!k || document.getElementById("view-ps5")?.classList.contains("hidden")) return;
  odakKoruyarak(() => { k.innerHTML = `<div class="pg pg-ana"><div class="fv-ara"><input id="psAra" type="search" value="${escapeHtml(arama)}" placeholder="Oyun ara" oninput="${girdi("psAra")}" />${arama ? `<button aria-label="Temizle" ${tik("psAra", "")}>✕</button>` : ""}</div><div id="psAraL">${aramaHtml()}</div>${sayfa()}</div>`; });
}
psIs({
  psDaha: (acik) => { dahaAcik = Boolean(acik); },
  psAra: (v) => { const bos = !v || !arama; arama = v; const e = document.getElementById("psAraL"); if (e && !bos) e.innerHTML = aramaHtml(); else renderPs5(); },
  psHizli: (d, kod) => { const o = oyunAl(kod); if (!o) return; durumYaz(o, d); renderPs5(); evCiz(); }
});

// Uyarıdan, aramadan ve JARVIS'ten gelen yer adı ilgili sayfayı açar.
const YER = { plus: "psPlus", firsat: "psIndirim", takvim: "psCikis", kitaplik: "psKitap", aksam: "psAksam", deste: "psDeste", birlikte: "psBirlikte", butce: "psButce", ayar: "psAyarlar", katalog: "psKatalog", kupa: "psKupalar", av: "psAv", vitrin: "psVitrin" };
export function setPs5Tab(yer) {
  renderPs5();
  if (YER[yer]) window.flm?.(YER[yer]);
  else if (String(yer).startsWith("oyun:")) window.flm?.("psOyun", yer.slice(5));
}

// ---------- 93: ana ekranda yalnız süresi biten bir şey varsa tek satır ----------
export function getPs5DealAlerts() {
  if (!isPs5EnabledForProfile() || !V.hazir) return [];
  const satirlar = [], a = aylikDurum(), ekle = (gun, x) => satirlar.push({ kind: "ps5", icon: "🎮", urgent: gun <= 1, sortD: gun, ...x });
  if (a?.kalan.length && a.gun <= 10) ekle(a.gun, { git: ["ps5", "plus"], title: `PS Plus: ${a.kalan.length} oyunu ekle`, badge: a.gun === 0 ? "Bugün son gün" : `${a.gun} gün kaldı`, date: a.sonGun });
  hepsi().forEach(o => {
    if (o.gidis && o.durum === "oynuyor" && kalanGun(o.gidis) >= 0 && kalanGun(o.gidis) <= 10) ekle(kalanGun(o.gidis), { git: ["ps5", `oyun:${o.kod}`], title: `${o.ad} paketten çıkıyor`, badge: gunSoz(kalanGun(o.gidis)), date: o.gidis });
    const h = o.takip && !o.takip.owned && indirimde(o) && o.f.bitis ? kalanGun(sonGunu(o.f.bitis)) : 99;
    if (h >= 0 && h <= 1 && (!o.takip.targetPrice || o.f.fiyat <= o.takip.targetPrice)) ekle(h, { git: ["ps5", `oyun:${o.kod}`], title: `${o.ad} ${tl(o.f.fiyat)}`, badge: h ? "İndirim yarın bitiyor" : "İndirim bugün bitiyor", date: sonGunu(o.f.bitis) });
    if (o.bekle && o.cikis === todayISO()) ekle(0, { git: ["ps5", `oyun:${o.kod}`], title: `${o.ad} bugün çıktı`, badge: "🎉", date: o.cikis });
  });
  return satirlar.sort((x, y) => x.sortD - y.sortD).slice(0, 1);
}

