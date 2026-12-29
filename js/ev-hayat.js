// Evin yaşayan yanı: özel günler, kim gerçekte ne yapıyor, Ra'nın çaldığı iş, Luna'nın getirdiği not, küsme ve iki telefonda kutlama.
// Çizim js/ev-cizim.js, sahne ve söz js/yasayan-ev.js içindedir; burada yalnız kararlar ve paneller durur.
// shared.kutlama [{ id: "<profil>-<tür>", updatedAt, tarih, kim, tur }], shared.gunDurum içinde yer ve yerAn (js/birlestir.js yazar).
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { getPendingTasks, completeTaskFromHome } from "./liste.js?v=9.48.10";
import { getDayNutrition, gunHedefi } from "./beslenme.js?v=9.48.10";
import { canliKipi } from "./canli.js?v=9.48.10";
import { sahneAcik } from "./sahne.js?v=9.48.10";
import { postaBana, postaCevapla, postaSecenek } from "./jarvis-beyin.js?v=9.48.10";
import { sesHtml } from "./sesnot.js?v=9.48.10";
import { SURPRIZ_SOZ } from "./jarvis-huy.js?v=9.48.10";
import { uykudaMi } from "./ev-nese.js?v=9.48.10";

const ben = () => state.config.profile || "alperen", es = () => profileDisplayName(partnerProfileId());
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const oku = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const SAAT = 3600000;

// ---- özel günler ----
// Dini bayramlar Diyanet takviminden, yıl yıl eklenir: [ilk gün, son gün, ad].
const BAYRAM = [["2027-03-09", "2027-03-11", "Ramazan Bayramı"], ["2027-05-16", "2027-05-19", "Kurban Bayramı"]];
const ULUSAL = { "04-23": "23 Nisan kutlu olsun", "05-19": "19 Mayıs kutlu olsun", "08-30": "30 Ağustos kutlu olsun", "10-29": "Cumhuriyet Bayramı kutlu olsun" };
// { bayrak: 0|1|"yarim", agac, fisek, balon, kalp, cicek, yazi, soz }
export function ozelGun() {
  const d = new Date(), iso = todayISO(), ag = iso.slice(5), g = {}, yil = Number(iso.slice(0, 4)), dk = d.getHours() * 60 + d.getMinutes();
  const kisisel = canli(state.shared.specialDays).filter(s => s.monthDay === ag);
  if (ag >= "12-15" || ag <= "01-06") g.agac = 1;
  if ((ag === "12-31" && dk >= 1430) || (ag === "01-01" && dk < 40)) Object.assign(g, { fisek: 1, yazi: ag === "01-01" ? `Hoş geldin ${yil}` : `Güle güle ${yil}` });
  else if (ag === "01-01") g.yazi = `Mutlu yıllar ${yil}`;
  if (ULUSAL[ag]) Object.assign(g, { bayrak: 1, yazi: ULUSAL[ag] });
  if (ag === "10-28" && dk >= 780) g.bayrak = 1;
  if (ag === "11-10") Object.assign(g, { bayrak: "yarim", yazi: "Saygı ve özlemle" });
  if (ag === "02-14") Object.assign(g, { kalp: 1, yazi: "Sevgililer Gününüz kutlu olsun" });
  const b = BAYRAM.find(([x, y]) => iso >= x && iso <= y);
  if (b) Object.assign(g, { balon: 1, yazi: "İyi bayramlar" });
  if (kisisel.length) {
    const s = kisisel[0], dogum = /do[ğg]um/i.test(s.kind || ""), ad = String(s.name || "").trim().slice(0, 16);
    Object.assign(g, dogum ? { balon: 1, yazi: `İyi ki doğdun ${ad}` } : { kalp: 1, yazi: `${ad} kutlu olsun` });
  }
  return Object.keys(g).length ? g : null;
}

// ---- kim gerçekte nerede: yalnız uygulamanın gerçekten bildiği anlar ----
export function simdikiYer() {
  if (state.spor.activeSession && Date.now() - (state.spor.activeSession.startedAt || 0) < 4 * SAAT) return "spor";
  if (canliKipi() === "mutfak") return "mutfak";
  if (sahneAcik()) return "salon";
  if (Date.now() - Number(state.spor.sleep?.bedMarkAt || 0) < 11 * SAAT || uykudaMi(ben())) return "yatak";
  return "";
}
const SURE = { spor: 3, mutfak: 2, salon: 3, yatak: 11 };
export function esinYeri() {
  if (uykudaMi(partnerProfileId())) return "yatak";
  const d = canli(state.shared.gunDurum).find(x => x.id === partnerProfileId());
  return d?.yer && Date.now() - Number(d.yerAn || 0) < (SURE[d.yer] || 2) * SAAT ? d.yer : "";
}

// ---- Ra'nın çaldığı iş: üç kez ertelenen ya da üç gündür bekleyen iş, günde bir tane ----
const CALINTI = "arslanlife_calinti";
const gunFark = (iso) => Math.round((Date.parse(`${todayISO()}T12:00:00`) - Date.parse(`${iso}T12:00:00`)) / 86400000);
const agirlik = (t) => (Number(t.ertele) || 0) + Math.max(0, gunFark(t.date));
// En az n kez ertelenen ya da n gündür bekleyen kendi işlerin, en ağırı önce (kedi mahkemesi de buradan alır).
export function bekleyenIsler(n) {
  return getPendingTasks().filter(t => !t.isVirtualRoutine && !t.routineId && t.date <= todayISO() && (!t.assignee || t.assignee === "İkimiz" || t.assignee === profileDisplayName()) && !SURPRIZ_SOZ.test(t.text || "") && agirlik(t) >= n).sort((a, b) => agirlik(b) - agirlik(a) || a.id - b.id);
}
export const calinti = () => (oku(CALINTI).gun === todayISO() ? null : bekleyenIsler(3)[0] || null);
panelEkle("calinti", () => {
  const t = calinti();
  return { ad: "🐾 Ra bir iş getirdi", ic: t ? `<p class="eh-soz">“Bu iş günlerdir yerde sürünüyordu. Ben aldım. Ne yapıyoruz?”</p><div class="kk-kart eh-not">${escapeHtml(t.text)}</div>
    <div class="eh-dugme"><button class="kk-d dolu" onclick="calintiYap('bugun')">💪 Bugün yapacağım</button><button class="kk-d" onclick="calintiYap('bitti')">✓ Yaptım bile</button><button class="kk-d" onclick="calintiYap('es')">🤝 ${escapeHtml(es())} yapsın</button><button class="kk-d" onclick="calintiYap('sil')">🗑️ Artık gerekmiyor</button></div>${window.davaVar?.() ? `<button class="kk-d tam" onclick="kkPanel('mahkeme')">⚖️ Mahkemeye taşı</button>` : ""}` : `<p class="eh-soz">“Bende bir şey yok. Patilerim boş.”</p>` };
});
export function calintiYap(ne) {
  const t = calinti(), x = t && (state.shared.gorev?.[t.date] || []).find(y => y.id === t.id);
  if (!x) return;
  const eski = { ...x }, simdi = Date.now(), bugun = todayISO();
  let yeni = null;
  yaz(CALINTI, { gun: bugun });
  if (ne === "bitti") completeTaskFromHome(t.date, t.id);
  else if (ne === "sil" || t.date !== bugun) Object.assign(x, { deleted: true, updatedAt: simdi });
  if (ne === "es" || ne === "bugun") {
    const kime = ne === "es" ? es() : x.assignee || "İkimiz";
    // Sayaç sıfırlanır: söz verilen iş ertesi gün hemen geri gelmesin.
    if (t.date === bugun) Object.assign(x, { assignee: kime, ertele: 0, updatedAt: simdi });
    else { yeni = { id: simdi, updatedAt: simdi, text: x.text, assignee: kime, done: false, ...(x.proje ? { proje: x.proje } : {}) }; (state.shared.gorev[bugun] ||= []).push(yeni); }
  }
  saveLocal();
  pushSharedToCloud(true);
  window.kkPanelKapat();
  window.kkCiz();
  showToast({ bitti: "✅ Bitti sayıldı. Ra hayal kırıklığına uğradı.", bugun: "💪 Bugünün listesinde.", es: `🤝 ${es()} için yazıldı.`, sil: "🗑️ Silindi." }[ne], {
    type: "success", duration: 5000, undoLabel: "Geri al", onUndo: () => {
      const an = Date.now();
      Object.keys(x).forEach(k => { if (!(k in eski)) delete x[k]; });
      Object.assign(x, eski, { deleted: false, updatedAt: an });
      if (yeni) Object.assign(yeni, { deleted: true, updatedAt: an });
      saveLocal(); pushSharedToCloud(true); window.kkCiz();
    }
  });
}

// ---- postacı Luna ----
panelEkle("evposta", () => {
  const p = postaBana().at(-1);
  if (!p) return { ad: "✉️ Zarf boş", ic: `<p class="eh-soz">“Hepsini teslim ettim. Bahşiş mama olarak alınır.”</p>` };
  const kalp = p.metin === "💗", n = postaBana().length;
  return { ad: `✉️ ${escapeHtml(es())} ${p.secenek ? "soruyor" : "yazdı"}`, ic: `<div class="eh-mektup">${kalp ? `<span>💗</span>Seni düşünüyor` : escapeHtml(p.metin)}</div>${sesHtml(p)}
    <div class="eh-dugme">${p.secenek ? postaSecenek(p).map((c, i) => `<button class="kk-d dolu" onclick="evPostaSec(${p.id}, ${i})">${escapeHtml(c)}</button>`).join("") : (kalp ? ["💗"] : ["Tamam 👍", "Şu an olmaz", "💗"]).map(c => `<button class="kk-d" onclick="evPostaCevap(${p.id}, '${c}')">${c}</button>`).join("")}<button class="kk-d dolu" onclick="evPostaCevap(${p.id})">Yaz…</button></div>${n > 1 ? `<p class="eh-soz">Luna'nın çantasında ${n - 1} zarf daha var.</p>` : ""}` };
});
export function evPostaSec(id, i) { const p = postaBana().find(x => x.id === id), c = p && postaSecenek(p)[i]; if (c) evPostaCevap(id, c); }
export function evPostaCevap(id, soz = "") {
  postaCevapla(id, soz);
  if (!postaBana().some(p => p.id === id) && !postaBana().length) window.kkPanelKapat();
  window.kkCiz();
}

// ---- küsme: iki gün uğranmazsa Luna sırtını döner, iki dokunuşta barışır ----
const KUS = "arslanlife_kus";
let kusBakildi = false;
export function kusMu() {
  const k = oku(KUS), simdi = Date.now();
  if (!kusBakildi) { kusBakildi = true; if (k.son && simdi - k.son > 48 * SAAT) k.kus = 2; }
  if (!k.son || simdi - k.son > 60000 || k.kus !== oku(KUS).kus) yaz(KUS, { ...k, son: simdi });
  return Number(k.kus) || 0;
}
export function kusDokun() { const k = oku(KUS), kus = Math.max(0, (Number(k.kus) || 0) - 1); yaz(KUS, { son: Date.now(), kus }); return kus; }

// ---- kutlama: hedef tutunca iki telefonda da bir kez ----
const KUTLA = "arslanlife_kutla";
const TUR = { spor: "bugünkü sporu bitirdi", su: "su hedefini tamamladı", protein: "protein hedefini tutturdu", isler: "bugünün bütün işlerini bitirdi" };
export function kutlamaBak() {
  const b = todayISO(), { totals: t } = getDayNutrition(b), h = gunHedefi(), l = canli(state.shared.kutlama), bugun = canli(state.shared.gorev?.[b]).filter(x => !x.assignee || x.assignee === "İkimiz" || x.assignee === profileDisplayName());
  const oldu = {
    spor: canli(state.spor.history).some(x => x.date === b), su: h.waterMl > 0 && t.waterMl >= h.waterMl, protein: h.protein > 0 && t.protein >= h.protein,
    isler: bugun.length >= 3 && bugun.every(x => x.done)
  };
  const yeni = Object.keys(oldu).filter(k => oldu[k] && !l.some(x => x.id === `${ben()}-${k}` && x.tarih === b));
  if (!yeni.length) return;
  const idler = new Set(yeni.map(k => `${ben()}-${k}`));
  state.shared.kutlama = [...l.filter(x => !idler.has(x.id)), ...yeni.map(tur => ({ id: `${ben()}-${tur}`, updatedAt: Date.now(), tarih: b, kim: ben(), tur }))];
  saveLocal();
  pushSharedToCloud();
}
const gorulmemis = () => { const g = oku(KUTLA), b = todayISO(); return canli(state.shared.kutlama).filter(x => x.tarih === b && TUR[x.tur] && !(g.gun === b && (g.l || []).includes(x.id))); };
// Aynı kişinin birikenleri tek kutlamada birleşir: { kim, soz }
export function kutlamaAl() {
  const l = gorulmemis();
  if (!l.length) return null;
  const kim = l[0].kim, g = oku(KUTLA), b = todayISO(), bunlar = l.filter(x => x.kim === kim), sozler = bunlar.map(x => TUR[x.tur]);
  yaz(KUTLA, { gun: b, l: [...(g.gun === b ? g.l || [] : []), ...bunlar.map(x => x.id)] });
  return { kim, soz: kim === ben() ? `Bravo ${profileDisplayName()}!` : `${es()} başardı!`, alt: `${sozler.length > 1 ? `${sozler.slice(0, -1).join(", ")} ve ${sozler.at(-1)}` : sozler[0]}` };
}

export function hayatVeri() {
  const t = calinti(), p = postaBana().at(-1);
  return { gun: ozelGun(), calinti: t ? t.id : 0, posta: p ? p.id : 0, kus: kusMu() };
}
