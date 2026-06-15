import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { API_BASE, getAccessTokenWithRefresh } from './api';

/**
 * Connect a Socket.io client using the user's access token.
 * Auto-refreshes on auth error and reconnects with the fresh token,
 * which addresses long-running sessions where the access JWT expires.
 */
export function useCompanySocket(handlers: Record<string, (payload: unknown) => void>) {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    let socket: Socket | null = null;
    let cancelled = false;

    async function connect() {
      const token = await getAccessTokenWithRefresh();
      if (!token || cancelled) return;
      socket = io(API_BASE, {
        auth: { token },
        transports: ['websocket'],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
      });

      // If the server rejects auth (expired/rotated), refresh and reconnect.
      socket.on('connect_error', async (err) => {
        if ((err as any)?.message?.toLowerCase()?.includes('token') && socket) {
          const fresh = await getAccessTokenWithRefresh();
          if (fresh && socket) {
            socket.auth = { token: fresh };
            socket.connect();
          }
        }
      });

      for (const [event, handler] of Object.entries(handlersRef.current)) {
        socket.on(event, (payload) => handler(payload));
      }
    }
    connect();

    return () => {
      cancelled = true;
      if (socket) {
        socket.removeAllListeners();
        socket.disconnect();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
