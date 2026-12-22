// Müziğin telefonla bağı: Apple Music dinleme kaydı, unutulan sevilenler,
// kendiliğinden başlayan listeler (Kestirmeler) ve Ankara konserleri.
import { state, saveLocal, escapeHtml } from "./state.js?v=8.17.0";
import { pushPersonalToCloud, profilHazir, radarOku } from "./firebase.js?v=8.17.0";
import { showToast } from "./ui.js?v=8.17.0";
import { getProfileGoal } from "./beslenme.js?v=8.17.0";
import { konserAjandaya } from "./etkinlik.js?v=8.17.0";
import { zevkIsaret, zevkProfili, engelliMi } from "./dj.js?v=8.17.0";
import { enerjiUyar } from "./dinle.js?v=8.17.0";
import { renderMuzik, sarkiAnahtar, sarkiDogrula, listeAc, listeAktar } from "./muzik.js?v=8.17.0";

const metin = (v, n) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);
const GUN = 86400000;

// ================= DİNLEME KAYDI =================
// "ArslanLife Dinleme" kestirmesi her satıra "ad|sanatçı|çalınma|atlanma|son çalınma" yazıp panoya koyar.
// music.kayit: { ts, l: [{ t, a, c, s, d }] }, d = son çalınma günü ya da "".
const AYLAR = ["oca", "şub", "mar", "nis", "may", "haz", "tem", "ağu", "eyl", "eki", "kas", "ara"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
export function tarihOku(ham) {
  const s = String(ham || "").trim().toLocaleLowerCase("tr-TR");
  const iso = (y, a, g) => (y > 2000 && a >= 1 && a <= 12 && g >= 1 && g <= 31 ? `${y}-${String(a).padStart(2, "0")}-${String(g).padStart(2, "0")}` : "");
  let m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/(\d{1,2})[./](\d{1,2})[./](\d{4})/);
  if (m) return iso(+m[3], +m[2], +m[1]);
  m = s.match(/(\d{1,2})\s+([a-zçğıöşü]{3})[a-zçğıöşü]*\.?,?\s+(\d{4})/) || null;
  const ay = (x) => Math.max(AYLAR.indexOf(x), MONTHS.indexOf(x)) + 1;
  if (m) return iso(+m[3], ay(m[2]), +m[1]);
  m = s.match(/([a-zçğıöşü]{3})[a-zçğıöşü]*\s+(\d{1,2}),?\s+(\d{4})/);
  return m ? iso(+m[3], ay(m[1]), +m[2]) : "";
}
export function kayitCoz(ham) {
  const gorulen = new Set();
  return String(ham || "").split(/\r?\n/).map(satir => {
    const p = satir.split("|").map(x => x.trim());
    if (p.length < 3 || !p[0] || !p[1]) return null;
    // Şarkı adında "|" geçebilir: sayılar sondan okunur.
    const sayi = p.findIndex((x, i) => i >= 2 && /^\d*$/.test(x));
    if (sayi < 0) return null;
    return { t: metin(p.slice(0, sayi - 1).join(" "), 90), a: metin(p[sayi - 1], 70), c: Number(p[sayi]) || 0, s: Number(p[sayi + 1]) || 0, d: tarihOku(p[sayi + 2]) };
  }).filter(x => x && x.t && x.a && !gorulen.has(anahtar(x)) && gorulen.add(anahtar(x))).slice(0, 300);
}
const sarki = (x) => ({ title: x.t, artist: x.a });
const anahtar = (x) => sarkiAnahtar(sarki(x));

export function kayitIste() { window.location.href = `shortcuts://run-shortcut?name=${encodeURIComponent("ArslanLife Dinleme")}`; }
export async function kayitYapistir() {
  let ham = "";
  try { ham = await navigator.clipboard.readText(); } catch { ham = prompt("Kestirmenin kopyaladığı metni buraya yapıştır:") || ""; }
  kayitIsle(ham);
}
export function kayitIsle(ham) {
  const l = kayitCoz(ham);
  if (l.length < 3) { showToast("Panoda dinleme kaydı yok. Önce ▶️ ile kestirmeyi çalıştır, bitince buraya dön.", { type: "error", duration: 5000 }); return 0; }
  state.music.kayit = { ts: Date.now(), l };
  // Haftalık listede ve ağır setlerde gerçekten ne olduğu geçmiş işaretlerin yerine geçer.
  const bul = new Map(l.map(x => [anahtar(x), x]));
  const agir = state.music.history.filter(h => h.mood === "Antrenman").flatMap(h => (h.tracks || []).filter(t => t.bolum === "agir"));
  const bakilan = new Set();
  [...(state.music.haftalik?.sarkilar || []), ...agir].forEach(t => {
    const k = sarkiAnahtar(t), x = bul.get(k);
    if (!x || bakilan.has(t) || (!x.c && !x.s)) return;
    bakilan.add(t);
    zevkIsaret(t, x.s > x.c ? "gectiGercek" : "dinlediGercek");
  });
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
  showToast(`🎧 ${l.length} şarkının dinleme kaydı alındı, DJ artık gerçek dinlemene bakıyor.`, { type: "success", duration: 4500 });
  return l.length;
}

// ================= UNUTTUĞUN SEVDİKLERİN =================
export function unutulanlar() {
  const l = state.music.kayit?.l || [];
  if (l.length < 20) return [];
  const kotu = new Set(state.music.disliked.map(sarkiAnahtar));
  // "Çok dinlenen" kişiye göre değişir: kendi kaydının üst yarısı, en az 5 kez.
  const esik = Math.max(5, [...l].sort((a, b) => b.c - a.c)[Math.floor(l.length / 2)].c);
  const sinir = new Date(Date.now() - 120 * GUN).toISOString().slice(0, 10);
  return l.filter(x => x.c >= esik && x.d && x.d < sinir && x.s <= x.c && !kotu.has(anahtar(x)) && !engelliMi(sarki(x)))
    .sort((a, b) => b.c - a.c).slice(0, 20);
}
let unutBusy = false;
export async function unutulanAc() {
  const l = unutulanlar();
  if (!l.length || unutBusy) return;
  unutBusy = true;
  renderMuzik();
  try {
    const not = (t) => { const x = l.find(y => anahtar(y) === sarkiAnahtar(t)); return x ? `${x.c} kez dinledin, en son ${new Date(`${x.d}T12:00:00`).toLocaleDateString("tr-TR", { month: "long", year: "numeric" })}` : ""; };
    const { accepted } = await sarkiDogrula(l.map(sarki), 15);
    const son = accepted.length ? accepted : l.slice(0, 15).map((x, i) => ({ id: `unut_${i}_${anahtar(x)}`, ...sarki(x), genre: "", artwork: "", previewUrl: "", durationMs: 210000, exportQuery: `${x.a} ${x.t}`, appleUrl: `https://music.apple.com/tr/search?term=${encodeURIComponent(`${x.a} ${x.t}`)}` }));
    listeAc("💎 Unuttuğun Sevdiklerin", son.map(({ mood: _m, ...t }) => ({ ...t, reason: not(t) })));
  } finally {
    unutBusy = false;
    renderMuzik();
  }
}
export function unutulanHtml() {
  const n = unutulanlar().length;
  return n < 5 ? "" : `<div onclick="unutulanAc()" class="row" style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.1);cursor:pointer;">
    <div style="font-size:13px;font-weight:600;">💎 Unuttuğun ${Math.min(n, 15)} sevdiğin</div><span class="muted" style="font-size:12px;">${unutBusy ? "⏳" : "Aç ›"}</span></div>`;
}

// ================= KENDİLİĞİNDEN BAŞLAYAN MÜZİK =================
// Kestirmeler listeyi boşaltamaz, yalnız ekler: üç kalıcı liste zamanla büyür, otomasyon karışık çalar.
const KANAL = {
  yol: { ad: "Arslan Yol", ikon: "🚗", mood: "Yolculuk", ne: "arabaya binince" },
  spor: { ad: "Arslan Spor", ikon: "🏋️", mood: "Antrenman", ne: "antrenman başlayınca" },
  aksam: { ad: "Arslan Akşam", ikon: "🌙", mood: "Akşam", ne: "akşam saatinde" }
};
const kanalKayit = (k) => state.music.kanal?.[k] || { gitti: [] };
export function kanalYeni(k) {
  const giden = new Set(kanalKayit(k).gitti), gorulen = new Set(), m = state.music;
  return [...m.favorites, ...(m.haftalik?.sarkilar || [])].filter(t => {
    const a = sarkiAnahtar(t);
    return enerjiUyar(t, KANAL[k].mood) && !giden.has(a) && !gorulen.has(a) && !engelliMi(t) && gorulen.add(a);
  }).slice(0, 25);
}
export function kanalGonder(k) {
  const l = kanalYeni(k), c = KANAL[k];
  if (!l.length) return;
  const eski = kanalKayit(k);
  state.music.kanal = { ...(state.music.kanal || {}), [k]: { gitti: [...eski.gitti, ...l.map(sarkiAnahtar)].slice(-300), ts: Date.now() } };
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
  listeAktar(c.ad, l, "ArslanLife Ekle");
  showToast(`${c.ikon} Kestirme sorunca "${c.ad}" listesini seç.`, { duration: 9000, undoLabel: "Gitmedi", onUndo: () => {
    state.music.kanal[k] = eski; saveLocal(); pushPersonalToCloud(); renderMuzik();
  } });
}

const adim = (l) => `<ol style="margin:6px 0 0;padding-left:18px;font-size:12px;line-height:1.55;">${l.map(x => `<li>${x}</li>`).join("")}</ol>`;
export function telefonHtml() {
  const y = state.music.kayit, gun = y ? Math.floor((Date.now() - y.ts) / GUN) : null;
  const ac = window.__muzikTelefon;
  return `<details class="card" ${ac ? "open" : ""} ontoggle="window.__muzikTelefon = this.open">
    <summary style="font-weight:700;font-size:14px;cursor:pointer;">📲 Apple Music bağlantısı</summary>
    <div style="font-weight:700;font-size:13px;margin-top:12px;">🎧 Gerçekten ne dinliyorum?</div>
    <div class="muted" style="font-size:11.5px;margin:3px 0 8px;">${y ? `${y.l.length} şarkı • ${gun ? `${gun} gün önce` : "bugün"} alındı${gun > 14 ? ", tazelemek iyi olur" : ""}` : "Kestirmeyi çalıştır, bitince buraya dönüp yapıştır."}</div>
    <div style="display:flex;gap:8px;">
      <button class="btn btn-sm btn-music" style="flex:1;" onclick="kayitIste()">1. ▶️ Çalıştır</button>
      <button class="btn btn-sm btn-purple" style="flex:1;" onclick="kayitYapistir()">2. 📋 Yapıştır</button>
    </div>
    <div style="font-weight:700;font-size:13px;margin-top:16px;">⏱️ Kendiliğinden başlasın</div>
    <div class="muted" style="font-size:11.5px;margin:3px 0 4px;">Yeni sevdiklerini telefondaki üç listeye yolla, otomasyon doğru zamanda çalsın.</div>
    ${Object.entries(KANAL).map(([k, c]) => { const n = kanalYeni(k).length, g = kanalKayit(k).gitti.length; return `<div class="row" style="padding:7px 0;border-top:1px solid rgba(255,255,255,0.07);gap:8px;">
      <div style="flex:1;min-width:0;"><div style="font-weight:600;font-size:12.5px;">${c.ikon} ${c.ad}</div><div class="muted" style="font-size:11px;">${k === "spor" && getProfileGoal().pregnant ? "hareket başlayınca" : c.ne}${g ? ` • ${g} şarkı gitti` : ""}</div></div>
      <button class="btn btn-xs ${n ? "btn-amber" : "btn-ghost"}" onclick="kanalGonder('${k}')" ${n ? "" : "disabled"}>${n ? `${n} yeni şarkı yolla` : "Güncel"}</button></div>`; }).join("")}
    <details style="margin-top:12px;"><summary style="font-size:12.5px;cursor:pointer;">🛠️ İlk kurulum (bir kez)</summary>
      <div style="font-weight:700;font-size:12.5px;margin-top:10px;">A. "ArslanLife Dinleme" kestirmesi</div>
      ${adim(["Kestirmeler uygulamasında <b>+</b> de, adını <b>ArslanLife Dinleme</b> yap.",
        "<b>Müzik Bul</b> (Find Music) ekle. Sıralama: <b>Çalma Sayısı</b>, en çoktan aza. Sınır: <b>300</b>.",
        "<b>Her Biriyle Yinele</b> (Repeat with Each) ekle.",
        "Yinelemenin içine <b>Metin</b> koy. Beş kez <b>Yineleme Öğesi</b> ekle, araya <b>|</b> yaz. Her birine dokunup sırayla şunu seç: Başlık | Sanatçı | Çalma Sayısı | Atlama Sayısı | Son Çalma Tarihi.",
        "Yinelemenin altına <b>Metni Birleştir</b> (Combine Text) ekle, ayırıcı: Yeni Satırlar.",
        "En sona <b>Panoya Kopyala</b> ekle."])}
      <div style="font-weight:700;font-size:12.5px;margin-top:12px;">B. "ArslanLife Ekle" kestirmesi</div>
      ${adim(["Müzik uygulamasında üç boş liste aç: <b>Arslan Yol</b>, <b>Arslan Spor</b>, <b>Arslan Akşam</b>.",
        "Kestirmeler'de <b>ArslanLife Playlist</b> kestirmene uzun bas, <b>Çoğalt</b> de, kopyanın adını <b>ArslanLife Ekle</b> yap.",
        "Kopyada yeni liste oluşturan adımı sil, yerine <b>Çalma Listesine Ekle</b> (Add to Playlist) koy.",
        "Liste seçiminde <b>Her Defasında Sor</b> de."])}
      <div style="font-weight:700;font-size:12.5px;margin-top:12px;">C. Otomasyonlar</div>
      ${adim(["Kestirmeler'de <b>Otomasyon</b> sekmesi, <b>+</b>.",
        "Araba: <b>CarPlay</b> ya da arabanın <b>Bluetooth</b>'u, Bağlandığında. Spor: <b>Antrenman</b>, Başladığında. Akşam: <b>Günün Saati</b>.",
        "<b>Hemen Çalıştır</b>'ı seç, sorma kapalı olsun.",
        "Eylem olarak <b>Müzik Çal</b> ekle, ilgili listeyi seç, <b>Karıştır</b>'ı aç."])}
    </details>
  </details>`;
}

// ================= ANKARA KONSERLERİ =================
// Takip edilen sanatçılar kişisel kayda yazılır; her sabah GitHub betiği tarar ve sonucu yalnız Firestore'a koyar.
let konser = null, konserTs = 0;
export async function konserTazele() {
  if (!profilHazir()) return;
  const l = zevkProfili().sanatci.slice(0, 12).map(x => x.ad);
  if (l.length && l.join("|") !== (state.music.konserTakip || []).join("|")) {
    state.music.konserTakip = l;
    saveLocal();
    pushPersonalToCloud();
  }
  if (Date.now() - konserTs < 30 * 60000) return;
  const v = await radarOku("konser");
  if (!v) return;
  konserTs = Date.now();
  konser = Array.isArray(v.konserler) ? v.konserler : [];
  if (konser.length) renderMuzik();
}
export function konserEkle(i) { if (konser?.[i]) konserAjandaya(`${konser[i].sanatci}: ${konser[i].baslik}`, konser[i].url); }
export function konserHtml() {
  const l = (konser || []).slice(0, 5);
  return !l.length ? "" : `<div class="card"><div style="font-weight:700;font-size:13.5px;margin-bottom:4px;">🎫 Sevdiklerin Ankara'da</div>
    ${l.map((x, i) => `<div class="row" style="padding:7px 0;border-top:1px solid rgba(255,255,255,0.07);gap:8px;">
      <a href="${escapeHtml(x.url)}" target="_blank" rel="noopener" style="flex:1;min-width:0;text-decoration:none;color:inherit;"><div style="font-weight:600;font-size:12.5px;">${escapeHtml(x.baslik)}</div><div class="muted" style="font-size:11px;">${escapeHtml(x.sanatci)} • ${escapeHtml(x.kaynak || "")}</div></a>
      <button class="btn btn-xs btn-ghost" onclick="konserEkle(${i})">＋ Ajanda</button></div>`).join("")}
    <div class="muted" style="font-size:11px;margin-top:4px;">Haberlerden derlenir, tarihi bilet sitesinden doğrula.</div></div>`;
}
