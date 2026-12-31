// Akış videolarının süre çubuğu: geçen ve toplam süre, sürükleyerek sarma, durdur ve sürdür.
// YouTube oynatıcısıyla enablejsapi mesajlarıyla konuşur; oynatıcı ancak "listening" selamından sonra süreyi bildirir.
const KAYNAK = /^https:\/\/www\.youtube(-nocookie)?\.com$/;
let v = null; // { f: iframe, el: çubuk, sure, an, calar, tut, selam, video }
// Bu telefonda oynamayan videolar (telif, gömme yasağı, silinmiş): bir kez öğrenilince bir daha gösterilmez.
const BOZUK = "arslanlife_akis_video_bozuk";
const bozuklar = new Set((() => { try { return JSON.parse(localStorage.getItem(BOZUK)) || []; } catch { return []; } })());
export const videoBozuk = (id) => bozuklar.has(id);
const HATA = new Set([2, 5, 100, 101, 150, 153]), KALICI = new Set([100, 101, 150]);
function hataVer(kod) {
  const { video, el } = v;
  bozuklar.add(video); // 2, 5 ve 153 geçici olabilir: yalnız bu açılışta gizlenir
  if (KALICI.has(kod)) try { const l = JSON.parse(localStorage.getItem(BOZUK)) || []; localStorage.setItem(BOZUK, JSON.stringify([...l.filter(x => x !== video), video].slice(-200))); } catch {}
  cubukSok();
  el.dispatchEvent(new CustomEvent("akis-video-yok", { bubbles: true, detail: video }));
}

export const sureYaz = (s) => `${s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, "0")}` : Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const komut = (f, func, args = []) => f?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
// Spor koçu ses oturumunu "ambient" bırakır; iPhone Sessiz moddayken video da duyulmaz. Sesi açılan videoda "playback" olur.
let oturumBizde = false;
export function videoSesi(acik) {
  if (!navigator.audioSession || (!acik && !oturumBizde)) return;
  try { navigator.audioSession.type = acik ? "playback" : "auto"; oturumBizde = acik; } catch {}
}
export const cubukHtml = () => `<div class="ai-cubuk" data-akis-no-dbl="1" onclick="event.stopPropagation()"><button onclick="akisDurdur()" aria-label="Durdur">${simge(true)}</button><span>0:00</span><div class="ai-ray" role="slider" tabindex="0" aria-label="Videoda ileri geri sar" aria-valuemin="0"><i></i></div><span>0:00</span></div>`;
function simge(calar) { return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${calar ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M7 4.5v15L20 12z"}"/></svg>`; }

function ciz() {
  if (!v) return;
  const oran = v.sure ? Math.min(1, v.an / v.sure) : 0, [gecen, top] = v.el.querySelectorAll("span"), ray = v.el.querySelector(".ai-ray");
  gecen.textContent = sureYaz(v.an); top.textContent = sureYaz(v.sure);
  ray.style.setProperty("--dolu", `${(oran * 100).toFixed(2)}%`);
  ray.setAttribute("aria-valuemax", Math.round(v.sure)); ray.setAttribute("aria-valuenow", Math.round(v.an)); ray.setAttribute("aria-valuetext", `${sureYaz(v.an)}, toplam ${sureYaz(v.sure)}`);
  v.el.classList.toggle("hazir", v.sure > 0);
}
function calarYaz(calar) {
  if (v.calar === calar) return;
  v.calar = calar;
  const d = v.el.querySelector("button");
  d.innerHTML = simge(calar); d.setAttribute("aria-label", calar ? "Durdur" : "Sürdür");
}
function sar(s, bitti) {
  v.an = Math.max(0, Math.min(v.sure - 0.3, s)); v.sardi = Date.now();
  komut(v.f, "seekTo", [v.an, bitti]); ciz();
}

// Açık olan video bu ise o saniyeye sarar ve sürdürür; değilse false.
export function cubukGit(video, saniye) {
  if (v?.video !== video || !v.sure) return false;
  sar(saniye, true); komut(v.f, "playVideo"); calarYaz(true);
  return true;
}

export function cubukKur(kart) {
  cubukSok();
  const f = kart.querySelector("iframe"), el = kart.querySelector(".ai-cubuk");
  if (!f || !el) return;
  v = { f, el, kart, sure: 0, an: 0, calar: true, tut: false, sardi: 0, selam: 0, bekle: 0, basladi: false, video: (f.src.match(/embed\/([\w-]{11})/) || [])[1] };
  const buna = v, selamla = () => { f.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*"); komut(f, "addEventListener", ["onError"]); komut(f, "addEventListener", ["onStateChange"]); };
  v.selam = setInterval(() => { if (buna.sure || !f.isConnected) clearInterval(buna.selam); else selamla(); }, 400);
  v.bekle = setTimeout(() => { if (v === buna && !buna.basladi && f.isConnected) { komut(f, "playVideo"); kart.classList.add("elle-baslat"); calarYaz(false); } }, 1200);
  const ray = el.querySelector(".ai-ray"), yer = (o) => { const k = ray.getBoundingClientRect(); return Math.max(0, Math.min(1, (o.clientX - k.left) / k.width)) * v.sure; };
  let son = 0;
  ray.onpointerdown = (o) => { if (!v?.sure) return; o.preventDefault(); ray.setPointerCapture?.(o.pointerId); v.tut = true; el.classList.add("tut"); sar(yer(o), false); };
  ray.onpointermove = (o) => {
    if (!v?.tut) return;
    v.an = yer(o); ciz();
    if (Date.now() - son > 250) { son = Date.now(); sar(v.an, false); }
  };
  const birak = (o) => { if (!v?.tut) return; v.tut = false; el.classList.remove("tut"); sar(o.type === "pointercancel" ? v.an : yer(o), true); };
  ray.onpointerup = birak; ray.onpointercancel = birak;
  ray.onkeydown = (o) => { const y = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[o.key]; if (y && v?.sure) { o.preventDefault(); o.stopPropagation(); sar(v.an + y, true); } };
  calarYaz(true); ciz();
}
export function cubukSok() {
  videoSesi(false);
  if (!v) return;
  clearInterval(v.selam); clearTimeout(v.bekle); v.kart?.classList.remove("elle-baslat"); v.sure = v.an = 0; v.el.classList.remove("tut"); ciz(); calarYaz(true); v = null;
}
export function akisDurdur() {
  if (!v) return;
  const calar = !v.calar;
  komut(v.f, calar ? "playVideo" : "pauseVideo"); calarYaz(calar);
  v.el.dispatchEvent(new CustomEvent("akis-calar", { bubbles: true, detail: calar }));
}
window.addEventListener("message", (o) => {
  if (!v || o.source !== v.f.contentWindow || !KAYNAK.test(o.origin)) return;
  let m; try { m = typeof o.data === "string" ? JSON.parse(o.data) : o.data; } catch { return; }
  const kod = Number(m?.event === "onError" ? m.info?.errorCode ?? m.info : m?.info?.videoData?.errorCode ?? m?.info?.errorCode);
  if (HATA.has(kod)) { hataVer(kod); return; }
  const b = m?.info;
  if (!b || typeof b !== "object") return;
  if (b.duration > 0) v.sure = b.duration;
  // Sardıktan hemen sonra gelen eski konum çubuğu geri sıçratmasın
  if (Number.isFinite(b.currentTime) && !v.tut && Date.now() - v.sardi > 600) v.an = b.currentTime;
  const durum = m?.event === "onStateChange" ? Number(m.info) : b.playerState;
  if (durum === 1) {
    const elle = v.kart?.classList.contains("elle-baslat");
    v.basladi = true; clearTimeout(v.bekle); v.kart?.classList.remove("elle-baslat"); calarYaz(true);
    if (elle && v.kart?.classList.contains("izliyor")) {
      komut(v.f, "unMute"); komut(v.f, "setVolume", [100]);
      v.kart.classList.add("sesli"); videoSesi(true);
      const sb = v.kart.querySelector(".ai-mini-is button");
      if (sb) sb.textContent = "Sesi kapat";
    }
  }
  else if (durum === 2) calarYaz(false);
  else if (!v.basladi && b.duration > 0 && (durum === -1 || durum === 5)) { v.kart?.classList.add("elle-baslat"); calarYaz(false); }
  if (typeof b.muted === "boolean" && v.kart?.classList.contains("izliyor")) {
    v.kart.classList.toggle("sesli", !b.muted); videoSesi(!b.muted);
    const sb = v.kart.querySelector(".ai-mini-is button");
    if (sb) sb.textContent = b.muted ? "Sesi aç" : "Sesi kapat";
  }
  if (!v.tut) ciz();
});
