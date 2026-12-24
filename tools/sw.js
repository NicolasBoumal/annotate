// The generated manifest contains only local, published lecture assets.
const prefix = 'annotate:' + self.registration.scope + ':';
const name = prefix + revision;
self.addEventListener('install', event => event.waitUntil(
  caches.open(name).then(cache => cache.addAll(files.map(path => new Request(path,{cache:'reload'}))))
));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(prefix) && key !== name) await caches.delete(key);
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const path = request.url.slice(self.registration.scope.length).split('?')[0] || 'index.html';
  if (!files.includes(path)) return;
  event.respondWith(caches.open(name).then(async cache => (await cache.match(path)) || fetch(request)));
});
