// JARVIS'in uygulamadan okuduğu her şey. Her bölüm ayrı korunur: biri hata verse de diğerleri gelir.
// Gemini'ye ham sağlık ve para kaydı değil, özet gider.
import { satinSozu } from "./satin-veri.js?v=9.87.1";
import { rehberOku } from "./gezi-rehber.js?v=9.87.1";
import { eczaSozu } from "./ecza.js?v=9.87.1";
import { kurtarSozu } from "./kurtarma.js?v=9.87.1";
import { state, todayISO, profileDisplayName, partnerProfileId, currentMonthKey } from "./state.js?v=9.87.1";
import { getDayNutrition, gunHedefi, getProfileGoal, getPlanWeightRecord } from "./beslenme.js?v=9.87.1";
import { mikroOzet, kisiTuru } from "./mikro.js?v=9.87.1";
import { getWeeklyStats, getWeeklySleepStats } from "./spor.js?v=9.87.1";
import { getGunProgrami, getHazirlik, getHedefDurumu } from "./program.js?v=9.87.1";
import { getYemekPlani } from "./mutfak.js?v=9.87.1";
import { getUpcomingEvAlerts } from "./ev.js?v=9.87.1";
import { loadSmartHomeData, getSmartHomeAlerts, smartHomeYasi, evOzeti, lunaDurumu, bakimTahmini, odaAdlari } from "./akilliev.js?v=9.87.1";
import { getPendingTasks } from "./liste.js?v=9.87.1";
import { getUpcomingEventAlerts } from "./etkinlik.js?v=9.87.1";
import { getForecastForDate } from "./hava.js?v=9.87.1";
import { bitkiOzeti } from "./bitki-bakim.js?v=9.87.1";
import { getPlantAlerts } from "./bitki.js?v=9.87.1";
import { getExpiringMedicineAlerts } from "./ilac.js?v=9.87.1";
import { ruhlar, ruhTanim, simdiNe } from "./dinle.js?v=9.87.1";
import { gunEkle, hatirlatmaGecti, TEKRAR } from "./brifing.js?v=9.87.1";
import { tekil, seriSozu } from "./tekrar.js?v=9.87.1";
import { hedefSozu, baglantilar, postaListe, sistemDurumu } from "./jarvis-beyin.js?v=9.87.1";
import { projeler, projeSozu, aliskanliklar, kisiOzeti } from "./jarvis-zihin.js?v=9.87.1";
import { randevular, randevuSozu } from "./randevu.js?v=9.87.1";
import { akisSozu } from "./gun-akisi.js?v=9.87.1";
import { okuduklari } from "./akis-ilgi.js?v=9.87.1";
import { deneyDurumu } from "./dedektif.js?v=9.87.1";
import { maceraBu, maceraSeri } from "./macera.js?v=9.87.1";
import { ustalikSozu } from "./ustalik.js?v=9.87.1";
import { bobSiradaki } from "./ustabob.js?v=9.87.1";
import { ozelKapali } from "./security.js?v=9.87.1";
import { cuzdanOzeti } from "./cuzdan.js?v=9.87.1";
import { defterOzeti } from "./defter.js?v=9.87.1";
import { hediyeOzeti } from "./hediye.js?v=9.87.1";
import { takimBilgisi } from "./mac.js?v=9.87.1";
import { surprizOzeti, kararGecmisi, ikiDil } from "./jarvis-huy.js?v=9.87.1";
import { EKRANLAR } from "./jarvis-is.js?v=9.87.1";
import { giseSozu } from "./gise-sor.js?v=9.87.1";
import { psSozu } from "./ps-sor.js?v=9.87.1";
import { platformAdi } from "./film-ortak.js?v=9.87.1";

const KILITLI = "(kilitli, içeriğini bilmiyorsun; kişi Bana Özel'in kilidini açınca görürsün)";
const kisa = (s, n = 60) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
const say = (l, n, oku = (x) => x) => `${l.slice(0, n).map(oku).join(", ")}${l.length > n ? ` (+${l.length - n})` : ""}`;

let basliklar = [];
async function gundem() {
  if (!basliklar.length) {
    const r = await fetch("./data/feed.json", { cache: "no-store" });
    basliklar = ((await r.json()).cards || []).slice(0, 8).map(c => `[${c.category}] ${kisa(c.title, 90)}: ${kisa(c.summary, 160)}`);
  }
  return basliklar.join(" || ");
}

// Akış'ın son baskısı; bir günden eskiyse verilmez.
function gazeteSozu() {
  try {
    const k = JSON.parse(localStorage.getItem("arslanlife_akis_baski"));
    return k?.ozet?.length && Date.now() - Date.parse(`${k.kimlik.slice(0, 10)}T12:00:00`) < 36 * 3600000 ? k.ozet.join(" | ") : "";
  } catch { return ""; }
}
const BOLUM = {
  "SATIN ALMA VE EVDEKİ EŞYALAR (karar uygulamanın hesabıdır, sorulunca onu ve nedenini söyle; burada olmayan fiyatı uydurma)": () => satinSozu(),
  "VÜCUT": () => { const w = getPlanWeightRecord(); return w?.kg ? `${w.kg} kg` : ""; },
  "BESLENME BUGÜN": () => {
    const { day, totals: t } = getDayNutrition(todayISO()), h = gunHedefi(), pg = getProfileGoal(), m = mikroOzet(todayISO(), kisiTuru(pg));
    return `${t.kcal}/${h.kcal} kcal, protein ${t.protein}/${h.protein} g, karb ${t.carbs}/${h.carbs} g, yağ ${t.fat}/${h.fat} g, su ${t.waterMl}/${h.waterMl || 0} ml. Öğünler: ${say(day.meals || [], 10, x => `${kisa(x.name, 50)} (${x.kcal} kcal, ${x.protein} g P)`) || "yok"}.${m.eksik.length && (day.meals || []).length ? ` Düşük kalan: ${m.eksik.slice(0, 4).join(", ")}.` : ""}`;
  },
  "BUGÜNKÜ YEMEK PLANI": () => say((getYemekPlani()?.ogunler || []).filter(o => o.iso === todayISO()), 6, o => `${o.ogun}: ${o.ad}`),
  "SPOR": () => {
    if (state.spor.activeSession) return `ŞU AN ANTRENMANDA: ${state.spor.activeSession.title}`;
    const w = getWeeklyStats();
    if (w.hafif) return `Hafif hareket: bu hafta ${w.activeDays} gün, ${w.totalMinutes} dk`;
    const p = getGunProgrami(), h = getHazirlik(), g = getHedefDurumu();
    return `Bu hafta salon ${w.gymDone}/${w.gymGoal}, pilates ${w.counts.Pilates}/${w.targets.Pilates}. Bugünün programı: ${p.rest ? "dinlenme" : `${p.title}, ~${p.dk} dk`}.${h.seviye !== "eksik" ? ` Hazırlık ${h.puan}/100.` : ""}${g ? ` 12 haftalık hedef: ${g.ad} ${g.kg} kg, %${g.yuzde}${g.geride ? ", geride" : ""}.` : ""}`;
  },
  "UYKU": () => { const s = getWeeklySleepStats(); return s.avgHours ? `7 gün ortalaması ${s.avgHours} saat, hedef ${s.target}` : ""; },
  "BUGÜNÜN KALAN AKIŞI": () => akisSozu(),
  "GİZLİ SÜRPRİZLER (yalnız kişi sürprizden söz ederse an)": () => ozelKapali() ? KILITLI : surprizOzeti(),
  "HEDİYE DEFTERİ (gizli; yalnız kişi hediyeden söz ederse an, verilmişi yeniden önerme)": () => ozelKapali() ? KILITLI : hediyeOzeti(),
  "TARİF DEFTERİ": () => say((state.shared.tarifler || []).filter(t => t && !t.deleted), 15, t => kisa(t.ad, 40)),
  "SÜREN DENEME": () => { const d = deneyDurumu(); return d ? `${d.ad}, ${d.bitti ? `bitti${d.fark ? ` (${d.fark})` : ""}, kişiye nasıl geçtiğini sor` : `${d.gun}. gün / 3`}` : ""; },
  "HAFTANIN GÖREVİ": () => { const m = maceraBu(); return m ? `${kisa(m.ad, 110)} (${m.durum === "bitti" ? "yapıldı" : "yapılmadı"}, ${maceraSeri()} hafta üst üste)` : ""; },
  "AYIN USTALIĞI (ikisinin birlikte öğrendiği beceri)": () => ustalikSozu(),
  "ÖNCEKİ KARARLARIN VE KİŞİNİN TEPKİSİ": () => kararGecmisi(),
  "PROJELER": () => projeler().map(projeSozu).join("; "),
  "ALIŞKANLIKLAR": () => aliskanliklar().map(x => x.metin).join(" "),
  "HEDEFLER": () => (state.jarvis.hedefler || []).map(hedefSozu).join("; "),
  "GÖZLENEN BAĞLANTILAR (sebep değil)": () => baglantilar().join(" "),
  "İPHONE TAKVİMİ (dolu saatler)": () => say((state.jarvis.takvim || []).filter(t => t.gun >= todayISO()), 20, t => `${t.gun} ${t.bas ? `${t.bas}-${t.bit}` : "tam gün"}${t.ad ? ` ${kisa(t.ad, 40)}` : ""}`),
  "EŞİNE BIRAKTIĞIN NOTLAR": () => say(postaListe().filter(p => p.kimden === (state.config.profile || "alperen")).slice(-4), 4, p => `"${kisa(p.metin)}" → ${p.cevap ? kisa(p.cevap) : "cevap yok"}`),
  "JARVIS BUGÜN NE YAPTI": () => say((state.jarvis.gunluk || []).filter(g => new Date(g.ts).toDateString() === new Date().toDateString() && !g.geriAlindi), 10, g => kisa(g.metin)),
  "SİSTEM ARIZASI": () => sistemDurumu().filter(x => !x.ok).map(x => `${x.ad}: ${x.soz}`).join("; "),
  "HATIRLATMALAR": () => say((state.jarvis.hatirlatma || []).filter(h => !hatirlatmaGecti(h, Date.now())), 10, h => `${kisa(h.metin)} [${h.tekrar ? TEKRAR[h.tekrar] : h.tarih} ${h.saat}]`),
  "HAVA": () => [0, 1, 2].map(n => { const g = gunEkle(todayISO(), n), h = getForecastForDate(g); return h ? `${["bugün", "yarın", "öbür gün"][n]} ${h.min}/${h.max}°, ${h.label}, yağış %${h.rainProb}` : ""; }).filter(Boolean).join("; "),
  "ALIŞVERİŞ LİSTESİ": () => say(Object.values(state.shared.alisveris || {}).flat().filter(x => x && !x.deleted && !x.done), 25, x => kisa(x.text, 40)) || "boş",
  "AÇIK GÖREVLER": () => say(getPendingTasks(), 20, x => `${kisa(x.text)} [${x.date}, ${x.assignee || "İkimiz"}${x.isVirtualRoutine ? ", tekrarlayan" : ""}]`) || "yok",
  "ÖZEL GÖREVLER": () => ozelKapali() ? KILITLI : say((state.personalTasks || []).filter(t => t && !t.done && !t.deleted), 8, t => kisa(t.text)),
  "KİŞİNİN HARCAMA ALIŞKANLIĞI": () => ozelKapali() ? KILITLI : cuzdanOzeti(),
  "KİŞİNİN DEFTERİ (açık konular || satırlar)": () => ozelKapali() ? KILITLI : defterOzeti(20),
  "RANDEVULAR": () => tekil(randevular()).filter(e => e.date >= gunEkle(todayISO(), -30)).sort((a, b) => a.date.localeCompare(b.date)).slice(-12).map(e => `${randevuSozu(e)}${seriSozu(e) ? ` [${seriSozu(e)}]` : ""}`).join("; "),
  "PLANLAR VE ETKİNLİKLER (tekrarlayanın yalnız sıradaki günü yazılı)": () => say(tekil((state.shared.events || []).filter(e => e && !e.deleted && !e.randevu && e.date >= todayISO())).sort((a, b) => `${a.date}${a.time || ""}`.localeCompare(`${b.date}${b.time || ""}`)), 14, e => `${e.date} ${e.time || ""} ${kisa(e.title)}${[seriSozu(e), e.kime, e.sure ? `${e.sure} dk` : "", kisa(e.venue || "", 40), kisa(e.kisi || "", 40)].filter(Boolean).map((x, i) => `${i ? ", " : " ["}${x}`).join("")}${seriSozu(e) || e.kime || e.sure || e.venue || e.kisi ? "]" : ""}`),
  "BİTKİLER": () => bitkiOzeti(),
  "YAKLAŞANLAR": () => say([...getUpcomingEvAlerts(), ...getUpcomingEventAlerts(), ...getExpiringMedicineAlerts(), ...getPlantAlerts(), ...getSmartHomeAlerts()], 12, a => `${kisa((a.title || a.text || "").replace(/\s*\([\d.,]+ ₺\)/, ""), 70)} (${a.badge || ""})`),
  "BU AYIN HARCAMASI": () => { if (ozelKapali()) return KILITLI; const t = (state.shared.expenses || []).filter(e => e && !e.deleted && String(e.date || "").startsWith(currentMonthKey())).reduce((s, e) => s + (Number(e.amount) || 0), 0); return t ? `yaklaşık ${Math.round(t / 100) * 100} ₺` : ""; },
  "EŞİN GÜNÜ": () => {
    const g = state.partnerBeslenme, m = g?.days?.[todayISO()]?.meals || [];
    return m.length ? `${profileDisplayName(partnerProfileId())}: ${m.reduce((t, x) => t + (Number(x.kcal) || 0), 0)} kcal, ${m.reduce((t, x) => t + (Number(x.protein) || 0), 0)} g protein (${say(m, 5, x => kisa(x.name, 30))})` : "";
  },
  "İKİNİZİN DİLİ (aralarındaki lakap ve şakalar; söylerlerse anla, yerinde ve seyrek kullan)": () => say(ikiDil(), 20, d => `"${kisa(d.soz, 40)}" = ${kisa(d.anlam, 90)}`),
  "FİLM LİSTESİ": () => say((state.films || []).filter(f => f.status === "izleyecegim"), 8, f => { const p = [...new Set((f.providers || []).filter(x => x?.type !== "kiralik").map(x => platformAdi(x.name)).filter(Boolean))]; return `${kisa(f.title, 40)}${p.length ? ` (${p.join(", ")})` : ""}`; }),
  "ETKİNLİK VE BİLET (nereye gidelim, bu akşam ne var, bilet soruları; seçenek için etkinlik_bul)": () => giseSozu(),
  "PLAYSTATION (oyun, fiyat, PS Plus soruları; bir oyunun ayrıntısı gerekirse oyun_sor, kupa ve platin için kupa_sor)": () => psSozu(),
  "BİLGİ KARTLARI (yalnız başlıkları, içeriğini bilmezsin; istenirse kart_kopyala)": () => say((state.shared.quickCards || []).filter(c => c && !c.deleted), 20, c => kisa(c.label, 40)),
  "KİTAPLAR": () => say((state.shared.books || []).filter(b => b && !b.deleted), 6, b => kisa(b.title, 40)),
  "GİDİLECEK MEKANLAR": () => say((state.places || []).filter(p => p && !p.deleted && p.status === "wishlist"), 8, p => `${kisa(p.name, 40)}${p.city ? ` (${p.city})` : ""}`),
  "GEZİLER": () => say((state.shared.trips || []).filter(t => t && !t.deleted && (t.endDate || t.startDate) >= todayISO()), 4, t => { const r = rehberOku(t.id), g = r?.gun.find(x => x.tarih === todayISO()); return `${kisa(t.title, 40)} ${t.startDate} - ${t.endDate}${r ? ", rehberi hazır" : ""}${g ? `, bugünün durakları: ${g.l.map(d => `${d.t} ${kisa(r.yer.find(y => y.id === d.y)?.ad, 40)}${d.bitti ? " (bitti)" : ""}`).join(", ")}` : ""}`; }),
  "MÜZİK": () => `şu an: ${simdiNe().ad}; ruh halleri: ${ruhlar().map(k => ruhTanim(k).ad).join(", ")}`,
  "TADİLAT": () => say(state.shared.ustaBob?.projects || [], 3, p => { const s = bobSiradaki(p); return `${kisa(p.title, 40)}${s ? `, sıradaki adım ${s.no}/${s.top}: ${kisa(s.metin, 120)}` : ""}`; }),
  "EV CİHAZLARI": async () => {
    const d = (await loadSmartHomeData(false))?.devices || {}, oda = odaAdlari(), y = smartHomeYasi(), luna = lunaDurumu();
    const l = Object.values(d).filter(x => x.connected).map(x => `${x.summary}${x.donuk ? ` (değerler ${x.donuk.slice(0, 10)} tarihinden beri değişmedi, güncel sayma)` : ""}: ${(x.metrics || []).join(", ")}`);
    if (!l.length) return "veri yok";
    l.unshift(`${y} dakika önceki bilgi, genel durum: ${evOzeti().soz}`);
    if (luna.o.visits_avg) l.push(`Luna'nın olağan tuvalet sayısı günde ${luna.o.visits_avg}, son 24 saatte ${luna.o.visits_24h}`);
    if (oda.length) l.push(`süpürgenin tanıdığı odalar: ${oda.join(", ")}`);
    l.push(`bakım: ${bakimTahmini().filter(b => b.kalan != null).slice(0, 5).map(b => `${b.ad} ${b.kalan} gün`).join(", ")}`);
    return l.join("; ");
  }
};

// İkisi birden dinlerken yalnız kişinin kendine ait bölümler okunmaz: sürpriz, hediye, özel görev, beden, takvim, kararlar.
// Kapıya (uygulama kapalıyken konuşma) gitmeyenler: cevap yüksek sesle okunuyor, yanında başkası olabilir.
const KAPIDA_YOK = /^(GİZLİ|HEDİYE|ÖZEL|KİŞİNİN (HARCAMA|DEFTERİ)|BU AYIN HARCAMASI|ÖNCEKİ KARAR|SİSTEM|JARVIS BUGÜN|TADİLAT|BİLGİ KARTLARI)/;
// Kişinin Gemini'ye göndermeyi kapatabildiği alanlar (jarvis.kapali = { alan: true }).
export const DIS_ALAN = {
  beden: { ad: "🏋️ Beden, spor, uyku, beslenme", re: /^(VÜCUT|BESLENME|BUGÜNKÜ YEMEK|SPOR|UYKU|SÜREN DENEME|GÖZLENEN)/ },
  para: { ad: "💳 Para ve satın alma", re: /^(KİŞİNİN HARCAMA|BU AYIN HARCAMASI|SATIN ALMA)/ },
  plan: { ad: "📅 Ajanda, görev, liste", re: /^(BUGÜNÜN KALAN|İPHONE|HATIRLATMA|ALIŞVERİŞ|AÇIK GÖREV|RANDEVU|ETKİNLİK|PLANLAR VE|YAKLAŞAN|PROJE|GEZİ|HEDEFLER|ALIŞKANLIK)/ },
  ozel: { ad: "🔒 Sürpriz, hediye, defter, özel görev", re: /^(GİZLİ|HEDİYE|ÖZEL|KİŞİNİN DEFTERİ)/ },
  es: { ad: "💞 Eşin günü ve notlar", re: /^(EŞİN|EŞİNE|İKİNİZİN|HAFTANIN GÖREVİ|AYIN USTALIĞI)/ },
  ev: { ad: "🏠 Ev, cihazlar, bitkiler", re: /^(EV CİHAZ|BİTKİ|TADİLAT|BİLGİ KART|TARİF)/ },
  zevk: { ad: "🎬 Film, kitap, müzik, oyun, mekan", re: /^(FİLM|KİTAP|MÜZİK|ŞU AN OYNA|PLAYSTATION|GİDİLECEK)/ }
};
// Günün iş özeti her alandan söz taşır: bir alan kapalıysa o da gitmez.
const disKapali = (ad) => (/^JARVIS BUGÜN/.test(ad) && Object.values(state.jarvis?.kapali || {}).some(Boolean)) || Object.entries(DIS_ALAN).some(([k, a]) => state.jarvis?.kapali?.[k] && a.re.test(ad));
// Ayarlar ekranı için: bir alanda şu an gerçekten ne gittiği, kapalı olsa da.
export async function disAlanMetni(k) {
  const l = await Promise.all(Object.entries(BOLUM).filter(([ad]) => DIS_ALAN[k].re.test(ad)).map(async ([ad, oku]) => { try { const v = await oku(); return v ? `${ad.replace(/\s*\(.*\)$/, "")}: ${v}` : ""; } catch { return ""; } }));
  return l.filter(Boolean).join("\n");
}
const KISISEL = /^(VÜCUT|UYKU|GİZLİ|HEDİYE|SÜREN|ÖNCEKİ KARAR|ALIŞKANLIK|HEDEFLER|GÖZLENEN|İPHONE|KİŞİNİN|EŞİNE|JARVIS BUGÜN|HATIRLATMA|ÖZEL)/;
export async function jarvisBilgi(soru = "", { ortak = false, disari = false } = {}) {
  const satirlar = await Promise.all(Object.entries(BOLUM).filter(([ad]) => !(ortak && KISISEL.test(ad)) && !(disari && KAPIDA_YOK.test(ad)) && !disKapali(ad)).map(async ([ad, oku]) => {
    try { const v = await oku(); return v ? `${ad}: ${v}` : ""; } catch (e) { console.warn("JARVIS bilgi:", ad, e); return ""; }
  }));
  if (/gündem|haber|akış|dünyada|ülkede|bugün ne oldu|neler oldu/i.test(soru)) try { satirlar.push(`GÜNDEM ("bugün ne oldu" denirse en önemlileri 5 cümlede anlat, sonraki soruları buradan cevapla): ${gazeteSozu() || await gundem()}`); } catch {}
  if (/oku(?:du|muş|r)|haber|akış|neydi|hatırl|yazı/i.test(soru)) try { const o = okuduklari(soru); if (o) satirlar.push(`AKIŞ'TA OKUDUKLARI (sorarsa bul, tarihini ve bağlantısını söyle): ${o}`); } catch (e) { console.warn("JARVIS okuma arşivi:", e); }
  try { const k = kurtarSozu(soru); if (k) satirlar.push(`MUTFAK KAZASI (kişi yemeği kurtarmak istiyor, cevabı buradan ver): ${k}`); } catch (e) { console.warn("JARVIS mutfak:", e); }
  try { const e = eczaSozu(soru); if (e) satirlar.push(`EVDEKİ İLAÇ DOLABI (kişi şikâyetini söyledi): ${e}`); } catch (e) { console.warn("JARVIS ecza:", e); }
  try { const k = kisiOzeti(soru); if (k) satirlar.push(`TANIDIKLAR: ${k}`); } catch (e) { console.warn("JARVIS kişiler:", e); }
  try {
    const j = state.jarvis || {}, m = await Promise.race([takimBilgisi([soru, ...(j.notlar || []).map(n => n.metin), j.portre, ...(j.messages || []).filter(x => x.role === "user").slice(-20).reverse().map(x => x.text), ...(j.sohbetler || []).slice(0, 8).map(x => x.ozet)]), new Promise(t => setTimeout(t, 3500))]);
    if (m) satirlar.push(`TAKIMININ FİKSTÜRÜ (internetten, güncel; uygulamanın takvimi değildir, sorulmadıkça söz etme): ${m}`);
  } catch (e) { console.warn("JARVIS fikstür:", e); }
  const kapali = Object.entries(DIS_ALAN).filter(([k]) => state.jarvis?.kapali?.[k]).map(([, a]) => a.ad);
  if (kapali.length) satirlar.push(`KİŞİNİN SANA KAPATTIĞI ALANLAR (sorarsa Ayarlar'dan açabileceğini söyle): ${kapali.join(", ")}`);
  const d = new Date();
  satirlar.unshift(`ŞU AN: ${d.toLocaleString("tr-TR", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })} (${todayISO()})`,
    `GELECEK GÜNLER: ${[1, 2, 3, 4, 5, 6, 7].map(n => { const g = gunEkle(todayISO(), n); return `${new Date(`${g}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "long" })}=${g}`; }).join(", ")}`,
    `KONUŞAN: ${profileDisplayName()} (eşi ${profileDisplayName(partnerProfileId())})`);
  return satirlar.filter(Boolean).join("\n");
}

// "Bunu yarına al" gibi sözler için açık ekrandaki yazı. Sağlık ve para ekranlarının yazısı gönderilmez.
const GIZLI_EKRAN = ["vucut", "ev"];
export function ekranBilgisi(ekran) {
  if (!EKRANLAR[ekran]) return "";
  if (GIZLI_EKRAN.includes(ekran)) return EKRANLAR[ekran];
  const v = document.getElementById(`view-${ekran}`), ust = window.innerHeight, l = [];
  let n = 0;
  v?.querySelectorAll("*").forEach(e => {
    if (n > 900 || !e.childNodes.length || ["SCRIPT", "STYLE", "BUTTON", "SELECT", "OPTION"].includes(e.tagName)) return;
    const t = [...e.childNodes].filter(c => c.nodeType === 3).map(c => c.textContent.trim()).filter(Boolean).join(" ");
    if (!t) return;
    const r = e.getBoundingClientRect();
    if (r.height && r.bottom > 0 && r.top < ust) { l.push(t); n += t.length; }
  });
  return `${EKRANLAR[ekran]}. Ekranda görünen: ${l.join(" | ").slice(0, 900)}`;
}
