// Paylaşılan YouTube videoları: sunucunun izleyip çıkardığı kartlar (bildirim/video.js) state.akis.videom içinde durur, burada saklanır ve listelenir.
import { state, saveLocal, escapeHtml as e } from "./state.js?v=9.48.10";
import { pushPersonalToCloud } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { akisAlan } from "./akis-sayi.js?v=9.48.10";
import { konuOgren } from "./akis-ilgi.js?v=9.48.10";
import { kartKonuMu } from "./suzgec.js?v=9.48.10";
import { sureYaz } from "./akis-cubuk.js?v=9.48.10";

const EN_COK = 12;
export const videolarim = () => { const a = akisAlan(); if (!Array.isArray(a.videom)) a.videom = []; return a.videom; };
let ciz = () => {};
export const videoHook = (f) => { ciz = f; };
const kaydet = () => { saveLocal(); pushPersonalToCloud(); ciz(); };

export const videoLinki = (s) => /^\s*https?:\/\/(?:(?:www|m|music)\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?|shorts\/|live\/))\S+\s*$/i.test(String(s || ""));
// Sunucudan gelen kart. Paylaşmak güçlü bir ilgi işaretidir, konusu öğrenilir.
export function videoKabul(kart) {
  if (!/^news-yt-[\w-]{11}$/.test(kart?.id || "") || !kart.title) return;
  if (kartKonuMu(kart)) { showToast("Paylaştığın videonun konusu Akış'ın dışında kalıyor."); return; }
  const l = videolarim(), yeni = !l.some(x => x.id === kart.id);
  akisAlan().videom = [kart, ...l.filter(x => x.id !== kart.id)].slice(0, EN_COK);
  if (yeni) konuOgren(kart, 1.5);
  kaydet();
}
export function videoSil(id) { akisAlan().videom = videolarim().filter(x => x.id !== id); kaydet(); }

// ---- izlemeye değer mi ----
const KARAR = { tamami: "Tamamını izlemeye değer", bolum: "Bir bölümü yeter", ozet: "Özeti yeter" };
const dakika = (sn) => { const d = Math.max(1, Math.round(sn / 60)); return d < 60 ? `${d} dakika` : `${Math.floor(d / 60)} saat${d % 60 ? ` ${d % 60} dakika` : ""}`; };
const sozu = (i) => [KARAR[i.karar], i.sure ? dakika(i.sure) : ""].filter(Boolean).join(", ");
export function kararHtml(c) {
  const i = c.izle;
  if (!c.kisaVideo?.uzun || !i || !(KARAR[i.karar] || i.sure)) return "";
  const bolum = i.karar === "bolum" && i.an > 0;
  return `${c.bozar ? '<p class="ai-bag">Devamı hikâyeyi ele veriyor.</p>' : ""}<div class="ai-karar k-${KARAR[i.karar] ? i.karar : "yok"}"><b>${e(sozu(i))}</b>${i.neden ? `<span>${e(i.neden)}</span>` : ""}${i.kesik && i.sure >= i.kesik - 60 ? "<span>Çok uzun olduğu için ilk 90 dakikasını izledim.</span>" : ""}<div data-akis-no-dbl="1">${bolum ? `<button onclick="event.stopPropagation();akisIzle('${c.id}',${Math.floor(i.an)})">${sureYaz(i.an)} bölümünü izle</button>` : ""}<button onclick="event.stopPropagation();akisIzle('${c.id}')">Tamamını izle</button></div></div>`;
}

// ---- sayfa: link ver, sürenler, izlenenler, paylaş menüsü ----
export function videoCiz({ acik, suren, mesgul }) {
  const l = videolarim();
  return `<div class="ak-ortu koyu" onclick="if(event.target===this)akisPano('')"><div class="ak-sayfa"><h3>Videoyu izlemeden öğren</h3>
    <p class="ai-aciklama">YouTube bağlantısını ver, videoyu ben izleyeyim: sonucu, dakikalarıyla odak noktalarını ve izlemeye değip değmeyeceğini yazarım.</p>
    ${acik ? `<form class="ai-ekle" onsubmit="event.preventDefault();akisVideoGonder()"><input id="akVideoYeni" type="url" inputmode="url" placeholder="https://youtu.be/…" aria-label="YouTube bağlantısı" /><button${mesgul ? " disabled" : ""}>${mesgul ? "Gidiyor" : "İzle"}</button></form>`
    : `<div class="ak-kutu"><b>Önce JARVIS'in kapısı</b><p>Videoyu, uygulama kapalıyken de çalışan sunucun izler. Kapıyı bir kez açman yeterli.</p><button onclick="kkPanel('jarviskapi')">Telefonda JARVIS'i aç</button></div>`}
    ${suren.map(x => `<div class="ai-istek"><div><b>${e(x.ad || "YouTube videosu")}</b><span>İzliyorum, bitince bildirim gelir.</span></div></div>`).join("")}
    ${l.length ? `<h4>İzlettiklerin</h4>${l.map(c => `<div class="ai-istek"><div role="button" tabindex="0" onclick="akisVideoAc('${c.id}')"><b>${e(c.title)}</b><span>${e([c.source, sozu(c.izle || {})].filter(Boolean).join(", "))}</span></div><button onclick="akisVideoSil('${c.id}')" aria-label="Kaldır">✕</button></div>`).join("")}<p class="ai-aciklama">Son ${EN_COK} video burada durur. Sakladıkların hep kalır.</p>` : ""}
    <h4>YouTube'dan doğrudan gönder</h4><p class="ai-aciklama">Satın alma için kurduğun <b>ArslanLife'a ekle</b> kestirmesi videoyu da tanır: YouTube'da <b>Share</b>, <b>More</b>, <b>ArslanLife'a ekle</b>. Kurmadıysan bir kez:</p>
    <ol class="ai-adim"><li><b>Shortcuts</b> uygulamasında <b>+</b> de, adını <b>ArslanLife'a ekle</b> koy.</li><li>Alttaki <b>ⓘ</b> düğmesinden <b>Show in Share Sheet</b> aç.</li><li><b>Text</b> ekle, içine <b>Shortcut Input</b> koy.</li><li><b>Get Contents of URL</b> ekle, aşağıdaki adresi yapıştır. Oka dokun: <b>Method</b> POST, <b>Request Body</b> File, <b>File</b> alanına <b>Text</b>.</li></ol>
    <div class="ak-cipler"><button${acik ? "" : " disabled"} onclick="kapiKopyala('/al')">Adresi kopyala</button></div></div></div>`;
}
