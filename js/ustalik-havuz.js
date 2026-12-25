// Ayın ustalığı için hazır beceriler. Hepsi evde, birlikte ve ucuza öğrenilir; dördüncü akşam küçük bir finaldir.
// rol: o akşam iki kişinin farklı denediği şey; akşamdan akşama yer değiştirir. ara: video sitesinde aranan söz.
const B = (id, ikon, ad, alt, gerek, rol, aksamlar) => ({ id, ikon, ad, alt, gerek, rol, aksamlar: aksamlar.map(([baslik, ara, dene]) => ({ baslik, ara, dene })) });
export const HAVUZ = [
  B("kahve", "☕", "Köpüklü kahve sanatı", "Fincanın üstüne kalp ve yaprak", "Süt, kahve, süt köpürtücü ya da kavanoz", ["kalp", "yaprak"], [
    ["Süt köpüğü", "evde süt köpürtme latte", "Sütü elinizi yakmayacak kadar ısıtın, büyük baloncuk kalmayana dek köpürtün."],
    ["İlk şekil", "latte art kalp yapımı", "Bardağı eğin, köpüğü ortaya yakından dökün, sonunda ileri çekin."],
    ["İkinci şekil", "latte art yaprak yapımı", "Dökerken bileğinizi hafifçe sağa sola sallayın."],
    ["Final", "latte art", "Birbirinize birer kahve yapın. Hangisini kimin yaptığını bakarak bulun."]]),
  B("dans", "💃", "Salonda bir dans", "Bir şarkının tamamını dans etmek", "Boş bir halı, sevdiğiniz bir şarkı", ["yöneten", "eşlik eden"], [
    ["Temel adım", "yavaş dans temel adımlar", "Müziksiz sayarak başlayın, sonra aynı adımı şarkıyla yapın."],
    ["Dönüş", "çift dansı dönüş dersi", "Tek bir dönüş ekleyin, acele etmeden on kez deneyin."],
    ["Şarkıyla", "ilk dans koreografi kolay", "Şarkının girişine iki hareket seçip birleştirin."],
    ["Final", "çift dansı", "Işığı kısın, telefonu bir köşeye koyup şarkının tamamını çekin."]]),
  B("gece", "🌙", "Gece fotoğrafı", "Karanlıkta net ve güzel kareler", "Telefonlarınız, dayayacak bir yer", ["fotoğrafçı", "model"], [
    ["Pencereden", "iphone gece modu fotoğraf", "Telefonu sabit bir yere dayayın, aynı kareyi üç farklı sürede çekin."],
    ["Tek ışık", "tek ışıkla portre fotoğraf", "Odayı karartın, tek lambayla birbirinizin yüzünü yandan aydınlatın."],
    ["Işıkla yazı", "ışıkla boyama uzun pozlama telefon", "Uzun pozlamada el feneriyle havaya bir harf çizin."],
    ["Final", "gece şehir fotoğrafı telefon", "Kısa bir akşam yürüyüşü yapın, ikiniz de en iyi tek kareyi seçin."]]),
  B("origami", "🦢", "Kâğıt katlama", "Bir kare kâğıttan turna", "Kare kesilmiş kâğıtlar", ["turna", "kurbağa"], [
    ["İlk katlar", "origami başlangıç temel katlar", "Vadi ve dağ katını öğrenin, basit bir tekne yapın."],
    ["Zıplayan kurbağa", "origami zıplayan kurbağa", "İkiniz de katlayın, hangisi daha uzağa zıplıyor bakın."],
    ["Turna", "origami turna yapımı", "Videoyu her katta durdurun, ilk turna eğri olabilir."],
    ["Final", "origami turna", "Videoya bakmadan birer turna katlayıp evde bir yere asın."]]),
  B("portre", "✏️", "Yüz çizmek", "Birbirinizi tanınacak kadar çizmek", "Kâğıt, kurşun kalem, silgi", ["çizen", "poz veren"], [
    ["Bakmadan çiz", "blind contour drawing", "Kâğıda bakmadan birbirinizin yüzünü tek çizgiyle çizin. Komik olacak."],
    ["Oranlar", "yüz çizimi oranlar kolay", "Gözler başın tam ortasında durur. Ölçerek bir yüz kurun."],
    ["Gözler", "göz çizimi kolay adım adım", "Yalnız birbirinizin gözünü çizin, on beş dakika."],
    ["Final", "portre çizimi yeni başlayan", "Aynı anda birbirinizi çizin, ilk akşamın çizimiyle yan yana koyun."]]),
  B("yazi", "🖋️", "Güzel yazı", "Bir kartı elle yazacak kadar", "Fırça uçlu kalem ya da iki kurşun kalem", ["kalın çizgi", "ince çizgi"], [
    ["Çizgiler", "brush lettering temel çizgiler", "Aşağı inerken bastırın, yukarı çıkarken hafifletin."],
    ["Harfler", "modern kaligrafi küçük harfler", "Kendi adınızın harflerini onar kez yazın."],
    ["Birleştirme", "modern kaligrafi harf birleştirme", "Birbirinizin adını tek nefeste yazmayı deneyin."],
    ["Final", "elle kart yazma kaligrafi", "Sevdiğiniz birine gerçek bir kart yazıp yollayın."]]),
  B("kart", "🃏", "Kart numarası", "Bir misafiri şaşırtacak tek numara", "Bir deste iskambil", ["sihirbaz", "seyirci"], [
    ["Karıştırma", "kart karıştırma teknikleri", "Desteyi düşürmeden iki farklı yolla karıştırın."],
    ["Kart buldurma", "kolay kart numarası açıklamalı", "Seçilen kartı bulduran en basit numarayı öğrenin."],
    ["Anlatım", "sihirbazlık seyirciyi yanıltma", "Aynı numarayı bir hikâye anlatarak yapın."],
    ["Final", "kart numarası", "Birbirinize ya da bir yakınınıza görüntülü aramada gösterin."]]),
  B("makarna", "🍝", "El yapımı makarna", "Undan tabağa taze makarna", "Un, yumurta, merdane", ["hamur", "sos"], [
    ["Hamur", "ev yapımı makarna hamuru", "Hamuru yoğurun, dinlendirin, elinizle kesip iyice haşlayın."],
    ["İncelik", "merdaneyle makarna açma", "Arkası görünecek kadar ince açıp şerit kesin."],
    ["Şekil", "elde makarna şekilleri kelebek", "Kelebek ve küçük kulak şekillerini deneyin."],
    ["Final", "ev yapımı makarna sos", "Mumlu bir sofra kurun, tabağın her şeyini siz yapmış olun."]]),
  B("isaret", "🤟", "Türk İşaret Dili", "Ses çıkarmadan tanışmak", "Yalnız elleriniz", ["soran", "cevaplayan"], [
    ["Harfler", "türk işaret dili alfabe", "Adınızı harf harf işaretleyin."],
    ["Selam", "türk işaret dili selamlaşma", "Merhaba, teşekkürler, nasılsın. Üçünü bakmadan yapın."],
    ["Günlük sözler", "türk işaret dili günlük kelimeler", "Çay, su, ev, uyku, gel. Bir akşam bunlarla anlaşın."],
    ["Final", "türk işaret dili cümle", "On dakika hiç konuşmadan sofra kurun."]]),
  B("top", "🤹", "Üç top çevirmek", "On saniye boyunca düşürmeden", "Üç küçük top ya da top yapılmış çorap", ["çeviren", "sayan"], [
    ["Tek ve iki top", "jonglörlük 2 top başlangıç", "Topu göz hizasına atın, bir elden öbürüne. Yatağın önünde durun, eğilmezsiniz."],
    ["Üçüncü top", "3 top çevirme jonglörlük", "Üç atış ve dur. Yakalamak değil, düzgün atmak önemli."],
    ["Süre", "3 top çevirme sık yapılan hatalar", "Birbirinizin süresini tutun, rekoru yazın."],
    ["Final", "3 top çevirme", "İkiniz yan yana durup üç topu birlikte çevirin."]]),
  B("yildiz", "🔭", "Gökyüzünü okumak", "Beş takımyıldızı bakınca bilmek", "Açık bir gece, balkon ya da pencere", ["bulan", "anlatan"], [
    ["Yön bulma", "kutup yıldızı nasıl bulunur", "Kuzeyi yıldızdan bulup telefonun pusulasıyla karşılaştırın."],
    ["İki takımyıldız", "takımyıldızlar nasıl bulunur", "Bu ay görünen iki takımyıldızı seçip gökte arayın."],
    ["Hikâyeler", "takımyıldız mitolojisi", "Birer takımyıldızın hikâyesini öğrenip birbirinize anlatın."],
    ["Final", "çıplak gözle gezegen gözlemi", "Işığı az bir yere çıkın, telefonsuz beş takımyıldızı gösterin."]]),
  B("ritim", "🥁", "Vücutla ritim", "Bir şarkıya eliniz ve dizinizle eşlik", "Hiçbir şey", ["tempo", "süsleme"], [
    ["Üç ses", "body percussion başlangıç", "Alkış, diz, parmak. Üç sesle dörtlük bir kalıp kurun."],
    ["İki kişi", "body percussion iki kişi", "Biri tempoyu tutsun, öbürü araya girsin. Sonra değişin."],
    ["Şarkıyla", "bardakla ritim cup song", "Bardaklarla bilinen ritmi öğrenin."],
    ["Final", "cup song", "Sevdiğiniz bir şarkıya baştan sona eşlik edip çekin."]]),
  B("kil", "🏺", "Fırınsız kil", "Kendi yaptığınız bir takı tabağı", "Havada kuruyan kil, su, oklava", ["tabak", "kedi heykeli"], [
    ["Yoğurma", "hava kuruyan kil başlangıç", "Kili ısıtıp çatlamadan bir top ve bir şerit yapın."],
    ["Tabak", "hava kuruyan kil takı tabağı", "Açın, kâsenin içine yatırıp kenarını düzeltin. İki gün kurusun."],
    ["Boya", "hava kuruyan kil boyama akrilik", "Zımparalayıp boyayın."],
    ["Final", "kil kedi heykeli kolay", "Luna ile Ra'nın birer küçük heykelini yapın."]]),
  B("sulu", "🎨", "Sulu boya manzara", "Üç renkle bir gün batımı", "Sulu boya, kalın kâğıt, iki bardak su", ["gökyüzü", "ön plan"], [
    ["Su ve renk", "sulu boya yeni başlayan teknikler", "Islak kâğıtta iki rengin birbirine akmasını izleyin."],
    ["Gökyüzü", "sulu boya gün batımı kolay", "Üç renkle gökyüzü yapın, kurumadan ellemeyin."],
    ["Ağaçlar", "sulu boya ağaç silüeti", "Kuru gökyüzünün önüne koyu ağaçlar ekleyin."],
    ["Final", "sulu boya manzara", "Tek kâğıdı ikiye bölmeden birlikte boyayın."]])
];
