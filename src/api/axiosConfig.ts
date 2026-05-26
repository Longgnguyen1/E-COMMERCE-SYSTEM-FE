import axios, { AxiosError, InternalAxiosRequestConfig, AxiosResponse } from 'axios';
import toast from 'react-hot-toast';

// ============================================================
// Axios Instance — configured for Java Spring Boot 3 Backend
// Base URL: http://localhost:8080/api
//
// CORS Policy:
//   - Backend: WebMvcConfigurer allowCredentials = true
//   - Frontend: withCredentials = true (required for cookie-based
//     sessions and proper CORS preflight handling)
//
// Auth Flow:
//   - JWT stored in localStorage (key: "token")
//   - Auto-injected as "Authorization: Bearer <token>" on every request
// ============================================================

const API_BASE_URL = 'http://localhost:8080/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15005,
  // ─── REQUIRED: Must match Spring Security allowCredentials = true ───
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// ─── Request Interceptor: Auto-inject JWT Bearer Token ────────
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem('token');
    if (token) {
      if (!config.headers) {
        config.headers = {} as any;
      }
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error)
);

// ─── Response Interceptor: Centralized error handling ─────────
api.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError<{ message?: string; error?: string }>) => {
    const status = error.response?.status;
    const backendMessage =
      error.response?.data?.message || error.response?.data?.error;

    switch (status) {
      case 401:
        // Token expired or invalid → wipe auth state and redirect
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        if (window.location.pathname !== '/login') {
          toast.error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
          window.location.href = '/login';
        }
        break;

      case 403:
        toast.error(backendMessage || 'Bạn không có quyền thực hiện thao tác này.');
        break;

      case 404:
        // Don't toast globally — callers handle 404 locally
        console.warn('[API 404]', error.config?.url, backendMessage);
        break;

      case 500:
        toast.error(backendMessage || 'Lỗi server. Vui lòng thử lại sau.');
        break;

      default:
        if (status && status >= 400) {
          console.error(`[API ${status}]`, error.config?.url, backendMessage);
        }
    }

    return Promise.reject(error);
  }
);

export default api;
