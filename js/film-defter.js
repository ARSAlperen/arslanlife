// Film defteri: izleme takvimi, bilet kutusu, zevkimiz (iki daire), yılımız ve Arslan Ödülleri.
import { radarOku, radarYaz } from "./firebase.js?v=9.48.10";
import { fotoKucult } from "./ui.js?v=9.48.10";
import { escapeHtml, todayISO, showToast, filmIs, tik, filmCiz, anahtar, kaydet, ben, es, adi, filmler, esFilmler, gunYaz, puanSayi, yildizlar, afisRenk, afisIc, filmBul, esBul, filmKod, filmTur, izlemeler, izlemeSil, seanslar, ortakBul, benimYaz, benimZevk, esZevk, fikirBirligi, turler } from "./film-veri.js?v=9.48.10";
import { tamAc, tamCiz, tamBaslik } from "./film-tam.js?v=9.48.10";
import { kedi } from "./ev-cizim.js?v=9.48.10";

const rozet = (kim) => `<i class="fv-kisi ${kim}">${adi(kim)[0]}</i>`;
let sekme = "takvim", ay = "", gun = "", bilet = "", biletAdet = 20, tik_ = 0;

// İki kişinin izlemeleri tek satırda: aynı gün aynı yapım bir kez görünür.
export function izlemeDefteri() {
  const m = new Map();
  const ekle = (l, kim) => l.forEach(f => izlemeler(f).forEach(v => {
    const k = `${filmKod(f)}|${v.t}`, o = m.get(k) || { f, t: v.t, kim: new Set(), yer: "ev", not: {}, puan: {} };
    o.kim.add(kim);
    if (v.yer === "sinema") o.yer = "sinema";
    ["koltuk", "foto", "p"].forEach(a => { if (v[a]) o[a] = v[a]; });
    if (v.not) o.not[kim] = v.not;
    if (kim === ben()) { o.benim = v; o.f = f; }
    m.set(k, o);
  }));
  ekle(filmler(), ben()); ekle(esFilmler(), es());
  // Dizi bölümleri yalnız ortak seanslardan gelir.
  seanslar().filter(s => s.bitti && s.bolum && s.gun).forEach(s => { const k = `${filmKod(s.film)}|${s.gun}`, o = m.get(k) || { f: filmBul(s.film) || s.film, t: s.gun, kim: new Set(s.kim), yer: "ev", not: {}, puan: {}, bolum: 0, p: s.p }; if (o.bolum != null) { o.bolum++; o.bolumAd = `${s.bolum.s}. sezon ${s.bolum.b}. bölüm`; } m.set(k, o); });
  return [...m.values()].map(o => ({ ...o, puan: { [ben()]: Number(filmBul(o.f)?.myRate) || 0, [es()]: Number(esBul(o.f)?.myRate) || 0 } })).sort((a, b) => (a.t < b.t ? 1 : a.t > b.t ? -1 : 0));
}
const sure = (l) => Math.round(l.reduce((t, o) => t + (Number(o.f.runtime) || (filmTur(o.f) === "tv" ? 45 : 110)) * (o.bolum || (filmTur(o.f) === "tv" ? 8 : 1)), 0) / 60);

// ---------- 4.2 takvim ----------
const ayKay = (a, n) => { const [y, m] = a.split("-").map(Number), d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
function takvim() {
  ay ||= todayISO().slice(0, 7);
  const l = izlemeDefteri(), bu = l.filter(o => o.t.startsWith(ay)), [y, m] = ay.split("-").map(Number), bos = (new Date(y, m - 1, 1).getDay() + 6) % 7, son = new Date(y, m, 0).getDate(), fikir = fikirBirligi(f => izlemeler(f).some(v => v.t.startsWith(ay))), secili = gun.startsWith(ay) ? bu.filter(o => o.t === gun) : [];
  return `<div class="fd-ay"><b>${new Date(y, m - 1, 1).toLocaleDateString("tr-TR", { month: "long", year: "numeric" })}</b><button aria-label="Önceki ay" ${tik("defterAy", -1)}>‹</button><button aria-label="Sonraki ay" ${tik("defterAy", 1)} ${ay >= todayISO().slice(0, 7) ? "disabled" : ""}>›</button></div>
    <div class="fd-takvim">${["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"].map(g => `<small>${g}</small>`).join("")}${"<span></span>".repeat(bos)}${Array.from({ length: son }, (_, i) => {
    const t = `${ay}-${String(i + 1).padStart(2, "0")}`, g = bu.filter(o => o.t === t);
    return `<button class="${t === gun ? "sec" : ""} ${t === todayISO() ? "bugun" : ""}" ${g.length ? tik("defterGun", t) : "disabled"} aria-label="${i + 1}${g.length ? `, ${escapeHtml(g.map(o => o.f.title).join(", "))}` : ""}"><i>${i + 1}</i>${g[0] ? `<span style="background:${afisRenk(g[0].f.title)}">${afisIc(g[0].f, "w154")}</span>` : ""}${g.length > 1 ? `<em>+${g.length - 1}</em>` : ""}</button>`;
  }).join("")}</div>
    ${secili.map(kayit).join("")}
    <div class="fd-sayi"><div><b>${bu.length}</b><small>izleme</small></div><div><b>${sure(bu)}</b><small>saat</small></div><div><b>${fikir.yuzde == null ? "–" : `%${fikir.yuzde}`}</b><small>aynı fikir</small></div></div>
    ${l.length ? "" : `<div class="fv-kart orta soluk">Film bitince “İzledik” de, o gün afişiyle dolsun. Eskilerini film sayfasındaki ••• altından gününe yazabilirsin.</div>`}`;
}
const kayit = (o) => `<div class="fv-kart fd-kayit"><button ${tik("detay", anahtar(o.f))}><span class="fv-kucuk" style="background:${afisRenk(o.f.title)}">${afisIc(o.f, "w154")}</span></button><div><b>${escapeHtml(o.f.title)}</b><small>${gunYaz(o.t, { weekday: "long", day: "numeric", month: "long" })}, ${o.yer === "sinema" ? "sinemada" : o.p ? escapeHtml(o.p) : "evde"}${o.bolum ? `, ${o.bolum > 1 ? `${o.bolum} bölüm` : o.bolumAd}` : ""}</small>${["alperen", "zeynep"].filter(k => o.kim.has(k)).map(k => `<p>${rozet(k)} ${o.puan[k] ? yildizlar(o.puan[k]) : "<small>puansız</small>"}${o.not[k] ? ` <q>${escapeHtml(o.not[k])}</q>` : ""}</p>`).join("")}${o.benim ? `<button class="duz" ${tik("biletAc", `${filmKod(o.f)}|${o.t}`)}>🎟️ Bilete ve nota bak</button>` : ""}</div></div>`;

// ---------- 4.3 bilet kutusu ----------
const BILET = ["#f7e6c4", "#f5c04a", "#cfe6ea", "#e8c4ee", "#f6a56a", "#c9e5b5"];
const fotoBellek = new Map();
function fotoGetir(id) {
  if (fotoBellek.has(id)) return fotoBellek.get(id);
  fotoBellek.set(id, "");
  radarOku(`foto_${id}`).then(d => { if (d?.v) { fotoBellek.set(id, d.v); tamCiz(); } }).catch(() => fotoBellek.delete(id));
  return "";
}
function biletler() {
  const l = izlemeDefteri().filter(o => !o.bolum), acik = bilet && l.find(o => `${filmKod(o.f)}|${o.t}` === bilet);
  if (acik) {
    const v = acik.benim || {}, foto = acik.foto ? fotoGetir(acik.foto) : "";
    return `<button class="fv-genis" ${tik("biletAc", "")}>‹ Bütün biletler</button>${kocan(acik, 0)}
      <div class="fv-kart fd-form"><div class="fv-cip">${[["ev", "🛋️ Evde"], ["sinema", "🎬 Sinemada"]].map(([k, ad]) => `<button class="${acik.yer === k ? "sec" : ""}" ${tik("biletYaz", "yer", k)}>${ad}</button>`).join("")}</div>
      <label>Koltuk<input maxlength="12" value="${escapeHtml(v.koltuk || "")}" placeholder="F 7-8" onchange="flm('biletYaz','koltuk',encodeURIComponent(this.value))" /></label><label>O akşamdan bir not<input maxlength="160" value="${escapeHtml(v.not || "")}" placeholder="Ne yediniz, ne konuştunuz" onchange="flm('biletYaz','not',encodeURIComponent(this.value))" /></label>
      ${foto ? `<img class="fd-foto" src="${foto}" alt="Biletin fotoğrafı" />` : ""}<label class="fv-genis">📷 ${acik.foto ? "Fotoğrafı değiştir" : "Gerçek biletin fotoğrafı"}<input type="file" accept="image/*" hidden onchange="flm('biletFoto',this)" /></label>${acik.benim ? `<button class="fv-genis kirmizi" ${tik("biletSil")}>Bu izlemeyi defterden çıkar</button>` : ""}</div>`;
  }
  return l.length ? `<p class="soluk">${l.length} bilet</p>${l.slice(0, biletAdet).map((o, i) => kocan(o, i)).join("")}${l.length > biletAdet ? `<button class="fv-genis" ${tik("biletDaha")}>${l.length - biletAdet} bilet daha</button>` : ""}` : `<div class="fv-kart orta soluk">Günü belli her izleme burada bir bilet koçanı olur.</div>`;
}
const kocan = (o, i) => `<button class="fd-bilet" style="background:${BILET[i % BILET.length]};transform:rotate(${[-0.9, 0.8, -0.4, 1][i % 4]}deg)" ${tik("biletAc", `${filmKod(o.f)}|${o.t}`)}><span style="background:${afisRenk(o.f.title)}">${afisIc(o.f, "w154")}</span><div><small>ARSLAN SİNEMASI</small><b>${escapeHtml(o.f.title)}</b><small>${o.t.split("-").reverse().map((x, n) => (n === 2 ? x.slice(2) : x)).join(".")} · ${o.yer === "sinema" ? "sinema" : "evde"}</small></div><em>KOLTUK<b>${escapeHtml(o.koltuk || (o.kim.size > 1 || (o.benim?.kim || 1) > 1 ? "1-2" : "1"))}</b></em></button>`;
function biletFilm() { const [kod, t] = bilet.split("|"), f = filmler().find(x => filmKod(x) === kod); return { f, t }; }
function biletDegis(yeni) {
  const { f, t } = biletFilm();
  if (!f) { showToast(`Bu bilet yalnız ${adi(es())} tarafında kayıtlı.`); return; }
  f.izlenmeler = izlemeler(f).map(v => (v.t === t ? { ...v, ...yeni } : v));
  f.updatedAt = Date.now();
  kaydet(); tamCiz();
}

// ---------- 6.3 zevkimiz ----------
function zevk() {
  const a = benimZevk(), b = esZevk(), T = [...new Set([...Object.keys(a.tur), ...Object.keys(b.tur)])].map(t => ({ t, a: a.tur[t]?.n >= 2 ? a.tur[t].w : null, b: b.tur[t]?.n >= 2 ? b.tur[t].w : null })), iyi = 0.35;
  const orta = T.filter(x => x.a >= iyi && x.b >= iyi).sort((x, y) => Math.min(y.a, y.b) - Math.min(x.a, x.b)).slice(0, 4), sol = T.filter(x => x.a >= iyi && !orta.includes(x) && !(x.b >= iyi)).sort((x, y) => y.a - x.a).slice(0, 3), sag = T.filter(x => x.b >= iyi && !orta.includes(x) && !(x.a >= iyi)).sort((x, y) => y.b - x.b).slice(0, 3);
  const [L, R, lk, rk] = ben() === "alperen" ? [sol, sag, "alperen", "zeynep"] : [sag, sol, "alperen", "zeynep"];
  const nokta = (l, x, w, renk) => l.map((o, i) => { const y = 150 + (i - (l.length - 1) / 2) * 52, r = 6 + Math.min(9, Math.abs(w(o)) * 6); return `<circle cx="${x}" cy="${y - 9}" r="${r.toFixed(1)}" fill="${renk}"/><text x="${x}" y="${(y + 13).toFixed(0)}" text-anchor="middle">${escapeHtml(o.t)}</text>`; }).join("");
  const w1 = (o) => (ben() === "alperen" ? o.a : o.b), w2 = (o) => (ben() === "alperen" ? o.b : o.a), f = fikirBirligi(), kavga = [...f.l].sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b))[0];
  if (a.n < 5 || b.n < 5) return `<div class="fv-kart orta"><b>Daireler için puan gerekiyor</b><p>Sen ${a.n}, ${adi(es())} ${b.n} puan verdi. İkiniz de en az beş puan verince zevkleriniz burada kesişir.</p><button class="ft-sari" ${tik("deste")}>İzlediklerini puanla</button></div>`;
  const sureOrta = f.l.filter(x => x.a >= 4 && x.b >= 4 && x.f.runtime && filmTur(x.f) !== "tv"), ort = sureOrta.length >= 3 ? Math.round(sureOrta.reduce((t, x) => t + x.f.runtime, 0) / sureOrta.length) : 0;
  return `<p class="soluk">${a.n} ve ${b.n} puandan çıktı</p><svg class="fd-venn" viewBox="0 0 354 300" role="img" aria-label="Ortak sevdikleriniz: ${escapeHtml(orta.map(o => o.t).join(", ") || "henüz yok")}"><circle cx="122" cy="150" r="118" fill="#2563eb" opacity=".34"/><circle cx="232" cy="150" r="118" fill="#db2777" opacity=".34"/><text class="ad" x="70" y="22" fill="#93c5fd">${adi(lk)}</text><text class="ad" x="284" y="22" text-anchor="end" fill="#f9a8d4">${adi(rk)}</text>${nokta(L, 57, w1, "#93c5fd")}${nokta(orta, 177, o => Math.min(o.a, o.b), "#f5b84b")}${nokta(R, 297, w2, "#f9a8d4")}</svg>
    <div class="fv-kart"><b>Ortak formülünüz</b><p>${orta.length ? `${escapeHtml(orta.map(o => o.t.toLocaleLowerCase("tr-TR")).join(", "))}${ort ? `, ${ort} dakika civarı` : ""}. ` : "Şimdilik ortak bir tür çıkmadı. "}${f.yuzde == null ? "" : `Birlikte puanladığınız ${f.l.length} yapımda %${f.yuzde} aynı fikirdesiniz.`}</p></div>
    ${kavga && Math.abs(kavga.a - kavga.b) >= 1 ? `<button class="fv-satirdugme" ${tik("detay", anahtar(kavga.f))}><span>🥊</span><div><b>En büyük anlaşmazlık</b><small>${escapeHtml(kavga.f.title)}: sen ${puanSayi(kavga.a)}, ${adi(es())} ${puanSayi(kavga.b)}</small></div><em>›</em></button>` : ""}
    <button class="ft-sari" ${tik("gece")}>Kesişimden film seç</button><button class="fv-genis" ${tik("deste")}>Daha çok puan ver</button>`;
}

// ---------- yılımız ----------
function yil() {
  const y = todayISO().slice(0, 4), l = izlemeDefteri().filter(o => o.t.startsWith(y)), say = (f) => Object.entries(l.reduce((t, o) => { f(o).forEach(k => { t[k] = (t[k] || 0) + 1; }); return t; }, {})).sort((a, b) => b[1] - a[1]), tur = say(o => turler(o.f)), yon = say(o => (o.f.director?.name && filmTur(o.f) !== "tv" ? [o.f.director.name] : [])), gunler = say(o => [new Date(`${o.t}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "long" })]), en = [...l].filter(o => o.puan.alperen && o.puan.zeynep).sort((a, b) => b.puan.alperen + b.puan.zeynep - a.puan.alperen - a.puan.zeynep)[0];
  const sat = (ikon, ad, alt) => `<div class="fv-satirdugme"><span>${ikon}</span><div><b>${ad}</b><small>${alt}</small></div></div>`;
  return `<div class="fd-sayi"><div><b>${l.length}</b><small>izleme</small></div><div><b>${sure(l)}</b><small>saat</small></div><div><b>${l.filter(o => o.yer === "sinema").length}</b><small>sinemada</small></div></div>
    ${l.length ? `${tur[0] ? sat("🎭", escapeHtml(tur[0][0]), `En çok izlediğiniz tür, ${tur[0][1]} kez`) : ""}${yon[0]?.[1] > 1 ? sat("🎬", escapeHtml(yon[0][0]), `${yon[0][1]} filmini izlediniz`) : ""}${gunler[0] ? sat("📅", `Film gününüz ${escapeHtml(gunler[0][0])}`, `${gunler[0][1]} izleme`) : ""}${en ? sat("🏆", escapeHtml(en.f.title), `Ortak puanı en yüksek: ${puanSayi((en.puan.alperen + en.puan.zeynep) / 2)}`) : ""}` : ""}
    <button class="fv-satirdugme altin" ${tik("odul")}><span>🏆</span><div><b>Arslan Ödülleri ${y}</b><small>${odulSoz(y)}</small></div><em>›</em></button>`;
}

// ---------- 4.4 Arslan Ödülleri ----------
const DAL = [["film", "Yılın filmi", () => true], ["aglatan", "Yılın ağlatanı", f => turler(f).some(t => ["Dram", "Romantik"].includes(t))], ["gulduren", "Yılın güldüreni", f => turler(f).includes("Komedi")], ["geren", "Yılın gereni", f => turler(f).some(t => ["Gerilim", "Gizem", "Korku", "Suç"].includes(t))], ["dizi", "Yılın dizisi", null]];
// Geçen yılın töreni şubat sonuna kadar açık kalır.
const odulYil = () => { const t = todayISO(); return Number(t.slice(5, 7)) <= 2 ? String(Number(t.slice(0, 4)) - 1) : t.slice(0, 4); };
function dallar(y) {
  const tekil = [...new Map(izlemeDefteri().filter(o => o.t.startsWith(y)).map(o => [filmKod(o.f), o])).values()].map(o => ({ ...o, ort: (o.puan.alperen + o.puan.zeynep) / ((o.puan.alperen ? 1 : 0) + (o.puan.zeynep ? 1 : 0) || 1) })).sort((a, b) => b.ort - a.ort);
  // Oy verilmiş yapım, puanlar sonradan değişse de adaylardan düşmez.
  const kayit = odulKayit(y), secilen = (k) => Object.values(kayit.kisi || {}).map(x => x?.oy?.[k]).filter(Boolean);
  return DAL.map(([k, ad, s]) => {
    const uyan = tekil.filter(o => (s ? filmTur(o.f) !== "tv" && s(o.f) : filmTur(o.f) === "tv")), ilk = uyan.slice(0, 4);
    return { k, ad, l: [...ilk, ...tekil.filter(o => secilen(k).includes(filmKod(o.f)) && !ilk.includes(o))] };
  }).filter(d => d.l.length >= 2);
}
const odulKayit = (y) => ortakBul(`odul-${y}`) || { id: `odul-${y}`, tur: "odul", yil: y, kisi: {} };
// Kişi oyunu verdiği sırada açık olan dallarla tamam sayılır; sonradan beliren dal töreni kilitlemez.
const tamam = (k, d, kim) => { const g = k.kisi?.[kim], l = d.filter(x => !g?.dallar || g.dallar.includes(x.k)); return l.length > 0 && l.every(x => g?.oy?.[x.k]); };
const toren = (y) => new Date(`${y}-12-31T21:00:00`);
function odulSoz(y) {
  const d = dallar(y), k = odulKayit(y);
  return !d.length ? "Adaylar izledikçe belirir." : tamam(k, d, ben()) ? (tamam(k, d, es()) ? (Date.now() >= toren(y) ? "Zarflar hazır, tören başlasın." : "Oylar zarfta, tören 31 Aralık 21:00") : `${adi(es())} henüz oy vermedi.`) : `${d.length} dalda oyun bekleniyor.`;
}
let acilan = 0;
function odul() {
  const y = odulYil(), d = dallar(y), k = odulKayit(y), benimOy = k.kisi?.[ben()]?.oy || {}, hazir = tamam(k, d, ben()) && tamam(k, d, es()), basladi = hazir && Date.now() >= toren(y), kediler = `<div class="ft-kedi"><svg viewBox="-70 -110 140 114" width="120" height="100" aria-hidden="true">${kedi("luna-otur", 0, 0, 100)}</svg><svg viewBox="-70 -110 140 114" width="120" height="100" aria-hidden="true">${kedi("ra-otur", 0, 0, 100)}</svg></div>`;
  const heykel = `<svg viewBox="0 0 90 120" width="84" height="112" aria-hidden="true"><path d="M20 118h50v-12H20zM28 106h34l-4-12H32z" fill="#a16207"/><path d="M31 94q-6-26 6-36-8-8-6-24l8 7q6-3 12 0l8-7q2 16-6 24 12 10 6 36z" fill="#f5c04a"/><circle cx="40" cy="48" r="2" fill="#713f12"/><circle cx="51" cy="48" r="2" fill="#713f12"/></svg>`;
  const aday = (x, o, sec, is) => `<button class="${sec ? "sec" : ""}" ${is}><span style="background:${afisRenk(o.f.title)}">${afisIc(o.f)}</span><small>${escapeHtml(o.f.title)}</small></button>`;
  let ic;
  if (!d.length) ic = `<div class="fv-kart orta"><p>Bir dalın açılması için o yıl en az iki aday gerekiyor. İzleyip puan verdikçe adaylar kendiliğinden belirir.</p></div>`;
  else if (basladi) {
    ic = `${d.map((x, i) => {
      if (i > acilan) return "";
      if (i === acilan) return `<button class="ft-zarf" ${tik("zarfAc")}>✉️<b>${x.ad}</b><small>Zarfı aç</small></button>`;
      const a = x.l.find(o => filmKod(o.f) === benimOy[x.k]), b = x.l.find(o => filmKod(o.f) === k.kisi[es()].oy[x.k]), kz = a && b ? (a === b ? a : a.ort >= b.ort ? a : b) : a || b;
      return kz ? `<div class="ft-odul"><small>${x.ad}</small>${aday(x, kz, true, tik("detay", anahtar(kz.f)))}<p>${a === b ? "İkinizin de oyu." : `${rozet(ben())} ${escapeHtml(a?.f.title || "boş")}, ${rozet(es())} ${escapeHtml(b?.f.title || "boş")}. Ortak puanı yüksek olan kazandı.`}</p></div>` : "";
    }).join("")}${acilan >= d.length ? kavgaHtml(y) : ""}`;
  } else ic = `${d.map(x => `<h3>${x.ad}</h3><div class="ft-aday">${x.l.map(o => aday(x, o, benimOy[x.k] === filmKod(o.f), tik("odulOy", x.k, filmKod(o.f)))).join("")}</div>`).join("")}<p class="soluk">${hazir ? "Oylarınız zarfta. Tören 31 Aralık 21:00’de açılır." : tamam(k, d, ben()) ? `Oyların tamam. ${adi(es())} de verince zarflar kapanır.` : "Oyun gizli kalır. Afişe dokunman yeter, törene kadar değiştirebilirsin."}</p>`;
  return `${tamBaslik(`Arslan Ödülleri ${y}`, basladi ? "Ve ödül gidiyor…" : "Tören: 31 Aralık 21:00")}<div class="ft-ic orta odul">${heykel}${ic}${kediler}</div>`;
}
function kavgaHtml(y) {
  const k = seanslar().filter(s => s.gun?.startsWith(y) && s.kisi?.alperen?.puan && s.kisi?.zeynep?.puan).map(s => ({ s, f: Math.abs(s.kisi.alperen.puan - s.kisi.zeynep.puan) })).sort((a, b) => b.f - a.f)[0];
  return k?.f >= 1 ? `<div class="ft-odul"><small>Yılın kavgası</small><p><b>${escapeHtml(k.s.film.title)}</b>, ${puanSayi(k.f)} yıldız fark</p></div>` : "";
}

const SEKME = { takvim: ["Takvim", takvim], bilet: ["Biletler", biletler], zevk: ["Zevkimiz", zevk], yil: ["Yılımız", yil] };
const ciz = () => `${tamBaslik("Film defteri")}<div class="ft-ic ${sekme === "bilet" ? "ahsap" : ""}"><div class="fv-cip">${Object.entries(SEKME).map(([k, [ad]]) => `<button class="${k === sekme ? "sec" : ""}" ${tik("defter", k)}>${ad}</button>`).join("")}</div>${SEKME[sekme][1]()}</div>`;
filmIs({
  defter: (k = "takvim") => { sekme = SEKME[k] ? k : "takvim"; bilet = ""; tamAc("defter", ciz, { kapan: () => setTimeout(filmCiz, 0) }); }, defterAy: (n) => { ay = ayKay(ay, n); gun = ""; tamCiz(); }, defterGun: (t) => { gun = gun === t ? "" : t; tamCiz(); },
  biletAc: (k) => { sekme = "bilet"; bilet = k; tamCiz(); }, biletDaha: () => { biletAdet += 40; tamCiz(); }, biletYaz: (alan, v) => { if (["yer", "koltuk", "not"].includes(alan)) biletDegis({ [alan]: String(v).trim().slice(0, 160) }); },
  biletSil: () => { const { f, t } = biletFilm(); if (!f) return; izlemeSil(f, t); bilet = ""; kaydet(); tamCiz(); showToast("Defterden çıktı. Film izlediklerinde duruyor."); },
  biletFoto: async (girdi) => {
    const d = girdi.files?.[0];
    if (!d || tik_) return;
    tik_ = 1;
    showToast("📷 Ekleniyor…");
    try { const v = `data:image/jpeg;base64,${await fotoKucult(d, 900)}`, id = Date.now(); if (!await radarYaz(`foto_${id}`, { v, updatedAt: id })) throw new Error("bulut"); fotoBellek.set(id, v); biletDegis({ foto: id }); } catch (e) { console.warn("Bilet fotoğrafı:", e?.message); showToast("Fotoğraf eklenemedi. İnterneti kontrol edip yeniden dene.", { type: "error" }); } finally { tik_ = 0; }
  },
  odul: () => { acilan = 0; tamAc("odul", odul); }, odulOy: (dal, kod) => { const y = odulYil(), k = odulKayit(y); benimYaz(k, { oy: { ...(k.kisi?.[ben()]?.oy || {}), [dal]: kod }, dallar: dallar(y).map(d => d.k) }); tamCiz(); }, zarfAc: () => { acilan++; tamCiz(); }
});
