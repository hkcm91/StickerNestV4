/**
 * WidgetLabStatusBar
 *
 * Bottom status bar showing system status indicators,
 * widget/event counts, and recording/generating indicators.
 */

import React from 'react';
import { theme } from '../../theme';
import type { SystemStatus } from '../../../types/widgetLabExtended';

export interface SystemStatusState {
  eventBus: { status: SystemStatus; stats: Record<string, any> };
  dataStore: { status: SystemStatus; stats: Record<string, any> };
  runtime: { status: SystemStatus; stats: Record<string, any> };
}

export interface WidgetLabStatusBarProps {
  widgetCount: number;
  plannedCount: number;
  eventCount: number;
  isRecording: boolean;
  isGenerating: boolean;
  systemStatus: SystemStatusState;
}

interface SystemStatusIndicatorProps {
  label: string;
  status: SystemStatus;
}

const SystemStatusIndicator: React.FC<SystemStatusIndicatorProps> = ({
  label,
  status,
}) => {
  const colors: Record<SystemStatus, string> = {
    active: theme.success,
    idle: theme.warning,
    error: theme.error,
    disconnected: theme.text.tertiary,
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          background: colors[status],
        }}
      />
      <span>{label}</span>
    </div>
  );
};

export const WidgetLabStatusBar: React.FC<WidgetLabStatusBarProps> = ({
  widgetCount,
  plannedCount,
  eventCount,
  isRecording,
  isGenerating,
  systemStatus,
}) => {
  return (
    <>
      <div
        style={{
          height: 28,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 12px',
          borderTop: `1px solid ${theme.border}`,
          background: theme.bg.secondary,
          fontSize: 11,
          color: theme.text.tertiary,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span>{widgetCount} widgets</span>
          {plannedCount > 0 && (
            <span style={{ color: theme.accent }}>{plannedCount} planned</span>
          )}
          <span>{eventCount} events</span>
          {isRecording && (
            <span
              style={{
                color: theme.error,
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: theme.error,
                  animation: 'pulse 1s infinite',
                }}
              />
              Recording
            </span>
          )}
          {isGenerating && (
            <span
              style={{
                color: theme.warning,
                display: 'flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: theme.warning,
                  animation: 'pulse 1s infinite',
                }}
              />
              Generating
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <SystemStatusIndicator
            label="EventBus"
            status={systemStatus.eventBus.status}
          />
          <SystemStatusIndicator
            label="DataStore"
            status={systemStatus.dataStore.status}
          />
          <SystemStatusIndicator
            label="Runtime"
            status={systemStatus.runtime.status}
          />
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </>
  );
};

export default WidgetLabStatusBar;
