// Bar: evde ne varsa onunla içki. Üç sekme (Bu Akşam, Dolap, Okul) tek tarif ve adım ekranında birleşir.
// Kayıtlar shared.bar içinde, iki telefonda ortaktır. Her kayıt { id, updatedAt, ... }:
//   d-<malzeme> { v }  var/bitti · puan-<tarif>-<kişi> { y } · olcu-<tarif> { e, t } · yapti-<tarif> { n } · kendi-<zaman> { ad, m, not, deleted }
// Hangi ekranda olunduğu yalnız bu telefonda (bellekte) durur.
import { state, saveLocal, todayISO, escapeHtml, partnerProfileId, profileDisplayName } from "./state.js?v=9.85.0";
import { pushSharedToCloud } from "./firebase.js?v=9.85.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.85.0";
import { showToast, fotoKucult } from "./ui.js?v=9.85.0";
import { panelEkle, kutuEkle } from "./panel.js?v=9.85.0";
import { alisveriseEkle } from "./liste.js?v=9.85.0";
import { konuMu } from "./suzgec.js?v=9.85.0";
import { MALZEME, HEP_VAR, YERINE, TATLAR, TARIFLER, ADIMLAR, SURUP_ADIMI, DERSLER } from "./bar-icerik.js?v=9.85.0";

const MAL = Object.fromEntries(MALZEME.map(m => [m.id, m]));
const ben = () => state.config.profile || "alperen";
const kod = (s) => escapeHtml(String(s ?? ""));
const kayitlar = () => (Array.isArray(state.shared.bar) ? state.shared.bar : []);
const kayit = (id) => kayitlar().find(x => x?.id === id);
function yaz(id, v) {
  const eski = kayit(id), t = Math.max(Date.now(), (eski?.updatedAt || 0) + 1);
  state.shared.bar = [...kayitlar().filter(x => x?.id !== id), { ...eski, ...v, id, updatedAt: t }];
  saveLocal();
  pushSharedToCloud();
}

// ---- dolap ve tarifler ----
export const varMi = (k) => { const r = kayit(`d-${k}`); return r ? Boolean(r.v) : HEP_VAR.includes(k); };
const tarifler = () => [...TARIFLER, ...kayitlar().filter(x => x?.id?.startsWith("kendi-") && !x.deleted).map(x => ({ id: x.id, ad: x.ad, ders: 7, tat: "", yontem: "doldur", m: x.m.map(o => [o.k, o.o]), z: x.m.some(o => MAL[o.k]?.grup === "i") ? null : x.m.map(o => [o.k, o.o]), not: x.not || "" }))];
const bul = (id) => tarifler().find(t => t.id === id);
const alkollu = (t) => t.m.some(([k]) => MAL[k]?.grup === "i");
export const malzemeleri = (t, alkolsuz) => (alkolsuz && t.z ? t.z : t.m);
const elde = (k) => varMi(k) || Boolean(YERINE[k] && varMi(YERINE[k]));
export const eksikler = (t, alkolsuz) => [...new Set(malzemeleri(t, alkolsuz).map(([k]) => k).filter(k => !elde(k)))];
export const hazirlar = (alkolsuz) => tarifler().filter(t => (alkolsuz ? t.z : alkollu(t)) && !eksikler(t, alkolsuz).length);
// Tek bir şey alınırsa kaç yeni içki açılır?
export function alinacaklar(alkolsuz) {
  const say = {};
  tarifler().forEach(t => {
    if (alkolsuz ? !t.z : !alkollu(t)) return;
    const e = eksikler(t, alkolsuz);
    if (!e.length || e.length > 2) return;
    e.forEach(k => { const s = (say[k] ||= { k, tek: [], yakin: [] }); (e.length === 1 ? s.tek : s.yakin).push(t.ad); });
  });
  return Object.values(say).sort((a, b) => b.tek.length - a.tek.length || b.yakin.length - a.yakin.length);
}

// ---- puan, ölçü, okul ----
const puan = (id, kisi = ben()) => kayit(`puan-${id}-${kisi}`)?.y || 0;
const ortalama = (id) => { const l = [puan(id, "alperen"), puan(id, "zeynep")].filter(Boolean); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; };
export const dersTamam = (n) => tarifler().some(t => t.ders === n && kayit(`yapti-${t.id}`)?.n > 0);
const siradakiDers = () => DERSLER.find(d => !dersTamam(d.n));
export function olcuUygula(t, satir) {
  const [, olcu, rol] = satir;
  if (typeof olcu !== "number" || !rol) return olcu;
  return Math.max(5, olcu + 5 * (kayit(`olcu-${t.id}`)?.[rol] || 0));
}
const olcuYaz = (o) => (typeof o === "number" ? `${o} ml${o >= 15 ? ` · ${String(Math.round(o / 7.5) / 2).replace(".", ",")} yemek kaşığı` : ""}` : o);

// ---- ekran durumu ----
let sekme = "aksam", ekran = "", secili = "", alkolsuz = false, tat = "", adim = 0, sayacSon = 0, sayacSaat = null, sonOneri = "", foto = null, fotoDurum = "", ayarlandi = false;
let ciz = () => { if (window.kkPanelAdi?.() === "bar") window.kkPanel("bar"); };
export function barCizKur(f) { ciz = f; }
const basaDon = () => document.querySelector("#kkPanel .kk-cek")?.scrollTo?.(0, 0);

export function adimlar(t, alk) {
  const l = ADIMLAR[t.yontem] || ADIMLAR.doldur;
  const surup = malzemeleri(t, alk).some(([k, o]) => k === "seker" && typeof o === "number") && t.yontem !== "sicak";
  return surup ? [SURUP_ADIMI, ...l] : l;
}
const sayacYazi = () => { const k = Math.ceil((sayacSon - Date.now()) / 1000); return k > 0 ? (k >= 60 ? `${Math.floor(k / 60)}:${String(k % 60).padStart(2, "0")}` : String(k)) : "Tamam"; };
function sayacDurdur() { clearInterval(sayacSaat); sayacSon = 0; }

export function barYap(eylem, x) {
  if (eylem === "sekme") { sekme = x; ekran = ""; sayacDurdur(); }
  else if (eylem === "tat") tat = tat === x ? "" : x;
  else if (eylem === "alkol") { alkolsuz = Boolean(x); adim = 0; }
  else if (eylem === "oner") {
    const hepsi = hazirlar(alkolsuz);
    if (!hepsi.length) { showToast("Dolaptakilerle hazır bir içki yok. Dolap'tan evdekileri işaretle."); sekme = "dolap"; }
    else {
      const uygun = hepsi.filter(t => !tat || t.tat === tat);
      if (!uygun.length) showToast("Bu tatta hazır yok, başka bir tane seçtim.");
      const l = (uygun.length ? uygun : hepsi).filter(t => t.id !== sonOneri), havuz = l.length ? l : uygun.length ? uygun : hepsi;
      secili = sonOneri = havuz[Math.floor(Math.random() * havuz.length)].id;
      ekran = "tarif";
    }
  } else if (eylem === "liste") ekran = "liste";
  else if (eylem === "ac") { const t = bul(x); if (!t) return; secili = x; if (alkolsuz && !t.z) alkolsuz = false; ekran = "tarif"; }
  else if (eylem === "geri") { ekran = ""; sayacDurdur(); }
  else if (eylem === "basla") { adim = 0; ayarlandi = false; ekran = "adim"; }
  else if (eylem === "ileri") {
    sayacDurdur();
    const t = bul(secili);
    if (!t) ekran = "";
    else if (adim + 1 < adimlar(t, alkolsuz).length) adim++;
    else { ekran = "bitti"; yaz(`yapti-${t.id}`, { n: (kayit(`yapti-${t.id}`)?.n || 0) + 1, t: todayISO() }); }
  } else if (eylem === "onceki") { sayacDurdur(); if (adim) adim--; else ekran = "tarif"; }
  else if (eylem === "sayac") {
    sayacDurdur();
    sayacSon = Date.now() + Number(x) * 1000;
    sayacSaat = setInterval(() => { const e = document.getElementById("brSayac"); if (e) e.textContent = sayacYazi(); if (sayacSon <= Date.now()) { clearInterval(sayacSaat); navigator.vibrate?.(200); } }, 250);
  } else if (eylem === "puan") yaz(`puan-${secili}-${ben()}`, { y: Number(x) });
  else if (eylem === "olcu") {
    if (ayarlandi) return;
    ayarlandi = true;
    if (x !== "tam") { const o = kayit(`olcu-${secili}`); yaz(`olcu-${secili}`, { e: o?.e || 0, t: o?.t || 0, [x]: Math.max(-3, Math.min(3, (o?.[x] || 0) + 1)) }); }
    showToast(x === "tam" ? "Ölçü böyle kalsın." : "Kaydettim, bir dahaki sefere bu ölçüyle gelecek.");
  } else if (eylem === "dolap") yaz(`d-${x}`, { v: !varMi(x) });
  else if (eylem === "al") { const ad = MAL[x]?.ad; if (ad) showToast(alisveriseEkle([{ text: ad }]) ? `${ad} alışveriş listesine eklendi.` : `${ad} zaten listede.`); }
  else if (eylem === "kendi") ekran = "kendi";
  else if (eylem === "kendiKaydet") kendiKaydet();
  else if (eylem === "sil") { yaz(x, { deleted: true }); ekran = ""; }
  else if (eylem === "fotoEkle") { (foto || []).forEach(k => { if (!varMi(k)) yaz(`d-${k}`, { v: true }); }); foto = null; }
  else if (eylem === "fotoVazgec") foto = null;
  ciz();
  if (["ac", "oner", "basla", "ileri", "sekme", "liste", "geri", "kendi"].includes(eylem)) basaDon();
}

function kendiKaydet() {
  const ad = String(document.getElementById("brAd")?.value || "").trim().slice(0, 40), not = String(document.getElementById("brNot")?.value || "").trim().slice(0, 200);
  const m = [...document.querySelectorAll("#brKendi input[data-k]")].map(e => [e.dataset.k, e.value.trim().slice(0, 30)]).filter(([, o]) => o);
  if (!ad || !m.length) { showToast("İçkine bir ad ver ve en az bir malzemenin ölçüsünü yaz."); return; }
  if (konuMu(`${ad} ${not}`)) { showToast("Bunu kaydedemedim, başka türlü yaz."); return; }
  yaz(`kendi-${Date.now()}`, { ad, not, m: m.map(([k, o]) => [k, /^\d+$/.test(o) ? Number(o) : o]).map(([k, o]) => ({ k, o })) });
  ekran = "";
  showToast(`${ad} tariflerine eklendi.`);
}

export async function barFoto(e) {
  const files = [...(e?.target?.files || [])].slice(0, 3);
  if (e?.target) e.target.value = "";
  if (!files.length) return;
  fotoDurum = "Şişelere bakıyorum...";
  ciz();
  try {
    const resimler = [];
    for (const f of files) resimler.push({ inlineData: { mimeType: "image/jpeg", data: await fotoKucult(f) } });
    const ham = await callGemini([{ text: `Fotoğraflarda evdeki içecekler ve mutfak malzemeleri var. Yalnız açıkça gördüklerini şu kimliklerden seç, emin olmadığını yazma: ${MALZEME.map(m => `${m.id}=${m.ad}`).join(", ")}. SADECE şu JSON'u dön: {"var":["votka","tonik"]}` }, ...resimler], true, { preferLite: false, quick: true, maxOutputTokens: 600 });
    const l = [...new Set((extractJsonObject(ham)?.var || []).filter(k => MAL[k]))];
    if (!l.length) showToast("Tanıdığım bir şişe göremedim. Etiketler görünecek şekilde tekrar dene ya da elle işaretle.");
    foto = l.length ? l : null;
  } catch (err) {
    showToast(err.message === "NO_KEY" ? "Fotoğraf okumak için Ayarlar'da Gemini anahtarı gerekli. Şimdilik dokunarak işaretle." : "Fotoğrafı okuyamadım, dokunarak işaretleyebilirsin.", { type: "error" });
  }
  fotoDurum = "";
  ciz();
}

// ---- çizim ----
const is = (e, x) => `onclick="barYap('${e}'${x === undefined ? "" : `,'${x}'`})"`;
const dugme = (e, x, yazi, ek = "dolu tam") => `<button class="kk-d ${ek}" ${is(e, x)}>${yazi}</button>`;
const cip = (e, x, yazi, sec) => `<button class="br-cip ${sec ? "sec" : ""}" ${is(e, x)}>${yazi}</button>`;
const satir = (e, x, ad, alt, sag = "") => `<button class="oy-satir" ${is(e, x)}><div><b>${kod(ad)}</b><small>${kod(alt)}</small></div><em>${sag}</em></button>`;
const alkolSec = () => `<div class="br-cipler"><button class="br-cip ${alkolsuz ? "" : "sec"}" onclick="barYap('alkol',0)">Alkollü</button><button class="br-cip ${alkolsuz ? "sec" : ""}" onclick="barYap('alkol',1)">Alkolsüz</button></div>`;

function aksamHtml() {
  const l = hazirlar(alkolsuz), d = siradakiDers(), fav = tarifler().filter(t => ortalama(t.id) >= 4).sort((a, b) => ortalama(b.id) - ortalama(a.id))[0];
  return `<div class="kk-alt">Canın ne istiyor?</div><div class="br-cipler">${TATLAR.map(([k, ad]) => cip("tat", k, ad, tat === k)).join("")}</div>${alkolSec()}
    ${dugme("oner", undefined, "Bana bir tane söyle")}
    ${satir("liste", undefined, l.length ? `${l.length} içki hazır` : "Henüz hazır içki yok", l.length ? "Listeden kendin seç" : "Dolaba evdekileri işaretle", "›")}
    ${d ? satir("sekme", "okul", `Ders ${d.n}: ${d.ad}`, "Okulda sıradaki", "›") : ""}
    ${fav ? satir("ac", fav.id, "Sizin favoriniz", `${fav.ad} · ${"★".repeat(Math.round(ortalama(fav.id)))}`, "›") : ""}`;
}
function listeHtml() {
  const l = hazirlar(alkolsuz);
  return `${dugme("geri", undefined, "‹ Geri", "")}${alkolSec()}${l.length ? l.map(t => satir("ac", t.id, t.ad, `Ders ${t.ders} · ${DERSLER[t.ders - 1].ad}`, puan(t.id) ? "★".repeat(puan(t.id)) : "›")).join("") : `<div class="kk-tamam">Dolaptakilerle hazır bir şey yok.</div>`}`;
}
function tarifHtml() {
  const t = bul(secili);
  if (!t) return aksamHtml();
  const e = eksikler(t, alkolsuz), o = kayit(`olcu-${t.id}`);
  return `${dugme("geri", undefined, "‹ Geri", "")}<h3 class="br-ad">${kod(t.ad)}</h3>
    <small class="muted">${[TATLAR.find(x => x[0] === t.tat)?.[1], e.length ? `eksik: ${e.map(k => MAL[k]?.ad).join(", ")}` : "hepsi evde", o && (o.e || o.t) ? "sizin ölçünüzle" : ""].filter(Boolean).join(" · ")}</small>
    ${alkollu(t) && t.z ? alkolSec() : ""}
    ${malzemeleri(t, alkolsuz).map(s => `<div class="kk-is ${elde(s[0]) ? "" : "br-eksik"}"><div><b>${kod(MAL[s[0]]?.id === "seker" && typeof s[1] === "number" ? "Şeker şurubu" : MAL[s[0]]?.ad)}</b><small>${kod(olcuYaz(olcuUygula(t, s)))}</small></div>${elde(s[0]) ? "" : dugme("al", s[0], "Listeye", "")}</div>`).join("")}
    ${t.not ? `<div class="br-neden">${kod(t.not)}</div>` : ""}
    <small class="muted">Çalkalayıcı yoksa kapaklı kavanoz, ölçü yoksa yemek kaşığı olur.</small>
    ${dugme("basla", undefined, "Yapmaya başla")}
    ${t.id.startsWith("kendi-") ? dugme("sil", t.id, "Bu tarifi sil", "tam") : dugme("oner", undefined, "Başka öner", "tam")}`;
}
function adimHtml() {
  const t = bul(secili);
  if (!t) return aksamHtml();
  const l = adimlar(t, alkolsuz), [baslik, yap, sn, neden] = l[Math.min(adim, l.length - 1)];
  return `<div class="br-cubuk">${l.map((_, i) => `<i class="${i <= adim ? "dolu" : ""}"></i>`).join("")}</div>
    <small class="muted">${kod(t.ad)} · adım ${adim + 1} / ${l.length}</small><h3 class="br-ad">${kod(baslik)}</h3><p class="br-yap">${kod(yap)}</p>
    <div class="br-olcu">${malzemeleri(t, alkolsuz).map(s => `<span>${kod(MAL[s[0]]?.ad)}: ${kod(olcuYaz(olcuUygula(t, s)))}</span>`).join("")}</div>
    ${sn ? `<button class="br-sayac" ${is("sayac", sn)}><b id="brSayac">${sayacSon ? sayacYazi() : sn >= 60 ? `${sn / 60} dk` : sn}</b><small>${sn >= 60 ? "başlatmak için dokun" : "saniye · başlatmak için dokun"}</small></button>` : ""}
    <div class="br-neden"><b>Neden?</b> ${kod(neden)}</div>
    ${dugme("ileri", undefined, adim + 1 < l.length ? "Sıradaki adım" : "Bitti, içiyoruz")}${dugme("onceki", undefined, "‹ Bir geri", "tam")}`;
}
function bittiHtml() {
  const t = bul(secili);
  if (!t) return aksamHtml();
  const es = partnerProfileId(), d = DERSLER[t.ders - 1];
  return `<h3 class="br-ad">Nasıl oldu?</h3><small class="muted">${kod(t.ad)}</small>
    <div class="br-puan">${[1, 2, 3, 4, 5].map(n => `<button class="${n <= puan(t.id) ? "dolu" : ""}" aria-label="${n} yıldız" ${is("puan", n)}>★</button>`).join("")}</div>
    <small class="muted">${puan(t.id, es) ? `${kod(profileDisplayName(es))}: ${"★".repeat(puan(t.id, es))}` : `${kod(profileDisplayName(es))} kendi telefonundan puan verebilir`}</small>
    ${t.m.some(s => s[2]) ? `<div class="br-cipler">${cip("olcu", "e", "Daha ekşi olsun")}${cip("olcu", "t", "Daha tatlı olsun")}${cip("olcu", "tam", "Tam oldu")}</div>` : ""}
    <div class="br-neden"><b>Ders ${d.n} tamam:</b> ${kod(d.ad)}${siradakiDers() ? `. Sırada ${kod(siradakiDers().ad)}.` : ". Bütün dersler bitti."}</div>
    ${dugme("oner", undefined, "Bir tane daha")}${dugme("sekme", "aksam", "Bar'a dön", "tam")}`;
}
function dolapHtml() {
  const sise = MALZEME.filter(m => m.grup !== "m" && varMi(m.id));
  const al = alinacaklar(alkolsuz).slice(0, 5);
  return `<small class="muted">Evde olana dokun, bitince bir daha dokun. İkinizde de aynı görünür.</small>
    ${sise.length ? `<div class="br-raf">${sise.map(m => `<button ${is("dolap", m.id)}><i style="--r:${m.renk}"></i><span>${kod(m.ad)}</span></button>`).join("")}</div>` : ""}
    ${fotoDurum ? `<div class="kk-tamam">${fotoDurum}</div>` : `<label class="kk-d tam br-foto">📷 Fotoğraftan ekle<input type="file" accept="image/*" multiple hidden onchange="barFoto(event)"></label>`}
    ${foto ? `<div class="br-neden"><b>Gördüklerim:</b> ${foto.map(k => kod(MAL[k].ad)).join(", ")}<div>${dugme("fotoEkle", undefined, "Dolaba ekle")}${dugme("fotoVazgec", undefined, "Vazgeç", "tam")}</div></div>` : ""}
    ${[["i", "İçkiler"], ["k", "Karıştırıcılar"], ["m", "Mutfak"]].map(([g, ad]) => `<div class="kk-alt">${ad}</div><div class="br-cipler">${MALZEME.filter(m => m.grup === g).map(m => cip("dolap", m.id, m.ad, varMi(m.id))).join("")}</div>`).join("")}
    ${al.length ? `<div class="kk-alt">Marketten alırsan${alkolsuz ? " (alkolsüz tarifler)" : ""}</div>${al.map(a => `<div class="kk-is"><div><b>${kod(MAL[a.k].ad)}</b><small>${kod((a.tek.length ? a.tek : a.yakin).slice(0, 3).join(", "))}</small></div><em>${a.tek.length ? `+${a.tek.length} içki` : "1 eksik daha"}</em>${dugme("al", a.k, "Listeye", "")}</div>`).join("")}${alkolsuz ? "" : `<small class="muted">Marketten içki satışı 22.00'de biter.</small>`}` : ""}`;
}
function okulHtml() {
  const bitti = DERSLER.filter(d => dersTamam(d.n)).length, sirada = siradakiDers();
  return `<small class="muted">${bitti} / ${DERSLER.length} ders · istediğine atlayabilirsin</small>
    ${DERSLER.map(d => {
      const l = tarifler().filter(t => t.ders === d.n);
      return `<details class="br-ders" ${sirada?.n === d.n ? "open" : ""}><summary><i class="${dersTamam(d.n) ? "tamam" : sirada?.n === d.n ? "sira" : ""}">${dersTamam(d.n) ? "✓" : d.n}</i><div><b>${d.ad}</b><small>${d.soz}</small></div></summary>
        ${l.map(t => { const e = eksikler(t, !alkollu(t)); return satir("ac", t.id, t.ad, e.length ? `Eksik: ${e.map(k => MAL[k]?.ad).join(", ")}` : "Hepsi evde", kayit(`yapti-${t.id}`)?.n ? "✓" : "›"); }).join("")}
        ${d.n === 7 ? dugme("kendi", undefined, "+ Kendi içkini yaz", "tam") : ""}</details>`;
    }).join("")}`;
}
function kendiHtml() {
  const l = MALZEME.filter(m => elde(m.id));
  return `${dugme("geri", undefined, "‹ Geri", "")}<h3 class="br-ad">Kendi içkin</h3><div id="brKendi">
    <input id="brAd" class="br-gir" maxlength="40" placeholder="Adı ne olsun?">
    <small class="muted">Kullandıklarının yanına ölçüsünü yaz (sayı yazarsan ml sayılır).</small>
    ${l.map(m => `<label class="br-satir"><span>${kod(m.ad)}</span><input class="br-gir" data-k="${m.id}" id="brO-${m.id}" placeholder="ör. 30"></label>`).join("")}
    <textarea id="brNot" class="br-gir" rows="2" maxlength="200" placeholder="Nasıl yapılır? (isteğe bağlı)"></textarea></div>${dugme("kendiKaydet", undefined, "Kaydet")}`;
}

export function barHtml() {
  const govde = ekran === "liste" ? listeHtml() : ekran === "tarif" ? tarifHtml() : ekran === "adim" ? adimHtml() : ekran === "bitti" ? bittiHtml() : ekran === "kendi" ? kendiHtml() : sekme === "dolap" ? dolapHtml() : sekme === "okul" ? okulHtml() : aksamHtml();
  return `<div class="br">${ekran ? "" : `<div class="br-sekme">${[["aksam", "Bu Akşam"], ["dolap", "Dolap"], ["okul", "Okul"]].map(([k, ad]) => cip("sekme", k, ad, sekme === k)).join("")}</div>`}${govde}</div>`;
}

panelEkle("bar", () => ({ ad: "🍸 Bar", ic: barHtml() }), { ortak: true });
kutuEkle("bar", () => { const n = hazirlar(false).length; return ["🍸", "Bar", n ? `${n} içki hazır` : "Dolabı doldur"]; });
