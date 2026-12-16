import { io } from 'socket.io-client';
import residentApi from './residentApi';

/**
 * Creates an authenticated Socket.IO client connected to the Node REST server
 * for real-time Resident Gate Pass notifications (replacing periodic polling).
 */
export function createResidentGateSocket(token) {
  const baseUrl = residentApi.REST_API_BASE;
  if (!baseUrl || !token) return null;

  return io(baseUrl, {
    auth: {
      token,
      clientType: 'web',
      appState: typeof document !== 'undefined' && document.hidden ? 'background' : 'foreground'
    },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1500,
    reconnectionDelayMax: 10000
  });
}
