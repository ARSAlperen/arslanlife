// Ayın ustalığı: her ay ikisi birlikte küçük bir beceri öğrenir. JARVIS üç öneri getirir, herkes gizlice ikisini seçer;
// üçten ikişer seçilince en az biri hep ortaktır. Dört kısa akşamı JARVIS boş akşamlardan seçip takvime yazar, son akşam finaldir.
// shared.ustalik: { id: "m-<ay>-<sıra>", tur: "ay", ay, v, oneri } | { tur: "oy", m, kim, v, sec } | { tur: "aksam", m, n, tarih } | { tur: "olmaz", m, tarih } | { tur: "foto", m, n, kim }
// Akşamın günü yalnız shared.events içindedir (ustalik: { m, n, tarih }); etkinlik elle taşınırsa JARVIS bir daha yerini değiştirmez.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { pushSharedToCloud, ortakHazir, radarOku, radarYaz } from "./firebase.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { gunEkle, acikGorevler } from "./brifing.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { panelEkle, kutuEkle } from "./panel.js?v=9.48.10";
import { eseBildir } from "./jarvis-beyin.js?v=9.48.10";
import { resimAc, kucult } from "./ev-esya.js?v=9.48.10";
import { logOlay } from "./olaylar.js?v=9.48.10";
import { HAVUZ } from "./ustalik-havuz.js?v=9.48.10";

const SAAT = "20:30", AKSAM = 4, FOTO_SINIR = 3;
const ben = () => state.config.profile || "alperen";
const es = () => profileDisplayName(partnerProfileId());
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const kayit = (tur, m) => canli(state.shared.ustalik).filter(x => x.tur === tur && (!m || x.m === m.id));
const dk = (s) => (/^\d{2}:\d{2}$/.test(s || "") ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : null);
const kisa = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
const ayAdi = (ay) => new Date(`${ay}-15T12:00:00`).toLocaleDateString("tr-TR", { month: "long" });
const gunAdi = (iso) => (iso === todayISO() ? "Bu akşam" : iso === gunEkle(todayISO(), 1) ? "Yarın akşam" : new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" }));
const yaz = (...l) => {
  const ad = new Set(l.map(x => x.id));
  state.shared.ustalik = [...(state.shared.ustalik || []).filter(x => !ad.has(x?.id)), ...l.map(x => ({ ...x, updatedAt: Date.now() }))];
};
const bitir = () => { saveLocal(); pushSharedToCloud(true); window.kkCiz?.(); };

// ---- ay ----
const aylar = () => kayit("ay").filter(m => Array.isArray(m.oneri) && m.oneri.length === 3).sort((a, b) => a.id.localeCompare(b.id));
const biten = (m) => kayit("aksam", m).sort((a, b) => a.n - b.n);
const tamamMi = (m) => biten(m).length >= AKSAM;
export const ustalikBu = () => aylar().find(m => !tamamMi(m)) || null;
export const diplomalar = () => aylar().filter(tamamMi).map(m => ({ id: m.id, ay: m.ay, ikon: kazanan(m)?.ikon || "🎓", ad: kazanan(m)?.ad || "" }));
const oyu = (m, kim) => kayit("oy", m).find(o => o.kim === kim && o.v === m.v && Array.isArray(o.sec) && o.sec.length === 2) || null;
// İki telefonda aynı sonuç çıkar: iki ortak seçim varsa ayın adına göre biri alınır.
export function kazanan(m) {
  const a = oyu(m, "alperen"), z = oyu(m, "zeynep");
  if (!a || !z) return null;
  const ortak = m.oneri.filter(o => a.sec.includes(o.id) && z.sec.includes(o.id));
  return ortak[[...m.id].reduce((t, c) => t + c.charCodeAt(0), 0) % ortak.length] || null;
}
function siradakiAy() {
  const b = todayISO(), bu = b.slice(0, 7), gelecek = gunEkle(`${bu}-28`, 7).slice(0, 7), bitti = aylar().some(m => m.ay >= bu);
  return bitti || Number(b.slice(8)) >= 24 ? gelecek : bu;
}
function karistir(l, tohum) {
  const a = [...l];
  let s = [...tohum].reduce((t, c) => (Math.imul(t, 31) + c.charCodeAt(0)) >>> 0, 7);
  for (let i = a.length - 1; i > 0; i--) { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Buluttan okunmadan kurulmaz; ayın son haftasında gelecek ayın önerileri gelir.
function ayKur(zorla = false) {
  if (!ortakHazir() || ustalikBu()) return false;
  const ay = siradakiAy(), son = (state.shared.ustalik || []).filter(x => x?.tur === "ay").sort((a, b) => a.id.localeCompare(b.id)).at(-1);
  if (!zorla && ay > todayISO().slice(0, 7) && Number(todayISO().slice(8)) < 24) return false;
  const yapilan = new Set(aylar().map(m => kazanan(m)?.id)), yakin = new Set((son?.oneri || []).map(o => o.id)), aday = HAVUZ.filter(x => !yapilan.has(x.id));
  const sira = karistir(aday.length >= 3 ? aday : HAVUZ, ay), oneri = [...sira.filter(x => !yakin.has(x.id)), ...sira.filter(x => yakin.has(x.id))].slice(0, 3);
  yaz({ id: `m-${ay}-${(state.shared.ustalik || []).filter(x => x?.tur === "ay" && x.ay === ay).length + 1}`, tur: "ay", ay, v: 1, oneri });
  return true;
}

// ---- akşam: JARVIS boş akşamı seçer ----
const olayNo = (m, n) => Date.parse(`${m.ay}-01T00:00:00Z`) + Number(m.id.split("-").at(-1)) * 100 + n;
const olay = (m, n) => (state.shared.events || []).find(e => e?.id === olayNo(m, n)) || null;
const siraNo = (m) => biten(m).length + 1;
function doluMu(gun, haric) {
  const kendi = (state.shared.events || []).find(e => e?.id === haric)?.title || "";
  if (canli(state.shared.events).some(e => e.id !== haric && e.date === gun && (dk(e.time) ?? 0) >= 17 * 60)) return true;
  if (canli(state.shared.trips).some(t => t.startDate && t.startDate <= gun && (t.endDate || t.startDate) >= gun)) return true;
  // Kişisel takvimin içeriği paylaşılmaz; yalnız "o akşam olmaz" bilgisi eşe gider.
  return (state.jarvis?.takvim || []).some(t => t.gun === gun && !(kendi && String(t.ad || "").includes(kendi)) && dk(t.bas) != null && dk(t.bas) < 22 * 60 && (dk(t.bit) ?? 0) > 19 * 60 + 30);
}
const isSayisi = (gun) => new Set(["alperen", "zeynep"].flatMap(p => acikGorevler(state.shared, gun, profileDisplayName(p)))).size;
function aksamSec(m, haric) {
  const b = todayISO(), son = biten(m).at(-1)?.tarih, olmaz = new Set(kayit("olmaz", m).map(x => x.tarih));
  const bas = [new Date().getHours() < 18 ? b : gunEkle(b, 1), `${m.ay}-01`, son ? gunEkle(son, 5) : ""].sort().at(-1);
  const gunler = Array.from({ length: 21 }, (_, i) => ({ gun: gunEkle(bas, i), i })).filter(x => !olmaz.has(x.gun) && !doluMu(x.gun, haric));
  const puan = ({ gun, i }) => isSayisi(gun) * 2 + i * 0.6 + (i > 7 ? 10 : 0);
  return gunler.sort((x, y) => puan(x) - puan(y))[0]?.gun || "";
}
function takvimeYaz(m, gun, sabit = false) {
  const n = siraNo(m), k = kazanan(m), id = olayNo(m, n), eski = olay(m, n) || {};
  const e = { ...eski, id, updatedAt: Date.now(), deleted: false, title: `${k.ad}: ${n === AKSAM ? "final" : `${n}. akşam`}`, date: gun, time: eski.time || SAAT, venue: "", cat: "Ustalık", transferred: true, note: `25-30 dakika. ${k.gerek ? `Hazırlayın: ${k.gerek}.` : ""}`.trim(), ustalik: { m: m.id, n, tarih: gun, sabit } };
  state.shared.events = [e, ...(state.shared.events || []).filter(x => x?.id !== id)];
}
// Akşamı kurar; geçmişte kalan ya da sonradan dolan akşamı başka güne alır. Kaçan hafta için ceza yok, ay uzar.
function aksamDuzenle() {
  const m = ustalikBu();
  if (!m || !kazanan(m) || !ortakHazir()) return "";
  const e = olay(m, siraNo(m)), elle = e && (e.ustalik?.sabit || e.ustalik?.tarih !== e.date);
  if (e && !e.deleted && e.date >= todayISO() && (elle || !doluMu(e.date, e.id))) return "";
  if (e && (e.deleted || e.date >= todayISO())) yaz({ id: `x-${m.id}-${e.date}`, tur: "olmaz", m: m.id, tarih: e.date });
  const gun = aksamSec(m, e?.id);
  if (gun) takvimeYaz(m, gun);
  return gun;
}
export function ustalikHazirla() {
  if (window.__arslanTarama || !ortakHazir()) return;
  const eski = ustalikBu(), tasinan = eski && kazanan(eski) ? olay(eski, siraNo(eski)) : null, yeni = ayKur(), gun = aksamDuzenle();
  if (!yeni && !gun) return;
  bitir();
  if (gun && tasinan) showToast(`🎓 Ustalık akşamını taşıdım: ${gunAdi(gun)}.`);
}
export function ustalikBaskaGun() {
  const m = ustalikBu(), e = m && olay(m, siraNo(m));
  if (!e || !kazanan(m)) return;
  yaz({ id: `x-${m.id}-${e.date}`, tur: "olmaz", m: m.id, tarih: e.date });
  const gun = aksamSec(m, e.id);
  if (!gun) { showToast("Önünüzdeki üç haftada boş akşam bulamadım."); bitir(); return; }
  takvimeYaz(m, gun);
  bitir();
  showToast(`🎓 Yeni akşam: ${gunAdi(gun)}, ${olay(m, siraNo(m)).time}.`);
}
export function ustalikBuAksam() {
  const m = ustalikBu();
  if (!m || !kazanan(m)) return;
  takvimeYaz(m, todayISO(), true);
  bitir();
}

// ---- seçim ----
let secim = [], mesgul = false, bakilan = "", acikM = "";
export function ustalikSec(id) {
  const m = ustalikBu();
  if (!m || oyu(m, ben())) return;
  if (acikM !== `${m.id}|${m.v}`) { acikM = `${m.id}|${m.v}`; secim = []; }
  secim = secim.includes(id) ? secim.filter(x => x !== id) : [...secim, id].slice(-2);
  window.kkCiz();
}
export function ustalikOyla() {
  const m = ustalikBu();
  if (!m || secim.length !== 2 || acikM !== `${m.id}|${m.v}`) return;
  yaz({ id: `o-${m.id}-${ben()}`, tur: "oy", m: m.id, kim: ben(), v: m.v, sec: secim });
  secim = [];
  const k = kazanan(m), gun = aksamDuzenle();
  bitir();
  if (k) {
    showToast(`${k.ikon} Ortak seçiminiz: ${k.ad}!`, { type: "success", duration: 4500 });
    eseBildir(`${k.ikon} ${ayAdi(m.ay)} ustalığınız belli oldu`, `${k.ad}.${gun ? ` İlk akşam: ${gunAdi(gun)}, ${SAAT}.` : ""}`, { git: "panel&ad=ustalik" });
  } else eseBildir(`🎓 ${profileDisplayName()} seçimini yaptı`, `${ayAdi(m.ay)} ustalığı için sıra sende. İki tanesini seç.`, { git: "panel&ad=ustalik" });
}
export function ustalikGetir() {
  if (!ortakHazir()) { showToast("Bulut henüz okunmadı, birkaç saniye sonra yeniden dokun."); return; }
  if (ayKur(true)) bitir();
}
export function ustalikBirak() {
  const m = ustalikBu();
  if (!m || !confirm("Bu ustalık bırakılsın mı? JARVIS yeni üç öneri getirir.")) return;
  const e = olay(m, siraNo(m));
  if (e) Object.assign(e, { deleted: true, updatedAt: Date.now() });
  yaz({ ...m, deleted: true });
  ayKur(true);
  bitir();
}
// JARVIS ikisine göre üç yeni öneri yazar; herkesin seçimi baştan başlar.
export async function ustalikYeniUc() {
  const m = ustalikBu();
  if (!m || mesgul || kazanan(m)) return;
  if (!state.config.geminiKey) { showToast("Yeni öneri için Ayarlar'a Gemini anahtarı gerekli."); return; }
  mesgul = true;
  window.kkCiz();
  try {
    const eski = [...HAVUZ.map(x => x.ad), ...aylar().flatMap(x => x.oneri.map(o => o.ad))], sevilen = canli(state.films).filter(f => f.status === "izledim" && Number(f.rating) >= 8).slice(0, 5).map(f => f.title);
    const r = extractJsonObject(await callGemini(`Evde birlikte küçük beceriler öğrenen bir çifte ay boyunca öğrenecekleri ÜÇ farklı beceri öner. Her biri dört akşam, akşam başına 25-30 dakika.
KURALLAR: Evde yapılır, malzemesi ucuz ve Türkiye'de bulunur, güvenli, bedeni zorlamaz, alkol yok, kedilere zararlı malzeme yok. Üçü birbirinden çok farklı olsun (biri elle yapılan, biri mutfaktan ya da sesten, biri zihinle). Dördüncü akşam küçük, eğlenceli bir final olsun. Bunları önerme: ${[...new Set(eski)].join("; ")}.
${sevilen.length ? `Sevdikleri filmler (yalnız ilham için): ${sevilen.join(", ")}.` : ""}
SADECE JSON: {"l":[{"ikon":"tek emoji","ad":"en çok 4 kelime","alt":"ay sonunda ne yapabilecekler, en çok 7 kelime","gerek":"malzeme, en çok 10 kelime","rol":["bir kişinin denediği","öbürünün denediği"],"aksamlar":[{"baslik":"1-3 kelime","ara":"video sitesinde aranacak söz","dene":"o akşam ne yapılır, en çok 20 kelime"}]}]}`, true, { fast: true, maxOutputTokens: 2200, temperature: 1 }));
    const l = (Array.isArray(r?.l) ? r.l : []).map((x, i) => ({ id: `y${Date.now().toString(36)}${i}`, ikon: kisa(x.ikon, 8) || "🎓", ad: kisa(x.ad, 40), alt: kisa(x.alt, 70), gerek: kisa(x.gerek, 90), rol: [kisa(x.rol?.[0], 30), kisa(x.rol?.[1], 30)], aksamlar: (Array.isArray(x.aksamlar) ? x.aksamlar : []).slice(0, AKSAM).map(a => ({ baslik: kisa(a?.baslik, 40), ara: kisa(a?.ara, 80), dene: kisa(a?.dene, 220) })) }))
      .filter(x => x.ad && x.aksamlar.length === AKSAM && x.aksamlar.every(a => a.dene)).slice(0, 3);
    if (l.length !== 3) throw new Error("eksik öneri");
    const son = ustalikBu();
    if (son?.id === m.id && !kazanan(son)) { yaz({ ...son, v: (son.v || 1) + 1, oneri: l }); bitir(); }
  } catch (e) { console.warn("Ustalık önerisi:", e); showToast("Yeni öneri getiremedim, eldeki üçü duruyor.", { type: "error" }); }
  mesgul = false;
  window.kkCiz();
}

// ---- akşam bitti ----
export function ustalikYaptik() {
  const m = ustalikBu(), k = m && kazanan(m);
  if (!k) return;
  const n = siraNo(m), b = todayISO(), e = olay(m, n), kopya = e && { ...e }, a = { id: `a-${m.id}-${n}`, tur: "aksam", m: m.id, n, tarih: b };
  yaz(a);
  if (e) Object.assign(e, { date: b, updatedAt: Date.now(), ustalik: { ...e.ustalik, tarih: b, sabit: true } });
  const gun = aksamDuzenle(), sonraki = !tamamMi(m) && olay(m, n + 1);
  bitir();
  const geri = () => {
    yaz({ ...a, deleted: true });
    if (sonraki) Object.assign(sonraki, { deleted: true, updatedAt: Date.now() });
    if (kopya) state.shared.events = [{ ...kopya, updatedAt: Date.now() }, ...state.shared.events.filter(x => x?.id !== kopya.id)];
    bitir();
  };
  if (tamamMi(m)) {
    showToast(`🎓 Diplomanız evin duvarında: ${k.ad}!`, { type: "success", duration: 5000, undoLabel: "Geri al", onUndo: geri });
    logOlay("ikimiz", "ustalik", `${k.ikon} ${k.ad}`, `${ayAdi(m.ay)} ustalığı tamamlandı`);
    eseBildir("🎓 Diplomanız asıldı", `${k.ad} artık sizin ustalığınız.`, { git: "panel&ad=ustalik" });
  } else showToast(`✓ ${n}. akşam tamam.${gun ? ` Sıradaki: ${gunAdi(gun)}.` : ""}`, { type: "success", undoLabel: "Geri al", onUndo: geri });
}

// ---- fotoğraflar: görüntü rooms/{oda}/radar/foto_<id> belgesindedir, burada yalnız dizin durur ----
const resim = new Map(), bekleyen = new Set();
function resimGetir(id) {
  if (resim.has(id) || bekleyen.has(id)) return;
  bekleyen.add(id);
  radarOku(`foto_${id}`).then(d => {
    setTimeout(() => bekleyen.delete(id), 60000);
    if (!d?.v) return;
    resim.set(id, d.v);
    document.querySelectorAll(`[data-ufoto="${id}"]`).forEach(k => { k.innerHTML = `<img src="${d.v}" alt="Ustalık fotoğrafı" />`; });
  }).catch(() => bekleyen.delete(id));
}
const fotolar = (m, n) => kayit("foto", m).filter(f => !n || f.n === n).sort((a, b) => a.id - b.id);
const fotoHtml = (f) => { resimGetir(f.id); return `<button type="button" class="us-foto" data-ufoto="${f.id}" aria-label="Fotoğrafı sil" onclick="ustalikFotoSil(${f.id})">${resim.has(f.id) ? `<img src="${resim.get(f.id)}" alt="Ustalık fotoğrafı" />` : "📷"}</button>`; };
export async function ustalikFoto(girdi, n) {
  const m = ustalikBu(), dosya = girdi.files?.[0];
  girdi.value = "";
  if (!m || !dosya) return;
  if (fotolar(m, n).length >= FOTO_SINIR) { showToast(`Bir akşama en çok ${FOTO_SINIR} fotoğraf. Birine dokunup silebilirsin.`); return; }
  showToast("📷 Ekleniyor…");
  try {
    const r = await resimAc(dosya), id = Date.now(), v = kucult(r, 900, 0.72);
    if (!await radarYaz(`foto_${id}`, { v, k: kucult(r, 170, 0.7), updatedAt: id })) throw new Error("bulut");
    resim.set(id, v);
    yaz({ id, tur: "foto", m: m.id, n, kim: ben() });
    bitir();
  } catch (e) { console.warn("Ustalık fotoğrafı:", e?.message); showToast("Fotoğraf eklenemedi. İnterneti kontrol edip yeniden dene.", { type: "error" }); }
}
export async function ustalikFotoSil(id) {
  const f = kayit("foto").find(x => x.id === id);
  if (!f || !confirm("Bu fotoğraf ikinizden de silinsin mi?")) return;
  if (!await radarYaz(`foto_${id}`, { v: "", updatedAt: Date.now() })) { showToast("Silinemedi, internet gelince yeniden dene.", { type: "error" }); return; }
  resim.delete(id);
  yaz({ ...f, deleted: true });
  bitir();
}

// ---- pencere ----
export function ustalikBak(id) { bakilan = bakilan === id ? "" : id; window.kkCiz(); }
const secimHtml = (m) => {
  const o = oyu(m, ben()), l = acikM === `${m.id}|${m.v}` ? secim : [];
  return `<p class="eh-soz">${o ? `Seçimini yaptın. ${escapeHtml(es())} de seçince ortak olan açılacak.` : `JARVIS üç öneri getirdi. İkisini seç, ${escapeHtml(es())} de ayrı seçsin. En az biri mutlaka ortak çıkar.`}</p>
    ${m.oneri.map(x => { const s = (o?.sec || l).includes(x.id); return `<button type="button" class="us-oneri ${s ? "secili" : ""}" aria-pressed="${s}" ${o ? "disabled" : ""} onclick="ustalikSec('${escapeHtml(x.id)}')"><span>${escapeHtml(x.ikon)}</span><div><b>${escapeHtml(x.ad)}</b><small>${escapeHtml(x.alt)}</small><small>Gereken: ${escapeHtml(x.gerek)}</small></div><i>${s ? "✓" : ""}</i></button>`; }).join("")}
    ${o ? "" : `<button class="kk-d dolu tam" ${l.length === 2 ? "" : "disabled"} onclick="ustalikOyla()">${l.length === 2 ? "Bu ikisi" : `${2 - l.length} tane daha seç`}</button>`}
    <button class="kk-d tam" ${mesgul ? "disabled" : ""} onclick="ustalikYeniUc()">${mesgul ? "Düşünüyorum…" : "🤖 Bunlar olmadı, üç yenisini düşün"}</button>`;
};
function aksamHtml(m, k) {
  const n = siraNo(m), a = k.aksamlar[n - 1], e = olay(m, n), acik = e && !e.deleted && e.date >= todayISO(), [x, y] = n % 2 ? ["alperen", "zeynep"] : ["zeynep", "alperen"], f = fotolar(m, n), ilk = fotolar(m, 1)[0];
  const is = acik ? isSayisi(e.date) : 0;
  return `<div class="us-bas"><span>${escapeHtml(k.ikon)}</span><div><b>${escapeHtml(k.ad)}</b><small>${escapeHtml(k.alt)}</small></div></div>
    <div class="us-yol" aria-label="${n - 1} akşam bitti">${[1, 2, 3, 4].map(i => `<i class="${i < n ? "bitti" : i === n ? "simdi" : ""}">${i < n ? "✓" : i === AKSAM ? "🏁" : i}</i>`).join("")}</div>
    <div class="us-gun"><div><b>${acik ? `${gunAdi(e.date)}, ${escapeHtml(e.time || SAAT)}` : "Akşam seçiliyor"}</b><small>${!acik ? "JARVIS boş bir akşam arıyor" : e.ustalik?.sabit || e.ustalik?.tarih !== e.date ? "Bu akşamı siz seçtiniz" : `JARVIS seçti: o akşam başka planınız yok${is ? `, ${is} işiniz var` : ""}`}</small></div>${acik ? `<button class="kk-d" onclick="ustalikBaskaGun()">Başka gün</button>` : ""}</div>
    ${acik && e.date !== todayISO() && todayISO() >= `${m.ay}-01` ? `<button class="kk-d tam" onclick="ustalikBuAksam()">Bu akşam yapalım</button>` : ""}
    <div class="kk-alt">${n === AKSAM ? "Son akşam: final" : `${n}. akşam: ${escapeHtml(a.baslik)}`}</div>
    <div class="us-adim"><i>1</i><div><b>İzleyin</b><small>Kısa bir video seçin.</small></div><a class="kk-d" target="_blank" rel="noopener" href="https://www.youtube.com/results?search_query=${encodeURIComponent(a.ara || k.ad)}">▶ Videolar</a></div>
    <div class="us-adim"><i>2</i><div><b>Deneyin</b><small>${escapeHtml(a.dene)}</small></div></div>
    <div class="us-adim"><i>3</i><div><b>Birbirinizi çekin</b><small>${n === AKSAM && ilk ? "İlk akşamın karesiyle yan yana duracak." : "Ay sonunda ilk ve son deneme yan yana durur."}</small></div>${f.length < FOTO_SINIR ? `<label class="kk-d">📷 Ekle<input type="file" accept="image/*" hidden onchange="ustalikFoto(this, ${n})" /></label>` : ""}</div>
    ${f.length || (n === AKSAM && ilk) ? `<div class="us-fotolar">${[...(n === AKSAM && ilk ? [ilk] : []), ...f].map(fotoHtml).join("")}</div>` : ""}
    ${k.rol?.[0] && k.rol?.[1] ? `<div class="us-rol"><span>${escapeHtml(profileDisplayName(x))}: <b>${escapeHtml(k.rol[0])}</b></span><span>${escapeHtml(profileDisplayName(y))}: <b>${escapeHtml(k.rol[1])}</b></span></div>` : ""}
    ${todayISO() >= `${m.ay}-01` ? `<button class="kk-d dolu tam" onclick="ustalikYaptik()">${n === AKSAM ? "🎓 Finali yaptık" : "✓ Bu akşamı yaptık"}</button>` : `<p class="eh-soz">Gereken: ${escapeHtml(k.gerek)}. ${ayAdi(m.ay)} başlayana dek hazırlayabilirsiniz.</p>`}
    <button class="kk-d tam" onclick="ustalikBirak()">Bu ustalığı bırakalım</button>`;
}
function diplomaHtml() {
  const l = diplomalar().reverse();
  return l.length ? `<div class="kk-alt">Duvardaki diplomalar</div><div class="us-duvar">${l.map(d => `<button type="button" class="${bakilan === d.id ? "secili" : ""}" onclick="ustalikBak('${d.id}')"><span>${escapeHtml(d.ikon)}</span><b>${escapeHtml(d.ad)}</b><small>${ayAdi(d.ay)} ${d.ay.slice(0, 4)}</small></button>`).join("")}</div>${l.some(d => d.id === bakilan) ? `<div class="us-fotolar">${fotolar({ id: bakilan }).map(fotoHtml).join("") || `<p class="eh-soz">O aydan fotoğraf yok.</p>`}</div>` : ""}` : "";
}
panelEkle("ustalik", () => {
  const m = ustalikBu(), k = m && kazanan(m);
  return { ad: m ? `🎓 ${ayAdi(m.ay).replace(/^./, c => c.toLocaleUpperCase("tr-TR"))} ustalığı` : "🎓 Ayın ustalığı", ic: `${!m ? `<p class="eh-soz">Her ay birlikte küçük bir beceri öğrenirsiniz: dört kısa akşam, sonunda bir final ve duvarda bir diploma.</p><button class="kk-d dolu tam" onclick="ustalikGetir()">Önerileri getir</button>` : k ? aksamHtml(m, k) : secimHtml(m)}${diplomaHtml()}` };
}, { ortak: true });
kutuEkle("ustalik", () => {
  const m = ustalikBu(), k = m && kazanan(m), e = k && olay(m, siraNo(m));
  return ["🎓", "Ustalık", !m ? (diplomalar().length ? `${diplomalar().length} diploma` : "Yakında") : !k ? (oyu(m, ben()) ? `${es()} seçiyor` : "İkisini seç") : e && !e.deleted && e.date >= todayISO() ? (e.date === todayISO() ? "Bu akşam" : new Date(`${e.date}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })) : k.ad];
});
// Ana ekranda yalnız seçim sırası sendeyken ve ustalık akşamında tek satır.
export function ustalikSatiri() {
  const m = ustalikBu(), k = m && kazanan(m), e = k && olay(m, siraNo(m));
  const soz = m && !k && !oyu(m, ben()) ? `${ayAdi(m.ay)} için ikisini seç` : e && !e.deleted && e.date === todayISO() ? `${k.ikon} ${k.ad}, ${e.time || SAAT}` : "";
  return soz ? `<button class="jv-sirada" onclick="kkPanel('ustalik')"><span class="muted">Ustalık</span> <b>🎓</b> <span>${escapeHtml(soz)}</span><span class="muted">›</span></button>` : "";
}
export function ustalikSozu() {
  const m = ustalikBu(), k = m && kazanan(m), e = k && olay(m, siraNo(m)), d = diplomalar();
  return [!m ? "" : !k ? `${ayAdi(m.ay)} için seçim sürüyor` : `${k.ad}, ${siraNo(m)}. akşam${e && !e.deleted ? ` ${e.date} ${e.time}` : ""}`, d.length ? `Diplomalar: ${d.map(x => x.ad).join(", ")}` : ""].filter(Boolean).join(". ");
}
