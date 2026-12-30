import { state } from "./state.js?v=9.68.0";
import { fetchWithTimeout } from "./ui.js?v=9.68.0";
import { kotaSay, kotaDoldu, kotaAz } from "./kota.js?v=9.68.0";
import { KONU_KURALI } from "./suzgec.js?v=9.68.0";

let cachedKey = "";
let discoveredModels = [];
const MODEL_CACHE_KEY = "arslanlife_gemini_modeller";
const MODEL_CACHE_MS = 24 * 3600 * 1000;
const rateLimitedUntil = {};

function rankGeminiModel(name, preferLite = false) {
  const n = name.toLowerCase();
  // Exclude non-text/specialized models (embedding, image-gen, tts, audio, robotics, computer-use)
  if (/(embedding|imagen|veo|tts|audio|live|aqa|bisection|learnlm|robotics|computer-use|image|omni|banana|lyria|antigravity|deep-research|transcribe|robotics-er)/i.test(n)) {
    return -1;
  }
  let score = 100;
  const isLite = n.includes("lite");
  const isGemma = n.includes("gemma");
  if (preferLite) {
    // High-quota models (500 RPD Flash-Lite, 14.4K RPD Gemma) first for lightweight tasks like music
    if (isLite) score += 140;
    else if (isGemma) score += 90;
    else if (n.includes("flash")) score += 30;
    else if (n.includes("pro")) score += 5;
  } else {
    if (n.includes("flash")) score += 50;
    if (isLite) score -= 5;
    if (n.includes("pro")) score += 20;
    if (isGemma) score -= 40;
  }
  const vm = n.match(/(?:gemini|gemma)-(\d+(?:\.\d+)?)/);
  if (vm) score += parseFloat(vm[1]) * 15;
  if (/(preview|exp|experimental)/.test(n)) score -= 3;
  return score;
}

async function discoverAvailableModels(key, force = false) {
  if (!force && cachedKey === key && discoveredModels.length) {
    return discoveredModels;
  }
  if (!force && !cachedKey) {
    // Son 24 saatte bulunan liste: uygulama her açılışta bir istek beklemesin.
    try {
      const saved = JSON.parse(localStorage.getItem(MODEL_CACHE_KEY) || "null");
      if (saved?.list?.length && Date.now() - saved.ts < MODEL_CACHE_MS) {
        cachedKey = key;
        discoveredModels = saved.list;
        return discoveredModels;
      }
    } catch {}
  }
  try {
    const r = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}&pageSize=100`,
      {},
      10000
    );
    if (!r.ok) return [];
    const data = await r.json();
    const list = (data.models || [])
      .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
      .map(m => String(m.name || "").replace(/^models\//, ""))
      .map(name => ({ name, score: rankGeminiModel(name) }))
      .filter(x => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map(x => x.name);

    if (list.length) {
      cachedKey = key;
      discoveredModels = list;
      try { localStorage.setItem(MODEL_CACHE_KEY, JSON.stringify({ ts: Date.now(), list })); } catch {}
    }
    return list;
  } catch {
    return [];
  }
}

// JARVIS kapısının deneyeceği modeller: iki hafif, bir büyük (bildirim/jarvis.js).
export function geminiModeller() {
  const l = discoveredModels.filter(m => /^gemini-/.test(m)), hafif = l.filter(m => /flash-lite/.test(m)), buyuk = l.filter(m => /flash/.test(m) && !/lite/.test(m));
  return hafif.length ? [...hafif.slice(0, 2), ...buyuk.slice(0, 1)] : [];
}

// Model listesini önceden hazırlar; ilk soru beklemeden gider.
export function warmGemini() {
  const key = (state.config.geminiKey || "").trim();
  if (key) discoverAvailableModels(key).catch(() => {});
}

// Kısa sohbet cevabında uzun "düşünme" süresini kısar. Ayar modele göre değişir.
function quickThinking(model) {
  const n = model.toLowerCase();
  if (/gemini-2\.5-flash/.test(n)) return { thinkingBudget: 0 };
  if (/gemini-3(\.\d+)?-flash/.test(n) && !n.includes("lite")) return { thinkingLevel: "low" };
  return null;
}

const replyText = (data) => (data?.candidates?.[0]?.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join("");

// Cevabı parça parça okur; her parçada onText(o ana kadarki metin) çağrılır.
async function streamGemini(model, key, body, timeoutMs, onText) {
  const ctrl = new AbortController();
  let timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const alive = () => { clearTimeout(timer); timer = setTimeout(() => ctrl.abort(), timeoutMs); };
  let text = "";
  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctrl.signal }
    );
    if (!r.ok) return { r, text };
    const reader = r.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    const take = (line) => {
      if (!line.startsWith("data:")) return;
      try {
        const piece = replyText(JSON.parse(line.slice(5)));
        if (piece) { text += piece; onText(text); }
      } catch {}
    };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      alive();
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      lines.forEach(take);
    }
    take(buf);
    return { r, text };
  } catch (e) {
    if (text) return { r: { ok: true }, text: text + "… (bağlantı koptu)" };
    throw e?.name === "AbortError" ? new Error("İstek zaman aşımına uğradı. İnternet bağlantını kontrol et.") : e;
  } finally {
    clearTimeout(timer);
  }
}

// opts: preferLite, fast, maxOutputTokens, temperature, quick (az düşün), onText (akışlı cevap)
// Bağlantıdaki sayfayı Gemini okur (url_context). Ücretli, girişli sayfa ve YouTube okunamaz.
export async function geminiLinkOku(url) {
  const key = (state.config.geminiKey || "").trim();
  if (!key) throw new Error("NO_KEY");
  const models = [...(await discoverAvailableModels(key, false))].filter(m => /^gemini-/.test(m)).sort((a, b) => rankGeminiModel(b, true) - rankGeminiModel(a, true)).slice(0, 3);
  let son = null;
  for (const model of models.length ? models : ["gemini-2.5-flash"]) {
    try {
      const r = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: `Şu sayfayı oku ve Türkçe özetle: ${url}\nTarifse porsiyonu, bütün malzemeleri miktarıyla ve yapılışını yaz. Etkinlik, randevu ya da ürünse ad, tarih, saat, yer ve fiyatı yaz. Sayfada olmayanı uydurma. Sayfayı okuyamadıysan yalnız OKUNAMADI yaz.` }] }], tools: [{ url_context: {} }] })
      }, 25000);
      if (!r.ok) { son = new Error(`HTTP ${r.status}`); continue; }
      const t = replyText(await r.json());
      if (t && !/^\W*OKUNAMADI/.test(t)) return t.slice(0, 5000);
      son = new Error("OKUNAMADI");
    } catch (e) { son = e; }
  }
  throw son || new Error("OKUNAMADI");
}

// Arama aracı bu anahtarda kapalıysa üçüncü yol: Gemini'nin sayfa okuması (ücretsiz katmanda açık) herkese açık haber ve Vikipedi aramasını okur.
export async function geminiSayfadanAra(soru, istem) {
  const key = (state.config.geminiKey || "").trim(), q = encodeURIComponent(soru.slice(0, 150));
  if (!key) throw new Error("NO_KEY");
  const url = [`https://news.google.com/rss/search?q=${q}&hl=tr&gl=TR&ceid=TR:tr`, `https://tr.wikipedia.org/w/index.php?search=${q}`];
  // Önce hafif modeller: ücretsiz günlük hakları büyük modellerinkinden çok daha geniş.
  const l = (await discoverAvailableModels(key, false)).filter(m => /^gemini-/.test(m)).sort((a, b) => rankGeminiModel(b, true) - rankGeminiModel(a, true)).slice(0, 3);
  let son = null;
  for (const model of l.length ? l : ["gemini-3.5-flash-lite"]) {
    try {
      const r = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: `${istem}\nGoogle araman yok. Şu iki sayfayı oku ve yalnız orada yazana dayan: ${url.join(" ve ")}\nHaberin tarihine bak, eskiyse söyle. Sayfalarda cevap yoksa yalnız BULUNAMADI yaz.${KONU_KURALI}` }] }], tools: [{ url_context: {} }] })
      }, 15000);
      if (!r.ok) { son = new Error(`${model.replace("gemini-", "")}: ${await hataNedeni(r)}`); continue; }
      const d = await r.json(), metin = replyText(d), k = d?.candidates?.[0]?.urlContextMetadata?.urlMetadata || [];
      if (!k.some(x => /SUCCESS/.test(x?.urlRetrievalStatus || ""))) { son = new Error("sayfa açılmadı"); continue; }
      if (!metin || /^\W*BULUNAMADI/.test(metin)) throw Object.assign(new Error("sayfalarda yok"), { bitti: true });
      return { metin, kaynak: [{ ad: "Google Haberler", url: `https://news.google.com/search?q=${q}&hl=tr&gl=TR&ceid=TR:tr` }] };
    } catch (e) { son = e; if (e?.bitti) break; }
  }
  throw son || new Error("sayfa okunamadı");
}

// Google araması yapan soru. Ücretsiz katmanda aramayı 2.5 modelleri yapar, o yüzden önce onlar denenir.
// Aramadan yazılmış cevap kabul edilmez: künyesi (groundingMetadata) boşsa sıradaki modele geçilir.
let aramaKapali = 0, aramaNeden = "";
// Hatanın kısa nedeni: ekran görüntüsünden anlaşılsın diye kod ve aşılan sınır yazılır. Google'ın tam metni ve anahtar gösterilmez.
async function hataNedeni(r) {
  let e = null;
  try { e = (await r.json())?.error; } catch {}
  const v = (e?.details || []).flatMap(d => d?.violations || [])[0], sinir = v?.quotaValue ?? String(e?.message || "").match(/limit: (\d+)/)?.[1];
  return `${r.status}${e?.status ? ` ${String(e.status).slice(0, 30)}` : ""}${sinir != null ? `, sınır ${String(sinir).slice(0, 8)}` : ""}`;
}
export async function geminiAra(istem) {
  const key = (state.config.geminiKey || "").trim();
  if (!key) throw new Error("NO_KEY");
  if (Date.now() < aramaKapali) throw new Error(aramaNeden || "Arama kapalı");
  const l = (await discoverAvailableModels(key, false)).filter(m => /^gemini-/.test(m)), iki = l.filter(m => /^gemini-2\.5-flash(-lite)?$/.test(m)).sort((a, b) => b.length - a.length);
  let son = null, red = 0;
  const sira = [...(iki.length ? iki : ["gemini-2.5-flash-lite"]), ...l.filter(m => !iki.includes(m) && /flash-lite/.test(m)).slice(0, 1)];
  for (const model of sira) {
    try {
      const r = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: istem + KONU_KURALI }] }], tools: [{ google_search: {} }] })
      }, 15000);
      if (!r.ok) { const n = await hataNedeni(r); if (!son || /2\.5/.test(model)) son = new Error(`${model.replace("gemini-", "")}: ${n}`); red++; continue; }
      const d = await r.json(), metin = replyText(d), kunye = d?.candidates?.[0]?.groundingMetadata;
      if (metin && (kunye?.webSearchQueries?.length || kunye?.groundingChunks?.length)) return { metin, kunye };
      son = new Error("Arama yapılmadı");
    } catch (e) { son = e; }
  }
  // Bu anahtarda arama açık değilse yarım saat boyunca doğrudan yedek yola gidilir, kişi beklemez.
  if (red === sira.length) { aramaKapali = Date.now() + 1800000; aramaNeden = son?.message || ""; }
  throw son || new Error("Arama yapılamadı");
}

export async function callGemini(partsInput, expectJson = false, opts = {}) {
  // callGemini(prompt, { fast: true }) çağrısında ayarlar ikinci sırada gelir.
  if (expectJson && typeof expectJson === "object" && !expectJson.base64) {
    opts = expectJson;
    expectJson = Boolean(opts.json);
  }
  const key = (state.config.geminiKey || "").trim();
  if (!key) throw new Error("NO_KEY");

  // Normalize flexible call signatures into Gemini REST parts[]
  let parts = partsInput;
  if (typeof partsInput === "string") {
    parts = [{ text: partsInput }];
    if (expectJson && typeof expectJson === "object" && expectJson.base64) {
      parts.push({ inlineData: { mimeType: expectJson.mimeType || "image/jpeg", data: expectJson.base64 } });
      expectJson = true;
    }
  } else if (partsInput && !Array.isArray(partsInput) && typeof partsInput === "object") {
    parts = [];
    if (partsInput.prompt) parts.push({ text: String(partsInput.prompt) });
    if (partsInput.imageBase64) {
      parts.push({ inlineData: { mimeType: partsInput.imageMime || "image/jpeg", data: partsInput.imageBase64 } });
    }
    expectJson = true;
  }

  // Sanitize & validate every part so malformed or empty inlineData never triggers HTTP 400
  if (!Array.isArray(parts)) parts = [];
  parts = parts.map(p => {
    if (typeof p === "string") return { text: p };
    if (p && typeof p === "object" && p.inlineData) {
      let rawData = String(p.inlineData.data || "").trim();
      if (rawData.startsWith("data:")) rawData = rawData.split(",")[1] || "";
      rawData = rawData.replace(/\s+/g, "");
      if (!rawData) return null;
      return { inlineData: { mimeType: p.inlineData.mimeType || "image/jpeg", data: rawData } };
    }
    if (p && typeof p === "object" && typeof p.text === "string" && p.text.trim()) {
      return { text: p.text };
    }
    return null;
  }).filter(Boolean);
  if (!parts.length) throw new Error("Görsel veya metin hazırlanamadı, tekrar dene.");
  const sonMetin = parts.findLastIndex(p => p.text);
  if (sonMetin >= 0) parts[sonMetin] = { text: parts[sonMetin].text + KONU_KURALI };

  // Düğmesiz akıllı yönlendirme: kısa günlük komutlar hızlı/kotası bol modele, uzun analiz/plan/karşılaştırma ve fotoğraf güçlü modele gider; kota azalınca otomatik Flash'a düşer.
  const toplamMetin = parts.filter(p => p.text).map(p => p.text).join(" ");
  const karmasikMi = toplamMetin.length > 260 || /\b(analiz|karşılaştır|kıyasla|planla|strateji|neden|özetle|program|bütçe|hesapla|kapsamlı|detaylı|matris|senaryo)\b/i.test(toplamMetin);
  const preferLite = opts?.zor ? false : typeof opts?.preferLite === "boolean" ? opts.preferLite : (!parts.some(p => p.inlineData) && !karmasikMi);
  const fastMode = Boolean(opts && opts.fast);
  const maxOut = Number(opts && opts.maxOutputTokens) || 0;
  const tempOpt = (opts && typeof opts.temperature === 'number') ? opts.temperature : null;
  const quick = Boolean(opts && opts.quick);
  const onText = opts && typeof opts.onText === "function" ? opts.onText : null;
  const hasImage = parts.some(p => Boolean(p && p.inlineData));
  const reqTimeout = Number(opts?.sure) || (fastMode ? 12000 : 22000);

  const enGec = Number(opts?.toplam) ? Date.now() + Number(opts.toplam) : 0; // bütün modellerin denemesi birlikte bu süreyi geçmez

  // Discover exact models available for this API key (prevents HTTP 404 from retired/renamed models)
  let models = await discoverAvailableModels(key, false);
  if (models.length) {
    models = [...models].sort((a, b) => rankGeminiModel(b, preferLite) - rankGeminiModel(a, preferLite));
    // Büyük modelin günlük hakkı azaldıysa sona alınır; hafif model işi sürdürür.
    if (!hasImage) models = [...models.filter(m => !kotaAz(m)), ...models.filter(kotaAz)];
  } else {
    models = preferLite
      ? ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"]
      : ["gemini-2.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-2.0-flash"];
  }
  if (hasImage) {
    models = models.filter(m => !m.toLowerCase().includes("gemma"));
  }

  let lastErr = null;
  let saw404 = false, ilkMetin = "";

  const tryModels = async (modelList) => {
    const now = Date.now();
    // Skip models currently in 429 cooldown first; fall back to them only if everything else fails
    const freshList = modelList.filter(m => (rateLimitedUntil[m] || 0) <= now);
    const ordered = freshList.length ? freshList : modelList;
    const sira = ordered.slice(0, 14);
    let bozuk = 0;
    while (sira.length) {
      if (enGec && enGec - Date.now() < 3000) break;
      const model = sira.shift();
      kotaSay(model);
      try {
        const send = async (thinking) => {
          const body = { contents: [{ parts }] };
          const genCfg = {};
          if (expectJson && !model.toLowerCase().includes("gemma")) genCfg.responseMimeType = "application/json";
          // Düşünme payı da çıktı sınırından düşer, cevap yarım kalmasın.
          if (maxOut > 0) genCfg.maxOutputTokens = maxOut + (thinking?.thinkingLevel ? 1024 : 0);
          if (tempOpt !== null) genCfg.temperature = tempOpt;
          if (thinking) genCfg.thinkingConfig = thinking;
          if (Object.keys(genCfg).length) body.generationConfig = genCfg;
          if (onText) return streamGemini(model, key, body, reqTimeout, onText);
          const r = await fetchWithTimeout(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body)
            },
            enGec ? Math.min(reqTimeout, Math.max(3000, enGec - Date.now())) : reqTimeout
          );
          return { r, text: r.ok ? replyText(await r.json()) : "" };
        };
        const thinking = quick ? quickThinking(model) : null;
        let { r, text } = await send(thinking);
        if (r.status === 400 && thinking) ({ r, text } = await send(null));
        if (!r.ok) {
          if (r.status === 404) saw404 = true;
          const errJson = await r.json().catch(() => ({}));
          // Günlük hak bittiyse bir saat, dakikalık sınırsa bir buçuk dakika bu modele gidilmez.
          if (r.status === 429 && /PerDay/i.test(JSON.stringify(errJson))) kotaDoldu(model, errJson);
          if (r.status === 429) rateLimitedUntil[model] = Date.now() + (/PerDay/i.test(JSON.stringify(errJson)) ? 3600000 : 90000);
          const detail = errJson?.error?.message ? ` - ${errJson.error.message.slice(0, 80)}` : "";
          lastErr = new Error(`HTTP ${r.status}${detail}`);
          if (r.status === 403) break;
          continue;
        }
        if (text && expectJson && !onText && !bozuk && sira.length) {
          // Hafif model JSON'u bozduysa iş bir kez büyük modele geçer; o da bozarsa çağıran karar verir.
          try { extractJsonObject(text); } catch {
            bozuk++;
            ilkMetin = text;
            lastErr = new Error("Cevap okunamadı");
            const buyuk = sira.findIndex(m => /flash/.test(m) && !/lite/.test(m));
            if (buyuk > 0) sira.unshift(...sira.splice(buyuk, 1));
            continue;
          }
        }
        if (text) return text;
      } catch (e) {
        lastErr = e;
      }
    }
    return null;
  };

  let out = await tryModels(models);
  if (!out && saw404) {
    const fresh = await discoverAvailableModels(key, true);
    if (fresh.length) out = await tryModels(fresh);
  }
  if (out || ilkMetin) return out || ilkMetin;
  throw lastErr || new Error("Gemini yanıt vermedi");
}

export function extractJsonObject(text) {
  try { return JSON.parse(text); } catch {}
  const m = text.match(/\{[\s\S]*\}/);
  if (m) return JSON.parse(m[0]);
  const arrM = text.match(/\[[\s\S]*\]/);
  if (arrM) return JSON.parse(arrM[0]);
  throw new Error("JSON çözümlenemedi");
}

export async function testGeminiKey(keyOverride = null) {
  const key = (keyOverride ?? state.config.geminiKey ?? "").trim();
  if (!key) return { ok: false, state: "missing", message: "Anahtar girilmedi" };
  try {
    const r = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}&pageSize=100`,
      {},
      8000
    );
    if (r.ok) {
      const data = await r.json().catch(() => ({}));
      const valid = (data.models || [])
        .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
        .map(m => String(m.name || "").replace(/^models\//, ""))
        .map(name => ({ name, score: rankGeminiModel(name) }))
        .filter(x => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map(x => x.name);
      if (valid.length) {
        cachedKey = key;
        discoveredModels = valid;
        return { ok: true, state: "online", message: `Aktif (${valid[0]})` };
      }
      return { ok: false, state: "error", message: "Uygun generateContent modeli bulunamadı" };
    }
    const errData = await r.json().catch(() => ({}));
    const detail = errData?.error?.message || `HTTP ${r.status}`;
    return { ok: false, state: "error", message: `Hata (${r.status}): ${detail.slice(0, 60)}` };
  } catch (e) {
    return { ok: false, state: "error", message: e.message || "Bağlantı hatası" };
  }
}

export async function testTmdbKey(keyOverride = null) {
  const key = (keyOverride ?? state.config.tmdbKey ?? "").trim();
  if (!key) return { ok: false, state: "missing", message: "Anahtar girilmedi" };
  try {
    const r = await fetchWithTimeout(
      `https://api.themoviedb.org/3/configuration?api_key=${encodeURIComponent(key)}`,
      {},
      8000
    );
    if (r.ok) return { ok: true, state: "online", message: "Aktif" };
    return { ok: false, state: "error", message: `Geçersiz anahtar (HTTP ${r.status})` };
  } catch (e) {
    return { ok: false, state: "error", message: e.message || "Bağlantı hatası" };
  }
}
