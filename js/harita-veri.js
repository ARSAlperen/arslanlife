// Etkileşimli oyun haritasının verisi: harita paketleri, nokta dosyası, ilçeler, işaretler, sıralı toplama. Ekran çizmez.
// Noktalar ve harita karoları kaynağın kendi adresinden okunur, depoya kopyalanmaz (ikisi de CC BY 4.0). Adres bir sürüme sabitlidir ki nokta kimlikleri kaymasın.
// İşaretler state.ps5.kupa.harita[paket] = [kimlik] içindedir; adı eksik listesindeki parçayla tutan nokta o listeyle ortak işaretlenir.
import { sirEkle } from "./harita-sir.js?v=9.92.2";
import { EK, ekSatirlar, buyukBankaKonumlari } from "./harita-ek.js?v=9.92.2";
import { BAG } from "./harita-bag.js?v=9.92.2";
import { kk, parcaTik } from "./ps-kupa-veri.js?v=9.92.2";
import { kaydet } from "./ps-veri.js?v=9.92.2";

export const PAKET = {
  gta6: {
    id: "gta6", ad: "GTA VI Haritası", ara: "GTA 6", oyun: /(grand theft auto|gta)\s*(vi|6)\b/i,
    nokta: "https://raw.githubusercontent.com/clientswebynite-blip/gta6-leonida-data/1b5ded10c916b838a4af801f31d084e0fe39de61/data/map/places.csv",
    karo: "https://raw.githubusercontent.com/rolux/gtadb.org/99d320ab94ebe1561e42f21d1544926443e19729/maps/tiles/6/day/",
    // Dünya metre cinsinden, ortası 0,0; z0'da bir karo pikseli 32 metre, karo 256 piksel.
    yari: 16384, enBuyukZ: 6, alan: [-9800, -13600, 9800, 11600],
    // Rehberdeki liste adı → haritadaki türler. Burada olmayan listenin haritada karşılığı yoktur (kartlar adından bulunur).
    listeler: [
      [/meditation/i, ["meditations"]], [/stunt jump/i, ["stunt-jumps"]], [/knife flight/i, ["knife-flights"]], [/base jump/i, ["base-jumps"]], [/golf course/i, ["mini-golf"]], [/pool/i, ["pool"]], [/basketball/i, ["basketball"]], [/video game|arcade/i, ["arcade"]], [/race challenge/i, ["race-challenges"]], [/drone race/i, ["drone-races"]], [/kenton/i, ["kenton-relics", "kenton-treasures"]], [/kitty litter/i, ["kitty-litter-labs"]], [/snapmatic animal/i, ["rare-animals"]], [/gang operation/i, ["illegal-operations", "criminal-compounds"]], [/bank job/i, ["banks", "big-banks"]], [/payday/i, ["payday-loans"]],
      [/\bscan\b/i, ["waink-scans"], "Taramalar (simge yapı, ilginç şeyler, heykel)"]
    ],
    // Drone karavanlarının yeri (rehberdeki mekân adına göre). Kaynak noktaları yarış adlarıdır, karavan orada durmaz;
    // bu koordinatlar oyun içi harita görüntüleri karolarla üst üste oturtularak ölçüldü (14 / 14, 29 Aralık 2026).
    karavan: {
      hamlet: [-2239, -3315], watsonbay: [-4049, -2908], capri: [-6477, 502], buckskinswamp: [-4211, 941], balsero: [-2865, 792], downtown: [37, 149], daltonisland: [1766, -875],
      vicebeach: [1355, 2261], waningsands: [-300, 3652], ambrosia: [-2684, 3270], portgellhorn: [-5620, 5058], draperisland: [-7413, 5080], moreausawmill: [-3525, 7566], millport: [-735, 6174]
    },
    karavanKilit: { ambrosia: "Bu karavan hikâyede ilerleyince açılıyor." },
    kaynak: "Harita: gtadb.org. Noktalar: GTA6Help ve GTAVIMap. İkisi de CC BY 4.0. Ek kayıtlar: LEONIDA // 616 (MIT)."
  }
};
export const paketOyun = (o) => Object.values(PAKET).find(p => p.oyun.test(`${o?.ad || ""} ${o?.en || ""}`)) || null;

export const SINIF = { topla: "Toplanacaklar", yap: "Yapılacaklar", igne: "İğnelerim" };
const GRUP = { "Collectibles": ["topla", "#ff3d9a"], "Collectible cards": ["topla", "#14b8a6"], "Stunts and races": ["yap", "#f59e0b"], "Activities": ["yap", "#8b5cf6"], "Crime": ["yap", "#ef4444"] };
// Ana gruplar dışından yalnızca seçili yararlı türler alınır (garaj, mod shop, landmark vb. alınmaz).
const ARAC = ["standout-vehicles", "contact-cars"];
const STICKUP_TUR = new Set(["convenience-stores", "liquor-stores", "fast-food"]);
const SILAH_DUKKAN = "gun-stores";
const TURAD = {
  "secret-missions": ["Gizli görevler", "🕵️"], "side-missions": ["Yan görevler", "🎭"], missables: ["Kaçabilecek işler", "⏳"], "standout-vehicles": ["Nadir araçlar", "🏎️"], "contact-cars": ["Sipariş araçları", "🔑"],
  "scoop-containers": ["SCOOP kutuları", "📦"], meteorites: ["Meteor parçaları", "☄️"], "yellow-loot-boxes": ["Sarı ganimet kutuları", "🟨"], "cocaine-flamingos": ["Kokain flamingoları", "🦩"], "ahol-street-art": ["Ahol sokak resimleri", "🎨"], "waink-scans": ["WAiNK taramaları", "📷"], doubloons: ["Altın sikkeler", "🪙"], reading: ["Dergi, kitap, çizgi roman", "📚"], "hidden-packages": ["Gizli paketler", "🎁"], "luxury-watches": ["Lüks saatler", "⌚\uFE0F"], "kenton-relics": ["Kenton eserleri", "🏺"], underwater: ["Su altı keşifleri", "🤿"], "style-magazines": ["Stil dergileri", "👗"], "kitty-litter-labs": ["Kedi kumu laboratuvarları", "🧪"], "tattoo-magazines": ["Dövme dergileri", "🖋️"], meditations: ["Meditasyon noktaları", "🧘"], "clothing-pickups": ["Özel kıyafet ve şapkalar", "🧢"], "book-swaps": ["Kitap takas rafları", "📖"], playlists: ["Özel çalma listeleri", "🎵"], "kenton-treasures": ["Kenton dalış yerleri", "⚓"], "messages-in-bottles": ["Şişedeki mesajlar", "🍾"], murals: ["1010 duvar resimleri", "🖼️"], "kirk-effigies": ["Kirk heykelleri", "🪵"],
  "under-the-bridge": ["Köprü altı uçuşu", "🌉"], "stunt-jumps": ["Atlayış rampaları", "🚗"], "drone-races": ["Drone yarışları", "🛸"], "knife-flights": ["Yan uçuşlar", "✈️"], races: ["Yarışlar", "🏁"], "base-jumps": ["BASE atlayışları", "🪂"], "race-challenges": ["Yarış meydan okumaları", "⏱️"],
  "random-events": ["Rastgele olaylar", "❗"], basketball: ["Basketbol potaları", "🏀"], "easter-eggs": ["Sürprizler ve gizemler", "🥚"], pool: ["Bilardo masaları", "🎱"], fishing: ["Balık tutma yerleri", "🎣"], arcade: ["Oyun makineleri", "🕹️"], "shooting-ranges": ["Atış poligonları", "🎯"], gyms: ["Spor salonları", "🏋️"], "car-meets": ["Araba buluşmaları", "🚘"], "mini-golf": ["Mini golf", "⛳"], "unique-weapons": ["Özel silahlar (bedava)", "🔫"], "unique-weapon-stores": ["Özel silah satan dükkanlar", "⚔️"], "gun-stores": ["Silah dükkanları", "🛡️"], golf: ["Golf sahaları", "🏌️"], "rare-animals": ["Nadir hayvanlar", "🐾"],
  safes: ["Kasalar", "🔐"], "towable-atms": ["Çekilebilen ATM'ler", "🏧"], "illegal-operations": ["Yasa dışı operasyonlar", "💣"], banks: ["Bankalar", "🏦"], "big-banks": ["Büyük bankalar (kasa)", "🏛️"], "stick-ups": ["Soygun mağazaları (Stick Up)", "🏪"], "pawn-shops": ["Rehinciler", "💱"], "jewelry-stores": ["Kuyumcular", "💎"], "criminal-compounds": ["Suç yuvaları", "🏚️"], contacts: ["Bağlantılar", "📞"], "payday-loans": ["Tefeciler", "💵"]
};

// ---------- dosya ----------
export function csv(m) {
  const l = [];
  let s = [], h = "", t = false;
  for (let i = 0; i < m.length; i++) {
    const c = m[i];
    if (t) { if (c !== '"') h += c; else if (m[i + 1] === '"') { h += '"'; i++; } else t = false; }
    else if (c === '"') t = true;
    else if (c === ",") { s.push(h); h = ""; }
    else if (c === "\n") { s.push(h.replace(/\r$/, "")); l.push(s); s = []; h = ""; }
    else h += c;
  }
  if (h || s.length) { s.push(h); l.push(s); }
  const [bas, ...g] = l;
  return g.filter(x => x.length === bas.length).map(x => Object.fromEntries(bas.map((k, i) => [k, x[i]])));
}
const HUCRE = 64;
// İlçe adı noktanın kendi bilgisinden: "Thompson Ave, Ocean Beach, Vice Beach" → ilçe Ocean Beach, bölge Vice Beach.
const ilceOku = (x) => { const p = String(x.near || x.area || "").split(", ").filter(a => a && a !== "Leonida"); return p.length > 1 ? [p.at(-2), p.at(-1)] : p.length ? [p[0], p[0]] : null; };
// Kimi nokta yalnız ilçe adını yazar ("Tequesta"); öbürlerinde hangi şehre bağlıysa oraya konur.
function bolgeBul(satirlar) {
  const m = new Map();
  for (const x of satirlar) { const d = ilceOku(x); if (d && d[0] !== d[1]) m.set(d[0], d[1]); }
  return ([ad, bolge]) => [ad, ad === bolge ? m.get(ad) || bolge : bolge];
}
// Yalnız il adı yazan nokta ("Mariana County") kendi başına ilçe sayılmaz: komşu ilçenin içinde delik açmasın.
const ilMi = (d) => / County$/.test(d[0]);
// Adı yazan her noktadan dışa doğru yayılarak her hücreye en yakın ilçe verilir (en çok 640 m).
// Önce adlı ilçeler yayılır, il adlı noktalar yalnız boş kalan yeri alır.
function yay(satirlar, yari, ilceNo) {
  const n = Math.ceil(2 * yari / HUCRE), g = new Int16Array(n * n).fill(-1);
  for (const il of [false, true]) {
    let sira = [];
    for (const x of satirlar) { const d = ilceOku(x); if (!d || ilMi(d) !== il) continue; const i = Math.floor((yari - x.y) / HUCRE) * n + Math.floor((+x.x + yari) / HUCRE); if (g[i] < 0) { g[i] = ilceNo(d); sira.push(i); } }
    for (let adim = 0; adim < 10 && sira.length; adim++) {
      const yeni = [];
      for (const i of sira) for (const j of [i - 1, i + 1, i - n, i + n]) if (j >= 0 && j < n * n && g[j] < 0) { g[j] = g[i]; yeni.push(j); }
      sira = yeni;
    }
  }
  return { n, g, h: HUCRE };
}
// Bilinen hayalet/çift CSV kayıtları ve 8 m altı gürültü tekrarları temizlenir (tam sayılı koleksiyon setlerine dokunulmaz).
const HATALI_KEY = new Set([
  "game:cards-amhero-7a249066",
  "game:luxury-watches-8ef0d92c", "game:luxury-watches-8c8c43ff", "game:luxury-watches-f89c640e", "game:luxury-watches-057734a0", "game:luxury-watches-5161761d",
  "game:pawn-shops-75ab5e7a", "game:pawn-shops-c7384cc4", "game:pawn-shops-3f043bad", "game:pawn-shops-c17eea24", "game:pawn-shops-0f827167", "game:pawn-shops-0803d056",
  "game:banks-237b1b31"
]);
const YAKIN_TEMIZLE = new Set(["safes", "scoop-containers", "reading", "doubloons", "random-events", "arcade", "meteorites", "towable-atms", "stick-ups"]);
function ciftTemizle(liste, buyukBankalar) {
  const gorulen = new Map(), sonuc = [];
  for (const ham of liste) {
    if (!ham.key || HATALI_KEY.has(ham.key)) continue;
    let x = ham;
    if (STICKUP_TUR.has(x.category)) x = { ...x, group: "Crime", category: "stick-ups", categoryName: "Stick Ups" };
    else if (x.category === SILAH_DUKKAN) x = { ...x, group: "Activities", category: "gun-stores", categoryName: "Gun stores" };
    else if (x.category === "banks" && buyukBankalar.length && buyukBankalar.some(([bx, by]) => Math.hypot(+x.x - bx, +x.y - by) < 35)) {
      x = { ...x, category: "big-banks", categoryName: "Big banks" };
    }
    if (YAKIN_TEMIZLE.has(x.category)) {
      const k = x.category, arr = gorulen.get(k) || [];
      const px = +x.x, py = +x.y;
      if (arr.some(([ox, oy]) => Math.hypot(ox - px, oy - py) < 8)) continue;
      arr.push([px, py]);
      gorulen.set(k, arr);
    }
    sonuc.push(x);
  }
  return sonuc;
}

export function kur(metin, paket, sir, ek) {
  const buyukBankalar = ek ? buyukBankaKonumlari(ek, sir) : [];
  const asil = ciftTemizle(sirEkle(csv(metin), sir), buyukBankalar);
  const hepsi = ek ? asil.concat(ekSatirlar(ek, sir, asil)) : asil, ilceler = [], no = new Map();
  const tamam = bolgeBul(hepsi);
  const ilceNo = (d) => { const [ad, bolge] = tamam(d), a = `${ad}|${bolge}`; if (!no.has(a)) { no.set(a, ilceler.length); ilceler.push({ i: ilceler.length, ad, bolge }); } return no.get(a); };
  const izgara = yay(hepsi, paket.yari, ilceNo);
  const adli = hepsi.map(x => ({ x: +x.x, y: +x.y, d: ilceOku(x) })).filter(x => x.d);
  const enYakin = (x, y) => { let e = null, m = Infinity; for (const a of adli) { const u = (a.x - x) ** 2 + (a.y - y) ** 2; if (u < m) { m = u; e = a; } } return ilceNo(e?.d || ["Diğer", "Diğer"]); };
  const nokta = [], turler = new Map();
  for (const x of hepsi) {
    const g = GRUP[x.group] || ARAC.includes(x.category) && ["yap", "#3b82f6"];
    if (!g || !x.key) continue;
    const d = ilceOku(x), X = +x.x, Y = +x.y, hucre = izgara.g[Math.floor((paket.yari - Y) / HUCRE) * izgara.n + Math.floor((X + paket.yari) / HUCRE)];
    let t = turler.get(x.category);
    if (!t) { const [ad, im] = TURAD[x.category] || [x.categoryName, x.group === "Collectible cards" ? "🃏" : "📍"]; t = { id: x.category, ad, im, sinif: g[0], renk: g[1], kart: x.group === "Collectible cards", en: x.categoryName }; turler.set(x.category, t); }
    const not = x.category === "random-events" ? "Olası yer: olay her gidişte çıkmaz." : x.note === "Approximate position" ? "Konum yaklaşık." : x.note || "";
    nokta.push({ k: x.key.replace(/^game:/, ""), x: X, y: Y, t, ad: x.name, not, foto: /^https:\/\/gta6help\.com\/images\/[\w./-]+$/.test(x.photoUrl || "") ? x.photoUrl : "", d: d && !(ilMi(d) && hucre >= 0) ? ilceNo(d) : hucre >= 0 ? hucre : enYakin(X, Y), p: null, kacar: x.kacar || "", sakli: !!x.sakli, goz: x.goz ? { ...x.goz, foto: /^https:\/\/gta6help\.com\/images\/[\w./-]+$/.test(x.goz.foto) ? x.goz.foto : "" } : null });
  }
  return { paket, nokta, ilceler, izgara, turler: [...turler.values()].sort((a, b) => a.sinif.localeCompare(b.sinif) || Number(a.kart) - Number(b.kart) || a.ad.localeCompare(b.ad, "tr")) };
}

const hazir = new Map();
export const haritaHazir = (id) => hazir.get(id) || null;
export async function haritaAl(id) {
  if (hazir.has(id)) return hazir.get(id);
  const paket = PAKET[id], kutu = await globalThis.caches?.open("arslanlife-harita").catch(() => null);
  let r = await kutu?.match(paket.nokta);
  if (!r) {
    r = await fetch(paket.nokta);
    if (!r.ok) throw new Error(`nokta ${r.status}`);
    await kutu?.put(paket.nokta, r.clone()).catch(() => {});
  }
  // İkinci kaynak okunamazsa harita onsuz açılır.
  let ek = null;
  try {
    const adres = EK[id]?.adres;
    let c = adres && await kutu?.match(adres);
    if (adres && !c) { c = await fetch(adres); if (c.ok) await kutu?.put(adres, c.clone()).catch(() => {}); }
    if (c?.ok) ek = await c.json();
  } catch { ek = null; }
  const v = kur(await r.text(), paket, id, ek);
  if (!v.nokta.length) throw new Error("nokta yok");
  hazir.set(id, v);
  return v;
}

// ---------- kendi iğnelerin ----------
export const IGNE = [["📌", "İğne: genel"], ["⭐", "İğne: favori"], ["⚠️", "İğne: dikkat"], ["💰", "İğne: para"]];
const igneTurleri = IGNE.map(([im, ad], i) => ({ id: `igne-${i}`, ad, im, sinif: "igne", renk: "#e11d48", kart: false, en: "" }));
function igneListe(id) {
  const k = kk();
  if (!k.igne || typeof k.igne !== "object" || Array.isArray(k.igne)) k.igne = {};
  if (!Array.isArray(k.igne[id])) k.igne[id] = [];
  return k.igne[id];
}
function ilceBul(v, x, y) {
  const g = v.izgara, i = Math.floor((v.paket.yari - y) / g.h) * g.n + Math.floor((x + v.paket.yari) / g.h);
  return g.g[i] >= 0 ? g.g[i] : 0;
}
// Kayıtlı iğneleri noktalara katar (başka telefonda eklenen ya da silinen de yansır).
export function igneKur(v) {
  const liste = igneListe(v.paket.id), iz = JSON.stringify(liste);
  if (v.igneIz === iz) return;
  v.igneIz = iz;
  const eski = new Map((v.igneler || []).map(p => [p.k, p]));
  v.igneler = liste.map(r => Object.assign(eski.get(r.k) || {}, { k: r.k, x: r.x, y: r.y, t: igneTurleri[r.tur] || igneTurleri[0], ad: r.ad || "İğne", not: r.not || "", foto: "", d: ilceBul(v, r.x, r.y), p: null, kacar: "" }));
  const asil = (l) => l.filter(p => p.t.sinif !== "igne");
  v.turler = [...v.turler.filter(t => t.sinif !== "igne"), ...igneTurleri.filter(t => v.igneler.some(p => p.t === t))];
  v.nokta = [...asil(v.nokta), ...v.igneler];
  if (v.tum) v.tum = [...asil(v.tum), ...v.igneler.map(p => Object.assign(p, { ad0: p.ad, not0: p.not, x0: p.x, y0: p.y }))];
}
export function igneEkle(v, x, y) {
  const l = igneListe(v.paket.id), r = { k: `igne:${Date.now().toString(36)}${l.length}`, x: Math.round(x), y: Math.round(y), tur: 0, ad: "", not: "" };
  l.push(r); kaydet(); igneKur(v);
  return v.nokta.find(p => p.k === r.k);
}
export function igneYaz(v, k, alan) {
  const r = igneListe(v.paket.id).find(a => a.k === k);
  if (!r) return;
  Object.assign(r, alan); kaydet(); igneKur(v);
}
export function igneSil(v, k) {
  const l = igneListe(v.paket.id), i = l.findIndex(a => a.k === k);
  if (i >= 0) l.splice(i, 1);
  isaretle(v, v.nokta.filter(p => p.k === k), false);
  igneKur(v);
}

// ---------- eksik listesiyle eşleme ----------
const duz = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\$/g, "s").replace(/[^a-z0-9]/g, "");
const RENK = /\s*(?:\(([^)]*)\)|-\s*((?:light |dusty |deep |dark |navy |bright )?[a-z]+))\s*$/i;
const kartAd = (s) => { const t = String(s).replace(/^card\s*\d+\s*:\s*/i, ""), m = t.match(RENK); return { ad: duz(m ? t.slice(0, m.index) : t), renk: duz(String(m?.[1] || m?.[2] || "").replace(/light|dusty|deep|dark|navy|bright/gi, "")) }; };
// Bir iki harflik yazım farkı (Briana / Brianna).
function yakin(a, b) {
  if (Math.abs(a.length - b.length) > 2 || Math.min(a.length, b.length) < 7) return false;
  let onceki = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const s = [i]; for (let j = 1; j <= b.length; j++) s[j] = Math.min(onceki[j] + 1, s[j - 1] + 1, onceki[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); onceki = s; }
  return onceki[b.length] <= 2;
}
const tekler = (l, anahtar) => { const m = new Map(); l.forEach(x => { const a = anahtar(x); if (a) m.set(a, m.has(a) ? null : x); }); return m; };
// Rehberdeki parça ile haritadaki nokta ancak iki tarafta da tek olan adla bağlanır; emin olunamayan bağlanmaz.
// Drone rehberi bir karavanın üç yarışını tek satırda verir; harita kaynağı ise her yarış adını ayrı nokta yapar.
// Üçü tek noktaya indirilir ve karavanın durduğu yere taşınır.
function droneBirlestir(v, liste, bag) {
  const nk = v.nokta.filter(p => p.t.id === "drone-races");
  for (const q of liste) {
    const yarislar = [...String(q.en || "").matchAll(/\s*(.+?)\s*[–-]\s*Par Time:\s*([\d:]+)/g)].map(m => ({ ad: m[1], sure: m[2] }));
    const yer = v.paket.karavan?.[duz(q.ad)];
    const adlar = yarislar.map(y => duz(y.ad));
    // "Top Fun Drones (Moreau)" gibi kayıtlar da aynı karavandır.
    const bunlar = nk.filter(p => adlar.includes(duz(p.ad0)) || duz(q.ad).startsWith(duz(p.ad0.match(/^top fun drones \((.+)\)$/i)?.[1]) || "-"));
    const van = bunlar.find(p => duz(p.ad0) === adlar[0]) || bunlar[0];
    if (yarislar.length < 2 || !yer || !van) continue;
    bunlar.forEach(p => { if (p !== van) p.gizli = true; });
    bag(van, q);
    if (van.p) van.p.tr = ""; // rehber satırı yarış listesidir, aşağıdaki notla aynı
    [van.x, van.y] = yer;
    van.ad = q.ad;
    van.not = `Tek karavan, ${yarislar.length} yarış: ${yarislar.map(y => `${y.ad} (${y.sure})`).join(", ")}. Hepsini bitirince işaretle.`;
    van.kosul = [v.paket.karavanKilit?.[duz(q.ad)], "Sıradaki yarış, öncekinin süresini geçince açılır."].filter(Boolean).join(" ");
  }
}
// Rehber yazısında geçen ön koşullar. Yalnız açıkça yazanlar etiketlenir.
const KOSUL = [
  [/snap gun/i, "Snap Gun (maymuncuk) gerekiyor."],
  [/need to break into/i, "Eve gizlice girmek gerekiyor."],
  [/after completing the (first|second)/i, "Önceki Kenton setlerini bitirince açılıyor."]
];
// Kupaya yalnız rakibi olan masalar sayılır. Adı yazan nokta adından, adsız olan rehberdeki bölgede tek yer varsa oradan bağlanır.
function bilardoBagla(v, liste, bag) {
  const nk = v.nokta.filter(p => p.t.id === "pool"), kalan = [];
  for (const q of liste) {
    const e = nk.find(p => { const a = /^pool - /i.test(p.ad0) && duz(p.ad0.slice(7)); return a && duz(q.ad).includes(a); });
    if (e) bag(e, q); else kalan.push(q);
  }
  for (const q of kalan) {
    const bolge = duz((String(q.en || "").match(/>\s*([^,>]+),/)?.[1] || "").replace(/ swamp$/i, ""));
    const a = nk.filter(p => !p.p && !/^pool - /i.test(p.ad0) && duz(v.ilceler[p.d].ad) === bolge);
    if (a.length && a.every(p => Math.hypot(p.x - a[0].x, p.y - a[0].y) < 30)) { bag(a[0], q); a[0].ad = q.ad; a.slice(1).forEach(p => { p.gizli = true; }); }
  }
  const bagli = nk.filter(p => p.p).length;
  nk.forEach(p => { if (bagli && !p.p) p.kupaDegil = "Rakipli masalardan değil: bilardo kupasına sayılmaz, oyunda simgesi olmayabilir."; });
}
export function esle(v, kid, listeler) {
  v.tum ||= v.nokta.map(p => Object.assign(p, { ad0: p.ad, not0: p.not, x0: p.x, y0: p.y }));
  v.nokta = v.tum;
  v.nokta.forEach(p => { p.p = null; p.gizli = false; p.kupaDegil = ""; p.kosul = ""; p.ad = p.ad0; p.not = p.not0; p.x = p.x0; p.y = p.y0; });
  const bag = (p, q) => { if (p && q && !p.p) { p.p = { kid, id: q.id, r: q.r || [], tr: q.tr || q.en || "", url: q.url || "" }; p.kosul = KOSUL.find(([d]) => d.test(q.en || ""))?.[1] || ""; } };
  for (const liste of listeler || []) {
    const l = (liste.l || []).map(q => ({ ...q, url: liste.url })), ad = duz(liste.ad);
    if (/dronerace/.test(ad)) droneBirlestir(v, l, bag);
    if (/poolopponent/.test(ad)) bilardoBagla(v, l, bag);
    const tur = v.turler.find(t => t.kart && ad.includes(duz(t.en).replace(/dancers$/, "")));
    if (tur) {
      const nk = v.nokta.filter(p => p.t === tur);
      for (const anahtar of [(s) => { const k = kartAd(s); return `${k.ad}|${k.renk}`; }, (s) => kartAd(s).ad]) {
        const a = tekler(l.filter(q => !nk.some(p => p.p?.id === q.id)), q => anahtar(q.ad)), b = tekler(nk.filter(p => !p.p), p => anahtar(p.ad));
        a.forEach((q, k) => bag(b.get(k), q));
      }
      const bos = () => ({ q: l.filter(q => !nk.some(p => p.p?.id === q.id)), p: nk.filter(p => !p.p) });
      for (const q of bos().q) {
        const k = kartAd(q.ad), uyan = bos().p.filter(p => { const u = kartAd(p.ad); return u.renk === k.renk && yakin(u.ad, k.ad); });
        if (uyan.length === 1 && bos().q.filter(o => { const u = kartAd(o.ad); return u.renk === k.renk && yakin(u.ad, k.ad); }).length === 1) bag(uyan[0], q);
      }
    }
  }
  // Haritada adı tutmayan parçalar hazır bağlantı tablosundan; bir parça tek noktaya bağlanır.
  const bagli = () => new Set(v.tum.map(p => p.p?.id));
  const tablo = new Map((BAG[v.paket.id] || "").trim().split(/\s+/).map(x => x.split("="))), noktaK = new Map(v.nokta.map(p => [p.k, p]));
  const onceki = bagli();
  for (const liste of listeler || []) for (const q of liste.l || []) if (!onceki.has(q.id)) bag(noktaK.get(tablo.get(q.id)), { ...q, url: liste.url });
  const sonra = bagli();
  const kalan = (listeler || []).flatMap(t => (t.l || []).map(q => ({ ...q, url: t.url }))), a = tekler(kalan.filter(q => !sonra.has(q.id)), q => duz(q.ad).length > 7 && duz(q.ad)), b = tekler(v.nokta.filter(p => !p.t.kart && p.t.sinif !== "igne"), p => duz(p.ad));
  a.forEach((q, k) => q && bag(b.get(k), q));
  v.nokta = v.tum.filter(p => !p.gizli);
  return v.nokta.filter(p => p.p).length;
}

// ---------- işaretler ----------
function kutu_(id) {
  const k = kk();
  if (!k.harita || typeof k.harita !== "object" || Array.isArray(k.harita)) k.harita = {};
  if (!Array.isArray(k.harita[id])) k.harita[id] = [];
  return k.harita;
}
// O an için yapılanların kümesi: haritadan işaretlenen ya da eksik listesinde bulunan.
export function yapilan(v) {
  const h = new Set(kk().harita?.[v.paket.id] || []), tik = kk().tik || {}, kume = new Map();
  return (p) => { if (h.has(p.k)) return true; if (!p.p) return false; let s = kume.get(p.p.kid); if (!s) kume.set(p.p.kid, s = new Set(tik[p.p.kid] || [])); return s.has(p.p.id); };
}
export function isaretle(v, noktalar, evet) {
  const h = kutu_(v.paket.id), s = new Set(h[v.paket.id]);
  // Listeyle ortak noktanın işareti yalnız listede durur; böylece listeden geri alınınca haritadan da düşer.
  noktalar.forEach(p => (evet && !p.p ? s.add(p.k) : s.delete(p.k)));
  h[v.paket.id] = [...s];
  const bagli = new Map();
  noktalar.forEach(p => { if (p.p) bagli.set(p.p.kid, [...(bagli.get(p.p.kid) || []), p.p.id]); });
  if (bagli.size) bagli.forEach((l, kid) => parcaTik(kid, l, evet));
  kaydet();
}

// Eşleşme sonradan geldiyse daha önce haritada konan işaret eksik listesine taşınır.
export function tasi(v) {
  const eski = new Set(kk().harita?.[v.paket.id] || []), l = v.nokta.filter(p => p.p && eski.has(p.k));
  if (l.length) isaretle(v, l, true);
  return l.length;
}

// ---------- sıralı toplama ----------
// Başlangıçtan hep en yakın kalana geçen sıra.
export function sirala(noktalar, x, y) {
  const kalan = [...noktalar], l = [];
  while (kalan.length) {
    let e = 0, m = Infinity;
    for (let i = 0; i < kalan.length; i++) { const u = (kalan[i].x - x) ** 2 + (kalan[i].y - y) ** 2; if (u < m) { m = u; e = i; } }
    const [p] = kalan.splice(e, 1);
    l.push(p); x = p.x; y = p.y;
  }
  return l;
}

// ---------- kapsam dökümü ----------
// Rehberdeki her liste haritayla karşılaştırılır. Her parça üç yerden birine düşer:
// ortak (haritada, adı eşleşti, işaret ikisine yazılır), ayri (haritada o kadar nokta var ama hangisi olduğu bilinmiyor), yok (haritaya konamadı).
export function kapsam(v, listeler) {
  const satir = new Map(), kullanilan = new Set();
  for (const liste of listeler || []) {
    const ad = duz(liste.ad), kart = v.turler.find(t => t.kart && ad.includes(duz(t.en).replace(/dancers$/, "")));
    const kural = !kart && v.paket.listeler.find(([k]) => k.test(liste.ad));
    const turler = kart ? [kart.id] : kural?.[1] || [], anahtar = turler.join() || liste.ad;
    let s = satir.get(anahtar);
    if (!s) satir.set(anahtar, s = { ad: kural?.[2] || liste.konu || liste.ad, turler, listeler: [], parca: [], soylenen: 0 });
    turler.forEach(t => kullanilan.add(t));
    s.listeler.push(liste);
    s.parca.push(...(liste.l || []));
    s.soylenen += Math.max(liste.soyledi || 0, (liste.l || []).length);
  }
  const bagli = new Set(v.nokta.map(p => p.p?.id).filter(Boolean));
  const satirlar = [...satir.values()].map(s => {
    const nokta = v.nokta.filter(p => s.turler.includes(p.t.id));
    const ortak = s.parca.filter(q => bagli.has(q.id)).length;
    const ayri = Math.max(0, Math.min(nokta.filter(p => !p.p).length, s.soylenen - ortak));
    const yok = s.soylenen - ortak - ayri;
    return { ...s, harita: nokta.length, ortak, ayri, yok, okunmayan: s.soylenen - s.parca.length, adsiz: s.parca.filter(q => !bagli.has(q.id)) };
  }).sort((a, b) => b.yok - a.yok || b.ayri - a.ayri || a.ad.localeCompare(b.ad, "tr"));
  const topla = (k) => satirlar.reduce((n, s) => n + s[k], 0);
  const listesiz = v.turler.filter(t => t.sinif !== "igne" && !kullanilan.has(t.id)).map(t => ({ t, n: v.nokta.filter(p => p.t === t).length })).sort((a, b) => b.n - a.n);
  return { satirlar, listesiz, toplam: topla("soylenen"), ortak: topla("ortak"), ayri: topla("ayri"), yok: topla("yok") };
}
