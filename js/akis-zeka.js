// Akış & Okuma Zekâsı (uçuş paketi, sesli özet, kitap ↔ film):
// - 35/#11 + 100/#28: EN Kelime Defteri + SM-2 Aralıklı Tekrar (yalnızca günü gelen varsa 1 hap)
// - 35/#12: Uçuş Öncesi Çevrimdışı Paket (kullanıcıya kaç kart istediğini sorar: 50/100/150/Özel + MB)
// - 100/#21: Satır Vurgulama & Kenar Notu (mevcut Akış kart detayında)
// - 100/#27: Uzun Kart 5 dk Sesli Özet (mevcut kart detayında tek buton)
// - 100/#29: Kitap ↔ Film Uyarlama Bağı (mevcut Kitap ve Film detay pencerelerinde 1 satır)
import { state, saveLocal, todayISO, escapeHtml } from "./state.js?v=9.63.0";
import { pushPersonalToCloud } from "./firebase.js?v=9.63.0";
import { showToast, haptic } from "./ui.js?v=9.63.0";

const UCUS_KEY = "arslanlife_ucus_paket_v1";

let _kanca = { kartBul: () => null, tumKartlar: () => [], detayAc: () => {}, detayYukle: async () => {}, yenile: () => {}, ekranaGit: () => {} };

export function azKancaKur(kanca = {}) {
  _kanca = { ..._kanca, ...kanca };
}

function azVeri() {
  if (!state.akis) state.akis = {};
  if (!state.akis.zeka || typeof state.akis.zeka !== "object") {
    state.akis.zeka = {
      kelimeler: [],     // [{ id, word, anlam, ornek, ef, interval, reps, nextDue }]
      notlar: {},        // { [cardId]: [{ text, note, ts }] }
      vurucuArsiv: [],   // [{ id, title, source, category, score, gun, ts }]
      okunanlar: []      // [{ id, category, source, ts }] (son 30 okuma)
    };
  }
  const z = state.akis.zeka;
  if (!Array.isArray(z.kelimeler)) z.kelimeler = [];
  if (!z.notlar || typeof z.notlar !== "object") z.notlar = {};
  if (!Array.isArray(z.vurucuArsiv)) z.vurucuArsiv = [];
  if (!Array.isArray(z.okunanlar)) z.okunanlar = [];
  return z;
}

// ================= 35/#12 UÇUŞ ÖNCESİ ÇEVRİMDIŞI PAKET =================
export function azUcusPaketOku() {
  try {
    const raw = localStorage.getItem(UCUS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return Array.isArray(p?.cards) && p.cards.length ? p : null;
  } catch { return null; }
}

export function azUcusPaketAc() {
  const tum = _kanca.tumKartlar();
  const mevcut = azUcusPaketOku();
  const mb = (n) => ((Math.min(n, Math.max(1, tum.length)) * 24) / 1024).toFixed(1);
  azModalAc("✈️ Uçuş Öncesi Çevrimdışı Paket", `
    <div class="muted" style="font-size:12.5px;margin-bottom:10px;">
      İnternet yokken Akış otomatik bu paketten açılır. Kaç kartı cihaz belleğine indirelim? (Mevcut havuz: <b>${tum.length}</b> kart)
    </div>
    ${mevcut ? `<div class="bz-disari-soru" style="margin-bottom:10px;"><span>📦 Cihazda <b>${mevcut.cards.length} kart</b> hazır (${mevcut.gun})</span><button type="button" class="btn btn-xs btn-ghost" onclick="azUcusPaketSil()">Sil</button></div>` : ""}
    <div class="grid-2" style="gap:6px;margin-bottom:10px;">
      <button type="button" class="btn btn-sm btn-cyan" onclick="azUcusPaketIndir(50)">50 kart (~${mb(50)} MB)</button>
      <button type="button" class="btn btn-sm btn-cyan" onclick="azUcusPaketIndir(100)">100 kart (~${mb(100)} MB)</button>
      <button type="button" class="btn btn-sm btn-cyan" onclick="azUcusPaketIndir(150)">150 kart (~${mb(150)} MB)</button>
      <button type="button" class="btn btn-sm btn-ghost" onclick="azUcusPaketIndir(${tum.length || 200})">Hepsi (${tum.length})</button>
    </div>
    <div class="row" style="gap:6px;">
      <input id="azUcusOzelSayi" type="number" min="10" max="500" placeholder="Özel sayı (örn. 80)" style="margin:0;flex:1;" />
      <button type="button" class="btn btn-sm btn-purple" onclick="azUcusPaketIndir(Number(document.getElementById('azUcusOzelSayi')?.value || 60))">İndir</button>
    </div>
  `);
}

export async function azUcusPaketIndir(adet = 100) {
  const n = Math.max(10, Math.min(500, Number(adet) || 100));
  if (!_kanca.tumKartlar().length) return showToast("İndirilecek kart henüz yüklenmedi.");
  showToast("✈️ İndiriliyor, ekranı açık tut.");
  await _kanca.detayYukle(); // tam metin ayrı dosyada durur
  const secilen = _kanca.tumKartlar().slice(0, n).map(({ en, _sharedMeta, ...c }) => c);
  let paket = { gun: todayISO(), ts: Date.now(), cards: secilen };
  while (paket.cards.length >= 10) {
    try {
      localStorage.setItem(UCUS_KEY, JSON.stringify(paket));
      const foto = await azFotoIndir(paket.cards);
      haptic("success");
      showToast(`✈️ ${paket.cards.length} kart ve ${foto} fotoğraf telefona indi.`, { type: "success" });
      azModalKapat();
      return;
    } catch {
      paket.cards = paket.cards.slice(0, Math.floor(paket.cards.length * 0.8));
    }
  }
  showToast("Cihaz belleği dolu, daha az kart seçebilirsin.", { type: "error" });
}

// Fotoğraflar ayrı önbelleğe iner; sw.js internet yokken oradan verir.
const FOTO = "arslanlife-ucus";
async function azFotoIndir(kartlar) {
  if (!("caches" in window)) return 0;
  await caches.delete(FOTO);
  const depo = await caches.open(FOTO), adresler = [...new Set(kartlar.map(c => c.image).filter(u => /^https:/.test(u || "")))];
  let n = 0;
  for (let i = 0; i < adresler.length; i += 6) {
    await Promise.all(adresler.slice(i, i + 6).map(async (u) => {
      try { await depo.put(u, await fetch(u, { mode: "no-cors", referrerPolicy: "no-referrer" })); n++; } catch {}
    }));
  }
  return n;
}

export function azUcusPaketSil() {
  localStorage.removeItem(UCUS_KEY);
  if ("caches" in window) caches.delete(FOTO);
  haptic("light");
  showToast("✈️ Çevrimdışı uçuş paketi silindi.");
  azModalKapat();
}

// ================= 100/#27 UZUN KART 5 DK SESLİ ÖZET =================
export function azBesDkOzetDinle(cardId) {
  const c = _kanca.kartBul(cardId);
  if (!c) return;
  if (!("speechSynthesis" in window)) return showToast("Bu tarayıcıda sesli okuma desteklenmiyor.");
  try {
    window.speechSynthesis.cancel();
    const parcalar = [
      c.title || "",
      ...(Array.isArray(c.highlights) ? c.highlights.slice(0, 4) : []),
      String(c.deep || c.summary || "").replace(/<[^>]+>/g, " ").slice(0, 1600)
    ].filter(Boolean);
    const u = new SpeechSynthesisUtterance(parcalar.join(". "));
    u.lang = "tr-TR";
    u.rate = 1.02;
    window.speechSynthesis.speak(u);
    haptic("light");
    showToast("🎧 Sesli özet başladı — durdurmak için tekrar dokunabilirsin.");
  } catch {
    showToast("Sesli özet başlatılamadı.");
  }
}

// ================= 100/#29 KİTAP ↔ FİLM UYARLAMA BAĞI =================
function normAd(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9ğüşıöç\s]/gi, "").replace(/\s+/g, " ").trim();
}

export function azKitapFilmBagHtml(book) {
  if (!book?.title) return "";
  const kAd = normAd(book.title);
  if (kAd.length < 3) return "";
  const filmler = state.shared?.films || [];
  const eslesen = filmler.find(f => {
    const f1 = normAd(f.title), f2 = normAd(f.originalTitle);
    return (f1 && (f1 === kAd || f1.includes(kAd) || kAd.includes(f1))) || (f2 && (f2 === kAd || f2.includes(kAd) || kAd.includes(f2)));
  });
  if (eslesen) {
    return `<div class="az-bag-satir">
      <span>🎬 Filmi listende: <b>${escapeHtml(eslesen.title)}</b></span>
      <button type="button" class="btn btn-xs btn-cyan" onclick="closeBookDetail();azFilmeGit('${escapeHtml(String(eslesen.id))}')">Aç</button>
    </div>`;
  }
  return "";
}

export function azFilmKitapBagHtml(film) {
  if (!film?.title) return "";
  const f1 = normAd(film.title), f2 = normAd(film.originalTitle);
  const kitaplar = [...(state.kitap?.books || []), ...(state.shared?.books || [])];
  const eslesen = kitaplar.find(b => {
    const kAd = normAd(b?.title);
    return kAd.length >= 3 && ((f1 && (kAd === f1 || kAd.includes(f1) || f1.includes(kAd))) || (f2 && (kAd === f2 || kAd.includes(f2) || f2.includes(kAd))));
  });
  if (!eslesen) return "";
  return `<div class="az-bag-satir" style="margin:8px 0;">
    <span>📖 Kitabı listende: <b>${escapeHtml(eslesen.title)}</b></span>
    <button type="button" class="btn btn-xs btn-cyan" onclick="filmDetayKapat();azKitabaGit('${escapeHtml(String(eslesen.id))}')">Aç</button>
  </div>`;
}

export function azFilmeGit(id) { _kanca.ekranaGit("film", id); }
export function azKitabaGit(id) { _kanca.ekranaGit("kitap", id); }

// Ufak modal yardımcısı (uçuş paketi için)
function azModalAc(baslik, icerik) {
  let m = document.getElementById("azModal");
  if (!m) {
    m = document.createElement("div");
    m.id = "azModal";
    m.className = "modal-backdrop";
    m.setAttribute("onclick", "if(event.target===this)azModalKapat()");
    document.body.appendChild(m);
  }
  m.classList.remove("hidden");
  m.innerHTML = `<div class="modal">
    <div class="row" style="margin-bottom:10px;">
      <div style="font-size:15.5px;font-weight:700;">${baslik}</div>
      <button type="button" class="icon-btn" onclick="azModalKapat()">Kapat</button>
    </div>
    ${icerik}
  </div>`;
}

export function azModalKapat() {
  const m = document.getElementById("azModal");
  if (m) m.classList.add("hidden");
}

