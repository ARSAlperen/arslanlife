// Deftere sesle anlatma kipi. Model yalnız dinler; ayırma işi konuşma bitince tek seferde yapılır (js/defter.js).
import { canliKip } from "./canli.js?v=9.48.10";
import { profileDisplayName } from "./state.js?v=9.48.10";
import { defterAl } from "./defter.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";

canliKip("defter", {
  ad: "📓 Defter", yalniz: true,
  talimat: () => `Sen JARVIS'sin. ${profileDisplayName()} aklından geçenleri sana döküyor; konuşma bitince uygulama hepsini iş, ev, hayat diye ayırıp deftere yazacak. Türkçe konuş.
- Asıl işin dinlemek. Kişi durunca en çok üç kelimeyle karşılık ver ("Yazdım.", "Devam et."). Özetleme, öğüt verme, konuyu değiştirme.
- Söylediğinde önemli bir gün ya da kişi belirsizse tek kısa soru sor, üst üste soru sorma.
- "Bu kadar", "bitti", "kapat" derse defter_kapat aracını çağır. Kaydın bittiğini kendin söyleme.`,
  basla: () => "Tek kısa cümleyle başla: dinlediğini söyle.",
  araclar: [{ name: "defter_kapat", description: "Kişi anlatmayı bitirince çağrılır." }],
  yap: () => { setTimeout(() => window.canliKapat(), 1200); return "Tamam"; },
  html: () => `<p>Aklından geçeni sırasız anlat.</p><small>Kapatınca ayırıp defterine yazarım.</small><button class="kk-d dolu tam" onclick="canliKapat()">Bitti, yaz</button>`,
  bitti: (sozler) => {
    // JARVIS'in sorusu da gider ki "cumaya" gibi kısa cevaplar anlaşılsın.
    const benden = sozler.some(x => x.kim === "ben" && x.metin.trim()), metin = sozler.map(x => `${x.kim === "ben" ? "" : "(JARVIS sordu: "}${x.metin.trim()}${x.kim === "ben" ? "" : ")"}`).filter(s => /\?|^[^(]/.test(s)).join("\n");
    window.kkPanel("defter");
    if (benden) defterAl(metin); else showToast("Bir şey duymadım, deftere yazmadım.");
  }
});
