// Eski izlemeleri toplu aktarma: Netflix'in izleme dosyası (CSV) telefonda okunur, dosya hiçbir yere gönderilmez; adlar TMDB'de aranır.
// Döküm vermeyen platformlar için ekran görüntüsü yolu film-akil.js'tedir (resimGecmis).
import { state, escapeHtml, showToast, filmIs, tik, filmCiz, kaydet, filmler, filmBul, filmEkle, izlemeYaz, izlemeler, normTitle, filmTur, tmdbAcik, uygun, detayGetir, detayIsle, bolumSay, bolumSira, gunYaz, todayISO, IS } from "./film-veri.js?v=9.48.10";
import { tmdbBul } from "./film-oneri.js?v=9.48.10";
import { tamAc, tamCiz, tamBaslik, tamAd } from "./film-tam.js?v=9.48.10";
import { satir } from "./film.js?v=9.48.10";

// ---------- dosya okuma ----------
export function csvOku(metin) {
  const satirlar = [[]];
  let h = "", tirnak = false;
  const s = String(metin || "").replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (tirnak) { if (c === '"') { if (s[i + 1] === '"') { h += '"'; i++; } else tirnak = false; } else h += c; }
    else if (c === '"') tirnak = true;
    else if (c === ",") { satirlar.at(-1).push(h); h = ""; }
    else if (c === "\n") { satirlar.at(-1).push(h.replace(/\r$/, "")); h = ""; satirlar.push([]); }
    else h += c;
  }
  satirlar.at(-1).push(h.replace(/\r$/, ""));
  return satirlar.filter(x => x.some(Boolean));
}
// Dosyadaki tarih, hesabın diline göre ay ya da gün önce yazılır. Bütün sütuna bakılır; belirsizse yeniden eskiye giden sıra doğru sayılır.
export function tarihleriCoz(l, bugun = todayISO()) {
  const p = l.map(x => (String(x).match(/\d+/g) || []).map(Number)), iso = (y, a, g) => { const yil = y < 100 ? 2000 + y : y, d = new Date(yil, a - 1, g); return a >= 1 && a <= 12 && d.getDate() === g ? `${yil}-${String(a).padStart(2, "0")}-${String(g).padStart(2, "0")}` : ""; };
  const oku = (x, gunOnce) => (x.length < 3 ? "" : x[0] > 31 ? iso(x[0], x[1], x[2]) : gunOnce ? iso(x[2], x[1], x[0]) : iso(x[2], x[0], x[1]));
  const bozuk = (t) => t.filter(x => !x || x > bugun).length * 1000 + t.reduce((n, x, i) => n + (i && x > t[i - 1] ? 1 : 0), 0);
  const a = p.map(x => oku(x, true)), b = p.map(x => oku(x, false));
  return (bozuk(a) <= bozuk(b) ? a : b).map(x => (x && x <= bugun ? x : ""));
}
const SEZON = /^(?:(?:season|sezon|series|part|kısım|bölüm|volume|cilt|chapter|book|kitap)\s*(\d+)|(\d+)\.?\s*(?:sezon|season|kısım|bölüm)|limited series|mini\s?-?\s?(?:series|dizi)|sınırlı dizi|collection|koleksiyon)\b.*$/i;
// "Dizi: 2. Sezon: Bölüm adı" satırlarını dizide toplar, kalanı filmdir.
export function gecmisCoz(metin) {
  const ham = csvOku(metin), bas = ham.shift()?.map(x => x.trim().toLocaleLowerCase("en-US")) || [];
  const ad = bas.findIndex(x => ["title", "başlık", "baslik", "ad"].includes(x)), gun = bas.findIndex(x => /date|tarih/.test(x)), bol = bas.findIndex(x => x === "episode title");
  if (ad < 0 || gun < 0) return null;
  const gunler = tarihleriCoz(ham.map(x => x[gun])), l = ham.map((x, i) => ({ ad: (x[ad] || "").trim(), bolum: bol >= 0 ? (x[bol] || "").trim() : "", t: gunler[i] })).filter(x => x.ad && x.t), ilk = {};
  l.forEach(x => { const k = x.ad.split(": ")[0]; if (x.ad.includes(": ")) ilk[k] = (ilk[k] || new Set()).add(x.ad); });
  const film = new Map(), dizi = new Map();
  for (const x of l) {
    const p = x.ad.split(": "), i = p.findIndex((y, n) => n > 0 && SEZON.test(y)), cok = p.length > 1 && ilk[p[0]].size >= 4;
    // "Film: Bölüm 2" iki parçaysa ve tekse film adıdır.
    if (x.bolum || (i > 0 && (p.length > i + 1 || cok)) || cok) {
      const d = x.bolum ? x.ad : p.slice(0, i > 0 ? i : 1).join(": "), m = i > 0 ? p[i].match(SEZON) : null, sz = Number(m?.[1] || m?.[2]) || 1, o = dizi.get(d) || { ad: d, tip: "tv", sezon: {}, t: "", n: 0 };
      (o.sezon[sz] ||= new Set()).add(x.bolum || p.slice(i > 0 ? i + 1 : 1).join(": "));
      o.n = Object.values(o.sezon).reduce((n, s) => n + s.size, 0);
      if (x.t > o.t) o.t = x.t;
      dizi.set(d, o);
    } else { const o = film.get(x.ad) || { ad: x.ad, tip: "movie", gunler: [] }; if (!o.gunler.includes(x.t)) o.gunler.push(x.t); o.t = [...o.gunler].sort().at(-1); film.set(x.ad, o); }
  }
  return { film: [...film.values()], dizi: [...dizi.values()] };
}

// ---------- eşleştirme ----------
let is = null; // { durum, n, toplam, l: [{ f, k, sec, neden }], yok, adet }
const benzer = (a, f) => { const n = normTitle(a); return [f.title, f.originalTitle, f.trAd].some(t => { const m = normTitle(t); return m && (m === n || (m.length > 5 && n.startsWith(m)) || (n.length > 5 && m.startsWith(n))); }); };
async function eslestir(k) {
  const f = await tmdbBul(k.ad, "", k.tip);
  if (!f) return { k };
  if (!uygun(f)) return null;
  if (filmTur(f) !== k.tip || !benzer(k.ad, f)) return { k, f, sec: false, neden: `Dosyadaki adı: ${k.ad}` };
  if (k.tip === "movie") return { k, f, sec: true };
  const d = await detayGetir(f, { puan: false });
  if (d) detayIsle(f, d);
  const s = Math.max(...Object.keys(k.sezon).map(Number)), toplam = f.progress?.totalEpisodes || 0, bolum = Math.min(k.sezon[s].size, f.progress?.seasons?.find(x => x.number === s)?.episodes || k.sezon[s].size), taze = (new Date(todayISO()) - new Date(k.t)) / 86400000 < 120;
  const bitti = toplam ? k.n >= toplam * 0.8 : k.n >= 6;
  return { k, f, s, bolum, hal: bitti ? "bitti" : taze ? "suruyor" : "cok", sec: bitti || taze || (toplam ? k.n >= toplam * 0.4 : false), neden: `${k.n} bölüm${toplam ? ` / ${toplam}` : ""}, son ${gunYaz(k.t, { day: "numeric", month: "long", year: "numeric" })}` };
}
async function dosyaOku(dosya) {
  if (!dosya) return;
  const bu = is = { durum: "oku", n: 0, toplam: 0, l: [], yok: 0 };
  tamCiz();
  try {
    if (dosya.size > 12e6) throw new Error("Dosya beklenenden büyük.");
    const c = gecmisCoz(await dosya.text());
    if (!c || !(c.film.length + c.dizi.length)) throw new Error("Bu dosyada izleme listesi bulamadım. Netflix'ten inen CSV dosyasını seç.");
    const hepsi = [...c.dizi, ...c.film].sort((a, b) => (a.t < b.t ? 1 : -1));
    Object.assign(bu, { durum: "ara", toplam: hepsi.length }); tamCiz();
    let i = 0;
    const isci = async () => {
      while (i < hepsi.length && is === bu) {
        const k = hepsi[i++], r = await eslestir(k);
        if (r?.f) { if (!bu.l.some(x => x.f.id === r.f.id && filmTur(x.f) === filmTur(r.f))) bu.l.push(r); } else if (r) bu.yok++;
        if (++bu.n % 10 === 0 && tamAd() === "gecmis" && is === bu) tamCiz();
      }
    };
    await Promise.all(Array.from({ length: 6 }, isci));
    if (is !== bu) return;
    bu.l.sort((a, b) => b.sec - a.sec || (a.k.t < b.k.t ? 1 : -1));
    bu.durum = bu.l.length ? "sec" : "hata"; bu.hata = "Adlar TMDB'de bulunamadı. Bağlantıyı kontrol edip yeniden dene."; bu.adet = 40;
  } catch (e) { Object.assign(bu, { durum: "hata", hata: e?.message?.length < 120 ? e.message : "Dosya okunamadı." }); }
  if (tamAd() === "gecmis") tamCiz();
}
export function gecmisYaz(l, p = "Netflix") {
  let yeni = 0;
  for (const { f, k, hal, s, bolum } of l) {
    const vardi = filmBul(f), x = vardi || { ...f, status: "izledim", myRate: 0, favorite: false, addedAt: Date.now() - yeni };
    if (!vardi) {
      ["overview", "oy", "neden", "geldi", "providers", "cast", "trailerKey", "awardBadge", "imdbVotes"].forEach(a => delete x[a]);
      state.films.push(x); yeni++;
    }
    if (k.tip === "movie") { const eldeki = izlemeler(x).map(v => v.t); k.gunler.filter(t => !eldeki.includes(t)).forEach(t => izlemeYaz(x, { t, yer: "ev", p })); continue; }
    const once = x.progress || {}, geride = bolumSira({ season: s, episode: bolum }) > bolumSira(once);
    if (geride || !vardi) x.progress = { ...once, ...(f.progress || {}), season: s, episode: bolum };
    if (!x.sonBolum || x.sonBolum < k.t) x.sonBolum = k.t;
    if (x.status === "izledim" && vardi) continue;
    if (hal === "suruyor") { x.status = "izleyecegim"; x.updatedAt = Date.now(); } else if (!izlemeler(x).some(v => v.t === k.t)) izlemeYaz(x, { t: k.t, yer: "ev", p });
  }
  kaydet();
  return yeni;
}

// ---------- ekran ----------
const puansiz = () => filmler().filter(f => f.status === "izledim" && !(Number(f.myRate) > 0)).length;
function ekran() {
  const r = is;
  if (r?.durum === "oku" || r?.durum === "ara") return `${tamBaslik("Eski izlediklerin")}<div class="ft-ic orta"><h2>${r.durum === "oku" ? "Dosyayı okuyorum…" : `${r.n} / ${r.toplam}`}</h2><div class="ds-yol"><i style="width:${r.toplam ? Math.round(r.n / r.toplam * 100) : 4}%"></i></div><p>Adları film arşivinde buluyorum. Bu ekran açık kalsın.</p></div>`;
  if (r?.durum === "sec") {
    const n = r.l.filter(x => x.sec).length;
    return `${tamBaslik("Bulduklarım", `${r.l.length} yapım${r.yok ? `, ${r.yok} ad bulunamadı` : ""}`)}<div class="ft-ic"><p class="soluk">Tikliler izlediklerine geçer. Yalnız açıp bıraktıkların da dosyada olabilir, onları kaldır.</p><button class="ft-sari" ${tik("gecmisEkle")} ${n ? "" : "disabled"}>${n} yapımı aktar</button>
      ${r.l.slice(0, r.adet).map((x, i) => satir(x.f, `<button class="rs-tik ${x.sec ? "sec" : ""}" role="checkbox" aria-checked="${x.sec}" aria-label="${escapeHtml(x.f.title)}" ${tik("gecmisTik", i)}>${x.sec ? "✓" : ""}</button>`, x.neden || `${x.k.gunler.length > 1 ? `${x.k.gunler.length} kez, son ` : ""}${gunYaz(x.k.t, { day: "numeric", month: "long", year: "numeric" })}`)).join("")}
      ${r.l.length > r.adet ? `<button class="fv-genis" ${tik("gecmisDaha")}>${r.l.length - r.adet} tane daha</button>` : ""}</div>`;
  }
  if (r?.durum === "bitti") return `${tamBaslik("Aktarıldı")}<div class="ft-ic orta"><h2>${r.yazilan} yapım izlediklerinde</h2><p>${puansiz()} tanesinin puanı yok. Kaydırarak puanlarsan öneriler sana göre değişir.</p><button class="ft-sari" ${tik("desteBenim")}>Şimdi puanla</button><button class="fv-genis" ${tik("tamKapat")}>Sonra</button></div>`;
  return `${tamBaslik("Eski izlediklerin", "Toplu aktarma")}<div class="ft-ic">${r?.durum === "hata" ? `<div class="fv-kart orta"><p>${escapeHtml(r.hata)}</p></div>` : ""}
    <h3>Netflix</h3><div class="fv-kart"><p>1. <a href="https://www.netflix.com/account" target="_blank" rel="noopener">netflix.com/account</a> sayfasını Safari'de aç: Profiles, kendi profilin, <b>Viewing activity</b>.</p><p>2. Sayfanın en altında <b>Download all</b> yazısına dokun, dosya Files uygulamasına iner.</p><p>3. Buraya dönüp dosyayı seç.</p></div>
    <button class="ft-sari" ${tik("gecmisSec")} ${tmdbAcik() ? "" : "disabled"}>${tmdbAcik() ? "Netflix dosyasını seç" : "Önce Ayarlar'da TMDB anahtarı gerekiyor"}</button>
    <h3>Prime Video, HBO Max, TV+</h3><div class="fv-kart"><p>Bunlardan hazır liste dosyası alamıyoruz. İzleme geçmişinin ya da “İzlemeye devam et” sırasının ekran görüntülerini al, hepsini birden seç.</p></div><button class="fv-genis" ${tik("resimGecmis")}>📷 Ekran görüntülerini seç</button>
    <p class="fv-dip">Netflix dosyası bu telefonda okunur, yalnız film adları TMDB'de aranır. Ekran görüntüleri okunmak için Gemini'ye gider.</p></div>`;
}
filmIs({
  gecmis: () => { if (!["oku", "ara"].includes(is?.durum)) is = null; tamAc("gecmis", ekran, { kapan: () => { is = null; setTimeout(filmCiz, 0); } }); },
  gecmisSec: () => { const i = document.createElement("input"); i.type = "file"; i.accept = ".csv,text/csv,text/plain"; i.onchange = () => dosyaOku(i.files?.[0]); i.click(); },
  gecmisTik: (i) => { if (is?.l[i]) is.l[i].sec = !is.l[i].sec; tamCiz(); }, gecmisDaha: () => { is.adet += 80; tamCiz(); },
  gecmisEkle: () => { const l = is.l.filter(x => x.sec); gecmisYaz(l); is = { durum: "bitti", yazilan: l.length }; tamCiz(); },
  gecmisPuan: () => (puansiz() >= 3 ? puansiz() : 0)
});
