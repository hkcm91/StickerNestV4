/**
 * HomeBuilder Widget - Main Component
 *
 * A spatial widget for building homes/structures in 3D VR/AR.
 * Provides wall and floor placement with physics collision.
 */

import { useEffect, useRef, useCallback } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { Physics } from '@react-three/rapier';
import * as THREE from 'three';
import { Vector3, Raycaster, Plane } from 'three';
import { BuildingRenderer, BuildingScene } from './components/BuildingRenderer';
import { BuildingControls } from './components/BuildingControls';
import { BuildingGrid } from './components/BuildingGrid';
import {
  useBuildingStore,
  useBuildingMode,
  usePlacementState,
  useGridConfig,
} from './store/useBuildingStore';
import { snapToGrid } from './types';

// Ground plane for raycasting
const groundPlane = new Plane(new Vector3(0, 1, 0), 0);

/**
 * Placement handler component (runs inside Canvas)
 */
function PlacementHandler() {
  const { camera, gl } = useThree();
  const mode = useBuildingMode();
  const placement = usePlacementState();
  const grid = useGridConfig();

  const startPlacement = useBuildingStore((s) => s.startPlacement);
  const updatePreview = useBuildingStore((s) => s.updatePreview);
  const addFloorPoint = useBuildingStore((s) => s.addFloorPoint);
  const confirmPlacement = useBuildingStore((s) => s.confirmPlacement);
  const cancelPlacement = useBuildingStore((s) => s.cancelPlacement);

  const raycaster = useRef(new Raycaster());
  const intersectionPoint = useRef(new Vector3());

  const getWorldPosition = useCallback(
    (event: MouseEvent | PointerEvent): [number, number, number] | null => {
      const rect = gl.domElement.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.current.setFromCamera({ x, y }, camera);

      if (raycaster.current.ray.intersectPlane(groundPlane, intersectionPoint.current)) {
        let point: [number, number, number] = [
          intersectionPoint.current.x,
          0,
          intersectionPoint.current.z,
        ];

        if (grid.enabled) {
          point = snapToGrid(point, grid.cellSize);
        }

        return point;
      }

      return null;
    },
    [camera, gl.domElement, grid]
  );

  useEffect(() => {
    const canvas = gl.domElement;

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      if (mode !== 'wall' && mode !== 'floor') return;

      const point = getWorldPosition(event);
      if (!point) return;

      if (mode === 'wall') {
        if (!placement.isPlacing) {
          startPlacement(point);
        } else {
          confirmPlacement();
        }
      } else if (mode === 'floor') {
        if (!placement.isPlacing) {
          startPlacement(point);
        } else {
          addFloorPoint(point);
        }
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!placement.isPlacing) return;

      const point = getWorldPosition(event);
      if (point) {
        updatePreview(point);
      }
    };

    const handleDoubleClick = () => {
      if (mode === 'floor' && placement.isPlacing && placement.points.length >= 3) {
        confirmPlacement();
      }
    };

    const handleContextMenu = (event: Event) => {
      event.preventDefault();
      if (placement.isPlacing) {
        cancelPlacement();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && placement.isPlacing) {
        cancelPlacement();
      } else if (event.key === 'Enter' && mode === 'floor' && placement.points.length >= 3) {
        confirmPlacement();
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('dblclick', handleDoubleClick);
    canvas.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('dblclick', handleDoubleClick);
      canvas.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    gl.domElement,
    mode,
    placement.isPlacing,
    placement.points.length,
    getWorldPosition,
    startPlacement,
    updatePreview,
    addFloorPoint,
    confirmPlacement,
    cancelPlacement,
  ]);

  return null;
}

/**
 * Main HomeBuilder Widget
 */
export function HomeBuilderWidget() {
  return (
    <div style={{ display: 'flex', width: '100%', height: '100%' }}>
      {/* Controls Panel */}
      <div
        style={{
          width: '240px',
          flexShrink: 0,
          borderRight: '1px solid rgba(139, 92, 246, 0.2)',
          overflow: 'auto',
        }}
      >
        <BuildingControls />
      </div>

      {/* 3D Canvas */}
      <div style={{ flex: 1, position: 'relative' }}>
        <Canvas
          shadows
          gl={{
            antialias: true,
            outputColorSpace: THREE.SRGBColorSpace,
            // Use NoToneMapping to preserve original GLTF texture colors
            toneMapping: THREE.NoToneMapping,
          }}
          onCreated={({ gl }) => {
            gl.outputColorSpace = THREE.SRGBColorSpace;
            gl.toneMapping = THREE.NoToneMapping;
          }}
        >
          <PerspectiveCamera makeDefault position={[10, 10, 10]} fov={50} />
          <OrbitControls
            makeDefault
            enablePan
            enableZoom
            enableRotate
            maxPolarAngle={Math.PI / 2 - 0.1}
            minDistance={2}
            maxDistance={50}
          />

          {/* Lighting */}
          <ambientLight intensity={0.5} />
          <directionalLight
            position={[20, 30, 20]}
            intensity={1}
            castShadow
            shadow-mapSize={[2048, 2048]}
          />

          {/* Physics and Building */}
          <Physics gravity={[0, -9.81, 0]}>
            <BuildingGrid yPosition={0.001} />
            <BuildingScene showGrid={false} />

            {/* Ground plane for reference */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, -0.01, 0]}
              receiveShadow
            >
              <planeGeometry args={[100, 100]} />
              <meshStandardMaterial
                color="#1a1a2e"
                transparent
                opacity={0.5}
              />
            </mesh>
          </Physics>

          {/* Placement Handler */}
          <PlacementHandler />
        </Canvas>

        {/* Mode indicator overlay */}
        <ModeIndicator />
      </div>
    </div>
  );
}

/**
 * Mode indicator overlay
 */
function ModeIndicator() {
  const mode = useBuildingMode();
  const placement = usePlacementState();

  const getModeText = () => {
    switch (mode) {
      case 'wall':
        return placement.isPlacing ? 'Click to place wall end' : 'Click to start wall';
      case 'floor':
        if (!placement.isPlacing) return 'Click to start floor';
        if (placement.points.length < 3) return `Add points (${placement.points.length}/3 min)`;
        return `${placement.points.length} points - Double-click to finish`;
      case 'erase':
        return 'Click elements to delete';
      case 'select':
        return 'Click to select';
      default:
        return '';
    }
  };

  const text = getModeText();
  if (!text) return null;

  return (
    <div
      style={{
        position: 'absolute',
        bottom: '16px',
        left: '50%',
        transform: 'translateX(-50%)',
        padding: '8px 16px',
        background: 'rgba(15, 15, 25, 0.9)',
        borderRadius: '8px',
        border: '1px solid rgba(139, 92, 246, 0.3)',
        color: '#e2e8f0',
        fontSize: '13px',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        pointerEvents: 'none',
      }}
    >
      {text}
    </div>
  );
}

export default HomeBuilderWidget;
