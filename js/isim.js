// Oğluma isim: 32 isimlik eleme turnuvası. İkiniz kendi telefonunda ayrı oynar, sonuç ikiniz de bitirince açılır.
// shared.isimTur [{ id, updatedAt, no, final, isimler }], shared.isimOy [{ id: "<tur>-<profil>", updatedAt, secim }] ve { id: "karar-<profil>", ad }
// secim her eşleşme için bir hane: 0 ilk isim, 1 ikinci isim, 2 ikisi de değil. Ağaç bundan yeniden hesaplanır.
import { state, saveLocal, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=8.44.0";
import { pushSharedToCloud } from "./firebase.js?v=8.44.0";
import { callGemini } from "./gemini.js?v=8.44.0";
import { showToast } from "./ui.js?v=8.44.0";
import { panelEkle, kutuEkle } from "./panel.js?v=8.44.0";
import { eseBildir } from "./jarvis-beyin.js?v=8.44.0";
import { ensurePregnancyState, touchPregnancy } from "./gebelik.js?v=8.44.0";
import { HAVUZ, BICEM } from "./isim-havuz.js?v=8.44.0";

const SOYAD = "Arslan";
const ben = () => state.config.profile || "alperen";
const es = () => profileDisplayName(partnerProfileId());
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const turlar = () => canli(state.shared.isimTur).sort((a, b) => a.id - b.id);
const oy = (id) => canli(state.shared.isimOy).find(x => x.id === id);
const anlam = (ad) => HAVUZ.find(x => x.ad === ad)?.anlam || "";
const karistir = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const kaydet = (k, x) => { state.shared[k] = [...(state.shared[k] || []).filter(y => y?.id !== x.id), { ...x, updatedAt: Date.now() }]; saveLocal(); pushSharedToCloud(true); };

// Seçimlerden ağacı kurar: sıradaki eşleşme, puanlar ve bittiyse birinci.
export function agac(isimler, secim = "") {
  let l = [...isimler], i = 0, r = 0;
  const puan = Object.fromEntries(isimler.map(a => [a, 0]));
  while (l.length > 1) {
    const yeni = [];
    for (let k = 0; k < l.length; k += 2) {
      const a = l[k], b = l[k + 1] ?? null;
      if (a == null || b == null) { yeni.push(a ?? b); continue; }
      const c = secim[i];
      if (c === undefined) return { sira: [a, b], tur: r, kalan: l.length, puan, yapilan: i, bitti: false };
      i++;
      yeni.push(c === "0" ? a : c === "1" ? b : null);
    }
    r++;
    yeni.forEach(a => { if (a != null) puan[a] = r + (yeni.length === 1 ? 1 : 0); });
    l = yeni;
  }
  return { bitti: true, birinci: l[0] ?? "", puan, yapilan: i };
}
const durum = (t, k) => agac(t.isimler, oy(`${t.id}-${k}`)?.secim || "");
const ikisiBitti = (t) => durum(t, "alperen").bitti && durum(t, "zeynep").bitti;
// Birlikte puan: ikinizden de puan alan isim, tek kişinin birincisinden önce gelir.
export function turSonuc(t) {
  const a = durum(t, "alperen").puan, z = durum(t, "zeynep").puan;
  return t.isimler.map(ad => ({ ad, a: a[ad], z: z[ad], top: a[ad] + z[ad] + Math.min(a[ad], z[ad]) })).filter(x => x.top).sort((x, y) => y.top - x.top);
}
function genelTablo() {
  const o = {};
  turlar().filter(ikisiBitti).forEach(t => turSonuc(t).slice(0, 10).forEach(x => { const k = o[x.ad] ||= { ad: x.ad, top: 0, kez: 0 }; k.top += x.top * (t.final ? 2 : 1); k.kez++; }));
  return Object.values(o).sort((a, b) => b.top - a.top);
}

let acik = 0, bicem = "", bilgi = {};
const ciz = () => window.kkCiz?.();
export function isimYeni(final = false) {
  if (turlar().filter(t => !durum(t, ben()).bitti).length) { showToast("Önce süren turnuvayı bitir."); return; }
  const cikan = new Set(turlar().flatMap(t => t.isimler));
  let l;
  if (final) l = karistir(genelTablo().slice(0, 16).map(x => x.ad));
  else {
    const oneri = (state.shared.pregnancy?.names || []).filter(n => n && n.gender !== "kiz" && !cikan.has(n.name)).map(n => n.name).slice(0, 8);
    const taze = karistir(HAVUZ.filter(x => (!bicem || x.bicem === bicem) && !cikan.has(x.ad)).map(x => x.ad)), yedek = karistir(HAVUZ.filter(x => !cikan.has(x.ad)).map(x => x.ad)), hepsi = karistir(HAVUZ.map(x => x.ad));
    l = karistir([...new Set([...oneri, ...taze, ...yedek, ...hepsi])].slice(0, 32));
  }
  const id = Date.now();
  kaydet("isimTur", { id, no: turlar().length + 1, final, isimler: l });
  acik = id;
  eseBildir("🏆 İsim turnuvası", `${profileDisplayName()} ${final ? "büyük finali" : "yeni bir isim turnuvasını"} başlattı. Senin seçimlerini bekliyor.`);
  ciz();
}
export function isimAc(id) { acik = id; ciz(); }
export function isimBicem(b) { bicem = bicem === b ? "" : b; ciz(); }
export function isimSec(c) {
  const t = turlar().find(x => x.id === acik), k = `${acik}-${ben()}`;
  if (!t || durum(t, ben()).bitti) return;
  const secim = (oy(k)?.secim || "") + (["0", "1", "2"].includes(String(c)) ? c : "0"), bitti = agac(t.isimler, secim).bitti;
  // Her dokunuşta yerelde durur; buluta bitince ya da her 8 seçimde bir gider.
  state.shared.isimOy = [...(state.shared.isimOy || []).filter(x => x?.id !== k), { id: k, secim, updatedAt: Date.now() }];
  saveLocal();
  if (bitti || secim.length % 8 === 0) pushSharedToCloud(bitti);
  if (bitti) eseBildir("🏆 İsim turnuvası", durum(t, partnerProfileId()).bitti ? "İkiniz de bitirdiniz, sonuç açıldı!" : `${profileDisplayName()} seçimini yaptı, sıra sende.`);
  ciz();
}
export function isimGeri() {
  const x = oy(`${acik}-${ben()}`);
  if (x?.secim) { kaydet("isimOy", { ...x, secim: x.secim.slice(0, -1) }); ciz(); }
}
export function isimKarar(ad) {
  const eski = oy(`karar-${ben()}`)?.ad, yeni = eski === ad ? "" : ad;
  kaydet("isimOy", { id: `karar-${ben()}`, ad: yeni });
  if (yeni) {
    const p = ensurePregnancyState(), v = p.names.find(n => n.name.toLocaleLowerCase("tr-TR") === ad.toLocaleLowerCase("tr-TR"));
    if (v) v.likes = { ...(v.likes || {}), [ben()]: true }; else p.names.unshift({ id: Date.now(), name: ad, gender: "erkek", likes: { [ben()]: true } });
    touchPregnancy(p);
    saveLocal();
    pushSharedToCloud(true);
    eseBildir("💙 Bir isim seçti", oy(`karar-${partnerProfileId()}`)?.ad === ad ? "İkiniz de aynı ismi seçtiniz!" : `${profileDisplayName()} kalbini bir isme verdi. İsim turnuvasına bak.`);
  }
  ciz();
}
export async function isimBilgi(ad) {
  if (bilgi[ad]) { delete bilgi[ad]; ciz(); return; }
  bilgi[ad] = "Bakıyorum…";
  ciz();
  try {
    if (!state.config.geminiKey) throw new Error();
    bilgi[ad] = String(await callGemini(`"${ad}" Türkçe erkek adı hakkında 3 kısa cümle yaz: kökeni ve anlamı, bilinen bir taşıyanı (emin değilsen yazma), "${ad} ${SOYAD}" söylenişi ve olası lakap. Emin olmadığın bilgiyi uydurma. Düz yazı.`, false, { fast: true, maxOutputTokens: 300 })).trim().slice(0, 500);
  } catch { bilgi[ad] = "Şu an bakamadım."; }
  ciz();
}
const bilgiHtml = (ad) => (bilgi[ad] ? `<p class="is-bilgi"><b>${escapeHtml(ad)}</b> ${escapeHtml(bilgi[ad])}</p>` : "");
const TUR_ADI = (n) => ({ 2: "Final", 4: "Yarı final", 8: "Çeyrek final" }[n] || `Son ${n}`);

function duelloHtml(t, d) {
  const [a, b] = d.sira, kart = (ad, c) => `<button class="is-kart" onclick="isimSec('${c}')"><b>${escapeHtml(ad)}</b><span>${escapeHtml(ad)} ${SOYAD}</span><small>${escapeHtml(anlam(ad))}</small></button>`;
  return `<div class="kk-alt">${t.final ? "Büyük final" : `${t.no}. turnuva`}, ${TUR_ADI(d.kalan)}. ${d.yapilan} seçim yaptın</div>
    <div class="is-duello">${kart(a, "0")}<i>ya da</i>${kart(b, "1")}</div>
    <div class="kk-dugmeler"><button class="kk-d" ${d.yapilan ? "" : "disabled"} onclick="isimGeri()">↩️ Geri al</button><button class="kk-d" onclick="isimSec('2')">İkisi de değil</button></div>
    <div class="kk-dugmeler">${[a, b].map(ad => `<button class="kk-d" onclick="isimBilgi('${escapeHtml(ad).replace(/'/g, "\\'")}')">ℹ️ ${escapeHtml(ad)}</button>`).join("")}</div>${bilgiHtml(a)}${bilgiHtml(b)}
    <button class="kk-dahasi" onclick="isimAc(0)">Kalanı sonra, kaldığım yer durur</button>`;
}
function sonucHtml(t) {
  const d = durum(t, ben()), geri = `<button class="kk-dahasi" onclick="isimAc(0)">Turnuvalara dön</button>`;
  if (!ikisiBitti(t)) return `<div class="kk-tamam">Senin birincin <b>${escapeHtml(d.birinci || "yok")}</b>. ${escapeHtml(es())} bitirince ortak sonuç açılır.</div>${geri}`;
  const l = turSonuc(t).slice(0, 6), b = (k) => escapeHtml(durum(t, k).birinci || "yok");
  return `<div class="is-sampiyon"><small>${t.final ? "Büyük finalin" : `${t.no}. turnuvanın`} ortak birincisi</small><b>${escapeHtml(l[0]?.ad || "Çıkmadı")}</b><span>${l[0] ? `${escapeHtml(l[0].ad)} ${SOYAD}` : ""}</span></div>
    <div class="kk-tamam">Alperen'in birincisi ${b("alperen")}, Zeynep'in birincisi ${b("zeynep")}.</div>${l.map((x, i) => satir(x.ad, `${i + 1}. sıra${x.a && x.z ? ", ikiniz de seçtiniz" : ""}`)).join("")}${geri}`;
}
function satir(ad, alt) {
  const e = escapeHtml(ad).replace(/'/g, "\\'"), k = oy(`karar-${ben()}`)?.ad === ad;
  return `<div class="kk-is"><div><b>${escapeHtml(ad)}</b><small>${escapeHtml(alt)}${anlam(ad) ? `. ${escapeHtml(anlam(ad))}` : ""}</small></div><button class="kk-d" title="Bilgi" onclick="isimBilgi('${e}')">ℹ️</button><button class="kk-d ${k ? "dolu" : ""}" title="Kalbim bunda" onclick="isimKarar('${e}')">${k ? "💙" : "🤍"}</button></div>${bilgiHtml(ad)}`;
}
panelEkle("isim", () => {
  const ad = "🏆 Oğlumuza isim", t = turlar().find(x => x.id === acik);
  if (t) { const d = durum(t, ben()); return { ad, ic: d.bitti ? sonucHtml(t) : duelloHtml(t, d) }; }
  const tablo = genelTablo(), l = turlar(), k1 = oy(`karar-${ben()}`)?.ad, k2 = oy(`karar-${partnerProfileId()}`)?.ad, kalan = HAVUZ.length - new Set(l.flatMap(x => x.isimler)).size, biten = l.filter(ikisiBitti).length;
  return { ad, ic: `${k1 && k1 === k2 ? `<div class="is-sampiyon"><small>İkinizin kalbi aynı isimde</small><b>${escapeHtml(k1)}</b><span>${escapeHtml(k1)} ${SOYAD}</span></div>` : k2 ? `<div class="kk-tamam">${escapeHtml(es())} kalbini bir isme verdi. Seninki aynı olunca açılacak.</div>` : ""}
    ${l.filter(x => !(durum(x, ben()).bitti && ikisiBitti(x))).map(x => { const d = durum(x, ben()); return `<div class="kk-is"><span class="kk-ik">🏆</span><div><b>${x.final ? "Büyük final" : `${x.no}. turnuva`}</b><small>${d.bitti ? `${escapeHtml(es())} oynuyor` : d.yapilan ? `${d.yapilan} seçim yaptın` : "Seni bekliyor"}</small></div><button class="kk-d dolu" onclick="isimAc(${x.id})">${d.bitti ? "Bak" : d.yapilan ? "Devam" : "Oyna"}</button></div>`; }).join("")}
    <div class="kk-alt">Yeni turnuva: 32 isim, iki dakika. Havuzda görmediğiniz ${kalan} isim var</div>
    <div class="chip-wrap">${BICEM.map(b => `<button class="chip ${bicem === b ? "active-cyan" : ""}" onclick="isimBicem('${b}')">${b}</button>`).join("")}</div>
    <div class="kk-dugmeler"><button class="kk-d dolu ${biten >= 3 ? "" : "iki"}" onclick="isimYeni()">Turnuva başlat</button>${biten >= 3 && tablo.length >= 8 ? `<button class="kk-d" onclick="isimYeni(true)">👑 Büyük final</button>` : ""}</div>
    ${biten < 3 ? `<small class="muted">${3 - biten} turnuva daha bitince en sevdikleriniz büyük finalde yarışır.</small>` : ""}
    ${tablo.length ? `<div class="kk-alt">Bugüne kadar en sevdikleriniz</div>${tablo.slice(0, 12).map(x => satir(x.ad, `${x.top} puan`)).join("")}` : ""}
    ${l.filter(ikisiBitti).length ? `<div class="kk-alt">Biten turnuvalar</div><div class="chip-wrap">${l.filter(ikisiBitti).map(x => `<button class="chip" onclick="isimAc(${x.id})">${x.final ? "👑 Final" : `${x.no}.`} ${escapeHtml(turSonuc(x)[0]?.ad || "")}</button>`).join("")}</div>` : ""}` };
}, { ortak: true });
kutuEkle("isim", () => { const t = turlar().find(x => !durum(x, ben()).bitti), l = genelTablo()[0]; return ["🏆", "İsim turnuvası", t ? "Seçimlerin bekliyor" : l ? `Önde ${l.ad}` : "Oğlumuza isim"]; });
