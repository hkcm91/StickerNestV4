/**
 * StickerNest - LOD (Level of Detail) System
 *
 * Automatically switches model detail based on distance from camera.
 * Critical for VR/AR performance where many objects may be visible.
 */

import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import React, { useRef, useMemo, useState, useCallback } from 'react';

// ============================================================================
// LOD Configuration
// ============================================================================

export interface LODLevel {
  /** Distance from camera where this LOD activates */
  distance: number;
  /** URL to the model for this LOD level (null = hide) */
  modelUrl: string | null;
  /** Expected triangle count (for budgeting) */
  triangles: number;
}

export interface LODConfig {
  /** Model identifier */
  id: string;
  /** LOD levels sorted by distance (nearest first) */
  levels: LODLevel[];
  /** Hysteresis to prevent LOD flickering (meters) */
  hysteresis?: number;
}

// Preset LOD distances optimized for VR (closer = more detail needed)
export const VR_LOD_DISTANCES = {
  high: 0, // 0-2m: full detail
  medium: 2, // 2-5m: medium detail
  low: 5, // 5-15m: low detail
  billboard: 15, // 15m+: billboard/impostor
  cull: 30, // 30m+: hide completely
};

// ============================================================================
// LOD Model Component
// ============================================================================

export interface LODModelProps {
  config: LODConfig;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  /** Override auto-LOD with specific level (0 = highest detail) */
  forceLODLevel?: number;
  /** Callback when LOD level changes */
  onLODChange?: (level: number, distance: number) => void;
}

export function LODModel({
  config,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  forceLODLevel,
  onLODChange,
}: LODModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();

  const [currentLevel, setCurrentLevel] = useState(0);
  const lastDistanceRef = useRef(0);
  const hysteresis = config.hysteresis ?? 0.5;

  // Determine current LOD level based on distance
  useFrame(() => {
    if (!groupRef.current) return;

    // Calculate distance to camera
    const worldPos = new THREE.Vector3();
    groupRef.current.getWorldPosition(worldPos);
    const distance = camera.position.distanceTo(worldPos);

    // Skip if using forced LOD
    if (forceLODLevel !== undefined) {
      if (currentLevel !== forceLODLevel) {
        setCurrentLevel(forceLODLevel);
        onLODChange?.(forceLODLevel, distance);
      }
      return;
    }

    // Apply hysteresis to prevent flickering
    const hysteresisOffset = distance > lastDistanceRef.current ? 0 : hysteresis;
    lastDistanceRef.current = distance;

    // Find appropriate LOD level
    let newLevel = config.levels.length - 1;
    for (let i = 0; i < config.levels.length; i++) {
      if (distance < config.levels[i].distance + hysteresisOffset) {
        newLevel = i;
        break;
      }
    }

    if (newLevel !== currentLevel) {
      setCurrentLevel(newLevel);
      onLODChange?.(newLevel, distance);
    }
  });

  const currentLevelConfig = config.levels[currentLevel];

  // Don't render if culled
  if (!currentLevelConfig?.modelUrl) {
    return null;
  }

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      scale={typeof scale === 'number' ? [scale, scale, scale] : scale}
    >
      <LODModelLoader url={currentLevelConfig.modelUrl} />
    </group>
  );
}

// Separate component for model loading to leverage Suspense
function LODModelLoader({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  const cloned = useMemo(() => scene.clone(), [scene]);
  return <primitive object={cloned} />;
}

// ============================================================================
// LOD Group (Three.js native LOD)
// ============================================================================

/**
 * Wrapper around Three.js LOD object for simpler cases.
 * Use this when you have pre-loaded all LOD levels.
 */
export function useLODGroup() {
  const lodRef = useRef<THREE.LOD>(null);

  const addLevel = useCallback((object: THREE.Object3D, distance: number) => {
    lodRef.current?.addLevel(object, distance);
  }, []);

  const update = useCallback((camera: THREE.Camera) => {
    lodRef.current?.update(camera);
  }, []);

  return { lodRef, addLevel, update };
}

// ============================================================================
// LOD Budget Tracker
// ============================================================================

interface LODBudget {
  maxTriangles: number;
  maxDrawCalls: number;
  currentTriangles: number;
  currentDrawCalls: number;
}

const lodBudget: LODBudget = {
  maxTriangles: 50000, // VR default
  maxDrawCalls: 100,
  currentTriangles: 0,
  currentDrawCalls: 0,
};

export function setLODBudget(triangles: number, drawCalls: number) {
  lodBudget.maxTriangles = triangles;
  lodBudget.maxDrawCalls = drawCalls;
}

export function getLODBudget(): Readonly<LODBudget> {
  return { ...lodBudget };
}

export function updateLODUsage(triangles: number, drawCalls: number) {
  lodBudget.currentTriangles = triangles;
  lodBudget.currentDrawCalls = drawCalls;
}

export function isOverBudget(): boolean {
  return (
    lodBudget.currentTriangles > lodBudget.maxTriangles ||
    lodBudget.currentDrawCalls > lodBudget.maxDrawCalls
  );
}

// ============================================================================
// Presets for Common Model Types
// ============================================================================

export function createLODConfig(
  id: string,
  baseUrl: string,
  type: 'furniture' | 'decoration' | 'character' | 'environment'
): LODConfig {
  // URL pattern: model_lod0.glb, model_lod1.glb, model_lod2.glb
  const basePath = baseUrl.replace(/\.glb$/, '');

  const presets: Record<string, LODLevel[]> = {
    furniture: [
      { distance: 0, modelUrl: `${basePath}_lod0.glb`, triangles: 5000 },
      { distance: 3, modelUrl: `${basePath}_lod1.glb`, triangles: 1500 },
      { distance: 8, modelUrl: `${basePath}_lod2.glb`, triangles: 500 },
      { distance: 20, modelUrl: null, triangles: 0 },
    ],
    decoration: [
      { distance: 0, modelUrl: `${basePath}_lod0.glb`, triangles: 2000 },
      { distance: 2, modelUrl: `${basePath}_lod1.glb`, triangles: 500 },
      { distance: 6, modelUrl: null, triangles: 0 },
    ],
    character: [
      { distance: 0, modelUrl: `${basePath}_lod0.glb`, triangles: 10000 },
      { distance: 5, modelUrl: `${basePath}_lod1.glb`, triangles: 3000 },
      { distance: 12, modelUrl: `${basePath}_lod2.glb`, triangles: 1000 },
      { distance: 25, modelUrl: null, triangles: 0 },
    ],
    environment: [
      { distance: 0, modelUrl: `${basePath}_lod0.glb`, triangles: 20000 },
      { distance: 10, modelUrl: `${basePath}_lod1.glb`, triangles: 5000 },
      { distance: 30, modelUrl: `${basePath}_lod2.glb`, triangles: 1500 },
      { distance: 100, modelUrl: null, triangles: 0 },
    ],
  };

  return {
    id,
    levels: presets[type] || presets.decoration,
    hysteresis: 0.5,
  };
}

// ============================================================================
// Simple Distance-Based LOD Hook
// ============================================================================

export interface UseLODOptions {
  /** LOD distance thresholds */
  distances?: number[];
  /** Hysteresis to prevent flickering */
  hysteresis?: number;
}

/**
 * Simple hook for distance-based LOD selection.
 * Returns the current LOD level (0 = highest detail).
 */
export function useLOD(
  ref: React.RefObject<THREE.Object3D>,
  options: UseLODOptions = {}
): number {
  const { distances = [0, 5, 15, 30], hysteresis = 0.5 } = options;
  const { camera } = useThree();
  const [level, setLevel] = useState(0);
  const lastDistanceRef = useRef(0);

  useFrame(() => {
    if (!ref.current) return;

    const worldPos = new THREE.Vector3();
    ref.current.getWorldPosition(worldPos);
    const distance = camera.position.distanceTo(worldPos);

    const hysteresisOffset = distance > lastDistanceRef.current ? 0 : hysteresis;
    lastDistanceRef.current = distance;

    let newLevel = distances.length - 1;
    for (let i = 0; i < distances.length; i++) {
      if (distance < distances[i] + hysteresisOffset) {
        newLevel = i;
        break;
      }
    }

    if (newLevel !== level) {
      setLevel(newLevel);
    }
  });

  return level;
}
