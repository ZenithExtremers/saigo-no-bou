// 公開のたびに VER を変える。ファイルは毎回サーバーに新しい版を確かめ、つながらない時だけ保存分を使う
const VER = 'saigo-no-bou-1.0.1';
const FILES = ['./', 'index.html', 'css/style.css', 'js/main.js', 'js/data.js', 'js/sim.js', 'js/island.js', 'js/render.js', 'js/replay.js', 'js/audio.js', 'fonts/dela.woff2', 'fonts/dela-latin.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(VER).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('saigo-no-bou-') && x !== VER).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(VER);
    try {
      const n = await Promise.race([fetch(r.url, { cache: 'no-cache' }), new Promise((_, j) => setTimeout(() => j(new Error('timeout')), 5000))]);
      if (n.ok) c.put(r, n.clone()); return n;
    } catch (x) { return (await c.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' && await c.match('index.html')) || Response.error(); }
  })());
});
