// ============================================================
// API Services — barrel export
// Import services from here instead of direct file paths
// ============================================================

export { default as api } from './axiosConfig';
export { default as authService } from './authService';
export { default as profileService } from './profileService';
export { default as productService } from './productService';
export { default as chatService } from './chatService';
export { default as orderService } from './orderService';
export { default as categoryService } from './categoryService';
export { default as reviewService } from './reviewService';
export { default as wishlistService } from './wishlistService';
export { default as customerService } from './customerService';

// Named type exports from services
export type { CreateCustomerRequest, UpdateCustomerRequest } from './customerService';
export type { AuthResponse, LoginRequest, RegisterRequest } from './authService';
