// Buzdolabındaki yedi günlük tahtanın bütün ayı: aynı kapı, aynı beyaz kâğıt. Güne dokununca kayıtları takvimin altında açılır.
// Ana ekrandaki tahta olduğu gibi kalır; burası "Bütün ay" düğmesiyle açılan ayrı penceredir.
import { state, todayISO, escapeHtml } from "./state.js?v=9.48.10";
import { getPendingTasks } from "./liste.js?v=9.48.10";
import { gunEkle, rutinGunuMu } from "./brifing.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { kapiTema, kapiUst } from "./kapi-tema.js?v=9.48.10";
import { catIcon } from "./etkinlik.js?v=9.48.10";
import { isSatiri, kimeAdi, uyariOku } from "./anaekran.js?v=9.48.10";
import { psGunler } from "./ps-veri.js?v=9.48.10";
import { bdGunSec, isRengi, isResmi, kisaSoz } from "./buzdolabi.js?v=9.48.10";

let ay = "", secili = "";
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const nesne = (iso) => new Date(`${iso}T12:00:00`);
const ayKaydir = (a, n) => { const [y, m] = a.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
const sonGun = (a) => Number(gunEkle(`${ayKaydir(a, 1)}-01`, -1).slice(8));
const kucuk = (s) => String(s || "").toLocaleLowerCase("tr-TR");

// Faturanın o aydaki günü. Eklenmeden önceki ve taksidi bitmiş aylarda görünmez.
function faturaGunu(b, a) {
  const eklendi = Number(b.id) > 1e12 ? new Date(Number(b.id)).toISOString().slice(0, 10) : "";
  if ((b.ilkAy && a < b.ilkAy) || (b.sonAy && a > b.sonAy)) return "";
  const gun = `${a}-${String(Math.min(Math.max(1, Number(b.dueDay) || 1), sonGun(a))).padStart(2, "0")}`, odendi = (b.paidMonths || []).includes(a);
  return gun < eklendi && !odendi ? "" : gun;
}

// Bir ayın bütün kayıtları: { "2027-01-05": [{ ikon, ad, alt, renk, bitti, tik, is }] }
export function ayKayitlari(a) {
  const o = {}, ekle = (gun, k) => { if (gun?.slice(0, 7) === a) (o[gun] ||= []).push(k); };
  canli(state.shared.trips).filter(t => t.startDate).forEach(t => {
    const son = t.endDate >= t.startDate ? t.endDate : t.startDate;
    for (let g = t.startDate > `${a}-01` ? t.startDate : `${a}-01`; g <= son && g.slice(0, 7) === a; g = gunEkle(g, 1)) ekle(g, { ikon: "✈️", ad: t.title || t.destination || "Gezi", alt: g === t.startDate ? "Gezi başlıyor" : g === son ? "Gezinin son günü" : "Gezi", renk: "plan", gezi: true, tik: "kkTam('seyahat')" });
  });
  canli(state.shared.events).sort((x, y) => String(x.time || "").localeCompare(String(y.time || ""))).forEach(e => ekle(e.date, { ikon: catIcon(e.cat, e), ad: e.title, alt: [e.time, e.venue].filter(Boolean).join(", "), renk: e.randevu ? "acil" : "plan", tik: e.ustalik ? "kkPanel('ustalik')" : "kkTam('takvim')" }));
  canli(state.shared.bills).forEach(b => { const odendi = (b.paidMonths || []).includes(a); ekle(faturaGunu(b, a), { ikon: b.kind === "Abonelik" ? "🔄" : "💡", ad: b.name, alt: odendi ? "Ödendi" : "Son ödeme günü", renk: "plan", bitti: odendi, tik: "kkTam('ev')" }); });
  canli(state.shared.specialDays).filter(s => /^\d{2}-\d{2}$/.test(s.monthDay || "")).forEach(s => ekle(`${a.slice(0, 4)}-${s.monthDay === "02-29" && Number(a.slice(0, 4)) % 4 ? "02-28" : s.monthDay}`, { ikon: "🎂", ad: s.name, alt: s.kind || "Özel gün", renk: "pembe", tik: "kkTam('takvim')" }));
  const acik = new Map(getPendingTasks().filter(t => !t.isVirtualRoutine).map(t => [`${t.date}|${t.id}`, t]));
  Object.entries(state.shared.gorev || {}).filter(([g]) => g.slice(0, 7) === a).forEach(([g, l]) => canli(l).forEach(x => {
    const t = acik.get(`${g}|${x.id}`) || { ...x, date: g };
    ekle(g, { ikon: isResmi(x.text), ad: x.text, renk: isRengi(x), bitti: Boolean(x.done), is: t });
  }));
  psGunler().forEach(g => ekle(g.gun, { ikon: g.ikon, ad: g.ad, alt: g.alt, renk: g.acil ? "acil" : "plan", tik: "kkPanelKapat();openApp('ps5')" }));
  // Dizi bölümü, ilaç, araç bakımı gibi hatırlatmalar: yukarıda zaten yazılı olan ikinci kez girmez.
  uyariOku().forEach((u, i) => {
    const g = typeof u.date === "string" ? u.date.slice(0, 10) : "";
    if (g.slice(0, 7) !== a || (o[g] || []).some(k => kucuk(u.title).includes(kucuk(k.ad)))) return;
    ekle(g, { ikon: u.icon, ad: u.title, alt: u.badge, renk: u.urgent ? "acil" : "plan", tik: `kkPanelKapat();uyariyaGit(${i})` });
  });
  Object.values(o).forEach(l => l.sort((x, y) => Boolean(x.bitti) - Boolean(y.bitti)));
  return o;
}

function kutucuk(gun, l) {
  const b = todayISO(), ilk = l[0], soz = ilk ? kisaSoz(ilk.ad) : [];
  const sinif = ["bd-gun", gun === b ? "bugun" : gun < b ? "gecti" : "", gun === secili ? "secili" : "", l.some(k => k.gezi) ? "gezi" : ""].filter(Boolean).join(" ");
  const uzun = nesne(gun).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });
  return `<button type="button" class="${sinif}" onclick="ayGun('${gun}')" aria-pressed="${gun === secili}" aria-label="${uzun}, ${l.length ? `${l.length} kayıt` : "boş"}"><b>${Number(gun.slice(8))}</b>${ilk ? `<i>${ilk.ikon}</i><span class="bd-el ${ilk.renk} ${ilk.bitti ? "bitti" : ""}">${soz.map(k => `<u class="${k.length > 5 ? "uzun" : ""}">${escapeHtml(k)}</u>`).join("")}</span>${l.length > 1 ? `<em>+${l.length - 1}</em>` : ""}` : gun < b ? "" : `<i class="bos">+</i>`}</button>`;
}
function gunHtml(l) {
  const rutin = canli(state.shared.routines).filter(r => rutinGunuMu(r, secili)), gecti = secili < todayISO();
  return `<div class="bd-kapi alt" id="ayGunu"><div class="bd-bas"><b>${nesne(secili).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })}</b></div>
    ${l.map(k => (k.is ? `<div class="ay-is">${isSatiri(k.is, k.bitti ? "" : `bdNot('${k.is.date}', ${typeof k.is.id === "string" ? `'${escapeHtml(k.is.id)}'` : Number(k.is.id)})`)}</div>` : `<div class="bd-serit" role="button" onclick="${k.tik}"><span>${k.ikon} ${escapeHtml(k.ad)}</span><em>${escapeHtml(k.alt || "")} ›</em></div>`)).join("") || `<p class="bd-el ay-bos">${gecti ? "O gün için kayıt yok." : "Bu gün boş."}</p>`}
    ${rutin.length ? `<p class="ay-rutin">🔁 ${rutin.map(r => escapeHtml(r.text)).join(", ")}</p>` : ""}
    ${gecti ? "" : `<div class="bd-ekle"><input id="bdGunYaz" class="bd-el" placeholder="+ bu güne iş yaz" aria-label="Bu güne iş yaz" enterkeyhint="done" onkeydown="if(event.key==='Enter')bdGunEkle()" /><button type="button" class="bd-d" title="Kimin işi" onclick="kkKime()">${escapeHtml(kimeAdi())} ▾</button><button type="button" class="bd-d" title="Yaz" aria-label="Yaz" onclick="bdGunEkle()">✓</button></div>`}</div>`;
}
panelEkle("ay", () => {
  const b = todayISO();
  ay ||= b.slice(0, 7);
  const k = ayKayitlari(ay), tema = kapiTema(), bas = (nesne(`${ay}-01`).getDay() + 6) % 7, n = sonGun(ay), ad = nesne(`${ay}-01`).toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
  const gunler = Array.from({ length: n }, (_, i) => `${ay}-${String(i + 1).padStart(2, "0")}`);
  return { ad: "Bütün ay", ic: `<section class="bd ay ${tema ? `t-${tema}` : ""}"><div class="bd-kapi ust">${kapiUst(tema)}
    <div class="bd-bas ay-bas"><button type="button" class="bd-d" title="Önceki ay" aria-label="Önceki ay" onclick="ayGit(-1)">‹</button><b>${ad}</b>${ay === b.slice(0, 7) ? "" : `<button type="button" class="bd-sonra" onclick="ayGit(0)">Bugüne dön</button>`}<button type="button" class="bd-d" title="Sonraki ay" aria-label="Sonraki ay" onclick="ayGit(1)">›</button></div>
    <div class="bd-tahta ay-tahta">${["Pzt", "Sal", "Çrş", "Per", "Cum", "Cmt", "Paz"].map(g => `<small>${g}</small>`).join("")}${"<span></span>".repeat(bas)}${gunler.map(g => kutucuk(g, k[g] || [])).join("")}${"<span></span>".repeat((7 - (bas + n) % 7) % 7)}</div></div>
    ${secili.slice(0, 7) === ay ? gunHtml(k[secili] || []) : ""}</section>` };
}, { ortak: true });

export function ayAc() { ay = todayISO().slice(0, 7); secili = ""; window.kkPanel("ay"); }
export function ayGit(n) { ay = n ? ayKaydir(ay || todayISO().slice(0, 7), n) : todayISO().slice(0, 7); secili = ""; window.kkPanel("ay"); }
export function ayGun(gun) {
  secili = secili === gun ? "" : gun;
  bdGunSec(gun);
  window.kkPanel("ay");
  document.getElementById("ayGunu")?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
