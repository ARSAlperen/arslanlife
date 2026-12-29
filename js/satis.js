// Satış ekranı: satılacakları topluca ekle, fiyatlarını araştır, ilanı hazırla, satılana kadar izle.
import { todayISO } from "./state.js?v=9.48.10";
import { showToast, tutarOku } from "./ui.js?v=9.48.10";
import { urunBul, yaz, ekle, hepsi, duraktakiler, odasi, adOlur, kes, tl, sayiYaz, gunAd, satinCiz } from "./satin-veri.js?v=9.48.10";
import { saAc, saAcik, saCiz, saGeri, bas, girdi, deger, e, tik, saIs } from "./satin-tam.js?v=9.48.10";
import { kare, simgeTahmin } from "./satin-cizim.js?v=9.48.10";
import { fotoAnla, hataSozu } from "./satin-ara.js?v=9.48.10";
import { satisArastir } from "./satis-ara.js?v=9.48.10";
import { HAL, yerler, hazirlik, fotoListesi, mesajlar, GUVENLIK, ilanDurumu, teklifSozu, satisOzeti, dayanakSozu, KATEGORI } from "./satis-veri.js?v=9.48.10";

export const satislar = () => hepsi().filter(u => u.satis);
const u_ = (id, f) => { const u = urunBul(id); return u ? f(u) : undefined; };
const satisYaz = (u, ek) => yaz(u, { satis: { ...(u.satis || { durum: "bekliyor" }), ...ek } });
const yenile = () => { saCiz(); satinCiz(); };
const suren = new Set();
let sira = null, foto = "", taslak = "";

// Satın alma ana ekranındaki tek satır.
export function satisGirisi() {
  const o = satisOzeti(satislar()), indir = o.ilanda.filter(u => ilanDurumu(u.satis, todayISO())?.indir).length, n = o.bekleyen.length + o.ilanda.length;
  const alt = indir ? `${indir} ilanda fiyat düşürme vakti` : n ? `${n} eşya, yaklaşık ${tl(o.tahmin)}${o.kazanc ? `. Şimdiye kadar ${tl(o.kazanc)}` : ""}` : o.kazanc ? `Şimdiye kadar ${tl(o.kazanc)} kazandın` : "Kullanmadıklarını ekle, fiyatını bulayım";
  return `<button class="sa-kart sa-satis-giris" ${tik("stAc")}><span class="sa-satis-im">🏷️</span><span><b>Satılacaklar</b><small>${e(alt)}</small></span></button>`;
}
export const satisAc = () => saAc("satis", listeSayfa);

// ---------- liste ----------
function satirHtml(u) {
  const s = u.satis, f = s.rapor?.fiyat, d = ilanDurumu(s, todayISO());
  const alt = s.durum === "satildi" ? `${gunAd(s.gun)} satıldı` : suren.has(u.id) ? "Araştırıyorum…" : d ? d.soz : s.rapor ? (f ? `İlana hazır, ${s.rapor.fiyat.dayanak === "ilan" ? "" : "tahmini "}${tl(f.normal)}` : "Fiyat bulamadım, ilan hazır") : "Fiyatı araştırılmadı";
  const sag = s.durum === "satildi" ? s.fiyat : s.ilanFiyat || f?.normal;
  return `<button class="sa-kart" ${tik("stEsya", u.id)}>${kare(u, 52)}<span><b>${e(u.name)}</b><small>${e(alt)}</small></span>${sag ? `<strong>${sayiYaz(sag)}</strong>` : ""}</button>`;
}
function listeSayfa() {
  const o = satisOzeti(satislar()), aranacak = o.bekleyen.filter(u => !u.satis.rapor);
  const grup = (ad, l) => (l.length ? `<h3 class="sa-h">${ad}<span>${l.length}</span></h3>${l.map(satirHtml).join("")}` : "");
  return `${bas("Satılacaklar")}<main class="ft-ic sa-ic">
    ${o.bekleyen.length + o.ilanda.length + o.satilan.length ? `<div class="sa-uclu"><div><small>Bekleyen</small><b>${o.bekleyen.length + o.ilanda.length}</b></div><div><small>Yaklaşık eder</small><b>${sayiYaz(o.tahmin)}</b></div><div><small>Kazanılan</small><b>${sayiYaz(o.kazanc)}</b></div></div>` : '<p class="sa-orta">Satmak istediklerini topluca ekle. Her birinin ikinci el fiyatını bulur, ilanını yazar, nereye koyacağını ve nasıl güvenle satacağını anlatırım.</p>'}
    ${foto ? `<div class="sa-kutu bekliyor"><p>${e(foto)}</p></div>` : `<label class="d b tam">📷 Fotoğraflarını at<input type="file" accept="image/*" multiple hidden onchange="stFoto(this)" /></label>`}
    <div class="sa-ikili"><button class="d" ${tik("stYazAc")}>✍️ Yazarak ekle</button><button class="d" ${tik("stEvAc")}>🏠 Evdekilerden seç</button></div>
    ${sira ? `<div class="sa-kutu bekliyor"><p>${sira.n} eşyanın ${sira.bitti} tanesinin fiyatına baktım. Bu ekran açık kalsın.</p><div class="sa-yol"><i style="width:${Math.max(4, Math.round(sira.bitti / sira.n * 100))}%"></i></div><button class="d tam" ${tik("stDur")}>Durdur</button></div>` : aranacak.length > 1 ? `<button class="d b tam" ${tik("stHepsi")}>${aranacak.length} eşyanın fiyatını araştır</button>` : ""}
    ${grup("İlanda", o.ilanda)}${grup("Sırada", o.bekleyen)}${grup("Satılan", [...o.satilan].sort((a, b) => (b.satis.gun || "").localeCompare(a.satis.gun || "")))}</main>`;
}
window.stFoto = async (el) => {
  const l = [...(el.files || [])];
  el.value = "";
  if (!l.length || foto) return;
  foto = `${Math.min(60, l.length)} fotoğrafa bakıyorum…`; saCiz();
  try {
    const r = await fotoAnla(l, "ev", (b, t) => { foto = `${t} fotoğrafın ${b} tanesine baktım…`; if (saAcik() === "satis") saCiz(); });
    const bulunan = r.sonuc.filter(x => x.u && urunBul(x.u.id));
    bulunan.forEach(x => u_(x.u.id, u => { if (!u.satis || u.satis.durum === "satildi") yaz(u, { satis: { durum: "bekliyor" }, asama: "evde" }); }));
    showToast(bulunan.length ? `${bulunan.length} eşya satılacaklara girdi.` : "Fotoğraflarda eşya bulamadım, biraz yakından çek.", { type: bulunan.length ? "success" : "error" });
  } catch (x) { console.warn("Satış fotoğrafı:", x?.message); showToast(hataSozu(x), { type: "error" }); }
  foto = ""; yenile();
};

// ---------- ekleme ----------
const yazSayfa = () => `${bas("Yazarak ekle")}<main class="ft-ic sa-ic"><p class="sa-soluk">Her satıra bir eşya. Marka ve modeli yazarsan fiyat daha doğru çıkar.</p><textarea id="stSoz" rows="9" maxlength="3000" placeholder="Philips L'or kahve makinesi&#10;IKEA Billy kitaplık&#10;Columbia mont, M beden">${e(taslak)}</textarea><button class="d b tam" ${tik("stYazEkle")}>Listeye ekle</button></main>`;
function yazEkle() {
  taslak = document.getElementById("stSoz")?.value || "";
  const l = taslak.split("\n").map(x => kes(x, 100)).filter(adOlur).slice(0, 60);
  if (!l.length) { showToast("En az bir eşya yaz."); return; }
  for (const ad of l) {
    const eski = duraktakiler("evde", "iade").find(u => u.name.toLocaleLowerCase("tr-TR") === ad.toLocaleLowerCase("tr-TR"));
    if (eski) { if (!eski.satis) satisYaz(eski, {}); }
    else ekle({ name: ad, asama: "evde", simge: simgeTahmin(ad), satis: { durum: "bekliyor" } });
  }
  taslak = ""; saGeri(); satinCiz(); showToast(`${l.length} eşya eklendi.`, { type: "success" });
}
const evSayfa = () => {
  const l = duraktakiler("evde", "iade").filter(u => !u.satis || (u.satis.durum === "bekliyor" && !u.satis.rapor)).sort((a, b) => odasi(a).localeCompare(odasi(b), "tr") || a.name.localeCompare(b.name, "tr"));
  return `${bas("Evdekilerden seç", `${l.filter(u => u.satis).length} seçili`)}<main class="ft-ic sa-ic">${l.map(u => `<button class="sa-kart${u.satis ? " sec" : ""}" aria-pressed="${Boolean(u.satis)}" ${tik("stSec", u.id)}>${kare(u, 46)}<span><b>${e(u.name)}</b><small>${e(odasi(u))}</small></span><strong>${u.satis ? "✓" : "+"}</strong></button>`).join("") || '<p class="sa-orta">Evde kayıtlı eşya yok. Fotoğraf atarak ya da yazarak ekle.</p>'}<button class="d b tam" ${tik("saGeri")}>Tamam</button></main>`;
};

// ---------- araştırma ----------
async function arastir(id) {
  const u = urunBul(id);
  if (!u?.satis || suren.has(u.id)) return true;
  suren.add(u.id); saCiz();
  let tamam = true;
  try { await satisArastir(u); } catch (x) { console.warn("Satış araştırması:", x?.message); showToast(hataSozu(x), { type: "error" }); tamam = false; }
  suren.delete(u.id); yenile();
  return tamam;
}
async function hepsiniArastir() {
  if (sira) return;
  const l = satisOzeti(satislar()).bekleyen.filter(u => !u.satis.rapor).map(u => u.id);
  sira = { n: l.length, bitti: 0, dur: false }; saCiz();
  let ustUste = 0;
  // Sırayla gider: ücretsiz arama ve model hakkı birden tükenmesin. Üst üste iki hata gelirse durur.
  for (const id of l) {
    if (sira.dur || ustUste >= 2) break;
    ustUste = (await arastir(id)) ? 0 : ustUste + 1;
    sira.bitti++; saCiz();
  }
  const kaldi = ustUste >= 2;
  sira = null; yenile();
  if (kaldi) showToast("Şu an devam edemiyorum, kalanlara sonra bak.", { type: "error" });
}

// ---------- tek eşya ----------
const kutuHtml = (bas_, ic) => `<h3 class="sa-h">${bas_}</h3><div class="sa-kutu">${ic}</div>`;
const maddeler = (l) => `<ul class="sa-madde">${l.map(x => `<li>${e(x)}</li>`).join("")}</ul>`;
function raporHtml(u) {
  const s = u.satis, r = s.rapor, f = r.fiyat, fiyat = s.ilanFiyat || f?.normal || 0, kat = r.kategori;
  const fiyatlar = f ? `<div class="sa-uclu"><div><small>Hızlı satılır</small><b>${sayiYaz(f.hizli)}</b></div><div><small>İlana yaz</small><b>${sayiYaz(f.normal)}</b></div><div><small>Acelesizsen</small><b>${sayiYaz(f.sabirli)}</b></div></div><p>Pazarlıkta ${tl(f.taban)} altına inme. ${e(dayanakSozu(r))}</p>` : "<p>İnternette güvenebileceğim bir fiyat bulamadım. Aşağıdaki yerlerde benzerine bakıp kendi fiyatını yaz.</p>";
  const degisti = r.hal !== (s.hal || "iyi");
  return `${kutuHtml("Kaça satılır", `${fiyatlar}${r.yeni ? `<a class="sa-sat" href="${e(r.yeni.url)}" target="_blank" rel="noopener noreferrer"><span>Sıfırı<small>${e(r.yeni.ad)}</small></span><b>${sayiYaz(r.yeni.fiyat)}</b></a>` : ""}${r.ilanlar.map(x => `<a class="sa-sat" href="${e(x.url)}" target="_blank" rel="noopener noreferrer"><span>${e(x.site)}<small>${e(x.ad)}</small></span><b>${sayiYaz(x.fiyat)}</b></a>`).join("")}<p class="sa-soluk">${gunAd(r.g)} bakıldı. Bunlar istenen fiyatlar, satılan fiyat çoğu kez biraz altında olur.</p>${r.eksik ? `<p><b>Daha doğru olsun:</b> ${e(r.eksik)} Yukarıdaki nota yaz, yeniden araştır.</p>` : ""}<button class="d tam" ${suren.has(u.id) ? "disabled" : ""} ${tik("stArastir", u.id)}>${suren.has(u.id) ? "Araştırıyorum…" : degisti ? "Yeni duruma göre araştır" : "Yeniden araştır"}</button>`)}
  ${kutuHtml("1. Hazırla", maddeler(hazirlik(kat)))}
  ${kutuHtml("2. Fotoğrafları çek", maddeler(fotoListesi(kat, s)))}
  ${kutuHtml("3. İlanı koy", `<b>${e(r.baslik)}</b><p class="sa-ilan">${e(r.metin)}</p><div class="sa-ikili"><button class="d" ${tik("stKopya", u.id, "baslik")}>Başlığı kopyala</button><button class="d b" ${tik("stKopya", u.id, "metin")}>Metni kopyala</button></div>${yerler(kat, fiyat).map((y, i) => `<a class="sa-sat" href="${e(y.url)}" target="_blank" rel="noopener noreferrer"><span>${i + 1}. ${e(y.ad)}<small>${e(y.not)}</small></span>${y.kesinti && fiyat ? `<b class="tek">Ele ${sayiYaz(y.ele)}</b>` : ""}</a>`).join("")}<p class="sa-soluk">${e(KATEGORI[kat])} için sıra bu. Ücretler 28 Aralık 2026'da okundu, yayınlamadan önce uygulamada bak.</p>`)}
  ${kutuHtml("4. Soranlara cevap", `${r.sorulur.length ? `<p>Büyük ihtimalle şunları soracaklar:</p>${maddeler(r.sorulur)}` : ""}${fiyat ? mesajlar(fiyat, f?.taban || Math.round(fiyat * 0.85), kat).map(([ad, m], i) => `<button class="sa-sat" ${tik("stMesaj", u.id, i)}><span>${e(ad)}<small>${e(m)}</small></span><b class="tek">Kopyala</b></button>`).join("") : ""}`)}
  ${kutuHtml("5. Parayı al, teslim et", maddeler(GUVENLIK))}`;
}
function takipHtml(u) {
  const s = u.satis, d = ilanDurumu(s, todayISO()), f = s.rapor?.fiyat;
  if (s.durum === "satildi") return `<div class="sa-kutu yesil"><p>${gunAd(s.gun)}${s.fiyat ? ` ${tl(s.fiyat)} karşılığında` : ""} satıldı.</p><button class="d tam" ${tik("stGeri", u.id)}>Satılmadı, geri al</button></div>`;
  const ilan = d ? `<p>${e(d.soz)}</p>${s.yer ? `<p class="sa-soluk">${e(s.yer)}</p>` : ""}${d.indir ? `<button class="d b tam" ${tik("stIndir", u.id, d.indir)}>${sayiYaz(d.indir)} TL yaptım</button>` : ""}
    <div class="sa-girdi"><input id="stTeklif" inputmode="decimal" placeholder="Gelen teklif" value="${s.teklif ? sayiYaz(s.teklif) : ""}" /><button class="d" ${tik("stTeklif", u.id)}>Alayım mı?</button></div>${s.teklif ? `<p><b>${e(teklifSozu(s.teklif, s))}</b></p>` : ""}
    <div class="sa-girdi"><input id="stSatis" inputmode="decimal" placeholder="Kaça sattın" /><button class="d b" ${tik("stSattim", u.id)}>Sattım</button></div><button class="sa-bag" ${tik("stIlanKaldir", u.id)}>İlandan kaldırdım</button>`
    : `<p>İlanı koyunca buraya yaz; 7 günde satılmazsa fiyatı hatırlatır, gelen teklifi tartarım.</p><div class="sa-girdi"><input id="stFiyat" inputmode="decimal" placeholder="İlandaki fiyat" value="${f ? sayiYaz(f.normal) : ""}" /><input id="stYer" maxlength="30" placeholder="Nereye koydun" /></div><button class="d b tam" ${tik("stIlanda", u.id)}>İlana koydum</button><div class="sa-girdi"><input id="stSatis" inputmode="decimal" placeholder="Kaça sattın" /><button class="d" ${tik("stSattim", u.id)}>Sattım</button></div>`;
  return kutuHtml("Takip", ilan);
}
function esyaSayfa(u) {
  const s = u.satis;
  const hazirlik_ = s.durum === "satildi" ? "" : `${kutuHtml("Durumu", `<div class="sa-cipler">${HAL.map(([k, a]) => `<button class="${(s.hal || "iyi") === k ? "sec" : ""}" ${tik("stHal", u.id, k)}>${a}</button>`).join("")}<button class="${s.kutu ? "sec" : ""}" ${tik("stVar", u.id, "kutu")}>Kutusu var</button><button class="${s.fatura ? "sec" : ""}" ${tik("stVar", u.id, "fatura")}>Faturası var</button></div>
    <div class="sa-girdi"><input maxlength="300" placeholder="Not: model, beden, ölçü, kusur" aria-label="Not" value="${e(s.not || "")}" onchange="${girdi("stNot", u.id)}" /></div>${s.rapor ? "" : `<button class="d b tam" ${suren.has(u.id) ? "disabled" : ""} ${tik("stArastir", u.id)}>${suren.has(u.id) ? "Araştırıyorum, bir dakika sürebilir…" : "Fiyatını ve ilanını hazırla"}</button>`}`)}`;
  return `${bas(u.name)}<main class="ft-ic sa-ic">${s.durum === "ilanda" ? takipHtml(u) : ""}${hazirlik_}${s.rapor && s.durum !== "satildi" ? raporHtml(u) : ""}${s.durum !== "ilanda" ? takipHtml(u) : ""}
    <div class="sa-ince">${s.durum !== "satildi" ? `<button class="sa-bag" ${tik("stCikar", u.id)}>Satmaktan vazgeçtim</button>` : ""}<button class="sa-bag" ${tik("saEsya", u.id)}>Eşya kaydı</button></div></main>`;
}
export const satisEsyaAc = (id) => saAc("satisesya", () => { const u = urunBul(id); return u?.satis ? esyaSayfa(u) : bas("Listede değil"); });

const tutar = (id) => { const n = tutarOku(deger(id)); if (n === null || n <= 0) { showToast("Tutarı yaz."); return 0; } return n; };
async function kopyala(t) { try { await navigator.clipboard.writeText(t); showToast("Kopyalandı.", { type: "success" }); } catch { window.__arslanMetinPaneli?.(t); } }

saIs({
  stAc: satisAc, stEsya: satisEsyaAc, stYazAc: () => saAc("satisyaz", yazSayfa), stYazEkle: yazEkle, stEvAc: () => saAc("satisev", evSayfa),
  stSec: (id) => u_(id, u => { yaz(u, { satis: u.satis ? null : { durum: "bekliyor" } }); yenile(); }),
  // Eşya kaydındaki düğmeden: satılacaklara ekleyip sayfasını açar.
  stBasla: (id) => u_(id, u => { if (!u.satis) satisYaz(u, {}); satisEsyaAc(u.id); satinCiz(); }),
  stArastir: (id) => u_(id, u => { arastir(u.id); }), stHepsi: hepsiniArastir, stDur: () => { if (sira) sira.dur = true; },
  stHal: (id, k) => u_(id, u => { satisYaz(u, { hal: k }); yenile(); }),
  stVar: (id, k) => u_(id, u => { satisYaz(u, { [k]: !u.satis?.[k] }); yenile(); }),
  stNot: (id, v) => u_(id, u => { satisYaz(u, { not: kes(v, 300) }); }),
  stKopya: (id, k) => u_(id, u => { if (u.satis?.rapor) kopyala(u.satis.rapor[k]); }),
  stMesaj: (id, i) => u_(id, u => { const r = u.satis?.rapor, f = u.satis?.ilanFiyat || r?.fiyat?.normal; if (f) kopyala(mesajlar(f, r.fiyat?.taban || Math.round(f * 0.85), r.kategori)[i][1]); }),
  stIlanda: (id) => u_(id, u => { const n = tutar("stFiyat"); if (!n) return; satisYaz(u, { durum: "ilanda", ilanFiyat: n, yer: kes(deger("stYer"), 30), ilanGun: todayISO(), teklif: 0 }); yenile(); }),
  stIndir: (id, n) => u_(id, u => { satisYaz(u, { ilanFiyat: n, ilanGun: todayISO() }); yenile(); }),
  stTeklif: (id) => u_(id, u => { const n = tutar("stTeklif"); if (!n) return; satisYaz(u, { teklif: n }); saCiz(); }),
  stIlanKaldir: (id) => u_(id, u => { satisYaz(u, { durum: "bekliyor", ilanGun: "", ilanFiyat: 0, teklif: 0 }); yenile(); }),
  stSattim: (id) => u_(id, u => { const n = tutar("stSatis"); if (!n) return; yaz(u, { asama: "verildi", verildiGun: todayISO(), satis: { ...u.satis, durum: "satildi", fiyat: n, gun: todayISO() } }); yenile(); showToast(`${tl(n)}, hayırlı olsun.`, { type: "success" }); }),
  stGeri: (id) => u_(id, u => { yaz(u, { asama: "evde", satis: { ...u.satis, durum: u.satis.ilanGun ? "ilanda" : "bekliyor", fiyat: 0, gun: "" } }); yenile(); }),
  stCikar: (id) => u_(id, u => { const eski = u.satis; yaz(u, { satis: null }); saGeri(); satinCiz(); showToast("Satılacaklardan çıktı.", { undoLabel: "Geri al", onUndo: () => { u_(id, x => yaz(x, { satis: eski })); yenile(); } }); })
});
