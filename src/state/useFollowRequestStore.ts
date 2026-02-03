/**
 * StickerNest v2 - Follow Request Store (Zustand)
 * Manages follow requests with optimistic updates and API integration
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import {
  FollowRequestService,
  FollowRequest,
} from '../services/social/FollowRequestService';

// ============================================
// Types
// ============================================

interface FollowRequestState {
  // Request lists
  incomingRequests: FollowRequest[];
  outgoingRequests: FollowRequest[];

  // Loading states
  isLoading: boolean;
  isLoadingIncoming: boolean;
  isLoadingOutgoing: boolean;

  // Processing states (for individual actions)
  processingIds: Set<string>;

  // Error state
  error: string | null;

  // Counts
  incomingCount: number;
  outgoingCount: number;
}

interface FollowRequestActions {
  // Load requests
  loadRequests: () => Promise<void>;
  loadIncomingRequests: () => Promise<void>;
  loadOutgoingRequests: () => Promise<void>;

  // Actions on requests
  accept: (requestId: string) => Promise<boolean>;
  decline: (requestId: string) => Promise<boolean>;
  cancel: (requestId: string) => Promise<boolean>;

  // Send a new follow request
  sendRequest: (targetUserId: string, message?: string) => Promise<boolean>;

  // Get incoming count
  refreshIncomingCount: () => Promise<void>;

  // Clear error
  clearError: () => void;

  // Reset state
  reset: () => void;
}

// ============================================
// Initial State
// ============================================

const initialState: FollowRequestState = {
  incomingRequests: [],
  outgoingRequests: [],
  isLoading: false,
  isLoadingIncoming: false,
  isLoadingOutgoing: false,
  processingIds: new Set(),
  error: null,
  incomingCount: 0,
  outgoingCount: 0,
};

// ============================================
// Store
// ============================================

export const useFollowRequestStore = create<FollowRequestState & FollowRequestActions>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // ==================
      // Load Both Request Lists
      // ==================

      loadRequests: async () => {
        set({ isLoading: true, error: null }, false, 'loadRequests:start');

        try {
          const [incomingResult, outgoingResult] = await Promise.all([
            FollowRequestService.getIncomingRequests(),
            FollowRequestService.getOutgoingRequests(),
          ]);

          set(
            {
              incomingRequests: incomingResult.items,
              outgoingRequests: outgoingResult.items,
              incomingCount: incomingResult.total,
              outgoingCount: outgoingResult.total,
              isLoading: false,
            },
            false,
            'loadRequests:success'
          );
        } catch (error) {
          console.error('Failed to load follow requests:', error);
          set(
            {
              error: error instanceof Error ? error.message : 'Failed to load requests',
              isLoading: false,
            },
            false,
            'loadRequests:error'
          );
        }
      },

      // ==================
      // Load Incoming Requests
      // ==================

      loadIncomingRequests: async () => {
        set({ isLoadingIncoming: true, error: null }, false, 'loadIncoming:start');

        try {
          const result = await FollowRequestService.getIncomingRequests();

          set(
            {
              incomingRequests: result.items,
              incomingCount: result.total,
              isLoadingIncoming: false,
            },
            false,
            'loadIncoming:success'
          );
        } catch (error) {
          console.error('Failed to load incoming requests:', error);
          set(
            {
              error: error instanceof Error ? error.message : 'Failed to load incoming requests',
              isLoadingIncoming: false,
            },
            false,
            'loadIncoming:error'
          );
        }
      },

      // ==================
      // Load Outgoing Requests
      // ==================

      loadOutgoingRequests: async () => {
        set({ isLoadingOutgoing: true, error: null }, false, 'loadOutgoing:start');

        try {
          const result = await FollowRequestService.getOutgoingRequests();

          set(
            {
              outgoingRequests: result.items,
              outgoingCount: result.total,
              isLoadingOutgoing: false,
            },
            false,
            'loadOutgoing:success'
          );
        } catch (error) {
          console.error('Failed to load outgoing requests:', error);
          set(
            {
              error: error instanceof Error ? error.message : 'Failed to load outgoing requests',
              isLoadingOutgoing: false,
            },
            false,
            'loadOutgoing:error'
          );
        }
      },

      // ==================
      // Accept Request
      // ==================

      accept: async (requestId: string) => {
        const { incomingRequests, processingIds } = get();

        // Prevent double-processing
        if (processingIds.has(requestId)) return false;

        // Add to processing set
        const newProcessingIds = new Set(processingIds);
        newProcessingIds.add(requestId);
        set({ processingIds: newProcessingIds }, false, 'accept:start');

        // Store original state for rollback
        const originalRequests = [...incomingRequests];

        // Optimistic update: remove from list
        set(
          {
            incomingRequests: incomingRequests.filter((r) => r.id !== requestId),
            incomingCount: Math.max(0, get().incomingCount - 1),
          },
          false,
          'accept:optimistic'
        );

        try {
          const result = await FollowRequestService.acceptRequest(requestId);

          // Remove from processing
          const updatedProcessingIds = new Set(get().processingIds);
          updatedProcessingIds.delete(requestId);

          if (!result.success) {
            // Revert optimistic update
            set(
              {
                incomingRequests: originalRequests,
                incomingCount: originalRequests.length,
                processingIds: updatedProcessingIds,
                error: result.error || 'Failed to accept request',
              },
              false,
              'accept:revert'
            );
            return false;
          }

          set({ processingIds: updatedProcessingIds }, false, 'accept:success');
          return true;
        } catch (error) {
          console.error('Failed to accept request:', error);

          // Revert optimistic update
          const updatedProcessingIds = new Set(get().processingIds);
          updatedProcessingIds.delete(requestId);

          set(
            {
              incomingRequests: originalRequests,
              incomingCount: originalRequests.length,
              processingIds: updatedProcessingIds,
              error: error instanceof Error ? error.message : 'Failed to accept request',
            },
            false,
            'accept:error'
          );
          return false;
        }
      },

      // ==================
      // Decline Request
      // ==================

      decline: async (requestId: string) => {
        const { incomingRequests, processingIds } = get();

        // Prevent double-processing
        if (processingIds.has(requestId)) return false;

        // Add to processing set
        const newProcessingIds = new Set(processingIds);
        newProcessingIds.add(requestId);
        set({ processingIds: newProcessingIds }, false, 'decline:start');

        // Store original state for rollback
        const originalRequests = [...incomingRequests];

        // Optimistic update: remove from list
        set(
          {
            incomingRequests: incomingRequests.filter((r) => r.id !== requestId),
            incomingCount: Math.max(0, get().incomingCount - 1),
          },
          false,
          'decline:optimistic'
        );

        try {
          const result = await FollowRequestService.declineRequest(requestId);

          // Remove from processing
          const updatedProcessingIds = new Set(get().processingIds);
          updatedProcessingIds.delete(requestId);

          if (!result.success) {
            // Revert optimistic update
            set(
              {
                incomingRequests: originalRequests,
                incomingCount: originalRequests.length,
                processingIds: updatedProcessingIds,
                error: result.error || 'Failed to decline request',
              },
              false,
              'decline:revert'
            );
            return false;
          }

          set({ processingIds: updatedProcessingIds }, false, 'decline:success');
          return true;
        } catch (error) {
          console.error('Failed to decline request:', error);

          // Revert optimistic update
          const updatedProcessingIds = new Set(get().processingIds);
          updatedProcessingIds.delete(requestId);

          set(
            {
              incomingRequests: originalRequests,
              incomingCount: originalRequests.length,
              processingIds: updatedProcessingIds,
              error: error instanceof Error ? error.message : 'Failed to decline request',
            },
            false,
            'decline:error'
          );
          return false;
        }
      },

      // ==================
      // Cancel Request
      // ==================

      cancel: async (requestId: string) => {
        const { outgoingRequests, processingIds } = get();

        // Prevent double-processing
        if (processingIds.has(requestId)) return false;

        // Add to processing set
        const newProcessingIds = new Set(processingIds);
        newProcessingIds.add(requestId);
        set({ processingIds: newProcessingIds }, false, 'cancel:start');

        // Store original state for rollback
        const originalRequests = [...outgoingRequests];

        // Optimistic update: remove from list
        set(
          {
            outgoingRequests: outgoingRequests.filter((r) => r.id !== requestId),
            outgoingCount: Math.max(0, get().outgoingCount - 1),
          },
          false,
          'cancel:optimistic'
        );

        try {
          const result = await FollowRequestService.cancelRequest(requestId);

          // Remove from processing
          const updatedProcessingIds = new Set(get().processingIds);
          updatedProcessingIds.delete(requestId);

          if (!result.success) {
            // Revert optimistic update
            set(
              {
                outgoingRequests: originalRequests,
                outgoingCount: originalRequests.length,
                processingIds: updatedProcessingIds,
                error: result.error || 'Failed to cancel request',
              },
              false,
              'cancel:revert'
            );
            return false;
          }

          set({ processingIds: updatedProcessingIds }, false, 'cancel:success');
          return true;
        } catch (error) {
          console.error('Failed to cancel request:', error);

          // Revert optimistic update
          const updatedProcessingIds = new Set(get().processingIds);
          updatedProcessingIds.delete(requestId);

          set(
            {
              outgoingRequests: originalRequests,
              outgoingCount: originalRequests.length,
              processingIds: updatedProcessingIds,
              error: error instanceof Error ? error.message : 'Failed to cancel request',
            },
            false,
            'cancel:error'
          );
          return false;
        }
      },

      // ==================
      // Send Request
      // ==================

      sendRequest: async (targetUserId: string, message?: string) => {
        try {
          const result = await FollowRequestService.sendRequest(targetUserId, message);

          if (!result.success) {
            set({ error: result.error || 'Failed to send request' }, false, 'sendRequest:error');
            return false;
          }

          // Refresh outgoing requests to show the new one
          await get().loadOutgoingRequests();
          return true;
        } catch (error) {
          console.error('Failed to send follow request:', error);
          set(
            {
              error: error instanceof Error ? error.message : 'Failed to send request',
            },
            false,
            'sendRequest:error'
          );
          return false;
        }
      },

      // ==================
      // Refresh Incoming Count
      // ==================

      refreshIncomingCount: async () => {
        try {
          const count = await FollowRequestService.getIncomingCount();
          set({ incomingCount: count }, false, 'refreshCount:success');
        } catch (error) {
          console.error('Failed to refresh incoming count:', error);
        }
      },

      // ==================
      // Clear Error
      // ==================

      clearError: () => {
        set({ error: null }, false, 'clearError');
      },

      // ==================
      // Reset
      // ==================

      reset: () => {
        set(initialState, false, 'reset');
      },
    }),
    {
      name: 'FollowRequestStore',
      enabled: process.env.NODE_ENV === 'development',
    }
  )
);

// ============================================
// Selector Hooks
// ============================================

export const useIncomingRequests = () =>
  useFollowRequestStore((s) => s.incomingRequests);

export const useOutgoingRequests = () =>
  useFollowRequestStore((s) => s.outgoingRequests);

export const useIncomingCount = () =>
  useFollowRequestStore((s) => s.incomingCount);

export const useOutgoingCount = () =>
  useFollowRequestStore((s) => s.outgoingCount);

export const useIsProcessing = (requestId: string) =>
  useFollowRequestStore((s) => s.processingIds.has(requestId));

export const useFollowRequestError = () =>
  useFollowRequestStore((s) => s.error);

export const useFollowRequestLoading = () =>
  useFollowRequestStore((s) => s.isLoading);
