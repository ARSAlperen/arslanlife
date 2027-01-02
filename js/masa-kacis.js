// Kaçış hikâyesi: iki telefonun farklı şey gördüğü 12 bölümlük ortak oyun. Bulmacalar tohumdan üretilir, iki telefonda aynıdır.
// Kayıtlar shared.oyun içinde: "masa-kac" { o, b: bölüm, r: adım, d: deneme, son: mesaj } ve "masa-km-<kişi>" { o, k: "b.r.d", v }.
import { D } from "./oyun-kap.js?v=9.92.1";
import { panelEkle } from "./panel.js?v=9.92.1";
import { BOLUMLER, tohum } from "./masa-kacis-bulmaca.js?v=9.92.1";

const AD = { alperen: "Alperen", zeynep: "Zeynep" }, KISI = ["alperen", "zeynep"];
const kayit = () => { const p = D.kayit("masa-kac"); return p?.o ? p : null; };
const anahtar = (p) => `${p.b}.${p.r}.${p.d}`;
const hamle = (kisi = D.ben()) => { const p = kayit(), x = D.kayit(`masa-km-${kisi}`); return p && x?.o === p.o && x.k === anahtar(p) ? x.v : undefined; };
const yaz = (ek) => { D.yaz("masa-kac", { ...D.kayit("masa-kac"), ...ek, t: D.bugun() }); D.ciz(); };

// Bu telefondaki yarım iş (yazılan tuşlar, boyanan kareler); adım değişince silinir.
let yerel = {}, yerelIz = "", silOnay = "";
function baglam(p) {
  const iz = `${p.o}:${anahtar(p)}:${D.ben()}`;
  if (iz !== yerelIz) { yerelIz = iz; yerel = {}; }
  const bolum = BOLUMLER[p.b], okuyan = KISI[(p.b + p.r) % 2], yapan = KISI[(p.b + p.r + 1) % 2];
  // Seçmeli bulmacada yanlıştan sonra soru yenilenir (deneyerek bulunmasın), diğerlerinde aynı kalır.
  const rnd = tohum(p.o, p.b, p.r, bolum.yenile ? p.d : 0);
  return {
    p, bolum, okuyan, yapan, q: bolum.kur(rnd, p.r, p), ben: D.ben(), okur: D.ben() === okuyan, yerel, hamle, es: D.esId(), AD,
    ciz: () => D.ciz(),
    gonder: (v) => { D.yaz(`masa-km-${D.ben()}`, { t: D.bugun(), o: p.o, k: anahtar(p), v }); D.ciz(); },
    gec: () => yaz({ r: p.r + 1, d: 0, son: "✅ Oldu!" }),
    yanlis: (mesaj) => { D.toast(mesaj); yaz({ d: p.d + 1, son: `❌ ${mesaj}` }); }
  };
}
const git = (b) => yaz({ b, r: 0, d: 0, son: "" });
export function kcYap(eylem, ...x) {
  const p = kayit();
  if (eylem === "basla") { D.yaz("masa-kac", { t: D.bugun(), o: Date.now(), b: 0, r: 0, d: 0, son: "" }); D.ciz(); return; }
  if (!p) return;
  // Geri alınamayan düğmeler iki dokunuş ister.
  if (["atla", "sifirla", "pas"].includes(eylem)) {
    if (silOnay !== eylem) { silOnay = eylem; D.ciz(); return; }
    silOnay = "";
    if (eylem === "atla") git(p.b + 1);
    else if (eylem === "pas") yaz({ r: p.r + 1, d: 0, son: "Adım geçildi." });
    else { D.yaz("masa-kac", { t: D.bugun(), o: 0, b: 0, r: 0, d: 0 }); D.ciz(); }
    return;
  }
  silOnay = "";
  if (eylem === "bolum") return git(x[0]);
  if (!BOLUMLER[p.b]) return;
  const c = baglam(p);
  if (p.r >= c.bolum.adim) return;
  c.bolum[eylem]?.(c, ...x);
}

const dugme = (eylem, yazi, x = "", ek = "dolu tam") => `<button class="kk-d ${ek}" onclick="kcYap('${eylem}'${x === "" ? "" : `,${x}`})">${silOnay === eylem ? "Emin misin? Bir daha dokun" : yazi}</button>`;
let sonAdim = "";
export function kcHtml() {
  const p = kayit(), geri = `<button class="kk-d tam" onclick="kkPanel('oy-masa')">‹ Masa gecesine dön</button>`;
  if (!p) return `<div class="ms"><p class="ms-metin">Yılbaşı gecesi Ra ile Luna zamanı çalıp saatin içine kaçtı. Siz de küçülüp peşlerinden giriyorsunuz.</p><p class="ms-metin">İki telefon farklı şey görür: ekranınızı eşinize göstermeyin, anlatın. ${BOLUMLER.length} bölüm, yaklaşık 2 saat. Kaldığınız yer saklanır.</p>${dugme("basla", "Saatin içine gir")}${geri}</div>`;
  const iz = `${p.o}:${p.b}:${p.r}`;
  if (iz !== sonAdim) { sonAdim = iz; silOnay = ""; if (typeof setTimeout === "function") setTimeout(() => document.querySelector("#kkPanel .kk-cek")?.scrollTo?.(0, 0), 0); }
  const b = BOLUMLER[p.b];
  if (!b) return `<div class="ms"><div class="ms-diploma">Gece yarısından önce çıktınız! Ra zamanı geri verdi, Luna hiçbir şey bilmiyormuş gibi yapıyor. 🎆</div>${dugme("basla", "Yeni bulmacalarla baştan")}${geri}</div>`;
  const bas = `<div class="ms-no">${b.dunya} · Bölüm ${p.b + 1}/${BOLUMLER.length}</div><p class="ms-metin"><b>${b.ad}</b></p>`;
  const alt = `<div class="ms-alt">${p.b > 0 ? dugme("bolum", "‹ Önceki", p.b - 1, "") : ""}${dugme("atla", "Bölümü atla ›", "", "")}${dugme("sifirla", "Baştan", "", "")}</div>${geri}`;
  if (p.r >= b.adim) return `<div class="ms"><div class="ms-kart">${bas}<p class="ms-metin">${b.bitis}</p>${dugme("bolum", p.b + 1 < BOLUMLER.length ? `Sıradaki: ${BOLUMLER[p.b + 1].ad} ›` : "Çıkışa! ›", p.b + 1)}</div>${alt}</div>`;
  const c = baglam(p);
  return `<div class="ms"><div class="ms-kart">${bas}<div class="ms-bekle">Adım ${p.r + 1}/${b.adim}${p.son ? ` · ${D.kod(p.son)}` : ""}</div>${p.r === 0 ? `<p class="ms-metin">${b.hikaye}</p>` : ""}${b.html(c)}${p.d >= 2 ? `<div class="ms-gorev">💡 ${b.ipucu(c)}</div>${dugme("pas", "Bu adımı geç", "", "tam")}` : ""}</div>${alt}</div>`;
}
panelEkle("oy-kacis", () => ({ ad: "⏳ Kaçış hikâyesi", ic: kcHtml() }), { ortak: true });
