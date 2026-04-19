import { create } from 'zustand';

export interface User {
  id: string;
  username: string;
  email: string;
  role: string;
}

interface AuthState {
  user: User | null;
  profile: any | null;  // For backward compatibility with existing supabase code
  token: string | null;
  loading: boolean;
  setAuth: (user: User, token: string) => void;
  setProfile: (profile: any) => void; // For backward compatibility
  signOut: () => void;
  initialize: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  profile: null,
  token: null,
  loading: true,
  setAuth: (user, token) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    set({ user, profile: user, token }); // Map profile to user initially
  },
  setProfile: (profile) => set({ profile }),
  signOut: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    set({ user: null, profile: null, token: null });
  },
  initialize: () => {
    const token = localStorage.getItem('token');
    const userStr = localStorage.getItem('user');
    
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr);
        set({ user, profile: user, token, loading: false });
      } catch (e) {
        set({ user: null, profile: null, token: null, loading: false });
      }
    } else {
      set({ user: null, profile: null, token: null, loading: false });
    }
  },
}));
