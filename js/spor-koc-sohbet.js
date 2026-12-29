// Spor AI Koç (çok turlu canlı sohbet) — js/spor.js'ten ayrılmış modül.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName } from "./state.js?v=9.48.5";
import { pushPersonalToCloud } from "./firebase.js?v=9.48.5";
import { callGemini } from "./gemini.js?v=9.48.5";
import { showToast } from "./ui.js?v=9.48.5";
import { hareketBaglami } from "./hareket.js?v=9.48.5";
import { isKocActive, canliOzet, kocCevapYaz } from "./koc.js?v=9.48.5";
import { programOzeti } from "./program.js?v=9.48.5";
import { getDayNutrition } from "./beslenme.js?v=9.48.5";
import { PHASES, getPhase, getPlateau, getMuscleMap, donemTip } from "./antrenor.js?v=9.48.5";
import { isTum, ustAcik, korumaSozu } from "./tum-vucut.js?v=9.48.5";
import { adimDurumu } from "./tum-program.js?v=9.48.5";

let _renderSpor = () => {};
let _getWeeklyStats = () => ({ completed: 0, target: 4, totalVol: 0 });
let _getWeeklySleepStats = () => ({ avg: null });
let _getAllExerciseRecords = () => ({});
let _getActiveProgram = () => [];
let _calcSessionVolume = () => 0;
let _hafifDuzen = () => false;
let _nazikMi = () => false;
let _getBodyNormalizedLogs = () => [];

export function registerSporSohbetHooks(h = {}) {
  if (h.renderSpor) _renderSpor = h.renderSpor;
  if (h.getWeeklyStats) _getWeeklyStats = h.getWeeklyStats;
  if (h.getWeeklySleepStats) _getWeeklySleepStats = h.getWeeklySleepStats;
  if (h.getAllExerciseRecords) _getAllExerciseRecords = h.getAllExerciseRecords;
  if (h.getActiveProgram) _getActiveProgram = h.getActiveProgram;
  if (h.calcSessionVolume) _calcSessionVolume = h.calcSessionVolume;
  if (h.hafifDuzen) _hafifDuzen = h.hafifDuzen;
  if (h.nazikMi) _nazikMi = h.nazikMi;
  if (h.getBodyNormalizedLogs) _getBodyNormalizedLogs = h.getBodyNormalizedLogs;
}
export const isSporCoachBusy = () => sporCoachBusy;
const renderSpor = (...a) => _renderSpor(...a);
const getWeeklyStats = (...a) => _getWeeklyStats(...a);
const getWeeklySleepStats = (...a) => _getWeeklySleepStats(...a);
const getAllExerciseRecords = (...a) => _getAllExerciseRecords(...a);
const getActiveProgram = (...a) => _getActiveProgram(...a);
const calcSessionVolume = (...a) => _calcSessionVolume(...a);
const hafifDuzen = (...a) => _hafifDuzen(...a);
const nazikMi = (...a) => _nazikMi(...a);
const getBodyNormalizedLogs = (...a) => _getBodyNormalizedLogs(...a);

// UZMAN BODYBUILDING / HAREKET HOCASI (ÇOK TURLU CANLI SOHBET)
// ============================================================================
let sporCoachBusy = false;
let sporCoachDraft = ""; // cevap gelirken o ana kadarki metin

function ensureCoachChatArray() {
  if (!state.spor) state.spor = {};
  if (!Array.isArray(state.spor.coachChat)) state.spor.coachChat = [];
  return state.spor.coachChat;
}

function formatCoachHtml(text) {
  let safe = escapeHtml(String(text || ""));
  safe = safe.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  safe = safe.replace(/\n/g, "<br>");
  return safe;
}

function buildSporCoachContext(hafifMi) {
  const today = todayISO();
  const ws = getWeeklyStats();
  const nut = getDayNutrition(today);
  const targets = state.spor?.nutrition?.targets || { kcal: 2300, protein: 160, carbs: 230, fat: 70, waterMl: 3000 };
  const nutTotals = nut.totals;
  const sleep = getWeeklySleepStats();
  const latestBody = getBodyNormalizedLogs().slice(-1)[0];
  const latestWeight = latestBody?.effKg || (state.spor?.weights || []).slice(-1)[0]?.kg || null;

  const recentWorkouts = (state.spor?.history || []).slice(0, 8).map(h => {
    const exSummary = (h.blocks || []).flatMap(b => b.items || []).map(it => {
      const sets = (it.sets || []).filter(s => s.kg || s.reps).map(s => `${s.kg || 0}kg×${s.reps || 0}`).join(",");
      return sets ? `${it.name}(${sets})` : "";
    }).filter(Boolean).slice(0, 6).join(" | ");
    return `- ${h.date} ${h.title}${h.durationMin ? ` (${h.durationMin}dk)` : ""}${exSummary ? `: ${exSummary}` : ""}`;
  }).join("\n") || "Henüz kayıtlı antrenman yok.";

  const active = state.spor?.activeSession;
  const activeTxt = active
    ? canliOzet()
    : "Şu an antrenmanda değil.";

  const phase = getPhase();
  const stalled = getPlateau().stalled;
  if (hafifMi) {
    return [
      `PROFİL: ${profileDisplayName()}, hafif hareket ve genel iyilik hali. Performans, kilo ve haftalık hedef yok.`,
      `KISITLAR: Yüzme yok (yapmıyor). Kısa yürüyüş, pilates/yoga, esneme, postür, gevşeme ve diyafram nefesi. Ağır yük ve yüksek tempo önerme.`,
      hareketBaglami(),
      latestWeight ? `SON KİLO: ${latestWeight} kg.` : "",
      `BUGÜN BESLENME: ${Math.round(nutTotals.kcal)}/${targets.kcal} kcal, Protein ${Math.round(nutTotals.protein)}/${targets.protein}g, Su ${nutTotals.waterMl}/${targets.waterMl} ml.`,
      sleep?.avgHours ? `UYKU (7 gün ort): ${sleep.avgHours.toFixed(1)} saat.` : "",
      `SON HAREKET KAYITLARI:\n${recentWorkouts}`
    ].filter(Boolean).join("\n");
  }

  return [
    ...(isTum() ? [
      `PROFİL: ${profileDisplayName()} — tüm vücut kuvvet programı, makine ağırlıklı, bacak ve kalça dahil. Günler esnek, A, B, C sırayla gelir.`,
      `KESİN KISITLAR: ${ustAcik() ? "" : "Üst vücut hareketleri şimdilik KAPALI, önerme. "}${korumaSozu()} Atıştırma ve kalan kilo konusunu açma.`,
      adimDurumu().hedef ? `ADIM: son 7 gün ortalaması ${adimDurumu().ort}, hedef ${adimDurumu().hedef}.` : ""
    ] : [
    `PROFİL: Alperen — üst vücut hipertrofi, bacak pilatesle. Program sabit değil, her gün kurulur.`,
    `KESİN KISITLAR: Chest-Supported Row İSTEMİYOR. Beli açıkta bırakan (Bent-Over / serbest Barbell) Row İSTEMİYOR. ${Number(state.spor.targets?.Voleybol) > 0 ? "" : "Voleybol şu an hedefte yok."}`
    ]),
    programOzeti(),
    phase ? `DÖNEM: ${PHASES[phase.kind].label}, ${phase.week}. hafta (spora dönüş/dönem başlangıcı ${phase.start}). ${donemTip(phase.kind)}` : "",
    stalled.length ? `İLERLEMEYEN HAREKETLER: ${stalled.join(", ")}.` : "",
    `SON 7 GÜN SET: ${getMuscleMap().map(m => `${m.muscle} ${m.sets} (hedef ${m.min}-${m.max})`).join(", ")}.`,
    activeTxt,
    `BU HAFTA: Gym ${ws.gymDone || 0}/${ws.gymGoal || 3}${isTum() ? "" : `, Pilates ${ws.counts?.Pilates || 0}/${ws.targets?.Pilates || 0}`}.`,
    latestWeight ? `SON VÜCUT: ${latestWeight} kg${latestBody?.fatPct ? `, Yağ %${latestBody.fatPct}` : ""}${latestBody?.effLbm ? `, Yağsız Kütle ${latestBody.effLbm} kg` : ""}.` : "",
    `BUGÜN BESLENME: ${Math.round(nutTotals.kcal)}/${targets.kcal} kcal, Protein ${Math.round(nutTotals.protein)}/${targets.protein}g, Karb ${Math.round(nutTotals.carbs)}g, Yağ ${Math.round(nutTotals.fat)}g, Su ${nutTotals.waterMl}/${targets.waterMl} ml.`,
    sleep?.avgHours ? `UYKU (7 gün ort): ${sleep.avgHours.toFixed(1)} saat.` : "",
    `SON ANTRENMANLAR:\n${recentWorkouts}`
  ].filter(Boolean).join("\n");
}

function getCoachQuicks(hafifMi) {
  return hafifMi ? [
    { label: "💆‍♀️ Bel ve sırt", q: "Bel ve sırtımdaki gerginliği azaltmak için hangi hafif hareketleri nasıl yapayım?" },
    { label: "🦵 Bacaklar", q: "Yorgun bacakları rahatlatan birkaç kolay hareket gösterir misin?" },
    { label: "🫁 Nefes", q: "Sakinleşmek için diyafram nefesini adım adım nasıl yapayım?" },
    { label: "🛏️ Uyku", q: "Akşam gevşemek ve daha rahat uyumak için kısa bir rutin önerir misin?" },
    { label: "🚶‍♀️ Kısa yürüyüş", q: "Bugün kendimi yormadan ne kadar, nasıl yürüyeyim?" }
  ] : [
    { label: "📋 Bugün ne yapayım?", q: "Son antrenmanlarıma, uykuma ve kas yorgunluğuma göre bugün ne yapmalıyım? Dinlenmeli miyim?" },
    { label: "📊 Haftamı değerlendir", q: "Bu haftaki antrenman, set, protein ve uyku verime bak: en iyi giden şey ne, düzeltmem gereken tek şey ne?" },
    { label: "⏱️ 40 dk'ya sıkıştır", q: "Bugün salonda sadece 40 dakikam var. Sıradaki antrenmanı verim kaybetmeden nasıl kısaltayım?" },
    { label: "📈 Kilo artış & plato", q: "Son antrenman geçmişime bak: hangi hareketlerde kilo artırmalıyım, nerede takılıyorum?" },
    { label: "🔄 Makine dolu alternatif", q: `Sıradaki antrenmandaki makineler doluysa belimi zorlamadan${isTum() ? "" : " ve chest-supported olmadan"} en iyi alternatifler neler?` },
    { label: "🍗 Toparlanma & makro", q: "Bugünkü kalori, protein, uyku ve haftalık hacmime göre toparlanma tavsiyen nedir?" }
  ];
}

export function renderSporCoachTabHtml(hafifMi) {
  const chat = ensureCoachChatArray();
  const quicks = getCoachQuicks(hafifMi);

  const msgsHtml = chat.length ? chat.map(m => {
    const isUser = m.role === "user";
    const timeStr = m.ts ? new Date(m.ts).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "";
    return `
      <div style="display:flex;justify-content:${isUser ? "flex-end" : "flex-start"};margin-bottom:10px;">
        <div style="max-width:88%;padding:10px 12px;border-radius:14px;${isUser
          ? "background:linear-gradient(135deg,#6366f1,#8b5cf6);color:#fff;border-bottom-right-radius:4px;"
          : "background:rgba(30,41,59,0.85);border:1px solid rgba(148,163,184,0.2);color:#f1f5f9;border-bottom-left-radius:4px;"}">
          ${!isUser ? `<div style="font-size:10.5px;font-weight:700;color:#fbbf24;margin-bottom:4px;">${hafifMi ? "🩺 Fzt. Dre" : "🏆 Koç Jr • BB & Hipertrofi Hocası"}</div>` : ""}
          <div style="font-size:13px;line-height:1.5;">${formatCoachHtml(m.text)}</div>
          ${timeStr ? `<div style="font-size:10px;opacity:0.6;text-align:right;margin-top:4px;">${timeStr}</div>` : ""}
        </div>
      </div>`;
  }).join("") : `
    <div style="text-align:center;padding:18px 10px;">
      <div style="font-size:28px;margin-bottom:6px;">${hafifMi ? "🩺" : "🏆"}</div>
      <div style="font-weight:700;font-size:14.5px;margin-bottom:4px;">${hafifMi ? "Fzt. Dre Hazır" : "Koç Jr Hazır"}</div>
      <div class="muted" style="font-size:12px;line-height:1.45;">
        ${hafifMi
          ? "Bel ve sırt gerginliği, gevşeme, nefes ya da kısa bir yürüyüş için istediğin an sor."
          : "Antrenman geçmişini, kaldırdığın kiloları, beslenmeni ve uykunu canlı okur. Salonda anlık hareket değişimi, plato çözümü veya program revizyonu için istediğin an yaz."}
      </div>
    </div>`;

  return `
    <div class="card" style="background:linear-gradient(135deg,rgba(99,102,241,0.14),rgba(245,158,11,0.08));border-color:rgba(129,140,248,0.3);">
      <div class="row">
        <div>
          <div class="badge amber">${hafifMi ? "🩺 Fzt. Dre" : "🏆 Koç Jr • Ödüllü BB Hocası"}</div>
          <div class="muted" style="font-size:11.5px;margin-top:4px;">Antrenman, beslenme, uyku ve vücut verilerinle canlı konuşur</div>
        </div>
        ${chat.length ? `<button class="btn btn-xs btn-ghost" onclick="clearSporCoachChat()">🗑️ Temizle</button>` : ""}
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;">
        ${quicks.map((item, idx) => `<button class="btn btn-xs btn-ghost" style="border:1px solid rgba(148,163,184,0.22);" ${sporCoachBusy ? "disabled" : ""} onclick="askSporCoachQuick(${idx})">${escapeHtml(item.label)}</button>`).join("")}
      </div>
    </div>

    <div class="card" id="sporCoachMessages" style="max-height:52vh;overflow-y:auto;padding:12px;">
      ${msgsHtml}
      ${sporCoachBusy ? `<div style="padding:10px 12px;border-radius:12px;background:rgba(139,92,246,0.14);border:1px solid rgba(139,92,246,0.3);font-size:12.5px;color:#ddd6fe;"><span id="sporCoachStream">${sporCoachDraft ? formatCoachHtml(sporCoachDraft) : `⏳ ${hafifMi ? "Fzt. Dre" : "Koç Jr"} verilerini inceliyor...`}</span></div>` : ""}
    </div>

    <div class="card" style="padding:10px;">
      <div class="row" style="gap:8px;align-items:center;">
        <input id="sporCoachInput" placeholder="${hafifMi ? "Fzt. Dre'ye sor: bel ağrısı, esneme, nefes..." : isTum() ? "Koç Jr'a sor: örn. Leg press'te kaç kg?" : "Koç Jr'a sor: örn. Incline 32.5 kg takıldı..."}" style="flex:1;margin:0;" ${sporCoachBusy ? "disabled" : ""} onkeydown="if(event.key==='Enter')sendSporCoachMessage()" />
        <button class="btn btn-sm btn-purple" ${sporCoachBusy ? "disabled" : ""} onclick="sendSporCoachMessage()">${sporCoachBusy ? "..." : "Sor"}</button>
      </div>
    </div>
  `;
}

export function askSporCoachQuick(idx) {
  const q = getCoachQuicks(hafifDuzen())[idx]?.q;
  if (q) sendSporCoachMessage(q);
}

export function clearSporCoachChat() {
  if (!confirm("Hoca sohbet geçmişini temizlemek istiyor musun?")) return;
  state.spor.coachChat = [];
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
  showToast("Sohbet geçmişi temizlendi");
}

export async function sendSporCoachMessage(prefillText) {
  if (sporCoachBusy) return;
  const inp = document.getElementById("sporCoachInput");
  const text = String(prefillText !== undefined ? prefillText : (inp ? inp.value : "")).trim();
  if (!text) return;
  if (inp && prefillText === undefined) inp.value = "";

  const hafifMi = hafifDuzen();
  const chat = ensureCoachChatArray();
  const question = { id: Date.now(), role: "user", text, ts: Date.now() };
  const recentTurns = chat.slice(-6).map(m => `${m.role === "user" ? "KULLANICI" : "HOCA"}: ${m.text}`).join("\n");
  chat.push(question);
  sporCoachBusy = true;
  sporCoachDraft = "";
  saveLocal();
  pushPersonalToCloud();
  renderSpor();
  kocCevapYaz(`<div class="muted">${escapeHtml(text)}</div>⏳ Bakıyorum...`);
  const scrollChat = () => {
    const sc = document.getElementById("sporCoachMessages");
    if (sc) sc.scrollTop = sc.scrollHeight;
  };
  setTimeout(scrollChat, 30);
  // Beklerken buluttan gelen kayıt listeyi yenilemiş olabilir; soru kaybolmasın.
  const addReply = (replyText) => {
    const list = ensureCoachChatArray();
    if (!list.some(m => m.id === question.id)) list.push(question);
    list.push({ id: Date.now() + 1, role: "coach", text: replyText, ts: Date.now() });
    if (list.length > 30) state.spor.coachChat = list.slice(-30);
    kocCevapYaz(`<div class="muted">${escapeHtml(text)}</div>${formatCoachHtml(replyText)}`);
  };
  const live = !hafifMi && isKocActive();

  try {
    const ctx = buildSporCoachContext(hafifMi);
    const systemRole = hafifMi
      ? `Sen Fzt. Dre, sakin ve güven veren bir fizyoterapistsin. ${profileDisplayName()} ile sıcak, kısa ve adım adım uygulanabilir Türkçe konuş. Hafif hareket, esneme, postür, nefes ve gevşeme öner; hedef, tempo ve kilo baskısı kurma, dinlenmeyi de iyi bir seçenek say. Yüzme, ağır yük, mekik ve nefes tutma önerme. Ağrı, baş dönmesi, nefes darlığı ya da kendini kötü hissettiren herhangi bir belirti yazılırsa hareketi bırakmasını ve doktorunu aramasını kısaca söyle.`
      : `Sen Koç Jr, bilim tabanlı ve salon pratiği güçlü bir hipertrofi hocasısın. ${profileDisplayName()} ile samimi, doğrudan ve net Türkçe konuş.
KURALLAR:
- İlk cümle karardır: ne yapacağını kg, set, tekrar veya dakika olarak söyle. Sonra tek cümlelik neden. Giriş, övgü ve soru tekrarı yok.
- Yalnızca verideki rakamları kullan. Veride yoksa "kaydın yok" de, uydurma.
- Uygulama kg'ı çift ilerleme ile önerir: tüm setler üst sınıra ulaşınca bir adım artar, alt sınırın altında kalınca bir adım düşer. Buna uy, farklı diyeceksen nedenini söyle.
- Zorluk ölçüsü: dönüş döneminde ${isTum() ? "ilk iki hafta 3-4, sonra 2" : "2-3"}, diğer dönemlerde 1-2, hafif haftada 3-4 tekrar cepte kalır. Tükenişe her sette gidilmez.
- Plato: 3 kayıttır ilerleme yoksa önce uyku ve proteine bak, sonra varyasyon veya tekrar aralığı değiştir, gerekirse hafif hafta öner.
- Kas başına haftalık set hedefleri verilerde yazıyor; eksik kası öne al, fazlaysa set ekleme.
${isTum() ? `- Tüm vücut programı uyguluyor: bacak ve kalça her antrenmanda var.${ustAcik() ? "" : " Üst vücut hareketleri şimdilik kapalı, önerme."}
- ${korumaSozu()}
- Cesaret verici konuş. Kaçan günü, kalan kiloyu ve toplam hedefi açma; kilo artışını sorun gibi gösterme.` : `- Bacak gününü bilerek yapmıyor (pilates yapıyor), önerme. Aynı bölgeyi çalıştıran iki ana hareketi arka arkaya koyma.
- ASLA Chest-Supported Row veya beli açıkta bırakan Bent-Over / serbest barbell Row önerme.`}
- Keskin ağrı, uyuşma, göğüs ağrısı veya baş dönmesinde seti bıraktır ve doktora yönlendir; teşhis koyma.`;

    const length = hafifMi
      ? "HOCA OLARAK YANITLA (en fazla 180 kelime, net maddeler veya kısa paragraflar, bold için ** kullanabilirsin):"
      : (live ? "Şu an iki set arasında, telefona bakıp dönecek. EN FAZLA 40 KELİME, 2-3 kısa cümle. Kararı ** ile kalın yaz:"
        : "HOCA OLARAK YANITLA (en fazla 110 kelime, en çok 4 kısa madde, kararı ** ile kalın yaz):");
    const prompt = `${systemRole}\n\n--- CANLI KULLANICI VERİLERİ ---\n${ctx}\n\n${recentTurns ? `--- ÖNCEKİ SOHBET ---\n${recentTurns}\n\n` : ""}--- SORU ---\n${text}\n\n${length}`;
    // Salonda en hızlı model, dışarıda daha bilgili model.
    const reply = await callGemini(prompt, false, {
      preferLite: live, fast: true, quick: true, maxOutputTokens: live ? 400 : 1200, temperature: 0.5,
      onText: (partial) => {
        sporCoachDraft = partial;
        const el = document.getElementById("sporCoachStream");
        if (el) { el.innerHTML = formatCoachHtml(partial); scrollChat(); }
        kocCevapYaz(`<div class="muted">${escapeHtml(text)}</div>${formatCoachHtml(partial)}`);
      }
    });
    addReply(String(reply || "Yanıt alınamadı.").trim());
  } catch (err) {
    const msg = (err && err.message) ? err.message : "Bağlantı hatası";
    addReply(msg === "NO_KEY"
      ? "⚠️ Serbest sorular için Ayarlar'a Gemini API anahtarını girmen gerekiyor."
      : `⚠️ Şu an yanıt veremedim: ${msg}${live ? " Üstteki hızlı düğmeler internetsiz de çalışır." : ""}`);
    showToast("Hoca yanıt veremedi: " + msg);
  } finally {
    sporCoachBusy = false;
    sporCoachDraft = "";
    saveLocal();
    pushPersonalToCloud();
    renderSpor();
    setTimeout(scrollChat, 30);
  }
}
