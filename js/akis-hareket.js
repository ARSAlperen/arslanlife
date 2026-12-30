// Gazete satırında hareketler: basılı tutunca hızlı menü, sola kaydırınca sakla, sağa kaydırınca okundu. Ne yapılacağını akis.js söyler.
const BASILI = 450, ESIK = 80;
let is = null, yut = 0; // yut: hareketten sonra gelen dokunuş haberi açmasın

export function yatayHareket(dx, dy) { return Math.abs(dx) < ESIK || Math.abs(dy) > Math.abs(dx) * 0.6 ? "" : dx < 0 ? "sakla" : "okundu"; }

export function hareketBagla({ menu, sakla, okundu }) {
  const bitir = () => { if (!is) return; clearTimeout(is.saat); is.el.style.transform = ""; is.el.removeAttribute("data-yon"); is = null; };
  document.addEventListener("pointerdown", (e) => {
    const el = e.target.closest?.("[data-gz]");
    bitir();
    if (!el || !e.isPrimary || e.target.closest(".gz-dosya")) return;
    is = { el, id: el.dataset.gz, x: e.clientX, y: e.clientY, dx: 0, dy: 0, saat: setTimeout(() => { const id = is?.id; if (!id) return; yut = Date.now() + 700; bitir(); menu(id); }, BASILI) };
  }, { passive: true });
  document.addEventListener("pointermove", (e) => {
    if (!is) return;
    is.dx = e.clientX - is.x; is.dy = e.clientY - is.y;
    if (Math.hypot(is.dx, is.dy) > 10) clearTimeout(is.saat);
    if (Math.abs(is.dx) > 20 && Math.abs(is.dx) > Math.abs(is.dy)) { is.el.style.transform = `translateX(${Math.max(-120, Math.min(120, is.dx))}px)`; is.el.dataset.yon = is.dx < 0 ? "sakla" : "okundu"; }
  }, { passive: true });
  document.addEventListener("pointerup", () => {
    if (!is) return;
    const { id, dx, dy } = is, ne = yatayHareket(dx, dy);
    if (Math.abs(dx) > 20) yut = Date.now() + 400;
    bitir();
    if (ne === "sakla") sakla(id); else if (ne === "okundu") okundu(id);
  }, { passive: true });
  document.addEventListener("pointercancel", bitir, { passive: true });
  document.addEventListener("click", (e) => { if (Date.now() < yut && e.target.closest?.("[data-gz]")) { e.stopPropagation(); e.preventDefault(); yut = 0; } }, true);
  document.addEventListener("contextmenu", (e) => { if (e.target.closest?.("[data-gz]")) e.preventDefault(); });
}
