// Satışın hesabı: fiyat aralığı, nereye koyulacağı, hazırlık, mesajlar, takip. Ekran çizmez, internete çıkmaz.
// Satılacak eşya ayrı bir kayıt değildir: evdeki eşyanın (shared.priceWatch) `satis` alanıdır.
// satis: { durum: bekliyor|ilanda|satildi, hal, kutu, fatura, not, rapor, ilanGun, ilanFiyat, yer, teklif, fiyat, gun }

export const HAL = [["yeni", "Sıfır gibi"], ["iyi", "Az kullanılmış"], ["orta", "Kullanılmış"], ["kusurlu", "Kusurlu"]];
export const halAdi = (h) => HAL.find(([k]) => k === h)?.[1] || "Az kullanılmış";

export const KATEGORI = { telefon: "Telefon, tablet, saat", elektronik: "Elektronik", beyaz: "Beyaz eşya", mobilya: "Mobilya", mutfak: "Mutfak ve küçük ev aleti", giyim: "Giyim, ayakkabı, çanta", bebek: "Bebek ve çocuk", spor: "Spor ve hobi", kitap: "Kitap", diger: "Diğer" };
const KALIP = [["telefon", /telefon|iphone|ipad|tablet|akıllı saat|apple watch|galaxy/], ["beyaz", /buzdolabı|çamaşır|bulaşık|fırın|klima|kurutma|ocak|derin dondurucu/], ["mutfak", /kahve|mikser|blender|tost|airfryer|fritöz|tencere|tava|robot|çaycı|su ısıtıcı|mikrodalga|yemek takımı|bardak|süpürge|ütü/],
  ["elektronik", /televizyon|\btv\b|bilgisayar|laptop|monitör|kulaklık|hoparlör|konsol|playstation|xbox|kamera|yazıcı|modem|klavye|mouse|projeksiyon|drone/], ["mobilya", /koltuk|kanepe|masa|sandalye|dolap|yatak|baza|komodin|raf|kitaplık|sehpa|halı|avize|lamba|ayna|perde|berjer|puf|şifonyer/],
  ["bebek", /bebek|çocuk|mama sandalyesi|puset|oto koltuğu|beşik|oyuncak/], ["giyim", /mont|ceket|elbise|pantolon|gömlek|kazak|ayakkabı|bot\b|çizme|çanta|cüzdan|gözlük|takım elbise|etek|tişört/], ["spor", /bisiklet|dambıl|koşu bandı|çadır|kamp|gitar|keman|piyano|scooter|kaykay|pilates|valiz/], ["kitap", /kitap|roman|ansiklopedi|dergi/]];
export function kategoriBul(ad) {
  const t = String(ad || "").toLocaleLowerCase("tr-TR");
  if (/oto koltuğu|mama sandalyesi|bebek|beşik|puset/.test(t)) return "bebek";
  return KALIP.find(([, r]) => r.test(t))?.[0] || "diger";
}

// ---------- fiyat ----------
// Modelin verdiği tutar, gösterdiği yazıda gerçekten geçmiyorsa sayılmaz.
export function tutarGeciyor(metin, n) {
  const t = String(metin || "").replace(/(\d)[.\s](?=\d{3}(?!\d))/g, "$1");
  return Number.isFinite(n) && n > 0 && new RegExp(`(?<!\\d)${Math.round(n)}(?!\\d)`).test(t);
}
export const yuvarla = (n) => { const a = n < 500 ? 10 : n < 5000 ? 50 : n < 20000 ? 100 : 250; return Math.max(10, Math.round(n / a) * a); };
const ortanca = (l, o = 0.5) => { const i = (l.length - 1) * o, a = Math.floor(i), b = Math.ceil(i); return l[a] + (l[b] - l[a]) * (i - a); };
const HAL_PAY = { yeni: 1.1, iyi: 1, orta: 0.87, kusurlu: 0.65 }, YENIDEN = { yeni: 0.7, iyi: 0.55, orta: 0.42, kusurlu: 0.25 };
// ikinciEl: bulunan ilan fiyatları; yeni: sıfırının bugünkü fiyatı (0 olabilir).
export function fiyatHesapla(ikinciEl, yeni = 0, hal = "iyi") {
  let l = ikinciEl.filter(n => n > 0).sort((a, b) => a - b);
  if (l.length) { const o = ortanca(l); l = l.filter(n => n >= o * 0.4 && n <= o * 2.2 && (!yeni || n <= yeni * 1.15)); }
  let normal, alt, ust, dayanak;
  if (l.length >= 3) {
    const pay = HAL_PAY[hal] || 1;
    normal = ortanca(l) * pay; alt = ortanca(l, 0.2) * pay; ust = ortanca(l, 0.8) * pay; dayanak = "ilan";
  } else if (yeni) {
    normal = yeni * (YENIDEN[hal] || 0.55);
    if (l.length) normal = (normal + ortanca(l)) / 2;
    alt = normal * 0.85; ust = normal * 1.15; dayanak = "tahmin";
  } else if (l.length) {
    normal = ortanca(l) * (HAL_PAY[hal] || 1); alt = normal * 0.85; ust = normal * 1.15; dayanak = "az";
  } else return null;
  if (yeni) { normal = Math.min(normal, yeni * 0.9); ust = Math.min(ust, yeni * 0.95); }
  const n = yuvarla(normal), hizli = Math.min(yuvarla(Math.min(alt, normal * 0.9)), n), sabirli = Math.max(yuvarla(Math.max(ust, yeni ? 0 : normal * 1.08)), n);
  return { hizli, normal: n, sabirli, taban: Math.min(yuvarla(n * 0.85), hizli), n: l.length, dayanak };
}
export const dayanakSozu = (r) => (r.fiyat.dayanak === "ilan" ? `Bulduğum ${r.fiyat.n} ikinci el fiyatından.` : r.fiyat.dayanak === "az" ? `Yalnız ${r.fiyat.n} ikinci el fiyatı bulabildim, kendin de bir bak.` : `Yeterli ikinci el ilanı bulamadım; sıfır fiyatından tahmin ettim.`);

// ---------- nereye koymalı. Ücretler 28 Aralık 2026'da okundu; yayınlamadan önce uygulamada bak ----------
export const dolapKesinti = (f) => (f < 100 ? 20 : f < 10000 ? Math.round(f * 0.15) : 2000);
const YER = {
  sahibinden: { ad: "Sahibinden", url: "https://www.sahibinden.com", ucret: () => 0, not: "Bireyselde ikinci el ilanı yılda 100'e kadar ücretsiz. Param Güvende bedelini alıcı öder." },
  letgo: { ad: "letgo", url: "https://www.letgo.com", ucret: () => null, not: "Elden satışta kesinti yok. Güvenli Ödeme ile satarsan hizmet bedeli düşülebilir, tutar ilan verirken yazar." },
  facebook: { ad: "Facebook Marketplace", url: "https://www.facebook.com/marketplace", ucret: () => 0, not: "Kesintisiz, elden teslim. Güvenli ödeme yok, parayı hesabında görmeden verme." },
  dolap: { ad: "Dolap", url: "https://dolap.com", ucret: dolapKesinti, not: "Satıştan yüzde 15 kesilir (100 TL altında 20 TL). 400 TL ve üstünde kargoyu da satıcı öder." },
  gardrops: { ad: "Gardrops", url: "https://www.gardrops.com", ucret: () => 0, not: "Normal satıcıdan komisyon yok, anlaşmalı PTT kargosu ücretsiz. Koruma bedelini alıcı öder." },
  yenileme: { ad: "Alım yapan firma (Easycep, Getmobil)", url: "https://easycep.com", ucret: () => null, not: "En hızlısı: fiyat teklifi alırsın, pazarlık ve buluşma yok. Genelde ilandan düşük verir." }
};
const SIRA = { telefon: ["sahibinden", "letgo", "yenileme"], elektronik: ["sahibinden", "letgo", "facebook"], beyaz: ["letgo", "facebook", "sahibinden"], mobilya: ["letgo", "facebook", "sahibinden"], mutfak: ["letgo", "sahibinden", "dolap"], giyim: ["gardrops", "dolap", "letgo"], bebek: ["letgo", "dolap", "facebook"], spor: ["letgo", "sahibinden", "facebook"], kitap: ["letgo", "dolap", "sahibinden"], diger: ["letgo", "sahibinden", "facebook"] };
export const yerler = (kat, fiyat) => (SIRA[kat] || SIRA.diger).map(k => { const y = YER[k], u = y.ucret(fiyat); return { ad: y.ad, url: y.url, not: y.not, kesinti: u, ele: u === null ? null : Math.max(0, fiyat - u) }; });
export const elden = (kat) => kat === "beyaz" || kat === "mobilya";

// ---------- hazırlık, fotoğraf ----------
const HAZIR = {
  telefon: ["iPhone ise Settings > en üstte adın > Sign Out ile Apple hesabından çık (Find My kapanır).", "Settings > General > Transfer or Reset iPhone > Erase All Content and Settings ile sıfırla.", "SIM kartı çıkar, pil sağlığını (Settings > Battery > Battery Health) ilana yaz.", "IMEI e-Devlet'te kayıtlı görünüyor mu bak."],
  elektronik: ["Hesaplarından çık ve fabrika ayarlarına döndür.", "Aç, çalıştığını gör; kısa bir video çek, alıcı mutlaka sorar.", "Kablo, kumanda ve adaptörü bir araya koy."],
  beyaz: ["İçini ve filtrelerini temizle, kokusu kalmasın.", "Çalışırken kısa video çek.", "Ölçülerini (en, boy, derinlik) ilana yaz; taşımayı kimin ödeyeceğini belirt."],
  mobilya: ["Sil, kumaşı süpür, lekeyi ilanda söyle.", "Ölçülerini yaz; asansöre ve kapıdan sığıp sığmadığını sorarlar.", "Sökülecekse vidaları bir poşete koyup parçaya bantla."],
  mutfak: ["Yağını kirecini temizle.", "Bütün parçalarını yan yana dizip say.", "Çalışıyorsa fişe takıp dene."],
  giyim: ["Yıka, ütüle.", "Etiketteki bedeni ve gerçek ölçüyü yaz.", "Leke, sökük varsa fotoğrafını koy."],
  bebek: ["Yıka ve dezenfekte et.", "Oto koltuğu kaza gördüyse satma.", "Parçaları tam mı bak."],
  spor: ["Temizle, hareketli parçaları dene.", "Eksik parça varsa yaz."],
  kitap: ["Altı çizili ya da yazılı sayfa varsa söyle.", "Birkaçını set yapmak daha hızlı satar."],
  diger: ["Temizle ve çalışıyorsa dene.", "Kutu ve parçalarını bir araya koy."]
};
export const hazirlik = (kat) => HAZIR[kat] || HAZIR.diger;
export function fotoListesi(kat, s = {}) {
  const l = ["Önden, sade bir fonda, gün ışığında", "Arkadan ve yanlardan"];
  if (["telefon", "elektronik", "beyaz", "mutfak"].includes(kat)) l.push("Çalışırken (ekranı ya da ışığı açık)", "Marka ve model etiketi (seri numarasını kapat)");
  if (kat === "giyim") l.push("Beden etiketi", "Kumaşın yakından hali");
  if (kat === "mobilya") l.push("Odadaki hali ve köşeleri yakından");
  if (s.kutu) l.push("Kutusu ve içindekiler");
  if (s.fatura) l.push("Faturası (adını ve adresini kapat)");
  l.push("Çizik ya da kusur varsa yakından");
  return l;
}

// ---------- alıcıyla konuşma ----------
export const mesajlar = (ilan, taban, kat) => [
  ["Hâlâ satılık mı?", `Merhaba, evet satılık. Fiyatı ${ilan.toLocaleString("tr-TR")} TL. Sormak istediğin bir şey var mı?`],
  ["Son fiyat ne?", `Bakıp alacaksan ${Math.max(taban, yuvarla(ilan * 0.93)).toLocaleString("tr-TR")} TL yaparım.`],
  ["Düşük teklif geldi", `Teklifin için teşekkürler, o fiyata veremem. En az ${taban.toLocaleString("tr-TR")} TL olur.`],
  ["Kapora ya da link gönderiyorlar", "Kapora ve ödeme linki kullanmıyorum. Uygulamanın güvenli ödemesiyle ya da teslimde havaleyle olur."],
  elden(kat) ? ["Teslimat", "Elden teslim, nakliyesi alıcıya ait. Gelmeden önce gün ve saat konuşalım."] : ["Takas olur mu?", "Takas düşünmüyorum, yalnız satış."]
];
export const GUVENLIK = ["Para hesabında görünmeden ürünü verme. Dekont ve ekran görüntüsü sahte olabilir; kendi banka uygulamandan bak.", "Sana gönderilen ödeme ya da \"parayı al\" linkine dokunma, kart ve SMS kodu girme. Alışveriş uygulamanın içinde kalsın.", "Fazla gönderdim, iade et diyene banka ile konuşmadan para yollama.", "Elden teslimde yanında biri olsun; adresini ancak buluşma kesinleşince ver. Küçük eşyayı kalabalık bir yerde teslim et."];

// ---------- takip ----------
const gunSayisi = (g, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${g}T12:00:00Z`)) / 86400000);
export function ilanDurumu(s, bugun) {
  if (s?.durum !== "ilanda" || !s.ilanGun) return null;
  const gun = Math.max(0, gunSayisi(s.ilanGun, bugun)), taban = s.rapor?.fiyat?.taban || 0, yeni = s.ilanFiyat ? yuvarla(s.ilanFiyat * 0.92) : 0;
  const indir = gun >= 7 && yeni && yeni < s.ilanFiyat && yeni >= taban ? yeni : 0;
  return { gun, indir, soz: indir ? `${gun} gündür satılmadı. ${indir.toLocaleString("tr-TR")} TL yapıp ilanı yenile.` : gun >= 7 ? `${gun} gündür ilanda. Fiyat tabanda; fotoğrafları yenile ya da başka bir yere de koy.` : `${gun ? `${gun} gündür` : "Bugünden beri"} ilanda.` };
}
export function teklifSozu(teklif, s) {
  const f = s?.rapor?.fiyat, t = Number(teklif) || 0;
  if (!f || !t) return "";
  if (t >= (s.ilanFiyat || f.normal) * 0.97) return "İyi teklif, ver.";
  if (t >= f.taban) return `Kabul edilebilir: tabanın ${f.taban.toLocaleString("tr-TR")} TL. İstersen arayı bul.`;
  return `Düşük. ${f.taban.toLocaleString("tr-TR")} TL altına inme.`;
}
export function satisOzeti(l) {
  const bekleyen = l.filter(u => u.satis?.durum === "bekliyor"), ilanda = l.filter(u => u.satis?.durum === "ilanda"), satilan = l.filter(u => u.satis?.durum === "satildi");
  const tahmin = [...bekleyen, ...ilanda].reduce((t, u) => t + (u.satis.ilanFiyat || u.satis.rapor?.fiyat?.normal || 0), 0);
  return { bekleyen, ilanda, satilan, tahmin, kazanc: satilan.reduce((t, u) => t + (Number(u.satis.fiyat) || 0), 0) };
}
