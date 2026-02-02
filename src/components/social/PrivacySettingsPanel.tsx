/**
 * StickerNest v2 - Privacy Settings Panel
 * User privacy controls and preferences
 */

import React, { useState, useEffect, useCallback, CSSProperties, useRef } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { PrivacySettingsService } from '../../services/social/PrivacySettingsService';

// ============================================
// Types
// ============================================

export type AllowDMsOption = 'everyone' | 'followers' | 'following' | 'friends' | 'none';
export type ProfileVisibility = 'public' | 'followers_only' | 'private';
export type CanvasInviteOption = 'everyone' | 'followers' | 'following' | 'friends' | 'none';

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

interface PrivacySettingsPanelProps {
  /** Whether panel is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** Initial settings */
  initialSettings?: Partial<PrivacySettings>;
  /** Called when settings are saved */
  onSave?: (settings: PrivacySettings) => void;
}

// ============================================
// Default Settings
// ============================================

const DEFAULT_SETTINGS: PrivacySettings = {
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

// ============================================
// Option Labels
// ============================================

const DM_OPTIONS: { value: AllowDMsOption; label: string; description: string }[] = [
  { value: 'everyone', label: 'Everyone', description: 'Anyone can message you' },
  { value: 'followers', label: 'Followers', description: 'Only your followers' },
  { value: 'following', label: 'Following', description: 'Only people you follow' },
  { value: 'friends', label: 'Friends', description: 'Only mutual followers' },
  { value: 'none', label: 'Nobody', description: 'Disable DMs completely' },
];

const INVITE_OPTIONS: { value: CanvasInviteOption; label: string; description: string }[] = [
  { value: 'everyone', label: 'Everyone', description: 'Anyone can invite you' },
  { value: 'followers', label: 'Followers', description: 'Only your followers' },
  { value: 'following', label: 'Following', description: 'Only people you follow' },
  { value: 'friends', label: 'Friends', description: 'Only mutual followers' },
  { value: 'none', label: 'Nobody', description: 'Disable invitations' },
];

const VISIBILITY_OPTIONS: { value: ProfileVisibility; label: string; description: string }[] = [
  { value: 'public', label: 'Public', description: 'Anyone can see your profile' },
  { value: 'followers_only', label: 'Followers Only', description: 'Only followers can see details' },
  { value: 'private', label: 'Private', description: 'Only you can see your full profile' },
];

// ============================================
// Component
// ============================================

export const PrivacySettingsPanel: React.FC<PrivacySettingsPanelProps> = ({
  isOpen,
  onClose,
  initialSettings,
  onSave,
}) => {
  const [settings, setSettings] = useState<PrivacySettings>({
    ...DEFAULT_SETTINGS,
    ...initialSettings,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedSection, setExpandedSection] = useState<string | null>('discoverability');

  // Track initial loaded settings for change detection
  const loadedSettingsRef = useRef<PrivacySettings | null>(null);

  // Load settings from API when panel opens
  useEffect(() => {
    if (!isOpen) return;

    const loadSettings = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const fetchedSettings = await PrivacySettingsService.getSettings();
        setSettings(fetchedSettings);
        loadedSettingsRef.current = fetchedSettings;
        setHasChanges(false);
        setSaveSuccess(false);
      } catch (err) {
        console.error('[PrivacySettingsPanel] Failed to load settings:', err);
        setError('Failed to load privacy settings. Please try again.');
        // Fall back to defaults on error
        const defaults = { ...DEFAULT_SETTINGS, ...initialSettings };
        setSettings(defaults);
        loadedSettingsRef.current = defaults;
      } finally {
        setIsLoading(false);
      }
    };

    loadSettings();
  }, [isOpen, initialSettings]);

  // Track changes against loaded settings
  useEffect(() => {
    if (!loadedSettingsRef.current) return;
    const changed = JSON.stringify(settings) !== JSON.stringify(loadedSettingsRef.current);
    setHasChanges(changed);
  }, [settings]);

  // Handle keyboard (Escape to close)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Update setting
  const updateSetting = <K extends keyof PrivacySettings>(
    key: K,
    value: PrivacySettings[K]
  ) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
    setSaveSuccess(false);
    setError(null); // Clear error when user makes changes
  };

  // Handle save
  const handleSave = useCallback(async () => {
    setIsSaving(true);
    setError(null);

    try {
      // Save settings via the PrivacySettingsService
      const savedSettings = await PrivacySettingsService.updateSettings(settings);

      // Update the reference for change detection
      loadedSettingsRef.current = savedSettings;

      // Notify parent component
      onSave?.(savedSettings);

      setSaveSuccess(true);
      setHasChanges(false);

      // Auto-hide success message after 3 seconds
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('[PrivacySettingsPanel] Failed to save privacy settings:', err);
      setError('Failed to save privacy settings. Please try again.');
    } finally {
      setIsSaving(false);
    }
  }, [settings, onSave]);

  // Toggle section
  const toggleSection = (section: string) => {
    setExpandedSection((prev) => (prev === section ? null : section));
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div style={styles.overlay} onClick={onClose} aria-hidden="true" />

      {/* Spinner Animation Keyframes */}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>

      {/* Panel */}
      <div
        style={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-panel-title"
      >
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerLeft}>
            <SNIcon name="shield" size={20} color="#8b5cf6" />
            <h2 id="privacy-panel-title" style={styles.title}>
              Privacy Settings
            </h2>
          </div>
          <SNIconButton
            icon="x"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close"
          />
        </div>

        {/* Success Banner */}
        {saveSuccess && (
          <div style={styles.successBanner}>
            <SNIcon name="check" size={14} color="#22c55e" />
            <span>Settings saved successfully</span>
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div style={styles.errorBanner}>
            <SNIcon name="alertCircle" size={14} color="#ef4444" />
            <span>{error}</span>
            <button
              style={styles.errorDismiss}
              onClick={() => setError(null)}
              aria-label="Dismiss error"
            >
              <SNIcon name="x" size={12} color="#ef4444" />
            </button>
          </div>
        )}

        {/* Content */}
        <div style={styles.content}>
          {/* Loading State */}
          {isLoading ? (
            <div style={styles.loadingContainer}>
              <div style={styles.spinner} />
              <span style={styles.loadingText}>Loading privacy settings...</span>
            </div>
          ) : (
            <>
          {/* Discoverability Section */}
          <div style={styles.section}>
            <button
              style={styles.sectionHeader}
              onClick={() => toggleSection('discoverability')}
            >
              <div style={styles.sectionHeaderLeft}>
                <SNIcon name="search" size={18} color="#8b5cf6" />
                <span style={styles.sectionTitle}>Discoverability</span>
              </div>
              <SNIcon
                name={expandedSection === 'discoverability' ? 'chevronUp' : 'chevronDown'}
                size={18}
                color="#64748b"
              />
            </button>

            {expandedSection === 'discoverability' && (
              <div style={styles.sectionContent}>
                <ToggleSetting
                  label="Search by email"
                  description="Allow others to find you by email address"
                  value={settings.allowSearchByEmail}
                  onChange={(v) => updateSetting('allowSearchByEmail', v)}
                />
                <ToggleSetting
                  label="Search by username"
                  description="Allow others to find you by username"
                  value={settings.allowSearchByUsername}
                  onChange={(v) => updateSetting('allowSearchByUsername', v)}
                />
                <ToggleSetting
                  label="Show in suggestions"
                  description="Appear in user suggestions for others"
                  value={settings.showInSuggestions}
                  onChange={(v) => updateSetting('showInSuggestions', v)}
                />
              </div>
            )}
          </div>

          {/* Profile Visibility Section */}
          <div style={styles.section}>
            <button
              style={styles.sectionHeader}
              onClick={() => toggleSection('visibility')}
            >
              <div style={styles.sectionHeaderLeft}>
                <SNIcon name="eye" size={18} color="#8b5cf6" />
                <span style={styles.sectionTitle}>Profile Visibility</span>
              </div>
              <SNIcon
                name={expandedSection === 'visibility' ? 'chevronUp' : 'chevronDown'}
                size={18}
                color="#64748b"
              />
            </button>

            {expandedSection === 'visibility' && (
              <div style={styles.sectionContent}>
                <SelectSetting
                  label="Who can see your profile"
                  options={VISIBILITY_OPTIONS}
                  value={settings.profileVisibility}
                  onChange={(v) => updateSetting('profileVisibility', v as ProfileVisibility)}
                />
                <ToggleSetting
                  label="Show activity status"
                  description="Display when you're online"
                  value={settings.showActivityStatus}
                  onChange={(v) => updateSetting('showActivityStatus', v)}
                />
                <ToggleSetting
                  label="Show canvas count"
                  description="Display number of canvases on profile"
                  value={settings.showCanvasCount}
                  onChange={(v) => updateSetting('showCanvasCount', v)}
                />
                <ToggleSetting
                  label="Show follower count"
                  description="Display follower/following counts"
                  value={settings.showFollowerCount}
                  onChange={(v) => updateSetting('showFollowerCount', v)}
                />
              </div>
            )}
          </div>

          {/* Interactions Section */}
          <div style={styles.section}>
            <button
              style={styles.sectionHeader}
              onClick={() => toggleSection('interactions')}
            >
              <div style={styles.sectionHeaderLeft}>
                <SNIcon name="messageCircle" size={18} color="#8b5cf6" />
                <span style={styles.sectionTitle}>Interactions</span>
              </div>
              <SNIcon
                name={expandedSection === 'interactions' ? 'chevronUp' : 'chevronDown'}
                size={18}
                color="#64748b"
              />
            </button>

            {expandedSection === 'interactions' && (
              <div style={styles.sectionContent}>
                <SelectSetting
                  label="Who can message you"
                  options={DM_OPTIONS}
                  value={settings.allowDMs}
                  onChange={(v) => updateSetting('allowDMs', v as AllowDMsOption)}
                />
                <SelectSetting
                  label="Who can invite you to canvases"
                  options={INVITE_OPTIONS}
                  value={settings.allowCanvasInvites}
                  onChange={(v) => updateSetting('allowCanvasInvites', v as CanvasInviteOption)}
                />
                <ToggleSetting
                  label="Allow follow requests"
                  description="Let others request to follow you"
                  value={settings.allowFollowRequests}
                  onChange={(v) => updateSetting('allowFollowRequests', v)}
                />
              </div>
            )}
          </div>
          </>
          )}
        </div>

        {/* Footer */}
        <div style={styles.footer}>
          <SNButton variant="ghost" onClick={onClose} disabled={isSaving || isLoading}>
            Cancel
          </SNButton>
          <SNButton
            variant="primary"
            onClick={handleSave}
            disabled={isSaving || isLoading || !hasChanges}
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </SNButton>
        </div>
      </div>
    </>
  );
};

// ============================================
// Sub-components
// ============================================

interface ToggleSettingProps {
  label: string;
  description: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

const ToggleSetting: React.FC<ToggleSettingProps> = ({
  label,
  description,
  value,
  onChange,
}) => (
  <div style={styles.settingItem}>
    <div style={styles.settingInfo}>
      <span style={styles.settingLabel}>{label}</span>
      <span style={styles.settingDescription}>{description}</span>
    </div>
    <button
      role="switch"
      aria-checked={value}
      onClick={() => onChange(!value)}
      style={{
        ...styles.toggle,
        ...(value ? styles.toggleOn : {}),
      }}
    >
      <span
        style={{
          ...styles.toggleHandle,
          ...(value ? styles.toggleHandleOn : {}),
        }}
      />
    </button>
  </div>
);

interface SelectSettingProps<T extends string> {
  label: string;
  options: { value: T; label: string; description: string }[];
  value: T;
  onChange: (value: T) => void;
}

function SelectSetting<T extends string>({
  label,
  options,
  value,
  onChange,
}: SelectSettingProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedOption = options.find((o) => o.value === value);

  return (
    <div style={styles.settingItem}>
      <div style={styles.settingInfo}>
        <span style={styles.settingLabel}>{label}</span>
        <span style={styles.settingDescription}>{selectedOption?.description}</span>
      </div>
      <div style={styles.selectContainer}>
        <button
          style={styles.selectButton}
          onClick={() => setIsOpen(!isOpen)}
        >
          {selectedOption?.label}
          <SNIcon name="chevronDown" size={14} color="#64748b" />
        </button>
        {isOpen && (
          <div style={styles.selectDropdown}>
            {options.map((option) => (
              <button
                key={option.value}
                style={{
                  ...styles.selectOption,
                  ...(option.value === value ? styles.selectOptionActive : {}),
                }}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
              >
                <span style={styles.selectOptionLabel}>{option.label}</span>
                {option.value === value && (
                  <SNIcon name="check" size={14} color="#8b5cf6" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================
// Styles
// ============================================

const styles: Record<string, CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.7)',
    zIndex: 9998,
  },
  panel: {
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '90%',
    maxWidth: 480,
    maxHeight: '85vh',
    background: 'rgba(30, 30, 46, 0.98)',
    backdropFilter: 'blur(20px)',
    borderRadius: 16,
    border: '1px solid rgba(139, 92, 246, 0.2)',
    display: 'flex',
    flexDirection: 'column',
    zIndex: 9999,
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '20px 24px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: 0,
  },
  successBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 24px',
    background: 'rgba(34, 197, 94, 0.1)',
    color: '#22c55e',
    fontSize: 13,
  },
  errorBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 24px',
    background: 'rgba(239, 68, 68, 0.1)',
    color: '#ef4444',
    fontSize: 13,
  },
  errorDismiss: {
    marginLeft: 'auto',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    padding: 4,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
  },
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '48px 24px',
    gap: 16,
  },
  spinner: {
    width: 32,
    height: 32,
    border: '3px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: '#8b5cf6',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: '8px 0',
  },
  section: {
    borderBottom: '1px solid rgba(139, 92, 246, 0.05)',
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    padding: '16px 24px',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'inherit',
  },
  sectionHeaderLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: 600,
    color: '#f1f5f9',
  },
  sectionContent: {
    padding: '0 24px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  settingItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  settingInfo: {
    flex: 1,
    minWidth: 0,
  },
  settingLabel: {
    display: 'block',
    fontSize: 14,
    fontWeight: 500,
    color: '#f1f5f9',
  },
  settingDescription: {
    display: 'block',
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  toggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    background: 'rgba(100, 116, 139, 0.3)',
    border: 'none',
    cursor: 'pointer',
    position: 'relative',
    transition: 'background 0.2s',
    flexShrink: 0,
  },
  toggleOn: {
    background: '#8b5cf6',
  },
  toggleHandle: {
    position: 'absolute',
    top: 2,
    left: 2,
    width: 20,
    height: 20,
    borderRadius: '50%',
    background: '#fff',
    transition: 'transform 0.2s',
  },
  toggleHandleOn: {
    transform: 'translateX(20px)',
  },
  selectContainer: {
    position: 'relative',
    flexShrink: 0,
  },
  selectButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 12px',
    background: 'rgba(15, 15, 25, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
    color: '#f1f5f9',
    fontSize: 13,
    cursor: 'pointer',
  },
  selectDropdown: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: 4,
    minWidth: 160,
    background: 'rgba(20, 20, 35, 0.98)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 10,
    padding: 4,
    zIndex: 10,
  },
  selectOption: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    padding: '10px 12px',
    background: 'none',
    border: 'none',
    borderRadius: 6,
    color: '#f1f5f9',
    fontSize: 13,
    cursor: 'pointer',
    textAlign: 'left',
  },
  selectOptionActive: {
    background: 'rgba(139, 92, 246, 0.1)',
  },
  selectOptionLabel: {
    display: 'block',
  },
  footer: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 12,
    padding: '16px 24px',
    borderTop: '1px solid rgba(139, 92, 246, 0.1)',
  },
};

export default PrivacySettingsPanel;
