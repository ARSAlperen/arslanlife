import { state, saveLocal, escapeHtml, profileDisplayName } from "./state.js?v=8.93.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.93.0";
import { pushSharedToCloud, radarOku, radarYaz } from "./firebase.js?v=8.93.0";
import { showToast } from "./ui.js?v=8.93.0";
import { alisveriseEkle } from "./liste.js?v=8.93.0";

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
          updatedAt: 1 // boş başlangıç, buluttaki dolu sohbetin yerine geçmesin
        }
      ]
    };
  }
  const ub = state.shared.ustaBob;
  if (!Array.isArray(ub.projects) || !ub.projects.length) {
    ub.projects = [
      { id: "genel", title: "Genel Ev & Tadilat", memory: "", messages: [], updatedAt: 1 }
    ];
  }
  if (!ub.activeProjectId || !ub.projects.some(p => p.id === ub.activeProjectId)) {
    ub.activeProjectId = ub.projects[0].id;
  }
  return ub;
}

export function getActiveProject() {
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
  ub.silinen = [...(ub.silinen || []), id].slice(-50);
  ub.activeProjectId = ub.projects[0].id;
  saveLocal();
  pushSharedToCloud();
  showToast("Proje silindi.");
  onAfterBobChange();
}

// ---- adımlar: mesajın `adimlar` dizisi değişmez, bitenler işin `bitenAdim` haritasındadır ({ "<ts>_<sıra>": true }) ----
export function bobAdim(ts, i) {
  const p = getActiveProject(), k = `${ts}_${i}`;
  p.bitenAdim = { ...(p.bitenAdim || {}), [k]: !p.bitenAdim?.[k] };
  p.updatedAt = Date.now();
  saveLocal(); pushSharedToCloud(); onAfterBobChange();
}
// Son adımlı cevaptaki sıradaki adım; JARVIS de bunu bilir.
export function bobSiradaki(p) {
  const m = (p?.messages || []).filter(x => x.adimlar?.length).at(-1), i = m ? m.adimlar.findIndex((_, n) => !p.bitenAdim?.[`${m.ts}_${n}`]) : -1;
  return i < 0 ? null : { no: i + 1, top: m.adimlar.length, metin: m.adimlar[i] };
}

// ---- evdeki aletler: shared.aletler [{ id, ad, updatedAt, deleted }] ----
const aletId = (ad) => String(ad).toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim().slice(0, 60);
export const aletler = () => (state.shared.aletler || []).filter(a => a && !a.deleted);
export const aletVar = (ad) => aletler().some(a => a.id === aletId(ad));
export function bobAlet(ad) {
  ad = String(ad || prompt("Evde hangi alet var?") || "").trim().slice(0, 60);
  if (!ad) return;
  const l = Array.isArray(state.shared.aletler) ? state.shared.aletler : (state.shared.aletler = []), a = l.find(x => x.id === aletId(ad));
  if (a) Object.assign(a, { deleted: !a.deleted, updatedAt: Date.now() }); else l.push({ id: aletId(ad), ad, updatedAt: Date.now(), deleted: false });
  saveLocal(); pushSharedToCloud(); onAfterBobChange();
}

// ---- fotoğraflar: rooms/{oda}/radar/bob_<iş> { once, sonra, foto, fotoTs }. Ortak belgeyi şişirmesin diye ayrı durur. ----
const fotolar = {};
const fotoOku = async (id) => {
  if (fotolar[id]) return;
  fotolar[id] = {};
  const v = await radarOku(`bob_${id}`);
  if (v) { fotolar[id] = { ...v, ...fotolar[id] }; onAfterBobChange(); } else setTimeout(() => { if (!Object.keys(fotolar[id] || {}).length) delete fotolar[id]; }, 20000);
};
async function fotoYaz(id, yeni) {
  fotolar[id] = { ...(await radarOku(`bob_${id}`) || {}), ...(fotolar[id] || {}), ...yeni };
  onAfterBobChange();
  if (!await radarYaz(`bob_${id}`, fotolar[id])) showToast("Fotoğraf buluta gitmedi, yalnız şimdilik görünür.");
}
function kucult(file, en, kalite) {
  return new Promise((ok, no) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onerror = () => { URL.revokeObjectURL(u); no(new Error("Fotoğraf okunamadı")); };
    img.onload = () => {
      const o = Math.min(1, en / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * o); c.height = Math.round(img.height * o);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      ok(c.toDataURL("image/jpeg", kalite));
    };
    img.src = u;
  });
}
export async function bobOnceSonra(event, hangi) {
  const f = event?.target?.files?.[0];
  if (!f) return;
  event.target.value = "";
  const id = getActiveProject().id;
  try { await fotoYaz(id, { [hangi === "sonra" ? "sonra" : "once"]: await kucult(f, 640, 0.6) }); } catch (e) { showToast(e.message); }
}
function onceSonraHtml(p) {
  const f = fotolar[p.id] || {}, kutu = (k, ad) => `<label class="bob-foto">${f[k] ? `<img src="${escapeHtml(f[k])}" alt="${ad}">` : `<span>📷</span>`}<b>${ad}</b><input type="file" accept="image/*" hidden onchange="bobOnceSonra(event, '${k}')"></label>`;
  return `<div class="bob-once">${kutu("once", "Öncesi")}${kutu("sonra", "Sonrası")}</div>`;
}
function adimHtml(m, p) {
  const b = (i) => p.bitenAdim?.[`${m.ts}_${i}`], n = m.adimlar.filter((_, i) => b(i)).length, sira = m.adimlar.findIndex((_, i) => !b(i));
  return `<div class="bob-adim"><small>${n === m.adimlar.length ? "Hepsi bitti 🎉" : `${n}/${m.adimlar.length} adım`}</small>${m.adimlar.map((a, i) => `<button type="button" class="${b(i) ? "bitti" : i === sira ? "sira" : ""}" onclick="bobAdim(${m.ts}, ${i})"><i>${b(i) ? "✓" : i + 1}</i><span>${escapeHtml(a)}</span></button>`).join("")}</div>`;
}
function isaretHtml(m, p) {
  const f = fotolar[p.id];
  if (!m.isaret?.length || !f?.foto || f.fotoTs !== m.fotoTs) return "";
  // Süren adımın işareti parlar, ötekiler geri çekilir.
  const sira = (m.adimlar || []).findIndex((_, i) => !p.bitenAdim?.[`${m.ts}_${i}`]) + 1, parlak = m.isaret.some(x => x.adim === sira) ? sira : 0;
  return isaretliFoto(f.foto, m.isaret, parlak);
}
// Fotoğrafın üstüne daire ve ok çizer. Ok, resmin orta tarafından gelir ki kenardan taşmasın; "gevset" ve "sik" dönüş yönünü gösterir.
export function isaretliFoto(foto, isaret, parlak = 0) {
  const don = (yon) => `<path d="M${yon > 0 ? "31 60A21 21 0 1 1 69 60" : "69 60A21 21 0 1 0 31 60"}" class="ok"/><path d="${yon > 0 ? "M62 55l8 7 3-11" : "M38 55l-8 7-3-11"}" class="ok"/>`;
  const biri = (x, i) => {
    const sag = x.x < 500, alt = x.y < 500, aci = Math.atan2(alt ? 1 : -1, sag ? 1 : -1) * 180 / Math.PI, is = x.is === "gevset" ? don(-1) : x.is === "sik" ? don(1) : "";
    const hal = parlak ? (x.adim === parlak ? "parlak" : "soluk") : "", yan = `${sag ? `left:calc(${x.x / 10}% + 52px);right:4px` : `right:calc(${100 - x.x / 10}% + 52px);left:4px`};${alt ? `top:calc(${x.y / 10}% + 40px)` : `bottom:calc(${100 - x.y / 10}% + 40px)`}`;
    return `<div class="bob-im ${hal}" style="left:${x.x / 10}%;top:${x.y / 10}%"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="${is ? 32 : 24}" class="halka"/>${is}<g transform="rotate(${aci} 50 50)"><path d="M${is ? 118 : 112} 50H${is ? 88 : 80}M${is ? 98 : 90} 40L${is ? 86 : 78} 50L${is ? 98 : 90} 60" class="ok"/></g></svg></div><div class="bob-soz ${hal} ${sag ? "" : "sola"}" style="${yan}"><b>${i + 1}. ${escapeHtml(x.ad)}</b></div>`;
  };
  return `<div class="bob-isaret"><img src="${escapeHtml(foto)}" alt="Gönderdiğin fotoğraf">${isaret.map(biri).join("")}</div>`;
}
export const bobFoto = (p) => fotolar[p.id] || {};
export const bobSonAdimlar = (p) => (p?.messages || []).filter(x => x.adimlar?.length).at(-1) || null;
// Karar kartı: zorluk, süre, bozma ihtimali ve tek cümle.
function kararHtml(k) {
  if (!k) return "";
  const cubuk = (ad, n, uc) => `<div><small>${ad}</small><span class="bob-olcek r${n}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? "dolu" : ""}"></i>`).join("")}</span><b>${uc}</b></div>`;
  const d = ["", "çok kolay", "kolay", "orta", "zor", "çok zor"], r = ["", "çok düşük", "düşük", "orta", "yüksek", "çok yüksek"];
  return `<div class="bob-karar ${k.kim === "usta" ? "usta" : k.kim === "sen" ? "sen" : ""}"><strong>${k.kim === "usta" ? "👷 Usta yapsın" : k.kim === "sen" ? "💪 Sen yaparsın" : "🤝 Yaparsın ama dikkatle"}</strong><p>${escapeHtml(k.soz)}</p><div class="bob-olc">${cubuk("Zorluk", k.zorluk, d[k.zorluk])}${cubuk("Bozma ihtimali", k.risk, r[k.risk])}<div><small>Süre</small><b>${escapeHtml(k.sure || "belirsiz")}</b></div></div></div>`;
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
  const added = alisveriseEkle(msg.materials.map(m => ({ text: String(m || ""), aisle: "Diğer" })));
  showToast(added ? `🛒 ${added} malzeme alışveriş listesine eklendi!` : "Malzemeler zaten listede mevcut.", { type: "success" });
}

export function askBobQuick(promptText) {
  bobDraftText = promptText;
  const inp = document.getElementById("bobInput");
  if (inp) inp.value = promptText;
  sendBobMessage();
}

export async function sendBobMessage(soru = "") {
  if (bobBusy) return;
  const inp = document.getElementById("bobInput");
  const text = String(soru || (inp ? inp.value : bobDraftText) || "").trim();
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
  if (imgB64) fetch(`data:${imgMime};base64,${imgB64}`).then(r => r.blob()).then(b => kucult(b, 800, 0.6)).then(foto => fotoYaz(prj.id, { foto, fotoTs: userMsg.ts })).catch(() => {});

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

EVDEKİ ALETLER: ${aletler().map(a => a.ad).join(", ") || "(bilinmiyor)"}
SÜREN ADIM: ${(() => { const s = bobSiradaki(prj); return s ? `${s.no}/${s.top}: ${s.metin}` : "yok"; })()}

YENİ MESAJ (${profileDisplayName()}): ${text || "Ekteki fotoğrafı incele ve adım adım ne yapmam gerektiğini anlat."}

KURALLAR:
- Su, doğalgaz veya elektrik tehlikesi varsa EN BAŞTA tek satırda güvenlik uyarısı ver (vana/sigorta kapat).
- Evde güvenle yapılabilecek bir iş mi, yoksa profesyonel usta/servis mi çağırmalı net söyle.
- Adımları kısa, ölçülü (mm, cm, vida/dübel tipi) ve uygulanabilir yaz.
- Yapılacak iş varsa adımlarını "steps" dizisine sırayla yaz (en çok 10, her biri tek iş ve en çok 20 kelime); "reply" içinde adımları tekrarlama, yalnız kısa açıklama yaz. Soru cevaplıyorsan steps boş kalsın.
- "karar" alanını her yapılacak işte doldur: zorluk ve risk (bozma ihtimali) 1-5, sure ("40 dakika"), kim: "sen", "dikkat" ya da "usta"; soz: kararı gerekçesiyle tek cümlede söyle (en çok 18 kelime). Gaz, ana pano, taşıyıcı duvar ve çatı işinde kim her zaman "usta". Yalnız soru cevaplıyorsan karar null olsun.
- Gereken el aletlerini "tools" dizisine yaz (matkap, yıldız tornavida gibi). ${aletler().length ? `ADIMLARI YALNIZ EVDEKİ ALETLERLE yaz. Listede olmayan bir alet olmadan yapılamıyorsa onu "eksikAlet" dizisine yaz, varsa evdekiyle yapılacak yolu da söyle.` : "Evdeki aletler bilinmiyor; en sıradan aletleri seç."}
- Fotoğraf varsa ve gösterilecek yer kesin görünüyorsa "marks" dizisine en çok 4 nokta yaz: x ve y, fotoğrafın sol üstünden 0-1000 ölçeğinde; ad en çok 4 kelime ("şu vidayı gevşet"); is: "gevset", "sik" ya da "bak"; adim: hangi adıma ait olduğu. Emin değilsen boş bırak.
- Satın alınacak malzeme varsa "materials" dizisine kısa nalbur maddeleri olarak ekle (yoksa []).
- "memoryUpdate" alanına bu konuşmada ileride hatırlaman gereken kalıcı bilgileri (duvar tipi, ölçüler, alınan malzemeler, çözülen/kalan işler) önceki hafızayla birleştirip en fazla 2-3 kısa cümlede özetle.

SADECE şu JSON formatında yanıt ver:
{
  "reply": "Usta Bob'un net, samimi, düzenli yanıtı (satır sonları \\n ile)",
  "diyVerdict": "Kendin Yapabilirsin" | "Dikkatli Yap" | "Usta Çağır",
  "steps": ["Vanayı kapat"],
  "karar": {"zorluk": 2, "sure": "20 dakika", "risk": 1, "kim": "sen", "soz": "Conta değişimi kolay, vanayı kapatman yeter."},
  "tools": ["Kurbağacık"],
  "eksikAlet": [],
  "marks": [{"x": 500, "y": 400, "ad": "Şu somunu gevşet", "is": "gevset", "adim": 2}],
  "materials": ["8'lik dübel", "Teflon bant"],
  "memoryUpdate": "Güncellenmiş kısa proje hafızası"
}`;

    const parts = [{ text: prompt }];
    if (imgB64) {
      parts.push({ inlineData: { mimeType: imgMime, data: imgB64 } });
    }
    const raw = await callGemini(parts, true, { zor: true, fast: true, maxOutputTokens: 1600 });
    const parsed = extractJsonObject(raw);
    const replyText = String(parsed?.reply || raw || "").trim();
    const materials = Array.isArray(parsed?.materials) ? parsed.materials.map(x => String(x).trim()).filter(Boolean).slice(0, 12) : [];
    const diyVerdict = String(parsed?.diyVerdict || "").trim();
    if (parsed?.memoryUpdate && String(parsed.memoryUpdate).trim()) {
      prj.memory = String(parsed.memoryUpdate).trim().slice(0, 600);
    }

    const metinler = (v, n, uz) => (Array.isArray(v) ? v : []).map(x => String(x || "").replace(/^\d+[.)]\s*/, "").trim().slice(0, uz)).filter(Boolean).slice(0, n);
    const adimlar = metinler(parsed?.steps, 10, 200), aletList = metinler(parsed?.tools, 10, 60);
    const isaret = imgB64 ? (Array.isArray(parsed?.marks) ? parsed.marks : []).map(x => ({ x: Number(x?.x), y: Number(x?.y), ad: String(x?.ad || "").trim().slice(0, 40), is: ["gevset", "sik"].includes(x?.is) ? x.is : "bak", adim: Number(x?.adim) || 0 })).filter(x => x.ad && x.x >= 0 && x.x <= 1000 && x.y >= 0 && x.y <= 1000).slice(0, 4) : [];
    const kr = parsed?.karar, olc = (v) => Math.max(1, Math.min(5, Math.round(Number(v)) || 3));
    const karar = kr?.soz ? { zorluk: olc(kr.zorluk), risk: olc(kr.risk), sure: String(kr.sure || "").trim().slice(0, 30), kim: ["sen", "dikkat", "usta"].includes(kr.kim) ? kr.kim : "dikkat", soz: String(kr.soz).trim().slice(0, 200) } : null;
    const eksik = metinler(parsed?.eksikAlet, 6, 60).filter(a => !aletVar(a));
    prj.messages.push({
      ...(karar ? { karar } : {}),
      ...(eksik.length ? { eksik } : {}),
      ...(adimlar.length ? { adimlar } : {}),
      ...(aletList.length ? { aletler: aletList } : {}),
      ...(isaret.length ? { isaret, fotoTs: userMsg.ts } : {}),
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
  if (msgs.length) fotoOku(prj.id);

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
          <div class="bob-alet" style="margin-top:8px;"><small>🧰 Evdeki aletler, çıkarmak için dokun</small>${aletler().map(a => `<button type="button" class="var" onclick="bobAlet(${escapeHtml(JSON.stringify(a.ad))})">${escapeHtml(a.ad)}</button>`).join("")}<button type="button" onclick="bobAlet()">+ Ekle</button></div>
        </div>
      ` : ""}
      <div class="bob-kisa"><button onclick="kkPanel('aletkutusu')">🧰 Alet kutusu${aletler().length ? ` (${aletler().length})` : ""}</button><button onclick="kkPanel('ustapazarlik')">💬 Usta fiyat verdi</button><button onclick="bobKararSor()">⚖️ Sen mi usta mı?</button></div>
      ${msgs.length ? onceSonraHtml(prj) : ""}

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
        <div style="max-height:65vh;overflow-y:auto;display:flex;flex-direction:column;gap:8px;margin-bottom:10px;padding-right:2px;">
          ${msgs.map((m, idx) => `
            <div style="padding:10px 12px;border-radius:12px;font-size:12.5px;line-height:1.5;${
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
                    ${m.karar ? "" : verdictBadge(m.diyVerdict)}
                    <button class="btn btn-xs btn-ghost" style="padding:2px 6px;font-size:11px;" title="Sesli dinle" onclick="speakBobMessage(${idx})">🔊</button>
                  </div>
                ` : ""}
              </div>
              ${kararHtml(m.karar)}
              <div style="white-space:pre-line;">${escapeHtml(m.text)}</div>
              ${m.role === "assistant" ? isaretHtml(m, prj) : ""}
              ${m.adimlar?.length ? adimHtml(m, prj) : ""}
              ${m.adimlar?.length && m === bobSonAdimlar(prj) ? `<button type="button" class="bob-eller" onclick="bobEller()">🙌 Ellerim dolu, sesli götür</button>` : ""}
              ${m.eksik?.length ? `<div class="bob-eksik">Evde yok: ${m.eksik.map(a => escapeHtml(a)).join(", ")} <button type="button" onclick="bobEksikListeye(${idx})">Listeye ekle</button></div>` : ""}
              ${m.aletler?.length ? `<div class="bob-alet"><small>🧰 Alet, evde olana dokun</small>${m.aletler.map(a => `<button type="button" class="${aletVar(a) ? "var" : ""}" onclick="bobAlet(${escapeHtml(JSON.stringify(a))})">${aletVar(a) ? "✓ " : ""}${escapeHtml(a)}</button>`).join("")}</div>` : ""}
              ${m.role === "assistant" && Array.isArray(m.materials) && m.materials.length ? `
                <div style="margin-top:8px;padding-top:7px;border-top:1px solid rgba(255,255,255,0.08);">
                  <div style="font-size:11px;font-weight:700;color:#6ee7b7;margin-bottom:4px;">🛒 Gerekli malzeme:</div>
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
