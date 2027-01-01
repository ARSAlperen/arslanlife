// Masa gecesinin büyük oyunları. masa.js yardımcıları M ile verir; burada yalnız ekran (HTML) ve eylem (EYLEM) vardır.
import { FIYAT, DEDEKTIF, DIZ, SIR, ULKE_SORU, ULKE, ARTIRMA, ESYA, SIRALA, EVREN, RA_KURAL } from "./masa-icerik.js?v=9.89.0";

const AD = { alperen: "Alperen", zeynep: "Zeynep" };
const tur = (l, y) => l[((y.r || 1) - 1) % l.length];
export const oyunlarKur = (M) => {
  const { benim, onun, yazBen, dugme, girdi, bekle, kod, D } = M;
  const es = () => kod(D.es());
  const secenek = (eylem, l, x = "") => l.map((s, i) => `<button class="ms-secenek" onclick="masaYap('${eylem}',${x === "" ? "" : `${x},`}${i})">${kod(s)}</button>`).join("");
  const simdi = () => { const y = M.gece(), k = M.kart(y); return { y, k, v: benim(y.o, k.id) }; };
  // İki kişinin kaydı da varsa [ben, eş], yoksa null.
  const ikisi = (y, id) => { const a = benim(y.o, id), z = onun(y.o, id); return a === undefined || z === undefined ? null : [a, z]; };

  // Telefon klavyesinde "ı" yerine "i" yazılması yanlış sayılmaz (YASTIK / yastik).
  const ayniKelime = (a, b) => { const d = (s) => String(s).trim().toLocaleUpperCase("tr-TR").replace(/İ/g, "I"); return d(a) === d(b); };

  const HTML = {
    // ---- kaça patlar: v "012..." ----
    fiyat: (k, y) => {
      const l = tur(FIYAT, y), a = benim(y.o, k.id) || "", z = onun(y.o, k.id) || "";
      if (a.length < l.length) { const [s, sec] = l[a.length]; return `<div class="ms-no">${a.length + 1} / ${l.length}</div><p class="ms-metin">${kod(s)}: kaça patlar?</p>${secenek("fiyat", sec)}`; }
      if (z.length < l.length) return bekle();
      const puan = (v) => l.filter((q, i) => Number(v[i]) === q[2]).length;
      return `<div class="ms-diploma">Sen ${puan(a)}, ${es()} ${puan(z)}</div>${l.map(([s, sec, d, not], i) => `<div class="ms-satir">${kod(s)}: <b>${kod(sec[d])}</b><br><small>${kod(not)} Sen ${Number(a[i]) === d ? "✓" : "✕"}, ${es()} ${Number(z[i]) === d ? "✓" : "✕"}</small></div>`).join("")}`;
    },
    dedektif: (k, y) => {
      const d = tur(DEDEKTIF, y), a = benim(y.o, k.id), z = onun(y.o, k.id);
      const dosya = `<div class="ms-masal">${kod(d.olay)}</div>${d.suphe.map(([ad, s]) => `<div class="ms-satir"><b>${kod(ad)}</b>: ${kod(s)}</div>`).join("")}<div class="kk-alt">Yalnız sende olan ipuçları</div>${d.ipucu[D.ben()].map(s => `<div class="ms-gorev">🔎 ${kod(s)}</div>`).join("")}`;
      if (a === undefined) return `${dosya}<p class="ms-metin">İpuçlarını yüksek sesle birleştirin, sonra suçluyu seç.</p>${secenek("oyla", d.suphe.map(x => x[0]))}`;
      if (z === undefined) return `${dosya}${bekle()}`;
      return `<div class="ms-yan"><div><small>Sen</small><b>${kod(d.suphe[a][0])}</b></div><div><small>${es()}</small><b>${kod(d.suphe[z][0])}</b></div></div><div class="ms-diploma">${kod(d.cozum)}</div>`;
    },
    // ---- yarım bilgi: v "2013" ----
    diz: (k, y) => {
      const d = tur(DIZ, y), a = benim(y.o, k.id) || "", z = onun(y.o, k.id) || "", dogru = d.cevap.join("");
      const ust = `<p class="ms-metin">${kod(d.s)} İpuçlarının yarısı sende; konuşun ama ekranını gösterme.</p>${d.ipucu[D.ben()].map(s => `<div class="ms-gorev">🧩 ${kod(s)}</div>`).join("")}`;
      if (a.length < 4) return `${ust}<div class="ms-masal">${[...a].map(i => kod(d.e[i])).join(" · ") || "Soldan başlayarak dokun"}</div><div class="ms-ikili">${d.e.map((s, i) => (a.includes(String(i)) ? "" : dugme("diz", kod(s), i, ""))).join("")}</div>`;
      if (z.length < 4) return `${ust}<div class="ms-masal">${[...a].map(i => kod(d.e[i])).join(" · ")}</div>${bekle()}`;
      return `<div class="ms-diploma">${a === dogru && z === dogru ? "🎉 İkiniz de çözdünüz." : a === dogru || z === dogru ? "Biriniz çözdü, öteki mazeret bulsun." : "İkiniz de şaşırdınız."}</div><div class="ms-masal">${d.cevap.map(i => kod(d.e[i])).join(" · ")}</div>${a !== dogru ? dugme("dizSil", "Yeniden dene", "", "tam") : ""}`;
    },
    ulke: (k, y) => {
      const a = benim(y.o, k.id) || "", z = onun(y.o, k.id) || "";
      if (a.length < ULKE_SORU.length) { const [s, sec] = ULKE_SORU[a.length]; return `<div class="ms-no">${a.length + 1} / ${ULKE_SORU.length}</div><p class="ms-metin">${kod(s)}</p>${secenek("ulke", sec.map(x => x[0]))}`; }
      if (z.length < ULKE_SORU.length) return bekle();
      const s = ulkeBul(a, z);
      return `<p class="ms-metin">İkinizin ülkesi</p><div class="ms-diploma"><b>${kod(s.ad)}</b></div><p class="ms-metin">Çünkü:</p>${s.neden.map((q) => `<div class="ms-satir">${kod(ULKE_SORU[q][0])}<br><small>Sen: ${kod(ULKE_SORU[q][1][a[q]][0])}. ${es()}: ${kod(ULKE_SORU[q][1][z[q]][0])}</small></div>`).join("")}<small class="muted">İkinci sıradaki: ${kod(s.ikinci)}</small>`;
    },
    artirma: (k, y) => {
      const l = tur(ARTIRMA, y), s = ikisi(y, k.id);
      if (benim(y.o, k.id) === undefined) return `<p class="ms-metin">100 liran var. Dört şeye gizlice dağıt, yüksek teklif alır.</p>${l.map((x, i) => `<label class="ms-teklif"><span>${kod(x)}</span><input id="msT${i}" class="ms-in" inputmode="numeric" placeholder="0" /></label>`).join("")}${dugme("artirma", "Teklifleri ver")}`;
      if (!s) return bekle();
      const [a, z] = s;
      return l.map((x, i) => `<div class="ms-satir">${kod(x)}<br><b>${a[i] === z[i] ? "Berabere, ortak malınız" : a[i] > z[i] ? "Senin oldu" : `${es()} aldı`}</b> <small>(sen ${a[i]}, ${es()} ${z[i]})</small></div>`).join("");
    },
    evren: (k, y) => {
      const e = tur(EVREN, y), a = benim(y.o, k.id) || "", z = onun(y.o, k.id) || "";
      if (a.length < e.soru.length) { const [s, sec] = e.soru[a.length]; return `<div class="ms-no">${e.ad}, ${a.length + 1} / ${e.soru.length}</div><p class="ms-metin">${kod(s)}</p>${secenek("evren", sec)}`; }
      if (z.length < e.soru.length) return bekle();
      const afis = (v, kisi) => `<div class="ms-afis"><small>${e.ad}</small><b>${AD[kisi]}</b><p>${kod(e.hikaye(e.soru.map(([, sec], i) => sec[v[i]])))}</p></div>`;
      return afis(a, D.ben()) + afis(z, D.esId());
    },
    icat: (k, y, i) => {
      const n = (y.r || 1) * 7 + i, x = ESYA[n % ESYA.length], w = ESYA[(n * 5 + 3) % ESYA.length];
      return M.yazAc(y, k, `İki eşyayı birleştir: <b>${x}</b> + <b>${w === x ? "paspas" : w}</b>. İcadına ad ve slogan yaz, sonra ona sat.`, "Ad ve slogan");
    },
    manset: (k, y) => {
      const s = ikisi(y, k.id), a = benim(y.o, k.id);
      if (a === undefined) return `<p class="ms-metin">${es()} hakkında uydurma bir magazin manşeti yaz.</p>${girdi("msYazi", "ŞOK! …", "yaz")}${dugme("yaz", "Baskıya ver")}`;
      if (!s) return `<div class="ms-kendi">${kod(a)}</div>${bekle()}`;
      return `<div class="ms-gazete"><div>MASA POSTASI</div><h4>${kod(s[0])}</h4><small>${AD[D.ben()]} bildiriyor</small><h4>${kod(s[1])}</h4><small>${AD[D.esId()]} bildiriyor</small></div>`;
    },
    // Biri üst yarıya kafayı, öteki alt yarıya gövdeyi çizer; ikisi üst üste açılır.
    zincir: (k, y) => {
      const a = benim(y.o, k.id), z = onun(y.o, k.id), ust = D.ben() === "alperen";
      if (a === undefined) return `<p class="ms-metin">Bir yaratık çiziyorsunuz. Sen yalnız <b>${ust ? "KAFAYI, üst yarıya" : "GÖVDEYİ, alt yarıya"}</b> çiz.</p>${M.tuvalim(`<line x1="0" y1="160" x2="320" y2="160" stroke="#94a3b8" stroke-width="2" stroke-dasharray="8 8"/>`)}`;
      if (z === undefined) return bekle();
      const ad = benim(y.o, `${k.id}-ad`), adEs = onun(y.o, `${k.id}-ad`);
      return `${D.tuval(D.cizgiSvg(D.guvenliResim(`${a} ${z}`)))}${ad === undefined ? `${girdi("msAd", "Adı ne olsun?", "yaratikAd")}${dugme("yaratikAd", "Adını koy")}` : `<div class="ms-diploma">${kod(ad)}${adEs ? ` ${kod(adEs)}` : ""}</div>`}`;
    },
    // Emoji şifresi: v { e, c }; "-t" tahmin; "-h" yazanın hükmü.
    sifre: (k, y) => {
      const a = benim(y.o, k.id), z = onun(y.o, k.id), t = benim(y.o, `${k.id}-t`), et = onun(y.o, `${k.id}-t`), h = benim(y.o, `${k.id}-h`);
      if (!a) return `<p class="ms-metin">Ona bir cümle anlat ama yalnız emojiyle.</p>${girdi("msE", "🐈🍕🌙")}${girdi("msC", "Ne demek istedin? (gizli kalır)", "sifre")}${dugme("sifre", "Şifrele")}`;
      if (!z) return bekle();
      if (t === undefined) return `<div class="ms-diploma">${kod(z.e)}</div>${girdi("msG", "Ne diyor?", "coz")}${dugme("coz", "Çöz")}`;
      return `<div class="ms-satir">${kod(z.e)}<br>Sen: “${kod(t)}”<br>Doğrusu: <b>${kod(z.c)}</b></div>${et === undefined ? bekle() : `<div class="ms-satir">${kod(a.e)}<br>${es()}: “${kod(et)}”<br>Doğrusu: <b>${kod(a.c)}</b></div>${h === undefined ? `<p class="ms-metin">Seninkini bildi mi?</p><div class="ms-ikili">${dugme("hukum", "Bildi ✓", 1, "dolu")}${dugme("hukum", "Bilemedi", 0, "")}</div>` : `<div class="ms-not">Hükmün kaydedildi.</div>`}`}`;
    },
    // Yakın çekim: herkes bir fotoğraf çeker, öteki yakınlaştırılmış hâlinden bilir.
    yakin: (k, y) => {
      const a = benim(y.o, k.id), z = onun(y.o, k.id), t = benim(y.o, `${k.id}-t`), et = onun(y.o, `${k.id}-t`);
      if (!a) return `<p class="ms-metin">Masadan ya da etraftan bir şeyi çok yakından çek. ${es()} ne olduğunu bilecek.</p>${M.fotoDugme("Çek")}`;
      if (!z) return `${M.fotoResim(a, "ms-foto")}${bekle()}`;
      if (t === undefined) return `<div class="ms-yakin">${M.fotoResim(z, "")}</div>${girdi("msG", "Bu ne?", "coz")}${dugme("coz", "Tahmin et")}`;
      return `<div class="ms-not">Sen “${kod(t)}” dedin.</div>${M.fotoResim(z, "ms-foto")}<div class="ms-not">${et === undefined ? `${es()} henüz tahmin etmedi.` : `Seninkine “${kod(et)}” dedi.`}</div>`;
    },
    sirala: (k, y) => {
      const l = tur(SIRALA, y), a = benim(y.o, k.id) || "", z = onun(y.o, k.id) || "";
      if (a.length < 10) {
        const ikinci = a.length >= 5, s = a.slice(ikinci ? 5 : 0);
        return `<p class="ms-metin">${ikinci ? `Şimdi ${es()}'in gözünden sırala.` : "Kendine göre, en sevdiğinden başlayarak dokun."}</p><div class="ms-masal">${[...s].map(i => kod(l[i])).join(" · ") || "…"}</div><div class="ms-ikili">${l.map((x, i) => (s.includes(String(i)) ? "" : dugme("sirala", kod(x), i, ""))).join("")}</div>`;
      }
      if (z.length < 10) return bekle();
      const puan = (tahmin, gercek) => [...tahmin].filter((x, i) => x === gercek[i]).length, yaz = (v) => [...v].map(i => kod(l[i])).join(" · ");
      return `<div class="ms-diploma">Sen onu ${puan(a.slice(5), z)}/5, ${es()} seni ${puan(z.slice(5), a)}/5 bildi</div><div class="ms-satir">Senin sıran: ${yaz(a.slice(0, 5))}</div><div class="ms-satir">${es()}: ${yaz(z.slice(0, 5))}</div>`;
    },
    ra: (k, y, i) => `<p class="ms-metin">Ra telefonu ele geçirdi. 90 saniye onun kuralı:</p><div class="ms-gorev">🐾 ${kod(RA_KURAL[((y.r || 1) + i) % RA_KURAL.length])}</div>${M.sayacDugme(90, "Başlat")}`,
    sir: (k, y) => {
      const [kelime, soru] = tur(SIR, y), a = benim(y.o, k.id);
      return `<p class="ms-metin">${kod(soru)} Gece boyunca topladığınız harfleri birleştirin.</p><details class="ms-serit"><summary>Notları kaçırdım, harflerimi göster</summary>${[...kelime].map((h, i) => ((i % 2 === 0) === (D.ben() === "alperen") ? `<div class="ms-satir">${i + 1}. harf: <b>${h}</b></div>` : "")).join("")}</details>${a === undefined ? `${girdi("msG", "Cevap", "sirCoz")}${dugme("sirCoz", "Çöz")}` : `<div class="ms-diploma">${ayniKelime(a, kelime) ? `🎉 Doğru: ${kelime}. Luna inkâr ediyor.` : `“${kod(a)}” değil. Cevap ${kelime}.`}</div>`}`;
    },
    fragman: (k, y) => {
      const s = ikisi(y, k.id), a = benim(y.o, k.id);
      if (a === undefined) return `<p class="ms-metin">Bu gecenin filmi çekilse adı ne olurdu? Adını ve tek cümlelik tanıtımını yaz.</p>${girdi("msYazi", "Film adı: tanıtım", "yaz")}${dugme("yaz", "Kurguya gönder")}`;
      if (!s) return `<div class="ms-kendi">${kod(a)}</div>${bekle()}`;
      const resim = M.geceFotolari(y);
      return `<div class="ms-fragman" style="--n:${Math.max(1, resim.length)}">${resim.map((r, i) => M.fotoResim(r, "", `animation-delay:${i * 2.5}s`)).join("")}<div><b>${kod(s[0])}</b><b>${kod(s[1])}</b><small>Yakında bu masada</small></div></div>`;
    }
  };

  const harfEkle = (boy) => (i) => { const { y, k, v = "" } = simdi(); if (v.length < boy) { yazBen(y.o, k.id, `${v}${i}`); M.ciz(); } };
  const metin = (alan, ek) => () => { const { y, k } = simdi(), s = M.temizYazi(alan); if (s === null) return; M.bosalt(alan); yazBen(y.o, `${k.id}${ek}`, s); M.ciz(); };

  const EYLEM = {
    fiyat: (i) => { const { y } = simdi(); harfEkle(tur(FIYAT, y).length)(i); },
    oyla: (i) => { const { y, k } = simdi(); yazBen(y.o, k.id, i); M.ciz(); },
    diz: harfEkle(4),
    dizSil: () => { const { y, k } = simdi(); yazBen(y.o, k.id, ""); M.ciz(); },
    ulke: harfEkle(ULKE_SORU.length),
    evren: harfEkle(4),
    sirala: (i) => { const { v = "" } = simdi(); if (v.slice(v.length >= 5 ? 5 : 0).includes(String(i))) return; harfEkle(10)(i); },
    artirma: () => {
      const { y, k } = simdi(), l = [0, 1, 2, 3].map(i => Math.max(0, Math.round(Number(document.getElementById(`msT${i}`)?.value) || 0)));
      if (l.reduce((a, b) => a + b, 0) > 100) { D.toast("Toplam 100 lirayı geçemez."); return; }
      M.bosalt("msT0", "msT1", "msT2", "msT3");
      yazBen(y.o, k.id, l);
      M.ciz();
    },
    yaratikAd: metin("msAd", "-ad"),
    sifre: () => { const { y, k } = simdi(), e = M.temizYazi("msE"); if (e === null) return; const c = M.temizYazi("msC"); if (c === null) return; M.bosalt("msE", "msC"); yazBen(y.o, k.id, { e, c }); M.ciz(); },
    coz: metin("msG", "-t"),
    sirCoz: metin("msG", ""),
    hukum: (x) => { const { y, k } = simdi(); yazBen(y.o, `${k.id}-h`, x); M.ciz(); }
  };
  return { HTML, EYLEM };
};

// İki kişinin cevaplarına en çok uyan ülke ve en çok etkileyen üç soru.
export function ulkeBul(a, z) {
  const agirlik = {};
  ULKE_SORU.forEach(([, sec], q) => [a, z].forEach(v => sec[Number(v[q])]?.[1].split(" ").forEach(o => { agirlik[o] = (agirlik[o] || 0) + 1; })));
  // Her sorunun seçenekleri aynı özellikleri eşit vermez: sık geçen özellik baskın çıkmasın diye beklenene göre ölçülür.
  const beklenen = {};
  ULKE_SORU.forEach(([, sec]) => sec.forEach(([, l]) => l.split(" ").forEach(o => { beklenen[o] = (beklenen[o] || 0) + 2 / 3; })));
  const sapma = Object.fromEntries(Object.keys(beklenen).map(o => [o, ((agirlik[o] || 0) - beklenen[o]) / Math.sqrt(beklenen[o])]));
  const l = ULKE.map(([ad, oz]) => { const p = oz.split(" "); return { ad, p, puan: p.reduce((s, o) => s + (sapma[o] || 0), 0) / Math.sqrt(p.length) }; }).sort((x, w) => w.puan - x.puan);
  const soru = ULKE_SORU.map(([, sec], q) => [q, [a, z].reduce((s, v) => s + (sec[Number(v[q])]?.[1].split(" ").filter(o => l[0].p.includes(o)).length || 0), 0)]).sort((x, w) => w[1] - x[1]).slice(0, 3);
  return { ad: l[0].ad, ikinci: l[1].ad, neden: soru.map(([q]) => q) };
}
