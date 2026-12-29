// Akış'ın üst çubuğu: ilk sekme ikinizin fotoğrafı (seçili uygulama simgesi), ötekiler renkli Fluent simgeleri (Microsoft, MIT lisansı).
import { state, escapeHtml as e } from "./state.js?v=9.48.10";
const RESIM = new Set(["haberler", "film", "oyun", "seyahat", "bilgi", "dergi"]); // icons/akis/<ad>.svg; seyahat sekmesi gelince simgesi hazır
const foto = () => `<i class="ai-foto" style="background-image:url(${state.config.appIcon === "retro" ? "icon-retro.png" : "icon-japonya.png"})"></i>`;
// Simgesi olmayan sekme (aranan konu, öteki türler) adıyla görünür.
export function sekme(acik, islev, ad, yol = "") {
  const ic = yol === "ozel" ? foto() : RESIM.has(yol) ? `<img class="ai-sim ${yol}" src="icons/akis/${yol}.svg" alt="" />` : "";
  return `<button class="${ic ? "sim" : ""}${acik ? " acik" : ""}" onclick="${islev}" aria-label="${e(ad)}"${acik ? ' aria-current="true"' : ""}>${ic || e(ad)}</button>`;
}
