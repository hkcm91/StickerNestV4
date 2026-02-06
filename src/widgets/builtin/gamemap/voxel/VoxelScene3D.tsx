/**
 * VoxelScene3D - Three.js 3D voxel renderer component
 *
 * Renders a voxel world using InstancedMesh for performance.
 * Handles raycasting for voxel placement/removal, ghost preview,
 * grid floor, elevation plane, and orbit camera controls.
 *
 * This component runs INSIDE a <Canvas> from @react-three/fiber.
 */

import { useRef, useMemo, useEffect, useCallback, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { OrbitControls, Grid } from '@react-three/drei';
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface VoxelData {
  blockId: string;
  color: string;
  transparent?: boolean;
  opacity?: number;
}

export interface VoxelScene3DProps {
  /** Voxel data keyed by "x,y,z" */
  voxels: Map<string, VoxelData>;
  /** Current active block color for placement */
  activeBlockColor: string;
  /** Current elevation level being edited */
  activeElevation: number;
  /** Grid size (width/depth in voxels) */
  gridSize: number;
  /** Max height (number of elevation levels) */
  maxHeight: number;
  /** Show grid floor */
  showGrid?: boolean;
  /** Show elevation plane indicator */
  showElevationPlane?: boolean;
  /** Show wireframe on voxels */
  showWireframe?: boolean;
  /** Called when user clicks to place a voxel */
  onPlace?: (x: number, y: number, z: number) => void;
  /** Called when user right-clicks to remove a voxel */
  onRemove?: (x: number, y: number, z: number) => void;
  /** Called when user hovers a voxel face */
  onHover?: (
    x: number,
    y: number,
    z: number,
    face: 'top' | 'bottom' | 'left' | 'right' | 'front' | 'back',
  ) => void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Parse a "x,y,z" key into a numeric triple. */
function parseVoxelKey(key: string): [number, number, number] {
  const parts = key.split(',');
  return [Number(parts[0]), Number(parts[1]), Number(parts[2])];
}

/** Map a face index from Three.js BoxGeometry to a named face. */
function faceIndexToName(
  faceIndex: number,
): 'right' | 'left' | 'top' | 'bottom' | 'front' | 'back' {
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z
  // Each face uses 2 triangles so faceIndex 0-1 = +x, 2-3 = -x, etc.
  const fi = Math.floor(faceIndex / 2);
  const names: Array<'right' | 'left' | 'top' | 'bottom' | 'front' | 'back'> =
    ['right', 'left', 'top', 'bottom', 'front', 'back'];
  return names[fi] ?? 'top';
}

/** Get the normal offset for a given face name. */
function faceNormal(
  face: 'right' | 'left' | 'top' | 'bottom' | 'front' | 'back',
): [number, number, number] {
  switch (face) {
    case 'right':
      return [1, 0, 0];
    case 'left':
      return [-1, 0, 0];
    case 'top':
      return [0, 1, 0];
    case 'bottom':
      return [0, -1, 0];
    case 'front':
      return [0, 0, 1];
    case 'back':
      return [0, 0, -1];
  }
}

// Shared geometry and materials (created once, reused across renders)
const _sharedBoxGeometry = new THREE.BoxGeometry(1, 1, 1);
const _tempMatrix = new THREE.Matrix4();
const _tempColor = new THREE.Color();

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

/**
 * InstancedVoxels renders all opaque or all transparent voxels via InstancedMesh.
 */
interface InstancedVoxelsProps {
  entries: Array<{ x: number; y: number; z: number; color: string; opacity: number }>;
  transparent: boolean;
  showWireframe: boolean;
  onPointerMove?: (e: ThreeEvent<PointerEvent>) => void;
  onClick?: (e: ThreeEvent<MouseEvent>) => void;
  onContextMenu?: (e: ThreeEvent<MouseEvent>) => void;
}

function InstancedVoxels({
  entries,
  transparent,
  showWireframe,
  onPointerMove,
  onClick,
  onContextMenu,
}: InstancedVoxelsProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const wireframeMeshRef = useRef<THREE.InstancedMesh>(null);
  const count = entries.length;

  // Build instance attributes whenever entries change
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh || count === 0) return;

    for (let i = 0; i < count; i++) {
      const { x, y, z, color } = entries[i];
      _tempMatrix.identity();
      _tempMatrix.setPosition(x + 0.5, y + 0.5, z + 0.5);
      mesh.setMatrixAt(i, _tempMatrix);

      _tempColor.set(color);
      mesh.setColorAt(i, _tempColor);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    // Mirror transforms for wireframe overlay
    const wMesh = wireframeMeshRef.current;
    if (wMesh && showWireframe) {
      for (let i = 0; i < count; i++) {
        const { x, y, z } = entries[i];
        _tempMatrix.identity();
        _tempMatrix.setPosition(x + 0.5, y + 0.5, z + 0.5);
        wMesh.setMatrixAt(i, _tempMatrix);
      }
      wMesh.instanceMatrix.needsUpdate = true;
    }
  }, [entries, count, showWireframe]);

  if (count === 0) return null;

  // Average opacity for the transparent batch
  const batchOpacity = transparent
    ? entries.reduce((sum, e) => sum + e.opacity, 0) / count
    : 1;

  return (
    <group>
      <instancedMesh
        ref={meshRef}
        args={[_sharedBoxGeometry, undefined, count]}
        frustumCulled={false}
        onPointerMove={onPointerMove}
        onClick={onClick}
        onContextMenu={onContextMenu}
      >
        <meshStandardMaterial
          vertexColors
          transparent={transparent}
          opacity={batchOpacity}
          depthWrite={!transparent}
          side={transparent ? THREE.DoubleSide : THREE.FrontSide}
        />
      </instancedMesh>

      {/* Wireframe overlay */}
      {showWireframe && (
        <instancedMesh
          ref={wireframeMeshRef}
          args={[_sharedBoxGeometry, undefined, count]}
          frustumCulled={false}
          raycast={() => {}}
        >
          <meshBasicMaterial
            color="#000000"
            wireframe
            transparent
            opacity={0.15}
            depthTest
          />
        </instancedMesh>
      )}
    </group>
  );
}

/**
 * GhostVoxel shows a translucent preview of where a new block will be placed.
 */
function GhostVoxel({
  position,
  color,
}: {
  position: [number, number, number] | null;
  color: string;
}) {
  const meshRef = useRef<THREE.Mesh>(null);

  // Pulse animation for ghost visibility
  useFrame(({ clock }) => {
    if (!meshRef.current || !position) return;
    const t = clock.getElapsedTime();
    const opacity = 0.3 + 0.15 * Math.sin(t * 3);
    const mat = meshRef.current.material as THREE.MeshStandardMaterial;
    mat.opacity = opacity;
  });

  if (!position) return null;

  return (
    <mesh
      ref={meshRef}
      position={[position[0] + 0.5, position[1] + 0.5, position[2] + 0.5]}
      raycast={() => {}}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial
        color={color}
        transparent
        opacity={0.35}
        depthWrite={false}
        side={THREE.FrontSide}
      />
    </mesh>
  );
}

/**
 * HoverHighlight renders a thin highlight on the face the cursor is pointing at.
 */
function HoverHighlight({
  position,
  face,
}: {
  position: [number, number, number] | null;
  face: 'top' | 'bottom' | 'left' | 'right' | 'front' | 'back' | null;
}) {
  if (!position || !face) return null;

  const [px, py, pz] = position;
  // Offset plane slightly outside the block face
  const offset = 0.502;
  let planePos: [number, number, number];
  let rotation: [number, number, number];

  switch (face) {
    case 'top':
      planePos = [px + 0.5, py + 1 + (offset - 1), pz + 0.5];
      rotation = [-Math.PI / 2, 0, 0];
      break;
    case 'bottom':
      planePos = [px + 0.5, py + (1 - offset), pz + 0.5];
      rotation = [Math.PI / 2, 0, 0];
      break;
    case 'right':
      planePos = [px + offset, py + 0.5, pz + 0.5];
      rotation = [0, Math.PI / 2, 0];
      break;
    case 'left':
      planePos = [px + (1 - offset), py + 0.5, pz + 0.5];
      rotation = [0, -Math.PI / 2, 0];
      break;
    case 'front':
      planePos = [px + 0.5, py + 0.5, pz + offset];
      rotation = [0, 0, 0];
      break;
    case 'back':
      planePos = [px + 0.5, py + 0.5, pz + (1 - offset)];
      rotation = [0, Math.PI, 0];
      break;
  }

  return (
    <mesh position={planePos} rotation={rotation} raycast={() => {}}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial
        color="#ffffff"
        transparent
        opacity={0.25}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

/**
 * ElevationPlane renders a semi-transparent horizontal plane at the given Y level.
 */
function ElevationPlane({
  elevation,
  gridSize,
  visible,
}: {
  elevation: number;
  gridSize: number;
  visible: boolean;
}) {
  if (!visible) return null;

  const halfGrid = gridSize / 2;

  return (
    <mesh
      position={[halfGrid, elevation + 0.005, halfGrid]}
      rotation={[-Math.PI / 2, 0, 0]}
      raycast={() => {}}
    >
      <planeGeometry args={[gridSize, gridSize]} />
      <meshBasicMaterial
        color="#6366f1"
        transparent
        opacity={0.08}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

/**
 * GridFloor renders a reference grid at Y=0 using drei's Grid helper.
 */
function GridFloor({
  gridSize,
  visible,
}: {
  gridSize: number;
  visible: boolean;
}) {
  if (!visible) return null;

  const halfGrid = gridSize / 2;

  return (
    <Grid
      position={[halfGrid, 0.001, halfGrid]}
      args={[gridSize, gridSize]}
      cellSize={1}
      cellThickness={0.6}
      cellColor="#4a4a6a"
      sectionSize={4}
      sectionThickness={1.2}
      sectionColor="#6366f1"
      fadeDistance={gridSize * 1.5}
      fadeStrength={1}
      followCamera={false}
      infiniteGrid={false}
    />
  );
}

/**
 * RaycastFloor is an invisible plane at the current elevation used for
 * raycasting clicks onto empty space (so users can place blocks on the floor
 * of that elevation level).
 */
function RaycastFloor({
  elevation,
  gridSize,
  onPointerMove,
  onClick,
}: {
  elevation: number;
  gridSize: number;
  onPointerMove: (e: ThreeEvent<PointerEvent>) => void;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
}) {
  const halfGrid = gridSize / 2;

  return (
    <mesh
      position={[halfGrid, elevation, halfGrid]}
      rotation={[-Math.PI / 2, 0, 0]}
      onPointerMove={onPointerMove}
      onClick={onClick}
      visible={false}
    >
      <planeGeometry args={[gridSize, gridSize]} />
      <meshBasicMaterial
        transparent
        opacity={0}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function VoxelScene3D({
  voxels,
  activeBlockColor,
  activeElevation,
  gridSize,
  maxHeight: _maxHeight,
  showGrid = true,
  showElevationPlane = true,
  showWireframe = false,
  onPlace,
  onRemove,
  onHover,
}: VoxelScene3DProps) {
  // ---- Hover state ----
  const [ghostPosition, setGhostPosition] = useState<
    [number, number, number] | null
  >(null);
  const [hoverPosition, setHoverPosition] = useState<
    [number, number, number] | null
  >(null);
  const [hoverFace, setHoverFace] = useState<
    'top' | 'bottom' | 'left' | 'right' | 'front' | 'back' | null
  >(null);

  // ---- Partition voxels into opaque / transparent lists ----
  const { opaqueEntries, transparentEntries } = useMemo(() => {
    const opaque: Array<{
      x: number;
      y: number;
      z: number;
      color: string;
      opacity: number;
    }> = [];
    const transparent: typeof opaque = [];

    voxels.forEach((data, key) => {
      const [x, y, z] = parseVoxelKey(key);
      const entry = {
        x,
        y,
        z,
        color: data.color,
        opacity: data.opacity ?? 1,
      };
      if (data.transparent) {
        transparent.push(entry);
      } else {
        opaque.push(entry);
      }
    });

    return { opaqueEntries: opaque, transparentEntries: transparent };
  }, [voxels]);

  // ---- Handlers for instanced mesh interaction ----

  /**
   * Resolve the voxel integer coordinate from a raycast hit on the instanced mesh.
   * instanceId maps to the entries array index.
   */
  const resolveVoxelHit = useCallback(
    (
      e: ThreeEvent<PointerEvent | MouseEvent>,
      entries: Array<{ x: number; y: number; z: number }>,
    ): {
      voxel: [number, number, number];
      face: 'top' | 'bottom' | 'left' | 'right' | 'front' | 'back';
      adjacent: [number, number, number];
    } | null => {
      const instanceId = e.instanceId;
      if (instanceId === undefined || instanceId < 0 || instanceId >= entries.length) {
        return null;
      }

      const entry = entries[instanceId];
      const vx = entry.x;
      const vy = entry.y;
      const vz = entry.z;

      // Determine which face was hit using the face index
      const faceIdx = e.faceIndex;
      const face = faceIdx !== undefined ? faceIndexToName(faceIdx) : 'top';

      const normal = faceNormal(face);
      const adjacent: [number, number, number] = [
        vx + normal[0],
        vy + normal[1],
        vz + normal[2],
      ];

      return { voxel: [vx, vy, vz], face, adjacent };
    },
    [],
  );

  // Combine all entries for lookup (opaque drawn first, transparent second)
  const allEntries = useMemo(
    () => [...opaqueEntries, ...transparentEntries],
    [opaqueEntries, transparentEntries],
  );

  // ---- Pointer handlers for InstancedMesh ----

  const handleVoxelPointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      // Determine which batch was hit
      const isTransparentBatch =
        e.instanceId !== undefined && e.instanceId >= opaqueEntries.length;

      const entries = isTransparentBatch ? transparentEntries : opaqueEntries;
      const adjustedId = isTransparentBatch
        ? (e.instanceId ?? 0) - opaqueEntries.length
        : e.instanceId;

      // Build a corrected event-like object
      const correctedEntries = entries;
      const hit = resolveVoxelHit(
        { ...e, instanceId: adjustedId } as ThreeEvent<PointerEvent>,
        correctedEntries,
      );
      if (!hit) return;

      setHoverPosition(hit.voxel);
      setHoverFace(hit.face);
      setGhostPosition(hit.adjacent);

      onHover?.(hit.voxel[0], hit.voxel[1], hit.voxel[2], hit.face);
    },
    [opaqueEntries, transparentEntries, resolveVoxelHit, onHover],
  );

  const handleOpaquePointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      const hit = resolveVoxelHit(e, opaqueEntries);
      if (!hit) return;

      setHoverPosition(hit.voxel);
      setHoverFace(hit.face);
      setGhostPosition(hit.adjacent);
      onHover?.(hit.voxel[0], hit.voxel[1], hit.voxel[2], hit.face);
    },
    [opaqueEntries, resolveVoxelHit, onHover],
  );

  const handleTransparentPointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      const hit = resolveVoxelHit(e, transparentEntries);
      if (!hit) return;

      setHoverPosition(hit.voxel);
      setHoverFace(hit.face);
      setGhostPosition(hit.adjacent);
      onHover?.(hit.voxel[0], hit.voxel[1], hit.voxel[2], hit.face);
    },
    [transparentEntries, resolveVoxelHit, onHover],
  );

  const handleOpaqueClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      const hit = resolveVoxelHit(e, opaqueEntries);
      if (!hit) return;
      onPlace?.(hit.adjacent[0], hit.adjacent[1], hit.adjacent[2]);
    },
    [opaqueEntries, resolveVoxelHit, onPlace],
  );

  const handleTransparentClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      const hit = resolveVoxelHit(e, transparentEntries);
      if (!hit) return;
      onPlace?.(hit.adjacent[0], hit.adjacent[1], hit.adjacent[2]);
    },
    [transparentEntries, resolveVoxelHit, onPlace],
  );

  const handleOpaqueContextMenu = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      const hit = resolveVoxelHit(e, opaqueEntries);
      if (!hit) return;
      onRemove?.(hit.voxel[0], hit.voxel[1], hit.voxel[2]);
    },
    [opaqueEntries, resolveVoxelHit, onRemove],
  );

  const handleTransparentContextMenu = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      const hit = resolveVoxelHit(e, transparentEntries);
      if (!hit) return;
      onRemove?.(hit.voxel[0], hit.voxel[1], hit.voxel[2]);
    },
    [transparentEntries, resolveVoxelHit, onRemove],
  );

  // ---- Handlers for the invisible raycast floor (empty grid placement) ----

  const handleFloorPointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      // Only handle if nothing else caught it (voxel mesh has stopPropagation)
      const point = e.point;
      const gx = Math.floor(point.x);
      const gz = Math.floor(point.z);
      const gy = activeElevation;

      // Clamp to grid bounds
      if (gx < 0 || gx >= gridSize || gz < 0 || gz >= gridSize) {
        setGhostPosition(null);
        setHoverPosition(null);
        setHoverFace(null);
        return;
      }

      setGhostPosition([gx, gy, gz]);
      setHoverPosition(null);
      setHoverFace(null);
    },
    [activeElevation, gridSize],
  );

  const handleFloorClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      const point = e.point;
      const gx = Math.floor(point.x);
      const gz = Math.floor(point.z);
      const gy = activeElevation;

      if (gx < 0 || gx >= gridSize || gz < 0 || gz >= gridSize) return;

      onPlace?.(gx, gy, gz);
    },
    [activeElevation, gridSize, onPlace],
  );

  // ---- Clear ghost when pointer leaves canvas ----
  const handlePointerMissed = useCallback(() => {
    setGhostPosition(null);
    setHoverPosition(null);
    setHoverFace(null);
  }, []);

  // Camera center point
  const cameraTarget = useMemo<[number, number, number]>(
    () => [gridSize / 2, 0, gridSize / 2],
    [gridSize],
  );

  const cameraPosition = useMemo<[number, number, number]>(
    () => [gridSize * 0.8, gridSize * 0.7, gridSize * 0.8],
    [gridSize],
  );

  return (
    <group onPointerMissed={handlePointerMissed}>
      {/* ---- Camera ---- */}
      <OrbitControls
        makeDefault
        target={cameraTarget}
        enablePan
        enableZoom
        enableRotate
        maxPolarAngle={Math.PI / 2 - 0.05}
        minDistance={2}
        maxDistance={gridSize * 3}
      />

      {/* ---- Lighting ---- */}
      <ambientLight intensity={0.6} />
      <directionalLight
        position={[gridSize * 0.6, gridSize * 1.2, gridSize * 0.8]}
        intensity={0.9}
        castShadow={false}
      />

      {/* ---- Grid Floor ---- */}
      <GridFloor gridSize={gridSize} visible={showGrid} />

      {/* ---- Elevation Plane ---- */}
      <ElevationPlane
        elevation={activeElevation}
        gridSize={gridSize}
        visible={showElevationPlane}
      />

      {/* ---- Opaque Voxels (rendered first) ---- */}
      <InstancedVoxels
        entries={opaqueEntries}
        transparent={false}
        showWireframe={showWireframe}
        onPointerMove={handleOpaquePointerMove}
        onClick={handleOpaqueClick}
        onContextMenu={handleOpaqueContextMenu}
      />

      {/* ---- Transparent Voxels (rendered second for correct blending) ---- */}
      <InstancedVoxels
        entries={transparentEntries}
        transparent
        showWireframe={showWireframe}
        onPointerMove={handleTransparentPointerMove}
        onClick={handleTransparentClick}
        onContextMenu={handleTransparentContextMenu}
      />

      {/* ---- Ghost Voxel Preview ---- */}
      <GhostVoxel position={ghostPosition} color={activeBlockColor} />

      {/* ---- Hover Face Highlight ---- */}
      <HoverHighlight position={hoverPosition} face={hoverFace} />

      {/* ---- Invisible Raycast Floor at current elevation ---- */}
      <RaycastFloor
        elevation={activeElevation}
        gridSize={gridSize}
        onPointerMove={handleFloorPointerMove}
        onClick={handleFloorClick}
      />
    </group>
  );
}

export default VoxelScene3D;
