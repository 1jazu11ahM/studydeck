// QuizCraft offline support: the page and its own code (css/, js/) are fetched fresh when online (network first),
// and served from cache when offline. Icons, fonts and libraries are cache-first. Supabase and other APIs are never cached.
// When you add, rename or remove a file in css/ or js/, update SHELL and bump CACHE (tests/smoke.py checks SHELL).
const CACHE = 'quizcraft-v10';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/apple-touch-icon.png', './fonts/hanken-grotesk.woff2', './fonts/source-serif-4.woff2',
  './css/app.css', './js/features.js', './js/core.js', './js/learning.js', './js/ui.js', './js/router.js', './js/home-library-progress.js', './js/sets.js', './js/study-flashcards.js', './js/ai-feedback.js', './js/modes.js', './js/backgrounds.js', './js/study-sounds.js', './js/timed-exam.js', './js/weak-spots.js', './js/import-share.js', './js/settings.js', './js/sync.js', './js/boot.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  const same = u.origin === location.origin, fonts = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname), lib = u.hostname === 'cdn.jsdelivr.net';
  if (!same && !fonts && !lib) return; // Supabase etc. go straight to the network
  if (same && (r.mode === 'navigate' || /(\.html|\.js|\.css|\/)$/.test(u.pathname))) {
    // cache: 'no-cache' asks GitHub every time whether the file changed (a tiny check), instead of reusing the browser's
    // copy for up to 10 minutes, so an update shows up on the next open
    e.respondWith(fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }).then(res => { const c = res.clone(); caches.open(CACHE).then(k => k.put(r, c)); return res; }).catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
    return;
  }
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { if (res.ok || res.type === 'opaque') { const c = res.clone(); caches.open(CACHE).then(k => k.put(r, c)); } return res; })));
});
