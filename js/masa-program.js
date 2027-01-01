// Gece programı: birbirine benzemeyen yedi bölüm uç uca. Her bölüm atlanabilir.
// Kayıtlar shared.oyun içinde: "masa-pr" { o, b: bölüm, a: adım, p: puan, ...bölüm verisi } ve "masa-pm-<kişi>" { o, k: adım adı, v }.
// Yapay zekâ cevap vermezse hazır içerik kullanılır (sorgu odası hariç). Dizi içinde dizi yazılmaz.
import { D } from "./oyun-kap.js?v=9.88.1";
import { panelEkle } from "./panel.js?v=9.88.1";
import { konuMu } from "./suzgec.js?v=9.88.1";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.88.1";
import { VAKA, DAVA, SORU, SARKI, KRIZ, KALK, ZIHIN } from "./masa-program-icerik.js?v=9.88.1";

const AD = { alperen: "Alperen", zeynep: "Zeynep" }, KISI = ["alperen", "zeynep"];
export const BOLUM = [
  { ad: "🕵️ Sorgu odası", dk: 20 }, { ad: "🎤 Stüdyo", dk: 20 }, { ad: "🍽️ Restoran kuruyoruz", dk: 20 }, { ad: "⚖️ Jüri huzurunda", dk: 15 },
  { ad: "🎶 İkimizin şarkısı", dk: 15 }, { ad: "🕺 Ayağa kalk", dk: 15 }, { ad: "🧠 Zihin okuma", dk: 10 }
];
const kod = (s) => D.kod(s);
const temiz = (s, n = 300) => String(s ?? "").trim().slice(0, n);
const kayit = () => D.kayit("masa-pr");
const yaz = (ek) => { D.yaz("masa-pr", { ...kayit(), ...ek, t: D.bugun() }); D.ciz(); };
const hamle = (k, kisi = D.ben()) => { const x = D.kayit(`masa-pm-${kisi}`), p = kayit(); return p && x?.o === p.o && x.k === `${k}.${p.tur}` ? x.v : undefined; };
const ikisi = (k) => KISI.every(x => hamle(k, x) !== undefined);
const oyna = (k, v) => { D.yaz(`masa-pm-${D.ben()}`, { t: D.bugun(), o: kayit().o, k: `${k}.${kayit().tur}`, v }); D.ciz(); };
const bolumAc = (b, p) => { D.yaz("masa-pr", { t: D.bugun(), o: p?.o || Date.now(), tur: (p?.tur || 0) + 1, b, a: 0, p: p?.p || { alperen: 0, zeynep: 0 } }); D.ciz(); };

const ORTAK = `İki kişilik bir masa oyunu; oyuncular Alperen ve Zeynep yan yana oturuyor, amaç gülmek ve konuşmak. Türkçe, zekice ve komik yaz. Vahşet, ölüm, müstehcenlik, geçmişteki kötü anıları sorma yok. Ra ve Luna onların kedileri.`;
let mesgul = false, hata = "";
async function sor(istem, gecerli) {
  const o = JSON.parse(JSON.stringify(extractJsonObject(await callGemini(`${ORTAK}\n${istem}`, true, { preferLite: false, temperature: 1.1, sure: 30000 }))));
  if (konuMu(JSON.stringify(o)) || !gecerli(o)) throw new Error("Cevap anlaşılamadı");
  return o;
}
// Yapay zekâ işi: beklerken öteki telefon ilerlediyse sonuç atılır. yedek verilmişse hata olunca o kullanılır.
async function is(uret, uygula, yedek) {
  if (mesgul) return;
  const p = kayit(), iz = `${p.o}:${p.b}:${p.a}:${p.tur}`;
  const ayni = () => { const q = kayit(); return `${q.o}:${q.b}:${q.a}:${q.tur}` === iz; };
  mesgul = true; hata = ""; D.ciz();
  try {
    const s = await uret();
    if (ayni()) uygula(s);
  } catch (e) {
    console.warn("Program:", e);
    if (yedek && ayni()) { uygula(yedek()); D.toast("Yapay zekâ cevap vermedi, hazır içerik kullanıldı."); }
    else hata = e?.message === "NO_KEY" ? "Bu telefonda yapay zekâ anahtarı yok; bu düğmeye öteki telefondan basın." : "Yapay zekâ cevap vermedi. Yeniden deneyin ya da bölümü atlayın.";
  } finally { mesgul = false; D.ciz(); }
}
const metin = (x) => typeof x === "string" && x.trim().length > 0;
const liste = (x, n) => Array.isArray(x) && x.length >= n;
const sirala = (i, p) => (i + (p.tur || 0)) % 997;

const dugme = (eylem, yazi, x = "", ek = "dolu tam") => `<button class="kk-d ${ek}" onclick="prYap('${eylem}'${x === "" ? "" : `,${x}`})">${yazi}</button>`;
const zk = (eylem, yazi) => mesgul ? `<div class="ms-bekle">Yazılıyor…</div>` : dugme(eylem, yazi);
const secenek = (eylem, l, x = "") => l.map((s, i) => `<button class="ms-secenek" onclick="prYap('${eylem}',${x === "" ? i : `${x},${i}`})">${kod(s)}</button>`).join("");
const soz = (s) => `<p class="ms-metin">${kod(s)}</p>`;
const not = (s) => `<div class="ms-bekle">${kod(s)}</div>`;
const gizli = (s) => `<div class="ms-gorev">🤫 Yalnız sana: ${s}</div>`;
// Kimliğe adım adı girer: yeniden çizimde eski adımın yazısı yeni kutuya taşınmaz.
const girdi = (k, ipucu) => `<input id="pr-${k}-${kayit().o}-${kayit().tur}" class="ms-in" placeholder="${ipucu}" autocomplete="off" />`;
const okuGirdi = (k) => {
  const e = document.getElementById(`pr-${k}-${kayit().o}-${kayit().tur}`), v = temiz(e?.value, 200);
  if (!v) { e?.focus(); return ""; }
  if (konuMu(v)) { D.toast("Bunu kaydedemedim, başka türlü yaz."); return ""; }
  e.value = "";
  return v;
};
// İkisi de yazınca iki cevap da görünür.
const yazisma = (k, ipucu) => {
  if (ikisi(k)) return `<div class="ms-kendi">${KISI.map(x => `${AD[x]}: ${kod(hamle(k, x))}`).join("<br>")}</div>`;
  if (hamle(k) !== undefined) return `<div class="ms-kendi">${kod(hamle(k))}</div>${not(`${D.es()} bekleniyor.`)}`;
  return `${girdi(k, ipucu)}${dugme("gonder", "Gönder", `'${k}'`)}`;
};
const bitti = (p) => p.b < BOLUM.length - 1 ? dugme("bolum", `Sıradaki: ${BOLUM[p.b + 1].ad} ›`, p.b + 1) : `<div class="ms-diploma">Program bitti. 🎬</div>${dugme("bastan", "Yeni program (yeni içerik)")}`;

// A. Sorgu odası
const SORGU = {
  html: (p) => {
    const v = p.vaka;
    if (!v) return soz("Yapay zekâ bir şüpheliyi oynayacak. İkinizde farklı deliller olacak; sorup yalanını yakalayın.") + zk("vaka", "Dosyayı aç");
    let h = soz(v.olay) + not(`Şüpheli: ${v.supheli}`) + gizli(v.delil[D.ben()].map(kod).join("<br>") + "<br><i>Delillerini yüksek sesle paylaşıp paylaşmamak senin elinde.</i>");
    const s = p.s || [];
    h += s.map(x => `<div class="ms-kendi"><b>${AD[x.k]}:</b> ${kod(x.q)}<br>🗣️ ${kod(x.c)}</div>`).join("");
    if (p.karar) return h + `<div class="ms-diploma">${kod(p.karar)}</div>` + bitti(p);
    if (!p.a) return h + girdi(`sorgu-${s.length}`, "Şüpheliye sorun") + (mesgul ? not("Şüpheli düşünüyor…") : dugme("sorgula", "Sor")) + (s.length >= 4 ? dugme("sucla", "Yeter, suçlama zamanı", "", "tam") : not(`En az ${4 - s.length} soru daha sorun.`));
    h += soz("Sizce şüpheli hangi konuda yalan söylüyor? Ayrı ayrı yazın.") + yazisma("sucla", "Yalanı şu:");
    return ikisi("sucla") ? h + zk("karar", "Gerçeği aç") : h;
  },
  vaka: (p) => is(() => sor(`Komik bir olay ve bir şüpheli uydur (ör. kayıp peynir, devrilen saksı). Şüpheli bir konuda yalan söyleyecek. Her oyuncuya farklı 3 delil ver; yalan ancak iki oyuncunun delilleri birleşince yakalansın. SADECE JSON: {"olay":"","supheli":"ad ve kısa tarif","gercek":"gizli doğru, neyde yalan söylediği","delil":{"alperen":["","",""],"zeynep":["","",""]}}`,
    o => metin(o.olay) && metin(o.supheli) && metin(o.gercek) && KISI.every(k => liste(o.delil?.[k], 2) && o.delil[k].every(metin))), v => yaz({ vaka: v, s: [] }), () => VAKA[sirala(0, p) % VAKA.length]),
  sorgula: (p) => {
    const s = p.s || [], q = okuGirdi(`sorgu-${s.length}`), k = D.ben();
    if (!q) return;
    is(() => sor(`Sen bu olaydaki şüphelisin: ${p.vaka.olay} Sen: ${p.vaka.supheli} Gizli gerçek: ${p.vaka.gercek}\nDelilleri: ${JSON.stringify(p.vaka.delil)}\nÖnceki sorgu: ${s.map(x => `S: ${x.q} C: ${x.c}`).join(" | ") || "yok"}\n${AD[k]} soruyor: "${q}"\nKarakterinden çıkmadan, renkli ve kaçamak cevap ver; yalanını sürdür ama sıkıştırılınca açık ver. En çok 50 kelime. SADECE JSON: {"cevap":""}`, o => metin(o.cevap)),
      o => yaz({ s: [...(kayit().s || []), { k, q, c: temiz(o.cevap, 500) }] }));
  },
  sucla: () => yaz({ a: 1 }),
  karar: (p) => is(() => sor(`Sorgu bitti. Olay: ${p.vaka.olay} Gizli gerçek: ${p.vaka.gercek}\nAlperen'in suçlaması: ${hamle("sucla", "alperen")}\nZeynep'in suçlaması: ${hamle("sucla", "zeynep")}\nŞüphelinin itirafını yaz, kimin ne kadar yaklaştığını söyle. En çok 90 kelime. SADECE JSON: {"karar":""}`, o => metin(o.karar)),
    o => yaz({ karar: temiz(o.karar, 800) }), () => ({ karar: `Gerçek: ${p.vaka.gercek}` }))
};

// C. Stüdyo
const STUDYO = {
  html: (p) => {
    if (!p.sorular) return soz("Yarışma başlıyor. İkiniz de kendi telefonunuzdan cevap verin; herkesin bir yarı yarıya jokeri var.") + zk("sorular", "Sunucuyu çağır");
    const i = p.a, q = p.sorular[i], skor = not(`Alperen ${p.p.alperen} · Zeynep ${p.p.zeynep}`);
    if (!q) return soz(p.p.alperen === p.p.zeynep ? "Berabere! Sunucu ikinize de alkış istiyor." : `Kazanan ${p.p.alperen > p.p.zeynep ? "Alperen" : "Zeynep"}. Kaybeden kazanana tezahürat yapar.`) + skor + bitti(p);
    const k = `s${i}`, ben = hamle(k), jokerim = p[`joker_${D.ben()}`];
    let h = `<div class="ms-no">Soru ${i + 1}/${p.sorular.length}</div>` + soz(q.q);
    if (ikisi(k)) return h + `<div class="ms-kendi">Doğrusu: <b>${kod(q.s[q.d])}</b><br>${KISI.map(x => `${AD[x]}: ${kod(q.s[hamle(k, x)])} ${hamle(k, x) === q.d ? "✅" : "❌"}`).join("<br>")}</div>${q.yorum ? soz(`🎤 ${q.yorum}`) : ""}${skor}${dugme("sonraki", "Sıradaki soru ›")}`;
    if (ben !== undefined) return h + not(`Cevabın kilitlendi. ${D.es()} bekleniyor.`);
    const gizle = jokerim === i ? [1, 2].map(n => (q.d + n) % 4) : [];
    h += q.s.map((s, j) => gizle.includes(j) ? "" : `<button class="ms-secenek" onclick="prYap('cevap',${j})">${kod(s)}</button>`).join("");
    return h + (jokerim === undefined ? dugme("joker", "Yarı yarıya jokerim", "", "tam") : "") + skor;
  },
  sorular: (p) => is(() => sor(`Sen neşeli, hafif iğneleyici bir yarışma sunucususun. 8 çoktan seçmeli soru yaz: ilginç ve doğruluğundan emin olduğun genel kültür, hayvanlar, yemek, sinema, coğrafya. Her soruda 4 seçenek, "d" doğru seçeneğin sırası (0-3), "yorum" cevap açılınca söyleyeceğin komik cümle. SADECE JSON: {"sorular":[{"q":"","s":["","","",""],"d":0,"yorum":""}]}`,
    o => liste(o.sorular, 5) && o.sorular.every(x => metin(x.q) && x.s?.length === 4 && x.s.every(metin) && [0, 1, 2, 3].includes(x.d))), o => yaz({ sorular: o.sorular.slice(0, 8) }), () => ({ sorular: SORU })),
  cevap: (p, j) => oyna(`s${p.a}`, j),
  joker: (p) => yaz({ [`joker_${D.ben()}`]: p.a }),
  sonraki: (p) => {
    const q = p.sorular[p.a], k = `s${p.a}`;
    if (!q || !ikisi(k)) return;
    yaz({ a: p.a + 1, p: Object.fromEntries(KISI.map(x => [x, p.p[x] + (hamle(k, x) === q.d ? 1 : 0)])) });
  }
};

// E. Restoran
const RESTORAN = {
  html: (p) => {
    if (!p.a) {
      let h = soz("Birlikte restoran açıyorsunuz. Alperen: adı ve imza yemeği (fiyatıyla). Zeynep: konsepti ve imza tatlısı (fiyatıyla).") + yazisma("kur", D.ben() === "alperen" ? "Adı, yemek, fiyat" : "Konsept, tatlı, fiyat");
      return ikisi("kur") ? h + zk("ac", "Dükkânı aç") : h;
    }
    const s = p.s, son = s[s.length - 1];
    let h = not(p.dukkan) + (son.yorum ? soz(`💬 ${son.yorum}`) : "") + not("⭐".repeat(son.y) || "Henüz puan yok");
    if (son.final) return h + `<div class="ms-diploma">${kod(son.final)}</div>` + bitti(p);
    h += soz(`🚨 ${son.kriz}`) + yazisma(`kriz${p.a}`, "Senin çözümün");
    return ikisi(`kriz${p.a}`) ? h + zk("servis", p.a >= 4 ? "Geceyi kapat" : "Servise devam ›") : h;
  },
  ac: (p) => {
    const dukkan = `Alperen: ${hamle("kur", "alperen")} · Zeynep: ${hamle("kur", "zeynep")}`;
    is(() => sor(`Yeni açılan restoran: ${dukkan}. Açılışta yaşanan ilk komik krizi yaz (en çok 50 kelime). SADECE JSON: {"kriz":""}`, o => metin(o.kriz)),
      o => yaz({ a: 1, dukkan, s: [{ kriz: temiz(o.kriz, 400), yorum: "", y: 0 }] }), () => ({ kriz: KRIZ[0] }));
  },
  servis: (p) => {
    const n = p.a, k = `kriz${n}`, son = n >= 4, c = KISI.map(x => `${AD[x]}: ${hamle(k, x)}`).join(" | ");
    is(() => sor(`Restoran: ${p.dukkan}. Kriz: ${p.s[n - 1].kriz}\nÇözümler: ${c}\nHayalî bir müşterinin bu çözümlere yazdığı komik internet yorumunu yaz, restorana 1-5 yıldız ver. ${son ? '"final": gecenin sonunda restoranın başına ne geldiğini anlat, ikisine birer unvan ver.' : '"kriz": bununla bağlantılı yeni bir kriz yaz.'} SADECE JSON: {"yorum":"","y":3,${son ? '"final":""' : '"kriz":""'}}`, o => metin(o.yorum) && metin(son ? o.final : o.kriz)),
      o => yaz({ a: n + 1, s: [...p.s, { yorum: temiz(o.yorum, 500), y: Math.min(5, Math.max(1, Number(o.y) || 3)), kriz: temiz(o.kriz, 400), final: son ? temiz(o.final, 800) : "" }] }),
      () => ({ yorum: "“Çözümü beğendim, peçeteyi beğenmedim.”", y: 3 + (n % 2), kriz: KRIZ[n % KRIZ.length], final: "Gece sağ salim kapandı. Ortaklık sürüyor, hesap Ra'ya kesildi." }));
  }
};

// B. Jüri
const JURI = {
  html: (p) => {
    const i = Math.floor(p.a / 2), savci = KISI[(i + p.tur) % 2], avukat = KISI[(i + p.tur + 1) % 2];
    if (i >= 2) return soz("Mahkeme dağıldı.") + bitti(p);
    if (!(p.a % 2)) return soz(`${i + 1}. dava. ${AD[savci]} savcı, ${AD[avukat]} avukat olacak.`) + zk("dava", "Davayı getir");
    let h = soz(`⚖️ ${p.dava}`) + not(`Savcı: ${AD[savci]} · Avukat: ${AD[avukat]}. Önce yüksek sesle birer dakika savunun, sonra en güçlü cümlenizi yazın.`);
    if (p.hukum) return h + `<div class="ms-diploma">${kod(p.hukum)}</div>` + dugme("sonraki", "Devam ›");
    h += yazisma(`dava${i}`, "En güçlü cümlen");
    return ikisi(`dava${i}`) ? h + zk("hukum", "Hâkim Ra karar versin") : h;
  },
  dava: (p) => is(() => sor(`Saçma ve komik bir dava konusu uydur (kimin kime ne için dava açtığı, en çok 40 kelime). Bir taraf suçlayacak, öbürü savunacak. SADECE JSON: {"dava":""}`, o => metin(o.dava)),
    o => yaz({ a: p.a + 1, dava: temiz(o.dava, 400), hukum: "" }), () => ({ dava: DAVA[(Math.floor(p.a / 2) + p.tur) % DAVA.length] })),
  hukum: (p) => {
    const i = Math.floor(p.a / 2);
    is(() => sor(`Sen Hâkim Ra'sın, huysuz bir kedi. Dava: ${p.dava}\nSavcı ${AD[KISI[(i + p.tur) % 2]]}. Alperen'in sözü: ${hamle(`dava${i}`, "alperen")}\nZeynep'in sözü: ${hamle(`dava${i}`, "zeynep")}\nİkisine 10 üzerinden puan ver ve komik kararını açıkla (en çok 80 kelime). SADECE JSON: {"hukum":""}`, o => metin(o.hukum)),
      o => yaz({ hukum: temiz(o.hukum, 700) }), () => ({ hukum: "Hâkim Ra uyuyakaldı. Hükmü siz verin: kaybeden mama alır." }));
  },
  sonraki: (p) => yaz({ a: p.a + 1, hukum: "" })
};

// D. Şarkı
const MUZIK = {
  html: (p) => {
    if (p.sozler) return soz("Melodiyi birlikte uydurup söyleyin. İsterseniz telefona kaydedin.") + `<p class="ms-metin" style="white-space:pre-line">${kod(p.sozler)}</p>` + bitti(p);
    const i = p.a, q = SARKI[i];
    if (!q) return soz("Malzeme tamam.") + zk("yazdir", "Sözleri yaz");
    const h = `<div class="ms-no">${i + 1}/${SARKI.length}</div>` + soz(q) + yazisma(`m${i}`, "Kısa yaz");
    return ikisi(`m${i}`) ? h + dugme("sonraki", "Sıradaki ›") : h;
  },
  sonraki: (p) => ikisi(`m${p.a}`) && yaz({ a: p.a + 1, mal: [...(p.mal || []), KISI.map(x => hamle(`m${p.a}`, x)).join(" / ")] }),
  yazdir: (p) => is(() => sor(`Şu cevaplardan ikisinin şarkısının sözlerini yaz: kafiyeli, komik ve sıcak, 2 kıta ve 1 nakarat, sonuna hangi bilinen türde söyleneceğini ekle. ${SARKI.map((q, i) => `${q} → ${p.mal?.[i] || ""}`).join("; ")} SADECE JSON: {"sozler":"satırlar \\n ile"}`, o => metin(o.sozler)),
    o => yaz({ sozler: temiz(o.sozler, 1500) }), () => ({ sozler: `${(p.mal || []).join("\n")}\n\nNakarat:\nBiz bu gece buradayız, Ra ile Luna evde!` }))
};

// F. Ayağa kalk
const KALKIN = {
  html: (p) => {
    const i = p.a, adet = 10;
    if (i >= adet) return soz("Alkışlar! Oturabilirsiniz.") + bitti(p);
    const g = KALK[(p.tur * adet + i) % KALK.length], yapan = KISI[(i + p.tur) % 2];
    return `<div class="ms-no">${i + 1}/${adet}</div>` + (yapan === D.ben() ? gizli(kod(g)) + soz("Konuşmadan ya da yalnız ses çıkararak yap; eşin tahmin etsin.") : soz(`${AD[yapan]} yapıyor, sen tahmin et.`)) + dugme("sonraki", "Bildi ✅ / geç ›", i);
  },
  sonraki: (p, i) => { if (p.a === i) yaz({ a: i + 1 }); }
};

// G. Zihin okuma
const ZIH = {
  html: (p) => {
    const i = p.a, q = ZIHIN[i], seri = not(`Tutan: ${p.tutan || 0}/${i}`);
    if (!q) return soz((p.tutan || 0) >= ZIHIN.length / 2 ? "Bu iş tehlikeli, birbirinizin aklını okuyorsunuz." : "Zihinler kapalıymış. Bir tur daha şart.") + seri + bitti(p);
    const k = `z${i}`;
    let h = `<div class="ms-no">Seviye ${i + 1}</div>` + soz(`${q.q} Konuşmadan, aynısını tutturmaya çalışın.`);
    if (ikisi(k)) return h + `<div class="ms-kendi">${KISI.map(x => `${AD[x]}: ${kod(hamle(k, x))}`).join("<br>")}</div>` + dugme("sonraki", ayniMi(k) ? "Tuttu! Devam ›" : "Tutmadı. Devam ›") + seri;
    if (hamle(k) !== undefined) return h + not(`${D.es()} bekleniyor.`);
    return h + (q.s ? secenek("sec", q.s) : girdi(k, "Tek kelime") + dugme("gonder", "Gönder", `'${k}'`)) + seri;
  },
  sec: (p, i) => oyna(`z${p.a}`, ZIHIN[p.a].s[i]),
  sonraki: (p) => ikisi(`z${p.a}`) && yaz({ a: p.a + 1, tutan: (p.tutan || 0) + (ayniMi(`z${p.a}`) ? 1 : 0) })
};
function ayniMi(k) { const [a, z] = KISI.map(x => String(hamle(k, x)).trim().toLocaleLowerCase("tr").replace(/ı/g, "i")); return a === z; }

const MOTOR = [SORGU, STUDYO, RESTORAN, JURI, MUZIK, KALKIN, ZIH];
const EYLEM = {
  bolum: (i) => { const p = kayit(); hata = ""; bolumAc(i, p); },
  bastan: () => { const p = kayit(); hata = ""; bolumAc(0, p && { tur: p.tur }); },
  gonder: (k) => { const v = okuGirdi(k); if (v) oyna(k, v); }
};
export function prYap(eylem, ...x) {
  if (EYLEM[eylem]) return EYLEM[eylem](...x);
  const p = kayit();
  if (p) MOTOR[p.b]?.[eylem]?.(p, ...x);
}
let sonAdim = "";
export function prHtml() {
  const p = kayit(), geri = `<button class="kk-d tam" onclick="kkPanel('oy-masa')">‹ Masa gecesine dön</button>`;
  if (!p) return `<div class="ms">${soz("Birbirine benzemeyen yedi bölüm, uç uca. Beğenmediğinizi atlayın. Biriniz başlatsın, ötekinde de açılır.")}${BOLUM.map((b, i) => `<button class="ms-secenek" onclick="prYap('bolum',${i})">${i + 1}. ${b.ad} <small>(~${b.dk} dk)</small></button>`).join("")}${dugme("bastan", "Baştan başla")}${geri}</div>`;
  const iz = `${p.o}:${p.b}:${p.a}:${p.tur}`;
  if (iz !== sonAdim) { sonAdim = iz; hata = ""; if (typeof setTimeout === "function") setTimeout(() => document.querySelector("#kkPanel .kk-cek")?.scrollTo?.(0, 0), 0); }
  return `<div class="ms"><div class="ms-kart"><div class="ms-no">Bölüm ${p.b + 1}/${BOLUM.length} · ${BOLUM[p.b].ad}</div>${MOTOR[p.b].html(p)}${hata ? not(hata) : ""}</div><div class="ms-alt">${p.b > 0 ? dugme("bolum", "‹ Önceki bölüm", p.b - 1, "") : ""}${p.b < BOLUM.length - 1 ? dugme("bolum", "Bölümü atla ›", p.b + 1, "") : ""}${dugme("bastan", "Baştan", "", "")}</div>${geri}</div>`;
}
panelEkle("oy-program", () => ({ ad: "🎬 Gece programı", ic: prHtml() }), { ortak: true });
