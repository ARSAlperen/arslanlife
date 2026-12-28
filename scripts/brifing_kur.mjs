// Brifingleri uygulamanın kendi metin koduyla (js/brifing.js) kurar.
// Girdi: stdin'de JSON. Çıktı: stdout'ta gönderilecek bildirimler. Günlüğe hiçbir şey yazmaz.
import { copyFileSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const kok = join(dirname(fileURLToPath(import.meta.url)), ".."), ara = mkdtempSync(join(tmpdir(), "brifing-"));
const al = (ad) => { copyFileSync(join(kok, "js", `${ad}.js`), join(ara, `${ad}.mjs`)); return import(pathToFileURL(join(ara, `${ad}.mjs`)).href); };
const B = await al("brifing"), S = await al("suzgec");

const g = JSON.parse(readFileSync(0, "utf8")), cikti = [];
S.ayikla(g);
for (const p of g.kisiler) {
  const sil = [];
  if (g.yenile) {
    // Sıradaki bildirimler baştan kurulur: eskiyen kimlikler silinir, aynı kimlikle gidenler öncekinin yerine geçer.
    [0, 1, 2, 3].map(n => B.gunEkle(g.bugun, n)).forEach(t => ["etkinlik0", "etkinlik1", "etkinliky0", "etkinliky1", "takviye"].forEach(u => sil.push(`uyari-${p.profil}-${t}-${u}`)));
    B.hatirlatmaSirasi(p.jarvis?.hatirlatma, p.profil, g.bugun, g.simdi).filter(b => S.konuMu(b.metin)).forEach(b => sil.push(b.kimlik));
  }
  S.ayikla({ jarvis: p.jarvis });
  const jarvis = { ...(p.jarvis || {}), ...(g.yenile ? { brifingSira: {}, uyariGun: [] } : {}) }, sira = jarvis.brifingSira || {};
  for (const b of B.siradakiler(g.simdi, g.bugun, jarvis.brifing || {}, g.saat)) {
    const kimlik = B.brifingKimlik(p.profil, b.tarih, b.dilim);
    if (sira[kimlik] === b.an) continue; // Telefon bunu daha taze bilgiyle hazırlamış.
    const m = B.brifingMetni({
      dilim: b.dilim, tarih: b.tarih, ad: p.ad, shared: g.shared, ev: g.ev, bugun: null, takvim: jarvis.takvim,
      hava: g.hava[b.tarih] || null, havaYarin: g.hava[B.gunEkle(b.tarih, 1)] || null, spor: p.spor ? B.sporSozu(p.spor, b.tarih) : ""
    });
    cikti.push({ profil: p.profil, kanal: p.kanal, kimlik, an: b.an, etiket: b.dilim === "sabah" ? "sunrise" : "crescent_moon", ...m });
  }
  // Telefonun baktığı günlere uyarı eklenmez: gereği kalmadığı için çıkarılmış olabilir.
  for (const tarih of [g.bugun, B.gunEkle(g.bugun, 1)].filter(t => !(jarvis.uyariGun || []).includes(t))) {
    const u = B.uyarilar({ tarih, ben: p.ad, bugunMu: false, shared: g.shared, spor: p.spor, yagis: g.yagis[tarih], hafif: !p.spor, kapali: { ...jarvis.uyariKapali, ...((p.kapali || []).includes("para") ? { odeme: true } : {}) } });
    B.uyariSirasi(u, p.profil, tarih, g.simdi).forEach(b => cikti.push({ profil: p.profil, kanal: p.kanal, ...b }));
  }
  // Uygulama açılmasa da saatli görev, özel gün ve ilaç saati gelsin. Kimlikler telefondakiyle aynı: ikisi birden kursa da bir kez gider.
  const gunler = [0, 1, 2, 3].map(n => B.gunEkle(g.bugun, n)), saatli = B.saatliKayitlar(g.shared, { profil: p.profil, ad: p.ad, gunler, gorev: !(p.kapali || []).includes("gorev") });
  B.bitenSaatliler(g.shared, p.profil, gunler).forEach(k => sil.push(k));
  B.hatirlatmaSirasi([...(jarvis.hatirlatma || []), ...saatli], p.profil, g.bugun, g.simdi).filter(b => sira[b.kimlik] !== b.an).forEach(b => cikti.push({ profil: p.profil, kanal: p.kanal, ...b }));
  sil.filter(k => !cikti.some(b => b.kimlik === k)).forEach(kimlik => cikti.push({ profil: p.profil, kanal: p.kanal, kimlik, sil: true }));
}
process.stdout.write(JSON.stringify(cikti));
