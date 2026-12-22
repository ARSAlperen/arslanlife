// Müzik ekranının kendiliğinden çalışan kısmı: açılıştaki hazır liste, favori grupları,
// DJ ile konuşma, haftalık liste ve bebeğin ninnisi. Zevk hafızası dj.js, liste üretimi muzik.js içindedir.
import { state, saveLocal, escapeHtml, todayISO, profileDisplayName } from "./state.js?v=8.17.0";
import { pushPersonalToCloud, pushSharedToCloud, profilHazir } from "./firebase.js?v=8.17.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.17.0";
import { showToast } from "./ui.js?v=8.17.0";
import { getProfileGoal } from "./beslenme.js?v=8.17.0";
import { addDaysISO } from "./antrenor.js?v=8.17.0";
import { zevk, zevkIstemi, engelliMi } from "./dj.js?v=8.17.0";
import { unutulanHtml } from "./kayit.js?v=8.17.0";
import {
  renderMuzik, sarkiAnahtar, sarkiDogrula, listeKuruluyor, kurulumNotu, listeAc, listeAktar, secMuzik, generateMusicRecommendations, antrenmanPlani, calmaDurumu
} from "./muzik.js?v=8.17.0";

const metin = (v, n) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);
const satir = (t) => `${t.artist} - ${t.title}`;
const bekle = (ms) => new Promise(r => setTimeout(r, ms));
const adaylar = (l) => (Array.isArray(l) ? l : []).filter(t => t && t.title && t.artist).map(t => ({ ...t, title: metin(t.title, 90), artist: metin(t.artist, 70), genre: metin(t.genre, 40), reason: metin(t.reason, 90) }));
const enerjiOku = (v) => Math.max(1, Math.min(5, Math.round(Number(v)) || 3));

// ================= FAVORİ GRUPLARI =================
// Her favoriye bir kez enerji (1-5) ve tür grubu yazılır: t.enerji, t.grup.
const GRUPLAR = {
  Pop: "🎤", "Dans / Elektronik": "🎛️", "Rock / Metal": "🎸", "Rap / R&B": "🔥", "Epik / Folk": "⚔️", "Akustik / Caz": "🎻", Diğer: "🎵"
};
const TUR_KURAL = [
  [/metal|rock|punk|grunge/, "Rock / Metal"], [/rap|hip.?hop|r&b|trap|soul|drill/, "Rap / R&B"], [/viking|nordic|folk|epic|soundtrack|world|halk/, "Epik / Folk"],
  [/dance|house|electro|edm|techno|trance|disco|phonk|synth/, "Dans / Elektronik"], [/acoustic|akustik|jazz|caz|blues|classical|klasik|piano|ambient/, "Akustik / Caz"], [/pop/, "Pop"]
];
const turdenGrup = (g) => TUR_KURAL.find(([r]) => r.test(String(g || "").toLowerCase()))?.[1] || "Diğer";
const grupOku = (t) => (GRUPLAR[t.grup] ? t.grup : turdenGrup(t.genre));
let taniCalisiyor = false;

export async function favoriTani() {
  if (taniCalisiyor || !state.config.geminiKey || !profilHazir() || navigator.onLine === false) return;
  taniCalisiyor = true;
  let yazilan = 0;
  try {
    for (let tur = 0; tur < 5; tur++) {
      const l = (state.music?.favorites || []).filter(t => t.title && !t.enerji).slice(0, 40);
      if (!l.length) break;
      const ham = await callGemini([{ text: `Şarkıları sınıflandır. enerji: 1 çok sakin, 3 orta, 5 çok hareketli. grup şunlardan biri: ${Object.keys(GRUPLAR).join(", ")}.
${l.map((t, i) => `${i}. ${satir(t)}${t.genre ? ` (${t.genre})` : ""}`).join("\n")}
SADECE şu JSON'u dön: {"s":[[sıra,enerji,"grup"]]}` }], true, { preferLite: true, fast: true, maxOutputTokens: 1600, temperature: 0.1 });
      const cevap = new Map((extractJsonObject(ham)?.s || []).filter(Array.isArray).map(x => [Number(x[0]), x]));
      if (!cevap.size) break;
      l.forEach((eski, i) => {
        const t = state.music.favorites.find(x => x.id === eski.id), c = cevap.get(i);
        if (!t) return;
        // Cevapta atlanan şarkı orta enerjiyle yazılır, her açılışta yeniden sorulmasın.
        t.enerji = enerjiOku(c?.[1]);
        t.grup = GRUPLAR[c?.[2]] ? c[2] : turdenGrup(t.genre);
        yazilan++;
      });
      saveLocal();
    }
  } catch (e) {
    console.warn("Favori grupları:", e);
  } finally {
    taniCalisiyor = false;
    if (yazilan) { pushPersonalToCloud(); renderMuzik(); }
  }
}

const SUZGEC = { "🔥 Hareketli": (t) => t.enerji >= 4, "🌙 Sakin": (t) => t.enerji && t.enerji <= 2 };
export function favoriSuzgecleri(favs) {
  const l = [
    ...Object.entries(SUZGEC).map(([k, f]) => ({ k, ad: k, n: favs.filter(f).length })),
    ...Object.entries(GRUPLAR).map(([k, ikon]) => ({ k, ad: `${ikon} ${k}`, n: favs.filter(t => grupOku(t) === k).length }))
  ].filter(x => x.n);
  return l.length > 1 ? l : [];
}
export const favoriUyar = (t, k) => (SUZGEC[k] ? Boolean(SUZGEC[k](t)) : grupOku(t) === k);

// ================= AÇILIŞTAKİ HAZIR LİSTE =================
const ENERJI = { Antrenman: [4, 5], Enerjik: [4, 5], Yolculuk: [3, 5], Odaklanma: [1, 3], Sakin: [1, 2], Akşam: [2, 3] };
export function enerjiUyar(t, mood) {
  if (!t.enerji) return t.mood === mood;
  const [a, b] = mood === "Antrenman" && getProfileGoal().pregnant ? [2, 4] : ENERJI[mood] || [1, 5];
  return t.enerji >= a && t.enerji <= b;
}

// Saat ve günün programına göre şu an için tek öneri.
export function simdiNe(d = new Date()) {
  const h = d.getHours(), haftaSonu = [0, 6].includes(d.getDay());
  if (state.spor.activeSession) return { mood: "Antrenman", ikon: "🏋️", ad: "Antrenman" };
  if (h < 5 || h >= 23) return { mood: "Sakin", ikon: "🌙", ad: "Gece" };
  if (h < 11) return haftaSonu ? { mood: "Sakin", ikon: "☕", ad: "Hafta sonu kahvaltısı" } : { mood: "Enerjik", ikon: "☀️", ad: "Güne başlarken" };
  if (h < 17) return haftaSonu ? { mood: "Enerjik", ikon: "🌤️", ad: "Hafta sonu" } : { mood: "Odaklanma", ikon: "🎯", ad: "Çalışırken" };
  if (h < 20) {
    const p = antrenmanPlani();
    if (!p.gebe && p.ad !== "Antrenman" && !state.spor.history.some(x => x.date === todayISO())) return { mood: "Antrenman", ikon: "🏋️", ad: `Bugün ${p.ad}` };
    return { mood: "Yolculuk", ikon: "🚗", ad: "Eve dönüş" };
  }
  return { mood: "Akşam", ikon: "🍷", ad: "Akşam" };
}

const karma = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
let karistir = 0;
// Yapay zekâ beklemeden, eldeki sevilen şarkılardan kurulur.
export function hazirListe(an = simdiNe()) {
  const m = state.music;
  if (an.mood === "Antrenman" && m.antrenmanGunu === todayISO() && m.lastRecs.some(t => t.bolum)) return m.lastRecs;
  const kotu = new Set(m.disliked.map(sarkiAnahtar)), gorulen = new Set();
  const uygun = (t) => { const k = sarkiAnahtar(t); return !kotu.has(k) && !gorulen.has(k) && !engelliMi(t) && gorulen.add(k); };
  const sira = (l) => l.filter(uygun).map(t => [karma(`${todayISO()}${an.mood}${karistir}${sarkiAnahtar(t)}`), t]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const fav = sira(m.favorites.filter(t => enerjiUyar(t, an.mood)));
  const diger = sira([...(m.haftalik?.sarkilar || []).filter(t => enerjiUyar(t, an.mood)), ...[...m.savedPlaylists, ...m.history].filter(x => x.mood === an.mood).flatMap(x => x.tracks || [])]).map(({ bolum: _b, ...t }) => t);
  // Üçte ikisi favori, kalanı daha önce kurulan uygun listelerden.
  const l = [...fav.slice(0, Math.max(10, 15 - diger.length)), ...diger].slice(0, 15);
  return l.length >= 6 ? l : [];
}
export function hazirKaristir() { karistir++; renderMuzik(); }
export function hazirBaslat(aktar) {
  const an = simdiNe(), l = hazirListe(an);
  if (!l.length) { hazirKur(); return; }
  const ad = l === state.music.lastRecs ? state.music.lastPlaylistTitle : `${an.ikon} ${an.ad}`;
  if (l !== state.music.lastRecs) listeAc(ad, l);
  if (aktar) listeAktar(ad, l);
}
export function hazirKur() {
  if (listeKuruluyor()) return;
  secMuzik(simdiNe().mood);
  generateMusicRecommendations();
}

export function hazirHtml() {
  const an = simdiNe(), l = hazirListe(an), h = haftalikGuncel();
  const kapak = l.map(t => t.artwork).filter(Boolean).slice(0, 4);
  return `<div class="card" style="background:linear-gradient(135deg,rgba(236,72,153,0.16),rgba(139,92,246,0.16));border-color:rgba(236,72,153,0.3);">
    <div style="display:flex;gap:12px;align-items:center;">
      ${kapak.length === 4 ? `<div style="width:60px;height:60px;border-radius:12px;overflow:hidden;flex-shrink:0;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;">${kapak.map(u => `<img src="${escapeHtml(u)}" style="width:100%;height:100%;object-fit:cover;" />`).join("")}</div>` : `<div style="font-size:34px;">${an.ikon}</div>`}
      <div style="flex:1;min-width:0;">
        <div class="muted" style="font-size:11.5px;">Şu an için</div>
        <div style="font-weight:800;font-size:17px;">${kapak.length === 4 ? `${an.ikon} ` : ""}${escapeHtml(an.ad)}</div>
        <div class="muted" style="font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${l.length ? `${l.length} şarkı • ${escapeHtml([...new Set(l.map(t => t.artist))].slice(0, 3).join(", "))}` : "Bu saate uygun kayıtlı şarkın az"}</div>
      </div>
      ${l.length && !l.some(t => t.bolum) ? `<button class="btn btn-xs btn-ghost" style="font-size:15px;padding:8px 10px;" onclick="hazirKaristir()" title="Karıştır">🔀</button>` : ""}
    </div>
    ${listeKuruluyor() ? `<button class="btn btn-music" style="margin-top:12px;" disabled>${escapeHtml(kurulumNotu())}</button>`
    : l.length ? `<button class="btn btn-music" style="margin-top:12px;font-size:16px;" onclick="hazirBaslat(true)">▶️ Başlat</button>
      <div style="display:flex;gap:8px;margin-top:8px;">
        <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="hazirBaslat(false)">📃 Listeyi gör</button>
        <button class="btn btn-sm btn-ghost" style="flex:1;" onclick="hazirKur()">✨ Yeni şarkılarla</button>
      </div>`
    : `<button class="btn btn-music" style="margin-top:12px;font-size:16px;" onclick="hazirKur()">✨ Bana liste kur</button>`}
    ${h ? `<div onclick="haftalikAc()" class="row" style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.1);cursor:pointer;">
      <div style="font-size:13px;font-weight:600;">📅 Haftanın ${h.sarkilar.length} şarkısı hazır</div><span class="muted" style="font-size:12px;">Aç ›</span></div>` : ""}
    ${unutulanHtml()}
  </div>`;
}

// ================= DJ İLE KONUŞMA =================
let sozBusy = false, sozCevap = "";
export async function djSoyle() {
  const el = document.getElementById("djSoz"), soz = metin(el?.value, 300);
  const liste = state.music.lastRecs;
  if (!soz || sozBusy || listeKuruluyor() || !liste.length) return;
  if (!state.config.geminiKey) { showToast("Ayarlar'dan Gemini anahtarı eklenmeli.", { type: "error" }); return; }
  sozBusy = true;
  sozCevap = "";
  renderMuzik();
  try {
    const bolumlu = liste.some(t => t.bolum);
    const ham = await callGemini([{ text: `Sen DJ YK'sın. "${state.music.lastPlaylistTitle}" listesini dinleyicinin isteğine göre DÜZELT, baştan kurma. İsteğin dokunmadığı şarkılar kalsın.
Liste:
${liste.map((t, i) => `${i}. ${satir(t)}${t.genre ? ` (${t.genre})` : ""}${t.bolum ? ` [${t.bolum}]` : ""}`).join("\n")}
Dinleyicinin isteği: "${soz}"
${zevkIstemi()}
Kurallar:
- cikar: çıkacak şarkıların sıra numaraları.
- ekleAdet: kaç yeni şarkı girecek. Kullanıcı sayı söylemediyse çıkardığın kadar.
- ekle: ekleAdet'in iki katı aday (bazıları katalogda bulunamayabilir). Yalnız Apple Music Türkiye'de gerçekten olan şarkılar, listedekileri tekrar yazma.${bolumlu ? " Her adaya bolum yaz: isinma, agir ya da sakin." : ""}
- sira: kullanıcı sıralamayı değiştirmek isterse kalan şarkıların yeni sırası, istemezse boş.
- kural: kullanıcı "bir daha", "hep", "asla" gibi kalıcı bir istek söylediyse tek kısa cümle, yoksa boş.
- cevap: ne yaptığını söyleyen en çok 15 kelimelik Türkçe cümle.
SADECE şu JSON'u dön: {"cikar":[0],"ekleAdet":0,"ekle":[{"title":"","artist":"","genre":"","reason":""${bolumlu ? ',"bolum":"agir"' : ""}}],"sira":[],"kural":"","cevap":""}` }], true, { fast: true, maxOutputTokens: 2200, temperature: 0.6 });
    const c = extractJsonObject(ham);
    if (!c) throw new Error("DJ'in cevabı okunamadı, tekrar dene.");
    // Beklerken liste değiştiyse eski sıra numaraları yanlış şarkıya denk gelir.
    if (state.music.lastRecs.map(t => t.id).join() !== liste.map(t => t.id).join()) throw new Error("Liste bu arada değişti, tekrar söyle.");
    const cikar = new Set((c.cikar || []).map(Number).filter(i => liste[i]));
    const var_ = new Set(liste.map(sarkiAnahtar));
    const aday = adaylar(c.ekle).filter(t => !var_.has(sarkiAnahtar(t)));
    const adet = Math.max(0, Math.min(15, Math.round(Number(c.ekleAdet)) || 0));
    let yeni = [];
    if (adet && aday.length) {
      const { accepted } = await sarkiDogrula(aday, adet);
      yeni = accepted.filter(t => !var_.has(sarkiAnahtar(t)));
    }
    const eski = [...liste], eskiKural = [...zevk().kurallar];
    const sira = [...new Set((c.sira || []).map(Number))].filter(i => liste[i] && !cikar.has(i));
    const kalan = [...sira, ...liste.map((_, i) => i).filter(i => !cikar.has(i) && !sira.includes(i))].map(i => liste[i]);
    let son = [...kalan, ...yeni];
    if (bolumlu) {
      const B = ["isinma", "agir", "sakin"];
      yeni.forEach(t => { const b = aday.find(a => sarkiAnahtar(a) === sarkiAnahtar(t))?.bolum; t.bolum = B.includes(b) ? b : "agir"; });
      son = B.flatMap(b => son.filter(t => (B.includes(t.bolum) ? t.bolum : "agir") === b));
    } else if (yeni.length && !sira.length) {
      // Yeni şarkılar sona yığılmasın, listeye dağılsın.
      son = [...kalan];
      yeni.forEach((t, i) => son.splice(Math.round((i + 1) * (son.length + 1) / (yeni.length + 1)), 0, t));
    }
    if (!son.length) throw new Error("Bu istek listeyi boşaltıyordu, olduğu gibi bıraktım.");
    const kural = metin(c.kural, 120);
    if (kural && !zevk().kurallar.includes(kural)) zevk().kurallar = [kural, ...zevk().kurallar].slice(0, 10);
    listeYaz(son);
    sozCevap = `${metin(c.cevap, 160) || "Listeyi güncelledim."}${adet && yeni.length < adet ? ` (${adet} yerine ${yeni.length} yeni şarkı bulabildim.)` : ""}`;
    if (document.getElementById("djSoz")) document.getElementById("djSoz").value = "";
    showToast(`🎧 ${cikar.size ? `${cikar.size} şarkı çıktı` : ""}${cikar.size && yeni.length ? ", " : ""}${yeni.length ? `${yeni.length} şarkı girdi` : ""}${!cikar.size && !yeni.length ? "Liste güncellendi" : ""}`, {
      duration: 6000, undoLabel: "Geri Al", onUndo: () => { zevk().kurallar = eskiKural; sozCevap = ""; listeYaz(eski); renderMuzik(); }
    });
  } catch (e) {
    sozCevap = `⚠️ ${e.message || "Olmadı, tekrar dene."}`;
  } finally {
    sozBusy = false;
    renderMuzik();
  }
}
function listeYaz(l) {
  state.music.lastRecs = l;
  const h = state.music.history[0];
  if (h && h.title === state.music.lastPlaylistTitle) h.tracks = [...l];
  saveLocal();
  pushPersonalToCloud();
}
export const djSozTemizle = () => { sozCevap = ""; };
export function djSozHtml() {
  return `<div style="margin-bottom:10px;">
    <div style="display:flex;gap:8px;">
      <input id="djSoz" placeholder="DJ'e söyle: 90'lardan iki tane kat" style="margin-bottom:0;flex:1;min-width:0;" onkeydown="if(event.key==='Enter')djSoyle()" ${sozBusy ? "disabled" : ""} />
      <button class="btn btn-sm btn-purple" style="flex-shrink:0;" onclick="djSoyle()" ${sozBusy ? "disabled" : ""}>${sozBusy ? "⏳" : "Söyle"}</button>
    </div>
    ${sozCevap ? `<div style="font-size:12px;color:#c4b5fd;margin-top:6px;">🎛️ ${escapeHtml(sozCevap)}</div>` : ""}
  </div>`;
}
export function djKuralSil(i) {
  zevk().kurallar.splice(i, 1);
  saveLocal();
  pushPersonalToCloud();
  renderMuzik();
}

// ================= HAFTALIK LİSTE =================
// music.haftalik: { hafta: pazartesi ISO, sarkilar, tepki: {şarkıAnahtarı: olay} }
const pazartesi = () => { const t = todayISO(); return addDaysISO(t, -((new Date(`${t}T12:00:00`).getDay() + 6) % 7)); };
const haftalikGuncel = () => (state.music.haftalik?.hafta === pazartesi() && state.music.haftalik.sarkilar?.length ? state.music.haftalik : null);
let haftaBusy = false;

export async function haftalikKur() {
  const m = state.music;
  if (haftaBusy || haftalikGuncel() || !state.config.geminiKey || !profilHazir() || navigator.onLine === false) return;
  if ((m.favorites.length + zevk().ornek.length) < 5) return;
  haftaBusy = true;
  try {
    const onceki = m.haftalik, fav = new Set(m.favorites.map(sarkiAnahtar));
    const durum = (t) => (fav.has(sarkiAnahtar(t)) ? "tuttu" : onceki?.tepki?.[sarkiAnahtar(t)]);
    const iyi = (onceki?.sarkilar || []).filter(t => ["tuttu", "dinledi", "dinlediGercek", "benzer", "gonderdi"].includes(durum(t)));
    const kotu = (onceki?.sarkilar || []).filter(t => ["gecti", "gectiGercek", "degistirdi", "istemedi"].includes(durum(t)));
    const var_ = new Set([...m.favorites, ...m.disliked, ...(onceki?.sarkilar || [])].map(sarkiAnahtar));
    const ham = await callGemini([{ text: `Sen DJ YK'sın. Dinleyiciye bu haftanın 20 şarkılık kişisel listesini kuruyorsun. 28 aday ver: yarısı sevdiklerine çok yakın (tur: "yakin"), yarısı aynı ruhta ama muhtemelen hiç duymadığı isimler (tur: "kesif"). İkisini karışık sırala.
${zevkIstemi()}
Son sevdikleri (bunları koyma, zevki anlamak için): ${m.favorites.slice(0, 25).map(satir).join(", ")}.
${iyi.length ? `Geçen haftanın listesinden sevdikleri, bu yönü artır: ${iyi.map(satir).join(", ")}.` : ""}
${kotu.length ? `Geçen haftadan geçtikleri, bu yönden uzak dur: ${kotu.map(satir).join(", ")}.` : ""}
${onceki?.sarkilar?.length ? `Bunları tekrar yazma: ${onceki.sarkilar.map(satir).join(", ")}.` : ""}
${getProfileGoal().pregnant ? "Dinleyici hamile: sert ve agresif şarkı koyma." : ""}
Yalnız Apple Music Türkiye'de gerçekten olan şarkılar. Her sanatçıdan en çok 1. reason en çok 6 kelime. enerji 1-5.
SADECE şu JSON'u dön: {"tracks":[{"title":"","artist":"","genre":"","reason":"","tur":"yakin","enerji":3}]}` }], true, { preferLite: true, fast: true, maxOutputTokens: 3600, temperature: 0.8 });
    const aday = adaylar(extractJsonObject(ham)?.tracks).filter(t => !var_.has(sarkiAnahtar(t)));
    while (listeKuruluyor()) await bekle(2000);
    const { accepted } = await sarkiDogrula(aday, 20);
    const sarkilar = accepted.filter(t => !var_.has(sarkiAnahtar(t))).map(t => {
      const a = aday.find(x => sarkiAnahtar(x) === sarkiAnahtar(t)), { mood: _m, ...k } = t;
      return { ...k, enerji: enerjiOku(a?.enerji), reason: `${a?.tur === "kesif" ? "🧭 Keşif" : "💜 Sana yakın"}${t.reason ? ` • ${t.reason}` : ""}` };
    });
    if (sarkilar.length < 8) return; // katalog cevap vermedi, sonraki açılışta yeniden denenir
    state.music.haftalik = { hafta: pazartesi(), sarkilar, tepki: {} };
    saveLocal();
    pushPersonalToCloud();
    renderMuzik();
  } catch (e) {
    console.warn("Haftalık liste:", e);
  } finally {
    haftaBusy = false;
  }
}
export function haftalikAc() {
  const h = haftalikGuncel();
  if (!h) return;
  listeAc(`📅 Haftanın Listesi (${new Date(`${h.hafta}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })})`, h.sarkilar);
}

// ================= BEBEĞİN NİNNİSİ =================
// shared.ninni: { id, ...şarkı, ekleyen, updatedAt, deleted }. firebase.js mergeById ile birleşir.
const NINNI_EN_COK = 5;
export const ninniListe = () => (Array.isArray(state.shared.ninni) ? state.shared.ninni : []).filter(t => t && !t.deleted && t.title);
export const ninniVar = () => Boolean(state.shared.pregnancy?.startDate) || ninniListe().length > 0;
let oneri = [], ninniBusy = false;
export const ninniOneriListe = () => oneri;

export function ninniEkle(track) {
  if (!track) return;
  const l = ninniListe();
  if (l.some(t => sarkiAnahtar(t) === sarkiAnahtar(track))) { showToast("🌙 Zaten ninni listesinde.", { type: "info" }); return; }
  if (l.length >= NINNI_EN_COK) { showToast(`Bebek az sayıda melodiyi tanır, en çok ${NINNI_EN_COK} şarkı. Önce birini çıkar.`, { type: "info", duration: 4500 }); return; }
  const id = `ninni_${sarkiAnahtar(track)}`;
  const kayit = { id, title: track.title, artist: track.artist, artwork: track.artwork || "", previewUrl: track.previewUrl || "", appleUrl: track.appleUrl || "", durationMs: track.durationMs || 210000, exportQuery: track.exportQuery || satir(track), ekleyen: profileDisplayName(), updatedAt: Date.now(), deleted: false };
  state.shared.ninni = [...(state.shared.ninni || []).filter(t => t.id !== id), kayit];
  oneri = oneri.filter(t => t !== track);
  ninniYaz();
  showToast(`🌙 "${track.title}" ninni listesine eklendi.`, { type: "success" });
}
export const ninniOneriEkle = (i) => ninniEkle(oneri[i]);
export function ninniSil(id) {
  state.shared.ninni = (state.shared.ninni || []).map(t => (t.id === id ? { id, deleted: true, updatedAt: Date.now() } : t));
  ninniYaz();
}
function ninniYaz() { saveLocal(); pushSharedToCloud(); renderMuzik(); }
export async function ninniOner() {
  if (ninniBusy) return;
  if (!state.config.geminiKey) { showToast("Ayarlar'dan Gemini anahtarı eklenmeli.", { type: "error" }); return; }
  ninniBusy = true;
  renderMuzik();
  try {
    const var_ = new Set([...ninniListe(), ...oneri].map(sarkiAnahtar));
    const ham = await callGemini([{ text: `Doğacak bebeklerine her akşam kısık sesle çalacakları melodiyi seçen bir çifte 10 aday öner. Hepsi sade ve tekrar eden melodili, sakin, 60-80 BPM. Yarısı Türkçe ninni ya da yumuşak Türkçe şarkı, yarısı piyano ya da müzik kutusu. Yalnız Apple Music Türkiye'de gerçekten olan kayıtlar.
${var_.size ? `Bunları yazma: ${[...ninniListe(), ...oneri].map(satir).join(", ")}.` : ""}
SADECE şu JSON'u dön: {"tracks":[{"title":"","artist":"","genre":"","reason":"en çok 6 kelime"}]}` }], true, { fast: true, maxOutputTokens: 1200, temperature: 0.8 });
    const { accepted } = await sarkiDogrula(adaylar(extractJsonObject(ham)?.tracks).filter(t => !var_.has(sarkiAnahtar(t))), 5);
    if (!accepted.length) throw new Error("Katalogda uygun ninni bulunamadı, tekrar dene.");
    oneri = accepted;
  } catch (e) {
    showToast(e.message, { type: "error" });
  } finally {
    ninniBusy = false;
    renderMuzik();
  }
}
export const ninniAktar = () => listeAktar("ArslanLife Ninni", ninniListe());

export function ninniHtml() {
  if (!ninniVar()) return "";
  const l = ninniListe();
  const sira = (t, i, mod, dugme) => `<div class="row" style="padding:7px 0;border-top:1px solid rgba(255,255,255,0.07);gap:8px;">
    <button class="btn btn-xs btn-ghost" onclick="playTrackPreview(${i},'${mod}')">${calmaDurumu(mod, i) ? "⏸" : "▶"}</button>
    <div style="flex:1;min-width:0;"><div style="font-weight:600;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.title)}</div>
      <div class="muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(t.artist)}${t.ekleyen ? ` • ${escapeHtml(t.ekleyen)}` : ""}</div></div>${dugme}</div>`;
  return `<div class="card">
    <div class="row" style="margin-bottom:4px;"><div style="font-weight:700;font-size:14px;">🌙 Bebeğin ninnisi</div>${l.length ? `<button class="btn btn-xs btn-purple" onclick="ninniAktar()">🍎 Aktar</button>` : ""}</div>
    <div class="muted" style="font-size:11.5px;margin-bottom:6px;">3-4 sakin parça seçin, akşamları odada kısık sesle çalın. Kulaklık ya da hoparlör karna konmaz.</div>
    ${l.map((t, i) => sira(t, i, "ninni", `<button class="btn btn-xs btn-ghost" onclick="ninniSil(decodeURIComponent('${encodeURIComponent(t.id).replace(/'/g, "%27")}'))" title="Çıkar">✕</button>`)).join("")}
    ${oneri.length ? `<div class="muted" style="font-size:11.5px;margin-top:8px;">Öneriler</div>${oneri.map((t, i) => sira(t, i, "ninniOneri", `<button class="btn btn-xs btn-amber" onclick="ninniOneriEkle(${i})" title="Ekle">＋</button>`)).join("")}` : ""}
    <button class="btn btn-sm btn-ghost" style="width:100%;margin-top:8px;" onclick="ninniOner()" ${ninniBusy ? "disabled" : ""}>${ninniBusy ? "⏳ Arıyorum..." : "✨ Ninni öner"}</button>
  </div>`;
}
