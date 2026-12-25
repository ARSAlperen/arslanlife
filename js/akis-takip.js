// Akış'ın zamanla değişen tarafı: iddianın aşaması, "sonra ne oldu", "bana haber ver" istekleri ve eşin de okuduğu haberler. Yalnız veri; ekranı akis-ilk.js ve akis.js çizer.
import { state, saveLocal, partnerProfileId, profileDisplayName, escapeHtml as e } from "./state.js?v=8.91.0";
import { pushPersonalToCloud, radarOku } from "./firebase.js?v=8.91.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.91.0";
import { internetteAra } from "./internet.js?v=8.91.0";
import { akisAlan, agirMi, haftaAdi, olayKimligi, ortakBul, ortakYaz, kokler, ayniOlay } from "./akis-sayi.js?v=8.91.0";
import { arsivListesi } from "./akis-ilgi.js?v=8.91.0";
import { konuMu } from "./suzgec.js?v=8.91.0";

const GUN = 86400000;
const kisa = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const ben = () => state.config?.profile || "alperen";
const aiVar = () => Boolean(state.config?.geminiKey);
const sor = async (metin, n) => extractJsonObject(await callGemini([{ text: metin }], true, { maxOutputTokens: n, temperature: 0.2, quick: true }));
const gunAdi = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// ---- iddia merdiveni ----
// Derleyici haberin aşamasını yazar (scripts/fetch_feed.py asama). Kişi haberi gördüğü aşamayla hatırlar; aşama yükselirse haber bir kez daha gelir.
const BASAMAK = { iddia: 1, aciklama: 2, dogrulandi: 3, yalanlandi: 3 };
const ASAMA_ADI = { iddia: "İddia", aciklama: "Açıklama", dogrulandi: "Doğrulandı", yalanlandi: "Yalanlandı" };
export function asamaGoruldu(c) {
  if (!c?.isNews || !BASAMAK[c.asama] || c.merdiven) return;
  const a = akisAlan(), k = olayKimligi(c) || c.id;
  a.asama = a.asama && typeof a.asama === "object" ? a.asama : {};
  if (a.asama[k]) return;
  a.asama = Object.fromEntries([...Object.entries(a.asama), [k, { a: c.asama, ts: Date.now() }]].filter(([, v]) => Date.now() - v.ts < 21 * GUN).slice(-150));
}
// Görülmüş haberin aşaması yükseldiyse aynı haberin yeni kimlikli kartı; değilse null.
export function asamaKarti(c) {
  const once = c?.isNews && !c._sharedMeta && BASAMAK[c.asama] ? akisAlan().asama?.[olayKimligi(c) || c.id]?.a : "";
  return once && BASAMAK[c.asama] > BASAMAK[once] ? { ...c, id: `${c.id}-asama-${c.asama}`, merdiven: once } : null;
}
export function merdivenHtml(c) {
  if (!c.isNews || !BASAMAK[c.asama] || (!c.merdiven && BASAMAK[c.asama] > 2)) return "";
  const n = BASAMAK[c.asama], l = ["iddia", "aciklama", c.asama === "yalanlandi" ? "yalanlandi" : "dogrulandi"];
  return `<div class="ai-merdiven" role="img" aria-label="Haberin aşaması: ${ASAMA_ADI[c.asama]}">${l.map((x, i) => `<i class="${i + 1 === n ? "simdi" : i + 1 < n ? "gecti" : ""}">${ASAMA_ADI[x]}</i>`).join("")}</div>`;
}
export const merdivenSozu = (c) => (c.merdiven ? `Okuduğunda ${{ iddia: "iddiaydı", aciklama: "yalnız açıklamaydı" }[c.merdiven]}, şimdi ${{ aciklama: "resmî açıklama geldi", dogrulandi: "doğrulandı", yalanlandi: "yalanlandı" }[c.asama]}` : "");

// ---- sonra ne oldu: haftada bir, okunan üç haberin sonu ----
export function sonraKarti() {
  const s = akisAlan().sonra;
  if (!s?.l?.length || Date.now() - s.ts > 7 * GUN) return null;
  return { id: `sonra-${s.hafta}`, sonra: s.l, category: "ilginc", tags: [], title: s.l.length === 1 ? "Okuduğun haberin sonu" : `Okuduğun ${{ 2: "iki", 3: "üç" }[s.l.length]} haber nasıl bitti?`, summary: s.l.map(x => x.k).join(". ") + ".", deep: "", image: s.l.find(x => x.g)?.g || "", source: "Okuduklarından", publishedAt: s.ts };
}
export async function sonraHazirla(haberler) {
  const a = akisAlan(), hafta = haftaAdi(), t = Date.now();
  if (!aiVar() || a.sonra?.hafta === hafta || a.sonraDeneme === gunAdi()) return false;
  const eski = new Set(a.sonraEski || []);
  const aday = arsivListesi().filter(x => /^news-/.test(x.i) && t - x.ts > 4 * GUN && t - x.ts < 40 * GUN && !eski.has(x.i) && !konuMu(`${x.t} ${x.m}`)).slice(0, 70);
  if (aday.length < 5) return false;
  a.sonraDeneme = gunAdi(); saveLocal(); // olmazsa yarın yeniden denenir, aynı gün arama kotası harcanmaz
  const r = await sor(`Bir okur bu haberleri günler önce okudu. "Sonra ne oldu?" diye merak edeceği, o gün SONUCU BELLİ OLMAYAN ve bugün belli olmuş olması beklenen en çok 5 haberi seç (karar, oylama, maç, deneme, arama, anlaşma, açıklanacak rakam). Bitmiş, sonucu zaten haberde yazan ya da ucu hep açık kalan konuları seçme.
Her biri için: i, soru (internette aranacak kısa Türkçe soru, olayın adı ve tarihi geçsin).
SADECE JSON: {"l":[{"i":0,"soru":""}]}
HABERLER: ${JSON.stringify(aday.map((x, i) => ({ i, b: x.t, m: kisa(x.m, 120), g: gunAdi(x.ts) })))}`, 700);
  const son = [];
  for (const s of (Array.isArray(r?.l) ? r.l : []).slice(0, 5)) {
    const x = aday[s?.i], soru = kisa(s?.soru, 160);
    if (!x || !soru || son.length >= 3) continue;
    try {
      // Aynı olayı yazan yeni haber elimizdeyse internete gerek kalmaz.
      const yeni = haberler.filter(c => c.publishedAt > x.ts + GUN / 2 && c.id !== x.i && ayniOlay(kokler(x.t), kokler(c.title))).slice(0, 3);
      const b = yeni.length ? { metin: yeni.map(c => `${c.title}. ${kisa(c.deep || c.summary, 500)}`).join("\n"), kaynak: [{ ad: yeni[0].source, url: yeni[0].url }] } : await internetteAra(`${soru} sonuç ne oldu`);
      const j = await sor(`Okur ${gunAdi(x.ts)} günü şu haberi okudu: "${x.t}. ${x.m}"
Bugün ${gunAdi()}. Aşağıdaki metin AYNI olayın sonradan nasıl sonuçlandığını açıkça yazıyor mu? Yalnız metne dayan; sonuç yazmıyorsa, olay başkaysa ya da emin değilsen var: false.
SADECE JSON: {"var":true,"kisa":"sonucun en çok 8 kelimelik özeti","sonuc":"ne olduğunu anlatan 1-2 kısa cümle"}
METİN: ${kisa(b.metin, 2500)}`, 350);
      if (j?.var !== true || !kisa(j.sonuc, 300) || !kisa(j.kisa, 90) || konuMu(`${j.kisa} ${j.sonuc}`)) continue;
      const kaynak = (b.kaynak || []).find(k => /^https:/.test(k?.url || "")) || {};
      son.push({ i: x.i, t: x.t, k: kisa(j.kisa, 90).replace(/\.$/, ""), m: kisa(j.sonuc, 300), u: kaynak.url || x.u || "", ad: kisa(kaynak.ad, 60), g: yeni[0]?.image || "", ts: x.ts });
    } catch (h) { console.warn("Sonra ne oldu:", h?.message || h); }
  }
  if (son.length < 2) return false; // tek haberle hafta harcanmaz
  a.sonra = { hafta, ts: Date.now(), l: son };
  a.sonraEski = [...son.map(x => x.i), ...eski].slice(0, 60);
  saveLocal(); pushPersonalToCloud();
  return true;
}
export const sonraHtml = (c) => `${c.sonra.map(x => `<div class="ai-parca"><b>${e(x.t)}</b><p>${e(x.m)}</p><p class="ai-kaynak">${Math.max(1, Math.round((Date.now() - x.ts) / GUN))} gün önce okudun${x.u ? ` <a href="${e(x.u)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${e(x.ad || "Kaynak")}</a>` : ""}</p></div>`).join("")}`;

// ---- bana haber ver ----
// İstek kişisel kayıtta durur (haberVer), sunucu her haber taramasından sonra bakar (scripts/akis_takip.py) ve gerçekleşeni radar/akis_bildirim'e yazar.
export const ISTEK_SINIR = 10;
export const istekler = () => { const a = akisAlan(); return a.haberVer = Array.isArray(a.haberVer) ? a.haberVer : []; };
export async function istekEkle(soz) {
  soz = kisa(soz, 160).replace(/[<>]/g, "");
  const l = istekler();
  if (soz.length < 6) throw new Error("Ne olunca haber vereyim? Biraz daha yaz.");
  if (konuMu(soz)) throw new Error("Bunu izleyemiyorum.");
  if (l.filter(x => !x.bitti).length >= ISTEK_SINIR) throw new Error(`En çok ${ISTEK_SINIR} istek izleyebilirim, birini kaldır.`);
  const x = { id: `istek-${Date.now()}`, soz, ara: "", ts: Date.now() };
  // Aranacak kelimeler ayrılır; yapay zekâ yoksa sunucu cümlenin kendisiyle arar.
  if (aiVar()) try { x.ara = kisa((await sor(`Kişi bir şey olunca haber verilmesini istiyor: ${JSON.stringify(soz)}\nHaber aramasına yazılacak en çok 6 Türkçe anahtar kelime ver ("söyle", "haber ver" gibi sözleri at).\nSADECE JSON: {"ara":""}`, 120))?.ara, 90); } catch (h) { console.warn("İstek kelimeleri:", h?.message || h); }
  akisAlan().haberVer = [x, ...istekler()].slice(0, 30);
  saveLocal(); pushPersonalToCloud();
  return x;
}
export function istekSil(id) { akisAlan().haberVer = istekler().filter(x => x.id !== id); saveLocal(); pushPersonalToCloud(); }
// Sunucunun gerçekleşti dediği istekleri kapatır; yeni kapanan varsa true.
export async function isteklerTazele() {
  if (!istekler().some(x => !x.bitti)) return false;
  const l = (await radarOku("akis_bildirim"))?.[`${ben()}_istek`];
  let oldu = false;
  (Array.isArray(l) ? l : []).forEach(b => {
    const x = istekler().find(i => i.id === b.id);
    if (x && !x.bitti) { Object.assign(x, { bitti: b.ts, m: kisa(b.m, 220), u: /^https:/.test(b.u || "") ? b.u : "", kart: kisa(b.kart, 40) }); oldu = true; }
  });
  if (oldu) { saveLocal(); pushPersonalToCloud(); }
  return oldu;
}

// ---- o da okudu ----
// Her gün için tek ortak kayıt: oy[kişi] = { ts, l: [olay kimlikleri] }. Son üç gün tutulur (firebase.js akisOrtakBirlestir).
let bekleyen = new Set(), saat = 0;
const kayitAdi = (t = Date.now()) => `okudu-${gunAdi(t)}`;
export function okuduEkle(c) {
  if (!c?.isNews || c.video) return;
  bekleyen.add(olayKimligi(c) || c.id);
  clearTimeout(saat); saat = setTimeout(okuduYolla, 25000); // her kartta değil, okuma durunca bir kez yazılır
}
export function okuduYolla() {
  clearTimeout(saat);
  if (!bekleyen.size) return;
  const id = kayitAdi(), k = ortakBul(id), eski = k?.oy?.[ben()]?.l || [], l = [...new Set([...eski, ...bekleyen])].slice(-120);
  bekleyen = new Set();
  if (l.length === eski.length) return;
  ortakYaz([{ ...(k || { id, tur: "okudu" }), oy: { ...k?.oy, [ben()]: { ts: Date.now(), l } } }]);
}
export function esOkudu(c) {
  if (!c?.isNews) return false;
  const k = olayKimligi(c) || c.id, p = partnerProfileId();
  return [0, 1, 2].some(g => (ortakBul(kayitAdi(Date.now() - g * GUN))?.oy?.[p]?.l || []).some(x => x === k || x === c.id));
}
export function okuduHtml(c) {
  if (!esOkudu(c)) return "";
  const ad = profileDisplayName(partnerProfileId());
  return `<span class="ai-okudu"><i>${e(ad[0])}</i>${e(ad)} de okudu</span>`;
}

// ---- gece kapısı: 22.00 ile 06.00 arasında ağır haber sabaha kalır ----
const GECE_AGIR = /çatışma|şehit|hava saldırı|füze saldır|intihar|bombala|vuruldu|silahl[ıi]|can verdi|çöktü|kayıp kişi|boğul|esir|rehine|soykırım|tecavüz|zehirlen|salgın|cesed|ceset|dava|gözalt/i;
export const geceMi = (t = new Date()) => t.getHours() >= 22 || t.getHours() < 6;
export const geceyeAgir = (c) => Boolean(c.isNews) && !c._sharedMeta && (agirMi(c) || GECE_AGIR.test(`${c.title} ${c.summary}`));
