/* خدمة العمل بدون إنترنت — تطبيق القرآن الكريم */
const VERSION = "quran-shell-v2";
const AUDIO = "quran-audio-v1";
const SHELL = [
  "./",
  "index.html",
  "quran-data.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png"
];

const AUDIO_HOSTS = ["everyayah.com", "quranicaudio.com", "islamic.network"];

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

function isAudioHost(host) {
  return AUDIO_HOSTS.some((h) => host === h || host.endsWith("." + h));
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // صوت التلاوة: الشبكة أولًا (عشان أي رد بايظ أو قديم في الكاش ما يمنعش التشغيل)،
  // والكاش بديل لما مفيش نت.
  if (isAudioHost(url.hostname)) {
    e.respondWith((async () => {
      const cache = await caches.open(AUDIO);
      try {
        const res = await fetch(req);
        if (res && (res.ok || res.status === 206)) return res;
        const hit = await cache.match(req.url, { ignoreSearch: true });
        if (hit) return hit;
        return res;
      } catch (err) {
        const hit = await cache.match(req.url, { ignoreSearch: true });
        if (hit) return hit;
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
