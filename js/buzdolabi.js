// "Bugün" kartının buzdolabı görünümü: üst kapıda önümüzdeki yedi günün beyaz tahtası, alt kapıda bugünün yapışkan notları.
// Not basılı tutulup tahtadaki güne bırakılınca iş o güne geçer. Ayarlar'dan düz listeye dönülür (js/anaekran.js > bugunHtml).
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { getPendingTasks, goreviTasi, completeTaskFromHome, ucMu, ucIs, gorevYeniden, gorevGit, gorevOku } from "./liste.js?v=9.48.10";
import { rutinGunuMu, gunEkle, faturaVadesi } from "./brifing.js?v=9.48.10";
import { getSmartHomeAlerts } from "./ev.js?v=9.48.10";
import { kedi } from "./ev-cizim.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { eseHaber } from "./notify.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { miknatisKapi } from "./miknatis.js?v=9.48.10";
import { kapiResmi } from "./ev-nese.js?v=9.48.10";
import { kapiTema, kapiUst, kapiMiknatis } from "./kapi-tema.js?v=9.48.10";
import { benimMi, isSatiri, kimeAdi, kimeDegeri, kkCiz, kkPanel, kkPanelAcik, kkPanelKapat, uyariOku } from "./anaekran.js?v=9.48.10";
import { psGorevi } from "./ps-veri.js?v=9.48.10";

const SAKLA = "arslanlife_bugun_liste", GUN = ["Paz", "Pzt", "Sal", "Çrş", "Per", "Cum", "Cmt"];
export const duzListeMi = () => { try { return localStorage.getItem(SAKLA) === "1"; } catch { return false; } };
export function bugunGorunumDegistir() {
  try { localStorage.setItem(SAKLA, duzListeMi() ? "0" : "1"); } catch {}
  window.goHome();
  kkCiz();
  showToast(duzListeMi() ? "Bugün kartı düz liste oldu." : "Bugün kartı buzdolabı oldu.");
}

const gunNesne = (iso) => new Date(`${iso}T12:00:00`);
const uzak = (iso) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${todayISO()}T12:00:00Z`)) / 86400000);
const uzunGun = (iso) => gunNesne(iso).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });
const kimlik = (id) => (typeof id === "string" ? `'${escapeHtml(id)}'` : Number(id));
const yediGun = () => Array.from({ length: 7 }, (_, i) => gunEkle(todayISO(), i + 1));
const uyariGunu = (a) => (typeof a.date === "string" && a.date ? a.date.slice(0, 10) : "");

// ---- tahta: sütun dar olduğu için ilk iki kelime ve bir resim ----
const RESIM = [[/market|alışveriş|migros/i, "🛒"], [/fatura|öde|taksit|kira/i, "💡"], [/hediye|doğum ?gün/i, "🎁"], [/araba|araç|lastik|servis/i, "🚗"], [/temizl|yıka|süpür|çamaşır|ütü/i, "🧹"], [/doktor|hastane|muayene|tahlil|diş/i, "🏥"], [/kargo|paket|iade/i, "📦"], [/ara\b|telefon/i, "📞"], [/kıyafet|dolap/i, "👕"], [/luna|\bra\b|kedi|veteriner|mama/i, "🐈"], [/yemek|pişir/i, "🍲"]];
export const isResmi = (s) => RESIM.find(([k]) => k.test(s))?.[1] || "📌";
export const kisaSoz = (s) => String(s || "").replace(/[^\p{L}\p{N}\s'’.]/gu, " ").trim().split(/\s+/).slice(0, 2).map(k => (k.length > 8 ? `${k.slice(0, 7)}.` : k));
export const isRengi = (t) => (!t.assignee || t.assignee === "İkimiz" ? "mavi" : benimMi(t) ? "sari" : "pembe");
// Yedi günün kayıtları: yaklaşanlar, o güne yazılmış işler ve yaklaşanlara daha girmemiş faturalar.
function gunKayitlari(gun) {
  const y = uyariOku().map((a, i) => ({ a, i })).filter(x => uyariGunu(x.a) === gun);
  const f = (state.shared.bills || []).filter(b => b && !b.deleted).filter(b => { const v = faturaVadesi(b, todayISO()); return v?.gun === gun && v.kalan > 5; });
  const r = (state.shared.routines || []).filter(x => x && !x.deleted && rutinGunuMu(x, gun));
  return { y, f, r, isler: getPendingTasks().filter(t => t.date === gun) };
}
function sutun(gun) {
  const { y, f, isler } = gunKayitlari(gun), d = gunNesne(gun);
  const l = [...y.map(({ a }) => ({ ikon: a.icon, ad: a.title, renk: a.urgent ? "acil" : "plan" })), ...f.map(b => ({ ikon: "💡", ad: b.name, renk: "plan" })), ...isler.map(t => ({ ikon: isResmi(t.text), ad: t.text, renk: isRengi(t) }))];
  const soz = l.length ? kisaSoz(l[0].ad) : [];
  return `<button type="button" class="bd-gun" data-gun="${gun}" onclick="bdGun('${gun}')" aria-label="${uzunGun(gun)}, ${l.length ? `${l.length} kayıt` : "boş"}"><small>${GUN[d.getDay()]}</small><b>${d.getDate()}</b>${l.length ? `<i>${l[0].ikon}</i><span class="bd-el ${l[0].renk}">${soz.map(k => `<u class="${k.length > 5 ? "uzun" : ""}">${escapeHtml(k)}</u>`).join("")}</span>${l.length > 1 ? `<em>+${l.length - 1}</em>` : ""}` : `<i class="bos">+</i>`}</button>`;
}

// ---- notlar ----
function not(t, i) {
  const g = t.isOverdue ? -uzak(t.date) : 0;
  return `<div class="bd-not ${isRengi(t)}" data-not="${t.date}|${escapeHtml(String(t.id))}" style="--don:${[-2.4, 2, 1.6, -2][i % 4]}deg;--mik:${["#ef4444", "#2563eb", "#f59e0b", "#7c3aed"][i % 4]}" onclick="bdNot('${t.date}', ${kimlik(t.id)})">
    <p class="bd-el">${ucMu(t) ? "★ " : ""}${t.routineId ? "🔁 " : ""}${escapeHtml(t.text)}</p>${g ? `<span class="bd-damga">${g === 1 ? "DÜNDEN" : `${g} GÜN GEÇTİ`}</span>` : ""}
    <div><button type="button" class="bd-kut" title="Tamamla" aria-label="Tamamla: ${escapeHtml(t.text)}" onclick="event.stopPropagation();bdBitir('${t.date}', ${kimlik(t.id)}, this)"><i></i></button><b>${escapeHtml(t.assignee === profileDisplayName() ? "Sen" : t.assignee || "İkimiz")}</b></div></div>`;
}
// PS Plus'ın son günleri: listede kaydı olmayan not. Dokununca oyunlar açılır, kutusu hepsini eklendi sayar.
const psNotu = (g) => `<div class="bd-not mavi" style="--don:-2deg;--mik:#2563eb" role="button" onclick="openApp('ps5')">
    <p class="bd-el">🎮 ${escapeHtml(g.metin)}</p><span class="bd-damga">${g.kalan.toLocaleUpperCase("tr-TR")}</span>
    <div><button type="button" class="bd-kut" title="Hepsini ekledim" aria-label="Hepsini ekledim" onclick="event.stopPropagation();flm('psHepsiEkli')"><i></i></button><b>Sen</b></div></div>`;
const luna = (boy) => `<svg class="yu-svg bd-luna" viewBox="-60 0 120 ${boy}" aria-hidden="true">${kedi("luna-tostum", 0, boy, boy * 0.93)}</svg>`;
const bitenler = () => ((state.shared.gorev || {})[todayISO()] || []).filter(t => t && !t.deleted && t.done).map(t => ({ ...t, date: todayISO() }));
const bitenDugme = (n) => (n ? `<button type="button" class="bd-el bd-biten" onclick="kkPanel('dolapbiten')">${n} not bitti ✓</button>` : "");

// v: { tum, ozel (hazır satırlar), ozelAcik, ozelSayi }
export function buzdolabiHtml({ tum, ozel, ozelAcik, ozelSayi }) {
  const b = todayISO(), hepsi = getPendingTasks().filter(t => t.date <= b);
  const sira = (t) => (!benimMi(t) ? 4 : ucMu(t) ? 0 : t.routineId ? 3 : t.isOverdue ? 2 : 1), l = hepsi.sort((x, y) => sira(x) - sira(y)), geciken = l.filter(t => t.isOverdue && benimMi(t)).length;
  const psG = psGorevi(), sinir = psG ? 3 : 4, gorunen = tum ? l : l.slice(0, sinir), n = bitenler().length, adet = gorunen.length + (psG ? 1 : 0), tek = adet % 2 === 1;
  const uyari = uyariOku().map((a, i) => ({ a, i })).filter(({ a }) => uyariGunu(a) <= b && !(psG && a.kind === "ps5" && a.git?.[1] === "plus")), ev = getSmartHomeAlerts(), son = gunEkle(b, 7);
  const sonrasi = uyariOku().filter(a => uyariGunu(a) > son).length + getPendingTasks().filter(t => t.date > son).length;
  const tema = kapiTema(), resim = adet ? "" : kapiResmi();
  return `<section class="bd ${tema ? `t-${tema}` : ""}"><div class="bd-kapi ust">${kapiUst(tema)}<div class="bd-bas"><b>Önümüzdeki 7 gün</b><button type="button" class="bd-sonra bd-ay" onclick="ayAc()">Bütün ay ›</button><button type="button" class="bd-sonra" onclick="kkPanel('dolapsonra')">Sonrası${sonrasi ? ` (${sonrasi})` : ""} ›</button></div><div class="bd-tahta">${yediGun().map(sutun).join("")}</div></div>
    <div class="bd-kapi alt"><div class="bd-bas"><h2 class="bd-harf" aria-label="Bugün">${[..."BUGÜN"].map(h => `<span aria-hidden="true">${h}</span>`).join("")}</h2>${kapiMiknatis(tema)}<button type="button" class="bd-d" onclick="openTasksFromHome()">Liste</button></div>
    ${adet ? `<div class="bd-notlar">${psG ? psNotu(psG) : ""}${gorunen.map(not).join("")}${tek ? `<div class="bd-bosluk">${bitenDugme(n)}${luna(96)}</div>` : ""}</div>` : `<div class="bd-kapibos"><p class="bd-el">${n ? "Bugünün notları bitti!" : "Bugün için not yok."}</p>${bitenDugme(n)}${resim ? `<div class="bd-resim" role="button" aria-label="Kapı resmini aç" onclick="kkPanel('kapiresim')">${resim}</div>` : luna(112)}<button type="button" class="bd-ciz" onclick="kkPanel('kapiresim')">🖍️ ${resim ? "Resme ekle" : "Bu haftanın resmini çiz"}</button></div>`}
    ${ev.map(a => `<div class="bd-serit"><button type="button" class="bd-kut" title="Tamamla" aria-label="Tamamla: ${escapeHtml(a.title)}" onclick="completeSmartHomeTask('${escapeHtml(a.actionTaskKey)}', '${escapeHtml(a.deviceKey)}', '${escapeHtml(a.title.replace(/['\\]/g, " "))}')"><i></i></button><span class="${a.urgent ? "acil" : ""}" onclick="openApp('akilliev')">${a.icon} ${escapeHtml(a.title)}</span></div>`).join("")}
    ${(tum ? uyari : uyari.slice(0, 3)).map(({ a, i }) => `<div class="bd-serit" role="button" onclick="uyariyaGit(${i})"><span class="${a.urgent ? "acil" : ""}">${a.icon} ${escapeHtml(a.title || "")}</span><em>${escapeHtml(a.badge || "")} ›</em></div>`).join("")}
    ${miknatisKapi()}
    ${ozelAcik && ozel ? `<div class="bd-ozel">${ozel}</div>` : ""}
    <div class="bd-dip">${l.length > sinir || uyari.length > 3 ? `<button type="button" onclick="kkAc('tum')">${tum ? "Daha az göster" : l.length > sinir ? `+${l.length - sinir} not daha` : `+${uyari.length - 3} hatırlatma`}</button>` : ""}${!tek && adet ? bitenDugme(n) : ""}${geciken ? `<button type="button" onclick="kkBugune()">${geciken} gecikeni bugüne al</button>` : ""}${ozelSayi ? `<button type="button" onclick="kkAc('ozel')">🔒 ${ozelSayi} özel ${ozelAcik ? "▴" : "▾"}</button>` : ""}</div>
    <div class="bd-ekle"><input id="kkIsYaz" class="bd-el" placeholder="+ yeni not yapıştır" aria-label="Yeni not" enterkeyhint="done" onkeydown="if(event.key==='Enter')kkIsEkle()" /><button type="button" class="bd-d" title="Kimin işi" onclick="kkKime()">${escapeHtml(kimeAdi())} ▾</button><button type="button" class="bd-d" title="Notu yapıştır" aria-label="Notu yapıştır" onclick="kkIsEkle()">✓</button></div></div></section>`;
}

// Biten not buruşup düşer, sonra kayda geçer.
export function bdBitir(gun, id, dugme) {
  const n = dugme.closest(".bd-not");
  if (n.classList.contains("bd-dusen")) return;
  n.classList.add("bd-dusen");
  const metin = getPendingTasks().find(t => t.date === gun && t.id === id)?.text || "";
  setTimeout(() => {
    n.classList.remove("bd-dusen");
    const geri = completeTaskFromHome(gun, id);
    kkCiz();
    showToast(`✓ ${metin}`, { undoLabel: "Geri al", onUndo: () => { gorevYeniden(gun, geri); kkCiz(); } });
  }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 480);
}
// Kart bu sırada yeniden çizilirse taşınan ya da düşen not elden kaçar.
export const dolapMesgul = () => Boolean(document.querySelector(".bd-hayalet, .bd-dusen"));

// ---- paneller ----
let acikGun = "", acikNot = null;
export const bdGunSec = (gun) => { acikGun = gun; };
export function bdGun(gun) { acikGun = gun; kkPanel("dolapgun"); }
export function bdNot(gun, id) { acikNot = { gun, id }; kkPanel("dolapnot"); }
const isSatirlari = (l) => l.map(t => isSatiri(t, `bdNot('${t.date}', ${kimlik(t.id)})`)).join("");
const uyariSatiri = ({ a, i }) => `<div class="kk-is" role="button" onclick="kkPanelKapat();uyariyaGit(${i})"><span class="kk-ik">${a.icon}</span><div><b>${escapeHtml(a.title || "")}</b></div><em class="${a.urgent ? "gecti" : ""}">${escapeHtml(a.badge || "")} ›</em></div>`;
panelEkle("dolapgun", () => {
  const { y, f, r, isler } = gunKayitlari(acikGun), bos = !y.length && !f.length && !isler.length;
  return { ad: uzunGun(acikGun), ic: `${bos ? `<div class="kk-tamam">${r.length ? "Bu güne ayrıca yazılmış iş yok." : "Bu gün boş. Aşağıya yaz, tahtaya geçsin."}</div>` : ""}${y.map(uyariSatiri).join("")}${f.map(b => `<div class="kk-is" role="button" onclick="kkTam('ev')"><span class="kk-ik">💡</span><div><b>${escapeHtml(b.name)}</b><small>Son ödeme günü</small></div><em>›</em></div>`).join("")}${isSatirlari(isler)}
    ${r.length ? `<div class="kk-alt">O günün rutinleri</div>${r.map(x => `<div class="kk-is"><span class="kk-ik">🔁</span><div><b>${escapeHtml(x.text)}</b></div><em>${escapeHtml(x.assignee || "İkimiz")}</em></div>`).join("")}` : ""}
    <div class="kk-ekle"><input id="bdGunYaz" placeholder="+ Bu güne iş yaz" aria-label="Bu güne iş yaz" enterkeyhint="done" onkeydown="if(event.key==='Enter')bdGunEkle()" /><button class="kk-d" title="Kimin işi" onclick="kkKime()">${escapeHtml(kimeAdi())}</button><button class="kk-d dolu" onclick="bdGunEkle()">Ekle</button></div>` };
}, { ortak: true });
export async function bdGunEkle() {
  const i = document.getElementById("bdGunYaz"), metin = i?.value.trim();
  if (!metin) { i?.focus(); return; }
  i.value = "";
  const g = gorevOku(metin, acikGun);
  await window.jarvisYaptir({ is: "gorev_ekle", metin: g.metin, tarih: g.tarih, saat: g.saat, kime: kimeDegeri() }, "");
  kkCiz();
}
panelEkle("dolapnot", () => {
  const t = getPendingTasks().find(x => x.date === acikNot?.gun && x.id === acikNot.id);
  if (!t) return { ad: "Not", ic: `<div class="kk-tamam">Bu iş bitti ya da başka güne geçti.</div>` };
  const es = profileDisplayName(partnerProfileId()), no = `'${t.date}', ${kimlik(t.id)}`, gunler = [todayISO(), ...yediGun()].filter(g => g !== t.date);
  return { ad: "Not", ic: `<div class="bd-buyuk ${isRengi(t)}"><p class="bd-el">${escapeHtml(t.text)}</p><b>${escapeHtml(t.assignee === profileDisplayName() ? "Sen" : t.assignee || "İkimiz")}, ${t.date === todayISO() ? "bugün" : uzunGun(t.date)}</b></div>
    <div class="kk-dugmeler"><button class="kk-d dolu" onclick="bdPanelBitir(${no})">✓ Bitti</button>${t.isVirtualRoutine || t.date > todayISO() ? "" : `<button class="kk-d" onclick="ucIs(${no});kkCiz()">${ucMu(t) ? "★ Öncelikten çıkar" : "☆ Öncelikli yap"}</button>`}</div>
    ${t.isVirtualRoutine ? `<p class="muted">Rutin iş taşınmaz, kendi gününde yine gelir.</p>` : `<div class="kk-alt">Kimin işi</div><div class="bd-gunler uc">${[[profileDisplayName(), "Benim"], ["İkimiz", "İkimizin"], [es, `${es} yapsın`]].map(([k, ad]) => `<button class="kk-d ${(t.assignee || "İkimiz") === k ? "dolu" : ""}" aria-pressed="${(t.assignee || "İkimiz") === k}" onclick="bdDevret(${no}, '${escapeHtml(k)}')">${escapeHtml(ad)}</button>`).join("")}</div><div class="kk-alt">Başka güne geçir</div><div class="bd-gunler">${gunler.map(g => `<button class="kk-d" onclick="bdTasi(${no}, '${g}')">${g === todayISO() ? "Bugün" : `${GUN[gunNesne(g).getDay()]} ${gunNesne(g).getDate()}`}</button>`).join("")}</div>`}` };
}, { ortak: true });
// İşi devreder; eşe geçen iş onun telefonuna bildirim olarak da gider.
export function bdDevret(gun, id, kim) {
  const t = (state.shared.gorev?.[gun] || []).find(x => x.id === id), eski = t?.assignee || "İkimiz";
  if (!t || eski === kim) return;
  const yaz = (k) => { t.assignee = k; t.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(true); kkCiz(); };
  yaz(kim);
  const ese = kim === profileDisplayName(partnerProfileId());
  if (ese) eseHaber(`📌 ${profileDisplayName()} sana bir iş verdi`, t.text, { git: gorevGit(gun, t.id) });
  showToast(ese ? `${kim} için: ${t.text}` : kim === "İkimiz" ? `İkinizin işi: ${t.text}` : `Artık sende: ${t.text}`, { undoLabel: "Geri al", onUndo: () => yaz(eski) });
}
export function bdPanelBitir(gun, id) {
  const geri = completeTaskFromHome(gun, id);
  kkPanelKapat();
  showToast("✓ Bitti.", { undoLabel: "Geri al", onUndo: () => { gorevYeniden(gun, geri); kkCiz(); } });
}
export function bdTasi(gun, id, hedef) {
  if (kkPanelAcik()) kkPanelKapat();
  goreviTasi(gun, id, hedef);
  kkCiz();
}
panelEkle("dolapbiten", () => ({ ad: "Bugün bitenler", ic: isSatirlari(bitenler()) || `<div class="kk-tamam">Daha biten not yok.</div>` }), { ortak: true });
panelEkle("dolapsonra", () => {
  const son = gunEkle(todayISO(), 7), y = uyariOku().map((a, i) => ({ a, i })).filter(({ a }) => uyariGunu(a) > son), t = getPendingTasks().filter(x => x.date > son);
  return { ad: "Bir haftadan sonrası", ic: `${y.map(uyariSatiri).join("")}${isSatirlari(t)}${y.length || t.length ? "" : `<div class="kk-tamam">Sonrası için yazılmış bir şey yok.</div>`}` };
}, { ortak: true });

// ---- sürükleme: basılı tutunca not kalkar, tahtadaki güne bırakılınca iş o güne geçer ----
export function dolapSurukle(alan) {
  if (!alan || alan.dataset.dolap) return;
  alan.dataset.dolap = "1";
  let bekle = 0, kay = 0, p = null, kutu = null, hayalet = null, hedef = null;
  const sec = (h) => { if (h === hedef) return; hedef?.classList.remove("bd-hedef"); hedef = h; hedef?.classList.add("bd-hedef"); };
  const tasi = () => { hayalet.style.transform = `translate(${p.x - p.dx}px, ${p.y - p.dy}px) rotate(-4deg) scale(.82)`; sec(document.elementFromPoint(p.x, p.y)?.closest(".bd-gun") || null); };
  const kaydir = () => { if (!hayalet) return; const v = p.y < 130 ? -6 : p.y > innerHeight - 95 ? 6 : 0; if (v) { window.scrollBy(0, v); tasi(); } kay = requestAnimationFrame(kaydir); };
  const bitir = () => { clearTimeout(bekle); cancelAnimationFrame(kay); sec(null); hayalet?.remove(); hayalet = null; kutu?.classList.remove("kk-kalkti"); };
  alan.addEventListener("touchstart", (e) => {
    bitir();
    const k = e.target.closest("[data-not]");
    if (!k || e.touches.length !== 1 || e.target.closest("button")) return;
    const t = e.touches[0], r = k.getBoundingClientRect();
    p = { x: t.clientX, y: t.clientY, dx: t.clientX - r.left, dy: t.clientY - r.top };
    kutu = k;
    bekle = setTimeout(() => {
      if (!kutu.isConnected || kkPanelAcik()) return;
      hayalet = kutu.cloneNode(true);
      hayalet.removeAttribute("data-not");
      hayalet.classList.add("bd-hayalet");
      hayalet.style.width = `${k.offsetWidth}px`;
      hayalet.style.transformOrigin = `${p.dx}px ${p.dy}px`;
      document.body.append(hayalet);
      kutu.classList.add("kk-kalkti");
      tasi();
      kaydir();
    }, 320);
  }, { passive: true });
  alan.addEventListener("touchmove", (e) => {
    const t = e.touches[0];
    if (!hayalet) { if (p && Math.hypot(t.clientX - p.x, t.clientY - p.y) > 9) clearTimeout(bekle); return; }
    e.preventDefault();
    e.stopPropagation();
    p.x = t.clientX;
    p.y = t.clientY;
    tasi();
  }, { passive: false });
  alan.addEventListener("touchend", (e) => {
    if (!hayalet) { clearTimeout(bekle); return; }
    e.preventDefault();
    const gun = hedef?.dataset.gun, [eski, id] = kutu.dataset.not.split("|");
    bitir();
    if (gun) bdTasi(eski, id.startsWith("routine_") ? id : Number(id), gun);
    else { kkCiz(); showToast("Notu yukarıdaki günlerden birinin üstüne bırak."); }
  });
  alan.addEventListener("touchcancel", () => { bitir(); });
  alan.addEventListener("contextmenu", (e) => { if (e.target.closest("[data-not]")) e.preventDefault(); });
}
