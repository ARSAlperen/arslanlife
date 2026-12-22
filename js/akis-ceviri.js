// İngilizce gelen bilim kartlarını telefonda Türkçeye çevirir (derleyicinin Gemini anahtarı yokken). Ekran çizmez.
import { state } from "./state.js?v=8.40.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.40.0";

const DEPO = "arslanlife_akis_ceviri";
const kisa = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const yabanci = (c) => (c.dil === "en" || (!c.dil && c.source === "ScienceDaily")) && !c.ai;
const aiVar = () => Boolean(state.config?.geminiKey);
let kayit = null, calisiyor = false;
function ceviriler() {
  if (!kayit) { try { kayit = JSON.parse(localStorage.getItem(DEPO)) || {}; } catch { kayit = {}; } }
  return kayit;
}

export function turkcesi(c) { const t = ceviriler()[c.id]; return t ? { ...c, ...t, dil: "tr" } : c; }
// Çevirisi yolda olan kart hazır olana kadar akışa girmez; anahtar yoksa İngilizce hali görünür.
export const okunurMu = (c) => !yabanci(c) || !aiVar() || Boolean(ceviriler()[c.id]);

export async function akisCevir(kartlar) {
  if (calisiyor || !aiVar()) return;
  calisiyor = true;
  try {
    const l = kartlar.filter(c => yabanci(c) && !ceviriler()[c.id]).slice(0, 12);
    if (!l.length) return;
    const istem = `Bu bilim haberlerini akıcı, sade Türkçeye çevirip kısalt. Metinde olmayan bilgi ekleme, "olabilir" gibi ihtimal sözlerini koru.
Her biri için: i, title (en çok 10 kelime), summary (1-2 cümle), highlights (2-3 kısa madde), deep (4-5 cümle), tags (2-3 Türkçe etiket).
SADECE JSON: {"l":[{"i":0,"title":"","summary":"","highlights":[""],"deep":"","tags":[""]}]}
${JSON.stringify(l.map((c, i) => ({ i, t: c.title, m: kisa(c.deep || c.summary, 900) })))}`;
    const r = extractJsonObject(await callGemini([{ text: istem }], true, { maxOutputTokens: 7000, temperature: 0.4, quick: true }));
    const yeni = {};
    (r?.l || []).forEach(x => {
      const c = l[x.i];
      if (c && x.title && x.summary) yeni[c.id] = { title: kisa(x.title, 120), summary: kisa(x.summary, 320), highlights: (x.highlights || []).map(h => kisa(h, 200)).slice(0, 4), deep: kisa(x.deep || x.summary, 1300), tags: (x.tags || []).map(t => kisa(t, 24).toLowerCase()).slice(0, 3), icebreaker: "" };
    });
    const duran = new Set(kartlar.map(c => c.id));
    kayit = { ...Object.fromEntries(Object.entries(ceviriler()).filter(([k]) => duran.has(k))), ...yeni };
    localStorage.setItem(DEPO, JSON.stringify(kayit));
  } catch (e) {
    console.warn("Akış çevirisi:", e);
  } finally {
    calisiyor = false;
  }
}
