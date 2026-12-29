// "Biliyor muydun" destesi: önde soru, arkada cevap. Bilgiler Vikipedi yazılarından çıkarılır, her kartın kaynağı yazılıdır.
// Deste telefonda durur (arslanlife_dunyam_kart); yalnız sevilen bilgi ortak şehir kaydına (`bilgi`) yazılır.
import { state, escapeHtml } from "./state.js?v=9.48.10";
import { fetchWithTimeout, sadeYazi, showToast } from "./ui.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";
import { ulkeAdi, bayrak } from "./dunya.js?v=9.48.10";

const DEPO = "arslanlife_dunyam_kart", SINIR = 700;
// { kart: [{ id, sehir, tur, soru, cevap, konu, url, ok }], konu: { "<şehir>": [bakılmış konular] } }
let depo = null, kapsam = "", sira = 0, liste = [], arka = false, mesgul = false, hata = "", sehirOku = () => [], sevKaydet = () => {};
export function kartKur(oku, sev) { sehirOku = oku; sevKaydet = sev; }
const ac = () => { if (!depo) { try { depo = JSON.parse(localStorage.getItem(DEPO)); } catch { /* bozuksa boş başlar */ } if (!Array.isArray(depo?.kart)) depo = { kart: [], konu: {} }; } return depo; };
function sakla() {
  // Yer dolmasın diye önce okunmuş eski kartlar düşer.
  while (depo.kart.length > SINIR) { const i = depo.kart.findIndex(k => k.ok); depo.kart.splice(i < 0 ? 0 : i, 1); }
  try { localStorage.setItem(DEPO, JSON.stringify(depo)); } catch { depo.kart.splice(0, 100); }
}
const TUR = { tarih: "🏛️ Tarih", lezzet: "🍽️ Lezzet", gelenek: "🎭 Gelenek", yapi: "🧱 Yapı", insan: "🧑‍🎨 İnsan", garip: "🤯 Garip ama gerçek", doga: "🌿 Doğa" };
const kapsamda = () => { const v = new Set(sehirOku().map(s => s.id)); return kapsam ? ac().kart.filter(k => k.sehir === kapsam) : ac().kart.filter(k => v.has(k.sehir)); };

// Şehrin kendisi, işaretli yerleri, lezzetleri, ülkenin mutfağı ve kültürü: sırayla hepsine bakılır.
export function siradakiKonular(s, bakilan) {
  const u = ulkeAdi(s.kod), l = [s.ad, ...(s.yer || []).flatMap((y, i) => [`${y.ad} ${s.ad}`, ...(s.tat?.[i] ? [s.tat[i].ad] : [])]), ...(s.tat || []).slice((s.yer || []).length).map(t => t.ad), `${u} mutfağı`, `${s.ad} tarihi`, `${u} kültürü`, u];
  return [...new Set(l)].filter(k => !bakilan.includes(k));
}
async function vikipedi(konu, dil) {
  const j = await (await fetchWithTimeout(`https://${dil}.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=1&gsrsearch=${encodeURIComponent(konu)}&prop=extracts|info&inprop=url&explaintext=1&exlimit=1&redirects=1`, {}, 10000)).json(), p = Object.values(j?.query?.pages || {})[0];
  return p?.extract ? { baslik: p.title, metin: p.extract, url: p.fullurl } : null;
}
async function yaziBul(konu) {
  const tr = await vikipedi(konu, "tr").catch(() => null);
  if (tr && tr.metin.length > 2500) return tr;
  const en = await vikipedi(konu, "en").catch(() => null);
  return en && en.metin.length > (tr?.metin.length || 0) ? en : tr;
}
async function getir() {
  if (mesgul) return;
  const d = ac(), adaylar = sehirOku().filter(s => !kapsam || s.id === kapsam);
  // Karışık destede en az kartı olan şehir önce doldurulur.
  const say = (s) => d.kart.filter(k => k.sehir === s.id).length, s = [...adaylar].sort((a, b) => say(a) - say(b)).find(x => siradakiKonular(x, d.konu[x.id] || []).length);
  if (!s) { hata = adaylar.length ? "Bu destenin sonuna geldin." : ""; return; }
  if (!state.config.geminiKey) { hata = "Kartlar için Ayarlar'a Gemini anahtarı gerekli."; return; }
  mesgul = true; hata = "";
  const bak = siradakiKonular(s, d.konu[s.id] || []).slice(0, 2);
  try {
    const yazi = (await Promise.all(bak.map(yaziBul))).filter(y => y && y.metin.length > 400);
    if (yazi.length) {
      const p = extractJsonObject(await callGemini(`Aşağıdaki yazılardan ${s.ad} (${ulkeAdi(s.kod)}) gezen meraklı bir çift için bilgi kartları çıkar.
Kurallar: Yalnız yazıda geçen bilgi, dışından bir şey ekleme. Şaşırtan, anlatılası ayrıntıları seç; nüfus, yüzölçümü, idari bilgi alma. "soru" merak uyandırsın, en çok 14 kelime, cevabı ele vermesin. "cevap" en çok 45 kelime, sade Türkçe. Yazı ${s.ad} ya da ${ulkeAdi(s.kod)} ile ilgili değilse o yazıdan kart çıkarma. Yazı başına 6 ile 9 kart.
SADECE JSON: {"kartlar":[{"y":yazı numarası,"tur":"${Object.keys(TUR).join("|")}","soru":"","cevap":""}]}
${yazi.map((y, i) => `--- YAZI ${i + 1}: ${y.baslik}\n${y.metin.slice(0, 11000)}`).join("\n")}`, true, { maxOutputTokens: 4000 })) || {};
      const m = (x, n) => String(x || "").replace(/\s+/g, " ").trim().slice(0, n), var_ = new Set(d.kart.filter(k => k.sehir === s.id).map(k => sadeYazi(k.soru))), an = Date.now();
      (Array.isArray(p.kartlar) ? p.kartlar : []).forEach((k, i) => {
        const y = yazi[Number(k?.y) - 1], soru = m(k?.soru, 140), cevap = m(k?.cevap, 420);
        if (!y || !soru || !cevap || var_.has(sadeYazi(soru)) || konuMu(`${soru} ${cevap}`)) return;
        var_.add(sadeYazi(soru));
        d.kart.push({ id: `${an}-${i}`, sehir: s.id, tur: TUR[k.tur] ? k.tur : "garip", soru, cevap, konu: y.baslik, url: y.url });
      });
    } else if (navigator.onLine === false) throw new Error("çevrimdışı");
    d.konu[s.id] = [...(d.konu[s.id] || []), ...bak];
    sakla();
  } catch (e) { console.warn("Bilgi kartı:", e); hata = "Yeni kart gelmedi. Yeniden dene."; }
  finally {
    mesgul = false;
    ekle();
    cizKart();
  }
}
// Okunmamışlar önce ve karışık; gösterilmiş kartların sırası değişmez.
function ekle() {
  const v = new Set(liste.map(k => k.id)), yeni = kapsamda().filter(k => !k.ok && !v.has(k.id)).map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  liste.push(...yeni);
}
export function kartKapsam(id) {
  if (id === kapsam && liste.length) return;
  kapsam = id; liste = []; sira = 0; arka = false; hata = "";
  ekle();
}
const sevildi = (k) => sehirOku().find(s => s.id === k.sehir)?.bilgi?.includes(k.cevap);
function icerik() {
  if (liste.length - sira < 4 && !mesgul && !hata && sehirOku().length) setTimeout(() => { if (document.getElementById("dmKart")) { getir(); cizKart(); } }, 0);
  const k = liste[sira], s = k && sehirOku().find(x => x.id === k.sehir), okunan = kapsamda().filter(x => x.ok).length;
  const ust = `<div class="row" style="margin-bottom:9px;"><b>💡 Biliyor muydun?</b><span class="muted">${okunan} kart okudun</span></div>`;
  if (!k) return `${ust}<div class="dk-bos">${hata || "Kartlar hazırlanıyor…"}${hata && !hata.startsWith("Bu deste") ? `<button class="btn btn-sm btn-cyan" onclick="kartYenile()">Dene</button>` : ""}${hata && okunan ? `<button class="btn btn-sm btn-ghost" onclick="kartBastan()">Baştan oku</button>` : ""}</div>`;
  return `${ust}<div class="dk-kart t-${k.tur} ${arka ? "arka" : ""}" id="dkKart" onclick="kartCevir()" role="button" aria-label="${arka ? "Sonraki kart" : "Cevabı gör"}">
      <div class="dk-yuz on"><small>${TUR[k.tur]}</small><p>${escapeHtml(k.soru)}</p><small>${s ? `${bayrak(s.kod)} ${escapeHtml(s.ad)}` : ""}<span>Çevir ↻</span></small></div>
      <div class="dk-yuz ar"><p>${escapeHtml(k.cevap)}</p><small><a href="${escapeHtml(k.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Vikipedi: ${escapeHtml(k.konu)}</a></small></div></div>
    <div class="dk-alt"><button onclick="kartGit(-1)" ${sira ? "" : "disabled"} aria-label="Önceki kart">‹</button><button onclick="kartSev()" aria-label="Sevdim">${sevildi(k) ? "❤️" : "🤍"}</button><button class="genis" onclick="kartGit(1)">Sıradaki ›</button></div>`;
}
export const kartHtml = () => (sehirOku().length ? `<div class="card" id="dmKart" data-kaymaz>${icerik()}</div>` : "");
export function cizKart() { const e = document.getElementById("dmKart"); if (e) { e.innerHTML = icerik(); } }
export function kartCevir() {
  if (arka) { kartGit(1); return; }
  const k = liste[sira];
  if (!k) return;
  arka = true;
  document.getElementById("dkKart")?.classList.add("arka");
  navigator.vibrate?.(8);
  if (!k.ok) { k.ok = 1; sakla(); }
}
export function kartGit(yon) {
  const y = sira + yon;
  if (y < 0 || y > liste.length) return;
  sira = y; arka = false;
  cizKart();
}
export function kartSev() { const k = liste[sira]; if (!k) return; sevKaydet(k.sehir, k.cevap); if (sevildi(k)) showToast("❤️ Şehrin sevdiklerine eklendi."); cizKart(); }
export function kartYenile() { hata = ""; getir(); cizKart(); }
export function kartBastan() { kapsamda().forEach(k => { delete k.ok; }); sakla(); liste = []; sira = 0; arka = false; ekle(); cizKart(); }

let bas = null;
document.addEventListener("touchstart", (e) => { const t = e.touches[0]; bas = e.touches.length === 1 && e.target.closest?.("#dkKart") && t.clientX > 36 ? [t.clientX, t.clientY] : null; }, { passive: true });
document.addEventListener("touchend", (e) => {
  if (!bas) return;
  const t = e.changedTouches[0], dx = t.clientX - bas[0], dy = Math.abs(t.clientY - bas[1]);
  bas = null;
  if (Math.abs(dx) > 55 && dy < Math.abs(dx) * 0.6) kartGit(dx < 0 ? 1 : -1);
}, { passive: true });
