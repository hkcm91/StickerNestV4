/**
 * StickerNest v2 - Cart Bridge
 * Exposes cart functionality to iframe widgets via window messaging
 */

import { useCartStore, type CartItem } from '../state/useCartStore';
import type { Product } from '../types/commerce';

// ============================================
// Types for Widget Communication
// ============================================

export interface CartBridgeMessage {
  type: 'cart:add' | 'cart:remove' | 'cart:update' | 'cart:clear' | 'cart:get' | 'cart:subscribe';
  payload: unknown;
  requestId?: string;
}

export interface CartBridgeResponse {
  type: 'cart:response' | 'cart:update';
  requestId?: string;
  success: boolean;
  data?: unknown;
  error?: string;
}

// ============================================
// Cart Bridge API
// ============================================

/**
 * Initialize the cart bridge for widget communication
 * Should be called once when the app initializes
 */
export function initCartBridge(): () => void {
  const handleMessage = (event: MessageEvent) => {
    // Only handle cart messages
    if (!event.data?.type?.startsWith('cart:')) return;

    const message = event.data as CartBridgeMessage;
    const source = event.source as Window | null;

    if (!source) return;

    handleCartMessage(message, source);
  };

  window.addEventListener('message', handleMessage);

  // Expose cart API on window for direct widget access
  (window as Window & { __STICKERNEST_CART__?: typeof cartAPI }).__STICKERNEST_CART__ = cartAPI;

  // Return cleanup function
  return () => {
    window.removeEventListener('message', handleMessage);
    delete (window as Window & { __STICKERNEST_CART__?: typeof cartAPI }).__STICKERNEST_CART__;
  };
}

/**
 * Handle incoming cart messages from widgets
 */
function handleCartMessage(message: CartBridgeMessage, source: Window): void {
  const store = useCartStore.getState();
  let response: CartBridgeResponse;

  try {
    switch (message.type) {
      case 'cart:add': {
        const { creatorId, product, quantity, variant } = message.payload as {
          creatorId: string;
          product: Product;
          quantity?: number;
          variant?: Record<string, string>;
        };
        store.addItem(creatorId, product, quantity, variant);
        response = {
          type: 'cart:response',
          requestId: message.requestId,
          success: true,
          data: { itemCount: store.getItemCount(creatorId) },
        };
        break;
      }

      case 'cart:remove': {
        const { creatorId, itemId } = message.payload as {
          creatorId: string;
          itemId: string;
        };
        store.removeItem(creatorId, itemId);
        response = {
          type: 'cart:response',
          requestId: message.requestId,
          success: true,
        };
        break;
      }

      case 'cart:update': {
        const { creatorId, itemId, quantity } = message.payload as {
          creatorId: string;
          itemId: string;
          quantity: number;
        };
        store.updateQuantity(creatorId, itemId, quantity);
        response = {
          type: 'cart:response',
          requestId: message.requestId,
          success: true,
        };
        break;
      }

      case 'cart:clear': {
        const { creatorId } = message.payload as { creatorId: string };
        store.clearCart(creatorId);
        response = {
          type: 'cart:response',
          requestId: message.requestId,
          success: true,
        };
        break;
      }

      case 'cart:get': {
        const { creatorId } = message.payload as { creatorId: string };
        const cart = store.getCart(creatorId);
        response = {
          type: 'cart:response',
          requestId: message.requestId,
          success: true,
          data: {
            items: cart?.items || [],
            itemCount: store.getItemCount(creatorId),
            total: store.getTotal(creatorId),
          },
        };
        break;
      }

      case 'cart:subscribe': {
        // Subscribe to cart updates - we'll send updates when cart changes
        const { creatorId } = message.payload as { creatorId: string };
        subscribeWidgetToCart(creatorId, source);
        response = {
          type: 'cart:response',
          requestId: message.requestId,
          success: true,
        };
        break;
      }

      default:
        response = {
          type: 'cart:response',
          requestId: message.requestId,
          success: false,
          error: 'Unknown cart message type',
        };
    }
  } catch (error) {
    response = {
      type: 'cart:response',
      requestId: message.requestId,
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  // Send response back to widget
  source.postMessage(response, '*');
}

// Track subscribed widgets
const subscribedWidgets = new Map<string, Set<Window>>();

/**
 * Subscribe a widget window to cart updates for a creator
 */
function subscribeWidgetToCart(creatorId: string, widgetWindow: Window): void {
  if (!subscribedWidgets.has(creatorId)) {
    subscribedWidgets.set(creatorId, new Set());
  }
  subscribedWidgets.get(creatorId)!.add(widgetWindow);
}

/**
 * Notify subscribed widgets of cart changes
 */
export function notifyCartUpdate(creatorId: string): void {
  const widgets = subscribedWidgets.get(creatorId);
  if (!widgets) return;

  const store = useCartStore.getState();
  const cart = store.getCart(creatorId);

  const update: CartBridgeResponse = {
    type: 'cart:update',
    success: true,
    data: {
      creatorId,
      items: cart?.items || [],
      itemCount: store.getItemCount(creatorId),
      total: store.getTotal(creatorId),
    },
  };

  // Clean up closed windows and notify active ones
  const closedWindows: Window[] = [];
  widgets.forEach(widget => {
    try {
      if (widget.closed) {
        closedWindows.push(widget);
      } else {
        widget.postMessage(update, '*');
      }
    } catch {
      closedWindows.push(widget);
    }
  });

  // Remove closed windows
  closedWindows.forEach(w => widgets.delete(w));
}

// ============================================
// Direct Cart API (for non-iframe widgets)
// ============================================

export const cartAPI = {
  /**
   * Add item to cart
   */
  addItem: (
    creatorId: string,
    product: Product,
    quantity = 1,
    variant?: Record<string, string>
  ): void => {
    useCartStore.getState().addItem(creatorId, product, quantity, variant);
    notifyCartUpdate(creatorId);
  },

  /**
   * Remove item from cart
   */
  removeItem: (creatorId: string, itemId: string): void => {
    useCartStore.getState().removeItem(creatorId, itemId);
    notifyCartUpdate(creatorId);
  },

  /**
   * Update item quantity
   */
  updateQuantity: (creatorId: string, itemId: string, quantity: number): void => {
    useCartStore.getState().updateQuantity(creatorId, itemId, quantity);
    notifyCartUpdate(creatorId);
  },

  /**
   * Clear cart
   */
  clearCart: (creatorId: string): void => {
    useCartStore.getState().clearCart(creatorId);
    notifyCartUpdate(creatorId);
  },

  /**
   * Get cart contents
   */
  getCart: (creatorId: string): {
    items: CartItem[];
    itemCount: number;
    total: number;
  } => {
    const store = useCartStore.getState();
    const cart = store.getCart(creatorId);
    return {
      items: cart?.items || [],
      itemCount: store.getItemCount(creatorId),
      total: store.getTotal(creatorId),
    };
  },

  /**
   * Subscribe to cart updates
   */
  subscribe: (creatorId: string, callback: (cart: {
    items: CartItem[];
    itemCount: number;
    total: number;
  }) => void): (() => void) => {
    // Subscribe to store changes
    const unsubscribe = useCartStore.subscribe((state) => {
      const cart = state.carts[creatorId];
      if (cart) {
        callback({
          items: cart.items,
          itemCount: cart.items.reduce((sum, item) => sum + item.quantity, 0),
          total: cart.items.reduce((sum, item) => sum + item.product.priceCents * item.quantity, 0),
        });
      }
    });

    return unsubscribe;
  },
};

export default initCartBridge;
