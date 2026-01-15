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
    {
      id: 'sticker-1',
      type: 'sticker' as const,
      label: 'Add sticker',
      top: '30%',
      left: '26%',
      size: 'clamp(130px, 18vw, 220px)',
      borderOpacity: 0.28,
    },
    {
      id: 'widget-1',
      type: 'widget' as const,
      label: 'Add widget',
      top: '44%',
      left: '60%',
      size: 'clamp(260px, 36vw, 460px)',
      shape: 'wide' as const,
      borderOpacity: 0.24,
    },
    {
      id: 'sticker-2',
      type: 'sticker' as const,
      label: 'Add sticker',
      top: '62%',
      left: '36%',
      size: 'clamp(120px, 16vw, 200px)',
      shape: 'squircle' as const,
      borderOpacity: 0.22,
    },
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
        <style>{`
          .canvas-hint:hover {
            transform: translate(-50%, -50%) rotate(var(--rotation, 0deg)) scale(1.01);
          }
        `}</style>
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
          const rotation = isSticker ? (hint.shape === 'squircle' ? -3 : 0) : -5;
          const borderAlpha = hint.borderOpacity ?? 0.35;
          return (
            <button
              key={hint.id}
              type="button"
              aria-label={`Add ${hint.label}`}
              onClick={() => handleHintClick(hint.type)}
              onMouseEnter={() => setHoveredId(hint.id)}
              onMouseLeave={() => setHoveredId(null)}
              className="canvas-hint"
              style={{
                position: 'absolute',
                top: hint.top,
                left: hint.left,
                width,
                height,
                transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
                borderRadius: isSticker
                  ? (hint.shape === 'squircle' ? '30%' : '50%')
                  : 20,
                border: `1px dashed rgba(226, 232, 240, ${borderAlpha})`,
                outline: `1px solid rgba(226, 232, 240, ${Math.max(0.06, borderAlpha - 0.16)})`,
                outlineOffset: 2,
                background: 'rgba(255, 255, 255, 0.02)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                fontWeight: 400,
                textTransform: 'none',
                color: 'rgba(226, 232, 240, 0.7)',
                letterSpacing: 0.15,
                cursor: 'pointer',
                transition: 'transform 160ms ease, background 160ms ease, border-color 160ms ease',
                boxShadow: 'none',
                backdropFilter: 'none',
                WebkitBackdropFilter: 'none',
                ['--rotation' as any]: `${rotation}deg`,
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
