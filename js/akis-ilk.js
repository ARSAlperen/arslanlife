// Akış'ın ilk tasarımı: tam ekran fotoğraf, altta yazı, sağda dört düğme. Aşağı kaydırınca yeni haber, yana kaydırınca aynı haberin derini.
// Yalnız çizer; durum ve işlevler akis.js'te, yapay zeka soruları akis-sayi.js'te.
import { tamCumle } from "./akis-sira.js?v=9.88.0";
import { escapeHtml as e } from "./state.js?v=9.88.0";
import { turAdi } from "./akis-dergi.js?v=9.88.0";
import { dil, dildeGoster } from "./akis-dil.js?v=9.88.0";
import { gecmisOku, zamanSatiri } from "./akis-sayi.js?v=9.88.0";
import { metinHtml, yarimSatir } from "./akis-yarim.js?v=9.88.0";
import { boyHtml, rakamHtml } from "./akis-olcu.js?v=9.88.0";
import { yerVar, yerHtml, yerDugme } from "./akis-yer.js?v=9.88.0";
import { sekme } from "./akis-simge.js?v=9.88.0";
import { konuSekmeleri, konuSekmesi, yapimVar, yapimHtml, yapimBaslik, yapimDugme, listeyiKapsar, anDugme } from "./akis-yapim.js?v=9.88.0";
import { kararHtml } from "./akis-video.js?v=9.88.0";
import { cubukHtml, videoBozuk } from "./akis-cubuk.js?v=9.88.0";
import { merdivenHtml, merdivenSozu, sonraHtml, okuduHtml } from "./akis-takip.js?v=9.88.0";
import { guvenSozu, nedenSozu, yuvalar, kazancSozu } from "./akis-ilgi.js?v=9.88.0";

const YOL = {
  kalp: "M12 20S3.5 14.8 3.5 8.8A4.6 4.6 0 0 1 12 6.3a4.6 4.6 0 0 1 8.5 2.5C20.5 14.8 12 20 12 20z",
  sakla: "M6 3h12v18l-6-4.5L6 21z",
  gonder: "M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v8h14v-8",
  azalt: "M17 14V2M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z",
  ara: "M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0zM16 16l5 5"
};
const simge = (ad) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${YOL[ad]}"/></svg>`;
const sade = (s) => String(s || "").replace(/^[^\p{L}\d]+/u, "");
const duz = (s) => String(s || "").replace(/\s+/g, " ").trim();
export const YAN_IPUCU = "arslanlife_akis_yan";
// boy: [genişlik, yükseklik]. Dik olmayan fotoğraf kırpılmadan, kendi oranında durur (.kucukfoto).
export function fotoOrani(kart, boy) {
  const [g, y] = boy || [];
  if (!kart || !(g > 1 && y > 1)) return;
  kart.classList.toggle("kucukfoto", g / y > 0.7);
  kart.style.setProperty("--oran", (g / y).toFixed(3));
}

// Haberin yazıldığı an: okunan şeyin ne kadar güncel olduğu kartta görünür.
export function yazimSozu(ts, simdi = Date.now()) {
  if (!ts) return "";
  const d = new Date(ts), gun = (t) => new Date(t).toDateString(), saat = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  if (gun(ts) === gun(simdi)) return `bugün ${saat}`;
  if (gun(ts) === gun(simdi - 86400000)) return `dün ${saat}`;
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
}
const tarihliMi = (c) => c.isNews && !c.sonra && !c.tags?.includes("hayal");

// Yan sayfalar: devamı her kartta (metin varsa), geçmişi haberlerde, kaynaklar olayı birden çok yer yazdıysa.
export function yanSayfalar(c, aiVar) {
  const l = ["ozet"];
  if (c.sonra) return ["ozet", "sonra"];
  if ((c.liste || []).length > 1 && !listeyiKapsar(c)) l.push("liste");
  if (yapimVar(c)) l.push("yapim");
  if (yerVar(c)) l.push("yer");
  if ((c.deepLen || duz(c.deep).length) > duz(c.summary).length + 60 || c.why || (c.kim || []).length) l.push("devam");
  if ((c.timeline || []).length || (c.isNews && (aiVar || gecmisOku(c.id)))) l.push("gecmis");
  if ((c.parcalar || []).length > 1) l.push("kaynak");
  return l;
}

export function gecmisHtml(c, durum = "") {
  const hazir = gecmisOku(c.id), zaman = (c.timeline || []).map(zamanSatiri).filter(Boolean);
  if (zaman.length) return zaman.map(m => `<div class="ai-parca"><p>${e(m)}</p></div>`).join("");
  if (hazir?.length) return `${hazir.map(x => `<div class="ai-parca"><b>${e(x.z)}</b><p>${e(x.m)}</p></div>`).join("")}<em>JARVIS'in genel bilgisinden, haberin kendisinden değil.</em>`;
  if (durum === "yok") return "<p>Bu haberin güvenle anlatabileceğim bir geçmişi yok.</p>";
  if (durum === "hata") return `<p>Şu an cevap alamadım.</p><button class="ai-dugme" onclick="event.stopPropagation();akisGecmis('${c.id}')">Yeniden dene</button>`;
  return "<p>JARVIS geçmişini topluyor.</p>";
}

// Film, oyun ya da seyahat haberi "İlginç" gibi genel bir adla değil, kendi sekmesinin adıyla anılır.
const sekmeAdi = (c) => konuSekmeleri().find(k => k.uyar(c))?.label.replace(/^\P{L}+/u, "") || "";
function sayfaHtml(ad, i, l, c, { sozluk, ipucu, durum, aiVar, yeniler }) {
  const cizgi = l.length > 1 ? `<div class="ai-cizgi" aria-hidden="true">${l.map((_, k) => `<i${k === i ? ' class="dolu"' : ""}></i>`).join("")}</div>` : "";
  const p = c._sharedMeta, y = yuvalar.get(c.id);
  const ust = c.sonra ? "Haftada bir" : c.merdiven ? merdivenSozu(c) : c.hatirla ? `${c.gunOnce} gün önce sevmiştin` : y?.y === "bes" ? `Günün ${y.sira}. haberi` : c.dizi ? `${e(c.dizi.ad)}, ${c.dizi.n}. gün` : c.haberAd ? "Haberin arkasındaki bilgi" : `${c.kisaVideo?.uzun && c.paylas ? "Paylaştığın video" : c.kisaVideo?.uzun && c.surpriz ? `Sürpriz${c.konu ? `, ${e(c.konu)}` : ""}` : c.kisaVideo?.uzun && c.konu ? e(c.konu) : sekmeAdi(c) || turAdi(c.category)}${c.seviye && c.seviye !== "başlangıç" ? `, ${c.seviye} seviye` : ""}`;
  if (ad === "ozet") return `<section class="ai-sayfa"><div class="ai-yazi">
    ${p ? `<div class="ak-not"><i>${e(p.fromName[0])}</i><span>${e(p.fromName)}${p.note ? `: “${e(p.note)}”` : " sana bunu gönderdi"}</span><button data-akis-no-dbl="1" onclick="event.stopPropagation();dismissSharedAkisCard('${p.shareId}')" aria-label="Okudum">✓</button></div>` : ""}
    ${cizgi}${okuduHtml(c)}<div><small>${yeniler?.has(c.id) ? `<b class="ai-yeni-et">Yeni</b> ` : ""}${ust} · ${e(guvenSozu(c))}${tarihliMi(c) && c.publishedAt ? ` · <span class="ai-an-yazi">${yazimSozu(c.publishedAt).replace(/^bugün /, "")}</span>` : ""}</small>${tarihliMi(c) && c.eskiOlay ? `<p class="ai-eski">🕰️ Olay eski: ${e(c.eskiOlay)}</p>` : ""}<h3>${e(c.title)}</h3>${c.isNews && String(c.id).startsWith("news-") && !c.ai && !c.enYok ? `<p class="ai-bag">Özetlenmedi: kaynağın kendi metni.</p>` : ""}${c.enYok ? `<p class="ai-bag">${aiVar ? "İngilizcesi hazırlanıyor." : "İngilizceye çevirmek için Ayarlar'a Gemini anahtarı ekle."}</p>` : ""}<p class="ai-ozet"${c.dil === "en" ? ' lang="en"' : ""}>${sozluk(l.includes("devam") && !c.kisaVideo?.uzun ? tamCumle(c.summary, 200) : c.summary || "", c.glossary)}</p>${c.devami || c.haberAd ? `<p class="ai-bag">${c.devami ? "Okuduğunun yenisi" : "Şu haberden"}: ${e(c.devami || c.haberAd)}</p>` : ""}${kararHtml(c)}${c.dil === "en" || c.izle ? "" : boyHtml(c) || merdivenHtml(c) || rakamHtml(c)}</div>${l.includes("devam") || c.sonra ? "" : `<button class="ai-dugme" onclick="event.stopPropagation();openAkisDetail('${c.id}')">Sor, takip et, düzelt</button>`}
    ${l.includes("yapim") ? yapimDugme(c) : ""}${l.includes("yer") ? yerDugme(c) : ""}${(ipucu || l.includes("liste")) && l.length > 1 && !((l.includes("yapim") || l.includes("yer")) && !l.includes("liste")) ? `<p class="ai-ipucu${l.includes("liste") ? " kal" : ""}">${l.includes("liste") ? `Sağa dokun, ${c.anlatti ? "neler anlattığı" : c.kisaVideo?.uzun ? "dakikalarıyla odak noktaları" : "tam liste"} orada.` : "Sağa dokun, haberin devamı orada."}</p>` : ""}</div></section>`;
  const bas = { liste: c.anlatti ? "Neler anlattı?" : c.kisaVideo?.uzun && !c.sirali ? "Videonun odak noktaları" : c.sirali ? "Sırasıyla" : "Listede ne var?", yapim: yapimVar(c) ? yapimBaslik(c) : "", yer: "Gezilecek yerler", devam: "Devamı", gecmis: "Nasıl başladı?", sonra: "Sonra ne oldu?", kaynak: "Kim ne yazdı?" }[ad];
  const ic = ad === "liste" ? `<${c.sirali ? "ol" : "ul"} class="ai-liste">${c.liste.map(x => `<li${c.sirali && x.sira ? ` value="${x.sira}" data-sira="${x.sira}"` : ""}><b>${e(x.ad)}</b>${x.not ? `<span>${e(x.not)}</span>` : ""}${anDugme(c, x)}</li>`).join("")}</${c.sirali ? "ol" : "ul"}>` : ad === "yapim" ? `<div data-ai-yapim="${c.id}">${yapimHtml(c)}</div>` : ad === "yer" ? `<div data-ai-yer="${c.id}">${yerHtml(c)}</div>` : ad === "sonra" ? sonraHtml(c) : ad === "devam" ? `${c.dil !== "en" && boyHtml(c) ? merdivenHtml(c) + rakamHtml(c) : ""}${metinHtml(c, sozluk)}${(c.kim || []).length ? `<div class="ai-parca"><b>Kim kimdir?</b>${c.kim.map(k => `<p><strong>${e(k.ad)}:</strong> ${e(k.kim)}</p>`).join("")}</div>` : ""}${c.why ? `<div class="ai-parca"><b>Neden önemli?</b><p>${e(c.why)}</p></div>` : ""}<p class="ai-neden">${e(nedenSozu(c))}</p><button class="ai-dugme" onclick="event.stopPropagation();openAkisDetail('${c.id}')">Sor, takip et, düzelt</button>`
    : ad === "gecmis" ? `<div data-ai-gecmis="${c.id}">${gecmisHtml(c, durum)}</div>`
    : `${c.parcalar.map(x => `<div class="ai-parca"><b>${x.url ? `<a href="${e(x.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${e(x.source)}</a>` : e(x.source)}</b><p>${e(x.title)}</p></div>`).join("")}${c.fark ? `<div class="ai-parca"><b>Ayrıştıkları yer</b><p>${e(c.fark)}</p></div>` : ""}`;
  return `<section class="ai-sayfa" data-ai-ad="${ad}"><div class="ai-yazi">${cizgi}<small>${bas}</small><h4>${e(c.title)}</h4><div class="ai-kay">${ic}</div></div></section>`;
}

const isler = (c, o) => `<div class="ai-isler">
      <button data-akis-liked-badge="${c.id}" class="${o.begenilen.has(c.id) ? "acik" : ""}" onclick="toggleAkisLikeCard('${c.id}')" aria-label="Beğen">${simge("kalp")}</button>
      <button data-akis-save="${c.id}" class="${o.saklanan.has(c.id) ? "acik" : ""}" onclick="toggleAkisSaveCard('${c.id}')" aria-label="Sakla">${simge("sakla")}</button>
      <button onclick="openAkisShareSheet('${c.id}')" aria-label="Gönder">${simge("gonder")}</button>
      <button onclick="dislikeAkisCard('${c.id}')" aria-label="Böylesini azalt">${simge("azalt")}</button>
    </div>`;
// Yeniden bulunan fotoğraflar: kart boşalıp yeniden dolunca bozuk adrese dönülmesin.
const onarilan = new Map();
export const gorselOnar = (id, url) => onarilan.set(id, url);
// Video kartı: oynatıcı yalnız ekrandayken kurulur (akis.js videoOynat). Üstteki saydam katman kaydırmayı bizde tutar, dokununca sesi açar.
function videoIci(c, o) {
  return `<img class="akis-bg-img" src="${e(c.image)}" alt="" referrerpolicy="no-referrer" loading="lazy" /><div class="ai-oynat"></div><div class="ai-perde"></div>
    <button class="ai-dokun" onclick="akisVideoDokun('${c.id}')" aria-label="Sesi aç ya da durdur"></button>
    <div class="ai-yazi"><small>${turAdi(c.category)}, ${e(c.kanal)}</small><h3>${e(c.title)}</h3><p class="ai-bag"><span data-video-soz>Ses için dokun</span> <a href="${e(c.url)}" target="_blank" rel="noopener">YouTube'da aç</a></p></div>${cubukHtml()}
    ${isler(c, o)}`;
}
// Yan sayfalar geniş bir katman tutar; yalnız ekrandaki kartta bulunur, komşu kartlarda ilk sayfa yeter.
const yanHtml = (c, o, ilk) => { const l = yanSayfalar(c, o.aiVar); return l.map((ad, i) => (ilk === !i ? sayfaHtml(ad, i, l, c, { ...o, durum: o.gecmisDurum[c.id] }) : "")).join(""); };
// Haberin ya da konunun kısa videosu: oynat düğmesine basınca kartın tamamında oynar; sayfalar değişse de sürer, yazı üstünde kalır (akis.js akisIzle).
const izleHtml = (c) => (/^[\w-]{11}$/.test(c.kisaVideo?.video || "") && !videoBozuk(c.kisaVideo.video) ? `<div class="ai-mini"><div class="ai-oynat"></div></div>
    <button class="ai-izlet" onclick="akisIzle('${c.id}')" aria-label="${c.kisaVideo.uzun ? "Videosunu" : "Kısa videosunu"} izle: ${e(c.kisaVideo.baslik)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15L20 12z"/></svg></button>
    <div class="ai-mini-is"><button onclick="akisIzleSes(this)">Sesi aç</button><button onclick="akisIzleKapat()">Kapat</button><a href="https://youtu.be/${c.kisaVideo.video}" target="_blank" rel="noopener">${e(c.kisaVideo.kanal)}</a></div>${cubukHtml()}` : "");
function kartIci(c, idx, o, tam) {
  if (c.video) return videoIci(c, o);
  c = dildeGoster(c);
  if (c.sirali && !c.liste?.some(x => x.sira)) c = { ...c, sirali: false }; // gerçek sırası yazmayan eski liste numarasız çizilir
  const g = e(onarilan.get(c.id) || c.image || "");
  return `${g ? `<img class="akis-bg-img${o.gece ? " akis-night-img" : ""}" src="${g}" alt="" referrerpolicy="no-referrer" onload="akisFoto(this)" onerror="this.style.display='none';this.closest('.ai-kart').classList.add('fotosuz');repairAkisCardImage('${c.id}')" /><div class="ai-renk"><img src="${g}" alt="" referrerpolicy="no-referrer" onerror="this.style.display='none'" /></div>` : ""}
    <div class="ai-perde"></div>${o.yarim && !idx ? yarimSatir() : ""}
    <div class="ai-yan" onscroll="akisYan(this)">${yanHtml(c, o, true)}${tam ? yanHtml(c, o, false) : ""}</div>${izleHtml(c)}
    ${isler(c, o)}`;
}
// Akışta 170'ten çok kart var; hepsi birden çizilince iPhone'un belleği taşıyor ve sayfa çöküyordu.
// Her kartın boş kabuğu durur (kaydırma yeri değişmez), içi yalnız ekrandaki kart ile bir öncesi ve bir sonrası için çizilir.
const YAKIN = 1;
let son = { cards: [], ortak: {} };
function ayar(a) {
  let ipucu = false;
  try { ipucu = !localStorage.getItem(YAN_IPUCU); } catch {}
  return { ...son.ortak, saklanan: new Set(a.saved.map(x => x.id)), begenilen: new Set(a.likedIds), ipucu };
}
const icerik = (c, i, o, tam) => kartIci(c, i, { ...o, ipucu: o.ipucu && i < 3 }, tam);
function kabuk(c, i, o, uzak) {
  let bas = c.video ? `class="ai-kart ai-video" data-video="${e(c.video)}"` : `class="ai-kart" onclick="handleAkisCardTap('${c.id}', event)" style="background:${(o.meta[c.category] || o.meta.ilginc).grad}"`;
  const [g, y] = c.gh || [];
  if (!c.video && g / y > 0.7) bas = bas.replace('ai-kart"', 'ai-kart kucukfoto"').replace('style="', `style="--oran:${(g / y).toFixed(3)};`);
  if (!c.video && !c.image) bas = bas.replace('ai-kart"', 'ai-kart fotosuz"');
  return `<article ${bas} data-akis-card-id="${c.id}" data-akis-index="${i}">${uzak <= YAKIN ? icerik(c, i, o, !uzak) : ""}</article>`;
}
// Ekrandaki kart değişince çağrılır: yakındakiler dolar, uzaklaşanlar boşalır.
export function pencereCiz(merkez, a) {
  let o = null;
  const sifirla = (el) => { el.classList.remove("derin", "goz", "oynuyor", "sesli", "durdu"); delete el.dataset.sayfa; };
  document.querySelectorAll("#akisReelsFeed > .ai-kart").forEach((el, i) => {
    const c = son.cards[i], uzak = Math.abs(i - merkez), dolu = Boolean(el.firstElementChild);
    if (!c) return;
    if (uzak > YAKIN) { if (dolu) { el.replaceChildren(); sifirla(el); } return; }
    if (!dolu) { fotoOrani(el, c.gh); el.innerHTML = icerik(c, i, o ||= ayar(a), !uzak); return; }
    const yan = el.querySelector(".ai-yan");
    if (!yan) return;
    if (!uzak && yan.children.length === 1) yan.insertAdjacentHTML("beforeend", yanHtml(dildeGoster(c), o ||= ayar(a), false));
    else if (uzak && yan.children.length > 1) { while (yan.children.length > 1) yan.lastElementChild.remove(); sifirla(el); }
  });
  // Sıradaki fotoğraf çizilmeden yalnız indirilir, hızlı geçişte hazır olsun.
  const s = son.cards[merkez + YAKIN + 1], u = s && (onarilan.get(s.id) || s.image);
  if (u) { const r = new Image(); r.referrerPolicy = "no-referrer"; r.src = u; }
}

export function ilkCiz({ a, cards, gece, meta, cats, activeFilter, activeCustomTopic, last6hOnly, bekle, aiGenBusy, aiVar, sozluk, gecmisDurum, sure, merkez = 0, geceBekleyen = 0, konuEski = 0, pay = null, haberKalan = 0, sayac = "", feedNotu = "", ceviriBekleyen = 0, yeniler = new Set(), yeniSayi = 0, guncel = "" }) {
  const yarim = activeFilter === "ozel" && !activeCustomTopic;
  son = { cards, ortak: { gece, meta, aiVar, sozluk, gecmisDurum, yarim, yeniler } };
  const o = ayar(a), kazanc = kazancSozu();
  const konu = !activeCustomTopic && konuSekmesi(activeFilter), diger = !["ozel", "haberler"].includes(activeFilter) && !konu ? activeFilter : "bilgi", ad = (id) => sade(cats.find(f => f.id === id)?.label);
  const bitti = !activeCustomTopic && !last6hOnly && ["ozel", "bilgi"].includes(activeFilter); // boşsa hepsi görülmüştür: görülen kart geri gelmez
  const secili = (id) => !activeCustomTopic && activeFilter === id;
  return `<header class="ai-ust">${sure ? `<div class="ai-sure" aria-hidden="true"><i id="akSure"></i></div>` : ""}${cards.length ? `<div class="ai-sayac">${guncel ? `<span class="ai-guncel">${e(guncel)}</span>` : ""}<button class="ai-yeni" id="akisYeni" onclick="akisYeniyeGit()"${yeniSayi ? "" : " hidden"}>↓ ${yeniSayi} yeni</button><span id="akisIndexPill" aria-label="Kaçıncı kart, toplam kart">${sayac}</span></div>` : ""}<button class="ai-ara" onclick="akisSuz()" aria-label="Tür, konu ve saklananlar">${simge("ara")}</button></header>
    <div class="ai-ust ai-alt-sekme"><nav>
      ${activeCustomTopic ? sekme(true, "clearAkisTopic()", `${activeCustomTopic} ✕`) : ""}
      ${sekme(secili("ozel"), "setAkisFilter('ozel')", "Sana özel")}
      ${sekme(secili("haberler"), "setAkisFilter('haberler')", last6hOnly && secili("haberler") ? "Son 6 saat" : "Haber", "haberler")}
      ${konuSekmeleri().map(k => sekme(secili(k.id), `setAkisFilter('${k.id}')`, sade(k.label), k.id)).join("")}
      ${activeCustomTopic ? "" : sekme(secili(diger), `setAkisFilter('${diger}')`, ad(diger), diger === "bilgi" ? "bilgi" : "")}
    </nav></div>
    <div id="akisReelsFeed" class="ak-kaydir">${cards.map((c, i) => kabuk(c, i, o, Math.abs(i - merkez))).join("")}
      <article class="ai-son">${yarim && !cards.length ? yarimSatir() : ""}${sure ? `<h3>${sure.dk} dakika doldu.</h3><p>${cards.length} kart gördün. ${kazanc}</p><button onclick="akisSure(${sure.dk})">${sure.dk} dakika daha</button><button onclick="akisSure(0)">Süresiz devam et</button>`
    : pay?.doldu ? `<h3>Bugünün ${pay.sinir} kartı bitti.</h3><p>${pay.ogrendi || kazanc}</p><p>Yeni ve önemli bir haber gelirse yine buraya düşer.</p><button onclick="akisElliDevam()">${Math.min(50, pay.kalan)} kart daha</button><button onclick="akisPano()">Neyi sevdiğimi düzelt</button>`
    : `<h3>${konu ? (cards.length || konuEski ? `Yeni ${sade(konu.label).toLocaleLowerCase("tr-TR")} haberi kalmadı.` : bekle ? "Haberler geliyor." : `Şu an ${sade(konu.label).toLocaleLowerCase("tr-TR")} haberi yok.`) : cards.length ? "Hepsini gördün." : bekle ? "Haberler geliyor." : bitti ? "Bugünlük hepsini gördün." : last6hOnly ? "Son 6 saatte yeni haber yok." : "Burada kart yok."}</h3><p>${konu ? "Yeni haberler gün içinde kendiliğinden gelir." : bekle && !cards.length ? "Birazdan burada olur." : cards.length || bitti ? kazanc || "İstersen ilgi alanlarına göre yeni kart hazırlarım." : "Başka bir tür seçebilir ya da yeni kart isteyebilirsin."}</p>
        ${feedNotu ? `<p>${e(feedNotu)}</p>` : ""}${ceviriBekleyen && !konu ? `<p>${ceviriBekleyen} İngilizce haber çeviri bekliyor.</p><button onclick="akisDil()">İngilizce oku</button>` : ""}
        ${geceBekleyen ? `<button onclick="akisGeceAc()">Sabaha kalan ${geceBekleyen} ağır haberi göster</button>` : ""}${konu && konuEski ? `<button onclick="akisKonuEski()">Daha önce gördüğün ${konuEski} haberi göster</button>` : ""}${haberKalan ? `<button onclick="akisHaberDevam()">${Math.min(50, haberKalan)} haber daha</button>` : ""}${last6hOnly ? `<button onclick="toggleAkisLast6h()">Bütün haberleri göster</button>` : ""}${konu ? "" : `<button onclick="generateMoreAkisCards()"${aiGenBusy ? " disabled" : ""}>${aiGenBusy ? "Hazırlanıyor" : "5 yeni kart hazırla"}</button>`}<button onclick="loadAkisFeed(true)">Haberleri yenile</button>`}</article>
    </div>`;
}
