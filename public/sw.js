self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'Attendly Class Reminder',
    body: 'Tap Present, Absent, or Cancelled to log your attendance.',
    occurrenceId: '',
    url: '/attendance',
    tag: 'attendly-reminder',
  };

  try {
    if (event.data) {
      data = { ...data, ...event.data.json() };
    }
  } catch {
    if (event.data) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: '/icons/icon.svg',
    badge: '/icons/icon.svg',
    tag: data.tag || (data.occurrenceId ? `attendly-${data.occurrenceId}` : 'attendly-reminder'),
    renotify: true,
    requireInteraction: true,
    data: {
      occurrenceId: data.occurrenceId || '',
      url: data.url || '/attendance',
    },
    actions: data.occurrenceId
      ? [
          { action: 'present', title: 'Present' },
          { action: 'absent', title: 'Absent' },
          { action: 'cancelled', title: 'Cancelled' },
        ]
      : [],
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  const data = notification.data || {};
  const occurrenceId = data.occurrenceId;
  const targetUrl = data.url || '/attendance';

  notification.close();

  const handleAction = async () => {
    if (
      occurrenceId &&
      (action === 'present' || action === 'absent' || action === 'cancelled')
    ) {
      try {
        const res = await fetch('/api/attendance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            occurrence_id: occurrenceId,
            status: action,
            note: '',
            source: 'notification_action',
          }),
        });

        if (res.ok) {
          const allClients = await self.clients.matchAll({
            type: 'window',
            includeUncontrolled: true,
          });
          for (const client of allClients) {
            client.postMessage({
              type: 'ATTENDANCE_UPDATED',
              occurrenceId,
              status: action,
            });
          }
          if (allClients.length > 0) {
            return;
          }
          await self.clients.openWindow(`/attendance?occurrenceId=${occurrenceId}&saved=${action}`);
          return;
        }
      } catch {
        // Fallback to opening attendance screen with pre-selected action
      }
      await self.clients.openWindow(`/attendance?occurrenceId=${occurrenceId}&action=${action}`);
      return;
    }

    const allClients = await self.clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    });
    for (const client of allClients) {
      if ('focus' in client) {
        await client.focus();
        client.navigate(targetUrl);
        return;
      }
    }
    await self.clients.openWindow(targetUrl);
  };

  event.waitUntil(handleAction());
});
