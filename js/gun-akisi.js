// Yaşayan gün: sabit saatleri (iş, etkinlik, takvim) alır, sporu, yemeği ve işleri boşluklara dizer.
// Akış saklanmaz, her seferinde yeniden kurulur. Yalnız değişenler durur: jarvis.gun = { tarih, mesgul, yorgun, atla, sporDk }.
import { state, todayISO, profileDisplayName, escapeHtml } from "./state.js?v=8.39.0";
import { getGunProgrami } from "./program.js?v=8.39.0";
import { getWeeklyStats } from "./spor.js?v=8.39.0";
import { gunEkle, acikGorevler, hatirlatmaGecti } from "./brifing.js?v=8.39.0";

export const DUZEN = { uyan: "07:30", isBas: "09:00", isBit: "18:00", yat: "23:30", isGun: [1, 2, 3, 4, 5] };
export const duzenOku = () => ({ ...DUZEN, ...(state.jarvis?.duzen || {}) });
const dk = (s) => { const m = String(s || "").match(/^(\d{1,2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export const saatYaz = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const gunDegisim = () => (state.jarvis?.gun?.tarih === todayISO() ? state.jarvis.gun : { tarih: todayISO() });
const simdiDk = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

// Boşluk arar: en erken, dolu saatlere değmeyen yer.
function yerBul(dolu, sure, bas, son) {
  let t = Math.ceil(bas / 5) * 5;
  const l = dolu.filter(x => x.e > x.b).sort((a, b) => a.b - b.b);
  for (const x of l) { if (t + sure <= x.b) break; if (x.e > t) t = Math.ceil(x.e / 5) * 5; }
  return t + sure <= son ? t : null;
}

export function akisKur(simdi = simdiDk()) {
  const iso = todayISO(), d = duzenOku(), g = gunDegisim(), dow = new Date(`${iso}T12:00:00`).getDay(), ben = profileDisplayName();
  const yat = dk(d.yat) < 300 ? 1435 : dk(d.yat), bas = Math.max(simdi, dk(d.uyan)), isVar = d.isGun.includes(dow), l = [], sigmayan = [];
  const ekle = (b, e, ikon, ad, tur) => l.push({ b, e: Math.min(e, 1439), ikon, ad, tur });
  if (isVar) ekle(dk(d.isBas), dk(d.isBit), "💼", "İş", "is");
  (state.shared.events || []).filter(e => e && !e.deleted && e.date === iso && dk(e.time) != null).forEach(e => ekle(dk(e.time), dk(e.time) + (e.randevu ? 60 : 120), "📅", `${e.title}${e.venue ? ` (${e.venue})` : ""}`, "etkinlik"));
  // İş saatlerinin içindeki takvim kaydı "İş" bloğunda zaten doludur; taşan kısmı ayrı gösterilir.
  (state.jarvis?.takvim || []).filter(t => t.gun === iso && dk(t.bas) != null && dk(t.bit) > dk(t.bas) && !(isVar && dk(t.bas) >= dk(d.isBas) && dk(t.bit) <= dk(d.isBit))).forEach(t => ekle(dk(t.bas), dk(t.bit), "💼", t.ad || "Takvimde dolu", "takvim"));
  (g.mesgul || []).forEach(m => ekle(dk(m.bas), dk(m.bit), "⏳", m.ad || "Meşgul", "mesgul"));
  const isSonu = isVar ? dk(d.isBit) : 0;

  const w = getWeeklyStats(), sporYapildi = (state.spor?.history || []).some(h => h && !h.deleted && h.date === iso);
  if (!state.spor?.activeSession && !sporYapildi && !(g.atla || []).includes("spor")) {
    const p = w.isPregnancy ? { dk: 15, title: "Günlük hareket" } : getGunProgrami();
    if (!p.rest && (w.isPregnancy || w.gymDone < w.gymGoal)) {
      const istenen = Math.max(10, Math.round(p.dk || 60)), en = w.isPregnancy ? 10 : 30, yer = [istenen, 45, 30, 15, 10].filter((s, i) => s >= en && (i === 0 || s < istenen))
        .map(s => ({ s, t: yerBul(l, s + (w.isPregnancy ? 0 : 20), Math.max(bas, isSonu ? isSonu + 20 : 600), yat - 90) })).find(x => x.t != null);
      if (yer) ekle(yer.t + (w.isPregnancy ? 0 : 10), yer.t + (w.isPregnancy ? 0 : 10) + yer.s, w.isPregnancy ? "🤸" : "🏋️", `${p.title} (${yer.s} dk${yer.s < istenen ? ", kısaltıldı" : ""})`, "spor");
      else sigmayan.push("spor");
    }
  }
  const aksamYendi = (state.spor?.nutrition?.days?.[iso]?.meals || []).some(m => new Date(Number(m.id)).getHours() >= 18);
  if (!aksamYendi) { const t = yerBul(l, 45, Math.max(bas, 19 * 60), yat - 60); if (t != null) ekle(t, t + 45, "🍽️", "Akşam yemeği", "yemek"); }
  const isler = acikGorevler(state.shared, iso, ben, true), kac = g.yorgun ? 2 : 4;
  isler.slice(0, kac).forEach(i => {
    const t = yerBul(l, 20, Math.max(bas, isSonu), yat - 30);
    if (t == null) sigmayan.push(i); else ekle(t, t + 20, "✅", i, "gorev");
  });
  isler.slice(kac).forEach(i => sigmayan.push(i));
  (state.jarvis?.hatirlatma || []).filter(h => h.saat && !hatirlatmaGecti(h, Date.now()) && (h.tarih === iso || h.tekrar === "gunluk")).forEach(h => ekle(dk(h.saat), dk(h.saat), "⏰", h.metin, "hatirlatma"));
  return { akis: l.filter(x => x.e >= simdi && (x.e > simdi || x.b >= simdi)).sort((a, b) => a.b - b.b || a.e - b.e), sigmayan, yat, simdi, yorgun: Boolean(g.yorgun), degisti: Boolean(state.jarvis?.gun?.tarih === iso) };
}
const saatSozu = (x) => (x.b === x.e ? saatYaz(x.b) : `${saatYaz(x.b)}-${saatYaz(x.e)}`);
export function akisSozu() {
  const a = akisKur();
  return `${a.akis.map(x => `${saatSozu(x)} ${x.ad}`).join(", ")}${a.sigmayan.length ? `. Bugüne sığmayan: ${a.sigmayan.slice(0, 5).join(", ")}` : ""}${a.yorgun ? ". Kişi bugün yorgun olduğunu söyledi" : ""}`;
}

// İşlem sonucu için kısa liste: sıradaki beş durak.
export function akisListesi() {
  const a = akisKur(), l = a.akis.filter(x => x.tur !== "is" && x.tur !== "mesgul");
  return `${l.slice(0, 5).map(x => `\n${saatYaz(x.b)} ${x.ad}`).join("")}${a.sigmayan.length ? `\nSığmadı: ${a.sigmayan.slice(0, 3).join(", ")}${a.sigmayan.length > 3 ? ` ve ${a.sigmayan.length - 3} iş daha` : ""}` : ""}`;
}

// Gün değişti: yeni jarvis.gun değeri döner, yazma ve geri alma jarvis-is.js'tedir.
export function gunuDegistir(a) {
  const g = JSON.parse(JSON.stringify(gunDegisim())), simdi = simdiDk();
  delete g.sporDk;
  if (a.olay === "mesgul") {
    const b = dk(a.bas) ?? simdi, e = dk(a.bit) ?? (Number(a.dakika) > 0 ? b + Math.round(Number(a.dakika)) : null);
    if (e == null || e <= b) throw new Error("Saat kaça kadar süreceğini söyler misin?");
    g.mesgul = [...(g.mesgul || []), { bas: saatYaz(b), bit: saatYaz(Math.min(e, 1439)), ad: String(a.ad || "Meşgul").slice(0, 40) }].slice(-6);
  } else if (a.olay === "yorgun") g.yorgun = true;
  else if (a.olay === "spor_yok") g.atla = ["spor"];
  else if (a.olay === "sifirla") return null;
  else throw new Error("Günde neyin değiştiğini anlayamadım");
  if (g.yorgun) g.sporDk = Math.max(25, Math.round((state.spor?.coach?.sure || 60) * 0.6));
  return g;
}
// Akışta kısalan spor, antrenman programını da kısaltsın.
export function sporSuresiYerlesen() {
  if (getWeeklyStats().isPregnancy) return null;
  const s = akisKur().akis.find(x => x.tur === "spor");
  return s ? s.e - s.b : null;
}

// ---- ekran ----
export function akisHtml() {
  const a = akisKur(), d = duzenOku();
  const GUN = [[1, "Pt"], [2, "Sa"], [3, "Ça"], [4, "Pe"], [5, "Cu"], [6, "Ct"], [0, "Pa"]];
  return `<b>☀️ Günün akışı</b>${a.akis.map(x => `<div class="jv-akissatir ${x.b <= a.simdi ? "simdi" : ""}"><small>${saatYaz(x.b)}</small><span>${x.ikon} ${escapeHtml(x.ad)}${x.e > x.b ? `<small class="muted"> ${saatYaz(x.e)}’e kadar</small>` : ""}</span></div>`).join("") || `<div class="muted" style="margin-top:6px;">Bugün için sırada bir şey yok.</div>`}
    ${a.sigmayan.length ? `<div class="muted" style="margin-top:8px;">Bugüne sığmadı: ${escapeHtml(a.sigmayan.slice(0, 5).join(", "))}</div>` : ""}
    <div class="chip-wrap" style="margin-top:12px;"><button class="chip" onclick="jarvisGunDegis('uzadi')">⏳ Yarım saat gecikiyorum</button><button class="chip ${a.yorgun ? "active-cyan" : ""}" onclick="jarvisGunDegis('yorgun')">😮‍💨 Yorgunum</button><button class="chip" onclick="jarvisGunDegis('spor_yok')">🏋️ Bugün spor yok</button>${a.degisti ? `<button class="chip" onclick="jarvisGunDegis('sifirla')">↺ Baştan diz</button>` : ""}</div>
    <details class="jv-proje"><summary>Günlük düzenim${state.jarvis?.duzen ? "" : " (varsayılan saatler, kendine göre düzelt)"}</summary><div class="jv-form" style="margin-top:8px;">
      ${[["uyan", "Uyanma"], ["yat", "Yatma"], ["isBas", "İş başı"], ["isBit", "İş çıkışı"]].map(([k, ad]) => `<label class="muted">${ad}<input type="time" value="${d[k]}" onchange="jarvisDuzen('${k}', this.value)" /></label>`).join("")}
      <div class="genis chip-wrap" style="margin:0;">${GUN.map(([n, ad]) => `<button class="chip ${d.isGun.includes(n) ? "active-cyan" : ""}" onclick="jarvisDuzen('isGun', ${n})">${ad}</button>`).join("")}</div></div><div class="muted" style="margin-top:6px;">Seçili günler iş günün.</div></details>`;
}
export function gunSatiri() {
  const el = document.getElementById("jarvisGun");
  if (!el) return;
  let x = null;
  try { const a = akisKur(); x = a.akis.find(y => y.b > a.simdi) || null; } catch (e) { console.warn("Gün akışı:", e); }
  el.innerHTML = x ? `<button class="jv-sirada" onclick="jarvisGunAc()"><span class="muted">Sırada</span> <b>${saatYaz(x.b)}</b> <span>${x.ikon} ${escapeHtml(x.ad)}</span><span class="muted">›</span></button>` : "";
}
