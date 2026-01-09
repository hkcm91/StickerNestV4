/**
 * HomeBuilder Widget - Building Grid Component
 *
 * Renders a 3D grid for precise placement of building elements.
 * Supports grid snapping and visual feedback.
 */

import { useMemo } from 'react';
import { Grid } from '@react-three/drei';
import { useGridConfig } from '../store/useBuildingStore';

interface BuildingGridProps {
  /** Override grid visibility */
  visible?: boolean;
  /** Y position of the grid */
  yPosition?: number;
}

export function BuildingGrid({ visible, yPosition = 0 }: BuildingGridProps) {
  const gridConfig = useGridConfig();

  const isVisible = visible ?? gridConfig.visible;

  if (!isVisible || !gridConfig.enabled) {
    return null;
  }

  return (
    <Grid
      position={[0, yPosition + 0.001, 0]}
      args={[gridConfig.extent * 2, gridConfig.extent * 2]}
      cellSize={gridConfig.cellSize}
      cellThickness={0.5}
      cellColor={gridConfig.color}
      sectionSize={gridConfig.cellSize * 4}
      sectionThickness={1}
      sectionColor={gridConfig.color}
      fadeDistance={gridConfig.extent}
      fadeStrength={1}
      followCamera={false}
      infiniteGrid={false}
    />
  );
}

/**
 * Simple line-based grid for lighter rendering
 */
export function BuildingGridLines({ yPosition = 0 }: { yPosition?: number }) {
  const gridConfig = useGridConfig();

  const lines = useMemo(() => {
    if (!gridConfig.enabled || !gridConfig.visible) return [];

    const { cellSize, extent } = gridConfig;
    const linePositions: [number, number, number, number, number, number][] = [];

    // Generate grid lines
    for (let i = -extent; i <= extent; i += cellSize) {
      // X-axis lines (along Z)
      linePositions.push([i, yPosition, -extent, i, yPosition, extent]);
      // Z-axis lines (along X)
      linePositions.push([-extent, yPosition, i, extent, yPosition, i]);
    }

    return linePositions;
  }, [gridConfig, yPosition]);

  if (!gridConfig.enabled || !gridConfig.visible) {
    return null;
  }

  return (
    <group name="building-grid-lines">
      {lines.map((line, index) => (
        <line key={index}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              array={new Float32Array([line[0], line[1], line[2], line[3], line[4], line[5]])}
              itemSize={3}
              count={2}
            />
          </bufferGeometry>
          <lineBasicMaterial
            color={gridConfig.color}
            transparent
            opacity={gridConfig.opacity}
          />
        </line>
      ))}
    </group>
  );
}
