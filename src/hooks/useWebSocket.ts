import { useEffect, useRef, useCallback, useState } from 'react';
import type { WsOutgoingMessage, WsIncomingMessage } from '../types';

// ============================================================
// useWebSocket — Custom hook for Raw WebSocket connection
//
// Connection target: ws://localhost:8081/chat?token=<JWT>
//   ↳ Token passed as query param for WebSocket handshake auth
//     (WebSocket API does not support custom headers in browsers)
//
// Protocol:
//   1. On open → caller sends INIT_CHAT signal
//   2. Backend auto-greeting arrives via WS
//   3. Regular CHAT messages: { senderId, recipientId, content, type }
//
// Reconnect strategy: Exponential Backoff + JWT Auto-Refresh
//   Delay = min(1000 × 2^attempt, 30_000ms)
//   Max attempts: 8  (last delay ≈ 128s, capped at 30s)
//   On each reconnect: checks JWT expiry, refreshes if needed
// ============================================================

const WS_BASE_URL = 'ws://localhost:8081/chat';
const API_BASE_URL = 'http://localhost:8081/api';
const MAX_RECONNECT_ATTEMPTS = 8;

// ── JWT helpers ──────────────────────────────────────────────
function isJwtExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    // exp is in seconds; add 30s buffer
    return payload.exp * 1000 < Date.now() + 30_000;
  } catch {
    return true; // treat unparsable token as expired
  }
}

async function refreshToken(): Promise<string | null> {
  const refreshTk = localStorage.getItem('refreshToken');
  if (!refreshTk) return null;
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: refreshTk }),
    });
    if (!res.ok) return null;
    const data = await res.json() as { token?: string; accessToken?: string };
    const newToken = data.token || data.accessToken || null;
    if (newToken) {
      localStorage.setItem('token', newToken);
      console.log('[WS] JWT refreshed successfully');
    }
    return newToken;
  } catch (err) {
    console.error('[WS] JWT refresh failed:', err);
    return null;
  }
}

async function getValidToken(): Promise<string | null> {
  let token = localStorage.getItem('token');
  if (!token) return null;
  if (isJwtExpired(token)) {
    console.log('[WS] Token expired — attempting refresh...');
    token = await refreshToken();
  }
  return token;
}
// ─────────────────────────────────────────────────────────────

interface UseWebSocketOptions {
  /** Auto-connect on mount */
  autoConnect?: boolean;
  /** Callback when a message is received */
  onMessage?: (message: WsIncomingMessage) => void;
  /** Callback when connection opens */
  onOpen?: () => void;
  /** Callback when connection closes */
  onClose?: () => void;
  /** Callback on error */
  onError?: (error: Event) => void;
}

export type WsStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const { autoConnect = false, onMessage, onOpen, onClose, onError } = options;

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const reconnectAttemptsRef = useRef(0);
  // Guard: prevents auto-reconnect after intentional disconnect / unmount
  const isMountedRef = useRef(true);

  const [isConnected, setIsConnected] = useState(false);
  const [wsStatus, setWsStatus] = useState<WsStatus>('disconnected');

  // Store latest callbacks in refs to avoid stale closures in event handlers
  const onMessageRef = useRef(onMessage);
  const onOpenRef = useRef(onOpen);
  const onCloseRef = useRef(onClose);
  const onErrorRef = useRef(onError);

  useEffect(() => { onMessageRef.current = onMessage; }, [onMessage]);
  useEffect(() => { onOpenRef.current = onOpen; }, [onOpen]);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);

  const connect = useCallback(async () => {
    // Guard: already open or component unmounted
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    if (!isMountedRef.current) return;

    setWsStatus(reconnectAttemptsRef.current > 0 ? 'reconnecting' : 'connecting');

    // ── Get a valid (possibly refreshed) token ───────────────
    const token = await getValidToken();
    if (!token) {
      console.warn('[WS] No valid token available — aborting connection');
      setWsStatus('disconnected');
      return;
    }

    // Pass JWT as query param — only option for browser WebSocket handshakes
    const url = `${WS_BASE_URL}?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);

    ws.onopen = () => {
      if (!isMountedRef.current) { ws.close(); return; }
      console.log('[WS] Connected to', WS_BASE_URL);
      setIsConnected(true);
      setWsStatus('connected');
      reconnectAttemptsRef.current = 0;
      onOpenRef.current?.();
    };

    ws.onmessage = (event: MessageEvent) => {
      try {
        const data: WsIncomingMessage = JSON.parse(event.data as string);
        onMessageRef.current?.(data);
      } catch (err) {
        console.error('[WS] Failed to parse message:', event.data);
      }
    };

    ws.onclose = (event) => {
      console.log('[WS] Disconnected. Code:', event.code, '| Reason:', event.reason || 'none', '| Clean:', event.wasClean);
      setIsConnected(false);
      wsRef.current = null;
      onCloseRef.current?.();

      // Only auto-reconnect if the hook is still mounted and attempts remain
      if (
        isMountedRef.current &&
        reconnectAttemptsRef.current < MAX_RECONNECT_ATTEMPTS
      ) {
        const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30_000);
        reconnectAttemptsRef.current++;
        setWsStatus('reconnecting');
        console.log(
          `[WS] Reconnecting in ${delay}ms… (attempt ${reconnectAttemptsRef.current}/${MAX_RECONNECT_ATTEMPTS})`
        );
        reconnectTimeoutRef.current = setTimeout(connect, delay);
      } else if (!isMountedRef.current) {
        setWsStatus('disconnected');
      } else {
        console.warn('[WS] Max reconnect attempts reached. Giving up.');
        setWsStatus('disconnected');
      }
    };

    ws.onerror = (error) => {
      console.error('[WS] Error:', error);
      onErrorRef.current?.(error);
      // onerror is always followed by onclose — let onclose handle reconnect
    };

    wsRef.current = ws;
  }, []); // stable — all mutable values accessed via refs

  const disconnect = useCallback(() => {
    // Signal that no further auto-reconnects should happen
    isMountedRef.current = false;
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    // Max out attempts to block onclose reconnect path
    reconnectAttemptsRef.current = MAX_RECONNECT_ATTEMPTS;
    wsRef.current?.close();
    wsRef.current = null;
    setIsConnected(false);
    setWsStatus('disconnected');
  }, []);

  /**
   * Send a message through the WebSocket.
   * For INIT_CHAT: { senderId, type: "INIT_CHAT", content: "" }
   * For CHAT:      { senderId, recipientId, content, type: "CHAT" }
   */
  const sendMessage = useCallback((message: WsOutgoingMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    } else {
      console.warn('[WS] Cannot send — not connected. Status:', wsStatus);
    }
  }, [wsStatus]);

  /**
   * Send INIT_CHAT signal — triggers backend auto-greeting.
   */
  const sendInitChat = useCallback((senderId: string) => {
    sendMessage({ senderId, type: 'INIT_CHAT', content: '' });
  }, [sendMessage]);

  /**
   * Send a regular CHAT message.
   */
  const sendChatMessage = useCallback(
    (senderId: string, recipientId: string, content: string) => {
      sendMessage({ senderId, recipientId, content, type: 'CHAT' });
    },
    [sendMessage]
  );

  // Auto-connect on mount if requested; always cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true; // reset on mount (handles StrictMode double-invoke)
    if (autoConnect) {
      connect();
    }
    return () => {
      disconnect();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoConnect]); // connect/disconnect are stable, intentionally omitted

  return {
    connect,
    disconnect,
    sendMessage,
    sendInitChat,
    sendChatMessage,
    isConnected,
    wsStatus,
  };
}
