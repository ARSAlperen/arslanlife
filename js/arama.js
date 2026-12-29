// Uygulama içi arama: harf farkına bakmaz, bulunan kayda götürür, ekranları da bulur.
import { rehberOku } from "./gezi-rehber.js?v=9.48.10";
import { ozelKapali } from "./security.js?v=9.48.10";
import { tekil } from "./tekrar.js?v=9.48.10";
import { state, escapeHtml, NAV_MODULES, formatShortDate } from "./state.js?v=9.48.10";
import { sadeYazi } from "./ui.js?v=9.48.10";
import { isPs5EnabledForProfile, hepsi as psOyunlari } from "./ps-veri.js?v=9.48.10";

let sonuclar = [];
let git = null; // app.js verir: { ekran, kayda, sor }
export function aramaKur(islevler) { git = islevler; }

const canli = (l) => (l || []).filter(x => x && !x.deleted);
const DURUM = { izledim: "İzlendi", izleyecegim: "İzlenecek", izliyorum: "İzleniyor", biraktim: "Yarım bırakıldı" };

// Ekran içindeki sekmeler: [arama sözleri, simge, ad, açılacak yer]
const SEKMELER = [
  ["fatura abonelik kira aidat", "💡", "Faturalar", ["ev", "fatura"]],
  ["ekstre yukle harcama havasi sizinti hedef", "🌤️", "Harcama havası", ["panel", "cuzdan"]],
  ["harcama ekstre para banka", "💳", "Harcamalar", ["ev", "harcama"]],
  ["araç araba muayene sigorta kasko", "🚗", "Araç", ["ev", "arac"]],
  ["fiyat radarı indirim vitrin iade kargo garanti eşya", "🛍️", "Satın alma", ["satinalma"]],
  ["usta bob tamir arıza", "🛠️", "Usta Bob", ["ev", "ustabob"]],
  ["bitki çiçek sulama", "🪴", "Bitkiler", ["akilliev", "bitkiler"]],
  ["ilaç dolabı", "💊", "İlaç dolabı", ["araclar", "ilac"]],
  ["bilgi kartları iban adres plaka", "⚡", "Bilgi kartları", ["araclar", "bilgi"]],
  ["park yeri arabam nerede", "🅿️", "Park yeri", ["araclar", "park"]],
  ["tarayıcı fotoğraf tara", "✨", "Tarayıcı", ["araclar", "tarayici"]],
  ["çark hesap kim öder karar", "🎲", "Çark", ["araclar", "cark"]],
  ["özel gün doğum günü yıldönümü hediye", "🎂", "Özel günler", ["takvim", "ozel"]],
  ["dünyam gezdiğim ülkeler harita rota", "🌍", "Dünyam", ["seyahat", "dunyam"]],
  ["vizyon sinema", "🎬", "Vizyondakiler", ["film", "vizyon"]],
  ["kişisel not görev", "🔒", "Kişisel notlar", ["liste", "kisisel"]],
  ["ayarlar kilit pin bildirim yedek", "⚙️", "Ayarlar", ["ayarlar"]],
  ["silinen çöp kutusu geri getir", "🗑️", "Silinenler", ["ayarlar", "guvenlik"]],
  ["zaman çizgisi geçmiş", "🕰️", "Zaman çizgisi", ["zaman"]]
];

// Her satır: [simge, başlık, alt yazı, aranacak ek metin, yer]. Yer: [ekran, sekme, kayıt, önceden yapılacak iş]
function* kayitlar() {
  const s = state.shared;
  for (const f of state.films || []) yield ["🎬", f.title, `${DURUM[f.status] || "Listede"}${f.status === "izledim" && f.myRate ? ` • ${f.myRate}⭐` : ""}`, `${f.originalTitle || ""} ${f.director?.name || ""}`, ["film", "listem", `film-${f.id}`, { film: f.title }]];
  for (const b of canli(s.books)) yield ["📚", b.title, b.author || "Kitap", b.author, ["kitap", "kutuphane", "", { kitap: b.id }]];
  for (const p of canli(state.places)) yield ["🍽️", p.name, `${p.status === "wishlist" ? "Gidilecek" : "Gidildi"}${p.city ? ` • ${p.city}` : ""}`, `${p.note || ""} ${p.city || ""} ${p.country || ""} ${p.cat || ""}`, ["mekan", "rehber", `mekan-${p.id}`]];
  for (const [d, l] of Object.entries(s.alisveris || {})) for (const x of canli(l)) yield ["🛒", x.text, `Alışveriş • ${formatShortDate(d)}${x.done ? " • alındı" : ""}`, x.aisle, ["liste", "alisveris", `liste-${x.id}`]];
  for (const [d, l] of Object.entries(s.gorev || {})) for (const x of canli(l)) yield ["✅", x.text, `Görev • ${formatShortDate(d)}${x.done ? " • bitti" : ""}`, x.assignee, ["liste", "gorev", `liste-${x.id}`, { tarih: d }]];
  for (const x of canli(s.backlog)) yield ["📌", x.text, "Bir ara yapılacak", "", ["liste", "backlog", `liste-${x.id}`]];
  if (!ozelKapali()) for (const n of canli(state.personalNotes)) yield ["📝", n.text, `Kişisel not • ${n.tag || "Kişisel"}`, n.tag, ["liste", "kisisel", `not-${n.id}`, { kisisel: "notlar" }]];
  if (!ozelKapali()) for (const t of canli(state.personalTasks)) yield ["🔒", t.text, `Kişisel görev${t.done ? " • bitti" : ""}`, t.tag, ["liste", "kisisel", `kgorev-${t.id}`, { kisisel: "gorevler" }]];
  for (const b of canli(s.bills)) yield ["💡", b.name, `${b.amount || 0} ₺ • Ayın ${b.dueDay}. günü`, b.kind, ["ev", "fatura", `fatura-${b.id}`]];
  for (const v of canli(s.vehicle)) yield ["🚗", v.type, `${formatShortDate(v.dueDate)}${v.note ? ` • ${v.note}` : ""}`, v.note, ["ev", "arac", `arac-${v.id}`]];
  for (const p of canli(s.priceWatch)) yield ["🛍️", p.name, ({ istek: "Aranıyor", yolda: "Yolda", iade: "İade süresinde", evde: `Evde${p.oda ? `, ${p.oda}` : ""}`, verildi: "Evden çıktı" })[p.asama] || "Vitrinde", [p.marka, p.model, p.seri, p.oda, p.varyant, p.anlatim].filter(Boolean).join(" "), ["satinalma", "", `satin-${p.id}`]];
  if (!ozelKapali()) for (const e of canli(s.expenses)) yield ["💳", e.merchant, `${e.amount} ₺ • ${formatShortDate(e.date)} • ${e.category}`, e.category, ["ev", "harcama", `harcama-${e.id}`, { ay: String(e.date || "").slice(0, 7) }]];
  for (const e of tekil(canli(s.events))) yield ["🎟️", e.title, `${formatShortDate(e.date)}${e.venue ? ` • ${e.venue}` : ""}`, `${e.venue || ""} ${e.note || ""}`, ["takvim", "ajanda", `etkinlik-${e.id}`]];
  for (const o of canli(s.specialDays)) yield ["🎂", o.name, o.kind || "Özel gün", o.kind, ["takvim", "ozel", `ozel-${o.id}`]];
  for (const t of canli(s.trips)) {
    yield ["✈️", t.title, `${formatShortDate(t.startDate)} – ${formatShortDate(t.endDate)}`, t.destination, ["seyahat", "plan", "", { gezi: t.id }]];
    for (const b of t.bookings || []) yield [b.kind === "Otel" ? "🏨" : "🛫", b.title, [b.dateInfo, t.title].filter(Boolean).join(" • "), `${b.code || ""} ${b.note || ""}`, ["seyahat", b.kind === "Otel" ? "otel" : "ucus", `rez-${b.id}`, { gezi: t.id }]];
    for (const i of t.itinerary || []) yield ["🗺️", i.text, `${t.title} • ${i.day}. gün`, "", ["seyahat", "rota", `rota-${i.id}`, { gezi: t.id }]];
    for (const y of rehberOku(t.id)?.yer || []) yield [{ gor: "🏛️", ye: "🍽️", ic: "🍷" }[y.tur], y.ad, `${t.title} rehberi`, `${y.orj} ${y.tabak || ""}`, ["seyahat", "plan", "", { gezi: t.id, yer: y.id }]];
    for (const p of t.packing || []) yield ["🧳", p.text, `${t.title} valizi • ${p.who || "İkimiz"}`, "", ["seyahat", "valiz", `valiz-${p.id}`, { gezi: t.id }]];
  }
  for (const x of canli(s.dunyam)) if (x.ad) yield ["🌍", x.ad, x.durum === "hayal" ? "Hayaliniz" : "Gezdiğiniz şehir", "", ["seyahat", "dunyam"]];
  for (const m of canli(s.medicines)) yield ["💊", m.name, m.expiryDate ? `Son kullanma ${formatShortDate(m.expiryDate)}` : "İlaç dolabı", `${(m.symptoms || []).join(" ")} ${m.activeIngredient || ""}`, ["araclar", "ilac", `ilac-${m.id}`]];
  for (const p of canli(s.plants)) yield ["🪴", p.name, p.location || "Bitki", p.species, ["akilliev", "bitkiler", `bitki-${p.id}`]];
  for (const c of canli(s.quickCards)) yield ["⚡", c.label, c.cat || "Bilgi kartı", "", ["araclar", "bilgi", `kart-${c.id}`]];
  if (isPs5EnabledForProfile()) for (const g of psOyunlari()) if (g.sahip || g.takip || g.bekle || g.durum) yield ["🎮", g.ad, g.sahip ? "Oyun rafında" : g.bekle ? "Beklediğin oyun" : "Fiyatı izleniyor", "", ["ps5", `oyun:${g.kod}`]];
}

// Başlığı tam tutan önce, sonra sözle başlayan, sonra içinde geçen, en son ek bilgide geçen.
function puan(kelimeler, sorgu, baslik, ek) {
  const b = sadeYazi(baslik);
  if (!b) return 0;
  if (b === sorgu) return 5;
  if (b.startsWith(sorgu)) return 4;
  if (kelimeler.every(k => (" " + b).includes(" " + k))) return 3;
  if (kelimeler.every(k => b.includes(k))) return 2;
  const hepsi = `${b} ${sadeYazi(ek)}`;
  return kelimeler.every(k => hepsi.includes(k)) ? 1 : 0;
}

export function aramaSonuc(ham) {
  const sorgu = sadeYazi(ham);
  if (sorgu.length < 2) return [];
  const kelimeler = sorgu.split(" "), out = [];
  const ekranlar = [...NAV_MODULES.filter(m => m.id !== "ps5" || isPs5EnabledForProfile()).map(m => [m.label, m.icon, m.label, [m.id]]), ...SEKMELER];
  for (const [sozler, ikon, ad, yer] of ekranlar) {
    const l = sadeYazi(`${ad} ${sozler}`).split(" ");
    // Adı tutan ekran en üstte, yalnız konusu tutan ekran aynı adlı kaydın altında.
    if (kelimeler.every(k => l.some(x => x.startsWith(k)))) out.push({ p: sadeYazi(ad).startsWith(sorgu) ? 6 : 2.5, ikon, baslik: ad, alt: "Ekranı aç", yer });
  }
  for (const [ikon, baslik, alt, ek, yer] of kayitlar()) {
    const p = puan(kelimeler, sorgu, baslik, ek);
    if (p) out.push({ p, ikon, baslik, alt, yer });
  }
  return out.sort((a, b) => b.p - a.p);
}

const satir = (tik, ikon, baslik, alt) => `
  <div class="list-item" style="cursor:pointer;" role="button" onclick="${tik}">
    <div style="min-width:0;flex:1;">
      <div style="font-weight:600;font-size:14px;">${ikon} ${escapeHtml(baslik)}</div>
      <div class="muted" style="font-size:12px;">${escapeHtml(alt)}</div>
    </div>
    <span class="muted">→</span>
  </div>`;

export function runGlobalSearch(ham) {
  const box = document.getElementById("globalSearchResults");
  if (!box) return;
  const soz = String(ham || "").trim();
  if (sadeYazi(soz).length < 2) { sonuclar = []; box.innerHTML = `<div class="muted">En az 2 harf yaz. Kayıtlarını ve ekranları bulur, bir iş yazarsan JARVIS yapar.</div>`; return; }
  const hepsi = aramaSonuc(soz);
  sonuclar = hepsi.slice(0, 30);
  const sor = satir("aramadanSor()", "🤖", `JARVIS'e sor: ${soz}`, "Soru da olur, iş de: \"listeye süt ekle\"");
  // Uzun yazılan şey büyük olasılıkla bir istektir, JARVIS satırı üste çıkar.
  const basta = !sonuclar.length || soz.split(/\s+/).length >= 4;
  box.innerHTML = (basta ? sor : "")
    + (sonuclar.length ? "" : `<div class="muted" style="padding:10px 0;">Kayıtlarında bulunamadı.</div>`)
    + sonuclar.map((h, i) => satir(`jumpFromSearch(${i})`, h.ikon, h.baslik, h.alt)).join("")
    + (hepsi.length > sonuclar.length ? `<div class="muted" style="padding:8px 0;">${hepsi.length - sonuclar.length} sonuç daha var, birkaç harf daha yaz.</div>` : "")
    + (basta ? "" : sor);
}

export function openGlobalSearch() {
  const m = document.getElementById("searchModal");
  if (!m) return;
  m.classList.remove("hidden");
  const inp = document.getElementById("globalSearchInput");
  if (inp) { inp.value = ""; runGlobalSearch(""); setTimeout(() => inp.focus(), 40); }
}
export function closeGlobalSearch() { document.getElementById("searchModal")?.classList.add("hidden"); }

export function jumpFromSearch(i) {
  const h = sonuclar[i];
  if (!h) return;
  closeGlobalSearch();
  git?.kayda(h.yer);
}
export function aramadanSor() {
  const soz = (document.getElementById("globalSearchInput")?.value || "").trim();
  if (!soz) return;
  closeGlobalSearch();
  git?.sor(soz);
}
