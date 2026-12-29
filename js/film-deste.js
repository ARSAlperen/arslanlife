// Puanlama destesi: izlenmiş yüzlerce yapımı hızla öğretmek için. En çok izlenen yapımlardan başlar, puanlar geldikçe sevilenlerin benzerlerini de karıştırır.
// Sağa = sevdim (4 yıldız), aşağı = sevmedim (2 yıldız), sola = izlemedim, yukarı = izlemek isterim. Yıldıza dokunmak tam puandır.
import { state, filmAyar, IS, escapeHtml, showToast, filmIs, tik, filmCiz, kaydet, es, adi, filmler, esBul, uygun, tmdb, tmdbAcik, listeKaydi, filmTur, tmdbVar, filmBul, turler, afisRenk, afisIc, puanSayi, benimZevk, detayGetir, detayIsle, disPuan, esIstiyor, yeniId, ozFilm } from "./film-veri.js?v=9.48.10";
import { tamAc, tamCiz, tamBaslik, tamSonra, tamAd } from "./film-tam.js?v=9.48.10";

// Kartı parmakla sürükler. y: { sag, sol, yukari, asagi }; olmayan yöne kart gitmez.
export function surukle(k, y) {
  if (!k || k._surukle) return; // yerinde güncellenen ekranda aynı kart ikinci kez bağlanmaz
  k._surukle = true;
  let x0 = 0, y0 = 0, dx = 0, dy = 0, tut = false, bitti = false;
  const ip = (s, v) => { const e = k.querySelector(`strong.${s}`); if (e) e.style.opacity = Math.max(0, Math.min(1, (v - 24) / 60)); }, yatay = () => Math.abs(dx) >= Math.abs(dy);
  const goster = () => { ip("ev", yatay() ? dx : 0); ip("ha", yatay() ? -dx : 0); ip("yu", yatay() ? 0 : -dy); ip("as", yatay() ? 0 : dy); };
  k.addEventListener("pointerdown", (e) => { if (bitti) return; tut = true; x0 = e.clientX; y0 = e.clientY; dx = dy = 0; k.setPointerCapture?.(e.pointerId); k.style.transition = "none"; });
  k.addEventListener("pointermove", (e) => {
    if (!tut) return;
    dx = e.clientX - x0; dy = y.yukari || y.asagi ? e.clientY - y0 : 0;
    k.style.transform = `translate(${dx}px,${dy}px) rotate(${dx * 0.045}deg)`;
    goster();
  });
  const birak = () => {
    if (!tut) return;
    tut = false;
    const yon = yatay() ? (dx > 85 ? "sag" : dx < -85 ? "sol" : "") : dy < -85 ? "yukari" : dy > 85 ? "asagi" : "";
    k.style.transition = "transform 0.2s ease, opacity 0.2s ease";
    if (!yon || !y[yon]) { k.style.transform = ""; dx = dy = 0; goster(); return; }
    bitti = true;
    k.style.transform = { sag: "translateX(440px) rotate(18deg)", sol: "translateX(-440px) rotate(-18deg)", yukari: "translateY(-640px)", asagi: "translateY(640px)" }[yon];
    k.style.opacity = "0";
    setTimeout(() => y[yon](), 170);
  };
  k.addEventListener("pointerup", birak);
  k.addEventListener("pointercancel", birak);
}

const SUZ = {
  benim: ["Puansızlarım", ""], hepsi: ["Karışık", ""], film: ["Film", ""], dizi: ["Dizi", ""], yerli: ["Yerli", "&with_original_language=tr"], doksan: ["80 ve 90’lar", ["1980-01-01", "1999-12-31"]], iki: ["2000’ler", ["2000-01-01", "2012-12-31"]], yeni: ["Son yıllar", ["2019-01-01", "2030-12-31"]], anime: ["Animasyon", "&with_genres=16"]
};
let suz = "hepsi", deste = [], sayfa = {}, yukleniyor = false, geri = [], oturum = 0, sevilenSira = [], bos = false, cizSaat = 0, bakilan = null;
const skipKod = (x) => `${filmTur(x)}_${x.id}`;
// "Puansızlarım": izlendi diye duran ama puanı olmayanlar, dosyadan aktarılanlar da burada puanlanır.
const puanBekler = (f) => f?.status === "izledim" && !(Number(f.myRate) > 0) && !filmAyar().puansizGec.includes(skipKod(f));
const elendi = (x) => (suz === "benim" ? !puanBekler(filmBul(x)) : (state.filmSkipped || []).includes(skipKod(x)) || Boolean(filmBul(x)));
const aralik = (v, tv) => (Array.isArray(v) ? `&${tv ? "first_air_date" : "primary_release_date"}.gte=${v[0]}&${tv ? "first_air_date" : "primary_release_date"}.lte=${v[1]}` : v);
async function doldur() {
  if (suz === "benim") { deste = filmler().filter(f => puanBekler(f) && uygun(f)); return; }
  if (yukleniyor || !tmdbAcik()) return;
  yukleniyor = true;
  const bu = suz, n = (sayfa[bu] = (sayfa[bu] || 0) + 1), ek = SUZ[bu][1], gelen = [];
  const kesif = (tv) => tmdb(`discover/${tv ? "tv" : "movie"}`, `&sort_by=vote_count.desc&page=${n}${aralik(ek, tv)}`).then(d => (d?.results || []).map(x => listeKaydi(x, tv ? "tv" : "movie")));
  try {
    const [f, d] = await Promise.all([bu === "dizi" ? [] : kesif(false), bu === "film" ? [] : kesif(true)]);
    // Eşin puanladığı yapımları büyük ihtimalle birlikte izlediniz, önce onlar gelir.
    if (bu === "hepsi" && n === 1) gelen.push(...(state.partnerFilms || []).filter(x => x && !x.deleted && x.status === "izledim" && tmdbVar(x)).slice(0, 40));
    for (let i = 0; i < Math.max(f.length, d.length); i++) { if (f[i]) gelen.push(f[i]); if (d[i] && (bu === "dizi" || i % 2 === 0 || !f.length)) gelen.push(d[i]); }
    if (bu === "hepsi" && benimZevk().n >= 15) {
      if (!sevilenSira.length) sevilenSira = filmler().filter(x => tmdbVar(x) && Number(x.myRate) >= 4.5).sort(() => Math.random() - 0.5);
      const x = sevilenSira.shift();
      if (x) { const b = ((await tmdb(`${filmTur(x)}/${x.id}/recommendations`))?.results || []).map(y => listeKaydi(y, filmTur(x))).filter(y => y.oy > 800).slice(0, 6); b.forEach((y, i) => gelen.splice(Math.min(gelen.length, i * 5 + 3), 0, y)); }
    }
  } finally { yukleniyor = false; }
  if (bu !== suz) return;
  const var_ = new Set(deste.map(skipKod)), once = deste.length;
  for (const x of gelen) if (x.poster && uygun(x) && !elendi(x) && !var_.has(skipKod(x))) { var_.add(skipKod(x)); deste.push(x); }
  bos = gelen.length === 0;
  if (deste.length - once < 3 && !bos && n < 60) { await doldur(); return; }
  if (tamAd() === "deste") tamCiz();
}
const ust = () => { while (deste.length && elendi(deste[0])) deste.shift(); return deste[0]; };
// Dış puan yalnız kartta durup bakınca alınır: hızlı geçilen yüzlerce kart günlük hakkı bitirmesin.
function puanGetir(x) {
  if (bakilan === x) return;
  clearTimeout(cizSaat);
  bakilan = x;
  if (x.metaUpdatedAt || !x.id) return;
  cizSaat = setTimeout(async () => { if (ust() !== x || tamAd() !== "deste") return; const d = await detayGetir(x); if (d) { detayIsle(x, d); const e = document.getElementById("dsPuan"); if (e && ust() === x) e.innerHTML = disPuan(x); } }, 900);
}
function ogrendim() {
  const z = benimZevk(), l = Object.entries(z.tur).filter(([, o]) => o.n >= 4).sort((a, b) => b[1].ort - a[1].ort);
  if (z.n < 10) return `${10 - z.n} puan daha ver, zevkini anlatmaya başlayayım.`;
  if (l.length < 2) return `${z.n} yapımdan öğrendim.`;
  return `${z.n} yapımdan öğrendim: ${l[0][0]} ${puanSayi(l[0][1].ort.toFixed(1))}, ${l.at(-1)[0]} ${puanSayi(l.at(-1)[1].ort.toFixed(1))}.`;
}
function ekran() {
  const x = ust(), z = benimZevk(), e = x && esBul(x), basamak = [25, 50, 100, 200, 300, 500, 1000].find(b => b > z.n) || z.n + 100;
  return `${tamBaslik("İzlediklerini puanla", `${z.n} puan verdin${oturum ? `, şimdi ${oturum}` : ""}`, `<button class="ft-geri" ${tik("desteGeri")} ${geri.length ? "" : "disabled"} aria-label="Son kartı geri al">↩︎</button>`)}
    <div class="ft-ic ds"><div class="ds-yol"><i style="width:${Math.min(100, Math.round(z.n / basamak * 100))}%"></i></div><p class="soluk">${escapeHtml(ogrendim())} Sıradaki basamak ${basamak}.</p>
    <div class="fv-cip">${Object.entries(SUZ).filter(([k]) => k !== "benim" || suz === "benim" || filmler().some(puanBekler)).map(([k, [ad]]) => `<button class="${k === suz ? "sec" : ""}" ${tik("desteSuz", k)}>${ad}</button>`).join("")}</div>
    ${x ? `<div class="ft-deste">${deste[1] ? `<div class="ft-kart arka" style="background:${afisRenk(deste[1].title)}">${afisIc(deste[1], "w500")}</div>` : ""}<div class="ft-kart" id="dsKart" style="background:${afisRenk(x.title)}">${afisIc(x, "w500")}<strong class="ev">SEVDİM</strong><strong class="ha">${suz === "benim" ? "GEÇ" : "İZLEMEDİM"}</strong><strong class="yu">${suz === "benim" ? "" : "İSTERİM"}</strong><strong class="as">SEVMEDİM</strong></div></div>
    <div class="ft-alt"><b>${escapeHtml(x.title)}</b><p>${[x.year, filmTur(x) === "tv" ? "Dizi" : "Film", turler(x).slice(0, 2).join(", ")].filter(Boolean).map(escapeHtml).join(" · ")}</p><p class="puan" id="dsPuan">${disPuan(x)}</p>${e?.status === "izledim" ? `<p class="soluk">${adi(es())} izlemiş. Puanını sen verince defterde görürsün.</p>` : esIstiyor(x) ? `<p class="soluk">💞 ${adi(es())} bunu istiyor.</p>` : ""}</div>
    <div class="ds-yildiz" role="group" aria-label="İzledim, puanım">${[1, 2, 3, 4, 5].map(n => `<button aria-label="${n} yıldız" ${tik("destePuan", n)}>★<small>${n}</small></button>`).join("")}</div>
    <div class="fv-ikili">${suz === "benim" ? `<button ${tik("desteYok")}>Hatırlamıyorum, geç</button>` : `<button ${tik("desteYok")}>İzlemedim</button><button ${tik("desteIster")}>📌 İsterim</button>`}</div>`
    : `<div class="fv-kart orta"><b>${yukleniyor ? "Kartlar geliyor…" : !tmdbAcik() ? "Kartlar için TMDB anahtarı gerekiyor" : suz === "benim" ? "İzlediklerinin hepsi puanlı 🎉" : "Bu türün kartları bitti"}</b><p>${yukleniyor ? "" : !tmdbAcik() ? "Ayarlar'dan ekleyebilirsin." : "Yukarıdan başka bir tür seç."}</p></div>`}</div>`;
}
function bitir(is) {
  geri = [is, ...geri].slice(0, 30);
  deste.shift();
  kaydet();
  if (deste.length < 8) doldur();
  tamCiz();
}
function izledim(puan) {
  const x = ust();
  if (!x) return;
  if (suz === "benim") { const f = filmBul(x); f.myRate = puan; f.updatedAt = Date.now(); oturum++; bitir({ x, puan: f }); return; }
  // Ne zaman izlendiği bilinmez: gün yazılmaz, defterin takvimi ve biletler bu yüzden karışmaz.
  const f = { ...ozFilm(x), id: x.id, status: "izledim", myRate: puan, favorite: false, addedAt: yeniId() };
  delete f.providers; delete f.trailerKey;
  state.films.unshift(f);
  oturum++;
  bitir({ x, f });
}
filmIs({
  deste: () => { geri = []; oturum = 0; deste = deste.filter(x => !elendi(x)); tamAc("deste", ekran, { kapan: () => { clearTimeout(cizSaat); bakilan = null; setTimeout(filmCiz, 0); } }); tamSonra(() => { const x = ust(); if (!x) return; surukle(document.getElementById("dsKart"), { sag: () => izledim(4), asagi: () => izledim(2), sol: yok, ...(suz === "benim" ? {} : { yukari: ister }) }); puanGetir(x); }); if (deste.length < 8) doldur().then(() => tamAd() === "deste" && tamCiz()); },
  desteBenim: () => { suz = "benim"; deste = []; IS.deste(); },
  desteSuz: (k) => { suz = k; geri = []; deste = []; bos = false; sayfa[k] = 0; tamCiz(); doldur().then(() => tamAd() === "deste" && tamCiz()); }, destePuan: (n) => izledim(n), desteYok: () => yok(), desteIster: () => ister(),
  desteGeri: () => {
    const s = geri.shift();
    if (!s) return;
    if (s.puan) { s.puan.myRate = 0; oturum = Math.max(0, oturum - 1); } else if (s.gec) filmAyar().puansizGec = filmAyar().puansizGec.filter(k => k !== s.gec);
    else if (s.f) { state.films = state.films.filter(f => f !== s.f && !(f.id === s.f.id && filmTur(f) === filmTur(s.f))); if (s.f.status === "izledim") oturum = Math.max(0, oturum - 1); } else state.filmSkipped = (state.filmSkipped || []).filter(k => k !== s.kod);
    deste.unshift(s.x); kaydet(); tamCiz();
  }
});
function yok() { const x = ust(); if (!x) return; const kod = skipKod(x); if (suz === "benim") { filmAyar().puansizGec.push(kod); bitir({ x, gec: kod }); return; } state.filmSkipped = [...(state.filmSkipped || []), kod]; bitir({ x, kod }); }
function ister() {
  const x = ust();
  if (!x) return;
  const f = { ...ozFilm(x), status: "izleyecegim", myRate: 0, favorite: false, addedAt: yeniId() };
  state.films.unshift(f);
  if (esIstiyor(x)) showToast(`💞 “${x.title}” ikinizin de listesinde!`, { type: "success" });
  bitir({ x, f });
}
