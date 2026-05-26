import api from './axiosConfig';
import type { Order } from '../types';

// ============================================================
// Order API Service — Spring Boot 3 Backend
// Endpoints: /api/orders/*
// ============================================================

const orderService = {
  /**
   * Get orders, optionally filtered by branchId.
   */
  getOrders: (branchId?: string) => {
    return api.get<Order[]>('/orders', {
      params: branchId ? { branchId } : undefined,
    });
  },

  /**
   * Get all orders for the current user.
   */
  getAll: (branchId?: string) => {
    return api.get<Order[]>('/orders', {
      params: branchId ? { branchId } : undefined,
    });
  },

  /**
   * Create a new order.
   */
  create: (data: {
    totalAmount: number;
    shippingAddress: string;
    paymentMethod: string;
    items: Array<{
      productId: string;
      quantity: number;
      price: number;
      sellerId: string;
    }>;
  }) => {
    return api.post<Order>('/orders', data);
  },

  /**
   * Update order status (for sellers).
   */
  updateStatus: (orderId: string, status: string) => {
    return api.put(`/orders/${orderId}/status`, { status });
  },

  /**
   * [DEV ONLY] Simulate a successful payment for an order.
   * Calls POST /api/orders/{orderId}/mock-payment-success on the backend,
   * which forces the order status to PAID without a real payment gateway.
   * Remove or guard behind a feature flag before going to production.
   */
  triggerMockPayment: (orderId: string) => {
    return api.post<Order>(`/orders/${orderId}/mock-payment-success`);
  },
};

export default orderService;
