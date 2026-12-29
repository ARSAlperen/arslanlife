let toastTimer = null;
let currentUndoFn = null;

// prompt() yerine: uzun yazı da okunur, yanlışlıkla silinmez. Vazgeçilirse null döner.
export function yaziSor(baslik, deger = "") {
  return new Promise((tamam) => {
    const k = document.createElement("div");
    k.className = "modal-backdrop";
    k.style.zIndex = 10000;
    k.innerHTML = `<div class="modal"><b></b><textarea rows="5" style="width:100%;margin:10px 0;font-size:16px;"></textarea><div class="row" style="gap:8px;justify-content:flex-end;"><button type="button" class="btn btn-sm btn-ghost">Vazgeç</button><button type="button" class="btn btn-sm btn-green">Kaydet</button></div></div>`;
    k.querySelector("b").textContent = baslik;
    const alan = k.querySelector("textarea"), [yok, evet] = k.querySelectorAll("button");
    alan.value = deger;
    const bitir = (v) => { k.remove(); tamam(v); };
    yok.onclick = () => bitir(null);
    evet.onclick = () => bitir(alan.value);
    document.body.appendChild(k);
    alan.focus();
  });
}

export function showToast(message, opts = {}) {
  const onUndo = opts.onUndo || opts.undo || null;
  const { type = "info", undoLabel = opts.undo ? "Geri al" : "" } = opts;
  const duration = opts.duration || (onUndo ? 5000 : 2800);
  const el = document.getElementById("toastBar");
  if (!el) return;

  clearTimeout(toastTimer);
  currentUndoFn = onUndo || null;

  el.className = "toast-bar show";
  if (type === "success") el.classList.add("toast-success");
  else if (type === "error") el.classList.add("toast-error");

  const safeMsg = String(message ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  el.innerHTML = `
    <span class="toast-msg">${safeMsg}</span>
    ${undoLabel && onUndo ? `<button class="toast-undo-btn" onclick="triggerToastUndo()">${undoLabel}</button>` : ""}`;

  toastTimer = setTimeout(() => {
    el.classList.remove("show");
    currentUndoFn = null;
  }, duration);
}

export function triggerToastUndo() {
  if (typeof currentUndoFn === "function") {
    const fn = currentUndoFn;
    currentUndoFn = null;
    clearTimeout(toastTimer);
    const el = document.getElementById("toastBar");
    if (el) el.classList.remove("show");
    fn();
  }
}

export async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    // Başlık gelip gövde yarıda kalabilir (telefon kilitlenince sık olur): okuma da aynı süreyle sınırlı.
    ["json", "text", "blob", "arrayBuffer"].forEach(ad => {
      const oku = res[ad]?.bind(res);
      if (oku) res[ad] = () => {
        let t;
        return Promise.race([oku(), new Promise((_, no) => { t = setTimeout(() => { no(new Error("İstek zaman aşımına uğradı. İnternet bağlantını kontrol et.")); controller.abort(); }, timeoutMs); })]).finally(() => clearTimeout(t));
      };
    });
    return res;
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw new Error("İstek zaman aşımına uğradı. İnternet bağlantını kontrol et.");
    }
    throw err;
  } finally {
    clearTimeout(id);
  }
}

export function shareViaWhatsApp(text) {
  const clean = String(text || "").trim();
  if (!clean) return;
  const url = `https://wa.me/?text=${encodeURIComponent(clean)}`;
  const win = window.open(url, "_blank");
  if (!win) {
    window.location.href = url;
  }
}

export const WA_ICON_SVG = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" style="display:block;"><path d="M12 2.2A9.75 9.75 0 0 0 3.53 16.8L2.2 21.8l5.14-1.31A9.78 9.78 0 1 0 12 2.2Z" fill="#25D366"/><path d="M16.65 14.37c-.24-.12-1.42-.7-1.64-.78-.22-.08-.38-.12-.54.12-.16.24-.62.78-.76.94-.14.16-.28.18-.52.06-.24-.12-1.01-.37-1.93-1.19-.71-.63-1.2-1.42-1.34-1.66-.14-.24-.01-.37.1-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.2-.47-.4-.4-.54-.41h-.46c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2 0 1.18.86 2.32.98 2.48.12.16 1.7 2.59 4.11 3.63.57.25 1.02.4 1.37.51.58.18 1.1.16 1.52.1.46-.07 1.42-.58 1.62-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28Z" fill="#ffffff"/></svg>`;


// ================= UNIVERSAL DOM INPUT PRESERVER =================
// Türkçe büyük/küçük harf ve aksan farkını yok sayan karşılaştırma metni: "MİGROS" ve "migros" aynı olur.
export function sadeYazi(s) {
  return String(s || "").toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").replace(/[^a-z0-9]+/g, " ").trim();
}

// "15.000", "1.250,50", "1,234.50" ve "₺ 185" yazımlarını okur. Sayı değilse ya da sıfırsa null.
export function parseTrNumber(raw) {
  if (raw == null) return null;
  let s = String(raw).trim().replace(/[₺TLtl\s]/g, "");
  if (!s) return null;
  const neg = s.startsWith("-") || s.startsWith("(");
  s = s.replace(/[()+]/g, "").replace(/^-/, "");
  if (!/^[\d.,]+$/.test(s)) return null;
  if (s.includes(".") && s.includes(",")) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (s.includes(",")) {
    const parts = s.split(",");
    if (parts[parts.length - 1].length <= 2) s = s.replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (s.includes(".")) {
    const parts = s.split(".");
    if (parts[parts.length - 1].length === 3) s = s.replace(/\./g, "");
  }
  const val = parseFloat(s);
  if (Number.isNaN(val) || val === 0) return null;
  return neg ? -val : val;
}
// Kutuya yazılan hedef ya da sınır: boş ve sıfır "kaldır" demektir (0), okunamayan yazı null döner.
export function tutarOku(ham) {
  const s = String(ham ?? "").trim();
  if (!s || /^0+([.,]0+)?$/.test(s)) return 0;
  const n = parseTrNumber(s);
  return n > 0 ? Math.round(n) : null;
}

// Arama kutusuna yazarken ekran yeniden çizilir: imleç yerinde, klavye açık kalsın.
export function odakKoruyarak(ciz) {
  const eski = document.activeElement, ara = eski?.tagName === "INPUT" ? eski.getAttribute("oninput") : "";
  const bas = ara ? eski.selectionStart : null, son = ara ? eski.selectionEnd : null;
  ciz();
  if (!ara || eski.isConnected) return;
  const yeni = [...document.querySelectorAll("input[oninput]")].find(x => x.getAttribute("oninput") === ara);
  if (!yeni) return;
  yeni.focus({ preventScroll: true });
  try { yeni.setSelectionRange(bas ?? yeni.value.length, son ?? yeni.value.length); } catch {}
}

export function preserveInputsDuring(containerEl, renderFn) {
  if (!containerEl) { renderFn(); return; }
  const saved = [];
  const activeId = document.activeElement && document.activeElement.id ? document.activeElement.id : null;
  let selStart = null, selEnd = null;
  try {
    if (activeId && typeof document.activeElement.selectionStart === "number") {
      selStart = document.activeElement.selectionStart;
      selEnd = document.activeElement.selectionEnd;
    }
  } catch {}
  containerEl.querySelectorAll("input[id], textarea[id]").forEach(el => {
    const t = (el.type || "text").toLowerCase();
    if (["file", "checkbox", "radio", "date", "month", "hidden", "button", "submit"].includes(t)) return;
    if (el.value !== "") {
      saved.push({ id: el.id, value: el.value });
    }
  });
  renderFn();
  saved.forEach(item => {
    const nextEl = document.getElementById(item.id);
    if (nextEl && containerEl.contains(nextEl) && nextEl.value === "") {
      nextEl.value = item.value;
    }
  });
  if (activeId) {
    const focusEl = document.getElementById(activeId);
    if (focusEl && containerEl.contains(focusEl)) {
      try {
        focusEl.focus({ preventScroll: true });
        if (selStart !== null && typeof focusEl.setSelectionRange === "function") {
          focusEl.setSelectionRange(selStart, selEnd ?? selStart);
        }
      } catch {}
    }
  }
}

// Seçilen fotoğrafı küçültüp yapay zekâya gidecek JPEG (base64) hâline getirir.
export function fotoKucult(file, enBuyuk = 1280) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); no(new Error("Fotoğraf açılamadı.")); };
    img.onload = () => {
      const o = Math.min(1, enBuyuk / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * o);
      c.height = Math.round(img.height * o);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL("image/jpeg", 0.8).split(",")[1]);
    };
    img.src = url;
  });
}

// Merkezi dokunsal geri bildirim (Haptic — 100/#95)
const HAPTIC_KEY = "arslanlife_haptic";
export function hapticAcik() {
  try { return localStorage.getItem(HAPTIC_KEY) !== "0"; } catch { return true; }
}
export function hapticAyarla(acik) {
  try { localStorage.setItem(HAPTIC_KEY, acik ? "1" : "0"); } catch {}
  if (acik) haptic("light");
  showToast(acik ? "Dokunsal geri bildirim açıldı." : "Dokunsal geri bildirim kapatıldı.");
}
export function haptic(tur = "light") {
  if (!hapticAcik()) return;
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      const desen = tur === "success" ? [14, 30, 20] : tur === "warn" ? [28, 36, 28] : 12;
      navigator.vibrate(desen);
    }
  } catch {}
}
