// iOS Köprüsü (Dalga 2): Apple Watch / Sağlık aktarımı (Alperen & Zeynep ayrı profil),
// Karvonen Zone 2-5 nabız bantları, iPhone Paylaş (Share Sheet) yakalayıcı ve Apple Shortcuts galerisi.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName } from "./state.js?v=9.82.0";
import { pushPersonalToCloud } from "./firebase.js?v=9.82.0";
import { showToast, haptic } from "./ui.js?v=9.82.0";

const DEFAULT_AGE = { alperen: 31, zeynep: 30 };

export function watchVerisi() {
  if (!state.spor) state.spor = {};
  if (!state.spor.watch || typeof state.spor.watch !== "object") {
    state.spor.watch = { rhr: 60, avgHr: 0, maxHr: 0, kcal: 0, hrv: 0, adim: 0, age: DEFAULT_AGE[state.config?.profile] || 30, updatedAt: 0 };
  }
  return state.spor.watch;
}

// Karvonen formülüyle Zone 2-5 nabız bantları
export function nabizBantlari(w = watchVerisi()) {
  const yas = Math.max(16, Math.min(80, Number(w.age) || DEFAULT_AGE[state.config?.profile] || 30));
  const rhr = Math.max(40, Math.min(100, Number(w.rhr) || 60));
  const maxHr = Math.max(150, Number(w.maxHr) || (220 - yas));
  const hrr = Math.max(60, maxHr - rhr);
  const b = (p1, p2) => [Math.round(rhr + hrr * p1), Math.round(rhr + hrr * p2)];
  return {
    rhr, maxHr, yas,
    zones: [
      { no: 2, ad: "Zone 2 · Yağ Yakımı", aralik: b(0.60, 0.70), renk: "#10b981", ipucu: "Konuşarak uzun kardiyo" },
      { no: 3, ad: "Zone 3 · Aerobik", aralik: b(0.70, 0.80), renk: "#06b6d4", ipucu: "Tempolu dayanıklılık" },
      { no: 4, ad: "Zone 4 · Eşik", aralik: b(0.80, 0.90), renk: "#f59e0b", ipucu: "Yüksek yoğunluk / interval" },
      { no: 5, ad: "Zone 5 · Maksimum", aralik: b(0.90, 1.00), renk: "#f43f5e", ipucu: "Kısa sprint patlaması" }
    ]
  };
}

// ?watch=1&rhr=58&avgHr=138&maxHr=174&kcal=420&hrv=62&adim=9400
export function watchLinkIsle(params) {
  if ((params.get("watch") || "") !== "1") return false;
  const w = watchVerisi();
  const num = (k) => { const v = Number(params.get(k)); return Number.isFinite(v) && v > 0 ? Math.round(v) : 0; };
  const rhr = num("rhr"), avgHr = num("avgHr"), maxHr = num("maxHr"), kcal = num("kcal"), hrv = num("hrv"), adim = num("adim");
  if (rhr >= 35 && rhr <= 120) w.rhr = rhr;
  if (avgHr >= 50 && avgHr <= 220) w.avgHr = avgHr;
  if (maxHr >= 90 && maxHr <= 230) w.maxHr = maxHr;
  if (kcal > 0) w.kcal = kcal;
  if (hrv > 0 && hrv <= 250) w.hrv = hrv;
  if (adim > 0) w.adim = adim;
  w.tarih = todayISO();
  w.updatedAt = Date.now();
  saveLocal();
  pushPersonalToCloud(true);
  haptic("success");
  const parcalar = [
    rhr ? `Dinlenik ${rhr}` : "",
    avgHr ? `Ort ${avgHr} bpm` : "",
    hrv ? `HRV ${hrv} ms` : "",
    kcal ? `${kcal} kcal` : "",
    adim ? `${adim} adım` : ""
  ].filter(Boolean).join(" · ");
  showToast(`⌚ Apple Watch verisi alındı (${profileDisplayName()}): ${parcalar || "güncellendi"}`, { type: "success", duration: 4800 });
  return true;
}

export function watchElleKaydet() {
  const w = watchVerisi();
  const rhr = Number(document.getElementById("szWatchRhr")?.value || 0);
  const age = Number(document.getElementById("szWatchAge")?.value || 0);
  const hrv = Number(document.getElementById("szWatchHrv")?.value || 0);
  if (rhr >= 35 && rhr <= 120) w.rhr = Math.round(rhr);
  if (age >= 16 && age <= 80) w.age = Math.round(age);
  if (hrv > 0 && hrv <= 250) w.hrv = Math.round(hrv);
  w.updatedAt = Date.now();
  w.tarih = todayISO();
  saveLocal();
  pushPersonalToCloud(true);
  haptic("success");
  showToast("⌚ Nabız ve Apple Watch profilin güncellendi.", { type: "success" });
  document.dispatchEvent(new Event("arslan:spor-yenile"));
}

// 100/#91 — iPhone Paylaş (Share Sheet) genel yakalayıcı (?paylas=...)
export function paylasLinkIsle(params, openAppFn) {
  const raw = (params.get("paylas") || params.get("share") || "").trim();
  if (!raw) return false;
  const baslik = (params.get("baslik") || params.get("title") || "").trim();
  const l = raw.toLowerCase();
  let hedef = "jarvis", ad = "JARVIS";
  if (l.includes("maps.google") || l.includes("goo.gl/maps") || l.includes("maps.app.goo") || l.includes("maps.apple") || l.includes("foursquare")) {
    hedef = "mekan"; ad = "Mekanlar";
  } else if (l.includes("imdb.com") || l.includes("themoviedb.org") || l.includes("letterboxd") || l.includes("netflix.com")) {
    hedef = "film"; ad = "Film & Dizi";
  } else if (l.includes("goodreads") || l.includes("kitapyurdu") || l.includes("dr.com.tr") || l.includes("bkmkitap")) {
    hedef = "kitap"; ad = "Kitaplık";
  } else if (l.includes("nefisyemektarifleri") || l.includes("yemek.com") || l.includes("tarif")) {
    hedef = "beslenme"; ad = "Beslenme & Mutfak";
  } else if (l.includes("trendyol") || l.includes("hepsiburada") || l.includes("amazon.")) {
    hedef = "satinalma"; ad = "Satın Alma";
  }
  try {
    sessionStorage.setItem("arslan_paylas_gelen", JSON.stringify({ raw, baslik, hedef, ts: Date.now() }));
  } catch {}
  if (typeof openAppFn === "function") openAppFn(hedef);
  haptic("success");
  showToast(`📲 Paylaşılan içerik ${ad} ekranına alındı${baslik ? `: ${baslik.slice(0, 42)}` : ""}.`, { type: "success", duration: 4800 });
  return true;
}

export function iosKestirmeKopyala(tur) {
  const base = `${location.origin}${location.pathname}`;
  const profil = state.config?.profile || "alperen";
  const harita = {
    watch: `${base}?watch=1&profil=${profil}&rhr=60&avgHr=135&maxHr=172&kcal=400&hrv=58&adim=8500`,
    paylas: `${base}?paylas=`,
    su: `${base}?open=beslenme&su=250`,
    harcama: `${base}?open=ev&tab=harcama`,
    uykuYat: `${base}?sleep=bed`,
    uykuKalk: `${base}?sleep=wake`,
    park: `${base}?open=ev&tab=arac`
  };
  const url = harita[tur] || base;
  navigator.clipboard?.writeText(url).then(() => {
    haptic("success");
    showToast("Kestirme linki kopyalandı! iPhone Kestirmeler → URL Aç içine yapıştır.", { type: "success", duration: 4200 });
  }).catch(() => {
    prompt("Kestirme URL'si:", url);
  });
}

// 100/#92 — Ayarlar → Bağlantılar içine Apple Watch & Shortcuts tek tık galerisi
export function iosKopruPanelCiz() {
  const el = document.getElementById("iosKopruPanel");
  if (!el) return;
  const w = watchVerisi();
  const profil = profileDisplayName();
  const son = w.updatedAt ? new Date(w.updatedAt).toLocaleString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "Henüz aktarım yok";
  el.innerHTML = `<div class="section-box">
    <div class="row" style="margin-bottom:6px;">
      <span style="font-weight:700;font-size:13px;">⌚ Apple Watch &amp; Sağlık Köprüsü (${escapeHtml(profil)})</span>
      <span class="muted" style="font-size:11.5px;">${escapeHtml(son)}</span>
    </div>
    <div class="muted" style="margin-bottom:8px;line-height:1.45;">
      Apple Watch verileri (dinlenik nabız, antrenman nabzı, HRV, aktif kalori, adım) iPhone <b>Kestirmeler → Otomasyon</b> ile antrenman bitince otomatik ArslanLife'a akar. Alperen ve Zeynep kendi telefonundan aynı adımı kurar.
    </div>
    <div class="grid-2" style="gap:6px;margin-bottom:8px;">
      <button type="button" class="btn btn-xs btn-cyan" onclick="iosKestirmeKopyala('watch')">📋 ⌚ Watch Linkini Kopyala</button>
      <button type="button" class="btn btn-xs btn-purple" onclick="iosKestirmeKopyala('paylas')">📋 📲 Paylaş Menüsü Linki</button>
    </div>
    <details style="font-size:12px;color:var(--muted);">
      <summary style="cursor:pointer;color:var(--text);font-weight:600;margin-bottom:4px;">3 Adımda Apple Watch Otomasyonu Kurulumu</summary>
      <ol style="margin:6px 0 0;padding-left:18px;line-height:1.5;">
        <li>iPhone <b>Kestirmeler → Otomasyon → + → Antrenman Bittiğinde</b> (veya her akşam 22:00) seç.</li>
        <li><b>Sağlık Örneklerini Bul</b> aksiyonuyla son Dinlenik Nabız, HRV, Aktif Enerji ve Adım değerlerini al.</li>
        <li>Kopyaladığın Watch URL'sindeki sayıları bu değişkenlerle değiştirip <b>URL'yi Aç</b> ekle.</li>
      </ol>
    </details>
  </div>`;
}
