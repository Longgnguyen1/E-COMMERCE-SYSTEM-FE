import { useEffect, useRef, useCallback, useState } from 'react';
import type { WsOutgoingMessage, WsIncomingMessage } from '../types';

// ============================================================
// useWebSocket — Custom hook for Raw WebSocket connection
// Connects to: ws://localhost:8080/chat
// Handles: INIT_CHAT signal, CHAT messages, auto-reconnect
// ============================================================

const WS_BASE_URL = 'ws://localhost:8080/chat';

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

export function useWebSocket(options: UseWebSocketOptions = {}) {
  const { autoConnect = false, onMessage, onOpen, onClose, onError } = options;

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const reconnectAttemptsRef = useRef(0);
  const maxReconnectAttempts = 5;

  const [isConnected, setIsConnected] = useState(false);

  // Store latest callbacks in refs to avoid stale closures
  const onMessageRef = useRef(onMessage);
  const onOpenRef = useRef(onOpen);
  const onCloseRef = useRef(onClose);
  const onErrorRef = useRef(onError);

  useEffect(() => { onMessageRef.current = onMessage; }, [onMessage]);
  useEffect(() => { onOpenRef.current = onOpen; }, [onOpen]);
  useEffect(() => { onCloseRef.current = onClose; }, [onClose]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);

  const connect = useCallback(() => {
    // Don't reconnect if already connected
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const token = localStorage.getItem('token');
    // Pass JWT as query param for handshake authentication
    const url = token ? `${WS_BASE_URL}?token=${token}` : WS_BASE_URL;

    const ws = new WebSocket(url);

    ws.onopen = () => {
      console.log('[WS] Connected to', WS_BASE_URL);
      setIsConnected(true);
      reconnectAttemptsRef.current = 0;
      onOpenRef.current?.();
    };

    ws.onmessage = (event: MessageEvent) => {
      try {
        const data: WsIncomingMessage = JSON.parse(event.data);
        onMessageRef.current?.(data);
      } catch (err) {
        console.error('[WS] Failed to parse message:', event.data);
      }
    };

    ws.onclose = (event) => {
      console.log('[WS] Disconnected. Code:', event.code);
      setIsConnected(false);
      wsRef.current = null;
      onCloseRef.current?.();

      // Auto-reconnect with exponential backoff
      if (reconnectAttemptsRef.current < maxReconnectAttempts) {
        const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30000);
        reconnectAttemptsRef.current++;
        console.log(`[WS] Reconnecting in ${delay}ms... (attempt ${reconnectAttemptsRef.current})`);
        reconnectTimeoutRef.current = setTimeout(connect, delay);
      }
    };

    ws.onerror = (error) => {
      console.error('[WS] Error:', error);
      onErrorRef.current?.(error);
    };

    wsRef.current = ws;
  }, []);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    reconnectAttemptsRef.current = maxReconnectAttempts; // Prevent auto-reconnect
    wsRef.current?.close();
    wsRef.current = null;
    setIsConnected(false);
  }, []);

  /**
   * Send a message through the WebSocket.
   * For INIT_CHAT: { senderId, type: "INIT_CHAT", content: "" }
   * For CHAT: { senderId, recipientId, content, type: "CHAT" }
   */
  const sendMessage = useCallback((message: WsOutgoingMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message));
    } else {
      console.warn('[WS] Cannot send — not connected');
    }
  }, []);

  /**
   * Send INIT_CHAT signal — triggers backend auto-greeting.
   */
  const sendInitChat = useCallback((senderId: string) => {
    sendMessage({
      senderId,
      type: 'INIT_CHAT',
      content: '',
    });
  }, [sendMessage]);

  /**
   * Send a regular CHAT message.
   */
  const sendChatMessage = useCallback((senderId: string, recipientId: string, content: string) => {
    sendMessage({
      senderId,
      recipientId,
      content,
      type: 'CHAT',
    });
  }, [sendMessage]);

  // Auto-connect on mount if requested
  useEffect(() => {
    if (autoConnect) {
      connect();
    }
    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect]);

  return {
    connect,
    disconnect,
    sendMessage,
    sendInitChat,
    sendChatMessage,
    isConnected,
  };
}
