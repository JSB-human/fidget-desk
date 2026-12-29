const CACHE_NAME = 'fidget-desk-v27';
const TOYS = ['bubble', 'keys', 'switches', 'safe', 'spinner', 'slime', 'cradle', 'dice', 'sand', 'pond', 'ink', 'kalimba', 'musicbox', 'fire',
  'soap', 'cube', 'zip', 'magnet', 'marble', 'windup', 'bowl', 'garden', 'snow', 'blocks', 'pen', 'pins', 'chime', 'mist'];
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './sound.js',
  './notes.js',
  './app.js',
  './manifest.json',
  './icon.svg'
];
// 입체 도구: 화면이 뜬 다음 천천히 받아 두어 연결이 끊겨도 만질 수 있게 한다
const HEAVY = [
  './vendor/three.module.min.js',
  './vendor/three.core.min.js',
  './vendor/cannon-es.min.js',
  './toys/kit.js',
  './toys/world.js',
  './toys/foley.js',
  ...TOYS.map((id) => `./toys/${id}.js`),
  ...TOYS.map((id) => `./img/${id}.webp?v=27`),
  './img/keys-wide.webp?v=27',
  './img/marble-wide.webp?v=27',
  ...['pond', 'keys', 'fire', 'musicbox'].map((id) => `./img/mood-${id}.webp`)
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('fidget-desk-') && k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => { caches.open(CACHE_NAME).then((c) => Promise.allSettled(HEAVY.map((u) => c.add(u)))); })
  );
});

// 늘 새것을 먼저 받고, 연결이 끊기면 담아 둔 것을 쓴다
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return; // 광고와 글꼴은 건드리지 않는다
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
