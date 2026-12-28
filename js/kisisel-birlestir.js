// Kişisel kayıtların bulutla birleşme kuralı. Telefonda gönderilmemiş değişiklik varken buluttaki eski kopya
// onun yerine geçmesin. state.meta.esit[bölüm] = [buluttaki değerin özeti, o sırada telefondaki değerin özeti].

// "bulut": buluttaki alınır. "yerel": telefondaki kalır. "birlestir": ikisi de değişmiş.
export function kisiselKarar(kayit, bulutOz, yerelOz, bekleyen) {
  if (!bekleyen) return "bulut";
  if (!kayit) return "birlestir";
  if (bulutOz === kayit[0]) return "yerel"; // bulutta yeni bir şey yok
  return yerelOz === kayit[1] ? "bulut" : "birlestir";
}

export function ozet(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return `${s.length}.${(h >>> 0).toString(36)}`;
}

const nesne = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const kimlik = (x) => (nesne(x) ? x.id ?? x.date ?? null : null);
const sira = (x) => x.date ?? x.createdAt ?? x.ts ?? x.id;
function yon(l) {
  if (l.length < 2) return 0;
  const artan = l.every((x, i) => !i || !(sira(x) < sira(l[i - 1]))), azalan = l.every((x, i) => !i || !(sira(x) > sira(l[i - 1])));
  return artan === azalan ? 0 : artan ? 1 : -1;
}

// İki tarafın eklediği de kalır; aynı alan iki tarafta farklıysa telefondaki (gönderilmemiş olan) geçerlidir.
// Açık antrenman parça parça birleşmez: telefonda ne varsa (bitmişse boş) odur.
export function kisiselBirlestir(yerel, bulut, alan = "") {
  if (alan === "activeSession") return yerel === undefined ? bulut : yerel;
  if (Array.isArray(yerel) && Array.isArray(bulut)) {
    const hepsi = [...yerel, ...bulut];
    if (hepsi.every(x => kimlik(x) !== null)) {
      const m = new Map(yerel.map(x => [String(kimlik(x)), x]));
      bulut.forEach(x => {
        const k = String(kimlik(x)), y = m.get(k);
        if (!y || (Number(x.updatedAt) || 0) > (Number(y.updatedAt) || 0)) m.set(k, x);
      });
      const l = [...m.values()], d = yon(yerel) || yon(bulut);
      return d ? l.sort((a, b) => (sira(a) < sira(b) ? -d : sira(a) > sira(b) ? d : 0)) : l;
    }
    return hepsi.every(x => typeof x !== "object") ? [...new Set(hepsi)] : yerel;
  }
  if (nesne(yerel) && nesne(bulut)) {
    const o = {};
    new Set([...Object.keys(bulut), ...Object.keys(yerel)]).forEach(k => { o[k] = kisiselBirlestir(yerel[k], bulut[k], k); });
    return o;
  }
  return yerel === undefined || yerel === null ? bulut : yerel;
}

// ---- yedek yükleme: ortak kayıtlar ----
// Ortak kayıt iki kişinindir: yedek yalnız silinmiş ya da kaybolmuş olanları geri getirir. Sonradan eklenenler ve
// eşin değiştirdikleri durur. Geri gelen kayda yeni zaman verilir, yoksa buluttaki silme izi onu yeniden siler.
const bos = (v) => v === undefined || v === null || (typeof v === "object" && !Object.keys(v).length);
export function listeGeriGetir(simdiki = [], yedek = [], an = Date.now()) {
  if (!Array.isArray(yedek) || !yedek.every(x => nesne(x) && x.id != null)) return bos(simdiki) ? yedek : simdiki;
  const canli = new Set((simdiki || []).filter(x => x && !x.deleted).map(x => String(x.id)));
  const gelen = yedek.filter(x => !x.deleted && !canli.has(String(x.id))).map(x => ({ ...x, updatedAt: an }));
  const ids = new Set(gelen.map(x => String(x.id)));
  return [...(simdiki || []).filter(x => !ids.has(String(x?.id))), ...gelen];
}
export function ortakGeriGetir(simdiki = {}, yedek = {}, an = Date.now()) {
  const o = { ...simdiki };
  Object.entries(yedek || {}).forEach(([k, y]) => {
    const s = o[k];
    if (k === "gorev" || k === "alisveris") {
      o[k] = { ...(s || {}) };
      Object.entries(y || {}).forEach(([gun, l]) => { const yeni = listeGeriGetir(o[k][gun] || [], l, an); if (yeni.length) o[k][gun] = yeni; });
    } else if (Array.isArray(y) && (s === undefined || Array.isArray(s))) o[k] = listeGeriGetir(s || [], y, an);
    else if (bos(s)) o[k] = y;
  });
  return o;
}
