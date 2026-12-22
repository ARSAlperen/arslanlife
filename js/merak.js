import { state, todayISO, escapeHtml } from "./state.js?v=8.16.0";
import { pushPersonalToCloud } from "./firebase.js?v=8.16.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.16.0";
import { showToast } from "./ui.js?v=8.16.0";

const MAX_DAILY_CARDS = 20;
const TOPICS = ["Karışık", "Bilim", "Tarih", "Psikoloji", "Uzay", "Sinema", "Felsefe", "Teknoloji", "Doğa", "Ekonomi"];

const SEED_CARDS = [
  { id: "s1", topic: "Psikoloji", emoji: "🧠", title: "Zeigarnik Etkisi", body: "Beynimiz tamamlanmamış işleri, tamamlanmış olanlara göre çok daha canlı hatırlar. Bu yüzden bir dizinin bölüm sonundaki merak öğesi ya da yarım kalan görev listesi zihinde sürekli açık sekme gibi kalır.", takeaway: "Kafanı meşgul eden yarım bir işi kağıda/listeye yazmak beynin bu alarmını susturur." },
  { id: "s2", topic: "Uzay", emoji: "🌌", title: "Venüs'te Bir Gün Bir Yıldan Uzundur", body: "Venüs kendi ekseni etrafında o kadar yavaş döner ki (243 Dünya günü), Güneş etrafındaki tam turunu (225 Dünya günü) kendi ekseninde bir kez dönmeden tamamlar. Üstelik ters yöne döner.", takeaway: "Venüs'te Güneş batıdan doğar ve doğudan batar." },
  { id: "s3", topic: "Tarih", emoji: "🏛️", title: "Oxford Üniversitesi Aztek İmparatorluğu'ndan Eskidir", body: "Oxford'da eğitim 1096 yılında başladı. Azteklerin başkenti Tenochtitlan ise bundan 200 yıldan fazla bir süre sonra, 1325 yılında kuruldu.", takeaway: "Tarihteki olayların zaman çizelgesi çoğu zaman zihnimizdekinden çok farklı kesişir." },
  { id: "s4", topic: "Bilim", emoji: "🐙", title: "Ahtapotların Üç Kalbi ve Mavi Kanı Vardır", body: "İki kalp solungaçlara, üçüncü kalp vücuda kan pompalar. İlginç olan, ahtapot yüzerken vücuda pompalayan kalp durur; bu yüzden yüzmek yerine deniz tabanında yürümeyi tercih ederler.", takeaway: "Kanlarındaki bakır bazlı hemosiyanin soğuk derin sularda oksijeni demirden daha verimli taşır." },
  { id: "s5", topic: "Sinema", emoji: "🎬", title: "Kuleshov Etkisi", body: "1920'lerde Sovyet yönetmen Lev Kuleshov, aynı ifadesiz aktör yüzünü sırayla bir çorba, bir tabut ve bir çocuk görüntüsüyle kurguladı. Seyirciler aktörün sırasıyla açlık, keder ve şefkat oynadığına yemin etti.", takeaway: "Sinema anlamı tek bir kareden değil, iki karenin yan yana gelişinden üretir." },
  { id: "s6", topic: "Ekonomi", emoji: "📉", title: "Batık Maliyet Yanılgısı (Sunk Cost)", body: "İnsanlar geçmişte para veya zaman harcadıkları için, artık fayda sağlamayan bir filme, ürüne veya projeye devam etme eğilimindedir. Oysa harcanan kaynak geri gelmez.", takeaway: "Karar verirken 'Şimdiye kadar ne verdim?' değil, 'Bugün sıfırdan başlasam bunu seçer miydim?' diye sor." },
  { id: "s7", topic: "Doğa", emoji: "🌲", title: "Ağaçların Yeraltı İnterneti", body: "Orman toprağındaki mikorizal mantar ağları, ağaçların köklerini birbirine bağlar. Yaşlı 'ana ağaçlar' bu ağ üzerinden gölgede kalan fidanlara karbon ve besin aktarır, hatta böcek saldırılarında kimyasal uyarı gönderir.", takeaway: "Orman tek tek ağaçların toplamı değil, dayanışan bir süper organizmadır." },
  { id: "s8", topic: "Felsefe", emoji: "⚖️", title: "Hanlon'un Usturası", body: "'Yetersizlik veya dalgınlıkla açıklanabilecek bir şeyi asla kötü niyete yorma.' Günlük hayatta bize kasıtlı yapılmış gibi gelen pek çok davranış aslında karşı tarafın dikkatsizliğinden kaynaklanır.", takeaway: "Bu bakış açısı gereksiz stresi ve ilişki içi yanlış anlamaları ciddi biçimde azaltır." }
];

let curiosityBusy = false;
let curiositySubView = "feed"; // "feed" | "favs"
let onCuriosityChangeCb = null;

export function registerMerakHooks({ onChange } = {}) {
  onCuriosityChangeCb = onChange || null;
}

function triggerRender() {
  if (onCuriosityChangeCb) onCuriosityChangeCb();
}

function ensureDailyDeck() {
  const today = todayISO();
  if (!state.curiosity || typeof state.curiosity !== "object") {
    state.curiosity = { date: today, cards: [], index: 0, favorites: [], topic: "Karışık" };
  }
  if (state.curiosity.date !== today || !Array.isArray(state.curiosity.cards) || !state.curiosity.cards.length) {
    // Rotate seed cards based on day-of-year so it's fresh daily
    const daySeed = Number(today.replace(/-/g, "")) % SEED_CARDS.length;
    const rotated = [...SEED_CARDS.slice(daySeed), ...SEED_CARDS.slice(0, daySeed)].slice(0, 5);
    state.curiosity.date = today;
    state.curiosity.cards = rotated;
    state.curiosity.index = 0;
  }
  if (!Array.isArray(state.curiosity.favorites)) state.curiosity.favorites = [];
  return state.curiosity;
}

export function setCuriositySubView(v) {
  curiositySubView = v === "favs" ? "favs" : "feed";
  triggerRender();
}

export function setCuriosityTopic(t) {
  const cur = ensureDailyDeck();
  cur.topic = TOPICS.includes(t) ? t : "Karışık";
  pushPersonalToCloud();
  triggerRender();
}

export function stepCuriosityCard(delta) {
  const cur = ensureDailyDeck();
  const next = cur.index + delta;
  if (next < 0) {
    cur.index = 0;
  } else if (next >= cur.cards.length) {
    if (cur.cards.length < MAX_DAILY_CARDS && state.config.geminiKey && !curiosityBusy) {
      loadMoreCuriosityCards();
      return;
    }
    cur.index = cur.cards.length - 1;
    if (cur.cards.length >= MAX_DAILY_CARDS) {
      showToast(`🎉 Bugünkü ${MAX_DAILY_CARDS} kartlık merak kotanı tamamladın! Yarın yenileri gelecek.`, { type: "success" });
    }
  } else {
    cur.index = next;
  }
  pushPersonalToCloud();
  triggerRender();
}

export async function loadMoreCuriosityCards() {
  const cur = ensureDailyDeck();
  if (curiosityBusy) return;
  const remaining = MAX_DAILY_CARDS - cur.cards.length;
  if (remaining <= 0) {
    showToast(`Bugünkü ${MAX_DAILY_CARDS} kartlık limit doldu!`, { type: "info" });
    return;
  }
  if (!state.config.geminiKey) {
    showToast("Yeni AI kartları için Ayarlar'dan Gemini API Key ekle.", { type: "error" });
    return;
  }
  const batchCount = Math.min(5, remaining);
  curiosityBusy = true;
  triggerRender();
  try {
    const existingTitles = cur.cards.map(c => c.title).join(", ");
    const topicLine = cur.topic === "Karışık"
      ? "Bilim, Tarih, Psikoloji, Uzay, Sinema, Felsefe, Teknoloji, Doğa ve Ekonomi alanlarından KARIŞIK ve şaşırtıcı"
      : `${cur.topic} ağırlıklı ama farklı alt konulardan`;
    const prompt = `${topicLine} ${batchCount} adet kısa, akıcı, doğrulanmış mikro-bilgi kartı üret (Instagram yerine kaydırıp yeni şeyler öğrenmek için).
Daha önce gösterilen şu başlıkları tekrarlama: ${existingTitles || "yok"}.
Sadece geçerli JSON döndür:
{
  "cards": [
    {
      "topic": "Bilim",
      "emoji": "🔬",
      "title": "Merak uyandıran kısa başlık",
      "body": "2-3 cümlede net, akıcı, akılda kalıcı açıklama",
      "takeaway": "Tek cümlelik 'Vay be' notu veya günlük hayat çıkarımı"
    }
  ]
}`;
    const res = await callGemini([{ text: prompt }], true);
    const parsed = extractJsonObject(res);
    const newCards = Array.isArray(parsed?.cards) ? parsed.cards : [];
    if (!newCards.length) {
      showToast("Yeni kartlar üretilemedi; tekrar dene.", { type: "error" });
    } else {
      const startIdx = cur.cards.length;
      newCards.slice(0, remaining).forEach((c, i) => {
        cur.cards.push({
          id: "ai_" + Date.now() + "_" + i,
          topic: String(c.topic || cur.topic || "Bilgi").trim(),
          emoji: String(c.emoji || "💡").trim(),
          title: String(c.title || "İlginç Bilgi").trim(),
          body: String(c.body || "").trim(),
          takeaway: String(c.takeaway || "").trim()
        });
      });
      cur.index = startIdx;
      pushPersonalToCloud();
      showToast(`✨ ${newCards.length} yeni merak kartı eklendi!`, { type: "success" });
    }
  } catch (e) {
    showToast("Kart yükleme hatası: " + (e.message || "bağlantı"), { type: "error" });
  } finally {
    curiosityBusy = false;
    triggerRender();
  }
}

export function toggleCuriosityFavorite(cardId) {
  const cur = ensureDailyDeck();
  const existsIdx = cur.favorites.findIndex(f => f.id === cardId);
  if (existsIdx >= 0) {
    cur.favorites.splice(existsIdx, 1);
    showToast("Favorilerden çıkarıldı.", { type: "info" });
  } else {
    const card = cur.cards.find(c => c.id === cardId);
    if (card) {
      cur.favorites.unshift({ ...card, savedAt: todayISO() });
      showToast("⭐ Favori bilgilere kaydedildi!", { type: "success" });
    }
  }
  pushPersonalToCloud();
  triggerRender();
}

export function renderMerakAkisiHtml() {
  const cur = ensureDailyDeck();
  const card = cur.cards[cur.index] || cur.cards[0];
  const isFav = card && cur.favorites.some(f => f.id === card.id);
  const canLoadMore = cur.cards.length < MAX_DAILY_CARDS;

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
      <div style="display:flex;gap:6px;">
        <div class="chip ${curiositySubView === "feed" ? "active" : ""}" onclick="setCuriositySubView('feed')">🧠 Akış (${cur.index + 1}/${cur.cards.length})</div>
        <div class="chip ${curiositySubView === "favs" ? "active" : ""}" onclick="setCuriositySubView('favs')">⭐ Kayıtlı (${cur.favorites.length})</div>
      </div>
      <span style="font-size:11px;color:var(--muted);">Günlük limit: ${cur.cards.length}/${MAX_DAILY_CARDS}</span>
    </div>

    ${curiositySubView === "feed" ? `
      <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:6px;margin-bottom:10px;-webkit-overflow-scrolling:touch;">
        ${TOPICS.map(t => `<div class="chip ${cur.topic === t ? "active" : ""}" style="white-space:nowrap;flex-shrink:0;" onclick="setCuriosityTopic('${t}')">${t === "Karışık" ? "🎲 Karışık" : t}</div>`).join("")}
      </div>

      ${card ? `
        <div style="padding:16px 14px;border-radius:16px;background:linear-gradient(145deg,rgba(139,92,246,0.16),rgba(6,182,212,0.10));border:1px solid rgba(139,92,246,0.35);min-height:210px;display:flex;flex-direction:column;justify-content:space-between;margin-bottom:10px;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span class="pill" style="background:rgba(255,255,255,0.08);font-size:11px;">${escapeHtml(card.emoji || "💡")} ${escapeHtml(card.topic || "Bilgi")}</span>
              <button class="btn btn-xs ${isFav ? "btn-amber" : "btn-ghost"}" onclick="toggleCuriosityFavorite('${escapeHtml(card.id)}')">${isFav ? "⭐ Kayıtlı" : "☆ Kaydet"}</button>
            </div>
            <div style="font-size:17px;font-weight:800;line-height:1.3;margin-bottom:8px;">${escapeHtml(card.title)}</div>
            <div style="font-size:13.5px;line-height:1.55;color:#e2e8f0;">${escapeHtml(card.body)}</div>
          </div>
          ${card.takeaway ? `
            <div style="margin-top:12px;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.55);border-left:3px solid #38bdf8;font-size:12px;color:#bae6fd;">
              ✨ ${escapeHtml(card.takeaway)}
            </div>
          ` : ""}
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">
          <button class="btn btn-ghost btn-sm" ${cur.index <= 0 ? "disabled" : ""} onclick="stepCuriosityCard(-1)">← Önceki</button>
          <button class="btn btn-purple btn-sm" ${curiosityBusy ? "disabled" : ""} onclick="stepCuriosityCard(1)">
            ${curiosityBusy ? "⏳ Yükleniyor..." : (cur.index >= cur.cards.length - 1 && canLoadMore ? "✨ Yeni 5 Kart Getir →" : "Sonraki Kart →")}
          </button>
        </div>

        ${canLoadMore ? `
          <button class="btn btn-cyan btn-sm" style="width:100%;" ${curiosityBusy ? "disabled" : ""} onclick="loadMoreCuriosityCards()">
            ${curiosityBusy ? "⏳ AI Yeni Kartlar Hazırlıyor..." : `🎲 +5 Yeni ${cur.topic === "Karışık" ? "Karışık" : cur.topic} Kart Üret (${MAX_DAILY_CARDS - cur.cards.length} hak kaldı)`}
          </button>
        ` : `
          <div style="text-align:center;font-size:11.5px;color:#6ee7b7;padding:6px;">
            🎉 Bugünkü ${MAX_DAILY_CARDS} kartlık kotan doldu — kaydırma tamam!
          </div>
        `}
      ` : ""}
    ` : `
      <div style="max-height:360px;overflow-y:auto;">
        ${cur.favorites.length ? cur.favorites.map(f => `
          <div style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid var(--border);margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <strong style="font-size:13px;">${escapeHtml(f.emoji || "⭐")} ${escapeHtml(f.title)}</strong>
              <button class="btn btn-xs btn-ghost" style="color:#fca5a5;" onclick="toggleCuriosityFavorite('${escapeHtml(f.id)}')">✕</button>
            </div>
            <div style="font-size:12px;color:#cbd5e1;line-height:1.45;">${escapeHtml(f.body)}</div>
          </div>
        `).join("") : `<div class="empty">Henüz favori bilgi kaydetmedin.</div>`}
      </div>
    `}
  `;
}
