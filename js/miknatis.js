// Buzdolabı kapısındaki kelime mıknatısları: her gün iki telefonda aynı on iki kelime, sürüklenince cümle olur.
// shared.miknatis [{ id: "<gün>-<profil>", updatedAt, gun, kim, soz: [kelime sırası] }]; herkes yalnız kendi cümlesini yazar.
import { state, saveLocal, todayISO, escapeHtml, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { pushSharedToCloud } from "./firebase.js?v=9.48.10";
import { gunEkle } from "./brifing.js?v=9.48.10";
import { konuMu } from "./suzgec.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { eseHaber } from "./notify.js?v=9.48.10";
import { kedi } from "./ev-cizim.js?v=9.48.10";

// Her türden belli sayıda kelime gelir; böylece hangi gün olursa olsun cümle kurulabilir.
const HAVUZ = [
  [2, "sen ben biz bana sana bize seni beni bizi senin benim bizim"],
  [1, "akşam bugün yarın sabah gece şimdi hafta sonu,pazar,birazdan,her gün"],
  [1, "bir çok hep yine biraz iki tek bin"],
  [1, "ve ama çünkü gibi için belki sanki"],
  [2, "kahve deniz yağmur pijama battaniye film çay yol müzik kar pencere anahtar tatlı pizza çorap yıldız ay mutfak balkon bisiklet harita bulut"],
  [1, "Luna Ra kedi patiler mama kuyruk"],
  [1, "gizli sıcak tembel güzel komik uykulu tatlı cesur yavaş mavi küçük kocaman"],
  [2, "özledim borçlusun geliyor kaçalım izleyelim yapalım istiyorum bekliyor uyudu gördüm sarıldım bildim kazandı saklandı güldüm dans etti,öptüm,çaldı,düşünüyor"],
  [1, "ev kalp sır söz rüya kucak gülüş oyun sürpriz"]
].map(([n, l]) => [n, l.includes(",") ? l.split(",").flatMap((p, i) => (i ? [p] : p.replace("hafta sonu", "hafta_sonu").replace("dans etti", "dans_etti").split(" "))).map(x => x.replace("_", " ")) : l.split(" ")]);
const ben = () => (state.config.profile === "zeynep" ? "zeynep" : "alperen");
const canli = () => (Array.isArray(state.shared.miknatis) ? state.shared.miknatis : []).filter(x => x && !x.deleted && Array.isArray(x.soz) && x.soz.length && !konuMu(x.soz.join(" ")));
const ad = (k) => (k === "zeynep" ? "Zeynep" : "Alperen");
const saat = (ts) => new Date(ts).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

// Günün kelimeleri yalnız tarihten çıkar: iki telefon konuşmadan aynı on ikiyi bulur.
export function gununKelimeleri(iso = todayISO()) {
  let h = 2166136261;
  for (const c of `miknatis-${iso}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const al = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const l = [];
  HAVUZ.forEach(([n, k]) => { const kalan = k.filter(x => !l.includes(x)); for (let i = 0; i < n && kalan.length; i++) l.push(kalan.splice(Math.floor(al() * kalan.length), 1)[0]); });
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(al() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}

// ---- cümle: son iki günün eş cümlesi ya da bugünkü kendi cümlen kapıda durur ----
function kapidaki() {
  const b = todayISO(), dun = gunEkle(b, -1);
  return canli().filter(x => x.gun === b || (x.gun === dun && x.kim !== ben())).sort((x, y) => (y.kim !== ben()) - (x.kim !== ben()) || y.updatedAt - x.updatedAt)[0] || null;
}
const EGIM = [-3, 2, -2, 3, -1.5, 2.5], RENK = ["", "", "", "sari", "", "pembe", "", "", "mavi"];
const kagit = (k, i, ek = "") => `<span class="mk-k ${RENK[(k.length * 5 + i) % 9]}" style="--e:${EGIM[(i + k.length) % 6]}deg" ${ek}>${escapeHtml(k)}</span>`;
const cumle = (x) => `<div class="mk-cumle">${x.soz.map((k, i) => kagit(k, i)).join("")}</div><small>${ad(x.kim)}, ${x.gun === todayISO() ? "" : "dün "}${saat(x.updatedAt)}</small>`;
// Bugün kartının buzdolabı görünümünde alt kapıya yapışır.
export function miknatisKapi() {
  const x = kapidaki();
  return `<button type="button" class="mk-kapi" onclick="kkPanel('miknatis')" aria-label="Kelime mıknatısları">${x ? cumle(x) : `<div class="mk-cumle">${gununKelimeleri().slice(0, 3).map((k, i) => kagit(k, i)).join("")}</div><small>Bugünün on iki kelimesiyle cümle kur ›</small>`}</button>`;
}

// ---- tahta ----
const TASLAK = "arslanlife_miknatis", KUTU = 176, BOY = 470;
let yer = null, yerGun = "";
function yerlesim() {
  const b = todayISO();
  if (yer && yerGun === b) return yer;
  yerGun = b;
  try { const t = JSON.parse(localStorage.getItem(TASLAK)); if (t?.gun === b && t.yer?.length === 12) return (yer = t.yer); } catch {}
  yer = gununKelimeleri(b).map((_, i) => dagit(i));
  return yer;
}
// Alttaki ilk yer: üç sütun, dört satır. x yüzde, y piksel.
const dagit = (i) => ({ x: [3, 36, 68][i % 3], y: KUTU + 18 + Math.floor(i / 3) * 58 });
const sakla = () => { try { localStorage.setItem(TASLAK, JSON.stringify({ gun: yerGun, yer })); } catch {} };
// Cümle okunduğu gibi: önce üst satır, satır içinde soldan sağa. Bir satır 40 pikseldir.
export function cumleSirasi(l) {
  const u = l.map((p, i) => ({ ...p, i })).filter(p => p.y < KUTU - 20).sort((a, b) => a.y - b.y), satir = [];
  u.forEach(p => { const s = satir.at(-1); if (s && p.y - s[0].y < 28) s.push(p); else satir.push([p]); });
  return satir.flatMap(s => s.sort((a, b) => a.x - b.x)).map(p => p.i);
}
panelEkle("miknatis", () => {
  const b = todayISO(), k = gununKelimeleri(b), y = yerlesim(), benimki = canli().find(x => x.id === `${b}-${ben()}`), onun = canli().find(x => x.gun === b && x.kim !== ben()), eski = canli().filter(x => x.gun < b).sort((p, q) => q.updatedAt - p.updatedAt).slice(0, 4);
  setTimeout(bagla, 0);
  return { ad: "🧲 Bugünün on iki kelimesi", ic: `${onun ? `<div class="mk-onun">${cumle(onun)}</div>` : ""}
    <p class="muted" style="margin:4px 0 10px;">Kelimeyi yukarıdaki kutuya sürükle ya da dokun. ${escapeHtml(profileDisplayName(partnerProfileId()))} kapıda bulsun.</p>
    <div class="mk-tahta" id="mkTahta" style="height:${BOY}px"><div class="mk-kutu" style="height:${KUTU - 24}px"></div><i class="mk-kulp"></i>
      ${k.map((s, i) => kagit(s, i, `data-mk="${i}" role="button" tabindex="0"`).replace('style="', `style="left:${y[i].x}%;top:${y[i].y}px;`)).join("")}
      <svg class="yu-svg mk-kedi" viewBox="-60 0 120 92" aria-hidden="true">${kedi("ra-tostum", 0, 92, 88)}</svg></div>
    <div class="kk-dugmeler"><button class="kk-d" onclick="mkTopla()">Baştan diz</button><button class="kk-d dolu" onclick="mkBirak()">${benimki ? "Kapıdakini değiştir" : "Kapıda bırak"}</button></div>
    ${benimki ? `<div class="kk-alt">Senin kapıdaki cümlen</div><div class="mk-onun">${cumle(benimki)}</div>` : ""}
    ${eski.length ? `<div class="kk-alt">Eski cümleler</div>${eski.map(x => `<div class="kk-is"><div><b class="bd-el" style="font-size:20px;">${escapeHtml(x.soz.join(" "))}</b><small>${ad(x.kim)}, ${new Date(`${x.gun}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long" })}</small></div></div>`).join("")}` : ""}` };
}, { ortak: true });

let tutulan = null;
function bagla() {
  const t = document.getElementById("mkTahta");
  if (!t || t.dataset.bagli) return;
  t.dataset.bagli = "1";
  const koy = (e, i) => { const [w, h] = [t.clientWidth, t.clientHeight]; yer[i].x = Math.max(0, Math.min(100 - e.offsetWidth / w * 100, yer[i].x)); yer[i].y = Math.max(4, Math.min(h - e.offsetHeight - 4, yer[i].y)); e.style.left = `${yer[i].x}%`; e.style.top = `${yer[i].y}px`; };
  t.querySelectorAll("[data-mk]").forEach(e => koy(e, Number(e.dataset.mk)));
  t.addEventListener("pointerdown", (o) => {
    const e = o.target.closest("[data-mk]");
    if (!e) return;
    tutulan = { e, i: Number(e.dataset.mk), x: o.clientX, y: o.clientY, bas: { ...yer[e.dataset.mk] }, yol: 0 };
    try { t.setPointerCapture(o.pointerId); } catch {}
    e.classList.add("tut");
  });
  t.addEventListener("pointermove", (o) => {
    if (!tutulan) return;
    const { e, i, bas } = tutulan, dx = o.clientX - tutulan.x, dy = o.clientY - tutulan.y;
    tutulan.yol = Math.max(tutulan.yol, Math.hypot(dx, dy));
    yer[i] = { x: bas.x + dx / t.clientWidth * 100, y: bas.y + dy };
    koy(e, i);
  });
  const birak = () => {
    if (!tutulan) return;
    const { e, i, bas, yol } = tutulan;
    tutulan = null;
    e.classList.remove("tut");
    if (yol < 6) { yer[i] = bas.y < KUTU - 20 ? dagit(i) : bosYer(t, e, i); koy(e, i); }
    sakla();
  };
  t.addEventListener("pointerup", birak);
  t.addEventListener("pointercancel", birak);
  t.addEventListener("keydown", (o) => { const e = o.target.closest("[data-mk]"); if (!e || !["Enter", " "].includes(o.key)) return; o.preventDefault(); const i = Number(e.dataset.mk); yer[i] = yer[i].y < KUTU - 20 ? dagit(i) : bosYer(t, e, i); koy(e, i); sakla(); });
}
// Dokunulan kelime cümlenin sonuna geçer; satıra sığmazsa alt satıra iner.
function bosYer(t, e, i) {
  const s = cumleSirasi(yer).filter(j => j !== i);
  if (!s.length) return { x: 6, y: 24 };
  const son = t.querySelector(`[data-mk="${s.at(-1)}"]`), w = t.clientWidth, x = son.offsetLeft + son.offsetWidth + 8;
  return x + e.offsetWidth < w - 16 ? { x: x / w * 100, y: yer[s.at(-1)].y } : { x: 6, y: Math.min(KUTU - 62, yer[s.at(-1)].y + 46) };
}
export function mkTopla() { yer = gununKelimeleri().map((_, i) => dagit(i)); sakla(); window.kkPanel("miknatis"); }
export async function mkBirak() {
  const k = gununKelimeleri(), soz = cumleSirasi(yerlesim()).map(i => k[i]), b = todayISO(), id = `${b}-${ben()}`;
  if (soz.length < 2) { showToast("Kutuya en az iki kelime koy."); return; }
  const sinir = gunEkle(b, -30), l = Array.isArray(state.shared.miknatis) ? state.shared.miknatis : [], ilk = !l.some(x => x?.id === id);
  l.filter(x => x && !x.deleted && x.gun < sinir).forEach(x => Object.assign(x, { deleted: true, updatedAt: Date.now() }));
  state.shared.miknatis = [...l.filter(x => x?.id !== id), { id, updatedAt: Date.now(), gun: b, kim: ben(), soz }];
  saveLocal();
  pushSharedToCloud(true);
  window.kkCiz();
  showToast(`🧲 Kapıda: ${soz.join(" ")}`, { type: "success" });
  if (ilk) eseHaber("🧲 Kapıda bir cümle var", `${profileDisplayName()}: ${soz.join(" ")}`, { git: "panel&ad=miknatis" });
}
