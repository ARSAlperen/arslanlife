import { state, saveLocal, todayISO, escapeHtml, profileDisplayName } from "./state.js?v=8.12.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.12.0";
import { pushPersonalToCloud, pushSharedToCloud } from "./firebase.js?v=8.12.0";
import { showToast } from "./ui.js?v=8.12.0";
import { getDayNutrition, calcProfileNutritionPlan, getPregnancyInfo, addWater, adjustMealQty } from "./beslenme.js?v=8.12.0";
import { getWeeklyStats, getWeeklySleepStats } from "./spor.js?v=8.12.0";
import { loadSmartHomeData, sendSmartHomeCommand } from "./ev.js?v=8.12.0";
import { detectAisle } from "./liste.js?v=8.12.0";

let jarvisBusy = false;
let jarvisDraft = "";
let jarvisImgB64 = null;
let jarvisImgMime = "image/jpeg";
let jarvisVoiceActive = false;
let jarvisRecognition = null;
let jarvisAutoSpeak = false;
let jarvisShowMemory = false;
let cachedFeedHeadlines = [];
let onOpenModuleCb = () => {};
let onMutateCb = () => {};

export function registerJarvisHooks({ onOpenModule, onMutate } = {}) {
  if (onOpenModule) onOpenModuleCb = onOpenModule;
  if (onMutate) onMutateCb = onMutate;
}

export function ensureJarvisState() {
  if (!state.jarvis || typeof state.jarvis !== "object") {
    state.jarvis = { memory: "", messages: [], autoSpeak: false };
  }
  const j = state.jarvis;
  if (!Array.isArray(j.messages)) j.messages = [];
  if (typeof j.memory !== "string") j.memory = "";
  jarvisAutoSpeak = !!j.autoSpeak;
  return j;
}

async function fetchFeedHeadlinesSilent() {
  if (cachedFeedHeadlines.length) return cachedFeedHeadlines;
  try {
    const r = await fetch("https://api.github.com/repos/arsalperen/arslanlife/contents/data/feed.json?ref=main", {
      headers: { Accept: "application/vnd.github.raw+json" },
      cache: "no-store"
    });
    if (r.ok) {
      const d = await r.json();
      if (Array.isArray(d?.cards)) {
        cachedFeedHeadlines = d.cards.slice(0, 8).map(c => `[${c.category}] ${c.title}: ${c.summary}`);
      }
    }
  } catch {}
  return cachedFeedHeadlines;
}

async function buildJarvisContext() {
  const j = ensureJarvisState();
  const today = todayISO();
  const nowStr = new Date().toLocaleString("tr-TR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  const profileName = profileDisplayName();
  const isZeynep = (state.config?.profile || "alperen") === "zeynep";

  // Beslenme & Makro
  const { day } = getDayNutrition(today);
  const plan = calcProfileNutritionPlan();
  const preg = getPregnancyInfo();
  const meals = Array.isArray(day.meals) ? day.meals : [];
  const eatenKcal = meals.reduce((s, m) => s + (Number(m.kcal) || 0), 0);
  const eatenP = meals.reduce((s, m) => s + (Number(m.protein) || 0), 0);
  const eatenC = meals.reduce((s, m) => s + (Number(m.carbs) || 0), 0);
  const eatenF = meals.reduce((s, m) => s + (Number(m.fat) || 0), 0);
  const waterMl = Number(day.waterMl) || 0;
  const mealsTxt = meals.length
    ? meals.map(m => `${m.name}${m.qty && m.unit ? ` (${m.qty} ${m.unit})` : ""}: ${m.kcal} kcal, ${m.protein}g P`).join(" | ")
    : "Henüz öğün yok";

  // Vücut & Spor
  const bodyLogs = Array.isArray(state.spor?.bodyLogs) ? state.spor.bodyLogs : [];
  const latestBody = bodyLogs.length ? bodyLogs[bodyLogs.length - 1] : null;
  const wkStats = getWeeklyStats ? getWeeklyStats() : null;
  const sleepStats = getWeeklySleepStats ? getWeeklySleepStats() : null;

  // Alışveriş & Görev (ISO tarih anahtarlı)
  const shopPending = [];
  Object.entries(state.shared?.alisveris || {}).forEach(([, arr]) => {
    (arr || []).filter(x => x && !x.deleted && !x.done).forEach(x => shopPending.push(`${x.text}${x.aisle ? ` (${x.aisle})` : ""}`));
  });
  const taskPending = [];
  Object.entries(state.shared?.gorev || {}).forEach(([dKey, arr]) => {
    (arr || []).filter(x => x && !x.deleted && !x.done).forEach(x => taskPending.push(`${x.text}${x.assignee ? ` [${x.assignee}]` : ""} (${dKey})`));
  });

  // Yaklaşan Etkinlikler (10 gün)
  const upcomingEvents = (state.shared?.events || [])
    .filter(e => e.date && e.date >= today)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .slice(0, 5)
    .map(e => `${e.date} ${e.time || ""} ${e.title}${e.venue ? ` @${e.venue}` : ""}`);

  // Akıllı Ev (Canlı Önbellek)
  let shSummary = "Veri henüz yüklenmedi";
  try {
    const sh = await loadSmartHomeData(false);
    if (sh && sh.devices) {
      const parts = [];
      const nk = sh.devices.neakasa;
      if (nk) parts.push(`Neakasa M1: kum %${nk.sand_percent ?? "?"}, atık kutusu ${nk.bucket_full ? "DOLU" : "normal"}${nk.cats?.[0] ? `, ${nk.cats[0].name} ${nk.cats[0].weight}kg` : ""}`);
      const pz = sh.devices.petzero;
      if (pz) parts.push(`PetZero Mama: hazne ${pz.food_status_label || pz.food_storage_status || "?"}`);
      const pk = sh.devices.petkit;
      if (pk) parts.push(`PetKit Su: pil %${pk.battery_percent ?? "?"}, filtre %${pk.filter_percent ?? "?"}, su ${pk.lack_warning ? "AZ" : "normal"}`);
      const rr = sh.devices.roborock;
      if (rr) parts.push(`Roborock: ${rr.state_label || rr.state || "?"}, pil %${rr.battery ?? "?"}`);
      const xm = sh.devices.xiaomi;
      if (xm) parts.push(`Xiaomi Hava: ${xm.online ? "çevrimiçi" : "çevrimdışı"}${xm.pm25 != null ? `, PM2.5=${xm.pm25}` : ""}`);
      if (parts.length) shSummary = parts.join(" | ");
    }
  } catch {}

  // Usta Bob projeleri
  const bobProjects = (state.shared?.ustaBob?.projects || [])
    .map(p => `${p.title}: ${p.memory || `${(p.messages || []).length} mesaj`}`)
    .slice(0, 3);

  // Akış gündem başlıkları
  const headlines = await fetchFeedHeadlinesSilent();

  return `TARİH/SAAT: ${nowStr} (${today})
AKTİF KULLANICI: ${profileName} (${isZeynep ? `Gebelik ${preg.weeks}. hafta / ${preg.trimester}. trimester` : "Spor & Yağ Yakımı hedefi"})
VÜCUT: ${latestBody ? `${latestBody.kg} kg, %${latestBody.fatPct ?? "?"} yağ, LBM ${latestBody.lbmKg ?? "?"} kg (${latestBody.date})` : "Kayıt yok"}
BESLENME BUGÜN: ${eatenKcal}/${plan.kcal} kcal (Kalan: ${Math.max(0, plan.kcal - eatenKcal)} kcal) | Protein: ${eatenP}/${plan.protein}g | Karb: ${eatenC}/${plan.carbs}g | Yağ: ${eatenF}/${plan.fat}g | Su: ${(waterMl / 1000).toFixed(2)}/${(plan.waterMl / 1000).toFixed(1)} L
BUGÜNÜN ÖĞÜNLERİ: ${mealsTxt}
SPOR & UYKU: Haftalık antrenman ${wkStats?.count ?? "?"} | Uyku ort. ${sleepStats?.avgHours ? sleepStats.avgHours + " sa" : "?"}
ALIŞVERİŞ LİSTESİ (Bekleyen ${shopPending.length}): ${shopPending.slice(0, 12).join(", ") || "Boş"}
GÖREVLER (Bekleyen ${taskPending.length}): ${taskPending.slice(0, 10).join(", ") || "Boş"}
YAKLAŞAN ETKİNLİKLER: ${upcomingEvents.join(" | ") || "Yok"}
AKILLI EV & KEDİLER: ${shSummary}
USTA BOB TADİLAT: ${bobProjects.join(" | ") || "Aktif iş yok"}
GÜNCEL AKIŞ BAŞLIKLARI: ${headlines.slice(0, 5).join(" || ") || "Yok"}
JARVİS KALICI HAFIZASI: ${j.memory || "(Henüz not yok)"}`;
}

function executeJarvisActions(actions) {
  if (!Array.isArray(actions) || !actions.length) return { receipts: [], pendingCmds: [] };
  const receipts = [];
  const pendingCmds = [];
  const today = todayISO();

  for (const act of actions) {
    if (!act || !act.type) continue;
    try {
      if (act.type === "add_shopping" && Array.isArray(act.items) && act.items.length) {
        if (!state.shared.alisveris || typeof state.shared.alisveris !== "object") state.shared.alisveris = {};
        if (!Array.isArray(state.shared.alisveris[today])) state.shared.alisveris[today] = [];
        const addedNames = [];
        for (const it of act.items) {
          const text = String(typeof it === "string" ? it : (it.text || "")).trim();
          if (!text) continue;
          const aisle = (typeof it === "object" && it.aisle) ? String(it.aisle) : (detectAisle ? detectAisle(text) : "Diğer");
          const nowTs = Date.now() + Math.floor(Math.random() * 10000);
          state.shared.alisveris[today].push({
            id: nowTs,
            updatedAt: nowTs,
            text,
            aisle,
            done: false,
            addedBy: profileDisplayName()
          });
          addedNames.push(text);
        }
        if (addedNames.length) {
          saveLocal();
          pushSharedToCloud();
          onMutateCb();
          receipts.push(`🛒 Alışveriş Listesi'ne eklendi: ${addedNames.join(", ")}`);
        }
      } else if (act.type === "add_task" && act.text) {
        const text = String(act.text).trim();
        const assignee = ["Alperen", "Zeynep", "İkimiz"].includes(String(act.assignee || "").trim())
          ? String(act.assignee).trim()
          : "İkimiz";
        if (!state.shared.gorev || typeof state.shared.gorev !== "object") state.shared.gorev = {};
        if (!Array.isArray(state.shared.gorev[today])) state.shared.gorev[today] = [];
        const nowTs = Date.now() + Math.floor(Math.random() * 10000);
        state.shared.gorev[today].push({
          id: nowTs,
          updatedAt: nowTs,
          text,
          assignee,
          done: false,
          addedBy: profileDisplayName()
        });
        saveLocal();
        pushSharedToCloud();
        onMutateCb();
        receipts.push(`✅ Görev eklendi (${assignee}): ${text}`);
      } else if (act.type === "add_water" && Number(act.ml)) {
        const ml = Math.round(Number(act.ml));
        if (ml !== 0) {
          addWater(ml);
          onMutateCb();
          receipts.push(`💧 ${ml > 0 ? "+" : ""}${ml} ml su kaydedildi`);
        }
      } else if (act.type === "log_meal" && act.name) {
        const { day } = getDayNutrition(today);
        const kcal = Math.max(0, Math.round(Number(act.kcal) || 0));
        const protein = Math.max(0, Math.round(Number(act.protein) || 0));
        const carbs = Math.max(0, Math.round(Number(act.carbs) || 0));
        const fat = Math.max(0, Math.round(Number(act.fat) || 0));
        const qty = Number(act.qty) > 0 ? Math.round(Number(act.qty) * 10) / 10 : null;
        const unit = act.unit ? String(act.unit).trim().toLowerCase() : null;
        const mealObj = {
          id: Date.now() + Math.floor(Math.random() * 1000),
          name: String(act.name).trim(),
          kcal, protein, carbs, fat,
          note: String(act.note || (qty && unit ? `${qty} ${unit} • Jarvis` : "Jarvis kaydı")),
          time: new Date().toTimeString().slice(0, 5),
          source: "jarvis",
          ...(qty && unit ? { qty, unit, unitBase: { kcal: kcal / qty, protein: protein / qty, carbs: carbs / qty, fat: fat / qty } } : {})
        };
        day.meals.unshift(mealObj);
        saveLocal();
        pushPersonalToCloud();
        onMutateCb();
        receipts.push(`🍽️ Öğün eklendi: ${mealObj.name} (${kcal} kcal • ${protein}g P)`);
      } else if (act.type === "adjust_meal_qty" && act.mealName && Number(act.delta)) {
        const { day } = getDayNutrition(today);
        const q = String(act.mealName).toLowerCase().trim();
        const found = (day.meals || []).find(m => String(m.name || "").toLowerCase().includes(q));
        if (found) {
          adjustMealQty(found.id, Number(act.delta));
          receipts.push(`🔢 ${found.name} adedi güncellendi (${Number(act.delta) > 0 ? "+" : ""}${act.delta})`);
        }
      } else if (act.type === "add_event" && act.title && act.date) {
        if (!Array.isArray(state.shared.events)) state.shared.events = [];
        state.shared.events.push({
          id: Date.now() + Math.floor(Math.random() * 10000),
          title: String(act.title).trim(),
          date: String(act.date).trim(),
          time: String(act.time || "10:00").trim(),
          cat: String(act.cat || "Genel").trim(),
          venue: String(act.venue || "").trim(),
          note: String(act.note || "Jarvis ile eklendi").trim()
        });
        saveLocal();
        pushSharedToCloud();
        onMutateCb();
        receipts.push(`📅 Etkinlik eklendi: ${act.title} (${act.date} ${act.time || ""})`);
      } else if (act.type === "open_module" && act.moduleId) {
        const mod = String(act.moduleId).trim();
        setTimeout(() => onOpenModuleCb(mod), 350);
        receipts.push(`🧭 ${mod} modülü açılıyor`);
      } else if (act.type === "smarthome_command" && act.device && act.action) {
        pendingCmds.push({
          id: "sh_" + Date.now() + "_" + Math.floor(Math.random() * 999),
          device: String(act.device).trim(),
          action: String(act.action).trim(),
          label: String(act.label || `${act.device} • ${act.action}`).trim(),
          executed: false
        });
      }
    } catch (e) {
      console.warn("Jarvis action error:", act, e);
    }
  }
  return { receipts, pendingCmds };
}

export async function confirmJarvisSmartHomeCmd(msgIndex, cmdId) {
  const j = ensureJarvisState();
  const msg = (j.messages || [])[msgIndex];
  const cmd = (msg?.pendingCmds || []).find(c => c.id === cmdId);
  if (!cmd || cmd.executed) return;
  cmd.executed = true;
  saveLocal();
  renderJarvis();
  await sendSmartHomeCommand(cmd.device, cmd.action, cmd.label);
}

export function setJarvisDraft(val) {
  jarvisDraft = String(val || "");
}

export function toggleJarvisMemory() {
  jarvisShowMemory = !jarvisShowMemory;
  renderJarvis();
}

export function toggleJarvisAutoSpeak() {
  const j = ensureJarvisState();
  j.autoSpeak = !j.autoSpeak;
  jarvisAutoSpeak = j.autoSpeak;
  saveLocal();
  pushPersonalToCloud();
  showToast(jarvisAutoSpeak ? "🔊 Jarvis artık yanıtlarını sesli okuyacak." : "🔇 Otomatik sesli okuma kapatıldı.");
  renderJarvis();
}

export function clearJarvisPhoto() {
  jarvisImgB64 = null;
  renderJarvis();
}

export function handleJarvisPhotoSelect(event) {
  const file = event?.target?.files?.[0];
  if (event?.target) event.target.value = "";
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1024;
      let w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) { h = Math.round(h * maxDim / w); w = maxDim; }
        else { w = Math.round(w * maxDim / h); h = maxDim; }
      }
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      jarvisImgB64 = c.toDataURL("image/jpeg", 0.82).split(",")[1];
      jarvisImgMime = "image/jpeg";
      showToast("📸 Fotoğraf eklendi.");
      renderJarvis();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

export function toggleJarvisVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    showToast("Tarayıcı ses tanımayı desteklemiyor — klavyedeki mikrofonu kullanabilirsin.", { type: "info" });
    return;
  }
  if (jarvisVoiceActive && jarvisRecognition) {
    try { jarvisRecognition.stop(); } catch {}
    jarvisVoiceActive = false;
    renderJarvis();
    return;
  }
  try {
    const rec = new SR();
    rec.lang = "tr-TR";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    jarvisRecognition = rec;
    jarvisVoiceActive = true;
    renderJarvis();
    rec.onresult = (ev) => {
      const spoken = ev?.results?.[0]?.[0]?.transcript || "";
      if (spoken.trim()) {
        jarvisDraft = spoken.trim();
        const inp = document.getElementById("jarvisInput");
        if (inp) inp.value = jarvisDraft;
        jarvisVoiceActive = false;
        sendJarvisMessage();
      }
    };
    rec.onerror = () => { jarvisVoiceActive = false; renderJarvis(); };
    rec.onend = () => { jarvisVoiceActive = false; renderJarvis(); };
    rec.start();
  } catch {
    jarvisVoiceActive = false;
    showToast("Mikrofon başlatılamadı.");
    renderJarvis();
  }
}

export function speakJarvisText(text) {
  if (!text || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text).replace(/[*#_`•🤖📋🏠🍽️📰⚠️✅🛒]/g, ""));
    u.lang = "tr-TR";
    u.rate = 1.05;
    window.speechSynthesis.speak(u);
  } catch {}
}

export function speakJarvisMessage(idx) {
  const j = ensureJarvisState();
  const m = (j.messages || [])[idx];
  if (m?.text) {
    speakJarvisText(m.text);
    showToast("🔊 Jarvis konuşuyor...");
  }
}

export function clearJarvisChat() {
  if (!confirm("Jarvis sohbet geçmişi temizlensin mi? (Kalıcı hafıza korunur)")) return;
  const j = ensureJarvisState();
  j.messages = [];
  saveLocal();
  pushPersonalToCloud();
  renderJarvis();
}

export function askJarvisQuick(text) {
  jarvisDraft = text;
  const inp = document.getElementById("jarvisInput");
  if (inp) inp.value = text;
  sendJarvisMessage();
}

export async function sendJarvisMessage() {
  if (jarvisBusy) return;
  const inp = document.getElementById("jarvisInput");
  const text = (inp ? inp.value : jarvisDraft || "").trim();
  const imgB64 = jarvisImgB64;
  const imgMime = jarvisImgMime;
  if (!text && !imgB64) {
    showToast("Jarvis'e bir şey yaz veya konuş.");
    return;
  }
  if (!state.config.geminiKey) {
    showToast("Jarvis için Ayarlar'dan Gemini API anahtarı ekle.", { type: "error" });
    return;
  }

  const j = ensureJarvisState();
  j.messages.push({
    role: "user",
    text: text || "📸 Fotoğraf gönderdim",
    hasImage: !!imgB64,
    ts: Date.now()
  });
  if (j.messages.length > 50) j.messages = j.messages.slice(-50);

  jarvisDraft = "";
  if (inp) inp.value = "";
  jarvisImgB64 = null;
  jarvisBusy = true;
  saveLocal();
  renderJarvis();

  try {
    const ctx = await buildJarvisContext();
    const recent = j.messages.slice(-10, -1).map(m => `${m.role === "user" ? profileDisplayName() : "Jarvis"}: ${m.text}`).join("\n");

    const prompt = `Sen JARVIS — ArslanLife uygulamasının zeki, hafif esprili, kibar ama lafı uzatmayan kişisel yapay zeka sağ kolusun (Iron Man'deki Jarvis'in doğal Türkçe hali; samimi, keskin zekalı, abartısız ince esprili).

CANLI UYGULAMA VERİLERİ:
${ctx}

SON KONUŞMA:
${recent || "(Yeni oturum)"}

KULLANICININ MESAJI (${profileDisplayName()}): ${text || "Fotoğrafı yorumla ve gerekiyorsa aksiyon al."}

YAPABİLECEĞİN GERÇEK AKSİYONLAR ("actions" dizisine SADECE kullanıcı açıkça istediğinde ekle, sadece soru/özet istiyorsa [] bırak):
1. {"type":"add_shopping","items":[{"text":"Süt","aisle":"Süt & Kahvaltılık"}]}
2. {"type":"add_task","text":"Kargo ver","cat":"Ev & Genel"}
3. {"type":"add_water","ml":500}
4. {"type":"log_meal","name":"Haşlanmış Yumurta","kcal":155,"protein":13,"carbs":1,"fat":11,"qty":2,"unit":"adet","note":"2 adet × ~78 kcal"}
5. {"type":"adjust_meal_qty","mealName":"Havuç Topu","delta":1}
6. {"type":"add_event","title":"Doktor Kontrolü","date":"YYYY-MM-DD","time":"10:00","cat":"Sağlık","venue":""}
7. {"type":"open_module","moduleId":"akis|spor|beslenme|vucut|ev|akilliev|liste|gebelik|hava|etkinlik"}
8. {"type":"smarthome_command","device":"roborock|xiaomi|petzero|neakasa","action":"start|pause|dock|power_toggle|mode_auto|mode_sleep|feed_1|feed_2|clean","label":"Roborock • Temizliği Başlat"}

KURALLAR:
- Verilerdeki gerçek sayıları kullan, asla uydurma.
- Kısa, net, okunması keyifli ve hafif esprili yanıt ver (özet isterse madde madde).
- "memoryUpdate" alanına kullanıcı hakkında uzun vadede hatırlaman gereken yeni bir tercih/not varsa eski hafızayla birleştirip 1-2 cümlede yaz (yoksa eski hafızayı aynen bırak).

SADECE şu JSON formatında yanıt ver:
{
  "reply": "Jarvis'in Türkçe yanıtı (satır sonları \\n ile)",
  "actions": [],
  "memoryUpdate": ""
}`;

    const parts = [{ text: prompt }];
    if (imgB64) parts.push({ inlineData: { mimeType: imgMime, data: imgB64 } });

    const raw = await callGemini(parts, true, { fast: true, maxOutputTokens: 1000 });
    const parsed = extractJsonObject(raw);
    const replyText = String(parsed?.reply || raw || "").trim();
    const { receipts, pendingCmds } = executeJarvisActions(parsed?.actions || []);
    if (parsed?.memoryUpdate && String(parsed.memoryUpdate).trim()) {
      j.memory = String(parsed.memoryUpdate).trim().slice(0, 600);
    }

    j.messages.push({
      role: "assistant",
      text: replyText,
      receipts,
      pendingCmds,
      ts: Date.now()
    });
    saveLocal();
    pushPersonalToCloud();
    if (jarvisAutoSpeak && replyText) {
      speakJarvisText(replyText);
    }
  } catch (err) {
    showToast("Jarvis yanıt veremedi: " + (err?.message || "Hata"), { type: "error" });
  } finally {
    jarvisBusy = false;
    renderJarvis();
    const box = document.getElementById("jarvisChatScroll");
    if (box) box.scrollTop = box.scrollHeight;
  }
}

export function renderJarvis() {
  const root = document.getElementById("jarvis-content");
  if (!root) return;
  const j = ensureJarvisState();
  const msgs = j.messages || [];

  root.innerHTML = `
    <div class="card" style="border-color:rgba(56,189,248,0.42);background:linear-gradient(145deg,rgba(14,165,233,0.12),rgba(124,58,237,0.09),rgba(15,23,42,0.88));">
      <div class="row" style="margin-bottom:8px;align-items:flex-start;">
        <div>
          <div style="font-weight:800;font-size:17px;display:flex;align-items:center;gap:6px;">
            <span>🤖 JARVIS</span>
            <span class="badge" style="font-size:10px;background:rgba(56,189,248,0.2);color:#7dd3fc;">${escapeHtml(profileDisplayName())} • Tam Yetkili</span>
          </div>
          <div class="muted" style="font-size:11.5px;margin-top:2px;">Tüm uygulamayı görür, özet geçer; liste, öğün, su, etkinlik ve ev cihazlarını yönetir.</div>
        </div>
        <div style="display:flex;gap:4px;">
          <button class="btn btn-xs ${jarvisAutoSpeak ? "btn-cyan" : "btn-ghost"}" title="Otomatik sesli yanıt" onclick="toggleJarvisAutoSpeak()">${jarvisAutoSpeak ? "🔊" : "🔇"}</button>
          <button class="btn btn-xs btn-ghost" title="Jarvis Hafızası" onclick="toggleJarvisMemory()">🧠</button>
          ${msgs.length ? `<button class="btn btn-xs btn-ghost" title="Sohbeti temizle" onclick="clearJarvisChat()">🗑️</button>` : ""}
        </div>
      </div>

      ${jarvisShowMemory ? `
        <div style="padding:9px 11px;border-radius:11px;background:rgba(15,23,42,0.75);border:1px solid rgba(56,189,248,0.3);margin-bottom:8px;font-size:11.5px;line-height:1.45;">
          <div style="font-weight:700;color:#7dd3fc;margin-bottom:3px;">🧠 Jarvis'in ${escapeHtml(profileDisplayName())} İçin Hatırladıkları</div>
          <div style="color:#e2e8f0;">${j.memory ? escapeHtml(j.memory) : "Konuştukça tercihlerin ve notların burada birikecek."}</div>
        </div>
      ` : ""}

      <!-- Hızlı Brifing Çipleri -->
      <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:8px;scrollbar-width:none;">
        <button class="btn btn-xs btn-ghost" style="white-space:nowrap;flex-shrink:0;" onclick="askJarvisQuick('Bugünün tam özetini geç: beslenme, ev/kediler, liste ve gündem.')">📋 Günlük Özet</button>
        <button class="btn btn-xs btn-ghost" style="white-space:nowrap;flex-shrink:0;" onclick="askJarvisQuick('Ev cihazları ve kedilerin güncel durumu ne? Acil bir şey var mı?')">🏠 Ev & Kediler</button>
        <button class="btn btn-xs btn-ghost" style="white-space:nowrap;flex-shrink:0;" onclick="askJarvisQuick('Bugün kalan kalori ve proteinime göre akşam ne yememi önerirsin?')">🍽️ Kalan Makro</button>
        <button class="btn btn-xs btn-ghost" style="white-space:nowrap;flex-shrink:0;" onclick="askJarvisQuick('Güncel Akış başlıklarından en önemli 3 gelişmeyi esprili ve kısa özetle.')">📰 Gündem 3 Madde</button>
      </div>

      <!-- Sohbet Alanı -->
      <div id="jarvisChatScroll" style="max-height:420px;min-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:10px;padding:4px 2px;">
        ${msgs.length ? msgs.map((m, idx) => `
          <div style="padding:10px 12px;border-radius:14px;font-size:12.8px;line-height:1.5;white-space:pre-line;${
            m.role === "user"
              ? "background:rgba(124,58,237,0.18);border:1px solid rgba(167,139,250,0.34);align-self:flex-end;max-width:90%;"
              : "background:rgba(15,23,42,0.78);border:1px solid rgba(56,189,248,0.3);align-self:flex-start;max-width:96%;"
          }">
            <div class="row" style="margin-bottom:4px;gap:6px;">
              <span style="font-size:11px;font-weight:700;color:${m.role === "user" ? "#ddd6fe" : "#7dd3fc"};">
                ${m.role === "user" ? `👤 ${escapeHtml(profileDisplayName())}${m.hasImage ? " • 📸" : ""}` : "🤖 JARVIS"}
              </span>
              ${m.role === "assistant" ? `<button class="btn btn-xs btn-ghost" style="padding:2px 6px;font-size:11px;" title="Sesli dinle" onclick="speakJarvisMessage(${idx})">🔊</button>` : ""}
            </div>
            <div>${escapeHtml(m.text)}</div>
            ${Array.isArray(m.receipts) && m.receipts.length ? `
              <div style="margin-top:8px;display:flex;flex-direction:column;gap:4px;">
                ${m.receipts.map(r => `<div style="padding:5px 9px;border-radius:9px;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.32);font-size:11.5px;color:#a7f3d0;font-weight:600;">${escapeHtml(r)}</div>`).join("")}
              </div>
            ` : ""}
            ${Array.isArray(m.pendingCmds) && m.pendingCmds.length ? `
              <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">
                ${m.pendingCmds.map(cmd => cmd.executed
                  ? `<div style="padding:6px 9px;border-radius:9px;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.32);font-size:11.5px;color:#6ee7b7;font-weight:700;">✅ Komut gönderildi: ${escapeHtml(cmd.label)}</div>`
                  : `<button class="btn btn-xs btn-amber" style="font-weight:700;text-align:left;" onclick="confirmJarvisSmartHomeCmd(${idx}, '${cmd.id}')">⚡ 1 Tık Onayla & Çalıştır: ${escapeHtml(cmd.label)}</button>`
                ).join("")}
              </div>
            ` : ""}
          </div>
        `).join("") : `
          <div style="text-align:center;padding:28px 12px;">
            <div style="font-size:34px;margin-bottom:6px;">🤖</div>
            <div style="font-weight:700;font-size:14px;color:#e2e8f0;margin-bottom:4px;">Emrindeyim ${escapeHtml(profileDisplayName())}.</div>
            <div class="muted" style="font-size:12px;">"Listeye süt ekle", "500 ml su içtim", "Roborock'u çalıştır" veya "Bugün durumumuz ne?" diyebilirsin.</div>
          </div>
        `}
        ${jarvisBusy ? `<div class="muted" style="font-size:12px;padding:4px;">⏳ Jarvis tüm sistemleri tarıyor...</div>` : ""}
      </div>

      ${jarvisImgB64 ? `
        <div class="row" style="margin-bottom:8px;padding:6px 8px;border-radius:10px;background:rgba(56,189,248,0.12);border:1px solid rgba(56,189,248,0.3);">
          <div style="display:flex;align-items:center;gap:8px;">
            <img src="data:${jarvisImgMime};base64,${jarvisImgB64}" alt="" style="width:40px;height:40px;object-fit:cover;border-radius:8px;" />
            <span style="font-size:11.5px;color:#bae6fd;font-weight:600;">Fotoğraf hazır</span>
          </div>
          <button class="btn btn-xs btn-ghost" onclick="clearJarvisPhoto()">✕</button>
        </div>
      ` : ""}

      <!-- Konuş + Fotoğraf + Yaz -->
      <div style="display:flex;gap:6px;margin-bottom:7px;">
        <button class="btn btn-sm ${jarvisVoiceActive ? "btn-rose" : "btn-cyan"}" style="flex:1;font-weight:700;" onclick="toggleJarvisVoice()">
          ${jarvisVoiceActive ? "⏹️ Dinliyorum..." : "🎙️ Konuş (Jarvis)"}
        </button>
        <label class="btn btn-sm btn-ghost" style="cursor:pointer;">
          📸
          <input type="file" accept="image/*" capture="environment" style="display:none;" onchange="handleJarvisPhotoSelect(event)" />
        </label>
      </div>
      <div style="display:flex;gap:6px;align-items:flex-end;">
        <textarea id="jarvisInput" rows="2" placeholder="Jarvis'e yaz (örn. Listeye yumurta ekle, 500 ml su içtim, ev ne durumda?)..." style="margin:0;flex:1;font-size:12.5px;" oninput="setJarvisDraft(this.value)" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();sendJarvisMessage();}">${escapeHtml(jarvisDraft)}</textarea>
        <button class="btn btn-sm btn-purple" style="height:44px;white-space:nowrap;" onclick="sendJarvisMessage()" ${jarvisBusy ? "disabled" : ""}>${jarvisBusy ? "⏳" : "Gönder"}</button>
      </div>
    </div>
  `;
}

export function openJarvisWithCard(card) {
  if (!card) return;
  const hl = Array.isArray(card.highlights) && card.highlights.length ? " | " + card.highlights.slice(0, 3).join(" • ") : "";
  const q = `Şu Akış kartını biraz daha detaylı açıklayıp benim durumuma göre yorumlar mısın?\n"${card.title}" — ${card.summary || ""}${hl}`;
  onOpenModuleCb("jarvis");
  setTimeout(() => {
    askJarvisQuick(q);
  }, 180);
}
