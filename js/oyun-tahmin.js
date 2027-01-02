// Birinin kurduğu, ötekinin çözdüğü oyunlar: kasa hırsızı, yalancı pati, yasak kelime, burnunun dibinde, yarım resim.
import { zar } from "./gizem-bulmaca.js?v=9.92.1";
import { radarOku, radarYaz } from "./firebase.js?v=9.92.1";
import { resimAc, kucult } from "./ev-esya.js?v=9.92.1";
import { D, YENI, dugme, karsi, skor } from "./oyun-kap.js?v=9.92.1";
import { YASAK, YARATIK } from "./oyun-havuz-2.js?v=9.92.1";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.92.1";
import { konuMu } from "./suzgec.js?v=9.92.1";

const el = (i) => document.getElementById(i);
const giris = (id, ad, eylem, yer, yazi, uz = 40) => `<div class="kk-ekle"><input id="${id}" maxlength="${uz}" placeholder="${yer}" autocomplete="off" enterkeyhint="done" onkeydown="if(event.key==='Enter')oyunYap('${ad}','${eylem}')" /><button class="kk-d dolu" onclick="oyunYap('${ad}','${eylem}')">${yazi}</button></div>`;
const al = (id) => { const i = el(id), s = (i?.value || "").replace(/\s+/g, " ").trim(); if (!s) i?.focus(); return s; };
const sil = (id) => { const i = el(id); if (i) i.value = ""; };
const cizgi = `<hr class="oy-cizgi">`;

// ---- kasa: "kasa-kur" { v: "0314" }, sonuç v "0123,0314", Luna'nın kasasıysa başında L ----
const KS = ["🐟", "🧶", "🥛", "🐭", "🐦", "🦴"], DENEME = 8;
export function kasaBak(tahmin, sifre) { const yer = [...tahmin].filter((x, i) => x === sifre[i]).length; return [yer, [...tahmin].filter(x => sifre.includes(x)).length - yer]; }
const lunaSifre = (t, k) => { const z = zar(`kasa-${t}-${k}`), l = [0, 1, 2, 3, 4, 5]; return Array.from({ length: 4 }, () => l.splice(z(l.length), 1)[0]).join(""); };
const kasaSatir = (v, not = "") => `<div class="ks-sat">${[0, 1, 2, 3].map(i => `<i class="${v[i] === undefined ? "bos" : ""}">${v[i] === undefined ? "" : KS[v[i]]}</i>`).join("")}<small>${not}</small></div>`;
const kasaTus = (v, kim) => `<div class="ks-tus">${KS.map((x, i) => `<button ${v.includes(String(i)) ? "disabled" : ""} onclick="oyunYap('kasa','tus','${kim}',${i})">${x}</button>`).join("")}<button title="Sil" onclick="oyunYap('kasa','tus','${kim}',-1)">⌫</button></div>`;
const kasaSoz = ([a, b]) => (a === 4 ? "Açıldı!" : a || b ? [a ? `${a} yeri doğru` : "", b ? `${b} yanlış yerde` : ""].filter(Boolean).join(", ") : "hiçbiri yok");
function kasaSifre(t, k) { const y = D.oku(t, "kasa", k)?.v || ""; if (y[0] === "L" || (k === D.ben() && D.yarim("kasa").luna)) return lunaSifre(t, k); return D.oku(t, "kasa-kur", karsi(k))?.v || ""; }
YENI.kasa = {
  ikon: "🔐", ad: "Kasa hırsızı", alt: "Şifreni kur, onunkini kır",
  puan: (a) => a.puan,
  durum(t) { return D.bitti("kasa") || D.oku(t, "kasa-kur", D.esId()) || !D.oku(t, "kasa-kur", D.ben()) ? null : [`${D.es()} şifresini daha kurmadı`, false]; },
  yap: {
    tus(kim, i) { const y = D.yarim("kasa"), v = y[kim] || ""; D.yarimYaz("kasa", { ...y, [kim]: i < 0 ? v.slice(0, -1) : v.length < 4 && !v.includes(String(i)) ? v + i : v }); D.ciz(); },
    kur() { const t = D.bugun(), v = D.yarim("kasa").kur || ""; if (v.length < 4 || D.oku(t, "kasa-kur", D.ben())) return; D.kaydet(t, "kasa-kur", { v }); D.ciz(); },
    luna() { D.yarimYaz("kasa", { ...D.yarim("kasa"), luna: 1 }); D.ciz(); },
    dene() {
      const t = D.bugun(), y = D.yarim("kasa"), v = y.den || "", s = kasaSifre(t, D.ben()), l = y.l || [];
      if (v.length < 4 || !s || D.bitti("kasa")) return;
      if (l.includes(v)) { D.toast("Bunu zaten denedin."); return; }
      const yeni = [...l, v];
      D.yarimYaz("kasa", { ...y, l: yeni, den: "" });
      if (v === s || yeni.length >= DENEME) D.bitir("kasa", v !== s ? 0 : yeni.length <= 4 ? 3 : yeni.length <= 6 ? 2 : 1, `${y.luna ? "L" : ""}${yeni.join(",")}`); else D.ciz();
    }
  },
  html(t) {
    const kur = D.oku(t, "kasa-kur", D.ben()), a = D.oku(t, "kasa", D.ben()), b = D.oku(t, "kasa", D.esId()), y = D.yarim("kasa"), es = D.kod(D.es()), s = kasaSifre(t, D.ben());
    const dok = (r, k) => { const l = String(r.v).replace("L", "").split(","), g = kasaSifre(t, k); return l.map(v => kasaSatir(v, kasaSoz(kasaBak(v, g)))).join(""); };
    if (!kur) return `<p class="oy-soru">${es} için bir şifre kur</p>${kasaSatir(y.kur || "")}${kasaTus(y.kur || "", "kur")}${dugme("kasa", "kur", "Kasayı kilitle")}<small class="muted">Dört farklı şey, sırası önemli. Sonra onun kasasını kırarsın.</small>`;
    const benim = `${cizgi}<div class="kk-alt">Senin kasan</div>${kasaSatir(kur.v)}<div class="kk-tamam">${b ? (b.v[0] === "L" ? `${es} Luna'nın kasasıyla oynadı.` : b.puan ? `${es} ${b.v.split(",").length}. denemede açtı.` : `${es} açamadı!`) : `${es} daha açamadı.`}</div>`;
    if (a) return `<div class="kk-tamam">${a.puan ? `Kasayı ${a.v.split(",").length}. denemede açtın! ${"⭐".repeat(a.puan)}` : "Kasa açılmadı. Şifre buydu:"}</div>${a.puan ? "" : kasaSatir(s)}${dok(a, D.ben())}${benim}`;
    if (!s) return `${D.bekle(`${D.es()} şifresini kurunca kasası burada açılacak.`)}${dugme("kasa", "luna", "Beklemeden Luna'nın kasasını dene", "", "tam")}${benim}`;
    const l = y.l || [];
    return `<p class="oy-soru">${y.luna ? "Luna'nın" : `${es}'in`} kasasını aç</p>${l.map(v => kasaSatir(v, kasaSoz(kasaBak(v, s)))).join("")}${kasaSatir(y.den || "", `${DENEME - l.length} denemen var`)}${kasaTus(y.den || "", "den")}${dugme("kasa", "dene", "Dene")}<small class="muted">Dört denemede açarsan üç yıldız.</small>`;
  }
};

// ---- yalancı pati: "yalanci-yaz" { v: [üç cümle], y: yalanın sırası }, sonuç v: seçtiğim cümle ----
let yalan = -1;
YENI.yalanci = {
  ikon: "🤥", ad: "Yalancı pati", alt: "İki doğru, bir yalan",
  puan: (a, b) => Math.max(a.puan ? 2 : 0, b?.puan === 0 ? 3 : 0),
  durum(t) { return D.bitti("yalanci") || D.oku(t, "yalanci-yaz", D.esId()) || !D.oku(t, "yalanci-yaz", D.ben()) ? null : [`${D.es()} daha yazmadı`, false]; },
  yap: {
    isaret(i) { yalan = i; D.ciz(); },
    yolla() {
      const t = D.bugun(), l = [0, 1, 2].map(i => (el(`ylYaz${i}`)?.value || "").replace(/\s+/g, " ").trim().slice(0, 90)), bos = l.findIndex(s => !s);
      if (bos >= 0) { el(`ylYaz${bos}`)?.focus(); return; }
      if (yalan < 0) { D.toast("Hangisi yalan? Yanındaki yuvarlağa dokun."); return; }
      if (!D.temiz(l.join(" ")) || D.oku(t, "yalanci-yaz", D.ben())) return;
      [0, 1, 2].forEach(i => sil(`ylYaz${i}`));
      D.kaydet(t, "yalanci-yaz", { v: l, y: yalan });
      yalan = -1;
      D.ciz();
    },
    sec(i) { const e = D.oku(D.bugun(), "yalanci-yaz", D.esId()); if (e) D.bitir("yalanci", i === e.y ? 2 : 0, i); }
  },
  html(t) {
    const m = D.oku(t, "yalanci-yaz", D.ben()), e = D.oku(t, "yalanci-yaz", D.esId()), a = D.oku(t, "yalanci", D.ben()), b = D.oku(t, "yalanci", D.esId()), es = D.kod(D.es());
    const liste = (x, sec) => x.v.map((s, i) => `<div class="yl-soz ${i === x.y ? "yalan" : ""}"><span>${i === x.y ? "🤥" : "✓"}</span><div>${D.kod(s)}${sec === i ? `<small>${i === x.y ? "yakalandı" : "buna yalan denildi"}</small>` : ""}</div></div>`).join("");
    const yaz = m ? `<div class="kk-alt">Senin üç cümlen</div>${liste(m, b?.v)}<div class="kk-tamam">${b ? (b.puan ? `${es} yalanını yakaladı.` : `${es} yalanını yuttu! Üç puan sende.`) : `${es} daha tahmin etmedi.`}</div>`
      : `<p class="oy-soru">Bugününden iki doğru, bir yalan yaz</p>${[0, 1, 2].map(i => `<div class="yl-yaz"><input id="ylYaz${i}" maxlength="90" placeholder="${["Bugün başıma gelen bir şey", "Bir tane daha", "Bir tane daha"][i]}" autocomplete="off" /><button aria-label="Bu yalan" aria-pressed="${yalan === i}" class="${yalan === i ? "sec" : ""}" onclick="oyunYap('yalanci','isaret',${i})">🤥</button></div>`).join("")}${dugme("yalanci", "yolla", `${es}'e gönder`)}<small class="muted">Yalan olanın yanındaki 🤥 işaretine dokun. Yalanın yakalanmazsa üç puan.</small>`;
    const bul = !e ? `<div class="oy-not">${es} yazınca yalanını burada arayacaksın.</div>` : a ? `<div class="kk-alt">${es} yazmıştı</div>${liste(e, a.v)}<div class="kk-tamam">${a.puan ? "Yalanı yakaladın! 🎉" : `Yanıldın, ${es} seni kandırdı.`}</div>` : `<p class="oy-soru">${es}'in bugünü. Hangisi yalan?</p>${e.v.map((s, i) => `<button class="yl-soz" onclick="oyunYap('yalanci','sec',${i})"><span>❔</span><div>${D.kod(s)}</div></button>`).join("")}`;
    return e && !a ? `${bul}${cizgi}${yaz}` : `${yaz}${cizgi}${bul}`;
  }
};

// ---- yasak kelime: "yasak-yaz" { v: cümle }, sonuç v: son tahmin ----
const yasakKelime = (t, k) => D.sec("yasak", YASAK, t, 2)[k === "alperen" ? 0 : 1];
// Cümledeki yasak: kelimenin kendisi ya da yasak bir kökle başlayan bir söz.
export function yasakBul(cumle, [kelime, yasak]) {
  const l = String(cumle).split(/[\s'’.,!?;:()"“”-]+/).map(D.sadelestir).filter(Boolean), butun = l.join(" ");
  return [...kelime.split(" "), ...yasak].find(y => { const k = y.split(" ").map(D.sadelestir).join(" "); return k.includes(" ") ? butun.includes(k) : l.some(s => (k.length <= 2 ? s === k : s.startsWith(k.length > 5 ? k.slice(0, -1) : k))); }) || "";
}
YENI.yasak = {
  ikon: "🤐", ad: "Yasak kelime", alt: "Yasaklılara değmeden anlat",
  puan: (a, b) => Math.max(a.puan, b?.puan ? 2 : 0),
  durum(t) { return D.bitti("yasak") || D.oku(t, "yasak-yaz", D.esId()) || !D.oku(t, "yasak-yaz", D.ben()) ? null : [`${D.es()} daha anlatmadı`, false]; },
  yap: {
    yolla() {
      const t = D.bugun(), s = al("ysYaz"), w = yasakKelime(t, D.ben());
      if (!s || D.oku(t, "yasak-yaz", D.ben())) return;
      const y = yasakBul(s, w);
      if (y) { D.toast(`🚫 “${y}” yasak! Başka türlü anlat.`); return; }
      if (s.length < 8) { D.toast("Biraz daha anlat."); return; }
      if (!D.temiz(s)) return;
      sil("ysYaz");
      D.kaydet(t, "yasak-yaz", { v: s.slice(0, 140) });
      D.ciz();
    },
    bil() {
      const t = D.bugun(), s = al("ysBil"), w = yasakKelime(t, D.esId())[0], y = D.yarim("yasak"), n = (y.n || 0) + 1;
      if (!s || !D.oku(t, "yasak-yaz", D.esId()) || D.bitti("yasak")) return;
      sil("ysBil");
      D.yarimYaz("yasak", { n, son: s });
      const dogru = D.yakin(s, w);
      if (dogru || n >= 3) D.bitir("yasak", dogru ? 4 - n : 0, s.slice(0, 40)); else D.ciz();
    }
  },
  html(t) {
    const m = D.oku(t, "yasak-yaz", D.ben()), e = D.oku(t, "yasak-yaz", D.esId()), a = D.oku(t, "yasak", D.ben()), b = D.oku(t, "yasak", D.esId()), es = D.kod(D.es()), w = yasakKelime(t, D.ben()), o = yasakKelime(t, D.esId())[0], y = D.yarim("yasak"), n = y.n || 0;
    const yaz = m ? `<div class="kk-alt">Sen anlattın: ${D.kod(w[0])}</div><div class="ys-bal">${D.kod(m.v)}</div><div class="kk-tamam">${b ? (b.puan ? `${es} bildi! 🎉` : `${es} bilemedi, “${D.kod(b.v)}” dedi.`) : `${es} daha tahmin etmedi.`}</div>`
      : `<p class="oy-soru">Anlat: <b>${D.kod(w[0])}</b></p><div class="ys-yasak">${w[1].map(x => `<span>🚫 ${D.kod(x)}</span>`).join("")}</div>${giris("ysYaz", "yasak", "yolla", "Tek cümleyle anlat", "Gönder", 140)}<small class="muted">Yasaklı sözleri ekleriyle bile yazamazsın.</small>`;
    const bil = !e ? `<div class="oy-not">${es} anlatınca tahmin sırası sana gelecek.</div>` : `<div class="kk-alt">${es} ne anlatıyor?</div><div class="ys-bal">${D.kod(e.v)}</div>${a ? `<div class="kk-tamam">${a.puan ? `Bildin: ${D.kod(o)} 🎉` : `Cevap ${D.kod(o)}, sen “${D.kod(a.v)}” dedin.`}</div>` : `${n ? `<div class="oy-not">“${D.kod(y.son)}” değil. ${3 - n} hakkın kaldı.</div>` : ""}<div class="oy-harf">${D.kod(D.ipucu(o, n))}</div>${giris("ysBil", "yasak", "bil", "Bence bu…", "Dene")}`}`;
    return e && !a ? `${bil}${cizgi}${yaz}` : `${yaz}${cizgi}${bil}`;
  }
};

// ---- burnunun dibinde: "burun-foto" { w, x, y } (odak 0-1), görüntü rooms/{oda}/radar/burun_<profil> { v, t } ----
const YAKIN = [9, 5, 2.6, 1];
let foto = null, yukleniyor = false, inen = {}, iniyor = "";
const resim = (v, x, y, kat) => `<div class="br-resim"><img alt="Yakından çekilmiş fotoğraf" src="${v}" style="transform-origin:${(x * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%;transform:scale(${kat})" /></div>`;
function indir(t, k) {
  const ad = `${t}-${k}`;
  if (inen[ad] !== undefined || iniyor === ad) return;
  iniyor = ad;
  radarOku(`burun_${k}`).then(r => { inen[ad] = r?.t === t && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.v || "") ? r.v : ""; }).finally(() => { iniyor = ""; D.ciz(); });
}
export const burunDogru = (s, w) => D.yakin(s, w) || (w.includes(" ") && D.yakin(s, w.split(" ").at(-1))) || (s.includes(" ") && D.yakin(s.split(" ").at(-1), w));
YENI.burun = {
  ikon: "🔍", ad: "Burnunun dibinde", alt: "Çok yakından çek, ne olduğunu bilsin",
  puan: (a, b) => Math.max(a.puan, b?.puan ? 2 : 0),
  durum(t) { return D.bitti("burun") || D.oku(t, "burun-foto", D.esId()) || !D.oku(t, "burun-foto", D.ben()) ? null : [`${D.es()} daha çekmedi`, false]; },
  yap: {
    async sec(g) { const d = g.files?.[0]; if (!d) return; try { foto = { v: kucult(await resimAc(d), 1100, 0.72), x: 0.5, y: 0.5 }; } catch { D.toast("Bu fotoğraf açılamadı."); } D.ciz(); },
    odak(e) { if (!foto) return; const r = e.currentTarget.getBoundingClientRect(); foto.x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); foto.y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); D.ciz(); },
    vazgec() { foto = null; D.ciz(); },
    async yolla() {
      const t = D.bugun(), w = al("brAd").slice(0, 30);
      if (!w || !foto || yukleniyor || D.oku(t, "burun-foto", D.ben()) || !D.temiz(w)) return;
      yukleniyor = true;
      const f = foto, oldu = await radarYaz(`burun_${D.ben()}`, { v: f.v, t });
      yukleniyor = false;
      if (!oldu) { D.toast("Fotoğraf buluta çıkmadı, internet gelince yeniden dene."); return; }
      sil("brAd");
      inen[`${t}-${D.ben()}`] = f.v;
      foto = null;
      D.kaydet(t, "burun-foto", { w, x: Number(f.x.toFixed(3)), y: Number(f.y.toFixed(3)) });
      D.ciz();
    },
    yeniden() { inen = {}; D.ciz(); },
    bil() {
      const t = D.bugun(), s = al("brBil"), e = D.oku(t, "burun-foto", D.esId()), y = D.yarim("burun"), n = (y.n || 0) + 1;
      if (!s || !e || D.bitti("burun")) return;
      sil("brBil");
      D.yarimYaz("burun", { n, son: s });
      const dogru = burunDogru(s, e.w);
      if (dogru || n >= 3) D.bitir("burun", dogru ? 4 - n : 0, s.slice(0, 40)); else D.ciz();
    }
  },
  html(t) {
    const m = D.oku(t, "burun-foto", D.ben()), e = D.oku(t, "burun-foto", D.esId()), a = D.oku(t, "burun", D.ben()), b = D.oku(t, "burun", D.esId()), es = D.kod(D.es()), y = D.yarim("burun"), n = y.n || 0;
    if (e) indir(t, D.esId());
    if (m) indir(t, D.ben());
    const goster = (k, r, kat) => { const v = inen[`${t}-${k}`]; return v ? resim(v, r.x, r.y, kat) : v === "" ? `<div class="oy-not">Fotoğraf şu an gelmedi.</div>${dugme("burun", "yeniden", "Yeniden dene", "", "tam")}` : D.bekle("Fotoğraf iniyor…"); };
    const cek = m ? `<div class="kk-alt">Sen çektin: ${D.kod(m.w)}</div>${goster(D.ben(), m, b ? 1 : 9)}<div class="kk-tamam">${b ? (b.puan ? `${es} bildi! 🎉` : `${es} bilemedi, “${D.kod(b.v)}” dedi.`) : `${es} daha tahmin etmedi.`}</div>`
      : foto ? `<p class="oy-soru">Nereye yaklaşsın? Fotoğrafa dokun.</p><div class="br-sec" onclick="oyunYap('burun','odak',event)"><img alt="Seçtiğin fotoğraf" src="${foto.v}" /><i style="left:${foto.x * 100}%;top:${foto.y * 100}%"></i></div><div class="kk-alt">${es} önce bunu görecek</div>${resim(foto.v, foto.x, foto.y, 9)}${giris("brAd", "burun", "yolla", "Bu ne? (cevap)", "Gönder", 30)}${dugme("burun", "vazgec", "Başka fotoğraf", "", "tam")}`
      : `<p class="oy-soru">Evden bir şeyin fotoğrafını çek</p><label class="kk-d dolu tam cf-ekle">📷 Fotoğraf çek ya da seç<input type="file" accept="image/*" hidden onchange="oyunYap('burun','sec',this)" /></label><small class="muted">Uygulama seçtiğin noktaya dokuz kat yaklaşır. Her yanlışta resim biraz uzaklaşır.</small>`;
    const bil = !e ? `<div class="oy-not">${es} çekince tahmin sırası sana gelecek.</div>` : `<div class="kk-alt">${es} neyin fotoğrafını çekti?</div>${goster(D.esId(), e, a ? 1 : YAKIN[n])}${a ? `<div class="kk-tamam">${a.puan ? `Bildin: ${D.kod(e.w)} 🎉` : `Cevap ${D.kod(e.w)}, sen “${D.kod(a.v)}” dedin.`}</div>` : `${n ? `<div class="oy-not">“${D.kod(y.son)}” değil, biraz uzaklaştım. ${3 - n} hakkın kaldı.</div>` : ""}${giris("brBil", "burun", "bil", "Bence bu…", "Dene")}`}`;
    return e && !a ? `${bil}${cizgi}${cek}` : `${cek}${cizgi}${bil}`;
  }
};

// ---- yarım resim: biri üst yarıyı, öteki alt yarıyı çizer. "yarimresim-cizgi" { v }, "yarimresim-ad" { v } ----
const ustMu = (t, k) => (zar(`yarim-${t}`)(2) === 0) === (k === "alperen");
let kalem = 1, taslak = null;
const cizgiler = () => { const t = D.bugun(); if (taslak?.t !== t) taslak = { t, l: D.yarim("yarimresim").l || [] }; return taslak.l; };
const isaret = (ust) => `<path class="yr-iz" d="M130 ${ust ? 320 : 0}v${ust ? -16 : 16}M190 ${ust ? 320 : 0}v${ust ? -16 : 16}"/>`;
const birlesik = (u, a) => `<svg class="yr-butun" viewBox="0 0 320 640" role="img" aria-label="Birlikte çizdiğiniz yaratık"><g>${D.cizgiSvg(D.guvenliResim(u))}</g><g transform="translate(0 320)">${D.cizgiSvg(D.guvenliResim(a))}</g></svg>`;
const parca = (t) => { const [p, q] = ["alperen", "zeynep"].map(k => ({ k, r: D.oku(t, "yarimresim-cizgi", k) })), ust = ustMu(t, "alperen") ? p : q, alt = ust === p ? q : p; return ust.r && alt.r ? birlesik(ust.r.v, alt.r.v) : ""; };
// Yapay zekâ puanı: ikisi de çizince bir kez istenir, "yarimresim-puan-ortak" { alperen: { y, d, not }, zeynep } ortak kayıtta durur.
const puanKaydi = (t) => D.oku(t, "yarimresim-puan", "ortak");
const toplamPuan = (x) => x.y + x.d;
let puanlanan = "", puanDenenen = "", puanHatasi = "";
// Gemini'nin cevabı: { ust: { yaraticilik, dogruluk, yorum }, alt: {...} }. Eksik ya da bozuksa null.
export function puanOku(cevap) {
  const al = (x) => { const y = Math.round(Number(x?.yaraticilik)), d = Math.round(Number(x?.dogruluk)), not = String(x?.yorum || "").replace(/\s+/g, " ").trim().slice(0, 140); return y >= 0 && y <= 10 && d >= 0 && d <= 10 ? { y, d, not: konuMu(not) ? "" : not } : null; };
  const ust = al(cevap?.ust), alt = al(cevap?.alt);
  return ust && alt ? { ust, alt } : null;
}
// İki yarıyı beyaz zemine çizer; ortadaki kesik çizgi yarıları ayırır.
function resimYap(ust, alt) {
  const c = document.createElement("canvas"); c.width = 320; c.height = 640;
  const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, 320, 640);
  x.strokeStyle = "#cbd5e1"; x.lineWidth = 2; x.setLineDash([8, 8]); x.beginPath(); x.moveTo(0, 320); x.lineTo(320, 320); x.stroke(); x.setLineDash([]);
  x.lineWidth = 6; x.lineCap = x.lineJoin = "round";
  [ust, alt].forEach((v, yari) => D.guvenliResim(v).forEach(s => {
    x.strokeStyle = D.RENK[Number(s[0])] || D.RENK[0];
    x.beginPath();
    D.nokta(s).split(" ").forEach((n, i) => { const [a, b] = n.split(",").map(Number); x[i ? "lineTo" : "moveTo"](a, b + yari * 320); });
    x.stroke();
  }));
  return c.toDataURL("image/png").split(",")[1];
}
async function puanla(t) {
  if (puanlanan === t || puanKaydi(t)) return;
  const [ust, alt] = (ustMu(t, "alperen") ? ["alperen", "zeynep"] : ["zeynep", "alperen"]).map(k => ({ k, v: D.oku(t, "yarimresim-cizgi", k)?.v }));
  if (!ust.v || !alt.v) return;
  puanlanan = puanDenenen = t; puanHatasi = "";
  D.ciz();
  try {
    const konu = D.sec("yaratik", YARATIK, t, 1)[0];
    const istem = `Bir "yarım resim" oyunu. Konu: "${konu}". Kesik çizginin üstündeki yarıyı (kafa) bir kişi, altındaki yarıyı (gövde) başka biri, birbirini görmeden parmakla çizdi. İki yarıyı ayrı ayrı ve adil puanla: "yaraticilik" (0-10: özgün fikir, ayrıntı, mizah) ve "dogruluk" (0-10: konuya ve çizdiği yarıya uygunluk, ne olduğunun anlaşılması). Her yarıya çizimde gördüğün bir şeyi söyleyen kısa, neşeli, Türkçe bir yorum yaz. Yalnız JSON ver: {"ust":{"yaraticilik":0,"dogruluk":0,"yorum":""},"alt":{"yaraticilik":0,"dogruluk":0,"yorum":""}}`;
    const p = puanOku(extractJsonObject(await callGemini([{ inlineData: { mimeType: "image/png", data: resimYap(ust.v, alt.v) } }, { text: istem }], true, { preferLite: false, sure: 40000 })));
    if (!p) throw new Error("Cevap okunamadı");
    // Bu sırada eşin telefonu puanladıysa onunki kalır.
    if (!puanKaydi(t)) D.yaz(D.kimlik(t, "yarimresim-puan", "ortak"), { t, [ust.k]: p.ust, [alt.k]: p.alt });
  } catch (e) {
    puanHatasi = e?.message === "NO_KEY" ? "Puanlamak için bu telefonda yapay zekâ anahtarı gerekli (Ayarlar)." : "Yapay zekâ şu an puan veremedi.";
  }
  puanlanan = "";
  D.ciz();
}
function puanHtml(t) {
  const p = puanKaydi(t), es = D.kod(D.es());
  if (!p) {
    if (puanlanan === t) return D.bekle("Yapay zekâ çizimlere bakıyor…");
    if (puanDenenen !== t) setTimeout(() => puanla(t), 0);
    return `${puanHatasi ? `<div class="oy-not">${puanHatasi}</div>` : ""}${dugme("yarimresim", "puanla", "Yapay zekâya puanlat", "", "tam")}`;
  }
  const ben = p[D.ben()], o = p[D.esId()], a = toplamPuan(ben), b = toplamPuan(o);
  const satir = (ad, x, ust) => `<div class="kk-is"><span class="kk-ik">${ust ? "🙂" : "👕"}</span><div><b>${ad} (${ust ? "kafa" : "gövde"}): yaratıcılık ${x.y}/10, doğruluk ${x.d}/10</b><small>${D.kod(x.not)}</small></div></div>`;
  return `${skor(a, b, es)}<div class="kk-tamam">${a === b ? "Yapay zekâya göre berabere!" : a > b ? "Bu turu sen kazandın! 🏆" : `Bu turu ${es} kazandı.`}</div>${satir("Sen", ben, ustMu(t, D.ben()))}${satir(es, o, ustMu(t, D.esId()))}`;
}
export function yarimKur() { D.TUVAL.yrTuval = { panel: "oy-yarimresim", dolu: () => cizgiler().join(" ").length >= 2600, renk: () => kalem, bitti: (v) => { cizgiler().push(v); D.yarimYaz("yarimresim", { l: cizgiler() }); } }; }
YENI.yarimresim = {
  ikon: "🖍️", ad: "Yarım resim", alt: "Yarısını sen çiz, yarısını o; yapay zekâ puanlar",
  // Yapay zekânın yüksek verdiği 3, öteki 1; berabere ya da puanlanmamışsa ikisi de 3.
  puan(a, b, t, k) { if (b?.puan === undefined) return 1; const p = puanKaydi(t); return !p?.[k] || toplamPuan(p[k]) >= toplamPuan(p[karsi(k)]) ? 3 : 1; },
  yap: {
    kalem(i) { kalem = i; D.ciz(); },
    puanla() { puanla(D.bugun()); },
    geri(hepsi) { const l = cizgiler(); if (hepsi) l.length = 0; else l.pop(); D.yarimYaz("yarimresim", { l }); D.ciz(); },
    yolla() { const t = D.bugun(), l = cizgiler(); if (l.join("").length < 12) { D.toast("Önce bir şeyler çiz."); return; } if (D.oku(t, "yarimresim-cizgi", D.ben())) return; D.kaydet(t, "yarimresim-cizgi", { v: l.join(" ") }); D.bitir("yarimresim", 1, 1); },
    adla() { const t = D.bugun(), s = al("yrAd").slice(0, 30); if (!s || !D.temiz(s)) return; sil("yrAd"); D.kaydet(t, "yarimresim-ad", { v: s }); D.ciz(); }
  },
  html(t) {
    const m = D.oku(t, "yarimresim-cizgi", D.ben()), ust = ustMu(t, D.ben()), es = D.kod(D.es()), konu = D.sec("yaratik", YARATIK, t, 1)[0], butun = parca(t);
    const adlar = (g) => ["alperen", "zeynep"].map(k => D.oku(g, "yarimresim-ad", k)?.v).filter(Boolean).map(s => `“${D.kod(s)}”`).join(" ya da ");
    const eski = D.gunler("yarimresim-cizgi").filter(g => g !== t).map(g => [g, parca(g)]).filter(x => x[1]);
    const duvar = eski.length ? `${cizgi}<div class="kk-alt">Duvardaki yaratıklar</div><div class="yr-duvar">${eski.map(([g, s]) => `<div>${s}<small>${adlar(g) || "adsız"}</small></div>`).join("")}</div>` : "";
    if (!m) return `<p class="oy-soru">${ust ? "Kafasını" : "Gövdesini"} çiz: <b>${D.kod(konu)}</b></p>${D.tuval(`${isaret(ust)}${D.cizgiSvg(cizgiler())}`, 'id="yrTuval"')}${D.kalemHtml(kalem, "yrKalem", "yrGeri").replace(/yrKalem\(/g, "oyunYap('yarimresim','kalem',").replace(/yrGeri\(/g, "oyunYap('yarimresim','geri',")}${dugme("yarimresim", "yolla", "Yarımı teslim et")}<small class="muted">${ust ? "Boynu alttaki iki çizgide bitir" : "Boynu üstteki iki çizgiden başlat"}, ${es} ${ust ? "gövdeyi" : "kafayı"} görmeden çiziyor.</small>`;
    if (!butun) return `${D.tuval(`${isaret(ust)}${D.cizgiSvg(D.guvenliResim(m.v))}`)}${D.bekle(`${D.es()} öteki yarısını çizince yaratık birleşecek.`)}${duvar}`;
    const ad = D.oku(t, "yarimresim-ad", D.ben());
    return `<p class="oy-soru">${D.kod(konu)}</p>${butun}${puanHtml(t)}${adlar(t) ? `<div class="kk-tamam">Adı: ${adlar(t)}</div>` : ""}${ad ? "" : giris("yrAd", "yarimresim", "adla", "Bu yaratığın adı ne olsun?", "Adını koy", 30)}${duvar}`;
  }
};
