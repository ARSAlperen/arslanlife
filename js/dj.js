// DJ'in hafızası ve ortak oyun: zevk öğrenme, sanatçı engelleme, ekran görüntüsünden aktarma,
// eşleşme oyunu, sevilen sanatçılardan yeni çıkanlar. Liste üretimi ve çalar muzik.js içindedir.
import { state, saveLocal, escapeHtml, profileDisplayName, partnerProfileId, todayISO } from "./state.js?v=8.29.0";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=8.29.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.29.0";
import { showToast, fotoKucult } from "./ui.js?v=8.29.0";
import { sendNtfy } from "./notify.js?v=8.29.0";
import {
  renderMuzik, sarkiAnahtar, sanatciAnahtar, sarkiDogrula, sarkiBilgi, listeKuruluyor, itunesGetir, itunesBekliyor, ortakListe, ortagaEkle, calmaDurumu, stopPlaylistPreview
} from "./muzik.js?v=8.29.0";
import { ozIstemi, ozellikHtml, tadimRed } from "./tanima.js?v=8.29.0";

const ben = () => (state.config?.profile === "zeynep" ? "zeynep" : "alperen");
const metin = (v, n) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);

// ================= ZEVK =================
// Favori, engel ve "önerme" listeleri zaten kayıtlı; burada yalnız dinleme sırasındaki işaretler sayılır.
export function zevk() {
  if (!state.music.zevk || typeof state.music.zevk !== "object") state.music.zevk = {};
  const z = state.music.zevk;
  if (!z.sanatci || typeof z.sanatci !== "object") z.sanatci = {};
  if (!z.tur || typeof z.tur !== "object") z.tur = {};
  if (!Array.isArray(z.ornek)) z.ornek = [];
  if (!Array.isArray(z.engelli)) z.engelli = [];
  if (!Array.isArray(z.kurallar)) z.kurallar = []; // DJ'e söylenen kalıcı istekler
  if (!z.spor || typeof z.spor !== "object") z.spor = { iyi: [], kotu: [] }; // ağır set bölümündeki tepkiler
  return z;
}
const turAnahtar = (g) => metin(g, 40).toLocaleLowerCase("tr-TR");

const ISARET = { dinledi: 1, gecti: -1, benzer: 2, gonderdi: 2, degistirdi: -1 };
export function zevkIsaret(track, olay) {
  if (!track?.artist) return;
  const z = zevk();
  const k0 = sarkiAnahtar(track), hafta = state.music.haftalik;
  if (hafta?.sarkilar?.some(t => sarkiAnahtar(t) === k0)) hafta.tepki = { ...(hafta.tepki || {}), [k0]: olay };
  if (track.bolum === "agir") {
    const iyi = ["dinledi", "dinlediGercek", "benzer", "gonderdi", "tuttu"].includes(olay), ad = `${metin(track.artist, 60)} - ${metin(track.title, 80)}`;
    z.spor = { iyi: z.spor.iyi.filter(x => x !== ad), kotu: z.spor.kotu.filter(x => x !== ad) };
    z.spor[iyi ? "iyi" : "kotu"] = [ad, ...z.spor[iyi ? "iyi" : "kotu"]].slice(0, 20);
  }
  // Favori ve "önerme" zaten kendi listesinden puan alır, burada ikinci kez sayılmaz.
  const p = ISARET[olay] || 0;
  if (!p) { saveLocal(); pushPersonalToCloud(); return; }
  const ekle = (kume, k, ad, ust) => {
    if (!k) return;
    const o = kume[k] || { ad, p: 0 };
    o.p = Math.max(-12, Math.min(12, o.p + p));
    o.ts = Date.now();
    kume[k] = o;
    // En eski ve etkisiz kayıtlar düşer, kişisel belge büyümesin.
    const hepsi = Object.entries(kume);
    if (hepsi.length > ust) hepsi.sort((a, b) => Math.abs(a[1].p) - Math.abs(b[1].p) || a[1].ts - b[1].ts).slice(0, hepsi.length - ust).forEach(([x]) => delete kume[x]);
  };
  ekle(z.sanatci, sanatciAnahtar(track), metin(track.artist, 60), 150);
  ekle(z.tur, turAnahtar(track.genre), metin(track.genre, 40), 60);
  saveLocal();
  pushPersonalToCloud();
}

export function zevkProfili() {
  const z = zevk(), sanatci = new Map(), tur = new Map();
  const ekle = (m, k, ad, p) => { if (!k) return; const o = m.get(k) || { k, ad, p: 0 }; o.p += p; m.set(k, o); };
  const sarki = (t, p) => { ekle(sanatci, sanatciAnahtar(t), metin(t.artist, 60), p); ekle(tur, turAnahtar(t.genre), metin(t.genre, 40), p); };
  (state.music.favorites || []).forEach(t => sarki(t, 3));
  (state.music.disliked || []).forEach(t => sarki(t, -3));
  ortakListe().filter(t => t.addedBy === profileDisplayName()).forEach(t => sarki(t, 2));
  z.ornek.forEach(t => sarki(t, 2));
  // Apple Music'teki gerçek dinleme (kayit.js): çok çalınan artı, çalındığından çok geçilen eksi.
  const gercek = new Map();
  (state.music.kayit?.l || []).forEach(x => {
    const t = { artist: x.a }, k = sanatciAnahtar(t), o = gercek.get(k) || { t, p: 0 };
    o.p += x.s > x.c ? -2 : Math.min(3, Math.log10(1 + x.c) * 1.5);
    gercek.set(k, o);
  });
  gercek.forEach(o => ekle(sanatci, sanatciAnahtar(o.t), metin(o.t.artist, 60), Math.max(-6, Math.min(12, Math.round(o.p)))));
  Object.entries(z.sanatci).forEach(([k, o]) => ekle(sanatci, k, o.ad, o.p));
  Object.entries(z.tur).forEach(([k, o]) => ekle(tur, k, o.ad, o.p));
  const engel = new Set(z.engelli.map(e => e.k));
  const sirala = (m) => [...m.values()].sort((a, b) => b.p - a.p);
  const s = sirala(sanatci).filter(x => !engel.has(x.k)), t = sirala(tur);
  return {
    sanatci: s.filter(x => x.p >= 2).slice(0, 12), tur: t.filter(x => x.p >= 3).slice(0, 6),
    azSanatci: s.filter(x => x.p <= -3).slice(-8), azTur: t.filter(x => x.p <= -4).slice(-4), engelli: z.engelli
  };
}

// Liste isteğine eklenen satırlar.
export function zevkIstemi() {
  const z = zevkProfili(), ad = (l) => l.map(x => x.ad).join(", ");
  return [
    z.sanatci.length ? `Dinleyicinin en sevdiği sanatçılar (hepsini koyma; en çok 2'sini kullan, kalanında bu zevke yakın isimler bul): ${ad(z.sanatci)}.` : "",
    z.tur.length ? `Sevdiği türler: ${ad(z.tur)}.` : "",
    z.azSanatci.length || z.azTur.length ? `Genelde geçtiği sanatçı ve türler, mümkünse kullanma: ${ad([...z.azSanatci, ...z.azTur])}.` : "",
    ozIstemi(),
    z.engelli.length ? `YASAK SANATÇILAR, tek şarkı bile koyma: ${ad(z.engelli)}.` : "",
    zevk().kurallar.length ? `Kalıcı istekleri: ${zevk().kurallar.join("; ")}.` : ""
  ].filter(Boolean).join("\n");
}

// Ağır setlerde tuttuğu ve geçtiği şarkılar: tempo ve sertlik buna göre ayarlanır.
export function sporIstemi() {
  const { iyi, kotu } = zevk().spor;
  return [iyi.length ? `Ağır setlerde tuttuğu şarkılar, tempoyu ve sertliği bunlara yaklaştır: ${iyi.slice(0, 10).join(", ")}.` : "",
    kotu.length ? `Ağır setlerde geçtikleri, bu tempo ve tarzdan uzak dur: ${kotu.slice(0, 10).join(", ")}.` : ""].filter(Boolean).join(" ");
}

// "A & B" ya da "A feat. B" kayıtlarında da engelli sanatçı yakalanır.
export function engelliMi(track) {
  const tam = ` ${sanatciAnahtar(track)} `;
  return zevk().engelli.some(e => e.k && tam.includes(` ${e.k} `)) || tadimRed(track);
}
export function sanatciEngelle(track) {
  const z = zevk(), k = sanatciAnahtar(track);
  if (!k || z.engelli.some(e => e.k === k)) return;
  z.engelli.unshift({ k, ad: metin(track.artist, 60) });
  z.engelli = z.engelli.slice(0, 80);
  saveLocal();
  pushPersonalToCloud();
  showToast(`🚫 ${track.artist} artık önerilmeyecek.`, { duration: 4500, undoLabel: "Geri Al", onUndo: () => sanatciAc(k) });
}
export function sanatciAc(k) {
  const z = zevk();
  z.engelli = z.engelli.filter(e => e.k !== k);
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
}

// ================= EKRAN GÖRÜNTÜSÜNDEN AKTARMA =================
let aktarBusy = false, aktarHata = "", aktarilan = [];
// İki düğme de ayrı ayrı kullanılabilsin diye okunan liste, ikisi de bitince ya da ✕ ile kapanır.
let aktarildi = { favori: false, zevk: false };
const atilan = new Set();

export async function muzikEkranOku(e) {
  const files = [...(e?.target?.files || [])].slice(0, 5);
  if (e?.target) e.target.value = "";
  if (!files.length || aktarBusy) return;
  aktarBusy = true;
  aktarHata = "";
  renderMuzik();
  try {
    const foto = [];
    for (const f of files) foto.push({ inlineData: { mimeType: "image/jpeg", data: await fotoKucult(f, 1600) } });
    const ham = await callGemini([{ text: `Bu ekran görüntüleri bir müzik uygulamasından (Apple Music, Spotify, YouTube Music, Shazam...). Görünen şarkıları sırayla oku. Albüm veya sanatçı listesiyse şarkı adını boş bırak. Okuyamadığını yazma, tahmin etme.
SADECE şu JSON'u dön, en çok 60 kayıt: {"sarkilar":[{"title":"Şarkı","artist":"Sanatçı"}]}` }, ...foto], true, { quick: true, maxOutputTokens: 3000 });
    const gorulen = new Set();
    aktarilan = (extractJsonObject(ham)?.sarkilar || []).map(t => ({ title: metin(t?.title, 90), artist: metin(t?.artist, 70) }))
      .filter(t => t.artist && !gorulen.has(sarkiAnahtar(t)) && gorulen.add(sarkiAnahtar(t))).slice(0, 60);
    atilan.clear();
    aktarildi = { favori: false, zevk: false };
    if (!aktarilan.length) throw new Error("Görüntüde şarkı okuyamadım. Şarkı ve sanatçı adları görünen bir ekran dene.");
  } catch (err) {
    aktarHata = err?.message === "NO_KEY" ? "Ayarlar'dan Gemini anahtarı eklenmeli." : (err?.message || "Okunamadı.");
  } finally {
    aktarBusy = false;
    renderMuzik();
  }
}
export function muzikEkranSec(i) {
  if (atilan.has(i)) atilan.delete(i); else atilan.add(i);
  aktarildi = { favori: false, zevk: false };
  renderMuzik();
}
export function muzikEkranKapat() { aktarilan = []; aktarHata = ""; renderMuzik(); }
export function muzikEkranKaydet(favori) {
  const secili = aktarilan.filter((_, i) => !atilan.has(i));
  if (!secili.length) { showToast("Seçili şarkı yok.", { type: "error" }); return; }
  const z = zevk();
  let n = secili.length;
  if (favori) {
    const var_ = new Set(state.music.favorites.map(sarkiAnahtar));
    const yeni = secili.filter(t => t.title && !var_.has(sarkiAnahtar(t)));
    // Kapak ve önizlemeyi kapakTamamla() arkadan sırayla getirir.
    state.music.favorites.unshift(...yeni.map((t, i) => {
      const q = `${t.artist} ${t.title}`;
      return { id: `ekran_${Date.now()}_${i}`, ...t, genre: "", reason: "", artwork: "", previewUrl: "", durationMs: 210000, exportQuery: q, appleUrl: `https://music.apple.com/tr/search?term=${encodeURIComponent(q)}`, savedAt: Date.now() };
    }));
    n = yeni.length;
  } else {
    const var_ = new Set(z.ornek.map(sarkiAnahtar));
    z.ornek = [...secili.filter(t => !var_.has(sarkiAnahtar(t))), ...z.ornek].slice(0, 200);
  }
  aktarildi[favori ? "favori" : "zevk"] = true;
  if (aktarildi.favori && aktarildi.zevk) aktarilan = [];
  saveLocal();
  pushPersonalToCloud();
  showToast(favori ? (n ? `⭐ ${n} yeni şarkı favorilerine eklendi, kapakları geliyor.` : "⭐ Hepsi zaten favorilerinde.") : `🧠 DJ ${n} şarkıdan zevkini öğrendi.`, { type: "success", duration: 3600 });
  renderMuzik();
  if (favori) kapakTamamla();
}

// ================= EKSİK KAPAK VE ÖNİZLEME =================
// Kapağı olmayan favorileri sırayla katalogdan tamamlar. Apple dakikada ~20 sorguya izin verir:
// ilk birkaç şarkı hızlı, kalanı aralıklı sorulur. Bulunamayan şarkı bir hafta sonra yeniden denenir.
const HAFTA = 7 * 864e5;
const bekle = (ms) => new Promise(r => setTimeout(r, ms));
const kapakEksik = (t) => t && t.title && t.artist && !t.artwork && !(Date.now() - (t.kapakDeneme || 0) < HAFTA);
let kapakCalisiyor = false;

export async function kapakTamamla() {
  if (kapakCalisiyor || navigator.onLine === false) return;
  kapakCalisiyor = true;
  let bulunan = 0, bakilan = 0;
  try {
    for (;;) {
      while (listeKuruluyor()) await bekle(2000);
      const siradaki = (state.music?.favorites || []).find(kapakEksik);
      if (!siradaki) break;
      const { id } = siradaki, kisi = ben();
      const bilgi = await sarkiBilgi(siradaki.title, siradaki.artist).catch(() => null);
      if (!bilgi?.verified && !bilgi?.reachable) break; // bağlantı yok, sonraki açılışta sürer
      if (ben() !== kisi) break;
      // Beklerken bulut okuması diziyi yenilemiş olabilir; kayıt yeniden bulunur.
      const t = state.music.favorites.find(x => x.id === id);
      if (t) {
        if (bilgi.verified && bilgi.artwork) {
          Object.assign(t, {
            artwork: bilgi.artwork, previewUrl: bilgi.previewUrl || t.previewUrl || "", appleUrl: bilgi.appleUrl || t.appleUrl,
            directMatch: Boolean(bilgi.directMatch), verified: true, verifySource: bilgi.verifySource || "apple", album: bilgi.album || "",
            genre: t.genre || bilgi.genre || "", durationMs: bilgi.durationMs || t.durationMs, exportQuery: bilgi.exportQuery || t.exportQuery || ""
          });
          delete t.kapakDeneme;
          bulunan++;
          kapakGoster(t);
        } else t.kapakDeneme = Date.now();
        saveLocal();
        if (++bakilan % 8 === 0) pushPersonalToCloud();
      }
      await bekle(bakilan < 6 ? 300 : 3500);
    }
  } finally {
    kapakCalisiyor = false;
    if (bakilan) pushPersonalToCloud();
    if (bulunan) renderMuzik();
  }
}

// Bütün listeyi yeniden çizmeden yalnız gelen kapağı yerine koyar.
function kapakGoster(t) {
  document.querySelectorAll("#muzik-content [data-kapak]").forEach(el => {
    if (el.dataset.kapak !== t.id) return;
    const img = document.createElement("img");
    img.src = t.artwork;
    img.style.cssText = "width:100%;height:100%;object-fit:cover;";
    el.replaceChildren(img);
  });
}

export function zevkHtml() {
  const z = zevkProfili();
  const cip = (l) => l.map(x => `<span class="chip" style="cursor:default;">${escapeHtml(x.ad)}</span>`).join("");
  return `<div class="card">
    <div style="font-weight:700;font-size:14px;margin-bottom:6px;">🧠 DJ seni böyle tanıyor</div>
    ${z.sanatci.length ? `<div class="chip-wrap" style="margin-bottom:6px;">${cip(z.sanatci.slice(0, 8))}</div>${z.tur.length ? `<div class="muted" style="font-size:11.5px;margin-bottom:8px;">Türler: ${escapeHtml(z.tur.map(x => x.ad).join(", "))}</div>` : ""}`
      : `<div class="muted" style="font-size:12px;margin-bottom:8px;">Henüz az şey biliyorum. Beğendiğin şarkılara ⭐ ver ya da müzik uygulamandaki listenin ekran görüntüsünü at.</div>`}
    ${z.engelli.length ? `<div class="chip-wrap" style="margin-bottom:8px;">${z.engelli.map(e => `<span class="chip" onclick="sanatciAc(decodeURIComponent('${encodeURIComponent(e.k).replace(/'/g, "%27")}'))">🚫 ${escapeHtml(e.ad)} ✕</span>`).join("")}</div>` : ""}
    ${zevk().kurallar.length ? `<div class="chip-wrap" style="margin-bottom:8px;">${zevk().kurallar.map((x, i) => `<span class="chip" onclick="djKuralSil(${i})">📌 ${escapeHtml(x)} ✕</span>`).join("")}</div>` : ""}
    ${ozellikHtml()}
    ${aktarilan.length ? `
      <div style="font-weight:600;font-size:12.5px;margin-bottom:4px;">${aktarilan.length} kayıt okudum. İstemediğine dokun:</div>
      <div data-kaydir="aktar" style="max-height:260px;overflow-y:auto;">${aktarilan.map((t, i) => `<div onclick="muzikEkranSec(${i})" style="padding:5px 0;font-size:12.5px;cursor:pointer;opacity:${atilan.has(i) ? 0.45 : 1};">${atilan.has(i) ? "⬜" : "☑️"} ${escapeHtml(t.title ? `${t.title} • ${t.artist}` : t.artist)}</div>`).join("")}</div>
      <div style="display:flex;gap:6px;margin-top:8px;">
        <button class="btn btn-sm btn-music" style="flex:1;" onclick="muzikEkranKaydet(false)" ${aktarildi.zevk ? "disabled" : ""}>${aktarildi.zevk ? "✅ Öğrendim" : "🧠 Zevkimi öğren"}</button>
        <button class="btn btn-sm btn-amber" style="flex:1;" onclick="muzikEkranKaydet(true)" ${aktarildi.favori ? "disabled" : ""}>${aktarildi.favori ? "✅ Favorilerde" : "⭐ Favorilere ekle"}</button>
        <button class="btn btn-sm btn-ghost" onclick="muzikEkranKapat()">✕</button>
      </div>`
    : `<label class="btn btn-sm btn-ghost" style="width:100%;cursor:pointer;">${aktarBusy ? "⏳ Okuyorum..." : "📸 Ekran görüntüsünden öğren (en çok 5)"}
        <input type="file" accept="image/*" multiple style="display:none;" onchange="muzikEkranOku(event)" ${aktarBusy ? "disabled" : ""} /></label>`}
    ${aktarHata ? `<div style="font-size:12px;color:#fda4af;margin-top:6px;">${escapeHtml(aktarHata)}</div>` : ""}
  </div>`;
}

// ================= EŞLEŞME OYUNU =================
// shared.eslesme: turlar. Her kişi yalnız kendi oyunu yazar; oylar firebase.js'te kişi kişi birleşir.
let oyunBusy = "", oyunHata = "";
const turlar = () => (Array.isArray(state.shared.eslesme) ? state.shared.eslesme : []).filter(o => o && !o.deleted && Array.isArray(o.sarkilar) && o.sarkilar.length);
export const sonTur = () => turlar().sort((a, b) => b.id - a.id)[0] || null;
const oyum = (o, p) => o.oy?.[p] || {};
const bitti = (o, p) => Object.keys(oyum(o, p)).length >= o.sarkilar.length;
export function eslesmeSirada() { const o = sonTur(); return Boolean(o && !bitti(o, ben())); }

export async function eslesmeBaslat() {
  if (oyunBusy) return;
  const eski = sonTur();
  if (eski && !(bitti(eski, "alperen") && bitti(eski, "zeynep")) && !confirm("Bu tur bitmedi. Yeni tur başlasın mı?")) return;
  oyunBusy = "🎯 10 şarkı seçiliyor...";
  oyunHata = "";
  stopPlaylistPreview();
  renderMuzik();
  try {
    const es = partnerProfileId();
    const benim = zevkProfili();
    const onun = (state.partnerFavoriler || []).slice(0, 15).map(t => `${t.artist} - ${t.title}`);
    const eskiler = turlar().flatMap(o => o.sarkilar).concat(ortakListe()).slice(0, 50).map(t => `${t.artist} - ${t.title}`);
    const ham = await callGemini([{ text: `Bir çift için müzik eşleşme oyunu hazırla: ikisinin de sevebileceği, çoğunu daha önce duymamış olabilecekleri 16 gerçek şarkı seç. Apple Music Türkiye kataloğunda bulunsun. Türler çeşitli olsun, Türkçe ve yabancı karışsın, sanatçı tekrar etmesin.
${profileDisplayName()} seviyor: ${benim.sanatci.map(x => x.ad).join(", ") || "bilinmiyor"}.
${profileDisplayName(es)} seviyor: ${onun.join(", ") || "bilinmiyor"}.
${benim.engelli.length ? `Yasak sanatçılar: ${benim.engelli.map(x => x.ad).join(", ")}.\n` : ""}${eskiler.length ? `Bunları yazma: ${eskiler.join(", ")}.\n` : ""}SADECE şu JSON'u dön: {"tracks":[{"title":"Şarkı","artist":"Sanatçı","genre":"Tür"}]}` }], true, { preferLite: true, maxOutputTokens: 1600, temperature: 0.8 });
    const aday = (extractJsonObject(ham)?.tracks || []).filter(t => t?.title && t?.artist);
    const { accepted } = await sarkiDogrula(aday, 10, (n) => { oyunBusy = `🎯 Şarkılar hazırlanıyor (${n}/10)...`; renderMuzik(); }, { sesli: true });
    if (accepted.length < 5) throw new Error("Yeterince önizlemeli şarkı bulunamadı, biraz sonra tekrar dene.");
    const id = Date.now();
    const sarkilar = accepted.map(({ reason: _r, mood: _m, ...t }) => ({ ...t, trackId: t.trackId || null }));
    state.shared.eslesme = [{ id, updatedAt: id, baslatan: ben(), sarkilar, oy: {} },
      ...turlar().slice(0, 2), ...turlar().slice(2).map(o => ({ id: o.id, deleted: true, updatedAt: id }))];
    saveLocal();
    pushSharedToCloud(true);
    sendNtfy({ title: "🎯 Eşleşme oyunu", message: `${profileDisplayName()} yeni bir tur açtı: ${sarkilar.length} şarkı seni bekliyor. Müzik > İkimiz`, tags: ["dart"] });
  } catch (err) {
    oyunHata = err?.message === "NO_KEY" ? "Ayarlar'dan Gemini anahtarı eklenmeli." : (err?.message || "Hazırlanamadı.");
  } finally {
    oyunBusy = "";
    renderMuzik();
  }
}

export function eslesmeOy(begendi) {
  const o = sonTur(), p = ben();
  if (!o || bitti(o, p)) return;
  const i = o.sarkilar.findIndex((_, n) => oyum(o, p)[n] === undefined);
  if (!o.oy) o.oy = {};
  o.oy[p] = { ...oyum(o, p), [i]: begendi ? 1 : 0 };
  o.updatedAt = Date.now();
  stopPlaylistPreview();
  if (bitti(o, p)) {
    const es = partnerProfileId();
    sendNtfy({ title: "🎯 Eşleşme oyunu", message: bitti(o, es) ? "İkiniz de bitirdiniz, sonuç hazır!" : `${profileDisplayName()} bitirdi, sıra sende. Müzik > İkimiz`, tags: ["dart"] });
  }
  eslesmeIsle();
  saveLocal();
  pushSharedToCloud(true);
  renderMuzik();
}

// İkisi de bitirince eşleşenler ortak listeye girer. İki telefon aynı anda işlese de kimlik aynı olduğu için tek kayıt kalır.
export function eslesmeIsle() {
  const o = sonTur();
  if (!o || o.islendi || !bitti(o, "alperen") || !bitti(o, "zeynep")) return false;
  o.sarkilar.forEach((t, i) => { if (o.oy.alperen[i] && o.oy.zeynep[i] && !ortakListe().some(c => sarkiAnahtar(c) === sarkiAnahtar(t))) ortagaEkle(t, "Eşleşme"); });
  o.islendi = true;
  o.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  return true;
}

export function eslesmeHtml() {
  const o = sonTur(), p = ben(), es = partnerProfileId();
  let ic = "";
  if (oyunBusy) ic = `<div class="muted" style="font-size:12.5px;">${escapeHtml(oyunBusy)}</div>`;
  else if (o && !bitti(o, p)) {
    const i = o.sarkilar.findIndex((_, n) => oyum(o, p)[n] === undefined), t = o.sarkilar[i], c = calmaDurumu("oyun", i);
    ic = `<div style="display:flex;gap:11px;align-items:center;">
        <div onclick="playTrackPreview(${i},'oyun')" style="position:relative;width:76px;height:76px;border-radius:14px;overflow:hidden;flex-shrink:0;cursor:pointer;background:rgba(255,255,255,0.08);">
          ${t.artwork ? `<img src="${escapeHtml(t.artwork)}" style="width:100%;height:100%;object-fit:cover;" />` : ""}
          <span style="position:absolute;inset:0;background:rgba(0,0,0,0.32);display:flex;align-items:center;justify-content:center;font-size:24px;">${c ? "⏸" : "▶"}</span></div>
        <div style="flex:1;min-width:0;"><div class="muted" style="font-size:11px;">${i + 1} / ${o.sarkilar.length}</div>
          <div style="font-weight:700;font-size:14px;">${escapeHtml(t.title)}</div><div class="muted" style="font-size:12px;">${escapeHtml(t.artist)}</div></div></div>
      <div style="display:flex;gap:8px;margin-top:10px;"><button class="btn btn-ghost" style="flex:1;" onclick="eslesmeOy(false)">👋 Geç</button><button class="btn btn-music" style="flex:1;" onclick="eslesmeOy(true)">❤️ Sevdim</button></div>
      <div class="muted" style="font-size:11px;margin-top:6px;">${bitti(o, es) ? `${profileDisplayName(es)} bitirdi, seni bekliyor.` : "Oylar ikiniz de bitirince açılır."}</div>`;
  } else if (o && !bitti(o, es)) ic = `<div style="font-size:12.5px;">✅ Sen bitirdin. Sıra ${profileDisplayName(es)} tarafında, sonuç o bitirince açılır.</div>`;
  else {
    const ikisi = o ? o.sarkilar.filter((_, i) => o.oy.alperen[i] && o.oy.zeynep[i]) : [];
    ic = `${o ? `<div style="font-size:12.5px;margin-bottom:8px;"><b>Son tur: ${ikisi.length}/${o.sarkilar.length} eşleşme.</b> ${ikisi.length ? `Ortak listeye girdi: ${ikisi.map(t => escapeHtml(t.title)).join(", ")}` : "Bu sefer zevkler ayrı düştü 😄"}</div>` : `<div class="muted" style="font-size:12px;margin-bottom:8px;">Aynı 10 şarkıyı ayrı ayrı dinleyin. İkinizin de sevdiği ortak listeye girer.</div>`}
      <button class="btn btn-sm btn-purple" style="width:100%;" onclick="eslesmeBaslat()">🎯 Yeni tur başlat</button>`;
  }
  return `<div class="card" style="border-color:rgba(139,92,246,0.4);"><div style="font-weight:700;font-size:14px;margin-bottom:8px;">🎯 Eşleşme oyunu</div>${ic}
    ${oyunHata ? `<div style="font-size:12px;color:#fda4af;margin-top:6px;">${escapeHtml(oyunHata)}</div>` : ""}</div>`;
}

// ================= YENİ ÇIKANLAR =================
const YENI = "arslanlife_yeni_cikan";
let yeniBusy = false;
const yeniOku = () => { try { return JSON.parse(localStorage.getItem(`${YENI}_${ben()}`) || "null") || {}; } catch { return {}; } };

export async function yeniCikanTazele() {
  const p = ben(), k = yeniOku();
  const imza = zevkProfili().sanatci.slice(0, 10).map(x => x.k).join("|");
  if (yeniBusy || !imza || itunesBekliyor()) return;
  // Üç günde bir; zevk değiştiyse günde en çok bir kez.
  const gecen = Date.now() - (k.ts || 0);
  if (gecen < (k.imza === imza ? 3 : 1) * 86400000) return;
  yeniBusy = true;
  try {
    const kimlik = k.kimlik || {};
    const liste = [];
    for (const s of zevkProfili().sanatci.slice(0, 10)) {
      if (kimlik[s.k] === undefined) {
        const r = await itunesGetir(`https://itunes.apple.com/search?term=${encodeURIComponent(s.ad)}&country=tr&media=music&entity=musicArtist&limit=3`);
        if (!r.ok) return;
        // Yalnız adı birebir tutan sanatçı; benzer adlı başka birinin albümü gösterilmesin.
        kimlik[s.k] = r.results.find(x => sanatciAnahtar({ artist: x.artistName }) === s.k)?.artistId || 0;
        await new Promise(z => setTimeout(z, 700));
      }
      if (kimlik[s.k]) liste.push(kimlik[s.k]);
    }
    const sinir = Date.now() - 60 * 86400000, cikan = [];
    for (const id of liste) {
      const r = await itunesGetir(`https://itunes.apple.com/lookup?id=${id}&country=tr&entity=album&limit=6&sort=recent`);
      if (!r.ok) return;
      r.results.filter(x => x.wrapperType === "collection" && Date.parse(x.releaseDate) > sinir && !cikan.some(y => y.id === x.collectionId)).forEach(x => cikan.push({
        id: x.collectionId, ad: metin(x.collectionName, 90), sanatci: metin(x.artistName, 60), tarih: x.releaseDate.slice(0, 10), n: Number(x.trackCount) || 0, kapak: x.artworkUrl100 || "", url: x.collectionViewUrl || ""
      }));
      await new Promise(z => setTimeout(z, 700));
    }
    cikan.sort((a, b) => b.tarih.localeCompare(a.tarih));
    localStorage.setItem(`${YENI}_${p}`, JSON.stringify({ ts: Date.now(), imza, kimlik, cikan: cikan.slice(0, 12) }));
    renderMuzik();
  } catch (e) {
    console.warn("Yeni çıkanlar:", e);
  } finally {
    yeniBusy = false;
  }
}

export function yeniCikanHtml() {
  const l = (yeniOku().cikan || []).slice(0, 6);
  if (!l.length) return "";
  const tarih = (iso) => iso > todayISO() ? `${new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "short" })} çıkacak` : new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });
  return `<div class="card"><div style="font-weight:700;font-size:13.5px;margin-bottom:6px;">🆕 Sevdiklerinden yeni çıkanlar</div>
    ${l.map(x => `<a href="${escapeHtml(x.url)}" target="_blank" rel="noopener" style="display:flex;gap:9px;align-items:center;padding:6px 0;text-decoration:none;color:inherit;">
      ${x.kapak ? `<img src="${escapeHtml(x.kapak)}" loading="lazy" style="width:40px;height:40px;border-radius:8px;object-fit:cover;flex-shrink:0;" />` : ""}
      <div style="flex:1;min-width:0;"><div style="font-weight:600;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(x.ad)}</div><div class="muted" style="font-size:11px;">${escapeHtml(x.sanatci)} • ${tarih(x.tarih)}${x.n > 1 ? ` • ${x.n} şarkı` : ""}</div></div></a>`).join("")}</div>`;
}
