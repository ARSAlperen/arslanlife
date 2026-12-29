// Platin anı: yeni platin görününce tam ekran kutlama, yuvarlak sayılarda altın sahne, paylaşılacak kart ve sıradaki av.
import { showToast } from "./ui.js?v=9.48.10";
import { dinle } from "./akis-dergi.js?v=9.48.10";
import { V, kaydet, kapak, kalanGun, tarih } from "./ps-veri.js?v=9.48.10";
import { psAc, tik, psIs, escapeHtml } from "./ps-tam.js?v=9.48.10";
import { tamAd } from "./film-tam.js?v=9.48.10";
import { K, kk, kupaAl, kidOyun, platinler, platinli, gunSuresi, avlar } from "./ps-kupa-veri.js?v=9.48.10";
import { kupaSim } from "./ps-kupa.js?v=9.48.10";

const YUVARLAK = new Set([10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500]);
let kid = "", no = 0, yeni = false;
const nadir = (n) => `%${String(n).replace(".", ",")}`;
const kupaSayi = (x) => x.z?.tumAl || x.o.psn.kup.reduce((a, b) => a + b, 0);
const kunye = (x) => [x.o.psn.dk ? `${Math.round(x.o.psn.dk / 60)} saat` : "", `${kupaSayi(x)} kupa`, gunSuresi(x) ? `${gunSuresi(x)} gün` : ""].filter(Boolean).join(" · ");
// Platinin kaçıncı olduğu günlerden bulunur; bütün günler gelmeden sayı yazılmaz.
function kacinci(k) {
  const l = platinler(), top = V.psn?.ozet?.kupa?.[0] || l.length, i = l.findIndex(x => x.kid === k);
  return i >= 0 && l.every(x => x.z?.plat) && l.length === top ? top - i : i === 0 ? top : 0;
}
// JARVIS'in sözü kaydın kendisinden çıkar: uydurma ayrıntı yok, hikâyeden söz etmez.
function soz(x) {
  const g = gunSuresi(x), dk = x.o.psn.dk || 0, n = x.z?.pn || 0, l = [];
  if (no && YUVARLAK.has(no)) l.push(`${no}. platin. Bu sayıya herkes ulaşmaz.`);
  if (n && n < 5) l.push(`Yüz oyuncudan beşi bile bunu yapamamış. Sen yaptın.`);
  if (g > 365) l.push(`${g} gün sürdü ama yarım bırakmadın. Sabrın da platin.`);
  else if (g && g <= 7) l.push(`${g === 1 ? "Bir günde" : `${g} günde`} bitti. Kumanda daha soğumadı.`);
  if (dk > 6000) l.push(`${Math.round(dk / 60)} saatlik emek. Hepsine değdi.`);
  l.push(`${x.o.ad} tamam. Geride tek kupa bırakmadın, tebrikler.`);
  return l.slice(0, 2).join(" ");
}
function ekran() {
  const x = kidOyun(kid);
  if (!x) return "";
  const altin = no && YUVARLAK.has(no), sira = avlar()[0];
  return `<div class="kp-an ${altin ? "altin" : ""}">${yeni ? `<div class="ft-konfeti" aria-hidden="true">${Array.from({ length: altin ? 60 : 34 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${["#8ec5ff", "#fff", "#fbbf24", "#a78bfa"][i % 4]};animation-delay:${(i % 14) * 0.18}s"></i>`).join("")}</div>` : ""}
    <button class="kapat" aria-label="Kapat" ${tik("psGeri")}>✕</button>
    <small class="no">${no ? `${no}. PLATİN` : "PLATİN"}</small><div class="kupa">${kupaSim(altin ? "G" : "P", 170)}</div><h2>${escapeHtml(x.o.ad)}</h2><p>${escapeHtml(kunye(x))}</p>
    ${x.z?.plat ? `<p class="gun">${tarih(x.z.plat, { day: "numeric", month: "long", year: "numeric" })}</p>` : ""}${x.z?.pn ? `<span class="nadir">Oyuncuların yalnız <b>${nadir(x.z.pn)}</b> kadarı aldı</span>` : ""}
    <div class="fv-kart"><small>JARVIS</small><p>“${escapeHtml(soz(x))}”</p></div>
    <div class="fv-ikili"><button ${tik("psPlatinOku")}>🔊 Dinle</button><button class="kp-beyaz" ${tik("psPlatinPaylas")}>Kartı paylaş</button></div>
    <div class="fv-ikili"><button ${tik("psVitrin")}>🏆 Vitrine bak</button><button ${tik("psYol", kid)}>Kupaları</button></div>
    ${sira ? `<button class="sira" ${tik("psAv")}>Sıradaki av hazır: <b>${escapeHtml(sira.o.ad)}</b>, ${Math.round(sira.saat)} saat ›</button>` : ""}</div>`;
}
function ac(k, y) { kid = k; yeni = y; no = kacinci(k); psAc("platin", ekran); hazirla(k); }

// ---------- kendiliğinden kutlama ----------
// İlk kez çalışırken eldeki platinler kutlanmış sayılır; sonra yalnız son iki haftanın yenisi kutlanır.
export function platinBak(uygunMu) {
  if (!K.hazir || !V.psn?.oyun?.length) return;
  const k = kk(), l = platinler();
  if (!Array.isArray(k.kut)) { k.kut = l.map(x => x.kid); kaydet(); return; }
  const y = l.filter(x => !k.kut.includes(x.kid) && x.z?.plat);
  if (!y.length) return;
  const taze = y.filter(x => kalanGun(x.z.plat) >= -14);
  if (!taze.length) { k.kut.push(...y.map(x => x.kid)); kaydet(); return; }
  if (!uygunMu() || tamAd()) return; // başka bir iş açıkken araya girmez, sonraki çizimde yeniden bakılır
  k.kut.push(...y.filter(x => !taze.includes(x) || x === taze[0]).map(x => x.kid));
  kaydet();
  ac(taze[0].kid, true);
}

// ---------- paylaşım kartı ----------
// Mağazanın resmi tuvale çizilemiyor; sunucu platini alınan oyunun kapağını kupalarının yanına koyar. Yoksa kart kapaksız çizilir.
async function kapakResmi(k) {
  let a = kupaAl(k);
  for (let i = 0; a.bekle && i < 40; i++) await new Promise(t => setTimeout(t, 150));
  if (!/^data:image\/(?:jpeg|png|webp);base64,/.test(a.d?.kp || "")) return null;
  try { const r = new Image(); r.src = a.d.kp; await r.decode(); return r; } catch { return null; }
}
async function kartCiz(x) {
  const c = document.createElement("canvas"), g = c.getContext("2d"), W = 1080, H = 1350, r = await kapakResmi(x.kid), altin = YUVARLAK.has(no), yazi = "Inter, -apple-system, sans-serif";
  c.width = W; c.height = H;
  const z = g.createLinearGradient(0, 0, 0, H);
  z.addColorStop(0, altin ? "#8a6414" : "#1d4ed8"); z.addColorStop(0.6, "#0d1730"); z.addColorStop(1, "#0b0f19");
  g.fillStyle = z; g.fillRect(0, 0, W, H);
  if (r) {
    const b = Math.min(r.width, r.height);
    g.drawImage(r, (r.width - b) / 2, (r.height - b) / 2, b, b * 0.78, 0, 0, W, 842);
    const k = g.createLinearGradient(0, 380, 0, 850); k.addColorStop(0, "#0b0f1900"); k.addColorStop(1, "#0b0f19");
    g.fillStyle = k; g.fillRect(0, 380, W, 480); g.fillStyle = "#0b0f19"; g.fillRect(0, 842, W, H - 842);
  }
  const s = new Image();
  s.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(kupaSim(altin ? "G" : "P", 300).replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'))}`;
  await s.decode();
  g.drawImage(s, W / 2 - 130, r ? 640 : 300, 260, 260);
  g.textAlign = "center"; g.fillStyle = altin ? "#fbbf24" : "#8ec5ff"; g.font = `800 38px ${yazi}`;
  g.fillText(no ? `${no}. PLATİN` : "PLATİN", W / 2, 965);
  g.fillStyle = "#fff";
  let boy = 78;
  do { g.font = `800 ${boy}px ${yazi}`; boy -= 4; } while (g.measureText(x.o.ad).width > W - 110 && boy > 34);
  g.fillText(x.o.ad, W / 2, 1055, W - 90);
  g.fillStyle = "#dbe2f0"; g.font = `500 40px ${yazi}`; g.fillText(kunye(x), W / 2, 1130);
  if (x.z?.pn) { g.fillStyle = "#8ec5ff"; g.font = `700 40px ${yazi}`; g.fillText(`Oyuncuların yalnız ${nadir(x.z.pn)} kadarı aldı`, W / 2, 1200); }
  if (x.z?.plat) { g.fillStyle = "#a3acbd"; g.font = `500 32px ${yazi}`; g.fillText(tarih(x.z.plat, { day: "numeric", month: "long", year: "numeric" }), W / 2, 1270); }
  return new Promise((ok, hata) => c.toBlob(b => (b ? ok(b) : hata(new Error("resim"))), "image/jpeg", 0.93));
}
let kart = null; // iPhone paylaşımı dokunuşun hemen ardından ister; kart sahne açılınca hazırlanır
async function paylas() {
  const x = kidOyun(kid);
  try {
    if (kart?.kid !== kid) { showToast("Kart hazırlanıyor…"); kart = { kid, f: new File([await kartCiz(x)], "platin.jpg", { type: "image/jpeg" }) }; }
    if (navigator.canShare?.({ files: [kart.f] })) { await navigator.share({ files: [kart.f] }); return; }
    const a = document.createElement("a"), u = URL.createObjectURL(kart.f);
    a.href = u; a.download = kart.f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 20000);
  } catch (e) { if (e?.name !== "AbortError") showToast(e?.name === "NotAllowedError" ? "Kart hazır, bir kez daha dokun." : "Kart hazırlanamadı.", { type: "error" }); }
}
psIs({
  psPlatin: (k) => { const x = kidOyun(k); if (!x || !platinli(x)) return; ac(k, false); },
  psPlatinOku: () => dinle([`${no ? `${no}. platin. ` : ""}${soz(kidOyun(kid))}`]), psPlatinPaylas: paylas
});
const hazirla = (k) => kartCiz(kidOyun(k)).then(b => { kart = { kid: k, f: new File([b], "platin.jpg", { type: "image/jpeg" }) }; }).catch(() => {});
