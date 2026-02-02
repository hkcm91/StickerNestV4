/**
 * FollowRequestService
 *
 * Manages follow request operations directly via Supabase.
 * Uses the public.follow_requests table from migration 025.
 * Falls back to mock data when Supabase is not configured.
 *
 * ## Features
 * - Get incoming follow requests (requests you received)
 * - Get outgoing follow requests (requests you sent)
 * - Accept incoming requests
 * - Decline incoming requests
 * - Cancel outgoing requests
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';

// ==================
// Types
// ==================

export interface FollowRequest {
  id: string;
  userId: string;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  requestedAt: string;
  mutualFriendsCount?: number;
  message?: string | null;
}

export interface FollowRequestResult {
  success: boolean;
  error?: string;
}

export interface FollowRequestListResult {
  items: FollowRequest[];
  total: number;
}

// ==================
// Helpers
// ==================

/**
 * Check if we can use Supabase directly
 */
function canUseSupabase(): boolean {
  return !isLocalDevMode && !!supabaseClient;
}

/**
 * Create a notification when a follow request is accepted
 */
async function createAcceptNotification(
  actorId: string,
  recipientId: string,
  requestId: string
): Promise<void> {
  if (!supabaseClient) return;

  try {
    const { error } = await supabaseClient
      .from('notifications')
      .insert({
        recipient_id: recipientId,
        actor_id: actorId,
        type: 'follow',
        metadata: {
          action: 'request_approved',
          request_id: requestId,
        },
      });

    if (error) {
      console.error('[FollowRequestService] Failed to create notification:', error);
    }
  } catch (err) {
    console.error('[FollowRequestService] Notification creation error:', err);
  }
}

// ==================
// Service
// ==================

export const FollowRequestService = {
  /**
   * Get incoming follow requests (requests from other users to follow you)
   */
  async getIncomingRequests(page = 1, pageSize = 50): Promise<FollowRequestListResult> {
    if (!canUseSupabase()) {
      console.log('[FollowRequestService] Local dev mode - returning empty list');
      return { items: [], total: 0 };
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        console.warn('[FollowRequestService] Not authenticated');
        return { items: [], total: 0 };
      }

      const offset = (page - 1) * pageSize;

      // Get pending follow requests where current user is the target
      const { data, error, count } = await supabaseClient!
        .from('follow_requests')
        .select(`
          id,
          requester_id,
          message,
          created_at,
          requester:profiles!follow_requests_requester_id_fkey (
            id,
            username,
            display_name,
            avatar_url,
            bio
          )
        `, { count: 'exact' })
        .eq('target_id', user.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .range(offset, offset + pageSize - 1);

      if (error) {
        console.error('[FollowRequestService] Get incoming requests error:', error);
        return { items: [], total: 0 };
      }

      const items: FollowRequest[] = (data || []).map((row: any) => ({
        id: row.id,
        userId: row.requester?.id || row.requester_id,
        username: row.requester?.username || 'unknown',
        displayName: row.requester?.display_name,
        avatarUrl: row.requester?.avatar_url,
        bio: row.requester?.bio,
        requestedAt: row.created_at,
        message: row.message,
        // TODO: Implement mutual friends count
        mutualFriendsCount: 0,
      }));

      return { items, total: count || 0 };
    } catch (err) {
      console.error('[FollowRequestService] getIncomingRequests failed:', err);
      return { items: [], total: 0 };
    }
  },

  /**
   * Get outgoing follow requests (requests you sent to other users)
   */
  async getOutgoingRequests(page = 1, pageSize = 50): Promise<FollowRequestListResult> {
    if (!canUseSupabase()) {
      console.log('[FollowRequestService] Local dev mode - returning empty list');
      return { items: [], total: 0 };
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        console.warn('[FollowRequestService] Not authenticated');
        return { items: [], total: 0 };
      }

      const offset = (page - 1) * pageSize;

      // Get pending follow requests where current user is the requester
      const { data, error, count } = await supabaseClient!
        .from('follow_requests')
        .select(`
          id,
          target_id,
          message,
          created_at,
          target:profiles!follow_requests_target_id_fkey (
            id,
            username,
            display_name,
            avatar_url,
            bio
          )
        `, { count: 'exact' })
        .eq('requester_id', user.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .range(offset, offset + pageSize - 1);

      if (error) {
        console.error('[FollowRequestService] Get outgoing requests error:', error);
        return { items: [], total: 0 };
      }

      const items: FollowRequest[] = (data || []).map((row: any) => ({
        id: row.id,
        userId: row.target?.id || row.target_id,
        username: row.target?.username || 'unknown',
        displayName: row.target?.display_name,
        avatarUrl: row.target?.avatar_url,
        bio: row.target?.bio,
        requestedAt: row.created_at,
        message: row.message,
      }));

      return { items, total: count || 0 };
    } catch (err) {
      console.error('[FollowRequestService] getOutgoingRequests failed:', err);
      return { items: [], total: 0 };
    }
  },

  /**
   * Accept an incoming follow request
   * Uses the approve_follow_request RPC function
   */
  async acceptRequest(requestId: string): Promise<FollowRequestResult> {
    if (!canUseSupabase()) {
      console.log('[FollowRequestService] Local dev mode - simulating accept');
      return { success: true };
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        return { success: false, error: 'Not authenticated' };
      }

      // Use the RPC function to approve the request
      // This handles creating the follow relationship and notifications
      const { error } = await supabaseClient!.rpc('approve_follow_request', {
        p_request_id: requestId,
      });

      if (error) {
        console.error('[FollowRequestService] Accept request error:', error);
        return { success: false, error: error.message };
      }

      console.log('[FollowRequestService] Successfully accepted request:', requestId);
      return { success: true };
    } catch (err) {
      console.error('[FollowRequestService] acceptRequest failed:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to accept request',
      };
    }
  },

  /**
   * Decline an incoming follow request
   * Uses the reject_follow_request RPC function
   */
  async declineRequest(requestId: string, reason?: string): Promise<FollowRequestResult> {
    if (!canUseSupabase()) {
      console.log('[FollowRequestService] Local dev mode - simulating decline');
      return { success: true };
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        return { success: false, error: 'Not authenticated' };
      }

      // Use the RPC function to reject the request
      const { error } = await supabaseClient!.rpc('reject_follow_request', {
        p_request_id: requestId,
        p_reason: reason || null,
      });

      if (error) {
        console.error('[FollowRequestService] Decline request error:', error);
        return { success: false, error: error.message };
      }

      console.log('[FollowRequestService] Successfully declined request:', requestId);
      return { success: true };
    } catch (err) {
      console.error('[FollowRequestService] declineRequest failed:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to decline request',
      };
    }
  },

  /**
   * Cancel an outgoing follow request
   * Updates the request status to 'cancelled'
   */
  async cancelRequest(requestId: string): Promise<FollowRequestResult> {
    if (!canUseSupabase()) {
      console.log('[FollowRequestService] Local dev mode - simulating cancel');
      return { success: true };
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        return { success: false, error: 'Not authenticated' };
      }

      // Update the request status to cancelled
      // RLS policy ensures only the requester can update their own requests
      const { error } = await supabaseClient!
        .from('follow_requests')
        .update({
          status: 'cancelled',
          updated_at: new Date().toISOString(),
        })
        .eq('id', requestId)
        .eq('requester_id', user.id)
        .eq('status', 'pending');

      if (error) {
        console.error('[FollowRequestService] Cancel request error:', error);
        return { success: false, error: error.message };
      }

      console.log('[FollowRequestService] Successfully cancelled request:', requestId);
      return { success: true };
    } catch (err) {
      console.error('[FollowRequestService] cancelRequest failed:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to cancel request',
      };
    }
  },

  /**
   * Send a follow request to a user with a private account
   * Uses the request_follow RPC function
   */
  async sendRequest(targetUserId: string, message?: string): Promise<FollowRequestResult & { requestId?: string }> {
    if (!canUseSupabase()) {
      console.log('[FollowRequestService] Local dev mode - simulating send request');
      return { success: true, requestId: 'mock-request-id' };
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        return { success: false, error: 'Not authenticated' };
      }

      // Use the RPC function to create the follow request
      const { data: requestId, error } = await supabaseClient!.rpc('request_follow', {
        p_target_id: targetUserId,
      });

      if (error) {
        console.error('[FollowRequestService] Send request error:', error);
        return { success: false, error: error.message };
      }

      // If requestId is null, the target is public and was followed directly
      if (requestId === null) {
        console.log('[FollowRequestService] User is public, followed directly');
        return { success: true };
      }

      // Update the message if provided
      if (message && requestId) {
        await supabaseClient!
          .from('follow_requests')
          .update({ message })
          .eq('id', requestId);
      }

      console.log('[FollowRequestService] Successfully sent request:', requestId);
      return { success: true, requestId };
    } catch (err) {
      console.error('[FollowRequestService] sendRequest failed:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to send request',
      };
    }
  },

  /**
   * Get the count of pending incoming requests
   */
  async getIncomingCount(): Promise<number> {
    if (!canUseSupabase()) {
      return 0;
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        return 0;
      }

      const { count, error } = await supabaseClient!
        .from('follow_requests')
        .select('*', { count: 'exact', head: true })
        .eq('target_id', user.id)
        .eq('status', 'pending');

      if (error) {
        console.error('[FollowRequestService] Get incoming count error:', error);
        return 0;
      }

      return count || 0;
    } catch (err) {
      console.error('[FollowRequestService] getIncomingCount failed:', err);
      return 0;
    }
  },
};

export default FollowRequestService;
