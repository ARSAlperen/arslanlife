// Evin sürprizleri: kedilerin hafızası, nadir ziyaretçiler ve albümü, bahçedeki kapak, evin yıllık filmi.
// Bahçedeki kapağın neyle açıldığını ve içinde ne olduğunu kişiye önceden söyleme; sürpriz olması istendi.
// shared.ziyaret [{ id: tür, updatedAt, ilk, kez, son }], shared.sir [{ id: "bodrum", updatedAt, bas, acildi }]
// Film kareleri radar/film_<yıl-ay> { g: { "22": {…} } } belgelerindedir, günde bir kare.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=8.43.0";
import { pushSharedToCloud, radarOku, radarYaz, ortakHazir } from "./firebase.js?v=8.43.0";
import { showToast } from "./ui.js?v=8.43.0";
import { panelEkle } from "./panel.js?v=8.43.0";
import { sehirOku } from "./sehir.js?v=8.43.0";
import { getPregnancyProgress } from "./gebelik.js?v=8.43.0";
import { kedi, evCiz, yagis, OLAY, olayCiz } from "./ev-cizim.js?v=8.43.0";

const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted), el = (id) => document.getElementById(id);
const oku = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const ortakEkle = (ad, x) => { state.shared[ad] = [...(Array.isArray(state.shared[ad]) ? state.shared[ad] : []).filter(y => y?.id !== x.id), { ...x, updatedAt: Date.now() }]; saveLocal(); pushSharedToCloud(true); };
const yerelIso = (ms) => new Date(ms).toLocaleDateString("sv-SE"), gunFark = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const karma = (s) => [...s].reduce((t, c) => Math.imul(t ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261) / 4294967296;

// ---- kedi hafızası: söylenenle sonra yapılanı eşleştirir; yalnız bu telefonda durur ----
const ANI = "arslanlife_ani", HAL = [[/yorgun|bitkin|hâlsiz|halsiz|pert/i, "yorgunum"], [/uykusuz|uyuyamad/i, "uykusuzum"], [/üşen|canım istemi|hiç hâlim|hiç halim/i, "canım istemiyor"]];
const DE = ["pazar da", "pazartesi de", "salı da", "çarşamba da", "perşembe de", "cuma da", "cumartesi de"];
function anilar() {
  const a = oku(ANI), l = a.l || [], son = a.son || 0;
  let yeni = son;
  (state.jarvis?.messages || []).forEach(m => {
    if (m?.role !== "user" || !(m.ts > son)) return;
    yeni = Math.max(yeni, m.ts);
    const h = HAL.find(([r]) => r.test(m.text || "")), g = yerelIso(m.ts);
    if (h && !/değil/i.test(m.text) && !l.some(x => x.g === g)) l.push({ g, k: h[1] });
  });
  if (yeni !== son) yaz(ANI, { son: yeni, l: l.slice(-60) });
  return l;
}
function sonraNeOldu(g) {
  const ertesi = yerelIso(Date.parse(`${g}T12:00:00`) + 86400000), nazik = state.config.profile === "zeynep" && state.shared.pregnancy?.startDate;
  const s = canli(state.spor.history).find(x => x.date === g || x.date === ertesi);
  if (s) return s.prs?.length && !nazik ? "sonra rekor kırdın" : "sonra kalkıp sporunu yaptın";
  const n = canli(state.shared.gorev?.[g]).filter(x => x.done).length;
  return n >= 3 ? `sonra ${n} işi bitirdin` : "";
}
// { soz, onemli } ya da null. Bugün aynı hâl söylendiyse önemlidir.
export function kediAnisi() {
  const b = todayISO(), l = anilar(), bugun = l.find(x => x.g === b);
  for (const x of [...l].reverse()) {
    const f = gunFark(x.g, b);
    if (f < 2 || (bugun && x.k !== bugun.k)) continue;
    const ne = sonraNeOldu(x.g);
    if (!ne || (!bugun && f % 7 !== 0)) continue;
    const zaman = f < 14 ? `${f < 7 ? "" : "Geçen "}${DE[new Date(`${x.g}T12:00:00`).getDay()]}` : `${Math.round(f / 7)} hafta önce de`;
    return { onemli: Boolean(bugun), soz: `${zaman.charAt(0).toLocaleUpperCase("tr-TR")}${zaman.slice(1)} "${x.k}" demiştin, ${ne}. Ben unutmam.` };
  }
  const y = canli(state.shared.dunya).filter(x => x.tur === "yapildi" && x.tarih).map(x => ({ ...x, f: gunFark(x.tarih, b) })).find(x => [7, 30, 100, 365].includes(x.f));
  return y ? { onemli: false, soz: `Tam ${y.f === 7 ? "bir hafta" : y.f === 365 ? "bir yıl" : `${y.f} gün`} önce ${String(y.yemek).slice(0, 40)} yapmıştınız. Kırıntısını hâlâ arıyorum.` } : null;
}

// ---- nadir ziyaretçiler: tarihten seçilir, iki telefonda aynı gün gelir ----
const gozler = (x, y, r, ic = "#111") => `<circle cx="${-x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${-x}" cy="${y}" r="${r * 0.5}" fill="${ic}"/><circle cx="${x}" cy="${y}" r="${r * 0.5}" fill="${ic}"/>`;
const ZIYARET = {
  baykus: { ad: "Baykuş", yer: [24, 276], sans: 0.2, saat: (s) => s >= 20 || s < 3, soz: "Hu. Işık açık, uyku yok. Not aldım.", ciz: `<path d="M-13 0Q-16 -30 0 -31Q16 -30 13 0Z" fill="#8a5a34"/><path d="M-12 -26L-14 -36L-4 -30M12 -26L14 -36L4 -30" fill="#8a5a34"/><ellipse cy="-9" rx="8" ry="9" fill="#e3c39a"/>${gozler(5, -21, 5, "#f59e0b")}<path d="M-2 -18H2L0 -13Z" fill="#f59e0b"/><path d="M-4 0v3M4 0v3" stroke="#f59e0b" stroke-width="2"/>` },
  kirpi: { ad: "Kirpi", yer: [72, 344], sans: 0.16, saat: (s) => s >= 17 && s < 24, soz: "Geçiyordum. Kucak teklif etmeyin, pişman olursunuz.", ciz: `<path d="M-17 0L-19 -6L-14 -7L-15 -13L-9 -12L-8 -18L-2 -15L2 -20L6 -14L11 -15L11 -8L14 0Z" fill="#6b4a30"/><path d="M8 0Q8 -10 15 -9Q22 -6 23 -2Q18 1 8 0Z" fill="#e3c39a"/><circle cx="23" cy="-2.5" r="1.8" fill="#111"/><circle cx="15" cy="-5" r="1.4" fill="#111"/><path d="M-10 0v2M4 0v2" stroke="#e3c39a" stroke-width="3"/>` },
  sincap: { ad: "Sincap", yer: [40, 338], sans: 0.13, saat: (s) => s >= 8 && s < 17, soz: "Cevizi buraya gömmüştüm. Bu evi ne ara yaptınız?", ciz: `<path d="M-6 0Q-24 -4 -20 -22Q-16 -32 -8 -26Q-14 -20 -4 -8Z" fill="#c2561c"/><path d="M-6 0Q-8 -18 3 -18Q11 -14 8 0Z" fill="#d9692a"/><circle cx="6" cy="-20" r="7" fill="#d9692a"/><path d="M2 -26L3 -31L7 -27" fill="#d9692a"/><circle cx="9" cy="-21" r="1.5" fill="#111"/><circle cx="11" cy="-10" r="3.5" fill="#7a4a2c"/><ellipse cx="4" cy="-6" rx="3.5" ry="5" fill="#fbe3c8"/>` },
  tilki: { ad: "Tilki", yer: [336, 346], sans: 0.06, saat: (s) => s >= 21 || s < 5, soz: "Beni görmediniz. Ben de o mamayı görmedim.", ciz: `<path d="M12 0Q34 -2 34 -18Q22 -18 10 -8Z" fill="#e8702a"/><path d="M34 -18Q27 -18 25 -13L33 -9Z" fill="#fff"/><path d="M-8 0Q-10 -20 2 -20Q14 -18 14 0Z" fill="#e8702a"/><path d="M-14 -32L-12 -43L-5 -36H3L10 -43L12 -32L-1 -16Z" fill="#e8702a"/><path d="M-14 -32L-1 -16L-4 -28ZM12 -32L-1 -16L2 -28Z" fill="#fff"/><circle cx="-6" cy="-29" r="1.7" fill="#111"/><circle cx="4" cy="-29" r="1.7" fill="#111"/><circle cx="-1" cy="-17" r="2" fill="#111"/>` },
  ufo: { ad: "UFO", yer: [48, 112], sans: 0.022, saat: (s) => s >= 21 || s < 4, soz: "Bip. Kedilerinizi lideriniz sandık. Haklıymışız.", ciz: `<path d="M-10 4L-24 54H24L10 4Z" fill="#a7f3d0" opacity=".35"/><path d="M-12 -4Q-12 -18 0 -18Q12 -18 12 -4Z" fill="#bae6fd"/><ellipse cy="-9" rx="4" ry="5" fill="#4ade80"/><circle cx="-1.5" cy="-10" r="1.2"/><circle cx="1.5" cy="-10" r="1.2"/><ellipse rx="26" ry="7" fill="#94a3b8"/><g class="yu-parla" fill="#fde047"><circle cx="-16" cy="1" r="2"/><circle cx="-5" cy="3.5" r="2"/><circle cx="6" cy="3.5" r="2"/><circle cx="16" cy="1" r="2"/></g>` },
  leylek: { ad: "Leylek", yer: [344, 136], sans: 0.5, ne: () => { const g = state.shared.pregnancy?.startDate ? getPregnancyProgress() : null; return Boolean(g && g.remainingDays > 0 && g.remainingDays <= 14); }, saat: (s) => s >= 8 && s < 20, soz: "Adres doğru mu? Paket yakında yola çıkıyor.", ciz: `<path d="M-3 0V-14M3 0V-14" stroke="#ef4444" stroke-width="1.8"/><ellipse cy="-20" rx="13" ry="8" fill="#fff"/><path d="M6 -20Q18 -20 16 -13Q8 -12 2 -16Z" fill="#1f2937"/><path d="M-10 -22Q-16 -30 -12 -38" stroke="#fff" stroke-width="5" fill="none"/><circle cx="-12" cy="-40" r="5" fill="#fff"/><path d="M-16 -41L-32 -37L-16 -37Z" fill="#ef4444"/><circle cx="-13" cy="-41" r="1.2"/><path d="M-32 -37Q-40 -30 -36 -22Q-30 -18 -26 -24Q-26 -32 -32 -37Z" fill="#93c5fd"/>` }
};
export function gelen() {
  const d = new Date(), s = d.getHours(), gece = yerelIso(d.getTime() - (s < 5 ? 86400000 : 0)); // gece yarısından sonrası aynı ziyaret sayılır
  return Object.keys(ZIYARET).reverse().find(k => ZIYARET[k].saat(s) && (!ZIYARET[k].ne || ZIYARET[k].ne()) && karma(`${gece}|${k}`) < ZIYARET[k].sans) || "";
}
const album = () => canli(state.shared.ziyaret);
export function ziyaretci(k) {
  const x = album().find(y => y.id === k), b = todayISO();
  if (x?.son !== b) ortakEkle("ziyaret", { id: k, ilk: x?.ilk || b, kez: (x?.kez || 0) + 1, son: b });
  showToast(x ? `${ZIYARET[k].ad}: "${ZIYARET[k].soz}"` : `📒 Albüme girdi: ${ZIYARET[k].ad}!`, { type: x ? "info" : "success", duration: 5000 });
  window.kkCiz();
  if (!x) window.kkPanel("ziyaretalbumu");
}
panelEkle("ziyaretalbumu", () => {
  const a = album(), l = Object.entries(ZIYARET);
  return { ad: "📒 Ziyaretçi albümü", ic: `<p class="eh-soz">${a.length ? `${a.length} ziyaretçi görüldü.` : "Henüz kimse uğramadı."} Evin çevresine arada bir bak, gördüğüne dokun.</p><div class="zy">${l.map(([k, z]) => { const x = a.find(y => y.id === k); return `<div class="${x ? "" : "gizli"}"><svg viewBox="-42 -46 84 54">${x ? z.ciz : `<text text-anchor="middle" y="-6" font-size="34" font-weight="900" fill="#475569">?</text>`}</svg><b>${x ? z.ad : "Bilinmiyor"}</b>${x ? `<small>${x.kez} kez, ilk ${new Date(`${x.ilk}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}</small>` : ""}</div>`; }).join("")}</div>` };
});

// ---- bahçedeki kapak ----
const HEDEF = 350;
const emek = () => { const s = sehirOku(); return (s.a + s.z) * 3 + s.kitap * 6 + s.film * 2 + s.is + canli(state.shared.dunya).filter(x => x.tur === "yapildi").length * 4; };
const kapakKaydi = () => canli(state.shared.sir).find(x => x.id === "bodrum");
export function bodrumBak() {
  if (!ortakHazir()) return;
  const k = kapakKaydi();
  if (!k) ortakEkle("sir", { id: "bodrum", bas: emek(), acildi: "" });
  else if (!k.acildi && emek() - k.bas >= HEDEF) ortakEkle("sir", { ...k, acildi: todayISO() });
}
// 0 sessiz, 1 ses, 2 ışık, 3 açık
export function kapakDurumu() { const k = kapakKaydi(); return !k ? 0 : k.acildi ? 3 : Math.max(0, Math.min(2, Math.floor((emek() - k.bas) / HEDEF * 3))); }
const kapak = (d) => `<g role="button" aria-label="Bahçedeki kapak" onclick="event.stopPropagation();bodrumDokun()"><path d="M266 350L272 337H306L312 350Z" fill="#5b4636"/>${d === 3 ? `<path d="M271 349L275 340H303L307 349Z" fill="#fde047" class="yu-parla"/><path d="M275 340L266 326L262 338L271 349ZM303 340L312 326L316 338L307 349Z" fill="#8a5a34" stroke="#5b4636"/>` : `<path d="M271 349L275 339H288.5V349ZM289.5 339H303L307 349H289.5Z" fill="#8a5a34"/><rect x="285.5" y="342" width="7" height="5.5" rx="1" fill="#fbbf24"/><path d="M287 342V340Q289 337.5 291 340V342" fill="none" stroke="#fbbf24" stroke-width="1.3"/>${d === 2 ? `<path d="M271 349.5H307M289 339V349" stroke="#fde047" stroke-width="1.5" class="yu-parla"/>` : ""}`}<rect x="258" y="324" width="62" height="28" fill="transparent"/></g>`;
export function bodrumDokun() {
  const d = kapakDurumu();
  if (d === 3) { yaz("arslanlife_bodrum", { gordu: 1 }); window.kkPanel("bodrum"); }
  else showToast(["🔒 Kilitli. Kediler başka yere bakıyor.", "🔒 Kilitli. Aşağıdan tıkırtı geliyor.", "🔒 Kilitli. Aralıktan ışık sızıyor!"][d], { duration: 3500 });
}
const NE = ["Battaniyeden kale", "Mum ışığında makarna", "Pijama sineması", "Eski fotoğraflara bakma", "Balkonda sıcak çikolata", "Şarkıyı üç notada bil", "Birbirini gözün kapalı çiz", "Oğlunuza mektup", "Yeni bir tatlı denemesi", "Kutu oyunu turnuvası", "Kısa gece yürüyüşü", "Salonda yavaş dans"], KURAL = ["telefonlar çekmecede", "yalnız fısıltıyla", "kaybeden kahve yapar", "müziği öbürü seçer", "ışıklar kısık", "ikiniz de aynı renk giyer", "kediler hakem", "her cümle kafiyeli", "ilk gülen bulaşığa", "bir fotoğrafla biter"];
let cekilen = null, disko = false;
const ussu = () => `<svg class="yu-svg" viewBox="0 0 390 250" role="img" aria-label="Kedilerin gizli üssü"><rect width="390" height="250" fill="#1c1535"/><path d="M0 205H390V250H0Z" fill="#33265c"/><path d="M0 0H390V14H0Z" fill="#120d24"/>${disko ? [["#f43f5e", 60], ["#22d3ee", 195], ["#fde047", 330]].map(([r, x], i) => `<path class="yu-ampul" style="animation-delay:${i * 0.4}s" d="M195 40L${x - 60} 250H${x + 60}Z" fill="${r}" opacity=".35"/>`).join("") : ""}<path d="M195 0V26" stroke="#94a3b8" stroke-width="2"/><circle cx="195" cy="40" r="15" fill="#cbd5e1"/><path d="M181 36H209M181 44H209M190 26V54M200 26V54" stroke="#64748b"/>
<rect x="18" y="38" width="112" height="66" rx="5" fill="#0b1022" stroke="#475569" stroke-width="4"/><path d="M26 92L44 70L62 82L84 54L122 60" fill="none" stroke="#34d399" stroke-width="3"/><text x="74" y="52" text-anchor="middle" font-size="9" font-weight="800" fill="#34d399">MAMA ENDEKSİ</text><rect x="258" y="34" width="116" height="74" fill="#b08a5a" stroke="#6b4a30" stroke-width="4"/><g fill="#fff7e6"><path d="M268 44h24v18h-24ZM304 50h24v18h-24ZM340 42h24v18h-24ZM284 78h24v18h-24ZM326 80h24v18h-24Z"/></g><path d="M280 53L316 59L352 51L338 89L296 87Z" fill="none" stroke="#ef4444" stroke-width="1.8"/><text x="280" y="57" text-anchor="middle" font-size="10">🐦</text><text x="316" y="63" text-anchor="middle" font-size="10">🧹</text><text x="352" y="55" text-anchor="middle" font-size="10">🥫</text><text x="296" y="91" text-anchor="middle" font-size="10">📦</text><text x="338" y="93" text-anchor="middle" font-size="10">🛋️</text>
<path d="M20 206V160H370V206Z" fill="#4c3d8f"/><path d="M12 160H378" stroke="#7c6bd0" stroke-width="7" stroke-linecap="round"/><g class="yu-ampul"><circle cx="60" cy="182" r="6" fill="#f43f5e"/><circle cx="84" cy="182" r="6" fill="#fde047"/><circle cx="108" cy="182" r="6" fill="#34d399"/></g><g class="${disko ? "yu-dans" : ""}">${kedi("luna-otur", 150, 160, 100)}</g><g class="${disko ? "yu-dans iki" : ""}">${kedi("ra-otur", 244, 160, 104)}</g></svg>`;
panelEkle("bodrum", () => ({ ad: "🐾 Kedilerin gizli üssü", ic: `<div class="ro-sayfa">${ussu()}</div><p class="eh-soz">“Buldunuz demek. Tamam, siz de üyesiniz. Şifre: mama.”</p>${cekilen ? `<div class="kk-kart eh-not">${escapeHtml(cekilen)}</div>` : ""}<div class="eh-dugme"><button class="kk-d dolu" onclick="bodrumKol()">🎰 Kader kolunu çek</button><button class="kk-d ${disko ? "dolu" : ""}" onclick="bodrumDisko()">🪩 Disko</button></div>${cekilen ? `<button class="kk-d tam" onclick="bodrumListeye()">+ Bugünün listesine ekle</button>` : ""}` }));
export function bodrumKol() {
  const r = (l) => l[Math.floor(Math.random() * l.length)];
  cekilen = `${r(NE)}, ${r(KURAL)}. Son sözü ${Math.random() < 0.5 ? profileDisplayName() : profileDisplayName(partnerProfileId())} söyler.`;
  window.kkPanel("bodrum");
}
export function bodrumDisko() { disko = !disko; window.kkPanel("bodrum"); }
export function bodrumListeye() {
  if (!cekilen) return;
  const id = Date.now(), g = (state.shared.gorev ||= {});
  (g[todayISO()] ||= []).push({ id, updatedAt: id, text: `🎰 ${cekilen}`, assignee: "İkimiz", done: false });
  cekilen = null;
  saveLocal();
  pushSharedToCloud(true);
  window.kkPanel("bodrum");
  showToast("Listeye eklendi.", { type: "success" });
}

// Evin çevresine çizilenler
export function sirCiz() {
  const k = gelen(), z = ZIYARET[k];
  return `${kapak(kapakDurumu())}${z ? `<g class="yu-yer" transform="translate(${z.yer[0]} ${z.yer[1]})"><g role="button" aria-label="${z.ad}" onclick="event.stopPropagation();ziyaretci('${k}')"><g class="yu-salin">${z.ciz}</g><rect x="-26" y="-44" width="52" height="50" fill="transparent"/></g></g>` : ""}`;
}
export function sirOlgu() {
  const d = kapakDurumu(), k = gelen(), a = kediAnisi();
  return { kapak: d, kapakYeni: d === 3 && !oku("arslanlife_bodrum").gordu, ziyaretci: k && album().find(x => x.id === k)?.son !== todayISO() ? ZIYARET[k].ad : "", ani: a?.soz || "", aniOnemli: Boolean(a?.onemli) };
}

// ---- evin filmi ----
const KARE = "arslanlife_film_kare";
let yaziliyor = false;
export async function kareSakla(v) {
  const b = todayISO();
  if (yaziliyor || oku(KARE).gun === b || !ortakHazir()) return;
  yaziliyor = true;
  try {
    const ad = `film_${b.slice(0, 7)}`, g = (await radarOku(ad))?.g || {}, e = v.esya || {}, h = v.hayat?.gun || {};
    if (!g[b.slice(8)]) {
      g[b.slice(8)] = { b: v.bulut || 0, k: v.kar ? 1 : 0, y: v.yagmur ? 1 : 0, r: v.birikim || 0, h: e.hafta ?? 99, s: e.spor || 0, t: e.kitap || 0, f: (e.film || []).map(x => x.ad.slice(0, 1)).join(""), m: (e.miknatis || []).slice(0, 6).join(","), p: e.bitki ? e.bitki.durum : 9, g: ["agac", "bayrak", "balon", "kalp", "cicek"].filter(k => h[k] === 1).join(","), z: h.yazi || "" };
      if (!await radarYaz(ad, { g })) return;
    }
    yaz(KARE, { gun: b });
  } finally { yaziliyor = false; }
}
let film = null;
function kareCiz(gun, k) {
  const d = { bulut: k.b, kar: k.k, yagmur: k.y, birikim: k.r, gece: false, camGok: k.b > 2 ? "#b9c8d8" : "#8fd0f5", lamba: {}, parlak: "", etiket: "", kisiler: [], oda: {}, hayat: { gun: k.g || k.z ? { ...Object.fromEntries((k.g || "").split(",").filter(Boolean).map(x => [x, 1])), yazi: k.z } : null }, esya: { hafta: k.h, spor: k.s, kitap: k.t, film: [...(k.f || "")].map(ad => ({ ad })), miknatis: (k.m || "").split(",").filter(Boolean), bitki: k.p === 9 ? null : { durum: k.p } } };
  const sec = (kim, disi) => { const l = OLAY.filter(x => x.kim === kim && x.oda !== "kat" && x.oda !== disi && !x.ne); return l[Math.floor(karma(gun + kim) * l.length)]; }, a = sec("luna"), c = sec("ra", a.oda);
  // Ana ekrandaki evle aynı kimlikleri taşımasın.
  return evCiz({ ...d, kediler: olayCiz(a) + olayCiz(c) }).replace(/\byu(Isik|Cati|Kiremit|Cizgi|Fayans|Tas|Kediler)\b/g, "fl$1").replace(/<\/svg>$/, `${yagis(k.k ? "kar" : k.y ? "yagmur" : "", 0.6)}</svg>`);
}
export async function filmAc() {
  film = { yukleniyor: 1, l: [], i: 0 };
  window.kkPanel("evfilmi");
  const b = todayISO(), yil = b.slice(5) < "01-15" ? Number(b.slice(0, 4)) - 1 : Number(b.slice(0, 4)), son = yil === Number(b.slice(0, 4)) ? Number(b.slice(5, 7)) : 12;
  const aylar = await Promise.all(Array.from({ length: son }, (_, i) => `${yil}-${String(i + 1).padStart(2, "0")}`).map(async a => [a, (await radarOku(`film_${a}`))?.g || {}]));
  film = { yil, i: 0, l: aylar.flatMap(([a, g]) => Object.keys(g).sort().map(x => [`${a}-${x}`, g[x]])) };
  window.kkPanel("evfilmi");
}
panelEkle("evfilmi", () => {
  const n = film?.l.length || 0;
  if (film?.yukleniyor) return { ad: "🎞️ Evin filmi", ic: `<div class="kk-tamam">Kareler toplanıyor…</div>` };
  if (!n) return { ad: "🎞️ Evin filmi", ic: `<p class="eh-soz">Her gün evden bir kare saklanıyor. Yıl sonunda hepsi bir dakikalık film olacak.</p>` };
  return { ad: `🎞️ ${film.yil} filmi`, ic: `<div class="ro-sayfa fl" id="flPerde">${kareCiz(...film.l[film.i])}</div><div class="fl-alt"><b id="flGun">${filmGunu(film.l[film.i][0])}</b><span>${n} kare</span></div><button class="kk-d dolu tam" onclick="filmOynat()">▶ Oynat</button><p class="eh-soz">Her gün bir kare ekleniyor. Yıl sonunda bir dakikalık film olur.</p>` };
});
const filmGunu = (g) => new Date(`${g}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
let oynuyor = 0;
export function filmOynat() {
  const no = ++oynuyor, sure = Math.max(165, Math.min(700, 60000 / film.l.length));
  film.i = 0;
  const adim = () => {
    const p = el("flPerde");
    if (!p || no !== oynuyor) return;
    const [g, k] = film.l[film.i];
    p.innerHTML = kareCiz(g, k);
    el("flGun").textContent = filmGunu(g);
    if (film.i < film.l.length - 1) { film.i++; setTimeout(adim, sure); }
  };
  adim();
}
