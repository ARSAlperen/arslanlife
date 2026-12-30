// Kaldığın yer: iPhone arkadaki uygulamayı kapatınca yeniden açılış ana sayfadan başlıyordu.
// Arkaya geçerken ekran, sekme ve kaydırma yeri telefona yazılır; açılışta oraya dönülür.
import { state } from "./state.js?v=9.60.0";

const ANAHTAR = "arslanlife_son_yer";
const SURE = 12 * 3600000; // bundan uzun ara verilince ana sayfa açılır
const kisi = () => state.config?.profile || "alperen";

// ekran() açık ekranı, sekmeler o ekranın [ayarlayıcı, değer] listesini, panel() ana sayfadaki açık pencereyi verir.
export function sonYerKur({ ekran, sekmeler, panel }) {
  const yaz = () => {
    try {
      const e = ekran();
      localStorage.setItem(ANAHTAR, JSON.stringify({ e, y: Math.round(window.scrollY), s: sekmeler[e]?.() || [], p: e === "home" ? panel() || "" : "", k: kisi(), t: Date.now() }));
    } catch {}
  };
  document.addEventListener("visibilitychange", () => { if (document.hidden) yaz(); });
  window.addEventListener("pagehide", yaz);
}

// Kayıt bir kez okunur: dönülen ekran açılışı bozarsa sonraki açılış ana sayfadan başlar.
export function sonYerOku() {
  try {
    const x = JSON.parse(localStorage.getItem(ANAHTAR));
    localStorage.removeItem(ANAHTAR);
    return x && x.k === kisi() && Date.now() - x.t < SURE ? x : null;
  } catch { return null; }
}
