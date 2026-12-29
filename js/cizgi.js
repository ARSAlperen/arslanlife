// Zaman çizgisinin kaynakları: film, gezi, mekan, müzik ve etkinlik kayıtları çizgiye buradan düşer.
// Kayıtların kendisine bakılır, düğmelere kanca takılmaz: JARVIS'in eklediği, eşin eklediği ve elle eklenen aynı yoldan geçer.
// Kimlik kayıttan kurulur ("c-gezi-<id>-git"). İki telefon aynı ortak olayı yazarsa aynı belgenin üstüne yazar, çift satır olmaz.
import { state, todayISO } from "./state.js?v=9.48.10";
import { olaylariIsle } from "./olaylar.js?v=9.48.10";
import { izlemeler } from "./film-ortak.js?v=9.48.10";

const DEFTER = "arslanlife_cizgi", GUN = 86400000, GERI = 60, GEZI_GERI = 365;
const oku = () => { try { return JSON.parse(localStorage.getItem(DEFTER)) || {}; } catch { return {}; } };
const an = (gun, saat = "12:00") => Date.parse(`${gun}T${/^\d{2}:\d{2}$/.test(saat) ? saat : "12:00"}:00`);
const gunMu = (g) => /^\d{4}-\d{2}-\d{2}$/.test(String(g || ""));
const canli = (l) => (Array.isArray(l) ? l : []).filter(Boolean);
const kisi = (ad) => (ad === "Zeynep" || ad === "zeynep" ? "zeynep" : "alperen");
const sarkiAdi = (t) => [t?.artist, t?.title].filter(Boolean).join(" - ");
const yildiz = (n) => (n > 0 ? "⭐".repeat(Math.round(Math.min(5, n))) : "");

// Her kayıt { id, var, ts, by, modul, tip, baslik, ayrinti } verir. var: false ise kayıt duruyor ama olay artık doğru değil (izlenmedi, ileri alındı, silindi).
export function cizgiOlaylari(s = state, simdi = Date.now()) {
  const ben = kisi(s.config?.profile), l = [];
  for (const f of canli(s.films)) if (gunMu(f.izlendi)) {
    const dizi = f.media_type === "tv";
    l.push({ id: `c-film-${ben}-${f.id}`, var: !f.deleted && f.status === "izledim", ts: an(f.izlendi, "21:00"), by: ben, modul: "film", tip: "izlendi", baslik: f.title || "Film", ayrinti: [dizi ? "Dizi izlendi" : "Film izlendi", yildiz(Number(f.myRate))].filter(Boolean).join(" • ") });
    // Yeniden izlenen yapımın eski günleri de çizgide kalır.
    izlemeler(f).filter(v => gunMu(v.t) && v.t !== f.izlendi).forEach(v => l.push({ id: `c-film-${ben}-${f.id}-${v.t}`, var: !f.deleted, ts: an(v.t, "21:00"), by: ben, modul: "film", tip: "izlendi", baslik: f.title || "Film", ayrinti: "Film izlendi" }));
  }
  for (const g of canli(s.shared?.trips)) if (gunMu(g.startDate)) {
    const ad = g.destination || g.title || "Gezi", bit = gunMu(g.endDate) && g.endDate > g.startDate ? g.endDate : "", ortak = { by: "ikimiz", modul: "seyahat", tip: "gezi", uzun: true };
    l.push({ ...ortak, id: `c-gezi-${g.id}-git`, var: !g.deleted, ts: an(g.startDate, "09:00"), baslik: ad, ayrinti: bit ? "Yola çıkıldı" : "Günübirlik gezi" });
    l.push({ ...ortak, id: `c-gezi-${g.id}-don`, var: !g.deleted && !!bit, ts: an(bit || g.startDate, "20:00"), baslik: ad, ayrinti: bit ? `Eve dönüldü • ${Math.round((an(bit) - an(g.startDate)) / GUN) + 1} gün` : "" });
  }
  for (const p of canli(s.places)) if (gunMu(p.gidildi)) l.push({ id: `c-mekan-${p.id}`, var: !p.deleted && p.status !== "wishlist", ts: an(p.gidildi, "19:00"), by: "ikimiz", modul: "mekan", tip: "gidildi", baslik: p.name || "Mekan", ayrinti: ["Gidildi", p.city].filter(Boolean).join(" • ") });
  // Doktor ve benzeri randevular ile düzenli planlar kişiseldir, çizgiye düşmez.
  for (const e of canli(s.shared?.events)) if (gunMu(e.date) && !e.randevu && !e.plan) l.push({ id: `c-etk-${e.id}`, var: !e.deleted, ts: an(e.date, e.time || "12:00"), by: "ikimiz", modul: "etkinlik", tip: "etkinlik", baslik: e.title || "Etkinlik", ayrinti: [e.cat === e.title ? "" : e.cat, e.venue].filter(Boolean).join(" • ") });
  for (const m of canli(s.shared?.musicShares)) if (kisi(m.from) === ben && m.ts && m.track) l.push({ id: `c-sarki-${m.id}`, var: true, ts: Number(m.ts), by: ben, modul: "muzik", tip: "gonderdi", baslik: sarkiAdi(m.track) || "Şarkı", ayrinti: `${m.to}'e şarkı gönderildi` });
  const gunler = {};
  for (const t of canli(s.shared?.couplePlaylist)) if (!t.deleted && t.addedAt && t.addedBy && kisi(t.addedBy) === ben) { const g = new Date(t.addedAt).toLocaleDateString("sv-SE"); (gunler[g] ||= []).push(t); }
  for (const [g, x] of Object.entries(gunler)) {
    const son = Math.max(...x.map(t => Number(t.addedAt) || 0));
    l.push({ id: `c-ortak-${ben}-${g}`, var: true, ts: son, by: ben, modul: "muzik", tip: "ortak", baslik: x.length === 1 ? sarkiAdi(x[0]) || "Şarkı" : `${x.length} şarkı`, ayrinti: x.length === 1 ? "Ortak listeye eklendi" : `Ortak listeye eklendi: ${x.map(t => t.title).filter(Boolean).join(", ")}` });
  }
  for (const p of canli(s.music?.savedPlaylists)) { const t = Number(String(p.id).replace("sp_", "")) || Date.parse(p.createdAt); if (t) l.push({ id: `c-liste-${ben}-${p.id}`, var: true, ts: t, by: ben, modul: "muzik", tip: "liste", baslik: p.title || "Çalma listesi", ayrinti: `Çalma listesi kaydedildi${p.tracks?.length ? ` • ${p.tracks.length} şarkı` : ""}` }); }
  // Vakti gelmemiş olay henüz olmamıştır. Aynı günün saati tahmin olan kaydı (film, mekan) beklemez, şimdiye yazılır.
  const bugun = todayISO();
  return l.map(o => (o.var && o.ts > simdi && ["film", "mekan"].includes(o.modul) && new Date(o.ts).toLocaleDateString("sv-SE") === bugun ? { ...o, ts: simdi } : o))
    .map(o => (o.ts > simdi ? { ...o, var: false } : o))
    .filter(o => o.ts > simdi - (o.uzun ? GEZI_GERI : GERI) * GUN || !o.var);
}

export function cizgiTara(simdi = Date.now()) {
  const d = oku(), degisen = [], ben = kisi(state.config?.profile), gorulen = new Set();
  for (const { var: oldu, uzun: _u, ...o } of cizgiOlaylari(state, simdi)) {
    gorulen.add(o.id);
    const eski = d[o.id], imza = oldu ? `${o.baslik}|${o.ayrinti}|${new Date(o.ts).toLocaleDateString("sv-SE")}` : "";
    if (!oldu && !eski?.h) continue;
    if (eski?.h === imza) continue;
    const ts = oldu ? (eski?.h && eski.h.split("|").pop() === imza.split("|").pop() ? eski.t : o.ts) : eski.t;
    d[o.id] = { h: imza, t: ts };
    degisen.push({ ...o, ts, deleted: !oldu });
  }
  // Film diziden çıkarılarak silinir. Yeni işaretlenmiş film geri alındıysa satırı da gider; eski anı kalır.
  for (const [id, x] of Object.entries(d)) {
    if (x.h && id.startsWith(`c-film-${ben}-`) && !gorulen.has(id) && simdi - x.t < 2 * GUN && (state.films || []).length) { d[id] = { h: "", t: x.t }; degisen.push({ id, ts: x.t, by: ben, modul: "film", tip: "izlendi", baslik: "", ayrinti: "", deleted: true }); }
    if (simdi - x.t > 400 * GUN) delete d[id];
  }
  if (!degisen.length) return 0;
  olaylariIsle(degisen);
  try { localStorage.setItem(DEFTER, JSON.stringify(d)); } catch {}
  return degisen.length;
}

export function cizgiKur() {
  const tara = () => { try { cizgiTara(); } catch (e) { console.warn("Zaman çizgisi taranamadı:", e); } };
  setTimeout(tara, 6000);
  setInterval(() => { if (!document.hidden) tara(); }, 60000);
  document.addEventListener("visibilitychange", tara);
}
