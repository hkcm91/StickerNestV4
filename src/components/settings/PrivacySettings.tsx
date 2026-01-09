/**
 * StickerNest v2 - Privacy Settings Component
 * Allows users to configure their privacy preferences
 */

import React, { useEffect } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { usePrivacySettingsPage, type PrivacySettings as PrivacySettingsType } from '../../state/usePrivacySettingsStore';

// ============================================
// Types
// ============================================

interface PrivacySettingsProps {
  /** Callback when settings are saved */
  onSave?: () => void;
  /** Show as compact inline form */
  compact?: boolean;
}

type PermissionLevel = 'everyone' | 'friends' | 'followers' | 'following' | 'none';
type ProfileVisibility = 'public' | 'followers_only' | 'private';

// ============================================
// Component
// ============================================

export const PrivacySettings: React.FC<PrivacySettingsProps> = ({
  onSave,
  compact = false,
}) => {
  const {
    settings,
    isLoading,
    isSaving,
    error,
    loadSettings,
    updateSettings,
    resetToDefaults,
  } = usePrivacySettingsPage();

  // Load settings on mount
  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // Handle toggle change
  const handleToggle = async (key: keyof Omit<PrivacySettingsType, 'userId'>, value: boolean) => {
    await updateSettings({ [key]: value });
    onSave?.();
  };

  // Handle select change
  const handleSelect = async (
    key: 'allowCanvasInvites' | 'allowDms' | 'profileVisibility',
    value: PermissionLevel | ProfileVisibility
  ) => {
    await updateSettings({ [key]: value });
    onSave?.();
  };

  // Handle reset
  const handleReset = async () => {
    await resetToDefaults();
    onSave?.();
  };

  if (isLoading) {
    return (
      <div style={styles.loading}>
        <div style={styles.spinner} />
        <span>Loading privacy settings...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div style={styles.error}>
        <SNIcon name="alertCircle" size={24} color="#ef4444" />
        <span>{error}</span>
        <SNButton variant="ghost" size="sm" onClick={loadSettings}>
          Retry
        </SNButton>
      </div>
    );
  }

  if (!settings) {
    return null;
  }

  return (
    <div style={compact ? styles.containerCompact : styles.container}>
      {/* Header */}
      {!compact && (
        <div style={styles.header}>
          <h2 style={styles.title}>Privacy Settings</h2>
          <p style={styles.description}>
            Control who can find you, follow you, and invite you to canvases
          </p>
        </div>
      )}

      {/* Profile Visibility Section */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>
          <SNIcon name="eye" size={16} color="#8b5cf6" />
          Profile Visibility
        </h3>

        <div style={styles.selectGroup}>
          <label style={styles.selectLabel}>Who can see your profile</label>
          <select
            value={settings.profileVisibility}
            onChange={(e) => handleSelect('profileVisibility', e.target.value as ProfileVisibility)}
            style={styles.select}
            disabled={isSaving}
          >
            <option value="public">Everyone</option>
            <option value="followers_only">People you follow</option>
            <option value="private">Only you</option>
          </select>
        </div>

        <div style={styles.toggleGroup}>
          <ToggleRow
            label="Show follower count"
            description="Display how many followers you have on your profile"
            checked={settings.showFollowerCount}
            onChange={(v) => handleToggle('showFollowerCount', v)}
            disabled={isSaving}
          />
          <ToggleRow
            label="Show canvas count"
            description="Display how many public canvases you have"
            checked={settings.showCanvasCount}
            onChange={(v) => handleToggle('showCanvasCount', v)}
            disabled={isSaving}
          />
          <ToggleRow
            label="Show activity status"
            description="Let others see when you're online"
            checked={settings.showActivityStatus}
            onChange={(v) => handleToggle('showActivityStatus', v)}
            disabled={isSaving}
          />
        </div>
      </div>

      {/* Discovery Section */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>
          <SNIcon name="search" size={16} color="#8b5cf6" />
          Discoverability
        </h3>

        <div style={styles.toggleGroup}>
          <ToggleRow
            label="Allow search by username"
            description="Let others find you by searching your username"
            checked={settings.allowSearchByUsername}
            onChange={(v) => handleToggle('allowSearchByUsername', v)}
            disabled={isSaving}
          />
          <ToggleRow
            label="Allow search by email"
            description="Let others find you by searching your email address"
            checked={settings.allowSearchByEmail}
            onChange={(v) => handleToggle('allowSearchByEmail', v)}
            disabled={isSaving}
          />
          <ToggleRow
            label="Show in suggestions"
            description="Appear in 'People you may know' suggestions"
            checked={settings.showInSuggestions}
            onChange={(v) => handleToggle('showInSuggestions', v)}
            disabled={isSaving}
          />
        </div>
      </div>

      {/* Interactions Section */}
      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>
          <SNIcon name="users" size={16} color="#8b5cf6" />
          Interactions
        </h3>

        <div style={styles.toggleGroup}>
          <ToggleRow
            label="Allow follow requests"
            description="Let anyone follow you without approval"
            checked={settings.allowFollowRequests}
            onChange={(v) => handleToggle('allowFollowRequests', v)}
            disabled={isSaving}
          />
        </div>

        <div style={styles.selectGroup}>
          <label style={styles.selectLabel}>Who can invite you to canvases</label>
          <select
            value={settings.allowCanvasInvites}
            onChange={(e) => handleSelect('allowCanvasInvites', e.target.value as PermissionLevel)}
            style={styles.select}
            disabled={isSaving}
          >
            <option value="everyone">Everyone</option>
            <option value="friends">Friends only (mutual follows)</option>
            <option value="followers">People you follow</option>
            <option value="following">People who follow you</option>
            <option value="none">No one</option>
          </select>
        </div>

        <div style={styles.selectGroup}>
          <label style={styles.selectLabel}>Who can send you direct messages</label>
          <select
            value={settings.allowDms}
            onChange={(e) => handleSelect('allowDms', e.target.value as PermissionLevel)}
            style={styles.select}
            disabled={isSaving}
          >
            <option value="everyone">Everyone</option>
            <option value="friends">Friends only (mutual follows)</option>
            <option value="followers">People you follow</option>
            <option value="following">People who follow you</option>
            <option value="none">No one</option>
          </select>
        </div>
      </div>

      {/* Reset Section */}
      {!compact && (
        <div style={styles.footer}>
          <SNButton
            variant="ghost"
            onClick={handleReset}
            disabled={isSaving}
          >
            Reset to Defaults
          </SNButton>

          {isSaving && (
            <span style={styles.savingText}>
              <div style={styles.spinnerSmall} />
              Saving...
            </span>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================
// Toggle Row Sub-component
// ============================================

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  label,
  description,
  checked,
  onChange,
  disabled,
}) => {
  return (
    <div style={styles.toggleRow}>
      <div style={styles.toggleInfo}>
        <span style={styles.toggleLabel}>{label}</span>
        <span style={styles.toggleDescription}>{description}</span>
      </div>
      <button
        style={{
          ...styles.toggle,
          ...(checked ? styles.toggleOn : styles.toggleOff),
          ...(disabled ? styles.toggleDisabled : {}),
        }}
        onClick={() => !disabled && onChange(!checked)}
        disabled={disabled}
        role="switch"
        aria-checked={checked}
      >
        <div
          style={{
            ...styles.toggleHandle,
            ...(checked ? styles.toggleHandleOn : styles.toggleHandleOff),
          }}
        />
      </button>
    </div>
  );
};

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
    padding: 24,
    maxWidth: 600,
  },
  containerCompact: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  header: {
    marginBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: 0,
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#94a3b8',
    margin: 0,
  },
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    padding: 20,
    background: 'rgba(15, 15, 25, 0.4)',
    borderRadius: 12,
    border: '1px solid rgba(139, 92, 246, 0.1)',
  },
  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 16,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: 0,
  },
  toggleGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  toggleRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    padding: 12,
    background: 'rgba(15, 15, 25, 0.3)',
    borderRadius: 8,
  },
  toggleInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    flex: 1,
    minWidth: 0,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: 500,
    color: '#f1f5f9',
  },
  toggleDescription: {
    fontSize: 12,
    color: '#64748b',
  },
  toggle: {
    width: 48,
    height: 26,
    borderRadius: 13,
    border: 'none',
    cursor: 'pointer',
    transition: 'all 0.2s',
    position: 'relative',
    flexShrink: 0,
  },
  toggleOn: {
    background: '#8b5cf6',
  },
  toggleOff: {
    background: 'rgba(100, 116, 139, 0.4)',
  },
  toggleDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
  toggleHandle: {
    position: 'absolute',
    top: 3,
    width: 20,
    height: 20,
    borderRadius: '50%',
    background: '#fff',
    transition: 'all 0.2s',
    boxShadow: '0 2px 4px rgba(0, 0, 0, 0.2)',
  },
  toggleHandleOn: {
    left: 25,
  },
  toggleHandleOff: {
    left: 3,
  },
  selectGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  selectLabel: {
    fontSize: 13,
    fontWeight: 500,
    color: '#94a3b8',
  },
  select: {
    padding: '10px 12px',
    background: 'rgba(15, 15, 25, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
    color: '#f1f5f9',
    fontSize: 14,
    outline: 'none',
    cursor: 'pointer',
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
  },
  savingText: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    color: '#64748b',
  },
  loading: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 48,
    color: '#64748b',
    fontSize: 14,
  },
  error: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 48,
    color: '#ef4444',
    fontSize: 14,
    textAlign: 'center',
  },
  spinner: {
    width: 32,
    height: 32,
    border: '3px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: '#8b5cf6',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  spinnerSmall: {
    width: 14,
    height: 14,
    border: '2px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: '#8b5cf6',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
};

// Add keyframe animation
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;
if (!document.querySelector('[data-privacy-settings-styles]')) {
  styleSheet.setAttribute('data-privacy-settings-styles', '');
  document.head.appendChild(styleSheet);
}

export default PrivacySettings;
