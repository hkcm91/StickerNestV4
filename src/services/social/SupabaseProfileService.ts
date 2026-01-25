/**
 * SupabaseProfileService
 *
 * Fetches user profiles directly from Supabase when configured.
 * Uses the public.profiles table from migration 003.
 * Falls back to backend API when Supabase is not configured.
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';
import { userApi } from '../api';

export interface UserProfileData {
  id: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
  bio?: string;
  website?: string;
  location?: string;
  socialLinks?: Record<string, string>;
  isVerified?: boolean;
  isCreator?: boolean;
  role?: string;
  stats?: {
    publicCanvases: number;
    followers: number;
    following: number;
    totalViews: number;
  };
  createdAt?: string;
}

/**
 * Check if we can use Supabase directly
 */
function canUseSupabase(): boolean {
  return !isLocalDevMode && !!supabaseClient;
}

/**
 * SupabaseProfileService - Direct Supabase operations for user profiles
 */
export const SupabaseProfileService = {
  /**
   * Get a user profile by username
   */
  async getProfileByUsername(username: string): Promise<UserProfileData | null> {
    if (!canUseSupabase()) {
      // Fall back to backend API
      const result = await userApi.getProfileByUsername(username);
      if (result.success && result.data) {
        const p = result.data.profile;
        return {
          id: p.id,
          username: p.username,
          displayName: p.displayName,
          avatarUrl: p.avatarUrl,
          bio: p.bio,
          website: p.website,
          location: p.location,
          socialLinks: p.socialLinks,
          isVerified: p.isVerified,
          isCreator: p.isCreator,
          role: p.role,
          stats: p.stats,
          createdAt: p.createdAt,
        };
      }
      return null;
    }

    try {
      // Query profiles table by username
      const { data, error } = await supabaseClient!
        .from('profiles')
        .select('*')
        .eq('username', username)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          console.log('[SupabaseProfile] User not found:', username);
          return null;
        }
        // Handle table not found (404) or other errors gracefully
        console.warn('[SupabaseProfile] Profiles table not available:', error.message);
        return null;
      }

      if (!data) {
        return null;
      }

      // Use cached counts from profiles table (maintained by database trigger)
      // Falls back to 0 if columns don't exist yet (pre-migration)
      const followerCount = data.follower_count ?? 0;
      const followingCount = data.following_count ?? 0;

      const profile: UserProfileData = {
        id: data.id,
        username: data.username || username,
        displayName: data.display_name,
        avatarUrl: data.avatar_url,
        bio: data.bio,
        createdAt: data.created_at,
        stats: {
          publicCanvases: 0, // Would need canvases query
          followers: followerCount,
          following: followingCount,
          totalViews: 0,
        },
      };

      console.log('[SupabaseProfile] Loaded profile:', profile.username);
      return profile;
    } catch (err) {
      console.error('[SupabaseProfile] getProfileByUsername failed:', err);
      return null;
    }
  },

  /**
   * Get a user profile by ID
   */
  async getProfileById(userId: string): Promise<UserProfileData | null> {
    if (!canUseSupabase()) {
      return null;
    }

    try {
      const { data, error } = await supabaseClient!
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return null;
        }
        console.error('[SupabaseProfile] Query error:', error);
        return null;
      }

      if (!data) {
        return null;
      }

      // Use cached counts from profiles table (maintained by database trigger)
      const followerCount = data.follower_count ?? 0;
      const followingCount = data.following_count ?? 0;

      return {
        id: data.id,
        username: data.username || 'unknown',
        displayName: data.display_name,
        avatarUrl: data.avatar_url,
        bio: data.bio,
        createdAt: data.created_at,
        stats: {
          publicCanvases: 0,
          followers: followerCount,
          following: followingCount,
          totalViews: 0,
        },
      };
    } catch (err) {
      console.error('[SupabaseProfile] getProfileById failed:', err);
      return null;
    }
  },

  /**
   * Search for users by username or display name
   */
  async searchUsers(query: string, limit = 10): Promise<UserProfileData[]> {
    if (!canUseSupabase()) {
      return [];
    }

    try {
      const { data, error } = await supabaseClient!
        .from('profiles')
        .select('*')
        .or(`username.ilike.%${query}%,display_name.ilike.%${query}%`)
        .limit(limit);

      if (error) {
        console.error('[SupabaseProfile] Search error:', error);
        return [];
      }

      return (data || []).map((row: any) => ({
        id: row.id,
        username: row.username || 'unknown',
        displayName: row.display_name,
        avatarUrl: row.avatar_url,
        bio: row.bio,
        createdAt: row.created_at,
      }));
    } catch (err) {
      console.error('[SupabaseProfile] searchUsers failed:', err);
      return [];
    }
  },

  /**
   * Update current user's profile
   */
  async updateProfile(updates: Partial<{
    displayName: string;
    bio: string;
    avatarUrl: string;
  }>): Promise<boolean> {
    if (!canUseSupabase()) {
      return false;
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        return false;
      }

      const { error } = await supabaseClient!
        .from('profiles')
        .update({
          display_name: updates.displayName,
          bio: updates.bio,
          avatar_url: updates.avatarUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (error) {
        console.error('[SupabaseProfile] Update error:', error);
        return false;
      }

      return true;
    } catch (err) {
      console.error('[SupabaseProfile] updateProfile failed:', err);
      return false;
    }
  },

  /**
   * Ensure a profile exists for the current user (called after signup/login)
   */
  async ensureProfile(): Promise<boolean> {
    if (!canUseSupabase()) {
      return false;
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        return false;
      }

      // Check if profile exists
      const { data: existing } = await supabaseClient!
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .single();

      if (existing) {
        return true;
      }

      // Create profile
      const { error } = await supabaseClient!
        .from('profiles')
        .insert({
          id: user.id,
          username: user.email?.split('@')[0] || `user_${user.id.slice(0, 8)}`,
          display_name: user.user_metadata?.full_name || user.user_metadata?.name,
          avatar_url: user.user_metadata?.avatar_url,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });

      if (error) {
        console.error('[SupabaseProfile] Create profile error:', error);
        return false;
      }

      console.log('[SupabaseProfile] Created profile for user:', user.id);
      return true;
    } catch (err) {
      console.error('[SupabaseProfile] ensureProfile failed:', err);
      return false;
    }
  },
};

export default SupabaseProfileService;
