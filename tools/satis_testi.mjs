// Satış testi: fiyat hesabı, yazıda olmayan tutar, kesinti, takip ve uydurma fiyatın rapora girmemesi.
// Çalıştırma: node --import ./tools/bolum_testi/reg.mjs tools/satis_testi.mjs
import "./bolum_testi/stub.mjs";
import { readFileSync } from "node:fs";
const J = new URL("../js/", import.meta.url).href;
const V = "?v=" + readFileSync(new URL("state.js", J), "utf8").match(/APP_VERSION = "([\d.]+)/)[1];
const s = await import(J + "satis-veri.js" + V);
const ok = (c, m) => { console.log((c ? "OK  " : "FAIL") + " " + m); if (!c) process.exitCode = 1; };

ok(s.tutarGeciyor("Temiz, 1.250 TL", 1250) && s.tutarGeciyor("fiyat 1250₺", 1250) && !s.tutarGeciyor("11250 TL", 1250) && !s.tutarGeciyor("1.250.000 TL", 1250), "tutar yalnız yazıda aynen geçince sayılıyor");
const f = s.fiyatHesapla([1000, 1100, 1200, 1300, 9000, 50], 3000, "iyi");
ok(f.n === 4 && f.normal === 1150 && f.hizli <= f.normal && f.normal <= f.sabirli && f.taban <= f.hizli && f.dayanak === "ilan", "uçtaki fiyatlar atılıyor, sıra doğru " + JSON.stringify(f));
ok(s.fiyatHesapla([1000, 1100, 1200], 0, "kusurlu").normal < s.fiyatHesapla([1000, 1100, 1200], 0, "yeni").normal, "kusurlu daha ucuz");
ok(s.fiyatHesapla([], 2000, "iyi").dayanak === "tahmin" && s.fiyatHesapla([], 0) === null, "ilan yoksa tahmin, o da yoksa fiyat yok");
ok(s.fiyatHesapla([5000, 5200, 5100], 4000, "iyi") === null || s.fiyatHesapla([5000, 5200, 5100], 4000, "iyi").sabirli <= 3800, "ikinci el sıfırdan pahalı gösterilmiyor");
ok(s.dolapKesinti(80) === 20 && s.dolapKesinti(1000) === 150 && s.dolapKesinti(20000) === 2000, "Dolap kesintisi");
ok(s.kategoriBul("iPhone 12") === "telefon" && s.kategoriBul("Columbia mont M") === "giyim" && s.kategoriBul("Bebek puseti") === "bebek" && s.kategoriBul("Tuhaf şey") === "diger", "tür bulma");
const d = s.ilanDurumu({ durum: "ilanda", ilanGun: "2026-01-01", ilanFiyat: 1000, rapor: { fiyat: { taban: 850 } } }, "2026-01-09");
ok(d.gun === 8 && d.indir === 900, "7 günden sonra indirim önerisi " + JSON.stringify(d));
ok(s.ilanDurumu({ durum: "ilanda", ilanGun: "2026-01-01", ilanFiyat: 860, rapor: { fiyat: { taban: 850 } } }, "2026-01-09").indir === 0, "tabanın altına indirim yok");
ok(s.teklifSozu(700, { ilanFiyat: 1000, rapor: { fiyat: { taban: 850, normal: 1000 } } }).startsWith("Düşük"), "düşük teklif");

// ---- araştırma, sahte arama ve modelle: modelin uydurduğu tutar rapora girmez ----
const { state } = await import(J + "state.js" + V);
state.config.geminiKey = "x";
const cevap = { ilanlar: [{ no: 1, fiyat: 900 }, { no: 2, fiyat: 1000 }, { no: 3, fiyat: 1100 }, { no: 1, fiyat: 7777 }], yeni: [], kategori: "mutfak", baslik: "Kahve makinesi", metin: "Temiz.", sorulur: ["Çalışıyor mu"], eksik: "" };
globalThis.fetch = async (url) => {
  const u = String(url), j = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } });
  if (u.includes("tavily")) return j({ results: [900, 1000, 1100].map((n, i) => ({ url: `https://www.letgo.com/i/${i}`, title: `Kahve makinesi ${n} TL`, content: "ikinci el" })) });
  if (u.includes("generateContent")) return j({ candidates: [{ content: { parts: [{ text: JSON.stringify(cevap) }] } }] });
  if (u.includes("/models")) return j({ models: [{ name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent"] }] });
  return new Response("", { status: 404 });
};
const { satisArastir } = await import(J + "satis-ara.js" + V);
state.shared.priceWatch = [{ id: 1, updatedAt: 1, name: "Kahve makinesi", asama: "evde", satis: { durum: "bekliyor" } }];
const u = await satisArastir(state.shared.priceWatch[0]), r = u?.satis?.rapor;
ok(r && r.ilanlar.map(x => x.fiyat).join() === "900,1000,1100" && r.fiyat.normal === 1000, "rapor yalnız yazıdaki fiyatlarla " + JSON.stringify(r?.fiyat));
process.exit(process.exitCode || 0);
