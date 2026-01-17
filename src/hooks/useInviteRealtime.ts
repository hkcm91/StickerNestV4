/**
 * StickerNest v2 - useInviteRealtime Hook
 * Real-time subscription to canvas invitation events via Supabase Realtime
 */

import { useEffect, useCallback, useState } from 'react';
import { supabaseClient, isLocalDevMode } from '../services/supabaseClient';
import { useEventBus } from './useEventBus';
import type { CanvasInvitation, InvitationStatus } from '../services/permissions/types';

// ============================================
// Types
// ============================================

export interface InviteEvent {
  type: 'new' | 'accepted' | 'declined' | 'revoked' | 'expired';
  invitation: Partial<CanvasInvitation>;
  timestamp: string;
}

export interface UseInviteRealtimeOptions {
  /** User ID to watch for invitation events */
  userId?: string;
  /** User email to watch for email-based invitations */
  userEmail?: string;
  /** Canvas ID to watch for invitation events (for canvas owners) */
  canvasId?: string;
  /** Callback when a new invitation is received */
  onNewInvitation?: (event: InviteEvent) => void;
  /** Callback when an invitation is accepted */
  onInvitationAccepted?: (event: InviteEvent) => void;
  /** Callback when an invitation is declined */
  onInvitationDeclined?: (event: InviteEvent) => void;
  /** Callback when an invitation is revoked */
  onInvitationRevoked?: (event: InviteEvent) => void;
}

// ============================================
// Table Existence Cache (prevents 404 flooding)
// ============================================

// Track table/permission status to prevent repeated errors
let tableExistsCache: boolean | null = null;
let permissionDeniedCache: boolean = false;
let lastTableCheck = 0;
const TABLE_CHECK_INTERVAL = 60000; // Only recheck every 60 seconds

// ============================================
// Hook
// ============================================

/**
 * Subscribe to real-time canvas invitation events.
 *
 * @example
 * ```tsx
 * // Watch for new invitations as a user
 * useInviteRealtime({
 *   userId: currentUser.id,
 *   userEmail: currentUser.email,
 *   onNewInvitation: (event) => {
 *     toast.info('You have a new canvas invitation!');
 *   },
 * });
 *
 * // Watch for invitation responses as a canvas owner
 * useInviteRealtime({
 *   canvasId: myCanvas.id,
 *   onInvitationAccepted: (event) => {
 *     toast.success('Someone accepted your invitation!');
 *   },
 * });
 * ```
 */
export function useInviteRealtime(options: UseInviteRealtimeOptions): void {
  const {
    userId,
    userEmail,
    canvasId,
    onNewInvitation,
    onInvitationAccepted,
    onInvitationDeclined,
    onInvitationRevoked,
  } = options;

  const eventBus = useEventBus();

  // Handle invitation table changes
  const handleInvitationChange = useCallback(
    (payload: { eventType: string; new?: Record<string, unknown>; old?: Record<string, unknown> }) => {
      const { eventType, new: newRecord, old: oldRecord } = payload;

      // Helper to create event
      const createEvent = (
        type: InviteEvent['type'],
        record: Record<string, unknown>
      ): InviteEvent => ({
        type,
        invitation: {
          id: record.id as string,
          canvasId: record.canvas_id as string,
          email: record.email as string | null,
          targetUserId: record.target_user_id as string | null,
          role: record.role as CanvasInvitation['role'],
          token: record.token as string,
          status: record.status as InvitationStatus,
          invitedBy: record.invited_by as string,
          message: record.message as string | null,
          createdAt: record.created_at as string,
        },
        timestamp: new Date().toISOString(),
      });

      // New invitation created
      if (eventType === 'INSERT' && newRecord) {
        const isForMe =
          (userId && newRecord.target_user_id === userId) ||
          (userEmail && newRecord.email === userEmail);

        if (isForMe) {
          const event = createEvent('new', newRecord);
          onNewInvitation?.(event);

          // Emit to EventBus
          eventBus.emit({
            type: 'social:invitation-new',
            scope: 'social',
            sourceWidgetId: 'realtime',
            payload: event,
            timestamp: Date.now(),
          });
        }
      }

      // Invitation updated (status change)
      if (eventType === 'UPDATE' && newRecord && oldRecord) {
        const oldStatus = oldRecord.status as InvitationStatus;
        const newStatus = newRecord.status as InvitationStatus;

        // Only process if status actually changed
        if (oldStatus !== newStatus) {
          const isMyCanvas = canvasId && newRecord.canvas_id === canvasId;
          const isForMe =
            (userId && newRecord.target_user_id === userId) ||
            (userEmail && newRecord.email === userEmail);

          if (isMyCanvas || isForMe) {
            let eventType: InviteEvent['type'] = 'new';
            let callback: ((event: InviteEvent) => void) | undefined;

            switch (newStatus) {
              case 'accepted':
                eventType = 'accepted';
                callback = onInvitationAccepted;
                break;
              case 'declined':
                eventType = 'declined';
                callback = onInvitationDeclined;
                break;
              case 'revoked':
                eventType = 'revoked';
                callback = onInvitationRevoked;
                break;
              case 'expired':
                eventType = 'expired';
                break;
            }

            const event = createEvent(eventType, newRecord);
            callback?.(event);

            // Emit to EventBus
            eventBus.emit({
              type: `social:invitation-${eventType}`,
              scope: 'social',
              sourceWidgetId: 'realtime',
              payload: event,
              timestamp: Date.now(),
            });
          }
        }
      }
    },
    [userId, userEmail, canvasId, onNewInvitation, onInvitationAccepted, onInvitationDeclined, onInvitationRevoked, eventBus]
  );

  // Setup Supabase realtime subscription
  useEffect(() => {
    if (isLocalDevMode || !supabaseClient) {
      return;
    }

    // Need at least one filter criterion
    if (!userId && !userEmail && !canvasId) {
      return;
    }

    // Skip if we know the table doesn't exist
    if (tableExistsCache === false) {
      console.log('[useInviteRealtime] Skipping subscription - table does not exist');
      return;
    }

    // Build filter - we need to listen to all changes and filter in handler
    // because Supabase doesn't support OR filters in realtime subscriptions
    const channelName = `invitations:${userId || canvasId || 'email'}:${Date.now()}`;

    const channel = supabaseClient
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'canvas_invitations',
          // If we have a canvasId, filter by it; otherwise listen to all
          ...(canvasId ? { filter: `canvas_id=eq.${canvasId}` } : {}),
        },
        handleInvitationChange
      )
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          console.log(`[useInviteRealtime] Subscribed to invitations`);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`[useInviteRealtime] Subscription ${status}:`, err?.message || 'Unknown error');
          // Mark table as non-existent if subscription fails (likely 404)
          if (err?.message?.includes('404') || err?.message?.includes('does not exist')) {
            tableExistsCache = false;
            lastTableCheck = Date.now();
          }
        } else if (status === 'CLOSED') {
          console.log(`[useInviteRealtime] Channel closed`);
        }
      });

    // Cleanup on unmount
    return () => {
      console.log(`[useInviteRealtime] Unsubscribing from invitations`);
      supabaseClient?.removeChannel(channel);
    };
  }, [userId, userEmail, canvasId, handleInvitationChange]);
}

// ============================================
// Hook for Pending Invitation Count
// ============================================

/**
 * Get the count of pending invitations for the current user.
 * Updates in real-time.
 */
export function usePendingInvitationCount(userId?: string, userEmail?: string): number {
  const [count, setCount] = useState(0);
  const [hasError, setHasError] = useState(false);

  // Initial load
  useEffect(() => {
    if (isLocalDevMode || !supabaseClient || (!userId && !userEmail)) {
      return;
    }

    // Skip if we recently confirmed the table doesn't exist or permissions are denied
    const now = Date.now();
    if ((tableExistsCache === false || permissionDeniedCache) && now - lastTableCheck < TABLE_CHECK_INTERVAL) {
      return;
    }

    let cancelled = false;

    const loadCount = async () => {
      try {
        let query = supabaseClient!
          .from('canvas_invitations')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending');

        // Build OR filter for userId and userEmail
        const filters: string[] = [];
        if (userId) filters.push(`target_user_id.eq.${userId}`);
        if (userEmail) filters.push(`email.eq.${userEmail}`);

        if (filters.length > 0) {
          query = query.or(filters.join(','));
        }

        const { count: inviteCount, error } = await query;

        if (cancelled) return;

        // Handle any error - cache to prevent flooding
        if (error) {
          const errorMsg = error.message?.toLowerCase() || '';
          const errorCode = (error as { code?: string }).code;

          // Log the actual error format for debugging (only once)
          if (!permissionDeniedCache && tableExistsCache !== false) {
            console.warn('[usePendingInvitationCount] Query error:', { code: errorCode, message: error.message, hint: (error as { hint?: string }).hint });
          }

          // Check for table not found errors (404, PGRST116, relation does not exist)
          if (errorCode === 'PGRST116' || errorCode === '42P01' ||
              errorMsg.includes('relation') || errorMsg.includes('does not exist') ||
              errorMsg.includes('404')) {
            tableExistsCache = false;
          } else {
            // All other errors (including 403, RLS violations, etc.) - mark as permission denied
            permissionDeniedCache = true;
          }

          lastTableCheck = Date.now();
          setHasError(true);
          return;
        }

        // Success - clear any cached error states
        permissionDeniedCache = false;

        // Table exists
        tableExistsCache = true;
        lastTableCheck = Date.now();
        setHasError(false);
        setCount(inviteCount || 0);
      } catch (error) {
        if (cancelled) return;
        // Cache the error to prevent flooding
        if (!permissionDeniedCache && tableExistsCache !== false) {
          console.error('[usePendingInvitationCount] Failed to load count:', error);
        }
        permissionDeniedCache = true;
        lastTableCheck = Date.now();
        setHasError(true);
      }
    };

    loadCount();

    return () => {
      cancelled = true;
    };
  }, [userId, userEmail]);

  // Memoize callbacks to prevent re-subscriptions on every render
  const handleNewInvitation = useCallback(() => setCount((c) => c + 1), []);
  const handleInvitationReduced = useCallback(() => setCount((c) => Math.max(0, c - 1)), []);

  // Real-time updates - only subscribe if we don't have an error (table exists)
  useInviteRealtime(hasError ? {} : {
    userId,
    userEmail,
    onNewInvitation: handleNewInvitation,
    onInvitationAccepted: handleInvitationReduced,
    onInvitationDeclined: handleInvitationReduced,
    onInvitationRevoked: handleInvitationReduced,
  });

  return count;
}

export default useInviteRealtime;
