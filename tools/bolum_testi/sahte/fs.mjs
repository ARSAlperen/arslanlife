export const STORE = globalThis.__STORE = globalThis.__STORE || new Map();
const listeners = globalThis.__LIS = globalThis.__LIS || [];
export const stats = globalThis.__STATS = globalThis.__STATS || { writes: 0, reads: 0 };
const clone = (v) => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
function deepMerge(a, b) { const o = { ...(a || {}) }; for (const [k, v] of Object.entries(b)) o[k] = isObj(v) && isObj(o[k]) ? deepMerge(o[k], v) : v; return o; }
function checkUndef(v, p = "") { if (v === undefined) throw new Error("undefined at " + p); if (Array.isArray(v)) v.forEach((x, i) => checkUndef(x, p + "[" + i + "]")); else if (isObj(v)) Object.entries(v).forEach(([k, x]) => checkUndef(x, p + "." + k)); }
export const getFirestore = () => ({});
export const doc = (db, ...s) => ({ path: s.join("/") });
export const collection = (db, ...s) => ({ path: s.join("/"), coll: true });
export const query = (c) => c; export const orderBy = () => 0; export const limit = () => 0;
const snap = (path) => { const d = STORE.get(path); return { id: path.split("/").pop(), exists: () => d !== undefined, data: () => clone(d), metadata: {} }; };
function write(path, data, merge) { checkUndef(data, path); stats.writes++; STORE.set(path, merge ? deepMerge(STORE.get(path), clone(data)) : clone(data)); }
function notify(paths) { for (const l of listeners) l(paths); }
export async function setDoc(ref, data, opt) { write(ref.path, data, opt?.merge); notify([ref.path]); }
export async function getDoc(ref) { if (globalThis.__OKUMA) throw Object.assign(new Error("x"), { code: "unavailable" }); stats.reads++; return snap(ref.path); }
const kids = (cp) => [...STORE.keys()].filter(p => p.startsWith(cp + "/") && p.slice(cp.length + 1).indexOf("/") < 0);
export const getDocFromServer = getDoc;
export async function getDocs(c) { const l = kids(c.path).map(snap); stats.reads += l.length; return { forEach: f => l.forEach(f), docs: l }; }
export async function runTransaction(db, fn) {
  const buf = []; const tx = { get: async (r) => { stats.reads++; return snap(r.path); }, set: (r, d, o) => { buf.push([r.path, d, o?.merge]); return tx; } };
  const out = await fn(tx);
  if (globalThis.__BEFORE_COMMIT) await globalThis.__BEFORE_COMMIT();
  buf.forEach(([p, d, m]) => write(p, d, m)); notify(buf.map(b => b[0])); return out;
}
export function writeBatch() { const buf = []; return { set(r, d, o) { buf.push([r.path, d, o?.merge]); }, async commit() { if (globalThis.__FAIL) throw Object.assign(new Error("x"), { code: "unavailable" }); buf.forEach(([p, d, m]) => write(p, d, m)); notify(buf.map(b => b[0])); } }; }
export function onSnapshot(ref, cb, err) {
  if (ref.coll) {
    let known = new Map();
    const fire = () => { const now = new Map(kids(ref.path).map(p => [p, JSON.stringify(STORE.get(p))])); const ch = [];
      for (const [p, j] of now) if (known.get(p) !== j) ch.push({ type: known.has(p) ? "modified" : "added", doc: snap(p) });
      for (const p of known.keys()) if (!now.has(p)) ch.push({ type: "removed", doc: snap(p) });
      known = now; if (ch.length || !fire.once) { fire.once = true; cb({ docChanges: () => ch, metadata: { hasPendingWrites: Boolean(globalThis.__BEKLEYEN) }, forEach: f => [...now.keys()].map(snap).forEach(f) }); } };
    const l = (paths) => { if (paths.some(p => p.startsWith(ref.path + "/"))) setTimeout(fire, 0); };
    listeners.push(l); setTimeout(fire, 0); return () => listeners.splice(listeners.indexOf(l), 1);
  }
  const l = (paths) => { if (paths.includes(ref.path)) setTimeout(() => cb(snap(ref.path)), 0); };
  listeners.push(l); setTimeout(() => cb(snap(ref.path)), 0); return () => listeners.splice(listeners.indexOf(l), 1);
}
