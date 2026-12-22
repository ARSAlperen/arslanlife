// Brifingleri uygulamanın kendi metin koduyla (js/brifing.js) kurar.
// Girdi: stdin'de JSON. Çıktı: stdout'ta gönderilecek bildirimler. Günlüğe hiçbir şey yazmaz.
import { copyFileSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const kok = join(dirname(fileURLToPath(import.meta.url)), ".."), ara = join(mkdtempSync(join(tmpdir(), "brifing-")), "brifing.mjs");
copyFileSync(join(kok, "js", "brifing.js"), ara);
const B = await import(pathToFileURL(ara).href);

const g = JSON.parse(readFileSync(0, "utf8")), cikti = [];
for (const p of g.kisiler) {
  const jarvis = p.jarvis || {}, sira = jarvis.brifingSira || {};
  for (const b of B.siradakiler(g.simdi, g.bugun, jarvis.brifing || {}, g.saat)) {
    const kimlik = B.brifingKimlik(p.profil, b.tarih, b.dilim);
    if (sira[kimlik] === b.an) continue; // Telefon bunu daha taze bilgiyle hazırlamış.
    const m = B.brifingMetni({
      dilim: b.dilim, tarih: b.tarih, ad: p.ad, shared: g.shared, ev: g.ev, bugun: null, takvim: jarvis.takvim,
      hava: g.hava[b.tarih] || null, havaYarin: g.hava[B.gunEkle(b.tarih, 1)] || null, spor: p.spor ? B.sporSozu(p.spor, b.tarih) : ""
    });
    cikti.push({ kanal: p.kanal, kimlik, an: b.an, etiket: b.dilim === "sabah" ? "sunrise" : "crescent_moon", ...m });
  }
  // Telefonun baktığı günlere uyarı eklenmez: gereği kalmadığı için çıkarılmış olabilir.
  for (const tarih of [g.bugun, B.gunEkle(g.bugun, 1)].filter(t => !(jarvis.uyariGun || []).includes(t))) {
    const u = B.uyarilar({ tarih, bugunMu: false, shared: g.shared, spor: p.spor, yagis: g.yagis[tarih], gebe: !p.spor || Boolean(p.spor.profileGoal?.pregnant), kapali: jarvis.uyariKapali });
    B.uyariSirasi(u, p.profil, tarih, g.simdi).forEach(b => cikti.push({ kanal: p.kanal, ...b }));
  }
  B.hatirlatmaSirasi(jarvis.hatirlatma, p.profil, g.bugun, g.simdi).filter(b => sira[b.kimlik] !== b.an).forEach(b => cikti.push({ kanal: p.kanal, ...b }));
}
process.stdout.write(JSON.stringify(cikti));
