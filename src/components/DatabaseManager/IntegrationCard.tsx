/**
 * StickerNest v2 - Integration Card
 *
 * Card component for displaying an external integration.
 * Shows connection status and provides connect/disconnect actions.
 */

import React from 'react';
import { Plug, Unplug, ExternalLink, Clock, AlertTriangle } from 'lucide-react';
import type { ConnectionStatus } from '../../services/bridges/types';

// ============================================
// Types
// ============================================

interface IntegrationConfig {
  id: string;
  name: string;
  description: string;
  icon: string;
  available: boolean;
  comingSoon?: boolean;
}

interface IntegrationCardProps {
  /** Integration configuration */
  integration: IntegrationConfig;
  /** Connection status (null if not checked) */
  status: ConnectionStatus | null;
  /** Connect handler */
  onConnect?: () => void;
  /** Disconnect handler */
  onDisconnect?: () => void;
  /** Whether the card is disabled (coming soon) */
  disabled?: boolean;
}

// ============================================
// Integration Icons
// ============================================

const IntegrationIcon: React.FC<{ icon: string; size?: number }> = ({
  icon,
  size = 24,
}) => {
  const iconStyle: React.CSSProperties = {
    width: size,
    height: size,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: size * 0.6,
    fontWeight: 700,
  };

  // Simple icon representations
  switch (icon) {
    case 'notion':
      return (
        <span style={iconStyle}>
          <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
            <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.98-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466l1.823 1.447zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.934-.56.934-1.166V6.354c0-.606-.233-.933-.746-.886l-15.177.887c-.56.046-.748.326-.748.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952l1.448.327s0 .84-1.168.84l-3.22.186c-.094-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.14c-.093-.514.28-.887.746-.933l3.223-.187zM2.877.466l13.355-.933c1.635-.14 2.054-.047 3.08.7l4.247 2.986c.7.513.933.653.933 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.046-1.448-.094-1.962-.747L1.81 18.67c-.56-.747-.793-1.307-.793-1.96V2.24c0-.839.374-1.539 1.86-1.773z" />
          </svg>
        </span>
      );
    case 'obsidian':
      return (
        <span style={{ ...iconStyle, color: '#7c3aed' }}>
          <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2L2 7l10 5 10-5-10-5zm0 15l-10-5v5l10 5 10-5v-5l-10 5z" />
          </svg>
        </span>
      );
    case 'sheets':
      return (
        <span style={{ ...iconStyle, color: '#34a853' }}>
          <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
            <rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
            <line x1="3" y1="9" x2="21" y2="9" stroke="currentColor" strokeWidth="2" />
            <line x1="3" y1="15" x2="21" y2="15" stroke="currentColor" strokeWidth="2" />
            <line x1="9" y1="3" x2="9" y2="21" stroke="currentColor" strokeWidth="2" />
            <line x1="15" y1="3" x2="15" y2="21" stroke="currentColor" strokeWidth="2" />
          </svg>
        </span>
      );
    case 'airtable':
      return (
        <span style={{ ...iconStyle, color: '#fcb400' }}>
          <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2L2 7v10l10 5 10-5V7L12 2zm0 18l-8-4V9l8 4v7zm8-4l-8 4v-7l8-4v7z" />
          </svg>
        </span>
      );
    default:
      return <Plug size={size} />;
  }
};

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  card: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 14,
    padding: 14,
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 10,
    transition: 'all 150ms ease',
  },

  cardDisabled: {
    opacity: 0.5,
  },

  iconContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    height: 44,
    borderRadius: 10,
    background: 'var(--dm-bg-secondary, rgba(0, 0, 0, 0.15))',
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    flexShrink: 0,
  },

  content: {
    flex: 1,
    minWidth: 0,
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },

  name: {
    fontSize: 14,
    fontWeight: 500,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    margin: 0,
  },

  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '2px 6px',
    fontSize: 9,
    fontWeight: 500,
    borderRadius: 4,
  },

  connectedBadge: {
    background: 'rgba(16, 185, 129, 0.15)',
    color: '#10b981',
  },

  comingSoonBadge: {
    background: 'rgba(245, 158, 11, 0.15)',
    color: '#f59e0b',
  },

  errorBadge: {
    background: 'rgba(239, 68, 68, 0.15)',
    color: '#ef4444',
  },

  description: {
    fontSize: 12,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    margin: '0 0 8px 0',
    lineHeight: 1.4,
  },

  workspaceName: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 11,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    marginBottom: 8,
  },

  lastSync: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 10,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    marginBottom: 10,
  },

  actions: {
    display: 'flex',
    gap: 8,
  },

  button: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 12px',
    fontSize: 11,
    fontWeight: 500,
    borderRadius: 6,
    cursor: 'pointer',
    transition: 'all 150ms ease',
    border: 'none',
  },

  connectButton: {
    background: 'var(--dm-accent, #8b5cf6)',
    color: 'white',
  },

  disconnectButton: {
    background: 'rgba(239, 68, 68, 0.1)',
    color: '#ef4444',
    border: '1px solid rgba(239, 68, 68, 0.2)',
  },

  secondaryButton: {
    background: 'var(--dm-bg-secondary, rgba(0, 0, 0, 0.15))',
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
  },
};

// ============================================
// Helpers
// ============================================

function formatLastSync(date: Date | undefined): string {
  if (!date) return 'Never synced';

  const now = new Date();
  const diff = now.getTime() - date.getTime();

  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  return date.toLocaleDateString();
}

// ============================================
// Component
// ============================================

export const IntegrationCard: React.FC<IntegrationCardProps> = ({
  integration,
  status,
  onConnect,
  onDisconnect,
  disabled = false,
}) => {
  const isConnected = status?.connected ?? false;
  const hasError = status?.status === 'error';

  return (
    <div
      style={{
        ...styles.card,
        ...(disabled ? styles.cardDisabled : {}),
      }}
    >
      {/* Icon */}
      <div style={styles.iconContainer}>
        <IntegrationIcon icon={integration.icon} size={24} />
      </div>

      {/* Content */}
      <div style={styles.content}>
        {/* Header */}
        <div style={styles.header}>
          <h4 style={styles.name}>{integration.name}</h4>
          {isConnected && (
            <span style={{ ...styles.badge, ...styles.connectedBadge }}>
              Connected
            </span>
          )}
          {hasError && (
            <span style={{ ...styles.badge, ...styles.errorBadge }}>
              <AlertTriangle size={10} />
              Error
            </span>
          )}
          {integration.comingSoon && (
            <span style={{ ...styles.badge, ...styles.comingSoonBadge }}>
              Coming Soon
            </span>
          )}
        </div>

        {/* Description */}
        <p style={styles.description}>{integration.description}</p>

        {/* Workspace info (when connected) */}
        {isConnected && status?.workspaceName && (
          <div style={styles.workspaceName}>
            <ExternalLink size={10} />
            {status.workspaceName}
          </div>
        )}

        {/* Last sync (when connected) */}
        {isConnected && (
          <div style={styles.lastSync}>
            <Clock size={10} />
            Last synced: {formatLastSync(status?.lastSyncAt)}
          </div>
        )}

        {/* Error message */}
        {hasError && status?.errorMessage && (
          <p style={{ ...styles.description, color: '#ef4444' }}>
            {status.errorMessage}
          </p>
        )}

        {/* Actions */}
        {!disabled && (
          <div style={styles.actions}>
            {isConnected ? (
              <>
                <button
                  style={{ ...styles.button, ...styles.disconnectButton }}
                  onClick={onDisconnect}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                  }}
                >
                  <Unplug size={12} />
                  Disconnect
                </button>
              </>
            ) : (
              <button
                style={{ ...styles.button, ...styles.connectButton }}
                onClick={onConnect}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--dm-accent-hover, #a78bfa)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'var(--dm-accent, #8b5cf6)';
                }}
              >
                <Plug size={12} />
                Connect
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default IntegrationCard;
