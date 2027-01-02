// Kokpit ana ekran: gökyüzü, yaşayan ev (js/yasayan-ev.js), tek iş listesi, beden halkaları, eş satırı, canlı kutular.
// Kutuya dokununca panel alttan açılır; iş ana ekrandan çıkmadan biter.
import { macAksami, fbBugunNotlari } from "./mac.js?v=9.92.2";
import { siradakiBilet } from "./gise-gece.js?v=9.92.2";
import { giseYukle, acilislar, izlenen, sizeGore, kacGun, kisaGun, goreceli, saatYaz as anSaat } from "./gise-veri.js?v=9.92.2";
import { akisKutuSozu } from "./akis-dergi.js?v=9.92.2";
import { kimin } from "./tekrar.js?v=9.92.2";
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.92.2";
import { isPs5EnabledForProfile, ps5Oynanan } from "./ps5.js?v=9.92.2";
import { pushSharedToCloud, pushPersonalToCloud } from "./firebase.js?v=9.92.2";
import { ozelAc, ozelKapali } from "./security.js?v=9.92.2";
import { preserveInputsDuring, showToast } from "./ui.js?v=9.92.2";
import { bardakSatiri } from "./bardak.js?v=9.92.2";
import { getDayNutrition, gunHedefi, addWater, setNutritionDateToday, ogunGirisHtml, registerOgunPaneli, getProfileGoal, getPlanWeightRecord } from "./beslenme.js?v=9.92.2";
import { getWeeklyStats } from "./spor.js?v=9.92.2";
import { getGunProgrami } from "./program.js?v=9.92.2";
import { akisKur, duzenOku, saatYaz } from "./gun-akisi.js?v=9.92.2";
import { getPendingTasks, alisveriseEkle, completeTaskFromHome, ucMu, gorevEkle, gorevYeniden } from "./liste.js?v=9.92.2";
import { evOzeti, evVerisi, lunaDurumu, smartHomeYasi, smartHomeAnahtarBozuk, getSmartHomeAlerts, toggleBillPaid, getUpcomingEvAlerts } from "./ev.js?v=9.92.2";
import { getCoupleFilmMatches } from "./film.js?v=9.92.2";
import { getYemekPlani, yemekYendi } from "./mutfak.js?v=9.92.2";
import { hazirListe, ruhSimdi, simdiNe } from "./dinle.js?v=9.92.2";
import { saatlikYagis, simdikiHava, gunesSaati, karBirikimi } from "./hava.js?v=9.92.2";
import { gunEkle, faturaVadesi, faturaTutari } from "./brifing.js?v=9.92.2";
import { maceraBu } from "./macera.js?v=9.92.2";
import { yarimSoru } from "./jarvis-hal.js?v=9.92.2";
import { kuluckaHazir } from "./defter.js?v=9.92.2";
import { bilgeYeni } from "./bilge.js?v=9.92.2";
import { bugunKonusuldu } from "./canli.js?v=9.92.2";
import { fisiltiVar } from "./fisilti.js?v=9.92.2";
import { kilik, kilikSoz } from "./kostum.js?v=9.92.2";
import { yasayanCiz } from "./yasayan-ev.js?v=9.92.2";
import { sirOlgu } from "./ev-sir.js?v=9.92.2";
import { yarimDurum, yeniSayi } from "./roman.js?v=9.92.2";
import { esyaVeri, lunaTuvalet } from "./ev-esya.js?v=9.92.2";
import { hayatVeri, simdikiYer, esinYeri } from "./ev-hayat.js?v=9.92.2";
import { yagis } from "./ev-cizim.js?v=9.92.2";
import { araclar, parkOku } from "./arac.js?v=9.92.2";
import { EK_PANEL, EK_KUTU, ORTAK_PANEL } from "./panel.js?v=9.92.2";
import { diplomalar } from "./ustalik.js?v=9.92.2";
import { hayalet, hayaletSatiri } from "./anlatan.js?v=9.92.2";
import { sehirCiz } from "./sehir.js?v=9.92.2";
import { kacakMi, kacakKutu, kacakHtml, neseOlgu } from "./kedi-oyun.js?v=9.92.2";
import { isiklarKapali, uykudaMi, kokuVar, sepetDurumu } from "./ev-nese.js?v=9.92.2";
import { buzdolabiHtml, dolapMesgul, dolapSurukle, duzListeMi } from "./buzdolabi.js?v=9.92.2";
import { eseBildir, postaBana } from "./jarvis-beyin.js?v=9.92.2";
import { zilCiz } from "./gelen.js?v=9.92.2";
import { psGorevi } from "./ps-veri.js?v=9.92.2";

let panel = "", tumIsler = false, gecikenAcik = false, esIsleri = false, ozelAcik = false, kime = 0, uyarilar = [];
const el = (id) => document.getElementById(id);
const tr = (n, k = 0) => (Math.round(n * 10 ** k) / 10 ** k).toLocaleString("tr-TR");
const ben = () => state.config.profile || "alperen";
const es = () => profileDisplayName(partnerProfileId());
const dk = (s) => { const m = String(s || "").match(/^(\d{1,2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const simdiDk = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const gunFark = (iso) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${todayISO()}T12:00:00Z`)) / 86400000);
const gunSozu = (n) => (n <= 0 ? "bugün" : n === 1 ? "yarın" : `${n} gün sonra`);

// ---- gökyüzü: saate göre renk, havaya göre bulut, yağmur ve kar ----
const GOK = [[0, "#050816", "#0d1535"], [330, "#0b1230", "#2a2450"], [420, "#27477e", "#c2693f"], [540, "#1f5f9e", "#6aa6cf"], [780, "#0f6fb0", "#5aa9cf"], [980, "#2b5f9a", "#c98a5a"], [1080, "#2a2458", "#b2504a"], [1200, "#121a40", "#4a2f63"], [1320, "#070b1f", "#16204a"], [1440, "#050816", "#0d1535"]];
const renk = (a, b, t) => `rgb(${[1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t)).join(",")})`;
function gokCiz() {
  const kutu = el("kkGok"), m = simdiDk(), i = GOK.findIndex(g => g[0] > m), a = GOK[i - 1], b = GOK[i], t = (m - a[0]) / (b[0] - a[0]), h = simdikiHava();
  const kod = h?.kod ?? -1, kar = [71, 73, 75, 77, 85, 86].includes(kod), yagmur = !kar && kod >= 51, bulut = yagmur || kar || kod === 3 || kod === 45 || kod === 48, gece = m < 360 || m > 1170;
  const imza = `${Math.floor(m / 10)}|${kod}`;
  if (kutu.dataset.imza === imza) return;
  kutu.dataset.imza = imza;
  kutu.style.background = `linear-gradient(180deg, ${renk(a[1], b[1], t)}, ${renk(a[2], b[2], t)} 78%)`;
  kutu.innerHTML = `${bulut ? `<i class="kk-bulut"></i>` : gece ? `<i class="kk-yildiz"></i>` : ""}${yagmur || kar ? `<svg viewBox="0 0 390 352" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${yagis(kar ? "kar" : "yagmur", havaDurumu().siddet)}</svg>` : ""}`;
}

// ---- o an: tek cümle, tek düğme. Kural tabanlıdır, internet beklemez. ----
function yagmurSozu() {
  const s = new Date().getHours(), y = saatlikYagis(todayISO()), i = y.findIndex((p, k) => k > s && k <= 23 && p >= 60);
  return i > 0 && !((y[s] || 0) >= 60) ? `Saat ${i} civarı yağış bekleniyor.` : "";
}
function an() {
  const m = simdiDk(), d = duzenOku(), a = akisKur(), hafif = getWeeklyStats().hafif, dow = new Date().getDay(), yagmur = yagmurSozu(), isGunu = d.isGun.includes(dow);
  const sirada = a.akis.find(x => x.b > m), spor = a.akis.find(x => x.tur === "spor"), ad = profileDisplayName();
  if (state.spor.activeSession) return { soz: `Antrenmanın sürüyor: ${state.spor.activeSession.title}.`, d: "🏋️ Devam et", i: "openApp('spor')" };
  const etk = a.akis.find(x => x.tur === "etkinlik" && x.b > m && x.b - m <= 90);
  if (etk) return { soz: `${etk.ad} ${etk.b - m < 60 ? `${etk.b - m} dakika sonra` : `saat ${saatYaz(etk.b)}’te`}. ${yagmur}`, d: "📅 Ayrıntıya bak", i: "openApp('takvim')" };
  if (m >= 300 && m < Math.max(600, isGunu ? dk(d.isBas) + 30 : 600)) {
    const u = Number(state.spor.sleep?.logs?.[todayISO()]?.hours) || 0;
    return { soz: `Günaydın ${ad}. ${yagmur || (u ? `${tr(u, 1)} saat uyudun.` : sirada ? `İlk durağın ${saatYaz(sirada.b)}, ${sirada.ad}.` : "Bugün takvimin boş.")}`, ...(isGunu ? { d: "▶ Yola çık, müziği başlat", i: "kkCal()" } : { d: "☀️ Günümü göster", i: "jarvisGunAc()" }) };
  }
  if (spor && spor.b - m <= 75) return { soz: hafif ? `Kısa bir hareket molası iyi gelir: ${spor.e - spor.b} dakika.` : `Spor vakti yaklaşıyor. ${spor.ad.replace(/ \(.*/, "")}, ${spor.e - spor.b} dakika. ${yagmur}`, d: hafif ? "🤸 Hareketleri aç" : "🏋️ Başlat", i: "kkSpor()", d2: "Yarım saat ertele", i2: "jarvisGunDegis('uzadi')" };
  // Dünden yarım kalan soru bir kez sorulur; dokunulunca ya da kapatılınca kaybolur.
  const y = m < 1260 ? yarimSoru() : null;
  if (y) return { soz: `Dün yarım kaldı: ${y.soru}`, d: "Devam edelim", i: "yarimDevam()", d2: "Kapandı o konu", i2: "yarimBitti()" };
  const kf = m < 1260 ? guvenli(() => kuluckaHazir()[0], null) : null;
  if (kf) return { soz: `Kuluçkadaki fikrin çatladı: “${kf.x.text.length > 60 ? `${kf.x.text.slice(0, 58)}…` : kf.x.text}” üç yönle geri geldi.`, d: "🐣 Bakalım", i: "kkPanel('defter')" };
  const { totals } = getDayNutrition(todayISO()), t = gunHedefi();
  if (m >= a.yat - 75 || m < 300) {
    const y = getPendingTasks().filter(x => x.date === gunEkle(todayISO(), 1) && benimMi(x)).length;
    if (isiklarKapali()) return { soz: "Ev uyuyor. İkiniz de iyi geceler dediniz, ışıklar birlikte söndü.", d: "☀️ Günüm", i: "jarvisGunAc()" };
    if (uykudaMi(ben())) return { soz: `İyi geceler. Işığın söndü, ${es()} de iyi geceler deyince bütün ev kararacak.`, d: "☀️ Günüm", i: "jarvisGunAc()" };
    if (uykudaMi(partnerProfileId())) return { soz: `${es()} iyi geceler dedi, ışığını söndürdü. Sen de deyince bütün ev birlikte sönecek.`, d: "🌙 İyi geceler de", i: "askJarvisQuick('İyi geceler', 'ev')" };
    return { soz: `Bugünlük bu kadar yeter. ${y ? `Yarın seni ${y} iş bekliyor.` : "Yarın için kayıtlı işin yok."}`, d: "🌙 İyi geceler de", i: "askJarvisQuick('İyi geceler', 'ev')" };
  }
  if (m >= 1080 && !a.akis.every(x => x.tur !== "yemek")) {
    const p = Math.round((t.protein || 0) - totals.protein);
    return { soz: p > 15 ? `Akşam yemeği vakti. Proteinde ${p} g açığın var.` : "Akşam yemeği vakti. Bugün protein hedefin tamam.", d: "🍽️ Öğün ekle", i: "kkPanel('beslenme')", d2: "Ne yesem?", i2: "askJarvisQuick('Akşam ne yesem? Benim yerime karar ver', 'ev')" };
  }
  if (m >= 1200 && !bugunKonusuldu()) return { soz: `Günün nasıldı ${ad}? İki dakika anlat, gerisini ben yazayım.`, d: "🎙️ Akşam sohbeti", i: "canliAc('aksam')", d2: "Bu akşam ne yapalım?", i2: "aksamAc()" };
  // Evin bilgesi yalnız önünde yakın bir durak yokken konuşur.
  const bl = m >= 720 && (!sirada || sirada.b - m > 90) ? bilgeYeni() : null;
  if (bl) return { soz: `${bl.ikon} ${bl.metin}`, d: "🦉 İlginçmiş", i: "bilgeGordum()", d2: "Öncekiler", i2: "kkPanel('bilge')" };
  const g = maceraBu();
  if ([0, 6].includes(dow) && g?.durum === "acik") return { soz: `Hafta sonu ikinizin. Göreviniz: ${g.ad}.`, d: `${g.ikon} Göreve bak`, i: "jarvisMaceraAc()" };
  if (m >= 1080) return { soz: `Akşam senin ${ad}. ${yagmur}`, d: "🌙 Bu akşam ne yapalım?", i: "aksamAc()" };
  return sirada ? { soz: `Sırada ${sirada.ad}, saat ${saatYaz(sirada.b)}. ${yagmur}`, d: "☀️ Günümü göster", i: "jarvisGunAc()" } : { soz: `Önün açık ${ad}. ${yagmur || "Bugün için başka durak yok."}`, d: "🎲 Benim yerime karar ver", i: "askJarvisQuick('Şimdi ne yapsam? Benim yerime karar ver', 'ev')" };
}

// ---- üst bölüm: yaşayan ev ve çizgi roman (js/yasayan-ev.js) için gerçek veriler ----
const ODASI = { is: "calisma", mesgul: "calisma", takvim: "calisma", gorev: "calisma", spor: "spor", yemek: "mutfak", etkinlik: "salon" };
function havaDurumu() {
  const h = simdikiHava(), kod = h?.kod ?? -1, kar = [71, 73, 75, 77, 85, 86].includes(kod), yagmur = !kar && kod >= 51, sis = kod === 45 || kod === 48;
  return { h, kar, yagmur, sis, simsek: kod >= 95, bulut: kar || yagmur || sis || kod === 3 ? 3 : kod === 2 ? 1 : 0, siddet: [51, 56, 61, 66, 71, 80, 85].includes(kod) ? 0.4 : [53, 63, 73, 77, 81].includes(kod) ? 0.7 : 1, havaSoz: !h ? "" : kar ? "kar yağıyor" : kod >= 95 ? "gök gürlüyor" : yagmur ? "yağmur var" : sis ? "sis var" : kod === 3 ? "hava kapalı" : kod >= 1 ? "hava parçalı bulutlu" : "hava açık" };
}
// Kim hangi odada: kendi planından, eşinki ortak randevulardan ve saatten; yalnız çizim içindir, konum bilgisi değildir.
function kisilerNerede(a) {
  const m = simdiDk(), d = duzenOku(), uyku = m >= Math.min(1439, a.yat) || m < Math.max(300, (dk(d.uyan) || 420) - 20), b = ben(), e = partnerProfileId();
  const saatli = m < 600 ? "mutfak" : m >= 1110 && m < 1170 ? "mutfak" : "salon", l = a.akis.filter(x => x.b <= m && x.e > m), o = l.find(x => x.tur === "etkinlik") || l[0];
  const benim = simdikiYer() || (uyku ? "yatak" : o ? (o.tur === "etkinlik" ? "disari" : ODASI[o.tur] || saatli) : saatli), esGercek = esinYeri();
  const esin = (state.shared.events || []).some(x => x && !x.deleted && x.date === todayISO() && kimin(x) === es() && dk(x.time) != null && m >= dk(x.time) && m < dk(x.time) + (x.sure || 60));
  return [[b, benim], [e, esGercek ? esGercek : esin ? "disari" : uyku ? "yatak" : m >= 750 && m < 810 ? "mutfak" : saatli]].map(([kim, oda]) => ({ kim, oda }));
}
function ustVeri(s) {
  const m = simdiDk(), a = akisKur(), hv = havaDurumu(), [dogum, batim] = gunesSaati(), gece = m < dogum - 10 || m > batim + 15, b = todayISO();
  const n = a.akis.find(x => x.b > m && x.tur !== "gorev"), f = guvenli(() => faturalar()[0], null), kalan = f ? f.vade.kalan : 9, e = guvenli(sonrakiEtkinlik, null), eg = e ? gunFark(e.date) : 9;
  const { totals: t, day } = getDayNutrition(b), hd = gunHedefi(), ev = evVerisi().devices || {}, lu = guvenli(lunaDurumu, { o: {}, uyari: [] }), ur = acikUrun(), p = guvenli(getGunProgrami, {}), w = getWeeklyStats();
  const isler = getPendingTasks().filter(benimMi), taze = (smartHomeYasi() ?? 9999) < 360, film = guvenli(() => getCoupleFilmMatches()[0], null), kitap = (state.shared.books || []).find(x => x && !x.deleted && x[ben()]?.status === "reading"), kl = kilik();
  const parlak = state.spor.activeSession ? "spor" : n ? ODASI[n.tur] || "salon" : "";
  const esya = { ...guvenli(esyaVeri, {}), diploma: guvenli(diplomalar, []).slice(-3).map(d => d.ikon) }, derece = hv.h?.derece, uykuda = isiklarKapali();
  const roman = guvenli(() => ({ yarim: yarimDurum(), sayi: yeniSayi() }), {});
  const mac = guvenli(() => macAksami(Date.now(), () => window.kkCiz?.()), null), sb = guvenli(siradakiBilet, null), bilet = sb && kacGun(sb.date) <= 45 ? { id: sb.id, ad: sb.title, bugun: sb.date === b, gun: kisaGun(sb.date) } : null;
  return {
    s, esya: { ...esya, bilet }, roman, mac, hayat: { ...guvenli(hayatVeri, {}), tuvalet: guvenli(lunaTuvalet, 0) }, tarih: new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" }), kilik: kl ? { ikon: kl.ikon, ad: kl.ad } : null, kilikSoz: kilikSoz(s.soz), ben: ben(),
    ...hv, h: undefined, gece, birikim: karBirikimi(), camGok: gece ? "#1b2550" : hv.bulut > 2 ? "#b9c8d8" : "#8fd0f5", baca: hv.h ? hv.h.derece <= 12 : false, kisiler: kisilerNerede(a), mamaAz: taze && Boolean(ev.petzero?.olcum?.food_low),
    firtina: hv.simsek, uykuda, kacak: guvenli(() => kacakMi(hv.simsek), false), duman: kokuVar(), nese: sepetDurumu(),
    giyim: mac ? "mac" : bilet?.bugun ? "kelebek" : hv.yagmur ? "cizme" : derece == null ? "" : derece <= 8 ? "atki" : derece >= 28 && !gece ? "gozluk" : "",
    nazik: w.hafif, parlak, etiket: state.spor.activeSession ? "Antrenman sürüyor" : n ? `${saatYaz(n.b)} ${n.ad.replace(/ \(.*/, "").slice(0, 18)}` : "", sirada: n ? { saat: saatYaz(n.b), ad: n.ad.replace(/ \(.*/, "").slice(0, 24), tur: n.tur } : null,
    olgu: {
      ...guvenli(sirOlgu, {}), ...guvenli(() => neseOlgu(hv.simsek), {}),
      yarimSira: Boolean(roman.yarim?.sira), sayi: roman.sayi || "",
      bitki: esya.bitki?.durum ? esya.bitki.ad : "", bitkiGec: esya.bitki?.durum === 2, toz: esya.hava === "kirli" ? esya.pm : 0,
      ...guvenli(() => { const h = hayatVeri(), g = h.gun || {}; return { kus: h.kus, calinti: h.calinti, gun: ["fisek", "bayrak", "balon", "kalp", "cicek", "agac"].find(k => g[k] === 1) || "" }; }, {}),
      mac, saat: new Date().getHours(), gunAd: new Date().toLocaleDateString("tr-TR", { weekday: "long" }), es: es(), hava: hv.h ? { derece: hv.h.derece, kar: hv.kar } : null, yagmur: yagmurSozu(),
      lunaUyari: lu.uyari[0] || "", lunaKilo: lu.taze ? lu.o.weight_now : null, evAcil: guvenli(() => getSmartHomeAlerts().find(x => x.urgent)?.title.replace(/[!.]+$/, ""), ""), mamaAz: taze && Boolean(ev.petzero?.olcum?.food_low), supurge: (smartHomeYasi() ?? 9999) < 45 && [5, 11, 16, 17, 18].includes(ev.roborock?.olcum?.state_code),
      not: postaBana().length, fatura: f && kalan <= 3 ? { ad: f.name, kalan } : null, geciken: isler.filter(x => x.isOverdue).length, isSayi: isler.filter(x => x.date === b).length, su: t.waterMl, suHedef: hd.waterMl || 0, ogun: (day.meals || []).filter(x => x && !x.deleted).length, proteinAcik: Math.round((hd.protein || 0) - t.protein),
      urun: ur.length, urunAd: ur[0]?.x.text || "", etkinlik: e && eg > 0 && eg <= 7 ? { ad: e.title, ne: eg === 1 ? "Yarın" : `${eg} gün sonra` } : null, sporBitti: (state.spor.history || []).some(h => h && !h.deleted && h.date === b), sporAd: !w.hafif && !p.rest ? p.title || "" : "", film: film?.title || "", kitap: kitap?.title || ""
    }
  };
}

// ---- bugün: işler ve yaklaşanlar tek listede ----
export const benimMi = (t) => !t.assignee || t.assignee === "İkimiz" || t.assignee === profileDisplayName();
const KIME = () => [["Bana", profileDisplayName()], ["İkimize", "İkimiz"], [`${es()} için`, es()]];
export const kimeAdi = () => KIME()[kime][0];
export const kimeDegeri = () => KIME()[kime][1];
export const uyariOku = () => uyarilar;
export function isSatiri(t, dokun = "") {
  const id = typeof t.id === "string" ? `'${escapeHtml(t.id)}'` : t.id, alt = t.done ? "Bitti" : t.isOverdue ? `${-gunFark(t.date)} gün gecikti` : t.date === todayISO() ? (t.routineId ? "🔁 Rutin" : "") : gunSozu(gunFark(t.date));
  return `<div class="kk-is ${t.done ? "bitti" : ""}"><button class="kk-kut" title="${t.done ? "Geri al" : "Tamamla"}" onclick="kkIsBitir('${t.date}', ${id})">${t.done ? "✓" : ""}</button><div${dokun && !t.done ? ` onclick="${dokun}"` : ""}><b>${ucMu(t) ? "★ " : ""}${escapeHtml(t.text)}</b>${alt ? `<small class="${t.isOverdue ? "gecti" : ""}">${alt}</small>` : ""}</div><em>${escapeHtml(t.assignee === profileDisplayName() ? "Sen" : t.assignee || "İkimiz")}</em></div>`;
}
// Kişiye özel görevler: ana ekranda yalnız sayısı yazar, metinler dokununca görünür; uygulamadan çıkınca yeniden kapanır.
const ozelIsler = () => (state.personalTasks || []).filter(t => t && !t.done && !t.deleted);
const ozelSatirlari = () => ozelIsler().slice(0, 8).map(t => `<div class="kk-is"><button class="kk-kut" title="Tamamla" onclick="kkOzelBitir(${Number(t.id)})"></button><div><b>${escapeHtml(t.text)}</b></div><em>🔒 Sen</em></div>`).join("");
function ozelHtml() {
  const l = ozelIsler();
  if (!l.length) return "";
  return `${ozelAcik ? ozelSatirlari() : ""}<div class="kk-gec es"><span onclick="kkAc('ozel')">🔒 Sana özel ${l.length} iş ${ozelAcik ? "▴" : "▾"}</span></div>`;
}
export function kkOzelBitir(id) {
  const t = ozelIsler().find(x => x.id === id);
  if (!t) return;
  const yap = (b) => { t.done = b; t.updatedAt = Date.now(); saveLocal(); pushPersonalToCloud(); govdeCiz(); };
  yap(true);
  showToast("Özel iş bitti.", { undoLabel: "Geri Al", onUndo: () => yap(false) });
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && ozelAcik) { ozelAcik = false; govdeCiz(); } });
const psSatiri = (g) => (g ? `<div class="kk-is"><button class="kk-kut" title="Hepsini ekledim" onclick="flm('psHepsiEkli')"></button><div onclick="openApp('ps5')"><b>🎮 ${escapeHtml(g.metin)}</b><small class="gecti">${g.kalan}</small></div><em>Sen</em></div>` : "");
function bugunHtml() {
  if (!duzListeMi()) return buzdolabiHtml({ tum: tumIsler, ozelAcik, ozelSayi: ozelIsler().length, ozel: ozelAcik ? ozelSatirlari() : "" });
  const b = todayISO(), hepsi = getPendingTasks(), benimkiler = hepsi.filter(benimMi), geciken = benimkiler.filter(t => t.isOverdue), acik = benimkiler.filter(t => !t.isOverdue && gunFark(t.date) <= 1), esin = hepsi.filter(t => !benimMi(t) && gunFark(t.date) <= 0);
  const biten = ((state.shared.gorev || {})[b] || []).filter(t => t && !t.deleted && t.done && benimMi(t)).map(t => ({ ...t, date: b })), bugunku = acik.filter(t => t.date === b), ev = getSmartHomeAlerts();
  const psG = psGorevi(), goster = [...acik, ...(tumIsler ? biten : [])], sinir = tumIsler ? 50 : 5, y = uyarilar.slice(0, tumIsler ? 12 : 3);
  return `<div class="kk-kart"><div class="kk-bas"><b>Bugün</b><small>${bugunku.length ? `${bugunku.length} iş${biten.length ? `, ${biten.length} bitti` : ""}` : biten.length ? `${biten.length} iş bitti` : ""}</small><button class="kk-d" onclick="openTasksFromHome()">Tümü</button></div>
    ${!psG && !bugunku.length && !geciken.length && !ev.length && biten.length ? `<div class="kk-tamam">✨ ${esin.length ? "Senin bugünkü işlerin bitti." : "Bugünün işleri bitti. Gerisi keyfine kalmış."}</div>` : ""}
    ${ev.map(a => `<div class="kk-is"><button class="kk-kut" title="Tamamla" onclick="completeSmartHomeTask('${escapeHtml(a.actionTaskKey)}', '${escapeHtml(a.deviceKey)}', '${escapeHtml(a.title.replace(/['\\]/g, " "))}')"></button><div onclick="openApp('akilliev')"><b>${a.icon} ${escapeHtml(a.title)}</b><small class="${a.urgent ? "gecti" : ""}">Akıllı ev</small></div></div>`).join("")}
    ${psSatiri(psG)}${goster.slice(0, sinir).map(isSatiri).join("")}
    ${gecikenAcik ? geciken.map(isSatiri).join("") : ""}
    ${geciken.length ? `<div class="kk-gec"><span onclick="kkAc('gec')">⏳ ${geciken.length} gecikmiş iş ${gecikenAcik ? "▴" : "▾"}</span><button class="kk-d" onclick="kkBugune()">Bugüne al</button></div>` : ""}
    ${esIsleri ? esin.map(isSatiri).join("") : ""}
    ${esin.length ? `<div class="kk-gec es"><span onclick="kkAc('es')">${escapeHtml(es())} için ${esin.length} iş ${esIsleri ? "▴" : "▾"}</span></div>` : ""}
    ${ozelHtml()}
    <div class="kk-ekle"><input id="kkIsYaz" placeholder="+ Yeni iş yaz" enterkeyhint="done" onkeydown="if(event.key==='Enter')kkIsEkle()" /><button class="kk-d" title="Kimin işi" onclick="kkKime()">${escapeHtml(KIME()[kime][0])}</button><button class="kk-d dolu" onclick="kkIsEkle()">Ekle</button></div>
    ${y.length ? `<div class="kk-alt">Yaklaşan</div>${y.map((a, i) => `<div class="kk-is" role="button" onclick="uyariyaGit(${i})"><span class="kk-ik">${a.icon}</span><div><b>${escapeHtml(a.title || "")}</b></div><em class="${a.urgent ? "gecti" : ""}">${escapeHtml(a.badge || "")} ›</em></div>`).join("")}` : ""}
    ${acik.length > 5 || uyarilar.length > 3 || biten.length || tumIsler ? `<button class="kk-dahasi" onclick="kkAc('tum')">${tumIsler ? "Daha az göster" : "Hepsini göster"}</button>` : ""}</div>`;
}

// ---- beden ----
function halka(ad, deger, oran, r, alt = "", tik = "kkPanel('beslenme')", iz = 0) {
  return `<div class="kk-hal" onclick="${tik}"><div class="kk-kure" style="background:radial-gradient(circle, #131b38 60%, transparent 62%), conic-gradient(${r} ${Math.max(0, Math.min(100, oran))}%, rgba(255,255,255,.15) 0);">${iz ? `<i style="transform:rotate(${Math.min(100, iz) * 3.6}deg)"></i>` : ""}<b>${deger}</b></div><small>${ad}</small><small class="muted">${alt}</small></div>`;
}
const sonTarti = () => (state.spor.bodyLogs || []).filter(x => Number(x?.kg) > 0).at(-1) || (state.spor.weights || []).filter(x => Number(x?.kg) > 0).at(-1);
function bedenHtml() {
  const { totals: t } = getDayNutrition(todayISO()), h = gunHedefi(), hy = hayalet().y, k = sonTarti(), g = k ? -gunFark(k.date) : 0, nazik = getProfileGoal().nazik && getPlanWeightRecord()?.kg;
  return `<div class="kk-kart"><div class="kk-halkalar">${halka("Kalori", tr(t.kcal), t.kcal / (h.kcal || 1) * 100, "#fbbf24", `/ ${tr(h.kcal || 0)}`)}${halka("Protein", `${tr(t.protein)} g`, t.protein / (h.protein || 1) * 100, "#34d399", `/ ${tr(h.protein || 0)} g`, undefined, (hy.protein || 0) / (h.protein || 1) * 100)}${halka("Su", `${tr(t.waterMl / 1000, 1)} L`, t.waterMl / (h.waterMl || 1) * 100, "#38bdf8", `/ ${tr((h.waterMl || 0) / 1000, 1)} L`, undefined, (hy.su || 0) / (h.waterMl || 1) * 100)}${halka("Kilo", k ? tr(nazik || k.kg, 1) : "–", k ? 100 : 0, "#c084fc", nazik ? "ortalama" : k ? (g <= 0 ? "bugün" : g === 1 ? "dün" : `${g} gün önce`) : "", "openApp('vucut')")}</div>
    <div class="kk-dugmeler"><button class="kk-d iki dolu" onclick="kkPanel('beslenme')">+ Öğün</button><button class="kk-d" onclick="kkSu(500)">+ 500 ml</button><button class="kk-d" onclick="triggerBodySyncShortcut()">Zepp’ten al</button></div>${bardakSatiri()}${hayaletSatiri()}</div>`;
}

// ---- eş satırı ----
function esHtml() {
  const b = todayISO(), ad = escapeHtml(es()), e = (state.shared.events || []).filter(x => x && !x.deleted && x.date === b && kimin(x) === es() && (dk(x.time) ?? 1440) >= simdiDk()).sort((x, y) => String(x.time).localeCompare(String(y.time)))[0];
  const is = getPendingTasks().filter(t => t.assignee === es() && t.date <= b).length, not = postaBana().length;
  return `<div class="kk-kart kk-es"><div class="kk-av" title="Onun gözünden" onclick="gozAc()">${ad.slice(0, 1)}</div><div style="flex:1;min-width:0;" onclick="gozAc()"><b>${e ? `${ad} ${escapeHtml(e.time || "bugün")}, ${escapeHtml(e.title)}` : ad}</b><small>${[not ? "Sana notu var" : "", is ? `${is} işi var` : "bugün işi yok"].filter(Boolean).join(" • ")}</small></div><button class="kk-d" onclick="kkEseYaz()">Yaz</button><button class="kk-d" title="Kalp gönder" onclick="kalpGonder()">💗</button></div>`;
}
// Araba son üç gün içinde park edildiyse dönüş yolu ana ekranda durur.
function parkSatiri() {
  return araclar().map(a => ({ a, p: parkOku(a.id) })).filter(({ p }) => p && Date.now() - p.savedAt < 3 * 86400000)
    .map(({ a, p }) => `<div class="kk-kart kk-es" role="button" onclick="parkAc('${a.id}')"><div class="kk-av">🅿️</div><div style="flex:1;min-width:0;"><b>Arabaya dön${araclar().length > 1 ? `, ${escapeHtml(a.ad)}` : ""}</b><small>${escapeHtml(p.note || "Konumu kayıtlı")}</small></div><span class="muted">›</span></div>`).join("");
}
export function kkEseYaz() {
  kkPanel("eseyaz");
}
export async function kalpGonder() {
  const l = Array.isArray(state.shared.jarvisPosta) ? state.shared.jarvisPosta : [], id = Date.now();
  if (l.some(p => p?.metin === "💗" && p.kimden === ben() && id - p.id < 60000)) { showToast("💗 Az önce gönderdin."); return; }
  state.shared.jarvisPosta = [...l, { id, updatedAt: id, kimden: ben(), kime: partnerProfileId(), metin: "💗" }];
  saveLocal();
  pushSharedToCloud(true);
  showToast(`💗 ${es()} görecek.`);
  eseBildir("💗", `${profileDisplayName()} seni düşünüyor`, { git: "ikimiz", tur: "" });
}

// ---- canlı kutular ----
const acikUrun = () => Object.entries(state.shared.alisveris || {}).flatMap(([g, l]) => (l || []).filter(x => x && !x.deleted && !x.done).map(x => ({ g, x })));
const faturalar = () => (state.shared.bills || []).filter(f => f && !f.deleted).map(f => { const vade = faturaVadesi(f, todayISO()); return { ...f, vade, amount: faturaTutari(f, vade?.ay) }; })
  .filter(f => f.vade && (f.vade.ay === todayISO().slice(0, 7) || f.vade.kalan <= 5)).sort((a, b) => a.vade.kalan - b.vade.kalan);
const planYemegi = () => (getYemekPlani()?.ogunler || []).filter(o => o.iso === todayISO() && !o.yendi?.[ben()]);
function sonrakiEtkinlik() { return (state.shared.events || []).filter(e => e && !e.deleted && e.date >= todayISO()).sort((a, b) => `${a.date}${a.time || ""}`.localeCompare(`${b.date}${b.time || ""}`))[0]; }
const KUTU = {
  spor: () => {
    const w = getWeeklyStats(), p = getGunProgrami(), yapildi = (state.spor.history || []).some(h => h && !h.deleted && h.date === todayISO());
    if (w.hafif) return { ikon: "🤸", ad: "Hareket", a: "Günün hareketleri", b: yapildi ? "Bugün yapıldı" : "Kısa ve hafif", d: "Aç", i: "kkSpor()" };
    return { ikon: "🏋️", ad: "Spor", a: state.spor.activeSession ? "Antrenman sürüyor" : yapildi ? "Bugün yapıldı ✓" : p.rest ? "Bugün dinlen" : `${p.title}, ${Math.round(p.dk || 60)} dk`, b: `Bu hafta ${w.gymDone} / ${w.gymGoal}`, d: state.spor.activeSession ? "Devam" : yapildi || p.rest ? "" : "▶ Başlat", i: "kkSpor()", renk: "#1d4ed8" };
  },
  liste: () => { const l = acikUrun(); return { ikon: "🛒", ad: "Liste", a: l.length ? `${l.length} ürün` : "Liste boş", b: l.slice(0, 3).map(x => x.x.text).join(", "), d: "+ Ekle", i: "kkPanel('liste')", p: "liste" }; },
  muzik: () => { const s = simdiNe(); let n = 0; try { n = hazirListe(s, ruhSimdi(s)).length; } catch {} return { ikon: "🎵", ad: "Müzik", a: s.ad, b: n ? `${n} şarkı hazır` : "Liste kuralım", d: n ? "▶ Çal" : "Aç", i: n ? "kkCal()" : "openApp('muzik')", renk: "#be185d" }; },
  beslenme: () => { const y = planYemegi()[0], n = getDayNutrition(todayISO()).day.meals?.length || 0; return { ikon: "🥗", ad: "Beslenme", a: y ? y.ad : n ? `${n} öğün yazıldı` : "Bugün öğün yok", b: y ? `Planda, ${y.ogun}` : "", d: "+ Öğün", i: "kkPanel('beslenme')", p: "beslenme" }; },
  ev: () => { const f = faturalar()[0], u = getUpcomingEvAlerts()[0], n = f ? f.vade.kalan : 0; return { ikon: "🏠", ad: "Ev ve araç", a: f ? f.name : u?.title || "Bekleyen yok", b: f ? (n < 0 ? `${-n} gün geçti` : n === 0 ? "Son gün bugün" : `${n} gün kaldı`) : u?.badge || "", d: f ? "Faturalar" : "Aç", i: f ? "kkPanel('ev')" : "openApp('ev')", p: f ? "ev" : "", renk: f && n <= 2 ? "#b45309" : "" }; },
  akilliev: () => { const o = evOzeti(), a = getSmartHomeAlerts(), y = smartHomeYasi(); return { ikon: "🔌", ad: "Akıllı ev", a: o.soz, b: smartHomeAnahtarBozuk() ? "Anahtar geçersiz, yenile" : y == null ? "" : y < 90 ? `${y} dk önce` : `${Math.round(y / 60)} saat önce`, d: "Yönet", i: "openApp('akilliev')", renk: a.some(x => x.urgent) ? "#be123c" : "" }; },
  etkinlik: () => { giseYukle(); const b = siradakiBilet(), a = acilislar().find(o => izlenen(o.x.id)), x = b || a ? null : sizeGore({ n: 1 })[0]?.x; return { ikon: "🎟️", ad: "Gişe", a: b ? b.title : a ? `${a.x.ad} satışa çıkıyor` : x ? x.ad : "Bu hafta ne var?", b: b ? `${kacGun(b.date) === 0 ? "Bu gece" : `${goreceli(b.date)} biletli`}` : a ? `${goreceli(a.sat)} ${anSaat(a.sat)}` : x ? "Size göre" : "", d: "Aç", i: "openApp('etkinlik')" }; },
  takvim: () => { const e = sonrakiEtkinlik(); return { ikon: "📅", ad: "Takvim", a: e ? e.title : "Yakında bir şey yok", b: e ? `${gunSozu(gunFark(e.date))}${e.time ? `, ${e.time}` : ""}` : "", d: "Aç", i: "openApp('takvim')" }; },
  film: () => { const o = getCoupleFilmMatches(), f = o[0] || (state.films || []).find(x => x.status === "izleyecegim"); return { ikon: "🎬", ad: "Film ve dizi", a: f ? f.title : "Listen boş", b: o.length ? "İkiniz de istiyorsunuz" : f ? "Listende" : "", d: "Bu akşam", i: "aksamAc()" }; }
};
const KUCUK = {
  vucut: () => ["⚖️", "Vücut", getProfileGoal().nazik && getPlanWeightRecord()?.kg ? `ort. ${tr(getPlanWeightRecord().kg, 1)} kg` : sonTarti() ? `${tr(sonTarti().kg, 1)} kg` : "Ölçüm yok"], mekan: () => ["🍽️", "Mekanlar", `${(state.places || []).filter(p => p && !p.deleted && p.status === "wishlist").length} yer`],
  kitap: () => { const b = (state.shared.books || []).filter(x => x && !x.deleted).find(x => x[ben()]?.status === "reading"); return ["📚", "Kitaplık", b ? b.title : "Raflarım"]; },
  seyahat: () => { const s = (state.shared.trips || []).filter(x => x && !x.deleted && (x.endDate || x.startDate || "") >= todayISO()).sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))[0]; return ["✈️", "Seyahat", s ? s.title : "Plan yok"]; },
  ikimiz: () => { const h = (state.shared.hal || []).find(x => x?.id === partnerProfileId() && Date.now() - x.updatedAt < 18 * 3600000); return ["💞", "İkimiz", h ? { yorgun: "Eşin yorgun", sakin: "Eşin sakin", keyifli: "Eşin keyifli", sana: "Seni istiyor" }[h.hal] || "Aç" : "Nasılsın?"]; },
  akis: () => ["⚡", "Akış", akisKutuSozu()], hava: () => { const h = simdikiHava(); return [h?.ikon || "⛅", "Hava", h ? `${h.derece}°` : "Bak"]; }, ps5: () => ["🎮", "PlayStation", ps5Oynanan()[0] ? ps5Oynanan()[0].ad : "Radar"], jarvis: () => ["🤖", "JARVIS", "Sohbet"]
};
// O an önemli olan kutu en üstte düğmesiyle tek satır olur; kutuların yeri hiç değişmez.
function buyukKutu() {
  const m = simdiDk(), a = akisKur(), f = faturalar()[0], e = sonrakiEtkinlik(), hafif = getWeeklyStats().hafif, sp = a.akis.find(x => x.tur === "spor");
  if (state.spor.activeSession || (!hafif && sp && sp.b - m <= 120)) return "spor";
  if (f && f.vade.kalan <= 1) return "ev";
  if (e && gunFark(e.date) <= 1) return "takvim";
  if (m < 600) return "muzik";
  if (m >= 1230) return "film";
  return hafif ? "beslenme" : "spor";
}
const guvenli = (f, y) => { try { return f(); } catch (e) { console.warn("Kutu:", e); return y; } };
export const kutuBilgi = (k) => (EK_KUTU[k] ? (([ikon, ad, a]) => ({ ikon, ad, a, b: "", p: k }))(guvenli(EK_KUTU[k], ["•", k, ""])) : KUTU[k] ? guvenli(KUTU[k], { ikon: "•", ad: k, a: "Aç", b: "" }) : (([ikon, ad, a]) => ({ ikon, ad, a, b: "", d: "Aç", i: `openApp('${k}')` }))(guvenli(KUCUK[k], ["•", k, ""])));
// Üç başlık; burada adı geçmeyen yeni kutu son gruba eklenir, hiçbiri görünmez kalmaz.
const GRUP = [
  ["Her gün", ["liste", "beslenme", "spor", "vucut", "akis", "muzik", "takvim", "defter"]],
  ["Keyif", ["film", "etkinlik", "ps5", "bar", "oyunlar", "tombala", "sahne", "kitap", "dunya", "disari", "ustalik"]],
  ["Ev ve plan", ["cuzdan", "ev", "akilliev", "hava", "jarvis", "seyahat", "mekan", "bitkisesi", "ikimiz", "evgrubu", "pazarlik"]]
];
const KISA_AD = { film: "Film", bitkisesi: "Bitkiler", oyunlar: "Oyunlar", cuzdan: "Harcama" };
function kutularHtml() {
  const gizli = new Set(state.config.hiddenModules || []), gorunur = (k) => !gizli.has(k) && (k !== "ps5" || isPs5EnabledForProfile());
  const hepsi = [...Object.keys(KUTU), ...Object.keys(KUCUK), ...Object.keys(EK_KUTU)], bilinen = new Set(GRUP.flatMap(g => g[1])), yeni = hepsi.filter(k => !bilinen.has(k));
  const grup = GRUP.map(([ad, l], i) => [ad, [...l, ...(i === GRUP.length - 1 ? yeni : [])].filter(k => hepsi.includes(k) && gorunur(k))]).filter(g => g[1].length);
  const kacak = guvenli(() => kacakKutu(grup.flatMap(g => g[1]), havaDurumu().simsek), ""), b = buyukKutu(), s = gorunur(b) ? kutuBilgi(b) : null;
  const git = (k, x) => (x.p ? `kkPanel('${x.p}')` : `openApp('${k}')`);
  return `<div class="kk-sade">${s ? `<div class="kk-simdi" onclick="${git(b, s)}"><span>${s.ikon}</span><div><b>${escapeHtml(s.a)}</b><small>${[s.ad, s.b].filter(Boolean).map(escapeHtml).join(", ")}</small></div>${s.d ? `<button type="button" onclick="event.stopPropagation();${s.i}">${s.d}</button>` : ""}</div>` : ""}
    ${grup.map(([ad, l]) => `<h3>${ad}</h3><div class="kk-grup">${l.map(k => { const x = kutuBilgi(k); return `<div class="kk-simge ${x.renk && x.renk !== "#1d4ed8" && x.renk !== "#be185d" ? "dikkat" : ""}" role="button" data-kutu="${k}" onclick="${git(k, x)}"><span>${x.ikon}</span><b>${escapeHtml(KISA_AD[k] || x.ad)}</b><small>${escapeHtml(x.a)}</small>${k === kacak ? kacakHtml() : ""}</div>`; }).join("")}</div>`).join("")}</div>`;
}
// Ortadaki JARVIS düğmesi: acilse nabız atar, söyleyecek sözü varsa rengi değişir.
export function jarvisHali() {
  if (uyarilar.some(u => u.urgent)) return "acil";
  return postaBana().length || fisiltiVar() || (simdiDk() >= 1200 && !bugunKonusuldu()) ? "soyle" : "";
}

// ---- alttan açılan panel ----
const yarimHtml = () => { const k = window.mutfakYarim?.(); return k ? `<div class="kk-is"><span class="kk-ik">👩‍🍳</span><div><b>${escapeHtml(k.ad)}</b><small>Pişirmeye devam, adım ${k.i}/${k.n}</small></div><button class="kk-d dolu" onclick="mutfakEller()">Devam</button></div>` : ""; };
const PANEL = {
  beslenme: () => {
    const y = planYemegi(), m = (getDayNutrition(todayISO()).day.meals || []).filter(x => x && !x.deleted);
    return { ad: "🥗 Beslenme", tam: "beslenme", ic: `<div class="kk-dugmeler"><button class="kk-d" onclick="kkSu(250)">+ 250 ml su</button><button class="kk-d" onclick="kkSu(500)">+ 500 ml su</button></div>${y.map(o => `<div class="kk-is"><span class="kk-ik">🍲</span><div><b>${escapeHtml(o.ad)}</b><small>Bugünün planı, ${escapeHtml(o.ogun)}</small></div><button class="kk-d" onclick="mutfakEller('plan','${escapeHtml(String(o.id))}')">👩‍🍳 Pişirelim</button><button class="kk-d dolu" onclick="kkYedim('${escapeHtml(String(o.id))}')">✓ Yedim</button></div>`).join("")}${yarimHtml()}${ogunGirisHtml()}${m.slice(-4).reverse().map(x => `<div class="kk-is bitti"><span class="kk-ik">✓</span><div><b>${escapeHtml(x.name || "Öğün")}</b><small>${tr(x.kcal || 0)} kcal, ${tr(x.protein || 0)} g protein</small></div></div>`).join("")}` };
  },
  liste: () => {
    const l = acikUrun();
    return { ad: "🛒 Alışveriş", tam: "liste", ic: `<div class="kk-ekle"><input id="kkUrunYaz" placeholder="Süt, ekmek, 6 yumurta" enterkeyhint="done" onkeydown="if(event.key==='Enter')kkUrunEkle()" /><button class="kk-d dolu" onclick="kkUrunEkle()">Ekle</button></div>${l.slice(0, 30).map(({ g, x }) => `<div class="kk-is"><button class="kk-kut" title="Alındı" onclick="kkAlindi('${g}', ${Number(x.id)})"></button><div><b>${escapeHtml(x.text)}</b></div><em>${escapeHtml(x.aisle || "")}</em></div>`).join("") || `<div class="kk-tamam">Listede ürün yok.</div>`}` };
  },
  ev: () => ({ ad: "🏠 Bekleyen faturalar", tam: "ev", ic: `<button class="kk-d tam" onclick="kkPanelKapat();parkAc()">🅿️ Park yerini kaydet</button>${faturalar().map(f => `<div class="kk-is"><span class="kk-ik">${f.kind === "Abonelik" ? "🔄" : "💡"}</span><div><b>${escapeHtml(f.name)}</b><small>${new Date(`${f.vade.gun}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}${f.amount ? `, ${tr(f.amount)} ₺` : ""}</small></div><button class="kk-d dolu" onclick="kkFatura(${Number(f.id)}, '${f.vade.ay}')">✓ Ödendi</button></div>`).join("") || `<div class="kk-tamam">Bekleyen fatura yok.</div>`}` })
};
export const kkPanelAcik = () => Boolean(panel);
export const kkPanelAdi = () => panel;
function panelCiz() {
  let k = el("kkPanel");
  if (!panel) { k?.remove(); document.body.classList.remove("kk-panel-acik"); return; }
  if (!k) {
    k = document.createElement("div");
    k.id = "kkPanel";
    k.innerHTML = `<div class="kk-perde" onclick="kkPanelKapat()"></div><div class="kk-cek" role="dialog"><div class="kk-tut"></div><div id="kkPanelIc"></div></div>`;
    document.body.appendChild(k);
    document.body.classList.add("kk-panel-acik");
    surukle(k.querySelector(".kk-cek"));
  }
  const p = (PANEL[panel] || EK_PANEL[panel])(), ic = el("kkPanelIc");
  preserveInputsDuring(ic, () => { ic.innerHTML = `<div class="kk-bas"><b style="font-size:18px;">${p.ad}</b><small></small><button class="kk-d" title="Kapat" onclick="kkPanelKapat()">✕</button></div>${p.ic}${p.tam ? `<button class="kk-d tam" onclick="kkTam('${p.tam}')">Tam ekranı aç</button>` : ""}`; });
}
// Pencere yalnız tepesindeki tutamaktan ve başlıktan çekilince kapanır; içerik oyun, çizim ve kaydırma içindir.
function surukle(c) {
  let bas = null, d = 0;
  c.addEventListener("touchstart", e => { bas = e.touches.length === 1 && e.target.closest(".kk-tut, #kkPanelIc > .kk-bas") && !e.target.closest("button, input, textarea") ? e.touches[0].clientY : null; d = 0; }, { passive: true });
  c.addEventListener("touchmove", e => { if (bas == null) return; d = Math.max(0, e.touches[0].clientY - bas); c.style.transform = d > 6 ? `translateY(${d}px)` : ""; }, { passive: true });
  c.addEventListener("touchcancel", () => { bas = null; c.style.transform = ""; });
  c.addEventListener("touchend", () => { if (bas != null && d > 110) kkPanelKapat(); else c.style.transform = ""; bas = null; });
}
export const evPanelleri = () => PANEL; // uygulama taraması hepsini bir kez çizer
export function kkPanel(ad) {
  if (!PANEL[ad] && !EK_PANEL[ad]) return;
  // Öğün formu beslenme ekranında da var; aynı kimlikli iki form birden durmasın.
  if (ad === "beslenme") { setNutritionDateToday(); const b = el("beslenme-content"); if (b) b.innerHTML = ""; }
  panel = ad;
  panelCiz();
  // JARVIS'le konuşurken açılan pencere konuşma ekranının üstünde durur; yoksa arkada görünmez kalır.
  el("kkPanel")?.classList.toggle("ustte", Boolean(el("canliEkran")));
}
export function kkPanelKapat() { if (panel === "miril") window.mirilSus?.(); panel = ""; panelCiz(); govdeCiz(); }
export function kkTam(ad) { kkPanelKapat(); window.openApp(ad); if (ad === "liste") window.setListMode("alisveris"); }
registerOgunPaneli(() => { if (panel !== "beslenme") return false; panelCiz(); return true; });

// ---- işler ----
export function kkIsBitir(gun, id) {
  const geri = completeTaskFromHome(gun, id), bitti = (state.shared.gorev?.[gun] || []).find(x => x.id === geri)?.done;
  kkCiz();
  if (bitti) showToast("✓ Bitti.", { undoLabel: "Geri al", onUndo: () => { gorevYeniden(gun, geri); kkCiz(); } });
}
export function kkBugune() { window.moveOverdueTasksToToday(); gecikenAcik = false; kokpitCiz(uyarilar); }
export function kkAc(ne) { if (ne === "gec") gecikenAcik = !gecikenAcik; else if (ne === "es") esIsleri = !esIsleri; else if (ne === "ozel") { if (!ozelAcik && ozelKapali()) { ozelAc(() => { ozelAcik = true; govdeCiz(); }); return; } ozelAcik = !ozelAcik; } else tumIsler = !tumIsler; govdeCiz(); }
export function kkKime() { kime = (kime + 1) % 3; if (panel) panelCiz(); govdeCiz(); }
export function kkIsEkle() {
  const i = el("kkIsYaz"), metin = i?.value.trim();
  if (!metin) { i?.focus(); return; }
  i.value = "";
  gorevEkle(metin, kimeDegeri());
  kkCiz();
}
export function kkUrunEkle() {
  const i = el("kkUrunYaz"), l = (i?.value || "").split(",").map(s => s.trim()).filter(Boolean).map(text => ({ text }));
  if (!l.length) return;
  i.value = "";
  if (!alisveriseEkle(l)) showToast("Zaten listede.");
  panelCiz();
}
export function kkAlindi(g, id) {
  const x = (state.shared.alisveris[g] || []).find(y => y.id === id);
  if (!x) return;
  x.done = true;
  x.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  panelCiz();
  showToast(`✓ ${x.text}`, { undoLabel: "Geri al", onUndo: () => { x.done = false; x.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(); panelCiz(); } });
}
export function kkFatura(id, ay) { toggleBillPaid(id, ay); panelCiz(); showToast("✓ Ödendi olarak işaretlendi.", { undoLabel: "Geri al", onUndo: () => { toggleBillPaid(id, ay); panelCiz(); } }); }
export function kkYedim(id) { const y = planYemegi().find(o => String(o.id) === id); if (y) { yemekYendi("plan", y.id, "ben"); panelCiz(); } }
export function kkSu(ml) { setNutritionDateToday(); addWater(ml); showToast(`💧 +${ml} ml`); if (panel) panelCiz(); }
export function kkSpor() {
  window.openApp("spor");
  if (!state.spor.activeSession && !getWeeklyStats().hafif) window.startWorkoutSession("G");
}
export function kkCal() { window.openApp("muzik"); window.hazirBaslat(true); }

// ---- çizim ----
let surukleniyor = false;
export function kkSuruklemeAyar(v) { surukleniyor = v; }
export function ortakPanelCiz() { if (ORTAK_PANEL.has(panel)) panelCiz(); }
export function kkCiz() { if (panel) panelCiz(); kokpitCiz(uyarilar); }
function govdeCiz() {
  const b = el("kkBugun");
  if (!b) return;
  if (!dolapMesgul()) preserveInputsDuring(b, () => { b.innerHTML = bugunHtml(); });
  dolapSurukle(b);
  el("kkBeden").innerHTML = bedenHtml();
  const fbL = fbBugunNotlari(Date.now(), () => govdeCiz());
  const fbHtml = fbL.length ? `<div class="pd-fb-not"><img class="pd-fb-logo" src="https://a.espncdn.com/i/teamlogos/soccer/500/436.png" alt="FB" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='inline'" /><span style="display:none">🟡</span><div class="pd-fb-satirlar">${fbL.map(m => `<div class="pd-fb-satir"><span>${m.ikon}</span><b>${escapeHtml(m.metin)}</b><small>${escapeHtml(m.rakip)}</small></div>`).join("")}</div></div>` : "";
  el("kkEs").innerHTML = esHtml() + fbHtml + parkSatiri();
  // Parmak bir kutuyu taşırken kutular yeniden çizilmez.
  if (!surukleniyor) el("kkKutular").innerHTML = kutularHtml();
  sehirCiz();
  zilCiz();
}
export function kokpitCiz(uyari = uyarilar) {
  uyarilar = uyari;
  if (!el("view-home")) return;
  gokCiz();
  yasayanCiz(ustVeri(an()));
  govdeCiz();
}
