import { state } from "./state.js?v=8.2.5";
import { fetchWithTimeout } from "./ui.js?v=8.2.5";

let cachedKey = "";
let discoveredModels = [];
const rateLimitedUntil = {};

function rankGeminiModel(name, preferLite = false) {
  const n = name.toLowerCase();
  // Exclude non-text/specialized models (embedding, image-gen, tts, audio, robotics, computer-use)
  if (/(embedding|imagen|veo|tts|audio|live|aqa|bisection|learnlm|robotics|computer-use|image-generation|transcribe|robotics-er)/i.test(n)) {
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
    }
    return list;
  } catch {
    return [];
  }
}

export async function callGemini(partsInput, expectJson = false, opts = {}) {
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

  const preferLite = Boolean(opts && opts.preferLite);
  const fastMode = Boolean(opts && opts.fast);
  const maxOut = Number(opts && opts.maxOutputTokens) || 0;
  const tempOpt = (opts && typeof opts.temperature === 'number') ? opts.temperature : null;
  const hasImage = parts.some(p => Boolean(p && p.inlineData));
  const reqTimeout = fastMode ? 12000 : 22000;

  // Discover exact models available for this API key (prevents HTTP 404 from retired/renamed models)
  let models = await discoverAvailableModels(key, false);
  if (models.length) {
    models = [...models].sort((a, b) => rankGeminiModel(b, preferLite) - rankGeminiModel(a, preferLite));
  } else {
    models = preferLite
      ? ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"]
      : ["gemini-2.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-2.0-flash"];
  }
  if (hasImage) {
    models = models.filter(m => !m.toLowerCase().includes("gemma"));
  }

  let lastErr = null;
  let saw404 = false;

  const tryModels = async (modelList) => {
    const now = Date.now();
    // Skip models currently in 429 cooldown first; fall back to them only if everything else fails
    const freshList = modelList.filter(m => (rateLimitedUntil[m] || 0) <= now);
    const ordered = freshList.length ? freshList : modelList;
    for (const model of ordered.slice(0, 14)) {
      try {
        const body = { contents: [{ parts }] };
        const genCfg = {};
        if (expectJson && !model.toLowerCase().includes("gemma")) genCfg.responseMimeType = "application/json";
        if (maxOut > 0) genCfg.maxOutputTokens = maxOut;
        if (tempOpt !== null) genCfg.temperature = tempOpt;
        if (Object.keys(genCfg).length) body.generationConfig = genCfg;
        const r = await fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
          },
          reqTimeout
        );
        if (!r.ok) {
          if (r.status === 404) saw404 = true;
          if (r.status === 429) rateLimitedUntil[model] = Date.now() + 90000;
          const errJson = await r.json().catch(() => ({}));
          const detail = errJson?.error?.message ? ` - ${errJson.error.message.slice(0, 80)}` : "";
          lastErr = new Error(`HTTP ${r.status}${detail}`);
          if (r.status === 403) break;
          continue;
        }
        const data = await r.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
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
  if (out) return out;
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
