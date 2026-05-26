import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { CartItem, Product } from '../types';

// ============================================================
// Cart Store — Zustand with user-scoped localStorage persistence
//
// BUG FIX: Cart is now isolated per user via a dynamic storage
// key: `cart_<userId>`. When a user logs out, clearCart() is
// called from authStore.signOut(), preventing data leakage
// between different user sessions.
// ============================================================

interface CartState {
  items: CartItem[];
  isOpen: boolean;
  addItem: (product: Product, quantity?: number) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  toggleCart: () => void;
  closeCart: () => void;
  getTotalAmount: () => number;
  getTotalItems: () => number;
}

/**
 * Resolves the current user's ID from localStorage at the time the
 * store is first initialised. This scopes the persisted cart data
 * to the specific user — each user gets their own key: `cart_<id>`.
 */
function getCartStorageKey(): string {
  try {
    const raw = localStorage.getItem('user');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.id) return `cart_${parsed.id}`;
    }
  } catch {
    // fallback to anonymous key
  }
  return 'cart_anonymous';
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      isOpen: false,

      addItem: (product, quantity = 1) => {
        set((state) => {
          const existingItem = state.items.find(
            (item) => item.product.id === product.id
          );
          if (existingItem) {
            return {
              items: state.items.map((item) =>
                item.product.id === product.id
                  ? { ...item, quantity: item.quantity + quantity }
                  : item
              ),
            };
          }
          return { items: [...state.items, { product, quantity }] };
        });
      },

      removeItem: (productId) => {
        set((state) => ({
          items: state.items.filter((item) => item.product.id !== productId),
        }));
      },

      updateQuantity: (productId, quantity) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.product.id === productId ? { ...item, quantity } : item
          ),
        }));
      },

      clearCart: () => set({ items: [], isOpen: false }),

      toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),

      closeCart: () => set({ isOpen: false }),

      getTotalAmount: () => {
        const { items } = get();
        return items.reduce(
          (total, item) => total + item.product.price * item.quantity,
          0
        );
      },

      getTotalItems: () => {
        const { items } = get();
        return items.reduce((total, item) => total + item.quantity, 0);
      },
    }),
    {
      // Dynamic key — scoped to the logged-in user's ID
      name: getCartStorageKey(),
      storage: createJSONStorage(() => localStorage),
    }
  )
);
