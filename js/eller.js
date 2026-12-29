// Eller serbest kipler: mutfakta tarif, salonda koç. Ses canli.js'ten gelir; ses yoksa düğmeler aynı işi yapar.
import { escapeHtml } from "./state.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { canliAc, canliKip, canliKipi, canliHaber, canliCiz } from "./canli.js?v=9.48.10";
import { tarifGetir, tarifBul } from "./mutfak.js?v=9.48.10";
import { gecHaberEkle } from "./notify.js?v=9.48.10";
import { registerKocHooks, isKocActive, kocDurum, canliOzet, kocPuan } from "./koc.js?v=9.48.10";
import { odakYaz, odakBitti, siradakiSetler } from "./odak.js?v=9.48.10";
import { kocDinlen } from "./spor.js?v=9.48.10";
import { huyOku } from "./jarvis-huy.js?v=9.48.10";

const KAYIT = "arslanlife_mutfak";
const kisa = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
const sureYaz = (ms) => { const sn = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, "0")}`; };

// ---- ses ----
let ctx = null;
export function zilHazirla() { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch {} }
export function zil() {
  if (!ctx) return;
  [0, 0.25, 0.5, 1, 1.25, 1.5].forEach(t => {
    const o = ctx.createOscillator(), g = ctx.createGain(), b = ctx.currentTime + t;
    o.frequency.value = 988;
    g.gain.setValueAtTime(0.25, b);
    g.gain.exponentialRampToValueAtTime(0.001, b + 0.2);
    o.connect(g).connect(ctx.destination);
    o.start(b);
    o.stop(b + 0.21);
  });
}
export function oku(metin) {
  if (canliHaber(metin) || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(metin);
  u.lang = "tr-TR";
  window.speechSynthesis.speak(u);
}

// ---- mutfak: { ad, malzeme, adimlar, i, sayaclar: [{ id, ad, bitis }] }, telefon kapanırsa kaldığı yerden sürer ----
let m = null, saat = 0;
try { const k = JSON.parse(localStorage.getItem(KAYIT)); if (k?.adimlar && Date.now() - k.ts < 4 * 3600000) m = k; } catch {}
function sakla() {
  try { if (m) localStorage.setItem(KAYIT, JSON.stringify({ ...m, ts: Date.now() })); else localStorage.removeItem(KAYIT); } catch {}
}
export function mutfakEller(kaynak = "", id = "") {
  if (kaynak) {
    const y = tarifBul(kaynak, id);
    if (!y) return;
    window.kokuSal?.(y.ad);
    if (!y.adimlar.length) {
      showToast("Tarifi yazıyorum, hazır olunca tekrar dokun.");
      tarifGetir(kaynak, id)?.then(() => { if (tarifBul(kaynak, id)?.adimlar.length) showToast("📖 Tarif hazır, 👩‍🍳 Pişirelim'e dokun."); });
      return;
    }
    if (m?.ad !== y.ad) m = { ad: y.ad, malzeme: y.malzeme, adimlar: y.adimlar, i: 0, sayaclar: m?.sayaclar || [] };
  }
  if (!m) return;
  zilHazirla();
  sakla();
  saatKur();
  canliAc("mutfak");
}
export const mutfakYarim = () => (m && canliKipi() !== "mutfak" ? { ad: m.ad, i: m.i + 1, n: m.adimlar.length } : null);
export function mutfakAdim(n) {
  if (!m) return;
  m.i = Math.max(0, Math.min(m.adimlar.length - 1, n));
  sakla();
  canliCiz();
}
export function mutfakSayac(dk, ad = "") {
  const d = Number(dk);
  if (!m || !(d > 0 && d <= 600)) return "";
  const s = { id: Date.now(), ad: kisa(ad, 40) || `${m.i + 1}. adım`, bitis: Date.now() + d * 60000 };
  m.sayaclar.push(s);
  sakla();
  saatKur();
  canliCiz();
  return `${s.ad} için ${d} dakika kuruldu`;
}
export function mutfakSayacSil(id) { if (m) { m.sayaclar = m.sayaclar.filter(s => s.id !== id); sakla(); canliCiz(); } }
export function mutfakBitir() { m = null; sakla(); window.canliKapat(); }
function saatKur() { clearInterval(saat); if (m?.sayaclar.length) saat = setInterval(tik, 500); }
function tik() {
  const biten = (m?.sayaclar || []).filter(s => s.bitis <= Date.now());
  if (biten.length) {
    m.sayaclar = m.sayaclar.filter(s => s.bitis > Date.now());
    sakla();
    saatKur();
    zil();
    biten.forEach(s => { showToast(`⏰ ${s.ad}: süre doldu`, { duration: 8000 }); oku(`${s.ad}, süre doldu.`); });
    canliCiz();
    return;
  }
  (m?.sayaclar || []).forEach(s => { const e = document.querySelector(`[data-sayac="${s.id}"]`); if (e) e.textContent = sureYaz(s.bitis - Date.now()); });
}
const sureler = (t) => [...String(t).matchAll(/(\d+)(?:\s*(?:-|–|ila|ile)\s*(\d+))?\s*(dakika|dk|saat)/gi)].map(x => Number(x[2] || x[1]) * (/saat/i.test(x[3]) ? 60 : 1)).filter(d => d > 0 && d <= 600).slice(0, 2);
gecHaberEkle("mutfak", () => (m?.sayaclar || []).map(s => ({ kimlik: String(s.id), an: s.bitis, baslik: `⏰ ${s.ad}`, metin: `${m.ad}: süre doldu, ocağa bak.` })));

canliKip("mutfak", {
  ad: "Mutfak",
  basla: () => `Mutfaktayız: "${m.ad}". ${m.i ? `${m.i + 1}. adımdayız, oradan devam et.` : "Tek cümleyle selam ver, malzemeler hazır mı diye sor."}`,
  talimat: () => `BU BİR MUTFAK KİPİ. Kişinin elleri dolu; ekrana dokunmadan yemek yapacak.
YEMEK: ${m.ad}
MALZEME: ${m.malzeme.join(", ")}
ADIMLAR:
${m.adimlar.map((a, i) => `${i + 1}) ${a}`).join("\n")}
ŞU ANKİ ADIM: ${m.i + 1}
- Her seferinde yalnız bir adım söyle, sonra sus ve bekle. "Tamam", "geç", "sonraki", "oldu" derse tarif_adim ile ilerle ve yeni adımı söyle. "Tekrar", "kaç gramdı" derse cevapla.
- Adımda süre varsa sayaç kurmayı öner; kişi süre söylerse hemen sayac aracını çağır.
- Eksik malzeme derse evde bulunabilecek bir yerine geçen söyle. Bitince "eline sağlık" de ve yedikleri zaman öğüne yazabileceğini hatırlat.
- "Tuzlu oldu", "dibi tuttu" gibi bir kaza söylerse önce ocağı kısmasını, sonra iki kısa cümleyle ne yapacağını söyle. Yağ alev aldıysa su dökmemesini, kapakla kapatmasını söyle.
- Et, tavuk, balık ve yumurtada tam pişmeyi hatırlat; kesin olmayan süre uydurma.`,
  araclar: [
    { name: "tarif_adim", description: "Tarifte ilerler ya da geri döner, yeni adımı verir.", parameters: { type: "OBJECT", properties: { git: { type: "STRING", description: "sonraki, onceki ya da adım numarası" } }, required: ["git"] } },
    { name: "sayac", description: "Mutfak sayacı kurar.", parameters: { type: "OBJECT", properties: { dakika: { type: "NUMBER" }, ad: { type: "STRING", description: "ne için: pilav, fırın" } }, required: ["dakika"] } },
    { name: "sayac_iptal", description: "Süren sayacı iptal eder.", parameters: { type: "OBJECT", properties: { ad: { type: "STRING" } }, required: ["ad"] } }
  ],
  yap(ad, a) {
    if (ad === "sayac") return mutfakSayac(a.dakika, a.ad) || "Olmadı: süre anlaşılmadı";
    if (ad === "sayac_iptal") {
      const s = m.sayaclar.find(x => x.ad.toLocaleLowerCase("tr-TR").includes(String(a.ad || "").toLocaleLowerCase("tr-TR")));
      if (!s) return `Olmadı: böyle bir sayaç yok. Sürenler: ${m.sayaclar.map(x => x.ad).join(", ") || "yok"}`;
      mutfakSayacSil(s.id);
      return `${s.ad} sayacı iptal edildi`;
    }
    const g = String(a.git || "sonraki"), n = parseInt(g, 10), son = m.i === m.adimlar.length - 1;
    if (!n && !/önce|once|geri/i.test(g) && son) return "Son adımdaydık, tarif bitti.";
    mutfakAdim(n ? n - 1 : /önce|once|geri/i.test(g) ? m.i - 1 : m.i + 1);
    return `Adım ${m.i + 1}/${m.adimlar.length}: ${m.adimlar[m.i]}`;
  },
  html() {
    if (!m) return "";
    const son = m.i === m.adimlar.length - 1;
    return `<small>${escapeHtml(m.ad)}, adım ${m.i + 1}/${m.adimlar.length}</small><p class="el-adim">${escapeHtml(m.adimlar[m.i])}</p>
      <div class="kk-dugmeler">${sureler(m.adimlar[m.i]).map(d => `<button class="kk-d" onclick="mutfakSayac(${d})">⏱️ ${d} dk kur</button>`).join("")}</div>
      ${m.sayaclar.map(s => `<div class="el-sayac"><span>${escapeHtml(s.ad)}</span><b data-sayac="${s.id}">${sureYaz(s.bitis - Date.now())}</b><button class="kk-d" title="Sayacı sil" onclick="mutfakSayacSil(${s.id})">✕</button></div>`).join("")}
      <div class="el-git"><button class="kk-d" ${m.i ? "" : "disabled"} onclick="mutfakAdim(${m.i - 1})">‹ Geri</button><button class="kk-d dolu" onclick="${son ? "mutfakBitir()" : `mutfakAdim(${m.i + 1})`}">${son ? "Bitti, afiyet olsun" : "Sonraki ›"}</button></div>
      <button class="kk-d tam" onclick="canliKapat();kkPanel('kurtar')">Bir şey ters gitti</button><details><summary>Malzemeler</summary>${m.malzeme.map(x => `<div>${escapeHtml(x)}</div>`).join("")}</details>`;
  }
});

// ---- salon ----
export function kocCanli() { if (isKocActive()) canliAc("spor"); }
let yaziyor = false; // iş aracı çalışırken koçun sözü sonuçla birlikte gider, iki kez söylenmez
registerKocHooks({ haber: (t) => canliKipi() === "spor" && (yaziyor || canliHaber(t)) });
canliKip("spor", {
  ad: "Koç", kucuk: true,
  basla: () => "Antrenmandayız. Sıradaki seti tek cümleyle söyle.",
  talimat: () => `BU BİR ANTRENMAN KİPİ. Koç JR sensin: kısa, net, itici. ${["Nazik ol, zorlama.", "Hedefini hatırlat, oyalanırsa söyle.", "Mazeret kabul etme ama hakaret etme."][huyOku().itme]}
${canliOzet() || ""}
SIRADAKİ: ${siradakiSetler().map(s => `${s.ad}: ${s.kg ? `${s.kg} kg × ` : ""}${s.tekrar} tekrar`).join(" + ") || "yok"}
- Kişi seti bitirdiğini söylerse ("10 yaptım", "bitti", "60'la 8") set_bitti çağır. Kilo söylemezse boş bırak, plandaki kullanılır. Tekrar söylemediyse sor.
- "Zordu", "kolaydı" derse his alanına yaz. "Biraz daha", "hazırım" derse dinlenme aracını kullan.
- Set sırasında konuşma, soru sorma. Göğüs ağrısı, baş dönmesi ya da keskin ağrı söylerse antrenmanı durdurmasını iste, gerekirse 112 de.`,
  araclar: [
    { name: "set_bitti", description: "Sıradaki seti yapıldı işaretler, dinlenmeyi başlatır.", parameters: { type: "OBJECT", properties: { tekrar: { type: "STRING", description: "tekrar; süpersette sırayla virgülle: 10,12" }, kg: { type: "STRING", description: "kilo; süpersette sırayla virgülle" }, his: { type: "STRING", description: "kolay, tam ya da zor" } }, required: ["tekrar"] } },
    { name: "dinlenme", description: "Dinlenmeye süre ekler ya da bitirir.", parameters: { type: "OBJECT", properties: { saniye: { type: "NUMBER", description: "eklenecek saniye, bitirmek için 0" } }, required: ["saniye"] } }
  ],
  yap(ad, a) {
    if (!isKocActive()) return "Olmadı: süren antrenman yok";
    if (ad === "dinlenme") { const n = Math.max(0, Math.min(300, Number(a.saniye) || 0)); kocDinlen(n); return n ? `${n} saniye eklendi` : "Dinlenme bitti"; }
    const l = siradakiSetler(), bol = (v) => String(v || "").split(/[,;+]/).map(x => parseFloat(x.replace(",", ".")) || 0), t = bol(a.tekrar), k = bol(a.kg);
    if (!l.length) return "Olmadı: yapılacak set kalmadı";
    if (!t[0] || t[0] > 100) return "Olmadı: tekrar sayısı anlaşılmadı";
    l.forEach((s, i) => { odakYaz(s.iIdx, "reps", t[i] || t[0]); if (k[i]) odakYaz(s.iIdx, "kg", k[i]); });
    yaziyor = true;
    try { odakBitti(); if (["kolay", "tam", "zor"].includes(a.his)) kocPuan(a.his); } finally { yaziyor = false; }
    const d = kocDurum();
    return `Yazıldı: ${l.map((s, i) => `${s.ad} ${k[i] || s.kg || ""} × ${t[i] || t[0]}`).join(", ")}. ${d.text} Sırada: ${siradakiSetler().map(s => s.ad).join(" + ") || "yok, antrenman bitti"}`;
  },
  html() {
    const d = isKocActive() ? kocDurum() : null;
    return d ? `<small>${escapeHtml(d.baslik)}</small><p>${escapeHtml(d.text)} <b id="elSaat">${d.saat}</b></p>` : `<p>Süren antrenman yok.</p>`;
  }
});
setInterval(() => { if (canliKipi() === "spor") { const e = document.getElementById("elSaat"), d = isKocActive() ? kocDurum() : null; if (e && d) e.textContent = d.saat; } }, 1000);
