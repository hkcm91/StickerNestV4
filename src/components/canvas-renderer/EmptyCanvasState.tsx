/**
 * EmptyCanvasState
 * Displayed when canvas has no widgets or stickers
 */

import React from 'react';
import type { CanvasMode } from '../../types/runtime';

interface EmptyCanvasStateProps {
  mode: CanvasMode;
}

export const EmptyCanvasState: React.FC<EmptyCanvasStateProps> = ({ mode }) => {
  return (
    <div
      style={{
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        textAlign: 'center',
        color: 'var(--sn-text-secondary)',
        pointerEvents: 'none',
        zIndex: 10,
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 12,
          width: 280,
          margin: '0 auto 16px',
        }}
      >
        <div
          style={{
            height: 90,
            borderRadius: 14,
            border: '2px dashed var(--sn-border-primary)',
            background: 'rgba(255, 255, 255, 0.02)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12,
            color: 'var(--sn-text-secondary)',
            letterSpacing: 0.2,
          }}
        >
          Place Sticker Here
        </div>
        <div
          style={{
            height: 90,
            borderRadius: 14,
            border: '2px dashed var(--sn-border-primary)',
            background: 'rgba(255, 255, 255, 0.02)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12,
            color: 'var(--sn-text-secondary)',
            letterSpacing: 0.2,
          }}
        >
          Place Widget Here
        </div>
      </div>
      <h3 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 600, color: 'var(--sn-text-primary)' }}>
        Drag items onto the canvas
      </h3>
      <p style={{ margin: 0, fontSize: 14, maxWidth: 320, lineHeight: 1.5, color: 'var(--sn-text-muted)' }}>
        {mode === 'edit'
          ? 'Drop a sticker or widget from the library to start building your workspace.'
          : 'Switch to Edit mode, then drop a sticker or widget from the library.'}
      </p>
    </div>
  );
};
