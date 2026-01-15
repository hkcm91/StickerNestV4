/**
 * CanvasEmptyState
 * Empty state display when canvas has no widgets or stickers
 */

import React, { useMemo, useState, useCallback } from 'react';
import type { CanvasMode } from '../MainCanvas';
import { useLibraryStore } from '../../state/useLibraryStore';

export interface CanvasEmptyStateProps {
  mode: CanvasMode;
}

export const CanvasEmptyState: React.FC<CanvasEmptyStateProps> = ({ mode }) => {
  const openPanel = useLibraryStore((s) => s.openPanel);
  const setActiveTab = useLibraryStore((s) => s.setActiveTab);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const hints = useMemo(() => ([
    { id: 'sticker-1', type: 'sticker' as const, label: 'Add sticker', top: '24%', left: '20%', size: 'clamp(90px, 12vw, 150px)' },
    { id: 'widget-1', type: 'widget' as const, label: 'Add widget', top: '42%', left: '62%', size: 'clamp(200px, 30vw, 360px)', shape: 'wide' as const },
    { id: 'sticker-2', type: 'sticker' as const, label: 'Add sticker', top: '70%', left: '34%', size: 'clamp(80px, 11vw, 140px)' },
    { id: 'sticker-3', type: 'sticker' as const, label: 'Add sticker', top: '56%', left: '12%', size: 'clamp(90px, 12vw, 150px)', shape: 'squircle' as const },
    { id: 'widget-2', type: 'widget' as const, label: 'Add widget', top: '62%', left: '78%', size: 'clamp(200px, 28vw, 360px)', shape: 'tall' as const },
  ]), []);

  const handleHintClick = useCallback((type: 'sticker' | 'widget') => {
    openPanel();
    setActiveTab(type === 'sticker' ? 'stickers' : 'widgets');
  }, [openPanel, setActiveTab]);

  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 10,
        pointerEvents: 'auto',
      }}
    >
      <div style={{ position: 'absolute', inset: 0 }}>
        {hints.map((hint) => {
          const isHovered = hoveredId === hint.id;
          const isSticker = hint.type === 'sticker';
          const baseSize = hint.size;
          const width = isSticker ? baseSize : baseSize;
          const height = isSticker
            ? baseSize
            : hint.shape === 'tall'
              ? `calc(${baseSize} * 0.75)`
              : `calc(${baseSize} * 0.48)`;
          const rotation = isSticker ? 0 : (hint.shape === 'tall' ? 7 : -6);
          return (
            <button
              key={hint.id}
              type="button"
              aria-label={`Add ${hint.label}`}
              onClick={() => handleHintClick(hint.type)}
              onMouseEnter={() => setHoveredId(hint.id)}
              onMouseLeave={() => setHoveredId(null)}
              style={{
                position: 'absolute',
                top: hint.top,
                left: hint.left,
                width,
                height,
                transform: `translate(-50%, -50%) rotate(${rotation}deg) ${isHovered ? 'scale(1.02) translateY(-2px)' : ''}`,
                borderRadius: isSticker
                  ? (hint.shape === 'squircle' ? '28%' : '50%')
                  : 20,
                border: '2px dashed rgba(148, 163, 184, 0.65)',
                background: 'rgba(255, 255, 255, 0.03)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 13,
                color: '#94a3b8',
                letterSpacing: 0.3,
                cursor: 'pointer',
                transition: 'transform 180ms ease, box-shadow 180ms ease, background 180ms ease',
                boxShadow: isHovered ? '0 10px 20px rgba(0, 0, 0, 0.2)' : 'none',
              }}
            >
              {hint.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
