// Bilet Avı: takip edilen ülkeler, bulunan fiyatlar, izin takvimi ve ana ekran uyarısı. Taramayı scripts/ucak_avi.py yapar.
import { state, saveLocal, escapeHtml as e, todayISO } from "./state.js?v=9.60.0";
import { pushSharedToCloud, radarOku } from "./firebase.js?v=9.60.0";
import { showToast } from "./ui.js?v=9.60.0";
import { kapiAcik, kapiAdres } from "./jarvis-kapi.js?v=9.60.0";

// Ad, arama sözleri (e-posta için) ve varsayılanlar; eşikler scripts/ucak_avi.py ULKE ile aynıdır.
const ULKE = {
  JP: ["🇯🇵", "Japonya", "japon|japan|tokyo|osaka", [10, 12, 14], 35000, 28000],
  KR: ["🇰🇷", "Güney Kore", "kore|korea|seoul|seul|busan", [10, 12, 14], 28000, 22000],
  CN: ["🇨🇳", "Çin", "china|beijing|shanghai|pekin|şanghay", [10, 12], 28000, 21000],
  TH: ["🇹🇭", "Tayland", "tayland|thailand|bangkok|phuket", [10, 12], 30000, 23000],
  VN: ["🇻🇳", "Vietnam", "vietnam|hanoi|saigon", [10, 12], 32000, 25000],
  ID: ["🇮🇩", "Endonezya (Bali)", "bali|endonezya|indonesia", [10, 12, 14], 38000, 30000],
  ES: ["🇪🇸", "İspanya", "ispanya|spain|madrid|barcelona|barselona", [5, 7], 9000, 6500],
  IT: ["🇮🇹", "İtalya", "italya|italy|roma|rome|milan|venedik|venice", [5, 7], 8000, 6000]
};
const DEPO = "arslanlife_ucak", KAPANAN = "arslanlife_ucak_kapanan";
let veri = null, okundu = 0, yenile = () => {};
export const avKancasi = (f) => { yenile = f; };

const oku = () => { if (!veri) try { veri = JSON.parse(localStorage.getItem(DEPO)) || {}; } catch { veri = {}; } return veri; };
export async function avTazele(zorla = false) {
  if (!zorla && Date.now() - okundu < 10 * 60000) return;
  okundu = Date.now();
  const d = await radarOku("ucak-av").catch(() => null);
  if (!d?.t) { okundu = 0; return; }
  veri = d;
  try { localStorage.setItem(DEPO, JSON.stringify(d)); } catch {}
  avKartiCiz();
  yenile();
}

const kayitlar = () => (state.shared.ucakAv ||= []);
const varsayilan = (ulke) => ({ id: `av-${ulke}`, tip: "av", ulke, kalkis: ["IST", "ESB"], geceler: [...ULKE[ulke][3]], iyi: ULKE[ulke][4], hemen: ULKE[ulke][5] });
const tumAvlar = () => { const l = kayitlar().filter(x => x.tip === "av"); return l.length ? l : ["JP", "KR"].map(varsayilan); };
export const avlar = () => tumAvlar().filter(x => !x.deleted && ULKE[x.ulke]);
function kaydet(kayit) {
  const l = kayitlar();
  // İlk değişiklikte varsayılan avlar da yazılır, yoksa biri düzenlenince öteki kaybolur.
  if (!l.some(x => x.tip === "av")) l.push(...tumAvlar().map(x => ({ ...x, updatedAt: Date.now() })));
  const i = l.findIndex(x => x.id === kayit.id), yeni = { ...kayit, updatedAt: Date.now() };
  if (i >= 0) l[i] = yeni; else l.push(yeni);
  saveLocal(); pushSharedToCloud(); yenile(); avKartiCiz();
}
const avBul = (id) => tumAvlar().find(x => x.id === id);

const tl = (n) => `${Math.round(n).toLocaleString("tr-TR")} TL`;
const gun = (g) => new Date(`${g}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
const say = (n) => String(n).replace(".", ",");
const izinSozu = (x) => (x.izin == null ? "" : `İzin ${say(x.izin)} gün${x.zorunlu ? ` (${say(x.zorunlu)} zaten zorunlu)` : ""}`);
const guvenliAdres = (u) => (/^https:\/\//.test(u || "") ? e(u) : "");
const dugme = (x, yazi = x.donusUcus?.length ? "Bu uçuşu satın al" : "Uçuşları gör") => (guvenliAdres(x.url) ? `<a class="btn btn-sm btn-green" style="display:block;text-align:center;margin-top:8px;text-decoration:none;" href="${guvenliAdres(x.url)}" target="_blank" rel="noopener">${yazi}</a>` : "");
const bilgi = (x) => [x.sehir, `${gun(x.gidis)} - ${gun(x.donus)}`, x.kaynak === "doğrulandı" ? `${x.havayolu || ""} ${x.aktarma ? "1 aktarma" : "aktarmasız"}`.trim() : "henüz doğrulanmadı", x.bagaj, izinSozu(x)].filter(Boolean).map(e).join(" · ");

function cizgi(seri, sinir) {
  if (!seri || seri.length < 2) return "";
  const f = seri.map(s => s.f), alt = Math.min(...f, sinir), ust = Math.max(...f, sinir), y = (v) => (44 - ((v - alt) / (ust - alt || 1)) * 40).toFixed(1);
  const n = f.map((v, i) => `${((i / (f.length - 1)) * 300).toFixed(1)},${y(v)}`).join(" ");
  const son30 = Math.min(...f.slice(-30));
  return `<svg viewBox="0 0 300 48" preserveAspectRatio="none" style="width:100%;height:48px;margin-top:8px;" role="img" aria-label="Fiyat grafiği"><line x1="0" x2="300" y1="${y(sinir)}" y2="${y(sinir)}" stroke="var(--green)" stroke-dasharray="4 4"/><polyline points="${n}" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><div class="muted" style="font-size:12px;">Son 30 günün en düşüğü ${tl(son30)} · kesik çizgi sınırın</div>`;
}

function avKutusu(av) {
  const [bayrak, ad] = ULKE[av.ulke], d = oku().avlar?.[av.id] || {}, l = d.teklif || [], x = l[0];
  const yargi = !x ? "" : x.fiyat <= av.hemen ? "Hemen al" : x.fiyat <= av.iyi ? "Sınırın altında, al" : x.fiyat <= av.iyi * 1.1 ? "Sınıra yakın" : "Bekle";
  const chip = (dizi, v, yazi, is) => `<div class="chip ${dizi.includes(v) ? "active" : ""}" onclick="${is}">${yazi}</div>`;
  return `<div class="card" data-kayit="av-${av.ulke}">
    <div class="row"><b>${bayrak} ${ad}${av.durdu ? " (durduruldu)" : ""}</b><span class="muted" style="font-size:12px;">sınır ${tl(av.iyi)}</span></div>
    ${x ? `<div class="row" style="margin-top:6px;"><span style="font-size:22px;font-weight:700;${x.fiyat <= av.iyi ? "color:var(--green);" : ""}">${tl(x.fiyat)}</span><span class="badge ${x.fiyat <= av.iyi ? "" : "amber"}">${yargi}</span></div>
      <div class="muted" style="font-size:12px;">kişi başı · ${bilgi(x)}</div>${dugme(x)}` : `<div class="muted" style="margin-top:6px;">Henüz fiyat yok.</div>`}
    ${cizgi(d.seri, av.iyi)}
    ${l.length > 1 ? `<details style="margin-top:8px;"><summary class="muted">Öteki tarihler (${l.length - 1})</summary>${l.slice(1, 6).map(y => `<div class="row" style="margin-top:8px;"><div style="min-width:0;"><b>${tl(y.fiyat)}</b><div class="muted" style="font-size:12px;">${bilgi(y)}</div></div>${guvenliAdres(y.url) ? `<a class="btn btn-xs btn-ghost" href="${guvenliAdres(y.url)}" target="_blank" rel="noopener">Aç</a>` : ""}</div>`).join("")}</details>` : ""}
    <details style="margin-top:8px;"><summary class="muted">Ayarla</summary>
      <div class="chip-row" style="margin-top:8px;">${[["IST", "İstanbul"], ["ESB", "Ankara"]].map(([k, y]) => chip(av.kalkis, k, y, `avSec('${av.id}','kalkis','${k}')`)).join("")}</div>
      <div class="chip-row">${(av.ulke === "ES" || av.ulke === "IT" ? [5, 7, 9] : [10, 12, 14]).map(n => chip(av.geceler, n, `${n} gece`, `avSec('${av.id}','geceler',${n})`)).join("")}</div>
      <div class="grid-2" style="gap:8px;"><label class="muted">İyi fiyat<input type="number" inputmode="numeric" value="${av.iyi}" onchange="avEsik('${av.id}','iyi',this.value)" /></label><label class="muted">Hemen al<input type="number" inputmode="numeric" value="${av.hemen}" onchange="avEsik('${av.id}','hemen',this.value)" /></label></div>
      <div class="row" style="gap:8px;"><button class="btn btn-xs btn-ghost" onclick="avDurdur('${av.id}')">${av.durdu ? "Devam et" : "Durdur"}</button><button class="btn btn-xs btn-ghost" onclick="avSil('${av.id}')">Avı sil</button></div>
    </details></div>`;
}

// "12.03, 20.05, 02.08-06.08" biçimi; yıl yazılmazsa 2027.
export function gunleriOku(yazi) {
  const l = new Set(), tek = (s) => { const m = String(s).trim().match(/^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/); if (!m) return null; const d = new Date(Date.UTC(+(m[3] || 2027), m[2] - 1, +m[1])); return d.getUTCDate() === +m[1] ? d : null; };
  for (const parca of String(yazi).split(",")) {
    const [a, b] = parca.split("-").map(tek);
    if (!a) continue;
    for (let d = a, i = 0; d <= (b || a) && i < 31; d = new Date(+d + 86400000), i++) l.add(d.toISOString().slice(0, 10));
  }
  return [...l].sort();
}
const gunleriYaz = (l) => l.map(g => `${g.slice(8)}.${g.slice(5, 7)}${g.startsWith("2027") ? "" : "." + g.slice(0, 4)}`).join(", ");

export function avHtml() {
  avTazele();
  const d = oku(), l = avlar(), takvim = kayitlar().find(x => x.tip === "takvim"), ay = d.kullanim?.[todayISO().slice(0, 7)] || {};
  const eksik = Object.keys(ULKE).filter(u => !l.some(a => a.ulke === u));
  const sure = d.t ? Math.max(0, Math.round((Date.now() - d.t) / 60000)) : null;
  return `<div class="muted" style="font-size:12px;margin-bottom:8px;">${d.t ? `Son tarama ${sure < 90 ? `${sure} dakika` : `${Math.round(sure / 60)} saat`} önce · bu ay ${ay.serp || 0}/250 SerpApi, ${ay.has || 0}/66 HasData, ${ay.fp || 0}/50 FlightPowers, ${ay.apify || 0}/34 Apify` : "Henüz tarama yapılmadı. Arama anahtarları eklenince iki saatte bir bakılır."}</div>
    ${l.map(avKutusu).join("")}
    ${d.iki?.gidis > todayISO() ? `<div class="card"><b>🔁 İki ülke tek gezi</b><div style="margin-top:6px;">${e(d.iki.gidisUlke)} gidiş, ${e(d.iki.donusUlke)} dönüş</div><div style="font-size:20px;font-weight:700;">${tl(d.iki.fiyat)}</div><div class="muted" style="font-size:12px;">kişi başı · ${gun(d.iki.gidis)} - ${gun(d.iki.donus)} · aradaki uçuş ayrı</div>${dugme(d.iki, "Aç")}</div>` : ""}
    ${d.surpriz?.length ? `<div class="card"><b>🎁 Sürpriz fırsatlar</b>${d.surpriz.map(s => `<div class="row" style="margin-top:8px;"><div><b>${e(s.ad)}</b> <span class="muted">${e(s.ulke)}</span><div class="muted" style="font-size:12px;">${tl(s.fiyat)} kişi başı · %${s.indirim} ucuz</div></div>${guvenliAdres(s.url) ? `<a class="btn btn-xs btn-ghost" href="${guvenliAdres(s.url)}" target="_blank" rel="noopener">Aç</a>` : ""}</div>`).join("")}</div>` : ""}
    ${eksik.length ? `<div class="card"><div style="font-weight:700;margin-bottom:8px;">+ Ülke ekle</div><div class="chip-row">${eksik.map(u => `<div class="chip" onclick="avEkle('${u}')">${ULKE[u][0]} ${ULKE[u][1]}</div>`).join("")}</div></div>` : ""}
    <div class="card"><details><summary><b>🗓️ İzin takvimi</b></summary><div class="muted" style="font-size:12px;margin:8px 0;">Resmî ve dinî tatiller 2027 için hazır. İşyerinin izinden saydığı köprü ve kapanış günlerini yaz; yeni fiyatlardaki izin günü buna göre çıkar.</div>
      <input id="avGunler" placeholder="12.03, 20.05, 02.08-06.08" value="${e(gunleriYaz(takvim?.isyeri || []))}" /><button class="btn btn-sm btn-cyan" style="width:100%;" onclick="avTakvimKaydet()">Kaydet</button></details></div>
    <div class="card"><details><summary><b>📬 Uyarı e-postalarını oku</b></summary><ol class="muted" style="font-size:13px;padding-left:18px;"><li>Google Flights'ta rotayı açıp <b>Track prices</b> düğmesini aç. İstersen secretflying.com/alerts adresine de üye ol.</li><li>Aşağıdaki betiği kopyala, bilgisayarda <b>script.google.com</b> üzerinde <b>New project</b> içine yapıştır.</li><li>Üstte <b>kur</b> seçiliyken <b>Run</b> de ve izin ver.</li></ol>
      ${kapiAcik() ? `<button class="btn btn-sm btn-purple" style="width:100%;" onclick="avBetik()">📋 Betiği kopyala</button>` : `<button class="btn btn-sm btn-purple" style="width:100%;" onclick="kkPanel('jarviskapi')">Önce Telefonda JARVIS'i aç</button>`}</details></div>`;
}

const betik = () => `// ArslanLife uçak uyarıları. 10 dakikada bir yalnız aşağıdaki göndericilere bakar; başlık ve ilk satırlar gider.
var ADRES = "${kapiAdres("/ucak")}";
var SOZLER = "${avlar().map(a => ULKE[a.ulke][2]).join("|")}";
function kur() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("bak").timeBased().everyMinutes(10).create();
  bak();
}
function bak() {
  var kasa = PropertiesService.getUserProperties(), biten = JSON.parse(kasa.getProperty("biten") || "[]"), l = [];
  GmailApp.search("newer_than:2d from:(noreply-travel@google.com OR secretflying.com OR thy.com OR turkishairlines.com OR flypgs.com OR ajet.com)", 0, 25).forEach(function (k) {
    k.getMessages().forEach(function (m) { if (biten.indexOf(m.getId()) < 0 && new Date() - m.getDate() < 2 * 86400000) l.push(m); });
  });
  l = l.slice(0, 10);
  if (!l.length) return;
  var govde = { sozler: SOZLER, l: l.map(function (m) { return { id: m.getId(), kimden: m.getFrom(), konu: m.getSubject(), metin: m.getPlainBody().slice(0, 3000) }; }) };
  var c = UrlFetchApp.fetch(ADRES, { method: "post", contentType: "text/plain", payload: JSON.stringify(govde), muteHttpExceptions: true });
  if (c.getResponseCode() === 200 && c.getContentText() === "tamam") kasa.setProperty("biten", JSON.stringify(biten.concat(l.map(function (m) { return m.getId(); })).slice(-300)));
}
`;

// Kampanya e-postası gelen ülke bir gün boyunca daha sık taranır (js/jarvis-kapi.js çağırır).
export function avIvedi(sozler) {
  for (const av of avlar()) if (new RegExp(ULKE[av.ulke][2], "i").test(sozler)) kaydet({ ...av, ivedi: Date.now() });
}

export function avKartiCiz() {
  const kutu = document.getElementById("avKart");
  if (!kutu) return;
  const d = oku();
  let kapanan = [];
  try { kapanan = JSON.parse(localStorage.getItem(KAPANAN)) || []; } catch {}
  const dusen = avlar().filter(a => !a.durdu).flatMap(a => (d.avlar?.[a.id]?.teklif || []).filter(x => x.kaynak === "doğrulandı" && x.fiyat <= a.iyi && x.gidis > todayISO() && Date.now() / 1000 - x.t < 2 * 86400).slice(0, 1).map(x => ({ a, x, k: `${a.id}|${x.gidis}|${x.fiyat}` }))).filter(o => !kapanan.includes(o.k));
  kutu.innerHTML = dusen.map(({ a, x, k }) => `<div class="card" style="border-color:var(--green);">
    <div class="row"><b style="color:var(--green);">✈️ Beklediğiniz bilet düştü</b><button class="btn btn-xs btn-ghost" title="Kapat" onclick="avKapat('${e(k)}')">✕</button></div>
    <div style="margin-top:4px;">${ULKE[a.ulke][0]} ${e(x.sehir || ULKE[a.ulke][1])} · ${gun(x.gidis)} - ${gun(x.donus)}</div>
    <div style="font-size:22px;font-weight:700;">${tl(x.fiyat)}</div><div class="muted" style="font-size:12px;">kişi başı · 2 kişi ${tl(x.fiyat * 2)} · ${e(izinSozu(x))}</div>${dugme(x)}
    <div class="row" style="justify-content:flex-start;align-items:flex-end;gap:8px;margin-top:8px;" role="button" onclick="avAc()"><img src="kedi/luna-tostum-0.webp" alt="Luna" style="width:56px;" /><span class="muted">${x.fiyat <= a.hemen ? "Bu fiyat beklemez. Ben olsam hemen alırdım." : `${e(ULKE[a.ulke][1])} bileti düşmüş. Valizde bana da yer var mı?`}</span></div></div>`).join("");
}

Object.assign(window, {
  avSec(id, alan, v) { const a = avBul(id), l = a[alan].includes(v) ? a[alan].filter(x => x !== v) : [...a[alan], v]; if (l.length) kaydet({ ...a, [alan]: l.sort((x, y) => (x > y ? 1 : -1)) }); },
  avEsik(id, alan, v) { const n = Math.round(Number(v)); if (n > 0) kaydet({ ...avBul(id), [alan]: n }); },
  avDurdur(id) { const a = avBul(id); kaydet({ ...a, durdu: !a.durdu }); },
  avSil(id) { const a = avBul(id); kaydet({ ...a, deleted: true }); showToast("Av silindi.", { undoLabel: "Geri Al", onUndo: () => kaydet({ ...a, deleted: false }) }); },
  avEkle(ulke) { const eski = kayitlar().find(x => x.id === `av-${ulke}`); kaydet({ ...(eski || varsayilan(ulke)), deleted: false }); },
  avTakvimKaydet() { const isyeri = gunleriOku(document.getElementById("avGunler")?.value || ""); document.activeElement?.blur(); kaydet({ id: "takvim", tip: "takvim", isyeri }); showToast(`${isyeri.length} gün kaydedildi.`, { type: "success" }); },
  async avBetik() { try { await navigator.clipboard.writeText(betik()); showToast("📋 Kopyalandı", { type: "success" }); } catch { showToast("Kopyalanamadı, yeniden dokun."); } },
  avKapat(k) { let l = []; try { l = JSON.parse(localStorage.getItem(KAPANAN)) || []; } catch {} localStorage.setItem(KAPANAN, JSON.stringify([...l, k].slice(-40))); avKartiCiz(); },
  avAc() { window.openApp("seyahat"); window.setSeyahatTab("av"); }
});
