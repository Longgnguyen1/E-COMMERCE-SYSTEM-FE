import { useState, useEffect, useRef, useCallback } from 'react';
import { Send, User, Wifi, WifiOff, Search, MessageSquare, Circle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useWebSocket } from '../../hooks/useWebSocket';
import chatService from '../../api/chatService';
import { useAuthStore } from '../../store/authStore';
import type { ChatMessage, UserProfile, WsIncomingMessage } from '../../types';

// ============================================================
// ChatInterface — Messenger-style redesign
// WebSocket Protocol (UNCHANGED):
//   1. On chat open → send { senderId, type: "INIT_CHAT", content: "" }
//   2. Backend auto-greeting arrives via WS
//   3. Regular messages: { senderId, recipientId, content, type: "CHAT" }
// ============================================================

export default function ChatInterface() {
  const [conversations, setConversations] = useState<UserProfile[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [initChatSent, setInitChatSent] = useState(false);
  const [convSearch, setConvSearch] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuthStore();

  // ── WebSocket connection (logic UNCHANGED) ──────────────────
  const handleWsMessage = useCallback(
    (data: WsIncomingMessage) => {
      const chatMsg: ChatMessage = {
        id: data.id || Date.now().toString(),
        senderId: data.senderId,
        recipientId: data.recipientId,
        content: data.content,
        message: data.content,
        type: data.type,
        createdAt: data.createdAt || new Date().toISOString(),
      };
      setMessages((prev) => [...prev, chatMsg]);
    },
    []
  );

  const { connect, disconnect, sendInitChat, sendChatMessage, isConnected } =
    useWebSocket({
      onMessage: handleWsMessage,
      onOpen: () => console.log('[Chat] WebSocket connected'),
    });

  // ── Connect WebSocket on mount (UNCHANGED) ──────────────────
  useEffect(() => {
    if (user) {
      connect();
      loadConversations();
    }
    return () => { disconnect(); };
  }, [user]);

  // ── Send INIT_CHAT when connected (UNCHANGED) ───────────────
  useEffect(() => {
    if (isConnected && user && !initChatSent) {
      sendInitChat(user.id);
      setInitChatSent(true);
    }
  }, [isConnected, user, initChatSent, sendInitChat]);

  // ── Load history on user select (UNCHANGED) ─────────────────
  useEffect(() => {
    if (selectedUser && user) {
      loadMessages(selectedUser.id);
    }
  }, [selectedUser, user]);

  // ── Auto-scroll (UNCHANGED) ─────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus input when conversation selected
  useEffect(() => {
    if (selectedUser) inputRef.current?.focus();
  }, [selectedUser]);

  const loadConversations = async () => {
    if (!user) return;
    try {
      const response = await chatService.getConversations();
      const profiles = response.data || [];
      setConversations(profiles);
      if (profiles.length > 0 && !selectedUser) {
        setSelectedUser(profiles[0]);
      }
    } catch (err) {
      console.error('Failed to load conversations', err);
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (otherUserId: string) => {
    if (!user) return;
    try {
      const response = await chatService.getHistory(user.id, otherUserId);
      setMessages(response.data || []);
    } catch (err) {
      console.error('Failed to load messages', err);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedUser || !newMessage.trim()) return;

    sendChatMessage(user.id, selectedUser.id, newMessage.trim());

    const optimisticMsg: ChatMessage = {
      id: `local-${Date.now()}`,
      senderId: user.id,
      recipientId: selectedUser.id,
      content: newMessage.trim(),
      message: newMessage.trim(),
      type: 'CHAT',
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticMsg]);
    setNewMessage('');
  };

  // Filter conversations by search
  const filteredConversations = conversations.filter((c) =>
    c.fullName.toLowerCase().includes(convSearch.toLowerCase())
  );

  // ── Loading state ────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  // ── Empty state ──────────────────────────────────────────────
  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
        <div className="w-16 h-16 bg-indigo-50 rounded-2xl flex items-center justify-center mb-4">
          <MessageSquare className="w-8 h-8 text-indigo-400" />
        </div>
        <h3 className="text-base font-semibold text-slate-900 mb-1">No conversations yet</h3>
        <p className="text-sm text-slate-500 mb-4">Start chatting with buyers and sellers</p>
        <div className="flex items-center gap-1.5 text-xs">
          {isConnected ? (
            <><Wifi className="w-3.5 h-3.5 text-emerald-500" /><span className="text-emerald-600 font-medium">Connected</span></>
          ) : (
            <><WifiOff className="w-3.5 h-3.5 text-red-400" /><span className="text-red-500 font-medium">Disconnected</span></>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-gray-100"
      style={{ height: '640px' }}
    >
      {/* ══ LEFT: Conversations List ══════════════════════════════ */}
      <div className="w-72 flex-shrink-0 bg-white flex flex-col border-r border-slate-100">
        {/* Panel header */}
        <div className="px-4 pt-4 pb-3">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900">Messages</h2>
            {/* Live indicator */}
            <div className="flex items-center gap-1.5">
              <Circle
                className={`w-2 h-2 ${isConnected ? 'fill-emerald-500 text-emerald-500' : 'fill-red-400 text-red-400'}`}
              />
              <span className={`text-xs font-medium ${isConnected ? 'text-emerald-600' : 'text-red-500'}`}>
                {isConnected ? 'Live' : 'Offline'}
              </span>
            </div>
          </div>

          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={convSearch}
              onChange={(e) => setConvSearch(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-9 pr-3 py-2 bg-gray-100 border-0 rounded-xl text-xs text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
          </div>
        </div>

        {/* Conversations */}
        <div className="flex-1 overflow-y-auto">
          {filteredConversations.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">No results</p>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = selectedUser?.id === conv.id;
              return (
                <button
                  key={conv.id}
                  onClick={() => setSelectedUser(conv)}
                  className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-all duration-150 border-b border-slate-50 hover:bg-gray-50 ${
                    isSelected ? 'bg-indigo-50 border-l-[3px] border-l-indigo-500' : ''
                  }`}
                >
                  {/* Avatar with online dot */}
                  <div className="relative flex-shrink-0">
                    {conv.avatarUrl ? (
                      <img
                        src={conv.avatarUrl}
                        alt={conv.fullName}
                        className="w-10 h-10 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center">
                        <User className="w-5 h-5 text-indigo-500" />
                      </div>
                    )}
                    {/* Online indicator dot */}
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-white" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className={`text-sm font-semibold truncate ${isSelected ? 'text-indigo-900' : 'text-slate-800'}`}>
                      {conv.fullName}
                    </div>
                    <div className="text-xs text-slate-400 truncate mt-0.5">
                      {conv.phone || 'Tap to start chatting'}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* ══ RIGHT: Active Chat ════════════════════════════════════ */}
      <div className="flex-1 flex flex-col min-w-0">
        {selectedUser ? (
          <>
            {/* Chat header */}
            <div className="bg-white px-5 py-3.5 border-b border-slate-100 flex items-center gap-3 shadow-sm">
              <div className="relative flex-shrink-0">
                {selectedUser.avatarUrl ? (
                  <img
                    src={selectedUser.avatarUrl}
                    alt={selectedUser.fullName}
                    className="w-9 h-9 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-indigo-100 flex items-center justify-center">
                    <User className="w-4.5 h-4.5 text-indigo-500" style={{ width: 18, height: 18 }} />
                  </div>
                )}
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-white" />
              </div>
              <div>
                <div className="font-semibold text-slate-900 text-sm leading-tight">
                  {selectedUser.fullName}
                </div>
                <div className="text-xs text-emerald-500 font-medium flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full inline-block" />
                  Online
                </div>
              </div>

              {/* Connection badge */}
              <div className="ml-auto flex items-center gap-1.5">
                {isConnected ? (
                  <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-red-400" />
                )}
              </div>
            </div>

            {/* Messages area */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2 bg-gray-100">
              <AnimatePresence initial={false}>
                {messages.map((message) => {
                  const isOwn = message.senderId === user?.id;
                  const isSystem = message.type === 'SYSTEM' || message.type === 'INIT_CHAT';
                  const content = message.content || message.message || '';

                  if (isSystem) {
                    return (
                      <div key={message.id} className="flex justify-center py-1">
                        <span className="text-xs text-slate-400 bg-white/80 px-3 py-1 rounded-full shadow-sm">
                          {content}
                        </span>
                      </div>
                    );
                  }

                  return (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 10, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                    >
                      {/* Receiver avatar */}
                      {!isOwn && (
                        <div className="w-7 h-7 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0 mr-2 self-end mb-4">
                          {selectedUser.avatarUrl ? (
                            <img src={selectedUser.avatarUrl} className="w-7 h-7 rounded-full object-cover" alt="" />
                          ) : (
                            <User className="w-3.5 h-3.5 text-indigo-500" />
                          )}
                        </div>
                      )}

                      <div className={`flex flex-col max-w-xs ${isOwn ? 'items-end' : 'items-start'}`}>
                        {/* Bubble */}
                        <div
                          className={`px-4 py-2.5 shadow-sm ${
                            isOwn
                              ? 'bg-indigo-600 text-white rounded-2xl rounded-br-md'
                              : 'bg-white text-slate-800 rounded-2xl rounded-bl-md'
                          }`}
                        >
                          <p className="text-sm leading-relaxed break-words">{content}</p>
                        </div>
                        {/* Timestamp */}
                        <p className={`text-[10px] mt-1 ${isOwn ? 'text-slate-500' : 'text-slate-400'}`}>
                          {new Date(message.createdAt || Date.now()).toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
              <div ref={messagesEndRef} />
            </div>

            {/* Input bar */}
            <form
              onSubmit={handleSendMessage}
              className="bg-white px-4 py-3.5 border-t border-slate-100"
            >
              <div className="flex items-center gap-2 bg-gray-100 rounded-2xl px-4 py-1.5">
                <input
                  ref={inputRef}
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder={isConnected ? 'Type a message...' : 'Reconnecting...'}
                  disabled={!isConnected}
                  className="flex-1 bg-transparent text-sm text-slate-800 placeholder-slate-400 focus:outline-none disabled:text-slate-400 py-1.5"
                />
                <motion.button
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.92 }}
                  type="submit"
                  disabled={!newMessage.trim() || !isConnected}
                  className="flex-shrink-0 w-8 h-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label="Send message"
                >
                  <Send className="w-3.5 h-3.5 text-white" />
                </motion.button>
              </div>
            </form>
          </>
        ) : (
          /* No conversation selected */
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center mb-3">
              <MessageSquare className="w-7 h-7 text-indigo-300" />
            </div>
            <p className="text-sm font-medium text-slate-500">Select a conversation</p>
            <p className="text-xs text-slate-400 mt-1">Choose from the list on the left</p>
          </div>
        )}
      </div>
    </div>
  );
}
