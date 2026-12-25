import {
  state, saveLocal, profileDisplayName, partnerProfileId, escapeHtml, formatShortDate, todayISO
} from "./state.js?v=8.97.0";
import { pushSharedToCloud } from "./firebase.js?v=8.97.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.97.0";
import { showToast, odakKoruyarak, tutarOku } from "./ui.js?v=8.97.0";
import { logOlay } from "./olaylar.js?v=8.97.0";

const BOOK_GENRES = [
  "Roman", "Klasik", "Bilim Kurgu", "Fantastik", "Polisiye & Gerilim",
  "Tarih", "Felsefe & Psikoloji", "Kişisel Gelişim", "Biyografi", "Öykü & Deneme", "Diğer"
];

const SPINE_COLORS = [
  "linear-gradient(145deg,#312e81,#4338ca)",
  "linear-gradient(145deg,#064e3b,#047857)",
  "linear-gradient(145deg,#7c2d12,#b45309)",
  "linear-gradient(145deg,#581c87,#7e22ce)",
  "linear-gradient(145deg,#164e63,#0e7490)",
  "linear-gradient(145deg,#881337,#be123c)"
];

let currentKitapTab = "kutuphane"; // "kutuphane" | "ai" | "ozet"
let currentKitapFilter = "all"; // "all" | "owned" | "reading" | "read" | "want" | "gift"
let currentKitapSearch = "";
let addPanelMode = ""; // "" | "search" | "shelf" | "isbn"
let bookSearchResults = [];
let bookSearchBusy = false;
let shelfScanCandidates = [];
let shelfScanBusy = false;
let bookAiTarget = "ikimiz"; // "zeynep" | "alperen" | "ikimiz"
let bookAiMode = "new"; // "new" | "shelf"
let bookAiMood = "";
let bookAiBusy = false;
let bookAiRecs = [];
let activeDetailBookId = null;
let isbnScannerInstance = null;

function activeBooks() {
  return (state.shared.books || []).filter(b => b && !b.deleted);
}

function myKey() {
  return state.config.profile === "zeynep" ? "zeynep" : "alperen";
}

function partnerKey() {
  return partnerProfileId();
}

function myName() {
  return profileDisplayName(myKey());
}

function partnerName() {
  return profileDisplayName(partnerKey());
}

function ensureBookPerson(book, who) {
  if (!book[who] || typeof book[who] !== "object") {
    book[who] = { status: "none", page: 0, rating: 0, finishedYear: null };
  }
  return book[who];
}

// Okuma tarihleri: "Okuyorum" deyince başlar, okurken bitirilirse bitiş günü yazılır.
// Eskiden okunmuş bir kitap işaretlenirse yıl boş kalır ve bu yılın hedefine sayılmaz.
function basladi(p) { if (!p.basladi) { p.basladi = todayISO(); p.basSayfa = Number(p.page) || 0; } }
function bitirdi(p) {
  p.bitti = todayISO();
  p.finishedYear = new Date().getFullYear();
}
// Okuma hızından bitiş günü tahmini; en az iki gün ve on sayfa okunmadan tahmin yapılmaz.
function bitisTahmini(p, sayfa) {
  const gun = p.basladi ? Math.round((Date.parse(todayISO()) - Date.parse(p.basladi)) / 86400000) : 0, okunan = (Number(p.page) || 0) - (p.basSayfa || 0);
  if (p.status !== "reading" || !(sayfa > p.page) || gun < 2 || okunan < 10) return "";
  const kalan = Math.ceil((sayfa - p.page) / (okunan / gun));
  if (kalan > 400) return "";
  const t = new Date(); t.setDate(t.getDate() + kalan);
  return `Günde ${Math.max(1, Math.round(okunan / gun))} sayfa. Bu hızla ${t.toLocaleDateString("tr-TR", { day: "numeric", month: "long" })} civarı biter.`;
}
export function setBookYear(id, yil) {
  const b = activeBooks().find(x => x.id === id), y = parseInt(yil, 10);
  if (!b) return;
  ensureBookPerson(b, myKey()).finishedYear = y >= 1900 && y <= new Date().getFullYear() ? y : null;
  b.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderKitap();
}

function spineColorFor(title) {
  let h = 0;
  const s = String(title || "book");
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return SPINE_COLORS[h % SPINE_COLORS.length];
}

function normTitle(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s")
    .replace(/ı/g, "i").replace(/İ/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
    .replace(/[^a-z0-9]/g, "");
}

function statusBadgeHtml(st, page, pages) {
  if (st === "reading") {
    const pct = pages > 0 && page > 0 ? Math.min(100, Math.round((page / pages) * 100)) : 0;
    return `<span class="badge cyan" style="font-size:10px;">📖 ${pct > 0 ? `%${pct}` : "Okuyor"}</span>`;
  }
  if (st === "read") return `<span class="badge green" style="font-size:10px;">✅ Okudu</span>`;
  if (st === "left") return `<span class="badge" style="font-size:10px;">⏸️ Yarım kaldı</span>`;
  if (st === "want") return `<span class="badge purple" style="font-size:10px;">🎯 İstek</span>`;
  return "";
}

async function fetchGoogleBooks(query, maxResults = 6) {
  const url = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}&maxResults=${maxResults}&printType=books`;
  const r = await fetch(url);
  if (!r.ok) return [];
  const d = await r.json();
  return (d.items || []).map(it => {
    const v = it.volumeInfo || {};
    const img = v.imageLinks?.thumbnail || v.imageLinks?.smallThumbnail || "";
    const isbnObj = (v.industryIdentifiers || []).find(x => x.type === "ISBN_13") || (v.industryIdentifiers || [])[0];
    return {
      title: String(v.title || "").trim(),
      author: Array.isArray(v.authors) ? v.authors.join(", ") : "",
      cover: img ? img.replace(/^http:\/\//i, "https://") : "",
      pages: Number(v.pageCount) || 0,
      genre: (Array.isArray(v.categories) && v.categories[0]) ? mapGenreTR(v.categories[0]) : "Roman",
      isbn: isbnObj?.identifier || ""
    };
  }).filter(x => x.title);
}

async function fetchOpenLibraryByIsbn(isbn) {
  const clean = String(isbn || "").replace(/[^0-9Xx]/g, "");
  if (!clean) return null;
  try {
    const r = await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${clean}&format=json&jscmd=data`);
    if (!r.ok) return null;
    const d = await r.json();
    const b = d[`ISBN:${clean}`];
    if (!b || !b.title) return null;
    return {
      title: String(b.title).trim(),
      author: Array.isArray(b.authors) ? b.authors.map(a => a.name).join(", ") : "",
      cover: b.cover?.medium || b.cover?.large || `https://covers.openlibrary.org/b/isbn/${clean}-M.jpg`,
      pages: Number(b.number_of_pages) || 0,
      genre: "Roman",
      isbn: clean
    };
  } catch {
    return null;
  }
}

async function fetchAppleBooksCover(title, author = "") {
  try {
    const q = `${title} ${author}`.trim();
    const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=tr&media=ebook&limit=5`);
    if (!r.ok) return "";
    const d = await r.json();
    const hit = (d.results || []).find(x => x.artworkUrl100 || x.artworkUrl60);
    const raw = hit?.artworkUrl100 || hit?.artworkUrl60 || "";
    return raw ? raw.replace(/100x100bb|60x60bb/i, "400x400bb") : "";
  } catch {
    return "";
  }
}

async function fetchOpenLibraryCover(title, author = "") {
  try {
    const q = `${title} ${author}`.trim();
    const r = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=5`);
    if (!r.ok) return { cover: "", pages: 0 };
    const d = await r.json();
    const hit = (d.docs || []).find(x => x.cover_i);
    if (!hit) return { cover: "", pages: 0 };
    return {
      cover: `https://covers.openlibrary.org/b/id/${hit.cover_i}-M.jpg`,
      pages: Number(hit.number_of_pages_median) || 0
    };
  } catch {
    return { cover: "", pages: 0 };
  }
}

async function fetchBookCover(title, author = "") {
  const cleanTitle = String(title || "").replace(/[âÂ]/g, "a").replace(/[îÎ]/g, "i").replace(/[ûÛ]/g, "u").trim();
  const cleanAuthor = String(author || "").split(",")[0].trim();
  const fullQ = `${cleanTitle} ${cleanAuthor}`.trim();
  let pages = 0, isbn = "";

  // 1) Apple Books TR (high-res Turkish edition covers, CORS-friendly)
  const appleCover = await fetchAppleBooksCover(cleanTitle, cleanAuthor);
  if (appleCover) return { cover: appleCover, pages, isbn };

  // 2) Google Books plain search (scan all 6 results for first cover)
  try {
    const list = await fetchGoogleBooks(fullQ, 6);
    const withCover = list.find(x => x.cover);
    if (withCover) return { cover: withCover.cover, pages: withCover.pages || 0, isbn: withCover.isbn || "" };
    if (list[0]) { pages = list[0].pages || 0; isbn = list[0].isbn || ""; }
    if (cleanAuthor) {
      const list2 = await fetchGoogleBooks(cleanTitle, 6);
      const withCover2 = list2.find(x => x.cover);
      if (withCover2) return { cover: withCover2.cover, pages: withCover2.pages || pages, isbn: withCover2.isbn || isbn };
    }
  } catch {}

  // 3) Open Library fallback
  const ol = await fetchOpenLibraryCover(cleanTitle, cleanAuthor);
  if (ol.cover) return { cover: ol.cover, pages: ol.pages || pages, isbn };

  // 4) Apple Books US fallback for translated works
  try {
    const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(fullQ)}&country=us&media=ebook&limit=4`);
    if (r.ok) {
      const d = await r.json();
      const hit = (d.results || []).find(x => x.artworkUrl100);
      if (hit?.artworkUrl100) return { cover: hit.artworkUrl100.replace(/100x100bb/i, "400x400bb"), pages, isbn };
    }
  } catch {}

  return { cover: "", pages, isbn };
}

let coverEnrichBusy = false;
export async function refreshMissingBookCovers(manual = true) {
  if (coverEnrichBusy) return;
  const missing = activeBooks().filter(b => !b.cover);
  if (!missing.length) {
    if (manual) showToast("✅ Tüm kitapların kapak görseli mevcut!", { type: "success" });
    return;
  }
  coverEnrichBusy = true;
  if (manual) showToast(`🖼️ ${missing.length} kitabın kapağı aranıyor...`, { duration: 3000 });
  let foundCount = 0;
  for (let i = 0; i < missing.length; i += 3) {
    const batch = missing.slice(i, i + 3);
    await Promise.all(batch.map(async b => {
      const info = await fetchBookCover(b.title, b.author);
      if (info.cover) {
        b.cover = info.cover;
        if (!b.pages && info.pages) b.pages = info.pages;
        if (!b.isbn && info.isbn) b.isbn = info.isbn;
        b.updatedAt = Date.now();
        foundCount++;
      }
    }));
    if (foundCount > 0) {
      saveLocal();
      if (currentKitapTab === "kutuphane") renderKitap();
    }
  }
  coverEnrichBusy = false;
  if (foundCount > 0) {
    pushSharedToCloud();
    if (manual) showToast(`🖼️ ${foundCount} kitap kapağı eklendi!`, { type: "success" });
  } else if (manual) {
    showToast("Eksik kapaklar online katalogda bulunamadı; kitap detayından elle ekleyebilirsin.", { type: "info" });
  }
}

export function editBookCoverUrl(id) {
  const b = activeBooks().find(x => x.id === id);
  if (!b) return;
  const val = prompt(`"${b.title}" için kapak görseli bağlantısı (https://...):`, b.cover || "");
  if (val === null) return;
  b.cover = val.trim();
  b.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderBookDetailModal();
  renderKitap();
}

function mapGenreTR(raw) {
  const s = String(raw || "").toLowerCase();
  if (/science fiction|sci-fi|bilim/.test(s)) return "Bilim Kurgu";
  if (/fantasy|fantastik/.test(s)) return "Fantastik";
  if (/mystery|thriller|crime|polisiye|gerilim|detective/.test(s)) return "Polisiye & Gerilim";
  if (/history|tarih/.test(s)) return "Tarih";
  if (/philosophy|psychology|felsefe|psikoloji/.test(s)) return "Felsefe & Psikoloji";
  if (/self-help|business|kişisel|gelişim/.test(s)) return "Kişisel Gelişim";
  if (/biography|autobiography|biyografi/.test(s)) return "Biyografi";
  if (/classic|klasik/.test(s)) return "Klasik";
  if (/essay|short|öykü|deneme/.test(s)) return "Öykü & Deneme";
  if (/fiction|novel|roman|literature/.test(s)) return "Roman";
  return "Diğer";
}

function fileToBase64ResizedBook(file, maxDim = 1280) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Fotoğraf okunamadı"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Görsel çözümlenemedi"));
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) { h = Math.round(h * (maxDim / w)); w = maxDim; }
          else { w = Math.round(w * (maxDim / h)); h = maxDim; }
        }
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, w);
        canvas.height = Math.max(1, h);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
        const b64 = (dataUrl.split(",")[1] || "").trim();
        if (!b64) return reject(new Error("Görsel kodlanamadı"));
        resolve(b64);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function addOrMergeBook({ title, author = "", cover = "", pages = 0, genre = "Roman", isbn = "", owned = false, myStatus = "none" }) {
  if (!Array.isArray(state.shared.books)) state.shared.books = [];
  const norm = normTitle(title);
  const existing = state.shared.books.find(b => b && !b.deleted && normTitle(b.title) === norm);
  const now = Date.now();
  const me = myKey();
  if (existing) {
    if (owned) existing.owned = true;
    if (cover && !existing.cover) existing.cover = cover;
    if (author && !existing.author) existing.author = author;
    if (pages > 0 && !existing.pages) existing.pages = pages;
    if (isbn && !existing.isbn) existing.isbn = isbn;
    const p = ensureBookPerson(existing, me);
    if (myStatus && myStatus !== "none") {
      p.status = myStatus;
      if (myStatus === "reading") basladi(p);
    }
    existing.updatedAt = now;
    return { book: existing, existed: true };
  }
  const book = {
    id: now + Math.floor(Math.random() * 1000),
    updatedAt: now,
    title: String(title).trim(),
    author: String(author || "").trim(),
    cover: String(cover || "").trim(),
    pages: Number(pages) || 0,
    genre: BOOK_GENRES.includes(genre) ? genre : mapGenreTR(genre),
    isbn: String(isbn || "").trim(),
    owned: Boolean(owned),
    lentTo: "",
    addedBy: myName(),
    alperen: { status: "none", page: 0, rating: 0, finishedYear: null },
    zeynep: { status: "none", page: 0, rating: 0, finishedYear: null }
  };
  if (myStatus && myStatus !== "none") {
    book[me].status = myStatus;
    if (myStatus === "reading") basladi(book[me]);
  }
  state.shared.books.unshift(book);
  return { book, existed: false };
}

// ================= NAVIGATION & FILTERS =================
export function setKitapTab(tab) {
  currentKitapTab = tab;
  if (tab !== "kutuphane") stopBookIsbnCamera();
  ["kutuphane", "ai", "ozet"].forEach(t => {
    document.getElementById("kitapTab-" + t)?.classList.toggle("active", t === tab);
  });
  renderKitap();
}

export function setKitapFilter(f) {
  currentKitapFilter = f;
  renderKitap();
}

export function setKitapSearch(val) {
  currentKitapSearch = String(val || "");
  odakKoruyarak(renderKitap);
}

export function toggleBookAddPanel(mode) {
  if (addPanelMode === mode) {
    addPanelMode = "";
    stopBookIsbnCamera();
  } else {
    addPanelMode = mode;
    if (mode !== "isbn") stopBookIsbnCamera();
  }
  renderKitap();
}

// ================= SEARCH & MANUAL ADD =================
export async function searchBooksOnline() {
  const q = (document.getElementById("bookSearchInput")?.value || "").trim();
  if (!q) { showToast("Kitap adı veya yazar yaz.", { type: "error" }); return; }
  bookSearchBusy = true;
  bookSearchResults = [];
  renderKitap();
  try {
    const res = await fetchGoogleBooks(q, 6);
    bookSearchResults = res;
    if (!res.length) showToast("Sonuç bulunamadı; aşağıdan manuel ekleyebilirsin.", { type: "info" });
  } catch {
    showToast("Kitap araması başarısız oldu.", { type: "error" });
  }
  bookSearchBusy = false;
  renderKitap();
}

export function addBookFromSearch(idx, mode) {
  const item = bookSearchResults[idx];
  if (!item) return;
  const owned = mode === "owned";
  const myStatus = mode === "want" ? "want" : (mode === "read" ? "read" : "none");
  const { book, existed } = addOrMergeBook({ ...item, owned, myStatus });
  saveLocal();
  pushSharedToCloud();
  renderKitap();
  showToast(existed ? `📚 "${book.title}" güncellendi!` : `📚 "${book.title}" eklendi!`, { type: "success" });
}

export function addBookManual() {
  const title = (document.getElementById("bookManualTitle")?.value || "").trim();
  const author = (document.getElementById("bookManualAuthor")?.value || "").trim();
  const pages = Number(document.getElementById("bookManualPages")?.value || 0);
  const genre = document.getElementById("bookManualGenre")?.value || "Roman";
  const owned = Boolean(document.getElementById("bookManualOwned")?.checked);
  const myStatus = document.getElementById("bookManualStatus")?.value || "none";
  if (!title) { showToast("Kitap adını yaz.", { type: "error" }); return; }
  const { book } = addOrMergeBook({ title, author, pages, genre, owned, myStatus });
  addPanelMode = "";
  saveLocal();
  pushSharedToCloud();
  renderKitap();
  showToast(`📚 "${book.title}" kitaplığa eklendi!`, { type: "success" });
  // Background cover enrichment
  fetchBookCover(title, author).then(info => {
    if (info.cover && !book.cover) {
      book.cover = info.cover;
      if (!book.pages && info.pages) book.pages = info.pages;
      book.updatedAt = Date.now();
      saveLocal();
      pushSharedToCloud();
      if (currentKitapTab === "kutuphane") renderKitap();
    }
  });
}

// ================= AI SHELF PHOTO BATCH SCANNER =================
export async function handleShelfPhotoSelect(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  if (!(state.config.geminiKey || "").trim()) {
    showToast("Raf taraması için Ayarlar'dan Gemini API anahtarı eklemelisin.", { type: "error" });
    if (event.target) event.target.value = "";
    return;
  }
  shelfScanBusy = true;
  shelfScanCandidates = [];
  addPanelMode = "shelf";
  renderKitap();
  showToast("📸 Kitaplık rafı AI ile okunuyor...", { duration: 4000 });
  try {
    const base64 = await fileToBase64ResizedBook(file, 1280);
    const prompt = `Bu bir ev kitaplığı rafının fotoğrafı. Raf sırtlarında (spine) okunabilen TÜM kitapları tespit et.
SADECE geçerli bir JSON nesnesi döndür (başka metin ekleme):
{"books":[{"title":"Kitap Adı","author":"Yazar Adı (bilinmiyorsa boş)","genre":"Roman"}]}
Kurallar:
- Sadece gerçekten okuyabildiğin kitapları yaz, uydurma.
- Türkçe kitap adlarını doğru imla ile yaz.
- genre şunlardan biri olsun: ${BOOK_GENRES.join(", ")}.
- En fazla 30 kitap döndür.`;
    const raw = await callGemini([
      { text: prompt },
      { inlineData: { mimeType: "image/jpeg", data: base64 } }
    ], true);
    const parsed = extractJsonObject(raw);
    const arr = Array.isArray(parsed?.books) ? parsed.books : [];
    if (!arr.length) throw new Error("Rafta okunabilir kitap bulunamadı, daha yakın/aydınlık bir fotoğraf dene.");
    shelfScanCandidates = arr
      .filter(b => b && b.title)
      .map(b => ({
        title: String(b.title).trim(),
        author: String(b.author || "").trim(),
        genre: BOOK_GENRES.includes(b.genre) ? b.genre : mapGenreTR(b.genre),
        selected: true
      }));
    shelfScanBusy = false;
    renderKitap();
    showToast(`📚 Rafta ${shelfScanCandidates.length} kitap tespit edildi!`, { type: "success" });
  } catch (e) {
    shelfScanBusy = false;
    renderKitap();
    showToast("Raf okunamadı: " + (e.message || "Tekrar dene"), { type: "error", duration: 4500 });
  }
  if (event.target) event.target.value = "";
}

export function toggleShelfCandidate(idx) {
  if (!shelfScanCandidates[idx]) return;
  shelfScanCandidates[idx].selected = !shelfScanCandidates[idx].selected;
  renderKitap();
}

export async function confirmShelfBooks() {
  const picked = shelfScanCandidates.filter(c => c.selected);
  if (!picked.length) { showToast("En az 1 kitap seç.", { type: "error" }); return; }
  const addedBooks = [];
  picked.forEach(c => {
    const { book } = addOrMergeBook({ title: c.title, author: c.author, genre: c.genre, owned: true });
    addedBooks.push(book);
  });
  shelfScanCandidates = [];
  addPanelMode = "";
  saveLocal();
  pushSharedToCloud();
  renderKitap();
  showToast(`🏠 ${addedBooks.length} kitap Ev Kitaplığı'na eklendi! Kapaklar arkada yükleniyor...`, { type: "success", duration: 4200 });

  // Fetch covers gently in background (batches of 3)
  let updatedAny = false;
  for (let i = 0; i < addedBooks.length; i += 3) {
    const batch = addedBooks.slice(i, i + 3);
    await Promise.all(batch.map(async b => {
      if (b.cover) return;
      const info = await fetchBookCover(b.title, b.author);
      if (info.cover) {
        b.cover = info.cover;
        if (!b.pages && info.pages) b.pages = info.pages;
        if (!b.isbn && info.isbn) b.isbn = info.isbn;
        b.updatedAt = Date.now();
        updatedAny = true;
      }
    }));
    if (updatedAny) {
      saveLocal();
      if (currentKitapTab === "kutuphane") renderKitap();
    }
  }
  if (updatedAny) pushSharedToCloud();
}

// ================= ISBN BARCODE SCANNER =================
export function stopBookIsbnCamera() {
  if (isbnScannerInstance) {
    try { isbnScannerInstance.stop().catch(() => {}); } catch {}
    isbnScannerInstance = null;
  }
}

export async function startBookIsbnCamera() {
  const statusEl = document.getElementById("bookIsbnStatus");
  if (!window.Html5Qrcode) {
    if (statusEl) statusEl.textContent = "Kamera kütüphanesi yükleniyor...";
    await new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js";
      s.onload = resolve;
      s.onerror = resolve;
      document.head.appendChild(s);
    });
  }
  if (!window.Html5Qrcode) {
    showToast("Kamera barkod kütüphanesi yüklenemedi; ISBN'i elle girebilirsin.", { type: "error" });
    return;
  }
  stopBookIsbnCamera();
  try {
    if (statusEl) statusEl.textContent = "📷 Kitabın arkasındaki 978... barkoduna tut...";
    isbnScannerInstance = new window.Html5Qrcode("bookIsbnReader");
    await isbnScannerInstance.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 240, height: 110 } },
      async (decodedText) => {
        const clean = String(decodedText || "").replace(/[^0-9Xx]/g, "");
        if (clean.length >= 10) {
          stopBookIsbnCamera();
          const inp = document.getElementById("bookIsbnInput");
          if (inp) inp.value = clean;
          await lookupBookIsbn(clean);
        }
      },
      () => {}
    );
  } catch (e) {
    if (statusEl) statusEl.textContent = "Kamera açılamadı (" + (e.message || "izin") + "). Aşağıdan ISBN numarasını yazabilirsin.";
  }
}

export async function lookupBookIsbn(codeOverride = "") {
  const raw = codeOverride || (document.getElementById("bookIsbnInput")?.value || "");
  const isbn = String(raw).replace(/[^0-9Xx]/g, "");
  if (isbn.length < 10) { showToast("Geçerli bir 10 veya 13 haneli ISBN gir (örn: 9789750719387).", { type: "error" }); return; }
  showToast("🔍 ISBN aranıyor...", { duration: 2500 });
  let found = null;
  try {
    const g = await fetchGoogleBooks(`isbn:${isbn}`, 1);
    if (g[0]) found = g[0];
  } catch {}
  if (!found) found = await fetchOpenLibraryByIsbn(isbn);
  if (!found) {
    showToast("Bu ISBN veritabanında bulunamadı; adıyla arayabilirsin.", { type: "error" });
    return;
  }
  found.isbn = isbn;
  const { book } = addOrMergeBook({ ...found, owned: true });
  saveLocal();
  pushSharedToCloud();
  addPanelMode = "";
  renderKitap();
  showToast(`📷 "${book.title}" Ev Kitaplığı'na eklendi!`, { type: "success", duration: 3500 });
}

// ================= BOOK DETAIL MODAL =================
export function openBookDetail(id) {
  activeDetailBookId = id;
  renderBookDetailModal();
  document.getElementById("bookDetailModal")?.classList.remove("hidden");
}

export function closeBookDetail() {
  activeDetailBookId = null;
  document.getElementById("bookDetailModal")?.classList.add("hidden");
}

export function toggleBookOwned(id) {
  const b = activeBooks().find(x => x.id === id);
  if (!b) return;
  b.owned = !b.owned;
  b.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderBookDetailModal();
  renderKitap();
}

export function setBookStatus(id, st) {
  const b = activeBooks().find(x => x.id === id);
  if (!b) return;
  const p = ensureBookPerson(b, myKey());
  const okuyordu = p.status === "reading";
  p.status = st;
  if (st === "reading") { if (!okuyordu && p.bitti) { delete p.basladi; delete p.bitti; } basladi(p); }
  if (st === "read") {
    if (okuyordu) bitirdi(p);
    if (b.pages > 0) p.page = b.pages;
    logOlay("kitap", "bitirdi", b.title || "Kitap", "Okundu olarak işaretlendi");
  }
  b.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderBookDetailModal();
  renderKitap();
}

export function updateBookPage(id) {
  const b = activeBooks().find(x => x.id === id);
  if (!b) return;
  sayfaYaz(b, Number(document.getElementById("bookDetailPageInput")?.value || 0));
  renderBookDetailModal();
  renderKitap();
}
// Karakter ağacından gelen sayfa: toplam sayfa eksikse o da yazılır.
export function kitapSayfa(id, sayfa, toplam) {
  const b = activeBooks().find(x => String(x.id) === String(id));
  if (!b) return;
  if (toplam > 0) b.pages = Math.round(toplam);
  sayfaYaz(b, sayfa);
  renderKitap();
}
// Bilgi kitaplarında karakter yoktur; türü bilinmeyen kitapta düğme durur, ağaç açılınca anlaşılır.
const romanMi = (b) => !["Tarih", "Felsefe & Psikoloji", "Kişisel Gelişim"].includes(b.genre);
function sayfaYaz(b, val) {
  const p = ensureBookPerson(b, myKey());
  if (val > 0 && ["none", "want", "left"].includes(p.status)) p.status = "reading";
  if (p.status === "reading") basladi(p);
  p.page = Math.max(0, Math.round(val));
  if (b.pages > 0 && p.page >= b.pages && p.status !== "read") {
    p.status = "read";
    bitirdi(p);
    showToast(`🎉 "${b.title}" bitti olarak işaretlendi!`, { type: "success" });
  }
  b.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
}

// ================= OKUMA SAYACI =================
// Sayaç yalnız bu telefonda durur; bitince dakika, kişinin o kitaptaki toplamına eklenir.
const SAYAC = "arslanlife_okuma";
let okuSira = 0, okuBitis = 0, sayfaSor = false, ekleAcik = false, kapakAcik = false, sayacZaman = null;
const sayac = () => { try { const s = JSON.parse(localStorage.getItem(SAYAC)); return s?.id && activeBooks().some(b => b.id === s.id) ? s : null; } catch { return null; } };
const gecen = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), i = (n) => String(n).padStart(2, "0"); return s >= 3600 ? `${Math.floor(s / 3600)}:${i(Math.floor(s / 60) % 60)}:${i(s % 60)}` : `${i(Math.floor(s / 60))}:${i(s % 60)}`; };
export function okuBasla(id) {
  const b = activeBooks().find(x => x.id === id);
  if (!b) return;
  const p = ensureBookPerson(b, myKey());
  if (p.status !== "reading") { p.status = "reading"; delete p.bitti; delete p.basladi; basladi(p); b.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(); }
  localStorage.setItem(SAYAC, JSON.stringify({ id, bas: Date.now() }));
  okuBitis = 0; sayfaSor = false;
  renderKitap();
}
export function okuBitir() { okuBitis = Date.now(); sayfaSor = true; renderKitap(); document.getElementById("okuSayfa")?.focus(); }
export function okuSayfaAc() { sayfaSor = !sayfaSor; renderKitap(); if (sayfaSor) document.getElementById("okuSayfa")?.focus(); }
export function okuVazgec() { localStorage.removeItem(SAYAC); okuBitis = 0; sayfaSor = false; renderKitap(); }
export function okuKaydet(id) {
  const b = activeBooks().find(x => x.id === id), s = sayac(), val = Math.round(Number(document.getElementById("okuSayfa")?.value || 0));
  if (!b) return;
  if (!(val > 0)) { showToast("Kaçıncı sayfada kaldığını yaz.", { type: "error" }); return; }
  const p = ensureBookPerson(b, myKey()), once = Number(p.page) || 0, dk = s?.id === id && okuBitis ? Math.round((okuBitis - s.bas) / 60000) : 0;
  // Üç saatten uzun süre, unutulmuş sayaçtır; hızı bozmasın.
  const say = dk > 0 && dk <= 180 && val > once;
  if (say) { p.dk = (p.dk || 0) + dk; p.dkSayfa = (p.dkSayfa || 0) + val - once; }
  if (s?.id === id) localStorage.removeItem(SAYAC);
  okuBitis = 0; sayfaSor = false;
  sayfaYaz(b, val);
  renderKitap();
  if (p.status === "reading") showToast(say ? `${dk} dakikada ${val - once} sayfa okudun.` : `${val}. sayfa kaydedildi.`, { type: "success" });
}
export function okuSec(i) { okuSira = i; sayfaSor = false; renderKitap(); }
export function kitapEkleAc() { ekleAcik = !ekleAcik; if (!ekleAcik && addPanelMode) toggleBookAddPanel(addPanelMode); else renderKitap(); }
export function kitapKapakAc() { kapakAcik = !kapakAcik; renderKitap(); }

function okumaHtml(all) {
  const me = myKey(), l = all.filter(b => b[me]?.status === "reading").sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)), s = sayac();
  const kapak = (b) => (b.cover ? `<img class="kt-kapak" src="${escapeHtml(b.cover)}" alt="" onclick="openBookDetail(${b.id})" />` : `<div class="kt-kapak" style="background:${spineColorFor(b.title)}" onclick="openBookDetail(${b.id})">${escapeHtml(b.title)}</div>`);
  if (!l.length) {
    const b = all.find(x => x[me]?.status === "want" && x.owned) || all.find(x => x[me]?.status === "want") || all.find(x => x.owned && ["none", undefined].includes(x[me]?.status));
    return b ? `<div class="card kt-oku">${kapak(b)}<b>${escapeHtml(b.title)}</b><p>Elinde kitap yok. Sıradaki bu olsun mu?</p><section><button class="dolu" onclick="okuBasla(${b.id})">Okumaya başla</button></section></div>` : `<div class="card kt-oku"><b>Elinde kitap yok</b><p>Sağ üstteki + ile rafını fotoğrafla ya da kitap ara.</p></div>`;
  }
  const i = s ? Math.max(0, l.findIndex(b => b.id === s.id)) : Math.min(okuSira, l.length - 1), b = l[i], p = b[me], calisan = s?.id === b.id, y = b.pages > 0 && p.page > 0 ? Math.min(100, Math.round(p.page / b.pages * 100)) : 0;
  const kalan = p.dkSayfa >= 10 && b.pages > p.page ? Math.round((b.pages - p.page) * p.dk / p.dkSayfa) : 0;
  const alt = [b.pages ? `${p.page || 0} / ${b.pages} sayfa` : p.page ? `${p.page}. sayfa` : "", kalan ? `yaklaşık ${kalan >= 60 ? `${Math.round(kalan / 60)} saat` : `${kalan} dakika`} kaldı` : ""].filter(Boolean).join(", ");
  return `<div class="card kt-oku">${kapak(b)}<b>${escapeHtml(b.title)}</b>${y ? `<div class="kt-yol"><i style="width:${y}%"></i></div>` : ""}<p>${[alt, bitisTahmini(p, b.pages)].filter(Boolean).join("<br>")}</p>
    ${calisan ? `<div class="kt-sure" id="okuSure">${gecen((okuBitis || Date.now()) - s.bas)}</div>` : ""}
    ${sayfaSor ? `<section><input id="okuSayfa" type="number" inputmode="numeric" min="1" placeholder="Kaçıncı sayfadasın?" onkeydown="if(event.key==='Enter')okuKaydet(${b.id})" /><button class="dolu dar" onclick="okuKaydet(${b.id})">Kaydet</button></section>${calisan ? `<button class="kt-vaz" onclick="okuVazgec()">Süreyi sayma</button>` : ""}`
      : calisan ? `<section><button class="dolu" onclick="okuBitir()">Bitirdim</button></section>` : `<section><button class="dolu" onclick="okuBasla(${b.id})">Okumaya başla</button><button onclick="okuSayfaAc()">Sayfa yaz</button></section>`}
    ${!calisan && !sayfaSor && romanMi(b) ? `<button class="kt-agac" onclick="agacAc(${b.id})">Kim kimdi, kahramanla konuş</button>` : ""}
    ${l.length > 1 && !calisan ? `<nav>${l.map((x, n) => `<button class="${n === i ? "sec" : ""}" aria-label="${escapeHtml(x.title)}" onclick="okuSec(${n})"></button>`).join("")}</nav>` : ""}</div>`;
}
function sayacIsle() {
  clearInterval(sayacZaman);
  if (!sayac() || okuBitis || !document.getElementById("okuSure")) return;
  sayacZaman = setInterval(() => { const el = document.getElementById("okuSure"), s = sayac(); if (!el || !s || okuBitis) { clearInterval(sayacZaman); return; } el.textContent = gecen(Date.now() - s.bas); }, 1000);
}

// ================= RAF =================
// Sırtın kalınlığı sayfa sayısı, rengi okuyan kişi.
const KISI_RENK = { alperen: "#2563eb", zeynep: "#be3f78" }, RAF_RENK = ["#475569", "#0f766e", "#6d28d9", "#9a5b13", "#334155", "#3f6212"];
function sirtHtml(b, durum) {
  let h = 0; for (const c of b.title || "") h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const kim = durum ? ["alperen", "zeynep"].filter(k => durum.includes(b[k]?.status)) : [], renk = kim.length === 2 ? `linear-gradient(${KISI_RENK.alperen} 50%,${KISI_RENK.zeynep} 50%)` : KISI_RENK[kim[0]] || RAF_RENK[h % 6];
  return `<button style="width:${Math.max(32, Math.min(62, Math.round((b.pages || 270) / 9)))}px;height:${122 + h % 30}px;background:${renk}" aria-label="${escapeHtml(b.title)}" onclick="openBookDetail(${b.id})"><span>${escapeHtml(b.title)}</span></button>`;
}
function rafHtml(all) {
  const iki = (b, st) => b.alperen?.status === st || b.zeynep?.status === st, kalan = new Set(all), al = (f) => { const l = [...kalan].filter(f); l.forEach(b => kalan.delete(b)); return l; };
  const raflar = [["Okunuyor", al(b => iki(b, "reading")), ["reading"]], ["Sırada", al(b => iki(b, "want")), null], ["Bitti", al(b => iki(b, "read")), ["read"]], ["Evde, okunmadı", al(b => b.owned), null], ["Yarım kalan", al(b => iki(b, "left")), null], ["Ötekiler", [...kalan], null]].filter(r => r[1].length);
  return raflar.map(([ad, l, durum]) => `<div class="aj-gun">${ad}${l.length > 1 ? `, ${l.length} kitap` : ""}</div><div class="kt-raf"><div>${l.map(b => sirtHtml(b, durum)).join("")}</div></div>`).join("") + (raflar.length ? `<div class="muted" style="margin:0 4px 14px;font-size:12px;">Mavi Alperen, pembe Zeynep, iki renk ikiniz.</div>` : "");
}

export function rateBook(id, score) {
  const b = activeBooks().find(x => x.id === id);
  if (!b) return;
  const p = ensureBookPerson(b, myKey());
  p.rating = p.rating === score ? 0 : score;
  if (p.rating > 0 && p.status === "none") {
    p.status = "read";
  }
  b.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderBookDetailModal();
  renderKitap();
}

export function editBookLentTo(id) {
  const b = activeBooks().find(x => x.id === id);
  if (!b) return;
  const val = prompt(`"${b.title}" kimde? (Geri geldiyse boş bırak):`, b.lentTo || "");
  if (val === null) return;
  b.lentTo = val.trim();
  b.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderBookDetailModal();
  renderKitap();
}

export function sendBookToPriceRadar(id) {
  const b = activeBooks().find(x => x.id === id);
  if (!b) return;
  const targetRaw = prompt(`"${b.title}" için hedef indirim fiyatı (₺, opsiyonel):`, "");
  if (targetRaw === null) return;
  const targetPrice = tutarOku(targetRaw);
  if (targetPrice === null) { showToast("Fiyatı okuyamadım. 1250 ya da 1.250 gibi yaz.", { type: "error" }); return; }
  if (!Array.isArray(state.shared.priceWatch)) state.shared.priceWatch = [];
  const q = `${b.title} ${b.author} kitap`.trim();
  const now = Date.now();
  state.shared.priceWatch.unshift({
    id: now,
    updatedAt: now,
    name: `${b.title}${b.author ? ` - ${b.author}` : ""}`,
    specs: `Kitap${b.pages ? ` • ${b.pages} sf` : ""}`,
    targetPrice,
    estPrice: 0,
    image: b.cover || "",
    categoryIcon: "📚",
    akakceQuery: q,
    url: "",
    searchUrl: `https://www.akakce.com/arama/?q=${encodeURIComponent(q)}`,
    addedBy: myName()
  });
  saveLocal();
  pushSharedToCloud();
  showToast(`🏷️ "${b.title}" Fiyat Radarı'na eklendi!`, { type: "success", duration: 3500 });
}

export function deleteBook(id) {
  const b = activeBooks().find(x => x.id === id);
  if (!b) return;
  b.deleted = true;
  b.updatedAt = Date.now();
  closeBookDetail();
  saveLocal();
  pushSharedToCloud();
  renderKitap();
  showToast(`"${b.title}" silindi`, {
    undo: () => {
      b.deleted = false;
      b.updatedAt = Date.now();
      saveLocal();
      pushSharedToCloud();
      renderKitap();
    }
  });
}

let quoteScanBusy = false;

export async function handleBookQuotePhoto(bookId, event) {
  const file = event?.target?.files?.[0];
  if (event?.target) event.target.value = "";
  const b = activeBooks().find(x => x.id === bookId);
  if (!file || !b || quoteScanBusy) return;
  if (!(state.config.geminiKey || "").trim()) {
    showToast("Alıntı tarama için Ayarlar'dan Gemini API anahtarı ekle.", { type: "error" });
    return;
  }
  quoteScanBusy = true;
  renderBookDetailModal();
  showToast("📸 Sayfadan alıntı okunuyor...", { type: "info" });
  try {
    const base64 = await fileToBase64ResizedBook(file, 1280);
    const prompt = `Bu kitap sayfası fotoğrafındaki altı çizili / işaretli kısmı (yoksa sayfadaki en etkileyici 1-3 cümlelik alıntıyı) birebir Türkçe çıkar.
Sadece geçerli JSON döndür:
{ "quote": "Alıntı metni", "page": "Sayfa no (görünüyorsa, yoksa boş string)" }`;
    const res = await callGemini([
      { text: prompt },
      { inlineData: { mimeType: "image/jpeg", data: base64 } }
    ], true);
    const parsed = extractJsonObject(res);
    const qText = String(parsed?.quote || "").trim();
    if (!qText) {
      showToast("Sayfadan alıntı okunamadı; daha net fotoğraf dene.", { type: "error" });
    } else {
      if (!Array.isArray(b.quotes)) b.quotes = [];
      b.quotes.unshift({
        id: Date.now(),
        text: qText,
        page: String(parsed?.page || "").trim(),
        by: myName(),
        date: todayISO()
      });
      b.updatedAt = Date.now();
      pushSharedToCloud();
      showToast("💬 Alıntı kitaba kaydedildi!", { type: "success" });
    }
  } catch (e) {
    showToast("Alıntı okuma hatası: " + (e.message || "bağlantı"), { type: "error" });
  } finally {
    quoteScanBusy = false;
    renderBookDetailModal();
    renderKitap();
  }
}

export function addBookQuoteManual(bookId) {
  const b = activeBooks().find(x => x.id === bookId);
  if (!b) return;
  const inp = document.getElementById("bookQuoteInput");
  const pg = (document.getElementById("bookQuotePageInput")?.value || "").trim();
  const txt = (inp?.value || "").trim();
  if (!txt) { showToast("Alıntı metnini yaz.", { type: "error" }); return; }
  if (!Array.isArray(b.quotes)) b.quotes = [];
  b.quotes.unshift({ id: Date.now(), text: txt, page: pg, by: myName(), date: todayISO() });
  b.updatedAt = Date.now();
  pushSharedToCloud();
  showToast("💬 Alıntı kaydedildi!", { type: "success" });
  renderBookDetailModal();
  renderKitap();
}

export function deleteBookQuote(bookId, quoteId) {
  const b = activeBooks().find(x => x.id === bookId);
  if (!b || !Array.isArray(b.quotes)) return;
  b.quotes = b.quotes.filter(q => q.id !== quoteId);
  b.updatedAt = Date.now();
  pushSharedToCloud();
  renderBookDetailModal();
  renderKitap();
}

function renderDailyQuoteCard(books) {
  const pool = [];
  (books || []).forEach(b => {
    (b.quotes || []).forEach(q => {
      if (q && q.text) pool.push({ ...q, bookId: b.id, bookTitle: b.title, bookAuthor: b.author });
    });
  });
  if (!pool.length) return "";
  const daySeed = Number(todayISO().replace(/-/g, "")) % pool.length;
  const pick = pool[daySeed];
  return `
    <div class="card" style="background:linear-gradient(135deg,rgba(168,85,247,0.14),rgba(56,189,248,0.08));border-color:rgba(168,85,247,0.35);cursor:pointer;" onclick="openBookDetail(${pick.bookId})">
      <div style="font-size:11px;font-weight:700;color:#c4b5fd;margin-bottom:4px;">💬 Günün Alıntısı • ${escapeHtml(pick.bookTitle)}${pick.page ? ` (s. ${escapeHtml(pick.page)})` : ""}</div>
      <div style="font-size:13px;font-style:italic;line-height:1.5;color:#f1f5f9;">“${escapeHtml(pick.text)}”</div>
    </div>`;
}

function renderBookDetailModal() {
  const body = document.getElementById("bookDetailBody");
  if (!body || !activeDetailBookId) return;
  const b = activeBooks().find(x => x.id === activeDetailBookId);
  if (!b) { closeBookDetail(); return; }
  const me = ensureBookPerson(b, myKey());
  const partner = ensureBookPerson(b, partnerKey());
  const pct = b.pages > 0 && me.page > 0 ? Math.min(100, Math.round((me.page / b.pages) * 100)) : 0;

  const coverHtml = b.cover
    ? `<img src="${escapeHtml(b.cover)}" alt="${escapeHtml(b.title)}" style="width:86px;height:128px;border-radius:10px;object-fit:cover;flex-shrink:0;box-shadow:0 8px 20px rgba(0,0,0,0.4);" />`
    : `<div style="width:86px;height:128px;border-radius:10px;background:${spineColorFor(b.title)};display:flex;align-items:center;justify-content:center;padding:8px;text-align:center;font-weight:800;font-size:11px;line-height:1.25;flex-shrink:0;">${escapeHtml(b.title)}</div>`;

  body.innerHTML = `
    <div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:14px;">
      ${coverHtml}
      <div style="flex:1;min-width:0;">
        <div style="font-size:16px;font-weight:800;line-height:1.25;">${escapeHtml(b.title)}</div>
        ${b.author ? `<div class="muted" style="font-size:13px;margin-top:3px;">${escapeHtml(b.author)}</div>` : ""}
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
          <span class="badge" style="font-size:10.5px;">${escapeHtml(b.genre || "Roman")}</span>
          ${b.pages ? `<span class="badge" style="font-size:10.5px;">${b.pages} sayfa</span>` : ""}
          ${b.owned ? `<span class="badge green" style="font-size:10.5px;">🏠 Evde Var</span>` : `<span class="badge" style="font-size:10.5px;">Evde Yok</span>`}
        </div>
        ${partner.status !== "none" || partner.rating ? `
          <div class="muted" style="font-size:11.5px;margin-top:8px;">
            <b>${partnerName()}:</b> ${partner.status === "read" ? "✅ Okudu" : partner.status === "reading" ? "📖 Okuyor" : partner.status === "want" ? "🎯 İstiyor" : partner.status === "left" ? "⏸️ Yarım bıraktı" : "—"}
            ${partner.rating ? ` • ⭐ ${partner.rating}/10` : ""}
          </div>` : ""}
      </div>
    </div>

    <div style="margin-bottom:12px;">
      <div class="muted" style="font-size:11.5px;margin-bottom:5px;">${myName()} Okuma Durumu</div>
      <div class="grid-2" style="gap:6px;">
        <button class="btn btn-xs ${me.status === "reading" ? "btn-cyan" : "btn-ghost"}" onclick="setBookStatus(${b.id},'reading')">📖 Okuyorum</button>
        <button class="btn btn-xs ${me.status === "read" ? "btn-green" : "btn-ghost"}" onclick="setBookStatus(${b.id},'read')">✅ Okudum</button>
        <button class="btn btn-xs ${me.status === "want" ? "btn-purple" : "btn-ghost"}" onclick="setBookStatus(${b.id},'want')">🎯 Okumak İstiyorum</button>
        <button class="btn btn-xs ${me.status === "none" ? "btn-amber" : "btn-ghost"}" onclick="setBookStatus(${b.id},'none')">— Listeden Çıkar</button>
        ${["reading", "left"].includes(me.status) ? `<button class="btn btn-xs ${me.status === "left" ? "btn-amber" : "btn-ghost"}" style="grid-column:1/-1;" onclick="setBookStatus(${b.id},'left')">⏸️ Yarım bıraktım</button>` : ""}
      </div>
      ${me.basladi || me.bitti ? `<div class="muted" style="font-size:11.5px;margin-top:6px;">${me.basladi ? `Başlangıç ${formatShortDate(me.basladi)}` : ""}${me.bitti ? ` • Bitiş ${formatShortDate(me.bitti)}` : ""}</div>` : ""}
      ${me.status === "read" ? `<div class="row" style="gap:8px;margin-top:6px;justify-content:flex-start;"><span class="muted" style="font-size:11.5px;">Bitirdiğin yıl</span><input type="number" inputmode="numeric" min="1900" value="${me.finishedYear || ""}" placeholder="Bilinmiyor" style="margin:0;width:110px;padding:6px 8px;font-size:12.5px;" onchange="setBookYear(${b.id},this.value)" /></div>` : ""}
    </div>

    ${(me.status === "reading" || b.pages > 0) ? `
      <div style="margin-bottom:12px;padding:10px;border-radius:12px;background:rgba(255,255,255,0.03);">
        <div class="row" style="margin-bottom:6px;">
          <span class="muted" style="font-size:11.5px;">Sayfa İlerlemesi ${pct > 0 ? `(%${pct})` : ""}</span>
          ${b.pages ? `<span class="muted" style="font-size:11px;">/ ${b.pages} sf</span>` : ""}
        </div>
        <div class="row" style="gap:8px;">
          <input id="bookDetailPageInput" type="number" min="0" value="${me.page || ""}" placeholder="Kaçıncı sayfadasın?" style="flex:1;margin:0;" />
          <button class="btn btn-xs btn-cyan" onclick="updateBookPage(${b.id})">Kaydet</button>
        </div>
        ${pct > 0 ? `<div class="progress-track" style="margin-top:8px;"><div class="progress-fill" style="width:${pct}%"></div></div>` : ""}
        ${bitisTahmini(me, b.pages) ? `<div class="muted" style="font-size:11.5px;margin-top:6px;">⏳ ${bitisTahmini(me, b.pages)}</div>` : ""}
      </div>` : ""}

    <div style="margin-bottom:12px;">
      <div class="muted" style="font-size:11.5px;margin-bottom:5px;">${myName()} Puanı (${me.rating ? `${me.rating}/10` : "Puanlanmadı"})</div>
      <div style="display:flex;gap:4px;flex-wrap:wrap;">
        ${[1,2,3,4,5,6,7,8,9,10].map(n => `
          <button class="btn btn-xs ${me.rating === n ? "btn-amber" : "btn-ghost"}" style="min-width:28px;padding:4px 6px;" onclick="rateBook(${b.id},${n})">${n}</button>
        `).join("")}
      </div>
    </div>

    <div style="margin-bottom:12px;padding:10px;border-radius:12px;background:rgba(168,85,247,0.08);border:1px solid rgba(168,85,247,0.28);">
      <div class="row" style="margin-bottom:6px;">
        <div style="font-weight:700;font-size:12.5px;">💬 Kitap Alıntıları (${(b.quotes || []).length})</div>
        <label class="btn btn-xs btn-purple" style="cursor:pointer;">
          ${quoteScanBusy ? "⏳ Okunuyor..." : "📸 Sayfadan Yakala (AI)"}
          <input type="file" accept="image/*" capture="environment" style="display:none;" ${quoteScanBusy ? "disabled" : ""} onchange="handleBookQuotePhoto(${b.id}, event)" />
        </label>
      </div>
      <div class="row" style="gap:5px;margin-bottom:6px;">
        <input id="bookQuoteInput" placeholder="Alıntı yaz..." style="margin:0;flex:1;font-size:12px;padding:6px 8px;" />
        <input id="bookQuotePageInput" placeholder="s." style="margin:0;width:46px;font-size:12px;padding:6px 6px;" />
        <button class="btn btn-xs btn-cyan" onclick="addBookQuoteManual(${b.id})">+</button>
      </div>
      ${(b.quotes || []).length ? (b.quotes || []).map(q => `
        <div style="padding:7px 8px;border-radius:8px;background:rgba(15,23,42,0.45);margin-top:5px;font-size:12px;line-height:1.45;">
          <div style="display:flex;justify-content:space-between;gap:6px;">
            <span style="font-style:italic;">“${escapeHtml(q.text)}”</span>
            <button class="btn btn-xs btn-ghost" style="color:#fca5a5;padding:1px 5px;" onclick="deleteBookQuote(${b.id},${q.id})">✕</button>
          </div>
          <div class="muted" style="font-size:10px;margin-top:3px;">${escapeHtml(q.by || "")}${q.page ? ` • s. ${escapeHtml(q.page)}` : ""}</div>
        </div>
      `).join("") : `<div class="muted" style="font-size:11px;">Beğendiğin cümlenin fotoğrafını çek, AI anında alıntı olarak kaydetsin.</div>`}
    </div>

        ${romanMi(b) && ["reading", "read", "left"].includes(me.status) ? `<button class="btn btn-ghost" style="width:100%;" onclick="agacAc(${b.id})">🌳 Karakter ağacı ve kahramanla konuşma</button>` : ""}
        <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);">
      <button class="btn btn-xs ${b.owned ? "btn-green" : "btn-ghost"}" onclick="toggleBookOwned(${b.id})">${b.owned ? "🏠 Evde Var ✓" : "+ Evde Var İşaretle"}</button>
      <button class="btn btn-xs btn-ghost" onclick="editBookCoverUrl(${b.id})">🖼️ Kapak</button>
      <button class="btn btn-xs btn-ghost" onclick="editBookLentTo(${b.id})">🤝 ${b.lentTo ? `Ödünç: ${escapeHtml(b.lentTo)}` : "Ödünç Ver"}</button>
      <button class="btn btn-xs btn-purple" onclick="sendBookToPriceRadar(${b.id})">🏷️ Fiyat Radarına At</button>
      <button class="btn btn-xs btn-rose" style="margin-left:auto;" onclick="deleteBook(${b.id})">🗑️</button>
    </div>
  `;
}

// ================= AI BOOK ADVISOR =================
export function setBookAiTarget(t) { bookAiTarget = t; renderKitap(); }
export function setBookAiMode(m) { bookAiMode = m; renderKitap(); }

export async function generateBookRecommendations() {
  if (!(state.config.geminiKey || "").trim()) {
    showToast("AI Kitap Danışmanı için Ayarlar'dan Gemini API anahtarı eklemelisin.", { type: "error" });
    return;
  }
  const moodEl = document.getElementById("bookAiMoodInput");
  if (moodEl) bookAiMood = moodEl.value.trim();

  const all = activeBooks();
  const whoLabel = bookAiTarget === "zeynep" ? "Zeynep" : bookAiTarget === "alperen" ? "Alperen" : "Alperen ve Zeynep birlikte";

  const getFavoritesFor = (k) => all
    .filter(b => (b[k]?.rating || 0) >= 7 || b[k]?.status === "read")
    .sort((a, b) => (b[k]?.rating || 0) - (a[k]?.rating || 0))
    .slice(0, 15)
    .map(b => `${b.title} (${b.author || "-"}, ${b.genre}, Puan: ${b[k]?.rating || "-"})`);

  const favList = bookAiTarget === "ikimiz"
    ? [...new Set([...getFavoritesFor("zeynep"), ...getFavoritesFor("alperen")])]
    : getFavoritesFor(bookAiTarget);

  const ownedTitles = all.filter(b => b.owned).map(b => b.title);
  const readTitles = all.filter(b => b.alperen?.status === "read" || b.zeynep?.status === "read").map(b => b.title);
  const unreadAtHome = all.filter(b => {
    if (!b.owned) return false;
    if (bookAiTarget === "zeynep") return b.zeynep?.status !== "read";
    if (bookAiTarget === "alperen") return b.alperen?.status !== "read";
    return b.alperen?.status !== "read" && b.zeynep?.status !== "read";
  });

  if (bookAiMode === "shelf" && !unreadAtHome.length) {
    showToast("Ev kitaplığında henüz okunmamış kitap görünmüyor; önce raftan kitap ekle veya 'Yeni Kitap Öner' modunu seç.", { type: "info", duration: 4200 });
    return;
  }

  bookAiBusy = true;
  bookAiRecs = [];
  renderKitap();

  try {
    const prompt = bookAiMode === "shelf"
      ? `Sen uzman bir edebiyat danışmanısın. Hedef okuyucu: ${whoLabel}.
Okuyucunun sevdiği / okuduğu kitaplar: ${favList.length ? favList.join("; ") : "Henüz puanlı kitap yok"}.
Şu anki ruh hali / istek: "${bookAiMood || "Sürükleyici ve kaliteli bir okuma"}".

EVDEKİ RAFTA OKUNMAYI BEKLEYEN KİTAPLAR (SADECE BU LİSTEDEN SEÇ):
${unreadAtHome.slice(0, 50).map(b => `- ${b.title} (${b.author || "-"}, ${b.genre})`).join("\n")}

SADECE geçerli bir JSON nesnesi döndür:
{"recs":[{"title":"Listeden birebir kitap adı","author":"Yazar","genre":"Tür","reason":"Neden tam şu an bunu seçmelisin (2 kısa cümle, Türkçe)","fromShelf":true}]}
En fazla 3 kitap seç.`
      : `Sen uzman bir Türkiye edebiyat ve kitap danışmanısın. Hedef okuyucu: ${whoLabel}.
Okuyucunun sevdiği / okuduğu kitaplar: ${favList.length ? favList.join("; ") : "Henüz kayıtlı favori yok, kaliteli ve sürükleyici eserler öner"}.
Şu anki ruh hali / istek: "${bookAiMood || "Zevkine tam uyan güçlü bir kitap"}".

KESİNLİKLE ÖNERME (evde zaten var veya okundu): ${[...new Set([...ownedTitles, ...readTitles])].slice(0, 80).join(", ") || "Yok"}.

SADECE geçerli bir JSON nesnesi döndür:
{"recs":[{"title":"Kitap Adı (Türkçe baskı adı)","author":"Yazar","genre":"Tür","reason":"Zevkine neden uyuyor (2 kısa cümle, Türkçe)","fromShelf":false}]}
4 farklı kitap öner.`;

    const raw = await callGemini([{ text: prompt }], true, { zor: true });
    const parsed = extractJsonObject(raw);
    const list = Array.isArray(parsed?.recs) ? parsed.recs : [];
    const excludeSet = new Set([...ownedTitles, ...readTitles].map(normTitle));

    const filtered = bookAiMode === "new"
      ? list.filter(r => r && r.title && !excludeSet.has(normTitle(r.title)))
      : list.filter(r => r && r.title);

    const enriched = await Promise.all(filtered.slice(0, 4).map(async r => {
      const localMatch = all.find(b => normTitle(b.title) === normTitle(r.title));
      const coverInfo = localMatch?.cover ? { cover: localMatch.cover, pages: localMatch.pages } : await fetchBookCover(r.title, r.author);
      return {
        title: String(r.title).trim(),
        author: String(r.author || localMatch?.author || "").trim(),
        genre: BOOK_GENRES.includes(r.genre) ? r.genre : mapGenreTR(r.genre),
        reason: String(r.reason || "").trim(),
        cover: coverInfo.cover || "",
        pages: coverInfo.pages || 0,
        fromShelf: bookAiMode === "shelf",
        localId: localMatch?.id || null
      };
    }));

    bookAiRecs = enriched;
    bookAiBusy = false;
    renderKitap();
  } catch (e) {
    bookAiBusy = false;
    renderKitap();
    showToast("AI önerisi alınamadı: " + (e.message || "Tekrar dene"), { type: "error" });
  }
}

export function addRecBookToWishlist(idx) {
  const r = bookAiRecs[idx];
  if (!r) return;
  const { book } = addOrMergeBook({
    title: r.title, author: r.author, cover: r.cover, pages: r.pages, genre: r.genre,
    owned: false, myStatus: "want"
  });
  saveLocal();
  pushSharedToCloud();
  showToast(`🎯 "${book.title}" istek listene eklendi!`, { type: "success" });
}

export function addRecBookToRadar(idx) {
  const r = bookAiRecs[idx];
  if (!r) return;
  const { book } = addOrMergeBook({
    title: r.title, author: r.author, cover: r.cover, pages: r.pages, genre: r.genre,
    owned: false, myStatus: "want"
  });
  saveLocal();
  pushSharedToCloud();
  sendBookToPriceRadar(book.id);
}

export function editBookGoal() {
  if (!state.shared.bookGoals || typeof state.shared.bookGoals !== "object") {
    state.shared.bookGoals = { alperen: 12, zeynep: 24 };
  }
  const me = myKey();
  const cur = Number(state.shared.bookGoals[me]) || 12;
  const val = prompt(`${myName()} için ${new Date().getFullYear()} yıllık kitap hedefin:`, String(cur));
  if (val === null) return;
  const n = Math.max(1, Math.min(365, Math.round(Number(val) || cur)));
  state.shared.bookGoals[me] = n;
  saveLocal();
  pushSharedToCloud();
  renderKitap();
  showToast(`🎯 ${myName()} yıllık hedefi ${n} kitap oldu!`, { type: "success" });
}

// ================= RENDER =================
export function renderKitap() {
  const box = document.getElementById("kitap-content");
  if (!box) return;
  ["kutuphane", "ai", "ozet"].forEach(t => {
    document.getElementById("kitapTab-" + t)?.classList.toggle("active", t === currentKitapTab);
  });

  const all = activeBooks();
  const me = myKey();
  const partner = partnerKey();

  if (currentKitapTab === "kutuphane") {
    const counts = {
      all: all.length,
      owned: all.filter(b => b.owned).length,
      reading: all.filter(b => b[me]?.status === "reading").length,
      read: all.filter(b => b[me]?.status === "read").length,
      want: all.filter(b => b[me]?.status === "want").length,
      gift: all.filter(b => b[partner]?.status === "want" && !b.owned).length
    };

    const qNorm = normTitle(currentKitapSearch);
    const list = all.filter(b => {
      if (currentKitapFilter === "owned" && !b.owned) return false;
      if (currentKitapFilter === "reading" && b[me]?.status !== "reading") return false;
      if (currentKitapFilter === "read" && b[me]?.status !== "read") return false;
      if (currentKitapFilter === "want" && b[me]?.status !== "want") return false;
      if (currentKitapFilter === "gift" && !(b[partner]?.status === "want" && !b.owned)) return false;
      if (qNorm && !normTitle(`${b.title} ${b.author} ${b.genre}`).includes(qNorm)) return false;
      return true;
    });

    const addPanelHtml = addPanelMode === "shelf"
      ? `<div class="card" style="border:1px solid rgba(168,85,247,0.4);">
           <div class="row" style="margin-bottom:6px;">
             <div style="font-weight:700;">📸 Kitaplık Rafı Toplu Tarama (AI)</div>
             <button class="btn btn-xs btn-ghost" onclick="toggleBookAddPanel('shelf')">✕</button>
           </div>
           <div class="muted" style="font-size:12px;margin-bottom:8px;">Rafın fotoğrafını çek, Gemini sırt yazılarından tüm kitapları tek seferde tanıyıp Ev Kitaplığı'na eklesin.</div>
           <label class="btn btn-purple" style="width:100%;text-align:center;cursor:pointer;display:block;">
             ${shelfScanBusy ? "⏳ Raf okunuyor..." : "📷 Raf Fotoğrafı Çek / Seç"}
             <input type="file" accept="image/*" style="display:none;" onchange="handleShelfPhotoSelect(event)" ${shelfScanBusy ? "disabled" : ""} />
           </label>
           ${shelfScanCandidates.length ? `
             <div style="margin-top:10px;">
               <div style="font-weight:700;font-size:13px;margin-bottom:6px;">Bulunan Kitaplar (${shelfScanCandidates.filter(c => c.selected).length}/${shelfScanCandidates.length} seçili)</div>
               <div style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;">
                 ${shelfScanCandidates.map((c, i) => `
                   <div onclick="toggleShelfCandidate(${i})" style="display:flex;align-items:center;gap:8px;padding:7px 9px;border-radius:10px;background:rgba(255,255,255,0.04);cursor:pointer;">
                     <span style="font-size:16px;">${c.selected ? "☑️" : "⬜"}</span>
                     <div style="flex:1;min-width:0;">
                       <div style="font-weight:600;font-size:13px;">${escapeHtml(c.title)}</div>
                       <div class="muted" style="font-size:11px;">${escapeHtml(c.author || "Yazar belirtilmedi")} • ${escapeHtml(c.genre)}</div>
                     </div>
                   </div>`).join("")}
               </div>
               <button class="btn btn-green" style="width:100%;margin-top:10px;" onclick="confirmShelfBooks()">🏠 Seçilenleri Ev Kitaplığı'na Ekle</button>
             </div>` : ""}
         </div>`
      : addPanelMode === "isbn"
        ? `<div class="card" style="border:1px solid rgba(6,182,212,0.4);">
             <div class="row" style="margin-bottom:6px;">
               <div style="font-weight:700;">📷 ISBN Barkod ile Ekle</div>
               <button class="btn btn-xs btn-ghost" onclick="toggleBookAddPanel('isbn')">✕</button>
             </div>
             <div id="bookIsbnReader" style="width:100%;border-radius:10px;overflow:hidden;background:#000;min-height:40px;margin-bottom:8px;"></div>
             <div id="bookIsbnStatus" class="muted" style="font-size:11.5px;margin-bottom:8px;">Kitabın arkasındaki 978... barkodunu kamerayla okut veya elle yaz.</div>
             <div class="row" style="gap:6px;margin-bottom:8px;">
               <button class="btn btn-sm btn-cyan" style="flex:1;" onclick="startBookIsbnCamera()">📷 Kamerayı Başlat</button>
             </div>
             <div class="row" style="gap:6px;">
               <input id="bookIsbnInput" type="text" inputmode="numeric" placeholder="ISBN (örn: 9789750719387)" style="flex:1;margin:0;" />
               <button class="btn btn-sm btn-green" onclick="lookupBookIsbn()">Ekle</button>
             </div>
           </div>`
        : addPanelMode === "search"
          ? `<div class="card" style="border:1px solid rgba(59,130,246,0.4);">
               <div class="row" style="margin-bottom:8px;">
                 <div style="font-weight:700;">🔍 Kitap Ara veya Manuel Ekle</div>
                 <button class="btn btn-xs btn-ghost" onclick="toggleBookAddPanel('search')">✕</button>
               </div>
               <div class="row" style="gap:6px;margin-bottom:8px;">
                 <input id="bookSearchInput" placeholder="Kitap adı veya yazar (örn: Dune, Sabahattin Ali)" style="flex:1;margin:0;" onkeydown="if(event.key==='Enter')searchBooksOnline()" />
                 <button class="btn btn-sm btn-cyan" onclick="searchBooksOnline()">${bookSearchBusy ? "..." : "Ara"}</button>
               </div>
               ${bookSearchResults.length ? `
                 <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:10px;">
                   ${bookSearchResults.map((r, idx) => `
                     <div style="display:flex;gap:10px;align-items:center;padding:8px;border-radius:12px;background:rgba(255,255,255,0.04);">
                       ${r.cover ? `<img src="${escapeHtml(r.cover)}" loading="lazy" style="width:42px;height:62px;border-radius:6px;object-fit:cover;flex-shrink:0;" />`
                         : `<div style="width:42px;height:62px;border-radius:6px;background:${spineColorFor(r.title)};display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;">📖</div>`}
                       <div style="flex:1;min-width:0;">
                         <div style="font-weight:700;font-size:13px;line-height:1.25;">${escapeHtml(r.title)}</div>
                         <div class="muted" style="font-size:11px;">${escapeHtml(r.author || "—")}${r.pages ? ` • ${r.pages} sf` : ""}</div>
                         <div class="row" style="gap:5px;margin-top:5px;">
                           <button class="btn btn-xs btn-green" onclick="addBookFromSearch(${idx},'owned')">🏠 Evde Var</button>
                           <button class="btn btn-xs btn-purple" onclick="addBookFromSearch(${idx},'want')">🎯 İstek</button>
                           <button class="btn btn-xs btn-ghost" onclick="addBookFromSearch(${idx},'read')">✅ Okudum</button>
                         </div>
                       </div>
                     </div>`).join("")}
                 </div>` : ""}
               <details>
                 <summary class="muted" style="font-size:12px;cursor:pointer;">+ Listede yoksa manuel ekle</summary>
                 <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">
                   <input id="bookManualTitle" placeholder="Kitap adı" />
                   <input id="bookManualAuthor" placeholder="Yazar" />
                   <div class="grid-2" style="gap:6px;">
                     <input id="bookManualPages" type="number" placeholder="Sayfa (opsiyonel)" />
                     <select id="bookManualGenre">${BOOK_GENRES.map(g => `<option value="${g}">${g}</option>`).join("")}</select>
                   </div>
                   <div class="row" style="gap:8px;">
                     <label style="display:flex;align-items:center;gap:5px;font-size:12px;"><input id="bookManualOwned" type="checkbox" checked /> 🏠 Evde Var</label>
                     <select id="bookManualStatus" style="flex:1;margin:0;">
                       <option value="none">Sadece Rafa Ekle</option>
                       <option value="reading">📖 Okuyorum</option>
                       <option value="read">✅ Okudum</option>
                       <option value="want">🎯 Okumak İstiyorum</option>
                     </select>
                   </div>
                   <button class="btn btn-sm btn-green" onclick="addBookManual()">Kaydet</button>
                 </div>
               </details>
             </div>`
          : "";

    box.innerHTML = `
      <div class="fl-ust"><b>Kitap</b><button aria-label="Kitap ekle" onclick="kitapEkleAc()">${ekleAcik || addPanelMode ? "✕" : "+"}</button></div>
      ${ekleAcik || addPanelMode ? `<div class="card" style="padding:12px;">
        <div class="grid-3" style="gap:6px;">
          <button class="btn btn-xs ${addPanelMode === "shelf" ? "btn-purple" : "btn-ghost"}" onclick="toggleBookAddPanel('shelf')">📸 Raf Tara</button>
          <button class="btn btn-xs ${addPanelMode === "isbn" ? "btn-cyan" : "btn-ghost"}" onclick="toggleBookAddPanel('isbn')">📷 Barkod</button>
          <button class="btn btn-xs ${addPanelMode === "search" ? "btn-green" : "btn-ghost"}" onclick="toggleBookAddPanel('search')">🔍 Ara / Ekle</button>
        </div>
      </div>` : ""}

      ${addPanelHtml}
      ${okumaHtml(all)}
      ${renderDailyQuoteCard(all)}
      ${rafHtml(all)}
      <div class="card ik-liste"><div class="ik-satir" onclick="kitapKapakAc()"><span>🔎</span><div><b>Ara ve süz</b><small>Kapaklarıyla ${counts.all} kitap${counts.gift ? `, ${partnerName()} için ${counts.gift} hediye fikri` : ""}</small></div><i>${kapakAcik ? "⌄" : "›"}</i></div></div>
      ${kapakAcik ? `

      <div class="card" style="padding:12px;">
        <input placeholder="📚 Kitaplıkta ara (kitap, yazar, tür)..." value="${escapeHtml(currentKitapSearch)}" oninput="setKitapSearch(this.value)" style="margin-bottom:8px;" />
        <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;-webkit-overflow-scrolling:touch;">
          <button class="btn btn-xs ${currentKitapFilter === "all" ? "btn-purple" : "btn-ghost"}" style="flex-shrink:0;white-space:nowrap;" onclick="setKitapFilter('all')">Tümü (${counts.all})</button>
          <button class="btn btn-xs ${currentKitapFilter === "owned" ? "btn-green" : "btn-ghost"}" style="flex-shrink:0;white-space:nowrap;" onclick="setKitapFilter('owned')">🏠 Evde (${counts.owned})</button>
          <button class="btn btn-xs ${currentKitapFilter === "reading" ? "btn-cyan" : "btn-ghost"}" style="flex-shrink:0;white-space:nowrap;" onclick="setKitapFilter('reading')">📖 Okuyorum (${counts.reading})</button>
          <button class="btn btn-xs ${currentKitapFilter === "read" ? "btn-green" : "btn-ghost"}" style="flex-shrink:0;white-space:nowrap;" onclick="setKitapFilter('read')">✅ Okudum (${counts.read})</button>
          <button class="btn btn-xs ${currentKitapFilter === "want" ? "btn-purple" : "btn-ghost"}" style="flex-shrink:0;white-space:nowrap;" onclick="setKitapFilter('want')">🎯 İstek (${counts.want})</button>
          <button class="btn btn-xs ${currentKitapFilter === "gift" ? "btn-amber" : "btn-ghost"}" style="flex-shrink:0;white-space:nowrap;" onclick="setKitapFilter('gift')">🎁 ${partnerName()}'e Hediye (${counts.gift})</button>
        </div>
      </div>

      ${all.some(b => !b.cover) ? `
        <div class="row" style="margin-bottom:8px;padding:8px 12px;border-radius:12px;background:rgba(59,130,246,0.12);border:1px solid rgba(59,130,246,0.3);">
          <span class="muted" style="font-size:12px;">🖼️ ${all.filter(b => !b.cover).length} kitabın kapağı eksik</span>
          <button class="btn btn-xs btn-cyan" onclick="refreshMissingBookCovers(true)">Kapakları Getir</button>
        </div>` : ""}

      ${list.length ? `
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">
          ${list.map(b => {
            const pMe = b[me] || {};
            const pPart = b[partner] || {};
            const coverBlock = b.cover
              ? `<img src="${escapeHtml(b.cover)}" alt="${escapeHtml(b.title)}" loading="lazy" style="width:100%;height:175px;object-fit:cover;border-radius:10px;background:#0f172a;display:block;" onerror="this.style.display='none'" />`
              : `<div style="width:100%;height:175px;border-radius:10px;background:${spineColorFor(b.title)};display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px;text-align:center;">
                   <div style="font-size:22px;margin-bottom:6px;">📖</div>
                   <div style="font-weight:800;font-size:13px;line-height:1.25;">${escapeHtml(b.title)}</div>
                   ${b.author ? `<div style="font-size:11px;opacity:0.85;margin-top:4px;">${escapeHtml(b.author)}</div>` : ""}
                 </div>`;
            return `
              <div class="card" style="padding:9px;margin:0;cursor:pointer;display:flex;flex-direction:column;gap:6px;" onclick="openBookDetail(${b.id})">
                <div style="position:relative;">
                  ${coverBlock}
                  ${b.owned ? `<span style="position:absolute;top:6px;left:6px;background:rgba(16,185,129,0.92);color:#fff;font-size:10px;font-weight:700;padding:2px 6px;border-radius:6px;">🏠 Evde</span>` : ""}
                  ${pMe.rating ? `<span style="position:absolute;top:6px;right:6px;background:rgba(15,23,42,0.88);color:#fcd34d;font-size:10px;font-weight:800;padding:2px 6px;border-radius:6px;">⭐ ${pMe.rating}</span>` : ""}
                </div>
                <div style="font-weight:700;font-size:12.5px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${escapeHtml(b.title)}</div>
                <div class="muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(b.author || b.genre || "—")}</div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:auto;">
                  ${statusBadgeHtml(pMe.status, pMe.page, b.pages)}
                  ${pPart.status && pPart.status !== "none" ? `<span class="badge" style="font-size:9.5px;">${partnerName()[0]}: ${pPart.status === "read" ? "✅" : pPart.status === "reading" ? "📖" : "🎯"}${pPart.rating ? ` ${pPart.rating}` : ""}</span>` : ""}
                  ${b.lentTo ? `<span class="badge amber" style="font-size:9.5px;">🤝 ${escapeHtml(b.lentTo)}</span>` : ""}
                </div>
              </div>`;
          }).join("")}
        </div>`
      : `<div class="card" style="text-align:center;padding:24px;">
           <div style="font-size:32px;margin-bottom:6px;">📚</div>
           <div style="font-weight:700;margin-bottom:4px;">Bu filtrede henüz kitap yok</div>
           <div class="muted" style="font-size:12px;">Sağ üstteki + ile, <b>📸 Raf Tara</b> ile evdeki rafın fotoğrafını çek veya <b>📷 Barkod</b> / <b>🔍 Ara</b> ile hemen başla!</div>
         </div>`}` : ""}`;
    sayacIsle();
  } else if (currentKitapTab === "ai") {
    box.innerHTML = `
      <div class="card">
        <div style="font-weight:800;font-size:15px;margin-bottom:6px;">✨ Zevke Göre AI Kitap Danışmanı</div>
        <div class="muted" style="font-size:12px;margin-bottom:10px;line-height:1.4;">
          Okuduğunuz ve puanladığınız kitaplara göre önerir; evde zaten olanları tekrar önermez (veya istersen sadece evdeki okunmamış raftan seçer).
        </div>
        <div class="grid-3" style="gap:6px;margin-bottom:8px;">
          <button class="btn btn-xs ${bookAiTarget === "zeynep" ? "btn-purple" : "btn-ghost"}" onclick="setBookAiTarget('zeynep')">👤 Zeynep</button>
          <button class="btn btn-xs ${bookAiTarget === "alperen" ? "btn-cyan" : "btn-ghost"}" onclick="setBookAiTarget('alperen')">👤 Alperen</button>
          <button class="btn btn-xs ${bookAiTarget === "ikimiz" ? "btn-green" : "btn-ghost"}" onclick="setBookAiTarget('ikimiz')">💑 İkimiz</button>
        </div>
        <div class="grid-2" style="gap:6px;margin-bottom:8px;">
          <button class="btn btn-xs ${bookAiMode === "new" ? "btn-amber" : "btn-ghost"}" onclick="setBookAiMode('new')">🆕 Yeni Kitap Öner</button>
          <button class="btn btn-xs ${bookAiMode === "shelf" ? "btn-amber" : "btn-ghost"}" onclick="setBookAiMode('shelf')">🏠 Evdeki Raftan Seç</button>
        </div>
        <input id="bookAiMoodInput" value="${escapeHtml(bookAiMood)}" placeholder="Ruh hali veya tür (örn: sürükleyici polisiye, kısa klasik, Japon edebiyatı...)" />
        <button class="btn btn-purple" style="width:100%;" onclick="generateBookRecommendations()" ${bookAiBusy ? "disabled" : ""}>
          ${bookAiBusy ? "⏳ Zevkin analiz ediliyor..." : "✨ Kitap Önerisi Getir"}
        </button>
      </div>

      ${bookAiRecs.length ? bookAiRecs.map((r, idx) => `
        <div class="card" style="display:flex;gap:12px;align-items:flex-start;">
          ${r.cover ? `<img src="${escapeHtml(r.cover)}" loading="lazy" style="width:68px;height:102px;border-radius:8px;object-fit:cover;flex-shrink:0;" />`
            : `<div style="width:68px;height:102px;border-radius:8px;background:${spineColorFor(r.title)};display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0;">📖</div>`}
          <div style="flex:1;min-width:0;">
            <div style="font-weight:800;font-size:14px;">${escapeHtml(r.title)}</div>
            <div class="muted" style="font-size:12px;">${escapeHtml(r.author || "—")} • ${escapeHtml(r.genre)}</div>
            <div style="font-size:12.5px;margin-top:6px;line-height:1.4;">${escapeHtml(r.reason)}</div>
            <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap;">
              ${r.fromShelf && r.localId
                ? `<button class="btn btn-xs btn-cyan" onclick="openBookDetail(${r.localId})">📖 Kitabı Aç</button>`
                : `<button class="btn btn-xs btn-green" onclick="addRecBookToWishlist(${idx})">+ İstek Listesi</button>
                   <button class="btn btn-xs btn-purple" onclick="addRecBookToRadar(${idx})">🏷️ Fiyat Radarına At</button>`}
            </div>
          </div>
        </div>`).join("") : ""}`;
  } else {
    const year = new Date().getFullYear();
    const goals = state.shared.bookGoals || { alperen: 12, zeynep: 24 };
    const myGoal = Number(goals[me]) || 12;
    const partGoal = Number(goals[partner]) || 12;
    const myReadYear = all.filter(b => b[me]?.status === "read" && Number(b[me]?.finishedYear) === year).length;
    const partReadYear = all.filter(b => b[partner]?.status === "read" && Number(b[partner]?.finishedYear) === year).length;
    const myPct = Math.min(100, Math.round((myReadYear / myGoal) * 100));
    const partPct = Math.min(100, Math.round((partReadYear / partGoal) * 100));
    const totalOwned = all.filter(b => b.owned).length;
    const myPages = all.filter(b => b[me]?.status === "read").reduce((s, b) => s + (Number(b.pages) || 0), 0);
    const lentList = all.filter(b => b.lentTo);

    const genreCounts = {};
    all.forEach(b => { const g = b.genre || "Diğer"; genreCounts[g] = (genreCounts[g] || 0) + 1; });
    const topGenres = Object.entries(genreCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

    box.innerHTML = `
      <div class="card">
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:800;">🎯 ${year} Okuma Hedefi</div>
          <button class="btn btn-xs btn-ghost" onclick="editBookGoal()">✏️ Hedefimi Düzenle</button>
        </div>
        <div style="margin-bottom:10px;">
          <div class="row" style="font-size:13px;margin-bottom:4px;"><b>${myName()}</b><span>${myReadYear} / ${myGoal} kitap (%${myPct})</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${myPct}%"></div></div>
        </div>
        <div>
          <div class="row" style="font-size:13px;margin-bottom:4px;"><b>${partnerName()}</b><span>${partReadYear} / ${partGoal} kitap (%${partPct})</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${partPct}%;background:linear-gradient(90deg,#a855f7,#ec4899);"></div></div>
        </div>
      </div>

      <div class="card">
        <div class="grid-3">
          <div class="macro-box"><div class="macro-lbl">🏠 Evde</div><div class="macro-val">${totalOwned}</div></div>
          <div class="macro-box"><div class="macro-lbl">✅ Okuduğum</div><div class="macro-val" style="color:#6ee7b7;">${all.filter(b => b[me]?.status === "read").length}</div></div>
          <div class="macro-box"><div class="macro-lbl">📄 Sayfa</div><div class="macro-val" style="color:#93c5fd;">${myPages.toLocaleString("tr-TR")}</div></div>
        </div>
      </div>

      ${topGenres.length ? `
        <div class="card">
          <div style="font-weight:700;margin-bottom:8px;">📊 En Çok Bulunan Türler</div>
          ${topGenres.map(([g, c]) => `
            <div class="row" style="margin-bottom:6px;font-size:13px;">
              <span>${escapeHtml(g)}</span>
              <span class="badge">${c} kitap</span>
            </div>`).join("")}
        </div>` : ""}

      ${lentList.length ? `
        <div class="card" style="border:1px solid rgba(245,158,11,0.35);">
          <div style="font-weight:700;margin-bottom:8px;">🤝 Ödünç Verilen Kitaplar (${lentList.length})</div>
          ${lentList.map(b => `
            <div class="row" style="margin-bottom:6px;cursor:pointer;" onclick="openBookDetail(${b.id})">
              <span style="font-size:13px;font-weight:600;">${escapeHtml(b.title)}</span>
              <span class="badge amber">${escapeHtml(b.lentTo)}</span>
            </div>`).join("")}
        </div>` : ""}`;
  }
}
