// Canlı macera: anlatıcısı yapay zekâ olan iki kişilik hikâye. Her sahnede herkese ayrı gizli bilgi ve ayrı seçenek gelir.
// Kayıtlar shared.oyun içinde: "masa-mac" { o, tema, s: [{ metin, gizli: {alperen, zeynep}, secenek: {alperen: [], zeynep: []}, son }] },
// "masa-mc-<kişi>" { o, n, v }: o sahnedeki hamle. Panel adı "oy-" ile başladığı için açıkken 5 sn'de bir tazelenir.
import { D } from "./oyun-kap.js?v=9.92.0";
import { panelEkle } from "./panel.js?v=9.92.0";
import { konuMu } from "./suzgec.js?v=9.92.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.92.0";

const AD = { alperen: "Alperen", zeynep: "Zeynep" }, KISI = ["alperen", "zeynep"];
export const TEMA = ["Gece kapanan bir müzede mahsur kaldınız", "Issız bir adaya düştünüz, adada bir tuhaflık var", "Uzay gemisinde uyandınız, mürettebat kayıp", "Ra ve Luna'nın yönettiği kedi şehrindesiniz", "Yılbaşı gecesi durmayan bir trende herkes bir şey saklıyor"];
// Bağlantı ya da yapay zekâ yoksa hikâye durmasın.
const YEDEK = [
  "Işıklar bir anda söndü. Karanlıkta biri sizin adınızı fısıldıyor.",
  "Yerde yarısı yırtık bir harita buldunuz. Diğer yarısı bir kedinin ağzında.",
  "Karşınıza kendini “kapıcı” diye tanıtan bir penguen çıktı. Geçmek için bir şey istiyor.",
  "Uzaktan müzik geliyor. Yaklaştıkça sesin bir duvarın içinden geldiğini anlıyorsunuz.",
  "Cebinizde daha önce olmayan bir anahtar var. Üzerinde “sakın” yazıyor."
];
const kod = (s) => D.kod(s);
const hikaye = () => D.kayit("masa-mac");
const hamle = (h, kisi) => { const x = D.kayit(`masa-mc-${kisi}`); return x?.o === h.o && x.n === h.s.length - 1 ? x.v : undefined; };
const temiz = (s, n = 500) => String(s || "").trim().slice(0, n);
const uclu = (l) => (Array.isArray(l) ? l.map(x => temiz(x, 90)).filter(Boolean).slice(0, 3) : []);

export function sahneOku(ham) {
  let o;
  try { o = extractJsonObject(ham); } catch { return null; }
  const s = { metin: temiz(o?.metin, 900), gizli: {}, secenek: {}, son: Boolean(o?.son) };
  if (!s.metin || konuMu(JSON.stringify(o))) return null;
  for (const k of KISI) { s.gizli[k] = temiz(o.gizli?.[k], 240); s.secenek[k] = uclu(o.secenek?.[k]); if (!s.son && s.secenek[k].length < 2) return null; }
  return s;
}
function istem(h, finale) {
  const gecmis = h.s.slice(-7).map((x, i) => `${i + 1}. ${x.metin}${x.h ? ` | Alperen: ${x.h.alperen} | Zeynep: ${x.h.zeynep}` : ""}`).join("\n");
  return `Sen iki kişilik bir masa oyununun anlatıcısısın. Oyuncular Alperen ve Zeynep, bir mekânda yan yana oturup telefondan oynuyor; amaç gülmek ve konuşmak.
TEMA: ${h.tema}
${gecmis ? `ŞU ANA KADAR (eskiden yeniye, yanında oyuncuların hamleleri):\n${gecmis}` : "Bu ilk sahne."}
KURALLAR: Türkçe, sıcak ve komik, merak uyandıran. İki oyuncunun hamlesi de sonucu gerçekten değiştirsin. "metin" en çok 80 kelime, yüksek sesle okunacak. Her oyuncuya yalnız kendisinin göreceği bir "gizli" bilgi ver (ipucu, sır ya da kişisel görev), öbürünü konuşmaya zorlasın. Her oyuncuya 3 kısa ve birbirinden çok farklı seçenek ver, en az biri saçma olsun. Vahşet, ölüm, kavga ettirme, geçmişi sorma yok. Ra ve Luna onların kedileri, arada görünebilir.
${finale ? "Bu FİNAL sahnesi: hikâyeyi sürprizli ve tatlı bitir, ikisine de birer komik unvan ver. son=true, seçenek verme." : `Sahne ${h.s.length + 1}. ${h.s.length >= 14 ? "Sona yaklaş." : ""} son=false.`}
SADECE JSON: {"metin":"","gizli":{"alperen":"","zeynep":""},"secenek":{"alperen":["","",""],"zeynep":["","",""]},"son":false}`;
}

let mesgul = false, hata = "";
async function yazdir(finale) {
  const h = hikaye();
  if (!h || mesgul) return;
  const boy = h.s.length;
  mesgul = true; hata = ""; D.ciz();
  try {
    const s = sahneOku(await callGemini(istem(h, finale), true, { preferLite: false, temperature: 1.1, sure: 30000 }));
    if (!s) throw new Error("Cevap anlaşılamadı");
    ekle(h.o, boy, finale ? { ...s, son: true } : s);
  } catch (e) {
    console.warn("Macera:", e);
    hata = e?.message === "NO_KEY" ? "Bu telefonda yapay zekâ anahtarı yok; hikâyeyi öteki telefondan sürdürün." : "Anlatıcı cevap vermedi. Yeniden deneyin ya da yapay zekâsız devam edin.";
  } finally { mesgul = false; D.ciz(); }
}
// Sahne yalnız beklenen yere eklenir: öteki telefon daha önce eklediyse ikinci kez eklenmez.
function ekle(o, boy, sahne) {
  const h = hikaye();
  if (!h || h.o !== o || h.s.length !== boy) return;
  const s = [...h.s];
  if (boy) s[boy - 1] = { ...s[boy - 1], h: Object.fromEntries(KISI.map(k => [k, hamle(h, k) || "bekledi"])) };
  D.yaz("masa-mac", { t: D.bugun(), o, tema: h.tema, s: [...s, sahne] });
}
function oyna(v) {
  const h = hikaye();
  if (!h || hamle(h, D.ben()) !== undefined) return;
  D.yaz(`masa-mc-${D.ben()}`, { t: D.bugun(), o: h.o, n: h.s.length - 1, v });
  D.ciz();
  if (hamle(h, D.esId()) !== undefined) yazdir(false);
}
const EYLEM = {
  basla: (i) => {
    const tema = i === -1 ? temiz(document.getElementById("mcTema")?.value, 120) : TEMA[i];
    if (!tema) return;
    if (konuMu(tema)) { D.toast("Bunu kaydedemedim, başka türlü yaz."); return; }
    D.yaz("masa-mac", { t: D.bugun(), o: Date.now(), tema, s: [] });
    yazdir(false);
  },
  sec: (i) => { const h = hikaye(), v = h?.s.at(-1)?.secenek[D.ben()]?.[i]; if (v) oyna(v); },
  yaz: () => { const e = document.getElementById("mcHamle"), v = temiz(e?.value, 160); if (!v) { e?.focus(); return; } if (konuMu(v)) { D.toast("Bunu kaydedemedim, başka türlü yaz."); return; } e.value = ""; oyna(v); },
  surdur: () => yazdir(false),
  final: () => yazdir(true),
  yedek: () => {
    const h = hikaye();
    if (!h) return;
    const n = h.s.length, sec = { alperen: ["Üstüne git", "Saklan", "Pazarlık yap"], zeynep: ["İncele", "Ra'ya sor", "Şarkı söyle"] };
    hata = "";
    ekle(h.o, n, { metin: YEDEK[n % YEDEK.length], gizli: { alperen: "", zeynep: "" }, secenek: sec, son: false });
    D.ciz();
  },
  yeni: () => { D.yaz("masa-mac", { t: D.bugun(), o: 0, tema: "", s: [] }); hata = ""; D.ciz(); }
};
export function macYap(eylem, ...x) { EYLEM[eylem]?.(...x); }

const dugme = (eylem, yazi, x = "", ek = "dolu tam") => `<button class="kk-d ${ek}" onclick="macYap('${eylem}'${x === "" ? "" : `,${x}`})">${yazi}</button>`;
let sonSahne = "";
export function macHtml() {
  const h = hikaye();
  const geri = `<button class="kk-d tam" onclick="kkPanel('oy-masa')">‹ Masa gecesine dön</button>`;
  if (!h?.o) return `<div class="ms"><p class="ms-metin">Anlatıcı yapay zekâ. İkiniz de kendi telefonunuzdan hamle yaparsınız, hikâye ona göre yürür. Biriniz bir tema seçsin.</p>${TEMA.map((t, i) => `<button class="ms-secenek" onclick="macYap('basla',${i})">${kod(t)}</button>`).join("")}<input id="mcTema" class="ms-in" placeholder="Ya da kendi temanız" autocomplete="off" />${dugme("basla", "Bu temayla başla", -1)}${geri}</div>`;
  const n = h.s.length, s = h.s.at(-1), alt = `<div class="ms-alt">${n && !s.son ? dugme("final", "Finali getir", "", "") : ""}${dugme("yeni", "Yeni hikâye", "", "")}</div>${geri}`;
  const uyari = hata ? `<div class="ms-bekle">${kod(hata)}</div>` : "";
  if (!n) return `<div class="ms"><div class="ms-kart"><p class="ms-metin">${mesgul ? "Anlatıcı ilk sahneyi yazıyor…" : "İlk sahne bekleniyor…"}</p>${mesgul ? "" : dugme("surdur", "Anlatıcıyı çağır")}${uyari}${hata ? dugme("yedek", "Yapay zekâsız devam et", "", "tam") : ""}</div>${alt}</div>`;
  const ben = hamle(h, D.ben()), es = hamle(h, D.esId()), anahtar = `${h.o}:${n}`;
  if (anahtar !== sonSahne) { sonSahne = anahtar; const e = document.getElementById("mcHamle"); if (e) e.value = ""; if (typeof setTimeout === "function") setTimeout(() => document.querySelector("#kkPanel .kk-cek")?.scrollTo?.(0, 0), 0); }
  const once = n > 1 ? h.s[n - 2].h : null;
  let oyunAlani = "";
  if (s.son) oyunAlani = `<div class="ms-diploma">Son. 🎬</div>`;
  else if (ben === undefined) oyunAlani = `${s.secenek[D.ben()].map((x, i) => `<button class="ms-secenek" onclick="macYap('sec',${i})">${kod(x)}</button>`).join("")}<input id="mcHamle" class="ms-in" placeholder="Ya da kendi hamleni yaz" autocomplete="off" enterkeyhint="done" onkeydown="if(event.key==='Enter')macYap('yaz')" />${dugme("yaz", "Hamlemi yap")}`;
  else if (es === undefined) oyunAlani = `<div class="ms-kendi">${kod(ben)}</div><div class="ms-bekle">${kod(D.es())} bekleniyor.</div>`;
  else oyunAlani = `<div class="ms-kendi">Sen: ${kod(ben)}<br>${kod(D.es())}: ${kod(es)}</div>${mesgul ? `<div class="ms-bekle">Anlatıcı yazıyor…</div>` : dugme("surdur", "Hikâyeyi sürdür")}`;
  return `<div class="ms"><div class="ms-kart"><div class="ms-no">${n}. sahne</div>${once ? `<div class="ms-bekle">Alperen: ${kod(once.alperen)} · Zeynep: ${kod(once.zeynep)}</div>` : ""}<p class="ms-metin">${kod(s.metin)}</p>${s.gizli[D.ben()] ? `<div class="ms-gorev">🤫 Yalnız sana: ${kod(s.gizli[D.ben()])}</div>` : ""}${oyunAlani}${uyari}${hata ? dugme("yedek", "Yapay zekâsız devam et", "", "tam") : ""}</div>${alt}</div>`;
}
panelEkle("oy-macera", () => ({ ad: "🗺️ Canlı macera", ic: macHtml() }), { ortak: true });
