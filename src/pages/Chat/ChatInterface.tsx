import { useState, useEffect, useRef, useCallback } from 'react';
import { Send, Bot, Sparkles, HelpCircle, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';
import { useWebSocket } from '../../hooks/useWebSocket';
import chatService from '../../api/chatService';
import { useAuthStore } from '../../store/authStore';
import type { ChatMessage, WsIncomingMessage } from '../../types';
import toast from 'react-hot-toast';

// Helper questions for quick user clicks
const HELP_QUESTIONS = [
  { label: 'Hướng dẫn POS & VietQR', query: 'POS bán hàng' },
  { label: 'Dashboard & Thống kê', query: 'Thống kê biểu đồ' },
  { label: 'CRUD Hàng hóa & MinIO', query: 'CRUD Hàng hóa chi nhánh' },
  { label: 'Xuất hóa đơn file Excel', query: 'Xuất hóa đơn Excel' }
];

export default function ChatInterface() {
  const { user } = useAuthStore();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [initChatSent, setInitChatSent] = useState(false);
  const [chatMode, setChatMode] = useState<'ADMIN' | 'CHATBOT'>('CHATBOT');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Chatbot ID is scoped to current user: user.id + "shop"
  const botPartnerId = 'CHATBOT';

  // ── WebSocket message handler ─────────────────────────────
  const handleWsMessage = useCallback(
    (data: WsIncomingMessage) => {
      // Append incoming message from WebSocket to chat state
      const chatMsg: ChatMessage = {
        id: data.id || Date.now().toString(),
        senderId: data.senderId,
        recipientId: data.recipientId,
        content: data.content,
        message: data.content,
        type: data.type,
        createdAt: data.createdAt || new Date().toISOString(),
      };
      setMessages((prev) => {
        // Prevent duplicate logs if already present locally
        if (prev.some(m => m.id === chatMsg.id || (m.content === chatMsg.content && m.senderId === chatMsg.senderId && Math.abs(new Date(m.createdAt || 0).getTime() - new Date(chatMsg.createdAt || 0).getTime()) < 1000))) {
          return prev;
        }
        return [...prev, chatMsg];
      });
    },
    []
  );

  const { connect, disconnect, sendInitChat, sendMessage, isConnected, wsStatus } =
    useWebSocket({
      onMessage: handleWsMessage,
      onOpen: () => console.log('[Chatbot] WebSocket connected successfully!'),
      onError: () => console.error('[Chatbot] WebSocket error encountered'),
    });

  // ── Load Chat History ──────────────────────────────────────
  const loadChatHistory = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      // Fetch history for chatbot
      const resBot = await chatService.getHistoryQuery(user.email, botPartnerId);
      // Fetch history for admin desk
      const resAdmin = await chatService.getHistoryQuery(user.email, 'ADMIN');
      
      const mapMessage = (m: any): ChatMessage => ({
        id: m.id?.toString() || Math.random().toString(),
        senderId: m.senderId,
        recipientId: m.recipientId || m.receiverId,
        content: m.content || m.message,
        message: m.content || m.message,
        type: 'CHAT',
        createdAt: m.timestamp || m.createdAt || new Date().toISOString(),
      });

      const combined = [
        ...(resBot.data || []).map(mapMessage),
        ...(resAdmin.data || []).map(mapMessage)
      ];

      // Sort combined history by timestamp
      combined.sort((a, b) => {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeA - timeB;
      });
      setMessages(combined);
    } catch (err) {
      console.error('Failed to load chat history', err);
      toast.error('Lỗi khi tải lịch sử chat');
    } finally {
      setLoading(false);
    }
  }, [user, botPartnerId]);

  // Connect WebSocket and load history on mount
  useEffect(() => {
    if (user) {
      connect();
      loadChatHistory();
    }
    return () => {
      disconnect();
    };
  }, [user, connect, disconnect, loadChatHistory]);

  // Send INIT_CHAT signal when WebSocket opens
  useEffect(() => {
    if (isConnected && user && !initChatSent) {
      sendInitChat(user.id);
      setInitChatSent(true);
    }
  }, [isConnected, user, initChatSent, sendInitChat]);

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, chatMode]);

  // Focus input on select
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // ── Handle sending message ──────────────────────────────────
  const handleSendMessage = (textToSend: string) => {
    if (!user || !textToSend.trim() || !isConnected) return;

    const userMessageContent = textToSend.trim();

    // 1. Optimistically append user's message to state
    const userMsg: ChatMessage = {
      id: `local-user-${Date.now()}`,
      senderId: user.id,
      recipientId: chatMode === 'CHATBOT' ? 'CHATBOT' : 'ADMIN',
      content: userMessageContent,
      message: userMessageContent,
      type: 'CHAT',
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setNewMessage('');

    // 2. Send user message to WebSocket (saves to DB in backend processAndSave)
    sendMessage({
      senderId: user.id,
      recipientId: chatMode === 'CHATBOT' ? 'CHATBOT' : 'ADMIN',
      content: userMessageContent,
      type: 'CHAT',
      target: chatMode,
      message: userMessageContent,
    });
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(newMessage);
  };

  // Filter messages based on chatMode
  const displayedMessages = messages.filter((m) => {
    const isBot =
      m.senderId === 'CHATBOT' ||
      m.recipientId === 'CHATBOT' ||
      m.senderId.endsWith('shop') ||
      m.recipientId?.endsWith('shop');
    return chatMode === 'CHATBOT' ? isBot : !isBot;
  });

  return (
    <div className="flex flex-col md:flex-row rounded-2xl overflow-hidden border border-slate-200 shadow-soft bg-slate-50 h-[calc(100vh-10rem)] min-h-0">
      
      {/* ══ LEFT: Info Panel & Quick Actions (30%) ════════════════ */}
      <div className="w-full md:w-80 flex-shrink-0 bg-white flex flex-col border-r border-slate-150 p-5 gap-5">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-650">
              <Bot className="w-4 h-4" />
            </div>
            <span className="text-sm font-extrabold text-slate-800">Trợ Lý Kỹ Thuật</span>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Hệ thống hỗ trợ bán hàng thông minh và kết nối trực tuyến với phòng kỹ thuật POS MarketHub.
          </p>
        </div>

        {/* Live indicator */}
        <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500 font-medium">Trạng thái kết nối:</span>
          <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-red-400'}`} />
            <span className={`font-bold ${isConnected ? 'text-emerald-600' : 'text-red-500'}`}>
              {isConnected ? 'Sẵn sàng (WS)' : `Mất kết nối (${wsStatus})`}
            </span>
          </div>
        </div>

        {/* Quick action buttons */}
        <div className="space-y-2.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Gợi ý câu hỏi kỹ thuật</span>
          <div className="flex flex-col gap-2">
            {HELP_QUESTIONS.map((q) => (
              <button
                key={q.label}
                onClick={() => {
                  setChatMode('CHATBOT');
                  handleSendMessage(q.query);
                }}
                disabled={!isConnected}
                className="flex items-start gap-2 text-left p-2.5 bg-slate-50 hover:bg-indigo-50 border border-slate-150 hover:border-indigo-200 rounded-xl transition text-xs font-semibold text-slate-700 hover:text-indigo-800 disabled:opacity-40"
              >
                <HelpCircle className="w-4 h-4 text-indigo-500 flex-shrink-0 mt-0.5" />
                <span>{q.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Thesis Details */}
       
      </div>

      {/* ══ RIGHT: Main Chat Area (70%) ══════════════════════════ */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-100 min-h-0">
        
        {/* Chat Header */}
        <div className="bg-white px-5 py-3.5 border-b border-slate-150 flex items-center justify-between shadow-sm flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-9 h-9 rounded-full bg-indigo-650 flex items-center justify-center text-white">
                <Bot className="w-5 h-5" />
              </div>
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-400 rounded-full border-2 border-white" />
            </div>
            <div>
              <div className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5">
                <span>{chatMode === 'CHATBOT' ? 'Trợ lý AI Hỗ trợ' : 'Trực quầy Admin'}</span>
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              </div>
              <div className="text-[10px] text-emerald-500 font-semibold flex items-center gap-1">
                {chatMode === 'CHATBOT' ? 'Phản hồi thông tin và kho hàng qua AI' : 'Trò chuyện trực tiếp với Admin'}
              </div>
            </div>
          </div>

          <button
            onClick={loadChatHistory}
            disabled={loading}
            className="p-1.5 hover:bg-slate-50 border border-slate-200 rounded-lg text-slate-500 transition"
            title="Làm mới lịch sử chat"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white border-b border-slate-150 px-5 py-2 flex-shrink-0">
          <div className="flex bg-slate-100 p-1 rounded-xl max-w-md">
            <button
              type="button"
              onClick={() => setChatMode('CHATBOT')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                chatMode === 'CHATBOT'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              TRỢ LÝ AI HỖ TRỢ
            </button>
            <button
              type="button"
              onClick={() => setChatMode('ADMIN')}
              className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                chatMode === 'ADMIN'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              TRỰC QUẦY ADMIN
            </button>
          </div>
        </div>

        {/* Messages list */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 min-h-0">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-full gap-2">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-650" />
              <p className="text-xs text-slate-400 font-semibold">Đang nạp lịch sử cuộc trò chuyện...</p>
            </div>
          ) : displayedMessages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center max-w-sm mx-auto space-y-3">
              <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
                <Bot className="w-7 h-7" />
              </div>
              <h4 className="text-sm font-bold text-slate-700">
                {chatMode === 'CHATBOT' ? 'Trò chuyện với Trợ lý AI' : 'Kết nối với Admin'}
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                {chatMode === 'CHATBOT'
                  ? 'Nhập câu hỏi hoặc chọn các nút gợi ý bên trái để khám phá cách vận hành phần mềm.'
                  : 'Gửi tin nhắn trực tiếp để trao đổi kỹ thuật với Admin.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {displayedMessages.map((message) => {
                const isOwn = message.senderId === user?.id;
                const content = message.content || message.message || '';
                
                return (
                  <motion.div
                    key={message.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                  >
                    {/* Bot avatar */}
                    {!isOwn && (
                      <div className="w-8 h-8 rounded-full bg-indigo-150 flex items-center justify-center flex-shrink-0 mr-2.5 self-start text-indigo-700 border border-indigo-200">
                        <Bot className="w-4.5 h-4.5" style={{ width: 16, height: 16 }} />
                      </div>
                    )}

                    <div className={`flex flex-col max-w-[80%] md:max-w-[70%] ${isOwn ? 'items-end' : 'items-start'}`}>
                      {/* Bubble */}
                      <div
                        className={`px-4 py-2.5 shadow-sm whitespace-pre-wrap leading-relaxed text-xs ${
                          isOwn
                            ? 'bg-indigo-600 text-white rounded-2xl rounded-br-none font-medium'
                            : 'bg-white text-slate-800 rounded-2xl rounded-bl-none border border-slate-150 font-medium'
                        }`}
                      >
                        {content}
                      </div>
                      {/* Timestamp */}
                      <span className="text-[9px] text-slate-400 mt-1 font-semibold">
                        {message.createdAt
                          ? new Date(message.createdAt).toLocaleTimeString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Chat input form */}
        <form
          onSubmit={handleFormSubmit}
          className="bg-white px-5 py-3 border-t border-slate-150 flex-shrink-0"
        >
          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 focus-within:border-indigo-300 focus-within:ring-2 focus-within:ring-indigo-100 rounded-xl px-3 py-1.5 transition-all">
            <input
              ref={inputRef}
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder={
                isConnected
                  ? chatMode === 'CHATBOT'
                    ? 'Hỏi trợ lý AI về mặt hàng, giá bán, tồn kho hoặc kỹ thuật...'
                    : 'Nhập tin nhắn gửi trực tiếp đến Admin trực quầy...'
                  : 'WebSocket đang nạp lại...'
              }
              disabled={!isConnected}
              className="flex-1 bg-transparent text-xs text-slate-800 placeholder-slate-400 focus:outline-none py-1.5 disabled:text-slate-400"
            />
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              type="submit"
              disabled={!newMessage.trim() || !isConnected}
              className="flex-shrink-0 w-8 h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center text-white transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </form>

      </div>
    </div>
  );
}

// Simple loader helper icon
function Loader2({ className }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}
