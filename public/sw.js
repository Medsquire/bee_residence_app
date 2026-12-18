/* Bee Residence Service Worker — Background Web Push & Interactive Gate Pass Actions */
const DB_NAME = 'bee_residence_sw_db';
const STORE_NAME = 'auth';

function openAuthDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveSwAuth(authObj) {
  try {
    const db = await openAuthDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(authObj, 'session');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore indexedDB errors
  }
}

async function loadSwAuth() {
  try {
    const db = await openAuthDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get('session');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (data && data.type === 'BEE_SYNC_AUTH') {
    saveSwAuth({
      token: data.token || '',
      restBase: data.restBase || ''
    });
  }
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: 'Bee Residence Gate Alert', body: event.data ? event.data.text() : 'Visitor at gate.' };
  }

  const title = payload.title || 'Bee Residence Gate Alert';
  const isGatePass =
    payload.isGatePassRing === true ||
    payload.isGatePassRing === 'true' ||
    payload.type === 'GATE_ARRIVAL' ||
    payload.type === 'GATE_RING' ||
    payload.event === 'newGatePassRequest';
  const options = {
    body: payload.body || 'Visitor is waiting for gate entry approval.',
    icon: '/logo.jpg',
    badge: '/favicon.svg',
    tag: payload.tag || `bee-gate-${payload.requestId || Date.now()}`,
    silent: false,
    renotify: true,
    requireInteraction: isGatePass,
    vibrate: isGatePass ? [320, 120, 320, 120, 320] : [200, 100, 200],
    actions: Array.isArray(payload.actions) && payload.actions.length > 0
      ? payload.actions
      : payload.requestId
        ? [
            { action: 'approve', title: 'Allow Entry' },
            { action: 'reject', title: 'Deny' }
          ]
        : [],
    data: payload
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      isGatePass
        ? self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
            clients.forEach((client) => {
              client.postMessage({ type: 'BEE_PLAY_GATE_RING', payload });
            });
          })
        : Promise.resolve()
    ])
  );
});

async function handleGateDecisionFromNotification(action, data) {
  const session = await loadSwAuth();
  const restBase = String(session?.restBase || '').replace(/\/+$/, '');
  const token = session?.token || '';
  const requestId = data?.requestId;

  if (!restBase || !token || !requestId) {
    return self.clients.openWindow(data?.url || '/visitors');
  }

  const decision = action === 'approve' ? 'APPROVE' : 'REJECT';
  const reason = decision === 'APPROVE' ? 'Allowed from push notification' : 'Denied from push notification';

  try {
    const res = await fetch(`${restBase}/api/v1/security/resident/access-requests/${encodeURIComponent(requestId)}/decision`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'x-client-id': 'residence-api-client',
        'x-client-secret': 'residence_secret_2026'
      },
      body: JSON.stringify({ decision, reason })
    });

    if (res.ok) {
      const visitorName = data?.visitorName || 'Visitor';
      return self.registration.showNotification(
        decision === 'APPROVE' ? `Allowed Entry: ${visitorName}` : `Entry Denied: ${visitorName}`,
        {
          body: decision === 'APPROVE'
            ? `Security gate notified to allow ${visitorName}.`
            : `Security gate notified of denial for ${visitorName}.`,
          icon: '/logo.jpg',
          badge: '/favicon.svg',
          tag: `bee-gate-done-${requestId}`
        }
      );
    }
  } catch {
    // Fallback to opening portal UI on network error
  }

  return self.clients.openWindow(data?.url || '/visitors');
}

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const data = notification?.data || {};
  notification.close();

  if (event.action === 'approve' || event.action === 'reject') {
    event.waitUntil(handleGateDecisionFromNotification(event.action, data));
    return;
  }

  const targetUrl = data?.url || '/visitors';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl).catch(() => client);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return null;
    })
  );
});
