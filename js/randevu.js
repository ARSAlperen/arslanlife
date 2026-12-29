// Randevular: doktordan kuaföre her tür. Kayıt shared.events içindedir (cat "Randevu"), böylece ajanda, brifing,
// Yaklaşanlar ve 2 saat önceki uyarı kendiliğinden çalışır. Ek bilgi: ev.randevu = { tur, kime, kisi, hazirlik, aralikAy, sonuc }.
import { state, todayISO, escapeHtml, ASSIGNEES, profileDisplayName, partnerProfileId } from "./state.js?v=9.48.10";
import { tekil, seriSozu } from "./tekrar.js?v=9.48.10";
import { gunEkle } from "./brifing.js?v=9.48.10";

export const RANDEVU_TUR = { Doktor: "🩺", Diş: "🦷", Tahlil: "🧪", Veteriner: "🐈", Kuaför: "💇", Araç: "🚗", "Resmî işlem": "🏛️", Usta: "🔧", Diğer: "📅" };
export const randevular = () => (state.shared.events || []).filter(e => e && !e.deleted && e.randevu);
const gunFark = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const dk = (s) => (/^\d{2}:\d{2}$/.test(s || "") ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3)) : null);

export function randevuKaydi({ id, tur, baslik, kime, kisi, tarih, saat, yer, hazirlik, aralikAy }) {
  const t = RANDEVU_TUR[tur] ? tur : "Diğer", ad = baslik || (t === "Diğer" ? "Randevu" : `${t} randevusu`);
  return {
    id, updatedAt: id, title: `${ad}${kime !== "İkimiz" && !ad.includes(kime) ? ` (${kime})` : ""}`, date: tarih, time: saat || "", venue: yer || "", cat: "Randevu",
    note: [kisi, hazirlik].filter(Boolean).join(" • "),
    randevu: { tur: t, kime, kisi: kisi || "", hazirlik: hazirlik || "", aralikAy: Math.min(36, Math.max(0, Math.round(Number(aralikAy) || 0))) }
  };
}
// Aynı saatlerde (90 dakika içinde) başka kayıt varsa adı döner; kayıt yine de yapılır.
export function cakisan(e) {
  const m = dk(e.time);
  if (m == null) return "";
  const ev = (state.shared.events || []).find(x => x && !x.deleted && x.id !== e.id && x.date === e.date && dk(x.time) != null && Math.abs(dk(x.time) - m) < 90);
  if (ev) return `${ev.time} ${ev.title}`;
  const t = (state.jarvis?.takvim || []).find(x => x.gun === e.date && dk(x.bas) != null && dk(x.bas) <= m && (dk(x.bit) ?? 0) > m);
  return t ? `takvimindeki ${t.bas}-${t.bit} kaydı` : "";
}
// Akşam planı yazılmadan önce: o akşam (17.00 sonrası) başka bir kayıt varsa sorar. Yazılmayacaksa false.
export function aksamBosMu(gun) {
  const v = (state.shared.events || []).filter(x => x && !x.deleted && x.date === gun && dk(x.time) != null && dk(x.time) >= 17 * 60).sort((a, b) => a.time.localeCompare(b.time))[0];
  const t = v ? null : (state.jarvis?.takvim || []).find(x => x.gun === gun && dk(x.bit) > 18 * 60);
  return !v && !t || confirm(`O akşam ${v ? `${v.time} için "${v.title}" yazılı` : `takviminde ${t.bas}-${t.bit} dolu`}. Yine de ekleyeyim mi?`);
}
export function ayEkle(iso, ay) {
  const [y, a, g] = iso.split("-").map(Number), son = new Date(Date.UTC(y, a + ay, 0)).getUTCDate(), d = new Date(Date.UTC(y, a - 1 + ay, Math.min(g, son)));
  return d.toISOString().slice(0, 10);
}

// Geçen randevunun sonucu iki gün sorulur; düzenli randevunun zamanı iki hafta kala hatırlatılır.
export function randevuUyarilari() {
  const b = todayISO(), l = randevular(), out = [];
  // Soru yalnız randevunun sahibine sorulur.
  l.filter(e => !e.seri && e.randevu.kime !== profileDisplayName(partnerProfileId()) && e.date < b && gunFark(e.date, b) <= 2 && !e.randevu.sonuc).forEach(e => out.push({ kind: "jarvis", git: ["jarvis", "", "", `${e.title} randevusu: `], icon: "📝", title: `${e.title} nasıl geçti? JARVIS'e anlat`, badge: "Anlat", urgent: false }));
  l.filter(e => e.randevu.aralikAy && e.date <= b).forEach(e => {
    const ayni = (x) => x.randevu.tur === e.randevu.tur && x.randevu.kime === e.randevu.kime;
    if (l.some(x => x.id !== e.id && ayni(x) && x.date > e.date)) return;
    const vakit = ayEkle(e.date, e.randevu.aralikAy);
    if (gunEkle(b, 14) >= vakit) out.push({ kind: "jarvis", git: ["jarvis", "randevu"], icon: RANDEVU_TUR[e.randevu.tur], title: `Yeni randevu zamanı: ${e.title}`, badge: "Al", date: vakit, urgent: false });
  });
  return out;
}
export const randevuSozu = (e) => `${e.date} ${e.time || "saati belli değil"} ${e.title}${e.venue ? `, ${e.venue}` : ""}${e.randevu.kisi ? `, ${e.randevu.kisi}` : ""}${e.randevu.hazirlik ? ` [hazırlık: ${e.randevu.hazirlik}]` : ""}${e.randevu.sonuc ? ` [sonuç: ${e.randevu.sonuc}]` : ""}`;

// ---- JARVIS panelindeki sekme ----
const gunAdi = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "short" });
export function randevuHtml() {
  const b = todayISO(), l = randevular(), ileri = tekil(l.filter(e => e.date >= b)).sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time)), gecen = l.filter(e => e.date < b).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 10);
  const sec = (id, liste, ad) => `<select id="${id}" aria-label="${ad}">${liste.map(([v, y]) => `<option value="${v}">${y}</option>`).join("")}</select>`;
  return `<b>📅 Randevular</b>
    ${ileri.map(e => `<div class="jv-not"><span>${RANDEVU_TUR[e.randevu.tur] || "📅"} <b>${escapeHtml(e.title)}</b><br />${seriSozu(e) ? `🔁 ${seriSozu(e)}, sıradaki ` : ""}${gunAdi(e.date)}${e.time ? ` ${escapeHtml(e.time)}` : ""}${e.venue ? ` • ${escapeHtml(e.venue)}` : ""}${e.note ? `<br /><small class="muted">${escapeHtml(e.note)}</small>` : ""}</span>
      ${e.venue ? `<a class="btn btn-xs btn-ghost" title="Yol tarifi" target="_blank" rel="noopener" href="https://maps.apple.com/?q=${encodeURIComponent(e.venue)}">🧭</a>` : ""}<button class="btn btn-xs btn-ghost" title="iPhone takvimine ekle" onclick="exportEventToICS(${e.id})">📆</button><button class="btn btn-xs btn-ghost" title="Sil" onclick="jarvisRandevuSil(${e.id})">🗑️</button></div>`).join("") || `<div class="muted" style="margin-top:6px;">Yaklaşan randevu yok. “Zeynep’in cuma 14:30’da diş randevusu var” demen yeter, eksik bilgiyi ben sorarım.</div>`}
    <details class="jv-proje"><summary>+ Elle ekle</summary><div class="jv-form">
      ${sec("rdvTur", Object.entries(RANDEVU_TUR).map(([k, i]) => [k, `${i} ${k}`]), "Tür")}${sec("rdvKime", ASSIGNEES.map(a => [a, a]), "Kimin")}
      <input id="rdvTarih" type="date" min="${b}" aria-label="Gün" /><input id="rdvSaat" type="time" aria-label="Saat" />
      <input id="rdvYer" class="genis" placeholder="Yer (hastane, adres)" maxlength="80" /><input id="rdvKisi" class="genis" placeholder="Doktor ya da kişi (isteğe bağlı)" maxlength="60" />
      <input id="rdvHazirlik" class="genis" placeholder="Hazırlık: aç gel, kimlik getir… (isteğe bağlı)" maxlength="100" />
      ${sec("rdvAralik", [[0, "Tek sefer"], [1, "Ayda bir"], [3, "3 ayda bir"], [6, "6 ayda bir"], [12, "Yılda bir"]], "Ne sıklıkla")}<button class="btn btn-sm btn-cyan" onclick="jarvisRandevuKaydet()">Kaydet</button></div></details>
    ${gecen.length ? `<details class="jv-proje"><summary>Geçmiş (${gecen.length})</summary>${gecen.map(e => `<div class="jv-not"><span>${escapeHtml(e.title)}, ${gunAdi(e.date)}${e.randevu.sonuc ? `<br /><small class="muted">${escapeHtml(e.randevu.sonuc)}</small>` : ""}</span></div>`).join("")}</details>` : ""}`;
}
