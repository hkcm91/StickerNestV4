/**
 * StickerNest v2 - Privacy Settings Service
 * ==========================================
 *
 * Backend service for user privacy settings management.
 * Handles fetching and updating privacy preferences via Supabase.
 *
 * ## Architecture Notes
 *
 * ```
 * ┌─────────────────────────────────────────────────────────────┐
 * │                  PRIVACY SETTINGS FLOW                      │
 * ├─────────────────────────────────────────────────────────────┤
 * │                                                             │
 * │  User Opens Panel ──► PrivacySettingsService.getSettings() │
 * │                              │                              │
 * │                              ▼                              │
 * │              privacy_settings table (Supabase)              │
 * │                              │                              │
 * │                              ▼                              │
 * │              PrivacySettingsPanel (UI)                      │
 * │                              │                              │
 * │                              ▼                              │
 * │  User Saves ──► PrivacySettingsService.updateSettings()    │
 * │                                                             │
 * └─────────────────────────────────────────────────────────────┘
 * ```
 *
 * ## Database Schema (privacy_settings table)
 *
 * | Column                | Type      | Description                          |
 * |-----------------------|-----------|--------------------------------------|
 * | id                    | uuid      | Primary key                          |
 * | user_id               | uuid      | Foreign key to auth.users            |
 * | allow_search_by_email | boolean   | Allow discovery by email             |
 * | allow_search_by_username | boolean | Allow discovery by username         |
 * | show_in_suggestions   | boolean   | Appear in user suggestions           |
 * | allow_canvas_invites  | text      | Who can invite (everyone/followers/following/friends/none) |
 * | allow_follow_requests | boolean   | Accept follow requests               |
 * | allow_dms             | text      | Who can DM (everyone/followers/following/friends/none) |
 * | profile_visibility    | text      | Profile visibility (public/followers_only/private) |
 * | show_activity_status  | boolean   | Show online/activity status          |
 * | show_canvas_count     | boolean   | Display canvas count on profile      |
 * | show_follower_count   | boolean   | Display follower/following counts    |
 * | created_at            | timestamp | Creation timestamp                   |
 * | updated_at            | timestamp | Last update timestamp                |
 *
 * @see PrivacySettingsPanel - For the UI component
 * @see ProfileService - For profile-related settings
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';

// ==================
// Types
// ==================

export type AllowDMsOption = 'everyone' | 'followers' | 'following' | 'friends' | 'none';
export type ProfileVisibility = 'public' | 'followers_only' | 'private';
export type CanvasInviteOption = 'everyone' | 'followers' | 'following' | 'friends' | 'none';

/**
 * Privacy settings from the database
 */
export interface PrivacySettingsRow {
  id: string;
  user_id: string;
  allow_search_by_email: boolean;
  allow_search_by_username: boolean;
  show_in_suggestions: boolean;
  allow_canvas_invites: CanvasInviteOption;
  allow_follow_requests: boolean;
  allow_dms: AllowDMsOption;
  profile_visibility: ProfileVisibility;
  show_activity_status: boolean;
  show_canvas_count: boolean;
  show_follower_count: boolean;
  created_at: string;
  updated_at: string;
}

/**
 * Privacy settings for the UI (camelCase)
 */
export interface PrivacySettings {
  allowSearchByEmail: boolean;
  allowSearchByUsername: boolean;
  showInSuggestions: boolean;
  allowCanvasInvites: CanvasInviteOption;
  allowFollowRequests: boolean;
  allowDMs: AllowDMsOption;
  profileVisibility: ProfileVisibility;
  showActivityStatus: boolean;
  showCanvasCount: boolean;
  showFollowerCount: boolean;
}

/**
 * Input for updating privacy settings
 */
export interface UpdatePrivacySettingsInput {
  allowSearchByEmail?: boolean;
  allowSearchByUsername?: boolean;
  showInSuggestions?: boolean;
  allowCanvasInvites?: CanvasInviteOption;
  allowFollowRequests?: boolean;
  allowDMs?: AllowDMsOption;
  profileVisibility?: ProfileVisibility;
  showActivityStatus?: boolean;
  showCanvasCount?: boolean;
  showFollowerCount?: boolean;
}

// ==================
// Default Settings
// ==================

const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  allowSearchByEmail: true,
  allowSearchByUsername: true,
  showInSuggestions: true,
  allowCanvasInvites: 'everyone',
  allowFollowRequests: true,
  allowDMs: 'everyone',
  profileVisibility: 'public',
  showActivityStatus: true,
  showCanvasCount: true,
  showFollowerCount: true,
};

// ==================
// Helper Functions
// ==================

/**
 * Convert database row to UI format (snake_case to camelCase)
 */
function rowToSettings(row: PrivacySettingsRow): PrivacySettings {
  return {
    allowSearchByEmail: row.allow_search_by_email,
    allowSearchByUsername: row.allow_search_by_username,
    showInSuggestions: row.show_in_suggestions,
    allowCanvasInvites: row.allow_canvas_invites,
    allowFollowRequests: row.allow_follow_requests,
    allowDMs: row.allow_dms,
    profileVisibility: row.profile_visibility,
    showActivityStatus: row.show_activity_status,
    showCanvasCount: row.show_canvas_count,
    showFollowerCount: row.show_follower_count,
  };
}

/**
 * Convert UI format to database row (camelCase to snake_case)
 */
function settingsToRow(settings: Partial<PrivacySettings>): Record<string, unknown> {
  const row: Record<string, unknown> = {};

  if (settings.allowSearchByEmail !== undefined) {
    row.allow_search_by_email = settings.allowSearchByEmail;
  }
  if (settings.allowSearchByUsername !== undefined) {
    row.allow_search_by_username = settings.allowSearchByUsername;
  }
  if (settings.showInSuggestions !== undefined) {
    row.show_in_suggestions = settings.showInSuggestions;
  }
  if (settings.allowCanvasInvites !== undefined) {
    row.allow_canvas_invites = settings.allowCanvasInvites;
  }
  if (settings.allowFollowRequests !== undefined) {
    row.allow_follow_requests = settings.allowFollowRequests;
  }
  if (settings.allowDMs !== undefined) {
    row.allow_dms = settings.allowDMs;
  }
  if (settings.profileVisibility !== undefined) {
    row.profile_visibility = settings.profileVisibility;
  }
  if (settings.showActivityStatus !== undefined) {
    row.show_activity_status = settings.showActivityStatus;
  }
  if (settings.showCanvasCount !== undefined) {
    row.show_canvas_count = settings.showCanvasCount;
  }
  if (settings.showFollowerCount !== undefined) {
    row.show_follower_count = settings.showFollowerCount;
  }

  return row;
}

// ==================
// Service Methods
// ==================

export const PrivacySettingsService = {
  /**
   * Get privacy settings for the current user
   *
   * @returns The user's privacy settings or default settings
   *
   * @example
   * const settings = await PrivacySettingsService.getSettings();
   */
  async getSettings(): Promise<PrivacySettings> {
    if (!supabaseClient) {
      if (isLocalDevMode) {
        console.log('[PrivacySettingsService] Local dev mode - returning default settings');
        // Simulate network delay for realistic UX
        await new Promise((resolve) => setTimeout(resolve, 300));
        return { ...DEFAULT_PRIVACY_SETTINGS };
      }
      throw new Error('Supabase not configured');
    }

    const {
      data: { user },
    } = await supabaseClient.auth.getUser();

    if (!user) {
      throw new Error('Not authenticated');
    }

    const { data, error } = await supabaseClient
      .from('privacy_settings')
      .select('*')
      .eq('user_id', user.id)
      .single();

    // If no settings found (PGRST116 = no rows), return defaults
    if (error && error.code === 'PGRST116') {
      console.log('[PrivacySettingsService] No settings found, returning defaults');
      return { ...DEFAULT_PRIVACY_SETTINGS };
    }

    if (error) {
      console.error('[PrivacySettingsService] Failed to get settings:', error);
      throw error;
    }

    return rowToSettings(data);
  },

  /**
   * Update privacy settings for the current user
   * Creates the settings row if it doesn't exist (upsert)
   *
   * @param settings - The settings to update
   * @returns The updated privacy settings
   *
   * @example
   * const updated = await PrivacySettingsService.updateSettings({
   *   allowDMs: 'friends',
   *   profileVisibility: 'followers_only',
   * });
   */
  async updateSettings(settings: PrivacySettings): Promise<PrivacySettings> {
    if (!supabaseClient) {
      if (isLocalDevMode) {
        console.log('[PrivacySettingsService] Local dev mode - simulating save');
        // Simulate network delay for realistic UX
        await new Promise((resolve) => setTimeout(resolve, 500));
        return settings;
      }
      throw new Error('Supabase not configured');
    }

    const {
      data: { user },
    } = await supabaseClient.auth.getUser();

    if (!user) {
      throw new Error('Not authenticated');
    }

    const rowData = {
      ...settingsToRow(settings),
      user_id: user.id,
      updated_at: new Date().toISOString(),
    };

    // Use upsert to create or update
    const { data, error } = await supabaseClient
      .from('privacy_settings')
      .upsert(rowData, {
        onConflict: 'user_id',
        ignoreDuplicates: false,
      })
      .select()
      .single();

    if (error) {
      console.error('[PrivacySettingsService] Failed to update settings:', error);
      throw error;
    }

    console.log('[PrivacySettingsService] Settings updated successfully');
    return rowToSettings(data);
  },

  /**
   * Reset privacy settings to defaults for the current user
   *
   * @returns The default privacy settings
   */
  async resetToDefaults(): Promise<PrivacySettings> {
    console.log('[PrivacySettingsService] Resetting to defaults');
    return this.updateSettings(DEFAULT_PRIVACY_SETTINGS);
  },

  /**
   * Get the default privacy settings
   * Useful for comparing against current settings to detect changes
   *
   * @returns The default privacy settings
   */
  getDefaultSettings(): PrivacySettings {
    return { ...DEFAULT_PRIVACY_SETTINGS };
  },

  /**
   * Check if the given settings differ from the defaults
   *
   * @param settings - Settings to compare
   * @returns true if settings differ from defaults
   */
  hasCustomSettings(settings: PrivacySettings): boolean {
    return JSON.stringify(settings) !== JSON.stringify(DEFAULT_PRIVACY_SETTINGS);
  },
};

export default PrivacySettingsService;
