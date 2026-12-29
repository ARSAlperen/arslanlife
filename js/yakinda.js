// Yakınımda: "en yakın Akbank ATM" gibi sorular. Google anahtarı varsa Google Haritalar, yoksa açık harita.
// Konum yalnız arama sırasında harita servisine gider; kaydedilmez, yapay zekaya gönderilmez.
import { escapeHtml as e } from "./state.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { konumAl, metre } from "./yer.js?v=9.48.10";
import { mapsKey, googleYakin, osmYakin, haritaYol } from "./gezi-kaynak.js?v=9.48.10";

let son = null; // { ne, liste, kaynak, hata }
const uzaklik = (m) => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`);
const haritadaAra = (ne) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ne)}`;
const ciz = () => { if (window.kkPanelAdi?.() === "yakinda") window.kkCiz?.(); };

export async function yakindaBul(ne) {
  son = { ne };
  window.kkPanel?.("yakinda");
  const bu = son;
  try {
    const k = await konumAl();
    let l = null, kaynak = "Google Maps";
    if (mapsKey()) l = await googleYakin(ne, k).catch(() => null);
    if (!l) { l = await osmYakin(ne, k); kaynak = "OpenStreetMap"; }
    bu.liste = l.map(x => ({ ...x, m: metre(k, x) })).sort((a, b) => a.m - b.m).slice(0, 5);
    bu.kaynak = kaynak;
  } catch (h) { bu.hata = /onum/.test(h?.message || "") ? `${h.message}.` : "Haritaya şu an ulaşamadım."; }
  if (son === bu) ciz();
  const x = bu.liste?.[0];
  if (x) return `📍 En yakın ${[x.ad, x.adres].filter(Boolean).join(", ")}: ${uzaklik(x.m)}${x.acik === false ? " (şu an kapalı görünüyor)" : ""}. ${bu.liste.length} yerlik liste ekranda açık, "Götür" düğmesi yol tarifini açar.`;
  return `📍 ${bu.hata || `Yakında "${ne}" bulamadım.`} Google Haritalar'da arama düğmesi açık ekranda.`;
}
export function yakindaYenile() { if (son) yakindaBul(son.ne); }

panelEkle("yakinda", () => {
  if (!son) return { ad: "📍 Yakınımda", ic: `<p class="mr-not">JARVIS'e "en yakın eczane" gibi sor.</p>` };
  const dis = (u, yazi, sinif) => `<a class="${sinif}" href="${e(u)}" target="_blank" rel="noopener">${yazi}</a>`;
  const govde = son.liste ? son.liste.map(x => `<div class="kk-is"><div><b>${e(x.ad)}</b><small>${e([uzaklik(x.m), x.adres, x.acik === true ? "açık" : x.acik === false ? "kapalı" : ""].filter(Boolean).join(" · "))}</small></div>${dis(haritaYol(null, x, x.m < 2000 ? "walking" : "driving"), "🧭 Götür", "kk-d dolu yk-git")}</div>`).join("") || `<p class="mr-not">Yakında bulamadım.</p>`
    : son.hata ? `<p class="mr-not">${e(son.hata)}</p>` : `<p class="mr-not">Yakınına bakıyorum…</p>`;
  return { ad: `📍 ${e(son.ne)}`, ic: `${govde}${dis(haritadaAra(son.ne), "🗺️ Google Haritalar'da ara", "kk-d tam yk-ara")}${son.liste?.length ? `<small class="mr-not">${son.kaynak}. Uzaklıklar kuş uçuşu.</small>` : ""}${son.liste || son.hata ? `<button class="kk-d tam" onclick="yakindaYenile()">Yeniden bak</button>` : ""}` };
});
