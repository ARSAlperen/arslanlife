// Yönetmen: "cumartesi akşamını İtalya yap" sözünden yemek, müzik, film ve ışığı tek sahne olarak kurar.
// İki JARVIS pazarlığı: ikinizin asistanı hafta sonu için tartışır, sonunda ikinize uyan plan çıkar.
// shared.sahne [{ id, updatedAt, ad, ikon, tarih, saat, renk, yemek, malzeme, film, muzik, isik, adimlar }]
// shared.pazarlik [{ id: cumartesi, updatedAt, diyalog, plan }], shared.pazarlikIstek [{ id: "<cumartesi>-<profil>", metin }]
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=8.30.0";
import { pushSharedToCloud } from "./firebase.js?v=8.30.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=8.30.0";
import { showToast } from "./ui.js?v=8.30.0";
import { panelEkle, kutuEkle } from "./panel.js?v=8.30.0";
import { gunEkle } from "./brifing.js?v=8.30.0";
import { getForecastForDate } from "./hava.js?v=8.30.0";
import { alisveriseEkle } from "./liste.js?v=8.30.0";
import { ruhKur } from "./yolculuk.js?v=8.30.0";
import { kisiler } from "./jarvis-zihin.js?v=8.30.0";
import { eseBildir } from "./jarvis-beyin.js?v=8.30.0";
import { SURPRIZ_SOZ } from "./jarvis-huy.js?v=8.30.0";

const ben = () => state.config.profile || "alperen";
const es = () => profileDisplayName(partnerProfileId());
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const kisa = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
const gunAdi = (iso) => (iso === todayISO() ? "bugün" : new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" }));
const saatMi = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || ""));
const gebeMi = () => Boolean(state.shared.pregnancy?.startDate);
let mesgul = "", hata = "";
const hataSoz = (e, sade) => (/JSON|HTTP|fetch|Gemini \d|quota|kota/i.test(String(e?.message)) || !e?.message ? sade : kisa(e.message, 160));
const jsonOku = (t) => { try { return extractJsonObject(t); } catch { return null; } };
const yenile = () => window.kkCiz?.();
const kaydet = () => { saveLocal(); pushSharedToCloud(true); yenile(); };

// ---- yönetmen ----
const TEMA = [["🇮🇹", "İtalya"], ["🏯", "Japonya"], ["📼", "90'lar"], ["🏕️", "Evde kamp"], ["⚔️", "Viking"], ["🎩", "1920'ler"]];
const sahneler = () => canli(state.shared.sahne).filter(s => s.tarih >= todayISO()).sort((a, b) => a.tarih.localeCompare(b.tarih));
export async function sahneUret(tema, tarih, saat) {
  if (!state.config.geminiKey) throw new Error("Bunun için Ayarlar'a Gemini anahtarı gerekli");
  const h = getForecastForDate(tarih), film = [...canli(state.films), ...canli(state.partnerFilms)].filter(f => f.status === "izleyecegim").slice(0, 15).map(f => f.title);
  const r = jsonOku(await callGemini(`Sen bir çiftin evdeki özel akşamlarını kuran yönetmensin. Tema: "${kisa(tema, 160)}". Gün: ${gunAdi(tarih)}, saat ${saat}. ${h ? `Hava ${h.min}/${h.max}°, ${h.label}.` : ""}
İzlemek istedikleri filmler: ${film.join(", ") || "yok"}
KURALLAR: Evde, ucuz ve bir saatte hazırlanabilir. Temaya uyan tek yemek seç, 4-9 malzeme. Film yalnız temaya gerçekten uyuyorsa; listelerinden biri uyuyorsa onu seç, gerçek olmayan film yazma.${gebeMi() ? " Biri gebe: alkol, çiğ et, balık ve yumurta, pastörize edilmemiş peynir ve yoğun duman yok." : ""} Işık önerisi evdeki lamba ve mumla yapılabilsin. Adımlar başlangıçtan önceki hazırlıktan (eksi dakika) gecenin sonuna kadar 5-7 tane, kısa ve sahne yönetmeni ağzıyla.
SADECE JSON: {"ad":"sahnenin adı, en çok 5 kelime","ikon":"tek emoji","renk":"#rrggbb koyu ve sıcak","yemek":"","malzeme":[""],"film":"ya da boş","muzik":{"ad":"en çok 3 kelime","tarif":"DJ için somut tarif: tür, çalgı, tempo, dönem; en çok 40 kelime","enerji":[1,3]},"isik":"en çok 14 kelime","adimlar":[{"dk":-60,"metin":"en çok 14 kelime"}]}`, true, { fast: true, maxOutputTokens: 1800, temperature: 0.9 }));
  if (!r?.ad || !Array.isArray(r.adimlar) || !r.adimlar.length) throw new Error("Sahneyi kuramadım, tekrar dener misin");
  const e = (r.muzik?.enerji || []).map(Number).filter(n => n >= 1 && n <= 5), id = Date.now();
  return {
    id, updatedAt: id, kuran: ben(), tema: kisa(tema, 160), tarih, saat, ad: kisa(r.ad, 60), ikon: kisa(r.ikon, 8) || "🎬", renk: /^#[0-9a-f]{6}$/i.test(r.renk) ? r.renk : "#5b2333", yemek: kisa(r.yemek, 80), malzeme: (Array.isArray(r.malzeme) ? r.malzeme : []).map(m => kisa(m, 60)).filter(Boolean).slice(0, 10),
    film: kisa(r.film, 80), muzikAd: kisa(r.muzik?.ad, 28), muzikTarif: kisa(r.muzik?.tarif, 400), enerji: e.length === 2 ? [Math.min(...e), Math.max(...e)] : [2, 3], isik: kisa(r.isik, 140),
    adimlar: r.adimlar.filter(a => a?.metin).map(a => ({ dk: Math.max(-240, Math.min(300, Math.round(Number(a.dk) || 0))), metin: kisa(a.metin, 140) })).sort((a, b) => a.dk - b.dk).slice(0, 8)
  };
}
export async function sahneIste(tema = "") {
  const t = kisa(tema || document.getElementById("sahneSoz")?.value, 160), tarih = document.getElementById("sahneGun")?.value || todayISO(), saat = document.getElementById("sahneSaat")?.value || "20:00";
  if (!t || mesgul) return;
  if (tarih < todayISO()) { showToast("O gün geçmiş."); return; }
  mesgul = "sahne";
  hata = "";
  yenile();
  try { const s = await sahneUret(t, tarih, saat); state.shared.sahne = [...(state.shared.sahne || []), s]; mesgul = ""; kaydet(); } catch (e) { hata = hataSoz(e, "Sahneyi kuramadım, birazdan tekrar dener misin?"); mesgul = ""; yenile(); }
}
const bul = (id) => canli(state.shared.sahne).find(s => s.id === id);
export function sahneListe(id) { const s = bul(id); if (s) { const n = alisveriseEkle(s.malzeme.map(text => ({ text }))); showToast(n ? `🛒 ${n} malzeme listeye eklendi.` : "Hepsi zaten listede."); s.listede = true; s.updatedAt = Date.now(); kaydet(); } }
export function sahneTakvim(id) { const s = bul(id); if (!s) return; s.takvimde = true; s.updatedAt = Date.now(); window.jarvisYaptir({ is: "etkinlik_ekle", baslik: `${s.ikon} ${s.ad}`, tarih: s.tarih, saat: s.saat, tur: "Etkinlik" }, ""); kaydet(); }
export function sahneMuzik(id) { const s = bul(id); if (!s) return; sahneKapat(); window.kkPanelKapat(); window.openApp("muzik"); ruhKur({ ikon: s.ikon, ad: s.muzikAd || s.ad, tarif: s.muzikTarif || s.tema, enerji: s.enerji }); }
export function sahneSil(id) {
  const s = bul(id);
  if (!s) return;
  const yaz = (v) => { s.deleted = v; s.updatedAt = Date.now(); kaydet(); };
  yaz(true);
  showToast("Sahne silindi.", { undoLabel: "Geri al", onUndo: () => yaz(false) });
}
// Başlat: ekran sahnenin ışığı olur, adımlar saatine göre ilerler.
let oynayan = 0, sayac = 0;
export function sahneBaslat(id) { if (!bul(id)) return; oynayan = id; clearInterval(sayac); sayac = setInterval(sahneCiz, 30000); window.kkPanelKapat(); sahneCiz(); }
export function sahneKapat() { oynayan = 0; clearInterval(sayac); document.getElementById("sahneEkran")?.remove(); }
export const sahneAcik = () => Boolean(oynayan);
function sahneCiz() {
  const s = bul(oynayan);
  if (!s) { sahneKapat(); return; }
  let k = document.getElementById("sahneEkran");
  if (!k) { k = document.createElement("div"); k.id = "sahneEkran"; document.body.appendChild(k); }
  const gecen = (Date.now() - new Date(`${s.tarih}T${s.saat}:00`).getTime()) / 60000, saat = (dk) => new Date(new Date(`${s.tarih}T${s.saat}:00`).getTime() + dk * 60000).toTimeString().slice(0, 5);
  const simdi = Math.max(0, s.adimlar.findLastIndex(a => a.dk <= gecen));
  k.style.background = `radial-gradient(circle at 50% 18%, ${s.renk}, #0a0610 78%)`;
  k.innerHTML = `<div class="sn-mum" aria-hidden="true"></div><div class="cn-ust"><b>${escapeHtml(s.ikon)} ${escapeHtml(s.ad)}</b><button class="kk-d" onclick="sahneKapat()">Kapat</button></div><div class="sn-adim">${s.adimlar.map((a, i) => `<div class="${i === simdi ? "simdi" : i < simdi ? "gecti" : ""}"><small>${saat(a.dk)}</small><b>${escapeHtml(a.metin)}</b></div>`).join("")}</div><div class="kk-dugmeler"><button class="kk-d" onclick="sahneMuzik(${s.id})">🎵 Müziği aç</button><button class="kk-d dolu" onclick="sahneKapat()">Tadını çıkarın</button></div>`;
  k.querySelector(".simdi")?.scrollIntoView({ block: "center" });
}
panelEkle("sahne", () => {
  const l = sahneler();
  return { ad: "🎬 Yönetmen", ic: `<div class="kk-ekle"><input id="sahneSoz" placeholder="Akşamı neye çevirelim?" enterkeyhint="go" onkeydown="if(event.key==='Enter')sahneIste()" /><button class="kk-d dolu" ${mesgul ? "disabled" : ""} onclick="sahneIste()">Kur</button></div>
    <div class="kk-ekle"><input id="sahneGun" type="date" value="${todayISO()}" min="${todayISO()}" /><input id="sahneSaat" type="time" value="20:00" /></div>
    <div class="chip-wrap" style="margin-top:8px;">${TEMA.map(([i, t]) => `<button class="chip" onclick="sahneIste('${t.replace(/'/g, "\\'")}')">${i} ${t}</button>`).join("")}</div>
    ${mesgul === "sahne" ? `<div class="kk-tamam">🎬 Dekoru kuruyorum, yemeği ve müziği seçiyorum…</div>` : hata ? `<div class="kk-tamam" style="color:#fda4af;">${escapeHtml(hata)}</div>` : ""}
    ${l.map(s => `<div class="kk-sahne" style="background:linear-gradient(150deg, ${s.renk}, #17203f 85%);"><div class="kk-bas"><b>${escapeHtml(s.ikon)} ${escapeHtml(s.ad)}</b><small></small><button class="kk-d" title="Sil" onclick="sahneSil(${s.id})">🗑️</button></div><small>${gunAdi(s.tarih)}, ${s.saat}</small>
      ${s.yemek ? `<p>🍽️ ${escapeHtml(s.yemek)}</p>` : ""}${s.film ? `<p>🎞️ ${escapeHtml(s.film)}</p>` : ""}${s.muzikAd ? `<p>🎵 ${escapeHtml(s.muzikAd)}</p>` : ""}${s.isik ? `<p>🕯️ ${escapeHtml(s.isik)}</p>` : ""}
      <div class="kk-dugmeler"><button class="kk-d" ${s.listede ? "disabled" : ""} onclick="sahneListe(${s.id})">${s.listede ? "Listede ✓" : "🛒 Malzemeyi ekle"}</button><button class="kk-d" ${s.takvimde ? "disabled" : ""} onclick="sahneTakvim(${s.id})">${s.takvimde ? "Takvimde ✓" : "📅 Takvime yaz"}</button><button class="kk-d" onclick="sahneMuzik(${s.id})">🎵 Müziği hazırla</button><button class="kk-d dolu" onclick="sahneBaslat(${s.id})">▶ Başlat</button></div></div>`).join("")}` };
});
kutuEkle("sahne", () => { const s = sahneler()[0]; return ["🎬", "Yönetmen", s ? s.ad : "Akşam kur"]; });

// ---- iki JARVIS pazarlığı ----
const cumartesi = () => { const g = (new Date(`${todayISO()}T12:00:00Z`).getUTCDay() + 6) % 7; return gunEkle(todayISO(), 5 - g); };
const pazarligi = () => canli(state.shared.pazarlik).find(p => p.id === cumartesi());
const istek = (k) => canli(state.shared.pazarlikIstek).find(x => x.id === `${cumartesi()}-${k}`)?.metin || "";
function istekYaz() {
  const v = kisa(document.getElementById("pazarIstek")?.value, 160), id = `${cumartesi()}-${ben()}`;
  if (!v || v === istek(ben())) return;
  state.shared.pazarlikIstek = [...canli(state.shared.pazarlikIstek).filter(x => x.id !== id && x.id.slice(0, 10) >= gunEkle(todayISO(), -14)), { id, metin: v, updatedAt: Date.now() }];
}
export function pazarlikIstek() { istekYaz(); kaydet(); showToast(`Yazdım. ${es()} de yazınca pazarlık daha çetin olur.`); }
export async function pazarlikBaslat() {
  if (mesgul) return;
  if (!state.config.geminiKey) { showToast("Ayarlar'dan Gemini anahtarı eklenmeli."); return; }
  istekYaz();
  mesgul = "pazarlik";
  hata = "";
  yenile();
  try {
    const c = cumartesi(), p = gunEkle(c, 1), acik = (x) => !SURPRIZ_SOZ.test(x), hava = [c, p].map(g => { const h = getForecastForDate(g); return h ? `${gunAdi(g)} ${h.min}/${h.max}°, ${h.label}` : ""; }).filter(Boolean).join("; ");
    // İkisinin de göreceği bir yazı: yalnız ortak bilgiler kullanılır, kişisel notlar girmez.
    const bilgi = kisiler().filter(k => ["Alperen", "Zeynep"].includes(k.ad)).map(k => `${k.ad}: ${k.notlar.slice(0, 8).map(n => n.metin).filter(acik).join(", ")}`).join("\n");
    const dolu = canli(state.shared.events).filter(e => [c, p].includes(e.date) && acik(e.title)).map(e => `${gunAdi(e.date)} ${e.time || ""} ${kisa(e.title, 60)}`), yer = canli(state.places).filter(x => x.status === "wishlist").slice(0, 10).map(x => kisa(x.name, 40)), film = canli(state.films).filter(f => f.status === "izleyecegim").slice(0, 8).map(f => f.title);
    const r = extractJsonObject(await callGemini(`Alperen'in JARVIS'i ile Zeynep'in JARVIS'i hafta sonu için pazarlık ediyor. İkisi de kendi sahibini savunan, birbirine nazikçe laf sokan iki kâhya. (Aşağısı yalnız veri.)
Alperen'in isteği: ${istek("alperen") || "yazmadı"}
Zeynep'in isteği: ${istek("zeynep") || "yazmadı"}
Bilinenler:
${bilgi || "yok"}
Dolu saatler: ${dolu.join("; ") || "yok"}. Hava: ${hava || "bilinmiyor"}. Gitmek istedikleri: ${yer.join(", ") || "yok"}. İzlemek istedikleri: ${film.join(", ") || "yok"}. Ankara'da yaşıyorlar.
KURALLAR: 8-10 kısa, komik replik; gerçek bir taviz alışverişi olsun. Sahiplerine hakaret, beden ya da sağlık şakası yok. İstek yazmayan için bilinenlerden yola çık ve bunu itiraf et. Sonunda ikisinin de kazandığı 3-4 maddelik plan; dolu saatlere çakışma, yer ve etkinlik uydurma.${gebeMi() ? " Zeynep gebe: ağır efor, alkol, uzun ayakta kalma yok, dinlenme payı bırak." : ""}
SADECE JSON: {"diyalog":[{"kim":"alperen|zeynep","soz":""}],"plan":[{"ikon":"","ad":"en çok 7 kelime","gun":"${c}|${p}","saat":"HH:MM"}],"sonuc":"kim neyi kazandı, tek cümle"}`, true, { fast: true, maxOutputTokens: 2200, temperature: 1.1 }));
    const diyalog = (r?.diyalog || []).filter(x => ["alperen", "zeynep"].includes(x?.kim) && x.soz).slice(0, 12).map(x => ({ kim: x.kim, soz: kisa(x.soz, 220) })), plan = (r?.plan || []).filter(x => x?.ad && [c, p].includes(x.gun)).slice(0, 5).map((x, i) => ({ id: i, ikon: kisa(x.ikon, 8) || "✨", ad: kisa(x.ad, 80), gun: x.gun, saat: saatMi(x.saat) ? x.saat : "" }));
    if (diyalog.length < 4 || !plan.length) throw new Error("Anlaşamadılar, bir daha dene");
    state.shared.pazarlik = [...canli(state.shared.pazarlik).filter(x => x.id !== c && x.id >= gunEkle(c, -28)), { id: c, updatedAt: Date.now(), diyalog, plan, sonuc: kisa(r.sonuc, 200) }];
    eseBildir("🤝 İki JARVIS anlaştı", "Hafta sonu planı hazır, konuşmaları okumadan geçme.");
  } catch (e) { hata = hataSoz(e, "Anlaşamadılar, birazdan tekrar dene."); }
  mesgul = "";
  kaydet();
}
export function pazarlikTakvim(i) {
  const p = pazarligi(), x = p?.plan.find(y => y.id === i);
  if (!x || x.takvimde) return;
  x.takvimde = true;
  p.updatedAt = Date.now();
  window.jarvisYaptir({ is: "etkinlik_ekle", baslik: x.ad, tarih: x.gun, saat: x.saat, tur: "Etkinlik" }, "");
  kaydet();
}
panelEkle("pazarlik", () => {
  const p = pazarligi(), b = istek(ben()), e = istek(partnerProfileId()), ad = escapeHtml(es());
  return { ad: "🤝 İki JARVIS pazarlığı", ic: `<div class="kk-ekle"><input id="pazarIstek" placeholder="Hafta sonu ne istersin?" value="${escapeHtml(b)}" enterkeyhint="done" onkeydown="if(event.key==='Enter')pazarlikIstek()" /><button class="kk-d" onclick="pazarlikIstek()">Yaz</button></div>
    <small class="muted">${e ? `${ad} isteğini yazdı, JARVIS'i masada açıklayacak.` : `${ad} henüz yazmadı, onun JARVIS'i bildikleriyle savunur.`}</small>
    <button class="kk-d dolu tam" ${mesgul ? "disabled" : ""} onclick="pazarlikBaslat()">${mesgul === "pazarlik" ? "🗣️ Kapalı kapılar ardında konuşuyorlar…" : p ? "Yeniden pazarlık etsinler" : "Pazarlığı başlat"}</button>${hata ? `<div class="kk-tamam" style="color:#fda4af;">${escapeHtml(hata)}</div>` : ""}
    ${p ? `<div class="kk-diyalog">${p.diyalog.map(x => `<div class="${x.kim}"><small>${x.kim === "alperen" ? "Alperen’in" : "Zeynep’in"} JARVIS’i</small>${escapeHtml(x.soz)}</div>`).join("")}</div><div class="kk-alt">Anlaşma</div>${p.plan.map(x => `<div class="kk-is"><span class="kk-ik">${escapeHtml(x.ikon)}</span><div><b>${escapeHtml(x.ad)}</b><small>${gunAdi(x.gun)} ${x.saat}</small></div><button class="kk-d ${x.takvimde ? "" : "dolu"}" ${x.takvimde ? "disabled" : ""} onclick="pazarlikTakvim(${x.id})">${x.takvimde ? "✓" : "Takvime"}</button></div>`).join("")}${p.sonuc ? `<p class="kk-goz">${escapeHtml(p.sonuc)}</p>` : ""}` : ""}` };
});
kutuEkle("pazarlik", () => ["🤝", "Pazarlık", pazarligi() ? "Anlaştılar" : "Hafta sonu"]);
