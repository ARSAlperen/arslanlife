// Labirent testi: bir yılın her günü için iki labirent de çözülüyor mu, süre yetiyor mu, kurallar işliyor mu?
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/labirent_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";
const KOK = new URL("../js/", import.meta.url).href, V = "?v=" + readFileSync(new URL("state.js", KOK), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
document.addEventListener ||= () => {};
const { labirent, yeniKosu, adim, supAdim, yildiz, gununKurali, KURAL, CAN } = await import(KOK + "labirent.js" + V);
let hata = 0;
const ok = (k, ad) => { console.log(k ? "TAMAM" : "HATA ", ad); if (!k) hata++; };
const gunler = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2026, 11, 27 + i)).toISOString().slice(0, 10));
const uz = KURAL.map(() => []); let yildizsiz = 0, enUzun = 0;
for (const t of gunler) for (const k of ["alperen", "zeynep"]) {
  const bas = performance.now(), l = labirent(t, k);
  enUzun = Math.max(enUzun, performance.now() - bas);
  uz[gununKurali(t)].push(l.cozum.length);
  const o = yeniKosu(t, k);
  l.cozum.forEach((d, i) => { adim(o, d); if (i % 2) supAdim(o); });
  if (yildiz(o) !== 3 || o.carp) yildizsiz++;
}
ok(!yildizsiz, `730 labirentin hepsi üç yıldızla, süpürge yürürken çözülüyor (${yildizsiz} hatalı)`);
ok(enUzun < 1500, `en yavaş üretim ${Math.round(enUzun)} ms`);
uz.forEach((u, i) => console.log(`      ${KURAL[i].ad}: ${Math.min(...u)}-${Math.max(...u)} hamle, ortalama ${Math.round(u.reduce((a, b) => a + b) / u.length)}`));
const t = gunler.find(g => gununKurali(g) === 1), l = labirent(t, "alperen");
let o = yeniKosu(t, "alperen"); const kapali = [1, 2].find(d => !l.kat[0][0][d]);
if (kapali) { const s = o.kalan; adim(o, kapali); ok(o.c === 0 && o.carp === 1 && o.kalan === s - 4000, "duvar 4 saniye yer, yer değişmez"); }
o = yeniKosu(t, "alperen"); o.c = l.tur[1]; o.sup = 0; o.supYon = 1; supAdim(o);
ok(o.can === CAN - 1 && o.c === 0, "süpürge can alır ve başa döndürür");
o.can = 1; o.c = l.tur[2]; supAdim(o); ok(o.son === "can" && yildiz(o) === 0, "can bitince koşu biter");
process.exit(hata ? 1 : 0);
