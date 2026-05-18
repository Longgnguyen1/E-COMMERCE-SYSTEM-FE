import api from './axiosConfig';
import type { WishlistStatus } from '../types';

// ============================================================
// Wishlist API Service — Toggle Like/Unlike mechanism
// Endpoints: /api/wishlist/*
//
// SECURITY: userId is NEVER sent in the request body.
// The backend extracts userId from the JWT via SecurityContextHolder.
//
// Toggle logic (server-side):
//   - If (productId, userId) pair EXISTS → DELETE it → return "REMOVED"
//   - If pair DOES NOT EXIST → INSERT it  → return "ADDED"
// ============================================================

const wishlistService = {
  /**
   * Toggle wishlist status for a product.
   * Returns { status: "ADDED" | "REMOVED", productId }.
   * The backend determines userId from the JWT automatically.
   */
  toggle: (productId: string) => {
    return api.post<WishlistStatus>('/wishlist/toggle', { productId });
  },

  /**
   * Get all wishlisted product IDs for the current user.
   * Used to initialize heart button state on page load.
   */
  getAll: () => {
    return api.get<string[]>('/wishlist');
  },
};

export default wishlistService;
