// İkinci nokta kaynağı (LEONIDA // 616, deposunda MIT lisansı yazar): nadir araçlar, özel silah ve kıyafetler, sürprizler.
// Dosya kaynağın kendi adresinden okunur, depoya kopyalanmaz. Aynı yerde bizde kayıt varsa eklenmez.
export const EK = {
  gta6: {
    adres: "https://raw.githubusercontent.com/uh616/gta6-interactive-map/aad622f0883af942c56e5e6a91a498ee5e8f7598/public/gta6/map-data.json",
    // Enlem ve boylamdan dünya metresine (dosyadaki koordinatlı binalarla ölçüldü, sapma 1 m'nin altında).
    yer: (enlem, boylam) => [Math.round(96 * boylam - 15872), Math.round(96 * enlem + 13312)]
  }
};

const TUR = {
  arac: { group: "Cars and travel", category: "standout-vehicles", categoryName: "Standout vehicles" },
  silah: { group: "Activities", category: "unique-weapons", categoryName: "Unique weapons" },
  kiyafet: { group: "Collectibles", category: "clothing-pickups", categoryName: "Clothing pickups" },
  surpriz: { group: "Collectibles", category: "easter-eggs", categoryName: "Easter eggs" }
};
// Aynı kayıt sayılacak uzaklık (metre) ve karşılaştırılacak türler.
const YAKIN = {
  arac: [60, ["standout-vehicles", "contact-cars", "unique-weapons"]],
  silah: [40, ["unique-weapons"]],
  kiyafet: [40, ["clothing-pickups"]],
  surpriz: [80, ["easter-eggs", "secret-missions", "side-missions", "missables"]]
};
const alan = (metin, ad) => metin.match(new RegExp(`\\*\\*${ad}:\\*\\*\\s*([^\\n]*)`))?.[1]?.trim() || "";
const KILIT = { Locked: "Kilitli.", Unlocked: "Kilitsiz.", "Key Cloner": "Anahtar kopyalayıcı gerekir." };
function aracNotu(m) {
  const takip = { None: "Takip cihazı yok.", Standard: "Standart takip cihazı var.", Advanced: "Gelişmiş takip cihazı var." };
  const satis = alan(m, "Sell Value");
  return ["Nadir araç.", KILIT[alan(m, "Access")], alan(m, "Security") === "Alarmed" ? "Alarmlı." : "", takip[alan(m, "Tracker")], satis ? `Satış: ${satis}.` : ""].filter(Boolean).join(" ");
}
// Kasa ve kapı kodları gösterilmez.
const kodsuz = (s) => (/code|keypad|safe/i.test(s) ? s.replace(/\b\d{4,8}\b/g, "****") : s);
const duzMetin = (s) => kodsuz(String(s || "").replace(/\*\*/g, "").replace(/\s*\n+\s*/g, " ").trim());

export function ekSatirlar(veri, id, mevcut) {
  const e = EK[id];
  if (!e || !Array.isArray(veri?.markers)) return [];
  const turler = new Map((veri.groups || []).flatMap(g => g.categories.map(c => [c.id, [g.en, c.en]])));
  const hangisi = ([grup, tur]) => grup === "Standout Vehicles" || tur === "Rare Vehicle" ? "arac" : tur === "Unique Weapon Variant" ? "silah" : tur === "Unique Clothing" ? "kiyafet" : tur === "Easter Eggs" ? "surpriz" : "";
  const dolu = mevcut.map(x => ({ t: x.category, x: +x.x, y: +x.y }));
  let sira = mevcut.filter(x => x.category === "easter-eggs").length;
  const l = [];
  for (const [no, turNo, enlem, boylam, ad, , ham] of veri.markers) {
    const k = hangisi(turler.get(turNo) || ["", ""]), metin = String(ham || "");
    // Fiyatı olan silahlar dükkânda satılır, bedava değildir.
    if (!k || (k === "silah" && (/\*\*Price:/.test(metin) || /^\*\*Location:\*\*\s*(Sold|Phil|Barrage|Ammu)/i.test(metin)))) continue;
    const [x, y] = e.yer(enlem, boylam), [uzak, bunlar] = YAKIN[k];
    if (dolu.some(o => bunlar.includes(o.t) && Math.hypot(o.x - x, o.y - y) < uzak)) continue;
    const satir = { ...TUR[k], key: `uh:${no}`, name: ad, x: String(x), y: String(y), note: "" };
    const yer = duzMetin(alan(metin, "Location") || metin);
    if (k === "arac") { satir.note = aracNotu(metin); satir.goz = { ad: "", not: yer ? `Yeri (İngilizce): ${duzMetin(alan(metin, "Location"))}` : "", foto: "" }; }
    else if (k === "surpriz") Object.assign(satir, { name: `Sürpriz ${++sira}`, sakli: true, goz: { ad, ara: ad, not: yer, foto: "" } });
    else satir.goz = { ad: "", not: yer ? `Ayrıntı (İngilizce): ${yer}` : "", foto: "" };
    if (satir.goz && !satir.goz.ad && !satir.goz.not) delete satir.goz;
    l.push(satir);
  }
  return l;
}
