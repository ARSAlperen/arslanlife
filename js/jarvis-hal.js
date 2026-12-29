// JARVIS'in halleri: kısa cevap, karşı görüş, İngilizce gün, fısıltı ve yarım kalan konuşma. Yazılı ve sesli konuşma aynı kuralları kullanır.
// jarvis.hal = { kisa: bitiş anı, ters: bitiş anı, ing: "YYYY-MM-DD", ingGun: haftanın günü (0-6) ya da null }
import { state, todayISO } from "./state.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";

const KISA_SURE = 3600000, TERS_SURE = 1800000;
export const halOku = () => (state.jarvis.hal && typeof state.jarvis.hal === "object" ? state.jarvis.hal : (state.jarvis.hal = {}));
export const kisaMi = (an = Date.now()) => (halOku().kisa || 0) > an;
export const tersMi = (an = Date.now()) => (halOku().ters || 0) > an;
export const ingilizceMi = () => { const h = halOku(); return h.ing === todayISO() || (h.ing !== `-${todayISO()}` && h.ingGun === new Date().getDay()); };
export function halYaz(ad, acik) {
  const h = halOku();
  if (ad === "kisa") h.kisa = acik ? Date.now() + KISA_SURE : 0;
  if (ad === "ters") h.ters = acik ? Date.now() + TERS_SURE : 0;
  // Eksi işaretli tarih: her hafta tekrarlayan gün bugünlük kapatıldı.
  if (ad === "ing") h.ing = acik ? todayISO() : `-${todayISO()}`;
}
export function halGunYaz(gun) { const h = halOku(); h.ingGun = h.ingGun === gun ? null : gun; if (h.ing === `-${todayISO()}`) h.ing = ""; }

const GUNLER = ["pazar", "pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi"];
const sade = (s) => String(s || "").toLocaleLowerCase("tr-TR").replace(/[.!?,;:…"“”']+/g, " ").replace(/\s+/g, " ").trim();
// Söylenen söz bir hali açıyor ya da kapatıyorsa uygular. tek: yalnız bu cevap kısa olsun. yalniz: sözde başka soru yok.
export function halKomut(metin) {
  const s = sade(metin);
  if (!s) return {};
  if (/^(jarvis )?(kısa|kısaca|kısa kes|kısa konuş|kısa cevap ver|üç kelime(yle)?( konuş)?)$/.test(s)) { halYaz("kisa", true); return { ad: "kisa", acik: true, yalniz: true }; }
  if (/^(jarvis )?(artık )?(normal|uzun)( konuş| cevap ver| anlat)?$/.test(s)) { ["kisa", "ters"].forEach(k => halYaz(k, false)); return { ad: "kisa", acik: false, yalniz: true }; }
  if (/beni (sakın )?ikna etme|tersini savun|karşı görüş(ü|ünü)? (söyle|savun|anlat)/.test(s)) { halYaz("ters", true); return { ad: "ters", acik: true }; }
  if (/(tamam |peki )?ikna oldum|karşı görüş(ü|ünü)? (bırak|kapat)/.test(s) && tersMi()) { halYaz("ters", false); return { ad: "ters", acik: false }; }
  const gun = GUNLER.findIndex(g => new RegExp(`(her|hep) ${g}( günü| günleri)? .*ingilizce`).test(s));
  if (gun >= 0) { halOku().ingGun = gun; return { ad: "ing", acik: true }; }
  if (/türkçe(ye|si)? (konuş|dön|geç)|(speak|back to|switch to) turkish/.test(s)) { if (ingilizceMi()) { halYaz("ing", false); return { ad: "ing", acik: false }; } return {}; }
  if (/(bugün|artık|hadi|gün boyu).*ingilizce (konuş|cevap)|^(jarvis )?ingilizce (konuş|konuşalım|cevap ver|gün)$|let s (speak|talk in) english/.test(s)) { halYaz("ing", true); return { ad: "ing", acik: true }; }
  if (/(^| )(üç kelimeyle|kısa cevap ver|kısaca söyle|kısa söyle)( |$)/.test(s) || /^\s*kısa\s*:/i.test(metin)) return { tek: true };
  return {};
}

const KISA_KURAL = `- ÜÇ KELİME KURALI: cevabın EN ÇOK ÜÇ KELİME. Selam, açıklama, ikinci cümle yok ("Hayır, çok geç." gibi). Yalnız can güvenliği söz konusuysa bu kuralı boz.`;
const TERS_KURAL = `- KARŞI GÖRÜŞ: kişi "beni ikna etme" dedi. Vermek üzere olduğu kararın TERSİNİ en iyi hâliyle savun. En güçlü üç gerekçe; her biri tek cümle, bu kişinin bilgisine ve hafızana dayansın. Onu onaylama, iki tarafı dengeleme, zayıf gerekçe koyma. Karar belli değilse son konuştuğunuz kararı al, o da yoksa "Hangi karar?" diye sor. Sonunda cevaplaması gereken tek soruyu bırak. Doktorunun söylediğine, ilaca ve güvenliğe karşı görüş savunma. Hiçbir kaydı değiştirme.`;
const ING_KURAL = `- İNGİLİZCE GÜN: kişi bugün İngilizce pratik yapıyor. Hangi dilde yazarsa yazsın YALNIZ sade ve günlük İngilizceyle cevap ver, kısa cümle kur. İngilizce sözünde belirgin bir yanlış varsa önce cevabı ver, sonra tek satırda nazikçe düzelt ("Small fix: ..."). Küçük yazım hatasına ve büyük harfe takılma, birden çok yanlış varsa en önemlisini seç. Türkçe yazarsa nasıl İngilizce söyleyeceğini tek cümleyle göster. İşlere ve kayıtlara yazdığın adlar Türkçe kalsın.`;

// İstemin sonuna eklenir: en son okunan kural en güçlüsüdür.
export function halMetni({ tek = false } = {}) {
  const l = [kisaMi() || tek ? KISA_KURAL : "", tersMi() ? TERS_KURAL : "", ingilizceMi() ? ING_KURAL : ""].filter(Boolean);
  return l.length ? `\n\nŞU ANKİ HÂLİN (karakterinden ve yukarıdaki uzunluk kurallarından önce gelir):\n${l.join("\n")}` : "";
}
// Sesli konuşmada hal konuşurken de değişebilir; model geçişi kendisi yapar, uygulama kaydeder.
export const HAL_SESLI = `- Kişi "kısa" derse o andan sonra en çok ÜÇ KELİMEYLE cevap ver, "normal konuş" deyince bırak. "Beni ikna etme" derse kararının tersini en güçlü üç gerekçeyle savun, dengeleme. "İngilizce konuşalım" derse yalnız sade İngilizce konuş, yanlışını cevaptan sonra tek cümleyle nazikçe düzelt; "Türkçe konuş" deyince dön.`;
export const halAdlari = () => [kisaMi() && "✂️ Üç kelime", tersMi() && "⚖️ Karşı görüş", ingilizceMi() && "🇬🇧 English day"].filter(Boolean);

// ---- fısıltı: gece kısık sesle konuşunca o da kısılır ----
export const geceMi = (s = new Date().getHours()) => s >= 22 || s < 7;
export const FISILTI_KURAL = `- FISILTI: kişi fısıldıyor ya da kısık sesle konuşuyor. Sen de FISILDAYARAK cevap ver, TEK kısa cümle kur, soru sorma, heyecanlanma.`;
// Bir ses parçası sessizlik mi, sesli konuşma mı, fısıltı mı? Fısıltıda ses telleri titremez, yani düzenli bir perde bulunmaz.
export function sesTuru(f, hiz, taban = 0.002) {
  const adim = Math.max(1, Math.round(hiz / 8000)), n = Math.floor(f.length / adim), x = new Float32Array(n);
  let ort = 0, guc = 0;
  for (let i = 0; i < n; i++) { let t = 0; for (let k = 0; k < adim; k++) t += f[i * adim + k]; x[i] = t / adim; ort += x[i]; }
  ort /= n || 1;
  for (let i = 0; i < n; i++) { x[i] -= ort; guc += x[i] * x[i]; }
  const rms = Math.sqrt(guc / (n || 1));
  if (rms < Math.max(0.0025, taban * 3)) return { tur: "", rms };
  let en = 0;
  for (let g = 20; g <= 100 && g < n / 2; g++) {
    let c = 0, a = 0, b = 0;
    for (let i = 0; i + g < n; i++) { c += x[i] * x[i + g]; a += x[i] * x[i]; b += x[i + g] * x[i + g]; }
    en = Math.max(en, c / (Math.sqrt(a * b) || 1));
  }
  return { tur: en > 0.45 ? "ses" : "fisilti", rms };
}
// Son bir iki saniyenin çoğu fısıltıysa açılır, sesli konuşma ağır basınca kapanır.
export function fisiltiIzle() {
  let taban = 0.002, son = [], acik = false;
  return (f, hiz) => {
    const r = sesTuru(f, hiz, taban);
    if (!r.tur) { taban = Math.min(0.01, taban * 0.95 + r.rms * 0.05); return acik; }
    son = [...son, r.tur === "ses" ? 1 : 0].slice(-30);
    if (son.length < 15) return acik;
    const pay = son.reduce((a, b) => a + b, 0) / son.length;
    if (!acik && pay < 0.15) acik = true; else if (acik && pay > 0.45) acik = false;
    return acik;
  };
}

// ---- yarım bıraktın: ucu açık kalan konuşma ertesi gün bir kez sorulur. jarvis.yarim = { id, tarih, soru } ----
const gunFarki = (a) => Math.round((Date.parse(`${todayISO()}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const isoGun = (ts) => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// Dert, sağlık ve tartışma konuları kendiliğinden açılmaz.
const ACMA = /üzül|üzgün|ağla|kayb|kaybet|vefat|ölüm|öldü|yas\b|cenaze|hastane|hastalı|doktor|tahlil|kavga|tartış|ayrıl|boşan|korku|kaygı|depres|panik|intihar|sürpriz|gizli/i;
export const yarimUygun = (s) => Boolean(s) && !ACMA.test(s) && !konuMu(s);
export function yarimYaz(soru) {
  soru = String(soru || "").trim().slice(0, 160);
  if (yarimUygun(soru)) state.jarvis.yarim = { id: Date.now(), tarih: todayISO(), soru };
}
export function yarimSoru() {
  const j = state.jarvis || {}, y = j.yarim;
  if (y?.soru && gunFarki(y.tarih) >= 1 && gunFarki(y.tarih) <= 2 && yarimUygun(y.soru)) return { id: y.id, soru: y.soru };
  // Yazışmada JARVIS'in son sorusu cevapsız kaldıysa yapay zekâya sormadan bulunur.
  const m = (j.messages || []).at(-1), once = (j.messages || []).at(-2);
  if (!m || m.role === "user" || m.gizli || once?.gizli || m.ts === j.yarimGec || !/\?\s*$/.test(m.text || "")) return null;
  const f = gunFarki(isoGun(m.ts)), soru = String(m.text).split(/(?<=[.!?…])\s+|\n+/).filter(Boolean).at(-1).trim();
  return f >= 1 && f <= 2 && soru.length > 12 && soru.length <= 160 && yarimUygun(`${once?.text || ""} ${m.text}`) ? { id: m.ts, soru } : null;
}
export function yarimKapat() { const y = yarimSoru(); if (!y) return; if (state.jarvis.yarim?.id === y.id) state.jarvis.yarim = null; else state.jarvis.yarimGec = y.id; }
