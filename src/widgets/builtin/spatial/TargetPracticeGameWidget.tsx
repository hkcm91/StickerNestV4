/**
 * StickerNest - Target Practice Game Widget
 *
 * A native 3D widget pipeline for the VR/AR target practice game.
 * This widget wraps the VRShooterGame component and can be added
 * from the 3D widget library during immersive sessions.
 *
 * Features:
 * - Multiple target types (Standard, Fast, Tank, Moving, Bonus, Penalty)
 * - Difficulty system (Easy, Medium, Hard, Progressive)
 * - Combo/multiplier scoring
 * - Haptic feedback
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

export const targetPracticeGameManifest: WidgetManifest = {
  id: 'stickernest.target-practice-game',
  name: 'Target Practice Game',
  version: '1.0.0',
  kind: 'react',
  entry: 'builtin:target-practice-game',
  description: 'An immersive VR/AR shooting game with multiple target types, difficulty levels, combo scoring, haptics, and sound effects.',
  author: 'StickerNest',
  inputs: {
    difficulty: {
      type: 'string',
      description: 'Initial difficulty level',
      default: 'medium',
    },
    position: {
      type: 'object',
      description: '3D position [x, y, z]',
      default: { x: 0, y: 0, z: 0 },
    },
  },
  outputs: {
    score: {
      type: 'number',
      description: 'Current game score',
    },
    gameEnd: {
      type: 'object',
      description: 'Game end event with final score and stats',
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
  tags: ['game', 'vr', 'ar', 'spatial', '3d', 'native', 'interactive', 'shooter'],
};

// ============================================================================
// Widget Component (Placeholder for 2D canvas - actual 3D is in SpatialScene)
// ============================================================================

export interface TargetPracticeGameWidgetProps {
  difficulty?: 'easy' | 'medium' | 'hard' | 'progressive';
  onScoreChange?: (score: number) => void;
  onGameEnd?: (score: number, stats: { hits: number; misses: number; maxCombo: number }) => void;
}

/**
 * 2D placeholder component for the Target Practice Game.
 *
 * When this widget is added to the canvas, the actual 3D game
 * is rendered in the SpatialScene. This component shows a preview
 * in the 2D canvas view.
 */
export function TargetPracticeGameWidget({
  difficulty = 'medium',
  onScoreChange,
  onGameEnd,
}: TargetPracticeGameWidgetProps) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: 'linear-gradient(135deg, #1a1625 0%, #2d1f42 100%)',
        borderRadius: 12,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        color: 'white',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        gap: 12,
      }}
    >
      {/* Game Icon */}
      <div style={{ fontSize: 48 }}>🎯</div>

      {/* Title */}
      <h2
        style={{
          margin: 0,
          fontSize: 20,
          fontWeight: 600,
          background: 'linear-gradient(90deg, #8b5cf6, #ec4899)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
        }}
      >
        Target Practice
      </h2>

      {/* Description */}
      <p
        style={{
          margin: 0,
          fontSize: 12,
          color: 'rgba(255,255,255,0.7)',
          textAlign: 'center',
          maxWidth: 280,
        }}
      >
        Enter VR or AR mode to play this immersive shooting game!
      </p>

      {/* Target Types Preview */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          marginTop: 8,
        }}
      >
        {[
          { icon: '🎯', label: 'Standard', color: '#ef4444' },
          { icon: '⚡', label: 'Fast', color: '#22d3ee' },
          { icon: '🛡️', label: 'Tank', color: '#a855f7' },
          { icon: '⭐', label: 'Bonus', color: '#fbbf24' },
          { icon: '💀', label: 'Penalty', color: '#6b7280' },
        ].map(({ icon, label, color }) => (
          <div
            key={label}
            title={label}
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              background: `${color}22`,
              border: `1px solid ${color}44`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 16,
            }}
          >
            {icon}
          </div>
        ))}
      </div>

      {/* Difficulty Badge */}
      <div
        style={{
          marginTop: 8,
          padding: '4px 12px',
          background: 'rgba(139, 92, 246, 0.2)',
          borderRadius: 20,
          fontSize: 11,
          color: '#a78bfa',
          textTransform: 'uppercase',
          letterSpacing: 1,
        }}
      >
        {difficulty}
      </div>

      {/* VR/AR Mode Notice */}
      <div
        style={{
          marginTop: 12,
          padding: '8px 16px',
          background: 'rgba(34, 197, 94, 0.15)',
          borderRadius: 8,
          fontSize: 11,
          color: '#4ade80',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <span>🥽</span>
        <span>Available in VR & AR modes</span>
      </div>
    </div>
  );
}

// ============================================================================
// Widget Export (BuiltinWidget format)
// ============================================================================

export const TargetPracticeGameWidgetExport = {
  manifest: targetPracticeGameManifest,
  component: TargetPracticeGameWidget,
};

export default TargetPracticeGameWidget;
