// Takımların sıradaki futbol maçları. Kaynak ESPN'in herkese açık fikstürü; anahtar istemez, yalnız takım numarası gider.
// JARVIS'in en sık güncel sorusu bu: Google araması kapalı ya da dolu olsa da cevap hazır olsun diye ayrı durur.
const TAKIM = [
  [436, "Fenerbahçe", "fenerbahce|fener(?!li|ler)"], [432, "Galatasaray", "galatasaray|cimbom"], [1895, "Beşiktaş", "besiktas"], [997, "Trabzonspor", "trabzonspor"],
  [7914, "Başakşehir", "basaksehir"], [9078, "Alanyaspor", "alanyaspor"], [132335, "Amedspor", "amed ?(?:spor|sk|sfk)"], [7656, "Çaykur Rizespor", "rizespor"], [19267, "Erzurumspor", "erzurumspor"],
  [20729, "Eyüpspor", "eyupspor"], [20070, "Gaziantep FK", "gaziantep ?(?:fk|spor)"], [996, "Gençlerbirliği", "genclerbirligi"], [789, "Göztepe", "goztepe"], [6870, "Kasımpaşa", "kasimpasa"],
  [995, "Kocaelispor", "kocaelispor"], [7648, "Konyaspor", "konyaspor"], [11429, "Samsunspor", "samsunspor"], [132334, "Çorum FK", "corum ?(?:fk|spor)"], [465, "Türkiye Milli Takımı", "milli takim|milli mac|(?:turkiye|a milli)[a-z']* mac"]
].map(([id, ad, k]) => ({ id, ad, re: new RegExp(`(?:^|[^a-z])(?:${k})`) }));
const LIG = [[/Turkish Super Lig/i, "Süper Lig"], [/Turkish Cup/i, "Türkiye Kupası"], [/Turkish Super Cup/i, "Süper Kupa"], [/Champions League/i, "Şampiyonlar Ligi"], [/Europa League/i, "Avrupa Ligi"], [/Conference League/i, "Konferans Ligi"], [/Friendly/i, "Hazırlık maçı"]];
const SAKLA = "arslanlife_mac", TAZE = 6 * 3600000, ESKI = 3 * 86400000;

const duz = (s) => String(s || "").toLocaleLowerCase("tr-TR").replace(/[çğıöşüâî]/g, c => "cgiosuai"["çğıöşüâî".indexOf(c)]);
const oku = () => { try { return JSON.parse(localStorage.getItem(SAKLA)) || {}; } catch { return {}; } };
const yaz = (v) => { try { localStorage.setItem(SAKLA, JSON.stringify(v)); } catch {} };

export const takimBul = (s) => { const t = duz(s); return TAKIM.filter(x => x.re.test(t)); };
// Sıradaki maç sorusu mu: biten maçın sonucu, başka dal ve kadro haberi buradan cevaplanmaz.
export function macSorusu(s) {
  const t = duz(s);
  return /(?:^|[^a-z])(?:mac|fikstur|derbi|rakib|rakip)|oynuyor|oynayacak/.test(t) && !/basket|voley|euroleague|kadin|skor|sonuc|kac kac|bitti|yendi|yenildi|kazandi|kaybetti|(?:^|[^a-z])dun(?:ku)?(?:[^a-z]|$)/.test(t);
}

// ESPN takım adlarını Türkçe harfsiz verir; bilinen takım kendi adıyla yazılır.
const adi = (t) => TAKIM.find(x => String(x.id) === String(t?.id))?.ad || String(t?.displayName || "?").slice(0, 40);
export function maclariCoz(d, simdi = Date.now()) {
  return (Array.isArray(d?.events) ? d.events : []).map(e => {
    const c = e?.competitions?.[0] || {}, taraf = (h) => adi((c.competitors || []).find(x => x.homeAway === h)?.team), an = Date.parse(e?.date || ""), lig = String(e?.league?.name || e?.season?.displayName || "");
    return { an, saatli: e?.timeValid !== false, ev: taraf("home"), dep: taraf("away"), lig: LIG.find(l => l[0].test(lig))?.[1] || lig.slice(0, 40), yer: String(c.venue?.fullName || "").slice(0, 60) };
  }).filter(m => m.an > simdi - 2 * 3600000).sort((a, b) => a.an - b.an).slice(0, 8);
}
async function getir(t) {
  const v = oku(), k = v[t.id];
  if (k && Date.now() - k.ts < TAZE) return k;
  const ctrl = new AbortController(), sure = setTimeout(() => ctrl.abort(), 6000);
  try {
    const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/${t.id}/schedule?fixture=true`, { signal: ctrl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const yeni = { ts: Date.now(), l: maclariCoz(await r.json()) };
    yaz({ ...oku(), [t.id]: yeni });
    return yeni;
  } catch (e) {
    console.warn("Fikstür:", e?.message);
    if (k && Date.now() - k.ts < ESKI) return k;
    throw e;
  } finally { clearTimeout(sure); }
}
const gunu = (m) => new Date(m.an).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "long", year: "numeric", weekday: "long" });
const saati = (m) => (m.saatli ? `saat ${new Date(m.an).toLocaleTimeString("tr-TR", { timeZone: "Europe/Istanbul", hour: "2-digit", minute: "2-digit" })}` : "saati henüz açıklanmadı");
const satir = (m) => `${gunu(m)}, ${saati(m)}: ${m.ev} - ${m.dep} (${m.lig}${m.yer ? `, ${m.yer}` : ""})`;

// Soruda tanınan bir takım ve maç sözü varsa { metin, kaynak }, yoksa null.
export async function macCevabi(soru) {
  const l = macSorusu(soru) ? takimBul(soru).slice(0, 2) : [];
  if (!l.length) return null;
  const s = (await Promise.all(l.map(t => getir(t).then(v => ({ t, l: v.l.filter(m => m.an > Date.now() - 2 * 3600000) }), () => null)))).filter(x => x?.l.length);
  if (!s.length) return null;
  return { metin: s.map(x => `${x.t.ad} sıradaki maçlar, Türkiye saatiyle:\n${x.l.map(satir).join("\n")}`).join("\n\n"), kaynak: s.map(x => ({ ad: `${x.t.ad} fikstürü`, url: `https://www.espn.com/soccer/team/fixtures/_/id/${x.t.id}` })) };
}
// JARVIS'in bilgisine hazır konur: kişinin sözünde ya da hafızasında geçen ilk iki takım.
export async function takimBilgisi(metinler) {
  const l = metinler.flatMap(takimBul).filter((t, i, a) => a.indexOf(t) === i).slice(0, 2);
  const s = await Promise.all(l.map(t => macCevabi(`${t.ad} maç`).catch(() => null)));
  return s.filter(Boolean).map(x => x.metin).join("\n");
}
