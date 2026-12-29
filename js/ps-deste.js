// Oyunları kaydırarak tanıma destesi, "Bu akşam ne oynasak" ve karakter kartı.
// Deste: sağa = sevdim (4), aşağı = sevmedim (2), sola = oynamadım, yukarı = isterim. Yıldıza dokunmak tam puandır.
import { showToast } from "./ui.js?v=9.48.10";
import { surukle } from "./film-deste.js?v=9.48.10";
import { ps, kaydet, V, hepsi, oyunAl, kayitYaz, zevk, uyum, puanBenim, oynadiMi, ilgisiz, uygun, paketli, kapak, indirimde, tl, tarih, kalanGun, psBag, sureSoz, oyunKod } from "./ps-veri.js?v=9.48.10";
import { psAc, psTamCiz, psTamAd, psBas, tik, psIs, escapeHtml } from "./ps-tam.js?v=9.48.10";
import { durumYaz, oyunAc } from "./ps-oyun.js?v=9.48.10";
import { birlikte } from "./ps-plus.js?v=9.48.10";

// ---------- deste ----------
let suz = "benim", deste = [], geri = [], oturum = 0;
const puanli = (o) => o.kayit?.puan || ps().gec.includes(o.kod) || ps().ignored.some(x => oyunKod(x) === o.kod);
const SUZ = { benim: "Oynadıklarım", hepsi: "Tanınmış oyunlar", paket: "Pakettekiler" };
// Önce oynadıkları (son oynanan başta), sonra mağazada çok satanlar ve katalog. Seçim çeşitli türlerden gelir.
function doldur() {
  const l = hepsi().filter(o => !puanli(o) && uygun(o));
  if (suz === "benim") deste = l.filter(oynadiMi).sort((a, b) => String(b.psn?.son || "").localeCompare(String(a.psn?.son || "")) || (b.psn?.dk || 0) - (a.psn?.dk || 0));
  else {
    const s = new Map(V.deals.map((d, i) => [oyunKod(d.name), i])), aday = l.filter(o => !oynadiMi(o) && !o.durum && (suz === "paket" ? paketli(o) : o.kapak && (s.has(o.kod) || paketli(o))));
    const sirali = aday.sort((a, b) => (s.get(a.kod) ?? 400) - (s.get(b.kod) ?? 400) || uyum(b).p - uyum(a).p), turSay = {};
    // Aynı tür art arda dizilmesin.
    deste = sirali.map((o, i) => { const t = o.tur[0] || "?"; turSay[t] = (turSay[t] || 0) + 1; return [o, i + turSay[t] * 4]; }).sort((a, b) => a[1] - b[1]).map(([o]) => o);
  }
}
const ust = () => { while (deste.length && puanli(deste[0])) deste.shift(); return deste[0]; };
export function ogrendim() {
  const z = zevk(), l = Object.entries(z.tur).filter(([, x]) => x.n >= 3).sort((a, b) => b[1].ort - a[1].ort);
  if (z.elle < 8) return `${8 - z.elle} oyun daha puanla, zevkini anlatmaya başlayayım.`;
  return l.length < 2 ? `${z.elle} oyundan öğrendim.` : `${z.elle} oyundan öğrendim: en çok ${l[0][0]}, en az ${l.at(-1)[0]}.`;
}
function desteEkran() {
  const x = ust(), z = zevk(), bas = [10, 25, 50, 100, 150, 200, 300].find(b => b > z.elle) || z.elle + 100;
  return `${psBas("Oyunları puanla", `${z.elle} puan verdin${oturum ? `, şimdi ${oturum}` : ""}`, `<button class="ft-geri" ${tik("psDesteGeri")} ${geri.length ? "" : "disabled"} aria-label="Son kartı geri al">↩︎</button>`)}
    <div class="ft-ic ds pg-ds"><div class="ds-yol"><i style="width:${Math.min(100, Math.round(z.elle / bas * 100))}%"></i></div><p class="soluk">${escapeHtml(ogrendim())}</p>
    <div class="fv-cip">${Object.entries(SUZ).map(([k, ad]) => `<button class="${k === suz ? "sec" : ""}" ${tik("psDesteSuz", k)}>${ad}</button>`).join("")}</div>
    ${x ? `<div class="ft-deste">${deste[1] ? `<div class="ft-kart arka">${kapak(deste[1], 520)}</div>` : ""}<div class="ft-kart" id="psKart">${kapak(x, 520)}<strong class="ev">SEVDİM</strong><strong class="ha">${suz === "benim" ? "GEÇ" : "OYNAMADIM"}</strong><strong class="yu">${suz === "benim" ? "" : "İSTERİM"}</strong><strong class="as">SEVMEDİM</strong></div></div>
    <div class="ft-alt"><b>${escapeHtml(x.ad)}</b><p>${escapeHtml([x.yil, x.tur.slice(0, 2).join(", "), x.psn?.dk ? `${sureSoz(x.psn.dk)} oynadın` : ""].filter(Boolean).join(" · "))}</p></div>
    <div class="ds-yildiz" role="group" aria-label="Oynadım, puanım">${[1, 2, 3, 4, 5].map(n => `<button aria-label="${n} yıldız" ${tik("psDestePuan", n)}>★<small>${n}</small></button>`).join("")}</div>
    <div class="fv-ikili">${suz === "benim" ? `<button ${tik("psDesteYok")}>Hatırlamıyorum, geç</button>` : `<button ${tik("psDesteYok")}>Oynamadım</button><button ${tik("psDesteIster")}>📌 İsterim</button>`}</div>`
    : `<div class="fv-kart orta"><b>${V.hazir ? suz === "benim" ? "Oynadıklarının hepsi puanlı 🎉" : "Bu destenin kartları bitti" : "Kartlar geliyor…"}</b><p>${V.hazir ? "Yukarıdan başka bir deste seç." : ""}</p></div>`}</div>`;
}
function ilerle(x, is) { geri = [{ x, ...is }, ...geri].slice(0, 30); deste.shift(); if (deste.length < 4) doldur(); psTamCiz(); }
function puanla(n) { const x = ust(); if (!x) return; const eski = ps().kayit[x.kod] ? { ...ps().kayit[x.kod] } : null; kayitYaz(x, { puan: n }); oturum++; ilerle(x, { eski, puan: true }); }
function yok() { const x = ust(); if (!x) return; ps().gec = [...ps().gec, x.kod].slice(-900); kaydet(); ilerle(x, { gec: true }); }
function ister() { const x = ust(); if (!x) return; const eski = ps().kayit[x.kod] ? { ...ps().kayit[x.kod] } : null; kayitYaz(x, { durum: "birgun" }); ps().gec = [...ps().gec, x.kod].slice(-900); kaydet(); ilerle(x, { eski, gec: true }); }
psIs({
  psDeste: (k = "") => { suz = SUZ[k] ? k : hepsi().some(o => oynadiMi(o) && !puanli(o)) ? "benim" : "hepsi"; geri = []; oturum = 0; doldur(); psAc("deste", desteEkran, { sonra: () => { if (ust()) surukle(document.getElementById("psKart"), { sag: () => puanla(4), asagi: () => puanla(2), sol: yok, ...(suz === "benim" ? {} : { yukari: ister }) }); } }); },
  psDesteSuz: (k) => { suz = k; geri = []; doldur(); psTamCiz(); }, psDestePuan: puanla, psDesteYok: yok, psDesteIster: ister,
  psDesteGeri: () => { const s = geri.shift(), p = ps(); if (!s) return; if (s.puan) oturum = Math.max(0, oturum - 1); if (s.gec) p.gec = p.gec.filter(k => k !== s.x.kod); if (s.eski !== undefined) { if (s.eski) p.kayit[s.x.kod] = s.eski; else delete p.kayit[s.x.kod]; } kaydet(); deste.unshift(oyunAl(s.x.kod) || s.x); psTamCiz(); }
});

// ---------- 46, 47, 48: bu akşam ----------
const SORU = { vakit: [["kisa", "30 dakika"], ["orta", "1-2 saat"], ["uzun", "Bütün gece"]], kafa: [["yorgun", "Yorgunum"], ["hikaye", "Hikâye"], ["aksiyon", "Aksiyon"], ["zor", "Zorlansın"]], kim: [["tek", "Tek"], ["iki", "İkimiz"]] };
const SORU_AD = { vakit: "Ne kadar vaktin var?", kafa: "Kafan nasıl?", kim: "Kaç kişi?" };
const KAFA = { yorgun: ["Parti", "Rahat", "Bulmaca", "Platform", "Aile", "Simülasyon", "Yarış", "Spor"], hikaye: ["Macera", "RPG", "Gizem", "Korku"], aksiyon: ["Aksiyon", "Nişancı", "Dövüş", "Yarış"], zor: ["RPG", "Strateji", "Dövüş", "Bulmaca", "Korku"] };
let ak = { vakit: "orta", kafa: "yorgun", kim: "tek", kez: 0, gecilen: [], son: null };
export function aksamSec({ vakit, kafa, kim, gecilen = [] }) {
  const p = ps(), el = (o) => paketli(o) || ["satin", "plus"].includes(o.sahip) || o.durum === "oynuyor";
  const aday = hepsi().filter(o => el(o) && uygun(o) && !gecilen.includes(o.kod) && !ilgisiz(o) && o.durum !== "bitti" && !(o.cikis && kalanGun(o.cikis) > 0) && (kim === "tek" || o.yerel) && !(kim === "iki" && oynadiMi(o) && o.durum !== "oynuyor") && !(o.gidis && kalanGun(o.gidis) < 5 && o.durum !== "oynuyor"));
  return aday.map(o => {
    let n = uyum(o).p; const neden = [];
    if (o.tur.some(t => KAFA[kafa].includes(t))) { n += 22; }
    if (o.durum === "oynuyor") { n += kim === "tek" ? 26 : 10; neden.push(o.oyna?.not ? `Kaldığın yer: ${o.oyna.not}` : "Zaten başladın, kaldığın yerden sürer"); }
    if (["satin", "plus"].includes(o.sahip) && !oynadiMi(o)) { n += 10; neden.push("Rafında duruyor, hiç açmadın"); }
    if (vakit === "kisa") { if (o.saat > 25) n -= 18; if (o.saat > 0 && o.saat <= 10) { n += 10; neden.push(`Yaklaşık ${o.saat} saatlik, kısa oyun`); } }
    if (vakit === "uzun" && o.saat >= 12) n += 8;
    if (kafa === "yorgun" && o.zor >= 7) n -= 14;
    if (kafa === "zor" && o.zor >= 6) { n += 12; neden.push(`Platin zorluğu ${o.zor}/10`); }
    if (o.gidis && kalanGun(o.gidis) >= 0) { n += 6; neden.push(`${tarih(o.gidis)} günü paketten çıkıyor`); }
    n -= (p.aksam[o.kod] || 0) * 12;
    if (kim === "iki") neden.push("Aynı koltukta iki kişi oynanıyor");
    const u = uyum(o); if (u.p >= 60 && u.neden && u.neden !== o.soz) neden.push(u.neden); else if (o.soz) neden.push(o.soz.replace(/\.$/, ""));
    if (paketli(o) && !neden.some(x => /paket/.test(x))) neden.push("Paketinde var, ücret yok");
    return { o, n, neden: `${[...new Set(neden)].slice(0, 2).join(". ")}.` };
  }).sort((a, b) => b.n - a.n)[0] || null;
}
function aksamEkran() {
  const s = ak.son, karar = ak.kez >= 2;
  return `${psBas("Bu akşam ne oynasak?")}<div class="ft-ic pg">${Object.entries(SORU).map(([k, l]) => `<p class="soluk pg-soru">${SORU_AD[k]}</p><div class="fv-cip">${l.map(([v, ad]) => `<button class="${ak[k] === v ? "sec" : ""}" ${tik("psAksamSec", k, v)}>${ad}</button>`).join("")}</div>`).join("")}
    ${s ? `<div class="pg-cevap"><button class="pg-resim" ${tik("psOyun", s.o.kod, s.o.ad)} aria-label="${escapeHtml(s.o.ad)}">${kapak(s.o, 720)}</button><b>${karar ? "Karar verildi: " : ""}${escapeHtml(s.o.ad)}</b><p>${escapeHtml(s.neden)}</p>
      <div class="fv-ikili"><button class="dolu" ${tik("psAksamTamam")}>Bunu oynuyorum</button>${psBag(s.o, "PS App'te aç", "pg-dugme")}</div>${karar ? `<p class="soluk orta">Üçüncü seferde ben seçerim, pazarlık yok 🙂</p>` : `<button class="fv-genis" ${tik("psAksamBaska")}>Başka (${2 - ak.kez} hakkın var)</button>`}</div>`
    : `<div class="fv-kart orta"><b>${V.hazir ? "Buna uyan oyun bulamadım" : "Liste geliyor…"}</b><p>${V.hazir ? "Sorulardan birini değiştir." : ""}</p></div>`}</div>`;
}
const aksamBul = () => { ak.son = aksamSec(ak); };
psIs({
  psAksam: (kim = "") => { ak = { ...ak, kez: 0, gecilen: [], ...(kim ? { kim } : {}) }; aksamBul(); psAc("aksam", aksamEkran); },
  psAksamSec: (k, v) => { ak[k] = v; if (ak.kez < 2) ak.gecilen = []; aksamBul(); psTamCiz(); },
  psAksamBaska: () => { if (!ak.son || ak.kez >= 2) return; const p = ps(), k = ak.son.o.kod; p.aksam[k] = (p.aksam[k] || 0) + 1; Object.keys(p.aksam).slice(0, -120).forEach(x => delete p.aksam[x]); kaydet(); ak.gecilen.push(k); ak.kez++; aksamBul(); psTamCiz(); },
  psAksamTamam: () => { const o = oyunAl(ak.son.o.kod) || ak.son.o; delete ps().aksam[o.kod]; durumYaz(o, "oynuyor"); showToast(`İyi oyunlar! ${o.ad} “Oynuyorum”a geçti.`, { type: "success" }); oyunAc(o.kod, o.ad); }
});

// ---------- 85: birlikte ----------
function birlikteEkran() {
  const l = birlikte(30), once = hepsi().filter(o => o.yerel && oynadiMi(o)).sort((a, b) => puanBenim(b) - puanBenim(a)).slice(0, 6);
  return `${psBas("Birlikte", "Koltukta iki kişi, oynamadıklarınız")}<div class="ft-ic pg"><button class="fv-satirdugme haber" ${tik("psAksam", "iki")}><span>🎲</span><div><b>Bu akşam birini seç</b><small>İkiniz için tek cevap</small></div><em>›</em></button>
    ${l.map((o, i) => `<div class="fv-satir kutu"><div class="ac" role="button" ${tik("psOyun", o.kod, o.ad)}><span class="pg-kucuk">${kapak(o, 160)}</span><span><b>${escapeHtml(o.ad)}</b><small>${escapeHtml([paketli(o) ? "Paketinde" : ["satin", "plus"].includes(o.sahip) ? "Sende var" : indirimde(o) ? `${tl(o.f.fiyat)}, %${o.f.yuzde} indirimli` : "", o.saat > 0 ? `≈${o.saat} saat` : ""].filter(Boolean).join(" · "))}${o.soz ? `<br>${escapeHtml(o.soz)}` : ""}</small></span></div>${i < 3 ? `<em class="var">${["En uygunu", "İkinci", "Üçüncü"][i]}</em>` : ""}</div>`).join("") || `<div class="fv-kart orta"><b>Liste hazırlanıyor</b></div>`}
    ${once.length ? `<p class="soluk">Bunları zaten oynadın, o yüzden listede yok: ${once.map(o => escapeHtml(o.ad)).join(", ")}.</p>` : ""}</div>`;
}

// ---------- 102: karakter kartı ----------
const KARAKTER = { "RPG": ["Diyar Gezgini", "Yan görevi bitirmeden ana görevi hatırlamaz"], "Aksiyon": ["Ön Saf Savaşçısı", "Önce dalar, planı sonra yapar"], "Macera": ["Hikâye Avcısı", "Bir bölüm daha der, sabah olur"], "Nişancı": ["Keskin Göz", "Şarjörü her zaman bir kurşun kala doldurur"], "Korku": ["Karanlığın Misafiri", "Işıkları kapatır, sonra pişman olur"], "Yarış": ["Son Viraj Ustası", "Freni süs sanır"], "Spor": ["Uzatma Dakikası Kahramanı", "Maç bitmeden kumandayı bırakmaz"], "Strateji": ["Sessiz General", "Üç hamle sonrasını düşünür, çayı soğur"], "Bulmaca": ["Düğüm Çözücü", "İpucuna bakmaz, bakarsa söylemez"], "Platform": ["Boşluk Atlayıcı", "Son sıçrayışta nefesini tutar"], "Dövüş": ["Kombo Ustası", "Tuş sırasını rüyasında çalışır"], "Simülasyon": ["Küçük Dünyaların Mimarı", "Beş dakika bakıp çıkacaktı"], "Parti": ["Salonun Neşesi", "Kaybedince kurallar değişir"] };
function kartEkran() {
  const z = zevk(), l = Object.entries(z.tur).filter(([t]) => KARAKTER[t]).sort((a, b) => b[1].ort * Math.log(b[1].n + 2) - a[1].ort * Math.log(a[1].n + 2)), [ad, soz] = KARAKTER[l[0]?.[0]] || ["Yeni Oyuncu", "Hikâyesi daha yazılıyor"], en = hepsi().filter(o => puanBenim(o)).sort((a, b) => puanBenim(b) - puanBenim(a) || (b.psn?.dk || 0) - (a.psn?.dk || 0)).slice(0, 3), k = V.psn?.ozet, dk = (V.psn?.oyun || []).reduce((t, x) => t + (x.dk || 0), 0), ozellik = l.slice(0, 5), tavan = Math.max(1, ...ozellik.map(([, x]) => x.ort));
  return `${psBas("Karakterin")}<div class="ft-ic pg"><div class="pg-kart"><small>${k?.seviye ? `SEVİYE ${k.seviye}` : "OYUNCU KARTI"}</small><h2>${ad}</h2><p>${soz}</p>
    <div class="pg-resimler">${en.map(o => kapak(o, 300)).join("")}</div>
    ${ozellik.map(([t, x]) => `<div class="pg-ozellik"><span>${escapeHtml(t)}</span><u><i style="width:${Math.round(x.ort / tavan * 100)}%"></i></u></div>`).join("")}
    <div class="pg-sayi">${[[z.n, "oyun"], ...(dk ? [[Math.round(dk / 60).toLocaleString("tr-TR"), "saat"]] : []), ...(k?.kupa ? [[k.kupa[0], "platin"]] : [])].map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`).join("")}</div></div>
    <p class="soluk orta">Puanladıkça değişir. Ekran görüntüsünü alıp paylaşabilirsin.</p><button class="ft-sari" ${tik("psDeste")}>Oyun puanla</button></div>`;
}
psIs({ psBirlikte: () => psAc("birlikte", birlikteEkran), psKartim: () => psAc("kart", kartEkran) });
export { psTamAd };
