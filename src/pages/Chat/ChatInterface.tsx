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
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Chatbot ID is scoped to current user: user.id + "shop"
  const botPartnerId = user ? `${user.id}shop` : 'chatbot';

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
        // Prevent duplicate logs if already present locally (e.g. from optimistic update)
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
      const response = await chatService.getHistory(botPartnerId);
      setMessages(response.data || []);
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
  }, [messages]);

  // Focus input on select
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // ── Bot Brain — Contextual Answers ──────────────────────────
  const getBotResponse = (input: string): string => {
    const text = input.toLowerCase().trim();
    if (text.includes('pos') || text.includes('bán lẻ') || text.includes('vietqr') || text.includes('crm') || text.includes('thanh toán')) {
      return `Cổng POS Bán hàng (Tab 3) cho phép bạn lên đơn hàng lẻ tại quầy nhanh chóng. Hướng dẫn các bước sử dụng:
1. Thêm hàng vào giỏ: Nhân viên POS click chọn sản phẩm từ lưới hàng hóa, chọn chi nhánh xuất hàng và số lượng phù hợp.
2. Tra cứu CRM: Nhập số điện thoại khách hàng ở ô CRM để tra cứu thông tin. Hệ thống tự động bốc hạng VIP (Loyal, Silver, Gold, VIP, Platinum, Diamond) để áp mức giảm giá tự động từ 5% đến 25% lên tổng tiền.
3. Thanh toán VietQR: Nhấn "Tiếp tục thanh toán" để hệ thống render động mã QR thanh toán ngân hàng (chuẩn VietQR qua api.vietqr.io) chứa số tiền và thông tin hóa đơn.
4. Hoàn tất: Khi khách thanh toán thành công, nhấn "Xác nhận thành công". Frontend sẽ gửi lệnh POST /api/orders để chạy PlaceOrderUseCase tại Backend (ghi UUID đơn hàng, đóng băng đơn giá bán vào order_items, trừ kho vật lý và dọn giỏ hàng tạm Redis). Sau đó hệ thống tự động chuyển sang Tab 4 để quản lý hóa đơn.`;
    }
    
    if (text.includes('thống kê') || text.includes('dashboard') || text.includes('doanh thu') || text.includes('biểu đồ')) {
      return `Phân hệ Dashboard & Thống kê tổng quan (Tab 1) cung cấp số liệu phân tích trực quan sử dụng thư viện Recharts:
1. Biểu đồ tròn (Pie Chart): Hiển thị chi tiết tỷ trọng doanh số đóng góp và mức độ tăng trưởng của từng chi nhánh con trực thuộc. Biểu đồ có phần chú thích (Legends) màu sắc phân cấp rõ ràng theo tên chi nhánh.
2. Biểu đồ cột/đường (Weekly Bar Chart): Biểu diễn tổng doanh thu gộp toàn chuỗi theo các tuần gần nhất một cách sinh động, sinh lợi nhuận thực tế.
3. Chỉ số KPI chính: Giúp chủ cửa hàng theo dõi nhanh tổng doanh thu gộp, tổng số lượng hóa đơn, và các cảnh báo hết hàng (sản phẩm có số lượng tồn kho dưới 5).`;
    }

    if (text.includes('hàng hóa') || text.includes('sản phẩm') || text.includes('chi nhánh') || text.includes('crud')) {
      return `Phân hệ Hàng hóa Chi nhánh (Tab 2) hỗ trợ quản lý phân cấp nhiều chi nhánh:
1. Hiển thị Grid danh sách: Ban đầu, chủ shop sẽ thấy tất cả chi nhánh con trực thuộc (gọi API GET /api/branches). Tại mỗi ô chi nhánh có nút "Xem thông tin".
2. Bảng sản phẩm chi nhánh con: Khi click xem thông tin, hệ thống render bảng chứa danh sách mặt hàng của chi nhánh nhỏ đó (lọc theo đúng user_id / owner_id của chi nhánh nhỏ).
3. Thao tác CRUD trọn gói: Tích hợp đầy đủ bộ nút bấm Form Modal để thực hiện thêm, sửa, xóa, và bật/tắt trạng thái bán hàng (Available/Hidden/Out of stock).
4. Đồng bộ MinIO: Hình ảnh sản phẩm tải lên từ Form Modal sẽ được tải lên trực tiếp thông qua SDK MinIO ở phía Backend Java Spring Boot 3.`;
    }

    if (text.includes('hóa đơn') || text.includes('excel') || text.includes('lịch sử') || text.includes('xuất')) {
      return `Phân hệ Quản lý hóa đơn & Lịch sử thanh toán (Tab 4) giúp in và quản lý hóa đơn:
1. Bảng dữ liệu: Hiển thị toàn bộ hóa đơn bán ra được lấy trực tiếp từ cơ sở dữ liệu Backend.
2. Nhãn màu sắc Badge: Phân loại trạng thái hóa đơn trực quan qua Tailwind CSS gồm PENDING (Màu vàng), PAID (Màu xanh lá), CANCELLED (Màu đỏ).
3. Xuất hóa đơn Excel: Tích hợp nút "Xuất hóa đơn file Excel". Khi bấm nút, Frontend thực hiện gửi request Axios cài đặt cấu hình responseType: 'blob' để nhận luồng byte stream nhị phân từ thư viện Apache POI phía Backend, sau đó sinh ra một URL ảo (window.URL.createObjectURL) để tải xuống file hoadon.xlsx nguyên bản không bị lỗi định dạng.`;
    }

    if (text.includes('chào') || text.includes('hello') || text.includes('hi') || text.includes('bắt đầu')) {
      return `Xin chào! Tôi là Trợ lý kỹ thuật thông minh của hệ thống POS MarketHub.
Đây là Đồ án tốt nghiệp chuỗi cửa hàng trực tuyến của sinh viên:
- Nguyễn Vũ Long - Lớp 73DCTT23 - Mã SV: 73DCTT22358.

Tôi có thể hỗ trợ hướng dẫn bạn cách sử dụng các phân hệ của phần mềm. Hãy chọn một trong các câu hỏi gợi ý bên dưới hoặc nhập từ khóa để tôi trả lời nhé!`;
    }

    return `Cảm ơn bạn đã đặt câu hỏi cho hệ thống! 
Đây là Đồ án tốt nghiệp của sinh viên Nguyễn Vũ Long (Mã SV: 73DCTT22358 - Lớp 73DCTT23).

Bạn có thể gõ các từ khóa sau để được hướng dẫn chi tiết cách vận hành:
- Gõ 'POS': Hướng dẫn bán lẻ, CRM giảm giá, thanh toán VietQR và đặt đơn.
- Gõ 'Dashboard': Hướng dẫn xem các biểu đồ Recharts doanh thu.
- Gõ 'Hàng hóa': Hướng dẫn quản lý chi nhánh con và CRUD sản phẩm đồng bộ MinIO.
- Gõ 'Hóa đơn': Hướng dẫn quản lý trạng thái hóa đơn và xuất Excel.`;
  };

  // ── Handle sending message ──────────────────────────────────
  const handleSendMessage = (textToSend: string) => {
    if (!user || !textToSend.trim() || !isConnected) return;

    const userMessageContent = textToSend.trim();

    // 1. Optimistically append user's message to state
    const userMsg: ChatMessage = {
      id: `local-user-${Date.now()}`,
      senderId: user.id,
      recipientId: botPartnerId,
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
      recipientId: botPartnerId,
      content: userMessageContent,
      type: 'CHAT',
    });

    // 3. Generate bot response and send it through WebSocket after a short delay
    const botResponseText = getBotResponse(userMessageContent);
    setTimeout(() => {
      // Sending bot response as coming from botPartnerId to user.id
      // The backend WebSocket handler registers botPartnerId session and forwards it back to user.id
      sendMessage({
        senderId: botPartnerId,
        recipientId: user.id,
        content: botResponseText,
        type: 'CHAT',
      });
    }, 850);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(newMessage);
  };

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
            Hệ thống trợ lý Chatbot tự động trả lời hướng dẫn vận hành kỹ thuật phần mềm quản lý POS.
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
                onClick={() => handleSendMessage(q.query)}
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
        <div className="mt-auto bg-gradient-to-br from-indigo-50 to-indigo-100/50 border border-indigo-100 p-3 rounded-xl text-[10px] text-slate-500 leading-relaxed">
          <span className="font-bold text-indigo-800 block mb-1">Đồ Án Tốt Nghiệp</span>
          <span className="block font-medium">Sinh viên: Nguyễn Vũ Long</span>
          <span className="block">Lớp: 73DCTT23</span>
          <span className="block">Mã SV: 73DCTT22358</span>
        </div>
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
                <span>Bot Trợ Lý Hỗ Trợ Kỹ Thuật</span>
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              </div>
              <div className="text-[10px] text-emerald-500 font-semibold flex items-center gap-1">
                Active 100% qua WebSocket Raw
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

        {/* Messages list */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 min-h-0">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-full gap-2">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-650" />
              <p className="text-xs text-slate-400 font-semibold">Đang nạp lịch sử cuộc trò chuyện...</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center max-w-sm mx-auto space-y-3">
              <div className="w-14 h-14 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
                <Bot className="w-7 h-7" />
              </div>
              <h4 className="text-sm font-bold text-slate-700">Trò chuyện với Bot kỹ thuật</h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Chưa có lịch sử tin nhắn. Hãy nhập "Chào" hoặc chọn các nút gợi ý bên trái để khám phá cách vận hành phần mềm.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {messages.map((message) => {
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
              placeholder={isConnected ? 'Nhập câu hỏi hỗ trợ kỹ thuật về POS, Excel, Hàng hóa, Thống kê...' : 'WebSocket đang nạp lại...'}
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
