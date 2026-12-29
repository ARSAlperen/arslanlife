// Son 30 günde silinenler. Ortak kayıtlar silinince işaretli durur (deleted, updatedAt), buradan yalnız işaret kalkar.
// Kişisel kayıtlar dizilerden çıkar; onların kopyası jarvis.cop [{ id, ts, yol, kayit }] içinde, yalnız sahibinde saklanır.
import { ozelKapali } from "./security.js?v=9.48.10";
import { state, saveLocal, escapeHtml } from "./state.js?v=9.48.10";
import { pushSharedToCloud, pushPersonalToCloud } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { konuMu, kartKonuMu } from "./suzgec.js?v=9.48.10";
import { seriEsle } from "./tekrar.js?v=9.48.10";

const SURE = 30 * 86400000;
const ORTAK = {
  seriler: ["🔁", "Tekrarlayan plan", x => x.sablon?.title],
  backlog: ["📌", "Bir ara", x => x.text], routines: ["🔁", "Rutin", x => x.text], trips: ["✈️", "Gezi", x => x.title], bills: ["💡", "Fatura", x => x.name], expenses: ["💳", "Harcama", x => `${x.merchant || x.category || ""} ${x.amount || ""}`],
  vehicle: ["🚗", "Araç işi", x => x.type], events: ["📅", "Etkinlik", x => x.title], specialDays: ["🎂", "Özel gün", x => x.name], quickCards: ["⚡", "Bilgi kartı", x => x.label], priceWatch: ["🛍️", "Satın alma", x => x.name],
  books: ["📚", "Kitap", x => x.title], medicines: ["💊", "İlaç", x => x.name], plants: ["🪴", "Bitki", x => x.name], tarifler: ["📒", "Tarif", x => x.ad], kisiler: ["👤", "Kişi bilgisi", x => `${x.ad}: ${x.metin}`], araclar: ["🚗", "Araba", x => x.ad]
};
const KISISEL = { personalNotes: ["📝", "Kişisel not", x => x.text], personalTasks: ["🔒", "Özel görev", x => x.text], films: ["🎬", "Film ve dizi", x => x.title] };
const sade = (s) => String(s || "").trim().toLocaleLowerCase("tr-TR");

// Kişisel bir kayıt silinirken çağrılır.
export function copeAt(yol, kayit) {
  if (!kayit || !KISISEL[yol]) return;
  if (!state.jarvis || typeof state.jarvis !== "object") state.jarvis = {};
  const ts = Date.now();
  state.jarvis.cop = [{ id: `${yol}-${kayit.id}`, ts, yol, kayit }, ...(state.jarvis.cop || []).filter(c => c.id !== `${yol}-${kayit.id}` && c.ts > ts - SURE)].slice(0, 60);
}
function liste() {
  const alt = Date.now() - SURE, l = [];
  const ekle = (yol, x, [ikon, tur, oku], canli) => {
    const ad = String(oku(x) || "").trim();
    // Başka güne taşınan iş de silinmiş işaretlenir: aynısı duruyorsa çöp sayılmaz.
    if (ad && !canli.has(sade(ad)) && !konuMu(ad) && !kartKonuMu(x)) l.push({ yol, id: x.id, ts: Number(x.updatedAt), ikon, tur, ad });
  };
  const bak = (yol, dizi, tanim, canli) => { const c = canli || new Set(dizi.filter(x => x && !x.deleted).map(x => sade(tanim[2](x)))); dizi.forEach(x => { if (x?.deleted && Number(x.updatedAt) > alt) ekle(yol, x, tanim, c); }); };
  // Silinmiş serinin günleri tek tek yazılmaz: seri tek satırdır, geri gelince günleri de döner.
  const silikSeri = new Set((state.shared.seriler || []).filter(s => s?.deleted).map(s => s.id));
  for (const [k, t] of Object.entries(ORTAK)) bak(k, (state.shared[k] || []).filter(x => !(k === "events" && silikSeri.has(x?.seri))), t);
  bak("places", state.places || [], ["🍽️", "Mekan", x => x.name]);
  for (const [k, ikon, tur] of [["gorev", "✅", "Görev"], ["alisveris", "🛒", "Alışveriş"]]) {
    const gunler = Object.entries(state.shared[k] || {}), canli = new Set(gunler.flatMap(([, d]) => (d || []).filter(x => x && (!x.deleted || x.done)).map(x => sade(x.text))));
    // Bitmiş işin ve alınmış ürünün temizlenmesi silme sayılmaz.
    gunler.forEach(([g, d]) => bak(`${k}/${g}`, (d || []).filter(x => x && !(x.deleted && x.done)), [ikon, tur, x => x.text], canli));
  }
  (state.jarvis?.cop || []).filter(c => c.ts > alt && KISISEL[c.yol] && !(state[c.yol] || []).some(x => x.id === c.kayit.id)).forEach(c => ekle(`kisisel/${c.yol}`, { ...c.kayit, updatedAt: c.ts }, KISISEL[c.yol], new Set()));
  return l.sort((a, b) => b.ts - a.ts);
}
export const copSayisi = () => liste().length;
let gorunen = [], sinir = 20;
export function copHtml() {
  if (ozelKapali()) return `<button class="btn btn-sm btn-ghost" onclick="ozelAc()">🔒 Görmek için kilidi aç</button>`;
  gorunen = liste();
  if (!gorunen.length) return `<div class="muted">Son 30 günde silinen bir şey yok.</div>`;
  const gun = (ts) => { const n = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(ts).setHours(0, 0, 0, 0)) / 86400000); return n <= 0 ? "bugün" : n === 1 ? "dün" : `${n} gün önce`; };
  return `${gorunen.slice(0, sinir).map((x, i) => `<div class="hd-satir"><span>${x.ikon} ${escapeHtml(x.ad.slice(0, 90))}<small>${x.tur}, ${gun(x.ts)}</small></span><button class="btn btn-sm btn-ghost" onclick="copGeri(${i})">Geri getir</button></div>`).join("")}${gorunen.length > sinir ? `<button class="btn btn-sm btn-ghost" style="width:100%;margin-top:8px;" onclick="copDaha()">${gorunen.length - sinir} tane daha</button>` : ""}`;
}
export function copCiz() { const k = document.getElementById("copListe"); if (k) k.innerHTML = copHtml(); }
export function copDaha() { sinir += 40; copCiz(); }
export function copGeri(i) {
  const c = gorunen[i], [a, b] = c ? c.yol.split("/") : [];
  if (!c) return;
  if (a === "kisisel") {
    const k = (state.jarvis?.cop || []).find(x => x.yol === b && x.kayit.id === c.id);
    if (k) { state[b] = [k.kayit, ...(state[b] || [])]; state.jarvis.cop = state.jarvis.cop.filter(x => x !== k); }
    saveLocal(); pushPersonalToCloud();
  } else {
    const x = (a === "places" ? state.places : b ? state.shared[a]?.[b] : state.shared[a])?.find(y => y.id === c.id && y.deleted);
    if (x) Object.assign(x, { deleted: false, updatedAt: Date.now() });
    if (x && a === "seriler") seriEsle(x);
    // Serinin tek günü silinmişse atlanan günlerden de çıkar, yoksa sonraki eşlemede yine silinir.
    const seri = x && a === "events" && x.seri && (state.shared.seriler || []).find(s => s.id === x.seri);
    if (seri) { Object.assign(seri, { atla: (seri.atla || []).filter(g => g !== x.seriGun), updatedAt: Date.now() }); x.updatedAt = seri.updatedAt; }
    saveLocal(); pushSharedToCloud();
  }
  copCiz();
  document.dispatchEvent(new Event("arslan:sira"));
  showToast(`"${c.ad.slice(0, 40)}" geri geldi.`, { type: "success" });
}
