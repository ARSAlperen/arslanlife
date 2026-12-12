import { state, saveLocal } from "./state.js";

let pinBuffer = "";
let isUnlocked = false;
let hiddenAt = 0;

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

export async function registerFaceId() {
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
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 }
      ],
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

export async function verifyFaceId() {
  if (!state.security.faceIdEnabled || !state.security.credentialId || !isWebAuthnSupported()) {
    return false;
  }
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      rpId: window.location.hostname,
      allowCredentials: [{
        type: "public-key",
        id: base64UrlToBuf(state.security.credentialId)
      }],
      userVerification: "required",
      timeout: 60000
    }
  });
  return !!(assertion && assertion.rawId);
}

export async function setupSecurityLock(pin, enableFaceId) {
  if (!/^\d{4}$/.test(pin)) {
    alert("Lütfen yedek şifre olarak 4 rakamlı bir PIN girin.");
    return false;
  }
  state.security.pinHash = await hashPin(pin);
  state.security.lockEnabled = true;
  if (enableFaceId) {
    try {
      await registerFaceId();
    } catch (e) {
      state.security.faceIdEnabled = false;
      saveLocal();
      alert("Face ID kurulamadı (" + (e.message || "iptal edildi") + "). Sadece 4 haneli PIN kilidi aktif edildi.");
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
  saveLocal();
  hideLockScreen();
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
  const canFace = state.security.faceIdEnabled && state.security.credentialId && isWebAuthnSupported();
  if (faceBtn) faceBtn.classList.toggle("hidden", !canFace);
  renderPinDots();
  setLockStatus(canFace ? "Face ID ile doğrulayın veya PIN girin" : "4 haneli PIN kodunuzu girin");
  if (autoFaceId && canFace) {
    setTimeout(() => { triggerFaceIdUnlock(); }, 250);
  }
}

export function hideLockScreen() {
  isUnlocked = true;
  pinBuffer = "";
  const screen = document.getElementById("lockScreen");
  if (screen) screen.classList.add("hidden");
}

export async function triggerFaceIdUnlock() {
  try {
    setLockStatus("Face ID doğrulanıyor...");
    const ok = await verifyFaceId();
    if (ok) {
      hideLockScreen();
    } else {
      setLockStatus("Doğrulanamadı. PIN ile açabilirsiniz.", true);
    }
  } catch {
    setLockStatus("Face ID iptal edildi. PIN girebilirsiniz.");
  }
}

export async function lockKeyPress(digit) {
  if (digit === "del") {
    pinBuffer = pinBuffer.slice(0, -1);
    renderPinDots();
    return;
  }
  if (pinBuffer.length >= 4) return;
  pinBuffer += String(digit);
  renderPinDots();

  if (pinBuffer.length === 4) {
    const h = await hashPin(pinBuffer);
    if (h === state.security.pinHash) {
      hideLockScreen();
    } else {
      renderPinDots(true);
      setLockStatus("Hatalı PIN, tekrar deneyin.", true);
      setTimeout(() => {
        pinBuffer = "";
        renderPinDots(false);
      }, 450);
    }
  }
}

export function initSecurityListeners() {
  if (state.security.lockEnabled && state.security.pinHash) {
    showLockScreen(true);
  } else {
    isUnlocked = true;
  }

  document.addEventListener("visibilitychange", () => {
    if (!state.security.lockEnabled || !state.security.lockOnHide) return;
    if (document.hidden) {
      hiddenAt = Date.now();
    } else if (isUnlocked && hiddenAt && (Date.now() - hiddenAt > 15000)) {
      showLockScreen(true);
    }
  });
}
