/**
 * StickerNest - Frisbee Golf Game Widget
 *
 * A native 3D widget for the VR/AR disc golf experience.
 * This widget wraps the FrisbeeGolfGame component and can be added
 * from the 3D widget library during immersive sessions.
 *
 * Features:
 * - Realistic disc flight physics (glide, turn, fade, spin)
 * - Multiple disc types (putter, midrange, fairway, distance)
 * - Grab and throw mechanics with velocity tracking
 * - Chain basket with collision detection
 * - 3-hole practice course
 * - Score tracking and haptic feedback
 * - Procedural sound effects
 *
 * This is a "native 3D widget" - it renders directly in Three.js,
 * not as an HTML widget sandboxed in an iframe.
 */

import React from 'react';
import type { WidgetManifest } from '../../../types/manifest';

// ============================================================================
// Widget Manifest
// ============================================================================

export const frisbeeGolfGameManifest: WidgetManifest = {
  id: 'stickernest.frisbee-golf-game',
  name: 'Frisbee Golf',
  version: '1.0.0',
  kind: 'react',
  entry: 'builtin:frisbee-golf-game',
  description: 'An immersive VR/AR disc golf game with realistic disc physics, multiple disc types, grab-and-throw mechanics, and a 3-hole practice course.',
  author: 'StickerNest',
  inputs: {
    position: {
      type: 'object',
      description: '3D position [x, y, z]',
      default: { x: 0, y: 0, z: 0 },
    },
  },
  outputs: {
    score: {
      type: 'number',
      description: 'Total strokes for the round',
    },
    gameComplete: {
      type: 'object',
      description: 'Game completion event with final score and relative to par',
    },
  },
  capabilities: {
    draggable: false, // Native 3D widget - position controlled by SpatialScene
    resizable: false,
  },
  size: {
    width: 400,
    height: 300,
  },
  tags: ['game', 'vr', 'ar', 'spatial', '3d', 'native', 'interactive', 'sports', 'disc-golf', 'frisbee'],
};

// ============================================================================
// Widget Component (Placeholder for 2D canvas - actual 3D is in SpatialScene)
// ============================================================================

export interface FrisbeeGolfGameWidgetProps {
  onScoreChange?: (score: number) => void;
  onGameComplete?: (totalScore: number, relativeToPar: number) => void;
}

/**
 * 2D placeholder component for the Frisbee Golf Game.
 *
 * When this widget is added to the canvas, the actual 3D game
 * is rendered in the SpatialScene. This component shows a preview
 * in the 2D canvas view.
 */
export function FrisbeeGolfGameWidget({
  onScoreChange,
  onGameComplete,
}: FrisbeeGolfGameWidgetProps) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: 'linear-gradient(135deg, #1a4d1a 0%, #2d5a27 50%, #3d7a37 100%)',
        borderRadius: 12,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        color: 'white',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        gap: 12,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Background pattern (grass texture feel) */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: `repeating-linear-gradient(
            90deg,
            transparent,
            transparent 20px,
            rgba(255,255,255,0.03) 20px,
            rgba(255,255,255,0.03) 40px
          )`,
          pointerEvents: 'none',
        }}
      />

      {/* Game Icon */}
      <div style={{ fontSize: 48, zIndex: 1 }}>🥏</div>

      {/* Title */}
      <h2
        style={{
          margin: 0,
          fontSize: 22,
          fontWeight: 700,
          color: '#fbbf24',
          textShadow: '0 2px 4px rgba(0,0,0,0.3)',
          zIndex: 1,
        }}
      >
        Frisbee Golf
      </h2>

      {/* Description */}
      <p
        style={{
          margin: 0,
          fontSize: 12,
          color: 'rgba(255,255,255,0.85)',
          textAlign: 'center',
          maxWidth: 280,
          zIndex: 1,
        }}
      >
        Grab a disc and throw it into the basket! Features realistic disc flight physics.
      </p>

      {/* Disc Types Preview */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          marginTop: 8,
          zIndex: 1,
        }}
      >
        {[
          { label: 'Putter', color: '#22c55e', desc: 'Short & straight' },
          { label: 'Midrange', color: '#3b82f6', desc: 'Versatile' },
          { label: 'Fairway', color: '#f59e0b', desc: 'More distance' },
          { label: 'Distance', color: '#ef4444', desc: 'Maximum range' },
        ].map(({ label, color, desc }) => (
          <div
            key={label}
            title={`${label}: ${desc}`}
            style={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              background: `linear-gradient(135deg, ${color} 0%, ${color}88 100%)`,
              border: '2px solid rgba(255,255,255,0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 10,
              fontWeight: 600,
              color: 'white',
              textShadow: '0 1px 2px rgba(0,0,0,0.3)',
              boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
            }}
          >
            {label.charAt(0)}
          </div>
        ))}
      </div>

      {/* Course Info */}
      <div
        style={{
          display: 'flex',
          gap: 16,
          marginTop: 8,
          zIndex: 1,
        }}
      >
        {[
          { label: 'Holes', value: '3' },
          { label: 'Par', value: '10' },
          { label: 'Distance', value: '135m' },
        ].map(({ label, value }) => (
          <div
            key={label}
            style={{
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontSize: 18,
                fontWeight: 700,
                color: 'white',
              }}
            >
              {value}
            </div>
            <div
              style={{
                fontSize: 10,
                color: 'rgba(255,255,255,0.7)',
                textTransform: 'uppercase',
                letterSpacing: 0.5,
              }}
            >
              {label}
            </div>
          </div>
        ))}
      </div>

      {/* Features List */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
          marginTop: 8,
          justifyContent: 'center',
          zIndex: 1,
        }}
      >
        {['Grab & Throw', 'Chain Basket', 'Physics', 'Haptics'].map((feature) => (
          <span
            key={feature}
            style={{
              padding: '3px 8px',
              background: 'rgba(0,0,0,0.3)',
              borderRadius: 12,
              fontSize: 10,
              color: 'rgba(255,255,255,0.8)',
            }}
          >
            {feature}
          </span>
        ))}
      </div>

      {/* VR/AR Mode Notice */}
      <div
        style={{
          marginTop: 12,
          padding: '8px 16px',
          background: 'rgba(251, 191, 36, 0.2)',
          borderRadius: 8,
          fontSize: 11,
          color: '#fcd34d',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          zIndex: 1,
        }}
      >
        <span>🥽</span>
        <span>Enter VR or AR to play!</span>
      </div>

      {/* Basket decoration */}
      <div
        style={{
          position: 'absolute',
          bottom: -20,
          right: 20,
          fontSize: 80,
          opacity: 0.15,
          transform: 'rotate(-15deg)',
          pointerEvents: 'none',
        }}
      >
        🏆
      </div>
    </div>
  );
}

// ============================================================================
// Widget Export (BuiltinWidget format)
// ============================================================================

export const FrisbeeGolfGameWidgetExport = {
  manifest: frisbeeGolfGameManifest,
  component: FrisbeeGolfGameWidget,
};

export default FrisbeeGolfGameWidget;
