// Film kayıtlarının ortak kuralları: hangi iki kayıt aynı yapım, hangi platform bizim, izlemeler, iki telefonun kaydı nasıl birleşir.
// Hiçbir modülü içe aktarmaz; firebase.js, cizgi.js ve film modülleri kullanır.

export const normTitle = (t) => String(t || "").toLocaleLowerCase("tr-TR").replace(/[^a-z0-9çğıöşü]/gi, "");
export const filmTur = (f) => (f?.media_type === "tv" ? "tv" : "movie");
// Elle eklenen kaydın kimliği o anki zamandır, TMDB kimliği bundan hep küçüktür.
export const tmdbVar = (f) => Number(f?.id) > 0 && Number(f.id) < 1e11;
export const filmKod = (f) => (tmdbVar(f) ? `${filmTur(f)}-${f.id}` : `ad-${normTitle(f?.title)}`);
// İki kayıt da TMDB'den geldiyse yalnız kimlik karar verir: adı farklı dilde olan eşleşir, adı aynı olan başka film karışmaz.
export function ayniFilm(a, b) {
  if (!a || !b) return false;
  if (tmdbVar(a) && tmdbVar(b)) return Number(a.id) === Number(b.id) && filmTur(a) === filmTur(b);
  if (a.year && b.year && String(a.year) !== String(b.year)) return false;
  const adlar = (f) => [f.title, f.originalTitle].map(normTitle).filter(Boolean), l = adlar(b);
  return adlar(a).some(x => l.includes(x));
}

// Her izleme ayrı durur: [{ t: "2026-12-25", yer, koltuk, not, p, s, kim, foto }]. Eski kayıtlarda yalnız f.izlendi vardır.
export function izlemeler(f) {
  if (Array.isArray(f?.izlenmeler) && f.izlenmeler.length) return f.izlenmeler.filter(x => x?.t);
  return f?.izlendi ? [{ t: f.izlendi }] : [];
}

export const PLATFORMLAR = ["Netflix", "Disney+", "Amazon Prime Video", "HBO Max", "MUBI", "Apple TV", "GAIN", "Exxen", "TOD", "tabii", "TV+", "Crunchyroll", "puhutv"];
// Herkese ücretsiz olanlar: abonelik sorulmaz, yapım aboneliklerimizde yoksa renkli görünür.
export const UCRETSIZ = ["puhutv"];
const PLATFORM_DESEN = [[/netflix/, 0], [/disney/, 1], [/prime/, 2], [/\bmax\b|blutv/, 3], [/mubi/, 4], [/apple tv/, 5], [/\bgain\b/, 6], [/exxen/, 7], [/\btod\b|bein/, 8], [/\btabii\b/, 9], [/^tv ?\+|^tv ?plus|turkcell/, 10], [/crunchyroll/, 11], [/puhu/, 12]];
// Sağlayıcının adından bizim listedeki ad. "MUBI Amazon Channel" gibi ek paketler ayrı satılır, sayılmaz.
export function platformAdi(ad) {
  const s = String(ad || "").toLocaleLowerCase("en-US");
  if (!s || /channel|store/.test(s)) return "";
  const p = PLATFORM_DESEN.find(([d]) => d.test(s));
  return p ? PLATFORMLAR[p[1]] : "";
}

// shared.filmOrtak: [{ id, tur, updatedAt, kisi: { alperen: { t, … }, zeynep: { t, … } }, platform: { "Netflix": { t, … } } }]
// tur: seans | secim | festival | abone | odul. Herkes yalnız kendi adının altına yazar; birleşince ikisi de kalır.
const PARCALI = ["kisi", "platform"];
export function filmOrtakBirlestir(yerel, bulut, simdi = Date.now()) {
  const m = new Map();
  for (const x of [...(Array.isArray(yerel) ? yerel : []), ...(Array.isArray(bulut) ? bulut : [])]) {
    if (!x?.id) continue;
    const o = m.get(x.id);
    if (!o) { m.set(x.id, x); continue; }
    const yeni = (Number(x.updatedAt) || 0) > (Number(o.updatedAt) || 0) ? x : o, son = { ...yeni };
    for (const alan of PARCALI) {
      if (!o[alan] && !x[alan]) continue;
      const p = { ...(o[alan] || {}) };
      Object.entries(x[alan] || {}).forEach(([k, v]) => { if (!p[k] || (Number(v?.t) || 0) > (Number(p[k].t) || 0)) p[k] = v; });
      son[alan] = p;
    }
    // Biten seans, öteki telefonun eski kopyasıyla yeniden açılmaz.
    if (!son.deleted && (o.bitti || x.bitti)) son.bitti = o.bitti || x.bitti;
    m.set(x.id, son);
  }
  // Gizli seçim bir akşamlıktır, silinenler iki ay sonra düşer.
  return [...m.values()].filter(x => simdi - (Number(x.updatedAt) || simdi) < (x.deleted ? 60 : x.tur === "secim" ? 14 : 1e5) * 86400000);
}
