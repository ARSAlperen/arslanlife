// Dalga 6 (v9.60.0) — PS5 Oturum Seçicisi, 6 Aylık Fiyat Geçmişi & Gerçek Dip, Müzik Saat×Mevsim Isı Haritası
import { state, todayISO, escapeHtml } from "./state.js?v=9.82.0";
import { indirimde, gercekDip, tl, kapak, paketli, ilgisiz, uygun, oynadiMi } from "./ps-veri.js?v=9.82.0";
import { tik } from "./ps-tam.js?v=9.82.0";

const FIYAT_KEY = "arslanlife_ps_fiyat6a";
const ISI_KEY = "arslanlife_muzik_isi";
const ALTI_AY_MS = 185 * 86400000;

let aktifSure = ""; // "" | "30" | "60" | "120"
let psCizFn = () => {};

export function pdPsHook(fn) {
  if (typeof fn === "function") psCizFn = fn;
}

// =========================================================================
// 1) PS5 "30 dk / 1 saat / 2+ saat vaktim var" Oturum Seçicisi
// =========================================================================
const KISA_TUR = /yar[ıi]ş|spor|dövüş|bulmaca|platform|arcade|roguelike|ritim|indie|parti|racing|sport|fighting|puzzle|party|shooter/i;
const DERIN_TUR = /rol yapma|rpg|açık dünya|open world|strateji|strategy|simülasyon|macera|adventure/i;

function oturumUygun(o, sure) {
  const tur = (o.tur || []).join(" ");
  const saat = Number(o.saat) || 0;
  const oynuyor = o.durum === "oynuyor";
  if (sure === "30") {
    if (KISA_TUR.test(tur)) return { puan: 95 + (oynuyor ? 10 : 0), neden: "Kısa oturum · hızlı açılır" };
    if (saat > 0 && saat <= 10) return { puan: 85 + (oynuyor ? 10 : 0), neden: `~${saat} sa · kısa hikâye` };
    if (oynuyor && !DERIN_TUR.test(tur)) return { puan: 72, neden: "Şu an oynuyorsun" };
    return null;
  }
  if (sure === "60") {
    if (oynuyor) return { puan: 95, neden: "Şu an oynuyorsun · 1 saat ideal" };
    if (saat > 6 && saat <= 24) return { puan: 86, neden: `~${saat} sa · orta tempo` };
    if (!KISA_TUR.test(tur) && saat <= 30) return { puan: 74, neden: "1 saatlik bölüm için uygun" };
    return null;
  }
  if (sure === "120") {
    if (oynuyor && (saat >= 18 || DERIN_TUR.test(tur))) return { puan: 98, neden: "Şu an oynuyorsun · uzun seans" };
    if (saat >= 20 || DERIN_TUR.test(tur)) return { puan: 88 + (oynuyor ? 6 : 0), neden: saat >= 20 ? `~${saat} sa · derin yapım` : "Uzun oturum · sürükleyici" };
    if (oynuyor) return { puan: 76, neden: "Şu an oynuyorsun" };
    return null;
  }
  return null;
}

export function psOturumSec(sure) {
  const s = String(sure || "");
  aktifSure = aktifSure === s ? "" : s;
  psCizFn();
}

export function psOturumHtml(oyunlar) {
  const secenekler = [
    ["30", "⚡ 30 dk"],
    ["60", "🎯 1 saat"],
    ["120", "🌙 2+ saat"]
  ];
  let icerik = "";
  if (aktifSure) {
    const adaylar = (Array.isArray(oyunlar) ? oyunlar : [])
      .filter(o => (["satin", "plus"].includes(o.sahip) || paketli(o) || o.durum === "oynuyor") && !ilgisiz(o) && uygun(o) && o.durum !== "bitti" && o.durum !== "biraktim")
      .map(o => {
        const u = oturumUygun(o, aktifSure);
        if (!u) return null;
        const sahipBonus = ["satin", "plus"].includes(o.sahip) ? 8 : 0;
        const acilmamisBonus = !oynadiMi(o) ? 3 : 0;
        return { o, puan: u.puan + sahipBonus + acilmamisBonus, neden: u.neden };
      })
      .filter(Boolean)
      .sort((a, b) => b.puan - a.puan || a.o.ad.localeCompare(b.o.ad, "tr"))
      .slice(0, 6);

    if (adaylar.length) {
      icerik = `<div class="pd-oturum-liste">${adaylar.map(({ o, neden }) => `
        <button class="pd-oturum-kart" ${tik("psOyun", o.kod, o.ad)}>
          ${kapak(o, 180)}
          <div class="pd-oturum-metin">
            <b>${escapeHtml(o.ad)}</b>
            <small>${escapeHtml(neden)}</small>
          </div>
          <em>›</em>
        </button>`).join("")}</div>`;
    } else {
      icerik = `<div class="pd-oturum-bos">Bu süreye uyan erişilebilir oyun bulunamadı.</div>`;
    }
  }
  return `<div class="pd-oturum-kutu">
    <div class="pd-oturum-bar">
      <span class="pd-oturum-etiket">⏱️ Vaktim</span>
      <div class="pd-oturum-cipler">${secenekler.map(([k, ad]) => `<button type="button" class="pd-cip ${aktifSure === k ? "sec" : ""}" onclick="psOturumSec('${k}')">${ad}</button>`).join("")}</div>
    </div>
    ${icerik}
  </div>`;
}

// =========================================================================
// 2) PS5 6 Aylık Fiyat Geçmişi & Gerçek Dip Sinyali
// =========================================================================
function fiyatDepoOku() {
  try {
    const raw = JSON.parse(localStorage.getItem(FIYAT_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch { return {}; }
}

function fiyatDepoYaz(depo) {
  try { localStorage.setItem(FIYAT_KEY, JSON.stringify(depo)); } catch {}
}

export function psFiyatKaydet(oyunlar) {
  if (!Array.isArray(oyunlar) || !oyunlar.length) return;
  const bugun = todayISO();
  const sinir = new Date(Date.now() - ALTI_AY_MS).toISOString().slice(0, 10);
  const depo = fiyatDepoOku();
  let degisti = false;
  for (const o of oyunlar) {
    if (!o?.kod || !o.f || !(o.takip || indirimde(o))) continue;
    if (!o.takip && !(o.f.nokta?.length)) continue;
    const fiyat = Number(o.f.fiyat || o.f.taban) || 0;
    if (fiyat <= 0) continue;
    const liste = Array.isArray(depo[o.kod]) ? depo[o.kod].filter(x => Array.isArray(x) && x[0] >= sinir) : [];
    const son = liste[liste.length - 1];
    if (!son || son[0] !== bugun || son[1] !== fiyat) {
      if (son && son[0] === bugun) son[1] = fiyat;
      else liste.push([bugun, fiyat]);
      depo[o.kod] = liste.slice(-90);
      degisti = true;
    }
  }
  const anahtarlar = Object.keys(depo);
  if (anahtarlar.length > 250) {
    anahtarlar.slice(0, anahtarlar.length - 250).forEach(k => delete depo[k]);
    degisti = true;
  }
  if (degisti) fiyatDepoYaz(depo);
}

export function psDipBilgi(o) {
  const f = o?.f;
  if (!f) return null;
  const sinir = new Date(Date.now() - ALTI_AY_MS).toISOString().slice(0, 10);
  const harita = new Map();
  if (Array.isArray(f.nokta)) {
    for (const n of f.nokta) {
      const gun = Array.isArray(n) ? String(n[0] || "").slice(0, 10) : String(n?.g || n?.gun || n?.date || "").slice(0, 10);
      const val = Number(Array.isArray(n) ? n[1] : (n?.f ?? n?.fiyat ?? n?.price)) || 0;
      if (gun >= sinir && val > 0) harita.set(gun, val);
    }
  }
  const yerel = fiyatDepoOku()[o.kod];
  if (Array.isArray(yerel)) {
    for (const [gun, val] of yerel) {
      if (gun >= sinir && Number(val) > 0) harita.set(gun, Number(val));
    }
  }
  if (f.dip && f.dipGun && String(f.dipGun).slice(0, 10) >= sinir) {
    harita.set(String(f.dipGun).slice(0, 10), Number(f.dip));
  }
  const guncel = Number(f.fiyat || f.taban) || 0;
  if (guncel > 0) harita.set(todayISO(), guncel);

  const noktalar = [...harita.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const fiyatlar = noktalar.map(x => x[1]);
  if (f.taban > 0 && !fiyatlar.includes(f.taban)) fiyatlar.push(f.taban);
  const min = fiyatlar.length ? Math.min(...fiyatlar) : guncel;
  const max = fiyatlar.length ? Math.max(...fiyatlar) : guncel;
  const dipMi = Boolean(indirimde(o) && (gercekDip(f) || (min > 0 && guncel <= min && (noktalar.length >= 2 || (f.dip && guncel <= f.dip)))));
  return { noktalar, min, max, guncel, dipMi };
}

export function psFiyatGrafikHtml(o) {
  const b = psDipBilgi(o);
  if (!b) return "";
  const W = 240, H = 40, pad = 4;
  let svg = "";
  if (b.noktalar.length >= 2 && b.max > b.min) {
    const span = b.max - b.min;
    const pts = b.noktalar.map(([, val], i) => {
      const x = pad + (i / (b.noktalar.length - 1)) * (W - pad * 2);
      const y = H - pad - ((val - b.min) / span) * (H - pad * 2);
      return [x.toFixed(1), y.toFixed(1)];
    });
    const poly = pts.map(p => p.join(",")).join(" ");
    const son = pts[pts.length - 1];
    const renk = b.dipMi ? "#34d399" : "#38bdf8";
    svg = `<svg class="pd-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="6 aylık fiyat grafiği">
      <polyline fill="none" stroke="${renk}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${poly}" />
      <circle cx="${son[0]}" cy="${son[1]}" r="3" fill="${renk}" />
    </svg>`;
  } else if (b.max > b.min && b.guncel > 0) {
    const oran = Math.max(5, Math.min(100, Math.round(((b.guncel - b.min) / (b.max - b.min)) * 100)));
    svg = `<div class="pd-bar-iz"><i style="width:${oran}%;background:${b.dipMi ? "#34d399" : "#38bdf8"}"></i></div>`;
  }
  return `<div class="pd-fiyat-6a">
    <div class="pd-fiyat-ust">
      <span>📉 6 Aylık Fiyat Özeti</span>
      ${b.dipMi ? `<b class="pd-dip-rozet">🟢 Gerçek Dip</b>` : `<small>En düşük ${tl(b.min)}</small>`}
    </div>
    ${svg}
    <div class="pd-fiyat-alt">
      <span>Dip: <b>${tl(b.min)}</b></span>
      <span>Tavan: <b>${tl(b.max)}</b></span>
    </div>
  </div>`;
}

// =========================================================================
// 3) Müzik Dinleme Saat & Mevsim Isı Haritası
// =========================================================================
const MEVSIMLER = ["İlkbahar", "Yaz", "Sonbahar", "Kış"];
const DILIMLER = ["Sabah", "Öğle", "Akşam", "Gece"];

function mevsimIdx(ay1_12) {
  if (ay1_12 >= 3 && ay1_12 <= 5) return 0; // İlkbahar
  if (ay1_12 >= 6 && ay1_12 <= 8) return 1; // Yaz
  if (ay1_12 >= 9 && ay1_12 <= 11) return 2; // Sonbahar
  return 3; // Kış
}

function dilimIdx(saat0_23) {
  if (saat0_23 >= 6 && saat0_23 < 12) return 0; // Sabah
  if (saat0_23 >= 12 && saat0_23 < 18) return 1; // Öğle
  if (saat0_23 >= 18) return 2; // Akşam
  return 3; // Gece
}

export function muzikOlayKaydet(ts = Date.now()) {
  try {
    const l = JSON.parse(localStorage.getItem(ISI_KEY) || "[]");
    const arr = Array.isArray(l) ? l : [];
    const t = Number(ts) || Date.now();
    if (arr.length && Math.abs(t - arr[arr.length - 1]) < 30000) return;
    arr.push(t);
    localStorage.setItem(ISI_KEY, JSON.stringify(arr.slice(-500)));
  } catch {}
}

export function muzikIsiHaritasiHtml() {
  const matris = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
  const mevsimToplam = [0, 0, 0, 0];
  let saatVerisi = 0;

  // 1) Canlı dinleme / liste üretme zaman damgaları
  try {
    const l = JSON.parse(localStorage.getItem(ISI_KEY) || "[]");
    if (Array.isArray(l)) {
      for (const ts of l) {
        const d = new Date(Number(ts));
        if (Number.isNaN(d.getTime())) continue;
        const m = mevsimIdx(d.getMonth() + 1), s = dilimIdx(d.getHours());
        matris[m][s]++;
        mevsimToplam[m]++;
        saatVerisi++;
      }
    }
  } catch {}

  // 2) state.music.history zaman damgaları
  for (const h of state.music?.history || []) {
    const t = Number(h?.ts || h?.id) || (h?.date ? Date.parse(h.date) : 0);
    if (!t || t < 1577836800000) continue;
    const d = new Date(t);
    if (Number.isNaN(d.getTime())) continue;
    const m = mevsimIdx(d.getMonth() + 1), s = dilimIdx(d.getHours());
    matris[m][s]++;
    mevsimToplam[m]++;
    saatVerisi++;
  }

  // 3) Apple Music dinleme kaydı (state.music.kayit.l -> tarih bazlı mevsim ağırlığı)
  let appleToplam = 0;
  for (const k of state.music?.kayit?.l || []) {
    if (!k?.d || !/^\d{4}-\d{2}-\d{2}$/.test(k.d)) continue;
    const ay = Number(k.d.slice(5, 7));
    const agirlik = Math.max(1, Math.min(20, Number(k.c) || 1));
    const m = mevsimIdx(ay);
    mevsimToplam[m] += agirlik;
    appleToplam += agirlik;
    // Saat bilgisi olmayan Apple Music kayıtları yalnızca saat verisi yoksa mevsim satırına dengeli dağıtılır
    if (saatVerisi < 4) {
      matris[m][2] += Math.ceil(agirlik * 0.45);
      matris[m][1] += Math.floor(agirlik * 0.3);
      matris[m][0] += Math.floor(agirlik * 0.15);
      matris[m][3] += Math.floor(agirlik * 0.1);
    }
  }

  const maxHucre = Math.max(1, ...matris.flat());
  const toplamHucre = matris.flat().reduce((a, b) => a + b, 0);
  if (!toplamHucre && !appleToplam) {
    return `<details class="card pd-isi-kart"><summary>🔥 Dinleme Saat & Mevsim Isı Haritası</summary><p class="muted" style="font-size:12px;margin-top:8px;">Müzik dinledikçe veya Apple Music kaydını yapıştırdıkça sabah/gece ve mevsim karakterin burada oluşacak.</p></details>`;
  }

  let enM = 0, enS = 0, enD = -1;
  for (let m = 0; m < 4; m++) for (let s = 0; s < 4; s++) {
    if (matris[m][s] > enD) { enD = matris[m][s]; enM = m; enS = s; }
  }
  const yuzde = toplamHucre ? Math.round((enD / toplamHucre) * 100) : 0;

  return `<details class="card pd-isi-kart">
    <summary>🔥 Dinleme Saat & Mevsim Isı Haritası <small class="muted">${MEVSIMLER[enM]} · ${DILIMLER[enS]}</small></summary>
    <div class="pd-isi-tablo">
      <div class="pd-isi-bas"><span></span>${DILIMLER.map(d => `<span>${d}</span>`).join("")}</div>
      ${MEVSIMLER.map((mAd, m) => `<div class="pd-isi-satir">
        <b>${mAd}</b>
        ${DILIMLER.map((dAd, s) => {
          const v = matris[m][s];
          const op = v ? (0.16 + 0.78 * (v / maxHucre)).toFixed(2) : "0.05";
          return `<i style="background:rgba(244,63,94,${op})" title="${mAd} · ${dAd}: ${v}">${v || ""}</i>`;
        }).join("")}
      </div>`).join("")}
    </div>
    <p class="pd-isi-ozet">En yoğun: <b>${MEVSIMLER[enM]} · ${DILIMLER[enS]}</b>${yuzde ? ` (%${yuzde})` : ""}${appleToplam ? ` · Apple Music kayıtları dahil` : ""}</p>
  </details>`;
}
