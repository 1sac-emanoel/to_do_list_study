// Service worker: guarda os arquivos do app para abrir sem internet.
// Dados do estudo ficam no aparelho (localStorage); a API nunca é guardada em cache.
const CACHE = 'studyquest-v8';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'rules.json', 'css/styles.css',
  'fonts/fraunces-600.woff2', 'fonts/fraunces-700.woff2',
  'js/main.js', 'js/state.js', 'js/sync.js', 'js/engine.js', 'js/dom.js', 'js/icons.js', 'js/mode.js',
  'js/palette.js', 'js/theme.js', 'js/worlds.js', 'js/rewards.js', 'js/iso.js', 'js/dial.js', 'js/audio.js',
  'js/pixel/sprites.js', 'js/pixel/scenes.js', 'js/pixel/geometry.js', 'js/pixel/props.js', 'js/pixel/ornaments.js',
  'js/views/home.js', 'js/views/tasks.js', 'js/views/trail.js', 'js/views/progress.js',
  'js/views/profile.js', 'js/views/parts.js', 'js/views/celebrate.js', 'js/views/onboarding.js',
  'js/views/ambiente.js', 'js/views/group.js', 'js/views/account.js', 'js/views/tutorial.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'icons/painted/trio-sherwood.jpg', 'icons/painted/house-cutaway.jpg',
  'icons/painted/room-quarto.jpg', 'icons/painted/room-biblioteca.jpg', 'icons/painted/room-observatorio.jpg',
  'icons/painted/forest-sherwood-1.jpg', 'icons/painted/forest-sherwood-2.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Rede primeiro (pega atualizações quando online), cache como reserva offline.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match('index.html'))),
  );
});
