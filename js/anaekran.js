// Kokpit ana ekran: gökyüzü ve o anın cümlesi, gün yayı, tek iş listesi, beden halkaları, eş satırı, canlı kutular.
// Kutuya dokununca panel alttan açılır; iş ana ekrandan çıkmadan biter. Klasik ekran #klasikEv içinde durur.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=8.32.0";
import { isPs5EnabledForProfile } from "./ps5.js?v=8.32.0";
import { pushSharedToCloud } from "./firebase.js?v=8.32.0";
import { preserveInputsDuring, showToast } from "./ui.js?v=8.32.0";
import { getDayNutrition, gunHedefi, addWater, setNutritionDateToday, ogunGirisHtml, registerOgunPaneli } from "./beslenme.js?v=8.32.0";
import { getWeeklyStats } from "./spor.js?v=8.32.0";
import { getGunProgrami } from "./program.js?v=8.32.0";
import { akisKur, duzenOku, saatYaz } from "./gun-akisi.js?v=8.32.0";
import { getPendingTasks, alisveriseEkle, completeTaskFromHome } from "./liste.js?v=8.32.0";
import { getPregnancyProgress, ensurePregnancyState, toggleSupplementToday } from "./gebelik.js?v=8.32.0";
import { smartHomeYasi, smartHomeAnahtarBozuk, getSmartHomeAlerts, toggleBillPaid, getUpcomingEvAlerts } from "./ev.js?v=8.32.0";
import { getCoupleFilmMatches } from "./film.js?v=8.32.0";
import { getYemekPlani, yemekYendi } from "./mutfak.js?v=8.32.0";
import { hazirListe, ruhSimdi, simdiNe } from "./dinle.js?v=8.32.0";
import { saatlikYagis, simdikiHava, gunesSaati } from "./hava.js?v=8.32.0";
import { gunEkle } from "./brifing.js?v=8.32.0";
import { maceraBu } from "./macera.js?v=8.32.0";
import { bugunKonusuldu } from "./canli.js?v=8.32.0";
import { fisiltiVar } from "./fisilti.js?v=8.32.0";
import { kilik, kilikSoz } from "./kostum.js?v=8.32.0";
import { EK_PANEL, EK_KUTU } from "./panel.js?v=8.32.0";
import { hayalet, hayaletSatiri } from "./anlatan.js?v=8.32.0";
import { sehirCiz } from "./sehir.js?v=8.32.0";
import { eseBildir, postaBana } from "./jarvis-beyin.js?v=8.32.0";

const SAKLA = "arslanlife_klasik_ev";
let panel = "", tumIsler = false, gecikenAcik = false, esIsleri = false, kime = 0, uyarilar = [];
const el = (id) => document.getElementById(id);
const tr = (n, k = 0) => (Math.round(n * 10 ** k) / 10 ** k).toLocaleString("tr-TR");
const ben = () => state.config.profile || "alperen";
const es = () => profileDisplayName(partnerProfileId());
const dk = (s) => { const m = String(s || "").match(/^(\d{1,2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const simdiDk = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const gunFark = (iso) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${todayISO()}T12:00:00Z`)) / 86400000);
const gunSozu = (n) => (n <= 0 ? "bugün" : n === 1 ? "yarın" : `${n} gün sonra`);
export const klasikMi = () => { try { return localStorage.getItem(SAKLA) === "1"; } catch { return false; } };
export function klasikDegistir() {
  try { localStorage.setItem(SAKLA, klasikMi() ? "0" : "1"); } catch {}
  showToast(klasikMi() ? "Klasik ana ekran açık." : "Yeni ana ekran açık.");
  window.goHome();
  kokpitCiz(uyarilar);
}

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
  kutu.innerHTML = `${bulut ? `<i class="kk-bulut"></i>` : gece ? `<i class="kk-yildiz"></i>` : ""}${yagmur ? `<i class="kk-yagmur"></i>` : kar ? `<i class="kk-kar"></i>` : ""}`;
}

// ---- o an: tek cümle, tek düğme. Kural tabanlıdır, internet beklemez. ----
function yagmurSozu() {
  const s = new Date().getHours(), y = saatlikYagis(todayISO()), i = y.findIndex((p, k) => k > s && k <= 23 && p >= 60);
  return i > 0 && !((y[s] || 0) >= 60) ? `Saat ${i} civarı yağış bekleniyor.` : "";
}
function an() {
  const m = simdiDk(), d = duzenOku(), a = akisKur(), gebe = getWeeklyStats().isPregnancy, dow = new Date().getDay(), yagmur = yagmurSozu(), isGunu = d.isGun.includes(dow);
  const sirada = a.akis.find(x => x.b > m), spor = a.akis.find(x => x.tur === "spor"), ad = profileDisplayName();
  if (state.spor.activeSession) return { soz: `Antrenmanın sürüyor: ${state.spor.activeSession.title}.`, d: "🏋️ Devam et", i: "openApp('spor')" };
  const etk = a.akis.find(x => x.tur === "etkinlik" && x.b > m && x.b - m <= 90);
  if (etk) return { soz: `${etk.ad} ${etk.b - m < 60 ? `${etk.b - m} dakika sonra` : `saat ${saatYaz(etk.b)}’te`}. ${yagmur}`, d: "📅 Ayrıntıya bak", i: "openApp('etkinlik')" };
  if (m >= 300 && m < Math.max(600, isGunu ? dk(d.isBas) + 30 : 600)) {
    const u = Number(state.spor.sleep?.logs?.[todayISO()]?.hours) || 0;
    return { soz: `Günaydın ${ad}. ${yagmur || (u ? `${tr(u, 1)} saat uyudun.` : sirada ? `İlk durağın ${saatYaz(sirada.b)}, ${sirada.ad}.` : "Bugün takvimin boş.")}`, ...(gebe ? { d: "💊 Takviyelerim", i: "kkPanel('gebelik')" } : isGunu ? { d: "▶ Yola çık, müziği başlat", i: "kkCal()" } : { d: "☀️ Günümü göster", i: "jarvisGunAc()" }) };
  }
  if (spor && spor.b - m <= 75) return { soz: gebe ? `Kısa bir hareket molası iyi gelir: ${spor.e - spor.b} dakika.` : `Spor vakti yaklaşıyor. ${spor.ad.replace(/ \(.*/, "")}, ${spor.e - spor.b} dakika. ${yagmur}`, d: gebe ? "🤸 Hareketleri aç" : "🏋️ Başlat", i: "kkSpor()", d2: "Yarım saat ertele", i2: "jarvisGunDegis('uzadi')" };
  const { totals } = getDayNutrition(todayISO()), t = gunHedefi();
  if (m >= a.yat - 75 || m < 300) {
    const y = getPendingTasks().filter(x => x.date === gunEkle(todayISO(), 1) && benimMi(x)).length;
    return { soz: `Bugünlük bu kadar yeter. ${y ? `Yarın seni ${y} iş bekliyor.` : "Yarın için kayıtlı işin yok."}`, d: "🌙 İyi geceler de", i: "askJarvisQuick('İyi geceler', 'ev')" };
  }
  if (m >= 1080 && !a.akis.every(x => x.tur !== "yemek")) {
    const p = Math.round((t.protein || 0) - totals.protein);
    return { soz: p > 15 ? `Akşam yemeği vakti. Proteinde ${p} g açığın var.` : "Akşam yemeği vakti. Bugün protein hedefin tamam.", d: "🍽️ Öğün ekle", i: "kkPanel('beslenme')", d2: "Ne yesem?", i2: "askJarvisQuick('Akşam ne yesem? Benim yerime karar ver', 'ev')" };
  }
  if (m >= 1200 && !bugunKonusuldu()) return { soz: `Günün nasıldı ${ad}? İki dakika anlat, gerisini ben yazayım.`, d: "🎙️ Akşam sohbeti", i: "canliAc('aksam')", d2: "Bu akşam ne yapalım?", i2: "aksamAc()" };
  const g = maceraBu();
  if ([0, 6].includes(dow) && g?.durum === "acik") return { soz: `Hafta sonu ikinizin. Göreviniz: ${g.ad}.`, d: `${g.ikon} Göreve bak`, i: "jarvisMaceraAc()" };
  if (m >= 1080) return { soz: `Akşam senin ${ad}. ${yagmur}`, d: "🌙 Bu akşam ne yapalım?", i: "aksamAc()" };
  return sirada ? { soz: `Sırada ${sirada.ad}, saat ${saatYaz(sirada.b)}. ${yagmur}`, d: "☀️ Günümü göster", i: "jarvisGunAc()" } : { soz: `Önün açık ${ad}. ${yagmur || "Bugün için başka durak yok."}`, d: "🎲 Benim yerime karar ver", i: "askJarvisQuick('Şimdi ne yapsam? Benim yerime karar ver', 'ev')" };
}

// ---- gün şeridi: gerçek gün ışığı, süresi kadar yer tutan bloklar, şu an ve sıradaki duraklar ----
const RENK = { is: "is", takvim: "is", etkinlik: "etk", spor: "spor", yemek: "yem", mesgul: "is", hatirlatma: "hat" };
const kalanSozu = (n) => (n < 60 ? `${n} dk` : n < 180 && n % 60 ? `${Math.floor(n / 60)} sa ${n % 60} dk` : `${Math.round(n / 60)} sa`);
function yay() {
  const m = simdiDk(), d = duzenOku(), bas = Math.min(420, Math.floor(dk(d.uyan) / 60) * 60), son = 1440, X = (t) => (Math.max(bas, Math.min(son, t)) - bas) / (son - bas) * 100, [dogum, batim] = gunesSaati();
  const gecen = akisKur(bas).akis.filter(x => x.b < m && ["is", "etkinlik", "takvim", "mesgul"].includes(x.tur)), bugunSpor = (state.spor.history || []).find(h => h && !h.deleted && h.date === todayISO());
  const gelen = akisKur().akis.filter(x => x.b >= m && x.tur !== "gorev"), an_ = bugunSpor ? new Date(Number(bugunSpor.id)) : null, sporDk = an_ && Number(bugunSpor.id) && !Number.isNaN(an_.getTime()) ? an_.getHours() * 60 + an_.getMinutes() : m;
  const l = [...gecen, ...(bugunSpor ? [{ b: Math.max(bas, sporDk - 60), e: sporDk, ikon: "🏋️", ad: "Spor", tur: "spor" }] : []), ...gelen].sort((a, b) => a.b - b.b);
  const esin = new Set((state.shared.events || []).filter(e => e?.randevu?.kime === es() && e.date === todayISO()).map(e => e.time)), sinif = (x) => (x.tur === "etkinlik" && esin.has(saatYaz(x.b)) ? "es" : RENK[x.tur] || "is");
  // Dar bloklarda yalnız simge durur, üst üste binen simge gizlenir; bloğun kendisi hep çizilir.
  const orta = (x) => X(x.b) + Math.max(X(x.e) - X(x.b), 1.6) / 2, simgeli = [];
  [...l].sort((a, b) => (a.tur === "is") - (b.tur === "is") || a.b - b.b).forEach(x => { if (Math.abs(orta(x) - X(m)) >= 5.5 && simgeli.every(y => Math.abs(orta(x) - orta(y)) >= 5.6)) simgeli.push(x); });
  const blok = l.map(x => {
    const w = Math.max(X(x.e) - X(x.b), 1.6), sigar = simgeli.includes(x);
    return `<i class="gs-blok ${sinif(x)}${x.e <= m ? " bitti" : ""}" style="left:${X(x.b).toFixed(1)}%;width:${w.toFixed(1)}%">${sigar ? `<span>${x.ikon}</span>` : ""}</i>`;
  }).join("");
  const surecek = l.find(x => x.b <= m && x.e > m && x.tur !== "spor"), cip = gelen.filter(x => x.b > m).slice(0, 2), gece = m < dogum || m >= batim;
  const isik = `linear-gradient(90deg,#1e2a5c ${X(dogum - 70).toFixed(0)}%,#f0915f ${X(dogum).toFixed(0)}%,#5bb8ea ${X(dogum + 100).toFixed(0)}%,#3f9fe0 ${X((dogum + batim) / 2).toFixed(0)}%,#6fb6e0 ${X(batim - 100).toFixed(0)}%,#f0785a ${X(batim).toFixed(0)}%,#4a3b86 ${X(batim + 80).toFixed(0)}%,#141b45 100%)`;
  return `<div class="gs" role="button" aria-label="Günün akışı" onclick="jarvisGunAc()"><div class="gs-serit"><div class="gs-isik" style="background:${isik}"></div><div class="gs-gecen" style="width:${X(m).toFixed(1)}%"></div>${blok}<b class="gs-simdi ${gece ? "ay" : ""}" style="left:clamp(15px, ${X(m).toFixed(1)}%, calc(100% - 15px))"></b></div>
    <div class="gs-saat">${[9, 12, 15, 18, 21].map(s => `<small style="left:${X(s * 60).toFixed(1)}%">${s}</small>`).join("")}</div>
    <div class="gs-sira">${surecek ? `<span class="${sinif(surecek)}"><b>${surecek.ikon} ${escapeHtml(surecek.ad)}</b><small>${kalanSozu(surecek.e - m)} kaldı</small></span>` : ""}${cip.slice(0, surecek ? 1 : 2).map(x => `<span class="${sinif(x)}"><b>${x.ikon} ${escapeHtml(x.ad.replace(/ \(.*/, ""))}</b><small>${saatYaz(x.b)}, ${kalanSozu(x.b - m)} sonra</small></span>`).join("")}${!surecek && !cip.length ? `<span class="bos"><b>${m >= 1290 || m < 300 ? "🌙 Günün durakları bitti" : "🍃 Önün açık"}</b><small>${m < 1290 && m >= 300 ? `${d.yat} yatış saatine ${kalanSozu(Math.max(0, akisKur().yat - m))} var` : "Dinlenme vakti"}</small></span>` : ""}</div></div>`;
}

// ---- bugün: işler ve yaklaşanlar tek listede ----
const benimMi = (t) => !t.assignee || t.assignee === "İkimiz" || t.assignee === profileDisplayName();
const KIME = () => [["Bana", profileDisplayName()], ["İkimize", "İkimiz"], [`${es()} için`, es()]];
function isSatiri(t) {
  const id = typeof t.id === "string" ? `'${escapeHtml(t.id)}'` : t.id, alt = t.done ? "Bitti" : t.isOverdue ? `${-gunFark(t.date)} gün gecikti` : t.date === todayISO() ? (t.routineId ? "🔁 Rutin" : "") : gunSozu(gunFark(t.date));
  return `<div class="kk-is ${t.done ? "bitti" : ""}"><button class="kk-kut" title="${t.done ? "Geri al" : "Tamamla"}" onclick="kkIsBitir('${t.date}', ${id})">${t.done ? "✓" : ""}</button><div><b>${escapeHtml(t.text)}</b>${alt ? `<small class="${t.isOverdue ? "gecti" : ""}">${alt}</small>` : ""}</div><em>${escapeHtml(t.assignee === profileDisplayName() ? "Sen" : t.assignee || "İkimiz")}</em></div>`;
}
function bugunHtml() {
  const b = todayISO(), hepsi = getPendingTasks(), benimkiler = hepsi.filter(benimMi), geciken = benimkiler.filter(t => t.isOverdue), acik = benimkiler.filter(t => !t.isOverdue && gunFark(t.date) <= 1), esin = hepsi.filter(t => !benimMi(t) && gunFark(t.date) <= 0);
  const biten = ((state.shared.gorev || {})[b] || []).filter(t => t && !t.deleted && t.done && benimMi(t)).map(t => ({ ...t, date: b })), bugunku = acik.filter(t => t.date === b), ev = getSmartHomeAlerts();
  const goster = [...acik, ...(tumIsler ? biten : [])], sinir = tumIsler ? 50 : 5, y = uyarilar.slice(0, tumIsler ? 12 : 3);
  return `<div class="kk-kart"><div class="kk-bas"><b>Bugün</b><small>${bugunku.length ? `${bugunku.length} iş${biten.length ? `, ${biten.length} bitti` : ""}` : biten.length ? `${biten.length} iş bitti` : ""}</small><button class="kk-d" onclick="openTasksFromHome()">Tümü</button></div>
    ${!bugunku.length && !geciken.length && !ev.length && biten.length ? `<div class="kk-tamam">✨ Bugünün işleri bitti. Gerisi keyfine kalmış.</div>` : ""}
    ${ev.map(a => `<div class="kk-is"><button class="kk-kut" title="Tamamla" onclick="completeSmartHomeTask('${escapeHtml(a.actionTaskKey)}', '${escapeHtml(a.deviceKey)}', '${escapeHtml(a.title.replace(/['\\]/g, " "))}')"></button><div onclick="openApp('akilliev')"><b>${a.icon} ${escapeHtml(a.title)}</b><small class="${a.urgent ? "gecti" : ""}">Akıllı ev</small></div></div>`).join("")}
    ${goster.slice(0, sinir).map(isSatiri).join("")}
    ${gecikenAcik ? geciken.map(isSatiri).join("") : ""}
    ${geciken.length ? `<div class="kk-gec"><span onclick="kkAc('gec')">⏳ ${geciken.length} gecikmiş iş ${gecikenAcik ? "▴" : "▾"}</span><button class="kk-d" onclick="kkBugune()">Bugüne al</button></div>` : ""}
    ${esIsleri ? esin.map(isSatiri).join("") : ""}
    ${esin.length ? `<div class="kk-gec es"><span onclick="kkAc('es')">${escapeHtml(es())} için ${esin.length} iş ${esIsleri ? "▴" : "▾"}</span></div>` : ""}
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
  const { totals: t } = getDayNutrition(todayISO()), h = gunHedefi(), hy = hayalet().y, k = sonTarti(), g = k ? -gunFark(k.date) : 0;
  return `<div class="kk-kart"><div class="kk-halkalar">${halka("Kalori", tr(t.kcal), t.kcal / (h.kcal || 1) * 100, "#fbbf24", `/ ${tr(h.kcal || 0)}`)}${halka("Protein", `${tr(t.protein)} g`, t.protein / (h.protein || 1) * 100, "#34d399", `/ ${tr(h.protein || 0)} g`, undefined, (hy.protein || 0) / (h.protein || 1) * 100)}${halka("Su", `${tr(t.waterMl / 1000, 1)} L`, t.waterMl / (h.waterMl || 1) * 100, "#38bdf8", `/ ${tr((h.waterMl || 0) / 1000, 1)} L`, undefined, (hy.su || 0) / (h.waterMl || 1) * 100)}${halka("Kilo", k ? tr(k.kg, 1) : "–", k ? 100 : 0, "#c084fc", k ? (g <= 0 ? "bugün" : g === 1 ? "dün" : `${g} gün önce`) : "", "openApp('vucut')")}</div>
    <div class="kk-dugmeler"><button class="kk-d iki dolu" onclick="kkPanel('beslenme')">+ Öğün</button><button class="kk-d" onclick="kkSu(500)">+ 500 ml</button><button class="kk-d" onclick="triggerBodySyncShortcut()">Zepp’ten al</button></div>${hayaletSatiri()}</div>`;
}

// ---- eş satırı ----
function esHtml() {
  const b = todayISO(), ad = escapeHtml(es()), e = (state.shared.events || []).filter(x => x && !x.deleted && x.date === b && x.randevu?.kime === es() && (dk(x.time) ?? 1440) >= simdiDk()).sort((x, y) => String(x.time).localeCompare(String(y.time)))[0];
  const is = getPendingTasks().filter(t => t.assignee === es() && t.date <= b).length, not = postaBana().length;
  const pr = state.shared.pregnancy?.startDate ? getPregnancyProgress() : null, hafta = pr && partnerProfileId() === "zeynep" ? `${pr.weeks}. hafta ${pr.fruit.emoji}` : "";
  return `<div class="kk-kart kk-es"><div class="kk-av" title="Onun gözünden" onclick="gozAc()">${ad.slice(0, 1)}</div><div style="flex:1;min-width:0;" onclick="gozAc()"><b>${e ? `${ad} ${escapeHtml(e.time || "bugün")}, ${escapeHtml(e.title)}` : ad}</b><small>${[hafta, not ? "Sana notu var" : "", is ? `${is} işi var` : "bugün işi yok"].filter(Boolean).join(" • ")}</small></div><button class="kk-d" onclick="kkEseYaz()">Yaz</button><button class="kk-d" title="Kalp gönder" onclick="kalpGonder()">💗</button></div>`;
}
export function kkEseYaz() {
  const m = prompt(`${es()} için notun:`);
  if (m?.trim()) window.jarvisYaptir({ is: "esine_yaz", metin: m.trim() }, "");
}
export async function kalpGonder() {
  const l = Array.isArray(state.shared.jarvisPosta) ? state.shared.jarvisPosta : [], id = Date.now();
  if (l.some(p => p?.metin === "💗" && p.kimden === ben() && id - p.id < 60000)) { showToast("💗 Az önce gönderdin."); return; }
  state.shared.jarvisPosta = [...l, { id, updatedAt: id, kimden: ben(), kime: partnerProfileId(), metin: "💗" }];
  saveLocal();
  pushSharedToCloud(true);
  showToast(`💗 ${es()} görecek.`);
  eseBildir("💗", `${profileDisplayName()} seni düşünüyor`);
}

// ---- canlı kutular ----
const acikUrun = () => Object.entries(state.shared.alisveris || {}).flatMap(([g, l]) => (l || []).filter(x => x && !x.deleted && !x.done).map(x => ({ g, x })));
const faturalar = () => (state.shared.bills || []).filter(f => f && !f.deleted && !(f.paidMonths || []).includes(todayISO().slice(0, 7))).sort((a, b) => a.dueDay - b.dueDay);
const planYemegi = () => (getYemekPlani()?.ogunler || []).filter(o => o.iso === todayISO() && !o.yendi?.[ben()]);
function sonrakiEtkinlik() { return (state.shared.events || []).filter(e => e && !e.deleted && e.date >= todayISO()).sort((a, b) => `${a.date}${a.time || ""}`.localeCompare(`${b.date}${b.time || ""}`))[0]; }
const KUTU = {
  spor: () => {
    const w = getWeeklyStats(), p = getGunProgrami(), yapildi = (state.spor.history || []).some(h => h && !h.deleted && h.date === todayISO());
    if (w.isPregnancy) return { ikon: "🤸", ad: "Hareket", a: "Günün hareketleri", b: yapildi ? "Bugün yapıldı" : "Kısa ve hafif", d: "Aç", i: "kkSpor()" };
    return { ikon: "🏋️", ad: "Spor", a: state.spor.activeSession ? "Antrenman sürüyor" : yapildi ? "Bugün yapıldı ✓" : p.rest ? "Bugün dinlen" : `${p.title}, ${Math.round(p.dk || 60)} dk`, b: `Bu hafta ${w.gymDone} / ${w.gymGoal}`, d: state.spor.activeSession ? "Devam" : yapildi || p.rest ? "" : "▶ Başlat", i: "kkSpor()", renk: "#1d4ed8" };
  },
  liste: () => { const l = acikUrun(); return { ikon: "🛒", ad: "Liste", a: l.length ? `${l.length} ürün` : "Liste boş", b: l.slice(0, 3).map(x => x.x.text).join(", "), d: "+ Ekle", i: "kkPanel('liste')", p: "liste" }; },
  muzik: () => { const s = simdiNe(); let n = 0; try { n = hazirListe(s, ruhSimdi(s)).length; } catch {} return { ikon: "🎵", ad: "Müzik", a: s.ad, b: n ? `${n} şarkı hazır` : "Liste kuralım", d: n ? "▶ Çal" : "Aç", i: n ? "kkCal()" : "openApp('muzik')", renk: "#be185d" }; },
  beslenme: () => { const y = planYemegi()[0], n = getDayNutrition(todayISO()).day.meals?.length || 0; return { ikon: "🥗", ad: "Beslenme", a: y ? y.ad : n ? `${n} öğün yazıldı` : "Bugün öğün yok", b: y ? `Planda, ${y.ogun}` : "", d: "+ Öğün", i: "kkPanel('beslenme')", p: "beslenme" }; },
  gebelik: () => { const g = getPregnancyProgress(), p = ensurePregnancyState(), n = (p.suppLogs[todayISO()] || []).length; return { ikon: "🤰", ad: "Gebelik", a: `${g.weeks}. hafta ${g.fruit.emoji}`, b: `Takviye ${n} / ${p.supplements.length}`, d: "Takviye", i: "kkPanel('gebelik')", p: "gebelik", renk: "#be123c" }; },
  ev: () => { const f = faturalar()[0], u = getUpcomingEvAlerts()[0], n = f ? f.dueDay - new Date().getDate() : 0; return { ikon: "🏠", ad: "Ev ve araç", a: f ? f.name : u?.title || "Bekleyen yok", b: f ? (n < 0 ? `${-n} gün geçti` : n === 0 ? "Son gün bugün" : `${n} gün kaldı`) : u?.badge || "", d: f ? "Faturalar" : "Aç", i: f ? "kkPanel('ev')" : "openApp('ev')", p: f ? "ev" : "", renk: f && n <= 2 ? "#b45309" : "" }; },
  akilliev: () => { const a = getSmartHomeAlerts(), y = smartHomeYasi(), yas = y == null ? "" : y < 90 ? `${y} dk önce` : `${Math.round(y / 60)} saat önce`; return { ikon: "🔌", ad: "Akıllı ev", a: a[0]?.title || "Cihazlarım", b: smartHomeAnahtarBozuk() ? "Anahtar geçersiz, yenile" : [a.length > 1 ? `${a.length} konu` : "", yas].filter(Boolean).join(" • "), d: "Yönet", i: "openApp('akilliev')", renk: a.some(x => x.urgent) ? "#be123c" : "" }; },
  etkinlik: () => { const e = sonrakiEtkinlik(); return { ikon: "🎟️", ad: "Etkinlik", a: e ? e.title : "Yakında bir şey yok", b: e ? `${gunSozu(gunFark(e.date))}${e.time ? `, ${e.time}` : ""}` : "", d: "Aç", i: "openApp('etkinlik')" }; },
  film: () => { const o = getCoupleFilmMatches(), f = o[0] || (state.films || []).find(x => x.status === "izleyecegim"); return { ikon: "🎬", ad: "Film ve dizi", a: f ? f.title : "Listen boş", b: o.length ? "İkiniz de istiyorsunuz" : f ? "Listende" : "", d: "Bu akşam", i: "aksamAc()" }; }
};
const KUCUK = {
  vucut: () => ["⚖️", "Vücut", sonTarti() ? `${tr(sonTarti().kg, 1)} kg` : "Ölçüm yok"], mekan: () => ["🍽️", "Mekanlar", `${(state.places || []).filter(p => p && !p.deleted && p.status === "wishlist").length} yer`],
  kitap: () => { const b = (state.shared.books || []).filter(x => x && !x.deleted).find(x => x[ben()]?.status === "reading"); return ["📚", "Kitaplık", b ? b.title : "Raflarım"]; },
  seyahat: () => { const s = (state.shared.trips || []).filter(x => x && !x.deleted && (x.endDate || x.startDate || "") >= todayISO()).sort((a, b) => String(a.startDate).localeCompare(String(b.startDate)))[0]; return ["✈️", "Seyahat", s ? s.title : "Plan yok"]; },
  akis: () => ["⚡", "Akış", "Haberler"], hava: () => { const h = simdikiHava(); return [h?.ikon || "⛅", "Hava", h ? `${h.derece}°` : "Bak"]; }, ps5: () => ["🎮", "PS5", "Radar"], jarvis: () => ["🤖", "JARVIS", "Sohbet"]
};
// Yaşayan kutular: üç hafta dokunulmayan küçülür, küçüklerden sık açılan büyür. Boyut günde bir hesaplanır, gün içinde oynamaz.
const KULLANIM = "arslanlife_kutu";
function kullanimOku() { try { const k = JSON.parse(localStorage.getItem(KULLANIM)); if (k?.bas && k.gun) return k; } catch {} return { bas: todayISO(), gun: {}, boyut: null }; }
export function kutuKullan(ad) {
  if (!KUTU[ad] && !KUCUK[ad]) return;
  const k = kullanimOku(), l = (k.gun[ad] || []).filter(g => gunFark(g) > -21);
  if (!l.includes(todayISO())) l.push(todayISO());
  k.gun[ad] = l;
  try { localStorage.setItem(KULLANIM, JSON.stringify(k)); } catch {}
}
function boyutlar() {
  const k = kullanimOku();
  if (k.boyut?.tarih !== todayISO()) {
    const n = (ad) => (k.gun[ad] || []).filter(g => gunFark(g) > -21).length;
    k.boyut = { tarih: todayISO(), kucul: gunFark(k.bas) <= -21 ? Object.keys(KUTU).filter(a => !n(a)) : [], buyu: Object.keys(KUCUK).filter(a => n(a) >= 7) };
    try { localStorage.setItem(KULLANIM, JSON.stringify(k)); } catch {}
  }
  return k.boyut;
}
// O an önemli olan kutu başa geçer ve genişler, gerisinin yeri sabittir.
function buyukKutu() {
  const m = simdiDk(), a = akisKur(), f = faturalar()[0], e = sonrakiEtkinlik(), gebe = getWeeklyStats().isPregnancy, sp = a.akis.find(x => x.tur === "spor");
  if (state.spor.activeSession || (!gebe && sp && sp.b - m <= 120)) return "spor";
  if (f && f.dueDay - new Date().getDate() <= 1) return "ev";
  if (e && gunFark(e.date) <= 1) return "etkinlik";
  if (m < 600) return gebe ? "gebelik" : "muzik";
  if (m >= 1230) return "film";
  return gebe ? "gebelik" : "spor";
}
const guvenli = (f, y) => { try { return f(); } catch (e) { console.warn("Kutu:", e); return y; } };
export const kutuBilgi = (k) => (EK_KUTU[k] ? (([ikon, ad, a]) => ({ ikon, ad, a, b: "", p: k }))(guvenli(EK_KUTU[k], ["•", k, ""])) : KUTU[k] ? guvenli(KUTU[k], { ikon: "•", ad: k, a: "Aç", b: "" }) : (([ikon, ad, a]) => ({ ikon, ad, a, b: "", d: "Aç", i: `openApp('${k}')` }))(guvenli(KUCUK[k], ["•", k, ""])));
function kutularHtml() {
  const gizli = new Set(state.config.hiddenModules || []), b = buyukKutu(), boy = boyutlar(), gorunur = (k) => !gizli.has(k) && (k !== "ps5" || isPs5EnabledForProfile());
  const buyuk = [b, ...Object.keys(KUTU).filter(k => k !== b && !boy.kucul.includes(k)), ...boy.buyu].filter(gorunur), kucuk = [...Object.keys(KUTU).filter(k => k !== b && boy.kucul.includes(k)), ...Object.keys(KUCUK).filter(k => !boy.buyu.includes(k)), ...Object.keys(EK_KUTU)].filter(gorunur);
  const git = (k, x) => (x.p ? `kkPanel('${x.p}')` : `openApp('${k}')`);
  return `<div class="kk-izgara">${buyuk.map(k => { const x = kutuBilgi(k); return `<div class="kk-kutu ${k === b ? "genis" : ""}" data-kutu="${k}" ${x.renk ? `style="background:${x.renk}55;"` : ""} onclick="${git(k, x)}"><small>${x.ikon} ${x.ad}</small><b>${escapeHtml(x.a)}</b><small class="muted">${escapeHtml(x.b)}</small>${x.d ? `<button class="kk-d" onclick="event.stopPropagation();${x.i}">${x.d}</button>` : ""}</div>`; }).join("")}</div>
    <div class="kk-izgara uc">${kucuk.map(k => { const x = kutuBilgi(k); return `<div class="kk-minik" data-kutu="${k}" onclick="${git(k, x)}"><span>${x.ikon}</span><b>${x.ad}</b><small class="muted">${escapeHtml(x.a)}</small></div>`; }).join("")}</div>`;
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
  gebelik: () => {
    const p = ensurePregnancyState(), g = getPregnancyProgress(), n = p.suppLogs[todayISO()] || [], q = (p.questions || []).filter(x => x && !x.done);
    return { ad: `🤰 ${g.weeks}. hafta ${g.fruit.emoji}`, tam: "gebelik", ic: `<div class="kk-alt">Bugünün takviyeleri</div>${p.supplements.map(s => `<div class="kk-is ${n.includes(s.id) ? "bitti" : ""}"><button class="kk-kut" title="Alındı" onclick="kkTakviye('${escapeHtml(String(s.id))}')">${n.includes(s.id) ? "✓" : ""}</button><div><b>${escapeHtml(s.name || s.label || s.ad || "Takviye")}</b><small>${escapeHtml(s.time || s.note || "")}</small></div></div>`).join("")}${q.length ? `<div class="kk-alt">Doktora sorulacak</div>${q.slice(0, 6).map(x => `<div class="kk-is"><span class="kk-ik">❓</span><div><b>${escapeHtml(x.text)}</b></div></div>`).join("")}` : ""}` };
  },
  ev: () => ({ ad: "🏠 Bu ayın faturaları", tam: "ev", ic: `${faturalar().map(f => `<div class="kk-is"><span class="kk-ik">${f.kind === "Abonelik" ? "🔄" : "💡"}</span><div><b>${escapeHtml(f.name)}</b><small>Ayın ${Number(f.dueDay)}. günü${f.amount ? `, ${tr(f.amount)} ₺` : ""}</small></div><button class="kk-d dolu" onclick="kkFatura(${Number(f.id)})">✓ Ödendi</button></div>`).join("") || `<div class="kk-tamam">Bu ayın faturaları tamam.</div>`}` })
};
export const kkPanelAcik = () => Boolean(panel);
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
function surukle(c) {
  let bas = null, d = 0;
  c.addEventListener("touchstart", e => { bas = c.scrollTop <= 0 && !e.target.closest("input,textarea") ? e.touches[0].clientY : null; d = 0; }, { passive: true });
  c.addEventListener("touchmove", e => { if (bas == null) return; d = Math.max(0, e.touches[0].clientY - bas); c.style.transform = d > 6 ? `translateY(${d}px)` : ""; }, { passive: true });
  c.addEventListener("touchend", () => { if (bas != null && d > 110) kkPanelKapat(); else c.style.transform = ""; bas = null; });
}
export function kkPanel(ad) {
  if (!PANEL[ad] && !EK_PANEL[ad]) return;
  // Öğün formu beslenme ekranında da var; aynı kimlikli iki form birden durmasın.
  if (ad === "beslenme") { setNutritionDateToday(); const b = el("beslenme-content"); if (b) b.innerHTML = ""; }
  panel = ad;
  kutuKullan(ad);
  panelCiz();
}
export function kkPanelKapat() { panel = ""; panelCiz(); if (!klasikMi()) govdeCiz(); }
export function kkTam(ad) { kkPanelKapat(); window.openApp(ad); if (ad === "liste") window.setListMode("alisveris"); }
registerOgunPaneli(() => { if (panel !== "beslenme") return false; panelCiz(); return true; });

// ---- işler ----
export function kkIsBitir(gun, id) { completeTaskFromHome(gun, id); kokpitCiz(uyarilar); }
export function kkBugune() { window.moveOverdueTasksToToday(); gecikenAcik = false; kokpitCiz(uyarilar); }
export function kkAc(ne) { if (ne === "gec") gecikenAcik = !gecikenAcik; else if (ne === "es") esIsleri = !esIsleri; else tumIsler = !tumIsler; govdeCiz(); }
export function kkKime() { kime = (kime + 1) % 3; govdeCiz(); }
export function kkIsEkle() {
  const i = el("kkIsYaz"), metin = i?.value.trim();
  if (!metin) { i?.focus(); return; }
  i.value = "";
  window.jarvisYaptir({ is: "gorev_ekle", metin, tarih: todayISO(), kime: KIME()[kime][1] }, "");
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
export function kkTakviye(id) { const s = ensurePregnancyState().supplements.find(x => String(x.id) === id); if (s) { toggleSupplementToday(s.id); panelCiz(); } }
export function kkFatura(id) { toggleBillPaid(id); panelCiz(); showToast("✓ Ödendi olarak işaretlendi.", { undoLabel: "Geri al", onUndo: () => { toggleBillPaid(id); panelCiz(); } }); }
export function kkYedim(id) { const y = planYemegi().find(o => String(o.id) === id); if (y) { yemekYendi("plan", y.id, "ben"); panelCiz(); } }
export function kkSu(ml) { setNutritionDateToday(); addWater(ml); showToast(`💧 +${ml} ml`); if (panel) panelCiz(); }
export function kkSpor() {
  window.openApp("spor");
  if (!state.spor.activeSession && !getWeeklyStats().isPregnancy) window.startWorkoutSession("G");
}
export function kkCal() { window.openApp("muzik"); window.hazirBaslat(true); }

// ---- çizim ----
let surukleniyor = false;
export function kkSuruklemeAyar(v) { surukleniyor = v; }
export function kkCiz() { if (panel) panelCiz(); kokpitCiz(uyarilar); }
function govdeCiz() {
  if (klasikMi()) return;
  const b = el("kkBugun");
  if (!b) return;
  preserveInputsDuring(b, () => { b.innerHTML = bugunHtml(); });
  el("kkBeden").innerHTML = bedenHtml();
  el("kkEs").innerHTML = esHtml();
  // Parmak bir kutuyu taşırken kutular yeniden çizilmez.
  if (!surukleniyor) el("kkKutular").innerHTML = kutularHtml();
  sehirCiz();
}
export function kokpitCiz(uyari = uyarilar) {
  uyarilar = uyari;
  const k = klasikMi(), ev = el("view-home");
  if (!ev) return;
  document.body.classList.toggle("kokpit", !k);
  el("klasikEv").classList.toggle("hidden", !k);
  el("jarvisGun").classList.toggle("hidden", !k);
  if (k) { ["kkUst", "kkBugun", "kkBeden", "kkEs", "kkKutular", "kkSehir"].forEach(i => { el(i).innerHTML = ""; }); return; }
  gokCiz();
  const s = an(), kl = kilik();
  el("kkUst").innerHTML = `<div class="kk-tarih">${new Date().toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })}</div>${kl ? `<button class="kl-rozet" onclick="kilikGor()">${kl.ikon} ${escapeHtml(kl.ad)}</button>` : ""}<h1>${escapeHtml(kilikSoz(s.soz.trim()))}</h1><div class="kk-an"><button onclick="${s.i}">${escapeHtml(s.d)}</button>${s.d2 ? `<button class="ikinci" onclick="${s.i2}">${s.d2}</button>` : ""}</div>${yay()}`;
  govdeCiz();
}
