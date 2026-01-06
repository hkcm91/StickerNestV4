/**
 * SpatialGrid - Core Grid Component for 3D Scenes
 *
 * A reusable grid component that renders in 3D space.
 * Uses the centralized useGridStore for configuration.
 *
 * Features:
 * - Configurable cell size, color, and extent
 * - Section lines for visual hierarchy
 * - Fade at edges for clean appearance
 * - Works in VR, AR, and desktop modes
 * - Can be used by any widget that needs grid reference
 */

import { useMemo } from 'react';
import { Grid, Line } from '@react-three/drei';
import * as THREE from 'three';
import { useGridConfig, useGridVisible } from '../../../state/useGridStore';

// ============================================================================
// Types
// ============================================================================

export interface SpatialGridProps {
  /** Override grid visibility (uses store value if not specified) */
  visible?: boolean;
  /** Y position of the grid plane */
  yPosition?: number;
  /** Override cell size */
  cellSize?: number;
  /** Override grid color */
  color?: string;
  /** Override opacity */
  opacity?: number;
  /** Override extent */
  extent?: number;
  /** Whether to use the drei Grid component (fancy) or simple lines */
  variant?: 'fancy' | 'simple';
}

// ============================================================================
// Simple Line Grid (lighter weight)
// ============================================================================

interface SimpleGridProps {
  cellSize: number;
  extent: number;
  color: string;
  opacity: number;
  yPosition: number;
  showSections: boolean;
  sectionSize: number;
}

function SimpleLineGrid({
  cellSize,
  extent,
  color,
  opacity,
  yPosition,
  showSections,
  sectionSize,
}: SimpleGridProps) {
  const lines = useMemo(() => {
    const positions: { points: [number, number, number][]; isSection: boolean }[] = [];
    const halfExtent = extent;

    // Generate grid lines
    for (let i = -halfExtent; i <= halfExtent; i += cellSize) {
      const isSection = showSections && Math.abs(i % (cellSize * sectionSize)) < 0.001;

      // Lines along X axis
      positions.push({
        points: [
          [-halfExtent, yPosition, i],
          [halfExtent, yPosition, i],
        ],
        isSection,
      });

      // Lines along Z axis
      positions.push({
        points: [
          [i, yPosition, -halfExtent],
          [i, yPosition, halfExtent],
        ],
        isSection,
      });
    }

    return positions;
  }, [cellSize, extent, yPosition, showSections, sectionSize]);

  const colorObj = useMemo(() => new THREE.Color(color), [color]);

  return (
    <group name="spatial-grid-simple">
      {lines.map((line, index) => (
        <Line
          key={index}
          points={line.points}
          color={colorObj}
          lineWidth={line.isSection ? 2 : 1}
          opacity={line.isSection ? opacity * 1.5 : opacity}
          transparent
        />
      ))}
    </group>
  );
}

// ============================================================================
// Main SpatialGrid Component
// ============================================================================

export function SpatialGrid({
  visible: visibleOverride,
  yPosition = 0,
  cellSize: cellSizeOverride,
  color: colorOverride,
  opacity: opacityOverride,
  extent: extentOverride,
  variant = 'fancy',
}: SpatialGridProps) {
  const gridConfig = useGridConfig();
  const storeVisible = useGridVisible();

  // Use overrides or fall back to store values
  const visible = visibleOverride ?? storeVisible;
  const cellSize = cellSizeOverride ?? gridConfig.cellSize;
  const color = colorOverride ?? gridConfig.color;
  const opacity = opacityOverride ?? gridConfig.opacity;
  const extent = extentOverride ?? gridConfig.extent;

  // Don't render if not visible or not enabled
  if (!visible || !gridConfig.enabled) {
    return null;
  }

  if (variant === 'simple') {
    return (
      <SimpleLineGrid
        cellSize={cellSize}
        extent={extent}
        color={color}
        opacity={opacity}
        yPosition={yPosition}
        showSections={gridConfig.showSections}
        sectionSize={gridConfig.sectionSize}
      />
    );
  }

  // Fancy grid using drei's Grid component
  return (
    <Grid
      name="spatial-grid-fancy"
      position={[0, yPosition + 0.001, 0]}
      args={[extent * 2, extent * 2]}
      cellSize={cellSize}
      cellThickness={0.6}
      cellColor={color}
      sectionSize={gridConfig.showSections ? cellSize * gridConfig.sectionSize : cellSize}
      sectionThickness={1.2}
      sectionColor={color}
      fadeDistance={extent}
      fadeStrength={1}
      followCamera={false}
      infiniteGrid={false}
    />
  );
}

// ============================================================================
// Grid Marker Component (shows grid cell highlight)
// ============================================================================

export interface GridCellMarkerProps {
  /** Position of the cell center */
  position: [number, number, number];
  /** Cell size (optional, uses store if not provided) */
  cellSize?: number;
  /** Marker color */
  color?: string;
  /** Marker opacity */
  opacity?: number;
}

export function GridCellMarker({
  position,
  cellSize: cellSizeOverride,
  color = '#22c55e',
  opacity = 0.5,
}: GridCellMarkerProps) {
  const gridConfig = useGridConfig();
  const cellSize = cellSizeOverride ?? gridConfig.cellSize;

  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[cellSize * 0.9, cellSize * 0.9]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} side={THREE.DoubleSide} />
    </mesh>
  );
}

// ============================================================================
// Grid Point Marker (shows snap point)
// ============================================================================

export interface GridPointMarkerProps {
  /** Position of the grid point */
  position: [number, number, number];
  /** Marker size */
  size?: number;
  /** Marker color */
  color?: string;
  /** Whether to animate */
  pulse?: boolean;
}

export function GridPointMarker({
  position,
  size = 0.05,
  color = '#8b5cf6',
  pulse = false,
}: GridPointMarkerProps) {
  return (
    <group position={position}>
      {/* Ring marker */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[size * 0.5, size, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.8} side={THREE.DoubleSide} />
      </mesh>
      {/* Center dot */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[size * 0.3, 16]} />
        <meshBasicMaterial color={color} transparent opacity={1} />
      </mesh>
    </group>
  );
}

export default SpatialGrid;
