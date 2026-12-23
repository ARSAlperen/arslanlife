// Akış'ın ekranları: dergi kapağı, deste, sohbet, tavşan deliği, merak haritası, oğlumuza gazete. Kaydırmalı okuma (sinema) akis.js içindedir.
import { state, escapeHtml as e, profileDisplayName, partnerProfileId } from "./state.js?v=8.44.0";
import { showToast, shareViaWhatsApp } from "./ui.js?v=8.44.0";
import { kedi } from "./ev-cizim.js?v=8.44.0";
import { ekUst, ekOrta, ekKapilar, EK_EKRAN } from "./akis-ek.js?v=8.44.0";
import * as S from "./akis-sayi.js?v=8.44.0";

// akis.js doldurur: kart(id), liste(), tat(kart, puan), gordum(id), sakla(id), sakliMi(id), paylas(id), detay(id), konu(metin), git(ekran), ciz(), eslesen()
let api = {};
export const dergiHook = (o) => { api = o; };
const es = () => profileDisplayName(partnerProfileId());
const ben = () => state.config?.profile || "alperen";
const el = (id) => document.getElementById(id);
const gunSozu = (t) => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" }).replace(/^(\S+ \S+) (\S+)$/, "$1 $2");
const RENK = { turkiye: "#b3261e", dunya: "#1d4f91", ekonomi: "#1f6f5c", teknoloji: "#0e7490", bilim: "#4c3a9e", tarih: "#9a5b13", spor: "#2c7a34", ilginc: "#8a2f6b", bebek: "#c2417c" };
const AD = { turkiye: "Türkiye", dunya: "Dünya", ekonomi: "Ekonomi", teknoloji: "Teknoloji", bilim: "Bilim", tarih: "Tarih", spor: "Spor", ilginc: "İlginç", bebek: "Bebek" };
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
export const akisSayiDinle = () => dinle([`${S.sayiAdi(S.sayiOku()?.id)}.`, ...S.sayiKartlari().map(c => `${c.title}. ${c.summary} ${c.bizeNe || ""}`), S.sofra()?.soru && `Sofra konusu. ${S.sofra().soru}`]);

// ---- dergi kapağı ----
export function dergiCiz() {
  const s = S.sayiOku(), l = S.sayiKartlari(), bekle = S.hazirlaniyorMu();
  if (!l.length) return `<div class="ak-dergi"><div class="ak-secim"><button onclick="akisSec('ilk')">Akış</button><button class="acik">Dergi</button></div><header class="ak-bas"><button class="ak-geri" onclick="goBack()" aria-label="Geri">‹</button><h1>${S.sayiAdi()}</h1></header><p class="ak-bos">${navigator.onLine ? "Haberler geliyor." : "İnternet yok. Bağlanınca sayı hazırlanır."}</p><button class="ak-satirdugme" onclick="loadAkisFeed(true)">Yeniden dene</button></div>`;
  const [k, ...tum] = l, kalan = tum.filter(c => c.id !== s.tuhaf?.kart.id), sf = S.sofra(), b = S.balon(api.liste()), bk = b && S.kartHazirla(b.kart), gelen = api.eslesen(), dv = S.devamlar();
  const n = 1 + kalan.length + (s.tuhaf ? 1 : 0);
  return `<div class="ak-dergi" id="akKaydir">
    <div class="ak-secim"><button onclick="akisSec('ilk')">Akış</button><button class="acik">Dergi</button></div><header class="ak-bas"><button class="ak-geri" onclick="goBack()" aria-label="Geri">‹</button><h1>${S.sayiAdi(s.id)}</h1><p>${gunSozu(`${s.id.slice(0, 10)}T12:00:00`)}<br>${n} yazı, ${S.sayiDakika()} dakika</p></header>
    ${bekle && !s.ai ? `<p class="ak-durum">JARVIS bu sayıyı düzenliyor, birazdan tazelenecek.</p>` : ""}
    ${gelen.map(c => `<button class="ak-gelen" onclick="akisOku('${c.id}')"><b>${e(c._sharedMeta.fromName)}${c._sharedMeta.note ? `: “${e(c._sharedMeta.note)}”` : " sana bunu gönderdi"}</b><span>${e(c.title)}</span></button>`).join("")}
    ${ekUst()}
    ${dv.map(t => { const p = t.parca.at(-1); return `<button class="ak-devam" onclick="akisDevam('${t.id}')"><b>Devamı geldi</b><span>${e(p.y || p.t)}</span><small>${e(t.t)}</small></button>`; }).join("")}
    <article class="ak-kapak" onclick="akisOku('${k.id}')">${gorsel(k, "ak-kapakres")}<h3>${e(k.title)}</h3><p>${e(k.summary)}</p>${bizeNe(k)}</article>
    ${kalan.map(c => `<article class="ak-satir" onclick="akisOku('${c.id}')">${gorsel(c, "ak-kucukres")}<div><h4>${e(c.title)}</h4>${c.bizeNe ? bizeNe(c) : `<small>${turAdi(c.category)}${(c.parcalar || []).length > 1 ? `, ${c.sourceCount > 1 ? `${c.sourceCount} kaynak` : `${c.parcalar.length} haber bir arada`}` : ""}</small>`}</div></article>`).join("")}
    ${ekOrta()}
    ${tahminCiz()}
    ${s.tuhaf ? muhabirCiz(s.tuhaf) : ""}
    ${sf ? `<section class="ak-sofra"><h5>Bu akşam sofrada</h5><p>${e(sf.soru)}</p></section>` : ""}
    ${bk ? `<section class="ak-balon" onclick="akisOku('${bk.id}')"><h5>Balonunu patlat</h5><p>${b.n ? `${turAdi(b.tur)} yazılarına az bakıyorsun.` : `${turAdi(b.tur)} yazılarına hiç bakmadın.`} Bu haftanın yazısı şu:</p><h4>${e(bk.title)}</h4></section>` : ""}
    <p class="ak-son">Sayı bitti.</p>
    <nav class="ak-kapilar">
      <button onclick="akisGit('deste')"><b>Deste</b><span>Kartları sağa sola at, zevkini öğrensin</span></button>
      <button onclick="akisGit('sohbet')"><b>Sohbet</b><span>JARVIS anlatsın, sen araya gir</span></button>
      <button onclick="akisGit('harita')"><b>Merak zinciri</b><span>${S.akisAlan().okunan.length} okumanın haritası</span></button>
      <button onclick="akisGit('gazete')"><b>Oğlumuza gazete</b><span>${S.gazeteler().length ? `${S.gazeteler().length} sayı saklandı` : "İlk sayı pazar akşamı"}</span></button>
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
function tahminCiz() {
  const p = partnerProfileId(), acik = S.acikTahminler(), son = S.biten().filter(t => Date.now() - t.sonuc.ts < 2 * 86400000), sk = S.tahminSkor();
  if (!acik.length && !son.length) return "";
  return `<section class="ak-tahmin"><h5>Tahmin et</h5>${son.map(t => `<div><h4>${e(t.soru)}</h4><p><b>${e(t.sec[t.sonuc.s])}</b>${t.sonuc.haber ? `. ${t.sonuc.url ? `<a href="${e(t.sonuc.url)}" target="_blank" rel="noopener">${e(t.sonuc.haber)}</a>` : e(t.sonuc.haber)}` : ""}</p><p>${[ben(), p].map(k => `${profileDisplayName(k)}: ${t.oy?.[k] ? `${e(t.sec[t.oy[k].s])} ${t.oy[k].s === t.sonuc.s ? "✓" : "✗"}` : "tahmin etmedi"}`).join("<br>")}</p></div>`).join("")}
    ${acik.map(t => { const o = t.oy?.[ben()]; return `<div><h4>${e(t.soru)}</h4>${o ? `<p>Senin tahminin: <b>${e(t.sec[o.s])}</b>. ${t.oy?.[p] ? `${es()} de tahmin etti, sonuç çıkınca açılacak.` : `${es()} henüz tahmin etmedi.`}</p><details><summary>Sonuç belli oldu mu?</summary><div class="ak-secenek">${t.sec.map((x, i) => `<button onclick="akisTahminSonuc('${t.id}',${i})">${e(x)}</button>`).join("")}</div></details>` : `<div class="ak-secenek">${t.sec.map((x, i) => `<button onclick="akisTahmin('${t.id}',${i})">${e(x)}</button>`).join("")}</div>`}</div>`; }).join("")}
    ${sk.top ? `<small>Bilinen: sen ${sk.ben}, ${es()} ${sk.es}</small>` : ""}</section>`;
}
export function akisTahmin(id, s) { S.tahminOyla(id, s); api.ciz(); }
export function akisTahminSonuc(id, s) { S.tahminSonuc(id, s); api.ciz(); }
export function akisDevam(id) { const t = S.devamOkundu(id), p = t?.parca.at(-1); if (p && api.kart(p.id)) api.detay(p.id); else if (t) showToast(p.y || p.t); }

// ---- deste ----
let deste = null;
export function desteAc() {
  // Türler sırayla dağıtılır; aynı türden on iki kart zevk öğretmez.
  const s = new Set(S.sayiKartlari().map(c => c.id)), tur = {}, l = [];
  api.liste().filter(c => !c._sharedMeta && !s.has(c.id)).forEach(c => (tur[c.category] ||= []).push(c));
  for (let i = 0; i < 12; i++) Object.values(tur).forEach(t => { if (t[i] && l.length < 12) l.push(t[i]); });
  deste = { l, i: 0, art: {}, az: {}, sakla: 0, arka: false };
}
export function desteCiz() {
  if (!deste) desteAc();
  const { l, i } = deste, c = l[i];
  if (!c) {
    const say = (o) => Object.keys(o).map(turAdi).join(", ");
    return `<div class="ak-deste">${ust("Deste bitti")}<div class="ak-destson"><p>${say(deste.art) ? `Bundan sonra daha çok: <b>${say(deste.art)}</b>.` : "Bu destede artırdığın bir tür olmadı."}</p>${say(deste.az) ? `<p>Daha az: <b>${say(deste.az)}</b>.</p>` : ""}${deste.sakla ? `<p>${deste.sakla} kart sakladın.</p>` : ""}<button onclick="akisDesteYeni()">Yeni deste</button><button onclick="akisGit('dergi')">Kapağa dön</button></div></div>`;
  }
  return `<div class="ak-deste">${ust(`Kalan ${l.length - i} kart`)}
    <div class="ak-yigin">${l.slice(i + 1, i + 3).reverse().map((x, n, d) => `<div class="ak-kart arka${d.length - n}" style="background:${turRengi(x.category)}"></div>`).join("")}
      <div class="ak-kart" id="akKart">${deste.arka ? `<div class="ak-kartarka"><small>${turAdi(c.category)}, ${e(c.source || "")}</small><h3>${e(c.title)}</h3><p>${e(c.deep || c.summary)}</p></div>` : `${gorsel(c, "ak-kartres")}<div class="ak-kartyazi"><h3>${e(c.title)}</h3><p>${e(c.summary)}</p><small>Dokun, kartın arkasını oku</small></div>`}<b class="ak-damga" id="akDamga"></b></div></div>
    <div class="ak-yonler"><button onclick="akisAt('sol')">← Daha az</button><button onclick="akisAt('sag')">Daha çok →</button><button onclick="akisAt('ust')">↑ Sakla</button><button onclick="akisAt('alt')">↓ ${e(es())}'e</button></div></div>`;
}
export function akisDesteYeni() { desteAc(); api.ciz(); }
const YON = { sag: ["Daha çok", "#16834f", 1, 0], sol: ["Daha az", "#b3261e", -1, 0], ust: ["Sakla", "#9a5b13", 0, -1], alt: ["Gönder", "#8a2f6b", 0, 1] };
let ucuyor = false;
export function akisAt(yon) {
  const c = deste?.l[deste.i], k = el("akKart");
  if (!c || ucuyor) return;
  if (yon === "alt") { if (k) k.style.transform = ""; damga(""); api.paylas(c.id); return; }
  ucuyor = true;
  if (k) { k.style.transition = "transform .24s ease-in, opacity .24s"; k.style.transform = `translate(${YON[yon][2] * 480}px,${YON[yon][3] * 760}px) rotate(${YON[yon][2] * 16}deg)`; k.style.opacity = "0"; }
  setTimeout(() => {
    ucuyor = false;
    if (yon === "sag") { api.tat(c, 1.5); deste.art[c.category] = 1; delete deste.az[c.category]; }
    if (yon === "sol") { api.tat(c, -2.2); if (!deste.art[c.category]) deste.az[c.category] = 1; }
    if (yon === "ust") { if (!api.sakliMi(c.id)) api.sakla(c.id); deste.sakla++; }
    api.gordum(c.id);
    deste.i++; deste.arka = false;
    api.ciz();
  }, 200);
}
const damga = (y) => { const d = el("akDamga"); if (d) { d.textContent = y ? YON[y][0] : ""; d.style.cssText = y ? `opacity:1;background:${YON[y][1]}` : ""; } };
export function desteKur() {
  const k = el("akKart");
  if (!k) return;
  let b = null, y = "";
  k.onpointerdown = (o) => { if (ucuyor) return; b = [o.clientX, o.clientY]; y = ""; k.setPointerCapture(o.pointerId); k.style.transition = "none"; };
  k.onpointermove = (o) => {
    if (!b) return;
    const dx = o.clientX - b[0], dy = o.clientY - b[1], yatay = Math.abs(dx) > Math.abs(dy);
    if (deste.arka && !yatay) return;
    y = Math.max(Math.abs(dx), Math.abs(dy)) < 80 ? "" : yatay ? (dx > 0 ? "sag" : "sol") : (dy > 0 ? "alt" : "ust");
    k.style.transform = `translate(${dx}px,${dy}px) rotate(${dx / 22}deg)`;
    damga(y);
  };
  k.onpointerup = (o) => {
    if (!b) return;
    const oynadi = Math.hypot(o.clientX - b[0], o.clientY - b[1]) > 9;
    b = null;
    if (y) return akisAt(y);
    k.style.transition = "transform .2s"; k.style.transform = "";
    if (!oynadi) { deste.arka = !deste.arka; api.ciz(); }
  };
  k.onpointercancel = () => { b = null; k.style.transform = ""; damga(""); };
}

// ---- sohbet ----
let sohbet = null;
function sohbetBasla() {
  const l = S.sayiKartlari(), s = new Date().getHours();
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

// ---- tavşan deliği ----
let tavsan = null;
export async function akisTavsan(id) {
  const c = api.kart(id);
  if (!c) return;
  if (!state.config.geminiKey) return showToast("Tavşan deliği için Ayarlar'a Gemini anahtarı ekle.");
  if (tavsan?.id !== id || !tavsan.l) {
    const t = tavsan = { id, kart: c, l: null, i: 0 };
    api.git("tavsan");
    try { t.l = await S.tavsanSor(c); } catch (h) { console.warn("Tavşan deliği:", h); if (tavsan === t) { tavsan = null; api.git("sinema"); showToast("Tüneli açamadım, biraz sonra dene."); } return; }
    if (tavsan === t) api.ciz();
  } else api.git("tavsan");
}
export function akisIn(n) { if (tavsan?.l) { tavsan.i = Math.max(0, Math.min(tavsan.l.length - 1, tavsan.i + n)); api.ciz(); } }
export function akisTavsanPaylas() { if (tavsan?.l) shareViaWhatsApp([`🐇 *${tavsan.kart.title}* ile başladım, buraya indim:`, "", ...tavsan.l.map((x, i) => `${i + 1}. ${x.baslik}`)].join("\n")); }
export function tavsanCiz() {
  const t = tavsan;
  if (!t) return dergiCiz();
  const x = t.l?.[t.i], n = t.l?.length || 5, son = t.i === n - 1;
  return `<div class="ak-tavsan" style="--d:${t.i / 4}">${ust("Tavşan deliği")}<div class="ak-halka" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<i style="inset:${i * 9}%"></i>`).join("")}</div>
    <div class="ak-tunel">${x ? `<p class="ak-kopru">${e(t.i ? x.kopru : `Başlangıç: ${t.kart.title}`)}</p><span>${e(x.ikon)}</span><h3>${e(x.baslik)}</h3><p>${e(x.metin)}</p>${x.ara ? `<a href="https://tr.wikipedia.org/w/index.php?search=${encodeURIComponent(x.ara)}" target="_blank" rel="noopener">Vikipedi'de bak: ${e(x.ara)}</a>` : ""}` : `<h3>Tünel kazılıyor</h3><p>${e(t.kart.title)}</p>`}</div>
    ${x ? `<div class="ak-tunelalt"><small>${t.i + 1}. adım, toplam ${n}</small>${t.i ? `<button onclick="akisIn(-1)">Yukarı</button>` : ""}${son ? `<button class="ana" onclick="akisTavsanPaylas()">Yolu gönder</button>` : `<button class="ana" onclick="akisIn(1)">Daha derine</button>`}</div>` : ""}</div>`;
}

// ---- merak zinciri: okunanlar ortak köklere göre bağlanır ----
let secili = "";
export function haritaVerisi(l) {
  const d = l.slice(0, 48).map((x, i) => ({ ...x, kok: [...new Set([...S.kokler(x.t), ...S.kokler((x.e || []).filter(t => t.toLowerCase() !== x.k && !/trt|bbc|ntv|euronews|bloomberg|sciencedaily|webrazzi/i.test(t)).join(" "))])], x: 175 + Math.cos(i * 2.4) * (24 + i * 3.1), y: 215 + Math.sin(i * 2.4) * (24 + i * 3.6) }));
  const bag = [];
  d.forEach((a, i) => d.slice(i + 1).forEach((b, j) => { const n = a.kok.filter(k => b.kok.includes(k)).length; if (n) bag.push([i, i + 1 + j, n]); }));
  // Aynı türden komşular ince çizgiyle zincire eklenir, yoksa tek kalan noktalar dağılır.
  const sonTur = {};
  d.forEach((a, i) => { if (sonTur[a.k] != null && !bag.some(b => b[0] === i || b[1] === i)) bag.push([sonTur[a.k], i, 0]); sonTur[a.k] = i; });
  for (let t = 0; t < 140; t++) {
    const s = 1 - t / 140;
    d.forEach((a, i) => { a.vx = (175 - a.x) * 0.012; a.vy = (215 - a.y) * 0.009; d.forEach((b, j) => { if (i !== j) { const dx = a.x - b.x, dy = a.y - b.y, u = dx * dx + dy * dy + 0.1; if (u < 9000) { a.vx += dx / u * 26; a.vy += dy / u * 26; } } }); });
    bag.forEach(([i, j, n]) => { const a = d[i], b = d[j], dx = b.x - a.x, dy = b.y - a.y, u = Math.hypot(dx, dy) || 1, f = (u - 48) * (n ? 0.05 : 0.02); a.vx += dx / u * f; a.vy += dy / u * f; b.vx -= dx / u * f; b.vy -= dy / u * f; });
    d.forEach(a => { a.x = Math.max(16, Math.min(334, a.x + a.vx * s * 2)); a.y = Math.max(16, Math.min(414, a.y + a.vy * s * 2)); });
  }
  // Az nokta ortada küçük kalmasın: çizim alana yayılır.
  const uc = (k) => [Math.min(...d.map(a => a[k])), Math.max(...d.map(a => a[k]))], [x0, x1] = uc("x"), [y0, y1] = uc("y"), o = Math.min(2.2, 310 / (x1 - x0 || 1), 380 / (y1 - y0 || 1));
  d.forEach(a => { a.x = 175 + (a.x - (x0 + x1) / 2) * o; a.y = 215 + (a.y - (y0 + y1) / 2) * o; });
  return { d, bag };
}
export function haritaCiz() {
  const l = S.akisAlan().okunan, { d, bag } = haritaVerisi(l), i = d.findIndex(x => x.id === secili), s = d[i];
  const komsu = s ? bag.filter(b => b[2] && (b[0] === i || b[1] === i)).map(b => d[b[0] === i ? b[1] : b[0]]) : [], turler = [...new Set(d.map(x => x.k))];
  return `<div class="ak-harita">${ust("Merak zinciri")}${d.length < 3 ? `<p class="ak-bos">Birkaç yazı okuyunca burada birbirine bağlanacaklar.</p>` : `<svg viewBox="0 0 350 430" role="img" aria-label="Okuduklarının haritası">${bag.map(([a, b, n]) => `<path d="M${d[a].x.toFixed(1)} ${d[a].y.toFixed(1)}L${d[b].x.toFixed(1)} ${d[b].y.toFixed(1)}" stroke="#26211c" stroke-opacity="${n ? (i === a || i === b ? 0.9 : 0.38) : 0.12}" stroke-width="${n ? 1.2 + Math.min(n, 3) * 0.5 : 1}"/>`).join("")}${d.map((x, n) => `<g onclick="akisDugum('${x.id}')" style="cursor:pointer"><circle cx="${x.x.toFixed(1)}" cy="${x.y.toFixed(1)}" r="15" fill="transparent"/><circle cx="${x.x.toFixed(1)}" cy="${x.y.toFixed(1)}" r="${n === i ? 13 : 8 + Math.min(4, bag.filter(b => b[2] && (b[0] === n || b[1] === n)).length)}" fill="${turRengi(x.k)}"${n === i ? ` stroke="#26211c" stroke-width="3"` : ""}/></g>`).join("")}</svg>
    <p class="ak-lejant">${turler.map(k => `<span><i style="background:${turRengi(k)}"></i>${turAdi(k)}</span>`).join("")}</p>
    ${s ? `<div class="ak-dugum"><h4>${e(s.t)}</h4>${komsu.length ? `<p>Şuna bağlandı: ${komsu.slice(0, 3).map(x => e(x.t)).join("; ")}</p>` : `<p>Henüz kimseye bağlanmadı.</p>`}${api.kart(s.id) ? `<button onclick="openAkisDetail('${s.id}')">Yeniden oku</button>` : ""}</div>` : `<p class="ak-bos">Bir noktaya dokun. Koyu çizgi ortak konu, soluk çizgi aynı tür demek.</p>`}`}</div>`;
}
export function akisDugum(id) { secili = secili === id ? "" : id; api.ciz(); }

// ---- oğlumuza gazete ----
let gz = 0;
export function gazeteCiz() {
  const l = S.gazeteler(), g = l[gz = Math.min(gz, Math.max(0, l.length - 1))];
  if (!g) return `<div class="ak-gazete">${ust("Oğlumuza gazete")}<p class="ak-bos">Her pazar akşamı, o hafta okuduklarından oğlunuz için bir sayfa hazırlanır. En az beş yazı okumuş olman yeterli.</p></div>`;
  const n = g.notlar || {}, b = n[ben()], p = n[partnerProfileId()];
  return `<div class="ak-gazete" id="akKaydir">${ust("Oğlumuza gazete")}<article><small>${new Date(`${g.hafta}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })} haftası, sayı ${l.length - gz}</small><h1>${e(g.manset)}</h1><p class="giris">${e(g.giris)}</p>${g.haberler.map(x => `<h4>${e(x.b)}</h4><p>${e(x.m)}</p>`).join("")}${g.soru ? `<p class="soru">${e(g.soru)}</p>` : ""}${p ? `<p class="not"><b>${e(es())}:</b> ${e(p.m)}</p>` : ""}
    <label>Senin notun<textarea id="akGazeteNot" rows="3" maxlength="400" placeholder="Ona bir cümle bırak">${e(b?.m || "")}</textarea></label><button onclick="akisGazeteNot('${g.id}')">Notu sakla</button></article>
    <div class="ak-cevir">${gz < l.length - 1 ? `<button onclick="akisGazete(1)">← Önceki hafta</button>` : "<span></span>"}${gz ? `<button onclick="akisGazete(-1)">Sonraki hafta →</button>` : ""}</div></div>`;
}
export function akisGazete(n) { gz = Math.max(0, gz + n); api.ciz(); }
export function akisGazeteNot(id) { const m = (el("akGazeteNot")?.value || "").trim(); if (m) { S.gazeteNot(id, m); showToast("Notun gazeteye eklendi."); api.ciz(); } }

export const EKRAN = { dergi: [dergiCiz], deste: [desteCiz, desteKur], sohbet: [sohbetCiz, sohbetKur], tavsan: [tavsanCiz], harita: [haritaCiz], gazete: [gazeteCiz], ...EK_EKRAN };
export function ekranSifirla(ad) { if (ad === "deste") deste = null; if (ad === "sohbet") sohbet = null; if (ad === "gazete") gz = 0; }
// Ana ekrandaki kutunun alt yazısı
export function akisKutuSozu() {
  if (S.devamlar().length) return "Devamı geldi";
  const s = S.sayiOku();
  if (S.acikTahminler().some(t => !t.oy?.[ben()])) return "Tahminin bekleniyor";
  return s?.id === S.sayiKimlik() ? S.sayiAdi(s.id) : "Haberler";
}
