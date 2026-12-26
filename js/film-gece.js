// Karar gecesi ve sonrası: üç dokunuş, iki telefonda gizli seçim, perde; film bitince birlikte açılan puanlar.
// Ortak kayıtlar shared.filmOrtak içinde: tur "secim" { filmler: [5], kisi: { alperen: { oy: [1,0,…], bitti } } } ve tur "seans" { film, kim, kisi: { alperen: { puan, soz, savunma } } }.
import { eseBildir } from "./jarvis-beyin.js?v=9.1.4";
import { platformSimgeler, state, escapeHtml, todayISO, showToast, IS, filmIs, tik, cagir, filmCiz, anahtar, filmAyar, kaydet, ben, es, adi, filmler, esFilmler, sureYaz, saatYaz, gunYaz, puanSayi, yildizlar, disPuan, afisRenk, afisIc, bizimPlatform, ozFilm, filmBul, ortaklar, ortakBul, ortakYaz, benimYaz, yeniId, ortakUyum, uyum, benimZevk, nedenSize, ayniFilm, filmTur, seanslar, izlemeYaz } from "./film-veri.js?v=9.1.4";
import { HAVA, VAKIT, vakteUyar, havayaUyar, aiSor, turdenGetir, havuzL } from "./film-oneri.js?v=9.1.4";
import { tamAc, tamCiz, tamKapat, tamBaslik, tamSonra, tamAd } from "./film-tam.js?v=9.1.4";
import { yildizSec } from "./film.js?v=9.1.4";
import { surukle } from "./film-deste.js?v=9.1.4";
import { kedi } from "./ev-cizim.js?v=9.1.4";

const rozet = (kim) => `<i class="fv-kisi ${kim}">${adi(kim)[0]}</i>`;
const kediResim = (poz, boy = 86) => `<svg viewBox="-70 -110 140 114" width="${boy * 1.2}" height="${boy}" aria-hidden="true">${kedi(poz, 0, 0, 100)}</svg>`;

// ---------- 3.1 üç dokunuş ----------
let sec = { ne: "hepsi", vakit: "120", hava: "sen", kim: "ikimiz" }, araniyor = false;
const NE = { hepsi: ["🍿", "Fark etmez"], movie: ["🎬", "Film"], tv: ["📺", "Dizi"] };
const KIM = { ikimiz: ["💞", "İkimiz"], ben: ["🙋", "Yalnız ben"], jarvis: ["🎩", "JARVIS"] };
const soru = (ad, alan, l) => `<h3>${ad}</h3><div class="ft-secenek">${l.map(([k, ikon, yazi]) => `<button class="${sec[alan] === k ? "sec" : ""}" aria-pressed="${sec[alan] === k}" ${tik("geceSec", alan, k)}><span>${ikon}</span>${yazi}</button>`).join("")}</div>`;
const sorular = () => `${tamBaslik("Ne izlesek?", "Bu akşam")}<div class="ft-ic">${soru("Film mi, dizi mi?", "ne", Object.entries(NE).map(([k, v]) => [k, ...v]))}${soru("Ne kadar vaktiniz var?", "vakit", ["90", "120", "0"].map(k => [k, VAKIT[k][0], VAKIT[k][1]]))}${soru("Nasıl bir hava?", "hava", Object.entries(HAVA).map(([k, v]) => [k, v[0], v[1]]))}${soru("Kim seçiyor?", "kim", Object.entries(KIM).map(([k, v]) => [k, ...v]))}<button class="ft-sari" ${tik("geceGetir")} ${araniyor ? "disabled" : ""}>${araniyor ? "Seçiyorum…" : sec.kim === "jarvis" ? "Bir tane seç" : "Beş seçenek getir"}</button></div>`;

// Önce ikinizin listesi, eksik kalırsa zevkinize uyan yeniler.
async function besFilm() {
  const tur = sec.ne, uyar = (f) => (tur === "hepsi" || filmTur(f) === tur) && vakteUyar(f, Number(sec.vakit)) && havayaUyar(f, sec.hava), l = [], ekle = (x) => { if (x && !l.some(y => ayniFilm(y, x))) l.push(x); };
  const tek = sec.kim === "ben", puan = (f) => (tek ? uyum(f, benimZevk()) : ortakUyum(f)) + (bizimPlatform(f) ? 12 : 0) + (Math.random() * 14);
  const bekleyen = [...filmler().filter(f => f.status === "izleyecegim"), ...(tek ? [] : esFilmler().filter(f => f.status === "izleyecegim" && !filmBul(f)))].filter(uyar).map(f => [f, puan(f)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  bekleyen.slice(0, 4).forEach(ekle);
  havuzL().filter(uyar).map(f => [f, puan(f)]).sort((a, b) => b[1] - a[1]).slice(0, 5 - l.length).forEach(x => ekle(x[0]));
  if (l.length < 5) try { (await turdenGetir(HAVA[sec.hava][2], 8, Number(sec.vakit) ? `&with_runtime.lte=${VAKIT[sec.vakit][2]}` : "", tur === "tv" ? "tv" : "movie")).filter(uyar).slice(0, 5 - l.length).forEach(ekle); } catch {}
  if (l.length < 5 && state.config.geminiKey) try { (await aiSor(`Bu akşam ${tek ? "tek başına" : "iki kişi"} izlenecek ${tur === "tv" ? "dizi" : tur === "movie" ? "film" : "film ya da dizi"}. ${Number(sec.vakit) ? `En çok ${VAKIT[sec.vakit][2]} dakika.` : ""} ${HAVA[sec.hava][3] ? `Hava: ${HAVA[sec.hava][3]}.` : ""} ${tur === "tv" ? "Film olmasın." : tur === "movie" ? "Dizi olmasın." : ""}`, { adet: 6 })).yeni.filter(f => tur === "hepsi" || filmTur(f) === tur).slice(0, 5 - l.length).forEach(ekle); } catch (e) { console.warn("Beş film:", e?.message); }
  bekleyen.slice(4).slice(0, 5 - l.length).forEach(ekle);
  return l.slice(0, 5);
}
async function getir() {
  if (araniyor) return;
  araniyor = true; tamCiz();
  let l = [];
  try { l = await besFilm(); } finally { araniyor = false; }
  if (tamAd() !== "gece") return;
  if (!l.length) { tamCiz(); showToast("Buna uyan bir şey bulamadım. Süreyi ya da havayı değiştirir misin?", { type: "info" }); return; }
  const id = `sc-${yeniId()}`, kayit = { id, tur: "secim", kuran: ben(), gun: todayISO(), hava: sec.hava, kim: sec.kim, filmler: l.map(ozFilm), kisi: {} };
  if (sec.kim === "jarvis") {
    const f = [...l].sort((a, b) => ortakUyum(b) - ortakUyum(a))[0];
    perdeAc({ ...kayit, filmler: [ozFilm(f)], tek: true });
    return;
  }
  if (sec.kim === "ben") { yerel = kayit; oylama(kayit); return; }
  secimler().forEach(s => Object.assign(s, { deleted: true, updatedAt: Date.now() }));
  ortakYaz(kayit);
  eseBildir("💞 Bu akşam ne izlesek?", `${adi(ben())} beş seçenek ayırdı. Seçimin gizli, ikiniz de bitirince perde açılır.`, { git: "film&tab=secim" });
  oylama(kayit);
}

// ---------- 3.2 gizli seçim ----------
let yerel = null; // yalnız benim seçimim buluta yazılmaz
const secimler = () => ortaklar("secim").filter(s => Date.now() - s.updatedAt < 18 * 3600000);
export const acikSecim = () => secimler().sort((a, b) => b.updatedAt - a.updatedAt)[0] || null;
const benimki = (s) => s.kisi?.[ben()] || {}, oylar = (s, kim = ben()) => s.kisi?.[kim]?.oy || [];
const bitirdi = (s, kim) => oylar(s, kim).length >= s.filmler.length;
const oku = (id) => (yerel?.id === id ? yerel : ortakBul(id));
function oylama(s) {
  const id = s.id;
  tamAc("oy", () => {
    const o = oku(id);
    if (!o) return `${tamBaslik("Seçim kapandı")}<div class="ft-ic orta"><p>Yeni bir seçim başlatılmış.</p><button class="ft-sari" ${tik("gece")}>Yeniden başla</button></div>`;
    const n = oylar(o).length, f = o.filmler[n], tek = o === yerel;
    if (!f) return bekle(o);
    const e = tek ? "" : bitirdi(o, es()) ? `${adi(es())} seçti, seni bekliyor` : oylar(o, es()).length ? `${adi(es())} de seçiyor, ${oylar(o, es()).length + 1}. seçenekte` : `${adi(es())} henüz başlamadı`;
    return `${tamBaslik(`${n + 1}. seçenek`, tek ? "Yalnız sen seçiyorsun" : "Oylar gizli", `<span class="ft-nokta">${o.filmler.map((_, i) => `<i class="${i < n ? "dolu" : ""}"></i>`).join("")}</span>`)}
      <div class="ft-ic"><div class="ft-deste">${o.filmler[n + 1] ? `<div class="ft-kart arka" style="background:${afisRenk(o.filmler[n + 1].title)}"></div>` : ""}<div class="ft-kart" id="ftKart" style="background:${afisRenk(f.title)}">${afisIc(f, "w500")}<strong class="ev">İSTERİM</strong><strong class="ha">GEÇ</strong></div></div>
      <div class="ft-alt"><b>${escapeHtml(f.title)}</b><p>${[f.year, filmTur(f) === "tv" ? "Dizi" : "Film", f.runtime ? sureYaz(f.runtime) : ""].filter(Boolean).map(escapeHtml).join(" · ")}</p><p class="puan">${escapeHtml(disPuan(f))}</p>${platformSimgeler(f, "orta")}</div>
      <div class="fv-ikili"><button ${tik("oy", 0)}>‹ Bu akşam değil</button><button class="dolu" ${tik("oy", 1)}>İsterim ›</button></div>
      <button class="fv-genis" ${tik("fragmanAc", anahtar(f))}>▶ Fragmanına bak</button>${e ? `<p class="ft-es">${rozet(es())} ${e}</p>` : ""}</div>`;
  });
  tamSonra(() => surukle(document.getElementById("ftKart"), { sag: () => oyVer(1), sol: () => oyVer(0) }));
}
function oyVer(v) {
  const s = tamAd() === "oy" && (yerel || acikSecim());
  if (!s || bitirdi(s, ben())) return;
  const oy = [...oylar(s), v];
  if (s === yerel) yerel.kisi = { [ben()]: { oy } }; else benimYaz(s, { oy });
  if (oy.length < s.filmler.length) { tamCiz(); return; }
  if (s === yerel) { perdeAc(yerel); return; }
  eseBildir(bitirdi(s, es()) ? "🎭 Perde açılıyor" : `💞 ${adi(ben())} seçimini yaptı`, bitirdi(s, es()) ? "İkiniz de seçtiniz, sonuca bak." : "Sıra sende. Beş seçenek, beş kaydırma.", { git: "film&tab=secim" });
  if (bitirdi(s, es())) perdeAc(s); else tamCiz();
}
const bekle = (s) => (bitirdi(s, es()) ? `${tamBaslik("Hazır")}<div class="ft-ic orta"><button class="ft-sari" ${tik("perde", s.id)}>Perdeyi aç</button></div>` : `${tamBaslik("Perde kapalı", "Senin seçimin tamam")}<div class="ft-ic orta"><div class="ft-kedi">${kediResim("luna-otur", 110)}${kediResim("ra-otur", 110)}</div><h2>${adi(es())} seçince perde açılacak</h2><p>${oylar(s, es()).length ? `${oylar(s, es()).length} seçeneğe baktı.` : "Haber gitti, henüz başlamadı."} Bu ekranı kapatabilirsin.</p><button class="fv-genis" ${tik("perdeTek", s.id)}>Beklemeden benim seçimimle aç</button></div>`);

// ---------- 3.3 perde ----------
export function kazanan(s, tekBasina = false) {
  const a = oylar(s, ben()), b = oylar(s, es()), tek = s.tek || s.kim === "ben" || tekBasina, uy = (f) => (s.kim === "ben" ? uyum(f, benimZevk()) : ortakUyum(f)), sirala = (l) => l.sort((x, y) => uy(y.f) - uy(x.f))[0];
  const l = s.filmler.map((f, i) => ({ f, i, a: a[i] || 0, b: b[i] || 0 })), ikisi = l.filter(x => x.a && x.b), biri = l.filter(x => (tek ? x.a : x.a || x.b));
  if (s.tek) return { f: l[0].f, tur: "jarvis" };
  if (!tek && ikisi.length) return { f: sirala(ikisi).f, tur: "ikiniz" };
  if (biri.length) return { f: sirala(biri).f, tur: tek ? "tek" : "uzlasma" };
  return { f: null, tur: "yok" };
}
let perdeSaat = 0;
function perdeAc(s, tekBasina = false) {
  const k = kazanan(s, tekBasina), BAS = { ikiniz: "İkiniz de istediniz!", uzlasma: "Uzlaşma", tek: "Senin seçimin", jarvis: "JARVIS bunu seçti", yok: "Bu sefer olmadı" }, tekMi = s.tek || s.kim === "ben";
  if (!tekMi && !tekBasina && !filmAyar().gordum.includes(s.id)) { filmAyar().gordum = [s.id, ...filmAyar().gordum].slice(0, 200); kaydet(); }
  clearTimeout(perdeSaat);
  tamAc("perde", () => `<div class="ft-perde" aria-hidden="true"><i></i><i></i></div>${k.tur === "ikiniz" ? `<div class="ft-konfeti" aria-hidden="true">${Array.from({ length: 44 }, (_, i) => `<i style="left:${(i * 73) % 100}%;animation-delay:${(i % 11) * 0.12 + 1.2}s;background:${["#f5b84b", "#ff5fa2", "#5ad1ff", "#7cf08a", "#fff"][i % 5]}"></i>`).join("")}</div>` : ""}
    <button class="ft-x" aria-label="Kapat" ${tik("tamKapat")}>✕</button><div class="ft-ic orta sahne"><h1>${BAS[k.tur]}</h1>${k.f ? `<button class="ft-kazanan" style="background:${afisRenk(k.f.title)}" ${tik("detay", anahtar(k.f))}>${afisIc(k.f, "w500")}</button><h2>${escapeHtml(k.f.title)}</h2>
    <p>${[filmTur(k.f) === "tv" ? "Dizi" : "Film", k.f.runtime ? `${sureYaz(k.f.runtime)}, ${saatYaz(Date.now() + k.f.runtime * 60000)} gibi biter` : ""].filter(Boolean).map(escapeHtml).join(" · ")}</p><p class="puan">${escapeHtml(disPuan(k.f))}</p>${platformSimgeler(k.f, "orta")}
    ${k.tur === "uzlasma" ? "<p>Ortak bir isteğiniz çıkmadı. Birinizin istediği, ikinizin zevkine en yakın olanı bu.</p>" : k.tur === "jarvis" ? `<p>${escapeHtml(nedenSize(k.f) || "Listenizde, sürenize uyuyor.")}</p>` : ""}
    <div class="fv-ikili"><button class="dolu" ${tik("basla", anahtar(k.f), s.kim !== "ben")}>Başlıyoruz</button><button ${tik("hafta", anahtar(k.f))}>Cumartesiye yaz</button></div>` : `<p>Beş seçeneğin hiçbirini istemediniz.</p>`}
    ${tekMi || tekBasina ? "" : `<div class="ft-oylar"><small>Oylar açıldı</small><div>${s.filmler.map((f, i) => `<button ${tik("detay", anahtar(f))}><span style="background:${afisRenk(f.title)}">${afisIc(f, "w154")}</span><em>${oylar(s, ben())[i] ? rozet(ben()) : ""}${oylar(s, es())[i] ? rozet(es()) : ""}</em></button>`).join("")}</div></div>`}
    <button class="fv-genis" ${tik("gece")}>Beş yeni seçenek getir</button></div>`);
}

// ---------- 4.1 puanlar birlikte açılır ----------
const puanliMi = (s, kim) => Number(s.kisi?.[kim]?.puan) > 0, puanBeklenen = (s) => s.bitti && (!s.bolum || s.son) && !s.yarimDk && s.kim?.includes(ben()) && Date.now() - s.bitti < 4 * 86400000;
const puanBekleyen = () => seanslar().filter(s => puanBeklenen(s) && !puanliMi(s, ben()) && !s.kisi?.[ben()]?.gec);
const acilacak = () => seanslar().filter(s => puanBeklenen(s) && s.kim.length > 1 && puanliMi(s, ben()) && puanliMi(s, es()) && !filmAyar().gordum.includes(s.id));
let taslak = { id: "", puan: 0 };
function puanAc(id) {
  const s0 = ortakBul(id);
  if (!s0) return;
  if (taslak.id !== id) taslak = { id, puan: Number(s0.kisi?.[ben()]?.puan) || 0 };
  tamAc("puan", () => {
    const s = ortakBul(id);
    if (!s) return "";
    const f = s.film, a = s.kisi?.[ben()] || {}, b = s.kisi?.[es()] || {}, iki = s.kim.length > 1, bas = `<div class="ft-puanfilm"><span style="background:${afisRenk(f.title)}">${afisIc(f)}</span><h2>${escapeHtml(f.title)}</h2><p>${s.gun === todayISO() ? "Bugün" : gunYaz(s.gun)} ${iki ? "izlediniz" : "izledin"}</p></div>`;
    if (!puanliMi(s, ben())) return `${tamBaslik("Nasıldı?", iki ? `${adi(es())} ${puanliMi(s, es()) ? "puanını verdi, seninkini bekliyor" : "kendi puanını ayrı veriyor"}` : "")}<div class="ft-ic orta">${bas}${yildizSec(taslak.puan, n => cagir("puanTaslak", n))}<p class="soluk">Aynı yıldıza bir daha dokunursan yarım iner.</p><input id="ftSoz" maxlength="90" placeholder="Bir cümle, istersen" value="${escapeHtml(a.soz || "")}" /><button class="ft-sari" ${tik("puanVer", s.id)} ${taslak.puan ? "" : "disabled"}>${iki ? "Zarfa koy" : "Kaydet"}</button><button class="fv-genis" ${tik("puanGec", s.id)}>Şimdi değil</button></div>`;
    if (!iki) return `${tamBaslik("Puanın")}<div class="ft-ic orta">${bas}${yildizlar(a.puan)}<button class="ft-sari" ${tik("tamKapat")}>Tamam</button></div>`;
    if (!puanliMi(s, es())) return `${tamBaslik("Zarf kapandı")}<div class="ft-ic orta">${bas}<div class="ft-kedi">${kediResim("luna-bakan", 100)}</div><p>${adi(es())} de puanını verince ikisi birden açılacak.</p><button class="ft-sari" ${tik("tamKapat")}>Tamam</button></div>`;
    const fark = Math.abs(a.puan - b.puan), kavga = fark >= 2, kutu = (kim, x) => `<div class="${kim}">${rozet(kim)}${yildizlar(x.puan)}${x.soz ? `<q>${escapeHtml(x.soz)}</q>` : ""}${x.savunma ? `<small>Savunması: ${escapeHtml(x.savunma)}</small>` : ""}</div>`;
    return `${tamBaslik("Puanlar açıldı")}<div class="ft-ic orta">${bas}<div class="ft-ikipuan">${kutu("alperen", s.kisi.alperen)}${kutu("zeynep", s.kisi.zeynep)}</div>
      <div class="ft-hukum ${kavga ? "kavga" : ""}"><b>${kavga ? `${puanSayi(fark)} yıldız fark!${enBuyukMu(s, fark) ? " Yılın kavgası" : ""}` : fark === 0 ? "Aynı puan!" : fark <= 0.5 ? "Neredeyse aynı fikir" : "Yakın düşündünüz"}</b><small>${kavga ? "İkinizin de bir cümle savunma hakkı var." : `Ortak puanınız ${puanSayi(((a.puan + b.puan) / 2).toFixed(1).replace(/\.0$/, ""))}`}</small></div>
      ${kavga && !a.savunma ? `<input id="ftSavun" maxlength="120" placeholder="Savunman tek cümle" /><button class="fv-genis" ${tik("savun", s.id)}>⚖️ Savunmamı yaz</button>` : ""}
      ${elestirmen(s, a.puan, b.puan)}<button class="ft-sari" ${tik("puanGordum", s.id)}>Deftere koy</button></div>`;
  });
}
const enBuyukMu = (s, fark) => seanslar().filter(x => x.id !== s.id && x.gun?.slice(0, 4) === s.gun.slice(0, 4) && puanliMi(x, "alperen") && puanliMi(x, "zeynep")).every(x => Math.abs(x.kisi.alperen.puan - x.kisi.zeynep.puan) < fark);
// Kedi eleştirmen: sözler hazırdır, filme göre hep aynısı çıkar.
const SOZ = {
  kavga: ["Biriniz film izlemiş, biriniz mama kabını düşünmüş.", "Aynı koltuk, iki ayrı film. Ben ortada uyudum.", "Bu kavga üç mama eder. Kararı ben veririm: ikiniz de haksızsınız.", "Kumandayı bana verseydiniz bunlar olmazdı."],
  iyi: ["Kuyruğumu iki kez oynattım. Bu benim ayakta alkışım.", "Uyanık kaldım. Bundan büyük övgü bilmem.", "Güzeldi. Yine de kuş yoktu, not düştüm.", "Ekranın önünden geçmedim, saygımdan."],
  orta: ["Yarısında uyudum, öteki yarısı rüyama uydu.", "Fena değil. Battaniye filmden iyiydi.", "Beş pati üzerinden üç. Birini kendime sakladım.", "Bir daha izlenirse kucak isterim."],
  kotu: ["Kum kabımda daha çok heyecan var.", "Işık güzel yanıp söndü. O kadar.", "Bunu izleyeceğinize beni izleseydiniz.", "Jeneriği en güzel yeriydi, bitmişti çünkü."]
};
function elestirmen(s, a, b) {
  const ort = (a + b) / 2, tur = Math.abs(a - b) >= 2 ? "kavga" : ort >= 4 ? "iyi" : ort >= 2.5 ? "orta" : "kotu", n = [...s.id].reduce((t, c) => t + c.charCodeAt(0), 0), kim = n % 2 ? "ra" : "luna";
  return `<div class="ft-elestiri">${kediResim(`${kim}-otur`, 78)}<div><b>Eleştirmen ${kim === "ra" ? "Ra" : "Luna"}</b><p>“${SOZ[tur][n % 4]}”</p></div></div>`;
}

// ---------- ana sayfadaki haber kartları ----------
function geceKart() {
  const s = acikSecim(), l = [], satir = (ikon, ad, alt, is) => `<button class="fv-satirdugme haber" onclick="${is}"><span>${ikon}</span><div><b>${ad}</b><small>${alt}</small></div><em>›</em></button>`;
  if (s && !filmAyar().gordum.includes(s.id)) {
    const a = bitirdi(s, ben()), b = bitirdi(s, es());
    l.push(a && b ? satir("🎭", "Perde hazır", "İkiniz de seçtiniz, sonucu açın.", cagir("perde", s.id)) : a ? satir("🤫", "Seçimin zarfta", `${adi(es())} seçince perde açılacak.`, cagir("secimAc")) : satir("💞", b ? `${adi(es())} seçti, sıra sende` : "Gizli seçim başladı", "Beş seçenek, beş kaydırma.", cagir("secimAc")));
  }
  acilacak().slice(0, 2).forEach(x => l.push(satir("✉️", "Puanlar açılıyor", escapeHtml(x.film.title), cagir("puanAc", x.id))));
  puanBekleyen().slice(0, 2).forEach(x => l.push(satir("⭐", `${escapeHtml(x.film.title)} nasıldı?`, x.kim.length > 1 && puanliMi(x, es()) ? `${adi(es())} puanını verdi, seninkini bekliyor.` : "Puanını ver.", cagir("puanAc", x.id))));
  return l.join("");
}
// Buluttan yeni kayıt gelince: bekleyen ekranda ikinci oy ya da puan geldiyse kendiliğinden açılır.
export function geceIsle() {
  if (tamAd() === "oy" && !yerel) { const s = acikSecim(); if (s && bitirdi(s, ben()) && bitirdi(s, es())) perdeAc(s); else if (s && document.activeElement?.tagName !== "INPUT") tamCiz(); }
  else if (tamAd() === "puan" && document.activeElement?.tagName !== "INPUT" && taslak.id && puanliMi(ortakBul(taslak.id) || {}, ben())) tamCiz();
}
filmIs({
  gece: () => { yerel = null; araniyor = false; tamAc("gece", sorular); }, geceSec: (alan, k) => { sec = { ...sec, [alan]: String(k) }; tamCiz(); }, geceGetir: getir, geceKart,
  secimAc: () => { yerel = null; const s = acikSecim(); if (!s) { IS.gece(); return; } if (bitirdi(s, ben()) && bitirdi(s, es())) perdeAc(s); else oylama(s); },
  oy: (v) => oyVer(v), perde: (id) => { const s = oku(id); if (s) perdeAc(s); }, perdeTek: (id) => { const s = oku(id); if (s) perdeAc(s, true); },
  puanAc, puanTaslak: (n) => { taslak.puan = n; const v = document.getElementById("ftSoz")?.value || ""; tamCiz(); const i = document.getElementById("ftSoz"); if (i) i.value = v; },
  puanVer: (id) => {
    const s = ortakBul(id), soz = (document.getElementById("ftSoz")?.value || "").trim().slice(0, 90);
    if (!s || !taslak.puan) return;
    document.activeElement?.blur();
    benimYaz(s, { puan: taslak.puan, ...(soz ? { soz } : {}) });
    const f = filmBul(s.film);
    if (f) { f.myRate = taslak.puan; if (soz) { f.soz = soz; izlemeYaz(f, { t: s.gun }); } kaydet(); }
    if (s.kim.length > 1) eseBildir(puanliMi(s, es()) ? "✉️ Puanlar açıldı" : `⭐ ${adi(ben())} puanını verdi`, puanliMi(s, es()) ? `“${s.film.title}” için ikiniz ne dediniz, bak.` : `“${s.film.title}” sence kaç yıldız?`, { git: "film" });
    tamCiz(); filmCiz();
  },
  puanGec: (id) => { const s = ortakBul(id); if (s) benimYaz(s, { gec: true }); tamKapat(); filmCiz(); },
  puanGordum: (id) => { const p = filmAyar(); if (!p.gordum.includes(id)) p.gordum = [id, ...p.gordum].slice(0, 200); kaydet(); tamKapat(); filmCiz(); },
  savun: (id) => { const s = ortakBul(id), t = (document.getElementById("ftSavun")?.value || "").trim().slice(0, 120); if (!s || !t) return; document.activeElement?.blur(); benimYaz(s, { savunma: t }); eseBildir("⚖️ Savunma geldi", `${adi(ben())}: ${t}`, { git: "film" }); tamCiz(); },
  // Film sayfasından verilen puan, o filmin açık seansına da yazılır; zarf ondan haberdar olsun.
  puanIsle: (f) => { const s = puanBekleyen().find(x => ayniFilm(x.film, f)); if (s && f.myRate) benimYaz(s, { puan: f.myRate }); }
});
