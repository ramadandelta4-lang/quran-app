/* خدمة العمل بدون إنترنت — تطبيق القرآن الكريم */
const VERSION = "quran-shell-v1";
const AUDIO = "quran-audio-v1";
const SHELL = [
  "./",
  "index.html",
  "quran-data.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k !== VERSION && k !== AUDIO).map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // صوت التلاوة: من الكاش أولًا (المحمّل يعمل بدون إنترنت)، ثم الشبكة
  if (url.hostname.endsWith("everyayah.com")) {
    e.respondWith((async () => {
      const cache = await caches.open(AUDIO);
      const hit = await cache.match(req.url, { ignoreSearch: true });
      if (hit) return hit;
      try {
        return await fetch(req);
      } catch (err) {
        return new Response("", { status: 503, statusText: "offline" });
      }
    })());
    return;
  }

  if (url.origin !== location.origin) return;

  // فتح التطبيق: من الكاش
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      const cache = await caches.open(VERSION);
      return (
        (await cache.match("index.html")) ||
        (await cache.match("./")) ||
        fetch(req)
      );
    })());
    return;
  }

  // بقية الملفات
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      return new Response("", { status: 504, statusText: "offline" });
    }
  })());
});
