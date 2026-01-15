/**
 * StickerNest v2 - Connection Status Indicator
 *
 * Shows real-time connection status with colored dot and tooltip.
 * Used in canvas header to indicate collaboration service connectivity.
 */

import React from 'react';
import { useCollaborationStore, type ConnectionStatus } from '../../state/useCollaborationStore';

// =============================================================================
// Types
// =============================================================================

interface ConnectionStatusIndicatorProps {
  /** Show text label next to dot */
  showLabel?: boolean;
  /** Compact mode - smaller dot, no animation */
  compact?: boolean;
  /** Custom class name */
  className?: string;
}

// =============================================================================
// Status Configuration
// =============================================================================

const STATUS_CONFIG: Record<ConnectionStatus, {
  color: string;
  label: string;
  animate: boolean;
}> = {
  connected: {
    color: '#22c55e', // green-500
    label: 'Connected',
    animate: false,
  },
  connecting: {
    color: '#eab308', // yellow-500
    label: 'Connecting...',
    animate: true,
  },
  reconnecting: {
    color: '#f97316', // orange-500
    label: 'Reconnecting...',
    animate: true,
  },
  disconnected: {
    color: '#6b7280', // gray-500
    label: 'Offline',
    animate: false,
  },
  error: {
    color: '#ef4444', // red-500
    label: 'Connection Error',
    animate: false,
  },
};

// =============================================================================
// Component
// =============================================================================

export const ConnectionStatusIndicator: React.FC<ConnectionStatusIndicatorProps> = ({
  showLabel = false,
  compact = false,
  className = '',
}) => {
  const connectionStatus = useCollaborationStore((s) => s.connectionStatus);
  const connectionError = useCollaborationStore((s) => s.connectionError);
  const reconnectAttempts = useCollaborationStore((s) => s.reconnectAttempts);

  const config = STATUS_CONFIG[connectionStatus];
  const dotSize = compact ? 8 : 10;

  // Build tooltip text
  let tooltipText = config.label;
  if (connectionStatus === 'reconnecting' && reconnectAttempts > 0) {
    tooltipText = `Reconnecting (attempt ${reconnectAttempts})...`;
  }
  if (connectionStatus === 'error' && connectionError) {
    tooltipText = `Error: ${connectionError}`;
  }

  return (
    <div
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: compact ? 4 : 6,
        cursor: 'default',
      }}
      title={tooltipText}
    >
      {/* Status Dot */}
      <div
        style={{
          width: dotSize,
          height: dotSize,
          borderRadius: '50%',
          backgroundColor: config.color,
          boxShadow: `0 0 ${compact ? 3 : 4}px ${config.color}`,
          animation: config.animate ? 'pulse 1.5s ease-in-out infinite' : undefined,
          transition: 'background-color 0.2s, box-shadow 0.2s',
        }}
      />

      {/* Optional Label */}
      {showLabel && (
        <span
          style={{
            fontSize: compact ? 11 : 12,
            color: config.color,
            fontWeight: 500,
            whiteSpace: 'nowrap',
          }}
        >
          {config.label}
        </span>
      )}

      {/* Pulse Animation Keyframes */}
      <style>{`
        @keyframes pulse {
          0%, 100% {
            opacity: 1;
            transform: scale(1);
          }
          50% {
            opacity: 0.6;
            transform: scale(0.9);
          }
        }
      `}</style>
    </div>
  );
};

export default ConnectionStatusIndicator;
