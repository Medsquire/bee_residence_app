let audioUnlocked = false;
let sharedCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function initResidentAudioUnlock() {
  if (typeof window === 'undefined' || audioUnlocked) return;
  audioUnlocked = true;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export function playDoorbellChime(kind = 'ring') {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes =
      kind === 'approved'
        ? [523.25, 659.25, 783.99]
        : kind === 'arrival'
          ? [659.25, 880.0]
          : [783.99, 987.77, 1174.66, 987.77];
    const step = kind === 'ring' ? 0.14 : 0.12;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * step);
      gain.gain.setValueAtTime(0.001, now + idx * step);
      gain.gain.linearRampToValueAtTime(0.09, now + idx * step + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * step + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * step);
      osc.stop(now + idx * step + 0.3);
    });
  } catch {
    // ignore Web Audio errors
  }
}

export function getResidentPushPermission() {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  return window.Notification.permission;
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerResidentPushServiceWorker() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return reg;
  } catch {
    return null;
  }
}

export async function syncResidentAuthToSw({ token = '', restBase = '' } = {}) {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = await registerResidentPushServiceWorker();
    const target = reg?.active || reg?.waiting || reg?.installing || navigator.serviceWorker.controller;
    if (target) {
      target.postMessage({ type: 'BEE_SYNC_AUTH', token, restBase });
    }
    const readyReg = await navigator.serviceWorker.ready;
    if (readyReg?.active) {
      readyReg.active.postMessage({ type: 'BEE_SYNC_AUTH', token, restBase });
    }
  } catch {
    // ignore SW messaging errors
  }
}

export async function subscribeResidentWebPush({
  restBase = '',
  token = '',
  propertyId = '',
  householdId = '',
  flatNumber = ''
} = {}) {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    return { supported: false, subscribed: false };
  }
  if (getResidentPushPermission() !== 'granted') {
    return { supported: true, subscribed: false };
  }
  const cleanBase = String(restBase || '').replace(/\/+$/, '');
  if (!cleanBase || !token) {
    return { supported: true, subscribed: false };
  }

  try {
    await registerResidentPushServiceWorker();
    await syncResidentAuthToSw({ token, restBase: cleanBase });
    const reg = await navigator.serviceWorker.ready;
    if (!reg?.pushManager) return { supported: false, subscribed: false };

    const keyRes = await fetch(`${cleanBase}/api/v1/push/vapid-public-key`, {
      headers: {
        'x-client-id': 'residence-api-client',
        'x-client-secret': 'residence_secret_2026'
      }
    });
    const keyPayload = await keyRes.json().catch(() => ({}));
    const publicKey = keyPayload?.data?.publicKey;
    if (!publicKey) return { supported: true, subscribed: false };

    let subscription = await reg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      });
    }

    await fetch(`${cleanBase}/api/v1/push/subscribe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'x-client-id': 'residence-api-client',
        'x-client-secret': 'residence_secret_2026'
      },
      body: JSON.stringify({
        subscription: subscription.toJSON ? subscription.toJSON() : subscription,
        portal: 'RESIDENCE',
        propertyId: String(propertyId || ''),
        householdId: String(householdId || ''),
        flatNumber: String(flatNumber || '')
      })
    });

    return { supported: true, subscribed: true, endpoint: subscription.endpoint };
  } catch {
    return { supported: true, subscribed: false };
  }
}

export async function requestResidentPushPermission(pushContext = null) {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  initResidentAudioUnlock();
  try {
    const result = await window.Notification.requestPermission();
    if (result === 'granted') {
      playDoorbellChime('approved');
      if (pushContext) {
        await subscribeResidentWebPush(pushContext);
      }
    }
    return result;
  } catch {
    return window.Notification.permission || 'default';
  }
}

export function sendResidentPushNotification({ title, body, tag, onClick }) {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') return null;
  if (window.Notification.permission !== 'granted') return null;
  try {
    const notif = new window.Notification(title, {
      body,
      icon: '/logo.jpg',
      badge: '/favicon.svg',
      tag: tag || `bee-resident-${Date.now()}`,
      requireInteraction: true,
    });
    notif.onclick = () => {
      try {
        window.focus();
      } catch { /* ignore focus errors */ }
      if (typeof onClick === 'function') onClick();
      notif.close();
    };
    return notif;
  } catch {
    return null;
  }
}
