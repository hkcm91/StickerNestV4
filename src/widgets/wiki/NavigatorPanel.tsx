import React from 'react';
import { wikiThemeVars } from './wikiThemeTokens';
import { useCanvasMode } from './wikiEvents';

interface NavigatorPanelProps {
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export const NavigatorPanel: React.FC<NavigatorPanelProps> = ({ title, children, footer }) => {
  const { is3DMode } = useCanvasMode();

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: 280,
        height: '100%',
        background: wikiThemeVars.color.panel,
        border: `1px solid var(--sn-border-primary, rgba(255,255,255,0.08))`,
        borderRadius: wikiThemeVars.radius.lg,
        boxShadow: is3DMode ? 'none' : wikiThemeVars.shadow.md,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: wikiThemeVars.spacing.md,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: `1px solid var(--sn-border-secondary, rgba(255,255,255,0.04))`,
          background: wikiThemeVars.color.bgSecondary,
        }}
      >
        <span style={{ fontWeight: 600, color: wikiThemeVars.color.textPrimary }}>{title}</span>
        <button
          type="button"
          aria-label="Wiki settings"
          style={{
            background: 'transparent',
            border: 'none',
            color: wikiThemeVars.color.textSecondary,
            cursor: 'pointer',
            fontSize: 16,
          }}
        >
          ⚙
        </button>
      </div>
      <div style={{ flex: 1, overflow: 'auto' }}>{children}</div>
      {footer && (
        <div
          style={{
            padding: wikiThemeVars.spacing.sm,
            borderTop: `1px solid var(--sn-border-secondary, rgba(255,255,255,0.04))`,
            background: wikiThemeVars.color.bgSecondary,
          }}
        >
          {footer}
        </div>
      )}
    </div>
  );
};
