// Network first, cache as fallback: a deploy shows up on the next load,
// and the app still opens with no connection. Bump CACHE when SHELL changes.
const CACHE = 'unicornsmash-v12';
const SHELL = [
  './', 'index.html', 'styles.css', 'fonts/lilita-one.woff2', 'manifest.webmanifest',
  'core.js', 'ponies.js', 'home.js', 'stable.js', 'maker.js', 'eggs.js', 'welcome.js', 'run.js', 'color.js', 'song.js', 'battle.js', 'words.js', 'ponyword.js', 'wordsearch.js', 'letters.js',
  'music/carefree.mp3',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  // audio: Safari asks with Range headers and needs a 206 back, so offline we
  // cut the slice out of the cached file ourselves.
  if (req.url.endsWith('.mp3')) {
    e.respondWith(fetch(req).catch(() => caches.match(req.url, { ignoreSearch: true }).then(async r => {
      if (!r) return Response.error();
      const range = req.headers.get('range');
      if (!range) return r;
      const buf = await r.arrayBuffer();
      const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
      const start = +m[1] || 0, end = m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
      return new Response(buf.slice(start, end + 1), { status: 206, headers: {
        'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
    })));
    return;
  }
  e.respondWith(fetch(req).then(res => {
    if (res.ok && new URL(req.url).origin === location.origin) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
});
