// JARVIS'in PlayStation bilgisi ve işleri: bir oyunu anlatma, akşama oyun seçme, durum, fiyat izleme, ayın oyunları.
import { V, ps, kaydet, hepsi, oyunBul, oyunYa, oyunKod, aylikDurum, plusEkle, alinirMi, indirimde, uyum, paketli, tl, tarih, kalanGun, sonGunu, yetisir, isPs5EnabledForProfile, kayitYaz, DURUM, oynadiMi } from "./ps-veri.js?v=9.48.10";
import { durumYaz, izle, bekle } from "./ps-oyun.js?v=9.48.10";
import { K, kupaOyunlari, platinli, yakinlar, yuzde, kalanKupa, kalanSaat, kupaAl, kupaYukle, adimlar, not, gruplar, sayac, avlar, buAksam, bitis } from "./ps-kupa-veri.js?v=9.48.10";
import { metinSuz } from "./suzgec.js?v=9.48.10";
import { sadeYazi } from "./ui.js?v=9.48.10";
import { aksamSec } from "./ps-deste.js?v=9.48.10";

const ara = (ad) => { const o = oyunBul(ad); if (o) return o; const k = oyunKod(ad); return (k.length > 3 && hepsi().filter(x => x.kod.startsWith(k) || x.kod.includes(` ${k}`)).sort((a, b) => Boolean(b.sahip) - Boolean(a.sahip) || a.kod.length - b.kod.length)[0]) || null; };
export function psSozu() {
  if (!isPs5EnabledForProfile() || !V.hazir) return "";
  const a = aylikDurum(), l = hepsi(), ad = (x) => x.map(o => o.ad).join(", "), oy = l.filter(o => o.durum === "oynuyor").slice(0, 3), git = l.filter(o => o.gidis && kalanGun(o.gidis) >= 0), fi = l.filter(o => o.takip && indirimde(o)).slice(0, 4), cik = l.filter(o => o.bekle && o.cikis && kalanGun(o.cikis) >= 0).slice(0, 5);
  return [
    "PS Plus Deluxe üyesi",
    a ? `bu ayın oyunları ${ad(a.l.map(x => x.o))}; ${a.kalan.length ? `${tarih(a.sonGun)} gününe kadar eklemeli, eklenmeyen: ${ad(a.kalan.map(x => x.o))}` : "hepsini ekledi"}` : "",
    V.plus.sonraki ? `gelecek ay: ${V.plus.sonraki.oyunlar.map(x => x.ad).join(", ")} (${tarih(V.plus.sonraki.bas)})` : V.plus.duyuru?.aylik ? `yeni ayın oyunları ${tarih(V.plus.duyuru.aylik)} akşamı açıklanır` : "",
    oy.length ? `şu an oynuyor: ${oy.map(o => `${o.ad}${o.oyna?.not ? ` (${o.oyna.not})` : ""}`).join(", ")}` : "",
    V.psn?.ozet?.kupa?.[0] ? `${V.psn.ozet.kupa[0]} platin kupası var${yakinlar()[0] ? `, en yakın platin ${yakinlar()[0].o.ad} (%${yuzde(yakinlar()[0])})` : ""}` : "",
    git.length ? `paketten çıkacak: ${git.slice(0, 6).map(o => `${o.ad} ${tarih(o.gidis)}`).join(", ")}` : "",
    fi.length ? `beklediği indirim: ${fi.map(o => `${o.ad} ${tl(o.f.fiyat)}`).join(", ")}` : "",
    cik.length ? `beklediği çıkış: ${cik.map(o => `${o.ad} ${tarih(o.cikis)}`).join(", ")}` : ""
  ].filter(Boolean).join("; ");
}
export function oyunSozu(ad) {
  const o = ara(ad);
  if (!o) return `🎮 ${ad} mağazada indirimde ya da pakette görünmüyor. Fiyatını izlememi istersen söyle.`;
  const a = alinirMi(o), u = uyum(o);
  return `🎮 ${oyunBul(ad) ? "" : "Bunu tam bulamadım, en yakını "}${o.ad}: ${[`${a.ad}. ${a.soz}`, indirimde(o) && a.k !== "alma" && !a.soz.includes("₺") ? `Şimdi ${tl(o.f.fiyat)}, normali ${tl(o.f.taban)}${o.f.bitis ? `, ${tarih(sonGunu(o.f.bitis))} son gün` : ""}.` : "", o.saat > 0 ? `Yaklaşık ${o.saat} saat sürüyor.` : "", o.gidis && !/çıkıyor|gidiyor/.test(a.soz) ? `${tarih(o.gidis)} günü paketten çıkıyor. ${yetisir(o)}.` : "", oynadiMi(o) ? "Bunu oynadın." : u.p >= 65 ? `${u.neden}.` : ""].filter(Boolean).join(" ")}`;
}
export function aksamSozu(a) {
  const s = aksamSec({ vakit: ["kisa", "orta", "uzun"].includes(a.vakit) ? a.vakit : "orta", kafa: ["yorgun", "hikaye", "aksiyon", "zor"].includes(a.kafa) ? a.kafa : "yorgun", kim: a.kim === "iki" ? "iki" : "tek" });
  return s ? `🎮 Bu akşam ${s.o.ad}. ${s.neden}` : "🎮 Rafında ve paketinde buna uyan oyun bulamadım.";
}
export function oyunDurumYaz(ad, d, puan, not) {
  // Yazarken yalnız adı tam tutan oyun seçilir: "Black Ops" sözü "Black Ops Cold War"ı değiştirmesin.
  const o = oyunYa(ad);
  if (d) durumYaz(o, d);
  if (puan) kayitYaz(o, { puan });
  if (not) { const p = ps(); let x = p.oynanan.find(y => oyunKod(y.ad) === o.kod && !y.durum); if (!x) { durumYaz(o, "oynuyor"); x = p.oynanan.find(y => oyunKod(y.ad) === o.kod && !y.durum); } x.not = not; kaydet(); }
  return `🎮 ${o.ad}${d ? `: ${DURUM[d]}` : ""}${puan ? `, ${puan} yıldız` : ""}${not ? `, kaldığın yer: ${not}` : ""}`;
}
export function oyunTakip(ad, hedef) {
  const o = oyunYa(ad);
  if (o.cikis && kalanGun(o.cikis) > 0 && !hedef) { bekle(o); return `🎮 ${o.ad} ${tarih(o.cikis)} günü çıkıyor, çıkınca haber veririm`; }
  if (paketli(o)) return `🎮 ${o.ad} zaten PS Plus paketinde, almana gerek yok`;
  izle(o, hedef);
  return `🎮 ${o.ad} fiyatını izliyorum${hedef ? `, ${tl(hedef)} ve altına inince haber veririm` : ""}`;
}
export function plusEkledim(ad) {
  const a = aylikDurum();
  if (!a) throw new Error("Bu ayın PS Plus listesi henüz gelmedi");
  const k = oyunKod(ad), l = a.l.filter(x => !k || x.o.kod.includes(k) || k.includes(x.o.kod));
  if (!l.length) throw new Error(`${ad} bu ayın PS Plus oyunları arasında yok`);
  l.forEach(x => plusEkle(x.k));
  const kalan = aylikDurum().kalan.length;
  return `🎁 ${l.map(x => x.o.ad).join(", ")} eklendi${kalan ? `, ${kalan} oyun kaldı` : ". Bu ay için bir daha uyarmam"}`;
}
// Kupa sorusu: tek kupanın nasıl alındığı, bir oyunun platin yolu, bu akşam alınabilecekler ya da sıradaki av. Hikâyeyi açık eden kısım okunmaz.
export async function kupaSozu(a) {
  await kupaYukle();
  if (!V.psn?.oyun?.length) return "🏆 PlayStation hesabın bağlı görünmüyor, kupalarını okuyamıyorum.";
  if (a.ne === "av") { const x = avlar()[0]; return x ? `🎯 Sıradaki avın ${x.o.ad}. Platini yaklaşık ${Math.round(x.saat)} saat${x.zor ? `, zorluğu 10 üzerinden ${x.zor}` : ""}, ${x.a.cevrim ? `${x.a.cevrim} çevrim içi kupası var` : "çevrim içi kupası yok"}. ${x.u.neden}.` : "🎯 Platin bilgileri daha toplanıyor, şu an kesin bir av öneremiyorum."; }
  if (a.ne === "aksam") { const l = buAksam(Number(a.dakika) || 60); return l.length ? `🏆 Bu akşam alınabilecekler: ${l.slice(0, 3).map(({ x, k, soz }) => `${x.o.ad} oyununda ${k.giz ? "gizli bir kupa" : k.ad}${soz ? `, ${soz}` : ""}`).join("; ")}.` : "🏆 Bu süreye sığan, neredeyse bitmiş bir kupa görmüyorum."; }
  const o = a.ad ? ara(a.ad) : null, x = o ? kupaOyunlari().find(y => y.o.kod === o.kod) : a.ad ? null : yakinlar()[0];
  if (!x) return a.ad ? `🏆 ${a.ad} kupaların arasında görünmüyor.` : "🏆 Yarım kalmış platinin yok.";
  let y = kupaAl(x.kid);
  for (let i = 0; y.bekle && i < 40; i++) await new Promise(t => setTimeout(t, 150));
  const { d, r } = y;
  if (a.kupa && d) {
    const q = sadeYazi(a.kupa).trim(), k = d.k.find(z => [z.ad, z.en].some(t => sadeYazi(t).trim() === q)) || d.k.find(z => [z.ad, z.en, z.ac].some(t => sadeYazi(t).includes(q)));
    if (!k) return `🏆 ${x.o.ad} kupaları arasında "${a.kupa}" adını bulamadım.`;
    const n = not(r, k.i), s = sayac(x.kid, k, n);
    return `🏆 ${k.ad}: ${[k.e ? "Bunu zaten aldın." : "", s && !k.e ? `Şu an ${s.p} / ${s.h}.` : "", n.kac && !k.e ? "Dikkat, kaçırılabilir." : "", metinSuz(n.n || k.ac), n.n ? "Kaynak PowerPyx." : "Bunun için elimde rehber yok."].filter(Boolean).join(" ")}`;
  }
  if (platinli(x)) return `🏆 ${x.o.ad} platini zaten senin.`;
  const s = d ? adimlar(d, r).find(z => z.simdi) : null, kac = d && r ? gruplar(d, r).ana.filter(k => !k.e && not(r, k.i).kac).length : 0, saat = kalanSaat(x, r);
  return `🏆 ${x.o.ad}: %${yuzde(x)} tamam, ${kalanKupa(x)} kupa kaldı${saat ? `, yaklaşık ${saat} saat` : ""}. ${[s ? `Şimdiki adım: ${metinSuz(s.ad)}, ${s.kalan.length} kupa. ${s.kalan.filter(k => !k.giz).slice(0, 3).map(k => k.ad).join(", ")}.` : "", kac ? `${kac} kupa kaçırılabilir${r.kacirSoz ? `: ${metinSuz(r.kacirSoz)}` : "."}` : "", bitis(x, r) ? `${bitis(x, r)}.` : "", K.hazir ? "" : "Kupa ayrıntıları daha hazırlanıyor."].filter(Boolean).join(" ")}`;
}
