// Sporun oyun tarafı: dağ rotası, aylık kart, sıradaki rekor, takılma noktaları, bir yıl önceki sen, rekorun şarkısı, paslanan kaslar.
// Veri hesabı burada, ekran spor.js içindedir. Hafif düzende hiçbiri görünmez (spor.js çağırmaz).
import { state, saveLocal, todayISO, escapeHtml, formatShortDate, profileDisplayName } from "./state.js?v=9.48.10";
import { pushPersonalToCloud } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { calcEpley1RM, exerciseKey, getExerciseLogs, isAssisted, isBodyweight, isStrengthEntry, kgStep, muscleOf, addDaysISO, daysSinceISO, ensureCoach, getMuscleMap, haftalikSet } from "./antrenor.js?v=9.48.10";
import { isTum } from "./tum-vucut.js?v=9.48.10";

const num = (v) => parseFloat(v) || 0;
const sayi = (n) => Number(n).toLocaleString("tr-TR", { maximumFractionDigits: 1 }), kilo = (n) => Number(n).toLocaleString("tr-TR", { maximumFractionDigits: 2 });
const buyuk = (s) => s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1);
const gecmis = () => state.spor.history || [];
const ort = (l) => l.reduce((t, x) => t + x, 0) / (l.length || 1);
const kaydet = () => { saveLocal(); pushPersonalToCloud(); window.renderSpor?.(); };

// ================= REKORLAR =================
// Tarih sırasıyla kırılan rekorlar. Hareketin ilk kaydı rekor sayılmaz: kıyaslanacak bir şey yoktur.
export function rekorlar() {
  const en = new Map(), out = [];
  [...gecmis()].reverse().sort((a, b) => a.date.localeCompare(b.date)).forEach(h => (h.blocks || []).forEach(b => (b.items || []).forEach(it => {
    if (h.hafif || isAssisted(it.name)) return;
    const s = (it.sets || []).map(x => ({ kg: num(x.kg), reps: num(x.reps), e: calcEpley1RM(x.kg, x.reps) })).sort((x, y) => y.e - x.e)[0], k = exerciseKey(it.name);
    if (!s?.e) return;
    const once = en.get(k);
    if (!once || s.e > once.e) { if (once) out.push({ hid: h.id, date: h.date, ad: it.name, kg: s.kg, reps: s.reps, e: s.e, once: once.e }); en.set(k, { ...s, date: h.date, hid: h.id, ad: it.name }); }
  })));
  return { liste: out, en };
}

// Bilinen en iyi güce göre, aynı tekrarla rekor için gereken en küçük kilo.
export function siradakiRekor() {
  return [...rekorlar().en.entries()].map(([k, r]) => {
    const son = getExerciseLogs(r.ad, 3);
    if (!son.length || daysSinceISO(son[0].date) > 45 || isBodyweight(r.ad)) return null;
    const s = son[0].sets.map(x => ({ kg: num(x.kg), reps: num(x.reps), e: calcEpley1RM(x.kg, x.reps) })).sort((a, b) => b.e - a.e)[0];
    if (!s?.e || !s.reps) return null;
    const adim = kgStep(s.kg, r.ad);
    let kg = s.kg;
    for (let i = 0; i < 40 && calcEpley1RM(kg, s.reps) <= r.e; i++) kg = Math.round((kg + adim) * 100) / 100;
    // Kilo aynı kalırsa kaç tekrar yeter: çoğu zaman daha yakın yol budur.
    let t = s.reps;
    while (t < s.reps + 6 && calcEpley1RM(s.kg, t) <= r.e) t++;
    return { k, ad: r.ad, son: s, kg, fark: Math.round((kg - s.kg) * 100) / 100, tekrar: calcEpley1RM(s.kg, t) > r.e ? t : 0, oran: (kg - s.kg) / s.kg };
  }).filter(Boolean).sort((a, b) => a.oran - b.oran);
}

// ================= TAKILDIĞIN YER =================
export function takilanlar() {
  const adlar = new Map();
  gecmis().filter(h => daysSinceISO(h.date) <= 60).forEach(h => (h.blocks || []).forEach(b => (b.items || []).forEach(it => { if (!isAssisted(it.name) && !isBodyweight(it.name)) adlar.set(exerciseKey(it.name), it); })));
  return [...adlar.entries()].map(([k, it]) => {
    const l = getExerciseLogs(it.name, 12).map(x => ({ date: x.date, ...x.sets.map(s => ({ kg: num(s.kg), reps: num(s.reps), e: calcEpley1RM(s.kg, s.reps) })).sort((a, b) => b.e - a.e)[0] })).filter(x => x.kg);
    if (l.length < 3 || daysSinceISO(l[0].date) > 21) return null;
    // Aynı kiloda ve tekrar da artmadan geçen kayıtlar geriye doğru sayılır.
    let n = 1;
    while (n < l.length && l[n].kg === l[0].kg && l[n].reps >= l[0].reps - 1) n++;
    const gun = daysSinceISO(l[n - 1].date) - daysSinceISO(l[0].date);
    return n >= 3 && gun >= 18 ? { k, ad: it.name, kg: l[0].kg, reps: l[0].reps, hafta: Math.max(3, Math.round(gun / 7)), alts: (it.alts || []).filter(a => exerciseKey(a) !== k && !isAssisted(a)) } : null;
  }).filter(Boolean).sort((a, b) => b.hafta - a.hafta).slice(0, 2);
}
const yuvarla = (kg, ad) => { const a = kgStep(kg, ad); return Math.round(Math.round(kg / a) * a * 100) / 100; };
export function kirmaYollari(t) {
  const ag = yuvarla(t.kg * 1.05, t.ad), agir = ag > t.kg ? ag : Math.round((t.kg + kgStep(t.kg, t.ad)) * 100) / 100, hafif = yuvarla(t.kg * 0.9, t.ad), az = Math.max(3, t.reps - 3);
  return [
    { ad: "Az tekrar, ağır kilo", not: `${kilo(agir)} kg × ${az}, setler arası 3 dakika dinlen. İki hafta sonra ${kilo(t.kg)} kiloya dön.` },
    { ad: "Bir adım geri", not: `${kilo(hafif)} kg ile ${t.reps + 3} tekrar, indirişi 3 saniyede yap. Üç antrenman sonra yeniden dene.` },
    t.alts.length ? { ad: "Hareketi değiştir", not: `Üç hafta ${t.alts[0]} yap, sonra buna dön.` } : { ad: "Bir set fazla", not: `Aynı kiloda bir set ekle, bu hareketi antrenmanın başına al.` }
  ];
}
export function kirmaSec(k, i) {
  const t = takilanlar().find(x => x.k === decodeURIComponent(k));
  if (!t) return;
  const y = kirmaYollari(t)[i], c = ensureCoach();
  c.kirma = { ...(c.kirma || {}), [t.k]: { ad: y.ad, not: y.not, tarih: todayISO() } };
  kaydet();
  showToast(`${y.ad} seçildi. Bu harekete gelince hatırlatırım.`, { type: "success" });
}
export function kirmaBirak(k) { const c = ensureCoach(), y = { ...(c.kirma || {}) }; delete y[decodeURIComponent(k)]; c.kirma = y; kaydet(); }
// Seçilen yol dört hafta geçerlidir; antrenman ekranı o harekette gösterir.
export function kirmaNotu(ad) { const y = state.spor.coach?.kirma?.[exerciseKey(ad)]; return y && daysSinceISO(y.tarih) <= 28 ? y : null; }

// ================= GÜÇLÜ GÜNÜN SIRRI =================
export function gucluGun() {
  const gun = new Set(rekorlar().liste.map(r => r.date)), hep = [...new Set(gecmis().filter(h => isStrengthEntry(h) && !h.hafif).map(h => h.date))].sort();
  const rekor = hep.filter(d => gun.has(d)), oteki = hep.filter(d => !gun.has(d));
  if (rekor.length < 3 || oteki.length < 3) return { eksik: Math.max(1, 3 - Math.min(rekor.length, oteki.length)), rekor: rekor.length };
  const gunler = state.spor.nutrition?.days || {}, uyku = state.spor.sleep?.logs || {};
  const top = (d, k) => { const m = gunler[addDaysISO(d, -1)]?.meals || []; return m.length ? m.reduce((t, x) => t + num(x[k]), 0) : null; };
  const yatis = (d) => { const [h, m] = String(uyku[d]?.bedTime || "").split(":").map(Number); return Number.isFinite(h) && Number.isFinite(m) ? (h < 12 ? h + 24 : h) + m / 60 : null; };
  const saat = (v) => { const t = Math.round((v % 24) * 60 / 5) * 5; return `${String(Math.floor(t / 60) % 24).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
  const OLCU = [
    [(d) => num(uyku[d]?.hours) || null, (a, b) => `Rekor kırdığın günlerin gecesinde ortalama ${sayi(a)} saat uyumuşsun, öteki günlerde ${sayi(b)}.`],
    [yatis, (a, b) => `Rekor günlerinden önceki gece ${saat(a)} gibi yatmışsın, öteki günlerde ${saat(b)}.`],
    [(d) => top(d, "protein"), (a, b) => `Rekordan önceki gün ortalama ${Math.round(a)} g protein almışsın, ötekilerde ${Math.round(b)} g.`],
    [(d) => top(d, "kcal"), (a, b) => `Rekordan önceki gün ortalama ${Math.round(a)} kcal yemişsin, ötekilerde ${Math.round(b)}.`],
    [(d) => { const i = hep.indexOf(d); return i > 0 ? Math.min(7, daysSinceISO(hep[i - 1]) - daysSinceISO(d)) : null; }, (a, b) => `Rekorlar bir önceki antrenmandan ortalama ${sayi(a)} gün sonra gelmiş, ötekilerde ara ${sayi(b)} gün.`]
  ];
  const l = OLCU.map(([oku, yaz]) => {
    const a = rekor.map(oku).filter(x => x !== null), b = oteki.map(oku).filter(x => x !== null);
    if (a.length < 3 || b.length < 3) return null;
    const ma = ort(a), mb = ort(b), sp = Math.sqrt((ort(a.map(x => (x - ma) ** 2)) + ort(b.map(x => (x - mb) ** 2))) / 2);
    return sp > 0 ? { guc: Math.abs(ma - mb) / sp, soz: yaz(ma, mb), n: a.length } : null;
  }).filter(Boolean).sort((x, y) => y.guc - x.guc);
  return l[0]?.guc >= 0.5 ? { soz: l[0].soz, n: l[0].n } : { soz: "Rekor günlerinin gecesinde ortak bir şey çıkmadı. Uyku ve öğün kaydı arttıkça yeniden bakarım.", n: 0 };
}

// ================= DAĞ ROTASI =================
const DAGLAR = [["Uludağ", 2543], ["Hasan Dağı", 3268], ["Demirkazık", 3756], ["Erciyes", 3917], ["Kaçkar", 3937], ["Süphan", 4058], ["Ağrı Dağı", 5137]];
const DAG_BAS = "2026-12-21", DAG_GUN = 84;
export function dagDurumu(haftaHedef, bugun = todayISO()) {
  const gunFark = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
  const n = Math.max(0, Math.floor(gunFark(DAG_BAS, bugun) / DAG_GUN)), hedef = Math.max(12, haftaHedef * 12);
  const donem = (i) => { const bas = addDaysISO(DAG_BAS, i * DAG_GUN), son = addDaysISO(bas, DAG_GUN - 1); const [ad, m] = DAGLAR[i % DAGLAR.length]; return { ad, m, bas, son, kamp: gecmis().filter(h => h.date >= bas && h.date <= son).map(h => h.date).sort() }; };
  const d = donem(n);
  return { ...d, hedef, hafta: Math.min(12, Math.floor(gunFark(d.bas, bugun) / 7) + 1), oran: Math.min(1, d.kamp.length / hedef), eski: Array.from({ length: n }, (_, i) => donem(i)).filter(x => x.kamp.length >= hedef).map(x => x.ad) };
}
const YOL = [[28, 196], [92, 184], [60, 160], [132, 146], [104, 122], [168, 104], [146, 82], [184, 62], [196, 34]];
function yolNokta(o) {
  const uz = YOL.slice(1).map(([x, y], i) => Math.hypot(x - YOL[i][0], y - YOL[i][1])), top = uz.reduce((a, b) => a + b, 0);
  let k = Math.max(0, Math.min(1, o)) * top, i = 0;
  while (i < uz.length - 1 && k > uz[i]) { k -= uz[i]; i++; }
  const t = Math.min(1, k / uz[i]);
  return [YOL[i][0] + (YOL[i + 1][0] - YOL[i][0]) * t, YOL[i][1] + (YOL[i + 1][1] - YOL[i][1]) * t].map(v => Math.round(v * 10) / 10);
}
function dagHtml(haftaHedef) {
  const d = dagDurumu(haftaHedef), kamp = d.kamp.length, [x, y] = yolNokta(d.oran), zirve = d.oran >= 1, m = Math.round(d.m * d.oran);
  const cadir = d.kamp.slice(0, d.hedef).map((_, i) => yolNokta((i + 1) / d.hedef)).slice(0, -1).map(([a, b]) => `<path d="M${a - 4} ${b + 3}l4-7 4 7z" fill="#fb923c" stroke="#7c2d12" stroke-width=".8"/>`).join("");
  const gecilen = Array.from({ length: 41 }, (_, i) => yolNokta(d.oran * i / 40).join(",")).join(" ");
  return `<svg class="gl-dag" viewBox="0 0 360 216" role="img" aria-label="${escapeHtml(d.ad)}, ${m} metre">
    <defs><linearGradient id="glGok" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e3a5f"/><stop offset="1" stop-color="#e8a87c"/></linearGradient><linearGradient id="glDag" x1="0" y1="0" x2="1" y2="0"><stop offset=".45" stop-color="#5b6f86"/><stop offset=".56" stop-color="#3a4a5f"/></linearGradient></defs>
    <rect width="360" height="216" fill="url(#glGok)"/><circle cx="300" cy="58" r="17" fill="#ffe8b8"/>
    <path d="M0 176L58 122 96 148 150 96 0 216zM232 150L292 104 360 160V216H200z" fill="#465a72" opacity=".75"/>
    <path d="M4 216L70 150 96 132 138 82 160 66 196 32 226 74 250 92 286 142 352 216z" fill="url(#glDag)"/>
    <path d="M160 66L196 32 226 74 214 70 206 80 196 68 186 80 176 68z" fill="#f4f7fa"/>
    <path d="M0 200Q60 184 120 200T250 198 360 204V216H0z" fill="#2f4a3a"/>
    <polyline points="${YOL.map(p => p.join(",")).join(" ")}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.6" stroke-dasharray="3 4"/>
    <polyline points="${gecilen}" fill="none" stroke="#ffd166" stroke-width="2.6" stroke-linejoin="round"/>${cadir}
    ${zirve ? `<path d="M196 34V8" stroke="#fff" stroke-width="2"/><path d="M196 8h24l-6 6.5 6 6.500h-24z" fill="#e11d48"/>` : `<g transform="translate(${x} ${y})"><circle r="6.5" fill="#ffd166" stroke="#7c4a03" stroke-width="1.5"/><circle r="2.2" fill="#7c4a03"/></g>`}
  </svg>
  <b class="gl-bas">${zirve ? `${escapeHtml(d.ad)} zirvesindesin, bayrak dikildi` : kamp ? `${escapeHtml(d.ad)}, ${m.toLocaleString("tr-TR")} metredesin` : `${escapeHtml(d.ad)} yolun başında`}</b>
  <p>${zirve ? `${d.m.toLocaleString("tr-TR")} metre. Sıradaki dağ dönem bitince açılır.` : `Zirve ${d.m.toLocaleString("tr-TR")} m. Her antrenman bir kamp: ${kamp}/${d.hedef}, ${d.hafta}. hafta.`}</p>
  ${d.eski.length ? `<p>Bayrak diktiklerin: ${escapeHtml(d.eski.join(", "))}</p>` : ""}`;
}

// ================= AYIN KARTI =================
const ayEkle = (ay, n) => { const [y, m] = ay.split("-").map(Number), t = y * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; };
const ayAdi = (ay) => new Date(`${ay}-15T12:00:00`).toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
export function ayKarti(ay, haftaHedef) {
  const l = gecmis().filter(h => h.date?.startsWith(ay)), guclu = l.filter(h => isStrengthEntry(h) && !h.hafif);
  if (guclu.length < 2) return null;
  const buAy = ay === todayISO().slice(0, 7), gunSay = buAy ? Number(todayISO().slice(8)) : new Date(Number(ay.slice(0, 4)), Number(ay.slice(5)), 0).getDate(), hafta = Math.max(1, gunSay / 7);
  const r = rekorlar(), kir = r.liste.filter(x => x.date.startsWith(ay));
  // Güç: ayın en iyi setleri, o güne kadarki en iyiye ne kadar yakın; her rekor üstüne ekler.
  const oran = [];
  const enler = (kosul) => { const m = new Map(); gecmis().filter(kosul).forEach(h => (h.blocks || []).forEach(b => (b.items || []).forEach(it => { if (isAssisted(it.name)) return; const e = Math.max(0, ...(it.sets || []).map(s => calcEpley1RM(s.kg, s.reps))), k = exerciseKey(it.name); if (e > (m.get(k) || 0)) m.set(k, e); }))); return m; };
  const ayEn = enler(h => h.date?.startsWith(ay)), hepEn = enler(h => h.date?.slice(0, 7) <= ay);
  ayEn.forEach((e, k) => oran.push(e / hepEn.get(k)));
  const sinir = (v) => Math.max(35, Math.min(99, Math.round(v)));
  const guc = sinir(40 + (oran.length ? Math.max(0, ort(oran) - 0.7) / 0.3 : 0) * 45 + Math.min(14, kir.length * 2));
  const sureklilik = sinir(35 + Math.min(1, l.length / (haftaHedef * hafta)) * 64);
  const kas = Object.fromEntries(Object.keys(haftalikSet()).map(k => [k, 0]));
  guclu.forEach(h => (h.blocks || []).forEach(b => (b.items || []).forEach(it => { const m = muscleOf(it); if (m in kas) kas[m] += (it.sets || []).filter(s => s.done || num(s.reps)).length; })));
  const pay = Object.entries(kas).map(([m, n]) => [m, n / (haftalikSet()[m][0] * hafta)]).sort((a, b) => b[1] - a[1]);
  const denge = sinir(35 + ort(pay.map(([, p]) => Math.min(1, p))) * 64);
  return { ay, buAy, guc, sureklilik, denge, genel: Math.round((guc + sureklilik + denge) / 3), mevki: pay[0][0], zayif: pay[pay.length - 1][0], antrenman: l.length, rekor: kir.length };
}
let kartAy = "";
export function kartAyi(n) { kartAy = ayEkle(kartAy || todayISO().slice(0, 7), n); window.renderSpor?.(); }
function kartHtml(haftaHedef) {
  const bu = todayISO().slice(0, 7), ay = kartAy && kartAy <= bu ? kartAy : bu, k = ayKarti(ay, haftaHedef), foto = document.getElementById("brandAvatarImg")?.getAttribute("src") || "icon-512.png";
  const git = `<div class="gl-ay"><button title="Önceki ay" onclick="kartAyi(-1)">‹</button><span>${ayAdi(ay)}</span><button title="Sonraki ay" onclick="kartAyi(1)" ${ay >= bu ? "disabled" : ""}>›</button></div>`;
  if (!k) return `${git}<p class="gl-bos">${ay === bu ? "Bu ay iki ağırlık antrenmanından sonra kartın belirir." : "Bu ayda kart için yeterli antrenman yok."}</p>`;
  const tur = k.genel >= 85 ? "altin" : k.genel >= 70 ? "gumus" : "bronz";
  return `${git}<div class="gl-kart ${tur}"><div class="gl-ust"><div><b>${k.genel}</b><span>${escapeHtml(k.mevki.toLocaleUpperCase("tr-TR"))}</span></div><img src="${escapeHtml(foto)}" alt="" /></div>
    <strong>${escapeHtml(profileDisplayName().toLocaleUpperCase("tr-TR"))}</strong>
    <div class="gl-puan"><div><b>${k.guc}</b>güç</div><div><b>${k.sureklilik}</b>süreklilik</div><div><b>${k.denge}</b>denge</div></div><small>${k.antrenman} antrenman, ${k.rekor} rekor</small></div>
    <p>${k.buAy ? "Ay bitene kadar değişir." : "Ay kapandı, kart artık değişmez."} En az çalışan bölge: ${k.zayif}.</p>`;
}

// ================= BİR YIL ÖNCEKİ SEN =================
export function eskiHal(ad) {
  const l = getExerciseLogs(ad, 400).map(x => ({ gun: daysSinceISO(x.date), date: x.date, ...x.sets.map(s => ({ kg: num(s.kg), reps: num(s.reps), e: calcEpley1RM(s.kg, s.reps) })).sort((a, b) => b.e - a.e)[0] })).filter(x => x.kg);
  if (l.length < 2) return null;
  const yil = l.filter(x => x.gun >= 320 && x.gun <= 410).sort((a, b) => Math.abs(a.gun - 365) - Math.abs(b.gun - 365))[0], en = l[l.length - 1], eski = yil || (en.gun - l[0].gun >= 30 ? en : null);
  return eski ? { eski, simdi: l[0], yil: Boolean(yil) } : null;
}
const PLAKA = [[25, "#dc2626", 30], [20, "#2563eb", 28], [15, "#eab308", 25], [10, "#16a34a", 21], [5, "#e2e8f0", 16], [2.5, "#94a3b8", 12], [1.25, "#64748b", 9]];
function siluet(kg, cx, renk, bar) {
  let k = Math.max(0, bar ? (kg - 20) / 2 : kg / 2), x = 34;
  const p = [];
  PLAKA.forEach(([a, r, h]) => { while (k >= a - 0.01 && p.length < 7) { p.push(`<rect x="${x}" y="${52 - h}" width="5" height="${h * 2}" rx="1.5" fill="${r}"/><rect x="${-x - 5}" y="${52 - h}" width="5" height="${h * 2}" rx="1.5" fill="${r}"/>`); x += 6; k -= a; } });
  return `<g transform="translate(${cx} 0)"><path d="M-${x + 6} 52H${x + 6}" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>${p.join("")}
    <g fill="none" stroke="${renk}" stroke-linecap="round" stroke-linejoin="round"><path d="M-14 90L-25 72-22 53M14 90L25 72 22 53" stroke-width="9"/><path d="M-8 138L-12 168-11 196M8 138L12 168 11 196" stroke-width="12"/></g>
    <path d="M-20 88Q0 78 20 88L13 140H-13z" fill="${renk}"/><circle cy="66" r="11" fill="${renk}"/></g>`;
}
export function eskiHtml(ad) {
  const d = ad ? eskiHal(ad) : null;
  if (!d) return `<p class="gl-bos">Bu harekette aralarında en az bir ay olan iki kayıt olunca eski halin burada yanında durur.</p>`;
  const bar = /barbell|ez-bar|ez bar|bench/i.test(ad) && !/dumbbell/i.test(ad), fark = Math.round((d.simdi.kg - d.eski.kg) * 100) / 100, ne = d.yil ? "Bir yıl önce" : `${Math.max(1, Math.round((d.eski.gun - d.simdi.gun) / 30))} ay önce`;
  return `<svg class="gl-iki" viewBox="0 0 360 204" role="img" aria-label="Eski ve yeni ağırlık">${siluet(d.eski.kg, 92, "#64748b", bar)}${siluet(d.simdi.kg, 268, "#38bdf8", bar)}</svg>
    <div class="gl-yan"><div><small>${ne}</small><b>${kilo(d.eski.kg)} kg × ${d.eski.reps}</b><small>${formatShortDate(d.eski.date)}${d.eski.date.slice(0, 4) !== todayISO().slice(0, 4) ? ` ${d.eski.date.slice(0, 4)}` : ""}</small></div><div><small>Son antrenman</small><b>${kilo(d.simdi.kg)} kg × ${d.simdi.reps}</b><small>${formatShortDate(d.simdi.date)}</small></div></div>
    <p>${fark > 0 ? `Aradaki fark ${kilo(fark)} kg plaka.` : fark < 0 ? `Şimdi ${kilo(-fark)} kg daha hafif çalışıyorsun${d.simdi.reps > d.eski.reps ? `, ama ${d.simdi.reps - d.eski.reps} tekrar fazla` : ""}.` : d.simdi.reps > d.eski.reps ? `Kilo aynı, ${d.simdi.reps - d.eski.reps} tekrar fazla.` : "Kilo ve tekrar aynı yerde."}</p>`;
}

// ================= PASLANAN KASLAR =================
export function kasGunleri() {
  const g = Object.fromEntries(Object.keys(haftalikSet()).map(m => [m, null]));
  gecmis().forEach(h => { const d = daysSinceISO(h.date); (h.blocks || []).forEach(b => (b.items || []).forEach(it => { const m = muscleOf(it); if (m in g && (it.sets || []).some(s => s.done || num(s.reps)) && (g[m] === null || d < g[m])) g[m] = d; })); });
  return g;
}
export function pasHtml() {
  const g = kasGunleri(), rk = (m) => { if (!(m in g)) return "#46536a"; const d = g[m]; return d === null || d > 21 ? "#8a4b22" : d > 14 ? "#a8622d" : d > 9 ? "#b98a55" : d > 5 ? "#8fa3ad" : "#5fd0b0"; };
  const pasli = Object.entries(g).filter(([, d]) => (d === null ? !isTum() : d > 9)).sort((a, b) => (b[1] ?? 999) - (a[1] ?? 999));
  const leke = (m, l) => (g[m] === null || g[m] > 9 ? l.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#5c2c10" opacity=".75"/>`).join("") : "");
  const govde = (cx, ad, ic) => `<g transform="translate(${cx} 0)"><circle cy="20" r="13" fill="#46536a"/><path d="M-7 31H7V42H-7zM-22 104L-16 138H16L22 104zM-16 138L-19 186H-4L0 146 4 186H19L16 138zM-41 96L-46 128H-37L-31 98zM41 96L46 128H37L31 98z" fill="#46536a"/>${ic}<text y="202" text-anchor="middle" fill="#94a3b8" font-size="11">${ad}</text></g>`;
  const on = `<path d="M-24 44Q-40 44-41 62L-28 66-20 46zM24 44Q40 44 41 62L28 66 20 46z" fill="${rk("omuz")}"/><path d="M-20 47L-1 50V74Q-14 80-26 68zM20 47L1 50V74Q14 80 26 68z" fill="${rk("göğüs")}"/><path d="M-41 64L-28 68-31 96H-42zM41 64L28 68 31 96H42z" fill="${rk("biceps")}"/><path d="M-22 76Q0 86 22 76L21 104H-21z" fill="#55637b"/>${leke("omuz", [[-33, 53, 2.4], [31, 57, 1.8], [36, 52, 1.5]])}${leke("göğüs", [[-13, 62, 3], [12, 58, 2.2], [16, 68, 2.6], [-7, 71, 1.7]])}${leke("biceps", [[-36, 80, 2.2], [36, 76, 1.8], [35, 88, 2.3]])}`;
  const arka = `<path d="M-24 44Q-40 44-41 62L-28 66-20 46zM24 44Q40 44 41 62L28 66 20 46z" fill="${rk("arka omuz")}"/><path d="M-20 47L0 44 20 47 27 68 20 104H-20L-27 68z" fill="${rk("sırt")}"/><path d="M0 48V102" stroke="#0f172a" stroke-opacity=".35" stroke-width="1.5"/><path d="M-41 64L-28 68-31 96H-42zM41 64L28 68 31 96H42z" fill="${rk("triceps")}"/>${leke("arka omuz", [[-33, 54, 2.3], [33, 52, 2]])}${leke("sırt", [[-11, 62, 3.2], [12, 74, 2.6], [-7, 86, 2.3], [15, 58, 1.8]])}${leke("triceps", [[-36, 78, 2], [36, 84, 2.4]])}`;
  const bacakOn = "ön bacak" in g ? `<path d="M-22 104L-16 138H-3L0 106zM22 104L16 138H3L0 106z" fill="${rk("ön bacak")}"/><path d="M-12 78H12L9 102H-9z" fill="${rk("karın")}"/>` : "";
  const bacakArka = "kalça" in g ? `<path d="M-21 100H21L20 120H-20z" fill="${rk("kalça")}"/><path d="M-20 121L-16 146H-3L0 121zM20 121L16 146H3L0 121z" fill="${rk("arka bacak")}"/>` : "";
  const ne = ([m, d]) => `${m} (${d === null ? "kayıt yok" : `${d} gün`})`;
  return `<svg class="gl-pas" viewBox="0 0 260 208" role="img" aria-label="Kas haritası">${govde(70, "ön", on + bacakOn)}${govde(190, "arka", arka + bacakArka)}</svg>
    <div class="gl-renk"><span style="--r:#5fd0b0">yeni çalıştı</span><span style="--r:#b98a55">10 gün</span><span style="--r:#8a4b22">paslı</span></div>
    <p class="gl-not">${pasli.length ? `Paslanan: ${pasli.slice(0, 3).map(ne).join(", ")}.` : "Paslanan yer yok, hepsi son on günde çalıştı."}</p>`;
}

// ================= REKORUN ŞARKISI =================
const sarkiAl = (t) => (t?.title ? { title: String(t.title).slice(0, 120), artist: String(t.artist || "").slice(0, 120), ...(t.previewUrl ? { previewUrl: t.previewUrl } : {}) } : null);
// O gün kurulan antrenman listesinin ağır bölümünden bir şarkı; liste yoksa kişi seçer.
export function gununSarkisi(iso) {
  const l = state.music?.antrenmanGunu === iso ? state.music.lastRecs || [] : (state.music?.history || []).find(h => String(h.createdAt || "").slice(0, 10) === iso && (h.tracks || []).some(t => t.bolum))?.tracks || [];
  const a = l.filter(t => t.bolum === "agir");
  return sarkiAl(a[Math.floor(a.length / 2)] || l[0]);
}
let rekorAcik = null, bulunan = [], araniyor = false, ses = null, calan = "";
export function rekorAc(k) { rekorAcik = decodeURIComponent(k); bulunan = []; window.kkPanel("rekor"); const r = rekorlar().en.get(rekorAcik), h = r && gecmis().find(x => x.id === r.hid); if (h?.sarki?.previewUrl) rekorCal(); }
export function rekorCal() {
  const r = rekorlar().en.get(rekorAcik), t = r && gecmis().find(x => x.id === r.hid)?.sarki;
  if (!t?.previewUrl) return;
  if (ses && !ses.paused && calan === t.previewUrl) { rekorSus(); return; }
  rekorSus();
  ses = new Audio(t.previewUrl);
  calan = t.previewUrl;
  ses.onended = () => { calan = ""; if (window.kkPanelAcik?.()) window.kkPanel("rekor"); };
  ses.play().then(() => window.kkPanel("rekor"), () => { calan = ""; showToast("Şarkı açılamadı, yeniden seçebilirsin."); });
}
export function rekorSus() { ses?.pause(); ses = null; calan = ""; }
export async function rekorSarkiAra() {
  const q = document.getElementById("rekorSarki")?.value.trim();
  if (!q || araniyor) return;
  araniyor = true;
  window.kkPanel("rekor");
  const r = await window.itunesGetir?.(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=tr&media=music&entity=song&limit=5`).catch(() => null);
  bulunan = (r?.results || []).filter(x => x.previewUrl).map(x => sarkiAl({ title: x.trackName, artist: x.artistName, previewUrl: x.previewUrl })).slice(0, 5);
  araniyor = false;
  if (!bulunan.length) showToast(r?.ok ? "Bu adla şarkı bulamadım." : "Şarkı araması şu an cevap vermiyor.");
  window.kkPanel("rekor");
}
export function rekorSarkiSec(i) {
  const r = rekorlar().en.get(rekorAcik), h = r && gecmis().find(x => x.id === r.hid);
  if (!h || !bulunan[i]) return;
  h.sarki = bulunan[i];
  h.updatedAt = Date.now();
  bulunan = [];
  kaydet();
  window.kkPanel("rekor");
  rekorCal();
}
panelEkle("rekor", () => {
  const r = rekorlar().en.get(rekorAcik), h = r && gecmis().find(x => x.id === r.hid);
  if (!h) return { ad: "Rekor", ic: `<p class="gl-bos">Bu rekorun kaydı silinmiş.</p>` };
  return { ad: escapeHtml(r.ad), ic: `<div class="gl-rekor"><b>${kilo(r.kg)} kg × ${r.reps}</b><small>${formatShortDate(r.date)}, ${escapeHtml(h.title || "antrenman")}</small></div>
    ${h.sarki ? `<div class="kk-is"><div><b>${escapeHtml(h.sarki.title)}</b><small>${escapeHtml(h.sarki.artist)}</small></div>${h.sarki.previewUrl ? `<button class="kk-d dolu" onclick="rekorCal()">${calan ? "Durdur" : "Çal"}</button>` : ""}</div>` : `<p class="gl-bos">O gün ne çalıyordu? Şarkıyı seç, rekora dokununca çalsın.</p>`}
    <div class="kk-ekle"><input id="rekorSarki" placeholder="${h.sarki ? "Başka şarkı" : "Şarkı ve sanatçı"}" enterkeyhint="search" onkeydown="if(event.key==='Enter')rekorSarkiAra()" /><button class="kk-d" onclick="rekorSarkiAra()">${araniyor ? "Arıyor" : "Bul"}</button></div>
    ${bulunan.map((t, i) => `<div class="kk-is"><div><b>${escapeHtml(t.title)}</b><small>${escapeHtml(t.artist)}</small></div><button class="kk-d" onclick="rekorSarkiSec(${i})">Bu</button></div>`).join("")}` };
});
export function rekorDuvari() {
  const l = [...rekorlar().en.entries()].filter(([, r]) => r.e).sort((a, b) => b[1].date.localeCompare(a[1].date));
  return l.length ? `<div class="card"><div style="font-weight:700;">Rekor duvarı</div><p class="gl-not">Dokununca o günün şarkısı çalar.</p>${l.slice(0, 12).map(([k, r]) => `<button class="gl-satir" onclick="rekorAc('${encodeURIComponent(k).replace(/'/g, "%27")}')"><span><b>${escapeHtml(r.ad)}</b><small>${kilo(r.kg)} kg × ${r.reps}, ${formatShortDate(r.date)}</small></span><em>${sayi(r.e)} kg</em></button>`).join("")}<p class="gl-not">Sağdaki sayı tek tekrar tahmini.</p></div>` : "";
}

// ================= KEYFİM YOK =================
// Üç hareket: bileşik olan ve haftanın gerisinde kalan kas öne geçer, üçü ayrı bölgeden. Yaklaşık 15 dakika.
export function kisaProgram(blocks) {
  const kas = Object.fromEntries(getMuscleMap().map(m => [m.muscle, Math.max(0, 1 - m.sets / m.min)]));
  const l = blocks.flatMap((b, i) => b.items.map(it => ({ it, b, i, kas: muscleOf(it) || it.id, puan: (b.type === "single" && !/_fin$/.test(b.id) ? 2 : 0) + (kas[muscleOf(it)] || 0) })))
    .sort((a, b) => b.puan - a.puan || a.i - b.i);
  const sec = [];
  l.forEach(x => { if (sec.length < 3 && !sec.some(y => y.kas === x.kas)) sec.push(x); });
  l.forEach(x => { if (sec.length < 3 && !sec.includes(x)) sec.push(x); });
  return sec.map(({ it }) => ({ id: `k_${it.id}`, type: "single", label: "", rest: 75, items: [{ ...it, code: "", setsTarget: 2, setsNote: "Kısa gün, 2 set yeter", sets: [0, 1].map(() => ({ kg: "", reps: "", done: false })) }] }));
}

// ================= DOLU ALET =================
export function aletBul(ad) {
  const n = exerciseKey(ad);
  if (/cable|kablo|pulldown|pushdown|face pull|rope|straight-arm/.test(n)) return "kablo";
  if (/dumbbell|\bdb\b|arnold|hammer curl/.test(n)) return "dambıl";
  if (/machine|makine|pec deck|assisted/.test(n)) return "makine";
  if (/barbell|ez-bar|\bez\b|skull|bench press/.test(n)) return "bar";
  return isBodyweight(ad) ? "vücut" : "";
}
const acikBlok = (b) => (b.items || []).some(it => it.sets.some(s => !s.done)), dokunulmus = (b) => b.items.some(it => it.sets.some(s => s.done || s.kg || s.reps));
// Aynı aleti isteyen, henüz başlanmamış hareketler sona gider.
export function sirala(sess, alet) {
  [sess.blocks, sess.full || []].forEach(l => {
    const son = l.filter(b => acikBlok(b) && !dokunulmus(b) && b.items.some(it => aletBul(it.name) === alet));
    if (!son.length || son.length === l.filter(acikBlok).length) return;
    const kalan = l.filter(b => !son.includes(b));
    l.splice(0, l.length, ...kalan, ...son);
  });
}
const doluHedef = () => { const s = state.spor.activeSession, d = s && window.kocHedef?.(s); return d ? { s, d } : null; };
export function doluAlet() { if (doluHedef()) window.kkPanel("dolu"); }
export function doluSec(enc) {
  const h = doluHedef();
  if (!h) return;
  const alet = aletBul(h.d.ex.name);
  window.kkPanelKapat();
  window.kocDegistir(enc);
  if (alet) sirala(h.s, alet);
  kaydet();
}
export function doluSonra() {
  const h = doluHedef();
  if (!h) return;
  const alet = aletBul(h.d.ex.name);
  window.kkPanelKapat();
  if (alet) sirala(h.s, alet);
  const sira = h.s.blocks.find(b => b.id !== h.d.block.id && acikBlok(b) && !(alet && b.items.some(it => aletBul(it.name) === alet)));
  if (sira) h.s.sonSet = { bid: sira.id, i: -1, s: 0 }; else window.kocSonraya();
  kaydet();
  showToast(sira ? `Sırada ${sira.items[0].name}. ${h.d.ex.name} sona kaldı.` : "Bu hareket sonraya kaldı.");
}
panelEkle("dolu", () => {
  const h = doluHedef();
  if (!h) return { ad: "Dolu alet", ic: `<p class="gl-bos">Süren bir hareket yok.</p>` };
  const ex = h.d.ex, alet = aletBul(ex.name), kullanilan = new Set(h.s.blocks.flatMap(b => b.items.map(it => exerciseKey(it.name))));
  const l = (ex.alts || []).filter(a => !kullanilan.has(exerciseKey(a))).map(a => ({ a, t: aletBul(a), son: getExerciseLogs(a)[0]?.sets[0] })).sort((x, y) => (x.t === alet) - (y.t === alet) || Boolean(y.son) - Boolean(x.son)).slice(0, 4);
  return { ad: "Dolu mu? Şunu yap", ic: `<p class="gl-bos">${escapeHtml(ex.name)} yerine aynı kası çalıştıranlar:</p>${l.map(x => `<div class="kk-is"><div><b>${escapeHtml(x.a)}</b><small>${[x.t, x.t && x.t === alet ? "aynı tür alet, o da dolu olabilir" : "", x.son?.kg ? `geçen ${x.son.kg} kg × ${x.son.reps}` : ""].filter(Boolean).join(", ")}</small></div><button class="kk-d dolu" onclick="doluSec('${encodeURIComponent(x.a).replace(/'/g, "%27")}')">Bunu yap</button></div>`).join("") || `<p class="gl-bos">Hazır alternatif kalmadı.</p>`}
    ${h.s.blocks.some(b => b.id !== h.d.block.id && acikBlok(b)) ? `<button class="kk-d tam" onclick="doluSonra()">Beklemeden sıradakine geç, bunu sona bırak</button>` : ""}${alet && alet !== "vücut" ? `<p class="gl-not">Kalan ${alet} hareketlerini de sona alırım.</p>` : ""}` };
});

// ================= EKRAN: GELİŞİM KARTI =================
let sekme = "dag";
export function gelisimSekme(k) { sekme = k; window.renderSpor?.(); }
function rekorSekme() {
  const s = siradakiRekor().slice(0, 3), t = takilanlar(), g = gucluGun(), kod = (k) => encodeURIComponent(k).replace(/'/g, "%27");
  return `${s.length ? `<b class="gl-bas">Rekora en yakın: ${escapeHtml(s[0].ad)}</b><p>Son setin ${kilo(s[0].son.kg)} kg × ${s[0].son.reps}. ${s[0].fark ? `Aynı tekrarla ${kilo(s[0].fark)} kg kaldı` : "Bu seti geçmen yeter"}${s[0].tekrar > s[0].son.reps ? `, ya da aynı kiloda ${s[0].tekrar - s[0].son.reps} tekrar fazla` : ""}.</p>
    ${s.slice(1).map(x => `<div class="gl-sira"><span>${escapeHtml(x.ad)}</span><b>${kilo(x.fark)} kg</b></div>`).join("")}` : `<p class="gl-bos">Kilolu birkaç antrenmandan sonra en yakın rekorun burada.</p>`}
    ${t.map(x => { const n = kirmaNotu(x.ad); return `<div class="gl-takil"><b>${escapeHtml(x.ad)}: ${x.hafta} haftadır ${kilo(x.kg)} kg</b>${n ? `<p>${escapeHtml(n.ad)}: ${escapeHtml(n.not)}</p><button class="btn btn-xs btn-ghost" onclick="kirmaBirak('${kod(x.k)}')">Başka yol seç</button>` : kirmaYollari(x).map((y, i) => `<button class="gl-yol" onclick="kirmaSec('${kod(x.k)}',${i})"><b>${y.ad}</b><small>${escapeHtml(y.not)}</small></button>`).join("")}</div>`; }).join("")}
    <div class="gl-sir"><b>Güçlü gününün sırrı</b><p>${g.soz ? `${escapeHtml(g.soz)}${g.n && g.n < 8 ? ` ${g.n} rekor gününe bakıyorum, tesadüf de olabilir.` : ""}` : `Bunu bulmak için ${g.eksik} güne daha ihtiyacım var.`}</p></div>`;
}
export function gelisimHtml(haftaHedef) {
  const s = [["dag", "Dağ"], ["kart", "Ayın kartı"], ["rekor", "Sıradaki rekor"]];
  return `<div class="card gl"><div class="gl-sekme">${s.map(([k, ad]) => `<button class="${sekme === k ? "acik" : ""}" onclick="gelisimSekme('${k}')">${ad}</button>`).join("")}</div>${sekme === "kart" ? kartHtml(haftaHedef) : sekme === "rekor" ? rekorSekme() : dagHtml(haftaHedef)}</div>`;
}
