let toastTimer = null;
let currentUndoFn = null;

export function showToast(message, opts = {}) {
  const { type = "info", duration = 2800, undoLabel = "", onUndo = null } = opts;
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
