// Vücut ekranının üstü: tek cümle, hedefe uzanan çizgi ve dört sayı. Hafif düzende kullanılmaz.
import { escapeHtml, formatShortDate, todayISO } from "./state.js?v=9.48.10";
import { kiloEgim } from "./kilo.js?v=9.48.10";
import { sonrakiAdim } from "./beslenme.js?v=9.48.10";

const GUN = 86400000;
const an = (iso) => Date.parse(`${iso}T12:00:00Z`);
const fark = (a, b) => Math.round((an(b) - an(a)) / GUN);
const tr = (n, b = 1) => (Math.round(n * 10 ** b) / 10 ** b).toLocaleString("tr-TR", { maximumFractionDigits: b });
const once = (iso) => { const g = fark(iso, todayISO()); return g <= 0 ? "bugün" : g === 1 ? "dün" : `${g} gün önce`; };
const sure = (g) => (g >= 26 && g <= 34 ? "Bir ayda" : g >= 12 && g <= 16 ? "İki haftada" : `${g} günde`);

// Tek tartım su ve tuzla oynar: iki uçta da o güne kadarki yedi günün ortalaması karşılaştırılır.
const ort = (logs, tarih, alan) => { const l = logs.filter(x => x[alan] != null && fark(x.date, tarih) >= 0 && fark(x.date, tarih) < 7).map(x => Number(x[alan])); return l.length ? l.reduce((s, x) => s + x, 0) / l.length : null; };
export function degisim(logs) {
  const son = logs.at(-1);
  if (!son) return null;
  const aday = logs.filter(x => fark(x.date, son.date) >= 10);
  if (!aday.length) return null;
  const bas = aday.reduce((a, x) => (Math.abs(fark(x.date, son.date) - 30) < Math.abs(fark(a.date, son.date) - 30) ? x : a)), f = (alan) => { const a = ort(logs, bas.date, alan), b = ort(logs, son.date, alan); return a == null || b == null ? null : b - a; };
  return { gun: fark(bas.date, son.date), kg: f("effKg"), yagsiz: f("effLbm"), yag: f("fatPct") };
}
export function ozetCumle(logs, hedef = "cut") {
  const son = logs.at(-1);
  if (!son) return "Tartıl ya da ölçümünü yaz, <span>değişimi</span> burada tek cümleyle söyleyeyim.";
  if (fark(son.date, todayISO()) > 10) return `Son ölçümün ${once(son.date)}, <span>${tr(son.effKg)} kg</span>. Yeni bir tartım eğilimi günceller.`;
  const d = degisim(logs);
  if (!d || d.kg == null) return `Son ölçümün <span>${tr(son.effKg)} kg</span>. Birkaç tartım sonra değişimi yazarım.`;
  if (Math.abs(d.kg) < 0.3) return `${sure(d.gun)} kilon <span class="iyi">yerinde</span>${d.yagsiz >= 0.4 ? ", yağsız kütlen arttı" : ""}.`;
  const azaldi = d.kg < 0, iyi = hedef === "maintain" ? "" : (hedef === "bulk") !== azaldi ? "iyi" : "uyari", sayi = `<span class="${iyi}">${tr(Math.abs(d.kg))} kg</span>`;
  if (!azaldi) return `${sure(d.gun)} ${sayi} arttı${d.yagsiz == null ? "" : d.yagsiz >= d.kg * 0.6 ? ", çoğu kas ve su" : d.yagsiz <= d.kg * 0.25 ? ", çoğu yağ" : ""}.`;
  if (d.yagsiz == null) return `${sure(d.gun)} ${sayi} gitti.`;
  const kas = Math.max(0, -d.yagsiz) / -d.kg;
  return `${sure(d.gun)} ${sayi} gitti, ${kas <= 0.08 ? "hepsi yağdan. Kasın yerinde." : kas <= 0.3 ? "çoğu yağdan." : `ama ${tr(-d.yagsiz)} kilosu yağsız kütleden.`}`;
}
// Nazik düzen: tek tartı yerine haftalık ortalama, artışta uyarı yok.
export function nazikCumle(logs, pg) {
  const son = logs.at(-1);
  if (!son) return ozetCumle(logs);
  const o = ort(logs, son.date, "effKg"), d = degisim(logs), a = sonrakiAdim(pg, o);
  if (d?.kg <= -0.3) return `${sure(d.gun)} <span class="iyi">${tr(-d.kg)} kg</span> gitti. ${a?.bitti ? "Hedef kilondasın." : a ? `Sıradaki adım ${tr(a.kg)} kg.` : ""}`;
  return `Haftalık ortalaman <span>${tr(o)} kg</span>. ${a?.bitti ? "Hedef kilondasın." : a ? `Sıradaki adım ${tr(a.kg)} kg, acelesi yok.` : "Tek tartı değil, haftalık ortalama önemli."}`;
}
// Bu hızla hedefe varış günü. Hız belirsizse ya da ters yöndeyse tarih uydurulmaz.
export function varis(logs, hedefKg) {
  const e = kiloEgim(logs), son = logs.at(-1);
  if (!hedefKg || !e || !son || e.n < 4 || e.span < 7 || e.yas > 10) return null;
  const kalan = hedefKg - e.ort;
  if (Math.abs(kalan) < 0.3) return { vardi: true };
  const gun = Math.abs(e.gunluk) < 0.005 ? -1 : Math.round(kalan / e.gunluk);
  if (gun <= 0 || gun > 400) return { ters: true };
  const t = new Date(an(son.date) + gun * GUN);
  return { gun, tarih: t.toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "UTC", ...(gun > 200 ? { year: "numeric" } : {}) }) };
}
function cizgi(logs, pg) {
  const son = logs.at(-1);
  let l = logs.filter(x => fark(x.date, son.date) <= 45);
  if (l.length < 2) l = logs.slice(-2);
  if (l.length < 2) return "";
  const h = pg.nazik ? (sonrakiAdim(pg, ort(logs, son.date, "effKg"))?.kg || null) : pg.targetWeightKg, v = varis(logs, h), uc = v?.gun ? 306 : 0, sag = uc ? 212 : 268;
  const kg = l.map(x => x.effKg), enUst = Math.max(...kg, ...(uc ? [h] : [])), enAlt = Math.min(...kg, ...(uc ? [h] : [])), acik = Math.max(0.6, enUst - enAlt), top = Math.max(1, fark(l[0].date, son.date));
  const X = (x) => 14 + fark(l[0].date, x.date) / top * (sag - 14), Y = (k) => 30 + (enUst - k) / acik * 84, sy = Y(son.effKg), hy = uc ? Y(h) : 0;
  return `<svg viewBox="0 0 324 146" role="img" aria-label="Kilo çizgisi">${uc ? `<path d="M${sag} ${sy.toFixed(0)}L${uc} ${hy.toFixed(0)}" stroke="#34d399" stroke-width="3" stroke-dasharray="3 7" stroke-linecap="round"/><circle cx="${uc}" cy="${hy.toFixed(0)}" r="8" fill="#34d399"/><text x="316" y="${(hy + (hy > sy ? 24 : -14)).toFixed(0)}" text-anchor="end" fill="#34d399" font-size="13" font-weight="700">${tr(h)} kg, ${v.tarih}</text>` : ""}
    <path d="M${l.map(x => `${X(x).toFixed(1)} ${Y(x.effKg).toFixed(1)}`).join("L")}" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${X(son).toFixed(0)}" cy="${sy.toFixed(0)}" r="6" fill="#fff"/><text x="${(X(son) + 10).toFixed(0)}" y="${(sy - 8).toFixed(0)}" fill="#fff" font-size="13" font-weight="700">${tr(son.effKg)}</text><text x="14" y="${Y(l[0].effKg) < 34 ? 14 : (Y(l[0].effKg) - 12).toFixed(0)}" fill="#a3acbd" font-size="12">${formatShortDate(l[0].date)}, ${tr(l[0].effKg)} kg</text></svg>
    ${pg.nazik ? (v?.gun ? "" : `<p>Su, tuz ve antrenman tartıyı birkaç gün oynatır. Önemli olan haftalık ortalama.</p>`) : !h ? `<button class="vc-hedef" onclick="openTargetsModal()">Hedef kilonu yaz, çizgi ne zaman varacağını göstersin ›</button>` : v?.vardi ? `<p>Hedefin olan ${tr(h)} kilodasın.</p>` : v?.ters ? `<p>Hedefin ${tr(h)} kg. Çizgi şu an oraya dönmüyor.</p>` : !v ? `<p>Hedefin ${tr(h)} kg. Varış günü için bir haftaya yayılmış dört ölçüm yeterli.</p>` : ""}`;
}

export function vucutUstHtml({ logs, pg, uyku, bel, tahlil, uykuHtml, ekleHtml, uyariHtml }) {
  const son = logs.at(-1), d = degisim(logs), ek = (n, b, ayni) => (n == null ? "" : Math.abs(n) < 0.15 ? ayni : `${sure(d.gun).toLocaleLowerCase("tr-TR")} ${tr(Math.abs(n))}${b} ${n < 0 ? "azaldı" : "arttı"}`);
  const kutu = (buyuk, alt, f = "") => `<button ${f ? `onclick="${f}"` : "disabled"}><b>${buyuk}</b><small>${alt}</small></button>`;
  const sa = uyku.avgHours ? `${Math.floor(uyku.avgHours)} sa ${Math.round(uyku.avgHours % 1 * 60)} dk` : "—";
  return `<p class="vc-cumle">${pg.nazik ? nazikCumle(logs, pg) : ozetCumle(logs, pg.goalType)}</p>
    ${logs.length > 1 ? `<div class="card vc-cizgi">${cizgi(logs, pg)}</div>` : ""}
    <div class="vc-kutular">
      ${kutu(son?.fatPct != null ? `%${tr(son.fatPct)}` : "—", ["Yağ", ek(d?.yag, " puan", "aynı")].filter(Boolean).join(", "))}
      ${kutu(son?.effLbm != null ? `${tr(son.effLbm)} kg` : "—", ["Yağsız kütle", ek(d?.yagsiz, "", "aynı")].filter(Boolean).join(", "))}
      ${kutu(sa, "Uyku, haftalık ortalama", "vucutUyku()")}
      ${kutu(bel ? `${tr(bel.val)} cm` : "—", bel ? `Bel, ${once(bel.date)}` : "Bel ölçüsü ekle", "vucutOlcum()")}
    </div>
    ${uykuHtml}${uyariHtml}
    <div class="card ik-liste">
      <div class="ik-satir" onclick="setVucutSubTab('tahlil')"><span>🧪</span><div><b>Tahliller</b><small>${escapeHtml(tahlil)}</small></div><i>›</i></div>
      <div class="ik-satir" onclick="vucutOlcum()"><span>📏</span><div><b>Ölçüm ekle</b><small>Tartı, bel ya da ekran görüntüsü</small></div><i>${ekleHtml ? "⌄" : "›"}</i></div>${ekleHtml}
    </div>`;
}
