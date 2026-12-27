// Tüm vücut planının akışı: sıradaki gün, kurulum kartı, adım hedefi ve kazanımlar.
// Günler takvime bağlı değildir: A, B, C sırayla gelir, kaçan gün silinmez ve eksik diye anılmaz.
import { state, saveLocal, todayISO, escapeHtml } from "./state.js?v=9.18.0";
import { pushPersonalToCloud } from "./firebase.js?v=9.18.0";
import { showToast } from "./ui.js?v=9.18.0";
import { ustAcik, korunan, gunSablonu, GUN_SIRA, TUM_AGRI, riskNotu } from "./tum-vucut.js?v=9.18.0";
import {
  daysSinceISO, emptySets, ensureCoach, estimateMinutes, getPhase, getPlannedSets, getPreferredName, isStrengthEntry, repsForPhase, exerciseKey, agriAlanlari
} from "./antrenor.js?v=9.18.0";
import { getProfileGoal, getPlanWeightRecord, syncNutritionTargetsFromBodyIfAuto, sonrakiAdim } from "./beslenme.js?v=9.18.0";
import { rekorlar } from "./gelisim.js?v=9.18.0";

const num = (v) => parseFloat(String(v ?? "").replace(",", ".")) || 0;
const tr = (n) => Number(n).toLocaleString("tr-TR", { maximumFractionDigits: 1 });
const yapildi = (x) => (x.blocks || []).some(b => (b.items || []).some(it => (it.sets || []).some(s => s.done || num(s.reps))));
const guclu = () => (state.spor.history || []).filter(x => x && !x.deleted && isStrengthEntry(x));

export function siradakiGun() {
  const son = guclu().find(x => GUN_SIRA.includes(x.planGun) && yapildi(x))?.planGun;
  return son ? GUN_SIRA[(GUN_SIRA.indexOf(son) + 1) % GUN_SIRA.length] : "A";
}

// getGunProgrami() ile aynı biçim: { blocks, title, reason, rest, dusuk, dk, gun }
export function tumProgram(hazir, istenen = "") {
  const gun = GUN_SIRA.includes(istenen) ? istenen : siradakiGun(), s = gunSablonu(gun), phase = getPhase(), l = guclu();
  const bugun = state.jarvis?.gun?.tarih === todayISO() ? state.jarvis.gun : null, dusuk = hazir.seviye === "dusuk" || Boolean(bugun?.yorgun);
  const butce = Math.min(bugun?.sporDk || 999, Math.round((state.spor.coach?.sure || 60) * (dusuk ? 0.75 : 1)));
  const aralik = l.length ? daysSinceISO(l[0].date) : null, hafta = l.filter(x => daysSinceISO(x.date) <= 6).length;
  const kis = dusuk ? "Hazırlığın düşük, 2 set" : hafta >= 3 && aralik > 0 ? "Bu hafta çok çalıştın, bugün hafif" : "";
  const hedef = exerciseKey(state.spor.coach?.hedef?.ad || "");
  // Omuz için şablon zaten güvenlidir; öteki korunan bölgelerde zorlayan hareket çıkar ya da yerine eşi gelir.
  const kural = Object.assign({}, ...korunan().filter(k => k !== "omuz").map(k => TUM_AGRI[k] || {})), uygun = (x) => kural[x.id] !== null;
  const sablon = s.l.map(x => (Array.isArray(x) ? x.filter(uygun) : uygun(x) ? x : null)).filter(x => x && (!Array.isArray(x) || x.length)).map(x => (Array.isArray(x) && x.length === 1 ? x[0] : x));
  const item = (x, type, i, code) => {
    // Elle seçilmiş riskli bir hareket alışkanlık sayılıp programa geri dönmez.
    const sevilen = getPreferredName(x), name = kural[x.id] || (riskNotu(sevilen) ? x.name : sevilen), reps = repsForPhase(x, type, phase?.kind), p = getPlannedSets(x, type, i, name, reps, phase), n = kis ? 2 : p.sets;
    return {
      id: x.id, code, name, repsTarget: reps, setsTarget: n, setsNote: [hedef && exerciseKey(name) === hedef ? "🎯 12 haftalık hedefin" : "", kis || p.note].filter(Boolean).join(" • "),
      alts: x.alts.includes(name) ? [...x.alts] : [...x.alts, name], sets: emptySets(n)
    };
  };
  const blocks = sablon.map((x, i) => (Array.isArray(x)
    ? { id: `tum_${gun}_ss`, type: "superset", label: "Süperset • 60 sn dinlenme", rest: 60, items: x.map((y, k) => item(y, "superset", i, `A${k + 1}`)) }
    : { id: `tum_${gun}_${x.id}`, type: "single", label: "", rest: x.rest, items: [item(x, "single", i, "")] }));
  // Süre dar ise önce setler ikiye iner, sonra sondaki hareket düşer.
  for (let i = blocks.length - 1; i >= 0 && estimateMinutes(blocks) > butce + 3; i--) blocks[i].items.forEach(it => { if (it.sets.length > 2) { it.sets = emptySets(2); it.setsTarget = 2; it.setsNote = "Süreye göre kısaldı"; } });
  while (blocks.length > 2 && estimateMinutes(blocks) > butce + 3) blocks.pop();
  const rest = aralik === 0 || aralik === 1 || hazir.seviye === "dinlen";
  const reason = aralik === 0 ? "Bugün çalıştın. Kas dinlenirken güçlenir."
    : hazir.seviye === "dinlen" ? "Hazırlığın düşük. Bugün dinlen ya da kısa bir yürüyüş yap."
      : aralik === 1 ? "Dün çalıştın, bir gün ara iyi gelir. İstersen yine de başlayabilirsin."
        : aralik === null ? "İlk gün. Kolay gelen kilolarla başla, hareketi tanı."
          : aralik >= 8 ? "Kaldığın yerden devam. Kilolar biraz düşük başlar, birkaç günde geri gelir."
            : kis ? `${kis}.` : "Kaldığın yerden devam, sıradaki gün bu.";
  return { blocks, title: `Gün ${gun}: ${s.ad}`, reason, rest, dusuk, dk: estimateMinutes(blocks), gun };
}

// ----- Kurulum -----
let taslak = null, acik = false;
const taslakOku = () => {
  if (!taslak) {
    const kayit = state.spor.profileGoal || {}, kg = getPlanWeightRecord()?.kg;
    taslak = { boy: kayit.heightCm || "", yas: kayit.age || "", kilo: kg || "", kayitli: Boolean(kg), hedef: kayit.targetWeightKg || "", gun: 3, ust: false, koru: [...korunan()] };
  }
  return taslak;
};
export function tumKurAc() { acik = !acik; taslak = null; yenile(); }
export function tumYaz(alan, v) { taslakOku()[alan] = v; }
export function tumSec(alan, v) {
  const t = taslakOku();
  if (alan === "koru") t.koru = t.koru.includes(v) ? t.koru.filter(x => x !== v) : [...t.koru, v];
  else t[alan] = v;
  yenile();
}
const chip = (on, ad, f) => `<button type="button" class="chip ${on ? "active" : ""}" onclick="${f}">${ad}</button>`;
const koruHtml = (secili, f) => `<div class="chip-wrap">${Object.entries(agriAlanlari(true)).map(([k, ad]) => chip(secili.includes(k), ad, `${f}'${k}')`)).join("")}</div>`;

export function kurulumHtml() {
  if (!acik) {
    return `<div class="card" style="border-color:rgba(16,185,129,0.45);">
      <div style="font-weight:800;font-size:16px;">🏋️ Salon programı</div>
      <div class="muted" style="font-size:12.5px;margin:4px 0 10px;">Haftada üç gün, bütün vücut. Set ve kilo takibi, koç, protein hedefi.</div>
      <button class="btn btn-green" onclick="tumKurAc()">Programımı kur</button></div>`;
  }
  const t = taslakOku(), alan = (ad, k, ipucu) => `<label><span class="muted">${ad}</span><input type="number" inputmode="decimal" step="any" value="${escapeHtml(String(t[k]))}" placeholder="${ipucu}" oninput="tumYaz('${k}',this.value)" /></label>`;
  return `<div class="card" style="border-color:rgba(16,185,129,0.45);">
    <div class="row"><div style="font-weight:800;font-size:16px;">🏋️ Programını kur</div><button class="btn btn-xs btn-ghost" onclick="tumKurAc()">Kapat</button></div>
    <div class="grid-2" style="gap:8px;margin-top:10px;">${alan("Boy (cm)", "boy", "cm")}${alan("Yaş", "yas", "yaş")}${alan(t.kayitli ? "Kilo, haftalık ortalama" : "Kilo (kg)", "kilo", "kg")}${alan("Hedef kilo (boş kalabilir)", "hedef", "kg")}</div>
    <div class="muted" style="margin:6px 0 5px;">Haftada kaç gün?</div>
    <div class="chip-wrap">${[2, 3, 4].map(n => chip(t.gun === n, `${n} gün`, `tumSec('gun',${n})`)).join("")}</div>
    <div class="muted" style="margin:10px 0 5px;">Üst vücut hareketleri</div>
    <div class="chip-wrap">${chip(!t.ust, "Şimdilik kapalı", "tumSec('ust',false)")}${chip(t.ust, "Açık", "tumSec('ust',true)")}</div>
    <div class="muted" style="margin:10px 0 5px;">Korunacak bölge var mı?</div>${koruHtml(t.koru, "tumSec('koru',")}
    <div class="section-box" style="font-size:12.5px;margin-top:10px;">Uzun bir aradan sonra ilk antrenmandan önce doktorundan bütün program için onay al.</div>
    <button class="btn btn-green" style="margin-top:10px;" onclick="tumKur()">Programımı kur</button></div>`;
}

export function tumKur() {
  const t = taslakOku(), boy = num(t.boy), yas = num(t.yas), kilo = num(t.kilo), hedef = num(t.hedef);
  const hata = !(boy >= 130 && boy <= 210) ? "Boyunu cm olarak yaz." : !(yas >= 16 && yas <= 90) ? "Yaşını yaz." : !(kilo >= 35 && kilo <= 250) ? "Kilonu yaz." : "";
  if (hata) { showToast(hata, { type: "error" }); return; }
  if (hedef && !(hedef >= 18.5 * (boy / 100) ** 2 && hedef <= 200)) { showToast("Hedef kilo bu boy için çok düşük. Biraz yükselt ya da boş bırak.", { type: "error" }); return; }
  if (!t.kayitli) state.spor.weights.push({ date: todayISO(), kg: kilo });
  const cut = hedef > 0 && hedef < kilo - 0.5;
  state.spor.profileGoal = {
    ...(state.spor.profileGoal || {}), hafif: false, nazik: true, goalType: cut ? "cut" : "maintain", targetWeightKg: hedef || null, basKg: kilo,
    heightCm: boy, age: yas, activityLevel: "light", kcalAyar: 0, kcalAyarTs: 0, gunAyar: false, autoUpdateOnWeight: true
  };
  state.spor.targets = { ...state.spor.targets, Gym: t.gun, A: 1, B: 1, C: 1, Pilates: 0, Voleybol: 0 };
  Object.assign(ensureCoach(), { plan: "tum", ustAcik: Boolean(t.ust), koru: t.koru });
  if (state.spor.activeSession?.hafifRutin) state.spor.activeSession = null;
  syncNutritionTargetsFromBodyIfAuto(true);
  acik = false;
  taslak = null;
  bitir(true);
  showToast("Programın hazır. İlk gün seni bekliyor.", { type: "success" });
}
let yenile = () => {};
export function registerTumHook(cb) { yenile = cb; }
function bitir(hemen = false) { saveLocal(); pushPersonalToCloud(hemen); yenile(); }

// ----- Program ayarları -----
let ayarAcik = false;
export function tumAyarAc(v) { ayarAcik = Boolean(v); }
export function tumUst(v) { ensureCoach().ustAcik = Boolean(v); bitir(); showToast(v ? "Üst vücut hareketleri programa girdi." : "Üst vücut hareketleri kapandı."); }
export function tumKoru(k) { const c = ensureCoach(), l = korunan(); c.koru = l.includes(k) ? l.filter(x => x !== k) : [...l, k]; bitir(); }
export function tumBirak() {
  if (state.spor.activeSession) { showToast("Önce açık antrenmanı bitir."); return; }
  if (!confirm("Hafif hareket düzenine dönmek istiyor musun? Kayıtların durur, programı istediğin zaman yeniden kurarsın.")) return;
  ensureCoach().plan = "";
  state.spor.profileGoal = { ...state.spor.profileGoal, hafif: true, nazik: false };
  syncNutritionTargetsFromBodyIfAuto(true);
  bitir(true);
}
export function ayarHtml() {
  return `<details class="card" ${ayarAcik ? "open" : ""} ontoggle="tumAyarAc(this.open)">
    <summary style="cursor:pointer;font-weight:700;font-size:13.5px;">⚙️ Program ayarları <span class="muted" style="font-weight:500;">üst vücut ${ustAcik() ? "açık" : "kapalı"}</span></summary>
    <div class="muted" style="margin:10px 0 5px;">Üst vücut hareketleri</div>
    <div class="chip-wrap">${chip(!ustAcik(), "Kapalı", "tumUst(false)")}${chip(ustAcik(), "Açık", "tumUst(true)")}</div>
    <div class="muted" style="margin:10px 0 5px;">Korunan bölge</div>${koruHtml(korunan(), "tumKoru(")}
    <button class="btn btn-sm btn-ghost" style="width:100%;margin-top:8px;" onclick="tumBirak()">Hafif hareket düzenine dön</button></details>`;
}

// ----- Adım: hedef kişinin kendi ortalamasından kurulur, iki haftada bir büyür -----
const TAVAN = 8000, BUYUME = 1000;
const yuz = (n) => Math.round(n / 100) * 100;
export function adimDurumu(c = state.spor.coach) {
  const l = Object.entries(c?.adimGun || {}).filter(([, n]) => n > 0).sort((a, b) => b[0].localeCompare(a[0])), son7 = l.filter(([d]) => daysSinceISO(d) < 7).map(x => x[1]);
  return { bugun: c?.adimGun?.[todayISO()] || 0, ort: son7.length ? yuz(son7.reduce((a, b) => a + b, 0) / son7.length) : 0, kayit: l.length, hedef: c?.adimHedef?.hedef || 0 };
}
export function adimEkle(n, iso = todayISO()) {
  const c = ensureCoach(), v = Math.round(n);
  if (!(v > 0 && v <= 80000)) return "";
  c.adimGun = Object.fromEntries(Object.entries({ ...(c.adimGun || {}), [iso]: v }).filter(([d]) => daysSinceISO(d) <= 60));
  const g = Object.entries(c.adimGun).sort((a, b) => a[0].localeCompare(b[0])), h = c.adimHedef, ort = (l) => l.reduce((t, x) => t + x[1], 0) / l.length;
  if (!h) {
    if (g.length < 3) return `${3 - g.length} gün daha yaz, hedefini kendi ortalamana göre koyayım.`;
    const o = ort(g);
    c.adimHedef = { hedef: Math.max(yuz(o), Math.min(TAVAN, yuz(o + BUYUME))), tarih: iso };
    return `İlk hedefin günde ${tr(c.adimHedef.hedef)} adım.`;
  }
  const son = g.filter(([d]) => d > h.tarih);
  if (h.hedef < TAVAN && daysSinceISO(h.tarih) >= 14 && son.length >= 5 && ort(son) >= h.hedef * 0.9) {
    c.adimHedef = { hedef: Math.min(TAVAN, h.hedef + BUYUME), tarih: iso };
    return `İki haftadır tutturuyorsun. Yeni hedefin günde ${tr(c.adimHedef.hedef)} adım.`;
  }
  return "Adımın yazıldı.";
}
export function adimKaydet() {
  const m = adimEkle(num(document.getElementById("adimBugun")?.value));
  if (!m) { showToast("Bugünkü adım sayını yaz."); return; }
  const el = document.getElementById("adimBugun");
  if (el) el.value = "";
  bitir();
  showToast(m, { type: "success" });
}
export function adimHtml() {
  const d = adimDurumu();
  return `<div class="card"><div class="row"><div style="font-weight:700;">🚶 Yürüyüş</div>${d.hedef ? `<span class="badge green">hedef ${tr(d.hedef)}</span>` : ""}</div>
    ${d.hedef ? `<div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, Math.round(d.bugun / d.hedef * 100))}%"></div></div>` : ""}
    <div class="muted" style="font-size:12.5px;margin:4px 0 8px;">${d.bugun ? `Bugün ${tr(d.bugun)} adım. ` : ""}${d.hedef ? `Son yedi günün ortalaması ${tr(d.ort)}.` : "Üç gün adımını yaz, hedefini kendi ortalamana göre koyayım."}</div>
    <div class="row" style="gap:8px;"><input id="adimBugun" type="number" inputmode="numeric" placeholder="Bugünkü adım" style="margin:0;" /><button class="btn btn-sm btn-green" style="width:auto;" onclick="adimKaydet()">Yaz</button></div></div>`;
}

// ----- Kazanımlar: yalnız ileri gidenler görünür -----
export function kazanimlar() {
  const out = [], n = guclu().filter(yapildi).length, pg = getProfileGoal(), r = rekorlar().liste.length, kg = getPlanWeightRecord()?.kg;
  if (n) out.push(["🏋️", `${n} antrenman`, "tamamladın"]);
  if (r) out.push(["🏆", `${r} rekor`, "kırdın"]);
  const bel = [...(state.spor.measurements || []).map(m => [m.date, num(m.waist)]), ...(state.spor.bodyLogs || []).map(m => [m.date, num(m.waistCm)])].filter(x => x[1] > 0).sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  const inen = bel.length > 1 ? bel[0][1] - bel.at(-1)[1] : 0;
  if (inen >= 0.5) out.push(["📏", `${tr(inen)} cm`, "belinden gitti"]);
  const a = sonrakiAdim(pg, kg);
  if (a?.gecilen) out.push(["🌟", `${a.gecilen} küçük hedef`, "geride kaldı"]);
  return out;
}
export function kazanimHtml() {
  const l = kazanimlar();
  return l.length ? `<div class="card"><div style="font-weight:700;margin-bottom:8px;">Kazandıkların</div><div class="grid-2" style="gap:8px;">${l.map(([i, b, k]) => `<div class="macro-box"><div style="font-size:18px;">${i}</div><div class="macro-val">${b}</div><div class="muted" style="font-size:11px;">${k}</div></div>`).join("")}</div></div>` : "";
}
export const sonrakiGunSozu = () => `Kaldığın yerden devam: sırada Gün ${siradakiGun()} var. Kaçan gün diye bir şey yok.`;
