// JARVIS'in güven tarafı: ne dışarı çıkıyor (J100), günlük hak göstergesi (J98), yapamadıklarından öğrenme (J99).
import { state, escapeHtml, todayISO } from "./state.js?v=9.48.10";
import { ensureJarvisState, kaydet, renderJarvis } from "./jarvis.js?v=9.48.10";
import { DIS_ALAN, disAlanMetni } from "./jarvis-bilgi.js?v=9.48.10";
import { kotaListe } from "./kota.js?v=9.48.10";
import { kapiKota, ozetYolla } from "./jarvis-kapi.js?v=9.48.10";
import { sade } from "./jarvis-is.js?v=9.48.10";

// ---- ne dışarı çıkıyor ----
let acikAlan = "", acikMetin = "";
export function disariHtml() {
  const kapali = state.jarvis?.kapali || {};
  return `<b>🔎 Gemini'ye ne gidiyor?</b><div class="muted" style="margin-top:4px;">Bana bir şey sorduğunda soru ile birlikte bunların özeti gider. Kapattığın alanı bilmem, sorunca da söyleyemem.</div>
    ${Object.entries(DIS_ALAN).map(([k, a]) => `<div class="jk-alan"><label><input type="checkbox" class="ay-anahtar" ${kapali[k] ? "" : "checked"} onchange="jarvisAlan('${k}', this.checked)" /><span>${a.ad}</span></label><button class="btn btn-xs btn-ghost" onclick="jarvisAlanBak('${k}')">${acikAlan === k ? "Gizle" : "Ne gidiyor?"}</button>${acikAlan === k ? `<div class="jv-ornek">${escapeHtml(acikMetin || "Şu an bu alanda gidecek bir şey yok.")}</div>` : ""}</div>`).join("")}
    <div class="muted" style="margin-top:8px;">Adın, hafızandaki notlar, az önceki konuşmamız ve yazdığın söz her zaman gider. İnternet aramasına yalnız soru gider. Uzmanlar (koç, Mia, Bob, DJ) kendi ekranlarının bilgisini kullanır, bu anahtarlar onları kapatmaz.</div>`;
}
export function jarvisAlan(k, acik) {
  if (!DIS_ALAN[k]) return;
  const j = ensureJarvisState();
  j.kapali = { ...(j.kapali || {}), [k]: !acik };
  kaydet();
  renderJarvis();
  ozetYolla(); // sunucudaki özet de hemen yenilensin
}
export async function jarvisAlanBak(k) {
  if (acikAlan === k) { acikAlan = ""; renderJarvis(); return; }
  acikMetin = await disAlanMetni(k);
  acikAlan = k;
  renderJarvis();
}

// ---- hak göstergesi ----
const modelAdi = (m) => (m === "arama" ? "🌐 İnternet araması" : `${/lite|gemma/.test(m) ? "🪶" : "🧠"} ${m.replace(/^gemini-/, "Gemini ").replace(/-/g, " ")}`);
export function kotaHtml() {
  const l = kotaListe(), kapi = Object.entries(kapiKota()).filter(([k]) => /^(gemini-|gemma-|arama$)/.test(k));
  const satir = (x) => { const y = x.sinir ? Math.min(100, Math.round(x.n / x.sinir * 100)) : 0; return `<div class="jv-not"><span>${escapeHtml(modelAdi(x.ad))}${x.sinir ? `<div class="jv-cubuk"><i style="width:${y}%;${y > 85 ? "background:#f59e0b;" : ""}"></i></div>` : ""}</span><small class="muted">${x.doldu ? "bugün doldu" : x.sinir ? `${x.n} / ${x.sinir}, kalan ${Math.max(0, x.sinir - x.n)}` : `${x.n} istek`}</small></div>`; };
  return `<b>⛽ Bugünkü hakkım</b>${l.map(satir).join("") || `<div class="muted" style="margin-top:6px;">Bugün bu telefondan istek gitmedi.</div>`}
    ${kapi.length ? `<div class="kk-alt" style="margin-top:8px;">Uygulama kapalıyken (ikiniz toplam)</div>${kapi.map(([ad, n]) => satir({ ad, n, sinir: 0 })).join("")}` : ""}
    <div class="muted" style="margin-top:6px;">Sınırı Google söylemiyor; ilk dolduğu gün öğrenip buraya yazarım. Azalınca kendiliğimden hafif modele geçerim. Hak, Türkiye saatiyle sabah 10 ya da 11'de yenilenir.</div>`;
}

// ---- yapamadıklarından öğrenir ----
// Aynı işin başka sözle söylenmişi tek satırda toplanır: ortak iki kelime yeter.
export function istekGruplari(l = state.jarvis?.istekler || []) {
  const g = [];
  for (const x of l) {
    const k = sade(x.metin).split(" ").filter(w => w.length > 3).map(w => w.slice(0, 5)), v = g.find(y => k.filter(w => y.k.has(w)).length >= 2);
    if (v) { v.kez += x.kez || 1; k.forEach(w => v.k.add(w)); } else g.push({ metin: x.metin, kez: x.kez || 1, k: new Set(k), son: x.son || x.id });
  }
  return g.sort((a, b) => b.kez - a.kez || b.son - a.son).map(({ metin, kez }) => ({ metin, kez }));
}
export const ilkUcHtml = () => { const l = istekGruplari().slice(0, 3); return l.length ? `<div class="jk-uc"><b>En çok isteyip yaptıramadığın</b>${l.map((x, i) => `<div>${i + 1}. ${escapeHtml(x.metin)}${x.kez > 1 ? ` <small>${x.kez} kez</small>` : ""}</div>`).join("")}</div>` : ""; };
// Ayın son üç günü tek satırla hatırlatılır; panele bakınca o ay için susar.
export function istekUyarisi(gun = todayISO()) {
  const d = new Date(`${gun}T12:00:00`), sonGun = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), ay = gun.slice(0, 7);
  if (d.getDate() < sonGun - 2 || state.jarvis?.istekAy === ay || !(state.jarvis?.istekler || []).length) return [];
  return [{ kind: "jarvis", git: ["jarvis", "gunluk"], icon: "📌", title: "Bu ay yaptıramadığın işlerin ilk üçü hazır", badge: "Bak", urgent: false }];
}
export function istekGoruldu() { const j = ensureJarvisState(), ay = todayISO().slice(0, 7); if (istekUyarisi().length) { j.istekAy = ay; kaydet(); } }
