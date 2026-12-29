// Satın alma ekranı: üstte bugünün işi, altında ışıklı vitrin, yoldakiler, iade sayacı ve evin kesiti.
import { showToast } from "./ui.js?v=9.48.10";
import { F, satinCizHook, satinCiz, fiyatYukle, duraktakiler, durak, urunBul, yaz, hepsi, karar, fiyati, bugunIsleri, gunFark, gunAd, tl, sayiYaz, kes, odasi, ODALAR, degeri, IADE_GUN, adresMi } from "./satin-veri.js?v=9.48.10";
import { esyaCiz, kare, simgeCiz, simgeTahmin } from "./satin-cizim.js?v=9.48.10";
import { saAc, saAcik, saCiz, saTazele, saGeri, bas, deger, e, tik, saIs } from "./satin-tam.js?v=9.48.10";
import { urunAc } from "./satin-urun.js?v=9.48.10";
import { evdekiler, odaCiz } from "./satin-ev.js?v=9.48.10";
import { ihtiyacAnla, istekEkle, hataSozu, anahtarVar } from "./satin-ara.js?v=9.48.10";
import "./satin-kur.js?v=9.48.10";
import { satisGirisi } from "./satis.js?v=9.48.10";

let atla = 0, hepsiAcik = false;
// ---------- bugün ----------
const IS_DUGME = {
  iade: () => [["saKalsin", "Kalsın"], ["saIade", "İade ettim"]], dustu: () => [["saUrun", "Bak"]], paket: () => [["saGeldi", "Geldi"], ["saUrun", "Bak"]],
  al: () => [["saUrun", "Bak"], ["saAldim", "Aldım"]], garanti: () => [["saGarantiTamam", "Baktım, sağlam"], ["saUrun", "Aç"]], bakim: () => [["saBakimTamam", "Yaptım"], ["saBakimSepet", "Listeye ekle"]], omur: () => [["saSiradaSus", "Gerek yok"], ["saSirada", "İzle"]]
};
function bugunHtml() {
  const l = bugunIsleri(), x = l[atla % (l.length || 1)];
  if (!x) return "";
  return `<section class="sa-bugun"><button class="sa-bugun-ust" ${tik("saUrun", x.u.id)}>${kare(x.u, 56)}<span><b>${e(x.bas)}</b><small>${e(x.alt)}</small></span></button><div class="sa-ikili">${IS_DUGME[x.tur]().map(([is, ad], i) => `<button class="${i ? "a" : "k"}" ${tik(is, x.u.id, ...(x.tur === "bakim" ? [x.i] : []))}>${ad}</button>`).join("")}</div>${l.length > 1 ? `<button class="sa-sonraki" ${tik("saSonraki")}>Sıradaki, ${l.length - 1} iş daha</button>` : ""}</section>`;
}
// ---------- vitrin ----------
function vitrinHtml() {
  const l = duraktakiler("bekle", "istek").map(u => ({ u, k: karar(u) })).sort((a, b) => Number(b.k.isik) - Number(a.k.isik) || (b.u.eklendi || "").localeCompare(a.u.eklendi || "")), yanan = l.filter(x => x.k.isik).length;
  const g = hepsiAcik ? l : l.slice(0, 9), raflar = [];
  for (let i = 0; i < Math.max(g.length, 1); i += 3) raflar.push(g.slice(i, i + 3));
  return `<section class="sa-vitrin" aria-label="Vitrin"><div class="sa-tente" aria-hidden="true"></div><div class="sa-dolap"><div class="sa-tabela">Arslan Mağazası</div>
    ${l.length ? raflar.map(r => `<div class="sa-raf">${r.map(({ u, k }) => { const p = fiyati(u), ist = durak(u) === "istek"; return `<button class="${k.isik ? "yanik" : ""}" ${tik("saUrun", u.id)} data-kayit="satin-${e(u.id)}" aria-label="${e(`${u.name}, ${p ? tl(p) : ist ? "aday aranıyor" : "fiyatı yok"}, ${k.soz}`)}"><span>${esyaCiz(u)}</span><i>${ist ? (u.adaylar?.length ? `${u.adaylar.length} aday` : "Soruyor") : k.renk === "sus" && !p ? "Bakılıyor" : p ? sayiYaz(p) : "?"}</i></button>`; }).join("")}</div>`).join("") : `<div class="sa-raf bos"><button ${tik("saEkle")}><span>${simgeCiz("kutu")}</span><i>Senin yerin</i></button></div>`}</div>
    <div class="sa-alt"><b>${!l.length ? "Vitrin boş" : yanan ? `Işığı yanan ${yanan} ürün var` : "Bugün ışık yanmıyor"}</b><small>${!l.length ? "Ne aradığını yaz, linkini yapıştır ya da JARVIS'e söyle." : yanan ? "Fiyatı bugün iyi, dokun bak." : "Fiyatı iyi olanın ışığı yanar, acele yok."}</small>${l.length > 9 ? `<button class="sa-bag" ${tik("saHepsi")}>${hepsiAcik ? "Azalt" : `${l.length} ürünün hepsi`}</button>` : ""}</div></section>`;
}
// ---------- yolda, iade ----------
function yoldaHtml() {
  const l = duraktakiler("yolda").sort((a, b) => (a.alim?.geliyor || "9").localeCompare(b.alim?.geliyor || "9"));
  if (!l.length) return "";
  return `<h3 class="sa-h">Yolda<span>${l.length} paket</span></h3>${l.map(u => { const a = u.alim || {}, k = a.geliyor ? gunFark(a.geliyor) : null, sira = a.sira || 1, yol = k !== null && k <= 0 ? 76 : [0, 10, 42, 76][Math.min(3, sira)]; return `<button class="sa-yolda" ${tik("saUrun", u.id)} data-kayit="satin-${e(u.id)}"><span class="sa-esya">${esyaCiz(u)}</span><b>${k === null ? "Yolda" : k < 0 ? "Gecikti" : k === 0 ? "Bugün geliyor" : k === 1 ? "Yarın geliyor" : `${k} gün sonra`}</b><small>${e([u.name, a.saat && k !== null && k >= 0 ? `${a.saat} arası` : a.kargo].filter(Boolean).join(", "))}</small><span class="sa-serit"><i style="width:${yol}%"></i><em style="left:${yol}%">${simgeCiz("kamyon")}</em></span><span class="sa-duraklar"><small>Mağaza</small><small>Kargo</small><small>Dağıtım</small><small>Ev</small></span></button>`; }).join("")}`;
}
function iadeHtml() {
  const l = duraktakiler("iade").filter(u => !u.kalsin).sort((a, b) => a.iadeSon.localeCompare(b.iadeSon));
  if (!l.length) return "";
  return `<h3 class="sa-h">Geri verilebilir<span>${l.length} ürün</span></h3><div class="sa-kutu sik">${l.map(u => { const k = gunFark(u.iadeSon); return `<button class="sa-satir" ${tik("saUrun", u.id)} data-kayit="satin-${e(u.id)}">${kare(u, 50)}<span><b>${e(u.name)}</b><small>Son gün ${gunAd(u.iadeSon)}</small></span><svg class="sa-sayac" viewBox="0 0 44 44" aria-label="${k} gün kaldı"><circle cx="22" cy="22" r="18" fill="none" stroke="#ffffff20" stroke-width="5"/><circle cx="22" cy="22" r="18" fill="none" stroke="${k <= 3 ? "#ff9d8a" : "#f7c15c"}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(Math.max(0.03, k / IADE_GUN) * 113).toFixed(0)} 200" transform="rotate(-90 22 22)"/><text x="22" y="27.5" text-anchor="middle">${k}</text></svg></button>`; }).join("")}</div>`;
}
// ---------- evin kesiti ----------
function evHtml() {
  const l = evdekiler(), dolu = ODALAR.map(([o]) => [o, l.filter(u => odasi(u) === o).sort((a, b) => degeri(b) - degeri(a))]).filter(([, x]) => x.length), goster = dolu.length ? dolu : ODALAR.slice(0, 4).map(([o]) => [o, []]);
  const deg = l.reduce((t, u) => t + degeri(u), 0), gar = l.filter(u => u.garantiSon && gunFark(u.garantiSon) >= 0).length;
  return `<h3 class="sa-h">Evde<span>${l.length ? `${l.length} eşya` : ""}</span></h3><section class="sa-ev"><svg class="sa-cati" viewBox="0 0 360 74" preserveAspectRatio="none" aria-hidden="true"><path d="M262 6h26v44h-26z" fill="#7a4336"/><path d="M180 4 4 74h352z" fill="#a5483c"/><path d="M180 4 4 74h18L180 13l158 61h18z" fill="#c4604f"/><circle cx="180" cy="48" r="11" fill="#ffd98a" stroke="#5e2a22" stroke-width="4"/></svg>
    <div class="sa-odalar n${goster.length % 2 ? "tek" : ""}">${goster.map(([o, x]) => `<div class="sa-od"><button class="sa-odad" ${x.length ? tik("saOdaAc", o) : tik("saFotoAc", "ev")}><b>${o}</b><small>${x.length || ""}</small></button>${odaCiz(o, x, 6)}</div>`).join("")}</div></section>
    ${l.length ? `<div class="sa-uclu"><div><small>Eşya</small><b>${l.length}</b></div><div><small>Değeri</small><b>${deg >= 10000 ? `${sayiYaz(deg / 1000)} bin` : sayiYaz(deg)}</b></div><div><small>Garantide</small><b>${gar}</b></div></div>` : '<p class="sa-orta">Evi gez, ne varsa fotoğrafını çek, hepsini birden at. Ben tanırım, odasına koyarım, yalnız yazısını saklarım.</p>'}
    <div class="sa-ikili"><button class="d b" ${tik("saFotoAc", "ev")}>Fotoğraf at</button>${l.length ? `<button class="d" ${tik("saListe")}>Listeyi dosya yap</button>` : ""}</div>`;
}
const cikanHtml = () => { const l = duraktakiler("verildi"); return l.length ? `<details class="sa-kutu"><summary><b>Evden çıkanlar</b> ${l.length}</summary>${l.slice(-30).reverse().map(u => `<button class="sa-sat" ${tik("saUrun", u.id)}><span>${e(u.name)}</span><b>${u.iadeGun ? "iade" : u.satis?.durum === "satildi" ? "satıldı" : "verildi"}</b></button>`).join("")}</details>` : ""; };

// Fiyatların ne kadar taze olduğu görünsün; tarama durursa belli olsun.
function taramaHtml() {
  const g = String(F.updatedAt || "").slice(0, 10);
  if (!/^\d{4}-\d\d-\d\d$/.test(g) || !duraktakiler("bekle").length) return "";
  return `<p class="sa-soluk">Son fiyat taraması: ${gunAd(g)}.${gunFark(g) < -2 ? " Birkaç gündür çalışmamış, fiyatlar eski olabilir." : ""}</p>`;
}
export function renderSatin() {
  const b = document.getElementById("satinalma-content");
  if (!b) return;
  // İade süresi dolan ürün eve geçer.
  hepsi().forEach(u => { if (u.asama === "iade" && durak(u) === "evde") yaz(u, { asama: "evde" }); });
  b.innerHTML = `<div class="sa-ekran"><header class="sa-tepe"><h2>Satın alma</h2><button aria-label="Kurulum" ${tik("saKur")}>⚙️</button><button aria-label="Mağazada gördüğünü çek" ${tik("saFotoAc", "disari")}>📷</button><button class="arti" aria-label="Ürün ekle" ${tik("saEkle")}>＋</button></header>${bugunHtml()}${satisGirisi()}${vitrinHtml()}${taramaHtml()}${yoldaHtml()}${iadeHtml()}${evHtml()}${cikanHtml()}</div>`;
  fiyatYukle();
}
satinCizHook(() => { if (!document.getElementById("view-satinalma")?.classList.contains("hidden")) renderSatin(); if (saAcik() && !document.activeElement?.matches("input,textarea,select")) saTazele(); });

// ---------- ekle ----------
let taslak = "", ekliyor = false;
const ekleSayfa = () => `${bas("Ne arıyorsun?")}<main class="ft-ic sa-ic"><textarea id="saSoz" rows="7" maxlength="1500" placeholder="Ne yapacağını anlat: Beton duvara perde rayı asacağım, on delik kadar, sonra yılda birkaç kez kullanırım. 6.000'i geçmesin.">${e(taslak)}</textarea><button class="d b tam" ${ekliyor ? "disabled" : ""} ${tik("saEkleYaz")}>${ekliyor ? "Anlıyorum…" : "Araştır"}</button><p class="sa-soluk">Hangi ürünü alacağını bilmen gerekmez, işini anlat. Hangi tür lazım, hangi özellik yeter, neye dikkat edeceksin araştırır, sonra satıştakilerden adayları çıkarırım. Model adı ya da mağaza linki de yazabilirsin, o zaman doğrudan vitrine girer.</p>
  <div class="sa-ikili"><button class="d" ${tik("saFotoAc", "disari")}>📷 Rafta gördüm</button><button class="d" ${tik("saKur")}>Paylaş menüsünden</button></div></main>`;
async function ekleYaz() {
  const s = deger("saSoz"), link = (s.match(/https:\/\/[^\s"'<>]+/) || [""])[0];
  if (!s || ekliyor) return;
  taslak = s;
  if (link && adresMi(link)) {
    const r = istekEkle({ ad: kes(s.replace(link, ""), 120), url: link });
    if (!r) { showToast("Linkten ürünün adını çıkaramadım, yanına adını da yaz.", { type: "error" }); return; }
    taslak = ""; showToast(r.eski ? "Zaten vitrinde." : "Vitrine kondu.", { type: "success" }); saGeri(); urunAc(r.u.id); satinCiz(); return;
  }
  ekliyor = true; saCiz();
  try {
    const c = anahtarVar() ? await ihtiyacAnla(s) : { name: kes(s, 80), belli: true };
    const r = istekEkle({ ad: c.belli ? c.name : c.akakceQuery, ihtiyac: c.belli ? "" : s, ustSinir: c.ustSinir, olcut: c.olcut, varyant: c.varyant, sorular: c.sorular });
    if (!r) throw new Error("Bunu ekleyemedim, başka türlü yaz");
    if (!r.eski) yaz(r.u, { adet: c.adet || 1, simge: simgeTahmin(`${c.name} ${s}`), ...(c.belli ? {} : { name: c.name }) });
    taslak = ""; ekliyor = false; saGeri(); urunAc(r.u.id); satinCiz();
  } catch (x) { console.warn("Satın alma ekle:", x?.message); ekliyor = false; saCiz(); showToast(hataSozu(x), { type: "error" }); }
}
saIs({ saEkle: () => saAc("ekle", ekleSayfa), saEkleYaz: ekleYaz, saSonraki: () => { atla++; renderSatin(); }, saHepsi: () => { hepsiAcik = !hepsiAcik; renderSatin(); } });
// Bildirimden, aramadan ya da ana ekrandan bir kayda gelinince sayfası açılır.
export function satinKayit(id) { if (urunBul(id)) urunAc(id); else showToast("Bu ürün artık listede yok."); }
