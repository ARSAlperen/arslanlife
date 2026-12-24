// Kişiyi daha derinden tanıma: şarkıların özellikleri (vokal, çalgı, yapı, his, dil) ve kaydırmalı hızlı tadım.
// Zevk puanları dj.js, şarkı havuzu dinle.js içindedir.
import { state, saveLocal, escapeHtml } from "./state.js?v=8.79.0";
import { pushPersonalToCloud } from "./firebase.js?v=8.79.0";
import { zevk, zevkIsaret } from "./dj.js?v=8.79.0";
import { havuzDoldur, havuzYeni, havuzDurumu, duyulduYaz, calBaslat, grupOku, GRUPLAR } from "./dinle.js?v=8.79.0";
import { renderMuzik, sarkiAnahtar, playTrackPreview, stopPlaylistPreview, calmaDurumu } from "./muzik.js?v=8.79.0";

// ================= ŞARKI ÖZELLİKLERİ =================
// Etiketler sabit bir sözlükten gelir ki şarkılar birbiriyle karşılaştırılabilsin. Şarkıda t.oz dizisi olarak durur.
const OZ = {
  Ses: ["kadın vokal", "erkek vokal", "koro", "sert vokal", "yumuşak vokal", "boğaz şarkısı", "rap", "sözsüz"],
  Çalgı: ["güçlü davul", "elektro gitar", "akustik gitar", "piyano", "yaylı", "synth", "derin bas", "üflemeli", "halk çalgısı"],
  Yapı: ["yavaş açılıp patlayan", "ilk saniyeden vuran", "sabit akış", "akılda kalan nakarat", "tekrarlı ve hipnotik"],
  His: ["güçlü", "epik", "karanlık", "neşeli", "hüzünlü", "romantik", "huzurlu", "nostaljik", "asi"],
  Dil: ["Türkçe", "İngilizce", "İskandinav dili", "başka dil"]
};
const kucuk = (s) => String(s || "").trim().toLocaleLowerCase("tr-TR");
const OZ_AD = new Map(Object.values(OZ).flat().map(x => [kucuk(x), x]));
export const ozOku = (v) => [...new Set((Array.isArray(v) ? v : []).map(x => OZ_AD.get(kucuk(x))).filter(Boolean))].slice(0, 8);
export const OZ_ISTEM = `oz: şarkıyı en iyi anlatan 4-7 etiket, yalnız şu sözlükten: ${Object.values(OZ).flat().join(", ")}.`;

// music.tadim.l: { t, a, g, o, s: 1 sevdi | 0 sevmedi, x: sürprizdi, ts, c: listede çalındı }
const tadimKayit = () => (Array.isArray(state.music.tadim?.l) ? state.music.tadim.l : []);
const tadimYaz = (l) => { state.music.tadim = { ...(state.music.tadim || {}), l: l.slice(0, 400) }; };
const kayitAnahtar = (x) => sarkiAnahtar({ title: x.t, artist: x.a });

// Tadımda sola kaydırılan şarkı hiçbir listeye giremez; sonradan favorilenirse engel kalkar.
let red = { l: null, n: -1, k: new Set() };
export function tadimRed(track) {
  const l = state.music.tadim?.l, n = state.music.favorites?.length || 0;
  if (!l?.length) return false;
  if (red.l !== l || red.n !== n) {
    const fav = new Set(state.music.favorites.map(sarkiAnahtar));
    red = { l, n, k: new Set(l.filter(x => !x.s).map(kayitAnahtar).filter(k => !fav.has(k))) };
  }
  return red.k.size > 0 && red.k.has(sarkiAnahtar(track));
}

// Sürpriz ve tadımdan tutan türler yeni kapıdır; tutmayanlar sürprizlerde bir daha denenmez.
export function surprizYonu() {
  const acik = state.music.favorites.filter(t => t.surpriz).slice(0, 8).map(t => `${t.genre || "?"} (${t.artist})`);
  const kapali = [...new Set(tadimKayit().filter(x => x.x && !x.s && x.g).map(x => x.g))].slice(0, 12);
  return { acik, kapali };
}

const oran = (l, k) => (l.length ? l.filter(x => x.o.includes(k)).length / l.length : 0);
export function ozellikProfili() {
  const m = state.music, var_ = new Set();
  const al = (t, o) => { const k = sarkiAnahtar(t); if (!o?.length || var_.has(k)) return null; var_.add(k); return { o, t }; };
  const sevilen = m.favorites.map(t => al(t, t.oz)).filter(Boolean);
  const sevilmeyen = m.disliked.map(t => al(t, t.oz)).filter(Boolean);
  tadimKayit().forEach(x => { const r = al({ title: x.t, artist: x.a, genre: x.g }, x.o); if (r) (x.s ? sevilen : sevilmeyen).push(r); });
  const el = zevk().ozellik || {}, karsit = sevilmeyen.length >= 5, puan = [];
  OZ_AD.forEach(k => {
    const a = oran(sevilen, k), b = oran(sevilmeyen, k), nA = Math.round(a * sevilen.length), nB = Math.round(b * sevilmeyen.length);
    // Geçtikleri azken fark ölçülemez, yalnız ne sıklıkta sevdiğine bakılır.
    const p = karsit ? a - b : a - 0.2;
    if (nA >= 3 && a >= 0.15 && p >= 0.08) puan.push({ k, p, yon: 1 });
    else if (karsit && nB >= 3 && p <= -0.12) puan.push({ k, p, yon: -1 });
  });
  // Kişinin elle verdiği cevap hesaplananın yerine geçer (0 = fark etmez).
  const son = [...puan.filter(x => el[x.k] === undefined), ...Object.entries(el).filter(([, v]) => v).map(([k, v]) => ({ k, p: v, yon: v, elle: true }))];
  const sev = son.filter(x => x.yon > 0).sort((x, y) => y.p - x.p), gec = son.filter(x => x.yon < 0).sort((x, y) => x.p - y.p);
  // Türe özgü tercih: genelde değil, yalnız o türde öne çıkan özellik.
  const turde = Object.keys(GRUPLAR).filter(g => g !== "Diğer").map(g => {
    const l = sevilen.filter(x => grupOku(x.t) === g);
    if (l.length < 5 || l.length > sevilen.length * 0.8) return null;
    const r = sevilmeyen.filter(x => grupOku(x.t) === g);
    const oz = [...OZ_AD.values()].filter(k => el[k] === undefined).map(k => [k, oran(l, k), oran(sevilen, k)]).filter(([k, a, b]) => a >= 0.4 && a - b >= 0.15 && a - oran(r, k) >= 0.15).sort((x, y) => (y[1] - y[2]) - (x[1] - x[2])).slice(0, 3).map(x => x[0]);
    return oz.length ? { g, oz } : null;
  }).filter(Boolean);
  const bpm = m.favorites.map(t => t.bpm).filter(Boolean).sort((a, b) => a - b), on = {};
  m.favorites.forEach(t => { if (t.yil) { const d = Math.floor(t.yil / 10) * 10; on[d] = (on[d] || 0) + 1; } });
  const donem = Object.entries(on).sort((a, b) => b[1] - a[1]).filter(([, n]) => n >= 3).slice(0, 2).map(([d]) => `${d}'${["70", "80", "00", "20"].includes(d.slice(2)) ? "ler" : "lar"}`);
  return { n: sevilen.length, red: sevilmeyen.length, sev: sev.slice(0, 8), gec: gec.slice(0, 6), turde, donem, tempo: bpm.length >= 5 ? [bpm[Math.floor(bpm.length * 0.25)], bpm[Math.floor(bpm.length * 0.75)]] : null };
}
export function ozIstemi() {
  const p = ozellikProfili(), ad = (l) => l.map(x => x.k).join(", ");
  return [
    p.sev.length ? `Sevdiği şarkıların ortak özellikleri: ${ad(p.sev)}.` : "",
    p.gec.length ? `Dinleyip geçtiği özellikler, uzak dur: ${ad(p.gec)}.` : "",
    p.turde.length ? `Türe göre (genel kuralın önüne geçer): ${p.turde.map(x => `${x.g} içinde ${x.oz.join(", ")}`).join("; ")}.` : ""
  ].filter(Boolean).join("\n");
}

let duzelt = false;
export function ozDuzeltAc() { duzelt = !duzelt; renderMuzik(); }
// Dokundukça: kendiliğinden → seviyorum → sevmiyorum → fark etmez → kendiliğinden
export function ozDuzelt(k) {
  const ad = OZ_AD.get(kucuk(k)), z = zevk(), o = { ...(z.ozellik || {}) };
  if (!ad) return;
  if (o[ad] === undefined) o[ad] = 1;
  else if (o[ad] === 1) o[ad] = -1;
  else if (o[ad] === -1) o[ad] = 0;
  else delete o[ad];
  z.ozellik = o;
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
}
export const ozSatir = (t) => (t.oz?.length ? `🧬 ${[t.bpm ? `~${t.bpm} BPM` : "", t.yil || "", ...t.oz].filter(Boolean).join(" • ")}` : "");
export function ozellikHtml() {
  const p = ozellikProfili(), el = zevk().ozellik || {};
  const cip = (l, r) => l.map(x => `<span class="chip" style="cursor:default;border-color:${r};">${escapeHtml(x.k)}${x.elle ? " 📌" : ""}</span>`).join("");
  const isaret = { 1: "💚", "-1": "🚫", 0: "➖" };
  return `<div style="border-top:1px solid rgba(255,255,255,0.08);margin:4px 0 10px;padding-top:10px;">
    <div class="row" style="margin-bottom:6px;"><div style="font-weight:700;font-size:13px;">🧬 Neyi neden seviyorsun</div>
      <button class="btn btn-xs btn-ghost" onclick="ozDuzeltAc()">${duzelt ? "Bitti" : "✏️ Düzelt"}</button></div>
    ${p.sev.length ? `<div class="chip-wrap" style="margin-bottom:6px;">${cip(p.sev, "rgba(74,222,128,0.5)")}</div>` : `<div class="muted" style="font-size:12px;margin-bottom:6px;">Şarkılarını tanıdıkça burası dolacak. Hızlı tadım en çabuk yoldur.</div>`}
    ${p.gec.length ? `<div class="muted" style="font-size:11.5px;margin-bottom:4px;">Geçtiklerin</div><div class="chip-wrap" style="margin-bottom:6px;">${cip(p.gec, "rgba(244,63,94,0.5)")}</div>` : ""}
    ${p.turde.map(x => `<div style="font-size:12px;margin-bottom:3px;">${GRUPLAR[x.g]} ${escapeHtml(x.g)} deyince: ${escapeHtml(x.oz.join(", "))}</div>`).join("")}
    ${p.tempo || p.donem.length ? `<div class="muted" style="font-size:11.5px;margin-top:4px;">${[p.tempo ? `Tempon çoğunlukla ${p.tempo[0]}-${p.tempo[1]} BPM` : "", p.donem.length ? `en çok ${p.donem.join(" ve ")}` : ""].filter(Boolean).join(", ")}</div>` : ""}
    ${p.n ? `<div class="muted" style="font-size:11px;margin-top:4px;">${p.n} sevdiğin${p.red ? ` ve ${p.red} geçtiğin` : ""} şarkıdan. Özellikler yapay zekânın tahminidir, yanlışsa düzelt.</div>` : ""}
    ${duzelt ? `<div style="margin-top:8px;"><div class="muted" style="font-size:11.5px;margin-bottom:6px;">Dokundukça değişir: 💚 seviyorum, 🚫 sevmiyorum, ➖ fark etmez, işaretsiz = kendin öğren</div>
      ${Object.entries(OZ).map(([g, l]) => `<div class="muted" style="font-size:11px;margin-bottom:3px;">${g}</div><div class="chip-wrap">${l.map(k => `<span class="chip ${el[k] === 1 ? "active-green" : el[k] === -1 ? "active-rose" : ""}" onclick="ozDuzelt('${k}')">${el[k] !== undefined ? `${isaret[el[k]]} ` : ""}${k}</span>`).join("")}</div>`).join("")}</div>` : ""}
  </div>`;
}

// ================= HIZLI TADIM =================
// Tam ekran kart destesi. Sağa = sevdim (favorilere ve bugünün listesine), sola = bir daha gelmesin.
const TUR = 10;
let tur = null; // { l, i, sevilen, gecilen, geri, once }
const atlanan = new Set();
let ucuyor = false; // kart uçarken ikinci dokunuş görülmemiş şarkıya karar vermesin
export const tadimListesi = () => tur?.l || [];
const siradakiler = () => havuzYeni("tadim").filter(t => t.previewUrl && !atlanan.has(sarkiAnahtar(t)));

// Bugün tadımda sevdikleri, uyan listeye bir kez girer.
export const tadimdanGelenler = () => {
  const son = tadimKayit().filter(x => x.s && !x.c && Date.now() - x.ts < 36 * 3600000).map(kayitAnahtar);
  return son.length ? state.music.favorites.filter(t => son.includes(sarkiAnahtar(t))) : [];
};
export function tadimCalindi(l) {
  const k = new Set(l.map(sarkiAnahtar));
  if (tadimKayit().some(x => x.s && !x.c && k.has(kayitAnahtar(x)))) tadimYaz(tadimKayit().map(x => (x.s && k.has(kayitAnahtar(x)) ? { ...x, c: 1 } : x)));
}

function turKur() {
  const l = siradakiler().slice(0, TUR);
  tur = { l: l.length >= 5 ? l : [], i: 0, sevilen: [], gecilen: 0, geri: null, once: ozellikProfili().sev.map(x => x.k) };
  if (siradakiler().length < TUR + 5) havuzDoldur("tadim", true);
}
export function tadimAc() {
  stopPlaylistPreview();
  turKur();
  document.addEventListener("keydown", tus);
  document.body.style.overflow = "hidden";
  ciz();
  if (tur.l.length) playTrackPreview(0, "tadim");
}
export function tadimDevam() {
  turKur();
  ciz();
  if (tur.l.length) playTrackPreview(0, "tadim");
}
export function tadimKapat() {
  stopPlaylistPreview();
  tur = null;
  document.removeEventListener("keydown", tus);
  document.body.style.overflow = "";
  document.getElementById("tadimEkran")?.remove();
  renderMuzik();
}
export function tadimCal() { if (tur?.l[tur.i]) playTrackPreview(tur.i, "tadim"); }
function tus(e) {
  if (e.key === "Escape") tadimKapat();
  else if (e.key === "ArrowRight") tadimKarar(1);
  else if (e.key === "ArrowLeft") tadimKarar(0);
  else if (e.key === " " || e.key === "ArrowUp") { e.preventDefault(); tadimCal(); }
}

// karar: 1 sevdim, 0 sevmedim, -1 kararsız (hiçbir şey öğrenilmez, bu açılışta tekrar gelmez)
export function tadimKarar(karar) {
  const t = tur?.l[tur.i], m = state.music;
  if (!t || ucuyor) return;
  const k = sarkiAnahtar(t), z = zevk();
  const once = { sanatci: JSON.stringify(z.sanatci), tur: JSON.stringify(z.tur), duyulan: m.duyulan || [], tadim: tadimKayit(), i: tur.i, sevilen: tur.sevilen, gecilen: tur.gecilen };
  if (karar < 0) atlanan.add(k);
  else {
    tadimYaz([{ t: t.title, a: t.artist, g: t.genre || "", o: t.oz || [], s: karar, ts: Date.now(), ...(t.surpriz ? { x: 1 } : {}) }, ...tadimKayit().filter(x => kayitAnahtar(x) !== k)]);
    duyulduYaz([t]);
    if (karar) {
      if (!m.favorites.some(f => sarkiAnahtar(f) === k)) m.favorites.unshift({ ...t, savedAt: Date.now(), reason: t.surpriz ? "🎲 Sürprizden" : "💘 Tadımdan" });
      tur.sevilen = [...tur.sevilen, t];
    } else tur.gecilen++;
    zevkIsaret(t, karar ? "tuttu" : "gecti");
  }
  tur.geri = () => {
    atlanan.delete(k);
    z.sanatci = JSON.parse(once.sanatci);
    z.tur = JSON.parse(once.tur);
    m.duyulan = once.duyulan;
    tadimYaz(once.tadim);
    if (karar === 1) m.favorites = m.favorites.filter(f => sarkiAnahtar(f) !== k);
    Object.assign(tur, { i: once.i, sevilen: once.sevilen, gecilen: once.gecilen, geri: null });
    saveLocal();
    pushPersonalToCloud();
  };
  tur.i++;
  if (tur.i === 5 && siradakiler().length < TUR + 5) havuzDoldur("tadim", true);
  // Ses, dokunuşun içinde başlatılmazsa iPhone çalmaz; çizim ondan sonra.
  if (tur.i < tur.l.length) playTrackPreview(tur.i, "tadim");
  else stopPlaylistPreview();
  ucur(karar);
}
export function tadimGeri() {
  if (!tur?.geri || ucuyor) return;
  tur.geri();
  playTrackPreview(tur.i, "tadim");
  ciz();
}
export function tadimSevilenCal() {
  const l = tur?.sevilen || [];
  if (!l.length) return;
  tadimKapat();
  calBaslat(`💘 Tadım • ${new Date().toLocaleDateString("tr-TR", { day: "numeric", month: "short" })}`, l);
}

function ucur(karar) {
  const el = document.querySelector("#tadimEkran [data-kart]");
  if (!el) { ciz(); return; }
  el.removeAttribute("data-kart");
  el.style.transition = "transform .22s ease-in, opacity .22s";
  el.style.transform = karar < 0 ? "translateY(-60%)" : `translateX(${karar ? 130 : -130}%) rotate(${karar ? 18 : -18}deg)`;
  el.style.opacity = "0";
  ucuyor = true;
  setTimeout(() => { ucuyor = false; ciz(); }, 200);
}
// renderMuzik her çizimde çağırır: çal düğmesi tazelenir, beklenen şarkılar gelince deste açılır.
export function tadimTazele() {
  if (!tur) return;
  if (!tur.l.length && !(havuzDurumu("tadim").doluyor && siradakiler().length < 5)) { if (siradakiler().length >= 5) turKur(); ciz(); return; }
  const c = document.querySelector("#tadimEkran [data-cal]");
  if (c) c.textContent = calmaDurumu("tadim", tur.i) ? "⏸" : "▶";
}

function ciz() {
  if (!tur) return;
  let el = document.getElementById("tadimEkran");
  if (!el) {
    el = document.createElement("div");
    el.id = "tadimEkran";
    el.style.cssText = "position:fixed;inset:0;z-index:9000;background:linear-gradient(180deg,#1e1033,#0b1120);display:flex;flex-direction:column;padding:calc(env(safe-area-inset-top,0px) + 14px) 18px calc(env(safe-area-inset-bottom,0px) + 18px);overflow:hidden;";
    document.body.appendChild(el);
    // Kenardan başlayan kaydırma uygulamanın "geri" ve yan menü hareketlerini açmasın.
    el.addEventListener("touchstart", (e) => e.stopPropagation(), { passive: true });
  }
  const t = tur.l[tur.i], d = havuzDurumu("tadim");
  const ust = `<div class="row" style="gap:10px;flex-shrink:0;"><div style="flex:1;font-weight:800;font-size:16px;">👆 Hızlı tadım ${t ? `<span class="muted" style="font-weight:500;font-size:13px;">${tur.i + 1} / ${tur.l.length}</span>` : ""}</div>
    ${tur.geri ? `<button class="btn btn-sm btn-ghost" style="width:auto;" onclick="tadimGeri()">↩️ Geri al</button>` : ""}<button class="btn btn-sm btn-ghost" style="width:auto;" onclick="tadimKapat()" title="Kapat">✕</button></div>`;
  const orta = "flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;";
  if (t) {
    const resim = String(t.artwork || "").replace(/\/\d+x\d+bb/, "/600x600bb");
    el.innerHTML = `${ust}<div style="${orta}">
      <div data-kart style="position:relative;width:min(100%,360px,46vh);touch-action:none;cursor:grab;user-select:none;-webkit-user-select:none;">
        <div style="position:relative;aspect-ratio:1;border-radius:24px;overflow:hidden;background:linear-gradient(135deg,#ec4899,#8b5cf6);box-shadow:0 18px 50px rgba(0,0,0,0.5);">
          ${resim ? `<img src="${escapeHtml(resim)}" draggable="false" style="width:100%;height:100%;object-fit:cover;pointer-events:none;" />` : ""}
          <span data-cal style="position:absolute;right:12px;bottom:12px;width:46px;height:46px;border-radius:50%;background:rgba(0,0,0,0.55);display:grid;place-items:center;font-size:20px;">${calmaDurumu("tadim", tur.i) ? "⏸" : "▶"}</span>
          ${t.surpriz ? `<span style="position:absolute;left:12px;top:12px;background:rgba(0,0,0,0.6);border-radius:999px;padding:5px 11px;font-size:12px;font-weight:700;">🎲 Tarzının dışından</span>` : ""}
          <span data-evet style="position:absolute;left:14px;top:40%;font-size:64px;opacity:0;">❤️</span><span data-hayir style="position:absolute;right:14px;top:40%;font-size:64px;opacity:0;">👋</span>
        </div>
        <div style="font-weight:800;font-size:20px;margin-top:14px;line-height:1.25;">${escapeHtml(t.title)}</div>
        <div class="muted" style="font-size:14px;margin-top:2px;">${escapeHtml(t.artist)}${t.genre ? ` • ${escapeHtml(t.genre)}` : ""}</div>
        ${t.oz?.length ? `<div class="muted" style="font-size:11.5px;margin-top:6px;">${escapeHtml(t.oz.slice(0, 5).join(" • "))}</div>` : ""}
      </div></div>
      <div style="display:flex;gap:12px;justify-content:center;flex-shrink:0;">
        <button class="btn btn-ghost" style="flex:1;font-size:16px;" onclick="tadimKarar(0)">👋 Geç</button>
        <button class="btn btn-ghost" style="flex:0 0 76px;font-size:16px;" onclick="tadimKarar(-1)" title="Kararsızım">🤷</button>
        <button class="btn btn-music" style="flex:1;font-size:16px;" onclick="tadimKarar(1)">❤️ Sevdim</button></div>
      <div class="muted" style="text-align:center;font-size:11.5px;margin-top:10px;flex-shrink:0;">Sağa kaydır: sevdim. Sola: bir daha gelmesin.</div>`;
    surukle(el.querySelector("[data-kart]"));
    return;
  }
  if (tur.l.length) {
    const p = ozellikProfili(), yeni = p.sev.filter(x => !tur.once.includes(x.k)).map(x => x.k);
    el.innerHTML = `${ust}<div style="${orta}">
      <div style="font-size:54px;">${tur.sevilen.length ? "💘" : "🧐"}</div>
      <div style="font-weight:800;font-size:20px;">${tur.l.length} şarkıdan ${tur.sevilen.length} tanesini sevdin</div>
      <div class="muted" style="font-size:13.5px;max-width:320px;">${tur.sevilen.length ? "Favorilerine girdiler, bugün uyan ilk listende de çıkacaklar." : "Bu da işime yarar, neyi sevmediğini öğrendim."}</div>
      ${yeni.length ? `<div style="font-size:13.5px;max-width:320px;">🧬 Yeni öğrendiğim: <b>${escapeHtml(yeni.join(", "))}</b> seviyorsun.</div>` : p.sev.length ? `<div class="muted" style="font-size:12.5px;max-width:320px;">🧬 Şimdilik seni böyle tanıyorum: ${escapeHtml(p.sev.slice(0, 4).map(x => x.k).join(", "))}</div>` : ""}
      </div><div style="display:flex;flex-direction:column;gap:9px;flex-shrink:0;">
      <button class="btn btn-music" onclick="tadimDevam()">👆 ${TUR} şarkı daha</button>
      ${tur.sevilen.length ? `<button class="btn btn-ghost" onclick="tadimSevilenCal()">▶️ Sevdiklerimi şimdi çal</button>` : ""}
      <button class="btn btn-ghost" onclick="tadimKapat()">Bu kadar yeter</button></div>`;
    return;
  }
  el.innerHTML = `${ust}<div style="${orta}"><div style="font-size:48px;">🎧</div>
    <div style="font-size:14px;max-width:300px;">${d.doluyor ? "Tadacağın şarkıları seçiyorum, yarım dakika sürebilir..." : escapeHtml(d.hata || "Şu an tadacak yeni şarkı bulamadım.")}</div>
    ${d.doluyor ? "" : `<button class="btn btn-music" style="width:auto;" onclick="tadimDevam()">Tekrar dene</button>`}</div>`;
}

function surukle(el) {
  let x0 = null, dx = 0;
  const evet = el.querySelector("[data-evet]"), hayir = el.querySelector("[data-hayir]");
  const sifirla = () => { x0 = null; dx = 0; el.style.transition = "transform .18s"; el.style.transform = ""; evet.style.opacity = hayir.style.opacity = 0; };
  el.addEventListener("pointerdown", (e) => { x0 = e.clientX; dx = 0; el.style.transition = ""; el.setPointerCapture?.(e.pointerId); });
  el.addEventListener("pointermove", (e) => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    el.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
    evet.style.opacity = Math.max(0, Math.min(1, dx / 90));
    hayir.style.opacity = Math.max(0, Math.min(1, -dx / 90));
  });
  el.addEventListener("pointerup", () => {
    if (x0 === null) return;
    const d = dx;
    if (Math.abs(d) > 80) { x0 = null; tadimKarar(d > 0 ? 1 : 0); return; }
    sifirla();
    if (Math.abs(d) < 6) tadimCal();
  });
  el.addEventListener("pointercancel", sifirla);
}
