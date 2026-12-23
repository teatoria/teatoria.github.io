// Застосунок відкривається без інтернету. Після зміни файлів збільш номер версії.
const CACHE = 'teatoria-14';
const FILES = ['./', 'app.js', 'b-aromat.webp', 'b-bilyi.webp', 'b-chervonyi.webp', 'b-haba.webp', 'b-heicha.webp', 'b-shen.webp', 'b-shu.webp', 'b-svii.webp', 'b-ulun-serednii.webp', 'b-ulun-svitlyi.webp', 'b-ulun-temnyi.webp', 'b-zelenyi.webp', 'b-zhovtyi.webp', 'g-aromat.webp', 'g-bilyi.webp', 'g-chervonyi.webp', 'g-haba.webp', 'g-heicha.webp', 'g-shen.webp', 'g-shu.webp', 'g-skrynia.webp', 'g-svii.webp', 'g-ulun-serednii.webp', 'g-ulun-svitlyi.webp', 'g-ulun-temnyi.webp', 'g-zelenyi.webp', 'g-zhovtyi.webp', 'hory.css', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'index.html', 'lystia.webp', 'manifest.webmanifest', 'onest-cyrillic.woff2', 'onest-latin.woff2', 'p-aromat.webp', 'p-bilyi.webp', 'p-chervonyi.webp', 'p-haba.webp', 'p-heicha.webp', 'p-shen.webp', 'p-shu.webp', 'p-svii.webp', 'p-ulun-serednii.webp', 'p-ulun-svitlyi.webp', 'p-ulun-temnyi.webp', 'p-zelenyi.webp', 'p-zhovtyi.webp', 'polytsia.webp', 'style.css', 'tuman.webp'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith('teatoria-') && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.open(CACHE)
    .then((cache) => cache.match(event.request, { ignoreSearch: true }))
    .then((hit) => hit || fetch(event.request)));
});
