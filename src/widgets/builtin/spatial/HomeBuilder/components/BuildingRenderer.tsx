/**
 * HomeBuilder Widget - Building Renderer
 *
 * Renders all building elements (walls, floors) with physics.
 * Wraps content in Rapier Physics provider.
 */

import { Suspense } from 'react';
import { Physics } from '@react-three/rapier';
import {
  useWalls,
  useFloors,
  usePlacementState,
  useBuildingMode,
  useSelectionState,
  useBuildingStore,
} from '../store/useBuildingStore';
import { WallSegment3D, WallPreview } from './WallSegment3D';
import { FloorSection3D, FloorPreview } from './FloorSection3D';
import { SpatialGrid } from '../../../../../components/spatial/scene/SpatialGrid';
import { WALL_HEIGHT, WALL_THICKNESS, FLOOR_THICKNESS } from '../types';

interface BuildingRendererProps {
  /** Enable physics simulation */
  physicsEnabled?: boolean;
  /** Show placement grid */
  showGrid?: boolean;
  /** Physics debug mode */
  debug?: boolean;
}

export function BuildingRenderer({
  physicsEnabled = true,
  showGrid = true,
  debug = false,
}: BuildingRendererProps) {
  const walls = useWalls();
  const floors = useFloors();
  const mode = useBuildingMode();
  const placement = usePlacementState();
  const selection = useSelectionState();

  const select = useBuildingStore((s) => s.select);
  const deselect = useBuildingStore((s) => s.deselect);
  const clearSelection = useBuildingStore((s) => s.clearSelection);
  const setHovered = useBuildingStore((s) => s.setHovered);
  const removeWall = useBuildingStore((s) => s.removeWall);
  const removeFloor = useBuildingStore((s) => s.removeFloor);
  const wallHeight = useBuildingStore((s) => s.wallHeight);
  const wallThickness = useBuildingStore((s) => s.wallThickness);

  const handleElementClick = (id: string, type: 'wall' | 'floor') => {
    if (mode === 'erase') {
      if (type === 'wall') {
        removeWall(id);
      } else {
        removeFloor(id);
      }
    } else if (mode === 'select') {
      if (selection.selectedIds.includes(id)) {
        deselect(id);
      } else {
        select(id);
      }
    }
  };

  const content = (
    <>
      {/* Grid - uses core SpatialGrid from context */}
      {showGrid && <SpatialGrid yPosition={0.001} />}

      {/* Ambient light */}
      <ambientLight intensity={0.6} />
      <directionalLight position={[10, 20, 10]} intensity={0.8} castShadow />

      {/* Existing walls */}
      {walls.map((wall) => (
        <WallSegment3D
          key={wall.id}
          wall={wall}
          selected={selection.selectedIds.includes(wall.id)}
          hovered={selection.hoveredId === wall.id}
          onClick={() => handleElementClick(wall.id, 'wall')}
          onPointerEnter={() => setHovered(wall.id)}
          onPointerLeave={() => setHovered(null)}
        />
      ))}

      {/* Existing floors */}
      {floors.map((floor) => (
        <FloorSection3D
          key={floor.id}
          floor={floor}
          selected={selection.selectedIds.includes(floor.id)}
          hovered={selection.hoveredId === floor.id}
          onClick={() => handleElementClick(floor.id, 'floor')}
          onPointerEnter={() => setHovered(floor.id)}
          onPointerLeave={() => setHovered(null)}
        />
      ))}

      {/* Wall preview during placement */}
      {mode === 'wall' && placement.isPlacing && placement.startPoint && placement.previewPoint && (
        <WallPreview
          startPoint={placement.startPoint}
          endPoint={placement.previewPoint}
          height={wallHeight}
          thickness={wallThickness}
        />
      )}

      {/* Floor preview during placement */}
      {mode === 'floor' && placement.isPlacing && (
        <FloorPreview
          points={placement.points}
          previewPoint={placement.previewPoint}
          thickness={FLOOR_THICKNESS}
          yPosition={0}
          valid={placement.points.length >= 2}
        />
      )}
    </>
  );

  // Wrap with physics if enabled
  if (physicsEnabled) {
    return (
      <Suspense fallback={null}>
        <Physics gravity={[0, -9.81, 0]} debug={debug}>
          {content}
        </Physics>
      </Suspense>
    );
  }

  return <>{content}</>;
}

/**
 * Standalone building scene without physics wrapper
 * (for when physics is provided by parent)
 */
export function BuildingScene({ showGrid = true }: { showGrid?: boolean }) {
  const walls = useWalls();
  const floors = useFloors();
  const mode = useBuildingMode();
  const placement = usePlacementState();
  const selection = useSelectionState();

  const select = useBuildingStore((s) => s.select);
  const deselect = useBuildingStore((s) => s.deselect);
  const setHovered = useBuildingStore((s) => s.setHovered);
  const removeWall = useBuildingStore((s) => s.removeWall);
  const removeFloor = useBuildingStore((s) => s.removeFloor);
  const wallHeight = useBuildingStore((s) => s.wallHeight);
  const wallThickness = useBuildingStore((s) => s.wallThickness);

  const handleElementClick = (id: string, type: 'wall' | 'floor') => {
    if (mode === 'erase') {
      if (type === 'wall') {
        removeWall(id);
      } else {
        removeFloor(id);
      }
    } else if (mode === 'select') {
      if (selection.selectedIds.includes(id)) {
        deselect(id);
      } else {
        select(id);
      }
    }
  };

  return (
    <>
      {/* Grid - uses core SpatialGrid from context */}
      {showGrid && <SpatialGrid yPosition={0.001} />}

      {walls.map((wall) => (
        <WallSegment3D
          key={wall.id}
          wall={wall}
          selected={selection.selectedIds.includes(wall.id)}
          hovered={selection.hoveredId === wall.id}
          onClick={() => handleElementClick(wall.id, 'wall')}
          onPointerEnter={() => setHovered(wall.id)}
          onPointerLeave={() => setHovered(null)}
        />
      ))}

      {floors.map((floor) => (
        <FloorSection3D
          key={floor.id}
          floor={floor}
          selected={selection.selectedIds.includes(floor.id)}
          hovered={selection.hoveredId === floor.id}
          onClick={() => handleElementClick(floor.id, 'floor')}
          onPointerEnter={() => setHovered(floor.id)}
          onPointerLeave={() => setHovered(null)}
        />
      ))}

      {mode === 'wall' && placement.isPlacing && placement.startPoint && placement.previewPoint && (
        <WallPreview
          startPoint={placement.startPoint}
          endPoint={placement.previewPoint}
          height={wallHeight}
          thickness={wallThickness}
        />
      )}

      {mode === 'floor' && placement.isPlacing && (
        <FloorPreview
          points={placement.points}
          previewPoint={placement.previewPoint}
          thickness={FLOOR_THICKNESS}
          yPosition={0}
          valid={placement.points.length >= 2}
        />
      )}
    </>
  );
}
