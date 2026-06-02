import { useState, useEffect, useRef, useCallback } from 'react';
import { Send, User, MessageSquare, Loader2, RefreshCw } from 'lucide-react';
import api from '../../api/axiosConfig';
import { useAuthStore } from '../../store/authStore';
import type { ChatMessage } from '../../types';
import toast from 'react-hot-toast';

interface ChatRoom {
  id: string; // email or username
  dbId: string; // UUID
  name: string;
  email: string;
  lastMessage?: string;
  unreadCount: number;
}

export default function AdminChat() {
  const { user } = useAuthStore();
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [wsStatus, setWsStatus] = useState('disconnected');

  const wsRef = useRef<WebSocket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const selectedRoomRef = useRef<ChatRoom | null>(null);
  const isMountedRef = useRef(true);
  const reconnectAttemptsRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const MAX_RECONNECT = 8;

  // Keep ref up to date to avoid stale WS closure on active room
  useEffect(() => {
    selectedRoomRef.current = selectedRoom;
  }, [selectedRoom]);

  // ── 1. Fetch Branches & Initialize Chat Rooms ───────────────
  // ── 1. Fetch Branches & Initialize Chat Rooms ───────────────
  const fetchBranchesAndHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/branches');
      const branchesList = res.data || [];
      
      const loadedRooms = await Promise.all(
        branchesList.map(async (b: any) => {
          let lastMsg = '';
          try {
            const histRes = await api.get(`/chat/history?user1=${encodeURIComponent(user?.email || 'admin@gmail.com')}&user2=${encodeURIComponent(b.email)}`);
            const history = histRes.data || [];
            if (history.length > 0) {
              const last = history[history.length - 1];
              lastMsg = last.content || last.message || '';
            }
          } catch (err) {
            console.warn('Failed to load history for branch', b.email, err);
          }
          
          return {
            id: b.email,
            dbId: b.id, // UUID
            name: b.fullName || b.username,
            email: b.email,
            lastMessage: lastMsg,
            unreadCount: 0
          };
        })
      );

      setRooms(loadedRooms);
    } catch (err) {
      console.error('Failed to load branches', err);
      toast.error('Lỗi khi tải danh sách chi nhánh');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchBranchesAndHistory();
  }, [fetchBranchesAndHistory]);

  // ── 2. Load Chat History for Selected Branch ─────────────────
  const loadRoomHistory = useCallback(async (room: ChatRoom) => {
    if (!user) return;
    setHistoryLoading(true);
    try {
      const res = await api.get(`/chat/history?user1=${encodeURIComponent(user.email)}&user2=${encodeURIComponent(room.id)}`);
      
      const mapMessage = (m: any): ChatMessage => ({
        id: m.id?.toString() || Math.random().toString(),
        senderId: m.senderId,
        recipientId: m.recipientId || m.receiverId,
        content: m.content || m.message,
        message: m.content || m.message,
        type: 'CHAT',
        createdAt: m.timestamp || m.createdAt || new Date().toISOString(),
      });

      setMessages((res.data || []).map(mapMessage));
      
      // Reset unread count
      setRooms(prev =>
        prev.map(r => (r.id === room.id ? { ...r, unreadCount: 0 } : r))
      );
    } catch (err) {
      console.error('Failed to load room history', err);
      toast.error('Không thể tải lịch sử cuộc trò chuyện');
    } finally {
      setHistoryLoading(false);
    }
  }, [user]);

  const handleSelectRoom = (room: ChatRoom) => {
    setSelectedRoom(room);
    localStorage.setItem('admin_active_chat_room', JSON.stringify(room));
    loadRoomHistory(room);
  };

  useEffect(() => {
    if (rooms.length > 0 && !selectedRoomRef.current) {
      const savedRoomStr = localStorage.getItem('admin_active_chat_room');
      if (savedRoomStr) {
        try {
          const savedRoom = JSON.parse(savedRoomStr) as ChatRoom;
          const matchingRoom = rooms.find(r => r.id === savedRoom.id);
          if (matchingRoom) {
            setSelectedRoom(matchingRoom);
            loadRoomHistory(matchingRoom);
          }
        } catch (e) {
          console.error('Failed to restore active chat room', e);
        }
      }
    }
  }, [rooms, loadRoomHistory]);

  // ── 3. WebSocket Integration (with exponential backoff reconnect) ──
  useEffect(() => {
    isMountedRef.current = true;
    reconnectAttemptsRef.current = 0;

    const connectWebSocket = async () => {
      if (!isMountedRef.current) return;

      // Attempt JWT refresh if needed
      let token = localStorage.getItem('token');
      if (!token) { setWsStatus('disconnected'); return; }

      try {
        const parts = token.split('.');
        if (parts.length === 3) {
          const payload = JSON.parse(atob(parts[1]));
          if (payload.exp * 1000 < Date.now() + 30_000) {
            const refreshTk = localStorage.getItem('refreshToken');
            if (refreshTk) {
              const res = await fetch('http://localhost:8081/api/auth/refresh', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refreshToken: refreshTk }),
              });
              if (res.ok) {
                const d = await res.json();
                token = d.token || d.accessToken || token;
                localStorage.setItem('token', token!);
                console.log('[AdminChat] JWT refreshed');
              }
            }
          }
        }
      } catch (e) {
        console.warn('[AdminChat] JWT parse/refresh error:', e);
      }

      setWsStatus(reconnectAttemptsRef.current > 0 ? 'reconnecting' : 'connecting');
      const ws = new WebSocket(`ws://localhost:8081/chat?token=${encodeURIComponent(token!)}`);

      ws.onopen = () => {
        if (!isMountedRef.current) { ws.close(); return; }
        console.log('[AdminChat] WebSocket connected successfully');
        setIsConnected(true);
        setWsStatus('connected');
        reconnectAttemptsRef.current = 0;
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          // Accept incoming messages that are not echo of our own sends
          if ((data.type === 'CHAT' || data.content) && data.senderId !== user?.id && data.senderId !== user?.email) {
            const sender = data.senderId;
            const content = data.content || data.message || '';

            const chatMsg: ChatMessage = {
              id: data.id || Date.now().toString(),
              senderId: data.senderId,
              recipientId: data.recipientId,
              content: content,
              message: content,
              type: data.type || 'CHAT',
              createdAt: data.timestamp || data.createdAt || new Date().toISOString()
            };

            // Append to active room
            if (selectedRoomRef.current && (
              selectedRoomRef.current.id === sender ||
              selectedRoomRef.current.email === sender ||
              selectedRoomRef.current.dbId === sender
            )) {
              setMessages(prev => {
                if (prev.some(m => m.id === chatMsg.id)) return prev;
                return [...prev, chatMsg];
              });
            }

            // Update sidebar
            setRooms(prevRooms => {
              const index = prevRooms.findIndex(r => r.email === sender || r.id === sender || r.dbId === sender);
              if (index !== -1) {
                const updated = [...prevRooms];
                const room = { ...updated[index] };
                room.lastMessage = content;
                if (!selectedRoomRef.current || (selectedRoomRef.current.id !== room.id && selectedRoomRef.current.dbId !== room.dbId)) {
                  room.unreadCount += 1;
                }
                updated.splice(index, 1);
                return [room, ...updated];
              } else {
                const newRoom: ChatRoom = {
                  id: sender,
                  dbId: sender,
                  name: sender.split('@')[0] + ' (Chi nhánh mới)',
                  email: sender,
                  lastMessage: content,
                  unreadCount: (!selectedRoomRef.current || selectedRoomRef.current.id !== sender) ? 1 : 0
                };
                return [newRoom, ...prevRooms];
              }
            });
          }
        } catch (err) {
          console.error('[AdminChat] Failed to parse message:', err);
        }
      };

      ws.onerror = (err) => {
        console.error('[AdminChat] WebSocket error:', err);
      };

      ws.onclose = (event) => {
        console.log('[AdminChat] WS disconnected. Code:', event.code, '| Attempt:', reconnectAttemptsRef.current);
        setIsConnected(false);
        setWsStatus('disconnected');
        wsRef.current = null;

        if (isMountedRef.current && reconnectAttemptsRef.current < MAX_RECONNECT) {
          const delay = Math.min(1000 * Math.pow(2, reconnectAttemptsRef.current), 30_000);
          reconnectAttemptsRef.current++;
          setWsStatus('reconnecting');
          console.log(`[AdminChat] Reconnecting in ${delay}ms…`);
          reconnectTimerRef.current = setTimeout(connectWebSocket, delay);
        } else if (!isMountedRef.current) {
          setWsStatus('disconnected');
        } else {
          console.warn('[AdminChat] Max reconnect attempts reached.');
          setWsStatus('disconnected');
        }
      };

      wsRef.current = ws;
    };

    connectWebSocket();

    return () => {
      isMountedRef.current = false;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, [user]);

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── 4. Sending Reply Message ────────────────────────────────
  const handleSend = () => {
    if (!selectedRoom || !newMessage.trim() || !isConnected) return;

    const text = newMessage.trim();
    const adminEmail = user?.email || 'admin@gmail.com';
    setNewMessage('');

    // 1. Optimistic local render — immediately visible
    const localMsg: ChatMessage = {
      id: `local-admin-${Date.now()}`,
      senderId: adminEmail,
      recipientId: selectedRoom.id,
      content: text,
      message: text,
      type: 'CHAT',
      createdAt: new Date().toISOString()
    };
    setMessages(prev => [...prev, localMsg]);

    // 2. Send over WebSocket with full senderId so backend identifies Admin
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          target: 'STAFF',
          senderId: adminEmail,
          receiverId: selectedRoom.dbId || selectedRoom.id,
          recipientId: selectedRoom.id,
          message: text,
          content: text,
        })
      );
    } else {
      console.warn('[AdminChat] WS not open — message only saved locally');
    }

    // 3. Update sidebar last message preview
    setRooms(prev =>
      prev.map(r => (r.id === selectedRoom.id ? { ...r, lastMessage: text } : r))
    );
  };

  return (
    <div className="flex rounded-2xl overflow-hidden border border-slate-200 shadow-soft bg-white h-[calc(100vh-12rem)] min-h-0">
      {/* ══ LEFT SIDEBAR: Active Chat Rooms (30%) ══════════════════ */}
      <div className="w-full md:w-80 border-r border-slate-150 flex flex-col flex-shrink-0 min-h-0 bg-slate-50">
        <div className="p-4 border-b border-slate-150 bg-white flex items-center justify-between flex-shrink-0">
          <span className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
            <MessageSquare className="w-4.5 h-4.5 text-indigo-650" />
            Chi nhánh trực tuyến
          </span>
          <button
            onClick={fetchBranchesAndHistory}
            disabled={loading}
            className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-600 transition"
            title="Tải lại danh sách"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Live indicator bar */}
        <div className="px-4 py-2 border-b border-slate-100 bg-indigo-50/30 flex items-center justify-between text-[10px] text-slate-500 font-semibold flex-shrink-0">
          <span>WS Cổng kết nối:</span>
          <div className="flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-400'}`} />
            <span className={isConnected ? 'text-emerald-600' : 'text-red-500'}>
              {isConnected ? 'LIVE' : `DISCONNECT (${wsStatus})`}
            </span>
          </div>
        </div>

        {/* Room items list */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-650" />
              <span className="text-xs text-slate-400 font-semibold">Đang tải danh sách...</span>
            </div>
          ) : rooms.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs font-medium">
              Chưa có chi nhánh nào kết nối
            </div>
          ) : (
            rooms.map((room) => {
              const isActive = selectedRoom?.id === room.id;
              return (
                <button
                  key={room.id}
                  onClick={() => handleSelectRoom(room)}
                  className={`w-full text-left p-3 rounded-xl transition flex items-center gap-3 relative ${
                    isActive ? 'bg-indigo-600 text-white' : 'hover:bg-slate-100 text-slate-700 bg-white border border-slate-100'
                  }`}
                >
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${
                    isActive ? 'bg-indigo-700/50' : 'bg-indigo-50 text-indigo-600'
                  }`}>
                    <User className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className={`text-xs font-bold truncate ${isActive ? 'text-white' : 'text-slate-800'}`}>
                      {room.name}
                    </p>
                    <p className={`text-[10px] truncate mt-0.5 ${isActive ? 'text-indigo-200' : 'text-slate-400'}`}>
                      {room.lastMessage || 'Chưa có cuộc trò chuyện nào'}
                    </p>
                  </div>

                  {room.unreadCount > 0 && (
                    <span className="absolute top-2 right-2 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-rose-500 text-white text-[9px] font-bold">
                      {room.unreadCount}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ══ RIGHT DETAIL PANEL: Active Chat Screen (70%) ════════════ */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-slate-50">
        {selectedRoom ? (
          <div className="flex-1 flex flex-col min-h-0">
            {/* Active Header */}
            <div className="px-6 py-4 bg-white border-b border-slate-150 flex items-center justify-between flex-shrink-0">
              <div>
                <p className="text-sm font-extrabold text-slate-800">{selectedRoom.name}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{selectedRoom.email}</p>
              </div>
              <div className="text-[10px] bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded text-indigo-700 font-bold uppercase tracking-wider">
                Support Desk
              </div>
            </div>

            {/* Conversation Log */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {historyLoading ? (
                <div className="flex flex-col items-center justify-center h-full gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-650" />
                  <span className="text-xs text-slate-400 font-semibold">Tải lịch sử cuộc gọi...</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="text-center py-20 text-slate-400 text-xs font-medium">
                  Chưa có lịch sử tin nhắn. Hãy gửi lời chào để bắt đầu hỗ trợ!
                </div>
              ) : (
                <div className="space-y-3">
                  {messages.map((msg) => {
                    const isOwn = msg.senderId === user?.id || msg.senderId === user?.email;
                    const content = msg.content || msg.message || '';
                    const senderName = (msg as any).senderName;
                    const branchLabel = (msg as any).branchLabel;
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                      >
                        <div className={`flex flex-col max-w-[72%] ${isOwn ? 'items-end' : 'items-start'}`}>
                          {/* Sender + branch badge */}
                          {!isOwn && (senderName || branchLabel) && (
                            <div className="flex items-center gap-1.5 mb-1">
                              {senderName && (
                                <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded-full">
                                  {senderName}
                                </span>
                              )}
                              {branchLabel && (
                                <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded-full">
                                  {branchLabel}
                                </span>
                              )}
                            </div>
                          )}
                          <div className={`px-4 py-2.5 rounded-2xl shadow-sm text-xs font-medium ${
                            isOwn ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white text-slate-800 rounded-bl-none border border-slate-150'
                          }`}>
                            {content}
                          </div>
                          <span className="text-[8px] text-slate-400 mt-1 font-semibold">
                            {msg.createdAt
                              ? new Date(msg.createdAt).toLocaleString('vi-VN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  day: '2-digit',
                                  month: '2-digit',
                                })
                              : ''}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Input Footer */}
            <div className="p-4 bg-white border-t border-slate-150 flex-shrink-0">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2 bg-slate-50 border border-slate-200 focus-within:border-indigo-300 focus-within:ring-2 focus-within:ring-indigo-100 rounded-xl px-3 py-1.5 transition-all"
              >
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={isConnected ? "Nhập tin nhắn phản hồi hỗ trợ kỹ thuật..." : "Đang chờ kết nối lại..."}
                  disabled={!isConnected}
                  className="flex-1 bg-transparent text-xs text-slate-800 placeholder-slate-400 focus:outline-none py-1.5 disabled:text-slate-400"
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim() || !isConnected}
                  className="flex-shrink-0 w-8 h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center text-white transition disabled:opacity-40"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center">
              <MessageSquare className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-bold text-slate-700">Trạm điều hành chat Admin</h4>
            <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
              Chọn một chi nhánh bên cột trái để hiển thị chi tiết lịch sử cuộc trò chuyện và bắt đầu tư vấn.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
