// Ses izi: aynı telefonda kimin konuştuğunu ayırt eder. Hesap telefonda yapılır, iz yalnız bu telefonda durur; buluta ve Gemini'ye gitmez.
// İz, 40 ms'lik ses parçalarının ortalaması ve dağılımıdır: perde (sesin kalınlığı) ve 12 tını sayısı. Ses kaydı saklanmaz.
import { state, escapeHtml, profileDisplayName } from "./state.js?v=9.48.10";
import { panelEkle } from "./panel.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";
import { ornekle } from "./canli.js?v=9.48.10";

const DEPO = "arslanlife_sesizi", KISILER = ["alperen", "zeynep"], N = 512, BANT = 20, EN_AZ = 12, PENCERE = 45, FARK = 0.6, YABANCI = 9;
// Temiz ses (bu telefonun seçimi): mikrofon telefonun ses işlemesi olmadan açılır. İşlenmemiş ses farklı tınladığı için izi de ayrı saklanır.
const TEMIZ = "arslanlife_temiz_ses";
export const temizSes = () => { try { return localStorage.getItem(TEMIZ) === "1"; } catch { return false; } };
export const temizSesSec = (acik) => { try { localStorage.setItem(TEMIZ, acik ? "1" : "0"); } catch {} };
export const mikKosul = () => { const v = !temizSes(); return { echoCancellation: v, noiseSuppression: v, autoGainControl: v }; };
const depo = () => DEPO + (temizSes() ? "_temiz" : "");
const oku = () => { try { return JSON.parse(localStorage.getItem(depo())) || {}; } catch { return {}; } };
export const izHazir = (iz = oku()) => KISILER.every(k => iz[k]?.m?.length);

// ---- öznitelik ----
const PEN = Float32Array.from({ length: N }, (_, i) => 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (N - 1)));
const mel = (h) => 2595 * Math.log10(1 + h / 700), hz = (m) => 700 * (10 ** (m / 2595) - 1);
const UC = Array.from({ length: BANT + 2 }, (_, i) => hz(mel(100) + (mel(7000) - mel(100)) * i / (BANT + 1)) * N / 16000);
function guc(x) {
  const re = new Float32Array(N), im = new Float32Array(N);
  for (let i = 0, j = 0; i < N; i++) { re[j] = x[i] * PEN[i]; let b = N >> 1; while (b && j & b) { j ^= b; b >>= 1; } j |= b; }
  for (let s = 2; s <= N; s <<= 1) for (let k = 0; k < s / 2; k++) {
    const a = -2 * Math.PI * k / s, c = Math.cos(a), d = Math.sin(a);
    for (let i = k; i < N; i += s) { const j = i + s / 2, r = re[j] * c - im[j] * d, q = re[j] * d + im[j] * c; re[j] = re[i] - r; im[j] = im[i] - q; re[i] += r; im[i] += q; }
  }
  return Float32Array.from({ length: N / 2 }, (_, i) => re[i] * re[i] + im[i] * im[i]);
}
// 16 kHz ses parçasından 13 sayı; ses titreşimsizse (fısıltı, gürültü, sessizlik) null.
export function izCikar(x) {
  if (x.length < 640) return null;
  let r0 = 0;
  for (const v of x) r0 += v * v;
  if (Math.sqrt(r0 / x.length) < 0.006) return null;
  let en = 0, gec = 0;
  const n = x.length - 230, d = new Float32Array(232);
  for (let g = 44; g < 232; g++) {
    let t = 0, a = 0, b = 0;
    for (let i = 0; i < n; i += 2) { t += x[i] * x[i + g]; a += x[i] * x[i]; b += x[i + g] * x[i + g]; }
    d[g] = t / (Math.sqrt(a * b) + 1e-9);
    if (d[g] > en) { en = d[g]; gec = g; }
  }
  if (en < 0.55) return null;
  // Bir üst periyodu seçmemek için yarı, üçte bir gecikmeye de bakılır.
  for (const b of [3, 2]) { const g = Math.round(gec / b); if (g >= 44 && Math.max(d[g - 1] || 0, d[g], d[g + 1]) > 0.88 * en) { gec = g; break; } }
  const p = guc(x.subarray(0, N)), l = [];
  for (let b = 1; b <= BANT; b++) {
    let t = 1e-7;
    for (let i = Math.ceil(UC[b - 1]); i < UC[b + 1]; i++) t += p[i] * (i < UC[b] ? (i - UC[b - 1]) / (UC[b] - UC[b - 1]) : (UC[b + 1] - i) / (UC[b + 1] - UC[b]));
    l.push(Math.log(t));
  }
  return [12 * Math.log2(16000 / gec / 100), ...Array.from({ length: 12 }, (_, c) => l.reduce((t, v, b) => t + v * Math.cos(Math.PI * (c + 1) * (b + 0.5) / BANT), 0) * Math.sqrt(2 / BANT))];
}
export function izOgren(l) {
  const m = l[0].map((_, i) => l.reduce((t, f) => t + f[i], 0) / l.length), v = m.map((o, i) => Math.max(i ? 0.15 : 1, l.reduce((t, f) => t + (f[i] - o) ** 2, 0) / l.length));
  const iz = { m, v, n: l.length };
  iz.puan = l.reduce((t, f) => t + puan(f, iz), 0) / l.length;
  return iz;
}
const puan = (f, iz) => -0.5 * f.reduce((t, x, i) => t + Math.min(16, (x - iz.m[i]) ** 2 / iz.v[i]) + Math.log(iz.v[i]), 0);
// Son sözün sahibi: "alperen", "zeynep" ya da emin değilse "".
export function izKim(l, iz) {
  if (l.length < EN_AZ || !izHazir(iz)) return "";
  const p = KISILER.map(k => l.reduce((t, f) => t + puan(f, iz[k]), 0) / l.length), i = p[0] > p[1] ? 0 : 1;
  return Math.abs(p[0] - p[1]) < FARK || p[i] < iz[KISILER[i]].puan - YABANCI ? "" : KISILER[i];
}
const parca = (f, hiz) => Float32Array.from(ornekle(f, hiz), v => v / 32768);

// Canlı konuşma her mikrofon parçasını buraya verir. JARVIS konuşurken gelen ses onun yankısı olabilir, sayılmaz.
export function izDinle() {
  const iz = oku(), hazir = izHazir(iz);
  let l = [], kim = "";
  return {
    hazir,
    ver(f, hiz, yanki) {
      if (!hazir) return;
      if (yanki) { l = []; return; }
      const o = izCikar(parca(f, hiz));
      if (!o) return;
      l = [...l, o].slice(-PENCERE);
      if (l.length >= EN_AZ) kim = izKim(l, iz);
    },
    kim: () => kim
  };
}

// ---- öğrenme ekranı ----
const METIN = { alperen: "Akşam eve gelince önce kedilere bakarım, sonra mutfakta bir şeyler hazırlarım. Yarın hava güzel olursa uzun bir yürüyüşe çıkalım, dönüşte de markete uğrarız.", zeynep: "Hafta sonu erken kalkıp kahvaltıyı dışarıda yapalım diyorum. Sonra belki bir sergi gezeriz, akşama da güzel bir film açar, battaniyenin altına gireriz." };
const GEREK = 130; // yaklaşık 10 saniye konuşma
let kayit = null;
const ciz = () => { if (document.getElementById("sesIziPanel")) window.kkPanel("sesizi"); };
function birak() { const k = kayit; kayit = null; k?.akis?.getTracks().forEach(t => t.stop()); k?.ses?.close().catch(() => {}); clearTimeout(k?.sure); }
export async function sesIziBasla(kim) {
  if (!KISILER.includes(kim)) return;
  if (kayit) { birak(); ciz(); return; }
  const k = kayit = { kim, l: [], ses: new (window.AudioContext || window.webkitAudioContext)() };
  ciz();
  try {
    k.ses.resume();
    k.akis = await navigator.mediaDevices.getUserMedia({ audio: mikKosul() });
    if (kayit !== k) { k.akis.getTracks().forEach(t => t.stop()); return; }
    const url = URL.createObjectURL(new Blob([`registerProcessor("iz", class extends AudioWorkletProcessor { constructor() { super(); this.f = new Float32Array(2048); this.n = 0; } process([[c]]) { if (c) for (const v of c) { this.f[this.n++] = v; if (this.n === 2048) { this.port.postMessage(this.f.slice()); this.n = 0; } } return true; } });`], { type: "text/javascript" }));
    try { await k.ses.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
    if (kayit !== k) return;
    const al = new AudioWorkletNode(k.ses, "iz");
    al.port.onmessage = ({ data }) => {
      if (kayit !== k) return;
      if (!document.getElementById("sesIziPanel")) { birak(); return; } // panel kapandıysa mikrofon da kapanır
      const o = izCikar(parca(data, k.ses.sampleRate));
      if (!o) return;
      k.l.push(o);
      const c = document.getElementById("sesIziCubuk");
      if (c) c.style.width = `${Math.min(100, k.l.length / GEREK * 100)}%`;
      if (k.l.length >= GEREK) bitti(k);
    };
    k.ses.createMediaStreamSource(k.akis).connect(al);
    k.sure = setTimeout(() => { if (kayit === k) { birak(); showToast("Yeterince ses alamadım. Biraz daha yakından ve yüksek sesle oku."); ciz(); } }, 60000);
  } catch (e) { console.warn("Ses izi:", e?.name); if (kayit === k) { birak(); showToast(e?.name === "NotAllowedError" ? "Mikrofon izni gerekli." : "Mikrofon açılamadı.", { type: "error" }); ciz(); } }
}
function bitti(k) {
  birak();
  const iz = { ...oku(), [k.kim]: izOgren(k.l) };
  // İki iz birbirinden ayırt edilemiyorsa (aynı kişi iki kez okuduysa) yenisi alınmaz.
  const es = KISILER.find(x => x !== k.kim);
  if (iz[es] && izKim(k.l, iz) !== k.kim) { showToast(`Bu ses ${profileDisplayName(es)} için öğrendiğim sese çok benziyor. ${profileDisplayName(k.kim)} okusun.`, { type: "error", duration: 6000 }); ciz(); return; }
  try { localStorage.setItem(depo(), JSON.stringify(iz)); } catch {}
  showToast(izHazir(iz) ? "👥 Artık ikinizi ayırt ediyorum." : `${profileDisplayName(k.kim)} tamam, sıra ${profileDisplayName(es)} için.`, { type: "success" });
  ciz();
}
export function sesIziSil() { birak(); try { localStorage.removeItem(DEPO); localStorage.removeItem(`${DEPO}_temiz`); } catch {} showToast("Ses izleri silindi."); ciz(); }
panelEkle("sesizi", () => {
  const iz = oku();
  return { ad: "👥 Seslerimizi tanı", ic: `<div id="sesIziPanel"><p class="eh-soz">Aynı telefondan ikiniz de konuşunca kimin konuştuğunu bileyim. Herkes kendi metnini bir kez okusun, on saniye yeter.</p>
    ${KISILER.map(k => `<div class="jk-adim"><b>${escapeHtml(profileDisplayName(k))}</b> <small style="display:inline;">${iz[k] ? "✓ öğrendim" : "henüz tanımıyorum"}</small>${kayit?.kim === k ? `<p style="font-size:18px;line-height:1.5;">${METIN[k]}</p><div class="jv-cubuk"><i id="sesIziCubuk" style="width:${Math.min(100, kayit.l.length / GEREK * 100)}%"></i></div>` : ""}<div class="chip-wrap" style="margin-top:9px;"><button class="kk-d ${iz[k] || kayit?.kim === k ? "" : "dolu"}" ${kayit && kayit.kim !== k ? "disabled" : ""} onclick="sesIziBasla('${k}')">${kayit?.kim === k ? "Vazgeç" : iz[k] ? "Yeniden öğret" : "🎙️ Başla"}</button></div></div>`).join("")}
    <p class="eh-soz" style="margin-top:12px;">Ses kaydı saklanmaz. Yalnız sesin kalınlığını ve tınısını anlatan birkaç sayı bu telefonda kalır. Emin olmadığımda “kim söyledi?” diye sorarım.</p>
    ${iz.alperen || iz.zeynep ? `<button class="kk-d" onclick="sesIziSil()">Ses izlerini sil</button>` : ""}</div>` };
});
