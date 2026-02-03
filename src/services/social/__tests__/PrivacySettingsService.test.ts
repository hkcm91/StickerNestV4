/**
 * PrivacySettingsService Tests
 *
 * Tests for privacy settings operations: getting settings, updating settings,
 * resetting to defaults, and utility functions.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { PrivacySettingsService, type PrivacySettings } from '../PrivacySettingsService';

// Mock user for authentication
const mockUser = {
  id: 'test-user-123',
  email: 'test@example.com',
};

// Mock privacy settings row from database
const mockDbRow = {
  id: 'settings-1',
  user_id: mockUser.id,
  allow_search_by_email: true,
  allow_search_by_username: true,
  show_in_suggestions: true,
  allow_canvas_invites: 'everyone' as const,
  allow_follow_requests: true,
  allow_dms: 'everyone' as const,
  profile_visibility: 'public' as const,
  show_activity_status: true,
  show_canvas_count: true,
  show_follower_count: true,
  created_at: '2024-01-01T00:00:00Z',
  updated_at: '2024-01-15T10:00:00Z',
};

// Default privacy settings
const defaultSettings: PrivacySettings = {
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

// Custom privacy settings for testing
const customSettings: PrivacySettings = {
  allowSearchByEmail: false,
  allowSearchByUsername: true,
  showInSuggestions: false,
  allowCanvasInvites: 'friends',
  allowFollowRequests: true,
  allowDMs: 'followers',
  profileVisibility: 'followers_only',
  showActivityStatus: false,
  showCanvasCount: true,
  showFollowerCount: false,
};

// Create mock Supabase client
const createMockSupabaseClient = () => ({
  auth: {
    getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }),
  },
  from: vi.fn(() => ({
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
  })),
});

let mockSupabaseClient: ReturnType<typeof createMockSupabaseClient> | null =
  createMockSupabaseClient();

// Mock supabaseClient module
vi.mock('../../supabaseClient', () => ({
  get supabaseClient() {
    return mockSupabaseClient;
  },
  isLocalDevMode: false,
}));

describe('PrivacySettingsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseClient = createMockSupabaseClient();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ==========================================
  // getSettings
  // ==========================================
  describe('getSettings', () => {
    it('should fetch user privacy settings successfully', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: mockDbRow,
          error: null,
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const result = await PrivacySettingsService.getSettings();

      expect(result.allowSearchByEmail).toBe(true);
      expect(result.allowSearchByUsername).toBe(true);
      expect(result.profileVisibility).toBe('public');
      expect(result.allowDMs).toBe('everyone');
    });

    it('should return default settings when no settings found (PGRST116)', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { code: 'PGRST116', message: 'No rows returned' },
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const result = await PrivacySettingsService.getSettings();

      expect(result).toEqual(defaultSettings);
    });

    it('should throw error when not authenticated', async () => {
      mockSupabaseClient!.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      await expect(PrivacySettingsService.getSettings()).rejects.toThrow('Not authenticated');
    });

    it('should throw error on database error (non-PGRST116)', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { code: 'DATABASE_ERROR', message: 'Connection failed' },
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      await expect(PrivacySettingsService.getSettings()).rejects.toMatchObject({
        code: 'DATABASE_ERROR',
      });
    });

    it('should throw error when Supabase is not configured', async () => {
      mockSupabaseClient = null;

      // Need to re-import to get the null client
      vi.resetModules();
      vi.doMock('../../supabaseClient', () => ({
        supabaseClient: null,
        isLocalDevMode: false,
      }));

      const { PrivacySettingsService: Service } = await import('../PrivacySettingsService');

      await expect(Service.getSettings()).rejects.toThrow('Supabase not configured');
    });

    it('should transform database row to camelCase correctly', async () => {
      const customDbRow = {
        ...mockDbRow,
        allow_search_by_email: false,
        allow_dms: 'friends' as const,
        profile_visibility: 'private' as const,
        show_activity_status: false,
      };

      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: customDbRow,
          error: null,
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const result = await PrivacySettingsService.getSettings();

      expect(result.allowSearchByEmail).toBe(false);
      expect(result.allowDMs).toBe('friends');
      expect(result.profileVisibility).toBe('private');
      expect(result.showActivityStatus).toBe(false);
    });
  });

  // ==========================================
  // updateSettings
  // ==========================================
  describe('updateSettings', () => {
    it('should update privacy settings successfully', async () => {
      const updatedDbRow = {
        ...mockDbRow,
        allow_dms: 'friends' as const,
        profile_visibility: 'followers_only' as const,
      };

      const mockFrom = vi.fn(() => ({
        upsert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: updatedDbRow,
          error: null,
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const newSettings: PrivacySettings = {
        ...defaultSettings,
        allowDMs: 'friends',
        profileVisibility: 'followers_only',
      };

      const result = await PrivacySettingsService.updateSettings(newSettings);

      expect(result.allowDMs).toBe('friends');
      expect(result.profileVisibility).toBe('followers_only');
      expect(mockFrom).toHaveBeenCalledWith('privacy_settings');
    });

    it('should throw error when not authenticated', async () => {
      mockSupabaseClient!.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      await expect(PrivacySettingsService.updateSettings(defaultSettings)).rejects.toThrow(
        'Not authenticated'
      );
    });

    it('should throw error on database error', async () => {
      const mockFrom = vi.fn(() => ({
        upsert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Constraint violation', code: 'CONSTRAINT_ERROR' },
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      await expect(PrivacySettingsService.updateSettings(defaultSettings)).rejects.toMatchObject({
        code: 'CONSTRAINT_ERROR',
      });
    });

    it('should include user_id and updated_at in upsert', async () => {
      let capturedUpsertData: any = null;

      const mockUpsert = vi.fn().mockImplementation((data: any) => {
        capturedUpsertData = data;
        return {
          select: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: mockDbRow,
            error: null,
          }),
        };
      });

      const mockFrom = vi.fn(() => ({
        upsert: mockUpsert,
      }));

      mockSupabaseClient!.from = mockFrom;

      await PrivacySettingsService.updateSettings(defaultSettings);

      expect(capturedUpsertData).toHaveProperty('user_id', mockUser.id);
      expect(capturedUpsertData).toHaveProperty('updated_at');
    });

    it('should transform camelCase to snake_case correctly', async () => {
      let capturedUpsertData: any = null;

      const mockUpsert = vi.fn().mockImplementation((data: any) => {
        capturedUpsertData = data;
        return {
          select: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: mockDbRow,
            error: null,
          }),
        };
      });

      const mockFrom = vi.fn(() => ({
        upsert: mockUpsert,
      }));

      mockSupabaseClient!.from = mockFrom;

      await PrivacySettingsService.updateSettings(customSettings);

      expect(capturedUpsertData.allow_search_by_email).toBe(false);
      expect(capturedUpsertData.allow_canvas_invites).toBe('friends');
      expect(capturedUpsertData.profile_visibility).toBe('followers_only');
      expect(capturedUpsertData.show_activity_status).toBe(false);
    });

    it('should throw error when Supabase is not configured', async () => {
      mockSupabaseClient = null;

      vi.resetModules();
      vi.doMock('../../supabaseClient', () => ({
        supabaseClient: null,
        isLocalDevMode: false,
      }));

      const { PrivacySettingsService: Service } = await import('../PrivacySettingsService');

      await expect(Service.updateSettings(defaultSettings)).rejects.toThrow(
        'Supabase not configured'
      );
    });
  });

  // ==========================================
  // resetToDefaults
  // ==========================================
  describe('resetToDefaults', () => {
    it('should reset settings to defaults', async () => {
      const mockFrom = vi.fn(() => ({
        upsert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: mockDbRow,
          error: null,
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const result = await PrivacySettingsService.resetToDefaults();

      expect(result).toEqual(defaultSettings);
    });

    it('should call updateSettings with default values', async () => {
      let capturedSettings: any = null;

      const mockUpsert = vi.fn().mockImplementation((data: any) => {
        capturedSettings = data;
        return {
          select: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: mockDbRow,
            error: null,
          }),
        };
      });

      const mockFrom = vi.fn(() => ({
        upsert: mockUpsert,
      }));

      mockSupabaseClient!.from = mockFrom;

      await PrivacySettingsService.resetToDefaults();

      expect(capturedSettings.allow_search_by_email).toBe(true);
      expect(capturedSettings.allow_dms).toBe('everyone');
      expect(capturedSettings.profile_visibility).toBe('public');
    });
  });

  // ==========================================
  // getDefaultSettings
  // ==========================================
  describe('getDefaultSettings', () => {
    it('should return default privacy settings', () => {
      const result = PrivacySettingsService.getDefaultSettings();

      expect(result).toEqual(defaultSettings);
    });

    it('should return a copy, not the original object', () => {
      const result1 = PrivacySettingsService.getDefaultSettings();
      const result2 = PrivacySettingsService.getDefaultSettings();

      expect(result1).toEqual(result2);
      expect(result1).not.toBe(result2); // Different object references
    });
  });

  // ==========================================
  // hasCustomSettings
  // ==========================================
  describe('hasCustomSettings', () => {
    it('should return false for default settings', () => {
      const result = PrivacySettingsService.hasCustomSettings(defaultSettings);

      expect(result).toBe(false);
    });

    it('should return true when any setting differs from default', () => {
      const customized: PrivacySettings = {
        ...defaultSettings,
        allowDMs: 'friends',
      };

      const result = PrivacySettingsService.hasCustomSettings(customized);

      expect(result).toBe(true);
    });

    it('should return true for completely custom settings', () => {
      const result = PrivacySettingsService.hasCustomSettings(customSettings);

      expect(result).toBe(true);
    });

    it('should handle all fields correctly', () => {
      // Test each field individually
      const fields: (keyof PrivacySettings)[] = [
        'allowSearchByEmail',
        'allowSearchByUsername',
        'showInSuggestions',
        'allowFollowRequests',
        'showActivityStatus',
        'showCanvasCount',
        'showFollowerCount',
      ];

      fields.forEach((field) => {
        const settings: PrivacySettings = {
          ...defaultSettings,
          [field]: !defaultSettings[field],
        };
        expect(PrivacySettingsService.hasCustomSettings(settings)).toBe(true);
      });
    });

    it('should detect changes in enum fields', () => {
      const testCases = [
        { field: 'allowDMs', value: 'none' },
        { field: 'allowCanvasInvites', value: 'following' },
        { field: 'profileVisibility', value: 'private' },
      ];

      testCases.forEach(({ field, value }) => {
        const settings: PrivacySettings = {
          ...defaultSettings,
          [field]: value,
        };
        expect(PrivacySettingsService.hasCustomSettings(settings)).toBe(true);
      });
    });
  });
});

// ==========================================
// Local Dev Mode Tests
// ==========================================
describe('PrivacySettingsService (Local Dev Mode)', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('should return default settings in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { PrivacySettingsService: LocalService } = await import('../PrivacySettingsService');
    const result = await LocalService.getSettings();

    expect(result).toEqual(defaultSettings);
  });

  it('should simulate save in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { PrivacySettingsService: LocalService } = await import('../PrivacySettingsService');
    const result = await LocalService.updateSettings(customSettings);

    expect(result).toEqual(customSettings);
  });

  it('should add delay for realistic UX in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { PrivacySettingsService: LocalService } = await import('../PrivacySettingsService');

    const start = Date.now();
    await LocalService.getSettings();
    const elapsed = Date.now() - start;

    // Should have some delay (at least 100ms to account for test variance)
    expect(elapsed).toBeGreaterThanOrEqual(100);
  });
});

// ==========================================
// Edge Cases and Validation
// ==========================================
describe('PrivacySettingsService Edge Cases', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseClient = createMockSupabaseClient();
  });

  it('should handle all profileVisibility options', async () => {
    const visibilityOptions: Array<'public' | 'followers_only' | 'private'> = [
      'public',
      'followers_only',
      'private',
    ];

    for (const visibility of visibilityOptions) {
      const dbRow = {
        ...mockDbRow,
        profile_visibility: visibility,
      };

      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: dbRow,
          error: null,
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const result = await PrivacySettingsService.getSettings();
      expect(result.profileVisibility).toBe(visibility);
    }
  });

  it('should handle all allowDMs options', async () => {
    const dmsOptions: Array<'everyone' | 'followers' | 'following' | 'friends' | 'none'> = [
      'everyone',
      'followers',
      'following',
      'friends',
      'none',
    ];

    for (const allowDMs of dmsOptions) {
      const dbRow = {
        ...mockDbRow,
        allow_dms: allowDMs,
      };

      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: dbRow,
          error: null,
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const result = await PrivacySettingsService.getSettings();
      expect(result.allowDMs).toBe(allowDMs);
    }
  });

  it('should handle all allowCanvasInvites options', async () => {
    const inviteOptions: Array<'everyone' | 'followers' | 'following' | 'friends' | 'none'> = [
      'everyone',
      'followers',
      'following',
      'friends',
      'none',
    ];

    for (const allowCanvasInvites of inviteOptions) {
      const dbRow = {
        ...mockDbRow,
        allow_canvas_invites: allowCanvasInvites,
      };

      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: dbRow,
          error: null,
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const result = await PrivacySettingsService.getSettings();
      expect(result.allowCanvasInvites).toBe(allowCanvasInvites);
    }
  });
});
