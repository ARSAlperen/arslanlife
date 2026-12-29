// Satın alma kurulumu: paylaş menüsü kestirmesi ve sipariş e-postalarını getiren Gmail betiği. iPhone İngilizce olduğu için eylem adları İngilizce yazılır.
import { showToast } from "./ui.js?v=9.48.10";
import { kapiAcik, kapiAdres } from "./jarvis-kapi.js?v=9.48.10";
import { saAc, bas, tik, saIs } from "./satin-tam.js?v=9.48.10";

// Betik yalnız mağaza ve kargo göndericilerine bakar; sunucu "tamam" demeden e-postayı okunmuş saymaz.
export const gmailBetigi = (adres) => `// ArslanLife sipariş takibi. Saatte bir çalışır, yalnız aşağıdaki göndericilere bakar.
var ADRES = "${adres}";
var KIMDEN = "trendyol hepsiburada amazon n11 pazarama ciceksepeti mediamarkt teknosa vatanbilgisayar itopya boyner ikea koctas decathlon zara hm mavi lcw flo karaca idefix dr.com.tr migros yurticikargo araskargo mngkargo dhl suratkargo ptt ups hepsijet kolaygelsin sendeo trendyolexpress";
function kur() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("bak").timeBased().everyHours(1).create();
  bak();
}
function bak() {
  var kasa = PropertiesService.getUserProperties(), biten = JSON.parse(kasa.getProperty("biten") || "[]"), l = [];
  var ara = "newer_than:3d from:(" + KIMDEN.split(" ").join(" OR ") + ") subject:(sipariş OR siparişiniz OR kargo OR kargoya OR teslim OR teslimat OR gönderi OR iade OR paketiniz)";
  GmailApp.search(ara, 0, 25).forEach(function (k) {
    k.getMessages().forEach(function (m) { if (biten.indexOf(m.getId()) < 0 && new Date() - m.getDate() < 3 * 86400000) l.push(m); });
  });
  l.sort(function (a, b) { return a.getDate() - b.getDate(); });
  l = l.slice(0, 5);
  if (!l.length) return;
  var govde = { l: l.map(function (m) { return { kimden: m.getFrom(), konu: m.getSubject(), tarih: Utilities.formatDate(m.getDate(), "Europe/Istanbul", "yyyy-MM-dd"), metin: m.getPlainBody().slice(0, 9000) }; }) };
  var c = UrlFetchApp.fetch(ADRES, { method: "post", contentType: "text/plain", payload: JSON.stringify(govde), muteHttpExceptions: true });
  if (c.getResponseCode() === 200 && c.getContentText() === "tamam") kasa.setProperty("biten", JSON.stringify(biten.concat(l.map(function (m) { return m.getId(); })).slice(-300)));
}
`;
const kopyala = async (metin) => { try { await navigator.clipboard.writeText(metin); showToast("📋 Kopyalandı", { type: "success" }); } catch { showToast("Kopyalanamadı, yeniden dokun."); } };
const kapali = () => `<div class="sa-kutu uyar"><b>Önce JARVIS'in kapısı</b><p>Kestirme de e-posta da aynı kapıdan girer. Bir kez aç, sonra buraya dön.</p><button class="d tam" ${tik("saKapi")}>Telefonda JARVIS'i aç</button></div>`;
const sayfa = () => `${bas("Kendiliğinden gelsin")}<main class="ft-ic sa-ic">${kapiAcik() ? "" : kapali()}
  <details class="sa-kutu sa-adim" open><summary><b>Paylaş menüsünden ekle</b></summary><p>Mağaza uygulamasında Paylaş, ArslanLife'a ekle. İki dakikalık tek kurulum.</p><ol>
    <li><button class="d" ${kapiAcik() ? "" : "disabled"} ${tik("saKopya", "al")}>📋 Adresi kopyala</button></li>
    <li><b>Shortcuts</b> uygulamasında <b>+</b> de, adını <b>ArslanLife'a ekle</b> koy.</li>
    <li>Alttaki <b>ⓘ</b> düğmesinden <b>Show in Share Sheet</b> aç.</li>
    <li><b>Text</b> eylemini ekle, içine <b>Shortcut Input</b> koy.</li>
    <li><b>Get Contents of URL</b> ekle, adresi yapıştır. Oka dokun: <b>Method</b> POST, <b>Request Body</b> File, <b>File</b> alanına <b>Text</b>.</li></ol><p class="sa-soluk">Ekran görüntüsüyle de olur: 3 dokunuş kestirmen ürün sayfasını görünce vitrine koyar, ek kurulum istemez.</p></details>
  <details class="sa-kutu sa-adim"><summary><b>Sipariş e-postalarını oku</b></summary><p>Sipariş, kargo ve teslim e-postası gelince ürün kendi kendine Yolda'ya, sonra Evde'ye geçer.</p><ol>
    <li><button class="d" ${kapiAcik() ? "" : "disabled"} ${tik("saKopya", "gmail")}>📋 Betiği kopyala</button></li>
    <li>Bilgisayarda <b>script.google.com</b> aç, <b>New project</b> de.</li>
    <li>İçindekini sil, betiği yapıştır, kaydet.</li>
    <li>Üstte <b>kur</b> seçili olsun, <b>Run</b> de ve Gmail iznini ver. Google "doğrulanmadı" derse <b>Advanced</b>, sonra projenin adı: betik senin hesabında, senin projendir.</li></ol>
    <p class="sa-soluk">Ne gider: yalnız mağaza ve kargo göndericilerinin sipariş yazıları. Telefon, adres, kart ve bağlantı satırları silinir, kalanını Gemini okur, yazının kendisi saklanmaz. Betikteki adres parola gibidir, kimseye verme. Durdurmak için projeyi sil ya da kapının adresini yenile.</p></details></main>`;
saIs({ saKur: () => saAc("kur", sayfa), saKapi: () => window.kkPanel("jarviskapi"), saKopya: (n) => kopyala(n === "gmail" ? gmailBetigi(kapiAdres("/posta")) : kapiAdres("/al")) });
