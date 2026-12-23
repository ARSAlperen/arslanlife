// Kilo hızı: tek tartıma değil eğilime bakar. Alperen için hedefe göre haftalık hız ve kalori düzeltmesi,
// gebelikte haftaya göre alışılmış kilo aralığı (IOM/ACOG tablosu). Teşhis değildir; doktorun hedefi önceliklidir.
import { state, saveLocal, escapeHtml } from "./state.js?v=8.43.0";
import { pushPersonalToCloud } from "./firebase.js?v=8.43.0";
import { showToast } from "./ui.js?v=8.43.0";
import { getProfileGoal, getPregnancyInfo, syncNutritionTargetsFromBodyIfAuto } from "./beslenme.js?v=8.43.0";

let yenile = () => {};
export function registerKiloHook(cb) { yenile = cb; }

const GUN = 86400000;
const ms = (iso) => new Date(`${iso}T12:00:00`).getTime();
const yuv = (n, b = 1) => Math.round(n * 10 ** b) / 10 ** b;
const tr = (n, b = 1) => yuv(n, b).toLocaleString("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: b });
const isaretli = (n, b = 1) => `${n > 0 ? "+" : ""}${tr(n, b)}`;

// Son 21 günün en küçük kareler eğimi. Uç iki ölçüme bakmak yerine bütün noktaları kullanır.
export function kiloEgim(logs, gun = 21) {
  const l = (logs || []).filter(x => x?.date && Number(x.effKg ?? x.kg) > 0).map(x => ({ t: ms(x.date), kg: Number(x.effKg ?? x.kg) }));
  if (l.length < 2) return null;
  const son = l[l.length - 1].t;
  const p = l.filter(x => son - x.t <= gun * GUN);
  const span = Math.round((son - p[0].t) / GUN);
  if (p.length < 2 || span < 1) return null;
  const ot = p.reduce((s, x) => s + x.t, 0) / p.length, ok = p.reduce((s, x) => s + x.kg, 0) / p.length;
  const pay = p.reduce((s, x) => s + (x.t - ot) * (x.kg - ok), 0), payda = p.reduce((s, x) => s + (x.t - ot) ** 2, 0);
  const son7 = l.filter(x => son - x.t < 7 * GUN);
  return { gunluk: payda ? pay / payda * GUN : 0, n: p.length, span, ort: son7.reduce((s, x) => s + x.kg, 0) / son7.length, yas: Math.round((Date.now() - son) / GUN) };
}

// Haftalık hız, vücut ağırlığının yüzdesi olarak.
const HIZ = { cut: [-1, -0.25], maintain: [-0.25, 0.25], bulk: [0.1, 0.5] };

export function hizDurumu(logs, pg = getProfileGoal()) {
  const e = kiloEgim(logs);
  if (!e || e.yas > 10) return { hazir: false, metin: "Son 10 günde ölçüm yok. Birkaç sabah aç karnına tartılınca hızın burada görünür." };
  if (e.n < 4 || e.span < 7) return { hazir: false, metin: `Hız için en az 7 güne yayılmış 4 ölçüm gerekli (şu an ${e.n} ölçüm, ${e.span} gün).` };
  const hafta = e.gunluk * 7, oran = hafta / e.ort * 100;
  const tip = HIZ[pg.goalType] ? pg.goalType : "maintain";
  const [alt, ust] = HIZ[tip];
  const durum = oran < alt ? "hizli_dusus" : (oran > ust ? "yuksek" : "iyi");
  const bekle = Date.now() - (Number(pg.kcalAyarTs) || 0) < 14 * GUN;
  const yeterli = e.span >= 13 && e.n >= 6;
  let baslik, metin, delta = 0, renk = "#34d399";
  if (durum === "iyi") {
    baslik = "Hızın yerinde";
    metin = tip === "cut" ? "Bu hızda yağ verirken kasını koruma ihtimalin yüksek. Hedefi değiştirme." : (tip === "bulk" ? "Yağlanmadan kas kazanmak için uygun hız." : "Kilon sabit, hedefine uygun.");
  } else if (durum === "hizli_dusus") {
    baslik = tip === "cut" ? "Fazla hızlı veriyorsun" : "Hedefinin altında kalıyorsun";
    metin = tip === "cut" ? "Haftada %1'den hızlı kilo vermek kas ve güç kaybı riskini artırır." : "Bu hedef için biraz daha yemen gerekiyor.";
    delta = 150; renk = "#fda4af";
  } else {
    baslik = tip === "cut" ? "Yavaş ilerliyor" : "Hedefinden hızlı artıyor";
    metin = tip === "cut" ? "Spora yeni döndüğün için kas ve su artışı yağ kaybını gizleyebilir. Bel ölçün inceliyorsa acele etme; incelmiyorsa kaloriyi biraz kıs." : "Kaloriyi biraz kısmak yeterli.";
    delta = -150; renk = "#fcd34d";
  }
  if (delta && bekle) { metin = "Kaloriyi yakında ayarladın. Etkisini görmek için iki hafta bekle."; delta = 0; }
  else if (delta && !yeterli) { metin += " Karar için iki haftalık ölçüm daha sağlıklı olur."; delta = 0; }
  const [mn, mx] = [alt, ust].map(y => y / 100 * e.ort);
  return { hazir: true, hafta, oran, ort: e.ort, aralik: [mn, mx], durum, baslik, metin, delta, renk, n: e.n, span: e.span };
}

export function kcalAyarUygula(delta) {
  const pg = getProfileGoal();
  const d = Math.max(-150, Math.min(150, Number(delta) || 0));
  if (!d) return;
  syncNutritionTargetsFromBodyIfAuto();
  const once = Number(state.spor.nutrition.targets.kcal) || 0;
  state.spor.profileGoal = { ...pg, kcalAyar: Math.max(-400, Math.min(400, (pg.kcalAyar || 0) + d)), kcalAyarTs: Date.now() };
  if (pg.autoUpdateOnWeight) syncNutritionTargetsFromBodyIfAuto(true);
  else {
    // Elle girilen hedef korunur, yalnız kalori ve karbonhidrat kaydırılır.
    const t = state.spor.nutrition.targets;
    t.kcal = Math.max(1200, once + d);
    t.carbs = Math.max(20, Math.round((Number(t.carbs) || 0) + (t.kcal - once) / 4));
  }
  saveLocal();
  pushPersonalToCloud(true);
  const yeni = state.spor.nutrition.targets.kcal;
  showToast(yeni === once ? "Hedef zaten güvenli alt sınırda, değişmedi." : `🎯 Günlük hedef ${once} → ${yeni} kcal`, { type: "success", duration: 3600 });
  yenile();
}

// Gebelik öncesi BKİ'ye göre toplam artış ve ilk 13 haftada varsayılan 0,5-2 kg.
const GEBELIK = [[18.5, 12.5, 18], [25, 11.5, 16], [30, 6.8, 11.3], [Infinity, 5, 9]];
export function gebelikAraligi(onceKg, boyCm, hafta) {
  const bki = onceKg / (boyCm / 100) ** 2;
  const [, mn, mx] = GEBELIK.find(([ust]) => bki < ust);
  const h = Math.max(0, Math.min(40, hafta));
  const hesap = (ilk, top) => h <= 13 ? ilk * h / 13 : ilk + (top - ilk) * (h - 13) / 27;
  return { bki, alt: hesap(0.5, mn), ust: hesap(2, mx), topAlt: mn, topUst: mx };
}

export function gebelikOncesiKaydet() {
  const v = parseFloat(String(document.getElementById("kiloOnce")?.value || "").replace(",", "."));
  if (!(v >= 35 && v <= 200)) { showToast("35 ile 200 arasında bir kilo yaz.", { type: "error" }); return; }
  state.spor.profileGoal = { ...getProfileGoal(), prePregnancyKg: yuv(v) };
  saveLocal();
  pushPersonalToCloud(true);
  showToast("Kaydedildi.", { type: "success" });
  yenile();
}

// Bir haftada 1 kg ve üzeri artış. Çoğu zaman sudur ama gebelikte belirtilerle birlikteyse beklenmez.
export function aniArtis(logs) {
  const l = (logs || []).filter(x => Number(x.effKg) > 0);
  if (l.length < 2) return null;
  const son = l[l.length - 1];
  if (Date.now() - ms(son.date) > 5 * GUN) return null;
  const once = l.filter(x => { const f = (ms(son.date) - ms(x.date)) / GUN; return f >= 1 && f <= 7.5; });
  if (!once.length) return null;
  const fark = son.effKg - once[0].effKg;
  return fark >= 1 ? { fark: yuv(fark), gun: Math.round((ms(son.date) - ms(once[0].date)) / GUN) } : null;
}

export function kiloHizHtml(logs) {
  if (!logs.length) return "";
  const pg = getProfileGoal();
  if (pg.pregnant) return gebelikHtml(logs, pg);
  const h = hizDurumu(logs, pg);
  return `<div class="card">
    <div class="row" style="margin-bottom:6px;"><div style="font-weight:700;">⏱️ Kilo hızın</div>
      ${h.hazir ? `<b style="color:${h.renk};">${isaretli(h.hafta, 2)} kg/hafta</b>` : ""}</div>
    ${h.hazir ? `<div style="font-size:12.5px;line-height:1.5;"><b style="color:${h.renk};">${h.baslik}.</b> ${h.metin}</div>
      <div class="muted" style="font-size:11px;margin-top:5px;">7 gün ort. ${tr(h.ort)} kg • Hedefin için uygun aralık ${isaretli(h.aralik[0], 2)} ile ${isaretli(h.aralik[1], 2)} kg/hafta • ${h.span} günde ${h.n} ölçüm</div>
      ${h.delta ? `<button class="btn btn-sm btn-cyan" style="width:100%;margin-top:8px;" onclick="kcalAyarUygula(${h.delta})">Günlük hedefi ${h.delta > 0 ? "+" : ""}${h.delta} kcal değiştir</button>` : ""}`
      : `<div class="muted" style="font-size:12px;">${escapeHtml(h.metin)}</div>`}
  </div>`;
}

function gebelikHtml(logs, pg) {
  const preg = getPregnancyInfo(pg);
  const ani = aniArtis(logs);
  const aniHtml = ani ? `<div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);font-size:12px;line-height:1.5;">
    <b>${ani.gun} günde ${isaretli(ani.fark)} kg.</b> Çoğu zaman sudur. Yüzünde veya ellerinde şişme, geçmeyen baş ağrısı ya da görme bulanıklığı da varsa beklemeden doktorunu ara.</div>` : "";
  if (!pg.prePregnancyKg) {
    return `<div class="card"><div style="font-weight:700;margin-bottom:6px;">🤰 Gebelikte kilo</div>
      <div class="muted" style="font-size:12px;margin-bottom:8px;">Gebelikten önceki kilonu bir kez yaz, haftana göre alışılmış aralığı göstereyim.</div>
      <div class="row" style="gap:6px;"><input id="kiloOnce" type="text" inputmode="decimal" placeholder="örn. 60,5" style="margin:0;flex:1;" />
      <button class="btn btn-sm btn-green" onclick="gebelikOncesiKaydet()">Kaydet</button></div>${aniHtml}</div>`;
  }
  const son = kiloEgim(logs);
  const kg = son ? son.ort : Number(logs[logs.length - 1].effKg);
  const hafta = preg.weeks + (preg.days || 0) / 7;
  const a = gebelikAraligi(pg.prePregnancyKg, pg.heightCm, hafta);
  const fark = kg - pg.prePregnancyKg;
  const mak = Math.max(a.ust * 1.5, fark * 1.1, 4), mn = Math.min(0, fark * 1.1);
  const yer = (v) => Math.max(0, Math.min(100, (v - mn) / (mak - mn) * 100));
  const ic = fark >= a.alt - 0.3 && fark <= a.ust + 0.3;
  const metin = ic ? "Bu hafta için alışılmış aralıktasın." : (fark < a.alt ? "Alışılmış aralığın biraz altında. Sonraki kontrolde doktoruna sorabilirsin." : "Alışılmış aralığın biraz üstünde. Kalori kısma; sonraki kontrolde doktoruna sorabilirsin.");
  return `<div class="card">
    <div class="row" style="margin-bottom:8px;"><div style="font-weight:700;">🤰 Gebelikte kilo • ${preg.weeks}+${preg.days} hafta</div><b style="color:#f9a8d4;">${isaretli(fark)} kg</b></div>
    <div style="position:relative;height:10px;border-radius:999px;background:rgba(148,163,184,0.18);margin:6px 0 8px;">
      <div style="position:absolute;top:0;bottom:0;border-radius:999px;background:rgba(52,211,153,0.45);left:${yer(a.alt)}%;width:${yer(a.ust) - yer(a.alt)}%;"></div>
      <div style="position:absolute;top:-3px;width:4px;height:16px;border-radius:3px;background:#f9a8d4;left:calc(${yer(fark)}% - 2px);"></div>
    </div>
    <div style="font-size:12.5px;line-height:1.5;">${metin}</div>
    <div class="muted" style="font-size:11px;margin-top:4px;line-height:1.45;">Bu hafta için aralık: ${isaretli(a.alt)} ile ${isaretli(a.ust)} kg. Doğuma kadar toplam ${tr(a.topAlt)}-${tr(a.topUst)} kg. Doktorunun verdiği hedef varsa o geçerlidir.</div>
    ${aniHtml}
  </div>`;
}
