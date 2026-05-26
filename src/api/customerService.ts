import api from './axiosConfig';
import type { Customer, CustomerType } from '../types';

// ============================================================
// Customer CRM Service — /api/customers
//
// ID format: True UUID string (e.g., "550e8400-e29b-41d4-a716-446655440000")
// Never use sequential integers — the Backend's CustomerId Value Object
// wraps a UUID and Hibernate maps it to VARCHAR(36) in MySQL.
// ============================================================

export interface CreateCustomerRequest {
  fullName: string;
  phone: string;
  customerType?: CustomerType;
  notes?: string;
}

export interface UpdateCustomerRequest {
  fullName?: string;
  phone?: string;
  customerType?: CustomerType;
  totalSpent?: number;
  discountPercentage?: number;
  notes?: string;
}

const customerService = {
  /** Fetch all customers — GET /api/customers */
  getAll: () => api.get<Customer[]>('/customers'),

  /**
   * Get a single customer by True-UUID.
   * GET /api/customers/{id}
   */
  getById: (id: string) => api.get<Customer>(`/customers/${id}`),

  /**
   * Search customer by phone number.
   * GET /api/customers/search?phone=xxx
   */
  searchByPhone: (phone: string) =>
    api.get<Customer>(`/customers/search?phone=${encodeURIComponent(phone)}`),

  /**
   * Create a new CRM customer record.
   * POST /api/customers
   */
  create: (data: CreateCustomerRequest) =>
    api.post<Customer>('/customers', data),

  /**
   * Update a customer by True-UUID.
   * PUT /api/customers/{id}
   */
  update: (id: string, data: UpdateCustomerRequest) =>
    api.put<Customer>(`/customers/${id}`, data),

  /**
   * Delete a customer by True-UUID.
   * DELETE /api/customers/{id}
   */
  delete: (id: string) => api.delete(`/customers/${id}`),
};

export default customerService;
