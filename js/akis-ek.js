// Dergi'nin ek bölümleri: evden haberler, muhabirlik, eşin seçtiği kapak, haberi işe çevirme.
// Ortak kayıtlar shared.akisOrtak içindedir (tur: muhabir | kapak); fotoğraflar rooms/{oda}/radar/foto_* belgelerinde durur.
import { state, escapeHtml as e, profileDisplayName, partnerProfileId, todayISO } from "./state.js?v=9.68.0";
import { radarOku, radarYaz } from "./firebase.js?v=9.68.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.68.0";
import { showToast } from "./ui.js?v=9.68.0";
import { olaylariGetir } from "./olaylar.js?v=9.68.0";
import { resimAc, kucult } from "./ev-esya.js?v=9.68.0";
import { fiyatIzle } from "./satin-veri.js?v=9.68.0";
import { ulkeAdi } from "./dunya.js?v=9.68.0";
import { yarimSatir } from "./akis-yarim.js?v=9.68.0";
import * as S from "./akis-sayi.js?v=9.68.0";

let api = {};
export const ekHook = (o) => { api = o; };
const GUN = 86400000;
const ben = () => state.config?.profile || "alperen", esim = () => profileDisplayName(partnerProfileId());
const el = (id) => document.getElementById(id);
const kisa = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const oku = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (x) { console.warn("Akış ekleri:", x); } };
const aiVar = () => Boolean(state.config?.geminiKey);
const anahtarYok = () => { if (aiVar()) return false; showToast("Bunun için Ayarlar'a Gemini anahtarı ekle."); return true; };
const sor = async (parca, n = 1200) => extractJsonObject(await callGemini(Array.isArray(parca) ? parca : [{ text: parca }], true, { maxOutputTokens: n, temperature: 0.7, quick: true }));
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const uzunTarih = (t) => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
const ust = (ad) => `<header class="ak-ust"><button class="ak-geri" onclick="akisGit('dergi')" aria-label="Geri">‹</button><h2>${ad}</h2></header>`;
const bekleSozu = (m) => `<p class="ak-durum">${m}</p>`;

// ---- eşin seçtiği kapak: haftada bir, son seçim geçerlidir ----
const kapakKaydi = (kim) => S.ortak("kapak").find(x => x.kim === kim && x.hafta === S.haftaAdi());
export function akisKapakYap(id) {
  const c = api.kart(id);
  if (!c) return;
  S.ortakYaz([{ id: `kapak-${ben()}-${Date.now()}`, tur: "kapak", kim: ben(), hafta: S.haftaAdi(), kart: { id: c.id, title: kisa(c.title, 120), summary: kisa(c.summary, 340), deep: kisa(c.deep, 1300), image: c.image || "", url: c.url || "", source: c.source || "", category: c.category || "ilginc", isNews: Boolean(c.isNews) } }]);
  showToast(`Bu haftanın kapağı ${esim()} için seçildi.`);
}
export const kapakKarti = (id) => S.ortak("kapak").find(x => x.kart.id === id)?.kart || null;
const kapakCiz = () => { const x = kapakKaydi(partnerProfileId()); return x ? `<button class="ak-eskapak" onclick="akisOku('${x.kart.id}')"><small>${e(esim())} bu haftanın kapağını sana seçti</small><b>${e(x.kart.title)}</b><span>${e(x.kart.summary)}</span></button>` : ""; };

// ---- muhabir sensin ----
const foto = new Map();
let taslak = { foto: "", haber: null, mesgul: false, metin: "" };
async function fotoGetir(id) {
  if (foto.has(id)) return;
  foto.set(id, "");
  const d = await radarOku(`foto_${id}`);
  if (!d?.v) { setTimeout(() => foto.delete(id), 60000); return; }
  foto.set(id, d.v);
  document.querySelectorAll(`[data-ak-foto="${id}"]`).forEach(x => { x.src = d.v; x.hidden = false; });
}
const haberCiz = (h) => {
  if (h.foto) fotoGetir(h.foto);
  return `<article class="ak-evhaber">${h.foto ? `<img data-ak-foto="${h.foto}" alt="" ${foto.get(h.foto) ? `src="${foto.get(h.foto)}"` : "hidden"}>` : ""}<small>Muhabir ${e(profileDisplayName(h.kim))}, ${uzunTarih(h.createdAt)}</small><h4>${e(h.b)}</h4><p>${e(h.m)}</p></article>`;
};
function muhabirCiz() {
  const t = taslak, l = S.ortak("muhabir").slice(0, 12);
  return `<div class="ak-gazete" id="akKaydir">${ust("Muhabir sensin")}
    <p class="ak-acik">Bir fotoğraf ve iki cümle yeter. Haber ${e(esim())} için kapağa çıkar.</p>
    ${t.foto ? `<img class="ak-muhfoto" src="${t.foto}" alt="Seçtiğin fotoğraf">` : ""}
    <label class="ak-dosya">${t.foto ? "Fotoğrafı değiştir" : "Fotoğraf ekle"}<input type="file" accept="image/*" onchange="akisMuhabirFoto(this)"></label>
    <label>Ne oldu?<textarea id="akMuhabir" rows="3" maxlength="400" placeholder="Ra bugün perdeye tırmandı. İnemeyince bana baktı.">${e(t.metin)}</textarea></label>
    ${t.haber ? `<article class="ak-onizle"><h4>${e(t.haber.b)}</h4><p>${e(t.haber.m)}</p></article><div class="ak-ikili"><button class="ak-koyu" onclick="akisMuhabirGonder()">Yayımla</button><button onclick="akisMuhabirYaz()">Yeniden yaz</button></div>` : `<button class="ak-koyu" onclick="akisMuhabirYaz()"${t.mesgul ? " disabled" : ""}>${t.mesgul ? "Yazılıyor" : "Haberi yaz"}</button>`}
    ${l.length ? `<h4>Arşiv</h4>${l.map(haberCiz).join("")}` : ""}</div>`;
}
const metniAl = () => { taslak.metin = kisa(el("akMuhabir")?.value ?? taslak.metin, 400); };
export async function akisMuhabirFoto(g) {
  const d = g.files?.[0];
  if (!d) return;
  metniAl();
  try { taslak.foto = kucult(await resimAc(d), 900, 0.72); } catch { showToast("Bu fotoğraf açılamadı."); }
  api.ciz();
}
export async function akisMuhabirYaz() {
  metniAl();
  if (taslak.metin.length < 8) { showToast("Ne olduğunu bir iki cümleyle yaz."); return; }
  taslak.haber = null;
  // Anahtar yoksa kişinin kendi cümleleri haber olur.
  const [ilk, ...kalan] = taslak.metin.split(/(?<=[.!?])\s+/), kendi = { b: kisa(ilk.replace(/[.]$/, ""), 90), m: kisa(kalan.join(" ") || ilk, 400) };
  if (!aiVar()) { taslak.haber = kendi; api.ciz(); return; }
  taslak.mesgul = true; api.ciz();
  try {
    const r = await sor(`Bir çiftin ev gazetesi için kısa haber yaz. Olay: "${taslak.metin}". Muhabir: ${profileDisplayName()}.
Ciddi bir gazete dilini günlük olaya uygulayarak sıcak bir mizah yap. Yalnız anlatılanı kullan, olay ekleme, kimseyi küçük düşürme.
b: başlık (en çok 9 kelime), m: 2-3 cümle.
SADECE JSON: {"b":"","m":""}`, 500);
    taslak.haber = r?.b && r.m ? { b: kisa(r.b, 100), m: kisa(r.m, 420) } : kendi;
  } catch (x) { taslak.haber = kendi; console.warn("Muhabir:", x); }
  taslak.mesgul = false; api.ciz();
}
export async function akisMuhabirGonder() {
  const t = taslak, id = Date.now();
  if (!t.haber || t.mesgul) return;
  t.mesgul = true;
  if (t.foto && !await radarYaz(`foto_${id}`, { v: t.foto, updatedAt: id })) { t.mesgul = false; showToast("Fotoğraf gönderilemedi, internet gelince yeniden dene."); return; }
  if (t.foto) foto.set(id, t.foto);
  S.ortakYaz([{ id: `muhabir-${id}`, tur: "muhabir", kim: ben(), b: t.haber.b, m: t.haber.m, ...(t.foto ? { foto: id } : {}) }]);
  taslak = { foto: "", haber: null, mesgul: false, metin: "" };
  showToast("Haberin yayımlandı."); api.git("dergi");
}

// ---- Arslan ailesinden haberler: zaman çizgisindeki kayıtlardan, yapay zekaya hiçbir şey gitmeden ----
let olaylar = null, olayTs = 0;
async function olaylariTazele() {
  if (Date.now() - olayTs < 10 * 60000) return;
  olayTs = Date.now();
  olaylar = await olaylariGetir(80);
  if (api.ekran?.() === "dergi") api.ciz();
}
export function evHaberleri(l = olaylar || [], t = Date.now()) {
  const yeni = l.filter(o => t - o.ts < 36 * 3600000), ad = (o) => profileDisplayName(o.by), out = [], sec = (a, x) => a[x % a.length], say = (k) => yeni.filter(o => o.modul === k);
  const sp = say("spor").find(o => o.tip === "antrenman");
  if (sp) out.push([sec([`${ad(sp)} salonda sahneye çıktı`, `Demirler ${ad(sp)} ile yeniden karşılaştı`], sp.ts), `${sp.baslik}: ${sp.ayrinti.replaceAll(" • ", ", ")}.`]);
  const g = say("liste").filter(o => o.tip === "gorev");
  if (g.length) { const kisi = [...new Set(g.map(ad))]; out.push([sec(["Yapılacaklar listesi kan kaybediyor", "Listede çözülme başladı"], g.length), `Son bir buçuk günde ${g.length} iş bitti. Bitiren: ${kisi.join(" ve ")}.`]); }
  const k = say("kitap")[0];
  if (k) out.push([`${ad(k)} bir kitabı daha devirdi`, `"${k.baslik}" okundu rafına kalktı.`]);
  const og = say("beslenme").filter(o => o.tip === "ogun");
  if (og.length) out.push(["Mutfaktan son dakika", `${og.length > 1 ? `${og.length} öğün kayda geçti, sonuncusu` : "Kayda geçen öğün"}: ${og[0].baslik}.`]);
  const d = canli(state.shared.dunya).filter(x => x.tur === "yapildi").sort((a, b) => String(b.tarih).localeCompare(String(a.tarih)))[0];
  if (d && t - new Date(`${d.tarih}T12:00:00`).getTime() < 3 * GUN) out.push([`Evde ${ulkeAdi(d.ulke)} rüzgarı`, `Sofrada ${d.yemek} vardı.`]);
  const gezi = canli(state.shared.trips).filter(x => x.startDate >= todayISO()).sort((a, b) => a.startDate.localeCompare(b.startDate))[0], kalan = gezi ? Math.round((new Date(`${gezi.startDate}T12:00:00`) - new Date(`${todayISO()}T12:00:00`)) / GUN) : 99;
  if (kalan < 31) out.push([kalan ? `Bavullar için geri sayım: ${kalan} gün` : "Aile yola çıkıyor", `Rota: ${gezi.title || gezi.destination}.`]);
  return out.slice(0, 4).map(([b, m]) => ({ b, m: kisa(m, 200) }));
}

// ---- haber iş yapsın: JARVIS en çok üç iş önerir, dokununca olur ----
const isler = {};
export async function isOner(c) {
  if (isler[c.id] || !aiVar()) return;
  isler[c.id] = { bekle: 1 };
  try {
    const r = await sor(`Bugün ${todayISO()}. Aşağıdaki haberden okurun GERÇEKTEN yapabileceği en çok üç iş çıkar. İş yoksa boş liste ver, zorlama.
tur "gorev": bir gün içinde yapılacak iş (metin, tarih). tur "etkinlik": haberde tarihi yazan etkinlik, maç, son başvuru, yayın günü (metin, tarih, varsa saat ve yer). tur "fiyat": haberde geçen, satın alınabilir belirli bir ürün (metin: ürün adı).
Tarih YYYY-MM-DD ve bugünden önce olamaz; haberde yazmayan tarihi uydurma, gorev için uygun gün seç.
SADECE JSON: {"l":[{"tur":"","metin":"","tarih":"","saat":"","yer":""}]}
HABER: ${c.title}. ${kisa(c.deep || c.summary, 1200)}`, 600);
    isler[c.id] = { l: (Array.isArray(r?.l) ? r.l : []).filter(x => kisa(x?.metin, 90) && (x.tur === "fiyat" || (["gorev", "etkinlik"].includes(x.tur) && /^\d{4}-\d\d-\d\d$/.test(x.tarih) && x.tarih >= todayISO()))).slice(0, 3).map(x => ({ tur: x.tur, metin: kisa(x.metin, 90), tarih: x.tarih || "", saat: /^\d\d:\d\d$/.test(x.saat) ? x.saat : "", yer: kisa(x.yer, 60) })) };
  } catch (x) { delete isler[c.id]; console.warn("Haber işi:", x); }
}
const gunYaz = (t) => new Date(`${t}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
export function isOneriCiz(id) {
  const x = isler[id];
  if (!aiVar()) return "";
  if (!x || x.bekle) return `<p class="ak-isoneri">JARVIS bu haberden iş çıkarıyor.</p>`;
  if (!x.l.length) return `<p class="ak-isoneri">Bu haberden çıkan hazır bir iş yok. Aşağıdan kendin aktarabilirsin.</p>`;
  return `<div class="ak-isoneri">${x.l.map((y, i) => `<button${y.oldu ? " disabled" : ""} onclick="akisIsYap('${id}',${i})"><b>${{ gorev: "Göreve ekle", etkinlik: "Takvime ekle", fiyat: "Fiyatını izle" }[y.tur]}${y.oldu ? ", eklendi" : ""}</b>${e(y.metin)}${y.tarih ? `, ${gunYaz(y.tarih)}` : ""}${y.saat ? ` ${y.saat}` : ""}</button>`).join("")}</div>`;
}
export async function akisIsYap(id, i) {
  const y = isler[id]?.l?.[i];
  if (!y || y.oldu) return;
  y.oldu = 1;
  if (y.tur === "fiyat") { fiyatIzle(y.metin); showToast(`"${y.metin}" vitrinde, fiyatını izliyorum.`); }
  else await window.jarvisYaptir(y.tur === "gorev" ? { is: "gorev_ekle", metin: y.metin, tarih: y.tarih, kime: profileDisplayName() } : { is: "etkinlik_ekle", baslik: y.metin, tarih: y.tarih, saat: y.saat, yer: y.yer, tur: "Etkinlik" }, "");
  api.isYenile?.();
}

// ---- Dergi'ye eklenen parçalar ----
export function ekUst() {
  const h = S.ortak("muhabir").find(x => x.kim !== ben() && Date.now() - x.createdAt < 2 * GUN);
  return `${yarimSatir()}${kapakCiz()}${h ? haberCiz(h) : ""}`;
}
export function ekOrta() {
  olaylariTazele().catch(x => console.warn("Ev haberleri:", x));
  const l = evHaberleri();
  return l.length ? `<section class="ak-ev"><h5>Arslan ailesinden</h5>${l.map(x => `<h4>${e(x.b)}</h4><p>${e(x.m)}</p>`).join("")}</section>` : "";
}
export const ekKapilar = () => `<button onclick="akisGit('muhabir')"><b>Muhabir sensin</b><span>Evden haber geç</span></button>`;
export const EK_EKRAN = { muhabir: [muhabirCiz] };
