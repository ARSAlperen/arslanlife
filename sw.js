// ArslanLife v8.2.3 — Network-First + Offline Fallback Service Worker
// İnternet varken her zaman en güncel sürümü çeker; spor salonu gibi şebekenin koptuğu
// veya 8 sn'den uzun takıldığı ortamlarda son çalışan sürümü önbellekten anında açar.
const CACHE_NAME = "arslanlife-netfirst-v9.89.0";
const GEZI = "arslanlife-gezi"; // gezi rehberinin fotoğrafları; sürüm değişince silinmez
const UCUS = "arslanlife-ucus"; // uçuş paketinin fotoğrafları
const HAREKET = "arslanlife-hareket"; // spor hareketlerinin anlatım fotoğrafları; sürüm değişince silinmez
const HAREKET_KOK = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/";
const HARITA = "arslanlife-harita"; // oyun haritasının karoları ve noktaları; sürüm değişince silinmez
const NETWORK_TIMEOUT_MS = 8000;
const SAYFA_BEKLEME_MS = 3000; // sayfanın tamamı bu sürede inmezse telefondaki kopya açılır
const SHELL_PRECACHE = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/style.css?v=9.89.0",
  "./css/gemini.css?v=9.89.0"
];

// Yeni sürüm devreye girmeden uygulamanın bütün dosyaları iner: index.html'den başlayıp import ve url() izlenir.
// Bağlantı koparsa kurulum başarısız sayılır, telefonda eski sürüm eksiksiz kalır.
function dosyaAdlari(metin, tur) {
  if (tur === "js") {
    const statik = [...metin.matchAll(/(?:\bfrom\s*|\bnew URL\(\s*)["'](\.{1,2}\/[^"'$]+)["']/g)].map((m) => m[1]);
    const dinamik = [...metin.matchAll(/\bimport\s*\(\s*["'](\.{1,2}\/[^"'$]+)["']/g)].map((m) => m[1]);
    return { statik, dinamik };
  }
  const kalip = tur === "html" ? /["']((?!\/)[\w./-]+\.(?:js|css|json|png)(?:\?v=[\w.]+)?)["']/g
    : /url\(\s*["']?((?!https?:|data:|#)[^"')\s]+)/g;
  return { statik: [...metin.matchAll(kalip)].map((m) => m[1]), dinamik: [] };
}

// Aşama 1: çekirdek kabuk + statik import grafiği önce iner; Aşama 2: tembel (dinamik) modüller 6'lı paketlerle iner.
async function uygulamayiIndir(cache) {
  const gorulen = new Set();
  const ertelenen = [];
  const indir = async (adres, ertele = true) => {
    if (gorulen.has(adres)) return;
    gorulen.add(adres);
    const res = await fetch(adres, { cache: "no-cache" });
    if (!res.ok) return;
    const tur = (new URL(adres).pathname.match(/\.(html|css|js)$/) || [])[1];
    const metin = tur ? await res.clone().text() : "";
    await cache.put(adres, res);
    if (!tur) return;
    const { statik, dinamik } = dosyaAdlari(metin, tur);
    if (ertele) dinamik.forEach((a) => ertelenen.push(new URL(a, adres).href));
    else statik.push(...dinamik);
    await Promise.all(statik.map((a) => indir(new URL(a, adres).href, ertele)));
  };
  await Promise.all(SHELL_PRECACHE.concat("./manifest.json").map((u) => indir(new URL(u, self.location.href).href, true)));
  for (let i = 0; i < ertelenen.length; i += 6) {
    await Promise.all(ertelenen.slice(i, i + 6).map((u) => indir(u, false)));
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(uygulamayiIndir)
      .then(() => self.skipWaiting())
  );
});

// Sürüm numarası taşımayan kopyalar (veri dosyaları, görseller) yenisi gelene kadar eski önbellekten taşınır.
async function eskidenTasi(adlar) {
  const yeni = await caches.open(CACHE_NAME);
  for (const ad of adlar) {
    const eski = await caches.open(ad);
    for (const istek of await eski.keys()) {
      if (new URL(istek.url).searchParams.has("v") || (await yeni.match(istek))) continue;
      const res = await eski.match(istek);
      if (res) await yeni.put(istek, res);
    }
  }
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then(async (keys) => {
        const eskiler = keys.filter((k) => k !== CACHE_NAME && k !== GEZI && k !== HARITA && k !== UCUS && k !== HAREKET);
        await eskidenTasi(eskiler).catch(() => {});
        await Promise.all(eskiler.map((k) => caches.delete(k)));
      })
      .then(() => self.clients.claim())
  );
});

function isCacheableAppAsset(request) {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return false;
  if (url.searchParams.has("reset")) return false;
  if (request.mode === "navigate") return true;
  return /\.(html|js|css|json|png|svg|ico|webp|jpg|jpeg|woff2)$/i.test(url.pathname) || url.pathname.endsWith("/");
}

function fetchWithTimeout(request, timeoutMs) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error("sw_network_timeout"));
      }
    }, timeoutMs);
    fetch(request, { cache: "no-cache" }).then((res) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(res);
      }
    }).catch((err) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(err);
      }
    });
  });
}

async function matchFromCache(request) {
  const cache = await caches.open(CACHE_NAME);
  let hit = await cache.match(request);
  if (hit) return hit;

  if (request.mode === "navigate") {
    hit = (await cache.match("./index.html")) || (await cache.match("./"));
    if (hit) return hit;
  }

  // Son çare: ?v= sorgusu eşleşmese bile çevrimdışıyken aynı dosyayı döndür
  hit = await cache.match(request, { ignoreSearch: true });
  return hit || null;
}

// Sayfa (index.html): yavaş ağda başlığı gelip gövdesi takılan cevap ekranı bembeyaz bırakıyordu; gövde tam inmeden verilmez.
// Önbelleğe yalnız bu sürümün sayfası yazılır: yeni sayfa, dosyaları henüz inmemiş eski önbelleğe karışmasın.
async function sayfaAc(event) {
  const cache = await caches.open(CACHE_NAME), kopya = await matchFromCache(event.request);
  const ag = fetch(event.request, { cache: "no-cache" }).then(async (res) => {
    if (!res.ok || res.type !== "basic") return res;
    const metin = await res.text(), basliklar = { "Content-Type": res.headers.get("Content-Type") || "text/html; charset=utf-8" };
    const yap = () => new Response(metin, { status: res.status, headers: basliklar });
    if (metin.includes(`style.css?v=${CACHE_NAME.split("-v")[1]}"`)) await cache.put("./index.html", yap()).catch(() => {});
    return yap();
  });
  if (!kopya) return ag;
  event.waitUntil(ag.catch(() => {}));
  return Promise.race([ag.catch(() => kopya), new Promise((r) => setTimeout(() => r(kopya), SAYFA_BEKLEME_MS))]);
}

function isImmutableVersionedAsset(request) {
  const url = new URL(request.url);
  return url.searchParams.has("v") && /\.(js|css)$/i.test(url.pathname);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  // Harita karosu bir kez iner, sonra telefondan gelir (adres sabit bir sürüme ait, değişmez).
  if (request.method === "GET" && request.url.startsWith("https://raw.githubusercontent.com/rolux/gtadb.org/")) {
    event.respondWith(caches.open(HARITA).then(async (d) => {
      const x = await d.match(request.url);
      if (x) return x;
      const r = await fetch(request);
      if (r.ok) d.put(request.url, r.clone()).catch(() => {});
      return r;
    }));
    return;
  }
  // Hareket anlatımı fotoğrafı bir kez iner; salonda internet olmasa da açılır.
  if (request.method === "GET" && request.url.startsWith(HAREKET_KOK)) {
    event.respondWith(caches.open(HAREKET).then(async (d) => {
      const x = await d.match(request.url);
      if (x) return x;
      const r = await fetch(request);
      if (r.ok) d.put(request.url, r.clone()).catch(() => {});
      return r;
    }));
    return;
  }
  // Rehber için indirilmiş fotoğraf telefondan verilir, gerisi her zamanki yoldan gider.
  if (request.method === "GET" && request.destination === "image" && !request.url.startsWith(self.location.origin)) {
    event.respondWith(caches.open(GEZI).then((d) => d.match(request.url)).then((x) => x || caches.open(UCUS).then((u) => u.match(request.url))).then((x) => x || fetch(request)));
    return;
  }
  if (!isCacheableAppAsset(request)) return;

  if (request.mode === "navigate") {
    event.respondWith(sayfaAc(event));
    return;
  }

  event.respondWith((async () => {
    // Versiyonlu (?v=X.Y.Z) JS/CSS dosyaları değişmezdir: Cache-First ile iPhone açılış hızını ve kararlılığını koru
    if (isImmutableVersionedAsset(request)) {
      const cache = await caches.open(CACHE_NAME);
      const exactHit = await cache.match(request);
      if (exactHit) return exactHit;
      try {
        const netRes = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS);
        if (netRes && netRes.ok && netRes.type === "basic") {
          cache.put(request, netRes.clone()).catch(() => {});
        }
        return netRes;
      } catch {
        const fallback = await matchFromCache(request);
        if (fallback) return fallback;
        throw new Error("sw_versioned_fetch_failed");
      }
    }

    try {
      const networkRes = await fetchWithTimeout(request, NETWORK_TIMEOUT_MS);
      if (networkRes && networkRes.ok && networkRes.type === "basic") {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, networkRes.clone()).catch(() => {});
      }
      return networkRes;
    } catch {
      const cached = await matchFromCache(request);
      if (cached) return cached;
      return fetch(request);
    }
  })());
});

// ---- Uygulamanın kendi bildirimi ----
// Gövde bildirim/worker.js'ten gelir: { notification: { title, body, navigate, silent, tag, app_badge } }
self.addEventListener("push", (event) => {
  let n = {};
  try { n = event.data.json().notification || {}; } catch {}
  // app_badge: ana ekrandaki simgenin köşesindeki sayı (js/simge.js).
  const rozet = n.app_badge == null || !("setAppBadge" in self.navigator) ? null : (Number(n.app_badge) > 0 ? self.navigator.setAppBadge(Number(n.app_badge)) : self.navigator.clearAppBadge()).catch(() => {});
  event.waitUntil(Promise.all([rozet, self.registration.showNotification(n.title || "ArslanLife", {
    body: n.body || "", icon: "icon-japonya.png", lang: "tr", silent: Boolean(n.silent), ...(n.tag ? { tag: n.tag } : {}), data: { adres: n.navigate || "" }
  })]));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const adres = event.notification.data?.adres || self.registration.scope;
  event.waitUntil((async () => {
    const acik = (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).find((c) => c.url.startsWith(self.registration.scope));
    if (!adres.startsWith(self.registration.scope) || !acik) return self.clients.openWindow(adres);
    acik.postMessage({ tur: "bildirim", adres });
    return acik.focus();
  })());
});
