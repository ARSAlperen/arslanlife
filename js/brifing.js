// JARVIS brifing metni. Bu dosya hiçbir şey import etmez: telefon ve GitHub Actions
// (scripts/jarvis_briefing.py, Node ile) aynı metni bu işlevlerle kurar.
export const BRIFING_SAAT = { sabah: "07:30", aksam: "21:00" };

const iki = (n) => String(n).padStart(2, "0");
export function gunEkle(iso, n) {
  const [y, a, g] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(y, a - 1, g + n, 12));
  return `${d.getUTCFullYear()}-${iki(d.getUTCMonth() + 1)}-${iki(d.getUTCDate())}`;
}
const gunFarki = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const kisalt = (s, n) => { const t = String(s || "").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

export function rutinGunuMu(r, iso) {
  if (!r || r.deleted || r.active === false) return false;
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return false;
  if (r.freq === "daily") return true;
  if (r.freq === "weekly") return d.getUTCDay() === Number(r.weekday ?? 1);
  // 29, 30 ve 31'i olmayan ayda rutin ayın son gününe düşer.
  if (r.freq === "monthly") return d.getUTCDate() === Math.min(Number(r.dayOfMonth ?? 1), new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate());
  return false;
}

const benim = (x, ad) => !x.assignee || x.assignee === "İkimiz" || x.assignee === ad;

// Bir günün açık işleri; "gecmis" açıksa önceki günlerden kalanlar da girer.
export function acikGorevler(shared, iso, ad, gecmis = false) {
  const harita = shared?.gorev || {}, bugun = harita[iso] || [];
  const l = bugun.filter(x => x && !x.deleted && !x.done && benim(x, ad)).map(x => x.text);
  (shared?.routines || []).filter(r => rutinGunuMu(r, iso) && benim(r, ad) && !bugun.some(t => t && !t.deleted && t.routineId === r.id)).forEach(r => l.push(r.text));
  if (gecmis) Object.keys(harita).filter(g => g < iso && g >= gunEkle(iso, -14)).sort().forEach(g => (harita[g] || []).forEach(x => { if (x && !x.deleted && !x.done && benim(x, ad)) l.push(x.text); }));
  return l.filter(Boolean);
}

export function gununEtkinlikleri(shared, iso) {
  const l = (shared?.events || []).filter(e => e && !e.deleted && e.date === iso).map(e => ({ id: e.id, saat: e.time || "", ad: `${e.title}${e.kime && e.kime !== "İkimiz" ? ` (${e.kime})` : ""}`, kime: e.plan ? e.kime || "" : "", yer: e.venue || "", hazirlik: e.randevu?.hazirlik || "" }));
  return l.sort((a, b) => a.saat.localeCompare(b.saat));
}

// Faturanın sıradaki son ödeme günü. Bu ay ödendiyse ya da fatura bu ayın gününden sonra eklendiyse gelecek aya bakar.
// Geçen ay ödenmediyse önce o gelir. Ödemelerini işaretlemeyen kişide her fatura gecikmiş görünmesin: ondan önceki ay işaretli ya da fatura geçen ay eklenmiş olmalı.
export function faturaVadesi(b, iso) {
  const [y, a] = iso.split("-").map(Number), eklendi = Number(b?.id) > 1e12 ? gunEkle(new Date(Number(b.id)).toISOString().slice(0, 10), 0) : "";
  const ayi = (k) => new Date(Date.UTC(y, a - 1 + k, 1)).toISOString().slice(0, 7), odenen = b.paidMonths || [];
  let bas = odenen.includes(ayi(-2)) || eklendi.slice(0, 7) === ayi(-1) ? -1 : 0;
  // İşaretlemeye başlamış kişide arada açık kalan aylar da görünür (en çok altı ay geriye).
  const ilk = [...odenen].sort()[0];
  if (ilk) for (let k = -6; k < 0; k++) if (ayi(k) > ilk) { bas = Math.min(bas, k); break; }
  for (let k = bas; k < 2; k++) {
    const ay = ayi(k), son = new Date(Date.UTC(y, a + k, 0)).getUTCDate();
    const gun = `${ay}-${iki(Math.min(Math.max(1, Number(b.dueDay) || 1), son))}`;
    if (b.sonAy && ay > b.sonAy) return null; // taksit bitti
    if (k < 0 && b.ilkAy && ay < b.ilkAy) continue;
    if (!odenen.includes(ay) && !(gun < iso && gun < eklendi)) return { gun, ay, kalan: gunFarki(iso, gun) };
  }
  return null;
}

// Özel güne 30, 14, 7 ve 1 gün kala bir haber. Kişinin kendi doğum günü kendisine yazılmaz, hediye fikri hiç yazılmaz.
export function ozelGunHaberi(gunler, iso, ben = "") {
  const kucuk = (s) => String(s || "").toLocaleLowerCase("tr-TR");
  return [30, 14, 7, 1].flatMap(kala => {
    const gun = gunEkle(iso, kala), artik = Number(gun.slice(0, 4)) % 4 === 0;
    const ayGun = [gun.slice(5), ...(gun.slice(5) === "02-28" && !artik ? ["02-29"] : [])];
    return (gunler || []).filter(s => s && !s.deleted && ayGun.includes(s.monthDay) && !(s.kind === "Doğum Günü" && ben && kucuk(s.name).split(/\s+/).includes(kucuk(ben))))
      .map(s => ({ id: s.id, kala, metin: `${s.name} (${s.kind || "özel gün"}) ${kala === 1 ? "yarın" : `${kala} gün sonra`}.${kala >= 7 ? " Hazırlık için iyi bir zaman." : ""}` }));
  });
}

// Saatli görevler, özel günler ve ilaç saatleri hatırlatma sırasından gider. Telefon (js/brifing-kur.js) ve sunucu yedeği aynı listeyi kurar.
// İlaç adı bildirime yazılmaz, kilit ekranında görünmesin. Son kullanma tarihi geçen ilaç hatırlatılmaz.
export function ilacKayitlari(shared, profil, gunler) {
  return gunler.flatMap(tarih => [...new Set((shared?.medicines || []).flatMap(m => {
    const z = m && !m.deleted && !(m.expiryDate && m.expiryDate < tarih) && m.dozlar?.[profil];
    return z && tarih >= z.bas && tarih <= z.son ? z.saatler || [] : [];
  }))].map(saat => ({ id: `ilac${saat.replace(":", "")}`, metin: "İlaç saati. Ayrıntısı uygulamadaki ilaç dolabında.", tarih, saat, git: "araclar&tab=ilac" })));
}
export function saatliKayitlar(shared, { profil, ad, gunler, gorev = true, ilac = true }) {
  const l = [];
  for (const tarih of gunler) {
    if (gorev) for (const g of shared?.gorev?.[tarih] || []) {
      if (g?.saat && !g.done && !g.deleted && [ad, "İkimiz"].includes(g.assignee || "İkimiz")) l.push({ id: `g${g.id}`, metin: g.text, tarih, saat: g.saat, git: `liste&tab=gorev&gun=${tarih}&kayit=liste-${g.id}` });
    }
    for (const o of ozelGunHaberi(shared?.specialDays, tarih, ad)) l.push({ id: `ozel${o.id}-${o.kala}`, metin: o.metin, tarih, saat: "10:00", git: `takvim&tab=ozel&kayit=ozel-${o.id}` });
  }
  return ilac ? [...l, ...ilacKayitlari(shared, profil, gunler)] : l;
}
// Bitmiş ya da silinmiş saatli görevin sıradaki bildirimi kaldırılır.
export const bitenSaatliler = (shared, profil, gunler) => gunler.flatMap(t => (shared?.gorev?.[t] || []).filter(g => g?.saat && (g.done || g.deleted)).map(g => `hatirla-${profil}-g${g.id}-${t}`));

// O ay gelen gerçek tutar yazıldıysa o, yazılmadıysa alışılmış aylık tutar.
export const faturaTutari = (b, ay) => Number(b?.tutarlar?.[ay] ?? b?.amount) || 0;

function yaklasan(shared, iso) {
  const out = [], y = Number(iso.slice(0, 4));
  (shared?.bills || []).filter(b => b && !b.deleted).forEach(b => {
    const d = faturaVadesi(b, iso)?.kalan;
    if (d < 0) out.push(`${b.name} ödemesi ${-d} gün gecikti`);
    if (d >= 0 && d <= 2) out.push(`${b.name} ödemesi ${d === 0 ? "bugün" : d === 1 ? "yarın" : "2 gün sonra"}`);
  });
  (shared?.specialDays || []).filter(s => s && !s.deleted && s.monthDay).forEach(s => {
    let d = gunFarki(iso, `${y}-${s.monthDay}`);
    if (d < 0) d = gunFarki(iso, `${y + 1}-${s.monthDay}`);
    if (d >= 0 && d <= 3) out.push(`${s.name} ${s.kind || "özel gün"} ${d === 0 ? "bugün" : `${d} gün sonra`}`);
  });
  return out;
}

export function evUyarilari(ev) {
  const o = (k) => ev?.devices?.[k]?.olcum || {}, n = o("neakasa"), out = [];
  if (n.bucket_full) out.push("kedi atık kutusu dolu");
  if (n.sand_percent != null && n.sand_percent < 40) out.push(`kedi kumu %${n.sand_percent}`);
  if (o("petzero").food_low) out.push("mama haznesi azalmış");
  if (o("petkit").lack_water && !ev.devices.petkit.donuk) out.push("kedi suyu az");
  return out;
}

// Haftalık salon hedefinin o günkü durumu.
export function sporSozu(spor, iso) {
  const t = spor?.targets || {}, hedef = Number(t.Gym ?? 0);
  if (!(hedef > 0) || spor?.profileGoal?.hafif || spor?.profileGoal?.nazik) return "";
  const gun = (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7, bas = gunEkle(iso, -gun);
  const n = (spor.history || []).filter(h => h && h.date >= bas && h.date <= iso && ["A", "B", "C", "G"].includes(h.type)).length;
  if (n >= hedef) return "";
  return n === 0 && gun === 0 ? `Yeni hafta, hedef ${hedef} salon` : `Bu hafta salon ${n}/${hedef}`;
}

// iPhone takviminden gelen dolu saatler.
export function takvimSozu(takvim, iso) {
  const l = (takvim || []).filter(t => t && t.gun === iso);
  if (!l.length) return "";
  const s = l.filter(t => t.bas).sort((a, b) => a.bas.localeCompare(b.bas));
  return s.length ? `💼 Takvimde ${l.length} kayıt, ${s[0].bas} ile ${s.map(t => t.bit || t.bas).sort().at(-1)} arası` : `💼 Takvimde ${l.length} tam günlük kayıt`;
}

const etkinlikSozu = (e) => `${e.saat ? `${e.saat} ` : ""}${kisalt(e.ad, 40)}${e.yer ? ` (${kisalt(e.yer, 24)})` : ""}`;
const havaSozu = (h) => `${h.icon || "🌤️"} ${[h.min != null && h.max != null ? `${h.min}° ile ${h.max}° arası` : "", h.label || "", h.rainProb >= 40 ? `yağış ihtimali %${h.rainProb}` : ""].filter(Boolean).join(", ")}`;
const isSozu = (l) => `${l.slice(0, 3).map(t => kisalt(t, 34)).join(", ")}${l.length > 3 ? ` ve ${l.length - 3} iş daha` : ""}`;

// v: { dilim: "sabah"|"aksam", tarih, ad, shared, hava (o gün), havaYarin, ev, spor, bugun: { biten, protein, proteinHedef } }
// "bugun" yalnız telefondan gelir; sunucu gün bitmeden çalıştığı için o satırları yazmaz.
export function brifingMetni(v) {
  const { dilim, tarih, ad, shared } = v, s = [];
  if (dilim === "sabah") {
    const isler = acikGorevler(shared, tarih, ad, true), et = gununEtkinlikleri(shared, tarih), uyari = evUyarilari(v.ev), yak = yaklasan(shared, tarih);
    if (uyari.length) s.push(`⚠️ ${uyari.join(", ")}`);
    if (v.hava) s.push(havaSozu(v.hava));
    if (takvimSozu(v.takvim, tarih)) s.push(takvimSozu(v.takvim, tarih));
    if (et.length) s.push(`📅 ${et.slice(0, 3).map(etkinlikSozu).join(", ")}`);
    s.push(isler.length ? `✅ ${isler.length} iş: ${isSozu(isler)}` : "✅ Listende bugüne iş yok.");
    if (v.spor) s.push(`🏋️ ${v.spor}`);
    if (yak.length) s.push(`🔔 ${yak.slice(0, 2).join(", ")}`);
    return { baslik: `Günaydın ${ad}`, metin: s.join("\n") };
  }
  const yarin = gunEkle(tarih, 1), kalan = acikGorevler(shared, tarih, ad), et = gununEtkinlikleri(shared, yarin), yIs = acikGorevler(shared, yarin, ad);
  if (v.bugun) {
    const b = [];
    if (v.bugun.biten) b.push(`${v.bugun.biten} iş bitti`);
    if (v.bugun.protein > 0 && v.bugun.proteinHedef > 0) b.push(v.bugun.protein >= v.bugun.proteinHedef ? "protein hedefi tamam" : `protein ${v.bugun.proteinHedef - v.bugun.protein} g eksik`);
    if (b.length) s.push(`📋 Bugün: ${b.join(", ")}`);
  }
  if (kalan.length) s.push(`⏳ Kalan ${kalan.length} iş: ${isSozu(kalan)}`);
  s.push(et.length || yIs.length ? `📅 Yarın: ${[...et.slice(0, 3).map(etkinlikSozu), ...(yIs.length ? [isSozu(yIs)] : [])].join(", ")}` : "📅 Yarın için kayıtlı bir şey yok.");
  et.filter(e => e.hazirlik).forEach(e => s.push(`📌 ${kisalt(e.ad, 40)} için: ${kisalt(e.hazirlik, 80)}`));
  if (takvimSozu(v.takvim, yarin)) s.push(takvimSozu(v.takvim, yarin));
  if (v.havaYarin) s.push(havaSozu(v.havaYarin));
  return { baslik: `Yarına hazırlık, ${ad}`, metin: s.join("\n") };
}

// Türkiye saatiyle (UTC+3, yaz saati yok) verilen anın Unix saniyesi.
export const brifingAni = (iso, saat) => Math.floor(Date.parse(`${iso}T${saat}:00+03:00`) / 1000);
export const brifingKimlik = (profil, iso, dilim) => `jarvis-${profil}-${iso}-${dilim}`;
export const saatGecerli = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || ""));
// Şu andan sonraki "saat" kadar sürede sırası gelen brifingler.
export function siradakiler(simdiMs, bugun, ayar = {}, saat = 40) {
  const out = [];
  if (ayar.kapali) return out;
  for (const n of [0, 1, 2]) for (const dilim of ["sabah", "aksam"]) {
    if (ayar[`${dilim}Kapali`]) continue;
    const tarih = gunEkle(bugun, n), an = brifingAni(tarih, saatGecerli(ayar[dilim]) ? ayar[dilim] : BRIFING_SAAT[dilim]);
    if (an * 1000 > simdiMs + 60000 && an * 1000 < simdiMs + saat * 3600000) out.push({ dilim, tarih, an });
  }
  return out;
}

// ---- uyarılar: günde en çok 3, önemli olan önce. Bildirimler önceden sıraya konur, gerek kalmayınca sıradan çıkar.
export const UYARI_TUR = { etkinlik: "📅 Etkinlik yaklaşınca", odeme: "💡 Ödeme günü", hafta: "🗓️ Pazar: haftalık plan", spor: "🏋️ Haftalık salon", buz: "🧊 Sabah buz ve kar", yagmur: "🌧️ Dönüş yolunda yağmur", protein: "🍗 Protein geride", su: "💧 Su geride", yol: "🚗 Yola çıkma vakti" };
const GUNLUK_UYARI = 3;
const dakika = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
const saatYaz = (d) => `${iki(Math.floor(d / 60))}:${iki(d % 60)}`;
// Bildirim sunucusundaki gece kuralının bitişi (bildirim/worker.js > geceSonu), dakika olarak.
const sessizSonu = (iso) => ([0, 6].includes(new Date(`${iso}T12:00:00Z`).getUTCDay()) ? 600 : 480);

// Eşin kendi planı (ben verildiyse) uyarı olmaz.
// v: { tarih, ben, bugunMu, shared, spor, yagis: [24 saatlik olasılık], proteinHedef, suHedef, hafif, kapali }
export function uyarilar(v) {
  const { tarih, shared, spor } = v, out = [], kapali = v.kapali || {}, gun = spor?.nutrition?.days?.[tarih] || {};
  const ekle = (tur, saat, metin, ek = "", git = "") => { if (!kapali[tur]) out.push({ tur, saat, metin, ek, git }); };
  if (v.buz) ekle("buz", "06:45", v.buz);
  // Gece sessizliği (hafta içi 08:00, hafta sonu 10:00) bitmeden 30 dakika içinde başlayan etkinlik sabah haber verilemez: akşamdan söylenir.
  const benimEt = (g) => gununEtkinlikleri(shared, g).filter(e => saatGecerli(e.saat) && (!v.ben || !e.kime || e.kime === "İkimiz" || e.kime === v.ben));
  const etEkle = (e, saat, soz, ek) => ekle("etkinlik", saat, `📅 ${soz} ${etkinlikSozu(e)}`, ek, `etkinlik&tab=ajanda&kayit=etkinlik-${e.id}`);
  benimEt(tarih).filter(e => dakika(e.saat) - 30 >= sessizSonu(tarih)).slice(0, 2).forEach((e, i) => etEkle(e, saatYaz(Math.max(sessizSonu(tarih), dakika(e.saat) - 120)), "Bugün", String(i)));
  const ertesi = gunEkle(tarih, 1);
  benimEt(ertesi).filter(e => dakika(e.saat) - 30 < sessizSonu(ertesi)).slice(0, 2).forEach((e, i) => etEkle(e, "21:00", "Yarın", `y${i}`));
  const [y, a, g] = tarih.split("-").map(Number), sonGun = new Date(Date.UTC(y, a, 0)).getUTCDate(), dow = (new Date(`${tarih}T12:00:00Z`).getUTCDay() + 6) % 7;
  const ay = tarih.slice(0, 7), odeme = (shared?.bills || []).filter(b => b && !b.deleted && !(b.sonAy && ay > b.sonAy) && !(b.ilkAy && ay < b.ilkAy) && Math.min(Number(b.dueDay) || 1, sonGun) === g && !(b.paidMonths || []).includes(ay));
  if (odeme.length) ekle("odeme", "12:00", `💡 Bugün ödeme günü: ${odeme.slice(0, 3).map(b => b.name).join(", ")}`, "", `ev&tab=fatura${odeme.length === 1 ? `&kayit=fatura-${odeme[0].id}` : ""}`);
  if (dow === 6) ekle("hafta", "18:30", "🗓️ Haftanı birlikte planlayalım mı? \"Haftamı planla\" de, taslağı hazırlayayım.");
  const hedef = Number(spor?.targets?.Gym ?? 0);
  const nazik = spor?.profileGoal?.nazik === true;
  if (hedef > 0 && !v.hafif && !nazik) {
    const bas = gunEkle(tarih, -dow), salon = (spor.history || []).filter(h => h && h.date >= bas && h.date <= tarih && ["A", "B", "C", "G"].includes(h.type));
    if (salon.length < hedef && hedef - salon.length >= 7 - dow && !salon.some(h => h.date === tarih)) ekle("spor", "17:00", `🏋️ Haftalık ${hedef} salon hedefi için bugün gitmen gerekiyor (${salon.length}/${hedef}).`);
  }
  const yag = dow < 5 ? [17, 18, 19].filter(h => (v.yagis?.[h] ?? 0) >= 60) : [];
  if (yag.length) ekle("yagmur", "16:45", `🌧️ Dönüş saatinde yağmur görünüyor: ${yag[0]}:00 civarı %${v.yagis[yag[0]]}.`);
  if (v.bugunMu) {
    const yenen = (gun.meals || []).reduce((t, m) => t + (Number(m.protein) || 0), 0), eksik = Math.round((v.proteinHedef || 0) - yenen);
    if ((gun.meals || []).length && eksik >= 40 && !v.hafif) ekle("protein", "19:30", nazik ? "🍗 Akşama yoğurt, yumurta ya da tavuk iyi gider. Fikir istersen bana sor." : `🍗 Protein ${eksik} g geride. Ne yiyebileceğini bana sorabilirsin.`);
    const suYazar = [0, 1, 2, 3].some(n => spor?.nutrition?.days?.[gunEkle(tarih, -n)]?.waterMl > 0);
    if (suYazar && v.suHedef > 0 && (gun.waterMl || 0) < v.suHedef * 0.4) ekle("su", "15:30", `💧 Su bugün ${((gun.waterMl || 0) / 1000).toFixed(1).replace(".", ",")} litrede.`);
  }
  return out;
}
export const uyariKimlik = (profil, iso, u) => `uyari-${profil}-${iso}-${u.tur}${u.ek || ""}`;
// "verilen": o gün için daha önce teslim edilmiş uyarıların kimlikleri.
export function uyariSirasi(liste, profil, iso, simdiMs, verilen = []) {
  return liste.map(u => ({ kimlik: uyariKimlik(profil, iso, u), an: brifingAni(iso, u.saat), baslik: "JARVIS", metin: u.metin, etiket: "robot", ...(u.git ? { git: u.git } : {}) }))
    .filter(b => b.an * 1000 > simdiMs + 60000 && !verilen.includes(b.kimlik)).slice(0, Math.max(0, GUNLUK_UYARI - verilen.length));
}

// ---- hatırlatmalar: { id, metin, tarih, saat, tekrar: ""|"gunluk"|"haftaici"|"haftalik" }
export const TEKRAR = { gunluk: "her gün", haftaici: "hafta içi her gün", haftalik: "her hafta" };
function hatirlatmaGunu(h, iso) {
  if (iso < h.tarih) return false;
  const d = new Date(`${iso}T12:00:00Z`).getUTCDay();
  if (h.tekrar === "gunluk") return true;
  if (h.tekrar === "haftaici") return d > 0 && d < 6;
  if (h.tekrar === "haftalik") return d === new Date(`${h.tarih}T12:00:00Z`).getUTCDay();
  return iso === h.tarih;
}
// ntfy en çok 3 gün sonrasını kabul eder; daha uzaktakiler günü yaklaşınca sıraya girer.
export function hatirlatmaSirasi(liste, profil, bugun, simdiMs, saat = 70, gunSay = 4) {
  return (liste || []).filter(h => h && h.metin && h.tarih && saatGecerli(h.saat)).flatMap(h => Array.from({ length: gunSay }, (_, n) => gunEkle(bugun, n)).filter(iso => hatirlatmaGunu(h, iso))
    .map(iso => ({ kimlik: `hatirla-${profil}-${h.id}-${iso}`, an: brifingAni(iso, h.saat), baslik: "⏰ Hatırlatma", metin: h.metin, etiket: "bell", ...(h.git ? { git: h.git } : {}) })))
    .filter(b => b.an * 1000 > simdiMs + 15000 && b.an * 1000 < simdiMs + saat * 3600000);
}
export const hatirlatmaGecti = (h, simdiMs) => !h.tekrar && brifingAni(h.tarih, h.saat) * 1000 < simdiMs;
