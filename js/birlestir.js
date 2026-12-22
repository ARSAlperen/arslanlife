// Ana ekranda iki dokunuş: kutuyu sürükleyip başka kutunun ya da eşin üstüne bırakmak, ve eşin gününü onun gözünden görmek.
// Bırakınca iş hemen yapılmaz; alttan seçenekler açılır, dokunulan yapılır.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=8.40.0";
import { pushSharedToCloud } from "./firebase.js?v=8.40.0";
import { showToast } from "./ui.js?v=8.40.0";
import { panelEkle } from "./panel.js?v=8.40.0";
import { ruhKur } from "./yolculuk.js?v=8.40.0";
import { kkPanel, kkPanelKapat, kkPanelAcik, kkCiz, kutuBilgi, kkSuruklemeAyar } from "./anaekran.js?v=8.40.0";
import { getDayNutrition, gunHedefi } from "./beslenme.js?v=8.40.0";
import { getPendingTasks } from "./liste.js?v=8.40.0";
import { ensurePregnancyState } from "./gebelik.js?v=8.40.0";
import { getCoupleFilmMatches } from "./film.js?v=8.40.0";
import { getYemekPlani, planListeyeEkle } from "./mutfak.js?v=8.40.0";
import { gunEkle } from "./brifing.js?v=8.40.0";
import { simdikiYer } from "./ev-hayat.js?v=8.40.0";
import { SURPRIZ_SOZ } from "./jarvis-huy.js?v=8.40.0";

const ben = () => state.config.profile || "alperen";
const es = () => profileDisplayName(partnerProfileId());
const el = (id) => document.getElementById(id);
const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const film = () => getCoupleFilmMatches()[0]?.title || (state.films || []).find(f => f.status === "izleyecegim")?.title || "";
const mekan = () => canli(state.places).find(p => p.status === "wishlist")?.name || "";
const urunler = () => Object.values(state.shared.alisveris || {}).flatMap(l => canli(l).filter(x => !x.done).map(x => x.text));
const etkinlik = () => canli(state.shared.events).filter(e => e.date >= todayISO()).sort((a, b) => `${a.date}${a.time || ""}`.localeCompare(`${b.date}${b.time || ""}`))[0];
const fatura = () => canli(state.shared.bills).filter(f => !(f.paidMonths || []).includes(todayISO().slice(0, 7))).sort((a, b) => a.dueDay - b.dueDay)[0];

// ---- birleşimler: her biri { ikon, ad, alt, yap } listesi döndürür ----
const is = (o) => () => window.jarvisYaptir(o, "");
const sor = (m) => () => window.askJarvisQuick(m, "ev");
const gece = (ad, yer = "", saat = "21:00") => ({ ikon: "🌙", ad: `Bu akşama yaz: ${ad}`, alt: `${saat}, ikinizin takviminde`, yap: is({ is: "etkinlik_ekle", baslik: ad, tarih: todayISO(), saat, yer, tur: "Etkinlik" }) });
const IKILI = {
  "beslenme+film": () => [gece(film() ? `Film gecesi, ${film()}` : "Film gecesi"), { ikon: "🍝", ad: "Filme yakışan bir yemek bul", yap: sor(`Bu akşam ${film() || "bir film"} izleyeceğiz. Yanına yakışan, evde yapılacak tek bir yemek öner.`) }],
  "film+liste": () => [{ ikon: "🍿", ad: "Atıştırmalık ekle", alt: "Patlamış mısır, çerez, içecek", yap: is({ is: "alisveris_ekle", urunler: ["Patlamış mısır", "Çerez", "İçecek"] }) }, gece(film() ? `Film gecesi, ${film()}` : "Film gecesi")],
  "film+mekan": () => [gece(mekan() ? `Yemek ve film: ${mekan()}` : "Dışarıda yemek ve film", mekan(), "19:30")],
  "film+muzik": () => [{ ikon: "🎼", ad: "Filmin havasında liste kur", alt: film(), yap: () => { window.openApp("muzik"); ruhKur({ ikon: "🎼", ad: film() || "Film havası", tarif: `${film() ? `"${film()}" filminin` : "Epik filmlerin"} müzikleri havasında: aynı çalgılar, aynı duygu, sözsüz ya da az sözlü`, enerji: [2, 4] }); } }],
  "beslenme+liste": () => [getYemekPlani() ? { ikon: "🛒", ad: "Planın eksiklerini listeye at", alt: "Haftanın yemek planından", yap: () => planListeyeEkle() } : { ikon: "🍲", ad: "Haftanın yemek planını kur", alt: "Sonra malzemesi listeye geçer", yap: is({ is: "yemek_plani" }) }, { ikon: "🥘", ad: "Listedekilerle ne pişer?", yap: sor(`Alışveriş listemde şunlar var: ${urunler().slice(0, 15).join(", ") || "henüz bir şey yok"}. Bunlarla ne pişirebiliriz?`) }],
  "beslenme+spor": () => [{ ikon: "💪", ad: "Bugünkü hareketime göre ne yiyeyim?", yap: sor("Bugünkü spor durumuma ve kalan hedefime göre ne yiyeyim? Tek öneri ver.") }],
  "muzik+spor": () => [{ ikon: "🔥", ad: "Spor listesi hazırla", yap: is({ is: "muzik_hazirla", ruh: "tempolu" }) }],
  "gebelik+muzik": () => [{ ikon: "🌙", ad: "Bebeğe ninni öner", yap: () => { window.openApp("muzik"); window.ninniOner(); } }],
  "etkinlik+mekan": () => [{ ikon: "🍽️", ad: "Etkinliğe yakın bir yer seç", yap: sor(`${etkinlik()?.title || "Sıradaki etkinliğimiz"} öncesinde yemek için listemizdeki mekanlardan hangisi uyar?`) }],
  "etkinlik+liste": () => [{ ikon: "✅", ad: "Hazırlık listesi çıkar", alt: etkinlik()?.title || "", yap: sor(`${etkinlik()?.title || "Sıradaki etkinliğimiz"} için ne hazırlamalıyız? Gereken işleri görev olarak ekle.`) }],
  "liste+seyahat": () => [{ ikon: "🧳", ad: "Valize ne koyalım?", yap: sor("Sıradaki gezimiz için valize ne koymalıyız? Eksikleri valiz listesine ekle.") }],
  "hava+spor": () => [{ ikon: "🌤️", ad: "Bugün dışarıda yapılır mı?", yap: sor("Bugünkü havaya göre sporu dışarıda mı içeride mi yapayım?") }]
};
// Eşin üstüne bırakılınca gidecek söz; gönderilmeden önce metni görünür.
const ESE = {
  film: () => (film() ? `Bu akşam ${film()} izleyelim mi?` : "Bu akşam film seçelim mi?"),
  liste: () => (urunler().length ? `Listeye bakar mısın? ${urunler().slice(0, 5).join(", ")}${urunler().length > 5 ? " ve dahası" : ""} lazım.` : "Listeye eklemek istediğin bir şey var mı?"),
  mekan: () => (mekan() ? `${mekan()} için bir akşam ayarlayalım mı?` : "Bir akşam dışarı çıkalım mı?"),
  etkinlik: () => (etkinlik() ? `${etkinlik().title} ${etkinlik().date === todayISO() ? "bugün" : new Date(`${etkinlik().date}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}${etkinlik().time ? ` ${etkinlik().time}` : ""}, unutmayalım.` : "Birlikte bir etkinlik bakalım mı?"),
  muzik: () => "Akşam birlikte müzik dinleyelim mi?", spor: () => "Bugün birlikte biraz yürüyelim mi?", beslenme: () => "Akşam ne yiyelim, canın ne çekiyor?",
  gebelik: () => "Bugün nasılsınız ikiniz?", ev: () => (fatura() ? `${fatura().name} faturasına bakar mısın? Son ödeme ayın ${Number(fatura().dueDay)}. günü.` : "Evle ilgili bekleyen bir şey var mı?"), seyahat: () => "Yeni bir gezi planlayalım mı?", kitap: () => "Bu aralar ne okuyorsun?"
};
let secenek = [], baslik = "";
function birlestir(a, b) {
  const A = kutuBilgi(a);
  if (b === "es") {
    const m = (ESE[a] || (() => `${A.ad} kısmına bir bakar mısın?`))();
    baslik = `${A.ikon} ${A.ad} ve ${es()}`;
    secenek = [{ ikon: "💌", ad: "Not olarak gönder", alt: m, yap: is({ is: "esine_yaz", metin: m }) }, ...(a === "ev" && fatura() ? [{ ikon: "✅", ad: `${es()} için iş yaz`, alt: `${fatura().name} faturasını öde`, yap: is({ is: "gorev_ekle", metin: `${fatura().name} faturasını öde`, tarih: todayISO(), kime: es() }) }] : []), { ikon: "✍️", ad: "Kendim yazayım", yap: () => window.kkEseYaz() }];
  } else {
    const B = kutuBilgi(b);
    baslik = `${A.ikon} ${A.ad} ve ${B.ikon} ${B.ad}`;
    secenek = [...(IKILI[[a, b].sort().join("+")]?.() || []), { ikon: "🤖", ad: "JARVIS birleştirsin", alt: "İkisine bakıp tek bir öneri verir", yap: sor(`${A.ad} (${A.a}) ile ${B.ad} (${B.a}) konusunu birleştir: ikisini birlikte düşününce bugün işime yarayacak tek bir öneri ver.`) }];
  }
  kkPanel("birlesim");
}
panelEkle("birlesim", () => ({ ad: escapeHtml(baslik), ic: secenek.map((s, i) => `<div class="kk-is" onclick="birlesimYap(${i})"><span class="kk-ik">${s.ikon}</span><div><b>${escapeHtml(s.ad)}</b>${s.alt ? `<small>${escapeHtml(s.alt)}</small>` : ""}</div><em>›</em></div>`).join("") }));
export function birlesimYap(i) { const s = secenek[i]; kkPanelKapat(); s?.yap(); }

// ---- sürükleme: basılı tutunca kutu kalkar, bırakılınca birleşir ----
export function suruklemeKur() {
  const alan = el("kkKutular");
  if (!alan || alan.dataset.surukle) return;
  alan.dataset.surukle = "1";
  let bekle = 0, bas = null, kutu = null, hayalet = null, hedef = null, kay = 0;
  const bul = (x, y) => { const e = document.elementFromPoint(x, y); return e?.closest("#kkEseBirak") || [e?.closest("#kkKutular [data-kutu]")].find(k => k && k !== kutu) || null; };
  const sec = (h) => { if (h === hedef) return; hedef?.classList.remove("kk-hedef"); hedef = h; hedef?.classList.add("kk-hedef"); };
  const bitir = () => {
    clearTimeout(bekle);
    cancelAnimationFrame(kay);
    sec(null);
    if (!hayalet) return;
    hayalet.remove();
    hayalet = null;
    el("kkEseBirak")?.remove();
    kutu.classList.remove("kk-kalkti");
    kkSuruklemeAyar(false);
  };
  const tasi = () => { hayalet.style.transform = `translate(${bas.x - bas.dx}px, ${bas.y - bas.dy}px) scale(1.04)`; sec(bul(bas.x, bas.y)); };
  // Parmak ekranın ucundayken sayfa kendiliğinden kayar.
  const kaydir = () => { if (!hayalet) return; const v = bas.y < 90 ? -5 : bas.y > innerHeight - 95 ? 5 : 0; if (v) { window.scrollBy(0, v); tasi(); } kay = requestAnimationFrame(kaydir); };
  alan.addEventListener("touchstart", (e) => {
    bitir();
    const k = e.target.closest("[data-kutu]");
    if (!k || e.touches.length !== 1 || e.target.closest("button")) return;
    const t = e.touches[0], r = k.getBoundingClientRect();
    bas = { x: t.clientX, y: t.clientY, dx: t.clientX - r.left, dy: t.clientY - r.top };
    kutu = k;
    bekle = setTimeout(() => {
      if (!kutu.isConnected || kkPanelAcik()) return;
      kkSuruklemeAyar(true);
      hayalet = kutu.cloneNode(true);
      hayalet.removeAttribute("data-kutu");
      hayalet.classList.add("kk-hayalet");
      hayalet.style.width = `${r.width}px`;
      hayalet.style.height = `${r.height}px`;
      const b = document.createElement("div");
      b.id = "kkEseBirak";
      b.textContent = `💞 ${es()} için buraya bırak`;
      document.body.append(hayalet, b);
      kutu.classList.add("kk-kalkti");
      tasi();
      kaydir();
    }, 380);
  }, { passive: true });
  alan.addEventListener("touchmove", (e) => {
    const t = e.touches[0];
    if (!hayalet) { if (bas && Math.hypot(t.clientX - bas.x, t.clientY - bas.y) > 9) clearTimeout(bekle); return; }
    e.preventDefault();
    e.stopPropagation();
    bas.x = t.clientX;
    bas.y = t.clientY;
    tasi();
  }, { passive: false });
  alan.addEventListener("touchend", (e) => {
    if (!hayalet) { clearTimeout(bekle); return; }
    e.preventDefault();
    const a = kutu.dataset.kutu, h = hedef, b = h?.id === "kkEseBirak" ? "es" : h?.dataset.kutu;
    bitir();
    if (b) birlestir(a, b); else showToast("Kutuyu başka bir kutunun üstüne bırak, birleşsinler.");
  });
  alan.addEventListener("touchcancel", bitir);
  alan.addEventListener("contextmenu", (e) => e.preventDefault());
  // Eşin fotoğrafına basılı tutmak da dokunmak gibi onun gününü açar.
  let tut = 0;
  const satir = el("kkEs");
  satir.addEventListener("touchstart", (e) => { if (e.target.closest(".kk-av")) tut = setTimeout(gozAc, 380); }, { passive: true });
  ["touchend", "touchmove", "touchcancel"].forEach(o => satir.addEventListener(o, () => clearTimeout(tut), { passive: true }));
}

// ---- eşinin gözünden ----
// Her telefon günün kısa durumunu paylaşır (öğün sayısı, su, hareket, antrenman/mutfak/uyku gibi o anki hâl); kilo, kalori ve notlar paylaşılmaz.
export function gunDurumuYaz() {
  const n = getDayNutrition(todayISO()), l = Array.isArray(state.shared.gunDurum) ? state.shared.gunDurum : [], eski = l.find(x => x.id === ben());
  const y = { tarih: todayISO(), ogun: canli(n.day.meals).length, su: Math.round(n.totals.waterMl || 0), suHedef: Math.round(gunHedefi().waterMl || 0), spor: canli(state.spor.history).some(h => h.date === todayISO()), yer: simdikiYer() };
  y.yerAn = eski?.yer === y.yer ? eski.yerAn || 0 : Date.now();
  if (eski ? Object.keys(y).every(k => eski[k] === y[k]) : !y.ogun && !y.su && !y.spor && !y.yer) return;
  state.shared.gunDurum = [...l.filter(x => x.id !== ben()), { id: ben(), updatedAt: Date.now(), ...y }];
  saveLocal();
  pushSharedToCloud();
}
const acikSoz = (s) => !SURPRIZ_SOZ.test(String(s || ""));
const esIsler = () => getPendingTasks().filter(t => t.date <= todayISO() && (t.assignee === es() || !t.assignee || t.assignee === "İkimiz") && acikSoz(t.text)).sort((a, b) => (b.assignee === es()) - (a.assignee === es()));
const esRandevu = () => canli(state.shared.events).filter(e => e.date >= todayISO() && e.date <= gunEkle(todayISO(), 7) && e.randevu?.kime !== profileDisplayName() && acikSoz(e.title)).sort((a, b) => `${a.date}${a.time || ""}`.localeCompare(`${b.date}${b.time || ""}`));
export function gozAc() { kkPanel("goz"); }
panelEkle("goz", () => {
  const ad = escapeHtml(es()), b = todayISO(), saat = new Date().getHours(), d = canli(state.shared.gunDurum).find(x => x.id === partnerProfileId() && x.tarih === b), isler = esIsler(), r = esRandevu(), kendi = isler.filter(t => t.assignee === es()).length, ilk = r.find(e => e.date === b);
  const notlar = canli(state.shared.jarvisPosta).filter(p => p.kimden === partnerProfileId() && p.kime === ben() && !p.cevap && Date.now() - p.id < 2 * 86400000).length;
  const gebe = partnerProfileId() === "zeynep" && state.shared.pregnancy?.startDate ? ensurePregnancyState() : null, tk = gebe ? (gebe.suppLogs[b] || []).length : 0, susuz = d && d.suHedef && saat >= 13 && d.su < d.suHedef * (saat - 7) / 16 * 0.8;
  const soz = [ilk ? `Bugün ${ilk.time || ""} ${ilk.title} var.`.replace(/ +/g, " ") : "", kendi ? `Üstünde ${kendi} iş var.` : "Üstünde bekleyen iş yok.", notlar ? "Senden cevap bekliyor." : ""].filter(Boolean).join(" ");
  const fikir = [susuz ? { ikon: "💧", m: "Su içmeyi unutma, bir bardak da benden.", a: "Suyu az kalmış, hatırlat" } : null, gebe && tk < gebe.supplements.length && saat >= 19 ? { ikon: "💊", m: "Takviyelerini almayı unutma canım.", a: "Takviyelerini hatırlat" } : null, saat >= 17 ? { ikon: "🍵", m: "Akşam çayın benden, sen otur.", a: "Akşam çayını sen üstlen" } : { ikon: "💬", m: "Günün nasıl gidiyor?", a: "Gününü sor" }].filter(Boolean);
  return { ad: `👀 Onun gözünden: ${ad}`, ic: `<p class="kk-goz">${escapeHtml(soz)}</p>
    <div class="kk-ucdurum">${[["🍽️", d ? `${Number(d.ogun)} öğün` : "–"], ["💧", d ? `${(d.su / 1000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} L` : "–"], ["🤸", d ? (d.spor ? "Yaptı" : "Henüz yok") : "–"], ...(gebe ? [["💊", `${tk} / ${gebe.supplements.length}`]] : [])].map(([i, y]) => `<div><span>${i}</span><b>${y}</b></div>`).join("")}</div>
    ${d ? "" : `<small class="muted">${ad} bugün öğün, su ya da spor yazınca burada görünür.</small>`}
    ${isler.length ? `<div class="kk-alt">İşleri</div>${isler.slice(0, 6).map(t => `<div class="kk-is"><div><b>${escapeHtml(t.text)}</b><small>${t.assignee === es() ? "Onun işi" : "İkinizin"}</small></div>${t.routineId ? "" : `<button class="kk-d" onclick="gozUstlen('${t.date}', ${typeof t.id === "string" ? `'${escapeHtml(t.id)}'` : t.id})">Ben yaparım</button>`}</div>`).join("")}` : ""}
    ${r.length ? `<div class="kk-alt">Önündeki günler</div>${r.slice(0, 4).map(e => `<div class="kk-is"><div><b>${escapeHtml(e.title)}</b></div><em>${e.date === b ? "Bugün" : new Date(`${e.date}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "long" })} ${escapeHtml(e.time || "")}</em></div>`).join("")}` : ""}
    <div class="kk-alt">Onu mutlu et</div>${fikir.map(f => `<div class="kk-is"><span class="kk-ik">${f.ikon}</span><div><b>${f.a}</b><small>${f.m}</small></div><button class="kk-d dolu" onclick="gozYaz('${f.m}')">Gönder</button></div>`).join("")}
    <p class="muted" style="font-size:12px;">🎁 Gizli görevler ve sürprizler burada görünmez, senin gizlilerin de ona görünmez.</p>` };
});
export function gozYaz(m) { kkPanelKapat(); window.jarvisYaptir({ is: "esine_yaz", metin: m }, ""); }
export function gozUstlen(gun, id) {
  const t = (state.shared.gorev?.[gun] || []).find(x => x.id === id);
  if (!t) return;
  const eski = t.assignee, yaz = (k) => { t.assignee = k; t.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(true); kkCiz(); };
  yaz(profileDisplayName());
  showToast(`💪 ${t.text} artık sende.`, { undoLabel: "Geri al", onUndo: () => yaz(eski) });
}
