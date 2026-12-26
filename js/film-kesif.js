// Keşif: tam ekran fragman akışı, ayın mini festivali, yönetmen yolu ve oyuncu sayfası.
import { callGemini, extractJsonObject } from "./gemini.js?v=9.1.0";
import { konuMu } from "./suzgec.js?v=9.1.0";
import { eseBildir } from "./jarvis-beyin.js?v=9.1.0";
import { state, escapeHtml, todayISO, showToast, filmIs, tik, filmCiz, anahtar, filmAl, filmAyar, kaydet, ben, es, adi, filmler, esFilmler, uygun, sureYaz, gunYaz, disPuan, puanSayi, afisRenk, bizimPlatform, ozFilm, filmBul, esBul, filmEkle, izlemeler, ortaklar, ortakBul, ortakYaz, yeniId, ortakUyum, nedenSize, ayniFilm, tmdb, tmdbAcik, listeKaydi, filmTur, tmdbVar, IS } from "./film-veri.js?v=9.1.0";
import { aiSor, havuzL, havuzTazele, tamamla, turdenGetir } from "./film-oneri.js?v=9.1.0";
import { tamAc, tamCiz, tamBaslik, tamSonra, tamAd } from "./film-tam.js?v=9.1.0";
import { satir, cumartesi } from "./film.js?v=9.1.0";

const izlediMi = (f) => filmBul(f)?.status === "izledim", esIzledi = (f) => esBul(f)?.status === "izledim";

// ---------- 5.1 fragman akışı ----------
let akis = [], sesli = false, gozcu = null, akisHazir = false;
const komut = (func) => document.querySelector(".fr-sayfa.gor iframe")?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");
function akisKur() {
  const bekleyen = filmler().filter(f => f.status === "izleyecegim" && f.trailerKey).map(f => ({ f, u: ortakUyum(f) - 12 })), yeni = havuzL().filter(f => f.trailerKey).map(f => ({ f, u: ortakUyum(f) }));
  akis = [...yeni, ...bekleyen].sort((a, b) => b.u - a.u).map(x => x.f).slice(0, 30);
}
function fragmanEkran() {
  if (!akis.length) return `${tamBaslik("Fragman akışı")}<div class="ft-ic orta"><p>${akisHazir ? tmdbAcik() ? "Şimdilik size uygun fragman bulamadım. Birkaç film daha puanlarsan akış dolar." : "Fragmanlar için Ayarlar'da TMDB anahtarı gerekiyor." : "Zevkinize göre fragmanlar geliyor…"}</p>${akisHazir ? `<button class="ft-sari" ${tik("deste")}>İzlediklerini puanla</button>` : ""}</div>`;
  return `<button class="ft-x" aria-label="Kapat" ${tik("tamKapat")}>✕</button><div class="fr-akis" id="frAkis">${akis.map((f, i) => {
    const plat = bizimPlatform(f), neden = nedenSize(f), var_ = filmBul(f);
    return `<section class="fr-sayfa" data-i="${i}" data-v="${escapeHtml(f.trailerKey)}" style="background:${afisRenk(f.title)}">${f.poster ? `<img src="${escapeHtml(f.poster.replace(/\/w\d+\//, "/w500/"))}" alt="" loading="lazy" onerror="this.remove()" />` : ""}<div class="fr-video"></div>
      <aside><button ${tik("frIster", anahtar(f))}><span>${var_ ? "✅" : "➕"}</span>${var_ ? "Listende" : "İsterim"}</button><button ${tik("sor", anahtar(f))}><span>💌</span>${escapeHtml(adi(es()))}’e</button><button ${tik("frGec", anahtar(f))}><span>🙅</span>Bana göre değil</button><button ${tik("frSes")}><span>${sesli ? "🔊" : "🔇"}</span>Ses</button></aside>
      <div class="fr-yazi" ${tik("detay", anahtar(f))}><small>${escapeHtml(neden)}</small><b>${escapeHtml(f.title)}</b><p class="puan">${escapeHtml(disPuan(f))}</p><p>${[f.year, f.runtime ? sureYaz(f.runtime) : "", plat ? `${plat} aboneliğinizde` : ""].filter(Boolean).map(escapeHtml).join(" · ")}</p></div></section>`;
  }).join("")}</div>`;
}
// Yalnız ekrandaki fragman yüklenir; ötekiler afiş olarak bekler.
function fragmanIzle() {
  gozcu?.disconnect();
  const kok = document.getElementById("frAkis");
  if (!kok) return;
  gozcu = new IntersectionObserver((l) => l.forEach(({ target: s, isIntersecting }) => {
    const v = s.querySelector(".fr-video");
    s.classList.toggle("gor", isIntersecting);
    if (!isIntersecting) { v.innerHTML = ""; return; }
    if (v.firstChild) return;
    const k = encodeURIComponent(s.dataset.v);
    v.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${k}?autoplay=1&mute=1&playsinline=1&controls=0&rel=0&loop=1&playlist=${k}&enablejsapi=1&origin=${encodeURIComponent(location.origin)}" title="Fragman" allow="autoplay; encrypted-media" referrerpolicy="strict-origin-when-cross-origin" tabindex="-1"></iframe>`;
    if (sesli) v.firstChild.addEventListener("load", () => setTimeout(() => komut("unMute"), 600));
  }), { root: kok, threshold: 0.65 });
  kok.querySelectorAll(".fr-sayfa").forEach(s => gozcu.observe(s));
}
function fragman() {
  akisHazir = false; sesli = false;
  akisKur();
  tamAc("fragman", fragmanEkran, { kapan: () => { gozcu?.disconnect(); setTimeout(filmCiz, 0); } });
  tamSonra(fragmanIzle);
  havuzTazele(akis.length < 6).then(() => { akisHazir = true; if (tamAd() === "fragman" && akis.length < 6) { akisKur(); tamCiz(); } });
}
// Düğme sonrası yalnız o sayfa değişir, akış başa dönmez.
const frDugme = (k, ikon, yazi) => document.querySelectorAll(".fr-sayfa").forEach(s => { const f = akis[Number(s.dataset.i)]; if (f && anahtar(f) === k) s.querySelector("aside button").innerHTML = `<span>${ikon}</span>${yazi}`; });

// ---------- 5.2 mini festival ----------
const TEMA = [
  ["🏔️", "Karlı Pencere", "kışın, soğukta ya da karda geçen, evde battaniyeyle izlenecek", [18, 9648], ["#1e3a5f", "#7fb3d5"], [12, 1, 2]], ["🕵️", "Kapalı Oda", "tek mekânda geçen, sonunda katili aratan gizem", [9648], ["#3b0d11", "#a63d40"]], ["🌧️", "Yağmurlu Şehir", "geceleri, yağmurda, büyük şehirde geçen", [53, 18], ["#1f2a44", "#5b7db1"], [10, 11, 3]],
  ["🌞", "Uzun Yaz", "yazın, deniz kenarında ya da yolda geçen sıcak", [35, 10749], ["#b45309", "#fbbf24"], [6, 7, 8]], ["🎻", "Kulağın Bayramı", "müziğin başrolde olduğu", [10402], ["#581c87", "#c084fc"]], ["🍝", "Sofra Başı", "yemeğin ve mutfağın başrolde olduğu", [18, 35], ["#7c2d12", "#fb923c"]],
  ["🚀", "Uzak Yıldızlar", "uzayda ya da gelecekte geçen", [878], ["#0f172a", "#6366f1"]], ["🎞️", "Siyah Beyaz", "siyah beyaz çekilmiş", [18], ["#111", "#777"]], ["🌸", "İlk Bakış", "tanışma ve aşk üzerine, klişesiz", [10749], ["#831843", "#f9a8d4"], [2, 4, 5]]
];
export const festivalAcik = () => ortaklar("festival").filter(f => !f.kapandi).sort((a, b) => (b.kuruldu || 0) - (a.kuruldu || 0))[0] || null;
export const festivalBiten = () => ortaklar("festival").filter(f => f.kapandi === "madalya");
const fIzlendi = (f, x) => [filmBul(x), esBul(x)].some(y => y?.status === "izledim" && izlemeler(y).some(v => v.t >= f.bas));
let kuruluyor = "", fHata = "";
const afis = (f, n) => `<div class="fs-afis" style="background:linear-gradient(170deg,${f.renk[0]},${f.renk[1]})"><span>${f.ikon}</span><b>${escapeHtml(f.ad)}</b><strong>Film Festivali</strong><small>${gunYaz(f.bas)} ile ${gunYaz(f.filmler.at(-1).gun)} arası, ${n} / ${f.filmler.length} film</small></div>`;
function festivalEkran() {
  const f = festivalAcik();
  if (f) {
    const n = f.filmler.filter(x => fIzlendi(f, x)).length, sira = f.filmler.findIndex(x => !fIzlendi(f, x));
    return `${tamBaslik("Mini festival")}<div class="ft-ic">${afis(f, n)}${f.filmler.map((x, i) => `<div class="fs-film ${i === sira ? "sirada" : ""}"><i>${fIzlendi(f, x) ? "✓" : i + 1}</i>${satir(x, i === sira ? `<button class="dolu" ${tik("basla", anahtar(x), true)}>Başlat</button>` : "", `${i === 0 ? "Açılış gecesi" : i === f.filmler.length - 1 ? "Kapanış" : ""}${i === 0 || i === f.filmler.length - 1 ? ", " : ""}${gunYaz(x.gun, { day: "numeric", month: "long", weekday: "short" })}${x.runtime ? `, ${x.runtime} dakika` : ""}`)}</div>`).join("")}
      ${n === f.filmler.length ? `<button class="ft-sari" ${tik("fsMadalya", f.id)}>🏅 Madalyayı al, afişi duvara as</button>` : `<div class="fv-kart"><p>🏅 ${f.filmler.length} film bitince festival afişi evinizin salon duvarına asılır.</p></div>${f.takvim ? "" : `<button class="fv-genis" ${tik("fsTakvim", f.id)}>📅 Dört akşamı takvime koy</button>`}`}<button class="fv-genis" ${tik("fsBirak", f.id)}>Festivali bitir</button></div>`;
  }
  const ay = new Date().getMonth() + 1, l = [...TEMA].sort((a, b) => (b[5]?.includes(ay) ? 1 : 0) - (a[5]?.includes(ay) ? 1 : 0)), biten = festivalBiten();
  return `${tamBaslik("Mini festival", "Dört film, tek tema")}<div class="ft-ic">${kuruluyor ? `<div class="fv-kart orta"><b>${escapeHtml(kuruluyor)} hazırlanıyor…</b><p>Zevkinize uyan dört film seçiyorum.</p></div>` : `${fHata ? `<div class="fv-kart orta">${escapeHtml(fHata)}</div>` : ""}<h3>Temanızı seçin</h3><div class="ft-secenek">${l.map(t => `<button ${tik("fsKur", t[1])}><span>${t[0]}</span>${t[1]}</button>`).join("")}</div>
    <div class="fd-form"><label>Ya da kendi temanız<input id="fsTema" maxlength="60" placeholder="Örneğin trenler, 70’ler, Kuzey" /></label></div><button class="ft-sari" ${tik("fsKur", "")}>Bu temayla kur</button><button class="fv-genis" ${tik("fsKur", "jarvis")}>🎩 JARVIS temayı da seçsin</button>`}
    ${biten.length ? `<h3>Duvardaki afişler</h3><div class="fv-sira" data-kaymaz>${biten.map(f => afis(f, f.filmler.length)).join("")}</div>` : ""}</div>`;
}
async function festivalKur(secim) {
  if (kuruluyor) return;
  const yazili = (document.getElementById("fsTema")?.value || "").replace(/[<>]/g, "").trim();
  if (!secim && !yazili) { document.getElementById("fsTema")?.focus(); return; }
  if (konuMu(yazili)) { showToast("Bu temayla film çıkmadı, başka bir tema dener misin?"); return; }
  const t = TEMA.find(x => x[1] === secim), rast = TEMA[Math.floor(Math.random() * TEMA.length)];
  let ad = t?.[1] || yazili || "Sürpriz", tarif = t?.[2] || (yazili ? `teması "${yazili}" olan` : "");
  const ikon = t?.[0] || "🎪", renk = t?.[4] || rast[4];
  kuruluyor = `${ad} festivali`; fHata = ""; tamCiz();
  try {
    if (secim === "jarvis" && state.config.geminiKey) {
      const j = extractJsonObject(await callGemini(`Bir çift için dört filmlik ev festivali teması bul. Bugün ${todayISO()}, Ankara. Mevsime ve şu zevke uysun: ${filmler().filter(f => f.favorite || f.myRate >= 4.5).slice(0, 12).map(f => f.title).join(", ") || "bilinmiyor"}. Klişe olmasın. SADECE JSON: {"ad":"en çok 3 kelime","tarif":"tek cümle, hangi filmler uyar"}`, true, { fast: true, maxOutputTokens: 300, temperature: 1.1 }));
      if (j?.ad && !konuMu(`${j.ad} ${j.tarif}`)) { ad = String(j.ad).slice(0, 40); tarif = String(j.tarif || j.ad).slice(0, 160); }
    }
    let l = filmler().filter(f => f.status === "izleyecegim" && filmTur(f) !== "tv");
    if (state.config.geminiKey) { const r = await aiSor(`Ev festivali için ${tarif} filmler. Yalnız film, dizi yok. Birbirinden farklı olsunlar.`, { adet: 5, liste: l }); l = [...r.liste.slice(0, 2), ...r.yeni.filter(f => filmTur(f) !== "tv"), ...r.liste.slice(2)]; }
    else if (t && tmdbAcik()) l = await turdenGetir([], 8, `&with_genres=${t[3].join("|")}`);
    l = l.filter((f, i) => l.findIndex(x => ayniFilm(x, f)) === i).slice(0, 4);
    if (l.length < 3) throw new Error("Bu temaya uyan yeterince film bulamadım. Başka bir tema dener misin?");
    festivalYaz(ad, l, { ikon, renk });
  } catch (e) { fHata = e?.message?.length < 100 ? e.message : "Festival şu an kurulamadı, biraz sonra yeniden dene."; } finally { kuruluyor = ""; }
  if (tamAd() === "festival") tamCiz();
}
export function festivalYaz(ad, l, { ikon = "🎪", renk = ["#1e3a5f", "#7fb3d5"] } = {}) {
  const gunEk = (n) => { const d = new Date(`${cumartesi()}T12:00:00`); d.setDate(d.getDate() + n * 7); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  ortaklar("festival").filter(f => !f.kapandi).forEach(f => Object.assign(f, { kapandi: "birakti", updatedAt: Date.now() }));
  l.forEach(x => { if (!filmBul(x)) filmEkle(x); });
  kaydet();
  ortakYaz({ id: `fs-${yeniId()}`, tur: "festival", ad, ikon, renk, bas: todayISO(), kuruldu: Date.now(), kuran: ben(), filmler: l.map((x, i) => ({ ...ozFilm(x), gun: gunEk(i) })) });
  eseBildir(`${ikon} ${ad} Film Festivali`, `${adi(ben())} ${l.length} filmlik bir festival kurdu. Açılış: ${l[0].title}.`, { git: "film&tab=festival" });
}
function festivalKart() {
  const f = festivalAcik();
  if (!f) return "";
  const n = f.filmler.filter(x => fIzlendi(f, x)).length, x = f.filmler.find(y => !fIzlendi(f, y));
  return `<button class="fv-satirdugme" style="background:linear-gradient(120deg,${f.renk[0]},${f.renk[1]})" ${tik("festival")}><span>${f.ikon}</span><div><b>${escapeHtml(f.ad)} Festivali</b><small>${n} / ${f.filmler.length}. ${x ? `Sırada ${escapeHtml(x.title)}` : "Hepsi bitti, madalya hazır"}</small></div><em>›</em></button>`;
}

// ---------- 9.8 yönetmen yolu, oyuncu sayfası ----------
let kisi = null; // { id, ad, yon, l, durum }
async function kisiAc(id, ad, tur) {
  kisi = { id, ad, yon: tur === "yon", l: [], durum: "bekle" };
  window.filmDetayKapat?.();
  tamAc("kisi", kisiEkran, { kapan: () => setTimeout(filmCiz, 0) });
  const d = await tmdb(`person/${id}/combined_credits`);
  if (kisi?.id !== id) return;
  const goruldu = new Set(), ham = (kisi.yon ? (d?.crew || []).filter(x => ["Director", "Creator"].includes(x.job)) : (d?.cast || []).filter(x => !/self|kendisi/i.test(x.character || ""))).filter(x => ["movie", "tv"].includes(x.media_type) && x.poster_path && x.vote_count > (kisi.yon ? 25 : 120) && uygun(x) && !goruldu.has(x.id) && goruldu.add(x.id));
  let l = ham.map(x => listeKaydi(x));
  if (kisi.yon) { const f = l.filter(x => x.media_type === "movie"); l = (f.length >= 2 ? f : l).filter(x => x.year).sort((a, b) => a.year.localeCompare(b.year)); } else l = l.sort((a, b) => b.oy - a.oy).slice(0, 24);
  kisi = { ...kisi, l, durum: d ? "" : "hata" };
  // Yolu başlamış sayılan yönetmen ana listede kalır.
  if (kisi.yon && l.some(x => izlediMi(x) || esIzledi(x))) yolYaz(kisi);
  if (tamAd() === "kisi") tamCiz();
  // IMDb ve RT puanları arkadan gelir; listede olanların puanı zaten var.
  const eksik = l.filter(x => !filmBul(x)).slice(0, 14), tam = await tamamla(eksik);
  if (kisi?.id !== id || !eksik.length) return;
  kisi.l = l.map(x => tam[eksik.indexOf(x)] || x);
  if (tamAd() === "kisi") tamCiz();
}
function yolYaz(k) {
  const p = filmAyar();
  p.yollar = [{ id: k.id, ad: k.ad, n: k.l.length, l: k.l.map(x => x.id) }, ...p.yollar.filter(y => y.id !== k.id)].slice(0, 20);
  kaydet();
}
const yolSay = (y) => y.l.filter(id => [...filmler(), ...esFilmler()].some(f => f.id === id && filmTur(f) === "movie" && f.status === "izledim")).length;
function kisiEkran() {
  const k = kisi;
  if (!k) return "";
  if (k.durum || !k.l.length) return `${tamBaslik(escapeHtml(k.ad))}<div class="ft-ic orta"><p>${k.durum === "bekle" ? "Filmleri geliyor…" : k.durum === "hata" ? "Şu an bilgi alınamadı." : "Listelenecek film bulunamadı."}</p></div>`;
  const n = k.l.filter(x => izlediMi(x) || esIzledi(x)).length, sira = k.yon ? k.l.findIndex(x => !izlediMi(x) && !esIzledi(x)) : -1, takip = filmAyar().yollar.some(y => y.id === k.id);
  const durum = (x) => { const a = filmBul(x), b = esBul(x); return a?.status === "izledim" ? `İzledin${a.myRate ? ` ★ ${puanSayi(a.myRate)}` : ""}` : b?.status === "izledim" ? `${adi(es())} izledi` : a ? "Listende" : ""; };
  if (!k.yon) {
    const goren = k.l.filter(x => izlediMi(x) || esIzledi(x)), yeni = k.l.filter(x => !goren.includes(x)).slice(0, 14);
    return `${tamBaslik(escapeHtml(k.ad), goren.length ? `${goren.length} yapımda gördünüz` : "Henüz izlemediniz")}<div class="ft-ic">${goren.length ? `<h3>Onu burada gördünüz</h3>${goren.map(x => satir(filmBul(x) || x, `<em class="var">${durum(x)}</em>`)).join("")}` : ""}<h3>Öteki yapımları</h3>${yeni.map(x => satir(x, filmBul(x) ? `<em class="var">Listende</em>` : `<button ${tik("ekle", anahtar(x))}>+ Ekle</button>`)).join("")}</div>`;
  }
  return `${tamBaslik(escapeHtml(k.ad), "Yönetmen yolu, çekildiği sırayla")}<div class="ft-ic"><div class="yy-ozet"><b>${n} / ${k.l.length}</b><div class="ds-yol"><i style="width:${Math.round(n / k.l.length * 100)}%"></i></div><small>${n === k.l.length ? "Yolun sonuna geldiniz. 🎉" : sira >= 0 ? `Sırada: ${escapeHtml(k.l[sira].title)}` : ""}</small></div>
    ${sira >= 0 && !filmBul(k.l[sira]) ? `<button class="ft-sari" ${tik("yolSirada")}>Sıradakini listeme koy</button>` : ""}${takip ? "" : `<button class="fv-genis" ${tik("yolTakip")}>Bu yolu ana listeme ekle</button>`}
    <div class="yy-yol">${k.l.map((x, i) => `<div class="${izlediMi(x) || esIzledi(x) ? "tamam" : i === sira ? "sirada" : ""}"><i>${izlediMi(x) || esIzledi(x) ? "✓" : ""}</i>${satir(filmBul(x) || x, durum(x) ? `<em class="var">${durum(x)}</em>` : `<button ${tik("ekle", anahtar(x))}>+ Ekle</button>`, `${x.year}`)}</div>`).join("")}</div></div>`;
}
function yollarEkran() {
  const y = filmAyar().yollar, say = {};
  [...new Map([...esFilmler(), ...filmler()].filter(f => f.status === "izledim" && filmTur(f) !== "tv" && f.director?.id).map(f => [f.id, f])).values()].forEach(f => { const o = (say[f.director.id] ||= { ...f.director, n: 0, sevgi: 0 }); o.n++; o.sevgi += Number(filmBul(f)?.myRate || esBul(f)?.myRate || 3) - 3; });
  const oneri = Object.values(say).filter(d => !y.some(z => z.id === d.id)).sort((a, b) => b.sevgi - a.sevgi || b.n - a.n).slice(0, 10), sat = (id, ad, alt, yuz) => `<button class="fv-satirdugme" ${tik("kisi", id, ad, "yon")}><span>🎬</span><div><b>${escapeHtml(ad)}</b><small>${alt}</small>${yuz == null ? "" : `<u><i style="width:${yuz}%"></i></u>`}</div><em>›</em></button>`;
  return `${tamBaslik("Yönetmen yolu", "Bir yönetmenin filmleri, sırayla")}<div class="ft-ic">${y.length ? `<h3>Yürüdüğünüz yollar</h3>${y.map(z => sat(z.id, z.ad, `${yolSay(z)} / ${z.n} film`, Math.round(yolSay(z) / Math.max(1, z.n) * 100))).join("")}` : ""}
    ${oneri.length ? `<h3>Sevdiklerinizden</h3>${oneri.map(d => sat(d.id, d.name, `${d.n} filmini izlediniz`)).join("")}` : y.length ? "" : `<div class="fv-kart orta"><p>Birkaç film puanlayınca sevdiğiniz yönetmenler burada belirir. İstersen yukarıdaki aramaya bir yönetmen adı yaz.</p></div>`}</div>`;
}

filmIs({
  fragman, frIster: (k) => { const f = filmAl(k); if (!filmBul(f)) { filmEkle(f); kaydet(); showToast(esBul(f)?.status === "izleyecegim" ? "💞 İkinizin de listesinde!" : "Listene kondu.", { type: "success" }); } frDugme(k, "✅", "Listende"); },
  frGec: (k) => { const f = filmAl(k), p = filmAyar(); if (tmdbVar(f)) state.filmSkipped = [...new Set([...(state.filmSkipped || []), `${filmTur(f)}_${f.id}`])]; p.disliked = [f.originalTitle || f.title, ...p.disliked].slice(0, 60); kaydet(); const s = document.querySelector(".fr-sayfa.gor"); s?.nextElementSibling?.scrollIntoView({ behavior: "smooth" }); showToast("Anladım, benzerini daha az gösteririm."); },
  frSes: () => { sesli = !sesli; komut(sesli ? "unMute" : "mute"); if (sesli) komut("playVideo"); document.querySelectorAll(".fr-sayfa aside button:last-child span").forEach(x => { x.textContent = sesli ? "🔊" : "🔇"; }); },
  festival: () => { fHata = ""; tamAc("festival", festivalEkran, { kapan: () => setTimeout(filmCiz, 0) }); }, festivalKart, fsKur: festivalKur,
  fsTakvim: (id) => { const f = ortakBul(id); if (!f) return; f.filmler.filter(x => x.gun >= todayISO()).forEach(x => IS.takvimeYaz(anahtar(x), x.gun)); ortakYaz(f, { takvim: true }); showToast("Festival akşamları takviminizde.", { type: "success" }); tamCiz(); },
  fsMadalya: (id) => { const f = ortakBul(id); if (!f) return; ortakYaz(f, { kapandi: "madalya", bittigi: todayISO() }); eseBildir("🏅 Festival tamam", `${f.ad} Film Festivali'nin afişi evinizin duvarında.`, { git: "film&tab=festival" }); showToast("🏅 Afiş salon duvarına asıldı.", { type: "success" }); tamCiz(); },
  fsBirak: (id) => { const f = ortakBul(id); if (f) ortakYaz(f, { kapandi: "birakti" }); tamCiz(); showToast("Festival bitti. Filmler listende duruyor.", { undoLabel: "Geri al", onUndo: () => { ortakYaz(f, { kapandi: "" }); if (tamAd() === "festival") tamCiz(); } }); },
  kisi: kisiAc, yollar: () => tamAc("yollar", yollarEkran, { kapan: () => setTimeout(filmCiz, 0) }), yolTakip: () => { if (kisi) yolYaz(kisi); tamCiz(); showToast("Yönetmen yolunda görünecek.", { type: "success" }); },
  yolSirada: () => { const x = kisi?.l.find(y => !izlediMi(y) && !esIzledi(y)); if (x && !filmBul(x)) { filmEkle(x); kaydet(); showToast(`“${x.title}” listende.`, { type: "success" }); tamCiz(); } }
});
