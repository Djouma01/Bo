/* Firebase Cloud Messaging Service Worker - MALI SCORE */
self.addEventListener('push', function (event) {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { notification: { title: 'MALI SCORE', body: event.data ? event.data.text() : '' } };
  }
  const notif = payload.notification || {};
  const title = notif.title || 'MALI SCORE';
  const options = {
    body: notif.body || 'Nouvelle alerte match en direct',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    data: payload.data || {},
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/'));
});
