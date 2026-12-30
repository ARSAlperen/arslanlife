// JARVIS kapısının telefondaki yarısı (sunucudaki yarısı bildirim/jarvis.js).
// Uygulama açıkken kayıtların özetini ve yapılabilen işleri kapıya bırakır; açılınca kapıda biriken işleri asıl yetki kurallarıyla yapar.
// Sen yokken çalışan işler de buradadır: araştırma (is_birak), "olunca haber ver" (haber_bekle), listeden iş kapma.
import { avIvedi } from "./av.js?v=9.58.2";
import { state, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.58.2";
import { sunucu, sunucuVar } from "./bildirim.js?v=9.58.2";
import { panelEkle } from "./panel.js?v=9.58.2";
import { showToast } from "./ui.js?v=9.58.2";
import { KONU_KURALI, konuMu } from "./suzgec.js?v=9.58.2";
import { callGemini, extractJsonObject, geminiModeller } from "./gemini.js?v=9.58.2";
import { getPendingTasks, alisveriseEkle } from "./liste.js?v=9.58.2";
import { jarvisBilgi } from "./jarvis-bilgi.js?v=9.58.2";
import { ISLER, ALAN, yetkiOku, isTarifi } from "./jarvis-is.js?v=9.58.2";
import { huyMetni, jarvisAd } from "./jarvis-huy.js?v=9.58.2";
import { istekEkle, siparisIsle } from "./satin-ara.js?v=9.58.2";
import { videoKabul } from "./akis-video.js?v=9.58.2";
import { sevdikleri } from "./akis-ilgi.js?v=9.58.2";
import { satinCiz } from "./satin-veri.js?v=9.58.2";
import { ensureJarvisState, kaydet, jarvisKapidan, jarvisMesgul } from "./jarvis.js?v=9.58.2";
import { yolOzeti } from "./jarvis-yol.js?v=9.58.2";

const DEPO = "arslanlife_kapi";
const oku = () => { try { return JSON.parse(localStorage.getItem(DEPO)) || {}; } catch { return {}; } };
const yaz = (y) => { try { localStorage.setItem(DEPO, JSON.stringify({ ...oku(), ...y })); } catch {} };
const ben = () => state.config?.profile || "alperen";
export const kapiAcik = () => Boolean(oku().izin) && sunucuVar();

// Sesle istenebilen işler. Ekran açanlar ve sonucu ekranda görünenler kapıda yoktur.
const KAPI_IS = ["alisveris_ekle", "alisveris_alindi", "alisveris_sil", "gorev_ekle", "gorev_bitti", "gorev_tasi", "gorev_sil", "fikir_ekle", "defter_yaz", "tekrarlayan_is", "randevu_ekle", "randevu_sonuc", "plan_ekle", "etkinlik_ekle", "etkinlik_tasi", "etkinlik_sil", "toplu_tasi", "ozel_gun_ekle", "valiz_ekle", "kisi_not",
  "yemek_ekle", "yemek_sil", "su_ekle", "tarif_kaydet", "spor_kaydet", "uyku_kaydet", "film_ekle", "film_listesi", "etkinlik_izle", "sanatci_takip", "oyun_durum", "oyun_takip", "ps_ekledim", "kitap_ekle", "mekan_ekle", "bitki_sulandi", "harcama_ekle", "fatura_odendi", "esine_yaz", "esine_sor", "cihaz", "hatirlat", "hatirla", "unut", "dil_ekle", "is_birak", "haber_bekle", "satinal_ekle", "satinal_aldim", "esya_ekle", "yapamadim"];

// ---- kayıtların özeti kapıya ----
async function ozet() {
  const j = ensureJarvisState(), bilgi = await jarvisBilgi("", { disari: true }), yol = yolOzeti();
  return [bilgi, yol ? `YOLA ÇIKMA VAKTİ: ${yol}` : "", j.portre ? `KİŞİNİN PORTRESİ: ${j.portre}` : "", j.notlar.length ? `HAKKINDA BİLDİKLERİN: ${j.notlar.map(n => n.metin).join("; ")}` : ""].filter(Boolean).join("\n").replace(/^ŞU AN:.*\nGELECEK GÜNLER:.*\n/, "");
}
function ayar() {
  const yetki = (y) => Object.keys(ALAN).filter(k => yetkiOku(k) === y).flatMap(k => ALAN[k].isler).filter(i => KAPI_IS.includes(i));
  return {
    ad: jarvisAd(), kisi: profileDisplayName(), huy: huyMetni(12), kural: KONU_KURALI, modeller: geminiModeller(), isler: KAPI_IS, sor: [...yetki("sor"), ...KAPI_IS.filter(i => ISLER[i].sorarak)], karisma: yetki("karisma"),
    es: state.partnerPush ? partnerProfileId() : "", esSessiz: state.partnerSessiz || null, ilgi: sevdikleri(12).map(k => k.ad).join(", "), tercih: ensureJarvisState().notlar.slice(0, 20).map(n => n.metin).join("; ")
  };
}
let sonBilgi = "", gidiyor = false;
export async function ozetYolla(kapanirken = false) {
  if (!kapiAcik() || gidiyor) return;
  // Telefon kapanırken yeni özet hazırlamaya vakit yoktur: son hazırlanan gider.
  gidiyor = true;
  try {
    if (!kapanirken || !sonBilgi) sonBilgi = await ozet();
    const tarif = KAPI_IS.map(isTarifi).join("\n"), a = JSON.stringify(ayar()), d = oku(), iz = `${a.length}|${tarif.length}|${a.slice(0, 300)}`;
    if (d.bilgi === sonBilgi.length + sonBilgi.slice(-400) && d.iz === iz && Date.now() - (d.gitti || 0) < 3600000) return;
    const r = await sunucu({ is: "kapi-yaz", kisi: ben(), bilgi: sonBilgi, ...(d.iz === iz || kapanirken ? {} : { tarif, ayar: JSON.parse(a) }) }, kapanirken);
    if (r?.ok) yaz({ bilgi: sonBilgi.length + sonBilgi.slice(-400), ...(kapanirken ? {} : { iz }), gitti: Date.now() });
  } catch (e) { console.warn("JARVIS kapısı:", e?.message || e); } finally { gidiyor = false; }
}

// ---- kapıda biriken işler ----
const GUNLU = ["su_ekle", "yemek_ekle", "harcama_ekle", "spor_kaydet", "uyku_kaydet"];
const trGun = (ms) => new Date(ms + 3 * 3600000).toISOString().slice(0, 10);
// Dün akşam söylenen su bugüne değil dünün kaydına yazılır; vakti geçmiş hatırlatma kapıdan zaten gitmiştir.
export function isHazirla(i, ts, simdi = Date.now()) {
  const gun = trGun(ts);
  if (i.is === "hatirlat" && !i.tekrar && i.saat) {
    const saat = String(i.saat).replace(".", ":").padStart(5, "0"), anda = (g) => Date.parse(`${g}T${saat}:00+03:00`);
    // Gün söylenmediyse ve saat söylendiği anda geçmişse yarın kastedilmiştir (uygulama içinde de öyle).
    const hedef = i.tarih || (anda(gun) <= ts ? trGun(ts + 86400000) : gun);
    if (anda(hedef) <= simdi) return null;
    return { ...i, tarih: hedef };
  }
  return GUNLU.includes(i.is) && !i.tarih && gun !== trGun(simdi) ? { ...i, tarih: gun } : i;
}
let son = { birak: [], kota: {}, video: [] }, aliyor = false;
export const izlenenVideo = () => son.video || [];
export const birakListe = () => son.birak;
export const kapiKota = () => son.kota;
export async function kapiAl() {
  if (!kapiAcik() || aliyor || jarvisMesgul()) return;
  aliyor = true;
  try {
    const r = await sunucu({ is: "kapi-al", kisi: ben() });
    if (!r?.ok) return;
    if (!r.acik) { yaz({ izin: "" }); return; }
    son = { birak: r.birak || [], kota: r.kota || {}, video: r.video || [] };
    // Bildirimi görmeden uygulamayı açtıysa soru burada da çıkar; açık panelin ya da yazılan yazının üstüne gelmez.
    if (r.kod && r.kod.id !== kodSorulan && !document.getElementById("kkPanel") && !document.activeElement?.matches("input,textarea,select")) window.kkPanel("jarviskod");
    const j = ensureJarvisState(), biten = new Set(j.kapiBiten || []), es = (r.es || []).filter(x => !biten.has(`es${x.id}`));
    for (const x of es) { alisveriseEkle(x.isler.flatMap(i => (Array.isArray(i.urunler) ? i.urunler : [i.urunler])).map(u => ({ text: String(u?.ad || u || "").trim().slice(0, 80) })).filter(u => u.text)); biten.add(`es${x.id}`); }
    for (const x of r.l || []) {
      if (biten.has(x.id)) continue;
      // Kişi o sırada JARVIS'e yazdıysa kalanlar sırada bekler, "alındı" denmez.
      if (jarvisMesgul()) break;
      // Önce işaretlenir: iş sürerken uygulama kapanırsa aynı kayıt iki kez eklenmesin.
      biten.add(x.id);
      j.kapiBiten = [...biten].slice(-80);
      kaydet();
      // Paylaşılan ürün ya da video ve sipariş e-postası konuşma değildir: sessizce yerine yazılır.
      if (["al", "posta"].includes(x.kip)) {
        for (const i of x.isler || []) try { if (i.is === "siparis") siparisIsle(i); else if (i.is === "satinal_ekle") istekEkle(i); else if (i.is === "video_ozet") videoKabul(i.kart); else if (i.is === "ucak_posta") avIvedi(i.sozler); } catch (e) { console.warn("Paylaş kapısı:", e?.message); }
        satinCiz();
        continue;
      }
      await jarvisKapidan({ ...x, isler: (x.isler || []).map(i => isHazirla(i, x.ts)).filter(Boolean) });
    }
    if (es.length) { j.kapiBiten = [...biten].slice(-80); kaydet(); }
    const alinan = (r.l || []).filter(x => biten.has(x.id)).map(x => x.id);
    if (alinan.length || es.length) await sunucu({ is: "kapi-tamam", kisi: ben(), l: alinan, es: es.map(x => x.id) });
    if (r.l?.length) { sonBilgi = ""; ozetYolla(); }
    if (document.getElementById("jarvisIsPanel")) window.kkPanel("jarvisis");
  } catch (e) { console.warn("JARVIS kapısı:", e?.message || e); } finally { aliyor = false; }
}
// ---- doğrulama kodu görünen ekran: göndermeden önce sorulur ----
// kod: undefined bakılmadı, null bekleyen yok, false sunucuya ulaşılamadı
let kod, kodSorulan = "", kodCizim = false;
const kodCiz = () => { if (document.getElementById("jarvisKodPanel")) { kodCizim = true; window.kkPanel("jarviskod"); kodCizim = false; } };
async function kodGetir() {
  const r = await sunucu({ is: "kapi-kod", kisi: ben() });
  kod = r?.ok ? r.kod || null : false;
  if (kod) kodSorulan = kod.id;
  kodCiz();
}
panelEkle("jarviskod", () => {
  if (!kodCizim) { kod = undefined; kodGetir(); }
  const ic = kod === undefined ? `<p class="eh-soz">Bakıyorum…</p>`
    : kod === false ? `<p class="eh-soz">Sunucuya ulaşamadım.</p><button class="kk-d dolu tam" onclick="kkPanel('jarviskod')">Yeniden dene</button>`
    : !kod ? `<p class="eh-soz">Bekleyen yazı yok. Yarım saat içinde cevaplanmayan yazıyı silerim. Gerekirse mesajı açıp yeniden göster.</p>`
    : `<p class="eh-soz">Bu yazıda doğrulama kodu var gibi, henüz göndermedim. Evet dersen yapay zekâ (Gemini) okur, gereken işi yaparım.</p>
    <div class="jk-kod">${escapeHtml(kod.soz)}</div>
    <div class="jk-karar"><button class="kk-d" onclick="kodKarar(false)">Hayır, sil</button><button class="kk-d dolu" onclick="kodKarar(true)">Evet, gönder</button></div>`;
  return { ad: "🔐 Göndereyim mi?", ic: `<div id="jarvisKodPanel">${ic}</div>` };
});
export async function kodKarar(evet) {
  if (!kod) return;
  const id = kod.id;
  kod = undefined;
  kodCiz();
  const r = await sunucu({ is: "kapi-karar", kisi: ben(), id, evet });
  if (!r) { kod = false; kodCiz(); return; }
  if (document.getElementById("jarvisKodPanel")) window.kkPanelKapat();
  if (!r.ok) { showToast("Süresi dolmuş, yazıyı sildim. Mesajı açıp yeniden göster.", { type: "error" }); return; }
  showToast(evet ? "Okuyorum, bitince haber veririm." : "Göndermedim, sildim.", { type: "success" });
  if (evet) [6000, 14000, 30000].forEach(ms => setTimeout(kapiAl, ms));
}

// "2 dokunuş" kestirmesi önce kapıya haber verir, sonra uygulamayı açar: açılınca canlı konuşma kendiliğinden başlar.
let cagriAn = 0;
async function cagriBak() {
  if (document.hidden || !kapiAcik() || Date.now() - cagriAn < 1500) return;
  cagriAn = Date.now();
  try { if ((await sunucu({ is: "kapi-cagri", kisi: ben() }))?.cagri) window.jarvisCagir(); } catch {}
}
// Ayarlar'da anahtar değişince sunucudaki de yenilenir; izin ve kestirme adresi aynı kalır.
const anahtarIz = () => [state.config.geminiKey, state.config.tavilyKey].map(a => String(a || "").trim()).map(a => `${a.length}${a.slice(-6)}`).join("|");
export async function anahtarYolla() {
  const gemini = (state.config.geminiKey || "").trim(), iz = anahtarIz();
  if (!kapiAcik() || !gemini || acan || oku().anahtar === iz) return;
  try {
    const r = await sunucu({ is: "kapi-ac", kisi: ben(), gemini, tavily: (state.config.tavilyKey || "").trim() });
    if (r?.izin) yaz({ izin: r.izin, anahtar: iz });
  } catch (e) { console.warn("JARVIS kapısı, anahtar:", e?.message || e); }
}
export function kapiKur() {
  cagriBak();
  window.addEventListener("focus", cagriBak);
  setTimeout(() => kapiAl().then(anahtarYolla).then(() => ozetYolla()), 6000);
  setInterval(() => { if (!document.hidden) kapiAl().then(anahtarYolla).then(() => ozetYolla()); }, 15 * 60000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) { ozetYolla(true); return; } cagriBak(); setTimeout(kapiAl, 800); });
}

// Eşin bu telefonda söylediği kendi işi, onun uygulamasına bırakılır.
export async function esineVer(isler, soz) {
  try { return Boolean((await sunucu({ is: "kapi-ver", kisi: partnerProfileId(), soz: String(soz).slice(0, 300), isler }))?.ok); } catch { return false; }
}

// ---- iş bırak, söz tut ----
export async function birakYolla(v) {
  if (!kapiAcik()) throw new Error("Sen yokken çalışabilmem için kapımı açman gerekiyor: JARVIS ekranında Telefonda JARVIS, sonra Aç");
  const r = await sunucu({ is: "birak-ekle", kisi: ben(), ...v });
  if (!r?.ok) throw new Error(r?.hata || "Sunucuya ulaşamadım. İnternetini kontrol edip yeniden söyle");
  setTimeout(kapiAl, 25000);
  return r.id;
}
export async function birakVazgec(id) {
  son.birak = son.birak.filter(b => b.id !== id);
  window.kkPanel("jarvisis");
  await sunucu({ is: "birak-sil", kisi: ben(), id });
}
const EMIN_AD = { yüksek: "Eminim", orta: "Oldukça eminim", düşük: "Pek emin değilim" };
const gunYaz = (ms) => new Date(ms).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
export const eminHtml = (s) => `<div class="jk-emin ${s.emin === "düşük" ? "az" : s.emin === "yüksek" ? "cok" : ""}"><b>${EMIN_AD[s.emin] || EMIN_AD.orta}</b>${s.eminDegil ? `<span>${escapeHtml(s.eminDegil)}</span>` : ""}</div>`;
const kaynakHtml = (l) => (l || []).filter(k => /^https:\/\//.test(k.url)).map(k => `<a href="${escapeHtml(k.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(k.ad)}${k.gun ? `, ${gunYaz(Date.parse(`${k.gun}T12:00:00`))}` : ", tarihi yazmıyor"}</a>`).join("");
function sonucHtml(b) {
  const s = b.sonuc;
  return `<details class="jk-sonuc" ${Date.now() - s.an < 86400000 ? "open" : ""}><summary><b>${b.tur === "nobet" ? "🔔" : "📄"} ${escapeHtml(b.metin)}</b><small>${gunYaz(s.an)}</small></summary><p>${escapeHtml(s.ozet)}</p>
    ${(s.maddeler || []).map(m => `<div class="jk-madde"><b>${escapeHtml(m.ad)}</b><span>${escapeHtml(m.neden)}</span>${m.kaynak ? `<div class="jv-kaynak">${kaynakHtml([m.kaynak])}</div>` : ""}</div>`).join("")}
    ${eminHtml(s)}${s.sonraki ? `<p><b>Sıradaki adım:</b> ${escapeHtml(s.sonraki)}</p>` : ""}${s.maddeler?.length ? "" : `<div class="jv-kaynak">${kaynakHtml(s.kaynak)}</div>`}
    <button class="kk-d" onclick="birakVazgec('${b.id}')">Sil</button></details>`;
}
panelEkle("jarvisis", () => {
  const l = son.birak, suren = l.filter(b => b.durum === "suruyor"), biten = l.filter(b => b.sonuc), olmayan = l.filter(b => ["olmadi", "birakti"].includes(b.durum));
  return { ad: `🛰️ ${escapeHtml(jarvisAd())} çalışıyor`, ic: `<div id="jarvisIsPanel">${kapiAcik() ? "" : `<p class="eh-soz">Sen yokken çalışabilmem için önce kapımı aç.</p><button class="kk-d dolu tam" onclick="kkPanel('jarviskapi')">Telefonda JARVIS'i aç</button>`}
    ${suren.map(b => `<div class="kk-is"><div><b>${b.tur === "nobet" ? "🔔" : "🔎"} ${escapeHtml(b.metin)}</b><small>${b.tur === "nobet" ? `Günde bir bakıyorum, ${gunYaz(b.bitis)} günü bırakırım` : "Araştırıyorum, bitince haber veririm"}</small></div><button class="kk-d" onclick="birakVazgec('${b.id}')">Bırak</button></div>`).join("")}
    ${biten.map(sonucHtml).join("")}${olmayan.map(b => `<div class="kk-is"><div><b>${escapeHtml(b.metin)}</b><small>${b.durum === "birakti" ? "Süresi doldu, olmadı" : "Bitiremedim"}</small></div><button class="kk-d" onclick="birakVazgec('${b.id}')">Sil</button></div>`).join("")}
    ${kapiAcik() && !l.length ? `<p class="eh-soz">Bana bir iş bırak, telefonu kapat. Bitince haber veririm.</p>` : ""}
    ${kapiAcik() ? `<div class="kk-alt">Yeni iş</div><textarea id="birakMetin" rows="2" maxlength="300" placeholder="Kedi kabul eden üç otel bul"></textarea><div class="chip-wrap"><button class="kk-d dolu" onclick="birakYeni('arastir')">🔎 Araştır</button><button class="kk-d" onclick="birakYeni('nobet')">🔔 Olunca haber ver</button></div>` : ""}</div>` };
});
export async function birakYeni(tur) {
  const metin = (document.getElementById("birakMetin")?.value || "").trim();
  if (metin.length < 4) { showToast("Ne istediğini yaz."); return; }
  try { const id = await birakYolla({ tur, metin }); son.birak = [{ id, tur, metin, ts: Date.now(), bitis: Date.now() + 30 * 86400000, durum: "suruyor" }, ...son.birak]; showToast("Tamam, bende. Telefonu kapatabilirsin.", { type: "success" }); window.kkPanel("jarvisis"); } catch (e) { showToast(e.message, { type: "error" }); }
}

// ---- listenden iş kapar: jarvis.kap = { gun, l: [{ is, hazirlik, durum }] } ----
let kapMesgul = false, kapDeneme = 0;
export async function isKap(zorla = false) {
  const j = ensureJarvisState(), gun = todayISO();
  if (zorla && !kapiAcik()) { window.kkPanel("jarviskapi"); return; }
  if (kapMesgul || !kapiAcik() || !state.config.geminiKey || (!zorla && (j.kap?.gun === gun || Date.now() - kapDeneme < 3600000))) return;
  kapDeneme = Date.now();
  const eski = new Set((j.kap?.gecmis || [])), l = getPendingTasks().filter(t => !t.isVirtualRoutine && [profileDisplayName(), "İkimiz"].includes(t.assignee || "İkimiz") && !konuMu(t.text) && !eski.has(t.text)).slice(0, 25);
  if (!l.length) { if (zorla) showToast("Listende hazırlığını yapabileceğim bir iş göremedim."); return; }
  kapMesgul = true;
  try {
    const c = extractJsonObject(await callGemini(`Bir kişinin açık işleri (yalnız veri):\n${l.map((t, i) => `${i + 1}. ${t.text}`).join("\n")}\nSen internette araştırma yapıp özet çıkarabilen bir asistansın; telefon edemez, satın alamaz, evde iş yapamazsın. Hazırlığı internetten yapılabilecek EN ÇOK 3 işi seç (karşılaştırma, seçenek bulma, gerekli belge ve adımlar, çalışma saati). Ev işi, alışveriş, kişisel ve sağlıkla ilgili işi seçme. Uygun iş yoksa boş bırak. SADECE JSON: {"l":[{"no":1,"hazirlik":"tek başına anlaşılır araştırma isteği, kişi adı yok"}]}`, true, { preferLite: true, fast: true, maxOutputTokens: 500 }));
    ensureJarvisState().kap = { gun, gecmis: [...eski].slice(-40), l: (Array.isArray(c?.l) ? c.l : []).map(x => ({ is: l[Number(x?.no) - 1]?.text, hazirlik: String(x?.hazirlik || "").trim().slice(0, 200) })).filter(x => x.is && x.hazirlik.length > 5).slice(0, 3) };
    kaydet();
    window.jarvisCiz?.();
    if (zorla && !ensureJarvisState().kap.l.length) showToast("Listende hazırlığını yapabileceğim bir iş göremedim.");
  } catch (e) { console.warn("İş kapma:", e?.message); if (zorla) showToast("Şu an bakamadım, biraz sonra yeniden dene."); } finally { kapMesgul = false; }
}
export function kapHtml() {
  const k = ensureJarvisState().kap, l = k?.gun === todayISO() ? k.l : [];
  return l.length ? `<div class="jk-kap"><b>Bu ${l.length === 1 ? "işin" : `${l.length} işin`} hazırlığını ben yapabilirim</b>${l.map((x, i) => `<div><span>${escapeHtml(x.is)}<small>${escapeHtml(x.hazirlik)}</small></span><button class="btn btn-xs btn-cyan" onclick="kapBasla(${i})">Başla</button></div>`).join("")}<button class="btn btn-xs btn-ghost" onclick="kapBasla(-1)">Gerek yok</button></div>` : "";
}
export async function kapBasla(i) {
  const k = ensureJarvisState().kap, x = k?.l[i];
  if (!k) return;
  if (x) try { await birakYolla({ tur: "arastir", metin: x.hazirlik }); showToast("Başladım, bitince haber veririm.", { type: "success" }); } catch (e) { showToast(e.message, { type: "error" }); return; }
  k.gecmis = [...(k.gecmis || []), ...(x ? [x.is] : k.l.map(y => y.is))].slice(-40);
  k.l = x ? k.l.filter(y => y !== x) : [];
  kaydet();
  window.jarvisCiz?.();
}

// ---- kurulum ----
export const kapiAdres = (ek = "") => { let u = ""; try { u = JSON.parse(localStorage.getItem("arslanlife_bildirim")).url; } catch {} return `${u}j/${ben()}/${oku().izin}${ek}`; };
let acan = false;
export async function kapiAc(yeni = false) {
  if (acan) return;
  if (yeni && !confirm("Eski adres çalışmaz olur, kestirmelerdeki adresi yenisiyle değiştirmen gerekir. Yenileyeyim mi?")) return;
  acan = true;
  window.kkPanel("jarviskapi");
  const r = await sunucu({ is: "kapi-ac", kisi: ben(), yeni, gemini: (state.config.geminiKey || "").trim(), tavily: (state.config.tavilyKey || "").trim() });
  acan = false;
  if (r?.izin) { yaz({ izin: r.izin, iz: "", bilgi: "", anahtar: anahtarIz() }); await ozetYolla(); } else showToast("Sunucu yanıt vermedi. Biraz sonra yeniden dene.", { type: "error" });
  window.kkPanel("jarviskapi");
}
export async function kapiKapat() {
  if (!confirm("Kestirmeler çalışmaz olur, bıraktığın işler ve sunucudaki özet silinir. Kapatayım mı?")) return;
  const r = await sunucu({ is: "kapi-kapat", kisi: ben() });
  if (!r?.ok) { showToast("Sunucuya ulaşamadım, kapatılamadı.", { type: "error" }); return; }
  yaz({ izin: "", iz: "", bilgi: "" });
  son = { birak: [], kota: {} };
  window.kkPanel("jarviskapi");
}
export async function kapiKopyala(ek = "") {
  try { await navigator.clipboard.writeText(ek === "uygulama" ? "webapp://arsalperen.github.io/arslanlife/" : kapiAdres(ek)); showToast("📋 Adres kopyalandı", { type: "success" }); } catch { showToast("Kopyalanamadı, yeniden dokun."); }
}
export async function kapiDene() {
  showToast("Deniyorum…");
  const c = new AbortController(), t = setTimeout(() => c.abort(), 25000);
  try { const r = await fetch(kapiAdres(), { method: "POST", body: "Bugün sırada ne var?", signal: c.signal }); showToast((await r.text()).slice(0, 300) || "Boş cevap geldi.", { duration: 9000 }); } catch { showToast("Kapıya ulaşamadım. İnternetini kontrol et.", { type: "error" }); } finally { clearTimeout(t); }
}
// Adımlardaki eylem adları iPhone'un diline göre yazılır.
const TERIM = {
  tr: { uygulama: "Kestirmeler", dikte: "Metni Dikte Et", dil: "Dil", turkce: "Türkçe", al: "URL İçeriğini Al", yontem: "Yöntem", govde: "İstek Gövdesi", dosya: "Dosya", dikteMetin: "Dikte Edilen Metin", oku: "Metni Seslendir", icerik: "URL İçeriği", ekran: "Ekran Görüntüsü Al", ekranAd: "Ekran Görüntüsü", cikar: "Görüntüden Metin Çıkar", resimMetin: "Görüntüden Metin", arka: "Ayarlar, Erişilebilirlik, Dokunma, Arkaya Dokunma", cift: "Çift Dokunma", uclu: "Üçlü Dokunma", eylem: "Ayarlar, Eylem Düğmesi, Kestirme", paylas: "Paylaşma Sayfasında Göster", metin: "Metin", giris: "Kestirme Girişi", otomasyon: "Otomasyon", baglan: "Bağlandığında", hemen: "Hemen Çalıştır", mik: "Ayarlar, Uygulamalar, Safari, Mikrofon, İzin Ver", urlAc: "URL'leri Aç", eger: "Eğer", icermez: "içermiyorsa", calistir: "Kestirmeyi Çalıştır", degilse: "Aksi Takdirde" },
  en: { uygulama: "Shortcuts", dikte: "Dictate Text", dil: "Language", turkce: "Turkish", al: "Get Contents of URL", yontem: "Method", govde: "Request Body", dosya: "File", dikteMetin: "Dictated Text", oku: "Speak Text", icerik: "Contents of URL", ekran: "Take Screenshot", ekranAd: "Screenshot", cikar: "Extract Text from Image", resimMetin: "Text from Image", arka: "Settings, Accessibility, Touch, Back Tap", cift: "Double Tap", uclu: "Triple Tap", eylem: "Settings, Action Button, Shortcut", paylas: "Show in Share Sheet", metin: "Text", giris: "Shortcut Input", otomasyon: "Automation", baglan: "Is Connected", hemen: "Run Immediately", mik: "Settings, Apps, Safari, Microphone, Allow", urlAc: "Open URLs", eger: "If", icermez: "does not contain", calistir: "Run Shortcut", degilse: "Otherwise" }
};
const kapiDili = () => oku().dil || (/^tr/i.test(navigator.language || "") ? "tr" : "en");
export function kapiDilSec(d) { yaz({ dil: d === "en" ? "en" : "tr" }); window.kkPanel("jarviskapi"); }
const kopya = (ek, ad) => `<button class="kk-d dolu" onclick="kapiKopyala('${ek}')">📋 ${ad}</button>`;
panelEkle("jarviskapi", () => {
  const eylem = ben() === "zeynep", T = TERIM[kapiDili()];
  if (!sunucuVar()) return { ad: "📱 Telefonda JARVIS", ic: `<p class="eh-soz">Önce Ayarlar, Bildirim bölümünden bu telefonun bildirimini aç. JARVIS aynı sunucuyu kullanıyor.</p>` };
  if (!oku().izin) return { ad: "📱 Telefonda JARVIS", ic: `<p class="eh-soz">Bir hareketle JARVIS’i çağır, ekrandaki mesajı göster, gerisini o yapsın.</p>
    <div class="jk-hareket"><div><b>2 dokunuş</b><span>JARVIS ekranı açılsın, konuş</span></div><div><b>3 dokunuş</b><span>Ekranı göster, ajandana yazsın</span></div></div>
    <p class="eh-soz">Açınca planlarının ve listelerinin özeti ile Gemini ve arama anahtarın kendi Cloudflare hesabındaki sunucuna yazılır. Sürprizler, hediyeler, defterin, özel görevlerin ve paran gitmez. İstediğin an kapatırsın, hepsi silinir.</p>
    <button class="kk-d dolu tam" ${acan || !state.config.geminiKey ? "disabled" : ""} onclick="kapiAc()">${acan ? "Açılıyor…" : state.config.geminiKey ? "Aç" : "Önce Ayarlar'a Gemini anahtarı ekle"}</button>` };
  return { ad: "📱 Telefonda JARVIS", ic: `<div class="chip-wrap"><button class="kk-d" onclick="kapiDene()">▶️ Dene</button><button class="kk-d" onclick="kkPanel('jarvisis')">🛰️ Bıraktığım işler</button></div>
    <div class="chip-wrap" style="align-items:center;"><small class="muted">iPhone dili</small>${["tr", "en"].map(d => `<button class="kk-d ${kapiDili() === d ? "dolu" : ""}" onclick="kapiDilSec('${d}')">${d === "tr" ? "Türkçe" : "English"}</button>`).join("")}</div>
    <details class="jk-adim" open><summary><b>1. JARVIS ekranı</b> ${eylem ? "Eylem düğmesi" : "arkasına 2 dokunuş"}</summary><ol>
      <li><b>${T.uygulama}</b> uygulamasında <b>+</b> de, adını <b>Jarvis</b> koy.</li>
      <li>${kopya("/ac", "Çağırma adresini kopyala")}</li>
      <li><b>${T.al}</b> ekle, adresi yapıştır. Oka dokun: <b>${T.yontem}</b> POST.</li>
      <li>${kopya("uygulama", "Uygulama adresini kopyala")}</li>
      <li>Altına <b>${T.urlAc}</b> ekle, adresi yapıştır.</li>
      <li>${eylem ? `${T.eylem}, <b>Jarvis</b>.` : `${T.arka}, <b>${T.cift}</b>, <b>Jarvis</b>.`}</li></ol>
      <small>Uygulama açılır ve canlı konuşma başlar, arka arkaya konuşursun. “Hey Siri, Jarvis” de aynı ekranı açar. Telefon kilitliyse önce kilidi açman gerekir. Mikrofon her seferinde sorulmasın dersen: ${T.mik}. Bu izin Safari'deki bütün siteler için geçerlidir.</small></details>
    <details class="jk-adim"><summary><b>2. Yalnız ses</b> kilitli telefon, kulaklık, araba</summary><ol>
      <li>${kopya("", "Konuşma adresini kopyala")}</li>
      <li><b>${T.uygulama}</b> uygulamasında <b>+</b> de, adını <b>Jarvis ses</b> koy.</li>
      <li><b>${T.dikte}</b> eylemini ekle. Oka dokun, <b>${T.dil}</b> için <b>${T.turkce}</b> seç.</li>
      <li><b>${T.al}</b> ekle, adresi yapıştır. Oka dokun: <b>${T.yontem}</b> POST, <b>${T.govde}</b> <b>${T.dosya}</b>, <b>${T.dosya}</b> alanına <b>${T.dikteMetin}</b>.</li>
      <li><b>${T.oku}</b> ekle, içi <b>${T.icerik}</b> olsun. Oka dokun, <b>${T.dil}</b> için <b>${T.turkce}</b> seç.</li>
      <li>Arka arkaya konuşmak için en alta <b>${T.eger}</b> ekle: <b>${T.icerik}</b> <b>${T.icermez}</b> <b>Görüşürüz</b>. İçine <b>${T.calistir}</b> ekle, <b>Jarvis ses</b>'i seç. <b>${T.degilse}</b> bölümünü boş bırak.</li></ol>
      <small>O cevap verince yeniden dinler. Bitirmek için “görüşürüz” ya da “bu kadar” de. Kilitliyken “Hey Siri, Jarvis ses” diye çağır.</small></details>
    <details class="jk-adim"><summary><b>3. Göster</b> SMS, mail, WhatsApp, afiş: arkasına 3 dokunuş</summary><ol>
      <li>${kopya("/bak", "Gösterme adresini kopyala")}</li>
      <li>Yeni kestirme, adı <b>Jarvis bak</b>.</li>
      <li><b>${T.ekran}</b> ekle.</li>
      <li><b>${T.cikar}</b> ekle, içi <b>${T.ekranAd}</b> olsun.</li>
      <li><b>${T.al}</b> ekle, adresi yapıştır. <b>${T.yontem}</b> POST, <b>${T.govde}</b> <b>${T.dosya}</b>, <b>${T.dosya}</b> alanına <b>${T.resimMetin}</b>.</li>
      <li>${T.arka}, <b>${T.uclu}</b>, <b>Jarvis bak</b>.</li></ol>
      <small>Yazıyı telefonun kendisi okur, resim telefondan çıkmaz. Ajanda, görev, liste ve hatırlatma hemen yazılır; para ve ötekiler onayını bekler. Doğrulama kodu görürse önce sana sorar: evet dersen gönderir, hayır dersen siler.</small></details>
    <details class="jk-adim"><summary><b>4. Paylaş menüsü</b> uzun yazı ve bağlantı için</summary><ol>
      <li>${kopya("/bak", "Gösterme adresini kopyala")}</li>
      <li>Yeni kestirme, adı <b>Jarvis'e ver</b>. Ayrıntılarında (ⓘ) <b>${T.paylas}</b> anahtarını aç.</li>
      <li><b>${T.metin}</b> eylemi ekle, içine <b>${T.giris}</b> koy.</li>
      <li><b>${T.al}</b> ekle, adresi yapıştır. <b>${T.yontem}</b> POST, <b>${T.govde}</b> <b>${T.dosya}</b>, içi <b>${T.metin}</b>.</li></ol></details>
    <details class="jk-adim"><summary><b>5. Araba</b> CarPlay'e bağlanınca</summary><ol>
      <li>${kopya("/araba", "Araba adresini kopyala")}</li>
      <li>${T.uygulama}, <b>${T.otomasyon}</b>, <b>+</b>, <b>CarPlay</b>, <b>${T.baglan}</b>, <b>${T.hemen}</b>.</li>
      <li><b>${T.al}</b> (adres, POST), sonra <b>${T.oku}</b> (dili ${T.turkce}).</li></ol></details>
    <div class="chip-wrap"><button class="kk-d" onclick="kapiAc(true)">Adresi yenile</button><button class="kk-d" onclick="kapiKapat()">Kapat ve sil</button></div>` };
});
