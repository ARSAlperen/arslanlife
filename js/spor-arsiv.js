// Yıllık spor arşivi: önceki yıllara ait (ve 90 günden eski) antrenmanları
// Firestore rooms/{oda}/bolumler/{sahip}__spor_arsiv_{YYYY} belgelerine güvenle taşır.
// Önce arşive yaz, başarı doğrulanmadan aktif state.spor.history'den asla silme.
import { state, saveLocal, todayISO, escapeHtml, formatShortDate } from "./state.js?v=9.48.10";
import { pushPersonalToCloud, listSporArchiveYears, readSporArchiveYear, writeSporArchiveYear } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";

let _renderSpor = () => {};
let _calcVol = () => 0;
let _arsivMesgul = false;
const _acikYillar = new Map(); // year -> items[]

export function registerSporArsivHooks({ render, calcVol } = {}) {
  if (render) _renderSpor = render;
  if (calcVol) _calcVol = calcVol;
}

export function archivableCutoffISO() {
  const bugun = todayISO();
  const yilBasi = `${bugun.slice(0, 4)}-01-01`;
  const d = new Date(`${bugun}T12:00:00`);
  d.setDate(d.getDate() - 90);
  const doksanOnce = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return doksanOnce < yilBasi ? doksanOnce : yilBasi;
}

export function arsivlenebilirKayitlar() {
  const sinir = archivableCutoffISO();
  return (state.spor?.history || []).filter(h => h && /^\d{4}-\d{2}-\d{2}$/.test(String(h.date || "")) && h.date < sinir);
}

export async function sporArsivle() {
  if (_arsivMesgul) return;
  const adaylar = arsivlenebilirKayitlar();
  if (!adaylar.length) { showToast("Arşivlenecek eski yıl antrenmanı yok."); return; }
  const yillara = {};
  for (const h of adaylar) {
    const y = h.date.slice(0, 4);
    (yillara[y] ||= []).push(h);
  }
  _arsivMesgul = true;
  _renderSpor();
  try {
    const tasinanIdler = new Set();
    for (const [yil, liste] of Object.entries(yillara)) {
      await writeSporArchiveYear(yil, liste);
      liste.forEach(h => tasinanIdler.add(h.id));
    }
    state.spor.history = (state.spor.history || []).filter(h => !tasinanIdler.has(h?.id));
    saveLocal();
    pushPersonalToCloud(true);
    showToast(`${tasinanIdler.size} eski antrenman yıllık arşive taşındı.`, { type: "success" });
  } catch (e) {
    console.warn("Spor arşivleme hatası:", e);
    showToast("Arşivleme tamamlanamadı, kayıtlarına dokunulmadı.", { type: "error" });
  } finally {
    _arsivMesgul = false;
    _renderSpor();
  }
}

export async function sporArsivAc(year) {
  const y = String(year || "");
  if (_acikYillar.has(y)) { _acikYillar.delete(y); _renderSpor(); return; }
  const items = await readSporArchiveYear(y);
  _acikYillar.set(y, items);
  _renderSpor();
}

export function sporArsivHtml() {
  const aday = arsivlenebilirKayitlar().length;
  const yillar = listSporArchiveYears();
  if (!aday && !yillar.length) return "";
  const dugmeler = yillar.map(y => `<button class="chip ${_acikYillar.has(y) ? "active" : ""}" onclick="sporArsivAc('${y}')">📦 ${y} arşivi</button>`).join("");
  const acikKartlar = [..._acikYillar.entries()].map(([y, l]) => `
    <div class="card" style="margin-top:8px;">
      <div class="row" style="margin-bottom:6px;"><b>📦 ${y} Arşivi (${l.length} antrenman)</b><button class="btn btn-xs btn-ghost" onclick="sporArsivAc('${y}')">Gizle</button></div>
      ${l.length ? l.map(h => {
        const vol = h.volumeKg || _calcVol(h.blocks);
        return `<div class="muted" style="padding:5px 0;border-top:1px solid rgba(255,255,255,0.06);"><b>${formatShortDate(h.date)}</b> — ${escapeHtml(h.title)}${vol > 0 ? ` • ${vol.toLocaleString("tr-TR")} kg` : ""}</div>`;
      }).join("") : `<div class="muted">Bu yıl arşivinde kayıt yok.</div>`}
    </div>`).join("");
  return `
    <div class="card" style="margin-top:10px;">
      <div class="row" style="flex-wrap:wrap;gap:6px;">
        <div style="font-weight:700;">📦 Yıllık Arşiv</div>
        ${aday ? `<button class="btn btn-xs btn-green" style="width:auto;" ${_arsivMesgul ? "disabled" : ""} onclick="sporArsivle()">${_arsivMesgul ? "Arşivleniyor..." : `${aday} eski kaydı arşivle`}</button>` : ""}
      </div>
      ${yillar.length ? `<div class="chip-wrap" style="margin-top:8px;">${dugmeler}</div>` : `<div class="muted" style="font-size:12px;margin-top:4px;">Önceki yıllara ait 90 günden eski kayıtlar ayrı Firestore belgesine taşınır; geçmişten istediğin zaman açabilirsin.</div>`}
    </div>
    ${acikKartlar}`;
}
