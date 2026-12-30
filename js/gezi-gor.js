// Gezi rehberinin ekranı: kapağın altında fotoğraflı altı bölüm ya da gezideyken bugün; dokununca bölüm, gün, yer sayfası.
import { state, todayISO, formatShortDate, escapeHtml as e } from "./state.js?v=9.79.2";
import { panelEkle } from "./panel.js?v=9.79.2";
import { showToast } from "./ui.js?v=9.79.2";
import { konumAl, metre } from "./yer.js?v=9.79.2";
import { dunyamaIsle } from "./dunyam.js?v=9.79.2";
import { googleBul, googleYer, googleFoto, googleHazir, googleYol, googleDurum, mapsKey, haritaYer, haritaYol, gomuluHarita, gunBatimi } from "./gezi-kaynak.js?v=9.79.2";
import { dk, saat, ilerlet, atlanacak, haftaGun, yurume, yolDk } from "./gezi-plan.js?v=9.79.2";
import { rehberOku, rehberDegis, rehberHazirla, rehberIsi, rehberSurdur, fotoTamamla, fotoIsi, konumTamamla, mekanTamamla, mekanBul, mekanAraniyor, tabakYerleri, secili, yerSec, tabakSec, gelisSec, planKur, rehberTazele, rehberEski, fotolariTasi, rehberKancasi, yerBul, durakDegis, durakSil, durakSaat, durakBitti, planaEkle, pidYaz, gunYeniden, gunSehirDegis, biletAlindi, sehriAnlat } from "./gezi-rehber.js?v=9.79.2";

const BOLUM = { gor: ["Gör", "🏛️"], ye: ["Ye", "🍽️"], ic: ["İç", "🍷"], yol: ["Dolaş", "🚇"], tuzak: ["Dikkat", "🧭"], altin: ["Altın saat", "🌅"] };
const OGUN = { kahvalti: "kahvaltı", ogle: "öğle", aksam: "akşam", atistir: "ayaküstü" }, HAFTA = ["", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
let gid = null, sayfa = [], canli = {}, yakin = null, acikAyar = -1, yolBilgi = {}, harita = null;
let ustCiz = () => {};
export function gorKancasi(cb) { ustCiz = cb; rehberKancasi(() => { cb(); panelCiz(); }); }
const panelCiz = () => { if (sayfa.length && window.kkPanelAdi?.() === "gezirehber") window.kkCiz?.(); };
const gezi = (id) => (state.shared.trips || []).find(t => t.id === id && !t.deleted), G = () => rehberOku(gid);
const yolda = (g) => todayISO() >= g.bas && todayISO() <= g.bit, bugunNo = (g) => Math.max(0, g.gun.findIndex(x => x.tarih === todayISO()));
const batim = (g, i) => { const s = g.sehir[g.gunSehir[i]]; return gunBatimi(g.gun[i].tarih, s.lat, s.lng, s.dilim); };
// Şehrin saati: telefon henüz değişmemiş olsa da gezilen yerin saatine bakılır.
const simdi = (g, i) => { try { return new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: g.sehir[g.gunSehir[i]].dilim }).format(new Date()); } catch { return new Date().toTimeString().slice(0, 5); } };

// ---- fotoğraf ----
const resim = (f, ad, sinif = "") => (f ? `<img class="${sinif}" src="${e(f.u)}" alt="${e(ad)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" />` : "");
const IKON = { gor: "🏛️", ye: "🍽️", ic: "🍷" };
const kapakFoto = (y, ek = "") => `<span class="gr-foto ${ek}"><i>${y.tur === "ic" && y.ic === "kahve" ? "☕" : IKON[y.tur] || "🍲"}</i>${ek && y.foto?.[0]?.temsil ? "" : resim(y.foto?.[0], y.ad)}${y.foto?.[0]?.temsil && !ek ? `<em class="gr-temsil">Mekanın değil, ${e(y.foto[0].temsil)} fotoğrafı</em>` : ""}</span>`;
// Fiyat düzeyi ülkenin parasıyla yazılır.
const fiyat = (g, y) => (/^€+$/.test(y.fiyat || "") && g?.sehir[y.s]?.kod === "TR" ? y.fiyat.replace(/€/g, "₺") : y.fiyat || "");
const googleGorsel = (ad, sehir) => `https://www.google.com/search?udm=2&q=${encodeURIComponent(`${ad} ${sehir}`)}`;
const dis = (u, yazi, sinif = "kk-d") => `<a class="${sinif}" href="${e(u)}" target="_blank" rel="noopener">${yazi}</a>`;

// ---- Gezi sayfasındaki bölüm ----
export function rehberHtml(trip) {
  if (trip.endDate >= todayISO()) rehberSurdur(trip);
  const is = rehberIsi(trip.id), g = rehberOku(trip.id);
  if (is?.hata) return `<div class="card gr-bos"><b>Olmadı</b><p>${e(is.hata)}</p><button class="btn btn-green" onclick="grHazirla(${trip.id})">Yeniden dene</button></div>`;
  if (is) return `<div class="card gr-adimlar"><b>${e(trip.destination || trip.title)} rehberini hazırlıyorum</b><small>Bir iki dakika sürer. Telefonu kilitlersen kaldığı yerden sürer, başka ekrana geçebilirsin.</small>${is.adim.map(([ad, d, alt]) => `<div class="${d}"><i>${d === "tamam" ? "✓" : d === "olmadi" ? "!" : d ? "" : "·"}</i><span>${e(ad)}${alt ? `<small>${e(alt)}</small>` : ""}</span></div>`).join("")}</div>`;
  if (!g) {
    if (trip.endDate < todayISO()) return "";
    return `<div class="card gr-bos"><b>${trip.rehber ? "Rehber yükleniyor" : "Bu gezinin rehberi yok"}</b><p>${trip.rehber ? "Eşinin hazırladığı rehber birazdan burada olur." : "Ne görülür, ne yenir, nerede içilir, nasıl gidilir: fotoğraflarıyla hazırlayayım. İstediklerinizi seçersiniz, günleri ona göre kurarım."}</p>${trip.rehber ? "" : `<button class="btn btn-green" onclick="grHazirla(${trip.id})">📖 Rehberi hazırla</button>`}</div>`;
  }
  rehberTazele(g); fotolariTasi(g); fotoTamamla(trip.id); konumTamamla(trip.id); mekanTamamla(trip.id);
  const f = fotoIsi(trip.id), fotoNot = f ? `<p class="gr-foto-not">📷 Fotoğraflar geliyor, ${f.n} / ${f.top}</p>` : "";
  const yarim = g.eksik?.length ? `<div class="card gr-bos"><p>Şunlar gelmedi: ${e(g.eksik.join(", "))}.</p><button class="btn btn-green" onclick="grHazirla(${trip.id})">Eksikleri tamamla</button></div>` : "";
  const eski = rehberEski(trip, g) ? `<div class="card gr-bos"><p>Gezinin yeri değişti, rehber hâlâ ${e(g.baslik)} için.</p><button class="btn btn-green" onclick="grHazirla(${trip.id})">Yeni yere göre hazırla</button></div>` : "";
  return eski + yarim + fotoNot + (yolda(g) ? bugunHtml(g) + secHtml(g) + altiKutu(g) : ilkKezHtml(g) + secHtml(g) + altiKutu(g) + gunSeridi(g)) + eksikHtml(g);
}
function ilkKezHtml(g) {
  const l = g.yer.filter(y => y.tur === "gor" && y.foto?.length && !y.sevmedik).sort((a, b) => b.o - a.o).slice(0, 8);
  if (!l.length) return "";
  return `<div class="gr-tur" aria-label="Gideceğiniz yer neye benziyor">${l.map(y => `<button onclick="grYer(${g.id},'${y.id}')">${resim(y.foto[0], y.ad)}<b>${e(y.ad)}</b><small>${e(y.neden)}</small></button>`).join("")}</div>
    ${g.anlat.some(Boolean) ? `<button class="kk-d tam gr-dinle" onclick="grAc(${g.id},'sehir')">📖 İlk kez gidiyoruz: ${e(g.sehir[0].ad)} nasıl bir yer?</button>` : ""}`;
}
// ---- seçim ----
const secSay = (g) => secili(g).length + g.tabak.filter(t => t.git).length;
function secHtml(g) {
  if (g.bit < todayISO() || (g.kur && !g.degisti)) return "";
  const n = secSay(g), yer = secili(g).length;
  if (!n) return `<div class="card gr-sec"><b>${g.kur === 0 ? "Önce siz seçin" : "Planı siz seçin"}</b><p>${g.kur === 0 ? "Gitmek istediklerinize Gidelim deyin, günleri yalnız onlarla kurayım." : "Aşağıdaki planı ben kurdum. İstediklerinizi seçerseniz yalnız onlarla yeniden kurarım."}</p><button class="btn btn-green" onclick="grAc(${g.id},'gor')">Seçmeye başla</button></div>`;
  return `<div class="card gr-sec"><b>${g.kur ? "Seçiminiz değişti" : `${n} seçim yaptınız`}</b><p>${yer ? `${yer} yer${n > yer ? `, ${n - yer} yemek` : ""}.` : `${n} yemek. Nerede yiyeceğinizi de seçin.`}</p><div class="kk-dugmeler"><button class="kk-d" onclick="grAc(${g.id},'gor')">Seçmeye devam</button><button class="kk-d dolu" onclick="grAc(${g.id},'kur')">${g.kur ? "Planı yenile" : "Planı kur"}</button></div></div>`;
}
const iste = (x, git, yok, evet = "Gidelim", evetli = "Gidiyoruz") => { const h = x.sevmedik || x.yok; return `<div class="gr-iste"><button class="${x.git ? "evet" : ""}" aria-pressed="${Boolean(x.git)}" onclick="${git}">${x.git ? `✓ ${evetli}` : evet}</button><button class="${h ? "hayir" : ""}" aria-pressed="${Boolean(h)}" onclick="${yok}">${h ? "✕ İstemiyoruz" : "İstemiyorum"}</button></div>`; };
const yerIste = (g, y, evet, evetli) => iste(y, `grSec(${g.id},'${y.id}','git')`, `grSec(${g.id},'${y.id}','yok')`, evet, evetli);
const SIRA = { gor: ["ye", "Ne yiyeceğiz"], ye: ["ic", "Nerede içeceğiz"], ic: ["kur", "Planı kur"] };
function altCubuk(g, ne) {
  if (!SIRA[ne] || g.bit < todayISO()) return "";
  const n = secili(g).filter(y => y.tur === ne).length, t = ne === "ye" ? g.tabak.filter(x => x.git).length : 0;
  return `<div class="gr-cubuk"><span>${n || t ? [t ? `${t} yemek` : "", n ? `${n} ${ne === "ye" ? "lokanta" : "yer"}` : ""].filter(Boolean).join(", ") + " seçtiniz" : "Henüz seçim yok"}</span><button class="kk-d dolu" onclick="grGit('${SIRA[ne][0]}')">${SIRA[ne][1]} ›</button></div>`;
}
const secSozu = (g, soz) => (g.bit >= todayISO() ? `<p class="mz-ozet">${soz}</p>` : "");
function kurSayfasi(g) {
  const l = secili(g), planda = new Set(g.gun.flatMap(x => x.l.map(d => d.y))), acikta = g.kur && !g.degisti ? l.filter(y => !planda.has(y.id)) : [], mekansiz = g.tabak.filter(t => t.git && !tabakYerleri(g, t).some(y => y.git));
  const grup = (tur, ad) => { const a = l.filter(y => y.tur === tur); return `<h4 class="cz-h">${ad}: ${a.length || "seçilmedi"}</h4>${a.map(y => `<div class="gr-secili">${kapakFoto(y, "kucuk")}<b>${e(y.ad)}${acikta.includes(y) ? "<small>Günlere sığmadı</small>" : ""}</b><button class="kk-d" onclick="grSec(${g.id},'${y.id}','git')">Çıkar</button></div>`).join("")}`; };
  const gor = l.filter(y => y.tur === "gor").length, sigar = g.gun.length * 4;
  return ["🗓️ Planı kur", `<p class="mz-ozet">${g.gun.length} gününüz var. ${gor > sigar ? `${gor} gezilecek yer sıkışık olur, günde dört yer rahat gezilir.` : "Planı aşağıdakilerle kurayım."}</p>
    ${mekansiz.length ? `<div class="cz-kart gr-uyari"><p>${e(mekansiz.map(t => t.ad).join(", "))} istediniz ama nerede yiyeceğinizi seçmediniz.</p><button class="kk-d" onclick="grGit('ye')">Mekan seç</button></div>` : ""}
    <button class="kk-d dolu tam" onclick="grKur(${g.id},0)"${l.length ? "" : " disabled"}>Yalnız seçtiklerimizle kur</button><button class="kk-d tam gr-doldur" onclick="grKur(${g.id},1)">Boş kalan saatleri sen doldur</button>
    ${grup("gor", "Görülecekler")}${grup("ye", "Lokantalar")}${grup("ic", "Kahve ve bar")}`];
}
function altiKutu(g) {
  const f = (l) => l.find(x => x.foto?.length)?.foto[0], t = (k) => g.yer.filter(y => y.tur === k && !y.sevmedik), a = t("gor").filter(y => y.iyi === "gunbatimi"), b = g.gun.length ? batim(g, yolda(g) ? bugunNo(g) : 0) : "";
  const sec1 = (k) => { const n = t(k).filter(y => y.git).length; return n ? `, ${n} seçili` : ""; }, gelis = g.ulasim.flatMap(u => u?.gelis || []).find(x => x.git);
  const alt = { gor: `${t("gor").length} yer${sec1("gor")}`, ye: `${g.tabak.length} tabak, ${t("ye").length} lokanta${sec1("ye")}`, ic: `${t("ic").length} bar ve kahve${sec1("ic")}`, yol: gelis ? `✓ ${gelis.ad}` : "Havaalanından otele", tuzak: `${g.tuzak.length} uyarı, ${g.pratik.length} bilgi`, altin: b ? `Güneş ${b}` : "" };
  const foto = { gor: f(t("gor").sort((x, y) => y.o - x.o)), ye: f(g.tabak), ic: f(t("ic")), yol: f(g.ulasim.flatMap(u => u?.gelis || [])), tuzak: f(g.sehir), altin: f(a) };
  return `<div class="gr-alti">${Object.entries(BOLUM).map(([k, [ad, ik]]) => `<button onclick="grAc(${g.id},'${k}')">${resim(foto[k], ad)}<b>${ik} ${ad}</b><small>${e(alt[k])}</small></button>`).join("")}</div>`;
}
function gunSeridi(g) {
  if (g.kur === 0 && !g.gun.some(x => x.l.length)) return ""; // plan, seçimden sonra kurulur
  const b = yerBul(g);
  return `<h4 class="cz-h">Gün gün plan</h4>${g.gun.map((x, i) => { const l = x.l.map(d => b(d.y)).filter(Boolean), h = g.hava[x.tarih]; return `<button class="gr-gun" onclick="grAc(${g.id},'gun',${i})"><span><b>${i + 1}. gün</b><small>${e(formatShortDate(x.tarih))}${h ? `, ${h.max}°${h.yagis >= 50 ? " 🌧️" : ""}` : ""}</small></span><span class="gr-kucukler">${l.filter(y => y.foto?.length).slice(0, 4).map(y => resim(y.foto[0], y.ad)).join("")}</span><small>${e(l.slice(0, 4).map(y => y.ad).join(", ") || "Boş gün")}</small></button>`; }).join("")}`;
}
function eksikHtml(g) {
  const b = g.yer.filter(y => y.tur === "gor" && y.bilet === "sart" && !y.alindi && !y.sevmedik && g.gun.some(x => x.l.some(d => d.y === y.id)));
  return b.length && todayISO() <= g.bit ? `<div class="card gr-bilet"><b>🎟️ Önceden bilet isteyenler</b>${b.map(y => `<div class="kk-is"><div><b>${e(y.ad)}</b><small>${e(y.biletNot || "Saatli bilet gerekiyor.")}</small></div><button class="kk-d" onclick="grBilet(${g.id},'${y.id}')">Aldık</button></div>`).join("")}</div>` : "";
}

// ---- gezideyken bugün ----
const kendi = (g, i) => (gezi(g.id)?.itinerary || []).filter(x => (x.day || 1) === i + 1);
function bugunHtml(g) {
  const i = bugunNo(g), x = g.gun[i], b = yerBul(g), s = x.l.findIndex(d => !d.bitti && b(d.y)), d = x.l[s], y = b(d?.y), biten = x.l.filter(z => z.bitti).length;
  if (!y) return `<div class="card gr-bugun"><b>${x.l.length ? "Bugünün planı bitti" : "Bugün boş"}</b><p>${x.l.length ? `${biten} yer gördünüz.` : "Bölümlerden bir yer ekleyebilir ya da günü kurdurabilirsin."}</p><div class="kk-dugmeler">${x.l.length ? `<button class="kk-d dolu" onclick="grOzet(${g.id},${i})">Dünyam'a işle</button>` : `<button class="kk-d dolu" onclick="grGunKur(${g.id},${i})">Günü kur</button>`}<button class="kk-d" onclick="grAc(${g.id},'gun',${i})">Günü aç</button></div></div>`;
  const once = b(x.l[s - 1]?.y), dkk = once && yurume(once, y), sonra = x.l.slice(s + 1).map(z => b(z.y)).filter(Boolean).slice(0, 3);
  return `<div class="card gr-bugun"><button class="gr-buyuk" onclick="grYer(${g.id},'${y.id}')">${kapakFoto(y)}<span><small>Sıradaki, ${e(d.t)}</small><b>${e(y.ad)}</b></span></button>
    <p>${e(y.gorunce || y.neden)}</p>${y.tabak ? `<p>🍽️ ${e(y.tabak)} iste.</p>` : ""}${dkk && dkk <= 30 ? `<small>Önceki duraktan yürüyerek ${dkk} dakika</small>` : ""}
    <div class="kk-dugmeler">${dis(haritaYol(null, y, dkk && dkk <= 30 ? "walking" : "transit"), "🧭 Yol tarifi", "kk-d dolu")}<button class="kk-d" onclick="grBitti(${g.id},${i},${s})">✓ Bitti</button></div>
    ${sonra.length ? `<small>Sonra: ${e(sonra.map(z => z.ad).join(", "))}</small>` : ""}
    <div class="gr-anlik"><button onclick="grAn(${g.id},'yorul')">🥱<small>Yorulduk</small></button><button onclick="grAn(${g.id},'ac')">😋<small>Acıktık</small></button><button onclick="grAn(${g.id},'gec')">⏰<small>Geç kaldık</small></button><button onclick="grAn(${g.id},'yagmur')">🌧️<small>Yağmur</small></button></div>
    <div class="kk-dugmeler"><button class="kk-d" onclick="grAc(${g.id},'gun',${i})">Bugünün tamamı</button>${g.eski?.[i] ? `<button class="kk-d" onclick="grEski(${g.id},${i})">↩ Eski plana dön</button>` : `<button class="kk-d" onclick="grAc(${g.id},'gunler')">Öteki günler</button>`}</div></div>`;
}
const eskiSakla = (g, i) => { g.eski ||= {}; g.eski[i] ||= JSON.parse(JSON.stringify(g.gun[i].l)); };
export function grEski(id, i) { rehberDegis(id, (g) => { if (!g.eski?.[i]) return false; const biten = new Set(g.gun[i].l.filter(d => d.bitti).map(d => d.y)); g.gun[i].l = g.eski[i].map(d => (biten.has(d.y) ? { ...d, bitti: d.bitti || 1 } : d)); delete g.eski[i]; showToast("Sabahki plana döndüm."); }); }
export async function grAn(id, ne) {
  const g0 = rehberOku(id), i = bugunNo(g0);
  if (ne === "ac") {
    grAc(id, "yakin"); yakin = null;
    const bak = (k) => {
      const s = g0.sehir[g0.gunSehir[i]], son = [...g0.gun[i].l].reverse().find(d => d.bitti), merkez = k && metre(k, s) < 60000 ? k : yerBul(g0)(son?.y) || s;
      yakin = { konum: merkez === k, l: g0.yer.filter(y => y.lat && !y.sevmedik && y.s === g0.gunSehir[i] && (y.tur === "ye" || (y.tur === "ic" && y.ic === "kahve")) && !(y.kapali || []).includes(haftaGun(todayISO()))).map(y => ({ id: y.id, m: Math.round(metre(merkez, y)) })).sort((a, b) => a.m - b.m).slice(0, 6) };
      panelCiz();
    };
    bak(null); // önce son durağa göre, konum gelince ona göre
    const k = await konumAl().catch(() => null);
    if (k) bak(k);
    return;
  }
  rehberDegis(id, (g) => {
    const b = yerBul(g), l = g.gun[i].l, su = dk(simdi(g, i)), kalan = (z) => z.filter(d => !d.bitti);
    if (ne === "yorul") {
      const a = atlanacak(l, b);
      if (!a) { showToast("Bugün çıkarılacak gezilecek yer kalmadı."); return false; }
      eskiSakla(g, i);
      const var1 = new Set(g.gun.flatMap(x => x.l.map(d => d.y))), k = g.yer.filter(y => y.tur === "ic" && y.ic === "kahve" && y.lat && y.s === a.y.s && !var1.has(y.id) && !(y.kapali || []).includes(haftaGun(g.gun[i].tarih))).sort((p, q) => metre(p, a.y) - metre(q, a.y))[0];
      if (k) l[a.i] = { y: k.id, t: l[a.i].t }; else l.splice(a.i, 1);
      showToast(k ? `${a.y.ad} yerine ${k.ad} molası koydum.` : `${a.y.ad} çıktı, gün hafifledi.`);
    } else if (ne === "gec") {
      eskiSakla(g, i);
      const say = l.length, biten = l.filter(d => d.bitti);
      let r = kalan(l).map(d => ({ y: d.y, t: d.t }));
      const kapanir = (d) => { const y = b(d.y); return y?.tur === "gor" && !y.acik && !["aksam", "gunbatimi"].includes(y.iyi) && dk(d.t) + (y.dk || 60) > 18 * 60 + 15; }; // müzeler ve kiliseler akşam kapanır
      for (;;) {
        const y0 = b(r[0]?.y), y = r.length ? ilerlet(r.map((d, j) => ({ ...d, t: j ? d.t : saat(Math.max(dk(d.t), Math.ceil((su + yolDk(b(biten.at(-1)?.y), y0)) / 5) * 5)) })), b) : [], kp = y.findIndex(kapanir);
        if (kp >= 0) { r.splice(kp, 1); continue; }
        const a = y.length > 1 && dk(y.at(-1).t) > dk(r.at(-1).t) + 45 && atlanacak(r, b);
        if (!a) { r = y; break; }
        r.splice(a.i, 1);
      }
      g.gun[i].l = [...biten, ...r];
      showToast(say > g.gun[i].l.length ? `${say - g.gun[i].l.length} durak çıktı, gerisi yetişiyor.` : "Saatleri ileri aldım, hepsi yetişiyor.");
    } else {
      const var1 = new Set(g.gun.flatMap(x => x.l.map(d => d.y))), hg = haftaGun(g.gun[i].tarih);
      const cik = l.map((d, j) => ({ d, y: b(d.y), j })).filter(x => !x.d.bitti && x.y?.tur === "gor" && x.y.acik);
      if (!cik.length) { showToast("Kalan duraklar zaten kapalı mekân."); return false; }
      const es = JSON.parse(JSON.stringify(l));
      let n = 0;
      cik.forEach(({ y, j }) => { const k = g.yer.filter(z => z.tur === "gor" && !z.acik && z.lat && z.s === y.s && !z.sevmedik && !var1.has(z.id) && !(z.kapali || []).includes(hg)).sort((p, q) => metre(p, y) - metre(q, y))[0]; if (k) { var1.add(k.id); l[j] = { y: k.id, t: l[j].t }; n++; } });
      if (!n) { showToast("Yerine koyacak kapalı bir yer kalmadı."); return false; }
      g.eski ||= {}; g.eski[i] ||= es;
      g.gun[i].l = [...l.filter(d => d.bitti), ...ilerlet(kalan(l), b)];
      showToast(`${n} açık hava durağı yerine kapalı yer koydum.`);
    }
  });
}
export function grOzet(id, i) {
  const g = rehberOku(id), b = yerBul(g), s = g.sehir[g.gunSehir[i]], l = g.gun[i].l.filter(d => d.bitti).map(d => b(d.y)).filter(Boolean);
  if (!l.length) { showToast("Önce gittiğiniz durakları işaretle."); return; }
  dunyamaIsle(s.kod, s.ad, l.filter(y => y.tur === "gor").map(y => y.ad.slice(0, 60)), l.filter(y => y.tabak).map(y => y.tabak));
  showToast(`${s.ad}, Dünyam'a işlendi.`, { type: "success" });
}

// ---- panel ----
export function grAc(id, ne = "", no = 0) {
  gid = Number(id); sayfa = [{ ne, no }]; acikAyar = -1;
  if (!G()) { showToast("Bu gezinin rehberi henüz yok."); return; }
  window.kkPanel("gezirehber");
}
const it = (s) => { sayfa.push(s); acikAyar = -1; if (window.kkPanelAdi?.() !== "gezirehber") window.kkPanel("gezirehber"); else window.kkCiz(); document.querySelector("#kkPanel .kk-cek")?.scrollTo(0, 0); };
export function grGit(ne, no = 0) { it({ ne, no }); }
export function grGeri() { sayfa.pop(); acikAyar = -1; if (sayfa.length) window.kkCiz(); else window.kkPanelKapat(); }
export function grYer(id, yer) {
  if (gid !== id || window.kkPanelAdi?.() !== "gezirehber") sayfa = [];
  gid = id;
  it({ ne: "yer", no: yer });
  canliGetir(yer);
}
// Puan, saat ve fotoğraf Google'dan yer sayfası açılınca istenir; liste gezilirken hak harcanmaz.
async function canliGetir(kimlik) {
  const y = yerBul(G())(kimlik);
  if (!y || !mapsKey() || canli[kimlik]?.y || navigator.onLine === false) return;
  try {
    if (!y.pid) { const s = G().sehir[y.s], b = await googleBul(y.orj, s); if (!b) return; y.pid = b.pid; pidYaz(gid, kimlik, b.pid); }
    canli[kimlik] = { y: await googleYer(y.pid) }; panelCiz(); await fotoAc(kimlik, y.foto?.length ? 1 : 3); } catch (h) { canli[kimlik] = { hata: googleDurum() || "" }; console.warn("Google yer:", h?.message); }
  panelCiz();
}
async function fotoAc(kimlik, n) { const l = canli[kimlik].y.foto.filter(f => !googleHazir(f.ad)).slice(0, n); await Promise.all(l.map(f => googleFoto(f).catch(() => {}))); }
export async function grFoto(kimlik) { await fotoAc(kimlik, 3); if (googleDurum()) showToast(googleDurum(), { type: "error" }); panelCiz(); }
export function grAyar(i) { acikAyar = acikAyar === i ? -1 : i; window.kkCiz(); }
export async function grNasil(gun, i) {
  const g = G(), b = yerBul(g), l = g.gun[gun].l, k = `${gun}|${i}`, a = b(l[i - 1]?.y), z = b(l[i]?.y);
  if (yolBilgi[k]) { delete yolBilgi[k]; panelCiz(); return; }
  yolBilgi[k] = { bekle: 1, a: a?.id, z: z?.id }; panelCiz();
  try { yolBilgi[k] = { ...await googleYol(a, z), a: a.id, z: z.id }; } catch (h) { yolBilgi[k] = { hata: googleDurum() || h.message, a: a?.id, z: z?.id }; }
  panelCiz();
}

const cipler = (y) => [y.tur === "gor" ? `${y.dk} dk` : "", fiyat(G(), y), y.tur === "gor" && y.o === 3 ? "⭐ görmeden dönmeyin" : "", y.tur === "ic" ? y.ortam : "", y.yedek ? "yer ayırt" : "", y.bilet === "sart" ? (y.alindi ? "🎟️ bilet alındı" : "🎟️ önceden bilet") : "", !y.lat ? "📍 konumuna bakıyorum" : y.yk && y.yk.n !== "adres" ? "📍 konumu yaklaşık" : ""].filter(Boolean).map(x => `<i>${e(x)}</i>`).join("");
const yerKart = (g, y, ek = "") => `<div class="gr-kart${y.sevmedik ? " soluk" : ""}"><button class="gr-ac" onclick="grYer(${g.id},'${y.id}')">${kapakFoto(y)}<span class="gr-cip">${cipler(y)}</span><b>${y.gordu ? "✓ " : ""}${e(y.ad)}</b>${ek}${y.fark ? `<em class="gr-fark">💡 ${e(y.fark)}</em>` : ""}<small>${e(y.neden)}</small></button>${y.tur === "gor" || g.bit >= todayISO() ? yerIste(g, y) : ""}</div>`;
const kucukKart = (g, y, ek = "") => `<button class="gr-satir" onclick="grYer(${g.id},'${y.id}')">${kapakFoto(y, "kucuk")}<span><b>${e(y.ad)}</b><small>${e([fiyat(g, y), y.semt, ek].filter(Boolean).join(", "))}</small><small>${e(y.neden)}</small></span></button>`;
// Bir yemeğin mekanları: farkları yan yana, seçim kişide.
const mekanKart = (g, y) => `<div class="gr-mekan${y.git ? " secili" : ""}${y.sevmedik ? " soluk" : ""}"><button class="gr-satir" onclick="grYer(${g.id},'${y.id}')">${kapakFoto(y, "kucuk")}<span><b>${e(y.ad)}</b>${y.fark ? `<small class="gr-sari">${e(y.fark)}</small>` : ""}<small>${e([fiyat(g, y), y.semt, y.yedek ? "yer ayırt" : ""].filter(Boolean).join(", "))}</small>${y.fark ? "" : `<small>${e(y.neden)}</small>`}</span></button>${yerIste(g, y, "Burada yiyelim", "Burada yiyoruz")}</div>`;
const sehirli = (g, f) => g.sehir.map((s, i) => { const ic = f(i); return ic ? `${g.sehir.length > 1 ? `<h4 class="cz-h">${e(s.ad)}</h4>` : ""}${ic}` : ""; }).join("");
const SAYFA = {
  sehir: (g) => [`📖 ${g.sehir.map(s => s.ad).join(", ")}`, sehirli(g, (i) => `${resim(g.sehir[i].foto?.[0], g.sehir[i].ad, "gr-genis")}${g.ilk[i]?.l?.length ? `<h4 class="cz-h">İlk bakışta göreceklerin</h4><ul class="mz-ipucu">${g.ilk[i].l.map(x => `<li>${e(x)}</li>`).join("")}</ul>` : ""}<p class="gr-anlat">${e(g.anlat[i] || "")}</p>${g.anlat[i] ? `<button class="kk-d tam" onclick="grDinle(${g.id},${i})">🎧 Dinle ya da sustur</button>` : ""}`)],
  gor: (g) => ["🏛️ Ne göreceğiz", secSozu(g, "Görmek istediklerinize Gidelim deyin, gerisini plana koymam.") + sehirli(g, (i) => g.yer.filter(y => y.tur === "gor" && y.s === i).sort((a, b) => b.o - a.o || !!b.foto?.length - !!a.foto?.length).map(y => yerKart(g, y)).join(""))],
  ye: (g) => ["🍽️ Ne yiyeceğiz", secSozu(g, "Tatmak istediğiniz yemeği, sonra nerede yiyeceğinizi seçin.") + sehirli(g, (i) => {
    const l = g.yer.filter(y => y.tur === "ye" && y.s === i), kul = new Set();
    const t = g.tabak.filter(x => x.s === i).map(x => { const ti = g.tabak.indexOf(x), n = tabakYerleri(g, x).sort((a, b) => !!a.sevmedik - !!b.sevmedik).slice(0, 8), ar = mekanAraniyor(g.id, ti); n.forEach(y => kul.add(y.id)); return `<div class="gr-tabak${x.yok ? " soluk" : ""}">${kapakFoto({ ...x, tur: "tabak" })}<b>${e(x.ad)}</b><p>${e(x.ne)}</p>${x.fiyat ? `<small>${e(fiyat(g, x))}</small>` : ""}${g.bit >= todayISO() ? iste(x, `grTabak(${g.id},${ti},'git')`, `grTabak(${g.id},${ti},'yok')`, "Tadalım", "Tadacağız") : ""}${x.yok ? "" : `${n.length ? `<em>Nerede yenir: ${n.length} seçenek</em>${x.yon ? `<p class="gr-yon">💡 ${e(x.yon)}</p>` : ""}${n.map(y => mekanKart(g, y)).join("")}` : ""}${ar ? `<p class="mr-not">Mekanlara bakıyorum…</p>` : g.bit >= todayISO() ? `<button class="kk-d gr-daha" onclick="grMekan(${g.id},${ti})">🔎 ${n.length ? "Daha fazla mekan bul" : "Nerede yenir, bul"}</button>` : ""}`}</div>`; }).join(""), kalan = l.filter(y => !kul.has(y.id));
    return t + (kalan.length ? `<h4 class="cz-h">Öteki lokantalar</h4>${kalan.map(y => yerKart(g, y, y.tabak ? `<em>${e(y.tabak)}</em>` : "")).join("")}` : "");
  })],
  ic: (g) => ["🍷 Nerede içeceğiz", secSozu(g, "Oturmak istediğiniz yerleri seçin.") + sehirli(g, (i) => [["kahve", "Kahve"], ["sarap", "Şarap"], ["bar", "Bar"], ["manzara", "Manzaralı"]].map(([k, ad]) => { const l = g.yer.filter(y => y.tur === "ic" && y.s === i && y.ic === k); return l.length ? `<h4 class="cz-h">${ad}</h4>${l.map(y => yerKart(g, y, y.icki ? `<em>${e(y.icki)}</em>` : "")).join("")}` : ""; }).join(""))],
  yol: (g) => ["🚇 Nasıl dolaşacağız", sehirli(g, (i) => {
    const u = g.ulasim[i], o = g.otel?.[i], s = g.sehir[i];
    if (!u) return `<p class="mr-not">Ulaşım bilgisi gelmedi. Rehberi yenileyince yeniden bakarım.</p>`;
    const p = (ad, x) => (x ? `<div class="cz-kart"><b>${ad}</b><p>${e(x)}</p></div>` : "");
    return `${u.uyari ? `<div class="cz-kart gr-uyari"><b>⚠️ Bu tarihlerde</b><p>${e(u.uyari)}</p></div>` : ""}<h4 class="cz-h">Şehre varınca</h4>${u.gelis.map(x => `<div class="gr-tabak">${x.foto?.length ? kapakFoto({ ...x, tur: "tabak" }) : ""}<b>${e(x.ad)}${x.tip ? ` <i class="gr-tip">${{ ucuz: "en ucuz", rahat: "en rahat", gece: "gece" }[x.tip]}</i>` : ""}</b><small>${e([x.sure, x.fiyat].filter(Boolean).join(", ") || "Süre ve fiyatı doğrulayamadım.")}${x.k ? ` (${e(x.k.ad)})` : ""}</small><p>${e(x.nasil)}</p>${g.bit >= todayISO() ? `<div class="gr-iste tek"><button class="${x.git ? "evet" : ""}" aria-pressed="${Boolean(x.git)}" onclick="grGelis(${g.id},${i},${u.gelis.indexOf(x)})">${x.git ? "✓ Bununla gidiyoruz" : "Bununla gidelim"}</button></div>` : ""}</div>`).join("")}
      ${dis(haritaYol({ ad: `${s.en} airport` }, o || { ad: `${s.en} city center` }, "transit"), `🗺️ Havaalanından ${o ? "otele" : "merkeze"} yolu Google Haritalar'da aç`, "kk-d dolu tam")}
      ${p("🎫 Hangi bileti alalım", u.bilet)}${p("🚋 Şehir içinde", u.sehirici)}${p("🌙 Gece", u.gece)}${p("🚕 Taksi", u.taksi)}<small class="gr-kaynak">Kaynak: ${u.kaynak.map(x => dis(x.url, e(x.ad), "")).join(", ")}. Fiyatlar değişebilir.</small>`;
  })],
  tuzak: (g) => ["🧭 Bilmen gerekenler", sehirli(g, (i) => `${g.tuzak.filter(x => x.s === i).map(x => `<div class="cz-kart gr-uyari"><b>⚠️ ${e(x.semt || "Dikkat")}</b><p>${e(x.ne)}</p>${x.yap ? `<p><b>Ne yap:</b> ${e(x.yap)}</p>` : ""}</div>`).join("")}${g.pratik.filter(x => x.s === i).map(x => `<div class="cz-kart"><b>${e(x.ad)}</b><p>${e(x.ne)}</p></div>`).join("")}`)],
  altin: (g) => ["🌅 Altın saat", `<p class="mz-ozet">Güneş batmadan önceki son kırk dakika, fotoğrafın en güzel çıktığı zaman.</p>${g.gun.map((x, i) => `<div class="kk-is"><div><b>${i + 1}. gün, ${e(g.sehir[x.s].ad)}</b><small>${e(formatShortDate(x.tarih))}</small></div><b>${batim(g, i) || "batmıyor"}</b></div>`).join("")}${g.yer.filter(y => y.tur === "gor" && y.iyi === "gunbatimi").map(y => yerKart(g, y, y.ipucu ? `<em>${e(y.ipucu)}</em>` : "")).join("")}`],
  yakin: (g) => ["😋 Yakında ne var", !yakin ? `<p class="mr-not">Yerine bakıyorum…</p>` : `<p class="mz-ozet">${yakin.konum ? "Bulunduğun yere göre." : "Son durağına göre."}</p>${yakin.l.map(x => { const y = yerBul(g)(x.id); return kucukKart(g, y, `${Math.max(1, Math.round(x.m * 1.3 / 75))} dakika yürüyüş`); }).join("") || `<p class="mr-not">Listede bugün açık yer yok.</p>`}`],
  gunler: (g) => ["🗓️ Günler", gunSeridi(g)],
  gun: gunSayfasi, yer: yerSayfasi, kur: kurSayfasi
};
function yolYazi(a, y, gun, i) {
  const d = a && yurume(a, y);
  if (d == null || !a) return "";
  if ([a, y].some(z => z.yk && z.yk.n !== "adres")) return `<div class="gr-yol"><span>📍 Mesafeyi haritadan bakın</span>${dis(haritaYol(a, y, "transit"), "Yol tarifi", "")}</div>`; // konumu yaklaşık, dakika yazmak yanıltır
  const yur = d <= 30, k = yolBilgi[`${gun}|${i}`], b = k?.a === a.id && k.z === y.id ? k : null;
  const ayrinti = !b ? "" : b.bekle ? "<p>Hatlara bakıyorum…</p>" : b.hata ? `<p>${e(b.hata)}</p>` : `<p><b>${e(b.sure)}</b>${b.ucret ? `, ${e(b.ucret)}` : ""}</p>${b.adim.map(s => (s.yuru ? "<p>🚶 Yürü</p>" : `<p><i class="gr-hat"${s.renk ? ` style="background:${s.renk}"` : ""}>${e(s.hat || s.tur)}</i> ${e(s.bin)} durağından ${e(s.yon)} yönüne bin, ${s.say} durak sonra ${e(s.in)} durağında in.</p>`)).join("")}<small translate="no">Google Maps</small>`;
  return `<div class="gr-yol"><span>${yur ? `🚶 ${Math.max(1, d)} dakika` : `🚇 yaklaşık ${yolDk(a, y)} dakika`}</span>${mapsKey() && !yur ? `<button onclick="grNasil(${gun},${i})">Hangi hat?</button>` : ""}${dis(haritaYol(a, y, yur ? "walking" : "transit"), "Yol tarifi", "")}${ayrinti}</div>`;
}
function gunSayfasi(g, i) {
  const x = g.gun[i], b = yerBul(g), h = g.hava[x.tarih], s = g.sehir[x.s], l = x.l.filter(d => b(d.y)), nokta = l.map(d => b(d.y)), ben1 = kendi(g, i);
  let top = 0;
  nokta.forEach((y, j) => { const d = j ? yurume(nokta[j - 1], y) : 0; if (d && d <= 30) top += d; });
  const satir = [...l.map((d, j) => ({ t: d.t, h: durakHtml(g, i, d, j, x.l.indexOf(d), nokta) })), ...ben1.map(k => ({ t: k.time || "99", h: `<div class="gr-durak kendi${k.done ? " bitti" : ""}"><button class="kk-kut" onclick="toggleItineraryItem(${k.id});kkCiz()" aria-label="Bitti">${k.done ? "✓" : ""}</button><span><b>${e(k.time || "")} ${e(k.text)}</b><small>Kendi planın</small></span></div>` }))].sort((p, q) => p.t.localeCompare(q.t));
  const kisaltBtn = nokta.filter(y => y?.lat).length >= 3 ? `<div style="margin:6px 0;"><button class="btn btn-xs btn-cyan" onclick="geziRotaKisalt(${g.id},${i})">🧭 Yürüyüşü kısalt</button></div>` : "";
  return [`${i + 1}. gün, ${s.ad}`, `<div class="cz-cip">${g.gun.map((_, j) => `<button class="${j === i ? "dolu" : ""}" onclick="grGun(${j})">${j + 1}. gün</button>`).join("")}</div>${kisaltBtn}
    <p class="mz-ozet">${e(formatShortDate(x.tarih))} ${HAFTA[haftaGun(x.tarih)]}. ${h ? `${h.min}° / ${h.max}°, yağmur ihtimali yüzde ${h.yagis}. ` : ""}Güneş ${batim(g, i) || "batmıyor"}. ${top ? `Duraklar arası yaklaşık ${top} dakika yürüyüş.` : ""}</p>
    ${nokta.length ? `${mapsKey() && navigator.onLine !== false ? `<iframe class="gr-harita" title="Günün haritası" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen src="${e(gomuluHarita(nokta))}"></iframe>` : `<div class="gr-harita" id="grHarita"></div>`}
    ${nokta.length > 1 ? dis(haritaYol(nokta[0], nokta.at(-1), "walking", ornek(nokta.slice(1, -1), 9)), "🗺️ Günün rotasını Google Haritalar'da aç", "kk-d dolu tam") : ""}` : `<p class="mr-not">Bu gün boş.</p>`}
    ${satir.map(z => z.h).join("")}
    <div class="kk-dugmeler">${g.eski?.[i] ? `<button class="kk-d" onclick="grEski(${g.id},${i})">↩ Eski plana dön</button>` : ""}<button class="kk-d" onclick="grGunKur(${g.id},${i})">Günü yeniden kur</button><button class="kk-d" onclick="grKendi(${i + 1})">＋ Kendi durağın</button>${g.sehir.length > 1 ? `<button class="kk-d" onclick="grSehir(${g.id},${i})">Bu günün şehrini değiştir</button>` : ""}${l.some(d => d.bitti) ? `<button class="kk-d dolu" onclick="grOzet(${g.id},${i})">🌍 Dünyam'a işle</button>` : ""}</div>`];
}
const ornek = (l, n) => (l.length <= n ? l : l.filter((_, i) => i % Math.ceil(l.length / n) === 0));
function durakHtml(g, gun, d, j, i, nokta) {
  const y = nokta[j], a = acikAyar === i;
  return `${j ? yolYazi(nokta[j - 1], y, gun, i) : ""}<div class="gr-durak${d.bitti ? " bitti" : ""}"><button class="gr-durak-bas" onclick="grYer(${g.id},'${y.id}')">${kapakFoto(y, "kucuk")}<span><small>${j + 1}. durak, ${e(d.t)}</small><b>${e(y.ad)}</b><small>${e(y.tabak ? `${y.tabak} iste` : y.icki || y.neden)}</small>${y.bilet === "sart" && !y.alindi ? "<small class='gr-sari'>🎟️ Bileti önceden al</small>" : ""}</span></button><div class="gr-iki"><button class="kk-kut" onclick="grBitti(${g.id},${gun},${i})" aria-label="Bitti">${d.bitti ? "✓" : ""}</button><button class="kk-d" onclick="grAyar(${i})" aria-label="Değiştir" aria-expanded="${a}">⋯</button></div>
    ${a ? `<div class="kk-dugmeler"><button class="kk-d dolu" onclick="grDegis(${g.id},${gun},${i})">🔄 Başkasını koy</button><button class="kk-d" onclick="grSil(${g.id},${gun},${i})">Çıkar</button><label class="kk-d">Saat <input type="time" value="${e(d.t)}" onchange="grSaat(${g.id},${gun},${i},this.value)" /></label></div>` : ""}</div>`;
}
function yerSayfasi(g, kimlik) {
  const y = yerBul(g)(kimlik), s = g.sehir[y.s], c = canli[kimlik], c1 = c?.y, gf = (c1?.foto || []).map(f => ({ u: googleHazir(f.ad), k: f.kim, g: 1 })).filter(f => f.u), fl = [...(y.foto || []), ...gf], plan = g.gun.findIndex(x => x.l.some(d => d.y === kimlik));
  const kunye = (f) => [f.temsil ? `mekanın değil, ${f.temsil} fotoğrafı` : "", f.belki ? "bu yer olmayabilir" : "", f.k].filter(Boolean).join(", ");
  return [y.ad, `${fl.length ? `<div class="gr-galeri">${fl.map(f => `<figure>${resim(f, y.ad)}<figcaption>${e(kunye(f))}${f.g ? ` <span translate="no">Google Maps</span>` : ""}</figcaption></figure>`).join("")}</div>` : `<div class="gr-foto buyuk"><i>${IKON[y.tur]}</i></div>`}
    <span class="gr-cip duz">${cipler(y)}</span>${y.orj !== y.ad ? `<small translate="no">${e(y.orj)}</small>` : ""}
    ${g.bit >= todayISO() || y.sevmedik ? yerIste(g, y) : ""}
    <p class="gr-anlat">${e(y.neden)}</p>${y.fark ? `<p class="gr-yon">💡 ${e(y.fark)}</p>` : ""}
    ${y.yk ? `<p class="mr-not">Açık haritada kaydı yok. Konumunu ${{ adres: "adresinden", semt: "semtinden", merkez: "şehir merkezi olarak" }[y.yk.n]} yaklaşık koydum; aşağıdaki düğmeler Google Haritalar'da adıyla arar.</p>` : ""}
    ${y.gorunce ? `<div class="cz-kart"><b>👀 Varınca ne göreceksin</b><p>${e(y.gorunce)}</p></div>` : ""}
    ${y.tabak ? `<div class="cz-kart"><b>🍽️ Ne iste</b><p>${e(y.tabak)}${y.ogun?.length ? `, ${e(y.ogun.map(o => OGUN[o]).join(", "))} için` : ""}</p></div>` : ""}${y.icki ? `<div class="cz-kart"><b>🥂 Ne iç</b><p>${e(y.icki)}</p></div>` : ""}
    ${y.ipucu ? `<div class="cz-kart"><b>📸 İpucu</b><p>${e(y.ipucu)}</p></div>` : ""}
    ${y.biletNot || y.bilet === "sart" ? `<div class="cz-kart"><b>🎟️ Bilet</b><p>${e(y.biletNot || "Önceden al.")}</p>${y.bilet !== "yok" ? `<button class="kk-d" onclick="grBilet(${g.id},'${y.id}')">${y.alindi ? "✓ Alındı" : "Aldık"}</button>` : ""}</div>` : ""}
    <div class="cz-kart"><b>🕙 Saatler</b>${c1?.saatler.length ? `<p>${c1.acik === true ? "Şu an açık. " : c1.acik === false ? "Şu an kapalı. " : ""}${c1.saatler.map(e).join("<br>")}</p><small translate="no">Google Maps</small>` : y.saat ? `<p>${e(y.saat)}</p><small>${y.sk ? `Kaynak: ${dis(y.sk.url, e(y.sk.ad), "")}` : "Doğrulayamadım, gitmeden bak."}</small>` : `<p>Saatini bulamadım, haritadan bak.</p>`}${y.kapali?.length ? `<small>${y.kapali.map(n => HAFTA[n]).join(", ")} kapalı.</small>` : ""}</div>
    ${c1?.puan ? `<p>⭐ ${String(c1.puan).replace(".", ",")} (${c1.oy.toLocaleString("tr-TR")} kişi)${c1.para ? `, ${e(c1.para)}` : ""} <small translate="no">Google Maps</small></p>` : c?.hata ? `<p class="mr-not">${e(c.hata)}</p>` : ""}
    <div class="kk-dugmeler">${dis(c1?.url || haritaYer(y.orj, s.en, y.pid), "🗺️ Haritada aç", "kk-d dolu")}${dis(haritaYol(null, y.lat || y.yk ? y : { ad: `${y.orj}, ${s.en}` }), "🧭 Beni götür")}${dis(googleGorsel(y.orj, s.en), "🖼️ Google'da fotoğraflar")}${c1?.foto.some(f => !googleHazir(f.ad)) ? `<button class="kk-d" onclick="grFoto('${y.id}')">Üç fotoğraf daha</button>` : ""}${muzeMi(y) ? `<button class="kk-d dolu" onclick="grMuze('${y.id}')">🖼️ İçinde ne görmeli</button>` : ""}${/^https:\/\//.test(y.site || "") ? dis(y.site, "Kendi sitesi") : ""}</div>
    ${y.lat && todayISO() <= g.bit ? `<h4 class="cz-h">${plan >= 0 ? `Planda: ${plan + 1}. gün` : "Hangi güne ekleyeyim?"}</h4>${plan < 0 ? `<div class="cz-cip">${g.gun.map((x, i) => (x.s === y.s ? `<button onclick="grEkle(${g.id},'${y.id}',${i})">${i + 1}. gün</button>` : "")).join("")}</div>` : `<button class="kk-d" onclick="grGit('gun',${plan})">Günü aç</button>`}` : ""}`];
}
export function grGun(i) { Object.assign(sayfa.at(-1), { no: i }); acikAyar = -1; window.kkCiz(); }
const muzeMi = (y) => y.tur === "gor" && (y.muze || /müze|museum|museo|musée|muzeum/i.test(`${y.ad} ${y.orj}`));
export function grMuze(k) { const g = G(), y = yerBul(g)(k), s = g.sehir[y.s]; window.muzeAc(`${y.orj}, ${s.kod === "TR" ? s.ad : s.en}`, { ad: y.ad, foto: y.foto?.[0]?.u || "", neden: y.neden, gorunce: y.gorunce, saat: y.saat, bilet: y.biletNot, geri: "gezirehber" }); }
export function grKur(id, doldur) { planKur(id, doldur); window.kkPanelKapat(); sayfa = []; requestAnimationFrame(() => document.querySelector(".gr-gun")?.scrollIntoView({ block: "center", behavior: "smooth" })); }
export function grKendi(gun) { window.kkPanelKapat(); window.openApp("seyahat"); window.setSeyahatTab("rota"); const x = document.getElementById("itDayInput"); if (x) x.value = gun; document.getElementById("itTextInput")?.scrollIntoView({ block: "center" }); }
export function grDinle(id, i) { sehriAnlat(id, i); }
export function grDegis(id, gun, i) { acikAyar = -1; durakDegis(id, gun, i); }
export function grSil(id, gun, i) { acikAyar = -1; durakSil(id, gun, i); }
export { rehberHazirla as grHazirla, durakBitti as grBitti, durakSaat as grSaat, planaEkle as grEkle, gunYeniden as grGunKur, gunSehirDegis as grSehir, yerSec as grSec, tabakSec as grTabak, gelisSec as grGelis, mekanBul as grMekan, biletAlindi as grBilet };

// Anahtar yokken harita: numaralı duraklar, açık harita.
function haritaKur() {
  if (harita && !document.body.contains(harita.getContainer())) { harita.remove(); harita = null; }
  const k = document.getElementById("grHarita"), s = sayfa.at(-1), g = G();
  if (!k || k.dataset.kuruldu || s?.ne !== "gun") return;
  k.dataset.kuruldu = 1;
  const l = g.gun[s.no].l.map(d => yerBul(g)(d.y)).filter(y => y?.lat && !y.gk);
  if (!window.L || !l.length) { k.remove(); return; }
  harita = window.L.map(k, { zoomControl: false, attributionControl: true });
  let geldi = false, yok = 0;
  window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", maxZoom: 19 }).on("tileload", () => { geldi = true; }).on("tileerror", () => { if (!geldi && ++yok === 3) k.classList.add("bos"); }).addTo(harita);
  const p = l.map(y => [y.lat, y.lng]);
  window.L.polyline(p, { color: "#3b82f6", weight: 3, dashArray: "6 6" }).addTo(harita);
  l.forEach((y, i) => window.L.marker(p[i], { icon: window.L.divIcon({ className: "gr-no", html: String(i + 1), iconSize: [26, 26] }) }).bindPopup(e(y.ad)).addTo(harita));
  harita.fitBounds(p, { padding: [26, 26], maxZoom: 16 });
}
panelEkle("gezirehber", () => {
  const g = G(), s = sayfa.at(-1);
  if (!g || !s || !SAYFA[s.ne]) return { ad: "📖 Gezi rehberi", ic: `<p class="mr-not">Önce bir gezinin rehberini aç.</p>` };
  const [ad, ic] = SAYFA[s.ne](g, s.no);
  requestAnimationFrame(haritaKur);
  return { ad: e(ad), ic: `<div class="gr">${sayfa.length > 1 ? `<button class="mz-geri" onclick="grGeri()">‹ Geri</button>` : ""}${ic}${["gor", "ye", "ic", "yol"].includes(s.ne) ? `<button class="kk-d tam" onclick="grYenile(${g.id})">Rehberi yeniden hazırla</button>` : ""}${altCubuk(g, s.ne)}</div>` };
});
export function grYenile(id) { window.kkPanelKapat(); sayfa = []; rehberHazirla(id); }
