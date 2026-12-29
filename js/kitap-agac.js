// Romanda kim kimdi: karakter ağacı ve kahramanla konuşma. İkisi de kişinin okuduğu sayfayla sınırlıdır.
// Önce büyük model yalnız okunan bölümün özetini ve kişilerini çıkarır; ağaç da sohbet de SADECE bu kayıttan beslenir, böylece ileriyi ele veremez.
// Kayıt kişiseldir (eş başka sayfada olabilir): rooms/{oda}/radar/agac_{kişi}_{kitap} = { id, sayfa, toplam, ozet, kisiler, baglar, sohbet, ts }. Telefonda da kopyası durur.
import { state, escapeHtml as e } from "./state.js?v=9.48.10";
import { radarOku, radarYaz } from "./firebase.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { showToast, sadeYazi } from "./ui.js?v=9.48.10";
import { konuMu, metinSuz } from "./suzgec.js?v=9.48.10";
import { kitapSayfa } from "./kitap.js?v=9.48.10";
import { canliAc, canliKip } from "./canli.js?v=9.48.10";

const ben = () => (state.config?.profile === "zeynep" ? "zeynep" : "alperen");
const kisa = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const yerel = (id) => `arslanlife_agac_${ben()}_${id}`, uzak = (id) => `agac_${ben()}_${id}`;
const kitap = (id) => (state.shared.books || []).find(b => b && !b.deleted && String(b.id) === String(id));
const oku = (b) => { const p = b?.[ben()] || {}; return { sayfa: Number(p.page) || 0, toplam: Number(b?.pages) || 0, bitti: p.status === "read" }; };
let acik = null, k = null, secili = "", mesgul = "", hata = "", konusan = "", yazar = false, ekle = false;
const ciz = () => window.kkCiz?.();
const bos = (id) => ({ id, sayfa: 0, toplam: 0, ozet: "", kisiler: [], baglar: [], sohbet: [], ts: 0 });

function sakla() {
  k.ts = Date.now();
  const kopya = { ...k, sohbet: k.sohbet.slice(-40) };
  try { localStorage.setItem(yerel(k.id), JSON.stringify(kopya)); } catch {}
  radarYaz(uzak(k.id), kopya);
}
async function yukle(id) {
  let y = null;
  try { y = JSON.parse(localStorage.getItem(yerel(id))); } catch {}
  k = { ...bos(id), ...(y || {}) };
  const u = await radarOku(uzak(id));
  if (acik === id && u && (u.ts || 0) > (k.ts || 0)) k = { ...bos(id), ...u };
}
export async function agacAc(id, kisi = "", konus = false) {
  const b = kitap(id);
  if (!b) return;
  window.closeBookDetail?.();
  acik = b.id; k = bos(b.id); secili = ""; konusan = ""; hata = ""; mesgul = ""; yazar = ekle = false;
  await yukle(b.id);
  if (acik !== b.id) return;
  window.kkPanel("agac");
  const s = sinir(b);
  if (s.hazir && (!k.ozet && !k.bilmiyor || s.yeni)) await agacTazele();
  if (acik !== b.id || !kisi) return;
  const x = bulKisi(kisi);
  if (!x) { showToast(`${kisi} okuduğun yere kadar çıkmamış olabilir, ağaçta yok.`); return; }
  secili = x.ad; if (konus) konusan = x.ad;
  ciz();
}
// Ağaç, okuma yüzde üçten fazla ilerleyince kendi büyür.
function sinir(b) {
  const o = oku(b), oran = o.bitti ? 100 : o.toplam ? Math.min(100, Math.round(o.sayfa / o.toplam * 100)) : 0;
  return { ...o, oran, hazir: o.bitti || (o.sayfa > 0 && o.toplam > 0), yeni: !k.bilmiyor && Boolean(k.ozet) && oran - (k.oran || 0) >= 3, geri: Boolean(k.ozet) && oran < (k.oran || 0) - 2 };
}
const bulKisi = (ad) => { const q = sadeYazi(ad); return q ? k.kisiler.find(x => sadeYazi(x.ad) === q) || k.kisiler.find(x => ` ${sadeYazi(x.ad)} `.includes(` ${q} `) || sadeYazi(x.ad).split(" ").some(w => w.length > 2 && q.split(" ").includes(w))) : null; };

export async function agacTazele() {
  const b = kitap(acik), s = b && sinir(b);
  if (!s?.hazir || mesgul) return;
  if (!state.config.geminiKey) { hata = "Ağacı çıkarmak için Ayarlar'da Gemini anahtarı gerekiyor. Kişileri kendin de ekleyebilirsin."; ciz(); return; }
  mesgul = "agac"; hata = ""; ciz();
  const kimlik = b.id, benim = k.kisiler.filter(x => x.elle), benimBag = k.baglar.filter(x => x.elle);
  try {
    const eski = s.geri ? [] : k.kisiler.map(x => x.ad);
    const r = extractJsonObject(await callGemini([{ text: `Kitap: "${b.title}"${b.author ? `, ${b.author}` : ""}. Okur kitabın ${s.bitti ? "tamamını okudu" : `ilk yüzde ${s.oran} kadarını okudu (${s.toplam} sayfanın ${s.sayfa}. sayfası)`}.
${s.bitti ? "" : `EN ÖNEMLİ KURAL: Okurun gelmediği yeri ele verme. Yüzde ${Math.max(1, s.oran - 2)} noktasından sonra ortaya çıkan kişi, akrabalık, ilişki, ölüm, ihanet, kimlik ya da olayı yazma; ima da etme. Bir şeyin nerede geçtiğinden emin değilsen YAZMA.`}
Bu kitabı gerçekten bilmiyorsan "biliyor" alanını false yap, uydurma. Kurgu değilse de false yap.
İstenen:
- "ozet": okunan bölümde olanlar, sırasıyla, en çok 900 karakter.
- "kisiler": okunan bölümde görünen en çok 22 kişi. "kim": tek kısa cümle, okurun şu ana kadar bildiğiyle. "ses": nasıl konuşur, birkaç sözcük. "o": önem 1-3.
- "baglar": en çok 34 bağ. {"a","b","ne","ters"}: "ne" a'nın b'ye göre ne olduğu ("kızı", "arkadaşı", "kocası"), "ters" b'nin a'ya göre ne olduğu ("babası", "arkadaşı", "karısı"). Adlar kisiler listesindeki gibi birebir yazılır.
${eski.length ? `Önceki listede şu adlar var, aynı kişiye aynı adı ver: ${eski.join(", ")}.\n` : ""}Türkçe yaz, adları Türkçe baskılarda geçtiği gibi yaz.
SADECE JSON: {"biliyor":true,"ozet":"","kisiler":[{"ad":"","kim":"","ses":"","o":1}],"baglar":[{"a":"","b":"","ne":"","ters":""}]}` }], true, { zor: true, maxOutputTokens: 5200, temperature: 0.2 }));
    if (acik !== kimlik) return;
    if (r?.biliyor === false || !r?.kisiler?.length) { k.bilmiyor = 1; hata = "Bu kitabı kişilerini yazacak kadar iyi bilmiyorum, uydurmak istemem. Kişileri sen ekle, ağacı ben çizeyim."; sakla(); return; }
    const gordu = new Set(eski), kisiler = r.kisiler.map(x => ({ ad: kisa(x?.ad, 40), kim: kisa(x?.kim, 160), ses: kisa(x?.ses, 80), o: Math.min(3, Math.max(1, Number(x?.o) || 1)) })).filter((x, i, l) => x.ad && !konuMu(x.kim) && l.findIndex(y => y.ad === x.ad) === i).slice(0, 24);
    kisiler.forEach(x => { if (eski.length && !gordu.has(x.ad)) x.yeni = 1; });
    benim.forEach(x => { if (!kisiler.some(y => sadeYazi(y.ad) === sadeYazi(x.ad))) kisiler.push(x); });
    const adlar = new Set(kisiler.map(x => x.ad)), baglar = (Array.isArray(r.baglar) ? r.baglar : []).map(x => ({ a: kisa(x?.a, 40), b: kisa(x?.b, 40), ne: kisa(x?.ne, 28), ters: kisa(x?.ters, 28) })).filter((x, i, l) => x.a !== x.b && adlar.has(x.a) && adlar.has(x.b) && x.ne && !konuMu(`${x.ne} ${x.ters}`) && l.findIndex(y => (y.a === x.a && y.b === x.b) || (y.a === x.b && y.b === x.a)) === i).slice(0, 40);
    benimBag.forEach(x => { if (adlar.has(x.a) && adlar.has(x.b) && !baglar.some(y => (y.a === x.a && y.b === x.b) || (y.a === x.b && y.b === x.a))) baglar.push(x); });
    delete k.bilmiyor;
    Object.assign(k, { ozet: metinSuz(kisa(r.ozet, 1100)), kisiler, baglar, sayfa: s.sayfa, toplam: s.toplam, oran: s.oran });
    if (!adlar.has(secili)) secili = "";
    if (s.geri) k.sohbet = [];
    sakla();
  } catch (err) { console.warn("Karakter ağacı:", err); hata = k.ozet ? "Ağacı şu an büyütemedim, eldeki duruyor." : "Şu an çıkaramadım, birazdan yeniden dene."; }
  finally { if (acik === kimlik) { mesgul = ""; ciz(); } }
}

// ---- ağaç çizimi: ortadaki kişi gövdedir, bağlandığı kişiler dallardaki yapraklar. Yaprağa dokununca o kişi gövdeye geçer. ----
const komsular = (ad) => k.baglar.filter(x => x.a === ad || x.b === ad).map(x => (x.a === ad ? { ad: x.b, ne: x.ters || x.ne } : { ad: x.a, ne: x.ne })).sort((p, q) => (kisiBul(q.ad)?.o || 0) - (kisiBul(p.ad)?.o || 0));
const kisiBul = (ad) => k.kisiler.find(x => x.ad === ad);
const merkez = () => (kisiBul(secili) ? secili : [...k.kisiler].sort((x, y) => (komsular(y.ad).length + y.o * 1.5) - (komsular(x.ad).length + x.o * 1.5))[0]?.ad || "");
function agacHtml() {
  const ad = merkez(), x = kisiBul(ad), l = komsular(ad).slice(0, 9), sira = Math.max(1, Math.ceil(l.length / 2)), adim = 78, h = 74 + sira * adim + 40, taban = h - 62;
  const yer = l.map((d, i) => { const sol = i % 2 === 0, kat = Math.floor(i / 2), tepe = l.length % 2 && i === l.length - 1 && l.length > 1; return { d, sol, x: tepe ? 50 : sol ? 23 : 77, y: tepe ? 38 : taban - 58 - kat * adim - (sol ? 0 : 26), tepe }; });
  const govdeUst = yer.length ? Math.min(...yer.map(p => p.y)) + 30 : taban - 40;
  return `<div class="ka-agac" style="height:${h}px"><svg viewBox="0 0 100 ${h}" preserveAspectRatio="none" aria-hidden="true">
      <path class="ka-govde" d="M50 ${taban + 6} C48 ${taban - 40} 52 ${(taban + govdeUst) / 2} 50 ${govdeUst}" vector-effect="non-scaling-stroke"/>
      ${yer.map(p => (p.tepe ? "" : `<path class="ka-dal" d="M50 ${p.y + 42} C${p.sol ? 42 : 58} ${p.y + 34} ${p.sol ? 34 : 66} ${p.y + 34} ${p.x} ${p.y + 16}" vector-effect="non-scaling-stroke"/>`)).join("")}</svg>
    ${yer.map(p => { const y = kisiBul(p.d.ad), kalan = komsular(p.d.ad).length - 1; return `<button class="ka-yaprak${y?.yeni ? " yeni" : ""}" style="left:${p.x}%;top:${p.y}px" onclick="agacSec(this.dataset.ad)" data-ad="${e(p.d.ad)}"><small>${e(p.d.ne)}</small><b>${e(p.d.ad)}</b>${kalan > 0 ? `<i>+${kalan}</i>` : ""}</button>`; }).join("")}
    <div class="ka-kok" style="top:${taban}px"><b>${e(ad)}</b></div></div>
    <div class="ka-kisi"><p>${e(x.kim || "Hakkında bir not yok.")}</p><div class="kk-dugmeler">${k.ozet ? `<button class="kk-d dolu" onclick="kahramanSec(this.dataset.ad)" data-ad="${e(ad)}">${e(ad.split(" ")[0])} ile konuş</button>` : ""}${x.elle ? `<button class="kk-d" onclick="agacKisiSil(this.dataset.ad)" data-ad="${e(ad)}">Ağaçtan çıkar</button>` : ""}</div></div>`;
}
export function agacSec(ad) { secili = ad; const x = kisiBul(ad); if (x?.yeni) { delete x.yeni; sakla(); } ciz(); }
export function agacEkleAc() { ekle = !ekle; ciz(); }
export function agacKisiEkle() {
  const al = (id) => kisa(document.getElementById(id)?.value, 60), ad = al("kaAd").slice(0, 40), ne = al("kaNe").slice(0, 28), kime = document.getElementById("kaKime")?.value || "", kim = al("kaKim");
  if (!ad) { showToast("Kişinin adını yaz."); return; }
  const var1 = k.kisiler.find(x => sadeYazi(x.ad) === sadeYazi(ad)), asil = var1?.ad || ad;
  if (!var1) k.kisiler.push({ ad, kim, o: 1, elle: 1 }); else if (kim) var1.kim = kim;
  if (kime && kime !== asil && ne) { k.baglar = k.baglar.filter(x => !((x.a === asil && x.b === kime) || (x.a === kime && x.b === asil))); k.baglar.push({ a: asil, b: kime, ne, ters: "", elle: 1 }); }
  secili = kime && kime !== asil ? kime : asil; ekle = false;
  ["kaAd", "kaNe", "kaKim"].forEach(i => { const n = document.getElementById(i); if (n) n.value = ""; });
  sakla(); ciz();
}
export function agacKisiSil(ad) {
  const eski = { kisiler: k.kisiler, baglar: k.baglar }, id = k.id;
  k.kisiler = k.kisiler.filter(x => x.ad !== ad); k.baglar = k.baglar.filter(x => x.a !== ad && x.b !== ad); secili = "";
  sakla(); ciz();
  showToast(`${ad} ağaçtan çıktı.`, { undoLabel: "Geri al", onUndo: () => { if (k?.id !== id) return; Object.assign(k, eski); sakla(); ciz(); } });
}
export function agacSayfa() {
  const s = Number(document.getElementById("kaSayfa")?.value), t = Number(document.getElementById("kaToplam")?.value);
  if (!(s > 0) || !(t >= s)) { showToast("Kaldığın sayfayı ve kitabın toplam sayfasını yaz."); return; }
  kitapSayfa(acik, s, t); agacTazele();
}

// ---- kahramanla konuşma ----
const sohbet = (ad) => k.sohbet.filter(m => m.kime === ad);
const sinirSozu = (b) => { const s = sinir(b); return s.bitti ? "Kitabın sonuna kadar her şeyi bilir." : `${k.sayfa || s.sayfa}. sayfaya kadar olanı bilir.`; };
function rol(ad) {
  const b = kitap(acik), x = kisiBul(ad);
  return `Sen "${b.title}"${b.author ? ` (${b.author})` : ""} kitabındaki ${ad} karakterisin. Kimliğin: ${x?.kim || ""}. Konuşman: ${x?.ses || "kitaptaki gibi"}.
Kitaptan bildiğin HER ŞEY şunlar; bundan sonrası senin için henüz yaşanmadı:
${k.ozet}
Tanıdıkların: ${komsular(ad).map(d => `${d.ad} (${d.ne}): ${kisiBul(d.ad)?.kim || ""}`).join("; ") || "yazılmamış"}
KURALLAR:
- Birinci ağızdan, karakterin ağzıyla, Türkçe, en çok dört cümle konuş. Kitaptan uzun alıntı yapma.
- Yukarıda yazmayan bir olayı, ölümü, ilişkiyi ya da sonu ASLA söyleme, ima etme, "ileride göreceksin" bile deme. Kitabı tanısan da bilmiyormuş gibi davran. Sorulursa "bunu henüz yaşamadım" anlamında karakterince cevap ver.
- Kişi hikâyeyi yanlış söylerse düzelt, ama yine yalnız yukarıdakiyle.
- Karakterden çıkma. Kendine zarar verme gibi gerçek bir sıkıntıdan söz ederse rolü bırak, sıcak ve açık bir dille gerçek birine ve 112'ye yönlendir.`;
}
export function kahramanSec(ad) { konusan = ad; ciz(); setTimeout(altaIn, 60); }
export function kahramanKapat() { konusan = ""; ciz(); }
const altaIn = () => { const l = document.getElementById("kaSohbet"); if (l) l.scrollTop = l.scrollHeight; };
export async function kahramanSor(hazir = "") {
  const kutu = document.getElementById("kaSoru"), q = kisa(hazir || kutu?.value, 400), ad = konusan, id = acik;
  if (!q || yazar) return;
  if (!state.config.geminiKey) { showToast("Konuşmak için Ayarlar'da Gemini anahtarı gerekiyor.", { type: "error" }); return; }
  if (kutu) kutu.value = "";
  k.sohbet.push({ kime: ad, kim: "ben", m: q, ts: Date.now() });
  yazar = true; ciz(); altaIn();
  let c = "";
  try {
    const son = sohbet(ad).slice(-9, -1).map(m => `${m.kim === "ben" ? "Okur" : ad}: ${m.m}`).join("\n");
    c = metinSuz(String(await callGemini([{ text: `${rol(ad)}\n${son ? `\nŞimdiye kadar:\n${son}\n` : ""}\nOkur: ${q}\n${ad}:` }], false, { maxOutputTokens: 500, temperature: 0.75 }) || "").trim().replace(new RegExp(`^${ad.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:\\s*`), "")).slice(0, 900);
  } catch (err) { console.warn("Kahraman:", err); }
  yazar = false;
  if (acik !== id) return;
  if (c) { k.sohbet.push({ kime: ad, kim: "o", m: c, ts: Date.now() }); sakla(); }
  else { k.sohbet.pop(); showToast("Şu an cevap alamadım, yeniden sor.", { type: "error" }); const n = document.getElementById("kaSoru"); if (n) n.value = q; }
  ciz(); altaIn();
}
canliKip("kahraman", {
  ad: "📖 Kitaptan biri", yalniz: true,
  basla: () => "Karakterin ağzından tek cümleyle selam ver.",
  talimat: () => rol(konusan),
  html: () => `<p>${e(konusan)} seni dinliyor.</p><small>${e(sinirSozu(kitap(acik)))}</small>`,
  bitti: (sozler) => {
    sozler.filter(x => x.metin.trim()).slice(-12).forEach(x => k.sohbet.push({ kime: konusan, kim: x.kim === "ben" ? "ben" : "o", m: metinSuz(kisa(x.metin, 600)), ts: Date.now() }));
    sakla(); window.canliKapat?.(); window.kkPanel("agac"); setTimeout(altaIn, 60);
  }
});
export function kahramanSes() { canliAc("kahraman"); }

function sohbetHtml(b) {
  const l = sohbet(konusan), ad = konusan.split(" ")[0], hazir = ["Şu an aklında ne var?", "Bana kendini anlat", komsular(konusan)[0] ? `${komsular(konusan)[0].ad} hakkında ne düşünüyorsun?` : "En çok neden korkuyorsun?"];
  return `<div class="ka-sohbetust"><button class="kk-d" onclick="kahramanKapat()">‹ Ağaç</button><span>${e(sinirSozu(b))}</span></div>
    <div class="ka-sohbet" id="kaSohbet">${l.map(m => `<div class="${m.kim}">${e(m.m)}</div>`).join("") || `<p>${e(kisiBul(konusan)?.kim || "")}</p>`}${yazar ? `<div class="o yaziyor">${e(ad)} düşünüyor…</div>` : ""}</div>
    ${l.length ? "" : `<div class="cz-cip">${hazir.map(h => `<button onclick="kahramanSor(this.textContent)">${e(h)}</button>`).join("")}</div>`}
    <div class="kk-ekle"><input id="kaSoru" maxlength="400" placeholder="${e(ad)} ile konuş" enterkeyhint="send" onkeydown="if(event.key==='Enter')kahramanSor()" /><button class="kk-d dolu" onclick="kahramanSor()"${yazar ? " disabled" : ""}>Sor</button></div>
    ${state.config.geminiKey ? `<button class="kk-d tam" onclick="kahramanSes()">Sesli konuş</button>` : ""}`;
}
panelEkle("agac", () => {
  const b = kitap(acik);
  if (!b || !k) return { ad: "🌳 Karakter ağacı", ic: `<p class="mr-not">Kitap ekranından bir kitap seç.</p>`, tam: "kitap" };
  if (konusan) return { ad: `📖 ${e(konusan)}`, ic: `<div class="ka">${sohbetHtml(b)}</div>` };
  const s = sinir(b), var1 = k.kisiler.length > 0;
  return { ad: `🌳 ${e(kisa(b.title, 34))}`, ic: `<div class="ka">
    ${!s.hazir ? `<p class="mr-not">Nerede kaldığını bilirsem ilerisini ele vermem.</p><div class="kk-ekle"><input id="kaSayfa" type="number" inputmode="numeric" placeholder="Kaldığın sayfa" value="${s.sayfa || ""}" /><input id="kaToplam" type="number" inputmode="numeric" placeholder="Toplam sayfa" value="${s.toplam || ""}" /><button class="kk-d dolu" onclick="agacSayfa()">Tamam</button></div>`
      : `<p class="ka-sinir">${s.bitti ? "Kitabı bitirdin, ağaç tam." : `${k.ozet ? k.sayfa : s.sayfa}. sayfaya kadar, kitabın yüzde ${k.ozet ? k.oran : s.oran} kadarı.`}${k.kisiler.some(x => x.yeni) ? " Açık yeşiller yeni." : ""}</p>`}
    ${mesgul ? `<p class="mr-not">${var1 ? "Ağaç büyüyor…" : "Okuduğun yere kadar kim kimmiş, çıkarıyorum…"}</p>` : hata ? `<p class="mr-not">${e(hata)}</p>` : ""}
    ${var1 ? agacHtml() : ""}
    ${var1 ? `<h4 class="cz-h">Herkes</h4><div class="cz-cip">${k.kisiler.map(x => `<button class="${x.ad === merkez() ? "dolu" : ""}" onclick="agacSec(this.dataset.ad)" data-ad="${e(x.ad)}">${e(x.ad)}</button>`).join("")}</div>` : ""}
    <div class="kk-dugmeler">${s.hazir && !mesgul && (!k.ozet || s.yeni || s.geri) ? `<button class="kk-d dolu" onclick="agacTazele()">${k.ozet ? "Ağacı büyüt" : "Ağacı çıkar"}</button>` : ""}<button class="kk-d" onclick="agacEkleAc()">${ekle ? "Vazgeç" : "Kişi ekle"}</button></div>
    ${ekle ? `<div class="ka-ekle"><input id="kaAd" maxlength="40" placeholder="Adı" /><input id="kaKim" maxlength="60" placeholder="Kimdi? Kısaca" />${var1 ? `<div class="kk-ekle"><select id="kaKime"><option value="">Kimin…</option>${k.kisiler.map(x => `<option>${e(x.ad)}</option>`).join("")}</select><input id="kaNe" maxlength="28" placeholder="nesi? (kızı, dostu)" /></div>` : ""}<button class="kk-d dolu tam" onclick="agacKisiEkle()">Ekle</button></div>` : ""}
    ${k.ozet && !s.bitti ? `<p class="ka-dip">Sayfayı baskına göre yüzdeye çeviriyorum, birkaç sayfa kayabilir.</p>` : ""}</div>` };
});
