import api from './axiosConfig';
import type { UserProfile } from '../types';

// ============================================================
// Profile API Service — Spring Boot 3 Backend + MinIO Storage
// Endpoints: /api/users/profile/*
// ============================================================

const profileService = {
  /**
   * Get current user's profile.
   */
  getProfile: () => {
    return api.get<UserProfile>('/users/profile');
  },

  /**
   * Update profile info (fullName, phone, address, bio).
   */
  updateProfile: (data: Partial<UserProfile>) => {
    return api.put<UserProfile>('/users/profile', data);
  },

  /**
   * Upload avatar image to MinIO via Spring Boot.
   * MUST use FormData with 'image' key matching @RequestParam on backend.
   */
  uploadAvatar: (file: File) => {
    const formData = new FormData();
    formData.append('image', file); // 'image' must match Spring Boot @RequestParam
    return api.post<UserProfile>('/users/profile/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export default profileService;
