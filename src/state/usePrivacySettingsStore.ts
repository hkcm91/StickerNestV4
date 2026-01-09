/**
 * StickerNest v2 - Privacy Settings Store (Zustand)
 * Manages user privacy settings with API integration
 */

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { supabaseClient, isLocalDevMode } from '../services/supabaseClient';

// ============================================
// Types
// ============================================

export interface PrivacySettings {
  userId: string;
  allowSearchByEmail: boolean;
  allowSearchByUsername: boolean;
  showInSuggestions: boolean;
  allowCanvasInvites: 'everyone' | 'friends' | 'followers' | 'following' | 'none';
  allowFollowRequests: boolean;
  allowDms: 'everyone' | 'friends' | 'followers' | 'following' | 'none';
  profileVisibility: 'public' | 'followers_only' | 'private';
  showActivityStatus: boolean;
  showCanvasCount: boolean;
  showFollowerCount: boolean;
}

// ============================================
// Store Types
// ============================================

interface PrivacySettingsState {
  /** Current user's privacy settings */
  settings: PrivacySettings | null;
  /** Loading state */
  isLoading: boolean;
  /** Saving state */
  isSaving: boolean;
  /** Error message */
  error: string | null;
  /** Last updated timestamp */
  lastUpdated: number | null;
}

interface PrivacySettingsActions {
  /** Load privacy settings for current user */
  loadSettings: () => Promise<void>;
  /** Update privacy settings */
  updateSettings: (updates: Partial<Omit<PrivacySettings, 'userId'>>) => Promise<void>;
  /** Reset to defaults */
  resetToDefaults: () => Promise<void>;
  /** Check if a user can invite current user to canvas */
  canBeInvitedBy: (inviterId: string) => Promise<boolean>;
  /** Check if a user can send DM to current user */
  canReceiveDmFrom: (senderId: string) => Promise<boolean>;
  /** Reset store */
  reset: () => void;
}

// ============================================
// Default Settings
// ============================================

const DEFAULT_SETTINGS: Omit<PrivacySettings, 'userId'> = {
  allowSearchByEmail: false,
  allowSearchByUsername: true,
  showInSuggestions: true,
  allowCanvasInvites: 'everyone',
  allowFollowRequests: true,
  allowDms: 'everyone',
  profileVisibility: 'public',
  showActivityStatus: true,
  showCanvasCount: true,
  showFollowerCount: true,
};

// ============================================
// Initial State
// ============================================

const initialState: PrivacySettingsState = {
  settings: null,
  isLoading: false,
  isSaving: false,
  error: null,
  lastUpdated: null,
};

// ============================================
// Store
// ============================================

export const usePrivacySettingsStore = create<PrivacySettingsState & PrivacySettingsActions>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,

        // ==================
        // Load Settings
        // ==================

        loadSettings: async () => {
          set({ isLoading: true, error: null }, false, 'loadSettings:start');

          try {
            if (isLocalDevMode || !supabaseClient) {
              // Use default settings in local dev mode
              await new Promise(resolve => setTimeout(resolve, 200));
              set({
                settings: { userId: 'local-user', ...DEFAULT_SETTINGS },
                isLoading: false,
                lastUpdated: Date.now(),
              }, false, 'loadSettings:mock');
              return;
            }

            // Get current user
            const { data: { user } } = await supabaseClient.auth.getUser();
            if (!user) {
              throw new Error('Not authenticated');
            }

            // Call the database function
            const { data, error } = await supabaseClient
              .rpc('get_user_privacy_settings', { p_user_id: user.id });

            if (error) {
              console.error('[PrivacySettings] RPC error:', error);
              throw new Error(error.message);
            }

            if (data && data.length > 0) {
              const row = data[0];
              set({
                settings: {
                  userId: row.user_id,
                  allowSearchByEmail: row.allow_search_by_email,
                  allowSearchByUsername: row.allow_search_by_username,
                  showInSuggestions: row.show_in_suggestions,
                  allowCanvasInvites: row.allow_canvas_invites,
                  allowFollowRequests: row.allow_follow_requests,
                  allowDms: row.allow_dms,
                  profileVisibility: row.profile_visibility,
                  showActivityStatus: row.show_activity_status,
                  showCanvasCount: row.show_canvas_count,
                  showFollowerCount: row.show_follower_count,
                },
                isLoading: false,
                lastUpdated: Date.now(),
              }, false, 'loadSettings:success');
            } else {
              // Create default settings
              set({
                settings: { userId: user.id, ...DEFAULT_SETTINGS },
                isLoading: false,
                lastUpdated: Date.now(),
              }, false, 'loadSettings:defaults');
            }
          } catch (error) {
            console.error('Failed to load privacy settings:', error);
            set({
              error: error instanceof Error ? error.message : 'Failed to load settings',
              isLoading: false,
            }, false, 'loadSettings:error');
          }
        },

        // ==================
        // Update Settings
        // ==================

        updateSettings: async (updates) => {
          const { settings } = get();
          if (!settings) {
            throw new Error('Settings not loaded');
          }

          set({ isSaving: true, error: null }, false, 'updateSettings:start');

          // Optimistic update
          const previousSettings = settings;
          set({
            settings: { ...settings, ...updates },
          }, false, 'updateSettings:optimistic');

          try {
            if (isLocalDevMode || !supabaseClient) {
              await new Promise(resolve => setTimeout(resolve, 300));
              set({
                isSaving: false,
                lastUpdated: Date.now(),
              }, false, 'updateSettings:mock');
              return;
            }

            // Convert camelCase to snake_case for database
            const dbUpdates: Record<string, unknown> = {};
            if (updates.allowSearchByEmail !== undefined) {
              dbUpdates.allow_search_by_email = updates.allowSearchByEmail;
            }
            if (updates.allowSearchByUsername !== undefined) {
              dbUpdates.allow_search_by_username = updates.allowSearchByUsername;
            }
            if (updates.showInSuggestions !== undefined) {
              dbUpdates.show_in_suggestions = updates.showInSuggestions;
            }
            if (updates.allowCanvasInvites !== undefined) {
              dbUpdates.allow_canvas_invites = updates.allowCanvasInvites;
            }
            if (updates.allowFollowRequests !== undefined) {
              dbUpdates.allow_follow_requests = updates.allowFollowRequests;
            }
            if (updates.allowDms !== undefined) {
              dbUpdates.allow_dms = updates.allowDms;
            }
            if (updates.profileVisibility !== undefined) {
              dbUpdates.profile_visibility = updates.profileVisibility;
            }
            if (updates.showActivityStatus !== undefined) {
              dbUpdates.show_activity_status = updates.showActivityStatus;
            }
            if (updates.showCanvasCount !== undefined) {
              dbUpdates.show_canvas_count = updates.showCanvasCount;
            }
            if (updates.showFollowerCount !== undefined) {
              dbUpdates.show_follower_count = updates.showFollowerCount;
            }

            const { error } = await supabaseClient
              .from('user_privacy_settings')
              .upsert({
                user_id: settings.userId,
                ...dbUpdates,
              }, { onConflict: 'user_id' });

            if (error) {
              throw new Error(error.message);
            }

            set({
              isSaving: false,
              lastUpdated: Date.now(),
            }, false, 'updateSettings:success');
          } catch (error) {
            console.error('Failed to update privacy settings:', error);
            // Revert optimistic update
            set({
              settings: previousSettings,
              isSaving: false,
              error: error instanceof Error ? error.message : 'Failed to update settings',
            }, false, 'updateSettings:revert');
          }
        },

        // ==================
        // Reset to Defaults
        // ==================

        resetToDefaults: async () => {
          const { settings } = get();
          if (!settings) return;

          await get().updateSettings(DEFAULT_SETTINGS);
        },

        // ==================
        // Permission Checks
        // ==================

        canBeInvitedBy: async (inviterId) => {
          if (isLocalDevMode || !supabaseClient) {
            return true; // Allow all in dev mode
          }

          try {
            const { data: { user } } = await supabaseClient.auth.getUser();
            if (!user) return false;

            const { data, error } = await supabaseClient
              .rpc('can_invite_user_to_canvas', {
                p_inviter_id: inviterId,
                p_invitee_id: user.id,
              });

            if (error) {
              console.error('[PrivacySettings] Permission check error:', error);
              return true; // Default to allow on error
            }

            return data === true;
          } catch {
            return true;
          }
        },

        canReceiveDmFrom: async (senderId) => {
          if (isLocalDevMode || !supabaseClient) {
            return true; // Allow all in dev mode
          }

          try {
            const { data: { user } } = await supabaseClient.auth.getUser();
            if (!user) return false;

            const { data, error } = await supabaseClient
              .rpc('can_send_dm_to_user', {
                p_sender_id: senderId,
                p_recipient_id: user.id,
              });

            if (error) {
              console.error('[PrivacySettings] Permission check error:', error);
              return true;
            }

            return data === true;
          } catch {
            return true;
          }
        },

        // ==================
        // Reset
        // ==================

        reset: () => {
          set(initialState, false, 'reset');
        },
      }),
      {
        name: 'privacy-settings-storage',
        partialize: (state) => ({
          settings: state.settings,
          lastUpdated: state.lastUpdated,
        }),
      }
    ),
    {
      name: 'PrivacySettingsStore',
      enabled: process.env.NODE_ENV === 'development',
    }
  )
);

// ============================================
// Selector Hooks
// ============================================

export const usePrivacySettings = () =>
  usePrivacySettingsStore((s) => s.settings);

export const usePrivacySettingsLoading = () =>
  usePrivacySettingsStore((s) => s.isLoading);

export const usePrivacySettingsSaving = () =>
  usePrivacySettingsStore((s) => s.isSaving);

export const useCanvasInviteSetting = () =>
  usePrivacySettingsStore((s) => s.settings?.allowCanvasInvites ?? 'everyone');

export const useProfileVisibility = () =>
  usePrivacySettingsStore((s) => s.settings?.profileVisibility ?? 'public');

// ============================================
// Hook for Settings Page
// ============================================

export function usePrivacySettingsPage() {
  const settings = usePrivacySettingsStore((s) => s.settings);
  const isLoading = usePrivacySettingsStore((s) => s.isLoading);
  const isSaving = usePrivacySettingsStore((s) => s.isSaving);
  const error = usePrivacySettingsStore((s) => s.error);
  const loadSettings = usePrivacySettingsStore((s) => s.loadSettings);
  const updateSettings = usePrivacySettingsStore((s) => s.updateSettings);
  const resetToDefaults = usePrivacySettingsStore((s) => s.resetToDefaults);

  return {
    settings,
    isLoading,
    isSaving,
    error,
    loadSettings,
    updateSettings,
    resetToDefaults,
  };
}
