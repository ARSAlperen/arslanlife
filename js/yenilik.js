// Tema Motoru (100/#94) & Güncelleme Günlüğü (100/#100) — Dalga 1
import { APP_VERSION, escapeHtml } from "./state.js?v=9.93.0";
import { showToast, haptic, hapticAcik } from "./ui.js?v=9.93.0";

const TEMA_KEY = "arslanlife_tema_modu";

const TEMALAR = [
  ["klasik", "🌌 Klasik", "Varsayılan derin gece"],
  ["oled", "🖤 OLED Siyah", "Saf siyah pil dostu"],
  ["sepia", "🕯️ Gece Sepia", "Sıcak göz yormayan ton"],
  ["kontrast", "⚡ Yüksek Kontrast", "Keskin kenar & okunaklık"]
];

// Yeni sürümde kullanıcının göreceği bir şey değiştiyse en üste bir grup ekle (AI_KURALLARI.md §5).
const SURUM_NOTLARI = [
  {
    baslik: "Son Nöbet: ilk üç durak (9.93)",
    maddeler: ["Üç yeni durak: Korkuluk, Uçurum, Kırık pencere. Eski oda 4. durak oldu.",
      "Ekranda talimat yok, yalnız hedef; takılırsanız İpucu.",
      "Lambanın yağı azalıyor, karanlıkta bir el uzanıyor, dalga lambayı söndürebiliyor.",
      "Yeni resimler: her durağa ayrı manzara ve şimşek, dalga, uzanan kol, yağ göstergesi, süzülme ve siper pozları."]
  },
  {
    baslik: "Son Nöbet: fenercinin dönüşü (9.92.1)",
    maddeler: ["Fenerci artık sağ çubukla dönmüyor; yüzü hep platformların olduğu yana bakıyor."]
  },
  {
    baslik: "Son Nöbet: fenerci geri geri yürüyor (9.92)",
    maddeler: ["Fenerci artık lambanın aydınlattığı yana bakar; ters yöne giderken geri geri yürür.",
      "Lambayı öbür yana geçirmek için sağ çubuğu aynı yana itmeye devam et."]
  },
  {
    baslik: "Son Nöbet: gölge kumandası ve ışık (9.91)",
    maddeler: ["Sağ çubuk artık gölge kumandası: nereye itersen gölgeler oraya gider.",
      "Gölgeler lambanın ışığı vurduğu kadar görünür; soluk gölgeye basılmaz."]
  },
  {
    baslik: "Son Nöbet: süzülen gölge (9.90)",
    maddeler: ["Zıpla'yı basılı tutunca gölge kadın kısa süre süzülür; yere basınca hakkı yenilenir."]
  },
  {
    baslik: "Son Nöbet: gölgenin zıplaması (9.89.3)",
    maddeler: ["Gölge kadın artık dik ve hafif zıplıyor, yere yumuşak konuyor."]
  },
  {
    baslik: "Son Nöbet: gölgenin yürüyüşü (9.89.2)",
    maddeler: ["Gölge kadın yeni çizimlerle dik ve sakin yürüyor, adımları gidişine uyuyor."]
  },
  {
    baslik: "Son Nöbet: canlanan kaptan (9.89.1)",
    maddeler: ["Kaptanın kolu omzundan ve dirsekten oynar, yürüdüğü yöne döner, adımları gidişine uyar."]
  },
  {
    baslik: "Son Nöbet: yeni İskele (9.89)",
    maddeler: [
      "Oyunun üstünde saydam çubuklar: fenerci her yöne yürür, lambayı tutan eli ayrı oynatır.",
      "Lambayı kancaya asma, çarkla vinç, gölgeyi dondurma; sıradaki iş ekranda yazar."
    ]
  },
  {
    baslik: "Son Nöbet (9.88)",
    maddeler: [
      "Oyunlar'da yeni: iki telefonla oynanan ışık ve gölge bulmacası (deneme turu, İskele odası).",
      "Biriniz fenerci, biriniz gölge. Yan yana oturup konuşarak çözülür."
    ]
  },
  {
    baslik: "Kalori hesabı (9.87)",
    maddeler: [
      "Sık yenen 235 yiyecek artık gramajlı listeden hesaplanır; Ankara simidi 60 g, 220 kcal.",
      "Kibrit kutusu, iskambil destesi, avuç, yumruk gibi ölçüler anlaşılır. Düzelttiğin değer hatırlanır."
    ]
  },
  {
    baslik: "Bar (9.82)",
    maddeler: [
      "Ana ekranda Keyif altında Bar: evdekileri işaretle ya da fotoğrafla, yalnız onlarla yapılanlar çıksın.",
      "Adım adım tarif, 7 derslik okul, ikinizin puanı ve sizin ölçünüz. Tariflerin alkolsüz hali de var."
    ]
  },
  {
    baslik: "Masa gecesi (9.81)",
    maddeler: [
      "Oyunlar'da iki telefonla kart kart oynanan akşam: Atölye, Gizem, açık artırma, skor, kupon ve anı defteri."
    ]
  },
  {
    baslik: "Oyunlar ve açılış (9.79 – 9.80)",
    maddeler: [
      "Oyun her geldiğinde yeni soru; yarım resme yapay zekâ puan veriyor.",
      "Yavaş internette beyaz ekranda kalma düzeltildi.",
      "Akış'ta video oynarken yazı çekiliyor."
    ]
  },
  {
    baslik: "Spor (9.76 – 9.78)",
    maddeler: [
      "Hareket ve ısınmaların yanında \"Nasıl?\" anlatımı.",
      "Koç telefonun robot sesini kullanmıyor; zil daha yüksek.",
      "Koç uygun hareketlere drop set ekliyor; süpersette set düzeltme düzeldi."
    ]
  }
];

export function temaOku() {
  try { return localStorage.getItem(TEMA_KEY) || "klasik"; } catch { return "klasik"; }
}

export function temaUygula(mod = temaOku()) {
  if (typeof document === "undefined") return;
  const gecerli = TEMALAR.some(([k]) => k === mod) ? mod : "klasik";
  if (gecerli === "klasik") delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = gecerli;
}

export function temaSec(mod) {
  try { localStorage.setItem(TEMA_KEY, mod); } catch {}
  temaUygula(mod);
  haptic("light");
  const bul = TEMALAR.find(([k]) => k === mod);
  showToast(`Tema: ${bul ? bul[1] : mod}`, { type: "success" });
  temaPanelCiz();
}

export function temaPanelCiz() {
  const el = document.getElementById("temaMotorPanel");
  if (!el) return;
  const aktif = temaOku();
  const hAcik = hapticAcik();
  el.innerHTML = `<div class="section-box">
    <div style="font-weight:700;font-size:13px;margin-bottom:4px;">🎨 Tema Motoru</div>
    <div class="muted" style="margin-bottom:8px;">iPhone OLED ekran için saf siyah veya gece okuması için sıcak sepia seçebilirsin.</div>
    <div class="grid-2" style="gap:6px;">
      ${TEMALAR.map(([k, ad, alt]) => `
        <button type="button" class="btn btn-sm ${aktif === k ? "btn-cyan" : "btn-ghost"} yn-tema-btn" onclick="temaSec('${k}')">
          <b>${ad}</b><small>${alt}</small>
        </button>`).join("")}
    </div>
    <div class="row" style="margin-top:10px;padding-top:10px;border-top:1px solid var(--card-border);">
      <div><b style="font-size:13px;">📳 Dokunsal Geri Bildirim (Haptic)</b><div class="muted" style="font-size:12px;">Kayıt ve geçişlerde ince titreşim</div></div>
      <button type="button" class="btn btn-xs ${hAcik ? "btn-cyan" : "btn-ghost"}" onclick="hapticAyarla(${!hAcik});temaPanelCiz()">${hAcik ? "Açık" : "Kapalı"}</button>
    </div>
  </div>`;
}

export function yenilikSatirHtml() {
  const kisa = String(APP_VERSION || "").split(" ")[0];
  return `<div class="card mk-liste"><div class="mk-satir"><div class="mk-bas" onclick="yenilikAc()"><span>✨</span><div><b>Neler değişti?</b><small>Son yenilikler · sürüm ${escapeHtml(kisa)}</small></div><span class="muted">›</span></div></div></div>`;
}

export function yenilikAc() {
  if (typeof document === "undefined") return;
  let m = document.getElementById("yenilikModal");
  if (!m) {
    m = document.createElement("div");
    m.id = "yenilikModal";
    m.className = "modal-backdrop";
    m.setAttribute("onclick", "if(event.target===this)yenilikKapat()");
    document.body.appendChild(m);
  }
  m.classList.remove("hidden");
  const kisa = String(APP_VERSION || "").split(" ")[0];
  m.innerHTML = `<div class="modal yn-modal">
    <div class="row" style="margin-bottom:10px;">
      <strong style="font-size:18px;">✨ Neler Değişti? (${escapeHtml(kisa)})</strong>
      <button type="button" class="icon-btn" onclick="yenilikKapat()">Kapat</button>
    </div>
    ${SURUM_NOTLARI.map(s => `
      <div class="section-box">
        <div style="font-weight:700;font-size:13.5px;margin-bottom:6px;">${escapeHtml(s.baslik)}</div>
        <ul class="yn-liste">${s.maddeler.map(x => `<li>${escapeHtml(x)}</li>`).join("")}</ul>
      </div>`).join("")}
    <button type="button" class="btn btn-cyan" style="width:100%;" onclick="yenilikKapat()">Tamam</button>
  </div>`;
}

export function yenilikKapat() {
  const m = document.getElementById("yenilikModal");
  if (m) m.classList.add("hidden");
}
