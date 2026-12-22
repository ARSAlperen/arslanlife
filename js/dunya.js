// Dünya sofrası: her hafta farklı ülkelerden dört yemek önerisi. Yenen yemek ülkesini haritada boyar; 1 yemek ile 2 ve üstü ayrı renktir.
// Haftanın önerisi tarihten hesaplanır, iki telefonda aynı çıkar; yalnız değişenler ve yapılanlar yazılır.
// shared.dunya [{ id, updatedAt, tur: "yapildi", ulke, yemek, tarih } | { id: "h-<pazartesi>-<sıra>", tur: "degis", kez }]
import { state, saveLocal, todayISO, escapeHtml } from "./state.js?v=8.35.0";
import { pushSharedToCloud } from "./firebase.js?v=8.35.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.35.0";
import { showToast } from "./ui.js?v=8.35.0";
import { panelEkle, kutuEkle } from "./panel.js?v=8.35.0";
import { haftaBasi } from "./macera.js?v=8.35.0";
import { alisveriseEkle } from "./liste.js?v=8.35.0";

// Hepsi iyi pişmiş yapılabilir: çiğ balık, az pişmiş et ve alkol isteyen yemek yok.
const HAVUZ = `IT|Lazanya|Kat kat hamur, kıymalı sos, bol peynir;IT|Mantarlı risotto|Kısık ateşte sabır isteyen pirinç;IT|Gnocchi|Patatesten küçük bulutlar;JP|Oyakodon|Tavuk ve yumurtalı pilav kâsesi;JP|Tonkatsu usulü tavuk|Çıtır kaplama, lahana salatası;JP|Yakisoba|Tavada sebzeli erişte;MX|Tavuklu taco|Mısır ekmeği, salsa, avokado;MX|Enchilada|Fırında soslu dürüm;IN|Tereyağlı tavuk|Domatesli, baharatlı, yumuşacık;IN|Chana masala|Baharatlı nohut;IN|Palak paneer|Ispanaklı peynir;TH|Pad thai|Tatlı ekşi pirinç eriştesi;TH|Yeşil köri|Hindistan cevizi sütlü tavuk;CN|Gong bao tavuk|Fıstıklı, hafif acı;CN|Mapo tofu|Baharatlı soya peyniri;KR|Bibimbap|Renk renk sebzeli pilav kâsesi;KR|Bulgogi|Tatlı soyalı ince et;VN|Pho|Saatlerce kaynayan mis kokulu çorba;GR|Musakka|Patlıcan, kıyma, beşamel;GR|Gemista|Fırında pirinçli dolma;ES|Paella|Safranlı pilav, tavuklu;ES|Tortilla de patatas|Patatesli kalın omlet;FR|Ratatouille|Provence'ın sebze güveci;FR|Kiş Loren|Kremalı, mantarlı tart;FR|Soğan çorbası|Üstü peynirli kızarmış ekmek;DE|Käsespätzle|Peynirli minik hamurlar;DE|Patates çorbası|Kış akşamı klasiği;HU|Gulaş|Bol kırmızı biberli et yemeği;RU|Beef stroganof|Kremalı mantarlı et;RU|Pelmeni|Küçük Rus mantısı;UA|Borş|Pancarlı kıpkırmızı çorba;PL|Pierogi|Patates dolgulu mantı;GE|Haçapuri|Peynirli kayık ekmek;GE|Hinkali|Sulu Gürcü mantısı;AZ|Plov|Safranlı Azeri pilavı;AZ|Düşbere|Parmak ucu kadar mantı;UZ|Özbek pilavı|Havuçlu, etli, tek kazanda;KZ|Beşbarmak|Geniş erişte üstünde et;IR|Fesenjan|Nar ve cevizli tavuk;IR|Kuku sabzi|Yemyeşil otlu omlet;SY|Fettuş ve kibbe|Çıtır ekmekli salata, içli köfte;LB|Mücedere|Mercimekli pilav, bol soğan;TN|Şakşuka|Baharatlı domateste yumurta;EG|Koşari|Mercimek, makarna, pilav bir arada;MA|Tavuklu tajin|Limonlu, zeytinli güveç;MA|Harira|Nohutlu, domatesli çorba;TN|Kuskus|Sebzeli, etli;ET|Misir wat|Baharatlı kırmızı mercimek;SN|Tavuk yassa|Bol soğanlı, limonlu;NG|Jollof pilavı|Domatesli ateşli pilav;ZA|Bobotie|Üstü yumurtalı baharatlı kıyma;KE|Ugali ve sukuma|Mısır lapası, kara lahana;US|Mac and cheese|Fırında peynirli makarna;US|Barbekü tavuk|Tatlı isli sos;CA|Poutine|Patates, peynir, et sosu;BR|Feijoada|Siyah fasulyeli güveç, tavuklu;BR|Pão de queijo|Peynirli minik ekmekler;AR|Empanada|El böreğinin Arjantinli kuzeni;PE|Ají de gallina|Kremalı, cevizli tavuk;PE|Lomo saltado|Tavada et, soğan, patates;CO|Arepa|Dolgulu mısır ekmeği;CU|Arroz con pollo|Tek tencerede tavuklu pilav;JM|Jerk tavuk|Baharatlı ada tavuğu;GB|Çoban böreği|Kıymanın üstünde patates püresi;GB|Fish and chips|Çıtır balık, patates;IE|İrlanda güveci|Kuzu, patates, havuç;SE|İsveç köftesi|Kremalı sos, patates püresi;NO|Fırında somon ve dereotu|Fiyort havası;FI|Somon çorbası|Sütlü, dereotlu;PT|Bacalhau à Brás|Yumurtalı, patatesli morina;NL|Stamppot|Sebzeli patates ezmesi;BE|Waterzooi|Kremalı tavuk çorbası;CH|Rösti|Çıtır patates, üstünde yumurta;AT|Şnitzel|İnce, altın rengi;CZ|Svíčková|Kremalı sebze soslu et;RO|Sarmale|Lahana sarmasının Rumeni;BG|Banitsa|Bulgar böreği;RS|Karacorceva şnitzel|Rulo, çıtır;BA|Bosna böreği|Kol kalınlığında, kıymalı;AL|Tavë kosi|Yoğurtlu fırın kuzu;HR|Pašticada|Ağır ağır pişen tatlımsı et;ID|Nasi goreng|Endonezya usulü kavrulmuş pilav;MY|Laksa|Hindistan cevizi sütlü erişte;PH|Tavuk adobo|Sirkeli, soyalı;PK|Tavuk karahi|Domatesli, zencefilli;LK|Mercimek dhal|Hindistan cevizli;NP|Momo|Himalaya mantısı;MN|Buuz|Buharda etli mantı;AU|Aussie burger|Pancarlı, yumurtalı burger;NZ|Tatlı patates köriği|Kumara ile;CL|Pastel de choclo|Mısır püreli kıyma;SA|Kabsa|Baharatlı tavuklu pilav;YE|Mandi|Tandır kokulu pirinç ve et;AF|Mantu|Yoğurtlu Afgan mantısı;CD|Moambe tavuk|Fıstık soslu;GH|Fıstık çorbası|Tavuklu, koyu`
  .split(";").map(x => { const [ulke, yemek, soz] = x.split("|"); return { ulke, yemek, soz }; });
const adlar = (() => { try { return new Intl.DisplayNames("tr", { type: "region" }); } catch { return null; } })();
export const ulkeAdi = (k) => { try { return adlar?.of(k) || k; } catch { return k; } };
export const bayrak = (k) => (/^[A-Z]{2}$/.test(k) ? String.fromCodePoint(...[...k].map(c => 127397 + c.charCodeAt(0))) : "🏳️");
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const yapilan = () => canli(state.shared.dunya).filter(x => x.tur === "yapildi");
const kisa = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
export function dunyaSayi() { const o = {}; yapilan().forEach(y => { (o[y.ulke] ||= new Set()).add(y.yemek.toLocaleLowerCase("tr-TR")); }); return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.size])); }

// ---- haftanın dört yemeği ----
function karistir(l, tohum) {
  const a = [...l];
  let s = [...tohum].reduce((t, c) => (Math.imul(t, 31) + c.charCodeAt(0)) >>> 0, 7);
  for (let i = a.length - 1; i > 0; i--) { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function dunyaHafta() {
  const h = haftaBasi(), once = new Set(yapilan().filter(y => y.tarih < h).map(y => y.ulke)), l = karistir(HAVUZ, h), sira = [...l.filter(x => !once.has(x.ulke)), ...l.filter(x => once.has(x.ulke))];
  const tek = [], gordu = new Set();
  sira.forEach(x => { if (!gordu.has(x.ulke)) { gordu.add(x.ulke); tek.push(x); } });
  return [0, 1, 2, 3].map(i => {
    const kez = canli(state.shared.dunya).find(x => x.id === `h-${h}-${i}`)?.kez || 0, x = tek[(i + kez * 4) % tek.length];
    return { ...x, i, bitti: yapilan().some(y => y.tarih >= h && y.ulke === x.ulke && y.yemek === x.yemek) };
  });
}
const kaydet = (yeni) => { state.shared.dunya = [...(state.shared.dunya || []).filter(x => x?.id !== yeni.id), { ...yeni, updatedAt: Date.now() }]; saveLocal(); pushSharedToCloud(true); window.kkCiz?.(); };
export function dunyaDegis(i) { const id = `h-${haftaBasi()}-${i}`; kaydet({ id, tur: "degis", kez: (canli(state.shared.dunya).find(x => x.id === id)?.kez || 0) + 1 }); }
// Yazılacak kaydı kurar; aynı yemek zaten haritadaysa yeni: false döner.
export function dunyaKaydi(ulke, yemek, tarih = todayISO()) {
  const k = String(ulke || "").toUpperCase(), y = kisa(yemek, 80);
  if (!/^[A-Z]{2}$/.test(k) || ulkeAdi(k) === k) throw new Error("Hangi ülke olduğunu anlayamadım");
  if (!y) throw new Error("Hangi yemek olduğunu anlayamadım");
  const eski = yapilan().find(x => x.ulke === k && x.yemek.toLocaleLowerCase("tr-TR") === y.toLocaleLowerCase("tr-TR"));
  return { yeni: !eski, n: (dunyaSayi()[k] || 0) + (eski ? 0 : 1), kayit: { id: Date.now(), updatedAt: Date.now(), tur: "yapildi", ulke: k, yemek: y, tarih } };
}
function dunyaIsaretle(ulke, yemek) { const r = dunyaKaydi(ulke, yemek); if (r.yeni) kaydet(r.kayit); return r; }
export function dunyaYedik(i) {
  const x = dunyaHafta()[i];
  if (!x) return;
  const { n } = dunyaIsaretle(x.ulke, x.yemek);
  showToast(n > 1 ? `${bayrak(x.ulke)} ${ulkeAdi(x.ulke)} altın oldu, ${n} yemek!` : `${bayrak(x.ulke)} ${ulkeAdi(x.ulke)} haritada boyandı!`, { type: "success", duration: 4000 });
}
export function dunyaEkle() {
  const u = document.getElementById("dunyaUlke")?.value, e = document.getElementById("dunyaYemek");
  try { dunyaIsaretle(u, e?.value); if (e) e.value = ""; } catch (h) { showToast(h.message); }
}
export function dunyaSil(id) {
  const x = yapilan().find(y => y.id === id);
  if (!x) return;
  kaydet({ ...x, deleted: true });
  showToast(`${x.yemek} haritadan silindi.`, { undoLabel: "Geri al", onUndo: () => { const { deleted, ...y } = x; kaydet({ ...y, deleted: false }); } });
}

// ---- tarif: deftere yazılır, oradan eller serbest pişirilir ----
let mesgul = -1;
const defterde = (x) => canli(state.shared.tarifler).find(t => t.ad === x.yemek);
export async function dunyaTarif(i) {
  const x = dunyaHafta()[i];
  if (!x || mesgul >= 0) return;
  if (!state.config.geminiKey) { showToast("Tarif için Ayarlar'a Gemini anahtarı gerekli."); return; }
  mesgul = i;
  window.kkCiz?.();
  try {
    const gebe = Boolean(state.shared.pregnancy?.startDate);
    const r = extractJsonObject(await callGemini(`${ulkeAdi(x.ulke)} mutfağından "${x.yemek}" (${x.soz}) için iki kişilik ev tarifi yaz. Türkiye'de markette bulunan malzemeler; bulunmayanın yerine geçeni yaz. Alkol kullanma.${gebe ? " Biri gebe: et, balık ve yumurta tam pişsin; pastörize olmayan ya da küflü peynir, çiğ malzeme olmasın." : ""}
SADECE JSON: {"dk":40,"malzeme":["200 g pirinç"],"yapilis":["kısa adım, süreyi dakika olarak yaz"],"bilgi":"yemeğin hikâyesinden tek ilginç cümle, emin değilsen boş"} En çok 14 malzeme, 9 adım.`, true, { fast: true, maxOutputTokens: 1500 }));
    const l = (v, n) => (Array.isArray(v) ? v : []).map(s => kisa(s, 240)).filter(Boolean).slice(0, n), malzeme = l(r?.malzeme, 14), yapilis = l(r?.yapilis, 9);
    if (!malzeme.length || !yapilis.length) throw new Error("boş tarif");
    if (!defterde(x)) state.shared.tarifler = [{ id: Date.now(), updatedAt: Date.now(), ad: x.yemek, porsiyon: 2, malzeme, yapilis, link: "", dunya: x.ulke, bilgi: kisa(r.bilgi, 220) }, ...(state.shared.tarifler || [])];
    saveLocal();
    pushSharedToCloud(true);
  } catch (e) { console.warn("Dünya tarifi:", e); showToast("Tarifi yazamadım, birazdan tekrar dener misin?", { type: "error" }); }
  mesgul = -1;
  window.kkCiz?.();
}
export function dunyaListe(i) { const t = defterde(dunyaHafta()[i] || {}), n = t ? alisveriseEkle(t.malzeme.map(text => ({ text }))) : 0; if (n) { saveLocal(); pushSharedToCloud(true); } showToast(n ? `🛒 ${n} malzeme listeye eklendi.` : "Hepsi zaten listede."); }

// ---- harita ----
let HARITA = null, buyuk = false, secili = "";
const yukle = () => { if (!HARITA) import("./dunya-harita.js?v=8.35.0").then(m => { HARITA = m.HARITA; window.kkCiz?.(); }).catch(() => {}); };
const kap = () => document.querySelector(".dn-kap");
export function dunyaBuyut() { buyuk = !buyuk; window.kkCiz?.(); if (kap()) kap().scrollLeft = kap().scrollWidth * 0.36; }
export function dunyaSec(k) { const x = kap()?.scrollLeft || 0; secili = secili === k ? "" : k; window.kkCiz?.(); if (kap()) kap().scrollLeft = x; }
function haritaHtml() {
  if (!HARITA) { yukle(); return `<div class="kk-tamam">Harita açılıyor…</div>`; }
  const n = dunyaSayi(), oneri = new Set(dunyaHafta().filter(x => !x.bitti).map(x => x.ulke));
  return `<div class="dn-kap ${buyuk ? "buyuk" : ""}"><svg class="dn-harita" viewBox="0 0 1000 430" role="img" aria-label="Dünya haritası">${Object.entries(HARITA).map(([k, [, , d]]) => `<path d="${d}" class="${n[k] > 1 ? "cok" : n[k] ? "bir" : oneri.has(k) ? "oneri" : ""} ${secili === k ? "secili" : ""}" ${k[0] === "_" ? "" : `onclick="dunyaSec('${k}')"`}/>`).join("")}${Object.keys(n).filter(k => HARITA[k]).map(k => `<circle cx="${HARITA[k][0]}" cy="${HARITA[k][1]}" r="${buyuk ? 5 : 8}" class="${n[k] > 1 ? "cok" : "bir"}"/>`).join("")}</svg></div>
    <div class="dn-ayrac"><span><i class="bir"></i>1 yemek</span><span><i class="cok"></i>2 ve üstü</span><span><i class="oneri"></i>Bu hafta</span><button class="kk-d" onclick="dunyaBuyut()">${buyuk ? "Küçült" : "Yakınlaştır"}</button></div>
    ${secili ? `<div class="kk-tamam">${bayrak(secili)} <b>${escapeHtml(ulkeAdi(secili))}</b>: ${escapeHtml(yapilan().filter(y => y.ulke === secili).map(y => y.yemek).join(", ") || HAVUZ.filter(x => x.ulke === secili).map(x => `${x.yemek} denenebilir`).join(", ") || "henüz tatmadınız")}</div>` : ""}`;
}
panelEkle("dunya", () => {
  const n = dunyaSayi(), u = Object.keys(n).length, son = yapilan().sort((a, b) => b.id - a.id).slice(0, 12), kodlar = Object.keys(HARITA || {}).filter(k => k[0] !== "_").map(k => [k, ulkeAdi(k)]).sort((a, b) => a[1].localeCompare(b[1], "tr"));
  return { ad: "🌍 Dünya sofrası", ic: `${haritaHtml()}<div class="kk-alt">${u ? `${u} ülke, ${yapilan().length} yemek. ` : ""}Bu haftanın sofrası</div>
    ${dunyaHafta().map(x => { const t = defterde(x); return `<div class="dn-yemek ${x.bitti ? "bitti" : ""}"><span class="dn-bayrak">${bayrak(x.ulke)}</span><div><b>${escapeHtml(x.yemek)}</b><small>${escapeHtml(ulkeAdi(x.ulke))}. ${escapeHtml(t?.bilgi || x.soz)}</small>
      <div class="kk-dugmeler">${x.bitti ? `<span class="iki">Haritada ✓</span>` : `${t ? `<button class="kk-d" onclick="mutfakEller('defter','${t.id}')">👩‍🍳 Pişirelim</button><button class="kk-d" onclick="dunyaListe(${x.i})">🛒 Malzemeler</button>` : `<button class="kk-d" ${mesgul >= 0 ? "disabled" : ""} onclick="dunyaTarif(${x.i})">${mesgul === x.i ? "Yazıyorum…" : "📖 Tarif"}</button><button class="kk-d" onclick="dunyaDegis(${x.i})">🔄 Başka ülke</button>`}<button class="kk-d dolu" onclick="dunyaYedik(${x.i})">✓ Yedik</button>`}</div></div></div>`; }).join("")}
    <div class="kk-alt">Başka bir şey mi yediniz?</div><div class="kk-ekle"><select id="dunyaUlke">${kodlar.map(([k, a]) => `<option value="${k}">${escapeHtml(a)}</option>`).join("")}</select><input id="dunyaYemek" placeholder="Yemeğin adı" enterkeyhint="done" onkeydown="if(event.key==='Enter')dunyaEkle()" /><button class="kk-d dolu" onclick="dunyaEkle()">Boya</button></div>
    ${son.length ? `<div class="kk-alt">Sofra günlüğü</div>${son.map(y => `<div class="kk-is"><span class="kk-ik">${bayrak(y.ulke)}</span><div><b>${escapeHtml(y.yemek)}</b><small>${escapeHtml(ulkeAdi(y.ulke))}, ${new Date(`${y.tarih}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}</small></div><button class="kk-d" title="Sil" onclick="dunyaSil(${y.id})">🗑️</button></div>`).join("")}` : ""}` };
});
kutuEkle("dunya", () => { const u = Object.keys(dunyaSayi()).length, x = dunyaHafta().find(y => !y.bitti); return ["🌍", "Dünya sofrası", u ? `${u} ülke tadıldı` : x ? `${bayrak(x.ulke)} ${x.yemek}` : "Haritaya bak"]; });
