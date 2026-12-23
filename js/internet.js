// JARVIS'in internet araması. Önce Gemini'nin Google araması denenir; ücretsiz katmanda o model yoksa canlı modelin araması yazıya çevrilir.
// İnternete yalnız soru gider: kişinin kayıtları, adı ve hafızası gönderilmez.
import { state } from "./state.js?v=8.48.0";
import { geminiAra } from "./gemini.js?v=8.48.0";

export const CANLI_ADRES = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=";
const istem = (soru) => `Bugün ${new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}, Türkiye saati. Google'da arayarak şu soruyu Türkçe cevapla: ${soru}
Önce cevabı ver, en çok 5 kısa cümle, süsleme ve başlık yok. Tarihi gün ve ay adıyla, saati Türkiye saatiyle yaz. Maç, konser ya da etkinlikse tarihi, saati, yeri ve varsa yayıncısını yaz.
Yalnız bulduğun bilgiyi yaz. Bulamadıysan ya da kaynaklar çelişiyorsa bunu açıkça söyle, tahmin etme.`;

const KAYNAK_URL = /^https:\/\//;
export function kaynaklar(g) {
  const l = (g?.groundingChunks || []).map(c => c?.web).filter(w => w && KAYNAK_URL.test(w.uri || "")).map(w => ({ ad: String(w.title || "Kaynak").slice(0, 40), url: String(w.uri).slice(0, 600) }));
  const tek = l.filter((x, i) => l.findIndex(y => y.ad === x.ad) === i).slice(0, 3), q = String(g?.webSearchQueries?.[0] || "").slice(0, 120);
  return q ? [...tek, { ad: `🔎 ${q}`, url: `https://www.google.com/search?q=${encodeURIComponent(q)}` }] : tek;
}

function canliAra(soru) {
  const dene = (model) => new Promise((tamam, hata) => {
    const ws = new WebSocket(CANLI_ADRES + encodeURIComponent(state.config.geminiKey));
    let metin = "", g = null, bitti = false;
    const bitir = (e) => { if (bitti) return; bitti = true; clearTimeout(sure); try { ws.close(); } catch {} if (!e && metin.trim()) tamam({ metin: metin.trim(), kaynak: kaynaklar(g) }); else hata(e || new Error("Arama boş döndü")); };
    const sure = setTimeout(() => bitir(new Error("Arama zaman aşımı")), 25000);
    ws.onopen = () => ws.send(JSON.stringify({ setup: { model: `models/${model}`, generationConfig: { responseModalities: ["AUDIO"] }, tools: [{ googleSearch: {} }], outputAudioTranscription: {} } }));
    ws.onmessage = async (ev) => {
      let m = null;
      try { m = JSON.parse(typeof ev.data === "string" ? ev.data : await ev.data.text()); } catch { return; }
      if (m.setupComplete) ws.send(JSON.stringify({ realtimeInput: { text: istem(soru) } }));
      const c = m.serverContent;
      if (c?.outputTranscription?.text) metin += c.outputTranscription.text;
      if (c?.groundingMetadata) g = c.groundingMetadata;
      if (c?.turnComplete) bitir();
    };
    ws.onerror = () => bitir(new Error("Arama bağlantısı kurulamadı"));
    ws.onclose = (e) => bitir(metin.trim() ? null : new Error(`Arama kapandı ${e.code}`));
  });
  return dene("gemini-4-live").catch(() => dene("gemini-3.8-live"));
}

// { metin, kaynak: [{ ad, url }] } döner, bulamazsa hata verir.
const bellek = new Map();
export async function internetteAra(soru) {
  soru = String(soru || "").replace(/\s+/g, " ").trim().slice(0, 300);
  if (!soru) throw new Error("Ne arayacağımı anlayamadım");
  if (!state.config.geminiKey) throw new Error("İnternette aramak için Ayarlar'a Gemini anahtarı gerekli");
  const e = bellek.get(soru);
  if (e && Date.now() - e.ts < 600000) return e.r;
  let r = null;
  try {
    const x = await geminiAra(istem(soru));
    r = { metin: x.metin, kaynak: kaynaklar(x.kunye) };
  } catch (h) {
    console.warn("Google araması:", h?.message);
    try { r = await canliAra(soru); } catch (h2) { console.warn("Canlı arama:", h2?.message); throw new Error("Şu an internete ulaşamadım"); }
  }
  r.metin = r.metin.replace(/\*\*|^#+\s*/gm, "").trim().slice(0, 1500);
  bellek.set(soru, { ts: Date.now(), r });
  return r;
}
