// İkinci nokta kaynağı (LEONIDA // 616, deposunda MIT lisansı yazar): nadir araçlar, özel silahlar, sürprizler ve eksik kupa noktaları.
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
  silahDukkan: { group: "Activities", category: "unique-weapon-stores", categoryName: "Unique weapon stores" },
  kiyafet: { group: "Collectibles", category: "clothing-pickups", categoryName: "Clothing pickups" },
  surpriz: { group: "Collectibles", category: "easter-eggs", categoryName: "Easter eggs" },
  banka: { group: "Crime", category: "banks", categoryName: "Banks" },
  buyukBanka: { group: "Crime", category: "big-banks", categoryName: "Big banks" },
  yaris: { group: "Stunts and races", category: "races", categoryName: "Races" },
  hayvan: { group: "Activities", category: "rare-animals", categoryName: "Rare animals" },
  drone: { group: "Stunts and races", category: "drone-races", categoryName: "Drone races" },
  siparisArac: { group: "Cars and travel", category: "contact-cars", categoryName: "Contact cars" },
  kentonEser: { group: "Collectibles", category: "kenton-relics", categoryName: "Kenton relics" },
  kentonEnkaz: { group: "Collectibles", category: "kenton-treasures", categoryName: "Kenton treasures" },
  lab: { group: "Collectibles", category: "kitty-litter-labs", categoryName: "Kitty Litter labs" }
};
const YARIS_TUR = new Set(["Ambrosia Raceway", "Animal Crackers", "Gellhorn Raceway", "Hamlet Boone Speedway", "Hit 'n' Run VC", "Thrillbilly Mud Club"]);
const SIPARIS_TUR = new Set(["Moses Vehicle", "Randy Vehicle", "Wyman's Untowables"]);
// Aynı kayıt sayılacak uzaklık (metre) ve karşılaştırılacak türler.
const YAKIN = {
  arac: [28, ["standout-vehicles", "contact-cars", "unique-weapons"]],
  silah: [25, ["unique-weapons"]],
  silahDukkan: [0, []],
  kiyafet: [30, ["clothing-pickups"]],
  surpriz: [30, ["easter-eggs", "secret-missions", "side-missions", "missables"]],
  banka: [80, ["banks", "big-banks"]],
  buyukBanka: [80, ["banks", "big-banks"]],
  yaris: [120, ["races"]],
  hayvan: [120, ["rare-animals"]],
  drone: [400, ["drone-races"]],
  siparisArac: [120, ["contact-cars"]],
  kentonEser: [120, ["kenton-relics"]],
  kentonEnkaz: [180, ["kenton-treasures"]],
  lab: [100, ["kitty-litter-labs"]]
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
const dukkanSilahiMi = (m) => /\*\*Price:/.test(m) || /^\*\*Location:\*\*\s*(Sold|Phil|Barrage|Ammu)/i.test(m);

export function buyukBankaKonumlari(veri, id) {
  const e = EK[id];
  if (!e || !Array.isArray(veri?.markers)) return [];
  const buyukNo = new Set((veri.groups || []).flatMap(g => g.categories.filter(c => c.en === "Big Bank").map(c => c.id)));
  return veri.markers.filter(m => buyukNo.has(m[1])).map(m => e.yer(m[2], m[3]));
}

export function ekSatirlar(veri, id, mevcut) {
  const e = EK[id];
  if (!e || !Array.isArray(veri?.markers)) return [];
  const turler = new Map((veri.groups || []).flatMap(g => g.categories.map(c => [c.id, [g.en, c.en]])));
  const hangisi = ([grup, tur], metin) =>
    grup === "Standout Vehicles" || tur === "Rare Vehicle" ? "arac"
      : tur === "Unique Weapon Variant" ? (dukkanSilahiMi(metin) ? "silahDukkan" : "silah")
      : tur === "Unique Clothing" ? "kiyafet"
      : tur === "Easter Eggs" ? "surpriz"
      : tur === "Big Bank" ? "buyukBanka"
      : tur === "Bank" ? "banka"
      : YARIS_TUR.has(tur) ? "yaris"
      : tur === "Unique Animals" ? "hayvan"
      : tur === "Top Fun Drones" ? "drone"
      : SIPARIS_TUR.has(tur) ? "siparisArac"
      : tur === "Kenton's Treasure" ? "kentonEser"
      : tur === "Shipwreck" ? "kentonEnkaz"
      : tur === "Kitty Litter Lab" ? "lab"
      : "";
  const dolu = mevcut.map(x => ({ t: x.category, x: +x.x, y: +x.y }));
  let sira = mevcut.filter(x => x.category === "easter-eggs").length;
  const l = [];
  for (const [no, turNo, enlem, boylam, ad, , ham] of veri.markers) {
    const metin = String(ham || ""), k = hangisi(turler.get(turNo) || ["", ""], metin);
    if (!k) continue;
    const [x, y] = e.yer(enlem, boylam), [uzak, bunlar] = YAKIN[k];
    if (dolu.some(o => bunlar.includes(o.t) && Math.hypot(o.x - x, o.y - y) < uzak)) continue;
    const satir = { ...TUR[k], key: `uh:${no}`, name: ad, x: String(x), y: String(y), note: "" };
    const yer = duzMetin(alan(metin, "Location") || metin);
    if (k === "arac") { satir.note = aracNotu(metin); satir.goz = { ad: "", not: yer ? `Yeri (İngilizce): ${duzMetin(alan(metin, "Location"))}` : "", foto: "" }; }
    else if (k === "silahDukkan") { const fiyat = alan(metin, "Price"); satir.note = [fiyat ? `Fiyat: ${fiyat}.` : "Dükkânda satılan özel silah.", yer ? `Yer: ${yer}` : ""].filter(Boolean).join(" "); }
    else if (k === "surpriz") Object.assign(satir, { name: `Sürpriz ${++sira}`, sakli: true, goz: { ad, ara: ad, not: yer, foto: "" } });
    else satir.goz = { ad: "", not: yer ? `Ayrıntı (İngilizce): ${yer}` : "", foto: "" };
    if (satir.goz && !satir.goz.ad && !satir.goz.not) delete satir.goz;
    if (!["arac", "silah", "silahDukkan", "surpriz"].includes(k)) dolu.push({ t: satir.category, x, y });
    l.push(satir);
  }
  return l;
}
