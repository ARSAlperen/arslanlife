// JARVIS'in Gişe bilgisi ve işleri: boş akşama üç seçenek, satışı haber verme, birinin peşine düşme.
import { todayISO } from "./state.js?v=9.48.10";
import { V, giseYukle, bul, biletler, acilislar, giseYaz, izlenen, neden, ikiKisi, tl, goreceli, saatYaz, kisaGun, ben, es, adi, duz, uyum, sevdikleri, alinir, TUR_AD, TR, trYukle, trBul, gunYaz } from "./gise-veri.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";

export function giseSozu() {
  if (!V.hazir) return "";
  const elde = biletler().filter(e => e.date >= todayISO()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4), ac = acilislar().filter(o => izlenen(o.x.id) || uyum(o.x).p > 0.55).slice(0, 4), sev = sevdikleri().slice(0, 4);
  return [
    `Ankara'da satışta ${V.l.length} etkinlik biliniyor`,
    elde.length ? `biletli geceler: ${elde.map(e => `${e.title} ${kisaGun(e.date)}${e.time ? ` ${e.time}` : ", saati belli değil"}`).join("; ")}` : "elde bilet yok",
    ac.length ? `satışı açılacaklar: ${ac.map(o => `${o.x.ad} (${goreceli(o.sat)} ${saatYaz(o.sat)})`).join("; ")}` : "",
    sev.length ? `sevdiği adların tarihleri: ${sev.map(o => `${o.ad} ${kisaGun(o.an)} ${o.sehir}`).join("; ")}` : "",
    V.geziler.length ? `seyahat şehirlerinde bulunanlar: ${V.geziler.map(z => `${z.sehir} ${z.n} etkinlik`).join(", ")}` : ""
  ].filter(Boolean).join("; ");
}
const TURLER = Object.keys(TUR_AD).filter(t => t !== "spor");
// Üç seçenek: ikisine en çok uyan, en ucuzu ve bambaşka türden biri. Hiçbiri uydurulmaz, hepsi satışta olan gecelerdir.
export async function uygunBul({ gun = "", son = "", butce = 0, tur = "", soz = "" }) {
  await giseYukle();
  if (!V.l.length) return { metin: "🎟️ Bilet listesi şu an alınamadı, internet gelince yeniden sor.", secim: [] };
  const t = TURLER.includes(tur) ? tur : "", ara = konuMu(soz) ? "" : soz, l = bul({ gun, son, butce, tur: t, soz: ara });
  if (!l.length && ara) {
    await trYukle();
    const d = TR.hazir ? trBul(ara, gun ? { bas: gun, son: son || gun } : {}).slice(0, 3) : [];
    if (d.length) return { metin: `🎟️ Ankara'nın ayrıntılı listesinde yok. ${d.map(q => `${q.ad}, ${gunYaz(q.an)}${q.sehir ? `, ${q.sehir}` : ""}${q.mekan ? `, ${q.mekan}` : ""}`).join("; ")}.${d.some(q => q.sehir === "Ankara") ? "" : " Ankara'ya gelince haber vermemi istersen söyle."}`, secim: [] };
  }
  if (!l.length) {
    const yakin = bul({ gun, son, tur: t, soz: ara })[0], f = yakin && ikiKisi(yakin.s);
    return { metin: `🎟️ ${butce && f ? `${tl(butce)} altında ikinize yer yok. En yakını ${yakin.x.ad}, ikinize ${tl(f.tutar)}.` : "Buna uyan, satışta bir gece bulamadım."}`, secim: butce && f ? [yakin] : [] };
  }
  const uc = [l[0]], ekle = (o) => { if (o && !uc.some(q => q.x.id === o.x.id)) uc.push(o); };
  ekle(l.find(o => o.x.tur !== l[0].x.tur));
  ekle([...l].filter(o => ikiKisi(o.s) && o.p > 0.4).sort((a, b) => ikiKisi(a.s).tutar - ikiKisi(b.s).tutar)[0]);
  l.forEach(o => { if (uc.length < 3) ekle(o); });
  const secim = uc.slice(0, 3);
  return { secim, metin: `🎟️ ${secim.length > 1 ? `${secim.length} seçenek` : "Tek seçenek"}: ${secim.map((o, i) => { const f = ikiKisi(o.s); return `${secim.length > 1 ? `${i + 1}. ` : ""}${o.x.ad}, ${goreceli(o.s.an)} ${saatYaz(o.s.an)}, ${o.s.mekan}${f ? `, ikinize ${tl(f.tutar)}` : ", fiyatı sitede"}. ${neden(o.x, o.s).evet}`; }).join(" ")}` };
}
const enYakin = (ad) => { const k = duz(ad); return V.l.filter(x => duz(x.ad).includes(k) || (k.length > 5 && k.includes(duz(x.ad)))).sort((a, b) => a.ad.length - b.ad.length)[0] || bul({ soz: ad })[0]?.x; };
export async function izleSoyle(ad) {
  await giseYukle();
  const x = enYakin(ad);
  if (!x) return null;
  const s = x.seans.find(q => q.sat), acik = x.seans.some(alinir);
  giseYaz({ id: `izle-${x.id}`, tip: "izle", g: x.id, an: s?.an || "", kim: ben(), ikimiz: true, deleted: false });
  return `🔔 ${x.ad} izleniyor. ${s ? `Satış ${goreceli(s.sat)} ${saatYaz(s.sat)}, 5 dakika önce haber gelir.` : acik ? "Şu an satışta, ucuz yerler azalınca haber veririm." : "Dolu, yer açılınca haber veririm."}`;
}
export function pesineDus(ad, kim = "", yer = "") {
  const kimler = kim === "ikimiz" ? [ben(), es()] : ["alperen", "zeynep"].includes(kim) ? [kim] : [ben()];
  kimler.forEach(k => giseYaz({ id: `takip-${k}-${duz(ad)}`, tip: "takip", ad, kim: k, tur: "sanatci", yer: yer === "ankara" ? "ankara" : "", birak: false, deleted: false }));
  const b = V.takip.find(t => duz(t.ad) === duz(ad)) || sevdikleri().find(o => duz(o.kim) === duz(ad));
  return `🎤 ${ad} takipte${kimler.length > 1 ? ", ikiniz için" : kimler[0] !== ben() ? `, ${adi(kimler[0])} için` : ""}. ${b ? `En yakın tarihi ${kisaGun(b.an)}, ${b.sehir}.` : yer === "ankara" ? "Ankara'ya gelince haber veririm." : "Türkiye'ye ya da Avrupa'ya tarih açıklarsa söylerim."}`;
}
