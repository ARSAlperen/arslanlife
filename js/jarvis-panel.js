// JARVIS'in "Yönet" paneli: günlük, hafıza, bildirimler, rutinler, yetki, gidişat, sistem.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName } from "./state.js?v=9.48.10";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { showToast, yaziSor } from "./ui.js?v=9.48.10";
import { ensureJarvisState, kaydet, renderJarvis, jarvisYaptir } from "./jarvis.js?v=9.48.10";
import { ALAN, YETKI, yetkiOku, yeniId } from "./jarvis-is.js?v=9.48.10";
import { rutinler } from "./jarvis-ekip.js?v=9.48.10";
import { hedefDurumu, hedefSozu, baglantilar, takvimOku, sistemBak, sistemDurumu } from "./jarvis-beyin.js?v=9.48.10";
import { aliskanliklar, projeler, projeDurumu, projeSozu, kisiler } from "./jarvis-zihin.js?v=9.48.10";
import { randevuHtml } from "./randevu.js?v=9.48.10";
import { akisHtml, duzenOku } from "./gun-akisi.js?v=9.48.10";
import { hediyeHtml, hediyeCizimKur, hediyeKim } from "./hediye.js?v=9.48.10";
import { sessizAyar, HABER_TUR, haberIster } from "./notify.js?v=9.48.10";
import { ozelKapali, ozelKilitHtml } from "./security.js?v=9.48.10";
import { huyHtml, huyMetni, surprizler, surprizHtml, dilHtml, ikiDil, SESLER } from "./jarvis-huy.js?v=9.48.10";
import { yolHtml } from "./jarvis-yol.js?v=9.48.10";
import { disariHtml, kotaHtml, ilkUcHtml, istekGoruldu } from "./jarvis-guven.js?v=9.48.10";
import { fisiltiHtml } from "./fisilti.js?v=9.48.10";
import { maceraHtml } from "./macera.js?v=9.48.10";
import { yerHtml, yerKaydet } from "./yer.js?v=9.48.10";
import { gelecekVeri } from "./dedektif.js?v=9.48.10";
import { callGemini } from "./gemini.js?v=9.48.10";
import { seriBul, tekil } from "./tekrar.js?v=9.48.10";
import { UYARI_TUR, TEKRAR, brifingAni } from "./brifing.js?v=9.48.10";
import { brifingAyar, brifingAyarYaz, brifingHazirla, brifingOlur, brifingSirala } from "./brifing-kur.js?v=9.48.10";

const SEKME = { gun: "☀️ Günüm", gunluk: "📜 Ne yaptı", gidisat: "🎯 Gidişat", randevu: "📅 Randevu", proje: "🏗️ Projeler", ikimiz: "💞 İkimiz", surpriz: "🎁 Sürpriz", hafiza: "🧠 Hafıza", brifing: "🔔 Bildirim ve yerler", rutin: "⚡ Rutin ve paylaş", yetki: "🛡️ Ayarlar" };
const ayrac = `<div class="jv-ayrac"></div>`;
let panel = "", sonSekme = "gun";
export function panelSirKapat() { const a = panel === "surpriz"; if (a) panel = ""; return a; }
export const panelAcik = () => Boolean(panel);
export function jarvisPanel(ad = "") {
  panel = ad ? ad : panel ? "" : sonSekme;
  if (panel && panel !== "surpriz") sonSekme = panel;
  if (panel === "gunluk") istekGoruldu();
  renderJarvis();
  if (panel === "yetki") sistemBak().then(() => { if (panel === "yetki") renderJarvis(); }).catch(() => {});
}
export function panelHtml() {
  if (!panel) return "";
  const j = ensureJarvisState(), G = { gun: () => { const y = yolHtml(); return (y ? y + ayrac : "") + akisHtml(); }, surpriz: () => ozelKapali() ? ozelKilitHtml("Sürprizler ve hediye defteri") : fisiltiHtml() + ayrac + surprizHtml() + ayrac + hediyeHtml(), gunluk: gunlukHtml, gidisat: gidisatHtml, randevu: () => randevuHtml() + ayrac + takvimHtml(j), proje: projeHtml, hafiza: () => hafizaHtml(j) + ayrac + kisiHtml(), ikimiz: ikimizHtml, brifing: () => brifingHtml() + ayrac + yerHtml(), rutin: () => rutinHtml() + ayrac + PAYLAS_YARDIM, yetki: () => huyHtml() + ayrac + yetkiHtml() + ayrac + disariHtml() + ayrac + kotaHtml() + ayrac + sistemHtml() };
  return `<div class="chip-wrap">${Object.entries(SEKME).map(([k, ad]) => `<button class="chip ${panel === k ? "active-cyan" : ""}" onclick="jarvisPanel('${k}')">${ad}</button>`).join("")}</div><div class="jv-panel">${G[panel](j)}</div>`;
}

function gunlukHtml(j) {
  let gun = "";
  return `${(j.gunluk || []).slice(0, 60).map(g => {
    const d = new Date(g.ts), ad = d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" }), bas = ad === gun ? "" : `<b style="display:block;margin-top:10px;">${ad}</b>`;
    gun = ad;
    return `${bas}<div class="jv-not ${g.geriAlindi ? "geri" : ""}"><small class="muted">${d.toTimeString().slice(0, 5)}</small><span>${escapeHtml(g.metin)}${g.neden || g.soz ? `<small class="jk-neden">Çünkü: ${escapeHtml([g.neden, g.soz ? `“${g.soz}” dedin` : ""].filter(Boolean).join(". "))}</small>` : ""}</span>${g.geri ? `<button class="btn btn-xs btn-ghost" onclick="jarvisGeriAl(0, '${g.id}')">Geri al</button>` : g.geriAlindi ? "<small>geri alındı</small>" : ""}</div>`;
  }).join("") || `<div class="muted">Yaptığım her iş burada görünecek, oradan geri alabileceksin.</div>`}
    ${(j.istekler || []).length ? `${ilkUcHtml()}<b style="display:block;margin-top:14px;">📌 Yapamadıklarım</b>${j.istekler.map(x => `<div class="jv-not"><span>${escapeHtml(x.metin)}${x.kez > 1 ? ` <small class="muted">${x.kez} kez</small>` : ""}</span><button class="btn btn-xs btn-ghost" title="Sil" onclick="jarvisIstekSil(${x.id})">🗑️</button></div>`).join("")}<button class="btn btn-xs btn-cyan" style="margin-top:8px;" onclick="jarvisIstekKopyala()">📋 Claude için kopyala</button>` : ""}
    ${j.messages.length ? `<button class="btn btn-xs btn-ghost" style="margin-top:12px;" onclick="clearJarvisChat()">🗑️ Sohbeti temizle</button>` : ""}`;
}

function gidisatHtml(j) {
  const b = baglantilar();
  return `${gelecekHtml(j)}${ayrac}<b>🎯 Hedeflerin</b>
    ${(j.hedefler || []).map(h => { const d = hedefDurumu(h); return `<div class="jv-not"><span>${escapeHtml(hedefSozu(h))}<div class="jv-cubuk"><i style="width:${d.yuzde}%;${d.geride ? "background:#f59e0b;" : ""}"></i></div></span><button class="btn btn-xs btn-ghost" title="Sil" onclick="jarvisHedefSil(${h.id})">🗑️</button></div>`; }).join("") || `<div class="muted" style="margin-top:6px;">Bana söylemen yeter: “Hazirana kadar 78 kiloya ineyim” ya da “Marta kadar 50 bin lira biriktireyim”.</div>`}
    ${aliskanliklar().length ? `<b style="display:block;margin-top:14px;">🔁 Alışkanlıkların</b>${aliskanliklar().map(x => `<div class="jv-not"><span>${escapeHtml(x.metin)}</span>${x.dugme ? `<button class="btn btn-xs btn-cyan" onclick="jarvisAliskanlik('${x.id}', true)">${x.dugme}</button>` : ""}<button class="btn btn-xs btn-ghost" title="Bir daha söyleme" onclick="jarvisAliskanlik('${x.id}', false)">✕</button></div>`).join("")}` : ""}
    <b style="display:block;margin-top:14px;">🔗 Fark ettiklerim</b>
    ${b.map(x => `<div style="margin-top:6px;">${escapeHtml(x)}</div>`).join("") || `<div class="muted" style="margin-top:6px;">Henüz belirgin bir bağlantı yok. Uyku, öğün ve spor kaydı biriktikçe burada yazacağım.</div>`}
    ${b.length ? `<div class="muted" style="margin-top:8px;">Son 60 günün gözlemi, sebep olduğu anlamına gelmez.</div>` : ""}`;
}
export function jarvisHedefSil(id) {
  const j = ensureJarvisState(), h = (j.hedefler || []).find(x => x.id === id);
  if (!h) return;
  j.hedefler = j.hedefler.filter(x => x.id !== id);
  kaydet();
  renderJarvis();
  showToast("🎯 Hedef silindi.", { undoLabel: "Geri Al", onUndo: () => { const y = ensureJarvisState(); y.hedefler = [h, ...(y.hedefler || [])]; kaydet(); renderJarvis(); } });
}

export function jarvisRandevuKaydet() {
  const al = (id) => (document.getElementById(id)?.value || "").trim(), tarih = al("rdvTarih");
  if (!tarih) { showToast("Randevunun gününü seç.", { type: "error" }); return; }
  jarvisYaptir({ is: "randevu_ekle", tur: al("rdvTur"), kime: al("rdvKime"), tarih, saat: al("rdvSaat"), yer: al("rdvYer"), kisi: al("rdvKisi"), hazirlik: al("rdvHazirlik"), aralikAy: al("rdvAralik") }, "");
}
export function jarvisRandevuSil(id) {
  const e = (state.shared.events || []).find(x => x.id === id);
  if (!e) return;
  if (seriBul(e)) { window.openApp("takvim"); window.setEtkinlikTab("ajanda"); window.etkinlikAc(tekil((state.shared.events || []).filter(x => x && !x.deleted && x.seri === e.seri))[0]?.id ?? id, true); return; } // tek gün mü hepsi mi, orada seçilir
  const yaz = (sil) => { e.deleted = sil; e.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(); renderJarvis(); };
  yaz(true);
  showToast(`"${e.title}" silindi.`, { undoLabel: "Geri Al", onUndo: () => yaz(false) });
}

const PAYLAS_YARDIM = `<b>📥 Paylaş, gerisini ben hallederim</b><div style="margin-top:6px;">En kolayı: mesaj ekrandayken telefonun arkasına üç kez dokun. <button class="btn btn-xs btn-cyan" onclick="kkPanel('jarviskapi')">Kur</button></div><div style="margin-top:10px;">Kurmadan da olur: SMS’i, mesajı, linki ya da ekran görüntüsünü kopyala, burada 📥 düğmesine dokun. Ne olduğunu anlar, işleri hazırlar, sen onaylarsın. Kopyaladığın yazı Gemini’ye gider.</div>`;
export function jarvisGunDegis(ne) {
  const is = { is: "gun_degisti", ...(ne === "uzadi" ? { olay: "mesgul", dakika: 30, ad: "Gecikme" } : { olay: ne }) };
  jarvisYaptir(is, "");
}
export function jarvisGunAc() { panel = "gun"; sonSekme = "gun"; window.openApp("jarvis"); renderJarvis(); }
export function jarvisDuzen(alan, deger) {
  const g = duzenOku().isGun;
  jarvisYaptir({ is: "duzen_ayar", [alan]: alan === "isGun" ? (g.includes(deger) ? g.filter(x => x !== deger) : [...g, deger]) : deger }, "");
}
export function jarvisAdYaz() {
  const v = (document.getElementById("jarvisAdInput")?.value || "").replace(/[<>"'`]/g, "").trim().slice(0, 20);
  ensureJarvisState().ad = v;
  kaydet();
  renderJarvis();
  showToast(v && v !== "JARVIS" ? `Bundan sonra adım ${v}.` : "Adım yine JARVIS.", { type: "success" });
}
export function jarvisSesSec(k) {
  if (!SESLER[k]) return;
  ensureJarvisState().ses = k;
  kaydet();
  renderJarvis();
  showToast("Canlı konuşmada bu sesi duyacaksın.");
}
export function jarvisDilSil(id) {
  const d = ikiDil().find(x => x.id === id);
  if (!d) return;
  const yaz = (sil) => { d.deleted = sil; d.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(); renderJarvis(); };
  yaz(true);
  showToast("🗝️ Unuttum.", { undoLabel: "Geri Al", onUndo: () => yaz(false) });
}
export function jarvisHuy(alan, deger) {
  const j = ensureJarvisState();
  j.karakter = { ...(j.karakter || {}), [alan]: deger };
  kaydet();
  renderJarvis();
}
export function jarvisSurprizAdim(id, adim) {
  const x = surprizler().find(s => s.id === id)?.adimlar.find(a => a.id === adim);
  if (!x) return;
  x.bitti = !x.bitti;
  kaydet();
  renderJarvis();
}
export function jarvisSurprizSil(id) {
  const j = ensureJarvisState(), s = surprizler().find(x => x.id === id);
  if (!s) return;
  j.surpriz = surprizler().filter(x => x.id !== id);
  kaydet();
  renderJarvis();
  showToast("🎁 Silindi.", { undoLabel: "Geri Al", onUndo: () => { const y = ensureJarvisState(); y.surpriz = [s, ...(y.surpriz || [])]; kaydet(); renderJarvis(); } });
}

hediyeCizimKur(() => renderJarvis());
export function hediyeDefteriAc(kim) { window.openApp("jarvis"); panel = "surpriz"; sonSekme = "gun"; hediyeKim(kim); setTimeout(() => document.getElementById("hdMetin")?.scrollIntoView({ block: "center" }), 60); }
const ikimizHtml = () => `${maceraHtml()}${ayrac}<b>🌙 Bu akşam ne yapalım?</b><div class="muted" style="margin:4px 0 8px;">Beş öneri, ikiniz de kaydırın, ortak seçiminiz akşamın planı olsun.</div><button class="btn btn-sm btn-cyan" onclick="aksamAc()">Önerilere bak</button>${ayrac}${dilHtml()}`;
export function jarvisFisiltiAc() { window.openApp("jarvis"); panel = "surpriz"; sonSekme = "gun"; renderJarvis(); }
export function jarvisMaceraAc() { panel = "ikimiz"; sonSekme = "ikimiz"; window.openApp("jarvis"); renderJarvis(); }
export async function jarvisYerEkle(tur) {
  showToast("📍 Konumuna bakıyorum…");
  try { const y = await yerKaydet(tur); showToast(`📍 ${y.ad} kaydedildi.`, { type: "success" }); } catch (e) { showToast(e.message, { type: "error" }); }
  renderJarvis();
}

// ---- gelecekteki sen: jarvis.gelecek = { tarih, metin } ----
let gelecekMesgul = false, gelecekDeneme = "";
function gelecekHtml(j) {
  const g = j.gelecek;
  // Gidişat belirgin değiştiyse mesaj kendiliğinden yenilenir, günde en çok bir kez denenir.
  if (g && !gelecekMesgul && g.tarih !== todayISO() && gelecekDeneme !== todayISO() && g.imza !== gelecekVeri().imza) { gelecekDeneme = todayISO(); setTimeout(jarvisGelecek, 0); }
  return `<b>🔮 Altı ay sonraki sen</b>${g ? `<div class="jv-gelecek">${escapeHtml(g.metin)}</div><small class="muted">${new Date(`${g.tarih}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} gidişatına göre bir canlandırma, tahmin değil.</small>` : `<div class="muted" style="margin-top:4px;">Bu gidişle altı ay sonraki halin sana kısa bir mesaj yazsın.</div>`}
    <div style="margin-top:8px;"><button class="btn btn-sm btn-ghost" ${gelecekMesgul ? "disabled" : ""} onclick="jarvisGelecek()">${gelecekMesgul ? "⏳ Yazıyor" : g ? "↻ Yeniden yazsın" : "Mesajı al"}</button></div>`;
}
export async function jarvisGelecek() {
  if (gelecekMesgul) return;
  const j = ensureJarvisState(), v = gelecekVeri(), veri = [...v.l, ...(j.hedefler || []).filter(h => !(v.hafif && ["kilo", "yag"].includes(h.olcu))).map(h => `Hedef: ${hedefSozu(h)}`), ...(v.kilo ? [`Şu anki kilo ${v.kilo}`] : [])];
  if (v.l.length + (j.hedefler || []).length < 2) { showToast("Bunun için biraz daha kayıt ya da en az iki hedef gerekiyor."); return; }
  gelecekMesgul = true;
  renderJarvis();
  try {
    const ad = profileDisplayName(), t = await callGemini(`Sen ${ad} adlı kişinin 6 AY SONRAKİ halisin ve bugünkü haline kısa bir mesaj yazıyorsun. Üslup: ${huyMetni(12)}
BUGÜNKÜ GİDİŞAT (yalnız veri):
${veri.join("\n")}
KURALLAR: Türkçe, 4-6 cümle, birinci ağızdan, içten. Yalnız bu verideki sayıları kullan, yeni sayı ve olay uydurma. İyi giden bir şeyi, aksayan bir şeyi ve bu hafta değiştirilecek TEK küçük adımı söyle. Korkutma, suçlama, bedenle alay etme. Sağlık vaadi verme.${v.hafif ? " Kilodan ve kaloriden söz etme." : ""} Başlık ve yıldız kullanma.`, false, { fast: true, maxOutputTokens: 700 });
    const metin = String(t || "").replace(/\*/g, "").trim().slice(0, 1200);
    if (!metin) throw new Error("boş");
    ensureJarvisState().gelecek = { tarih: todayISO(), metin, imza: v.imza };
    kaydet();
  } catch (e) { showToast(e?.message === "NO_KEY" ? "Bunun için Ayarlar'a Gemini anahtarı gerekli." : "Mesaj gelmedi, biraz sonra tekrar dene.", { type: "error" }); }
  gelecekMesgul = false;
  renderJarvis();
}

function projeHtml() {
  return `<b>🏗️ Projeler</b>${projeler().map(p => { const d = projeDurumu(p); return `<details class="jv-proje"><summary>${escapeHtml(projeSozu(p))}<div class="jv-cubuk"><i style="width:${d.yuzde}%;${d.geciken ? "background:#f59e0b;" : ""}"></i></div></summary>
    ${d.adim.map(a => `<div class="jv-not ${a.bitti ? "geri" : ""}"><span>${a.bitti ? "✅" : a.gun < todayISO() ? "⚠️" : "▫️"} ${escapeHtml(a.ad)}</span><small class="muted">${new Date(`${a.gun}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}, ${escapeHtml(a.kime || "İkimiz")}</small></div>`).join("")}</details>`; }).join("") || `<div class="muted" style="margin-top:6px;">Büyük işi anlat, adımlara ben böleyim: “Çalışma odasını şubat sonuna kadar yenileyelim”. Adımlar ikinizin görev listesine düşer.</div>`}`;
}

function kisiHtml() {
  return `<b>👤 Tanıdıklar</b><div class="muted" style="margin-top:4px;">Eşinle ortak.</div>${kisiler().map(k => `<div style="margin-top:10px;"><b>${escapeHtml(k.ad)}</b>${k.notlar.map(n => `<div class="jv-not"><span>${escapeHtml(n.metin)}</span><button class="btn btn-xs btn-ghost" title="Sil" onclick="jarvisKisiSil(${n.id})">🗑️</button></div>`).join("")}</div>`).join("") || `<div class="muted" style="margin-top:6px;">Söylemen yeter: “Ayşe’nin fıstığa alerjisi var”. Doğum günü yaklaşınca hediyeyi buna göre öneririm.</div>`}`;
}
export function jarvisKisiSil(id) {
  const n = (state.shared.kisiler || []).find(x => x.id === id);
  if (!n) return;
  const yaz = (sil) => { n.deleted = sil; n.updatedAt = Date.now(); kaydet(); pushSharedToCloud(); renderJarvis(); };
  yaz(true);
  showToast("👤 Silindi.", { undoLabel: "Geri Al", onUndo: () => yaz(false) });
}
export function jarvisAliskanlik(id, yap) {
  const a = aliskanliklar().find(x => x.id === id), j = ensureJarvisState();
  if (!a) return;
  if (yap && a.is) { jarvisYaptir(a.is, a.metin); return; }
  j.aliskanlikKapali = { ...(j.aliskanlikKapali || {}), [id]: true };
  kaydet();
  renderJarvis();
}
export async function jarvisIstekKopyala() {
  const l = ensureJarvisState().istekler || [];
  try { await navigator.clipboard.writeText(`JARVIS'in yapamadıkları:\n${l.map(x => `- ${x.metin}${x.kez > 1 ? ` (${x.kez} kez)` : ""}`).join("\n")}`); showToast("📋 Kopyalandı, Claude'a yapıştırabilirsin.", { type: "success" }); } catch { showToast("Kopyalanamadı.", { type: "error" }); }
}
export function jarvisIstekSil(id) {
  const j = ensureJarvisState(), n = (j.istekler || []).find(x => x.id === id);
  if (!n) return;
  j.istekler = j.istekler.filter(x => x.id !== id);
  kaydet();
  renderJarvis();
  showToast("Silindi.", { undoLabel: "Geri Al", onUndo: () => { const y = ensureJarvisState(); y.istekler = [n, ...(y.istekler || [])]; kaydet(); renderJarvis(); } });
}

function yetkiHtml() {
  return `<b>🛡️ Hangi alanda ne yapayım?</b>
    ${Object.entries(ALAN).map(([k, a]) => `<div style="margin-top:12px;">${a.ad}<div class="chip-wrap" style="margin:5px 0 0;">${Object.entries(YETKI).filter(([y]) => !(a.kilitli && y === "yap")).map(([y, ad]) => `<button class="chip ${yetkiOku(k) === y ? "active-cyan" : ""}" onclick="jarvisYetki('${k}', '${y}')">${ad}</button>`).join("")}</div></div>`).join("")}`;
}
export function jarvisYetki(alan, deger) {
  if (!ALAN[alan] || !YETKI[deger]) return;
  const j = ensureJarvisState();
  j.yetki = { ...(j.yetki || {}), [alan]: deger };
  kaydet();
  renderJarvis();
}

function takvimHtml(j) {
  const l = (j.takvim || []).filter(t => t.gun >= todayISO());
  return `<b>📆 iPhone takvimi</b>
    <div class="muted" style="margin:6px 0;">${l.length ? `${l.length} kayıt var${j.takvimAt ? `, son alınma ${new Date(j.takvimAt).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}` : ""}.` : "Dolu saatlerini bilirsem planı ve brifingi ona göre kurarım."}</div>
    <button class="btn btn-sm btn-cyan" onclick="jarvisTakvimAl()">📋 Panodan al</button>
    ${l.length ? `<button class="btn btn-sm btn-ghost" onclick="jarvisTakvimSil()">Takvimi sil</button>` : ""}
    <details style="margin-top:12px;"><summary>Kestirmeyi kur (bir kez)</summary><ol style="padding-left:18px;line-height:1.6;">
      <li>Shortcuts uygulamasında <b>+</b> ile yeni kestirme aç, adı “ArslanLife Takvim” olsun.</li>
      <li><b>Find Calendar Events</b> ekle. Filtre: Start Date, is in the next, 7 days.</li>
      <li><b>Repeat with Each</b> ekle. İçine <b>Text</b> koy: Repeat Item’ın <b>Start Date</b>’i, sonra <b>|</b>, sonra <b>End Date</b>’i. İki tarihte de biçimi <b>ISO 8601</b> yap, <b>Include ISO 8601 Time</b>’ı aç.</li>
      <li>Altına <b>Combine Text</b> (New Lines) ve <b>Copy to Clipboard</b> ekle.</li>
      <li>Çalıştır, buraya dönüp “Panodan al”a bas.</li></ol></details>
    <label class="row" style="gap:8px;margin-top:12px;"><input type="checkbox" style="width:auto;margin:0;" ${j.takvimAd ? "checked" : ""} onchange="jarvisTakvimAd(this.checked)" /><span style="flex:1;">Kayıt adlarını da sakla</span></label>
    <div class="muted">Kapalıyken yalnız saatler alınır. İş takviminde kapalı kalsın: adlar buluta ve Gemini’ye gider.</div>`;
}
export async function jarvisTakvimAl() {
  let metin = "";
  try { metin = await navigator.clipboard.readText(); } catch { metin = prompt("Pano okunamadı, buraya yapıştır:") || ""; }
  const j = ensureJarvisState(), l = takvimOku(metin, j.takvimAd);
  if (!l.length) { showToast("Panoda takvim satırı bulamadım. Önce kestirmeyi çalıştır.", { type: "error" }); return; }
  // Geçen haftaların dolu saatleri dedektif için kalır.
  j.takvim = [...(j.takvim || []).filter(t => t.gun < todayISO() && t.gun >= gunEkle(todayISO(), -35)), ...l];
  j.takvimAt = Date.now();
  kaydet();
  renderJarvis();
  brifingSirala(true).catch(() => {});
  showToast(`📆 ${l.length} kayıt alındı.`, { type: "success" });
}
export function jarvisTakvimSil() {
  const j = ensureJarvisState(), eski = j.takvim || [];
  j.takvim = [];
  kaydet();
  renderJarvis();
  brifingSirala(true).catch(() => {});
  showToast("📆 Takvim silindi.", { undoLabel: "Geri Al", onUndo: () => { ensureJarvisState().takvim = eski; kaydet(); renderJarvis(); brifingSirala(true).catch(() => {}); } });
}
export function jarvisTakvimAd(acik) {
  const j = ensureJarvisState();
  j.takvimAd = Boolean(acik);
  if (!acik) j.takvim = (j.takvim || []).map(t => ({ ...t, ad: "" }));
  kaydet();
  renderJarvis();
}

function sistemHtml() {
  return `<b>🛠️ Sistem</b>
    ${sistemDurumu().map(x => `<div class="jv-not"><span>${x.ok ? "✅" : "⚠️"} ${escapeHtml(x.ad)}</span><small class="muted">${escapeHtml(x.soz)}</small></div>`).join("")}
    <button class="btn btn-sm btn-ghost" style="margin-top:10px;" onclick="jarvisSistemBak()">↻ Şimdi bak</button>`;
}
export function jarvisSistemBak() { showToast("Bakıyorum…"); sistemBak(true).then(renderJarvis).catch(() => {}); }

// ---- hafıza, bildirim, rutin ----
export function jarvisNotEkle() {
  const inp = document.getElementById("jarvisNotInput"), metin = (inp?.value || "").trim();
  if (!metin) return;
  ensureJarvisState().notlar.unshift({ id: yeniId(), metin: metin.slice(0, 200) });
  kaydet();
  renderJarvis();
}
export async function jarvisNotDuzelt(id) {
  const bul = () => ensureJarvisState().notlar.find(x => x.id === id), ilk = bul();
  if (!ilk) return;
  const v = await yaziSor("Notu düzelt", ilk.metin), n = bul();
  if (!n || !v?.trim()) return;
  n.metin = v.trim().slice(0, 200);
  kaydet();
  renderJarvis();
}
export function jarvisNotSil(id) {
  const j = ensureJarvisState(), n = j.notlar.find(x => x.id === id);
  if (!n) return;
  j.notlar = j.notlar.filter(x => x.id !== id);
  kaydet();
  renderJarvis();
  showToast("🧠 Unuttum.", { undoLabel: "Geri Al", onUndo: () => { ensureJarvisState().notlar.unshift(n); kaydet(); renderJarvis(); } });
}
export function jarvisUyariAyar(tur) {
  const j = ensureJarvisState();
  j.uyariKapali = { ...(j.uyariKapali || {}), [tur]: !j.uyariKapali?.[tur] };
  kaydet();
  renderJarvis();
  ayarTazele();
  brifingSirala(true).catch(() => {});
}
// Elle hatırlatma: JARVIS'e söylemeden (yapay zekâ kotası dolu olsa da) kurulur ve saati değiştirilir.
let duzenlenenHatirlatma = 0;
const alanH = (ad) => document.getElementById(`hatirlatma${ad}`);
export function jarvisHatirlatmaDuzelt(id) {
  const h = (ensureJarvisState().hatirlatma || []).find(x => x.id === id);
  if (!h || !alanH("Metin")) return;
  duzenlenenHatirlatma = id;
  alanH("Metin").value = h.metin; alanH("Tarih").value = h.tarih; alanH("Saat").value = h.saat; alanH("Tekrar").value = h.tekrar || "";
  alanH("Dugme").textContent = "Kaydet";
  alanH("Metin").focus();
}
export function jarvisHatirlatmaKaydet() {
  const metin = alanH("Metin").value.trim().slice(0, 200), tarih = alanH("Tarih").value, saat = alanH("Saat").value, tekrar = alanH("Tekrar").value;
  if (!metin || !tarih || !saat) { showToast("Neyi, hangi gün, saat kaçta: üçünü de yaz."); return; }
  if (!tekrar && brifingAni(tarih, saat) * 1000 < Date.now()) { showToast("O zaman geçmiş."); return; }
  const j = ensureJarvisState(), l = j.hatirlatma || [], eski = l.find(x => x.id === duzenlenenHatirlatma);
  const h = { id: eski?.id || yeniId(), metin, tarih, saat, ...(tekrar ? { tekrar } : {}) };
  j.hatirlatma = eski ? l.map(x => (x.id === eski.id ? h : x)) : [...l, h];
  duzenlenenHatirlatma = 0;
  document.activeElement?.blur();
  kaydet();
  renderJarvis();
  ayarTazele();
  brifingSirala(true).catch(() => {});
  showToast(brifingOlur() ? `⏰ ${tarih.split("-").reverse().join(".")} ${saat}: ${metin}` : "Kaydedildi. Bildirim için Ayarlar'dan bu telefonun bildirimini aç.", { type: "success" });
}
export function jarvisHatirlatmaSil(id) {
  const j = ensureJarvisState(), eski = (j.hatirlatma || []).find(h => h.id === id);
  if (!eski) return;
  const yenile = () => { kaydet(); renderJarvis(); ayarTazele(); brifingSirala(true).catch(() => {}); };
  j.hatirlatma = j.hatirlatma.filter(h => h.id !== id);
  yenile();
  showToast("⏰ Hatırlatma silindi.", { undoLabel: "Geri Al", onUndo: () => { const y = ensureJarvisState(); y.hatirlatma = [...(y.hatirlatma || []), eski]; yenile(); } });
}
export function jarvisRutinKaydet() {
  const al = (id) => (document.getElementById(id)?.value || "").trim(), ad = al("jarvisRutinAd").slice(0, 40), yap = al("jarvisRutinYap").slice(0, 500);
  if (!ad || !yap) { showToast("Rutinin adını ve ne yapacağımı yaz."); return; }
  const j = ensureJarvisState(), l = rutinler(), i = l.findIndex(r => r.ad.toLocaleLowerCase("tr-TR") === ad.toLocaleLowerCase("tr-TR"));
  j.rutinler = i < 0 ? [...l, { id: yeniId(), ad, yap }].slice(-20) : l.map((r, n) => (n === i ? { ...r, ad, yap } : r));
  kaydet();
  renderJarvis();
}
export function jarvisRutinDuzelt(id) {
  const r = rutinler().find(x => String(x.id) === String(id));
  if (!r) return;
  document.getElementById("jarvisRutinAd").value = r.ad;
  document.getElementById("jarvisRutinYap").value = r.yap;
}
export function jarvisRutinSil(id) {
  const j = ensureJarvisState(), eski = rutinler();
  j.rutinler = eski.filter(x => String(x.id) !== String(id));
  kaydet();
  renderJarvis();
  showToast("⚡ Rutin silindi.", { undoLabel: "Geri Al", onUndo: () => { ensureJarvisState().rutinler = eski; kaydet(); renderJarvis(); } });
}
function rutinHtml() {
  return `    <b>⚡ Rutinlerin</b> <span class="muted">adını söyle ya da dokun</span>
    ${rutinler().map(r => `<div class="jv-not"><span><b>${escapeHtml(r.ad)}</b><br /><small class="muted">${escapeHtml(r.yap)}</small></span><button class="btn btn-xs btn-ghost" title="Düzelt" onclick="jarvisRutinDuzelt('${r.id}')">✏️</button><button class="btn btn-xs btn-ghost" title="Sil" onclick="jarvisRutinSil('${r.id}')">🗑️</button></div>`).join("")}
    <input id="jarvisRutinAd" maxlength="40" placeholder="Adı: Pazar sabahı" style="margin:10px 0 6px;" />
    <textarea id="jarvisRutinYap" rows="2" maxlength="500" placeholder="Ne yapayım? Haftanın planını söyle, sakin müzik hazırla" style="margin:0 0 6px;"></textarea>
    <button class="btn btn-sm btn-cyan" onclick="jarvisRutinKaydet()">Kaydet</button>`;
}
export function jarvisBrifingAyar(alan, deger) {
  ensureJarvisState();
  if (!brifingAyarYaz(alan, deger)) return;
  kaydet();
  renderJarvis();
  ayarTazele();
  brifingSirala(true).then(() => pushPersonalToCloud()).catch(() => {});
}
function hafizaHtml(j) {
  return `    <b>🧠 Hakkında bildiklerim</b>
    <div class="row" style="gap:6px;margin:8px 0;"><input id="jarvisNotInput" maxlength="200" placeholder="Bilmemi istediğin bir şey yaz" style="margin:0;flex:1;" onkeydown="if(event.key==='Enter')jarvisNotEkle()" /><button class="btn btn-sm btn-cyan" onclick="jarvisNotEkle()">Ekle</button></div>
    ${j.notlar.map(n => `<div class="jv-not"><span>${escapeHtml(n.metin)}</span><button class="btn btn-xs btn-ghost" title="Düzelt" onclick="jarvisNotDuzelt(${n.id})">✏️</button><button class="btn btn-xs btn-ghost" title="Sil" onclick="jarvisNotSil(${n.id})">🗑️</button></div>`).join("") || `<div class="muted">Henüz not yok. Konuştukça buraya eklerim, sen de silebilirsin.</div>`}`;
}
const ayarTazele = () => { const t = document.getElementById("ayarBildirimTur"); if (t?.offsetParent) t.innerHTML = brifingHtml(); };
// Ayarlar > Bildirim aynı düzeni kullanır.
export const bildirimAyarHtml = () => brifingHtml();
function brifingHtml() {
  const z = sessizAyar(), a = brifingAyar(), satir = (d, ad) => `<div class="row" style="gap:8px;margin-top:8px;"><span style="flex:1;">${ad}</span>
    <input type="time" value="${a[d]}" style="margin:0;width:112px;" ${a[`${d}Kapali`] ? "disabled" : ""} onchange="jarvisBrifingAyar('${d}', this.value)" />
    <button class="btn btn-xs ${a[`${d}Kapali`] ? "btn-ghost" : "btn-green"}" onclick="jarvisBrifingAyar('${d}Kapali')">${a[`${d}Kapali`] ? "Kapalı" : "Açık"}</button></div>`;
  const sabah = new Date().getHours() < 12, o = brifingHazirla(sabah ? "sabah" : "aksam", todayISO());
  return `    <b>🔔 Bildirimler</b>
    ${brifingOlur() ? "" : `<div class="muted" style="margin-top:6px;">Bildirim için Ayarlar, Bildirim bölümünden bu telefonun bildirimini aç.</div>`}
    ${satir("sabah", "☀️ Sabah")}${satir("aksam", "🌙 Akşam")}
    <div class="row" style="gap:8px;margin-top:14px;"><span style="flex:1;">🤫 Sessiz saatler</span>
      <button class="btn btn-xs ${z.kapali ? "btn-ghost" : "btn-green"}" onclick="sessizYaz('kapali')">${z.kapali ? "Kapalı" : "Açık"}</button></div>
    ${z.kapali ? "" : `<div class="row" style="gap:8px;margin-top:6px;"><input type="time" aria-label="Başlangıç" value="${z.bas}" style="margin:0;flex:1;min-width:0;" onchange="sessizYaz('bas', this.value)" /><input type="time" aria-label="Bitiş" value="${z.son}" style="margin:0;flex:1;min-width:0;" onchange="sessizYaz('son', this.value)" /></div>`}
    <div class="muted" style="font-size:12px;margin-top:4px;">Gece 23:00 - 08:00 arası (hafta sonu 10:00'a kadar) bildirim gelmez, biriken sabah gelir. Hatırlatma, ilaç ve sayaçlar da bekler; yalnız "Sana ihtiyacım var" ve deneme bildirimi hemen gelir. Buradaki saatler yalnız eşinden gelen haberi ayrıca bekletir; antrenmandayken sessiz gelir.</div>
    <div style="margin-top:12px;"><b>Hangi haberler gelsin?</b></div>
    <div class="chip-wrap" style="margin-top:6px;">${Object.entries(HABER_TUR).map(([k, ad]) => `<button class="chip ${haberIster(state.config.bildirimKapali, k) ? "active-cyan" : ""}" onclick="haberTurYaz('${k}')">${ad}</button>`).join("")}</div>
    <div class="muted" style="font-size:12px;">Eşinin notları, ilaç saatin ve kurduğun hatırlatmalar bunlardan bağımsız gelir.</div>
    <div style="margin-top:12px;"><b>Kendiliğinden uyarılar</b> <span class="muted">günde en çok 3</span></div>
    <div class="chip-wrap" style="margin-top:6px;">${Object.entries(UYARI_TUR).map(([k, ad]) => `<button class="chip ${state.jarvis.uyariKapali?.[k] ? "" : "active-cyan"}" onclick="jarvisUyariAyar('${k}')">${ad}</button>`).join("")}</div>
    <div style="margin-top:12px;"><b>Hatırlatmalar</b></div>
    ${(state.jarvis.hatirlatma || []).map(h => `<div class="jv-not"><span>${escapeHtml(h.metin)}<br /><small class="muted">${h.tekrar ? TEKRAR[h.tekrar] : h.tarih.split("-").reverse().join(".")} ${h.saat}</small></span><button class="btn btn-xs btn-ghost" title="Düzelt" onclick="jarvisHatirlatmaDuzelt(${h.id})">✏️</button><button class="btn btn-xs btn-ghost" title="Sil" onclick="jarvisHatirlatmaSil(${h.id})">🗑️</button></div>`).join("")}
    <input id="hatirlatmaMetin" maxlength="200" placeholder="Neyi hatırlatayım?" style="margin:8px 0 0;width:100%;" />
    <div class="row" style="gap:6px;margin-top:6px;"><input id="hatirlatmaTarih" type="date" aria-label="Gün" value="${todayISO()}" style="margin:0;flex:1;min-width:0;" /><input id="hatirlatmaSaat" type="time" aria-label="Saat" style="margin:0;flex:1;min-width:0;" /></div>
    <div class="row" style="gap:6px;margin-top:6px;"><select id="hatirlatmaTekrar" aria-label="Tekrar" style="margin:0;flex:1;"><option value="">Bir kez</option>${Object.entries(TEKRAR).map(([k, ad]) => `<option value="${k}">${ad}</option>`).join("")}</select><button id="hatirlatmaDugme" class="btn btn-sm btn-cyan" onclick="jarvisHatirlatmaKaydet()">Ekle</button></div>
    <div class="muted" style="margin-top:10px;">Brifing şimdi gelse böyle olurdu:</div>
    <div class="jv-ornek"><b>${escapeHtml(o.baslik)}</b>\n${escapeHtml(o.metin)}</div>`;
}
