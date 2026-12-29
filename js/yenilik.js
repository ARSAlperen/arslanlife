// Tema Motoru (100/#94) & Güncelleme Günlüğü (100/#100) — Dalga 1
import { APP_VERSION, escapeHtml } from "./state.js?v=9.57.0";
import { showToast, haptic, hapticAcik } from "./ui.js?v=9.57.0";

const TEMA_KEY = "arslanlife_tema_modu";
const SURUM_KEY = "arslanlife_gorulen_surum";

const TEMALAR = [
  ["klasik", "🌌 Klasik", "Varsayılan derin gece"],
  ["oled", "🖤 OLED Siyah", "Saf siyah pil dostu"],
  ["sepia", "🕯️ Gece Sepia", "Sıcak göz yormayan ton"],
  ["kontrast", "⚡ Yüksek Kontrast", "Keskin kenar & okunaklık"]
];

const SURUM_NOTLARI = [
  {
    baslik: "Dalga 1 — Güvenlik Ağı & Veri Kasası",
    maddeler: [
      "Tarihli yerel anlık yedekler (son 5 gün) ve tek tıkla geri yükleme.",
      "Çevrimdışı bekleyen kayıtlar için canlı bulut çubuğu ve çakışma çözücü.",
      "Yalnızca senin onayınla çalışan localStorage önbellek denetçisi.",
      "Spor, Harcama, Kitap, Film ve Mekanlar için tek tık CSV / Markdown ihracat.",
      "OLED Saf Siyah, Gece Sepia ve Yüksek Kontrast tema motoru + Haptic ayarı.",
      "Kişisel ekran kullanım istatistiği ve bu 'Neler Değişti?' penceresi."
    ]
  },
  {
    baslik: "Önceki Güncellemeler (v9.49.x)",
    maddeler: [
      "Spor Koç müzik dostu erkek ses ve kilit ekranı bildirimleri.",
      "Akış sekme yer hafızası ve 45 dakikalık oturum sıra kilidi.",
      "GTA VI haritasında Kupalık süzgeci ve karavan iyileştirmeleri."
    ]
  }
];

export function temaOku() {
  try { return localStorage.getItem(TEMA_KEY) || "klasik"; } catch { return "klasik"; }
}

export function temaUygula(mod = temaOku()) {
  if (typeof document === "undefined") return;
  const gecerli = TEMALAR.some(([k]) => k === mod) ? mod : "klasik";
  if (gecerli === "klasik") delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = gecerli;
}

export function temaSec(mod) {
  try { localStorage.setItem(TEMA_KEY, mod); } catch {}
  temaUygula(mod);
  haptic("light");
  const bul = TEMALAR.find(([k]) => k === mod);
  showToast(`Tema: ${bul ? bul[1] : mod}`, { type: "success" });
  temaPanelCiz();
}

export function temaPanelCiz() {
  const el = document.getElementById("temaMotorPanel");
  if (!el) return;
  const aktif = temaOku();
  const hAcik = hapticAcik();
  el.innerHTML = `<div class="section-box">
    <div style="font-weight:700;font-size:13px;margin-bottom:4px;">🎨 Tema Motoru</div>
    <div class="muted" style="margin-bottom:8px;">iPhone OLED ekran için saf siyah veya gece okuması için sıcak sepia seçebilirsin.</div>
    <div class="grid-2" style="gap:6px;">
      ${TEMALAR.map(([k, ad, alt]) => `
        <button type="button" class="btn btn-sm ${aktif === k ? "btn-cyan" : "btn-ghost"} yn-tema-btn" onclick="temaSec('${k}')">
          <b>${ad}</b><small>${alt}</small>
        </button>`).join("")}
    </div>
    <div class="row" style="margin-top:10px;padding-top:10px;border-top:1px solid var(--card-border);">
      <div><b style="font-size:13px;">📳 Dokunsal Geri Bildirim (Haptic)</b><div class="muted" style="font-size:12px;">Kayıt ve geçişlerde ince titreşim</div></div>
      <button type="button" class="btn btn-xs ${hAcik ? "btn-cyan" : "btn-ghost"}" onclick="hapticAyarla(${!hAcik});temaPanelCiz()">${hAcik ? "Açık" : "Kapalı"}</button>
    </div>
  </div>`;
}

export function yenilikSatirHtml() {
  const kisa = String(APP_VERSION || "").split(" ")[0];
  return `<div class="card mk-liste"><div class="mk-satir"><div class="mk-bas" onclick="yenilikAc()"><span>✨</span><div><b>Bu sürümde neler değişti?</b><small>Sürüm ${escapeHtml(kisa)} yenilik özeti</small></div><span class="muted">›</span></div></div></div>`;
}

export function yenilikAc() {
  if (typeof document === "undefined") return;
  let m = document.getElementById("yenilikModal");
  if (!m) {
    m = document.createElement("div");
    m.id = "yenilikModal";
    m.className = "modal-backdrop";
    m.setAttribute("onclick", "if(event.target===this)yenilikKapat()");
    document.body.appendChild(m);
  }
  m.classList.remove("hidden");
  const kisa = String(APP_VERSION || "").split(" ")[0];
  m.innerHTML = `<div class="modal yn-modal">
    <div class="row" style="margin-bottom:10px;">
      <strong style="font-size:18px;">✨ Neler Değişti? (${escapeHtml(kisa)})</strong>
      <button type="button" class="icon-btn" onclick="yenilikKapat()">Kapat</button>
    </div>
    ${SURUM_NOTLARI.map(s => `
      <div class="section-box">
        <div style="font-weight:700;font-size:13.5px;margin-bottom:6px;">${escapeHtml(s.baslik)}</div>
        <ul class="yn-liste">${s.maddeler.map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
      </div>`).join("")}
    <button type="button" class="btn btn-cyan" style="width:100%;" onclick="yenilikKapat()">Harika, devam edelim</button>
  </div>`;
}

export function yenilikKapat() {
  try { localStorage.setItem(SURUM_KEY, String(APP_VERSION || "")); } catch {}
  const m = document.getElementById("yenilikModal");
  if (m) m.classList.add("hidden");
}

export function yenilikKontrol() {
  try {
    const gorulen = localStorage.getItem(SURUM_KEY);
    if (!gorulen) {
      localStorage.setItem(SURUM_KEY, String(APP_VERSION || ""));
      return;
    }
    if (gorulen !== String(APP_VERSION || "")) yenilikAc();
  } catch {}
}
