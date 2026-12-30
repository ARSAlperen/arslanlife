// Kilo hızı: tek tartıma değil eğilime bakar; hedefe göre haftalık hız ve kalori düzeltmesi. Hafif düzende gösterilmez.
import { state, saveLocal, escapeHtml } from "./state.js?v=9.78.1";
import { pushPersonalToCloud } from "./firebase.js?v=9.78.1";
import { showToast } from "./ui.js?v=9.78.1";
import { getProfileGoal, syncNutritionTargetsFromBodyIfAuto } from "./beslenme.js?v=9.78.1";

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
  if (pg.nazik && durum === "yuksek") {
    renk = "#7dd3fc";
    baslik = "Vücudun alışıyor";
    metin = `Spora yeni başlarken kas ve su tartıyı bir süre oynatır. Bel ölçün ve kaldırdığın kilolar daha doğru söyler.${delta ? " İstersen günlük hedefi küçük bir adım değiştirebilirsin." : ""}`;
  }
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

export function kiloHizHtml(logs) {
  if (!logs.length) return "";
  const pg = getProfileGoal();
  if (pg.hafif) return "";
  const h = hizDurumu(logs, pg);
  return `<div class="card">
    <div class="row" style="margin-bottom:6px;"><div style="font-weight:700;">⏱️ Kilo hızın</div>
      ${h.hazir ? `<b style="color:${h.renk};">${isaretli(h.hafta, 2)} kg/hafta</b>` : ""}</div>
    ${h.hazir ? `<div style="font-size:12.5px;line-height:1.5;"><b style="color:${h.renk};">${h.baslik}.</b> ${h.metin}</div>
      <div class="muted" style="font-size:12px;margin-top:5px;">7 gün ort. ${tr(h.ort)} kg • Hedefin için uygun aralık ${isaretli(h.aralik[0], 2)} ile ${isaretli(h.aralik[1], 2)} kg/hafta • ${h.span} günde ${h.n} ölçüm</div>
      ${h.delta ? `<button class="btn btn-sm btn-cyan" style="width:100%;margin-top:8px;" onclick="kcalAyarUygula(${h.delta})">Günlük hedefi ${h.delta > 0 ? "+" : ""}${h.delta} kcal değiştir</button>` : ""}`
      : `<div class="muted" style="font-size:12px;">${escapeHtml(h.metin)}</div>`}
    ${kiloHareketliOrtSvg(logs)}
  </div>`;
}
// 35/#06 — 7 günlük hareketli ortalama kilo çizgisi (günlük su dalgalanmasını yumuşatır)
function kiloHareketliOrtSvg(logs) {
  const l = (logs || []).filter(x => x?.date && Number(x.effKg ?? x.kg) > 0).slice(-28);
  if (l.length < 4) return "";
  const vals = l.map(x => Number(x.effKg ?? x.kg));
  const ma7 = vals.map((_, i) => {
    const dilim = vals.slice(Math.max(0, i - 6), i + 1);
    return dilim.reduce((a, b) => a + b, 0) / dilim.length;
  });
  const minV = Math.min(...vals, ...ma7) - 0.3, maxV = Math.max(...vals, ...ma7) + 0.3;
  const W = 320, H = 92, P = 12;
  const sx = (i) => P + (i / Math.max(1, vals.length - 1)) * (W - P * 2);
  const sy = (v) => H - P - ((v - minV) / Math.max(0.1, maxV - minV)) * (H - P * 2);
  const hamYol = vals.map((v, i) => `${i ? "L" : "M"}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(" ");
  const maYol = ma7.map((v, i) => `${i ? "L" : "M"}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(" ");
  return `<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--card-border);">
    <div class="row" style="font-size:11.5px;margin-bottom:4px;"><span class="muted">7 Günlük Hareketli Ortalama (Son ${l.length} ölçüm)</span><span style="color:#22d3ee;font-weight:700;">— ${tr(ma7.at(-1))} kg</span></div>
    <svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block;overflow:visible;">
      <path d="${hamYol}" fill="none" stroke="rgba(148,163,184,0.38)" stroke-width="1.5" stroke-dasharray="3 3" />
      <path d="${maYol}" fill="none" stroke="#22d3ee" stroke-width="2.4" stroke-linecap="round" />
    </svg>
  </div>`;
}
