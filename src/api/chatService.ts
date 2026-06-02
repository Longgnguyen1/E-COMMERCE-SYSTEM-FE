import api from './axiosConfig';
import type { ChatMessage } from '../types';

// ============================================================
// Chat API Service — History loading from Spring Boot Backend
// Real-time messaging handled by useWebSocket hook
// Endpoints: /api/chat/*
// ============================================================

const chatService = {
  /**
   * Load chat history between the current user and a partner from the database.
   */
  getHistory: (partnerId: string) => {
    return api.get<ChatMessage[]>(`/chat/history/${partnerId}`);
  },

  getHistoryQuery: (user1: string, user2: string) => {
    return api.get<any[]>(`/chat/history?user1=${encodeURIComponent(user1)}&user2=${encodeURIComponent(user2)}`);
  },

  /**
   * Get list of conversations (users the current user has chatted with).
   */
  getConversations: () => {
    return api.get('/chat/conversations');
  },
};

export default chatService;
