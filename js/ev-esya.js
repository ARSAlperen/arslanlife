// Emekle dolan ev: spor eşyaları, kitap sırtları, film afişleri, buzdolabı kapısı, fotoğraf çerçevesi, saksı, evin havası ve Luna'nın gerçek tuvalet anı.
// Çizim js/ev-cizim.js içindedir; burada yalnız sayılar, paneller ve kayıtlar durur.
// Fotoğraf: shared.cerceve [{ id, updatedAt, kim }] yalnız dizin; görüntü rooms/{oda}/radar/foto_<id> { v, k } belgesindedir (k: evdeki küçük boy).
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { pushSharedToCloud, radarOku, radarYaz } from "./firebase.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { sehirOku } from "./sehir.js?v=9.48.10";
import { dunyaSayi, bayrak, ulkeAdi } from "./dunya.js?v=9.48.10";
import { activePlants, getPlantAlerts } from "./bitki.js?v=9.48.10";
import { evVerisi, smartHomeYasi, lunaDurumu } from "./akilliev.js?v=9.48.10";
import { evKupa } from "./ps-kupa-veri.js?v=9.48.10";
import { postaBana, eseBildir } from "./jarvis-beyin.js?v=9.48.10";

const ben = () => state.config.profile || "alperen", es = () => profileDisplayName(partnerProfileId());
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const oku = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const kaydet = () => { saveLocal(); pushSharedToCloud(true); };

// ---- saksı: gerçek bitkilerin en susuzu ----
function susuz() {
  const u = getPlantAlerts().sort((a, b) => String(a.date).localeCompare(String(b.date)))[0], id = u?.git?.[2]?.replace("bitki-", "");
  return u ? { p: activePlants().find(x => String(x.id) === id), gec: u.urgent } : null;
}
export function evSula() {
  const p = susuz()?.p;
  if (!p) { window.openApp("akilliev"); window.setSmartHomeSubTab("bitkiler"); return; }
  const once = p.lastWatered || null, toprak = p.toprak || null;
  Object.assign(p, { lastWatered: todayISO(), toprak: null, updatedAt: Date.now() });
  kaydet();
  window.kkCiz();
  showToast(`💧 ${p.name} sulandı.`, { type: "success", duration: 6000, undoLabel: "Geri al", onUndo: () => { Object.assign(p, { lastWatered: once, toprak, updatedAt: Date.now() }); kaydet(); window.kkCiz(); } });
}

// ---- evin havası: yalnız üç saatten taze ölçüm ----
function hava() {
  const d = evVerisi().devices?.xiaomi, pm = d?.connected && !d.eski && (smartHomeYasi() ?? 9999) < 180 ? d.olcum?.pm25 : null;
  return pm == null ? { hava: "" } : { hava: pm > 35 ? "kirli" : pm <= 12 ? "temiz" : "", pm };
}

// ---- Luna gerçekten kum kabına gittiyse evdeki Luna da bir kez gider ----
const TUVALET = "arslanlife_luna_tuvalet";
export function lunaTuvalet() {
  const { son } = lunaDurumu();
  return son && Date.now() - son < 90 * 60000 && oku(TUVALET).son !== son ? son : 0;
}
export const lunaTuvaletBitti = (son) => yaz(TUVALET, { son });

// ---- buzdolabı kapısı ----
const urunler = () => Object.entries(state.shared.alisveris || {}).flatMap(([g, l]) => canli(l).filter(x => !x.done).map(x => ({ g, x })));
const yemekler = () => canli(state.shared.dunya).filter(x => x.tur === "yapildi");
panelEkle("buzdolabi", () => {
  const u = urunler(), n = postaBana(), m = Object.entries(dunyaSayi()), y = yemekler();
  return { ad: "🧊 Buzdolabının kapısı", ic: `${n.map(p => `<div class="bd-not" role="button" onclick="kkPanel('evposta')"><small>${escapeHtml(es())}</small>${escapeHtml(p.metin)}</div>`).join("")}
    <div class="kk-ekle"><input id="bdNot" maxlength="300" placeholder="${escapeHtml(es())} için not yapıştır" enterkeyhint="send" onkeydown="if(event.key==='Enter')evNotYaz()" /><button class="kk-d dolu" onclick="evNotYaz()">Yapıştır</button></div>
    <button class="kk-d tam" style="margin-top:10px;" onclick="kkPanel('miknatis')">🧲 Kelime mıknatısları</button>
    <div class="kk-alt">Alışveriş kâğıdı</div>${u.slice(0, 6).map(({ g, x }) => `<div class="kk-is"><button class="kk-kut" title="Alındı" onclick="kkAlindi('${escapeHtml(g)}', ${Number(x.id)})"></button><div><b>${escapeHtml(x.text)}</b></div></div>`).join("") || `<p class="eh-soz">Liste boş.</p>`}<button class="kk-d tam" onclick="kkPanel('liste')">${u.length > 6 ? `${u.length} ürünün hepsi` : "+ Ürün ekle"}</button>
    <div class="kk-alt">Mıknatıslar</div><div class="bd-mik">${m.map(([k, s]) => `<button onclick="evMiknatis('${escapeHtml(k)}')" class="${s > 1 ? "altin" : ""}"><span>${bayrak(k)}</span>${escapeHtml(ulkeAdi(k))}</button>`).join("")}</div>${m.length ? `<p class="eh-soz">${m.length} ülke, ${y.length} yemek.</p>` : `<p class="eh-soz">Bir dünya yemeği pişirince ülkesinin mıknatısı buraya yapışır.</p>`}<button class="kk-d tam" onclick="kkPanel('dunya')">🌍 Haftanın yemekleri</button>` };
});
export function evMiknatis(k) { showToast(`${bayrak(k)} ${yemekler().filter(x => x.ulke === k).map(x => x.yemek).join(", ")}`, { duration: 4000 }); }
export function evNotYaz() {
  const i = document.getElementById("bdNot"), metin = (i?.value || "").trim().slice(0, 300), id = Date.now();
  if (!metin) return;
  i.value = "";
  state.shared.jarvisPosta = [...(Array.isArray(state.shared.jarvisPosta) ? state.shared.jarvisPosta : []), { id, updatedAt: id, kimden: ben(), kime: partnerProfileId(), metin }];
  kaydet();
  eseBildir(`${profileDisplayName()} buzdolabına not bıraktı`, metin, { git: "panel&ad=buzdolabi" });
  showToast(`📝 Not yapıştı, ${es()} evi açınca görecek.`, { type: "success" });
}

// ---- fotoğraf çerçevesi: her gün başka fotoğraf ----
const FOTO = "arslanlife_foto", SINIR = 40, tam = new Map(), bekleyen = new Set();
let bakilan = 0;
const fotolar = () => canli(state.shared.cerceve).sort((a, b) => a.id - b.id);
const yerelGun = (ms) => { const d = new Date(ms); return Math.floor((ms - d.getTimezoneOffset() * 60000) / 86400000); };
function gununFotosu() {
  const l = fotolar(), gun = yerelGun(Date.now()), son = l.at(-1);
  return !son ? null : yerelGun(son.id) === gun ? son : l[gun % l.length];
}
async function fotoGetir(id) {
  if (tam.has(id) || bekleyen.has(id)) return;
  bekleyen.add(id);
  const d = await radarOku(`foto_${id}`);
  setTimeout(() => bekleyen.delete(id), d ? 0 : 60000);
  const kutu = document.getElementById("cfFoto"), r = kutu?.dataset.id === String(id) ? kutu : null;
  if (!d?.v) { if (r) r.textContent = "Fotoğraf şu an açılamadı, birazdan yeniden dene."; return; }
  tam.set(id, d.v);
  if (gununFotosu()?.id === id) { yaz(FOTO, { id, k: d.k || d.v }); window.kkCiz(); }
  if (r) r.innerHTML = `<img src="${d.v}" alt="Fotoğrafınız" />`;
}
function duvarFotosu() {
  const f = gununFotosu(), c = oku(FOTO);
  if (!f) return { foto: "", fotoId: 0 };
  if (c.id === f.id) return { foto: c.k, fotoId: f.id };
  fotoGetir(f.id);
  return { foto: "", fotoId: 0 };
}
const DEFTER = `<div class="kk-alt">Evin defterleri</div><div class="eh-dugme"><button class="kk-d" onclick="filmAc()">🎞️ Evin filmi</button><button class="kk-d" onclick="kkPanel('ziyaretalbumu')">📒 Ziyaretçiler</button></div>`;
panelEkle("cerceve", () => {
  const l = fotolar(), f = l.find(x => x.id === bakilan) || gununFotosu();
  if (f) { bakilan = f.id; fotoGetir(f.id); }
  const ekle = `<label class="kk-d dolu tam cf-ekle">📷 ${l.length ? "Yeni fotoğraf as" : "Fotoğraf seç"}<input type="file" accept="image/*" multiple hidden onchange="cerceveEkle(this)" /></label>`;
  return { ad: "🖼️ Duvardaki çerçeve", ic: f ? `<div class="cf" id="cfFoto" data-id="${f.id}">${tam.has(f.id) ? `<img src="${tam.get(f.id)}" alt="Fotoğrafınız" />` : `<span>Fotoğraf geliyor…</span>`}</div>
    <div class="eh-dugme">${l.length > 1 ? `<button class="kk-d" onclick="cerceveBak(-1)">‹ Önceki</button><button class="kk-d" onclick="cerceveBak(1)">Sonraki ›</button>` : ""}</div>${ekle}<button class="kk-d tam" onclick="cerceveSil()">🗑️ Bunu duvardan kaldır</button><p class="eh-soz">${l.length} fotoğraf var. Her gün başka biri asılır, ikiniz de görürsünüz.</p>${DEFTER}`
    : `<p class="eh-soz">Birkaç fotoğraf seç, duvarda her gün başka biri dursun. Yalnız ikiniz görürsünüz.</p>${ekle}${DEFTER}` };
});
export function cerceveBak(yon) {
  const l = fotolar(), i = l.findIndex(x => x.id === bakilan);
  if (l.length) bakilan = l[(i + yon + l.length) % l.length].id;
  window.kkPanel("cerceve");
}
export async function cerceveSil() {
  const x = (state.shared.cerceve || []).find(y => y.id === bakilan);
  if (!x || !confirm("Bu fotoğraf ikinizin çerçevesinden de silinsin mi?")) return;
  // Önce görüntü silinir; başarılamazsa dizinde kalır ki sahipsiz fotoğraf bulutta unutulmasın.
  if (!await radarYaz(`foto_${x.id}`, { v: "", updatedAt: Date.now() })) { showToast("Silinemedi, internet gelince yeniden dene.", { type: "error" }); return; }
  Object.assign(x, { deleted: true, updatedAt: Date.now() });
  tam.delete(x.id);
  if (oku(FOTO).id === x.id) yaz(FOTO, {});
  bakilan = 0;
  kaydet();
  window.kkPanel("cerceve");
}
export function resimAc(dosya) {
  return new Promise((ok, hata) => { const u = URL.createObjectURL(dosya), i = new Image(); i.onload = () => { ok(i); URL.revokeObjectURL(u); }; i.onerror = () => { hata(new Error("resim")); URL.revokeObjectURL(u); }; i.src = u; });
}
export function kucult(i, en, kalite) {
  const k = Math.min(1, en / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(i.naturalWidth * k));
  c.height = Math.max(1, Math.round(i.naturalHeight * k));
  c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", kalite);
}
export async function cerceveEkle(girdi) {
  const hepsi = [...(girdi.files || [])], secilen = hepsi.slice(0, Math.max(0, SINIR - fotolar().length));
  girdi.value = "";
  if (!hepsi.length) return;
  if (!secilen.length) { showToast(`Çerçeve dolu, en çok ${SINIR} fotoğraf. Önce birini kaldır.`); return; }
  showToast("🖼️ Asılıyor…");
  let n = 0;
  for (const dosya of secilen) {
    try {
      const r = await resimAc(dosya), id = Date.now(), v = kucult(r, 1000, 0.74), k = kucult(r, 170, 0.72);
      if (!await radarYaz(`foto_${id}`, { v, k, updatedAt: id })) break;
      state.shared.cerceve = [...(Array.isArray(state.shared.cerceve) ? state.shared.cerceve : []), { id, updatedAt: id, kim: ben() }];
      tam.set(id, v);
      yaz(FOTO, { id, k });
      bakilan = id;
      n++;
    } catch (e) { console.warn("Fotoğraf okunamadı:", e?.message); }
  }
  if (n) kaydet();
  window.kkPanel("cerceve");
  window.kkCiz();
  showToast(n === hepsi.length ? `🖼️ ${n > 1 ? `${n} fotoğraf` : "Fotoğraf"} asıldı.` : n ? `${n} fotoğraf asıldı, ${hepsi.length - n} tanesi olmadı.` : "Fotoğraf asılamadı. İnterneti kontrol edip yeniden dene.", { type: n ? "success" : "error" });
}

// ---- hepsi ----
export function esyaVeri() {
  const s = sehirOku(), b = susuz(), film = new Map();
  // Madalyası alınan son mini festivalin afişi duvarda ilk sıradadır.
  const fest = canli(state.shared.filmOrtak).filter(x => x.tur === "festival" && x.kapandi === "madalya").sort((x, y) => (Number(y.updatedAt) || 0) - (Number(x.updatedAt) || 0))[0];
  if (fest) film.set(`fest-${fest.id}`, { ad: fest.ad, afis: "" });
  [...canli(state.films), ...canli(state.partnerFilms)].filter(f => f.status === "izledim" && f.title).sort((x, y) => String(y.izlendi || "").localeCompare(String(x.izlendi || "")) || (Number(y.updatedAt) || 0) - (Number(x.updatedAt) || 0)).forEach(f => { if (!film.has(f.title)) film.set(f.title, { ad: f.title, afis: /^https:\/\/image\.tmdb\.org\//.test(f.poster || "") ? f.poster : "" }); });
  return {
    ...hava(), ...duvarFotosu(), spor: s.a + s.z, kitap: canli(state.shared.books).filter(k => ["alperen", "zeynep"].some(p => k[p]?.status === "read")).length, film: [...film.values()].slice(0, 3),
    miknatis: Object.keys(dunyaSayi()).map(bayrak), not: postaBana().length > 0, urun: urunler().length, kupa: evKupa(), bitki: b?.p ? { ad: b.p.name, durum: b.gec ? 2 : 1 } : activePlants().length ? { ad: "", durum: 0 } : null
  };
}
