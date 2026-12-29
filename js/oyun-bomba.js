// Bomba imha: bombayı yalnız sahibi, kurallarını yalnız eşi görür. İkisi de tarihten üretilir, kurallar her gün değişir.
// yarım { hak, son }, kayıtta v "saniye|hata|kaçıncı hak"
import { zar } from "./gizem-bulmaca.js?v=9.48.10";
import { D, YENI, dugme, sureYaz, skor } from "./oyun-kap.js?v=9.48.10";

const SURE = 180, HAK = 2, HATA = 3;
const RENK = [["kırmızı", "#ef4444", "kırmızıysa"], ["mavi", "#3b82f6", "maviyse"], ["sarı", "#facc15", "sarıysa"], ["beyaz", "#f8fafc", "beyazsa"], ["yeşil", "#22c55e", "yeşilse"]];
const YUZ = ["😺", "😸", "😹", "😻", "😼", "😽", "🙀", "😿", "😾", "🐱", "🦁", "🐯", "🐈", "🐆", "🐅", "🐾"];
const SOZ = ["BAS", "DUR", "MİYAV"], SIRA = ["Birinci", "İkinci", "Üçüncü", "Dördüncü", "Beşinci"];
const say = (b, r) => b.kablo.filter(x => x === r).length;
const bellek = {};
export function bomba(t, k) {
  const ad = `${t}-${k}`;
  if (bellek[ad]) return bellek[ad];
  const z = zar(`bomba-${ad}`), cek = (l) => l.splice(z(l.length), 1)[0], b = { seri: `${"KDLNRT"[z(6)]}${"AEUZPM"[z(6)]}-${1 + z(9)}${z(10)}`, isik: z(2) === 1 };
  const tek = Number(b.seri.at(-1)) % 2 === 1;
  // Kablolar: kurallar yukarıdan aşağı okunur, tutan ilk satır geçerlidir. Çözüm hangi satırda, günden güne değişir.
  const hedef = z(5);
  for (;;) {
    b.kablo = Array.from({ length: 5 }, () => z(5));
    const r = () => z(5), kur = [() => { const x = r(); return [`Hiç ${RENK[x][0]} kablo yoksa`, !say(b, x)]; }, () => { const x = r(); return [`Birden çok ${RENK[x][0]} kablo varsa`, say(b, x) > 1]; }, () => { const x = r(); return [`Yalnız bir ${RENK[x][0]} kablo varsa`, say(b, x) === 1]; },
      () => { const x = r(); return [`Son kablo ${RENK[x][2]}`, b.kablo[4] === x]; }, () => { const x = r(); return [`İlk kablo ${RENK[x][2]}`, b.kablo[0] === x]; }, () => { const x = z(2); return [`Seri numarasının sonu ${x ? "tekse" : "çiftse"}`, tek === Boolean(x)]; }, () => { const x = z(2); return [`Işık ${x ? "yanıyorsa" : "sönükse"}`, b.isik === Boolean(x)]; }];
    b.kural = Array.from({ length: 4 }, () => cek(kur)()).map(([soz, tutar]) => ({ soz, tutar, kes: z(5) }));
    b.yoksa = z(5);
    const i = b.kural.findIndex(x => x.tutar);
    if ((i < 0 ? 4 : i) === hedef) { b.kes = i < 0 ? b.yoksa : b.kural[i].kes; break; }
  }
  // Kedi yüzleri: dördünü birden içeren tek sütun vardır, sıra o sütunun sırasıdır.
  for (;;) {
    b.sutun = Array.from({ length: 4 }, () => { const l = YUZ.map((_, i) => i); return Array.from({ length: 6 }, () => cek(l)); });
    const s = b.sutun[z(4)], l = [...s];
    b.yuz = Array.from({ length: 4 }, () => cek(l));
    if (b.sutun.filter(x => b.yuz.every(y => x.includes(y))).length === 1) { b.yuzSira = s.filter(y => b.yuz.includes(y)); break; }
  }
  // Düğme: rengine ve üstündeki söze göre sürenin son rakamı.
  b.tablo = Array.from({ length: 4 }, () => Array.from({ length: 3 }, () => z(10)));
  b.dugme = [z(4), z(3)];
  b.rakam = b.tablo[b.dugme[0]][b.dugme[1]];
  return (bellek[ad] = b);
}
// Bir hamleyi değerlendirir. o: { b, cozuldu: Set, yuz: [], hata }
export function hamle(o, ne, x) {
  // Çözülen düzenek, kesilmiş kablo ve basılmış yüz yeniden dokununca hata yazmaz.
  if (o.cozuldu.has(ne) || (ne === "kablo" && o.kesik.has(x)) || (ne === "yuz" && o.yuz.includes(x))) return "";
  const dogru = ne === "kablo" ? x === o.b.kes : ne === "yuz" ? x === o.b.yuzSira[o.yuz.length] : Math.ceil(x / 1000) % 10 === o.b.rakam;
  if (!dogru) { o.hata++; if (ne === "yuz") o.yuz = []; if (ne === "kablo") o.kesik.add(x); return "yanlis"; }
  if (ne === "yuz") { o.yuz.push(x); if (o.yuz.length < 4) return "dogru"; }
  if (ne === "kablo") o.kesik.add(x);
  o.cozuldu.add(ne);
  return "dogru";
}
export const yeniBomba = (t, k) => ({ t, b: bomba(t, k), cozuldu: new Set(), kesik: new Set(), yuz: [], hata: 0 });

let o = null, bas = 0, saat = 0, kitap = false;
const kalan = () => SURE * 1000 - (Date.now() - bas);
function bitti(neden) {
  const y = D.yarim("bomba"), sn = Math.round((SURE * 1000 - Math.max(0, kalan())) / 1000), hata = o.hata;
  clearInterval(saat); o = null;
  if (neden === "cozuldu") { D.bitir("bomba", y.hak === 1 ? (hata ? 2 : 3) : 1, `${sn}|${hata}|${y.hak}`); return; }
  D.yarimYaz("bomba", { ...y, son: neden });
  if (y.hak >= HAK) D.bitir("bomba", 0, "0"); else D.ciz();
}
function dokun(ne, x) {
  if (!o) return;
  const r = hamle(o, ne, ne === "dugme" ? kalan() : x);
  if (r === "yanlis") navigator.vibrate?.(80);
  if (o.cozuldu.size === 3) { bitti("cozuldu"); return; }
  if (o.hata >= HATA) { bitti("patladi"); return; }
  D.ciz();
  if (r) document.getElementById("bmGovde")?.classList.add(r);
}
const kitapHtml = (b) => `<div class="bm-kitap"><b>1. Kablolar</b><small>Yukarıdan aşağı oku, tutan ilk satır geçerli. Kablolar soldan sayılır.</small><ol>${b.kural.map(x => `<li>${x.soz} <b>${SIRA[x.kes].toLocaleLowerCase("tr")}</b> kabloyu kes.</li>`).join("")}<li>Hiçbiri tutmuyorsa <b>${SIRA[b.yoksa].toLocaleLowerCase("tr")}</b> kabloyu kes.</li></ol>
  <b>2. Kedi yüzleri</b><small>Bombadaki dört yüzün hepsi tek bir sütunda var. O sütunda yukarıdan aşağı sırayla dokundur.</small><div class="bm-sutun">${b.sutun.map(s => `<div>${s.map(y => `<i>${YUZ[y]}</i>`).join("")}</div>`).join("")}</div>
  <b>3. Büyük düğme</b><small>Sürenin son rakamı tablodaki sayı olunca dokundur.</small><table><tr><th></th>${SOZ.map(s => `<th>${s}</th>`).join("")}</tr>${b.tablo.map((r, i) => `<tr><th>${RENK[i][0]}</th>${r.map(x => `<td>${x}</td>`).join("")}</tr>`).join("")}</table></div>`;
YENI.bomba = {
  ikon: "💣", ad: "Bomba imha", alt: "Bomba sende, kitabı eşinde",
  puan: (a) => a.puan,
  yap: {
    kitap(v) { kitap = Boolean(v); D.ciz(); },
    basla() { const t = D.bugun(), y = D.yarim("bomba"); if (o || (y.hak || 0) >= HAK || D.bitti("bomba")) return; D.yarimYaz("bomba", { ...y, hak: (y.hak || 0) + 1 }); o = yeniBomba(t, D.ben()); bas = Date.now(); kitap = false; clearInterval(saat); saat = setInterval(() => { if (!o) return; const s = document.getElementById("bmSaat"); if (s) { s.textContent = sureYaz(kalan()); s.classList.toggle("az", kalan() < 30000); } if (kalan() <= 0) bitti("sure"); }, 100); D.ciz(); },
    kablo: (i) => dokun("kablo", i), yuz: (i) => dokun("yuz", i), dugme: () => dokun("dugme"), kaydet: () => D.bitir("bomba", 0, "0")
  },
  html(t) {
    const a = D.oku(t, "bomba", D.ben()), e = D.oku(t, "bomba", D.esId()), es = D.kod(D.es()), soz = (x) => { const [s, h] = String(x.v).split("|"); return x.puan ? `${sureYaz(s * 1000)} içinde${Number(h) ? `, ${h} hatayla` : ", hatasız"}` : "patladı"; };
    if (o?.t === t) {
      const b = o.b;
      return `<div class="bm" id="bmGovde"><div class="lb-ust"><span>${"❌".repeat(o.hata)}${"⚪️".repeat(HATA - o.hata)}</span><b id="bmSaat">${sureYaz(kalan())}</b><span>${b.isik ? "🟡 ışık yanıyor" : "⚫️ ışık sönük"}</span></div><div class="bm-seri">${b.seri}</div>
        <div class="bm-kutu ${o.cozuldu.has("kablo") ? "tamam" : ""}"><small>Bir kabloyu kes</small><div class="bm-kablo">${b.kablo.map((r, i) => `<button aria-label="${i + 1}. kablo, ${RENK[r][0]}" class="${o.kesik.has(i) ? "kesik" : ""}" style="--r:${RENK[r][1]}" onclick="oyunYap('bomba','kablo',${i})"></button>`).join("")}</div></div>
        <div class="bm-kutu ${o.cozuldu.has("yuz") ? "tamam" : ""}"><small>Doğru sırayla dokun</small><div class="bm-yuz">${b.yuz.map(y => `<button class="${o.yuz.includes(y) ? "oldu" : ""}" onclick="oyunYap('bomba','yuz',${y})">${YUZ[y]}</button>`).join("")}</div></div>
        <div class="bm-kutu ${o.cozuldu.has("dugme") ? "tamam" : ""}"><small>Doğru anda dokun</small><button class="bm-dugme" style="background:${RENK[b.dugme[0]][1]}" onclick="oyunYap('bomba','dugme')">${SOZ[b.dugme[1]]}</button></div></div>`;
    }
    const sekme = `<div class="oy-sekme"><button class="${kitap ? "" : "sec"}" onclick="oyunYap('bomba','kitap',0)">Benim bombam</button><button class="${kitap ? "sec" : ""}" onclick="oyunYap('bomba','kitap',1)">${es} için kitap</button></div>`;
    if (kitap) return `${sekme}${e ? `<div class="oy-not">${es}: ${soz(e)}.</div>` : ""}${kitapHtml(bomba(t, D.esId()))}`;
    if (a) return `${sekme}${skor(a.puan ? "⭐".repeat(a.puan) : "💥", e ? (e.puan ? "⭐".repeat(e.puan) : "💥") : "?", es)}<div class="kk-tamam">Sen: ${soz(a)}.${e ? ` ${es}: ${soz(e)}.` : ""}</div>`;
    const y = D.yarim("bomba"), h = HAK - (y.hak || 0);
    return `${sekme}<div class="bm-resim">💣</div>${y.son ? `<div class="oy-not"><b>${y.son === "sure" ? "Süre doldu, bum!" : "Üçüncü hata, bum!"}</b> ${h ? "Bir hakkın daha var." : ""}</div>` : ""}<p class="oy-soru">Üç düzenek, üç dakika, üç hata hakkı.</p>${h > 0 ? dugme("bomba", "basla", y.hak ? "Bir daha dene" : "Süreyi başlat") : dugme("bomba", "kaydet", "Sonucu kaydet")}<small class="muted">Bombayı nasıl etkisiz hâle getireceğin ${es}'in telefonunda, “${D.kod(D.adim())} için kitap” bölümünde yazıyor. Gördüğünü anlat, o söylesin.</small>`;
  }
};
