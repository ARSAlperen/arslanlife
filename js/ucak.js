// O an evin üstünden geçen gerçek uçak. Ev görünürken dakikada bir sorulur; uçak evin göğünden bir kez geçer, dokununca adı ve yüksekliği çıkar.
// Uçuş ağları tarayıcıdan okunamıyor: soruyu bildirim sunucusu iletir (bildirim/worker.js "ucak"). Sunucuya yuvarlanmış konum gider.
import { escapeHtml, haversineKm } from "./state.js?v=8.93.0";
import { havaKonumu } from "./hava.js?v=8.93.0";
import { sunucu, sunucuVar } from "./bildirim.js?v=8.93.0";
import { evGorunur, yuSoyle } from "./yasayan-ev.js?v=8.93.0";
import { panelEkle } from "./panel.js?v=8.93.0";

const ARA = 60000, YAKIN = 25, YENIDEN = 20 * 60000, SURE = 30000;
const SITE = { "adsb.lol": "https://adsb.lol", "airplanes.live": "https://airplanes.live", "adsb.fi": "https://adsb.fi" };
const TIP = { A19N: "Airbus A319neo", A20N: "Airbus A320neo", A21N: "Airbus A321neo", A319: "Airbus A319", A320: "Airbus A320", A321: "Airbus A321", A332: "Airbus A330-200", A333: "Airbus A330-300", A339: "Airbus A330-900", A359: "Airbus A350-900", A35K: "Airbus A350-1000", A388: "Airbus A380", B737: "Boeing 737-700", B738: "Boeing 737-800", B739: "Boeing 737-900", B38M: "Boeing 737 MAX 8", B39M: "Boeing 737 MAX 9", B744: "Boeing 747-400", B748: "Boeing 747-8", B763: "Boeing 767-300", B772: "Boeing 777-200", B77L: "Boeing 777-200LR", B77W: "Boeing 777-300ER", B788: "Boeing 787-8", B789: "Boeing 787-9", B78X: "Boeing 787-10", E190: "Embraer E190", E195: "Embraer E195", E290: "Embraer E190-E2", E295: "Embraer E195-E2", BCS3: "Airbus A220-300", AT76: "ATR 72", C172: "Cessna 172" };
const SIRKET = { THY: "Türk Hava Yolları", PGT: "Pegasus", TKJ: "AJet", SXS: "SunExpress", FHY: "Freebird", CAI: "Corendon", QTR: "Qatar Airways", UAE: "Emirates", ETD: "Etihad", FDB: "flydubai", DLH: "Lufthansa", AFL: "Aeroflot", WZZ: "Wizz Air", RYR: "Ryanair", BAW: "British Airways", AFR: "Air France", KLM: "KLM", SVA: "Saudia", AZQ: "Silk Way", AHY: "Azerbaycan Hava Yolları", IRA: "Iran Air", ELY: "El Al", QFA: "Qantas", SIA: "Singapore Airlines", CPA: "Cathay Pacific", AIC: "Air India", IGO: "IndiGo" };
const RUZGAR = ["kuzeye", "kuzeydoğuya", "doğuya", "güneydoğuya", "güneye", "güneybatıya", "batıya", "kuzeybatıya"];
let son = null, gecen = {}, bekle = 0, soran = false;

export function ucakAdi(u) { return TIP[u.tip] || (u.ad ? u.ad.toLowerCase().replace(/(^|[\s-])\p{L}/gu, h => h.toUpperCase()) : "") || (u.tip ? `${u.tip} tipi uçak` : "Tipi bilinmeyen bir uçak"); }
const metre = (feet) => Math.round(feet * 0.3048 / 50) * 50;
// Eve en yakın olan seçilir; az önce geçen yeniden geçmez.
export function ucakSec(l, k, simdi = Date.now()) {
  return (l || []).map(u => ({ ...u, km: haversineKm(k.lat, k.lng, u.lat, u.lon) })).filter(u => u.km <= YAKIN && !(simdi - (gecen[u.id] || 0) < YENIDEN)).sort((a, b) => a.km - b.km)[0] || null;
}
async function sor() {
  const k = havaKonumu();
  if (soran || !k || !sunucuVar() || !evGorunur() || Date.now() < bekle || document.querySelector(".yu-ucak")) return;
  soran = true;
  const r = await sunucu({ is: "ucak", lat: Math.round(k.lat * 10) / 10, lon: Math.round(k.lng * 10) / 10 });
  soran = false;
  // Eski sunucu bu işi bilmez, kaynaklar da susabilir: boşuna sorulmaz.
  bekle = Date.now() + (r?.ok ? ARA - 5000 : 15 * 60000);
  const u = r?.ok && ucakSec(r.l, k);
  if (u) { son = { ...u, kaynak: r.kaynak }; gecir(son); }
}
function gecir(u) {
  const s = document.querySelector("#kkUst .yu.ev");
  if (!s || !evGorunur()) return;
  gecen[u.id] = Date.now();
  s.insertAdjacentHTML("beforeend", `<button type="button" class="yu-ucak ${u.yon > 180 ? "sola" : ""}" onclick="ucakSor()" aria-label="Geçen uçak: ${escapeHtml(ucakAdi(u))}"><svg viewBox="0 0 74 22" aria-hidden="true"><path d="M0 11H34" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".28"/><path d="M8 11H36" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".55"/><path d="M38 8L34 0H38L45 7H64Q72 7.6 73 11Q72 14 64 14H40Q37 12 38 8Z" fill="#f8fafc" stroke="#94a3b8" stroke-width=".6"/><path d="M51 11H60L49 21H45Z" fill="#cbd5e1" stroke="#94a3b8" stroke-width=".5"/><path d="M34 0H38L42 5H37Z" fill="#e11d48"/><path d="M47 9.6H62" stroke="#38bdf8" stroke-width="1.3" stroke-dasharray="1.6 1.4"/><path d="M67 8.6H70.6L71.6 10H67Z" fill="#0f172a"/></svg></button>`);
  const p = s.lastElementChild;
  p.addEventListener("animationend", () => p.remove());
  setTimeout(() => p.remove(), SURE + 2000);
}
export function ucakSor() {
  if (!son) return;
  yuSoyle({ kim: Date.now() % 2 ? "luna" : "ra", soz: `Tepemizden ${ucakAdi(son)} geçiyor, ${metre(son.feet).toLocaleString("tr-TR")} metrede.`, d: "✈️ Ayrıntı", i: "kkPanel('ucak')" });
}
panelEkle("ucak", () => {
  if (!son) return { ad: "✈️ Üstümüzden geçen", ic: `<p class="eh-soz">Şu an evin üstünde uçak yok.</p>` };
  const u = son, sirket = SIRKET[String(u.ucus).slice(0, 3)], satir = [["Yükseklik", `${metre(u.feet).toLocaleString("tr-TR")} metre`], ["Hız", u.hiz ? `${Math.round(u.hiz * 1.852).toLocaleString("tr-TR")} km/sa` : ""], ["Yön", `${RUZGAR[Math.round(u.yon / 45) % 8]} gidiyor`], ["Eve uzaklığı", `${Math.max(1, Math.round(u.km))} km`], ["Şirket", sirket || ""], ["Uçuş", u.ucus]];
  return { ad: "✈️ Üstümüzden geçen", ic: `<p class="eh-not">${escapeHtml(ucakAdi(u))}</p>${satir.filter(x => x[1]).map(([a, b]) => `<div class="kk-is"><div><small>${a}</small><b>${escapeHtml(b)}</b></div></div>`).join("")}<p class="eh-soz" style="margin-top:12px;">Uçuş verisi: <a style="color:#7dd3fc;" href="${SITE[u.kaynak] || "#"}" target="_blank" rel="noopener">${escapeHtml(u.kaynak)}</a>${u.kaynak === "adsb.lol" ? " (ODbL)" : ""}. Gönüllülerin alıcılarından gelir, her uçak görünmeyebilir.</p>` };
});
export function ucakKur() {
  setTimeout(() => sor().catch(() => { soran = false; }), 12000);
  setInterval(() => sor().catch(() => { soran = false; }), 15000);
}
