// Akış'ın ekranları: dergi kapağı ve sohbet. Kaydırmalı okuma (sinema) akis.js içindedir.
import { state, escapeHtml as e, profileDisplayName, partnerProfileId } from "./state.js?v=9.65.0";
import { showToast } from "./ui.js?v=9.65.0";
import { kedi } from "./ev-cizim.js?v=9.65.0";
import { ekUst, ekOrta, ekKapilar, EK_EKRAN } from "./akis-ek.js?v=9.65.0";
import { oructaKart } from "./akis-ilgi.js?v=9.65.0";
import * as S from "./akis-sayi.js?v=9.65.0";

// akis.js doldurur: kart(id), liste(), tat(kart, puan), gordum(id), sakla(id), sakliMi(id), paylas(id), detay(id), konu(metin), git(ekran), ciz(), eslesen()
let api = {};
// Oruçtaki konular hazır sayıdan da düşer; sayı bütünüyle o konudansa olduğu gibi kalır.
const sayi = () => { const l = S.sayiKartlari(), t = l.filter(c => !oructaKart(c)); return t.length ? t : l; };
export const dergiHook = (o) => { api = o; };
const es = () => profileDisplayName(partnerProfileId());
const ben = () => state.config?.profile || "alperen";
const el = (id) => document.getElementById(id);
const gunSozu = (t) => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" }).replace(/^(\S+ \S+) (\S+)$/, "$1 $2");
const RENK = { turkiye: "#b3261e", dunya: "#1d4f91", ekonomi: "#1f6f5c", teknoloji: "#0e7490", bilim: "#4c3a9e", tarih: "#9a5b13", spor: "#2c7a34", ilginc: "#8a2f6b" };
const AD = { turkiye: "Türkiye", dunya: "Dünya", ekonomi: "Ekonomi", teknoloji: "Teknoloji", bilim: "Bilim", tarih: "Tarih", spor: "Spor", ilginc: "İlginç" };
export const turAdi = (k) => AD[k] || "İlginç";
export const turRengi = (k) => RENK[k] || RENK.ilginc;
const gorsel = (c, sinif) => `<div class="${sinif}" style="background:${turRengi(c.category)}">${c.image ? `<img src="${e(c.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</div>`;
const ust = (ad, sag = "") => `<header class="ak-ust"><button class="ak-geri" onclick="akisGit('dergi')" aria-label="Geri">‹</button><h2>${ad}</h2>${sag}</header>`;

// ---- sesli okuma ----
let okunuyor = false;
export function dinle(metinler, lang = "tr-TR") {
  if (!("speechSynthesis" in window)) return showToast("Bu telefonda sesli okuma yok.");
  speechSynthesis.cancel();
  if (okunuyor) { okunuyor = false; return; }
  okunuyor = true;
  const l = metinler.filter(Boolean);
  l.forEach((m, i) => {
    const u = new SpeechSynthesisUtterance(String(m).replace(/[\p{Extended_Pictographic}\uFE0F\u200D*#_`•“”]/gu, ""));
    u.lang = lang; u.rate = lang === "tr-TR" ? 1.02 : 0.95;
    if (i === l.length - 1) u.onend = () => { okunuyor = false; };
    speechSynthesis.speak(u);
  });
  showToast("🔊 Okuyorum. Durdurmak için Dinle'ye yeniden dokun.");
}
export function sesKes() { if (okunuyor) { okunuyor = false; speechSynthesis.cancel(); } }
export const akisSayiDinle = () => dinle([`${S.sayiAdi(S.sayiOku()?.id)}.`, ...sayi().map(c => `${c.title}. ${c.summary} ${c.bizeNe || ""}`), S.sofra()?.soru && `Sofra konusu. ${S.sofra().soru}`]);

// ---- dergi kapağı ----
export function dergiCiz() {
  const s = S.sayiOku(), l = sayi(), bekle = S.hazirlaniyorMu();
  if (!l.length) return `<div class="ak-dergi"><div class="ak-secim"><button onclick="akisGit('gazete')">Gazete</button><button onclick="akisSec('ilk')">Akış</button><button class="acik">Dergi</button></div><header class="ak-bas"><button class="ak-geri" onclick="goBack()" aria-label="Geri">‹</button><h1>${S.sayiAdi()}</h1></header><p class="ak-bos">${navigator.onLine ? "Haberler geliyor." : "İnternet yok. Bağlanınca sayı hazırlanır."}</p><button class="ak-satirdugme" onclick="loadAkisFeed(true)">Yeniden dene</button></div>`;
  const [k, ...tum] = l, kalan = tum.filter(c => c.id !== s.tuhaf?.kart.id), sf = S.sofra(), b = S.balon(api.liste()), bk = b && S.kartHazirla(b.kart), gelen = api.eslesen(), dv = S.devamlar();
  const n = 1 + kalan.length + (s.tuhaf ? 1 : 0);
  return `<div class="ak-dergi" id="akKaydir">
    <div class="ak-secim"><button onclick="akisGit('gazete')">Gazete</button><button onclick="akisSec('ilk')">Akış</button><button class="acik">Dergi</button></div><header class="ak-bas"><button class="ak-geri" onclick="goBack()" aria-label="Geri">‹</button><h1>${S.sayiAdi(s.id)}</h1><p>${gunSozu(`${s.id.slice(0, 10)}T12:00:00`)}<br>${n} yazı, ${S.sayiDakika()} dakika</p></header>
    ${bekle && !s.ai ? `<p class="ak-durum">JARVIS bu sayıyı düzenliyor, birazdan tazelenecek.</p>` : ""}
    ${gelen.map(c => `<button class="ak-gelen" onclick="akisOku('${c.id}')"><b>${e(c._sharedMeta.fromName)}${c._sharedMeta.note ? `: “${e(c._sharedMeta.note)}”` : " sana bunu gönderdi"}</b><span>${e(c.title)}</span></button>`).join("")}
    ${ekUst()}
    ${dv.map(t => { const p = t.parca.at(-1); return `<button class="ak-devam" onclick="akisDevam('${t.id}')"><b>Devamı geldi</b><span>${e(p.y || p.t)}</span><small>${e(t.t)}</small></button>`; }).join("")}
    <article class="ak-kapak" onclick="akisOku('${k.id}')">${gorsel(k, "ak-kapakres")}<h3>${e(k.title)}</h3><p>${e(k.summary)}</p>${bizeNe(k)}</article>
    ${kalan.map(c => `<article class="ak-satir" onclick="akisOku('${c.id}')">${gorsel(c, "ak-kucukres")}<div><h4>${e(c.title)}</h4>${c.bizeNe ? bizeNe(c) : `<small>${turAdi(c.category)}${(c.parcalar || []).length > 1 ? `, ${c.sourceCount > 1 ? `${c.sourceCount} kaynak` : `${c.parcalar.length} haber bir arada`}` : ""}</small>`}</div></article>`).join("")}
    ${ekOrta()}
    ${s.tuhaf ? muhabirCiz(s.tuhaf) : ""}
    ${sf ? `<section class="ak-sofra"><h5>Bu akşam sofrada</h5><p>${e(sf.soru)}</p></section>` : ""}
    ${bk ? `<section class="ak-balon" onclick="akisOku('${bk.id}')"><h5>Balonunu patlat</h5><p>${b.n ? `${turAdi(b.tur)} yazılarına az bakıyorsun.` : `${turAdi(b.tur)} yazılarına hiç bakmadın.`} Bu haftanın yazısı şu:</p><h4>${e(bk.title)}</h4></section>` : ""}
    <p class="ak-son">Sayı bitti.</p>
    <nav class="ak-kapilar">
      <button onclick="akisGit('sohbet')"><b>Sohbet</b><span>JARVIS anlatsın, sen araya gir</span></button>
      ${ekKapilar()}
      <button class="genis" onclick="akisTumu()"><b>Bütün akış</b><span>${api.liste().length} haber ve bilgi kartı</span></button>
    </nav>
  </div>
  <div class="ak-alt"><button onclick="akisOku('${k.id}')">Baştan oku</button><button onclick="akisSayiDinle()">Dinle</button><button onclick="toggleAkisTopicBar('topic')">Konu iste</button><button onclick="toggleAkisSavedView(true)">Saklananlar</button></div>`;
}
const bizeNe = (c) => (c.bizeNe ? `<p class="ak-bizene"><b>Bize ne?</b> ${e(c.bizeNe)}</p>` : "");
function muhabirCiz(t) {
  const c = S.kartHazirla(t.kart), luna = t.luna || "Olay yerinden bildiriyorum. Ben de inanmadım.", ra = t.ra || "Peki orada mama var mıymış?";
  return `<section class="ak-muhabir" onclick="akisOku('${c.id}')"><h5>Luna ve Ra bildiriyor</h5><h4>${e(c.title)}</h4>
    <div class="ak-replik"><p>${e(luna)}</p><p>${e(ra)}</p></div>
    <svg viewBox="0 0 350 128" aria-hidden="true">${kedi("luna-otur", 92, 116, 104)}${kedi("ra-otur", 258, 116, 104, { ters: 1 })}<path d="M0 104H350V128H0Z" fill="#7a2e1d"/><path d="M0 104H350V109H0Z" fill="#a8452f"/><g transform="translate(175 104)"><path d="M0 0V-26" stroke="#26211c" stroke-width="4"/><rect x="-8" y="-50" width="16" height="27" rx="8" fill="#26211c"/><rect x="-11" y="-33" width="22" height="9" rx="2" fill="#b3261e"/></g></svg></section>`;
}
export function akisDevam(id) { const t = S.devamOkundu(id), p = t?.parca.at(-1); if (p && api.kart(p.id)) api.detay(p.id); else if (t) showToast(p.y || p.t); }

// ---- sohbet ----
let sohbet = null;
function sohbetBasla() {
  const l = sayi(), s = new Date().getHours();
  sohbet = { l, i: -1, m: [{ k: "j", t: `${s < 5 || s >= 18 ? "İyi akşamlar" : s < 12 ? "Günaydın" : "İyi günler"}. Bugün ${api.liste().length} kart var, sana ${l.length} tanesi yeter.` }], mesgul: false };
  sohbetIleri();
}
function sohbetIleri() {
  const c = sohbet.l[++sohbet.i];
  if (!c) { sohbet.i = sohbet.l.length; sohbet.m.push({ k: "j", t: `Hepsi bu kadar.${S.sofra() ? ` Akşama da bir soru bırakayım: ${S.sofra().soru}` : ""}` }); return; }
  sohbet.m.push({ k: "j", kart: c });
  api.gordum(c.id);
}
export function sohbetCiz() {
  if (!sohbet) sohbetBasla();
  const c = sohbet.l[sohbet.i];
  return `<div class="ak-sohbet">${ust("JARVIS anlatıyor", `<button class="ak-metin" onclick="toggleAkisSavedView(true)">Saklananlar</button>`)}
    <div class="ak-mesajlar" id="akMesaj">${sohbet.m.map(m => (m.kart ? `<div class="ak-m" onclick="openAkisDetail('${m.kart.id}')">${m.kart.image ? gorsel(m.kart, "ak-mres") : ""}<b>${e(m.kart.title)}</b> ${e(m.kart.summary)}${m.kart.bizeNe ? `<br><b>Bize ne?</b> ${e(m.kart.bizeNe)}` : ""}</div>` : `<div class="ak-m ${m.k}">${e(m.t)}</div>`)).join("")}${sohbet.mesgul ? `<div class="ak-m">…</div>` : ""}</div>
    <div class="ak-sohalt"><div class="ak-cipler">${c ? `<button onclick="akisSohbet('sira')">Sıradaki</button><button onclick="akisSohbet('sakla')">${api.sakliMi(c.id) ? "Saklandı" : "Sakla"}</button><button onclick="openAkisShareSheet('${c.id}')">${e(es())}'e gönder</button>` : ""}<button onclick="akisSohbet('bizene')">Bizi ilgilendiren var mı?</button></div>
    <form onsubmit="event.preventDefault();akisSohbet('sor')"><input id="akSor" placeholder="Sor ya da konu iste" enterkeyhint="send" autocomplete="off"><button aria-label="Gönder">➤</button></form></div></div>`;
}
export const sohbetKur = () => { const m = el("akMesaj"); if (m) m.scrollTop = m.scrollHeight; };
export async function akisSohbet(ne) {
  const c = sohbet?.l[sohbet.i];
  if (!sohbet || sohbet.mesgul) return;
  if (ne === "sira") sohbetIleri();
  else if (ne === "sakla") { if (c && !api.sakliMi(c.id)) api.sakla(c.id); }
  else {
    const soru = ne === "bizene" ? "Bizi ilgilendiren var mı?" : (el("akSor")?.value || "").trim();
    if (!soru) return;
    const o = sohbet;
    o.m.push({ k: "ben", t: soru });
    const bn = ne === "bizene" ? o.l.filter(x => x.bizeNe) : [];
    if (bn.length) o.m.push({ k: "j", t: bn.map(x => x.bizeNe).join(" ") });
    else if (!state.config.geminiKey) o.m.push({ k: "j", t: "Cevap verebilmem için Ayarlar'a Gemini anahtarı eklemelisin." });
    else {
      o.mesgul = true; api.ciz();
      try {
        const r = await S.sohbetSor(soru, o.m.slice(0, -1).map(m => (m.kart ? `JARVIS: ${m.kart.title}` : `${m.k === "ben" ? "Kişi" : "JARVIS"}: ${m.t}`)), c);
        o.m.push({ k: "j", t: r.m || "Bunu haberlerde bulamadım." });
        if (r.konu) { api.konu(r.konu); o.m.push({ k: "j", t: `“${r.konu}” için beş kart hazırlıyorum, hazır olunca bütün akışın başında olacak.` }); }
      } catch (h) { o.m.push({ k: "j", t: "Şu an cevap alamadım, biraz sonra yeniden sor." }); console.warn("Akış sohbeti:", h); }
      o.mesgul = false;
    }
  }
  api.ciz();
}

export const EKRAN = { dergi: [dergiCiz], sohbet: [sohbetCiz, sohbetKur], ...EK_EKRAN };
export function ekranSifirla(ad) { if (ad === "sohbet") sohbet = null; }
// Ana ekrandaki kutunun alt yazısı
export function akisKutuSozu() {
  if (S.devamlar().length) return "Devamı geldi";
  const s = S.sayiOku();
  return s?.id === S.sayiKimlik() ? S.sayiAdi(s.id) : "Haberler";
}
