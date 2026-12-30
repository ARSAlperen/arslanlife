// Araç: her arabanın kendi kilometresi, park yeri ve işleri vardır.
// shared.araclar [{ id, ad, plaka, renk, km: { km, tarih, onceki }, park, updatedAt }]; shared.vehicle kaydındaki `arac` hangi araba olduğunu söyler.
import { state, saveLocal, todayISO, escapeHtml, formatShortDate, daysUntil, profileDisplayName } from "./state.js?v=9.64.0";
import { pushSharedToCloud } from "./firebase.js?v=9.64.0";
import { showToast } from "./ui.js?v=9.64.0";
import { ayEkle } from "./randevu.js?v=9.64.0";

let ciz = () => {};
export function aracKancasi(cb) { ciz = cb; }

// Kayda geçmeden de iki araba görünür; ada, plakaya ya da kilometreye dokununca kayıt oluşur. Kimlikler sabit olduğundan iki telefonda çoğalmaz.
const VARSAYILAN = [{ id: "a1", ad: "1. araba", plaka: "", renk: "#3b82f6" }, { id: "a2", ad: "2. araba", plaka: "", renk: "#e2574c" }];
const RENKLER = ["#3b82f6", "#e2574c", "#e5e7eb", "#6b7280", "#1f2937", "#16a34a", "#f59e0b", "#7c3aed"];
export function araclar() {
  const l = Array.isArray(state.shared.araclar) ? state.shared.araclar.filter(Boolean) : [];
  return [...VARSAYILAN.map(v => ({ ...v, ...l.find(x => x.id === v.id) })), ...l.filter(x => !VARSAYILAN.some(v => v.id === x.id))].filter(x => !x.deleted);
}
export const aracBul = (id) => araclar().find(a => a.id === id) || araclar()[0] || null;
function aracYaz(id, yeni) {
  const l = (state.shared.araclar ||= []), eski = l.find(x => x.id === id);
  if (eski) Object.assign(eski, yeni, { updatedAt: Date.now() });
  else l.push({ ...(VARSAYILAN.find(v => v.id === id) || { ad: "Araba", plaka: "", renk: RENKLER[l.length % RENKLER.length] }), id, ...yeni, updatedAt: Date.now() });
  saveLocal();
  pushSharedToCloud();
}
// Eski kayıtlarda araba yazmaz: tek kilometre ve tek park yeri birinci arabanındır.
const kmKaydi = (a) => a?.km || (a?.id === "a1" ? state.shared.aracKm : null) || null;
const isler = () => (state.shared.vehicle || []).filter(v => v && !v.deleted);
const isinAraci = (v) => aracBul(v.arac || "a1")?.id;

// Kısa ad, simge, "Yaptırdım" deyince kaç ay ileri gideceği, yanında duracak öğüt.
const ISLER = {
  "TÜVTÜRK Muayene": ["Muayene", "🔧", 24, "Randevuyu birkaç hafta önce almak rahat olur."],
  "Trafik Sigortası": ["Sigorta", "🛡️", 12, "Yenilemeden önce birkaç teklif al."],
  "Kasko": ["Kasko", "🚘", 12, "Yenilemeden önce birkaç teklif al."],
  "Periyodik Bakım": ["Bakım", "🛢️", 12, ""],
  "MTV Ödemesi": ["MTV", "📄", 6, "Ocak ve temmuz sonunda ödenir."],
  "HGS / OGS Bakiye": ["HGS", "🛣️", 3, "Otoyol geçişinden önce bakiye kontrolü."],
  "Lastik Değişimi": ["Lastik", "🛞", 6, ""]
};
const kisa = (v) => ISLER[v.type]?.[0] || v.type;
const kmYaz = (n) => Math.abs(Math.round(n)).toLocaleString("tr-TR");
const kmOku = (s) => Number(String(s || "").replace(/\D/g, "")) || 0;
const AYLAR = ["Ocak'ta", "Şubat'ta", "Mart'ta", "Nisan'da", "Mayıs'ta", "Haziran'da", "Temmuz'da", "Ağustos'ta", "Eylül'de", "Ekim'de", "Kasım'da", "Aralık'ta"];
const gunde = (iso) => `${Number(iso.slice(8, 10))} ${AYLAR[Number(iso.slice(5, 7)) - 1]}`;

let secili = "", seciliIs = null, duzen = null, aracForm = false;
const simdiki = () => aracBul(secili);

// Günlük ortalama iki kilometre okuması arasından çıkar.
export function aracKmDurumu(v, k = kmKaydi(aracBul(isinAraci(v))), bugun = todayISO()) {
  if (!v?.kmHedef || !k?.km) return null;
  const gun = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  const o = k.onceki, aralik = o ? gun(o.tarih, k.tarih) : 0, gunluk = aralik >= 7 && k.km > o.km ? (k.km - o.km) / aralik : 0;
  const tahmin = Math.round(k.km + gunluk * Math.max(0, gun(k.tarih, bugun))), kalan = v.kmHedef - tahmin;
  return { kalan, gun: gunluk ? Math.max(0, Math.round(kalan / gunluk)) : null, tahmini: tahmin !== k.km };
}
// Bir işin aciliyeti: tarih ya da kilometreden hangisi önce geliyorsa o. Halka, dönemin ne kadarının kaldığını gösterir.
function durum(v) {
  const d = daysUntil(v.dueDate), k = aracKmDurumu(v), ay = ISLER[v.type]?.[2] || 12;
  const g = d == null ? null : { say: String(Math.abs(d)), birim: d < 0 ? "gün geçti" : "gün", oran: d / (ay * 30), gun: d, dar: d <= 30, gec: d < 0 };
  const m = k ? { say: Math.abs(k.kalan) >= 10000 ? `${Math.round(Math.abs(k.kalan) / 1000)} bin` : kmYaz(k.kalan), birim: k.kalan <= 0 ? "km geçti" : "km", oran: k.kalan / (v.kmAralik || 15000), gun: k.gun ?? (k.kalan <= 0 ? 0 : k.kalan / 40), dar: k.kalan <= 1000 || (k.gun != null && k.gun <= 14), gec: k.kalan <= 0 } : null;
  return !m ? g || { say: "?", birim: "", oran: 0, gun: 9999 } : !g || m.gun < g.gun ? m : g;
}
const sirali = (id) => isler().filter(v => isinAraci(v) === id).map(v => ({ v, d: durum(v) })).sort((a, b) => a.d.gun - b.d.gun);

export function aracSec(id) { secili = id; seciliIs = duzen = null; aracForm = false; ciz(); }
export function aracIsSec(id) { seciliIs = id; ciz(); }
// Yaklaşanlar ya da aramadan gelince o işin arabası öne gelir.
export function aracKayitSec(kayit) {
  const v = isler().find(x => `arac-${x.id}` === kayit);
  if (v) { secili = isinAraci(v); seciliIs = v.id; duzen = null; ciz(); }
}
let kaydirmaSayaci = 0;
export function aracKaydi(el) {
  clearTimeout(kaydirmaSayaci);
  kaydirmaSayaci = setTimeout(() => {
    const a = araclar()[Math.round(el.scrollLeft / el.clientWidth)];
    if (el.isConnected && a && a.id !== simdiki()?.id) aracSec(a.id);
  }, 140);
}

export function saveVehicleKm() {
  const a = simdiki(), k = kmKaydi(a), g = prompt(`${a.ad}: göstergedeki kilometre`, "");
  if (g === null) return;
  const km = kmOku(g);
  if (!km) { showToast("Göstergedeki kilometreyi yaz.", { type: "error" }); return; }
  if (k?.km > km && !confirm(`Son kayıt ${kmYaz(k.km)} km. ${kmYaz(km)} km doğru mu?`)) return;
  // Kısa aralıkla girilen okuma ortalamayı bozmasın: eski okuma en az bir hafta öncesinden kalır.
  const uzak = k && Date.parse(todayISO()) - Date.parse(k.tarih) >= 7 * 86400000;
  const onceki = !k || k.km > km ? null : uzak || !k.onceki ? { km: k.km, tarih: k.tarih } : k.onceki;
  aracYaz(a.id, { km: { km, tarih: todayISO(), onceki } });
  ciz();
  showToast(`${a.ad}: ${kmYaz(km)} km kaydedildi.`, { type: "success" });
}

export function aracDuzenle() { aracForm = !aracForm; ciz(); }
export function aracRenk(renk) { aracYaz(simdiki().id, { renk }); ciz(); }
export function aracKaydet() {
  const al = (id) => (document.getElementById(id)?.value || "").trim();
  aracYaz(simdiki().id, { ad: al("arAd").slice(0, 24) || simdiki().ad, plaka: al("arPlaka").toLocaleUpperCase("tr-TR").slice(0, 14) });
  aracForm = false;
  document.activeElement?.blur?.();
  ciz();
}
export function aracEkle() { const id = `a${Date.now()}`; aracYaz(id, { ad: `${araclar().length + 1}. araba` }); secili = id; aracForm = true; ciz(); }
export function aracSil() {
  const a = simdiki();
  if (araclar().length < 2) return;
  const giden = isler().filter(v => isinAraci(v) === a.id), yaz = (sil) => {
    giden.forEach(v => Object.assign(v, { deleted: sil, updatedAt: Date.now() }));
    aracYaz(a.id, { deleted: sil });
    secili = sil ? "" : a.id;
    ciz();
  };
  aracForm = false;
  yaz(true);
  showToast(`${a.ad} ve ${giden.length} kaydı kaldırıldı.`, { duration: 6000, undoLabel: "Geri Al", onUndo: () => yaz(false) });
}

// MTV ocak ve temmuz sonunda ödenir; ötekiler dönemi kadar ileri gider.
// Sigorta süresi dolmadan yenilenirse yeni dönem eskisinin bittiği günden başlar.
export function sonrakiAracTarihi(v, bugun = todayISO()) {
  if (v.type === "MTV Ödemesi") {
    const son = v.dueDate > bugun ? v.dueDate : bugun, y = Number(son.slice(0, 4));
    return [`${y}-01-31`, `${y}-07-31`, `${y + 1}-01-31`].find(t => t > son);
  }
  return ayEkle(/Sigorta|Kasko/i.test(v.type) && v.dueDate > bugun ? v.dueDate : bugun, ISLER[v.type]?.[2] || 12);
}

export function vehicleTypeChanged() {
  document.getElementById("vehFreeInput")?.classList.toggle("hidden", document.getElementById("vehTypeSelect")?.value !== "diger");
}
export function editVehicleItem(id = null) {
  duzen = id;
  ciz();
  if (id) document.getElementById("vehTypeSelect")?.scrollIntoView({ block: "center", behavior: "smooth" });
}
export function addVehicleItem() {
  const al = (id) => (document.getElementById(id)?.value || "").trim(), secim = al("vehTypeSelect") || "Kasko";
  const type = secim === "diger" ? al("vehFreeInput") : secim, dueDate = al("vehDateInput"), note = al("vehNoteInput"), arac = al("vehAracSelect") || simdiki().id;
  const kmHedef = kmOku(al("vehKmInput")), kmAralik = kmOku(al("vehKmStep"));
  if (!type) { showToast("Ne takip edilecek, adını yaz.", { type: "error" }); return; }
  if (!dueDate) { showToast("Son geçerlilik ya da randevu tarihini seç.", { type: "error" }); return; }
  const now = Date.now(), v = isler().find(x => x.id === duzen), yeni = { type, dueDate, note, arac, kmHedef, kmAralik, updatedAt: now };
  if (v) Object.assign(v, yeni); else (state.shared.vehicle ||= []).unshift({ id: now, ...yeni });
  duzen = null; secili = arac; seciliIs = v ? v.id : now;
  saveLocal(); pushSharedToCloud(); ciz();
  showToast(`${type}: ${formatShortDate(dueDate)} kaydedildi.`, { type: "success" });
}
export function vehicleDone(id) {
  const v = isler().find(x => x.id === id);
  if (!v) return;
  const once = { dueDate: v.dueDate, sonYapilan: v.sonYapilan || "", kmHedef: v.kmHedef || 0 }, km = kmKaydi(aracBul(isinAraci(v)))?.km;
  const kaydet = () => { v.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(); ciz(); };
  v.dueDate = sonrakiAracTarihi(v);
  v.sonYapilan = todayISO();
  if (v.kmHedef) v.kmHedef = v.kmAralik && km ? km + v.kmAralik : 0;
  seciliIs = null;
  kaydet();
  showToast(`${v.type} tamam. Sıradaki: ${formatShortDate(v.dueDate)} ${v.dueDate.slice(0, 4)}. Tarih farklıysa düzelt.`, {
    type: "success", duration: 7000, undoLabel: "Geri Al", onUndo: () => { Object.assign(v, once); kaydet(); }
  });
}
export function deleteVehicleItem(id) {
  const v = isler().find(x => x.id === id), yaz = (sil) => { Object.assign(v, { deleted: sil, updatedAt: Date.now() }); saveLocal(); pushSharedToCloud(); ciz(); };
  if (!v) return;
  duzen = seciliIs = null;
  yaz(true);
  showToast(`"${v.type}" silindi.`, { duration: 4500, undoLabel: "Geri Al", onUndo: () => yaz(false) });
}
// Görev listesine saatli iş yazar, o saatte bildirim gelir: süre genişse iki hafta önceye, darsa yarına.
export function aracHatirlat(id) {
  const v = isler().find(x => x.id === id);
  if (!v) return;
  const kaydir = (iso, n) => { const t = new Date(`${iso}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  const gun = [kaydir(v.dueDate, -14), kaydir(todayISO(), 1)].sort().at(-1), now = Date.now(), text = `${v.type} (${aracBul(isinAraci(v)).ad})`;
  const l = ((state.shared.gorev ||= {})[gun] ||= []);
  if (l.some(x => !x.deleted && !x.done && x.text === text)) { showToast(`${formatShortDate(gun)} listesinde zaten var.`); return; }
  const is = { id: now, updatedAt: now, text, assignee: profileDisplayName(), done: false, saat: "10:00" };
  l.push(is);
  saveLocal(); pushSharedToCloud();
  showToast(`${formatShortDate(gun)} saat 10:00 için görevlerine yazdım.`, { type: "success", duration: 5000, undoLabel: "Geri Al", onUndo: () => { Object.assign(is, { deleted: true, updatedAt: Date.now() }); saveLocal(); pushSharedToCloud(); } });
}

// ---- park yeri: arabanın kaydında durur, fotoğraf yalnız çekildiği telefonda kalır ----
const FOTO = "arslanlife_park_foto";
const fotolar = () => { try { return JSON.parse(localStorage.getItem(FOTO)) || {}; } catch { return {}; } };
export const parkOku = (id) => { const a = aracBul(id); return !a ? null : "park" in a ? a.park : a.id === "a1" ? state.shared.parkingPin || null : null; };
export function parkYaz(id, park) {
  aracYaz(id, { park });
  if (!park) parkFotoYaz(id, "");
}
export const parkFoto = (id) => fotolar()[id] || "";
export function parkFotoYaz(id, veri) {
  const f = fotolar();
  if (veri) f[id] = veri; else delete f[id];
  try { localStorage.setItem(FOTO, JSON.stringify(f)); return true; } catch { return false; }
}

// Bugün ekranındaki Yaklaşanlar için.
export function aracUyarilari() {
  const cok = araclar().length > 1;
  return isler().flatMap(v => {
    const d = daysUntil(v.dueDate), k = aracKmDurumu(v), ek = cok ? ` (${aracBul(isinAraci(v)).ad})` : v.note ? ` (${v.note})` : "";
    const ortak = { kind: "ev", git: ["ev", "arac", `arac-${v.id}`], icon: "🚗", title: `${v.type}${ek}` };
    if (d != null && d <= 45) return [{ ...ortak, badge: d < 0 ? `${-d}g geçti` : d === 0 ? "Bugün!" : `${d} gün`, date: v.dueDate, urgent: d <= 10 }];
    if (k && (k.kalan <= 1000 || (k.gun != null && k.gun <= 14))) return [{ ...ortak, badge: k.kalan <= 0 ? `${kmYaz(k.kalan)} km geçti` : `${kmYaz(k.kalan)} km`, date: "", urgent: k.kalan <= 300 }];
    return [];
  });
}

const resim = (renk) => `<svg viewBox="0 0 324 112" aria-hidden="true"><ellipse cx="162" cy="102" rx="136" ry="7" fill="#05070c" opacity=".6"/><path d="M24 86q-4-22 18-27l46-9q32-28 72-28h20q34 0 58 27l42 8q22 4 20 29z" fill="${renk}"/><path d="M100 50q26-19 56-19h2v20zM166 31h14q24 0 42 20h-56z" fill="#bfdbfe"/><g fill="#0b1020" stroke="#94a3b8" stroke-width="5"><circle cx="82" cy="88" r="16"/><circle cx="244" cy="88" r="16"/></g><rect x="286" y="64" width="14" height="7" rx="3" fill="#fde68a"/><rect x="26" y="64" width="11" height="7" rx="3" fill="#fb7185"/></svg>`;
const halka = ({ v, d }, sec) => {
  const cevre = 2 * Math.PI * 30, renk = d.gec ? "#fb7185" : d.dar ? "#f59e0b" : "#34d399";
  return `<button class="${sec ? "sec" : ""}" data-kayit="arac-${v.id}" onclick="aracIsSec(${v.id})"><svg viewBox="-38 -38 76 76" aria-hidden="true"><circle r="30" fill="none" stroke="#2a3448" stroke-width="7"/><circle r="30" fill="none" stroke="${renk}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(cevre * Math.max(0.03, Math.min(1, d.gec ? 1 : d.oran))).toFixed(0)} ${cevre.toFixed(0)}" transform="rotate(-90)"/><text y="5" text-anchor="middle" font-size="${d.say.length > 4 ? 13 : 16}" font-weight="800" fill="#fff">${d.say}</text></svg><b>${escapeHtml(kisa(v))}</b><small>${d.birim}</small></button>`;
};
function isKarti({ v, d }) {
  const k = aracKmDurumu(v), g = daysUntil(v.dueDate), yil = v.dueDate.slice(0, 4) !== todayISO().slice(0, 4) ? ` ${v.dueDate.slice(0, 4)}` : "";
  const biter = /Sigorta|Kasko/i.test(v.type), bas = g < 0 ? `${kisa(v)} ${-g} gün geçti` : biter ? `${kisa(v)} ${gunde(v.dueDate)} bitiyor` : `${kisa(v)}: en geç ${formatShortDate(v.dueDate)}${yil}`;
  const alt = [v.kmHedef ? (!k ? `${kmYaz(v.kmHedef)} km'de. Kilometreyi yazarsan geri sayarım.` : k.kalan <= 0 ? `Hedef kilometre ${kmYaz(k.kalan)} km geçti.` : `${k.tahmini ? "Yaklaşık " : ""}${kmYaz(k.kalan)} km kaldı${k.gun != null ? `, bu gidişle ${k.gun} gün` : ""}.`) : "", d.dar || d.gec ? ISLER[v.type]?.[3] : "", v.note, v.sonYapilan ? `Son yapılan ${formatShortDate(v.sonYapilan)} ${v.sonYapilan.slice(0, 4)}.` : ""].filter(Boolean);
  return `<div class="card ar-is"><b>${escapeHtml(bas)}</b>${alt.map(x => `<p>${escapeHtml(x)}</p>`).join("")}
    <div><button class="dolu" onclick="aracHatirlat(${v.id})">Hatırlat</button><button onclick="vehicleDone(${v.id})">Yaptırdım</button><button class="dar" aria-label="Düzenle" onclick="editVehicleItem(${v.id})">✏️</button></div></div>`;
}
function isFormu(a, l) {
  const v = l.find(x => x.v.id === duzen)?.v, serbest = !!v && !ISLER[v.type], cok = araclar();
  return `<div class="card">
    <div class="row" style="margin-bottom:8px;"><b>${v ? escapeHtml(v.type) : `${escapeHtml(a.ad)} için yeni iş`}</b><button class="btn btn-xs btn-ghost" onclick="editVehicleItem()">Vazgeç</button></div>
    <select id="vehTypeSelect" aria-label="İş" onchange="vehicleTypeChanged()">${Object.entries(ISLER).map(([ad, [, i]]) => `<option value="${ad}" ${v?.type === ad ? "selected" : ""}>${i} ${ad}</option>`).join("")}<option value="diger" ${serbest ? "selected" : ""}>✍️ Başka bir şey yaz</option></select>
    <input id="vehFreeInput" class="${serbest ? "" : "hidden"}" placeholder="Örn. HGS, ilk yardım çantası" value="${serbest ? escapeHtml(v.type) : ""}" />
    ${cok.length > 1 ? `<select id="vehAracSelect" aria-label="Hangi araba">${cok.map(x => `<option value="${x.id}" ${x.id === a.id ? "selected" : ""}>🚗 ${escapeHtml(x.ad)}${x.plaka ? `, ${escapeHtml(x.plaka)}` : ""}</option>`).join("")}</select>` : ""}
    <div class="grid-2" style="gap:8px;">
      <div><div class="muted">Son tarih</div><input id="vehDateInput" type="date" value="${v?.dueDate || todayISO()}" /></div>
      <div><div class="muted">Not, firma</div><input id="vehNoteInput" placeholder="Örn. Allianz" value="${escapeHtml(v?.note || "")}" /></div>
      <div><div class="muted">Hangi km'de</div><input id="vehKmInput" inputmode="numeric" placeholder="İsteğe bağlı" value="${v?.kmHedef ? kmYaz(v.kmHedef) : ""}" /></div>
      <div><div class="muted">Kaç km'de bir</div><input id="vehKmStep" inputmode="numeric" placeholder="Örn. 15.000" value="${v?.kmAralik ? kmYaz(v.kmAralik) : ""}" /></div>
    </div>
    <div class="row" style="gap:8px;"><button class="btn btn-cyan" style="flex:1;" onclick="addVehicleItem()">Kaydet</button>${v ? `<button class="btn btn-ghost" onclick="deleteVehicleItem(${v.id})">Sil</button>` : ""}</div>
  </div>`;
}
export function aracHtml() {
  const l = araclar(), a = simdiki(), i = l.findIndex(x => x.id === a.id), is = sirali(a.id), on = is.find(x => x.v.id === seciliIs) || is[0], p = parkOku(a.id);
  return `<div class="ar-kaydir" id="arKaydir" data-kaymaz onscroll="aracKaydi(this)">${l.map(x => { const k = kmKaydi(x); return `<div class="card ar-araba">${resim(escapeHtml(x.renk))}
      <div class="ar-ad"><div><b>${escapeHtml(x.ad)}</b><small>${[x.plaka, k?.km ? `${kmYaz(k.km)} km` : "Kilometre yazılmadı"].filter(Boolean).map(escapeHtml).join(" • ")}</small></div><button onclick="saveVehicleKm()">Km yaz</button><button aria-label="Arabayı düzenle" onclick="aracDuzenle()">✏️</button></div></div>`; }).join("")}</div>
    ${l.length > 1 ? `<div class="ar-nokta">${l.map((x, n) => `<button class="${n === i ? "sec" : ""}" onclick="aracSec('${x.id}')">${escapeHtml(x.ad)}</button>`).join("")}</div>` : ""}
    ${aracForm ? `<div class="card"><div class="grid-2" style="gap:8px;"><div><div class="muted">Ad</div><input id="arAd" maxlength="24" value="${escapeHtml(a.ad)}" /></div><div><div class="muted">Plaka</div><input id="arPlaka" maxlength="14" value="${escapeHtml(a.plaka || "")}" /></div></div>
      <div class="ar-renk">${RENKLER.map(r => `<button aria-label="Renk" class="${r === a.renk ? "sec" : ""}" style="background:${r}" onclick="aracRenk('${r}')"></button>`).join("")}</div>
      <div class="row" style="gap:8px;"><button class="btn btn-cyan" style="flex:1;" onclick="aracKaydet()">Kaydet</button><button class="btn btn-ghost" onclick="aracEkle()">+ Araba</button>${l.length > 1 ? `<button class="btn btn-ghost" onclick="aracSil()">Sil</button>` : ""}</div></div>` : ""}
    ${is.length ? `<div class="card ar-halka">${is.map(x => halka(x, x === on)).join("")}</div>` : ""}
    ${aracZamanCizelgesiHtml(is)}
    ${duzen !== null ? isFormu(a, is) : `${on ? isKarti(on) : `<div class="card ar-is"><b>${escapeHtml(a.ad)} için kayıt yok</b><p>Kasko, sigorta, muayene ve bakım tarihlerini yaz, yaklaşınca haber vereyim.</p></div>`}
    <div class="card ik-liste">
      <div class="ik-satir" onclick="editVehicleItem(0)"><span>➕</span><div><b>Yeni iş ekle</b><small>Kasko, muayene, bakım, lastik</small></div><i>›</i></div>
      <div class="ik-satir" onclick="parkAc('${a.id}')"><span>🅿️</span><div><b>Park yeri</b><small>${p ? escapeHtml(p.note || "Konum kayıtlı") : "Konum, kat ve fotoğraf"}</small></div><i>›</i></div>
    </div>`}`;
}
// 100/#65: MTV, HGS, Trafik Sigortası, Kasko ve Muayene tek kronolojik zaman çizelgesinde.
const YASAL_TURLER = ["MTV Ödemesi", "Trafik Sigortası", "Kasko", "TÜVTÜRK Muayene", "HGS / OGS Bakiye"];
function aracZamanCizelgesiHtml(is) {
  const yasal = is.filter(x => YASAL_TURLER.includes(x.v.type));
  const eksik = YASAL_TURLER.filter(t => !yasal.some(x => x.v.type === t));
  if (!yasal.length && !eksik.length) return "";
  return `<details class="card ar-zaman"${yasal.some(x => x.d.dar || x.d.gec) ? " open" : ""}>
    <summary><span>🗓️ Yıllık Yasal Takvim (MTV · Sigorta · Kasko · HGS)</span><small>${yasal.length}/${YASAL_TURLER.length}</small></summary>
    <div class="ar-zaman-liste">
      ${yasal.map(({ v, d }) => `<div class="ar-zm-satir${d.gec ? " gec" : d.dar ? " dar" : ""}" onclick="aracIsSec(${v.id})"><span>${ISLER[v.type]?.[1] || "📄"} <b>${escapeHtml(kisa(v))}</b></span><small>${formatShortDate(v.dueDate)} ${v.dueDate.slice(0, 4)}</small><em>${d.say} ${d.birim}</em></div>`).join("")}
      ${eksik.length ? `<div class="muted" style="font-size:11.5px;margin-top:6px;">Eksik kayıtlar: ${eksik.map(t => ISLER[t][0]).join(", ")} (aşağıdan "Yeni iş ekle")</div>` : ""}
    </div></details>`;
}

// Yeniden çizimde seçili araba görünür kalır.
export function aracYerlestir() {
  const el = document.getElementById("arKaydir"), i = araclar().findIndex(x => x.id === simdiki()?.id);
  if (el) el.scrollLeft = i * el.clientWidth;
}
