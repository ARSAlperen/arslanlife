// Sabah ve akşam brifingini telefondan ntfy sırasına önceden koyar; bildirim saatinde gelir,
// uygulama kapalı olsa da. Telefon açılmazsa aynı işi scripts/jarvis_briefing.py yapar.
import { state, saveLocal, todayISO, profileDisplayName } from "./state.js?v=8.20.0";
import { getNtfyTopic } from "./notify.js?v=8.20.0";
import { getDayNutrition, gunHedefi, getProfileGoal } from "./beslenme.js?v=8.20.0";
import { getForecastForDate } from "./hava.js?v=8.20.0";
import { loadSmartHomeData } from "./ev.js?v=8.20.0";
import { BRIFING_SAAT, brifingMetni, brifingKimlik, siradakiler, sporSozu, gunEkle, saatGecerli } from "./brifing.js?v=8.20.0";

const KAYIT = "arslanlife_brifing";
const ARALIK = 3 * 60000;
let ev = null, sonDeneme = 0;

export const brifingAyar = () => ({ ...BRIFING_SAAT, ...(state.jarvis?.brifing || {}) });
export const brifingOlur = () => Boolean(getNtfyTopic()) && state.config?.ntfyEnabled !== false;
const oku = () => { try { return JSON.parse(localStorage.getItem(KAYIT)) || {}; } catch { return {}; } };
const yaz = (k) => { try { localStorage.setItem(KAYIT, JSON.stringify(k)); } catch {} };

export function brifingHazirla(dilim, tarih) {
  const bugun = todayISO(), yarin = gunEkle(tarih, 1), gebe = getProfileGoal().pregnant;
  let gun = null;
  if (dilim === "aksam" && tarih === bugun) {
    const biten = (state.shared.gorev?.[bugun] || []).filter(x => x && x.done && !x.deleted).length;
    gun = { biten, protein: gebe ? 0 : Math.round(getDayNutrition(bugun).totals.protein), proteinHedef: Math.round(Number(gunHedefi().protein) || 0) };
  }
  return brifingMetni({
    dilim, tarih, ad: profileDisplayName(), shared: state.shared, ev, bugun: gun,
    hava: getForecastForDate(tarih), havaYarin: getForecastForDate(yarin), spor: gebe ? "" : sporSozu(state.spor, tarih)
  });
}

const gonder = (b, m, kimlik) => fetch("https://ntfy.sh/", {
  method: "POST", keepalive: true, // Uygulama kapanırken de yola çıksın.
  body: JSON.stringify({
    topic: getNtfyTopic(), sequence_id: kimlik, delay: String(b.an), title: m.baslik, message: m.metin.slice(0, 900), priority: 3,
    tags: [b.dilim === "sabah" ? "sunrise" : "crescent_moon"], click: `${window.location.origin}${window.location.pathname}?open=jarvis`
  })
}).then(r => r.ok, () => false);

// Aynı kimlikle gönderilen mesaj sıradakinin yerine geçer; metin değişmediyse yeniden gönderilmez.
export async function brifingSirala(zorla = false) {
  const simdi = Date.now();
  if (!brifingOlur() || (!zorla && simdi - sonDeneme < ARALIK)) return;
  sonDeneme = simdi;
  const profil = state.config.profile || "alperen", kayit = oku(), istek = siradakiler(simdi, todayISO(), brifingAyar());
  Object.keys(kayit).forEach(k => { if (kayit[k].an * 1000 < simdi) delete kayit[k]; });
  const kalan = new Set(istek.map(b => brifingKimlik(profil, b.tarih, b.dilim)));
  let degisti = false;
  // Kapatılan brifing sıradan da çıkar.
  await Promise.all(Object.keys(kayit).filter(k => !kalan.has(k)).map(async k => {
    if (await fetch(`https://ntfy.sh/${encodeURIComponent(kayit[k].kanal)}/${encodeURIComponent(k)}/delete`).then(r => r.ok, () => false)) { delete kayit[k]; degisti = true; }
  }));
  await Promise.all(istek.map(async b => {
    const kimlik = brifingKimlik(profil, b.tarih, b.dilim), m = brifingHazirla(b.dilim, b.tarih), iz = `${b.an}|${m.baslik}|${m.metin}`;
    if (kayit[kimlik]?.iz === iz) return;
    if (await gonder(b, m, kimlik)) { kayit[kimlik] = { an: b.an, iz, kanal: getNtfyTopic() }; degisti = true; }
  }));
  if (!degisti) return;
  yaz(kayit);
  // Sunucu buradan telefonun hangi brifingi hazırladığını görür ve üstüne yazmaz.
  state.jarvis.brifingSira = Object.fromEntries(Object.entries(kayit).map(([k, v]) => [k, v.an]));
  saveLocal();
}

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
  document.addEventListener("visibilitychange", () => { if (document.hidden) brifingSirala().catch(() => {}); });
}
