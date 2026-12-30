// İkimiz ekranı: iki kişinin o anki hâli yan yana, ortada ikisine uyan plan.
// shared.hal [{ id: "alperen"|"zeynep", hal, soz, updatedAt }]; herkes yalnız kendi kaydını yazar.
import { state, saveLocal, todayISO, partnerProfileId, profileDisplayName, escapeHtml, formatShortDate, daysUntil } from "./state.js?v=9.60.1";
import { pushSharedToCloud } from "./firebase.js?v=9.60.1";
import { showToast } from "./ui.js?v=9.60.1";
import { eseBildir } from "./jarvis-beyin.js?v=9.60.1";
import { getCoupleFilmMatches } from "./film.js?v=9.60.1";
import { getForecastForDate } from "./hava.js?v=9.60.1";
import { ikimizAltHtml, ozelGunSirasi } from "./etkinlik.js?v=9.60.1";
import { aksamBosMu } from "./randevu.js?v=9.60.1";
import { aksamSeti, aksamEslesen } from "./aksam.js?v=9.60.1";
import { aniKapsulHtml, bosRandevuHtml, yilOzetiGirisHtml } from "./yil-ozeti.js?v=9.60.1";

const HAL = { yorgun: ["😴", "Yorgun", 1], sakin: ["😌", "Sakin", 2], keyifli: ["😄", "Keyifli", 3], sana: ["🫂", "Sana lazım", 0] };
const OMUR = 18 * 3600000; // bir gün önceki hâl bugünün hâli sayılmaz
const ben = () => (state.config.profile === "zeynep" ? "zeynep" : "alperen");
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const halOku = (kim) => { const h = canli(state.shared.hal).find(x => x.id === kim); return h && HAL[h.hal] && Date.now() - h.updatedAt < OMUR ? h : null; };
let sira = 0;
const once = (ts) => { const d = Math.max(0, Math.round((Date.now() - ts) / 60000)); return d < 2 ? "şimdi" : d < 60 ? `${d} dk önce` : `${Math.round(d / 60)} saat önce`; };

export function ikHal(hal) {
  if (!HAL[hal]) return;
  const id = ben(), eski = canli(state.shared.hal).find(x => x.id === id), yeni = { id, hal, soz: halOku(id)?.soz || "", updatedAt: Date.now() }, degisti = !halOku(id) || eski.hal !== hal;
  state.shared.hal = [...(state.shared.hal || []).filter(x => x?.id !== id), yeni];
  sira = 0;
  navigator.vibrate?.(12);
  kaydet();
  // Yalnız eşin yanında olmasını istemek haber verir; öteki hâller sessizce görünür.
  if (degisti && hal === "sana") eseBildir("🫂 Sana ihtiyacı var", `${profileDisplayName()} şu an seni yanında istiyor.`, { acil: true, git: "ikimiz" });
}
export function ikSoz(deger) {
  const h = canli(state.shared.hal).find(x => x.id === ben());
  if (!h || !halOku(ben())) { showToast("Önce nasıl olduğuna dokun."); return; }
  Object.assign(h, { soz: String(deger || "").trim().slice(0, 90), updatedAt: Date.now() });
  document.activeElement?.blur?.();
  kaydet();
}
function kaydet() { saveLocal(); pushSharedToCloud(); renderIkimiz(); }

// İki hâlden ve eldeki kayıtlardan plan çıkar. Az enerjili olan belirler: biri yorgunsa plan evde kalır.
export function planOnerileri(simdi = new Date()) {
  const a = halOku(ben()), b = halOku(partnerProfileId()), var_ = [a, b].filter(Boolean);
  if (!var_.length) return [];
  const en = Math.min(...var_.map(h => HAL[h.hal][2])), film = getCoupleFilmMatches().slice(0, 3), yerler = canli(state.places).filter(p => p.status === "wishlist");
  // Akşam dokuzdan sonra dışarı planı yarına yazılır.
  const gec = simdi.getHours() >= 21, g = new Date(simdi); if (gec) g.setDate(g.getDate() + 1);
  const gun = `${g.getFullYear()}-${String(g.getMonth() + 1).padStart(2, "0")}-${String(g.getDate()).padStart(2, "0")}`, ne = gec ? "Yarın" : "Bu akşam", hava = getForecastForDate(gun), disari = !hava || (!hava.rainy && (hava.max ?? 15) >= 6);
  const evde = film.map(f => ({ ad: `Evde "${f.title}"`, not: "İkinizin de listesinde", cat: "Sinema", film: true }));
  const l = [];
  if (en === 0) l.push({ ad: "Önce sarılın, sonra çay", not: "Telefonlar yarım saat kenarda" }, { ad: "Yemek dışarıdan, bulaşık yok", not: "Kalan vakit ikinizin" }, ...evde);
  else if (en === 1) l.push(...evde.slice(0, 2), { ad: "Yemek dışarıdan, erken uyku", not: "Biriniz yorgun, akşam hafif geçsin" }, { ad: "Yarım saat müzik ve sohbet", not: "Ekranlar kapalı" });
  else if (en === 2) l.push(...evde.slice(0, 1), { ad: "Birlikte bir yemek pişirin", not: "Dünya sofrasından bir tarif seçin" }, ...(disari ? [{ ad: "Kısa akşam yürüyüşü", not: hava ? `Hava ${hava.min} ile ${hava.max} derece arası` : "Yirmi dakika yeter" }] : []), { ad: "Günün oyunları", not: "Kaybeden çayı koyar" }, ...evde.slice(1));
  else l.push(...yerler.slice(0, 3).map(p => ({ ad: `Yeni bir yer: ${p.name}`, yer: p.name, not: [p.cat, p.city].filter(Boolean).join(", "), cat: "Restoran" })), ...(disari ? [{ ad: "Uzun bir yürüyüş, sonra tatlı", not: "Hava uygun görünüyor" }] : []), ...evde.slice(0, 2), { ad: "Mutfakta iki kişilik yarış", not: "Aynı malzeme, iki tabak" });
  return l.map(x => ({ ...x, ne, gun }));
}
export function planBaska() { sira++; renderIkimiz(); }
export function planOlur() {
  const l = planOnerileri(), p = l[sira % l.length];
  if (!p || !aksamBosMu(p.gun)) return;
  const now = Date.now(), baslik = p.yer || p.ad;
  (state.shared.events ||= []).unshift({ id: now, updatedAt: now, title: baslik, date: p.gun, time: "20:00", venue: p.yer || "", cat: p.film || p.yer ? p.cat : "Randevu", note: p.not || "", ikimiz: true });
  kaydet();
  eseBildir("💞 Plan yapıldı", `${profileDisplayName()}: ${p.ne} ${p.ad}`, { git: "ikimiz" });
  showToast(`${p.ne} için ajandaya yazdım.`, { type: "success", undoLabel: "Geri Al", onUndo: () => { const e = state.shared.events.find(x => x.id === now); if (e) Object.assign(e, { deleted: true, updatedAt: Date.now() }); kaydet(); } });
}

const yarim = (kim) => {
  const h = halOku(kim), ad = kim === "zeynep" ? "Zeynep" : "Alperen", s = HAL[h?.hal], benim = kim === ben();
  return `<div class="ik-yarim ${kim}"><div class="ik-bas">${ad[0]}</div><b>${ad}</b><div class="ik-hal">${s ? s[0] : "·"}</div><b>${s ? s[1] : "Henüz yazmadı"}</b>
    <small>${h?.soz ? `“${escapeHtml(h.soz)}”` : h ? once(h.updatedAt) : benim ? "Aşağıdan dokun" : ""}</small>${benim ? "" : `<button onclick="kalpGonder()" aria-label="Kalp gönder">❤️</button>`}</div>`;
};
export function renderIkimiz() {
  const box = document.getElementById("ikimiz-content");
  if (!box) return;
  // Kişi yazarken eşin gelen kaydı yazdığını silmesin.
  if (box.contains(document.activeElement) && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) return;
  const plan = canli(state.shared.events).filter(e => e.ikimiz && e.date >= todayISO()).sort((a, b) => a.date.localeCompare(b.date))[0], l = planOnerileri(), p = l.length ? l[sira % l.length] : null, benimki = halOku(ben());
  const filmler = getCoupleFilmMatches(), set = aksamSeti(), aksam = aksamEslesen(set), yerler = canli(state.places).filter(x => x.status === "wishlist").length, ozel = ozelGunSirasi()[0], git = (i, ad, alt, f) => `<div class="ik-satir" onclick="${f}"><span>${i}</span><div><b>${ad}</b><small>${alt}</small></div><i>›</i></div>`;
  box.innerHTML = `${aniKapsulHtml()}<div class="ik-ust">${yarim("alperen")}${yarim("zeynep")}</div>
    <div class="ik-plan">${plan ? `<small>Planınız, ${daysUntil(plan.date) === 0 ? "bugün" : daysUntil(plan.date) === 1 ? "yarın" : formatShortDate(plan.date)} ${escapeHtml(plan.time || "")}</small><b>${escapeHtml(plan.title)}</b><div><button onclick="openApp('takvim')">Ajandada aç</button></div>`
      : p ? `<small>${p.ne}, ikinize uyan plan</small><b>${escapeHtml(p.ad)}</b><p>${escapeHtml(p.not || "")}</p><div><button class="dolu" onclick="planOlur()">Olur</button><button onclick="planBaska()">Başka öner</button></div>`
      : `<small>İkinize uyan plan</small><b>Önce nasıl olduğunuzu söyleyin</b><p>Hâlinize göre akşamı birlikte kuralım.</p>`}</div>
    <div class="ik-bilgi">Nasılsın? Tek dokunuş yeter</div>
    <div class="ik-haller">${Object.entries(HAL).map(([k, [i, ad]]) => `<button class="${benimki?.hal === k ? "sec" : ""}" onclick="ikHal('${k}')"><span>${i}</span>${ad}</button>`).join("")}</div>
    ${benimki ? `<input class="ik-soz" maxlength="90" placeholder="İstersen bir cümle ekle" value="${escapeHtml(benimki.soz || "")}" onchange="ikSoz(this.value)" />` : ""}
    ${bosRandevuHtml()}
    <div class="card ik-liste">
      ${yilOzetiGirisHtml()}
      ${git("🌙", "Bu akşam ne yapalım?", aksam.length ? `Eşleştiniz: ${escapeHtml(aksam[0].ad)}` : set ? "Seçimler sürüyor" : "Beş öneri, ikiniz de kaydırın", "jarvisMaceraAc()")}
      ${filmler.length ? git("🎬", `${filmler.length} film eşleşmesi`, escapeHtml(filmler.slice(0, 2).map(f => f.title).join(", ")), "openApp('film')") : ""}
      ${yerler ? git("🍽️", `${yerler} yer sizi bekliyor`, escapeHtml(canli(state.places).filter(x => x.status === "wishlist").slice(0, 2).map(x => `${x.name}${x.cat ? ` (${x.cat})` : ""}`).join(", ")), "openApp('mekan')") : ""}
      ${ozel ? git("🎁", escapeHtml(ozel.name), ozel.kalan === 0 ? "Bugün" : `${ozel.kalan} gün sonra`, "openApp('takvim');setEtkinlikTab('ozel')") : ""}
    </div>
    ${ikimizAltHtml()}`;
}
