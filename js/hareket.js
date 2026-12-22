// ================= GEBELİKTE HAREKET: GÜNE GÖRE PROGRAM VE ADIM ADIM EKRAN =================
// Kurallar NHS ve POGP gebelik egzersizi önerilerine dayanır: sırtüstü uzun yatış, nefes tutma, karın sıkıştırma
// ve ağır kaldırma yok; ağrıda dur. Yeni hareket eklerken bu sınırların dışına çıkma.
import { state, todayISO, getStartOfWeekISO, escapeHtml } from "./state.js?v=8.34.1";
import { getPregnancyProgress } from "./gebelik.js?v=8.34.1";
import { ensureCoach } from "./antrenor.js?v=8.34.1";
import { soyle } from "./koc.js?v=8.34.1";

export const HAFTA_DK = 150;
const HAFTA_GUC = 2;
const SEZARYEN_HAZIRLIK_HAFTA = 30;
const GECIS_SN = 8;              // iki hareket arası hazırlanma
const UYUMUS_MS = 5000;          // telefon kilitliyken biten sayaç adımları peş peşe atlamasın

let hooks = { save() {}, saveLocal() {}, render() {}, chime() {} };
export function registerHareketHooks(h) { hooks = { ...hooks, ...h }; }

// iyi: hangi şikâyette öne alınır, kac: hangi şikâyette programa girmez, iki: sağ ve sol ayrı
const HAVUZ = [
  { id: "nefes46", grup: "nefes", sec: 60, name: "4-6 Diyafram Nefesi", tip: "4 sn burundan kaburgalara nefes al, 6 sn dudaklardan yavaşça ver. Nefesini tutma." },
  { id: "kedi", grup: "esneme", sec: 60, iyi: ["bel"], name: "Kedi - Deve", tip: "Dört ayak üzerinde nefes verirken sırtını yuvarla, alırken düz konuma dön. Belini aşağı çökertme." },
  { id: "pelvik_egim", grup: "esneme", sec: 60, iyi: ["bel", "kalca"], name: "Duvarda Pelvik Eğim", tip: "Sırtın duvarda, dizler hafif bükük. Nefes verirken belini duvara yaklaştır, alırken bırak." },
  { id: "cocuk", grup: "esneme", sec: 60, iyi: ["bel"], kac: ["kalca"], name: "Dizler Açık Çocuk Pozu", tip: "Karnına yer açmak için dizlerini arala, kollarını öne uzat. Göğsünün altına yastık koyabilirsin." },
  { id: "gogus_ac", grup: "esneme", sec: 45, iyi: ["bel"], name: "Göğüs ve Omuz Açma", tip: "Dik otur, ellerini arkada birleştir, omuzlarını nazikçe geriye aç." },
  { id: "yan_govde", grup: "esneme", sec: 60, iki: true, iyi: ["bel"], name: "Oturarak Yan Esneme", tip: "Bir kolunu başının üstünden yana uzat, iki kalçan da yerde kalsın." },
  { id: "boyun", grup: "esneme", sec: 45, iyi: ["yorgun"], name: "Boyun ve Omuz Gevşetme", tip: "Yavaş yarım dairelerle boynunu gevşet, omuzlarını kulaklarından uzaklaştır." },
  { id: "ayak_bilegi", grup: "esneme", sec: 60, iyi: ["odem"], name: "Ayak Bileği Pompalama", tip: "Otururken ayaklarını tempolu yukarı aşağı oynat, sonra iki yöne daire çiz." },
  { id: "baldir", grup: "esneme", sec: 60, iki: true, iyi: ["odem"], name: "Duvarda Baldır Esnetme", tip: "Ellerin duvarda, arka topuğun yerde. Hafif gerilme yeterli." },
  { id: "yan_dinlen", grup: "esneme", sec: 90, iyi: ["odem", "yorgun", "kalca"], name: "Yan Yatarak Dinlenme", tip: "Sol yanına yat, dizlerinin ve karnının altına yastık koy, ayak bileklerini hafif yükselt." },
  { id: "duvar_sinav", grup: "guc", sec: 45, name: "Duvar Şınavı", tip: "Eller omuz hizasında duvarda. 8-12 tekrar, iterken nefes ver." },
  { id: "kalk_otur", grup: "guc", sec: 45, kac: ["kalca"], name: "Sandalyeden Kalk - Otur", tip: "Ayaklar kalça genişliğinde. Kalkarken nefes ver, yavaş otur. 8-10 tekrar." },
  { id: "lastik_cekis", grup: "guc", sec: 45, iyi: ["bel"], name: "Lastikle Oturarak Çekiş", tip: "Lastik ayaklarında ya da kapıda. Dirseklerini geriye çek, kürek kemiklerini yaklaştır. 10-12 tekrar." },
  { id: "topuk", grup: "guc", sec: 45, iyi: ["odem"], name: "Destekli Topuk Yükseltme", tip: "Bir elin duvarda, topuklarını yavaşça kaldırıp indir. 10-15 tekrar." },
  { id: "istiridye", grup: "guc", sec: 60, iki: true, kac: ["kalca"], name: "Yan Yatış İstiridye", tip: "Yan yat, topuklar bitişik, üst dizini yavaşça aç kapat. Her yan 8-10 tekrar." },
  { id: "kol_uzat", grup: "guc", sec: 60, iki: true, iyi: ["bel"], name: "Dört Ayakta Kol Uzatma", tip: "Sırtın düz, tek kolunu öne uzat, 3 sn tut. Karnını nefes verirken nazikçe topla." },
  { id: "kegel_uzun", grup: "taban", sec: 90, name: "Uzun Pelvik Taban", tip: "5 sn nazikçe yukarı topla, 5 sn tamamen bırak. Kolay gelirse 10 saniyeye çık. Nefesini tutma." },
  { id: "kegel_kisa", grup: "taban", sec: 45, name: "Kısa Pelvik Taban", tip: "1 sn topla, 1 sn tamamen bırak, 10 kez. Bırakmak toplamak kadar önemli." },
  { id: "yandan_kalk", grup: "sezaryen", sec: 60, name: "Yana Dönerek Kalkma", tip: "Yatarken dizlerini bük, tek parça yana dön, ayaklarını sarkıtıp kolunla itilerek otur. Ameliyat sonrası da böyle kalkacaksın." },
  { id: "destekli_oksur", grup: "sezaryen", sec: 45, name: "Yastık Destekli Öksürme", tip: "Yastığı karnına nazikçe koy, nefes al, hafifçe öksür. Ameliyat sonrası dikişini böyle koruyacaksın." },
  { id: "gevse", grup: "bitis", sec: 60, iyi: ["yorgun"], name: "Çene ve Omuz Gevşetme", tip: "Gözlerin kapalı, her nefes verişte çeneni, omuzlarını ve ellerini bırak." }
];
const bul = (id) => HAVUZ.find(x => x.id === id);

const HAZIR = [
  { id: "bel_sirt", icon: "💆‍♀️", type: "Esneme", title: "Bel ve sırt", ids: ["nefes46", "kedi", "pelvik_egim", "cocuk", "yan_govde", "gogus_ac", "gevse"] },
  { id: "bacak_dolasim", icon: "🦵", type: "Esneme", title: "Bacak ve şişlik", ids: ["ayak_bilegi", "baldir", "topuk", "ayak_bilegi", "yan_dinlen"] },
  { id: "nefes_kegel", icon: "🫁", type: "Nefes", title: "Nefes ve pelvik taban", ids: ["nefes46", "kegel_uzun", "kegel_kisa", "gevse"] }
];

const HALLER = [["iyi", "😄 İyiyim"], ["yorgun", "😴 Yorgun"], ["bel", "💆‍♀️ Bel / sırt"], ["kalca", "🦴 Kalça / kasık"], ["odem", "💧 Şişlik"]];
const DUR = "Kanama, su gelmesi, düzenli kasılma, göğüs ağrısı, baş dönmesi, şiddetli baş ağrısı veya görme bozukluğu, yüzde ani şişme, tek baldırda ağrı, bebek hareketlerinde azalma";

// ----- Bugünkü durum -----
export function getHal() {
  const hal = state.spor.coach?.hal;
  if (hal?.d === todayISO()) return { tags: hal.t || [], alarm: !!hal.alarm, secildi: true };
  // Gebelik sayfasında bugün işaretlenen belirtiler tekrar sorulmaz.
  const tags = state.shared?.pregnancy?.symptoms?.[todayISO()]?.tags;
  const ortak = (Array.isArray(tags) ? tags : []).filter(t => ["bel", "odem", "yorgun"].includes(t));
  return { tags: ortak, alarm: false, secildi: ortak.length > 0 };
}

function halYaz(tags, alarm) {
  ensureCoach().hal = { d: todayISO(), t: tags, alarm };
  hooks.save();
}
export function halSec(tag) {
  const { tags, alarm } = getHal();
  if (tags.includes(tag)) halYaz(tags.filter(t => t !== tag), alarm);
  else halYaz(tag === "iyi" ? ["iyi"] : [...tags.filter(t => t !== "iyi"), tag], alarm);
}
export function halAlarm(on) { halYaz(getHal().tags, !!on); }
export function hareketSure(dk) { ensureCoach().hareketDk = dk; hooks.save(); }
export function hareketOnay() {
  const c = ensureCoach();
  c.hareketOnay = c.hareketOnay ? "" : todayISO();
  hooks.save();
}

// ----- Hafta -----
const gunEkle = (iso, n) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const VARSAYILAN_DK = { Pilates: 30, Yuruyus: 30, Esneme: 10, Nefes: 5 };

export function getHareketHafta(geri = 0) {
  const start = gunEkle(getStartOfWeekISO(), -7 * geri), son = gunEkle(start, 6);
  const kayit = state.spor.history.filter(h => h.date >= start && h.date <= son);
  const gunSay = (l) => new Set(l.map(h => h.date)).size;
  return {
    dk: kayit.reduce((t, h) => t + (Number(h.durationMin) || VARSAYILAN_DK[h.type] || 20), 0),
    gun: gunSay(kayit),
    yuruyus: kayit.filter(h => h.type === "Yuruyus").length,
    guc: gunSay(kayit.filter(h => h.guc)),
    taban: gunSay(kayit.filter(h => h.taban || h.type === "Nefes"))
  };
}

// ----- Günün programı -----
function sonYapilis(id) {
  const i = state.spor.history.findIndex(h => h.adimlar?.includes(id));
  return i < 0 ? 999 : i;
}

export function getHareketProgrami() {
  const { tags, alarm } = getHal();
  const p = getPregnancyProgress();
  const onay = !!state.spor.coach?.hareketOnay;
  if (alarm) return { alarm: true, adimlar: [], dk: 0, neden: "", hafta: p };
  // Planlanan doğum günü geldiyse eski program sürmez; ameliyat sonrası hareketi doktor açar.
  if (p.remainingDays <= 0) {
    const adimlar = ["nefes46", "ayak_bilegi", "boyun", "gevse"].map(bul);
    return { adimlar, dk: dakika(adimlar), dogum: true, baslik: "Nefes ve dolaşım", neden: "Planlanan doğum günü geldi. Doktorun izin verene kadar yalnız nefes ve hafif hareket var.", hafta: p };
  }
  const yorgun = tags.includes("yorgun");
  const secilenDk = state.spor.coach?.hareketDk || 15;
  const butce = (yorgun ? Math.min(10, secilenDk) : secilenDk) * 60;
  const hafta = getHareketHafta();
  const yakinGuc = state.spor.history.some(h => h.guc && h.date >= gunEkle(todayISO(), -1));
  const gucGunu = onay && !yorgun && hafta.guc < HAFTA_GUC && !yakinGuc;

  const uygun = HAVUZ.filter(x => !(x.kac || []).some(t => tags.includes(t)));
  // Önce şikâyete iyi gelen, sonra en uzun süredir yapılmayan.
  const sirala = (grup) => uygun.filter(x => x.grup === grup).sort((a, b) => iyilik(b, tags) - iyilik(a, tags) || sonYapilis(b.id) - sonYapilis(a.id));
  const nefes = [bul("nefes46")], taban = [bul("kegel_uzun")], bitis = [bul("gevse")];
  const sezaryen = p.birthType === "sezaryen" && p.weeks >= SEZARYEN_HAZIRLIK_HAFTA ? sirala("sezaryen").slice(0, 1) : [];
  let kalan = butce - toplam([...nefes, ...taban, ...bitis, ...sezaryen]);
  const esneme = [], guc = [];
  // Güç günü az hareket, iki tur: kısa sürede çok hareket değiştirmek yorar.
  const gucSec = gucGunu ? sirala("guc").slice(0, 4) : [];
  const esnemeHavuz = sirala("esneme").slice(0, gucGunu ? 4 : 10), gucHavuz = [...gucSec, ...gucSec];
  while (esnemeHavuz.length || gucHavuz.length) {
    const gucSirasi = gucHavuz.length && (guc.length < esneme.length || !esnemeHavuz.length);
    const x = (gucSirasi ? gucHavuz : esnemeHavuz).shift();
    if (sure(x) > kalan) break;
    (gucSirasi ? guc : esneme).push(x);
    kalan -= sure(x);
  }
  if (kalan >= sure(bul("kegel_kisa"))) taban.push(bul("kegel_kisa"));

  const adimlar = [...nefes, ...esneme, ...guc, ...taban, ...sezaryen, ...bitis];
  const parca = [];
  if (yorgun) parca.push("Yorgunsun, kısa ve sakin tuttum.");
  if (tags.includes("bel")) parca.push("Bel ve sırtı rahatlatan hareketler önde.");
  if (tags.includes("kalca")) parca.push("Bacak açan ve yük bindiren hareketleri çıkardım.");
  if (tags.includes("odem")) parca.push("Şişlik için dolaşım hareketleri önde.");
  if (guc.length) parca.push("Bugün hafif güç günü.");
  if (sezaryen.length) parca.push("Sezaryene hazırlık da var.");
  return {
    adimlar, dk: dakika(adimlar), guc: guc.length > 0, hafta: p,
    baslik: guc.length ? "Hafif güç ve esneme" : (tags.includes("bel") || tags.includes("kalca") ? "Rahatlatma" : (tags.includes("odem") ? "Dolaşım" : "Esneme ve nefes")),
    neden: parca.join(" ") || "Dengeli, sakin bir gün."
  };
}
const iyilik = (x, tags) => (x.iyi || []).filter(t => tags.includes(t)).length;
const sure = (x) => x.sec + GECIS_SN;
const toplam = (l) => l.reduce((t, x) => t + sure(x), 0);
const dakika = (l) => Math.max(1, Math.round(toplam(l) / 60));

// ----- Adım adım ekran -----
const getSeans = () => (state.spor.activeSession?.isPregnancyRoutine ? state.spor.activeSession : null);

function seansAc(baslik, type, adimlar, ek = {}) {
  state.spor.activeSession = {
    id: Date.now(), date: todayISO(), startedAt: Date.now(), type, title: baslik, isPregnancyRoutine: true, blocks: [],
    steps: adimlar.map(({ id, name, tip, sec, iki, grup }) => ({ id, name, tip, sec, iki: !!iki, grup, done: false })),
    idx: 0, faz: "yap", kalan: adimlar[0].sec, endAt: 0, ...ek
  };
}
export function programSeansi() {
  const p = getHareketProgrami();
  if (!p.adimlar.length) return false;
  seansAc(`🌸 ${p.baslik}`, p.dogum ? "Nefes" : "Esneme", p.adimlar);
  return true;
}
export function hazirSeans(id) {
  const r = HAZIR.find(x => x.id === id);
  const tags = getHal().tags;
  const adimlar = (r?.ids || []).map(bul).filter(x => !(x.kac || []).some(t => tags.includes(t)) && (x.grup !== "guc" || state.spor.coach?.hareketOnay));
  if (!adimlar.length) return false;
  seansAc(`${r.icon} ${r.title}`, r.type, adimlar);
  return true;
}

function kalanSn(s) { return s.endAt ? Math.max(0, Math.ceil((s.endAt - Date.now()) / 1000)) : s.kalan; }
function kaydetCiz() { hooks.saveLocal(); hooks.render(); }

export function hareketOynat() {
  const s = getSeans();
  if (!s || !s.steps[s.idx]) return;
  if (s.endAt) { s.kalan = kalanSn(s); s.endAt = 0; }
  else {
    hooks.chime(true); // iPhone sesi ancak dokunuşla açar
    if (s.faz === "yap" && s.kalan === s.steps[s.idx].sec) soyle(`${s.steps[s.idx].name}. ${s.steps[s.idx].tip}`);
    s.endAt = Date.now() + s.kalan * 1000;
  }
  kaydetCiz();
}

export function hareketSes() {
  const c = ensureCoach();
  c.ses = !c.ses;
  if (!c.ses) window.speechSynthesis?.cancel();
  hooks.save();
}

function git(s, idx, oynat) {
  s.idx = idx;
  s.yanDendi = false;
  const st = s.steps[idx];
  s.faz = oynat && st ? "hazir" : "yap";
  s.kalan = s.faz === "hazir" ? GECIS_SN : (st?.sec || 0);
  s.endAt = oynat && st ? Date.now() + s.kalan * 1000 : 0;
  if (!st) soyle("Bitti, eline sağlık.");
  else if (oynat) soyle(`Sırada ${st.name}. ${st.tip}`);
}
export function hareketGec(yapildi) {
  const s = getSeans();
  if (!s?.steps[s.idx]) return;
  s.steps[s.idx].done = !!yapildi;
  git(s, s.idx + 1, !!s.endAt);
  kaydetCiz();
}
export function hareketGeri() {
  const s = getSeans();
  if (!s || !s.idx) return;
  git(s, s.idx - 1, false);
  s.steps[s.idx].done = false;
  kaydetCiz();
}

function tik() {
  const s = getSeans();
  if (!s?.endAt || document.hidden) return;
  const st = s.steps[s.idx];
  const kalan = kalanSn(s);
  if (kalan > 0) {
    if (st.iki && s.faz === "yap" && !s.yanDendi && kalan <= st.sec / 2) {
      s.yanDendi = true;
      hooks.chime();
      soyle("Şimdi diğer taraf.");
      hooks.render();
    }
    const el = document.getElementById("hareketSaat");
    if (el) el.textContent = kalan;
    return;
  }
  const uyumus = Date.now() - s.endAt > UYUMUS_MS;
  hooks.chime();
  if (s.faz === "hazir") {
    s.faz = "yap";
    s.kalan = st.sec;
    s.endAt = uyumus ? 0 : Date.now() + st.sec * 1000;
  } else {
    st.done = true;
    git(s, s.idx + 1, !uyumus);
  }
  kaydetCiz();
}
setInterval(tik, 500);

// Bitince geçmişe yazılacak kayıt; hiç hareket yapılmadıysa null.
export function seansKaydi() {
  const s = getSeans();
  const yapilan = (s?.steps || []).filter(x => x.done);
  if (!yapilan.length) return null;
  return {
    id: s.id, date: s.date, type: s.type, title: `${s.title} (${yapilan.length}/${s.steps.length} hareket)`,
    durationMin: dakika(yapilan), pregnancySafe: true, blocks: [], adimlar: yapilan.map(x => x.id).filter(Boolean),
    ...(yapilan.some(x => x.grup === "guc") ? { guc: true } : {}), ...(yapilan.some(x => x.grup === "taban") ? { taban: true } : {})
  };
}

export function renderHareketSeans(s) {
  // Eski sürümden açık kalan rutin de bu ekranda sürsün.
  if (s.idx === undefined) { const i = s.steps.findIndex(x => !x.done); git(s, i < 0 ? s.steps.length : i, false); }
  const st = s.steps[s.idx];
  const biten = s.steps.filter(x => x.done).length;
  const ses = !!state.spor.coach?.ses;
  const ust = `
    <div class="card" style="border-color:rgba(244,114,182,0.45);">
      <div class="row">
        <div><div style="font-weight:800;font-size:16px;">${escapeHtml(s.title)}</div><div class="muted" style="font-size:12px;">${biten}/${s.steps.length} hareket</div></div>
        <div style="display:flex;gap:6px;">
          <button class="btn btn-xs btn-ghost" onclick="hareketSes()" aria-label="Sesli anlatım">${ses ? "🔊" : "🔇"}</button>
          <button class="btn btn-xs btn-rose" onclick="cancelWorkoutSession()">İptal</button>
        </div>
      </div>
      <div class="progress-track" style="margin-top:8px;"><div class="progress-fill" style="width:${Math.round(s.idx / s.steps.length * 100)}%;background:linear-gradient(90deg,#f472b6,#10b981);"></div></div>
      <div class="muted" style="font-size:12px;margin-top:6px;">${s.steps[s.idx + 1] ? `Sonra: ${escapeHtml(s.steps.slice(s.idx + 1, s.idx + 3).map(x => x.name).join(", "))}` : "Son hareket"}</div>
    </div>`;
  if (!st) {
    return `${ust}
    <div class="card" style="text-align:center;padding:24px 16px;">
      <div style="font-size:34px;">🌸</div>
      <div style="font-weight:800;font-size:18px;margin:6px 0 14px;">${biten ? "Bitti, eline sağlık" : "Tüm hareketleri geçtin"}</div>
      <button class="btn btn-green odak-bitti" onclick="finishPregnancyRoutine()">${biten ? "Kaydet" : "Kapat"}</button>
    </div>`;
  }
  const hazir = s.faz === "hazir";
  return `${ust}
    <div class="card" style="text-align:center;">
      <div class="muted" style="font-size:12px;">${hazir ? "Hazırlan" : (st.iki ? (s.yanDendi ? "Şimdi diğer taraf" : "Önce bir taraf") : `${s.idx + 1}. hareket`)}</div>
      <div style="font-weight:800;font-size:20px;margin-top:4px;">${escapeHtml(st.name)}</div>
      <div id="hareketSaat" class="hareket-saat ${hazir ? "hazir" : ""}">${kalanSn(s)}</div>
      <div style="font-size:14.5px;line-height:1.5;margin-bottom:14px;">${escapeHtml(st.tip)}</div>
      <button class="btn btn-purple odak-bitti" style="margin-top:0;" onclick="hareketOynat()">${s.endAt ? "⏸ Duraklat" : "▶ Başlat"}</button>
      <div class="row" style="gap:6px;margin-top:8px;">
        <button class="btn btn-sm btn-ghost" ${s.idx ? "" : "disabled"} onclick="hareketGeri()">‹ Geri</button>
        <button class="btn btn-sm btn-ghost" onclick="hareketGec(true)">✓ Yaptım</button>
        <button class="btn btn-sm btn-ghost" onclick="hareketGec(false)">Atla ›</button>
      </div>
    </div>
    <div class="muted" style="font-size:12px;text-align:center;margin:0 10px 12px;">Ağrı, baş dönmesi veya kasılma olursa dur ve yan yat.</div>
    <button class="btn btn-sm btn-ghost" style="margin-bottom:16px;" onclick="finishPregnancyRoutine()">Burada bitir ve kaydet</button>`;
}

export function renderHareketOzet() {
  const hal = getHal();
  const p = getHareketProgrami();
  const h = getHareketHafta(), once = getHareketHafta(1);
  const bugun = state.spor.history.filter(x => x.date === todayISO());
  const onay = !!state.spor.coach?.hareketOnay;
  const dk = state.spor.coach?.hareketDk || 15;
  const pct = Math.min(100, Math.round(h.dk / HAFTA_DK * 100));
  const durKart = `
    <details class="card" ${hal.alarm ? "open" : ""}>
      <summary style="cursor:pointer;font-weight:700;">⚠️ Ne zaman durmalıyım?</summary>
      <div style="font-size:13px;line-height:1.55;margin-top:8px;">${DUR}. Bunlardan biri varsa hareketi bırak ve doktorunu ara.</div>
      ${hal.alarm ? "" : `<button class="btn btn-sm btn-rose" style="margin-top:10px;" onclick="halAlarm(true)">Bunlardan biri var</button>`}
    </details>`;
  if (p.alarm) {
    return `
    <div class="card" style="border-color:rgba(244,63,94,0.6);background:rgba(244,63,94,0.1);">
      <div style="font-weight:800;font-size:17px;">Bugün hareket yok</div>
      <div style="font-size:14px;line-height:1.5;margin:6px 0 12px;">Şimdi doktorunu ya da hastaneni ara. Kendini çok kötü hissediyorsan 112'yi ara.</div>
      <button class="btn btn-sm btn-ghost" onclick="halAlarm(false)">Doktorumla konuştum veya yanlış bastım</button>
    </div>${durKart}`;
  }
  return `
    <div class="card" style="border-color:rgba(244,114,182,0.32);">
      <div class="row"><div style="font-weight:700;">Bugün nasılsın?</div><span class="badge rose">🤰 ${p.hafta.weeks}. hafta</span></div>
      <div class="chip-wrap" style="margin-top:8px;">${HALLER.map(([k, l]) => `<div class="chip ${hal.tags.includes(k) ? "active" : ""}" onclick="halSec('${k}')">${l}</div>`).join("")}</div>
    </div>

    <div class="card" style="border-color:rgba(139,92,246,0.45);">
      <span class="badge ${bugun.length ? "green" : "purple"}">${bugun.length ? "✓ Bugün hareket ettin" : "Bugünün hareketi"}</span>
      <div style="font-weight:800;font-size:17px;margin-top:6px;">${escapeHtml(p.baslik)} <span class="muted" style="font-size:12px;font-weight:500;">~${p.dk} dk</span></div>
      <div class="muted" style="font-size:12.5px;margin-top:2px;">${escapeHtml(p.neden)}</div>
      ${p.dogum ? "" : `<div class="chip-wrap" style="margin:10px 0 4px;">${[10, 15, 20].map(m => `<div class="chip ${dk === m ? "active" : ""}" onclick="hareketSure(${m})">${m} dk</div>`).join("")}</div>`}
      <details style="margin-top:6px;">
        <summary class="muted" style="cursor:pointer;font-size:12px;">${p.adimlar.length} hareketi gör</summary>
        ${p.adimlar.map(x => `<div class="list-item" style="font-size:13px;"><span>${escapeHtml(x.name)}</span><span class="muted">${x.sec} sn</span></div>`).join("")}
      </details>
      <button class="btn btn-purple" style="padding:14px;font-size:15px;margin-top:10px;" onclick="startPregnancyRoutine('gun')">▶ ${bugun.length ? "Bir daha yap" : "Başla"}</button>
      ${onay || p.dogum ? "" : `
      <div class="section-box" style="margin-top:10px;font-size:12.5px;line-height:1.5;">Hafif güç hareketleri (duvar şınavı, lastik, kalk-otur) kapalı. Doktorun uygun gördüyse aç.
        <button class="btn btn-xs btn-ghost" style="margin-top:6px;" onclick="hareketOnay()">Doktorum uygun gördü</button></div>`}
    </div>

    <div class="card">
      <div class="row"><div style="font-weight:700;">Bu hafta</div><span class="muted" style="font-size:12px;">Geçen hafta ${once.dk} dk</span></div>
      <div style="font-size:14px;margin-top:4px;"><b>${h.dk}</b> / ${HAFTA_DK} dk • ${h.gun} gün</div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg,#f472b6,#a78bfa);"></div></div>
      <div class="list-item"><span>🫁 Pelvik taban</span><span>${h.taban} gün</span></div>
      ${onay ? `<div class="list-item"><span>💪 Hafif güç</span><span>${h.guc}/${HAFTA_GUC} <button class="btn btn-xs btn-ghost" style="width:auto;margin-left:6px;" onclick="hareketOnay()">Kapat</button></span></div>` : ""}
    </div>

    <div class="card">
      <div style="font-weight:700;margin-bottom:8px;">Başka ne yaptın?</div>
      <div class="muted" style="font-size:12px;margin-bottom:5px;">🚶‍♀️ Yürüyüş</div>
      <div class="row" style="gap:6px;margin-bottom:8px;">${[15, 30, 45].map(m => `<button class="btn btn-sm btn-cyan" onclick="quickLogPregnancyActivity('Yuruyus', ${m})">+ ${m} dk</button>`).join("")}</div>
      <button class="btn btn-sm btn-ghost" onclick="quickLogPregnancyActivity('Pilates', 30)">🧘‍♀️ Hamile pilatesi / yoga • 30 dk</button>
      <details style="margin-top:10px;">
        <summary class="muted" style="cursor:pointer;font-size:12px;">Hazır kısa rutinler</summary>
        ${HAZIR.map(r => `<div class="list-item"><span>${r.icon} ${r.title}</span><button class="btn btn-xs btn-ghost" style="width:auto;" onclick="startPregnancyRoutine('${r.id}')">Başla</button></div>`).join("")}
      </details>
    </div>
    ${durKart}`;
}

// Fzt. Dre'ye giden özet
export function hareketBaglami() {
  const hal = getHal(), p = getHareketProgrami(), h = getHareketHafta();
  const ad = Object.fromEntries(HALLER);
  return [
    `BUGÜNKÜ HALİ: ${hal.tags.map(t => ad[t] || t).join(", ") || "belirtmedi"}.`,
    hal.alarm ? "UYARI BELİRTİSİ İŞARETLEDİ: hareket önerme, hemen doktorunu aramasını söyle." : `UYGULAMANIN BUGÜNKÜ PROGRAMI (~${p.dk} dk): ${p.adimlar.map(x => x.name).join(", ")}.`,
    `GÜÇ HAREKETLERİ: ${state.spor.coach?.hareketOnay ? "doktoru uygun gördü, hafif olsun" : "doktor onayı işaretlenmedi, önerme"}.`,
    `HAFTA: ${h.dk}/${HAFTA_DK} dk, ${h.gun} gün, pelvik taban ${h.taban} gün, hafif güç ${h.guc} gün.`
  ].join("\n");
}
