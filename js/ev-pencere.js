// Ana ekrandaki ev penceresi: Scriptable uygulamasındaki küçük kod (js/ev-pencere-kod.js) buradan yazılanı gösterir.
// Uygulama üç günün planını, eşin son notunu ve evin üç resmini (gündüz, akşam, gece) bildirim sunucusuna koyar.
// Pencerenin anahtarı yalnız bunları okur. Kişiye özel işler, hatırlatmalar ve günü gelmemiş notlar yazılmaz.
import { state, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=8.92.2";
import { konuMu } from "./suzgec.js?v=8.92.2";
import { gunEkle } from "./brifing.js?v=8.92.2";
import { akisKur, duzenOku } from "./gun-akisi.js?v=8.92.2";
import { gunesSaati } from "./hava.js?v=8.92.2";
import { kalanIs } from "./simge.js?v=8.92.2";
import { sunucu, sunucuVar } from "./bildirim.js?v=8.92.2";
import { ustVerisi } from "./yasayan-ev.js?v=8.92.2";
import { evCiz, olayCiz, OLAY, HAYAT, kisi, kisiYeri, yatakta, kediGiydir } from "./ev-cizim.js?v=8.92.2";
import { gom } from "./roman.js?v=8.92.2";
import { pencereKodu } from "./ev-pencere-kod.js?v=8.92.2";
import { panelEkle } from "./panel.js?v=8.92.2";
import { showToast } from "./ui.js?v=8.92.2";

const DEPO = "arslanlife_evpencere", RESIM_ARA = 20 * 3600000;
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
    (state.shared.events || []).filter(e => e && !e.deleted && e.date === iso && (!e.randevu || e.randevu.kime === ad)).forEach(e => ekle(dk(e.time), "📅", e.title));
    (state.jarvis?.takvim || []).filter(t => t.gun === iso).forEach(t => ekle(dk(t.bas), "💼", t.ad || "Takvimde dolu"));
  }
  (state.shared.gorev?.[iso] || []).filter(t => t && !t.done && !t.deleted && t.saat && (!t.assignee || t.assignee === "İkimiz" || t.assignee === ad)).forEach(t => ekle(dk(t.saat), "✅", t.text));
  return l.sort((a, b) => a.b - b.b).slice(0, 8);
}
export function pencereVerisi() {
  const d = duzenOku(), b = todayISO();
  return { gunler: [0, 1, 2].map(n => gunEkle(b, n)).map(t => ({ t, l: gunPlani(t), is: kalanIs(t) })), gunes: gunesSaati(), duzen: [dk(d.uyan) ?? 450, Math.max(1200, dk(d.yat) || 1410)] };
}
// Eşin son notu. İki kişininki de yazılır: not gönderen uygulamadan çıkınca eşinin penceresi onun uygulaması açılmadan yenilenir.
export function pencereNotu(kime, simdi = Date.now()) {
  const p = (state.shared.jarvisPosta || []).filter(x => x && !x.deleted && !x.cevap && !x.goruldu && x.kime === kime && !(x.an > simdi) && simdi - Math.max(x.id, x.an || 0) < 48 * 3600000 && !konuMu(x.metin)).at(-1);
  return p ? { metin: p.metin === "💗" ? "💗 Seni düşünüyor" : p.metin ? String(p.metin).slice(0, 160) : "🎤 Sesli not", kimden: profileDisplayName(p.kimden), ts: Math.max(p.id, p.an || 0) } : {};
}

// ---- resimler ----
const SAHNE = {
  gunduz: { kedi: [["luna", "minder"], ["ra", "bardak"]] },
  aksam: { kedi: [["luna", "mamabekle"], ["ra", "otur"]] },
  gece: { kedi: [] }
};
function resimSvg(vakit) {
  const v = ustVerisi();
  if (!v) return "";
  const gece = vakit !== "gunduz", kisiler = v.kisiler.map(x => x.kim), sahne = SAHNE[vakit], lamba = vakit === "aksam" ? { salon: 1, mutfak: 1, okuma: 1 } : {};
  const oda = vakit === "aksam" ? { salon: { kisi: kisiler.map((k, i) => kisi(k, kisiYeri.salon + i * 42, 66)).join("") } } : vakit === "gece" ? { yatak: { yatanlar: yatakta(kisiler) } } : {};
  const kediler = vakit === "gece" ? olayCiz(HAYAT.uyku) : sahne.kedi.map(([kim, id]) => olayCiz(OLAY.find(x => x.kim === kim && x.id === id))).join("");
  const yeterli = v.esya || {}, esya = { ...yeterli, not: 0, urun: 0, foto: /^data:/.test(yeterli.foto || "") ? yeterli.foto : "", film: (yeterli.film || []).map(f => ({ ad: f.ad })) };
  return evCiz({ gece, uykuda: vakit === "gece", bulut: 0, birikim: v.birikim, baca: v.baca, camGok: gece ? "#1b2550" : "#8fd0f5", lamba, parlak: "", etiket: "", kisiler: [], oda, esya, hayat: { gun: v.hayat?.gun }, mamaAz: false, kediler })
    .replace(/(\bid="|url\(#)yu/g, "$1pn");
}
async function resimYap(svg) {
  const kap = document.createElement("div");
  kap.innerHTML = svg;
  const s = kap.querySelector("svg"), en = 468, boy = Math.round(en * 352 / 390);
  s.querySelectorAll(".yu-kirp").forEach(x => x.remove()); // göz kapakları ekranda biçemle gizlenir, resimde olmamalı
  for (const i of s.querySelectorAll("image")) if (!i.getAttribute("href").startsWith("data:")) i.setAttribute("href", await gom(i.getAttribute("href")));
  s.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  s.setAttribute("width", en);
  s.setAttribute("height", boy);
  const r = new Image();
  r.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(s))}`;
  await r.decode();
  const c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = en;
  c.height = boy;
  // Safari gömülü kedi resimlerini ilk çizimde boş bırakabilir; kısa bir aradan sonra ikinci kez çizilir (js/roman.js ile aynı).
  x.drawImage(r, 0, 0);
  await new Promise(t => setTimeout(t, 120));
  x.clearRect(0, 0, en, boy);
  x.drawImage(r, 0, 0);
  return c.toDataURL("image/png").split(",")[1];
}
export async function pencereResmi(vakit) {
  const eski = ustVerisi()?.giyim;
  kediGiydir("");
  const svg = resimSvg(vakit);
  kediGiydir(eski);
  return svg ? resimYap(svg) : "";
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
    if (d.acik && !kapanirken && ustVerisi() && Date.now() - (d.resimTs || 0) > RESIM_ARA) {
      let tamam = 0;
      for (const v of Object.keys(SAHNE)) { const r = await pencereResmi(v); if (r && await yolla(ben(), v, r)) tamam++; }
      if (tamam === 3) yaz({ resimTs: Date.now() });
    }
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
  return { ad: "🖼️ Ev penceresi", ic: `<div id="evPencerePanel"><p class="eh-soz">Ev, sıradaki iş ve ${escapeHtml(profileDisplayName(partnerProfileId()))} tarafından bırakılan not telefonun ana ekranında durur. Ücretsiz Scriptable uygulamasıyla çalışır, bir kez kurulur.</p>
    <ol class="ep-adim"><li><a href="https://apps.apple.com/app/scriptable/id1405459188" target="_blank" rel="noopener">Scriptable'ı indir</a></li>
    <li><button class="kk-d dolu tam" ${hazir ? "" : "disabled"} onclick="pencereKopyala()">${hazir ? "📋 Kodu kopyala" : izinHata ? "Kod alınamadı" : "Hazırlanıyor…"}</button>${izinHata ? `<small>${izinHata}</small>` : ""}</li>
    <li>Scriptable'da sağ üstteki <b>+</b> işaretine dokun, kodu yapıştır, adını <b>Ev</b> yap, <b>Done</b> de.</li>
    <li>Telefonun ana ekranına basılı tut, sol üstten <b>Düzenle</b>, <b>Araç Takımı Ekle</b>, <b>Scriptable</b>. Orta ya da büyük boyu seç.</li>
    <li>Eklenen kareye basılı tut, <b>Araç Takımını Düzenle</b> de, <b>Script</b> satırından <b>Ev</b>'i seç.</li></ol>
    <label class="row ep-secim"><span>Dokununca ArslanLife'ı açmayı dene<small>Her iPhone'da çalışmayabilir. Kapalıyken pencerenin büyüğü açılır. Değiştirince kodu yeniden kopyala.</small></span><input type="checkbox" class="ay-anahtar" ${d.dokun === "uygulama" ? "checked" : ""} onchange="pencereTazele(this.checked)" /></label>
    ${d.acik ? `<p class="eh-soz">Bu telefonda açık. iPhone pencereyi genellikle 15 ile 60 dakikada bir tazeler.</p><button class="kk-d tam" onclick="pencereKapat()">Göndermeyi durdur</button>` : ""}</div>` };
});
export function pencereAc() { window.goHome(); window.kkPanel("evpencere"); izinAl(); }
export async function pencereKopyala() {
  const adres = JSON.parse(localStorage.getItem("arslanlife_bildirim") || "{}").url;
  try { await navigator.clipboard.writeText(pencereKodu({ adres, kisi: ben(), izin, dokun: oku().dokun || "pencere" })); } catch { showToast("Kopyalanamadı, yeniden dokun."); return; }
  yaz({ acik: 1, resimTs: 0, iz: {} });
  showToast("Kod kopyalandı. Scriptable'da yapıştır.", { type: "success", duration: 5000 });
  window.kkPanel("evpencere");
  yenile();
}
export function pencereTazele(acik) { yaz({ dokun: acik ? "uygulama" : "pencere" }); }
export function pencereKapat() { yaz({ acik: 0 }); window.kkPanel("evpencere"); showToast("Pencereye artık yeni bilgi gitmez."); }
