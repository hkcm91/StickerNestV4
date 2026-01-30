/**
 * StickerNest v3 - HierarchyContainer
 *
 * Container component that renders either HierarchyPanel (tree view) or
 * NodeGraphView (graph view) based on user preference.
 *
 * @module HierarchyContainer/HierarchyContainer
 */

import React, { useEffect, useCallback } from 'react';
import { HierarchyPanel, type HierarchyPanelProps } from '../HierarchyPanel';
import { ViewModeToggle, useViewMode } from '../ViewModeToggle';
import { SNIcon } from '../../shared-ui/SNIcon';

// ============================================
// Types
// ============================================

export interface HierarchyContainerProps extends Omit<HierarchyPanelProps, 'showHeader'> {
  /** Custom className */
  className?: string;
  /** Custom styles */
  style?: React.CSSProperties;
  /** Accent color */
  accentColor?: string;
}

// ============================================
// Placeholder for NodeGraphView
// ============================================

const NodeGraphPlaceholder: React.FC = () => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100%',
      padding: 32,
      color: '#64748b',
      textAlign: 'center',
    }}
  >
    <div
      style={{
        width: 64,
        height: 64,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 16,
        background: 'rgba(139, 92, 246, 0.1)',
        marginBottom: 16,
      }}
    >
      <SNIcon name="workflow" size="xl" />
    </div>
    <h3 style={{ margin: '0 0 8px', color: '#94a3b8', fontSize: 16, fontWeight: 600 }}>
      Node Graph View
    </h3>
    <p style={{ margin: 0, fontSize: 13, maxWidth: 240 }}>
      Visual node-based view coming soon. Use Tree View for now.
    </p>
  </div>
);

// ============================================
// Component
// ============================================

export const HierarchyContainer: React.FC<HierarchyContainerProps> = ({
  className = '',
  style,
  accentColor = '#8b5cf6',
  ...hierarchyPanelProps
}) => {
  const { mode, toggle, isTree } = useViewMode();

  // Keyboard shortcut: Ctrl/Cmd + Shift + V
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        toggle();
      }
    },
    [toggle]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return (
    <div
      className={`sn-hierarchy-container ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: 'rgba(15, 23, 42, 0.6)',
        backdropFilter: 'blur(12px)',
        borderRadius: 12,
        overflow: 'hidden',
        ...style,
      }}
    >
      {/* Header with toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          borderBottom: '1px solid rgba(148, 163, 184, 0.1)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <SNIcon name="layers" size="sm" />
          <span style={{ fontSize: 14, fontWeight: 600, color: '#f1f5f9' }}>Hierarchy</span>
        </div>
        <ViewModeToggle accentColor={accentColor} compact />
      </div>

      {/* Content area with transition */}
      <div
        style={{
          flex: 1,
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: isTree ? 1 : 0,
            pointerEvents: isTree ? 'auto' : 'none',
            transition: 'opacity 0.2s ease',
          }}
        >
          <HierarchyPanel
            {...hierarchyPanelProps}
            showHeader={false}
            accentColor={accentColor}
            style={{ height: '100%', background: 'transparent' }}
          />
        </div>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: isTree ? 0 : 1,
            pointerEvents: isTree ? 'none' : 'auto',
            transition: 'opacity 0.2s ease',
          }}
        >
          <NodeGraphPlaceholder />
        </div>
      </div>
    </div>
  );
};

export default HierarchyContainer;
