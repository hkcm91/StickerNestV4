/**
 * StickerNest v4 - Pipeline Product Store (Zustand)
 *
 * Manages state for embeddable, sellable pipeline products:
 * - Pipeline browsing and discovery
 * - Session state persistence
 * - Purchase flow
 * - Embed configuration
 *
 * ARCHITECTURE NOTES:
 * - Integrates with /api/pipelines endpoints
 * - Handles anonymous session persistence via localStorage
 * - Manages widget states within pipelines
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  PipelineProduct,
  PipelineSession,
  PipelineSessionState,
  PipelineEmbedConfig,
  PurchaseType,
  PurchaseStatus,
} from '../types/pipelineProduct';

// ==================
// Types
// ==================

export interface PipelineProductSummary {
  id: string;
  slug: string;
  name: string;
  tagline?: string;
  description?: string;
  thumbnailUrl?: string;
  category: string;
  tags: string[];
  isFree: boolean;
  oneTimePrice?: number;
  rating: number;
  ratingCount: number;
  viewCount: number;
  purchaseCount: number;
  isPublished: boolean;
  isFeatured: boolean;
  isVerified: boolean;
  createdAt: string;
}

export interface PipelinePurchaseRecord {
  id: string;
  product: {
    id: string;
    slug: string;
    name: string;
    tagline?: string;
    thumbnailUrl?: string;
    currentVersion: string;
  };
  status: PurchaseStatus;
  purchaseType: PurchaseType;
  priceAmount: number;
  licenseKey?: string;
  purchasedAt: string;
}

export interface PipelineFilters {
  search: string;
  category: string;
  sortBy: 'popular' | 'recent' | 'rating';
  freeOnly: boolean;
  featured: boolean;
}

export interface ActivePipelineState {
  productId: string;
  sessionId: string;
  widgetStates: Record<string, Record<string, unknown>>;
  isDirty: boolean;
  lastSavedAt: number | null;
}

// ==================
// Store State
// ==================

export interface PipelineProductState {
  /** List of discovered pipelines */
  pipelines: PipelineProductSummary[];
  /** Currently active pipeline (when embedded/using) */
  activePipeline: ActivePipelineState | null;
  /** User's purchased pipelines */
  purchases: PipelinePurchaseRecord[];
  /** Set of owned pipeline IDs for quick lookup */
  ownedPipelineIds: Set<string>;
  /** Browse filters */
  filters: PipelineFilters;
  /** Anonymous ID for session persistence */
  anonymousId: string | null;
  /** Loading states */
  isLoading: boolean;
  isLoadingPurchases: boolean;
  isSavingState: boolean;
  /** Error state */
  error: string | null;
  /** Last fetch timestamp */
  lastFetchedAt: number | null;
}

// ==================
// Store Actions
// ==================

export interface PipelineProductActions {
  // Discovery
  fetchPipelines: (options?: { category?: string; featured?: boolean }) => Promise<void>;
  searchPipelines: (query: string) => Promise<void>;
  setFilters: (filters: Partial<PipelineFilters>) => void;
  resetFilters: () => void;

  // Pipeline Loading
  loadPipeline: (slugOrId: string) => Promise<{ product: PipelineProduct; session: PipelineSession; canUse: boolean } | null>;
  loadEmbeddedPipeline: (slug: string, config?: Partial<PipelineEmbedConfig>) => Promise<{ product: PipelineProduct; session: PipelineSession; embedConfig: any; canUse: boolean } | null>;

  // Session Management
  startSession: (productId: string) => Promise<PipelineSession | null>;
  saveSessionState: (widgetStates: Record<string, Record<string, unknown>>, metadata?: { interactionCount?: number; totalTimeSpent?: number }) => Promise<void>;
  updateWidgetState: (widgetId: string, state: Record<string, unknown>) => void;
  markStateDirty: () => void;
  clearActivePipeline: () => void;

  // Purchases
  fetchPurchases: () => Promise<void>;
  checkOwnership: (productId: string) => Promise<boolean>;
  initiatePurchase: (productId: string, successUrl: string, cancelUrl: string) => Promise<string | null>;
  completePurchase: (productId: string) => void;

  // Anonymous ID
  getOrCreateAnonymousId: () => string;

  // Utility
  clearError: () => void;
  reset: () => void;
}

// ==================
// Initial State
// ==================

const initialFilters: PipelineFilters = {
  search: '',
  category: '',
  sortBy: 'popular',
  freeOnly: false,
  featured: false,
};

const initialState: PipelineProductState = {
  pipelines: [],
  activePipeline: null,
  purchases: [],
  ownedPipelineIds: new Set(),
  filters: initialFilters,
  anonymousId: null,
  isLoading: false,
  isLoadingPurchases: false,
  isSavingState: false,
  error: null,
  lastFetchedAt: null,
};

// ==================
// API Helpers
// ==================

const API_BASE = '/api/pipelines';

async function apiRequest<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
    credentials: 'include',
    ...options,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || error.message || 'Request failed');
  }

  return response.json();
}

// ==================
// Store Creation
// ==================

export const usePipelineProductStore = create<PipelineProductState & PipelineProductActions>()(
  persist(
    (set, get) => ({
      ...initialState,

      // ==================
      // Discovery Actions
      // ==================

      fetchPipelines: async (options) => {
        set({ isLoading: true, error: null });

        try {
          const params = new URLSearchParams();
          if (options?.category) params.set('category', options.category);
          if (options?.featured) params.set('featured', 'true');

          const data = await apiRequest<{
            success: boolean;
            products: PipelineProductSummary[];
          }>(`?${params.toString()}`);

          set({
            pipelines: data.products,
            isLoading: false,
            lastFetchedAt: Date.now(),
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to fetch pipelines';
          set({ isLoading: false, error: message });
        }
      },

      searchPipelines: async (query: string) => {
        set({ isLoading: true, error: null });

        try {
          const data = await apiRequest<{
            success: boolean;
            products: PipelineProductSummary[];
          }>(`?search=${encodeURIComponent(query)}`);

          set({
            pipelines: data.products,
            isLoading: false,
            filters: { ...get().filters, search: query },
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Search failed';
          set({ isLoading: false, error: message });
        }
      },

      setFilters: (filters) => {
        set((state) => ({
          filters: { ...state.filters, ...filters },
        }));
      },

      resetFilters: () => {
        set({ filters: initialFilters });
      },

      // ==================
      // Pipeline Loading
      // ==================

      loadPipeline: async (slugOrId: string) => {
        set({ isLoading: true, error: null });

        try {
          // Get product details
          const productData = await apiRequest<{
            success: boolean;
            product: PipelineProduct;
            isOwner: boolean;
            hasPurchased: boolean;
            canUse: boolean;
          }>(`/${slugOrId}`);

          // Start or get session
          const anonymousId = get().getOrCreateAnonymousId();
          const sessionData = await apiRequest<{
            success: boolean;
            session: PipelineSession;
            canUse: boolean;
          }>(`/${slugOrId}/session`, {
            method: 'POST',
            body: JSON.stringify({ anonymousId }),
          });

          // Set active pipeline
          set({
            activePipeline: {
              productId: productData.product.id,
              sessionId: sessionData.session.id,
              widgetStates: sessionData.session.widgetStates as Record<string, Record<string, unknown>> || {},
              isDirty: false,
              lastSavedAt: null,
            },
            isLoading: false,
          });

          return {
            product: productData.product,
            session: sessionData.session,
            canUse: sessionData.canUse,
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to load pipeline';
          set({ isLoading: false, error: message });
          return null;
        }
      },

      loadEmbeddedPipeline: async (slug: string, config) => {
        set({ isLoading: true, error: null });

        try {
          const params = new URLSearchParams();
          const anonymousId = get().getOrCreateAnonymousId();
          params.set('anonId', anonymousId);
          if (config?.token) params.set('token', config.token);
          if (config?.theme) params.set('theme', config.theme);
          if (config?.sessionId) params.set('session', config.sessionId);

          const data = await apiRequest<{
            success: boolean;
            product: PipelineProduct;
            session: PipelineSession | null;
            embedConfig: any;
            canUse: boolean;
            requiresPurchase: boolean;
          }>(`/embed/${slug}?${params.toString()}`);

          if (data.session) {
            set({
              activePipeline: {
                productId: data.product.id,
                sessionId: data.session.id,
                widgetStates: data.session.widgetStates as Record<string, Record<string, unknown>> || {},
                isDirty: false,
                lastSavedAt: null,
              },
              isLoading: false,
            });
          } else {
            set({ isLoading: false });
          }

          return {
            product: data.product,
            session: data.session!,
            embedConfig: data.embedConfig,
            canUse: data.canUse,
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Failed to load embedded pipeline';
          set({ isLoading: false, error: message });
          return null;
        }
      },

      // ==================
      // Session Management
      // ==================

      startSession: async (productId: string) => {
        try {
          const anonymousId = get().getOrCreateAnonymousId();

          const data = await apiRequest<{
            success: boolean;
            session: PipelineSession;
          }>(`/${productId}/session`, {
            method: 'POST',
            body: JSON.stringify({ anonymousId }),
          });

          set({
            activePipeline: {
              productId,
              sessionId: data.session.id,
              widgetStates: data.session.widgetStates as Record<string, Record<string, unknown>> || {},
              isDirty: false,
              lastSavedAt: null,
            },
          });

          return data.session;
        } catch (error) {
          console.error('[Pipeline] Failed to start session:', error);
          return null;
        }
      },

      saveSessionState: async (widgetStates, metadata) => {
        const { activePipeline } = get();
        if (!activePipeline) return;

        set({ isSavingState: true });

        try {
          await apiRequest(`/session/${activePipeline.sessionId}`, {
            method: 'PATCH',
            body: JSON.stringify({ widgetStates, metadata }),
          });

          set((state) => ({
            activePipeline: state.activePipeline
              ? {
                  ...state.activePipeline,
                  widgetStates,
                  isDirty: false,
                  lastSavedAt: Date.now(),
                }
              : null,
            isSavingState: false,
          }));
        } catch (error) {
          console.error('[Pipeline] Failed to save session state:', error);
          set({ isSavingState: false });
        }
      },

      updateWidgetState: (widgetId: string, state: Record<string, unknown>) => {
        set((currentState) => {
          if (!currentState.activePipeline) return currentState;

          return {
            activePipeline: {
              ...currentState.activePipeline,
              widgetStates: {
                ...currentState.activePipeline.widgetStates,
                [widgetId]: state,
              },
              isDirty: true,
            },
          };
        });
      },

      markStateDirty: () => {
        set((state) => {
          if (!state.activePipeline) return state;
          return {
            activePipeline: {
              ...state.activePipeline,
              isDirty: true,
            },
          };
        });
      },

      clearActivePipeline: () => {
        set({ activePipeline: null });
      },

      // ==================
      // Purchases
      // ==================

      fetchPurchases: async () => {
        set({ isLoadingPurchases: true });

        try {
          const data = await apiRequest<{
            success: boolean;
            purchases: PipelinePurchaseRecord[];
          }>('/purchases');

          const ownedIds = new Set(data.purchases.map((p) => p.product.id));

          set({
            purchases: data.purchases,
            ownedPipelineIds: ownedIds,
            isLoadingPurchases: false,
          });
        } catch (error) {
          console.error('[Pipeline] Failed to fetch purchases:', error);
          set({ isLoadingPurchases: false });
        }
      },

      checkOwnership: async (productId: string) => {
        const { ownedPipelineIds } = get();

        if (ownedPipelineIds.has(productId)) {
          return true;
        }

        // Fetch purchases to update cache
        await get().fetchPurchases();
        return get().ownedPipelineIds.has(productId);
      },

      initiatePurchase: async (productId: string, successUrl: string, cancelUrl: string) => {
        try {
          const data = await apiRequest<{
            success: boolean;
            checkoutUrl: string;
            checkoutSessionId: string;
          }>(`/${productId}/checkout`, {
            method: 'POST',
            body: JSON.stringify({ successUrl, cancelUrl }),
          });

          return data.checkoutUrl;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Purchase failed';
          set({ error: message });
          return null;
        }
      },

      completePurchase: (productId: string) => {
        set((state) => ({
          ownedPipelineIds: new Set([...state.ownedPipelineIds, productId]),
        }));
        // Refresh purchases list
        get().fetchPurchases();
      },

      // ==================
      // Anonymous ID
      // ==================

      getOrCreateAnonymousId: () => {
        let { anonymousId } = get();

        if (!anonymousId) {
          // Try to get from localStorage first
          const stored = localStorage.getItem('stickernest_anon_id');
          if (stored) {
            anonymousId = stored;
          } else {
            // Generate new one
            anonymousId = `anon_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
            localStorage.setItem('stickernest_anon_id', anonymousId);
          }
          set({ anonymousId });
        }

        return anonymousId;
      },

      // ==================
      // Utility
      // ==================

      clearError: () => {
        set({ error: null });
      },

      reset: () => {
        set(initialState);
      },
    }),
    {
      name: 'pipeline-product-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        filters: state.filters,
        anonymousId: state.anonymousId,
        // Persist active pipeline state for recovery
        activePipeline: state.activePipeline,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.ownedPipelineIds = new Set();
          // Clear loading states on rehydrate
          state.isLoading = false;
          state.isLoadingPurchases = false;
          state.isSavingState = false;
        }
      },
    }
  )
);

// ==================
// Selector Hooks
// ==================

export const usePipelines = () =>
  usePipelineProductStore((state) => state.pipelines);

export const useActivePipeline = () =>
  usePipelineProductStore((state) => state.activePipeline);

export const usePipelinePurchases = () =>
  usePipelineProductStore((state) => state.purchases);

export const usePipelineFilters = () =>
  usePipelineProductStore((state) => state.filters);

export const useIsPipelineOwned = (productId: string) =>
  usePipelineProductStore((state) => state.ownedPipelineIds.has(productId));

export const usePipelineLoading = () =>
  usePipelineProductStore((state) => ({
    isLoading: state.isLoading,
    isLoadingPurchases: state.isLoadingPurchases,
    isSavingState: state.isSavingState,
  }));

export const usePipelineError = () =>
  usePipelineProductStore((state) => state.error);

// ==================
// Auto-save Hook
// ==================

/**
 * Hook to auto-save pipeline state at intervals
 * Use this in the embedded pipeline component
 */
export function useAutoSavePipelineState(intervalMs: number = 30000) {
  const activePipeline = usePipelineProductStore((state) => state.activePipeline);
  const saveSessionState = usePipelineProductStore((state) => state.saveSessionState);

  // Auto-save effect would be implemented in the component using this hook
  // Returns the save function and dirty state for manual control
  return {
    isDirty: activePipeline?.isDirty ?? false,
    lastSavedAt: activePipeline?.lastSavedAt ?? null,
    save: () => {
      if (activePipeline?.isDirty) {
        saveSessionState(activePipeline.widgetStates);
      }
    },
  };
}
