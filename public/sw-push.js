/* pehleCURE Native Web Push Handler (imported by Workbox generated SW) */

const DEFAULT_ICON = '/icons/android/launchericon-192x192.png';

function sanitizeRelativeUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '/#/';
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/#/';
  return trimmed;
}

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      try {
        payload = { body: event.data.text() };
      } catch {
        payload = {};
      }
    }
  }

  const title =
    typeof payload.title === 'string' && payload.title.trim()
      ? payload.title.trim()
      : 'pehleCURE Care Alert';
  const body =
    typeof payload.body === 'string'
      ? payload.body
      : 'Tap to open your family health hub.';
  const tag =
    typeof payload.tag === 'string' && payload.tag.trim()
      ? payload.tag.trim()
      : 'pehlecure-notification';
  const url = sanitizeRelativeUrl(payload.url);
  const icon =
    typeof payload.icon === 'string' && payload.icon.startsWith('/')
      ? payload.icon
      : DEFAULT_ICON;
  const badge =
    typeof payload.badge === 'string' && payload.badge.startsWith('/')
      ? payload.badge
      : DEFAULT_ICON;

  const options = {
    body,
    icon,
    badge,
    tag,
    renotify: payload.urgency === 'high',
    requireInteraction: payload.urgency === 'high',
    vibrate: [150, 80, 150],
    data: { url },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = sanitizeRelativeUrl(event.notification?.data?.url);
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          try {
            const clientOrigin = new URL(client.url).origin;
            if (clientOrigin === self.location.origin && 'focus' in client) {
              if ('navigate' in client && client.url !== targetUrl) {
                return client.navigate(targetUrl).then((navigated) =>
                  navigated ? navigated.focus() : client.focus()
                );
              }
              return client.focus();
            }
          } catch {
            // Ignore malformed client URLs
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
