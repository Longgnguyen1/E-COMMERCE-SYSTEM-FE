import api from './axiosConfig';
import type { Review, CreateReviewRequest } from '../types';

// ============================================================
// Review API Service — Product ratings and comments
// Endpoints: /api/products/{productId}/reviews
//
// SECURITY: userId is NEVER sent in the request body.
// The backend extracts userId from the JWT via SecurityContextHolder.
// ============================================================

const reviewService = {
  /**
   * Get all reviews for a specific product.
   * Returns reviews with embedded reviewer info (fullName, avatarUrl).
   */
  getByProduct: (productId: string) => {
    return api.get<Review[]>(`/products/${productId}/reviews`);
  },

  /**
   * Submit a new review for a product.
   * The backend reads userId from the JWT — never pass it here.
   *
   * @param productId - The product being reviewed
   * @param data - { rating: 1-5, comment: string }
   */
  create: (productId: string, data: CreateReviewRequest) => {
    return api.post<Review>(`/products/${productId}/reviews`, data);
  },

  /**
   * Delete a review (own review only — enforced server-side).
   */
  remove: (productId: string, reviewId: string) => {
    return api.delete(`/products/${productId}/reviews/${reviewId}`);
  },
};

export default reviewService;
