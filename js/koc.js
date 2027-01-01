// ================= KOÇ JR: ANTRENMAN BOYUNCA EKRANDA =================
// Alt şerit ve "Koça sor" penceresi. Buradaki uyarı ve cevaplar kurala dayanır:
// yapay zekâ ve internet gerekmez, anında gelir. Serbest sorular spor.js üzerinden Gemini'ye gider.
import { state, saveLocal, todayISO, escapeHtml } from "./state.js?v=9.88.1";
import { pushPersonalToCloud } from "./firebase.js?v=9.88.1";
import { warmGemini } from "./gemini.js?v=9.88.1";
import { huyOku } from "./jarvis-huy.js?v=9.88.1";
import { gecHaberEkle, gecHaberSil } from "./notify.js?v=9.88.1";
import { showToast } from "./ui.js?v=9.88.1";
import {
  PHASES, PAIN_AREAS, agriAlanlari, donemOlcu, calcEpley1RM, exerciseKey, getExerciseLogs, isAssisted, isBodyweight, getPhase, ensureCoach,
  getOverloadSuggestion, getLiveAdvice, parseRepRange, kgStep, muscleOf, itemTouched, isTemkinli as isSore
} from "./antrenor.js?v=9.88.1";
import {
  kocSesCal, kocSesDur, kocSesOnHazirla, kocArkaPlanBaslat, kocArkaPlanDurdur, kocKilitEkraniGuncelle, dinlenmeOgren, ogrenilenDinlenme
} from "./koc-2.js?v=9.88.1";

const DEFAULT_LIMIT = 60;        // dk
const STALE_MS = 4 * 3600000;    // bu kadar süredir açık antrenman unutulmuş sayılır
const REACTION_MS = 12000;       // set yorumu bu kadar süre ekranda kalır
const RATE_MS = 40000;           // set sonrası "nasıldı" düğmeleri bu kadar kalır
const num = (v) => parseFloat(v) || 0;

let hooks = { render() {}, show() {}, rate() {}, ask() {}, isPassive: () => false, haber: () => false };
export function registerKocHooks(h) { hooks = { ...hooks, ...h }; }

// Dinlenme sayacı spor.js içindedir, durumunu buraya yazar.
export const kocZaman = { endAt: 0, bitti: 0 };

let tepki = null;                // { text, ts } son set hakkında yorum
let kucuk = false;               // şerit küçültüldü mü
let sureUyarisiKapali = 0;       // uyarısı kapatılan antrenmanın kimliği
let sonHtml = "";
let soylenen = "";               // aynı cümle iki kez okunmasın

// ----- Antrenmanın neresindeyiz -----
function getSession() {
  const sess = state.spor?.activeSession;
  return sess && Array.isArray(sess.blocks) && !hooks.isPassive() ? sess : null;
}

export function isKocActive() { return !!getSession(); }

const blockLeft = (b) => (b.items || []).some(it => (it.sets || []).some(s => !s.done));

// Sıradaki set: önce son çalışılan hareket, süpersette sırayla A1, A2, A1...
export function getHedef(sess) {
  const blocks = sess.blocks;
  let bIdx = blocks.findIndex(b => b.id === sess.sonSet?.bid && blockLeft(b));
  if (bIdx < 0) bIdx = blocks.findIndex(blockLeft);
  if (bIdx < 0) return null;
  let best = null;
  blocks[bIdx].items.forEach((ex, iIdx) => {
    const sIdx = ex.sets.findIndex(s => !s.done);
    if (sIdx >= 0 && (!best || sIdx < best.sIdx)) best = { bIdx, iIdx, sIdx, ex, block: blocks[bIdx] };
  });
  return best;
}

function getSonSet(sess) {
  const x = sess.sonSet;
  const bIdx = x ? sess.blocks.findIndex(b => b.id === x.bid) : -1;
  const ex = sess.blocks[bIdx]?.items[x?.i];
  const set = ex?.sets[x.s];
  return set?.done ? { bIdx, iIdx: x.i, sIdx: x.s, ex, set, block: sess.blocks[bIdx] } : null;
}

const doneSets = (sess) => sess.blocks.flatMap(b => b.items.flatMap(it => it.sets.filter(s => s.done)));
export const restFor = (h) => h.iIdx === h.block.items.length - 1 ? h.block.rest : 0;

export function setKg(sess, h) {
  const own = num(h.ex.sets[h.sIdx].kg);
  if (own) return own;
  // Drop set: bir önceki setin kilosunun yaklaşık dörtte üçü, makinenin adımına yuvarlanır.
  if (h.ex.sets[h.sIdx].drop && h.sIdx > 0) {
    const once = setKg(sess, { ...h, sIdx: h.sIdx - 1 });
    const adim = once ? kgStep(once * 0.75, h.ex.name) : 0;
    return once ? Math.round(Math.max(adim, Math.floor(once * 0.75 / adim) * adim) * 10) / 10 : 0;
  }
  const live = getLiveAdvice(h.ex, isSore(sess));
  if (live && live.idx === h.sIdx) return live.kg || 0;
  const over = getOverloadSuggestion(h.ex, isSore(sess));
  if (over) return over.nextKg;
  const last = getExerciseLogs(h.ex.name)[0];
  return last ? num(last.sets[Math.min(h.sIdx, last.sets.length - 1)]?.kg) : 0;
}

function planText(sess, h) {
  const kg = setKg(sess, h);
  return `${h.ex.sets[h.sIdx]?.drop ? "⚡ Drop " : ""}Set ${h.sIdx + 1}/${h.ex.sets.length} • ${kg ? `${kg} kg × ` : ""}${h.ex.repsTarget}`;
}

const elapsedMin = (sess) => Math.round((Date.now() - (sess.startedAt || Date.now())) / 60000);
const limitMin = (sess) => sess.hedefDk || sess.adapt?.minutes || DEFAULT_LIMIT;

function leftMin(sess) {
  return Math.round(sess.blocks.reduce((t, b) => {
    const rounds = Math.max(0, ...b.items.map(it => it.sets.filter(s => !s.done).length));
    return t + rounds * (b.items.length * 45 + (Number(b.rest) || 60));
  }, 0) / 60);
}

// ----- Bilgi: form ipuçları ve ölçüler -----
const FORM = [
  [/leg press/, "Sırtın yastıktan kalkmasın, dizler ayak ucunun yönünde. Kontrollü in, yukarıda dizini kilitleme."],
  [/hip thrust|glute bridge/, "Çene hafif içeride, kaburgalar aşağıda. Kalçayı sıkarak kaldır, üstte bir saniye dur, belini kavislendirme."],
  [/romanian|deadlift/, "Dizler hafif bükük, kalçayı geriye gönder. Ağırlık bacağa yakın insin, sırtın düz kalsın."],
  [/back extension|pull-through/, "Hareket belden değil kalçadan gelsin. Üstte kalçanı sık, geriye taşma."],
  [/leg curl/, "Kalçan yastıktan ayrılmasın. Topuğu çek, 2-3 saniyede bırak."],
  [/leg extension/, "Sırtın yaslı, üstte bir an sık. Ağırlığı düşürme, yavaş indir."],
  [/squat/, "Göğüs dik, dizler ayak ucunun yönünde. Topuğun yerdeyken rahat ettiğin yere kadar in."],
  [/abduction/, "Gövdeni sallama. Dizleri kalçayla aç, bir saniye dur, yavaş kapat."],
  [/external rotation/, "Dirsek gövdeye yapışık, hafif kiloyla yavaş aç. Ağrı olursa bırak."],
  [/dead bug|bird dog/, "Belin yerinden oynamasın, nefes vererek uzan. Yavaş yap, nefesini tutma."],
  [/pallof/, "Gövden dönmesin, kolları yavaş uzat ve geri al. Nefesini tutma."],
  [/chest press|push-up/, "Dirsekler gövdeye yakın, gövde hizasının arkasına geçmesin. Kontrollü it, hızlanma."],
  [/lateral raise|yan omuz/, "Kolu dirsekten kaldır, omuz hizasında dur. Yavaş indir, gövdeni sallama."],
  [/rear delt|reverse pec/, "Dirsekleri dışa ve geriye aç. Kürekleri sıkıştırma, işi arka omuz yapsın."],
  [/face pull|pull-apart/, "İpi alnına çek, sonda başparmakların geriyi göstersin. Hafif tut, hızlanma."],
  [/shoulder press|arnold/, "Dirsekler hafif önde, kaburgalar aşağıda. Belini kavislendirme."],
  [/skullcrusher|overhead.*(triceps|extension)/, "Dirsekleri sabit tut, altta triceps tam uzasın. Dirsek acırsa bırak."],
  [/pushdown/, "Dirsekler gövdeye yapışık. Altta bir an kilitle, yukarı yavaş bırak."],
  [/curl/, "Dirsek yerinden oynamasın. Altta kolu tam aç, 2-3 saniyede indir."],
  [/straight-arm|pullover/, "Kollar neredeyse düz. Barı kalçana doğru lat ile süpür, belini oynatma."],
  [/pulldown|pull-up|barfiks/, "Önce omuzları aşağı indir, sonra dirsekleri cebine çek. Geriye yatma."],
  [/row/, "Gövde dik ve sabit. Dirseği geriye sür, önde kürek tam açılsın."],
  [/fly|pec deck/, "Dirsek açısını sabit tut, kollarla sarılır gibi kapat. Altta gerilmeyi hisset."],
  [/dips/, "Hafif öne eğil, omuz rahat ettiği kadar in. Aşağıda zıplama."],
  [/press/, "Kürekleri arkada kilitle, dirsekler gövdeye 45° civarı. 2 saniyede indir, güçlü it."]
];
export function getFormCue(name) {
  const key = String(name || "").toLowerCase();
  return FORM.find(([re]) => re.test(key))?.[1] || "2-3 saniyede kontrollü indir, tam hareket aralığı kullan. Form bozulursa set bitmiştir.";
}

// Nazik düzende koç en sert tonuna çıkmaz.
const itmeGucu = () => Math.min(huyOku().itme, state.spor?.profileGoal?.nazik ? 1 : 2);
export const rirText = donemOlcu;

// Isınma setleri: günün ilk ana hareketinde tam merdiven, yeni bir bölgenin ana hareketinde tek set.
export function getIsinma(sess, h) {
  const { block, ex } = h;
  if (block.type === "superset" || (block.rest || 0) < 90 || h.sIdx > 0 || isAssisted(ex.name) || isBodyweight(ex.name)) return [];
  const kas = muscleOf(ex);
  const yapilan = sess.blocks.flatMap(b => b.items).filter(it => it.sets.some(s => s.done));
  if (yapilan.some(it => muscleOf(it) === kas)) return [];
  const kg = setKg(sess, h);
  if (kg < 10) return yapilan.length ? [] : [{ kg: 0, reps: 10 }];
  const step = kgStep(kg, ex.name);
  const oran = yapilan.length ? [[0.6, 5]] : (kg >= 60 ? [[0.4, 8], [0.6, 5], [0.8, 3]] : [[0.5, 8], [0.75, 4]]);
  return oran.map(([r, reps]) => ({ kg: Math.max(step, Math.round(kg * r / step) * step), reps }))
    .filter((x, i, l) => x.kg < kg && (!i || x.kg > l[i - 1].kg));
}
function warmupText(sess, h) {
  const l = getIsinma(sess, h).slice(h.ex.isinma || 0);
  if (!l.length) return h.ex.isinma ? "Isındın, ilk sete geç." : "Önce 1-2 hafif ısınma seti yap.";
  return l[0].kg ? `Isınma: ${l.map(x => `${x.kg} kg × ${x.reps}`).join(", ")}.` : "Önce bu harekette hafif bir ısınma seti yap.";
}

// Bu hareketteki en iyi tahmini 1RM (geçmiş + bu antrenmanda `skip` dışındaki setler).
function bestSoFar(sess, name, skip = null) {
  const key = exerciseKey(name);
  let past = 0, now = 0;
  state.spor.history.forEach(h => (h.blocks || []).forEach(b => (b.items || []).forEach(it => {
    if (exerciseKey(it.name) === key) (it.sets || []).forEach(s => { past = Math.max(past, calcEpley1RM(s.kg, s.reps)); });
  })));
  sess.blocks.forEach(b => b.items.forEach(it => {
    if (exerciseKey(it.name) === key) it.sets.forEach(s => { if (s.done && s !== skip) now = Math.max(now, calcEpley1RM(s.kg, s.reps)); });
  }));
  return { past, best: Math.max(past, now) };
}

// Hedef aralığında rekor mümkünse gereken tekrar, değilse 0.
function recordReps(sess, h) {
  const kg = setKg(sess, h);
  if (!kg || sess.hafif || isSore(sess) || isAssisted(h.ex.name) || getPhase()?.kind === "hafif") return 0;
  const { past, best } = bestSoFar(sess, h.ex.name);
  if (!past) return 0;
  const { min, max } = parseRepRange(h.ex.repsTarget);
  for (let r = min; r <= max + 1; r++) if (calcEpley1RM(kg, r) > best) return r;
  return 0;
}

function hardStreak(sess) {
  const rated = doneSets(sess).filter(s => s.his && s.ts).sort((a, b) => b.ts - a.ts);
  const i = rated.findIndex(s => s.his !== "zor");
  return i < 0 ? rated.length : i;
}

// ----- Set yorumu -----
function setYorumu(sess, x) {
  const { ex, set, sIdx } = x;
  const kg = num(set.kg), reps = num(set.reps);
  if (!reps) return "Kaç tekrar yaptın? Yaz, sıradaki kg'ı söyleyeyim.";
  const live = getLiveAdvice(ex, isSore(sess));
  const next = getHedef(sess);
  const then = live && next?.ex === ex ? live.text
    : (next ? (next.block.items.length > 1 && restFor(x) ? (next.block === x.block ? `Sırada tur ${next.sIdx + 1}, yine ikisi arka arkaya.` : "Sırada süperset, ikisi ekranda.") : restFor(x) ? `Sırada ${next.ex.name}.` : `Dinlenmeden ${next.ex.name}.`) : "Son setti, bitirdin!");
  if (!isAssisted(ex.name) && kg) {
    const lastTop = Math.max(0, ...(getExerciseLogs(ex.name)[0]?.sets || []).map(s => num(s.kg)));
    if (lastTop && kg >= lastTop + 5 && kg > lastTop * 1.25) return `⚠️ Geçen sefer en çok ${lastTop} kg'dı, şimdi ${kg} yazdın. Yanlışsa düzelt, doğruysa formu koru.`;
    const { past, best } = bestSoFar(sess, ex.name, set);
    if (past && calcEpley1RM(kg, reps) > best && !sess.hafif) return `🏆 Yeni rekor: ${kg} kg × ${reps}! ${then}`;
  }
  if (hardStreak(sess) >= 3) return `⚠️ Üst üste ${hardStreak(sess)} zor set. Kg'ı bir adım düşür ve tam dinlen, ${rirText()}.`;
  const prev = ex.sets[sIdx - 1];
  if (prev?.done && num(prev.kg) === kg && num(prev.reps) >= 5 && reps <= num(prev.reps) * 0.7) {
    return `Tekrar ${num(prev.reps)}'den ${reps}'e düştü. ${then}`;
  }
  const { min, max } = parseRepRange(ex.repsTarget);
  return `${reps > max ? "Hedefi geçtin." : (reps >= min ? "Temiz set." : "Olur öyle.")} ${then}`;
}

// Dinlenme, önceki setin saatinden setin yaklaşık süresi çıkarılarak hesaplanır.
let azNot = null;
function azDinlenme(sess, set) {
  const once = getSonSet(sess), hedef = once ? Number(restFor(once)) || 0 : 0;
  if (hedef < 45) return;
  const ara = (Date.now() - (once.set.ts || 0)) / 1000, dinlendi = Math.round((ara - 10 - (num(set.reps) || 10) * 3.5) / 5) * 5;
  // Setler sonradan topluca yazılıyorsa dinlenme ölçülemez.
  if (ara < 35 || dinlendi >= hedef * 0.6) return;
  const s = Math.max(10, dinlendi);
  azNot = { ts: Date.now(), text: ["Dinlenmen kısa kaldı, bu sefer süreyi doldur.", `Az dinlendin, yaklaşık ${s} saniye. Bu sefer süreyi doldur.`, `${s} saniyeyle güç gelmez. Az dinlendin, bu sefer ${hedef} saniyeyi bekle.`][itmeGucu()] };
}
// Süre dolduktan sonra oyalandıkça doğal koç tonunda uyaran sözler: [kaç saniye geçti, [nazik, dengeli, sert]]
const DURT = [
  [150, ["Hazır hissedince sıradaki sete geçelim, seni bekliyorum.", "İki dakikayı geçtik dostum, kaslar soğumadan sete girelim.", "Çok uzadı, kaslar soğuyor. Haydi kalk, barın başına!"]],
  [90, ["Kasların soğumadan devam edelim mi?", "Biraz uzadı sanki, sıradaki set seni bekliyor.", "Telefonu bırak bakalım, sıradaki sete giriyoruz!"]],
  [40, ["Hazırsan yavaşça başlayabilirsin.", "Dinlenmen tamam, nefesini al ve sıradaki sete gir.", "Süre bitti, oyalanma. Haydi sete!"]]
];

// Set işaretlenince, tekrarı değişince ya da zorluğu seçilince çağrılır.
export function kocSet(bIdx, iIdx, sIdx, sesli = true) {
  const sess = getSession();
  const block = sess?.blocks[bIdx];
  const set = block?.items[iIdx]?.sets[sIdx];
  if (!set) return;
  if (set.done) {
    if (!set.ts) { azDinlenme(sess, set); dinlenmeOgren(sess, block, block.items[iIdx], set); set.ts = Date.now(); sess.sonSet = { bid: block.id, i: iIdx, s: sIdx }; }
    tepki = { text: setYorumu(sess, { bIdx, iIdx, sIdx, ex: block.items[iIdx], set, block }), ts: Date.now() };
    if (azNot && Date.now() - azNot.ts < 3000) tepki.text = `${azNot.text} ${tepki.text}`;
    if (sesli) soyle(tepki.text);
  } else {
    delete set.ts;
    tepki = null;
  }
  kocTick();
}

// ----- Şeritte ne yazacak -----
function mesaj(sess) {
  const now = Date.now();
  const h = getHedef(sess);
  const done = doneSets(sess).length;
  if (now - (sess.startedAt || now) > STALE_MS) {
    return { baslik: "Açık kalan antrenman", text: "Bu antrenman saatlerdir açık. Kaydedelim mi?", btn: ["bitir", "iptal"] };
  }
  if (!h) {
    return done
      ? { baslik: `${done} set tamam`, text: "Bugünlük iş bitti, eline sağlık. Kaydet, özetine bakalım.", btn: ["bitir", "sor"] }
      : { baslik: sess.title, text: "Bir hareket ekle, başlayalım.", btn: ["sor"] };
  }
  const baslik = `${planText(sess, h)} • ${h.ex.name}`;
  const taze = tepki && now - tepki.ts < REACTION_MS;
  const son = getSonSet(sess);
  const puanla = son && !son.set.his && now - (son.set.ts || 0) < RATE_MS ? ["kolay", "tam", "zor"] : null;
  const kalan = kocZaman.endAt ? Math.ceil((kocZaman.endAt - now) / 1000) : 0;

  if (!done) {
    const ph = getPhase();
    const intro = ph?.kind === "hafif" ? "Hafif hafta, bugün rahat." : (ph?.kind === "donus" ? "Dönüş dönemi, acele yok." : "Hadi başlayalım.");
    return { baslik, text: `${intro} ${warmupText(sess, h)}`, btn: ["git", "sor"] };
  }
  if (taze && !(kalan > 0 && kalan <= 10)) return { baslik, text: tepki.text, btn: puanla || (kalan > 0 ? ["ekle", "gec", "sor"] : ["git", "sor"]) };

  const geride = elapsedMin(sess) + leftMin(sess) - limitMin(sess);
  if (geride >= 10 && elapsedMin(sess) >= 15 && elapsedMin(sess) < limitMin(sess) - 5 && sureUyarisiKapali !== sess.id) {
    return { baslik, text: `⏱️ Bu tempoyla ${limitMin(sess)} dakikayı ${geride} dk aşarsın. Son setleri kısaltayım mı?`, btn: ["kisalt", "kapat"] };
  }

  const rekor = son?.set.his === "zor" ? 0 : recordReps(sess, h);
  const { min } = parseRepRange(h.ex.repsTarget);
  const sonSetMi = son?.set.his !== "zor" && h.sIdx === h.ex.sets.length - 1 && h.sIdx > 0;
  const ogut = rekor
    ? (rekor <= min ? "🏆 Hedefi tutturursan yeni rekor. Hadi!" : `🏆 ${rekor} tekrar çıkarsan yeni rekor.`)
    : (sonSetMi ? `Bu hareketin son seti. Sıkı bitir, ${rirText()}.` : getFormCue(h.ex.name));

  if (kalan > 0) {
    if (kalan <= 10) return { baslik, text: `Hazırlan! ${ogut}`, btn: ["ekle", "gec", "sor"], ses: `Son 10 saniye, yerini al. ${sesPlani(sess, h)}` };
    return { baslik, text: ogut, btn: puanla || ["ekle", "gec", "sor"] };
  }
  const gecen = kocZaman.bitti ? Math.round((now - kocZaman.bitti) / 1000) : 0;
  if (gecen > 360) return { baslik, text: `${Math.floor(gecen / 60)} dakikadır bekliyoruz. ${leftMin(sess)} dk işin kaldı, devam mı?`, btn: ["git", "kisalt", "bitir"] };
  const durt = DURT.find(([sn]) => gecen > sn)?.[1][itmeGucu()];
  if (durt) return { baslik, text: `${durt} Set bittiyse işaretle.`, btn: ["git", "sor"], ses: durt };
  if (gecen) return { baslik, text: `Süre doldu, başla! ${ogut}`, btn: ["git", "sor"], ses: `Süre doldu, hadi bakalım. ${h.ex.name} seni bekliyor.` };
  return { baslik, text: ogut, btn: ["git", "sor"] };
}

function sesPlani(sess, h) {
  const kg = setKg(sess, h);
  return `${kg ? `${String(kg).replace(/\.5$/, " buçuk")} kilo, ` : ""}${h.ex.repsTarget.replace("-", " ila ")} tekrar.`;
}

const BTN = {
  git: ["📍 Sete git", "kocGit()"], sor: ["💬 Sor", "openKoc()"], ekle: ["+30 sn", "kocDinlen(30)"], gec: ["⏭️ Geç", "kocDinlen(0)"],
  bitir: ["✅ Kaydet", "finishWorkoutSession()"], iptal: ["İptal et", "cancelWorkoutSession()"],
  kisalt: ["✂️ Kısalt", "kocKisalt()"], kapat: ["Böyle kalsın", "kocSureKapat()"],
  kolay: ["😌 Kolay", "kocPuan('kolay')"], tam: ["💪 Tam", "kocPuan('tam')"], zor: ["🥵 Zor", "kocPuan('zor')"]
};

function saatText() {
  if (!kocZaman.endAt) return kocZaman.bitti ? "0:00" : "";
  const sn = Math.max(0, Math.ceil((kocZaman.endAt - Date.now()) / 1000));
  return `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, "0")}`;
}

export const kocDurum = () => { const m = mesaj(getSession()); return { baslik: m.baslik, text: m.text, saat: saatText() }; };
// Telefon kilitliyken Apple Music'i durdurmadan gerçek iOS bildirimi olarak kilit ekranına düşer.
gecHaberEkle("koc", () => {
  const sess = getSession(), h = sess && kocZaman.endAt ? getHedef(sess) : null;
  if (!h) return [];
  const itme = itmeGucu();
  const hedefSatir = `${planText(sess, h)} • ${h.ex.name}`;
  const l = [];
  if (kocZaman.endAt - Date.now() > 25000) {
    l.push({ kimlik: "on", an: kocZaman.endAt - 10000, baslik: "⏱️ Son 10 sn • Hazırlan", metin: hedefSatir });
  }
  l.push({ kimlik: "bitti", an: kocZaman.endAt, baslik: "🏋️ Dinlenme bitti • Sıra sende", metin: hedefSatir });
  l.push({ kimlik: "durt1", an: kocZaman.endAt + 45000, baslik: DURT[2][1][itme], metin: hedefSatir });
  if (itme) l.push({ kimlik: "hadi", an: kocZaman.endAt + 120000, baslik: DURT[0][1][itme], metin: `${h.ex.name} seni bekliyor` });
  return l;
});

// Antrenman bitince ya da iptal edilince kilit ekranı için sıraya konmuş dinlenme haberleri silinir.
let haberTemiz = false, haberDeneme = 0;
function haberleriTemizle() {
  if (haberTemiz || Date.now() - haberDeneme < 15000) return;
  haberDeneme = Date.now();
  haberTemiz = true;
  gecHaberSil("koc", ["on", "bitti", "durt1", "hadi"]).then(ok => { haberTemiz = ok; }, () => { haberTemiz = false; });
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && !getSession()) haberleriTemizle(); });

export function kocTick() {
  const dock = document.getElementById("kocDock");
  if (!dock) return;
  const sess = getSession();
  document.body.classList.toggle("koc-acik", !!sess);
  document.body.classList.toggle("koc-kucuk", !!sess && kucuk);
  dock.classList.toggle("hidden", !sess);
  ekraniAcikTut(acikSeans());
  if (sess) { haberTemiz = false; haberDeneme = 0; } else haberleriTemizle();
  if (!sess) { sonHtml = ""; tepki = null; kocTimerDurdur(); onHazirlaTemizle(); kocArkaPlanDurdur(); return; }
  const m = mesaj(sess);
  if (m.ses) soyle(m.ses);
  const kalanSn = kocZaman.endAt ? Math.max(0, Math.ceil((kocZaman.endAt - Date.now()) / 1000)) : 0;
  const h = getHedef(sess);
  kocKilitEkraniGuncelle({
    baslik: kalanSn > 0 ? `⏱️ ${saatText()} • ${h?.ex?.name || sess.title}` : (kocZaman.bitti ? `🔥 Süre doldu • ${h?.ex?.name || sess.title}` : m.baslik),
    alt: m.text,
    album: `Koç Jr • ${sess.title}`,
    kalanSn,
    toplamSn: Number(kocZaman.toplam) || 0,
    onGec: () => window.kocDinlen?.(0),
    onEkle: (s) => window.kocDinlen?.(s),
    onSes: () => kocSes()
  });
  if (document.hidden) return;
  const coach = state.spor.coach || {};
  const html = `
    <div class="koc-ust" onclick="${kucuk ? "kocKucult()" : "openKoc()"}">
      <span class="koc-yuz">🏆</span>
      <div class="koc-yazi"><div class="koc-baslik">${escapeHtml(m.baslik)}</div><div class="koc-mesaj">${escapeHtml(m.text)}</div></div>
      <span id="kocSaat" class="koc-saat"></span>
    </div>
    <div class="koc-btns">
      ${m.btn.map(b => `<button type="button" class="btn btn-xs btn-ghost" onclick="${BTN[b][1]}">${BTN[b][0]}</button>`).join("")}
      <button type="button" class="btn btn-xs btn-ghost koc-ikon" onclick="kocCanli()" aria-label="Koçla konuş">🎙️</button>
      <button type="button" class="btn btn-xs btn-ghost koc-ikon" onclick="kocSes()" aria-label="Sesli koç">${coach.ses ? "🔊" : "🔇"}</button>
      <button type="button" class="btn btn-xs btn-ghost koc-ikon" onclick="kocKucult()" aria-label="Küçült">▾</button>
    </div>`;
  // Yalnız değişince çizilir ki dokunulan düğme parmağın altından kaymasın.
  if (html !== sonHtml) { dock.innerHTML = html; sonHtml = html; }
  const saat = document.getElementById("kocSaat");
  if (saat) { saat.textContent = saatText(); saat.classList.toggle("bitti", !kocZaman.endAt); }
  if (!kocTimer) kocTimer = setInterval(kocTick, 1000);
}
let kocTimer = null;
function kocTimerDurdur() { if (kocTimer) { clearInterval(kocTimer); kocTimer = null; } }
if (getSession()) kocTimer = setInterval(kocTick, 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) kocTick(); });

let onHazirlaTimerlar = [];
function onHazirlaTemizle() {
  onHazirlaTimerlar.forEach(clearTimeout);
  onHazirlaTimerlar = [];
}

// Dinlenme sayacı başladığında 10 sn uyarısı ve bitiş cümlesini arka planda önceden indir (0 ms gecikme)
export function kocDinlenmeOnHazirla() {
  onHazirlaTemizle();
  if (!state.spor?.coach?.ses) return;
  const sess = getSession();
  const h = sess && getHedef(sess);
  if (!h) return;
  const onSn = `Son 10 saniye, yerini al. ${sesPlani(sess, h)}`;
  const bitti = `Süre doldu, hadi bakalım. ${h.ex.name} seni bekliyor.`;
  onHazirlaTimerlar.push(setTimeout(() => kocSesOnHazirla(onSn), 5000));
  onHazirlaTimerlar.push(setTimeout(() => kocSesOnHazirla(bitti), 13000));
}

export function kocBasla() {
  tepki = null;
  kucuk = false;
  soylenen = "";
  onHazirlaTemizle();
  const c = ensureCoach();
  if (c.ses === undefined && getSession()) { c.ses = true; saveLocal(); }
  if (c.ses && getSession()) showToast("🔊 Koç müziğin üstünden konuşur. Duymuyorsan telefonu Sessiz moddan çıkar.", { duration: 6000 });
  if (getSession()) {
    kocArkaPlanBaslat();
    soyle("Hadi bakalım, sağlam bir antrenman çıkaralım. Ben yanındayım.");
    onHazirlaTimerlar.push(setTimeout(() => kocSesOnHazirla(DURT[2][1][itmeGucu()]), 5000));
  }
  warmGemini();
  kocTick();
}

export function kocKucult() { kucuk = !kucuk; kocTick(); }
export function kocSureKapat() { sureUyarisiKapali = state.spor.activeSession?.id || 0; kocTick(); }

export function kocGit() {
  const sess = getSession();
  const h = sess && getHedef(sess);
  if (!h) return;
  closeKoc();
  hooks.show();
  setTimeout(() => {
    const el = document.getElementById("odak") || document.getElementById(`ex-${h.bIdx}-${h.iIdx}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, 60);
}

export function kocPuan(his) {
  const x = getSession() && getSonSet(getSession());
  if (x && x.set.his !== his) hooks.rate(x.bIdx, x.iIdx, x.sIdx, his, restFor(x));
}

// Kalan işi hedef süreye sığdırır; yapılmış setlere dokunulmaz.
export function kocKisalt() {
  const sess = getSession();
  if (!sess) return;
  sess.hedefDk = limitMin(sess);
  sureUyarisiKapali = sess.id;
  const once = JSON.stringify({ blocks: sess.blocks, full: sess.full });
  delete sess.full; // sonraki ağrı/süre uyarlaması kısaltılmış programdan başlasın
  const hedef = Math.max(5, sess.hedefDk - elapsedMin(sess));
  // Sondan başlayarak: önce fazla setler, sonra başlanmamış hareketler.
  for (let i = sess.blocks.length - 1; i >= 0 && leftMin(sess) > hedef; i--) {
    sess.blocks[i].items.forEach(it => {
      while (it.sets.length > 2 && !itemTouched({ sets: [it.sets[it.sets.length - 1]] })) it.sets.pop();
      it.setsTarget = it.sets.length;
    });
  }
  for (let i = sess.blocks.length - 1; i > 0 && leftMin(sess) > hedef; i--) {
    if (!sess.blocks[i].items.some(itemTouched)) sess.blocks.splice(i, 1);
  }
  kaydet();
  tepki = { text: `✂️ Kısalttım, yaklaşık ${leftMin(sess)} dk kaldı.`, ts: Date.now() };
  showToast("Antrenman kısaltıldı", {
    undoLabel: "Geri Al",
    onUndo: () => {
      if (getSession() !== sess) return;
      const eski = JSON.parse(once);
      sess.blocks = eski.blocks;
      if (eski.full) sess.full = eski.full;
      kaydet();
      kocTick();
    }
  });
  kocTick();
}

function kaydet() {
  saveLocal();
  pushPersonalToCloud();
  hooks.render();
}

// ----- Ses ve ekran -----
export function kocSes() {
  const c = ensureCoach();
  c.ses = !c.ses;
  saveLocal();
  pushPersonalToCloud();
  if (c.ses) { soylenen = ""; kocArkaPlanBaslat(); soyle("Sesli koç açık, tempo sende."); }
  else { kocSesDur(); kocArkaPlanDurdur(); }
  kocTick();
}

export function soyle(text) {
  if (text !== soylenen && hooks.haber(text)) { soylenen = text; return; }
  if (!state.spor.coach?.ses || text === soylenen) return;
  soylenen = text;
  kocSesCal(text);
}

// Ekran hem salonda hem hafif rutinde açık kalır.
const acikSeans = () => getSession() || (state.spor?.activeSession?.hafifRutin ? state.spor.activeSession : null);
let ekranKilidi = null, ekranDenendi = 0;
async function ekraniAcikTut(sess) {
  const gerek = !!sess && !document.hidden && Date.now() - (sess.startedAt || 0) < STALE_MS;
  if (!gerek) {
    if (ekranKilidi) { const k = ekranKilidi; ekranKilidi = null; k.release().catch(() => {}); }
    return;
  }
  if (ekranKilidi || !("wakeLock" in navigator) || Date.now() - ekranDenendi < 30000) return;
  ekranDenendi = Date.now();
  try {
    ekranKilidi = await navigator.wakeLock.request("screen");
    ekranKilidi.addEventListener("release", () => { ekranKilidi = null; ekranDenendi = 0; });
    if (!acikSeans()) ekraniAcikTut(null);
  } catch {}
}

// ----- Koça sor penceresi -----
const HIZLI = [["kg", "🏋️ Kaç kg?"], ["dolu", "🔄 Makine dolu"], ["agri", "🤕 Ağrım var"], ["form", "🎯 Form ipucu"], ["kalan", "⏱️ Ne kaldı?"], ["vakit", "✂️ Vaktim az"]];

export function openKoc() {
  if (!getSession()) return;
  document.getElementById("kocHizli").innerHTML = HIZLI.map(([k, l]) => `<div class="chip" onclick="kocHizli('${k}')">${l}</div>`).join("");
  document.getElementById("kocModal").classList.remove("hidden");
  warmGemini();
  kocHizli("kg");
}
export function closeKoc() { document.getElementById("kocModal")?.classList.add("hidden"); }

export function kocCevapYaz(html) {
  const el = document.getElementById("kocCevap");
  if (el) el.innerHTML = html;
}

const satir = (t) => `<div style="margin-bottom:6px;">${escapeHtml(t)}</div>`;

export function kocHizli(k) {
  const sess = getSession();
  if (!sess) return;
  const h = getHedef(sess);
  if (k === "agri") {
    const pain = sess.adapt?.pain || [];
    kocCevapYaz(satir("Neresi? Seçince başlamadığın hareketleri ona göre değiştiririm.")
      + `<div class="chip-wrap">${Object.entries(agriAlanlari()).map(([id, l]) => `<div class="chip ${pain.includes(id) ? "active" : ""}" onclick="toggleSessionPain('${id}');kocHizli('agri')">${l}</div>`).join("")}</div>`
      + satir("Keskin ağrı, uyuşma veya güç kaybı varsa seti bırak, antrenmanı bitir ve doktora görün."));
    return;
  }
  if (!h) { kocCevapYaz(satir("Yapılacak set kalmadı. Antrenmanı kaydedebilirsin.")); return; }
  if (k === "kg") {
    const kg = setKg(sess, h);
    const last = getExerciseLogs(h.ex.name)[0];
    const live = getLiveAdvice(h.ex, isSore(sess));
    const over = getOverloadSuggestion(h.ex, isSore(sess));
    const neden = live?.idx === h.sIdx ? live.text : (over ? `Geçen sefere göre ${over.inc > 0 ? "+" : ""}${over.inc} kg: ${over.why}.` : (kg ? "Geçen seferki ağırlığın. Üst sınırı geçersen artırırız." : ""));
    kocCevapYaz(`<div style="font-size:18px;font-weight:800;">${kg ? `${kg} kg × ` : ""}${escapeHtml(h.ex.repsTarget)} tekrar</div>`
      + satir(`${h.ex.name}, set ${h.sIdx + 1}/${h.ex.sets.length}`)
      + satir(neden || (isBodyweight(h.ex.name) ? "Vücut ağırlığınla yap." : `Bu hareketin kaydı yok. ${h.ex.repsTarget} tekrarı rahat çıkaracağın bir kg seç, ${rirText()}.`))
      + (last ? satir(`Geçen sefer: ${last.sets.map(s => `${s.kg || "-"}×${s.reps || "-"}`).join(", ")}`) : ""));
  } else if (k === "form") {
    kocCevapYaz(`<b>${escapeHtml(h.ex.name)}</b>` + satir(getFormCue(h.ex.name)) + satir(`Bu dönem ölçün: ${rirText()}.`));
  } else if (k === "kalan") {
    const left = sess.blocks.filter(blockLeft);
    const sets = left.reduce((t, b) => t + b.items.reduce((n, it) => n + it.sets.filter(s => !s.done).length, 0), 0);
    kocCevapYaz(`<div style="font-size:18px;font-weight:800;">${sets} set, yaklaşık ${leftMin(sess)} dk</div>` + satir(`${elapsedMin(sess)} dakikadır çalışıyorsun.`)
      + left.map(b => satir("• " + b.items.map(it => `${it.name} (${it.sets.filter(s => !s.done).length})`).join(" + "))).join(""));
  } else if (k === "vakit") {
    kocCevapYaz(satir("Kaç dakikan kaldı? Yaptıkların kalır, sondaki işler kısalır.")
      + `<div class="chip-wrap">${[10, 15, 20, 30].map(m => `<div class="chip" onclick="kocVakit(${m})">${m} dk</div>`).join("")}</div>`);
  } else if (k === "dolu") {
    const used = new Set(sess.blocks.flatMap(b => b.items.map(it => exerciseKey(it.name))));
    const alts = (h.ex.alts || []).filter(n => !used.has(exerciseKey(n)));
    const next = sess.blocks.some((b, i) => i !== h.bIdx && blockLeft(b));
    kocCevapYaz(satir(alts.length ? `${h.ex.name} yerine:` : "Bu hareket için hazır alternatif kalmadı.")
      + alts.map(n => `<button class="btn btn-ghost" style="margin-bottom:6px;justify-content:flex-start;" onclick="kocDegistir('${encodeURIComponent(n).replace(/'/g, "%27")}')">${escapeHtml(n)}</button>`).join("")
      + (next ? `<button class="btn btn-purple" onclick="kocSonraya()">⏩ Bunu sonraya bırak, sıradakine geç</button>` : ""));
  }
}

export function kocVakit(dk) {
  const sess = getSession();
  if (!sess) return;
  sess.hedefDk = elapsedMin(sess) + dk;
  kocKisalt();
  kocHizli("kalan");
}

// Süre/ağrı uyarlaması programı `sess.full` üzerinden yeniden kurar; seçim orada da tutulur.
export function adiDegistir(sess, id, blockId, name) {
  [sess.blocks, sess.full || []].forEach(list => list.filter(b => b.id === blockId).forEach(b => b.items.forEach(it => {
    if (it.id !== id) return;
    if (it.name !== name) it.setsNote = "";
    it.name = name;
    delete it.uyarlandi;
    if (!it.alts.includes(name)) it.alts.push(name);
  })));
}

export function kocDegistir(encoded) {
  const sess = getSession();
  const h = sess && getHedef(sess);
  if (!h) return;
  const name = decodeURIComponent(encoded);
  const { ex, block, bIdx } = h;
  if (!itemTouched(ex)) adiDegistir(sess, ex.id, block.id, name);
  else {
    // Yapılan setler eski harekette kalır, kalanlar yeni harekete geçer.
    const left = ex.sets.filter(s => !s.done).length;
    ex.sets = ex.sets.filter(s => s.done);
    const altId = "alt_" + Date.now();
    sess.blocks.splice(bIdx + 1, 0, {
      id: altId, type: "single", label: "", rest: block.rest,
      items: [{ id: ex.id, code: "", name, repsTarget: ex.repsTarget, setsTarget: left, setsNote: `${ex.name} yerine`, alts: [...ex.alts], uyarlandi: true, sets: Array.from({ length: left }, () => ({ kg: "", reps: "", done: false })) }]
    });
    if (block.items.length === 1) sess.sonSet = { bid: altId, i: -1, s: 0 };
  }
  kaydet();
  closeKoc();
  tepki = { text: `Tamam, ${name}. ${getFormCue(name)}`, ts: Date.now() };
  kocTick();
}

export function kocSonraya() {
  const sess = getSession();
  const h = sess && getHedef(sess);
  if (!h) return;
  const next = sess.blocks.findIndex((b, i) => i > h.bIdx && blockLeft(b));
  const other = next >= 0 ? next : sess.blocks.findIndex((b, i) => i !== h.bIdx && blockLeft(b));
  if (other < 0) return;
  const afterId = sess.blocks[other].id;
  [sess.blocks, sess.full || []].forEach(list => {
    const from = list.findIndex(b => b.id === h.block.id);
    if (from < 0 || !list.some(b => b.id === afterId)) return;
    const [moved] = list.splice(from, 1);
    list.splice(list.findIndex(b => b.id === afterId) + 1, 0, moved);
  });
  sess.sonSet = { ...(sess.sonSet || {}), bid: afterId, i: -1 };
  kaydet();
  closeKoc();
  tepki = { text: `Olur, ${h.ex.name} sonraya kaldı.`, ts: Date.now() };
  kocTick();
}

// Kısa ve net sorular yapay zekâya gitmeden cevaplanır.
const KISAYOL = [
  [/^(kaç|ne kadar) (kg|kilo)( (yapayım|kaldırayım|alayım|takayım|koyayım))?$|^ağırlık ne( olsun)?$/, "kg"],
  [/^(makine|alet|sehpa|istasyon|kablo)?\s*dolu$/, "dolu"],
  [/^(kaç set|ne kadar|kaç dakika|ne) kaldı$/, "kalan"],
  [/^(vaktim|zamanım) (az|yok|kısıtlı)$/, "vakit"],
  [/^form( ipucu)?$|^nasıl yap(ı|a)(lır|yım|cağım)$/, "form"]
];

export function kocSor() {
  const inp = document.getElementById("kocInput");
  const text = (inp?.value || "").trim();
  if (!text) return;
  inp.value = "";
  inp.blur();
  const key = text.toLocaleLowerCase("tr-TR").replace(/[?!.]+$/, "").trim();
  const kural = KISAYOL.find(([re]) => re.test(key));
  if (kural) { kocHizli(kural[1]); return; }
  hooks.ask(text);
}

// ----- Yapay zekâya giden canlı durum -----
export function canliOzet() {
  const sess = getSession();
  if (!sess) return "";
  const h = getHedef(sess);
  const rows = sess.blocks.flatMap(b => b.items.map(it => {
    const done = it.sets.filter(s => s.done).map(s => `${s.kg || "?"}kg×${s.reps || "?"}${s.his ? ` (${s.his})` : ""}`).join(", ");
    const last = getExerciseLogs(it.name)[0];
    return `- ${it.name}${b.type === "superset" ? " [süperset]" : ""}: ${it.sets.length}×${it.repsTarget}, yapılan: ${done || "yok"}${last ? `, geçen sefer: ${last.sets.map(s => `${s.kg || "-"}×${s.reps || "-"}`).join(", ")}` : ""}`;
  }));
  const pain = (sess.adapt?.pain || []).map(x => PAIN_AREAS[x]);
  const bugun = todayISO();
  const dunD = new Date(`${bugun}T12:00:00`);
  dunD.setDate(dunD.getDate() - 1);
  const dun = `${dunD.getFullYear()}-${String(dunD.getMonth() + 1).padStart(2, "0")}-${String(dunD.getDate()).padStart(2, "0")}`;
  const gecmis = (state.spor?.history || []).filter(x => x && !x.deleted).slice(0, 5).map(x => {
    const gun = x.date === bugun ? "BUGÜN" : (x.date === dun ? "DÜN" : x.date);
    const har = (x.blocks || []).flatMap(b => b.items || []).map(it => {
      const s = (it.sets || []).filter(z => z.done || z.kg || z.reps).map(z => `${z.kg || 0}×${z.reps || 0}${z.his ? `(${z.his})` : ""}`).join(",");
      return s ? `${it.name}(${s})` : "";
    }).filter(Boolean).slice(0, 6).join(" | ");
    return `- ${gun} (${x.date}) ${x.title || x.type || "Antrenman"}${x.durationMin ? ` ${x.durationMin}dk` : ""}${x.volumeKg ? ` ${x.volumeKg}kg` : ""}${har ? `: ${har}` : ""}`;
  });
  return [
    `ŞU AN SALONDA (${bugun}): ${sess.title}. ${elapsedMin(sess)} dk geçti, kalan iş ~${leftMin(sess)} dk, hedef ${limitMin(sess)} dk.`,
    h ? `SIRADAKİ: ${h.ex.name}, ${planText(sess, h)} (uygulamanın önerisi; değiştireceksen nedenini söyle).` : "Tüm setler bitti.",
    pain.length ? `AĞRI BİLDİRDİ: ${pain.join(", ")}.` : "",
    `BUGÜNKÜ SETLER:\n${rows.join("\n")}`,
    gecmis.length ? `SON ANTRENMAN GEÇMİŞİ (dün ve önceki günler):\n${gecmis.join("\n")}` : ""
  ].filter(Boolean).join("\n");
}

// Antrenman sonu: gelecek sefere ne yapılacağı. Kayıt geçmişe eklendikten sonra çağrılır.
export function kapanisNotlari(sess) {
  const out = [];
  const done = doneSets(sess);
  const zor = done.filter(s => s.his === "zor").length;
  const ups = sess.hafif ? [] : sess.blocks.flatMap(b => b.items).map(it => ({ it, o: getOverloadSuggestion(it, isSore(sess)) })).filter(x => x.o);
  const up = ups.filter(x => x.o.inc > 0).slice(0, 3);
  if (up.length) out.push(`Gelecek sefer artır: ${up.map(x => `${x.it.name} ${x.o.nextKg} kg`).join(", ")}.`);
  const down = ups.filter(x => x.o.inc < 0).slice(0, 2);
  if (down.length) out.push(`Biraz düşür: ${down.map(x => `${x.it.name} ${x.o.nextKg} kg`).join(", ")}.`);
  if (done.length >= 6 && zor / done.length >= 0.6) out.push(`Setlerin çoğu zor geçti. Gelecek sefer ${rirText()}.`);
  const left = sess.blocks.flatMap(b => b.items).filter(it => !(it.sets || []).some(s => s.done || num(s.reps))).map(it => it.name);
  if (left.length) out.push(`Bugün kalanlar: ${left.slice(0, 3).join(", ")}.`);
  const ph = getPhase();
  if (ph) out.push(`${PHASES[ph.kind].label}, ${ph.week}. hafta.`);
  return out;
}
