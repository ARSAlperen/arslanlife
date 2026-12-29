// Uygulamanın tepesindeki zil. Kırmızı sayı ana ekrandaki simgenin sayısıdır (js/simge.js, bugün kalan işler); mavi nokta görülmemiş bildirimdir.
// Dokununca ikisi tek listede açılır. Gelenler sunucudan okunur (bildirim/worker.js "gelen"): iPhone bildirimi bu koda uğratmadan gösterir.
import { state, todayISO, escapeHtml } from "./state.js?v=9.48.10";
import { sunucu, pushAcik } from "./bildirim.js?v=9.48.10";
import { kalanIs } from "./simge.js?v=9.48.10";
import { getPendingTasks } from "./liste.js?v=9.48.10";
import { benimMi, isSatiri, kkPanelAdi, kkPanelKapat, ortakPanelCiz } from "./anaekran.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";

const DEPO = "arslanlife_gelen", ben = () => state.config?.profile || "alperen";
const oku = () => { try { const d = JSON.parse(localStorage.getItem(DEPO)); return d?.kisi === ben() ? d : {}; } catch { return {}; } };
const yaz = (o) => { try { localStorage.setItem(DEPO, JSON.stringify({ ...oku(), ...o, kisi: ben() })); } catch {} };
const liste = () => (oku().l || []).filter(x => !konuMu(`${x.baslik} ${x.metin}`));
export const gorulenGelen = () => oku().gorulen || 0;
const yeniler = () => { const g = oku().gorulen || 0; return liste().filter(x => x.id > g).length; };

let git = () => {}, sonuc = "", taban = 0; // taban: panel açılırken görülmüş son kayıt; açık kaldıkça yeniler işaretli durur
export function zilCiz() {
  const z = document.getElementById("tepeZil"), b = document.getElementById("tepeZilSayi");
  if (!z || !b) return;
  const n = kalanIs(), y = yeniler(), imza = `${n}|${y}`;
  if (z.dataset.imza === imza) return;
  z.dataset.imza = imza;
  b.textContent = n > 99 ? "99+" : n;
  b.classList.toggle("hidden", !n);
  z.classList.toggle("yeni", y > 0);
  z.setAttribute("aria-label", ["Bildirimler", n ? `bugün ${n} iş` : "", y ? `${y} yeni bildirim` : ""].filter(Boolean).join(", "));
}

let suruyor = false;
async function tazele() {
  if (suruyor || !pushAcik()) return;
  suruyor = true;
  const kisi = ben(), r = await sunucu({ is: "gelen", kisi });
  suruyor = false;
  sonuc = Array.isArray(r?.l) ? "" : "olmadi";
  if (!sonuc && kisi === ben()) {
    // İlk okumada üç günlük geçmiş "yeni" sayılmaz.
    const ilk = oku().gorulen == null ? { gorulen: r.l[0]?.id || 0 } : {};
    yaz({ l: r.l, ...ilk });
  }
  if (kkPanelAdi() === "gelen") ortakPanelCiz();
  zilCiz();
}

const saat = (ts) => new Date(ts).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
const gunBasi = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };
const gunAdi = (ts) => { const f = Math.round((gunBasi(Date.now()) - gunBasi(ts)) / 86400000); return f <= 0 ? "Bugün gelenler" : f === 1 ? "Dün gelenler" : new Date(ts).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" }); };
// Başlığın başındaki resim satırın simgesi olur.
const parcala = (s) => { const m = String(s || "").match(/^(\p{Extended_Pictographic}[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]*)\s*(.*)$/su); return m ? [m[1], m[2]] : ["🔔", String(s || "")]; };
function satir(x) {
  const [ikon, ad] = parcala(x.baslik);
  return `<div class="kk-is gl ${x.id > taban ? "yeni" : ""}" role="button" onclick="gelenAc(${Number(x.id)})"><span class="kk-ik">${ikon}</span><div><b>${escapeHtml(ad || x.metin)}</b>${ad && x.metin ? `<small>${escapeHtml(x.metin)}</small>` : ""}</div><em>${saat(x.ts)}</em></div>`;
}
function gelenHtml() {
  if (!pushAcik()) return `<div class="kk-alt">Gelen bildirimler</div><div class="kk-tamam">Bu telefonda bildirimler kapalı.</div><button class="kk-d dolu tam" onclick="bildirimPush().then(kkCiz)">Bu telefonda aç</button>`;
  const l = liste();
  if (!l.length) return `<div class="kk-alt">Gelen bildirimler</div><p class="gl-bos">${sonuc ? "Gelenler şu an okunamadı, biraz sonra yeniden bak." : "Son üç günde gelen bildirim yok."}</p>`;
  let gun = "";
  return l.map(x => { const g = gunAdi(x.ts), bas = g === gun ? "" : `<div class="kk-alt">${g}</div>`; gun = g; return bas + satir(x); }).join("");
}
panelEkle("gelen", () => {
  const acik = getPendingTasks().filter(benimMi), isler = acik.filter(t => t.date === todayISO()), geciken = acik.filter(t => t.isOverdue).length, son = liste()[0]?.id || 0;
  if (!document.getElementById("glPanel")) { taban = oku().gorulen ?? son; setTimeout(tazele, 0); }
  if (son > (oku().gorulen || 0)) yaz({ gorulen: son });
  zilCiz();
  return { ad: "🔔 Bildirimler", ic: `<div id="glPanel">${isler.length ? `<div class="kk-alt">Bugün kalan işlerin (simgedeki ${isler.length})</div>${isler.map(t => isSatiri(t)).join("")}` : `<div class="kk-tamam">Bugün kalan işin yok.</div>`}${geciken ? `<div class="kk-tamam">⏳ ${geciken} gecikmiş işin de duruyor.</div>` : ""}${gelenHtml()}</div>` };
}, { ortak: true });

export function gelenAc(id) {
  const x = liste().find(y => y.id === id);
  kkPanelKapat();
  if (x) git(`${window.location.origin}${window.location.pathname}${x.git || ""}`);
}
export function gelenKur(ac) {
  git = ac;
  zilCiz();
  setTimeout(tazele, 2500);
  setInterval(() => { if (!document.hidden) zilCiz(); }, 15000);
  setInterval(() => { if (!document.hidden) tazele(); }, 90000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { zilCiz(); tazele(); } });
}
