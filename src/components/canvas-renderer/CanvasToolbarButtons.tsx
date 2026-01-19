/**
 * CanvasToolbarButtons
 * Top-right toolbar buttons for layer panel, scene hierarchy, inspector, and keyboard shortcuts
 */

import React from 'react';

interface CanvasToolbarButtonsProps {
  showLayerPanel: boolean;
  onToggleLayerPanel: () => void;
  showSceneHierarchy?: boolean;
  onToggleSceneHierarchy?: () => void;
  showInspector?: boolean;
  onToggleInspector?: () => void;
  onShowShortcutsHelp: () => void;
  onOpenWorkflowEditor?: () => void;
}

export const CanvasToolbarButtons: React.FC<CanvasToolbarButtonsProps> = ({
  showLayerPanel,
  onToggleLayerPanel,
  showSceneHierarchy = false,
  onToggleSceneHierarchy,
  showInspector = false,
  onToggleInspector,
  onShowShortcutsHelp,
  onOpenWorkflowEditor,
}) => {
  const buttonStyle = (active: boolean): React.CSSProperties => ({
    width: 28,
    height: 28,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: active ? 'rgba(74, 158, 255, 0.3)' : 'rgba(0, 0, 0, 0.6)',
    border: 'none',
    borderRadius: 6,
    color: active ? '#4a9eff' : '#999',
    fontSize: 14,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  });

  return (
    <div style={{
      position: 'absolute',
      top: 8,
      right: 8,
      zIndex: 1002,
      display: 'flex',
      gap: 6,
    }}>
      {/* Scene Hierarchy toggle */}
      {onToggleSceneHierarchy && (
        <button
          onClick={onToggleSceneHierarchy}
          style={buttonStyle(showSceneHierarchy)}
          title="Scene Hierarchy (H)"
          aria-label="Toggle scene hierarchy"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 3h18v18H3z" strokeLinejoin="round" />
            <path d="M9 3v18" />
            <path d="M3 9h18" />
          </svg>
        </button>
      )}

      {/* Inspector toggle */}
      {onToggleInspector && (
        <button
          onClick={onToggleInspector}
          style={buttonStyle(showInspector)}
          title="Inspector (I)"
          aria-label="Toggle inspector"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 3v18" />
            <path d="M3 12h18" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </button>
      )}

      {/* Workflow Editor button */}
      {onOpenWorkflowEditor && (
        <button
          onClick={onOpenWorkflowEditor}
          style={buttonStyle(false)}
          title="Workflow Editor (W)"
          aria-label="Open workflow editor"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="6" height="6" rx="1" />
            <rect x="15" y="3" width="6" height="6" rx="1" />
            <rect x="9" y="15" width="6" height="6" rx="1" />
            <path d="M9 6h6" />
            <path d="M12 6v9" />
          </svg>
        </button>
      )}

      {/* Layer panel toggle */}
      <button
        onClick={onToggleLayerPanel}
        style={buttonStyle(showLayerPanel)}
        title="Layer panel (L)"
        aria-label="Toggle layer panel"
      >
        ☰
      </button>

      {/* Keyboard shortcuts help */}
      <button
        onClick={onShowShortcutsHelp}
        style={{
          ...buttonStyle(false),
          fontWeight: 600,
        }}
        title="Keyboard shortcuts (?)"
        aria-label="Show keyboard shortcuts"
      >
        ?
      </button>
    </div>
  );
};
