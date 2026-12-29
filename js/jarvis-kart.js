// JARVIS cevabının altındaki kart: yer sorulunca harita, karşılaştırınca tablo, film sorulunca afiş.
// Model yalnız ne gösterileceğini söyler ({tur:"yer|tablo|film"}); konum ve afiş kaynağından alınır, uydurulmaz.
import { escapeHtml } from "./state.js?v=9.48.10";
import { geocodeNominatim } from "./mekan.js?v=9.48.10";
import { filmAra } from "./film.js?v=9.48.10";

export const KART_KURAL = `- "kart" (yalnız işe yarıyorsa, yoksa null): yer öneriyor ya da bir yeri anlatıyorsan {"tur":"yer","yerler":[{"ad":"CerModern","sehir":"Ankara","not":"en çok 6 kelime"}]} (en çok 3, yalnız gerçekten var olan yerler); iki ya da daha çok şeyi karşılaştırıyorsan {"tur":"tablo","basliklar":["","A","B"],"satirlar":[["Fiyat","...","..."]]} (en çok 4 sütun, 6 satır, hücreler kısa); belli bir film ya da diziden söz ediyorsan {"tur":"film","adlar":["Dune"]} (en çok 3). Kart varsa "yanit" kısa olsun, karttakini tekrarlama.`;
const yazi = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const bekle = (ms) => new Promise(r => setTimeout(r, ms));

export async function kartHazirla(k) {
  if (!k || typeof k !== "object") return null;
  if (k.tur === "tablo") {
    const b = (Array.isArray(k.basliklar) ? k.basliklar : []).slice(0, 4).map(x => yazi(x, 40)), s = (Array.isArray(k.satirlar) ? k.satirlar : []).filter(Array.isArray).slice(0, 6).map(r => b.map((_, i) => yazi(r[i], 80)));
    return b.length > 1 && s.length ? { tur: "tablo", b, s } : null;
  }
  if (k.tur === "film") {
    const l = (await Promise.all((Array.isArray(k.adlar) ? k.adlar : []).slice(0, 3).map(a => filmAra(yazi(a, 80)).catch(() => null)))).filter(Boolean);
    return l.length ? { tur: "film", l: l.map(f => ({ ad: f.title, yil: f.year, poster: f.poster, puan: f.imdbScore || f.vote, dk: f.runtime, dizi: f.media_type === "tv", nerede: (f.providers || []).slice(0, 2).join(", ") })) } : null;
  }
  if (k.tur === "yer") {
    const l = [];
    for (const y of (Array.isArray(k.yerler) ? k.yerler : []).slice(0, 3)) {
      const ad = yazi(y?.ad, 80), sehir = yazi(y?.sehir, 40);
      if (!ad) continue;
      if (l.length) await bekle(1100); // harita sunucusunun kuralı: saniyede en çok bir soru
      const g = await geocodeNominatim(`${ad} ${sehir}`);
      l.push({ ad, sehir, not: yazi(y.not, 60), ...(g ? { lat: g.lat, lng: g.lng } : {}) });
    }
    return l.length ? { tur: "yer", l } : null;
  }
  return null;
}
const sureli = (p, ms) => Promise.race([p, bekle(ms).then(() => null)]);
export const kartBekle = (k) => sureli(kartHazirla(k), 6000).catch(() => null);

export function kartHtml(k) {
  if (!k) return "";
  if (k.tur === "tablo") return `<div class="jk-kart jk-tablo"><table><thead><tr>${k.b.map(x => `<th>${escapeHtml(x)}</th>`).join("")}</tr></thead><tbody>${k.s.map(r => `<tr>${r.map((x, i) => i ? `<td>${escapeHtml(x)}</td>` : `<th>${escapeHtml(x)}</th>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  if (k.tur === "film") return `<div class="jk-kart jk-film">${k.l.map(f => `<div>${/^https:\/\/image\.tmdb\.org\//.test(f.poster || "") ? `<img src="${escapeHtml(f.poster)}" alt="" loading="lazy" />` : ""}<b>${escapeHtml(f.ad)}</b><small>${escapeHtml([f.yil, f.puan ? `⭐ ${f.puan}` : "", f.dk ? `${f.dk} dk` : ""].filter(Boolean).join(", "))}</small>${f.nerede ? `<small>${escapeHtml(f.nerede)}</small>` : ""}<button class="btn btn-xs btn-ghost" onclick="askJarvisQuick(${escapeHtml(JSON.stringify(`"${f.ad}" izleme listeme ekle`))}, 'jarvis')">Listeme ekle</button></div>`).join("")}</div>`;
  if (k.tur === "yer") {
    const h = k.l.filter(y => Number.isFinite(y.lat) && Number.isFinite(y.lng)), y0 = h[0], d = 0.006;
    return `<div class="jk-kart jk-yer">${y0 ? `<iframe title="${escapeHtml(y0.ad)} haritası" loading="lazy" referrerpolicy="no-referrer" src="https://www.openstreetmap.org/export/embed.html?bbox=${[y0.lng - d * 1.6, y0.lat - d, y0.lng + d * 1.6, y0.lat + d].map(n => n.toFixed(5)).join("%2C")}&amp;layer=mapnik&amp;marker=${y0.lat}%2C${y0.lng}"></iframe>` : ""}
      ${k.l.map(y => `<div class="jk-yersatir"><span><b>${escapeHtml(y.ad)}</b>${y.not ? `<small>${escapeHtml(y.not)}</small>` : ""}</span><a class="btn btn-xs btn-cyan" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${y.ad} ${y.sehir}`)}">Haritada aç</a></div>`).join("")}</div>`;
  }
  return "";
}
