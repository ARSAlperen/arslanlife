// ================= KOÇ JR: HAZIR ERKEK SESİ KAYITLARI =================
// scripts/koc_ses.py sık kullanılan cümleleri bir kez seslendirip ses/koc/ altına koyar.
// Kayıt telefonda Web Audio ile çalar: kota harcamaz, beklemez, Apple Music'le birlikte duyulur.
// Cümlenin her parçasının kaydı yoksa null döner, koç sesi başka yoldan üretir.
const KOK = "./ses/koc/";
let listeSozu = null;

// scripts/koc_ses.py içindeki anahtar() ile aynı olmalı.
export const sesAnahtari = (t) => String(t || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

function liste() {
  listeSozu ||= fetch(`${KOK}liste.json`, { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => { listeSozu = null; return {}; });
  return listeSozu;
}

// Metni, kaydı olan en uzun ardışık cümle parçalarıyla kaplar.
export function sesKapla(metin, kayitlar) {
  const parcalar = String(metin || "").split(/(?<=[.!?,:])\s+/).filter((p) => sesAnahtari(p));
  const dosyalar = [];
  for (let i = 0; i < parcalar.length;) {
    let j = parcalar.length;
    while (j > i && !kayitlar[sesAnahtari(parcalar.slice(i, j).join(" "))]) j--;
    if (j === i) return null;
    dosyalar.push(kayitlar[sesAnahtari(parcalar.slice(i, j).join(" "))]);
    i = j;
  }
  return dosyalar.length ? dosyalar : null;
}

export async function hazirSesBul(metin) {
  return indir(sesKapla(metin, await liste()));
}

// Canlı ses gelmediğinde susmak yerine: kaydı olan tam cümleler çalınır, olmayanlar atlanır.
export async function hazirSesKismi(metin) {
  const kayitlar = await liste();
  const l = String(metin || "").split(/(?<=[.!?])\s+/).flatMap((c) => sesKapla(c, kayitlar) || []);
  return indir(l.length ? l : null);
}

async function indir(dosyalar) {
  if (!dosyalar) return null;
  try {
    const veriler = await Promise.all(dosyalar.map(async (d) => {
      const r = await fetch(KOK + d);
      if (!r.ok) throw new Error(String(r.status));
      return r.arrayBuffer();
    }));
    return { parcalar: veriler };
  } catch {
    return null;
  }
}
