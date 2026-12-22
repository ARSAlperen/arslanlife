// Dedektif: "neden yorgunum?" sorusunda son 7 günü önceki 28 günle ve hedefle karşılaştırır.
// Hesabı uygulama yapar; kanıt yetersizse şüpheli gösterilmez, sebep kesinmiş gibi yazılmaz.
import { state, todayISO } from "./state.js?v=8.35.0";
import { gunEkle } from "./brifing.js?v=8.35.0";
import { getPlanWeightRecord, getProfileGoal } from "./beslenme.js?v=8.35.0";
import { kiloEgim } from "./kilo.js?v=8.35.0";
import { mikroOzet, kisiTuru } from "./mikro.js?v=8.35.0";

const tr = (n, k = 0) => (Math.round(n * 10 ** k) / 10 ** k).toLocaleString("tr-TR");
const ort = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const gebeMi = () => getProfileGoal().pregnant;
const dk = (s) => (/^\d{2}:\d{2}$/.test(s || "") ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : null);

function gunOku(g) {
  const d = state.spor?.nutrition?.days?.[g] || {}, m = (d.meals || []).filter(x => x && !x.deleted), t = (k) => m.reduce((a, x) => a + (Number(x[k]) || 0), 0);
  // Bugün henüz bitmediği için beslenmesi sayılmaz.
  const bitti = g < todayISO(), dolu = bitti && m.length >= 2;
  const h = (state.spor?.history || []).filter(x => x && !x.deleted && x.date === g);
  const takvim = (state.jarvis?.takvim || []).filter(x => x.gun === g && dk(x.bas) != null && dk(x.bit) > dk(x.bas)).reduce((a, x) => a + dk(x.bit) - dk(x.bas), 0) / 60;
  return {
    uyku: Number(state.spor?.sleep?.logs?.[g]?.hours) || null, protein: dolu ? t("protein") : null, kcal: dolu ? t("kcal") : null, su: (bitti && Number(d.waterMl)) || null,
    kafein: dolu ? mikroOzet(g, kisiTuru(getProfileGoal())).kafein || null : null,
    spor: h.length ? 1 : 0, hacim: h.reduce((a, x) => a + (Number(x.volumeKg) || 0), 0), toplanti: takvim || null
  };
}
const topla = (bas, n) => Array.from({ length: n }, (_, i) => gunOku(gunEkle(todayISO(), -bas - i)));
const al = (l, k) => l.map(x => x[k]).filter(x => x != null);

// Deneyler: üç gün sürer, sonunda ölçülen değer öncesiyle karşılaştırılır.
export const DENEY = {
  uyku: { ad: "Bu gece ve sonraki iki gece 30 dakika erken yat", olcu: "uyku", birim: "saat", k: 1 },
  protein: { ad: "Üç gün boyunca kahvaltıya protein ekle", olcu: "protein", birim: "g protein", k: 0 },
  kcal: { ad: "Üç gün öğün atlama, günlük hedefine ulaş", olcu: "kcal", birim: "kcal", k: 0 },
  su: { ad: "Üç gün her öğünde bir bardak su iç", olcu: "su", birim: "ml su", k: 0 },
  kafein: { ad: "Üç gün öğleden sonra kafeini bırak", olcu: "uyku", birim: "saat uyku", k: 1 },
  yuk: { ad: "Üç gün ağır antrenmana ara ver, yalnız yürü", olcu: "uyku", birim: "saat uyku", k: 1 },
  takviye: { ad: "Üç gün takviyelerini aynı saatte al ve işaretle", olcu: "uyku", birim: "saat uyku", k: 1 }
};

export function incele(konu = "yorgun") {
  const son = topla(0, 7), once = topla(7, 28), gebe = gebeMi(), t = state.spor?.nutrition?.targets || {}, l = [], temiz = [], eksik = [];
  const ekle = (k, ad, puan, kanit) => l.push({ k, ad, puan, kanit });
  // Uyku: hedefe ve kendi normaline göre.
  const u = al(son, "uyku"), uo = al(once, "uyku"), hedefU = Number(state.spor?.sleep?.targetHours) || 7.5;
  if (u.length < 3) eksik.push("uyku");
  else {
    const o = ort(u), eski = uo.length >= 5 ? ort(uo) : null, acik = hedefU - o, dusus = eski ? eski - o : 0, az = u.filter(x => x < hedefU - 1).length;
    if (acik >= 0.5 || dusus >= 0.5) ekle("uyku", "Az uyku", Math.max(acik, dusus) * 45, `son 7 günde ortalama ${tr(o, 1)} saat${eski && dusus >= 0.3 ? `, önceki haftalarda ${tr(eski, 1)}` : ""}${az ? `, ${az} gece hedefinin en az 1 saat altında` : ""}`);
    else temiz.push("uyku");
  }
  // Yük: antrenman hacmi ve aralıksız günler.
  const hacim = son.reduce((a, x) => a + x.hacim, 0), eskiHacim = once.reduce((a, x) => a + x.hacim, 0) / 4, sporGun = son.filter(x => x.spor).length;
  if (!once.some(x => x.spor) && !sporGun) eksik.push("spor");
  else if (eskiHacim > 0 && hacim > eskiHacim * 1.25) ekle("yuk", "Artan antrenman yükü", (hacim / eskiHacim - 1) * 90, `bu hafta ${tr(hacim)} kg kaldırdın, haftalık normalin ${tr(eskiHacim)} kg`);
  else if (sporGun >= 6) ekle("yuk", "Dinlenmeden spor", 45, `son 7 günün ${sporGun} gününde spor var`);
  else temiz.push("antrenman yükü");
  // Beslenme: iki öğünden az yazılan gün sayılmaz.
  const besin = (k, ad, hedef, esik, birim, puan) => {
    const x = al(son, k), y = al(once, k);
    if (x.length < 3) { eksik.push(ad.toLocaleLowerCase("tr-TR")); return; }
    const o = ort(x), eski = y.length >= 5 ? ort(y) : null, oran = hedef > 0 ? o / hedef : eski ? o / eski : 1;
    if (oran < esik) ekle(k, `Az ${ad.toLocaleLowerCase("tr-TR")}`, (1 - oran) * puan, `günde ortalama ${tr(o)} ${birim}${hedef > 0 ? `, hedefin ${tr(hedef)}` : `, normalin ${tr(eski)}`} (${x.length} günün kaydı)`);
    else temiz.push(ad.toLocaleLowerCase("tr-TR"));
  };
  besin("kcal", "Kalori", Number(t.kcal) || 0, 0.82, "kcal", 170);
  besin("protein", "Protein", Number(t.protein) || 0, 0.75, "g", 110);
  besin("su", "Su", Number(t.waterMl) || 0, 0.6, "ml", 80);
  const kf = al(son, "kafein"), sinir = gebe ? 200 : 400;
  if (kf.length >= 3) { const o = ort(kf), e = al(once, "kafein"), eski = e.length >= 5 ? ort(e) : null; if (o > sinir || (eski > 50 && o > eski * 1.4 && o > 150)) ekle("kafein", "Fazla kafein", o > sinir ? 60 : 35, `günde yaklaşık ${tr(o)} mg${eski ? `, önceden ${tr(eski)} mg` : ""}`); else temiz.push("kafein"); }
  const tk = state.shared?.pregnancy?.supplements || [], log = state.shared?.pregnancy?.suppLogs || {};
  if (gebe && tk.length && Object.keys(log).length) { const n = son.filter((_, i) => (log[gunEkle(todayISO(), -i - 1)] || []).length < tk.length).length; if (n >= 3) ekle("takviye", "Atlanan takviye", 30 + n * 5, `son 7 günün ${n} gününde takviyelerin hepsi işaretli değil`); else temiz.push("takviye"); }
  const tp = al(son, "toplanti"), tpo = al(once, "toplanti");
  if (tp.length >= 3 && tpo.length >= 5 && ort(tp) > ort(tpo) * 1.3) ekle("takvim", "Dolu takvim", 30, `günde ${tr(ort(tp), 1)} saat dolu, normalin ${tr(ort(tpo), 1)}`);
  // Konuya göre ağırlık: güçte yük ve protein, yorgunlukta uyku öne çıkar.
  const AGIRLIK = { yorgun: { uyku: 1.3, takvim: 1.1 }, guc: { protein: 1.4, kcal: 1.3, uyku: 1.1 } };
  l.forEach(x => { x.puan *= AGIRLIK[konu]?.[x.k] || 1; });
  const liste = l.sort((a, b) => b.puan - a.puan).slice(0, 3), ilk = liste.find(x => DENEY[x.k] && !(gebe && ["yuk", "kcal"].includes(x.k)));
  return { liste, temiz: [...new Set(temiz)], eksik: [...new Set(eksik)], deney: ilk?.k || "", gebe };
}
export function inceleSozu(konu) {
  const r = incele(konu), l = [];
  if (r.liste.length) l.push(`🕵️ ${r.liste.length === 1 ? "Tek şüpheli var" : `${r.liste.length} şüpheli var`}, güçlüden zayıfa:`, ...r.liste.map((x, i) => `${i + 1}. ${x.ad}: ${x.kanit}`));
  else l.push(r.temiz.length ? "🕵️ Kayıtlarında belirgin bir şüpheli yok." : "🕵️ Karar verecek kadar kayıt yok.");
  if (r.temiz.length) l.push(`Temiz çıkan: ${r.temiz.join(", ")}`);
  if (r.eksik.length) l.push(`Kayıt az, bakamadım: ${r.eksik.join(", ")}`);
  l.push(r.gebe && konu === "yorgun" ? "Gebelikte yorgunluk olağandır ama artıyorsa, nefes darlığı ya da baş dönmesi varsa doktorunu ara." : "Kayıtlar ipucu verir, kesin sebep söylemez. İki haftadan uzun sürerse doktora görün.");
  return { metin: l.join("\n"), deney: r.deney };
}

// ---- deney: jarvis.deney = { k, bas, once } ----
export function deneyKur(k) {
  const d = DENEY[k];
  return d ? { k, bas: todayISO(), once: ort(al(topla(1, 7), d.olcu)) } : null;
}
export function deneyDurumu() {
  const x = state.jarvis?.deney, d = DENEY[x?.k];
  if (!d) return null;
  const gecen = Math.round((Date.parse(`${todayISO()}T12:00:00Z`) - Date.parse(`${x.bas}T12:00:00Z`)) / 86400000);
  const simdi = ort(al(Array.from({ length: 3 }, (_, i) => gunOku(gunEkle(x.bas, d.olcu === "uyku" ? i + 1 : i))), d.olcu)), fark = x.once != null && simdi != null ? `${tr(x.once, d.k)} → ${tr(simdi, d.k)} ${d.birim}` : "";
  return { ad: d.ad, gun: Math.min(3, gecen + 1), bitti: gecen >= 3, fark };
}
export function deneyUyarisi() {
  const d = deneyDurumu();
  return d?.bitti ? [{ kind: "jarvis", icon: "🧪", title: `Deney bitti${d.fark ? `: ${d.fark}` : ""}. Nasıl hissettirdi?`, badge: "Anlat", urgent: false }] : [];
}

// ---- gelecekteki sen: bu gidişle altı ay ----
export function gelecekVeri() {
  const b = todayISO(), l = [], g28 = topla(0, 28), h = (state.spor?.history || []).filter(x => x && !x.deleted && x.date > gunEkle(b, -28)), gebe = gebeMi();
  if (h.length >= 2) l.push(`Son 4 haftada haftada ${tr(h.length / 4, 1)} spor. Böyle giderse 6 ayda yaklaşık ${Math.round(h.length / 4 * 26)} antrenman`);
  const u = al(g28, "uyku");
  if (u.length >= 7) l.push(`Uyku ortalaması ${tr(ort(u), 1)} saat, hedef ${tr(Number(state.spor?.sleep?.targetHours) || 7.5, 1)}`);
  const p = al(g28, "protein"), hp = Number(state.spor?.nutrition?.targets?.protein) || 0;
  if (p.length >= 7 && hp) l.push(`Protein hedefini kayıtlı ${p.length} günün ${p.filter(x => x >= hp * 0.9).length} gününde tutturdu`);
  const e = gebe ? null : kiloEgim(state.spor?.bodyLogs || []);
  if (e?.n >= 5 && e.span >= 14 && Math.abs(e.gunluk) * 7 >= 0.1) l.push(`Kilo şu sıra haftada ${tr(Math.abs(e.gunluk) * 7, 1)} kg ${e.gunluk < 0 ? "azalıyor" : "artıyor"}`);
  // Gidişatın kaba özeti: belirgin değişince mesaj yeniden yazılır, küçük oynamalarda yazılmaz.
  const imza = [Math.round(h.length / 4), u.length >= 7 ? Math.round(ort(u) * 2) : "", p.length >= 7 && hp ? Math.round(p.filter(x => x >= hp * 0.9).length / p.length * 3) : "", e?.n >= 5 ? Math.sign(Math.round(e.gunluk * 70)) : ""].join("|");
  return { l, gebe, imza, kilo: gebe ? null : getPlanWeightRecord()?.kg || null };
}
