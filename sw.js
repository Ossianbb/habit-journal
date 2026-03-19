/**
 * Service Worker — Habit Journal PWA
 * Strategy:
 *   App shell (HTML/CSS/JS/icons) → Cache First
 *   Supabase API calls           → Network First with cache fallback
 *   Background Sync              → drain offline write queue
 */

const CACHE_NAME    = 'journal-v1';
const API_CACHE     = 'journal-api-v1';
const SUPABASE_HOST = 'supabase.co'; // partial match

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/base.css',
  '/css/layout.css',
  '/css/components.css',
  '/css/journal.css',
  '/css/charts.css',
  '/js/app.js',
  '/js/router.js',
  '/js/auth.js',
  '/js/db.js',
  '/js/sync.js',
  '/js/components/toast.js',
  '/js/components/loader.js',
  '/js/components/calendar.js',
  '/js/components/habitRow.js',
  '/js/views/login.js',
  '/js/views/monthly.js',
  '/js/views/daily.js',
  '/js/views/goals.js',
  '/js/views/habits.js',
  '/js/views/charts.js',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
];

// ── Install ───────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll(SHELL_ASSETS.map(url => new Request(url, { cache: 'reload' })))
        .catch(err => console.warn('SW install cache error:', err))
    ).then(() => self.skipWaiting())
  );
});

// ── Activate ──────────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME && k !== API_CACHE).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// ── Fetch ─────────────────────────────────────────────────────
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') return;

  // Supabase API → Network First
  if (url.hostname.includes(SUPABASE_HOST)) {
    event.respondWith(networkFirst(request, API_CACHE));
    return;
  }

  // CDN resources → Stale While Revalidate
  if (url.hostname.includes('cdn.jsdelivr.net') || url.hostname.includes('fonts.')) {
    event.respondWith(staleWhileRevalidate(request, CACHE_NAME));
    return;
  }

  // App shell → Cache First
  event.respondWith(cacheFirst(request, CACHE_NAME));
});

async function cacheFirst(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    // Offline + not cached: return offline page for navigation
    if (request.mode === 'navigate') {
      const cached = await caches.match('/index.html');
      if (cached) return cached;
    }
    return new Response('Offline', { status: 503 });
  }
}

async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    return cached || new Response(JSON.stringify({ error: 'offline' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache  = await caches.open(cacheName);
  const cached = await cache.match(request);

  const networkPromise = fetch(request).then(response => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  }).catch(() => null);

  return cached || networkPromise;
}

// ── Background Sync ───────────────────────────────────────────
self.addEventListener('sync', event => {
  if (event.tag === 'journal-sync') {
    event.waitUntil(
      self.clients.matchAll().then(clients => {
        clients.forEach(client =>
          client.postMessage({ type: 'BACKGROUND_SYNC' })
        );
      })
    );
  }
});
