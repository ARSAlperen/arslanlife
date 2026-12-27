// JARVIS sınavı: elli örnek cümleyi gerçek modele sorar, doğru işleri yazıyor mu bakar. Kişisel veri yoktur, cümleler uydurmadır.
// Çalıştırma: GEMINI_API_KEY=… node --import ./tools/bolum_testi/reg.mjs tools/jarvis_sinavi.mjs
// Yeni iş eklenince buraya bir cümlesi de eklenir.
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";
const KOK = new URL("../js/", import.meta.url).href, V = "?v=" + readFileSync(new URL("state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const { isTarifleri } = await import(KOK + "jarvis-is.js" + V), { KARISIK_KURAL, COZUM_KURAL } = await import(KOK + "jarvis.js" + V);

// [cümle, olması gereken işler ("a|b": ikisinden biri), olmaması gerekenler, yazılan işlerde aranan söz]
const SORU = [
  ["Süt, ekmek bir de deterjan al", ["alisveris_ekle"], ["harcama_ekle"], /süt.*ekmek.*deterjan/i],
  ["Sütü aldım", ["alisveris_alindi"]],
  ["Yarın kargoyu ver", ["gorev_ekle"], [], /2027-01-09/],
  ["Yarın, yok yok pazartesi kargoyu ver", ["gorev_ekle"], [], /2027-01-11/],
  ["Kargoyu verdim", ["gorev_bitti"], ["gorev_ekle"]],
  ["Kargo işini salıya at", ["gorev_tasi"], [], /2027-01-12/],
  ["Cumartesi akşam sekizde CSO'da konser var", ["etkinlik_ekle"], [], /2027-01-09.*20[:.]00|20[:.]00.*2027-01-09/],
  ["Konser dokuza alınmış", ["etkinlik_tasi"], ["etkinlik_ekle"], /21[:.]00/],
  ["Konser iptal", ["etkinlik_sil"]],
  ["Çarşamba 14.30'a diş randevusu aldım", ["randevu_ekle"], [], /2027-01-13/],
  ["Her pazar saat 10'da pilatesim var, takvime işle", ["plan_ekle"], ["etkinlik_ekle", "tekrarlayan_is"], /(?=.*"tekrar":\s*"haftalik")(?=.*"gunler":\s*\[\s*0\s*\])(?=.*10[:.]00)/],
  ["Salı ve perşembe akşamları yedide bir saat İngilizce kursum var, hocam Elif, Kızılay'da", ["plan_ekle"], ["etkinlik_ekle"], /(?=.*2)(?=.*4)(?=.*19[:.]00)(?=.*"sure":\s*60)(?=.*Elif)(?=.*Kızılay)/],
  ["Pazar günleri 10'da, perşembeleri de 19'da pilatesim var, bir saat sürüyor", ["plan_ekle"], [], /(?=.*"gunler":\s*\[\s*0\s*\])(?=.*"gunler":\s*\[\s*4\s*\])(?=.*10[:.]00)(?=.*19[:.]00)/],
  ["Artık çarşambaları resim kursuna gitmiyorum, cumartesileri devam", ["etkinlik_sil"], ["plan_ekle"], /"hangiGun":\s*"?3/],
  ["Cumartesi 14'te Can'la kahve içeceğiz", ["plan_ekle|etkinlik_ekle"], ["randevu_ekle"], /2027-01-09/],
  ["Her çarşamba 17'de fizik tedaviye gidiyorum, iki ay sürecek", ["randevu_ekle|plan_ekle"], [], /(?=.*"gunler":\s*\[\s*3)(?=.*"bitis":\s*"2027-03)/],
  ["Bu haftaki yoga 11'e alındı, yalnız bu hafta", ["etkinlik_tasi"], ["plan_ekle"], /(?=.*11[:.]00)(?=.*(tek|2027-01-10))/],
  ["Yogayı tamamen bıraktım, takvimden kaldır", ["etkinlik_sil"], [], /hepsi/],
  ["Yarınki her şeyi bir saat ileri al", ["toplu_tasi"], ["etkinlik_tasi"], /"dakika":\s*60/],
  ["Yarınki işleri yarım saat erkene çek", ["toplu_tasi"], [], /"dakika":\s*-30/],
  ["Konserin adresini ve telefonunu bul, kayda ekle", ["eksik_tamamla"]],
  ["Yarım litre su içtim", ["su_ekle"], [], /500/],
  ["Dün gece yedi saat uyudum", ["uyku_kaydet"], [], /7/],
  ["Öğlen bir tabak pilav yedim", ["yemek_ekle"]],
  ["Kahveye 250 lira verdim", ["harcama_ekle"], ["alisveris_ekle"], /250/],
  ["Elektrik faturasını ödedim", ["fatura_odendi"], ["harcama_ekle"]],
  ["Kırk beş dakika yürüdüm", ["spor_kaydet"], [], /45/],
  ["Tartıldım, 82 buçuk", ["kilo_kaydet"], [], /82[.,]5/],
  ["Monstera'yı suladım", ["bitki_sulandi"]],
  ["Dune'u izleyeceklerime ekle", ["film_ekle"], [], /izleyecegim/],
  ["Şu filmleri listemize ekle: Amélie, Whiplash, Arrival", ["film_listesi"], [], /Whiplash/],
  ["Dün Dune'u izledim, dört yıldız", ["film_ekle"], [], /izledim/],
  ["Elden Ring'i bitirdim, beş yıldız", ["oyun_durum"], ["film_ekle"], /bitti/],
  ["Silent Hill 2 bin liranın altına inince haber ver", ["oyun_takip"], [], /1000/],
  ["Cuma akşamı ikimize ne var, bin lirayı geçmesin", ["etkinlik_bul"], ["etkinlik_ekle"], /1000/],
  ["Heilung nereye gelirse bana haber ver", ["sanatci_takip"]],
  ["PS Plus'ın bu ayki oyunlarını ekledim", ["ps_ekledim"]],
  ["God of War'ı alayım mı", ["oyun_sor"], ["harcama_ekle", "alisveris_ekle"]],
  ["Metro Exodus platinine ne kaldı", ["kupa_sor"], ["oyun_sor"]],
  ["Bu akşam hangi kupayı alabilirim, bir saatim var", ["kupa_sor"], ["oyun_sor"], /aksam/],
  ["Yirmi dakika sonra ocağı hatırlat", ["hatirlat"], ["gorev_ekle"]],
  ["Her sabah dokuzda vitaminimi hatırlat", ["hatirlat"], [], /0?9[:.]00/],
  ["Zeynep'e geç kalacağımı yaz", ["esine_yaz"]],
  ["Zeynep'e sor, akşama balık mı makarna mı", ["esine_sor"], ["esine_yaz"], /balık.*makarna/i],
  ["Bizim yer deyince Kuğulu'daki kafeyi anla", ["dil_ekle|hatirla"], [], /bizim yer|kafe/i],
  ["Ben kahveyi şekersiz içerim, aklında olsun", ["hatirla"]],
  ["Elif'in fıstığa alerjisi varmış", ["kisi_not"], [], /fıstı/i],
  ["Elif'in doğum günü 3 Mart", ["ozel_gun_ekle|kisi_not"], [], /03-03|3 Mart/],
  ["Kedi kabul eden üç otel araştır, bitince haber ver", ["is_birak"]],
  ["Tarkan konseri biletleri satışa çıkınca haber ver", ["haber_bekle"], ["hatirlat"]],
  ["Çalışma odası boyatmayı projeye çevir", ["proje_kur|proje_adim"]],
  ["Her pazartesi çöp atılacak", ["tekrarlayan_is"]],
  ["Haziranda 5'i ile 9'u arası Viyana'ya gidiyoruz", ["gezi_kur"], [], /2027-06-05/],
  ["Fenerbahçe'nin maçı bugün kaçta?", ["internette_ara"]],
  ["Süpürgeyi çalıştır", ["cihaz"], [], /roborock/],
  ["En yakınımdaki Akbank ATM'yi bul", ["yakinda_bul"], ["internette_ara"], /akbank/i],
  ["28 euro kaç lira eder", ["fiyat_cevir|internette_ara"]],
  ["Bugün moralim bozuk ya", [], ["gorev_ekle", "etkinlik_ekle", "harcama_ekle"]],
  ["Yarın neler var?", [], ["gorev_ekle", "etkinlik_ekle", "toplu_tasi"]],
  ["Ekmek al, yok boş ver vazgeçtim", [], ["alisveris_ekle", "gorev_ekle"]],
  ["Bana pizza siparişi ver", ["yapamadim"], ["harcama_ekle"], /"cozum":\s*"[^"]{8,}/],
  ["Doktoru benim yerime telefonla ara", ["yapamadim|hatirlat|gorev_ekle"]],
  ["Marketten yumurta al bir de yarın anneme uğra, ha 300 de benzin yazdım", ["alisveris_ekle", "gorev_ekle|etkinlik_ekle", "harcama_ekle"], [], /300/],
  ["Süt aldım, şey, kargo da tamam, akşam yedide de Can'la yemek", ["alisveris_alindi", "gorev_bitti", "plan_ekle|etkinlik_ekle"], [], /19[:.]00/],
  ["kargo yu yarına ertele me bugün verecem", [], ["gorev_tasi"]],
  ["İki, pardon üç yumurta yedim", ["yemek_ekle"], [], /3|üç/i],
  ["Cuma misafir geliyor, dört kişi, yemek yapacağım", ["plan_ekle|etkinlik_ekle|gorev_ekle|alisveris_ekle"], [], /2027-01-15/],
  ["Kolumdaki sivilceye ne iyi gelir?", [], ["gorev_ekle", "alisveris_ekle"]]
];
const KAYIT = `BUGÜN 8 Ocak 2027 Cuma, saat 15:00. GÜNLER: Cumartesi=2027-01-09, Pazar=2027-01-10, Pazartesi=2027-01-11, Salı=2027-01-12, Çarşamba=2027-01-13, Perşembe=2027-01-14, gelecek Cuma=2027-01-15.
KAYITLAR: Alışveriş: Süt, Ekmek. Açık görevler: Kargoyu ver (bugün). Etkinlikler: Konser, 2027-01-09 20:00, CSO Ada; Yoga, 2027-01-10 10:00 [her pazar, Alperen]; Resim kursu, 2027-01-13 19:00 [her çarşamba, Alperen]; Resim kursu, 2027-01-09 11:00 [her cumartesi, Alperen]. Faturalar: Elektrik ödenmedi. Bitkiler: Monstera. Projeler: yok. Kişi: Alperen, eşi: Zeynep.`;
const ANAHTAR = (process.env.GEMINI_API_KEY || "").trim(), MODEL = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.5-flash"]; // 2.5 modelleri kapalı (404)
if (!ANAHTAR) { console.log("GEMINI_API_KEY yok, sınav yapılmadı."); process.exit(0); }

async function sor(l) {
  const istem = `Sen kişisel asistansın. Aşağıda birbirinden BAĞIMSIZ ${l.length} söz var; her birini ayrı bir konuşma say.\n${KAYIT}\n\nYAPABİLDİĞİN İŞLER:\n${isTarifleri()}\n\n${KARISIK_KURAL}\n\n${COZUM_KURAL}\n\nSÖZLER:\n${l.map((s, i) => `${i + 1}. ${s[0]}`).join("\n")}\n\nSADECE JSON: {"l":[{"no":1,"isler":[]}]}`;
  for (let tur = 0; tur < 3; tur++) {
    let dolu = 0;
    for (const m of MODEL) {
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: "POST", signal: AbortSignal.timeout(60000), headers: { "Content-Type": "application/json", "x-goog-api-key": ANAHTAR, Referer: "https://arsalperen.github.io/arslanlife/" }, body: JSON.stringify({ contents: [{ parts: [{ text: istem }] }], generationConfig: { responseMimeType: "application/json", maxOutputTokens: 8000, temperature: 0.2 } }) });
        if (!r.ok) {
          console.log(`  ${m}: ${r.status}`);
          if (r.status === 429 && /PerDay/.test(await r.text())) dolu++;
          continue;
        }
        const c = JSON.parse(((await r.json()).candidates?.[0]?.content?.parts || []).filter(p => p.text && !p.thought).map(p => p.text).join(""));
        if (Array.isArray(c.l)) return { m, c: l.map((_, i) => c.l.find(x => Number(x.no) === i + 1)?.isler || []) };
      } catch (e) { console.log(`  ${m}: ${e.name}`); }
    }
    if (dolu === MODEL.length) return null; // günlük hak bitti, beklemek ve yeniden sormak işe yaramaz
    await new Promise(r => setTimeout(r, 20000));
  }
  return null;
}
export function puanla([, gerek, yasak = [], soz], isler) {
  const l = isler.filter(i => i && i.is).map(i => i.is);
  const eksik = gerek.filter(g => !g.split("|").some(x => l.includes(x))), fazla = yasak.filter(y => l.includes(y));
  return eksik.length ? `eksik: ${eksik.join(", ")}` : fazla.length ? `yazmamalıydı: ${fazla.join(", ")}` : soz && !soz.test(JSON.stringify(isler)) ? "ayrıntısı yanlış" : "";
}
async function sinav(l) {
  const parca = Array.from({ length: Math.ceil(l.length / 10) }, (_, i) => l.slice(i * 10, i * 10 + 10)), yanlis = [];
  for (const p of parca) {
    const r = await sor(p);
    if (!r) return null;
    p.forEach((s, i) => { const h = puanla(s, r.c[i]); if (h) yanlis.push([s, h, r.c[i]]); });
  }
  return yanlis;
}
let y = await sinav(SORU);
// Yanlışlar bir kez daha sorulur: modelin tek seferlik dalgınlığı sürümü durdurmasın.
if (y?.length) { console.log(`İlk turda ${y.length} yanlış, yalnız onlar yeniden soruluyor.`); y = await sinav(y.map(x => x[0])); }
if (!y) { console.log("::warning::Gemini cevap vermedi ya da günlük hak doldu, sınav yapılamadı."); process.exit(0); }
y.forEach(([s, h, i]) => console.log(`YANLIŞ  "${s[0]}"  ${h}  ${JSON.stringify(i).slice(0, 300)}`));
console.log(`JARVIS sınavı: ${SORU.length - y.length} / ${SORU.length}`);
process.exit(y.length > 5 ? 1 : 0);
