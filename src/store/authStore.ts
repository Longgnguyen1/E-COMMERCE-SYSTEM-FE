import { create } from 'zustand';
import type { UserProfile } from '../types';

// ============================================================
// Auth Store — Zustand state management for authentication
// Stores JWT token and user info in localStorage
// ============================================================

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: string;
}

interface AuthState {
  user: AuthUser | null;
  profile: UserProfile | null;
  token: string | null;
  loading: boolean;
  setAuth: (user: AuthUser, token: string) => void;
  setProfile: (profile: UserProfile | null) => void;
  updateUser: (updated: Partial<AuthUser>) => void;
  signOut: () => void;
  initialize: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  token: null,
  loading: true,

  setAuth: (user, token) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    set({ user, token, loading: false });
  },

  setProfile: (profile) => set({ profile }),

  updateUser: (updated) => {
    const currentUser = get().user;
    if (currentUser) {
      const newUser = { ...currentUser, ...updated };
      localStorage.setItem('user', JSON.stringify(newUser));
      set({ user: newUser });
    }
  },

  signOut: () => {
    // Wipe the in-memory cart state before clearing auth.
    // This prevents cart data leakage between different user sessions.
    // The user-scoped localStorage key (cart_<id>) is left on disk but
    // the live Zustand state is reset so the next user starts empty.
    import('../store/cartStore').then(({ useCartStore }) => {
      useCartStore.getState().clearCart();
    });
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ user: null, profile: null, token: null });
  },

  initialize: () => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');

    if (token && userStr) {
      try {
        const user = JSON.parse(userStr) as AuthUser;
        set({ user, token, loading: false });
      } catch {
        set({ user: null, profile: null, token: null, loading: false });
      }
    } else {
      set({ user: null, profile: null, token: null, loading: false });
    }
  },
}));
