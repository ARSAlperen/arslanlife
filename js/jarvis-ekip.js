// JARVIS'in ekibi: uzmanlara soru iletir, cevabı getirir; kişinin rutinlerini tutar.
import { state } from "./state.js?v=8.25.0";
import { askDytMia, getProfileGoal } from "./beslenme.js?v=8.25.0";
import { sendSporCoachMessage } from "./spor.js?v=8.25.0";
import { sendBobMessage, getActiveProject } from "./ustabob.js?v=8.25.0";
import { djSoyle } from "./dinle.js?v=8.25.0";

let bildir = () => {};
export const ekipHook = (cb) => { bildir = cb; };

// Her uzman kendi sohbetine de yazar, yani soru orada kaldığı yerden sürer.
const sonCevap = (l, rol, bas) => { const m = [...(l || [])].reverse().find(x => x.role !== "user"); return m && m.role === rol && Number(m.at || m.ts) >= bas ? m.text : ""; };
export const UZMAN = {
  koc: () => (getProfileGoal().pregnant
    ? { ad: "Fzt. Dre", ikon: "🤸‍♀️", ekran: "spor", alan: "gebelikte hareket, ağrı, duruş", sor: kocaSor }
    : { ad: "Koç Jr", ikon: "🏋️", ekran: "spor", alan: "antrenman programı, teknik, ağırlık, plato", sor: kocaSor }),
  mia: () => ({ ad: "Dyt. Mia", ikon: "🥗", ekran: "beslenme", alan: "ne yiyeyim, makro, vitamin, diyet tavsiyesi", async sor(q, t) { await askDytMia(q); return sonCevap(state.spor.nutrition.miaChat, "assistant", t); } }),
  bob: () => ({ ad: "Usta Bob", ikon: "🔧", ekran: "ev", alan: "tamirat, tadilat, montaj", async sor(q, t) { await sendBobMessage(q); return sonCevap(getActiveProject().messages, "assistant", t); } }),
  dj: () => ({ ad: "DJ", ikon: "🎧", ekran: "muzik", alan: "hazır listeyi değiştirme (şunu çıkar, daha hareketli olsun)", async sor(q) {
    if (!state.music.lastRecs?.length) throw new Error("DJ'in değiştirebileceği hazır bir liste yok");
    return djSoyle(q);
  } })
};
async function kocaSor(q, t) { await sendSporCoachMessage(q); return sonCevap(state.spor.coachChat, "coach", t); }

export async function uzmanaSor(k, soru) {
  const u = UZMAN[k](), bas = Date.now();
  bildir(`${u.ikon} ${u.ad} bakıyor…`);
  try {
    const c = String(await u.sor(soru, bas) || "").replace(/\*\*|^#+\s*/gm, "").trim();
    if (!c || c.startsWith("⚠️")) throw new Error(`${u.ad} şu an cevap veremedi`);
    return { ad: u.ad, ikon: u.ikon, ekran: u.ekran, cevap: c.slice(0, 2000) };
  } finally { bildir(""); }
}

// ---- rutinler: kişi adını söyleyince JARVIS "yap" tarifini uygular ----
const HAZIR = () => (state.config.profile === "zeynep" ? [
  { id: "r1", ad: "Günaydın", yap: "Bugünün havasını, etkinliklerimi ve bana düşen işleri kısaca söyle." },
  { id: "r2", ad: "İyi geceler", yap: "Bugün bitenleri ve kalan işleri tek cümlede söyle. Bana ya da ikimize ait, tekrarlamayan kalan işleri yarına taşı. Yarının havasını ve ilk etkinliğini söyle." }
] : [
  { id: "r1", ad: "İşe gidiyorum", yap: "Yolun havasını, bugünün etkinliklerini ve en önemli 3 işimi kısaca söyle. Sonra hareketli yol müziği hazırla." },
  { id: "r2", ad: "Spora gidiyorum", yap: "Bugünün antrenman programını ve bugünkü proteinimi tek cümlede söyle, sonra tempolu müzik hazırla." },
  { id: "r3", ad: "İyi geceler", yap: "Bugün bitenleri ve kalan işleri tek cümlede söyle. Bana ya da ikimize ait, tekrarlamayan kalan işleri yarına taşı. Yarının havasını ve ilk etkinliğini söyle." }
]);
export const rutinler = () => (Array.isArray(state.jarvis?.rutinler) ? state.jarvis.rutinler : HAZIR());
