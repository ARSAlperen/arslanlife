// Karar ver: tek büyük çark, üç soru. Parmakla çevrilir; hangi dilimin geleceği çevrilmeden önce eşit olasılıkla seçilir.
// shared.karar: { id, tur: "yap"|"yiyelim", e, ad } kişinin kendi dilimi; { id: "gizle-…", gizle: ad } bir daha çıkmasın istenen.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.90.0";
import { pushSharedToCloud } from "./firebase.js?v=9.90.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.90.0";
import { showToast } from "./ui.js?v=9.90.0";
import { konuMu } from "./suzgec.js?v=9.90.0";
import { eseBildir } from "./jarvis-beyin.js?v=9.90.0";
import { aksamBosMu } from "./randevu.js?v=9.90.0";
import { planOnerileri } from "./ikimiz.js?v=9.90.0";
import { dunyaHafta } from "./dunya.js?v=9.90.0";

let ciz = () => {};
export function kararKancasi(cb) { ciz = cb; }

const YAP = [["🍮", "Yeni bir tatlı ya da kahve tarifi deneyin"], ["🎮", "PS5'te iki kişilik bir bölüm oynayın"], ["🚶", "Telefonsuz yarım saat yürüyün"], ["📷", "Eski bir tatilin en iyi on karesini seçin"], ["🎧", "Birbirinize üçer şarkı dinletin"], ["🗺️", "Sıradaki gezi için yarım saat rota bakın"], ["🎞️", "Tek bölümlük bir belgesel izleyin"], ["☕", "Hiç gitmediğiniz bir kahveciye yürüyün"], ["🧘", "On beş dakika birlikte esneyin, sonra çay"], ["🧹", "En dağınık köşeyi müzikle toplayın"], ["🌃", "Kısa bir gece sürüşü, sonra manzara"], ["🃏", "Bir kutu ya da kart oyunu açın"]];
const YE = [["🍕", "Pizza"], ["🍣", "Suşi"], ["🍔", "Burger"], ["🥙", "Döner ya da kebap"], ["🐟", "Balık"], ["🍝", "Evde makarna"], ["🍳", "Omlet ve salata"], ["🥘", "Tencere yemeği"], ["🌮", "Taco"], ["🍜", "Noodle"]];
const ISLER = ["Hesabı öder", "Kahve alır", "Tatlı ısmarlar", "Bulaşığı alır", "Filmi seçer", "Çöpü atar"];
const RENK = ["#2563eb", "#be185d", "#d97706", "#0d9488", "#7c3aed", "#ea580c"];
const SORU = { yap: "Ne yapalım?", yiyelim: "Ne yiyelim?", kim: "Kim yapsın?" };

let mod = "yap", is = ISLER[0], dilim = {}, aci = 0, donuyor = false, sonuc = null, duzen = false, mesgul = false, ses = null;
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const kayit = () => canli(state.shared.karar);
const gizli = (ad) => kayit().some(x => x.gizle === ad);
const kisiler = () => (state.shared.billWheelPeople || ["Alperen", "Zeynep"]).filter(p => p && !gizli(`kisi:${p}`));
const karistir = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function yazKaydi(yeni) { state.shared.karar = [...(state.shared.karar || []).filter(x => x?.id !== yeni.id), { ...yeni, updatedAt: Date.now() }]; saveLocal(); pushSharedToCloud(); }

function havuz(tur) {
  const kendi = karistir(kayit().filter(x => x.tur === tur).map(x => ({ e: x.e || "⭐", ad: x.ad, id: x.id })));
  if (tur === "yap") {
    const eski = (state.shared.customActivities || []).map(ad => ({ e: "⭐", ad }));
    return [kendi.concat(karistir(eski)), planOnerileri().map(p => ({ e: p.film ? "🎬" : p.yer ? "📍" : "💞", ad: p.ad })), karistir(YAP).map(([e, ad]) => ({ e, ad }))];
  }
  const defter = karistir(canli(state.shared.tarifler)).map(t => ({ e: "📖", ad: t.ad, not: "Tarif defterinizden" }));
  const yer = karistir(canli(state.places).filter(p => p.status === "wishlist")).map(p => ({ e: "📍", ad: p.name, yer: p.name, not: "Gitmek istediğiniz yer" }));
  return [kendi, yer, defter, dunyaHafta().filter(x => !x.bitti).map(x => ({ e: "🌍", ad: x.yemek, not: `${x.ulke}, bu haftanın dünya sofrası` })), karistir(YE).map(([e, ad]) => ({ e, ad }))];
}
// Altı dilim: her kaynaktan sırayla birer tane, böylece ne yalnız kendi fikirleri ne yalnız hazırlar gelir.
function kur(tur) {
  const l = havuz(tur).map(k => k.filter(x => x.ad && !gizli(x.ad) && !konuMu(x.ad))), out = [];
  for (let n = 0; out.length < 6 && l.some(k => k.length); n++) { const x = l[n % l.length].shift(); if (x && !out.some(y => y.ad === x.ad)) out.push(x); }
  return karistir(out);
}
function dilimler() {
  if (mod !== "kim") return (dilim[mod] ||= kur(mod));
  const k = kisiler();
  return k.length < 2 ? [] : Array.from({ length: k.length * Math.ceil(6 / k.length) }, (_, i) => ({ ad: k[i % k.length], e: k[i % k.length].slice(0, 1).toLocaleUpperCase("tr-TR"), r: RENK[(i % k.length) % 6] }));
}

export function kararMod(m) { if (donuyor || !SORU[m]) return; mod = m; sonuc = null; duzen = false; aci = 0; ciz(); }
export function kararIs(x) { if (donuyor) return; is = x; sonuc = null; ciz(); }
export function kararDuzen() { duzen = !duzen; ciz(); }
export function kararYenile() { if (donuyor) return; delete dilim[mod]; sonuc = null; aci = 0; ciz(); }
export function kararEkle() {
  const ad = (document.getElementById("kararInput")?.value || "").trim().slice(0, 60);
  if (!ad) return;
  if (mod === "kim") {
    if (!state.shared.billWheelPeople?.includes(ad)) (state.shared.billWheelPeople ||= ["Alperen", "Zeynep"]).push(ad);
    yazKaydi({ id: `gizle-kisi:${ad}`, gizle: "", deleted: true });
  } else {
    const m = ad.match(/^(\p{Extended_Pictographic}\S*)\s+(.+)$/u), id = `k-${Date.now()}`, x = { e: m ? m[1] : "⭐", ad: m ? m[2] : ad };
    yazKaydi({ id, tur: mod, ...x });
    dilim[mod] = [{ id, ...x }, ...dilimler()].slice(0, 8);
  }
  sonuc = null; aci = 0; ciz();
}
export function kararCikar(i) {
  const x = mod === "kim" ? { ad: kisiler()[i] } : dilimler()[i];
  if (!x || donuyor) return;
  if (mod === "kim" && kisiler().length < 3) { showToast("Çark için en az iki kişi gerekli."); return; }
  const id = x.id || `gizle-${mod === "kim" ? "kisi:" : ""}${x.ad}`, eski = kayit().find(k => k.id === id), tur = mod;
  yazKaydi(x.id ? { ...eski, deleted: true } : { id, gizle: `${mod === "kim" ? "kisi:" : ""}${x.ad}` });
  if (mod !== "kim") { const l = dilimler(); l.splice(i, 1); const yeni = kur(mod).find(y => !l.some(z => z.ad === y.ad)); if (yeni && l.length < 6) l.push(yeni); }
  sonuc = null; aci = 0; ciz();
  showToast(`"${x.ad}" bir daha çıkmayacak.`, { undoLabel: "Geri Al", onUndo: () => { yazKaydi(x.id ? { ...eski, deleted: false } : { id, gizle: "", deleted: true }); delete dilim[tur]; ciz(); } });
}
export async function kararFikir() {
  if (mesgul || donuyor) return;
  if (!state.config?.geminiKey) { kararYenile(); return; }
  mesgul = true; ciz();
  const tur = mod, saat = new Date().getHours();
  try {
    const r = extractJsonObject(await callGemini([{ text: `Ankara'da yaşayan bir çift ${saat < 12 ? "sabah" : saat < 18 ? "öğleden sonra" : "akşam"} ${tur === "yap" ? "ne yapacağına" : "ne yiyeceğine"} karar veremiyor. Birbirinden çok farklı 6 ${tur === "yap" ? "ucuz, 30-90 dakikalık etkinlik" : "yemek"} öner. Her biri en çok 6 kelime. Şunlar olmasın: ${dilimler().map(x => x.ad).join(", ")}. Yalnız JSON: {"l":[{"e":"tek emoji","ad":"..."}]}` }], true));
    const l = (Array.isArray(r?.l) ? r.l : []).filter(x => x?.ad && !konuMu(x.ad)).slice(0, 6).map(x => ({ e: String(x.e || "✨").slice(0, 8), ad: String(x.ad).slice(0, 60) }));
    if (l.length < 4) throw new Error("az");
    dilim[tur] = l; sonuc = null; aci = 0;
  } catch { showToast("Yeni fikir gelmedi, hazır fikirleri karıştırdım."); delete dilim[tur]; }
  mesgul = false; ciz();
}

function tik() {
  navigator.vibrate?.(6);
  const ok = document.getElementById("kararOk");
  if (ok) { ok.style.transform = "translateX(-50%) rotate(-14deg)"; setTimeout(() => { ok.style.transform = ""; }, 60); }
  if (!ses) return;
  const o = ses.createOscillator(), g = ses.createGain(), t = ses.currentTime;
  o.frequency.value = 1100; g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
  o.connect(g).connect(ses.destination); o.start(t); o.stop(t + 0.04);
}
const koy = () => { const g = document.getElementById("kararCark"); if (g) g.style.transform = `rotate(${aci}deg)`; };
const ustteki = (n) => ((Math.round(-aci / (360 / n)) % n) + n) % n;
export function kararCevir(yon = 1, hiz = 1) {
  const l = dilimler(), n = l.length;
  if (donuyor || mesgul || n < 2) return;
  try { ses ||= new (window.AudioContext || window.webkitAudioContext)(); ses.resume(); } catch { ses = null; }
  donuyor = true; sonuc = null; duzen = false;
  const kutu = document.getElementById("kararSonuc");
  if (kutu) kutu.innerHTML = "";
  const adim = 360 / n, i = Math.floor(Math.random() * n), tur = 3 + Math.min(4, Math.round(hiz * 2)), bas = aci;
  let hedef = -i * adim + (Math.random() - 0.5) * adim * 0.76;
  while ((hedef - bas) * yon < tur * 360) hedef += 360 * yon;
  while ((hedef - bas) * yon >= (tur + 1) * 360) hedef -= 360 * yon;
  const sure = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 2600 + tur * 350, t0 = performance.now();
  let son = ustteki(n);
  const kare = (t) => {
    const x = Math.min(1, (t - t0) / sure);
    aci = bas + (hedef - bas) * (1 - (1 - x) ** 4);
    koy();
    const u = ustteki(n);
    if (u !== son) { son = u; tik(); }
    if (x < 1) { requestAnimationFrame(kare); return; }
    aci = ((hedef % 360) + 360) % 360; donuyor = false; sonuc = l[i];
    navigator.vibrate?.([12, 50, 18]);
    ciz();
  };
  requestAnimationFrame(kare);
}
// Parmak çarkı doğrudan döndürür; bırakınca hızına göre dönmeye devam eder.
export function kararBagla() {
  const el = document.getElementById("kararKutu");
  if (!el) return;
  let p = null;
  const yer = (e) => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
  const fark = (a, b) => ((a - b + 540) % 360) - 180;
  el.onpointerdown = (e) => { if (!donuyor) { p = { a: yer(e), t: e.timeStamp, hiz: 0, yol: 0 }; el.setPointerCapture?.(e.pointerId); } };
  el.onpointermove = (e) => {
    if (!p) return;
    const a = yer(e), d = fark(a, p.a), dt = Math.max(1, e.timeStamp - p.t);
    aci += d; koy();
    p = { a, t: e.timeStamp, hiz: p.hiz * 0.6 + d / dt * 0.4, yol: p.yol + Math.abs(d) };
  };
  el.onpointerup = (e) => {
    const x = p; p = null;
    if (!x) return;
    if (x.yol < 5 || e.timeStamp - x.t > 120) { if (x.yol < 5) kararCevir(); return; }
    if (Math.abs(x.hiz) > 0.08) kararCevir(Math.sign(x.hiz), Math.abs(x.hiz));
  };
  el.onpointercancel = () => { p = null; };
}

export async function kararTamam() {
  const x = sonuc;
  if (!x) return;
  if (mod === "kim") {
    const es = profileDisplayName(partnerProfileId()), gitti = await eseBildir("🎡 Çark karar verdi", `${x.ad}: ${is.toLocaleLowerCase("tr-TR")}.`, { git: "ikimiz" });
    showToast(gitti ? `${es} haber aldı.` : `Haber gitmedi: ${es} telefonunda bildirimi açmamış ya da internet yok.`, { type: gitti ? "success" : "error", duration: 4500 });
    return;
  }
  const simdi = new Date(), sa = simdi.getHours(), g = new Date(simdi);
  if (sa >= 23) g.setDate(g.getDate() + 1);
  const gun = sa >= 23 ? `${g.getFullYear()}-${String(g.getMonth() + 1).padStart(2, "0")}-${String(g.getDate()).padStart(2, "0")}` : todayISO(), id = Date.now();
  if (!aksamBosMu(gun)) return;
  const e = { id, updatedAt: id, title: x.ad, date: gun, time: sa >= 20 && sa < 23 ? `${sa + 1}:00` : "20:00", venue: x.yer || "", cat: mod === "yiyelim" ? "Restoran" : "Randevu", note: x.not || "", ikimiz: true };
  (state.shared.events ||= []).unshift(e);
  saveLocal(); pushSharedToCloud();
  eseBildir("🎡 Çark karar verdi", `${profileDisplayName()}: ${x.ad}`, { git: "takvim" });
  sonuc = null; ciz();
  showToast(`${sa >= 23 ? "Yarın" : "Bugün"} ${e.time} için ajandaya yazdım.`, { type: "success", undoLabel: "Geri Al", onUndo: () => { Object.assign(e, { deleted: true, updatedAt: Date.now() }); saveLocal(); pushSharedToCloud(); } });
}

export function kararHtml() {
  const l = dilimler(), n = l.length, adim = 2 * Math.PI / n, nokta = (a, r) => `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`;
  const cark = n < 2 ? `<div class="muted" style="padding:40px 0;text-align:center;">Çark için en az iki dilim gerekli.</div>` : `<div class="kr-kutu" id="kararKutu" role="button" aria-label="Çarkı çevir" data-kaymaz><div class="kr-ok" id="kararOk"></div><svg viewBox="-150 -150 300 300"><g id="kararCark" style="transform:rotate(${aci}deg)">${l.map((x, i) => `<path d="M0 0L${nokta((i - 0.5) * adim, 146)}A146 146 0 0 1 ${nokta((i + 0.5) * adim, 146)}z" fill="${x.r || RENK[(n % 6 === 1 && i === n - 1) ? 2 : i % 6]}" stroke="#0b0f19" stroke-width="2"/><text transform="rotate(${(i * 360 / n).toFixed(1)}) translate(0 -88)" text-anchor="middle" font-size="${n > 7 ? 28 : 34}" font-weight="800" fill="#fff">${escapeHtml(x.e)}</text>`).join("")}</g><circle r="32" fill="#fff"/><text y="6" text-anchor="middle" font-size="15" font-weight="800" fill="#151a28">Çevir</text></svg></div>`;
  return `<div class="kr-soru">${Object.entries(SORU).map(([k, ad]) => `<button class="${k === mod ? "sec" : ""}" onclick="kararMod('${k}')">${ad}</button>`).join("")}</div>
    ${mod === "kim" ? `<div class="chip-row" style="margin:0 0 4px;">${ISLER.map(x => `<div class="chip ${x === is ? "active" : ""}" onclick="kararIs('${x}')">${x}</div>`).join("")}</div>` : ""}
    ${cark}
    <div id="kararSonuc">${sonuc ? `<div class="ik-plan kr-sonuc"><small>${mod === "kim" ? escapeHtml(is) : "Çarkın kararı"}</small><b>${mod === "kim" ? "" : `${escapeHtml(sonuc.e)} `}${escapeHtml(sonuc.ad)}</b>${sonuc.not ? `<p>${escapeHtml(sonuc.not)}</p>` : ""}<div><button class="dolu" onclick="kararTamam()">${mod === "kim" ? "Eşine haber ver" : "Tamam, yapıyoruz"}</button><button onclick="kararCevir()">Bir daha</button></div></div>` : ""}</div>
    <div class="card ik-liste">
      <div class="ik-satir" onclick="kararDuzen()"><span>✏️</span><div><b>Dilimleri değiştir</b><small>${mod === "kim" ? escapeHtml(kisiler().join(", ")) : `${n} fikir, ikinize göre`}</small></div><i>${duzen ? "⌄" : "›"}</i></div>
      ${duzen ? `<div class="kr-duzen">${(mod === "kim" ? kisiler().map(ad => ({ ad, e: "👤" })) : l).map((x, i) => `<div><span>${escapeHtml(x.e)}</span><p>${escapeHtml(x.ad)}</p><button aria-label="Çıkar" onclick="kararCikar(${i})">✕</button></div>`).join("")}
        <div class="row" style="gap:6px;"><input id="kararInput" maxlength="60" placeholder="${mod === "kim" ? "Kişi ekle" : "Kendi fikrini ekle"}" style="margin:0;flex:1;" onkeydown="if(event.key==='Enter')kararEkle()" /><button class="btn btn-sm btn-cyan" onclick="kararEkle()">Ekle</button></div>
        ${mod === "kim" ? "" : `<div class="row" style="gap:6px;margin-top:8px;"><button class="btn btn-sm btn-ghost" style="flex:1;" onclick="kararYenile()">Karıştır</button><button class="btn btn-sm btn-ghost" style="flex:1;" ${mesgul ? "disabled" : ""} onclick="kararFikir()">${mesgul ? "Düşünüyorum…" : "✨ Yeni fikirler"}</button></div>`}</div>` : ""}
      <div class="ik-satir" onclick="setCarkSubTab('turnuva')"><span>🏆</span><div><b>Eleme turnuvası</b><small>Film ya da mekân, ikişer ikişer eleyin</small></div><i>›</i></div>
      <div class="ik-satir" onclick="setCarkSubTab('hesap')"><span>🧾</span><div><b>Hesabı böl</b><small>Bahşiş dahil kişi başı tutar</small></div><i>›</i></div>
      <div class="ik-satir" onclick="setCarkSubTab('matris')"><span>⚖️</span><div><b>Ağırlıklı karar matrisi</b><small>Kriter ağırlıklarıyla net kazananı hesapla</small></div><i>›</i></div>
    </div>`;
}
