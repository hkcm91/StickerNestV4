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
      label: 'add sticker',
      top: '20%',
      left: '16%',
      size: 'clamp(120px, 16vw, 200px)',
      tint: 'rgba(148, 163, 184, 0.6)',
      glow: 'rgba(148, 163, 184, 0.18)',
      borderOpacity: 0.5,
    },
    {
      id: 'widget-1',
      type: 'widget' as const,
      label: 'add widget',
      top: '34%',
      left: '60%',
      size: 'clamp(260px, 34vw, 460px)',
      shape: 'wide' as const,
      tint: 'rgba(148, 163, 184, 0.55)',
      glow: 'rgba(148, 163, 184, 0.18)',
      borderOpacity: 0.45,
    },
    {
      id: 'sticker-2',
      type: 'sticker' as const,
      label: 'add sticker',
      top: '72%',
      left: '30%',
      size: 'clamp(110px, 13vw, 180px)',
      tint: 'rgba(148, 163, 184, 0.5)',
      glow: 'rgba(148, 163, 184, 0.16)',
      borderOpacity: 0.35,
    },
    {
      id: 'sticker-3',
      type: 'sticker' as const,
      label: 'add sticker',
      top: '54%',
      left: '10%',
      size: 'clamp(120px, 15vw, 200px)',
      shape: 'squircle' as const,
      tint: 'rgba(148, 163, 184, 0.55)',
      glow: 'rgba(148, 163, 184, 0.18)',
      borderOpacity: 0.4,
    },
    {
      id: 'widget-2',
      type: 'widget' as const,
      label: 'add widget',
      top: '62%',
      left: '82%',
      size: 'clamp(240px, 32vw, 440px)',
      shape: 'tall' as const,
      tint: 'rgba(148, 163, 184, 0.55)',
      glow: 'rgba(148, 163, 184, 0.16)',
      borderOpacity: 0.3,
    },
    {
      id: 'sticker-4',
      type: 'sticker' as const,
      label: 'add sticker',
      top: '34%',
      left: '36%',
      size: 'clamp(90px, 11vw, 150px)',
      tint: 'rgba(148, 163, 184, 0.5)',
      glow: 'rgba(148, 163, 184, 0.14)',
      borderOpacity: 0.25,
    },
    {
      id: 'widget-3',
      type: 'widget' as const,
      label: 'add widget',
      top: '80%',
      left: '64%',
      size: 'clamp(220px, 30vw, 420px)',
      shape: 'wide' as const,
      tint: 'rgba(148, 163, 184, 0.5)',
      glow: 'rgba(148, 163, 184, 0.14)',
      borderOpacity: 0.28,
    },
    {
      id: 'sticker-5',
      type: 'sticker' as const,
      label: 'add sticker',
      top: '16%',
      left: '78%',
      size: 'clamp(80px, 10vw, 140px)',
      tint: 'rgba(148, 163, 184, 0.45)',
      glow: 'rgba(148, 163, 184, 0.12)',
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
          @keyframes canvasHintFloat {
            0% { transform: translate(-50%, -50%) rotate(var(--rotation, 0deg)) translateY(0); }
            50% { transform: translate(-50%, -50%) rotate(var(--rotation, 0deg)) translateY(-2px); }
            100% { transform: translate(-50%, -50%) rotate(var(--rotation, 0deg)) translateY(0); }
          }
          .canvas-hint {
            animation: canvasHintFloat 6s ease-in-out infinite;
          }
          .canvas-hint:hover {
            animation-play-state: running;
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
          const rotation = isSticker ? (hint.shape === 'squircle' ? -4 : 0) : (hint.shape === 'tall' ? 7 : -6);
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
                transform: `translate(-50%, -50%) rotate(${rotation}deg) ${isHovered ? 'scale(1.01)' : ''}`,
                borderRadius: isSticker
                  ? (hint.shape === 'squircle' ? '28%' : '50%')
                  : 20,
                border: `1.5px dashed rgba(226, 232, 240, ${borderAlpha})`,
                outline: `1px solid rgba(226, 232, 240, ${Math.max(0.08, borderAlpha - 0.18)})`,
                outlineOffset: 2,
                background: isSticker
                  ? `radial-gradient(circle at 35% 30%, rgba(255,255,255,0.12), rgba(255,255,255,0.01) 60%), linear-gradient(135deg, rgba(255,255,255,0.04), transparent)`
                  : `linear-gradient(135deg, rgba(255,255,255,0.04), rgba(255,255,255,0.01) 70%)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                fontWeight: 500,
                textTransform: 'none',
                color: 'rgba(226, 232, 240, 0.75)',
                letterSpacing: 0.2,
                cursor: 'pointer',
                transition: 'transform 180ms ease, box-shadow 180ms ease, background 180ms ease, border-color 180ms ease',
                boxShadow: isHovered
                  ? `0 10px 20px ${hint.glow}`
                  : `0 4px 12px rgba(0, 0, 0, 0.18)`,
                backdropFilter: 'blur(1px)',
                WebkitBackdropFilter: 'blur(1px)',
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
