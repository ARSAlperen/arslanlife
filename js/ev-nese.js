// Evin küçük ortak oyunları: çatıdan inen sepet, bacadaki yemek kokusu, birlikte iyi geceler ve buzdolabı kapısındaki ortak resim.
// shared.evNese [{ id, updatedAt, … }]; kimlikler sabittir, yenisi eskisinin üstüne yazılır, kayıt büyümez:
//   sepet-<profil> { an, tur: "soz"|"sarki"|"foto", soz, sarki }, sepetAcik-<profil> { an }, duman { an, ad },
//   gece-<profil> { gece }, kapiresim-<hafta % 8>-<profil> { hafta, v }; kedi oyunları js/kedi-oyun.js içindedir.
// Sepetteki fotoğraf rooms/{oda}/radar/sepet_<profil> { v, an } belgesindedir.
import { state, saveLocal, escapeHtml, todayISO, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { pushSharedToCloud, radarOku, radarYaz } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";
import { eseHaber } from "./notify.js?v=9.48.10";
import { gunNo } from "./gizem-bulmaca.js?v=9.48.10";
import { resimAc, kucult } from "./ev-esya.js?v=9.48.10";
import { TUVAL, RENK, cizgiSvg, guvenliResim, tuval, kalemHtml } from "./oyunlar.js?v=9.48.10";

export const ben = () => state.config.profile || "alperen", esId = () => partnerProfileId(), es = () => profileDisplayName(esId());
const liste = () => (Array.isArray(state.shared.evNese) ? state.shared.evNese : []);
export const neseOku = (id) => liste().find(x => x && x.id === id && !x.deleted) || null;
export function neseYaz(id, v) {
  state.shared.evNese = [...liste().filter(x => x?.id !== id), { ...v, id, updatedAt: Date.now() }];
  saveLocal();
  pushSharedToCloud(true);
}
const el = (id) => document.getElementById(id);
const SAAT = 3600000;

// ---- asansör sepeti: ip iki eve de iner, koyduğun ötekinin sepetinde görünür ----
const acikAn = (kim) => Number(neseOku(`sepetAcik-${kim}`)?.an) || 0;
const kayit = (kim) => { const x = neseOku(`sepet-${kim}`); return x && !konuMu(`${x.soz || ""} ${x.sarki?.title || ""}`) ? x : null; };
export function sepetDurumu() {
  const g = kayit(esId()), b = kayit(ben());
  return g && g.an > acikAn(ben()) ? "geldi" : b && b.an > acikAn(esId()) ? "gitti" : "bos";
}
const SEPET = `<path d="M-13 0Q0 -24 13 0" fill="none" stroke="#7a4a1e" stroke-width="2"/><path d="M-14 0H14L10 17H-10Z" fill="#c98d4d"/><path d="M-13 5H13M-12 10H12M-6 0L-5 17M0 0V17M6 0L5 17" stroke="#8a5426" stroke-width="1.1"/><path d="M-15.5 0H15.5" stroke="#8a5426" stroke-width="3" stroke-linecap="round"/>`;
const SEPET_IC = `<path d="M-9 -1Q-8 -9 0 -8Q9 -10 9 -1Z" fill="#fff7e6"/><path d="M0 -1C-6 -6 -4 -11 0 -8C4 -11 6 -6 0 -1Z" fill="#f43f5e"/>`;
// Evin sağ saçağından sarkan sepet. geldi: aşağıda ve dolu, gitti: yukarı çekilmiş ve dolu, bos: ortada bekler.
export function sepetCiz() {
  const d = sepetDurumu(), y = { geldi: 290, gitti: 204, bos: 224 }[d], ad = { geldi: "Sepette sana bir şey var", gitti: "Sepetin yukarıda bekliyor", bos: "Sepet boş" }[d];
  return `<g role="button" aria-label="${ad}" onclick="event.stopPropagation();kkPanel('sepet')"><circle cx="372" cy="176" r="4.5" fill="#64748b"/><circle cx="372" cy="176" r="1.6" fill="#e2e8f0"/><g class="yu-sepet"><path d="M372 176V${y - 12}" stroke="#e8d3ae" stroke-width="1.6"/><g class="yu-yer" transform="translate(372 ${y})">${d === "bos" ? "" : SEPET_IC}${SEPET}${d === "geldi" ? `<g class="yu-parla" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"><path d="M-16 -10l-4 -4M0 -20v-6M16 -10l3 -4"/></g>` : ""}</g></g><rect x="352" y="174" width="38" height="${y - 150}" fill="transparent"/></g>`;
}
const buyukSepet = (dolu) => `<svg class="ns-sepet" viewBox="-60 -70 120 100" aria-hidden="true"><path d="M0 -70V-32" stroke="#e8d3ae" stroke-width="2.5"/><g class="yu-yer" transform="scale(2.6) translate(0 -4)">${dolu ? SEPET_IC : ""}${SEPET}</g></svg>`;
let kip = "soz", sarkilar = [], araniyor = false, yollaniyor = false, ses = null, calan = "", foto = null;
const sesSus = () => { ses?.pause(); ses = null; calan = ""; };
const icerik = (x) => (x.tur === "sarki" && x.sarki ? `<div class="ns-kart"><span>🎵</span><b>${escapeHtml(x.sarki.title)}</b><small>${escapeHtml(x.sarki.artist || "")}</small>${/^https:\/\//.test(x.sarki.previewUrl || "") ? `<button class="kk-d dolu" onclick="sepetCal()">${calan ? "Durdur" : "▶︎ Dinle"}</button>` : ""}</div>`
  : x.tur === "foto" ? (foto?.an === x.an ? (foto.v ? `<img class="ns-foto" src="${foto.v}" alt="Sepetteki fotoğraf" />` : `<div class="ns-kart"><small>Fotoğraf şu an gelmedi, birazdan yeniden aç.</small></div>`) : `<div class="ns-kart"><small>Fotoğraf iniyor…</small></div>`)
  : `<div class="ns-kart kelime"><b class="bd-el">${escapeHtml(x.soz || "")}</b></div>`);
const zaman = (an) => { const d = new Date(an), b = d.toLocaleDateString("sv-SE") === todayISO(); return `${b ? "bugün" : d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} ${d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}`; };
panelEkle("sepet", () => {
  const d = sepetDurumu(), g = kayit(esId()), b = kayit(ben()), e = escapeHtml(es());
  const ust = d === "geldi" ? `<div class="ns-orta">${buyukSepet(1)}<p class="eh-soz">${e} sepeti indirdi. İçinde ${{ sarki: "bir şarkı", foto: "bir fotoğraf" }[g.tur] || "tek kelime"} var.</p><button class="kk-d dolu tam" onclick="sepetAc()">🧺 Sepeti aç</button></div>`
    : g ? `<div class="kk-alt">${e} göndermişti, ${zaman(g.an)}</div>${icerik(g)}` : `<div class="ns-orta">${buyukSepet(0)}</div>`;
  const koy = { soz: `<div class="kk-ekle"><input id="sepetSoz" maxlength="24" placeholder="Tek kelime" autocomplete="off" enterkeyhint="send" onkeydown="if(event.key==='Enter')sepetSozKoy()" /><button class="kk-d dolu" onclick="sepetSozKoy()">İndir</button></div>`,
    sarki: `<div class="kk-ekle"><input id="sepetSarki" placeholder="Şarkı ve sanatçı" enterkeyhint="search" onkeydown="if(event.key==='Enter')sepetSarkiAra()" /><button class="kk-d dolu" onclick="sepetSarkiAra()">${araniyor ? "Arıyor" : "Bul"}</button></div>${sarkilar.map((t, i) => `<div class="kk-is"><div><b>${escapeHtml(t.title)}</b><small>${escapeHtml(t.artist)}</small></div><button class="kk-d" onclick="sepetSarkiKoy(${i})">İndir</button></div>`).join("")}`,
    foto: `<label class="kk-d dolu tam cf-ekle">${yollaniyor ? "Sepete konuyor…" : "📷 Fotoğraf seç"}<input type="file" accept="image/*" hidden onchange="sepetFotoKoy(this)" /></label>` }[kip];
  return { ad: "🧺 Asansör sepeti", ic: `${ust}
    <div class="kk-alt">${d === "gitti" ? `Sepetin yukarıda, ${e} daha açmadı. Yenisini koyarsan eskisinin yerine geçer.` : b ? `${e} son gönderdiğini açtı. Yenisini koy:` : `Sepete bir şey koy, ${e} evinde görsün:`}</div>
    <div class="ns-sec">${[["soz", "✏️ Kelime"], ["sarki", "🎵 Şarkı"], ["foto", "📷 Fotoğraf"]].map(([k, ad]) => `<button class="kk-d ${kip === k ? "dolu" : ""}" aria-pressed="${kip === k}" onclick="sepetKip('${k}')">${ad}</button>`).join("")}</div>${koy}` };
});
const ciz = () => window.kkPanel("sepet");
export function sepetKip(k) { kip = k; ciz(); }
export async function sepetAc() {
  const g = kayit(esId());
  if (!g) return;
  neseYaz(`sepetAcik-${ben()}`, { an: g.an });
  ciz();
  window.kkCiz();
  fotoGetir();
}
async function fotoGetir() {
  const g = kayit(esId());
  if (g?.tur !== "foto" || (foto?.an === g.an && foto.v)) return;
  const r = await radarOku(`sepet_${esId()}`);
  foto = { an: g.an, v: r?.an === g.an && /^data:image\/jpeg;base64,/.test(r.v || "") ? r.v : "" };
  if (el("sepetSoz") || el("sepetSarki") || document.querySelector(".ns-sec")) ciz();
}
function koy(x) {
  neseYaz(`sepet-${ben()}`, { an: Date.now(), ...x });
  eseHaber("🧺 Çatıdan sepet indi", `${profileDisplayName()} sepete bir şey koydu. Bak bakalım ne var.`, { git: "panel&ad=sepet" });
  showToast(`🧺 Sepet ${es()} için indi.`, { type: "success" });
  sarkilar = [];
  ciz();
  window.kkCiz();
}
export function sepetSozKoy() {
  const i = el("sepetSoz"), soz = (i?.value || "").trim().split(/\s+/)[0]?.slice(0, 24);
  if (!soz) { i?.focus(); return; }
  i.value = "";
  koy({ tur: "soz", soz });
}
export async function sepetSarkiAra() {
  const q = el("sepetSarki")?.value.trim();
  if (!q || araniyor) return;
  araniyor = true;
  ciz();
  const r = await window.itunesGetir(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=tr&media=music&entity=song&limit=5`).catch(() => null);
  sarkilar = (r?.results || []).filter(x => x.trackName).map(x => ({ title: String(x.trackName).slice(0, 120), artist: String(x.artistName || "").slice(0, 120), previewUrl: x.previewUrl || "" })).slice(0, 5);
  araniyor = false;
  if (!sarkilar.length) showToast(r ? "Bu adla şarkı bulamadım." : "Şarkı araması şu an cevap vermiyor.");
  ciz();
}
export function sepetSarkiKoy(i) { if (!sarkilar[i]) return; const g = el("sepetSarki"); if (g) g.value = ""; koy({ tur: "sarki", sarki: sarkilar[i] }); }
export async function sepetFotoKoy(girdi) {
  const dosya = girdi.files?.[0];
  if (!dosya || yollaniyor) return;
  yollaniyor = true;
  ciz();
  try {
    const an = Date.now(), v = kucult(await resimAc(dosya), 1000, 0.74);
    if (!await radarYaz(`sepet_${ben()}`, { v, an })) { showToast("Fotoğraf buluta çıkmadı, internet gelince yeniden dene.", { type: "error" }); return; }
    koy({ tur: "foto", an });
  } catch (e) { console.warn("Sepet fotoğrafı:", e?.message); showToast("Bu fotoğraf açılamadı.", { type: "error" }); } finally { yollaniyor = false; ciz(); }
}
export function sepetCal() {
  const t = kayit(esId())?.sarki;
  if (calan) { sesSus(); ciz(); return; }
  if (!t?.previewUrl) return;
  ses = new Audio(t.previewUrl);
  calan = t.previewUrl;
  ses.onended = () => { sesSus(); if (document.querySelector(".ns-sec")) ciz(); };
  ses.play().then(ciz, () => { sesSus(); showToast("Şarkı açılamadı."); });
}

// ---- koku bulutu: tarif açılınca iki saat boyunca bacadan o yemeğin rengi tüter ----
const KOKU = [[/menemen|domates|salça|biber|çiğ köfte|kısır|lahmacun|pizza|şakşuka|shakshu/i, "#ef4444"], [/kahve|çikolata|kakao|brownie|sufle|tiramisu/i, "#7a4a2c"], [/mercimek|havuç|kabak|balkabağı|zerdeçal|köri|curry/i, "#fb923c"], [/ıspanak|brokoli|pesto|yaprak|enginar|bezelye|salata|zeytinyağlı|semizotu|fasulye/i, "#4ade80"], [/pancar|çilek|kiraz|vişne|ahududu/i, "#ec4899"], [/patlıcan|karnıyarık|imam|üzüm|erik|musakka/i, "#a855f7"], [/balık|somon|hamsi|levrek|karides|deniz/i, "#38bdf8"], [/makarna|peynir|yumurta|omlet|patates|muz|limon|böre[kğ]|mantı|mısır/i, "#fde047"], [/et\b|köfte|kebap|kavurma|tavuk|bonfile|güveç|döner|burger/i, "#b45309"], [/ekme[kğ]|kek|kurabiye|poğaça|simit|pide/i, "#e0a458"]];
export function kokuSal(ad) {
  const d = neseOku("duman"), temiz = String(ad || "").trim().slice(0, 60);
  if (!temiz || konuMu(temiz) || (d?.ad === temiz && Date.now() - d.an < SAAT / 2)) return;
  neseYaz("duman", { an: Date.now(), ad: temiz, kim: ben() });
  window.kkCiz?.();
}
export function kokuVar() {
  const d = neseOku("duman");
  if (!d?.ad || konuMu(d.ad) || Date.now() - d.an > 2 * SAAT) return null;
  const kucuk = d.ad.toLocaleLowerCase("tr-TR");
  return { ad: d.ad, kim: d.kim, renk: KOKU.find(([r]) => r.test(kucuk))?.[1] || "#f5d0a9" };
}
export function kokuSor() { const k = kokuVar(); if (k) showToast(`👃 Bacadan ${k.ad} kokusu geliyor. ${k.kim === ben() ? "Senin tarifin." : `${es()} pişiriyor olabilir.`}`, { duration: 4000 }); }

// ---- uykudaki ev: ikiniz de iyi geceler deyince ışıklar birlikte söner, sabah altıda ev uyanır ----
const geceAdi = () => new Date(Date.now() - 10 * SAAT).toLocaleDateString("sv-SE");
const geceMi = () => { const s = new Date().getHours(); return s >= 20 || s < 6; };
export const iyiGecelerMi = (s) => /^\s*(jarvis[,\s]+)?(iyi geceler|ben (artık )?yatıyorum|ben uyuyorum)/.test(String(s || "").toLocaleLowerCase("tr-TR"));
export function geceDe() {
  if (!geceMi() || uykudaMi(ben())) return;
  neseYaz(`gece-${ben()}`, { gece: geceAdi() });
  window.kkCiz?.();
}
export const uykudaMi = (kim) => geceMi() && neseOku(`gece-${kim}`)?.gece === geceAdi();
export const isiklarKapali = () => uykudaMi(ben()) && uykudaMi(esId());
const SONEN = "arslanlife_sonen";
let sonenBitis = 0;
// Işıklar bu telefonda gecede bir kez, göz önünde söner.
export function simdiSoner() {
  if (!isiklarKapali()) return false;
  try { if (localStorage.getItem(SONEN) !== geceAdi()) { localStorage.setItem(SONEN, geceAdi()); sonenBitis = Date.now() + 5000; } } catch {}
  return Date.now() < sonenBitis;
}

// ---- boş kapı ödülü: haftanın ortak resmi. Herkes kendi çizgilerini yazar, kapıda üst üste durur. ----
export const haftaNo = (iso = todayISO()) => Math.floor((gunNo(iso) + 3) / 7);
const cizgi = (h, kim) => { const x = neseOku(`kapiresim-${h % 8}-${kim}`); return x?.hafta === h ? guvenliResim(x.v) : []; };
const ikisi = (h) => [...cizgi(h, "alperen"), ...cizgi(h, "zeynep")];
export function kapiResmi() {
  const h = haftaNo(), n = [h, h - 1, h - 2, h - 3].find(x => ikisi(x).length);
  return n ? tuval(cizgiSvg(ikisi(n)), `aria-label="Kapıdaki resminiz"`) : "";
}
let taslak = null, kalem = 1;
const cizgilerim = () => { const h = haftaNo(); if (taslak?.h !== h) taslak = { h, l: cizgi(h, ben()) }; return taslak.l; };
TUVAL.ksTuval = { panel: "kapiresim", dolu: () => cizgilerim().join(" ").length >= 2600, renk: () => kalem, bitti: (v) => { cizgilerim().push(v); } };
panelEkle("kapiresim", () => {
  const l = cizgilerim(), o = cizgi(haftaNo(), esId());
  return { ad: "🖍️ Kapı resmi", ic: `<p class="eh-soz">Bu haftanın resmini ikiniz çizersiniz. Günün bütün notları bitince kapıda bu çıkar.</p>${tuval(`<g opacity=".8">${cizgiSvg(o)}</g>${cizgiSvg(l)}`, 'id="ksTuval"')}${kalemHtml(kalem, "kapiKalem", "kapiGeri")}
    <button class="kk-d dolu tam" onclick="kapiResimYaz()">Kapıya as</button><small class="muted">${o.length ? `${escapeHtml(es())} bu hafta çizdi, sen üstüne ekle.` : `${escapeHtml(es())} bu hafta daha çizmedi.`}</small>` };
}, { ortak: true });
export function kapiKalem(i) { kalem = i; window.kkPanel("kapiresim"); }
export function kapiGeri(hepsi) { const l = cizgilerim(); if (hepsi) l.length = 0; else l.pop(); window.kkPanel("kapiresim"); }
export function kapiResimYaz() {
  const h = haftaNo(), v = cizgilerim().join(" "), ilk = !cizgi(h, ben()).length;
  if (!v && ilk) { showToast("Önce bir çizgi çek."); return; }
  neseYaz(`kapiresim-${h % 8}-${ben()}`, { hafta: h, v });
  if (v && ilk) eseHaber("🖍️ Kapı resmine çizgi eklendi", `${profileDisplayName()} bu haftanın resmine başladı. Sen de ekle.`, { git: "panel&ad=kapiresim" });
  window.kkPanelKapat();
  window.kkCiz();
  showToast("🖍️ Kaydedildi. Bütün notlar bitince kapıda görünecek.", { type: "success" });
}
