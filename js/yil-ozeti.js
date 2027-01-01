// Dalga 8 (Final): Tam 1 Yıl Önce Bugün, İki Takvimden Boş 2 Saatlik Randevu Bulucu ve ArslanLife Yıl Sonu Özeti (Wrapped)
import { state, saveLocal, todayISO, escapeHtml, formatShortDate, profileDisplayName } from "./state.js?v=9.86.0";
import { pushSharedToCloud } from "./firebase.js?v=9.86.0";
import { showToast } from "./ui.js?v=9.86.0";
import { panelEkle } from "./panel.js?v=9.86.0";
import { gunEkle } from "./brifing.js?v=9.86.0";
import { aksamBosMu } from "./randevu.js?v=9.86.0";
import { eseBildir } from "./jarvis-beyin.js?v=9.86.0";

const canli = (l) => (Array.isArray(l) ? l : []).filter(x => x && !x.deleted);
const gunAdi = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("tr-TR", { weekday: "short", day: "numeric", month: "short" });

// ---- 35/#27: "Tam 1 yıl önce bugün" ortak anı kapsülü ----
export function birYilOnceBugun(bugun = todayISO()) {
  const buYil = Number(bugun.slice(0, 4));
  const ayGun = bugun.slice(5, 10); // MM-DD
  const anilar = [];

  canli(state.shared?.events).forEach(ev => {
    if (ev.date && ev.date.slice(5, 10) === ayGun && Number(ev.date.slice(0, 4)) < buYil) {
      const kac = buYil - Number(ev.date.slice(0, 4));
      anilar.push({ yil: kac, ikon: "📅", baslik: ev.title, alt: [ev.venue, ev.note].filter(Boolean).join(" · ") || `${kac} yıl önce bugün`, kaynak: "Etkinlik" });
    }
  });

  canli(state.shared?.trips).forEach(t => {
    if (!t.startDate) return;
    const y = Number(t.startDate.slice(0, 4));
    if (y < buYil) {
      const eskiGun = `${y}-${ayGun}`;
      const bit = t.endDate || t.startDate;
      if (eskiGun >= t.startDate && eskiGun <= bit) {
        const kac = buYil - y;
        anilar.push({ yil: kac, ikon: "✈️", baslik: `${t.title || t.destination} gezisindeydiniz`, alt: `${kac} yıl önce bugün`, kaynak: "Seyahat" });
      }
    }
  });

  canli(state.shared?.specialDays).forEach(s => {
    if (s.monthDay === ayGun) {
      anilar.push({ yil: 1, ikon: "🎂", baslik: s.name, alt: s.kind || "Özel gün", kaynak: "Özel Gün" });
    }
  });

  (state.spor?.history || []).forEach(w => {
    const g = String(w?.date || "").slice(0, 10);
    if (g.slice(5, 10) === ayGun && Number(g.slice(0, 4)) < buYil) {
      const kac = buYil - Number(g.slice(0, 4));
      anilar.push({ yil: kac, ikon: "🏋️", baslik: `${w.type || "Antrenman"} (${w.duration || 45} dk)`, alt: `${kac} yıl önce bugün spor yaptın`, kaynak: "Spor" });
    }
  });

  return anilar.sort((a, b) => a.yil - b.yil).slice(0, 3);
}

export function aniKapsulHtml(bugun = todayISO()) {
  const l = birYilOnceBugun(bugun);
  if (!l.length) return "";
  const ilk = l[0];
  return `
    <div class="yo-ani">
      <div class="yo-ani-ust">⏳ ${ilk.yil === 1 ? "Tam 1 yıl önce bugün" : `${ilk.yil} yıl önce bugün`}</div>
      ${l.map(x => `<div class="yo-ani-satir"><span>${x.ikon}</span><div><b>${escapeHtml(x.baslik)}</b><small>${escapeHtml(x.alt)}</small></div></div>`).join("")}
    </div>`;
}

// ---- 35/#28: İki takvimden otomatik boş 2 saatlik randevu aralığı bulucu ----
const saatDk = (s) => { const m = String(s || "").match(/^(\d{1,2}):(\d{2})$/); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };

export function ortakBosAksamlar(bas = todayISO(), gunSayisi = 14) {
  const sonuc = [];
  const geziler = canli(state.shared?.trips);
  const takvim = Array.isArray(state.jarvis?.takvim) ? state.jarvis.takvim : [];

  for (let i = 0; i < gunSayisi && sonuc.length < 3; i++) {
    const gun = gunEkle(bas, i);
    if (!aksamBosMu(gun)) continue;
    // Gezideyse normal Ankara akşamı sayma
    if (geziler.some(t => t.startDate && gun >= t.startDate && gun <= (t.endDate || t.startDate))) continue;
    // JARVIS iş/kişisel takviminde 19:00-22:00 arası çakışma var mı?
    const takvimDolu = takvim.some(t => {
      if (t.gun !== gun) return false;
      const b = saatDk(t.bas), s = saatDk(t.bit || "") || (b >= 0 ? b + 60 : -1);
      return b >= 0 && b < 21 * 60 + 30 && s > 19 * 60 + 30;
    });
    if (takvimDolu) continue;
    // Akşam saatli görev var mı?
    const gorevDolu = canli(state.shared?.gorev?.[gun]).some(g => !g.done && saatDk(g.saat || g.time) >= 19 * 60 && saatDk(g.saat || g.time) <= 21 * 60);
    if (gorevDolu) continue;

    const h = new Date(`${gun}T12:00:00`).getDay();
    sonuc.push({
      gun,
      etiket: i === 0 ? "Bu akşam" : i === 1 ? "Yarın akşam" : gunAdi(gun),
      saat: "19:30 – 21:30",
      haftaSonu: h === 5 || h === 6
    });
  }
  return sonuc;
}

export function bosAksamPlanla(gun) {
  if (!gun) return;
  const now = Date.now();
  (state.shared.events ||= []).unshift({
    id: now,
    updatedAt: now,
    title: "İkimiz Randevusu",
    date: gun,
    time: "19:30",
    venue: "",
    cat: "Randevu",
    note: "Boş 2 saatlik ortak aralık (19:30–21:30)",
    ikimiz: true
  });
  saveLocal();
  pushSharedToCloud();
  eseBildir("💞 Ortak akşam kilitlendi", `${profileDisplayName()} ${formatShortDate(gun)} 19:30 için randevu koydu.`, { git: "ikimiz" });
  showToast(`📅 ${formatShortDate(gun)} 19:30–21:30 ajandaya eklendi!`, {
    type: "success",
    duration: 5000,
    undoLabel: "Geri Al",
    onUndo: () => {
      const ev = (state.shared.events || []).find(x => x.id === now);
      if (ev) { ev.deleted = true; ev.updatedAt = Date.now(); saveLocal(); pushSharedToCloud(); window.renderIkimiz?.(); }
    }
  });
  window.renderIkimiz?.();
}

export function bosRandevuHtml() {
  const l = ortakBosAksamlar();
  if (!l.length) return "";
  return `
    <div class="card yo-bos-kart">
      <div class="yo-bos-bas">🗓️ İlk ortak boş akşamlar (2 saat)</div>
      <div class="yo-bos-cipler">
        ${l.map(x => `<button type="button" class="yo-bos-cip${x.haftaSonu ? " hs" : ""}" onclick="bosAksamPlanla('${x.gun}')"><b>${escapeHtml(x.etiket)}</b><small>${x.saat}</small></button>`).join("")}
      </div>
    </div>`;
}

// ---- 35/#30: ArslanLife Yıl Sonu Özeti (Wrapped tarzı 6 hikâye kartı) ----
let aktifYil = Number(todayISO().slice(0, 4));
let aktifSlayt = 0;

export function yilOzetiVerisi(yil = Number(todayISO().slice(0, 4))) {
  const yStr = String(yil);
  const spor = (state.spor?.history || []).filter(w => String(w?.date || "").startsWith(yStr));
  const sporDk = spor.reduce((t, w) => t + (Number(w.duration) || 45), 0);
  const sporTurSay = {};
  spor.forEach(w => { const k = w.type || "Gym"; sporTurSay[k] = (sporTurSay[k] || 0) + 1; });
  const favoriSpor = Object.entries(sporTurSay).sort((a, b) => b[1] - a[1])[0]?.[0] || "—";

  const kitaplar = [...canli(state.books), ...canli(state.shared?.books)].filter(b => b.status === "done" || b.status === "finished" || b.finishedAt?.startsWith?.(yStr));
  const bitenKitap = kitaplar.filter(b => !b.finishedAt || String(b.finishedAt).startsWith(yStr));
  const toplamSayfa = bitenKitap.reduce((t, b) => t + (Number(b.pages) || Number(b.totalPages) || 0), 0);

  const filmler = canli(state.films).filter(f => f.status === "watched" && (!f.watchedAt || String(f.watchedAt).startsWith(yStr)));
  const psOyunlar = canli(state.ps5?.games);
  const psSaat = psOyunlar.reduce((t, g) => t + (Number(g.hours) || Number(g.playtime) || 0), 0);
  const psPlatin = psOyunlar.filter(g => g.platinum || g.status === "platinum" || g.status === "completed").length;

  const geziler = canli(state.shared?.trips).filter(t => String(t.startDate || "").startsWith(yStr));
  const geziGun = geziler.reduce((t, g) => {
    const d = Math.max(1, Math.round((Date.parse(`${g.endDate || g.startDate}T12:00:00Z`) - Date.parse(`${g.startDate}T12:00:00Z`)) / 86400000) + 1);
    return t + (Number.isFinite(d) ? d : 1);
  }, 0);

  const harcamalar = canli(state.shared?.expenses).filter(e => String(e.date || "").startsWith(yStr) && Number(e.amount) > 0);
  const katToplam = {};
  harcamalar.forEach(e => { const k = e.category || "Diğer"; katToplam[k] = (katToplam[k] || 0) + Number(e.amount); });
  const topKat = Object.entries(katToplam).sort((a, b) => b[1] - a[1])[0]?.[0] || "—";

  const etkinlikler = canli(state.shared?.events).filter(e => String(e.date || "").startsWith(yStr));
  const ortakEtkinlik = etkinlikler.filter(e => e.ikimiz || e.cat === "Randevu" || e.cat === "Konser" || e.cat === "Tiyatro").length;

  return {
    yil,
    spor: { sayi: spor.length, dk: sporDk, saat: Math.round(sporDk / 60), favori: favoriSpor },
    kultur: { kitap: bitenKitap.length, sayfa: toplamSayfa, film: filmler.length },
    ps5: { oyun: psOyunlar.length, saat: Math.round(psSaat), platin: psPlatin },
    seyahat: { sayi: geziler.length, gun: geziGun, sehirler: geziler.map(g => g.title || g.destination).filter(Boolean).slice(0, 4) },
    finans: { kayit: harcamalar.length, topKat },
    ikimiz: { etkinlik: etkinlikler.length, ortak: ortakEtkinlik, ozel: canli(state.shared?.specialDays).length }
  };
}

function slaytlar(v) {
  return [
    { renk: "yo-s1", ikon: "🏋️", bas: `${v.yil} · Spor`, buyuk: `${v.spor.sayi} antrenman`, alt: `Toplam ~${v.spor.saat} saat (${v.spor.dk} dk) hareket. En sık tercih: ${v.spor.favori}.` },
    { renk: "yo-s2", ikon: "📚", bas: `${v.yil} · Kültür`, buyuk: `${v.kultur.kitap} kitap · ${v.kultur.film} film`, alt: v.kultur.sayfa ? `Yaklaşık ${v.kultur.sayfa.toLocaleString("tr-TR")} sayfa okundu.` : "Kitaplık ve sinema arşivi yıl boyu büyüdü." },
    { renk: "yo-s3", ikon: "🎮", bas: `${v.yil} · PS5`, buyuk: `${v.ps5.oyun} oyun`, alt: `${v.ps5.saat ? `${v.ps5.saat} saat oyun süresi · ` : ""}${v.ps5.platin} tamamlanan / platin.` },
    { renk: "yo-s4", ikon: "✈️", bas: `${v.yil} · Seyahat`, buyuk: `${v.seyahat.sayi} gezi · ${v.seyahat.gun} gün`, alt: v.seyahat.sehirler.length ? `Rotalar: ${v.seyahat.sehirler.join(", ")}.` : "Yeni rotalar sırasını bekliyor." },
    { renk: "yo-s5", ikon: "💳", bas: `${v.yil} · Cüzdan`, buyuk: v.finans.topKat, alt: v.finans.kayit ? `${v.finans.kayit} kayıt üzerinden en ağırlıklı harcama kategorisi.` : "Ekstre yüklendikçe cüzdan özeti derinleşir." },
    { renk: "yo-s6", ikon: "💞", bas: `${v.yil} · İkimiz`, buyuk: `${v.ikimiz.etkinlik} anı`, alt: `${v.ikimiz.ortak} ortak gece ve randevu, ${v.ikimiz.ozel} özel günle dolu bir yıl.` }
  ];
}

panelEkle("yilozeti", () => {
  const v = yilOzetiVerisi(aktifYil);
  const l = slaytlar(v);
  const idx = ((aktifSlayt % l.length) + l.length) % l.length;
  const s = l[idx];
  return {
    ad: `✨ ${v.yil} Yıl Sonu Özeti`,
    ic: `
      <div class="yo-wrap">
        <div class="yo-barlar">${l.map((_, i) => `<i class="${i <= idx ? "dolu" : ""}"></i>`).join("")}</div>
        <div class="yo-kart ${s.renk}">
          <div class="yo-ikon">${s.ikon}</div>
          <small>${escapeHtml(s.bas)}</small>
          <h3>${escapeHtml(s.buyuk)}</h3>
          <p>${escapeHtml(s.alt)}</p>
        </div>
        <div class="row" style="gap:8px;margin-top:12px;">
          <button class="kk-d" style="flex:1;" onclick="yilOzetiSlayt(-1)">‹ Önceki</button>
          <button class="kk-d dolu" style="flex:1;" onclick="yilOzetiSlayt(1)">${idx === l.length - 1 ? "Başa dön ↻" : "Sonraki ›"}</button>
        </div>
        <div class="row" style="justify-content:center;gap:8px;margin-top:10px;">
          <button class="btn btn-xs btn-ghost" onclick="yilOzetiAc(${v.yil - 1})">← ${v.yil - 1}</button>
          <span class="muted" style="font-size:12px;">${idx + 1} / ${l.length}</span>
          ${v.yil < Number(todayISO().slice(0, 4)) ? `<button class="btn btn-xs btn-ghost" onclick="yilOzetiAc(${v.yil + 1})">${v.yil + 1} →</button>` : ""}
        </div>
      </div>`
  };
}, { ortak: true });

export function yilOzetiAc(yil = Number(todayISO().slice(0, 4))) {
  aktifYil = Number(yil) || Number(todayISO().slice(0, 4));
  aktifSlayt = 0;
  window.kkPanel?.("yilozeti");
}

export function yilOzetiSlayt(delta = 1) {
  aktifSlayt = (aktifSlayt + delta + 6) % 6;
  window.kkCiz?.();
}

export function yilOzetiKapat() {
  window.kkPanelKapat?.();
}

export function yilOzetiGirisHtml() {
  const yil = Number(todayISO().slice(0, 4));
  const ay = Number(todayISO().slice(5, 7));
  const oneCikar = ay === 12 || ay === 1;
  return `<div class="ik-satir${oneCikar ? " yo-one" : ""}" onclick="yilOzetiAc(${yil})"><span>✨</span><div><b>${yil} Yıl Sonu Özeti</b><small>Spor, kitap, film, PS5, gezi ve ikimiz hikâyesi</small></div><i>›</i></div>`;
}
