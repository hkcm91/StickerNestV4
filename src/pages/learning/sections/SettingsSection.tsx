/**
 * SettingsSection - Learning Dashboard Settings
 *
 * Provides toggles to enable/disable AI learning features.
 */

import React from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { learningStyles } from '../learningStyles';

interface LearningSettings {
  selfRefineEnabled: boolean;
  feedbackEnabled: boolean;
  practiceEnabled: boolean;
  autoImprove: boolean;
  collectAnonymousData: boolean;
}

interface SettingsSectionProps {
  settings: LearningSettings;
  onSettingChange: (key: keyof LearningSettings, value: boolean) => void;
  isLoading?: boolean;
}

interface ToggleProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
}

function Toggle({ enabled, onChange }: ToggleProps) {
  return (
    <div
      onClick={() => onChange(!enabled)}
      style={{
        ...learningStyles.toggle,
        ...(enabled ? learningStyles.toggleActive : {}),
      }}
    >
      <div
        style={{
          ...learningStyles.toggleKnob,
          ...(enabled ? learningStyles.toggleKnobActive : {}),
        }}
      />
    </div>
  );
}

export function SettingsSection({
  settings,
  onSettingChange,
  isLoading = false,
}: SettingsSectionProps) {
  const settingsConfig = [
    {
      key: 'selfRefineEnabled' as const,
      label: 'Self-Refinement',
      description: 'AI automatically improves based on patterns in your usage.',
      icon: 'sparkles' as const,
    },
    {
      key: 'feedbackEnabled' as const,
      label: 'Feedback Collection',
      description: 'Collect ratings and comments to guide AI improvements.',
      icon: 'star' as const,
    },
    {
      key: 'practiceEnabled' as const,
      label: 'Practice Mode',
      description: 'AI practices on sample tasks to improve proficiency.',
      icon: 'widget' as const,
    },
    {
      key: 'autoImprove' as const,
      label: 'Auto-Improvement',
      description: 'Automatically apply learned improvements without review.',
      icon: 'refresh' as const,
    },
    {
      key: 'collectAnonymousData' as const,
      label: 'Anonymous Analytics',
      description: 'Share anonymized usage data to improve the global AI model.',
      icon: 'globe' as const,
    },
  ];

  if (isLoading) {
    return (
      <div style={learningStyles.panel}>
        <h2 style={learningStyles.panelTitle}>Settings</h2>
        <p style={learningStyles.panelDescription}>Loading settings...</p>
      </div>
    );
  }

  return (
    <div style={learningStyles.panel}>
      <h2 style={learningStyles.panelTitle}>Settings</h2>
      <p style={learningStyles.panelDescription}>
        Configure AI learning behavior and data collection preferences.
      </p>

      {/* Learning Features */}
      <div style={learningStyles.section}>
        <h3 style={learningStyles.sectionTitle}>
          <SNIcon name="settings" size="sm" />
          Learning Features
        </h3>

        {settingsConfig.slice(0, 3).map(({ key, label, description, icon }) => (
          <div key={key} style={learningStyles.toggleRow}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: settings[key] ? 'rgba(16, 185, 129, 0.2)' : 'rgba(30, 30, 46, 0.6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: settings[key] ? '#10b981' : '#64748b',
              }}>
                <SNIcon name={icon} size="sm" />
              </div>
              <div style={learningStyles.toggleInfo}>
                <span style={learningStyles.toggleLabel}>{label}</span>
                <span style={learningStyles.toggleDescription}>{description}</span>
              </div>
            </div>
            <Toggle
              enabled={settings[key]}
              onChange={(value) => onSettingChange(key, value)}
            />
          </div>
        ))}
      </div>

      {/* Advanced Settings */}
      <div style={{ ...learningStyles.section, borderBottom: 'none' }}>
        <h3 style={learningStyles.sectionTitle}>
          <SNIcon name="settings" size="sm" />
          Advanced
        </h3>

        {settingsConfig.slice(3).map(({ key, label, description, icon }) => (
          <div key={key} style={learningStyles.toggleRow}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: settings[key] ? 'rgba(16, 185, 129, 0.2)' : 'rgba(30, 30, 46, 0.6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: settings[key] ? '#10b981' : '#64748b',
              }}>
                <SNIcon name={icon} size="sm" />
              </div>
              <div style={learningStyles.toggleInfo}>
                <span style={learningStyles.toggleLabel}>{label}</span>
                <span style={learningStyles.toggleDescription}>{description}</span>
              </div>
            </div>
            <Toggle
              enabled={settings[key]}
              onChange={(value) => onSettingChange(key, value)}
            />
          </div>
        ))}
      </div>

      {/* Warning for disabled features */}
      {(!settings.selfRefineEnabled && !settings.feedbackEnabled && !settings.practiceEnabled) && (
        <div style={{
          padding: '16px 20px',
          background: 'rgba(251, 146, 60, 0.1)',
          borderRadius: 8,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          color: '#fb923c',
          fontSize: 13,
        }}>
          <SNIcon name="warning" size="sm" />
          <span>
            All learning features are disabled. The AI will not improve over time.
          </span>
        </div>
      )}
    </div>
  );
}

export default SettingsSection;
