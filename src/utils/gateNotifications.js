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
    // ignore Web Audio autoplay/device errors
  }
}

export function getResidentPushPermission() {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export async function requestResidentPushPermission() {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  initResidentAudioUnlock();
  try {
    const result = await window.Notification.requestPermission();
    if (result === 'granted') {
      playDoorbellChime('approved');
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
