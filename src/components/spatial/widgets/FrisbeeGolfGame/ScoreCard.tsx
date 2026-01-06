/**
 * ScoreCard - 3D Score Display for Disc Golf
 *
 * Displays game information including:
 * - Current hole and par
 * - Stroke count
 * - Distance to basket
 * - Score relative to par
 * - Disc selector
 * - Start/Reset controls
 */

import React, { useState, useMemo } from 'react';
import { Text, RoundedBox } from '@react-three/drei';
import type { GameState, DiscConfig, HoleConfig } from './types';
import { DISC_CONFIGS, getScoreName, getScoreColor } from './types';
import { DiscPreview } from './Disc';

// ============================================================================
// Types
// ============================================================================

export interface ScoreCardProps {
  position?: [number, number, number];
  gameState: GameState;
  currentHole: HoleConfig;
  distanceToBasket: number;
  onStart?: () => void;
  onReset?: () => void;
  onNextHole?: () => void;
  onDiscSelect?: (disc: DiscConfig) => void;
  accentColor?: string;
}

// ============================================================================
// Sub-components
// ============================================================================

interface StatDisplayProps {
  label: string;
  value: string | number;
  color?: string;
  position: [number, number, number];
  fontSize?: number;
}

function StatDisplay({ label, value, color = '#9ca3af', position, fontSize = 0.025 }: StatDisplayProps) {
  return (
    <group position={position}>
      <Text
        fontSize={fontSize * 0.7}
        color="#6b7280"
        anchorX="center"
        anchorY="bottom"
      >
        {label}
      </Text>
      <Text
        position={[0, -0.03, 0]}
        fontSize={fontSize}
        color={color}
        anchorX="center"
        anchorY="top"
        fontWeight="bold"
      >
        {String(value)}
      </Text>
    </group>
  );
}

interface ButtonProps {
  label: string;
  onClick: () => void;
  color: string;
  hoverColor: string;
  position: [number, number, number];
  width?: number;
}

function Button3D({ label, onClick, color, hoverColor, position, width = 0.2 }: ButtonProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <group position={position}>
      <RoundedBox
        args={[width, 0.05, 0.01]}
        radius={0.008}
        smoothness={4}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <meshStandardMaterial
          color={hovered ? hoverColor : color}
          metalness={0.2}
          roughness={0.5}
        />
      </RoundedBox>
      <Text
        position={[0, 0, 0.01]}
        fontSize={0.022}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
      >
        {label}
      </Text>
    </group>
  );
}

interface DiscSelectorProps {
  selectedDisc: DiscConfig;
  onSelect: (disc: DiscConfig) => void;
  position: [number, number, number];
}

function DiscSelector({ selectedDisc, onSelect, position }: DiscSelectorProps) {
  const discs = Object.values(DISC_CONFIGS);

  return (
    <group position={position}>
      <Text
        position={[0, 0.08, 0]}
        fontSize={0.02}
        color="#9ca3af"
        anchorX="center"
      >
        SELECT DISC
      </Text>

      {discs.map((disc, i) => {
        const x = (i - (discs.length - 1) / 2) * 0.12;
        const isSelected = disc.id === selectedDisc.id;

        return (
          <group key={disc.id} position={[x, 0, 0]}>
            <DiscPreview
              config={disc}
              scale={0.6}
              onClick={() => onSelect(disc)}
              isSelected={isSelected}
            />
            <Text
              position={[0, -0.08, 0]}
              fontSize={0.015}
              color={isSelected ? '#8b5cf6' : '#6b7280'}
              anchorX="center"
            >
              {disc.type.charAt(0).toUpperCase() + disc.type.slice(1)}
            </Text>
          </group>
        );
      })}
    </group>
  );
}

// ============================================================================
// Main ScoreCard Component
// ============================================================================

export function ScoreCard({
  position = [0, 1.8, -1],
  gameState,
  currentHole,
  distanceToBasket,
  onStart,
  onReset,
  onNextHole,
  onDiscSelect,
  accentColor = '#8b5cf6',
}: ScoreCardProps) {
  const {
    phase,
    currentStrokes,
    totalStrokes,
    totalRelativeToPar,
    selectedDisc,
    currentHole: holeNumber,
    totalHoles,
  } = gameState;

  const isPlaying = phase === 'playing' || phase === 'throwing' || phase === 'flying';
  const isScored = phase === 'scored';
  const isComplete = phase === 'complete';

  // Calculate score display
  const scoreDisplay = useMemo(() => {
    if (totalRelativeToPar === 0) return 'E';
    if (totalRelativeToPar > 0) return `+${totalRelativeToPar}`;
    return String(totalRelativeToPar);
  }, [totalRelativeToPar]);

  const scoreColor = getScoreColor(totalRelativeToPar);

  return (
    <group position={position}>
      {/* Background panel */}
      <RoundedBox args={[0.8, 0.55, 0.02]} radius={0.02} smoothness={4}>
        <meshStandardMaterial
          color="#1a1625"
          metalness={0.1}
          roughness={0.8}
          transparent
          opacity={0.95}
        />
      </RoundedBox>

      {/* Glow border */}
      <RoundedBox args={[0.82, 0.57, 0.015]} radius={0.025} smoothness={4} position={[0, 0, -0.01]}>
        <meshBasicMaterial color={accentColor} transparent opacity={0.3} />
      </RoundedBox>

      {/* Title */}
      <Text
        position={[0, 0.22, 0.02]}
        fontSize={0.035}
        color={accentColor}
        anchorX="center"
        fontWeight="bold"
      >
        FRISBEE GOLF
      </Text>

      {/* Hole info */}
      <group position={[0, 0.14, 0.02]}>
        <Text
          fontSize={0.05}
          color="#ffffff"
          anchorX="center"
          fontWeight="bold"
        >
          Hole {holeNumber} / {totalHoles}
        </Text>
        <Text
          position={[0, -0.04, 0]}
          fontSize={0.02}
          color="#9ca3af"
          anchorX="center"
        >
          Par {currentHole.par} • {currentHole.distance}m
        </Text>
      </group>

      {/* Stats row */}
      {isPlaying && (
        <group position={[0, 0.02, 0.02]}>
          <StatDisplay
            label="STROKES"
            value={currentStrokes}
            color="#ffffff"
            position={[-0.25, 0, 0]}
          />
          <StatDisplay
            label="DISTANCE"
            value={`${Math.round(distanceToBasket)}m`}
            color="#22d3ee"
            position={[0, 0, 0]}
          />
          <StatDisplay
            label="TOTAL"
            value={scoreDisplay}
            color={scoreColor}
            position={[0.25, 0, 0]}
          />
        </group>
      )}

      {/* Hole scored display */}
      {isScored && (
        <group position={[0, 0, 0.02]}>
          <Text
            fontSize={0.06}
            color={getScoreColor(currentStrokes - currentHole.par)}
            anchorX="center"
            fontWeight="bold"
          >
            {getScoreName(currentStrokes - currentHole.par)}
          </Text>
          <Text
            position={[0, -0.06, 0]}
            fontSize={0.03}
            color="#9ca3af"
            anchorX="center"
          >
            {currentStrokes} stroke{currentStrokes !== 1 ? 's' : ''}
          </Text>
        </group>
      )}

      {/* Game complete display */}
      {isComplete && (
        <group position={[0, 0, 0.02]}>
          <Text
            fontSize={0.04}
            color="#fbbf24"
            anchorX="center"
            fontWeight="bold"
          >
            ROUND COMPLETE!
          </Text>
          <Text
            position={[0, -0.05, 0]}
            fontSize={0.06}
            color={scoreColor}
            anchorX="center"
            fontWeight="bold"
          >
            {totalStrokes} ({scoreDisplay})
          </Text>
        </group>
      )}

      {/* Disc selector (only in menu/between holes) */}
      {(phase === 'menu' || isScored) && onDiscSelect && (
        <DiscSelector
          selectedDisc={selectedDisc}
          onSelect={onDiscSelect}
          position={[0, -0.08, 0.03]}
        />
      )}

      {/* Action buttons */}
      <group position={[0, -0.22, 0.02]}>
        {phase === 'menu' && onStart && (
          <Button3D
            label="START ROUND"
            onClick={onStart}
            color="#22c55e"
            hoverColor="#16a34a"
            position={[0, 0, 0]}
            width={0.25}
          />
        )}

        {isScored && !isComplete && onNextHole && (
          <Button3D
            label="NEXT HOLE"
            onClick={onNextHole}
            color="#22c55e"
            hoverColor="#16a34a"
            position={[0.12, 0, 0]}
            width={0.2}
          />
        )}

        {(isPlaying || isScored || isComplete) && onReset && (
          <Button3D
            label={isComplete ? 'NEW ROUND' : 'RESET'}
            onClick={onReset}
            color={isComplete ? '#22c55e' : '#ef4444'}
            hoverColor={isComplete ? '#16a34a' : '#dc2626'}
            position={[isScored && !isComplete ? -0.12 : 0, 0, 0]}
            width={0.15}
          />
        )}
      </group>

      {/* Instructions (when not playing) */}
      {phase === 'menu' && (
        <Text
          position={[0, -0.3, 0.02]}
          fontSize={0.015}
          color="#6b7280"
          anchorX="center"
          maxWidth={0.7}
          textAlign="center"
        >
          Grab disc with grip button, swing and release to throw
        </Text>
      )}

      {/* Hole description */}
      {currentHole.description && phase === 'menu' && (
        <Text
          position={[0, 0.05, 0.02]}
          fontSize={0.018}
          color="#9ca3af"
          anchorX="center"
          fontStyle="italic"
        >
          {currentHole.description}
        </Text>
      )}
    </group>
  );
}

export default ScoreCard;
