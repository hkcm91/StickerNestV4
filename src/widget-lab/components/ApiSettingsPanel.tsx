/**
 * API Settings Panel
 * Inline settings panel for configuring AI provider API keys
 */

import React, { useState, useEffect } from 'react';
import { theme } from '../theme';
import {
  useSecureApiKeyStore,
  type SecureAIProvider,
  type KeyStatus,
} from '../../state/useSecureApiKeyStore';

const PROVIDERS: { id: SecureAIProvider; name: string; placeholder: string }[] = [
  { id: 'anthropic', name: 'Anthropic (Claude)', placeholder: 'sk-ant-...' },
  { id: 'openai', name: 'OpenAI (GPT)', placeholder: 'sk-...' },
  { id: 'replicate', name: 'Replicate (Llama)', placeholder: 'r8_...' },
];

const STATUS_COLORS: Record<KeyStatus, string> = {
  valid: '#22c55e',
  invalid: '#ef4444',
  missing: '#64748b',
  validating: '#f59e0b',
};

const STATUS_LABELS: Record<KeyStatus, string> = {
  valid: 'Valid',
  invalid: 'Invalid',
  missing: 'Not set',
  validating: 'Checking...',
};

export interface ApiSettingsPanelProps {
  onClose?: () => void;
}

export const ApiSettingsPanel: React.FC<ApiSettingsPanelProps> = ({ onClose }) => {
  const {
    keyStatus,
    hasKey,
    setApiKey,
    removeApiKey,
    validateKey,
    isEncryptionSupported,
  } = useSecureApiKeyStore();

  const [inputValues, setInputValues] = useState<Record<SecureAIProvider, string>>({
    anthropic: '',
    openai: '',
    replicate: '',
  });
  const [showKeys, setShowKeys] = useState<Record<SecureAIProvider, boolean>>({
    anthropic: false,
    openai: false,
    replicate: false,
  });
  const [saving, setSaving] = useState<SecureAIProvider | null>(null);

  const encryptionSupported = isEncryptionSupported();

  const handleSaveKey = async (provider: SecureAIProvider) => {
    const value = inputValues[provider].trim();
    if (!value) return;

    setSaving(provider);
    try {
      await setApiKey(provider, value);
      // Clear input after saving
      setInputValues((prev) => ({ ...prev, [provider]: '' }));
      // Validate the key
      await validateKey(provider);
    } finally {
      setSaving(null);
    }
  };

  const handleRemoveKey = (provider: SecureAIProvider) => {
    removeApiKey(provider);
    setInputValues((prev) => ({ ...prev, [provider]: '' }));
  };

  const handleValidate = async (provider: SecureAIProvider) => {
    await validateKey(provider);
  };

  return (
    <div
      style={{
        background: theme.bg.tertiary,
        borderRadius: '8px',
        border: `1px solid ${theme.border}`,
        padding: '16px',
        marginBottom: '16px',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke={theme.accent}
            strokeWidth="2"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <span style={{ fontSize: '13px', fontWeight: 600, color: theme.text.primary }}>
            AI Provider Settings
          </span>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: theme.text.tertiary,
              cursor: 'pointer',
              padding: '4px',
              fontSize: '16px',
              lineHeight: 1,
            }}
          >
            &times;
          </button>
        )}
      </div>

      {/* Encryption warning */}
      {!encryptionSupported && (
        <div
          style={{
            padding: '10px 12px',
            background: 'rgba(239, 68, 68, 0.15)',
            borderRadius: '6px',
            color: '#fca5a5',
            fontSize: '12px',
            marginBottom: '12px',
          }}
        >
          Your browser doesn't support encryption. API keys will be stored in plain text.
        </div>
      )}

      {/* Info */}
      <p style={{ fontSize: '11px', color: theme.text.tertiary, marginBottom: '16px' }}>
        Enter your API keys to enable AI widget generation. Keys are encrypted and stored locally.
      </p>

      {/* Provider inputs */}
      {PROVIDERS.map((provider) => {
        const status = keyStatus[provider.id];
        const hasExistingKey = hasKey(provider.id);

        return (
          <div key={provider.id} style={{ marginBottom: '14px' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '6px',
              }}
            >
              <label
                style={{
                  fontSize: '12px',
                  color: theme.text.secondary,
                  fontWeight: 500,
                }}
              >
                {provider.name}
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    background: STATUS_COLORS[status],
                  }}
                />
                <span style={{ fontSize: '11px', color: STATUS_COLORS[status] }}>
                  {STATUS_LABELS[status]}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <input
                  type={showKeys[provider.id] ? 'text' : 'password'}
                  value={inputValues[provider.id]}
                  onChange={(e) =>
                    setInputValues((prev) => ({
                      ...prev,
                      [provider.id]: e.target.value,
                    }))
                  }
                  placeholder={hasExistingKey ? '••••••••••••' : provider.placeholder}
                  style={{
                    width: '100%',
                    padding: '10px 36px 10px 12px',
                    background: theme.bg.secondary,
                    border: `1px solid ${theme.border}`,
                    borderRadius: '6px',
                    color: theme.text.primary,
                    fontSize: '12px',
                  }}
                />
                <button
                  onClick={() =>
                    setShowKeys((prev) => ({
                      ...prev,
                      [provider.id]: !prev[provider.id],
                    }))
                  }
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'transparent',
                    border: 'none',
                    color: theme.text.tertiary,
                    cursor: 'pointer',
                    padding: '4px',
                    fontSize: '14px',
                  }}
                  title={showKeys[provider.id] ? 'Hide' : 'Show'}
                >
                  {showKeys[provider.id] ? '🙈' : '👁️'}
                </button>
              </div>

              {inputValues[provider.id].trim() ? (
                <button
                  onClick={() => handleSaveKey(provider.id)}
                  disabled={saving === provider.id}
                  style={{
                    padding: '10px 14px',
                    background: theme.accent,
                    border: 'none',
                    borderRadius: '6px',
                    color: 'white',
                    fontSize: '12px',
                    fontWeight: 500,
                    cursor: saving === provider.id ? 'wait' : 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {saving === provider.id ? '...' : 'Save'}
                </button>
              ) : hasExistingKey ? (
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button
                    onClick={() => handleValidate(provider.id)}
                    disabled={status === 'validating'}
                    style={{
                      padding: '10px 12px',
                      background: theme.bg.secondary,
                      border: `1px solid ${theme.border}`,
                      borderRadius: '6px',
                      color: theme.text.secondary,
                      fontSize: '12px',
                      cursor: status === 'validating' ? 'wait' : 'pointer',
                    }}
                    title="Validate key"
                  >
                    ✓
                  </button>
                  <button
                    onClick={() => handleRemoveKey(provider.id)}
                    style={{
                      padding: '10px 12px',
                      background: 'rgba(239, 68, 68, 0.15)',
                      border: 'none',
                      borderRadius: '6px',
                      color: '#fca5a5',
                      fontSize: '12px',
                      cursor: 'pointer',
                    }}
                    title="Remove key"
                  >
                    ✕
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        );
      })}

      {/* Help text */}
      <div
        style={{
          marginTop: '16px',
          padding: '10px 12px',
          background: theme.bg.secondary,
          borderRadius: '6px',
          fontSize: '11px',
          color: theme.text.tertiary,
        }}
      >
        <strong style={{ color: theme.text.secondary }}>Need API keys?</strong>
        <br />
        <a
          href="https://console.anthropic.com/settings/keys"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: theme.accent }}
        >
          Anthropic
        </a>
        {' · '}
        <a
          href="https://platform.openai.com/api-keys"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: theme.accent }}
        >
          OpenAI
        </a>
        {' · '}
        <a
          href="https://replicate.com/account/api-tokens"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: theme.accent }}
        >
          Replicate
        </a>
      </div>
    </div>
  );
};

export default ApiSettingsPanel;
