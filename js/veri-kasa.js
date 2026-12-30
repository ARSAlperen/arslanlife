// Veri Kasası & Güvenlik Ağı (v9.54.0 — Mevcut Yedek Alanına Birleşik):
// - Çakışma çözücü boşken görünmez; yalnızca gerçek çakışma olduğunda ekran üstünde 1 satır çıkar
// - Anlık yedekler, CSV/MD ihracat ve onaylı önbellek temizleme mevcut "Yedek" kutusunun içinde tek düzenli listede
// - Ekran kullanım istatistiği ayrı kutu olmaz; arka planda Hepsi menüsünü akıllıca öne alır
import { state, saveLocal, escapeHtml, yedekHazirla, yedekYukle } from "./state.js?v=9.72.0";
import { showToast, haptic } from "./ui.js?v=9.72.0";

const SNAP_KEY = "arslanlife_snaps_v1";
const CAKISMA_KEY = "arslanlife_cakisma_v1";
const KULLANIM_KEY = "arslanlife_ekran_sayac_v1";
const MAX_SNAP = 3;

let _kanca = { bulutGonder: () => {}, yenile: () => {} };

function okuJson(key, fb) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fb; } catch { return fb; }
}
function yazJson(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; }
}

function tarihEtiket(ts) {
  try {
    return new Date(ts).toLocaleString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  } catch { return String(ts); }
}

function boyutStr(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function anlikYedekAl(otomatik = false) {
  const veri = yedekHazirla();
  if (!veri) return false;
  const snaps = okuJson(SNAP_KEY, []);
  const son = snaps[0];
  if (otomatik && son && (Date.now() - son.ts) < 6 * 3600 * 1000) return false;
  const yeni = { id: `snap_${Date.now()}`, ts: Date.now(), tur: otomatik ? "Oto" : "Elle", boyut: veri.length, veri };
  let liste = [yeni, ...snaps].slice(0, MAX_SNAP);
  while (liste.length > 0 && !yazJson(SNAP_KEY, liste)) liste = liste.slice(0, -1);
  if (!otomatik) { haptic("success"); showToast("💾 Geri yükleme noktası kaydedildi.", { type: "success" }); }
  veriKasaCiz();
  return true;
}

export function anlikYedekYukle(id) {
  const hedef = okuJson(SNAP_KEY, []).find(x => x.id === id);
  if (!hedef?.veri) return showToast("Yedek bulunamadı.", { type: "error" });
  if (!confirm(`${tarihEtiket(hedef.ts)} tarihli geri yükleme noktasına dönülsün mü?`)) return;
  const ok = yedekYukle(hedef.veri);
  if (!ok) return showToast("Yedek okunamadı.", { type: "error" });
  haptic("success");
  showToast("✅ Yedek geri yüklendi.", { type: "success" });
  _kanca.yenile();
  veriKasaCiz();
}

export function anlikYedekSil(id) {
  const kalan = okuJson(SNAP_KEY, []).filter(x => x.id !== id);
  yazJson(SNAP_KEY, kalan);
  haptic("light");
  veriKasaCiz();
}

function cevrimdisiCubukGuncelle() {
  let bar = document.getElementById("offlinePendingBar");
  const cevrimdisi = typeof navigator !== "undefined" && navigator.onLine === false;
  const bekleyen = Number(localStorage.getItem("arslanlife_bekleyen_yazim") || 0);
  if (!cevrimdisi && bekleyen <= 0) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "offlinePendingBar";
    bar.className = "vk-offline-bar";
    document.body.appendChild(bar);
  }
  bar.innerHTML = cevrimdisi
    ? `<span>📡 Çevrimdışı — değişiklikler cihazda güvende</span>`
    : `<span>☁️ ${bekleyen} bekleyen bulut kaydı</span><button type="button" class="btn btn-xs btn-cyan" onclick="bekleyenBulutGonder()">Gönder</button>`;
}

export function bekleyenBulutGonder() {
  localStorage.removeItem("arslanlife_bekleyen_yazim");
  _kanca.bulutGonder();
  cevrimdisiCubukGuncelle();
  haptic("light");
  showToast("☁️ Bekleyen kayıtlar gönderildi.");
}

// Yalnızca gerçek çakışma olduğunda üstte 1 satır görünür (yoksa gizli)
function cakismaCubukGuncelle() {
  const liste = okuJson(CAKISMA_KEY, []);
  let bar = document.getElementById("cakismaTopBar");
  if (!liste.length) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "cakismaTopBar";
    bar.className = "vk-offline-bar";
    bar.style.top = "8px";
    document.body.appendChild(bar);
  }
  bar.innerHTML = `<span>⚡ ${liste.length} senkronizasyon çakışması var</span><button type="button" class="btn btn-xs btn-cyan" onclick="cakismaAc()">Seç</button>`;
}

function cakismaKaydet(detay) {
  if (!detay?.alan) return;
  const liste = okuJson(CAKISMA_KEY, []);
  liste.unshift({
    id: `c_${Date.now()}`, ts: Date.now(), alan: detay.alan,
    yerelOzet: detay.yerelOzet || "Bu cihazdaki kayıt",
    bulutOzet: detay.bulutOzet || "Buluttaki kayıt",
    yerelVeri: detay.yerelVeri, bulutVeri: detay.bulutVeri
  });
  yazJson(CAKISMA_KEY, liste.slice(0, 8));
  cakismaCubukGuncelle();
}

export function cakismaAc() {
  const liste = okuJson(CAKISMA_KEY, []);
  if (!liste.length) return showToast("Bekleyen çakışma yok.");
  let m = document.getElementById("cakismaModal");
  if (!m) {
    m = document.createElement("div");
    m.id = "cakismaModal";
    m.className = "modal-backdrop";
    m.setAttribute("onclick", "if(event.target===this)cakismaKapat()");
    document.body.appendChild(m);
  }
  m.classList.remove("hidden");
  m.innerHTML = `<div class="modal">
    <div class="row" style="margin-bottom:10px;">
      <div style="font-size:16px;font-weight:700;">⚡ Çakışma Çözücü</div>
      <button type="button" class="icon-btn" onclick="cakismaKapat()">Kapat</button>
    </div>
    ${liste.map((c, idx) => `<div class="section-box" style="margin-bottom:8px;">
      <div style="font-weight:700;font-size:13px;margin-bottom:6px;">${escapeHtml(c.alan)} · ${tarihEtiket(c.ts)}</div>
      <div class="grid-2" style="gap:6px;">
        <button type="button" class="btn btn-sm btn-cyan" onclick="cakismaSec(${idx},'yerel')">📱 Bu cihazdaki<br><small>${escapeHtml(c.yerelOzet)}</small></button>
        <button type="button" class="btn btn-sm btn-ghost" onclick="cakismaSec(${idx},'bulut')">☁️ Buluttaki<br><small>${escapeHtml(c.bulutOzet)}</small></button>
      </div>
    </div>`).join("")}
  </div>`;
}

export function cakismaSec(idx, taraf) {
  const liste = okuJson(CAKISMA_KEY, []);
  const hedef = liste[idx];
  if (!hedef) return;
  const secilen = taraf === "yerel" ? hedef.yerelVeri : hedef.bulutVeri;
  if (secilen !== undefined && hedef.alan && state[hedef.alan] !== undefined) {
    state[hedef.alan] = secilen;
    saveLocal();
    if (taraf === "yerel") _kanca.bulutGonder();
  }
  const kalan = liste.filter((_, i) => i !== idx);
  yazJson(CAKISMA_KEY, kalan);
  haptic("success");
  showToast(taraf === "yerel" ? "📱 Bu cihazdaki sürüm korundu." : "☁️ Buluttaki sürüm uygulandı.");
  if (!kalan.length) cakismaKapat(); else cakismaAc();
  cakismaCubukGuncelle();
  _kanca.yenile();
}

export function cakismaKapat() {
  const m = document.getElementById("cakismaModal");
  if (m) m.classList.add("hidden");
}

function onbellekGrupla() {
  const gruplar = {
    akis: { ad: "Akış & haber önbelleği", keys: [], bytes: 0 },
    medya: { ad: "Film, müzik & kapak önbelleği", keys: [], bytes: 0 },
    diger: { ad: "Geçici önbellekler", keys: [], bytes: 0 }
  };
  let toplam = 0;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    const val = localStorage.getItem(k) || "";
    const b = (k.length + val.length) * 2;
    toplam += b;
    const kl = k.toLowerCase();
    if (k === "arslanlife_state" || k === "arslanlife_yedek_oncesi" || kl.includes("pin") || kl.includes("key") || kl.includes("token") || kl.includes("pat") || kl.includes("tema") || kl.includes("haptic") || kl.includes("tempo") || k === SNAP_KEY || k === CAKISMA_KEY || k === KULLANIM_KEY) continue;
    if (kl.includes("akis") || kl.includes("feed") || kl.includes("haber")) { gruplar.akis.keys.push(k); gruplar.akis.bytes += b; }
    else if (kl.includes("film") || kl.includes("muzik") || kl.includes("ps") || kl.includes("kitap") || kl.includes("kapak")) { gruplar.medya.keys.push(k); gruplar.medya.bytes += b; }
    else { gruplar.diger.keys.push(k); gruplar.diger.bytes += b; }
  }
  return { toplam, gruplar };
}

export function onbellekTemizle(grupId) {
  const { gruplar } = onbellekGrupla();
  const g = gruplar[grupId];
  if (!g || !g.keys.length) return showToast("Temizlenecek önbellek yok.");
  if (!confirm(`"${g.ad}" (${boyutStr(g.bytes)}) temizlensin mi? Kişisel verilerine dokunulmaz.`)) return;
  g.keys.forEach(k => { try { localStorage.removeItem(k); } catch {} });
  haptic("success");
  showToast(`🧹 ${g.ad} temizlendi.`);
  veriKasaCiz();
}

function dosyaIndir(ad, icerik, mime) {
  const blob = new Blob([icerik], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = ad;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const csvHucre = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export function modulDisaAktar(modul, bicim = "csv") {
  const tarih = new Date().toISOString().slice(0, 10);
  let satirlar = [];
  if (modul === "spor") {
    satirlar = [["Tarih", "Başlık", "Tür", "Süre (dk)"]];
    (state.spor?.history || []).forEach(h => satirlar.push([h.date, h.title, h.type, h.durationMin || ""]));
  } else if (modul === "beslenme") {
    satirlar = [["Tarih", "Saat", "Öğün", "Kcal", "Protein", "Karb", "Yağ"]];
    Object.entries(state.spor?.nutrition?.days || {}).forEach(([iso, d]) =>
      (d.meals || []).forEach(m => satirlar.push([iso, m.time || "", m.name, m.kcal, m.protein, m.carbs, m.fat]))
    );
  } else if (modul === "cuzdan") {
    satirlar = [["Tarih", "Yer", "Tutar", "Kategori"]];
    (state.shared?.cuzdan?.harcamalar || state.cuzdan?.harcamalar || []).forEach(x => satirlar.push([x.tarih || x.date || "", x.yer || x.ad || "", x.tutar || x.amount || "", x.kat || ""]));
  } else if (modul === "kitap") {
    satirlar = [["Başlık", "Yazar", "Durum", "Puan"]];
    (state.kitap?.books || []).forEach(b => satirlar.push([b.title, b.author, b.status, b.rating || ""]));
  } else if (modul === "film") {
    satirlar = [["Başlık", "Tür", "Durum", "Puan"]];
    (state.shared?.films || []).forEach(f => satirlar.push([f.title, f.type, f.status, f.rating || ""]));
  } else if (modul === "gorev") {
    satirlar = [["Görev", "Durum", "Tarih"]];
    (state.shared?.tasks || []).forEach(t => satirlar.push([t.text || t.title, t.done ? "Bitti" : "Açık", t.date || ""]));
  }
  if (satirlar.length <= 1) return showToast("Bu modülde dışa aktarılacak kayıt yok.");
  if (bicim === "md") {
    const md = `# ArslanLife — ${modul.toUpperCase()} (${tarih})\n\n| ${satirlar[0].join(" | ")} |\n| ${satirlar[0].map(() => "---").join(" | ")} |\n` +
      satirlar.slice(1).map(r => `| ${r.map(x => String(x ?? "").replace(/\|/g, "/")).join(" | ")} |`).join("\n");
    dosyaIndir(`arslanlife-${modul}-${tarih}.md`, md, "text/markdown;charset=utf-8");
  } else {
    const csv = "\uFEFF" + satirlar.map(r => r.map(csvHucre).join(",")).join("\n");
    dosyaIndir(`arslanlife-${modul}-${tarih}.csv`, csv, "text/csv;charset=utf-8");
  }
  haptic("success");
  showToast(`📤 ${modul.toUpperCase()} (${bicim.toUpperCase()}) indirildi.`);
}

// Sessiz ekran kullanım sayacı (ayrı kutu yok; Hepsi menüsünü arka planda akıllıca sıralar)
export function ekranKullanimYaz(ad) {
  if (!ad || ad === "hepsi" || ad === "home") return;
  const s = okuJson(KULLANIM_KEY, {});
  s[ad] = (s[ad] || 0) + 1;
  yazJson(KULLANIM_KEY, s);
}

export function ekranKullanimHaritasi() {
  return okuJson(KULLANIM_KEY, {});
}

export function ekranKullanimSifirla() {
  localStorage.removeItem(KULLANIM_KEY);
  haptic("light");
  showToast("Sıralama geçmişi sıfırlandı.");
}

// Mevcut "Yedek" bölümünün içine tek düzenli açılır satırlar olarak çizilir
export function veriKasaCiz() {
  const el = document.getElementById("veriKasaPanel");
  if (!el) return;
  const snaps = okuJson(SNAP_KEY, []);
  const { toplam, gruplar } = onbellekGrupla();
  const moduller = [["spor", "Spor"], ["beslenme", "Beslenme"], ["cuzdan", "Cüzdan"], ["kitap", "Kitap"], ["film", "Film"], ["gorev", "Görevler"]];
  el.innerHTML = `
    <details class="ay-gelismis" style="margin-top:8px;">
      <summary>Geri yükleme noktaları (${snaps.length}/${MAX_SNAP})</summary>
      <div style="margin-top:6px;">
        <button type="button" class="btn btn-xs btn-cyan" style="width:100%;margin-bottom:6px;" onclick="anlikYedekAl(false)">+ Şimdi nokta oluştur</button>
        ${snaps.length ? snaps.map(s => `<div class="vk-row">
          <span>${tarihEtiket(s.ts)} <small class="muted">(${s.tur})</small></span>
          <div style="display:flex;gap:4px;">
            <button type="button" class="btn btn-xs btn-ghost" onclick="anlikYedekYukle('${escapeHtml(s.id)}')">Dön</button>
            <button type="button" class="btn btn-xs btn-ghost" onclick="anlikYedekSil('${escapeHtml(s.id)}')">Sil</button>
          </div>
        </div>`).join("") : `<div class="muted" style="font-size:12px;">İlk otomatik nokta birazdan alınır.</div>`}
      </div>
    </details>
    <details class="ay-gelismis" style="margin-top:6px;">
      <summary>Modül dışa aktar (CSV / Markdown)</summary>
      <div style="margin-top:6px;">
        ${moduller.map(([k, ad]) => `<div class="vk-row">
          <span>${ad}</span>
          <div style="display:flex;gap:4px;">
            <button type="button" class="btn btn-xs btn-ghost" onclick="modulDisaAktar('${k}','csv')">CSV</button>
            <button type="button" class="btn btn-xs btn-ghost" onclick="modulDisaAktar('${k}','md')">MD</button>
          </div>
        </div>`).join("")}
      </div>
    </details>
    <details class="ay-gelismis" style="margin-top:6px;">
      <summary>Önbellek temizle (${boyutStr(toplam)})</summary>
      <div style="margin-top:6px;">
        ${Object.entries(gruplar).map(([id, g]) => `<div class="vk-row">
          <span>${g.ad} <small class="muted">${boyutStr(g.bytes)}</small></span>
          ${g.keys.length ? `<button type="button" class="btn btn-xs btn-ghost" onclick="onbellekTemizle('${id}')">Temizle</button>` : `<span class="muted" style="font-size:11px;">Temiz</span>`}
        </div>`).join("")}
      </div>
    </details>`;
}

export function ekranKullanimCiz() {} // Ayrı kutu kaldırıldı; arka planda Hepsi sıralamasında kullanılır

export function veriKasaKur(kanca = {}) {
  _kanca = { ..._kanca, ...kanca };
  window.addEventListener("online", cevrimdisiCubukGuncelle);
  window.addEventListener("offline", cevrimdisiCubukGuncelle);
  document.addEventListener("arslan:cakisma", (e) => cakismaKaydet(e.detail));
  cevrimdisiCubukGuncelle();
  cakismaCubukGuncelle();
  setTimeout(() => anlikYedekAl(true), 7000);
}

