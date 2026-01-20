/**
 * HomeBuilder Widget - Building Grid Component
 *
 * Renders a 3D grid for precise placement of building elements.
 * Supports grid snapping and visual feedback.
 */

import { useMemo } from 'react';
import { Grid, Line } from '@react-three/drei';
import * as THREE from 'three';
import { useGridConfig } from '../store/useBuildingStore';

interface BuildingGridProps {
  /** Override grid visibility */
  visible?: boolean;
  /** Y position of the grid */
  yPosition?: number;
}

interface SimpleLineGridProps {
  cellSize: number;
  extent: number;
  color: string;
  opacity: number;
  yPosition: number;
  showSections: boolean;
  sectionSize: number;
  lineThickness: number;
  sectionThickness: number;
}

function SimpleLineGrid({
  cellSize,
  extent,
  color,
  opacity,
  yPosition,
  showSections,
  sectionSize,
  lineThickness,
  sectionThickness,
}: SimpleLineGridProps) {
  const lines = useMemo(() => {
    const positions: { points: [number, number, number][]; isSection: boolean }[] = [];
    const halfExtent = extent;
    const hasSections = showSections && sectionSize > 1;
    const sectionInterval = cellSize * Math.max(1, sectionSize);

    for (let i = -halfExtent; i <= halfExtent; i += cellSize) {
      const isSection = hasSections && Math.abs(i % sectionInterval) < 0.001;

      positions.push({
        points: [
          [-halfExtent, yPosition, i],
          [halfExtent, yPosition, i],
        ],
        isSection,
      });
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

  const baseOpacity = Math.max(0, Math.min(1, opacity));
  const regularThickness = Math.max(0.1, lineThickness);
  const majorThickness = Math.max(regularThickness, sectionThickness);
  const sectionOpacity = Math.min(1, baseOpacity * 1.4);

  return (
    <group name="building-grid-lines">
      {lines.map((line, index) => (
        <Line
          key={index}
          points={line.points}
          color={color}
          lineWidth={line.isSection ? majorThickness : regularThickness}
          opacity={line.isSection ? sectionOpacity : baseOpacity}
          transparent
        />
      ))}
    </group>
  );
}

export function BuildingGrid({ visible, yPosition = 0 }: BuildingGridProps) {
  const gridConfig = useGridConfig();

  const isVisible = visible ?? gridConfig.visible;

  if (!isVisible) {
    return null;
  }

  const cellSize = Math.max(0.05, gridConfig.cellSize);
  const extent = Math.max(1, gridConfig.extent);
  const sectionSize = Math.max(1, Math.round(gridConfig.sectionSize));
  const opacity = Math.max(0, Math.min(1, gridConfig.opacity));
  const lineThickness = Math.max(0.1, gridConfig.lineThickness);
  const sectionThickness = Math.max(lineThickness, gridConfig.sectionThickness);
  const gridColor = useMemo(() => {
    const color = new THREE.Color(gridConfig.color);
    color.multiplyScalar(opacity);
    return color;
  }, [gridConfig.color, opacity]);

  if (gridConfig.type === 'simple') {
    return (
      <SimpleLineGrid
        cellSize={cellSize}
        extent={extent}
        color={gridConfig.color}
        opacity={opacity}
        yPosition={yPosition}
        showSections={gridConfig.showSections}
        sectionSize={sectionSize}
        lineThickness={lineThickness}
        sectionThickness={sectionThickness}
      />
    );
  }

  return (
    <Grid
      position={[0, yPosition + 0.001, 0]}
      args={[extent * 2, extent * 2]}
      cellSize={cellSize}
      cellThickness={lineThickness}
      cellColor={gridColor}
      sectionSize={gridConfig.showSections ? cellSize * sectionSize : cellSize}
      sectionThickness={gridConfig.showSections ? sectionThickness : lineThickness}
      sectionColor={gridColor}
      fadeDistance={extent}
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

  if (!gridConfig.visible) {
    return null;
  }

  const cellSize = Math.max(0.05, gridConfig.cellSize);
  const extent = Math.max(1, gridConfig.extent);
  const sectionSize = Math.max(1, Math.round(gridConfig.sectionSize));
  const opacity = Math.max(0, Math.min(1, gridConfig.opacity));
  const lineThickness = Math.max(0.1, gridConfig.lineThickness);
  const sectionThickness = Math.max(lineThickness, gridConfig.sectionThickness);

  return (
    <SimpleLineGrid
      cellSize={cellSize}
      extent={extent}
      color={gridConfig.color}
      opacity={opacity}
      yPosition={yPosition}
      showSections={gridConfig.showSections}
      sectionSize={sectionSize}
      lineThickness={lineThickness}
      sectionThickness={sectionThickness}
    />
  );
}
