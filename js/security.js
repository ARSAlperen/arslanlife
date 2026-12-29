import { state, saveLocal } from "./state.js?v=9.48.10";
import { showToast } from "./ui.js?v=9.48.10";

let pinBuffer = "";
let isUnlocked = false;
let hiddenAt = 0;
let acilinca = null;

// Kilit alanı "ozel" ise uygulama açık kalır; özel bölümler kilit açılana dek içerik göstermez.
const kilitVar = () => Boolean(state.security.lockEnabled && state.security.pinHash);
const yalnizOzel = () => state.security.alan === "ozel";
export const ozelKapali = () => kilitVar() && yalnizOzel() && !isUnlocked;
export const ozelKilitHtml = (ad) => `<div class="card oz-kilit"><b>🔒 ${ad} kilitli</b><button class="btn btn-sm btn-purple" onclick="ozelAc()">Kilidi aç</button></div>`;
export function ozelAc(sonra) { if (!ozelKapali()) { sonra?.(); return; } acilinca = sonra || null; showLockScreen(true); }
export function kilitVazgec() { acilinca = null; pinBuffer = ""; document.getElementById("lockScreen")?.classList.add("hidden"); }
export function setLockAlan(a) { state.security.alan = a === "ozel" ? "ozel" : "hepsi"; saveLocal(); }
const kilitDegisti = () => document.dispatchEvent(new Event("arslan:kilit"));

function bufToBase64Url(buf) {
  const bytes = new Uint8Array(buf);
  let str = "";
  bytes.forEach(b => str += String.fromCharCode(b));
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBuf(str) {
  const pad = "=".repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

async function hashPin(pin) {
  const data = new TextEncoder().encode("arslanlife_pin_v3:" + pin);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return bufToBase64Url(digest);
}

export function isWebAuthnSupported() {
  return !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
}

async function registerFaceId() {
  if (!isWebAuthnSupported()) {
    throw new Error("Bu tarayıcı/bağlantı Face ID (WebAuthn) desteklemiyor. HTTPS üzerinde iPhone Safari kullanın.");
  }
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const userId = crypto.getRandomValues(new Uint8Array(16));
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: "ArslanLife", id: window.location.hostname },
      user: {
        id: userId,
        name: state.config.profile || "alperen",
        displayName: state.config.profile === "zeynep" ? "Zeynep" : "Alperen"
      },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "required",
        residentKey: "preferred"
      },
      timeout: 60000
    }
  });
  if (!cred || !cred.rawId) throw new Error("Face ID kaydı tamamlanamadı.");
  state.security.credentialId = bufToBase64Url(cred.rawId);
  state.security.faceIdEnabled = true;
  state.security.lockEnabled = true;
  saveLocal();
  return true;
}

async function verifyFaceId() {
  if (!state.security.faceIdEnabled || !state.security.credentialId || !isWebAuthnSupported()) return false;
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      rpId: window.location.hostname,
      allowCredentials: [{ type: "public-key", id: base64UrlToBuf(state.security.credentialId) }],
      userVerification: "required",
      timeout: 60000
    }
  });
  return !!(assertion && assertion.rawId);
}

export async function setupSecurityLock(pin, enableFaceId) {
  if (!/^\d{4}$/.test(pin)) {
    showToast("Lütfen yedek şifre olarak 4 rakamlı bir PIN girin.", { type: "error" });
    return false;
  }
  state.security.pinHash = await hashPin(pin);
  state.security.lockEnabled = true;
  if (enableFaceId) {
    try { await registerFaceId(); }
    catch (e) {
      state.security.faceIdEnabled = false;
      saveLocal();
      showToast("Face ID kurulamadı; sadece 4 haneli PIN kilidi aktif edildi.", { duration: 4000 });
      return true;
    }
  } else {
    state.security.faceIdEnabled = false;
  }
  saveLocal();
  isUnlocked = true;
  return true;
}

export function disableSecurityLock() {
  state.security.lockEnabled = false;
  state.security.faceIdEnabled = false;
  state.security.credentialId = "";
  state.security.pinHash = "";
  yanlisSifirla();
  hideLockScreen();
}

// Kilit süresi: başka uygulamaya geçtikten kaç saniye sonra kilitlenir.
export const KILIT_SURELERI = [[0, "Hemen"], [15, "15 sn"], [60, "1 dk"], [300, "5 dk"], [900, "15 dk"]];
export function setLockDelay(sn) {
  state.security.lockDelay = Number(sn) || 0;
  saveLocal();
}

// Beşinci yanlıştan sonra bekleme başlar ve her yanlışta uzar. Uygulama kapatılıp açılsa da sürer.
const BEKLEME_SN = [30, 60, 300, 900];
const kalanBekleme = () => Math.max(0, Math.ceil(((state.security.kilitBitis || 0) - Date.now()) / 1000));
const sureYaz = (sn) => sn >= 60 ? `${Math.ceil(sn / 60)} dakika` : `${sn} saniye`;
function yanlisYaz() {
  const n = state.security.yanlis = (state.security.yanlis || 0) + 1;
  if (n >= 5) state.security.kilitBitis = Date.now() + BEKLEME_SN[Math.min(n - 5, BEKLEME_SN.length - 1)] * 1000;
  saveLocal();
}
function yanlisSifirla() {
  state.security.yanlis = 0;
  state.security.kilitBitis = 0;
  saveLocal();
}
async function pinDene(pin) {
  if (kalanBekleme()) return false;
  const ok = await hashPin(pin) === state.security.pinHash;
  if (ok) yanlisSifirla(); else yanlisYaz();
  return ok;
}

// PIN gizli yazılır: tarayıcının soru kutusu rakamları açık gösteriyordu. Vazgeçilirse null.
function pinSor(baslik) {
  return new Promise((bitti) => {
    const kat = document.createElement("div"), bitir = (v) => { kat.remove(); bitti(v); };
    kat.className = "modal-backdrop";
    kat.style.cssText = "z-index:400;align-items:center;";
    kat.innerHTML = `<form class="modal" style="max-width:320px;border-radius:22px;padding:20px;text-align:center;"><div style="font-weight:700;margin-bottom:12px;">🔒 ${baslik}</div><input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="PIN" style="text-align:center;font-size:26px;letter-spacing:12px;" /><div class="row" style="gap:8px;margin-top:14px;"><button type="button" class="btn btn-sm btn-ghost" style="flex:1;">Vazgeç</button><button type="submit" class="btn btn-sm btn-green" style="flex:1;">Tamam</button></div></form>`;
    const kutu = kat.querySelector("input");
    kat.querySelector("form").onsubmit = (e) => { e.preventDefault(); bitir(kutu.value); };
    kat.querySelector("button[type=button]").onclick = () => bitir(null);
    kat.onclick = (e) => { if (e.target === kat) bitir(null); };
    kutu.oninput = () => { if (kutu.value.length === 4) bitir(kutu.value); };
    document.body.append(kat);
    kutu.focus();
  });
}

// Kilidi kaldırmadan önce sahibi olduğunu gösterir: önce Face ID, olmazsa PIN.
export async function kimlikDogrula() {
  if (!state.security.lockEnabled || !state.security.pinHash) return true;
  if (state.security.faceIdEnabled && state.security.credentialId && isWebAuthnSupported()) {
    try { if (await verifyFaceId()) return true; } catch {}
  }
  if (kalanBekleme()) { showToast(`Çok fazla yanlış deneme. ${sureYaz(kalanBekleme())} sonra tekrar dene.`, { type: "error", duration: 4000 }); return false; }
  const pin = await pinSor("Kilidi kaldırmak için PIN'ini yaz");
  if (pin === null) return false;
  if (await pinDene(pin.trim())) return true;
  showToast("PIN yanlış, kilit yerinde kaldı.", { type: "error" });
  return false;
}

function renderPinDots(isError = false) {
  const wrap = document.getElementById("lockPinDots");
  if (!wrap) return;
  wrap.innerHTML = [0, 1, 2, 3].map(i => {
    const cls = isError ? "pin-dot error" : (i < pinBuffer.length ? "pin-dot filled" : "pin-dot");
    return `<span class="${cls}"></span>`;
  }).join("");
}

function setLockStatus(msg, isErr = false) {
  const el = document.getElementById("lockStatus");
  if (!el) return;
  el.textContent = msg;
  el.style.color = isErr ? "#fda4af" : "#9ca3af";
}

export function showLockScreen(autoFaceId = true) {
  if (!state.security.lockEnabled || !state.security.pinHash) return;
  isUnlocked = false;
  pinBuffer = "";
  const screen = document.getElementById("lockScreen");
  const faceBtn = document.getElementById("lockFaceIdBtn");
  if (!screen) return;
  screen.classList.remove("hidden");
  document.getElementById("lockVazgec")?.classList.toggle("hidden", !yalnizOzel());
  kilitDegisti();
  const canFace = state.security.faceIdEnabled && state.security.credentialId && isWebAuthnSupported();
  if (faceBtn) faceBtn.classList.toggle("hidden", !canFace);
  renderPinDots();
  setLockStatus(canFace ? "Face ID ile doğrulayın veya PIN girin" : "4 haneli PIN kodunuzu girin");
  beklemeSay();
  if (autoFaceId && canFace) setTimeout(() => { triggerFaceIdUnlock(); }, 250);
}

export function hideLockScreen() {
  isUnlocked = true;
  pinBuffer = "";
  const screen = document.getElementById("lockScreen");
  if (screen) screen.classList.add("hidden");
  const f = acilinca;
  acilinca = null;
  kilitDegisti();
  f?.();
}

export async function triggerFaceIdUnlock() {
  try {
    setLockStatus("Face ID doğrulanıyor...");
    const ok = await verifyFaceId();
    if (ok) hideLockScreen();
    else setLockStatus("Doğrulanamadı. PIN ile açabilirsiniz.", true);
  } catch {
    setLockStatus("Face ID iptal edildi. PIN girebilirsiniz.");
  }
}

let beklemeSayaci = null;
function beklemeSay() {
  clearInterval(beklemeSayaci);
  if (!kalanBekleme()) return false;
  const yaz = () => {
    const sn = kalanBekleme();
    if (sn && !isUnlocked) { setLockStatus(`Çok fazla yanlış deneme. ${sureYaz(sn)} sonra tekrar dene.`, true); return; }
    clearInterval(beklemeSayaci);
    if (!isUnlocked) setLockStatus("4 haneli PIN kodunuzu girin");
  };
  yaz();
  beklemeSayaci = setInterval(yaz, 1000);
  return true;
}

export async function lockKeyPress(digit) {
  if (kalanBekleme()) return;
  if (digit === "del") { pinBuffer = pinBuffer.slice(0, -1); renderPinDots(); return; }
  if (pinBuffer.length >= 4) return;
  pinBuffer += String(digit);
  renderPinDots();
  if (pinBuffer.length === 4) {
    if (await pinDene(pinBuffer)) hideLockScreen();
    else {
      renderPinDots(true);
      if (!beklemeSay()) setLockStatus("Hatalı PIN, tekrar deneyin.", true);
      setTimeout(() => { pinBuffer = ""; renderPinDots(false); }, 450);
    }
  }
}

export function initSecurityListeners() {
  if (!kilitVar()) isUnlocked = true;
  else if (!yalnizOzel()) showLockScreen(true);
  const perde = (ac) => document.getElementById("gizlilikPerdesi")?.classList.toggle("hidden", !ac);
  document.addEventListener("visibilitychange", () => {
    if (!state.security.lockEnabled || !state.security.pinHash) return;
    // Uygulama geçiş ekranında içerik görünmesin diye arkaya geçerken perde iner.
    if (document.hidden) { hiddenAt = Date.now(); perde(true); return; }
    if (state.security.lockOnHide && isUnlocked && hiddenAt && Date.now() - hiddenAt >= (state.security.lockDelay ?? 15) * 1000) {
      if (yalnizOzel()) { isUnlocked = false; kilitDegisti(); } else showLockScreen(true);
    }
    perde(false);
  });
  window.addEventListener("pagehide", () => { if (state.security.lockEnabled && state.security.pinHash) perde(true); });
  window.addEventListener("pageshow", () => perde(false));
}
