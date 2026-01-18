/**
 * StickerNest v3 - More Tools Module
 *
 * Panel for viewing and managing widget hierarchy with drag-drop reparenting.
 */

import React from 'react';
import { HierarchyTreeView } from './HierarchyTreeView';
import { SNIcon } from '../../shared-ui/SNIcon';

export interface MoreToolsModuleProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MoreToolsModule: React.FC<MoreToolsModuleProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) {
    return null;
  }

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.3)',
          zIndex: 9998,
        }}
      />

      {/* Panel */}
      <div
        style={{
          position: 'fixed',
          top: 80,
          right: 16,
          width: 320,
          maxHeight: 'calc(100vh - 160px)',
          background: '#1a1a2e',
          borderRadius: 16,
          border: '1px solid rgba(139, 92, 246, 0.3)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <SNIcon name="layers" size="sm" />
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#f1f5f9' }}>
              Widget Hierarchy
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              padding: 0,
              background: 'transparent',
              border: 'none',
              borderRadius: 8,
              color: '#94a3b8',
              cursor: 'pointer',
            }}
          >
            <SNIcon name="x" size="sm" />
          </button>
        </div>

        {/* Content */}
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            padding: '12px 8px',
          }}
        >
          <HierarchyTreeView />
        </div>
      </div>
    </>
  );
};

export default MoreToolsModule;
