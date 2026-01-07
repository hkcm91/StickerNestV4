/**
 * StickerNest - Dart Board Game Widget
 *
 * A native 3D widget for the VR/AR dart board experience.
 * This widget wraps the DartBoardGame component and can be added
 * from the 3D widget library during immersive sessions.
 *
 * Features:
 * - Realistic dart throwing physics
 * - Haptic feedback on throw and hit
 * - Automatic dart spawning
 * - Score tracking
 * - Sound effects
 *
 * This is a "native 3D widget" - it renders directly in Three.js.
 */

import React from 'react';
import type { WidgetManifest } from '../../../types/manifest';

// ============================================================================
// Widget Manifest
// ============================================================================

export const dartBoardGameManifest: WidgetManifest = {
    id: 'stickernest.dart-board-game',
    name: 'Dart Board',
    version: '1.0.0',
    kind: 'react',
    entry: 'builtin:dart-board-game',
    description: 'An immersive VR/AR dart board game with realistic throwing physics, haptics, and automatic dart spawning.',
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
            description: 'Current score',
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
    tags: ['game', 'vr', 'ar', 'spatial', '3d', 'native', 'interactive', 'sports', 'darts'],
};

// ============================================================================
// Widget Component (Placeholder for 2D canvas)
// ============================================================================

export interface DartBoardGameWidgetProps {
    onScoreChange?: (score: number) => void;
}

/**
 * 2D placeholder component for the Dart Board Game.
 */
export function DartBoardGameWidget({
    onScoreChange,
}: DartBoardGameWidgetProps) {
    return (
        <div
            style={{
                width: '100%',
                height: '100%',
                background: 'linear-gradient(135deg, #2c0b0e 0%, #4a1015 50%, #6d1b20 100%)',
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
            {/* Background pattern */}
            <div
                style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundImage: `repeating-radial-gradient(
            circle at center,
            transparent 0,
            transparent 10px,
            rgba(255,255,255,0.03) 10px,
            rgba(255,255,255,0.03) 11px
          )`,
                    pointerEvents: 'none',
                }}
            />

            {/* Game Icon */}
            <div style={{ fontSize: 48, zIndex: 1 }}>🎯</div>

            {/* Title */}
            <h2
                style={{
                    margin: 0,
                    fontSize: 22,
                    fontWeight: 700,
                    color: '#fca5a5',
                    textShadow: '0 2px 4px rgba(0,0,0,0.3)',
                    zIndex: 1,
                }}
            >
                Dart Board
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
                Test your aim! Throw darts with realistic physics and haptics.
            </p>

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
                {['Realistic Throwing', 'Haptics', 'Auto-Spawn', 'Scoring'].map((feature) => (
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
        </div>
    );
}

// ============================================================================
// Widget Export (BuiltinWidget format)
// ============================================================================

export const DartBoardGameWidgetExport = {
    manifest: dartBoardGameManifest,
    component: DartBoardGameWidget,
};

export default DartBoardGameWidget;
