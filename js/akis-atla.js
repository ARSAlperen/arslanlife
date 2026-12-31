// Akış'ta hızlı atlama: sayacı yana sürükleyince kartlar arasında gezilir, sayaca dokununca başlık listesi açılır.
import { escapeHtml } from "./state.js?v=9.81.2";

let acik = null; // açık olan liste ya da sürükleme çubuğu

export function atlaKapat() {
  if (!acik) return false;
  const vardi = acik.isConnected;
  acik.remove();
  acik = null;
  return vardi;
}

// Çubuktaki yatay konumdan kart sırası (0 ile n-1 arası).
export const atlaSira = (x, sol, genislik, n) => Math.max(0, Math.min(n - 1, Math.round((x - sol) / (genislik || 1) * (n - 1))));

function ac(kabuk, sinif, html) {
  atlaKapat();
  const el = document.createElement("div");
  el.className = sinif;
  el.innerHTML = html;
  kabuk.appendChild(el);
  return (acik = el);
}

// ayar: { kartlar, once (bugün daha önce görülen kart sayısı), simdi(), git(i), gorulen(): Set, saklanan(): Set }
// Satırlarda data-gz: basılı tutma ve kaydırma akis-hareket.js ile gazetedeki gibi çalışır.
export function atlaBagla(sayac, ayar) {
  const kabuk = sayac?.closest("#akisShell"), n = ayar.kartlar.length;
  if (!kabuk || n < 2) return;
  const no = (i) => ayar.once + i + 1, baslik = (i) => escapeHtml(ayar.kartlar[i].title || "");
  let bas = null, cubuk = null, sira = 0;

  const liste = () => {
    const simdi = ayar.simdi(), gorulen = ayar.gorulen(), saklanan = ayar.saklanan();
    const okunan = ayar.kartlar.filter((c, i) => i !== simdi && gorulen.has(c.id)).length;
    const el = ac(kabuk, "at-perde", `<div class="at-sayfa"><div class="at-ust"><b>Karta atla</b><button data-kapat>Kapat</button></div><div class="at-liste">${okunan ? `<button class="at-okunan" data-okunan>✓ ${okunan} okunan kart · <span>göster</span></button>` : ""}${ayar.kartlar.map((c, i) =>
      `<button data-i="${i}" data-gz="${escapeHtml(c.id)}" class="${i === simdi ? "simdi" : gorulen.has(c.id) ? "gorulen" : ""}"><i>${no(i)}</i><span>${baslik(i)}</span>${saklanan.has(c.id) ? "<em>🔖</em>" : ""}</button>`).join("")}</div></div>`);
    el.onclick = (e) => {
      const k = e.target.closest("[data-okunan]");
      if (k) { k.querySelector("span").textContent = el.querySelector(".at-liste").classList.toggle("hepsi") ? "gizle" : "göster"; return; }
      const d = e.target.closest("[data-i]");
      if (d) { atlaKapat(); ayar.git(Number(d.dataset.i)); }
      else if (e.target === el || e.target.closest("[data-kapat]")) atlaKapat();
    };
    // Yalnız liste kayar: scrollIntoView iPhone'da arkadaki ekranı da oynatabiliyor.
    const kutu = el.querySelector(".at-liste"), satir = el.querySelector(".simdi");
    if (satir) kutu.scrollTop = satir.offsetTop - kutu.offsetTop - (kutu.clientHeight - satir.offsetHeight) / 2;
  };

  const ciz = (x) => {
    const yol = cubuk.querySelector(".at-yol"), r = yol.getBoundingClientRect();
    sira = atlaSira(x, r.left, r.width, n);
    const oran = sira / (n - 1) * 100;
    yol.querySelector("u").style.width = `${oran}%`;
    yol.querySelector("b").style.left = `${oran}%`;
    yol.querySelector("b").textContent = no(sira);
    cubuk.querySelector(".at-onizle").innerHTML = `<span>${baslik(sira)}</span><small>${no(sira)} / ${ayar.once + n}</small>`;
  };

  sayac.onpointerdown = (e) => {
    bas = { x: e.clientX, id: e.pointerId };
    sayac.setPointerCapture?.(e.pointerId);
  };
  sayac.onpointermove = (e) => {
    if (!bas || e.pointerId !== bas.id) return;
    if (!cubuk) {
      if (Math.abs(e.clientX - bas.x) < 8) return;
      cubuk = ac(kabuk, "at-surukle", `<div class="at-yol"><u></u><b></b></div><div class="at-onizle"></div>`);
    }
    ciz(e.clientX);
  };
  sayac.onpointerup = (e) => {
    if (!bas || e.pointerId !== bas.id) return;
    bas = null;
    if (!cubuk) return liste();
    cubuk = null;
    atlaKapat();
    ayar.git(sira);
  };
  sayac.onpointercancel = () => { bas = null; if (cubuk) { cubuk = null; atlaKapat(); } };
  // Klavye ve VoiceOver dokunuşu pointer olayı göndermeden tıklar.
  sayac.onclick = (e) => { if (!e.detail) liste(); };
}

// Açık listede bir satırı tazele: okundu sayılan katlanır, saklanan işaretlenir.
export const listeAcik = () => Boolean(acik?.isConnected && acik.classList.contains("at-perde"));
export function listeSatiri(id, { okundu, saklandi } = {}) {
  const satir = [...(acik?.querySelectorAll("[data-gz]") || [])].find(x => x.dataset.gz === id);
  if (!satir) return;
  if (okundu && !satir.classList.contains("simdi")) {
    satir.classList.add("gorulen");
    const kutu = acik.querySelector(".at-liste"), n = kutu.querySelectorAll(".gorulen").length;
    let k = kutu.querySelector("[data-okunan]");
    if (!k) { k = document.createElement("button"); k.className = "at-okunan"; k.dataset.okunan = ""; kutu.prepend(k); }
    k.innerHTML = `✓ ${n} okunan kart · <span>${kutu.classList.contains("hepsi") ? "gizle" : "göster"}</span>`;
  }
  if (saklandi !== undefined) { satir.querySelector("em")?.remove(); if (saklandi) satir.insertAdjacentHTML("beforeend", "<em>🔖</em>"); }
}
