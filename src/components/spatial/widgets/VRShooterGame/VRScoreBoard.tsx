/**
 * VRScoreBoard - Enhanced Game Score Display
 *
 * A 3D score display panel with:
 * - Score with multiplier
 * - Combo indicator
 * - Stats (hits, misses, accuracy)
 * - Timer with warning colors
 * - Difficulty selector
 * - Start/Reset buttons
 */

import React, { useState } from 'react';
import { Text, RoundedBox } from '@react-three/drei';
import type { GameState, Difficulty } from './types';

// ============================================================================
// Types
// ============================================================================

export interface VRScoreBoardProps {
  position?: [number, number, number];
  gameState: GameState;
  onStart?: () => void;
  onReset?: () => void;
  onDifficultyChange?: (difficulty: Difficulty) => void;
  accentColor?: string;
}

// ============================================================================
// Component
// ============================================================================

export function VRScoreBoard({
  position = [0, 2, -2],
  gameState,
  onStart,
  onReset,
  onDifficultyChange,
  accentColor = '#8b5cf6',
}: VRScoreBoardProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const { score, hits, misses, timeLeft, isPlaying, combo, multiplier, wave, difficulty } = gameState;

  const accuracy = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 0;

  const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'progressive'];
  const difficultyColors: Record<Difficulty, string> = {
    easy: '#22c55e',
    medium: '#f59e0b',
    hard: '#ef4444',
    progressive: '#8b5cf6',
  };

  return (
    <group position={position}>
      {/* Background panel */}
      <RoundedBox args={[1, 0.7, 0.03]} radius={0.02} smoothness={4}>
        <meshStandardMaterial
          color="#1a1625"
          metalness={0.1}
          roughness={0.8}
          transparent
          opacity={0.95}
        />
      </RoundedBox>

      {/* Glow border */}
      <RoundedBox args={[1.02, 0.72, 0.02]} radius={0.025} smoothness={4} position={[0, 0, -0.01]}>
        <meshBasicMaterial color={accentColor} transparent opacity={0.3} />
      </RoundedBox>

      {/* Title with wave indicator */}
      <Text
        position={[0, 0.28, 0.02]}
        fontSize={0.045}
        color={accentColor}
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        {isPlaying && difficulty === 'progressive' ? `WAVE ${wave}` : 'SHOOTER GAME'}
      </Text>

      {/* Score with multiplier */}
      <group position={[0, 0.15, 0.02]}>
        <Text
          position={[0, 0, 0]}
          fontSize={0.08}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
        >
          {score.toString().padStart(5, '0')}
        </Text>
        {multiplier > 1 && (
          <Text
            position={[0.35, 0, 0]}
            fontSize={0.035}
            color="#fbbf24"
            anchorX="left"
            anchorY="middle"
          >
            x{multiplier.toFixed(1)}
          </Text>
        )}
      </group>

      {/* Combo indicator */}
      {combo > 1 && (
        <Text
          position={[0, 0.02, 0.02]}
          fontSize={0.04}
          color="#22d3ee"
          anchorX="center"
          anchorY="middle"
        >
          COMBO x{combo}
        </Text>
      )}

      {/* Stats row */}
      <group position={[0, -0.08, 0.02]}>
        <Text position={[-0.3, 0, 0]} fontSize={0.022} color="#22c55e" anchorX="center">
          Hits: {hits}
        </Text>
        <Text position={[0, 0, 0]} fontSize={0.022} color="#ef4444" anchorX="center">
          Miss: {misses}
        </Text>
        <Text position={[0.3, 0, 0]} fontSize={0.022} color="#fbbf24" anchorX="center">
          {accuracy}%
        </Text>
      </group>

      {/* Timer */}
      <Text
        position={[0, -0.16, 0.02]}
        fontSize={0.04}
        color={timeLeft <= 10 ? '#ef4444' : '#9ca3af'}
        anchorX="center"
      >
        {timeLeft}s
      </Text>

      {/* Difficulty selector (only when not playing) */}
      {!isPlaying && (
        <group position={[0, -0.24, 0.02]}>
          {difficulties.map((diff, i) => (
            <group key={diff} position={[(i - 1.5) * 0.22, 0, 0]}>
              <RoundedBox
                args={[0.18, 0.04, 0.008]}
                radius={0.005}
                smoothness={4}
                onClick={(e) => {
                  e.stopPropagation();
                  onDifficultyChange?.(diff);
                }}
                onPointerEnter={() => setHovered(diff)}
                onPointerLeave={() => setHovered(null)}
              >
                <meshStandardMaterial
                  color={difficulty === diff ? difficultyColors[diff] : (hovered === diff ? '#374151' : '#1f2937')}
                  metalness={0.2}
                  roughness={0.5}
                />
              </RoundedBox>
              <Text
                position={[0, 0, 0.01]}
                fontSize={0.018}
                color={difficulty === diff ? '#ffffff' : '#9ca3af'}
                anchorX="center"
                anchorY="middle"
              >
                {diff.toUpperCase()}
              </Text>
            </group>
          ))}
        </group>
      )}

      {/* Start/Reset button */}
      <group position={[0, -0.31, 0.02]}>
        <RoundedBox
          args={[0.28, 0.06, 0.01]}
          radius={0.01}
          smoothness={4}
          onClick={(e) => {
            e.stopPropagation();
            if (isPlaying) {
              onReset?.();
            } else {
              onStart?.();
            }
          }}
          onPointerEnter={() => setHovered('button')}
          onPointerLeave={() => setHovered(null)}
        >
          <meshStandardMaterial
            color={hovered === 'button' ? '#7c3aed' : isPlaying ? '#ef4444' : '#22c55e'}
            metalness={0.2}
            roughness={0.5}
          />
        </RoundedBox>
        <Text
          position={[0, 0, 0.01]}
          fontSize={0.028}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
        >
          {isPlaying ? 'RESET' : 'START'}
        </Text>
      </group>
    </group>
  );
}

export default VRScoreBoard;
