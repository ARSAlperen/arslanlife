// Luna ve Ra'nın ağzı: hazır sözler, atışmalar ve gerçek veriden kurulan yardımcı sözler. Hiçbir modülü içe aktarmaz.
// Luna gerçek veriyle konuşur. Ra'nın cihazlarda kaydı yoktur, kendisi hakkında ölçüm uydurmaz; yalnız yorum yapar.
export const KEDI = {
  luna: { ad: "Luna", yuz: "luna-tostum", huy: "siyah beyaz, mağrur, düzen sever, ev işlerini takip eden, mama düşkünü" },
  ra: { ad: "Ra", yuz: "ra-otur", huy: "dumanlı gri, yeşil gözlü, huysuz yorumcu, yaramaz, her şeye burun kıvıran ama evdekileri seven" }
};

// Yaramazlık anlarının sözleri; anahtar, js/ev-cizim.js içindeki OLAY kimliğidir.
export const OLAY_SOZ = {
  pervaz: ["Buradan bütün ev görünüyor. Hepiniz denetim altındasınız.", "En yüksek yer benim. Tapusu yok ama kimse itiraz etmedi.", "Aşağıdakilere bakıyorum. Beğenmedim."],
  tuvalet: ["Meşgul. Kapıyı kapatın.", "Bu evin tek kapısız banyosu bana denk geldi.", "Az önce gerçekten buradaydım. Makine beni ihbar etmiş."],
  kupa: ["Kupaların arasından geçiyorum. Hiçbirini devirmedim. Henüz.", "Bu parlak şeyleri sen kazandın, rafı ben koruyorum.", "Bir kupa daha gelirse bana yer kalmaz. Yine de getir."],
  minder: ["Bu minder benim şeklimi aldı. Artık geri vermem.", "Meşgulüm. Duruyorum.", "Beş dakika dinleneyim, akşama kadar sürer."],
  berjer: ["Bu koltuk okumak içinmiş. Ben kapağını okudum, yeter.", "Kitap ayracı benim. Yerimden kalkarsam sayfa kaybolur.", "Lambayı açık bırakın, tüylerim güzel görünüyor."],
  tezgah: ["Tadına baktım, tuzu eksik.", "Tezgâha çıkmadım. Tezgâh altıma geldi.", "Kapağı ben açmadım. Rüzgâr. Evin içinde. Olur öyle."],
  koltuk: ["Koltuğun ortası benim, kenarları sizin. Anlaştık.", "Kumandanın üstünde oturuyorum. Kanalı ben seçiyorum.", "Yer açmam. Yanıma sığın."],
  klavye: ["Senin yerine bir mail attım: ggggggghjk. Gayet net oldu.", "Klavye sıcak. Toplantı bekleyebilir.", "Üç iş kapattım, ikisi bilgisayarın kendisi."],
  yatak: ["Yatağın tam ortası. Hesapladım.", "Beş dakika daha. Sonra beş dakika daha.", "Yastık senin sanıyorsun. Ne tatlı."],
  kutu: ["İçindeki pahalı şeyi boş verin, kutusu harika.", "Burada değilim. Kutuyu boş sayın.", "Kargoyu teslim aldım. Kutu bende kalıyor."],
  yumak: ["Bu ip bana baktı. O başlattı.", "Yumağı açtım. Kimse bana nasıl toplanır demedi.", "Spor yapıyorum. Ağırlık yerine ip çalışıyorum."],
  otur: ["Bakıyorum. Yargılamıyorum demiyorum.", "Beni mi çağırdın? Duymadım. Duydum da duymadım.", "Bugün kimseye tırmık atmadım. Gün daha bitmedi."],
  bardak: ["Bardak kendi düştü. Ben sadece ittim.", "Yer çekimini kontrol ettim. Çalışıyor.", "O kupayı sevmiyordun zaten. Ben anlarım."],
  supurge: ["Şoför yok, fren yok. En sevdiğim araç.", "Süpürgeye bindim. Salon turu beş mama.", "Trafik yoğun. Koltuğun oradan dolanıyorum."],
  pusu: ["Şşş. Ayak bileğini bekliyorum.", "Beni görmedin. Ben seni gördüm.", "Pusudayım. Belli etme."],
  dolap: ["Işığı yanıyor mu diye bakıyordum. Bir de peynire.", "Buzdolabını dinledim. Beni çağırıyor.", "Gece atıştırması yapan tek ben değilim, isim vermeyeyim."],
  yayil: ["Uyumuyorum. Gözlerimi dinlendiriyorum, içten.", "Alarmı ben kapattım. Gürültü yapıyordu.", "Dünya dönmeye devam etsin, ben buradayım."],
  hakem: ["Duruşun bozuk. Benimki doğuştan.", "Ağırlığı kaldırıp yine yerine koyuyorsun. Neden?", "Bir tekrar daha. Ben sayıyorum: üç, üç, üç."],
  kilim: ["Kilimin deseni bana göre seçilmiş belli.", "Üst raftaki kitabı istiyorum. Okumayacağım, iteceğim.", "Burası sessiz bölüm. Ben de sessizim, şimdilik."],
  saksi: ["Bitkiyi biraz eğdim. Işığı böyle daha iyi alıyor.", "Toprak halıya yakışmış.", "Yaprağından bir tattım. Salata işte."],
  tuvaletkagidi: ["Kâğıdı saydım. Yetmiş iki yaprakmış.", "Evi süsledim. Teşekküre gerek yok.", "Ucunu buldum, gerisi kendi geldi."],
  kovala: ["Koş koş koş! Neden koştuğumu bilmiyorum!", "Önümden çekilin, acil bir işim yok ama acil!", "Gece antrenmanı başladı!"],
  mamabekle: ["Kaba bakıyorum. Yine bakıyorum. Hâlâ bakıyorum.", "Saate gerek yok. Karnım kuruyor saati.", "Dibi görünüyor. Dibi görünen kap boştur."],
  battaniye: ["Elektrikler gitmedi, biz söndürdük. Atmosfer.", "Korkmuyoruz. Battaniye tesadüfen üstümüze geldi.", "Gök gürledi. Ra yaptı sandım.", "Mum yaktık. Mumu yaktınız. Neyse, sıcak oldu."],
  uyku: ["Şşş. Ev uyuyor.", "Işıklar söndü, nöbet bende. Gözüm kapalı nöbet."],
  kar: ["Beyaz şeyler düşüyor. Hepsini yakalayamam ama deneyeceğim.", "Dışarısı soğuk, ben pencerenin doğru tarafındayım.", "Kar tanelerini saydım. Çok."]
};
export const KEDI_ATISMA = [
  [["luna", "Ra, sen bu evde ne iş yapıyorsun?"], ["ra", "Yönetim kurulu üyesiyim. Toplantılara katılmam."]],
  [["ra", "Mamamı sen mi yedin?"], ["luna", "Kapta isim yazmıyordu."], ["ra", "Benim suratım yazıyordu."]],
  [["luna", "Bugün yaramazlık yok, söz ver."], ["ra", "Söz. Bugün derken hangi günü kastediyoruz?"]],
  [["ra", "Koltuk benim."], ["luna", "Gündüz benim, gece senin, güneş geldiğinde yine benim."]],
  [["luna", "Kum kabını hiç kullanmıyorsun."], ["ra", "O makine bana bakıyor. Ben de ona bakıyorum. Mesafeliyiz."]],
  [["ra", "Süpürge bana yan baktı."], ["luna", "Gözü yok onun."], ["ra", "İşte bu yüzden güvenmiyorum."]],
  [["ra", "Dün gece saat üçte koştum."], ["luna", "Neden?"], ["ra", "Saat üçtü."]],
  [["luna", "Bıyıkların eğri."], ["ra", "Bıyıklarım sanat."]],
  [["ra", "Bu ikisi neden sürekli o küçük ekrana bakıyor?"], ["luna", "Biz oradayız da ondan."], ["ra", "O zaman haklılar."]],
  [["luna", "JARVIS mi daha akıllı, biz mi?"], ["ra", "O gece uyumuyor. Akıllı olan uyur."]],
  [["ra", "Pencereden bir kuş gördüm."], ["luna", "Yakaladın mı?"], ["ra", "Cam beni durdurdu. Şanslıydı."]],
  [["luna", "Yıkandın mı bugün?"], ["ra", "İki kere. Birincisini beğenmedim."]],
  [["ra", "Ben bu evin huzuruyum."], ["luna", "Az önce perdeden sarkıyordun."], ["ra", "Huzurla sarkıyordum."]],
  [["luna", "Kapı kapalıysa ne yaparız?"], ["ra", "Açtırırız."], ["luna", "Açılınca?"], ["ra", "Girmeyiz."]],
  [["ra", "Bugün moralim bozuk."], ["luna", "Neyin var?"], ["ra", "Hiçbir şeyim. Kapta."]],
  [["luna", "Alarm çaldı, kimse kalkmadı."], ["ra", "Yüzlerine oturayım mı?"], ["luna", "Nazikçe."]],
  [["ra", "Kim daha çok seviliyor?"], ["luna", "Eşitiz."], ["ra", "Yani ben."]],
  [["luna", "Ev temiz, herkes sakin."], ["ra", "Saklıyorlar bir şey."]],
  [["ra", "Kargo geldi mi?"], ["luna", "Sana bir şey yok."], ["ra", "Kutu var ya."]]
];

// Özel günlerin sözleri; anahtar ozelGun() içindeki süsün adıdır.
const GUN_SOZ = {
  agac: [["ra", "Bu ağacı benim için kurmuşsunuz. Topları tek tek deneyeceğim."], ["luna", "Hediyelerin kutuları benim, içleri sizin. Her yıl böyle."]],
  fisek: [["ra", "Dışarısı patlıyor. Ben koltuğun altından kutluyorum."]],
  bayrak: [["luna", "Bayrağı astık. Bugün pencereye iki kere çıktım, özel gün."]],
  balon: [["ra", "Balonlara dokunmadım. Henüz."], ["luna", "Bugün herkes güler yüzlü. Mama da ona göre olsun."]],
  kalp: [["luna", "Bugün aşk günüymüş. Kucak sırası bende başlıyor."]],
  cicek: [["ra", "Çiçekler gelmiş. Tadına bakmayacağım. Söz vermedim."]]
};
const sayiTr = (n, k = 0) => (Math.round(n * 10 ** k) / 10 ** k).toLocaleString("tr-TR");
// Gerçek olgulardan yardımcı sözler: { kim, soz, d?, i?, onem }. Önemi yüksek olan daha önce ve daha sık söylenir.
export function yardimSozleri(o) {
  const l = [], ek = (onem, kim, soz, d, i) => l.push({ onem, kim, soz, d, i }), s = o.saat, gunduz = s >= 9 && s < 22;
  if (o.kus) ek(10, "luna", `${o.kus > 1 ? "İki gündür yoksun. Sana sırtımı dönüyorum, bunu bil." : "Yumuşamadım. Biraz yumuşadım. Bir kere daha dokun."}`);
  if (o.calinti) ek(8, "ra", "Yerde sürünen bir iş buldum, ağzımda duruyor. Dokun da bakalım.", "🐾 Ne getirmişsin?", "kkPanel('calinti')");
  if (o.mac) (o.mac.durum === "once"
    ? [["luna", `Bu akşam ${o.mac.rakip} maçı var, saat ${o.mac.saat}. Atkımı kendim bağladım.`], ["ra", "Sarı benim, lacivert de benim. Koltuğun ortası zaten benim."], ["luna", "Perde indi, çerezler tezgâhta. Bir kısmı tezgâhta."]]
    : [["ra", "Topu gördüm. Yeşilin üstünde kaçıyor. Birazdan perdeye atlayacağım."], ["luna", "Hakem bana bakmadı. Bu maçı protesto ediyorum, ama izleyerek."], ["ra", "Bağırmayın. Tamam, gol olursa bağırın."]]
  ).forEach(([kim, soz]) => ek(7, kim, soz));
  (GUN_SOZ[o.gun] || []).forEach(([kim, soz]) => ek(7, kim, soz));
  if (o.geceEs) ek(10, "luna", `${o.es} iyi geceler dedi, kendi ışığını söndürdü. Sen de deyince bütün ev birlikte sönecek.`, "🌙 İyi geceler", "yuUyku()");
  if (o.kacak) ek(9, "luna", "Ra bugün ortada yok. Aşağıdaki kutulardan birinin arkasından hışırtı geliyor. Ben bir şey demedim.");
  if (o.sepet) ek(8, "luna", `Çatıdan sepet indi. ${o.es} bir şey koymuş, kokladım, mama değil.`, "🧺 Sepete bak", "kkPanel('sepet')");
  if (o.dubSira) ek(7, "luna", o.dubSira === "gul" ? `Dublajda iki söz de açıldı. ${o.es} ne yazmış, bir bak.` : `${o.es} günün karesine bir söz yazmış ama göstermiyor. Önce sen yazacakmışsın.`, "🎙️ Dublaj", "kkPanel('dublaj')");
  if (o.dava) ek(7, "ra", `Bir iş ${o.dava} gündür bekliyor. Dava açtım. Avukatı Luna, hâkim sensin.`, "⚖️ Duruşmaya gir", "kkPanel('mahkeme')");
  if (o.atisma) ek(5, "ra", `Luna'yla kavga ettik. ${o.es} tarafını seçti. Sen de seç, doğru olanı seç.`, "🥊 Kim haklı?", "kkPanel('atisma')");
  if (o.koku) ek(4, "ra", `Bacadan ${o.koku} kokusu yükseliyor. Kapağı ben açmadım, ama açabilirim.`);
  if (o.fal && s >= 9 && s < 22) ek(3, "luna", "Kahve fincanını getir, patimi sokayım. Geleceğini gördüm, biraz köpüklü.", "☕ Falıma bak", "kkPanel('fal')");
  if (o.dubBos && !o.dubSira && s >= 12) ek(3, "luna", "Bugünkü karenin balonu boş. Benim ağzımdan konuş, ama akıllıca olsun.", "🎙️ Seslendir", "kkPanel('dublaj')");
  if (o.lunaUyari) ek(9, "luna", `${o.lunaUyari}. Bugün düzelmezse veterinere danışın.`, "Ayrıntıya bak", "openApp('akilliev')");
  if (o.evAcil) ek(8, "luna", `Evden haber: ${o.evAcil}.`, "Bakalım", "openApp('akilliev')");
  if (o.kapakYeni) ek(9, "ra", "Bahçedeki kapaktan bir klik sesi geldi. Ben açmadım. Yani… git bak.", "🔓 Kapağa bak", "bodrumDokun()");
  else if (o.kapak === 1 || o.kapak === 2) ek(3, "luna", o.kapak === 1 ? "Bahçedeki kapağın altından tıkırtı geliyor. Bilmiyorum. Bakma bana öyle." : "Kapağın aralığından ışık sızıyor. Çok az kaldı. Neye mi? Hiç.");
  if (o.ziyaretci) ek(6, "luna", "Evin çevresinde biri var. Tanımıyorum. Bir bakıp dokunur musun?");
  if (o.ani) ek(o.aniOnemli ? 9 : 3, "ra", o.ani);
  if (o.sayi) ek(7, "ra", `Yeni sayı çıktı: ${o.sayi}. Kapakta ben varım, gerisi ayrıntı.`, "🗞️ Oku", "sayiAc()");
  if (o.yarimSira) ek(6, "luna", `${o.es} bir balon yazdı, yarısı boş. İçeriğini biliyorum ama söylemem.`, "✍️ Tamamla", "kkPanel('yarimkare')");
  if (o.toz) ek(7, "luna", `Evin havası tozlu, ölçü ${sayiTr(o.toz)}. İki kere hapşırdım, üçüncüsü sana.`, "🌬️ Havaya bak", "openApp('akilliev')");
  if (o.bitki) ek(o.bitkiGec ? 6 : 5, "ra", `${o.bitki} ${o.bitkiGec ? "susuz kalmış, boynunu büktü. Yapraklarını ben ısırmadım" : "bugün su bekliyor. Ben saksıya bakarım, içmem"}.`, "💧 Suladım", "evSula()");
  if (o.mamaAz) ek(8, "luna", "Mama azalıyor. Bunu gülerek söylemiyorum.", "🛒 Listeme bak", "kkPanel('liste')");
  if (o.not) ek(8, "luna", `${o.es} sana not bırakmış. Zarfı ben taşıdım, içini Ra okudu.`, "✉️ Zarfı aç", "kkPanel('evposta')");
  if (o.fatura) ek(7, "luna", `${o.fatura.ad}: ${o.fatura.kalan < 0 ? `${-o.fatura.kalan} gün geçti` : o.fatura.kalan === 0 ? "son gün bugün" : `${o.fatura.kalan} gün kaldı`}. Mama parasından kısmayın.`, "Faturayı aç", "kkPanel('ev')");
  if (o.geciken) ek(6, "ra", `${o.geciken} işin gecikmiş. Ben de hep erteliyorum ama ben kediyim.`, "İşleri göster", "openTasksFromHome()");
  if (gunduz && o.suHedef && o.su < o.suHedef * Math.min(1, (s - 7) / 14) - 300) ek(6, "luna", `Su ${sayiTr(o.su / 1000, 1)} litrede kalmış. Ben kabıma üç kere gittim bugün, sen?`, "💧 500 ml içtim", "kkSu(500)");
  if (s >= 13 && s < 23 && !o.ogun) ek(6, "ra", "Bugün hiç öğün yazmamışsın. Ya aç kaldın ya sakladın.", "🍽️ Öğün ekle", "kkPanel('beslenme')");
  if (s >= 17 && s < 22 && o.ogun && o.proteinAcik > 25) ek(5, "ra", `Proteinde ${sayiTr(o.proteinAcik)} gram açığın var. Tavuk derim. Paylaşırız.`, "🍽️ Öğün ekle", "kkPanel('beslenme')");
  if (o.urun) ek(4, "luna", `Alışverişte ${o.urun} ürün var${o.urunAd ? `, başta ${o.urunAd}` : ""}. Mama yoksa o liste eksiktir.`, "🛒 Listeyi aç", "kkPanel('liste')");
  if (o.isSayi) ek(4, "luna", `Bugün ${o.isSayi} işin var. Ben birini sahipleneyim: uyumak.`, "İşlerimi göster", "openTasksFromHome()");
  if (o.etkinlik) ek(4, "ra", `${o.etkinlik.ne}: ${o.etkinlik.ad}. Beni de götürün. Ya da götürmeyin, taşıma kutusunu sevmem.`, "Aç", "openApp('etkinlik')");
  if (o.yagmur) ek(5, "luna", `${o.yagmur} Şemsiye al, ıslak kucak istemem.`, "Havaya bak", "openApp('hava')");
  if (o.hava?.kar) ek(5, "ra", `Kar yağıyor, ${o.hava.derece} derece. Ben çıkmam, sen çıkacaksan atkını al.`, "Havaya bak", "openApp('hava')");
  else if (o.hava?.derece <= 3) ek(3, "luna", `Dışarısı ${o.hava.derece} derece. Kaloriferin üstü dolu, sıraya gir.`);
  else if (o.hava?.derece >= 31) ek(3, "ra", `Dışarısı ${o.hava.derece} derece. Fayansın üstünde yer var, gel uzan.`);
  if (o.sporBitti) ek(3, "ra", "Bugünkü sporu yapmışsın. Ben de esnedim, ödeştik.");
  else if (o.sporAd && s < 21) ek(4, "luna", `Bugün ${o.sporAd} var. Sen kaldır, ben sayarım.`, "🏋️ Spora bak", "openApp('spor')");
  if (o.supurge) ek(6, "ra", "Süpürge işe çıktı. Ben de üstüne çıktım.", "Evi gör", "openApp('akilliev')");
  if (o.lunaKilo) ek(2, "luna", `${sayiTr(o.lunaKilo, 1)} kiloyum. Bu kilo değil, karizma.`);
  if (o.film && s >= 18) ek(3, "ra", `Bu akşam ${o.film} izleyelim. Kucak dolu olacak, haberiniz olsun.`, "🎬 Bu akşam", "aksamAc()");
  if (o.kitap && s >= 20) ek(2, "luna", `${o.kitap} yarım kalmış. Aç, ben tam sayfanın üstüne otururum.`, "📚 Kitaplık", "openApp('kitap')");
  if (s >= 23 || s < 5) ek(5, "luna", "Saat geç oldu. Işığı kapat, yatağın ortası zaten dolu.");
  if (s >= 5 && s < 9) ek(3, "ra", "Günaydın. Bir saattir uyanık olduğumu yüzüne bakarak belli ediyordum.");
  return l.sort((a, b) => b.onem - a.onem);
}

// Günde bir kez taze sözler: isteğe yalnız hava, gün ve evdeki genel durum girer; sağlık, para ve isim girmez.
export const kediIstem = (o) => `İki ev kedisi bir çiftin telefonundaki ana ekranda yaşıyor ve konuşuyor. Luna: ${KEDI.luna.huy}. Ra: ${KEDI.ra.huy}.
BUGÜN: ${o.gunAd}, hava ${o.havaSoz || "bilinmiyor"}.
Türkçe, sıcak, komik, kedi gözünden ve kısa sözler yaz. Kelime oyunu doğal olsun, aynı kalıbı tekrarlama. Sayı, olay ve haber uydurma; sağlık, aile kurma, çocuk, para ve kilo hakkında şaka yapma; kimseyi kırma, isim kullanma.
SADECE JSON: {"luna":["en çok 14 kelimelik 9 söz"],"ra":["9 söz"],"atisma":[[["luna","..."],["ra","..."]], "6 kısa karşılıklı konuşma, 2-3 satır"]}`;
export function kediCevap(r) {
  const temiz = (s) => String(s || "").replace(/\s+/g, " ").trim(), uygun = (s) => s.length > 4 && s.length <= 130;
  const l = ["luna", "ra"].flatMap(kim => (Array.isArray(r?.[kim]) ? r[kim] : []).map(temiz).filter(uygun).slice(0, 12).map(soz => ({ kim, soz })));
  const at = (Array.isArray(r?.atisma) ? r.atisma : []).filter(Array.isArray).map(a => a.filter(x => Array.isArray(x) && KEDI[x[0]] && uygun(temiz(x[1]))).map(x => [x[0], temiz(x[1])])).filter(a => a.length > 1 && a.length < 5).slice(0, 8);
  return l.length + at.length ? { l, at } : null;
}
