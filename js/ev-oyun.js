// Evdeki oyunlar: lazer (iki kedi parmağını kovalar) ve odak nöbeti (25 dakika Luna kucağında uyur, uygulamadan çıkınca uyanır).
// İkisi de evin üstüne perde olarak açılır; ev yeniden çizilirse yasayan-ev.js odakGoster() ile perdeyi geri koyar.
import { state, todayISO, escapeHtml, profileDisplayName } from "./state.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { getPendingTasks, completeTaskFromHome } from "./liste.js?v=9.48.10";
import { logOlay } from "./olaylar.js?v=9.48.10";
import { kedi } from "./ev-cizim.js?v=9.48.10";

const el = (id) => document.getElementById(id), sahne = () => document.querySelector("#kkUst .yu");
const oku = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const yaz = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// ---- lazer: 30 saniye, en çok yakalayan kazanır ----
const LAZER = "arslanlife_lazer", SURE = 30;
let oyun = null;
const lazerKedi = (k) => `<g id="lz-${k}"><g class="lz-kos">${kedi(`${k}-kos`, 0, 24, 58)}</g><g class="lz-pati">${kedi(`${k}-pati`, 0, 30, 74)}</g></g>`;
export function lazerAc() {
  const s = sahne();
  if (!s || oyun) return;
  s.insertAdjacentHTML("beforeend", `<div class="lz" id="evLazer"><svg class="yu-svg">${lazerKedi("ra")}${lazerKedi("luna")}<g id="lzNokta" class="yu-yer"><circle r="20" fill="#ff1744" opacity=".28"/><circle r="8" fill="#ff1744"/><circle r="3" fill="#fff"/></g></svg><div class="lz-ust"><b id="lzSkor">Luna 0, Ra 0</b><span id="lzSure">${SURE}</span><button onclick="lazerKapat()" title="Kapat">✕</button></div><p id="lzYardim">Parmağını gezdir, kaç!</p></div>`);
  const p = el("evLazer"), r = p.getBoundingClientRect();
  oyun = { p, w: r.width, h: r.height, x: r.width / 2, y: r.height * 0.6, tut: 0, bas: performance.now(), once: performance.now(), guvenli: performance.now() + 1200, luna: { x: 40, y: r.height - 60, hiz: 330, n: 0, dur: 0 }, ra: { x: r.width - 40, y: r.height - 60, hiz: 255, n: 0, dur: 0 } };
  const git = (e) => { if (!oyun) return; const k = p.getBoundingClientRect(); oyun.tut = 1; oyun.x = Math.max(10, Math.min(oyun.w - 10, e.clientX - k.left)); oyun.y = Math.max(50, Math.min(oyun.h - 14, e.clientY - k.top)); el("lzYardim")?.remove(); };
  p.addEventListener("pointerdown", (e) => { if (!e.target.closest("button")) git(e); });
  p.addEventListener("pointermove", git);
  requestAnimationFrame(lazerAdim);
}
function lazerAdim(an) {
  const o = oyun;
  if (!o) return;
  if (!o.p.isConnected || document.hidden) { lazerKapat(); return; }
  const dt = Math.min(0.05, Math.max(0, (an - o.once) / 1000)), gecen = (an - o.bas) / 1000;
  o.once = an;
  // Kimse dokunmazsa nokta kendi gezer.
  if (!o.tut) { o.x = o.w / 2 + Math.sin(gecen * 1.7) * o.w * 0.36; o.y = o.h * 0.62 + Math.cos(gecen * 2.3) * o.h * 0.2; }
  for (const [ad, yan] of [["luna", -20], ["ra", 20]]) {
    const k = o[ad], dx = o.x + yan - k.x, dy = o.y + 6 - k.y, u = Math.hypot(dx, dy), yakin = u < 16, g = el(`lz-${ad}`);
    if (an > k.dur && !yakin) { const adim = Math.min(u, k.hiz * dt); k.x += dx / u * adim; k.y += dy / u * adim; if (Math.abs(dx) > 5) k.yon = dx < 0 ? -1 : 1; }
    if (yakin && an > o.guvenli && an > k.dur) { k.n++; k.dur = an + 650; o.guvenli = an + 900; el("lzSkor").textContent = `Luna ${o.luna.n}, Ra ${o.ra.n}`; }
    const pati = yakin || an < k.dur;
    g.setAttribute("class", `yu-yer ${pati ? "pati" : "kos"}`);
    g.setAttribute("transform", `translate(${k.x.toFixed(1)} ${k.y.toFixed(1)}) scale(${(pati ? -1 : 1) * (k.yon || 1)} 1)`);
  }
  el("lzNokta").setAttribute("transform", `translate(${o.x.toFixed(1)} ${o.y.toFixed(1)})`);
  const kalan = Math.ceil(SURE - gecen);
  if (el("lzSure").textContent !== String(kalan)) el("lzSure").textContent = kalan;
  if (kalan <= 0) { lazerBitti(); return; }
  requestAnimationFrame(lazerAdim);
}
function lazerBitti() {
  const { luna, ra, p, tut } = oyun, top = luna.n + ra.n, eski = oku(LAZER), rekor = tut && (eski.az == null || top < eski.az);
  oyun = null;
  if (rekor) yaz(LAZER, { az: top });
  p.innerHTML = `<div class="lz-son"><b>${luna.n === ra.n ? "Berabere!" : luna.n > ra.n ? "Luna kazandı" : "Ra kazandı"}</b><span>Luna ${luna.n}, Ra ${ra.n}. ${rekor ? "En iyi kaçışın bu!" : eski.az != null ? `En iyi kaçışın: ${eski.az} yakalanma.` : ""}</span><div><button onclick="lazerTekrar()">Yine</button><button onclick="lazerKapat()">Kediler yoruldu</button></div></div>`;
}
export function lazerKapat() { oyun = null; el("evLazer")?.remove(); }
export function lazerTekrar() { lazerKapat(); lazerAc(); }

// ---- odak nöbeti: { kalan (ms), son, uyanik, uyandi, is: { g, id, ad } } ----
const ODAK = "arslanlife_odak", SAYI = "arslanlife_odak_say", TAM = 25 * 60000;
let saat = null, secilen = -1, kilit = null;
const isler = () => getPendingTasks().filter(t => t.date <= todayISO() && (!t.assignee || t.assignee === "İkimiz" || t.assignee === profileDisplayName())).slice(0, 4);
const nobetSayisi = () => { const s = oku(SAYI); return s.gun === todayISO() ? s.n : 0; };
panelEkle("odaknobeti", () => ({ ad: "⏳ Odak nöbeti", ic: `<p class="eh-soz">Luna kucağında 25 dakika uyur. Başka uygulamaya geçersen uyanır.</p>
    ${isler().length ? `<div class="kk-alt">Neye bakacaksın?</div>${isler().map((t, i) => `<button class="kk-d tam ${secilen === i ? "dolu" : ""}" onclick="nobetSec(${i})">${escapeHtml(t.text)}</button>`).join("")}` : ""}
    <button class="kk-d dolu tam" onclick="nobetBasla()">🐈‍⬛ Luna'yı kucağa al</button>${nobetSayisi() ? `<p class="eh-soz">Bugün ${nobetSayisi()} nöbet tuttunuz.</p>` : ""}` }));
export function nobetSec(i) { secilen = secilen === i ? -1 : i; window.kkPanel("odaknobeti"); }
async function ekraniTut() { try { if (!kilit || kilit.released) kilit = await navigator.wakeLock.request("screen"); } catch {} }
export function nobetBasla() {
  const t = isler()[secilen];
  secilen = -1;
  yaz(ODAK, { kalan: TAM, son: Date.now(), uyandi: 0, is: t ? { g: t.date, id: t.id, ad: t.text } : null });
  window.kkPanelKapat();
  window.yuMod("ev");
  odakGoster();
}
const dizler = () => { const r = state.config.profile === "zeynep" ? ["#f4a3c8", "#e58bb5"] : ["#8f1d2c", "#741622"]; return `<path d="M78 300Q70 96 195 90Q320 96 312 300Z" fill="${r[0]}"/><path d="M86 210Q62 236 92 262L160 250M304 210Q328 236 298 262L230 250" fill="none" stroke="${r[1]}" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 340Q24 238 130 232Q196 230 192 340ZM356 340Q366 238 260 232Q194 230 198 340Z" fill="#26304f"/>`; };
function odakIc(o) {
  const b = o.kalan <= 0;
  return `<svg class="yu-svg" viewBox="0 0 390 330" aria-hidden="true">${dizler()}${b ? kedi("luna-pati", 195, 250, 128) : o.uyanik ? kedi("luna-otur", 195, 250, 136) : kedi("luna-kivrik", 195, 254, 92, { uyku: 1 })}${b || o.uyanik ? "" : `<g class="yu-zzz" fill="#fff" font-weight="800"><text x="262" y="180" font-size="16">z</text><text x="276" y="162" font-size="21">z</text><text x="292" y="140" font-size="27">Z</text></g>`}</svg>
    <div class="od-yazi"><b id="odSaat">${b ? "Bitti!" : sureYaz(o.kalan)}</b><span>${b ? `Luna gerindi. ${o.uyandi ? `${o.uyandi} kez uyandı ama affetti.` : "Bir kez bile uyanmadı."}` : o.uyanik ? "Çıktın, Luna uyandı. Süre durdu." : escapeHtml(o.is?.ad || "Luna uyuyor, sen çalış")}</span></div>
    <div class="od-dugme">${b ? `${o.is ? `<button onclick="nobetBitir(1)">✓ İş de bitti</button>` : ""}<button onclick="nobetBitir(0)">Tamam</button>` : `${o.uyanik ? `<button onclick="nobetUyut()">Kucağıma al</button>` : ""}<button class="ikinci" onclick="nobetBitir(-1)">Bırak</button>`}</div>`;
}
const sureYaz = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
export const odakVar = () => oku(ODAK).son > 0;
export function odakGoster() {
  const o = oku(ODAK), s = sahne();
  if (!o.son) return;
  if (Date.now() - o.son > 3 * 3600000) { localStorage.removeItem(ODAK); return; }
  if (s && !el("evOdak")) s.insertAdjacentHTML("beforeend", `<div class="od" id="evOdak">${odakIc(o)}</div>`);
  if (!saat) saat = setInterval(odakTik, 1000);
  ekraniTut();
}
function odakTik() {
  const o = oku(ODAK);
  if (!o.son) { clearInterval(saat); saat = null; return; }
  if (document.hidden || o.kalan <= 0) return;
  const simdi = Date.now(), ara = simdi - o.son;
  o.son = simdi;
  // Saat sekiz saniyeden uzun durduysa uygulamadan çıkılmıştır (kilit ekranı da sayılır).
  if (ara > 8000 && !o.uyanik) { o.uyanik = 1; o.uyandi++; odakYenile(o); }
  else if (!o.uyanik) {
    o.kalan -= ara;
    if (o.kalan <= 0) {
      o.kalan = 0;
      yaz(SAYI, { gun: todayISO(), n: nobetSayisi() + 1 });
      logOlay("diger", "odak", "Odak nöbeti", "25 dk");
      odakYenile(o);
      showToast("⏳ 25 dakika doldu.", { type: "success", duration: 5000 });
      if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
    }
  }
  yaz(ODAK, o);
  if (o.kalan > 0 && el("odSaat")) el("odSaat").textContent = sureYaz(o.kalan);
}
function odakYenile(o) { const k = el("evOdak"); if (k) k.innerHTML = odakIc(o); }
export function nobetUyut() { const o = { ...oku(ODAK), uyanik: 0, son: Date.now() }; yaz(ODAK, o); odakYenile(o); ekraniTut(); }
export function nobetBitir(ne) {
  const o = oku(ODAK);
  localStorage.removeItem(ODAK);
  clearInterval(saat);
  saat = null;
  el("evOdak")?.remove();
  try { kilit?.release(); } catch {}
  if (ne === 1 && o.is) completeTaskFromHome(o.is.g, o.is.id);
  window.kkCiz();
}
