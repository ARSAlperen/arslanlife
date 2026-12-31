import { state, todayISO, escapeHtml } from "./state.js?v=9.81.0";
import { pushSharedToCloud } from "./firebase.js?v=9.81.0";
import { callGemini, extractJsonObject } from "./gemini.js?v=9.81.0";
import { showToast, sadeYazi } from "./ui.js?v=9.81.0";

let plantAddOpen = false;
let plantBusyId = null; // "new" or plant.id
let onPlantChangeCb = null;

export function registerBitkiHooks({ onChange } = {}) {
  onPlantChangeCb = onChange || null;
}

export function triggerRender() {
  if (onPlantChangeCb) onPlantChangeCb();
}

export function activePlants() {
  return (state.shared.plants || []).filter(p => p && !p.deleted);
}

export function daysSince(iso) {
  if (!iso) return 999;
  const t = new Date(iso + "T00:00:00").getTime();
  if (isNaN(t)) return 999;
  return Math.floor((Date.now() - t) / 86400000);
}

// Salon bitkisi kışın yavaşlar, yazın susar. Dışarısı çok sıcak ya da kuruysa ara biraz daha kısalır.
function getWeatherWaterFactor() {
  const ay = new Date().getMonth() + 1;
  let factor = ay <= 2 || ay >= 11 ? 1.25 : ay >= 6 && ay <= 8 ? 0.85 : 1;
  let note = factor > 1 ? "❄️ Kışın bitkiler yavaşlar, sulama arası uzadı" : factor < 1 ? "☀️ Yazın toprak çabuk kurur, sulama arası kısaldı" : "";
  try {
    const son = Object.values(JSON.parse(localStorage.getItem("arslanlife_weather_cache_v1") || "{}")).sort((a, b) => (b?.fetchedAt || 0) - (a?.fetchedAt || 0))[0];
    const temp = Number(son?.data?.current?.temperature_2m ?? NaN), hum = Number(son?.data?.current?.relative_humidity_2m ?? NaN);
    if (factor <= 1 && (temp >= 30 || hum <= 30)) {
      factor *= 0.85;
      note = `🥵 Hava çok ${temp >= 30 ? "sıcak" : "kuru"} (${Math.round(temp)}°C, nem %${Math.round(hum)}), sulama arası kısaldı`;
    }
  } catch {}
  return { factor, note };
}

// Sulamaya kaç gün kaldı? Takvim yalnız "toprağına bak" der; son söz parmak testinindir.
// p.toprak = { gun, hal: "kuru"|"nemli", bak: "nemliyse yeniden bakılacak gün" }. Sulanınca silinir.
export function sulamaKalan(p, factor = getWeatherWaterFactor().factor) {
  const t = p.toprak;
  if (t && (!p.lastWatered || t.gun >= p.lastWatered)) return t.hal === "kuru" ? Math.min(0, -daysSince(t.gun)) : -daysSince(t.bak);
  return Math.max(1, Math.round((p.waterDays || 7) * factor)) - daysSince(p.lastWatered);
}
const gunIleri = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
// Bitkinin kendi arası testlerden öğrenilir: toprağı beklenenden erken kuruyorsa ara kısalır, geç kuruyorsa uzar.
export function toprakTesti(id, hal) {
  const p = activePlants().find(x => x.id === id);
  if (!p) return;
  const { factor } = getWeatherWaterFactor(), eski = { toprak: p.toprak || null, waterDays: p.waterDays, sulamaSor: p.sulamaSor };
  if (hal === "nemli") p.toprak = { gun: todayISO(), hal, bak: gunIleri(Math.max(1, Math.round((p.waterDays || 7) * factor * 0.3))) };
  else p.toprak = { gun: todayISO(), hal: "kuru", bak: "" };
  const gecen = daysSince(p.lastWatered);
  if (!p.sulamaSor && gecen > 0 && gecen < 60) {
    const olcu = gecen / factor, simdi = p.waterDays || 7;
    if (hal === "kuru" ? olcu < simdi : olcu >= simdi) p.waterDays = Math.max(1, Math.min(45, Math.round(simdi + (olcu + (hal === "kuru" ? 0 : 1) - simdi) * 0.5)));
  }
  p.sulamaSor = false;
  p.updatedAt = Date.now();
  pushSharedToCloud();
  triggerRender();
  const ara = p.waterDays !== eski.waterDays ? ` Arasını ${p.waterDays} güne çektim.` : "";
  showToast(hal === "kuru" ? `${p.name} susamış, bugün sula.${ara}` : `Bugün su yok. ${daysSince(p.toprak.bak) === -1 ? "Yarın" : `${-daysSince(p.toprak.bak)} gün sonra`} yeniden bak.${ara}`, { undoLabel: "Geri al", duration: 6000, onUndo: () => { Object.assign(p, eski, { updatedAt: Date.now() }); pushSharedToCloud(); triggerRender(); } });
}

// Kediler için zehirli ve güvenli bilinen salon bitkileri (kaynak: ASPCA listesi). Listede yoksa bilmediğini söyler.
const KEDI_ZEHIRLI = ["zambak", "lilyum", "lilium", "deve tabani", "monstera", "philodendron", "filodendron", "difenbahya", "dieffenbachia", "potos", "pothos", "epipremnum", "salon sarmasigi", "scindapsus", "baris cicegi", "yelken cicegi", "spathiphyllum", "spatifilyum", "aloe", "drasena", "dracaena", "sansevieria", "pasa kilici", "ficus", "kaucuk", "yesim", "crassula", "zamia", "zamioculcas", "begonya", "begonia", "siklamen", "cyclamen", "acelya", "azalea", "rhododendron", "ortanca", "hydrangea", "lale", "tulipa", "nergis", "narcissus", "sumbul", "hyacinthus", "cycas", "sikas", "kalanso", "kalanchoe", "zakkum", "nerium", "sardunya", "pelargonium", "krizantem", "kasimpati", "chrysanthemum", "alocasia", "alokasya", "caladium", "kaladyum", "hedera", "sarmasik", "schefflera", "seflera", "syngonium", "singonyum", "lavanta", "lavandula"];
const KEDI_GUVENLI = ["orkide", "phalaenopsis", "calathea", "kalatya", "goeppertia", "kurdele cicegi", "chlorophytum", "ask merdiveni", "nephrolepis", "afrika meneksesi", "saintpaulia", "areka", "areca", "dypsis", "chamaedorea", "haworthia", "peperomia", "pilea", "maranta", "echeveria"];
function kediDurumu(p) {
  const ad = ` ${sadeYazi(`${p.name} ${p.species || ""}`)}`;
  const var_ = (l) => l.some(k => ad.includes(` ${k}`));
  if (var_(KEDI_ZEHIRLI)) return "zehirli";
  if (var_(KEDI_GUVENLI)) return "guvenli";
  return ["zehirli", "guvenli"].includes(p.kedi) ? p.kedi : "";
}

function resizeImgB64(file, maxDim = 1000) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          const r = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * r);
          h = Math.round(h * r);
        }
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        const dataUrl = c.toDataURL("image/jpeg", 0.75);
        resolve(dataUrl.split(",")[1]);
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function togglePlantAddForm() {
  plantAddOpen = !plantAddOpen;
  triggerRender();
}

export function addPlantManual() {
  const name = (document.getElementById("plantNameInput")?.value || "").trim();
  const species = (document.getElementById("plantSpeciesInput")?.value || "").trim();
  const location = (document.getElementById("plantLocInput")?.value || "").trim() || "Salon";
  const waterDays = Math.max(1, Number(document.getElementById("plantWaterDaysInput")?.value) || 5);
  const repotMonths = Math.max(3, Number(document.getElementById("plantRepotMonthsInput")?.value) || 12);
  const lightNeed = (document.getElementById("plantLightInput")?.value || "").trim() || "Dolaylı parlak ışık";

  if (!name) {
    showToast("Bitki adını yaz.", { type: "error" });
    return;
  }
  if (!Array.isArray(state.shared.plants)) state.shared.plants = [];
  const today = todayISO();
  state.shared.plants.unshift({
    id: Date.now(),
    name,
    species,
    location,
    waterDays,
    lastWatered: today,
    sulamaSor: true,
    repotMonths,
    lastRepot: today,
    fertDays: 30,
    lastFert: today,
    lightNeed,
    careTip: "",
    lastDiagnosis: null,
    updatedAt: Date.now()
  });
  plantAddOpen = false;
  document.activeElement?.blur?.(); // klavye açıkken ekran yenilenmiyor, yeni bitki görünmüyordu
  pushSharedToCloud();
  showToast(`🪴 ${name} bitki listesine eklendi!`, { type: "success" });
  triggerRender();
}

export async function handleIdentifyPlantPhoto(event) {
  const file = event?.target?.files?.[0];
  if (event?.target) event.target.value = "";
  if (!file || plantBusyId) return;
  if (!state.config.geminiKey) {
    showToast("Önce Ayarlar'dan Gemini API Key ekle.", { type: "error" });
    return;
  }
  plantBusyId = "new";
  triggerRender();
  showToast("🌿 AI bitkiyi tanıyor...", { type: "info" });
  try {
    const b64 = await resizeImgB64(file, 1000);
    const prompt = `Bu fotoğraftaki ev bitkisini tanı ve bakım planı çıkar.
Sadece geçerli JSON döndür:
{
  "name": "Türkçe yaygın adı (örn: Deve Tabanı)",
  "species": "Bilimsel/tür adı (örn: Monstera Deliciosa)",
  "waterDays": 7,
  "repotMonths": 12,
  "fertDays": 30,
  "lightNeed": "Dolaylı parlak ışık",
  "kedi": "zehirli | guvenli | bilinmiyor (kedi bu bitkiyi kemirirse)",
  "careTip": "Tek cümlede en kritik bakım kuralı"
}`;
    const res = await callGemini([
      { text: prompt },
      { inlineData: { mimeType: "image/jpeg", data: b64 } }
    ], true);
    const p = extractJsonObject(res);
    if (!p?.name) {
      showToast("Bitki tanınamadı; daha net bir fotoğraf dene.", { type: "error" });
    } else {
      if (!Array.isArray(state.shared.plants)) state.shared.plants = [];
      const today = todayISO();
      state.shared.plants.unshift({
        id: Date.now(),
        name: String(p.name).trim(),
        species: String(p.species || "").trim(),
        location: "Salon",
        waterDays: Math.max(1, Number(p.waterDays) || 7),
        lastWatered: today,
        sulamaSor: true,
        kedi: String(p.kedi || "").trim(),
        repotMonths: Math.max(3, Number(p.repotMonths) || 12),
        lastRepot: today,
        fertDays: Math.max(7, Number(p.fertDays) || 30),
        lastFert: today,
        lightNeed: String(p.lightNeed || "Dolaylı ışık").trim(),
        careTip: String(p.careTip || "").trim(),
        lastDiagnosis: null,
        updatedAt: Date.now()
      });
      pushSharedToCloud();
      showToast(`🪴 ${p.name} tanındı ve bakım takvimine eklendi!`, { type: "success" });
    }
  } catch (e) {
    showToast("Bitki tanıma hatası: " + (e.message || "bağlantı"), { type: "error" });
  } finally {
    plantBusyId = null;
    triggerRender();
  }
}

export async function handleLeafDoctorPhoto(plantId, event) {
  const file = event?.target?.files?.[0];
  if (event?.target) event.target.value = "";
  const plant = (state.shared.plants || []).find(x => x.id === plantId && !x.deleted);
  if (!file || !plant || plantBusyId) return;
  if (!state.config.geminiKey) {
    showToast("Önce Ayarlar'dan Gemini API Key ekle.", { type: "error" });
    return;
  }
  plantBusyId = plantId;
  triggerRender();
  showToast(`🩺 ${plant.name} yaprağı inceleniyor...`, { type: "info" });
  try {
    const b64 = await resizeImgB64(file, 1000);
    const prompt = `Bu fotoğraf "${plant.name}" (${plant.species || "ev bitkisi"}) bitkisine ait.
Yaprak/toprak durumunu incele (sararma, kahverengi uç, solma, mantar, zararlı, fazla/az sulama, ışık eksikliği).
İlk satıra yalnız "SORUN: evet" ya da "SORUN: hayır" yaz. Sonra kısa, net Türkçe yanıt ver:
1) Durum / Olası Neden
2) Hemen Yapılacak 3 Adım (madde madde)
3) Toprak veya saksı değişimi gerekiyor mu?`;
    const res = await callGemini([
      { text: prompt },
      { inlineData: { mimeType: "image/jpeg", data: b64 } }
    ], false);
    plant.lastDiagnosis = {
      date: todayISO(),
      text: (typeof res === "string" && res.trim()) ? res.replace(/^\W*SORUN\W+\p{L}+\W*/iu, "").trim() : "Analiz alınamadı."
    };
    if (/^\W*SORUN\W+evet/i.test(String(res))) window.bitkiHasta?.(plant.id, b64);
    plant.updatedAt = Date.now();
    pushSharedToCloud();
    showToast(`🩺 ${plant.name} için Yaprak Doktoru raporu hazır!`, { type: "success" });
  } catch (e) {
    showToast("Yaprak Doktoru hatası: " + (e.message || "bağlantı"), { type: "error" });
  } finally {
    plantBusyId = null;
    triggerRender();
  }
}

// Yeni bitkide son sulama sorulur. "Bilmiyorum" denirse bugün toprağına bakılması istenir.
export function setPlantWatered(plantId, gun) {
  const p = activePlants().find(x => x.id === plantId);
  if (!p) return;
  const once = gun == null ? Math.ceil((p.waterDays || 7) * 1.25) : gun, d = new Date();
  d.setDate(d.getDate() - once);
  p.lastWatered = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  p.sulamaSor = false;
  p.toprak = null;
  p.updatedAt = Date.now();
  pushSharedToCloud();
  triggerRender();
}

export function waterAllPlants() {
  const l = activePlants(), once = l.map(p => [p, p.lastWatered, p.sulamaSor, p.toprak || null]);
  l.forEach(p => { p.lastWatered = todayISO(); p.sulamaSor = false; p.toprak = null; p.updatedAt = Date.now(); });
  pushSharedToCloud();
  triggerRender();
  showToast(`💧 ${l.length} bitkinin hepsi sulandı.`, {
    type: "success",
    undo: () => {
      once.forEach(([p, son, sor, toprak]) => { p.lastWatered = son; p.sulamaSor = sor; p.toprak = toprak; p.updatedAt = Date.now(); });
      pushSharedToCloud();
      triggerRender();
    }
  });
}

export function logPlantAction(plantId, action) {
  const p = (state.shared.plants || []).find(x => x.id === plantId && !x.deleted);
  if (!p) return;
  const today = todayISO();
  if (action === "water") {
    p.lastWatered = today;
    p.sulamaSor = false;
    p.toprak = null;
    showToast(`💧 ${p.name} sulandı!`, { type: "success" });
  } else if (action === "repot") {
    p.lastRepot = today;
    showToast(`🪴 ${p.name} toprak/saksı değişimi kaydedildi!`, { type: "success" });
  } else if (action === "fert") {
    p.lastFert = today;
    showToast(`🧪 ${p.name} gübreleme kaydedildi!`, { type: "success" });
  }
  p.updatedAt = Date.now();
  pushSharedToCloud();
  triggerRender();
}

export function deletePlant(plantId) {
  const p = (state.shared.plants || []).find(x => x.id === plantId && !x.deleted);
  if (!p) return;
  p.deleted = true;
  p.updatedAt = Date.now();
  pushSharedToCloud();
  showToast(`${p.name} silindi.`, {
    type: "info",
    undo: () => {
      p.deleted = false;
      p.updatedAt = Date.now();
      pushSharedToCloud();
      triggerRender();
    }
  });
  triggerRender();
}

export function getPlantAlerts() {
  const { factor } = getWeatherWaterFactor();
  const alerts = [];
  activePlants().forEach(p => {
    const rem = sulamaKalan(p, factor);
    if (rem <= 0) {
      const targetD = new Date();
      targetD.setHours(12, 0, 0, 0);
      targetD.setDate(targetD.getDate() + rem);
      const targetIso = `${targetD.getFullYear()}-${String(targetD.getMonth() + 1).padStart(2, "0")}-${String(targetD.getDate()).padStart(2, "0")}`;
      alerts.push({ kind: "akilliev", git: ["akilliev", "bitkiler", `bitki-${p.id}`], icon: "🪴", title: `${p.name} sulama zamanı`, badge: rem === 0 ? "Bugün" : `${Math.abs(rem)}g gecikti`, date: targetIso, urgent: rem < 0 });
    }
  });
  return alerts;
}

// 100/#66: Mevsimsel gübreleme, saksı değişimi ve ışık takvimi
export function mevsimselBitkiNotu(ay = new Date().getMonth() + 1) {
  if (ay >= 3 && ay <= 5) return { bas: "🌱 İlkbahar Büyüme Dönemi", not: "Saksı/toprak değişimi için en uygun mevsim. 15–21 günde bir sıvı gübre verilebilir; artan ışığa alıştır." };
  if (ay >= 6 && ay <= 8) return { bas: "☀️ Yaz Yoğun Bakım", not: "Aktif büyüme sürer; 15–30 günde bir gübrele. Öğle direkt güneşinden tül perdeyle koru." };
  if (ay >= 9 && ay <= 10) return { bas: "🍂 Sonbahar Geçişi", not: "Gübrelemeyi seyrekleştir (ayda bir). Balkon bitkilerini gece soğumadan içeri al." };
  return { bas: "❄️ Kış Dinlenme Dönemi", not: "Bitkiler uyku modunda: gübrelemeyi durdur ya da 60 güne çıkar, saksı değişimini ilkbahara bırak ve pencereye yaklaştır." };
}

export function renderBitkiPanelHtml() {
  const plants = activePlants();
  const wf = getWeatherWaterFactor();
  const mevsim = mevsimselBitkiNotu();

  return `
    <div class="card" style="padding:12px;">
      <div class="row" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <div style="font-weight:800;font-size:15px;">🪴 Akıllı Bitki Doktoru</div>
          <div style="font-size:12px;color:var(--muted);">${wf.note || "Sulama, toprak değişimi ve AI yaprak teşhisi"}</div>
        </div>
        <button class="btn btn-xs btn-ghost" onclick="togglePlantAddForm()">${plantAddOpen ? "✕" : "+ Elle"}</button>
      </div>

      <label class="btn btn-green btn-sm" style="width:100%;justify-content:center;cursor:pointer;margin-bottom:10px;">
        ${plantBusyId === "new" ? "⏳ AI Bitkiyi Tanıyor..." : "📸 Yeni Bitki Ekle (AI Fotoğrafla Tanı)"}
        <input type="file" accept="image/*" capture="environment" style="display:none;" ${plantBusyId ? "disabled" : ""} onchange="handleIdentifyPlantPhoto(event)" />
      </label>

      ${plantAddOpen ? `
        <div style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid var(--border);margin-bottom:10px;">
          <input id="plantNameInput" placeholder="Bitki adı (örn: Salon Orkidesi)" style="margin-bottom:6px;font-size:13px;" />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">
            <input id="plantSpeciesInput" placeholder="Tür (opsiyonel)" style="margin:0;font-size:12.5px;" />
            <input id="plantLocInput" placeholder="Konum (Salon / Balkon)" style="margin:0;font-size:12.5px;" />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px;">
            <input id="plantWaterDaysInput" type="number" min="1" placeholder="Sulama (gün, örn: 7)" value="7" style="margin:0;font-size:12.5px;" />
            <input id="plantRepotMonthsInput" type="number" min="3" placeholder="Toprak değişim (ay)" value="12" style="margin:0;font-size:12.5px;" />
          </div>
          <input id="plantLightInput" placeholder="Işık ihtiyacı (örn: Dolaylı parlak ışık)" style="margin-bottom:8px;font-size:12.5px;" />
          <button class="btn btn-green btn-sm" style="width:100%;" onclick="addPlantManual()">💾 Bitkiyi Kaydet</button>
        </div>
      ` : ""}

      <div class="bt-mevsim"><b>${mevsim.bas}</b><small>${mevsim.not}</small></div>
      ${window.bitkiUst?.() || ""}

      ${plants.length > 1 ? `<button class="btn btn-sm btn-cyan" style="width:100%;margin-bottom:10px;" onclick="waterAllPlants()">💧 Hepsini suladım</button>` : ""}

      ${plants.length ? plants.map(p => {
        const kedi = kediDurumu(p);
        const waterRem = sulamaKalan(p, wf.factor), test = p.toprak && (!p.lastWatered || p.toprak.gun >= p.lastWatered) ? p.toprak.hal : "";
        const repotDays = (p.repotMonths || 12) * 30;
        const repotRem = repotDays - daysSince(p.lastRepot);
        const fertRem = (p.fertDays || 30) - daysSince(p.lastFert);
        const waterBadge = waterRem <= 0
          ? `<span class="pill" style="font-size:12px;padding:2px 8px;border-radius:9px;background:rgba(239,68,68,0.2);color:#fca5a5;">💧 ${test === "kuru" ? "Toprağı kuru, sula" : waterRem === 0 ? "Bugün toprağına bak" : `${Math.abs(waterRem)} gündür bakılmadı`}</span>`
          : `<span class="pill" style="font-size:12px;padding:2px 8px;border-radius:9px;background:rgba(16,185,129,0.16);color:#6ee7b7;">💧 ${test === "nemli" ? "Nemli, " : ""}${waterRem} gün sonra bak</span>`;
        const isBusy = plantBusyId === p.id;
        return `
          <div data-kayit="bitki-${p.id}" style="padding:10px;border-radius:12px;background:rgba(255,255,255,0.03);border:1px solid ${waterRem <= 0 ? "rgba(239,68,68,0.35)" : "var(--border)"};margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
              <div>
                <div style="font-weight:700;font-size:14px;">🌿 ${escapeHtml(p.name)}</div>
                <div style="font-size:12px;color:var(--muted);">${p.species ? escapeHtml(p.species) + " • " : ""}${escapeHtml(p.location || "Salon")} • ☀️ ${escapeHtml(p.lightNeed || "Dolaylı ışık")}</div>
              </div>
              <button class="btn btn-xs btn-ghost" style="color:#fca5a5;" onclick="deletePlant(${p.id})">✕</button>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin:7px 0;">
              ${waterBadge}
              <span class="pill" style="font-size:12px;">🪴 Toprak: ${repotRem <= 0 ? "Değişim zamanı!" : Math.ceil(repotRem / 30) + " ay"}</span>
              <span class="pill" style="font-size:12px;">🧪 Gübre: ${fertRem <= 0 ? "Zamanı geldi" : fertRem + "g"}</span>
            </div>
            ${kedi === "zehirli" ? `<div style="font-size:12px;color:#fcd34d;margin-bottom:7px;">🐈 Kediler için zehirli. Luna ve Ra'nın yetişemeyeceği bir yerde dursun.</div>` : kedi === "guvenli" ? `<div style="font-size:12px;color:#6ee7b7;margin-bottom:7px;">🐈 Kediler için zararsız</div>` : ""}
            ${p.sulamaSor ? `<div style="font-size:12px;margin-bottom:5px;">En son ne zaman suladın?</div>
            <div class="chip-row" style="margin-bottom:7px;flex-wrap:wrap;">${[["Bugün", 0], ["2-3 gün önce", 3], ["Bir hafta önce", 7], ["Bilmiyorum", null]].map(([ad, g]) => `<button class="chip" onclick="setPlantWatered(${p.id},${g})">${ad}</button>`).join("")}</div>` : ""}
            ${window.bitkiEk?.(p, waterRem, test) || ""}
            ${p.careTip ? `<div style="font-size:12px;color:#cbd5e1;margin-bottom:7px;">💡 ${escapeHtml(p.careTip)}</div>` : ""}
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn btn-xs btn-cyan" onclick="logPlantAction(${p.id},'water')">💧 Suladım</button>
              <button class="btn btn-xs btn-ghost" onclick="logPlantAction(${p.id},'fert')">🧪 Gübre</button>
              <button class="btn btn-xs btn-ghost" onclick="logPlantAction(${p.id},'repot')">🪴 Toprak</button>
              <label class="btn btn-xs btn-purple" style="cursor:pointer;">
                ${isBusy ? "⏳ İnceleniyor..." : "📸 Yaprak Doktoru"}
                <input type="file" accept="image/*" capture="environment" style="display:none;" ${plantBusyId ? "disabled" : ""} onchange="handleLeafDoctorPhoto(${p.id}, event)" />
              </label>
              ${p.hasta ? "" : `<button class="btn btn-xs btn-ghost" onclick="bitkiHasta(${p.id})">🩺 Hasta odası</button>`}
            </div>
            ${p.lastDiagnosis?.text ? `
              <div style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(139,92,246,0.10);border:1px solid rgba(139,92,246,0.28);font-size:12px;line-height:1.45;white-space:pre-wrap;">
                <div style="font-weight:700;color:#c4b5fd;margin-bottom:3px;">🩺 Yaprak Doktoru (${escapeHtml(p.lastDiagnosis.date || "")})</div>${escapeHtml(p.lastDiagnosis.text)}
              </div>
            ` : ""}
          </div>
        `;
      }).join("") : `
        <div class="empty" style="padding:16px 8px;">
          Henüz bitki eklenmedi. Çiçeklerinin fotoğrafını çek, AI türünü tanıyıp sulama & toprak takvimini otomatik kursun!
        </div>
      `}
    </div>
  `;
}
