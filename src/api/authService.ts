import api from './axiosConfig';

// ============================================================
// Auth API Service — Spring Boot 3 Backend
// Endpoints: /api/auth/*
// ============================================================

export interface LoginRequest {
  username: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface VerifyOtpRequest {
  email: string;
  otp: string;
}

export interface ResetPasswordRequest {
  email: string;
  otp: string;
  newPassword: string;
}

export interface AuthResponse {
  id: string;
  username: string;
  email: string;
  role: string;
  token?: string;
  accessToken?: string;
}

const authService = {
  /**
   * Login with username & password.
   * Returns JWT token + user info.
   */
  login: (data: LoginRequest) => {
    return api.post<AuthResponse>('/auth/login', data);
  },

  /**
   * Register a new user account.
   */
  register: (data: RegisterRequest) => {
    return api.post<AuthResponse>('/auth/register', data);
  },

  /**
   * Trigger OTP send to user's email (stored in Redis).
   */
  forgotPassword: (data: ForgotPasswordRequest) => {
    return api.post('/auth/forgot-password', data);
  },

  /**
   * Verify OTP code from Redis.
   */
  verifyOtp: (data: VerifyOtpRequest) => {
    return api.post('/auth/verify-otp', data);
  },

  /**
   * Reset password after OTP verification.
   */
  resetPassword: (data: ResetPasswordRequest) => {
    return api.post('/auth/reset-password', data);
  },
};

export default authService;
