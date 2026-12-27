// Tüm vücut planı: A, B, C günleri, kas hedefleri ve ağrı kuralları. Yalnız veri ve küçük okuyucular; ekran ve kurulum tum-program.js içindedir.
// Plan kişinin kaydında açılır (state.spor.coach.plan === "tum"); açılmadıysa hiçbir şey değişmez.
import { state } from "./state.js?v=9.19.0";

export const isTum = () => state.spor?.coach?.plan === "tum" && state.spor?.profileGoal?.hafif === false;
export const ustAcik = () => state.spor?.coach?.ustAcik === true;
export const korunan = () => (Array.isArray(state.spor?.coach?.koru) ? state.spor.coach.koru : []);

const h = (id, name, muscle, sets, reps, rest, alts) => ({ id, name, muscle, sets, reps, rest, alts: [name, ...alts] });
// Ana hareketler makinedir, birer serbest ağırlık durur. Göğüs preste tekrar yüksek tutulur ki hiçbir dönemde ağır tek sete dönmesin.
export const H = {
  press: h("t_legpress", "Leg Press", "ön bacak", 3, "8-10", 120, ["Hack Squat Machine", "Smith Machine Squat"]),
  hip: h("t_hip", "Hip Thrust Machine", "kalça", 3, "8-10", 120, ["Smith Machine Hip Thrust", "Glute Bridge (Dambıl)", "Cable Pull-Through"]),
  lat: h("t_lat", "Neutral-Grip Lat Pulldown", "sırt", 3, "8-12", 90, ["Close-Grip Lat Pulldown (V-Bar)", "Single-Arm Cable Pulldown"]),
  gogus: h("t_gogus", "Chest Press Machine (Nötr Tutuş)", "göğüs", 2, "10-12", 90, ["Cable Chest Press", "Incline Push-Up"]),
  rdl: h("t_rdl", "Dumbbell Romanian Deadlift", "arka bacak", 3, "8-10", 120, ["45° Back Extension", "Smith Machine Romanian Deadlift"]),
  destekliRow: h("t_row_b", "Chest-Supported Row Machine", "sırt", 3, "8-12", 90, ["Seated Cable Row (V-Bar)", "Seated Row Machine"]),
  row: h("t_row_c", "Seated Row Machine", "sırt", 3, "8-12", 90, ["Seated Cable Row (V-Bar)", "Chest-Supported Row Machine"]),
  curl: h("t_legcurl", "Seated Leg Curl", "arka bacak", 3, "10-12", 75, ["Lying Leg Curl"]),
  ext: h("t_legext", "Leg Extension", "ön bacak", 2, "10-15", 75, ["Single-Leg Leg Extension"]),
  goblet: h("t_goblet", "Goblet Squat", "ön bacak", 3, "8-12", 120, ["Dumbbell Split Squat", "Leg Press (Dar Duruş)"]),
  dar: h("t_legpress_dar", "Leg Press (Dar Duruş)", "ön bacak", 3, "10-12", 120, ["Pendulum Squat Machine", "Leg Extension"]),
  geri: h("t_backext", "45° Back Extension", "arka bacak", 3, "10-12", 90, ["Cable Pull-Through"]),
  acma: h("t_abduktor", "Hip Abduction Machine", "kalça", 2, "12-15", 60, ["Cable Hip Abduction"]),
  rotasyon: h("t_rotasyon", "Cable External Rotation", "arka omuz", 2, "12-15", 60, ["Band External Rotation"]),
  karin: h("t_karin", "Dead Bug", "karın", 2, "8-12", 60, ["Cable Pallof Press", "Bird Dog"]),
  triceps: h("t_triceps", "Triceps Rope Pushdown", "triceps", 2, "10-15", 60, ["Straight-Bar Pushdown"]),
  biceps: h("t_biceps", "Cable Biceps Curl", "biceps", 2, "10-15", 60, ["Machine Biceps Curl", "Dumbbell Hammer Curl"])
};
const az = (x, sets) => ({ ...x, sets });
// Dizi içindeki dizi süpersettir. Bacak ve üst vücut dönüşümlü gelir, aynı bölge arka arkaya binmez.
// Üst vücut açıkken her gün yaklaşık 50, kapalıyken 35 dakikadır; ilk iki hafta set azaldığı için daha kısadır.
const GUNLER = {
  A: { ad: "Bacak, sırt, kalça", l: [H.press, H.lat, H.hip, H.gogus, H.curl, H.acma, [H.rotasyon, H.karin]] },
  B: { ad: "Arka bacak, sırt, kol", l: [H.rdl, H.destekliRow, H.dar, H.curl, [az(H.triceps, 3), az(H.biceps, 3)], H.ext, H.karin] },
  C: { ad: "Kalça, sırt, bacak", l: [H.hip, H.row, H.goblet, H.gogus, az(H.ext, 3), [H.acma, H.rotasyon], H.karin] }
};
const ALT_GUNLER = {
  A: { ad: "Bacak, kalça, karın", l: [H.press, H.hip, H.curl, H.acma, az(H.karin, 3)] },
  B: { ad: "Arka bacak, ön bacak", l: [H.geri, H.dar, az(H.acma, 3), H.ext, az(H.karin, 3)] },
  C: { ad: "Kalça ve bacak", l: [H.hip, H.dar, H.curl, H.acma, az(H.karin, 3)] }
};
export const GUN_SIRA = ["A", "B", "C"];
export const gunSablonu = (g) => (ustAcik() ? GUNLER : ALT_GUNLER)[g];

export const TUM_KAS = Object.fromEntries(Object.values(H).map(x => [x.id, x.muscle]));
const ALT_SET = { "ön bacak": [7, 16], "arka bacak": [4, 12], "kalça": [7, 16], "karın": [2, 10] };
const UST_SET = { "sırt": [8, 16], "göğüs": [4, 12], "arka omuz": [3, 10], biceps: [2, 10], triceps: [2, 10] };
export const tumSetler = () => (ustAcik() ? { ...ALT_SET, ...UST_SET } : ALT_SET);

// Antrenmanda "ağrıyan yer" seçilince: yerine geçecek hareket, null ise o gün çıkar.
export const TUM_AGRI = {
  omuz: { t_lat: null, t_gogus: null, t_rotasyon: null, t_goblet: "Leg Press (Dar Duruş)", t_rdl: "45° Back Extension", t_triceps: null },
  dirsek: { t_triceps: null, t_biceps: null, t_lat: null },
  bilek: { t_biceps: "Dumbbell Hammer Curl", t_goblet: "Leg Press (Dar Duruş)", t_gogus: null },
  bel: { t_rdl: null, t_backext: null, t_goblet: "Leg Press (Dar Duruş)", t_row_c: "Chest-Supported Row Machine", t_karin: null },
  diz: { t_legpress: null, t_legpress_dar: null, t_legext: null, t_goblet: null }
};

// Korunan bölgeyi zorlayan hareketler: kişi elle yazarsa uyarılır, koç hiç önermez.
const RISK = {
  omuz: [/overhead|shoulder press|military|arnold|push press|dips?\b|upright|behind|ense|\bfly\b|pec deck|pullover|snatch|jerk|bench press|barbell press|barbell squat|back squat|omuz press|lateral raise|yan omuz|barfiks|pull-?up/, "baş üstü, kolu geriye götüren ve sert hareketler"],
  dirsek: [/skull|overhead.*extension|close-grip bench|dips?\b|barbell curl/, "dirseği derin büken ağır hareketler"],
  bilek: [/barbell curl|push-?up|şınav|front squat/, "bileği geriye büken hareketler"],
  bel: [/deadlift|good morning|bent-?over|barbell row|barbell squat|back squat|sit-?up|mekik/, "beli yükle büken hareketler"],
  diz: [/jump|zıpla|sissy|leg extension|lunge|pistol/, "dizi derin büken ve zıplatan hareketler"]
};
export function riskNotu(ad) {
  // Türkçe küçültme "Dips"i bozmaz ama "INCLINE"i bozar; iki yazım da denenir.
  const n = [String(ad || "").toLowerCase(), String(ad || "").toLocaleLowerCase("tr-TR")], yer = korunan().find(k => n.some(x => RISK[k]?.[0].test(x)));
  return yer ? `${yer[0].toLocaleUpperCase("tr-TR")}${yer.slice(1)} için korunan listede. Bunun yerine listedeki hareketlerden birini seç.` : "";
}
export const korumaSozu = () => korunan().filter(k => RISK[k]).map(k => `${k}: ${RISK[k][1]} yasak, asla önerme`).join("; ");
