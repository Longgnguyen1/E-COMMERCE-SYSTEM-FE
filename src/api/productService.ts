import api from './axiosConfig';
import type { Product } from '../types';

const productService = {
  /**
   * Get all available products (marketplace feed).
   */
  getAll: () => {
    return api.get<Product[]>('/products');
  },

  /**
   * Get only the authenticated vendor's own products.
   * Calls GET /api/products/me — backend filters by JWT subject (UUID).
   * Use this instead of getAll() + client-side filter in Inventory views.
   */
  getMyProducts: () => {
    return api.get<Product[]>('/products/me');
  },

  /**
   * Get a single product by ID.
   */
  getById: (id: string) => {
    return api.get<Product>(`/products/${id}`);
  },

  /**
   * 1. CREATE PRODUCT (SỬA Ở ĐÂY: Gửi JSON thuần đúng chuẩn @RequestBody)
   */
  create: (data: {
    name: string;
    description: string;
    price: number;
    stockQuantity: number;
    productCode: string; // Đảm bảo truyền đủ các trường Backend cần
    categoryId?: string;
  }) => {
    // Gửi Object phẳng, Axios tự động chuyển sang JSON (application/json)
    return api.post<Product>('/products', data);
  },

  /**
   * Update an existing product.
   */
  update: (id: string, data: Partial<Product>, config?: any) => {
    return api.put<Product>(`/products/${id}`, data, config);
  },

  /**
   * Delete a product.
   */
  delete: (id: string, config?: any) => {
    return api.delete(`/products/${id}`, config);
  },

  /**
   * 2. UPLOAD IMAGE (SỬA Ở ĐÂY: Đổi key thành 'file' để khớp với @RequestParam("file"))
   */
  uploadImage: (id: string, imageFile: File) => {
    const formData = new FormData();
    formData.append('file', imageFile); // Đổi từ 'image' thành 'file' theo đúng ý Backend

    return api.post(`/products/${id}/image`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export default productService;