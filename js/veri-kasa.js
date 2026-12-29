// Veri Kasası & Güvenlik Ağı (Dalga 1): tarihli yerel anlık yedek, bekleyen bulut göstergesi,
// onaylı önbellek denetçisi (sıfır otomatik silme), çakışma çözücü, CSV/MD ihracat ve ekran kullanım istatistiği.
import { state, saveLocal, todayISO, escapeHtml, yedekHazirla, yedekYukle, NAV_MODULES } from "./state.js?v=9.52.0";
import { showToast, haptic } from "./ui.js?v=9.52.0";

const SNAP_KEY = "arslanlife_snaps_v1";
const CAKISMA_KEY = "arslanlife_cakisma_v1";
const SAYAC_KEY = "arslanlife_ekran_sayac_v1";
const MAX_SNAPS = 5;

let _kanca = { gonder: () => {}, yenile: () => {} };

const EKRAN_AD = {
  home: "Ana Ekran", spor: "Spor", jarvis: "JARVIS", akis: "Akış", beslenme: "Beslenme",
  vucut: "Vücut", film: "Film & Dizi", mekan: "Mekanlar", liste: "Listeler", muzik: "Müzik",
  seyahat: "Seyahat", satinalma: "Satın Alma", ev: "Ev & Cüzdan", akilliev: "Akıllı Ev",
  etkinlik: "Etkinlikler", takvim: "Takvim", hepsi: "Hepsi", ikimiz: "İkimiz", hava: "Hava",
  kitap: "Kitaplık", ps5: "PS5 Radar"
};

const ALAN_AD = {
  spor: "Spor", beslenme: "Beslenme", films: "Film & Dizi", books: "Kitaplık",
  music: "Müzik", ps5: "PS5", jarvis: "JARVIS", akis: "Akış", personalNotes: "Kişisel Notlar"
};

function okuJson(key, bos) {
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? bos; } catch { return bos; }
}
function yazJson(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch { return false; }
}
function kbStr(bytes) {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(2).replace(".", ",")} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// 1) 35/#32 — Tarihli yerel anlık yedekler (en fazla 5 adet)
export function anlikYedekAl(otomatik = false) {
  const list = okuJson(SNAP_KEY, []);
  const bugun = todayISO();
  if (otomatik && list.some(s => s.tarih === bugun)) return false;
  const veri = yedekHazirla();
  const str = JSON.stringify(veri);
  const kayit = {
    id: `sn_${Date.now()}`,
    tarih: bugun,
    saat: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
    boyut: str.length * 2,
    spor: (veri.spor?.history || []).length,
    harcama: (veri.shared?.expenses || []).length,
    veri
  };
  const yeni = [kayit, ...list.filter(s => !(otomatik && s.tarih === bugun))].slice(0, MAX_SNAPS);
  if (!yazJson(SNAP_KEY, yeni)) {
    if (!otomatik) showToast("Tarayıcı deposu dolu; önce eski bir önbelleği temizleyebilirsin.", { type: "error" });
    return false;
  }
  if (!otomatik) {
    haptic("success");
    showToast("Tarihli yerel anlık yedek alındı.", { type: "success" });
    veriKasaCiz();
  }
  return true;
}

export function anlikYedekYukle(id) {
  const list = okuJson(SNAP_KEY, []);
  const s = list.find(x => x.id === id);
  if (!s || !s.veri) return;
  if (!confirm(`${s.tarih} (${s.saat}) tarihli yedeğe dönülsün mü?\nAPI anahtarların ve kilidin korunur; mevcut durumun geri alma yedeği saklanır.`)) return;
  try {
    yedekYukle(s.veri);
    haptic("success");
    showToast(`${s.tarih} yedeği yüklendi.`, { type: "success" });
    _kanca.yenile();
    veriKasaCiz();
  } catch {
    showToast("Yedek yüklenemedi (depolama alanı yetersiz olabilir).", { type: "error" });
  }
}

export function anlikYedekSil(id) {
  const list = okuJson(SNAP_KEY, []);
  const s = list.find(x => x.id === id);
  if (!s) return;
  if (!confirm(`${s.tarih} (${s.saat}) anlık yedeği silinsin mi?`)) return;
  yazJson(SNAP_KEY, list.filter(x => x.id !== id));
  haptic("light");
  showToast("Anlık yedek silindi.");
  veriKasaCiz();
}

// 2) 35/#33 — Çevrimdışı bekleyen kayıt göstergesi
export function bekleyenBulutCiz() {
  if (typeof document === "undefined") return;
  const m = state.meta || {};
  const bekleyen = (m.dirtyShared ? 1 : 0) + (m.dirtyPersonal ? 1 : 0);
  let bar = document.getElementById("bekleyenBulutBar");
  if (!bekleyen) {
    if (bar) bar.remove();
    return;
  }
  if (!bar) {
    bar = document.createElement("button");
    bar.id = "bekleyenBulutBar";
    bar.type = "button";
    bar.className = "vk-bulut-bar";
    bar.setAttribute("onclick", "bekleyenBulutGonder()");
    document.body.appendChild(bar);
  }
  const cevrimdisi = navigator.onLine === false;
  const alanlar = [m.dirtyShared ? "Ortak" : "", m.dirtyPersonal ? "Kişisel" : ""].filter(Boolean).join(" + ");
  bar.innerHTML = cevrimdisi
    ? `<span class="vk-dot off"></span><span>Çevrimdışı · ${bekleyen} paket (${alanlar}) sırada</span>`
    : `<span class="vk-dot wait"></span><span>${bekleyen} paket (${alanlar}) buluta gidecek · Gönder</span>`;
}

export function bekleyenBulutGonder() {
  haptic("light");
  if (navigator.onLine === false) {
    showToast("İnternet yok; bağlantı gelince kayıtlar otomatik buluta gidecek.");
    return;
  }
  showToast("Bekleyen kayıtlar buluta gönderiliyor...");
  try { _kanca.gonder(); } catch {}
}

// 3) 35/#35 — Onaylı localStorage önbellek denetçisi (ASLA otomatik silmez)
function onbellekGrupla() {
  const gruplar = {
    korumali: { ad: "Korumalı Kullanıcı Verisi (Dokunulmaz)", bayt: 0, anahtarlar: [], temizlenebilir: false },
    akis: { ad: "Akış & Haber Önbelleği", bayt: 0, anahtarlar: [], temizlenebilir: true },
    ai: { ad: "AI / TTS & Ses Önbelleği", bayt: 0, anahtarlar: [], temizlenebilir: true },
    ev: { ad: "Akıllı Ev & Hava Önbelleği", bayt: 0, anahtarlar: [], temizlenebilir: true },
    yedek: { ad: "Yerel Anlık Yedekler", bayt: 0, anahtarlar: [], temizlenebilir: true },
    diger: { ad: "Diğer Geçici Önbellekler", bayt: 0, anahtarlar: [], temizlenebilir: true }
  };
  let toplam = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const v = localStorage.getItem(k) || "";
      const b = (k.length + v.length) * 2;
      toplam += b;
      const kl = k.toLowerCase();
      if (k === "arslanlife_state" || k === "arslanlife_yedek_oncesi" || kl.includes("pin") || kl.includes("key") || kl.includes("token") || kl.includes("pat") || kl.includes("tema") || kl.includes("haptic")) {
        gruplar.korumali.bayt += b; gruplar.korumali.anahtarlar.push(k);
      } else if (k === SNAP_KEY) {
        gruplar.yedek.bayt += b; gruplar.yedek.anahtarlar.push(k);
      } else if (kl.includes("akis") || kl.includes("feed") || kl.includes("gise")) {
        gruplar.akis.bayt += b; gruplar.akis.anahtarlar.push(k);
      } else if (kl.includes("tts") || kl.includes("koc") || kl.includes("gemini") || kl.includes("kota")) {
        gruplar.ai.bayt += b; gruplar.ai.anahtarlar.push(k);
      } else if (kl.includes("smart") || kl.includes("hava") || kl.includes("weather") || kl.includes("ps5")) {
        gruplar.ev.bayt += b; gruplar.ev.anahtarlar.push(k);
      } else {
        gruplar.diger.bayt += b; gruplar.diger.anahtarlar.push(k);
      }
    }
  } catch {}
  return { toplam, gruplar };
}

export function onbellekTemizle(grupId) {
  const { gruplar } = onbellekGrupla();
  const g = gruplar[grupId];
  if (!g || !g.temizlenebilir || !g.anahtarlar.length) return;
  if (!confirm(`"${g.ad}" (${kbStr(g.bayt)}, ${g.anahtarlar.length} kayıt) temizlensin mi?\nKişisel kayıtların ve ayarların kesinlikle silinmez.`)) return;
  g.anahtarlar.forEach(k => { try { localStorage.removeItem(k); } catch {} });
  haptic("success");
  showToast(`${g.ad} temizlendi (${kbStr(g.bayt)} açıldı).`, { type: "success" });
  veriKasaCiz();
}

// 4) 100/#97 — Bulut senkronizasyon çakışma çözücü
function cakismaKaydet(detay) {
  if (!detay || !detay.alan) return;
  const list = okuJson(CAKISMA_KEY, []);
  const ozetle = (v) => {
    if (Array.isArray(v)) return `${v.length} kayıt`;
    if (v && typeof v === "object") return `${Object.keys(v).length} alan`;
    return String(v ?? "");
  };
  const yeni = [{
    id: `ck_${Date.now()}`,
    alan: detay.alan,
    zaman: detay.zaman || Date.now(),
    yerelOzet: ozetle(detay.yerel),
    bulutOzet: ozetle(detay.bulut),
    yerel: detay.yerel,
    bulut: detay.bulut
  }, ...list.filter(x => x.alan !== detay.alan)].slice(0, 3);
  yazJson(CAKISMA_KEY, yeni);
  veriKasaCiz();
}

export function cakismaAc() {
  const list = okuJson(CAKISMA_KEY, []);
  if (!list.length) { showToast("Bekleyen senkronizasyon çakışması yok."); return; }
  let m = document.getElementById("cakismaModal");
  if (!m) {
    m = document.createElement("div");
    m.id = "cakismaModal";
    m.className = "modal-backdrop";
    m.setAttribute("onclick", "if(event.target===this)cakismaKapat()");
    document.body.appendChild(m);
  }
  m.classList.remove("hidden");
  m.innerHTML = `<div class="modal vk-modal">
    <div class="row" style="margin-bottom:12px;">
      <strong style="font-size:18px;">⚖️ Senkronizasyon Çakışmaları</strong>
      <button type="button" class="icon-btn" onclick="cakismaKapat()">Kapat</button>
    </div>
    <p class="muted" style="margin:0 0 12px;">İki cihaz aynı alanı çevrimdışı değiştirmiş. Hangisinin kalacağını tek dokunuşla seçebilirsin:</p>
    ${list.map((c, idx) => {
      const saat = new Date(c.zaman).toLocaleString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
      return `<div class="section-box vk-ck-box">
        <div class="row" style="margin-bottom:8px;">
          <b>${escapeHtml(ALAN_AD[c.alan] || c.alan)}</b>
          <span class="muted">${escapeHtml(saat)}</span>
        </div>
        <div class="grid-2" style="gap:8px;">
          <button type="button" class="btn btn-sm btn-cyan" onclick="cakismaSec(${idx},'yerel')">📱 Bu cihazdaki<br><small>${escapeHtml(c.yerelOzet)}</small></button>
          <button type="button" class="btn btn-sm btn-ghost" onclick="cakismaSec(${idx},'bulut')">☁️ Buluttaki<br><small>${escapeHtml(c.bulutOzet)}</small></button>
        </div>
      </div>`;
    }).join("")}
  </div>`;
}

export function cakismaSec(idx, taraf) {
  const list = okuJson(CAKISMA_KEY, []);
  const c = list[idx];
  if (!c) return;
  const secilen = taraf === "yerel" ? c.yerel : c.bulut;
  if (secilen !== undefined) {
    state[c.alan] = secilen;
    state.meta.dirtyPersonal = true;
    saveLocal();
    try { _kanca.gonder(); } catch {}
  }
  const kalan = list.filter((_, i) => i !== idx);
  yazJson(CAKISMA_KEY, kalan);
  haptic("success");
  showToast(`${ALAN_AD[c.alan] || c.alan} için ${taraf === "yerel" ? "bu cihazdaki" : "buluttaki"} sürüm seçildi.`, { type: "success" });
  if (!kalan.length) cakismaKapat(); else cakismaAc();
  _kanca.yenile();
  veriKasaCiz();
}

export function cakismaKapat() {
  const m = document.getElementById("cakismaModal");
  if (m) m.classList.add("hidden");
}

// 5) 100/#98 — Modül bazlı CSV ve Markdown dışa aktarım
function csvHucre(v) {
  const s = String(v ?? "").replace(/\r?\n/g, " ");
  return /[",;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function indirDosya(ad, icerik, mime) {
  const blob = new Blob([icerik], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = ad;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function modulDisaAktar(modul, bicim = "csv") {
  let basliklar = [], satirlar = [], ad = modul;
  if (modul === "spor") {
    ad = "spor-gecmisi";
    basliklar = ["Tarih", "Program", "Süre (dk)", "Hareket Sayısı", "Toplam Set"];
    satirlar = (state.spor?.history || []).map(h => [
      h.date || "", h.title || h.dayName || h.templateId || "Antrenman",
      h.durationMin || "", (h.exercises || []).length,
      (h.exercises || []).reduce((t, e) => t + (e.sets || []).length, 0)
    ]);
  } else if (modul === "harcama") {
    ad = "harcamalar";
    basliklar = ["Tarih", "Başlık", "Kategori", "Tutar (TL)", "Kim"];
    satirlar = (state.shared?.expenses || []).filter(x => x && !x.deleted).map(e => [
      e.date || "", e.title || e.note || "", e.category || "", e.amount || 0, e.who || ""
    ]);
  } else if (modul === "kitap") {
    ad = "kitaplik";
    basliklar = ["Kitap", "Yazar", "Durum", "Sayfa", "Puan"];
    satirlar = (state.books || []).filter(x => x && !x.deleted).map(b => [
      b.title || "", b.author || "", b.status || "", `${b.currentPage || 0}/${b.totalPages || 0}`, b.rating || ""
    ]);
  } else if (modul === "film") {
    ad = "film-dizi";
    basliklar = ["Yapım", "Tür", "Durum", "Puan", "Tarih"];
    satirlar = (state.films || []).filter(x => x && !x.deleted).map(f => [
      f.title || "", f.type || "", f.status || "", f.rating || "", f.watchedAt || ""
    ]);
  } else if (modul === "mekan") {
    ad = "mekanlar";
    basliklar = ["Mekan", "Şehir/Bölge", "Kategori", "Durum", "Not"];
    satirlar = (state.places || []).filter(x => x && !x.deleted).map(p => [
      p.name || "", p.city || p.area || "", p.category || "", p.status || "", p.note || ""
    ]);
  }
  if (!satirlar.length) {
    showToast("Bu modülde dışa aktarılacak kayıt bulunamadı.");
    return;
  }
  if (bicim === "md") {
    const md = [
      `# ArslanLife — ${ad} (${todayISO()})`,
      "",
      `| ${basliklar.join(" | ")} |`,
      `| ${basliklar.map(() => "---").join(" | ")} |`,
      ...satirlar.map(r => `| ${r.map(x => String(x ?? "").replace(/\|/g, "/").replace(/\r?\n/g, " ")).join(" | ")} |`)
    ].join("\n");
    indirDosya(`arslanlife-${ad}-${todayISO()}.md`, md, "text/markdown;charset=utf-8");
  } else {
    const csv = "\uFEFF" + [basliklar.map(csvHucre).join(";"), ...satirlar.map(r => r.map(csvHucre).join(";"))].join("\n");
    indirDosya(`arslanlife-${ad}-${todayISO()}.csv`, csv, "text/csv;charset=utf-8");
  }
  haptic("success");
  showToast(`${satirlar.length} kayıt ${bicim.toUpperCase()} olarak indirildi.`, { type: "success" });
}

// 6) 100/#96 — Kişisel ekran kullanım istatistiği
export function ekranKullanimYaz(ad) {
  if (!ad || ad === "home") return;
  const s = okuJson(SAYAC_KEY, {});
  s[ad] = (Number(s[ad]) || 0) + 1;
  yazJson(SAYAC_KEY, s);
}

export function ekranKullanimSifirla() {
  if (!confirm("Ekran kullanım istatistikleri sıfırlansın mı?")) return;
  try { localStorage.removeItem(SAYAC_KEY); } catch {}
  haptic("light");
  showToast("Ekran kullanım sayacı sıfırlandı.");
  ekranKullanimCiz();
}

export function ekranKullanimCiz() {
  const el = document.getElementById("ekranKullanimPanel");
  if (!el) return;
  const s = okuJson(SAYAC_KEY, {});
  const sirali = Object.entries(s).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  const enCok = sirali.slice(0, 5);
  const maxN = enCok[0]?.[1] || 1;
  const hic = (NAV_MODULES || []).map(m => m.id).filter(id => id !== "home" && !s[id]).slice(0, 4);
  el.innerHTML = `<div class="section-box">
    <div class="row" style="margin-bottom:6px;">
      <span style="font-weight:700;font-size:13px;">📊 En Çok Kullandığın Ekranlar</span>
      ${sirali.length ? `<button type="button" class="btn btn-xs btn-ghost" onclick="ekranKullanimSifirla()">Sıfırla</button>` : ""}
    </div>
    ${enCok.length ? enCok.map(([id, n]) => `
      <div class="vk-bar-row">
        <div class="vk-bar-top"><span>${escapeHtml(EKRAN_AD[id] || id)}</span><small>${n} kez</small></div>
        <div class="vk-bar-bg"><i style="width:${Math.max(8, Math.round((n / maxN) * 100))}%"></i></div>
      </div>`).join("") : `<div class="muted">Uygulamayı kullandıkça en çok açtığın ekranlar burada görünür.</div>`}
    ${hic.length ? `<div class="muted" style="margin-top:8px;font-size:12px;">Henüz uğramadıkların: ${escapeHtml(hic.map(id => EKRAN_AD[id] || id).join(", "))}</div>` : ""}
  </div>`;
}

// Ayarlar → Güvenlik içine tüm Veri Kasası panellerini çizer
export function veriKasaCiz() {
  const el = document.getElementById("veriKasaPanel");
  if (!el) return;
  const snaps = okuJson(SNAP_KEY, []);
  const { toplam, gruplar } = onbellekGrupla();
  const yuzde = Math.min(100, Math.round((toplam / (5 * 1048576)) * 100));
  const cakismalar = okuJson(CAKISMA_KEY, []);

  el.innerHTML = `
    <div class="section-box">
      <div class="row" style="margin-bottom:6px;">
        <span style="font-weight:700;font-size:13px;">🕰️ Tarihli Anlık Yedekler</span>
        <button type="button" class="btn btn-xs btn-cyan" onclick="anlikYedekAl(false)">+ Şimdi al</button>
      </div>
      <div class="muted" style="margin-bottom:8px;">Son ${MAX_SNAPS} günlük yedek cihazda durur; tek dokunuşla seçtiğin tarihe dönebilirsin.</div>
      ${snaps.length ? snaps.map(s => `
        <div class="vk-row">
          <div><b>${escapeHtml(s.tarih)} · ${escapeHtml(s.saat)}</b><small class="muted">${s.spor} spor · ${s.harcama} harcama · ${kbStr(s.boyut)}</small></div>
          <div class="vk-acts">
            <button type="button" class="btn btn-xs btn-ghost" onclick="anlikYedekYukle('${escapeHtml(s.id)}')">Geri yükle</button>
            <button type="button" class="btn btn-xs btn-ghost" onclick="anlikYedekSil('${escapeHtml(s.id)}')">Sil</button>
          </div>
        </div>`).join("") : `<div class="muted">Henüz tarihli anlık yedek yok.</div>`}
    </div>

    <div class="section-box">
      <div class="row" style="margin-bottom:6px;">
        <span style="font-weight:700;font-size:13px;">⚖️ Bulut Senkronizasyon Çakışmaları</span>
        ${cakismalar.length ? `<span class="badge">${cakismalar.length} bekliyor</span>` : `<span class="muted">Temiz</span>`}
      </div>
      ${cakismalar.length
        ? `<button type="button" class="btn btn-sm btn-cyan" style="width:100%;" onclick="cakismaAc()">Çakışmaları Karşılaştır ve Seç (${cakismalar.length})</button>`
        : `<div class="muted">İki cihaz arasında çözümlenmemiş çakışma yok.</div>`}
    </div>

    <div class="section-box">
      <div style="font-weight:700;font-size:13px;margin-bottom:6px;">📤 Modül Bazlı Dışa Aktarım (CSV / Markdown)</div>
      <div class="muted" style="margin-bottom:8px;">Excel, Numbers veya Notion için temiz tablolar indir.</div>
      ${[["spor", "🏋️ Spor"], ["harcama", "💳 Harcamalar"], ["kitap", "📚 Kitaplık"], ["film", "🎬 Film & Dizi"], ["mekan", "📍 Mekanlar"]].map(([k, ad]) => `
        <div class="vk-row">
          <span>${ad}</span>
          <div class="vk-acts">
            <button type="button" class="btn btn-xs btn-ghost" onclick="modulDisaAktar('${k}','csv')">CSV</button>
            <button type="button" class="btn btn-xs btn-ghost" onclick="modulDisaAktar('${k}','md')">MD</button>
          </div>
        </div>`).join("")}
    </div>

    <div class="section-box">
      <div class="row" style="margin-bottom:4px;">
        <span style="font-weight:700;font-size:13px;">🧹 Cihaz Deposu &amp; Onaylı Önbellek Denetçisi</span>
        <span class="muted">${kbStr(toplam)} / 5 MB (%${yuzde})</span>
      </div>
      <div class="vk-bar-bg" style="margin-bottom:8px;"><i style="width:${Math.max(3, yuzde)}%"></i></div>
      <div class="muted" style="margin-bottom:8px;">Otomatik temizleme yapılmaz; yalnızca seçip onayladığın önbellek temizlenir.</div>
      ${Object.entries(gruplar).filter(([, g]) => g.bayt > 0).map(([id, g]) => `
        <div class="vk-row">
          <div><b>${escapeHtml(g.ad)}</b><small class="muted">${kbStr(g.bayt)} · ${g.anahtarlar.length} kayıt</small></div>
          ${g.temizlenebilir
            ? `<button type="button" class="btn btn-xs btn-ghost" onclick="onbellekTemizle('${id}')">Temizle</button>`
            : `<span class="muted" style="font-size:12px;">🔒 Korumalı</span>`}
        </div>`).join("")}
    </div>
  `;
}

export function veriKasaKur(kanca = {}) {
  _kanca = { ..._kanca, ...kanca };
  if (typeof document === "undefined") return;
  document.addEventListener("arslan:bulut", bekleyenBulutCiz);
  document.addEventListener("arslan:kayit", bekleyenBulutCiz);
  document.addEventListener("arslan:cakisma", (e) => cakismaKaydet(e.detail));
  window.addEventListener("online", bekleyenBulutCiz);
  window.addEventListener("offline", bekleyenBulutCiz);
  bekleyenBulutCiz();
  setTimeout(() => anlikYedekAl(true), 7000);
}
