// Ocak başı: iki telefonda ortak tarif (aşçı ve yamak), hepsini aynı anda bitiren geri sayım, kurtarma hattı.
// Ortak tarif shared.ikiAsci içindedir: { id: "tarif", an, ad, asci, isler: [{ is, kim, dk, once }] } ve kişi başına { id: "biten-<profil>", an, bitti: [sıra] }.
// Herkes yalnız kendi "biten" kaydını yazar; aynı anda dokunan iki kişi birbirinin işaretini silmez.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { eseHaber, gecHaberEkle } from "./notify.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { kkPanel, kkPanelKapat, kkPanelAdi } from "./anaekran.js?v=9.48.10";
import { katla } from "./mikro.js?v=9.48.10";
import { kurtarBul } from "./kurtarma.js?v=9.48.10";
import { getYemekPlani, tarifBul, tarifGetir, yemekYendi } from "./mutfak.js?v=9.48.10";
import { zilHazirla, zil, oku } from "./eller.js?v=9.48.10";

const ben = () => (state.config?.profile === "zeynep" ? "zeynep" : "alperen");
const ciz = (ad) => { if (kkPanelAdi() === ad) kkPanel(ad); };
const saatYaz = (ms) => new Date(ms).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

// ================= KİM AŞÇI, KİM YAMAK =================
const kayit = (id) => (Array.isArray(state.shared.ikiAsci) ? state.shared.ikiAsci : []).find(x => x && x.id === id && !x.deleted);
function kayitYaz(o) {
  state.shared.ikiAsci = [...(state.shared.ikiAsci || []).filter(x => x && x.id !== o.id), { ...o, updatedAt: Date.now() }];
  saveLocal();
  pushSharedToCloud(true);
}
// Yarım kalan tarif dört saat sonra kendiliğinden düşer.
export const ortakTarif = () => { const t = kayit("tarif"); return t && Date.now() - t.an < 4 * 3600000 && Array.isArray(t.isler) ? t : null; };
const bitenler = (t) => new Set(["alperen", "zeynep"].flatMap(p => { const b = kayit(`biten-${p}`); return b?.an === t.an ? b.bitti || [] : []; }));
let hazirlik = null, asciBusy = false; // { kaynak, id, ad }
export function ikiAsciAc(kaynak = "", id = "") {
  const y = kaynak ? tarifBul(kaynak, id) : null;
  if (y) hazirlik = { kaynak, id, ad: y.ad };
  kkPanel("asci");
}
const YAMAK = /dogra|yika|soy|rendele|ayikla|cirp|hazirla|sofra|olc|suz|kes|salata/;
function yerelBol(adimlar) {
  return adimlar.map((a, i) => ({ is: a, kim: YAMAK.test(katla(a)) ? "yamak" : "asci", dk: 0, once: i ? [i - 1] : [] }));
}
function bolumOku(j, asciVar = true) {
  const l = (Array.isArray(j?.isler) ? j.isler : []).slice(0, 16).map(x => ({ is: String(x?.is || "").trim().slice(0, 200), kim: x?.kim === "yamak" ? "yamak" : "asci", dk: Math.max(0, Math.min(300, Math.round(Number(x?.dk) || 0))), once: Array.isArray(x?.once) ? x.once.map(n => Number(n) - 1) : [] }));
  if (l.length < 3 || l.some(x => !x.is) || !asciVar) return null;
  // Kendinden sonrakini bekleyen iş kilitlenir; yalnız geriye bakan bağlar kalır.
  return l.map((x, i) => ({ ...x, once: x.once.filter(n => Number.isInteger(n) && n >= 0 && n < i) }));
}
export async function ikiAsciBasla(asci) {
  if (asciBusy || !hazirlik) return;
  const { kaynak, id } = hazirlik;
  asciBusy = true;
  ciz("asci");
  try {
    let y = tarifBul(kaynak, id);
    if (y && !y.adimlar.length) { await tarifGetir(kaynak, id); y = tarifBul(kaynak, id); }
    if (!y?.adimlar.length) throw new Error("TARIF");
    window.kokuSal?.(y.ad);
    let isler = null;
    try {
      isler = bolumOku(extractJsonObject(await callGemini([{ text: `İki kişi aynı mutfakta "${y.ad}" yapacak. Tarifi aşçı ve yamak diye ikiye böl ki ikisi de boş kalmasın.
Malzeme: ${y.malzeme.join(", ")}
Adımlar:
${y.adimlar.map((a, i) => `${i + 1}) ${a}`).join("\n")}
Kurallar: aşçı ocak ve fırın başında, yamak doğrama, ölçme, salata ve sofrada. Her iş tek kısa cümle, emir kipiyle. "once" bu işten önce bitmesi ŞART olan işlerin sıra numaraları (yalnız kendinden öncekiler); gerekmiyorsa boş. "dk" yaklaşık süre. En çok 12 iş, son iş sofrayı ilgilendirsin. Et, tavuk, balık ve yumurtanın tam pişmesi adımını atlama.
SADECE JSON: {"isler":[{"kim":"yamak","is":"Soğanı ince doğra","dk":4,"once":[]},{"kim":"asci","is":"Soğanı yağda kavur","dk":6,"once":[1]}]}` }], true, { preferLite: true, maxOutputTokens: 900 })));
    } catch (e) { console.warn("Tarif bölme:", e?.message || e); }
    if (!isler || new Set(isler.map(x => x.kim)).size < 2) isler = yerelBol(y.adimlar);
    kayitYaz({ id: "tarif", an: Date.now(), ad: y.ad, asci: asci === "es" ? partnerProfileId() : ben(), kaynak, kid: String(id), isler });
    hazirlik = null;
    eseHaber("👩‍🍳 Mutfağa çağrılıyorsun", `${y.ad} yapıyoruz. ${asci === "es" ? "Aşçı sensin." : "Yamak sensin."} Adımların telefonunda.`, { git: "panel&ad=asci" }).catch(() => {});
  } catch (e) { showToast(e?.message === "TARIF" ? "Tarifi yazamadım, birazdan tekrar dene." : "Başlatamadım, tekrar dener misin?", { type: "error" }); }
  asciBusy = false;
  ciz("asci");
}
export function ikiAsciBitti(i) {
  const t = ortakTarif();
  if (!t?.isler[i]) return;
  const b = kayit(`biten-${ben()}`), l = b?.an === t.an ? b.bitti || [] : [];
  kayitYaz({ id: `biten-${ben()}`, an: t.an, bitti: l.includes(i) ? l.filter(x => x !== i) : [...l, i] });
  ciz("asci");
}
export function ikiAsciKapat() { const t = ortakTarif(); if (t) kayitYaz({ ...t, an: 0, isler: [], deleted: true }); kkPanelKapat(); }
export function ikiAsciYedik() {
  const t = ortakTarif();
  if (t && t.kaynak !== "defter") yemekYendi(t.kaynak, t.kid, "ikimiz");
  ikiAsciKapat();
}
function tarifSecenek() {
  return [...(getYemekPlani()?.ogunler || []).filter(o => o.iso === todayISO()).map(o => ({ kaynak: "plan", id: o.id, ad: o.ad })),
    ...(state.shared.tarifler || []).filter(t => t && !t.deleted && t.yapilis?.length).map(t => ({ kaynak: "defter", id: t.id, ad: t.ad }))].slice(0, 12);
}
export function ortakSira(t, kim) {
  const b = bitenler(t), rol = kim === t.asci ? "asci" : "yamak";
  const kalan = t.isler.map((x, i) => ({ ...x, i })).filter(x => x.kim === rol && !b.has(x.i));
  const engel = (x) => x.once.filter(n => !b.has(n));
  // Beklemesi gerekmeyen iş öne geçer: kimse boş durmaz.
  return { biten: b, kalan, simdi: kalan.find(x => !engel(x).length) || null, bekle: kalan[0] ? engel(kalan[0]) : [] };
}
panelEkle("asci", () => {
  const t = ortakTarif(), es = profileDisplayName(partnerProfileId());
  if (!t) {
    if (asciBusy) return { ad: "Aşçı ve yamak", ic: `<p class="ob-yazi">Tarifi ikiye bölüyorum...</p>` };
    if (hazirlik) return { ad: escapeHtml(hazirlik.ad), ic: `<p class="ob-yazi">Kim aşçı olsun? Öteki yamak olur, adımlar iki telefona ayrılır.</p><div class="ob-iki"><button class="kk-d dolu" onclick="ikiAsciBasla('ben')">Aşçı benim</button><button class="kk-d" onclick="ikiAsciBasla('es')">Aşçı ${escapeHtml(es)}</button></div>` };
    const l = tarifSecenek();
    return { ad: "Aşçı ve yamak", ic: l.length ? `<p class="ob-yazi">Hangi yemeği birlikte yapıyorsunuz?</p>${l.map(x => `<div class="kk-is"><div><b>${escapeHtml(x.ad)}</b><small>${x.kaynak === "plan" ? "bugünün planı" : "tarif defteri"}</small></div><button class="kk-d" onclick="ikiAsciAc('${x.kaynak}','${escapeHtml(String(x.id))}')">Seç</button></div>`).join("")}` : `<p class="ob-yazi">Bugüne yemek planla ya da tarif defterine tarif ekle, sonra buradan başlatın.</p>` };
  }
  const s = ortakSira(t, ben()), o = ortakSira(t, partnerProfileId()), rol = t.asci === ben() ? "Aşçı sensin" : "Yamak sensin", n = t.isler.length;
  const engel = s.bekle.map(i => t.isler[i].is).slice(0, 1)[0];
  const ben_ = s.simdi ? `<p class="el-adim">${escapeHtml(s.simdi.is)}</p>${s.simdi.dk ? `<small class="ob-dk">yaklaşık ${s.simdi.dk} dk</small>` : ""}<button class="kk-d dolu tam" onclick="ikiAsciBitti(${s.simdi.i})">Bitti</button>`
    : s.kalan.length ? `<p class="el-adim">Azıcık bekle</p><small class="ob-dk">${escapeHtml(es)} şunu bitirsin: ${escapeHtml(engel || "")}</small><button class="kk-d tam" onclick="ikiAsciBitti(${s.kalan[0].i})">Beklemeden yaptım: ${escapeHtml(s.kalan[0].is)}</button>`
    : s.biten.size >= n ? `<p class="el-adim">Sofra hazır, elinize sağlık</p>${t.kaynak !== "defter" ? `<button class="kk-d dolu tam" onclick="ikiAsciYedik()">İkimiz de yedik</button>` : ""}` : `<p class="el-adim">Senin işin bitti</p><small class="ob-dk">${escapeHtml(es)} son işleri bitiriyor.</small>`;
  return { ad: escapeHtml(t.ad), ic: `<div class="ob-rol"><span>${rol}</span><em>${s.biten.size}/${n} iş bitti</em></div><i class="ob-cizgi"><i style="width:${Math.round(s.biten.size / n * 100)}%"></i></i>${ben_}
    ${s.biten.size >= n ? "" : `<div class="ob-es"><b>${escapeHtml(es)}</b><span>${o.simdi ? escapeHtml(o.simdi.is) : o.kalan.length ? "Seni bekliyor" : "Boşta, yardım isteyebilirsin"}</span></div>`}
    <details class="ob-hepsi"><summary>Bütün işler</summary>${t.isler.map((x, i) => `<div class="${s.biten.has(i) ? "bitti" : ""}"><span>${x.kim === "asci" ? "Aşçı" : "Yamak"}</span>${escapeHtml(x.is)}</div>`).join("")}</details>
    <div class="ob-iki"><button class="kk-d" onclick="kkPanel('kurtar')">Bir şey ters gitti</button><button class="kk-d" onclick="ikiAsciKapat()">Tarifi kapat</button></div>` };
}, { ortak: true });

// ================= HEPSİ AYNI ANDA BİTSİN =================
// Adım: [iş, dakika, elde mi]. "Elde" işler üst üste binmez, tek kişi yetişsin diye öne çekilir.
const BILINEN = [
  [/pilav|pirinc/, [["Pirinci yıka, tereyağında çevir", 6, 1], ["Suyunu ver, kısık ateşte pişsin", 15, 0], ["Altını kapat, demlensin", 10, 0]]],
  [/bulgur/, [["Soğanı ve salçayı kavur, bulguru ekle", 7, 1], ["Kısık ateşte suyunu çeksin", 12, 0], ["Altını kapat, demlensin", 8, 0]]],
  [/makarna|eriste|spagetti/, [["Suyu ocağa koy, kaynasın", 9, 0], ["Makarnayı at, haşlansın", 9, 0], ["Süz, sosuyla karıştır", 3, 1]]],
  [/tavuk|pilic/, [["Tavuğu baharatla", 6, 1], ["Fırında ya da tavada, içi beyazlayana kadar pişir", 28, 0], ["Dinlensin, sonra dilimle", 4, 0]]],
  [/kofte/, [["Köfteleri şekillendir, tavayı ısıt", 8, 1], ["Çevirerek, içi pişene kadar pişir", 12, 1]]],
  [/balik|somon|levrek|cupra|hamsi/, [["Fırını ısıt, balığı baharatla", 7, 1], ["Balık fırında, kolayca ayrılana kadar pişsin", 18, 0]]],
  [/\bet\b|bonfile|biftek|antrikot|\bdana/, [["Eti oda sıcaklığına çıkar", 15, 0], ["Tavayı çok ısıt, eti iki yüz mühürle ve pişir", 9, 1], ["Et dinlensin, kesme", 5, 0]]],
  [/salata|cacik|soguk meze/, [["Yıka, doğra", 8, 1], ["Sosunu gezdir, karıştır", 2, 1]]],
  [/corba/, [["Malzemeyi doğra, tencereye al", 7, 1], ["Kaynayıp yumuşasın", 22, 0], ["Karıştır, tadına bak", 3, 1]]],
  [/patates/, [["Patatesleri dilimle, yağla, fırına ver", 9, 1], ["Fırında kızarsın", 35, 0]]],
  [/sebze|brokoli|kabak|havuc|patlican/, [["Sebzeleri doğra, yağla", 8, 1], ["Fırında pişsin", 22, 0]]],
  [/yumurta|omlet|menemen/, [["Malzemeyi doğra", 4, 1], ["Tavada, yumurta katılaşana kadar pişir", 7, 1]]],
  [/pide|ekmek/, [["Fırında ısınsın", 5, 0]]]
];
const SOFRA = "arslanlife_sofra";
let sofra = null, sofraMetin = "", sofraSaat = "", sofraBusy = false, sofraSaatci = 0;
try { const k = JSON.parse(localStorage.getItem(SOFRA)); if (k?.isler && Date.now() < k.hedef + 3600000) sofra = k; } catch {}
const sofraSakla = () => { try { if (sofra) localStorage.setItem(SOFRA, JSON.stringify(sofra)); else localStorage.removeItem(SOFRA); } catch {} };
export const sofraVar = () => Boolean(sofra);
export function sofraYazi(v) { sofraMetin = String(v || ""); }
export function sofraSaati(v) { sofraSaat = String(v || ""); }

// Her yemeğin adımları sondan başa yerleşir; dakikalar hedefe göre eksidir (-15 = hedeften 15 dk önce başla).
export function geriyeKur(yemekler) {
  const isler = [], dolu = [], uc = yemekler.map(y => ({ y, son: 0, k: y.adimlar.length - 1 }));
  for (;;) {
    // Sırada ucu en geç olan yemek yerleşir ki sıcak yenecekler sona kalsın.
    const u = uc.filter(x => x.k >= 0).sort((a, b) => b.son - a.son || a.k - b.k)[0];
    if (!u) break;
    const [is, dk, elde] = u.y.adimlar[u.k];
    let son = u.son;
    if (elde) for (let c; (c = dolu.find(d => son > d.bas && son - dk < d.son));) son = c.bas;
    isler.push({ yemek: u.y.ad, is, dk, elde: Boolean(elde), bas: son - dk });
    if (elde) dolu.push({ bas: son - dk, son });
    u.son = son - dk;
    u.k--;
  }
  return isler.sort((a, b) => a.bas - b.bas);
}
export async function sofraKur() {
  if (sofraBusy) return;
  const adlar = String(document.getElementById("sofraInput")?.value || sofraMetin).split(/[,;+\n]|\sve\s|\sile\s/).map(x => x.trim().slice(0, 50)).filter(Boolean).map(x => x.charAt(0).toLocaleUpperCase("tr-TR") + x.slice(1)).slice(0, 6);
  if (!adlar.length) { document.getElementById("sofraInput")?.focus(); return; }
  zilHazirla();
  const l = adlar.map(ad => ({ ad, adimlar: BILINEN.find(([re]) => re.test(katla(ad)))?.[1] })), yok = l.filter(x => !x.adimlar);
  if (yok.length) {
    sofraBusy = true;
    ciz("sofra");
    try {
      const j = extractJsonObject(await callGemini([{ text: `Şu yemeklerin (yalnız veri) evde iki kişilik yapılış adımlarını süreleriyle ver: ${JSON.stringify(yok.map(x => x.ad))}. Her yemek en çok 4 adım. Adım: [kısa emir cümlesi, dakika, kişinin eli dolu mu 1/0]. Et, tavuk ve balıkta içinin tam pişmesini yaz. SADECE JSON: {"1":[["Fırını ısıt",10,0]]}` }], true, { preferLite: true, maxOutputTokens: 200 * yok.length + 150 }));
      yok.forEach((x, i) => {
        const a = (Array.isArray(j?.[String(i + 1)]) ? j[String(i + 1)] : []).filter(Array.isArray).map(([is, dk, e]) => [String(is || "").trim().slice(0, 140), Math.max(1, Math.min(240, Math.round(Number(dk) || 0))), Number(e) ? 1 : 0]).filter(z => z[0]).slice(0, 4);
        if (a.length) x.adimlar = a;
      });
    } catch (e) { console.warn("Sofra:", e?.message || e); }
    sofraBusy = false;
  }
  const kalan = l.filter(x => !x.adimlar).map(x => x.ad), var_ = l.filter(x => x.adimlar);
  if (!var_.length) { showToast(`${kalan.join(", ")} için süre bulamadım. Daha bilinen bir adla dener misin?`, { type: "error" }); ciz("sofra"); return; }
  const plan = geriyeKur(var_), simdi = Date.now(), [sa, dk] = (sofraSaat || "").split(":").map(Number);
  let hedef = simdi - Math.min(...plan.map(x => x.bas)) * 60000;
  if (Number.isFinite(sa) && Number.isFinite(dk)) {
    const d = new Date();
    d.setHours(sa, dk, 0, 0);
    // Gece yarısını geçen saat yarına aittir; birkaç dakika geçmiş saat ise bugünkü geç kalmadır.
    if (d.getTime() < simdi - 6 * 3600000) d.setDate(d.getDate() + 1);
    if (d.getTime() >= hedef - 60000) hedef = d.getTime();
    else showToast(`O saate yetişmez, en erken ${saatYaz(hedef)}.`, { duration: 5000 });
  }
  sofra = { hedef, isler: plan.map((x, i) => ({ ...x, i, an: hedef + x.bas * 60000 })), bitti: [], caldi: [] };
  sofraSakla();
  sofraCalistir();
  if (kalan.length) showToast(`${kalan.join(", ")} için süre bulamadım, onu sen ayarla.`, { duration: 5000 });
  ciz("sofra");
}
const siradakiler = () => (sofra?.isler || []).filter(x => !sofra.bitti.includes(x.i)).sort((a, b) => a.an - b.an);
export function sofraBitti(i) { if (sofra && !sofra.bitti.includes(i)) { sofra.bitti.push(i); sofraSakla(); ciz("sofra"); } }
export function sofraKaydir(dk = 5) {
  if (!sofra) return;
  sofra.hedef += dk * 60000;
  siradakiler().forEach(x => { x.an += dk * 60000; sofra.caldi = sofra.caldi.filter(c => c !== x.i || x.an <= Date.now()); });
  sofraSakla();
  ciz("sofra");
}
export function sofraKapat() { sofra = null; sofraSakla(); clearInterval(sofraSaatci); ciz("sofra"); }
function sofraCalistir() {
  clearInterval(sofraSaatci);
  if (!sofra) return;
  sofraSaatci = setInterval(() => {
    if (!sofra) return;
    if (Date.now() > sofra.hedef + 3600000) { sofraKapat(); return; }
    const yeni = siradakiler().filter(x => x.an <= Date.now() && !sofra.caldi.includes(x.i));
    if (yeni.length) {
      sofra.caldi.push(...yeni.map(x => x.i));
      sofraSakla();
      // Uygulama uzun süre kapalı kaldıysa geçmiş işler topluca çalmaz.
      const taze = yeni.filter(x => Date.now() - x.an < 180000);
      if (taze.length) { zil(); taze.forEach(x => showToast(`${x.yemek}: ${x.is}`, { duration: 9000 })); oku(taze.map(x => `${x.yemek}. ${x.is}.`).join(" ")); }
      ciz("sofra");
    }
    document.querySelectorAll("[data-sofra]").forEach(e => { e.textContent = kalanYaz(Number(e.dataset.sofra)); });
  }, 1000);
}
sofraCalistir();
const kalanYaz = (an) => { const dk = Math.ceil((an - Date.now()) / 60000); return dk <= 0 ? "şimdi" : dk < 60 ? `${dk} dk sonra` : saatYaz(an); };
gecHaberEkle("sofra", () => siradakiler().filter(x => x.an > Date.now()).map(x => ({ kimlik: String(x.an), an: x.an, baslik: `⏱️ ${x.yemek}`, metin: x.is })));
panelEkle("sofra", () => {
  if (!sofra) {
    const p = (getYemekPlani()?.ogunler || []).find(o => o.iso === todayISO() && !o.yendi?.[ben()]);
    return { ad: "Hepsi aynı anda bitsin", ic: `<p class="ob-yazi">Yemekleri yaz, geriye doğru saat kurayım. Sırası gelen işi söylerim.</p>
      <input id="sofraInput" value="${escapeHtml(sofraMetin)}" placeholder="Pilav, et, salata" oninput="sofraYazi(this.value)" enterkeyhint="done" />
      <label class="ob-saat">Sofraya oturma saati<input id="sofraSaat" type="time" value="${escapeHtml(sofraSaat)}" onchange="sofraSaati(this.value)" /></label><small class="ob-dk">Boş bırakırsan en erken saati bulurum.</small>
      ${p && !sofraMetin ? `<button class="kk-d" data-ad="${escapeHtml(p.ad)}" onclick="sofraYazi(this.dataset.ad);kkPanel('sofra')">Bugünün planı: ${escapeHtml(p.ad)}</button>` : ""}
      <button class="kk-d dolu tam" onclick="sofraKur()" ${sofraBusy ? "disabled" : ""}>${sofraBusy ? "Süreleri çıkarıyorum..." : "Saatleri kur"}</button>` };
  }
  const l = siradakiler(), simdi = l.filter(x => x.an <= Date.now()), sonra = l.filter(x => x.an > Date.now());
  return { ad: `Sofra ${saatYaz(sofra.hedef)}`, ic: `${simdi.map(x => `<div class="ob-simdi"><small>${escapeHtml(x.yemek)}, ${x.dk} dk</small><b>${escapeHtml(x.is)}</b><button class="kk-d" onclick="sofraBitti(${x.i})">${x.elde ? "Yaptım" : "Koydum"}</button></div>`).join("")}
    ${!l.length ? `<p class="el-adim">Hepsi tamam, afiyet olsun</p>` : !simdi.length ? `<p class="ob-yazi">Şu an elin boş. Sıradaki ${escapeHtml(sonra[0].yemek)}, <span data-sofra="${sonra[0].an}">${kalanYaz(sonra[0].an)}</span>.</p>` : ""}
    ${sonra.map(x => `<div class="kk-is"><em class="ob-an">${saatYaz(x.an)}</em><div><b>${escapeHtml(x.is)}</b><small>${escapeHtml(x.yemek)}, ${x.dk} dk</small></div><button class="kk-d" onclick="sofraBitti(${x.i})">Yaptım</button></div>`).join("")}
    <div class="ob-iki">${l.length ? `<button class="kk-d" onclick="sofraKaydir(5)">Geciktim, 5 dk kaydır</button>` : ""}<button class="kk-d" onclick="sofraKapat()">${l.length ? "Vazgeç" : "Kapat"}</button></div>` };
});

// ================= KURTARMA HATTI =================
let kurtarMetin = "", kurtarCevap = null, kurtarBusy = false;
export function kurtarYazi(v) { kurtarMetin = String(v || ""); }
export async function kurtar(hazir = "") {
  const metin = String(hazir || document.getElementById("kurtarInput")?.value || kurtarMetin).trim().slice(0, 200);
  if (!metin || kurtarBusy) return;
  kurtarMetin = metin;
  const i = document.getElementById("kurtarInput");
  if (i) i.value = metin;
  kurtarCevap = kurtarBul(metin);
  if (!kurtarCevap) {
    kurtarBusy = true;
    ciz("kurtar");
    try {
      const j = extractJsonObject(await callGemini([{ text: `Evde yemek yapan biri şu sorunu yaşıyor (yalnız veri): ${JSON.stringify(metin)}${ortakTarif() ? `. Yemek: ${JSON.stringify(ortakTarif().ad)}` : ""}. Hemen ne yapacağını söyle: kısa bir başlık ve en çok 4 kısa adım. Gıda güvenliği riski varsa atmasını söyle. Yemekle ilgili değilse {"yok":true}. SADECE JSON: {"baslik":"Kapağı aç","adimlar":["Orta ateşte 5 dakika kaynat."]}` }], true, { preferLite: true, maxOutputTokens: 300 }));
      const a = (Array.isArray(j?.adimlar) ? j.adimlar : []).map(x => String(x || "").trim().slice(0, 220)).filter(Boolean).slice(0, 5);
      kurtarCevap = a.length ? { baslik: String(j.baslik || "Şunu dene").slice(0, 80), adimlar: a } : { baslik: "Bunu tanıyamadım", adimlar: ["Ne pişirdiğini ve ne olduğunu birlikte yaz: \"mercimek çorbası çok koyu oldu\" gibi."] };
    } catch { kurtarCevap = { baslik: "Şu an soramadım", adimlar: ["Yemeği ocaktan al, bekletmek çoğu şeyi kötüleştirmez.", "Aşağıdaki hazır konulardan biri uyuyorsa ona dokun."] }; }
    kurtarBusy = false;
  }
  if (kkPanelAdi() === "kurtar") kkPanel("kurtar");
}
panelEkle("kurtar", () => ({ ad: "Kurtarma hattı", ic: `<div class="kk-ekle"><input id="kurtarInput" value="${escapeHtml(kurtarMetin)}" placeholder="Çok tuzlu oldu" enterkeyhint="go" oninput="kurtarYazi(this.value)" onkeydown="if(event.key==='Enter')kurtar()" /><button class="kk-d dolu" onclick="kurtar()">Söyle</button></div>
  <div class="oz-cip">${["Çok tuzlu oldu", "Dibi tuttu", "Pilav lapa oldu", "Sulu oldu", "Çok acı oldu", "Hamur cıvık"].map(x => `<button onclick="kurtar('${x}')">${x}</button>`).join("")}</div>
  ${kurtarBusy ? `<p class="ob-yazi">Bakıyorum...</p>` : kurtarCevap ? `<div class="ob-kurtar"><b>${escapeHtml(kurtarCevap.baslik)}</b><ol>${kurtarCevap.adimlar.map(a => `<li>${escapeHtml(a)}</li>`).join("")}</ol></div>` : ""}
  ${ortakTarif() ? `<button class="kk-d tam" onclick="ikiAsciAc()">Tarife dön</button>` : ""}` }));

// Mutfak kartındaki kapı: süren iş varsa düğmenin altında görünür.
export function ocakHtml() {
  const t = ortakTarif();
  return `<div class="ob-kapi"><button onclick="ikiAsciAc()"><b>Aşçı ve yamak</b><small>${t ? escapeHtml(`${t.ad} sürüyor`) : "Tarif iki telefona bölünür"}</small></button><button onclick="kkPanel('sofra')"><b>Hepsi aynı anda</b><small>${sofra ? `Sofra ${saatYaz(sofra.hedef)}` : "Geriye doğru saat"}</small></button><button onclick="kkPanel('kurtar')"><b>Kurtarma hattı</b><small>Tuzlu oldu, dibi tuttu</small></button></div>`;
}
