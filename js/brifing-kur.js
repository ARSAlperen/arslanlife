// Sabah ve akşam brifingini telefondan bildirim sırasına önceden koyar; bildirim saatinde gelir,
// uygulama kapalı olsa da. Telefon açılmazsa aynı işi scripts/jarvis_briefing.py yapar.
import { kalanIs } from "./simge.js?v=9.48.10";
import { state, saveLocal, todayISO, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { getNtfyTopic, bildirimOlur, haberIster } from "./notify.js?v=9.48.10";
import { pushAcik, pushYolla, pushSil } from "./bildirim.js?v=9.48.10";
import { getDayNutrition, gunHedefi, getProfileGoal } from "./beslenme.js?v=9.48.10";
import { getForecastForDate, saatlikYagis, sabahBuz } from "./hava.js?v=9.48.10";
import { loadSmartHomeData } from "./ev.js?v=9.48.10";
import { BRIFING_SAAT, brifingMetni, brifingKimlik, siradakiler, sporSozu, gunEkle, saatGecerli, uyarilar, uyariSirasi, hatirlatmaSirasi, saatliKayitlar, ilacKayitlari, bitenSaatliler } from "./brifing.js?v=9.48.10";

const KAYIT = "arslanlife_brifing";
const ARALIK = 3 * 60000;
let ev = null, sonDeneme = 0;

export const brifingAyar = () => ({ ...BRIFING_SAAT, ...(state.jarvis?.brifing || {}) });
export const brifingOlur = bildirimOlur;
const PUSH = "*push"; // sıradaki kaydın kanalı: uygulamanın kendi bildirimi
const oku = () => { try { return JSON.parse(localStorage.getItem(KAYIT)) || {}; } catch { return {}; } };
const yaz = (k) => { try { localStorage.setItem(KAYIT, JSON.stringify(k)); } catch {} };

export function brifingHazirla(dilim, tarih) {
  const bugun = todayISO(), yarin = gunEkle(tarih, 1), hafif = getProfileGoal().hafif;
  let gun = null;
  if (dilim === "aksam" && tarih === bugun) {
    const biten = (state.shared.gorev?.[bugun] || []).filter(x => x && x.done && !x.deleted).length;
    gun = { biten, protein: hafif ? 0 : Math.round(getDayNutrition(bugun).totals.protein), proteinHedef: Math.round(Number(gunHedefi().protein) || 0) };
  }
  return brifingMetni({
    dilim, tarih, ad: profileDisplayName(), shared: state.shared, ev, bugun: gun, takvim: state.jarvis?.takvim,
    hava: getForecastForDate(tarih), havaYarin: getForecastForDate(yarin), spor: hafif ? "" : sporSozu(state.spor, tarih)
  });
}

const ntfyGonder = (b) => fetch("https://ntfy.sh/", {
  method: "POST", keepalive: true, // Uygulama kapanırken de yola çıksın.
  body: JSON.stringify({
    topic: getNtfyTopic(), sequence_id: b.kimlik, delay: String(b.an), title: b.baslik, message: b.metin.slice(0, 900), priority: b.etiket === "bell" ? 4 : 3,
    tags: [b.etiket], click: `${window.location.origin}${window.location.pathname}?open=jarvis`
  })
}).then(r => r.ok, () => false);

// Gönderildiyse kullanılan kanal, gitmediyse boş döner.
async function gonder(b) {
  const metin = b.metin.slice(0, 900);
  if (pushAcik() && await pushYolla([{ id: b.kimlik, kime: b.kime || state.config.profile || "alperen", an: b.an, baslik: b.baslik, metin, git: b.git || "jarvis", ...(b.rozet == null ? {} : { rozet: b.rozet }) }], true)) return PUSH;
  return !b.kime && getNtfyTopic() && await ntfyGonder(b) ? getNtfyTopic() : "";
}
const siradanCikar = (kimlik, kanal) => kanal === PUSH ? pushSil([kimlik]) : fetch(`https://ntfy.sh/${encodeURIComponent(kanal)}/${encodeURIComponent(kimlik)}/delete`).then(r => r.ok, () => false);

// Şu an sırada olması gereken her şey: brifingler, uyarılar, hatırlatmalar.
function siraKur(simdi, kayit) {
  const profil = state.config.profile || "alperen", bugun = todayISO(), j = state.jarvis || {}, h = gunHedefi(), hafif = Boolean(getProfileGoal().hafif);
  const l = siradakiler(simdi, bugun, brifingAyar()).map(b => ({ kimlik: brifingKimlik(profil, b.tarih, b.dilim), an: b.an, etiket: b.dilim === "sabah" ? "sunrise" : "crescent_moon", ...(b.dilim === "sabah" ? { rozet: kalanIs(b.tarih) } : {}), ...brifingHazirla(b.dilim, b.tarih) }));
  [bugun, gunEkle(bugun, 1)].forEach(tarih => {
    const u = uyarilar({ tarih, ben: profileDisplayName(), bugunMu: tarih === bugun, shared: state.shared, spor: state.spor, yagis: saatlikYagis(tarih), buz: sabahBuz(tarih), proteinHedef: Number(h.protein) || 0, suHedef: Number(h.waterMl) || 0, hafif, kapali: { ...j.uyariKapali, ...(haberIster(state.config.bildirimKapali, "para") ? {} : { odeme: true }) } });
    l.push(...uyariSirasi(u, profil, tarih, simdi, Object.keys(kayit).filter(k => k.startsWith(`uyari-${profil}-${tarih}-`) && kayit[k].an * 1000 <= simdi)));
  });
  // Kendi bildirim sunucumuz 8 gün sonrasını kabul eder: ilaç saatleri uygulama açılmasa da bir hafta kurulu kalır.
  const ilacGun = pushAcik() ? 8 : 4;
  return [...l,
    ...hatirlatmaSirasi([...(j.hatirlatma || []), ...kayitHatirlatmalari(profil, bugun)], profil, bugun, simdi),
    ...hatirlatmaSirasi(ilacKayitlari(state.shared, profil, Array.from({ length: ilacGun }, (_, n) => gunEkle(bugun, n))), profil, bugun, simdi, ilacGun > 4 ? 7 * 24 : 70, ilacGun),
    ...esinSaatlileri(bugun, simdi)];
}

// Saatli görevler ve özel günler de aynı sıradan gider (liste js/brifing.js > saatliKayitlar).
function kayitHatirlatmalari(profil, bugun) {
  const gorevIster = haberIster(state.config.bildirimKapali, "gorev"), gunler = [0, 1, 2, 3].map(n => gunEkle(bugun, n));
  const l = saatliKayitlar(state.shared, { profil, ad: profileDisplayName(), gunler, gorev: gorevIster, ilac: false });
  if (gorevIster) for (const g of state.personalTasks || []) if (g?.gun && gunler.includes(g.gun) && g.saat && !g.done && !g.deleted) l.push({ id: `df${g.id}`, metin: g.text, tarih: g.gun, saat: g.saat, git: "panel&ad=defter" });
  return l;
}

// Eşe verilen saatli iş, eş uygulamayı açmasa da gelsin: bu telefon onun sırasına da koyar (kimlik onun telefonunkiyle aynı).
function esinSaatlileri(bugun, simdi) {
  if (!pushAcik()) return [];
  const profil = partnerProfileId(), gunler = [0, 1, 2, 3].map(n => gunEkle(bugun, n));
  const l = saatliKayitlar({ gorev: state.shared.gorev }, { profil, ad: profileDisplayName(profil), gunler, gorev: haberIster(state.partnerBildirimKapali, "gorev"), ilac: false });
  return hatirlatmaSirasi(l, profil, bugun, simdi).map(b => ({ ...b, kime: profil }));
}
let silinen = "";

let sira = Promise.resolve();
// Aynı kimlikle gönderilen mesaj sıradakinin yerine geçer; metin değişmediyse yeniden gönderilmez.
export function brifingSirala(zorla = false) {
  const simdi = Date.now();
  if ((!brifingOlur() && !zorla) || (!zorla && simdi - sonDeneme < ARALIK)) return Promise.resolve();
  sonDeneme = simdi;
  sira = sira.catch(() => {}).then(sirala);
  return sira;
}
async function sirala() {
  const simdi = Date.now(), kayit = oku(), istek = brifingOlur() ? siraKur(simdi, kayit) : [], kanal = pushAcik() ? PUSH : getNtfyTopic();
  // Teslim edilen uyarılar gün bitene kadar tutulur, günlük sınır onlardan sayılır.
  Object.keys(kayit).forEach(k => { if (kayit[k].an * 1000 < simdi - (k.startsWith("uyari-") ? 24 * 3600000 : 0)) delete kayit[k]; });
  const kalan = new Set(istek.map(b => b.kimlik));
  // Biten saatli işi sunucu yedeği ya da eşin telefonu da sıraya koymuş olabilir: bu telefonda kaydı olmasa da çıkar.
  const bugun = todayISO(), yakin = [0, 1, 2, 3].map(n => gunEkle(bugun, n)), biten = [state.config.profile || "alperen", partnerProfileId()].flatMap(p => bitenSaatliler(state.shared, p, yakin)).filter(k => !kalan.has(k));
  if (pushAcik() && biten.length && silinen !== biten.join() && await pushSil(biten)) silinen = biten.join();
  // Kapatılan ya da gereği kalmayan bildirim sıradan da çıkar.
  await Promise.all(Object.keys(kayit).filter(k => !kalan.has(k) && kayit[k].an * 1000 > simdi).map(async k => {
    if (await siradanCikar(k, kayit[k].kanal)) delete kayit[k];
  }));
  await Promise.all(istek.map(async b => {
    const iz = `${b.an}|${kanal}|${b.baslik}|${b.metin}${b.rozet == null ? "" : `|${b.rozet}`}`;
    const eski = kayit[b.kimlik];
    if (eski?.iz === iz) return;
    const giden = await gonder(b);
    if (!giden) return;
    if (eski && eski.kanal !== giden) siradanCikar(b.kimlik, eski.kanal); // yol değişti: aynı haber iki kez gelmesin
    // Yedek yoldan gittiyse iz tutmaz, sonraki turda asıl yol yeniden denenir.
    kayit[b.kimlik] = { an: b.an, iz: giden === kanal ? iz : "", kanal: giden };
  }));
  yaz(kayit);
  // Sunucu buradan telefonun neyi hazırladığını görür ve üstüne yazmaz.
  const ozet = Object.fromEntries(Object.entries(kayit).map(([k, v]) => [k, v.an])), gunler = [todayISO(), gunEkle(todayISO(), 1)];
  if (JSON.stringify([state.jarvis.brifingSira, state.jarvis.uyariGun]) === JSON.stringify([ozet, gunler])) return;
  state.jarvis.brifingSira = ozet;
  state.jarvis.uyariGun = gunler;
  saveLocal();
}
export const siradaMi = (parca) => Object.keys(oku()).some(k => k.includes(parca));

export function brifingAyarYaz(alan, deger) {
  const b = { ...(state.jarvis.brifing || {}) };
  if (alan === "sabah" || alan === "aksam") { if (!saatGecerli(deger)) return false; b[alan] = deger; }
  else b[alan] = !b[alan];
  state.jarvis.brifing = b;
  return true;
}

export function brifingBasla() {
  const dene = async () => { try { ev = await loadSmartHomeData(false); } catch {} brifingSirala().catch(() => {}); };
  setTimeout(dene, 20000);
  let bekle = null;
  document.addEventListener("arslan:sira", () => { clearTimeout(bekle); bekle = setTimeout(() => brifingSirala(true).catch(() => {}), 1200); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) brifingSirala().catch(() => {}); });
}
