const CACHE = 'fitness-tracker-v14';
const ASSETS = ['./', 'index.html', 'manifest.json', 'icon.svg'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  // Netwerk eerst, zodat updates meteen zichtbaar zijn; cache als terugval offline.
  event.respondWith(
    fetch(event.request)
      .then(response => {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request).then(hit => hit || caches.match('index.html')))
  );
});

/* Rusttimer-melding plannen vanuit de pagina.
   De pagina stuurt de eindtijd; deze worker zet zijn eigen timer en toont
   de melding, ook als de pagina op de achtergrond staat. iOS kan deze
   worker alsnog stoppen als de app volledig wordt afgesloten; dan komt
   de melding pas bij heropenen vanuit de pagina zelf. */
let restTimer = null;
function clearRestTimer() {
  if (restTimer !== null) { clearTimeout(restTimer); restTimer = null; }
}
function showRestNotification(title, body) {
  return self.registration.showNotification(title || 'Rust voorbij 💪', {
    body: body || 'Tijd voor je volgende set.',
    tag: 'rusttimer',
    icon: 'icon.svg',
    vibrate: [200, 100, 200],
    renotify: true
  });
}
self.addEventListener('message', event => {
  const data = event.data || {};
  if (data.type === 'SCHEDULE_REST') {
    clearRestTimer();
    const delay = Math.max(0, Number(data.endsAt) - Date.now());
    restTimer = setTimeout(() => {
      restTimer = null;
      showRestNotification(data.title, data.body);
    }, delay);
  } else if (data.type === 'CANCEL_REST') {
    clearRestTimer();
  } else if (data.type === 'TEST_NOTIFICATION') {
    showRestNotification(data.title, data.body);
  }
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if ('focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow('./');
    })
  );
});
