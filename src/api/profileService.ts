import api from './axiosConfig';
import type { UserProfile } from '../types';

// ============================================================
// Profile API Service — Spring Boot 3 Backend + MinIO Storage
//
// Endpoint convention (JWT-based):
//   GET /api/profile/{id}        → Fetch profile details
//   PUT /api/profile/{id}        → Update profile details
//   POST /api/profile/avatar     → Upload avatar to MinIO
// ============================================================

const profileService = {
  /**
   * Get user's profile by ID.
   * Endpoint: GET /api/profile/{userId}
   */
  getProfile: (userId: string) => {
    return api.get<UserProfile>(`/profile/${userId}`);
  },

  /**
   * Get public profile of any user by their UUID.
   * Endpoint: GET /api/profile/{userId}
   */
  getPublicProfile: (userId: string) => {
    return api.get<UserProfile>(`/profile/${userId}`);
  },

  /**
   * Update user's profile info.
   * Endpoint: PUT /api/profile/{userId}
   */
  updateProfile: (userId: string, data: Partial<UserProfile>) => {
    return api.put<UserProfile>(`/profile/${userId}`, data);
  },

  /**
   * Upload avatar image to MinIO via Spring Boot.
   * Key MUST be 'file' — matches @RequestParam("file") on backend.
   * Endpoint: POST /api/profile/avatar
   */
  uploadAvatar: (file: File) => {
    const formData = new FormData();
    formData.append('file', file); // 'file' matches Spring Boot @RequestParam
    return api.post<string>('/profile/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export default profileService;
