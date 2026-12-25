const mem = {};
globalThis.localStorage = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; }, clear() { for (const k in mem) delete mem[k]; } };
const el = () => new Proxy(function(){}, { get: (t, p) => (p === Symbol.toPrimitive ? () => "" : el()), apply: () => el(), set: () => true });
globalThis.document = el(); globalThis.window = globalThis; Object.defineProperty(globalThis, "navigator", { value: { onLine: true, userAgent: "node" }, configurable: true });
globalThis.location = { search: "", hash: "", href: "http://x/", origin: "http://x" };
globalThis.addEventListener = () => {}; globalThis.removeEventListener = () => {};
