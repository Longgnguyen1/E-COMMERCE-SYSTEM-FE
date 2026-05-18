import api from './axiosConfig';
import type { ChatMessage } from '../types';

// ============================================================
// Chat API Service — History loading from Spring Boot Backend
// Real-time messaging handled by useWebSocket hook
// Endpoints: /api/chat/*
// ============================================================

const chatService = {
  /**
   * Load chat history between two users from the database.
   */
  getHistory: (user1: string, user2: string) => {
    return api.get<ChatMessage[]>('/chat/history', {
      params: { user1, user2 },
    });
  },

  /**
   * Get list of conversations (users the current user has chatted with).
   */
  getConversations: () => {
    return api.get('/chat/conversations');
  },
};

export default chatService;
