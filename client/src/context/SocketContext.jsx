import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { SOCKET_URL } from '../utils/constants';
import { getAccessToken, refreshAudienceSession } from '../services/apiClient.js';
import { engagementService } from '../services/engagementService';
import { useAuth } from './AuthContext';

const CONTEXTS = {
  customer: createContext(null),
  vendor: createContext(null),
  admin: createContext(null),
};

const EMPTY_SOCKET = {
  connected: false,
  unreadCount: 0,
  setUnreadCount: () => {},
  refreshUnread: () => {},
  lastEvent: null,
  subscribe: () => () => {},
};

export function SocketAudienceProvider({ audience, children }) {
  const { user } = useAuth(audience);
  const [connected, setConnected] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [lastEvent, setLastEvent] = useState(null);
  const socketRef = useRef(null);
  const listenersRef = useRef(new Set());
  const Ctx = CONTEXTS[audience] || CONTEXTS.customer;

  const fetchUnread = useCallback(async () => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    try {
      const res = await engagementService.unreadCount(audience);
      setUnreadCount(res?.unread ?? 0);
    } catch {
      // silent
    }
  }, [audience, user]);

  useEffect(() => {
    fetchUnread();
  }, [fetchUnread]);

  useEffect(() => {
    if (!user) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setConnected(false);
      return;
    }

    const token = getAccessToken(audience);
    if (!token) return;

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
    });
    socketRef.current = socket;

    socket.on('ready', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('connect_error', async (err) => {
      setConnected(false);
      if (/AUTH/i.test(err?.message || '')) {
        try {
          const refreshed = await refreshAudienceSession(audience);
          if (refreshed?.accessToken) {
            socket.auth = { token: refreshed.accessToken };
            socket.connect();
          }
        } catch {
          socket.disconnect();
        }
      }
    });

    socket.on('notification', (payload) => {
      setUnreadCount((c) => c + 1);
      setLastEvent({ event: 'notification', payload, at: Date.now() });
      toast(
        payload?.title
          ? `${payload.title}${payload.message ? ` — ${payload.message}` : ''}`
          : 'New notification',
        { icon: '🔔' }
      );
      listenersRef.current.forEach((fn) => fn('notification', payload));
    });

    socket.on('booking:new', (payload) => {
      setLastEvent({ event: 'booking:new', payload, at: Date.now() });
      toast.success(`New booking received: ${payload?.bookingNumber || ''}`);
      listenersRef.current.forEach((fn) => fn('booking:new', payload));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [audience, user]);

  const subscribe = useCallback((fn) => {
    listenersRef.current.add(fn);
    return () => listenersRef.current.delete(fn);
  }, []);

  return (
    <Ctx.Provider
      value={{
        connected,
        unreadCount,
        setUnreadCount,
        refreshUnread: fetchUnread,
        lastEvent,
        subscribe,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useSocket(audience = 'customer') {
  const ctx = useContext(CONTEXTS[audience] || CONTEXTS.customer);
  return ctx || EMPTY_SOCKET;
}
