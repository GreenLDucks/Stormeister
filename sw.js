// Service worker: appen åbner hurtigt og virker uden net.
// Hæv tallet i VERSION, hver gang du ændrer en fil, så telefonen henter den nye udgave.
const PREFIX = 'stormester-';
const VERSION = PREFIX + 'v3';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/config.js', 'js/store.js', 'js/ui.js', 'js/score.js', 'js/clips.js', 'js/vendor/supabase.js',
  'lyd.bin', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // Slet kun egne gamle caches: andre apps på samme github.io-adresse har deres egne.
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const cached = () => caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true })
    .then(r => r || (req.mode === 'navigate' ? c.match('index.html') : undefined)));
  // Nettet først, men højst 3 sekunder: dårligt wi-fi må ikke låse appen.
  e.respondWith((async () => {
    const net = fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    });
    net.catch(() => {});
    const slow = new Promise(r => setTimeout(r, 3000)).then(cached);
    try { return (await Promise.race([net, slow])) || await net; }
    catch { return (await cached()) || Response.error(); }
  })());
});
