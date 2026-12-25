const map = { "firebase-app.js": "app.mjs", "firebase-firestore.js": "fs.mjs", "firebase-auth.js": "auth.mjs" };
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("https://www.gstatic.com/")) { const f = map[spec.split("/").pop()]; return { url: new URL("./sahte/" + f, import.meta.url).href, shortCircuit: true }; }
  return next(spec, ctx);
}
