import { eseHaber } from "./notify.js?v=9.12.2";
import {
  state, saveLocal, ASSIGNEES, todayISO, formatShortDate, daysUntil, escapeHtml, profileDisplayName, haftaAdi, tirnakKod } from "./state.js?v=9.12.2";
import { getForecastForDate } from "./hava.js?v=9.12.2";
import { pushSharedToCloud, pushPersonalToCloud } from "./firebase.js?v=9.12.2";
import { kardesler, planSozu, PLAN_TUR, TEKRAR_SEC, kayitIkon, kimin, kuralKur, kuralSec, kuralSozu, ilkGun, seriBul, seriSozu, seriKaydi, seriEsle, tekil, haftaGunu } from "./tekrar.js?v=9.12.2";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.12.2";
import { fileToBase64Resized } from "./ev.js?v=9.12.2";
import { ozelAc, ozelKapali } from "./security.js?v=9.12.2";
import { hediyeKisi, dogumGunuKarti, dogumGunuEksik } from "./hediye.js?v=9.12.2";
import { konuMu } from "./suzgec.js?v=9.12.2";
import { showToast, odakKoruyarak, fetchWithTimeout, shareViaWhatsApp, WA_ICON_SVG, sadeYazi } from "./ui.js?v=9.12.2";
import { kunyeHtml } from "./jarvis-yol.js?v=9.12.2";
import { filmIzlendi } from "./film.js?v=9.12.2";

const VIZYON_CACHE_KEY = "arslanlife_vizyon_tr_v1";
const VIZYON_TTL_MS = 6 * 60 * 60 * 1000; // 6 saat önbellek

let currentEtkinlikTab = "ajanda"; // "ajanda" | "vizyon" | "ozel"
let eventFilter = "yaklasan"; // "yaklasan" | "gecmis"
let vizyonMovies = [];
let vizyonUpdatedAt = 0;
let vizyonLoading = false;
let vizyonError = "";
let vizyonSearch = "";
let etkinlikFormu = false, duzenlenenEtkinlik = null, acikEtkinlik = null, radarIstendi = false;
let pendingPrefill = null; // { title, cat, note }

function activeEvents() {
  return (state.shared.events || []).filter(e => !e.deleted);
}

export function catIcon(cat, kayit = null) {
  if (kayit) return kayitIkon(kayit, catIcon(kayit.cat));
  if (PLAN_TUR[cat]) return PLAN_TUR[cat];
  const c = String(cat || "").toLowerCase();
  if (c.includes("sinema")) return "🎬";
  if (c.includes("tiyatro")) return "🎭";
  if (c.includes("konser")) return "🎵";
  if (c.includes("restoran")) return "🍽️";
  if (c.includes("maç") || c.includes("spor")) return "🏟️";
  if (c.includes("randevu")) return "📅";
  if (c.includes("ustalık")) return "🎓";
  return "🎟️";
}

export function setEtkinlikTab(tab) {
  if (tab === "kapsul") { window.openApp("ikimiz"); return; }
  currentEtkinlikTab = ["ajanda", "vizyon", "ozel", "ankara"].includes(tab) ? tab : "ajanda";
  ["ajanda", "vizyon", "ozel", "ankara"].forEach(t => {
    document.getElementById("etkinlikTab-" + t)?.classList.toggle("active", t === currentEtkinlikTab);
  });
  renderEtkinlik();
  if (currentEtkinlikTab === "vizyon" && !vizyonMovies.length && !vizyonLoading) {
    loadNowPlayingTR(false);
  }
  if (currentEtkinlikTab === "ankara" && !ankaraEventsLoaded) {
    loadAnkaraRadarData(false);
  }
}

function activeSpecialDays() {
  return (state.shared.specialDays || []).filter(s => !s.deleted);
}

function daysUntilSpecialDay(monthDay) {
  if (!monthDay || !/^\d{2}-\d{2}$/.test(monthDay)) return 999;
  const [m, d] = monthDay.split("-").map(Number);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let target = new Date(today.getFullYear(), m - 1, d);
  if (target < today) target = new Date(today.getFullYear() + 1, m - 1, d);
  return Math.round((target - today) / 86400000);
}

function specialDayIcon(kind) {
  if (kind === "Doğum Günü") return "🎂";
  if (kind === "Yıldönümü") return "💍";
  return "🎁";
}

const benKim = () => (state.config.profile === "zeynep" ? "zeynep" : "alperen");
// Hediye fikri yalnız yazana görünür. Yazarı belli olmayan eski notlar ikisinde de listede durur, hatırlatmada yazmaz.
const hediyeNotu = (sp) => sp.hediyeler?.[benKim()] || (sp.giftIdea || "");

let duzenlenenOzel = null;
export function editSpecialDay(id) {
  duzenlenenOzel = id || null;
  renderEtkinlik();
  if (id) document.getElementById("spNameInput")?.scrollIntoView({ block: "center", behavior: "smooth" });
}

export function addSpecialDay() {
  const name = (document.getElementById("spNameInput")?.value || "").trim();
  const kind = document.getElementById("spKindSelect")?.value || "Doğum Günü";
  const dateVal = document.getElementById("spDateInput")?.value || "";
  const giftIdea = (document.getElementById("spGiftInput")?.value || "").trim();
  if (!name || !dateVal) {
    showToast("İsim ve tarih gerekli.", { type: "error" });
    return;
  }
  const parts = dateVal.split("-");
  const year = parts[0] ? Number(parts[0]) : null;
  const monthDay = parts.length >= 3 ? `${parts[1]}-${parts[2]}` : "";
  if (!monthDay) return;
  if (!Array.isArray(state.shared.specialDays)) state.shared.specialDays = [];
  const now = Date.now(), yil = year && year > 1900 && year <= new Date().getFullYear() ? year : null;
  const eski = duzenlenenOzel && activeSpecialDays().find(x => x.id === duzenlenenOzel);
  if (eski) {
    // Yıl bilinmiyorsa form bu yılı gösterir; tarihe dokunulmadıysa yıl uydurulmaz.
    Object.assign(eski, { name, kind, monthDay, year: !eski.year && yil === new Date().getFullYear() ? null : yil, updatedAt: now });
    if (giftIdea !== hediyeNotu(eski) && (giftIdea || !ozelKapali())) { eski.hediyeler = { ...(eski.hediyeler || {}), [benKim()]: giftIdea }; eski.giftIdea = ""; }
  } else {
    state.shared.specialDays.unshift({
      id: now, updatedAt: now, name, kind, monthDay, year: yil,
      giftIdea: "", hediyeler: giftIdea ? { [benKim()]: giftIdea } : {}, deleted: false
    });
  }
  duzenlenenOzel = null;
  document.activeElement?.blur?.();
  document.dispatchEvent(new Event("arslan:sira"));
  ["spNameInput", "spDateInput", "spGiftInput"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
  showToast(`${specialDayIcon(kind)} "${name}" ${eski ? "güncellendi" : "özel günlere eklendi! Yaklaşınca haber veririm"}.`, { type: "success" });
}

// JARVIS'in tanıdığı kişinin doğum günü: gün biliniyorsa eklenir, bilinmiyorsa form adıyla açılır.
export function dogumGunuEkle(ad) {
  const x = dogumGunuEksik().find(k => k.ad === ad);
  if (!x) return;
  if (!x.gun) {
    const n = document.getElementById("spNameInput"), t = document.getElementById("spDateInput");
    if (n) { n.value = ad; n.scrollIntoView({ block: "center", behavior: "smooth" }); }
    t?.focus();
    return;
  }
  const now = Date.now(), k = { id: now, updatedAt: now, name: ad, kind: "Doğum Günü", ...x.gun, giftIdea: "", hediyeler: {}, deleted: false };
  if (!Array.isArray(state.shared.specialDays)) state.shared.specialDays = [];
  state.shared.specialDays.unshift(k);
  const bitir = () => { document.dispatchEvent(new Event("arslan:sira")); saveLocal(); pushSharedToCloud(); renderEtkinlik(); };
  bitir();
  showToast(`🎂 ${ad} eklendi, yaklaşınca haber veririm.`, { undoLabel: "Geri Al", onUndo: () => { k.deleted = true; k.updatedAt = Date.now(); bitir(); } });
}
export function dogumGunuGec(ad) {
  const j = state.jarvis || (state.jarvis = {});
  j.dogumGec = [...new Set([...(j.dogumGec || []), String(ad).toLocaleLowerCase("tr-TR").trim()])];
  saveLocal(); pushPersonalToCloud(); renderEtkinlik();
}

export function editSpecialDayGift(id) {
  const sp = activeSpecialDays().find(x => x.id === id);
  if (!sp) return;
  if (ozelKapali()) { showToast("Hediye fikirlerin kilitli.", { undoLabel: "Kilidi aç", onUndo: () => ozelAc() }); return; }
  const val = prompt(`"${sp.name}" için hediye fikrin (yalnız sen görürsün):`, hediyeNotu(sp));
  if (val === null) return;
  sp.hediyeler = { ...(sp.hediyeler || {}), [benKim()]: val.trim() };
  sp.giftIdea = "";
  sp.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
  showToast("Hediye fikri güncellendi 🎁", { type: "success" });
}

function activeTimeCapsules() {
  return (state.shared.timeCapsules || []).filter(c => !c.deleted);
}

export function addTimeCapsule() {
  const title = (document.getElementById("tcTitleInput")?.value || "").trim();
  const to = document.getElementById("tcToSelect")?.value || "İkimiz";
  const unlockDate = document.getElementById("tcDateInput")?.value || "";
  const message = (document.getElementById("tcMsgInput")?.value || "").trim();
  if (!title || !unlockDate || !message) {
    showToast("Başlık, açılış tarihi ve mesaj gerekli.", { type: "error" });
    return;
  }
  if (!Array.isArray(state.shared.timeCapsules)) state.shared.timeCapsules = [];
  const now = Date.now();
  state.shared.timeCapsules.unshift({
    id: now, updatedAt: now,
    from: profileDisplayName(),
    to, title, message, unlockDate,
    createdDate: todayISO(),
    openedAt: null,
    deleted: false
  });
  ["tcTitleInput", "tcDateInput", "tcMsgInput"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
  showToast(`💌 "${title}" zaman kapsülü mühürlendi!`, { type: "success" });
}

export function openTimeCapsule(id) {
  const cap = activeTimeCapsules().find(c => c.id === id);
  if (!cap) return;
  if ((cap.unlockDate || "") > todayISO()) {
    showToast("🔒 Bu kapsülün açılış tarihi henüz gelmedi!", { type: "info" });
    return;
  }
  cap.openedAt = Date.now();
  cap.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
  showToast("💌 Zaman kapsülü açıldı!", { type: "success" });
}

export function deleteTimeCapsule(id) {
  const cap = activeTimeCapsules().find(c => c.id === id);
  if (!cap) return;
  cap.deleted = true;
  cap.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
  showToast(`"${cap.title}" kapsülü silindi`, {
    undoLabel: "Geri Al",
    onUndo: () => {
      cap.deleted = false;
      cap.updatedAt = Date.now();
      saveLocal();
      pushSharedToCloud();
      renderEtkinlik();
    }
  });
}

export function deleteSpecialDay(id) {
  const sp = activeSpecialDays().find(x => x.id === id);
  if (!sp) return;
  sp.deleted = true;
  sp.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
  showToast(`"${sp.name}" kaldırıldı`, {
    undoLabel: "Geri Al",
    onUndo: () => {
      sp.deleted = false;
      sp.updatedAt = Date.now();
      saveLocal();
      pushSharedToCloud();
      renderEtkinlik();
    }
  });
}

export function setEventFilter(f) {
  eventFilter = f;
  renderEtkinlik();
}

export function setVizyonSearch(val) {
  vizyonSearch = val || "";
  odakKoruyarak(renderEtkinlik);
}

function readVizyonCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(VIZYON_CACHE_KEY) || "null");
    if (raw && Array.isArray(raw.movies) && Date.now() - (raw.fetchedAt || 0) < VIZYON_TTL_MS) {
      return raw;
    }
  } catch {}
  return null;
}

function writeVizyonCache(movies) {
  try {
    localStorage.setItem(VIZYON_CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), movies }));
  } catch {}
}

export async function loadNowPlayingTR(force = false) {
  const key = (state.config.tmdbKey || "").trim();
  if (!key) {
    vizyonError = "";
    vizyonMovies = [];
    renderEtkinlik();
    return;
  }
  if (!force) {
    const cached = readVizyonCache();
    if (cached) {
      vizyonMovies = cached.movies;
      vizyonUpdatedAt = cached.fetchedAt;
      vizyonError = "";
      renderEtkinlik();
      return;
    }
  }
  if (vizyonLoading) return;
  vizyonLoading = true;
  vizyonError = "";
  renderEtkinlik();
  try {
    const url = `https://api.themoviedb.org/3/movie/now_playing?api_key=${encodeURIComponent(key)}&region=TR&language=tr-TR&page=1`;
    const r = await fetchWithTimeout(url, {}, 10000);
    if (!r.ok) {
      throw new Error(r.status === 401 ? "TMDB API anahtarı geçersiz." : `TMDB yanıt vermedi (HTTP ${r.status}).`);
    }
    const data = await r.json();
    const list = (data.results || [])
      .filter(m => m && m.title)
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 24)
      .map(m => ({
        id: m.id,
        title: m.title,
        originalTitle: m.original_title || "",
        poster: m.poster_path ? `https://image.tmdb.org/t/p/w185${m.poster_path}` : "",
        rating: m.vote_average ? Number(m.vote_average).toFixed(1) : "",
        releaseDate: m.release_date || "",
        overview: (m.overview || "").trim()
      }));
    vizyonMovies = list;
    vizyonUpdatedAt = Date.now();
    writeVizyonCache(list);
    if (force) showToast(`🎬 Türkiye'de vizyondaki ${list.length} film güncellendi!`, { type: "success" });
  } catch (e) {
    vizyonError = e.message || "Vizyondaki filmler alınamadı.";
  } finally {
    vizyonLoading = false;
    renderEtkinlik();
  }
}

export function planCinemaFromMovie(tmdbId) {
  const m = vizyonMovies.find(x => x.id === tmdbId);
  if (!m) return;
  pendingPrefill = {
    title: m.title,
    cat: "Sinema",
    note: m.rating ? `TMDB ⭐ ${m.rating} • Vizyon filmi` : "Vizyon filmi"
  };
  setEtkinlikTab("ajanda");
  showToast(`🎬 "${m.title}" forma aktarıldı — salon ve saati seçip ekle!`, { type: "success", duration: 3500 });
  setTimeout(() => {
    const venueInp = document.getElementById("evVenueInput");
    if (venueInp) {
      venueInp.focus();
      venueInp.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, 60);
}

export function saveVizyonToFilmList(tmdbId) {
  const m = vizyonMovies.find(x => x.id === tmdbId);
  if (!m) return;
  if (!Array.isArray(state.films)) state.films = [];
  if (state.films.some(f => f.id === m.id || (f.title || "").toLowerCase() === m.title.toLowerCase())) {
    showToast(`"${m.title}" zaten Film & Dizi listende.`);
    return;
  }
  state.films.unshift({
    id: m.id,
    media_type: "movie",
    title: m.title,
    year: (m.releaseDate || "").slice(0, 4),
    poster: m.poster,
    vote: m.rating || "-",
    status: "izleyecegim",
    myRate: 0
  });
  saveLocal();
  pushPersonalToCloud();
  renderEtkinlik();
  showToast(`🎬 "${m.title}" Film & Dizi listene eklendi!`, { type: "success" });
}

// Etkinlik -> Film / Mekan Otomatik Aktarım
export function transferCinemaEventToFilm(eventId, stars) {
  const ev = state.shared.events.find(x => x.id === eventId);
  if (!ev) return;
  const rating = Math.max(1, Math.min(5, Number(stars) || 4));
  filmIzlendi({ title: ev.title, year: "", media_type: "movie", vote: "-" }, { t: ev.date || todayISO(), yer: "sinema", puan: rating });
  ev.transferred = true;
  ev.updatedAt = Date.now();
  saveLocal();
  pushPersonalToCloud();
  pushSharedToCloud();
  renderEtkinlik();
  showToast(`🎬 "${ev.title}" (${rating}⭐) Film Listene 'İzlendi' olarak işlendi!`, { type: "success" });
}

export function transferRestaurantEventToPlace(eventId) {
  const ev = state.shared.events.find(x => x.id === eventId);
  if (!ev) return;
  const placeName = (ev.venue || ev.title || "").trim();
  if (!placeName) return;
  if (!Array.isArray(state.places)) state.places = [];
  const hit = state.places.find(p => !p.deleted && (p.name || "").toLowerCase() === placeName.toLowerCase());
  const now = Date.now();
  if (hit) {
    hit.status = "visited";
    hit.gidildi = ev.date || todayISO();
    hit.updatedAt = now;
  } else {
    state.places.unshift({
      id: now,
      updatedAt: now,
      name: placeName,
      cat: "Restoran",
      country: "Türkiye",
      city: "",
      note: ev.note || `${formatShortDate(ev.date)} etkinliğinden aktarıldı`,
      rate: 4,
      status: "visited",
      gidildi: ev.date || todayISO()
    });
  }
  ev.transferred = true;
  ev.updatedAt = now;
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
  showToast(`🍽️ "${placeName}" Mekan Rehberine 'Gidildi' olarak eklendi!`, { type: "success" });
}

export function dismissEventTransfer(eventId) {
  const ev = state.shared.events.find(x => x.id === eventId);
  if (!ev) return;
  ev.transferred = true;
  ev.updatedAt = Date.now();
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
}

export function shareEventWhatsApp(id) {
  const ev = activeEvents().find(x => x.id === id);
  if (!ev) return;
  const lines = [
    `${catIcon(ev.cat, ev)} ${ev.title}`,
    `📅 ${seriSozu(ev) ? `${seriSozu(ev)}, sıradaki ` : ""}${formatShortDate(ev.date)}${ev.time ? ` • ${ev.time}` : ""}`,
    ev.venue ? `📍 ${ev.venue}` : "",
    ev.note ? `📝 ${ev.note}` : ""
  ].filter(Boolean);
  shareViaWhatsApp(lines.join("\n"));
}

export function addEvent() {
  const al = (id) => (document.getElementById(id)?.value || "").trim();
  const title = al("evTitleInput"), date = al("evDateInput") || todayISO(), time = al("evTimeInput") || "20:00", venue = al("evVenueInput"), cat = al("evCatSelect") || "Konser", note = al("evNoteInput");
  const sure = Math.min(720, Math.max(0, Math.round(Number(al("evSureInput")) || 0))), kisi = al("evKisiInput"), tekrar = al("evTekrarSelect"), bitis = al("evBitisInput");
  if (!title) { showToast("Etkinliğin adını yaz."); return; }
  const now = Date.now(), eski = activeEvents().find(e => e.id === duzenlenenEtkinlik), seri = eski && seriBul(eski), kardes = al("evKapsamSelect") === "kardes" && tekrar ? kardesler(seri).filter(x => x !== seri && !x.sablon.randevu) : [], plan = Boolean(PLAN_TUR[cat]);
  const alan = { title, time, venue, cat, note, sure, plan, ...(eski?.randevu ? { randevu: { ...eski.randevu, kisi } } : { kime: al("evKimeSelect") || "İkimiz", kisi }), ...(eski && eski.venue !== venue ? { kunye: null } : {}) };
  const kural = tekrar === "ayni" ? seri?.kural : tekrar ? kuralKur(tekrar, [], date) : null;
  if (seri && al("evKapsamSelect") !== "tek") {
    if (kural) {
      const degisti = kuralSozu(kural) !== kuralSozu(seri.kural) || (eski.date !== date && kural.tip === "hafta" && kural.gunler.length === 1 && haftaGunu(date) !== kural.gunler[0]);
      const k = degisti && tekrar === "ayni" ? { ...kural, gunler: [haftaGunu(date)] } : kural;
      Object.assign(seri, { sablon: { ...seri.sablon, ...alan }, bitis, updatedAt: now }, degisti ? { kural: k, bas: ilkGun(k, date, time), atla: [] } : {});
    } else {
      // Tekrar kapatıldı: seçili gün tek seferlik kayıt olarak kalır.
      Object.assign(seri, { deleted: true, updatedAt: now });
      state.shared.events.unshift({ ...seri.sablon, ...alan, id: now, updatedAt: now, date });
    }
    seriEsle(seri);
    kardes.forEach(x => { Object.assign(x, { sablon: { ...x.sablon, venue, sure, kisi, note, ...(alan.kime ? { kime: alan.kime } : {}), ...("kunye" in alan ? { kunye: null } : {}) }, updatedAt: now }); seriEsle(x); });
  } else if (kural && !seri) {
    if (eski) Object.assign(eski, { deleted: true, updatedAt: now });
    const { id, updatedAt, date: _, deleted, seri: _s, seriGun, seriOzel, ...kalan } = eski || {}, s = seriKaydi(now, { ...kalan, ...alan }, kural, ilkGun(kural, date, time), bitis);
    (state.shared.seriler ||= []).unshift(s);
    seriEsle(s);
  } else if (eski) Object.assign(eski, alan, { date, updatedAt: now, ...(seri ? { seriOzel: true } : {}) });
  else state.shared.events.unshift({ id: now, updatedAt: now, ...alan, date });
  pendingPrefill = null;
  etkinlikFormu = false; duzenlenenEtkinlik = null;
  document.dispatchEvent(new Event("arslan:sira"));
  saveLocal();
  pushSharedToCloud();
  renderEtkinlik();
  showToast(eski ? "Güncellendi." : `${catIcon(cat, { ...alan })} "${title}" ajandaya eklendi${kural ? `, ${kuralSozu(kural)}` : ""}!`, { type: "success" });
}
export function etkinlikForm(ac = true) {
  etkinlikFormu = ac; duzenlenenEtkinlik = null; pendingPrefill = null;
  renderEtkinlik();
}
export function etkinlikTekrar(v) { document.getElementById("evBitisKutu")?.classList.toggle("hidden", !v); }
export function etkinlikAc(id, ac = false) { silSor = null; acikEtkinlik = acikEtkinlik === id && !ac ? null : id; renderEtkinlik(); }

const ETKINLIK_TUR = ["Sinema", "Konser", "Tiyatro", "Restoran", "Maç / Spor", "Randevu"];
let biletOkunuyor = false, silSor = null;
// Bilet, afiş ya da rezervasyon ekran görüntüsü formu doldurur; kaydı kişi yapar.
export async function handleEventPhoto(event) {
  const file = event?.target?.files?.[0];
  if (event?.target) event.target.value = "";
  if (!file || biletOkunuyor) return;
  if (!state.config.geminiKey) { showToast("Bilet okumak için Ayarlar'dan Gemini anahtarı eklemelisin.", { type: "error" }); return; }
  biletOkunuyor = true;
  renderEtkinlik();
  try {
    const p = extractJsonObject(await callGemini([
      { text: `Bu bir etkinlik bileti, afişi ya da rezervasyon görüntüsü. Bugün ${todayISO()}. SADECE şu JSON'u döndür:
{"ad":"etkinliğin adı","tur":"${ETKINLIK_TUR.join("|")}","tarih":"YYYY-MM-DD","saat":"SS:DD","yer":"salon ya da mekan","not":"koltuk, sıra, kapı"}
Yıl yazmıyorsa bugünden sonraki ilk uygun yılı kullan. Okuyamadığın alanı boş bırak, uydurma. Barkod ve bilet numarasını yazma.` },
      { inlineData: { mimeType: "image/jpeg", data: await fileToBase64Resized(file) } }
    ], true)) || {};
    const ad = String(p.ad || "").trim();
    if (!ad || konuMu(ad)) throw new Error("etkinliğin adı görünmüyor");
    pendingPrefill = {
      title: ad.slice(0, 120), cat: ETKINLIK_TUR.includes(p.tur) ? p.tur : "Konser", date: /^\d{4}-\d{2}-\d{2}$/.test(p.tarih || "") ? p.tarih : "",
      time: /^([01]\d|2[0-3]):[0-5]\d$/.test(p.saat || "") ? p.saat : "", venue: String(p.yer || "").trim().slice(0, 120), note: String(p.not || "").trim().slice(0, 160)
    };
    showToast(pendingPrefill.date ? "Okudum. Kontrol edip ajandaya ekle." : "Okudum ama tarih görünmüyor, sen seç.", { type: "success", duration: 5000 });
  } catch (e) {
    showToast("Okunamadı: " + (e.message || "bağlantı"), { type: "error", duration: 4000 });
  } finally {
    biletOkunuyor = false;
    renderEtkinlik();
  }
}

export function editEvent(id) {
  const ev = activeEvents().find(x => x.id === id);
  if (!ev) return;
  duzenlenenEtkinlik = id; etkinlikFormu = true; pendingPrefill = { ...ev, kisi: ev.randevu?.kisi || ev.kisi || "" };
  renderEtkinlik();
  document.getElementById("evTitleInput")?.scrollIntoView({ block: "center", behavior: "smooth" });
}

// Tekrarlayan kayıtta önce sorulur: yalnız o gün mü, hepsi mi.
export function deleteEvent(id, kapsam = "") {
  const ev = state.shared.events.find(x => x.id === id), s = ev && seriBul(ev);
  if (!ev) return;
  if (s && !kapsam) { silSor = silSor === id ? null : id; renderEtkinlik(); return; }
  silSor = null;
  const atla = s?.atla || [], grup = !s ? [] : kapsam === "plan" ? kardesler(s) : [s], bitir = () => { saveLocal(); pushSharedToCloud(); renderEtkinlik(); };
  const yap = (sil) => {
    const now = Date.now();
    if (s && kapsam !== "tek") grup.forEach(x => { Object.assign(x, { deleted: sil, updatedAt: now }); seriEsle(x); });
    else {
      if (s) Object.assign(s, { atla: sil ? [...atla, ev.seriGun] : atla, updatedAt: now });
      Object.assign(ev, { deleted: sil, updatedAt: now });
    }
    if (s && kapsam === "tek") seriEsle(s);
    bitir();
  };
  yap(true);
  showToast(`"${ev.title}" ${s && kapsam !== "tek" ? "bütün günleriyle silindi" : "silindi"}.`, { duration: 4500, undoLabel: "Geri Al", onUndo: () => yap(false) });
}

// One-tap Apple Calendar (.ics) export (RFC 5545)
export function exportEventToICS(id) {
  const ev = activeEvents().find(x => x.id === id);
  if (!ev) return;
  const [y, m, d] = (ev.date || todayISO()).split("-");
  const [hh, mm] = (ev.time || "20:00").split(":");
  const startDt = new Date(Number(y), Number(m) - 1, Number(d), Number(hh || 20), Number(mm || 0));
  const endDt = new Date(startDt.getTime() + (ev.sure || 120) * 60000), kural = seriBul(ev)?.kural, bitis = seriBul(ev)?.bitis;

  const fmt = (dt) => {
    const pad = n => String(n).padStart(2, "0");
    return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
  };
  const esc = s => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ArslanLife//TR",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:arslanlife-${ev.id}@arslanlife`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(startDt)}`,
    `DTEND:${fmt(endDt)}`,
    kural ? `RRULE:${kural.tip === "ay" ? `FREQ=MONTHLY;BYMONTHDAY=${kural.ayGunu > 28 ? `${Array.from({ length: kural.ayGunu - 27 }, (_, i) => 28 + i).join(",")};BYSETPOS=-1` : kural.ayGunu}` : `FREQ=WEEKLY;INTERVAL=${kural.ara || 1};WKST=MO;BYDAY=${kural.gunler.map(n => ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][n]).join(",")}`}${bitis ? `;UNTIL=${bitis.replace(/-/g, "")}T235959` : ""}` : "",
    `SUMMARY:${esc(ev.title)}`,
    ev.venue ? `LOCATION:${esc(ev.venue)}` : "",
    ev.note ? `DESCRIPTION:${esc(ev.cat + " - " + ev.note)}` : `DESCRIPTION:${esc(ev.cat)}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].filter(Boolean).join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${ev.title.toLowerCase().replace(/[^a-z0-9ğüşöçı]+/gi, "-")}.ics`;
  a.click();
}

export function getUpcomingEventAlerts() {
  const today = todayISO();
  const evAlerts = activeEvents()
    .map(ev => ({ ev, d: daysUntil(ev.date) }))
    .filter(x => x.d != null && x.d >= 0 && x.d <= (x.ev.seri ? 6 : 14))
    .map(({ ev, d }) => {
      const wx = d <= 7 ? getForecastForDate(ev.date) : null;
      const wxWarn = wx && wx.rainy ? ` • ${wx.icon} %${wx.rainProb} yağış` : "";
      return {
        kind: "etkinlik",
        git: ["etkinlik", "ajanda", `etkinlik-${ev.id}`],
        icon: catIcon(ev.cat, ev),
        title: `${ev.title}${ev.venue ? ` • ${ev.venue}` : ""}${wxWarn}`,
        badge: d === 0 ? `Bugün ${ev.time || ""}` : `${d} gün`,
        date: ev.date,
        urgent: d <= 2 || !!(wx && wx.rainy && d <= 4),
        sortD: d
      };
    });
  const spAlerts = activeSpecialDays()
    .map(sp => ({ sp, d: daysUntilSpecialDay(sp.monthDay) }))
    .filter(x => x.d >= 0 && x.d <= 7)
    .map(({ sp, d }) => {
      const spD = new Date();
      spD.setHours(12, 0, 0, 0);
      spD.setDate(spD.getDate() + d);
      const spIso = `${spD.getFullYear()}-${String(spD.getMonth() + 1).padStart(2, "0")}-${String(spD.getDate()).padStart(2, "0")}`;
      return {
      kind: "etkinlik",
      git: ["etkinlik", "ozel", `ozel-${sp.id}`],
      icon: specialDayIcon(sp.kind),
      title: `${sp.name} (${sp.kind})${sp.hediyeler?.[benKim()] ? " • 🎁 fikrin hazır" : ""}`,
      badge: d === 0 ? "Bugün 🎉" : `${d} gün`,
      date: spIso,
      urgent: d <= 2,
      sortD: d
      };
    });
  const capAlerts = activeTimeCapsules()
    .filter(c => !c.openedAt && c.unlockDate && c.unlockDate <= today)
    .map(c => ({
      kind: "etkinlik",
      git: ["ikimiz", "kapsul", `kapsul-${c.id}`],
      icon: "💌",
      title: `Zaman Kapsülü Açıldı: ${c.title} (${c.from} → ${c.to})`,
      badge: "Açılmaya Hazır",
      urgent: true,
      sortD: -1
    }));
  return [...capAlerts, ...evAlerts, ...spAlerts].sort((a, b) => a.sortD - b.sortD);
}

function getPendingTransferEvents() {
  return activeEvents().filter(ev => {
    if (ev.transferred) return false;
    const d = daysUntil(ev.date);
    if (d == null || d >= 0 || d < -14) return false;
    const c = String(ev.cat || "").toLowerCase();
    return c.includes("sinema") || c.includes("restoran");
  });
}

function renderAjandaTab() {
  const today = todayISO(), all = activeEvents();
  const past = all.filter(e => (e.date || "") < today).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const pendingTransfers = getPendingTransferEvents();

  const pf = pendingPrefill || {};
  const selCat = pf.cat || "Sinema", form = etkinlikFormu || pendingPrefill, pfSeri = duzenlenenEtkinlik ? seriBul(pf) : null;
  // Radar verisi ekran açıkken bir kez istenir.
  if (!ankaraEventsLoaded && !radarIstendi) { radarIstendi = true; setTimeout(() => loadAnkaraRadarData(false), 0); }

  const transferHtml = pendingTransfers.length ? pendingTransfers.slice(0, 2).map(ev => {
    const isCinema = String(ev.cat || "").toLowerCase().includes("sinema");
    return `
      <div class="card" style="border-color:rgba(139,92,246,0.45);background:rgba(139,92,246,0.1);">
        <div class="row" style="margin-bottom:6px;">
          <div style="font-weight:700;font-size:13px;">${isCinema ? "🎬" : "🍽️"} Geçen etkinlik: ${escapeHtml(ev.title)}</div>
          <button class="btn btn-xs btn-ghost" onclick="dismissEventTransfer(${ev.id})">✕</button>
        </div>
        ${isCinema ? `
          <div class="muted" style="margin-bottom:8px;">Nasıldı? Puanla, Film Listene otomatik 'İzlendi' işlensin:</div>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            ${[1, 2, 3, 4, 5].map(s => `<button class="btn btn-xs btn-purple" onclick="transferCinemaEventToFilm(${ev.id}, ${s})">${s} ⭐</button>`).join("")}
          </div>` : `
          <div class="muted" style="margin-bottom:8px;">Mekan Rehberine 'Gidildi' olarak kaydetmek ister misin?</div>
          <button class="btn btn-xs btn-green" onclick="transferRestaurantEventToPlace(${ev.id})">📍 Rehbere 'Gidildi' Kaydet</button>`}
      </div>`;
  }).join("") : "";

  return `
    <div class="mk-ust"><h2>Ajanda</h2><button class="mk-arti" onclick="etkinlikForm(${!form})" aria-label="${form ? "Formu kapat" : "Etkinlik ekle"}">${form ? "✕" : "+"}</button></div>
    ${transferHtml}
    ${form ? `<div class="card">
      <div class="row" style="margin-bottom:8px;"><div style="font-weight:700;">${duzenlenenEtkinlik ? "Kaydı düzenle" : "Yeni kayıt"}</div><label class="btn btn-xs btn-purple" style="cursor:pointer;margin:0;">${biletOkunuyor ? "⏳ Okunuyor..." : "📸 Biletten oku"}<input type="file" accept="image/*" class="hidden" onchange="handleEventPhoto(event)" /></label></div>
      <input id="evTitleInput" value="${escapeHtml(pf.title || "")}" placeholder="Adı (örn. Pilates, Teoman Konseri)" />
      <div class="grid-2" style="gap:6px;">
        <input id="evDateInput" type="date" value="${pf.date || todayISO()}" />
        <input id="evTimeInput" type="time" value="${pf.time || "20:00"}" />
      </div>
      <div class="grid-2" style="gap:6px;">
        <select id="evCatSelect" aria-label="Tür">
          ${Object.entries(PLAN_TUR).map(([k, i]) => `<option value="${k}" ${selCat === k ? "selected" : ""}>${i} ${k}</option>`).join("")}
          <option value="Sinema" ${selCat === "Sinema" ? "selected" : ""}>🎬 Sinema</option>
          <option value="Konser" ${selCat === "Konser" ? "selected" : ""}>🎵 Konser</option>
          <option value="Tiyatro" ${selCat === "Tiyatro" ? "selected" : ""}>🎭 Tiyatro</option>
          <option value="Restoran" ${selCat === "Restoran" ? "selected" : ""}>🍽️ Restoran</option>
          <option value="Maç / Spor" ${selCat === "Maç / Spor" ? "selected" : ""}>🏟️ Maç</option>
          <option value="Randevu" ${selCat === "Randevu" ? "selected" : ""}>📅 Randevu</option>
          ${[...Object.keys(PLAN_TUR), "Sinema", "Konser", "Tiyatro", "Restoran", "Maç / Spor", "Randevu"].includes(selCat) ? "" : `<option value="${escapeHtml(selCat)}" selected>${escapeHtml(selCat)}</option>`}
        </select>
        <select id="evTekrarSelect" aria-label="Tekrar" onchange="etkinlikTekrar(this.value)"><option value="">Tek sefer</option>${pfSeri ? `<option value="ayni" selected>🔁 ${escapeHtml(kuralSozu(pfSeri.kural))}</option>` : ""}${Object.entries(TEKRAR_SEC).filter(([k]) => !pfSeri || k !== kuralSec(pfSeri.kural) || pfSeri.kural.gunler?.length > 1 && k === "haftalik").map(([k, ad]) => `<option value="${k}">🔁 ${ad}</option>`).join("")}</select>
      </div>
      <div class="grid-2" style="gap:6px;">
        <input id="evSureInput" type="number" inputmode="numeric" min="0" max="720" step="5" value="${pf.sure || ""}" placeholder="Süre (dk)" aria-label="Süre, dakika" />
        ${pf.randevu ? `<div class="muted" style="align-self:center;">${escapeHtml(pf.randevu.kime || "")}</div>` : `<select id="evKimeSelect" aria-label="Kimin">${ASSIGNEES.map(x => `<option value="${x}" ${(pf.kime || "İkimiz") === x ? "selected" : ""}>${x}</option>`).join("")}</select>`}
      </div>
      <label id="evBitisKutu" class="muted ${pfSeri ? "" : "hidden"}">Bitiş günü (boşsa sürer)<input id="evBitisInput" type="date" value="${pfSeri?.bitis || ""}" /></label>
      ${pfSeri ? `<select id="evKapsamSelect" aria-label="Neye uygulansın">${kardesler(pfSeri).length > 1 ? `<option value="kardes">Yer, süre ve kişi bütün günlere (${escapeHtml(planSozu(kardesler(pfSeri)))})</option><option value="hepsi">Yalnız ${escapeHtml(kuralSozu(pfSeri.kural))} olana</option>` : `<option value="hepsi">Değişiklik bütün tekrarlara</option>`}<option value="tek">Yalnız ${kisaGun(pf.date)} gününe</option></select>` : ""}
      <input id="evVenueInput" value="${escapeHtml(pf.venue || "")}" placeholder="Yer (örn. pilates stüdyosu, CSO Ada)" />
      <input id="evNoteInput" value="${escapeHtml(pf.note || "")}" placeholder="Not (koltuk, yanına alınacak, seans)" />
      <input id="evKisiInput" value="${escapeHtml(pf.kisi || "")}" placeholder="Hoca, doktor ya da buluşulacak kişi" />
      <button class="btn btn-purple" onclick="addEvent()">${duzenlenenEtkinlik ? "Değişikliği kaydet" : "Ajandaya ekle"}</button>
    </div>` : ""}
    ${gunGunHtml(all, today)}
    ${uyabilirHtml()}
    ${past.length ? `<button class="aj-gecmis" onclick="setEventFilter('${eventFilter === "gecmis" ? "yaklasan" : "gecmis"}')">${eventFilter === "gecmis" ? "Geçmişi gizle" : `Geçmiş (${past.length})`}</button>${eventFilter === "gecmis" ? `<div class="card mk-liste">${past.map(e => etkinlikSatiri(e, true)).join("")}</div>` : ""}` : ""}`;
}

const havaSozu = (gun) => {
  const d = daysUntil(gun), w = d != null && d >= 0 && d <= 7 ? getForecastForDate(gun) : null;
  return w ? `${w.icon || ""} ${w.max ?? "?"} derece${w.rainy ? ", şemsiye al" : (w.max ?? 20) < 6 ? ", kalın giyin" : ""}`.trim() : "";
};
const kisaGun = (iso) => { const [, a, g] = iso.split("-").map(Number); return `${g} ${AY_ADI[a - 1][0].toLocaleUpperCase("tr-TR")}${AY_ADI[a - 1].slice(1)}`; };
function etkinlikSatiri(ev, tarihli) {
  const tekrar = seriSozu(ev), kisi = ev.randevu ? "" : ev.kime === "İkimiz" ? "" : ev.kime, alt = [tekrar && `🔁 ${tekrar}`, kisi, ev.sure ? `${ev.sure} dk` : "", ev.venue, havaSozu(ev.date)].filter(Boolean).join(", ") || ev.note || ev.cat || "";
  return `<div class="mk-satir" data-kayit="etkinlik-${ev.id}">
    <div class="mk-bas" onclick="etkinlikAc(${ev.id})"><span>${catIcon(ev.cat, ev)}</span><div><b>${escapeHtml([tarihli ? kisaGun(ev.date) : "", ev.time, ev.title].filter(Boolean).join(" "))}</b><small>${escapeHtml(alt)}</small></div></div>
    ${acikEtkinlik === ev.id ? `<div class="mk-detay"><p>${escapeHtml([ev.cat, `${kisaGun(ev.date)} ${ev.time || ""}`.trim(), ev.sure ? `${ev.sure} dakika` : "", ev.venue].filter(Boolean).join(", "))}</p>${tekrar ? `<p>🔁 ${escapeHtml(tekrar)}${ev.seriOzel ? ", bu günü ayrıca değiştirildi" : ""}${seriBul(ev)?.bitis ? `, son gün ${kisaGun(seriBul(ev).bitis)}` : ""}</p>` : ""}${kimin(ev) || ev.kisi ? `<p>👤 ${escapeHtml([kimin(ev), ev.kisi].filter(Boolean).join(", "))}</p>` : ""}${ev.note ? `<p>${escapeHtml(ev.note)}</p>` : ""}
      ${kunyeHtml(ev)}<div class="mk-dugme">${ev.venue && !ev.kunye ? `<button onclick="etkinlikKunye(${ev.id})">Adres ve telefon bul</button>` : ""}${ev.venue ? `<a class="mk-yol" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.venue)}" target="_blank" rel="noopener">Yol</a>` : ""}<button onclick="exportEventToICS(${ev.id})">Takvime ekle</button><button aria-label="WhatsApp'ta paylaş" onclick="shareEventWhatsApp(${ev.id})">${WA_ICON_SVG}</button><button onclick="editEvent(${ev.id})">Düzenle</button><button onclick="deleteEvent(${ev.id})">Sil</button></div>${silSor === ev.id ? `<div class="mk-dugme" style="margin-top:8px;"><button onclick="deleteEvent(${ev.id},'tek')">Yalnız ${kisaGun(ev.date)}</button><button onclick="deleteEvent(${ev.id},'hepsi')">${kardesler(seriBul(ev)).length > 1 ? `Yalnız ${escapeHtml(tekrar)} olanlar` : "Bütün tekrarları sil"}</button>${kardesler(seriBul(ev)).length > 1 ? `<button onclick="deleteEvent(${ev.id},'plan')">Bütün ${escapeHtml(ev.title)} günleri</button>` : ""}</div>` : ""}</div>` : ""}
  </div>`;
}
// Etkinlik, özel gün ve seyahat tek sırada. Yakın iki hafta gün gün, sonrası ay ay başlık alır.
function gunGunHtml(all, today) {
  const kalan = (n) => (n === 0 ? "Bugün" : n === 1 ? "Yarın" : `${n} gün kaldı`), l = [];
  tekil(all.filter(e => (e.date || "") >= today)).forEach(e => l.push({ gun: e.date, saat: e.time || "", ciz: (t) => etkinlikSatiri(e, t) }));
  ozelGunSirasi().filter(s => s.kalan <= 120).forEach(s => {
    const x = new Date(`${today}T12:00:00`); x.setDate(x.getDate() + s.kalan);
    const gun = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
    l.push({ gun, saat: "", ciz: (t) => `<div class="mk-satir"><div class="mk-bas" onclick="setEtkinlikTab('ozel')"><span>🎁</span><div><b>${t ? `${kisaGun(gun)} ` : ""}${escapeHtml(s.name)}</b><small>${kalan(s.kalan)}</small></div></div></div>` });
  });
  (state.shared.trips || []).filter(t => t && !t.deleted && t.startDate && (t.endDate || t.startDate) >= today).forEach(t => {
    const gun = t.startDate < today ? today : t.startDate, n = t.endDate ? Math.round((Date.parse(t.endDate) - Date.parse(t.startDate)) / 86400000) + 1 : 1;
    l.push({ gun, saat: "", ciz: (tr) => `<div class="mk-satir"><div class="mk-bas" onclick="openApp('seyahat')"><span>✈️</span><div><b>${tr ? `${kisaGun(gun)} ` : ""}${escapeHtml(t.title || t.destination || "Seyahat")}</b><small>${t.startDate < today ? "Şu an oradasınız" : `${n} gün, ${kalan(daysUntil(gun)).toLocaleLowerCase("tr-TR")}`}</small></div></div></div>` });
  });
  if (!l.length) return `<div class="card muted">Ajanda boş. + ile ekle ya da Vizyon'dan bir film seç.</div>`;
  l.sort((a, b) => (a.gun + a.saat).localeCompare(b.gun + b.saat));
  const gruplar = new Map();
  l.forEach(x => {
    const n = daysUntil(x.gun), yakin = n <= 14, d = new Date(`${x.gun}T12:00:00`);
    const ad = n === 0 ? "Bugün" : n === 1 ? "Yarın" : yakin ? d.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" }) : d.toLocaleDateString("tr-TR", { month: "long", ...(x.gun.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}) });
    if (!gruplar.has(ad)) gruplar.set(ad, []);
    gruplar.get(ad).push(x.ciz(!yakin));
  });
  return [...gruplar].map(([ad, s]) => `<div class="aj-gun">${ad}</div><div class="card mk-liste">${s.join("")}</div>`).join("");
}
function uyabilirHtml() {
  const var_ = new Set(activeEvents().map(e => (e.title || "").slice(0, 120))), l = radarSuz(ankaraEventsCache?.events).map((e, i) => ({ e, i })).filter(x => !var_.has(x.e.title.slice(0, 120))).sort((a, b) => !a.e.gun - !b.e.gun).slice(0, 3);
  return l.length ? `<div class="aj-gun">Size uyabilir</div><div class="card mk-liste">${l.map(({ e, i }) => `<div class="mk-satir"><div class="mk-bas"><span>${/tiyatro|oyun/i.test(`${e.title} ${e.keyword}`) ? "🎭" : /sergi/i.test(e.title) ? "🖼️" : "🎵"}</span><div><b class="iki">${escapeHtml(e.title)}</b><small>${e.gun ? kisaGun(e.gun) : "Tarihi haberde"}${e.source ? `, ${escapeHtml(e.source)}` : ""}</small></div><button class="mk-yol dolu" onclick="addAnkaraEventToAgenda(${i})">Ekle</button></div></div>`).join("")}</div>` : "";
}

function renderVizyonTab() {
  const hasKey = !!(state.config.tmdbKey || "").trim();
  if (!hasKey) {
    return `
      <div class="card">
        <div style="font-weight:700;font-size:15px;margin-bottom:6px;">🎬 Vizyondakiler (TR)</div>
        <div class="muted" style="margin-bottom:10px;">Türkiye'de sinemalarda gösterimde olan filmleri görmek için Ayarlar'da TMDB API anahtarının kayıtlı olması gerekir.</div>
        <button class="btn btn-sm btn-purple" onclick="openSettings()">⚙️ Ayarları Aç</button>
      </div>`;
  }

  const q = sadeYazi(vizyonSearch);
  const filtered = q
    ? vizyonMovies.filter(m =>
        sadeYazi(m.title).includes(q) || sadeYazi(m.originalTitle).includes(q)
      )
    : vizyonMovies;

  const updatedLabel = vizyonUpdatedAt
    ? new Date(vizyonUpdatedAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })
    : "";

  const myFilmIds = new Set((state.films || []).map(f => f.id).filter(Boolean));
  const myFilmNames = new Set((state.films || []).map(f => (f.title || "").toLowerCase()));

  return `
    <div class="card">
      <div class="row" style="margin-bottom:8px;">
        <div>
          <div style="font-weight:700;font-size:15px;">🎬 Türkiye'de Vizyondakiler</div>
          <div class="muted">${updatedLabel ? `TMDB Canlı • ${updatedLabel}` : "TMDB Türkiye vizyon listesi"}</div>
        </div>
        <button class="btn btn-xs btn-ghost" onclick="loadNowPlayingTR(true)">🔄 Yenile</button>
      </div>
      <input id="vizyonSearchInput" value="${escapeHtml(vizyonSearch)}" oninput="setVizyonSearch(this.value)" placeholder="Vizyondaki filmlerde ara..." style="margin:0;font-size:13px;" />
    </div>

    ${vizyonLoading ? `<div class="card muted">🎬 Türkiye'de vizyondaki filmler yükleniyor...</div>` : ""}
    ${vizyonError ? `<div class="card" style="color:#fda4af;">⚠️ ${escapeHtml(vizyonError)}</div>` : ""}

    ${!vizyonLoading && !vizyonError && !filtered.length
      ? `<div class="card muted">${q ? `"${escapeHtml(q)}" ile eşleşen vizyon filmi bulunamadı.` : "Vizyon listesi alınamadı. Yenile'ye basmayı dene."}</div>`
      : filtered.map(m => {
          const inList = myFilmIds.has(m.id) || myFilmNames.has(m.title.toLowerCase());
          const shortOv = m.overview.length > 130 ? m.overview.slice(0, 127) + "..." : m.overview;
          return `
            <div class="card">
              <div style="display:flex;gap:12px;align-items:flex-start;">
                ${m.poster
                  ? `<img src="${escapeHtml(m.poster)}" alt="${escapeHtml(m.title)}" style="width:66px;height:98px;object-fit:cover;border-radius:10px;flex-shrink:0;background:rgba(255,255,255,0.06);" loading="lazy" />`
                  : `<div style="width:66px;height:98px;border-radius:10px;background:rgba(139,92,246,0.18);display:flex;align-items:center;justify-content:center;font-size:24px;flex-shrink:0;">🎬</div>`}
                <div style="flex:1;min-width:0;">
                  <div style="font-weight:700;font-size:15px;line-height:1.25;">${escapeHtml(m.title)}</div>
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:4px;">
                    ${m.rating && m.rating !== "0.0" ? `<span class="badge amber">⭐ ${escapeHtml(m.rating)}</span>` : ""}
                    ${m.releaseDate ? `<span class="badge">${formatShortDate(m.releaseDate)}</span>` : ""}
                  </div>
                  ${shortOv ? `<div class="muted" style="margin-top:6px;font-size:12px;line-height:1.4;">${escapeHtml(shortOv)}</div>` : ""}
                  <div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap;">
                    <button class="btn btn-xs btn-purple" onclick="planCinemaFromMovie(${m.id})">🎟️ Sinema Planla</button>
                    <button class="btn btn-xs btn-ghost" onclick="saveVizyonToFilmList(${m.id})">${inList ? "✓ Film Listende" : "+ Film Listeme"}</button>
                  </div>
                </div>
              </div>
            </div>`;
        }).join("")}`;
}

function renderOzelGunlerTab() {
  const list = activeSpecialDays()
    .map(sp => ({ ...sp, daysLeft: daysUntilSpecialDay(sp.monthDay) }))
    .sort((a, b) => a.daysLeft - b.daysLeft);

  const nowYear = new Date().getFullYear(), duz = list.find(x => x.id === duzenlenenOzel);
  const fmtMonthDay = (md) => {
    if (!md || !md.includes("-")) return md || "";
    const [m, d] = md.split("-").map(Number);
    const months = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
    return `${d} ${months[(m - 1) % 12] || ""}`;
  };

  return `
    <div class="card" style="border-color:rgba(244,114,182,0.35);background:linear-gradient(135deg,rgba(244,114,182,0.10),rgba(139,92,246,0.08));">
      <div class="row" style="margin-bottom:8px;"><div style="font-weight:700;">${duz ? `✏️ ${escapeHtml(duz.name)}` : "🎁 Yeni Özel Gün Ekle"}</div>${duz ? `<button class="btn btn-xs btn-ghost" onclick="editSpecialDay()">Vazgeç</button>` : ""}</div>
      <div class="grid-2" style="gap:8px;margin-bottom:8px;">
        <input id="spNameInput" placeholder="İsim / Başlık (örn: Annem, Evlilik)" value="${escapeHtml(duz?.name || "")}" style="margin:0;font-size:13px;" />
        <select id="spKindSelect" style="margin:0;font-size:13px;">
          ${["Doğum Günü", "Yıldönümü", "Özel Gün"].map(k => `<option value="${k}" ${duz?.kind === k ? "selected" : ""}>${specialDayIcon(k)} ${k}</option>`).join("")}
        </select>
      </div>
      <div class="grid-2" style="gap:8px;margin-bottom:8px;">
        <input id="spDateInput" type="date" value="${duz?.monthDay ? `${duz.year || nowYear}-${duz.monthDay}` : ""}" style="margin:0;min-width:0;font-size:13px;" title="Doğum yılı girersen yaş otomatik hesaplanır" />
        <input id="spGiftInput" placeholder="Hediye fikri / not (yalnız sen görürsün)" value="${escapeHtml(duz && !ozelKapali() ? hediyeNotu(duz) : "")}" style="margin:0;font-size:13px;" />
      </div>
      <button class="btn btn-purple" style="width:100%;" onclick="addSpecialDay()">${duz ? "Değişikliği Kaydet" : "+ Özel Gün Kaydet"}</button>
    </div>

    ${duz ? "" : dogumGunuKarti()}

    <div class="card">
      <div class="row" style="margin-bottom:10px;">
        <div style="font-weight:700;">🎂 Yaklaşan Özel Günler (${list.length})</div>
        <span class="muted" style="font-size:11px;">30, 14, 7 ve 1 gün kala haber gelir</span>
      </div>
      ${list.map(sp => {
        const icon = specialDayIcon(sp.kind);
        const badgeCls = sp.daysLeft === 0 ? "rose" : (sp.daysLeft <= 7 ? "amber" : "cyan");
        const badgeTxt = sp.daysLeft === 0 ? "BUGÜN! 🎉" : (sp.daysLeft === 1 ? "Yarın" : `${sp.daysLeft} gün`);
        const nextYear = (() => {
          if (!sp.monthDay) return nowYear;
          const [m, d] = sp.monthDay.split("-").map(Number);
          const now = new Date();
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          const t = new Date(today.getFullYear(), m - 1, d);
          return t < today ? today.getFullYear() + 1 : today.getFullYear();
        })();
        const ageTxt = sp.year ? (sp.kind === "Doğum Günü" ? ` • ${nextYear - sp.year}. yaş` : ` • ${nextYear - sp.year}. yıl`) : "";
        return `
          <div class="list-item" data-kayit="ozel-${sp.id}" style="align-items:flex-start;">
            <div style="flex:1;min-width:0;">
              <div style="font-weight:700;font-size:14px;">${icon} ${escapeHtml(sp.name)} <span class="badge ${badgeCls}" style="font-size:10px;vertical-align:middle;">${badgeTxt}</span></div>
              <div class="muted" style="font-size:11px;margin-top:2px;">${fmtMonthDay(sp.monthDay)}${ageTxt} • ${escapeHtml(sp.kind)}</div>
              <div style="font-size:12px;margin-top:5px;color:${hediyeNotu(sp) && !ozelKapali() ? "#fbcfe8" : "var(--muted)"};">
                ${hediyeNotu(sp) && !ozelKapali() ? `🎁 ${escapeHtml(hediyeNotu(sp))}` : ""}
                <button class="hd-link" onclick="hediyeDefteriAc(${escapeHtml(JSON.stringify(sp.name))})">📔 ${hediyeKisi(sp.name).length ? `Defterde ${hediyeKisi(sp.name).length} hediye` : "Hediye defteri"} ›</button>
              </div>
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0;">
              <button class="btn btn-xs btn-ghost" onclick="editSpecialDay(${sp.id})" title="Düzenle">✏️</button>
              <button class="btn btn-xs btn-ghost" onclick="editSpecialDayGift(${sp.id})" title="Hediye fikri düzenle">🎁</button>
              <button class="btn btn-xs btn-danger" onclick="deleteSpecialDay(${sp.id})" title="Sil">✕</button>
            </div>
          </div>`;
      }).join("") || `<div class="muted">Henüz özel gün eklenmedi. Doğum günleri ve yıldönümlerini ekleyince 30, 14, 7 ve 1 gün kala bildirim gelir.</div>`}
    </div>`;
}

// ================= İKİMİZ: HAFTALIK NABIZ (2.4) & HAZİNE AVI (2.9) =================
let ikimizSubTab = "nabiz"; // "nabiz" | "hazine" | "kapsul"
let pulseScoreDraft = 4;
let huntCreateOpen = false;
let ankaraEventsCache = null;
let ankaraEventsLoaded = false;

export function setIkimizSubTab(sub) {
  ikimizSubTab = ["nabiz", "hazine", "kapsul"].includes(sub) ? sub : "nabiz";
  renderEtkinlik();
}

export function setPulseScoreDraft(score) {
  pulseScoreDraft = Math.max(1, Math.min(5, Number(score) || 4));
  renderEtkinlik();
}

function currentIsoWeekKey() {
  const d = new Date();
  const utc = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function submitCouplePulse() {
  const highlight = (document.getElementById("pulseHighlightInput")?.value || "").trim();
  const nextWish = (document.getElementById("pulseNextWishInput")?.value || "").trim();
  if (!highlight && !nextWish) {
    showToast("En az bir soruya kısa bir cevap yaz.", { type: "error" });
    return;
  }
  const wk = currentIsoWeekKey();
  const me = state.config.profile === "zeynep" ? "zeynep" : "alperen";
  if (!Array.isArray(state.shared.couplePulses)) state.shared.couplePulses = [];
  let rec = state.shared.couplePulses.find(p => p.week === wk && !p.deleted);
  if (!rec) {
    rec = { id: `nabiz-${wk}`, week: wk, createdAt: todayISO(), entries: {}, updatedAt: Date.now() };
    state.shared.couplePulses.unshift(rec);
  }
  if (!rec.entries) rec.entries = {};
  rec.entries[me] = { score: pulseScoreDraft, highlight, nextWish, at: todayISO(), ts: Date.now() };
  rec.updatedAt = Date.now();
  pushSharedToCloud();

  const bothDone = !!(rec.entries.alperen && rec.entries.zeynep);
  if (bothDone) {
    showToast("🔓 İkiniz de doldurdunuz! Haftalık nabız kilidi açıldı!", { type: "success" });
    eseHaber("💓 Haftalık Çift Nabzı Açıldı!", `${profileDisplayName()} bu haftanın nabzını tamamladı. İkinizin cevaplarını şimdi birlikte okuyabilirsiniz!`, { git: "ikimiz&tab=nabiz" });
  } else {
    showToast("🔒 Cevabın kilitlendi! Partnerin de doldurunca birlikte açılacak.", { type: "success" });
    eseHaber("💌 Haftalık Nabız Seni Bekliyor", `${profileDisplayName()} bu haftanın Çift Nabzı'nı doldurdu. Sen de girince cevaplar açılacak!`, { git: "ikimiz&tab=nabiz" });
  }
  renderEtkinlik();
}

export function toggleHuntCreateForm() {
  huntCreateOpen = !huntCreateOpen;
  renderEtkinlik();
}

export function createTreasureHunt() {
  const title = (document.getElementById("huntTitleInput")?.value || "").trim();
  const to = document.getElementById("huntToSelect")?.value || "Zeynep";
  const c1 = (document.getElementById("huntClue1")?.value || "").trim();
  const a1 = (document.getElementById("huntAns1")?.value || "").trim();
  const c2 = (document.getElementById("huntClue2")?.value || "").trim();
  const a2 = (document.getElementById("huntAns2")?.value || "").trim();
  const c3 = (document.getElementById("huntClue3")?.value || "").trim();
  const a3 = (document.getElementById("huntAns3")?.value || "").trim();
  const reward = (document.getElementById("huntRewardInput")?.value || "").trim();

  if (!title || !c1 || !a1 || !reward) {
    showToast("Başlık, en az 1. ipucu/şifre ve final sürprizini yaz.", { type: "error" });
    return;
  }
  const stages = [{ clue: c1, answer: a1 }];
  if (c2 && a2) stages.push({ clue: c2, answer: a2 });
  if (c3 && a3) stages.push({ clue: c3, answer: a3 });

  if (!Array.isArray(state.shared.treasureHunts)) state.shared.treasureHunts = [];
  state.shared.treasureHunts.unshift({
    id: Date.now(),
    title,
    from: profileDisplayName(),
    to,
    stages,
    currentStage: 0,
    completed: false,
    reward,
    createdAt: todayISO(),
    updatedAt: Date.now()
  });
  huntCreateOpen = false;
  pushSharedToCloud();
  eseHaber("🗺️ Yeni Sürpriz Hazine Avı!", `${profileDisplayName()}, ${to} için "${title}" adında ${stages.length} aşamalı bir hazine avı başlattı!`, { git: "ikimiz&tab=hazine" });
  showToast("🗺️ Hazine avı kuruldu ve bildirim gönderildi!", { type: "success" });
  renderEtkinlik();
}

export function submitHuntStageAnswer(huntId) {
  const h = (state.shared.treasureHunts || []).find(x => x.id === huntId && !x.deleted);
  if (!h || h.completed) return;
  if (h.to !== profileDisplayName()) { showToast(`Bu avı ${h.to} çözecek.`); return; }
  const inp = document.getElementById("huntGuess_" + huntId);
  const guess = (inp?.value || "").trim().toLocaleLowerCase("tr-TR");
  const st = h.stages?.[h.currentStage || 0];
  if (!st || !guess) return;
  const expected = String(st.answer || "").trim().toLocaleLowerCase("tr-TR");
  if (guess === expected || (expected.length >= 4 && guess.includes(expected))) {
    h.currentStage = (h.currentStage || 0) + 1;
    if (h.currentStage >= h.stages.length) {
      h.completed = true;
      h.completedAt = todayISO();
      showToast("🎉 TEBRİKLER! Tüm şifreler çözüldü — Büyük Sürpriz açıldı!", { type: "success", duration: 4500 });
    } else {
      showToast(`🔓 Doğru şifre! ${h.currentStage + 1}. aşama açıldı!`, { type: "success" });
    }
    h.updatedAt = Date.now();
    pushSharedToCloud();
    renderEtkinlik();
  } else {
    showToast("🤔 Tam tutmadı, ipucunu tekrar düşün!", { type: "error" });
  }
}

export function deleteTreasureHunt(huntId) {
  const h = (state.shared.treasureHunts || []).find(x => x.id === huntId);
  if (!h) return;
  h.deleted = true;
  h.updatedAt = Date.now();
  pushSharedToCloud();
  showToast("Hazine avı silindi.", { type: "info" });
  renderEtkinlik();
}

function renderNabizPanel() {
  const wk = currentIsoWeekKey();
  const me = state.config.profile === "zeynep" ? "zeynep" : "alperen";
  const partner = me === "zeynep" ? "alperen" : "zeynep";
  const partnerName = partner === "zeynep" ? "Zeynep" : "Alperen";
  const list = (state.shared.couplePulses || []).filter(p => p && !p.deleted);
  const thisWeek = list.find(p => p.week === wk);
  const myEntry = thisWeek?.entries?.[me] || null;
  const partnerEntry = thisWeek?.entries?.[partner] || null;
  const bothDone = !!(myEntry && partnerEntry);

  // Sparkline of past unlocked average scores
  const unlocked = list.filter(p => p.entries?.alperen && p.entries?.zeynep).slice(0, 8).reverse();
  let sparkHtml = "";
  if (unlocked.length >= 2) {
    const W = 290, H = 56, pad = 10;
    const pts = unlocked.map((u, i) => {
      const avg = ((Number(u.entries.alperen.score) || 3) + (Number(u.entries.zeynep.score) || 3)) / 2;
      const x = pad + (i / (unlocked.length - 1)) * (W - pad * 2);
      const y = H - pad - ((avg - 1) / 4) * (H - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");
    sparkHtml = `
      <div class="card" style="padding:10px;">
        <div style="font-weight:700;font-size:12.5px;margin-bottom:4px;">📈 Haftalık Mutluluk & Enerji Trendi</div>
        <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:52px;display:block;">
          <polyline fill="none" stroke="#f472b6" stroke-width="2.5" points="${pts}" />
        </svg>
      </div>`;
  }

  return `
    <div class="card" style="background:linear-gradient(135deg,rgba(236,72,153,0.14),rgba(139,92,246,0.10));border-color:rgba(236,72,153,0.38);">
      <div class="row" style="margin-bottom:6px;">
        <div style="font-weight:800;font-size:14.5px;">💓 Haftalık nabız, ${haftaAdi(wk)}</div>
        <span class="badge ${bothDone ? "green" : "amber"}">${bothDone ? "🔓 Açık" : myEntry ? "🔒 Partner Bekleniyor" : "✍️ Sıra Sende"}</span>
      </div>
      <div class="muted" style="font-size:11.5px;margin-bottom:10px;">İkiniz de cevaplayana kadar yanıtlar kilitli kalır; tamamlanınca birlikte açılır.</div>
      ${bothDone ? `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          ${["alperen", "zeynep"].map(who => {
            const e = thisWeek.entries[who];
            return `
              <div style="padding:9px;border-radius:12px;background:rgba(15,23,42,0.5);border:1px solid rgba(255,255,255,0.08);">
                <div style="font-weight:700;font-size:12.5px;margin-bottom:4px;">${who === "alperen" ? "💙 Alperen" : "💜 Zeynep"} (${"⭐".repeat(e.score || 4)})</div>
                <div style="font-size:11.5px;color:#e2e8f0;margin-bottom:4px;"><b>En güzel an:</b> ${escapeHtml(e.highlight || "-")}</div>
                <div style="font-size:11.5px;color:#bae6fd;"><b>Gelecek hafta:</b> ${escapeHtml(e.nextWish || "-")}</div>
              </div>`;
          }).join("")}
        </div>
      ` : myEntry ? `
        <div style="padding:12px;border-radius:12px;background:rgba(15,23,42,0.45);text-align:center;font-size:12.5px;">
          🔒 Senin cevabın mühürlendi! <b>${partnerName}</b> de doldurduğunda ikinizin cevapları anında açılacak.
        </div>
      ` : `
        <div style="font-size:12px;margin-bottom:6px;">Bu hafta ortak enerjimiz / mutluluğumuz (1-5):</div>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          ${[1, 2, 3, 4, 5].map(n => `<button class="btn btn-xs ${pulseScoreDraft === n ? "btn-purple" : "btn-ghost"}" style="flex:1;" onclick="setPulseScoreDraft(${n})">${n} ${n === 5 ? "🔥" : n >= 4 ? "😊" : "🙂"}</button>`).join("")}
        </div>
        <input id="pulseHighlightInput" placeholder="Bu hafta en çok neye güldük / mutlu olduk?" style="margin-bottom:6px;font-size:12.5px;" />
        <input id="pulseNextWishInput" placeholder="Önümüzdeki hafta birlikte ne yapalım?" style="margin-bottom:8px;font-size:12.5px;" />
        <button class="btn btn-purple btn-sm" style="width:100%;" onclick="submitCouplePulse()">🔒 Cevabımı Kilitle</button>
      `}
    </div>
    ${sparkHtml}
    ${unlocked.length ? `
      <div class="card">
        <div style="font-weight:700;font-size:13px;margin-bottom:8px;">🗂️ Geçmiş Haftalar (${unlocked.length})</div>
        ${unlocked.slice().reverse().map(u => `
          <div style="padding:8px;border-radius:10px;background:rgba(255,255,255,0.03);margin-bottom:6px;font-size:12px;">
            <div style="font-weight:700;margin-bottom:3px;">${haftaAdi(u.week)} • 💙 ${u.entries.alperen.score}/5 • 💜 ${u.entries.zeynep.score}/5</div>
            <div class="muted">💙 ${escapeHtml(u.entries.alperen.highlight || "-")} | 💜 ${escapeHtml(u.entries.zeynep.highlight || "-")}</div>
          </div>`).join("")}
      </div>` : ""}`;
}

function renderHazinePanel() {
  const hunts = (state.shared.treasureHunts || []).filter(h => h && !h.deleted);
  return `
    <div class="card" style="background:linear-gradient(135deg,rgba(245,158,11,0.14),rgba(139,92,246,0.12));border-color:rgba(245,158,11,0.4);">
      <div class="row" style="margin-bottom:6px;">
        <div style="font-weight:800;font-size:14.5px;">🗺️ Oyunsal Sürpriz Hazine Avı</div>
        <button class="btn btn-xs btn-amber" onclick="toggleHuntCreateForm()">${huntCreateOpen ? "✕ Kapat" : "+ Yeni Av Kur"}</button>
      </div>
      <div class="muted" style="font-size:11.5px;">Partnerin için 3 aşamalı bilmece/şifre oyunu kur; aşamaları geçince büyük sürpriz kilidi açılsın!</div>
      ${huntCreateOpen ? `
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.1);">
          <div class="grid-2" style="gap:6px;margin-bottom:6px;">
            <input id="huntTitleInput" placeholder="Oyun başlığı (örn: Cumartesi Sürprizi)" style="margin:0;font-size:12.5px;" />
            <select id="huntToSelect" style="margin:0;font-size:12.5px;">
              ${(profileDisplayName() === "Zeynep" ? ["Alperen", "Zeynep"] : ["Zeynep", "Alperen"]).map(k => `<option value="${k}">${k === "Zeynep" ? "💜" : "💙"} ${k} için</option>`).join("")}
            </select>
          </div>
          <div style="font-size:11px;color:#fcd34d;margin:4px 0;">1. Aşama (Zorunlu)</div>
          <input id="huntClue1" placeholder="1. İpucu / Bilmece (örn: İlk kahvemizi içtiğimiz semt?)" style="margin-bottom:4px;font-size:12px;" />
          <input id="huntAns1" placeholder="1. Şifre (örn: Tunalı)" style="margin-bottom:6px;font-size:12px;" />
          <div style="font-size:11px;color:#fcd34d;margin:4px 0;">2. Aşama (Opsiyonel)</div>
          <input id="huntClue2" placeholder="2. İpucu / Bilmece" style="margin-bottom:4px;font-size:12px;" />
          <input id="huntAns2" placeholder="2. Şifre" style="margin-bottom:6px;font-size:12px;" />
          <div style="font-size:11px;color:#fcd34d;margin:4px 0;">3. Aşama (Opsiyonel)</div>
          <input id="huntClue3" placeholder="3. İpucu / Bilmece" style="margin-bottom:4px;font-size:12px;" />
          <input id="huntAns3" placeholder="3. Şifre" style="margin-bottom:6px;font-size:12px;" />
          <textarea id="huntRewardInput" rows="2" placeholder="🎁 Final Sürprizi / Ödül Mesajı (örn: Bu akşam 20:00'de X restoranda masamız hazır!)" style="width:100%;font-size:12.5px;margin-bottom:8px;"></textarea>
          <button class="btn btn-amber btn-sm" style="width:100%;" onclick="createTreasureHunt()">🚀 Hazine Avını Başlat & Bildirim Gönder</button>
        </div>` : ""}
    </div>

    ${hunts.length ? hunts.map(h => {
      const total = (h.stages || []).length || 1;
      const curIdx = h.currentStage || 0;
      const pct = h.completed ? 100 : Math.round((curIdx / total) * 100);
      const curStage = h.stages?.[curIdx];
      return `
        <div class="card" style="border-color:${h.completed ? "rgba(16,185,129,0.5)" : "rgba(245,158,11,0.4)"};">
          <div class="row" style="margin-bottom:4px;">
            <div style="font-weight:800;font-size:14px;">${h.completed ? "🏆" : "🗝️"} ${escapeHtml(h.title)}</div>
            <button class="btn btn-xs btn-ghost" style="color:#fca5a5;" onclick="deleteTreasureHunt(${h.id})">✕</button>
          </div>
          <div class="muted" style="font-size:11px;margin-bottom:6px;">${escapeHtml(h.from)} → ${escapeHtml(h.to)} • Aşama ${Math.min(curIdx + 1, total)}/${total}</div>
          <div class="progress-track" style="height:6px;margin-bottom:8px;"><div class="progress-fill" style="width:${pct}%;background:${h.completed ? "#10b981" : "#f59e0b"};"></div></div>
          ${h.completed ? `
            <div style="padding:10px;border-radius:12px;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.4);font-size:13px;line-height:1.5;">
              <div style="font-weight:800;color:#6ee7b7;margin-bottom:4px;">🎁 BÜYÜK SÜRPRİZ AÇILDI!</div>
              ${escapeHtml(h.reward)}
            </div>
          ` : curStage ? `
            <div style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.04);margin-bottom:8px;font-size:13px;">
              <div style="font-size:11px;color:#fcd34d;font-weight:700;margin-bottom:3px;">İPUCU #${curIdx + 1}:</div>
              ${escapeHtml(curStage.clue)}
            </div>
            ${h.to !== profileDisplayName() ? `<div class="muted" style="font-size:12px;">⏳ Şifreyi ${escapeHtml(h.to)} çözecek. Bu ipucunun cevabı: <b>${escapeHtml(curStage.answer)}</b></div>` : `<div class="row" style="gap:6px;">
              <input id="huntGuess_${h.id}" placeholder="Şifreyi yaz..." style="margin:0;flex:1;font-size:12.5px;" onkeydown="if(event.key==='Enter')submitHuntStageAnswer(${h.id})" />
              <button class="btn btn-sm btn-amber" onclick="submitHuntStageAnswer(${h.id})">🔓 Dene</button>
            </div>`}
          ` : ""}
        </div>`;
    }).join("") : `<div class="card"><div class="muted">Henüz aktif bir hazine avı yok. "+ Yeni Av Kur" ile eğlenceli bir sürpriz hazırla!</div></div>`}`;
}

// Haber başlığındaki gün: "17 Aralık'ta", "23 Aralık 2026". Yıl yazmıyorsa haberin yılına göre sıradaki tarih.
const AY_ADI = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];
function basliktakiGun(baslik, haberMs) {
  const m = String(baslik || "").toLocaleLowerCase("tr-TR").match(new RegExp(`(?:^|\\D)(\\d{1,2})\\s+(${AY_ADI.join("|")})(?:\\s+(20\\d{2}))?`));
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 31) return "";
  const h = new Date(haberMs || Date.now()), ay = AY_ADI.indexOf(m[2]);
  let yil = Number(m[3]) || h.getFullYear();
  if (!m[3] && new Date(yil, ay, Number(m[1])) < h - 45 * 86400000) yil++;
  return `${yil}-${String(ay + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}
// Aynı olayın farklı haberleri tek satır olur; günü geçen, bir aydan eski ve başka şehrin etkinliği listeye girmez.
export function radarSuz(liste, simdi = Date.now()) {
  const bugun = todayISO(), out = [];
  const sozler = (s) => new Set(String(s).toLocaleLowerCase("tr-TR").replace(/['’][a-zçğıöşü]+/g, "").split(/[^a-z0-9çğıöşü]+/).filter(w => w.length > 3 && !["ankara", "konser", "konseri", "tiyatro", "sergi", "sergisi", "bilet", "biletleri", "düzenlenecek"].includes(w)).map(w => w.slice(0, 5)));
  for (const e of Array.isArray(liste) ? liste : []) {
    if (!e?.title || konuMu(e.title)) continue;
    const t = Date.parse(e.pubDate) || 0, gun = basliktakiGun(e.title, t);
    if (gun ? gun < bugun : t && simdi - t > 30 * 86400000) continue;
    if (/istanbul|beşiktaş|izmir|kadıköy/i.test(e.title) && !/ankara/i.test(e.title)) continue;
    // Soru, sıralama ve rehber haberleri etkinlik değildir.
    if (/\?|bugün (hangi|neler)|hangisi|nerede|en (büyük|iyi)|etkinlikleri\b|rehberi|adresi|yazdı\s*:|davet ediyor|her rengi/i.test(e.title)) continue;
    const s = sozler(e.title);
    const ayni = out.find(o => { const ortak = [...s].filter(w => o.s.has(w)).length; return ortak >= 2 && ortak / Math.min(s.size, o.s.size) >= 0.6; });
    if (ayni) { ayni.kac++; if (!ayni.gun) ayni.gun = gun; continue; }
    out.push({ ...e, gun, kac: 1, s });
  }
  return out.sort((a, b) => (a.gun || "9") < (b.gun || "9") ? -1 : (a.gun || "9") > (b.gun || "9") ? 1 : 0);
}

// ================= ANKARA KONSER / TİYATRO / SERGİ BİLET RADARI (5.2) =================
export async function loadAnkaraRadarData(forceToast = false) {
  try {
    const r = await fetchWithTimeout(`./data/ankara-events.json?ts=${Date.now()}`, {}, 9000);
    if (r.ok) {
      ankaraEventsCache = await r.json();
      ankaraEventsLoaded = true;
      if (forceToast) showToast("🎫 Ankara etkinlik radarı güncellendi!", { type: "success" });
    }
  } catch {
    if (forceToast) showToast("Ankara etkinlik verisi alınamadı.", { type: "error" });
  }
  renderEtkinlik();
}

export function addAnkaraRadarKeyword() {
  const inp = document.getElementById("ankaraKwInput");
  const kw = (inp?.value || "").trim();
  if (!kw) return;
  if (!state.shared.ankaraRadar) state.shared.ankaraRadar = { keywords: [], seenIds: [] };
  if (!state.shared.ankaraRadar.keywords.includes(kw)) {
    state.shared.ankaraRadar.keywords.push(kw);
    pushSharedToCloud();
    showToast(`🎫 "${kw}" Ankara radarına eklendi!`, { type: "success" });
  }
  if (inp) inp.value = "";
  renderEtkinlik();
}

export function removeAnkaraRadarKeyword(encodedKw) {
  const kw = decodeURIComponent(encodedKw);
  if (!state.shared.ankaraRadar) return;
  state.shared.ankaraRadar.keywords = (state.shared.ankaraRadar.keywords || []).filter(k => k !== kw);
  pushSharedToCloud();
  renderEtkinlik();
}

export function addAnkaraEventToAgenda(idx) {
  const ev = radarSuz(ankaraEventsCache?.events)[idx];
  if (!ev) return;
  pendingPrefill = { title: ev.title.slice(0, 120), cat: /tiyatro|oyun/i.test(`${ev.title} ${ev.keyword}`) ? "Tiyatro" : "Konser", date: ev.gun, note: ev.url || "" };
  setEtkinlikTab("ajanda");
  showToast(ev.gun ? `🎟️ Forma aktardım, tarih ${formatShortDate(ev.gun)}. Kontrol edip kaydet.` : "🎟️ Forma aktardım, tarihi seçip kaydet.", { type: "success" });
}

// Müzik ekranındaki konser kartından gelir.
export function konserAjandaya(baslik, url) {
  pendingPrefill = { title: baslik.slice(0, 120), cat: "Konser", note: url || "" };
  window.openApp("etkinlik");
  setEtkinlikTab("ajanda");
  showToast("🎟️ Ajanda formu dolduruldu, tarihi seçip kaydet.", { type: "success" });
}

function renderAnkaraRadarTab() {
  const kws = state.shared.ankaraRadar?.keywords || [];
  const events = radarSuz(ankaraEventsCache?.events);
  const upd = ankaraEventsCache?.updatedAt
    ? new Date(ankaraEventsCache.updatedAt).toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : "henüz bakılmadı";

  return `
    <div class="card">
      <div class="row" style="margin-bottom:6px;">
        <div style="font-weight:800;font-size:15px;">🎫 Ankara Konser, Tiyatro & Sergi Radarı</div>
        <button class="btn btn-xs btn-ghost" onclick="loadAnkaraRadarData(true)">🔄 Yenile</button>
      </div>
      <div class="muted" style="font-size:11.5px;margin-bottom:8px;">Takip ettiğin mekan, sanatçı ya da oyunu ekle. Her sabah bakılır, yeni etkinlik çıkınca haber gelir. Son bakış: ${escapeHtml(upd)}.</div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px;">
        ${kws.map(k => `<span class="chip" style="display:inline-flex;align-items:center;padding:0 12px;color:#ddd6fe;">${escapeHtml(k)} <span class="sil-x" role="button" aria-label="Takibi bırak" onclick="removeAnkaraRadarKeyword('${tirnakKod(k)}')">✕</span></span>`).join("")}
      </div>
      <div class="row" style="gap:6px;">
        <input id="ankaraKwInput" placeholder="Sanatçı, oyun veya mekan (örn: Fazıl Say, CSO Ada)..." style="margin:0;flex:1;font-size:12.5px;" onkeydown="if(event.key==='Enter')addAnkaraRadarKeyword()" />
        <button class="btn btn-sm btn-purple" onclick="addAnkaraRadarKeyword()">+ Takip Et</button>
      </div>
    </div>

    <div class="card">
      <div style="font-weight:700;font-size:13.5px;margin-bottom:8px;">🎭 Yakalanan Ankara Etkinlikleri (${events.length})</div>
      ${events.length ? events.map((ev, i) => `
        <div class="list-item" style="align-items:flex-start;">
          <div style="flex:1;min-width:0;">
            <span class="badge purple" style="font-size:10px;margin-bottom:3px;">${escapeHtml(ev.keyword || "Ankara")}</span>
            <div style="font-weight:700;font-size:13px;line-height:1.35;">${escapeHtml(ev.title)}</div>
            <div class="muted" style="font-size:11px;margin-top:2px;">${ev.gun ? `📅 ${formatShortDate(ev.gun)} • ` : ""}${escapeHtml(ev.source || "")}${ev.kac > 1 ? ` ve ${ev.kac - 1} haber daha` : ""}</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;flex-shrink:0;">
            ${ev.url ? `<a href="${escapeHtml(ev.url)}" target="_blank" rel="noopener" class="btn btn-xs btn-cyan">🎟️ İncele</a>` : ""}
            ${ev.gun || /konser|sergi|tiyatro|oyun|festival|gösteri|müzikal|opera|bale|stand/i.test(ev.title) ? `<button class="btn btn-xs btn-ghost" onclick="addAnkaraEventToAgenda(${i})">+ Ajanda</button>` : ""}
          </div>
        </div>
      `).join("") : `
        <div class="muted" style="font-size:12px;">Şu an günü geçmemiş yeni bir etkinlik yok. Liste her sabah yenilenir.</div>
      `}
    </div>`;
}

// İkimiz ekranının alt bölümü: haftalık nabız, hazine avı, zaman kapsülü.
export function ikimizAltHtml() {
  const subBar = `
    <div class="chip-row" style="margin-bottom:10px;">
      <div class="chip ${ikimizSubTab === "nabiz" ? "active" : ""}" onclick="setIkimizSubTab('nabiz')">💓 Haftalık Nabız</div>
      <div class="chip ${ikimizSubTab === "hazine" ? "active" : ""}" onclick="setIkimizSubTab('hazine')">🗺️ Hazine Avı</div>
      <div class="chip ${ikimizSubTab === "kapsul" ? "active" : ""}" onclick="setIkimizSubTab('kapsul')">💌 Zaman Kapsülü</div>
    </div>`;
  if (ikimizSubTab === "nabiz") return subBar + renderNabizPanel();
  if (ikimizSubTab === "hazine") return subBar + renderHazinePanel();
  const today = todayISO();
  const list = activeTimeCapsules().sort((a, b) => (a.unlockDate || "").localeCompare(b.unlockDate || ""));
  const ready = list.filter(c => (c.unlockDate || "") <= today && !c.openedAt);
  const locked = list.filter(c => (c.unlockDate || "") > today);
  const opened = list.filter(c => !!c.openedAt).sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0));

  const defaultDate = (() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 6);
    return d.toISOString().slice(0, 10);
  })();

  return subBar + `
    <div class="card" style="border-color:rgba(168,85,247,0.4);background:linear-gradient(135deg,rgba(168,85,247,0.12),rgba(236,72,153,0.08));">
      <div style="font-weight:700;margin-bottom:4px;">💌 Geleceğe Zaman Kapsülü Mühürle</div>
      <div class="muted" style="font-size:11.5px;margin-bottom:8px;">Açılış tarihi gelene kadar mesaj kilitli kalır; günü gelince Ana Sayfa'da sürpriz olarak belirir.</div>
      <div class="grid-2" style="gap:8px;margin-bottom:8px;">
        <input id="tcTitleInput" placeholder="Başlık (örn: 2027 Yıldönümü)" style="margin:0;font-size:13px;" />
        <select id="tcToSelect" style="margin:0;font-size:13px;">
          <option value="İkimiz">💑 İkimiz</option>
          <option value="Zeynep">💜 Zeynep'e</option>
          <option value="Alperen">💙 Alperen'e</option>
        </select>
      </div>
      <div class="row" style="gap:8px;margin-bottom:8px;">
        <span class="muted" style="font-size:12px;white-space:nowrap;">Açılış Tarihi:</span>
        <input id="tcDateInput" type="date" value="${defaultDate}" style="margin:0;font-size:13px;flex:1;" />
      </div>
      <textarea id="tcMsgInput" rows="3" placeholder="Gelecekteki kendinize veya birbirinize not bırakın..." style="width:100%;font-size:13px;margin-bottom:8px;"></textarea>
      <button class="btn btn-purple" style="width:100%;" onclick="addTimeCapsule()">🔒 Kapsülü Mühürle</button>
    </div>

    ${ready.length ? `
      <div class="card" style="border-color:rgba(16,185,129,0.55);background:rgba(16,185,129,0.12);">
        <div style="font-weight:700;color:#6ee7b7;margin-bottom:8px;">🎉 Açılmaya Hazır Kapsüller (${ready.length})</div>
        ${ready.map(c => `
          <div class="list-item" data-kayit="kapsul-${c.id}">
            <div style="flex:1;">
              <div style="font-weight:700;font-size:14px;">💌 ${escapeHtml(c.title)}</div>
              <div class="muted" style="font-size:11px;">${escapeHtml(c.from)} → ${escapeHtml(c.to)} • ${formatShortDate(c.unlockDate)}</div>
            </div>
            <button class="btn btn-sm btn-green" onclick="openTimeCapsule(${c.id})">🔓 Aç</button>
          </div>`).join("")}
      </div>` : ""}

    <div class="card">
      <div style="font-weight:700;margin-bottom:8px;">🔒 Kilitli Kapsüller (${locked.length})</div>
      ${locked.map(c => {
        const d = daysUntil(c.unlockDate);
        return `
          <div class="list-item">
            <div style="flex:1;">
              <div style="font-weight:700;font-size:13.5px;">🔒 ${escapeHtml(c.title)} <span class="badge amber" style="font-size:10px;">${d} gün kaldı</span></div>
              <div class="muted" style="font-size:11px;">${escapeHtml(c.from)} → ${escapeHtml(c.to)} • Açılış: ${formatShortDate(c.unlockDate)}</div>
            </div>
            <button class="btn btn-xs btn-danger" onclick="deleteTimeCapsule(${c.id})">✕</button>
          </div>`;
      }).join("") || `<div class="muted">Şu an kilitli kapsül yok.</div>`}
    </div>

    ${opened.length ? `
      <div class="card">
        <div style="font-weight:700;margin-bottom:8px;">📖 Açılmış Anılar (${opened.length})</div>
        ${opened.map(c => `
          <div class="list-item" style="align-items:flex-start;">
            <div style="flex:1;">
              <div style="font-weight:700;font-size:13.5px;">💌 ${escapeHtml(c.title)}</div>
              <div class="muted" style="font-size:11px;margin-bottom:6px;">${escapeHtml(c.from)} → ${escapeHtml(c.to)} • Yazıldı: ${formatShortDate(c.createdDate || c.unlockDate)} • Açıldı: ${formatShortDate(c.unlockDate)}</div>
              <div style="font-size:13px;line-height:1.5;white-space:pre-wrap;background:rgba(255,255,255,0.04);padding:8px 10px;border-radius:10px;">${escapeHtml(c.message)}</div>
            </div>
            <button class="btn btn-xs btn-ghost" onclick="deleteTimeCapsule(${c.id})">✕</button>
          </div>`).join("")}
      </div>` : ""}`;
}

let ikimizCiz = () => {};
export function ikimizKancasi(cb) { ikimizCiz = cb; }
export const ozelGunSirasi = () => activeSpecialDays().map(s => ({ ...s, kalan: daysUntilSpecialDay(s.monthDay) })).sort((a, b) => a.kalan - b.kalan);

export function renderEtkinlik() {
  // Nabız, av ve kapsül İkimiz ekranında durur; kayıtları değişince orası da tazelenir.
  if (!document.getElementById("view-ikimiz")?.classList.contains("hidden")) ikimizCiz();
  const box = document.getElementById("etkinlik-content");
  if (!box) return;
  ["ajanda", "vizyon", "ozel", "ankara"].forEach(t => {
    document.getElementById("etkinlikTab-" + t)?.classList.toggle("active", t === currentEtkinlikTab);
  });
  if (currentEtkinlikTab === "vizyon") box.innerHTML = renderVizyonTab();
  else if (currentEtkinlikTab === "ozel") box.innerHTML = renderOzelGunlerTab();
  else if (currentEtkinlikTab === "ankara") box.innerHTML = renderAnkaraRadarTab();
  else box.innerHTML = renderAjandaTab();
}
