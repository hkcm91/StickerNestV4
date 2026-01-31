/**
 * StickerNest Widget Lab - Header Component
 *
 * Contains view mode toggle, debug mode toggle, and session controls.
 */

import React from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { WidgetLabSession, LabViewMode } from '../../../types/widgetLabExtended';

export interface LabHeaderProps {
  session: WidgetLabSession;
  onViewChange: (view: LabViewMode) => void;
  onToggleDebug: () => void;
  onSwitchToCanvas?: () => void;
  onToggleAssistant?: () => void;
  showAssistant?: boolean;
  onGenerateAll?: () => void;
  readyToGenerateCount?: number;
}

export const LabHeader: React.FC<LabHeaderProps> = ({
  session,
  onViewChange,
  onToggleDebug,
  onSwitchToCanvas,
  onToggleAssistant,
  showAssistant = true,
  onGenerateAll,
  readyToGenerateCount = 0,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 16px',
        borderBottom: `1px solid ${theme.border}`,
        background: theme.bg.secondary,
      }}
    >
      {/* Left - Title and Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <img
            src="/stickernest-logo.svg"
            alt="StickerNest"
            style={{ width: 28, height: 28 }}
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
          <h1 style={{
            margin: 0,
            fontSize: 18,
            fontWeight: 600,
            color: theme.text.primary,
          }}>
            Widget Lab
          </h1>
        </div>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          color: theme.text.tertiary,
          fontSize: 13,
        }}>
          <span>Hierarchy:</span>
          <span style={{ color: theme.text.secondary }}>
            Canvas
          </span>
          <SNIcon name="chevronRight" size="xs" />
          <span style={{ color: theme.text.primary }}>
            {session.name}
          </span>
        </div>
      </div>

      {/* Center - View Mode Toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          padding: 3,
          background: theme.bg.tertiary,
          borderRadius: 8,
        }}
      >
        <ViewToggleButton
          icon="git-branch"
          label="Hierarchy"
          active={session.view === 'hierarchy'}
          onClick={() => onViewChange('hierarchy')}
        />
        <ViewToggleButton
          icon="play"
          label="Runtime"
          active={session.view === 'preview'}
          onClick={() => onViewChange('preview')}
        />
      </div>

      {/* Right - Actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {/* Generate All Button */}
        {readyToGenerateCount > 0 && onGenerateAll && (
          <button
            onClick={onGenerateAll}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 14px',
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
              border: 'none',
              borderRadius: 6,
              color: '#fff',
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            <SNIcon name="zap" size="sm" />
            Generate All ({readyToGenerateCount})
          </button>
        )}

        {/* Debug Mode Toggle */}
        <button
          onClick={onToggleDebug}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 12px',
            background: session.debugMode ? theme.accentPurpleMuted : 'transparent',
            border: `1px solid ${session.debugMode ? theme.accentPurple : theme.border}`,
            borderRadius: 6,
            color: session.debugMode ? theme.accentPurple : theme.text.secondary,
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'all 0.15s',
          }}
        >
          <SNIcon name="bug" size="sm" />
          Debug
        </button>

        {/* AI Assistant Toggle */}
        {onToggleAssistant && (
          <button
            onClick={onToggleAssistant}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              background: showAssistant ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.15) 0%, rgba(99, 102, 241, 0.15) 100%)' : 'transparent',
              border: `1px solid ${showAssistant ? theme.accentPurple : theme.border}`,
              borderRadius: 6,
              color: showAssistant ? theme.accentPurple : theme.text.secondary,
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            <SNIcon name="sparkles" size="sm" />
            AI
          </button>
        )}

        {/* Settings */}
        <button
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 32,
            height: 32,
            padding: 0,
            background: 'transparent',
            border: `1px solid ${theme.border}`,
            borderRadius: 6,
            color: theme.text.secondary,
            cursor: 'pointer',
          }}
          title="Settings"
        >
          <SNIcon name="settings" size="sm" />
        </button>

        {/* Back to Canvas */}
        {onSwitchToCanvas && (
          <button
            onClick={onSwitchToCanvas}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              padding: 0,
              background: 'transparent',
              border: `1px solid ${theme.border}`,
              borderRadius: 6,
              color: theme.text.secondary,
              cursor: 'pointer',
            }}
            title="Back to Canvas"
          >
            <SNIcon name="grid" size="sm" />
          </button>
        )}
      </div>
    </div>
  );
};

interface ViewToggleButtonProps {
  icon: string;
  label: string;
  active: boolean;
  onClick: () => void;
}

const ViewToggleButton: React.FC<ViewToggleButtonProps> = ({
  icon,
  label,
  active,
  onClick,
}) => (
  <button
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 14px',
      background: active ? theme.accentPurple : 'transparent',
      border: 'none',
      borderRadius: 6,
      color: active ? 'white' : theme.text.tertiary,
      fontSize: 12,
      fontWeight: 500,
      cursor: 'pointer',
      transition: 'all 0.15s',
    }}
  >
    <SNIcon name={icon as any} size="sm" />
    {label}
  </button>
);

export default LabHeader;
