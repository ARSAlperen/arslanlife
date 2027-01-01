// Gezinme: "Hepsi" sayfası, aynı grubun ekranları arasında şerit ve yana kaydırma.
import { escapeHtml } from "./state.js?v=9.87.1";
import { ekranKullanimHaritasi } from "./veri-kasa.js?v=9.87.1";
import { isPs5EnabledForProfile } from "./ps-veri.js?v=9.87.1";

// [simge, ad, yer]. Yer aramadaki gibi: [ekran, sekme]. Yalnız ekranı yazılı olanlar şeritte de görünür.
const GRUPLAR = [
  ["Ev", [["🛒", "Liste", ["liste"]], ["🧾", "Para", ["ev"]], ["🔌", "Akıllı ev", ["akilliev"]], ["🚗", "Araç", ["ev", "arac"]], ["🪴", "Bitkiler", ["akilliev", "bitkiler"]], ["🛠️", "Usta Bob", ["ev", "ustabob"]], ["🛍️", "Satın alma", ["satinalma"]], ["💳", "Harcama", ["panel", "cuzdan"]], ["🏠", "Ev grubu", ["panel", "evgrubu"]], ["🤝", "Pazarlık", ["panel", "pazarlik"]]]],
  ["Sağlık", [["🏋️", "Spor", ["spor"]], ["🥗", "Beslenme", ["beslenme"]], ["⚖️", "Vücut", ["vucut"]], ["💊", "İlaçlar", ["araclar", "ilac"]]]],
  ["Keyif", [["⚡", "Akış", ["akis"]], ["🎬", "Film", ["film"]], ["🎵", "Müzik", ["muzik"]], ["📚", "Kitap", ["kitap"]], ["🎮", "PS5", ["ps5"]], ["🎟️", "Gişe", ["etkinlik"]], ["🎲", "Oyunlar", ["panel", "oyunlar"]], ["🎯", "Tombala", ["panel", "tombala"]], ["🎬", "Yönetmen", ["panel", "sahne"]], ["🌍", "Dünya sofrası", ["panel", "dunya"]], ["🎭", "Dışarısı", ["panel", "disari"]], ["🎓", "Ustalık", ["panel", "ustalik"]]]],
  ["Gezi", [["✈️", "Seyahat", ["seyahat"]], ["🌍", "Dünyam", ["seyahat", "dunyam"]], ["🍽️", "Mekan", ["mekan"]], ["⛅", "Hava", ["hava"]], ["🅿️", "Park yeri", ["araclar", "park"]]]],
  ["İkimiz", [["💞", "İkimiz", ["ikimiz"]], ["📅", "Takvim", ["takvim"]], ["🎁", "Özel günler", ["takvim", "ozel"]], ["🕰️", "Zaman çizgisi", ["zaman"]]]],
  ["Araçlar", [["🤖", "JARVIS", ["jarvis"]], ["🪪", "Bilgi kartları", ["araclar", "bilgi"]], ["🔎", "Tarayıcı", ["araclar", "tarayici"]], ["🎲", "Karar ver", ["araclar", "cark"]], ["📓", "Defterim", ["panel", "defter"]], ["🔒", "Kişisel", ["liste", "kisisel"]], ["⚙️", "Ayarlar", ["ayarlar"]]]]
];
let kur = null; // app.js verir: { git(yer), kardes(ekran), ekran(), engel() }
const olur = ([, , yer]) => yer[0] !== "ps5" || isPs5EnabledForProfile();
export const kardesler = (ekran) => (GRUPLAR.map(([, l]) => l.filter(x => x[2].length === 1 && olur(x))).find(l => l.some(x => x[2][0] === ekran)) || []).filter(x => !["jarvis", "ayarlar", "zaman"].includes(x[2][0]));

export function renderHepsi() {
  const box = document.getElementById("hepsi-content");
  if (!box) return;
  const sayac = ekranKullanimHaritasi();
  box.innerHTML = `<h2 class="gz-bas">Hepsi</h2>${GRUPLAR.map(([ad, l], g) => {
    const sirali = l.map((x, i) => ({ x, i, skor: sayac[x[2]?.[0]] || 0 })).filter(o => olur(o.x)).sort((a, b) => b.skor - a.skor);
    return `<div class="aj-gun">${ad}</div><div class="gz-izgara">${sirali.map(o => `<button onclick="hepsiGit(${g},${o.i})"><span>${o.x[0]}</span>${escapeHtml(o.x[1])}</button>`).join("")}</div>`;
  }).join("")}`;
}
export function hepsiGit(g, i) { const x = GRUPLAR[g]?.[1][i]; if (x) kur.git(x[2]); }

// Akış tam ekrandır, orada şerit yoktur.
export function seritCiz(ekran) {
  const el = document.getElementById("kardesSerit");
  if (!el) return;
  const l = ekran === "akis" ? [] : kardesler(ekran);
  el.classList.toggle("hidden", l.length < 2);
  el.innerHTML = l.map(([, ad, [y]]) => `<button class="${y === ekran ? "sec" : ""}" ${y === ekran ? `aria-current="page"` : `onclick="kardeseGit('${y}')"`}>${escapeHtml(ad)}</button>`).join("");
}
export const kardeseGit = (ekran) => kur.kardes(ekran);

// Kendi yana kayan bir şeyin üstünde başlayan hareket ekran değiştirmez.
const yanaKayar = (el) => {
  for (; el && el !== document.body; el = el.parentElement) {
    if (el.matches("input, textarea, select, canvas, svg, .map-box, .leaflet-container, [data-kaymaz]")) return true;
    if (el.scrollWidth > el.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
};
export function gezinmeKur(islevler) {
  kur = islevler;
  let b = null;
  document.addEventListener("touchstart", (e) => {
    const t = e.touches[0];
    // Sol kenardan başlayan hareket geri gitmektir.
    b = e.touches.length === 1 && t.clientX > 36 && !kur.engel() && kardesler(kur.ekran()).length > 1 && kur.ekran() !== "akis" && !yanaKayar(e.target) ? { x: t.clientX, y: t.clientY, an: Date.now() } : null;
  }, { passive: true });
  document.addEventListener("touchmove", (e) => { if (e.touches.length !== 1) b = null; }, { passive: true });
  document.addEventListener("touchcancel", () => { b = null; }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (!b) return;
    const t = e.changedTouches[0], dx = t.clientX - b.x, dy = Math.abs(t.clientY - b.y), sure = Date.now() - b.an;
    b = null;
    if (Math.abs(dx) < 90 || dy > Math.abs(dx) * 0.45 || sure > 650 || window.getSelection?.()?.toString()) return;
    const l = kardesler(kur.ekran()).map(x => x[2][0]).filter(x => x !== "akis"), y = l[l.indexOf(kur.ekran()) + (dx < 0 ? 1 : -1)];
    if (y) { navigator.vibrate?.(8); kur.kardes(y); }
  }, { passive: true });
}
