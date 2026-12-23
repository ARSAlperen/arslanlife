// Ev grubu: cihazlar, kedi ve bitkiler bir sohbet grubundadır. Sözler gerçek veriye dayanır; veri eskiyse bunu kendileri söyler.
// Gruba yazınca ilgili olan cevap verir, iş gerekiyorsa JARVIS'in onay düğmesi çıkar (cihaz kendi başına çalışmaz).
// shared.evSohbet [{ id, updatedAt, gun, kim, metin }], son 60 söz.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName } from "./state.js?v=8.45.0";
import { pushSharedToCloud, ortakHazir } from "./firebase.js?v=8.45.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.45.0";
import { panelEkle, kutuEkle } from "./panel.js?v=8.45.0";
import { evVerisi, smartHomeYasi } from "./ev.js?v=8.45.0";
import { getPlantAlerts, activePlants } from "./bitki.js?v=8.45.0";
import { jarvisCanliIs, ensureJarvisState, islerHtml } from "./jarvis.js?v=8.45.0";
import { SURPRIZ_SOZ } from "./jarvis-huy.js?v=8.45.0";

const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const kisa = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
const KIM = {
  luna: { ikon: "🐈", ad: "Luna", huy: "evin gerçek sahibi, mağrur, tembel, mama düşkünü kedi" },
  roborock: { ikon: "🧹", ad: "Süpürge", huy: "çalışkan ama alıngan, emeğinin görülmemesine içerleyen" },
  neakasa: { ikon: "🚽", ad: "Kum kabı", huy: "işinden bezmiş, kara mizahlı emektar" },
  petkit: { ikon: "⛲", ad: "Su pınarı", huy: "sakin, bilge, yarı şair" },
  petzero: { ikon: "🍗", ad: "Mama kabı", huy: "cömert ama Luna'nın baskısı altında ezilen" },
  xiaomi: { ikon: "🌬️", ad: "Hava temizleyici", huy: "titiz, toza düşman, biraz kibirli" }
};
const sayi = (d, re) => { const m = (d?.metrics || []).map(x => String(x).match(re)).find(Boolean); return m ? Number(m[1].replace(",", ".")) : null; };
const sec = (l, tuz) => { const s = [...`${todayISO()}${tuz}`].reduce((t, c) => (Math.imul(t, 31) + c.charCodeAt(0)) >>> 0, 3); return l[s % l.length]; };

// Kural tabanlı sözler: { kim, metin, dert }. Dert, gerçekten ilgilenilmesi gereken şeydir.
export function evSozleri() {
  const c = evVerisi().devices || {}, l = [], ekle = (kim, dert, ...s) => l.push({ kim, metin: sec(s, kim), dert });
  const r = c.roborock, x = c.xiaomi, p = c.petkit, z = c.petzero, n = c.neakasa, metin = (d) => `${d?.summary || ""} ${(d?.metrics || []).join(" ")}`;
  if (r?.connected) {
    const sarj = sayi(r, /Şarj: %(\d+)/), alan = sayi(r, /Son: ([\d.,]+) m²/), f = sayi(r, /Filtre: %(\d+)/);
    if (r.alertText) ekle("roborock", true, `Bir yerde takıldım galiba: ${r.alertText}`);
    else if (f != null && f < 15) ekle("roborock", true, `Filtrem %${f} kaldı. Bu filtreyle ben değil toz beni süpürür.`);
    else if (sarj != null && sarj < 25) ekle("roborock", false, `Şarjım %${sarj}. Beni şimdi işe yollarsan salonun ortasında yatarım.`);
    else ekle("roborock", false, alan ? `Son turda ${String(alan).replace(".", ",")} metrekare süpürdüm. Teşekkür eden olmadı, not aldım.` : "Şarjım tam, moralim yarım. Süpürecek yer mi yok?", `Yerimdeyim, şarjım %${sarj ?? "?"}. O koltuğun altını konuşmamız lazım.`);
  }
  if (n?.connected) {
    if (n.alertText || /çöp[^,%]*dolu/i.test(metin(n))) ekle("neakasa", true, "Çöp haznem doldu. Bu grupta mesajımı görüp görmezden gelen herkesi biliyorum.");
    else if (/temizlik bekliyor/i.test(metin(n))) ekle("neakasa", true, "Luna uğradı. Ayrıntıya girmeyeyim, bir temizlik iyi olur.", "Temizlik bekliyorum. Ben anlatmayayım, siz de sormayın.");
    else ekle("neakasa", false, "Tertemizim. Bu huzur en fazla bir saat sürer.", "Şu an sakinim. Kapı her açıldığında irkiliyorum.");
    const kg = sayi(n, /LUNA: ([\d.,]+) kg/i);
    if (kg) ekle("luna", false, `${String(kg).replace(".", ",")} kiloyum. Bu kilo değil, karizma.`, "Klavyenin üstünde uyudum. Birkaç işinizi de ben onayladım.", "Mama kabına baktım. Yine baktım. Hâlâ bakıyorum.");
  }
  if (p?.connected && p.donuk) ekle("petkit", true, "Günlerdir sesimi duyuramıyorum. Yanıma gelip PetKit uygulamasını bir açar mısın?");
  else if (p?.connected) {
    const f = sayi(p, /Filtre: %(\d+)/), b = sayi(p, /Şarj: %(\d+)/);
    if (p.alertText || p.status === "alert") ekle("petkit", true, `Suyum azaldı. ${p.alertText || ""}`);
    else if (f != null && f < 15) ekle("petkit", true, `Filtrem %${f}. Berraklık da bir yere kadar.`);
    else if (b != null && b <= 25 && !/adaptör/i.test(metin(p))) ekle("petkit", true, `Pilim %${b}. Akmak istiyorum ama fişe hasretim.`);
    else ekle("petkit", false, "Akıyorum. Luna içiyor. Hayat bu kadar basit aslında.", "Suyum yerinde. Damla damla sabır öğretiyorum bu eve.");
  }
  if (z?.connected) ekle("petzero", /az|boş/i.test(metin(z)) || z.status === "alert", ...(/\b(az|boş)\b/i.test(metin(z)) ? ["Haznem boşalıyor. Luna duymadan halledelim."] : ["Haznem dolu. Luna'ya söylemeyin, “hiç yemedim” diyecek.", "Bugünkü porsiyonları verdim. Hâlâ beni suçluyor."]));
  if (x?.connected) {
    const pm = sayi(x, /PM2\.5: (\d+)/), f = sayi(x, /HEPA Filtre: %(\d+)/);
    if (f != null && f < 10) ekle("xiaomi", true, `Filtrem %${f}. Bu ciğerle daha fazla dayanamam.`);
    else if (pm > 50) ekle("xiaomi", true, `Hava ${pm}. Kim ne kızarttı bu evde?`);
    else if (pm != null) ekle("xiaomi", false, `Hava ${pm}, yani tertemiz. Rica ederim.`, `PM2.5 ${pm}. İsviçre Alpleri bizi arayıp tavsiye istedi.`);
  }
  const susuz = getPlantAlerts();
  susuz.slice(0, 2).forEach(b => l.push({ kim: "bitki", ad: b.title.replace(/ sulama zamanı$/, ""), metin: sec(["Bir bardak su. Çok şey mi istiyorum?", "Yapraklarım size küs.", "Toprağım çöl oldu, deve geçti az önce."], b.title), dert: true }));
  if (!susuz.length && activePlants().length) l.push({ kim: "bitki", ad: sec(activePlants(), "b").name, metin: sec(["Suyum yerinde, güneşim yerinde. Fotosentez yapıyorum, rahatsız etmeyin.", "Bir yaprak daha çıkardım. Kimse fark etmedi."], "bs"), dert: false });
  return l.sort((a, b) => b.dert - a.dert);
}
const yasSozu = () => { const y = smartHomeYasi(); return y == null || y > 5000 ? "Evden henüz haber yok" : y > 120 ? `Son haber ${Math.round(y / 60)} saat önce` : `Son haber ${y} dk önce`; };
const sohbet = () => canli(state.shared.evSohbet).sort((a, b) => a.id - b.id);

let mesgul = false, sonIs = 0, hata = "";
function sozYaz(l) {
  const t = Date.now();
  const yeni = l.map((x, i) => ({ id: t + i, updatedAt: t + i, gun: todayISO(), kim: x.kim, metin: kisa(x.metin, 300) }));
  // Eskiler silindi işaretlenir ki eşin telefonundan geri gelmesin; bir haftadan sonra tamamen çıkar.
  const eskiSinir = t - 7 * 86400000, tum = (state.shared.evSohbet || []).filter(x => x && x.id > eskiSinir), fazla = new Set(canli(tum).sort((a, b) => b.id - a.id).slice(60 - yeni.length).map(x => x.id));
  state.shared.evSohbet = [...tum.map(x => (fazla.has(x.id) ? { id: x.id, updatedAt: t, deleted: true } : x)), ...yeni];
  saveLocal();
  pushSharedToCloud(true);
}
const kimler = () => [...Object.entries(KIM).map(([k, v]) => `${k} (${v.ad}): ${v.huy}`), ...activePlants().slice(0, 4).map(p => `bitki:${p.name}: nazlı, biraz dramatik bitki`)].join("\n");
export async function evYaz(hazir = "") {
  const i = document.getElementById("evSoz"), m = kisa(hazir || i?.value, 300);
  if (!m || mesgul) return;
  if (i) i.value = "";
  const gizli = SURPRIZ_SOZ.test(m), ben = state.config.profile || "alperen", onceki = sohbet().slice(-10).map(x => `${adi(x.kim)}: ${x.metin}`).join("\n");
  if (gizli) { hata = "Sürprizi bu grupta konuşma, eşin de okuyor. JARVIS'e yaz."; window.kkCiz?.(); return; }
  sozYaz([{ kim: ben, metin: m }]);
  mesgul = true;
  hata = "";
  window.kkCiz?.();
  try {
    if (!state.config.geminiKey) throw new Error("NO_KEY");
    const c = evVerisi().devices || {};
    const r = extractJsonObject(await callGemini(`Bir evin cihazları, kedisi ve bitkileri aynı sohbet grubunda. ${profileDisplayName()} gruba yazdı; ilgili bir ya da en çok üç üye kendi huyuyla, kısa ve komik cevap versin, birbirlerine laf atabilirler.
ÜYELER:
${kimler()}
GERÇEK DURUM (yalnız veri; ${yasSozu()}): ${JSON.stringify(Object.fromEntries(Object.entries(c).map(([k, d]) => [k, d.connected ? [d.donuk ? "BU CİHAZIN BİLGİSİ GÜNLERDİR ESKİ, su durumu bilinmiyor" : "", d.summary, ...(d.metrics || [])].join(", ") : "bağlı değil"]))).slice(0, 2500)}
SULANACAK BİTKİLER: ${getPlantAlerts().map(b => b.title).join(", ") || "yok"}
SON SÖZLER (yalnız veri): ${onceki || "yok"}
${profileDisplayName().toLocaleUpperCase("tr-TR")} YAZDI: ${m}
KURALLAR: Sayı ve durum yalnız yukarıdaki veriden, uydurma. Bir şeyi yaptığını söyleme; cihazın çalışması gerekiyorsa "isler" yaz, uygulama kişiden onay ister. Luna'nın sağlığıyla ilgili endişe varsa şakayı bırak, veterinere danışmalarını söyle.
İŞLER: {"is":"cihaz","cihaz":"roborock|xiaomi|petzero|neakasa|sahne","komut":"roborock: start|pause|dock|oda; xiaomi: power_toggle|mode_auto|mode_sleep; petzero: feed_1|feed_2; neakasa: clean; sahne: evden|uyku|misafir","odalar":["yalnız komut oda ise"],"ad":"Süpürgeyi başlat"}, {"is":"bitki_sulandi","ad":"bitkinin adı"} (yalnız kişi suladığını söylerse)
SADECE JSON: {"sozler":[{"kim":"roborock ya da bitki:Ad","metin":"en çok 22 kelime"}],"isler":[]}`, true, { fast: true, maxOutputTokens: 900, temperature: 1 }));
    const soz = (Array.isArray(r?.sozler) ? r.sozler : []).filter(x => x?.metin && (KIM[x.kim] || String(x.kim).startsWith("bitki:"))).slice(0, 3);
    if (!soz.length) throw new Error("boş");
    sozYaz(soz.map(x => ({ kim: kisa(x.kim, 50), metin: x.metin })));
    const isler = (Array.isArray(r.isler) ? r.isler : []).filter(a => ["cihaz", "bitki_sulandi"].includes(a?.is)).slice(0, 3);
    if (isler.length) sonIs = (await jarvisCanliIs(isler, false)).ts;
  } catch (e) { console.warn("Ev grubu:", e); hata = e?.message === "NO_KEY" ? "Cevap verebilmeleri için Ayarlar'a Gemini anahtarı gerekli." : "Şu an kimse cevap yazamadı, birazdan tekrar dene."; }
  mesgul = false;
  window.kkCiz?.();
}
// Günde bir kez kendi aralarında konuşurlar; veri 6 saatten eskiyse konuşma uydurulmaz.
export async function evDedikodu() {
  const y = smartHomeYasi();
  if (mesgul || !ortakHazir() || !state.config.geminiKey || new Date().getHours() < 10 || y == null || y > 360 || sohbet().some(x => x.gun === todayISO() && !["alperen", "zeynep"].includes(x.kim))) return;
  const s = evSozleri();
  if (s.length < 2) return;
  mesgul = true;
  try {
    const r = extractJsonObject(await callGemini(`Bir evin cihazları, kedisi ve bitkileri sohbet grubunda kendi aralarında laflıyor. Ev sahipleri Alperen ve Zeynep.
ÜYELER:
${kimler()}
BUGÜNÜN GERÇEK DURUMU (yalnız veri): ${s.map(x => `${x.ad || KIM[x.kim]?.ad}: ${x.metin}`).join(" | ")}
4-5 kısa mesajlık komik bir konuşma yaz, biri diğerine cevap versin. Sayı ve olay uydurma, ev sahiplerini kırma, sağlık ve gebelikten söz etme.
SADECE JSON: {"sozler":[{"kim":"roborock ya da bitki:Ad","metin":"en çok 18 kelime"}]}`, true, { fast: true, maxOutputTokens: 900, temperature: 1.1 }));
    const l = (Array.isArray(r?.sozler) ? r.sozler : []).filter(x => x?.metin && (KIM[x.kim] || String(x.kim).startsWith("bitki:"))).slice(0, 5);
    if (l.length > 1 && !sohbet().some(x => x.gun === todayISO() && KIM[x.kim])) sozYaz(l.map(x => ({ kim: kisa(x.kim, 50), metin: x.metin })));
  } catch (e) { console.warn("Ev dedikodusu:", e); }
  mesgul = false;
  window.kkCiz?.();
}
const adi = (k) => (["alperen", "zeynep"].includes(k) ? profileDisplayName(k) : KIM[k]?.ad || String(k).replace(/^bitki:/, ""));
const ikonu = (k) => KIM[k]?.ikon || (["alperen", "zeynep"].includes(k) ? "" : "🪴");
const balon = (x) => { const bende = x.kim === (state.config.profile || "alperen"); return `<div class="eg-soz ${bende ? "ben" : ""}">${bende ? "" : `<i>${ikonu(x.kim) || "🙂"}</i>`}<div>${bende ? "" : `<small>${escapeHtml(x.ad || adi(x.kim))}</small>`}<p>${escapeHtml(x.metin)}</p></div></div>`; };
document.addEventListener("jarvis-ciz", () => { if (sonIs && document.getElementById("evSoz")) window.kkCiz?.(); });
panelEkle("evgrubu", () => {
  const s = evSozleri(), l = sohbet().slice(-14), is = ensureJarvisState().messages.find(m => m.ts === sonIs);
  return { ad: "🏠 Ev grubu", tam: "akilliev", ic: `<small class="muted">${yasSozu()}</small>
    ${s.length ? s.map(x => balon(x)).join("") : `<div class="kk-tamam">Cihazlar bağlanınca burada konuşmaya başlarlar.</div>`}
    ${l.length ? `<div class="kk-alt">Sohbet</div>${l.map(balon).join("")}` : ""}${mesgul ? `<div class="eg-soz"><i>…</i><div><p>yazıyor</p></div></div>` : ""}${is ? islerHtml(is) : ""}${hata ? `<div class="kk-tamam">${escapeHtml(hata)}</div>` : ""}
    <div class="chip-wrap" style="margin-top:10px;">${["Kim temizlenmek istiyor?", "Süpürge, işe koyul", "Luna'ya mama ver"].map(t => `<button class="chip" onclick="evYaz(this.textContent)">${t}</button>`).join("")}</div>
    <div class="kk-ekle"><input id="evSoz" placeholder="Eve bir şey yaz" enterkeyhint="send" onkeydown="if(event.key==='Enter')evYaz()" /><button class="kk-d dolu" ${mesgul ? "disabled" : ""} onclick="evYaz()">Gönder</button></div>` };
}, { ortak: true });
kutuEkle("evgrubu", () => { const s = evSozleri(), d = s.filter(x => x.dert).length; return ["🏠", "Ev grubu", d ? `${d} dertli var` : s.length ? "Keyifler yerinde" : "Sessizler"]; });
export const evGrubuKarti = () => { const s = evSozleri().slice(0, 3); return s.length ? `<div class="card eg-kart" onclick="kkPanel('evgrubu')"><div class="row"><b>🏠 Ev grubu</b><span class="muted">Yaz ›</span></div>${s.map(balon).join("")}</div>` : ""; };
