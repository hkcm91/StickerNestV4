/**
 * StickerNest v2 - Cart Persistence Store
 * Zustand store for managing shopping cart with localStorage persistence
 * and backend sync for authenticated customers
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Product } from '../types/commerce';

// ============================================
// Types
// ============================================

export interface CartItem {
  /** Unique identifier for cart item (product ID + variant) */
  id: string;
  /** Product details */
  product: Product;
  /** Quantity */
  quantity: number;
  /** Variant selection (size, color, etc.) */
  variant?: Record<string, string>;
  /** Added timestamp */
  addedAt: number;
}

export interface Cart {
  /** Creator ID this cart belongs to */
  creatorId: string;
  /** Canvas ID where shopping started */
  canvasId?: string;
  /** Cart items */
  items: CartItem[];
  /** Last updated timestamp */
  updatedAt: number;
}

interface CartState {
  /** Carts keyed by creator ID (supports multi-storefront shopping) */
  carts: Record<string, Cart>;
  /** Currently active creator's cart */
  activeCreatorId: string | null;
  /** Customer ID if logged in */
  customerId: string | null;
  /** Customer email if logged in */
  customerEmail: string | null;
  /** Whether cart is syncing with backend */
  isSyncing: boolean;
  /** Last sync timestamp */
  lastSyncAt: number | null;
}

interface CartActions {
  /** Set active creator (switches which cart is displayed) */
  setActiveCreator: (creatorId: string, canvasId?: string) => void;
  /** Set customer info (after login) */
  setCustomer: (customerId: string | null, email: string | null) => void;
  /** Add item to cart */
  addItem: (creatorId: string, product: Product, quantity?: number, variant?: Record<string, string>) => void;
  /** Remove item from cart */
  removeItem: (creatorId: string, itemId: string) => void;
  /** Update item quantity */
  updateQuantity: (creatorId: string, itemId: string, quantity: number) => void;
  /** Clear cart for a creator */
  clearCart: (creatorId: string) => void;
  /** Get cart for a creator */
  getCart: (creatorId: string) => Cart | null;
  /** Get active cart */
  getActiveCart: () => Cart | null;
  /** Get total items count for a creator */
  getItemCount: (creatorId: string) => number;
  /** Get total price for a creator's cart */
  getTotal: (creatorId: string) => number;
  /** Merge local cart with server cart (after login) */
  mergeWithServerCart: (creatorId: string, serverItems: CartItem[]) => void;
  /** Sync cart to backend */
  syncToBackend: (creatorId: string) => Promise<void>;
  /** Clear all carts (logout) */
  clearAllCarts: () => void;
}

// ============================================
// Helper Functions
// ============================================

/**
 * Generate a unique cart item ID
 */
function generateItemId(productId: string, variant?: Record<string, string>): string {
  if (!variant || Object.keys(variant).length === 0) {
    return productId;
  }
  const variantKey = Object.entries(variant)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}:${v}`)
    .join('|');
  return `${productId}__${variantKey}`;
}

/**
 * Calculate cart total in cents
 */
function calculateTotal(items: CartItem[]): number {
  return items.reduce((sum, item) => {
    return sum + (item.product.priceCents * item.quantity);
  }, 0);
}

// ============================================
// Store Creation
// ============================================

export const useCartStore = create<CartState & CartActions>()(
  persist(
    (set, get) => ({
      // Initial state
      carts: {},
      activeCreatorId: null,
      customerId: null,
      customerEmail: null,
      isSyncing: false,
      lastSyncAt: null,

      // Actions
      setActiveCreator: (creatorId: string, canvasId?: string) => {
        set({ activeCreatorId: creatorId });

        // Initialize cart for this creator if it doesn't exist
        const { carts } = get();
        if (!carts[creatorId]) {
          set({
            carts: {
              ...carts,
              [creatorId]: {
                creatorId,
                canvasId,
                items: [],
                updatedAt: Date.now(),
              },
            },
          });
        }
      },

      setCustomer: (customerId: string | null, email: string | null) => {
        set({ customerId, customerEmail: email });
      },

      addItem: (creatorId: string, product: Product, quantity = 1, variant?: Record<string, string>) => {
        const { carts } = get();
        const cart = carts[creatorId] || {
          creatorId,
          items: [],
          updatedAt: Date.now(),
        };

        const itemId = generateItemId(product.id, variant);
        const existingIndex = cart.items.findIndex(item => item.id === itemId);

        let newItems: CartItem[];
        if (existingIndex >= 0) {
          // Update quantity of existing item
          newItems = cart.items.map((item, index) =>
            index === existingIndex
              ? { ...item, quantity: item.quantity + quantity }
              : item
          );
        } else {
          // Add new item
          newItems = [
            ...cart.items,
            {
              id: itemId,
              product,
              quantity,
              variant,
              addedAt: Date.now(),
            },
          ];
        }

        set({
          carts: {
            ...carts,
            [creatorId]: {
              ...cart,
              items: newItems,
              updatedAt: Date.now(),
            },
          },
        });

        // Trigger backend sync if customer is logged in
        const { customerId } = get();
        if (customerId) {
          get().syncToBackend(creatorId).catch(console.error);
        }
      },

      removeItem: (creatorId: string, itemId: string) => {
        const { carts } = get();
        const cart = carts[creatorId];
        if (!cart) return;

        set({
          carts: {
            ...carts,
            [creatorId]: {
              ...cart,
              items: cart.items.filter(item => item.id !== itemId),
              updatedAt: Date.now(),
            },
          },
        });

        // Trigger backend sync if customer is logged in
        const { customerId } = get();
        if (customerId) {
          get().syncToBackend(creatorId).catch(console.error);
        }
      },

      updateQuantity: (creatorId: string, itemId: string, quantity: number) => {
        if (quantity <= 0) {
          get().removeItem(creatorId, itemId);
          return;
        }

        const { carts } = get();
        const cart = carts[creatorId];
        if (!cart) return;

        set({
          carts: {
            ...carts,
            [creatorId]: {
              ...cart,
              items: cart.items.map(item =>
                item.id === itemId ? { ...item, quantity } : item
              ),
              updatedAt: Date.now(),
            },
          },
        });

        // Trigger backend sync if customer is logged in
        const { customerId } = get();
        if (customerId) {
          get().syncToBackend(creatorId).catch(console.error);
        }
      },

      clearCart: (creatorId: string) => {
        const { carts } = get();
        const cart = carts[creatorId];
        if (!cart) return;

        set({
          carts: {
            ...carts,
            [creatorId]: {
              ...cart,
              items: [],
              updatedAt: Date.now(),
            },
          },
        });

        // Trigger backend sync if customer is logged in
        const { customerId } = get();
        if (customerId) {
          get().syncToBackend(creatorId).catch(console.error);
        }
      },

      getCart: (creatorId: string) => {
        return get().carts[creatorId] || null;
      },

      getActiveCart: () => {
        const { activeCreatorId, carts } = get();
        if (!activeCreatorId) return null;
        return carts[activeCreatorId] || null;
      },

      getItemCount: (creatorId: string) => {
        const cart = get().carts[creatorId];
        if (!cart) return 0;
        return cart.items.reduce((sum, item) => sum + item.quantity, 0);
      },

      getTotal: (creatorId: string) => {
        const cart = get().carts[creatorId];
        if (!cart) return 0;
        return calculateTotal(cart.items);
      },

      mergeWithServerCart: (creatorId: string, serverItems: CartItem[]) => {
        const { carts } = get();
        const localCart = carts[creatorId];

        // If no local cart, just use server items
        if (!localCart || localCart.items.length === 0) {
          set({
            carts: {
              ...carts,
              [creatorId]: {
                creatorId,
                items: serverItems,
                updatedAt: Date.now(),
              },
            },
          });
          return;
        }

        // Merge: keep local items, add server items that don't exist locally
        const localItemIds = new Set(localCart.items.map(item => item.id));
        const mergedItems = [
          ...localCart.items,
          ...serverItems.filter(item => !localItemIds.has(item.id)),
        ];

        set({
          carts: {
            ...carts,
            [creatorId]: {
              ...localCart,
              items: mergedItems,
              updatedAt: Date.now(),
            },
          },
        });
      },

      syncToBackend: async (creatorId: string) => {
        const { carts, customerId, isSyncing } = get();
        const cart = carts[creatorId];

        // Skip if not logged in or already syncing
        if (!customerId || !cart || isSyncing) return;

        set({ isSyncing: true });

        try {
          const apiBase = (window as { __STICKERNEST_API_BASE__?: string }).__STICKERNEST_API_BASE__ || '/api';

          await fetch(`${apiBase}/commerce/customer/cart`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              creatorId,
              items: cart.items.map(item => ({
                productId: item.product.id,
                quantity: item.quantity,
                variant: item.variant,
              })),
            }),
          });

          set({ lastSyncAt: Date.now() });
        } catch (error) {
          console.error('[CartStore] Failed to sync cart:', error);
        } finally {
          set({ isSyncing: false });
        }
      },

      clearAllCarts: () => {
        set({
          carts: {},
          activeCreatorId: null,
          customerId: null,
          customerEmail: null,
          lastSyncAt: null,
        });
      },
    }),
    {
      name: 'stickernest-cart-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        carts: state.carts,
        activeCreatorId: state.activeCreatorId,
        // Don't persist customer info - it should come from session
      }),
    }
  )
);

// ============================================
// Selector Hooks
// ============================================

/** Get active cart */
export const useActiveCart = () => useCartStore(state => {
  const { activeCreatorId, carts } = state;
  if (!activeCreatorId) return null;
  return carts[activeCreatorId] || null;
});

/** Get active cart item count */
export const useActiveCartItemCount = () => useCartStore(state => {
  const { activeCreatorId, carts } = state;
  if (!activeCreatorId) return 0;
  const cart = carts[activeCreatorId];
  if (!cart) return 0;
  return cart.items.reduce((sum, item) => sum + item.quantity, 0);
});

/** Get active cart total in cents */
export const useActiveCartTotal = () => useCartStore(state => {
  const { activeCreatorId, carts } = state;
  if (!activeCreatorId) return 0;
  const cart = carts[activeCreatorId];
  if (!cart) return 0;
  return calculateTotal(cart.items);
});

/** Get cart actions */
export const useCartActions = () => {
  const addItem = useCartStore(state => state.addItem);
  const removeItem = useCartStore(state => state.removeItem);
  const updateQuantity = useCartStore(state => state.updateQuantity);
  const clearCart = useCartStore(state => state.clearCart);
  const setActiveCreator = useCartStore(state => state.setActiveCreator);
  const setCustomer = useCartStore(state => state.setCustomer);

  return {
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    setActiveCreator,
    setCustomer,
  };
};

/** Check if cart is syncing */
export const useCartSyncing = () => useCartStore(state => state.isSyncing);

/** Get customer info */
export const useCartCustomer = () => useCartStore(state => ({
  customerId: state.customerId,
  email: state.customerEmail,
}));

export default useCartStore;
