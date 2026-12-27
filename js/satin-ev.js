// Evdeki eşyalar: fotoğraf yığınını metne çevirme ekranı, oda, eşya sayfası, sigorta listesi.
import { todayISO } from "./state.js?v=9.19.2";
import { showToast, tutarOku } from "./ui.js?v=9.19.2";
import { alisveriseEkle } from "./liste.js?v=9.19.2";
import { urunBul, yaz, ekle, durak, duraktakiler, ODALAR, odasi, alisGunu, degeri, kullanimi, bakimGunu, omruDolan, gunFark, gunAd, tl, sayiYaz, kes, adresMi, fiyatIzle, alindi, satinCiz, TUFE_ILK, bugununParasi } from "./satin-veri.js?v=9.19.2";
import { saAc, saAcik, saCiz, saGeri, bas, girdi, deger, e, tik, saIs } from "./satin-tam.js?v=9.19.2";
import { kare, esyaCiz, simgeCiz, simgeTahmin } from "./satin-cizim.js?v=9.19.2";
import { fotoAnla, kilavuzSor, ilanYaz, hataSozu, istekEkle } from "./satin-ara.js?v=9.19.2";
import { olcuHtml, urunAc } from "./satin-urun.js?v=9.19.2";

export const evdekiler = () => duraktakiler("evde", "iade");
export const ODA_RENK = { "Salon": ["#3b4a6b", "#8a5a34"], "Mutfak": ["#4d6b5d", "#b98d5f"], "Yatak odası": ["#5d4b74", "#7a5238"], "Çalışma odası": ["#3f5c66", "#6e4a30"], "Banyo": ["#4a7486", "#c3ccd4"], "Antre": ["#75604a", "#5a3d28"], "Balkon": ["#4f7fa8", "#8d9a78"], "Kiler": ["#4e4b48", "#5f5247"] };
const mesgul = new Map();
const u_ = (id, f) => { const u = urunBul(id); return u ? f(u) : undefined; };
const satir = (ad, d) => `<div class="sa-sat"><span>${ad}</span><b>${d}</b></div>`;
const yasi = (u) => { const g = alisGunu(u); if (!g) return ""; const ay = Math.floor(-gunFark(g) / 30.4); return ay < 1 ? "bu ay geldi" : ay < 24 ? `${ay} aylık` : `${Math.floor(ay / 12)} yaşında`; };
const kunye = (u) => [[u.marka, u.model].filter(Boolean).join(" "), yasi(u)].filter(Boolean).join(", ");

// ---------- fotoğraf at ----------
let foto = null; // { kip, bitti, toplam, sonuc, hata, suruyor }
function rafHtml(x, i) {
  const en = x.aday[0], fark = x.fiyat && en ? Math.round((1 - en.fiyat / x.fiyat) * 100) : 0;
  const soz = !en ? "İnternette satışta bulamadım" : !x.fiyat ? `İnternette ${tl(en.fiyat)}` : fark >= 3 ? `İnternette yüzde ${fark} ucuz` : fark <= -3 ? "Buradaki daha ucuz" : "Fiyatı aynı";
  return `<div class="sa-kutu"><div class="sa-bas">${kare({ name: x.ad, simge: x.simge, renk: x.renk, image: en?.resim }, 64)}<div><b>${e(x.ad)}</b><small>${e(x.anlatim || "")}</small></div></div>
    <strong class="sa-hukum">${soz}</strong>${x.fiyat ? satir(`Etikette${x.magaza ? `, ${e(x.magaza)}` : ""}`, sayiYaz(x.fiyat)) : ""}${x.aday.slice(0, 3).map(a => `<a class="sa-sat" href="${e(a.url)}" target="_blank" rel="noopener noreferrer"><span>${e(a.ad)}</span><b>${sayiYaz(a.fiyat)}</b></a>`).join("")}
    ${en && !x.fiyat ? '<small class="sa-soluk">Görünüşünden tahmin ettim, aynısı mı diye sayfasına bak.</small>' : ""}
    ${x.konan ? `<p class="sa-soluk">${x.konan}</p>` : `<div class="sa-ikili"><button class="d" ${tik("saRafAldim", i)}>Aldım</button><button class="d b" ${tik("saRafIzle", i)}>Vitrine koy</button></div>`}</div>`;
}
function fotoSayfa() {
  const f = foto, l = f?.sonuc || [], ev = l.filter(x => x.u && urunBul(x.u.id));
  return `${bas(f?.kip === "ev" ? "Evdekiler" : "Neymiş bu")}<main class="ft-ic sa-ic">
    ${!f || (!f.suruyor && !l.length) ? `<div class="sa-bosfoto">${["televizyon", "koltuk", "dikeysupurge", "cay", "kamera"].map(s => `<span>${simgeCiz(s)}</span>`).join("")}</div><p class="sa-orta">${f?.hata ? "Fotoğraflarda bir şey bulamadım. Biraz yakından, ışıkta çek." : f?.kip === "ev" ? "Odaları, eşyaları, fişleri, arka etiketleri karışık at. Hepsini ayırırım." : "Rafı, fiyat etiketini, barkodu ya da merak ettiğin bir ürünü çek."}</p>` : ""}
    ${f?.suruyor ? `<div class="sa-kutu bekliyor"><p>${f.toplam} fotoğrafın ${f.bitti} tanesine baktım, sürüyor…</p><div class="sa-yol"><i style="width:${Math.max(4, Math.round(f.bitti / f.toplam * 100))}%"></i></div></div>` : `<label class="d b tam">${l.length ? "Başka fotoğraf at" : "Fotoğrafları seç"}<input type="file" accept="image/*" multiple hidden onchange="saFoto(this,'${f?.kip || "ev"}')" /></label>`}
    ${ev.length ? `<h3 class="sa-h">${ev.length} kayıt<span>fotoğraflar saklanmadı</span></h3>${ev.map(({ u, soz }) => `<div class="sa-kutu sa-yeni"><div class="sa-bas">${kare(u, 60)}<div><b>${e(u.name)}</b><small>${e([soz, kunye(u)].filter(Boolean).join(". "))}</small></div></div>${u.anlatim ? `<p>${e(u.anlatim)}</p>` : ""}<div class="sa-girdi"><select aria-label="Oda" onchange="${girdi("saOda", u.id)}">${ODALAR.map(([o]) => `<option ${o === odasi(u) ? "selected" : ""}>${o}</option>`).join("")}</select><button class="d" ${tik("saUrun", u.id)}>Aç</button>${soz === "Yerine kondu" || soz === "Fişten eklendi" ? `<button class="d" ${tik("saEsyaSil", u.id)}>Sil</button>` : ""}</div></div>`).join("")}` : ""}
    ${l.map((x, i) => (x.u ? "" : rafHtml(x, i))).join("")}
    ${f?.hata && l.length ? `<p class="sa-soluk">${f.hata} fotoğrafa bakamadım, onları yeniden at.</p>` : ""}</main>`;
}
export function fotoAc(kip) { if (!foto?.suruyor) foto = { kip, bitti: 0, toplam: 0, sonuc: [], hata: 0, suruyor: false }; saAc("foto", fotoSayfa); }
window.saFoto = async (el, kip) => {
  const l = [...(el.files || [])];
  el.value = "";
  if (!l.length || foto?.suruyor) return;
  if (l.length > 60) showToast("Bir seferde ilk 60 fotoğrafa bakıyorum.");
  foto = { kip, bitti: 0, toplam: Math.min(60, l.length), sonuc: [], hata: 0, suruyor: true };
  if (saAcik() === "foto") saCiz(); else saAc("foto", fotoSayfa);
  try { const r = await fotoAnla(l, kip, (b, t) => { foto.bitti = b; foto.toplam = t; if (saAcik() === "foto") saCiz(); satinCiz(); }); foto.sonuc = r.sonuc.filter((x, i, a) => !x.u || a.findIndex(y => y.u === x.u) === i); foto.hata = r.hata || (r.sonuc.length ? 0 : 1); } catch (x) { console.warn("Eşya fotoğrafı:", x?.message); showToast(hataSozu(x), { type: "error" }); }
  foto.suruyor = false;
  if (saAcik() === "foto") saCiz(); else if (foto.sonuc.length) showToast("Fotoğraflar bitti, evdekilere yerleştirdim.", { type: "success" });
  satinCiz();
};

// ---------- oda ----------
export function odaCiz(oda, l, n = 8, tikla = true) {
  const [duvar, yer] = ODA_RENK[oda] || ODA_RENK.Kiler;
  return `<div class="sa-oda" style="--d:${duvar};--y:${yer}">${l.slice(0, n).map(u => (tikla ? `<button ${tik("saUrun", u.id)} aria-label="${e(u.name)}">${esyaCiz(u)}</button>` : `<i>${esyaCiz(u)}</i>`)).join("")}</div>`;
}
function odaSayfa(oda) {
  const l = evdekiler().filter(u => odasi(u) === oda).sort((a, b) => degeri(b) - degeri(a));
  return `${bas(oda, `${l.length} eşya`)}<main class="ft-ic sa-ic">${l.length ? odaCiz(oda, l, 40) : ""}${l.map(u => `<button class="sa-kart" ${tik("saUrun", u.id)}>${kare(u, 58)}<span><b>${e(u.name)}</b><small>${e(kunye(u))}</small>${u.anlatim ? `<em>${e(u.anlatim)}</em>` : ""}</span></button>`).join("") || '<p class="sa-orta">Bu oda henüz boş.</p>'}<button class="d b tam" ${tik("saFotoAc", "ev")}>Fotoğraf at</button></main>`;
}

// ---------- eşya sayfası ----------
function kullanimHtml(u) {
  const k = kullanimi(u), v = u.kullanim || {};
  return `<h3 class="sa-h">Kullanım başına</h3><div class="sa-kutu">${k.basi ? `<div class="sa-buyuk">${k.basi < 10 ? k.basi.toLocaleString("tr-TR", { maximumFractionDigits: 1 }) : sayiYaz(k.basi)} TL</div><p>Yaklaşık ${sayiYaz(k.n)} kez kullanıldı, her kullanımda ucuzluyor.</p>` : `<p>${degeri(u) ? "Ne sıklıkta kullandığınızı bir kez seç, gerisini ben sayarım." : "Kaça alındığını aşağıya yaz, kullanımı ona böleyim."}</p>`}
    <div class="sa-cipler">${[["Her gün", 1, "gun"], ["Haftada 3", 3, "hafta"], ["Haftada 1", 1, "hafta"], ["Ayda 1", 1, "ay"]].map(([ad, kac, per]) => `<button class="${v.kac === kac && v.per === per ? "sec" : ""}" ${tik("saSiklik", u.id, kac, per)}>${ad}</button>`).join("")}<button ${tik("saKullandim", u.id)}>Bugün kullandım</button></div></div>`;
}
function bakimHtml(u) {
  return `<h3 class="sa-h">Bakımı</h3><div class="sa-kutu sik">${(u.bakim || []).map((b, i) => { const g = bakimGunu(u, b), k = gunFark(g); return `<div class="sa-sat"><span>${e(b.ad)}<small class="${k <= 0 ? "kirmizi" : ""}">${k <= 0 ? "Vakti geldi" : gunAd(g)}, ${b.ay} ayda bir</small></span><span class="sa-mini"><button ${tik("saBakimSepet", u.id, i)} aria-label="Alışveriş listesine ekle">🛒</button><button ${tik("saBakimTamam", u.id, i)}>Yaptım</button><button ${tik("saBakimSil", u.id, i)} aria-label="Bakımı sil">✕</button></span></div>`; }).join("")}
    <div class="sa-girdi"><input id="saBAd" maxlength="50" placeholder="Filtre değişecek" /><input id="saBAy" class="dar" inputmode="numeric" placeholder="ay" aria-label="Kaç ayda bir" /><button class="d" ${tik("saBakimEkle", u.id)}>Ekle</button></div></div>`;
}
export function esyaSayfa(u) {
  const verildi = durak(u) === "verildi", m = (t) => mesgul.has(`${u.id}-${t}`), [duvar, yer] = ODA_RENK[odasi(u)], gar = u.garantiSon ? gunFark(u.garantiSon) : -1, ilan = u.ilan, bugunku = u.alim?.fiyat && alisGunu(u).slice(0, 7) >= TUFE_ILK ? bugununParasi(u.alim.fiyat, alisGunu(u).slice(0, 7)) : 0;
  return `${bas("", "", "")}<main class="ft-ic sa-ic"><div class="sa-sahne" style="--d:${duvar};--y:${yer}"><i>${esyaCiz(u)}</i></div>
    <h2>${e(u.name)}</h2><p class="sa-kunye">${e([kunye(u), odasi(u)].filter(Boolean).join(", "))}</p>${u.anlatim ? `<p class="sa-el">${e(u.anlatim)}</p>` : ""}
    ${verildi ? `<div class="sa-kutu"><p>${u.iadeGun ? `${gunAd(u.iadeGun)} iade edildi.` : "Artık evde değil."}</p><button class="d tam" ${tik("saEveAl", u.id)}>Yeniden evde</button></div>` : ""}
    ${!verildi && omruDolan().includes(u) ? `<div class="sa-kutu uyar"><b>Sıradaki</b><p>Bu tür eşya ortalama ${u.omur} yıl dayanır. Yerine geleni şimdiden izlersek bozulunca acele almazsın.</p><div class="sa-ikili"><button class="d" ${tik("saSiradaSus", u.id)}>Gerek yok</button><button class="d b" ${tik("saSirada", u.id)}>İzle</button></div></div>` : ""}
    ${kullanimHtml(u)}${bakimHtml(u)}
    <h3 class="sa-h">Kılavuza sor</h3><div class="sa-kutu"><div class="sa-girdi"><input id="saKSoru" maxlength="200" placeholder="Kırmızı ışık neden yanıyor?" /><button class="d b" ${m("kilavuz") ? "disabled" : ""} ${tik("saKilavuz", u.id)}>${m("kilavuz") ? "Bakıyorum" : "Sor"}</button></div>${(u.kilavuz || []).map((k, i) => `<details class="sa-cevap" ${i ? "" : "open"}><summary>${e(k.s)}</summary><p>${e(k.c)}</p>${(k.k || []).map(x => `<a href="${e(x.url)}" target="_blank" rel="noopener noreferrer">${e(x.ad)}</a>`).join(" ")}</details>`).join("")}</div>
    <h3 class="sa-h">Kaydı</h3><div class="sa-kutu sik">${[["name", "Adı", 90], ["marka", "Marka", 40], ["model", "Model", 40], ["seri", "Seri no", 40]].map(([k, a, n]) => `<label class="sa-sat"><span>${a}</span><input maxlength="${n}" value="${e(u[k] || "")}" placeholder="yazılmadı" onchange="${girdi("saEsyaYaz", u.id, k)}" /></label>`).join("")}
      <label class="sa-sat"><span>Oda</span><select onchange="${girdi("saOda", u.id)}">${ODALAR.map(([o]) => `<option ${o === odasi(u) ? "selected" : ""}>${o}</option>`).join("")}</select></label>
      <label class="sa-sat"><span>Alındığı gün</span><input type="date" max="${todayISO()}" value="${e(alisGunu(u))}" onchange="${girdi("saEsyaYaz", u.id, "gun")}" /></label>
      <label class="sa-sat"><span>Ödenen${u.deger && !u.alim?.fiyat ? `<small>Yenisi yaklaşık ${tl(u.deger)}, tahmin</small>` : bugunku && bugunku > u.alim.fiyat * 1.03 ? `<small>Bugünün parasıyla ${tl(bugunku)}</small>` : ""}</span><input inputmode="decimal" value="${u.alim?.fiyat ? sayiYaz(u.alim.fiyat) : ""}" placeholder="yazılmadı" onchange="${girdi("saEsyaYaz", u.id, "fiyat")}" /></label>
      <label class="sa-sat"><span>Mağaza${u.fis?.no ? `<small>Fiş no ${e(u.fis.no)}</small>` : ""}</span><input maxlength="40" value="${e(u.alim?.magaza || "")}" placeholder="yazılmadı" onchange="${girdi("saEsyaYaz", u.id, "magaza")}" /></label>
      ${u.garantiSon ? satir("Garanti", gar < 0 ? `${gunAd(u.garantiSon, true)} günü bitti` : `${gunAd(u.garantiSon, true)}`) : ""}</div>
    ${gar >= 0 && gar <= 30 && !u.garantiSus ? `<div class="sa-kutu uyar"><b>Garantisi ${gar ? `${gar} gün sonra` : "bugün"} bitiyor</b><p>Bütün işlevlerini bir kez dene. Sorun varsa bitmeden servise yazılı bildir.</p><button class="d tam" ${tik("saGarantiTamam", u.id)}>Baktım, sağlam</button></div>` : ""}
    ${olcuHtml(u)}
    <h3 class="sa-h">Satmak istersen</h3><div class="sa-kutu">${ilan ? `${ilan.ust ? `<div class="sa-buyuk">${sayiYaz(ilan.en)} ile ${tl(ilan.ust)}</div><p>İnternetteki ikinci el yazılarından, ${gunAd(ilan.g)}.</p>` : "<p>İkinci el fiyatını bulamadım, ilan hazır.</p>"}<b>${e(ilan.baslik)}</b><p class="sa-ilan">${e(ilan.metin)}</p><div class="sa-ikili"><button class="d" ${tik("saIlan", u.id)}>${m("ilan") ? "Yazıyorum" : "Yeniden yaz"}</button><button class="d b" ${tik("saIlanKopya", u.id)}>Kopyala</button></div>` : `<p>${yasi(u) && Number(u.omur) > 0 ? "Eskidikçe değeri düşer, ikinci el fiyatına bakıp ilanını yazarım." : "İkinci el fiyatına bakıp ilanını yazarım."}</p><button class="d tam" ${m("ilan") ? "disabled" : ""} ${tik("saIlan", u.id)}>${m("ilan") ? "Bakıyorum…" : "Fiyatına bak, ilanını yaz"}</button>`}</div>
    <div class="sa-ince">${verildi ? "" : `<button class="sa-bag" ${tik("saVerildi", u.id)}>Sattım ya da verdim</button>`}<button class="sa-bag" ${tik("saEsyaSil", u.id)}>Sil</button></div></main>`;
}
async function calis(u, tur, is) {
  const k = `${u.id}-${tur}`;
  if (mesgul.has(k)) return;
  mesgul.set(k, 1); saCiz();
  try { await is(); } catch (x) { console.warn("Eşya:", x?.message); showToast(hataSozu(x), { type: "error" }); }
  mesgul.delete(k); saCiz();
}

// ---------- sigorta listesi: tek dosya, telefondan çıkmadan hazırlanır ----------
export function listeDosyasi() {
  const l = evdekiler(), ode = l.reduce((t, u) => t + degeri(u), 0);
  return `<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><title>Ev eşyası listesi</title><style>body{font:14px/1.45 -apple-system,Arial,sans-serif;margin:28px;color:#111}h1{font-size:24px;margin:0}h2{font-size:17px;margin:22px 0 6px}table{width:100%;border-collapse:collapse}td,th{padding:6px 8px;border-bottom:1px solid #ccc;text-align:left;vertical-align:top}td:last-child,th:last-child{text-align:right;white-space:nowrap}</style><h1>Ev eşyası listesi</h1><p>${gunAd(todayISO(), true)}. ${l.length} eşya, toplam ${tl(ode)}. Yıldızlı tutarlar tahmindir.</p>${ODALAR.map(([o]) => { const x = l.filter(u => odasi(u) === o); return x.length ? `<h2>${o}</h2><table><tr><th>Eşya</th><th>Seri no</th><th>Alış</th><th>Tutar</th></tr>${x.map(u => `<tr><td>${e(u.name)}<br>${e([u.marka, u.model].filter(Boolean).join(" "))}</td><td>${e(u.seri || "")}</td><td>${e(alisGunu(u))}<br>${e(u.alim?.magaza || "")}</td><td>${u.alim?.fiyat ? tl(u.alim.fiyat) : u.deger ? `${tl(u.deger)}*` : ""}</td></tr>`).join("")}</table>` : ""; }).join("")}</html>`;
}
async function listeVer() {
  const f = new File([listeDosyasi()], `ev-esyasi-${todayISO()}.html`, { type: "text/html" });
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: "Ev eşyası listesi" }); return; } } catch (x) { if (x?.name === "AbortError") return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(f); a.download = f.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

saIs({
  saFotoAc: fotoAc, saOdaAc: (o) => saAc("oda", () => odaSayfa(o)), saListe: listeVer,
  saEsya: (id) => saAc("esya", () => { const u = urunBul(id); return u ? esyaSayfa(u) : bas("Silinmiş"); }),
  saRafIzle: (i) => { const x = foto?.sonuc[i], a = x?.aday[0]; if (!x || x.konan) return; const r = istekEkle({ ad: a?.ad || x.ad, url: a?.url, fiyat: a?.fiyat || x.fiyat, resim: a?.resim }); x.konan = r ? (r.eski ? "Vitrinde zaten var." : "Vitrine kondu.") : "Eklenemedi."; saCiz(); satinCiz(); },
  saRafAldim: (i) => { const x = foto?.sonuc[i]; if (!x || x.konan) return; const u = ekle({ name: x.ad, asama: "evde", simge: x.simge, renk: x.renk, anlatim: x.anlatim }); alindi(u, { fiyat: x.fiyat, magaza: x.magaza, yer: "magaza" }); x.konan = "Evdekilere girdi."; saCiz(); satinCiz(); },
  saOda: (id, o) => u_(id, u => { yaz(u, { oda: o }); saCiz(); satinCiz(); }),
  saEsyaYaz: (id, k, v) => u_(id, u => {
    if (k === "name") { if (kes(v)) yaz(u, { name: kes(v, 90) }); }
    else if (k === "fiyat") { const n = tutarOku(v); if (n === null) showToast("Tutarı okuyamadım.", { type: "error" }); else yaz(u, { alim: { ...(u.alim || {}), fiyat: n } }); }
    else if (k === "gun") { if (v <= todayISO()) yaz(u, { alim: { ...(u.alim || {}), gun: v, ...(u.alim?.teslim ? { teslim: v } : {}) } }); }
    else if (k === "magaza") yaz(u, { alim: { ...(u.alim || {}), magaza: kes(v, 40) } });
    else yaz(u, { [k]: kes(v, 40) });
    saCiz(); satinCiz();
  }),
  saSiklik: (id, kac, per) => u_(id, u => { const g = alisGunu(u); yaz(u, { kullanim: { n: u.kullanim?.kac ? kullanimi(u).n : Number(u.kullanim?.n) || 0, kac, per, bas: u.kullanim?.kac ? todayISO() : g || todayISO() } }); saCiz(); }),
  saKullandim: (id) => u_(id, u => { yaz(u, { kullanim: { ...(u.kullanim || {}), n: (Number(u.kullanim?.n) || 0) + 1 } }); saCiz(); }),
  saBakimTamam: (id, i) => u_(id, u => { yaz(u, { bakim: u.bakim.map((b, n) => (n === i ? { ...b, son: todayISO() } : b)) }); saCiz(); satinCiz(); showToast(`Yazdım, sırada ${gunAd(bakimGunu(u, u.bakim[i]))}.`, { type: "success" }); }),
  saBakimSil: (id, i) => u_(id, u => { const eski = u.bakim; yaz(u, { bakim: eski.filter((_, n) => n !== i) }); saCiz(); satinCiz(); showToast("Sildim.", { undoLabel: "Geri al", onUndo: () => { yaz(u, { bakim: eski }); saCiz(); satinCiz(); } }); }),
  saBakimSepet: (id, i) => u_(id, u => { alisveriseEkle([{ text: `${[u.marka, u.model].filter(Boolean).join(" ") || u.name}: ${u.bakim[i].ad}` }]); showToast("Alışveriş listesine ekledim.", { type: "success" }); }),
  saBakimEkle: (id) => u_(id, u => { const ad = kes(deger("saBAd"), 50), ay = Math.round(Number(deger("saBAy"))); if (!ad || !(ay > 0 && ay <= 60)) { showToast("Adını ve kaç ayda bir olduğunu yaz."); return; } yaz(u, { bakim: [...(u.bakim || []), { ad, ay, son: todayISO() }] }); saCiz(); satinCiz(); }),
  saKilavuz: (id) => u_(id, u => { const s = deger("saKSoru"); if (s) calis(u, "kilavuz", () => kilavuzSor(u, s)); }),
  saIlan: (id) => u_(id, u => { calis(u, "ilan", () => ilanYaz(u)); }),
  saIlanKopya: (id) => u_(id, async u => { try { await navigator.clipboard.writeText(`${u.ilan.baslik}\n\n${u.ilan.metin}`); showToast("Kopyalandı.", { type: "success" }); } catch { showToast("Kopyalanamadı."); } }),
  saSirada: (id) => u_(id, u => { const r = istekEkle({ ad: u.name, ihtiyac: `${u.name}, eskisinin yerine` }); if (r) yaz(r.u, { yerine: u.id, simge: u.simge || simgeTahmin(u.name) }); satinCiz(); if (r) urunAc(r.u.id); }),
  saSiradaSus: (id) => u_(id, u => { yaz(u, { siradakiSus: true }); saCiz(); satinCiz(); }),
  saGarantiTamam: (id) => u_(id, u => { yaz(u, { garantiSus: true }); saCiz(); satinCiz(); }),
  saEveAl: (id) => u_(id, u => { yaz(u, { asama: "evde", iadeGun: "" }); saCiz(); satinCiz(); }),
  saVerildi: (id) => u_(id, u => { yaz(u, { asama: "verildi", verildiGun: todayISO() }); saGeri(); satinCiz(); showToast("Evden çıktı.", { undoLabel: "Geri al", onUndo: () => { yaz(u, { asama: "evde" }); satinCiz(); } }); }),
  saEsyaSil: (id) => u_(id, u => { yaz(u, { deleted: true }); if (saAcik() === "foto") saCiz(); else saGeri(); satinCiz(); showToast("Sildim.", { undoLabel: "Geri al", onUndo: () => { yaz(u, { deleted: false }); saCiz(); satinCiz(); } }); })
});
