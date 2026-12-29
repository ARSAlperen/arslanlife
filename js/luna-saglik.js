// Luna'nın sağlık fısıltısı: 14 günün düzeni ve veterinere gösterilecek özet. Hepsi ölçümden, yapay zekâ yok.
// shared.lunaNot [{ id, updatedAt, gun, belirti: [..], metin, deleted }]
import { state, saveLocal, todayISO, escapeHtml, formatShortDate, profileDisplayName } from "./state.js?v=9.48.10";
import { pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { gunEkle } from "./brifing.js?v=9.48.10";
import { evGecmisi, lunaDurumu } from "./akilliev.js?v=9.48.10";

const tr = (n, k = 1) => (Math.round(n * 10 ** k) / 10 ** k).toLocaleString("tr-TR");
const BELIRTI = ["Kusma", "Az yiyor", "Çok su içiyor", "Halsiz", "Saklanıyor", "Kumda uzun kalıyor", "Kum dışına yapıyor", "Kabız", "İshal", "Tüy döküyor"];
const ortanca = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };
const notlar = () => (state.shared.lunaNot || []).filter(x => x && !x.deleted && x.gun >= gunEkle(todayISO(), -13)).sort((a, b) => a.gun.localeCompare(b.gun));
export function lunaOzeti() {
  const g = evGecmisi(), b = todayISO(), gunler = Array.from({ length: 14 }, (_, i) => gunEkle(b, i - 13)).map(x => ({ gun: x, v: g[x]?.neakasa?.visitsMax ?? null, kg: g[x]?.neakasa?.weightLast ?? null, su: g[x]?.petkit?.drinksMax ?? null }));
  // Bugün bitmedi: olağan düzen bitmiş günlerden çıkar, bugünkü sayı ancak fazlaysa sayılır.
  const dolu = gunler.filter(x => x.v != null && x.gun !== b), o = ortanca(dolu.map(x => x.v)), farkli = dolu.length >= 5 ? gunler.filter(x => x.v != null && (x.gun !== b || x.v > o) && Math.abs(x.v - o) >= 2 && Math.abs(x.v - o) >= o * 0.4) : [];
  const kilo = gunler.filter(x => x.kg != null), ilk = kilo[0], son = kilo.at(-1);
  return { gunler, o, farkli, ilk, son, fark: ilk && son && ilk !== son ? son.kg - ilk.kg : null };
}
function metin() {
  const z = lunaOzeti(), d = lunaDurumu(), n = notlar(), c = ["LUNA, SON 14 GÜN"];
  if (z.o != null) c.push(`Tuvalet: olağanı günde ${tr(z.o)} kez.`, z.farkli.length ? `Olağandan farklı günler: ${z.farkli.map(x => `${formatShortDate(x.gun)} ${x.v} kez`).join(", ")}.` : "Olağandan belirgin sapan gün yok.");
  if (z.son) c.push(`Kilo: ${tr(z.son.kg, 2)} kg${z.fark != null ? ` (${formatShortDate(z.ilk.gun)} gününden beri ${z.fark >= 0 ? "+" : "−"}${tr(Math.abs(z.fark), 2)} kg)` : ""}.`);
  const su = z.gunler.filter(x => x.su != null); if (su.length > 2) c.push(`Su pınarı: günde ortalama ${tr(su.reduce((t, x) => t + x.su, 0) / su.length)} kullanım.`);
  if (d.son) c.push(`Son tuvalet: ${new Date(d.son).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}.`);
  c.push(n.length ? `Gözlemler:\n${n.map(x => `- ${formatShortDate(x.gun)}: ${[...(x.belirti || []), x.metin].filter(Boolean).join(", ")}`).join("\n")}` : "Gözlem yazılmadı.");
  c.push("", "Tuvalet ve kilo akıllı kum kabından, su akıllı pınardan. Sayılar kabın ölçümüdür, muayene değildir.");
  return c.join("\n");
}
export function lunaBelirti(b) {
  const l = Array.isArray(state.shared.lunaNot) ? state.shared.lunaNot : (state.shared.lunaNot = []), g = todayISO(), now = Date.now();
  let x = l.find(y => y && !y.deleted && y.gun === g);
  if (!x) l.push(x = { id: now, gun: g, belirti: [], metin: "", by: profileDisplayName() });
  x.belirti = x.belirti.includes(b) ? x.belirti.filter(y => y !== b) : [...x.belirti, b];
  x.updatedAt = now;
  if (!x.belirti.length && !x.metin) x.deleted = true;
  saveLocal(); pushSharedToCloud(); window.kkCiz?.();
}
export function lunaNotYaz() {
  const m = (document.getElementById("lunaNot")?.value || "").trim().slice(0, 200), l = Array.isArray(state.shared.lunaNot) ? state.shared.lunaNot : (state.shared.lunaNot = []), now = Date.now();
  if (!m) return;
  let x = l.find(y => y && !y.deleted && y.gun === todayISO());
  if (!x) l.push(x = { id: now, gun: todayISO(), belirti: [], metin: "", by: profileDisplayName() });
  x.metin = [x.metin, m].filter(Boolean).join("; ").slice(0, 400); x.updatedAt = now;
  document.getElementById("lunaNot").value = "";
  document.activeElement?.blur?.();
  saveLocal(); pushSharedToCloud(); window.kkCiz?.();
}
export async function lunaPaylas() {
  const t = metin();
  try { if (navigator.share) { await navigator.share({ title: "Luna, son 14 gün", text: t }); return; } } catch (e) { if (e?.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(t); showToast("Özet kopyalandı.", { type: "success" }); } catch { showToast("Kopyalanamadı, ekrandan göster.", { type: "error" }); }
}
panelEkle("lunavet", () => {
  const z = lunaOzeti(), en = Math.max(1, ...z.gunler.map(x => x.v || 0)), bugun = notlar().find(x => x.gun === todayISO()), f = new Set(z.farkli.map(x => x.gun)), u = lunaDurumu().uyari;
  return { ad: "🐈 Luna'nın özeti", ic: `<div class="lv"><p class="lv-soz">${u.length ? `Gözüm Luna'nın üstünde: ${escapeHtml(u.join(". "))}.` : z.farkli.length ? `Düzeninden ayrılan ${z.farkli.length} gün var, turuncu çubuklar onlar.` : z.o != null ? "Düzeni yerinde, olağan dışı bir şey görmüyorum." : "Henüz yeterli ölçüm birikmedi. Birkaç gün sonra düzenini söyleyebilirim."}</p>
    ${z.o != null ? `<div class="lv-grafik" style="--o:${z.o / en}">${z.gunler.map(x => `<div><i class="${f.has(x.gun) ? "fark" : ""}" style="height:${x.v == null ? 0 : Math.max(4, x.v / en * 100)}%"></i><small>${x.v ?? "–"}</small><small>${+x.gun.slice(8)}</small></div>`).join("")}</div><small class="lv-alt">Günlük tuvalet sayısı. Olağanı ${tr(z.o)}.</small>` : ""}
    <div class="lv-iki"><div><small>Kilo</small><b>${z.son ? `${tr(z.son.kg, 2)} kg` : "–"}</b><small>${z.fark == null ? "" : Math.abs(z.fark) < 0.05 ? "14 günde değişmedi" : `14 günde ${z.fark > 0 ? "+" : "−"}${tr(Math.abs(z.fark), 2)} kg`}</small></div><div><small>Gözlem</small><b>${notlar().length || "yok"}</b><small>${notlar().length ? "gün yazıldı" : "aşağıdan ekle"}</small></div></div></div>
    <h4 class="cz-h">Bugün ne gördün?</h4><div class="cz-cip lv-cip">${BELIRTI.map(b => `<button class="${bugun?.belirti?.includes(b) ? "dolu" : ""}" onclick="lunaBelirti('${b}')">${b}</button>`).join("")}</div>
    <div class="row" style="gap:8px;margin-top:10px;"><input id="lunaNot" maxlength="200" placeholder="Kendi sözünle ekle" enterkeyhint="done" onkeydown="if(event.key==='Enter')lunaNotYaz()" style="flex:1;margin:0;" /><button class="kk-d" onclick="lunaNotYaz()">Ekle</button></div>
    <p class="lv-acil">Kuma sık gidip çiş yapamıyorsa, bağırıyorsa ya da bir gündür hiç yemiyorsa özeti bekletme, hemen veterineri ara.</p>
    <div class="kk-dugmeler"><button class="kk-d dolu" onclick="lunaPaylas()">Veterinere gönder</button><button class="kk-d" onclick="sendCatSummaryNtfy()">Bugünü telefona gönder</button></div>` };
}, { ortak: true });
