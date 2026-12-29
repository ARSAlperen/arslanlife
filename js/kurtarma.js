// Mutfak kazalarının hazır cevapları. Hem kurtarma hattı (js/ocakbasi.js) hem JARVIS buradan okur.
import { katla } from "./mikro.js?v=9.48.10";

// Sık kazaların cevabı hazırdır: ocak başında internet ve kota beklenmez.
const KURTAR = [
  [/(yag|tava|ocak).*(alev|tutustu|yaniyor)|alev al|yangin/, "Önce ocağı kapat", ["Üstüne ASLA su dökme.", "Metal kapakla ya da fırın tepsisiyle üstünü kapat, havasız kalsın.", "Sönmüyorsa mutfaktan çık, kapıyı kapat, 112'yi ara."]],
  [/bozuk|kokmus|eksimis et|kuflen|kuflu/, "Bunu kurtarma, at", ["Kokusu ya da rengi bozulan et, balık, süt ürünü pişirince de güvenli olmaz.", "Küflü yumuşak yiyeceğin küfsüz yerini de yeme.", "Değdiği tahtayı ve bıçağı sıcak sabunlu suyla yıka."]],
  [/dib(i|ini)? ?tut|altini? tut|yandi|yanik/, "Tencereyi hemen ocaktan al", ["Karıştırma, dibini kazıma.", "Üstte kalan temiz kısmı başka bir kaba al.", "Tadına bak. Yanık tadı geçmişse kurtulmaz, geçmemişse biraz su ya da salçayla sürdür.", "Tencereye su ve bir kaşık karbonat koy, kaynat; dibi kolay çıkar."]],
  [/tuzlu|tuzu (cok|fazla)|cok tuz/, "Tuz geri çıkmaz, seyreltilir", ["Sulu yemekse sıcak su ekle, birkaç dakika kaynat.", "Pilav ya da makarnaysa tuzsuz bir parça daha haşla, karıştır.", "Yanına uyuyorsa yoğurt ya da birkaç damla limon tuzu geriye iter.", "Sofrada tuzsuz ekmek ve salatayla ver."]],
  [/lapa/, "Pilavı daha fazla karıştırma", ["Kapağı aç, altını kapat, 10 dakika buharı çıksın.", "Kapakla tencere arasına kuru bir havlu koy.", "Hâlâ lapaysa tepsiye yay, 150 derece fırında 8 dakika tut.", "Olmadıysa yoğurtlu çorba ya da köfte harcı olur, atma."]],
  [/cig kal|ici cig|pismedi|pismemis|diri kal/, "Pişirmeye devam, acele yok", ["Et ve tavuğu dilimle, az suyla kapağı kapalı yeniden pişir; tavuğun içi pembe kalmasın.", "Pilav diriyse yarım bardak sıcak su gezdir, kapağı kapalı 5 dakika daha tut.", "Kekin içi ıslaksa üstünü folyoyla ört, 150 derecede 10 dakika daha pişir."]],
  [/sulu|suyu cok|cok su|koyulas/, "Kapağı aç, suyu uçsun", ["Orta ateşte, kapaksız 5 dakika kaynat.", "Yetmezse bir tatlı kaşığı nişastayı SOĞUK suda ez, yavaşça ekle.", "Çorbaysa bir haşlanmış patatesi ezip kat."]],
  [/koyu ol|cok koyu|kati ol/, "Sıcak suyla aç", ["Azar azar sıcak su ya da et suyu ekle, her seferinde karıştır.", "Tuzuna yeniden bak."]],
  [/\baci(li)?\b|aci ol|biber(i)? (cok|fazla)/, "Acıyı süt ürünü alır", ["Yanına ya da uyuyorsa içine yoğurt, krema koy.", "Domates ya da patates ekleyip çoğalt.", "Bir çimdik şeker keskinliği azaltır. Su içmek acıyı geçirmez, ayran iyi gelir."]],
  [/yagli|yagi (cok|fazla)/, "Yağ üstte toplanır, al", ["Ocağı kapat, 5 dakika bekle, üstteki yağı kaşıkla al.", "Kalanını kâğıt havluyu yüzeye değdirip çek.", "Birkaç damla limon ağırlığını kırar."]],
  [/eksi ol|cok eksi|limon(u)? (cok|fazla)/, "Ekşiyi tatlı ve yağ dengeler", ["Bir çimdik şeker ekle, karıştır, tadına bak.", "Domatesli yemekse rendelenmiş havuç da olur.", "Biraz tereyağı ya da yoğurt yumuşatır."]],
  [/tatli ol|cok tatli|sekeri (cok|fazla)/, "Birkaç damla limon", ["Limon ya da sirke tatlıyı geri çeker.", "Bir çimdik tuz da işe yarar.", "Tatlıysa yanına şekersiz yoğurt ya da kaymak koy."]],
  [/kesildi|kesti|mayonez|besamel|topak/, "Sosu ocaktan al", ["Topaklandıysa blenderdan geçir ya da süz.", "Mayonez kesildiyse temiz kapta bir yumurta sarısına kesileni damla damla yedir.", "Yoğurtlu sos kesildiyse bir kaşık nişastayı soğuk suda ezip karıştırarak ekle, kaynatma."]],
  [/hamur.*(civik|yapis)|civik/, "Unu azar azar ekle", ["Birer kaşık un ekle, her seferinde yoğur.", "Elini hafif yağla, hamuru 10 dakika dinlendir; un suyu çeker."]],
  [/hamur.*(sert|kati|kabarma)|kabarma(di|yor)/, "Sıcak ve ıslak ortam ver", ["Sertse elini ıslatarak yoğur, suyu birden dökme.", "Kabarmadıysa kapalı fırına bir kap sıcak suyla koy, 30 dakika bekle.", "Hiç kıpırdamıyorsa maya ölmüştür; ince açıp gözleme yap."]],
  [/kek.*(cok|coktu)|coktu/, "Fırının kapağını kapat", ["Üstünü folyoyla ört, 160 derecede 10 dakika daha tut, kürdanla bak.", "Çökük yeri krema ve meyveyle doldur, kimse anlamaz."]],
  [/kuru (ol|kal)|kurudu/, "Nemi geri ver", ["Etse dilimle, sıcak et suyunda 2 dakika beklet.", "Kekse ılık süt ya da şerbet gezdir, üstünü ört.", "Pilavsa birkaç kaşık sıcak su serp, kapağını kapat."]],
  [/sert (ol|kal)|sertlesti|lastik/, "Et ya zaman ister ya ince kesim", ["Az sıcak suyla kapağı kapalı, kısık ateşte yarım saat daha pişir.", "Biftekse lifine dik, incecik dilimle ve sosla."]],
  [/tatsiz|yavan|lezzetsiz/, "Eksik olan genelde ekşi", ["Önce birkaç damla limon dene, sonra bir çimdik tuz.", "Tereyağında kırmızı biber yakıp üstüne gezdir."]]
];
export const kurtarBul = (metin) => { const t = katla(metin); const x = t && KURTAR.find(([re]) => re.test(t)); return x ? { baslik: x[1], adimlar: x[2] } : null; };
// JARVIS'e yazılınca da aynı cevap kullanılır; mutfak sözü geçmeyen cümlede susar.
export const kurtarSozu = (soru) => { const k = /yemek|pilav|corba|sos|hamur|kek|et\b|tavuk|tencere|tava|dibi|tuzlu|lapa|makarna|sulu oldu/.test(katla(soru)) ? kurtarBul(soru) : null; return k ? `${k.baslik}. ${k.adimlar.join(" ")}` : ""; };
