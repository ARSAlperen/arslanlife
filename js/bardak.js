// Günün kokteyli: su, protein, hareket ve uyku tek bardakta katman olur; ad ve ipucu o anki doluluktan çıkar.
// Uygulamaya adım sayısı gelmediği için dördüncü katman hareket süresidir (antrenman ya da kısa hareketler).
import { state, todayISO } from "./state.js?v=9.48.10";
import { getDayNutrition, gunHedefi, getProfileGoal } from "./beslenme.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";

const tr = (n, k = 0) => Number(n || 0).toLocaleString("tr-TR", { maximumFractionDigits: k });
// Katmanlar alttan üste; renk adı günün adında kullanılır.
const KAT = {
  su: { ad: "Su", renk: "#4fb7e8", soz: "Mavi" }, protein: { ad: "Protein", renk: "#f08a5d", soz: "Turuncu" },
  hareket: { ad: "Hareket", renk: "#8bd17c", soz: "Yeşil" }, uyku: { ad: "Uyku", renk: "#8f7be8", soz: "Mor" }
};
export function bardakVeri(iso = todayISO()) {
  const { totals: t } = getDayNutrition(iso), h = gunHedefi(iso), hafif = Boolean(getProfileGoal().hafif);
  const u = Number(state.spor.sleep?.logs?.[iso]?.hours) || 0, uh = Number(state.spor.sleep?.targetHours) || 7.5;
  const s = (state.spor.history || []).filter(x => x && !x.deleted && x.date === iso), dk = s.reduce((a, x) => a + (Number(x.durationMin) || 0), 0), hedefDk = hafif ? 15 : 40;
  const bol = (v, m) => (m > 0 ? Math.max(0, Math.min(1, v / m)) : 0);
  return [
    { k: "su", o: bol(t.waterMl, h.waterMl || 2000), deger: `${tr(t.waterMl / 1000, 1)} / ${tr((h.waterMl || 2000) / 1000, 1)} L`, kalan: Math.max(0, (h.waterMl || 2000) - t.waterMl) },
    { k: "protein", o: bol(t.protein, h.protein), deger: `${tr(t.protein)} / ${tr(h.protein)} g`, kalan: Math.max(0, (h.protein || 0) - t.protein) },
    { k: "hareket", o: s.length ? Math.max(0.35, bol(dk, hedefDk)) : 0, deger: s.length ? `${tr(dk)} dk` : "henüz yok", kalan: Math.max(0, hedefDk - dk) },
    { k: "uyku", o: bol(u, uh), deger: u ? `${Math.floor(u)} sa ${Math.round(u % 1 * 60)} dk` : "kayıt yok", kalan: Math.max(0, uh - u) }
  ].map(x => ({ ...x, ...KAT[x.k], hafif }));
}
export const bardakDolu = (l) => l.reduce((a, x) => a + x.o, 0) / 4;
export function bardakAdi(l, tarih = new Date()) {
  const gun = tarih.toLocaleDateString("tr-TR", { weekday: "long" }), d = bardakDolu(l), en = [...l].sort((a, b) => b.o - a.o)[0];
  return d >= 0.97 ? `Gökkuşağı ${gun}` : d < 0.05 ? `Boş Bardak ${gun}` : `${en.soz} ${gun}`;
}
// Eksiği en kolay kapanan ölçü söylenir. Uyku geçmişe aittir, gün içinde istenmez.
export function bardakIpucu(l, saat = new Date().getHours()) {
  const b = Object.fromEntries(l.map(x => [x.k, x])), eksik = ["su", "protein", "hareket"].map(k => b[k]).filter(x => x.o < 0.97).sort((x, y) => x.o - y.o);
  if (!eksik.length) return b.uyku.o < 0.6 ? "Bardak doldu. Bu gece erken yatarsan yarınki daha koyu başlar." : "Bardak taştı, bugünlük tamamsın.";
  if (saat >= 22) return "Geç oldu, bardak böyle de güzel. Yarın yeniden dolar.";
  const x = eksik.find(e => !(e.k === "hareket" && saat >= 21)) || eksik[0];
  if (x.k === "su") return x.kalan <= 300 ? "Bir bardak su, mavi katmanı tamamlar." : `Şimdi bir bardak su iç. Bugünden ${tr(x.kalan / 1000, 1)} litre kaldı.`;
  if (x.k === "protein") return x.kalan <= 15 ? "Bir kâse yoğurt, turuncu katmanı tamamlar." : x.kalan <= 30 ? "Bir porsiyon tavuk ya da mercimek, turuncu katmanı tamamlar." : `Sıradaki öğün proteinli olsun, ${tr(x.kalan)} gram yer var.`;
  return x.hafif ? "On beş dakikalık hafif hareket, yeşil katmanı doldurur." : "Bugünkü antrenman ya da kısa bir yürüyüş kaydı yeşil katmanı doldurur.";
}

// 300 x 360 bardak; dört katmanın her biri en çok dörtte bir yer tutar.
export function bardakSvg(l, { kucuk = false } = {}) {
  const TABAN = 340, YUK = 292, gen = (y) => (TABAN - y) / 310 * 34;
  let y = TABAN, ic = "";
  l.filter(x => x.o > 0.01).forEach((x, i) => {
    const h = Math.max(10, x.o * YUK / 4), alt = gen(y), ust = gen(y - h), sol = 72 - ust, en = 136 + 2 * ust;
    y -= h;
    ic += `<path d="M${sol} ${y}H${sol + en}L${208 + alt} ${y + h}H${72 - alt}z" fill="${x.renk}"/><g style="animation-delay:-${i * 0.7}s" class="${kucuk ? "" : "br-dalga"}"><path d="M${sol + 2} ${y}q${en / 4} -8 ${en / 2} 0t${en / 2 - 4} 0v6H${sol + 2}z" fill="${x.renk}"/><path d="M${sol + 2} ${y}q${en / 4} -8 ${en / 2} 0t${en / 2 - 4} 0v6H${sol + 2}z" fill="#fff" opacity=".28"/></g>${kucuk || h < 24 ? "" : `<text x="140" y="${y + h / 2 + 6}" text-anchor="middle" font-size="17" font-weight="800" fill="#0b1020">${x.ad}</text>`}`;
  });
  const limon = `<g transform="translate(40 26)"><circle r="23" fill="#ffd45e"/><circle r="17" fill="#fff2bd"/>${[0, 60, 120].map(a => `<path d="M-16 0H16" stroke="#ffd45e" stroke-width="3" transform="rotate(${a})"/>`).join("")}</g>`;
  return `<svg viewBox="0 0 280 352" aria-hidden="true">${ic}<path d="M34 24L72 344H208L246 24" fill="none" stroke="#e8f0ff" stroke-width="${kucuk ? 12 : 5}" stroke-linejoin="round" opacity=".85"/><path d="M270 4l-36 16-38 ${Math.max(110, Math.min(230, y - 20))}" fill="none" stroke="#ff6f91" stroke-width="${kucuk ? 14 : 9}" stroke-linecap="round" stroke-linejoin="round"/>${limon}</svg>`;
}
const DOLU = ["Bardak henüz boş", "Bardağın dörtte biri dolu", "Bardağın yarısı dolu", "Bardağın dörtte üçü dolu", "Bardak doldu"];
// Beden kartının altındaki satır.
export function bardakSatiri() {
  const l = bardakVeri();
  return `<button type="button" class="br-satir" onclick="kkPanel('bardak')">${bardakSvg(l, { kucuk: true })}<span><b>${bardakAdi(l)}</b><small>${bardakIpucu(l)}</small></span><i>›</i></button>`;
}
panelEkle("bardak", () => {
  const l = bardakVeri(), saat = new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  return { ad: "🍹 Günün kokteyli", ic: `<p class="muted" style="margin:0 0 8px;">Saat ${saat}. ${DOLU[Math.round(bardakDolu(l) * 4)]}.</p>
    <div class="br-buyuk">${bardakSvg(l)}<ul>${[...l].reverse().map(x => `<li><i style="background:${x.renk}"></i><span>${x.ad}</span><b>${x.deger}</b></li>`).join("")}</ul></div>
    <div class="br-ad"><small>Şu anki adı</small><b>${bardakAdi(l)}</b><p>${bardakIpucu(l)}</p></div>
    <div class="kk-dugmeler"><button class="kk-d" onclick="kkSu(250)">+ 250 ml su</button><button class="kk-d" onclick="kkPanel('beslenme')">+ Öğün</button></div>` };
});
