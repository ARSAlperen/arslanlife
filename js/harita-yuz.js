// GTA VI %100 listesi ve kupa etiketleri. Ekran çizmez.
// Sayılar: powerpyx.com/gta-6-100-completion-checklist-guide ve stealthygaming.com/gta-6-100-percent-checklist (29 Aralık 2026, ikisi aynı).
// %100 tamamlamak ayrı bir kupadır (A Long Road), yani listedeki her satır platin için de gerekir.
import { kk } from "./ps-kupa-veri.js?v=9.79.0";
import { kaydet } from "./ps-veri.js?v=9.79.0";

// hedef: gereken, toplam: oyunda olan (bilinmiyorsa yok), turler: haritada gösterilecek türler,
// oto: haritadaki işaretler sayıya kendiliğinden girer (nokta ile iş bire bir olduğunda)
const s = (id, ad, hedef, ek = {}) => ({ id, ad, hedef, ...ek });
export const YUZ = {
  gta6: [
    ["Hikâye ve işler", [
      s("hikaye", "Hikâyeyi bitir", 1),
      s("istege", "İsteğe bağlı görev", 100),
      s("cete", "Çete operasyonu", 39, { toplam: 39, turler: ["illegal-operations", "criminal-compounds"], oto: true }),
      s("banka", "Banka işi", 22, { toplam: 22, turler: ["banks", "big-banks"], oto: true }),
      s("payday", "Payday Loan işi", 7, { toplam: 7, turler: ["payday-loans"], oto: true }),
      s("smash", "Smash 'N' Grab", 34, { toplam: 35, turler: ["pawn-shops", "jewelry-stores"], oto: true }),
      s("stickup", "Stick Up (silahlı soygun)", 50, { toplam: 91, turler: ["stick-ups"] }),
      s("narko", "Satılan uyuşturucu ($)", 100000),
      s("mucevher", "Satılan mücevher ($)", 100000),
      s("para", "Aklanan işaretli para ($)", 250000),
      s("kasadairesi", "Banka kasa dairesi", 8, { toplam: 8, turler: ["big-banks"], oto: true }),
      s("arac", "Satılan araç ($)", 200000)
    ]],
    ["Keşif ve aktiviteler", [
      s("kenton", "Kenton seti", 5, { toplam: 7, turler: ["kenton-relics", "kenton-treasures"] }),
      s("kart", "Koleksiyon kartı seti", 15, { toplam: 18, kart: true, oto: true }),
      s("waink", "WAiNK taraması", 100, { toplam: 108, turler: ["waink-scans"], oto: true }),
      s("sualti", "Su altı keşfi", 33, { toplam: 33, turler: ["underwater"], oto: true }),
      s("dergi", "Dergi, kitap, çizgi roman", 30, { toplam: 34, turler: ["reading", "book-swaps"] }),
      s("meditasyon", "Meditasyon noktası", 18, { toplam: 18, turler: ["meditations"], not: "%100 için 15 yeter, ayrı kupası 18'ini istiyor (11 konum, 18 oturum)." }),
      s("flamingo", "Kokain flamingosu", 100, { toplam: 125, turler: ["cocaine-flamingos"], oto: true }),
      s("calma", "Özel çalma listesi", 2, { toplam: 2, turler: ["playlists"] }),
      s("kiyafet", "Keşfedilen stil (kıyafet)", 70, { toplam: 79, turler: ["style-magazines", "tattoo-magazines", "luxury-watches"] }),
      s("yaris", "Farklı yarış kazan", 30, { toplam: 40, turler: ["races"] }),
      s("meydan", "Yarış meydan okuması altını", 10, { toplam: 13, turler: ["race-challenges"], oto: true }),
      s("poligon", "Poligon altın madalyası", 42, { toplam: 42, turler: ["shooting-ranges"] }),
      s("atari", "Atari oyunu oyna", 4, { toplam: 4, turler: ["arcade"] }),
      s("bilardo", "Bilardo rakibi yen", 5, { toplam: 7, turler: ["pool"] }),
      s("golf", "Mini golf sahası", 2, { toplam: 3, turler: ["mini-golf"] }),
      s("basket", "Basket potası", 90, { toplam: 100, turler: ["basketball"], oto: true }),
      s("drone", "Drone zaman yarışı", 42, { toplam: 42, turler: ["drone-races"] }),
      s("stunt", "Stunt (rampa, köprü altı, yan uçuş, BASE)", 300, { toplam: 397, turler: ["stunt-jumps", "under-the-bridge", "knife-flights", "base-jumps"], oto: true }),
      s("meydanokuma", "Meydan okuma (Challenge)", 70, { toplam: 80 }),
      s("bret", "Bret'in hedef destesi", 15, { toplam: 15, turler: ["rare-animals"] })
    ]],
    ["Taranan ve bulunan", [
      s("tarama", "Taranan araç modeli", 200, { toplam: 277 }),
      s("silah", "Bulunan standart silah", 50, { toplam: 66, turler: ["gun-stores"] }),
      s("hayvan", "İncelenen hayvan", 100, { toplam: 255 })
    ]]
  ]
};
// %100 listesinde ve kupa adlarında geçmeyen türler
const SARTDEGIL = new Set(["safes", "meteorites", "yellow-loot-boxes", "towable-atms", "doubloons", "hidden-packages", "scoop-containers", "ahol-street-art", "easter-eggs", "messages-in-bottles", "murals", "car-meets", "random-events", "standout-vehicles"]);
const AYRI = { "jewelry-stores": "Sneakthief kupası için bir kuyumcuyu fark edilmeden soymak yeter.", fishing: "Balık kupası için Cal'i balıkta bir kez yenmen gerekiyor.", "kitty-litter-labs": "İlgili kupa için tüm laboratuvarları temizlemek gerekir.", gyms: "Spor salonu kupası için gereklidir.", golf: "Master of None kupası için bir tur golf oynamak gerekir.", "kirk-effigies": "Yan görev ve ilgili kupa için gereklidir.", "contact-cars": "Araç teslimat kupası için gereklidir." };

export const satirlarHepsi = (paket) => (YUZ[paket] || []).flatMap(([, l]) => l);
// { k: "hepsi" | "sayi" | "yok" | "", soz }. "": listeden çıkarılamıyor, bir şey denmez.
export function kupaEtiketi(paket, tur) {
  if (!YUZ[paket]) return { k: "", soz: "" };
  if (tur.startsWith("cards-")) return { k: "sayi", soz: "Kupa için 18 kart setinden 15'i yeter." };
  const x = satirlarHepsi(paket).find(a => a.turler?.includes(tur));
  if (x) {
    const hepsi = x.hedef >= x.toplam;
    return { k: hepsi ? "hepsi" : "sayi", soz: hepsi ? `Kupa için hepsi gerekli: ${x.ad} ${x.toplam}.` : `Kupa için ${x.hedef} yeter (${x.toplam} içinden): ${x.ad}.` };
  }
  if (AYRI[tur]) return { k: "sayi", soz: AYRI[tur] };
  return SARTDEGIL.has(tur) ? { k: "yok", soz: "Kupa için şart değil." } : { k: "", soz: "" };
}

const elle = (paket) => kk().yuz?.[paket] || {};
export function yuzYaz(paket, id, deger) {
  const x = satirlarHepsi(paket).find(a => a.id === id);
  if (!x) return;
  const n = Math.max(0, Math.min(x.toplam || Math.max(x.hedef, 1e9), Math.round(Number(deger) || 0))), k = kk();
  if (!k.yuz || typeof k.yuz !== "object") k.yuz = {};
  (k.yuz[paket] ||= {})[id] = n;
  kaydet();
}
// v: harita verisi, bitti: nokta yapıldı mı. Gösterilen sayı, haritadan sayılanla elle yazılanın büyüğüdür.
export function yuzDurum(v, bitti) {
  const e = elle(v.paket.id);
  const say = (x) => {
    if (!x.oto) return 0;
    if (!x.kart) return v.nokta.filter(p => x.turler.includes(p.t.id) && bitti(p)).length;
    return v.turler.filter(t => t.kart && v.nokta.filter(p => p.t === t).every(bitti)).length;
  };
  return (YUZ[v.paket.id] || []).map(([ad, l]) => ({ ad, l: l.map(x => { const oto = say(x), deger = Math.max(oto, e[x.id] || 0); return { ...x, oto_: oto, deger, tamam: deger >= x.hedef }; }) }));
}
