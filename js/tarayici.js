// Tarayıcı: fotoğraf(lar) ya da yazı verilir, ne olduğunu kendisi anlar. Üründe internetten güncel fiyat ve yoruma bakar.
// Sonuçlar jarvis.tarama içinde (yalnız kişi); "Eşime gönder" denenler shared.tarama içinde durur. Fotoğraf saklanmaz.
import { state, saveLocal, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { internetteAra } from "./internet.js?v=9.48.10";
import { eseBildir } from "./jarvis-beyin.js?v=9.48.10";
import { konuMu, metinSuz } from "./suzgec.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";

const EN_COK_SAYFA = 6;
const IKON = { urun: "🛍️", belge: "📄", ilan: "🏷️", diger: "🔎" };
let sayfalar = [], durum = "", yazi = "", acik = "", ciz = () => {};
export function tarayiciKur(fn) { ciz = fn; }

export function fotografKucult(file, maxDim = 1024, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("img failed"));
      img.onload = () => {
        const r = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * r);
        canvas.height = Math.round(img.height * r);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({ base64: canvas.toDataURL("image/jpeg", quality).split(",")[1], mimeType: "image/jpeg" });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const sustur = (x) => x && !x.deleted && x.metin && !konuMu(`${x.baslik} ${x.metin} ${x.net || ""}`);
const benim = () => (Array.isArray(state.jarvis?.tarama) ? state.jarvis.tarama : []).filter(sustur);
// Gönderdiğim zaten kendi listemde durur; ortak listeden yalnız eşin gönderdiği gösterilir.
const esten = () => (Array.isArray(state.shared.tarama) ? state.shared.tarama : []).filter(x => sustur(x) && x.by !== profileDisplayName());
const hepsi = () => [...benim(), ...esten()].sort((a, b) => b.id - a.id);
const bul = (id) => hepsi().find(x => x.id === id);

export async function taraFoto(inp) {
  const l = [...(inp?.files || [])], bos = EN_COK_SAYFA - sayfalar.length;
  yazi = document.getElementById("taraYazi")?.value ?? yazi;
  if (l.length > bos) showToast(`En çok ${EN_COK_SAYFA} fotoğraf olur.`);
  for (const f of l.slice(0, bos)) {
    // Belge yazısı okunaklı kalsın diye ürün fotoğrafından büyük tutulur.
    try { sayfalar.push(await fotografKucult(f, 1600, 0.8)); } catch { showToast("Fotoğraflardan biri açılamadı.", { type: "error" }); }
  }
  ciz();
}
export function taraSayfaSil(i) { yazi = document.getElementById("taraYazi")?.value ?? yazi; sayfalar.splice(i, 1); ciz(); }

const metinOku = (s, n) => metinSuz(String(s || "").replace(/\*\*|^#+\s*/gm, "").trim()).slice(0, n);
function sakla(k) {
  state.jarvis.tarama = [k, ...(state.jarvis.tarama || [])].slice(0, 30);
  acik = k.id;
  saveLocal();
  pushPersonalToCloud();
}
const hataSozu = (e) => (/NO_KEY/.test(e?.message) ? "Ayarlar'a Gemini anahtarı gerekli." : "Şu an bakamadım, biraz sonra yine dene.");

export async function taraBaslat() {
  if (durum) return;
  yazi = (document.getElementById("taraYazi")?.value || "").trim();
  if (!sayfalar.length && !yazi) { showToast("Fotoğraf çek ya da ne olduğunu yaz.", { type: "error" }); return; }
  durum = "Bakıyorum…"; ciz();
  try {
    const istem = `${sayfalar.length > 1 ? `Bu ${sayfalar.length} fotoğraf aynı şeyin sayfaları, sırayla ve birlikte oku. ` : ""}${yazi ? `Kişinin notu: "${yazi.slice(0, 3000)}". ` : ""}Önce bunun ne olduğunu anla, sonra Türkçe, sade ve kısa yaz.
tur "urun": satın alınacak ya da sahip olunan bir ürün. metin: bilinen sorunları, kime uygun olduğu, benzer bütçede 2 seçenek. Fiyat yazma, fiyatı ayrıca arayacağım. ara: internette aranacak marka ve model; emin değilsen boş bırak.
tur "belge": sözleşme, fatura, poliçe, kullanım koşulu, resmi yazı. metin: ne belgesi olduğu, önemli tarih ve tutarlar, kişinin aleyhine olabilecek en önemli 3 madde ve nerede yazdığı. Belgede yazmayanı uydurma, okunmayan yeri söyle. ara: boş.
tur "diger": başka her şey. metin: ne olduğu ve işe yarayacak 2-3 bilgi. ara: boş.
Yalnız JSON ver: {"tur":"urun|belge|diger","baslik":"en çok 60 karakter","ara":"","metin":"satır satır düz yazı"}`;
    const ham = await callGemini([{ text: istem }, ...sayfalar.map(s => ({ inlineData: { mimeType: s.mimeType, data: s.base64 } }))], true);
    const r = typeof ham === "string" ? extractJsonObject(ham) : ham, tur = IKON[r?.tur] && r.tur !== "ilan" ? r.tur : "diger";
    const k = { id: Date.now(), tur, baslik: metinOku(r?.baslik, 60) || "Tarama", metin: metinOku(r?.metin, 3000), net: "", kaynak: [] };
    if (!k.metin || konuMu(k.baslik)) throw new Error("boş cevap");
    const ara = String(r?.ara || "").trim().slice(0, 100);
    if (tur === "urun" && ara && !konuMu(ara)) {
      durum = "İnternetten güncel fiyatına bakıyorum…"; ciz();
      try {
        const n = await internetteAra(`${ara} Türkiye'de şu an kaç lira, hangi mağazalarda? Kullanan kişiler en çok neyi beğeniyor, neden şikâyet ediyor?`, { sorgu: `${ara} fiyatı ve kullanıcı yorumları` });
        k.net = metinOku(n.metin, 1500);
        k.kaynak = (n.kaynak || []).slice(0, 4);
      } catch { k.net = "Güncel fiyata şu an bakamadım."; }
    }
    sakla(k);
    sayfalar = []; yazi = "";
  } catch (e) { console.warn("Tarayıcı:", e?.message); showToast(hataSozu(e), { type: "error" }); }
  durum = ""; ciz();
}

export async function taraIlan(id) {
  const x = bul(id);
  if (!x || durum) return;
  yazi = document.getElementById("taraYazi")?.value ?? yazi;
  const hal = prompt("Durumu nasıl? (örn. 6 ay kullanıldı, kutusu var, çiziksiz)", "");
  if (hal === null) return;
  durum = "İlanı yazıyorum…"; ciz();
  try {
    const net = await internetteAra(`${x.baslik} Türkiye'de ikinci el kaç liraya satılıyor?`, { sorgu: `${x.baslik} ikinci el fiyatı` }).catch(() => null);
    const ham = await callGemini([{ text: `"${x.baslik}" için Türkçe ikinci el ilanı yaz. Durumu: "${hal.slice(0, 300) || "belirtilmedi"}". ${net ? `İnternetten bulunan fiyat bilgisi: ${net.metin.slice(0, 800)}. ` : "Güncel fiyat bulunamadı, fiyat yazma. "}Bilmediğin özelliği uydurma. Yalnız JSON ver: {"baslik":"ilan başlığı, en çok 60 karakter","metin":"4-5 kısa satır açıklama","fiyat":"${net ? "önerilen fiyat aralığı" : ""}"}` }], true);
    const r = typeof ham === "string" ? extractJsonObject(ham) : ham, metin = metinOku(r?.metin, 2000);
    if (!metin) throw new Error("boş cevap");
    sakla({ id: Date.now(), tur: "ilan", baslik: metinOku(r.baslik, 60) || x.baslik, metin, net: net && r.fiyat ? `Önerilen fiyat: ${metinOku(r.fiyat, 120)}` : "", kaynak: (net?.kaynak || []).slice(0, 4) });
  } catch (e) { console.warn("İlan:", e?.message); showToast(hataSozu(e), { type: "error" }); }
  durum = ""; ciz();
}
export function taraAc(id) { yazi = document.getElementById("taraYazi")?.value ?? yazi; acik = acik === id ? "" : id; ciz(); }
export function taraKopyala(id) {
  const x = bul(id);
  if (x) navigator.clipboard?.writeText(x.tur === "ilan" ? `${x.baslik}\n\n${x.metin}` : [x.baslik, x.net, x.metin].filter(Boolean).join("\n\n")).then(() => showToast("Kopyalandı.", { type: "success" })).catch(() => showToast("Kopyalanamadı.", { type: "error" }));
}
export function taraGonder(id) {
  const x = benim().find(y => y.id === id);
  if (!x || x.giden) return;
  if (!Array.isArray(state.shared.tarama)) state.shared.tarama = [];
  state.shared.tarama = [{ ...x, by: profileDisplayName(), updatedAt: Date.now(), deleted: false }, ...state.shared.tarama.filter(y => y.id !== id)].slice(0, 40);
  x.giden = true;
  saveLocal(); pushPersonalToCloud(); pushSharedToCloud(); ciz();
  eseBildir(`${IKON[x.tur]} ${profileDisplayName()} sana bir tarama gönderdi`, x.baslik, { git: "araclar&tab=tarayici" });
  showToast(`${profileDisplayName(partnerProfileId())} Tarayıcı'da görecek.`, { type: "success" });
}
export function taraSil(id) {
  const kisisel = benim().some(x => x.id === id), x = bul(id);
  if (!x) return;
  const yap = (sil) => {
    if (kisisel) state.jarvis.tarama = sil ? state.jarvis.tarama.filter(y => y.id !== id) : [x, ...state.jarvis.tarama].sort((a, b) => b.id - a.id);
    else Object.assign(state.shared.tarama.find(y => y.id === id) || {}, { deleted: sil, updatedAt: Date.now() });
    saveLocal(); (kisisel ? pushPersonalToCloud : pushSharedToCloud)(); ciz();
  };
  yap(true);
  showToast("Tarama silindi.", { undoLabel: "Geri Al", onUndo: () => yap(false) });
}

const bag = (k) => (/^https:\/\//.test(k?.url || "") ? `<a href="${escapeHtml(k.url)}" target="_blank" rel="noopener">${escapeHtml(k.ad)} ↗</a>` : "");
function satir(x) {
  const a = acik === x.id;
  return `<div class="tr-kayit"><button class="tr-bas" onclick="taraAc(${Number(x.id)})"><span>${IKON[x.tur] || "🔎"} ${escapeHtml(x.baslik)}</span><small>${x.by ? `${escapeHtml(x.by)} gönderdi` : new Date(x.id).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })} ${a ? "▴" : "▾"}</small></button>
    ${a ? `<div class="tr-metin">${x.net ? `<div class="tr-net"><b>${x.tur === "ilan" ? "🏷️ Fiyat" : "🌐 İnternetten"}</b>${escapeHtml(x.net)}${(x.kaynak || []).length ? `<div class="tr-kaynak">${x.kaynak.map(bag).join("")}</div>` : ""}</div>` : ""}${escapeHtml(x.metin)}<div class="tr-dugme"><button class="btn btn-sm btn-ghost" onclick="taraKopyala(${Number(x.id)})">Kopyala</button>${x.tur === "urun" ? `<button class="btn btn-sm btn-ghost" onclick="taraIlan(${Number(x.id)})">İlan yaz</button>` : ""}${x.by ? "" : `<button class="btn btn-sm btn-ghost" ${x.giden ? "disabled" : ""} onclick="taraGonder(${Number(x.id)})">${x.giden ? "Gönderildi" : `${escapeHtml(profileDisplayName(partnerProfileId()))}'e gönder`}</button>`}<button class="btn btn-sm btn-ghost" onclick="taraSil(${Number(x.id)})">Sil</button></div></div>` : ""}</div>`;
}
export function tarayiciHtml() {
  const l = hepsi();
  return `<div class="muted" style="font-size:12.5px;margin-bottom:10px;">Ürünü ya da belgeyi çek, ne olduğunu kendisi anlar. Belgenin bütün sayfalarını birlikte verebilirsin.</div>
    ${sayfalar.length ? `<div class="tr-sayfalar">${sayfalar.map((s, i) => `<button aria-label="${i + 1}. sayfayı çıkar" onclick="taraSayfaSil(${i})"><img src="data:${s.mimeType};base64,${s.base64}" alt="" /><i>✕</i></button>`).join("")}</div>` : ""}
    ${sayfalar.length < EN_COK_SAYFA ? `<label class="btn ${sayfalar.length ? "btn-ghost" : "btn-cyan"}" style="width:100%;text-align:center;cursor:pointer;margin-bottom:8px;">📸 ${sayfalar.length ? "Sayfa ekle" : "Fotoğraf çek ya da seç"}<input type="file" accept="image/*" multiple style="display:none;" onchange="taraFoto(this)" /></label>` : ""}
    <textarea id="taraYazi" rows="2" placeholder="İstersen yaz: ürün adı, fiyatı ya da sorun" style="width:100%;margin-bottom:8px;">${escapeHtml(yazi)}</textarea>
    <button class="btn btn-purple" style="width:100%;" ${durum ? "disabled" : ""} onclick="taraBaslat()">${durum || "Bak bakalım"}</button>
    ${l.length ? `<div style="margin-top:14px;">${l.map(satir).join("")}</div>` : ""}`;
}
