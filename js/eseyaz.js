// Eşe not: yazı ya da ses, hemen ya da seçilen saatte. shared.jarvisPosta kaydına `an` (görüneceği ms) ve `ses` {id, sn} eklenir.
import { state, saveLocal, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { postaListe, eseBildir, notKimlik } from "./jarvis-beyin.js?v=9.48.10";
import { pushSil } from "./bildirim.js?v=9.48.10";
import { sesHtml, sesKutusu, sesBasla } from "./sesnot.js?v=9.48.10";

const EN_UZAK = 7 * 86400000; // bildirim sunucusu en çok sekiz gün sonrasını kabul eder
const ben = () => state.config.profile || "alperen", es = () => profileDisplayName(partnerProfileId());
const iki = (n) => String(n).padStart(2, "0");
const yerel = (d) => `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}T${iki(d.getHours())}:${iki(d.getMinutes())}`;
let zaman = "simdi", ses = null;

// O saatin sıradaki gelişi: bugün geçtiyse yarın.
function siradakiSaat(saat) {
  const d = new Date();
  d.setHours(saat, 0, 0, 0);
  if (d.getTime() < Date.now() + 5 * 60000) d.setDate(d.getDate() + 1);
  return d;
}
const SECIM = { simdi: null, sabah: 8, aksam: 20 };
export function anSozu(ms) {
  const d = new Date(ms), gun = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return x.toDateString() === d.toDateString(); };
  return `${gun(0) ? "Bugün" : gun(1) ? "Yarın" : d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} ${iki(d.getHours())}:${iki(d.getMinutes())}`;
}
const bekleyenler = () => postaListe().filter(p => p.kimden === ben() && p.an > Date.now()).sort((a, b) => a.an - b.an);

panelEkle("eseyaz", () => {
  const dugme = (k, ad) => `<button class="chip ${zaman === k ? "active-cyan" : ""}" onclick="eyZaman('${k}')">${ad}</button>`, l = bekleyenler(), simdi = new Date();
  return { ad: `💌 ${escapeHtml(es())} için not`, ic: `<textarea id="eyMetin" rows="3" maxlength="300" placeholder="Güzel bir söz, küçük bir haber…"></textarea>
    ${ses ? `<div class="ses-kutu"><span>${sesHtml({ ses })}</span><button class="btn btn-sm btn-ghost" onclick="eySesSil()">Sesi sil</button></div>` : sesKutusu("not") || `<button class="btn btn-sm btn-ghost" onclick="eySes()">🎙️ Sesini de ekle</button>`}
    <div class="kk-alt">Ne zaman görsün?</div>
    <div class="chip-wrap">${dugme("simdi", "Hemen")}${dugme("aksam", anSozu(siradakiSaat(SECIM.aksam)))}${dugme("sabah", anSozu(siradakiSaat(SECIM.sabah)))}${dugme("sec", "Saat seç")}</div>
    ${zaman === "sec" ? `<input id="eySaat" type="datetime-local" aria-label="Görüneceği an" min="${yerel(simdi)}" max="${yerel(new Date(simdi.getTime() + EN_UZAK))}" value="${yerel(new Date(simdi.getTime() + 3600000))}" />` : ""}
    <button class="kk-d dolu tam" onclick="eyBirak()">Notu bırak</button>
    ${l.length ? `<div class="kk-alt">Zamanını bekleyenler, ${escapeHtml(es())} henüz görmüyor</div>${l.map(p => `<div class="kk-is"><div><b>${escapeHtml(p.metin)}</b><small>${anSozu(p.an)}</small></div><button class="kk-d" onclick="eyVazgec(${Number(p.id)})">Vazgeç</button></div>`).join("")}` : ""}` };
});

const ciz = () => window.kkCiz();
export function eyZaman(k) { zaman = k === "sec" || k in SECIM ? k : "simdi"; ciz(); }
export const eySes = () => sesBasla("not");
export function eySesSil() { ses = null; ciz(); }
export function eseSesGeldi(s) { ses = s; ciz(); }

export async function eyBirak() {
  const metin = (document.getElementById("eyMetin")?.value || "").trim().slice(0, 300), s = ses;
  if (!metin && !s) { showToast("Önce bir şey yaz ya da sesini kaydet."); return; }
  const an = zaman === "simdi" ? 0 : zaman === "sec" ? new Date(document.getElementById("eySaat")?.value || "").getTime() : siradakiSaat(SECIM[zaman]).getTime();
  if (zaman !== "simdi" && !(an > Date.now() && an < Date.now() + EN_UZAK + 60000)) { showToast("Önümüzdeki yedi gün içinde, henüz gelmemiş bir saat seç."); return; }
  document.getElementById("eyMetin").value = "";
  ses = null; zaman = "simdi";
  const id = Date.now(), p = { id, updatedAt: id, kimden: ben(), kime: partnerProfileId(), metin: metin || "🎙️ Sesli not", ...(an ? { an } : {}), ...(s ? { ses: s } : {}) };
  state.shared.jarvisPosta = [...(Array.isArray(state.shared.jarvisPosta) ? state.shared.jarvisPosta : []), p];
  saveLocal();
  pushSharedToCloud(true);
  ciz();
  const gitti = await eseBildir(`💌 ${profileDisplayName()}`, p.metin, { git: "panel&ad=evposta", an, kimlik: notKimlik(id) });
  showToast(an ? `💌 ${es()} notunu ${anSozu(an).toLocaleLowerCase("tr-TR")} görecek.` : gitti ? `💌 ${es()} haber aldı.` : `💌 ${es()} uygulamayı açınca görecek.`, { type: "success" });
}
export function eyVazgec(id) {
  const p = bekleyenler().find(x => x.id === id);
  if (!p) return;
  Object.assign(p, { deleted: true, updatedAt: Date.now() });
  pushSil([notKimlik(id)]);
  saveLocal();
  pushSharedToCloud(true);
  ciz();
  showToast("Not geri alındı, gitmeyecek.");
}
