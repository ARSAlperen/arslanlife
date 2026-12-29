// JARVIS'in karakteri ve sürpriz modu.
import { kilikRol } from "./kostum.js?v=9.48.10";
import { state, todayISO, profileDisplayName, partnerProfileId, escapeHtml } from "./state.js?v=9.48.10";

// ---- adı ve sesi kişiye özel: jarvis.ad, jarvis.ses ----
export const jarvisAd = () => String(state.jarvis?.ad || "").trim().slice(0, 20) || "JARVIS";
export const SESLER = { Charon: "Tok", Puck: "Neşeli", Kore: "Net", Aoede: "Hafif", Fenrir: "Heyecanlı", Leda: "Genç" };
export const jarvisSes = () => (SESLER[state.jarvis?.ses] ? state.jarvis.ses : "Charon");
const adHtml = () => `<b>🪪 Adım ve sesim</b><div class="muted" style="margin-top:4px;">Yalnız sende değişir, eşinin asistanı kendi adıyla kalır.</div>
  <div class="row" style="gap:6px;margin:8px 0;"><input id="jarvisAdInput" maxlength="20" value="${escapeHtml(jarvisAd())}" aria-label="Asistanın adı" style="margin:0;flex:1;" /><button class="btn btn-sm btn-cyan" onclick="jarvisAdYaz()">Kaydet</button></div>
  <div class="chip-wrap" style="margin:5px 0 14px;">${Object.entries(SESLER).map(([k, a]) => `<button class="chip ${jarvisSes() === k ? "active-cyan" : ""}" onclick="jarvisSesSec('${k}')">${a}</button>`).join("")}</div>`;
// ---- ikinizin dili: shared.jarvisDil [{ id, updatedAt, soz, anlam }] ----
export const ikiDil = () => (Array.isArray(state.shared.jarvisDil) ? state.shared.jarvisDil : []).filter(d => d && !d.deleted);
export function dilHtml() {
  return `<b>🗝️ İkinizin dili</b><div class="muted" style="margin-top:4px;">Aranızdaki lakap ve şakalar. Söylemen yeter: “Bizim yer deyince Kuğulu’daki kafeyi kastediyoruz”.</div>${ikiDil().map(d => `<div class="jv-not"><span><b>${escapeHtml(d.soz)}</b><br /><small class="muted">${escapeHtml(d.anlam)}</small></span><button class="btn btn-xs btn-ghost" title="Sil" onclick="jarvisDilSil(${Number(d.id)})">🗑️</button></div>`).join("")}`;
}

// ---- karakter: jarvis.karakter = { mizah, itme, soz, aksamSakin }, her biri 0-2 ----
export const HUY = {
  mizah: { ad: "Espri", secenek: ["Yok", "İnce", "Bol"], soz: ["Hiç espri yapma, düz ve ciddi konuş.", "İnce, kuru bir mizah kat ama abartma.", "Bol espri yap, Tony Stark'a laf yetiştiren Jarvis gibi iğnele; kırıcı olma."] },
  itme: { ad: "İtme", secenek: ["Nazik", "Dengeli", "Sert"], soz: ["Asla zorlama, yalnız nazikçe öner.", "Hedefinden saparsa açıkça söyle ama baskı yapma.", "Mazeret kabul etme, hedefini yüzüne söyle, harekete geçir; hakaret etme."] },
  soz: { ad: "Söz", secenek: ["Çok kısa", "Normal", "Ayrıntılı"], soz: ["En çok 2 kısa cümle kur.", "Gerektiği kadar konuş, uzatma.", "Nedenini ve seçenekleri de anlat, en çok 10 satır."] }
};
export const huyOku = () => { const k = state.jarvis?.karakter || {}; return { aksamSakin: Boolean(k.aksamSakin), ...Object.fromEntries(Object.keys(HUY).map(a => [a, [0, 1, 2].includes(k[a]) ? k[a] : 1])) }; };
export function huyMetni(saat = new Date().getHours()) {
  const nazik = state.spor?.profileGoal?.nazik === true, h = huyOku(), sakin = h.aksamSakin && (saat >= 20 || saat < 5), itme = sakin || ((state.spor?.profileGoal?.hafif ?? state.config.profile === "zeynep") || nazik) ? Math.min(h.itme, sakin ? 0 : 1) : h.itme;
  return `${HUY.mizah.soz[h.mizah]} ${HUY.itme.soz[itme]} ${HUY.soz.soz[h.soz]}${sakin ? " Akşam vakti: sakin ve yumuşak konuş, yeni iş çıkarma." : ""}${nazik ? " Kilo, spor ve yemek konusunda cesaret verici ol: kalan kiloyu, kaçan günü ve eksiği kendiliğinden söyleme, yargılama." : ""}${kilikRol()}`;
}
export function huyHtml() {
  const h = huyOku();
  return `${adHtml()}<b>🎭 Karakterim</b>${Object.entries(HUY).map(([k, a]) => `<div style="margin-top:10px;">${a.ad}<div class="chip-wrap" style="margin:5px 0 0;">${a.secenek.map((s, i) => `<button class="chip ${h[k] === i ? "active-cyan" : ""}" onclick="jarvisHuy('${k}', ${i})">${s}</button>`).join("")}</div></div>`).join("")}
    <label class="row" style="gap:8px;margin-top:12px;"><input type="checkbox" style="width:auto;margin:0;" ${h.aksamSakin ? "checked" : ""} onchange="jarvisHuy('aksamSakin', this.checked)" /><span style="flex:1;">Akşam 8’den sonra sakin ol</span></label>`;
}

// ---- sürpriz: jarvis.surpriz [{ id, ad, tarih, butce, notlar: [{id, metin}], adimlar: [{id, metin, bitti}] }] ----
// Yalnız kişisel kayıtta durur; eşin telefonundaki uygulama bu alanı okumaz ve göstermez.
export const SURPRIZ_SOZ = /sürpriz|gizlice|gizli|çaktırma|belli etme|haberi olma/i;
// Bu işler eşin görebileceği hiçbir yere yazmaz. Listede olmayan iş sürpriz konuşmasında onaya düşer.
export const GIZLI_GUVENLI = ["surpriz_ekle", "surpriz_not", "surpriz_adim", "surpriz_sil", "hediye_ekle", "hediye_durum", "hediye_sil", "hatirla", "unut", "ozel_gorev_ekle", "not_ekle", "defter_yaz", "defter_ac", "ara", "ya_olursa", "yapamadim", "ekran_ac", "dedektif", "karar", "yer_kaydet", "gizli_gorev", "internette_ara"];
export const surprizler = () => (Array.isArray(state.jarvis?.surpriz) ? state.jarvis.surpriz : []);
const gunAdi = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
export const surprizSozu = (s) => `${s.ad}${s.tarih ? ` (${gunAdi(s.tarih)})` : ""}${s.butce ? `, bütçe ${Number(s.butce).toLocaleString("tr-TR")} ₺` : ""}${s.adimlar.length ? `, ${s.adimlar.filter(a => a.bitti).length}/${s.adimlar.length} adım` : ""}`;
export const surprizOzeti = () => surprizler().filter(s => !s.tarih || s.tarih >= todayISO()).map(s => `${surprizSozu(s)}; adımlar: ${s.adimlar.map(a => `${a.metin}${a.bitti ? " (bitti)" : ""}`).join(", ") || "yok"}; notlar: ${s.notlar.map(n => n.metin).join(", ") || "yok"}`).join(" || ");
export function surprizHtml() {
  const es = escapeHtml(profileDisplayName(partnerProfileId())), ayni = !state.config.webBildirim && state.partnerNtfy && state.partnerNtfy === state.config.ntfyTopic;
  return `<b>🎁 Sürprizler</b><div class="muted" style="margin-top:4px;">${es} telefonunda görünmez.${ayni ? " ⚠️ İkinizin bildirim kanalı aynı, ayrı kanal yazana kadar bildirim göndermiyorum." : ""}</div>
    ${surprizler().map(s => `<div style="margin-top:12px;"><div class="row"><b style="flex:1;">${escapeHtml(surprizSozu(s))}</b><button class="btn btn-xs btn-ghost" title="Sil" onclick="jarvisSurprizSil(${s.id})">🗑️</button></div>
      ${s.adimlar.map(a => `<label class="jv-not ${a.bitti ? "geri" : ""}"><input type="checkbox" style="width:auto;margin:0;" ${a.bitti ? "checked" : ""} onchange="jarvisSurprizAdim(${s.id}, ${a.id})" /><span>${escapeHtml(a.metin)}</span></label>`).join("")}
      ${s.notlar.map(n => `<div class="muted" style="margin-top:4px;">• ${escapeHtml(n.metin)}</div>`).join("")}</div>`).join("") || `<div class="muted" style="margin-top:8px;">“${es} için gizlice doğum günü planlayalım” de, gerisini birlikte kuralım.</div>`}`;
}

// ---- karar: jarvis.kararlar [{ id, konu, cevap, neden, durum: ""|"tamam"|"olmaz", red }] ----
export const KARAR_RED = { yemek: ["Canım istemiyor", "Uğraştırır", "Yeni yedim"], izle: ["Havamda değilim", "Çok uzun", "İzledim"], is: ["Gücüm yok", "Acil değil", "Vakit yetmez"], genel: ["Canım istemiyor", "Vakit yok", "Pahalı"] };
export const kararBul = (id) => (state.jarvis?.kararlar || []).find(k => k.id === id);
export const kararGecmisi = () => (state.jarvis?.kararlar || []).slice(0, 15).map(k => `${k.konu}: ${k.cevap} → ${k.durum === "olmaz" ? `istemedi${k.red ? ` (${k.red})` : ""}` : k.durum === "tamam" ? "beğendi" : "yanıtsız"}`).join("; ");
export function kararHtml(id) {
  const k = kararBul(id);
  if (!k) return "";
  const r = KARAR_RED[k.konu] || KARAR_RED.genel;
  return `<div class="jv-karar"><small class="muted">Kararım</small><b>${escapeHtml(k.cevap)}</b><div>${escapeHtml(k.neden)}</div>${k.durum === "tamam" ? "<small>✓ Anlaştık</small>" : k.durum === "olmaz" ? `<small class="muted">Olmadı${k.red ? `: ${escapeHtml(k.red)}` : ""}</small>`
    : `<div class="chip-wrap" style="margin:8px 0 0;"><button class="chip active-cyan" onclick="jarvisKarar(${k.id}, true)">Tamam, öyle olsun</button>${r.map(s => `<button class="chip" onclick="jarvisKarar(${k.id}, false, this.textContent)">${s}</button>`).join("")}</div>`}</div>`;
}
