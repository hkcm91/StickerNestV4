/**
 * OptimizedModelRenderer - Performance-optimized 3D model renderer
 *
 * Optimizations for VR/AR performance:
 * - Distance-based culling (hide models beyond threshold)
 * - Geometry analysis with polygon warnings
 * - Simplified rendering for distant objects
 * - Reduced debug logging overhead
 */

import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useXR } from '@react-three/xr';
import { useGLTF } from '@react-three/drei';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

import { usePlacedModelsStore } from './store/usePlacedModelsStore';
import { type PlacedModel } from './types';

// ============================================================================
// Performance Constants
// ============================================================================

/** Maximum distance before model is culled (meters) */
const CULL_DISTANCE = 30;

/** Distance at which to use simplified rendering */
const SIMPLIFY_DISTANCE = 15;

/** Distance at which to hide small details */
const DETAIL_DISTANCE = 8;

/** Maximum recommended triangles for VR */
const VR_TRIANGLE_BUDGET = 50000;

/** Warning threshold per model */
const MODEL_TRIANGLE_WARNING = 10000;

// ============================================================================
// Geometry Analysis Cache
// ============================================================================

interface GeometryStats {
  triangleCount: number;
  vertexCount: number;
  meshCount: number;
  textureCount: number;
  analyzed: boolean;
}

const geometryStatsCache = new Map<string, GeometryStats>();

function analyzeGeometry(scene: THREE.Object3D, modelUrl: string): GeometryStats {
  // Check cache first
  const cached = geometryStatsCache.get(modelUrl);
  if (cached) return cached;

  let triangleCount = 0;
  let vertexCount = 0;
  let meshCount = 0;
  const textures = new Set<THREE.Texture>();

  scene.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      meshCount++;
      const geometry = child.geometry;

      if (geometry.index) {
        triangleCount += geometry.index.count / 3;
      } else if (geometry.attributes.position) {
        triangleCount += geometry.attributes.position.count / 3;
      }

      if (geometry.attributes.position) {
        vertexCount += geometry.attributes.position.count;
      }

      // Count textures
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((mat) => {
        if (mat instanceof THREE.MeshStandardMaterial) {
          if (mat.map) textures.add(mat.map);
          if (mat.normalMap) textures.add(mat.normalMap);
          if (mat.roughnessMap) textures.add(mat.roughnessMap);
          if (mat.metalnessMap) textures.add(mat.metalnessMap);
        }
      });
    }
  });

  const stats: GeometryStats = {
    triangleCount: Math.round(triangleCount),
    vertexCount,
    meshCount,
    textureCount: textures.size,
    analyzed: true,
  };

  geometryStatsCache.set(modelUrl, stats);

  // Warn if model exceeds budget
  if (stats.triangleCount > MODEL_TRIANGLE_WARNING) {
    console.warn(
      `[OptimizedModel] High-poly model detected: ${stats.triangleCount.toLocaleString()} triangles. ` +
        `Consider using a lower resolution model for VR performance.`
    );
  }

  return stats;
}

// ============================================================================
// Optimized Model Renderer
// ============================================================================

interface OptimizedModelRendererProps {
  model: PlacedModel;
  selected: boolean;
  onSelect: () => void;
}

// Track which model is currently being manipulated
let activeModelId: string | null = null;

export function OptimizedModelRenderer({
  model,
  selected,
  onSelect,
}: OptimizedModelRendererProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { camera, raycaster, pointer, gl } = useThree();
  const xrSession = useXR((state) => state.session);

  // Distance-based visibility
  const [isVisible, setIsVisible] = useState(true);
  const [isSimplified, setIsSimplified] = useState(false);
  const distanceCheckRef = useRef(0);

  // Load model
  const gltf = useGLTF(model.url);
  const scene = gltf.scene;

  // Analyze geometry once on load
  const stats = useMemo(() => analyzeGeometry(scene, model.url), [scene, model.url]);

  // Clone scene efficiently
  const clonedScene = useMemo(() => {
    const clone = SkeletonUtils.clone(scene as unknown as THREE.Object3D) as unknown as THREE.Group;

    // Force texture updates
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((mat) => {
          const stdMat = mat as THREE.MeshStandardMaterial;
          if (stdMat.map) stdMat.map.needsUpdate = true;
          if (stdMat.normalMap) stdMat.normalMap.needsUpdate = true;
          stdMat.needsUpdate = true;
        });
      }
    });

    return clone;
  }, [scene]);

  // CRITICAL: Dispose geometry and materials on unmount to prevent memory leaks
  useEffect(() => {
    return () => {
      if (clonedScene) {
        clonedScene.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            // Dispose geometry
            if (child.geometry) {
              child.geometry.dispose();
            }
            // Dispose materials (cloned materials only, not shared textures)
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            materials.forEach((mat) => {
              if (mat && typeof mat.dispose === 'function') {
                mat.dispose();
              }
            });
          }
        });
      }
    };
  }, [clonedScene]);

  // Grab state
  const [grabbed, setGrabbed] = useState(false);
  const grabbedRef = useRef(false);
  const grabOffsetRef = useRef<THREE.Vector3 | null>(null);
  const grabDistanceRef = useRef(2);

  // Resize state
  const [resizing, setResizing] = useState(false);
  const resizingRef = useRef(false);
  const initialScaleRef = useRef(1);
  const initialPointerYRef = useRef(0);

  // Store actions
  const updateModel = usePlacedModelsStore((s) => s.updateModel);

  // Sync refs
  useEffect(() => {
    grabbedRef.current = grabbed;
    if (grabbed) activeModelId = model.id;
    else if (activeModelId === model.id) activeModelId = null;
  }, [grabbed, model.id]);

  useEffect(() => {
    resizingRef.current = resizing;
    if (resizing) activeModelId = model.id;
    else if (activeModelId === model.id && !grabbed) activeModelId = null;
  }, [resizing, grabbed, model.id]);

  useEffect(() => {
    return () => {
      if (activeModelId === model.id) activeModelId = null;
    };
  }, [model.id]);

  // Distance-based culling and LOD (check every 10 frames for performance)
  useFrame(() => {
    distanceCheckRef.current++;
    if (distanceCheckRef.current % 10 !== 0) return;

    if (!groupRef.current) return;

    const worldPos = new THREE.Vector3();
    groupRef.current.getWorldPosition(worldPos);
    const distance = camera.position.distanceTo(worldPos);

    // Culling
    const shouldBeVisible = distance < CULL_DISTANCE;
    if (shouldBeVisible !== isVisible) {
      setIsVisible(shouldBeVisible);
    }

    // Simplification level
    const shouldSimplify = distance > SIMPLIFY_DISTANCE;
    if (shouldSimplify !== isSimplified) {
      setIsSimplified(shouldSimplify);
    }

    // Update visibility for detail meshes based on distance
    if (groupRef.current && clonedScene) {
      clonedScene.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          // Hide small objects at distance
          const box = new THREE.Box3().setFromObject(child);
          const size = box.getSize(new THREE.Vector3());
          const maxDim = Math.max(size.x, size.y, size.z);

          if (maxDim < 0.1 && distance > DETAIL_DISTANCE) {
            child.visible = false;
          } else {
            child.visible = true;
          }
        }
      });
    }
  });

  // Grab handling during frame
  useFrame(() => {
    if (!grabbedRef.current || !groupRef.current || !grabOffsetRef.current) return;
    if (activeModelId !== model.id) return;
    if (xrSession) return;

    raycaster.setFromCamera(pointer, camera);
    const direction = raycaster.ray.direction.clone();
    const newPosition = camera.position
      .clone()
      .add(direction.multiplyScalar(grabDistanceRef.current))
      .sub(grabOffsetRef.current);

    groupRef.current.position.copy(newPosition);
  });

  // Bounding box for selection
  const boundingBox = useMemo(() => {
    const box = new THREE.Box3().setFromObject(clonedScene);
    const size = new THREE.Vector3();
    box.getSize(size);
    return new THREE.Vector3(Math.max(size.x, 0.3), Math.max(size.y, 0.3), Math.max(size.z, 0.3));
  }, [clonedScene]);

  // Pointer handlers
  const handlePointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();

      if (model.locked) return;
      if (activeModelId !== null && activeModelId !== model.id) return;

      onSelect();

      if (e.nativeEvent.shiftKey && selected) {
        setResizing(true);
        initialScaleRef.current = model.scale.x;
        initialPointerYRef.current = e.nativeEvent.clientY;
        return;
      }

      if (selected && groupRef.current) {
        const worldPos = new THREE.Vector3();
        groupRef.current.getWorldPosition(worldPos);
        grabOffsetRef.current = e.point.clone().sub(worldPos);
        grabDistanceRef.current = camera.position.distanceTo(worldPos);
        setGrabbed(true);

        const controls = (gl.domElement as any).__orbitControls;
        if (controls) controls.enabled = false;
      }
    },
    [model.locked, model.scale.x, model.id, selected, onSelect, camera, gl]
  );

  const handlePointerUp = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();

      if (grabbedRef.current && groupRef.current && activeModelId === model.id) {
        const pos = groupRef.current.position;
        updateModel(model.id, { position: { x: pos.x, y: pos.y, z: pos.z } });
      }

      setGrabbed(false);
      setResizing(false);
      grabOffsetRef.current = null;

      const controls = (gl.domElement as any).__orbitControls;
      if (controls) controls.enabled = true;
    },
    [model.id, updateModel, gl]
  );

  const handlePointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (resizingRef.current && activeModelId === model.id) {
        e.stopPropagation();
        const deltaY = initialPointerYRef.current - e.nativeEvent.clientY;
        const scaleFactor = 1 + deltaY * 0.01;
        const newScale = Math.max(0.1, Math.min(10, initialScaleRef.current * scaleFactor));
        updateModel(model.id, { scale: { x: newScale, y: newScale, z: newScale } });
      }
    },
    [model.id, updateModel]
  );

  // Don't render if not visible or culled
  if (!model.visible || !isVisible) return null;

  const handleSize = Math.max(0.08, boundingBox.y * 0.1);

  return (
    <group
      ref={groupRef}
      position={[model.position.x, model.position.y, model.position.z]}
      rotation={[model.rotation.x, model.rotation.y, model.rotation.z]}
      scale={[model.scale.x, model.scale.y, model.scale.z]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (!model.locked && activeModelId === null) onSelect();
      }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerMove={handlePointerMove}
    >
      {/* The model */}
      <primitive object={clonedScene} />

      {/* Selection indicator */}
      {selected && (
        <group>
          {/* Bounding box outline */}
          <mesh>
            <boxGeometry args={[boundingBox.x * 1.05, boundingBox.y * 1.05, boundingBox.z * 1.05]} />
            <meshBasicMaterial color="#8b5cf6" wireframe transparent opacity={0.5} />
          </mesh>

          {/* Resize handle */}
          {!model.locked && (
            <mesh position={[0, boundingBox.y / 2 + handleSize, 0]}>
              <sphereGeometry args={[handleSize, 8, 8]} />
              <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.3} />
            </mesh>
          )}

          {/* Triangle count indicator (warning if high) */}
          {stats.triangleCount > MODEL_TRIANGLE_WARNING && (
            <mesh position={[0, boundingBox.y / 2 + handleSize * 3, 0]}>
              <sphereGeometry args={[handleSize * 0.5, 8, 8]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.5} />
            </mesh>
          )}
        </group>
      )}

      {/* Lock indicator */}
      {model.locked && (
        <mesh position={[0, boundingBox.y / 2 + 0.1, 0]}>
          <boxGeometry args={[0.05, 0.07, 0.02]} />
          <meshStandardMaterial color="#94a3b8" />
        </mesh>
      )}
    </group>
  );
}

// ============================================================================
// Exports
// ============================================================================

export { CULL_DISTANCE, SIMPLIFY_DISTANCE, VR_TRIANGLE_BUDGET, MODEL_TRIANGLE_WARNING };
export { analyzeGeometry, geometryStatsCache };
export type { GeometryStats };
