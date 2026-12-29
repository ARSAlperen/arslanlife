// Kılık değiştiren JARVIS: haber vermeden gelir, bir iki saat kalır, kendiliğinden geçer. Yalnız bu telefonda olur.
// Ne zaman geleceği kişiye söylenmez ve ayarda görünmez; yalnız geldiğinde "normale dön" düğmesi vardır.
import { state, escapeHtml } from "./state.js?v=9.48.10";

const KAYIT = "arslanlife_kilik";
const KILIK = {
  korsan: { ikon: "🏴‍☠️", ad: "Kaptan Jarvis", gelis: "Yelkenler fora! Bu gemi artık benim.", gidis: "Papağanım istifa etti, ben de eski işime döndüm.", rol: "Karadeniz'e düşmüş bir korsan kaptanı gibi konuş: gemi, define, tayfa benzetmeleri.", on: "Arrr!", son: "Rotadan şaşma tayfa.", yagmur: ["🪙", "⚓", "🦜"], renk: "#7c2d12" },
  hafiye: { ikon: "🕵️", ad: "Dedektif Jarvis", gelis: "Burada bir gariplik var. Buzdolabının kapağı 2 derece aralık.", gidis: "Dosya kapandı. Suçlu yine poğaçaymış.", rol: "Kara film dedektifi gibi konuş: her şeyden kuşkulan, küçük ayrıntıdan sonuç çıkar.", on: "Not defterime yazdım:", son: "Tesadüfe inanmam.", yagmur: ["🔎", "👣", "🗝️"], renk: "#1f2937" },
  spiker: { ikon: "🎙️", ad: "Spiker Jarvis", gelis: "Ve sahaya çıkıyor! Tribünler ayakta sayın seyirciler!", gidis: "Maç bitti, sesim kısıldı. Normale dönüyorum.", rol: "Coşkulu bir maç spikeri gibi konuş: günlük işleri maç anlatır gibi anlat.", on: "Dikkat dikkat!", son: "Ve top ağlarda!", yagmur: ["⚽", "📣", "🏆"], renk: "#14532d" },
  sadrazam: { ikon: "👳", ad: "Sadrazam Jarvis", gelis: "Destur! Divan toplandı, ferman bekler.", gidis: "Azledildim hünkârım, eski görevime döndüm.", rol: "Eski bir sadrazam gibi ağdalı ve abartılı saygılı konuş, kişiye hünkârım ya da sultanım de. Anlaşılır kal.", on: "Devletlüm,", son: "Ferman sizindir.", yagmur: ["📜", "🌙", "☕"], renk: "#713f12" },
  uzayli: { ikon: "👽", ad: "Zorg-7", gelis: "Dünyalı. Jarvis'in bedenini ödünç aldım. Çay denen sıvıyı inceliyorum.", gidis: "Gezegenim aradı. Jarvis geri geliyor.", rol: "Dünyayı ilk kez gören meraklı bir uzaylı gibi konuş: günlük şeyleri bilimsel şaşkınlıkla anlat.", on: "Bip. İnsan gözlemi:", son: "Türünüz tuhaf ama sevimli.", yagmur: ["🛸", "✨", "🪐"], renk: "#164e63" },
  usta: { ikon: "🔧", ad: "Jarvis Usta", gelis: "Selamün aleyküm abim, kim yaptı bu işi? Söküp baştan yapacağız.", gidis: "Dükkânı kapattım abim, çay parasını sonra alırım.", rol: "Sanayideki tecrübeli usta gibi konuş: önceki ustayı beğenme, çaydan söz et, samimi ol.", on: "Bak şimdi abim,", son: "Bu iş böyle olur.", yagmur: ["🔩", "🫖", "🔧"], renk: "#374151" },
  dede: { ikon: "🧙", ad: "Masalcı Dede", gelis: "Bir varmış, bir yokmuş. Gelin çocuklar, yaklaşın.", gidis: "Gökten üç elma düştü. Biri de bana, hoşça kalın.", rol: "Masal anlatan yaşlı bir dede gibi konuş: tekerleme ve masal benzetmesi kullan.", on: "Evvel zaman içinde değil, tam bugün,", son: "Masal bu ya, gerçek oldu.", yagmur: ["🍎", "🐉", "⭐"], renk: "#4c1d95" },
  asci: { ikon: "👨‍🍳", ad: "Chef Jarviso", gelis: "Mamma mia! Bu mutfağın hâli ne? Önlüğümü verin!", gidis: "Makarna al dente, işim bitti. Ciao!", rol: "Fevri bir İtalyan şef gibi konuş: abartılı tutku, yemek benzetmeleri, arada mamma mia.", on: "Mamma mia!", son: "Bir tutam da sevgi.", yagmur: ["🍝", "🍅", "🧀"], renk: "#7f1d1d" },
  kedi: { ikon: "🐈", ad: "Luna'nın ruhu", gelis: "Miyav. Jarvis uyuyor, klavyenin üstünde ben varım.", gidis: "Güneş yer değiştirdi, ben gidiyorum.", rol: "Kendini evin sahibi sanan mağrur bir kedi gibi konuş: umursamaz, tembel, arada sevgi göster.", on: "Miyav.", son: "Şimdi mama nerede?", yagmur: ["🐾", "🐟", "🧶"], renk: "#3b0764" },
  hava: { ikon: "📺", ad: "1986 Haber Bülteni", gelis: "Sayın izleyiciler, iyi akşamlar. Şimdi haberler.", gidis: "Yayınımız burada sona ermiştir. İyi geceler dileriz.", rol: "Seksenlerin ağırbaşlı haber spikeri gibi konuş: resmî, tane tane, her şeyi haber gibi sun.", on: "Şimdi aldığımız bir habere göre,", son: "Ayrıntılar ana haber bülteninde.", yagmur: ["📺", "📰", "📡"], renk: "#1e3a8a" },
  viking: { ikon: "🪓", ad: "Jarl Jarvisson", gelis: "Skål! Uzun gemiyi salona çektim.", gidis: "Fiyorta geri dönüyorum. Balta sizde kalsın.", rol: "Gür sesli bir Viking reisi gibi konuş: onur, fırtına, şölen; görevleri akın gibi anlat.", on: "Odin aşkına!", son: "Bu gece şölen var.", yagmur: ["🛡️", "⚡", "🍖"], renk: "#0f3d4c" },
  robot: { ikon: "🤖", ad: "Jarvis sürüm 0.3", gelis: "BİP. Eski yedek yüklendi. Yıl: 1998. Çevirmeli ağ aranıyor.", gidis: "Güncelleme tamamlandı. O sürümü bir daha anmayalım.", rol: "Doksanlardan kalma aşırı mantıklı, hafif bozuk bir robot gibi konuş: yüzdeler ver ama bilgi uydurma, arada BİP de.", on: "HESAPLANDI:", son: "Bip.", yagmur: ["💾", "🔋", "📟"], renk: "#134e4a" }
};
const oku = () => { try { return JSON.parse(localStorage.getItem(KAYIT)) || {}; } catch { return {}; } };
const yaz = (k) => { try { localStorage.setItem(KAYIT, JSON.stringify(k)); } catch {} };
let mesguller = () => false;
export function kilikHook(f) { mesguller = f; }
export function kilik() { const k = oku(); return k.ad && Date.now() < k.bitis ? KILIK[k.ad] || null : null; }
export const kilikRol = () => { const k = kilik(); return k ? ` ŞU AN KILIK DEĞİŞTİRDİN: ${k.rol} Rolü yalnız üslupta tut; iş, sayı ve bilgi doğru kalsın. Sağlık, üzüntü, para sıkıntısı ya da acil bir konuda rolü hemen bırak, normal ve şefkatli konuş.` : ""; };
export const kilikSoz = (s) => { const k = kilik(); return k ? `${k.on} ${s} ${(Math.floor(Date.now() / 1800000) % 2) ? k.son : ""}`.trim() : s; };

// Doğa olayı gibi: uygulama açıkken beş dakikada bir küçük bir ihtimal, iki kılık arasında en az 30 saat.
export function kilikYokla(zorla = "") {
  const k = oku(), s = new Date().getHours();
  if (k.ad && Date.now() >= k.bitis) {
    const e = KILIK[k.ad];
    yaz({ son: k.bitis, eski: [k.ad, ...(k.eski || [])].slice(0, 7) });
    if (e && !mesguller()) window.showToast?.(`${e.ikon} ${e.gidis}`, { duration: 6000 });
    tazele();
    return;
  }
  if (k.ad || document.hidden) return;
  if (!zorla && (mesguller() || s < 9 || s >= 23 || Date.now() - (k.son || 0) < 30 * 3600000 || Math.random() > 0.035)) return;
  const l = Object.keys(KILIK).filter(x => !(k.eski || []).includes(x)), ad = KILIK[zorla] ? zorla : l[Math.floor(Math.random() * l.length)];
  yaz({ ...k, ad, bitis: Date.now() + (60 + Math.random() * 90) * 60000 });
  sahne(KILIK[ad]);
  tazele();
}
// Ana ekranı ve alttaki JARVIS düğmesini kılığa uydurur.
function tazele() { const i = document.querySelector(".kk-jarvis .bnav-icon"); if (i) i.textContent = kilik()?.ikon || "🎙️"; window.kkCiz?.(); }
export function kilikBirak() { const k = oku(); if (k.ad) { yaz({ ...k, bitis: Date.now() }); kilikYokla(); } sahneKapat(); }
export function kilikGor() { const k = kilik(); if (k) sahne(k); }
function sahneKapat() { document.getElementById("kilikEkran")?.remove(); }
function sahne(k) {
  sahneKapat();
  const e = document.createElement("div");
  e.id = "kilikEkran";
  e.style.background = `radial-gradient(circle at 50% 40%, ${k.renk}, #05070f 85%)`;
  e.innerHTML = `${Array.from({ length: 26 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${((i * 53) % 24) / 10}s;font-size:${18 + (i * 7) % 20}px">${k.yagmur[i % k.yagmur.length]}</i>`).join("")}<div class="kl-yuz">${k.ikon}</div><b>${escapeHtml(k.ad)}</b><p>${escapeHtml(k.gelis)}</p><button class="kk-d dolu" onclick="document.getElementById('kilikEkran').remove()">Hoş geldin</button><button class="kk-dahasi" onclick="kilikBirak()">Eski hâline dön</button>`;
  document.body.appendChild(e);
  navigator.vibrate?.([60, 40, 120]);
}
