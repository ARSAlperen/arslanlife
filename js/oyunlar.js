// Günün oyunları: gizemin yanında her gün altı oyundan dördü. Hangileri ve soruları tarihten hesaplanır, iki telefonda aynıdır.
// shared.oyun [{ id: "<gün no % 14>-<oyun>-<profil>", updatedAt, t: tarih, puan: 0-3, v }]. Halka kimlik: 14 günden eskisi üstüne yazılır, kayıt büyümez.
// Çizimler ayrı durur: "cizim-<gün no % 2>-<profil>". Yarım kalan oyun yalnız bu telefonda durur (YARIM).
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=8.81.0";
import { pushSharedToCloud } from "./firebase.js?v=8.81.0";
import { panelEkle, kutuEkle, ORTAK_PANEL } from "./panel.js?v=8.81.0";
import { eseBildir } from "./jarvis-beyin.js?v=8.81.0";
import { gunEkle } from "./brifing.js?v=8.81.0";
import { gunNo, zar } from "./gizem-bulmaca.js?v=8.81.0";
import { gizemDurumu } from "./gizem.js?v=8.81.0";
import { TELEPATI, EMOJI, KELIME, CIZIM } from "./oyun-havuz.js?v=8.81.0";

const ben = () => state.config.profile || "alperen", esId = () => partnerProfileId(), es = () => profileDisplayName(esId());
const IKI = ["alperen", "zeynep"];
const cizPanel = () => window.kkCiz?.();
const kod = (s) => escapeHtml(String(s ?? ""));

export const OYUN = {
  telepati: { ikon: "🔮", ad: "Telepati", alt: "Beş soru: sen ne dersin, o ne der?" },
  emoji: { ikon: "🎬", ad: "Emoji bilmecesi", alt: "Dört emoji dizisi, dört cevap" },
  kelime: { ikon: "🔤", ad: "Kelime düellosu", alt: "Aynı gizli kelime, altı hak" },
  hiz: { ikon: "⚡", ad: "Hız düellosu", alt: "Sayıları sırayla bul, üç hak" },
  cizim: { ikon: "🎨", ad: "Çiz ve tahmin et", alt: "Sen çiz, o bilsin; o çizsin, sen bil" },
  labirent: { ikon: "🧭", ad: "Kör labirent", alt: "Duvarları yalnız eşin görür, yolu o tarif eder" }
};
const AD = Object.keys(OYUN);
// Altıdan dördü: dışarıda kalan ikili 15 gün boyunca tekrar etmez.
const CIFT = AD.flatMap((a, i) => AD.slice(i + 1).map(b => [a, b]));
export const gununOyunlari = (t) => { const x = CIFT[(gunNo(t) * 4) % CIFT.length]; return AD.filter(a => !x.includes(a)); };
// Havuzdan günün soruları: karışık ama sabit sıra, havuz bitmeden tekrar yok.
const sira = {};
function sec(ad, havuz, t, kac) {
  if (!sira[ad]) { const z = zar(`oyun-${ad}`), l = havuz.map((_, i) => i), k = []; while (l.length) k.push(l.splice(z(l.length), 1)[0]); sira[ad] = k; }
  return Array.from({ length: kac }, (_, i) => havuz[sira[ad][(gunNo(t) * kac + i) % havuz.length]]);
}

// ---- kayıt ----
const kimlik = (t, oyun, k) => `${oyun === "cizim-resim" ? `cizim-${gunNo(t) % 2}` : `${gunNo(t) % 14}-${oyun}`}-${k}`;
const oku = (t, oyun, k) => { const id = kimlik(t, oyun, k), x = (state.shared.oyun || []).find(y => y?.id === id); return x?.t === t ? x : null; };
function kaydet(t, oyun, veri) {
  const id = kimlik(t, oyun, ben());
  state.shared.oyun = [...(state.shared.oyun || []).filter(x => x?.id !== id), { id, updatedAt: Date.now(), t, ...veri }];
  saveLocal();
  pushSharedToCloud(true);
}
const YARIM = "arslanlife_oyun";
function yarim(oyun) { try { const x = JSON.parse(localStorage.getItem(YARIM)); return (x?.t === todayISO() && x.k === ben() && x[oyun]) || {}; } catch { return {}; } }
function yarimYaz(oyun, v) {
  let x = null;
  try { x = JSON.parse(localStorage.getItem(YARIM)); } catch {}
  if (x?.t !== todayISO() || x.k !== ben()) x = { t: todayISO(), k: ben() };
  x[oyun] = v;
  try { localStorage.setItem(YARIM, JSON.stringify(x)); } catch {}
}
const bitti = (t, oyun, k) => oku(t, oyun, k)?.puan !== undefined;
function bitir(oyun, puan, v) {
  const t = todayISO();
  if (bitti(t, oyun, ben())) return;
  kaydet(t, oyun, { puan, v });
  const l = gununOyunlari(t), n = l.filter(o => bitti(t, o, ben())).length, esBitti = l.every(o => bitti(t, o, esId()));
  // Günde en çok iki bildirim: ilk oyunda ve hepsi bitince.
  if (n === l.length) eseBildir("🎲 Günün oyunları", esBitti ? "İkiniz de bitirdiniz, sonuçlar açıldı!" : `${profileDisplayName()} bütün oyunları bitirdi. Sıra sende.`, { git: "panel&ad=oyunlar" });
  else if (n === 1 && !l.some(o => bitti(t, o, esId()))) eseBildir("🎲 Günün oyunları", `${profileDisplayName()} ${OYUN[oyun].ad} oynadı, sıra sende.`, { git: "panel&ad=oyunlar" });
  cizPanel();
}

// ---- puan: her oyun kişi başı en çok 3 ----
export function oyunPuani(t, oyun, k) {
  const a = oku(t, oyun, k), b = oku(t, oyun, k === "alperen" ? "zeynep" : "alperen");
  if (a?.puan === undefined) return 0;
  if (oyun === "telepati") { if (b?.puan === undefined) return 0; const n = telepatiTuttu(t, k); return n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0; }
  if (oyun === "hiz") return b?.puan === undefined ? 1 : a.v <= b.v ? 3 : 1;
  // Çizimde iyi çizen de kazanır: eşin bildiyse puanına en az 2 yazılır.
  if (oyun === "cizim") return Math.max(a.puan, b?.puan ? 2 : 0);
  return Math.max(0, Math.min(3, Number(a.puan) || 0));
}
const pazartesi = (t) => gunEkle(t, -((new Date(`${t}T12:00:00Z`).getUTCDay() + 6) % 7));
const gunPuani = (t, k) => gununOyunlari(t).reduce((s, o) => s + oyunPuani(t, o, k), 0);
export const haftaPuani = (bas, k) => Array.from({ length: 7 }, (_, i) => gunEkle(bas, i)).filter(t => t <= todayISO()).reduce((s, t) => s + gunPuani(t, k), 0);
const ODUL = ["kaybeden çayı demler", "kazanan filmi seçer", "kaybeden kahvaltıyı hazırlar", "kazanana on dakika masaj", "kaybeden bulaşığı toplar", "kazanan tatlıyı seçer", "kaybeden kedilerin nöbetini tutar", "kazanan pazar planını yapar"];
const odul = (bas) => ODUL[Math.floor(gunNo(bas) / 7) % ODUL.length];

// ---- telepati: v "01011|10100" (kendi cevabım | onun için tahminim) ----
const telepatiSoru = (t) => sec("telepati", TELEPATI, t, 5);
function telepatiTuttu(t, k) {
  const a = String(oku(t, "telepati", k)?.v || "").split("|")[1] || "", b = String(oku(t, "telepati", k === "alperen" ? "zeynep" : "alperen")?.v || "").split("|")[0] || "";
  return [...a].filter((x, i) => x === b[i]).length;
}
export function oyunTelepati(x) {
  const y = yarim("telepati"), v = `${y.v || ""}${x ? 1 : 0}`;
  yarimYaz("telepati", { v });
  if (v.length >= 10) bitir("telepati", 0, `${[...v].filter((_, i) => i % 2 === 0).join("")}|${[...v].filter((_, i) => i % 2).join("")}`); else cizPanel();
}
function telepatiHtml(t) {
  const l = telepatiSoru(t), a = oku(t, "telepati", ben()), b = oku(t, "telepati", esId());
  if (a) {
    if (!b) return bekle("Cevapların kayıtlı. O da bitirince kim kimi ne kadar tanıyor, açılacak.");
    const [b1, b2] = a.v.split("|"), [e1, e2] = b.v.split("|"), n = telepatiTuttu(t, ben()), m = telepatiTuttu(t, esId());
    return `<div class="oy-skor"><b>${n}/5</b><span>Sen onu bildin</span><b>${m}/5</b><span>${kod(es())} seni bildi</span></div>
      ${l.map((s, i) => `<div class="kk-is"><span class="kk-ik">${b1[i] === e1[i] ? "💞" : "↔️"}</span><div><b>Sen: ${kod(s[b1[i]])}. ${kod(es())}: ${kod(s[e1[i]])}</b><small>Sen onu ${b2[i] === e1[i] ? "bildin ✓" : "bilemedin"}, o seni ${e2[i] === b1[i] ? "bildi ✓" : "bilemedi"}</small></div></div>`).join("")}`;
  }
  const n = (yarim("telepati").v || "").length, s = l[Math.floor(n / 2)];
  return `<div class="oy-adim">${Math.floor(n / 2) + 1} / 5</div><p class="oy-soru">${n % 2 ? `${kod(es())} hangisini seçer?` : "Sen hangisini seçersin?"}</p>
    <div class="oy-iki ${n % 2 ? "es" : ""}">${s.map((x, i) => `<button onclick="oyunTelepati(${i})">${kod(x)}</button>`).join("")}</div>`;
}

// ---- emoji: yarım { i, dene, sonuc: "1010" } ----
const emojiSoru = (t) => sec("emoji", EMOJI, t, 4);
export const sadelestir = (s) => String(s || "").toLocaleLowerCase("tr-TR").replace(/[çğıöşüâî]/g, c => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i" })[c]).replace(/[^a-z0-9]/g, "");
export function yakin(a, b) {
  a = sadelestir(a); b = sadelestir(b);
  if (!a || !b) return false;
  if (a === b) return true;
  // Uzun cevapta bir iki harflik yazım hatası sayılmaz.
  const pay = b.length >= 14 ? 2 : b.length >= 7 ? 1 : 0;
  if (!pay || Math.abs(a.length - b.length) > pay) return false;
  let d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const y = [i]; for (let j = 1; j <= b.length; j++) y[j] = Math.min(d[j] + 1, y[j - 1] + 1, d[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); d = y; }
  return d[b.length] <= pay;
}
export function oyunEmoji(gec) {
  const t = todayISO(), l = emojiSoru(t), y = { i: 0, dene: 0, sonuc: "", ...yarim("emoji") }, inp = document.getElementById("oyEmoji"), yazi = inp?.value || "";
  if (!l[y.i] || (!gec && !yazi.trim())) { inp?.focus(); return; }
  if (inp) inp.value = "";
  const dogru = !gec && l[y.i].cevap.some(c => yakin(yazi, c));
  if (dogru || gec || y.dene >= 2) { y.son = `${dogru ? "✓ Doğru" : "Cevap"}: ${l[y.i].cevap[0]}`; y.sonuc += dogru ? 1 : 0; y.i++; y.dene = 0; } else { y.dene++; y.son = "Olmadı, bir ipucu açıldı."; }
  yarimYaz("emoji", y);
  if (y.i >= l.length) { const n = [...y.sonuc].filter(x => x === "1").length; bitir("emoji", n >= 4 ? 3 : n === 3 ? 2 : n ? 1 : 0, y.sonuc); } else cizPanel();
}
const ipucu = (c, n) => c.split(" ").map(w => [...w].map((h, i) => (n && i < n ? h : "•")).join("")).join("  ");
function emojiHtml(t) {
  const l = emojiSoru(t), a = oku(t, "emoji", ben()), b = oku(t, "emoji", esId());
  if (a) return `<div class="oy-skor"><b>${[...a.v].filter(x => x === "1").length}/4</b><span>Sen</span><b>${b ? `${[...b.v].filter(x => x === "1").length}/4` : "?"}</b><span>${kod(es())}</span></div>${l.map((s, i) => `<div class="kk-is"><span class="oy-kucuk">${s.e}</span><div><b>${kod(s.cevap[0])}</b><small>Sen ${a.v[i] === "1" ? "✓" : "✕"}${b ? `, ${kod(es())} ${b.v[i] === "1" ? "✓" : "✕"}` : ""}</small></div></div>`).join("")}`;
  const y = { i: 0, dene: 0, ...yarim("emoji") }, s = l[y.i];
  return `${y.son ? `<div class="oy-not">${kod(y.son)}</div>` : ""}<div class="oy-adim">${y.i + 1} / 4, ${s.tur}</div><div class="oy-emoji">${s.e}</div><div class="oy-harf">${kod(ipucu(s.cevap[0], y.dene))}</div>
    <div class="kk-ekle"><input id="oyEmoji" placeholder="Cevabın" autocomplete="off" enterkeyhint="done" onkeydown="if(event.key==='Enter')oyunEmoji(0)" /><button class="kk-d dolu" onclick="oyunEmoji(0)">Dene</button></div>
    <button class="kk-d tam" onclick="oyunEmoji(1)">Bilemedim, geç</button><small class="muted">Her soruda üç hakkın var. Yanlışta harfler açılır.</small>`;
}

// ---- kelime: yarım { l: ["KALEM"], yaz: "KA" } ----
const gizliKelime = (t) => sec("kelime", KELIME, t, 1)[0];
const TUS = ["ERTYUIOPĞÜ", "ASDFGHJKLŞİ", "ZCVBNMÖÇ"];
export function kelimeRenk(tahmin, gizli) {
  const g = [...gizli], r = [...tahmin].map((h, i) => (h === g[i] ? (g[i] = "", 2) : 0));
  [...tahmin].forEach((h, i) => { if (!r[i]) { const j = g.indexOf(h); if (j >= 0) { r[i] = 1; g[j] = ""; } } });
  return r;
}
export function oyunHarf(h) {
  const t = todayISO(), y = { l: [], yaz: "", ...yarim("kelime") }, g = gizliKelime(t);
  if (bitti(t, "kelime", ben())) return;
  if (h === "sil") y.yaz = [...y.yaz].slice(0, -1).join("");
  else if (h === "tamam") {
    if ([...y.yaz].length < 5) { window.showToast?.("Beş harf gerekli."); return; }
    if (y.l.includes(y.yaz)) { window.showToast?.("Bunu zaten denedin."); return; }
    y.l = [...y.l, y.yaz];
    y.yaz = "";
  } else if ([...y.yaz].length < 5) y.yaz += h;
  yarimYaz("kelime", y);
  const buldu = y.l.at(-1) === g;
  if (buldu || y.l.length >= 6) bitir("kelime", !buldu ? 0 : y.l.length <= 3 ? 3 : y.l.length <= 5 ? 2 : 1, y.l.join(",")); else cizPanel();
}
const izgara = (l, g, yaz = null, gizle = false) => `<div class="oy-izgara ${gizle ? "gizli" : ""}">${Array.from({ length: 6 }, (_, i) => {
  const w = l[i] ? [...l[i]] : i === l.length && yaz !== null ? [...yaz] : [], r = l[i] ? kelimeRenk(l[i], g) : [];
  return Array.from({ length: 5 }, (_, j) => `<i class="${l[i] ? `r${r[j]}` : ""}">${gizle ? "" : kod(w[j] || "")}</i>`).join("");
}).join("")}</div>`;
function kelimeHtml(t) {
  const g = gizliKelime(t), a = oku(t, "kelime", ben()), b = oku(t, "kelime", esId());
  if (a) {
    const l = a.v.split(","), m = b ? b.v.split(",") : null, n = (x) => (x.at(-1) === g ? `${x.length}. denemede` : "bulamadı");
    return `<div class="oy-buyuk">${kod(g)}</div><div class="oy-yan"><div><small>Sen, ${n(l)}</small>${izgara(l, g)}</div><div><small>${kod(es())}${m ? `, ${n(m)}` : ""}</small>${m ? izgara(m, g) : `<p class="muted">Henüz oynamadı.</p>`}</div></div>`;
  }
  const y = { l: [], yaz: "", ...yarim("kelime") }, renk = {};
  y.l.forEach(w => kelimeRenk(w, g).forEach((r, i) => { const h = [...w][i]; renk[h] = Math.max(renk[h] ?? 0, r); }));
  return `<div class="oy-orta">${izgara(y.l, g, y.yaz)}</div><div class="oy-tus">${TUS.map((s, i) => `<div>${i === 2 ? `<button class="genis" onclick="oyunHarf('tamam')">Gir</button>` : ""}${[...s].map(h => `<button class="${renk[h] === undefined ? "" : `r${renk[h]}`}" onclick="oyunHarf('${h}')">${h}</button>`).join("")}${i === 2 ? `<button class="genis" title="Sil" onclick="oyunHarf('sil')">⌫</button>` : ""}</div>`).join("")}</div>
    <small class="muted">Yeşil: yeri doğru. Sarı: kelimede var, yeri başka. ${b ? `${kod(es())} bitirdi, sonucu seninkinden sonra açılır.` : ""}</small>`;
}

// ---- hız: 5x5 tabloda sırayla dokun. yarım { hak, iyi } ----
const HIZ = [["1'den 25'e doğru", (i) => i + 1], ["25'ten 1'e doğru", (i) => 25 - i], ["Harfler: A'dan başla", (i) => "ABCÇDEFGĞHIİJKLMNOÖPRSŞTU"[i]]];
let hiz = null; // { n, bas, sira }
function hizTablo(t, hak) { const z = zar(`hiz-${t}-${hak}`), l = [...Array(25).keys()], k = []; while (l.length) k.push(l.splice(z(l.length), 1)[0]); return k; }
const hizTur = (t) => HIZ[gunNo(t) % HIZ.length];
const sn = (ms) => `${(ms / 1000).toFixed(1).replace(".", ",")} sn`;
export function oyunHizBasla() { const y = yarim("hiz"); hiz = { t: todayISO(), n: 0, bas: Date.now(), sira: hizTablo(todayISO(), y.hak || 0) }; cizPanel(); }
export function oyunHizDokun(i, e) {
  if (!hiz) return;
  const b = e?.currentTarget;
  if (hiz.sira[i] !== hiz.n) { hiz.bas -= 1000; b?.classList.add("yanlis"); setTimeout(() => b?.classList.remove("yanlis"), 250); return; }
  b?.classList.add("oldu");
  hiz.n++;
  const s = document.getElementById("oyHizSira");
  if (hiz.n < 25) { if (s) s.textContent = `Sıradaki: ${hizTur(hiz.t)[1](hiz.n)}`; return; }
  const ms = Date.now() - hiz.bas, y = { hak: 0, ...yarim("hiz") }, iyi = Math.min(ms, y.iyi || Infinity);
  if (hiz.t === todayISO()) yarimYaz("hiz", { hak: y.hak + 1, iyi, son: ms });
  hiz = null;
  if (y.hak + 1 >= 3) bitir("hiz", 1, iyi); else cizPanel();
}
export function oyunHizYeter() { const y = yarim("hiz"); if (y.iyi) bitir("hiz", 1, y.iyi); }
function hizHtml(t) {
  const a = oku(t, "hiz", ben()), b = oku(t, "hiz", esId()), tur = hizTur(t);
  if (a) return `<div class="oy-skor"><b>${sn(a.v)}</b><span>Sen</span><b>${b ? sn(b.v) : "?"}</b><span>${kod(es())}</span></div>${b ? `<div class="kk-tamam">${a.v === b.v ? "Berabere!" : a.v < b.v ? `Kazandın! Fark ${sn(b.v - a.v)}.` : `${kod(es())} kazandı. Fark ${sn(a.v - b.v)}.`}</div>` : bekle("Süren kayıtlı. O da oynayınca kazanan belli olacak.")}`;
  if (hiz?.t === t) return `<div class="oy-adim" id="oyHizSira">Sıradaki: ${tur[1](hiz.n)}</div><div class="oy-hiz">${hiz.sira.map((v, i) => `<button class="${v < hiz.n ? "oldu" : ""}" onpointerdown="oyunHizDokun(${i}, event)">${tur[1](v)}</button>`).join("")}</div>`;
  const y = { hak: 0, ...yarim("hiz") };
  return `<p class="oy-soru">${tur[0]} sırayla dokun.</p>${y.hak ? `<div class="oy-skor"><b>${sn(y.son)}</b><span>Son deneme</span><b>${sn(y.iyi)}</b><span>En iyin</span></div>` : ""}
    <button class="kk-d dolu tam" onclick="oyunHizBasla()">${y.hak ? `Bir daha (${3 - y.hak} hak)` : "Başla"}</button>${y.hak ? `<button class="kk-d tam" onclick="oyunHizYeter()">Bu süre yeter</button>` : ""}<small class="muted">Üç hakkın var, en iyisi sayılır. Yanlış dokunuş bir saniye ekler.${b ? ` ${kod(es())} oynadı bile.` : ""}</small>`;
}

// ---- çizim: her nokta iki harf (0-63), çizgiler "renk+noktalar" olarak boşlukla ayrılır ----
const H64 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_", SINIR = 2600;
export const RENK = ["#0f172a", "#e11d48", "#2563eb", "#16a34a", "#f59e0b"];
let cizgiler = null, kalem = 0, suren = null; // cizgiler: ["0AABB…"]
const cizKelime = (t, k) => sec("cizim", CIZIM, t, 4).slice(k === "alperen" ? 0 : 2).slice(0, 2);
const taslak = () => { if (!cizgiler || cizgiler.t !== todayISO()) cizgiler = { t: todayISO(), l: yarim("cizim").l || [] }; return cizgiler.l; };
const nokta = (s) => { const o = []; for (let i = 1; i + 1 < s.length; i += 2) o.push(`${H64.indexOf(s[i]) * 5 + 2},${H64.indexOf(s[i + 1]) * 5 + 2}`); return o.length === 1 ? `${o[0]} ${o[0]}` : o.join(" "); };
export const cizgiSvg = (l, oynat) => l.map((s, i) => `<polyline points="${nokta(s)}" stroke="${RENK[Number(s[0])] || RENK[0]}" ${oynat ? `pathLength="1" class="oy-oynat" style="animation-delay:${Math.min(i * 0.35, 6)}s"` : ""}/>`).join("");
export const tuval = (ic, ek = "") => `<svg class="oy-tuval" viewBox="0 0 320 320" ${ek}>${ic}</svg>`;
export const kalemHtml = (secili, sec, geri) => `<div class="oy-kalem">${RENK.map((r, i) => `<button title="Renk" class="${i === secili ? "sec" : ""}" style="background:${r}" onclick="${sec}(${i})"></button>`).join("")}<button class="kk-d" onclick="${geri}(0)">Geri al</button><button class="kk-d" onclick="${geri}(1)">Temizle</button></div>`;
export const guvenliResim = (v) => String(v || "").split(" ").filter(s => /^[0-4][0-9A-Za-z_-]{2,}$/.test(s)).slice(0, 200);
export function oyunCizSec(i) { yarimYaz("cizim", { ...yarim("cizim"), sec: i }); cizPanel(); }
export function oyunKalem(i) { kalem = i; cizPanel(); }
export function oyunCizGeri(hepsi) { const l = taslak(); if (hepsi) l.length = 0; else l.pop(); yarimYaz("cizim", { ...yarim("cizim"), l }); cizPanel(); }
export function oyunCizGonder() {
  const l = taslak(), t = todayISO(), y = yarim("cizim");
  if (l.join("").length < 12) { window.showToast?.("Önce bir şeyler çiz."); return; }
  if (oku(t, "cizim-resim", ben())) return;
  kaydet(t, "cizim-resim", { v: l.join(" "), w: cizKelime(t, ben())[y.sec || 0] });
  eseBildir("🎨 Sana bir resim var", `${profileDisplayName()} çizdi. Bakalım ne olduğunu bilecek misin?`, { git: "panel&ad=oyunlar" });
  cizPanel();
}
export function oyunCizTahmin(sec4) {
  const t = todayISO(), r = oku(t, "cizim-resim", esId()), inp = document.getElementById("oyCizim"), yazi = sec4 !== undefined ? sikler(t, r)[sec4] : inp?.value || "";
  if (!r || !String(yazi).trim() || bitti(t, "cizim", ben())) { inp?.focus(); return; }
  if (inp) inp.value = "";
  const y = yarim("cizimT"), n = (y.n || 0) + 1, dogru = yakin(yazi, r.w);
  yarimYaz("cizimT", { n, son: yazi });
  if (dogru) bitir("cizim", n === 1 ? 3 : n === 2 ? 2 : 1, String(yazi).slice(0, 40)); else if (n >= 3) bitir("cizim", 0, String(yazi).slice(0, 40)); else cizPanel();
}
function sikler(t, r) { const z = zar(`sik-${t}-${r.w}`), l = CIZIM.filter(c => c !== r.w), k = [r.w]; while (k.length < 4) k.push(l.splice(z(l.length), 1)[0]); const s = []; while (k.length) s.push(k.splice(z(k.length), 1)[0]); return s; }
function cizimHtml(t) {
  const benim = oku(t, "cizim-resim", ben()), onun = oku(t, "cizim-resim", esId()), a = oku(t, "cizim", ben()), b = oku(t, "cizim", esId()), y = yarim("cizim");
  let ust = "";
  if (!benim) {
    const w = cizKelime(t, ben());
    ust = y.sec === undefined ? `<p class="oy-soru">Hangisini çizeceksin?</p><div class="oy-iki">${w.map((x, i) => `<button onclick="oyunCizSec(${i})">${kod(x)}</button>`).join("")}</div>`
      : `<p class="oy-soru">Çiz: <b>${kod(w[y.sec])}</b></p>${tuval(cizgiSvg(taslak()), 'id="oyTuval"')}${kalemHtml(kalem, "oyunKalem", "oyunCizGeri")}<button class="kk-d dolu tam" onclick="oyunCizGonder()">${kod(es())} için gönder</button><small class="muted">Harf ve rakam yazmak yok.</small>`;
  } else ust = `<div class="kk-alt">Senin çizimin: ${kod(benim.w)}</div><div class="oy-ufak">${tuval(cizgiSvg(guvenliResim(benim.v)))}</div><div class="kk-tamam">${b ? (b.puan ? `${kod(es())} bildi! 🎉` : `${kod(es())} bilemedi, “${kod(b.v)}” dedi.`) : `${kod(es())} henüz tahmin etmedi.`}</div>`;
  const n = yarim("cizimT").n || 0;
  const alt = !onun ? `<div class="oy-not">${kod(es())} çizince tahmin sırası sana gelecek.</div>` : `<div class="kk-alt">${kod(es())} ne çizdi?</div>${tuval(cizgiSvg(guvenliResim(onun.v), !a && !n))}${a ? `<div class="kk-tamam">${a.puan ? `Bildin: ${kod(onun.w)} 🎉` : `Cevap ${kod(onun.w)}, sen “${kod(a.v)}” dedin.`}</div>`
    : `${n ? `<div class="oy-not">“${kod(yarim("cizimT").son)}” değil. ${3 - n} hakkın kaldı.</div>` : ""}${n === 2 ? `<div class="oy-iki dort">${sikler(t, onun).map((s, i) => `<button onclick="oyunCizTahmin(${i})">${kod(s)}</button>`).join("")}</div>` : `<div class="oy-harf">${kod(ipucu(onun.w, n))}</div><div class="kk-ekle"><input id="oyCizim" placeholder="Bence bu…" autocomplete="off" enterkeyhint="done" onkeydown="if(event.key==='Enter')oyunCizTahmin()" /><button class="kk-d dolu" onclick="oyunCizTahmin()">Dene</button></div>`}`}`;
  return onun && !a ? `${alt}<hr class="oy-cizgi">${ust}` : `${ust}<hr class="oy-cizgi">${alt}`;
}
// Parmak: tuval SVG olduğu için olaylar belgeden dinlenir. Çizerken panel yeniden çizilmesin diye ortak yenileme durur.
// Kapı resmi (js/ev-nese.js) kendi tuvalini buraya ekler: { panel, dolu(), renk(), bitti(çizgi) }.
export const TUVAL = { oyTuval: { panel: "oy-cizim", dolu: () => taslak().join(" ").length >= SINIR, renk: () => kalem, bitti: (v) => { const l = taslak(); l.push(v); yarimYaz("cizim", { ...yarim("cizim"), l }); } } };
function kalemKur() {
  const yer = (e, s) => { const r = s.getBoundingClientRect(), k = (v, b, u) => H64[Math.max(0, Math.min(63, Math.round(((v - b) / u) * 63)))]; return k(e.clientX, r.left, r.width) + k(e.clientY, r.top, r.height); };
  document.addEventListener("pointerdown", (e) => {
    const s = e.target.closest?.(".oy-tuval[id]"), t = TUVAL[s?.id];
    if (!t || suren) return;
    if (t.dolu()) { window.showToast?.("Resim doldu. Biraz geri al ya da gönder."); return; }
    ORTAK_PANEL.delete(t.panel);
    const p = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    suren = { s, p, t, id: e.pointerId, v: `${t.renk()}${yer(e, s)}` };
    p.setAttribute("stroke", RENK[t.renk()]);
    p.setAttribute("points", nokta(suren.v));
    s.appendChild(p);
  });
  document.addEventListener("pointermove", (e) => {
    if (!suren || e.pointerId !== suren.id) return;
    const n = yer(e, suren.s);
    if (suren.v.endsWith(n) || suren.v.length > 900) return;
    suren.v += n;
    suren.p.setAttribute("points", nokta(suren.v));
  });
  const son = (e) => {
    if (!suren || e.pointerId !== suren.id) return;
    const { t, v } = suren;
    suren = null;
    ORTAK_PANEL.add(t.panel);
    t.bitti(v);
  };
  document.addEventListener("pointerup", son);
  document.addEventListener("pointercancel", son);
  // Panel aşağı çekilince kapanır; tuvale dokunmak çekme sayılmasın.
  document.addEventListener("touchstart", (e) => { if (e.target.closest?.(".oy-tuval[id]")) e.stopPropagation(); }, { capture: true, passive: true });
}
kalemKur();

// ---- labirent: duvarı yalnız eş görür. yarım { x, y, carp, duvar: ["x,y,yön"], iz } ----
const BOY = 6, YON = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const lab = {};
export function labirent(t, k) {
  const ad = `${t}-${k}`;
  if (lab[ad]) return lab[ad];
  const z = zar(`labirent-${ad}`), acik = Array.from({ length: BOY * BOY }, () => [0, 0, 0, 0]), gor = new Set([0]), yig = [0];
  while (yig.length) {
    const c = yig.at(-1), x = c % BOY, y = Math.floor(c / BOY), l = YON.map(([a, b], d) => [x + a, y + b, d]).filter(([a, b]) => a >= 0 && b >= 0 && a < BOY && b < BOY && !gor.has(b * BOY + a));
    if (!l.length) { yig.pop(); continue; }
    const [a, b, d] = l[z(l.length)], n = b * BOY + a;
    acik[c][d] = 1; acik[n][(d + 2) % 4] = 1;
    gor.add(n); yig.push(n);
  }
  return (lab[ad] = acik);
}
export function oyunYuru(d) {
  const t = todayISO(), y = { x: 0, y: 0, carp: 0, duvar: [], iz: ["0,0"], ...yarim("labirent") };
  if (bitti(t, "labirent", ben()) || !YON[d]) return;
  const [a, b] = YON[d], X = y.x + a, Y = y.y + b, ad = `${y.x},${y.y},${d}`;
  if (X < 0 || Y < 0 || X >= BOY || Y >= BOY) return;
  if (!labirent(t, ben())[y.y * BOY + y.x][d]) { if (!y.duvar.includes(ad)) { y.duvar.push(ad); y.carp++; navigator.vibrate?.(60); } y.vurdu = true; } else { y.x = X; y.y = Y; y.vurdu = false; if (!y.iz.includes(`${X},${Y}`)) y.iz.push(`${X},${Y}`); }
  yarimYaz("labirent", y);
  if (y.x === BOY - 1 && y.y === BOY - 1) bitir("labirent", y.carp <= 1 ? 3 : y.carp <= 4 ? 2 : 1, y.carp); else cizPanel();
}
const K = 50, duvarYol = (x, y, d) => `M${x * K + (d === 1 ? K : 0)} ${y * K + (d === 2 ? K : 0)}${d % 2 ? "v" : "h"}${K}`;
function labSvg(duvar, ic = "") {
  return `<svg class="oy-lab" viewBox="-4 -4 ${BOY * K + 8} ${BOY * K + 8}"><rect width="${BOY * K}" height="${BOY * K}" rx="6" fill="#0f172a"/>${Array.from({ length: BOY * BOY }, (_, i) => `<circle cx="${(i % BOY) * K + K / 2}" cy="${Math.floor(i / BOY) * K + K / 2}" r="2.5" fill="#475569"/>`).join("")}<text x="${(BOY - 0.5) * K}" y="${(BOY - 0.5) * K + 10}" font-size="28" text-anchor="middle">🏁</text>${ic}<path d="${duvar}" stroke="#fbbf24" stroke-width="5" stroke-linecap="round" fill="none"/><rect width="${BOY * K}" height="${BOY * K}" rx="6" fill="none" stroke="#94a3b8" stroke-width="5"/></svg>`;
}
const KEDI = (x, y) => `<text x="${(x + 0.5) * K}" y="${(y + 0.5) * K + 10}" font-size="28" text-anchor="middle">🐈</text>`;
let harita = false;
export function oyunHarita(v) { harita = Boolean(v); cizPanel(); }
const tamDuvar = (l) => l.map((c, i) => [1, 2].filter(d => !c[d]).map(d => duvarYol(i % BOY, Math.floor(i / BOY), d)).join("")).join("");
function labirentHtml(t) {
  const a = oku(t, "labirent", ben()), b = oku(t, "labirent", esId()), y = { x: 0, y: 0, carp: 0, duvar: [], iz: ["0,0"], ...yarim("labirent") };
  const sekme = `<div class="oy-sekme"><button class="${harita ? "" : "sec"}" onclick="oyunHarita(0)">Benim yolum</button><button class="${harita ? "sec" : ""}" onclick="oyunHarita(1)">${kod(es())} için harita</button></div>`;
  if (harita) return `${sekme}${labSvg(tamDuvar(labirent(t, esId())), KEDI(0, 0))}<p class="oy-soru">${b ? `${kod(es())} çıktı, ${b.v} kez çarptı.` : `${kod(es())} bu duvarları görmüyor. Sol üstten bayrağa kadar yolu ona sen söyle.`}</p>`;
  if (a) return `${sekme}${labSvg(tamDuvar(labirent(t, ben())), KEDI(BOY - 1, BOY - 1))}<div class="kk-tamam">Çıktın! ${a.v ? `${a.v} kez duvara çarptın.` : "Hiç çarpmadın."}</div>`;
  const iz = y.iz.map(s => s.split(",").map(Number)).map(([p, q]) => `<rect x="${p * K + 4}" y="${q * K + 4}" width="${K - 8}" height="${K - 8}" rx="9" fill="#1d4ed8" opacity=".45"/>`).join("");
  return `${sekme}${labSvg(y.duvar.map(s => { const [p, q, d] = s.split(",").map(Number); return duvarYol(p, q, d); }).join(""), iz + KEDI(y.x, y.y))}
    <div class="oy-adim ${y.vurdu ? "carpti" : ""}">${y.vurdu ? "Güm! Duvar. " : ""}${y.carp} çarpma</div><div class="oy-ok">${["⬆️", "➡️", "⬇️", "⬅️"].map((o, d) => `<button title="${["Yukarı", "Sağ", "Aşağı", "Sol"][d]}" onclick="oyunYuru(${d})">${o}</button>`).join("")}</div><small class="muted">Duvarları yalnız ${kod(es())} görür: “${kod(profileDisplayName())} için harita” onun telefonunda. Yolu sana tarif etsin.</small>`;
}

// ---- paneller ----
const bekle = (m) => `<div class="kk-tamam">${kod(m)}</div>`;
const HTML = { telepati: telepatiHtml, emoji: emojiHtml, kelime: kelimeHtml, hiz: hizHtml, cizim: cizimHtml, labirent: labirentHtml };
AD.forEach(o => panelEkle(`oy-${o}`, () => ({ ad: `${OYUN[o].ikon} ${OYUN[o].ad}`, ic: `<div class="oy-ic">${HTML[o](todayISO())}</div><button class="kk-d tam" onclick="kkPanel('oyunlar')">‹ Bütün oyunlar</button>` }), { ortak: true }));
function durum(t, o) {
  const a = bitti(t, o, ben()), b = bitti(t, o, esId());
  if (o === "cizim" && !a) return oku(t, "cizim-resim", esId()) ? "Resmi hazır, tahmin sende" : oku(t, "cizim-resim", ben()) ? `${es()} çizecek` : "Çizmeye başla";
  return a && b ? `Sen ${oyunPuani(t, o, ben())}, ${es()} ${oyunPuani(t, o, esId())} puan` : a ? `${es()} bekleniyor` : b ? `${es()} oynadı, sıra sende` : OYUN[o].alt;
}
const oynanir = (t, o) => !bitti(t, o, ben()) && !(o === "cizim" && oku(t, "cizim-resim", ben()) && !oku(t, "cizim-resim", esId()));
panelEkle("oyunlar", () => {
  const t = todayISO(), l = gununOyunlari(t), g = gizemDurumu(), bas = pazartesi(t), onceki = gunEkle(bas, -7), p = IKI.map(k => haftaPuani(bas, k)), q = IKI.map(k => haftaPuani(onceki, k)), top = Math.max(1, p[0] + p[1]);
  const satir = (ikon, ad, alt, panel, sen) => `<button class="oy-satir ${sen ? "sen" : ""}" onclick="kkPanel('${panel}')"><span>${ikon}</span><div><b>${kod(ad)}</b><small>${kod(alt)}</small></div><em>${sen ? "Oyna" : "Bak"}</em></button>`;
  return { ad: "🎲 Günün oyunları", ic: `<div class="oy-tablo"><div><b>${p[0]}</b><span>Alperen</span></div><div><small>Bu hafta</small><i style="--a:${Math.round((p[0] / top) * 100)}%"></i><small>${kod(odul(bas))}</small></div><div><b>${p[1]}</b><span>Zeynep</span></div></div>
    ${q[0] + q[1] ? `<div class="oy-not">👑 Geçen hafta ${q[0] === q[1] ? `berabere bitti, ${q[0]} puan.` : `${q[0] > q[1] ? "Alperen" : "Zeynep"} kazandı (${Math.max(...q)} - ${Math.min(...q)}): ${kod(odul(onceki))}.`}</div>` : ""}
    ${satir("🕵️", "Günün gizemi", g.alt, "gizem", g.sen)}${l.map(o => satir(OYUN[o].ikon, OYUN[o].ad, durum(t, o), `oy-${o}`, oynanir(t, o))).join("")}
    <button class="oy-satir" onclick="kkPanel('kedikosesi')"><span>🐾</span><div><b>Kedilerin köşesi</b><small>Mahkeme, dublaj, atışma, fal, sepet</small></div><em>Bak</em></button>
    <small class="muted">Yarın: ${gununOyunlari(gunEkle(t, 1)).map(o => OYUN[o].ad).join(", ")}</small>` };
}, { ortak: true });
const kalan = () => { const t = todayISO(); return gununOyunlari(t).filter(o => oynanir(t, o)).length + (gizemDurumu().sen ? 1 : 0); };
kutuEkle("oyunlar", () => { const n = kalan(); return ["🎲", "Günün oyunları", n ? `${n} oyun seni bekliyor` : "Bugünlük bitti ✓"]; });
export function oyunSatiri() {
  const n = kalan(), t = todayISO(), e = gununOyunlari(t).filter(o => bitti(t, o, esId())).length;
  return n ? `<button class="jv-sirada" onclick="kkPanel('oyunlar')"><span class="muted">Oyun</span> <b>🎲</b> <span>${n} oyun seni bekliyor${e ? `, ${kod(es())} ${e} oyun oynadı` : ""}</span><span class="muted">›</span></button>` : "";
}
