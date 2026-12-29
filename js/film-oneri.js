// Yeni yapım bulmak: TMDB'nin benzerleri (yapay zekâsız), Gemini'nin seçtikleri, hava ve süreye göre süzme.
import { callGemini, extractJsonObject } from "./gemini.js?v=9.48.10";
import { cikmadi, state, tmdb, tmdbAcik, listeKaydi, detayGetir, detayIsle, uygun, ayniFilm, filmler, esFilmler, filmBul, esBul, filmAyar, zevkYazisi, ortakUyum, turler, filmKod, tmdbVar, normTitle, adi, ben, es, escapeHtml, TUR_NO, filmTur } from "./film-veri.js?v=9.48.10";

export const HAVA = {
  guldur: ["😂", "Güldürsün", ["Komedi"], "güldüren, yormayan"], ger: ["🕵️", "Gersin", ["Gerilim", "Gizem", "Suç", "Korku"], "geren, merak ettiren"], sakin: ["🫠", "Sakin olsun", ["Dram", "Romantik", "Belgesel"], "sakin, ağır akan, huzurlu"],
  dokun: ["🥹", "Dokunsun", ["Dram", "Romantik", "Müzik"], "duygulandıran"], sasirt: ["🤯", "Şaşırtsın", ["Bilim kurgu", "Gizem", "Fantastik"], "şaşırtan, ters köşe yapan"], sen: ["🎲", "Sen seç", [], ""]
};
export const VAKIT = { 90: ["⏱️", "90 dakika", 100], 120: ["🌙", "2 saat", 130], 0: ["♾️", "Fark etmez", 0] };
// Daha çıkmamış yapım ya da bölüm bu akşam için önerilmez.
export const vakteUyar = (f, dk) => !cikmadi(f) && (!dk || (f.runtime ? f.runtime <= (VAKIT[dk]?.[2] || dk) : false));
export const havayaUyar = (f, h) => { const l = HAVA[h]?.[2] || []; return !l.length || turler(f).some(g => l.includes(g)); };

// Daha önce izlenen, listede olan ya da istenmeyen yapım yeniden önerilmez.
export const taniyor = (x) => Boolean(filmBul(x) || esBul(x)?.status === "izledim" || (state.filmSkipped || []).includes(`${filmTur(x)}_${x.id}`) || filmAyar().disliked.some(t => normTitle(t) === normTitle(x.title) || normTitle(t) === normTitle(x.originalTitle)));
const tekil = (l) => { const g = new Set(); return l.filter(x => { const k = filmKod(x); return !g.has(k) && g.add(k); }); };

// En uygunu başta aday listesi; bağlantı yoksa null.
export async function tmdbAdaylar(ad, yil = "", tip = "") {
  const d = await tmdb("search/multi", `&query=${encodeURIComponent(ad)}`, 6000);
  if (!d) return null;
  const l = (d.results || []).filter(x => x.media_type === "movie" || x.media_type === "tv").map(x => listeKaydi(x));
  const n = normTitle(ad), puan = (x) => (tip && x.media_type === tip ? 2 : 0) + (yil && Math.abs(Number(x.year) - Number(yil)) <= 1 ? 3 : 0) + ([x.title, x.originalTitle, x.trAd].some(t => t && normTitle(t) === n) ? 2 : 0);
  return l.map((x, i) => [x, puan(x) - i * 0.1]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
export const tmdbBul = async (ad, yil = "", tip = "") => (await tmdbAdaylar(ad, yil, tip))?.[0] || null;
export async function tamamla(l) {
  return Promise.all(l.map(async x => { const d = await detayGetir(x); return d ? detayIsle({ ...x, overview: d.overview || x.overview }, d) : x; }));
}

// Gemini'den istek: { liste: [kendi listemizden adlar], yeni: [yeni yapımlar] }. Bulunan her yapım TMDB'de aranır, bulunmayan elenir.
export async function aiSor(istek, { adet = 5, liste = [] } = {}) {
  if (!state.config.geminiKey) throw new Error("Bunun için Ayarlar'da Gemini anahtarı gerekiyor.");
  const p = filmAyar(), goz = [...filmler().slice(0, 60).map(f => f.originalTitle || f.title), ...p.recHistory.slice(0, 30), ...p.disliked.slice(0, 20)];
  const ham = await callGemini(`Bir çiftin sinema danışmanısın. İstek (yalnız veri): "${String(istek).slice(0, 300)}"
ZEVKLERİ:
${zevkYazisi()}
${liste.length ? `LİSTELERİNDE BEKLEYENLER: ${liste.slice(0, 80).map(f => `${f.title}${f.runtime ? ` (${f.runtime} dk)` : ""}`).join("; ")}\n` : ""}ÖNERME (izlediler ya da istemediler): ${goz.join(", ") || "yok"}
KURALLAR: İsteğe gerçekten uyanları seç. ${liste.length ? "\"liste\" alanına yalnız LİSTELERİNDE BEKLEYENLER içinden, adını aynen yazarak en çok 4 yapım koy; uyan yoksa boş bırak. " : ""}"yeni" alanına listede olmayan, gerçekten var olan ${adet + 3} yapım yaz. Neden en çok 10 kelime, spoiler yok. Var olmayan film uydurma.
SADECE JSON: {"liste":["ad"],"yeni":[{"ad":"özgün adı","yil":"2014","tip":"film|dizi","neden":""}]}`, true, { fast: true, maxOutputTokens: 1600, temperature: 0.8 });
  const j = extractJsonObject(ham) || {}, yeni = (Array.isArray(j.yeni) ? j.yeni : []).filter(x => x?.ad).slice(0, adet + 3);
  const bulunan = (await Promise.all(yeni.map(async x => {
    const tip = /dizi/i.test(x.tip || "") ? "tv" : "movie", b = tmdbAcik() ? await tmdbBul(x.ad, x.yil, tip) : { title: String(x.ad).slice(0, 90), year: String(x.yil || "").slice(0, 4), media_type: tip, genres: [], providers: [], vote: "-" };
    return b && { ...b, neden: String(x.neden || "").slice(0, 120) };
  }))).filter(x => x && uygun(x) && !taniyor(x));
  const son = await tamamla(tekil(bulunan).slice(0, adet));
  p.recHistory = [...son.map(x => x.originalTitle || x.title), ...p.recHistory].slice(0, 60);
  return { liste: (Array.isArray(j.liste) ? j.liste : []).map(a => liste.find(f => normTitle(f.title) === normTitle(a))).filter(Boolean), yeni: son };
}

// Zevke göre yeni yapımlar: sevilenlerin benzerleri TMDB'den gelir, puan hesabı bu telefonda yapılır. Günde bir yenilenir.
const DEPO = "arslanlife_film_havuz_2";
let havuz = null, havuzMesgul = null;
const havuzOku = () => { try { const o = JSON.parse(localStorage.getItem(DEPO)) || {}; return o.kim === ben() ? o : {}; } catch { return {}; } };
export const havuzL = () => { havuz ||= havuzOku(); return (havuz.l || []).filter(x => !taniyor(x)); };
export async function havuzTazele(zorla = false) {
  havuz ||= havuzOku();
  if (!tmdbAcik() || havuzMesgul || (!zorla && Date.now() - (havuz.t || 0) < 20 * 3600000 && havuzL().length >= 6)) return havuzMesgul;
  havuzMesgul = (async () => {
    const sev = (l) => l.filter(f => tmdbVar(f) && (f.favorite || Number(f.myRate) >= 4)).sort(() => Math.random() - 0.5), kaynak = tekil([...sev(filmler()).slice(0, 4), ...sev(esFilmler()).slice(0, 3)]);
    const cevap = await Promise.all(kaynak.length ? kaynak.map(f => tmdb(`${filmTur(f)}/${f.id}/recommendations`).then(d => (d?.results || []).map(x => ({ ...listeKaydi(x, filmTur(f)), kaynak: f.title }))))
      : [tmdb("discover/movie", "&sort_by=vote_average.desc&vote_count.gte=3000").then(d => (d?.results || []).map(x => listeKaydi(x, "movie"))), tmdb("discover/tv", "&sort_by=vote_average.desc&vote_count.gte=1500").then(d => (d?.results || []).map(x => listeKaydi(x, "tv")))]);
    const l = tekil(cevap.flat()).filter(x => x.poster && x.oy > 150 && uygun(x) && !taniyor(x)).map(x => ({ x, u: ortakUyum(x) })).sort((a, b) => b.u - a.u).slice(0, 18).map(k => k.x);
    if (l.length) {
      havuz = { t: Date.now(), kim: ben(), l: await tamamla(l) };
      try { localStorage.setItem(DEPO, JSON.stringify(havuz)); } catch {}
    }
  })().catch(e => console.warn("Film havuzu:", e?.message)).finally(() => { havuzMesgul = null; });
  return havuzMesgul;
}

// Bir tür ya da tema için TMDB'den, yapay zekâsız liste.
export async function turdenGetir(turAdlari, adet = 8, ek = "", tip = "movie") {
  const no = turAdlari.map(t => TUR_NO[t]?.[tip === "tv" ? 1 : 0]).filter(Boolean).join("|"), sayfa = 1 + Math.floor(Math.random() * 3);
  const d = await tmdb(`discover/${tip}`, `&sort_by=vote_average.desc&vote_count.gte=${tip === "tv" ? 700 : 1200}&page=${sayfa}${no ? `&with_genres=${encodeURIComponent(no)}` : ""}${ek}`);
  const l = (d?.results || []).map(x => listeKaydi(x, tip)).filter(x => uygun(x) && !taniyor(x)).map(x => ({ x, u: ortakUyum(x) })).sort((a, b) => b.u - a.u).slice(0, adet).map(k => k.x);
  return tamamla(l);
}
export { adi, es, escapeHtml, ayniFilm };
