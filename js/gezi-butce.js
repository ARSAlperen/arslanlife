// Gezi Bütçesi, Rota Kısaltma, Check-in Alarmı, Yurt Dışı Hazırlık & Dönüş Karnesi (Dalga 7)
// İzole modül: seyahat.js ve gezi-gor.js içine ince kancalarla bağlanır.
import { state, saveLocal, todayISO, daysUntil, escapeHtml, formatShortDate } from "./state.js?v=9.76.1";
import { pushSharedToCloud } from "./firebase.js?v=9.76.1";
import { showToast } from "./ui.js?v=9.76.1";
import { metre } from "./yer.js?v=9.76.1";
import { yurume, ilerlet } from "./gezi-plan.js?v=9.76.1";
import { liraya, tlYaz } from "./para.js?v=9.76.1";
import { rehberOku, yerBul } from "./gezi-rehber.js?v=9.76.1";

let cizCb = () => {};
export function geziButceKancasi(cb) { cizCb = cb || (() => {}); }
const ciz = () => cizCb();
const tripBul = (id) => (state.shared.trips || []).find(t => t && !t.deleted && Number(t.id) === Number(id));
const kaydet = (t) => { if (t) t.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(); ciz(); };

// ---- 35/#19: Durakları yürüme mesafesine göre otomatik sıralama (Nearest-Neighbor + 2-opt) ----
function toplamMesafe(list, bul) {
  let top = 0;
  for (let i = 0; i < list.length - 1; i++) {
    const a = bul(list[i]), b = bul(list[i + 1]);
    if (a?.lat && b?.lat) top += metre(a, b);
  }
  return top;
}

export function enKisaRotaSirala(duraklar, bul = (x) => x) {
  const arr = Array.isArray(duraklar) ? [...duraklar] : [];
  const konumlu = arr.filter(d => { const y = bul(d); return y?.lat != null && y?.lng != null; });
  if (konumlu.length < 3) return { sira: arr, oncekiDk: 0, yeniDk: 0, kazancDk: 0 };

  const oncekiM = toplamMesafe(konumlu, bul);
  // Sabit saatli durak yoksa ilk duraktan başla, en yakın komşuyu seç.
  const kalan = konumlu.slice(1);
  const rota = [konumlu[0]];
  while (kalan.length) {
    const son = bul(rota[rota.length - 1]);
    let enI = 0, enM = Infinity;
    for (let i = 0; i < kalan.length; i++) {
      const m = metre(son, bul(kalan[i]));
      if (m < enM) { enM = m; enI = i; }
    }
    rota.push(kalan.splice(enI, 1)[0]);
  }
  // 2-opt iyileştirmesi (geri dönüşleri ve çapraz yolları çözer)
  let iyilesti = true, tur = 0;
  while (iyilesti && tur++ < 25) {
    iyilesti = false;
    for (let i = 1; i < rota.length - 1; i++) {
      for (let j = i + 1; j < rota.length; j++) {
        const aday = [...rota.slice(0, i), ...rota.slice(i, j + 1).reverse(), ...rota.slice(j + 1)];
        if (toplamMesafe(aday, bul) + 1 < toplamMesafe(rota, bul)) {
          rota.splice(0, rota.length, ...aday);
          iyilesti = true;
        }
      }
    }
  }
  // Konumsuz duraklar eski göreceli sıralarının sonunda korunur.
  const konumsuz = arr.filter(d => !konumlu.includes(d));
  const yeniM = toplamMesafe(rota, bul);
  const oncekiDk = Math.round((oncekiM * 1.3) / 75);
  const yeniDk = Math.round((yeniM * 1.3) / 75);
  return { sira: [...rota, ...konumsuz], oncekiDk, yeniDk, kazancDk: Math.max(0, oncekiDk - yeniDk) };
}

export function geziRotaKisalt(tripId, gunNo) {
  const g = rehberOku(tripId);
  const gun = g?.gun?.[gunNo];
  if (!gun?.l || gun.l.length < 3) { showToast("Sıralamak için en az 3 durak gerekli."); return; }
  const bul = yerBul(g);
  const sonuc = enKisaRotaSirala(gun.l, (d) => bul(d.y));
  if (sonuc.kazancDk < 1) {
    showToast("Bu günün rotası zaten en kısa yürüyüş sırasında.", { type: "info" });
    return;
  }
  const basSaat = gun.l[0]?.t || "09:30";
  const yeniden = sonuc.sira.map((d, i) => ({ ...d, t: i === 0 ? basSaat : "", sabit: false }));
  gun.l = ilerlet(yeniden, bul);
  g.guncel = Date.now();
  try { localStorage.setItem(`arslanlife_gezi_${tripId}`, JSON.stringify(g)); } catch {}
  showToast(`🧭 Rota kısaltıldı: ~${sonuc.kazancDk} dk daha az yürüyüş (${sonuc.oncekiDk} → ${sonuc.yeniDk} dk).`, { type: "success" });
  window.kkCiz?.();
  ciz();
}

// ---- 35/#20: Seyahat Canlı Döviz Bütçe Defteri ----
const HARCAMA_KAT = ["Yemek", "Ulaşım", "Müze & Giriş", "Alışveriş", "Konaklama", "Diğer"];

export function geziButceOzet(trip) {
  const liste = Array.isArray(trip?.harcamalar) ? trip.harcamalar : [];
  let toplamTl = 0;
  const dovizler = {};
  liste.forEach(h => {
    const t = Number(h.tutar) || 0;
    const para = h.para || trip.currency || "TRY";
    const canliTl = para === "TRY" ? t : liraya(t, para);
    const tl = canliTl != null ? canliTl : (Number(h.tl) || 0);
    toplamTl += tl;
    dovizler[para] = (dovizler[para] || 0) + t;
  });
  const hedef = Number(trip?.butce) || 0;
  const kalan = hedef ? hedef - toplamTl : 0;
  const oran = hedef ? Math.min(100, Math.round((toplamTl / hedef) * 100)) : 0;
  return { liste, toplamTl: Math.round(toplamTl), hedef, kalan: Math.round(kalan), oran, dovizler };
}

export function geziButceKaydet(tripId) {
  const trip = tripBul(tripId);
  if (!trip) return;
  const val = Number(String(document.getElementById("gbHedefInput")?.value || "").replace(/[^\d.]/g, "")) || 0;
  trip.butce = Math.round(val);
  kaydet(trip);
  showToast(val ? `Gezi bütçesi ${tlYaz(val)} olarak kaydedildi.` : "Bütçe sınırı kaldırıldı.", { type: "success" });
}

export function geziHarcamaEkle(tripId) {
  const trip = tripBul(tripId);
  if (!trip) return;
  const ad = (document.getElementById("gbAdInput")?.value || "").trim();
  const tutar = parseFloat(String(document.getElementById("gbTutarInput")?.value || "").replace(",", "."));
  const para = document.getElementById("gbParaSelect")?.value || trip.currency || "EUR";
  const kat = document.getElementById("gbKatSelect")?.value || "Yemek";
  if (!ad || !Number.isFinite(tutar) || tutar <= 0) {
    showToast("Harcama adı ve tutarını yaz.", { type: "error" });
    return;
  }
  const canliTl = para === "TRY" ? tutar : liraya(tutar, para);
  if (!Array.isArray(trip.harcamalar)) trip.harcamalar = [];
  trip.harcamalar.unshift({
    id: Date.now(),
    ad: ad.slice(0, 60),
    tutar: Math.round(tutar * 100) / 100,
    para,
    tl: canliTl != null ? Math.round(canliTl) : 0,
    kat,
    tarih: todayISO()
  });
  kaydet(trip);
  showToast(`💳 ${ad} (${tutar} ${para}${canliTl != null ? ` ≈ ${tlYaz(canliTl)}` : ""}) eklendi.`, { type: "success" });
}

export function geziHarcamaSil(tripId, harcamaId) {
  const trip = tripBul(tripId);
  if (!trip?.harcamalar) return;
  const idx = trip.harcamalar.findIndex(x => x.id === harcamaId);
  if (idx < 0) return;
  const [silinen] = trip.harcamalar.splice(idx, 1);
  kaydet(trip);
  showToast(`"${silinen.ad}" silindi.`, {
    duration: 4500,
    undoLabel: "Geri Al",
    onUndo: () => {
      const t = tripBul(tripId);
      if (t) { (t.harcamalar ||= []).splice(idx, 0, silinen); kaydet(t); }
    }
  });
}

export function geziButceHtml(trip) {
  const o = geziButceOzet(trip);
  const para = trip.currency || "EUR";
  const paralar = [...new Set([para, "TRY", "EUR", "USD", "GBP"])];
  const dovizMetni = Object.entries(o.dovizler).map(([p, v]) => `${v.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${p}`).join(" + ");
  return `
    <div class="card gb-kart">
      <div class="row" style="margin-bottom:8px;">
        <div style="font-weight:700;">💳 Canlı Döviz Bütçe Defteri</div>
        <span class="badge ${o.hedef && o.kalan < 0 ? "rose" : "green"}">${tlYaz(o.toplamTl)}</span>
      </div>
      <div class="row" style="gap:6px;margin-bottom:10px;">
        <input id="gbHedefInput" type="number" inputmode="numeric" placeholder="Toplam bütçe hedefi (₺)" value="${o.hedef || ""}" style="margin:0;flex:1;" />
        <button class="btn btn-xs btn-cyan" onclick="geziButceKaydet(${trip.id})">Hedefi Kaydet</button>
      </div>
      ${o.hedef ? `
        <div class="gb-bar-iz"><i style="width:${o.oran}%;background:${o.kalan < 0 ? "#f43f5e" : o.oran >= 85 ? "#f59e0b" : "#10b981"};"></i></div>
        <div class="gb-bar-alt">
          <span>${o.kalan >= 0 ? `Kalan: <b>${tlYaz(o.kalan)}</b>` : `Aşım: <b style="color:#fda4af;">${tlYaz(-o.kalan)}</b>`}</span>
          <span>%${o.oran} · ${escapeHtml(dovizMetni || "0 ₺")}</span>
        </div>` : dovizMetni ? `<div class="muted" style="font-size:12px;margin-bottom:8px;">Toplam: ${escapeHtml(dovizMetni)}</div>` : ""}
      <div class="grid-2" style="gap:6px;margin-top:8px;">
        <input id="gbAdInput" placeholder="Harcama (örn. Akşam yemeği)" style="margin:0;" />
        <select id="gbKatSelect" style="margin:0;">${HARCAMA_KAT.map(k => `<option value="${k}">${k}</option>`).join("")}</select>
      </div>
      <div class="row" style="gap:6px;margin-top:6px;">
        <input id="gbTutarInput" type="number" step="any" inputmode="decimal" placeholder="Tutar" style="margin:0;flex:1;" onkeydown="if(event.key==='Enter')geziHarcamaEkle(${trip.id})" />
        <select id="gbParaSelect" style="margin:0;width:88px;">${paralar.map(p => `<option value="${p}" ${p === para ? "selected" : ""}>${p}</option>`).join("")}</select>
        <button class="btn btn-sm btn-green" onclick="geziHarcamaEkle(${trip.id})">Ekle</button>
      </div>
      <div style="margin-top:10px;">
        ${o.liste.length ? o.liste.map(h => {
          const canliTl = h.para === "TRY" ? h.tutar : liraya(h.tutar, h.para);
          const gosterTl = canliTl != null ? Math.round(canliTl) : (h.tl || 0);
          return `<div class="list-item">
            <div style="min-width:0;flex:1;">
              <div style="font-size:13px;font-weight:600;">${escapeHtml(h.ad)}</div>
              <div class="muted" style="font-size:12px;">${escapeHtml(h.kat || "Diğer")} · ${formatShortDate(h.tarih)}</div>
            </div>
            <div style="text-align:right;margin-right:6px;">
              <div style="font-size:13px;font-weight:700;">${h.tutar.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} ${escapeHtml(h.para)}</div>
              ${h.para !== "TRY" && gosterTl ? `<div class="muted" style="font-size:11.5px;">≈ ${tlYaz(gosterTl)}</div>` : ""}
            </div>
            <button class="btn btn-xs btn-ghost" onclick="geziHarcamaSil(${trip.id},${h.id})">✕</button>
          </div>`;
        }).join("") : `<div class="muted">Henüz gezi harcaması girilmedi. Dövizle gir, anlık kurdan ₺ karşılığı bütçeden düşsün.</div>`}
      </div>
    </div>`;
}

// ---- 100/#71: Uçuşa 24 Saat Kala Online Check-in Alarmı ----
const HAVAYOLU_LINK = [
  [/\b(thy|tk\s*\d|turkish)/i, "THY Check-in", "https://www.turkishairlines.com/tr-tr/ucak-bileti/online-check-in/"],
  [/\b(pegasus|pc\s*\d)/i, "Pegasus Check-in", "https://www.flypgs.com/online-check-in"],
  [/\b(ajet|anadolujet|vf\s*\d)/i, "AJet Check-in", "https://www.ajet.com/tr/online-check-in"],
  [/\b(sunexpress|xq\s*\d)/i, "SunExpress Check-in", "https://www.sunexpress.com/tr-tr/check-in/"],
  [/\b(lufthansa|lh\s*\d)/i, "Lufthansa Check-in", "https://www.lufthansa.com/tr/en/online-check-in"],
  [/\b(austrian|os\s*\d)/i, "Austrian Check-in", "https://www.austrian.com/tr/en/online-check-in"],
  [/\b(ryanair|fr\s*\d)/i, "Ryanair Check-in", "https://www.ryanair.com/gb/en/check-in"]
];

function havayoluBul(baslik) {
  const b = String(baslik || "");
  for (const [re, ad, url] of HAVAYOLU_LINK) if (re.test(b)) return { ad, url };
  return { ad: "Online Check-in", url: `https://www.google.com/search?q=${encodeURIComponent(`${b} online check-in`)}` };
}

export function ucusCheckinUyarilari(trip, simdi = Date.now()) {
  const ucuslar = (trip?.bookings || []).filter(b => b && b.kind === "Uçuş" && b.tarih);
  const sonuc = [];
  ucuslar.forEach(u => {
    const saat = /^\d{2}:\d{2}$/.test(u.saat || "") ? u.saat : "12:00";
    const ts = Date.parse(`${u.tarih}T${saat}:00`);
    if (!Number.isFinite(ts)) return;
    const kalanSaat = (ts - simdi) / 3600000;
    if (kalanSaat >= -1 && kalanSaat <= 26) {
      const hy = havayoluBul(u.title);
      sonuc.push({
        id: u.id,
        title: u.title,
        code: u.code || "",
        kalanSaat: Math.max(0, Math.round(kalanSaat)),
        tarih: u.tarih,
        saat: u.saat || "",
        linkAd: hy.ad,
        url: hy.url
      });
    }
  });
  return sonuc;
}

export async function pnrKopyala(kod) {
  if (!kod) return;
  try {
    await navigator.clipboard.writeText(kod);
    showToast(`📋 PNR kopyalandı: ${kod}`, { type: "success" });
  } catch {
    showToast(`PNR: ${kod}`, { type: "info" });
  }
}

export function checkinBannerHtml(trip) {
  const l = ucusCheckinUyarilari(trip);
  if (!l.length) return "";
  return l.map(u => `
    <div class="gb-checkin">
      <div class="gb-checkin-ust">
        <span>🛫 <b>Online Check-in Açık</b> · ${u.kalanSaat <= 1 ? "Kalkışa az kaldı" : `${u.kalanSaat} saat kaldı`}</span>
      </div>
      <div class="gb-checkin-ad">${escapeHtml(u.title)}${u.saat ? ` (${escapeHtml(u.saat)})` : ""}</div>
      <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap;">
        ${u.code ? `<button class="btn btn-xs btn-cyan" onclick="pnrKopyala('${escapeHtml(u.code)}')">📋 PNR: ${escapeHtml(u.code)}</button>` : ""}
        <a class="btn btn-xs btn-green" href="${escapeHtml(u.url)}" target="_blank" rel="noopener">🌐 ${escapeHtml(u.linkAd)}</a>
      </div>
    </div>`).join("");
}

// ---- 100/#72: Yurt Dışı Çıkış Hazırlık Paketi (30 / 7 / 1 gün) ----
const HAZIRLIK_ADIMLARI = [
  { k: "pasaport", faz: 30, ad: "Pasaport geçerliliği (en az 6 ay) kontrolü" },
  { k: "vize", faz: 30, ad: "Vize / Schengen randevu ve evrak onayı" },
  { k: "sigorta", faz: 30, ad: "Seyahat sağlık sigortası poliçesi" },
  { k: "esim", faz: 7, ad: "Yurt dışı eSIM / roaming paketi" },
  { k: "harc", faz: 7, ad: "Yurt dışı çıkış harcı ödemesi (GİB / banka)" },
  { k: "kart", faz: 7, ad: "Banka kartı yurt dışı harcamaya açık mı" },
  { k: "checkin", faz: 1, ad: "Online check-in & biniş kartı Wallet'a eklendi" },
  { k: "adres", faz: 1, ad: "Otel, transfer ve harita çevrimdışı indirildi" },
  { k: "priz", faz: 1, ad: "Priz dönüştürücü, powerbank ve pasaport çantada" }
];

export function yurtDisiMi(trip) {
  if (!trip) return false;
  if (trip.ulkeKod && String(trip.ulkeKod).toUpperCase() !== "TR") return true;
  return Boolean(trip.currency && trip.currency !== "TRY");
}

export function hazirlikListesi(trip) {
  const durum = trip?.hazirlik || {};
  const kalan = daysUntil(trip?.startDate);
  return HAZIRLIK_ADIMLARI.map(x => ({
    ...x,
    tamam: Boolean(durum[x.k]),
    aktif: kalan != null && kalan <= x.faz && kalan >= 0
  }));
}

export function hazirlikToggle(tripId, anahtar) {
  const trip = tripBul(tripId);
  if (!trip) return;
  trip.hazirlik = { ...(trip.hazirlik || {}), [anahtar]: !trip.hazirlik?.[anahtar] };
  kaydet(trip);
}

export function hazirlikHtml(trip) {
  if (!yurtDisiMi(trip) || (trip.endDate && trip.endDate < todayISO())) return "";
  const l = hazirlikListesi(trip);
  const tamam = l.filter(x => x.tamam).length;
  const kalan = daysUntil(trip.startDate);
  const acik = kalan != null && kalan <= 30 && kalan >= 0 && tamam < l.length;
  const fazlar = [[30, "30 gün kala"], [7, "7 gün kala"], [1, "1 gün kala"]];
  return `
    <details class="card gb-hazirlik"${acik ? " open" : ""}>
      <summary><span>🛂 Yurt Dışı Çıkış Hazırlığı</span><small>${tamam}/${l.length} tamam${kalan != null && kalan >= 0 ? ` · ${kalan}g kaldı` : ""}</small></summary>
      <div style="margin-top:8px;">
        ${fazlar.map(([f, baslik]) => `
          <div class="gb-faz-bas">${baslik}</div>
          ${l.filter(x => x.faz === f).map(x => `
            <div class="list-item" onclick="hazirlikToggle(${trip.id},'${x.k}')" style="cursor:pointer;">
              <div style="display:flex;align-items:center;gap:8px;flex:1;">
                <button type="button" class="check-btn check-btn-sm ${x.tamam ? "done" : ""}">✓</button>
                <span class="${x.tamam ? "strike" : ""}" style="font-size:12.5px;">${escapeHtml(x.ad)}</span>
              </div>
              ${x.aktif && !x.tamam ? `<span class="badge amber" style="font-size:10.5px;">Sırası geldi</span>` : ""}
            </div>`).join("")}
        `).join("")}
      </div>
    </details>`;
}

// ---- 100/#80: Gezi Dönüşü Otomatik Harcama ve Adım Özet Karnesi ----
export function geziKarnesi(trip) {
  if (!trip?.endDate || trip.endDate >= todayISO()) return null;
  const gun = Math.max(1, Math.round((Date.parse(`${trip.endDate}T12:00:00Z`) - Date.parse(`${trip.startDate || trip.endDate}T12:00:00Z`)) / 86400000) + 1);
  const b = geziButceOzet(trip);
  const itin = trip.itinerary || [];
  const bitenDurak = itin.filter(x => x.done).length;
  const adim = Number(trip.adim) || 0;
  const watchAdim = Number(state.spor?.watch?.adim) || 0;
  return { gun, toplamTl: b.toplamTl, gunlukTl: Math.round(b.toplamTl / gun), harcamaSayisi: b.liste.length, durak: itin.length, bitenDurak, adim, watchAdim };
}

export function geziAdimKaydet(tripId, deger) {
  const trip = tripBul(tripId);
  if (!trip) return;
  const ham = deger != null ? deger : prompt(`${trip.title} toplam adım sayısı (Apple Watch):`, String(trip.adim || state.spor?.watch?.adim || ""));
  if (ham === null) return;
  const n = Number(String(ham).replace(/\D/g, "")) || 0;
  if (!n) return;
  trip.adim = n;
  kaydet(trip);
  showToast(`👟 ${n.toLocaleString("tr-TR")} adım gezi karnesine işlendi.`, { type: "success" });
}

export function geziKarneHtml(trip) {
  const k = geziKarnesi(trip);
  if (!k) return "";
  return `
    <div class="card gb-karne">
      <div class="row" style="margin-bottom:8px;">
        <div style="font-weight:700;">🏁 Gezi Dönüş Karnesi</div>
        <span class="badge green">${k.gun} gün tamamlandı</span>
      </div>
      <div class="grid-3" style="gap:6px;">
        <div class="macro-box"><div class="macro-lbl">Toplam Harcama</div><div class="macro-val" style="font-size:14px;">${k.toplamTl ? tlYaz(k.toplamTl) : "—"}</div><div class="muted" style="font-size:11px;">${k.toplamTl ? `Günlük ${tlYaz(k.gunlukTl)}` : "Kayıt yok"}</div></div>
        <div class="macro-box"><div class="macro-lbl">Yürüyüş Adımı</div><div class="macro-val" style="font-size:14px;">${k.adim ? k.adim.toLocaleString("tr-TR") : "—"}</div><div class="muted" style="font-size:11px;">${k.adim ? `~${Math.round(k.adim * 0.00075)} km` : "Watch'tan ekle"}</div></div>
        <div class="macro-box"><div class="macro-lbl">Durak / Harcama</div><div class="macro-val" style="font-size:14px;">${k.durak ? `${k.bitenDurak}/${k.durak}` : `${k.harcamaSayisi}`}</div><div class="muted" style="font-size:11px;">${k.durak ? "durak gezildi" : "harcama kaydı"}</div></div>
      </div>
      <div class="row" style="gap:6px;margin-top:8px;">
        <button class="btn btn-xs btn-cyan" onclick="geziAdimKaydet(${trip.id})">👟 ${k.adim ? "Adımı Güncelle" : "Adım Sayısı Ekle"}</button>
        ${!k.adim && k.watchAdim ? `<button class="btn btn-xs btn-ghost" onclick="geziAdimKaydet(${trip.id},${k.watchAdim * k.gun})">⌚ Watch tahmini (${(k.watchAdim * k.gun).toLocaleString("tr-TR")})</button>` : ""}
      </div>
    </div>`;
}
