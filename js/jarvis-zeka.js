// Dalga 5 (v9.59.0) — JARVIS & Karar Akıllı Katmanı
// /sabah /spor /kapanis makroları, sohbet arama & sabitleme, ekran görüntüsünden .ics,
// ağırlıklı karar matrisi, resmî belge yenileme takvimi, "X ay sonra hatırlat" hafıza kapsülü.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName } from "./state.js?v=9.75.0";
import { pushPersonalToCloud } from "./firebase.js?v=9.75.0";
import { showToast } from "./ui.js?v=9.75.0";

const kanca = {
  jarvisCiz: () => {},
  araclarCiz: () => {},
  ayarlarCiz: () => {},
  mesajEkle: () => {}
};
export function jzKancaKur(opts = {}) {
  if (typeof opts.jarvisCiz === "function") kanca.jarvisCiz = opts.jarvisCiz;
  if (typeof opts.araclarCiz === "function") kanca.araclarCiz = opts.araclarCiz;
  if (typeof opts.ayarlarCiz === "function") kanca.ayarlarCiz = opts.ayarlarCiz;
  if (typeof opts.mesajEkle === "function") kanca.mesajEkle = opts.mesajEkle;
}

const jState = () => {
  state.jarvis ||= {};
  state.jarvis.messages ||= [];
  state.jarvis.pinned ||= [];
  state.jarvis.kapsuller ||= [];
  return state.jarvis;
};
const kaydet = () => { saveLocal(); pushPersonalToCloud(); };

// ===================== 1. /sabah, /spor, /kapanis HIZLI MAKROLARI =====================
const MAKROLAR = [
  { cmd: "/sabah", ad: "☀️ /sabah", alt: "Günün brifingi, takvim, belge ve kapsüller" },
  { cmd: "/spor", ad: "🏋️ /spor", alt: "Antrenman, son ağırlıklar ve protein hedefi" },
  { cmd: "/kapanis", ad: "🌙 /kapanis", alt: "Gün sonu özeti, kalanlar ve yarın" }
];

export function jzMakroBarHtml(yer = "jarvis") {
  return `<div id="jzMakroBar-${yer}" class="jz-makro-bar hidden"></div>`;
}

export function jzMakroGuncelle(yer = "jarvis", val = "") {
  const bar = document.getElementById(`jzMakroBar-${yer}`);
  if (!bar) return;
  const v = String(val || "").trim().toLowerCase();
  if (!v.startsWith("/")) {
    bar.classList.add("hidden");
    bar.innerHTML = "";
    return;
  }
  const uyan = MAKROLAR.filter(m => m.cmd.startsWith(v));
  if (!uyan.length) {
    bar.classList.add("hidden");
    bar.innerHTML = "";
    return;
  }
  bar.classList.remove("hidden");
  bar.innerHTML = uyan.map(m =>
    `<button type="button" class="jz-makro-btn" onclick="jzMakroSec('${yer}','${m.cmd}')"><b>${m.ad}</b><span>${m.alt}</span></button>`
  ).join("");
}

export function jzMakroSec(yer = "jarvis", cmd = "/sabah") {
  const ids = { jarvis: "jarvisInput", pencere: "jarvisPencereInput", ev: "aiCommandInput" };
  const inp = document.getElementById(ids[yer]);
  if (inp) inp.value = "";
  jzMakroGuncelle(yer, "");
  jzKomutYakala(cmd, yer);
}

function tarihKisaTR(iso) {
  if (!iso) return "";
  const aylar = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
  const [y, m, d] = String(iso).split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${aylar[m - 1] || m} ${y}`;
}

function bugunOgunOzet() {
  const bugun = todayISO();
  const l = (state.beslenme?.logs || []).filter(x => x && !x.deleted && x.date === bugun);
  const kcal = l.reduce((t, x) => t + (Number(x.kcal) || 0), 0);
  const pro = l.reduce((t, x) => t + (Number(x.protein) || 0), 0);
  const su = Number((state.beslenme?.waterLogs || {})[bugun] || 0);
  return { sayi: l.length, kcal: Math.round(kcal), pro: Math.round(pro), su };
}

function makroUret(cmd) {
  const bugun = todayISO();
  const ad = profileDisplayName();
  const etkinlikler = (state.shared?.events || [])
    .filter(e => e && !e.deleted && e.date === bugun)
    .sort((a, b) => String(a.time || "").localeCompare(String(b.time || "")));
  const gorevler = (state.shared?.todos || [])
    .filter(t => t && !t.deleted && !t.done);
  const bugunGorev = gorevler.filter(t => !t.dueDate || t.dueDate <= bugun);
  const bes = bugunOgunOzet();
  const kapsulAcik = jzAcikKapsuller();
  const belgeUyari = jzBelgeUyarilari();

  if (cmd === "/sabah") {
    const satirlar = [`☀️ Günaydın ${ad} — Sabah Brifingi (${tarihKisaTR(bugun)})`];
    satirlar.push(etkinlikler.length
      ? `📅 Takvim (${etkinlikler.length}): ${etkinlikler.slice(0, 4).map(e => `${e.time || "Gün boyu"} ${e.title}`).join(" • ")}`
      : "📅 Bugün takvimde kayıtlı etkinlik yok.");
    satirlar.push(bugunGorev.length
      ? `✅ Öncelikli işler (${bugunGorev.length}): ${bugunGorev.slice(0, 4).map(t => t.text || t.title).join(" • ")}`
      : "✅ Bekleyen acil görev görünmüyor.");
    if (kapsulAcik.length) {
      satirlar.push(`⏳ Açılan hafıza kapsülü: ${kapsulAcik.map(k => k.metin).join(" • ")}`);
    }
    if (belgeUyari.length) {
      satirlar.push(`🪪 Resmî belge uyarısı: ${belgeUyari.map(b => `${b.ad} (${b.gun <= 0 ? "süresi doldu" : `${b.gun} gün`})`).join(" • ")}`);
    }
    satirlar.push(`💧 Su: ${bes.su} ml • İlk adım olarak bir bardak su ve en önemli tek işi seç.`);
    return satirlar.join("\n");
  }

  if (cmd === "/spor") {
    const logs = (state.spor?.workoutLogs || []).filter(x => x && !x.deleted);
    const son = logs[logs.length - 1];
    const bugunAnt = logs.filter(x => x.date === bugun);
    const tarti = (state.spor?.bodyLogs || []).filter(x => x?.date && Number(x.kg) > 0).at(-1);
    const satirlar = [`🏋️ Spor Brifingi (${tarihKisaTR(bugun)})`];
    if (bugunAnt.length) {
      satirlar.push(`✅ Bugün antrenman kaydın var: ${bugunAnt.map(x => x.name || x.type || "Antrenman").join(", ")}.`);
    } else if (son) {
      satirlar.push(`📌 Son antrenman: ${tarihKisaTR(son.date)} — ${son.name || son.type || "Antrenman"}.`);
    } else {
      satirlar.push("📌 Henüz kayıtlı antrenman yok; bugün kısa bir başlangıç yapabilirsin.");
    }
    if (tarti) satirlar.push(`⚖️ Son tartı: ${tarti.kg} kg (${tarihKisaTR(tarti.date)})`);
    satirlar.push(`🥩 Bugün beslenme: ${bes.kcal} kcal • ${bes.pro} g protein • ${bes.su} ml su.`);
    return satirlar.join("\n");
  }

  // /kapanis
  const tamamlanan = (state.shared?.todos || []).filter(t => t && !t.deleted && t.done && String(t.completedAt || t.updatedAt || "").includes(bugun));
  const yarinDt = new Date();
  yarinDt.setDate(yarinDt.getDate() + 1);
  const yarinIso = `${yarinDt.getFullYear()}-${String(yarinDt.getMonth() + 1).padStart(2, "0")}-${String(yarinDt.getDate()).padStart(2, "0")}`;
  const yarinEtk = (state.shared?.events || []).filter(e => e && !e.deleted && e.date === yarinIso);
  const satirlar = [`🌙 Gün Sonu Kapanışı (${tarihKisaTR(bugun)})`];
  satirlar.push(`🍽️ Günlük özet: ${bes.sayi} öğün • ${bes.kcal} kcal • ${bes.pro} g protein • ${bes.su} ml su.`);
  satirlar.push(`📋 Görev durumu: ${tamamlanan.length} tamamlandı, ${bugunGorev.length} açık iş bekliyor.`);
  satirlar.push(yarinEtk.length
    ? `🌅 Yarın (${tarihKisaTR(yarinIso)}): ${yarinEtk.slice(0, 3).map(e => `${e.time || "Gün boyu"} ${e.title}`).join(" • ")}`
    : `🌅 Yarın (${tarihKisaTR(yarinIso)}) takvim sakin görünüyor.`);
  return satirlar.join("\n");
}

// ===================== 2. HAFIZA KAPSÜLÜ ("3 AY SONRA HATIRLAT") =====================
function kapsulParse(metin) {
  const s = String(metin || "").trim();
  const re = /(\d{1,2})\s*(gün|gun|hafta|ay|yıl|yil)\s+sonra\s+hat[ıi]rlat/i;
  const m = s.match(re);
  if (!m) return null;
  const sayi = Math.max(1, Number(m[1]) || 1);
  const birim = m[2].toLowerCase().replace("ü", "u").replace("ı", "i");
  const d = new Date();
  if (birim === "gun") d.setDate(d.getDate() + sayi);
  else if (birim === "hafta") d.setDate(d.getDate() + sayi * 7);
  else if (birim === "ay") d.setMonth(d.getMonth() + sayi);
  else if (birim === "yil") d.setFullYear(d.getFullYear() + sayi);
  const tarih = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const icerik = s.replace(re, "").replace(/^[\s:,-]+|[\s:,-]+$/g, "").trim() || "Hatırlatma kapsülü";
  return { sayi, birim, tarih, icerik };
}

export function jzAcikKapsuller() {
  const bugun = todayISO();
  return (jState().kapsuller || []).filter(k => k && !k.goruldu && k.tarih <= bugun);
}

export function jzKapsulTamam(id) {
  const k = (jState().kapsuller || []).find(x => x.id === id);
  if (!k) return;
  k.goruldu = true;
  kaydet();
  kanca.jarvisCiz();
  showToast("⏳ Kapsül tamamlandı.", { type: "success" });
}

export function jzKapsulErtele(id) {
  const k = (jState().kapsuller || []).find(x => x.id === id);
  if (!k) return;
  const d = new Date();
  d.setDate(d.getDate() + 7);
  k.tarih = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  kaydet();
  kanca.jarvisCiz();
  showToast(`⏳ 1 hafta ertelendi (${tarihKisaTR(k.tarih)}).`);
}

// JARVIS gönderim kancası: /sabah /spor /kapanis veya "X ay sonra hatırlat" yakalanırsa API harcamadan çözer.
export function jzKomutYakala(metin, yer = "jarvis") {
  const s = String(metin || "").trim();
  if (!s) return false;
  const lower = s.toLowerCase();
  if (lower === "/sabah" || lower === "/spor" || lower === "/kapanis") {
    const now = Date.now();
    kanca.mesajEkle({ role: "user", ts: now, text: s });
    kanca.mesajEkle({ role: "assistant", ts: now + 1, text: makroUret(lower) });
    jzMakroGuncelle(yer, "");
    kanca.jarvisCiz();
    return true;
  }
  const kap = kapsulParse(s);
  if (kap) {
    const now = Date.now();
    const id = `kap_${now}`;
    jState().kapsuller.unshift({ id, metin: kap.icerik, tarih: kap.tarih, olusturuldu: todayISO(), goruldu: false });
    kaydet();
    kanca.mesajEkle({ role: "user", ts: now, text: s });
    kanca.mesajEkle({ role: "assistant", ts: now + 1, text: `⏳ Hafıza kapsülü mühürlendi: ${tarihKisaTR(kap.tarih)} tarihinde sana hatırlatacağım — “${kap.icerik}”.` });
    kanca.jarvisCiz();
    showToast(`⏳ Kapsül kaydedildi (${tarihKisaTR(kap.tarih)})`, { type: "success" });
    return true;
  }
  return false;
}

// ===================== 3. SOHBET ARAMA & MESAJ SABİTLEME =====================
let aramaAcik = false;
let aramaSorgu = "";

export const jzAramaAcikMi = () => aramaAcik;
export function jzAramaToggle() {
  aramaAcik = !aramaAcik;
  if (!aramaAcik) aramaSorgu = "";
  kanca.jarvisCiz();
  if (aramaAcik) setTimeout(() => document.getElementById("jzAramaInput")?.focus(), 40);
}
export function jzAramaYaz(val) {
  aramaSorgu = String(val || "").trim();
  kanca.jarvisCiz();
  const el = document.getElementById("jzAramaInput");
  if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
}
export function jzAramaHtml() {
  if (!aramaAcik) return "";
  return `<div class="jz-arama-satir"><input id="jzAramaInput" type="search" value="${escapeHtml(aramaSorgu)}" placeholder="Sohbette ara…" oninput="jzAramaYaz(this.value)" /><button type="button" class="btn btn-xs btn-ghost" onclick="jzAramaToggle()">✕</button></div>`;
}
export function jzMesajFiltrele(mesajlar) {
  if (!aramaAcik || !aramaSorgu) return mesajlar;
  const q = aramaSorgu.toLocaleLowerCase("tr");
  return mesajlar.filter(m => String(m?.text || "").toLocaleLowerCase("tr").includes(q));
}

export function jzSabitToggle(ts) {
  const j = jState();
  const idx = j.pinned.findIndex(p => p.ts === ts);
  if (idx >= 0) {
    j.pinned.splice(idx, 1);
    kaydet();
    kanca.jarvisCiz();
    showToast("📌 Sabitleme kaldırıldı.");
    return;
  }
  const m = j.messages.find(x => x.ts === ts);
  if (!m) return;
  j.pinned.unshift({ ts: m.ts, ozet: String(m.text || "").trim().slice(0, 140) });
  if (j.pinned.length > 15) j.pinned.length = 15;
  kaydet();
  kanca.jarvisCiz();
  showToast("📌 Mesaj sabitlendi.", { type: "success" });
}

export function jzSabitSeritHtml() {
  const p = jState().pinned || [];
  if (!p.length) return "";
  return `<details class="jz-sabit-serit"><summary>📌 Sabitlenenler (${p.length}) <span class="muted" style="font-weight:400;margin-left:4px;">${escapeHtml(p[0].ozet.slice(0, 48))}${p[0].ozet.length > 48 ? "…" : ""}</span></summary><div class="jz-sabit-liste">${p.map(x => `<div class="jz-sabit-item"><span>${escapeHtml(x.ozet)}</span><button type="button" class="btn btn-xs btn-ghost" onclick="jzSabitToggle(${x.ts})" title="Kaldır">✕</button></div>`).join("")}</div></details>`;
}

// ===================== 4. EKRAN GÖRÜNTÜSÜNDEN .ICS TAKVİM ÇIKARMA =====================
const AYLAR_TR = { ocak: 1, subat: 2, "şubat": 2, mart: 3, nisan: 4, mayis: 5, "mayıs": 5, haziran: 6, temmuz: 7, agustos: 8, "ağustos": 8, eylul: 9, "eylül": 9, ekim: 10, kasim: 11, "kasım": 11, aralik: 12, "aralık": 12 };

function icsVeriCikar(m) {
  const metin = [String(m?.text || ""), ...(m?.isler || []).map(i => String(i?.metin || ""))].join("\n");
  if (!metin.trim()) return null;
  let tarih = "";
  const iso = metin.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) tarih = `${iso[1]}-${iso[2]}-${iso[3]}`;
  if (!tarih) {
    const dmy = metin.match(/\b(\d{1,2})[./](\d{1,2})[./](20\d{2})\b/);
    if (dmy) tarih = `${dmy[3]}-${String(dmy[2]).padStart(2, "0")}-${String(dmy[1]).padStart(2, "0")}`;
  }
  if (!tarih) {
    const tr = metin.match(/\b(\d{1,2})\s+(ocak|şubat|subat|mart|nisan|mayıs|mayis|haziran|temmuz|ağustos|agustos|eylül|eylul|ekim|kasım|kasim|aralık|aralik)(?:\s+(20\d{2}))?/i);
    if (tr) {
      const ay = AYLAR_TR[tr[2].toLocaleLowerCase("tr")] || 1;
      const yil = tr[3] ? Number(tr[3]) : new Date().getFullYear();
      tarih = `${yil}-${String(ay).padStart(2, "0")}-${String(tr[1]).padStart(2, "0")}`;
    }
  }
  const saatM = metin.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  const saat = saatM ? `${String(saatM[1]).padStart(2, "0")}:${saatM[2]}` : "10:00";
  const ilkSatir = String(m?.text || "").split("\n")[0].replace(/^[^\p{L}\p{N}]+/u, "").trim();
  const baslik = (ilkSatir || "ArslanLife Etkinlik").slice(0, 72);
  return { tarih: tarih || todayISO(), tarihBulundu: Boolean(tarih), saat, baslik, aciklama: String(m?.text || "").slice(0, 500) };
}

export function jzIcsUygunMu(m) {
  if (!m || m.role !== "assistant") return false;
  if (m.fromImage) {
    const v = icsVeriCikar(m);
    if (v && (v.tarihBulundu || /\b([01]?\d|2[0-3]):([0-5]\d)\b|randevu|bilet|uçuş|konser|toplantı|etkinlik|rezervasyon/i.test(m.text || ""))) return true;
  }
  return false;
}

export function jzIcsIndir(ts) {
  const m = jState().messages.find(x => x.ts === ts);
  if (!m) return;
  const v = icsVeriCikar(m);
  if (!v) { showToast("Takvim bilgisi okunamadı.", { type: "error" }); return; }
  const [y, mo, d] = v.tarih.split("-");
  const [hh, mm] = v.saat.split(":");
  const start = `${y}${mo}${d}T${hh}${mm}00`;
  const endH = String((Number(hh) + 1) % 24).padStart(2, "0");
  const end = `${y}${mo}${d}T${endH}${mm}00`;
  const temiz = (s) => String(s || "").replace(/\r?\n/g, "\\n").replace(/[,;]/g, " ");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ArslanLife//JARVIS//TR",
    "BEGIN:VEVENT",
    `UID:arslanlife-${ts}@arslanlife.app`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${temiz(v.baslik)}`,
    `DESCRIPTION:${temiz(v.aciklama)}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `arslanlife-${v.tarih}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  showToast(`📅 Takvim dosyası (.ics) indirildi (${tarihKisaTR(v.tarih)} ${v.saat}).`, { type: "success" });
}

export function jzMesajAltHtml(m) {
  if (!m || m.role !== "assistant" || !m.ts) return "";
  const sabit = (jState().pinned || []).some(p => p.ts === m.ts);
  const icsBtn = jzIcsUygunMu(m)
    ? `<button type="button" class="jz-mini-btn jz-ics-btn" onclick="jzIcsIndir(${m.ts})">📅 Takvime (.ics) İndir</button>`
    : "";
  return `<div class="jz-msj-alt">${icsBtn}<button type="button" class="jz-mini-btn ${sabit ? "aktif" : ""}" onclick="jzSabitToggle(${m.ts})" title="${sabit ? "Sabitlemeyi kaldır" : "Sabitle"}">📌${sabit ? " Sabit" : ""}</button></div>`;
}

// ===================== 5. RESMÎ BELGELER (PASAPORT / EHLİYET / KİMLİK) =====================
const BELGELER = [
  { key: "pasaport", ad: "🛂 Pasaport" },
  { key: "ehliyet", ad: "🚗 Ehliyet" },
  { key: "kimlik", ad: "🪪 T.C. Kimlik" }
];

function belgeMap() {
  state.config ||= {};
  state.config.belgeler ||= {};
  return state.config.belgeler;
}

export function jzBelgeUyarilari() {
  const b = belgeMap();
  const simdi = new Date();
  simdi.setHours(12, 0, 0, 0);
  const l = [];
  for (const x of BELGELER) {
    const iso = b[x.key];
    if (!iso) continue;
    const gun = Math.round((new Date(`${iso}T12:00:00`) - simdi) / 86400000);
    if (gun <= 180) {
      const seviye = gun <= 30 ? "kritik" : gun <= 90 ? "yakin" : "bilgi";
      l.push({ key: x.key, ad: x.ad, tarih: iso, gun, seviye });
    }
  }
  return l.sort((a, b2) => a.gun - b2.gun);
}

export function jzBelgeKaydet(key, tarih) {
  const b = belgeMap();
  if (tarih) b[key] = tarih;
  else delete b[key];
  kaydet();
  jzBelgeCiz();
  showToast(tarih ? "🪪 Belge bitiş tarihi kaydedildi." : "🪪 Tarih temizlendi.", { type: "success" });
}

export function jzBelgeCiz() {
  const el = document.getElementById("jzBelgeKutu");
  if (!el) return;
  const b = belgeMap();
  const uyarilar = jzBelgeUyarilari();
  const kayitliSayi = BELGELER.filter(x => Boolean(b[x.key])).length;
  const ozet = uyarilar.length
    ? `⚠️ ${uyarilar[0].ad}: ${uyarilar[0].gun <= 0 ? "süresi doldu" : `${uyarilar[0].gun} gün kaldı`}`
    : kayitliSayi ? `${kayitliSayi}/3 belge takipte • hepsi güvende` : "Pasaport, Ehliyet, Kimlik (6/3/1 ay kala uyarır)";
  el.innerHTML = `<details class="section-box jz-belge-det">
    <summary><span>🪪 Resmî Belgeler</span><small class="muted">${escapeHtml(ozet)}</small></summary>
    <div class="jz-belge-ici">
      ${BELGELER.map(x => {
        const val = b[x.key] || "";
        const u = uyarilar.find(y => y.key === x.key);
        return `<div class="jz-belge-satir">
          <label for="jzBelge-${x.key}"><b>${x.ad}</b>${u ? `<small class="jz-belge-${u.seviye}">${u.gun <= 0 ? "Süresi doldu" : `${u.gun} gün`}</small>` : ""}</label>
          <input id="jzBelge-${x.key}" type="date" value="${escapeHtml(val)}" onchange="jzBelgeKaydet('${x.key}', this.value)" />
        </div>`;
      }).join("")}
      <div class="muted" style="font-size:11.5px;margin-top:4px;">Bitiş tarihine 6, 3 ve 1 ay kala JARVIS otomatik hatırlatır; uzakken sessiz kalır.</div>
    </div>
  </details>`;
}

export function jzBelgeUyariKapat() {
  state.config ||= {};
  state.config.belgeUyariKapaliGun = todayISO();
  kaydet();
  kanca.jarvisCiz();
}

export function jzUstUyariHtml() {
  const parcalar = [];
  const kapsuller = jzAcikKapsuller();
  for (const k of kapsuller.slice(0, 2)) {
    parcalar.push(`<div class="jz-ust-uyari"><span>⏳ <b>Kapsül açıldı:</b> ${escapeHtml(k.metin)}</span><div><button type="button" class="btn btn-xs btn-cyan" onclick="jzKapsulTamam('${k.id}')">Tamam</button><button type="button" class="btn btn-xs btn-ghost" onclick="jzKapsulErtele('${k.id}')">+1 hafta</button></div></div>`);
  }
  const belgeUyari = jzBelgeUyarilari();
  if (belgeUyari.length && state.config?.belgeUyariKapaliGun !== todayISO()) {
    const u = belgeUyari[0];
    parcalar.push(`<div class="jz-ust-uyari jz-ust-belge"><span>🪪 <b>${escapeHtml(u.ad)}:</b> ${u.gun <= 0 ? "Süresi doldu!" : `yenilemeye ${u.gun} gün kaldı (${tarihKisaTR(u.tarih)})`}</span><button type="button" class="btn btn-xs btn-ghost" onclick="jzBelgeUyariKapat()">✕</button></div>`);
  }
  return parcalar.join("");
}

// ===================== 6. AĞIRLIKLI KARAR MATRİSİ (KARAR EKRANI İÇİNDE) =====================
function matrisState() {
  const j = jState();
  if (!j.matris || !Array.isArray(j.matris.kriterler) || !Array.isArray(j.matris.secenekler)) {
    j.matris = {
      kriterler: [
        { id: "k1", ad: "Fiyat / Bütçe", agirlik: 4 },
        { id: "k2", ad: "Kalite / Konfor", agirlik: 5 },
        { id: "k3", ad: "Konum / Kolaylık", agirlik: 3 }
      ],
      secenekler: [
        { id: "s1", ad: "Seçenek A", puan: { k1: 4, k2: 3, k3: 4 } },
        { id: "s2", ad: "Seçenek B", puan: { k1: 3, k2: 5, k3: 3 } }
      ]
    };
  }
  return j.matris;
}

export function jzMatrisKriterEkle() {
  const inp = document.getElementById("jzMatrisKriterInp");
  const ad = String(inp?.value || "").trim().slice(0, 40);
  if (!ad) return;
  const m = matrisState();
  m.kriterler.push({ id: `k_${Date.now()}`, ad, agirlik: 3 });
  kaydet();
  kanca.araclarCiz();
}
export function jzMatrisKriterSil(id) {
  const m = matrisState();
  if (m.kriterler.length <= 1) { showToast("En az 1 kriter kalmalı."); return; }
  m.kriterler = m.kriterler.filter(k => k.id !== id);
  kaydet();
  kanca.araclarCiz();
}
export function jzMatrisKriterAgirlik(id, val) {
  const k = matrisState().kriterler.find(x => x.id === id);
  if (!k) return;
  k.agirlik = Math.max(1, Math.min(5, Number(val) || 3));
  kaydet();
  kanca.araclarCiz();
}
export function jzMatrisSecenekEkle() {
  const inp = document.getElementById("jzMatrisSecenekInp");
  const ad = String(inp?.value || "").trim().slice(0, 40);
  if (!ad) return;
  const m = matrisState();
  m.secenekler.push({ id: `s_${Date.now()}`, ad, puan: {} });
  kaydet();
  kanca.araclarCiz();
}
export function jzMatrisSecenekSil(id) {
  const m = matrisState();
  if (m.secenekler.length <= 1) { showToast("En az 1 seçenek kalmalı."); return; }
  m.secenekler = m.secenekler.filter(s => s.id !== id);
  kaydet();
  kanca.araclarCiz();
}
export function jzMatrisPuanVer(sid, kid, val) {
  const s = matrisState().secenekler.find(x => x.id === sid);
  if (!s) return;
  s.puan ||= {};
  s.puan[kid] = Math.max(1, Math.min(5, Number(val) || 3));
  kaydet();
  kanca.araclarCiz();
}
export function jzMatrisSifirla() {
  jState().matris = null;
  matrisState();
  kaydet();
  kanca.araclarCiz();
}

export function jzMatrisHtml() {
  const m = matrisState();
  const maxPuan = m.kriterler.reduce((t, k) => t + (Number(k.agirlik) || 1) * 5, 0) || 1;
  const sirali = m.secenekler.map(s => {
    const toplam = m.kriterler.reduce((t, k) => t + (Number(k.agirlik) || 1) * (Number(s.puan?.[k.id]) || 3), 0);
    return { ...s, toplam, yuzde: Math.round((toplam / maxPuan) * 100) };
  }).sort((a, b) => b.toplam - a.toplam);
  const kazanan = sirali[0];

  return `<div class="jz-matris">
    ${kazanan ? `<div class="jz-matris-kazanan">
      <small>⚖️ Ağırlıklı Kazanan</small>
      <b>🏆 ${escapeHtml(kazanan.ad)} <em>(${kazanan.yuzde}%)</em></b>
      <div class="jz-matris-sira">${sirali.map((x, i) => `<span>${i + 1}. ${escapeHtml(x.ad)}: ${x.toplam}/${maxPuan}</span>`).join(" • ")}</div>
    </div>` : ""}

    <div class="jz-matris-bolum">
      <div class="row" style="margin-bottom:6px;"><b>Kriterler & Ağırlık (1–5)</b><button type="button" class="btn btn-xs btn-ghost" onclick="jzMatrisSifirla()">Sıfırla</button></div>
      ${m.kriterler.map(k => `<div class="jz-matris-satir">
        <span class="jz-matris-ad">${escapeHtml(k.ad)}</span>
        <div class="jz-puan-row">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="jz-puan-btn ${k.agirlik === n ? "sec" : ""}" onclick="jzMatrisKriterAgirlik('${k.id}',${n})">${n}</button>`).join("")}</div>
        <button type="button" class="btn btn-xs btn-ghost" onclick="jzMatrisKriterSil('${k.id}')">✕</button>
      </div>`).join("")}
      <div class="row" style="gap:6px;margin-top:6px;"><input id="jzMatrisKriterInp" placeholder="Yeni kriter (örn: Garanti)" style="margin:0;flex:1;font-size:13px;" onkeydown="if(event.key==='Enter')jzMatrisKriterEkle()" /><button type="button" class="btn btn-xs btn-cyan" onclick="jzMatrisKriterEkle()">+ Kriter</button></div>
    </div>

    <div class="jz-matris-bolum">
      <b style="display:block;margin-bottom:6px;">Seçenek Puanlama (1–5)</b>
      ${m.secenekler.map(s => `<div class="jz-secenek-kart">
        <div class="row" style="margin-bottom:6px;"><b>${escapeHtml(s.ad)}</b><button type="button" class="btn btn-xs btn-ghost" onclick="jzMatrisSecenekSil('${s.id}')">✕</button></div>
        ${m.kriterler.map(k => {
          const p = Number(s.puan?.[k.id]) || 3;
          return `<div class="jz-matris-satir"><span class="muted">${escapeHtml(k.ad)} (×${k.agirlik})</span><div class="jz-puan-row">${[1, 2, 3, 4, 5].map(n => `<button type="button" class="jz-puan-btn ${p === n ? "sec" : ""}" onclick="jzMatrisPuanVer('${s.id}','${k.id}',${n})">${n}</button>`).join("")}</div></div>`;
        }).join("")}
      </div>`).join("")}
      <div class="row" style="gap:6px;margin-top:6px;"><input id="jzMatrisSecenekInp" placeholder="Yeni seçenek (örn: Model X)" style="margin:0;flex:1;font-size:13px;" onkeydown="if(event.key==='Enter')jzMatrisSecenekEkle()" /><button type="button" class="btn btn-xs btn-purple" onclick="jzMatrisSecenekEkle()">+ Seçenek</button></div>
    </div>
  </div>`;
}
