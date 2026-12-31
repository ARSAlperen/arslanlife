// Ana ekrandaki ev penceresi: Scriptable uygulamasındaki küçük kod (js/ev-pencere-kod.js) buradan yazılanı gösterir.
// Uygulama üç günün planını ve eşin son notunu bildirim sunucusuna koyar. Kedi resimleri (kedi/pencere-*.png) siteden iner.
// Pencerenin anahtarı yalnız bunları okur. Kişiye özel işler, hatırlatmalar ve günü gelmemiş notlar yazılmaz.
import { kimin, kayitIkon } from "./tekrar.js?v=9.81.0";
import { state, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.81.0";
import { konuMu } from "./suzgec.js?v=9.81.0";
import { gunEkle } from "./brifing.js?v=9.81.0";
import { akisKur, duzenOku } from "./gun-akisi.js?v=9.81.0";
import { gunesSaati } from "./hava.js?v=9.81.0";
import { kalanlar } from "./simge.js?v=9.81.0";
import { sunucu, sunucuVar } from "./bildirim.js?v=9.81.0";
import { pencereKodu } from "./ev-pencere-kod.js?v=9.81.0";
import { gorulenGelen } from "./gelen.js?v=9.81.0";
import { biletler } from "./gise-veri.js?v=9.81.0";
import { kapiDk, koltukKisa } from "./gise-gece.js?v=9.81.0";
import { panelEkle } from "./panel.js?v=9.81.0";
import { showToast } from "./ui.js?v=9.81.0";

const DEPO = "arslanlife_evpencere";
const oku = () => { try { return JSON.parse(localStorage.getItem(DEPO)) || {}; } catch { return {}; } };
const yaz = (y) => { try { localStorage.setItem(DEPO, JSON.stringify({ ...oku(), ...y })); } catch {} };
const ben = () => state.config?.profile || "alperen";
const dk = (s) => { const m = String(s || "").match(/^(\d{1,2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

// ---- pencerede yazanlar ----
function gunPlani(iso) {
  const ad = profileDisplayName(), l = [];
  const ekle = (b, ikon, ne) => { if (b != null && ne && !konuMu(ne)) l.push({ b, ikon, ad: String(ne).slice(0, 60) }); };
  if (iso === todayISO()) akisKur().akis.filter(x => !["is", "mesgul", "hatirlatma", "gorev"].includes(x.tur)).forEach(x => ekle(x.b, x.ikon, x.ad));
  else {
    (state.shared.events || []).filter(e => e && !e.deleted && e.date === iso && (!e.randevu && !e.plan || [ad, "İkimiz"].includes(kimin(e)))).forEach(e => ekle(dk(e.time), kayitIkon(e, "📅"), e.title));
    (state.jarvis?.takvim || []).filter(t => t.gun === iso).forEach(t => ekle(dk(t.bas), "💼", t.ad || "Takvimde dolu"));
  }
  // Biletli gecede kapı saati ve koltuk ayrı satırdır: o gün kilit ekranındaki bilet kapıyı ve yeri yazar.
  biletler().filter(e => e.date === iso && e.time).forEach(e => ekle(kapiDk(e), "🎟️", `Kapı${koltukKisa(e) ? `, ${koltukKisa(e)}` : ""}, ${e.title}`));
  (state.shared.gorev?.[iso] || []).filter(t => t && !t.done && !t.deleted && t.saat && (!t.assignee || t.assignee === "İkimiz" || t.assignee === ad)).forEach(t => ekle(dk(t.saat), "✅", t.text));
  return l.sort((a, b) => a.b - b.b).slice(0, 8);
}
// Saati olmayan ilk iş kilit ekranındaki bilette adıyla yazar; saatliler zaten plandadır.
function gunIsleri(iso) {
  const l = kalanlar(iso), ilk = l.map(t => t.saat ? "" : String(t.text || t.title || "").trim()).find(s => s && !konuMu(s));
  return { is: l.length, ...(ilk ? { ilkIs: ilk.slice(0, 60) } : {}) };
}
// 35/#26: Bugünkü canlı spor / dinlenme durumu (kilit ekranı widget satırı)
export function gunSporDurumu(bugun = todayISO()) {
  if (state.spor?.activeSession) return `Spor sürüyor (${state.spor.activeSession.type || "Gym"})`;
  const bugunku = (state.spor?.history || []).filter(w => String(w?.date || "").startsWith(bugun));
  if (bugunku.length) {
    const dkTop = bugunku.reduce((t, w) => t + (Number(w.duration) || 45), 0);
    return `Spor tamam: ${bugunku[0].type || "Gym"} ${dkTop} dk`;
  }
  return "Dinlenme günü";
}
export function pencereVerisi() {
  const d = duzenOku(), b = todayISO();
  return { gunler: [0, 1, 2].map(n => gunEkle(b, n)).map(t => ({ t, l: gunPlani(t), ...gunIsleri(t) })), gunes: gunesSaati(), duzen: [dk(d.uyan) ?? 450, Math.max(1200, dk(d.yat) || 1410)], dokun: oku().dokunma === "kestirme" ? "kestirme" : "", gorulen: gorulenGelen(), spor: gunSporDurumu(b) };
}
// Eşin son notu. İki kişininki de yazılır: not gönderen uygulamadan çıkınca eşinin penceresi onun uygulaması açılmadan yenilenir.
export function pencereNotu(kime, simdi = Date.now()) {
  const p = (state.shared.jarvisPosta || []).filter(x => x && !x.deleted && !x.cevap && !x.goruldu && x.kime === kime && !(x.an > simdi) && simdi - Math.max(x.id, x.an || 0) < 48 * 3600000 && !konuMu(x.metin)).at(-1);
  return p ? { metin: p.metin === "💗" ? "💗 Seni düşünüyor" : p.metin ? String(p.metin).slice(0, 160) : "🎤 Sesli not", kimden: profileDisplayName(p.kimden), ts: Math.max(p.id, p.an || 0) } : {};
}

// ---- gönderme ----
const yolla = (kisi, ad, govde, son = false) => sunucu({ is: "pencere-yaz", kisi, ad, govde }, son).then(r => Boolean(r?.ok));
let mesgul = false;
async function yenile(kapanirken = false) {
  if (!sunucuVar() || (mesgul && !kapanirken)) return;
  mesgul = true;
  try {
    const d = oku(), iz = { ...d.iz }, isler = [];
    for (const k of [ben(), partnerProfileId()]) { const n = JSON.stringify(pencereNotu(k)); if ((iz[`not-${k}`] || "{}") !== n) isler.push([k, "not", n, `not-${k}`]); }
    if (d.acik) { const v = JSON.stringify(pencereVerisi()); if (iz.veri !== v) isler.push([ben(), "veri", v, "veri"]); }
    // Kapanırken istekler aynı anda yola çıkar; sırayla beklenirse telefon ikinciyi göndermeden uykuya dalar.
    await Promise.all(isler.map(async ([k, ad, govde, iziAd]) => { if (await yolla(k, ad, govde, kapanirken)) iz[iziAd] = govde; }));
    if (isler.length) yaz({ iz });
  } catch (e) { console.warn("Ev penceresi:", e?.message || e); } finally { mesgul = false; }
}
export function pencereKur() {
  setTimeout(yenile, 15000);
  setInterval(() => { if (!document.hidden) yenile(); }, 5 * 60000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) yenile(true); });
}

// ---- kurulum paneli ----
let izin = "", izinHata = "";
async function izinAl() {
  if (izin || !sunucuVar()) return;
  const r = await sunucu({ is: "pencere-izin", kisi: ben() });
  izin = r?.izin || "";
  izinHata = izin ? "" : "Sunucu henüz bu özelliği tanımıyor ya da yanıt vermedi. Biraz sonra yeniden aç.";
  if (document.getElementById("evPencerePanel")) window.kkPanel("evpencere");
}
panelEkle("evpencere", () => {
  const d = oku(), hazir = Boolean(izin);
  if (!sunucuVar()) return { ad: "🖼️ Ev penceresi", ic: `<p class="eh-soz">Bunun için önce Ayarlar, Bildirim bölümünden bildirimleri bu telefonda açmalısın. Pencere aynı sunucudan okuyor.</p>` };
  return { ad: "🖼️ Ev penceresi", ic: `<div id="evPencerePanel"><p class="eh-soz">Telefonun ana ekranında Ra sıradaki işi söyler, Luna cevap verir. ${escapeHtml(profileDisplayName(partnerProfileId()))} not bırakırsa onu da Luna okur. Ücretsiz Scriptable uygulamasıyla çalışır, bir kez kurulur.</p>
    <ol class="ep-adim"><li><a href="https://apps.apple.com/app/scriptable/id1405459188" target="_blank" rel="noopener">Scriptable'ı indir</a></li>
    <li><button class="kk-d dolu tam" ${hazir ? "" : "disabled"} onclick="pencereKopyala()">${hazir ? "📋 Kodu kopyala" : izinHata ? "Kod alınamadı" : "Hazırlanıyor…"}</button>${izinHata ? `<small>${izinHata}</small>` : ""}</li>
    <li>Scriptable'da sağ üstteki <b>+</b> işaretine dokun, kodu yapıştır, adını <b>Ev</b> yap, <b>Done</b> de.</li>
    <li>Telefonun ana ekranına basılı tut, sol üstten <b>Düzenle</b> (Edit), <b>Araç Takımı Ekle</b> (Add Widget), <b>Scriptable</b>. Orta ya da büyük boyu seç.</li>
    <li>Eklenen kareye basılı tut, <b>Araç Takımını Düzenle</b> (Edit Widget) de, <b>Script</b> satırından <b>Ev</b>'i seç.</li></ol>
    <b>Kilit ekranına iki bilet</b><p class="eh-soz">Solda sıradaki plan, sağda eşinin notu, yeni bildirim, sonraki plan ya da kalan işler yazar.</p>
    <ol class="ep-adim"><li>Kilit ekranına basılı tut, <b>Özelleştir</b> (Customize), saatin altındaki sıraya dokun.</li>
    <li>Scriptable'ın geniş penceresini iki kez ekle. Sıra doluysa önce oradakileri kaldır.</li>
    <li>İkisine de tek tek dokun, <b>Script</b> satırından <b>Ev</b>'i seç. Sağdakinin <b>Parameter</b> satırına <b>2</b> yaz.</li></ol>
    <b>Dokununca ArslanLife açılsın</b><p class="eh-soz">iPhone bunu Scriptable'dan yaptırmıyor. Kestirmeler (Shortcuts) üzerinden deneyebilirsin:</p>
    <ol class="ep-adim"><li><button class="kk-d tam" onclick="pencereAdres()">📋 Adresi kopyala</button></li>
    <li>Kestirmeler'de <b>+</b> de, <b>URL'leri Aç</b> (Open URLs) işlemini ekle, adresi yapıştır, adını <b>ArslanLife</b> yap.</li>
    <li><a href="shortcuts://run-shortcut?name=ArslanLife">Dene</a>: ArslanLife açılıyorsa aşağıdakini aç.</li></ol>
    <label class="row ep-secim"><span>Pencere kestirmeyi çalıştırsın<small>Kapalıyken Scriptable açılır. Yeniden yapıştırmak gerekmez.</small></span><input type="checkbox" class="ay-anahtar" ${d.dokunma === "kestirme" ? "checked" : ""} onchange="pencereTazele(this.checked)" /></label>
    ${d.acik ? `<p class="eh-soz">Bu telefonda açık. iPhone pencereyi genellikle 15 ile 60 dakikada bir tazeler.</p><button class="kk-d tam" onclick="pencereKapat()">Göndermeyi durdur</button>` : ""}</div>` };
});
export function pencereAc() { window.goHome(); window.kkPanel("evpencere"); izinAl(); }
export async function pencereKopyala() {
  const adres = JSON.parse(localStorage.getItem("arslanlife_bildirim") || "{}").url;
  try { await navigator.clipboard.writeText(pencereKodu({ adres, kisi: ben(), izin })); } catch { showToast("Kopyalanamadı, yeniden dokun."); return; }
  yaz({ acik: 1, iz: {} });
  showToast("Kod kopyalandı. Scriptable'da yapıştır.", { type: "success", duration: 5000 });
  window.kkPanel("evpencere");
  yenile();
}
export async function pencereAdres() { try { await navigator.clipboard.writeText("webapp://arsalperen.github.io/arslanlife/"); showToast("Adres kopyalandı.", { type: "success" }); } catch { showToast("Kopyalanamadı, yeniden dokun."); } }
export function pencereTazele(acik) { yaz({ dokunma: acik ? "kestirme" : "" }); yenile(); }
export function pencereKapat() { yaz({ acik: 0 }); window.kkPanel("evpencere"); showToast("Pencereye artık yeni bilgi gitmez."); }
