// Usta Bob'un ekleri: eller dolu kipi (adımlar sesli), ustayla pazarlık, alet kutusu.
import { state, saveLocal, escapeHtml, formatShortDate, todayISO } from "./state.js?v=9.48.10";
import { pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { showToast, parseTrNumber, sadeYazi } from "./ui.js?v=9.48.10";
import { canliAc, canliKip, canliCiz, canliKipi } from "./canli.js?v=9.48.10";
import { oku } from "./eller.js?v=9.48.10";
import { alisveriseEkle } from "./liste.js?v=9.48.10";
import { resimAc, kucult } from "./ev-esya.js?v=9.48.10";
import { getActiveProject, bobSonAdimlar, bobSiradaki, bobAdim, bobFoto, isaretliFoto, aletler, aletVar, bobAlet, askBobQuick } from "./ustabob.js?v=9.48.10";

const ciz = () => { window.kkCiz?.(); window.renderEv?.(); };
const tl = (n) => `${Math.round(n).toLocaleString("tr-TR")} ₺`;

// ---- 24.3 eller dolu ----
const bak = () => { const p = getActiveProject(), m = bobSonAdimlar(p); return m ? { p, m, s: bobSiradaki(p) } : null; };
export function bobEller() {
  const b = bak();
  if (!b) { showToast("Önce Usta Bob'a işi anlat, adımları yazsın."); return; }
  canliAc("usta");
  if (!state.config.geminiKey && b.s) oku(`${b.s.no}. adım. ${b.s.metin}`);
}
// yon: 1 sıradaki, -1 geri
export function bobGit(yon) {
  const b = bak();
  if (!b) return "Olmadı: süren iş yok";
  const n = b.s ? b.s.no - 1 : b.m.adimlar.length;
  if (yon > 0) { if (!b.s) return "İş bitti, son adımdaydık."; bobAdim(b.m.ts, n); } else if (n > 0) bobAdim(b.m.ts, n - 1);
  const s = bobSiradaki(b.p), soz = s ? `${s.no}. adım. ${s.metin}` : "Hepsi bitti, eline sağlık. Vanayı ve sigortayı açmayı unutma.";
  canliCiz();
  if (!state.config.geminiKey) { window.speechSynthesis?.cancel?.(); oku(soz); }
  return soz;
}
export function bobTekrar() { const s = bak()?.s; if (s) { window.speechSynthesis?.cancel?.(); oku(`${s.no}. adım. ${s.metin}`); } }
canliKip("usta", {
  ad: "Usta Bob",
  basla: () => { const s = bak()?.s; return s ? `İş başındayız. ${s.no}. adımı söyle: "${s.metin}"` : "Adımların hepsi bitmiş; tek cümleyle eline sağlık de."; },
  talimat: () => { const b = bak(), m = b?.m; return `BU BİR TAMİR KİPİ. Usta Bob'sun: 25 yıllık, sakin, kısa konuşan usta. Kişinin elleri dolu, telefona dokunamaz.
İŞ: ${b?.p.title || ""}
ADIMLAR:
${(m?.adimlar || []).map((a, i) => `${i + 1}) ${a}`).join("\n")}
ŞU ANKİ ADIM: ${b?.s?.no || "bitti"}
EVDEKİ ALETLER: ${aletler().map(a => a.ad).join(", ") || "bilinmiyor"}
- Her seferinde yalnız bir adım söyle, sonra sus ve bekle. "Sıradaki", "tamam", "oldu" derse usta_adim ile ilerle ve yeni adımı söyle. "Tekrar" derse aynı adımı daha kısa söyle, "geri" derse usta_adim ile dön.
- Soru sorarsa iki kısa cümleyle cevapla, adımı ilerletme.
- Elektrik çarpması, gaz kokusu ya da durmayan su söylerse hemen işi bıraktır: sigortayı ya da vanayı kapattır; gazda düğmelere dokundurmadan pencereyi açtırıp dışarı çıkart ve 187'yi arattır.
- Emin olmadığın ölçüyü uydurma.`; },
  araclar: [{ name: "usta_adim", description: "Tamirde sıradaki adıma geçer ya da geri döner, yeni adımı verir.", parameters: { type: "OBJECT", properties: { git: { type: "STRING", description: "sonraki ya da onceki" } }, required: ["git"] } }],
  yap: (ad, a) => bobGit(/önce|once|geri/i.test(String(a.git)) ? -1 : 1),
  html() {
    const b = bak();
    if (!b) return "<p>Süren iş yok.</p>";
    const f = bobFoto(b.p), foto = b.m.isaret?.length && f.foto && f.fotoTs === b.m.fotoTs ? isaretliFoto(f.foto, b.m.isaret, b.m.isaret.some(x => x.adim === b.s?.no) ? b.s.no : 0) : "";
    return `<small>${escapeHtml(b.p.title)}${b.s ? `, adım ${b.s.no}/${b.s.top}` : ""}</small>${foto}<p class="el-adim">${b.s ? escapeHtml(b.s.metin) : "Hepsi bitti, eline sağlık 🎉"}</p>
      <div class="el-git"><button class="kk-d" ${!b.s || b.s.no > 1 ? "" : "disabled"} onclick="bobGit(-1)">‹ Geri</button>${b.s ? `<button class="kk-d dolu" onclick="bobGit(1)">Sıradaki ›</button>` : `<button class="kk-d dolu" onclick="canliKapat()">Bitir</button>`}</div>${b.s && !state.config.geminiKey ? `<button class="kk-d tam" onclick="bobTekrar()">🔊 Tekrar oku</button>` : ""}`;
  }
});
export const bobKararSor = () => askBobQuick("Bu işi ben mi yapayım, usta mı çağırayım? Zorluğunu, süresini ve bir şeyi bozma ihtimalini söyle, kararı tek cümleyle ver.");
export function bobEksikListeye(i) {
  const m = getActiveProject().messages?.[i], n = m?.eksik?.length ? alisveriseEkle(m.eksik.map(text => ({ text, aisle: "Diğer" }))) : 0;
  showToast(n ? `${n} alet listeye eklendi.` : "Zaten listede.");
}

// ---- 24.4 ustayla pazarlık: teklifler işin içinde durur, p.teklifler [{ id, kim, fiyat, gun }] ----
const HAZIR = [
  { soru: "Bu fiyata malzeme dahil mi, dahilse markası ne?", neden: "En sık sonradan eklenen kalem malzemedir." },
  { soru: "İşin garantisi ne kadar, sorun çıkarsa ücretsiz gelir misin?", neden: "Söz yerine yazı ya da mesaj iste." },
  { soru: "Fiyatta hangi işler yok, sonradan ne çıkabilir?", neden: "Yol, moloz, kırma ve boya çoğu zaman ayrı yazılır." }
];
let paz = { is: "", fiyat: 0, sorular: null, soz: "", bekle: false };
export async function pazarlikSor() {
  const is = (document.getElementById("pzIs")?.value || "").trim().slice(0, 160), fiyat = Math.abs(parseTrNumber(document.getElementById("pzFiyat")?.value || "") || 0), kim = (document.getElementById("pzKim")?.value || "").trim().slice(0, 40);
  if (!is || !fiyat) { showToast("İşi ve ustanın fiyatını yaz."); return; }
  const p = getActiveProject(), id = Date.now();
  p.teklifler = [...(p.teklifler || []), { id, kim: kim || `${(p.teklifler || []).length + 1}. usta`, fiyat, is, gun: todayISO() }].slice(-12);
  p.updatedAt = id; saveLocal(); pushSharedToCloud();
  paz = { is, fiyat, sorular: null, soz: "", bekle: Boolean(state.config.geminiKey) }; ciz();
  if (!state.config.geminiKey) { paz.sorular = HAZIR; ciz(); return; }
  try {
    const c = extractJsonObject(await callGemini([{ text: `Türkiye'de bir ev işi için usta fiyat verdi. İş: ${is}. Verilen fiyat: ${fiyat} TL. Kişi sormadan kabul etmek istemiyor.
Bu işe ÖZEL, fiyatı ya da riski gerçekten değiştirecek üç soru yaz. Genel laf etme. Piyasa fiyatı uydurma, "pahalı" ya da "ucuz" deme: güncel fiyatı bilmiyorsun. soz: ustaya söylenecek nazik, kısa bir pazarlık cümlesi (indirim istemenin somut gerekçesi: malzemeyi kendi almak, peşin, günü esnek).
SADECE JSON: {"sorular":[{"soru":"en çok 16 kelime","neden":"en çok 14 kelime"}],"soz":"en çok 25 kelime"}` }], true, { preferLite: true, maxOutputTokens: 500 }));
    const l = (c?.sorular || []).map(x => ({ soru: String(x?.soru || "").slice(0, 160), neden: String(x?.neden || "").slice(0, 160) })).filter(x => x.soru).slice(0, 3);
    paz.sorular = l.length === 3 ? l : HAZIR; paz.soz = String(c?.soz || "").slice(0, 240);
  } catch { paz.sorular = HAZIR; }
  paz.bekle = false; ciz();
}
export function teklifSil(id) { const p = getActiveProject(); p.teklifler = (p.teklifler || []).filter(x => x.id !== id); p.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(); ciz(); }
panelEkle("ustapazarlik", () => {
  const p = getActiveProject(), l = (p.teklifler || []).slice().sort((a, b) => a.fiyat - b.fiyat), is = paz.is || l.at(-1)?.is || (p.id === "genel" ? "" : p.title);
  return { ad: "💬 Ustayla pazarlık", ic: `<input id="pzIs" maxlength="160" placeholder="İş: banyo bataryası değişecek" value="${escapeHtml(is)}" /><div class="grid-2" style="gap:8px;"><input id="pzFiyat" inputmode="decimal" placeholder="Verdiği fiyat" style="margin:0;" /><input id="pzKim" maxlength="40" placeholder="Usta adı (istersen)" style="margin:0;" /></div>
    <button class="kk-d dolu tam" ${paz.bekle ? "disabled" : ""} onclick="pazarlikSor()">${paz.bekle ? "Düşünüyorum…" : "Üç soruyu ver"}</button>
    ${paz.sorular ? `<div class="pz"><small>${tl(paz.fiyat)} için, kabul etmeden önce sor:</small>${paz.sorular.map((s, i) => `<div><i>${i + 1}</i><p><b>${escapeHtml(s.soru)}</b><small>${escapeHtml(s.neden)}</small></p></div>`).join("")}${paz.soz ? `<p class="pz-soz">“${escapeHtml(paz.soz)}”</p>` : ""}</div>` : ""}
    ${l.length ? `<h4 class="cz-h">${escapeHtml(p.title)}: gelen fiyatlar</h4>${l.map((t, i) => `<div class="kk-is"><div><b>${escapeHtml(t.kim)}</b><small>${escapeHtml(t.is || "")}, ${formatShortDate(t.gun)}</small></div><b>${tl(t.fiyat)}${i === 0 && l.length > 1 ? " ⬇︎" : ""}</b><button class="kk-d" title="Sil" onclick="teklifSil(${t.id})">✕</button></div>`).join("")}` : ""}` };
}, { ortak: true });

// ---- 24.5 alet kutusu ----
let bulunan = null, bakiyor = false;
export async function aletFoto(event) {
  const l = [...(event?.target?.files || [])].slice(0, 4);
  if (event?.target) event.target.value = "";
  if (!l.length || bakiyor) return;
  if (!state.config.geminiKey) { showToast("Fotoğraftan tanımak için Gemini anahtarı gerekli. Elle de ekleyebilirsin."); return; }
  bakiyor = true; ciz();
  try {
    const resim = await Promise.all(l.map(async f => ({ inlineData: { mimeType: "image/jpeg", data: kucult(await resimAc(f), 1280, 0.8).split(",")[1] } })));
    const c = extractJsonObject(await callGemini([{ text: `Fotoğraftaki el aletlerini ve tamir malzemelerini Türkçe, nalburun anlayacağı kısa adlarla say. Yalnız net gördüğünü yaz; ölçüsü okunuyorsa ekle ("8 mm beton matkap ucu"). Aynısından birkaç tane varsa bir kez yaz. SADECE JSON: {"aletler":["Yıldız tornavida"]}` }, ...resim], true, { fast: true, maxOutputTokens: 700 }));
    const yeni = [...new Map((c?.aletler || []).map(a => String(a || "").trim().slice(0, 60)).filter(Boolean).map(a => [sadeYazi(a), a])).values()].filter(a => !aletVar(a)).slice(0, 40);
    bulunan = yeni.map(ad => ({ ad, al: true }));
    if (!yeni.length) { bulunan = null; showToast(c?.aletler?.length ? "Bunların hepsi zaten kutuda." : "Alet göremedim. Daha yakından ve aydınlıkta dene."); }
  } catch { showToast("Fotoğrafa şu an bakamadım, birazdan yeniden dene.", { type: "error" }); }
  bakiyor = false; ciz();
}
export function aletTik(i) { if (bulunan?.[i]) { bulunan[i].al = !bulunan[i].al; ciz(); } }
export function aletKaydet() { const l = (bulunan || []).filter(x => x.al && !aletVar(x.ad)); bulunan = null; l.forEach(x => bobAlet(x.ad)); ciz(); showToast(`🧰 ${l.length} alet kutuya girdi. Tarifler artık bunlarla yazılacak.`, { type: "success" }); }
export function aletEkle() { const i = document.getElementById("aletAd"), ad = (i?.value || "").trim(); if (!ad) return; i.value = ""; if (!aletVar(ad)) bobAlet(ad); ciz(); }
export function aletCikar(ad) { bobAlet(ad); ciz(); showToast(`${ad} çıkarıldı.`, { undoLabel: "Geri al", onUndo: () => { bobAlet(ad); ciz(); } }); }
panelEkle("aletkutusu", () => {
  const l = aletler();
  return { ad: "🧰 Alet kutusu", ic: `<div class="ak-kutu"><div class="ak-kulp"></div><div class="ak-ic">${l.length ? l.map(a => `<button data-a="${escapeHtml(a.ad)}" onclick="aletCikar(this.dataset.a)">${escapeHtml(a.ad)}<i>✕</i></button>`).join("") : "<p>Kutu boş. Aletlerini yere ya da masaya diz, bir kez fotoğrafını çek. Usta Bob tarifleri yalnız onlarla yazar.</p>"}</div></div>
    ${bulunan ? `<h4 class="cz-h">Bunları gördüm</h4><div class="cz-cip">${bulunan.map((x, i) => `<button class="${x.al ? "dolu" : ""}" onclick="aletTik(${i})">${x.al ? "✓ " : ""}${escapeHtml(x.ad)}</button>`).join("")}</div><button class="kk-d dolu tam" onclick="aletKaydet()">Seçtiklerimi kutuya koy</button>` : `<label class="kk-d dolu tam ak-foto">${bakiyor ? "Aletlere bakıyorum…" : "📸 Aletlerin fotoğrafını çek"}<input type="file" accept="image/*" multiple hidden onchange="aletFoto(event)" ${bakiyor ? "disabled" : ""} /></label>`}
    <div class="row" style="gap:8px;margin-top:10px;"><input id="aletAd" maxlength="60" placeholder="Elle ekle: su terazisi" enterkeyhint="done" onkeydown="if(event.key==='Enter')aletEkle()" style="flex:1;margin:0;" /><button class="kk-d" onclick="aletEkle()">Ekle</button></div>` };
}, { ortak: true });
