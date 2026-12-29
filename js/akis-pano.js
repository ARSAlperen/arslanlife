// Akış'ın iki ayar sayfası: ilgi panosu (öğrendiği konular ve video kanalları) ve Instagram kapısı. Yalnız çizer.
import { escapeHtml as e } from "./state.js?v=9.48.10";
import { pano, KONULAR, HOBILER, SOYLEDI, konuPuani, uygulamaKonulari, kazancSozu } from "./akis-ilgi.js?v=9.48.10";

const yol = (ad) => e(ad).replace(/&#0?39;|'/g, "\\'");
const sayfa = (ic) => `<div class="ak-ortu koyu" onclick="if(event.target===this)akisPano('')"><div class="ak-sayfa">${ic}</div></div>`;

export function panoCiz({ kanallar, kapaliKanal }) {
  const l = pano(), acik = l.filter(k => !k.kapali && !k.oruc), kapali = l.filter(k => k.kapali), oruc = l.filter(k => !k.kapali && k.oruc), var1 = new Set(l.map(k => k.ad)), kazanc = kazancSozu(), uyg = uygulamaKonulari();
  const satir = (k) => `<div class="ai-konu"><div><b>${e(k.ad)}</b><span>${k.neden ? (k.neden === SOYLEDI ? SOYLEDI : `${e(k.neden)} tahmin ettim`) : k.n ? `${k.n} kez okudun, ${k.seviye}` : "sen ekledin"}</span><i><u style="width:${Math.round(Math.max(4, Math.min(100, (k.p + 1) * 11)))}%"></u></i></div>
      <button onclick="akisKonu('${yol(k.ad)}',-1.5)" aria-label="${e(k.ad)} azalt">−</button><button onclick="akisKonu('${yol(k.ad)}',1.5)" aria-label="${e(k.ad)} artır">+</button><button onclick="akisKonu('${yol(k.ad)}','kapat')" aria-label="${e(k.ad)} gösterme">✕</button><button class="ay-sus" onclick="akisKonu('${yol(k.ad)}','oruc')">Bir hafta sus</button></div>`;
  return sayfa(`<h3>İlgi panon</h3><p class="ai-aciklama">Okudukça öğreniyorum. Yanlış bildiğim varsa buradan düzelt.${kazanc ? ` ${kazanc}` : ""}</p>
    <h4>Hobilerin</h4><p class="ai-aciklama">Seçtiklerin günün 50 kartında kendi payını alır.</p><div class="ak-cipler">${HOBILER.map(ad => { const secili = konuPuani(ad, uyg) > 0.4; return `<button${secili ? ' class="acik"' : ""} aria-pressed="${secili}" onclick="akisKonu('${yol(ad)}','${secili ? "hobidegil" : "hobi"}')">${e(ad)}</button>`; }).join("")}</div>
    <h4>Öğrendiklerim</h4>${acik.map(satir).join("") || `<p class="ai-aciklama">Henüz konu öğrenmedim. Birkaç haber oku ya da aşağıdan ekle.</p>`}
    ${oruc.length ? `<h4>Oruçtakiler</h4><p class="ai-aciklama">Süresi dolunca kendi geri gelir. Dokunursan hemen döner.</p><div class="ak-cipler">${oruc.map(k => `<button onclick="akisKonu('${yol(k.ad)}','orucboz')">${e(k.ad)}, ${k.oruc} gün</button>`).join("")}</div>` : ""}
    <h4>Konu ekle</h4><form class="ai-ekle" onsubmit="event.preventDefault();akisKonuEkle()"><input id="akKonuYeni" list="akKonuListe" maxlength="40" placeholder="Örneğin satranç" /><button>Ekle</button></form>
    <datalist id="akKonuListe">${KONULAR.filter(k => !var1.has(k)).map(k => `<option value="${e(k)}"></option>`).join("")}</datalist>
    ${kapali.length ? `<h4>Göstermediklerim</h4><div class="ak-cipler">${kapali.map(k => `<button onclick="akisKonu('${yol(k.ad)}','sil')">${e(k.ad)}, geri al</button>`).join("")}</div>` : ""}
    ${kanallar.length ? `<h4>Video kanalları</h4><div class="ak-cipler">${kanallar.map(k => `<button${kapaliKanal.includes(k) ? "" : ' class="acik"'} aria-pressed="${!kapaliKanal.includes(k)}" onclick="akisKanal('${yol(k)}')">${e(k)}</button>`).join("")}</div>` : ""}
    <h4>Baştan başla</h4><div class="ak-cipler"><button onclick="resetAkisTasteProfile()">Öğrendiklerini sıfırla</button></div>`);
}

const ADRES = "arsalperen.github.io/arslanlife/?open=akis";
export function kapiCiz() {
  return sayfa(`<h3>Instagram kapısı</h3><p class="ai-aciklama">Instagram'a dokununca iPhone önce sana sorar: Akış mı, Instagram mı?</p>
    <ol class="ai-adim"><li>Kestirmeler uygulamasında <b>Otomasyon</b> bölümüne gir, <b>+</b> ile yeni otomasyon aç.</li>
      <li><b>Uygulama</b>yı seç, Instagram'ı işaretle, <b>Açıldığında</b> ve <b>Hemen Çalıştır</b> açık olsun.</li>
      <li>Boş otomasyona <b>Menüden Seç</b> ekle. Seçenekler: "5 dakika Akış" ve "Instagram'da kal".</li>
      <li>"5 dakika Akış" altına <b>URL Aç</b> ekle ve bu adresi yapıştır:</li></ol>
    <div class="ak-cipler"><button onclick="akisKopyala('webapp://${ADRES}&dk=5')">Adresi kopyala</button></div>
    <p class="ai-aciklama">Bazı iOS sürümleri bu adresi açmıyor. "Adres geçersiz" derse <b>URL Aç</b> yerine <b>Ana Ekrana Git</b> koy: Instagram kapanır, ArslanLife simgesine sen dokunursun. Bu kurulum gerçek telefonda henüz denenmedi.</p>`);
}

// "Bana haber ver": kişinin kendi cümlesiyle yazdığı, gerçekleşince bildirilecek istekler.
export function istekCiz(l, mesgul) {
  const acik = l.filter(x => !x.bitti), biten = l.filter(x => x.bitti).slice(0, 10), gun = (t) => new Date(t).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
  return sayfa(`<h3>Bana haber ver</h3><p class="ai-aciklama">Neyi beklediğini kendi sözünle yaz. Her haber taramasında bakarım, olunca bir kez bildiririm.</p>
    <form class="ai-ekle" onsubmit="event.preventDefault();akisIstekEkle()"><input id="akIstekYeni" maxlength="160" placeholder="Yeni F1 takvimi açıklanınca söyle" aria-label="Neyi bekliyorsun?" /><button${mesgul ? " disabled" : ""}>${mesgul ? "Ekleniyor" : "Ekle"}</button></form>
    ${acik.length ? `<h4>Beklediklerim</h4>${acik.map(x => `<div class="ai-istek"><div><b>${e(x.soz)}</b><span>${gun(x.ts)} yazdın</span></div><button onclick="akisIstekSil('${e(x.id)}')" aria-label="Kaldır">✕</button></div>`).join("")}` : ""}
    ${biten.length ? `<h4>Oldu</h4>${biten.map(x => `<div class="ai-istek"><div><b>${e(x.m || x.soz)}</b><span>${gun(x.bitti)}, isteğin: ${e(x.soz)}${x.u ? ` <a href="${e(x.u)}" target="_blank" rel="noopener">Haberi aç</a>` : ""}</span></div><button onclick="akisIstekSil('${e(x.id)}')" aria-label="Kaldır">✕</button></div>`).join("")}` : ""}`);
}
