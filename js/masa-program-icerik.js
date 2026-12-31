// Gece programının hazır içeriği: yapay zekâ cevap vermezse ve telefonsuz bölümlerde kullanılır.
export const VAKA = [{
  olay: "Mutfaktaki kocaman kaşar peyniri gece yarısı ortadan kayboldu.",
  supheli: "Profesör Bıyık, emekli bir fare. Çok kibar, fazla kibar.",
  gercek: "Peyniri tek başına taşımadı; Luna ile anlaştı, Luna kapıyı açtı, karşılığında ton balığı aldı.",
  delil: { alperen: ["Buzdolabının önünde kedi tüyü var.", "Şüphelinin boyu kapı koluna yetmiyor.", "Saat 02:00'de bir miyav duyuldu."], zeynep: ["Dolapta bir kutu ton balığı eksik.", "Peynirin izi iki ayrı yöne gidiyor.", "Şüpheli “kedilerden korkarım” dedi ama cebinden mama çıktı."] }
}];
export const DAVA = [
  "Ra, sabah mamasının 4 dakika geç verilmesi yüzünden ev halkına manevi tazminat davası açtı.",
  "Kumanda, sürekli koltuk arasında unutulduğu için sahiplerini terk etme davası açtı.",
  "Tek kalan çorap, eşini yuttuğu iddiasıyla çamaşır makinesini dava etti.",
  "Komşu, gece üçte buzdolabı açma sesinden şikâyetçi oldu."
];
export const SORU = [
  { q: "Bir ahtapotun kaç kalbi vardır?", s: ["1", "2", "3", "8"], d: 2, yorum: "Üç kalbi var, yine de mesaj atmıyor." },
  { q: "Hangisi botanik olarak meyve sayılmaz?", s: ["Domates", "Muz", "Ravent", "Avokado"], d: 2, yorum: "Ravent yıllardır tatlıda kimlik saklıyor." },
  { q: "Dünyanın en geniş sıcak çölü hangisi?", s: ["Gobi", "Sahra", "Kalahari", "Atacama"], d: 1, yorum: "Kum sevenler buraya." },
  { q: "Kediler hangi tadı alamaz?", s: ["Tuzlu", "Ekşi", "Acı", "Tatlı"], d: 3, yorum: "O yüzden baklavanıza bakışları sırf merak." },
  { q: "Venüs'te bir gün, bir Venüs yılına göre nasıldır?", s: ["Daha kısa", "Eşit", "Daha uzun", "Yarısı kadar"], d: 2, yorum: "Pazartesisi bitmeyen gezegen." },
  { q: "Baklava hamuruna ne ad verilir?", s: ["Kadayıf", "Yufka", "Milföy", "Katmer"], d: 1, yorum: "İncecik, sabrınız gibi." },
  { q: "Türkiye'nin en yüksek dağı hangisi?", s: ["Erciyes", "Süphan", "Kaçkar", "Ağrı"], d: 3, yorum: "Zirvede kahve yok, haberiniz olsun." },
  { q: "Zürafanın boynunda kaç omur vardır?", s: ["7", "14", "21", "33"], d: 0, yorum: "Seninle aynı sayı, onunki sadece iddialı." }
];
export const SARKI = ["Şarkının geçtiği yer neresi olsun?", "Eşinin en komik huyu ne?", "Birlikte yemeyi en sevdiğiniz şey ne?", "Ra ya da Luna şarkıda ne yapıyor?", "Yeni yıldan tek bir dilek?"];
export const KRIZ = [
  "Açılışa dakikalar kala aşçı soğanlarla duygusal bir bağ kurdu, doğratmıyor.",
  "Ünlü bir eleştirmen geldi ve yalnız tabağın yanındaki maydanozu konuşmak istiyor.",
  "Ra mutfağa girdi, somonun üstüne oturdu. Masa dört bekliyor.",
  "Hesap makinesi bozuldu, herkesin hesabı 3 lira çıkıyor.",
  "Bir müşteri evlenme teklifi için yüzüğü tatlıya sakladı; hangi tatlı olduğu unutuldu."
];
export const KALK = [
  "Buzda yürümeye çalışan penguen", "Kapıda kalmış Ra", "Mama kabı boşalmış Luna", "Garsona el sallayıp görülmeyen müşteri", "Arı kovalayan biri", "Ağır bavulla merdiven çıkmak", "Selfie çekerken donup kalan turist",
  "Opera söyleyen aşçı", "Sabah alarmıyla kavga eden insan", "Rüzgârda şemsiye tutmak", "Çok acı biber yemiş biri", "Halter kaldıran karınca", "Dar pantolonla oturmaya çalışmak", "Yılbaşı ağacı süslerken dolanmak",
  "Uyuyan bebek fil", "Maç spikeri gibi masadaki tabağı anlatmak", "Robot garson", "Slow motion kadeh kaldırmak", "Görünmez köpek gezdirmek", "Kargoyu heyecanla açmak"
];
export const ZIHIN = [
  { q: "1, 2, 3: birini seçin.", s: ["1", "2", "3"] },
  { q: "Bir renk.", s: ["Kırmızı", "Mavi", "Yeşil", "Sarı"] },
  { q: "Bir mevsim.", s: ["İlkbahar", "Yaz", "Sonbahar", "Kış"] },
  { q: "1'den 7'ye bir sayı.", s: ["1", "2", "3", "4", "5", "6", "7"] },
  { q: "Bir meyve." }, { q: "Bir hayvan." }, { q: "Bir şehir." }, { q: "Evdeki bir eşya." },
  { q: "Tatile gidince ilk yapılacak şey." }, { q: "İkinizi anlatan tek kelime." }
];
