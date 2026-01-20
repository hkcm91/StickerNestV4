/**
 * StickerNest - Content Vault Store (Zustand)
 *
 * Manages unified content storage state including:
 * - Content items CRUD with encryption
 * - Tags and tagging operations
 * - Search and filtering
 * - Version history
 * - Sharing management
 *
 * ARCHITECTURE NOTES:
 * - Integrates with ContentVaultService for persistence
 * - Supports multiple encryption modes (none, server, e2e)
 * - Caches content items for performance
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  ContentItem,
  ContentType,
  ContentTag,
  ContentVersion,
  ContentShare,
  CreateContentInput,
  UpdateContentInput,
  CreateTagInput,
  UpdateTagInput,
  CreateShareInput,
  ContentSearchParams,
  ContentSearchResult,
  ContentItemWithRelations,
} from '../types/content-vault';
import {
  ContentVaultService,
  getContentVaultService,
} from '../services/ContentVaultService';

// ============================================
// Types
// ============================================

export interface ContentVaultState {
  /** All loaded content items */
  items: ContentItem[];

  /** User's tags */
  tags: ContentTag[];

  /** Available content types */
  contentTypes: ContentType[];

  /** Currently active/selected item */
  activeItem: ContentItemWithRelations | null;

  /** Version history for active item */
  activeItemVersions: ContentVersion[];

  /** Search results */
  searchResults: ContentSearchResult[];

  /** Current search params */
  searchParams: ContentSearchParams;

  /** Loading states */
  isLoading: boolean;
  isCreating: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
  isSearching: boolean;

  /** Error state */
  error: string | null;

  /** E2E encryption state */
  e2eKeyReady: boolean;

  /** Last fetch timestamp */
  lastFetchedAt: number | null;
}

export interface ContentVaultActions {
  /** Initialize service with user ID */
  initialize: (userId: string) => void;

  // Content Types
  fetchContentTypes: () => Promise<void>;

  // Content Items
  fetchItems: (params?: ContentSearchParams) => Promise<void>;
  getItem: (id: string) => Promise<ContentItemWithRelations | null>;
  createItem: (input: CreateContentInput) => Promise<ContentItem>;
  updateItem: (id: string, updates: UpdateContentInput) => Promise<ContentItem>;
  deleteItem: (id: string, permanent?: boolean) => Promise<void>;
  restoreItem: (id: string) => Promise<ContentItem>;

  // Active Item
  setActiveItem: (item: ContentItemWithRelations | null) => void;
  loadActiveItem: (id: string) => Promise<void>;

  // Search
  search: (params: ContentSearchParams) => Promise<void>;
  clearSearch: () => void;

  // Tags
  fetchTags: () => Promise<void>;
  createTag: (input: CreateTagInput) => Promise<ContentTag>;
  updateTag: (id: string, updates: UpdateTagInput) => Promise<ContentTag>;
  deleteTag: (id: string) => Promise<void>;
  addTagToItem: (itemId: string, tagSlug: string) => Promise<void>;
  removeTagFromItem: (itemId: string, tagId: string) => Promise<void>;

  // Versions
  loadVersions: (itemId: string) => Promise<void>;
  restoreVersion: (itemId: string, versionNumber: number) => Promise<void>;

  // Sharing
  shareItem: (input: CreateShareInput) => Promise<ContentShare>;
  removeShare: (shareId: string) => Promise<void>;
  fetchSharedWithMe: () => Promise<ContentItem[]>;

  // Utility
  setError: (error: string | null) => void;
  clearError: () => void;
  reset: () => void;
}

// ============================================
// Initial State
// ============================================

const initialState: ContentVaultState = {
  items: [],
  tags: [],
  contentTypes: [],
  activeItem: null,
  activeItemVersions: [],
  searchResults: [],
  searchParams: {},
  isLoading: false,
  isCreating: false,
  isUpdating: false,
  isDeleting: false,
  isSearching: false,
  error: null,
  e2eKeyReady: false,
  lastFetchedAt: null,
};

// ============================================
// Service Reference
// ============================================

let service: ContentVaultService | null = null;

// ============================================
// Store Implementation
// ============================================

export const useContentVaultStore = create<ContentVaultState & ContentVaultActions>()(
  persist(
    (set, get) => ({
      ...initialState,

      // ==================
      // Initialization
      // ==================

      initialize: (userId: string) => {
        service = getContentVaultService(userId);
      },

      // ==================
      // Content Types
      // ==================

      fetchContentTypes: async () => {
        if (!service) {
          set({ error: 'Service not initialized' });
          return;
        }

        try {
          const contentTypes = await service.listContentTypes();
          set({ contentTypes });
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to fetch content types',
          });
        }
      },

      // ==================
      // Content Items
      // ==================

      fetchItems: async (params?: ContentSearchParams) => {
        if (!service) {
          set({ error: 'Service not initialized' });
          return;
        }

        set({ isLoading: true, error: null });

        try {
          const items = await service.listContent(params);
          set({
            items,
            isLoading: false,
            lastFetchedAt: Date.now(),
          });
        } catch (error) {
          set({
            isLoading: false,
            error: error instanceof Error ? error.message : 'Failed to fetch items',
          });
        }
      },

      getItem: async (id: string) => {
        if (!service) {
          set({ error: 'Service not initialized' });
          return null;
        }

        // Check cache first
        const cached = get().items.find(i => i.id === id);
        if (cached) {
          // Still fetch full item with relations
          const item = await service.getContentWithRelations(id);
          return item;
        }

        try {
          return await service.getContentWithRelations(id);
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to get item',
          });
          return null;
        }
      },

      createItem: async (input: CreateContentInput) => {
        if (!service) {
          throw new Error('Service not initialized');
        }

        set({ isCreating: true, error: null });

        try {
          const item = await service.createContent(input);
          set(state => ({
            items: [item, ...state.items],
            isCreating: false,
          }));
          return item;
        } catch (error) {
          set({
            isCreating: false,
            error: error instanceof Error ? error.message : 'Failed to create item',
          });
          throw error;
        }
      },

      updateItem: async (id: string, updates: UpdateContentInput) => {
        if (!service) {
          throw new Error('Service not initialized');
        }

        set({ isUpdating: true, error: null });

        try {
          const item = await service.updateContent(id, updates);
          set(state => ({
            items: state.items.map(i => (i.id === id ? item : i)),
            activeItem: state.activeItem?.id === id
              ? { ...state.activeItem, ...item }
              : state.activeItem,
            isUpdating: false,
          }));
          return item;
        } catch (error) {
          set({
            isUpdating: false,
            error: error instanceof Error ? error.message : 'Failed to update item',
          });
          throw error;
        }
      },

      deleteItem: async (id: string, permanent = false) => {
        if (!service) {
          throw new Error('Service not initialized');
        }

        set({ isDeleting: true, error: null });

        try {
          await service.deleteContent(id, permanent);
          set(state => ({
            items: state.items.filter(i => i.id !== id),
            activeItem: state.activeItem?.id === id ? null : state.activeItem,
            isDeleting: false,
          }));
        } catch (error) {
          set({
            isDeleting: false,
            error: error instanceof Error ? error.message : 'Failed to delete item',
          });
          throw error;
        }
      },

      restoreItem: async (id: string) => {
        if (!service) {
          throw new Error('Service not initialized');
        }

        try {
          const item = await service.restoreContent(id);
          set(state => ({
            items: [...state.items, item],
          }));
          return item;
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to restore item',
          });
          throw error;
        }
      },

      // ==================
      // Active Item
      // ==================

      setActiveItem: (item: ContentItemWithRelations | null) => {
        set({ activeItem: item, activeItemVersions: [] });
      },

      loadActiveItem: async (id: string) => {
        if (!service) {
          set({ error: 'Service not initialized' });
          return;
        }

        set({ isLoading: true, error: null });

        try {
          const item = await service.getContentWithRelations(id);
          set({
            activeItem: item,
            isLoading: false,
          });

          // Also load versions
          if (item) {
            const versions = await service.listVersions(id);
            set({ activeItemVersions: versions });
          }
        } catch (error) {
          set({
            isLoading: false,
            error: error instanceof Error ? error.message : 'Failed to load item',
          });
        }
      },

      // ==================
      // Search
      // ==================

      search: async (params: ContentSearchParams) => {
        if (!service) {
          set({ error: 'Service not initialized' });
          return;
        }

        set({ isSearching: true, error: null, searchParams: params });

        try {
          const results = await service.searchContent(params);
          set({
            searchResults: results,
            isSearching: false,
          });
        } catch (error) {
          set({
            isSearching: false,
            error: error instanceof Error ? error.message : 'Search failed',
          });
        }
      },

      clearSearch: () => {
        set({ searchResults: [], searchParams: {} });
      },

      // ==================
      // Tags
      // ==================

      fetchTags: async () => {
        // Tags are fetched via TagService (separate implementation)
        // For now, return empty - will be implemented with ContentTagService
      },

      createTag: async (_input: CreateTagInput) => {
        throw new Error('Use ContentTagService directly');
      },

      updateTag: async (_id: string, _updates: UpdateTagInput) => {
        throw new Error('Use ContentTagService directly');
      },

      deleteTag: async (_id: string) => {
        throw new Error('Use ContentTagService directly');
      },

      addTagToItem: async (itemId: string, tagSlug: string) => {
        if (!service) return;
        await service.addTagsToContent(itemId, [tagSlug]);
        // Reload active item if it's the one being tagged
        if (get().activeItem?.id === itemId) {
          await get().loadActiveItem(itemId);
        }
      },

      removeTagFromItem: async (itemId: string, tagId: string) => {
        if (!service) return;
        await service.removeTagFromContent(itemId, tagId);
        if (get().activeItem?.id === itemId) {
          await get().loadActiveItem(itemId);
        }
      },

      // ==================
      // Versions
      // ==================

      loadVersions: async (itemId: string) => {
        if (!service) return;

        try {
          const versions = await service.listVersions(itemId);
          set({ activeItemVersions: versions });
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to load versions',
          });
        }
      },

      restoreVersion: async (itemId: string, versionNumber: number) => {
        if (!service) return;

        set({ isUpdating: true, error: null });

        try {
          const item = await service.restoreVersion(itemId, versionNumber);
          set(state => ({
            items: state.items.map(i => (i.id === itemId ? item : i)),
            isUpdating: false,
          }));

          // Reload active item and versions
          await get().loadActiveItem(itemId);
        } catch (error) {
          set({
            isUpdating: false,
            error: error instanceof Error ? error.message : 'Failed to restore version',
          });
        }
      },

      // ==================
      // Sharing
      // ==================

      shareItem: async (input: CreateShareInput) => {
        if (!service) {
          throw new Error('Service not initialized');
        }

        try {
          const share = await service.shareContent(input);

          // Reload active item to get updated share list
          if (get().activeItem?.id === input.contentId) {
            await get().loadActiveItem(input.contentId);
          }

          return share;
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to share item',
          });
          throw error;
        }
      },

      removeShare: async (shareId: string) => {
        if (!service) return;

        try {
          await service.removeShare(shareId);
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to remove share',
          });
        }
      },

      fetchSharedWithMe: async () => {
        if (!service) return [];

        try {
          return await service.listSharedWithMe();
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to fetch shared items',
          });
          return [];
        }
      },

      // ==================
      // Utility
      // ==================

      setError: (error: string | null) => {
        set({ error });
      },

      clearError: () => {
        set({ error: null });
      },

      reset: () => {
        set(initialState);
        service = null;
      },
    }),
    {
      name: 'content-vault-store',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        // Only persist search params, not actual data
        searchParams: state.searchParams,
      }),
    }
  )
);

// ============================================
// Selectors
// ============================================

export const selectItems = (state: ContentVaultState) => state.items;

export const selectItemsByType = (contentType: string) => (state: ContentVaultState) =>
  state.items.filter(i => i.contentTypeSlug === contentType);

export const selectItemById = (id: string) => (state: ContentVaultState) =>
  state.items.find(i => i.id === id);

export const selectActiveItem = (state: ContentVaultState) => state.activeItem;

export const selectTags = (state: ContentVaultState) => state.tags;

export const selectContentTypes = (state: ContentVaultState) => state.contentTypes;

export const selectSearchResults = (state: ContentVaultState) => state.searchResults;

export const selectIsLoading = (state: ContentVaultState) =>
  state.isLoading || state.isCreating || state.isUpdating || state.isDeleting || state.isSearching;

export const selectError = (state: ContentVaultState) => state.error;

// Group items by content type
export const selectItemsGroupedByType = (state: ContentVaultState) => {
  const grouped: Record<string, ContentItem[]> = {};
  for (const item of state.items) {
    if (!grouped[item.contentTypeSlug]) {
      grouped[item.contentTypeSlug] = [];
    }
    grouped[item.contentTypeSlug].push(item);
  }
  return grouped;
};

// Get root items (no parent)
export const selectRootItems = (state: ContentVaultState) =>
  state.items.filter(i => !i.parentId);

// Get children of a specific item
export const selectChildItems = (parentId: string) => (state: ContentVaultState) =>
  state.items.filter(i => i.parentId === parentId);
