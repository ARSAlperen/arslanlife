// Kişinin kendi yazdığı ruh halleri, bir ruh halinden diğerine geçiş ve durak durak keşif yolculuğu.
// Şarkı havuzu ve açılış listesi dinle.js içindedir; buradaki tanımları ruhTanim() ile okur.
import { state, saveLocal, escapeHtml } from "./state.js?v=8.31.0";
import { pushPersonalToCloud } from "./firebase.js?v=8.31.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.31.0";
import { showToast } from "./ui.js?v=8.31.0";
import { getProfileGoal } from "./beslenme.js?v=8.31.0";
import { zevkIstemi } from "./dj.js?v=8.31.0";
import { OZ_ISTEM, ozOku } from "./tanima.js?v=8.31.0";
import { RUH, GRUPLAR, ruhlar, ruhTanim, ruhSec, ruhSimdi, ruhUnut, simdiNe, bilinenler, iz, calBaslat, adaylar, enerjiOku, metin, satir, bekle, hataSozu } from "./dinle.js?v=8.31.0";
import { renderMuzik, sarkiAnahtar, sarkiDogrula, listeKuruluyor, listeAc } from "./muzik.js?v=8.31.0";

const kaydet = () => { saveLocal(); pushPersonalToCloud(); renderMuzik(); };
const aralik = (v) => { const a = enerjiOku(v?.[0]), b = enerjiOku(v?.[1]); return [Math.min(a, b), Math.max(a, b)]; };
const orta = (d) => (d.enerji[0] + d.enerji[1]) / 2;
const MOOD = ["Enerjik", "Odaklanma", "Sakin", "Antrenman", "Yolculuk", "Akşam"];

// ================= KENDİ RUH HALİN =================
// music.ruhOzel: [{ id, ikon, ad, soz, anladim, tarif, enerji, mood, grup?, dil?, akis?, son }]
export const ozelRuhlar = () => (Array.isArray(state.music.ruhOzel) ? state.music.ruhOzel : []);
export const ozelRuh = (k) => ozelRuhlar().find(x => x.id === k) || null;
export function ozelKullanildi(k) { const x = ozelRuh(k); if (x) x.son = Date.now(); }

let panel = "";        // "" | "yaz" | "duzen"
let yaz = { soz: "", taslak: null, id: "", busy: false, hata: "" };
export function ruhPanel(p) {
  panel = panel === p ? "" : p;
  yaz = { soz: "", taslak: null, id: "", busy: false, hata: "" };
  renderMuzik();
  if (panel === "yaz") document.getElementById("ruhSoz")?.focus();
}

function taslakOku(c, soz) {
  if (!c?.ad || !c?.tarif) return null;
  const akis = c.tur === "gecis" && c.bas?.tarif && c.son?.tarif ? { bas: metin(c.bas.tarif, 300), son: metin(c.son.tarif, 300), eb: orta({ enerji: aralik(c.bas.enerji) }), es: orta({ enerji: aralik(c.son.enerji) }) } : null;
  const uc = akis ? [...aralik(c.bas.enerji), ...aralik(c.son.enerji)] : [];
  return {
    ikon: metin(c.ikon, 4) || "🎧", ad: metin(c.ad, 28), soz, anladim: metin(c.anladim, 220), tarif: metin(c.tarif, 500),
    enerji: akis ? [Math.min(...uc), Math.max(...uc)] : aralik(c.enerji), mood: MOOD.includes(c.mood) ? c.mood : "Yolculuk",
    ...(GRUPLAR[c.grup] ? { grup: c.grup } : {}), ...(metin(c.dil, 80) ? { dil: metin(c.dil, 80) } : {}), ...(akis ? { akis } : {})
  };
}
export async function ruhAnla() {
  const soz = metin(document.getElementById("ruhSoz")?.value, 300);
  if (!soz || yaz.busy) return;
  if (!state.config.geminiKey) { yaz.hata = "Ayarlar'dan Gemini anahtarı eklenmeli."; renderMuzik(); return; }
  const onceki = yaz.taslak, istek = (yaz = { ...yaz, busy: true, hata: "" });
  renderMuzik();
  try {
    const an = simdiNe();
    const ham = await callGemini([{ text: `Sen DJ YK'sın. Dinleyici o anki ruh halini kendi sözleriyle yazıyor; sen onu müziğe çevirip kalıcı bir düğme yapacaksın.
${onceki ? `Önceki anladığın: ${JSON.stringify({ ad: onceki.ad, anladim: onceki.anladim, tarif: onceki.tarif })}
Dinleyicinin ilk sözü: "${onceki.soz}"
Dinleyicinin düzeltmesi: "${soz}". Yalnız düzeltileni değiştir, gerisini koru.` : `Dinleyicinin sözü: "${soz}"`}
Şu an: ${an.ad}, ${new Date().toLocaleString("tr-TR", { weekday: "long", hour: "2-digit", minute: "2-digit" })}.
${zevkIstemi()}
Nasıl düşüneceksin:
- Sözün arkasındaki ihtiyacı bul: nerede, ne yapıyor, müzikten ne bekliyor? "Sinir atma" boşalmak da yatışmak da olabilir; zevkine göre en olası olanı seç ve anladim'da hangisini seçtiğini söyle.
- Benzetme, mekan, film, mevsim, hava ve argo da ipucudur; kelimeyi şarkı adında arama, uyandırdığı sesi düşün.
- Söz bir halden başka bir hale varmayı anlatıyorsa ("uykuluyum, işe enerjik varayım") tur "gecis" olsun, bas ve son'u doldur. Yoksa tur "tek".
- tarif: başka bir DJ'in bu listeyi kurabileceği kadar somut yaz. Tempo (BPM), çalgılar, vokal, sahne ya da dönem, neyden kaçınılacağı. En çok 60 kelime.
- grup yalnız dinleyici açıkça tek bir tür istediyse: ${Object.keys(GRUPLAR).filter(x => x !== "Diğer").join(", ")}. Yoksa boş.
- dil yalnız söz bir dili gerektiriyorsa tek cümle, yoksa boş.
- enerji 1 (çok sakin) ile 5 (çok hareketli) arasında alt ve üst sınır.
${getProfileGoal().pregnant ? "- Dinleyici hamile: sert ve agresif müzik tarif etme.\n" : ""}- ad en çok 3 kelime, ikon tek emoji. anladim: "sen" diliyle en çok 25 kelime.
SADECE şu JSON'u dön: {"tur":"tek","ad":"","ikon":"","anladim":"","tarif":"","enerji":[2,4],"mood":"${MOOD.join("|")}","grup":"","dil":"","bas":{"tarif":"","enerji":[1,2]},"son":{"tarif":"","enerji":[4,5]}}` }], true, { maxOutputTokens: 1500, temperature: 0.6, quick: true });
    const t = taslakOku(extractJsonObject(ham), onceki?.soz || soz);
    if (!t) throw new Error("Cevabı okuyamadım, bir daha dene.");
    if (yaz !== istek) return; // bu arada panel kapandı
    yaz = { ...yaz, taslak: t, busy: false };
    const el = document.getElementById("ruhSoz");
    if (el) el.value = "";
  } catch (e) {
    if (yaz !== istek) return;
    yaz = { ...yaz, busy: false, hata: hataSozu(e, "Şu an anlayamadım, birazdan tekrar dene.") };
  }
  renderMuzik();
}
function ozelEkle(tanim, id = "") {
  const k = id || `oz${Date.now().toString(36)}`;
  if (id) ruhUnut(id, true); // tarif değişti, eski şarkılar uymaz
  const kayit = { ...tanim, id: k, son: Date.now() };
  state.music.ruhOzel = id ? ozelRuhlar().map(x => (x.id === id ? kayit : x)) : [kayit, ...ozelRuhlar()];
  return k;
}
// Yönetmen ve film kutusu: hazır tariften tek bir düğme kurar; her yenisi öncekinin yerine geçer, düğmeler birikmez.
export function ruhKur({ ikon, ad, tarif, enerji }) {
  const k = ozelEkle({ ikon: metin(ikon, 4) || "🎧", ad: metin(ad, 28), soz: metin(ad, 60), anladim: "", tarif: metin(tarif, 500), enerji: aralik(enerji), mood: "Yolculuk" }, ozelRuh("ozsahne") ? "ozsahne" : "");
  if (k !== "ozsahne") ozelRuh(k).id = "ozsahne";
  kaydet();
  ruhSec("ozsahne");
}
export function ruhOzelKaydet() {
  if (!yaz.taslak) return;
  const k = ozelEkle(yaz.taslak, ozelRuh(yaz.id) ? yaz.id : "");
  panel = "";
  yaz = { soz: "", taslak: null, id: "", busy: false, hata: "" };
  kaydet();
  ruhSec(k);
}
export function ruhOzelDuzelt(k) {
  const x = ozelRuh(k);
  if (!x) return;
  const { id: _i, son: _s, ...t } = x;
  panel = "yaz";
  yaz = { soz: "", taslak: t, id: k, busy: false, hata: "" };
  renderMuzik();
}
export function ruhOzelSil(k) {
  const x = ozelRuh(k), eski = ozelRuhlar();
  if (!x) return;
  state.music.ruhOzel = eski.filter(y => y.id !== k);
  const geri = ruhUnut(k);
  if (!ozelRuhlar().length) panel = "";
  kaydet();
  showToast(`${x.ikon} ${x.ad} silindi.`, { duration: 6000, undoLabel: "Geri Al", onUndo: () => {
    if (!ozelRuh(k)) state.music.ruhOzel = [...ozelRuhlar(), x];
    geri();
    kaydet();
  } });
}

// ================= GEÇİŞ =================
// Anahtar "gecis-{baş}-{son}". Havuz her şarkıya yolun neresinde duracağını (yer 0-100) yazar.
export const DK = [20, 30, 45, 60];
export const gecisAyar = () => {
  const g = state.music.gecis || {}, l = ruhlar().filter(k => !ozelRuh(k)?.akis), aksam = new Date().getHours() >= 17;
  const bas = l.includes(g.bas) ? g.bas : aksam ? "hareketli" : "sakin", son = l.includes(g.son) ? g.son : aksam ? "sakin" : "hareketli";
  return { bas, son: son === bas ? l.find(k => k !== bas) : son, dk: DK.includes(g.dk) ? g.dk : 45 };
};
export function gecisTanim(k) {
  const [on, bas, son] = String(k || "").split("-");
  if (on !== "gecis" || bas === son) return null;
  const a = RUH[bas] || ozelRuh(bas), b = RUH[son] || ozelRuh(son);
  if (!a || !b || a.akis || b.akis || !ruhlar().includes(bas) || !ruhlar().includes(son)) return null;
  return {
    ikon: "↗️", ad: `${a.ad} → ${b.ad}`, mood: b.mood, enerji: [Math.min(a.enerji[0], b.enerji[0]), Math.max(a.enerji[1], b.enerji[1])],
    tarif: `${a.ad} başlayıp fark ettirmeden ${b.ad} haline varan yol`, akis: { bas: `${a.ad}: ${a.tarif}`, son: `${b.ad}: ${b.tarif}`, eb: orta(a), es: orta(b) }
  };
}
const gecisAnahtar = () => { const g = gecisAyar(); return `gecis-${g.bas}-${g.son}`; };
export function gecisAc() { panel = ""; ruhSec(gecisAnahtar()); }
export function gecisAyarla(alan, v) {
  const g = gecisAyar();
  if (alan === "dk") g.dk = Number(v);
  else {
    // İki uç aynı olamaz: aynısı seçilirse uçlar yer değiştirir.
    const oteki = alan === "bas" ? "son" : "bas";
    if (g[oteki] === v) g[oteki] = g[alan];
    g[alan] = v;
  }
  state.music.gecis = g;
  kaydet();
  if (alan !== "dk") ruhSec(gecisAnahtar());
}

const secenek = (l, v) => l.map(([k, ad]) => `<option value="${escapeHtml(String(k))}" ${String(k) === String(v) ? "selected" : ""}>${escapeHtml(ad)}</option>`).join("");
const GOSTER = 4;
export function ruhCipler(ruh) {
  const temel = ruhlar().filter(k => RUH[k]), ozel = [...ozelRuhlar()].sort((a, b) => (b.son || 0) - (a.son || 0));
  // Çoğalınca ekran şişmesin: son kullanılan birkaçı ve seçili olan görünür.
  const gor = panel === "duzen" ? [] : ozel.filter((x, i) => i < GOSTER || x.id === ruh);
  const cip = (k, x) => `<div class="chip ${k === ruh ? "active-rose" : ""}" onclick="ruhSec('${k}')">${escapeHtml(x.ikon)} ${escapeHtml(x.ad)}</div>`;
  return `<div class="chip-wrap" style="margin-bottom:12px;">${temel.map(k => cip(k, RUH[k])).join("")}${gor.map(x => cip(x.id, x)).join("")}
      <div class="chip ${ruh.startsWith("gecis-") ? "active-rose" : ""}" onclick="gecisAc()">↗️ Geçiş</div>
      <div class="chip ${panel === "yaz" ? "active-cyan" : ""}" onclick="ruhPanel('yaz')">➕ Kendin yaz</div>
      ${ozel.length ? `<div class="chip ${panel === "duzen" ? "active-cyan" : ""}" onclick="ruhPanel('duzen')">⚙️ ${ozel.length > GOSTER ? `Tümü (${ozel.length})` : "Düzenle"}</div>` : ""}</div>
    ${panelHtml(ruh)}`;
}
function panelHtml(ruh) {
  const kutu = (ic) => `<div style="background:rgba(0,0,0,0.22);border-radius:14px;padding:12px;margin-bottom:12px;">${ic}</div>`;
  if (panel === "yaz") {
    const t = yaz.taslak;
    return kutu(`${t ? `<div style="font-weight:700;font-size:14px;">${escapeHtml(t.ikon)} ${escapeHtml(t.ad)}</div>
        <div style="font-size:12.5px;margin:4px 0 4px;">${escapeHtml(t.anladim)}</div><div class="muted" style="font-size:11.5px;margin-bottom:10px;">🎼 ${escapeHtml(t.tarif)}</div>
        <button class="btn btn-sm btn-music" style="width:100%;margin-bottom:10px;" onclick="ruhOzelKaydet()" ${yaz.busy ? "disabled" : ""}>✅ Aynen öyle, ${ozelRuh(yaz.id) ? "güncelle" : "kaydet"}</button>` : `<div style="font-weight:700;font-size:13px;margin-bottom:8px;">Şu an nasılsın, müzik ne yapsın?</div>`}
      <div style="display:flex;gap:8px;"><input id="ruhSoz" maxlength="300" style="margin-bottom:0;flex:1;min-width:0;" placeholder="${t ? "Düzelt: daha sert olsun, vokal az" : "toplantı sonrası sinir atma"}" onkeydown="if(event.key==='Enter')ruhAnla()" ${yaz.busy ? "disabled" : ""} />
        <button class="btn btn-sm btn-purple" style="flex-shrink:0;width:auto;" onclick="ruhAnla()" ${yaz.busy ? "disabled" : ""}>${yaz.busy ? "⏳" : t ? "Düzelt" : "Anla"}</button></div>
      ${yaz.hata ? `<div style="font-size:12px;color:#fda4af;margin-top:6px;">⚠️ ${escapeHtml(yaz.hata)}</div>` : ""}`);
  }
  if (panel === "duzen") {
    const l = [...ozelRuhlar()].sort((a, b) => (b.son || 0) - (a.son || 0));
    const once = (ts) => { const g = Math.floor((Date.now() - (ts || 0)) / 864e5); return g < 1 ? "bugün" : g < 7 ? `${g} gün önce` : `${Math.floor(g / 7)} haftadır çalmadın`; };
    return kutu(l.map((x, i) => `<div class="row" style="gap:8px;padding:7px 0;${i ? "border-top:1px solid rgba(255,255,255,0.07);" : ""}">
      <div style="flex:1;min-width:0;cursor:pointer;" onclick="ruhSec('${x.id}')"><div style="font-weight:600;font-size:13px;${x.id === ruh ? "color:#f9a8d4;" : ""}">${escapeHtml(x.ikon)} ${escapeHtml(x.ad)}</div><div class="muted" style="font-size:11px;">${once(x.son)}</div></div>
      <button class="btn btn-xs btn-ghost" onclick="ruhOzelDuzelt('${x.id}')" title="Düzelt">✏️</button><button class="btn btn-xs btn-ghost" onclick="ruhOzelSil('${x.id}')" title="Sil">🗑️</button></div>`).join(""));
  }
  const akis = ruhTanim(ruh)?.akis, g = gecisAyar(), sec = "margin-bottom:0;flex:1;min-width:0;padding:8px;font-size:13px;";
  if (!akis) return "";
  const l = ruhlar().filter(k => !ozelRuh(k)?.akis).map(k => [k, ruhTanim(k).ad]);
  return kutu(`<div style="display:flex;gap:6px;align-items:center;">${ruh.startsWith("gecis-") ? `<select style="${sec}" onchange="gecisAyarla('bas',this.value)" title="Başlangıç">${secenek(l, g.bas)}</select><span>→</span>
      <select style="${sec}" onchange="gecisAyarla('son',this.value)" title="Varış">${secenek(l, g.son)}</select>` : `<div style="flex:1;font-size:12.5px;">Yol ne kadar sürüyor?</div>`}
    <select style="${sec}flex:0 0 78px;" onchange="gecisAyarla('dk',this.value)" title="Süre">${secenek(DK.map(d => [d, `${d} dk`]), g.dk)}</select></div>`);
}

// ================= KEŞİF YOLCULUĞU =================
// Yeniden üretilebildiği ve gün boyu uzayabildiği için yalnız telefonda durur.
const DEPO = "arslanlife_muzik_yolculuk";
const GUN_BOYU = 100;
let bellek = null, yolBusy = "", yolHata = "", yolAcik = false, uzayan = null; // uzayan: { ts, i, hedef }
const kisi = () => state.config.profile || "alperen";
function depo() {
  if (bellek?.kisi !== kisi()) {
    let v = {};
    try { v = JSON.parse(localStorage.getItem(`${DEPO}_${kisi()}`) || "{}") || {}; } catch {}
    bellek = { kisi: kisi(), v };
  }
  return bellek.v;
}
function depoYaz() { try { localStorage.setItem(`${DEPO}_${bellek.kisi}`, JSON.stringify(bellek.v)); } catch { showToast("Telefonda yer kalmadı, yolculuk kaydedilemedi.", { type: "error" }); } }
const sade = ({ mood: _m, rank1Verified: _r, verifySource: _v, ...t }) => t;

export function yolAc() { yolAcik = !yolAcik; renderMuzik(); }

// Doğrulanan şarkıyı adayına bağlar: sıra numarası reason alanında taşınır.
async function dogrula(aday, adet) {
  while (listeKuruluyor()) await bekle(1500);
  const { accepted } = await sarkiDogrula(aday.map((t, i) => ({ ...t, reason: String(i) })), adet);
  return accepted.map(t => { const a = aday[Number(t.reason)] || {}; return { ...sade(t), reason: a.reason || "", enerji: enerjiOku(a.enerji), oz: ozOku(a.oz) }; });
}
const KURAL = () => `${zevkIstemi()}
${getProfileGoal().pregnant ? "Dinleyici hamile: sert ve agresif şarkı koyma.\n" : ""}Yalnız Apple Music Türkiye'de gerçekten olan şarkılar. Aynı sanatçıdan en çok 2. enerji 1-5. ${OZ_ISTEM}`;
const SARKI = `{"title":"","artist":"","genre":"","enerji":3,"oz":[]}`;

// devam: aynı yolculuğa yeni duraklar ekler; yoksa baştan başlar.
export async function yolCiz(devam = false) {
  if (yolBusy) return;
  if (!state.config.geminiKey) { yolHata = "Ayarlar'dan Gemini anahtarı eklenmeli."; renderMuzik(); return; }
  const istek = metin(document.getElementById("yolSoz")?.value, 200), d = depo(), eski = devam ? d.yol : null, kim = kisi();
  yolBusy = devam ? "🧭 Yol uzuyor..." : "🧭 Rota çiziliyor...";
  yolHata = "";
  if (!devam) uzayan = null;
  renderMuzik();
  try {
    const son = eski?.duraklar.at(-1), n = eski ? 2 : 3;
    const ham = await callGemini([{ text: `Sen müzik gezgini DJ YK'sın. Dinleyiciyi sevdiği bir sesten hiç bilmediği bir dünyaya, durak durak götürüyorsun.
${eski ? `Yolculuk: "${eski.ad}". Şimdiye kadarki duraklar: ${eski.duraklar.map(x => x.ad).join(" → ")}. Son durağın sesi: ${son.tarif}. Oradan ${n} yeni durakla devam et.` : `${n} duraklık bir yolculuk kur. İlk durak sevdiği bir sese çok yakın, son durak ona yabancı ama bağı hissedilen bir dünya olsun.`}
${istek ? `Dinleyicinin isteği, buna uy: "${istek}".` : ""}
${d.gezilen?.length ? `Daha önce gezdikleri, tekrar etme: ${d.gezilen.join(", ")}.` : ""}
Kurallar:
- Her durak bir öncekine gerçek bir müzikal bağla bağlansın (ortak çalgı, ritim, söyleyiş, tarih). Bu bağı hikayede söyle.
- Durak bir tür, sahne, coğrafya ya da dönem; ad en çok 4 kelime (örnek: "Moğol boğaz şarkısı").
- hikaye: en çok 40 kelime, sohbet diliyle Türkçe. Emin olmadığın tarih, isim ya da olay yazma.
- tarif: durağın sesi, başka bir DJ'e anlatır gibi: tempo, çalgılar, vokal, kaçınılacaklar.
- Her durağa 8 şarkı.
${KURAL()}
SADECE şu JSON'u dön: {"ad":"yolculuğun adı","duraklar":[{"ad":"","ikon":"tek emoji","hikaye":"","tarif":"","tracks":[${SARKI}]}]}` }], true, { maxOutputTokens: 5200, temperature: 0.95, quick: true });
    const c = extractJsonObject(ham), b = bilinenler();
    const onceki = new Set((eski?.duraklar || []).flatMap(x => x.sarkilar).map(iz));
    const duraklar = (Array.isArray(c?.duraklar) ? c.duraklar : []).filter(x => x?.ad).slice(0, n);
    // Duraklar sırayla doğrulanır: ilk durak hazır olur olmaz dinlenebilsin.
    let eklenen = 0;
    for (const [i, x] of duraklar.entries()) {
      const aday = adaylar(x.tracks).filter(t => !b.has(iz(t)) && !onceki.has(iz(t)));
      const sarkilar = (await dogrula(aday, 6)).filter(t => !b.has(iz(t)) && !onceki.has(iz(t)) && onceki.add(iz(t)));
      if (kisi() !== kim) return;
      if (sarkilar.length < 2) continue;
      const durak = { ad: metin(x.ad, 50), ikon: metin(x.ikon, 4) || "📍", hikaye: metin(x.hikaye, 320), tarif: metin(x.tarif, 400), sarkilar };
      if (!eski && !eklenen) d.yol = { ts: Date.now(), ad: metin(c.ad, 60) || "Keşif yolculuğu", duraklar: [durak] };
      else d.yol.duraklar.push(durak);
      eklenen++;
      d.gezilen = [...new Set([durak.ad, ...(d.gezilen || [])])].slice(0, 24);
      depoYaz();
      if (i < duraklar.length - 1) { yolBusy = "🧭 Sonraki durak hazırlanıyor..."; renderMuzik(); }
    }
    if (!eklenen) throw new Error("Bu rotada katalogda şarkı bulamadım, tekrar dene.");
    const el = document.getElementById("yolSoz");
    if (el) el.value = "";
  } catch (e) {
    yolHata = hataSozu(e, "Rota çizilemedi, birazdan tekrar dene.");
    console.warn("Yolculuk:", e);
  } finally {
    yolBusy = "";
    renderMuzik();
  }
}

// Durakta kal: hedef sayıya ulaşana, sesi tükenene ya da "Dur" denene kadar aynı sesten yeni şarkılar.
export async function yolKal(i, gunBoyu) {
  const y = depo().yol, x = y?.duraklar[i], kim = kisi();
  if (!x || uzayan || yolBusy) return;
  if (!state.config.geminiKey) { yolHata = "Ayarlar'dan Gemini anahtarı eklenmeli."; renderMuzik(); return; }
  const is = (uzayan = { ts: y.ts, i, hedef: gunBoyu ? GUN_BOYU : x.sarkilar.length + 10 });
  const sur = () => uzayan === is && kisi() === kim && depo().yol === y;
  yolHata = "";
  renderMuzik();
  try {
    for (let bos = 0, ilk = true; sur() && x.sarkilar.length < is.hedef && bos < 2; ilk = false) {
      if (!ilk) await bekle(4000); // Apple ve Gemini'nin dakikalık sınırları için
      if (!sur()) break;
      const ham = await callGemini([{ text: `Sen DJ YK'sın. Dinleyici bu sesi sevdi ve burada kalmak istiyor: ${x.ad} (${x.tarif}). Aynı dünyadan 26 yeni şarkı ver; bilinen isimlerden az bilinenlere doğru genişle, ama sesten çıkma.
Bunları yazma: ${x.sarkilar.slice(-70).map(satir).join(", ")}.
${KURAL()}
SADECE şu JSON'u dön: {"tracks":[${SARKI}]}` }], true, { preferLite: true, fast: true, maxOutputTokens: 4000, temperature: 0.95 });
      const b = bilinenler(), var_ = new Set(y.duraklar.flatMap(d => d.sarkilar).map(iz));
      const aday = adaylar(extractJsonObject(ham)?.tracks).filter(t => !b.has(iz(t)) && !var_.has(iz(t)));
      const gelen = (await dogrula(aday, Math.min(20, is.hedef - x.sarkilar.length))).filter(t => !b.has(iz(t)) && !var_.has(iz(t)) && var_.add(iz(t)));
      if (kisi() !== kim || depo().yol !== y) return;
      x.sarkilar.push(...gelen);
      bos = gelen.length ? 0 : bos + 1;
      depoYaz();
      renderMuzik();
    }
    if (sur() && x.sarkilar.length < is.hedef) yolHata = `Bu sesten ${x.sarkilar.length} şarkı bulabildim, yenisi çıkmıyor.`;
  } catch (e) {
    if (uzayan === is) yolHata = hataSozu(e, "Yeni şarkı alamadım, gelenler duruyor.");
  } finally {
    if (uzayan === is) uzayan = null;
    renderMuzik();
  }
}
export function yolDur() { uzayan = null; renderMuzik(); }
export function yolCal(i) {
  const y = depo().yol, x = y?.duraklar[i];
  if (x) calBaslat(`${x.ikon} ${x.ad}`, x.sarkilar);
  else if (y) calBaslat(`🧭 ${y.ad}`, y.duraklar.flatMap(d => d.sarkilar));
}
export function yolListe(i) { const x = depo().yol?.duraklar[i]; if (x) listeAc(`${x.ikon} ${x.ad}`, x.sarkilar, x.hikaye); }
// Beğenilen durak kalıcı bir ruh haline dönüşür; her gün yeni şarkılarla açılır.
export function yolRuhYap(i) {
  const x = depo().yol?.duraklar[i];
  if (!x) return;
  const var_ = ozelRuhlar().find(r => r.ad === metin(x.ad, 28));
  if (var_) { ruhSec(var_.id); return; }
  const e = x.sarkilar.map(t => t.enerji || 3).sort((a, b) => a - b);
  const k = ozelEkle({ ikon: x.ikon, ad: metin(x.ad, 28), soz: x.ad, anladim: `${x.ad} durağındaki ses.`, tarif: x.tarif, enerji: [e[Math.floor(e.length * 0.15)], e[Math.floor(e.length * 0.85)]], mood: "Yolculuk", dil: "Bu sesin kendi dillerinde kal. Her sanatçıdan en çok 2." });
  kaydet();
  ruhSec(k);
  showToast(`${x.ikon} ${x.ad} artık bir ruh halin, yukarıda duruyor.`, { type: "success", duration: 4000 });
}

export const yolOzet = () => { const y = depo().yol; return y ? `${y.duraklar.length} durak • ${y.duraklar.reduce((s, x) => s + x.sarkilar.length, 0)} şarkı` : "Bilmediğin seslere"; };
export function yolHtml() {
  if (!yolAcik) return "";
  const y = depo().yol, mesgul = yolBusy || uzayan;
  return `<div class="card" style="border-color:rgba(34,211,238,0.35);">
    <div class="row" style="margin-bottom:6px;"><div style="font-weight:800;font-size:15px;">🧭 ${escapeHtml(y ? y.ad : "Keşif yolculuğu")}</div><button class="btn btn-xs btn-ghost" onclick="yolAc()" title="Kapat">✕</button></div>
    ${y ? y.duraklar.map((x, i) => { const u = uzayan?.i === i ? uzayan : null; return `<div style="padding:10px 0;border-top:1px solid rgba(255,255,255,0.08);">
      <div class="row" style="gap:8px;"><div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:13.5px;">${escapeHtml(x.ikon)} ${escapeHtml(x.ad)}</div><div class="muted" style="font-size:11px;">${x.sarkilar.length} şarkı • ${escapeHtml([...new Set(x.sarkilar.map(t => t.artist))].slice(0, 3).join(", "))}</div></div>
        <button class="btn btn-sm btn-music" style="width:auto;flex-shrink:0;" onclick="yolCal(${i})">▶️ Çal</button></div>
      <div style="font-size:12.5px;line-height:1.45;margin:6px 0 8px;">${escapeHtml(x.hikaye)}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;"><button class="btn btn-xs btn-ghost" onclick="yolListe(${i})">📃 Aç</button>
        ${u ? `<button class="btn btn-xs btn-amber" onclick="yolDur()">⏳ ${x.sarkilar.length}/${u.hedef} • Dur</button>` : `<button class="btn btn-xs btn-ghost" onclick="yolKal(${i},false)" ${mesgul ? "disabled" : ""}>➕ 10 şarkı</button>
        ${x.sarkilar.length < GUN_BOYU ? `<button class="btn btn-xs btn-ghost" onclick="yolKal(${i},true)" ${mesgul ? "disabled" : ""}>🌞 Gün boyu</button>` : ""}`}
        <button class="btn btn-xs btn-ghost" onclick="yolRuhYap(${i})">📌 Ruh halim olsun</button></div></div>`; }).join("")
    : `<div class="muted" style="font-size:12.5px;margin-bottom:10px;">Sevdiğin bir sesten yola çıkar, her durakta sana yabancı bir dünyaya yaklaşırsın. Beğendiğin durakta istediğin kadar kalırsın.</div>`}
    <input id="yolSoz" maxlength="200" style="margin:8px 0;" placeholder="${y ? "Yön ver: biraz daha doğuya gidelim" : "İstersen başlangıç yaz: Anadolu rock"}" ${yolBusy ? "disabled" : ""} />
    ${yolBusy ? `<button class="btn btn-music" disabled>${escapeHtml(yolBusy)}</button>` : y ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button class="btn btn-sm btn-purple" style="flex:1;" onclick="yolCiz(true)" ${uzayan ? "disabled" : ""}>🛤️ Devam et</button>
      <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="yolCal(-1)">▶️ Hepsini çal</button>
      <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="yolCiz(false)">🔄 Yeni rota</button></div>`
    : `<button class="btn btn-music" onclick="yolCiz(false)">🧭 Yola çık</button>`}
    ${yolHata ? `<div style="font-size:12px;color:#fda4af;margin-top:6px;">⚠️ ${escapeHtml(yolHata)}</div>` : ""}</div>`;
}
