// "Odana koy": ürünün gerçek ölçüsünde kutu, iPhone'un AR Quick Look görüntüleyicisinde odaya yerleşir.
// USDZ sıkıştırılmamış bir zip'tir; içindeki her dosyanın verisi 64 baytlık sınırda başlamalıdır.
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function usdzPaketle(ad, metin) {
  const v = new TextEncoder().encode(metin), a = new TextEncoder().encode(ad), bas = 30 + a.length, ek = (64 - ((bas + 4) % 64)) % 64 + 4, c = crc(v);
  const son = bas + ek + v.length, o = new Uint8Array(son + 46 + a.length + 22), d = new DataView(o.buffer);
  d.setUint32(0, 0x04034b50, true); d.setUint16(4, 20, true); d.setUint16(12, 0x21, true); d.setUint32(14, c, true); d.setUint32(18, v.length, true); d.setUint32(22, v.length, true); d.setUint16(26, a.length, true); d.setUint16(28, ek, true);
  o.set(a, 30); d.setUint16(bas, 0x1986, true); d.setUint16(bas + 2, ek - 4, true); o.set(v, bas + ek);
  d.setUint32(son, 0x02014b50, true); d.setUint16(son + 4, 20, true); d.setUint16(son + 6, 20, true); d.setUint16(son + 14, 0x21, true); d.setUint32(son + 16, c, true); d.setUint32(son + 20, v.length, true); d.setUint32(son + 24, v.length, true); d.setUint16(son + 28, a.length, true);
  o.set(a, son + 46);
  const e = son + 46 + a.length;
  d.setUint32(e, 0x06054b50, true); d.setUint16(e + 8, 1, true); d.setUint16(e + 10, 1, true); d.setUint32(e + 12, 46 + a.length, true); d.setUint32(e + 16, son, true);
  return o;
}
const n = (x) => Number(x.toFixed(4));
function kup(ad, [x0, y0, z0], [x1, y1, z1], malzeme) {
  const p = [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]].map(k => `(${k.map(n).join(", ")})`).join(", ");
  return `    def Mesh "${ad}" (prepend apiSchemas = ["MaterialBindingAPI"]) {
      uniform token subdivisionScheme = "none"
      int[] faceVertexCounts = [4, 4, 4, 4, 4, 4]
      int[] faceVertexIndices = [0, 1, 2, 3, 5, 4, 7, 6, 1, 5, 6, 2, 4, 0, 3, 7, 3, 2, 6, 7, 4, 5, 1, 0]
      point3f[] points = [${p}]
      rel material:binding = </Kok/Malzeme/${malzeme}>
    }`;
}
// Ölçüler santimetre; tabanı yerde duran, kenarları koyu, yüzleri yarı saydam kutu.
export function kutuUsda({ en, boy, derinlik }) {
  const X = en / 200, Y = boy / 100, Z = derinlik / 200, t = Math.max(0.004, Math.min(0.012, Math.min(X * 2, Y, Z * 2) * 0.04)), l = [];
  let i = 0;
  for (const y of [0, Y - t]) for (const z of [-Z, Z - t]) l.push(kup(`k${i++}`, [-X, y, z], [X, y + t, z + t], "Kenar"));
  for (const y of [0, Y - t]) for (const x of [-X, X - t]) l.push(kup(`k${i++}`, [x, y, -Z], [x + t, y + t, Z], "Kenar"));
  for (const x of [-X, X - t]) for (const z of [-Z, Z - t]) l.push(kup(`k${i++}`, [x, 0, z], [x + t, Y, z + t], "Kenar"));
  const m = (ad, r, op) => `    def Material "${ad}" {
      token outputs:surface.connect = </Kok/Malzeme/${ad}/S.outputs:surface>
      def Shader "S" {
        uniform token info:id = "UsdPreviewSurface"
        color3f inputs:diffuseColor = (${r})
        float inputs:roughness = 0.6
        float inputs:metallic = 0
        float inputs:opacity = ${op}
        token outputs:surface
      }
    }`;
  return `#usda 1.0
(
  defaultPrim = "Kok"
  metersPerUnit = 1
  upAxis = "Y"
)
def Xform "Kok" (
  assetInfo = { string name = "Kutu" }
  kind = "component"
) {
  token preliminary:anchoring:type = "plane"
  token preliminary:planeAnchoring:alignment = "horizontal"
  def Scope "Malzeme" {
${m("Kenar", "0.97, 0.76, 0.36", 1)}
${m("Yuz", "0.37, 0.83, 0.6", 0.45)}
  }
  def Xform "Kutu" {
${kup("yuz", [-X + t / 2, t / 2, -Z + t / 2], [X - t / 2, Y - t / 2, Z - t / 2], "Yuz")}
${l.join("\n")}
  }
}
`;
}
export const arDestek = () => { const a = document.createElement("a"); return Boolean(a.relList?.supports?.("ar")); };
// Dokunuşun içinde çağrılır. Safari yalnız içinde resim olan "ar" bağlantısını görüntüleyicide açar.
export function odanaKoy(olcu) {
  const url = URL.createObjectURL(new Blob([usdzPaketle("kutu.usda", kutuUsda(olcu))], { type: "model/vnd.usdz+zip" })), a = document.createElement("a");
  a.rel = "ar"; a.href = `${url}#allowsContentScaling=0`; a.download = "kutu.usdz";
  a.appendChild(document.createElement("img"));
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10 * 60000);
}
export const olcuOlur = (o) => (o && ["en", "boy", "derinlik"].every(k => Number(o[k]) > 0 && Number(o[k]) <= 600) ? { en: Number(o.en), boy: Number(o.boy), derinlik: Number(o.derinlik) } : null);
