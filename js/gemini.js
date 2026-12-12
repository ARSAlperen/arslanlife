import { state } from "./state.js?v=3.5.3";
import { fetchWithTimeout } from "./ui.js?v=3.5.3";

export async function callGemini(parts, expectJson = false) {
  const key = (state.config.geminiKey || "").trim();
  if (!key) throw new Error("NO_KEY");
  const models = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash", "gemini-1.5-flash"];
  let lastErr = null;
  for (const model of models) {
    try {
      const body = { contents: [{ parts }] };
      if (expectJson) body.generationConfig = { responseMimeType: "application/json" };
      const r = await fetchWithTimeout(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        },
        22000
      );
      if (!r.ok) {
        lastErr = new Error(`HTTP ${r.status}`);
        continue;
      }
      const data = await r.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return text;
    } catch (e) {
      lastErr = e;
    }
  }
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
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}&pageSize=5`,
      {},
      8000
    );
    if (r.ok) {
      const data = await r.json().catch(() => ({}));
      const count = Array.isArray(data.models) ? data.models.length : 0;
      return { ok: true, state: "online", message: `Aktif${count ? "" : " (bağlı)"}` };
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
