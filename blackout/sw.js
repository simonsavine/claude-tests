// Keeps a copy of the game on the device. Online you always get the newest version; offline you get the saved one.
const STORE = 'blackout-37', // raise this number, and the one in index.html, with every release: it is how installed copies notice
   FILES = ['./', 'css/ui.css', 'css/hits.css', 'manifest.json', 'vendor/three.min.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', ...['words', 'voices-roof', 'flat', 'scans', 'furniture', 'bathroom', 'textures', 'painter', 'recorded', 'air', 'clothes', 'shards', 'breaks', 'scene', 'people', 'men', 'crew', 'folk', 'real', 'voices', 'gunshots', 'guns', 'audio', 'hand-shape', 'hands', 'shotgun-shape', 'gun', 'mission', 'minds', 'flashbang', 'range', 'view', 'rich', 'roof', 'ui', 'hits', 'coach', 'main', 'rifle-shape', 'moves', 'motion'].map(f => `js/${f}.js`)];
addEventListener('install', e => e.waitUntil(caches.open(STORE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => skipWaiting())));
addEventListener('message', e => { if (e.data?.keep) e.waitUntil(caches.open(STORE).then(c => c.add(e.data.keep)).catch(() => {})); }); // what the page fetched before this was running, such as the French voices
addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== STORE).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request, new URL(e.request.url).origin === location.origin ? { cache: 'no-cache' } : {}).then(r => { if (r.ok || r.type === 'opaque') { const copy = r.clone(); caches.open(STORE).then(c => c.put(e.request, copy)).catch(() => {}); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
