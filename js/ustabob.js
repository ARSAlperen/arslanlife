import { state, saveLocal, escapeHtml, profileDisplayName } from "./state.js?v=8.13.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.13.0";
import { pushSharedToCloud } from "./firebase.js?v=8.13.0";
import { showToast } from "./ui.js?v=8.13.0";

let bobBusy = false;
let bobDraftText = "";
let bobPendingImgB64 = null;
let bobPendingImgMime = "image/jpeg";
let bobVoiceActive = false;
let bobRecognition = null;
let bobShowMemory = false;
let onAfterBobChange = () => {};

export function registerUstaBobHook(cb) {
  onAfterBobChange = cb || (() => {});
}

export function ensureUstaBobState() {
  if (!state.shared || typeof state.shared !== "object") state.shared = {};
  if (!state.shared.ustaBob || typeof state.shared.ustaBob !== "object") {
    state.shared.ustaBob = {
      activeProjectId: "genel",
      projects: [
        {
          id: "genel",
          title: "Genel Ev & Tadilat",
          memory: "",
          messages: [],
          updatedAt: Date.now()
        }
      ]
    };
  }
  const ub = state.shared.ustaBob;
  if (!Array.isArray(ub.projects) || !ub.projects.length) {
    ub.projects = [
      { id: "genel", title: "Genel Ev & Tadilat", memory: "", messages: [], updatedAt: Date.now() }
    ];
  }
  if (!ub.activeProjectId || !ub.projects.some(p => p.id === ub.activeProjectId)) {
    ub.activeProjectId = ub.projects[0].id;
  }
  return ub;
}

function getActiveProject() {
  const ub = ensureUstaBobState();
  return ub.projects.find(p => p.id === ub.activeProjectId) || ub.projects[0];
}

export function selectBobProject(id) {
  const ub = ensureUstaBobState();
  if (!ub.projects.some(p => p.id === id)) return;
  ub.activeProjectId = id;
  saveLocal();
  onAfterBobChange();
}

export function createBobProject() {
  const title = prompt("Yeni tadilat / iş başlığı (örn. Mutfak Dolabı, Banyo Musluğu):");
  if (!title || !title.trim()) return;
  const ub = ensureUstaBobState();
  const id = "prj_" + Date.now();
  ub.projects.unshift({
    id,
    title: title.trim().slice(0, 48),
    memory: "",
    messages: [],
    updatedAt: Date.now()
  });
  ub.activeProjectId = id;
  saveLocal();
  pushSharedToCloud();
  showToast(`🛠️ "${title.trim()}" işi açıldı`, { type: "success" });
  onAfterBobChange();
}

export function deleteBobProject(id) {
  const ub = ensureUstaBobState();
  if (ub.projects.length <= 1) {
    showToast("En az 1 ana sohbet kalmalı.");
    return;
  }
  const prj = ub.projects.find(p => p.id === id);
  if (!prj) return;
  if (!confirm(`"${prj.title}" sohbetini silmek istediğine emin misin?`)) return;
  ub.projects = ub.projects.filter(p => p.id !== id);
  ub.activeProjectId = ub.projects[0].id;
  saveLocal();
  pushSharedToCloud();
  showToast("Proje silindi.");
  onAfterBobChange();
}

export function toggleBobMemoryPanel() {
  bobShowMemory = !bobShowMemory;
  onAfterBobChange();
}

export function setBobDraftText(val) {
  bobDraftText = String(val || "");
}

export function clearBobPhoto() {
  bobPendingImgB64 = null;
  onAfterBobChange();
}

export function handleBobPhotoSelect(event) {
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
      bobPendingImgB64 = c.toDataURL("image/jpeg", 0.82).split(",")[1];
      bobPendingImgMime = "image/jpeg";
      showToast("📸 Fotoğraf eklendi, soruyu yazıp gönderebilirsin.", { type: "success" });
      onAfterBobChange();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

export function toggleBobVoiceInput() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    showToast("Tarayıcı ses tanımayı desteklemiyor — klavyedeki mikrofonu kullanabilirsin.", { type: "info" });
    return;
  }
  if (bobVoiceActive && bobRecognition) {
    try { bobRecognition.stop(); } catch {}
    bobVoiceActive = false;
    onAfterBobChange();
    return;
  }
  try {
    const rec = new SR();
    rec.lang = "tr-TR";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    bobRecognition = rec;
    bobVoiceActive = true;
    onAfterBobChange();
    rec.onresult = (ev) => {
      const spoken = ev?.results?.[0]?.[0]?.transcript || "";
      if (spoken.trim()) {
        const inp = document.getElementById("bobInput");
        bobDraftText = (bobDraftText ? bobDraftText + " " : "") + spoken.trim();
        if (inp) inp.value = bobDraftText;
      }
    };
    rec.onerror = () => {
      bobVoiceActive = false;
      onAfterBobChange();
    };
    rec.onend = () => {
      bobVoiceActive = false;
      onAfterBobChange();
    };
    rec.start();
  } catch {
    bobVoiceActive = false;
    showToast("Mikrofon başlatılamadı — iPhone klavyesindeki mikrofonu kullanabilirsin.");
    onAfterBobChange();
  }
}

export function speakBobMessage(msgIndex) {
  const prj = getActiveProject();
  const msg = (prj.messages || [])[msgIndex];
  if (!msg || !msg.text) return;
  if (!("speechSynthesis" in window)) {
    showToast("Sesli okuma bu tarayıcıda desteklenmiyor.");
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(msg.text.replace(/[*#_`•⚠️🔧⚖️🛒]/g, ""));
    u.lang = "tr-TR";
    u.rate = 1.04;
    window.speechSynthesis.speak(u);
    showToast("🔊 Usta Bob sesli okuyor...");
  } catch {
    showToast("Sesli okuma başlatılamadı.");
  }
}

export function addBobMaterialsToShopping(msgIndex) {
  const prj = getActiveProject();
  const msg = (prj.messages || [])[msgIndex];
  if (!msg || !Array.isArray(msg.materials) || !msg.materials.length) return;
  if (!state.shared.alisveris || typeof state.shared.alisveris !== "object") state.shared.alisveris = {};
  const cat = "Nalbur & Ev";
  if (!Array.isArray(state.shared.alisveris[cat])) state.shared.alisveris[cat] = [];
  const existing = new Set(state.shared.alisveris[cat].map(x => String(x.text || "").toLowerCase()));
  let added = 0;
  for (const item of msg.materials) {
    const txt = String(item || "").trim();
    if (!txt || existing.has(txt.toLowerCase())) continue;
    state.shared.alisveris[cat].unshift({
      id: Date.now() + Math.floor(Math.random() * 10000),
      text: txt,
      done: false,
      addedBy: profileDisplayName()
    });
    existing.add(txt.toLowerCase());
    added++;
  }
  saveLocal();
  pushSharedToCloud();
  showToast(added ? `🛒 ${added} malzeme Alışveriş Listesi'ne (Nalbur & Ev) eklendi!` : "Malzemeler zaten listede mevcut.", { type: "success" });
}

export function askBobQuick(promptText) {
  bobDraftText = promptText;
  const inp = document.getElementById("bobInput");
  if (inp) inp.value = promptText;
  sendBobMessage();
}

export async function sendBobMessage() {
  if (bobBusy) return;
  const inp = document.getElementById("bobInput");
  const text = (inp ? inp.value : bobDraftText || "").trim();
  const imgB64 = bobPendingImgB64;
  const imgMime = bobPendingImgMime;
  if (!text && !imgB64) {
    showToast("Usta Bob'a soru yaz veya fotoğraf ekle.");
    return;
  }
  if (!state.config.geminiKey) {
    showToast("Usta Bob için Ayarlar'dan Gemini API anahtarı ekle.", { type: "error" });
    return;
  }

  const prj = getActiveProject();
  const userMsg = {
    role: "user",
    by: profileDisplayName(),
    text: text || "📸 Fotoğraf gönderdim, ne yapmalıyım?",
    hasImage: !!imgB64,
    ts: Date.now()
  };
  prj.messages.push(userMsg);
  if (prj.messages.length > 60) prj.messages = prj.messages.slice(-60);
  prj.updatedAt = Date.now();

  bobDraftText = "";
  if (inp) inp.value = "";
  bobPendingImgB64 = null;
  bobBusy = true;
  saveLocal();
  onAfterBobChange();

  try {
    const recentHistory = prj.messages.slice(-14, -1).map(m =>
      `${m.role === "user" ? (m.by || "Kullanıcı") : "Usta Bob"}: ${m.text}${m.hasImage ? " [Fotoğraf ekli]" : ""}`
    ).join("\n");

    const prompt = `Sen Usta Bob — 25 yıllık deneyimli, pratik, güvenlik odaklı, marangozluk, sıhhi tesisat, elektrik temel bakımı, boya-badana ve inşaat/tadilat uzmanı bir ustasın.
Kullanıcı (${profileDisplayName()}) ile Türkiye ev standartlarına (mm matkap ucu, 8'lik/10'luk dübel, nalbur terimleri) göre konuş.

AKTİF PROJE: ${prj.title}
KALICI PROJE HAFIZASI (önceki konuşmalardan hatırlanan önemli detaylar):
${prj.memory || "(Henüz kayıtlı not yok)"}

SON KONUŞMA GEÇMİŞİ:
${recentHistory || "(İlk mesaj)"}

YENİ MESAJ (${profileDisplayName()}): ${text || "Ekteki fotoğrafı incele ve adım adım ne yapmam gerektiğini anlat."}

KURALLAR:
- Su, doğalgaz veya elektrik tehlikesi varsa EN BAŞTA tek satırda güvenlik uyarısı ver (vana/sigorta kapat).
- Evde güvenle yapılabilecek bir iş mi, yoksa profesyonel usta/servis mi çağırmalı net söyle.
- Adımları kısa, ölçülü (mm, cm, vida/dübel tipi) ve uygulanabilir yaz.
- Gerekli malzeme/alet varsa "materials" dizisine kısa nalbur maddeleri olarak ekle (yoksa []).
- "memoryUpdate" alanına bu konuşmada ileride hatırlaman gereken kalıcı bilgileri (duvar tipi, ölçüler, alınan malzemeler, çözülen/kalan işler) önceki hafızayla birleştirip en fazla 2-3 kısa cümlede özetle.

SADECE şu JSON formatında yanıt ver:
{
  "reply": "Usta Bob'un net, samimi, düzenli yanıtı (satır sonları \\n ile)",
  "diyVerdict": "Kendin Yapabilirsin" | "Dikkatli Yap" | "Usta Çağır",
  "materials": ["8'lik dübel", "Teflon bant"],
  "memoryUpdate": "Güncellenmiş kısa proje hafızası"
}`;

    const parts = [{ text: prompt }];
    if (imgB64) {
      parts.push({ inlineData: { mimeType: imgMime, data: imgB64 } });
    }
    const raw = await callGemini(parts, true, { fast: true, maxOutputTokens: 900 });
    const parsed = extractJsonObject(raw);
    const replyText = String(parsed?.reply || raw || "").trim();
    const materials = Array.isArray(parsed?.materials) ? parsed.materials.map(x => String(x).trim()).filter(Boolean).slice(0, 12) : [];
    const diyVerdict = String(parsed?.diyVerdict || "").trim();
    if (parsed?.memoryUpdate && String(parsed.memoryUpdate).trim()) {
      prj.memory = String(parsed.memoryUpdate).trim().slice(0, 600);
    }

    prj.messages.push({
      role: "assistant",
      text: replyText,
      diyVerdict,
      materials,
      ts: Date.now()
    });
    prj.updatedAt = Date.now();
    saveLocal();
    pushSharedToCloud();
  } catch (err) {
    showToast("Usta Bob yanıt veremedi: " + (err?.message || "Hata"), { type: "error" });
  } finally {
    bobBusy = false;
    onAfterBobChange();
  }
}

export function renderUstaBobPanelHtml() {
  const ub = ensureUstaBobState();
  const prj = getActiveProject();
  const msgs = Array.isArray(prj.messages) ? prj.messages : [];

  const verdictBadge = (v) => {
    if (!v) return "";
    const low = v.toLowerCase();
    const style = low.includes("çağır")
      ? "background:rgba(244,63,94,0.18);color:#fda4af;border:1px solid rgba(244,63,94,0.35);"
      : low.includes("dikkat")
        ? "background:rgba(245,158,11,0.18);color:#fcd34d;border:1px solid rgba(245,158,11,0.35);"
        : "background:rgba(16,185,129,0.18);color:#6ee7b7;border:1px solid rgba(16,185,129,0.35);";
    return `<span class="badge" style="font-size:10px;${style}">${escapeHtml(v)}</span>`;
  };

  return `
    <div class="card" style="border-color:rgba(245,158,11,0.36);background:linear-gradient(135deg,rgba(245,158,11,0.09),rgba(15,23,42,0.75));">
      <div class="row" style="margin-bottom:8px;align-items:flex-start;">
        <div>
          <div style="font-weight:800;font-size:15px;">🛠️ Usta Bob <span class="badge" style="font-size:10px;background:rgba(245,158,11,0.2);color:#fcd34d;">Marangoz • Tesisat • İnşaat</span></div>
          <div class="muted" style="font-size:11.5px;margin-top:2px;">Fotoğraf at veya sesle anlat; hafızası hep korunur, nalbur listesini tek tıkla Liste'ye atar.</div>
        </div>
        <button class="btn btn-xs btn-ghost" onclick="toggleBobMemoryPanel()" title="Kalıcı hafızayı gör">🧠 Hafıza</button>
      </div>

      <!-- Proje Sekmeleri -->
      <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;margin-bottom:6px;">
        ${ub.projects.map(p => `
          <div style="display:inline-flex;align-items:center;gap:4px;flex-shrink:0;">
            <button class="chip ${p.id === prj.id ? "active" : ""}" style="margin:0;font-size:11.5px;" onclick="selectBobProject('${p.id}')">
              🔧 ${escapeHtml(p.title)} (${(p.messages || []).length})
            </button>
            ${ub.projects.length > 1 && p.id === prj.id ? `<button class="btn btn-xs btn-ghost" style="padding:2px 6px;" title="Projeyi sil" onclick="deleteBobProject('${p.id}')">✕</button>` : ""}
          </div>
        `).join("")}
        <button class="btn btn-xs btn-amber" style="flex-shrink:0;" onclick="createBobProject()">+ Yeni İş</button>
      </div>

      ${bobShowMemory ? `
        <div style="padding:9px 11px;border-radius:11px;background:rgba(15,23,42,0.7);border:1px solid rgba(245,158,11,0.28);margin-bottom:8px;font-size:11.5px;line-height:1.45;">
          <div style="font-weight:700;color:#fcd34d;margin-bottom:3px;">🧠 Usta Bob'un Bu İş İçin Hatırladıkları</div>
          <div style="color:#e2e8f0;">${prj.memory ? escapeHtml(prj.memory) : "Konuşmaya başladıkça ölçüler, duvar tipi ve alınan malzemeler burada kalıcı olarak birikir."}</div>
        </div>
      ` : ""}

      <!-- Hızlı Başlangıç Çipleri (sohbet boşsa) -->
      ${!msgs.length ? `
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px;">
          <button class="btn btn-xs btn-ghost" onclick="askBobQuick('Lavabo altı sifondan hafif su damlatıyor, nasıl kontrol edip çözebilirim?')">💧 Lavabo sızıntısı</button>
          <button class="btn btn-xs btn-ghost" onclick="askBobQuick('Mutfak dolap kapağı aşağı sarktı, menteşe ayarını hangi vidadan yapmalıyım?')">🪵 Dolap kapağı ayarı</button>
          <button class="btn btn-xs btn-ghost" onclick="askBobQuick('Tuğla/alçıpan duvara ağır raf asacağım, hangi dübel ve matkap ucunu kullanmalıyım?')">🧱 Duvara raf montajı</button>
          <button class="btn btn-xs btn-ghost" onclick="askBobQuick('Banyoda köşe silikonları karardı, temizleyip yenisini düzgün nasıl çekerim?')">🛁 Silikon yenileme</button>
        </div>
      ` : ""}

      <!-- Mesaj Geçmişi -->
      ${msgs.length ? `
        <div style="max-height:380px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:10px;padding-right:2px;">
          ${msgs.map((m, idx) => `
            <div style="padding:10px 12px;border-radius:12px;font-size:12.5px;line-height:1.5;white-space:pre-line;${
              m.role === "user"
                ? "background:rgba(124,58,237,0.16);border:1px solid rgba(167,139,250,0.3);align-self:flex-end;max-width:92%;"
                : "background:rgba(15,23,42,0.72);border:1px solid rgba(245,158,11,0.28);align-self:flex-start;max-width:96%;"
            }">
              <div class="row" style="margin-bottom:4px;gap:6px;">
                <span style="font-size:11px;font-weight:700;color:${m.role === "user" ? "#ddd6fe" : "#fcd34d"};">
                  ${m.role === "user" ? `👤 ${escapeHtml(m.by || "Sen")}${m.hasImage ? " • 📸 Fotoğraf" : ""}` : "🛠️ Usta Bob"}
                </span>
                ${m.role === "assistant" ? `
                  <div style="display:flex;align-items:center;gap:5px;">
                    ${verdictBadge(m.diyVerdict)}
                    <button class="btn btn-xs btn-ghost" style="padding:2px 6px;font-size:11px;" title="Sesli dinle" onclick="speakBobMessage(${idx})">🔊</button>
                  </div>
                ` : ""}
              </div>
              <div>${escapeHtml(m.text)}</div>
              ${m.role === "assistant" && Array.isArray(m.materials) && m.materials.length ? `
                <div style="margin-top:8px;padding-top:7px;border-top:1px solid rgba(255,255,255,0.08);">
                  <div style="font-size:11px;font-weight:700;color:#6ee7b7;margin-bottom:4px;">🛒 Gerekli Malzeme / Alet:</div>
                  <div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;">
                    ${m.materials.map(mat => `<span class="badge" style="font-size:10.5px;background:rgba(16,185,129,0.12);color:#a7f3d0;">${escapeHtml(mat)}</span>`).join("")}
                  </div>
                  <button class="btn btn-xs btn-green" onclick="addBobMaterialsToShopping(${idx})">🛒 Malzemeleri Liste'ye Ekle</button>
                </div>
              ` : ""}
            </div>
          `).join("")}
          ${bobBusy ? `<div class="muted" style="font-size:12px;padding:4px;">⏳ Usta Bob inceliyor...</div>` : ""}
        </div>
      ` : (bobBusy ? `<div class="muted" style="font-size:12px;margin-bottom:8px;">⏳ Usta Bob inceliyor...</div>` : "")}

      <!-- Ekli Fotoğraf Önizlemesi -->
      ${bobPendingImgB64 ? `
        <div class="row" style="margin-bottom:8px;padding:6px 8px;border-radius:10px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.3);">
          <div style="display:flex;align-items:center;gap:8px;">
            <img src="data:${bobPendingImgMime};base64,${bobPendingImgB64}" alt="Önizleme" style="width:42px;height:42px;object-fit:cover;border-radius:8px;" />
            <span style="font-size:12px;color:#a7f3d0;font-weight:600;">Fotoğraf eklendi — soruyu yazıp gönder</span>
          </div>
          <button class="btn btn-xs btn-ghost" onclick="clearBobPhoto()">✕</button>
        </div>
      ` : ""}

      <!-- Giriş Alanı: Fotoğraf + Ses + Mesaj -->
      <div style="display:flex;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
        <label class="btn btn-xs btn-cyan" style="cursor:pointer;">
          📸 Fotoğraf Çek
          <input type="file" accept="image/*" capture="environment" style="display:none;" onchange="handleBobPhotoSelect(event)" />
        </label>
        <label class="btn btn-xs btn-ghost" style="cursor:pointer;">
          🖼️ Galeri
          <input type="file" accept="image/*" style="display:none;" onchange="handleBobPhotoSelect(event)" />
        </label>
        <button class="btn btn-xs ${bobVoiceActive ? "btn-rose" : "btn-ghost"}" onclick="toggleBobVoiceInput()">
          ${bobVoiceActive ? "⏹️ Dinliyor..." : "🎙️ Sesle Anlat"}
        </button>
      </div>
      <div style="display:flex;gap:6px;align-items:flex-end;">
        <textarea id="bobInput" rows="2" placeholder="Usta Bob'a sor (örn. musluk altından su damlıyor, fotoğrafını attım)..." style="margin:0;flex:1;font-size:12.5px;" oninput="setBobDraftText(this.value)">${escapeHtml(bobDraftText)}</textarea>
        <button class="btn btn-sm btn-amber" style="height:44px;white-space:nowrap;" onclick="sendBobMessage()" ${bobBusy ? "disabled" : ""}>${bobBusy ? "⏳" : "Gönder"}</button>
      </div>
    </div>
  `;
}
