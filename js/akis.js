import { state, saveLocal, escapeHtml, profileDisplayName } from "./state.js?v=8.0.3";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.0.3";
import { pushPersonalToCloud } from "./firebase.js?v=8.0.3";
import { showToast, shareViaWhatsApp } from "./ui.js?v=8.0.3";

const AKIS_CATS = [
  { id: "ozel", label: "✨ Sana Özel" },
  { id: "all", label: "Hepsi" },
  { id: "ilginc", label: "🧠 İlginç" },
  { id: "turkiye", label: "🇹🇷 Türkiye" },
  { id: "dunya", label: "🌍 Dünya" },
  { id: "ekonomi", label: "💰 Ekonomi" },
  { id: "teknoloji", label: "💻 Teknoloji" },
  { id: "bilim", label: "🔬 Bilim" },
  { id: "tarih", label: "🏛️ Tarih" },
  { id: "spor", label: "⚽ Spor" }
];

const CAT_META = {
  ilginc:    { label: "🧠 Ortamda Sat", bg: "rgba(124,58,237,0.9)", grad: "linear-gradient(135deg,#3b1d7a,#0f172a)" },
  turkiye:   { label: "🇹🇷 Türkiye",     bg: "rgba(225,29,72,0.9)",  grad: "linear-gradient(135deg,#7f1d1d,#0f172a)" },
  dunya:     { label: "🌍 Dünya",        bg: "rgba(37,99,235,0.9)",  grad: "linear-gradient(135deg,#1e3a8a,#0f172a)" },
  ekonomi:   { label: "💰 Ekonomi",      bg: "rgba(5,150,105,0.9)",  grad: "linear-gradient(135deg,#064e3b,#0f172a)" },
  teknoloji: { label: "💻 Teknoloji",    bg: "rgba(8,145,178,0.9)",  grad: "linear-gradient(135deg,#164e63,#0f172a)" },
  bilim:     { label: "🔬 Bilim",        bg: "rgba(14,116,144,0.9)", grad: "linear-gradient(135deg,#155e75,#0f172a)" },
  tarih:     { label: "🏛️ Tarih",        bg: "rgba(180,83,9,0.9)",   grad: "linear-gradient(135deg,#78350f,#0f172a)" },
  spor:      { label: "⚽ Spor",         bg: "rgba(22,163,74,0.9)",  grad: "linear-gradient(135deg,#14532d,#0f172a)" }
};

const BUILTIN_FALLBACK_CARDS = [
  {
    id: "seed-kleopatra",
    category: "tarih",
    tags: ["tarih", "kronoloji", "mısır"],
    title: "Kleopatra, piramitlerden çok iPhone'a daha yakın yaşadı",
    summary: "Giza'daki Büyük Piramit MÖ 2560 civarında bitti; Kleopatra ise MÖ 30'da öldü. Yani Kleopatra doğduğunda piramitler zaten 2.500 yaşındaydı.",
    deep: "İnsan beyni antik dönemleri tek bir zaman bloğu gibi algılar. Oysa Büyük Piramit ile Kleopatra arasındaki süre (~2.530 yıl), Kleopatra ile ilk iPhone'un çıktığı 2007 yılı arasındaki süreden (~2.037 yıl) yaklaşık 500 yıl daha uzundur.",
    icebreaker: "“Bazen tarih algımız çok şaşıyor; Kleopatra aslında piramitlerin yapımından çok bugünkü iPhone'a daha yakın yaşamış.”",
    source: "Tarih & Kronoloji",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e3/Kheops-Pyramid.jpg/960px-Kheops-Pyramid.jpg"
  },
  {
    id: "seed-ahtapot",
    category: "bilim",
    tags: ["biyoloji", "deniz", "hayvanlar"],
    title: "Ahtapotların 3 kalbi, 9 beyni ve mavi kanı vardır",
    summary: "İki kalp solungaçlara, bir kalp vücuda kan pompalar. Üstelik yüzerken ana kalpleri durur; bu yüzden yüzmek yerine deniz tabanında yürümeyi tercih ederler.",
    deep: "Ahtapotların sinir hücrelerinin üçte ikisi kollarındadır; her kol yarı bağımsız karar verebilir. Kanlarında demir yerine bakır bazlı hemosiyanin bulunduğu için kanları mavidir ve soğuk derin sularda oksijeni daha verimli taşır.",
    icebreaker: "“Ahtapotların neden yüzmekten nefret ettiğini biliyor musun? Yüzünce ana kalpleri duruyormuş.”",
    source: "Deniz Biyolojisi",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/5/57/Octopus2.jpg/960px-Octopus2.jpg"
  },
  {
    id: "seed-oxford",
    category: "ilginc",
    tags: ["tarih", "eğitim", "aztek"],
    title: "Oxford Üniversitesi, Aztek İmparatorluğu'ndan daha eskidir",
    summary: "Oxford'da dersler 1096 yılında başladı. Azteklerin başkenti Tenochtitlan ise bundan 229 yıl sonra, 1325'te kuruldu.",
    deep: "Avrupa'nın en eski üniversitelerinden Oxford eğitim verirken Amerika kıtasında Aztek İmparatorluğu henüz doğmamıştı bile. Hatta İstanbul'un fethinden (1453) yaklaşık 350 yıl önce Oxford'da ders zili çalıyordu.",
    icebreaker: "“Oxford Üniversitesi kurulduğunda dünyada Aztek İmparatorluğu diye bir devlet henüz yokmuş, biliyor muydun?”",
    source: "Dünya Tarihi",
    image: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Radcliffe_Camera%2C_Oxford_-_Oct_2006.jpg/960px-Radcliffe_Camera%2C_Oxford_-_Oct_2006.jpg"
  }
];

let remoteFeedCards = [];
let feedLoadedOnce = false;
let feedLoading = false;
let aiGenBusy = false;
let activeFilter = "ozel";
let activeCustomTopic = "";
let topicBarOpen = false;
let inSavedView = false;
let openDetailCardId = null;
let currentVisibleCardId = null;
let dwellCardId = null;
let dwellStartTs = 0;
let akisObserver = null;

export function ensureAkisState() {
  if (!state.akis || typeof state.akis !== "object") {
    state.akis = {};
  }
  const a = state.akis;
  if (!a.weights || typeof a.weights !== "object") {
    a.weights = { ilginc: 1.2, turkiye: 1.1, dunya: 1.0, ekonomi: 1.0, teknoloji: 1.0, bilim: 1.1, tarih: 1.0, spor: 1.0 };
  }
  if (!a.tagWeights || typeof a.tagWeights !== "object") a.tagWeights = {};
  if (!Array.isArray(a.seenIds)) a.seenIds = [];
  if (!Array.isArray(a.saved)) a.saved = [];
  if (!Array.isArray(a.likedIds)) a.likedIds = [];
  if (!Array.isArray(a.aiCards)) a.aiCards = [];
  if (!Array.isArray(a.recentTopics)) a.recentTopics = [];
  if (typeof a.lastCardId !== "string") a.lastCardId = "";
  if (typeof a.interactions !== "number") a.interactions = 0;
  return a;
}

function recordTasteSignal(card, delta) {
  if (!card) return;
  const a = ensureAkisState();
  // Hafif zaman sönümlemesi (0.97) — zamanla değişen ilgi alanlarına doğal uyum
  Object.keys(a.weights).forEach(k => {
    a.weights[k] = Math.max(0.2, Math.min(8, 1 + (a.weights[k] - 1) * 0.97));
  });
  const cat = card.category || "ilginc";
  const cur = Number(a.weights[cat]) || 1.0;
  a.weights[cat] = Math.max(0.2, Math.min(8, Math.round((cur + delta) * 100) / 100));

  if (Array.isArray(card.tags)) {
    for (const rawTag of card.tags.slice(0, 4)) {
      const t = String(rawTag || "").toLowerCase().trim();
      if (!t) continue;
      const prev = Number(a.tagWeights[t]) || 0;
      a.tagWeights[t] = Math.max(-3, Math.min(8, Math.round((prev * 0.96 + delta * 0.6) * 100) / 100));
    }
    // Tag haritasını şişirme (en güçlü 40 etiketi tut)
    const entries = Object.entries(a.tagWeights).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 40);
    a.tagWeights = Object.fromEntries(entries);
  }

  a.interactions = (a.interactions || 0) + 1;
  saveLocal();
  pushPersonalToCloud();
}

function flushDwellSignal() {
  if (!dwellCardId || !dwellStartTs) return;
  const elapsedMs = Date.now() - dwellStartTs;
  const card = findCardById(dwellCardId);
  dwellCardId = null;
  dwellStartTs = 0;
  if (!card) return;
  if (elapsedMs >= 5000 && elapsedMs < 90000) {
    recordTasteSignal(card, 0.8);
  } else if (elapsedMs >= 500 && elapsedMs < 1700) {
    recordTasteSignal(card, -0.25);
  }
}

function markCardSeen(cardId) {
  if (!cardId) return;
  const a = ensureAkisState();
  if (!a.seenIds.includes(cardId)) {
    a.seenIds.push(cardId);
    if (a.seenIds.length > 400) a.seenIds = a.seenIds.slice(-400);
    saveLocal();
  }
}

function getAllCards() {
  const a = ensureAkisState();
  const map = new Map();
  // Önce canlı üretilen AI kartlar, sonra uzak feed.json, sonra fallback
  [...(a.aiCards || []), ...remoteFeedCards, ...BUILTIN_FALLBACK_CARDS].forEach(c => {
    if (c && c.id && !map.has(c.id)) map.set(c.id, c);
  });
  return Array.from(map.values());
}

function findCardById(id) {
  const a = ensureAkisState();
  return getAllCards().find(c => c.id === id) || (a.saved || []).find(c => c.id === id) || null;
}

function scoreCardForProfile(c, a) {
  const catW = Number(a.weights?.[c.category]) || 1.0;
  let tagBonus = 0;
  if (Array.isArray(c.tags)) {
    for (const t of c.tags) {
      tagBonus += (Number(a.tagWeights?.[String(t).toLowerCase()]) || 0) * 0.35;
    }
  }
  const seenPenalty = (a.seenIds || []).includes(c.id) ? -4.5 : 0;
  const recencyBonus = c.publishedAt ? Math.max(0, 1.2 - (Date.now() - c.publishedAt) / (86400000 * 3)) : 0;
  return catW + tagBonus + recencyBonus + seenPenalty;
}

function getDisplayCards() {
  const a = ensureAkisState();
  let list = getAllCards();
  if (activeCustomTopic) {
    const q = activeCustomTopic.toLowerCase();
    const matched = list.filter(c =>
      String(c.customTopic || "").toLowerCase() === q ||
      String(c.title || "").toLowerCase().includes(q) ||
      (Array.isArray(c.tags) && c.tags.some(t => String(t).toLowerCase().includes(q)))
    );
    return matched.sort((x, y) => (y.publishedAt || 0) - (x.publishedAt || 0));
  }
  if (activeFilter !== "all" && activeFilter !== "ozel") {
    list = list.filter(c => c.category === activeFilter);
  }
  if (activeFilter === "ozel") {
    // %80 profile göre en uyumlu + her 5 kartta 1 keşif (serendipity) kartı
    const scored = list.map(c => ({ c, s: scoreCardForProfile(c, a) })).sort((x, y) => y.s - x.s);
    const unseen = scored.filter(x => !(a.seenIds || []).includes(x.c.id));
    const pool = unseen.length >= 4 ? unseen : scored;
    const top = pool.map(x => x.c);
    if (top.length >= 6) {
      // Düşük ağırlıklı ama görülmemiş 1-2 keşif kartını 4. ve 9. sıraya serpiştir
      const discovery = top.slice(Math.floor(top.length * 0.65));
      const main = top.slice(0, Math.floor(top.length * 0.65));
      const mixed = [];
      let dIdx = 0;
      for (let i = 0; i < main.length; i++) {
        mixed.push(main[i]);
        if ((i + 1) % 4 === 0 && dIdx < discovery.length) {
          mixed.push(discovery[dIdx++]);
        }
      }
      while (dIdx < discovery.length) mixed.push(discovery[dIdx++]);
      return mixed;
    }
    return top;
  }
  // Belirli kategoride görülmemişler üstte
  return list.sort((x, y) => {
    const sx = (a.seenIds || []).includes(x.id) ? 1 : 0;
    const sy = (a.seenIds || []).includes(y.id) ? 1 : 0;
    if (sx !== sy) return sx - sy;
    return (y.publishedAt || 0) - (x.publishedAt || 0);
  });
}

export async function loadAkisFeed(force = false) {
  if (feedLoading) return;
  if (feedLoadedOnce && !force) return;
  feedLoading = true;
  try {
    let data = null;
    // 1. Önce GitHub Contents API (0 gecikme)
    try {
      const apiRes = await fetch("https://api.github.com/repos/arsalperen/arslanlife/contents/data/feed.json?ref=main", {
        headers: { Accept: "application/vnd.github.raw+json" },
        cache: "no-store"
      });
      if (apiRes.ok) data = await apiRes.json();
    } catch {}
    // 2. Fallback: yerel data/feed.json
    if (!data) {
      const localRes = await fetch(`./data/feed.json?t=${Date.now()}`, { cache: "no-store" });
      if (localRes.ok) data = await localRes.json();
    }
    if (data && Array.isArray(data.cards)) {
      remoteFeedCards = data.cards;
      feedLoadedOnce = true;
    }
  } catch (e) {
    console.warn("Akış feed yüklenemedi:", e);
  } finally {
    feedLoading = false;
    renderAkis();
  }
}

async function fetchWikiImage(query, fallbackQuery = "") {
  const queries = [query, fallbackQuery].map(q => String(q || "").trim()).filter(Boolean);
  for (const q of queries) {
    for (const lang of ["en", "tr"]) {
      try {
        const searchUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=1&format=json&origin=*`;
        const sRes = await fetch(searchUrl);
        if (!sRes.ok) continue;
        const sJson = await sRes.json();
        const title = sJson?.query?.search?.[0]?.title;
        if (!title) continue;
        const sumRes = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`);
        if (!sumRes.ok) continue;
        const sumJson = await sumRes.json();
        const img = sumJson?.originalimage?.source || sumJson?.thumbnail?.source || "";
        if (img && !/\.svg$/i.test(img)) return img;
      } catch {}
    }
  }
  return "";
}

export function toggleAkisTopicBar() {
  topicBarOpen = !topicBarOpen;
  if (inSavedView && topicBarOpen) {
    inSavedView = false;
    renderAkis();
  } else {
    renderAkisTopicOverlay();
  }
  if (topicBarOpen) {
    setTimeout(() => { document.getElementById("akisTopicInput")?.focus(); }, 50);
  }
}

export function clearAkisTopic() {
  activeCustomTopic = "";
  topicBarOpen = false;
  renderAkis();
}

export async function requestAkisTopic(presetTopic) {
  const inp = document.getElementById("akisTopicInput");
  const rawTopic = typeof presetTopic === "string" ? presetTopic : (inp ? inp.value : "");
  const topic = String(rawTopic || "").trim().slice(0, 60);
  if (!topic) {
    showToast("Bir konu yaz (örn. Marvel, F1, Osmanlı, Kahve...)");
    return;
  }
  activeCustomTopic = topic;
  currentVisibleCardId = null;
  ensureAkisState().lastCardId = "";
  topicBarOpen = false;
  inSavedView = false;
  const a = ensureAkisState();
  a.recentTopics = [topic, ...(a.recentTopics || []).filter(t => t.toLowerCase() !== topic.toLowerCase())].slice(0, 8);
  // Konuyu ilgi profiline hafif pozitif sinyal olarak işle
  const tagKey = topic.toLowerCase();
  a.tagWeights[tagKey] = Math.min(8, Math.round(((Number(a.tagWeights[tagKey]) || 0) + 1.5) * 100) / 100);
  saveLocal();
  pushPersonalToCloud();
  await generateMoreAkisCards(topic);
}

export async function generateMoreAkisCards(topicOverride = "") {
  if (aiGenBusy) return;
  if (!state.config.geminiKey) {
    showToast("Canlı kart üretimi için Ayarlar'dan Gemini API anahtarı ekle.", { type: "error" });
    return;
  }
  const targetTopic = String(topicOverride || activeCustomTopic || "").trim();
  aiGenBusy = true;
  showToast(targetTopic ? `🎯 "${targetTopic}" için 5 özel kart hazırlanıyor...` : "✨ İlgi profiline göre 5 yeni kart hazırlanıyor...", { duration: 3200 });
  renderAkis();

  try {
    const a = ensureAkisState();
    const sortedCats = Object.entries(a.weights).sort((x, y) => y[1] - x[1]);
    const topCats = sortedCats.slice(0, 3).map(([k]) => k).join(", ");
    const lowCats = sortedCats.slice(-2).map(([k]) => k).join(", ");
    const topTags = Object.entries(a.tagWeights || {}).filter(([, v]) => v > 0.5).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k]) => k).join(", ");
    const recentTitles = getAllCards().slice(0, 35).map(c => c.title).join(" | ");
    const focusCat = (activeFilter !== "ozel" && activeFilter !== "all") ? activeFilter : "";

    const prompt = targetTopic
      ? `${profileDisplayName()} özellikle "${targetTopic}" konusunda Instagram Reels tarzında kaydırılacak 5 adet yüksek kaliteli, şaşırtıcı, doğrulanmış ve "ortamda satılacak" Türkçe bilgi kartı istiyor.
KONU: "${targetTopic}"

AKILLI ÇEŞİTLİLİK KURALI (5 kartın her biri FARKLI bir açıdan gelsin, sıradan ansiklopedi girişi yazma!):
1. Kart: Az bilinen perde arkası / kulis / gizli detay (Easter egg veya ilginç yapım/oluşum hikayesi)
2. Kart: Şaşırtıcı bir istatistik, rekor veya finansal/ekonomik gerçek
3. Kart: Bilimsel, teknik veya psikolojik arka plan bağlantısı
4. Kart: Tarihsel dönüm noktası, az bilinen köken veya "aslında şöyle olacaktı" detayı
5. Kart: Ortamda sohbet açacak beklenmedik bir bağlantı veya ilginç karşılaştırma

TEKRAR ETME (bu başlıkları kullanma): ${recentTitles || "yok"}

KURALLAR:
- "category" SADECE şunlardan biri olmalı: ilginc, bilim, tarih, teknoloji, ekonomi, spor, dunya, turkiye
- "title": Maksimum 9 kelime, çok vurucu.
- "highlights": İçeriğin derinliğine göre 2 ila 5 adet kısa, somut, vurucu madde (rakam/isim/sonuç net olsun; boş dolgu yok).
- "summary": 1-2 cümlelik net özet.
- "deep": Siteye/ek kaynağa gerek bırakmayan 4-5 cümlelik doyurucu arka plan.
- "icebreaker": Ortamda sohbet açacak 1 doğal cümle.
- "wikiQuery": O kartın SPESİFİK öznesinin İngilizce Wikipedia başlığı (gerçek fotoğraf için, örn. "Robert Downey Jr.", "Stan Lee", "Infinity Gauntlet").
- "wikiFallbackQuery": Konunun genel İngilizce Wikipedia başlığı (örn. "Marvel Comics").

SADECE şu JSON formatında yanıt ver:
{"cards":[{"category":"ilginc","tags":["marvel","sinema"],"title":"...","highlights":["...","...","..."],"summary":"...","deep":"...","icebreaker":"...","source":"Özel Akış • ${targetTopic}","wikiQuery":"...","wikiFallbackQuery":"..."}]}`
      : `${profileDisplayName()} için Instagram Reels tarzında kaydırılacak 5 adet şaşırtıcı, doğrulanmış ve "ortamda satılacak" bilgi kartı üret (Türkçe).
KULLANICI İLGİ PROFİLİ:
- Yükselen kategoriler: ${topCats}
- Öne çıkan konular: ${topTags || "henüz genel keşif aşamasında"}
- Daha az ilgi gösterilenler: ${lowCats}
${focusCat ? `- Şu an seçili filtre: "${focusCat}" (5 karttan en az 4'ü bu kategoride olsun)` : "- 4 kart yükselen ilgilerden, 1 kart ise yeni bir keşif alanından olsun."}

TEKRAR ETME (bu başlıkları kullanma): ${recentTitles || "yok"}

KURALLAR:
- "category" SADECE şunlardan biri olmalı: ilginc, bilim, tarih, teknoloji, ekonomi, spor, dunya, turkiye
- "title": Maksimum 9 kelime, çok vurucu.
- "highlights": İçeriğin derinliğine göre 2 ila 5 adet kısa, somut, vurucu madde (rakam/isim/sonuç net olsun; boş dolgu yok).
- "summary": 1-2 cümlelik net özet.
- "deep": Ek kaynağa gerek bırakmayan 4-5 cümlelik net arka plan.
- "icebreaker": Ortamda sohbet açacak 1 doğal cümle.
- "wikiQuery": Konuya birebir uyan İngilizce Wikipedia sayfa adı (gerçek fotoğraf çekmek için, örn. "Great Pyramid of Giza", "Octopus", "Nikola Tesla").
- "wikiFallbackQuery": Yedek genel İngilizce Wikipedia başlığı.

SADECE şu JSON formatında yanıt ver:
{"cards":[{"category":"bilim","tags":["uzay","fizik"],"title":"...","highlights":["...","...","..."],"summary":"...","deep":"...","icebreaker":"...","source":"Bilim & Keşif","wikiQuery":"...","wikiFallbackQuery":"..."}]}`;

    const raw = await callGemini([{ text: prompt }], true, { fast: true, maxOutputTokens: 2400 });
    const parsed = extractJsonObject(raw);
    const items = Array.isArray(parsed?.cards) ? parsed.cards : [];
    if (!items.length) throw new Error("Kart üretilemedi");

    const enriched = await Promise.all(items.map(async (it, idx) => {
      const img = await fetchWikiImage(it.wikiQuery || it.title, it.wikiFallbackQuery || targetTopic);
      const baseTags = Array.isArray(it.tags) ? it.tags.slice(0, 4) : [];
      if (targetTopic && !baseTags.some(t => String(t).toLowerCase() === targetTopic.toLowerCase())) {
        baseTags.unshift(targetTopic.toLowerCase());
      }
      return {
        id: `ai-${Date.now()}-${idx}`,
        category: CAT_META[it.category] ? it.category : "ilginc",
        customTopic: targetTopic || null,
        wikiQuery: it.wikiQuery || it.wikiFallbackQuery || targetTopic || it.title,
        tags: baseTags.slice(0, 5),
        title: String(it.title || "").trim(),
        highlights: Array.isArray(it.highlights) ? it.highlights.map(x => String(x || "").trim()).filter(Boolean).slice(0, 5) : [],
        summary: String(it.summary || "").trim(),
        deep: String(it.deep || it.summary || "").trim(),
        icebreaker: String(it.icebreaker || "").trim(),
        why: it.why ? String(it.why).trim() : null,
        source: String(it.source || (targetTopic ? `Özel Akış • ${targetTopic}` : "AI Keşif")).trim(),
        timeLabel: targetTopic ? `🎯 ${targetTopic}` : "AI Keşif",
        image: img,
        publishedAt: Date.now() - idx * 1000
      };
    }));

    const valid = enriched.filter(c => c.title && c.summary);
    a.aiCards = [...valid, ...(a.aiCards || [])].slice(0, 80);
    saveLocal();
    pushPersonalToCloud();
    showToast(`⚡ ${valid.length} yeni kart akışına eklendi!`, { type: "success" });
  } catch (err) {
    showToast("Yeni kart üretilemedi: " + (err?.message || "Hata"), { type: "error" });
  } finally {
    aiGenBusy = false;
    renderAkis();
  }
}

export function setAkisFilter(catId) {
  flushDwellSignal();
  activeCustomTopic = "";
  currentVisibleCardId = null;
  ensureAkisState().lastCardId = "";
  activeFilter = catId || "ozel";
  inSavedView = false;
  renderAkis();
}

export function toggleAkisSavedView(forceState) {
  flushDwellSignal();
  inSavedView = typeof forceState === "boolean" ? forceState : !inSavedView;
  renderAkis();
}

let _lastTapCardId = "";
let _lastTapTs = 0;

function showAkisHeartBurst(cardId) {
  const art = document.querySelector(`[data-akis-card-id="${cardId}"]`);
  if (!art) return;
  const burst = document.createElement("div");
  burst.textContent = "❤️";
  burst.style.cssText = "position:absolute;left:50%;top:42%;transform:translate(-50%,-50%) scale(0.4);font-size:74px;z-index:35;pointer-events:none;opacity:0;filter:drop-shadow(0 6px 20px rgba(244,63,94,0.75));transition:transform 260ms cubic-bezier(0.22,1,0.36,1),opacity 260ms ease;";
  art.appendChild(burst);
  requestAnimationFrame(() => {
    burst.style.transform = "translate(-50%,-50%) scale(1.12)";
    burst.style.opacity = "1";
    setTimeout(() => {
      burst.style.transform = "translate(-50%,-56%) scale(1.32)";
      burst.style.opacity = "0";
      setTimeout(() => burst.remove(), 280);
    }, 360);
  });
}

export function toggleAkisLikeCard(cardId, forceLike = false) {
  const a = ensureAkisState();
  const card = findCardById(cardId);
  if (!card) return;
  const idx = a.likedIds.indexOf(cardId);
  let nowLiked = false;
  if (idx >= 0) {
    if (forceLike) {
      nowLiked = true;
      showAkisHeartBurst(cardId);
      return;
    }
    a.likedIds.splice(idx, 1);
    nowLiked = false;
    saveLocal();
    pushPersonalToCloud();
    showToast("🤍 Beğeni kaldırıldı.");
  } else {
    a.likedIds.unshift(cardId);
    if (a.likedIds.length > 300) a.likedIds = a.likedIds.slice(0, 300);
    nowLiked = true;
    recordTasteSignal(card, 2.0);
    showAkisHeartBurst(cardId);
    showToast("❤️ Beğenildi! Benzer içerikler artırılacak.", { type: "success" });
  }
  const badge = document.querySelector(`[data-akis-liked-badge="${cardId}"]`);
  if (badge) badge.style.display = nowLiked ? "inline-flex" : "none";
}

export function handleAkisCardTap(cardId, ev) {
  if (ev && ev.target && ev.target.closest("button, a, input, [data-akis-no-dbl]")) return;
  const now = Date.now();
  if (_lastTapCardId === cardId && now - _lastTapTs < 340) {
    _lastTapCardId = "";
    _lastTapTs = 0;
    toggleAkisLikeCard(cardId, true);
  } else {
    _lastTapCardId = cardId;
    _lastTapTs = now;
  }
}

export function toggleAkisSaveCard(cardId) {
  const a = ensureAkisState();
  const idx = a.saved.findIndex(x => x.id === cardId);
  const card = findCardById(cardId);
  if (idx >= 0) {
    a.saved.splice(idx, 1);
    saveLocal();
    pushPersonalToCloud();
    showToast("Cep kütüphanesinden çıkarıldı.");
  } else if (card) {
    a.saved.unshift({ ...card, savedAt: Date.now() });
    if (a.saved.length > 100) a.saved = a.saved.slice(0, 100);
    recordTasteSignal(card, 3.0);
    showToast("🔖 Cep kütüphanesine kaydedildi! (İlgi profilin güncellendi)", { type: "success" });
  }
  // Scroll pozisyonunu koruyarak sadece ilgili alanı güncelle
  if (inSavedView) {
    renderAkis();
  } else {
    if (openDetailCardId) renderAkisDetailOverlay();
    const isSaved = a.saved.some(x => x.id === cardId);
    const btn = document.querySelector(`[data-akis-save="${cardId}"]`);
    if (btn) {
      btn.style.background = isSaved ? "rgba(245,158,11,0.28)" : "rgba(15,23,42,0.68)";
      btn.style.borderColor = isSaved ? "rgba(251,191,36,0.7)" : "rgba(255,255,255,0.2)";
      const lbl = btn.nextElementSibling;
      if (lbl) lbl.textContent = isSaved ? "Kayıtlı" : "Kaydet";
    }
    const badge = document.getElementById("akisSavedCountBadge");
    if (badge) badge.textContent = String(a.saved.length);
  }
}

function getCardHighlights(c) {
  if (!c) return [];
  if (Array.isArray(c.highlights) && c.highlights.length) {
    return c.highlights.map(x => String(x || "").trim()).filter(Boolean).slice(0, 5);
  }
  const raw = String(c.deep || c.summary || "").replace(/\s+/g, " ").trim();
  if (!raw) return [];
  const sents = raw.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length >= 18);
  return (sents.length ? sents : [raw]).slice(0, 4);
}

function renderAkisTopicOverlay() {
  const host = document.getElementById("akisTopicOverlay");
  if (!host) return;
  if (!topicBarOpen) {
    host.innerHTML = "";
    return;
  }
  const a = ensureAkisState();
  const chips = (a.recentTopics || []).length
    ? a.recentTopics
    : ["Marvel", "Formula 1", "Osmanlı", "Kahve", "Psikoloji", "Yapay Zeka"];
  host.innerHTML = `
    <div onclick="if(event.target===this)toggleAkisTopicBar()" style="position:absolute;inset:0;z-index:45;background:rgba(2,6,23,0.68);backdrop-filter:blur(4px);display:flex;align-items:flex-end;">
      <div style="width:100%;background:linear-gradient(180deg,#161b33,#0e1224);border-top:1px solid rgba(167,139,250,0.4);border-radius:22px 22px 0 0;padding:14px 15px 20px;box-shadow:0 -12px 32px rgba(0,0,0,0.55);">
        <div style="width:38px;height:4px;border-radius:999px;background:rgba(255,255,255,0.22);margin:0 auto 10px;"></div>
        <div class="row" style="margin-bottom:8px;">
          <div style="font-weight:800;font-size:14px;color:#ede9fe;">🎯 İstediğin Konudan 5 Kart Getir</div>
          <button class="btn btn-xs btn-ghost" onclick="toggleAkisTopicBar()">Kapat</button>
        </div>
        <div style="display:flex;gap:6px;align-items:center;margin-bottom:10px;">
          <input id="akisTopicInput" type="text" placeholder="Konu yaz (örn. Marvel, F1, Kahve, Uzay...)" value="${escapeHtml(activeCustomTopic)}" style="margin:0;flex:1;font-size:13px;padding:9px 11px;" onkeydown="if(event.key==='Enter'){event.preventDefault();requestAkisTopic();}" />
          <button class="btn btn-sm btn-purple" style="white-space:nowrap;padding:9px 14px;font-weight:700;" onclick="requestAkisTopic()" ${aiGenBusy ? "disabled" : ""}>${aiGenBusy ? "⏳" : "⚡ Getir"}</button>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${chips.map(t => `<button class="btn btn-xs btn-ghost" style="font-size:11.5px;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,0.06);" onclick="requestAkisTopic('${escapeHtml(t).replace(/'/g, "\\'")}')">🎯 ${escapeHtml(t)}</button>`).join("")}
        </div>
      </div>
    </div>
  `;
}

function renderAkisDetailOverlay() {
  const host = document.getElementById("akisDetailOverlay");
  if (!host) return;
  const a = ensureAkisState();
  const savedSet = new Set((a.saved || []).map(x => x.id));
  const likedSet = new Set(a.likedIds || []);
  const detailCard = openDetailCardId ? findCardById(openDetailCardId) : null;
  if (!detailCard) {
    host.innerHTML = "";
    return;
  }
  const hlList = getCardHighlights(detailCard);
  host.innerHTML = `
    <div onclick="if(event.target===this)closeAkisDetail()" style="position:absolute;inset:0;z-index:40;background:rgba(2,6,23,0.74);backdrop-filter:blur(5px);display:flex;align-items:flex-end;">
      <div style="width:100%;max-height:84%;overflow-y:auto;background:linear-gradient(180deg,#161b33,#0e1224);border-top:1px solid rgba(167,139,250,0.38);border-radius:24px 24px 0 0;padding:15px 16px 22px;">
        <div style="width:40px;height:4px;border-radius:999px;background:rgba(255,255,255,0.2);margin:0 auto 10px;"></div>
        <div class="row" style="margin-bottom:8px;">
          <span class="badge" style="background:rgba(124,58,237,0.24);color:#ddd6fe;">${(CAT_META[detailCard.category] || CAT_META.ilginc).label} • ${escapeHtml(detailCard.source || "")}</span>
          <button class="btn btn-xs btn-ghost" onclick="closeAkisDetail()">Kapat</button>
        </div>
        <div style="font-size:16.5px;font-weight:800;line-height:1.28;margin-bottom:10px;color:#fff;">${escapeHtml(detailCard.title)}</div>
        ${hlList.length ? `
          <div style="padding:10px 12px;border-radius:14px;background:rgba(56,189,248,0.09);border:1px solid rgba(56,189,248,0.25);margin-bottom:11px;display:flex;flex-direction:column;gap:6px;">
            <div style="font-size:10.5px;font-weight:800;color:#7dd3fc;text-transform:uppercase;letter-spacing:0.3px;">⚡ Öne Çıkanlar</div>
            ${hlList.map(h => `<div style="display:flex;gap:7px;font-size:12.5px;line-height:1.42;color:#f1f5f9;"><span style="color:#38bdf8;font-weight:900;">•</span><span>${escapeHtml(h)}</span></div>`).join("")}
          </div>
        ` : ""}
        <div style="font-size:13px;line-height:1.58;color:#e2e8f0;margin-bottom:12px;white-space:pre-line;">${escapeHtml(detailCard.deep || detailCard.summary)}</div>
        ${detailCard.why ? `
          <div style="padding:9px 11px;border-radius:12px;background:rgba(245,158,11,0.14);border:1px solid rgba(251,191,36,0.34);margin-bottom:11px;font-size:12px;color:#fef3c7;line-height:1.42;">
            <b style="color:#fcd34d;">💡 Neden Önemli?</b> ${escapeHtml(detailCard.why)}
          </div>
        ` : ""}
        ${detailCard.icebreaker ? `
          <div style="padding:10px 12px;border-radius:14px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.32);margin-bottom:12px;">
            <div style="font-size:10.5px;font-weight:800;color:#6ee7b7;text-transform:uppercase;margin-bottom:3px;">🗣️ Ortamda Nasıl Açarsın?</div>
            <div style="font-size:12.5px;color:#d1fae5;line-height:1.45;">${escapeHtml(detailCard.icebreaker)}</div>
          </div>
        ` : ""}
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-sm btn-green" style="flex:1;" onclick="shareAkisCard('${detailCard.id}')">📤 WhatsApp'ta Paylaş</button>
          <button class="btn btn-sm btn-amber" onclick="toggleAkisSaveCard('${detailCard.id}')">${savedSet.has(detailCard.id) ? "🔖 Kayıtlı" : "🔖 Kaydet"}</button>
          ${detailCard.url ? `<a href="${escapeHtml(detailCard.url)}" target="_blank" rel="noopener" class="btn btn-sm btn-ghost" style="text-decoration:none;">🔗 Kaynak</a>` : ""}
        </div>
      </div>
    </div>
  `;
}

export function openAkisDetail(cardId) {
  const card = findCardById(cardId);
  if (!card) return;
  openDetailCardId = cardId;
  currentVisibleCardId = cardId;
  const a = ensureAkisState();
  a.lastCardId = cardId;
  recordTasteSignal(card, 2.0);
  renderAkisDetailOverlay();
  renderAkisTopicOverlay();
}

export function closeAkisDetail() {
  openDetailCardId = null;
  renderAkisDetailOverlay();
}

export function shareAkisCard(cardId) {
  const card = findCardById(cardId);
  if (!card) return;
  recordTasteSignal(card, 2.0);
  const lines = [
    `*${card.title}*`,
    "",
    card.summary,
    card.why ? `\n💡 Neden Önemli: ${card.why}` : "",
    card.url ? `\n🔗 ${card.url}` : "",
    "\n— ArslanLife ⚡ Akış"
  ].filter(Boolean).join("\n");
  shareViaWhatsApp(lines);
}

export function dislikeAkisCard(cardId) {
  const card = findCardById(cardId);
  if (card) {
    markCardSeen(cardId);
    recordTasteSignal(card, -2.2);
    showToast("👎 Anlaşıldı, bu tarz içerikler azaltılacak.");
  }
  scrollAkisNext();
}

export function scrollAkisNext() {
  const feed = document.getElementById("akisReelsFeed");
  if (!feed) return;
  const h = feed.clientHeight;
  if (!h) return;
  const curIdx = Math.round(feed.scrollTop / h);
  feed.scrollTo({ top: (curIdx + 1) * h, behavior: "smooth" });
}

export function resetAkisTasteProfile() {
  if (!confirm(`${profileDisplayName()} ilgi profili ve görüldü geçmişi sıfırlansın mı? (Kaydedilenler korunur)`)) return;
  const a = ensureAkisState();
  a.weights = { ilginc: 1.2, turkiye: 1.1, dunya: 1.0, ekonomi: 1.0, teknoloji: 1.0, bilim: 1.1, tarih: 1.0, spor: 1.0 };
  a.tagWeights = {};
  a.seenIds = [];
  a.interactions = 0;
  saveLocal();
  pushPersonalToCloud();
  showToast("🔄 İlgi profilin sıfırlandı.", { type: "success" });
  renderAkis();
}

const brokenImageTried = new Set();

export async function repairAkisCardImage(cardId) {
  if (!cardId || brokenImageTried.has(cardId)) return;
  brokenImageTried.add(cardId);
  const card = findCardById(cardId);
  if (!card) return;
  const query = card.wikiQuery || (Array.isArray(card.tags) && card.tags.length ? card.tags[0] : "") || card.title;
  const freshImg = await fetchWikiImage(query);
  if (!freshImg) return;
  card.image = freshImg;
  const art = document.querySelector(`[data-akis-card-id="${cardId}"]`);
  if (!art) return;
  let imgEl = art.querySelector("img.akis-bg-img");
  if (!imgEl) {
    imgEl = document.createElement("img");
    imgEl.className = "akis-bg-img";
    imgEl.referrerPolicy = "no-referrer";
    imgEl.style.cssText = "position:absolute;inset:0;width:100%;height:100%;object-fit:cover;";
    art.insertBefore(imgEl, art.firstChild);
  }
  imgEl.src = freshImg;
  imgEl.style.display = "block";
}

function attachAkisObservers() {
  if (akisObserver) {
    try { akisObserver.disconnect(); } catch {}
    akisObserver = null;
  }
  const feed = document.getElementById("akisReelsFeed");
  if (!feed) return;
  const cards = feed.querySelectorAll("[data-akis-card-id]");
  const indexEl = document.getElementById("akisIndexPill");
  const total = cards.length;

  if ("IntersectionObserver" in window) {
    akisObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
          const cid = entry.target.getAttribute("data-akis-card-id");
          const idx = Number(entry.target.getAttribute("data-akis-index")) || 0;
          if (cid && cid !== currentVisibleCardId) {
            flushDwellSignal();
            currentVisibleCardId = cid;
            const a = ensureAkisState();
            a.lastCardId = cid;
            dwellCardId = cid;
            dwellStartTs = Date.now();
            markCardSeen(cid);
            const visCard = findCardById(cid);
            if (visCard && !visCard.image) repairAkisCardImage(cid);
          }
          if (indexEl) indexEl.textContent = `${idx + 1} / ${total}`;
        }
      }
    }, { root: feed, threshold: 0.65 });
    cards.forEach(el => akisObserver.observe(el));
  }
}

export function renderAkis() {
  const root = document.getElementById("akis-content");
  if (!root) return;
  const a = ensureAkisState();
  if (!feedLoadedOnce && !feedLoading) {
    loadAkisFeed(false);
  }

  const savedSet = new Set((a.saved || []).map(x => x.id));
  const likedSet = new Set(a.likedIds || []);
  const cards = getDisplayCards();

  // İlgi profili barları (Cep Kütüphanesi görünümü için)
  const topWeights = Object.entries(a.weights || {})
    .sort((x, y) => y[1] - x[1])
    .slice(0, 5);
  const maxW = Math.max(2, ...topWeights.map(([, v]) => v));

  root.innerHTML = `
    <div style="position:relative;height:calc(100dvh - 168px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px));min-height:460px;max-height:760px;border-radius:22px;overflow:hidden;background:#070912;border:1px solid rgba(255,255,255,0.1);box-shadow:0 18px 45px rgba(0,0,0,0.5);">
      <!-- İnce Üst Yüzen Bar (Konu penceresi artık alttan bottom-sheet olarak açılır) -->
      <div style="position:absolute;top:0;left:0;right:0;z-index:25;padding:9px 10px 4px;background:linear-gradient(180deg,rgba(7,9,18,0.82) 0%,rgba(7,9,18,0.34) 72%,transparent 100%);">
        <div class="row" style="gap:5px;margin-bottom:5px;">
          <button class="btn btn-xs ${!inSavedView ? "btn-purple" : "btn-ghost"}" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;" onclick="toggleAkisSavedView(false)">⚡ Akış</button>
          <span id="akisIndexPill" class="badge" style="background:rgba(15,23,42,0.68);border:1px solid rgba(255,255,255,0.14);font-size:10.5px;padding:2px 7px;">1 / ${cards.length}</span>
          <div style="margin-left:auto;display:flex;gap:4px;">
            <button class="btn btn-xs ${activeCustomTopic ? "btn-purple" : "btn-ghost"}" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;${!activeCustomTopic ? "background:rgba(15,23,42,0.68);border-color:rgba(255,255,255,0.16);" : ""}" onclick="toggleAkisTopicBar()">🎯 Konu</button>
            <button class="btn btn-xs btn-cyan" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;" onclick="generateMoreAkisCards()" ${aiGenBusy ? "disabled" : ""}>${aiGenBusy ? "⏳" : "✨ +5"}</button>
            <button class="btn btn-xs ${inSavedView ? "btn-amber" : "btn-ghost"}" style="border-radius:999px;font-weight:700;padding:4px 9px;font-size:11px;" onclick="toggleAkisSavedView()">🔖 <span id="akisSavedCountBadge">${a.saved.length}</span></button>
          </div>
        </div>
        ${!inSavedView ? `
          <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none;">
            ${activeCustomTopic ? `<button class="btn btn-xs btn-amber" style="border-radius:999px;white-space:nowrap;flex-shrink:0;font-size:10.5px;padding:3px 9px;font-weight:800;" onclick="clearAkisTopic()">🎯 ${escapeHtml(activeCustomTopic)} ✕</button>` : ""}
            ${AKIS_CATS.map(f => `
              <button class="btn btn-xs ${activeFilter === f.id ? "btn-purple" : "btn-ghost"}" style="border-radius:999px;white-space:nowrap;flex-shrink:0;font-size:10.5px;padding:3px 9px;${activeFilter !== f.id ? "background:rgba(15,23,42,0.58);border-color:rgba(255,255,255,0.14);" : ""}" onclick="setAkisFilter('${f.id}')">${f.label}</button>
            `).join("")}
          </div>
        ` : ""}
      </div>

      ${inSavedView ? `
        <!-- CEP KÜTÜPHANESİ + ADAPTİF İLGİ PROFİLİ -->
        <div style="height:100%;overflow-y:auto;padding:64px 14px 20px;">
          <div class="card" style="margin-bottom:12px;background:rgba(124,58,237,0.1);border-color:rgba(167,139,250,0.3);">
            <div class="row" style="margin-bottom:6px;">
              <div style="font-weight:700;font-size:13px;">🧠 ${escapeHtml(profileDisplayName())} İlgi Profili</div>
              <button class="btn btn-xs btn-ghost" onclick="resetAkisTasteProfile()">🔄 Sıfırla</button>
            </div>
            <div class="muted" style="font-size:11px;margin-bottom:8px;">Okuma süren, kaydettiklerin ve geçtiklerine göre zamanla otomatik güncellenir (${a.interactions || 0} sinyal).</div>
            <div style="display:flex;flex-direction:column;gap:5px;">
              ${topWeights.map(([cat, val]) => {
                const meta = CAT_META[cat] || { label: cat };
                const pct = Math.max(12, Math.min(100, Math.round((val / maxW) * 100)));
                return `
                  <div style="display:flex;align-items:center;gap:8px;font-size:11.5px;">
                    <span style="width:105px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${meta.label}</span>
                    <div style="flex:1;height:6px;border-radius:999px;background:rgba(255,255,255,0.08);overflow:hidden;">
                      <div style="width:${pct}%;height:100%;border-radius:999px;background:linear-gradient(90deg,#8b5cf6,#10b981);"></div>
                    </div>
                  </div>
                `;
              }).join("")}
            </div>
          </div>

          <div style="font-weight:800;font-size:14px;margin-bottom:8px;">🔖 Cep Kütüphanem (${a.saved.length})</div>
          ${a.saved.length ? a.saved.map(c => {
            const meta = CAT_META[c.category] || CAT_META.ilginc;
            return `
              <div class="card" style="padding:10px;display:flex;gap:10px;align-items:flex-start;">
                ${c.image ? `<img src="${escapeHtml(c.image)}" alt="" referrerpolicy="no-referrer" style="width:58px;height:68px;border-radius:10px;object-fit:cover;flex-shrink:0;" onerror="this.style.display='none'" />` : ""}
                <div style="flex:1;min-width:0;">
                  <div style="font-size:10.5px;font-weight:700;color:#c4b5fd;">${meta.label}</div>
                  <div style="font-weight:700;font-size:13px;margin:2px 0 4px;">${escapeHtml(c.title)}</div>
                  <div style="display:flex;gap:8px;">
                    <button class="btn btn-xs btn-ghost" onclick="openAkisDetail('${c.id}')">✨ Detay</button>
                    <button class="btn btn-xs btn-ghost" onclick="shareAkisCard('${c.id}')">📤 Paylaş</button>
                    <button class="btn btn-xs btn-ghost" style="color:#fda4af;" onclick="toggleAkisSaveCard('${c.id}')">Kaldır</button>
                  </div>
                </div>
              </div>
            `;
          }).join("") : `<div class="muted" style="text-align:center;padding:24px 10px;">Henüz kayıtlı kart yok. Akışta 🔖 butonuna basarak ortamda anlatacağın bilgileri burada biriktirebilirsin.</div>`}
        </div>
      ` : `
        <!-- REELS DİKEY KAYDIRMA AKIŞI -->
        <div id="akisReelsFeed" style="height:100%;overflow-y:auto;scroll-snap-type:y mandatory;scroll-behavior:smooth;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;scrollbar-width:none;">
          ${cards.map((c, idx) => {
            const meta = CAT_META[c.category] || CAT_META.ilginc;
            const isSaved = savedSet.has(c.id);
            const isLiked = likedSet.has(c.id);
            return `
              <article data-akis-card-id="${c.id}" data-akis-index="${idx}" onclick="handleAkisCardTap('${c.id}', event)" style="position:relative;height:100%;scroll-snap-align:start;scroll-snap-stop:always;overflow:hidden;background:${meta.grad};">
                ${c.image ? `<img class="akis-bg-img" src="${escapeHtml(c.image)}" alt="${escapeHtml(c.title)}" referrerpolicy="no-referrer" loading="${idx < 3 ? "eager" : "lazy"}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;" onerror="this.style.display='none';repairAkisCardImage('${c.id}')" />` : ""}
                <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(7,9,18,0.52) 0%,rgba(7,9,18,0.04) 26%,rgba(7,9,18,0.08) 54%,rgba(7,9,18,0.44) 82%,rgba(7,9,18,0.68) 100%);"></div>

                <!-- Sağ Dikey Reels Aksiyon Barı -->
                <div style="position:absolute;right:10px;bottom:14px;z-index:15;display:flex;flex-direction:column;align-items:center;gap:9px;">
                  <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
                    <button type="button" data-akis-save="${c.id}" onclick="toggleAkisSaveCard('${c.id}')" style="width:40px;height:40px;border-radius:999px;background:${isSaved ? "rgba(245,158,11,0.28)" : "rgba(15,23,42,0.68)"};border:1px solid ${isSaved ? "rgba(251,191,36,0.7)" : "rgba(255,255,255,0.2)"};font-size:18px;cursor:pointer;color:#fff;">🔖</button>
                    <span style="font-size:10px;font-weight:700;color:#fff;">${isSaved ? "Kayıtlı" : "Kaydet"}</span>
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
                    <button type="button" onclick="openAkisDetail('${c.id}')" style="width:40px;height:40px;border-radius:999px;background:rgba(15,23,42,0.68);border:1px solid rgba(255,255,255,0.2);font-size:18px;cursor:pointer;color:#fff;">✨</button>
                    <span style="font-size:10px;font-weight:700;color:#fff;">Detay</span>
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
                    <button type="button" onclick="shareAkisCard('${c.id}')" style="width:40px;height:40px;border-radius:999px;background:rgba(15,23,42,0.68);border:1px solid rgba(255,255,255,0.2);font-size:18px;cursor:pointer;color:#fff;">📤</button>
                    <span style="font-size:10px;font-weight:700;color:#fff;">Paylaş</span>
                  </div>
                  <div style="display:flex;flex-direction:column;align-items:center;gap:3px;">
                    <button type="button" onclick="dislikeAkisCard('${c.id}')" title="İlgimi çekmedi, benzerlerini azalt" style="width:40px;height:40px;border-radius:999px;background:rgba(15,23,42,0.68);border:1px solid rgba(255,255,255,0.2);font-size:16px;cursor:pointer;color:#fff;">👎</button>
                    <span style="font-size:10px;font-weight:700;color:#fff;">Azalt</span>
                  </div>
                </div>

                <!-- Alt Şeffaf Cam Panel (Görsel Görünür + Dinamik Vurucu Maddeler) -->
                <div style="position:absolute;left:10px;right:58px;bottom:10px;z-index:15;max-height:48%;overflow-y:auto;padding:10px 11px 9px;border-radius:16px;background:rgba(8,12,24,0.42);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,0.18);box-shadow:0 8px 24px rgba(0,0,0,0.34);scrollbar-width:none;">
                  <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-bottom:5px;">
                    <span style="padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:800;background:${meta.bg};color:#fff;">${meta.label}</span>
                    ${c.timeLabel ? `<span style="padding:2px 8px;border-radius:999px;font-size:10px;font-weight:600;background:rgba(15,23,42,0.46);border:1px solid rgba(255,255,255,0.18);color:#f1f5f9;">${escapeHtml(c.timeLabel)}</span>` : ""}
                    <button type="button" data-akis-liked-badge="${c.id}" onclick="event.stopPropagation();toggleAkisLikeCard('${c.id}', false)" title="Beğeniyi kaldır" style="display:${isLiked ? "inline-flex" : "none"};align-items:center;gap:3px;padding:2px 7px;border-radius:999px;font-size:10px;font-weight:800;background:rgba(244,63,94,0.28);border:1px solid rgba(251,113,133,0.65);color:#ffe4e6;cursor:pointer;">❤️ Beğenildi</button>
                  </div>
                  <div style="font-size:16px;font-weight:800;line-height:1.22;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,0.85);margin-bottom:7px;">${escapeHtml(c.title)}</div>
                  <div style="display:flex;flex-direction:column;gap:4px;margin-bottom:6px;">
                    ${getCardHighlights(c).map(hl => `
                      <div style="display:flex;align-items:flex-start;gap:6px;font-size:12.2px;line-height:1.36;color:#f8fafc;text-shadow:0 1px 4px rgba(0,0,0,0.85);">
                        <span style="color:#38bdf8;font-weight:900;line-height:1.3;flex-shrink:0;">•</span>
                        <span>${escapeHtml(hl)}</span>
                      </div>
                    `).join("")}
                  </div>
                  ${c.why ? `
                    <div style="padding:5px 8px;border-radius:10px;background:rgba(245,158,11,0.2);border:1px solid rgba(251,191,36,0.4);font-size:11.2px;color:#fef3c7;line-height:1.34;margin-bottom:6px;text-shadow:0 1px 3px rgba(0,0,0,0.65);">
                      <b style="color:#fcd34d;">Neden Önemli?</b> ${escapeHtml(c.why)}
                    </div>
                  ` : ""}
                  <div style="font-size:10.5px;color:#e2e8f0;display:flex;gap:6px;align-items:center;flex-wrap:wrap;text-shadow:0 1px 3px rgba(0,0,0,0.8);">
                    <span>📌 ${escapeHtml(c.source || "ArslanLife Keşif")}</span>
                    <span>•</span>
                    <span>Çift tık ❤️</span>
                    <span>•</span>
                    <span data-akis-no-dbl="1" style="color:#93c5fd;font-weight:700;cursor:pointer;" onclick="event.stopPropagation();openAkisDetail('${c.id}')">Tam özet ✨</span>
                  </div>
                </div>
              </article>
            `;
          }).join("")}

          <!-- Akış Sonu: Canlı 5 Kart Üret -->
          <article style="height:100%;scroll-snap-align:start;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;background:radial-gradient(circle at 50% 30%,rgba(124,58,237,0.28),#070912 75%);">
            <div style="font-size:38px;margin-bottom:10px;">⚡</div>
            <div style="font-size:18px;font-weight:800;margin-bottom:6px;">Günün paketini bitirdin!</div>
            <div class="muted" style="font-size:12.5px;max-width:280px;margin-bottom:16px;">${escapeHtml(profileDisplayName())} ilgi profiline göre anında 5 yeni kart üretebilir veya haber akışını yenileyebilirsin.</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
              <button class="btn btn-sm btn-purple" onclick="generateMoreAkisCards()" ${aiGenBusy ? "disabled" : ""}>${aiGenBusy ? "⏳ Hazırlanıyor..." : "✨ 5 Yeni Kart Üret"}</button>
              <button class="btn btn-sm btn-ghost" onclick="loadAkisFeed(true)">🔄 Haberleri Yenile</button>
            </div>
          </article>
        </div>
      `}

      <!-- 1 TIK DETAY ÇEKMECESİ (AYRI KATMAN — SCROLL SIFIRLAMAZ) -->
      <div id="akisDetailOverlay"></div>
      <div id="akisTopicOverlay"></div>
    </div>
  `;

  renderAkisDetailOverlay();

  if (!inSavedView) {
    const resumeId = currentVisibleCardId || a.lastCardId || "";
    const feedEl = document.getElementById("akisReelsFeed");
    if (resumeId && feedEl) {
      const targetIdx = cards.findIndex(c => c.id === resumeId);
      if (targetIdx > 0) {
        const prevBehavior = feedEl.style.scrollBehavior;
        feedEl.style.scrollBehavior = "auto";
        feedEl.scrollTop = targetIdx * feedEl.clientHeight;
        const idxPill = document.getElementById("akisIndexPill");
        if (idxPill) idxPill.textContent = `${targetIdx + 1} / ${cards.length}`;
        requestAnimationFrame(() => {
          feedEl.scrollTop = targetIdx * feedEl.clientHeight;
          feedEl.style.scrollBehavior = prevBehavior || "smooth";
        });
      }
    }
    attachAkisObservers();
  }
}
