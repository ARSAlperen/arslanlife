// Luna ile Ra'nın oyunları: kedi mahkemesi, dublaj, atışma, kahve falı, kaçak Ra; ayrıca çizgi romanın özel günleri.
// Kayıtlar shared.evNese içindedir (js/ev-nese.js): dub-<gün % 4>-<profil> { tarih, soz }, gul-<gün % 4>-<profil> { tarih } (o kişi eşinin sözüne güldü),
// taraf-<gün % 2>-<profil> { tarih, t }, kacak-<hafta % 3> { hafta, kim }. Mahkeme kararı ve fal yalnız bu telefonda durur.
// Kaçağın hangi gün ve nerede saklandığı, hangi günün sözsüz ya da kedilerin ağzından olduğu kişiye önceden söylenmez.
import { state, saveLocal, escapeHtml, todayISO, profileDisplayName } from "./state.js?v=9.6.1";
import { pushSharedToCloud } from "./firebase.js?v=9.6.1";
import { showToast } from "./ui.js?v=9.6.1";
import { panelEkle } from "./panel.js?v=9.6.1";
import { konuMu } from "./suzgec.js?v=9.6.1";
import { eseHaber } from "./notify.js?v=9.6.1";
import { gunNo, zar } from "./gizem-bulmaca.js?v=9.6.1";
import { gunEkle } from "./brifing.js?v=9.6.1";
import { completeTaskFromHome, gorevYeniden } from "./liste.js?v=9.6.1";
import { bekleyenIsler } from "./ev-hayat.js?v=9.6.1";
import { kedi, konukSec } from "./ev-cizim.js?v=9.6.1";
import { mahkemeCiz, dubCiz, DUB, atismaCiz, falCiz } from "./kedi-oyun-cizim.js?v=9.6.1";
import { ATISMA, FAL, SAVUNMA, CEZA, SIR } from "./kedi-oyun-havuz.js?v=9.6.1";
import { neseOku, neseYaz, ben, esId, es, haftaNo, sepetDurumu, kokuVar, uykudaMi, isiklarKapali } from "./ev-nese.js?v=9.6.1";

const oku = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const el = (id) => document.getElementById(id), ac = (ad) => window.kkPanel(ad);

// ---- kedi mahkemesi: günlerdir bekleyen iş yargılanır, hâkim sizsiniz; günde bir dava ----
const DAVA = "arslanlife_dava";
const davaIsi = () => bekleyenIsler(4).find(t => !konuMu(t.text)) || null;
const bekleme = (t) => Math.max(0, Math.round((Date.parse(`${todayISO()}T12:00:00`) - Date.parse(`${t.date}T12:00:00`)) / 86400000)) + (Number(t.ertele) || 0);
export function dava() { return oku(DAVA).gun === todayISO() ? null : davaIsi(); }
panelEkle("mahkeme", () => {
  const k = oku(DAVA), bitti = k.gun === todayISO(), t = bitti ? null : davaIsi();
  if (!t) return { ad: "⚖️ Kedi mahkemesi", ic: `<div class="ro-sayfa">${mahkemeCiz({ ra: bitti ? k.ra : "Bugün dava yok. Hayal kırıklığı içindeyim.", luna: bitti ? k.luna : "Müvekkillerimin hepsi serbest. Mama arası.", is: bitti ? k.is : "" })}</div><p class="eh-soz">${bitti ? escapeHtml(k.karar) : "Günlerdir bekleyen bir iş olunca dava açılır."}</p>` };
  const z = zar(`dava-${t.id}`), n = bekleme(t);
  return { ad: "⚖️ Kedi mahkemesi", ic: `<div class="ro-sayfa">${mahkemeCiz({ ra: `Sayın hâkim, bu iş ${n} gündür kaçıyor. Ceza istiyorum!`, luna: SAVUNMA[z(SAVUNMA.length)], is: t.text })}</div>
    <div class="eh-dugme"><button class="kk-d dolu" onclick="davaKarar('suclu')">🔨 Suçlu: bugün yapılır</button><button class="kk-d" onclick="davaKarar('beraat')">🕊️ Beraat: yarına kalır</button><button class="kk-d" onclick="davaKarar('bitti')">✓ O iş bitti bile</button><button class="kk-d" onclick="davaKarar('dustu')">🗑️ Artık gerekmiyor</button></div><p class="eh-soz kucuk">Suçlu bulunursa listene küçük, sevimli bir ceza da eklenir. Hepsi geri alınır.</p>` };
});
export function davaKarar(ne) {
  const t = dava(), x = t && (state.shared.gorev?.[t.date] || []).find(y => y.id === t.id);
  if (!x) return;
  const eski = { ...x }, simdi = Date.now(), bugun = todayISO(), z = zar(`dava-${t.id}`), luna = SAVUNMA[z(SAVUNMA.length)], ceza = CEZA[z(CEZA.length)], eklenen = [], n = bekleme(t);
  const ekle = (gun, o) => { const y = { id: simdi + eklenen.length, updatedAt: simdi, done: false, ...o }; (state.shared.gorev[gun] ||= []).push(y); eklenen.push(y); };
  let geri = null;
  if (ne === "bitti") geri = completeTaskFromHome(t.date, t.id);
  else if (ne === "suclu" && t.date === bugun) Object.assign(x, { ertele: 0, updatedAt: simdi });
  else Object.assign(x, { deleted: true, updatedAt: simdi });
  // Sayaç sıfırlanır: karar verilen iş ertesi gün hemen yeniden yargılanmasın.
  const { deleted, uc, ertele, ...kalan } = eski;
  if (ne === "beraat") ekle(gunEkle(bugun, 1), { ...kalan, id: simdi, updatedAt: simdi });
  if (ne === "suclu") { if (t.date !== bugun) ekle(bugun, { ...kalan, id: simdi, updatedAt: simdi }); ekle(bugun, { text: `🐾 ${ceza}`, assignee: profileDisplayName() }); }
  const karar = { suclu: `Karar: suçlu. İş bugün yapılacak, ceza: ${ceza}.`, beraat: "Karar: beraat. İş yarına kaldı, Luna ücretini mama olarak istiyor.", bitti: "Karar: iş zaten bitmiş. Ra belgeleri yedi.", dustu: "Karar: dava düştü. Ra yeni suçlu arıyor." }[ne];
  yaz(DAVA, { gun: bugun, is: t.text, karar, luna, ra: `Sayın hâkim, bu iş ${n} gündür kaçıyordu.` });
  saveLocal();
  pushSharedToCloud(true);
  ac("mahkeme");
  window.kkCiz();
  showToast(karar, { type: "success", duration: 6000, undoLabel: "Geri al", onUndo: () => {
    const an = Date.now();
    if (ne === "bitti") gorevYeniden(t.date, geri);
    else { Object.keys(x).forEach(k => { if (!(k in eski)) delete x[k]; }); Object.assign(x, eski, { deleted: false, updatedAt: an }); }
    eklenen.forEach(y => Object.assign(y, { deleted: true, updatedAt: an }));
    yaz(DAVA, {});
    saveLocal();
    pushSharedToCloud(true);
    window.kkCiz();
  } });
}

// ---- dublaj: günde bir kare, iki balon. Eşin sözü sen yazana kadar kapalıdır; ikisi birlikte açılır, sonra herkes ötekinin sözüne güler. ----
const KISI = ["alperen", "zeynep"], DUB_RENK = { alperen: "#2563eb", zeynep: "#db2777" };
const dubKayit = (t, kim) => { const x = neseOku(`dub-${gunNo(t) % 4}-${kim}`); return x?.tarih === t && x.soz && !konuMu(x.soz) ? x : null; };
const gulen = (t, kim) => neseOku(`gul-${gunNo(t) % 4}-${kim}`)?.tarih === t;
const karsi = (kim) => (kim === "alperen" ? "zeynep" : "alperen");
// "yaz": eş yazdı, sıra bende. "gul": ikisi de açık, daha gülmedim.
export const dubSirasi = () => { const t = todayISO(), a = dubKayit(t, ben()), b = dubKayit(t, esId()); return !b ? "" : !a ? "yaz" : gulen(t, ben()) ? "" : "gul"; };
const dubBalon = (kim, soz, bos = "") => ({ ad: profileDisplayName(kim), renk: DUB_RENK[kim], soz, bos });
panelEkle("dublaj", () => {
  const t = todayISO(), a = dubKayit(t, ben()), b = dubKayit(t, esId()), e = escapeHtml(es()), acik = a && b;
  const balon = [dubBalon(ben(), a?.soz || "", "Senin balonun boş"), dubBalon(esId(), acik ? b.soz : "", b ? "Yazdı, sen yazınca açılır" : "Daha yazmadı")];
  // İkisi açılınca iki telefonda da aynı resim: önce yazan üstte.
  if (acik && (b.an || 0) < (a.an || 0)) balon.reverse();
  const alt = !acik ? `<div class="kk-ekle"><input id="dubYaz" maxlength="70" placeholder="${a ? "Sözü değiştir" : "Bu karede ne diyor?"}" autocomplete="off" enterkeyhint="done" onkeydown="if(event.key==='Enter')dubYaz()" /><button class="kk-d dolu" onclick="dubYaz()">Seslendir</button></div><p class="eh-soz">${a ? `Seninki hazır. ${e} de yazınca iki söz birlikte açılır.` : b ? `${e} yazdı bile. Sen de yaz, ikisi aynı anda açılsın.` : `İkiniz de aynı kareye yazarsınız, ikisi de yazılınca açılır.`}</p>`
    : `${gulen(t, ben()) ? "" : `<button class="kk-d dolu tam ns-gul" onclick="dubGul()">😂 ${e} beni güldürdü</button>`}<p class="eh-soz">${gulen(t, esId()) ? `👏 ${e} seninkine güldü!` : `${e} seninkine daha gülmedi.`}${gulen(t, ben()) ? ` Sen de onunkine güldün.` : ""}</p>`;
  const eski = [1, 2, 3].map(i => gunEkle(t, -i)).map(g => ({ g, l: KISI.map(kim => ({ kim, x: dubKayit(g, kim) })).filter(o => o.x).sort((p, q) => (p.x.an || 0) - (q.x.an || 0)) })).filter(o => o.l.length);
  return { ad: "🎙️ Dublaj", ic: `<div class="ro-sayfa">${dubCiz(gunNo(t) % DUB.length, balon)}</div>${alt}${eski.length ? `<div class="kk-alt">Önceki günler</div>${eski.map(({ g, l }) => { const alkis = l.filter(o => gulen(g, karsi(o.kim))).map(o => escapeHtml(profileDisplayName(o.kim))); return `<div class="ro-sayfa kucuk">${dubCiz(gunNo(g) % DUB.length, l.map(o => dubBalon(o.kim, o.x.soz)))}<small>${alkis.length ? `👏 Alkış alan: ${alkis.join(" ve ")}` : "Alkış çıkmadı"}</small></div>`; }).join("")}` : ""}` };
}, { ortak: true });
export function dubYaz() {
  const i = el("dubYaz"), soz = (i?.value || "").replace(/\s+/g, " ").trim().slice(0, 70), t = todayISO(), a = dubKayit(t, ben()), b = dubKayit(t, esId());
  if (!soz) { i?.focus(); return; }
  if (a && b) { ac("dublaj"); return; } // o arada eş de yazmış, sözler açıldı
  i.value = "";
  neseYaz(`dub-${gunNo(t) % 4}-${ben()}`, { tarih: t, soz, an: a?.an || Date.now() });
  if (!a) eseHaber("🎙️ Dublaj", b ? `${profileDisplayName()} de yazdı, iki söz de açıldı. Bakalım kim güldürecek.` : `${profileDisplayName()} bugünkü kareye bir söz yazdı. Sen de yaz, ikisi birlikte açılsın.`, { git: "panel&ad=dublaj" });
  ac("dublaj");
  window.kkCiz();
}
export function dubGul() {
  const t = todayISO();
  if (dubSirasi() !== "gul") return;
  neseYaz(`gul-${gunNo(t) % 4}-${ben()}`, { tarih: t });
  eseHaber("👏 Alkış sana", `${profileDisplayName()} dublajına güldü!`, { git: "panel&ad=dublaj" });
  ac("dublaj");
  window.kkCiz();
}
// Ana ekrandaki kutlama (js/yasayan-ev.js) için: gülen eşin alkışı bir kez gösterilir.
const ALKIS = "arslanlife_alkis";
export function alkisAl() {
  const t = todayISO();
  if (oku(ALKIS).gun === t || !dubKayit(t, ben()) || !gulen(t, esId())) return null;
  yaz(ALKIS, { gun: t });
  return { soz: "👏 👏 👏", alt: `${es()} dublajına güldü. Salon ayakta!` };
}

// ---- kedi atışması: günün konusu, ikiniz taraf tutarsınız ----
const oy = (t, kim) => { const x = neseOku(`taraf-${gunNo(t) % 2}-${kim}`); return x?.tarih === t ? x.t : ""; };
const KEDIAD = { luna: "Luna", ra: "Ra" };
panelEkle("atisma", () => {
  const t = todayISO(), a = ATISMA[(gunNo(t) * 5) % ATISMA.length], b = oy(t, ben()), o = oy(t, esId()), e = escapeHtml(es());
  const sonuc = !b ? "" : !o ? `${e} daha taraf seçmedi. Seçince görürsün.` : b === o ? `${e} de ${KEDIAD[b]} dedi. ${KEDIAD[b]} 2-0 kazandı, öteki itiraz dilekçesi yazıyor.` : `${e} ${KEDIAD[o]} dedi. Berabere: mesele mutfakta çözülecek.`;
  return { ad: "🥊 Kedi atışması", ic: `<div class="ro-sayfa">${atismaCiz({ konu: a[0], luna: a[1], ra: a[2], kazanan: b && b === o ? b : "" })}</div>
    <div class="eh-dugme">${["luna", "ra"].map(k => `<button class="kk-d ${b === k ? "dolu" : ""}" aria-pressed="${b === k}" onclick="tarafTut('${k}')">${b === k ? "✓ " : ""}${KEDIAD[k]} haklı</button>`).join("")}</div><p class="eh-soz ns-ust">${sonuc || (o ? `${e} tarafını seçti, sıra sende.` : "Kim haklı? İkinizin oyu açılınca sonuç çıkar.")}</p>` };
}, { ortak: true });
export function tarafTut(k) {
  const t = todayISO(), ilk = !oy(t, ben());
  if (oy(t, ben()) === k) return;
  neseYaz(`taraf-${gunNo(t) % 2}-${ben()}`, { tarih: t, t: k });
  if (ilk && !oy(t, esId())) eseHaber("🥊 Kediler kavga ediyor", `${profileDisplayName()} tarafını seçti. Sence kim haklı?`, { git: "panel&ad=atisma" });
  ac("atisma");
}

// ---- kedi falı: günde bir pati, tek cümle ----
const FALIM = "arslanlife_fal";
panelEkle("fal", () => {
  const acik = oku(FALIM).gun === todayISO(), soz = FAL[(gunNo(todayISO()) * 7 + (ben() === "zeynep" ? 23 : 0)) % FAL.length];
  return { ad: "☕ Luna'nın falı", ic: `<div class="ro-sayfa">${falCiz(acik ? soz : "")}</div>${acik ? `<p class="eh-soz">Bugünlük bu kadar. Luna patisini yıkıyor, yarın yine gel.</p>` : `<button class="kk-d dolu tam" onclick="falBak()">🐾 Patisini fincana soksun</button><p class="eh-soz ns-ust">Günde bir fal. Doğru çıkarsa tesadüf, çıkmazsa Luna haklı.</p>`}` };
});
export function falBak() { yaz(FALIM, { gun: todayISO() }); ac("fal"); }

// ---- kaçak Ra: haftada bir gün ana ekrandaki kutulardan birinin arkasında ----
const kacakAni = () => { const h = haftaNo(), z = zar(`kacak-${h}`); return { h, gun: z(7), saat: 9 + z(4), z }; };
const haftaGunu = () => (new Date().getDay() + 6) % 7;
const bulan = (h) => { const x = neseOku(`kacak-${h % 3}`); return x?.hafta === h ? x.kim : ""; };
export function kacakMi(firtina = false) {
  const k = kacakAni(), s = new Date().getHours();
  return !firtina && haftaGunu() === k.gun && s >= k.saat && s < 23 && !bulan(k.h) && !isiklarKapali();
}
// Görünen kutulardan hangisi: iki telefonda kutular farklı olabilir, seçim o telefondaki listeden yapılır.
export function kacakKutu(kutular, firtina) { return kacakMi(firtina) && kutular.length ? kutular[zar(`kacakyer-${haftaNo()}`)(kutular.length)] : ""; }
export const kacakHtml = () => `<button type="button" class="kc-ra" aria-label="Kutunun arkasında bir şey var" onclick="event.stopPropagation();kacakBul()"><svg class="yu-svg" viewBox="-42 0 84 40" aria-hidden="true">${kedi("ra-bakan", 0, 58, 58, { sinif: "yu-bakin" })}</svg></button>`;
export function kacakBul() {
  if (!kacakMi()) return;
  neseYaz(`kacak-${haftaNo() % 3}`, { hafta: haftaNo(), kim: ben() });
  eseHaber("🐾 Ra bulundu", `${profileDisplayName()} Ra'yı saklandığı yerde buldu ve sırrını öğrendi. Sor bakalım söyler mi.`, { git: "panel&ad=kedikosesi" });
  window.kkCiz();
  ac("kacak");
}
panelEkle("kacak", () => {
  const h = haftaNo(), k = bulan(h);
  return { ad: "🐾 Ra'nın sırrı", ic: k === ben() ? `<svg class="yu-svg ns-ra" viewBox="-80 0 160 150">${kedi("ra-pati", 0, 148, 138)}</svg><p class="eh-soz">“Tamam, buldun. Karşılığında bir sır. Kimseye söyleme, en çok da Luna'ya:”</p><div class="eh-mektup">${escapeHtml(SIR[h % SIR.length])}</div>`
    : `<p class="eh-soz">${k ? `Bu hafta ${escapeHtml(es())} buldu. Sırrı yalnız o biliyor.` : "Ra yakalanmadı. Sır da onda."}</p>` };
});

// ---- hepsinin kapısı ----
panelEkle("kedikosesi", () => {
  const t = todayISO(), d = dava(), dubS = dubSirasi(), dubBen = dubKayit(t, ben()), s = sepetDurumu(), e = es(), k = bulan(haftaNo());
  const l = [
    ["🧺", "Asansör sepeti", { geldi: `${e} sana bir şey indirdi`, gitti: `${e} daha açmadı`, bos: "Şarkı, fotoğraf ya da tek kelime" }[s], "sepet", s === "geldi"],
    ["⚖️", "Kedi mahkemesi", d ? `Sanık: ${d.text}` : "Bugün duruşma yok", "mahkeme", Boolean(d)],
    ["🎙️", "Dublaj", dubS === "yaz" ? `${e} yazdı, sıra sende` : dubS === "gul" ? "İki söz de açıldı, bak" : dubBen ? (dubKayit(t, esId()) ? "Bugünkü kare tamam" : `${e} daha yazmadı`) : "Bugünkü iki balon da boş", "dublaj", Boolean(dubS) || !dubBen],
    ["🥊", "Kedi atışması", ATISMA[(gunNo(t) * 5) % ATISMA.length][0], "atisma", !oy(t, ben())],
    ["☕", "Luna'nın falı", oku(FALIM).gun === t ? "Bugünkü fala bakıldı" : "Fincan hazır", "fal", oku(FALIM).gun !== t],
    ["🖍️", "Kapı resmi", "Haftanın ortak resmi", "kapiresim", false],
    ...(k ? [["🐾", "Ra'nın sırrı", k === ben() ? "Bu hafta sende" : `Bu hafta ${e} biliyor`, "kacak", false]] : [])
  ];
  return { ad: "🐾 Kedilerin köşesi", ic: l.map(([ikon, ad, alt, p, sen]) => `<button class="oy-satir ${sen ? "sen" : ""}" onclick="kkPanel('${p}')"><span>${ikon}</span><div><b>${ad}</b><small>${escapeHtml(alt)}</small></div><em>${sen ? "Aç" : "Bak"}</em></button>`).join("") };
}, { ortak: true });

// ---- ana ekrandaki kedilerin söyleyecekleri (js/kedi-soz.js) ----
export function neseOlgu(firtina) {
  const t = todayISO(), d = dava(), s = new Date().getHours(), k = kokuVar();
  return {
    sepet: sepetDurumu() === "geldi", koku: k ? k.ad : "", dava: d ? bekleme(d) : 0, dubSira: dubSirasi(), dubBos: !dubKayit(t, ben()), atisma: !oy(t, ben()) && oy(t, esId()) ? "es" : "",
    fal: oku(FALIM).gun !== t, kacak: kacakMi(firtina), geceEs: (s >= 20 || s < 4) && uykudaMi(esId()) && !uykudaMi(ben())
  };
}

// ---- çizgi romanın özel günleri: haftada bir kediler anlatır, haftada bir sözsüzdür ----
export function romanTuru() { const z = zar(`rol-${haftaNo()}`), rol = z(7), sessiz = (rol + 1 + z(6)) % 7, g = haftaGunu(); return g === rol ? "rol" : g === sessiz ? "sessiz" : ""; }
const izlenen = () => {
  const dun = gunEkle(todayISO(), -1), sabah = new Date().getHours() < 12, l = [...(state.films || []), ...(state.partnerFilms || [])].filter(f => f && !f.deleted && f.status === "izledim" && f.title && (f.izlendi === todayISO() || (sabah && f.izlendi === dun)) && !konuMu(`${f.title} ${f.overview || ""}`));
  return l[0] || null;
};
const kisalt = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trim()}…` : s);
// Üç kareyi günün türüne göre değiştirir. o: { sabah, saat, gunAd, sirada, nazik, kar, yagmur, sec, secilenSon }
export function romanOzel([bir, iki, uc], o) {
  const tur = romanTuru(), f = izlenen(), ne = o.sirada?.tur === "spor" && o.nazik ? "nazik" : o.sirada?.tur || "bos", sec = o.sec;
  let k = [bir, iki, uc];
  if (tur === "rol") {
    k = [{ kim: "ra", sade: 1, anlatim: 1, soz: sec(o.sabah ? [`${o.gunAd}, ${o.saat}. Evcil insanlarımız uyandı. Tüyleri dağınık.`, `${o.saat}. İnsanları mutfağa saldık. Kendileri besleniyor.`] : [`${o.gunAd}, ${o.saat}. Evcil insanlarımız eve döndü. İkisi de sağlıklı.`, `${o.saat}. İnsanlar koltuğa kıvrıldı. Çok şirinler.`]) },
      { kim: sec([o.ben, "cift"], 1), ust: sec(["Doğal ortamında", "Adını duydu", "Bir şey istiyor"], 2), soz: sec(o.sabah ? ["Kahve. Kahve. Kahve.", "Miyav? Yok, günaydın.", "Telefonum nerede?"] : ["Kumanda! Kumanda!", "Bir bölüm daha?", "Acıktım. Yine."]) },
      o.secilenSon ? uc : { kim: "luna", ust: uc.ust, soz: { spor: "Birazdan insanı gezdiriyoruz. Enerjisini atsın.", nazik: "İnsan esniyor. Bizden öğrendi.", yemek: "İnsanın mama saati. Kabı kendi yıkıyor.", etkinlik: "İnsanlar dışarı çıkıyor. Kapıda bekleriz.", bos: "İnsanın bugün planı yok. Kucağımıza alırız." }[ne] || "İnsan mama parası kazanmaya gidiyor. Aferin." }];
  } else if (tur === "sessiz") {
    const son = { spor: ["💪", "😼"], nazik: ["🌿", "😌"], yemek: ["🍝", "😋"], etkinlik: ["🎟️", "🏃"], bos: ["🛋️", "💤"] }[ne] || ["💻", "☕"];
    k = [{ ...bir, soz: "", resim: [o.kar ? "❄️" : o.yagmur ? "🌧️" : o.sabah ? "☀️" : "🌙", o.sabah ? "☕" : "🔑"] }, { ...iki, soz: "", resim: sec([["🐟", "❓"], ["💤", "💤"], ["👀", "🥛"], ["🐾", "📦"], ["🧶", "😼"]], 1) }, { ...uc, soz: "", efekt: "", resim: o.secilenSon && uc.ikon ? [uc.ikon, "❤️"] : son }];
  }
  if (f) k[1] = { kim: "konuk", konuk: konukSec(f.genres || []), ...(tur === "sessiz" ? { resim: ["🚪", "👋"] } : { soz: kisalt(sec([`Tık tık. ${kisalt(f.title, 22)} filminden geldim.`, `${kisalt(f.title, 22)} bitti, işsiz kaldım.`, `${kisalt(f.title, 22)} ekibi. Mama var mı?`]), 62) }) };
  return k;
}
