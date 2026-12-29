// Akış'ın dili: TR ya da EN. EN'de dünya basını kendi metniyle gelir; Türkçe kartları Gemini çevirir (sıradaki altı kart, telefonda saklanır).
// Yalnız kartın metni değişir: konu öğrenme, sıralama ve arşiv hep Türkçe karttan yürür.
import { state } from "./state.js?v=9.48.10";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";

const SECIM = "arslanlife_akis_dil", DEPO = "arslanlife_akis_en";
const kisa = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
let secili = null, metinler = null, mesgul = false;
export const dil = () => (secili ||= (() => { try { return localStorage.getItem(SECIM) === "en" ? "en" : "tr"; } catch { return "tr"; } })());
export function dilSec(d) { secili = d === "en" ? "en" : "tr"; try { localStorage.setItem(SECIM, secili); } catch {} }
const tum = () => (metinler ||= (() => { try { return JSON.parse(localStorage.getItem(DEPO)) || {}; } catch { return {}; } })());

// Kartın İngilizce metni: önce haberin aslı, yoksa çevirisi, o da yoksa null.
const enMetni = (c) => c.en || (c.dil === "en" ? { title: c.title, summary: c.summary, deep: c.deep, highlights: c.highlights } : tum()[c.id] || null);
export function dildeGoster(c) {
  if (!c || c.video || dil() !== "en") return c;
  const t = enMetni(c);
  return t ? { ...c, ...t, highlights: t.highlights || [], timeline: [], liste: [], kim: [], why: "", icebreaker: "", glossary: [], devami: "", fark: "", dil: "en" } : { ...c, enYok: 1 };
}

// Verilen kartlardan İngilizcesi olmayan ilk altısını çevirir; çevrilen kart kimliklerini döndürür.
export async function ingilizceHazirla(kartlar) {
  const l = kartlar.filter(c => c && !c.video && !enMetni(c)).slice(0, 6);
  if (!l.length || mesgul || dil() !== "en" || !state.config?.geminiKey) return [];
  mesgul = true;
  try {
    const r = extractJsonObject(await callGemini([{ text: `Translate these Turkish cards into clear, natural English at B2 level, the way a good newspaper would write. Do not add anything that is not in the text; keep words of doubt such as "allegedly".
For each: i, title (at most 12 words), summary (1-2 sentences), deep (the full text, at most 6 sentences).
ONLY JSON: {"l":[{"i":0,"title":"","summary":"","deep":""}]}
${JSON.stringify(l.map((c, i) => ({ i, t: c.title, s: kisa(c.summary, 340), d: kisa(c.deep, 900) })))}` }], true, { maxOutputTokens: 5000, temperature: 0.3, quick: true }));
    const yeni = {};
    (Array.isArray(r?.l) ? r.l : []).forEach(x => { const c = l[x?.i]; if (c && x.title && x.summary) yeni[c.id] = { title: kisa(x.title, 130), summary: kisa(x.summary, 360), deep: kisa(x.deep, 1400) }; });
    metinler = Object.fromEntries([...Object.entries(tum()), ...Object.entries(yeni)].slice(-150));
    try { localStorage.setItem(DEPO, JSON.stringify(metinler)); } catch (e) { console.warn("Akış İngilizcesi:", e); }
    return Object.keys(yeni);
  } finally { mesgul = false; }
}
